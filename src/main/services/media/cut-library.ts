import { createWriteStream, existsSync, statSync } from 'node:fs'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { Readable } from 'node:stream'
import { spawn } from 'node:child_process'
import { safeDownloadName } from './save-export'

const MIN_VIDEO_BYTES = 8_000

export function cutsRoot(cliporaRoot: string): string {
  return join(cliporaRoot, 'Cuts')
}

export function libraryFilePath(cliporaRoot: string, batchId: string, fileName: string): string {
  const safeBatch = batchId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80) || 'batch'
  const extension = fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase() : 'txt'
  const safeName = safeDownloadName(fileName, extension)
  return join(cutsRoot(cliporaRoot), safeBatch, safeName)
}

async function ensureParent(filePath: string): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true })
}

export async function writeLibraryText(cliporaRoot: string, batchId: string, fileName: string, text: string): Promise<string> {
  const path = libraryFilePath(cliporaRoot, batchId, fileName)
  await ensureParent(path)
  await writeFile(path, text, 'utf8')
  return path
}

export async function writeLibraryBytes(cliporaRoot: string, batchId: string, fileName: string, dataBase64: string): Promise<string> {
  const path = libraryFilePath(cliporaRoot, batchId, fileName)
  await ensureParent(path)
  const bytes = Buffer.from(dataBase64, 'base64')
  if (bytes.length === 0) throw new Error('That file is empty. Nothing was saved.')
  await writeFile(path, bytes)
  return path
}

export async function saveRemoteToLibrary(
  cliporaRoot: string,
  batchId: string,
  fileName: string,
  url: string,
): Promise<string> {
  const path = libraryFilePath(cliporaRoot, batchId, fileName)
  if (existsSync(path) && statSync(path).size >= MIN_VIDEO_BYTES) return path
  if (existsSync(path)) await unlink(path).catch(() => undefined)
  await ensureParent(path)
  let response: Response
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(300_000) })
  } catch {
    throw new Error('This cut could not be downloaded to this Mac.')
  }
  const type = response.headers.get('content-type') ?? ''
  if (!response.ok || !response.body || type.includes('application/json') || type.includes('text/')) {
    throw new Error('This cut could not be downloaded to this Mac.')
  }
  try {
    const nodeStream = Readable.fromWeb(response.body as import('node:stream/web').ReadableStream)
    await pipeline(nodeStream, createWriteStream(path))
  } catch {
    await unlink(path).catch(() => undefined)
    throw new Error('This cut could not be downloaded to this Mac.')
  }
  if (!existsSync(path) || statSync(path).size < MIN_VIDEO_BYTES) {
    await unlink(path).catch(() => undefined)
    throw new Error('This cut file is empty. Nothing was opened in Studio.')
  }
  return path
}

export async function removeLibraryPath(cliporaRoot: string, filePath: string): Promise<void> {
  const root = resolve(cutsRoot(cliporaRoot))
  const target = resolve(filePath)
  const prefix = root.endsWith(sep) ? root : `${root}${sep}`
  if (target !== root && !target.startsWith(prefix)) {
    throw new Error('That file is outside the Clipora Cuts folder.')
  }
  if (existsSync(target)) await unlink(target)
}

export async function extractAudioToLibrary(
  ffmpegPath: string,
  cliporaRoot: string,
  batchId: string,
  fileName: string,
  sourcePath: string,
): Promise<string> {
  if (!existsSync(sourcePath)) throw new Error('That clip is no longer on this Mac.')
  const path = libraryFilePath(cliporaRoot, batchId, fileName.endsWith('.mp3') ? fileName : `${fileName}.mp3`)
  if (existsSync(path)) return path
  await ensureParent(path)
  await new Promise<void>((resolve, reject) => {
    const child = spawn(ffmpegPath, ['-y', '-i', sourcePath, '-vn', '-c:a', 'libmp3lame', '-q:a', '4', path], {
      stdio: ['ignore', 'ignore', 'pipe'],
    })
    const timer = setTimeout(() => child.kill('SIGKILL'), 120_000)
    child.on('error', (error) => {
      clearTimeout(timer)
      reject(error)
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code === 0) resolve()
      else reject(new Error('The audio for this cut could not be written.'))
    })
  })
  return path
}
