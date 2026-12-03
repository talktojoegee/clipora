import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { findExecutable } from './find-executable'
import { inspectFfmpeg } from './ffmpeg-service'

const directories: string[] = []

afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true })
  }
})

function tempDir(): string {
  const directory = mkdtempSync(join(tmpdir(), 'clipora-bin-'))
  directories.push(directory)
  return directory
}

describe('executable lookup', () => {
  it('finds an executable directory entry and skips empty PATH segments', () => {
    const directory = tempDir()
    const binary = join(directory, 'ffmpeg')
    writeFileSync(binary, '')
    chmodSync(binary, 0o755)

    expect(findExecutable('ffmpeg', `${directory}${delimiter}${delimiter}`, 'darwin')).toBe(binary)
    expect(findExecutable('ffprobe', directory, 'darwin')).toBeNull()
  })
})

describe('ffmpeg inspection', () => {
  it('reports a real miss when the tools are absent', () => {
    const directory = tempDir()
    const status = inspectFfmpeg(directory, 'darwin')
    expect(status.status).toBe('not-found')
    expect(status.ffmpegPath).toBeNull()
  })

  it('reports both binaries without claiming that probe works', () => {
    const directory = tempDir()
    for (const name of ['ffmpeg', 'ffprobe']) {
      const binary = join(directory, name)
      writeFileSync(binary, '')
      chmodSync(binary, 0o755)
    }

    const status = inspectFfmpeg(directory, 'darwin')
    expect(status.status).toBe('found')
    expect(status.message).toContain('not implemented')
  })
})
