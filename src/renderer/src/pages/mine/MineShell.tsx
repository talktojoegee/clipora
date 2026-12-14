import {
  Clapperboard,
  Clock,
  Coins,
  CreditCard,
  FolderOpen,
  House,
  LogIn,
  LogOut,
  Phone,
  Settings,
  UserRound,
  X,
} from 'lucide-react'
import { useEffect, useState, type ReactElement, type ReactNode } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { appHome, appPath } from '@renderer/lib/app-paths'
import { cn } from '@renderer/lib/utils'
import { isWebSurface } from '@renderer/lib/platform'
import { AppToasts } from '@renderer/components/AppToasts'
import { TabBack } from '@renderer/components/TabBack'
import { accountOrigin, accountRequest } from '@renderer/services/account-api'
import { useAccountStore } from '@renderer/stores/account-store'
import { useMineStore } from '@renderer/stores/mine-store'
import { useToastStore } from '@renderer/stores/toast-store'

const web = isWebSurface()

const links = [
  { to: appPath('/'), label: 'Home', icon: House, end: true },
  { to: appPath('/account'), label: 'Profile', icon: UserRound, end: false },
  { to: appPath('/subscription'), label: 'Subscription', icon: CreditCard, end: false },
  { to: appPath('/settings'), label: 'Settings', icon: Settings, end: false },
  ...(web
    ? []
    : [
        { to: '/studio', label: 'Studio', icon: Clapperboard, end: true },
        { to: '/projects', label: 'Projects', icon: FolderOpen, end: true },
      ]),
]

const tourSteps = web
  ? [
      'Paste a YouTube link, or switch to Local file and choose a video from this device.',
      'Pick the kind of talk. Auto-Detect keeps the clip names as parts.',
      'Set the shortest and longest nugget. The menus are the lengths you can mine.',
      'Choose how many nuggets to pull from the full length.',
      'Mine. Finished clips land in Active and History. Open Clipora Desktop when you want Studio.',
    ]
  : [
      'Paste a YouTube link, or switch to Local file and choose a video on this Mac.',
      'Pick the kind of talk. Auto-Detect keeps the clip names as parts.',
      'Set the shortest and longest nugget. The menus are the lengths you can mine.',
      'Choose how many nuggets to pull from the full length.',
      'Mine. A local file opens in Studio. A link is scanned for length and captions, and is not downloaded.',
    ]

function savedLabel(ms: number): string {
  const hours = Math.floor(ms / 3_600_000)
  const minutes = Math.floor((ms % 3_600_000) / 60_000)
  return `${hours} HOURS ${minutes} MIN`
}

export function MineShell(): ReactElement {
  const navigate = useNavigate()
  const credits = useMineStore((state) => state.credits)
  const timeSavedMs = useMineStore((state) => state.timeSavedMs)
  const tourStep = useMineStore((state) => state.tourStep)
  const supportOpen = useMineStore((state) => state.supportOpen)
  const startTour = useMineStore((state) => state.startTour)
  const advanceTour = useMineStore((state) => state.advanceTour)
  const setSupportOpen = useMineStore((state) => state.setSupportOpen)
  const logout = useMineStore((state) => state.logout)
  const token = useAccountStore((state) => state.token)
  const profile = useAccountStore((state) => state.profile)
  const setProfile = useAccountStore((state) => state.setProfile)
  const accountBalance = profile?.creditBalance
  const balance = token && accountBalance != null ? accountBalance : credits
  const balanceLabel = token
    ? `${balance} account credits`
    : web
      ? `${balance} credits in this browser`
      : `${balance} credits on this Mac`
  const planName = !token ? 'Sign in' : profile?.planName || (profile?.plan && profile.plan !== 'none' ? profile.plan.slice(0, 1).toUpperCase() + profile.plan.slice(1) : 'No plan')
  const [supportConnected, setSupportConnected] = useState(false)
  const apiBase = useAccountStore((state) => state.apiBase)

  useEffect(() => {
    const origin = accountOrigin(apiBase)
    if (!origin) return
    let alive = true
    void fetch(`${origin}/api/support`)
      .then((response) => response.json())
      .then((payload: { ok?: boolean; data?: { connected?: boolean } }) => {
        if (alive) setSupportConnected(Boolean(payload?.ok && payload.data?.connected === true))
      })
      .catch(() => {
        if (alive) setSupportConnected(false)
      })
    return () => {
      alive = false
    }
  }, [apiBase])

  useEffect(() => {
    if (!token || !profile) return
    let alive = true
    void accountRequest<{ balance: number }>('/api/me/credits')
      .then((data) => {
        if (!alive || typeof data.balance !== 'number') return
        const current = useAccountStore.getState().profile
        if (current) setProfile({ ...current, creditBalance: data.balance })
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [token, profile?.id, setProfile])

  useEffect(() => {
    if (web) return
    const desktop = window.clipora
    if (!desktop?.app.onToast) return
    return desktop.app.onToast((payload) => {
      useToastStore.getState().push(payload.title, payload.body)
    })
  }, [])

  async function contactSupport(): Promise<void> {
    if (!supportConnected) {
      setSupportOpen(true)
      return
    }
    const desktop = window.clipora
    if (desktop?.app.openSupport) {
      const result = await desktop.app.openSupport({ apiBase })
      if (!result.ok) setSupportOpen(true)
      return
    }
    const origin = accountOrigin(apiBase)
    if (!origin) {
      setSupportOpen(true)
      return
    }
    window.open(`${origin}/api/support/whatsapp`, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="flex h-full bg-[#070b16] text-[#f4f6fb]">
      <aside className={cn('flex w-[228px] shrink-0 flex-col border-r border-white/6 bg-[#090d18]', web ? 'pt-6' : 'pt-12')}>
        <button type="button" className="flex items-center gap-2 px-4 pb-5 text-left" onClick={() => navigate(appHome())}>
          <span className="grid size-7 place-items-center rounded-lg bg-primary text-sm font-black text-white">C</span>
          <span className="text-sm font-semibold tracking-wide">Clipora</span>
        </button>
        <nav className="flex flex-1 flex-col gap-0.5 px-3" aria-label="Main">
          {links.map((link) => {
            const Icon = link.icon
            return (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 rounded-xl border border-transparent px-3 py-2 text-[13px] text-[#9aa3b8] transition duration-200 ease-out hover:bg-white/[0.04] hover:text-white',
                    isActive && 'border-primary/50 bg-primary/15 text-white',
                  )
                }
              >
                <Icon className="size-4" />
                <span className="flex-1">{link.label}</span>
              </NavLink>
            )
          })}
        </nav>
        <div className="space-y-3 px-3 pb-4">
          <button
            type="button"
            className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-left text-xs text-[#9aa3b8] hover:bg-white/6"
            onClick={() => void contactSupport()}
          >
            <Phone className="size-4 text-primary" />
            <span>
              <span className="block text-sm text-white">Contact Support</span>
              {supportConnected ? 'WhatsApp' : 'Support is not connected'}
            </span>
          </button>
          <div className="rounded-xl border border-white/8 bg-[#101624] p-3">
            <div className="flex items-center justify-between gap-2">
              {token ? (
                <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold text-white">{planName}</span>
              ) : (
                <button type="button" className="cursor-pointer rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold text-white" onClick={() => navigate(web ? '/signin' : appPath('/account'))}>
                  Sign in
                </button>
              )}
              <span className="text-right text-xs text-[#c5ccda]">{token ? `${profile?.creditBalance ?? 0} credits` : 'Log in for your plan'}</span>
            </div>
            <button
              type="button"
              className="mt-3 h-8 w-full rounded-lg border border-white/10 text-xs text-white hover:bg-white/6"
              onClick={() => navigate(`${appPath('/account')}?section=subscription`)}
            >
              Manage Plan
            </button>
          </div>
          <button
            type="button"
            className="flex cursor-pointer items-center gap-2 px-2 text-sm text-[#9aa3b8] hover:text-white"
            onClick={() => {
              if (!token) {
                navigate(web ? '/signin' : appPath('/account'))
                return
              }
              useAccountStore.getState().signOut()
              logout()
              navigate(web ? '/signin' : appPath('/account'))
            }}
          >
            {token ? <LogOut className="size-4" /> : <LogIn className="size-4" />}
            {token ? 'Logout' : 'Log in'}
          </button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className={cn('flex h-14 shrink-0 items-center justify-between border-b border-white/6 px-6', !web && 'drag-region')}>
          <div className={cn('flex min-w-0 items-center gap-4', !web && 'no-drag pl-16')}>
            <TabBack />
            <p className="truncate text-[11px] tracking-[0.16em] text-[#8b93a7]">
            <Clock className="mr-2 inline size-3.5 text-primary" />
            TIME SAVED WITH CLIPORA
            <span className="ml-3 font-semibold text-white">{savedLabel(timeSavedMs)}</span>
          </p>
          </div>
          <div className={cn('flex items-center gap-2', !web && 'no-drag')}>
            {token || balance < 15 ? (
              <button
                type="button"
                className="h-8 rounded-full border border-primary/50 bg-primary/15 px-3 text-xs font-medium text-white transition duration-200 hover:bg-primary/25"
                onClick={() => navigate(`${appPath('/account')}?section=credits`)}
              >
                Top up
              </button>
            ) : null}
            <button
              type="button"
              className="h-8 rounded-full border border-white/10 px-3 text-xs text-[#d5dbea] hover:bg-white/6"
              onClick={() => {
                navigate(appHome())
                startTour()
              }}
            >
              Take Tour
            </button>
            <button
              type="button"
              className="flex h-8 items-center gap-1 rounded-full bg-[#141b2c] px-3 text-sm font-semibold text-primary"
              aria-label={balanceLabel}
              onClick={() => navigate(`${appPath('/account')}?section=credits`)}
            >
              <Coins className="size-3.5" />
              {balance}
            </button>
          </div>
        </header>
        <main className="min-h-0 flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>
      {tourStep != null ? (
        <div className="fixed bottom-6 left-1/2 z-40 w-[420px] -translate-x-1/2 rounded-2xl border border-white/10 bg-[#121826] p-4 shadow-2xl">
          <p className="text-xs tracking-wide text-primary">Step {tourStep + 1} of {tourSteps.length}</p>
          <p className="mt-2 text-sm leading-6 text-[#d5dbea]">{tourSteps[tourStep]}</p>
          <button type="button" className="mt-3 h-8 rounded-lg bg-primary px-3 text-xs font-semibold text-white" onClick={advanceTour}>
            {tourStep === tourSteps.length - 1 ? 'Done' : 'Next'}
          </button>
        </div>
      ) : null}
      {supportOpen ? (
        <Dialog title="Contact Support" onClose={() => setSupportOpen(false)}>
          {supportConnected ? 'WhatsApp could not be opened from here.' : 'Support is not connected. There is no inbox or phone line in this build.'}
        </Dialog>
      ) : null}
      <AppToasts />
    </div>
  )
}

function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }): ReactElement {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-6">
      <section className="w-full max-w-md rounded-2xl border border-white/10 bg-[#121826] p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">{title}</h2>
          <button type="button" aria-label="Close" className="rounded-md p-1 text-[#9aa3b8] hover:bg-white/6" onClick={onClose}>
            <X className="size-4" />
          </button>
        </div>
        <p className="mt-3 text-sm leading-6 text-[#c5ccda]">{children}</p>
      </section>
    </div>
  )
}

export function MineCard({ children, className }: { children: ReactNode; className?: string }): ReactElement {
  return <section className={cn('rounded-2xl border border-white/8 bg-[#121826] p-5', className)}>{children}</section>
}
