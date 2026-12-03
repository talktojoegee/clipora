import type { HardwareAcceleration } from '@shared/types/desktop'
import { normalizePlatform } from './normalize-platform'

export function hardwareAccelerationFor(platform: NodeJS.Platform): HardwareAcceleration {
  const id = normalizePlatform(platform)

  if (id === 'darwin') {
    return { candidates: ['videotoolbox'], probed: false, active: null }
  }

  if (id === 'win32') {
    return { candidates: ['nvenc', 'qsv', 'amf'], probed: false, active: null }
  }

  return { candidates: ['vaapi'], probed: false, active: null }
}
