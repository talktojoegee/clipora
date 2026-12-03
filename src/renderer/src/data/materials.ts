import { AUDIO_EXTENSIONS, IMAGE_EXTENSIONS, VIDEO_EXTENSIONS } from '@shared/constants/app'

export interface StudioMaterial {
  id: string
  kind: 'video' | 'image' | 'audio'
  name: string
  url: string
  durationMs: number | null
  peaks: number[] | null
  posterUrl: string | null
}

export const MATERIAL_DRAG = 'application/x-clipora-material'

const imageMimes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
const videoMimes = new Set(['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v'])
const audioMimes = new Set(['audio/mpeg', 'audio/mp3'])

let draggingId: string | null = null

export function materialKind(name: string, mime: string): 'video' | 'image' | 'audio' | null {
  const extension = name.split('.').pop()?.toLowerCase() ?? ''
  if ((IMAGE_EXTENSIONS as readonly string[]).includes(extension) || imageMimes.has(mime)) return 'image'
  if ((VIDEO_EXTENSIONS as readonly string[]).includes(extension) || videoMimes.has(mime)) return 'video'
  if ((AUDIO_EXTENSIONS as readonly string[]).includes(extension) || audioMimes.has(mime)) return 'audio'
  return null
}

export function beginMaterialDrag(id: string): void {
  draggingId = id
}

export function endMaterialDrag(): void {
  draggingId = null
}

export function draggedMaterialId(): string | null {
  return draggingId
}

export function acceptsMaterialDrag(data: DataTransfer): boolean {
  const types = [...data.types]
  return types.includes(MATERIAL_DRAG) || types.includes('Files') || draggedMaterialId() !== null
}

export function materialIdFromDrop(data: DataTransfer): string | null {
  return data.getData(MATERIAL_DRAG) || draggedMaterialId()
}
