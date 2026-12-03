import { describe, expect, it } from 'vitest'
import { sampleSegments, splitSegment } from '@renderer/data/sample-project'

describe('splitSegment', () => {
  it('divides a segment when the playhead is inside it', () => {
    const original = sampleSegments[2]
    if (!original) throw new Error('missing sample segment')
    const at = original.startMs + 1_500
    const next = splitSegment(sampleSegments, original.id, at)
    expect(next).toHaveLength(sampleSegments.length + 1)
    expect(next.find((segment) => segment.id === original.id)?.endMs).toBe(at)
  })

  it('leaves segments unchanged when the playhead is on an edge', () => {
    const original = sampleSegments[2]
    if (!original) throw new Error('missing sample segment')
    expect(splitSegment(sampleSegments, original.id, original.startMs)).toEqual(sampleSegments)
  })
})
