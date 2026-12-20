# FEATURE_COMPATIBILITY_MATRIX — Goby mon (v0.99.428)

Columns: **Web** (GitHub Pages), **Win** (Electron installer), **APK** (Android WebView), **Status** (from the inventory), **Migration risk** (how likely a native/bundled rewrite breaks it), **Needs**.

Legend: ✅ works · ⚠️ works with conditions · ❌ not available · ❓ unverified.

| Feature | Web | Win | APK | Status | Risk | Needs |
|---|---|---|---|---|---|---|
| Timeline editing (trim/split/drag) | ✅ | ✅ | ✅ | Partially functional | Low | regression tests |
| Keyframes / motion presets | ✅ | ✅ | ✅ | Fully functional | Low | golden test |
| Text + word-by-word captions | ✅ | ✅ | ✅ | Fully functional | **High** (Arabic shaping) | golden-image test |
| Cairo Black default font | ✅ | ✅ | ✅ | Fully functional | Low | — |
| Font import (folder picker) | ⚠️ browser picker | ✅ native | ⚠️ bridge | Partially functional | Medium | test on all 3 |
| Effects stack / filters | ✅ | ✅ | ✅ | Partially functional | Medium | per-effect test |
| GL transitions | ✅ | ✅ | ⚠️ | Partially functional | Medium | device test |
| Studio tools (23) | ✅ | ✅ | ⚠️ | Partially functional | Medium | 1 test per tool |
| 3D models / scenes | ✅ | ✅ | ❓ | Partially functional | Medium | perf on APK |
| Background removal (OpenCV) | ✅ | ✅ | ⚠️ slow | Partially functional | Medium | native path |
| Image generation (flux relay) | ✅ | ✅ | ✅ | Fully functional | Low | quota guard |
| ASR auto subtitles | ⚠️ 108 MB model | ✅ | ❓ | Experimental | High | lazy load + native |
| TTS (تعليق صوتي) | ⚠️ web speech | ✅ sidecar | ❓ | Experimental | High | keep sidecar optional |
| Audio mixing / waveforms | ✅ | ✅ | ⚠️ | Partially functional | Medium | test >4 tracks |
| EQ / compressor / limiter / pan | ❌ | ❌ | ❌ | Missing | — | new work (Phase 6) |
| MP4 export (H.264) | ✅ | ✅ | ✅ | Fully functional | Low | keep as fallback |
| Other containers/codecs | ❓ | ❓ | ❓ | Experimental | Medium | verify or drop claims |
| Export queue / cancel / log | ✅ | ✅ | ✅ | Fully functional | Low | — |
| Project save (gobyproj v2) | ⚠️ download | ✅ | ⚠️ | Partially functional | **High** | migrations + fixtures |
| Autosave / recovery | ✅ | ✅ | ✅ | Fully functional | Low | move to IndexedDB |
| Media relink | ⚠️ | ✅ | ⚠️ | Partially functional | Medium | test |
| Windows auto-update | — | ⚠️ | — | Partially functional | Medium | end-to-end test |
| Stale-cache self-heal | ✅ | ✅ | ✅ | Fully functional | Low | — |
| Android APK install | — | — | ✅ | Fully functional | Low | — |
| Plugin system | ❌ | ❌ | ❌ | Missing | — | Phase 8 |
| Markers / slip / slide / roll | ❌ | ❌ | ❌ | Missing | — | Phase 5 (real work, not migration) |

## Reading the risk column

- **High** rows are the ones where a migration can silently break user data or Arabic typography. They get golden tests *before* any rewrite.
- Everything marked ❌ in all three columns is genuinely absent today (not "hidden"); the master prompt's list includes several of these, so they are new work, not migrations.
