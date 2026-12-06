import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export interface BundledFfmpegPaths {
  ffmpegPath: string | null
  ffprobePath: string | null
  source: 'bundled' | null
}

function binaryNames(platform: NodeJS.Platform): { ffmpeg: string; ffprobe: string } {
  if (platform === 'win32') return { ffmpeg: 'ffmpeg.exe', ffprobe: 'ffprobe.exe' }
  return { ffmpeg: 'ffmpeg', ffprobe: 'ffprobe' }
}

function candidateDirs(platform: NodeJS.Platform = process.platform, arch: string = process.arch): string[] {
  const here = dirname(fileURLToPath(import.meta.url))
  const key = `${platform}-${arch}`
  const dirs: string[] = []

  // Packaged app: electron-builder copies resources/ffmpeg/<platform>-<arch> → resources/ffmpeg
  if (typeof process.resourcesPath === 'string' && process.resourcesPath) {
    dirs.push(join(process.resourcesPath, 'ffmpeg'))
  }

  // Dev / tests: repo resources from src/main/services/media or out/main/services/media
  dirs.push(join(here, '../../../../resources/ffmpeg', key))

  return dirs
}

function pickExisting(dir: string, name: string): string | null {
  const path = join(dir, name)
  return existsSync(path) ? path : null
}

/** Prefer Clipora-shipped ffmpeg/ffprobe so users never install them. */
export function resolveBundledFfmpeg(
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch,
): BundledFfmpegPaths {
  const names = binaryNames(platform)
  for (const dir of candidateDirs(platform, arch)) {
    const ffmpegPath = pickExisting(dir, names.ffmpeg)
    const ffprobePath = pickExisting(dir, names.ffprobe)
    if (ffmpegPath && ffprobePath) {
      return { ffmpegPath, ffprobePath, source: 'bundled' }
    }
  }
  return { ffmpegPath: null, ffprobePath: null, source: null }
}
