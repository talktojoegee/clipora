import { describe, expect, it } from 'vitest'
import { obsPassword, readObsEvent, readObsHello, stoppedRecordingPath } from './obs-protocol'

describe('OBS websocket messages', () => {
  it('builds the OBS password from the salt and challenge', () => {
    const hash = obsPassword('secret', 'salt', 'challenge')
    expect(hash).toMatch(/^[A-Za-z0-9+/]+=*$/)
    expect(obsPassword('secret', 'salt', 'challenge')).toBe(hash)
  })

  it('reads a hello and a stopped recording', () => {
    expect(readObsHello({ op: 0, d: { rpcVersion: 1, authentication: { challenge: 'c', salt: 's' } } })).toEqual({
      rpcVersion: 1,
      authentication: { challenge: 'c', salt: 's' },
    })
    const event = readObsEvent({
      op: 5,
      d: {
        eventType: 'RecordStateChanged',
        eventData: { outputState: 'OBS_WEBSOCKET_OUTPUT_STOPPED', outputPath: '/tmp/take.mp4' },
      },
    })
    expect(event && stoppedRecordingPath(event)).toBe('/tmp/take.mp4')
    expect(
      stoppedRecordingPath({
        eventType: 'RecordStateChanged',
        eventData: { outputState: 'OBS_WEBSOCKET_OUTPUT_STARTED', outputPath: '/tmp/take.mp4' },
      }),
    ).toBeNull()
  })
})
