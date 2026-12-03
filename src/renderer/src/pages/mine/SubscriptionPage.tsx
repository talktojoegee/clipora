import { useEffect, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import { MineCard } from '@renderer/pages/mine/MineShell'
import { accountRequest, AccountError, type AccountCreditPack, type AccountPlan, type AccountUser } from '@renderer/services/account-api'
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
  const [error, setError] = useState('')
  const currentPlan = plans.find((plan) => plan.id === profile?.plan)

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

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-8 py-10">
      <header className="text-center">
        <h1 className="text-3xl font-semibold">Subscription</h1>
        <p className="mt-2 text-sm text-[#8b93a7]">These are the published plans. Choosing one on Profile records it on your account and does not charge a card.{clipCost == null ? '' : ` Each clip spends ${clipCost} account ${clipCost === 1 ? 'credit' : 'credits'}.`}</p>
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
      {!error && plans.length === 0 ? <p className="text-center text-sm text-[#8b93a7]">No published plans yet.</p> : null}
      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((plan) => (
          <MineCard key={plan.id}>
            <h2 className="text-lg font-semibold">{plan.name}</h2>
            <p className="mt-2 text-2xl font-semibold text-primary">{naira(plan.priceCents)}<span className="text-sm font-normal text-[#9aa3b8]"> / {plan.interval}</span></p>
            <p className="mt-2 text-sm text-[#9aa3b8]">{plan.credits} credits. {plan.detail}</p>
            <button
              type="button"
              className={profile?.plan === plan.id
                ? 'mt-4 h-9 w-full rounded-lg border border-primary/50 bg-primary/15 text-sm font-medium text-white'
                : 'mt-4 h-9 w-full rounded-lg bg-primary text-sm font-medium text-white'}
              onClick={() => navigate('/account?section=subscription')}
            >
              {profile?.plan === plan.id ? 'Current plan' : 'Choose on Profile'}
            </button>
          </MineCard>
        ))}
      </div>
      <header className="text-center">
        <h2 className="text-2xl font-semibold">Credit packs</h2>
        <p className="mt-2 text-sm text-[#8b93a7]">A pack is a top-up for when the monthly allowance runs out. Choosing one does not add credits or charge a card until payment is fulfilled.</p>
      </header>
      {packs.length === 0 ? <p className="text-center text-sm text-[#8b93a7]">No credit packs yet.</p> : null}
      <div className="grid gap-4 md:grid-cols-3">
        {packs.map((pack) => (
          <MineCard key={pack.id}>
            <h2 className="text-lg font-semibold">{pack.name}</h2>
            <p className="mt-2 text-2xl font-semibold text-primary">₦{Math.round(pack.priceCents / 100).toLocaleString('en-NG')}</p>
            <p className="mt-2 text-sm text-[#9aa3b8]">{pack.credits} credits. {pack.detail}</p>
            <button type="button" className="mt-4 h-9 w-full rounded-lg bg-primary text-sm font-medium text-white" onClick={() => navigate('/account?section=credits')}>
              Top up on Profile
            </button>
          </MineCard>
        ))}
      </div>
    </div>
  )
}
