import type { StudioMaterial } from '@renderer/data/materials'
import type { EditClip } from '@renderer/data/timeline-edits'
import { mediaAssetId } from '@renderer/data/share-cut'
import { getDesktop, unwrap } from '@renderer/services/desktop'
import {
  asMs,
  asPeaks,
  sanitizeChapter,
  sanitizeClip,
  sanitizeMaterial,
  sanitizeSegment,
} from '@renderer/services/project-session-sanitize'
import { useEditorStore } from '@renderer/stores/editor-store'
import type { ProjectSessionDocument, ProjectSessionSaveInput } from '@shared/schemas/project-session'

const URL_LIMIT = 4_000

type AssetWrite = ProjectSessionSaveInput['assets'][number]

function extensionFor(kind: 'video' | 'image' | 'audio', name: string, mime?: string | null): string {
  const fromName = name.split('.').pop()?.toLowerCase()?.replace(/[^a-z0-9]/g, '') ?? ''
  if (fromName && fromName.length <= 8) return fromName
  if (mime?.includes('png')) return 'png'
  if (mime?.includes('jpeg') || mime?.includes('jpg')) return 'jpg'
  if (mime?.includes('webp')) return 'webp'
  if (mime?.includes('gif')) return 'gif'
  if (mime?.includes('mpeg') || mime?.includes('mp3')) return 'mp3'
  if (mime?.includes('webm')) return 'webm'
  if (mime?.includes('quicktime')) return 'mov'
  if (kind === 'audio') return 'mp3'
  if (kind === 'image') return 'png'
  return 'mp4'
}

function storeableUrl(url: string, assetId: string): string {
  if (!url) return `asset:${assetId}`
  if (url.startsWith('asset:')) return url
  if (url.startsWith('clipora-media://') && url.length <= URL_LIMIT) return url
  if (url.startsWith('data:') && url.length <= URL_LIMIT) return url
  return `asset:${assetId}`
}

async function dataUrlToBase64(url: string): Promise<{ dataBase64: string; mime: string | null }> {
  const match = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/.exec(url)
  const payload = match?.[3]
  if (!match || payload == null) throw new Error('An image in this project could not be saved.')
  const mime = match[1] ?? null
  if (match[2]) return { dataBase64: payload, mime }
  const bytes = new TextEncoder().encode(decodeURIComponent(payload))
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return { dataBase64: btoa(binary), mime }
}

async function blobUrlToBase64(url: string): Promise<{ dataBase64: string; mime: string | null }> {
  const response = await fetch(url)
  if (!response.ok) throw new Error('A media file in this project could not be read for saving.')
  const blob = await response.blob()
  const buffer = await blob.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunk = 0x8000
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk))
  }
  return { dataBase64: btoa(binary), mime: blob.type || null }
}

async function materializeAsset(input: {
  id: string
  kind: 'video' | 'image' | 'audio'
  name: string
  url: string
  durationMs: number | null
  peaks: number[] | null
}): Promise<AssetWrite> {
  const durationMs = input.durationMs == null ? null : asMs(input.durationMs)
  const peaks = asPeaks(input.peaks)
  const mediaId = mediaAssetId(input.url)
  if (mediaId) {
    return {
      id: input.id,
      kind: input.kind,
      name: input.name,
      extension: extensionFor(input.kind, input.name),
      sourceAssetId: mediaId,
      durationMs,
      peaks,
    }
  }

  if (input.url.startsWith('data:')) {
    const { dataBase64, mime } = await dataUrlToBase64(input.url)
    return {
      id: input.id,
      kind: input.kind,
      name: input.name,
      extension: extensionFor(input.kind, input.name, mime),
      dataBase64,
      durationMs,
      peaks,
    }
  }

  if (input.url.startsWith('blob:')) {
    const { dataBase64, mime } = await blobUrlToBase64(input.url)
    return {
      id: input.id,
      kind: input.kind,
      name: input.name,
      extension: extensionFor(input.kind, input.name, mime),
      dataBase64,
      durationMs,
      peaks,
    }
  }

  throw new Error(`“${input.name}” is not available to save with this project. Import it again, then save.`)
}

function collectEntries(clips: EditClip[], materials: StudioMaterial[], gallery: StudioMaterial[]): Array<{
  id: string
  kind: 'video' | 'image' | 'audio'
  name: string
  url: string
  durationMs: number | null
  peaks: number[] | null
}> {
  const byId = new Map<string, { id: string; kind: 'video' | 'image' | 'audio'; name: string; url: string; durationMs: number | null; peaks: number[] | null }>()

  const remember = (id: string, kind: 'video' | 'image' | 'audio', name: string, url: string, durationMs: number | null, peaks: number[] | null): void => {
    if (!id || !url || byId.has(id)) return
    byId.set(id, { id, kind, name, url, durationMs, peaks })
  }

  for (const clip of clips) {
    remember(clip.assetId, clip.kind, clip.name, clip.url, clip.durationMs, clip.peaks)
    if (clip.posterUrl && clip.posterUrl !== clip.url && !clip.posterUrl.startsWith('clipora-media://')) {
      remember(`${clip.assetId}-poster`, 'image', `${clip.name}-poster.png`, clip.posterUrl, null, null)
    }
  }
  for (const item of materials) {
    remember(item.id, item.kind, item.name, item.url, item.durationMs, item.peaks)
    if (item.posterUrl && item.posterUrl !== item.url && !item.posterUrl.startsWith('clipora-media://')) {
      remember(`${item.id}-poster`, 'image', `${item.name}-poster.png`, item.posterUrl, null, null)
    }
  }
  for (const item of gallery) {
    remember(item.id, item.kind, item.name, item.url, item.durationMs, item.peaks)
  }

  return [...byId.values()]
}

function remapItem<T extends { id: string; url: string; posterUrl: string | null }>(item: T, assetIds: Set<string>): T {
  const url = storeableUrl(item.url, item.id)
  const posterUrl = item.posterUrl
    ? storeableUrl(item.posterUrl, assetIds.has(`${item.id}-poster`) ? `${item.id}-poster` : item.id)
    : null
  return { ...item, url, posterUrl }
}

function projectDisplayName(): string {
  const state = useEditorStore.getState()
  const selected = state.clips.find((clip) => clip.track === 'video' && clip.groupId === state.selectedGroupId) ?? state.clips.find((clip) => clip.track === 'video')
  return (state.projectName || selected?.name || 'Untitled project').trim().slice(0, 120) || 'Untitled project'
}

export async function saveCurrentProjectSession(): Promise<ProjectSessionDocument> {
  const state = useEditorStore.getState()
  state.pause()

  const name = projectDisplayName()
  let projectId = state.projectId
  if (!projectId) {
    const created = await unwrap(await getDesktop().projects.create({ name }))
    projectId = created.id
    useEditorStore.getState().bindProject(projectId, created.name)
  }

  const entries = collectEntries(state.clips, state.materials, state.gallery)
  const assets = await Promise.all(entries.map((entry) => materializeAsset(entry)))
  const assetIds = new Set(assets.map((asset) => asset.id))

  const session: ProjectSessionSaveInput['session'] = {
    version: 1,
    aspect: state.aspect,
    background: state.background,
    captionScale: Number.isFinite(state.captionScale) ? Math.min(3, Math.max(0.5, state.captionScale)) : 1,
    caption: state.caption.slice(0, 4_000),
    mediaReady: state.mediaReady,
    currentTimeMs: asMs(state.currentTimeMs),
    timelineLengthMs: asMs(state.timelineLengthMs),
    zoom: Number.isFinite(state.zoom) ? Math.min(16, Math.max(1, state.zoom)) : 1,
    videoShown: state.videoShown,
    imageShown: state.imageShown,
    audioShown: state.audioShown,
    captionsShown: state.captionsShown,
    textShown: state.textShown,
    videoMuted: state.videoMuted,
    audioMuted: state.audioMuted,
    musicShown: state.musicShown,
    musicMuted: state.musicMuted,
    musicVolume: Number.isFinite(state.musicVolume) ? Math.min(100, Math.max(0, state.musicVolume)) : 32,
    showSpeakers: state.showSpeakers,
    followCaptions: state.followCaptions,
    mutedSpeakers: state.mutedSpeakers.map((speaker) => speaker.slice(0, 80)).slice(0, 40),
    clipWords: {
      quote: state.clipWords.quote.slice(0, 20_000),
      summary: state.clipWords.summary.slice(0, 20_000),
      transcript: state.clipWords.transcript.slice(0, 200_000),
    },
    clips: state.clips.map((clip) => {
      const url = storeableUrl(clip.url, clip.assetId)
      const posterUrl = clip.posterUrl
        ? storeableUrl(clip.posterUrl, assetIds.has(`${clip.assetId}-poster`) ? `${clip.assetId}-poster` : clip.assetId)
        : null
      return sanitizeClip(clip, url, posterUrl)
    }),
    segments: state.segments.map(sanitizeSegment),
    chapters: state.chapters.map(sanitizeChapter),
    materials: state.materials.map((item) => {
      const remapped = remapItem(item, assetIds)
      return sanitizeMaterial(item, remapped.url, remapped.posterUrl)
    }),
    gallery: state.gallery.map((item) => {
      const remapped = remapItem(item, assetIds)
      return sanitizeMaterial(item, remapped.url, remapped.posterUrl)
    }),
  }

  const document = await unwrap(
    await getDesktop().projects.saveSession({
      id: projectId,
      name,
      session,
      assets,
    }),
  )

  useEditorStore.getState().applySession(projectId, document)
  void getDesktop().preferences.set({ lastOpenedProjectId: projectId })
  return document
}

export async function openProjectSession(projectId: string, projectName: string): Promise<void> {
  useEditorStore.getState().pause()
  useEditorStore.getState().clearSession()
  useEditorStore.getState().bindProject(projectId, projectName)
  useEditorStore.getState().setReturnTo('/projects')
  const document = await unwrap(await getDesktop().projects.loadSession({ id: projectId }))
  if (document) useEditorStore.getState().applySession(projectId, document)
  void getDesktop().preferences.set({ lastOpenedProjectId: projectId })
}
