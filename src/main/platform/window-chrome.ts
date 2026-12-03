import type { WindowChrome } from '@shared/types/desktop'
import { normalizePlatform } from './normalize-platform'

export interface WindowChromeOptions extends WindowChrome {
  trafficLightPosition?: { x: number; y: number }
  titleBarOverlay?: { color: string; symbolColor: string; height: number }
}

export function windowChromeFor(platform: NodeJS.Platform): WindowChromeOptions {
  const id = normalizePlatform(platform)

  if (id === 'darwin') {
    return {
      titleBarStyle: 'hiddenInset',
      trafficLightPosition: { x: 16, y: 18 },
      contentInsetTop: 16,
      contentInsetLeft: 0,
    }
  }

  if (id === 'win32') {
    return {
      titleBarStyle: 'hidden',
      titleBarOverlay: {
        color: '#101018',
        symbolColor: '#F5F5FA',
        height: 40,
      },
      contentInsetTop: 40,
      contentInsetLeft: 0,
    }
  }

  return {
    titleBarStyle: 'default',
    contentInsetTop: 0,
    contentInsetLeft: 0,
  }
}
