import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'

const MIME: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
}

let server: Server | null = null
let origin: string | null = null

function send(res: ServerResponse, status: number, body: string, type = 'text/plain; charset=utf-8'): void {
  res.writeHead(status, {
    'Content-Type': type,
    'Content-Length': Buffer.byteLength(body),
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  })
  res.end(body)
}

function isLoopbackHost(hostHeader: string | undefined): boolean {
  if (!hostHeader) return false
  const host = hostHeader.split(':')[0]?.toLowerCase()
  return host === '127.0.0.1' || host === 'localhost'
}

function resolveSafePath(root: string, urlPath: string): string | null {
  const raw = decodeURIComponent(urlPath.split('?')[0] || '/')
  const relative = raw === '/' ? 'index.html' : raw.replace(/^\/+/, '')
  const resolved = normalize(join(root, relative))
  if (resolved !== root && !resolved.startsWith(root + sep)) return null
  return resolved
}

/**
 * Serve the packaged renderer over loopback HTTP so YouTube embeds get a real
 * http origin/Referer (file:// parents fail with YouTube error 153).
 */
export async function startRendererServer(rootDir: string): Promise<string> {
  if (origin && server) return origin
  if (!existsSync(join(rootDir, 'index.html'))) {
    throw new Error(`Renderer index.html missing under ${rootDir}`)
  }

  server = createServer((req: IncomingMessage, res: ServerResponse) => {
    if (!isLoopbackHost(req.headers.host)) {
      send(res, 403, 'Forbidden')
      return
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      send(res, 405, 'Method Not Allowed')
      return
    }

    const filePath = resolveSafePath(rootDir, req.url || '/')
    if (!filePath || !existsSync(filePath) || !statSync(filePath).isFile()) {
      send(res, 404, 'Not Found')
      return
    }

    const type = MIME[extname(filePath).toLowerCase()] || 'application/octet-stream'
    const size = statSync(filePath).size
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': size,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    })
    if (req.method === 'HEAD') {
      res.end()
      return
    }
    createReadStream(filePath).pipe(res)
  })

  await new Promise<void>((resolve, reject) => {
    server!.once('error', reject)
    server!.listen(0, '127.0.0.1', () => resolve())
  })

  const address = server.address()
  if (!address || typeof address === 'string') {
    throw new Error('Renderer server failed to bind a TCP port.')
  }
  origin = `http://127.0.0.1:${address.port}`
  return origin
}

export function getRendererOrigin(): string | null {
  return origin
}

export function stopRendererServer(): void {
  server?.close()
  server = null
  origin = null
}
