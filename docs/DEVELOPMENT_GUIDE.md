# Development guide

Requirements: Node 24, npm, macOS for the current Electron run. Windows packaging is configured and not verified here.

```bash
npm install
npm run dev
```

`postinstall` downloads the Electron binary. The dev window loads the renderer from Vite and the preload from `out/preload/index.cjs`.

## Checks

```bash
npm run typecheck
npm test
npm run lint
```

## Other commands

- `npm run build` — production main, preload and renderer.
- `npm run package:mac` — arm64 DMG via electron-builder. Unsigned until a signing identity is configured.
- `npm run package:win` — NSIS package. Not exercised on this machine.

## Data locations

- Database: `~/Library/Application Support/Clipora/clipora.sqlite`
- Projects: `~/Documents/Clipora/Projects/<uuid>/`

Quit the app before deleting those folders.

## Environment

| Variable | Effect |
| --- | --- |
| `CLIPORA_PYTHON` | Path recorded as a configured, unverified sidecar. The process is not started. |

FFmpeg and FFprobe are detected on `PATH`. They are not bundled.

## UI map

- `#/` editor. The back arrow opens projects.
- `#/projects` library. Create, rename, duplicate, archive, restore, delete and open are real SQLite and filesystem operations.
- `#/runtime` shows tool status. `not-connected` and `not-found` are honest.

Do not commit `.env` files or database files. `out/` and `release/` are gitignored.
