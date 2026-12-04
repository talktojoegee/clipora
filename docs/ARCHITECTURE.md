# Clipora architecture

Clipora is a local-first Electron desktop app. The React editor is the product surface. Media, transcription and publishing stay behind process boundaries and are not faked as complete.

## Processes

| Process | Role |
| --- | --- |
| Main (`src/main`) | Window, menu, SQLite, IPC, FFmpeg lookup, credential and platform adapters |
| Preload (`src/preload/index.ts`) | CommonJS bridge. Exposes only `window.clipora` |
| Renderer (`src/renderer`) | HashRouter UI. No Node APIs |
| Shared (`src/shared`) | Zod IPC contracts and app constants |

The Python engine and NestJS backend are specified and not present yet. The desktop app runs without them.

## Security

- `contextIsolation: true`, `nodeIntegration: false`, sandboxed preload.
- Preload is forced to `out/preload/index.cjs` because a sandboxed preload cannot be ESM.
- IPC payloads are Zod-validated. Handlers return `{ ok, data }` or `{ ok, error }`.
- Credentials use Electron `safeStorage` (macOS Keychain, Windows DPAPI, Linux secret service). No secrets are written into the repo.
- Navigation away from the dev server or the packaged file URL is blocked.

## Persistence

SQLite lives at `~/Library/Application Support/Clipora/clipora.sqlite` on macOS (`userData`). Migrations are applied in order from `src/main/database/migrations.ts`.

Project folders live in `~/Documents/Clipora/Projects/<id>/` with `project.json` plus `source`, `audio`, `transcripts`, `analysis`, `clips`, `subtitles`, `thumbnails`, `renders` and `exports`. Original files outside that folder are never deleted.

## UI routes

| Route | Screen |
| --- | --- |
| `#/` | Editor workspace (sample timeline until a real source is imported) |
| `#/projects` | Project library backed by SQLite |
| `#/runtime` | Foundation diagnostics: FFmpeg, Python, OBS, database |

## What is real today

- Secure IPC, preferences, project create/rename/duplicate/archive/restore/delete/search/sort.
- Native multi-file video picker. Selected files are returned. They are not yet probed or copied.
- FFmpeg/FFprobe path lookup only. No transcode.
- Python sidecar status is `not-configured` unless `CLIPORA_PYTHON` is set, and even then it is not launched.
- OBS status is `not-connected`.

## Social publishing

Connected accounts use OAuth (loopback `127.0.0.1` callback). Access tokens are encrypted with `safeStorage` and stored on `social_accounts`. Schedule delivery (now or due, while the app is open) calls platform upload APIs from the main process. Publisher app credentials come from encrypted local storage or env (`CLIPORA_YOUTUBE_*`, `CLIPORA_TIKTOK_*`, `CLIPORA_META_*`, `CLIPORA_LINKEDIN_*`). Accounts connected only by handle (pre-OAuth) cannot publish until reconnected.

## What is still sample data

The editor transcript, waveform, caption and preview image are a local sample (`src/renderer/src/data/sample-project.ts` and `studio-preview.jpg`). Opening a project sets its name and `lastOpenedProjectId`. It does not yet load that project's media.
