# Parity audit: goby-mon (JS, v0.99.468) → goby-native (C++)

Source of the JS list: `docs/js-reference/README-js.md` (the repo's own feature
list) and `docs/js-reference/FEATURE-MATRIX.md`. Every row below is one feature
named by the JS version. States: **منقول** = built in C++ and covered by a test ·
**جزئي** = works but narrower than the JS version · **ناقص** = not built yet ·
**مش منطبق** = a browser-only mechanism the native build replaces.

This is the working draft of the final table. Rows are added as each JS module
(`app.js`, `edit*.js`, `audiofx.js`, `st-*.js`, …) is read item by item; nothing
here is marked complete on assumption.

## 1. Montage / timeline

| JS feature | C++ state | Note |
|---|---|---|
| Multi-track timeline (video/overlay/text/audio) | منقول | any clip on any track |
| Cut, drag, duplicate | منقول | razor tool (C) cuts at the pointer |
| Magnet / snapping | منقول | toggle + distance in settings |
| Zoom | منقول | buttons, wheel, Fit |
| Multi-select | منقول | rubber band + Ctrl-click |
| Clip groups | منقول | group moves as one |
| Markers | منقول | manual + beat detection |
| Slip / slide edit | ناقص | |
| Freeze frame | منقول | tested |
| Speed | منقول | plus a speed ramp curve |
| Nested sequences | ناقص | |
| Undo / redo | منقول | 100 steps |

## 2. Transitions and effects

| JS feature | C++ state | Note |
|---|---|---|
| WebGL (gl-transitions) library | جزئي | 16 native transitions; the JS gl list is longer |
| Drawn transitions (dip to black, luma wipe, radial, RGB split, film burn, light leak) | جزئي | fade, wipes, iris, blinds, spin, blur, zoom |
| VFX alpha library (WebM VP9 alpha) | ناقص | needs an alpha-video decoder path |
| Chroma key | منقول | |
| Luma key | منقول | tested |
| Masks | جزئي | rectangular mask with feather; no freeform shapes |
| Track matte | ناقص | |
| Particles | ناقص | |
| "Drawn in code" effect library | ناقص | |

## 3. Colour

| JS feature | C++ state | Note |
|---|---|---|
| Exposure / contrast / colour wheels | جزئي | exposure, contrast, saturation, temperature, lift, gamma, gain; no wheel UI |
| Curves | منقول | shadows / mids / highlights |
| HSL secondary | ناقص | |
| LUT import and export | جزئي | .cube import; export action exists, needs checking against the JS output |
| Scopes | منقول | histogram + waveform |
| Tone mapping | ناقص | |

## 4. Audio

| JS feature | C++ state | Note |
|---|---|---|
| 20 processors per clip | جزئي | gain, fades, gate, bass, treble, compression, normalize |
| EQ three-band | جزئي | bass/treble only |
| HP / LP filter | ناقص | |
| Compressor / limiter / de-esser | جزئي | one compressor, no limiter or de-esser |
| Reverb and the rest of the 20 | ناقص | |
| Mixer with faders, pan, mute, solo, real meters | منقول | |
| Spectral noise reduction | ناقص | |
| Beat detection → markers | منقول | |
| Level automation | ناقص | |
| Export WAV / MP3 / M4A | جزئي | WAV always; MP3 when the FFmpeg has libmp3lame (Linux yes, the bundled Windows build no) |
| Voice-over recording from the mic | ناقص | |
| Speech clean-up in one step | ناقص | |
| Ducking | ناقص | |

## 5. Text

| JS feature | C++ state | Note |
|---|---|---|
| Arabic/English text with shaping and direction | منقول | FreeType + HarfBuzz + FriBidi |
| Karaoke | منقول | |
| Animated credits | منقول | |
| ASS export | منقول | |
| SRT import | منقول | |
| Safe areas | منقول | |
| Callout shapes | منقول | card, speech, arrow, badge, band |

## 6. Studio (28 tools)

| JS feature | C++ state | Note |
|---|---|---|
| All 28 studio tools (3D carousel, models, infographics, maps, social, motion/weather, stickman, 2D rig, Quran, …) | ناقص | none ported; this is the largest remaining block |

## 7. Export

| JS feature | C++ state | Note |
|---|---|---|
| MP4 (WebCodecs, H.264/H.265/AV1 by device) | جزئي | MP4 via FFmpeg; H.264 (libx264) or MPEG-4 part 2, no H.265/AV1 |
| WebM | ناقص | |
| MOV / MKV (container remux) | ناقص | |
| PNG / JPEG sequence | ناقص | |
| Export a range | منقول | tested |
| Stop and resume | جزئي | cancel exists; resume does not |
| Self-check of the output | جزئي | the test suite walks every exported frame; the UI has no check button |
| GIF | منقول | own encoder, works without FFmpeg |

## 8. Browser-only mechanisms (replaced in a native build)

WebCodecs, ffmpeg.wasm, IndexedDB, service worker, PWA, APK packaging, WebGL
transitions, browser font access. The native build does the same jobs with the
OS, its own renderer and FFmpeg binaries. These rows are **مش منطبق**, not
missing work.

## Counting

The table above is the first pass over the README's own feature list. The JS
modules still need to be read one by one for the final count: the studio tools
(28), the audio processors (20), the gl-transition list, and the effect library
each expand into individual rows.
