import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { openDatabase } from './client'
import { createAppDatabase } from './preferences'
import { archiveProject, createProject, deleteProject, duplicateProject, listProjects, renameProject, restoreProject } from './projects'

const directories: string[] = []

afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true })
  }
})

function setup(): { root: string; close: () => void; db: ReturnType<typeof createAppDatabase> } {
  const directory = mkdtempSync(join(tmpdir(), 'clipora-projects-'))
  directories.push(directory)
  const root = join(directory, 'Projects')
  const opened = openDatabase(join(directory, 'clipora.sqlite'))
  return { root, db: createAppDatabase(opened.sqlite), close: () => opened.sqlite.close() }
}

describe('project library', () => {
  it('creates, renames, archives, restores, duplicates and deletes a project folder', async () => {
    const { root, db, close } = setup()
    const created = await createProject(db, root, 'Kendall webinar')
    expect(created.storagePath).toContain(created.id)
    expect(created.status).toBe('draft')

    const renamed = await renameProject(db, created.id, 'Kendall studio')
    expect(renamed.name).toBe('Kendall studio')

    const archived = await archiveProject(db, created.id)
    expect(archived.status).toBe('archived')
    expect(await listProjects(db)).toEqual([])
    expect(await listProjects(db, { status: 'archived' })).toHaveLength(1)

    const restored = await restoreProject(db, created.id)
    expect(restored.status).toBe('draft')

    const copy = await duplicateProject(db, root, created.id)
    expect(copy.id).not.toBe(created.id)
    expect(copy.name).toBe('Copy of Kendall studio')
    expect((await listProjects(db, { sort: 'name' })).map((project) => project.name)).toEqual([
      'Copy of Kendall studio',
      'Kendall studio',
    ])

    await deleteProject(db, root, copy.id)
    expect(await listProjects(db, { query: 'copy' })).toEqual([])
    close()
  })
})