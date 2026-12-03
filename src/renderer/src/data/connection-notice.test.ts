import { describe, expect, it } from 'vitest'
import { nextConnectionPhase } from './connection-notice'

describe('connection banner', () => {
  it('stays quiet until the connection actually drops', () => {
    expect(nextConnectionPhase('idle', 'online')).toBe('idle')
    expect(nextConnectionPhase('idle', 'offline')).toBe('offline')
  })

  it('announces the return and then leaves', () => {
    expect(nextConnectionPhase('offline', 'online')).toBe('online')
    expect(nextConnectionPhase('online', 'dismiss')).toBe('leaving')
    expect(nextConnectionPhase('leaving', 'gone')).toBe('idle')
  })

  it('keeps the offline banner if the connection drops again while it is closing', () => {
    expect(nextConnectionPhase('online', 'offline')).toBe('offline')
    expect(nextConnectionPhase('leaving', 'offline')).toBe('offline')
    expect(nextConnectionPhase('offline', 'dismiss')).toBe('offline')
  })
})
