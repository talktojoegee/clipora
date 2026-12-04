import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { app, safeStorage } from 'electron'
import { z } from 'zod'
import { createCredentialStore } from '../platform/credential-store'

const storeSchema = z
  .object({
    obsPassword: z.string().max(500).optional(),
    activationKey: z.string().max(120).optional(),
  })
  .strict()

type SecretsStore = z.infer<typeof storeSchema>

function storePath(): string {
  return join(app.getPath('userData'), 'settings-secrets.enc')
}

function readStore(): SecretsStore {
  const path = storePath()
  if (!existsSync(path)) return {}
  try {
    const credentials = createCredentialStore(process.platform, safeStorage)
    if (!credentials.isAvailable()) return {}
    const plain = credentials.decrypt(readFileSync(path))
    if (!plain) return {}
    const parsed = storeSchema.safeParse(JSON.parse(plain))
    return parsed.success ? parsed.data : {}
  } catch {
    return {}
  }
}

function writeStore(store: SecretsStore): void {
  const credentials = createCredentialStore(process.platform, safeStorage)
  if (!credentials.isAvailable()) {
    throw new Error('Secure storage is unavailable, so this secret cannot be saved on this Mac.')
  }
  const encrypted = credentials.encrypt(JSON.stringify(storeSchema.parse(store)))
  if (!encrypted) throw new Error('This secret could not be encrypted.')
  mkdirSync(app.getPath('userData'), { recursive: true })
  writeFileSync(storePath(), encrypted)
}

export function getObsPassword(): string {
  return readStore().obsPassword ?? ''
}

export function setObsPassword(value: string): void {
  writeStore({ ...readStore(), obsPassword: value })
}

export function getActivationKey(): string {
  return readStore().activationKey ?? ''
}

export function setActivationKey(value: string): string {
  const trimmed = value.trim()
  writeStore({ ...readStore(), activationKey: trimmed })
  if (!trimmed) return ''
  if (trimmed.length <= 8) return trimmed
  return `${trimmed.slice(0, 3)}…${trimmed.slice(-4)}`
}
