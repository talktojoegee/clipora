#!/usr/bin/env node
/**
 * Downloads ffmpeg + ffprobe into resources/ffmpeg/<platform>-<arch>/
 * so Clipora can ship them with the desktop app (no user install).
 *
 * Usage:
 *   node scripts/ensure-ffmpeg.mjs
 *   node scripts/ensure-ffmpeg.mjs --current
 *   node scripts/ensure-ffmpeg.mjs --all
 *   node scripts/ensure-ffmpeg.mjs --platform win32 --arch x64
 */
import { execFileSync } from 'node:child_process'
import {
  chmodSync,
  copyFileSync,
  createWriteStream,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { createGunzip } from 'node:zlib'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_ROOT = join(ROOT, 'resources', 'ffmpeg')
const EUGENEWARE_TAG = 'b6.1.1'
const EUGENEWARE_BASE = `https://github.com/eugeneware/ffmpeg-static/releases/download/${EUGENEWARE_TAG}`
const BTBN_WINARM =
  'https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/download/latest/ffmpeg-n8.1-latest-winarm64-gpl-8.1.zip'

const TARGETS = {
  'darwin-arm64': { kind: 'eugeneware', ffmpeg: 'ffmpeg-darwin-arm64', ffprobe: 'ffprobe-darwin-arm64' },
  'darwin-x64': { kind: 'eugeneware', ffmpeg: 'ffmpeg-darwin-x64', ffprobe: 'ffprobe-darwin-x64' },
  'win32-x64': { kind: 'eugeneware', ffmpeg: 'ffmpeg-win32-x64', ffprobe: 'ffprobe-win32-x64', exe: true },
  'win32-arm64': { kind: 'btbn-zip', url: BTBN_WINARM, exe: true },
  'linux-x64': { kind: 'eugeneware', ffmpeg: 'ffmpeg-linux-x64', ffprobe: 'ffprobe-linux-x64' },
  'linux-arm64': { kind: 'eugeneware', ffmpeg: 'ffmpeg-linux-arm64', ffprobe: 'ffprobe-linux-arm64' },
}

function parseArgs(argv) {
  const out = { all: false, platform: null, arch: null }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--all') out.all = true
    else if (arg === '--current') continue
    else if (arg === '--platform') out.platform = argv[++i]
    else if (arg === '--arch') out.arch = argv[++i]
  }
  return out
}

function binaryNames(exe) {
  return {
    ffmpeg: exe ? 'ffmpeg.exe' : 'ffmpeg',
    ffprobe: exe ? 'ffprobe.exe' : 'ffprobe',
  }
}

function targetDir(key) {
  return join(OUT_ROOT, key)
}

function isComplete(key) {
  const spec = TARGETS[key]
  if (!spec) return false
  const names = binaryNames(Boolean(spec.exe))
  const dir = targetDir(key)
  return existsSync(join(dir, names.ffmpeg)) && existsSync(join(dir, names.ffprobe))
}

async function download(url, dest) {
  const response = await fetch(url, { redirect: 'follow' })
  if (!response.ok || !response.body) {
    throw new Error(`Download failed (${response.status}): ${url}`)
  }
  await pipeline(Readable.fromWeb(response.body), createWriteStream(dest))
}

async function downloadMaybeGzip(url, dest) {
  const response = await fetch(`${url}.gz`, { redirect: 'follow' })
  if (response.ok && response.body) {
    await pipeline(Readable.fromWeb(response.body), createGunzip(), createWriteStream(dest))
    return
  }
  await download(url, dest)
}

function findFile(root, name) {
  const stack = [root]
  while (stack.length) {
    const current = stack.pop()
    let entries = []
    try {
      entries = readdirSync(current, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      const full = join(current, entry.name)
      if (entry.isDirectory()) stack.push(full)
      else if (entry.name === name) return full
    }
  }
  return null
}

async function ensureEugeneware(key, spec) {
  const dir = targetDir(key)
  mkdirSync(dir, { recursive: true })
  const names = binaryNames(Boolean(spec.exe))
  const ffmpegDest = join(dir, names.ffmpeg)
  const ffprobeDest = join(dir, names.ffprobe)
  await downloadMaybeGzip(`${EUGENEWARE_BASE}/${spec.ffmpeg}`, ffmpegDest)
  await downloadMaybeGzip(`${EUGENEWARE_BASE}/${spec.ffprobe}`, ffprobeDest)
  if (!spec.exe) {
    chmodSync(ffmpegDest, 0o755)
    chmodSync(ffprobeDest, 0o755)
  }
  writeFileSync(join(dir, '.version'), `${EUGENEWARE_TAG}\n`, 'utf8')
}

async function ensureBtbnZip(key, spec) {
  const dir = targetDir(key)
  mkdirSync(dir, { recursive: true })
  const names = binaryNames(true)
  const zipPath = join(tmpdir(), `clipora-ffmpeg-${key}.zip`)
  const extractDir = join(tmpdir(), `clipora-ffmpeg-${key}-out`)
  rmSync(extractDir, { recursive: true, force: true })
  mkdirSync(extractDir, { recursive: true })
  try {
    await download(spec.url, zipPath)
    execFileSync('unzip', ['-o', zipPath, '-d', extractDir], { stdio: 'ignore' })
    const ffmpegSrc = findFile(extractDir, 'ffmpeg.exe')
    const ffprobeSrc = findFile(extractDir, 'ffprobe.exe')
    if (!ffmpegSrc || !ffprobeSrc) throw new Error(`FFmpeg binaries missing inside ${spec.url}`)
    copyFileSync(ffmpegSrc, join(dir, names.ffmpeg))
    copyFileSync(ffprobeSrc, join(dir, names.ffprobe))
    writeFileSync(join(dir, '.version'), 'btbn-winarm64-n8.1\n', 'utf8')
  } finally {
    try {
      unlinkSync(zipPath)
    } catch {
      /* ignore */
    }
    rmSync(extractDir, { recursive: true, force: true })
  }
}

async function ensureTarget(key) {
  const spec = TARGETS[key]
  if (!spec) throw new Error(`Unsupported FFmpeg target: ${key}`)
  if (isComplete(key)) {
    console.log(`[ffmpeg] ${key} already present`)
    return
  }
  console.log(`[ffmpeg] downloading ${key}…`)
  if (spec.kind === 'eugeneware') await ensureEugeneware(key, spec)
  else if (spec.kind === 'btbn-zip') await ensureBtbnZip(key, spec)
  else throw new Error(`Unknown kind for ${key}`)
  if (!isComplete(key)) throw new Error(`Failed to install FFmpeg for ${key}`)
  console.log(`[ffmpeg] ${key} ready`)
}

function resolveKeys(args) {
  if (args.all) return ['darwin-arm64', 'darwin-x64', 'win32-x64', 'win32-arm64']
  const platform = args.platform || process.platform
  const arch = args.arch || process.arch
  const key = `${platform}-${arch}`
  if (!TARGETS[key]) {
    throw new Error(`No FFmpeg bundle mapped for ${key}. Pass --platform/--arch or --all.`)
  }
  return [key]
}

const args = parseArgs(process.argv.slice(2))
mkdirSync(OUT_ROOT, { recursive: true })
for (const key of resolveKeys(args)) {
  await ensureTarget(key)
}

writeFileSync(
  join(OUT_ROOT, 'README.md'),
  `# Bundled FFmpeg

These binaries ship inside Clipora so users do not install FFmpeg themselves.

\`\`\`bash
npm run ffmpeg:ensure
npm run ffmpeg:ensure -- --all
\`\`\`
`,
  'utf8',
)
