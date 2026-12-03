export type MediaTrack = 'video' | 'image' | 'audio' | 'music'
export type ClipKind = 'video' | 'image' | 'audio'

export const IMAGE_HOLD_MS = 5_000
export const IMAGE_MAX_MS = 60_000

export interface EditClip {
  id: string
  groupId: string
  assetId: string
  track: MediaTrack
  kind: ClipKind
  name: string
  url: string
  posterUrl: string | null
  timelineStartMs: number
  sourceStartMs: number
  durationMs: number
  peaks: number[] | null
  volume: number
}

const MIN_SLICE_MS = 200

export function sequenceEnd(clips: EditClip[]): number {
  return clips.reduce((end, clip) => Math.max(end, clip.timelineStartMs + clip.durationMs), 0)
}

export function clipAt(clips: EditClip[], track: MediaTrack, timeMs: number): EditClip | undefined {
  return clips.find(
    (clip) => clip.track === track && timeMs >= clip.timelineStartMs && timeMs < clip.timelineStartMs + clip.durationMs,
  )
}

/** Keep the playhead inside a half-open clip range so picture/sound stay selectable. */
export function clampPlayhead(timeMs: number, durationMs: number): number {
  if (durationMs <= 0) return 0
  return Math.min(Math.max(0, timeMs), Math.max(0, durationMs - 1))
}

/** Active clip, or the latest clip on that track that already finished (hold last frame). */
export function clipAtOrHeld(clips: EditClip[], track: MediaTrack, timeMs: number): EditClip | undefined {
  const active = clipAt(clips, track, timeMs)
  if (active) return active
  return clips
    .filter((clip) => clip.track === track && clip.timelineStartMs + clip.durationMs <= timeMs)
    .sort((left, right) => left.timelineStartMs + left.durationMs - (right.timelineStartMs + right.durationMs))
    .at(-1)
}

/** Move legacy stills that sat on the video lane onto the image lane. */
export function migrateImageClips(clips: EditClip[]): EditClip[] {
  let changed = false
  const next = clips.map((clip) => {
    if (clip.kind !== 'image' || clip.track === 'image') return clip
    changed = true
    return {
      ...clip,
      track: 'image' as const,
      id: clip.id.endsWith('-video') ? `${clip.id.slice(0, -6)}-image` : `${clip.id}-image`,
    }
  })
  return changed ? next : clips
}

export function placeRange(asset: {
  assetId: string
  name: string
  url: string
  durationMs: number
  peaks: number[] | null
  sourceStartMs: number
}): EditClip[] {
  const groupId = `group-${asset.assetId}-${asset.sourceStartMs}`
  const shared = {
    groupId,
    assetId: asset.assetId,
    kind: 'video' as const,
    name: asset.name,
    url: asset.url,
    posterUrl: null,
    timelineStartMs: 0,
    sourceStartMs: asset.sourceStartMs,
    durationMs: asset.durationMs,
    volume: 1,
  }
  return [
    { ...shared, id: `${groupId}-video`, track: 'video', peaks: null },
    { ...shared, id: `${groupId}-audio`, track: 'audio', peaks: asset.peaks },
  ]
}

export function appendMedia(
  clips: EditClip[],
  asset: { assetId: string; name: string; url: string; durationMs: number; peaks: number[] | null },
): EditClip[] {
  const timelineStartMs = sequenceEnd(clips)
  const groupId = `group-${asset.assetId}-${timelineStartMs}`
  const shared = {
    groupId,
    assetId: asset.assetId,
    kind: 'video' as const,
    name: asset.name,
    url: asset.url,
    posterUrl: null,
    timelineStartMs,
    sourceStartMs: 0,
    durationMs: asset.durationMs,
    volume: 1,
  }
  return [
    ...clips,
    { ...shared, id: `${groupId}-video`, track: 'video', peaks: null },
    { ...shared, id: `${groupId}-audio`, track: 'audio', peaks: asset.peaks },
  ]
}

function overlaps(start: number, duration: number, clip: EditClip): boolean {
  return start < clip.timelineStartMs + clip.durationMs && start + duration > clip.timelineStartMs
}

export function resolveInsertStart(clips: EditClip[], requestedStartMs: number, durationMs: number, track: MediaTrack = 'video'): number {
  const duration = Math.max(MIN_SLICE_MS, Math.round(durationMs))
  let start = Math.max(0, Math.round(requestedStartMs))
  const pictures = clips.filter((clip) => clip.track === track)
  for (let guard = 0; guard < pictures.length + 1; guard += 1) {
    const hit = pictures.find((clip) => overlaps(start, duration, clip))
    if (!hit) return start
    start = hit.timelineStartMs + hit.durationMs
  }
  return start
}

let placeSequence = 0

export function insertMedia(
  clips: EditClip[],
  asset: {
    assetId: string
    name: string
    url: string
    posterUrl: string | null
    durationMs: number
    peaks: number[] | null
    kind: ClipKind
  },
  requestedStartMs: number,
): EditClip[] {
  const durationMs = Math.max(MIN_SLICE_MS, Math.round(asset.durationMs))
  const lane: MediaTrack = asset.kind === 'audio' ? 'music' : asset.kind === 'image' ? 'image' : 'video'
  const timelineStartMs = resolveInsertStart(clips, requestedStartMs, durationMs, lane)
  placeSequence += 1
  const groupId = `group-${asset.assetId}-${timelineStartMs}-${placeSequence}`
  const shared = {
    groupId,
    assetId: asset.assetId,
    kind: asset.kind,
    name: asset.name,
    url: asset.url,
    posterUrl: asset.posterUrl,
    timelineStartMs,
    sourceStartMs: 0,
    durationMs,
    volume: 1,
  }
  if (asset.kind === 'audio') {
    // Bed under dialogue by default so picture sound and music can blend.
    return [...clips, { ...shared, id: `${groupId}-music`, track: 'music', peaks: asset.peaks, volume: 0.32 }]
  }
  if (asset.kind === 'image') {
    // Stills sit on their own lane so they can cover the picture without freezing playback.
    return [...clips, { ...shared, id: `${groupId}-image`, track: 'image', peaks: null }]
  }
  const placed: EditClip[] = [{ ...shared, id: `${groupId}-video`, track: 'video', peaks: null }]
  placed.push({ ...shared, id: `${groupId}-audio`, track: 'audio', peaks: asset.peaks })
  return [...clips, ...placed]
}

export function splitAt(clips: EditClip[], timeMs: number): EditClip[] {
  const hits = clips.filter((clip) => {
    const offset = timeMs - clip.timelineStartMs
    return offset >= MIN_SLICE_MS && clip.durationMs - offset >= MIN_SLICE_MS
  })
  if (hits.length === 0) return clips
  const nextGroup = new Map<string, string>()
  for (const clip of hits) {
    if (!nextGroup.has(clip.groupId)) nextGroup.set(clip.groupId, `${clip.groupId}-split-${timeMs}`)
  }

  return clips.flatMap((clip) => {
    const groupId = nextGroup.get(clip.groupId)
    if (!groupId) return [clip]
    const leftDuration = timeMs - clip.timelineStartMs
    return [
      { ...clip, durationMs: leftDuration },
      {
        ...clip,
        id: `${clip.id}-r`,
        groupId,
        timelineStartMs: timeMs,
        sourceStartMs: clip.sourceStartMs + leftDuration,
        durationMs: clip.durationMs - leftDuration,
      },
    ]
  })
}

export function detachAudio(clips: EditClip[], groupId: string): { clips: EditClip[]; audioGroupId: string } | null {
  const picture = clips.find((clip) => clip.groupId === groupId && clip.track === 'video' && clip.kind === 'video')
  const sound = clips.find((clip) => clip.groupId === groupId && clip.track === 'audio')
  if (!picture || !sound) return null
  const audioGroupId = clips.some((clip) => clip.groupId === `${groupId}-sound`) ? `${sound.id}-sound` : `${groupId}-sound`
  return {
    audioGroupId,
    clips: clips.map((clip) => (clip.id === sound.id ? { ...clip, groupId: audioGroupId } : clip)),
  }
}

function ripplesTimeline(members: EditClip[]): boolean {
  return members.some((clip) => clip.track === 'video' && clip.kind === 'video')
}

function startsAfter(clip: EditClip, end: number, ripple: boolean): boolean {
  return ripple && clip.timelineStartMs >= end
}

export function removeGroup(clips: EditClip[], groupId: string): EditClip[] {
  const members = clips.filter((clip) => clip.groupId === groupId)
  if (members.length === 0) return clips
  const start = Math.min(...members.map((clip) => clip.timelineStartMs))
  const end = Math.max(...members.map((clip) => clip.timelineStartMs + clip.durationMs))
  const gap = end - start
  const ripple = ripplesTimeline(members)
  return clips
    .filter((clip) => clip.groupId !== groupId)
    .map((clip) => (startsAfter(clip, end, ripple) ? { ...clip, timelineStartMs: clip.timelineStartMs - gap } : clip))
}

export function trimGroup(clips: EditClip[], groupId: string, edge: 'start' | 'end', timeMs: number): EditClip[] {
  const members = clips.filter((clip) => clip.groupId === groupId)
  if (members.length === 0) return clips
  const start = Math.min(...members.map((clip) => clip.timelineStartMs))
  const end = Math.max(...members.map((clip) => clip.timelineStartMs + clip.durationMs))
  const ripple = ripplesTimeline(members)
  if (edge === 'start') {
    const next = Math.min(Math.max(timeMs, start), end - MIN_SLICE_MS)
    const removed = next - start
    if (removed < 1) return clips
    return clips.map((clip) => {
      if (clip.groupId === groupId) {
        const into = next - clip.timelineStartMs
        return { ...clip, sourceStartMs: clip.sourceStartMs + into, durationMs: clip.durationMs - into }
      }
      if (startsAfter(clip, end, ripple)) return { ...clip, timelineStartMs: clip.timelineStartMs - removed }
      return clip
    })
  }
  const limit = members[0]?.kind === 'image' ? start + IMAGE_MAX_MS : end
  const next = Math.max(Math.min(timeMs, limit), start + MIN_SLICE_MS)
  const delta = next - end
  if (Math.abs(delta) < 1) return clips
  return clips.map((clip) => {
    if (clip.groupId === groupId) return { ...clip, durationMs: next - clip.timelineStartMs }
    if (startsAfter(clip, end, ripple)) return { ...clip, timelineStartMs: clip.timelineStartMs + delta }
    return clip
  })
}

export function cutBefore(clips: EditClip[], groupId: string, timeMs: number): EditClip[] {
  const members = clips.filter((clip) => clip.groupId === groupId)
  if (members.length === 0) return clips
  const start = Math.min(...members.map((clip) => clip.timelineStartMs))
  const end = Math.max(...members.map((clip) => clip.timelineStartMs + clip.durationMs))
  if (timeMs - start < MIN_SLICE_MS || end - timeMs < MIN_SLICE_MS) return clips
  return trimGroup(clips, groupId, 'start', timeMs)
}

/** Slide a clip group on the timeline without changing its length. Same-track collisions jump past the blocker. */
export function moveGroup(clips: EditClip[], groupId: string, timelineStartMs: number): EditClip[] {
  const members = clips.filter((clip) => clip.groupId === groupId)
  if (members.length === 0) return clips
  const origin = Math.min(...members.map((clip) => clip.timelineStartMs))
  const span = Math.max(...members.map((clip) => clip.timelineStartMs + clip.durationMs)) - origin
  const tracks = [...new Set(members.map((clip) => clip.track))]
  let candidate = Math.max(0, Math.round(timelineStartMs))
  for (let guard = 0; guard < clips.length + 2; guard += 1) {
    let blockedAt: number | null = null
    for (const track of tracks) {
      const hit = clips.find(
        (clip) => clip.track === track && clip.groupId !== groupId && overlaps(candidate, span, clip),
      )
      if (!hit) continue
      blockedAt = hit.timelineStartMs + hit.durationMs
      break
    }
    if (blockedAt == null) break
    candidate = blockedAt
  }
  const delta = candidate - origin
  if (Math.abs(delta) < 1) return clips
  return clips.map((clip) => (clip.groupId === groupId ? { ...clip, timelineStartMs: clip.timelineStartMs + delta } : clip))
}

export function groupAt(clips: EditClip[], timeMs: number, track?: MediaTrack): string | null {
  if (track) {
    const direct = clipAt(clips, track, timeMs)
    if (direct) return direct.groupId
  }
  return (
    clipAt(clips, 'video', timeMs)?.groupId
    ?? clipAt(clips, 'image', timeMs)?.groupId
    ?? clipAt(clips, 'audio', timeMs)?.groupId
    ?? clipAt(clips, 'music', timeMs)?.groupId
    ?? null
  )
}
