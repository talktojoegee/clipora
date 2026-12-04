import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import {
  socialAccountSchema,
  type SocialAccount,
  type SocialPlatformId,
} from '@shared/schemas/ipc'
import { socialAccounts } from './schema'
import type { AppDatabase } from './preferences'
import type { CredentialStore } from '../platform/credential-store'
import { decryptTokenBundle, encryptTokenBundle, type SocialTokenBundle } from '../services/social/tokens'

export interface SocialAccountRow {
  id: string
  platform: SocialPlatformId
  status: 'connected' | 'disconnected'
  displayName: string | null
  authMode: 'local' | 'oauth'
  tokenBlob: string | null
  scopes: string | null
  externalUserId: string | null
  tokenExpiresAt: number | null
  createdAt: number
  updatedAt: number
}

function toRow(row: {
  id: string
  platform: string
  status: string
  displayName: string | null
  authMode?: string | null
  tokenBlob?: string | null
  scopes?: string | null
  externalUserId?: string | null
  tokenExpiresAt?: number | null
  createdAt: number
  updatedAt: number
}): SocialAccountRow {
  const platform = row.platform as SocialPlatformId
  return {
    id: row.id,
    platform,
    status: row.status === 'connected' ? 'connected' : 'disconnected',
    displayName: row.displayName,
    authMode: row.authMode === 'oauth' ? 'oauth' : 'local',
    tokenBlob: row.tokenBlob ?? null,
    scopes: row.scopes ?? null,
    externalUserId: row.externalUserId ?? null,
    tokenExpiresAt: row.tokenExpiresAt ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function toAccount(row: SocialAccountRow, canPublish: boolean): SocialAccount {
  const parsed = socialAccountSchema.safeParse({
    id: row.id,
    platform: row.platform,
    status: row.status,
    displayName: row.displayName,
    canPublish,
    authMode: row.authMode,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  })
  if (!parsed.success) throw new Error('A saved social account could not be read.')
  return parsed.data
}

export async function listSocialAccounts(db: AppDatabase, store?: CredentialStore): Promise<SocialAccount[]> {
  const rows = (await db.select().from(socialAccounts).all()).map(toRow)
  return rows
    .filter((account) => account.status === 'connected')
    .map((row) => {
      const hasTokens = store ? Boolean(decryptTokenBundle(store, row.tokenBlob)) : Boolean(row.tokenBlob)
      return toAccount(row, row.authMode === 'oauth' && hasTokens)
    })
    .sort((left, right) => left.platform.localeCompare(right.platform))
}

export async function listPublishableAccounts(db: AppDatabase): Promise<SocialAccountRow[]> {
  const rows = (await db.select().from(socialAccounts).all()).map(toRow)
  return rows.filter((account) => account.status === 'connected' && account.authMode === 'oauth' && Boolean(account.tokenBlob))
}

export function getSocialAccountTokens(store: CredentialStore, row: SocialAccountRow): SocialTokenBundle | null {
  return decryptTokenBundle(store, row.tokenBlob)
}

export async function saveSocialAccountTokens(
  db: AppDatabase,
  store: CredentialStore,
  input: {
    platform: SocialPlatformId
    displayName: string
    externalUserId: string | null
    scopes: string | null
    expiresAt: number | null
    tokens: SocialTokenBundle
  },
): Promise<SocialAccount> {
  const now = Date.now()
  const tokenBlob = encryptTokenBundle(store, input.tokens)
  const existing = (await db.select().from(socialAccounts).where(eq(socialAccounts.platform, input.platform)).all())[0]

  if (existing) {
    await db
      .update(socialAccounts)
      .set({
        status: 'connected',
        displayName: input.displayName,
        authMode: 'oauth',
        tokenBlob,
        scopes: input.scopes,
        externalUserId: input.externalUserId,
        tokenExpiresAt: input.expiresAt,
        updatedAt: now,
      })
      .where(eq(socialAccounts.id, existing.id))
      .run()
    return toAccount(
      toRow({
        ...existing,
        status: 'connected',
        displayName: input.displayName,
        authMode: 'oauth',
        tokenBlob,
        scopes: input.scopes,
        externalUserId: input.externalUserId,
        tokenExpiresAt: input.expiresAt,
        updatedAt: now,
      }),
      true,
    )
  }

  const id = randomUUID()
  await db
    .insert(socialAccounts)
    .values({
      id,
      platform: input.platform,
      status: 'connected',
      displayName: input.displayName,
      authMode: 'oauth',
      tokenBlob,
      scopes: input.scopes,
      externalUserId: input.externalUserId,
      tokenExpiresAt: input.expiresAt,
      createdAt: now,
      updatedAt: now,
    })
    .run()

  return {
    id,
    platform: input.platform,
    status: 'connected',
    displayName: input.displayName,
    canPublish: true,
    authMode: 'oauth',
    createdAt: now,
    updatedAt: now,
  }
}

export async function disconnectSocialAccount(db: AppDatabase, platform: SocialPlatformId): Promise<{ platform: SocialPlatformId }> {
  const existing = (await db.select().from(socialAccounts).where(eq(socialAccounts.platform, platform)).all())[0]
  if (!existing) return { platform }
  await db
    .update(socialAccounts)
    .set({
      status: 'disconnected',
      tokenBlob: null,
      scopes: null,
      externalUserId: null,
      tokenExpiresAt: null,
      authMode: 'local',
      updatedAt: Date.now(),
    })
    .where(eq(socialAccounts.id, existing.id))
    .run()
  return { platform }
}
