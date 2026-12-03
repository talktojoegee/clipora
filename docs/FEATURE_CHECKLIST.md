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
- [x] Uploads places a video on linked picture and sound tracks in the open editor. Split, delete, and cut close the gap. The edit stays in the session until a project save exists
- [x] Mine Nuggets home: URL or local file, category, duration menus, nugget count, optional scan range, preview bar, active mine and history. Active has Clips, Quotes, Summary, Transcript, and Audio. Clips show the real start and end, and a local file can play that range. Quotes, summary, transcript, and viral scores need words Clipora does not have yet. A YouTube link is scanned for length and captions, and the preview uses the YouTube embed. Download, transcription, billing, and model scores are not connected
- [ ] Editor bound to a saved project timeline, transcript and preview
- [x] Caption and brand rendering (Studio preview + Share Download compose)
- [ ] Export presets
- [x] Content Creator (`#/creator`): pick mined clips, platforms, a caption, hashtags, and a time. The queue stays on this Mac. No social account is connected, so nothing is published
- [x] OBS WebSocket connect, scene list, and import when a recording stops. The OBS canvas is not shown
- [ ] Accounts, licensing, settings, release signing

Screens today: Home (`#/`), Content Creator (`#/creator`), Downloader, Subscription, Tutorial, Settings, OBS (`#/obs`), Studio (`#/studio`), projects (`#/projects`), runtime diagnostics (`#/runtime`). Export screens are not built. Before an import, Studio shows the sample portrait. After Import videos in the desktop window, the preview and the timeline use that file for the current session. The edit is not written into the project database yet. OBS shows Connected only after the local WebSocket server accepts the session.
