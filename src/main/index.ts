import { app, BrowserWindow, protocol } from 'electron'
import { join } from 'node:path'
import { APP_NAME } from '@shared/constants/app'
import { applyAppIcon } from './app-icon'
import { registerIpc } from './ipc/register'
import { installApplicationMenu } from './menu'
import { startDesktopRuntime } from './runtime'
import { installMediaProtocol } from './services/media/media-protocol'
import { stopRendererServer } from './renderer-server'
import { createMainWindow, getMainWindow } from './window'

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'clipora-media',
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true },
  },
])

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
process.title = APP_NAME
app.setName(APP_NAME)
app.setPath('userData', join(app.getPath('appData'), APP_NAME))

const hasLock = app.requestSingleInstanceLock()

if (!hasLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const win = getMainWindow()
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.focus()
  })

  void app.whenReady().then(() => {
    applyAppIcon()
    installMediaProtocol()
    const runtime = startDesktopRuntime()
    registerIpc({
      database: runtime.database,
      projectsRoot: runtime.projectsRoot,
      getInfo: runtime.getInfo,
      getWindow: getMainWindow,
    })
    installApplicationMenu()
    createMainWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
    })

    app.on('before-quit', () => {
      stopRendererServer()
      runtime.close()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
