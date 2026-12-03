import { clipMediaUrl, type CutJob } from '@renderer/services/cuts-api'
import { unwrap } from '@renderer/services/desktop'
import { formatStamp } from '@renderer/lib/time'

const INDEX_KEY = 'clipora-cut-batches'

export interface LocalClipFiles {
  videoPath: string | null
  audioPath: string | null
}

export interface LocalCutBatch {
  id: string
  sourceName: string
  category: string
  status: string
  createdAt: number
  folderHint: string
  clips: Array<{
    id: string
    title: string
    startMs: number
    endMs: number
    score: number | null
    quote: string
    summary: string
    transcript: string
    videoPath: string | null
    audioPath: string | null
  }>
  quotesPath: string | null
  summaryPath: string | null
  transcriptPath: string | null
  savedAt: number
}

function readIndex(): LocalCutBatch[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const parsed = JSON.parse(localStorage.getItem(INDEX_KEY) ?? '[]') as LocalCutBatch[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeIndex(batches: LocalCutBatch[]): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(INDEX_KEY, JSON.stringify(batches.slice(0, 80)))
}

export function localBatch(jobId: string): LocalCutBatch | null {
  return readIndex().find((batch) => batch.id === jobId) ?? null
}

export function listLocalBatches(): LocalCutBatch[] {
  return readIndex()
}

function safeClipName(title: string, index: number): string {
  const cleaned = title.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)
  return cleaned || `Clip ${index + 1}`
}

function wordsBundle(job: CutJob, kind: 'quotes' | 'summary' | 'transcript'): string {
  const lines = [`${job.sourceName}`, `Batch ${job.id}`, `Saved ${new Date(job.createdAt).toLocaleString()}`, '']
  for (const [index, clip] of job.clips.entries()) {
    const body = kind === 'quotes' ? clip.quote : kind === 'summary' ? clip.summary : clip.transcript
    if (!body.trim()) continue
    lines.push(`${index + 1}. ${clip.title}`)
    lines.push(`${formatStamp(clip.startMs)} – ${formatStamp(clip.endMs)}`)
    lines.push(body.trim())
    lines.push('')
  }
  return lines.join('\n').trim() || `${kind} is empty for this batch.`
}

export async function persistCutBatch(job: CutJob, onProgress?: (note: string) => void): Promise<LocalCutBatch> {
  const desktop = window.clipora
  if (!desktop?.media.writeLibrary || !desktop.media.saveRemote) {
    throw new Error('Open Clipora on this Mac to keep the batch on disk.')
  }
  if (job.status !== 'completed') {
    throw new Error('Wait for the cut to finish before saving the batch.')
  }
  onProgress?.('Saving quotes, summary, and transcript…')
  const quotesPath = (await unwrap(await desktop.media.writeLibrary({
    batchId: job.id,
    fileName: 'quotes.txt',
    text: wordsBundle(job, 'quotes'),
  }))).path
  const summaryPath = (await unwrap(await desktop.media.writeLibrary({
    batchId: job.id,
    fileName: 'summary.txt',
    text: wordsBundle(job, 'summary'),
  }))).path
  const transcriptPath = (await unwrap(await desktop.media.writeLibrary({
    batchId: job.id,
    fileName: 'transcript.txt',
    text: wordsBundle(job, 'transcript'),
  }))).path

  const existing = localBatch(job.id)
  const clips: LocalCutBatch['clips'] = []
  for (const [index, clip] of job.clips.entries()) {
    const prior = existing?.clips.find((item) => item.id === clip.id)
    const label = safeClipName(clip.title, index)
    let videoPath = prior?.videoPath ?? null
    let audioPath = prior?.audioPath ?? null
    const mediaUrl = clip.playable ? clipMediaUrl(job.id, clip.id) : null
    if (mediaUrl && !videoPath) {
      onProgress?.(`Saving clip ${index + 1} of ${job.clips.length}…`)
      try {
        videoPath = (await unwrap(await desktop.media.saveRemote({
          batchId: job.id,
          fileName: `${String(index + 1).padStart(2, '0')}-${label}.mp4`,
          url: mediaUrl,
        }))).path
      } catch {
        videoPath = null
      }
    }
    if (desktop.media.extractAudio && videoPath && !audioPath) {
      try {
        audioPath = (await unwrap(await desktop.media.extractAudio({
          batchId: job.id,
          fileName: `${String(index + 1).padStart(2, '0')}-${label}.mp3`,
          sourcePath: videoPath,
        }))).path
      } catch {
        audioPath = null
      }
    }
    clips.push({
      id: clip.id,
      title: clip.title,
      startMs: clip.startMs,
      endMs: clip.endMs,
      score: clip.score,
      quote: clip.quote,
      summary: clip.summary,
      transcript: clip.transcript,
      videoPath,
      audioPath,
    })
  }

  const batch: LocalCutBatch = {
    id: job.id,
    sourceName: job.sourceName,
    category: job.category,
    status: job.status,
    createdAt: job.createdAt,
    folderHint: `Documents/Clipora/Cuts/${job.id}`,
    clips,
    quotesPath,
    summaryPath,
    transcriptPath,
    savedAt: Date.now(),
  }
  const next = [batch, ...readIndex().filter((item) => item.id !== job.id)]
  writeIndex(next)
  return batch
}

export async function removeLocalClip(jobId: string, clipId: string): Promise<LocalCutBatch | null> {
  const batch = localBatch(jobId)
  if (!batch) return null
  const clip = batch.clips.find((item) => item.id === clipId)
  const desktop = window.clipora
  if (desktop?.media.removeLibrary) {
    for (const path of [clip?.videoPath, clip?.audioPath]) {
      if (!path) continue
      try {
        await unwrap(await desktop.media.removeLibrary({ path }))
      } catch {
        // Local file may already be gone.
      }
    }
  }
  const nextClips = batch.clips.filter((item) => item.id !== clipId)
  if (nextClips.length === 0) {
    writeIndex(readIndex().filter((item) => item.id !== jobId))
    return null
  }
  const next: LocalCutBatch = { ...batch, clips: nextClips, savedAt: Date.now() }
  writeIndex([next, ...readIndex().filter((item) => item.id !== jobId)])
  return next
}

export async function prepareLocalClip(videoPath: string) {
  const desktop = window.clipora
  if (!desktop) throw new Error('Open Clipora on this Mac to open this cut in Studio.')
  const prepared = await unwrap(await desktop.media.prepare({ paths: [videoPath] }))
  const asset = prepared[0]
  if (!asset) throw new Error('This cut could not be opened in Studio.')
  return asset
}

export async function ensureLocalClip(
  job: CutJob,
  clipId: string,
  onProgress?: (note: string) => void,
): Promise<{ batch: LocalCutBatch; videoPath: string }> {
  const desktop = window.clipora
  if (!desktop?.media.saveRemote) throw new Error('Open Clipora on this Mac to open this cut in Studio.')
  const clip = job.clips.find((item) => item.id === clipId)
  if (!clip) throw new Error('This cut could not be found in the batch.')
  if (!clip.playable) throw new Error('This cut is not ready to open in Studio yet.')
  const mediaUrl = clipMediaUrl(job.id, clip.id)
  if (!mediaUrl) throw new Error('Sign in again, then open this cut in Studio.')

  let batch = localBatch(job.id)
  const index = job.clips.findIndex((item) => item.id === clipId)
  const label = safeClipName(clip.title, Math.max(0, index))
  const fileName = `${String(Math.max(1, index + 1)).padStart(2, '0')}-${label}.mp4`
  onProgress?.('Downloading this cut to this Mac…')
  const videoPath = (await unwrap(await desktop.media.saveRemote({
    batchId: job.id,
    fileName,
    url: mediaUrl,
  }))).path

  let audioPath = batch?.clips.find((item) => item.id === clipId)?.audioPath ?? null
  if (desktop.media.extractAudio && !audioPath) {
    try {
      audioPath = (await unwrap(await desktop.media.extractAudio({
        batchId: job.id,
        fileName: fileName.replace(/\.mp4$/i, '.mp3'),
        sourcePath: videoPath,
      }))).path
    } catch {
      audioPath = null
    }
  }

  const clips = job.clips.map((item) => {
    const prior = batch?.clips.find((entry) => entry.id === item.id)
    if (item.id !== clipId) {
      return {
        id: item.id,
        title: item.title,
        startMs: item.startMs,
        endMs: item.endMs,
        score: item.score,
        quote: item.quote,
        summary: item.summary,
        transcript: item.transcript,
        videoPath: prior?.videoPath ?? null,
        audioPath: prior?.audioPath ?? null,
      }
    }
    return {
      id: item.id,
      title: item.title,
      startMs: item.startMs,
      endMs: item.endMs,
      score: item.score,
      quote: item.quote,
      summary: item.summary,
      transcript: item.transcript,
      videoPath,
      audioPath,
    }
  })

  batch = {
    id: job.id,
    sourceName: job.sourceName,
    category: job.category,
    status: job.status,
    createdAt: job.createdAt,
    folderHint: `Documents/Clipora/Cuts/${job.id}`,
    clips,
    quotesPath: batch?.quotesPath ?? null,
    summaryPath: batch?.summaryPath ?? null,
    transcriptPath: batch?.transcriptPath ?? null,
    savedAt: Date.now(),
  }
  writeIndex([batch, ...readIndex().filter((item) => item.id !== job.id)])
  return { batch, videoPath }
}
