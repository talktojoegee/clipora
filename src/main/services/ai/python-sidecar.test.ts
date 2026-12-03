import { describe, expect, it } from 'vitest'
import { inspectPythonSidecar } from './python-sidecar'

describe('python sidecar', () => {
  it('stays unconfigured when no command is set', () => {
    expect(inspectPythonSidecar({}).status).toBe('not-configured')
  })

  it('does not treat a configured command as a healthy sidecar', () => {
    const status = inspectPythonSidecar({ CLIPORA_PYTHON: '/usr/bin/python3' })
    expect(status.status).toBe('configured-unverified')
    expect(status.message).toContain('does not launch')
  })
})
