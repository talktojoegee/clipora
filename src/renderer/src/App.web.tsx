import { QueryClientProvider } from '@tanstack/react-query'
import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from 'react'
import { createHashRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router-dom'
import { ConnectionBanner } from '@renderer/components/ConnectionBanner'
import { appHome } from '@renderer/lib/app-paths'
import { queryClient } from '@renderer/lib/query-client'
import {
  LandingAboutPage,
  LandingDownloadPage,
  LandingFeaturesPage,
  LandingHomePage,
  LandingPricingPage,
  LandingSupportPage,
} from '@renderer/pages/landing/LandingPages'
import { MarketingShell } from '@renderer/pages/landing/MarketingShell'
import { MineSettingsPage } from '@renderer/pages/mine/MineSettingsPage'
import { MineShell } from '@renderer/pages/mine/MineShell'
import { MineWorkspace } from '@renderer/pages/mine/MineWorkspace'
import { ProfilePage } from '@renderer/pages/mine/ProfilePage'
import { SubscriptionPage } from '@renderer/pages/mine/SubscriptionPage'
import { TutorialPage } from '@renderer/pages/mine/TutorialPage'
import { WelcomeScreen } from '@renderer/pages/welcome/WelcomeScreen'
import { keepSession } from '@renderer/services/account-api'
import { useAccountStore } from '@renderer/stores/account-store'
import { useTabHistory } from '@renderer/stores/tab-history'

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

function SessionFrame({ children }: { children: ReactNode }): ReactNode {
  const refreshToken = useAccountStore((state) => state.refreshToken)
  const [sessionReady, setSessionReady] = useState(() => Boolean(useAccountStore.getState().token) || !useAccountStore.getState().refreshToken)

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

  if (!sessionReady) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <ConnectionBanner />
        <div className="grid min-h-0 flex-1 place-items-center bg-[#0b0b0f] text-sm text-[#9aa3b8]">Opening your account…</div>
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ConnectionBanner />
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  )
}

function GuestOnly(): ReactNode {
  const token = useAccountStore((state) => state.token)
  const location = useLocation()
  if (token) return <Navigate to={appHome()} replace state={{ from: location }} />
  return <Outlet />
}

function RequireAuth(): ReactNode {
  const token = useAccountStore((state) => state.token)
  const location = useLocation()
  if (!token) return <Navigate to="/signin" replace state={{ from: location }} />
  return <Outlet />
}

function AppRoot(): ReactNode {
  return (
    <SessionFrame>
      <Outlet />
    </SessionFrame>
  )
}

const router = createHashRouter([
  {
    element: <AppRoot />,
    children: [
      {
        element: <GuestOnly />,
        children: [
          {
            element: <MarketingShell />,
            children: [
              { index: true, element: <LandingHomePage /> },
              { path: 'features', element: <LandingFeaturesPage /> },
              { path: 'pricing', element: <LandingPricingPage /> },
              { path: 'about', element: <LandingAboutPage /> },
              { path: 'support', element: <LandingSupportPage /> },
              { path: 'download', element: <LandingDownloadPage /> },
              { path: 'signin', element: <WelcomeScreen /> },
            ],
          },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            path: 'app',
            element: <MineShell />,
            children: [
              { index: true, element: <MineWorkspace /> },
              { path: 'account', element: <ProfilePage /> },
              { path: 'subscription', element: <SubscriptionPage /> },
              { path: 'tutorial', element: <TutorialPage /> },
              { path: 'settings', element: <MineSettingsPage /> },
            ],
          },
        ],
      },
      { path: '/studio', element: <Navigate to={appHome()} replace /> },
      { path: '/editor', element: <Navigate to={appHome()} replace /> },
      { path: '/projects', element: <Navigate to={appHome()} replace /> },
      { path: '/runtime', element: <Navigate to={appHome()} replace /> },
      { path: '/creator', element: <Navigate to={appHome()} replace /> },
      { path: '/downloader', element: <Navigate to={appHome()} replace /> },
      { path: '/obs', element: <Navigate to={appHome()} replace /> },
      { path: '/mine', element: <Navigate to={appHome()} replace /> },
      { path: '/account', element: <Navigate to="/app/account" replace /> },
      { path: '/subscription', element: <Navigate to="/app/subscription" replace /> },
      { path: '/settings', element: <Navigate to="/app/settings" replace /> },
      { path: '/mine/settings', element: <Navigate to="/app/settings" replace /> },
      { path: '*', element: <Navigate to="/" replace /> },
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
