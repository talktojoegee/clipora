import { create } from 'zustand'
import { isWebSurface } from '@renderer/lib/platform'
import type { AccountUser } from '@renderer/services/account-api'

const STORAGE = 'clipora-account'
const PRODUCTION_API = 'https://api.clipora.ng'
const LOCAL_API = 'http://127.0.0.1:4000'

interface PersistedAccount {
  apiBase: string
  token: string | null
  refreshToken: string | null
  profile: AccountUser | null
}

interface AccountState extends PersistedAccount {
  accountNotice: string | null
  setApiBase: (apiBase: string) => void
  setSession: (token: string, profile: AccountUser, refreshToken: string) => void
  setProfile: (profile: AccountUser) => void
  setAccountNotice: (accountNotice: string | null) => void
  signOut: () => void
}

function forcesProductionApi(): boolean {
  return import.meta.env.PROD || isWebSurface()
}

function defaultApiBase(): string {
  return forcesProductionApi() ? PRODUCTION_API : LOCAL_API
}

function isLocalApi(url: string): boolean {
  try {
    const host = new URL(url).hostname
    return host === '127.0.0.1' || host === 'localhost'
  } catch {
    return false
  }
}

/** Packaged desktop and all web builds use the live API; ignore leftover localhost. */
function resolveApiBase(stored?: string): string {
  const fallback = defaultApiBase()
  if (!stored) return fallback
  if (forcesProductionApi() && isLocalApi(stored)) return PRODUCTION_API
  return stored
}

function persisted(state: PersistedAccount): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(STORAGE, JSON.stringify(state))
}

function load(): PersistedAccount {
  const empty = { apiBase: defaultApiBase(), token: null, refreshToken: null, profile: null }
  if (typeof localStorage === 'undefined') return empty
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE) ?? '')
    if (!parsed || typeof parsed !== 'object') return empty
    const record = parsed as Partial<PersistedAccount>
    const profile = record.profile
    const validProfile = profile && typeof profile === 'object' && typeof profile.email === 'string' && typeof profile.id === 'string' ? profile : null
    const apiBase = resolveApiBase(typeof record.apiBase === 'string' ? record.apiBase : undefined)
    const loaded = {
      apiBase,
      token: typeof record.token === 'string' ? record.token : null,
      refreshToken: typeof record.refreshToken === 'string' ? record.refreshToken : null,
      profile: validProfile,
    }
    if (apiBase !== record.apiBase) persisted(loaded)
    return loaded
  } catch {
    return empty
  }
}

function snapshot(state: AccountState): PersistedAccount {
  return { apiBase: state.apiBase, token: state.token, refreshToken: state.refreshToken, profile: state.profile }
}

export const useAccountStore = create<AccountState>((set, get) => ({
  ...load(),
  accountNotice: null,
  setApiBase: (apiBase) => {
    const next = forcesProductionApi() && isLocalApi(apiBase) ? PRODUCTION_API : apiBase
    set({ apiBase: next })
    persisted(snapshot(get()))
  },
  setSession: (token, profile, refreshToken) => {
    set({ token, profile, refreshToken, accountNotice: null })
    persisted(snapshot(get()))
  },
  setProfile: (profile) => {
    set({ profile })
    persisted(snapshot(get()))
  },
  setAccountNotice: (accountNotice) => set({ accountNotice }),
  signOut: () => {
    const { apiBase, refreshToken } = get()
    set({ apiBase, token: null, refreshToken: null, profile: null, accountNotice: null })
    persisted({ apiBase, token: null, refreshToken: null, profile: null })
    if (!refreshToken) return
    void fetch(`${apiBase.replace(/\/$/, '')}/api/auth/logout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    }).catch(() => undefined)
  },
}))

if (forcesProductionApi() && isLocalApi(useAccountStore.getState().apiBase)) {
  useAccountStore.getState().setApiBase(PRODUCTION_API)
}
