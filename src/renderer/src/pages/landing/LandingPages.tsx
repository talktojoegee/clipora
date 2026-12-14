import { useEffect, useState, type ReactElement } from 'react'
import { Link } from 'react-router-dom'
import { accountRequest, type AccountCreditPack, type AccountPlan } from '@renderer/services/account-api'
import { HeroStage } from '@renderer/pages/landing/HeroStage'
import {
  aboutPoints,
  featureBlocks,
  planPoints,
  siteConfig,
  trustItems,
} from '@renderer/pages/landing/landing-content'

function naira(cents: number): string {
  const digits = cents % 100 === 0 ? 0 : 2
  return `₦${(cents / 100).toLocaleString('en-NG', { minimumFractionDigits: digits, maximumFractionDigits: 2 })}`
}

function annualAmount(plan: AccountPlan): number {
  if (typeof plan.annualPriceCents === 'number') return plan.annualPriceCents
  const discount = Math.min(90, Math.max(0, Math.round(plan.annualDiscountPercent ?? 0)))
  return Math.round((plan.priceCents * 12 * (100 - discount)) / 100)
}

function FlameLabel({ children }: { children: string }): ReactElement {
  return (
    <p className="inline-flex items-center gap-2 text-sm font-medium" style={{ color: 'var(--flame)' }}>
      <span className="size-1.5 rounded-full" style={{ background: 'var(--flame)' }} aria-hidden="true" />
      {children}
    </p>
  )
}

export function LandingHomePage(): ReactElement {
  return (
    <>
      <section className="relative">
        <div className="mx-auto max-w-6xl px-5 pb-10 pt-14 md:px-8 md:pt-16">
          <p className="rise display text-5xl md:text-7xl" style={{ color: 'var(--ink)' }}>
            {siteConfig.name}
          </p>
          <h1 className="rise-delay mt-5 max-w-3xl text-3xl font-medium leading-[1.15] md:text-5xl" style={{ color: 'var(--ink)' }}>
            {siteConfig.tagline}
          </h1>
          <p className="rise-delay-2 mt-5 max-w-xl text-base leading-7 md:text-lg" style={{ color: 'var(--muted)' }}>
            Pull nuggets from a YouTube link or a file on this computer, shape them in Studio, and save the finished cut locally.
          </p>
          <div className="rise-delay-2 mt-8 flex flex-wrap gap-3">
            <Link to="/download" className="btn-primary">
              Download — Mac & Windows
            </Link>
            <Link to="/pricing" className="btn-ghost">
              View pricing
            </Link>
            <Link to="/signin" className="btn-ghost">
              Sign in on the web
            </Link>
          </div>
        </div>
        <HeroStage />
      </section>

      <section className="border-b bg-white/70" style={{ borderColor: 'var(--line)' }}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-3 px-5 py-6 md:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--muted)' }}>
            Works with
          </p>
          {trustItems.map((item) => (
            <span key={item} className="text-sm font-medium" style={{ color: 'color-mix(in srgb, var(--slate) 80%, transparent)' }}>
              {item}
            </span>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20 md:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <FlameLabel>About Clipora</FlameLabel>
          <p className="display mt-5 text-3xl leading-snug md:text-4xl" style={{ color: 'var(--ink)' }}>
            Clipora turns long recordings into pieces worth keeping — then lets you finish the cut on the computer in front of you.
          </p>
        </div>
        <div className="mt-14 grid gap-10 md:grid-cols-3">
          {aboutPoints.map((item) => (
            <article key={item.title}>
              <h2 className="text-lg font-semibold" style={{ color: 'var(--ink)' }}>
                {item.title}
              </h2>
              <p className="mt-3 text-sm leading-6" style={{ color: 'var(--muted)' }}>
                {item.body}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y bg-white" style={{ borderColor: 'var(--line)' }}>
        <div className="mx-auto max-w-6xl px-5 py-20 md:px-8">
          <div className="max-w-2xl">
            <FlameLabel>Features</FlameLabel>
            <h2 className="display mt-4 text-4xl md:text-5xl" style={{ color: 'var(--ink)' }}>
              Everything in the desktop app.
            </h2>
            <p className="mt-4 text-base leading-7" style={{ color: 'var(--muted)' }}>
              Nugget pulls, Studio, quotes, downloads, credits, and OBS watch — built for creators who keep projects local.
            </p>
          </div>
          <div className="mt-12 grid gap-8 md:grid-cols-2">
            {featureBlocks.map((feature) => (
              <article key={feature.id} className="border-t pt-6" style={{ borderColor: 'var(--line)' }}>
                <h3 className="display text-2xl" style={{ color: 'var(--ink)' }}>
                  {feature.title}
                </h3>
                <p className="mt-3 text-sm leading-6" style={{ color: 'var(--muted)' }}>
                  {feature.summary}
                </p>
              </article>
            ))}
          </div>
          <Link to="/features" className="mt-10 inline-flex text-sm font-semibold no-underline hover:opacity-80" style={{ color: 'var(--flame)' }}>
            Browse all features →
          </Link>
        </div>
      </section>

      <HomePricing compact />

      <section className="border-y bg-white" style={{ borderColor: 'var(--line)' }}>
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:grid-cols-[1.05fr_0.95fr] md:items-center md:px-8">
          <div>
            <FlameLabel>Desktop app</FlameLabel>
            <h2 className="display mt-4 text-4xl md:text-5xl" style={{ color: 'var(--ink)' }}>
              Download for your computer.
            </h2>
            <p className="mt-4 text-base leading-7" style={{ color: 'var(--muted)' }}>
              We detect your OS and recommend Mac or Windows. Sign in inside the app to use plans and credits.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="https://clipora.ng/go/mac" className="btn-primary" target="_blank" rel="noreferrer">
                Download for Mac · Recommended
              </a>
              <a href="https://clipora.ng/go/win" className="btn-ghost" target="_blank" rel="noreferrer">
                Download for Windows
              </a>
            </div>
          </div>
          <div className="overflow-hidden rounded-[32px] border bg-[#12151c] p-6 shadow-[0_30px_80px_rgba(18,20,26,0.12)]" style={{ borderColor: 'var(--line)' }}>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/45">Clipora desktop</p>
            <p className="display mt-4 text-3xl text-white">Mac · Windows</p>
            <p className="mt-3 text-sm leading-6 text-white/65">
              Apple silicon DMG and Windows NSIS installer. Projects save to a folder on this machine.
            </p>
            <div className="mt-8 grid gap-3">
              <div className="rounded-2xl bg-white/5 px-4 py-3 text-sm text-white/80">arm64 Mac build</div>
              <div className="rounded-2xl bg-white/5 px-4 py-3 text-sm text-white/80">64-bit Windows setup</div>
              <div className="rounded-2xl px-4 py-3 text-sm" style={{ background: 'rgba(236,96,40,0.2)', color: 'var(--ember)' }}>
                Local project folders
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

export function LandingFeaturesPage(): ReactElement {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-20">
      <FlameLabel>Product</FlameLabel>
      <h1 className="display mt-3 text-4xl md:text-5xl" style={{ color: 'var(--ink)' }}>
        Features
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-7" style={{ color: 'var(--muted)' }}>
        Clipora covers nugget pulls, Studio editing, stills, downloads, accounts, and recording watch on the desktop app.
      </p>
      <div className="mt-14 space-y-12">
        {featureBlocks.map((feature) => (
          <article key={feature.id} id={feature.id} className="scroll-mt-28 border-t pt-10" style={{ borderColor: 'var(--line)' }}>
            <h2 className="display text-3xl" style={{ color: 'var(--ink)' }}>
              {feature.title}
            </h2>
            <p className="mt-4 max-w-3xl text-base leading-7" style={{ color: 'var(--muted)' }}>
              {feature.summary}
            </p>
            <ul className="mt-6 grid gap-3 text-sm leading-6 md:grid-cols-2" style={{ color: 'var(--slate)' }}>
              {feature.points.map((point) => (
                <li key={point} className="border-l-2 pl-4" style={{ borderColor: 'color-mix(in srgb, var(--flame) 70%, transparent)' }}>
                  {point}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
      <div className="mt-16 flex flex-wrap gap-3">
        <Link to="/download" className="btn-primary">
          Download
        </Link>
        <Link to="/pricing" className="btn-ghost">
          Pricing
        </Link>
      </div>
    </div>
  )
}

export function LandingPricingPage(): ReactElement {
  return <HomePricing showCreditPacks />
}

export function LandingAboutPage(): ReactElement {
  return (
    <div className="mx-auto max-w-3xl px-5 py-16 md:px-8 md:py-20">
      <FlameLabel>Company</FlameLabel>
      <h1 className="display mt-3 text-4xl md:text-5xl" style={{ color: 'var(--ink)' }}>
        About {siteConfig.name}
      </h1>
      <div className="mt-8 space-y-6 text-base leading-7" style={{ color: 'var(--slate)' }}>
        <p>
          {siteConfig.name} helps creators and teams pull nuggets from long recordings, shape them in a local Studio, and save finished cuts
          without giving up the project folder on this computer.
        </p>
        <p>
          Accounts, plans, and credits run through the Clipora service. You can also sign in on the web to start cuts and manage your account.
          Studio, projects, and OBS stay in the desktop app.
        </p>
        <p>Legal documents on clipora.ng mirror the copy shown when you create an account.</p>
      </div>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link to="/download" className="btn-primary">
          Download
        </Link>
        <Link to="/support" className="btn-ghost">
          Support
        </Link>
      </div>
    </div>
  )
}

export function LandingSupportPage(): ReactElement {
  return (
    <div className="mx-auto max-w-3xl px-5 py-16 md:px-8 md:py-20">
      <FlameLabel>Help</FlameLabel>
      <h1 className="display mt-3 text-4xl md:text-5xl" style={{ color: 'var(--ink)' }}>
        Support
      </h1>
      <p className="mt-5 text-base leading-7" style={{ color: 'var(--muted)' }}>
        For plans, credits, and cuts, write{' '}
        <a href={`mailto:${siteConfig.supportEmail}`} style={{ color: 'var(--ink)' }}>
          {siteConfig.supportEmail}
        </a>
        . After you sign in on the web, Contact Support can open WhatsApp when it is connected.
      </p>
      <ul className="mt-8 space-y-3 text-sm" style={{ color: 'var(--slate)' }}>
        <li>
          · Plans and credits:{' '}
          <Link to="/pricing" className="underline">
            Pricing
          </Link>
        </li>
        <li>
          · Product scope:{' '}
          <Link to="/features" className="underline">
            Features
          </Link>
        </li>
        <li>
          · Desktop installers:{' '}
          <Link to="/download" className="underline">
            Download
          </Link>
        </li>
      </ul>
    </div>
  )
}

export function LandingDownloadPage(): ReactElement {
  return (
    <div className="mx-auto max-w-3xl px-5 py-16 md:px-8 md:py-20">
      <FlameLabel>Desktop</FlameLabel>
      <h1 className="display mt-3 text-4xl md:text-5xl" style={{ color: 'var(--ink)' }}>
        Download Clipora
      </h1>
      <p className="mt-5 text-base leading-7" style={{ color: 'var(--muted)' }}>
        Studio, local projects, and OBS watch live in the Mac and Windows app. Sign in with the same account on the web for cuts without
        installing.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <a href="https://clipora.ng/go/mac" className="btn-primary" target="_blank" rel="noreferrer">
          Download for Mac
        </a>
        <a href="https://clipora.ng/go/win" className="btn-ghost" target="_blank" rel="noreferrer">
          Download for Windows
        </a>
        <Link to="/signin" className="btn-ghost">
          Sign in on the web
        </Link>
      </div>
    </div>
  )
}

function HomePricing({ compact = false, showCreditPacks = false }: { compact?: boolean; showCreditPacks?: boolean }): ReactElement {
  const [billing, setBilling] = useState<'month' | 'year'>('month')
  const [plans, setPlans] = useState<AccountPlan[]>([])
  const [packs, setPacks] = useState<AccountCreditPack[]>([])
  const [clipCost, setClipCost] = useState<number | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const [nextPlans, nextPacks, cost] = await Promise.all([
          accountRequest<AccountPlan[]>('/api/plans'),
          accountRequest<AccountCreditPack[]>('/api/credit-packs'),
          accountRequest<{ credits: number }>('/api/clip-cost').catch(() => null),
        ])
        if (!alive) return
        setPlans(nextPlans)
        setPacks(nextPacks)
        setClipCost(typeof cost?.credits === 'number' ? cost.credits : null)
        setStatus(nextPlans.length ? 'ready' : 'error')
      } catch {
        if (alive) setStatus('error')
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  return (
    <>
      <section className="mx-auto max-w-6xl px-5 py-20 md:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <FlameLabel>Pricing</FlameLabel>
          <h2 className="display mt-4 text-4xl md:text-5xl" style={{ color: 'var(--ink)' }}>
            Plans that put credits on your name.
          </h2>
          <p className="mt-4 text-base leading-7" style={{ color: 'var(--muted)' }}>
            Checkout runs after you sign in.
            {clipCost == null ? '' : ` Each clip spends ${clipCost} credit${clipCost === 1 ? '' : 's'}.`}
          </p>
          <div
            role="group"
            aria-label="Billing period"
            className="mx-auto mt-6 inline-flex rounded-full border p-1"
            style={{ borderColor: 'var(--line)', background: 'var(--paper)' }}
          >
            <button
              type="button"
              className={billing === 'month' ? 'rounded-full bg-[#12141a] px-4 py-2 text-sm font-semibold text-white' : 'rounded-full px-4 py-2 text-sm'}
              style={billing === 'month' ? undefined : { color: 'var(--muted)' }}
              onClick={() => setBilling('month')}
            >
              Monthly
            </button>
            <button
              type="button"
              className={billing === 'year' ? 'rounded-full bg-[#12141a] px-4 py-2 text-sm font-semibold text-white' : 'rounded-full px-4 py-2 text-sm'}
              style={billing === 'year' ? undefined : { color: 'var(--muted)' }}
              onClick={() => setBilling('year')}
            >
              Annual
            </button>
          </div>
        </div>

        {status === 'loading' ? (
          <p className="mt-12 text-center text-sm" style={{ color: 'var(--muted)' }} role="status">
            Loading published plans…
          </p>
        ) : null}
        {status === 'error' ? (
          <p className="mt-12 text-center text-sm" style={{ color: 'var(--muted)' }} role="alert">
            Published plans could not be loaded from the Clipora account service. Refresh the page, or open the desktop app after plans are
            published in admin.
          </p>
        ) : null}

        {status === 'ready' ? (
          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {plans.map((plan) => {
              const featured = plan.id === 'creator' || plan.id === 'pro'
              const points = planPoints[plan.id] ?? planPoints.starter!
              const discount = Math.min(90, Math.max(0, Math.round(plan.annualDiscountPercent ?? 0)))
              const amount = billing === 'year' ? annualAmount(plan) : plan.priceCents
              const period = billing === 'year' ? 'year' : plan.interval || 'month'
              return (
                <article
                  key={plan.id}
                  className={[
                    'flex flex-col rounded-[28px] border p-6',
                    featured
                      ? 'border-[#12141a] bg-[#12141a] text-white shadow-[0_30px_80px_rgba(18,20,26,0.18)]'
                      : 'border-[color:var(--line)] bg-white',
                  ].join(' ')}
                  style={featured ? undefined : { color: 'var(--ink)' }}
                >
                  <h3 className="display text-3xl">{plan.name}</h3>
                  <p className={`mt-4 text-4xl font-semibold ${featured ? 'text-white' : ''}`}>
                    {naira(amount)}
                    <span className={`text-sm font-medium ${featured ? 'text-white/60' : ''}`} style={featured ? undefined : { color: 'var(--muted)' }}>
                      {' '}
                      / {period}
                    </span>
                  </p>
                  {billing === 'year' && discount > 0 ? (
                    <p className="mt-2 text-xs font-medium" style={{ color: featured ? 'var(--ember)' : 'var(--flame)' }}>
                      {discount}% off annual
                    </p>
                  ) : null}
                  <p className={`mt-3 text-sm leading-6 ${featured ? 'text-white/70' : ''}`} style={featured ? undefined : { color: 'var(--muted)' }}>
                    {plan.credits > 0 ? `${plan.credits} credits. ` : ''}
                    {plan.detail}
                  </p>
                  <ul className={`mt-6 space-y-3 text-sm ${featured ? 'text-white/80' : ''}`} style={featured ? undefined : { color: 'var(--slate)' }}>
                    {points.map((point) => (
                      <li key={point} className="flex gap-2">
                        <span style={{ color: featured ? 'var(--ember)' : 'var(--flame)' }} aria-hidden="true">
                          ✓
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    to="/signin?mode=create"
                    className="mt-8 rounded-full px-4 py-3 text-center text-sm font-semibold text-white no-underline transition"
                    style={{ background: 'var(--flame)' }}
                  >
                    Get started
                  </Link>
                </article>
              )
            })}
          </div>
        ) : null}

        {compact ? (
          <p className="mt-8 text-center text-sm" style={{ color: 'var(--muted)' }}>
            See credit packs and billing detail on the{' '}
            <Link to="/pricing" className="underline">
              pricing page
            </Link>
            .
          </p>
        ) : null}
      </section>

      {showCreditPacks ? (
        <section className="mx-auto max-w-6xl px-5 pb-20 md:px-8">
          <div className="max-w-3xl">
            <h2 className="display text-3xl" style={{ color: 'var(--ink)' }}>
              Credit packs
            </h2>
            {status === 'ready' && packs.length === 0 ? (
              <p className="mt-3 text-sm leading-6" style={{ color: 'var(--muted)' }}>
                Extra packs appear here when they are published in the admin portal.
              </p>
            ) : null}
            {status === 'ready' && packs.length > 0 ? (
              <ul className="mt-6 space-y-4">
                {packs.map((pack) => (
                  <li key={pack.id} className="border-l-2 pl-4" style={{ borderColor: 'var(--flame)' }}>
                    <p className="font-semibold" style={{ color: 'var(--ink)' }}>
                      {pack.name}
                    </p>
                    <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
                      {naira(pack.priceCents)} · {pack.credits} credits. {pack.detail}
                    </p>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </section>
      ) : null}
    </>
  )
}
