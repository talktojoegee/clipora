import { describe, expect, it } from 'vitest'
import { moveOverlayTiming, trimOverlayTiming, OVERLAY_MIN_MS } from './overlay-timing'

describe('overlay timing', () => {
  it('moves a line without changing its length', () => {
    expect(moveOverlayTiming(1_000, 4_000, 2_500, 20_000)).toEqual({ startMs: 2_500, endMs: 5_500 })
  })

  it('lets two lines share the same start', () => {
    const first = moveOverlayTiming(0, 3_000, 1_000, 20_000)
    const second = moveOverlayTiming(5_000, 8_000, 1_000, 20_000)
    expect(first.startMs).toBe(1_000)
    expect(second.startMs).toBe(1_000)
  })

  it('trims the start and end edges', () => {
    expect(trimOverlayTiming(1_000, 5_000, 'start', 2_000, 20_000)).toEqual({ startMs: 2_000, endMs: 5_000 })
    expect(trimOverlayTiming(1_000, 5_000, 'end', 8_000, 20_000)).toEqual({ startMs: 1_000, endMs: 8_000 })
  })

  it('keeps a minimum hold when trimming', () => {
    const next = trimOverlayTiming(1_000, 5_000, 'end', 1_100, 20_000)
    expect(next.endMs - next.startMs).toBe(OVERLAY_MIN_MS)
  })
})
