import { clampPlayhead, clipAt, clipAtOrHeld, sequenceEnd, type EditClip } from '@renderer/data/timeline-edits'
import { useEditorStore } from '@renderer/stores/editor-store'

let preview: HTMLVideoElement | null = null
let clockHeld = false

export function bindPreview(video: HTMLVideoElement | null): void {
  preview = video
}

export function holdPreviewClock(held: boolean): void {
  clockHeld = held
}

export function previewClockHeld(): boolean {
  return clockHeld
}

export function sourceSeconds(clip: EditClip, timeMs: number): number {
  const offset = Math.min(Math.max(0, timeMs - clip.timelineStartMs), Math.max(0, clip.durationMs - 1))
  return (clip.sourceStartMs + offset) / 1000
}

function alignPreview(video: HTMLVideoElement, timeMs: number): boolean {
  const clip = clipAtOrHeld(useEditorStore.getState().clips, 'video', timeMs)
  if (!clip || clip.kind !== 'video') return false
  if (video.dataset.url !== clip.url) {
    video.src = clip.url
    video.dataset.url = clip.url
  }
  const source = sourceSeconds(clip, timeMs)
  if (!Number.isFinite(source) || Math.abs(video.currentTime - source) <= 0.08) return false
  try {
    video.currentTime = source
  } catch {
    return false
  }
  return true
}

export function seekPreview(timeMs: number): void {
  clockHeld = false
  const video = preview
  if (!video) return
  alignPreview(video, timeMs)
}

export function playPreview(): void {
  // Scrub/drag must never leave the preview clock stuck, or Play freezes.
  clockHeld = false
  const state = useEditorStore.getState()
  if (!state.mediaReady) return
  const duration = sequenceEnd(state.clips)
  const timeMs = clampPlayhead(state.currentTimeMs, duration)
  if (timeMs !== state.currentTimeMs) useEditorStore.setState({ currentTimeMs: timeMs })

  const videoClip = clipAt(state.clips, 'video', timeMs)
  const imageClip = clipAt(state.clips, 'image', timeMs)
  const musicClip = clipAt(state.clips, 'music', timeMs)
  if (!videoClip && !imageClip && !musicClip && !clipAtOrHeld(state.clips, 'video', timeMs)) return

  const video = preview
  if (!video) return

  // Image/music-only ranges use the wall clock in VideoStage — do not seize the video element.
  if (videoClip?.kind !== 'video') {
    video.pause()
    return
  }

  const start = (): void => {
    // A rejected play() after focus must not stop the whole preview — the play loop retries.
    void video.play().catch(() => undefined)
  }

  const needsSeek = alignPreview(video, timeMs)
  if (needsSeek || video.seeking) {
    let started = false
    const kick = (): void => {
      if (started) return
      started = true
      start()
    }
    video.addEventListener('seeked', kick, { once: true })
    window.setTimeout(kick, 280)
    return
  }
  start()
}

export function pausePreview(): void {
  clockHeld = false
  preview?.pause()
}
