import type { IpcResult } from '@shared/schemas/ipc'
import type { CliporaApi } from '@shared/types/desktop'

export function getDesktop(): CliporaApi {
  if (!window.clipora) {
    throw new Error('Open Clipora from the desktop application. The secure bridge is unavailable in a browser tab.')
  }
  return window.clipora
}

export async function unwrap<T>(result: IpcResult<T>): Promise<T> {
  if (!result.ok) {
    throw new Error(result.error.message)
  }
  return result.data
}
