# PERFORMANCE_AUDIT — Goby mon (v0.99.428)

Target machine for this audit: Windows 10/11, 8 GB RAM, integrated GPU or old discrete GPU, CPU fallback required.

## 1. Measured today (local Chromium, 1440×900, software rendering, `docs/` build)

| Metric | Value | Method |
|---|---|---|
| DOMContentLoaded | **1.42 s** | Playwright navigation timing |
| `window.S` ready (app usable) | **2.22 s** | `wait_for_function` |
| Network at boot | **14.61 MB / 212 requests** | resource timing (`transferSize`) |
| JS at boot | **4.46 MB / 193 scripts** | resource timing filter |
| JS heap after 3 s idle | **50.6 MB** | `performance.memory` |
| rAF rate during demo playback | **~49 fps** | 2 s rAF count |

These are desktop-browser numbers on a fast machine with no GPU. On an 8 GB laptop with integrated graphics expect slower first paint and lower playback fps; that needs measuring on real hardware (Phase 3 benchmark).

## 2. Where the time goes

| Cost | Evidence | Effect on a slow machine |
|---|---|---|
| 193 `<script>` tags parsed at boot | resource timing | ~1.4 s before first paint; no code splitting |
| ASR (108 MB), OpenCV (10 MB), ffmpeg.wasm (31 MB), mediabunny (19 MB) | `vendor/` | loaded even when the user only wants to cut a clip |
| Render loop on the main thread | no Worker in `app.js` | export freezes the UI; scrubbing competes with UI work |
| Preview canvas at `S.q = 0.5` | `sizeCanvas()` | good default; no adaptive drop under load |
| Full-frame re-composite every draw | `renderNow()` with a signature guard | guard exists, but any state change re-renders the whole frame |

## 3. Memory

- Heap baseline 50.6 MB with the demo project (12 clips).
- Media buffers are held per clip; `imgcache.js` exists but has no documented cap.
- Autosave serialises the project (including base64 media) into `localStorage` — a second full copy in memory at save time.
- **No measured cap on decoded frame cache or thumbnails** → the first thing to bound for 8 GB machines.

## 4. Export

- `smoke.py` exports 3 s at 1080×1920 (90 frames) and ffprobe validates it. Wall time on this machine: a few seconds per 3 s of video at 1080p in software — acceptable, but it blocks the UI and cannot be cancelled mid-frame beyond the step boundaries.
- Two encode paths exist: own muxer (`mp4muxer.js`) and `ffmpeg.wasm`. Only the first is verified end-to-end.

## 5. What must be benchmarked before Phase 3 is called done

1. Cold start on the 8 GB reference machine (target ≤ 3 s to usable).
2. 10-minute 1080p30 timeline with 4 video + 3 audio tracks: scrub latency, playback fps, heap.
3. Export of that same timeline: wall time, peak RSS, cancel latency.
4. Project open with 200 media items and 1 GB of media.
5. Memory ceiling: cache caps enforced, no growth after 20 open/close cycles.

## 6. Immediate, low-risk wins (no architecture change)

- Lazy-load ASR / OpenCV / ffmpeg.wasm / models on first use (saves ~14 MB and ~100 ms parse on boot).
- Bound `imgcache` + thumbnail cache with an LRU cap (e.g. 256 MB).
- Move export frame loop to a Worker with OffscreenCanvas (D1 in the debt report).
- Adaptive preview quality: drop `S.q` when frame time > 40 ms for 1 s.
- Ship a minified, bundled build for `docs/` (193 requests → 1-3 files).
