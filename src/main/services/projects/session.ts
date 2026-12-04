import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
import {
  projectSessionDocumentSchema,
  type ProjectSessionDocument,
  type ProjectSessionSaveInput,
} from '@shared/schemas/project-session'
import { importedFilePath, registerFileAt } from '../media/media-protocol'
import { assertInsideLibrary } from './library'

const SESSION_FILE = 'session.json'

function safeExtension(extension: string, kind: 'video' | 'image' | 'audio'): string {
  const cleaned = extension.replace(/^\./, '').toLowerCase().replace(/[^a-z0-9]/g, '')
  if (cleaned) return cleaned.slice(0, 8)
  if (kind === 'audio') return 'mp3'
  if (kind === 'image') return 'png'
  return 'mp4'
}

export function extensionFromName(name: string, kind: 'video' | 'image' | 'audio'): string {
  return safeExtension(extname(name).replace(/^\./, ''), kind)
}

function mediaUrl(id: string, kind: 'video' | 'image' | 'audio'): string {
  return `clipora-media://${id}/${kind}`
}

function remapStoredUrl(url: string | null, live: Map<string, string>): string | null {
  if (!url) return null
  if (url.startsWith('data:')) return url
  if (url.startsWith('asset:')) {
    const id = url.slice('asset:'.length).replace(/:poster$/, '')
    return live.get(id) ?? null
  }
  if (url.startsWith('clipora-media://')) {
    try {
      return live.get(new URL(url).hostname) ?? url
    } catch {
      return url
    }
  }
  return url
}

async function writeAssetBytes(targetPath: string, dataBase64: string): Promise<void> {
  const bytes = Buffer.from(dataBase64, 'base64')
  if (bytes.length < 1) throw new Error('An empty file could not be saved into the project.')
  await writeFile(targetPath, bytes)
}

function toStoredUrl(url: string, assetId: string): string {
  if (url.startsWith('asset:')) return url
  if (url.startsWith('data:') && url.length <= 4_000) return url
  return `asset:${assetId}`
}

function toStoredPoster(url: string | null, assetId: string): string | null {
  if (!url) return null
  if (url.startsWith('asset:')) return url
  if (url.startsWith('data:') && url.length <= 4_000) return url
  return `asset:${assetId}`
}

export async function saveProjectSession(storagePath: string, input: ProjectSessionSaveInput): Promise<ProjectSessionDocument> {
  assertInsideLibrary(resolve(storagePath, '..'), storagePath)
  await mkdir(join(storagePath, 'source'), { recursive: true })

  const assets: ProjectSessionDocument['assets'] = []
  const live = new Map<string, string>()

  for (const asset of input.assets) {
    const extension = safeExtension(asset.extension, asset.kind)
    const relativePath = `source/${asset.id}.${extension}`
    const targetPath = join(storagePath, 'source', `${asset.id}.${extension}`)

    if (asset.sourceAssetId) {
      const sourcePath = importedFilePath(asset.sourceAssetId)
      if (!sourcePath) throw new Error(`“${asset.name}” is no longer on this Mac. Place it again, then save.`)
      await copyFile(sourcePath, targetPath)
    } else if (asset.dataBase64) {
      await writeAssetBytes(targetPath, asset.dataBase64)
    } else {
      throw new Error(`“${asset.name}” could not be saved into the project.`)
    }

    const registered = registerFileAt(asset.id, targetPath)
    if (!registered) throw new Error(`“${asset.name}” could not be kept with this project.`)
    assets.push({
      id: asset.id,
      kind: asset.kind,
      name: asset.name,
      relativePath,
      durationMs: asset.durationMs ?? null,
      peaks: asset.peaks ?? null,
    })
    live.set(asset.id, registered.url)
    if (asset.sourceAssetId) live.set(asset.sourceAssetId, registered.url)
  }

  const { clips, materials, gallery, ...rest } = input.session
  const stored: ProjectSessionDocument = {
    ...rest,
    version: 1,
    projectId: input.id,
    projectName: input.name,
    clips: clips.map((clip) => ({
      ...clip,
      url: toStoredUrl(clip.url, clip.assetId),
      posterUrl: toStoredPoster(clip.posterUrl, clip.assetId),
    })),
    materials: materials.map((item) => ({
      ...item,
      url: toStoredUrl(item.url, item.id),
      posterUrl: toStoredPoster(item.posterUrl, item.id),
    })),
    gallery: gallery.map((item) => ({
      ...item,
      url: toStoredUrl(item.url, item.id),
      posterUrl: toStoredPoster(item.posterUrl, item.id),
    })),
    assets,
  }

  const parsed = projectSessionDocumentSchema.parse(stored)
  await writeFile(join(storagePath, SESSION_FILE), `${JSON.stringify(parsed, null, 2)}\n`, 'utf8')
  return hydrateProjectSession(storagePath, parsed)
}

export async function loadProjectSession(storagePath: string): Promise<ProjectSessionDocument | null> {
  assertInsideLibrary(resolve(storagePath, '..'), storagePath)
  let raw: string
  try {
    raw = await readFile(join(storagePath, SESSION_FILE), 'utf8')
  } catch {
    return null
  }
  const parsed = projectSessionDocumentSchema.safeParse(JSON.parse(raw))
  if (!parsed.success) throw new Error('This project session could not be read.')
  return hydrateProjectSession(storagePath, parsed.data)
}

async function hydrateProjectSession(storagePath: string, document: ProjectSessionDocument): Promise<ProjectSessionDocument> {
  const live = new Map<string, string>()
  for (const asset of document.assets) {
    const absolute = join(storagePath, ...asset.relativePath.split('/'))
    const registered = registerFileAt(asset.id, absolute)
    if (!registered) continue
    live.set(asset.id, registered.url)
  }

  return {
    ...document,
    clips: document.clips.map((clip) => ({
      ...clip,
      url: remapStoredUrl(clip.url, live) ?? mediaUrl(clip.assetId, clip.kind),
      posterUrl: remapStoredUrl(clip.posterUrl, live),
    })),
    materials: document.materials.map((item) => ({
      ...item,
      url: remapStoredUrl(item.url, live) ?? item.url,
      posterUrl: remapStoredUrl(item.posterUrl, live),
    })),
    gallery: document.gallery.map((item) => ({
      ...item,
      url: remapStoredUrl(item.url, live) ?? item.url,
      posterUrl: remapStoredUrl(item.posterUrl, live),
    })),
  }
}

export function sessionClipCount(document: ProjectSessionDocument): number {
  return document.clips.filter((clip) => clip.track === 'video').length
}

export function sessionDurationMs(document: ProjectSessionDocument): number {
  return document.clips.reduce((end, clip) => Math.max(end, clip.timelineStartMs + clip.durationMs), 0)
}

export async function rewriteSessionIdentity(storagePath: string, projectId: string, projectName: string): Promise<void> {
  assertInsideLibrary(resolve(storagePath, '..'), storagePath)
  let raw: string
  try {
    raw = await readFile(join(storagePath, SESSION_FILE), 'utf8')
  } catch {
    return
  }
  const parsed = projectSessionDocumentSchema.safeParse(JSON.parse(raw))
  if (!parsed.success) return
  const next = projectSessionDocumentSchema.parse({ ...parsed.data, projectId, projectName })
  await writeFile(join(storagePath, SESSION_FILE), `${JSON.stringify(next, null, 2)}\n`, 'utf8')
}
