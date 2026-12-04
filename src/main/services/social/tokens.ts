import { z } from 'zod'
import type { SocialPlatformId } from '@shared/schemas/ipc'
import type { CredentialStore } from '../../platform/credential-store'

export const socialTokenBundleSchema = z
  .object({
    accessToken: z.string().min(1),
    refreshToken: z.string().min(1).optional(),
    expiresAt: z.number().int().nonnegative().optional(),
    tokenType: z.string().optional(),
    scope: z.string().optional(),
    openId: z.string().optional(),
    pageId: z.string().optional(),
    pageAccessToken: z.string().optional(),
    igUserId: z.string().optional(),
    personUrn: z.string().optional(),
    displayName: z.string().optional(),
  })
  .strict()

export type SocialTokenBundle = z.infer<typeof socialTokenBundleSchema>

export function encryptTokenBundle(store: CredentialStore, bundle: SocialTokenBundle): string {
  if (!store.isAvailable()) throw new Error('Secure storage is unavailable, so account tokens cannot be saved.')
  const encrypted = store.encrypt(JSON.stringify(socialTokenBundleSchema.parse(bundle)))
  if (!encrypted) throw new Error('Account tokens could not be encrypted.')
  return encrypted.toString('base64')
}

export function decryptTokenBundle(store: CredentialStore, blob: string | null | undefined): SocialTokenBundle | null {
  if (!blob) return null
  if (!store.isAvailable()) return null
  try {
    const plain = store.decrypt(Buffer.from(blob, 'base64'))
    if (!plain) return null
    const parsed = socialTokenBundleSchema.safeParse(JSON.parse(plain))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export function tokenStillFresh(bundle: SocialTokenBundle, skewMs = 60_000): boolean {
  if (bundle.expiresAt == null) return true
  return bundle.expiresAt > Date.now() + skewMs
}

export function platformNeedsRefresh(platform: SocialPlatformId, bundle: SocialTokenBundle): boolean {
  if (tokenStillFresh(bundle)) return false
  return Boolean(bundle.refreshToken) || platform === 'tiktok' || platform === 'youtube' || platform === 'linkedin'
}
