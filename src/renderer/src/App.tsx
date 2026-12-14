import { QueryClientProvider } from '@tanstack/react-query'
import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from 'react'
import { createHashRouter, Navigate, Outlet, RouterProvider, useNavigate } from 'react-router-dom'
import { ConnectionBanner } from '@renderer/components/ConnectionBanner'
import { queryClient } from '@renderer/lib/query-client'
import { FoundationPage } from '@renderer/pages/foundation/FoundationPage'
import { EditorPage } from '@renderer/pages/editor/EditorPage'
import { CreatorPage } from '@renderer/pages/mine/CreatorPage'
import { DownloaderPage } from '@renderer/pages/mine/DownloaderPage'
import { MineSettingsPage } from '@renderer/pages/mine/MineSettingsPage'
import { MineShell } from '@renderer/pages/mine/MineShell'
import { MineWorkspace } from '@renderer/pages/mine/MineWorkspace'
import { ObsPage } from '@renderer/pages/mine/ObsPage'
import { desktopNotify } from '@renderer/services/desktop-notify'
import { durationFromElement, placePreparedMedia } from '@renderer/services/import-videos'
import { ProfilePage } from '@renderer/pages/mine/ProfilePage'
import { SubscriptionPage } from '@renderer/pages/mine/SubscriptionPage'
import { TutorialPage } from '@renderer/pages/mine/TutorialPage'
import { ProjectsPage } from '@renderer/pages/projects/ProjectsPage'
import { WelcomeScreen } from '@renderer/pages/welcome/WelcomeScreen'
import { keepSession } from '@renderer/services/account-api'
import { startScheduleRunner } from '@renderer/services/schedule-runner'
import { useAccountStore } from '@renderer/stores/account-store'
import { useMineStore } from '@renderer/stores/mine-store'
import { useTabHistory } from '@renderer/stores/tab-history'

const maxAutoMineMs = 5 * 3_600_000 + 59 * 60_000

interface BoundaryState {
  error: Error | null
}

class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(error, info.componentStack)
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <main className="grid h-full place-items-center bg-background px-6 text-foreground">
          <section className="max-w-md rounded-lg border border-border bg-panel p-6">
            <h1 className="text-lg font-semibold">Clipora hit a problem</h1>
            <p className="mt-2 text-sm text-muted">{this.state.error.message}</p>
            <button
              type="button"
              className="mt-5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white"
              onClick={() => this.setState({ error: null })}
            >
              Try again
            </button>
          </section>
        </main>
      )
    }

    return this.props.children
  }
}

function AppFrame(): ReactNode {
  const navigate = useNavigate()
  const token = useAccountStore((state) => state.token)
  const refreshToken = useAccountStore((state) => state.refreshToken)
  const [sessionReady, setSessionReady] = useState(() => Boolean(useAccountStore.getState().token) || !useAccountStore.getState().refreshToken)
  useEffect(() => startScheduleRunner(), [])
  useEffect(() => {
    const api = window.clipora
    if (!api) return
    return api.obs.onRecordingStopped((event) => {
      void (async () => {
        const prefsResult = await api.preferences.get()
        if (!prefsResult.ok || !prefsResult.data.watchRecordings) return
        const prefs = prefsResult.data
        const prepared = await api.media.prepare({ paths: [event.path] })
        if (!prepared.ok) return
        const file = prepared.data[0]
        if (!file) return
        const durationMs = file.durationMs ?? (await durationFromElement(file.url))
        const mine = useMineStore.getState()
        mine.setCategory('Auto-Detect')
        mine.setMinSec(prefs.recordingMinSec)
        mine.setMaxSec(prefs.recordingMaxSec)
        mine.setClipCount(prefs.defaultClipCount)
        mine.setLanguage(prefs.language)
        mine.rememberSource({
          id: file.id,
          name: file.name,
          path: file.path,
          url: file.url,
          durationMs,
          peaks: file.peaks,
        })
        navigate('/')
        await placePreparedMedia({ ...file, durationMs })
        await desktopNotify('Recording ready', `${file.name} is open in Clipora.`)
        if (prefs.recordingReadyAction === 'auto-mine') {
          if (durationMs > maxAutoMineMs) {
            mine.setNotice('That recording is longer than 5:59:00, so automatic Mine did not start.')
          } else {
            await desktopNotify('Preparing clips', 'Clipora is loading this recording for clipping.')
            mine.mine('nuggets')
            await desktopNotify('Ready to cut', 'Clips are ready. Start cutting from Home.')
          }
        } else {
          mine.setNotice('Recording ready on Home. Press Mine when you want clips.')
          await desktopNotify('Ready to cut', 'Recording is open. Press Mine when you want to start cutting.')
        }
      })()
    })
  }, [navigate])
  useEffect(() => {
    if (!refreshToken) {
      setSessionReady(true)
      return
    }
    let alive = true
    const tick = (): void => {
      void keepSession().finally(() => {
        if (alive) setSessionReady(true)
      })
    }
    tick()
    const timer = window.setInterval(tick, 30 * 60 * 1000)
    window.addEventListener('focus', tick)
    return () => {
      alive = false
      window.clearInterval(timer)
      window.removeEventListener('focus', tick)
    }
  }, [refreshToken])
  return (
    <div className="flex h-full min-h-0 flex-col">
      <ConnectionBanner />
      <div className="min-h-0 flex-1">
        {!sessionReady ? (
          <div className="grid h-full place-items-center bg-[#0b0b0f] text-sm text-[#9aa3b8]">Opening your account…</div>
        ) : token ? <Outlet /> : <WelcomeScreen />}
      </div>
    </div>
  )
}

const router = createHashRouter([
  {
    element: <AppFrame />,
    children: [
      {
        path: '/',
        element: <MineShell />,
        children: [
          { index: true, element: <MineWorkspace /> },
          { path: 'creator', element: <CreatorPage /> },
          { path: 'downloader', element: <DownloaderPage /> },
          { path: 'account', element: <ProfilePage /> },
          { path: 'subscription', element: <SubscriptionPage /> },
          { path: 'tutorial', element: <TutorialPage /> },
          { path: 'settings', element: <MineSettingsPage /> },
          { path: 'obs', element: <ObsPage /> },
        ],
      },
      { path: '/studio', element: <EditorPage /> },
      { path: '/editor', element: <Navigate to="/studio" replace /> },
      { path: '/projects', element: <ProjectsPage /> },
      { path: '/runtime', element: <FoundationPage /> },
      { path: '/mine', element: <Navigate to="/" replace /> },
      { path: '/sermon', element: <Navigate to="/" replace /> },
      { path: '/mine/sermon', element: <Navigate to="/" replace /> },
      { path: '/mine/downloader', element: <Navigate to="/downloader" replace /> },
      { path: '/mine/settings', element: <Navigate to="/settings" replace /> },
    ],
  },
])

useTabHistory.getState().record(router.state.location.pathname)
router.subscribe((state) => {
  useTabHistory.getState().record(state.location.pathname)
})

export function App(): ReactNode {
  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </AppErrorBoundary>
  )
}
