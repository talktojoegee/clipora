import { accessSync, constants } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, join } from 'node:path'

function isExecutable(file: string, platform: NodeJS.Platform): boolean {
  try {
    accessSync(file, platform === 'win32' ? constants.F_OK : constants.X_OK)
    return true
  } catch {
    return false
  }
}

/** Extra dirs GUI apps often miss when PATH is the stripped system PATH. */
export function extraBinaryDirs(platform: NodeJS.Platform = process.platform): string[] {
  if (platform === 'win32') {
    const home = process.env.USERPROFILE || homedir()
    const local = process.env.LOCALAPPDATA
    const programFiles = process.env.ProgramFiles
    const programFilesX86 = process.env['ProgramFiles(x86)']
    return [
      local ? join(local, 'Microsoft', 'WinGet', 'Links') : null,
      home ? join(home, 'scoop', 'shims') : null,
      programFiles ? join(programFiles, 'ffmpeg', 'bin') : null,
      programFilesX86 ? join(programFilesX86, 'ffmpeg', 'bin') : null,
      'C:\\ffmpeg\\bin',
      'C:\\ProgramData\\chocolatey\\bin',
    ].filter((value): value is string => Boolean(value))
  }
  if (platform === 'darwin') {
    return ['/opt/homebrew/bin', '/usr/local/bin', '/opt/local/bin']
  }
  return ['/usr/bin', '/usr/local/bin']
}

export function resolveSearchPath(
  pathEnv: string | undefined = process.env.PATH || process.env.Path,
  platform: NodeJS.Platform = process.platform,
): string {
  const parts = [...(pathEnv ? pathEnv.split(delimiter) : []), ...extraBinaryDirs(platform)]
  return [...new Set(parts.filter(Boolean))].join(delimiter)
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
