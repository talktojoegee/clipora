import { describe, expect, it } from 'vitest'
import { windowChromeFor } from './window-chrome'

describe('window chrome', () => {
  it('keeps native macOS traffic lights inset', () => {
    const chrome = windowChromeFor('darwin')
    expect(chrome.titleBarStyle).toBe('hiddenInset')
    expect(chrome.trafficLightPosition).toEqual({ x: 16, y: 18 })
  })

  it('prepares a Windows overlay without macOS traffic lights', () => {
    const chrome = windowChromeFor('win32')
    expect(chrome.titleBarStyle).toBe('hidden')
    expect(chrome.titleBarOverlay?.height).toBe(40)
    expect(chrome.trafficLightPosition).toBeUndefined()
  })

  it('uses the default frame on other platforms', () => {
    expect(windowChromeFor('linux').titleBarStyle).toBe('default')
  })
})
