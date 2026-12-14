import type { ReactElement } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { cn } from '@renderer/lib/utils'
import { landingNav, siteConfig } from '@renderer/pages/landing/landing-content'
import '@renderer/pages/landing/site-marketing.css'

function BrandLockup({ size = 44 }: { size?: number }): ReactElement {
  return (
    <span className="inline-flex items-center gap-3">
      <img src="/logo.png" alt="" width={size} height={size} className="shrink-0 rounded-[22%] object-cover" aria-hidden="true" />
      <span className="display text-[1.5rem] font-semibold tracking-tight" style={{ color: 'var(--ink)' }}>
        {siteConfig.name}
      </span>
    </span>
  )
}

export function MarketingShell(): ReactElement {
  return (
    <div className="site-shell flex min-h-full flex-col">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 px-4 pt-4 md:px-6">
        <div className="glass mx-auto flex max-w-6xl items-center justify-between gap-4 rounded-full px-4 py-2.5 md:px-5">
          <Link to="/" className="no-underline" aria-label="Clipora home">
            <BrandLockup />
          </Link>
          <nav aria-label="Primary" className="hidden items-center gap-6 text-[0.92rem] md:flex" style={{ color: 'var(--slate)' }}>
            {landingNav.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  cn('no-underline transition hover:opacity-100', isActive ? 'font-medium opacity-100' : 'opacity-80')
                }
                style={{ color: 'var(--ink)' }}
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link
              to="/support"
              className="hidden px-3 py-2 text-sm font-medium no-underline transition sm:inline"
              style={{ color: 'var(--slate)' }}
            >
              Support
            </Link>
            <Link to="/signin" className="hidden px-3 py-2 text-sm font-medium no-underline transition md:inline" style={{ color: 'var(--slate)' }}>
              Sign in
            </Link>
            <Link
              to="/download"
              className="rounded-full px-4 py-2 text-sm font-semibold text-white no-underline transition"
              style={{ background: 'var(--flame)' }}
            >
              Download
            </Link>
          </div>
        </div>
        <nav aria-label="Mobile" className="mx-auto mt-2 flex max-w-6xl gap-4 overflow-x-auto px-2 pb-1 text-xs md:hidden" style={{ color: 'var(--muted)' }}>
          {landingNav.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} className="shrink-0 no-underline" style={{ color: 'inherit' }}>
              {link.label}
            </NavLink>
          ))}
          <NavLink to="/support" className="shrink-0 no-underline" style={{ color: 'inherit' }}>
            Support
          </NavLink>
          <NavLink to="/signin" className="shrink-0 no-underline" style={{ color: 'inherit' }}>
            Sign in
          </NavLink>
        </nav>
      </header>

      <main id="main" className="min-h-0 flex-1">
        <Outlet />
      </main>

      <SiteFooter />
    </div>
  )
}

function SiteFooter(): ReactElement {
  const year = new Date().getFullYear()
  return (
    <footer className="mt-8 border-t bg-[color:var(--soft)]" style={{ borderColor: 'var(--line)' }}>
      <div className="mx-auto max-w-6xl px-5 py-14 md:px-8">
        <div className="grid gap-10 md:grid-cols-[1.2fr_0.9fr]">
          <div>
            <p className="display text-3xl" style={{ color: 'var(--ink)' }}>
              Stay in touch
            </p>
            <p className="mt-3 max-w-md text-sm leading-6" style={{ color: 'var(--muted)' }}>
              Product notes and release links. No spam. Or write us any time at{' '}
              <a href={`mailto:${siteConfig.supportEmail}`} style={{ color: 'var(--ink)' }}>
                {siteConfig.supportEmail}
              </a>
              .
            </p>
          </div>
          <form className="flex flex-col gap-3 sm:flex-row sm:items-center" action={`mailto:${siteConfig.supportEmail}`} method="get">
            <label className="sr-only" htmlFor="footer-email">
              Email
            </label>
            <input
              id="footer-email"
              name="body"
              type="email"
              required
              placeholder="you@studio.com"
              className="h-12 w-full rounded-full border bg-white px-5 text-sm outline-none transition"
              style={{ borderColor: 'var(--line)', color: 'var(--ink)' }}
            />
            <button type="submit" className="btn-primary h-12 shrink-0 px-6">
              Contact
            </button>
          </form>
        </div>

        <div className="mt-14 grid gap-8 border-t pt-12 sm:grid-cols-2 lg:grid-cols-4" style={{ borderColor: 'var(--line)' }}>
          <div>
            <BrandLockup size={56} />
            <p className="mt-3 text-sm leading-6" style={{ color: 'var(--muted)' }}>
              {siteConfig.tagline}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--muted)' }}>
              Product
            </p>
            <ul className="mt-4 space-y-2 text-sm" style={{ color: 'var(--slate)' }}>
              {landingNav.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="no-underline hover:opacity-80">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--muted)' }}>
              Company
            </p>
            <ul className="mt-4 space-y-2 text-sm" style={{ color: 'var(--slate)' }}>
              <li>
                <Link to="/about" className="no-underline">
                  About
                </Link>
              </li>
              <li>
                <Link to="/support" className="no-underline">
                  Support
                </Link>
              </li>
              <li>
                <a href="https://clipora.ng/security" className="no-underline" target="_blank" rel="noreferrer">
                  Security
                </a>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--muted)' }}>
              Legal
            </p>
            <ul className="mt-4 space-y-2 text-sm" style={{ color: 'var(--slate)' }}>
              <li>
                <a href="https://clipora.ng/privacy" className="no-underline" target="_blank" rel="noreferrer">
                  Privacy Policy
                </a>
              </li>
              <li>
                <a href="https://clipora.ng/terms" className="no-underline" target="_blank" rel="noreferrer">
                  Terms & Conditions
                </a>
              </li>
              <li>
                <a href="https://clipora.ng/cookies" className="no-underline" target="_blank" rel="noreferrer">
                  Cookies
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>
      <div className="border-t px-5 py-5 text-center text-xs md:px-8" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>
        © {year} {siteConfig.name}. Local-first video cuts for Mac and Windows.
      </div>
    </footer>
  )
}
