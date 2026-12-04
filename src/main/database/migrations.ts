export interface Migration {
  id: string
  sql: string
}

export const migrations: Migration[] = [
  {
    id: '0001_init',
    sql: `
      CREATE TABLE preferences (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE projects (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft',
        source_duration_ms INTEGER,
        clip_count INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      INSERT INTO preferences (key, value, updated_at) VALUES
        ('sidebarCollapsed', 'false', 0),
        ('lastOpenedProjectId', 'null', 0),
        ('theme', '"dark"', 0);
    `,
  },
  {
    id: '0002_project_library',
    sql: `
      ALTER TABLE projects ADD COLUMN storage_path TEXT;
      ALTER TABLE projects ADD COLUMN archived_at INTEGER;

      CREATE INDEX IF NOT EXISTS projects_updated_at_idx ON projects (updated_at);
      CREATE INDEX IF NOT EXISTS projects_status_idx ON projects (status);

      CREATE TABLE source_videos (
        id TEXT PRIMARY KEY NOT NULL,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        file_name TEXT NOT NULL,
        stored_path TEXT NOT NULL,
        original_path TEXT,
        size_bytes INTEGER,
        duration_ms INTEGER,
        width INTEGER,
        height INTEGER,
        frame_rate REAL,
        video_codec TEXT,
        audio_codec TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX source_videos_project_idx ON source_videos (project_id);

      CREATE TABLE media_assets (
        id TEXT PRIMARY KEY NOT NULL,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        kind TEXT NOT NULL,
        path TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX media_assets_project_idx ON media_assets (project_id);

      CREATE TABLE transcripts (
        id TEXT PRIMARY KEY NOT NULL,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        source_video_id TEXT REFERENCES source_videos(id) ON DELETE CASCADE,
        language TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX transcripts_project_idx ON transcripts (project_id);

      CREATE TABLE transcript_segments (
        id TEXT PRIMARY KEY NOT NULL,
        transcript_id TEXT NOT NULL REFERENCES transcripts(id) ON DELETE CASCADE,
        start_ms INTEGER NOT NULL,
        end_ms INTEGER NOT NULL,
        speaker TEXT,
        text TEXT NOT NULL
      );
      CREATE INDEX transcript_segments_transcript_idx ON transcript_segments (transcript_id);

      CREATE TABLE scenes (
        id TEXT PRIMARY KEY NOT NULL,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        start_ms INTEGER NOT NULL,
        end_ms INTEGER NOT NULL
      );
      CREATE INDEX scenes_project_idx ON scenes (project_id);

      CREATE TABLE detected_faces (
        id TEXT PRIMARY KEY NOT NULL,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        time_ms INTEGER NOT NULL,
        x REAL NOT NULL,
        y REAL NOT NULL,
        width REAL NOT NULL,
        height REAL NOT NULL
      );
      CREATE INDEX detected_faces_project_idx ON detected_faces (project_id);

      CREATE TABLE clip_candidates (
        id TEXT PRIMARY KEY NOT NULL,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        start_ms INTEGER NOT NULL,
        end_ms INTEGER NOT NULL,
        title TEXT,
        origin TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX clip_candidates_project_idx ON clip_candidates (project_id);

      CREATE TABLE clips (
        id TEXT PRIMARY KEY NOT NULL,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        candidate_id TEXT REFERENCES clip_candidates(id) ON DELETE SET NULL,
        title TEXT NOT NULL,
        start_ms INTEGER NOT NULL,
        end_ms INTEGER NOT NULL,
        aspect TEXT NOT NULL DEFAULT '9:16',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX clips_project_idx ON clips (project_id);

      CREATE TABLE clip_edits (
        id TEXT PRIMARY KEY NOT NULL,
        clip_id TEXT NOT NULL REFERENCES clips(id) ON DELETE CASCADE,
        document TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE processing_jobs (
        id TEXT PRIMARY KEY NOT NULL,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        kind TEXT NOT NULL,
        status TEXT NOT NULL,
        progress REAL NOT NULL DEFAULT 0,
        message TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX processing_jobs_project_idx ON processing_jobs (project_id);

      CREATE TABLE render_jobs (
        id TEXT PRIMARY KEY NOT NULL,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        clip_id TEXT REFERENCES clips(id) ON DELETE SET NULL,
        status TEXT NOT NULL,
        progress REAL NOT NULL DEFAULT 0,
        output_path TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX render_jobs_project_idx ON render_jobs (project_id);

      CREATE TABLE export_files (
        id TEXT PRIMARY KEY NOT NULL,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        render_job_id TEXT REFERENCES render_jobs(id) ON DELETE SET NULL,
        path TEXT NOT NULL,
        preset TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX export_files_project_idx ON export_files (project_id);

      CREATE TABLE ai_cache (
        id TEXT PRIMARY KEY NOT NULL,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        cache_key TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        UNIQUE (project_id, cache_key)
      );

      CREATE TABLE social_accounts (
        id TEXT PRIMARY KEY NOT NULL,
        platform TEXT NOT NULL,
        status TEXT NOT NULL,
        display_name TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE scheduled_posts (
        id TEXT PRIMARY KEY NOT NULL,
        project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
        account_id TEXT REFERENCES social_accounts(id) ON DELETE SET NULL,
        status TEXT NOT NULL,
        caption TEXT,
        scheduled_for INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX scheduled_posts_project_idx ON scheduled_posts (project_id);

      CREATE TABLE brand_profiles (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        document TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `,
  },
  {
    id: '0003_social_publish_tokens',
    sql: `
      ALTER TABLE social_accounts ADD COLUMN auth_mode TEXT NOT NULL DEFAULT 'local';
      ALTER TABLE social_accounts ADD COLUMN token_blob TEXT;
      ALTER TABLE social_accounts ADD COLUMN scopes TEXT;
      ALTER TABLE social_accounts ADD COLUMN external_user_id TEXT;
      ALTER TABLE social_accounts ADD COLUMN token_expires_at INTEGER;
    `,
  },
]
