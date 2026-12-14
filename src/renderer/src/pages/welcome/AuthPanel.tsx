import { Eye, EyeOff, X } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactElement } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useCloseOnOutside } from '@renderer/components/use-close-on-outside'
import { appHome } from '@renderer/lib/app-paths'
import {
  accountRequest,
  type AccountPlan,
  type AccountUser,
  type PaymentQuote,
  type PaymentStart,
} from '@renderer/services/account-api'
import { thisMachine } from '@renderer/services/machine'
import { openPaystack } from '@renderer/services/paystack-popup'
import { useAccountStore } from '@renderer/stores/account-store'

function naira(cents: number): string {
  const digits = cents % 100 === 0 ? 0 : 2
  return `₦${(cents / 100).toLocaleString('en-NG', { minimumFractionDigits: digits, maximumFractionDigits: 2 })}`
}

const field = 'h-12 w-full rounded-2xl border border-white/10 bg-[#0c1018] px-4 text-sm text-white caret-white outline-none transition duration-200 placeholder:text-[#8b93a7] focus:border-primary/70 focus:ring-2 focus:ring-primary/25'

export function AuthPanel(): ReactElement {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const setSession = useAccountStore((state) => state.setSession)
  const mode = params.get('mode') === 'create' ? 'create' : 'sign-in'
  const [planId, setPlanId] = useState('')
  const [billingInterval, setBillingInterval] = useState<'month' | 'year'>('month')
  const [quote, setQuote] = useState<PaymentQuote | null>(null)
  const [paid, setPaid] = useState<{ reference: string; email: string; planId: string; interval: 'month' | 'year' } | null>(null)
  const [paying, setPaying] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [plans, setPlans] = useState<AccountPlan[]>([])
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [legal, setLegal] = useState<{ privacyPolicy: string; terms: string } | null>(null)
  const [openDoc, setOpenDoc] = useState<'privacy' | 'terms' | null>(null)
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  function chooseMode(next: 'sign-in' | 'create'): void {
    const query = new URLSearchParams(params)
    if (next === 'create') query.set('mode', 'create')
    else query.delete('mode')
    setParams(query, { replace: true })
  }

  useEffect(() => {
    let alive = true
    void accountRequest<AccountPlan[]>('/api/plans')
      .then((next) => {
        if (alive) setPlans(next)
      })
      .catch(() => {
        if (alive) setPlans([])
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (mode !== 'create') return
    let alive = true
    void accountRequest<{ privacyPolicy: string; terms: string }>('/api/legal')
      .then((next) => {
        if (alive) setLegal(next)
      })
      .catch(() => {
        if (alive) setLegal({ privacyPolicy: '', terms: '' })
      })
    return () => {
      alive = false
    }
  }, [mode])

  useEffect(() => {
    if (mode !== 'create' || !planId) {
      setQuote(null)
      return
    }
    let alive = true
    void accountRequest<PaymentQuote>(`/api/payments/quote?plan=${encodeURIComponent(planId)}&interval=${billingInterval}`)
      .then((next) => {
        if (alive) setQuote(next)
      })
      .catch(() => {
        if (alive) setQuote(null)
      })
    return () => {
      alive = false
    }
  }, [mode, planId, billingInterval])

  function choosePlanCard(id: string): void {
    setPlanId(id)
    setPaid(null)
    setError('')
  }

  function chooseBilling(next: 'month' | 'year'): void {
    setBillingInterval(next)
    setPaid(null)
    setError('')
  }

  function planDisplayAmount(plan: AccountPlan): number {
    if (billingInterval === 'year') {
      if (typeof plan.annualPriceCents === 'number') return plan.annualPriceCents
      const discount = Math.min(90, Math.max(0, Math.round(plan.annualDiscountPercent ?? 0)))
      return Math.round((plan.priceCents * 12 * (100 - discount)) / 100)
    }
    return plan.priceCents
  }

  async function payForPlan(): Promise<void> {
    if (!name.trim()) {
      setError('Enter the name for this account.')
      return
    }
    if (!email.includes('@')) {
      setError('Enter a valid email.')
      return
    }
    if (password.length < 8) {
      setError('Use at least 8 characters for the password.')
      return
    }
    if (!planId || !quote) {
      setError('Choose a plan.')
      return
    }
    if (!acceptedTerms) {
      setError('Accept the terms and conditions.')
      return
    }
    if (!quote.paystackReady) {
      setError(quote.stripeReady
        ? 'Paystack is not ready. Stripe is saved in admin settings, and this checkout opens the Paystack popup.'
        : 'Paystack is not ready. Add the Paystack keys in admin settings.')
      return
    }
    setPaying(true)
    setError('')
    setNote('')
    setPaid(null)
    try {
      const started = await accountRequest<PaymentStart>('/api/payments/initialize', {
        method: 'POST',
        body: { email: email.trim(), plan: planId, interval: billingInterval },
        skipRefresh: true,
      })
      const reference = await openPaystack(started.accessCode)
      const verified = await accountRequest<{ verified: boolean }>('/api/payments/verify', {
        method: 'POST',
        body: { reference },
        skipRefresh: true,
      })
      if (!verified.verified) {
        setError('The payment was not completed.')
        return
      }
      setPaid({ reference, email: email.trim().toLowerCase(), planId, interval: billingInterval })
      setQuote(started.planKobo === quote.planKobo ? { ...quote, feeKobo: started.feeKobo, chargeKobo: started.chargeKobo } : quote)
      setNote('Payment received. You can create the account.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The payment was not completed.')
    } finally {
      setPaying(false)
    }
  }

  async function onAuth(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!email.includes('@')) {
      setError('Enter a valid email.')
      return
    }
    if (password.length < 8) {
      setError('Use at least 8 characters for the password.')
      return
    }
    if (mode === 'create' && !name.trim()) {
      setError('Enter the name for this account.')
      return
    }
    if (mode === 'create' && !planId) {
      setError('Choose a plan.')
      return
    }
    if (mode === 'create' && (quote?.chargeKobo ?? 1) > 0 && paid?.email !== email.trim().toLowerCase()) {
      setError('Pay with Paystack before creating the account.')
      return
    }
    if (mode === 'create' && (quote?.chargeKobo ?? 1) > 0 && (paid?.planId !== planId || paid?.interval !== billingInterval)) {
      setError('Pay for the selected plan before creating the account.')
      return
    }
    if (mode === 'create' && !acceptedTerms) {
      setError('Accept the terms and conditions.')
      return
    }
    setBusy(true)
    setError('')
    setNote('')
    try {
      const machine = await thisMachine()
      const path = mode === 'create' ? '/api/auth/register' : '/api/auth/login'
      const body = mode === 'create'
        ? { name: name.trim(), email, password, plan: planId, interval: billingInterval, paymentReference: paid?.reference ?? '', acceptedTerms: true, ...machine }
        : { email, password, ...machine }
      const session = await accountRequest<{ token: string; refreshToken: string; user: AccountUser; note?: string }>(path, {
        method: 'POST',
        body,
        skipRefresh: true,
      })
      setSession(session.token, session.user, session.refreshToken)
      const back = params.get('return')
      if (back && back.startsWith('/') && !back.startsWith('//') && !back.includes('://')) navigate(back)
      else navigate(appHome(), { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The account request failed.')
    } finally {
      setBusy(false)
    }
  }

  const paidForPlan = paid?.planId === planId && paid.interval === billingInterval && paid.email === email.trim().toLowerCase()

  return (
    <section className="rounded-[28px] border border-white/10 bg-[#121826]/90 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.35)] backdrop-blur">
      <div className="grid grid-cols-2 rounded-full bg-white/5 p-1">
        <button type="button" className={mode === 'sign-in' ? 'h-10 cursor-pointer rounded-full bg-primary text-sm font-semibold text-white shadow-[0_8px_18px_rgba(236,96,40,0.28)] transition duration-200' : 'h-10 cursor-pointer rounded-full text-sm text-[#9aa3b8] transition duration-200 hover:text-white'} onClick={() => chooseMode('sign-in')}>Sign in</button>
        <button type="button" className={mode === 'create' ? 'h-10 cursor-pointer rounded-full bg-primary text-sm font-semibold text-white shadow-[0_8px_18px_rgba(236,96,40,0.28)] transition duration-200' : 'h-10 cursor-pointer rounded-full text-sm text-[#9aa3b8] transition duration-200 hover:text-white'} onClick={() => chooseMode('create')}>Create account</button>
      </div>
      <form noValidate className="mt-5 grid gap-3" onSubmit={(event) => void onAuth(event)}>
        {error ? <p role="alert" className="rounded-2xl bg-[#3a2412] px-4 py-3 text-sm text-[#ffd7a8]">{error}</p> : null}
        {note ? <p className="rounded-2xl bg-[#12301f] px-4 py-3 text-sm text-[#b6f3cb]">{note}</p> : null}
        {mode === 'create' ? (
          <input className={field} aria-label="Name" placeholder="Name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} />
        ) : null}
        <input className={field} aria-label="Email" placeholder="Email" autoComplete="username" inputMode="email" value={email} onChange={(event) => { setEmail(event.target.value); setPaid(null) }} />
        <div className="relative">
          <input className={`${field} pr-12`} aria-label="Password" placeholder="Password" type={showPassword ? 'text' : 'password'} autoComplete={mode === 'create' ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} />
          <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute top-1/2 right-3 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-[#c5ccda] hover:bg-white/8 hover:text-white" onClick={() => setShowPassword((current) => !current)}>
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        {mode === 'create' ? (
          <div className="grid gap-3">
            <p className="text-sm text-[#9aa3b8]">Choose a plan. A fee is added on top of the plan price.</p>
            <div role="group" aria-label="Billing period" className="grid grid-cols-2 rounded-full bg-white/5 p-1">
              <button type="button" className={billingInterval === 'month' ? 'h-9 rounded-full bg-primary text-sm font-semibold text-white' : 'h-9 rounded-full text-sm text-[#9aa3b8]'} onClick={() => chooseBilling('month')}>Monthly</button>
              <button type="button" className={billingInterval === 'year' ? 'h-9 rounded-full bg-primary text-sm font-semibold text-white' : 'h-9 rounded-full text-sm text-[#9aa3b8]'} onClick={() => chooseBilling('year')}>Annual</button>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {plans.map((plan) => (
                <button
                  key={plan.id}
                  type="button"
                  aria-pressed={planId === plan.id}
                  className={planId === plan.id
                    ? 'cursor-pointer rounded-2xl border border-primary/60 bg-primary/15 px-3 py-3 text-left text-white transition duration-200'
                    : 'cursor-pointer rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-3 text-left text-[#c5ccda] transition duration-200 hover:border-white/20 hover:bg-white/[0.05]'}
                  onClick={() => choosePlanCard(plan.id)}
                >
                  <span className="block text-sm font-semibold">{plan.name}</span>
                  <span className="mt-1 block text-lg font-semibold text-primary">{naira(planDisplayAmount(plan))}</span>
                  <span className="mt-1 block text-xs text-[#9aa3b8]">
                    {billingInterval === 'year' ? (plan.annualCredits ?? plan.credits * 12) : plan.credits} credits / {billingInterval === 'year' ? 'year' : plan.interval}
                    {billingInterval === 'year' && (plan.annualDiscountPercent ?? 0) > 0 ? ` · ${plan.annualDiscountPercent}% off` : ''}
                  </span>
                </button>
              ))}
            </div>
            {plans.length === 0 ? <p className="text-sm text-[#8b93a7]">Plans are not available yet.</p> : null}
            {quote ? (
              <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3 text-sm">
                <div className="flex justify-between gap-3 text-[#c5ccda]"><span>Plan</span><span>{naira(quote.planKobo)}</span></div>
                <div className="mt-2 flex justify-between gap-3 text-[#c5ccda]"><span>Fee</span><span>{naira(quote.feeKobo)}</span></div>
                <div className="mt-3 flex justify-between gap-3 border-t border-white/8 pt-3 font-semibold text-white"><span>Total</span><span>{naira(quote.chargeKobo)}</span></div>
              </div>
            ) : null}
            {quote && quote.chargeKobo > 0 ? (
              <button
                type="button"
                disabled={paying || busy || paidForPlan}
                className={paidForPlan
                  ? 'h-12 cursor-default rounded-full bg-[#12301f] text-sm font-semibold text-[#b6f3cb]'
                  : 'liquid-action h-12 cursor-pointer text-sm font-semibold text-white disabled:cursor-default disabled:opacity-70'}
                onClick={() => void payForPlan()}
              >
                {paying ? 'Opening Paystack…' : paidForPlan ? 'Paid' : `Pay ${naira(quote.chargeKobo)} with Paystack`}
              </button>
            ) : null}
          </div>
        ) : null}
        {mode === 'create' ? (
          <div className={acceptedTerms ? 'flex items-center justify-between gap-4 rounded-2xl border border-primary/50 bg-primary/15 px-4 py-3' : 'flex items-center justify-between gap-4 rounded-2xl border border-primary/40 bg-[#2a160f] px-4 py-3'}>
            <p className="text-sm leading-5 text-white">
              I accept the{' '}
              <button type="button" className="cursor-pointer font-semibold text-primary underline decoration-primary/50 underline-offset-2" onClick={() => setOpenDoc('terms')}>Terms and conditions</button>
              {' '}and{' '}
              <button type="button" className="cursor-pointer font-semibold text-primary underline decoration-primary/50 underline-offset-2" onClick={() => setOpenDoc('privacy')}>Privacy policy</button>.
            </p>
            <button
              type="button"
              role="switch"
              aria-checked={acceptedTerms}
              aria-label="Accept the terms and conditions"
              className="cursor-pointer"
              onClick={() => setAcceptedTerms((current) => !current)}
            >
              <span className={acceptedTerms ? 'relative block h-7 w-12 rounded-full bg-primary transition duration-200' : 'relative block h-7 w-12 rounded-full bg-white/20 transition duration-200'}>
                <span className={acceptedTerms ? 'absolute top-1 left-6 size-5 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.35)] transition duration-200' : 'absolute top-1 left-1 size-5 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.35)] transition duration-200'} />
              </span>
            </button>
          </div>
        ) : null}
        <button
          type="submit"
          disabled={busy || paying || (mode === 'create' && (!acceptedTerms || !planId || !quote || (quote.chargeKobo > 0 && !paidForPlan)))}
          className="liquid-action h-12 cursor-pointer text-sm font-semibold text-white disabled:cursor-default disabled:opacity-50"
        >
          {mode === 'create' ? 'Create account' : 'Sign in'}
        </button>
      </form>
      {openDoc ? (
        <LegalDialog
          title={openDoc === 'privacy' ? 'Privacy policy' : 'Terms and conditions'}
          body={openDoc === 'privacy' ? legal?.privacyPolicy ?? '' : legal?.terms ?? ''}
          loading={legal == null}
          onClose={() => setOpenDoc(null)}
        />
      ) : null}
    </section>
  )
}

function LegalDialog({ title, body, loading, onClose }: { title: string; body: string; loading: boolean; onClose: () => void }): ReactElement {
  const root = useCloseOnOutside(true, onClose)
  return createPortal(
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/70 p-4">
      <section ref={root} role="dialog" aria-modal="true" aria-labelledby="legal-title" className="flex max-h-[min(720px,86vh)] w-full max-w-xl flex-col rounded-3xl border border-white/10 bg-[#121826] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
        <div className="flex items-start justify-between gap-3">
          <h2 id="legal-title" className="text-lg font-semibold text-white">{title}</h2>
          <button type="button" aria-label="Close" className="cursor-pointer rounded-full p-1 text-[#9aa3b8] hover:bg-white/8 hover:text-white" onClick={onClose}>
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-4 min-h-0 flex-1 overflow-auto whitespace-pre-wrap pr-1 text-sm leading-6 text-[#d5dbea]">
          {loading ? 'Loading…' : body || 'This document is not published yet.'}
        </div>
      </section>
    </div>,
    document.body,
  )
}
