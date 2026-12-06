import { spawn } from 'node:child_process'
import { mkdtemp, rm, writeFile, copyFile, unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, extname, join } from 'node:path'
import { thisDevice } from '../../platform/device-label'

export const CUT_UPLOAD_EXTENSIONS = ['mp4', 'mov', 'webm'] as const

export function cutUploadExtension(path: string): string {
  return extname(path).replace(/^\./, '').toLowerCase()
}

export function needsCutUploadConvert(path: string): boolean {
  return !(CUT_UPLOAD_EXTENSIONS as readonly string[]).includes(cutUploadExtension(path))
}

export function safeDownloadName(name: string, extension: string): string {
  const cleaned = name
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^\.+/, '')
    .trim()
  const suffix = extension.replace(/^\./, '').toLowerCase() || 'mp4'
  return `${cleaned || 'Clipora cut'}.${suffix}`
}

export function trimArguments(
  inputPath: string,
  outputPath: string,
  sourceStartMs: number,
  durationMs: number,
  mode: 'copy' | 'video' | 'audio',
): string[] {
  const args = ['-y', '-ss', (Math.max(0, sourceStartMs) / 1000).toFixed(3), '-i', inputPath, '-t', (Math.max(200, durationMs) / 1000).toFixed(3)]
  if (mode === 'copy') args.push('-c', 'copy')
  else if (mode === 'audio') args.push('-vn', '-c:a', 'libmp3lame')
  else args.push('-c:v', 'libx264', '-preset', 'veryfast', '-c:a', 'aac', '-movflags', '+faststart')
  args.push(outputPath)
  return args
}

export interface ComposeOverlayInput {
  path: string
  x: number
  y: number
  startMs: number
  endMs: number
}

export interface ComposeMusicInput {
  path: string
  delayMs: number
  sourceStartMs: number
  durationMs: number
  volume: number
}

export interface ComposePlan {
  videoPath: string
  outputPath: string
  sourceStartMs: number
  durationMs: number
  width: number
  height: number
  muteDialogue: boolean
  overlays: ComposeOverlayInput[]
  music?: ComposeMusicInput
}

export function composeArguments(plan: ComposePlan): string[] {
  const duration = Math.max(200, plan.durationMs) / 1000
  const start = Math.max(0, plan.sourceStartMs) / 1000
  const args = ['-y', '-ss', start.toFixed(3), '-t', duration.toFixed(3), '-i', plan.videoPath]

  // Loop still PNGs for the full cut so enable=between can show them longer than one frame.
  for (const overlay of plan.overlays) {
    args.push('-loop', '1', '-t', duration.toFixed(3), '-i', overlay.path)
  }

  if (plan.music) {
    args.push(
      '-ss',
      (Math.max(0, plan.music.sourceStartMs) / 1000).toFixed(3),
      '-t',
      (Math.max(200, plan.music.durationMs) / 1000).toFixed(3),
      '-i',
      plan.music.path,
    )
  }

  const filters: string[] = []
  filters.push(
    `[0:v]scale=${plan.width}:${plan.height}:force_original_aspect_ratio=decrease,pad=${plan.width}:${plan.height}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p[vbase]`,
  )

  let videoLabel = 'vbase'
  plan.overlays.forEach((overlay, index) => {
    const inputIndex = index + 1
    const next = `v${index}`
    const startSec = (Math.max(0, overlay.startMs) / 1000).toFixed(3)
    const endSec = (Math.max(overlay.startMs + 1, overlay.endMs) / 1000).toFixed(3)
    filters.push(
      `[${videoLabel}][${inputIndex}:v]overlay=${Math.max(0, overlay.x)}:${Math.max(0, overlay.y)}:format=auto:enable='between(t\\,${startSec}\\,${endSec})'[${next}]`,
    )
    videoLabel = next
  })

  const musicInput = plan.music ? plan.overlays.length + 1 : -1
  let mapAudio: string | null = '0:a?'
  if (plan.music && musicInput >= 0) {
    const delay = Math.max(0, Math.round(plan.music.delayMs))
    const volume = Math.min(1, Math.max(0, plan.music.volume))
    filters.push(`[${musicInput}:a]adelay=${delay}|${delay},volume=${volume.toFixed(3)},atrim=0:${duration.toFixed(3)},asetpts=PTS-STARTPTS[amusic]`)
    if (plan.muteDialogue) {
      mapAudio = '[amusic]'
    } else {
      filters.push(`[0:a]aformat=sample_fmts=fltp:channel_layouts=stereo,volume=1,atrim=0:${duration.toFixed(3)},asetpts=PTS-STARTPTS[adialogue]`)
      filters.push(`[adialogue][amusic]amix=inputs=2:duration=first:dropout_transition=0[aout]`)
      mapAudio = '[aout]'
    }
  } else if (plan.muteDialogue) {
    filters.push(`anullsrc=channel_layout=stereo:sample_rate=44100,atrim=0:${duration.toFixed(3)},asetpts=PTS-STARTPTS[aout]`)
    mapAudio = '[aout]'
  }

  args.push('-filter_complex', filters.join(';'))
  args.push('-map', `[${videoLabel}]`)
  if (mapAudio) args.push('-map', mapAudio)
  args.push(
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-movflags',
    '+faststart',
    '-t',
    duration.toFixed(3),
    plan.outputPath,
  )
  return args
}

function runFfmpeg(ffmpegPath: string, args: string[], timeoutMs = 120_000): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath, args, { stdio: ['ignore', 'ignore', 'pipe'] })
    let stderr = ''
    child.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8')
      if (stderr.length > 8_000) stderr = stderr.slice(-8_000)
    })
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs)
    child.on('error', (error) => {
      clearTimeout(timer)
      reject(error)
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code === 0) resolve()
      else reject(new Error(stderr.trim() || 'FFmpeg could not write this cut.'))
    })
  })
}

export async function writeBase64File(filePath: string, dataBase64: string): Promise<void> {
  const bytes = Buffer.from(dataBase64, 'base64')
  if (bytes.length === 0) throw new Error('That file is empty. Nothing was saved.')
  await writeFile(filePath, bytes)
}

export async function writeTrimmedFile(
  ffmpegPath: string,
  inputPath: string,
  outputPath: string,
  sourceStartMs: number,
  durationMs: number,
  kind: 'video' | 'audio',
): Promise<void> {
  try {
    await runFfmpeg(ffmpegPath, trimArguments(inputPath, outputPath, sourceStartMs, durationMs, 'copy'))
  } catch {
    await unlink(outputPath).catch(() => undefined)
    try {
      await runFfmpeg(ffmpegPath, trimArguments(inputPath, outputPath, sourceStartMs, durationMs, kind))
    } catch {
      await unlink(outputPath).catch(() => undefined)
      throw new Error('FFmpeg could not write this cut. Nothing was saved.')
    }
  }
}

export async function writeCutUploadMp4(
  ffmpegPath: string,
  inputPath: string,
): Promise<{ path: string; name: string; converted: boolean }> {
  const originalName = basename(inputPath)
  if (!needsCutUploadConvert(inputPath)) {
    return { path: inputPath, name: originalName, converted: false }
  }
  if (!ffmpegPath) {
    throw new Error(
      'FFmpeg is missing from this Clipora install, so MKV and other containers cannot be converted for the cut. Reinstall Clipora, or use an MP4, MOV, or WebM file.',
    )
  }
  const stem = basename(inputPath, extname(inputPath)).replace(/[\\/:*?"<>|]/g, ' ').trim() || 'video'
  const dir = await mkdtemp(join(tmpdir(), 'clipora-cut-upload-'))
  const outputPath = join(dir, `${stem}.mp4`)
  const uploadName = `${stem}.mp4`
  try {
    await runFfmpeg(
      ffmpegPath,
      ['-y', '-i', inputPath, '-map', '0:v:0', '-map', '0:a:0?', '-c', 'copy', '-movflags', '+faststart', outputPath],
      600_000,
    )
  } catch {
    await unlink(outputPath).catch(() => undefined)
    try {
      await runFfmpeg(
        ffmpegPath,
        [
          '-y',
          '-i',
          inputPath,
          '-map',
          '0:v:0',
          '-map',
          '0:a:0?',
          '-c:v',
          'libx264',
          '-preset',
          'veryfast',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          '-movflags',
          '+faststart',
          outputPath,
        ],
        600_000,
      )
    } catch {
      await rm(dir, { recursive: true, force: true }).catch(() => undefined)
      throw new Error('This recording could not be converted to MP4 for the cut. Nothing was started.')
    }
  }
  return { path: outputPath, name: uploadName, converted: true }
}

function composeFailureMessage(raw: string): string {
  const text = raw.trim()
  if (/libx264|Unknown encoder/i.test(text)) {
    return `FFmpeg on ${thisDevice()} is missing the H.264 encoder it needs. Nothing was saved.`
  }
  if (/Permission denied|Operation not permitted/i.test(text)) {
    return 'Clipora could not write that file. Pick another folder and try again.'
  }
  if (/No such file|does not exist/i.test(text)) {
    return 'A source file for this cut is missing. Nothing was saved.'
  }
  return 'FFmpeg could not compose this cut with brand, text, and captions. Nothing was saved.'
}

export async function writeComposedFile(ffmpegPath: string, plan: ComposePlan): Promise<void> {
  try {
    await runFfmpeg(ffmpegPath, composeArguments(plan), 300_000)
  } catch (cause) {
    await unlink(plan.outputPath).catch(() => undefined)
    throw new Error(composeFailureMessage(cause instanceof Error ? cause.message : ''))
  }
}

export async function withTempOverlayDir<T>(work: (dir: string) => Promise<T>): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), 'clipora-export-'))
  try {
    return await work(dir)
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined)
  }
}

export async function copySourceFile(sourcePath: string, outputPath: string): Promise<void> {
  await copyFile(sourcePath, outputPath)
}
