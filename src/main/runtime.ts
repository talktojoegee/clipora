import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { app, safeStorage } from 'electron'
import type { DatabaseSync } from 'node:sqlite'
import { APP_NAME, APP_TAGLINE, APP_VERSION } from '@shared/constants/app'
import type { AppInfo } from '@shared/types/desktop'
import { openDatabase } from './database/client'
import { createAppDatabase, type AppDatabase } from './database/preferences'
import { hardwareAccelerationFor } from './platform/hardware'
import { createCredentialStore } from './platform/credential-store'
import { normalizePlatform } from './platform/normalize-platform'
import { windowChromeFor } from './platform/window-chrome'
import { inspectPythonSidecar } from './services/ai/python-sidecar'
import { inspectFfmpeg } from './services/media/ffmpeg-service'

export interface DesktopRuntime {
  database: AppDatabase | null
  projectsRoot: string
  getInfo: () => AppInfo
  close: () => void
}

export function startDesktopRuntime(): DesktopRuntime {
  const databasePath = join(app.getPath('userData'), 'clipora.sqlite')
  let sqlite: DatabaseSync | null = null
  let database: AppDatabase | null = null
  let schemaVersion = 0
  let databaseError: string | null = null

  try {
    const opened = openDatabase(databasePath)
    sqlite = opened.sqlite
    schemaVersion = opened.schemaVersion
    database = createAppDatabase(sqlite)
  } catch (error) {
    databaseError = error instanceof Error ? error.message : 'The local database could not be opened.'
  }

  const platform = normalizePlatform(process.platform)
  const chrome = windowChromeFor(process.platform)
  const projectsRoot = join(app.getPath('documents'), 'Clipora', 'Projects')
  mkdirSync(projectsRoot, { recursive: true })

  return {
    database,
    projectsRoot,
    close: () => {
      sqlite?.close()
      sqlite = null
      database = null
    },
    getInfo: () => {
      let credentials: AppInfo['credentials']
      try {
        const store = createCredentialStore(process.platform, safeStorage)
        credentials = {
          backend: store.backend,
          encryptionAvailable: store.isAvailable(),
          message: store.message,
        }
      } catch (error) {
        credentials = {
          backend: 'unavailable',
          encryptionAvailable: false,
          message: error instanceof Error ? error.message : 'Credential storage is unavailable.',
        }
      }

      return {
        name: APP_NAME,
        version: APP_VERSION,
        tagline: APP_TAGLINE,
        platform,
        arch: process.arch,
        electron: process.versions.electron ?? 'unknown',
        chrome: process.versions.chrome ?? 'unknown',
        node: process.versions.node ?? 'unknown',
        chromeInsets: {
          titleBarStyle: chrome.titleBarStyle,
          contentInsetTop: chrome.contentInsetTop,
          contentInsetLeft: chrome.contentInsetLeft,
        },
        paths: {
          userData: app.getPath('userData'),
          videos: app.getPath('videos'),
          temp: app.getPath('temp'),
          home: app.getPath('home'),
          logs: app.getPath('logs'),
        },
        database: databaseError
          ? { status: 'error', message: databaseError }
          : { status: 'ready', path: databasePath, schemaVersion },
        ffmpeg: inspectFfmpeg(),
        pythonSidecar: inspectPythonSidecar(),
        obs: {
          status: 'not-connected',
          message: 'OBS WebSocket is not connected.',
        },
        credentials,
        hardware: hardwareAccelerationFor(process.platform),
      }
    },
  }
}
