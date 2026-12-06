import { useEffect, useState, type FormEvent, type ReactElement } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MineCard } from '@renderer/pages/mine/MineShell'
import {
  accountRequest,
  AccountError,
  type AccountCreditEntry,
  type AccountCreditPack,
  type AccountInvoice,
  type AccountPlan,
  type AccountUser,
  type PaymentQuote,
  type PaymentStart,
} from '@renderer/services/account-api'
import { openPaystack } from '@renderer/services/paystack-popup'
import { useAccountStore } from '@renderer/stores/account-store'
import { useMineStore } from '@renderer/stores/mine-store'

const sections = [
  { id: 'profile', label: 'Profile' },
  { id: 'subscription', label: 'Subscription' },
  { id: 'billing', label: 'Billing' },
  { id: 'credits', label: 'Credits' },
] as const

type Section = (typeof sections)[number]['id']

function sectionFrom(value: string | null): Section {
  return sections.some((item) => item.id === value) ? (value as Section) : 'profile'
}

function naira(cents: number): string {
  const digits = cents % 100 === 0 ? 0 : 2
  return `₦${(cents / 100).toLocaleString('en-NG', { minimumFractionDigits: digits, maximumFractionDigits: 2 })}`
}

function when(ms: number): string {
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(ms)
}

function planLabel(profile: AccountUser | null): string {
  if (profile?.planName) return profile.planName
  if (!profile?.plan || profile.plan === 'none') return 'No plan'
  return profile.plan.slice(0, 1).toUpperCase() + profile.plan.slice(1)
}

const field = 'h-12 w-full rounded-2xl border border-white/10 bg-[#0c1018] px-4 text-sm outline-none transition duration-200 placeholder:text-[#8b93a7] focus:border-primary/70 focus:ring-2 focus:ring-primary/25'

export function ProfilePage(): ReactElement {
  const [params, setParams] = useSearchParams()
  const section = sectionFrom(params.get('section'))
  const apiBase = useAccountStore((state) => state.apiBase)
  const token = useAccountStore((state) => state.token)
  const profile = useAccountStore((state) => state.profile)
  const accountNotice = useAccountStore((state) => state.accountNotice)
  const setProfile = useAccountStore((state) => state.setProfile)
  const signOut = useAccountStore((state) => state.signOut)
  const credits = useMineStore((state) => state.credits)
  const creditLedger = useMineStore((state) => state.creditLedger)

  const [name, setName] = useState(profile?.name ?? '')
  const [email, setEmail] = useState(profile?.email ?? '')
  const [currentPassword, setCurrentPassword] = useState('')
  const [nextPassword, setNextPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [deleteEmail, setDeleteEmail] = useState('')
  const [reachable, setReachable] = useState<boolean | null>(null)
  const [plans, setPlans] = useState<AccountPlan[]>([])
  const [packs, setPacks] = useState<AccountCreditPack[]>([])
  const [clipCost, setClipCost] = useState<number | null>(null)
  const [invoices, setInvoices] = useState<AccountInvoice[]>([])
  const [accountCredits, setAccountCredits] = useState<{ balance: number; entries: AccountCreditEntry[] } | null>(null)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [billingInterval, setBillingInterval] = useState<'month' | 'year'>('month')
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
    if (useAccountStore.getState().token) setError('')
    void (async () => {
      try {
        await accountRequest('/api/health')
        if (!alive) return
        setReachable(true)
        setPlans(await accountRequest<AccountPlan[]>('/api/plans'))
        setPacks(await accountRequest<AccountCreditPack[]>('/api/credit-packs'))
        setClipCost((await accountRequest<{ credits: number }>('/api/clip-cost')).credits)
        const current = useAccountStore.getState().token
        if (!current) {
          setAccountCredits(null)
          setInvoices([])
          return
        }
        const user = await accountRequest<AccountUser>('/api/me')
        if (!alive) return
        setProfile(user)
        setName(user.name)
        setEmail(user.email)
        if (section === 'billing') setInvoices(await accountRequest<AccountInvoice[]>('/api/me/billing'))
        if (section === 'credits') setAccountCredits(await accountRequest('/api/me/credits'))
      } catch (cause) {
        if (!alive) return
        if (cause instanceof AccountError && cause.status === 401) {
          const signedIn = Boolean(useAccountStore.getState().token)
          if (signedIn) signOut()
          setError(useAccountStore.getState().accountNotice ?? 'Sign in again. The saved session is no longer valid.')
          setReachable(true)
          return
        }
        if (cause instanceof AccountError && cause.unreachable) {
          setReachable(false)
          setError(cause.message)
          return
        }
        setError(cause instanceof Error ? cause.message : 'The account could not be loaded.')
      }
    })()
    return () => {
      alive = false
    }
  }, [token, apiBase, section, setProfile, signOut])

  function showSection(next: Section): void {
    setError('')
    setNote('')
    setParams(next === 'profile' ? {} : { section: next })
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNote('')
    try {
      const result = await accountRequest<AccountUser & { note: string }>('/api/me', { method: 'PATCH', body: { name, email } })
      setProfile(result)
      setNote(result.note)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The profile was not saved.')
    } finally {
      setBusy(false)
    }
  }

  async function savePassword(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (nextPassword.length < 8) {
      setError('Use at least 8 characters for the new password.')
      return
    }
    if (nextPassword !== confirm) {
      setError('Those passwords do not match.')
      return
    }
    setBusy(true)
    setError('')
    setNote('')
    try {
      await accountRequest('/api/me/password', { method: 'POST', body: { currentPassword, nextPassword } })
      setCurrentPassword('')
      setNextPassword('')
      setConfirm('')
      setNote('Password updated.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The password was not changed.')
    } finally {
      setBusy(false)
    }
  }

  async function removeAccount(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNote('')
    try {
      const result = await accountRequest<{ note: string }>('/api/me', { method: 'DELETE', body: { email: deleteEmail } })
      signOut()
      setDeleteEmail('')
      setName('')
      setEmail('')
      setNote(result.note)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The account was not deleted.')
    } finally {
      setBusy(false)
    }
  }

  async function choosePack(packId: string): Promise<void> {
    setBusy(true)
    setError('')
    setNote('')
    try {
      const quote = await accountRequest<{ chargeKobo: number; paystackReady: boolean }>(`/api/payments/pack-quote?pack=${encodeURIComponent(packId)}`)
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
      const result = await accountRequest<{ note: string; balance: number }>('/api/me/credit-packs', {
        method: 'POST',
        body: { pack: packId, paymentReference },
      })
      setNote(result.note)
      setAccountCredits(await accountRequest('/api/me/credits'))
      setInvoices(await accountRequest<AccountInvoice[]>('/api/me/billing'))
      const user = await accountRequest<AccountUser>('/api/me')
      setProfile(user)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The credit pack was not saved.')
    } finally {
      setBusy(false)
    }
  }

  async function choosePlan(planId: string): Promise<void> {
    setBusy(true)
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
      const user = await accountRequest<AccountUser>('/api/me')
      setProfile(user)
      setAccountCredits(await accountRequest('/api/me/credits'))
      setInvoices(await accountRequest<AccountInvoice[]>('/api/me/billing'))
      setNote(result.note)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The plan was not saved.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-8 py-10">
      <header>
        <h1 className="text-3xl font-semibold">Profile</h1>
        <p className="mt-2 text-sm leading-6 text-[#8b93a7]">
          Your name, plan, and credit history for this account.
        </p>
      </header>
      <div className="flex flex-wrap gap-1" role="tablist" aria-label="Account">
        {sections.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={section === item.id}
            className={section === item.id ? 'rounded-full bg-white/10 px-3 py-1.5 text-sm' : 'rounded-full px-3 py-1.5 text-sm text-[#8b93a7]'}
            onClick={() => showSection(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {reachable === false ? <p role="alert" className="liquid-hint">{error}</p> : null}
      {reachable !== false && section !== 'profile' && error ? <p role="alert" className="liquid-hint">{error}</p> : null}
      {accountNotice ? <p className="text-sm text-[#ffc2b3]">{accountNotice}</p> : null}
      {note ? <p className="text-sm text-[#d7ffe4]">{note}</p> : null}

      {section === 'profile' ? (
        <>
          {profile && token ? (
            <>
              <MineCard>
                <h2 className="text-sm font-medium">Signed in as {profile.email}</h2>
                <p className="mt-2 text-sm text-[#9aa3b8]">Current plan: {planLabel(profile)}. Email is not confirmed. Clipora does not send mail.</p>
                <form noValidate className="mt-4 grid gap-3" onSubmit={(event) => void saveProfile(event)}>
                  <input className={field} aria-label="Name" placeholder="Name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} />
                  <input className={field} aria-label="Email" placeholder="Email" autoComplete="username" inputMode="email" value={email} onChange={(event) => setEmail(event.target.value)} />
                  <button type="submit" disabled={busy} className="liquid-action h-11 text-sm font-semibold text-white disabled:opacity-60">Save profile</button>
                </form>
              </MineCard>
              <MineCard>
                <h2 className="text-sm font-medium">Password</h2>
                <form noValidate className="mt-4 grid gap-3" onSubmit={(event) => void savePassword(event)}>
                  <input className={field} aria-label="Current password" placeholder="Current password" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
                  <input className={field} aria-label="New password" placeholder="New password" type="password" autoComplete="new-password" value={nextPassword} onChange={(event) => setNextPassword(event.target.value)} />
                  <input className={field} aria-label="Confirm new password" placeholder="Confirm new password" type="password" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} />
                  <button type="submit" disabled={busy} className="h-11 rounded-full border border-white/10 text-sm">Update password</button>
                </form>
              </MineCard>
              <div className="flex justify-between gap-3">
                <button type="button" className="h-10 rounded-full border border-white/10 px-4 text-sm" onClick={() => { signOut(); setNote('Signed out on this Mac.') }}>
                  Sign out
                </button>
              </div>
              <MineCard>
                <h2 className="text-sm font-medium">Delete account</h2>
                <p className="mt-2 text-sm leading-6 text-[#9aa3b8]">This removes the account from Clipora. Projects already on this Mac stay. Type the account email to confirm.</p>
                <form noValidate className="mt-4 flex gap-2" onSubmit={(event) => void removeAccount(event)}>
                  <input className={field} aria-label="Email to confirm deletion" placeholder="Email" autoComplete="off" value={deleteEmail} onChange={(event) => setDeleteEmail(event.target.value)} />
                  <button type="submit" disabled={busy} className="h-11 rounded-full border border-[#f07167]/40 px-4 text-sm text-[#ffc2b3]">Delete</button>
                </form>
              </MineCard>
            </>
          ) : null}
        </>
      ) : null}

      {section === 'subscription' ? (
        <div className="grid gap-4">
          <MineCard>
            <h2 className="text-sm font-medium">Your subscription</h2>
            {!token || !profile ? (
              <p className="mt-2 text-sm text-[#9aa3b8]">Sign in to see the plan on this account.</p>
            ) : (
              <>
                <p className="mt-2 text-2xl font-semibold text-primary">{planLabel(profile)}</p>
                <p className="mt-2 text-sm leading-6 text-[#9aa3b8]">
                  {profile.creditBalance} {profile.creditBalance === 1 ? 'credit' : 'credits'} on this account.
                  {currentPlan
                    ? ` ${naira(currentPlan.priceCents)} / ${currentPlan.interval}.`
                    : profile.plan === 'none'
                      ? ' No published plan is attached yet.'
                      : ''}
                </p>
              </>
            )}
          </MineCard>
          <p className="text-sm text-[#9aa3b8]">Pay with Paystack to subscribe. Annual billing adds 12× the monthly credits.</p>
          {plans.length > 0 ? (
            <div role="group" aria-label="Billing period" className="grid max-w-xs grid-cols-2 rounded-full bg-white/5 p-1">
              <button type="button" className={billingInterval === 'month' ? 'h-9 rounded-full bg-primary text-sm font-semibold text-white' : 'h-9 rounded-full text-sm text-[#9aa3b8]'} onClick={() => setBillingInterval('month')}>Monthly</button>
              <button type="button" className={billingInterval === 'year' ? 'h-9 rounded-full bg-primary text-sm font-semibold text-white' : 'h-9 rounded-full text-sm text-[#9aa3b8]'} onClick={() => setBillingInterval('year')}>Annual</button>
            </div>
          ) : null}
          <div className="grid gap-4 md:grid-cols-3">
            {plans.map((plan) => {
              const creditsShown = billingInterval === 'year' ? (plan.annualCredits ?? plan.credits * 12) : plan.credits
              return (
              <MineCard key={plan.id}>
                <h2 className="text-lg font-semibold">{plan.name}</h2>
                <p className="mt-2 text-2xl font-semibold text-primary">{naira(planAmount(plan))}</p>
                <p className="mt-2 text-sm text-[#9aa3b8]">
                  {creditsShown} credits / {billingInterval === 'year' ? 'year' : plan.interval}.
                  {billingInterval === 'year' && (plan.annualDiscountPercent ?? 0) > 0 ? ` ${plan.annualDiscountPercent}% off annual.` : ''}
                  {' '}{plan.detail}
                </p>
                <button
                  type="button"
                  disabled={!token || busy}
                  className={profile?.plan === plan.id
                    ? 'mt-4 h-9 w-full rounded-lg border border-primary/50 bg-primary/15 text-sm font-medium text-white'
                    : 'mt-4 h-9 w-full rounded-lg bg-primary text-sm font-medium text-white disabled:border disabled:border-white/10 disabled:bg-transparent disabled:text-[#9aa3b8]'}
                  onClick={() => void choosePlan(plan.id)}
                >
                  {profile?.plan === plan.id ? 'Current plan' : token ? (busy ? 'Working…' : 'Subscribe & pay') : 'Sign in to select'}
                </button>
              </MineCard>
              )
            })}
          </div>
          {plans.length === 0 && reachable !== false ? <p className="text-sm text-[#8b93a7]">Plans could not be loaded.</p> : null}
        </div>
      ) : null}

      {section === 'billing' ? (
        <MineCard>
          <h2 className="text-sm font-medium">Invoices</h2>
          <p className="mt-2 text-sm leading-6 text-[#9aa3b8]">Choosing a plan after sign-in stays not collected, because that page does not open checkout.</p>
          {!token ? <p className="mt-4 text-sm text-[#8b93a7]">Sign in to see invoices for your account.</p> : invoices.length === 0 ? (
            <p className="mt-4 text-sm text-[#8b93a7]">No invoices. Clipora is not charging a card.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {invoices.map((invoice) => (
                <li key={invoice.id} className="flex items-start justify-between gap-4 border-b border-white/6 pb-3 text-sm">
                  <span>
                    {invoice.description}
                    <span className="mt-1 block text-xs text-[#8b93a7]">{when(invoice.createdAt)}</span>
                  </span>
                  <span className="text-right">{naira(invoice.amountCents)}<span className="mt-1 block text-xs text-primary">{invoice.status.replaceAll('_', ' ')}</span></span>
                </li>
              ))}
            </ul>
          )}
        </MineCard>
      ) : null}

      {section === 'credits' ? (
        <div className="grid gap-4">
          <MineCard>
            <h2 className="text-sm font-medium">On this Mac</h2>
            <p className="mt-2 text-2xl font-semibold text-primary">{credits}</p>
            <p className="mt-2 text-sm leading-6 text-[#9aa3b8]">This session’s allowance. It starts at 14 and is not a purchase. It resets when you quit the app or use Logout.</p>
            {creditLedger.length === 0 ? <p className="mt-4 text-sm text-[#8b93a7]">No cuts have spent a credit in this session.</p> : (
              <ul className="mt-4 space-y-2 text-sm">
                {creditLedger.map((entry) => (
                  <li key={entry.id} className="flex justify-between gap-4 border-b border-white/6 py-2">
                    <span>{entry.reason}</span>
                    <span>{entry.delta} · {entry.balanceAfter} left</span>
                  </li>
                ))}
              </ul>
            )}
          </MineCard>
          <MineCard>
            <h2 className="text-sm font-medium">On your account</h2>
            {!token ? <p className="mt-2 text-sm text-[#9aa3b8]">Sign in to see credits kept by Clipora. New accounts start at zero until an admin adds credits.</p> : (
              <>
                <p className="mt-2 text-2xl font-semibold text-primary">{accountCredits?.balance ?? profile?.creditBalance ?? 0}</p>
                <p className="mt-2 text-sm leading-6 text-[#9aa3b8]">A cut on this Mac also spends {clipCost ?? 1} account {clipCost === 1 ? 'credit' : 'credits'} when the balance can cover it. The two balances are separate.</p>
                {accountNotice ? <p className="mt-3 text-sm text-[#ffc2b3]">{accountNotice}</p> : null}
                {(accountCredits?.entries.length ?? 0) === 0 ? <p className="mt-4 text-sm text-[#8b93a7]">No account credit history yet.</p> : (
                  <ul className="mt-4 space-y-2 text-sm">
                    {accountCredits?.entries.map((entry) => (
                      <li key={entry.id} className="flex justify-between gap-4 border-b border-white/6 py-2">
                        <span>{entry.reason}</span>
                        <span>{entry.delta > 0 ? `+${entry.delta}` : entry.delta} · {when(entry.createdAt)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </MineCard>
          <MineCard>
            <h2 className="text-sm font-medium">Credit packs</h2>
            <p className="mt-2 text-sm leading-6 text-[#9aa3b8]">Top up with Paystack. Credits are added to this account after payment succeeds.</p>
            {packs.length === 0 ? <p className="mt-4 text-sm text-[#8b93a7]">No credit packs yet.</p> : (
              <ul className="mt-4 space-y-3">
                {packs.map((pack) => (
                  <li key={pack.id} className="flex items-center justify-between gap-4 border-b border-white/6 pb-3">
                    <span>
                      <span className="block text-sm font-medium">{pack.name}</span>
                      <span className="mt-1 block text-xs text-[#8b93a7]">{pack.credits} credits · {naira(pack.priceCents)} · {pack.detail}</span>
                    </span>
                    <button type="button" className="h-9 shrink-0 rounded-lg bg-primary px-3 text-sm font-medium text-white disabled:opacity-50" disabled={!token || busy} onClick={() => void choosePack(pack.id)}>
                      {busy ? 'Working…' : 'Pay & top up'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!token && packs.length > 0 ? <p className="mt-3 text-sm text-[#8b93a7]">Sign in to choose a pack.</p> : null}
          </MineCard>
        </div>
      ) : null}
    </div>
  )
}
