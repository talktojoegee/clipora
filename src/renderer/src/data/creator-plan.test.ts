import { describe, expect, it } from 'vitest'
import { resolveQuick, stagger } from './creator-plan'

describe('creator schedule', () => {
  const noon = new Date(2026, 3, 22, 12, 0, 0).getTime()

  it('keeps today at 7pm when that time is still ahead', () => {
    const slot = resolveQuick('today', noon)
    expect(new Date(slot.at).getHours()).toBe(19)
    expect(slot.shifted).toBe(false)
  })

  it('moves a missed 7pm to the next day', () => {
    const evening = new Date(2026, 3, 22, 20, 0, 0).getTime()
    const slot = resolveQuick('today', evening)
    expect(slot.shifted).toBe(true)
    expect(new Date(slot.at).getDate()).toBe(23)
  })

  it('spaces a batch by fifteen minutes', () => {
    expect(stagger(noon, 3)).toEqual([noon, noon + 15 * 60 * 1000, noon + 30 * 60 * 1000])
  })

  it('picks the following Monday morning', () => {
    const slot = resolveQuick('week', noon)
    const date = new Date(slot.at)
    expect(date.getDay()).toBe(1)
    expect(date.getHours()).toBe(9)
    expect(date.getTime()).toBeGreaterThan(noon)
  })
})
