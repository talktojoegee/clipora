import { UserRound } from 'lucide-react'
import { useEffect, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Preferences } from '@shared/schemas/ipc'
import { Switch } from '@renderer/pages/mine/creator-controls'
import { MineCard } from '@renderer/pages/mine/MineShell'
import { appPath } from '@renderer/lib/app-paths'
import { isWebSurface } from '@renderer/lib/platform'
import { desktopNotify } from '@renderer/services/desktop-notify'
import { getDesktop, unwrap } from '@renderer/services/desktop'
import { useAccountStore } from '@renderer/stores/account-store'
import { durationChoices, useMineStore } from '@renderer/stores/mine-store'
import { cn } from '@renderer/lib/utils'

const maxAutoMineMs = 5 * 3_600_000 + 59 * 60_000

function RadioRow({
  checked,
  label,
  onChange,
  children,
}: {
  checked: boolean
  label: string
  onChange: () => void
  children?: ReactElement | null
}): ReactElement {
  return (
    <label className="flex cursor-pointer items-start gap-2.5">
      <input type="radio" className="mt-1 accent-primary" checked={checked} onChange={onChange} />
      <span className="min-w-0">
        <span className="block text-sm text-[#e8eaf2]">{label}</span>
        {children}
      </span>
    </label>
  )
}

function WebSettingsPage(): ReactElement {
  const navigate = useNavigate()
  const profile = useAccountStore((state) => state.profile)
  const token = useAccountStore((state) => state.token)
  const language = useMineStore((state) => state.language)
  const clipCount = useMineStore((state) => state.clipCount)
  const setLanguage = useMineStore((state) => state.setLanguage)
  const setClipCount = useMineStore((state) => state.setClipCount)
  const email = profile?.email ?? null

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 px-8 py-10 pb-16">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="mt-1 text-sm text-[#9aa3b8]">Account and cutting defaults for Clipora on the web. Studio, OBS, and local projects stay in the desktop app.</p>
      </div>

      <MineCard className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Account Profile</h2>
          <p className="mt-1 text-xs text-[#8b93a7]">Currently logged in user identity.</p>
        </div>
        {token && email ? (
          <button
            type="button"
            className="inline-flex max-w-full items-center gap-2 rounded-full border border-primary/55 bg-primary/10 px-3 py-1.5 text-xs text-[#f6d7c8]"
            onClick={() => navigate(appPath('/account'))}
          >
            <UserRound className="size-3.5 shrink-0" />
            <span className="truncate">{email}</span>
          </button>
        ) : (
          <button type="button" className="h-9 rounded-full border border-white/15 px-3 text-xs" onClick={() => navigate(appPath('/account'))}>
            Sign in
          </button>
        )}
      </MineCard>

      <MineCard>
        <h2 className="text-sm font-semibold">Cutting defaults</h2>
        <p className="mt-1 text-xs text-[#8b93a7]">These apply the next time you open Home in this browser.</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="text-xs text-[#9aa3b8]">
            Language
            <input
              value={language}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#0c1018] px-3 text-sm text-white outline-none focus:border-primary/70"
              onChange={(event) => setLanguage(event.target.value)}
              onBlur={() => setLanguage(language.trim() || 'English')}
            />
          </label>
          <label className="text-xs text-[#9aa3b8]">
            Default clip count
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={12}
              value={clipCount}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#0c1018] px-3 text-sm text-white outline-none focus:border-primary/70"
              onChange={(event) => setClipCount(Math.min(12, Math.max(1, Number(event.target.value) || 1)))}
            />
          </label>
        </div>
        <p className="mt-4 text-xs leading-5 text-[#8b93a7]">
          Captions on pulled clips are requested when you start a cut. Timeline editing and Studio captions are available in Clipora Desktop.
        </p>
      </MineCard>
    </div>
  )
}

export function MineSettingsPage(): ReactElement {
  if (isWebSurface()) return <WebSettingsPage />
  return <DesktopSettingsPage />
}

function DesktopSettingsPage(): ReactElement {
  const navigate = useNavigate()
  const profile = useAccountStore((state) => state.profile)
  const token = useAccountStore((state) => state.token)
  const setLanguage = useMineStore((state) => state.setLanguage)
  const setClipCount = useMineStore((state) => state.setClipCount)

  const [prefs, setPrefs] = useState<Preferences | null>(null)
  const [obsPassword, setObsPassword] = useState('')
  const [obsMessage, setObsMessage] = useState('Waiting for OBS. Turn on the WebSocket server in OBS.')
  const [obsConnected, setObsConnected] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const desktop = getDesktop()
        const next = await unwrap(await desktop.preferences.get())
        const password = await unwrap(await desktop.settings.getObsPassword())
        if (!alive) return
        setPrefs(next)
        setObsPassword(password.value)
        setLanguage(next.language)
        setClipCount(next.defaultClipCount)
        const status = await unwrap(await desktop.obs.status())
        if (!alive) return
        setObsConnected(status.connected)
        setObsMessage(
          status.connected
            ? `Connected · OBS ${status.obsVersion ?? 'unknown'}${status.recordDirectory ? ` · ${status.recordDirectory}` : ''}`
            : status.message || 'Waiting for OBS. Turn on the WebSocket server in OBS.',
        )
      } catch (cause) {
        if (alive) setError(cause instanceof Error ? cause.message : 'Settings could not be loaded.')
      }
    })()
    return () => {
      alive = false
    }
  }, [setClipCount, setLanguage])

  async function patchPrefs(patch: Partial<Preferences>): Promise<Preferences> {
    const desktop = getDesktop()
    const next = await unwrap(await desktop.preferences.set(patch))
    setPrefs(next)
    if (patch.language != null) setLanguage(patch.language)
    if (patch.defaultClipCount != null) setClipCount(patch.defaultClipCount)
    if (patch.openAtLogin != null || patch.watchRecordings != null) {
      const openAtLogin = patch.openAtLogin ?? next.openAtLogin
      await unwrap(await desktop.app.setLoginItem({ openAtLogin }))
    }
    if (patch.watchRecordings != null) {
      await unwrap(await desktop.obs.setOptions({ openStudioOnStop: patch.watchRecordings }))
    }
    return next
  }

  async function testObsConnection(): Promise<void> {
    if (!prefs) return
    setBusy(true)
    setError(null)
    try {
      const desktop = getDesktop()
      const obsHost = prefs.obsHost.trim() || '127.0.0.1'
      const obsPort = Number.isFinite(prefs.obsPort) ? Math.min(65535, Math.max(1, prefs.obsPort)) : 4455
      const saved = await patchPrefs({ obsHost, obsPort })
      await unwrap(await desktop.settings.setObsPassword({ value: obsPassword }))
      const status = await unwrap(
        await desktop.obs.connect({
          host: saved.obsHost,
          port: saved.obsPort,
          password: obsPassword,
        }),
      )
      await unwrap(await desktop.obs.setOptions({ openStudioOnStop: prefs.watchRecordings }))
      setObsConnected(status.connected)
      setObsMessage(
        status.connected
          ? `Connected · OBS ${status.obsVersion ?? 'unknown'}`
          : 'Waiting for OBS. Turn on the WebSocket server in OBS.',
      )
      setNote(status.connected ? 'OBS accepted the connection.' : null)
    } catch (cause) {
      setObsConnected(false)
      setObsMessage(cause instanceof Error ? cause.message : 'OBS could not be reached.')
      setError(cause instanceof Error ? cause.message : 'OBS could not be reached.')
    } finally {
      setBusy(false)
    }
  }

  if (!prefs) {
    return (
      <div className="mx-auto max-w-3xl px-8 py-10">
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="mt-2 text-sm text-[#9aa3b8]">{error ?? 'Loading settings…'}</p>
      </div>
    )
  }

  const email = profile?.email ?? null

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 px-8 py-10 pb-16">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="mt-1 text-sm text-[#9aa3b8]">Manage your account credentials and application preferences.</p>
      </div>

      {note ? <p className="rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-[#f0d2c4]">{note}</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}

      <MineCard className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Account Profile</h2>
          <p className="mt-1 text-xs text-[#8b93a7]">Currently logged in user identity.</p>
        </div>
        {token && email ? (
          <button
            type="button"
            className="inline-flex max-w-full items-center gap-2 rounded-full border border-primary/55 bg-primary/10 px-3 py-1.5 text-xs text-[#f6d7c8]"
            onClick={() => navigate(appPath('/account'))}
          >
            <UserRound className="size-3.5 shrink-0" />
            <span className="truncate">{email}</span>
          </button>
        ) : (
          <button type="button" className="h-9 rounded-full border border-white/15 px-3 text-xs" onClick={() => navigate(appPath('/account'))}>
            Sign in
          </button>
        )}
      </MineCard>

      <MineCard>
        <h2 className="text-sm font-semibold">Recordings from OBS and vMix</h2>
        <p className="mt-1 text-xs leading-5 text-[#8b93a7]">
          When this is on, Clipora starts when the computer starts and waits in the tray. You stay signed in to the app. Stopping a
          recording opens that file here. The original file stays where OBS or vMix saved it.
        </p>

        <div className="mt-4">
          <Switch
            on={prefs.watchRecordings}
            label="Watch my recordings"
            onChange={(watchRecordings) => {
              void patchPrefs({
                watchRecordings,
                openAtLogin: watchRecordings ? true : prefs.openAtLogin,
              }).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Could not save.'))
            }}
          />
        </div>

        <div className="mt-5">
          <p className="text-xs font-medium uppercase tracking-wide text-[#9aa3b8]">Where the service is recorded</p>
          <div className="mt-2 grid gap-2">
            <RadioRow checked={prefs.recordingSource === 'obs'} label="OBS" onChange={() => void patchPrefs({ recordingSource: 'obs' })} />
            <RadioRow checked={prefs.recordingSource === 'vmix'} label="vMix" onChange={() => void patchPrefs({ recordingSource: 'vmix' })} />
          </div>
          {prefs.recordingSource === 'vmix' ? (
            <p className="mt-2 text-xs leading-5 text-[#8b93a7]">
              vMix does not use the OBS WebSocket. Clipora can still open a recording you import. Live watch for vMix is not connected yet.
            </p>
          ) : null}
        </div>

        <div className="mt-5">
          <p className="text-xs font-medium uppercase tracking-wide text-[#9aa3b8]">When the recording is ready</p>
          <div className="mt-2 grid gap-2">
            <RadioRow
              checked={prefs.recordingReadyAction === 'wait'}
              label="Wait for me to press Mine"
              onChange={() => void patchPrefs({ recordingReadyAction: 'wait' })}
            />
            <RadioRow
              checked={prefs.recordingReadyAction === 'auto-mine'}
              label="Start Mine automatically"
              onChange={() => void patchPrefs({ recordingReadyAction: 'auto-mine' })}
            >
              <span className="mt-1 block text-xs leading-5 text-[#8b93a7]">
                Automatic Mine still checks your plan and credits before it spends anything. A service that is longer than 5:59:00 will not
                start.
              </span>
            </RadioRow>
          </div>
        </div>

        <div className="mt-5">
          <p className="text-xs font-medium uppercase tracking-wide text-[#9aa3b8]">Each clip should be</p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <label className="text-[10px] font-medium uppercase tracking-wide text-[#9aa3b8]">
              Shortest
              <select
                className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#0c1018] px-3 text-sm text-white outline-none"
                value={prefs.recordingMinSec}
                onChange={(event) => {
                  const recordingMinSec = Number(event.target.value)
                  void patchPrefs({
                    recordingMinSec,
                    recordingMaxSec: Math.max(prefs.recordingMaxSec, recordingMinSec),
                  })
                }}
              >
                {durationChoices.map((choice) => (
                  <option key={choice.sec} value={choice.sec}>
                    {choice.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-[10px] font-medium uppercase tracking-wide text-[#9aa3b8]">
              Longest
              <select
                className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#0c1018] px-3 text-sm text-white outline-none"
                value={prefs.recordingMaxSec}
                onChange={(event) => {
                  const recordingMaxSec = Number(event.target.value)
                  void patchPrefs({
                    recordingMaxSec,
                    recordingMinSec: Math.min(prefs.recordingMinSec, recordingMaxSec),
                  })
                }}
              >
                {durationChoices.map((choice) => (
                  <option key={choice.sec} value={choice.sec}>
                    {choice.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="mt-2 text-xs leading-5 text-[#8b93a7]">
            These lengths are used when a recording arrives, including when Clipora starts automatically. Opening the app yourself keeps
            the lengths already on Home.
          </p>
        </div>

        {prefs.recordingSource === 'obs' ? (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,0.7fr)] gap-3">
              <label className="text-[10px] font-medium uppercase tracking-wide text-[#9aa3b8]">
                Server IP
                <input
                  value={prefs.obsHost}
                  placeholder="127.0.0.1"
                  className="mt-1.5 h-11 w-full rounded-xl border border-white/10 bg-[#0c1018] px-3 text-sm outline-none focus:border-primary/70"
                  onChange={(event) => setPrefs({ ...prefs, obsHost: event.target.value })}
                  onBlur={() => {
                    const obsHost = prefs.obsHost.trim() || '127.0.0.1'
                    void patchPrefs({ obsHost }).catch((cause: unknown) =>
                      setError(cause instanceof Error ? cause.message : 'Could not save.'),
                    )
                  }}
                />
              </label>
              <label className="text-[10px] font-medium uppercase tracking-wide text-[#9aa3b8]">
                Port
                <input
                  value={String(prefs.obsPort)}
                  inputMode="numeric"
                  placeholder="4455"
                  className="mt-1.5 h-11 w-full rounded-xl border border-white/10 bg-[#0c1018] px-3 text-sm outline-none focus:border-primary/70"
                  onChange={(event) => {
                    const digits = event.target.value.replace(/\D/g, '').slice(0, 5)
                    const obsPort = digits ? Number(digits) : 4455
                    setPrefs({ ...prefs, obsPort: Math.min(65535, Math.max(1, obsPort)) })
                  }}
                  onBlur={() => {
                    const obsPort = Number.isFinite(prefs.obsPort) ? Math.min(65535, Math.max(1, prefs.obsPort)) : 4455
                    void patchPrefs({ obsPort }).catch((cause: unknown) =>
                      setError(cause instanceof Error ? cause.message : 'Could not save.'),
                    )
                  }}
                />
              </label>
            </div>

            <label className="block text-[10px] font-medium uppercase tracking-wide text-[#9aa3b8]">
              Server password
              <input
                type="password"
                value={obsPassword}
                autoComplete="off"
                placeholder="Leave blank if OBS has no password"
                className="mt-1.5 h-11 w-full rounded-xl border border-white/10 bg-[#0c1018] px-3 text-sm outline-none focus:border-primary/70"
                onChange={(event) => setObsPassword(event.target.value)}
                onBlur={() => {
                  void getDesktop()
                    .settings.setObsPassword({ value: obsPassword })
                    .then((result) => {
                      if (!result.ok) setError(result.error.message)
                    })
                }}
              />
            </label>

            <p className="text-xs leading-5 text-[#8b93a7]">
              In OBS: Tools → WebSocket Server Settings → turn on <span className="text-[#c5ccda]">Enable WebSocket server</span> → click{' '}
              <span className="text-[#c5ccda]">Apply</span> (required). On this Mac use <span className="text-[#c5ccda]">127.0.0.1</span> and
              the Server Port from Show Connect Info. Paste Server Password here, or leave blank if authentication is off. Showing Connect
              Info alone does not start the server — Apply must be on, and the port must be listening.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={busy}
                className="h-10 rounded-xl border border-white/20 px-4 text-sm disabled:opacity-50"
                onClick={() => void testObsConnection()}
              >
                Test connection
              </button>
              <p className={cn('text-xs', obsConnected ? 'text-success' : 'text-[#8b93a7]')}>{obsMessage}</p>
            </div>
          </div>
        ) : null}
      </MineCard>

      <MineCard>
        <h2 className="text-sm font-semibold">System Preferences</h2>
        <p className="mt-1 text-xs text-[#8b93a7]">Defaults for this Mac. They apply the next time you open Home or start watching recordings.</p>

        <div className="mt-4">
          <Switch
            on={prefs.openAtLogin}
            label="Open Clipora when this Mac starts"
            onChange={(openAtLogin) => {
              void patchPrefs({ openAtLogin }).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Could not save.'))
            }}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="text-xs text-[#9aa3b8]">
            Language
            <input
              value={prefs.language}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#0c1018] px-3 text-sm text-white outline-none focus:border-primary/70"
              onChange={(event) => setPrefs({ ...prefs, language: event.target.value })}
              onBlur={() => {
                void patchPrefs({ language: prefs.language.trim() || 'English' })
              }}
            />
          </label>
          <label className="text-xs text-[#9aa3b8]">
            Default clip count
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={12}
              value={prefs.defaultClipCount}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#0c1018] px-3 text-sm text-white outline-none focus:border-primary/70"
              onChange={(event) => {
                const defaultClipCount = Math.min(12, Math.max(1, Number(event.target.value) || 1))
                setPrefs({ ...prefs, defaultClipCount })
              }}
              onBlur={() => {
                void patchPrefs({ defaultClipCount: prefs.defaultClipCount })
              }}
            />
          </label>
        </div>

        <p className="mt-4 text-xs leading-5 text-[#8b93a7]">
          Captions on pulled clips are requested when you start a cut. Studio captions are typed on the timeline.
          Thumbnail generation uses the PoYo key saved on the account server. Automatic Clipora from a recording uses local credits on this Mac when you are not signed in, and
          skips files longer than {Math.floor(maxAutoMineMs / 3_600_000)}:59:00.
        </p>

        <button
          type="button"
          className="mt-4 h-10 rounded-xl border border-white/20 px-4 text-sm"
          onClick={() => {
            void desktopNotify('Clipora', 'Recording started in OBS. The file will open here when you stop.')
          }}
        >
          Send test notification
        </button>
        <p className="mt-2 text-xs leading-5 text-[#8b93a7]">
          Shows an in-app alert at the bottom right. System notifications also need OS permission (macOS: System Settings → Notifications; Windows: Settings →
          System → Notifications). A signed build is recommended for reliable OS alerts.
        </p>
      </MineCard>
    </div>
  )
}
