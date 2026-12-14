/** Browser web build (no Electron, no Studio). Set via VITE_CLIPORA_SURFACE=web. */
export function isWebSurface(): boolean {
  return import.meta.env.VITE_CLIPORA_SURFACE === 'web'
}

export function isDesktopSurface(): boolean {
  return !isWebSurface()
}
