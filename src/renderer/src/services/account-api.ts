import { useAccountStore } from '@renderer/stores/account-store'

export interface AccountUser {
  id: string
  email: string
  name: string
  plan: string
  planName?: string
  status: string
  createdAt: number
  creditBalance: number
  emailConfirmed: boolean
}

export interface AccountPlan {
  id: string
  name: string
  priceCents: number
  interval: string
  credits: number
  annualCredits?: number
  detail: string
  billing: string
  annualDiscountPercent?: number
  annualPriceCents?: number
}

export interface AccountCreditPack {
  id: string
  name: string
  priceCents: number
  credits: number
  detail: string
}

export interface AccountInvoice {
  id: string
  plan: string
  amountCents: number
  currency: string
  status: string
  description: string
  createdAt: number
}

export interface PaymentQuote {
  plan: string
  interval?: 'month' | 'year'
  planKobo: number
  feeKobo: number
  chargeKobo: number
  annualDiscountPercent?: number
  paystackReady: boolean
  stripeReady: boolean
}

export interface PaymentStart {
  accessCode: string
  reference: string
  planKobo: number
  feeKobo: number
  chargeKobo: number
}

export interface AccountCreditEntry {
  id: string
  delta: number
  balanceAfter: number
  reason: string
  createdAt: number
}

export class AccountError extends Error {
  readonly status: number
  readonly unreachable: boolean

  constructor(message: string, status = 0, unreachable = false) {
    super(message)
    this.status = status
    this.unreachable = unreachable
  }
}

export function accountOrigin(value: string): string | null {
  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.origin
  } catch {
    return null
  }
}

interface AccountSession {
  token: string
  refreshToken: string
  user: AccountUser
}

let refreshing: Promise<boolean> | null = null

function tokenExpiry(token: string | null): number | null {
  if (!token) return null
  const part = token.split('.')[1]
  if (!part) return null
  try {
    const json = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/'))) as { exp?: unknown }
    return typeof json.exp === 'number' ? json.exp : null
  } catch {
    return null
  }
}

export async function refreshSession(): Promise<boolean> {
  if (refreshing) return refreshing
  refreshing = renewSession().finally(() => {
    refreshing = null
  })
  return refreshing
}

async function renewSession(): Promise<boolean> {
  const { apiBase, refreshToken } = useAccountStore.getState()
  if (!refreshToken) return false
  const base = apiBase.replace(/\/$/, '')
  let response: Response
  try {
    response = await fetch(`${base}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    })
  } catch {
    throw new AccountError(`Clipora accounts are not reachable at ${base}.`, 0, true)
  }
  const payload = (await response.json().catch(() => null)) as { ok?: boolean; data?: AccountSession; error?: string } | null
  if (!response.ok || !payload?.ok || !payload.data?.token || !payload.data.refreshToken) {
    if (response.status === 401) {
      useAccountStore.getState().signOut()
      useAccountStore.getState().setAccountNotice('Sign in again. The saved session has ended.')
    }
    return false
  }
  useAccountStore.getState().setSession(payload.data.token, payload.data.user, payload.data.refreshToken)
  return true
}

export async function keepSession(): Promise<boolean> {
  const { token, refreshToken } = useAccountStore.getState()
  if (!refreshToken) return false
  const exp = tokenExpiry(token)
  const remainingMs = exp == null ? 0 : exp * 1000 - Date.now()
  if (remainingMs > 6 * 60 * 60 * 1000) return true
  try {
    return await refreshSession()
  } catch {
    return false
  }
}

export async function accountRequest<T>(path: string, options: { method?: string; body?: unknown; token?: string | null; skipRefresh?: boolean } = {}): Promise<T> {
  const state = useAccountStore.getState()
  const base = state.apiBase.replace(/\/$/, '')
  const token = options.token === undefined ? state.token : options.token
  let response: Response
  try {
    response = await fetch(`${base}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
  } catch {
    throw new AccountError(`Clipora accounts are not reachable at ${base}.`, 0, true)
  }
  if (response.status === 401 && !options.skipRefresh && !path.startsWith('/api/auth/') && useAccountStore.getState().refreshToken) {
    const renewed = await refreshSession()
    if (renewed) return accountRequest(path, { ...options, skipRefresh: true })
  }
  const payload = (await response.json().catch(() => null)) as { ok?: boolean; data?: T; error?: string } | null
  if (!payload?.ok || payload.data === undefined) {
    throw new AccountError(payload?.error || 'The account request was refused.', response.status)
  }
  return payload.data
}

export async function reportCut(input: {
  reason: string
  category: string
  sourceName: string
  sourceKind: 'file' | 'url'
  sourceRef: string
  clips: Array<{ title: string; startMs: number; endMs: number }>
}): Promise<void> {
  const { token, setAccountNotice } = useAccountStore.getState()
  if (!token) return
  try {
    await accountRequest('/api/me/credits/use', { method: 'POST', body: input })
    setAccountNotice(null)
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'The account did not record this cut.'
    setAccountNotice(`On this Mac the cut was counted. ${message}`)
  }
}
