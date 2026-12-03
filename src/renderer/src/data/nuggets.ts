import { clamp } from '@renderer/lib/time'

export interface NuggetPlan {
  index: number
  startMs: number
  endMs: number
}

const INTRO_MS = 10 * 60 * 1000

export function scanWindow(durationMs: number, startMs: number, endMs: number, skipIntro: boolean): { startMs: number; endMs: number } | null {
  let start = Math.max(0, startMs)
  if (skipIntro) start = Math.max(start, INTRO_MS)
  const end = endMs > start ? Math.min(endMs, durationMs) : durationMs
  if (end - start < 1000) return null
  return { startMs: Math.min(start, durationMs), endMs: end }
}

export function planNuggets(durationMs: number, count: number, minMs: number, maxMs: number): NuggetPlan[] {
  if (durationMs < 1000) return []
  const wanted = clamp(Math.round(count), 1, 24)
  const min = clamp(minMs, 1000, durationMs)
  const max = clamp(Math.max(maxMs, min), min, durationMs)
  const fit = Math.max(1, Math.min(wanted, Math.floor(durationMs / min)))
  const length = clamp(Math.floor(durationMs / fit), Math.min(min, durationMs), max)
  const spare = Math.max(0, durationMs - length)
  return Array.from({ length: fit }, (_, index) => {
    const startMs = fit === 1 ? 0 : Math.round((spare * index) / (fit - 1))
    return { index: index + 1, startMs, endMs: Math.min(durationMs, startMs + length) }
  })
}
