import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const preferences = sqliteTable('preferences', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: integer('updated_at').notNull(),
})

export const projects = sqliteTable('projects', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  status: text('status').notNull().default('draft'),
  sourceDurationMs: integer('source_duration_ms'),
  clipCount: integer('clip_count').notNull().default(0),
  storagePath: text('storage_path'),
  archivedAt: integer('archived_at'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
})

export const schema = { preferences, projects }
