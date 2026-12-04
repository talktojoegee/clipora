import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactElement, type ReactNode } from 'react'
import { type TranscriptSegment } from '@renderer/data/sample-project'
import { resolveStyle, styleToCss, type TypeStyle } from '@renderer/data/type-style'
import { clampPlayhead, clipAt, clipAtOrHeld, sequenceEnd } from '@renderer/data/timeline-edits'
import { cn } from '@renderer/lib/utils'
import { bindPreview, holdPreviewClock, previewClockHeld, sourceSeconds } from '@renderer/services/preview-playback'
import { useBrandStore } from '@renderer/stores/brand-store'
import { useEditorStore, type StudioBackground } from '@renderer/stores/editor-store'

function inRange(segment: TranscriptSegment, timeMs: number): boolean {
  return timeMs >= segment.startMs && timeMs < segment.endMs
}

export function VideoStage(): ReactElement {
  const aspect = useEditorStore((state) => state.aspect)
  const background = useEditorStore((state) => state.background)
  const selectedId = useEditorStore((state) => state.selectedId)
  const segments = useEditorStore((state) => state.segments)
  const currentTimeMs = useEditorStore((state) => state.currentTimeMs)
  const mutedSpeakers = useEditorStore((state) => state.mutedSpeakers)
  const clips = useEditorStore((state) => state.clips)
  const mediaReady = useEditorStore((state) => state.mediaReady)
  const playing = useEditorStore((state) => state.playing)
  const videoShown = useEditorStore((state) => state.videoShown)
  const imageShown = useEditorStore((state) => state.imageShown)
  const audioShown = useEditorStore((state) => state.audioShown)
  const captionsShown = useEditorStore((state) => state.captionsShown)
  const textShown = useEditorStore((state) => state.textShown)
  const videoMuted = useEditorStore((state) => state.videoMuted)
  const audioMuted = useEditorStore((state) => state.audioMuted)
  const musicShown = useEditorStore((state) => state.musicShown)
  const musicMuted = useEditorStore((state) => state.musicMuted)
  const videoRef = useRef<HTMLVideoElement>(null)
  const musicRef = useRef<HTMLAudioElement>(null)
  const [mediaNote, setMediaNote] = useState('')
  const videoClip = mediaReady ? clipAtOrHeld(clips, 'video', currentTimeMs) : undefined
  const liveImage = mediaReady ? clipAt(clips, 'image', currentTimeMs) : undefined
  const audioClip = mediaReady ? clipAt(clips, 'audio', currentTimeMs) : undefined
  const musicClip = mediaReady ? clipAt(clips, 'music', currentTimeMs) : undefined
  // Picture dialogue and music bed play together; music stays quieter under speech.
  const dialogueOn = Boolean(audioClip) && audioShown && !audioMuted && !videoMuted
  const musicReady = Boolean(musicClip) && musicShown
  // Text and captions are independent layers — every in-range line can show at once.
  const visibleHeadings = textShown
    ? segments.filter((segment) => segment.kind === 'heading' && inRange(segment, currentTimeMs))
    : []
  const visibleCaptions = captionsShown
    ? segments.filter(
        (segment) =>
          segment.kind === 'speech' &&
          inRange(segment, currentTimeMs) &&
          !(segment.speaker != null && mutedSpeakers.includes(segment.speaker)),
      )
    : []
  const overlayImage = imageShown && liveImage ? liveImage : undefined

  useEffect(() => {
    bindPreview(videoRef.current)
    return () => bindPreview(null)
  }, [mediaReady])

  useEffect(() => {
    setMediaNote('')
  }, [videoClip?.url])

  // Keep the picture pointed at the right file. Do not depend on the playhead while playing.
  useEffect(() => {
    const video = videoRef.current
    if (!video || !videoClip || videoClip.kind !== 'video') return
    if (video.dataset.url !== videoClip.url) {
      video.src = videoClip.url
      video.dataset.url = videoClip.url
      setMediaNote('')
    }
    if (video.muted !== !dialogueOn) video.muted = !dialogueOn
    // Keep dialogue full while music beds underneath.
    if (dialogueOn) video.volume = 1
    const onError = (): void => setMediaNote('This cut could not be played. Open it again from Home so Clipora can reload the file on this Mac.')
    const onLoaded = (): void => setMediaNote('')
    video.addEventListener('error', onError)
    video.addEventListener('loadeddata', onLoaded)
    return () => {
      video.removeEventListener('error', onError)
      video.removeEventListener('loadeddata', onLoaded)
    }
  }, [dialogueOn, videoClip?.id, videoClip?.kind, videoClip?.url])

  useEffect(() => {
    if (playing || previewClockHeld()) return
    const video = videoRef.current
    if (!video || !videoClip || videoClip.kind !== 'video') return
    const source = sourceSeconds(videoClip, currentTimeMs)
    if (Number.isFinite(source) && !video.seeking && Math.abs(video.currentTime - source) > 0.12) video.currentTime = source
  }, [currentTimeMs, playing, videoClip])

  // Load/mute the music bed without seeking on every playhead tick — that freezes the picture.
  useEffect(() => {
    const audio = musicRef.current
    if (!audio) return
    if (!musicClip || !musicReady) {
      audio.pause()
      if (!musicClip && audio.dataset.url) {
        audio.removeAttribute('src')
        delete audio.dataset.url
        audio.load()
      }
      return
    }
    if (audio.dataset.url !== musicClip.url) {
      audio.src = musicClip.url
      audio.dataset.url = musicClip.url
    }
    const bed = dialogueOn ? 0.55 : 1
    audio.volume = Math.min(1, Math.max(0, musicClip.volume * bed))
    audio.muted = musicMuted || musicClip.volume <= 0
    if (!playing || audio.muted) audio.pause()
  }, [dialogueOn, musicClip?.id, musicClip?.url, musicClip?.volume, musicMuted, musicReady, playing])

  useEffect(() => {
    if (playing || previewClockHeld()) return
    const audio = musicRef.current
    if (!audio || !musicClip || !musicReady) return
    audio.pause()
    const source = sourceSeconds(musicClip, currentTimeMs)
    if (Number.isFinite(source) && Math.abs(audio.currentTime - source) > 0.08) audio.currentTime = source
  }, [currentTimeMs, musicClip, musicReady, playing])

  useEffect(() => {
    if (!playing) {
      videoRef.current?.pause()
      musicRef.current?.pause()
      return
    }

    const video = videoRef.current
    let frame = 0
    let lastStamp = performance.now()
    let seekingSince = 0

    function syncMusicBed(timeMs: number, heard: boolean, live: boolean): void {
      const state = useEditorStore.getState()
      const music = clipAt(state.clips, 'music', timeMs)
      const musicEl = musicRef.current
      if (!musicEl) return
      const bed = Boolean(music) && state.musicShown
      const musicAudible = bed && !state.musicMuted && (music?.volume ?? 0) > 0
      if (!bed || !music) {
        if (!musicEl.paused) musicEl.pause()
        return
      }
      if (musicEl.dataset.url !== music.url) {
        musicEl.src = music.url
        musicEl.dataset.url = music.url
      }
      const source = sourceSeconds(music, timeMs)
      if (Number.isFinite(source) && !musicEl.seeking && Math.abs(musicEl.currentTime - source) > 0.45) {
        try {
          musicEl.currentTime = source
        } catch {
          // Next tick retries after a stalled seek.
        }
      }
      musicEl.volume = Math.min(1, Math.max(0, music.volume * (heard && live ? 0.55 : 1)))
      musicEl.muted = !musicAudible
      if (musicAudible && musicEl.paused) void musicEl.play().catch(() => undefined)
      if (!musicAudible && !musicEl.paused) musicEl.pause()
    }

    function catchUpFromMedia(): number | null {
      const state = useEditorStore.getState()
      const live = clipAt(state.clips, 'video', state.currentTimeMs)
      if (!video || live?.kind !== 'video' || video.seeking) return null
      const timeline = live.timelineStartMs + video.currentTime * 1000 - live.sourceStartMs
      if (!Number.isFinite(timeline)) return null
      const duration = sequenceEnd(state.clips)
      const next = clampPlayhead(timeline, duration)
      if (next > state.currentTimeMs + 80) useEditorStore.setState({ currentTimeMs: Math.round(next) })
      return next
    }

    const tick = (stamp: number) => {
      if (previewClockHeld()) {
        // Scrub/drag can leave the clock held; clear it so Play does not seize.
        if (stamp - lastStamp > 800) holdPreviewClock(false)
        lastStamp = stamp
        frame = requestAnimationFrame(tick)
        return
      }

      const state = useEditorStore.getState()
      const duration = sequenceEnd(state.clips)
      if (duration <= 0) {
        useEditorStore.getState().pause()
        return
      }

      const live = clipAt(state.clips, 'video', state.currentTimeMs)
      const held = clipAtOrHeld(state.clips, 'video', state.currentTimeMs)
      const image = clipAt(state.clips, 'image', state.currentTimeMs)
      const music = clipAt(state.clips, 'music', state.currentTimeMs)
      const heard = Boolean(clipAt(state.clips, 'audio', state.currentTimeMs)) && state.audioShown && !state.audioMuted && !state.videoMuted

      if (video && held?.kind === 'video') {
        if (video.dataset.url !== held.url) {
          video.src = held.url
          video.dataset.url = held.url
        }
        // Never mute dialogue just because a music bed is playing.
        video.muted = !heard || !live
        if (heard && live) video.volume = 1
      }

      // Picture is under the playhead: drive the clock from the video element.
      if (video && live?.kind === 'video') {
        if (video.seeking) {
          if (!seekingSince) seekingSince = stamp
          if (stamp - seekingSince < 500) {
            lastStamp = stamp
            frame = requestAnimationFrame(tick)
            return
          }
          // Stuck seek after scrub/focus — continue from the media clock.
          seekingSince = 0
        } else {
          seekingSince = 0
        }
        // Never end the whole preview because a transient play() failed after focus.
        if (video.paused) void video.play().catch(() => undefined)
        const timeline = live.timelineStartMs + video.currentTime * 1000 - live.sourceStartMs
        const drift = timeline - state.currentTimeMs
        if (Number.isFinite(timeline) && Math.abs(drift) > 350) {
          if (drift > 0) {
            // Media kept running while RAF was paused (background window) — catch the playhead up.
            useEditorStore.setState({ currentTimeMs: Math.round(clampPlayhead(timeline, duration)) })
            syncMusicBed(clampPlayhead(timeline, duration), heard, true)
            lastStamp = stamp
            frame = requestAnimationFrame(tick)
            return
          }
          // Store is ahead of media — nudge the picture forward once.
          try {
            video.currentTime = sourceSeconds(live, state.currentTimeMs)
          } catch {
            // Retry on the next frame.
          }
          lastStamp = stamp
          frame = requestAnimationFrame(tick)
          return
        }
        const clipEnd = live.timelineStartMs + live.durationMs
        if (timeline >= clipEnd - 40) {
          const next = state.clips
            .filter((item) => item.track === 'video' && item.timelineStartMs >= clipEnd - 1)
            .sort((left, right) => left.timelineStartMs - right.timelineStartMs)[0]
          if (next) {
            useEditorStore.getState().seek(next.timelineStartMs)
            lastStamp = stamp
            frame = requestAnimationFrame(tick)
            return
          }
          if (duration > clipEnd + 40) {
            video.pause()
            useEditorStore.setState({ currentTimeMs: Math.round(clampPlayhead(clipEnd, duration)) })
            syncMusicBed(clampPlayhead(clipEnd, duration), heard, false)
            lastStamp = stamp
            frame = requestAnimationFrame(tick)
            return
          }
          useEditorStore.getState().pause()
          useEditorStore.getState().seek(clampPlayhead(clipEnd, duration))
          return
        }
        const playhead = Math.round(clampPlayhead(timeline, duration))
        useEditorStore.setState({ currentTimeMs: playhead })
        syncMusicBed(playhead, heard, true)
        lastStamp = stamp
        frame = requestAnimationFrame(tick)
        return
      }

      // Image, music, or gap after picture: advance with a wall clock so stills never seize the video element.
      if (video) video.pause()
      if (!music && !image && !held) {
        useEditorStore.getState().pause()
        return
      }
      // Cap the step so a long background pause cannot jump the playhead to the end in one frame.
      const elapsed = Math.min(250, Math.max(0, stamp - lastStamp))
      lastStamp = stamp
      const next = state.currentTimeMs + elapsed
      if (next >= duration) {
        useEditorStore.getState().pause()
        useEditorStore.getState().seek(clampPlayhead(duration, duration))
        return
      }
      useEditorStore.setState({ currentTimeMs: Math.round(next) })
      syncMusicBed(next, heard, false)
      frame = requestAnimationFrame(tick)
    }

    const liveNow = clipAt(useEditorStore.getState().clips, 'video', useEditorStore.getState().currentTimeMs)
    const heldNow = clipAtOrHeld(useEditorStore.getState().clips, 'video', useEditorStore.getState().currentTimeMs)
    const begin = () => {
      lastStamp = performance.now()
      frame = requestAnimationFrame(tick)
    }

    const onForeground = (): void => {
      if (document.hidden) return
      holdPreviewClock(false)
      seekingSince = 0
      lastStamp = performance.now()
      const caught = catchUpFromMedia()
      const timeMs = caught ?? useEditorStore.getState().currentTimeMs
      const live = clipAt(useEditorStore.getState().clips, 'video', timeMs)
      if (video && live?.kind === 'video' && video.paused) void video.play().catch(() => undefined)
      const heard =
        Boolean(clipAt(useEditorStore.getState().clips, 'audio', timeMs))
        && useEditorStore.getState().audioShown
        && !useEditorStore.getState().audioMuted
        && !useEditorStore.getState().videoMuted
      syncMusicBed(timeMs, heard, live?.kind === 'video')
    }

    document.addEventListener('visibilitychange', onForeground)
    window.addEventListener('focus', onForeground)

    if (video && liveNow?.kind === 'video') {
      const source = sourceSeconds(liveNow, useEditorStore.getState().currentTimeMs)
      const waiting = Number.isFinite(source) && Math.abs(video.currentTime - source) > 0.08
      if (waiting) {
        let kicked = false
        const kick = (): void => {
          if (kicked) return
          kicked = true
          void video.play().catch(() => undefined)
          begin()
        }
        video.addEventListener('seeked', kick, { once: true })
        const timer = window.setTimeout(kick, 400)
        try {
          video.currentTime = source
        } catch {
          kick()
        }
        return () => {
          document.removeEventListener('visibilitychange', onForeground)
          window.removeEventListener('focus', onForeground)
          video.removeEventListener('seeked', kick)
          window.clearTimeout(timer)
          cancelAnimationFrame(frame)
          video.pause()
        }
      }
      void video.play().catch(() => undefined)
      begin()
      return () => {
        document.removeEventListener('visibilitychange', onForeground)
        window.removeEventListener('focus', onForeground)
        cancelAnimationFrame(frame)
        video.pause()
      }
    }

    if (video && heldNow?.kind === 'video') {
      video.pause()
      const source = sourceSeconds(heldNow, useEditorStore.getState().currentTimeMs)
      if (Number.isFinite(source) && Math.abs(video.currentTime - source) > 0.08) video.currentTime = source
    }
    begin()
    return () => {
      document.removeEventListener('visibilitychange', onForeground)
      window.removeEventListener('focus', onForeground)
      cancelAnimationFrame(frame)
      video?.pause()
    }
  }, [playing])

  const frameClass =
    aspect === '9:16' ? 'h-[88%] max-h-[640px] aspect-[9/16]' : aspect === '1:1' ? 'h-[62%] aspect-square' : 'h-[52%] aspect-video'

  return (
    <section className="relative flex min-w-0 flex-1 items-center justify-center overflow-visible bg-[#07070b]">
      <div className={cn('relative overflow-hidden rounded-[18px] bg-black shadow-[0_18px_50px_rgba(0,0,0,0.55)]', frameClass, backgroundClass(background))}>
          {mediaReady ? (
            <video ref={videoRef} className={cn('h-full w-full bg-black object-contain', !videoShown && 'invisible')} playsInline preload="auto" />
          ) : (
            <div className="h-full w-full bg-black" />
          )}
          <audio ref={musicRef} preload="auto" />
          {overlayImage ? (
            <img
              src={overlayImage.url}
              alt=""
              className="pointer-events-none absolute inset-0 z-20 h-full w-full bg-black object-contain"
            />
          ) : null}
          {mediaNote ? (
            <div className="absolute inset-x-4 bottom-4 z-30 rounded-xl bg-[#3a2412]/95 px-3 py-2 text-center text-xs leading-5 text-[#ffd7a8]">
              {mediaNote}
            </div>
          ) : null}
          <BrandMark />
          {visibleHeadings.map((segment) => (
            <PlacedLine
              key={segment.id}
              segment={segment}
              selected={segment.id === selectedId}
              style={resolveStyle(segment.style, 'text')}
              className="max-w-[82%] px-3 py-1 leading-tight"
            >
              {segment.text || <span className="opacity-50">Text</span>}
            </PlacedLine>
          ))}
          {visibleCaptions.map((segment) => (
            <PlacedLine
              key={segment.id}
              segment={segment}
              selected={segment.id === selectedId}
              style={resolveStyle(segment.style, 'caption')}
              className="max-w-[78%] px-3 py-1.5 leading-[1.2] shadow-[0_10px_24px_rgba(0,0,0,0.18)]"
            >
              {segment.text || <span className="opacity-50">Caption</span>}
            </PlacedLine>
          ))}
      </div>
    </section>
  )
}

function PlacedLine({
  segment,
  style,
  className,
  selected,
  children,
}: {
  segment: TranscriptSegment
  style: TypeStyle
  className: string
  selected?: boolean
  children: ReactNode
}): ReactElement {
  const origin = useRef<TranscriptSegment[] | null>(null)
  const selectSegment = useEditorStore((state) => state.selectSegment)

  function move(event: ReactPointerEvent<HTMLParagraphElement>): void {
    const frame = event.currentTarget.parentElement
    if (!frame) return
    const rect = frame.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    const x = Math.min(92, Math.max(8, ((event.clientX - rect.left) / rect.width) * 100))
    const y = Math.min(94, Math.max(6, ((event.clientY - rect.top) / rect.height) * 100))
    useEditorStore.getState().placeSegment(segment.id, x, y)
  }

  return (
    <p
      className={cn(
        'absolute z-30 w-max cursor-grab touch-none whitespace-pre-line active:cursor-grabbing',
        selected && 'outline outline-2 outline-offset-2 outline-primary/80',
        className,
      )}
      style={{ ...styleToCss(style), left: `${style.x}%`, top: `${style.y}%`, transform: 'translate(-50%, -50%)' }}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.stopPropagation()
        selectSegment(segment.id, false)
        origin.current = useEditorStore.getState().segments
        move(event)
        try {
          event.currentTarget.setPointerCapture(event.pointerId)
        } catch {
          // Drag continues from pointer move events while the button is held.
        }
      }}
      onPointerMove={(event) => {
        const holding = event.buttons === 1
        const captured = event.currentTarget.hasPointerCapture(event.pointerId)
        if (holding || captured) move(event)
      }}
      onPointerUp={() => {
        const before = origin.current
        origin.current = null
        if (before) useEditorStore.getState().commitSegments(before)
      }}
    >
      {children}
    </p>
  )
}

function BrandMark(): ReactElement | null {
  const brand = useBrandStore((state) => state.brand)
  if (!brand.autoEmbed) return null
  const src = brand.primaryLogo || brand.secondaryLogo
  const name = brand.name.trim()
  if (!src && !name) return null
  const position = brand.logoPosition
  const place =
    position === 'top-left' ? 'top-4 left-4'
    : position === 'top-center' ? 'top-4 left-1/2 -translate-x-1/2'
    : position === 'top-right' ? 'top-4 right-4'
    : position === 'bottom-left' ? 'bottom-4 left-4'
    : position === 'bottom-center' ? 'bottom-4 left-1/2 -translate-x-1/2'
    : 'bottom-4 right-4'
  const align =
    position.endsWith('left') ? 'items-start text-left'
    : position.endsWith('right') ? 'items-end text-right'
    : 'items-center text-center'
  const imageAlign =
    position.endsWith('left') ? 'mr-auto'
    : position.endsWith('right') ? 'ml-auto'
    : 'mx-auto'
  return (
    <div className={cn('pointer-events-none absolute z-20 flex max-w-[46%] flex-col', place, align)}>
      {src ? (
        <img src={src} alt="" className={cn('max-h-14 max-w-full object-contain drop-shadow-[0_6px_16px_rgba(0,0,0,0.35)]', imageAlign)} />
      ) : (
        <p className="text-lg font-semibold tracking-tight drop-shadow-[0_6px_16px_rgba(0,0,0,0.45)]" style={{ color: brand.primaryColor }}>
          {name}
        </p>
      )}
    </div>
  )
}

function backgroundClass(background: StudioBackground): string {
  if (background === 'plain') return 'saturate-50'
  if (background === 'night') return 'brightness-75'
  return ''
}
