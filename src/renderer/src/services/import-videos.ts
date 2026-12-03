import type { PreparedMedia, SelectedMediaFile } from '@shared/schemas/ipc'
import { getDesktop, unwrap } from '@renderer/services/desktop'
import { useEditorStore } from '@renderer/stores/editor-store'
import { useWorkspaceStore } from '@renderer/stores/workspace-store'

export async function durationFromElement(url: string): Promise<number> {
  const video = document.createElement('video')
  video.preload = 'metadata'
  video.src = url
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve()
      video.onerror = () => reject(new Error('This video could not be opened. MP4, MOV, and WebM play in the preview.'))
    })
    const durationMs = Math.round(video.duration * 1000)
    if (!Number.isFinite(durationMs) || durationMs < 100) throw new Error('The video duration could not be read.')
    return durationMs
  } finally {
    video.removeAttribute('src')
    video.load()
  }
}

export async function chooseLocalVideos(): Promise<PreparedMedia[] | null> {
  const selection = await unwrap(await getDesktop().dialog.openVideos())
  if (selection.canceled || selection.files.length === 0) return null
  const prepared = await unwrap(await getDesktop().media.prepare({ paths: selection.files.map((file) => file.path) }))
  const ready: PreparedMedia[] = []
  for (const asset of prepared) {
    const durationMs = asset.durationMs ?? (await durationFromElement(asset.url))
    ready.push({ ...asset, durationMs })
  }
  return ready
}

export async function placePreparedMedia(asset: PreparedMedia): Promise<void> {
  const durationMs = asset.durationMs ?? (await durationFromElement(asset.url))
  useEditorStore.getState().appendMedia({
    assetId: asset.id,
    name: asset.name,
    url: asset.url,
    durationMs,
    peaks: asset.peaks,
  })
}

export async function importVideosOntoTimeline(): Promise<string | null> {
  const prepared = await chooseLocalVideos()
  if (!prepared) return null
  const placed: SelectedMediaFile[] = []

  for (const asset of prepared) {
    const durationMs = asset.durationMs ?? (await durationFromElement(asset.url))
    useEditorStore.getState().appendMedia({
      assetId: asset.id,
      name: asset.name,
      url: asset.url,
      durationMs,
      peaks: asset.peaks,
    })
    placed.push({ path: asset.path, name: asset.name, sizeBytes: asset.sizeBytes, extension: asset.name.split('.').pop() ?? '' })
  }

  useWorkspaceStore.getState().setSelectedVideos([...useWorkspaceStore.getState().selectedVideos, ...placed])
  return prepared.map((asset: PreparedMedia) => asset.name).join(', ')
}
