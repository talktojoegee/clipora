import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BrowserWindow, session } from 'electron'
import { APP_NAME } from '@shared/constants/app'
import { resolveAppIconPath } from './app-icon'
import { windowChromeFor } from './platform/window-chrome'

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

function installContentSecurityPolicy(isDev: boolean): void {
  if (policyInstalled) return
  policyInstalled = true

  const policy = isDev
    ? "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.paystack.co; style-src 'self' 'unsafe-inline' https://js.paystack.co https://checkout.paystack.com; img-src 'self' data: blob: clipora-media: https://i.ytimg.com https://js.paystack.co https://checkout.paystack.com; media-src 'self' blob: clipora-media: http://localhost:* http://127.0.0.1:*; frame-src https://www.youtube-nocookie.com https://checkout.paystack.com https://js.paystack.co; connect-src 'self' ws: http://localhost:* http://127.0.0.1:* clipora-media: https://api.paystack.co https://standard.paystack.co https://checkout.paystack.com https://js.paystack.co"
    : "default-src 'self'; script-src 'self' https://js.paystack.co; style-src 'self' 'unsafe-inline' https://js.paystack.co https://checkout.paystack.com; img-src 'self' data: blob: clipora-media: https://i.ytimg.com https://js.paystack.co https://checkout.paystack.com; media-src 'self' blob: clipora-media: http://localhost:* http://127.0.0.1:*; frame-src https://www.youtube-nocookie.com https://checkout.paystack.com https://js.paystack.co; connect-src 'self' clipora-media: http://localhost:* http://127.0.0.1:* https://api.paystack.co https://standard.paystack.co https://checkout.paystack.com https://js.paystack.co"

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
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

  installContentSecurityPolicy(isDev)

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
    event.preventDefault()
  })

  win.once('ready-to-show', () => {
    win.webContents.setAudioMuted(false)
    win.show()
  })

  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null
  })

  if (isDev && devUrl) {
    void win.loadURL(devUrl)
  } else {
    void win.loadFile(resolveBuiltFile('renderer', ['index.html']))
  }

  mainWindow = win
  return win
}
