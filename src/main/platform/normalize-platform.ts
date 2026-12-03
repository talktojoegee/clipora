import type { DesktopPlatform } from '@shared/types/desktop'

export function normalizePlatform(platform: NodeJS.Platform): DesktopPlatform {
  if (platform === 'darwin' || platform === 'win32') return platform
  return 'linux'
}
