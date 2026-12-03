/** Shortest caption/text hold on the timeline. */
export const OVERLAY_MIN_MS = 400

export function clampOverlayWindow(
  startMs: number,
  endMs: number,
  timelineEndMs: number,
): { startMs: number; endMs: number } {
  const limit = Math.max(OVERLAY_MIN_MS, Math.round(timelineEndMs))
  let start = Math.round(startMs)
  let end = Math.round(endMs)
  if (end - start < OVERLAY_MIN_MS) end = start + OVERLAY_MIN_MS
  if (start < 0) {
    end -= start
    start = 0
  }
  if (end > limit) {
    const shift = end - limit
    start = Math.max(0, start - shift)
    end = limit
  }
  if (end - start < OVERLAY_MIN_MS) {
    start = Math.max(0, limit - OVERLAY_MIN_MS)
    end = Math.min(limit, start + OVERLAY_MIN_MS)
  }
  return { startMs: start, endMs: end }
}

/** Slide an overlay while keeping its length. Overlaps with other overlays are allowed. */
export function moveOverlayTiming(
  startMs: number,
  endMs: number,
  nextStartMs: number,
  timelineEndMs: number,
): { startMs: number; endMs: number } {
  const duration = Math.max(OVERLAY_MIN_MS, Math.round(endMs - startMs))
  const start = Math.round(nextStartMs)
  return clampOverlayWindow(start, start + duration, timelineEndMs)
}

/** Trim the start or end edge of an overlay. */
export function trimOverlayTiming(
  startMs: number,
  endMs: number,
  edge: 'start' | 'end',
  atMs: number,
  timelineEndMs: number,
): { startMs: number; endMs: number } {
  const limit = Math.max(OVERLAY_MIN_MS, Math.round(timelineEndMs))
  if (edge === 'start') {
    const start = Math.min(Math.max(0, Math.round(atMs)), Math.round(endMs) - OVERLAY_MIN_MS)
    return clampOverlayWindow(start, endMs, limit)
  }
  const end = Math.max(Math.round(startMs) + OVERLAY_MIN_MS, Math.min(limit, Math.round(atMs)))
  return clampOverlayWindow(startMs, end, limit)
}
