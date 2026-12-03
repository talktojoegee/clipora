import { X } from 'lucide-react'
import { useEffect, useState, type ReactElement } from 'react'
import { RevealInFolderButton } from '@renderer/components/RevealInFolderButton'
import { downloadPlan, sharePlatforms, shareResult } from '@renderer/data/share-cut'
import { sequenceEnd } from '@renderer/data/timeline-edits'
import { formatClock } from '@renderer/lib/time'
import { cn } from '@renderer/lib/utils'
import { PlatformMark } from '@renderer/pages/mine/creator-controls'
import { saveStudioCut } from '@renderer/services/compose-export'
import { saveClipFile } from '@renderer/services/save-file'
import { useBrandStore } from '@renderer/stores/brand-store'
import { useEditorStore } from '@renderer/stores/editor-store'

const frames = [
  { id: '16:9', label: 'Horizontal' },
  { id: '9:16', label: 'Vertical' },
  { id: '1:1', label: 'Square' },
] as const

export function ShareModal({ onClose }: { onClose: () => void }): ReactElement {
  const aspect = useEditorStore((state) => state.aspect)
  const clips = useEditorStore((state) => state.clips)
  const mediaReady = useEditorStore((state) => state.mediaReady)
  const segments = useEditorStore((state) => state.segments)
  const captionsShown = useEditorStore((state) => state.captionsShown)
  const mutedSpeakers = useEditorStore((state) => state.mutedSpeakers)
  const audioShown = useEditorStore((state) => state.audioShown)
  const audioMuted = useEditorStore((state) => state.audioMuted)
  const videoMuted = useEditorStore((state) => state.videoMuted)
  const imageShown = useEditorStore((state) => state.imageShown)
  const musicShown = useEditorStore((state) => state.musicShown)
  const musicMuted = useEditorStore((state) => state.musicMuted)
  const brand = useBrandStore((state) => state.brand)
  const [destination, setDestination] = useState<(typeof sharePlatforms)[number]['id'] | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [savedPath, setSavedPath] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const ready = mediaReady ? clips : []
  const pictures = ready
    .filter((clip) => (clip.track === 'video' && clip.kind === 'video') || clip.track === 'image' || (clip.track === 'video' && clip.kind === 'image'))
    .sort((a, b) => a.timelineStartMs - b.timelineStartMs)
  const songs = ready.filter((clip) => clip.track === 'music').sort((a, b) => a.timelineStartMs - b.timelineStartMs)
  const lead = pictures[0] ?? null
  const preview = lead?.kind === 'image' ? lead.url : lead?.posterUrl
  const title = lead?.name.replace(/\.[a-z0-9]{2,5}$/i, '') || 'Untitled cut'
  const frame = frames.find((item) => item.id === aspect)?.label ?? aspect
  const plan = downloadPlan(ready)
  const captionCount = segments.filter((segment) => segment.kind === 'speech' && segment.text.trim()).length
  const textCount = segments.filter((segment) => segment.kind === 'heading' && segment.text.trim()).length

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function download(): Promise<void> {
    if (plan.kind === 'blocked') {
      setNote(plan.detail)
      return
    }
    setBusy(true)
    setSavedPath(null)
    setNote('Building the cut…')
    try {
      const saved =
        plan.clip.track === 'video' || plan.clip.kind === 'image'
          ? await saveStudioCut({
              picture: plan.clip,
              clips: ready,
              segments,
              aspect,
              brand,
              captionsShown,
              mutedSpeakers,
              audioShown,
              audioMuted,
              videoMuted,
              imageShown,
              musicShown,
              musicMuted,
            })
          : await saveClipFile(plan.clip)
      if (saved.status === 'canceled') {
        setNote('Download canceled.')
        return
      }
      setNote('Download saved.')
      setSavedPath(saved.location)
    } catch (cause) {
      setNote(cause instanceof Error ? cause.message : 'The file was not saved.')
      setSavedPath(null)
    } finally {
      setBusy(false)
    }
  }

  function share(): void {
    const platform = sharePlatforms.find((item) => item.id === destination)
    setSavedPath(null)
    setNote(platform ? shareResult(platform.name) : 'Choose an account first.')
  }

  return (
    <div
      className="no-drag fixed inset-0 z-50 grid place-items-center bg-black/65 p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
        className="flex max-h-[min(720px,calc(100vh-48px))] w-full max-w-[440px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#14141c] text-left shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
      >
        <header className="flex items-center justify-between border-b border-white/8 px-5 py-4">
          <h2 id="share-title" className="text-base font-semibold">Share</h2>
          <button type="button" className="grid size-8 place-items-center rounded-full text-[#c8c8d4] hover:bg-white/6" aria-label="Close" onClick={onClose}>
            <X className="size-4" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <div className="flex gap-3">
            <div className="grid h-24 w-16 shrink-0 place-items-center overflow-hidden rounded-lg bg-black">
              {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <span className="px-1 text-center text-[10px] text-[#8d8d9c]">No picture</span>}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{title}</p>
              <p className="mt-1 text-xs text-[#a3a3b5]">{formatClock(sequenceEnd(ready))} · {frame}</p>
              {captionCount + textCount > 0 || brand.autoEmbed ? (
                <p className="mt-2 text-xs leading-5 text-[#a3a3b5]">
                  {[
                    textCount > 0 ? `${textCount} text ${textCount === 1 ? 'line' : 'lines'}` : null,
                    captionCount > 0 ? `${captionCount} ${captionCount === 1 ? 'caption' : 'captions'}` : null,
                    brand.autoEmbed && (brand.primaryLogo || brand.secondaryLogo || brand.name.trim()) ? 'brand mark' : null,
                  ]
                    .filter(Boolean)
                    .join(', ')}{' '}
                  burn into Download.
                </p>
              ) : null}
            </div>
          </div>

          <h3 className="mt-5 text-xs font-medium tracking-wide text-[#8d8d9c]">ON THIS TIMELINE</h3>
          {pictures.length + songs.length === 0 ? (
            <p className="mt-2 text-sm text-[#b7b7c6]">Nothing is on the timeline yet.</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {[...pictures, ...songs].map((clip) => (
                <li key={clip.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="truncate">{clip.name}</span>
                  <span className="shrink-0 text-xs text-[#8d8d9c]">
                    {formatClock(clip.timelineStartMs)}–{formatClock(clip.timelineStartMs + clip.durationMs)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <h3 className="mt-5 text-xs font-medium tracking-wide text-[#8d8d9c]">CONNECTED ACCOUNTS</h3>
          <div className="mt-2 space-y-1" role="radiogroup" aria-label="Connected accounts">
            {sharePlatforms.map((platform) => {
              const selected = destination === platform.id
              return (
                <button
                  key={platform.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left',
                    selected ? 'border-primary/50 bg-primary/15 text-white' : 'border-white/10 text-[#d5dbea] hover:bg-white/5',
                  )}
                  onClick={() => setDestination(platform.id)}
                >
                  <PlatformMark id={platform.id} />
                  <span className="min-w-0 flex-1 text-sm">{platform.name}</span>
                  <span className="text-[11px] text-[#8d8d9c]">Not connected</span>
                </button>
              )
            })}
          </div>
          <p className="mt-4 text-xs leading-5 text-[#a3a3b5]">{plan.detail}</p>
        </div>
        <footer className="border-t border-white/8 px-5 py-4">
          {note || savedPath ? (
            <div className="mb-3 space-y-2">
              {note ? <p className="text-xs leading-5 text-[#d5dbea]">{note}</p> : null}
              {savedPath ? <RevealInFolderButton path={savedPath} /> : null}
            </div>
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className="h-10 rounded-xl border border-white/15 text-sm font-medium text-white enabled:hover:bg-white/6 disabled:opacity-50"
              disabled={busy}
              onClick={() => void download()}
            >
              Download
            </button>
            <button
              type="button"
              className="h-10 rounded-xl bg-primary text-sm font-medium text-white enabled:hover:bg-primary-secondary disabled:opacity-50"
              disabled={busy}
              onClick={share}
            >
              Share
            </button>
          </div>
        </footer>
      </section>
    </div>
  )
}
