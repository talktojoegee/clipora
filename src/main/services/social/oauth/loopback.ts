import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { randomBytes } from 'node:crypto'
import { shell } from 'electron'

function readUrl(req: IncomingMessage): URL {
  return new URL(req.url ?? '/', `http://${req.headers.host ?? '127.0.0.1'}`)
}

function sendPage(res: ServerResponse, title: string, body: string): void {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
  res.end(`<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body style="font-family:system-ui;padding:2rem;background:#0c1018;color:#f4f4f8"><h1 style="font-size:1.25rem">${title}</h1><p>${body}</p></body></html>`)
}

export async function captureOAuthRedirect(input: {
  buildAuthorizeUrl: (redirectUri: string, state: string) => string
  timeoutMs?: number
}): Promise<{ code: string; redirectUri: string; state: string }> {
  const state = randomBytes(16).toString('hex')
  const timeoutMs = input.timeoutMs ?? 180_000

  return new Promise((resolve, reject) => {
    let settled = false
    const server = createServer((req, res) => {
      try {
        const url = readUrl(req)
        if (url.pathname !== '/callback') {
          res.writeHead(404).end()
          return
        }
        const error = url.searchParams.get('error')
        const errorDescription = url.searchParams.get('error_description')
        const returnedState = url.searchParams.get('state')
        const code = url.searchParams.get('code')
        if (error) {
          sendPage(res, 'Authorization failed', errorDescription || error)
          finish(new Error(errorDescription || error))
          return
        }
        if (!code || returnedState !== state) {
          sendPage(res, 'Authorization failed', 'The login response was incomplete. Return to Clipora and try again.')
          finish(new Error('The authorization response was incomplete.'))
          return
        }
        sendPage(res, 'Connected', 'You can close this window and return to Clipora.')
        finish(null, { code, redirectUri, state })
      } catch (cause) {
        finish(cause instanceof Error ? cause : new Error('Authorization failed.'))
      }
    })

    let redirectUri = ''
    let timer: NodeJS.Timeout | null = null

    const finish = (error: Error | null, value?: { code: string; redirectUri: string; state: string }): void => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      server.close()
      if (error) reject(error)
      else if (value) resolve(value)
      else reject(new Error('Authorization failed.'))
    }

    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      if (!address || typeof address === 'string') {
        finish(new Error('A local login listener could not be started.'))
        return
      }
      redirectUri = `http://127.0.0.1:${address.port}/callback`
      const authorizeUrl = input.buildAuthorizeUrl(redirectUri, state)
      timer = setTimeout(() => finish(new Error('Authorization timed out. Try connecting again.')), timeoutMs)
      void shell.openExternal(authorizeUrl).catch((cause) => {
        finish(cause instanceof Error ? cause : new Error('The browser could not be opened for login.'))
      })
    })

    server.on('error', (cause) => {
      finish(cause instanceof Error ? cause : new Error('A local login listener could not be started.'))
    })
  })
}
