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

const preferenceKeys = {
  sidebarCollapsed: 'sidebarCollapsed',
  lastOpenedProjectId: 'lastOpenedProjectId',
  theme: 'theme',
} as const

function parseStoredJson(value: string | undefined, fallback: string): unknown {
  return JSON.parse(value ?? fallback) as unknown
}

export async function readPreferences(db: AppDatabase): Promise<Preferences> {
  const rows = await db.select().from(preferences).all()
  const values = new Map(rows.map((row) => [row.key, row.value]))

  const parsed = preferencesSchema.safeParse({
    sidebarCollapsed: parseStoredJson(values.get(preferenceKeys.sidebarCollapsed), 'false'),
    lastOpenedProjectId: parseStoredJson(values.get(preferenceKeys.lastOpenedProjectId), 'null'),
    theme: parseStoredJson(values.get(preferenceKeys.theme), '"dark"'),
  })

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
  const updatedAt = Date.now()

  const entries: Array<[string, unknown]> = [
    [preferenceKeys.sidebarCollapsed, next.sidebarCollapsed],
    [preferenceKeys.lastOpenedProjectId, next.lastOpenedProjectId],
    [preferenceKeys.theme, next.theme],
  ]

  for (const [key, value] of entries) {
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
