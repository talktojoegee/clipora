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

export const socialAccounts = sqliteTable('social_accounts', {
  id: text('id').primaryKey(),
  platform: text('platform').notNull(),
  status: text('status').notNull(),
  displayName: text('display_name'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
  // Added in 0003 — keep after created/updated to match ALTER TABLE column order with array rows.
  authMode: text('auth_mode').notNull().default('local'),
  tokenBlob: text('token_blob'),
  scopes: text('scopes'),
  externalUserId: text('external_user_id'),
  tokenExpiresAt: integer('token_expires_at'),
})

export const schema = { preferences, projects, socialAccounts }
