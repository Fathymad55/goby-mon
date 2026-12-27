# COMPLETE_FEATURE_INVENTORY — Goby mon (v0.99.428)

> Phase 1 audit. Built from **module headers + code**, not from keyword guesses (first pass guessed wrong on slip/slide/markers/audio FX and was corrected). Every row states how it was verified.

## Legend

| Label | Meaning |
|---|---|
| **Fully functional** | Exercised end-to-end with evidence (automated test or hand test today) |
| **Partially functional** | Code exists and is reachable from the UI; not verified end-to-end. May be complete — Phase 10 verifies each row |
| **Experimental** | Works only under conditions (external service, local model, specific media) |
| **Broken** | Reproducibly fails |
| **Missing** | Not implemented anywhere in the repo |
| **Requires optimization** | Works but fails the 8 GB / integrated-GPU bar |

## 1. Timeline and editing

| Feature | Status | Evidence |
|---|---|---|
| Multi-track timeline (video/overlay/text/audio) | Fully functional | `tl2.js`, `tlbars.js`; smoke step 2/5; hand-tested today |
| Split at playhead | Partially functional | `split.js` |
| Trim clip edges | Partially functional | `trimTo()`, `tlgest.js` |
| Ripple delete / ripple trim | Partially functional | `ripple()`; `bRip` button |
| **Slip edit** (Alt+drag) | Partially functional | `edit3.js` `EDIT3.slip` |
| **Slide edit** (Shift+drag) | Partially functional | `edit3.js` mode slip/slide |
| Roll edit | **Missing** | no implementation found |
| Markers (add/edit/delete, saved with project) | Partially functional | `edit4.js` |
| Clip groups + multi-drag | Partially functional | `edit5.js`, `groups.js` |
| Marquee selection | Partially functional | `marq.js` |
| Snapping (clip edges, playhead, markers) | Partially functional | `snap()`; 2 ordering bugs fixed today (0.99.416-418) |
| Drag / scale / rotate on preview | Fully functional | `gbox`/`setProp`; hand-tested today |
| Keyframes (per-parameter, graph editor) | Fully functional | `kf2.js`, `kfx.js`, `kcurve.js`; verified numerically today (imgmotion 1.0005→1.1595) |
| Parent/child animation | Partially functional | `parent.js` |
| Motion paths | Partially functional | `mpath.js` |
| Nested sequences | Experimental | `nested.js` |
| Track lock / hide / per-track effect | Partially functional | `hdrc.js` |
| Track solo | **Missing** | none found |
| Speed change / freeze frame / reverse | Partially functional | `freeze.js`, `speedpanel.js`; `p.speed` in audio path; reverse unverified |
| Undo / redo | Partially functional | `undo()`, `redoStep()` (snapshot based) |
| Frame stepping | Partially functional | `bFwd`/`bBack` |

## 2. Text, captions, subtitles

| Feature | Status | Evidence |
|---|---|---|
| Text clips (stroke, glow, gradient, pill, shadow, hollow) | Fully functional | `drawText()`; hand-tested today |
| Word-by-word captions | Fully functional | `capFit`/`capDraw`; timing verified (0.00/0.67/1.47/2.13/2.80/3.20) |
| Arabic shaping + RTL, mixed Arabic/Latin | Fully functional | hand-tested on live 0.99.428 against browser bidi reference |
| Default font Cairo Black (bundled) | Fully functional | `document.fonts.check` true; 610.2 px vs 534.4 fallback |
| Font import (folder / native picker / Android bridge) | Partially functional | `loadFontsFromHandle`, `__fontFromAndroid` |
| Text animation presets | Partially functional | `TANIM` |
| ASS subtitle export | Partially functional | `assx.js` |
| SRT prefs / import | Partially functional | `goby.srt` |
| Auto subtitles (ASR, local model) | Experimental | `asr.js` + `vendor/asr` (108 MB) |

## 3. Effects and compositing

| Feature | Status | Evidence |
|---|---|---|
| Per-clip effect stack + menu by clip type | Partially functional | `fxmenu.js`, `fxchain.js`, `fxall.js` |
| Element effects (mirror, glow, shadow, echo, glitch, wave) | Partially functional | `efx.js` |
| Transparent WebM VP9 alpha FX pack | Partially functional | `fxpack.js` (159 KB), `fxpackui.js` |
| GL transitions (gl-transitions, MIT) | Partially functional | `gltrans.js` |
| Chroma key v2 (auto colour, choke, despill) | Partially functional | `ckey.js` |
| Luma key | Partially functional | `lumakey.js` |
| Masks (rect/circle/ellipse/rounded + feather + invert) | Partially functional | `amask.js` |
| Track matte | Partially functional | `matte.js` |
| Person isolation / background removal (MediaPipe, local) | Partially functional | `st-bgcut.js` (worker + OffscreenCanvas), `vmask.js` |
| Colour grade / curves / HSL / LUT export | Partially functional | `grade.js`, `kcurve.js`, `hslsec.js`, `lutx.js` |
| Safe areas overlay | Partially functional | `safeareas.js`, `edit2.js` |
| Image motion presets (7) | Fully functional | `imgmotion.js`; pixel-verified today |
| Particle engine / physics | Partially functional | `p2d.js`, `physx.js` |

## 4. Studio tools (23 registered via `STC.reg`)

| # | Tool | Category | Status | Evidence |
|---|---|---|---|---|
| 1 | إزالة الخلفية | مؤثرات | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 2 | كاروسيل 3D | 3D | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 3 | شخصيات 3D | 3D | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 4 | إنفوجرافيك ورسوم بيانية | إنفوجرافيك | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 5 | شرائح أرقام (تراكب) | إنفوجرافيك | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 6 | مقارنة رقمين (تراكب) | إنفوجرافيك | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 7 | حزمة أرقام (شاشة كاملة) | إنفوجرافيك | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 8 | وش بيتكلم | مؤثرات | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 9 | خريطة تحليل | خرائط | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 10 | كتابة يدوية | نصوص | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 11 | مسار على خريطة | خرايط | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 12 | موشن جرافيك وطقس وإضاءة | موشن | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 13 | مكتبة مجسمات 3D | 3D | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 14 | Papermorph | أدوات | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 15 | جزيئات | مؤثرات | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 16 | القرآن الكريم | قرآن | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 17 | شخصية بعظام (ريج 2D) | شخصيات | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 18 | تصميمات سوشيال | سوشيال | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 19 | محاكي سوشيال | سوشيال | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 20 | مسرح 3D | 3D | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 21 | ستيك مان | شخصيات | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 22 | قوالب جاهزة | قوالب | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |
| 23 | شخصية كرتون | شخصيات | Partially functional — registered and reachable, no automated test | `STC.reg` in `st-*.js` |

## 5. Library tabs (17)

| Tab | Status | Evidence |
|---|---|---|
| قوالب | Partially functional | `st-templates.js`, `presets-lib.js` |
| مؤثرات VFX | Partially functional | `fxall.js`, `fxpack.js` |
| خلفيات (18 plates) | Fully functional | build check "plates 18 files" |
| نصوص | Fully functional | text presets, inherit default font |
| عناصر 3D | Partially functional | `models3d.js`, 53 `.glb` |
| انتقالات | Partially functional | `gltrans.js` |
| فلاتر | Partially functional | filter registry |
| مؤثرات | Partially functional | `effects.js` |
| أصوات (12 CC0 sfx) | Fully functional | build check "sfx 12 files" |
| أعلام | Partially functional | `vendor/flags` |
| أيقونات | Partially functional | `icons.js` |
| تعليق صوتي (TTS) | Experimental | `ttsui.js` + Python sidecar (Supertonic-3) |
| ترجمة | Fully functional | see §2 |
| سبورة | Partially functional | `wb.js` |
| موشن | Partially functional | `mg.js`, `a12.js` |
| قرآن | Experimental | `quran.js` (1.3 MB bundled data) |
| ميديا | Fully functional | smoke step 2 |

## 6. Audio

| Feature | Status | Evidence |
|---|---|---|
| 20 clip audio processors (EQ 3-band, HP/LP, gate, compressor, limiter, de-esser, normalize, reverb, echo, drive, width, mono, DC, fades, trim) | Partially functional | `audiofx.js` header + `afxworker.js` (off-thread) |
| Per-clip pan / normalize / gate / ducking | Partially functional | `edit7.js` |
| Copy audio processing between clips | Partially functional | `afxcopy.js` |
| Audio mixer panel + master | Partially functional | `audio-panel.js` |
| Waveforms | Partially functional | `waveDraw()` |
| Volume rubber band on clip | Partially functional | `volband.js` |
| Noise reduction | Partially functional | `noise.js` |
| Beat detection → markers | Partially functional | `beats.js` |
| Audio visualizers (6) | Partially functional | `viz.js` |
| Audio export WAV / MP3 / M4A | Partially functional | `exportWav/exportMp3/exportM4a`; WAV verified by ffprobe today |
| Pitch shift / time-stretch | **Missing** | none found |
| VST3 | **Missing** | none found |

## 7. AI / generation

| Feature | Status | Evidence |
|---|---|---|
| Image generation (FLUX.1 schnell via Cloudflare Worker) | Fully functional | relay deployed; real JPEG; 9:16 crop 1024×1792 verified |
| Image motion presets | Fully functional | see §3 |
| Object tracking (rectangle) | Experimental | `objtrack.js`, `otrk-ui.js` |
| Face puppet / face track (MediaPipe) | Experimental | `facecore.js`, `facepuppet.js` |
| Scene detection / auto-cut | Partially functional | `scenedet.js`, `autocut.js` |
| Assistant command bus (local) | Experimental | `assistant.js`, `asstdict.js`, `assistcaps.js` |
| Smart reframing | **Missing** | none found |

## 8. Export and project

| Feature | Status | Evidence |
|---|---|---|
| MP4 (H.264) via own muxer / ffmpeg.wasm | Fully functional | smoke step 4: 1080×1920, 90 frames, audio, ffprobe valid |
| Export profiles (YouTube/Reels/square/WhatsApp/draft/audio-only + custom) | Partially functional | `edit8.js` |
| Resolution up to 4K + custom + ratio lock | Partially functional | `expres.js` |
| MOV / MKV remux | Partially functional | `remux.js` |
| H.265 / VP9 / AV1 / ProRes | Experimental | encoder strings present; no verified output |
| PNG/JPEG sequence → ZIP | Partially functional | `edit10.js` |
| Export size estimate | Partially functional | `sizeest.js` |
| Render queue | Partially functional | `render-queue.js` |
| Export cancel / progress / step log | Fully functional | `expsafe.js`, `expsess.js`; added 0.99.421 |
| Import HEVC/MKV/AVI/MOV/WMV/FLV via ffmpeg.wasm | Partially functional | `ffimp.js` |
| Proxy media for preview | Partially functional | `proxy.js` |
| Projects in IndexedDB (new/save/save as/open/duplicate/delete/recent) | Partially functional | `pstore.js` |
| Autosave + recovery | Fully functional | smoke step 5 |
| Project format `gobyproj v2` + media embed cap | Partially functional | `saveProj()` |
| Schema migration function | **Missing** | `v:2` written, no `migrate()` |
| Media relink | Partially functional | `relink()` |
| Asset vault (save/restore clip look, JSON import/export) | Partially functional | `edit9.js` |
| Quality modes (economy/balanced/pro) | Partially functional | `qmode.js` |

## 9. Platform

| Feature | Status | Evidence |
|---|---|---|
| Windows installer + portable | Fully functional | release v0.99.428 |
| Windows auto-update | Partially functional | `electron-updater` + `upd-*` IPC, not exercised |
| Android APK (WebView) | Fully functional | signed 0.99.428, contents verified |
| Web (GitHub Pages) | Fully functional | live 0.99.428, fresh-profile boot verified |
| Stale-cache self-heal | Fully functional | build stamp + badge + purge, verified by hand |
| Shortcut editor | Partially functional | `edit6.js` |
| UI self-audit (dead button detector) | Partially functional | `audit.js` |
| Structured logs / crash reporting | Partially functional | `errlog.js`; no crash uploader |
| Plugin API | **Missing** | none |
| Native C++ engine | **Missing** | none (target of Phase 4) |
