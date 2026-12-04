import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { openDatabase } from './client'
import { readPreferences, writePreferences, createAppDatabase } from './preferences'
import { listProjects } from './projects'

const directories: string[] = []

afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true })
  }
})

describe('local database', () => {
  it('applies migrations once and round-trips preferences', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'clipora-db-'))
    directories.push(directory)
    const file = join(directory, 'clipora.sqlite')

    const first = openDatabase(file)
    const db = createAppDatabase(first.sqlite)
    expect(first.schemaVersion).toBe(3)
    expect(await readPreferences(db)).toMatchObject({
      sidebarCollapsed: false,
      lastOpenedProjectId: null,
      theme: 'dark',
      watchRecordings: false,
      recordingSource: 'obs',
      openAtLogin: false,
    })
    expect(await listProjects(db)).toEqual([])

    const saved = await writePreferences(db, { sidebarCollapsed: true, lastOpenedProjectId: 'project-1' })
    expect(saved.sidebarCollapsed).toBe(true)
    expect(saved.lastOpenedProjectId).toBe('project-1')
    first.sqlite.close()

    const second = openDatabase(file)
    const reopened = createAppDatabase(second.sqlite)
    expect(second.schemaVersion).toBe(3)
    expect((await readPreferences(reopened)).sidebarCollapsed).toBe(true)
    second.sqlite.close()
  })
})
