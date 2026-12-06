import { AccountError, accountRequest } from '@renderer/services/account-api'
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
  captionsEnabled: boolean
}): Promise<CutJob> {
  return accountRequest<CutJob>('/api/me/cuts', { method: 'POST', body })
}

export async function startCutFile(input: {
  file: Blob
  fileName: string
  sourceName: string
  category: string
  durationMs: number | null
  rangeStartMs: number
  rangeEndMs: number
  skipIntro: boolean
  maxShorts: number
  maxSec: number
  captionsEnabled: boolean
  onProgress?: (percent: number) => void
}): Promise<CutJob> {
  const state = useAccountStore.getState()
  const base = state.apiBase.replace(/\/$/, '')
  const token = state.token
  if (!token) throw new AccountError('Sign in to start a cut. The credit comes from your account.', 401)
  const form = new FormData()
  form.append('video', input.file, input.fileName)
  form.append('sourceName', input.sourceName)
  form.append('category', input.category)
  if (input.durationMs != null) form.append('durationMs', String(input.durationMs))
  form.append('rangeStartMs', String(input.rangeStartMs))
  form.append('rangeEndMs', String(input.rangeEndMs))
  form.append('skipIntro', input.skipIntro ? 'true' : 'false')
  form.append('maxShorts', String(input.maxShorts))
  form.append('maxSec', String(input.maxSec))
  form.append('captionsEnabled', input.captionsEnabled ? 'true' : 'false')

  const send = (auth: string): Promise<{ status: number; payload: { ok?: boolean; data?: CutJob; error?: string } | null }> =>
    new Promise((resolve, reject) => {
      const request = new XMLHttpRequest()
      request.open('POST', `${base}/api/me/cuts/file`)
      request.setRequestHeader('authorization', `Bearer ${auth}`)
      request.upload.onprogress = (event) => {
        if (!event.lengthComputable || event.total <= 0) return
        const percent = Math.max(0, Math.min(100, Math.round((event.loaded / event.total) * 100)))
        input.onProgress?.(percent)
      }
      request.onload = () => {
        let payload: { ok?: boolean; data?: CutJob; error?: string } | null = null
        try {
          payload = JSON.parse(request.responseText) as { ok?: boolean; data?: CutJob; error?: string }
        } catch {
          payload = null
        }
        resolve({ status: request.status, payload })
      }
      request.onerror = () => reject(new AccountError(`Clipora accounts are not reachable at ${base}.`, 0, true))
      request.ontimeout = () => reject(new AccountError(`Clipora accounts are not reachable at ${base}.`, 0, true))
      input.onProgress?.(0)
      request.send(form)
    })

  let result = await send(token)
  if (result.status === 401 && useAccountStore.getState().refreshToken) {
    const { refreshSession } = await import('@renderer/services/account-api')
    const renewed = await refreshSession()
    const nextToken = useAccountStore.getState().token
    if (renewed && nextToken) result = await send(nextToken)
  }
  if (!result.payload?.ok || result.payload.data === undefined) {
    throw new AccountError(result.payload?.error || 'The account request was refused.', result.status)
  }
  input.onProgress?.(100)
  return result.payload.data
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
