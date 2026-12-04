import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { safeStorage } from 'electron'
import type { SocialPlatformId } from '@shared/schemas/ipc'
import { createCredentialStore } from '../../../platform/credential-store'
import {
  getSocialAccountTokens,
  listPublishableAccounts,
  saveSocialAccountTokens,
  type SocialAccountRow,
} from '../../../database/social-accounts'
import { refreshPlatformTokens } from '../oauth/connect'
import { platformNeedsRefresh, type SocialTokenBundle } from '../tokens'
import { publishFacebookVideo, publishInstagramReel } from './meta'
import { publishLinkedInVideo } from './linkedin'
import { publishTikTokVideo } from './tiktok'
import { publishYoutubeVideo } from './youtube'
import type { AppDatabase } from '../../../database/preferences'

export type PublishDestination = SocialPlatformId | 'shorts'

export interface PublishResultItem {
  destination: PublishDestination
  platform: SocialPlatformId
  ok: boolean
  remoteId: string | null
  detail: string
}

function accountPlatformFor(destination: PublishDestination): SocialPlatformId {
  return destination === 'shorts' ? 'youtube' : destination
}

async function withFreshTokens(
  db: AppDatabase,
  account: SocialAccountRow,
  platform: SocialPlatformId,
  tokens: SocialTokenBundle,
): Promise<SocialTokenBundle> {
  if (!platformNeedsRefresh(platform, tokens)) return tokens
  const fresh = await refreshPlatformTokens(platform, tokens)
  const store = createCredentialStore(process.platform, safeStorage)
  await saveSocialAccountTokens(db, store, {
    platform,
    displayName: fresh.displayName ?? account.displayName ?? platform,
    externalUserId: fresh.openId ?? account.externalUserId,
    scopes: fresh.scope ?? account.scopes,
    expiresAt: fresh.expiresAt ?? null,
    tokens: fresh,
  })
  return fresh
}

async function publishOne(input: {
  db: AppDatabase
  account: SocialAccountRow
  platform: SocialPlatformId
  destination: PublishDestination
  mediaPath: string
  caption: string
  title: string
}): Promise<PublishResultItem> {
  const store = createCredentialStore(process.platform, safeStorage)
  const tokens = getSocialAccountTokens(store, input.account)
  if (!tokens) {
    return {
      destination: input.destination,
      platform: input.platform,
      ok: false,
      remoteId: null,
      detail: 'Reconnect this account so Clipora can post with API access.',
    }
  }

  try {
    const fresh = await withFreshTokens(input.db, input.account, input.platform, tokens)
    let result: { remoteId: string; detail: string }
    if (input.platform === 'youtube') {
      result = await publishYoutubeVideo({
        tokens: fresh,
        mediaPath: input.mediaPath,
        title: input.title,
        description: input.caption,
      })
    } else if (input.platform === 'tiktok') {
      result = await publishTikTokVideo({ tokens: fresh, mediaPath: input.mediaPath, caption: input.caption })
    } else if (input.platform === 'facebook') {
      result = await publishFacebookVideo({ tokens: fresh, mediaPath: input.mediaPath, caption: input.caption })
    } else if (input.platform === 'instagram') {
      result = await publishInstagramReel({ tokens: fresh, mediaPath: input.mediaPath, caption: input.caption })
    } else {
      result = await publishLinkedInVideo({ tokens: fresh, mediaPath: input.mediaPath, caption: input.caption })
    }
    return {
      destination: input.destination,
      platform: input.platform,
      ok: true,
      remoteId: result.remoteId,
      detail: result.detail,
    }
  } catch (cause) {
    return {
      destination: input.destination,
      platform: input.platform,
      ok: false,
      remoteId: null,
      detail: cause instanceof Error ? cause.message : 'Publish failed.',
    }
  }
}

export async function publishToConnectedAccounts(input: {
  db: AppDatabase
  destinations: PublishDestination[]
  mediaPath: string
  caption: string
  title?: string
}): Promise<{ results: PublishResultItem[]; published: number; failed: number }> {
  const mediaPath = resolve(input.mediaPath)
  if (!existsSync(mediaPath)) throw new Error('The cut file is missing on this Mac. Save the batch from Home, then try again.')

  const accounts = await listPublishableAccounts(input.db)
  const byPlatform = new Map(accounts.map((account) => [account.platform, account]))
  const title = (input.title?.trim() || input.caption.trim().split('\n')[0] || 'Clipora clip').slice(0, 100)
  const results: PublishResultItem[] = []

  for (const destination of input.destinations) {
    const platform = accountPlatformFor(destination)
    const account = byPlatform.get(platform)
    if (!account) {
      results.push({
        destination,
        platform,
        ok: false,
        remoteId: null,
        detail: `Connect ${platform} with posting access first.`,
      })
      continue
    }
    results.push(
      await publishOne({
        db: input.db,
        account,
        platform,
        destination,
        mediaPath,
        caption: input.caption,
        title,
      }),
    )
  }

  return {
    results,
    published: results.filter((item) => item.ok).length,
    failed: results.filter((item) => !item.ok).length,
  }
}
