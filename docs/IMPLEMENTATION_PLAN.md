# Implementation plan

Status after the repository audit and the project-library phase. Phases are not marked complete unless the acceptance criteria are met.

## Phase 0 — Audit

Complete. This document and the companion docs describe the repository as it exists.

## Phase 1 — Desktop foundation

Acceptance met: the app launches on macOS and the renderer talks to main through the validated bridge.

Done: Electron 45, electron-vite, secure preload, IPC allowlist, menu, single instance, SQLite open, preferences, native video dialog, CSP, platform chrome and credential adapters, Vitest.

Still open before calling the foundation finished in full:

- Drag-and-drop import.
- Native notifications.
- Structured application log file.

## Phase 2 — Local database and projects

Acceptance met for project records: create, rename, duplicate, archive, restore, delete, search, filter and sort survive restart. Each new project gets its own folder. Deleting a project removes only that folder.

The media, transcript, clip, job, social and brand tables exist and are empty. They are reserved for later phases. There is no recycle bin beyond archive. External library locations are not selectable yet; the library root is `Documents/Clipora/Projects`.

## Phase 3 — Media import and FFmpeg

Next. Copy or reference imports into `source/`, run FFprobe, persist `source_videos`, generate a thumbnail, and show progress. Do not mark a file imported until probe succeeds.

## Phases 4–17

Not started. Order stays as specified: local Python analysis, optional cloud AI, clip render, a real editor timeline bound to project data, captions, export, social scheduling with honest platform status, OBS WebSocket, NestJS accounts, licensing, settings, performance tests, macOS release, then Windows packaging.

Cloud, Redis, S3 and billing stay out of the desktop tree until a desktop feature needs them. Local editing must keep working offline.

## Decisions already made

- Drizzle uses `sqlite-proxy` over Node's `node:sqlite` because `drizzle-orm/node-sqlite` is not in the installed Drizzle release.
- HashRouter, because the packaged renderer loads from `file://`.
- No upload of source video. Cloud calls, when added, will require an explicit consent flag stored with the job.
- Hardware encoders are named as candidates and are not probed yet.
