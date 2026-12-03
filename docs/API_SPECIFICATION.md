# API specification

There is no HTTP API in this repository. The desktop contract is the IPC bridge `window.clipora`. Every call returns `{ ok: true, data }` or `{ ok: false, error: { code, message } }`. Payloads that fail Zod validation return `invalid-payload` and are not passed to the handler.

## Channels

| Channel | Input | Result |
| --- | --- | --- |
| `app:get-info` | none | App version, platform, paths, database status, FFmpeg lookup, Python status, OBS `not-connected`, credential backend |
| `preferences:get` | none | `{ sidebarCollapsed, lastOpenedProjectId, theme }` |
| `preferences:set` | partial preferences | Updated preferences |
| `projects:list` | `{ query?, status?: active\|archived\|all, sort?: updated\|created\|name }` | Project summaries. Default hides archived |
| `projects:create` | `{ name }` | New project and folder |
| `projects:rename` | `{ id, name }` | Updated project. Also rewrites `project.json` |
| `projects:duplicate` | `{ id }` | New id, name `Copy of …`, copied folder |
| `projects:archive` | `{ id }` | Status `archived` |
| `projects:restore` | `{ id }` | Status `draft` |
| `projects:delete` | `{ id }` | `{ id }`. Removes the project folder only |
| `dialog:open-videos` | none | `{ canceled, files[] }` with path, name, size and extension |

## Future HTTP API

Not implemented. When the NestJS service exists, the first routes are the ones named in the product brief (`/api/v1/auth/*`, devices, licenses, AI jobs, usage, models, sync, billing). The desktop app must call them with a user token from OS secure storage, never with a baked-in secret. AI analysis requests must include a consent flag and must not upload the original video file by default.

## Python sidecar protocol

Not implemented. The planned protocol is JSON Lines on stdin/stdout with request ids, job ids, progress, cancellation and heartbeats. Diagnostics go to stderr. `CLIPORA_PYTHON` only marks the binary as configured and unverified.
