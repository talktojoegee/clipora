import { X } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactElement } from 'react'
import { platformLabel } from '@renderer/data/social-platforms'
import { getDesktop, unwrap } from '@renderer/services/desktop'
import type { SocialPlatformId } from '@shared/schemas/ipc'

export function ConnectAccountModal({
  platform,
  onClose,
  onConnected,
}: {
  platform: SocialPlatformId
  onClose: () => void
  onConnected: (displayName: string) => void
}): ReactElement {
  const [clientId, setClientId] = useState('')
  const [clientSecret, setClientSecret] = useState('')
  const [configured, setConfigured] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const name = platformLabel(platform)
  const metaShared = platform === 'instagram' || platform === 'facebook'

  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const status = await unwrap(await getDesktop().social.publisherStatus())
        if (!alive) return
        setConfigured(status[platform]?.configured === true)
      } catch {
        if (alive) setConfigured(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [platform])

  async function ensurePublisherApp(): Promise<void> {
    if (configured) return
    const id = clientId.trim()
    const secret = clientSecret.trim()
    if (!id || !secret) {
      throw new Error(
        metaShared
          ? 'Enter your Meta app ID and app secret first.'
          : `Enter the ${name} client ID and client secret first.`,
      )
    }
    await unwrap(await getDesktop().social.savePublisherApp({ platform, clientId: id, clientSecret: secret }))
    if (metaShared) {
      const other: SocialPlatformId = platform === 'instagram' ? 'facebook' : 'instagram'
      await unwrap(await getDesktop().social.savePublisherApp({ platform: other, clientId: id, clientSecret: secret }))
    }
    setConfigured(true)
  }

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await ensurePublisherApp()
      const account = await unwrap(await getDesktop().social.connect({ platform }))
      onConnected(account.displayName ?? name)
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'This account could not be connected.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/65 p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="connect-account-title"
        className="w-full max-w-md rounded-2xl border border-white/10 bg-[#14141c] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
        onSubmit={(event) => void submit(event)}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="connect-account-title" className="text-base font-semibold">
              Connect {name}
            </h2>
            <p className="mt-1 text-xs leading-5 text-[#a3a3b5]">
              Authorize Clipora to post while this app is open. Tokens stay encrypted on this Mac. Your developer app must allow a loopback redirect to 127.0.0.1.
            </p>
          </div>
          <button type="button" className="grid size-8 place-items-center rounded-full text-[#c8c8d4] hover:bg-white/6" aria-label="Close" onClick={onClose}>
            <X className="size-4" />
          </button>
        </div>

        {configured === false ? (
          <div className="mt-4 space-y-3">
            <p className="text-xs leading-5 text-[#9aa3b8]">
              {metaShared
                ? 'Save a Meta app ID and secret once, then approve posting permissions in the browser.'
                : `Save your ${name} API client, then approve posting in the browser.`}
            </p>
            <label className="block text-xs text-[#9aa3b8]">
              {metaShared ? 'Meta app ID' : 'Client ID'}
              <input
                value={clientId}
                autoFocus
                className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#0c1018] px-3 text-sm text-white outline-none focus:border-primary/70"
                onChange={(event) => setClientId(event.target.value)}
              />
            </label>
            <label className="block text-xs text-[#9aa3b8]">
              {metaShared ? 'Meta app secret' : 'Client secret'}
              <input
                type="password"
                value={clientSecret}
                className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#0c1018] px-3 text-sm text-white outline-none focus:border-primary/70"
                onChange={(event) => setClientSecret(event.target.value)}
              />
            </label>
          </div>
        ) : configured === true ? (
          <p className="mt-4 text-xs leading-5 text-[#9aa3b8]">Publisher API credentials are ready. Continue to sign in and grant posting access.</p>
        ) : (
          <p className="mt-4 text-xs text-[#9aa3b8]">Checking publisher setup…</p>
        )}

        {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="h-9 rounded-lg border border-white/15 px-3 text-sm" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-white disabled:opacity-40" disabled={busy || configured == null}>
            {busy ? 'Waiting for browser…' : configured ? 'Authorize & connect' : 'Save & authorize'}
          </button>
        </div>
      </form>
    </div>
  )
}
