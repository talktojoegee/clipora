import type { DesktopPlatform } from '@shared/types/desktop'
import { unwrap } from '@renderer/services/desktop'

export function folderRevealLabel(platform: DesktopPlatform | null | undefined): string {
  if (platform === 'win32') return 'Show in Explorer'
  if (platform === 'darwin') return 'Show in Finder'
  return 'Show in folder'
}

export async function revealInFolder(path: string): Promise<void> {
  const desktop = window.clipora
  if (!desktop?.app.revealInFolder) {
    throw new Error('Open the saved file from the Clipora desktop window.')
  }
  await unwrap(await desktop.app.revealInFolder({ path }))
}

export function batchFolderPath(batch: {
  transcriptPath: string | null
  quotesPath: string | null
  summaryPath: string | null
  clips: Array<{ videoPath: string | null; audioPath: string | null }>
}): string | null {
  return (
    batch.transcriptPath
    ?? batch.quotesPath
    ?? batch.summaryPath
    ?? batch.clips.find((clip) => clip.videoPath)?.videoPath
    ?? batch.clips.find((clip) => clip.audioPath)?.audioPath
    ?? null
  )
}
