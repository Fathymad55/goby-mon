# CURRENT_ARCHITECTURE — Goby mon (v0.99.428)

> Phase 1 audit document. Evidence = code in this repo at commit `e3280f3`/`6484db5` + measurements run locally on 2026-12-20.
> Nothing here is a proposal; proposals are in `MIGRATION_ROADMAP.md`.

## 1. Shape of the product

| Layer | What exists today |
|---|---|
| Desktop shell | Electron 33.2 (`electron/main.js`, 11 KB), `electron-builder` 25.1.8 → NSIS installer + portable exe, `electron-updater` 6.3.9 |
| Renderer | Plain JavaScript (no framework, no bundler, no modules). `index.html` loads **193 `<script>` tags**; **213 root `.js` files, 4.98 MB** of source |
| Canvas | 2D canvas for the preview + compositing, WebGL for the GL transition/3D modules (`gltrans.js`, `st-stage3d.js`, `models3d.js`) |
| Media engine | `ffmpeg.wasm` (`vendor/ffmpeg`, 31 MB) + own MP4 muxer (`mp4muxer.js`, 72 KB) + `mediabunny` (`vendor/mp`, 19 MB) |
| Computer vision | `OpenCV.js` (`vendor/cv`, 10 MB, 95 call sites) for background removal / masks / tracking |
| ASR | `vendor/asr` (108 MB) + `asr.js`, used by the subtitle tool |
| TTS | Local Python sidecar (`tts/`, started by `electron/tts.js`) on `127.0.0.1:3901`; Web Speech fallback in browser |
| Storage | Project JSON `{app:"goby-mon",format:"gobyproj",v:2}`; autosave in `localStorage` (`montage-autosave`, `montage-autosave-bak`); IndexedDB for scratch/large media |
| Web delivery | `docs/` published by GitHub Pages (same renderer, no Electron APIs) |
| Android | Hand-rolled build: `aapt2 + javac + d8 + zipalign + apksigner` (`android/local_apk.sh`), WebView wrapper, no Gradle |

## 2. Process model

- **One renderer process** doing UI, timeline, decoding orchestration, effects, compositing and export.
- **Web Workers: 3 modules only** (`audiofx.js`, `cv.js`, `st-bgcut.js`). The render/export loop, most effects and all timeline maths run on the main thread. This is the single biggest architectural limitation (see `PERFORMANCE_AUDIT.md`).
- **22 IPC channels**, all `ipcMain.handle`: `pick-files`, `read-file`, `save-file`, `scratch-*`, `tts-*`, `vs-*`, `upd-*`, `perf-*`, `win-*`, `open-external`, `pick-font-folder`.
- Security posture is good: `contextIsolation: true`, `nodeIntegration: false`, a 1 KB `preload.js` that exposes named functions only (no raw `ipcRenderer`).

## 3. Module map (root `.js`)

| Area | Files (examples) | Notes |
|---|---|---|
| Core | `app.js` (439 KB, 4,274 lines), `lib.js`, `bus.js`, `state` inside `app.js` | `app.js` is the god-module: state, timeline, inspector, drawing, export glue |
| Timeline | `tl2.js`, `tlbars.js`, `tlgest.js`, `kf2.js`, `split.js`, `drag.js` | snapping, keyframes, gestures |
| Effects | `effects.js`, `efx.js`, `fxall.js`, `fxchain.js`, `fxmenu.js`, `fxpack.js` (159 KB), `gltrans.js` | filter/effect registry + GL transitions |
| Studio tools | `st-*.js` (33 files, e.g. `st-rig2d.js` 171 KB, `st-stickman.js` 72 KB, `st-socialsim.js` 72 KB) | each registers a tool via `STC.reg` |
| Text/captions | `app.js` (`drawText`, `capFit`, `capDraw`), `assistcaps.js`, `i18n*.js` | word-by-word captions, Arabic shaping |
| Audio | `audio-panel.js`, `audiofx.js`, `volband.js`, `beats.js`, `sfx.js`, `voice.js` | waveform, mixing, TTS |
| AI | `imggen.js`, `imgmotion.js`, `asr.js`, `subjectmask.js`, `objtrack.js`, `facepuppet*.js` | image gen via Cloudflare Worker relay, motion presets, ASR, tracking |
| Project | `pstore.js`, `projinfo.js`, `expguard.js`, `expres.js`, `expsafe.js`, `expsess.js` | save/load/export session |
| 3D / scenes | `models3d.js`, `sbscenes.js`, `world.js`, `alley.js`, `card3d.js`, `cpp3d-fx.js` | Three.js based (`vendor/three`) |
| Platform glue | `bridge.js`, `relay-client.js`, `proxy.js`, `modload.js`, `perf.js`, `errlog.js` | Electron/web/android detection, error log |

## 4. Rendering pipeline (preview and export)

1. Timeline → per-frame list of active clips (`S.clips`, `S.tracks`).
2. Each clip type has a draw routine (`drawText`, media blit, studio tool canvas, 3D).
3. Compositing in a single 2D canvas at `S.q` preview quality (0.5 default), full `S.w × S.h` on export.
4. Export: frames → `mp4muxer.js` / `ffmpeg.wasm`; audio → `exportWav` / `exportMp3` / `exportM4a` → muxed.
5. Export safety: `expsafe.js`, `expguard.js`, `expsess.js` add per-step timeouts and a step log (added 0.99.421) so a hung IndexedDB/OPFS write falls back to a normal download instead of hanging.

## 5. Feature surface (what the user sees)

- **17 library tabs**: قوالب، مؤثرات VFX، خلفيات، نصوص، عناصر 3D، انتقالات، فلاتر، مؤثرات، أصوات، أعلام، أيقونات، تعليق صوتي، ترجمة، سبورة، موشن، قرآن، ميديا.
- **23 studio tools** registered through `STC.reg` across 33 `st-*.js` files, in 12 categories (3D, إنفوجرافيك، مؤثرات، شخصيات، سوشيال، خرائط، نصوص، موشن، أدوات، قرآن، قوالب).
- Top bar: توليد صورة، حركة الصور، حفظ/تصدير، تراجع/إعادة، تقسيم، قص، تكرار، حذف، مقاسات، إعدادات، اختصارات، مصادر.

## 6. Build, test, release

| Concern | Reality |
|---|---|
| Build | `python3 build.py --deploy` copies root files → `dist/` → `docs/` (GitHub Pages) **and** `electron/app/` (packaged into the installer). It now also stamps `window.BUILD_VERSION`. |
| Windows | GitHub Actions `build-win.yml` → NSIS + portable, attaches to the tag's release |
| Android | `android/local_apk.sh` on a dev machine: aapt2/javac/d8/apksigner, keystore in `~/keys`, uploads `Goby-mon.apk` to the release and rewrites `docs/android.json` |
| Tests | `tests/smoke.py` (Playwright, 5 steps: boot, add media, effects, export+ffprobe, autosave/reload) and `tests/ui_audit.py`. **No unit tests, no golden-image tests, no perf regression gate.** |
| CI | 8 workflows: smoke, tooltest, build-win, build-android, apk-guard, alpha-measure-windows, build-ffmpeg-lgpl, probe-codecs |
| Release gate | smoke was red from 14:23 to 17:35 today (a real boot crash, fixed in 0.99.428) — nothing alerted on it; the only reason it was noticed is manual checking |

## 7. Sizes (measured on this checkout)

| Item | Size |
|---|---|
| Root JS source | 4.98 MB (213 files) |
| `assets/` (models, plates, sfx, fonts, textures) | 232 MB |
| `vendor/` | ~194 MB (asr 108, ffmpeg 31, models 26, mp 19, cv 10) |
| `docs/` (tracked, served) | 494 MB, 2,501 files |
| `electron/app/` (tracked duplicate of `docs/`) | 494 MB, 2,491 files |
| `dist/` (untracked build output) | 434 MB |
| Git pack | 229 MiB |
