# Feature parity: goby-mon (JS) → goby-native (C++)

Living checklist. Every feature of the JavaScript editor with its state in the
C++ build. Legend: **منقول** = ported and tested · **جزئي** = works but not
complete · **ناقص** = not built yet · **مش منطبق** = does not apply to a native
build. Source for the JS list: the repo's README, FEATURE-MATRIX.md and
ROADMAP.md plus its modules (v0.99.468).

Last updated: timeline phase in progress (thumbnails, waveform, motion, groups,
settings and the new export dialog are in; a few timeline tools are still open).

## 1. Timeline and editing

| Feature | State | Notes |
|---|---|---|
| Multi-track timeline | منقول | video/audio/text/image layers |
| Drag clips | منقول | |
| Split at playhead | منقول | |
| Trim from clip edges | منقول | left/right handles, in-point follows |
| Duplicate / delete | منقول | |
| Snapping | منقول | playhead, zero, clip edges |
| Timeline zoom / scroll | منقول | buttons + mouse wheel |
| Any layer on any track | منقول | vertical drag between tracks |
| Markers | منقول | manual + beat markers, drawn on the ruler |
| Multi-select | منقول | rubber band on empty lane space, Ctrl-click, group move |
| Groups | منقول | assign/ungroup from تحرير, a group moves as one |
| Slip / slide / roll edit | ناقص | |
| Freeze frame | منقول | inspector toggle, tested |
| Speed | منقول | 0.25x-4x from the inspector; ramps not built |
| Nested sequences | ناقص | |
| Undo / redo | منقول | 100 steps, Ctrl+Z / Ctrl+Y |
| Keyboard shortcuts | جزئي | space, arrows, delete, Ctrl+Z/Y/S/O; no editor UI |
| Keyframes per property | منقول | position/scale/rotation/opacity keys + motion path in the preview |

## 2. Clip properties

| Feature | State | Notes |
|---|---|---|
| Position / scale / rotation / opacity | منقول | inspector + drag in the preview |
| Blend modes | جزئي | model supports add/multiply/screen; no UI control |
| Crop | ناقص | |
| Reverse | ناقص | |
| Detach audio | ناقص | |
| Clip duration / in-point editing | منقول | inspector nudges |
| Real waveform on clips | منقول | 2000 peaks per file, follows trims |

## 3. Transitions

| Feature | State | Notes |
|---|---|---|
| 38 GL transitions (JS) | جزئي | 16 native types cover the families; no GL shader library |
| 26 drawn transitions | جزئي | fade, slides, zooms, wipes, iris, blinds, spin, blur |
| Transition duration control | جزئي | model field, no UI yet |

## 4. Effects

| Feature | State | Notes |
|---|---|---|
| Chroma key | منقول | colour + tolerance + softness, tested |
| Luma key | ناقص | chroma key only so far |
| Masks / track matte | جزئي | rectangular mask with feather; no shape masks or matte layer |
| Blur / glow / vignette / grain / pixelate / VHS | منقول | per clip, tested |
| Particles library | ناقص | |
| Light leak / lens flare | ناقص | |
| Motion blur | منقول | camera-driven, per clip |
| Lighting / glow on a layer | منقول | radial light |

## 5. Colour

| Feature | State | Notes |
|---|---|---|
| Exposure / contrast / saturation | منقول | tested |
| Lift / gamma / gain | منقول | model + gamma UI |
| Colour wheels | جزئي | lift/gamma/gain sliders instead of wheels |
| Curves | ناقص | |
| HSL secondary | ناقص | |
| LUT import / export | منقول | .cube in, identity cube out |
| Scopes (waveform / histogram) | جزئي | histogram overlay |
| HDR tone mapping | ناقص | |

## 6. Text and titles

| Feature | State | Notes |
|---|---|---|
| Arabic shaping and bidi | منقول | HarfBuzz + FriBidi, same engine in the UI |
| Text clips on the timeline | منقول | |
| Style presets | منقول | 8 styles with paper cards |
| Caption animations | منقول | typewriter, karaoke, credits |
| Long text auto-split | منقول | word-aware chunks |
| SRT import | منقول | |
| ASS export | منقول | |
| Safe areas | منقول | |
| 16 style families x 10 palettes (JS) | جزئي | 8 presets so far |
| Karaoke with word highlighting | جزئي | reveals words, no colour split |
| Text templates library | ناقص | one template slot next to the exe |

## 7. Audio

| Feature | State | Notes |
|---|---|---|
| Track fader / pan / mute / solo | منقول | master fader too |
| Clip gain, fade in/out | منقول | |
| Noise gate, normalise, compression | منقول | |
| Bass / treble tone | منقول | |
| Beat detection → markers | منقول | |
| WAV export | منقول | |
| ~20 processors (EQ, limiter, reverb, de-esser…) | جزئي | gate, tone, comp, normalise |
| Volume automation (rubber band) | ناقص | |
| Voice recording | ناقص | needs microphone capture |
| MP3 / M4A export | ناقص | needs an encoder in the bundle |
| Spectral noise reduction | ناقص | |

## 8. Camera and motion

| Feature | State | Notes |
|---|---|---|
| 2D camera keyframes | منقول | |
| Camera presets | منقول | 6 presets |
| 3D camera | ناقص | |
| Motion paths / parent / curve editor | ناقص | |

## 9. Export

| Feature | State | Notes |
|---|---|---|
| MP4 (H.264 + AAC) | منقول | size, fps, path |
| WebM / MOV / MKV | ناقص | |
| PNG / JPEG sequence | ناقص | |
| Export a range | ناقص | |
| Resume after stop, size estimate, self-check | ناقص | |
| Audio-only export | جزئي | WAV only |
| HEVC / AV1 | ناقص | |

## 10. Import

| Feature | State | Notes |
|---|---|---|
| Video and audio via FFmpeg | منقول | |
| Still images | منقول | JPEG + PNG (PNG needs zlib, now in the bundle) |
| SRT subtitles | منقول | |
| Project files | منقول | plain text, autosave every 20 s |

## 11. Project and app

| Feature | State | Notes |
|---|---|---|
| Save / open project | منقول | one fixed path, no file dialog |
| Autosave | منقول | writes `.auto`, no restore prompt yet |
| Templates | جزئي | one slot, media swap keeps motion |
| Undo history across sessions | ناقص | |
| Preferences / settings | منقول | canvas, fps, default durations, autosave, snapping, theme, temp folder, GPU |
| Startup screen / recent projects | ناقص | |
| Themes | منقول | two palettes, one switch |

## 12. Studio tools (JS has 28)

| Tool group | State |
|---|---|
| Cards, infographics, charts | ناقص |
| Social, maps, geo | ناقص |
| Whiteboard from text, handwriting | ناقص |
| Quran | ناقص |
| 3D objects, carousel, rig, stickman | ناقص |
| Design tokens panel | جزئي | theme system replaces it |

## 13. Not applicable to a native build

PWA / service worker, APK packaging, IndexedDB storage, WebCodecs, browser
font access, WebGL transitions, in-browser WASM ffmpeg. The native build does
the same jobs with the OS, FFmpeg binaries and its own renderer.

## 14. Missing in the JS version too (not a parity target)

Multicam, pitch shift independent of speed, per-track automation in the JS
sense, true sidechain ducking, workspace layouts, plugin API / VST3, ProRes.

## Next phases, in the order agreed with the user

1. Callout shape library (cards, arrows, speech shapes) with their own test each.
2. Speed ramp (variable speed inside one clip), not just a single speed value.
3. A picker for the three motion presets (menu entries exist; the UI is missing).
4. The rest of the timeline look: track heads, ruler detail, clip look, trim handles, playhead, zoom.
5. Windows FFmpeg built with libmp3lame (and a working AAC encoder), so the audio-only
   export is real MP3 on Windows instead of WAV with a swapped label. The bundled build
   has neither: libmp3lame is absent and its aac encoder writes an empty file.
6. The full parity table, item by item, with no "differs in C++" entry for anything that
   can actually be built.
