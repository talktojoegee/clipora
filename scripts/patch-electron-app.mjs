import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const electronRoot = dirname(require.resolve('electron/package.json'))
const dist = join(electronRoot, 'dist')
const electronApp = join(dist, 'Electron.app')
const cliporaApp = join(dist, 'Clipora.app')
const pathFile = join(electronRoot, 'path.txt')
const iconSource = join(root, 'build/icon.icns')

function patchPlist(plistPath) {
  if (!existsSync(plistPath)) return
  let plist = readFileSync(plistPath, 'utf8')
  plist = plist
    .replaceAll('<string>Electron</string>', '<string>Clipora</string>')
    .replaceAll('<string>com.github.Electron</string>', '<string>com.clipora.desktop</string>')
  // Keep the binary filename as Electron unless we also rename MacOS/Electron.
  plist = plist.replace(
    '<key>CFBundleExecutable</key>\n\t<string>Clipora</string>',
    '<key>CFBundleExecutable</key>\n\t<string>Electron</string>',
  )
  writeFileSync(plistPath, plist)
}

// Prefer a Clipora.app bundle so macOS Dock uses that name, not Electron.app.
if (existsSync(electronApp)) {
  if (existsSync(cliporaApp)) rmSync(cliporaApp, { recursive: true, force: true })
  renameSync(electronApp, cliporaApp)
}

if (!existsSync(cliporaApp)) {
  console.warn('[clipora] Clipora.app was not found under electron/dist; skipped name patch.')
  process.exit(0)
}

patchPlist(join(cliporaApp, 'Contents/Info.plist'))

const iconTarget = join(cliporaApp, 'Contents/Resources/electron.icns')
if (existsSync(iconSource)) {
  mkdirSync(dirname(iconTarget), { recursive: true })
  copyFileSync(iconSource, iconTarget)
}

writeFileSync(pathFile, 'Clipora.app/Contents/MacOS/Electron')
console.log('[clipora] Dev app bundle renamed to Clipora.app.')
