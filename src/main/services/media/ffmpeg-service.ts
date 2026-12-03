import type { AppInfo } from '@shared/types/desktop'
import { findExecutable } from './find-executable'

export type FfmpegInspection = AppInfo['ffmpeg']

export function inspectFfmpeg(
  pathEnv: string | undefined = process.env.PATH,
  platform: NodeJS.Platform = process.platform,
): FfmpegInspection {
  const ffmpegName = platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'
  const ffprobeName = platform === 'win32' ? 'ffprobe.exe' : 'ffprobe'
  const ffmpegPath = findExecutable(ffmpegName, pathEnv, platform)
  const ffprobePath = findExecutable(ffprobeName, pathEnv, platform)

  if (!ffmpegPath || !ffprobePath) {
    return {
      status: 'not-found',
      ffmpegPath,
      ffprobePath,
      message: 'FFmpeg and FFprobe were not both found on PATH. Media probe and export are unavailable.',
    }
  }

  return {
    status: 'found',
    ffmpegPath,
    ffprobePath,
    message: 'FFmpeg and FFprobe are on PATH. Probe and transcode commands are not implemented yet.',
  }
}
