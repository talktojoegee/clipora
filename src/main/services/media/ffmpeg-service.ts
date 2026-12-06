import type { AppInfo } from '@shared/types/desktop'
import { resolveBundledFfmpeg } from './bundled-tools'
import { findExecutable, resolveSearchPath } from './find-executable'

export type FfmpegInspection = AppInfo['ffmpeg']

export function inspectFfmpeg(
  pathEnv: string | undefined = process.env.PATH || process.env.Path,
  platform: NodeJS.Platform = process.platform,
  includeExtras = true,
  preferBundled = true,
): FfmpegInspection {
  if (preferBundled) {
    const bundled = resolveBundledFfmpeg(platform, process.arch)
    if (bundled.ffmpegPath && bundled.ffprobePath) {
      return {
        status: 'found',
        ffmpegPath: bundled.ffmpegPath,
        ffprobePath: bundled.ffprobePath,
        message: 'FFmpeg is bundled with Clipora.',
      }
    }
  }

  const searchPath = includeExtras ? resolveSearchPath(pathEnv, platform) : pathEnv
  const ffmpegName = platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'
  const ffprobeName = platform === 'win32' ? 'ffprobe.exe' : 'ffprobe'
  const ffmpegPath = findExecutable(ffmpegName, searchPath, platform)
  const ffprobePath = findExecutable(ffprobeName, searchPath, platform)

  if (!ffmpegPath || !ffprobePath) {
    return {
      status: 'not-found',
      ffmpegPath,
      ffprobePath,
      message:
        'FFmpeg is missing from this Clipora install. Reinstall the app, or place ffmpeg and ffprobe on PATH and restart.',
    }
  }

  return {
    status: 'found',
    ffmpegPath,
    ffprobePath,
    message: 'FFmpeg was found on this system PATH.',
  }
}
