import type { CredentialBackend } from '@shared/types/desktop'
import { normalizePlatform } from './normalize-platform'

export interface CredentialBackendInfo {
  backend: CredentialBackend
  message: string
}

export function credentialBackendFor(platform: NodeJS.Platform): CredentialBackendInfo {
  const id = normalizePlatform(platform)

  if (id === 'darwin') {
    return {
      backend: 'macos-keychain',
      message: 'Secrets can be encrypted with the macOS Keychain through Electron safeStorage.',
    }
  }

  if (id === 'win32') {
    return {
      backend: 'windows-dpapi',
      message:
        'Secrets can be encrypted with Windows DPAPI through Electron safeStorage. Windows Credential Manager can be added behind the same service later.',
    }
  }

  return {
    backend: 'linux-secret-service',
    message: 'Secrets can be encrypted with the desktop secret service when Electron safeStorage is available.',
  }
}

export interface SafeStorageLike {
  isEncryptionAvailable: () => boolean
  encryptString: (plainText: string) => Buffer
  decryptString: (encrypted: Buffer) => string
}

export interface CredentialStore {
  backend: CredentialBackend
  message: string
  isAvailable: () => boolean
  encrypt: (plainText: string) => Buffer | null
  decrypt: (encrypted: Buffer) => string | null
}

export function createCredentialStore(platform: NodeJS.Platform, safeStorage: SafeStorageLike): CredentialStore {
  const info = credentialBackendFor(platform)

  return {
    backend: info.backend,
    message: info.message,
    isAvailable: () => safeStorage.isEncryptionAvailable(),
    encrypt: (plainText) => {
      if (!safeStorage.isEncryptionAvailable()) return null
      return safeStorage.encryptString(plainText)
    },
    decrypt: (encrypted) => {
      if (!safeStorage.isEncryptionAvailable()) return null
      return safeStorage.decryptString(encrypted)
    },
  }
}
