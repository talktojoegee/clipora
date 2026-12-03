import { describe, expect, it } from 'vitest'
import { formatClock } from './time'

describe('formatClock', () => {
  it('formats minutes and seconds', () => {
    expect(formatClock(5_000)).toBe('00:05')
    expect(formatClock(864_000)).toBe('14:24')
    expect(formatClock(2_700_000)).toBe('45:00')
  })
})
