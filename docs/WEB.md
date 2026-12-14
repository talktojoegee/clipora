# Clipora web

Browser build of Clipora on branch `plaform/web-v2`. Same account API as Desktop (`https://api.clipora.ng`). **Studio is not included.**

## What ships

- Marketing landing with top nav (Home, Features, Pricing, Download, About, Support)
- Sign in / register at `#/signin`, then workspace at `#/app`
- Profile, Subscription, credits / Paystack
- Home: YouTube URL cuts and device file upload cuts; Active / History; clip playback via API tickets
- Settings: account badge + language / default clip count
- Tutorial, support WhatsApp link

## What stays Desktop-only

- Studio / timeline editor
- Projects library (SQLite)
- OBS / recording watch
- Content Creator publish
- Downloader, save-to-disk batches, native notifications shell

## Commands

```bash
npm run dev:web      # http://127.0.0.1:5174
npm run build:web    # dist/web
npm run preview:web
```

Surface flag: `VITE_CLIPORA_SURFACE=web` (set in `vite.config.web.ts`).

Account API: web always uses `https://api.clipora.ng` (not `127.0.0.1:4000`).

## Hostinger

Ship `dist/web` to apex **`https://clipora.ng`** (landing + Sign in + workspace). Account API stays **`https://api.clipora.ng`**.

- Replace only SPA files at `public_html` root (`index.html`, `assets/`, `logo.png`, `.htaccess`).
- Do **not** run a full-site archive deploy that would wipe `admin/` or `api/`.
- Do **not** seed WordPress/headless content.
- CORS already allows `*.clipora.ng` on the API.
