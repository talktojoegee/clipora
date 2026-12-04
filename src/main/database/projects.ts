import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import {
  projectSummarySchema,
  type ProjectListQuery,
  type ProjectSummary,
} from '@shared/schemas/ipc'
import type { ProjectSessionDocument, ProjectSessionSaveInput } from '@shared/schemas/project-session'
import {
  createProjectTree,
  duplicateProjectTree,
  readProjectManifest,
  removeProjectTree,
  writeProjectManifest,
} from '../services/projects/library'
import {
  loadProjectSession,
  rewriteSessionIdentity,
  saveProjectSession,
  sessionClipCount,
  sessionDurationMs,
} from '../services/projects/session'
import { projects } from './schema'
import type { AppDatabase } from './preferences'

function toSummary(row: {
  id: string
  name: string
  status: string
  sourceDurationMs: number | null
  clipCount: number
  storagePath: string | null
  archivedAt: number | null
  createdAt: number
  updatedAt: number
}): ProjectSummary {
  const parsed = projectSummarySchema.safeParse(row)
  if (!parsed.success) throw new Error('A stored project could not be read.')
  return parsed.data
}

export async function listProjects(db: AppDatabase, query?: ProjectListQuery | null): Promise<ProjectSummary[]> {
  const rows = await db.select().from(projects).all()
  const needle = query?.query?.trim().toLowerCase() ?? ''
  const status = query?.status ?? 'active'
  const sort = query?.sort ?? 'updated'

  const visible = rows
    .map(toSummary)
    .filter((project) => {
      if (status === 'archived') return project.status === 'archived'
      if (status === 'active') return project.status !== 'archived'
      return true
    })
    .filter((project) => (needle ? project.name.toLowerCase().includes(needle) : true))

  visible.sort((left, right) => {
    if (sort === 'name') return left.name.localeCompare(right.name)
    if (sort === 'created') return right.createdAt - left.createdAt
    return right.updatedAt - left.updatedAt
  })

  return visible
}

async function requireProject(db: AppDatabase, id: string): Promise<ProjectSummary> {
  const row = await db.select().from(projects).where(eq(projects.id, id)).get()
  if (!row) throw new Error('That project could not be found.')
  return toSummary(row)
}

export async function createProject(db: AppDatabase, root: string, name: string): Promise<ProjectSummary> {
  const now = Date.now()
  const id = randomUUID()
  const storagePath = await createProjectTree(root, { id, name, createdAt: now, updatedAt: now })

  try {
    await db
      .insert(projects)
      .values({
        id,
        name,
        status: 'draft',
        sourceDurationMs: null,
        clipCount: 0,
        storagePath,
        archivedAt: null,
        createdAt: now,
        updatedAt: now,
      })
      .run()
  } catch (error) {
    await removeProjectTree(root, storagePath).catch(() => undefined)
    throw error
  }

  return requireProject(db, id)
}

export async function renameProject(db: AppDatabase, id: string, name: string): Promise<ProjectSummary> {
  const current = await requireProject(db, id)
  const updatedAt = Date.now()
  await db.update(projects).set({ name, updatedAt }).where(eq(projects.id, id)).run()
  if (current.storagePath) {
    const manifest = await readProjectManifest(current.storagePath)
    await writeProjectManifest(current.storagePath, { ...manifest, name, updatedAt })
  }
  return requireProject(db, id)
}

export async function duplicateProject(db: AppDatabase, root: string, id: string): Promise<ProjectSummary> {
  const current = await requireProject(db, id)
  if (!current.storagePath) throw new Error('This project has no folder to duplicate.')
  const now = Date.now()
  const nextId = randomUUID()
  const name = `Copy of ${current.name}`.slice(0, 120)
  const storagePath = await duplicateProjectTree(root, current.storagePath, {
    id: nextId,
    name,
    createdAt: now,
    updatedAt: now,
  })

  try {
    await db
      .insert(projects)
      .values({
        id: nextId,
        name,
        status: current.clipCount > 0 ? 'ready' : 'draft',
        sourceDurationMs: current.sourceDurationMs,
        clipCount: current.clipCount,
        storagePath,
        archivedAt: null,
        createdAt: now,
        updatedAt: now,
      })
      .run()
    await rewriteSessionIdentity(storagePath, nextId, name)
  } catch (error) {
    await removeProjectTree(root, storagePath).catch(() => undefined)
    throw error
  }

  return requireProject(db, nextId)
}

export async function archiveProject(db: AppDatabase, id: string): Promise<ProjectSummary> {
  await requireProject(db, id)
  const archivedAt = Date.now()
  await db.update(projects).set({ status: 'archived', archivedAt, updatedAt: archivedAt }).where(eq(projects.id, id)).run()
  return requireProject(db, id)
}

export async function restoreProject(db: AppDatabase, id: string): Promise<ProjectSummary> {
  const current = await requireProject(db, id)
  if (current.status !== 'archived') return current
  const updatedAt = Date.now()
  await db.update(projects).set({ status: 'draft', archivedAt: null, updatedAt }).where(eq(projects.id, id)).run()
  return requireProject(db, id)
}

export async function deleteProject(db: AppDatabase, root: string, id: string): Promise<{ id: string }> {
  const current = await requireProject(db, id)
  if (current.storagePath) await removeProjectTree(root, current.storagePath)
  await db.delete(projects).where(eq(projects.id, id)).run()
  return { id }
}

export async function saveSession(db: AppDatabase, input: ProjectSessionSaveInput): Promise<ProjectSessionDocument> {
  const current = await requireProject(db, input.id)
  if (!current.storagePath) throw new Error('This project has no folder on this Mac.')
  if (current.name !== input.name) {
    await db.update(projects).set({ name: input.name, updatedAt: Date.now() }).where(eq(projects.id, input.id)).run()
    const manifest = await readProjectManifest(current.storagePath)
    await writeProjectManifest(current.storagePath, { ...manifest, name: input.name, updatedAt: Date.now() })
  }
  const document = await saveProjectSession(current.storagePath, input)
  const updatedAt = Date.now()
  await db
    .update(projects)
    .set({
      name: input.name,
      status: 'ready',
      clipCount: sessionClipCount(document),
      sourceDurationMs: sessionDurationMs(document) || null,
      updatedAt,
    })
    .where(eq(projects.id, input.id))
    .run()
  if (current.storagePath) {
    const manifest = await readProjectManifest(current.storagePath)
    await writeProjectManifest(current.storagePath, { ...manifest, name: input.name, updatedAt })
  }
  return document
}

export async function loadSession(db: AppDatabase, id: string): Promise<ProjectSessionDocument | null> {
  const current = await requireProject(db, id)
  if (!current.storagePath) return null
  return loadProjectSession(current.storagePath)
}
