import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { isAbsolute, join, relative, resolve } from 'node:path'

export const PROJECT_FOLDERS = [
  'source',
  'audio',
  'transcripts',
  'analysis',
  'clips',
  'subtitles',
  'thumbnails',
  'renders',
  'exports',
] as const

export interface ProjectManifest {
  id: string
  name: string
  createdAt: number
  updatedAt: number
}

export function assertInsideLibrary(root: string, target: string): void {
  const library = resolve(root)
  const path = resolve(target)
  const fromRoot = relative(library, path)
  if (fromRoot === '' || fromRoot.startsWith('..') || isAbsolute(fromRoot)) {
    throw new Error('Refusing to change a folder outside the Clipora project library.')
  }
}

export async function createProjectTree(root: string, manifest: ProjectManifest): Promise<string> {
  const storagePath = join(resolve(root), manifest.id)
  assertInsideLibrary(root, storagePath)
  await mkdir(storagePath, { recursive: true })
  await Promise.all(PROJECT_FOLDERS.map((folder) => mkdir(join(storagePath, folder), { recursive: true })))
  await writeProjectManifest(storagePath, manifest)
  return storagePath
}

export async function writeProjectManifest(storagePath: string, manifest: ProjectManifest): Promise<void> {
  await writeFile(join(storagePath, 'project.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
}

export async function readProjectManifest(storagePath: string): Promise<ProjectManifest> {
  const raw = await readFile(join(storagePath, 'project.json'), 'utf8')
  const parsed = JSON.parse(raw) as ProjectManifest
  if (!parsed?.id || !parsed.name) throw new Error('The project file could not be read.')
  return parsed
}

export async function duplicateProjectTree(root: string, sourcePath: string, manifest: ProjectManifest): Promise<string> {
  assertInsideLibrary(root, sourcePath)
  const storagePath = join(resolve(root), manifest.id)
  assertInsideLibrary(root, storagePath)
  await cp(sourcePath, storagePath, { recursive: true })
  await writeProjectManifest(storagePath, manifest)
  return storagePath
}

export async function removeProjectTree(root: string, storagePath: string): Promise<void> {
  assertInsideLibrary(root, storagePath)
  await rm(storagePath, { recursive: true, force: true })
}
