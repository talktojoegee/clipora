import { create } from 'zustand'
import type { AccountUser } from '@renderer/services/account-api'

const STORAGE = 'clipora-account'
const DEFAULT_API = 'http://127.0.0.1:4000'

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

function persisted(state: PersistedAccount): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(STORAGE, JSON.stringify(state))
}

function load(): PersistedAccount {
  const empty = { apiBase: DEFAULT_API, token: null, refreshToken: null, profile: null }
  if (typeof localStorage === 'undefined') return empty
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE) ?? '')
    if (!parsed || typeof parsed !== 'object') return empty
    const record = parsed as Partial<PersistedAccount>
    const profile = record.profile
    const validProfile = profile && typeof profile === 'object' && typeof profile.email === 'string' && typeof profile.id === 'string' ? profile : null
    return {
      apiBase: typeof record.apiBase === 'string' && record.apiBase ? record.apiBase : DEFAULT_API,
      token: typeof record.token === 'string' ? record.token : null,
      refreshToken: typeof record.refreshToken === 'string' ? record.refreshToken : null,
      profile: validProfile,
    }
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
    set({ apiBase })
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
