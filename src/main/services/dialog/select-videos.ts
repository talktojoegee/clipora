import { statSync } from 'node:fs'
import { basename, extname } from 'node:path'
import type { VideoSelection } from '@shared/schemas/ipc'

export interface OpenDialogResult {
  canceled: boolean
  filePaths: string[]
}

export interface VideoDialogDependencies {
  showOpenDialog: () => Promise<OpenDialogResult>
}

export async function selectVideos(dependencies: VideoDialogDependencies): Promise<VideoSelection> {
  const result = await dependencies.showOpenDialog()
  if (result.canceled) return { canceled: true, files: [] }

  const files = result.filePaths.map((filePath) => {
    const stats = statSync(filePath)
    return {
      path: filePath,
      name: basename(filePath),
      sizeBytes: stats.size,
      extension: extname(filePath).replace(/^\./, '').toLowerCase(),
    }
  })

  return { canceled: false, files }
}
