import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { APP_VERSION } from './app'

describe('app constants', () => {
  it('matches the package version', () => {
    const packageJson = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8')) as {
      version: string
    }
    expect(packageJson.version).toBe(APP_VERSION)
  })
})
