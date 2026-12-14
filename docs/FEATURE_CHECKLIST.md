# Feature checklist

- [x] Repository audit and architecture docs
- [x] Secure Electron shell, IPC, preferences, SQLite migrations
- [x] Project create, rename, duplicate, archive, restore, delete, search, sort
- [x] Per-project folder layout that does not touch original media
- [ ] Drag-and-drop import, native notifications, structured logs
- [ ] FFprobe metadata, thumbnails, import jobs
- [ ] Python sidecar: transcription, scenes, faces, candidates
- [ ] Consent-gated cloud clip analysis
- [ ] FFmpeg clip render queue and hardware-encoder fallback
- [x] Uploads places a video on linked picture and sound tracks in the open editor. Split, delete, and cut close the gap. Save writes the Studio setup into the project folder on this Mac
- [x] Clip Nuggets home: URL or local file, category, duration menus, nugget count, optional scan range, preview bar, active and history. Active has Clips, Quotes, Summary, Transcript, and Audio. Clips show the real start and end, and a local file can play that range. A YouTube link or uploaded local file starts a real cut through the account API (Ssemble). Quotes, summary, transcript, and viral scores come back with finished clips when the cut completes. A YouTube link is scanned for length and captions, and the preview uses the YouTube embed
- [x] Editor bound to a saved project timeline, transcript and preview
- [x] Caption and brand rendering (Studio preview + Share Download compose)
- [ ] Export presets
- [ ] Content Creator (`#/creator`): hidden from nav for now. Pick  clips, platforms, a caption, hashtags, and a time. Social accounts authorize via OAuth (encrypted tokens on this Mac). Schedule now / due times publish through platform APIs while the app is open. Requires publisher app credentials per network
- [x] OBS WebSocket connect, scene list, and import when a recording stops. The OBS canvas is not shown
- [x] Desktop notifications for recording start/stop/ready (when Watch my recordings is on), clip prepare, and ready-to-cut
- [x] Settings: account profile badge, OBS/vMix recording watch prefs, clip lengths, OBS password + test connection, system preferences (open at login, language, default clip count)
- [ ] Accounts licensing API for activation keys, release signing

Screens today: Home (`#/`), Content Creator (`#/creator`), Downloader, Subscription, Tutorial, Settings, OBS (`#/obs`), Studio (`#/studio`), projects (`#/projects`), runtime diagnostics (`#/runtime`). Export screens are not built. Before an import, Studio shows the sample portrait. After Import videos in the desktop window, the preview and the timeline use that file for the current session. Save keeps media copies, timeline, captions, text, uploads, gallery, and playhead in the project folder; opening the project from Projects restores that setup. OBS shows Connected only after the local WebSocket server accepts the session.

Web (`plaform/web-v2`, `npm run dev:web` / `build:web`): Home, Profile, Subscription, Settings (account + cut defaults), Tutorial. No Studio, Projects, OBS, Creator, or Downloader. See `docs/WEB.md`.
