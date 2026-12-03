import { describe, expect, it } from 'vitest'
import { preferencesPatchSchema } from './ipc'

describe('preferences patch schema', () => {
  it('accepts a sidebar change', () => {
    expect(preferencesPatchSchema.safeParse({ sidebarCollapsed: true }).success).toBe(true)
  })

  it('rejects unknown fields', () => {
    expect(preferencesPatchSchema.safeParse({ sidebarCollapsed: true, extra: true }).success).toBe(false)
  })

  it('rejects an empty project id', () => {
    expect(preferencesPatchSchema.safeParse({ lastOpenedProjectId: '' }).success).toBe(false)
  })
})
