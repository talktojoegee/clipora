import { ChevronsRight, Clipboard, Crosshair, Pause, Play, SkipBack, SkipForward } from 'lucide-react'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { clamp, formatClock } from '@renderer/lib/time'

interface PreviewBarProps {
  durationMs: number
  mediaUrl: string | null
  youtubeId: string | null
  onUseStart: (ms: number) => void
  onHide: () => void
  layout?: 'overlay' | 'inline'
}

function postToYouTube(frame: HTMLIFrameElement | null, func: string, args: unknown[] = []): void {
  frame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), 'https://www.youtube-nocookie.com')
}

export function PreviewBar({
  durationMs,
  mediaUrl,
  youtubeId,
  onUseStart,
  onHide,
  layout = 'overlay',
}: PreviewBarProps): ReactElement {
  const videoRef = useRef<HTMLVideoElement>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [position, setPosition] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [copied, setCopied] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setPosition(0)
    setPlaying(false)
    setReady(Boolean(mediaUrl) || !youtubeId)
  }, [mediaUrl, youtubeId])

  useEffect(() => {
    if (!youtubeId) return
    function onMessage(event: MessageEvent): void {
      if (event.origin !== 'https://www.youtube-nocookie.com' && event.origin !== 'https://www.youtube.com') return
      let payload: { event?: string; info?: number } | null = null
      try {
        payload = typeof event.data === 'string' ? JSON.parse(event.data) as { event?: string; info?: number } : event.data as { event?: string; info?: number }
      } catch {
        return
      }
      if (!payload || typeof payload !== 'object') return
      if (payload.event === 'onReady') setReady(true)
      if (payload.event === 'infoDelivery' && typeof payload.info === 'number') {
        setPosition(Math.round(payload.info * 1000))
      }
      if (payload.event === 'onStateChange') {
        if (payload.info === 1) setPlaying(true)
        if (payload.info === 2 || payload.info === 0) setPlaying(false)
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [youtubeId])

  useEffect(() => {
    if (!playing || mediaUrl || !youtubeId) return
    const timer = window.setInterval(() => {
      postToYouTube(frameRef.current, 'getCurrentTime')
      setPosition((current) => {
        const next = Math.min(durationMs, current + 250)
        if (next >= durationMs) {
          setPlaying(false)
          return durationMs
        }
        return next
      })
    }, 250)
    return () => window.clearInterval(timer)
  }, [playing, mediaUrl, youtubeId, durationMs])

  function seek(ms: number): void {
    const next = clamp(ms, 0, durationMs)
    setPosition(next)
    if (mediaUrl && videoRef.current) videoRef.current.currentTime = next / 1000
    if (!mediaUrl && youtubeId) postToYouTube(frameRef.current, 'seekTo', [next / 1000, true])
  }

  async function toggle(): Promise<void> {
    if (mediaUrl && videoRef.current) {
      try {
        if (videoRef.current.paused) {
          await videoRef.current.play()
          setPlaying(true)
        } else {
          videoRef.current.pause()
          setPlaying(false)
        }
      } catch {
        setPlaying(false)
      }
      return
    }
    if (!youtubeId) return
    if (playing) {
      postToYouTube(frameRef.current, 'pauseVideo')
      setPlaying(false)
      return
    }
    postToYouTube(frameRef.current, 'seekTo', [position / 1000, true])
    postToYouTube(frameRef.current, 'playVideo')
    setPlaying(true)
  }

  async function copyTime(): Promise<void> {
    const stamp = formatClock(position)
    try {
      await navigator.clipboard.writeText(stamp)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
    } catch {
      setCopied(false)
    }
  }

  const shell = layout === 'inline'
    ? 'overflow-hidden rounded-xl border border-white/10 bg-black'
    : 'absolute bottom-4 left-1/2 z-20 w-[min(440px,92%)] -translate-x-1/2 rounded-2xl border border-white/10 bg-[#171d2e]/95 px-4 py-3 shadow-2xl backdrop-blur'

  const origin = typeof window !== 'undefined' ? encodeURIComponent(window.location.origin) : ''
  const embed = youtubeId
    ? `https://www.youtube-nocookie.com/embed/${youtubeId}?enablejsapi=1&rel=0&modestbranding=1&playsinline=1&origin=${origin}`
    : null

  return (
    <div className={shell}>
      {layout === 'inline' ? (
        mediaUrl ? (
          <video
            ref={videoRef}
            src={mediaUrl}
            className="aspect-video w-full bg-black object-contain"
            playsInline
            preload="metadata"
            controls={false}
            onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime * 1000)}
            onEnded={() => setPlaying(false)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
          />
        ) : embed ? (
          <iframe
            ref={frameRef}
            key={youtubeId ?? 'yt'}
            title="Video preview"
            className="aspect-video w-full bg-black"
            src={embed}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            onLoad={() => {
              setReady(true)
              frameRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*')
            }}
          />
        ) : null
      ) : mediaUrl ? (
        <video
          ref={videoRef}
          src={mediaUrl}
          preload="auto"
          className="pointer-events-none absolute h-px w-px opacity-0"
          onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime * 1000)}
          onEnded={() => setPlaying(false)}
        />
      ) : youtubeId ? (
        <iframe
          ref={frameRef}
          title="YouTube preview"
          className="pointer-events-none absolute h-px w-px opacity-0"
          src={embed ?? undefined}
          allow="autoplay; encrypted-media"
          onLoad={() => {
            setReady(true)
            frameRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*')
          }}
        />
      ) : null}

      <div className={layout === 'inline' ? 'border-t border-white/10 bg-[#171d2e] px-4 py-3' : undefined}>
        <div className="flex items-center justify-center gap-2">
          <button type="button" aria-label="Back 10 seconds" className="grid size-8 place-items-center text-white" onClick={() => seek(position - 10_000)}>
            <SkipBack className="size-4" />
          </button>
          <button
            type="button"
            aria-label={playing ? 'Pause' : 'Play'}
            className="grid size-8 place-items-center text-white disabled:opacity-40"
            disabled={!mediaUrl && !ready}
            onClick={() => void toggle()}
          >
            {playing ? <Pause className="size-4" /> : <Play className="size-4 fill-white" />}
          </button>
          <button type="button" aria-label="Forward 10 seconds" className="grid size-8 place-items-center text-white" onClick={() => seek(position + 10_000)}>
            <SkipForward className="size-4" />
          </button>
          <button type="button" aria-label="Set scan start to this time" className="grid size-8 place-items-center text-[#c5ccda]" onClick={() => onUseStart(position)}>
            <Crosshair className="size-4" />
          </button>
          <button type="button" aria-label={copied ? 'Copied' : 'Copy current time'} className="grid size-8 place-items-center text-[#c5ccda]" onClick={() => void copyTime()}>
            <Clipboard className="size-4" />
          </button>
          <button type="button" aria-label="Hide preview" className="grid size-8 place-items-center text-[#c5ccda]" onClick={onHide}>
            <ChevronsRight className="size-4" />
          </button>
        </div>
        <div className="mt-1 flex items-center gap-3 text-[11px] text-[#c5ccda] tabular-nums">
          <span className="w-10">{formatClock(position)}</span>
          <input
            aria-label="Preview position"
            type="range"
            min={0}
            max={durationMs}
            value={Math.min(position, durationMs)}
            className="h-1 flex-1 accent-primary"
            onChange={(event) => seek(Number(event.target.value))}
          />
          <span className="w-10 text-right">{formatClock(durationMs)}</span>
        </div>
        {layout === 'inline' && youtubeId && !mediaUrl ? (
          <p className="mt-2 text-center text-[11px] text-[#8b93a7]">Play the video here before you start the cut. Use the bar to set a scan start.</p>
        ) : null}
      </div>
    </div>
  )
}
