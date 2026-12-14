import { Check, Loader2, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactElement } from 'react'
import { flushSync } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { RevealInFolderButton } from '@renderer/components/RevealInFolderButton'
import { Switch } from '@renderer/pages/mine/creator-controls'
import { SelectMenu } from '@renderer/components/SelectMenu'
import { youtubeVideoId } from '@renderer/data/thumbnail-design'
import { appPath } from '@renderer/lib/app-paths'
import { isWebSurface } from '@renderer/lib/platform'
import { formatStamp, parseStamp } from '@renderer/lib/time'
import { CutBatchAccordion, rankedNuggets, type MineResultView } from '@renderer/pages/mine/MineResults'
import { PreviewBar } from '@renderer/pages/mine/PreviewBar'
import { AccountError } from '@renderer/services/account-api'
import { ensureLocalClip, listLocalBatches, persistCutBatch, prepareLocalClip, removeLocalClip, type LocalCutBatch } from '@renderer/services/cut-library'
import { listCuts, readCut, removeClip, removeCut, startCut, startCutFile, type CutJob } from '@renderer/services/cuts-api'
import { desktopNotify } from '@renderer/services/desktop-notify'
import { durationFromElement, chooseLocalVideos } from '@renderer/services/import-videos'
import { inspectVideoLink } from '@renderer/services/link-inspect'
import { batchFolderPath } from '@renderer/services/reveal-in-folder'
import { exportTranscriptPdf } from '@renderer/services/transcript-pdf'
import { useAccountStore } from '@renderer/stores/account-store'
import { useBrandStore } from '@renderer/stores/brand-store'
import { useEditorStore } from '@renderer/stores/editor-store'
import {
  categories,
  creditLabel,
  durationChoices,
  durationLabel,
  useMineStore,
  type MineSource,
  type Nugget,
} from '@renderer/stores/mine-store'

const web = isWebSurface()

function rememberNuggets(job: CutJob, local?: LocalCutBatch | null): void {
  useMineStore.setState({ nuggets: rankedNuggets(job, local) })
}

function scannedLabel(ms: number): string {
  const total = Math.round(ms / 60_000)
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`
}

export function MineWorkspace(): ReactElement {
  const navigate = useNavigate()
  const urlRef = useRef<HTMLInputElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const uploadBlobRef = useRef<File | null>(null)
  const source = useMineStore((state) => state.source)
  const sourceMode = useMineStore((state) => state.sourceMode)
  const category = useMineStore((state) => state.category)
  const clipCount = useMineStore((state) => state.clipCount)
  const minSec = useMineStore((state) => state.minSec)
  const maxSec = useMineStore((state) => state.maxSec)
  const linkDraft = useMineStore((state) => state.linkDraft)
  const inspection = useMineStore((state) => state.inspection)
  const notice = useMineStore((state) => state.notice)
  const setClipCount = useMineStore((state) => state.setClipCount)
  const setMinSec = useMineStore((state) => state.setMinSec)
  const setMaxSec = useMineStore((state) => state.setMaxSec)
  const setCategory = useMineStore((state) => state.setCategory)
  const setSourceMode = useMineStore((state) => state.setSourceMode)
  const setLinkDraft = useMineStore((state) => state.setLinkDraft)
  const setInspection = useMineStore((state) => state.setInspection)
  const rangeStartMs = useMineStore((state) => state.rangeStartMs)
  const rangeEndMs = useMineStore((state) => state.rangeEndMs)
  const skipIntro = useMineStore((state) => state.skipIntro)
  const captionsEnabled = useMineStore((state) => state.captionsEnabled)
  const setRangeStart = useMineStore((state) => state.setRangeStart)
  const setRangeEnd = useMineStore((state) => state.setRangeEnd)
  const setSkipIntro = useMineStore((state) => state.setSkipIntro)
  const setCaptionsEnabled = useMineStore((state) => state.setCaptionsEnabled)
  const setStoreNotice = useMineStore((state) => state.setNotice)
  const rememberSource = useMineStore((state) => state.rememberSource)
  const clearSource = useMineStore((state) => state.clearSource)
  const token = useAccountStore((state) => state.token)
  const profile = useAccountStore((state) => state.profile)
  const [jobs, setJobs] = useState<CutJob[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [uploadPercent, setUploadPercent] = useState<number | null>(null)
  const [uploadPhase, setUploadPhase] = useState<'preparing' | 'uploading' | 'starting' | null>(null)
  const [scanning, setScanning] = useState(false)
  const [playerOpen, setPlayerOpen] = useState(true)
  const [tab, setTab] = useState<'active' | 'history'>('active')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [resultView, setResultView] = useState<MineResultView>('Clips')
  const [localBatches, setLocalBatches] = useState<Record<string, LocalCutBatch>>({})
  const [savingId, setSavingId] = useState<string | null>(null)
  const [exportingId, setExportingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [openingKey, setOpeningKey] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Nugget | null>(null)
  const [revealPath, setRevealPath] = useState<string | null>(null)
  const completedNotifyRef = useRef(new Set<string>())
  const startingRef = useRef(false)
  const brand = useBrandStore((state) => state.brand)
  const cutInFlight = busy || startingRef.current

  function setNotice(message: string | null, path: string | null = null): void {
    setStoreNotice(message)
    setRevealPath(path)
  }
  const activeJob = jobs.find((job) => job.id === activeId) ?? null
  const previewId = sourceMode === 'url' ? youtubeVideoId(linkDraft) : null
  const visibleJobs = tab === 'active'
    ? jobs.filter((job) => job.status === 'queued' || job.status === 'processing' || job.id === activeId)
    : jobs

  useEffect(() => {
    if (maxSec < minSec) setMaxSec(minSec)
  }, [maxSec, minSec, setMaxSec])
  const durationMs = sourceMode === 'file' ? source?.durationMs ?? null : inspection?.durationMs ?? null
  const cost = (sourceMode === 'url' && linkDraft.trim()) || (sourceMode === 'file' && source) ? 1 : 0

  useEffect(() => {
    const map: Record<string, LocalCutBatch> = {}
    for (const batch of listLocalBatches()) map[batch.id] = batch
    setLocalBatches(map)
  }, [])

  useEffect(() => {
    if (!token) return
    let gone = false
    void listCuts()
      .then((next) => {
        if (gone) return
        setJobs(next)
        setActiveId((current) => current ?? next[0]?.id ?? null)
      })
      .catch(() => undefined)
    return () => {
      gone = true
    }
  }, [token])

  useEffect(() => {
    if (!previewId) return
    const url = linkDraft.trim()
    if (useMineStore.getState().inspection?.id === previewId) return
    const timer = window.setTimeout(() => {
      setScanning(true)
      void inspectVideoLink(url)
        .then((data) => {
          if (useMineStore.getState().linkDraft.trim() !== url) return
          setInspection(data)
          setPlayerOpen(true)
        })
        .catch(() => undefined)
        .finally(() => setScanning(false))
    }, 400)
    return () => window.clearTimeout(timer)
  }, [linkDraft, previewId, setInspection])

  useEffect(() => {
    if (!token || !activeJob || (activeJob.status !== 'queued' && activeJob.status !== 'processing')) return
    const jobId = activeJob.id
    const timer = window.setInterval(() => {
      void readCut(jobId)
        .then(async (job) => {
          setJobs((current) => current.map((item) => (item.id === job.id ? job : item)))
          if (job.status !== 'completed') return
          if (!completedNotifyRef.current.has(job.id)) {
            completedNotifyRef.current.add(job.id)
            void desktopNotify('Ready to cut', 'Clips are ready. Start cutting from Home.')
          }
          setLocalBatches((current) => {
            rememberNuggets(job, current[job.id])
            return current
          })
          if (!web && window.clipora?.media.saveRemote) {
            setLocalBatches((current) => {
              if (current[job.id]) return current
              void persistCutBatch(job)
                .then((batch) => {
                  setLocalBatches((latest) => ({ ...latest, [job.id]: batch }))
                  setNotice('Batch saved on this Mac.', batchFolderPath(batch))
                })
                .catch(() => undefined)
              return current
            })
          }
        })
        .catch(() => undefined)
    }, 10_000)
    return () => window.clearInterval(timer)
  }, [activeJob?.id, activeJob?.status, token])

  async function choose(): Promise<void> {
    if (startingRef.current) return
    if (web) {
      fileInputRef.current?.click()
      return
    }
    if (!window.clipora) {
      setNotice('Choose the video from the Clipora desktop window.')
      return
    }
    setBusy(true)
    try {
      const files = await chooseLocalVideos()
      const file = files?.[0]
      if (!file || file.durationMs == null) return
      const next: MineSource = {
        id: file.id,
        name: file.name,
        path: file.path,
        url: file.url,
        durationMs: file.durationMs,
        peaks: file.peaks,
      }
      rememberSource(next)
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'The video could not be opened.')
    } finally {
      setBusy(false)
    }
  }

  async function onBrowserFile(fileList: FileList | null): Promise<void> {
    const file = fileList?.[0]
    if (!file) return
    setBusy(true)
    setNotice(null)
    try {
      const url = URL.createObjectURL(file)
      const durationMs = await durationFromElement(url)
      if (!durationMs || durationMs < 1_000) {
        URL.revokeObjectURL(url)
        setNotice('That file could not be read as a video.')
        return
      }
      uploadBlobRef.current = file
      rememberSource({
        id: `upload-${Date.now()}`,
        name: file.name,
        path: file.name,
        url,
        durationMs,
        peaks: null,
      })
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'The video could not be opened.')
    } finally {
      setBusy(false)
    }
  }

  function clearContentSource(): void {
    if (source?.url?.startsWith('blob:')) URL.revokeObjectURL(source.url)
    uploadBlobRef.current = null
    if (fileInputRef.current) fileInputRef.current.value = ''
    clearSource()
    setFieldError(null)
    setPlayerOpen(true)
    urlRef.current?.focus()
  }

  const hasContentSource = sourceMode === 'url' ? Boolean(linkDraft.trim()) : Boolean(source)

  async function onMine(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (startingRef.current || busy) return
    if (sourceMode === 'file') {
      if (!source) {
        setFieldError(null)
        setNotice('Choose a video file before starting the cut.')
        return
      }
      if (!token) {
        setFieldError(null)
        setNotice('Sign in to start a cut. The credit comes from your account.')
        navigate(`${appPath('/account')}?return=${encodeURIComponent(appPath('/'))}`)
        return
      }
      startingRef.current = true
      setFieldError(null)
      flushSync(() => {
        setBusy(true)
        setUploadPercent(0)
        setUploadPhase('preparing')
        setNotice('Preparing this recording for upload…')
      })
      try {
        void desktopNotify('Preparing clips', 'Clipora is uploading this recording for clipping.')
        let blob: Blob
        let fileName: string
        if (web) {
          const upload = uploadBlobRef.current
          if (!upload) throw new Error('Choose a video file before starting the cut.')
          blob = upload
          fileName = upload.name
        } else {
          if (!window.clipora?.media.prepareCutUpload) {
            throw new Error('Restart Clipora to cut local files. The upload helper is not loaded yet.')
          }
          const prepared = await window.clipora.media.prepareCutUpload({ path: source.path })
          if (!prepared.ok) throw new Error(prepared.error.message)
          if (prepared.data.converted) {
            flushSync(() => {
              setUploadPhase('preparing')
              setNotice('Converted to MP4. Uploading so the cut can run…')
            })
          }
          blob = await fetch(prepared.data.url).then(async (response) => {
            if (!response.ok) throw new Error('This recording could not be read from this Mac.')
            return response.blob()
          })
          fileName = prepared.data.name
        }
        flushSync(() => {
          setUploadPhase('uploading')
          setUploadPercent(0)
          setNotice('Uploading this recording so the cut can run… 0%')
        })
        const job = await startCutFile({
          file: blob,
          fileName,
          sourceName: source.name,
          category,
          durationMs: source.durationMs,
          rangeStartMs,
          rangeEndMs,
          skipIntro,
          maxShorts: Math.min(12, Math.max(1, clipCount)),
          maxSec,
          captionsEnabled,
          onProgress: (percent) => {
            setUploadPhase(percent >= 100 ? 'starting' : 'uploading')
            setUploadPercent(percent)
            setNotice(
              percent >= 100
                ? 'Upload finished. Starting the cut…'
                : `Uploading this recording so the cut can run… ${percent}%`,
            )
          },
        })
        setUploadPhase('starting')
        setUploadPercent(100)
        setJobs((current) => [job, ...current.filter((item) => item.id !== job.id)])
        setActiveId(job.id)
        setTab('active')
        setNotice(job.stepMessage || 'The cut is in line. Finished clips will land here.')
        if (profile && typeof job.balance === 'number') {
          useAccountStore.getState().setProfile({ ...profile, creditBalance: job.balance })
        }
        void desktopNotify('Cut started', 'Clipora is cutting this recording. Finished clips will land here.')
      } catch (cause) {
        if (cause instanceof AccountError && cause.status === 401) {
          setNotice('Sign in to start a cut. The credit comes from your account.')
          navigate(`${appPath('/account')}?return=${encodeURIComponent(appPath('/'))}`)
        } else {
          setNotice(cause instanceof Error ? cause.message : 'The local cut could not be started.')
        }
      } finally {
        startingRef.current = false
        setBusy(false)
        setUploadPercent(null)
        setUploadPhase(null)
      }
      return
    }
    if (!linkDraft.trim()) {
      setFieldError('Paste a video link to begin.')
      urlRef.current?.focus()
      return
    }
    if (!token) {
      setFieldError(null)
      setNotice('Sign in to start a cut. The credit comes from your account.')
      navigate(`${appPath('/account')}?return=${encodeURIComponent(appPath('/'))}`)
      return
    }
    startingRef.current = true
    setFieldError(null)
    flushSync(() => {
      setBusy(true)
      setUploadPercent(null)
      setUploadPhase('starting')
      setNotice('Starting the cut…')
    })
    try {
      void desktopNotify('Preparing clips', 'Clipora is loading this video for clipping.')
      const job = await startCut({
        sourceUrl: linkDraft.trim(),
        sourceName: inspection?.title || 'Video link',
        category,
        durationMs: inspection?.durationMs ?? null,
        rangeStartMs,
        rangeEndMs,
        skipIntro,
        maxShorts: Math.min(12, Math.max(1, clipCount)),
        maxSec,
        captionsEnabled,
      })
      setJobs((current) => [job, ...current.filter((item) => item.id !== job.id)])
      setActiveId(job.id)
      setTab('active')
      setNotice(job.stepMessage)
      if (profile && typeof job.balance === 'number') {
        useAccountStore.getState().setProfile({ ...profile, creditBalance: job.balance })
      }
    } catch (cause) {
      setNotice(cause instanceof AccountError || cause instanceof Error ? cause.message : 'The cut could not be started. Nothing was charged.')
    } finally {
      startingRef.current = false
      setBusy(false)
      setUploadPhase(null)
    }
  }

  async function openNugget(nugget: Nugget, intent: 'studio' | 'quotes' = 'studio', preferred: 'quote' | 'summary' = 'quote'): Promise<void> {
    if (web) {
      setNotice('Studio lives in Clipora Desktop. Download the Mac or Windows app to edit this cut on a timeline.')
      return
    }
    if (openingKey) return
    const key = `${nugget.id}:${intent}`
    const openingLabel = intent === 'quotes' ? 'Opening Quotes in Studio…' : 'Opening Studio…'
    setOpeningKey(key)
    setNotice(openingLabel)
    // Let the loading UI paint before prepare/download work blocks the main thread.
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => window.setTimeout(resolve, 40))
    })

    try {
      const job = jobs.find((item) => item.id === nugget.jobId) ?? null
      let localPath = nugget.localVideoPath ?? localBatches[nugget.jobId ?? '']?.clips.find((clip) => clip.id === nugget.id)?.videoPath ?? null
      const words = {
        quote: nugget.quote ?? '',
        summary: nugget.summary ?? '',
        transcript: nugget.transcript ?? '',
      }
      const primary = preferred === 'summary' ? words.summary.trim() : words.quote.trim()
      const fallback = preferred === 'summary' ? words.quote.trim() : words.summary.trim()
      const quoteText = primary || fallback
      const quoteSeed = intent === 'quotes' && quoteText
        ? { text: quoteText, source: (primary ? preferred : preferred === 'summary' ? 'quote' : 'summary') as 'quote' | 'summary' }
        : null
      if (intent === 'quotes' && !quoteText) {
        setNotice('This cut has no quote or summary yet. Wait for the cut to finish, then try again.')
        return
      }

      if ((!localPath || !window.clipora) && job?.status === 'completed' && window.clipora?.media.saveRemote) {
        setNotice('Downloading this cut to this Mac…')
        const ensured = await ensureLocalClip(job, nugget.id, (note) => setNotice(note))
        setLocalBatches((current) => ({ ...current, [job.id]: ensured.batch }))
        localPath = ensured.videoPath
      }

      if (localPath && window.clipora) {
        setNotice(openingLabel)
        const prepared = await prepareLocalClip(localPath)
        const clipDurationMs = Math.max(1_000, nugget.endMs - nugget.startMs)
        const fullDurationMs = prepared.durationMs ?? clipDurationMs
        const trimFromSource = fullDurationMs >= Math.max(clipDurationMs, nugget.endMs - 200)
        useEditorStore.getState().loadRange(
          {
            assetId: prepared.id,
            name: nugget.title || prepared.name,
            url: prepared.url,
            durationMs: trimFromSource ? clipDurationMs : fullDurationMs,
            peaks: prepared.peaks,
            sourceStartMs: trimFromSource ? nugget.startMs : 0,
          },
          '/',
          words,
          { openQuotes: intent === 'quotes', quoteSeed },
        )
        navigate('/studio')
        return
      }

      if (!nugget.playable || !source) {
        setNotice(window.clipora
          ? 'This cut is not ready to open in Studio yet.'
          : 'Open Clipora on this Mac to edit this cut in Studio.')
        return
      }
      setNotice(openingLabel)
      useEditorStore.getState().loadRange(
        {
          assetId: source.id,
          name: nugget.title,
          url: source.url,
          durationMs: nugget.endMs - nugget.startMs,
          peaks: source.peaks,
          sourceStartMs: nugget.startMs,
        },
        '/',
        words,
        { openQuotes: intent === 'quotes', quoteSeed },
      )
      navigate('/studio')
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'This cut could not be opened in Studio.')
    } finally {
      setOpeningKey(null)
    }
  }

  async function saveBatch(job: CutJob): Promise<void> {
    if (web) {
      setNotice('Saving batches to disk needs Clipora Desktop.')
      return
    }
    setSavingId(job.id)
    setNotice(null)
    try {
      const batch = await persistCutBatch(job, (note) => setNotice(note))
      setLocalBatches((current) => ({ ...current, [job.id]: batch }))
      rememberNuggets(job, batch)
      setNotice('Batch saved on this Mac.', batchFolderPath(batch))
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'This batch could not be saved on this Mac.')
    } finally {
      setSavingId(null)
    }
  }

  async function exportPdf(job: CutJob): Promise<void> {
    setExportingId(job.id)
    setNotice(null)
    try {
      const result = await exportTranscriptPdf(job, brand)
      if (result.status === 'canceled') {
        setNotice('Transcript export canceled.')
        return
      }
      if (result.status === 'saved') {
        setNotice('Transcript PDF saved.', result.location ?? null)
      }
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'The transcript PDF could not be exported.')
    } finally {
      setExportingId(null)
    }
  }

  async function confirmDeleteNugget(): Promise<void> {
    const nugget = pendingDelete
    const jobId = nugget?.jobId
    if (!nugget || !jobId) {
      setPendingDelete(null)
      setNotice('This clip could not be deleted.')
      return
    }
    setDeletingId(nugget.id)
    setNotice(null)
    try {
      const result = await removeClip(jobId, nugget.id)
      const local = await removeLocalClip(jobId, nugget.id)
      setJobs((current) => current.map((job) => (job.id === jobId ? result.cut : job)))
      setLocalBatches((current) => {
        const next = { ...current }
        if (local) next[jobId] = local
        else delete next[jobId]
        return next
      })
      rememberNuggets(result.cut, local)
      setNotice(`“${nugget.title}” was deleted.`)
      setPendingDelete(null)
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'This clip could not be deleted.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col px-8 py-8">
      <header className="text-center">
        <h1 className="text-3xl font-semibold tracking-tight">Start the cut</h1>
        <p className="mt-2 text-sm text-[#8b93a7]">
          {sourceMode === 'file'
            ? web
              ? 'Choose a video on this device. Clipora uploads it, cuts it, and brings the finished pieces back here.'
              : 'Choose a video on this Mac. Clipora uploads it, cuts it, and brings the finished pieces back here.'
            : 'Paste a video link. Clipora cuts it and brings the finished pieces back here.'}
        </p>
      </header>

      <form noValidate className="mt-6 rounded-2xl border border-white/8 bg-[#101624] p-5" onSubmit={(event) => void onMine(event)}>
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*,.mp4,.mov,.mkv,.webm,.m4v"
          className="hidden"
          onChange={(event) => void onBrowserFile(event.target.files)}
        />
        <div className="mb-4 flex justify-center">
          <div className="flex rounded-full bg-[#0c1220] p-1 text-xs font-semibold">
            <button
              type="button"
              disabled={cutInFlight}
              className={sourceMode === 'url' ? 'rounded-full bg-primary px-4 py-1 text-white disabled:opacity-60' : 'rounded-full px-4 py-1 text-[#9aa3b8] disabled:opacity-60'}
              onClick={() => setSourceMode('url')}
            >
              URL
            </button>
            <button
              type="button"
              disabled={cutInFlight}
              className={sourceMode === 'file' ? 'rounded-full bg-primary px-4 py-1 text-white disabled:opacity-60' : 'rounded-full px-4 py-1 text-[#9aa3b8] disabled:opacity-60'}
              onClick={() => setSourceMode('file')}
            >
              LOCAL FILE
            </button>
          </div>
        </div>

        <div className="grid gap-3">
          <div>
            <span className="mb-1 block text-[10px] tracking-[0.14em] text-[#8b93a7]">CONTENT SOURCE</span>
            {sourceMode === 'url' ? (
              <span className={`liquid-field flex h-11 items-center pr-1 ${fieldError ? 'liquid-invalid' : ''}`}>
                <input
                  ref={urlRef}
                  type="text"
                  value={linkDraft}
                  aria-label="Content source"
                  aria-invalid={fieldError ? true : undefined}
                  placeholder="https://www.youtube.com/watch?v="
                  className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
                  onChange={(event) => {
                    setLinkDraft(event.target.value)
                    setFieldError(null)
                  }}
                />
                {hasContentSource ? (
                  <button
                    type="button"
                    aria-label="Clear content source"
                    className="grid size-8 place-items-center rounded-full border border-white/10 text-[#c5ccda] hover:bg-white/8 hover:text-white"
                    onClick={clearContentSource}
                  >
                    <X className="size-3.5" />
                  </button>
                ) : null}
              </span>
            ) : (
              <span className={`liquid-field flex h-11 items-center pr-1 ${fieldError ? 'liquid-invalid' : ''}`}>
                <button type="button" disabled={cutInFlight} className="h-full min-w-0 flex-1 truncate px-3 text-left text-sm text-[#d5dbea] disabled:opacity-60" onClick={() => void choose()}>
                  {uploadPhase === 'uploading' && uploadPercent != null
                    ? `Uploading ${uploadPercent}%`
                    : uploadPhase === 'preparing'
                      ? 'Preparing…'
                      : uploadPhase === 'starting'
                        ? 'Starting…'
                        : busy
                          ? 'Opening…'
                          : (source?.name ?? (web ? 'Choose a video on this device' : 'Choose a video on this Mac'))}
                </button>
                {hasContentSource ? (
                  <button
                    type="button"
                    aria-label="Clear content source"
                    className="grid size-8 place-items-center rounded-full border border-white/10 text-[#c5ccda] hover:bg-white/8 hover:text-white"
                    onClick={clearContentSource}
                  >
                    <X className="size-3.5" />
                  </button>
                ) : null}
              </span>
            )}
            {fieldError ? <p role="alert" className="liquid-hint">{fieldError}</p> : null}
            {playerOpen && (previewId || (sourceMode === 'file' && source?.url)) ? (
              <div className="mt-3">
                {durationMs ? (
                  <PreviewBar
                    layout="inline"
                    durationMs={durationMs}
                    mediaUrl={sourceMode === 'file' ? source?.url ?? null : null}
                    youtubeId={sourceMode === 'url' ? previewId : null}
                    onUseStart={(ms) => setRangeStart(ms)}
                    onHide={() => setPlayerOpen(false)}
                  />
                ) : previewId ? (
                  <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
                    <div className="relative aspect-video w-full bg-black">
                      <img
                        src={`https://i.ytimg.com/vi/${previewId}/hqdefault.jpg`}
                        alt=""
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                        decoding="async"
                      />
                      <iframe
                        key={previewId}
                        title={inspection?.title || 'Video preview'}
                        className="absolute inset-0 h-full w-full bg-transparent"
                        src={`https://www.youtube.com/embed/${previewId}?rel=0&playsinline=1&controls=1`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                        referrerPolicy="strict-origin-when-cross-origin"
                        allowFullScreen
                      />
                    </div>
                    <p className="border-t border-white/10 bg-[#171d2e] px-4 py-2 text-center text-[11px] text-[#8b93a7]">Play the video here. Scan the link to unlock the scrubber and cut range controls.</p>
                  </div>
                ) : null}
              </div>
            ) : hasContentSource && (previewId || (sourceMode === 'file' && source?.url)) ? (
              <button
                type="button"
                className="mt-2 text-left text-[11px] font-medium text-primary hover:underline"
                onClick={() => setPlayerOpen(true)}
              >
                Show preview
              </button>
            ) : null}
            {hasContentSource ? (
              <div className="mt-3 rounded-xl border border-white/10 bg-[#141b2c] p-3">
                <p className="text-[10px] tracking-[0.14em] text-[#8b93a7]">SCAN RANGE (OPTIONAL)</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <StampField label="START TIME" value={rangeStartMs} onCommit={setRangeStart} />
                  <StampField label="END TIME" value={rangeEndMs} onCommit={setRangeEnd} />
                </div>
                <label className="mt-3 flex items-start gap-2 text-[11px] leading-4 text-[#d5dbea]">
                  <input type="checkbox" className="mt-0.5 accent-primary" checked={skipIntro} onChange={(event) => setSkipIntro(event.target.checked)} />
                  EXCLUDE FIRST 10 MINUTES (SKIP INTRO/COUNTDOWNS)
                </label>
              </div>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MenuField
            label="CATEGORY"
            value={category}
            options={[...categories]}
            onChange={(value) => setCategory(value as (typeof categories)[number])}
          />
          <MenuField label="MIN DURATION" value={durationLabel(minSec)} options={durationChoices.map((choice) => choice.label)} onChange={(label) => {
            const choice = durationChoices.find((item) => item.label === label)
            if (choice) setMinSec(choice.sec)
          }} />
          <MenuField label="MAX DURATION" value={durationLabel(maxSec)} options={durationChoices.filter((choice) => choice.sec >= minSec).map((choice) => choice.label)} onChange={(label) => {
            const choice = durationChoices.find((item) => item.label === label)
            if (choice) setMaxSec(choice.sec)
          }} />
          <label className="block">
            <span className="mb-1 block text-[10px] tracking-[0.14em] text-[#8b93a7]">CUTS</span>
            <input
              type="number"
              inputMode="numeric"
              value={clipCount}
              aria-label="How many cuts"
              className="h-11 w-full px-3 text-sm outline-none"
              onChange={(event) => setClipCount(Math.min(12, Math.max(1, Number(event.target.value) || 1)))}
            />
          </label>
          </div>
          <div className="mt-3 rounded-xl border border-white/8 bg-[#101827] px-3 py-2.5">
            <Switch on={captionsEnabled} label="Captions on clips" onChange={setCaptionsEnabled} />
          </div>
        </div>

        <div className="mt-4 flex min-h-8 items-center justify-between text-xs">
          <p className="text-[#9aa3b8]">
            {scanning ? (
              'Inspecting media parameters · Checking YouTube captions & video length'
            ) : sourceMode === 'file' && source ? (
              <span className="text-[#3dd68c]">Local file · Scanned: {scannedLabel(source.durationMs)}</span>
            ) : inspection ? (
              <span className="inline-flex items-center gap-3">
                <span className="inline-flex items-center gap-1 font-semibold text-[#3dd68c]">
                  <Check className="size-3.5" />
                  {inspection.captions ? 'CAPTIONS AVAILABLE' : 'NO CAPTIONS LISTED'}
                </span>
                <span>Scanned: {scannedLabel(inspection.durationMs)}</span>
                <span>YouTube Transcript Analysis</span>
              </span>
            ) : web ? (
              'Paste a link or choose a local file to start a cut.'
            ) : (
              'Scan a link to read its length and captions, or choose a local file.'
            )}
          </p>
          <p className="font-semibold text-primary">Cost: {creditLabel(cost)}</p>
        </div>

        {notice || revealPath ? (
          <div className="mt-3 space-y-2">
            {notice ? <p className="text-sm text-primary">{notice}</p> : null}
            {revealPath ? <RevealInFolderButton path={revealPath} className="w-fit" /> : null}
          </div>
        ) : null}

        {uploadPhase ? (
          <div className="mt-4 rounded-xl border border-primary/30 bg-primary/10 px-3 py-3" aria-live="polite">
            <div className="mb-2 flex items-center justify-between gap-3 text-xs">
              <span className="inline-flex items-center gap-2 font-medium text-[#e8eefc]">
                <Loader2 className="size-3.5 animate-spin text-primary" />
                {uploadPhase === 'preparing'
                  ? 'Preparing this recording…'
                  : uploadPhase === 'starting'
                    ? 'Starting the cut…'
                    : 'Uploading recording…'}
              </span>
              <span className="font-semibold text-primary">
                {uploadPhase === 'uploading' && uploadPercent != null ? `${uploadPercent}%` : uploadPhase === 'starting' ? '100%' : '…'}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-black/35">
              <div
                className={`h-full rounded-full bg-primary ${uploadPhase === 'preparing' ? 'w-1/3 animate-pulse' : 'transition-[width] duration-150 ease-out'}`}
                style={uploadPhase === 'preparing' ? undefined : { width: `${uploadPercent ?? 100}%` }}
              />
            </div>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={cutInFlight}
          aria-busy={cutInFlight || undefined}
          className="liquid-action relative mt-4 flex h-12 w-full items-center justify-center gap-2 overflow-hidden text-sm font-semibold text-white"
        >
          {uploadPhase === 'uploading' && uploadPercent != null ? (
            <span className="pointer-events-none absolute inset-y-0 left-0 bg-white/20" style={{ width: `${uploadPercent}%` }} />
          ) : null}
          <span className="relative z-10 inline-flex items-center gap-2">
            {cutInFlight ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            {uploadPhase === 'preparing'
              ? 'Preparing upload…'
              : uploadPhase === 'uploading' && uploadPercent != null
                ? `Uploading ${uploadPercent}%`
                : uploadPhase === 'starting' || cutInFlight
                  ? 'Starting the cut…'
                  : `Start the cut (${creditLabel(cost)})`}
          </span>
        </button>
      </form>

      <div className="mt-5 flex items-center justify-between">
        <div className="flex gap-2 text-sm">
          <button type="button" className={tab === 'active' ? 'rounded-full bg-white/10 px-3 py-1.5' : 'px-3 py-1.5 text-[#8b93a7]'} onClick={() => setTab('active')}>
            Active
          </button>
          <button type="button" className={tab === 'history' ? 'rounded-full bg-white/10 px-3 py-1.5' : 'px-3 py-1.5 text-[#8b93a7]'} onClick={() => setTab('history')}>
            History
          </button>
        </div>
        <span className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-[#c5ccda]">Highest Ranked</span>
      </div>

      <section className="relative mt-3 min-h-56 rounded-2xl border border-white/8 bg-[#0c1220] p-4 pb-28">
        {openingKey ? (
          <div className="absolute inset-0 z-20 grid place-items-center rounded-2xl bg-[#0c1220]/82 backdrop-blur-[2px]">
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#141b2c] px-5 py-4 text-sm text-[#e8eefc] shadow-[0_18px_40px_rgba(0,0,0,0.45)]">
              <Loader2 className="size-5 animate-spin text-primary" />
              <div>
                <p className="font-medium">{openingKey.endsWith(':quotes') ? 'Opening Quotes in Studio' : 'Opening Studio'}</p>
                <p className="mt-1 text-xs text-[#9aa3b8]">{notice && notice !== 'Opening Studio…' && notice !== 'Opening Quotes in Studio…' ? notice : 'Preparing this cut…'}</p>
              </div>
            </div>
          </div>
        ) : null}
        <CutBatchAccordion
          jobs={visibleJobs}
          expandedId={activeId}
          onExpand={(id) => {
            setActiveId(id)
            if (id) {
              const job = jobs.find((item) => item.id === id)
              if (job) rememberNuggets(job, localBatches[id])
            }
          }}
          resultView={resultView}
          onView={setResultView}
          mediaUrl={sourceMode === 'file' ? source?.url ?? null : null}
          onOpen={web ? undefined : (nugget) => void openNugget(nugget, 'studio')}
          onQuote={web ? undefined : (nugget, quoteSource) => void openNugget(nugget, 'quotes', quoteSource)}
          onDeleteClip={(nugget) => setPendingDelete(nugget)}
          onSaveBatch={web ? undefined : (job) => void saveBatch(job)}
          onExportPdf={(job) => void exportPdf(job)}
          onRemove={(job) => {
            void removeCut(job.id)
              .then(() => {
                setJobs((current) => current.filter((item) => item.id !== job.id))
                if (activeId === job.id) setActiveId(null)
              })
              .catch((cause: unknown) => setNotice(cause instanceof Error ? cause.message : 'This cut could not be removed.'))
          }}
          localBatches={localBatches}
          savingId={savingId}
          exportingId={exportingId}
          deletingId={deletingId}
          openingKey={openingKey}
        />
      </section>

      {pendingDelete ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-6"
          role="presentation"
          onClick={() => {
            if (deletingId == null) setPendingDelete(null)
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-clip-title"
            className="w-full max-w-md rounded-2xl border border-white/10 bg-[#121826] p-5 shadow-[0_24px_60px_rgba(0,0,0,0.45)]"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="delete-clip-title" className="text-base font-semibold text-white">Delete this clip?</h2>
            <p className="mt-3 text-sm leading-6 text-[#c5ccda]">
              Are you sure you want to delete “{pendingDelete.title}”? This removes it completely from Clipora{web ? '' : ' and from this Mac'}. You can’t undo this.
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={deletingId != null}
                className="h-10 rounded-full border border-white/10 px-4 text-sm text-[#c5ccda] hover:bg-white/6 disabled:opacity-50"
                onClick={() => setPendingDelete(null)}
              >
                No, keep it
              </button>
              <button
                type="button"
                disabled={deletingId != null}
                className="h-10 rounded-full bg-[#c2410c] px-4 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
                onClick={() => void confirmDeleteNugget()}
              >
                {deletingId ? 'Deleting…' : 'Yes, delete'}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  )
}

function StampField({ label, value, onCommit }: { label: string; value: number; onCommit: (ms: number) => void }): ReactElement {
  const [draft, setDraft] = useState(formatStamp(value))
  useEffect(() => setDraft(formatStamp(value)), [value])
  return (
    <label className="block">
      <span className="text-[10px] tracking-[0.14em] text-[#8b93a7]">{label}</span>
      <input
        value={draft}
        inputMode="numeric"
        className="mt-1 h-8 w-full rounded-lg border border-white/10 bg-[#0c1220] px-2 text-sm outline-none"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          const parsed = parseStamp(draft)
          if (parsed == null) {
            setDraft(formatStamp(value))
            return
          }
          onCommit(parsed)
        }}
      />
    </label>
  )
}

function MenuField({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: string[]
  onChange: (value: string) => void
}): ReactElement {
  return (
    <div>
      <p className="mb-1 text-[10px] tracking-[0.14em] text-[#8b93a7]">{label}</p>
      <SelectMenu label={label} value={value} options={options} onChange={onChange} className="liquid-field h-11 w-full px-3 text-sm" />
    </div>
  )
}
