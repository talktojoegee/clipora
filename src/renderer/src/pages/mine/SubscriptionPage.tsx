import { useEffect, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import { appPath } from '@renderer/lib/app-paths'
import { MineCard } from '@renderer/pages/mine/MineShell'
import {
  accountRequest,
  AccountError,
  type AccountCreditPack,
  type AccountPlan,
  type AccountUser,
  type PaymentQuote,
  type PaymentStart,
} from '@renderer/services/account-api'
import { openPaystack } from '@renderer/services/paystack-popup'
import { useAccountStore } from '@renderer/stores/account-store'

function planLabel(profile: AccountUser | null): string {
  if (profile?.planName) return profile.planName
  if (!profile?.plan || profile.plan === 'none') return 'No plan'
  return profile.plan.slice(0, 1).toUpperCase() + profile.plan.slice(1)
}

function naira(cents: number): string {
  const digits = cents % 100 === 0 ? 0 : 2
  return `₦${(cents / 100).toLocaleString('en-NG', { minimumFractionDigits: digits, maximumFractionDigits: 2 })}`
}

export function SubscriptionPage(): ReactElement {
  const navigate = useNavigate()
  const token = useAccountStore((state) => state.token)
  const profile = useAccountStore((state) => state.profile)
  const setProfile = useAccountStore((state) => state.setProfile)
  const [plans, setPlans] = useState<AccountPlan[]>([])
  const [packs, setPacks] = useState<AccountCreditPack[]>([])
  const [clipCost, setClipCost] = useState<number | null>(null)
  const [billingInterval, setBillingInterval] = useState<'month' | 'year'>('month')
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const currentPlan = plans.find((plan) => plan.id === profile?.plan)

  function planAmount(plan: AccountPlan): number {
    if (billingInterval === 'year') {
      if (typeof plan.annualPriceCents === 'number') return plan.annualPriceCents
      const discount = Math.min(90, Math.max(0, Math.round(plan.annualDiscountPercent ?? 0)))
      return Math.round((plan.priceCents * 12 * (100 - discount)) / 100)
    }
    return plan.priceCents
  }

  useEffect(() => {
    let alive = true
    void Promise.all([
      accountRequest<AccountPlan[]>('/api/plans'),
      accountRequest<AccountCreditPack[]>('/api/credit-packs'),
      accountRequest<{ credits: number }>('/api/clip-cost'),
    ])
      .then(([nextPlans, nextPacks, cost]) => {
        if (!alive) return
        setPlans(nextPlans)
        setPacks(nextPacks)
        setClipCost(cost.credits)
      })
      .catch((cause: unknown) => {
        if (!alive) return
        setError(cause instanceof AccountError ? cause.message : 'Plans could not be loaded.')
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!token) return
    let alive = true
    void accountRequest<AccountUser>('/api/me')
      .then((user) => {
        if (alive) setProfile(user)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [token, setProfile])

  async function refreshAccount(): Promise<void> {
    const user = await accountRequest<AccountUser>('/api/me')
    setProfile(user)
  }

  async function subscribe(planId: string): Promise<void> {
    if (!token) {
      navigate(`${appPath('/account')}?return=${encodeURIComponent(appPath('/subscription'))}`)
      return
    }
    setBusyId(planId)
    setError('')
    setNote('')
    try {
      const quote = await accountRequest<PaymentQuote>(
        `/api/payments/quote?plan=${encodeURIComponent(planId)}&interval=${billingInterval}`,
      )
      let paymentReference = ''
      if (quote.chargeKobo > 0) {
        if (!quote.paystackReady) throw new Error('Paystack is not ready. Add the Paystack keys in admin settings.')
        const started = await accountRequest<PaymentStart>('/api/me/payments/initialize', {
          method: 'POST',
          body: { plan: planId, interval: billingInterval },
        })
        paymentReference = await openPaystack(started.accessCode)
        await accountRequest('/api/payments/verify', { method: 'POST', body: { reference: paymentReference } })
      }
      const result = await accountRequest<{ note: string }>('/api/me/plan', {
        method: 'POST',
        body: { plan: planId, interval: billingInterval, paymentReference },
      })
      await refreshAccount()
      setNote(result.note)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The plan was not saved.')
    } finally {
      setBusyId(null)
    }
  }

  async function topUp(packId: string): Promise<void> {
    if (!token) {
      navigate(`${appPath('/account')}?return=${encodeURIComponent(appPath('/subscription'))}`)
      return
    }
    setBusyId(packId)
    setError('')
    setNote('')
    try {
      const quote = await accountRequest<{ chargeKobo: number; paystackReady: boolean }>(
        `/api/payments/pack-quote?pack=${encodeURIComponent(packId)}`,
      )
      let paymentReference = ''
      if (quote.chargeKobo > 0) {
        if (!quote.paystackReady) throw new Error('Paystack is not ready. Add the Paystack keys in admin settings.')
        const started = await accountRequest<PaymentStart>('/api/me/payments/pack/initialize', {
          method: 'POST',
          body: { pack: packId },
        })
        paymentReference = await openPaystack(started.accessCode)
        await accountRequest('/api/payments/verify', { method: 'POST', body: { reference: paymentReference } })
      }
      const result = await accountRequest<{ note: string }>('/api/me/credit-packs', {
        method: 'POST',
        body: { pack: packId, paymentReference },
      })
      await refreshAccount()
      setNote(result.note)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The credit pack was not saved.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-8 py-10">
      <header className="text-center">
        <h1 className="text-3xl font-semibold">Subscription</h1>
        <p className="mt-2 text-sm text-[#8b93a7]">
          Subscribe or top up here with Paystack. Annual billing adds 12× monthly credits.
          {clipCost == null ? '' : ` Each clip spends ${clipCost} account ${clipCost === 1 ? 'credit' : 'credits'}.`}
        </p>
      </header>
      {token && profile ? (
        <MineCard>
          <h2 className="text-sm font-medium">Your subscription</h2>
          <p className="mt-2 text-2xl font-semibold text-primary">{planLabel(profile)}</p>
          <p className="mt-2 text-sm leading-6 text-[#9aa3b8]">
            {profile.creditBalance} {profile.creditBalance === 1 ? 'credit' : 'credits'} on this account.
            {currentPlan ? ` ${naira(currentPlan.priceCents)} / ${currentPlan.interval}.` : profile.plan === 'none' ? ' No published plan is attached yet.' : ''}
          </p>
        </MineCard>
      ) : null}
      {error ? <p role="alert" className="text-center text-sm text-[#ffc2b3]">{error}</p> : null}
      {note ? <p className="text-center text-sm text-[#d7ffe4]">{note}</p> : null}
      {!error && plans.length === 0 ? <p className="text-center text-sm text-[#8b93a7]">No published plans yet.</p> : null}
      {plans.length > 0 ? (
        <div role="group" aria-label="Billing period" className="mx-auto grid w-full max-w-xs grid-cols-2 rounded-full bg-white/5 p-1">
          <button type="button" className={billingInterval === 'month' ? 'h-9 rounded-full bg-primary text-sm font-semibold text-white' : 'h-9 rounded-full text-sm text-[#9aa3b8]'} onClick={() => setBillingInterval('month')}>Monthly</button>
          <button type="button" className={billingInterval === 'year' ? 'h-9 rounded-full bg-primary text-sm font-semibold text-white' : 'h-9 rounded-full text-sm text-[#9aa3b8]'} onClick={() => setBillingInterval('year')}>Annual</button>
        </div>
      ) : null}
      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((plan) => (
          <MineCard key={plan.id}>
            <h2 className="text-lg font-semibold">{plan.name}</h2>
            <p className="mt-2 text-2xl font-semibold text-primary">{naira(planAmount(plan))}<span className="text-sm font-normal text-[#9aa3b8]"> / {billingInterval === 'year' ? 'year' : plan.interval}</span></p>
            {billingInterval === 'year' && (plan.annualDiscountPercent ?? 0) > 0 ? (
              <p className="mt-1 text-xs text-primary">{plan.annualDiscountPercent}% off annual</p>
            ) : null}
            <p className="mt-2 text-sm text-[#9aa3b8]">
              {billingInterval === 'year' ? (plan.annualCredits ?? plan.credits * 12) : plan.credits} credits.
              {' '}{plan.detail}
            </p>
            <button
              type="button"
              disabled={busyId != null}
              className={profile?.plan === plan.id
                ? 'mt-4 h-9 w-full rounded-lg border border-primary/50 bg-primary/15 text-sm font-medium text-white disabled:opacity-60'
                : 'mt-4 h-9 w-full rounded-lg bg-primary text-sm font-medium text-white disabled:opacity-60'}
              onClick={() => void subscribe(plan.id)}
            >
              {profile?.plan === plan.id
                ? 'Current plan'
                : busyId === plan.id
                  ? 'Opening Paystack…'
                  : token
                    ? 'Subscribe & pay'
                    : 'Sign in to subscribe'}
            </button>
          </MineCard>
        ))}
      </div>
      <header className="text-center">
        <h2 className="text-2xl font-semibold">Credit packs</h2>
        <p className="mt-2 text-sm text-[#8b93a7]">Top up here with Paystack. Credits are added after payment succeeds.</p>
      </header>
      {packs.length === 0 ? <p className="text-center text-sm text-[#8b93a7]">No credit packs yet.</p> : null}
      <div className="grid gap-4 md:grid-cols-3">
        {packs.map((pack) => (
          <MineCard key={pack.id}>
            <h2 className="text-lg font-semibold">{pack.name}</h2>
            <p className="mt-2 text-2xl font-semibold text-primary">{naira(pack.priceCents)}</p>
            <p className="mt-2 text-sm text-[#9aa3b8]">{pack.credits} credits. {pack.detail}</p>
            <button
              type="button"
              disabled={busyId != null}
              className="mt-4 h-9 w-full rounded-lg bg-primary text-sm font-medium text-white disabled:opacity-60"
              onClick={() => void topUp(pack.id)}
            >
              {busyId === pack.id ? 'Opening Paystack…' : token ? 'Pay & top up' : 'Sign in to top up'}
            </button>
          </MineCard>
        ))}
      </div>
    </div>
  )
}
