import { accessSync, constants } from 'node:fs'
import { delimiter, join } from 'node:path'

function isExecutable(file: string, platform: NodeJS.Platform): boolean {
  try {
    accessSync(file, platform === 'win32' ? constants.F_OK : constants.X_OK)
    return true
  } catch {
    return false
  }
}

export function findExecutable(
  name: string,
  pathEnv: string | undefined,
  platform: NodeJS.Platform,
): string | null {
  if (!pathEnv) return null

  for (const segment of pathEnv.split(delimiter)) {
    if (!segment) continue
    const candidate = join(segment, name)
    if (isExecutable(candidate, platform)) return candidate
  }

  return null
}
