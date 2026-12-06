import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BrowserWindow, session } from 'electron'
import { APP_NAME } from '@shared/constants/app'
import { resolveAppIconPath } from './app-icon'
import { windowChromeFor } from './platform/window-chrome'
import { getRendererOrigin, startRendererServer } from './renderer-server'

let mainWindow: BrowserWindow | null = null
let policyInstalled = false

export function getMainWindow(): BrowserWindow | null {
  return mainWindow
}

function resolveBuiltFile(folder: 'preload' | 'renderer', names: string[]): string {
  const here = dirname(fileURLToPath(import.meta.url))
  for (const name of names) {
    const candidate = join(here, '..', folder, name)
    if (existsSync(candidate)) return candidate
  }
  throw new Error(`Could not find the built ${folder} entry.`)
}

function resolveRendererRoot(): string {
  return dirname(resolveBuiltFile('renderer', ['index.html']))
}

const YOUTUBE_EMBED_REFERER = 'https://clipora.ng/'
const YOUTUBE_REQUEST_FILTER = {
  urls: ['*://*.youtube.com/*', '*://*.youtube-nocookie.com/*', '*://youtube.com/*', '*://youtu.be/*'],
}

function isHttpReferer(value: string | undefined): boolean {
  if (!value) return false
  return value.startsWith('http://') || value.startsWith('https://')
}

function installYoutubeEmbedReferer(): void {
  session.defaultSession.webRequest.onBeforeSendHeaders(YOUTUBE_REQUEST_FILTER, (details, callback) => {
    const headers = { ...details.requestHeaders }
    let existing: string | undefined
    for (const key of Object.keys(headers)) {
      if (key.toLowerCase() === 'referer') {
        existing = headers[key]
        delete headers[key]
      }
    }
    // Keep a real http(s) Referer from the renderer (dev server / loopback). Only invent one for file:// parents.
    const preferred = getRendererOrigin()
    const referer = isHttpReferer(existing)
      ? existing!
      : preferred && preferred.startsWith('http')
        ? `${preferred}/`
        : YOUTUBE_EMBED_REFERER
    headers.Referer = referer
    callback({ requestHeaders: headers })
  })
}

function isAppDocumentUrl(url: string, isDev: boolean, devUrl: string | undefined): boolean {
  if (url.startsWith('file://')) return true
  if (devUrl && url.startsWith(devUrl)) return true
  if (url.startsWith('http://127.0.0.1:') || url.startsWith('http://localhost:')) return true
  if (isDev && (url.startsWith('http://localhost:') || url.startsWith('http://127.0.0.1:'))) return true
  return false
}

function installContentSecurityPolicy(isDev: boolean, devUrl: string | undefined): void {
  if (policyInstalled) return
  policyInstalled = true

  const connectApi =
    'https://api.clipora.ng https://*.clipora.ng http://localhost:* http://127.0.0.1:*'
  const frameSrc =
    'https://www.youtube.com https://youtube.com https://www.youtube-nocookie.com https://youtube-nocookie.com https://checkout.paystack.com https://js.paystack.co'
  const policy = isDev
    ? `default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.paystack.co; style-src 'self' 'unsafe-inline' https://js.paystack.co https://checkout.paystack.com; img-src 'self' data: blob: clipora-media: https://i.ytimg.com https://js.paystack.co https://checkout.paystack.com https://storage.poyo.ai https://*.poyo.ai; media-src 'self' blob: clipora-media: http://localhost:* http://127.0.0.1:*; frame-src ${frameSrc}; connect-src 'self' ws: ${connectApi} clipora-media: https://api.paystack.co https://standard.paystack.co https://checkout.paystack.com https://js.paystack.co`
    : `default-src 'self'; script-src 'self' https://js.paystack.co; style-src 'self' 'unsafe-inline' https://js.paystack.co https://checkout.paystack.com; img-src 'self' data: blob: clipora-media: https://i.ytimg.com https://js.paystack.co https://checkout.paystack.com https://storage.poyo.ai https://*.poyo.ai; media-src 'self' blob: clipora-media: http://localhost:* http://127.0.0.1:*; frame-src ${frameSrc}; connect-src 'self' clipora-media: ${connectApi} https://api.paystack.co https://standard.paystack.co https://checkout.paystack.com https://js.paystack.co`

  installYoutubeEmbedReferer()

  // Only stamp Clipora CSP onto our own documents. Applying it to YouTube subframe
  // responses strips their scripts and leaves a black/broken embed.
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    if (details.resourceType !== 'mainFrame' || !isAppDocumentUrl(details.url, isDev, devUrl)) {
      callback({ responseHeaders: details.responseHeaders })
      return
    }
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [policy],
      },
    })
  })
}

export function createMainWindow(): BrowserWindow {
  const isDev = Boolean(process.env.ELECTRON_RENDERER_URL)
  const chrome = windowChromeFor(process.platform)
  const devUrl = process.env.ELECTRON_RENDERER_URL

  installContentSecurityPolicy(isDev, devUrl)

  const icon = resolveAppIconPath()
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 720,
    show: false,
    backgroundColor: '#0B0B0F',
    title: APP_NAME,
    ...(icon ? { icon } : {}),
    autoHideMenuBar: process.platform !== 'darwin',
    titleBarStyle: chrome.titleBarStyle,
    ...(chrome.trafficLightPosition ? { trafficLightPosition: chrome.trafficLightPosition } : {}),
    ...(chrome.titleBarOverlay ? { titleBarOverlay: chrome.titleBarOverlay } : {}),
    webPreferences: {
      preload: resolveBuiltFile('preload', ['index.cjs', 'index.js', 'index.mjs']),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  })

  win.webContents.on('preload-error', (_event, preloadPath, error) => {
    console.error('[clipora] preload failed', preloadPath, error)
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event, url) => {
    if (devUrl && url.startsWith(devUrl)) return
    const loopback = getRendererOrigin()
    if (loopback && url.startsWith(loopback)) return
    event.preventDefault()
  })

  win.once('ready-to-show', () => {
    win.webContents.setAudioMuted(false)
    win.show()
  })

  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null
  })

  void (async () => {
    if (isDev && devUrl) {
      await win.loadURL(devUrl)
      return
    }
    try {
      const base = await startRendererServer(resolveRendererRoot())
      await win.loadURL(`${base}/`)
    } catch (cause) {
      console.error('[clipora] loopback renderer server failed; falling back to file://', cause)
      await win.loadFile(resolveBuiltFile('renderer', ['index.html']))
    }
  })()

  mainWindow = win
  return win
}
