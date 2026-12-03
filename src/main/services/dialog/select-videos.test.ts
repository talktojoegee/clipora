import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { selectVideos } from './select-videos'

const directories: string[] = []

afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true })
  }
})

describe('video selection', () => {
  it('returns no files when the dialog is cancelled', async () => {
    const selection = await selectVideos({
      showOpenDialog: async () => ({ canceled: true, filePaths: [] }),
    })
    expect(selection).toEqual({ canceled: true, files: [] })
  })

  it('reads name and size for files the dialog returns', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'clipora-video-'))
    directories.push(directory)
    const file = join(directory, 'episode.mp4')
    writeFileSync(file, Buffer.alloc(2048))

    const selection = await selectVideos({
      showOpenDialog: async () => ({ canceled: false, filePaths: [file] }),
    })

    expect(selection.canceled).toBe(false)
    expect(selection.files[0]).toMatchObject({
      name: 'episode.mp4',
      sizeBytes: 2048,
      extension: 'mp4',
      path: file,
    })
  })
})
