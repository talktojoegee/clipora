import { isWebSurface } from '@renderer/lib/platform'

/** Workspace home: `/app` on web, `/` on desktop. */
export function appHome(): string {
  return isWebSurface() ? '/app' : '/'
}

/** Map an in-app path (`/`, `/account`, …) for the current surface. */
export function appPath(path = '/'): string {
  const clean = path.startsWith('/') ? path : `/${path}`
  if (!isWebSurface()) return clean
  if (clean === '/') return '/app'
  return `/app${clean}`
}
