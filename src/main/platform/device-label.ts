/** Short label for the local machine in user-facing copy. */
export function thisDevice(platform: NodeJS.Platform = process.platform): string {
  if (platform === 'darwin') return 'this Mac'
  if (platform === 'win32') return 'this PC'
  return 'this computer'
}

export function onThisDevice(platform: NodeJS.Platform = process.platform): string {
  return `on ${thisDevice(platform)}`
}
