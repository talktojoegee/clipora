import type { AspectRatio, TranscriptSegment } from '@renderer/data/sample-project'
import { downloadFileName, mediaAssetId } from '@renderer/data/share-cut'
import type { EditClip } from '@renderer/data/timeline-edits'
import { unwrap } from '@renderer/services/desktop'
import { exportFrameSize, loadImage, renderBrandSprite, renderImageSprite, renderTextSprite, resolveOverlayStyle, type OverlaySprite } from '@renderer/services/overlay-render'
import type { SaveOutcome } from '@renderer/services/save-file'
import { saveClipFile } from '@renderer/services/save-file'
import type { BrandKit } from '@renderer/stores/brand-store'

export interface ComposeStudioInput {
  picture: EditClip
  clips: EditClip[]
  segments: TranscriptSegment[]
  aspect: AspectRatio
  brand: BrandKit
  captionsShown: boolean
  mutedSpeakers: string[]
  audioShown: boolean
  audioMuted: boolean
  videoMuted: boolean
  imageShown: boolean
  musicShown: boolean
  musicMuted: boolean
}

function asMs(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.round(value))
}

function windowOverlaps(startMs: number, endMs: number, windowStart: number, windowEnd: number): boolean {
  return endMs > windowStart && startMs < windowEnd
}

function toExportRange(startMs: number, endMs: number, windowStart: number, windowEnd: number): { startMs: number; endMs: number } | null {
  if (!windowOverlaps(startMs, endMs, windowStart, windowEnd)) return null
  const start = asMs(Math.max(0, startMs - windowStart))
  const end = asMs(Math.min(windowEnd - windowStart, endMs - windowStart))
  if (end <= start) return null
  return { startMs: start, endMs: end }
}

function musicMix(picture: EditClip, clips: EditClip[], musicShown: boolean, musicMuted: boolean, muteDialogue: boolean) {
  if (!musicShown || musicMuted) return null
  const songs = clips.filter((clip) => clip.track === 'music').sort((a, b) => a.timelineStartMs - b.timelineStartMs)
  const song = songs[0]
  if (!song || (song.volume ?? 0) <= 0) return null
  const assetId = mediaAssetId(song.url)
  if (!assetId) return null

  const windowStart = picture.timelineStartMs
  const windowEnd = picture.timelineStartMs + picture.durationMs
  if (!windowOverlaps(song.timelineStartMs, song.timelineStartMs + song.durationMs, windowStart, windowEnd)) return null

  const rel = song.timelineStartMs - windowStart
  const bed = muteDialogue ? 1 : 0.55
  const volume = Math.min(1, Math.max(0, Number((song.volume * bed).toFixed(4))))

  if (rel >= 0) {
    const durationMs = asMs(Math.min(song.durationMs, windowEnd - song.timelineStartMs))
    if (durationMs < 200) return null
    return {
      assetId,
      delayMs: asMs(rel),
      sourceStartMs: asMs(song.sourceStartMs),
      durationMs,
      volume,
    }
  }

  const skipped = -rel
  const durationMs = asMs(Math.min(song.durationMs - skipped, picture.durationMs))
  if (durationMs < 200) return null
  return {
    assetId,
    delayMs: 0,
    sourceStartMs: asMs(song.sourceStartMs + skipped),
    durationMs,
    volume,
  }
}

async function collectOverlays(input: ComposeStudioInput, width: number, height: number): Promise<OverlaySprite[]> {
  const windowStart = input.picture.timelineStartMs
  const windowEnd = input.picture.timelineStartMs + input.picture.durationMs
  const durationMs = Math.max(200, asMs(input.picture.durationMs))
  const overlays: OverlaySprite[] = []

  const brand = await renderBrandSprite(input.brand, width, height, durationMs)
  if (brand) overlays.push(brand)

  if (input.imageShown && input.picture.kind === 'video') {
    for (const still of input.clips.filter((clip) => clip.track === 'image' || (clip.track === 'video' && clip.kind === 'image'))) {
      const range = toExportRange(still.timelineStartMs, still.timelineStartMs + still.durationMs, windowStart, windowEnd)
      if (!range) continue
      const sprite = await renderImageSprite(still.url, width, height, range.startMs, range.endMs)
      if (sprite) overlays.push(sprite)
    }
  }

  for (const segment of input.segments) {
    if (!segment.text.trim()) continue
    if (segment.kind === 'speech') {
      if (input.picture.kind === 'image') continue
      if (!input.captionsShown) continue
      if (segment.speaker != null && input.mutedSpeakers.includes(segment.speaker)) continue
    } else if (segment.kind !== 'heading') {
      continue
    }
    const range = toExportRange(segment.startMs, segment.endMs, windowStart, windowEnd)
    if (!range) continue
    const style = resolveOverlayStyle(segment.style, segment.kind === 'heading' ? 'text' : 'caption')
    const sprite = renderTextSprite(
      segment.text,
      style,
      width,
      height,
      input.picture.kind === 'image' ? 0 : range.startMs,
      input.picture.kind === 'image' ? durationMs : range.endMs,
    )
    if (sprite) overlays.push(sprite)
  }

  return overlays.length <= 80 ? overlays : overlays.slice(0, 80)
}

function scrubOverlay(item: OverlaySprite): OverlaySprite | null {
  if (!item.dataBase64 || item.dataBase64.length > 24_000_000) return null
  const startMs = asMs(item.startMs)
  const endMs = Math.max(startMs + 1, asMs(item.endMs))
  return {
    dataBase64: item.dataBase64,
    x: Math.max(0, Math.min(3840, asMs(item.x))),
    y: Math.max(0, Math.min(3840, asMs(item.y))),
    startMs,
    endMs,
  }
}

async function saveBurnedStill(input: ComposeStudioInput): Promise<SaveOutcome> {
  const { width, height } = exportFrameSize(input.aspect)
  const overlays = (await collectOverlays(input, width, height)).map(scrubOverlay).filter((item): item is OverlaySprite => Boolean(item))
  if (overlays.length === 0) return saveClipFile(input.picture)

  const image = await loadImage(input.picture.url)
  if (!image) return saveClipFile(input.picture)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return saveClipFile(input.picture)
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, width, height)
  const scale = Math.min(width / image.width, height / image.height)
  const dw = image.width * scale
  const dh = image.height * scale
  ctx.drawImage(image, (width - dw) / 2, (height - dh) / 2, dw, dh)

  for (const overlay of overlays) {
    const sprite = await loadImage(`data:image/png;base64,${overlay.dataBase64}`)
    if (sprite) ctx.drawImage(sprite, overlay.x, overlay.y)
  }

  let dataBase64: string
  try {
    const dataUrl = canvas.toDataURL('image/png')
    const comma = dataUrl.indexOf(',')
    dataBase64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
  } catch {
    throw new Error('This image could not be burned into the download. Try placing it again from Uploads or Gallery.')
  }
  const desktop = window.clipora
  const name = downloadFileName(input.picture.name, 'image').replace(/\.[a-z0-9]+$/i, '.png')
  if (desktop?.media.saveBytes) {
    const saved = await unwrap(await desktop.media.saveBytes({ suggestedName: name, dataBase64 }))
    return saved.path ? { status: 'saved', location: saved.path } : { status: 'canceled' }
  }
  return saveClipFile(input.picture)
}

/** Download the Studio cut with brand, text, captions, and music burned in when present. */
export async function saveStudioCut(input: ComposeStudioInput): Promise<SaveOutcome> {
  const { picture } = input
  if (picture.kind === 'image') return saveBurnedStill(input)

  const desktop = window.clipora
  const assetId = mediaAssetId(picture.url)
  if (!assetId || !desktop?.media.composeCut) {
    return saveClipFile(picture)
  }

  const { width, height } = exportFrameSize(input.aspect)
  const muteDialogue = !input.audioShown || input.audioMuted || input.videoMuted
  const overlays = (await collectOverlays(input, width, height)).map(scrubOverlay).filter((item): item is OverlaySprite => Boolean(item))
  const music = musicMix(picture, input.clips, input.musicShown, input.musicMuted, muteDialogue)
  if (overlays.length === 0 && !music && !muteDialogue) {
    return saveClipFile(picture)
  }

  const payload: {
    assetId: string
    suggestedName: string
    sourceStartMs: number
    durationMs: number
    width: number
    height: number
    muteDialogue: boolean
    overlays: Array<{ dataBase64: string; x: number; y: number; startMs: number; endMs: number }>
    music?: { assetId: string; delayMs: number; sourceStartMs: number; durationMs: number; volume: number }
  } = {
    assetId,
    suggestedName: downloadFileName(picture.name, 'video'),
    sourceStartMs: asMs(picture.sourceStartMs),
    durationMs: Math.max(200, asMs(picture.durationMs)),
    width,
    height,
    muteDialogue,
    overlays: overlays.map((item) => ({
      dataBase64: item.dataBase64,
      x: item.x,
      y: item.y,
      startMs: item.startMs,
      endMs: item.endMs,
    })),
  }
  if (music) payload.music = music

  const saved = await unwrap(await desktop.media.composeCut(payload))
  return saved.path ? { status: 'saved', location: saved.path } : { status: 'canceled' }
}
