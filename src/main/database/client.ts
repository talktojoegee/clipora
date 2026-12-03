import { DatabaseSync } from 'node:sqlite'
import { migrations } from './migrations'

export function applyMigrations(sqlite: DatabaseSync): number {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY NOT NULL,
      applied_at INTEGER NOT NULL
    );
  `)

  const existing = sqlite.prepare('SELECT id FROM schema_migrations WHERE id = ?')
  const insert = sqlite.prepare('INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)')

  for (const migration of migrations) {
    if (existing.get(migration.id)) continue

    sqlite.exec('BEGIN')
    try {
      sqlite.exec(migration.sql)
      insert.run(migration.id, Date.now())
      sqlite.exec('COMMIT')
    } catch (error) {
      sqlite.exec('ROLLBACK')
      throw error
    }
  }

  const row = sqlite.prepare('SELECT COUNT(*) AS count FROM schema_migrations').get() as unknown
  if (Array.isArray(row)) return Number(row[0] ?? 0)
  if (row && typeof row === 'object' && 'count' in row) return Number(row.count ?? 0)
  return 0
}

export function openDatabase(filePath: string): { sqlite: DatabaseSync; schemaVersion: number } {
  const sqlite = new DatabaseSync(filePath, { returnArrays: true, timeout: 3000 })
  sqlite.exec('PRAGMA journal_mode = WAL')
  sqlite.exec('PRAGMA foreign_keys = ON')
  sqlite.exec('PRAGMA busy_timeout = 3000')
  const schemaVersion = applyMigrations(sqlite)
  return { sqlite, schemaVersion }
}
