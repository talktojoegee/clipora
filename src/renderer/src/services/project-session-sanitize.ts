import type { StudioMaterial } from '@renderer/data/materials'
import type { TimelineChapter, TranscriptSegment } from '@renderer/data/sample-project'
import type { EditClip } from '@renderer/data/timeline-edits'
import type { TypeStyle } from '@renderer/data/type-style'
import type { ProjectSessionSaveInput } from '@shared/schemas/project-session'

const MS_MAX = 86_400_000
const PEAKS_MAX = 400

export function asMs(value: number, fallback = 0): number {
  if (!Number.isFinite(value)) return fallback
  return Math.min(MS_MAX, Math.max(0, Math.round(value)))
}

export function asDurationMs(value: number, fallback = 1): number {
  if (!Number.isFinite(value)) return fallback
  return Math.min(MS_MAX, Math.max(1, Math.round(value)))
}

export function asPeaks(peaks: number[] | null | undefined): number[] | null {
  if (!peaks || peaks.length === 0) return null
  return peaks.slice(0, PEAKS_MAX).map((peak) => {
    if (!Number.isFinite(peak)) return 0
    return Math.min(1, Math.max(0, Number(peak.toFixed(4))))
  })
}

export function asTypeStyle(style: Partial<TypeStyle> | undefined): ProjectSessionSaveInput['session']['segments'][number]['style'] {
  if (!style) return undefined
  const next: NonNullable<ProjectSessionSaveInput['session']['segments'][number]['style']> = {}
  if (style.fontFamily != null) next.fontFamily = String(style.fontFamily).slice(0, 120)
  if (style.fontSize != null && Number.isFinite(style.fontSize)) next.fontSize = Math.min(200, Math.max(6, style.fontSize))
  if (style.bold != null) next.bold = Boolean(style.bold)
  if (style.italic != null) next.italic = Boolean(style.italic)
  if (style.underline != null) next.underline = Boolean(style.underline)
  if (style.strike != null) next.strike = Boolean(style.strike)
  if (style.align === 'left' || style.align === 'center' || style.align === 'right') next.align = style.align
  if (style.color != null) next.color = String(style.color).slice(0, 40)
  if (style.background != null) next.background = String(style.background).slice(0, 40)
  if (style.letterSpacing != null && Number.isFinite(style.letterSpacing)) {
    next.letterSpacing = Math.min(40, Math.max(-10, style.letterSpacing))
  }
  if (style.uppercase != null) next.uppercase = Boolean(style.uppercase)
  if (style.radius != null && Number.isFinite(style.radius)) next.radius = Math.min(80, Math.max(0, style.radius))
  if (style.fillOpacity != null && Number.isFinite(style.fillOpacity)) {
    next.fillOpacity = Math.min(100, Math.max(0, style.fillOpacity))
  }
  if (style.borderColor != null) next.borderColor = String(style.borderColor).slice(0, 40)
  if (style.borderWidth != null && Number.isFinite(style.borderWidth)) {
    next.borderWidth = Math.min(24, Math.max(0, style.borderWidth))
  }
  if (style.borderOpacity != null && Number.isFinite(style.borderOpacity)) {
    next.borderOpacity = Math.min(100, Math.max(0, style.borderOpacity))
  }
  if (style.x != null && Number.isFinite(style.x)) next.x = Math.min(100, Math.max(0, style.x))
  if (style.y != null && Number.isFinite(style.y)) next.y = Math.min(100, Math.max(0, style.y))
  return next
}

export function sanitizeClip(clip: EditClip, url: string, posterUrl: string | null): ProjectSessionSaveInput['session']['clips'][number] {
  return {
    id: clip.id.slice(0, 160),
    groupId: clip.groupId.slice(0, 160),
    assetId: clip.assetId.slice(0, 120),
    track: clip.track,
    kind: clip.kind,
    name: clip.name.slice(0, 240) || 'Clip',
    url: url.slice(0, 4_096),
    posterUrl: posterUrl ? posterUrl.slice(0, 4_096) : null,
    timelineStartMs: asMs(clip.timelineStartMs),
    sourceStartMs: asMs(clip.sourceStartMs),
    durationMs: asDurationMs(clip.durationMs),
    peaks: asPeaks(clip.peaks),
    volume: Number.isFinite(clip.volume) ? Math.min(1, Math.max(0, clip.volume)) : 1,
  }
}

export function sanitizeMaterial(
  item: StudioMaterial,
  url: string,
  posterUrl: string | null,
): ProjectSessionSaveInput['session']['materials'][number] {
  return {
    id: item.id.slice(0, 120),
    kind: item.kind,
    name: item.name.slice(0, 240) || 'Media',
    url: url.slice(0, 4_096),
    durationMs: item.durationMs == null ? null : asMs(item.durationMs),
    peaks: asPeaks(item.peaks),
    posterUrl: posterUrl ? posterUrl.slice(0, 4_096) : null,
  }
}

export function sanitizeSegment(segment: TranscriptSegment): ProjectSessionSaveInput['session']['segments'][number] {
  return {
    id: segment.id.slice(0, 120),
    timeLabel: segment.timeLabel.slice(0, 40),
    startMs: asMs(segment.startMs),
    endMs: asMs(segment.endMs),
    kind: segment.kind,
    ...(segment.speaker ? { speaker: segment.speaker.slice(0, 80) } : {}),
    text: segment.text.slice(0, 8_000),
    ...(segment.style ? { style: asTypeStyle(segment.style) } : {}),
  }
}

export function sanitizeChapter(chapter: TimelineChapter): ProjectSessionSaveInput['session']['chapters'][number] {
  return {
    id: chapter.id.slice(0, 120),
    title: chapter.title.slice(0, 200),
    startMs: asMs(chapter.startMs),
    endMs: asMs(chapter.endMs),
    color: chapter.color.slice(0, 40),
  }
}
