import type { ReactElement } from 'react'
import { AuthPanel } from '@renderer/pages/welcome/AuthPanel'
import { FeatureCarousel } from '@renderer/pages/welcome/FeatureCarousel'

export function WelcomeScreen(): ReactElement {
  return (
    <div className="grid h-full min-h-0 overflow-auto bg-[#0b0b0f] text-[#f4f6fb] lg:grid-cols-[minmax(0,1.15fr)_minmax(420px,0.85fr)] lg:overflow-hidden">
      <FeatureCarousel />
      <div className="min-h-0 overflow-auto px-5 py-6 sm:px-8 lg:px-10 lg:py-10">
        <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
          <header>
            <h1 className="text-3xl font-semibold text-white">Sign in to Clipora</h1>
            <p className="mt-2 text-sm leading-6 text-[#9aa3b8]">
              Welcome back to Clipora. Pick it up from where you left off.
            </p>
          </header>
          <AuthPanel />
        </div>
      </div>
    </div>
  )
}
