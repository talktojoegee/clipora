import { downloadFileName, mediaAssetId } from '@renderer/data/share-cut'
import type { EditClip } from '@renderer/data/timeline-edits'
import { unwrap } from '@renderer/services/desktop'

export type SaveOutcome = { status: 'saved'; location: string } | { status: 'canceled' }

export async function saveClipFile(clip: EditClip): Promise<SaveOutcome> {
  const name = downloadFileName(clip.name, clip.kind)
  const assetId = mediaAssetId(clip.url)
  const desktop = window.clipora
  if (clip.kind !== 'image' && assetId && desktop) {
    const saved = await unwrap(
      await desktop.media.exportCut({
        assetId,
        suggestedName: name,
        sourceStartMs: clip.sourceStartMs,
        durationMs: clip.durationMs,
      }),
    )
    return saved.path ? { status: 'saved', location: saved.path } : { status: 'canceled' }
  }
  if (clip.kind !== 'image' && assetId && !desktop) {
    throw new Error('Open Clipora on this Mac to save this file. A browser tab cannot write the cut.')
  }
  const response = await fetch(clip.url)
  if (!response.ok) throw new Error('That file is no longer available. Nothing was saved.')
  const blob = await response.blob()
  if (blob.size === 0) throw new Error('That file is empty. Nothing was saved.')
  if (desktop?.media.saveBytes) {
    const saved = await unwrap(await desktop.media.saveBytes({ suggestedName: name, dataBase64: await blobToBase64(blob) }))
    return saved.path ? { status: 'saved', location: saved.path } : { status: 'canceled' }
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
  return { status: 'saved', location: name }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const value = String(reader.result ?? '')
      const comma = value.indexOf(',')
      resolve(comma >= 0 ? value.slice(comma + 1) : value)
    }
    reader.onerror = () => reject(new Error('That file could not be read. Nothing was saved.'))
    reader.readAsDataURL(blob)
  })
}
