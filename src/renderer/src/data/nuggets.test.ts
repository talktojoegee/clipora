import { describe, expect, it } from 'vitest'
import { planNuggets, scanWindow } from './nuggets'

describe('nugget plan', () => {
  it('spreads the requested clips across the file inside the duration range', () => {
    const plan = planNuggets(600_000, 4, 30_000, 60_000)
    expect(plan).toHaveLength(4)
    expect(plan[0]?.startMs).toBe(0)
    expect(plan.every((item) => item.endMs - item.startMs <= 60_000)).toBe(true)
    expect(plan.every((item) => item.endMs - item.startMs >= 30_000)).toBe(true)
    expect(plan[3]?.endMs).toBeLessThanOrEqual(600_000)
  })

  it('keeps mining inside the optional scan range', () => {
    expect(scanWindow(3_600_000, 0, 0, true)).toEqual({ startMs: 600_000, endMs: 3_600_000 })
    expect(scanWindow(3_600_000, 900_000, 1_800_000, true)).toEqual({ startMs: 900_000, endMs: 1_800_000 })
    expect(scanWindow(3_600_000, 0, 1_200_000, false)).toEqual({ startMs: 0, endMs: 1_200_000 })
    expect(scanWindow(30_000, 0, 0, true)).toBeNull()
  })

  it('uses the whole short recording when it is shorter than the minimum', () => {
    const plan = planNuggets(13_000, 6, 30_000, 90_000)
    expect(plan).toHaveLength(1)
    expect(plan[0]).toMatchObject({ startMs: 0, endMs: 13_000 })
  })
})
