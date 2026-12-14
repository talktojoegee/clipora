import { ChevronDown, Clapperboard, FileText, FolderDown, Loader2, Pause, Play, Quote, Send, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { RevealInFolderButton } from '@renderer/components/RevealInFolderButton'
import { formatClock, formatStamp } from '@renderer/lib/time'
import type { LocalCutBatch } from '@renderer/services/cut-library'
import { clipMediaUrl, type CutJob } from '@renderer/services/cuts-api'
import { unwrap } from '@renderer/services/desktop'
import { batchFolderPath } from '@renderer/services/reveal-in-folder'
import type { Nugget } from '@renderer/stores/mine-store'

const views = ['Clips', 'Quotes', 'Summary', 'Transcript', 'Audio'] as const

export type MineResultView = (typeof views)[number]

function BatchKeptNote({ batch }: { batch: LocalCutBatch }): ReactElement {
  const path = batchFolderPath(batch)
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <p className="text-xs text-[#8b93a7]">
        Quotes, summary, transcript
        {batch.clips.some((clip) => clip.audioPath) ? ', audio' : ''}, and clip files stay with this batch.
      </p>
      {path ? <RevealInFolderButton path={path} compact className="w-fit" /> : null}
    </div>
  )
}

export function rankedNuggets(job: CutJob, localBatch?: LocalCutBatch | null): Nugget[] {
  return job.clips
    .map((clip, index) => {
      const local = localBatch?.clips.find((item) => item.id === clip.id)
      return {
        id: clip.id,
        index: index + 1,
        startMs: clip.startMs,
        endMs: clip.endMs,
        title: clip.title,
        playable: clip.playable || Boolean(local?.videoPath),
        score: clip.score,
        quote: clip.quote,
        summary: clip.summary,
        transcript: clip.transcript,
        mediaPath: clip.playable ? clipMediaUrl(job.id, clip.id) : null,
        localVideoPath: local?.videoPath ?? null,
        localAudioPath: local?.audioPath ?? null,
        jobId: job.id,
      } satisfies Nugget & { localVideoPath: string | null; localAudioPath: string | null }
    })
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
}

export function MineResults({
  view,
  onView,
  nuggets,
  sourceName,
  mediaUrl,
  onOpen,
  onPost,
  onQuote,
  onDeleteClip,
  emptyNote,
  localBatch,
  onSaveBatch,
  onExportPdf,
  saving,
  exporting,
  deletingId,
  openingKey,
}: {
  view: MineResultView
  onView: (view: MineResultView) => void
  nuggets: Nugget[]
  sourceName: string
  mediaUrl: string | null
  onOpen?: (nugget: Nugget) => void
  onPost?: (nugget: Nugget) => void
  onQuote?: (nugget: Nugget, source?: 'quote' | 'summary') => void
  onDeleteClip?: (nugget: Nugget) => void
  emptyNote?: string
  localBatch?: LocalCutBatch | null
  onSaveBatch?: () => void
  onExportPdf?: () => void
  saving?: boolean
  exporting?: boolean
  deletingId?: string | null
  openingKey?: string | null
}): ReactElement {
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Batch details">
          {views.map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={view === item}
              className={view === item ? 'rounded-full bg-white/10 px-3 py-1.5 text-sm' : 'rounded-full px-3 py-1.5 text-sm text-[#8b93a7]'}
              onClick={() => onView(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {onSaveBatch ? (
            <button
              type="button"
              disabled={saving}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-primary/50 bg-primary/15 px-3 text-xs font-medium text-white disabled:opacity-50"
              onClick={onSaveBatch}
            >
              <FolderDown className="size-3.5" />
              {saving ? 'Saving…' : localBatch ? 'Refresh on this Mac' : 'Save to this Mac'}
            </button>
          ) : null}
          {onExportPdf ? (
            <button
              type="button"
              disabled={exporting}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-white/10 px-3 text-xs text-[#d5dbea] hover:bg-white/6 disabled:opacity-50"
              onClick={onExportPdf}
            >
              <FileText className="size-3.5" />
              {exporting ? 'Exporting…' : 'Export transcript PDF'}
            </button>
          ) : null}
        </div>
      </div>
      {localBatch ? (
        <BatchKeptNote batch={localBatch} />
      ) : null}
      {nuggets.length === 0 ? (
        <p className="grid min-h-40 place-items-center px-6 text-center text-sm text-[#8b93a7]">{emptyNote ?? 'No cuts yet.'}</p>
      ) : view === 'Clips' ? (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {nuggets.map((nugget) => (
            <li key={nugget.id}>
              <ClipCard
                nugget={nugget}
                sourceName={sourceName}
                mediaUrl={playbackUrl(nugget, mediaUrl, localBatch)}
                onOpen={onOpen ? () => onOpen(nugget) : undefined}
                onPost={onPost ? () => onPost(nugget) : undefined}
                onQuote={onQuote ? () => onQuote(nugget, 'quote') : undefined}
                onDelete={onDeleteClip ? () => onDeleteClip(nugget) : undefined}
                deleting={deletingId === nugget.id}
                openingStudio={openingKey === `${nugget.id}:studio`}
                openingQuote={openingKey === `${nugget.id}:quotes`}
                openingAny={Boolean(openingKey)}
              />
            </li>
          ))}
        </ul>
      ) : view === 'Audio' ? (
        <AudioList nuggets={nuggets} mediaUrl={mediaUrl} localBatch={localBatch} />
      ) : (
        <WordsNote view={view} nuggets={nuggets} onQuote={onQuote} onDelete={onDeleteClip} deletingId={deletingId} openingKey={openingKey} />
      )}
    </div>
  )
}

export function CutBatchAccordion({
  jobs,
  expandedId,
  onExpand,
  resultView,
  onView,
  mediaUrl,
  onOpen,
  onPost,
  onQuote,
  onDeleteClip,
  onSaveBatch,
  onExportPdf,
  onRemove,
  localBatches,
  savingId,
  exportingId,
  deletingId,
  openingKey,
}: {
  jobs: CutJob[]
  expandedId: string | null
  onExpand: (id: string | null) => void
  resultView: MineResultView
  onView: (view: MineResultView) => void
  mediaUrl: string | null
  onOpen?: (nugget: Nugget) => void
  onPost?: (nugget: Nugget) => void
  onQuote?: (nugget: Nugget, source?: 'quote' | 'summary') => void
  onDeleteClip?: (nugget: Nugget) => void
  onSaveBatch?: (job: CutJob) => void
  onExportPdf: (job: CutJob) => void
  onRemove: (job: CutJob) => void
  localBatches: Record<string, LocalCutBatch>
  savingId: string | null
  exportingId: string | null
  deletingId?: string | null
  openingKey?: string | null
}): ReactElement {
  if (jobs.length === 0) {
    return <p className="grid min-h-40 place-items-center text-sm text-[#8b93a7]">No cuts yet.</p>
  }
  return (
    <ul className="grid gap-3">
      {jobs.map((job) => {
        const open = expandedId === job.id
        const local = localBatches[job.id] ?? null
        const revealPath = local ? batchFolderPath(local) : null
        return (
          <li key={job.id} className="overflow-hidden rounded-2xl border border-white/8 bg-[#121826]">
            <div className="flex items-stretch gap-2">
              <button
                type="button"
                aria-expanded={open}
                className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left hover:bg-white/[0.03]"
                onClick={() => onExpand(open ? null : job.id)}
              >
                <ChevronDown className={`size-4 shrink-0 text-primary transition duration-200 ${open ? 'rotate-0' : '-rotate-90'}`} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-white">{job.sourceName}</span>
                  <span className="mt-1 block text-xs text-[#8b93a7]">
                    Batch · {job.status}
                    {job.clips.length > 0 ? ` · ${job.clips.length} cuts` : ''}
                    {local ? ' · on this Mac' : ''}
                    {job.stepMessage ? ` · ${job.stepMessage}` : ''}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-[#c5ccda]">{job.progress}%</span>
              </button>
              <div className="flex shrink-0 items-center gap-1 pr-2">
                {revealPath ? <RevealInFolderButton path={revealPath} compact className="w-fit" /> : null}
                <button type="button" className="px-3 text-xs text-[#c5ccda] hover:text-white" onClick={() => onRemove(job)}>
                  Remove
                </button>
              </div>
            </div>
            {open ? (
              <div className="border-t border-white/8 px-4 py-4">
                <MineResults
                  view={resultView}
                  onView={onView}
                  nuggets={rankedNuggets(job, local)}
                  sourceName={job.sourceName}
                  mediaUrl={mediaUrl}
                  onOpen={onOpen}
                  onPost={onPost}
                  onQuote={onQuote}
                  onDeleteClip={onDeleteClip}
                  emptyNote={job.failureReason || (job.status === 'completed' ? 'No cuts in this batch.' : `${job.stepMessage} ${job.progress}%`)}
                  localBatch={local}
                  onSaveBatch={job.status === 'completed' && onSaveBatch ? () => onSaveBatch(job) : undefined}
                  onExportPdf={job.status === 'completed' ? () => onExportPdf(job) : undefined}
                  saving={savingId === job.id}
                  exporting={exportingId === job.id}
                  deletingId={deletingId}
                  openingKey={openingKey}
                />
              </div>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}

function playbackUrl(nugget: Nugget, mediaUrl: string | null, localBatch?: LocalCutBatch | null): string | null {
  const local = localBatch?.clips.find((item) => item.id === nugget.id)
  if (nugget.mediaPath) return nugget.mediaPath
  if (nugget.playable && mediaUrl) return mediaUrl
  return local ? null : null
}

function ClipCard({
  nugget,
  sourceName,
  mediaUrl,
  onOpen,
  onPost,
  onQuote,
  onDelete,
  deleting,
  openingStudio,
  openingQuote,
  openingAny,
}: {
  nugget: Nugget
  sourceName: string
  mediaUrl: string | null
  onOpen?: () => void
  onPost?: () => void
  onQuote?: () => void
  onDelete?: () => void
  deleting?: boolean
  openingStudio?: boolean
  openingQuote?: boolean
  openingAny?: boolean
}): ReactElement {
  const [localUrl, setLocalUrl] = useState<string | null>(null)
  const localPath = (nugget as Nugget & { localVideoPath?: string | null }).localVideoPath

  useEffect(() => {
    let alive = true
    if (!localPath || !window.clipora || mediaUrl) {
      setLocalUrl(null)
      return
    }
    void window.clipora.media.prepare({ paths: [localPath] })
      .then((result) => unwrap(result))
      .then((prepared) => {
        if (alive && prepared[0]) setLocalUrl(prepared[0].url)
      })
      .catch(() => {
        if (alive) setLocalUrl(null)
      })
    return () => {
      alive = false
    }
  }, [localPath, mediaUrl])

  const url = mediaUrl || localUrl
  const whole = Boolean(nugget.mediaPath || localUrl)

  return (
    <article className="flex h-full flex-col rounded-2xl border border-white/8 bg-[#0c1220] p-3">
      {url ? (
        <ClipFilm
          url={url}
          startMs={whole ? 0 : nugget.startMs}
          endMs={whole ? Math.max(1000, nugget.endMs - nugget.startMs) : nugget.endMs}
        />
      ) : (
        <div className="grid aspect-video place-items-center rounded-xl bg-[#101624] text-center text-xs leading-5 text-[#8b93a7]">
          Picture needs the finished cut
          <span className="mt-1 block">{formatClock(nugget.endMs - nugget.startMs)}</span>
        </div>
      )}
      <h3 className="mt-3 text-sm font-semibold leading-5">{nugget.title}</h3>
      <p className="mt-2 text-[10px] font-semibold tracking-[0.14em] text-primary">VIRAL SCORE</p>
      <p className="text-sm text-[#9aa3b8]">{nugget.score == null ? 'Not scored' : nugget.score}</p>
      <p className="mt-2 text-xs text-[#c5ccda]">
        <span className="text-[#8b93a7]">Start </span>
        {formatStamp(nugget.startMs)}
        <span className="text-[#8b93a7]"> – End </span>
        {formatStamp(nugget.endMs)}
      </p>
      <p className="mt-2 flex-1 text-xs leading-5 text-[#9aa3b8]">
        {nugget.summary || `${formatClock(nugget.endMs - nugget.startMs)} cut from ${sourceName}, running ${formatStamp(nugget.startMs)} to ${formatStamp(nugget.endMs)}.`}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {onOpen ? (
          <button
            type="button"
            disabled={openingAny}
            className="inline-flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 px-2 text-xs hover:border-primary/50 disabled:opacity-60"
            onClick={onOpen}
          >
            {openingStudio ? <Loader2 className="size-3.5 animate-spin text-primary" /> : <Clapperboard className="size-3.5" />}
            {openingStudio ? 'Opening…' : 'Studio'}
          </button>
        ) : null}
        {onPost ? (
          <button
            type="button"
            title="Schedule this cut. Clipora does not publish yet."
            aria-label="Post to schedule"
            disabled={openingAny}
            className="inline-flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg border border-primary/45 bg-primary/15 px-2 text-xs font-medium text-white hover:bg-primary/25 disabled:opacity-60"
            onClick={onPost}
          >
            <Send className="size-3.5" />
            Post
          </button>
        ) : null}
        {onQuote ? (
          <button
            type="button"
            title="Generate quote graphic"
            aria-label={openingQuote ? 'Opening Quotes' : 'Generate quote graphic'}
            disabled={openingAny}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 text-[#d5dbea] hover:border-primary/50 hover:text-white disabled:opacity-60"
            onClick={onQuote}
          >
            {openingQuote ? <Loader2 className="size-3.5 animate-spin text-primary" /> : <Quote className="size-3.5" />}
          </button>
        ) : null}
        {onDelete ? (
          <button
            type="button"
            title="Delete clip"
            aria-label="Delete clip"
            disabled={deleting || openingAny}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#ff8f75]/30 text-[#ffc2b3] hover:border-[#ff8f75]/60 hover:bg-[#ff8f75]/10 disabled:opacity-50"
            onClick={onDelete}
          >
            <Trash2 className="size-3.5" />
          </button>
        ) : null}
      </div>
    </article>
  )
}

export function ClipFilm({ url, startMs, endMs }: { url: string; startMs: number; endMs: number }): ReactElement {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = ref.current
    if (!video) return
    const place = (): void => {
      if (Math.abs(video.currentTime * 1000 - startMs) > 400) video.currentTime = startMs / 1000
    }
    const guard = (): void => {
      if (video.currentTime * 1000 >= endMs) {
        video.pause()
        video.currentTime = startMs / 1000
      }
    }
    video.addEventListener('loadedmetadata', place)
    video.addEventListener('timeupdate', guard)
    return () => {
      video.removeEventListener('loadedmetadata', place)
      video.removeEventListener('timeupdate', guard)
    }
  }, [endMs, startMs, url])

  return (
    <video
      ref={ref}
      src={url}
      className="aspect-video w-full rounded-xl bg-black object-cover"
      controls
      playsInline
      preload="metadata"
      aria-label={`Clip from ${formatStamp(startMs)} to ${formatStamp(endMs)}`}
    />
  )
}

function AudioList({
  nuggets,
  mediaUrl,
  localBatch,
}: {
  nuggets: Nugget[]
  mediaUrl: string | null
  localBatch?: LocalCutBatch | null
}): ReactElement {
  const playable = nuggets.some((nugget) => {
    const local = localBatch?.clips.find((item) => item.id === nugget.id)
    return local?.audioPath || local?.videoPath || nugget.mediaPath || (nugget.playable && mediaUrl)
  })
  return (
    <div className="grid gap-3">
      <p className="text-sm leading-6 text-[#9aa3b8]">
        {playable
          ? 'Each row plays that finished cut. Saved batches prefer the audio file kept on this Mac.'
          : 'Audio plays when the cut has finished. Save the batch to this Mac to keep a dedicated audio file.'}
      </p>
      <ul className="grid gap-2">
        {nuggets.map((nugget) => {
          const local = localBatch?.clips.find((item) => item.id === nugget.id)
          return (
            <AudioRow
              key={nugget.id}
              nugget={nugget}
              mediaUrl={nugget.mediaPath ?? (nugget.playable ? mediaUrl : null)}
              localAudioPath={local?.audioPath ?? null}
              localVideoPath={local?.videoPath ?? null}
              whole={Boolean(nugget.mediaPath || local?.videoPath || local?.audioPath)}
            />
          )
        })}
      </ul>
    </div>
  )
}

function AudioRow({
  nugget,
  mediaUrl,
  localAudioPath,
  localVideoPath,
  whole,
}: {
  nugget: Nugget
  mediaUrl: string | null
  localAudioPath: string | null
  localVideoPath: string | null
  whole: boolean
}): ReactElement {
  const mediaRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [note, setNote] = useState('')
  const [source, setSource] = useState<string | null>(mediaUrl)

  useEffect(() => {
    let alive = true
    const path = localAudioPath || localVideoPath
    if (!path || !window.clipora) {
      setSource(mediaUrl)
      return
    }
    void window.clipora.media.prepare({ paths: [path] })
      .then((result) => unwrap(result))
      .then((prepared) => {
        if (!alive) return
        setSource(prepared[0]?.url ?? mediaUrl)
      })
      .catch(() => {
        if (alive) {
          setSource(mediaUrl)
          setNote(mediaUrl ? '' : 'This audio file could not be opened.')
        }
      })
    return () => {
      alive = false
    }
  }, [localAudioPath, localVideoPath, mediaUrl])

  useEffect(() => {
    const media = mediaRef.current
    if (!media) return
    const guard = (): void => {
      const end = whole ? Number.POSITIVE_INFINITY : nugget.endMs
      if (media.currentTime * 1000 < end) return
      media.pause()
      media.currentTime = whole ? 0 : nugget.startMs / 1000
      setPlaying(false)
    }
    const onPause = (): void => setPlaying(false)
    const onPlay = (): void => setPlaying(true)
    const onError = (): void => {
      setPlaying(false)
      setNote('This audio could not be played.')
    }
    media.addEventListener('timeupdate', guard)
    media.addEventListener('pause', onPause)
    media.addEventListener('play', onPlay)
    media.addEventListener('error', onError)
    return () => {
      media.removeEventListener('timeupdate', guard)
      media.removeEventListener('pause', onPause)
      media.removeEventListener('play', onPlay)
      media.removeEventListener('error', onError)
    }
  }, [nugget.endMs, nugget.startMs, whole, source])

  async function toggle(): Promise<void> {
    const media = mediaRef.current
    if (!media || !source) {
      setNote('Audio is not ready for this cut yet.')
      return
    }
    setNote('')
    if (!media.paused) {
      media.pause()
      setPlaying(false)
      return
    }
    const at = media.currentTime * 1000
    const start = whole ? 0 : nugget.startMs
    const end = whole ? Number.POSITIVE_INFINITY : nugget.endMs
    if (at < start || at >= end - 200) media.currentTime = start / 1000
    try {
      media.muted = false
      media.volume = 1
      await media.play()
      setPlaying(true)
    } catch {
      setPlaying(false)
      setNote('Playback was blocked. Use the player below, or click play again.')
    }
  }

  return (
    <li className="rounded-xl border border-white/8 bg-[#0c1220] px-3 py-3">
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-white disabled:opacity-40"
          aria-label={playing ? `Pause ${nugget.title}` : `Play ${nugget.title}`}
          disabled={!source}
          onClick={() => void toggle()}
        >
          {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
        </button>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm">{nugget.title}</span>
          <span className="text-xs text-[#8b93a7]">
            {formatStamp(nugget.startMs)} – {formatStamp(nugget.endMs)}
            {localAudioPath ? ' · audio on this Mac' : localVideoPath ? ' · clip on this Mac' : ''}
          </span>
        </span>
        <span className="text-xs text-[#c5ccda]">{formatClock(nugget.endMs - nugget.startMs)}</span>
      </div>
      {source ? <audio ref={mediaRef} controls src={source} className="mt-3 h-9 w-full" preload="metadata" /> : null}
      {note ? <p className="mt-2 text-xs text-[#ffc2b3]">{note}</p> : null}
    </li>
  )
}

function WordsNote({
  view,
  nuggets,
  onQuote,
  onDelete,
  deletingId,
  openingKey,
}: {
  view: 'Quotes' | 'Summary' | 'Transcript'
  nuggets: Nugget[]
  onQuote?: (nugget: Nugget, source?: 'quote' | 'summary') => void
  onDelete?: (nugget: Nugget) => void
  deletingId?: string | null
  openingKey?: string | null
}): ReactElement {
  const text = (nugget: Nugget): string => (view === 'Quotes' ? nugget.quote : view === 'Summary' ? nugget.summary : nugget.transcript) ?? ''
  const written = nuggets.filter((nugget) => text(nugget).trim())
  if (written.length === 0) {
    return (
      <div className="grid min-h-40 place-items-center px-6 text-center">
        <p className="max-w-md text-sm leading-6 text-[#9aa3b8]">
          {view} appears when the cut finishes. {nuggets.length === 0 ? 'No cuts yet.' : `${nuggets.length} cuts are waiting on their words.`}
        </p>
      </div>
    )
  }
  return (
    <ul className="grid gap-3">
      {written.map((nugget) => (
        <li key={nugget.id} className="rounded-xl border border-white/8 bg-[#0c1220] px-4 py-3">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium">{nugget.title}</p>
            <div className="flex shrink-0 gap-1">
              {onQuote && view !== 'Transcript' ? (
                <button
                  type="button"
                  title="Generate quote graphic"
                  aria-label={openingKey === `${nugget.id}:quotes` ? 'Opening Quotes' : 'Generate quote graphic'}
                  disabled={Boolean(openingKey)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-[#d5dbea] hover:border-primary/50 hover:text-white disabled:opacity-60"
                  onClick={() => onQuote(nugget, view === 'Summary' ? 'summary' : 'quote')}
                >
                  {openingKey === `${nugget.id}:quotes` ? <Loader2 className="size-3.5 animate-spin text-primary" /> : <Quote className="size-3.5" />}
                </button>
              ) : null}
              {onDelete ? (
                <button
                  type="button"
                  title="Delete clip"
                  aria-label="Delete clip"
                  disabled={deletingId === nugget.id}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#ff8f75]/30 text-[#ffc2b3] hover:border-[#ff8f75]/60 disabled:opacity-50"
                  onClick={() => onDelete(nugget)}
                >
                  <Trash2 className="size-3.5" />
                </button>
              ) : null}
            </div>
          </div>
          <p className="mt-2 text-sm leading-6 text-[#c5ccda]">{text(nugget)}</p>
        </li>
      ))}
    </ul>
  )
}
