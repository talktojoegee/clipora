import type { EditClip } from '@renderer/data/timeline-edits'

export const sharePlatforms = [
  { id: 'tiktok', name: 'TikTok' },
  { id: 'instagram', name: 'Instagram' },
  { id: 'youtube', name: 'YouTube' },
  { id: 'facebook', name: 'Facebook' },
  { id: 'linkedin', name: 'LinkedIn' },
] as const

export type SharePlatformId = (typeof sharePlatforms)[number]['id']

export type DownloadPlan =
  | { kind: 'file'; clip: EditClip; detail: string }
  | { kind: 'blocked'; detail: string }

export function shareResult(platformName: string, connected = false, canPublish = false): string {
  if (connected && canPublish) {
    return `${platformName} is connected for posting. Use Schedule to send the cut while Clipora is open.`
  }
  if (connected) {
    return `${platformName} is saved on this Mac, but posting access is missing. Reconnect and authorize posting.`
  }
  return `${platformName} is not connected. This cut stays on this Mac.`
}

export function downloadFileName(name: string, kind: EditClip['kind']): string {
  const match = name.toLowerCase().match(/\.(png|jpe?g|webp|gif|mp3|mp4|mov|webm|mkv)$/)
  const extension = kind === 'audio' ? 'mp3' : kind === 'video' ? 'mp4' : match?.[1] === 'jpeg' ? 'jpg' : match?.[1] ?? 'png'
  const base = name
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return `${base || 'Clipora cut'}.${extension}`
}

export function mediaAssetId(url: string): string | null {
  if (!url.startsWith('clipora-media://')) return null
  try {
    const id = new URL(url).hostname
    return id || null
  } catch {
    return null
  }
}

export function downloadPlan(clips: EditClip[]): DownloadPlan {
  const pictures = clips
    .filter((clip) => clip.track === 'video' && clip.kind === 'video')
    .sort((a, b) => a.timelineStartMs - b.timelineStartMs)
  if (pictures.length > 1) {
    return {
      kind: 'blocked',
      detail: 'This timeline has more than one picture. Clipora saves one file at a time. A joined export is not available yet.',
    }
  }
  const picture = pictures[0]
  if (picture) {
    return {
      kind: 'file',
      clip: picture,
      detail: 'Downloads this video for the length on the timeline with brand, text, captions, images, and music mixed in as they appear in Studio.',
    }
  }
  const stills = clips
    .filter((clip) => clip.track === 'image' || (clip.track === 'video' && clip.kind === 'image'))
    .sort((a, b) => a.timelineStartMs - b.timelineStartMs)
  if (stills.length > 1) {
    return {
      kind: 'blocked',
      detail: 'This timeline has more than one image and no video. Clipora saves one file at a time.',
    }
  }
  const still = stills[0]
  if (still) {
    return {
      kind: 'file',
      clip: still,
      detail: 'Downloads the image with brand, text, and captions burned in when they sit on the timeline.',
    }
  }
  const songs = clips.filter((clip) => clip.track === 'music').sort((a, b) => a.timelineStartMs - b.timelineStartMs)
  if (songs.length > 1) {
    return { kind: 'blocked', detail: 'This timeline has more than one song. Clipora saves one file at a time.' }
  }
  const song = songs[0]
  if (song) return { kind: 'file', clip: song, detail: 'Downloads the song on the music lane.' }
  return { kind: 'blocked', detail: 'Add a picture or a song to the timeline before downloading.' }
}
