import { spawn } from 'node:child_process'

export function parseProbeDuration(stdout: string): number | null {
  const seconds = Number(stdout.trim())
  if (!Number.isFinite(seconds) || seconds <= 0) return null
  return Math.round(seconds * 1000)
}

export function peaksFromPcm(samples: Int16Array, bars: number): number[] {
  if (samples.length === 0 || bars < 1) return []
  const block = Math.max(1, Math.floor(samples.length / bars))
  const peaks: number[] = []
  for (let index = 0; index < bars; index += 1) {
    let peak = 0
    const start = index * block
    const end = Math.min(samples.length, start + block)
    const stride = block > 64 ? 16 : 1
    for (let sample = start; sample < end; sample += stride) peak = Math.max(peak, Math.abs(samples[sample] ?? 0))
    peaks.push(Number((peak / 32768).toFixed(4)))
  }
  return peaks
}

function run(command: string, args: string[], timeoutMs: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    const chunks: Buffer[] = []
    let size = 0
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs)
    child.stdout.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > 12_000_000) {
        child.kill('SIGKILL')
        return
      }
      chunks.push(chunk)
    })
    child.on('error', (error) => {
      clearTimeout(timer)
      reject(error)
    })
    child.on('close', () => {
      clearTimeout(timer)
      resolve(Buffer.concat(chunks))
    })
  })
}

export async function probeDuration(ffprobePath: string | null, filePath: string): Promise<number | null> {
  if (!ffprobePath) return null
  try {
    const stdout = await run(ffprobePath, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', filePath], 15_000)
    return parseProbeDuration(stdout.toString('utf8'))
  } catch {
    return null
  }
}

export async function probePeaks(ffmpegPath: string | null, filePath: string): Promise<number[] | null> {
  if (!ffmpegPath) return null
  try {
    const stdout = await run(ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-i', filePath, '-ac', '1', '-ar', '500', '-f', 's16le', 'pipe:1'], 30_000)
    if (stdout.length < 2) return null
    const samples = new Int16Array(stdout.buffer, stdout.byteOffset, Math.floor(stdout.length / 2))
    return peaksFromPcm(samples, 240)
  } catch {
    return null
  }
}
