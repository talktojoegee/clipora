import { accountRequest } from '@renderer/services/account-api'
import { useAccountStore } from '@renderer/stores/account-store'

export interface CutClip {
  id: string
  title: string
  startMs: number
  endMs: number
  score: number | null
  quote: string
  summary: string
  transcript: string
  playable: boolean
}

export interface CutJob {
  id: string
  status: string
  progress: number
  stepMessage: string
  sourceName: string
  category: string
  failureReason: string
  createdAt: number
  clips: CutClip[]
  balance?: number
}

export function startCut(body: {
  sourceUrl: string
  sourceName: string
  category: string
  durationMs: number | null
  rangeStartMs: number
  rangeEndMs: number
  skipIntro: boolean
  maxShorts: number
  maxSec: number
}): Promise<CutJob> {
  return accountRequest<CutJob>('/api/me/cuts', { method: 'POST', body })
}

export function listCuts(): Promise<CutJob[]> {
  return accountRequest<CutJob[]>('/api/me/cuts')
}

export function readCut(id: string): Promise<CutJob> {
  return accountRequest<CutJob>(`/api/me/cuts/${encodeURIComponent(id)}`)
}

export function removeCut(id: string): Promise<{ removed: boolean }> {
  return accountRequest<{ removed: boolean }>(`/api/me/cuts/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function removeClip(jobId: string, clipId: string): Promise<{ removed: boolean; cut: CutJob }> {
  return accountRequest<{ removed: boolean; cut: CutJob }>(
    `/api/me/cuts/${encodeURIComponent(jobId)}/clips/${encodeURIComponent(clipId)}`,
    { method: 'DELETE' },
  )
}

export function clipMediaUrl(jobId: string, clipId: string): string | null {
  const { apiBase, token } = useAccountStore.getState()
  if (!token) return null
  const base = apiBase.replace(/\/$/, '')
  return `${base}/api/me/cuts/${encodeURIComponent(jobId)}/clips/${encodeURIComponent(clipId)}/video?ticket=${encodeURIComponent(token)}`
}
