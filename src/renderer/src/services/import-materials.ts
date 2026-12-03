import type { StudioMaterial } from '@renderer/data/materials'
import { materialKind } from '@renderer/data/materials'
import { AUDIO_EXTENSIONS, IMAGE_EXTENSIONS, VIDEO_EXTENSIONS } from '@shared/constants/app'
import { getDesktop, unwrap } from '@renderer/services/desktop'
import { durationFromElement } from '@renderer/services/import-videos'
import { useEditorStore } from '@renderer/stores/editor-store'

export interface MaterialImport {
  materials: StudioMaterial[]
  rejected: string[]
}

export const materialAccept = [
  ...VIDEO_EXTENSIONS.map((extension) => `.${extension}`),
  ...IMAGE_EXTENSIONS.map((extension) => `.${extension}`),
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  ...AUDIO_EXTENSIONS.map((extension) => `.${extension}`),
  'audio/mpeg',
].join(',')

function waitForMedia(target: HTMLMediaElement, event: 'loadeddata' | 'seeked', ms: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup()
      if (event === 'loadeddata') reject(new Error('This video could not be opened. MP4, MOV, and WebM play in the preview.'))
      else resolve()
    }, ms)
    const onEvent = () => {
      cleanup()
      resolve()
    }
    const onError = () => {
      cleanup()
      reject(new Error('This video could not be opened. MP4, MOV, and WebM play in the preview.'))
    }
    const cleanup = () => {
      window.clearTimeout(timer)
      target.removeEventListener(event, onEvent)
      target.removeEventListener('error', onError)
    }
    target.addEventListener(event, onEvent)
    target.addEventListener('error', onError)
  })
}

function frameLuma(context: CanvasRenderingContext2D, width: number, height: number): number {
  const data = context.getImageData(0, 0, width, height).data
  let sum = 0
  let count = 0
  for (let index = 0; index < data.length; index += 64) {
    const red = data[index] ?? 0
    const green = data[index + 1] ?? 0
    const blue = data[index + 2] ?? 0
    sum += red * 0.2126 + green * 0.7152 + blue * 0.0722
    count += 1
  }
  return count === 0 ? 0 : sum / count
}

function drawPoster(source: CanvasImageSource, sourceWidth: number, sourceHeight: number): { url: string; luma: number } | null {
  if (sourceWidth < 2 || sourceHeight < 2) return null
  const width = 480
  const height = Math.max(1, Math.round((sourceHeight / sourceWidth) * width))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return null
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, 0, 0, width, height)
  return { url: canvas.toDataURL('image/jpeg', 0.86), luma: frameLuma(context, width, height) }
}

export async function posterFromImage(url: string): Promise<string> {
  const image = new Image()
  image.src = url
  try {
    await image.decode()
    return drawPoster(image, image.naturalWidth, image.naturalHeight)?.url ?? url
  } catch {
    return url
  }
}

export async function posterFromVideo(url: string): Promise<string | null> {
  const video = document.createElement('video')
  video.preload = 'auto'
  video.muted = true
  video.playsInline = true
  video.src = url
  try {
    if (video.readyState < 2) await waitForMedia(video, 'loadeddata', 8000)
    const duration = Number.isFinite(video.duration) ? video.duration : 0
    const marks = duration > 0.4 ? [1, duration * 0.12, duration * 0.4].map((time) => Math.min(time, Math.max(0, duration - 0.05))) : [0]
    let best: { url: string; luma: number } | null = null
    for (const mark of marks) {
      if (Math.abs(video.currentTime - mark) > 0.04) {
        const pending = waitForMedia(video, 'seeked', 1500)
        video.currentTime = mark
        await pending
      }
      const shot = drawPoster(video, video.videoWidth, video.videoHeight)
      if (!shot) continue
      if (!best || shot.luma > best.luma) best = shot
      if (shot.luma > 18) break
    }
    return best?.url ?? null
  } catch {
    return null
  } finally {
    video.removeAttribute('src')
    video.load()
  }
}

export async function durationFromAudio(url: string): Promise<number> {
  const audio = document.createElement('audio')
  audio.preload = 'metadata'
  audio.src = url
  try {
    await new Promise<void>((resolve, reject) => {
      audio.onloadedmetadata = () => resolve()
      audio.onerror = () => reject(new Error('This MP3 could not be opened.'))
    })
    const durationMs = Math.round(audio.duration * 1000)
    if (!Number.isFinite(durationMs) || durationMs < 100) throw new Error('The MP3 duration could not be read.')
    return durationMs
  } finally {
    audio.removeAttribute('src')
    audio.load()
  }
}

async function peaksFromFile(file: File): Promise<number[] | null> {
  if (file.size > 15_000_000) return null
  const context = new AudioContext()
  try {
    const buffer = await context.decodeAudioData(await file.arrayBuffer())
    const channel = buffer.getChannelData(0)
    if (!channel || channel.length === 0) return null
    const bars = 80
    const block = Math.max(1, Math.floor(channel.length / bars))
    const stride = Math.max(1, Math.floor(block / 32))
    const peaks: number[] = []
    for (let index = 0; index < bars; index += 1) {
      let peak = 0
      const start = index * block
      const end = Math.min(channel.length, start + block)
      for (let sample = start; sample < end; sample += stride) peak = Math.max(peak, Math.abs(channel[sample] ?? 0))
      peaks.push(Number(Math.min(1, peak).toFixed(4)))
    }
    return peaks
  } catch {
    return null
  } finally {
    await context.close()
  }
}

export async function materialsFromFiles(files: File[]): Promise<MaterialImport> {
  const materials: StudioMaterial[] = []
  const rejected: string[] = []
  for (const file of files) {
    const kind = materialKind(file.name, file.type)
    if (!kind) {
      rejected.push(`${file.name} is not a video, an image, or an MP3.`)
      continue
    }
    const url = URL.createObjectURL(file)
    if (kind === 'audio') {
      try {
        const durationMs = await durationFromAudio(url)
        materials.push({
          id: crypto.randomUUID(),
          kind,
          name: file.name,
          url,
          durationMs,
          peaks: await peaksFromFile(file),
          posterUrl: null,
        })
      } catch (cause) {
        URL.revokeObjectURL(url)
        rejected.push(cause instanceof Error ? cause.message : `${file.name} could not be opened.`)
      }
      continue
    }
    if (kind === 'image') {
      const posterUrl = file.type === 'image/gif' ? url : await posterFromImage(url)
      materials.push({ id: crypto.randomUUID(), kind, name: file.name, url, durationMs: null, peaks: null, posterUrl })
      continue
    }
    try {
      const durationMs = await durationFromElement(url)
      materials.push({
        id: crypto.randomUUID(),
        kind,
        name: file.name,
        url,
        durationMs,
        peaks: null,
        posterUrl: await posterFromVideo(url),
      })
    } catch (cause) {
      URL.revokeObjectURL(url)
      rejected.push(cause instanceof Error ? cause.message : `${file.name} could not be opened.`)
    }
  }
  return { materials, rejected }
}

export async function materialsFromDialog(): Promise<MaterialImport | null> {
  const selection = await unwrap(await getDesktop().dialog.openVideos({ accept: 'media' }))
  if (selection.canceled || selection.files.length === 0) return null
  const prepared = await unwrap(await getDesktop().media.prepare({ paths: selection.files.map((file) => file.path) }))
  const materials: StudioMaterial[] = []
  for (const asset of prepared) {
    if (asset.kind === 'audio') {
      const durationMs = asset.durationMs ?? (await durationFromAudio(asset.url))
      materials.push({
        id: asset.id,
        kind: 'audio',
        name: asset.name,
        url: asset.url,
        durationMs,
        peaks: asset.peaks,
        posterUrl: null,
      })
      continue
    }
    if (asset.kind === 'image') {
      const posterUrl = asset.name.toLowerCase().endsWith('.gif') ? asset.url : await posterFromImage(asset.url)
      materials.push({
        id: asset.id,
        kind: 'image',
        name: asset.name,
        url: asset.url,
        durationMs: null,
        peaks: null,
        posterUrl,
      })
      continue
    }
    const durationMs = asset.durationMs ?? (await durationFromElement(asset.url))
    materials.push({
      id: asset.id,
      kind: 'video',
      name: asset.name,
      url: asset.url,
      durationMs,
      peaks: asset.peaks,
      posterUrl: await posterFromVideo(asset.url),
    })
  }
  return { materials, rejected: [] }
}

export function storeMaterials(result: MaterialImport | null): string | null {
  if (!result) return null
  if (result.materials.length === 0) {
    throw new Error(result.rejected[0] ?? 'Choose a video, an image, or an MP3.')
  }
  useEditorStore.getState().addMaterials(result.materials)
  const names = result.materials.map((item) => item.name).join(', ')
  if (result.rejected.length === 0) return names
  return `${names}. Skipped ${result.rejected.length === 1 ? result.rejected[0] : `${result.rejected.length} files`}.`
}
