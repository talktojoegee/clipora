import { drizzle, type SqliteRemoteDatabase } from 'drizzle-orm/sqlite-proxy'
import type { DatabaseSync, SQLInputValue } from 'node:sqlite'
import { preferencesSchema, type Preferences, type PreferencesPatch } from '@shared/schemas/ipc'
import { preferences, schema } from './schema'

export type AppDatabase = SqliteRemoteDatabase<typeof schema>

type ProxyMethod = 'run' | 'all' | 'values' | 'get'

export function createAppDatabase(sqlite: DatabaseSync): AppDatabase {
  return drizzle(async (sql, params, method: ProxyMethod) => {
    const statement = sqlite.prepare(sql)
    const values = params as SQLInputValue[]

    if (method === 'run') {
      statement.run(...values)
      return { rows: [] }
    }

    if (method === 'get') {
      const row = statement.get(...values) as unknown
      return { rows: Array.isArray(row) ? row : [] }
    }

    return { rows: statement.all(...values) as unknown[] }
  }, { schema })
}

const preferenceDefaults: Preferences = {
  sidebarCollapsed: false,
  lastOpenedProjectId: null,
  theme: 'dark',
  watchRecordings: false,
  recordingSource: 'obs',
  recordingReadyAction: 'wait',
  recordingOpenIn: 'home',
  recordingMinSec: 60,
  recordingMaxSec: 120,
  obsHost: '127.0.0.1',
  obsPort: 4455,
  openAtLogin: false,
  language: 'English',
  defaultClipCount: 5,
  activationKeyHint: null,
}

const preferenceKeys = Object.keys(preferenceDefaults) as Array<keyof Preferences>

function parseStoredJson(value: string | undefined, fallback: string): unknown {
  return JSON.parse(value ?? fallback) as unknown
}

export async function readPreferences(db: AppDatabase): Promise<Preferences> {
  const rows = await db.select().from(preferences).all()
  const values = new Map(rows.map((row) => [row.key, row.value]))

  const raw: Record<string, unknown> = { ...preferenceDefaults }
  for (const key of preferenceKeys) {
    const stored = values.get(key)
    if (stored == null) continue
    try {
      raw[key] = parseStoredJson(stored, JSON.stringify(preferenceDefaults[key]))
    } catch {
      raw[key] = preferenceDefaults[key]
    }
  }

  const parsed = preferencesSchema.safeParse(raw)
  if (!parsed.success) {
    throw new Error('Stored preferences could not be read.')
  }
  return parsed.data
}

export async function writePreferences(db: AppDatabase, patch: PreferencesPatch): Promise<Preferences> {
  const current = await readPreferences(db)
  const next: Preferences = {
    ...current,
    ...patch,
  }
  const checked = preferencesSchema.parse(next)
  const updatedAt = Date.now()

  for (const key of preferenceKeys) {
    const value = checked[key]
    await db
      .insert(preferences)
      .values({ key, value: JSON.stringify(value), updatedAt })
      .onConflictDoUpdate({
        target: preferences.key,
        set: { value: JSON.stringify(value), updatedAt },
      })
      .run()
  }

  return readPreferences(db)
}
