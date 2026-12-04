import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { extname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { net, protocol } from 'electron'
import { AUDIO_EXTENSIONS, IMAGE_EXTENSIONS, VIDEO_EXTENSIONS } from '@shared/constants/app'

const files = new Map<string, string>()

export function mediaKind(filePath: string): 'video' | 'image' | 'audio' | null {
  const extension = extname(filePath).replace(/^\./, '').toLowerCase()
  if ((VIDEO_EXTENSIONS as readonly string[]).includes(extension)) return 'video'
  if ((IMAGE_EXTENSIONS as readonly string[]).includes(extension)) return 'image'
  if ((AUDIO_EXTENSIONS as readonly string[]).includes(extension)) return 'audio'
  return null
}

export function registerImportedFile(filePath: string): { id: string; url: string; kind: 'video' | 'image' | 'audio' } | null {
  const kind = mediaKind(filePath)
  if (!kind || !existsSync(filePath)) return null
  for (const [existingId, existingPath] of files) {
    if (existingPath === filePath) return { id: existingId, url: `clipora-media://${existingId}/${kind}`, kind }
  }
  const id = randomUUID()
  files.set(id, filePath)
  return { id, url: `clipora-media://${id}/${kind}`, kind }
}

/** Rehydrate a stable asset id after opening a saved project. */
export function registerFileAt(id: string, filePath: string): { id: string; url: string; kind: 'video' | 'image' | 'audio' } | null {
  const kind = mediaKind(filePath)
  if (!kind || !existsSync(filePath) || !id.trim()) return null
  files.set(id, filePath)
  return { id, url: `clipora-media://${id}/${kind}`, kind }
}

export function importedFilePath(id: string): string | null {
  const filePath = files.get(id)
  if (!filePath || !existsSync(filePath)) return null
  return filePath
}

export function installMediaProtocol(): void {
  protocol.handle('clipora-media', async (request) => {
    const id = new URL(request.url).hostname
    const filePath = files.get(id)
    if (!filePath || !existsSync(filePath)) return new Response('Missing media', { status: 404 })
    const headers = new Headers()
    const range = request.headers.get('range')
    if (range) headers.set('range', range)
    try {
      const response = await net.fetch(pathToFileURL(filePath).href, {
        headers,
        bypassCustomProtocolHandlers: true,
      })
      // Allow renderer canvas export (toDataURL) after fetch/draw of local media.
      const next = new Headers(response.headers)
      next.set('Access-Control-Allow-Origin', '*')
      next.set('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS')
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: next,
      })
    } catch {
      return new Response('Media unavailable', { status: 500 })
    }
  })
}
