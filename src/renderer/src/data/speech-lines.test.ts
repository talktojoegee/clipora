import { describe, expect, it } from 'vitest'
import { speechFromLines } from './speech-lines'

describe('speech lines', () => {
  it('turns spoken lines into caption segments', () => {
    const segments = speechFromLines([
      { startMs: 0, endMs: 1200, text: ' Hello ', speaker: 'Speaker A' },
      { startMs: 4000, endMs: 3000, text: 'Skip', speaker: '' },
    ])
    expect(segments).toHaveLength(1)
    expect(segments[0]).toMatchObject({
      kind: 'speech',
      startMs: 0,
      endMs: 1200,
      text: 'Hello',
      speaker: 'Speaker A',
      timeLabel: '00:00',
    })
  })
})