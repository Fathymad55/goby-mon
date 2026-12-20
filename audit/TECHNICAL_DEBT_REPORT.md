# TECHNICAL_DEBT_REPORT — Goby mon (v0.99.428)

Ordered by blast radius. Each item: what it is, how it bit us (or will), and the smallest honest fix.

## D1 — One thread does everything (Critical)
Preview draw, effects, timeline maths, decoding orchestration and export all run on the renderer main thread. Only 3 modules use a Worker (`audiofx.js`, `cv.js`, `st-bgcut.js`).
**Evidence:** `grep "new Worker("` → 3 files; rAF during playback on the demo project measured **49 fps** in headless software rendering, and export blocks the UI.
**Cost:** any long export freezes the window; a heavy project drops frames while editing.
**Smallest fix:** move the export loop and per-frame effect chain into a Worker + OffscreenCanvas behind the existing `drawFrame` interface. No UI change.

## D2 — No module system, 213 global scripts, one god-module (Critical)
`app.js` is 439 KB / 4,274 lines holding state, timeline, inspector, drawing and export glue. Every other file adds more globals to `window`. There is no bundler, no imports, no TypeScript, no lint.
**How it bit us today:** a `const DEF_FONT` declared near the end of `app.js` was read by `addClip()` during the demo build at boot → `Cannot access 'DEF_FONT' before initialization` → **the whole script aborted and a fresh browser got an empty page**. It shipped in 0.99.419 and stayed until 0.99.428 (8 versions, ~3 hours).
**Smallest fix:** (a) a boot smoke gate that fails CI on any pageerror — already exists, but see D5; (b) split `app.js` along the seams that already exist (state / timeline / draw / export) into ES modules loaded with `<script type="module">`, keeping globals as a temporary shim.

## D3 — Duplicated, hand-copied build trees (High)
`docs/` (2,501 tracked files, 494 MB) and `electron/app/` (2,491 tracked files, 494 MB) are two copies of the same renderer, plus an untracked `dist/` (434 MB). `build.py` copies file-by-file and can silently miss one — this already happened with `imgmotion.js`.
**Cost:** every feature ships twice; drift is invisible until a user hits it; the git pack is 229 MiB.
**Smallest fix:** make `docs/` the single built artifact (CI-generated, git-ignored) and have `electron-builder` consume the same artifact. Keep one copy in the repo only if Pages requires it.

## D4 — Feature verification is anecdotal (High)
No unit tests, no golden-image tests, no per-feature regression suite. `tests/smoke.py` covers 5 flows (boot, add media, 4 effect types, one export, autosave/reload) and `tests/ui_audit.py` checks layout. Of ~120 inventory rows, only ~15 have end-to-end evidence.
**Cost:** today's inventory could only mark ~13% of features "fully functional". Everything else is "reachable but unverified" — which is exactly the state that produces fake-looking tools.
**Smallest fix:** one Playwright test per library tab and per studio tool that (1) opens the tool, (2) applies it, (3) exports 1 second, (4) ffprobe-checks the file. Generate the list from `STC.reg`.

## D5 — CI is not a gate (High)
`smoke` runs on every push but nothing blocks a release on it, and no alert fires on red. It was red from 14:23 to 17:35 today while 8 versions shipped (0.99.419→427, all with the boot crash).
**Smallest fix:** make `build-win`/`build-android` depend on `smoke` success, and fail the release job if smoke is red.

## D6 — Repo and payload weight (Medium)
229 MiB git pack; `vendor/` 194 MB (ASR 108, ffmpeg 31, models 26, mediabunny 19, OpenCV 10); `assets/` 232 MB; ~774 MB of APK files sitting in `android/` on the working tree. A cold page load transfers **14.6 MB / 212 requests** (4.46 MB of JS across 193 scripts).
**Smallest fix:** lazy-load ASR/OpenCV/models on first use (they are not needed to open a project); move APKs out of the tree; serve vendor blobs from a CDN or cache with long-lived hashes.

## D7 — Project format has a version but no migration path (Medium)
`{app:"goby-mon", format:"gobyproj", v:2}` is written, but there is no `migrate(project)` function; old files are loaded as-is. Media is embedded as base64 under a size cap, with `embedded:false` entries that depend on the original file paths.
**Smallest fix:** add `migrate()` with `v1→v2→…` steps and a fixture file per version in `tests/fixtures/`.

## D8 — Autosave in localStorage (Medium)
`montage-autosave` + `-bak` in `localStorage` (≈5 MB quota). Large projects silently fail to autosave when the quota is hit.
**Smallest fix:** move autosave to IndexedDB (already used elsewhere) with a bounded ring of snapshots.

## D9 — Secrets and signing (Low, currently OK)
Keystore lives outside the repo (`~/keys/goby-mon.jks` + `.pass`), `local_apk.sh` verifies the certificate fingerprint before publishing. Keep it that way; never let the keystore or its password enter the repo or a message.

## D10 — Accessibility / i18n of the shell (Low)
UI strings are hard-coded Arabic in JS; `i18n.js` covers only part of the app. No keyboard-only path through the panels, no ARIA labels on icon buttons.

## Debt we already paid today (for the record)
- Stale deploy: build stamp + real loaded version in the badge + cache/SW purge (D-fixed in 0.99.424-427).
- Export hang with no message: per-step timeouts + step log + copy-report (0.99.421).
- Boot crash: D2 above (0.99.428).
