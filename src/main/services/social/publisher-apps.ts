import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { app, safeStorage } from 'electron'
import { z } from 'zod'
import type { SocialPlatformId } from '@shared/schemas/ipc'
import { createCredentialStore } from '../../platform/credential-store'

const appCredSchema = z
  .object({
    clientId: z.string().trim().min(1).max(240),
    clientSecret: z.string().trim().min(1).max(240),
  })
  .strict()

const storeSchema = z.record(z.string(), appCredSchema)

export type PublisherAppCreds = z.infer<typeof appCredSchema>
export type PublisherAppsStore = Partial<Record<SocialPlatformId, PublisherAppCreds>>

const envMap: Record<SocialPlatformId, { id: string; secret: string }> = {
  youtube: { id: 'CLIPORA_YOUTUBE_CLIENT_ID', secret: 'CLIPORA_YOUTUBE_CLIENT_SECRET' },
  tiktok: { id: 'CLIPORA_TIKTOK_CLIENT_KEY', secret: 'CLIPORA_TIKTOK_CLIENT_SECRET' },
  instagram: { id: 'CLIPORA_META_APP_ID', secret: 'CLIPORA_META_APP_SECRET' },
  facebook: { id: 'CLIPORA_META_APP_ID', secret: 'CLIPORA_META_APP_SECRET' },
  linkedin: { id: 'CLIPORA_LINKEDIN_CLIENT_ID', secret: 'CLIPORA_LINKEDIN_CLIENT_SECRET' },
}

function storePath(): string {
  return join(app.getPath('userData'), 'publisher-apps.enc')
}

function readDiskStore(): PublisherAppsStore {
  const path = storePath()
  if (!existsSync(path)) return {}
  try {
    const credentials = createCredentialStore(process.platform, safeStorage)
    if (!credentials.isAvailable()) return {}
    const plain = credentials.decrypt(readFileSync(path))
    if (!plain) return {}
    const parsed = storeSchema.safeParse(JSON.parse(plain))
    if (!parsed.success) return {}
    const out: PublisherAppsStore = {}
    for (const [key, value] of Object.entries(parsed.data)) {
      if (key === 'youtube' || key === 'tiktok' || key === 'instagram' || key === 'facebook' || key === 'linkedin') {
        out[key] = value
      }
    }
    return out
  } catch {
    return {}
  }
}

function writeDiskStore(store: PublisherAppsStore): void {
  const credentials = createCredentialStore(process.platform, safeStorage)
  if (!credentials.isAvailable()) {
    throw new Error('Secure storage is unavailable, so publisher app credentials cannot be saved on this Mac.')
  }
  const encrypted = credentials.encrypt(JSON.stringify(store))
  if (!encrypted) throw new Error('Publisher app credentials could not be encrypted.')
  mkdirSync(app.getPath('userData'), { recursive: true })
  writeFileSync(storePath(), encrypted)
}

function fromEnv(platform: SocialPlatformId): PublisherAppCreds | null {
  const keys = envMap[platform]
  const clientId = process.env[keys.id]?.trim() ?? ''
  const clientSecret = process.env[keys.secret]?.trim() ?? ''
  if (!clientId || !clientSecret) return null
  return { clientId, clientSecret }
}

export function getPublisherApp(platform: SocialPlatformId): PublisherAppCreds | null {
  const disk = readDiskStore()[platform]
  if (disk) return disk
  return fromEnv(platform)
}

export function publisherConfigured(platform: SocialPlatformId): boolean {
  return getPublisherApp(platform) != null
}

export function listPublisherStatus(): Record<SocialPlatformId, { configured: boolean; source: 'saved' | 'env' | 'missing' }> {
  const disk = readDiskStore()
  const platforms: SocialPlatformId[] = ['tiktok', 'instagram', 'youtube', 'facebook', 'linkedin']
  const out = {} as Record<SocialPlatformId, { configured: boolean; source: 'saved' | 'env' | 'missing' }>
  for (const platform of platforms) {
    if (disk[platform]) {
      out[platform] = { configured: true, source: 'saved' }
    } else if (fromEnv(platform)) {
      out[platform] = { configured: true, source: 'env' }
    } else {
      out[platform] = { configured: false, source: 'missing' }
    }
  }
  return out
}

export function savePublisherApp(platform: SocialPlatformId, creds: PublisherAppCreds): void {
  const parsed = appCredSchema.parse(creds)
  const next = { ...readDiskStore(), [platform]: parsed }
  writeDiskStore(next)
}

export function clearPublisherApp(platform: SocialPlatformId): void {
  const current = readDiskStore()
  delete current[platform]
  writeDiskStore(current)
}

export function publisherSetupHint(platform: SocialPlatformId): string {
  const keys = envMap[platform]
  if (platform === 'instagram' || platform === 'facebook') {
    return `Save a Meta app ID and secret for ${platform}, or set ${keys.id} and ${keys.secret}.`
  }
  return `Save a client ID and secret for ${platform}, or set ${keys.id} and ${keys.secret}.`
}
