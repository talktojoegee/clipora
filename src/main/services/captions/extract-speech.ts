import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const MAX_AUDIO_BYTES = 28_000_000

export async function extractSpeech(ffmpegPath: string, filePath: string): Promise<Buffer> {
  const dir = await mkdtemp(join(tmpdir(), 'clipora-speech-'))
  const out = join(dir, 'speech.mp3')
  try {
    await transcode(ffmpegPath, filePath, out)
    const audio = await readFile(out)
    if (audio.length < 1000) throw new Error('No speech could be read from this video. Nothing was transcribed.')
    if (audio.length > MAX_AUDIO_BYTES) throw new Error('This video is too long to read for captions right now. Nothing was transcribed.')
    return audio
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

function transcode(ffmpegPath: string, filePath: string, out: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath, ['-y', '-i', filePath, '-vn', '-ac', '1', '-ar', '16000', '-b:a', '64k', out], {
      stdio: ['ignore', 'ignore', 'pipe'],
    })
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      reject(new Error('Reading the speech took too long. Nothing was transcribed.'))
    }, 120_000)
    child.on('error', (error) => {
      clearTimeout(timer)
      reject(error)
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code === 0) resolve()
      else reject(new Error('FFmpeg could not read the speech in this video. Nothing was transcribed.'))
    })
  })
}
