import { describe, expect, it } from 'vitest'
import { createCredentialStore } from './credential-store'

describe('credential store', () => {
  it('uses the macOS Keychain backend and reports when encryption is missing', () => {
    const store = createCredentialStore('darwin', {
      isEncryptionAvailable: () => false,
      encryptString: () => Buffer.from('encrypted'),
      decryptString: () => 'secret',
    })

    expect(store.backend).toBe('macos-keychain')
    expect(store.isAvailable()).toBe(false)
    expect(store.encrypt('token')).toBeNull()
    expect(store.decrypt(Buffer.from('x'))).toBeNull()
  })

  it('encrypts only when the platform store is available', () => {
    const store = createCredentialStore('win32', {
      isEncryptionAvailable: () => true,
      encryptString: (value) => Buffer.from(value),
      decryptString: (value) => value.toString(),
    })

    expect(store.backend).toBe('windows-dpapi')
    expect(store.decrypt(store.encrypt('token') ?? Buffer.from(''))).toBe('token')
  })
})
