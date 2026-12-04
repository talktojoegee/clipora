import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { app, nativeImage } from 'electron'

function candidatePaths(): string[] {
  const here = dirname(fileURLToPath(import.meta.url))
  return [
    join(process.resourcesPath, 'icon.png'),
    join(app.getAppPath(), 'resources', 'icon.png'),
    join(app.getAppPath(), 'build', 'icon.png'),
    join(here, '../../resources/icon.png'),
    join(here, '../../build/icon.png'),
  ]
}

export function resolveAppIconPath(): string | null {
  for (const path of candidatePaths()) {
    if (existsSync(path)) return path
  }
  return null
}

export function applyAppIcon(): void {
  const path = resolveAppIconPath()
  if (!path) return
  const image = nativeImage.createFromPath(path)
  if (image.isEmpty()) return
  if (process.platform === 'darwin' && app.dock) {
    app.dock.setIcon(image)
  }
}
