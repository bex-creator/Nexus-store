# Nexus Store

Nexus Store (apps/games store, creator hub, Nexus OS desktop, console mode and the collaborative **Studio**)
running on **Next.js (App Router) + PostgreSQL (Drizzle)**.

The original single 1.8 MB `index.html` was decoded and split into maintainable files. Every existing feature
(Firebase auth/Firestore/RTDB, store, publishing, admin, coins/ads, events, gifts, backups, beta testing,
Nexus AI, Nexus OS, console mode, PWA/offline, themes…) is preserved.

## Layout

```
src/app/route.ts                 GET /  → the store shell
src/app/api/ai                   server-side AI proxy (set GROQ_API_KEY to use your own key)
src/app/api/studio/templates     template gallery (PostgreSQL, auto-seeded)
src/app/api/studio/share         create sandboxed share links
src/app/p/[slug]/route.ts        serves shared projects with a CSP sandbox
src/lib/shell.ts                 composes head + markup partials + scripts
src/legacy/markup/*.html         HTML partials (one per view / modal / overlay) – concatenated by filename
src/legacy/manifest.ts           ordered CSS / JS lists
public/nexus/css/*.css           one stylesheet per concern (order matters)
public/nexus/js/loader.js        boot loader (Firebase first, then scripts sequentially)
public/nexus/js/firebase-bridge.js   Firebase ES-module imports exposed on window
public/nexus/js/app/NN-*.js      the main app, split by feature (shared global scope, load in order)
public/nexus/js/patches/*.js     small enhancement scripts that run while the body parses
public/nexus/js/studio-pro/*.js  Studio Pro (see below)
public/nexus/js/platform/*.js    command palette, shortcuts, deep links
```

## What's new

### Studio Pro
- **Monaco editor** (VS Code's engine): IntelliSense, formatting, find/replace, minimap, multi-cursor, themes, snippets.
  The old textarea stays as a compatibility facade, so realtime sync, presence, conflict handling and autosave are unchanged.
  Remote collaborator cursors are rendered as Monaco decorations.
- **Live preview**: device frames (phone / tablet / laptop / desktop, rotate, auto-fit), auto-run toggle, open in new tab.
- **Console + REPL** captured from the sandboxed preview (errors, warnings, logs, evaluate JS inside the page).
- **AI Copilot** (Ctrl+Shift+I): explain, fix bugs, responsive, polish, accessibility, clean-up, or free-form requests.
  Works on the selection or the whole file, always shows a diff first, applies as a single undoable edit with a safety snapshot.
- **Template gallery** (9 starters stored in PostgreSQL) and a template picker in the *New project* form.
- **Share preview links** (`/p/<slug>`) rendered in an isolated `sandbox` – can't touch the Store's storage.
- Layout modes (code / split / preview), column/row orientation, draggable gutter, status bar, change review, download/copy.

### Platform
- **Command palette** (Ctrl/⌘+K), `/` to search, `?` for shortcuts, deep links (`/?open=studio`).
- Boot screen with progress and a retry path, offline/online notices, PWA manifest + service worker served from `/`.
- AI goes through `/api/ai` – no key ships to the browser.

### Fixes
- The default Studio project template contained ~360 lines of leaked Store CSS; it is now a clean page.
- Two latent bugs in the publish wizard (`step.section`, `iconPreviewOriginal`) silently aborted its setup; fixed.
- The GitHub-Pages host lock was removed (the app is now served by Next.js).

## Configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection (templates + share links) |
| `GROQ_API_KEY` | optional – use your own Groq key for Nexus AI. Without it the previous shared worker is used |
| `NEXUS_AI_UPSTREAM` | optional – override the fallback AI worker URL |

Firebase settings live in `public/nexus/js/app/01-core-utils.js` (`myFirebaseConfig`).
