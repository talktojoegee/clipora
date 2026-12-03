import { describe, expect, it } from 'vitest'
import { parseProbeDuration, peaksFromPcm } from './media-probe'

describe('media probe', () => {
  it('reads a duration in milliseconds', () => {
    expect(parseProbeDuration('12.5\n')).toBe(12_500)
    expect(parseProbeDuration('nope')).toBeNull()
  })

  it('turns pcm into normalized peaks', () => {
    const samples = Int16Array.from([0, 16384, -32768, 100])
    const peaks = peaksFromPcm(samples, 2)
    expect(peaks).toHaveLength(2)
    expect(peaks[0]).toBeGreaterThan(0)
    expect(peaks.every((peak) => peak <= 1)).toBe(true)
  })
})