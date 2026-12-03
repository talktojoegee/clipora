# Database schema

SQLite file: application userData `clipora.sqlite`. `PRAGMA foreign_keys = ON`. Migrations: `0001_init`, `0002_project_library`.

## preferences

| Column | Type | Notes |
| --- | --- | --- |
| key | TEXT PK | `sidebarCollapsed`, `lastOpenedProjectId`, `theme` |
| value | TEXT | JSON |
| updated_at | INTEGER | Unix ms |

## projects

| Column | Type | Notes |
| --- | --- | --- |
| id | TEXT PK | UUID |
| name | TEXT | |
| status | TEXT | `draft`, `processing`, `ready`, `failed`, `archived` |
| source_duration_ms | INTEGER | Nullable until a source is probed |
| clip_count | INTEGER | Default 0 |
| storage_path | TEXT | Folder under the project library. Nullable only for rows created before migration 0002 |
| archived_at | INTEGER | Set when archived |
| created_at, updated_at | INTEGER | |

Indexes: `updated_at`, `status`.

## Reserved tables

Created empty in `0002_project_library`. Child rows cascade when a project is deleted. No application code writes them yet.

- `source_videos` — imported file metadata. `original_path` is a reference. The bytes, once copied, live under the project `source/` folder.
- `media_assets` — thumbnails and derived files.
- `transcripts`, `transcript_segments`
- `scenes`, `detected_faces`
- `clip_candidates`, `clips`, `clip_edits` (`document` is JSON)
- `processing_jobs`, `render_jobs`, `export_files`
- `ai_cache` — unique `(project_id, cache_key)`
- `social_accounts` — status only. Tokens must not be stored in this table; they belong in OS secure storage.
- `scheduled_posts`
- `brand_profiles` — `document` JSON

Application settings stay in `preferences`. There is no second settings table.
