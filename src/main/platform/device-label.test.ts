import { describe, expect, it } from 'vitest'
import { onThisDevice, thisDevice } from './device-label'

describe('device labels', () => {
  it('names Mac and Windows distinctly', () => {
    expect(thisDevice('darwin')).toBe('this Mac')
    expect(thisDevice('win32')).toBe('this PC')
    expect(onThisDevice('linux')).toBe('on this computer')
  })
})
