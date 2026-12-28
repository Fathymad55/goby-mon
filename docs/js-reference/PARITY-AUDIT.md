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
| Chroma key | منقول + محسّن | key in chroma space (a shadow on the backdrop keys with it), tolerance, softness, spill suppression, then the manual regions below. The old RGB-distance key was replaced by this one path |
| Luma key | منقول | tested |
| Masks | كامل (بدون تتبع) | plus the four actions (keep / remove / dim / restore), a stack of clean-up regions on top of the key, and all of it saved with the clip | rectangle, ellipse and a pen polygon, feather, invert, mask opacity, four presets, keyframed mask motion, one cut path shared by footage, text and charts, saved with the project. Object tracking is not built yet |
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

## Studio tools: the work list (block 1)

All 23 tools from `COMPLETE_FEATURE_INVENTORY.md` section 4. The user's
decision is to move all of them, so each row carries the native approach
rather than a "different in C++" note. State stays ناقص until the tool
renders and has its own test.

| # | Tool | JS source | What it does | Native approach | C++ state |
|---|---|---|---|---|---|
| 1 | إزالة الخلفية | `st-bgcut.js` | person cutout via MediaPipe | renderer-side person mask; native equivalent needs a model runner (ONNX/TFLite) — plan: own mask via colour/edge heuristics first, model second | ناقص |
| 2 | كاروسيل 3D | `st-3d` | 3D carousel of cards | software 3D projection in the compositor (rotation + perspective), no GPU dependency | ناقص |
| 3 | شخصيات 3D | `st-3d` | 3D character | software 3D mesh renderer; heaviest item, later sub-block | ناقص |
| 4 | إنفوجرافيك ورسوم بيانية | `st-infographic` | bar/line/pie overlays | own chart renderer in Overlay, values + labels, animated growth | ناقص |
| 5 | شرائح أرقام (تراكب) | `st-numtiles` | number tiles overlay | tile grid with big numbers, counts up over the clip | ناقص |
| 6 | مقارنة رقمين (تراكب) | `st-numcmp` | two-number comparison | two panels + delta, same renderer as tiles | ناقص |
| 7 | حزمة أرقام (شاشة كاملة) | `st-numpack` | full-screen number set | full-frame layout of the tile renderer | ناقص |
| 8 | وش بيتكلام | `st-lipsync` | mouth animation | shape animation driven by audio envelope | ناقص |
| 9 | خريطة تحليل | `st-map` | analytics map | vector map + markers; needs map data bundled | ناقص |
| 10 | كتابة يدوية | `st-hand` | handwriting stroke | stroke path reveal of text outlines | ناقص |
| 11 | مسار على خريطة | `st-route` | route on map | polyline over the map renderer | ناقص |
| 12 | موشن جرافيك وطقس وإضاءة | `st-motion` | weather/light motion | procedural layers (rain, snow, light rays) in the compositor | ناقص |
| 13 | مكتبة مجسمات 3D | `st-models` | 3D model library | needs a model format reader; software renderer from the carousel work | ناقص |
| 14 | Papermorph | `st-paper` | paper morph transitions | shape morph between two cards | ناقص |
| 15 | جزيئات | `p2d.js` | particle system | particle simulation in the compositor, deterministic per frame | ناقص |
| 16 | القرآن الكريم | `st-quran` | Quran text cards | text renderer with verse layout + bundled text data | ناقص |
| 17 | شخصية بعظام (ريج 2D) | `st-rig` | 2D skeleton rig | bone hierarchy + keyframed angles over the shape renderer | ناقص |
| 18 | تصميمات سوشيال | `st-social` | social post layouts | layout templates on the card renderer | ناقص |
| 19 | محاكي سوشيال | `st-socialsim` | social simulator | UI mock (feed/post) drawn as vectors + typing animation | ناقص |
| 20 | مسرح 3D | `st-theatre` | 3D stage | camera + planes in the software 3D renderer | ناقص |
| 21 | ستيك مان | `st-stick` | stick figure animation | jointed stick figure with keyframed poses | ناقص |
| 22 | قوالب جاهزة | `st-presets` | ready-made templates | preset library over the studio renderers | ناقص |
| 23 | شخصية كرتون | `st-toon` | cartoon character | layered vector character with pose keyframes | ناقص |

## Better than the JS build

The user's bar is above parity: the C++ build has to beat the JS app on four
axes, each with a number behind it. Nothing goes in this section that has not
been measured on this machine.

### 1. Speed

Measured on the demo project (two clips, 16.0 s of timeline, 480 frames at
1280x720, libx264):

| Build | Export wall time | Realtime factor |
|---|---|---|
| C++ native | **6.27 s** | **2.55x** |
| JS (Electron/WebCodecs) | not measured yet | — |

Scrub responsiveness is not measured yet. The C++ number will be filled from the
same project in both builds before the row is claimed.

### 2. Stability

Not measured yet. Needs one large project (clip count and duration stated) run
through open, edit and export in the C++ build, with the size and duration that
were actually tested written here.

### 3. Export quality

Not measured yet. The plan is the same source exported through both builds,
compared with PSNR/SSIM and a frame-by-frame look, at matched codec settings.

### 4. Fully offline

Measured: the binary links no network stack.

- `ldd build/goby-native | grep -icE "curl|ssl|crypto|socket"` → **0**
- `nm -D build/goby-native | grep -icE "socket|connect|getaddrinfo"` → **0**
- No HTTP or socket call anywhere in `src/`.

The only child processes the editor starts are the bundled FFmpeg and the file
manager, both local.

## Beyond parity: the four shared upgrades

Requested on top of the port. These are new work, not parity rows, and they land
in the order below so later blocks inherit them instead of repeating them.

### A. One numeric control, used everywhere

Every number in the app becomes the same widget: a slider with a visible track
fill, drag to scrub, click into the field to type an exact value, Shift for a
finer step, double-click to reset to the value the clip started with. It replaces
the current +/- button pairs in the inspector and the dialogs.

### B. Colour wheels

Lift / gamma / gain as three wheels (the standard set), plus a hue/saturation
wheel for the secondary range. Drawn in the painter, driven by the same numeric
control where a number is the better input.

### C. Full grading

HSL secondary (pick a hue range, grade only that) and tone mapping, on top of the
exposure/contrast/saturation/temperature/lift/gamma/gain and curves that already
ship.

### D. 3D control on any element

X, Y and Z rotation plus perspective and depth, applied to text, images, shapes
and the studio tools' output, not only to video. This needs the software 3D
projection that the studio block also wants, so the projection lands there first
and every layer type reads it.

State: none of the four is built yet; each is added to the table as its block
lands, with its own test.

### E. Direct manipulation on the program monitor

The preview becomes an editor: click an element to select it, drag to move,
corner handles to scale, an edge handle to rotate, and a 3D gizmo in the frame
for X/Y/Z rotation and depth. Snapping to the frame centre and edges and to other
elements' edges, with the snap line drawn where it caught. Shift constrains the
aspect or the axis. Only the selected element shows a bounding box.

One system, not two: the on-preview edit writes the same keyframe values the
inspector writes, at the playhead, so the panel and the picture always agree in
both directions. The existing drag-to-move in the preview is the seed; handles,
the gizmo and the shared keyframe write are the work.

## Canvas tools, to Camtasia's own documentation

The preview becomes a canvas with a mode toolbar. Every action writes the same
keyframe values the inspector writes, at the playhead.

### Modes above the canvas
- **Edit** (default): move, resize, rotate.
- **Corner Pin**: drag the four corners independently for a perspective/3D pin,
  so media can be fitted inside another object such as a device frame.
- **Pan**: when zoomed in, drag to move the visible area; Space+drag does the same
  from any mode. Canvas editing is off while panning and the original position and
  size are kept.
- **Crop**: blue handles trim the media; dragging inside the frame repositions the
  content within it.
- **Zoom** with a Fit option that shows the whole video without changing the
  project's dimensions; a detached canvas for a second monitor; full-screen that
  Esc exits.

### On the canvas
- Drag to move, white handles to resize, a centre handle to rotate around the
  anchor point, blue handles to crop.
- Snapping guides while dragging, to the frame edges, the centre and other
  elements' edges, with a toggle to turn snapping off.
- Optional canvas ruler with draggable guides.
- Shift-click multi-selects; the selection moves, resizes and rotates together.
- Z-order follows the track order; right-click Arrange changes it.
- Double-clicking an element opens its properties.

### Shortcuts to match exactly
- Corner drag keeps the aspect ratio; Shift+corner drag overrides it; Ctrl+corner
  drag keeps the aspect around the centre point.
- Shift+Ctrl+drag rotates freely in 3D.
- Alt+drag on handles crops from inside any mode.
- Ctrl+wheel resizes the selected element.
- Arrow keys nudge one pixel; Shift+arrows nudge ten.
- Ctrl+= / Ctrl+- or the wheel zoom the canvas; Alt+C centres it; Ctrl+0 or
  Shift+F scales to fill; Alt+Z goes to 100%.
- A shortcut toggles canvas snapping.
- Esc leaves full-screen.

State: not built. The existing preview drag-to-move is the seed; modes, handles,
the gizmo, guides and the shortcut map are the work.

## The properties panel, to Camtasia's own documentation

One panel serves media, annotations, behaviours, effects and assets, instead of a
different inspector per type.

- Selecting media on the timeline shows its properties. Each clip carries an
  effects tray on the clip itself; clicking an effect there selects it (it turns
  yellow on the clip) and its properties appear in the panel.
- Every applied effect, behaviour and transition has an enable/disable toggle. A
  disabled one is **not applied** in the preview and **not applied** in the
  export. That is the point of the control, so it has to be real.
- Each one can be deleted with an X in the panel, and Ctrl+Z brings it back. Each
  has a reset-to-defaults button.
- Effects stack: several on one clip, listed in order, scrolling when they
  overflow.
- An effect's duration is dragged from its handles on the clip in the timeline,
  not only in the panel.
- Every parameter is a value slider plus a number field, using the shared control.
- Behaviours get three tabs: In, During and Out, each with its own properties.
- A Quick Properties tab for assets, so text, logos and colours are editable from
  the same place.

State: not built. Today's inspector is a fixed set of rows per clip type; the
stack, the tray, the toggles and the tabs replace it.

## Settings and export, to Camtasia's documentation

Two dialogs, not one. Both are recorded here as work, and every control in them
must reach real behaviour: a setting the engine cannot honour is hidden or greyed
with its reason, never accepted and ignored.

### Project settings
Canvas dimensions with presets plus custom width/height and an aspect lock,
editing frame rate, and the project audio level. Separate from export.

### Export dialog
A preset dropdown on one side, Custom on the other. Ready presets: YouTube 1080p,
vertical 1080x1920 for TikTok and reels, plain MP4, GIF, audio only, WebM. Custom
exposes container and codec, dimensions ("use editing dimensions" or a custom
size), frame rate 1-60 or Automatic, encoding mode with a quality percentage,
keyframe interval in seconds, H.264 profile and level, colour mode, and audio
bitrate. Then the production name, the output folder, and an "organise produced
files into a subfolder" toggle. Presets can be saved with a name and a
description, reused and edited later.

### The settings window
Sections: General, Project, Export, Shortcuts, Appearance, Audio, Performance.
Each section has its own reset-to-defaults. A search field jumps to any option by
name across all sections, in both languages. Shortcuts are editable in the app
with the current binding shown, conflict detection and a per-shortcut reset,
covering the canvas and timeline shortcuts. The whole set exports and imports as
a file. Every option persists and applies immediately where it can. Advanced
options sit in a collapsed "Advanced" disclosure inside each section.

State: not built. Today's settings dialog is a single flat list of eleven rows;
this replaces it.

## Memory control, GPU acceleration, export reliability

Recorded as work, from the user's own words.

### Memory
A user-set ceiling on the preview cache and on how many rendered frames are kept,
with a live readout of what is in use. A clear-cache button. On approaching the
ceiling the app evicts the oldest frames and lowers the cache by itself instead
of failing; the test drives the cache to the limit and asserts it stays under and
playback continues.

### GPU
Detect the GPU at startup and enumerate the hardware encoders that really exist
(NVENC, Quick Sync, AMF, VideoToolbox), showing only those. An explicit Hardware
or Software choice in export settings, the hardware option naming its encoder.
A failed hardware encode falls back to software and finishes, saying so in the
export log. The log states which encoder produced the file. Preview compositing
uses the GPU where it helps and falls back cleanly where it does not.

### Export reliability
Staged export with resumable progress; a remaining-time estimate from measured
throughput; a test that compares a preview frame with the exported frame at the
same time; a warning before starting when the settings would produce an enormous
file or a visibly poor one, with the settings editable there; the editor stays
usable during a long export; and no success is reported until the written file is
verified — container opens, duration matches, stream count right, audio not
silent — with plain words when it fails.

State: none of the three is built.

## Standing rule: Camtasia is the behavioural reference

For anything that feels off, incomplete or awkward, the answer is to go back to
Camtasia and do it the way Camtasia does it. When a control's behaviour is in
question — how a slider feels, what a handle does, what a double-click does,
where a setting lives, what the default is — the reference is TechSmith's own
documentation for that control, not something reasonable that was invented here.
Each block records what it matched.

Where the user has decided differently from Camtasia, his decision wins and the
exception is written down here. Current exceptions:

- The timeline's time axis stays left-to-right in both languages.
- The interface keeps exactly the same layout order in both languages; only the
  text changes. No mirroring, no panel moving, no icon order flipping.
- Numbers and timecode stay in Latin digits in both languages.

## Colour grading: forty grades and an automatic suggestion

Forty ready grades that are genuinely different from each other, not forty
intensities of one curve: clean neutral, warm nostalgic, cold documentary,
high-contrast cinema, faded film, night and teal, golden hour, black-and-white
variants, and grades built to sit under Arabic caption text without fighting it.

- **Automatic grade:** read the clip, judge exposure, white balance and subject,
  and propose three grades that suit that particular shot, previewed
  before-and-after on the user's own frame before anything is applied.
- **Every applied grade stays adjustable:** strength, brightness, contrast,
  saturation, temperature, and one click back to the original.
- **Honest when it has nothing:** the suggestion says so rather than forcing a
  grade onto footage that does not suit one.

None of it counts until it is rendered on real footage and looked at, not
described. It lands in the colour work, after the colour wheel and the shared
slider, and it uses the existing grade fields rather than adding a second set.

## The colour page (advanced grading)

A real colour page, not more sliders:

- **Node graph:** several grading steps chained in order, each switchable off to
  see its effect, and the order editable.
- **Scopes:** waveform, vectorscope, RGB parade and histogram, drawn live from the
  frame, beside the image rather than replacing it.
- **Curves:** separate RGB curves, a luma curve and a saturation curve, with
  draggable points.
- **Wheels:** lift, gamma and gain, each on its own range, plus a hue and
  saturation wheel for secondaries.
- **Qualifier:** select a colour range and grade only that, with a narrow or wide
  selection and a matte view to see what is caught.
- **Power windows:** ellipse, rectangle and a hand-drawn mask, each with feathering
  and motion tracking through the clip.
- **LUTs:** import and export, with a before-and-after comparison.
- **Copy a grade** from one clip to another, and reset to the original in one step.

Sequencing, stated honestly rather than promised whole: this is large work and it
comes after the editor's core blocks. A solid primaries, curves, scopes and LUTs
implementation on a node chain is worth far more than a shallow version of every
item, so that is what is built first; the qualifier, power windows and tracking
follow on the same node object rather than as separate paths.

It extends the existing grade fields (one grade object per clip, one colour
control) instead of introducing a second grading system.

## One control per concept (the consistency rule)

Anything with colour: editable from the colour wheel, from a palette, and from an
eyedropper that samples the canvas. Anything with motion: path, duration, speed
and easing editable. Any text: family, weight, size, letter spacing, line spacing,
alignment, outline, shadow and a background behind the text. Any drawn line or
stroke: colour, width and style. Every element on the timeline behaves the same
way — one colour control, one motion control, one text control — and a tool never
brings its own private version of a control the app already has.

Transparent or filled background with fill colour and opacity, and a real alpha
channel on export where the container supports it. Time on screen in seconds,
typed or dragged from the clip edges, the two staying in sync. Entrance and exit
chosen from a list, each with its own duration and easing, previewed as chosen —
these are the In and Out tabs of the behaviour spec, built once and inherited by
every element.

## Font library

Fonts ship inside the app, never read from the system: the same project must look
identical on any machine. A real Arabic set and a real English set, including
Cairo Black and the faces already used in the user's videos. A font manager
previews every face in Arabic and English at a usable size, grouped by category
(Arabic, English, display, 3D), with search, favourites and recently used. 3D text
for titles comes from the same set: extrusion depth, bevel, lighting, material.
Licensing is a hard constraint: only fonts whose licence allows embedding in
software, with each face's licence and source recorded in the project. A character
missing from the chosen font falls back to a font that has it instead of showing
a box.

State: not built. Today two families are bundled (IBM Plex Sans Arabic and
DejaVu Sans) and used through FreeType/HarfBuzz/FriBidi.

## The text engine, one style model

One text style carries all of it, applied identically in the preview and the
export, in one panel section, saved with the project:

- Fill: solid or gradient, with the gradient's colours, angle and stops.
- Stroke or outline: colour, width, inside or outside placement, and it must
  render correctly on Arabic letterforms with their joins, not only on Latin.
- Glow: colour, radius, intensity.
- Shadow: colour, offset, blur, spread.
- Bevel and lighting: angle, depth, highlight and shine.
- Texture or skin on the glyphs: an image or pattern mapped across the text.
- Filters on the text as a whole.
- Blend mode against what is underneath: multiply, screen, overlay and the rest.
- Hollow text: outline only, with the fill off.
- Motion: the shared motion control, plus entrance and exit.
- Font properties: family from the bundled library, weight, size, letter spacing,
  line spacing, alignment.

A style the renderer cannot honour is not offered at all.

State: today's text has a fill colour, a paper card, a callout shape, a
shadow-only outline and three caption animations. The rest of the list is work.

## Effects are standalone tools, not text properties

Lighting, glow, motion blur, shadow and background removal are effects of their
own in the effects tray, applicable to any element — text, image, video, shape and
the output of a studio tool — each with an enable toggle, its own values, and the
same stacking and duration rules as every other effect.

Lighting and glow are genuinely different: lighting shades the element with a
direction and an intensity; glow emits around its edges. Background removal works
on a video or image clip and produces a real alpha result that exports, with a way
to refine the edges.

The text engine may offer shortcuts to them, but the effect is one object, so a
text shadow and an effect shadow can never behave differently.

## The approved additions, in five batches

Approved by the user as work, not wishes. Each lands with a real recording and a
manual test note that lists what is still broken.

### Batch one (eight)

1. **Proxy media and project version history.** First, because everything after
   it is more stable with them: a low-resolution proxy per source so heavy files
   scrub smoothly, and a saved history of the project's versions that can be
   reopened.
2. **The Eftekasat asset library.** Alongside the font block: the logo, the
   fonts, the real recorded sound effects and the intro, shipped inside the app.
3. **Automatic Arabic captions** with word timing and SRT export, after the text
   engine exists.
4. **Audio cleanup** (silence and breath removal, loudness to a platform target)
   and **automatic music ducking under narration**, in the audio block.
5. **One-project multi-platform export**: horizontal for YouTube, vertical for
   TikTok and reels, square, with automatic reframing for the vertical.
6. **Direct publishing** to YouTube, TikTok and Facebook from inside the app,
   last, because it needs account connections.

### Batch two (sixteen)

Autosave and crash recovery · proxy media · project version history · the
Eftekasat asset library · the bundled font library · the one text style model ·
automatic Arabic captions · audio cleanup · music ducking · audio sync ·
multi-platform export · automatic vertical reframing · thumbnail maker · music
rights check · screen and voice recording with text-to-speech, scene detection
and beat detection · publishing. Batch one's items are a subset of these, which
is why they share one order below.

### Batch three (eight)

1. **Pre-export quality check** — runs over the whole project before a render and
   reports what would spoil the file: silent or clipped audio, black frames, a
   gap left in the timeline, a resolution or frame-rate mismatch, a missing
   source, text outside the safe area.
2. **Style assistant** — proposes a consistent look for the whole video from the
   assets and the text that are already in it. It needs both blocks, so it lands
   after them.
3. **Media indexing** — every imported file is indexed once (duration, size,
   format, a thumbnail strip, a spoken-word transcript where it applies) so the
   app can search and filter without re-reading the files.
4. **In-project search** — one search box over the index: by file name, by what
   was said in a clip, by the text of a caption, by marker name.
5. **English caption translation** — the Arabic captions carry an English track,
   produced offline and free, both tracks kept in the project and both exportable.
6. **Platform previews and safe zones** — the frame shown as each platform will
   crop it (YouTube, TikTok, Reels, Shorts, square) with the safe area drawn on
   the canvas, so nothing important sits under a platform's own interface.
7. **Analytics** — what the published videos actually did, in the app.
8. **Idea generator** — suggestions built from what performed, not from a generic
   list.

### Batch four (eight)

1. **Production dashboard** — one screen for the channel: what is drafted, what is
   rendering, what is published, what is next.
2. **Script assistant** — writes and reworks the script in the user's own voice
   and format, offline, feeding the caption and text blocks.
3. **Episode research library** — the sources, quotes and links for an episode,
   kept with the project.
4. **Title, description and tag generator per platform** — one video, the right
   words for each platform's limits and habits.
5. **Review by link** — a cut sent to someone to watch and comment on without an
   account.
6. **Mobile review view** — the same review on a phone, where the user's
   collaborators actually watch.
7. **Collaboration with roles** — more than one person in one project, each with
   their own permissions.
8. **Template marketplace** — templates shared between users.

### Batch five (five)

1. **Change log with rollback** — every change to the project is listed with what
   changed and when, and any entry can be rolled back. It extends the version
   history rather than sitting beside it.
2. **Linking each published version back to its project** — a published video
   knows which project and which version of it produced it, so the file on the
   platform can always be traced back to the timeline that made it.
3. **Hours-per-episode counter** — how long each episode actually took, from first
   edit to publish, kept per episode and totalled for the channel.
4. **Clean second-screen preview** — the picture alone, full screen on a second
   display, with no panels and no interface.
5. **Automatic archiving of old projects with search** — finished projects move to
   an archive on their own and are found again by search.

### Style packs: the editing-preset library

One object bundles a whole look: a named colour palette (the rest of the pack
refers to the names, never to hard-coded values), a background (colour, gradient,
texture or image), a font pair with the sizes and spacing the pack expects, a
lighting preset, a motion preset, a default transition and a caption style.

- Applying a pack sets the look for a project or for one scene.
- Any part of it can be overridden locally without detaching the rest: changing
  the colour does not silently drop the pack's fonts.
- Any project's current look can be saved as a new named pack.
- A pack previews on the user's own footage, not on a generic sample.
- The library is ordered his own series styles first, then ready-made packs by
  mood, then everything he saved himself, with categories, search, favourites, and
  a clear mark of which pack a project uses and whether it has drifted from it.

The library ships with about forty complete packs, not forty colour swatches,
spread across the jobs he actually does: four documentary, four film-review and
retro-cinema, three facts-and-archive paper, three songs and lyrics, four
explainer and news, five vertical social, four dark cinematic, four light and
minimal, four bold and high-energy, four retro and vintage, and three where the
Arabic type is the hero. His own series styles sit above all of them.

Each pack has to look designed. A default font on a tinted background is filler
and does not ship: the forty are judged side by side as a set, any that read as
interchangeable are cut, and every one is previewed on his own footage before it
is offered.

It lands with the assets and text blocks, because it needs the font library, the
colour control and the one text style model to exist first.

### Two constraints on the captions
It must run offline like the rest of the app, and everything stays free, so no
paid service. If an offline Arabic speech model is the only honest way, its
download size and its speed are stated before building it, and the user decides.

State: none of the approved additions is built.

## Reconciliation: which requests already exist in the old app

Every request raised for the C++ build was checked against the 131 rows taken
from the JavaScript source. Three verdicts: **moves across** (it exists in the old
app and is simply ported), **exists, extend** (the row exists and the new request
adds to it), **new** (nothing in the old app does it). Where a request overlaps a
row they are one row with both sources noted.

| Request | Verdict | The row it maps to |
| --- | --- | --- |
| Autosave and crash recovery | moves across | Autosave + recovery (fully functional) |
| Proxy media | exists, extend | Proxy media for preview (partial: a low-res file per heavy source) |
| Project version history | new | nearest: Projects in IndexedDB (recent/duplicate) |
| Eftekasat asset library | exists, extend | أصوات (12 CC0 sfx), خلفيات (18 plates), أيقونات, قوالب: the libraries exist; his own logo, intro and recorded effects are new content inside them |
| Font library and manager | exists, extend | Default font Cairo Black (bundled) + Font import |
| One text style model | exists, extend | Text clips (stroke, glow, gradient, pill, shadow, hollow): bevel, texture, blend are the new parts |
| Automatic Arabic captions | exists, extend | Auto subtitles (ASR, local model, experimental) + Word-by-word captions + SRT import |
| English caption translation | moves across | ترجمة (fully functional) |
| Audio cleanup | exists, extend | 20 clip audio processors (gate, compressor, limiter, de-esser, normalize) + Noise reduction: silence/breath removal and a platform loudness target are new |
| Music ducking under narration | exists, extend | Per-clip pan / normalize / gate / ducking: automatic sidechain under the voice is new |
| Audio sync | new | nearest: Beat detection → markers |
| Multi-platform export | exists, extend | Export profiles (YouTube/Reels/square/WhatsApp/audio-only) |
| Automatic vertical reframing | moves across | Smart reframing (a row already, marked missing in the JS build) |
| Thumbnail maker | new | nearest: تصميمات سوشيال studio tool |
| Music rights check | new | — |
| Screen recording | new | — |
| Voice recording | new | — (TTS is a separate row) |
| Text-to-speech in the approved voice | exists, extend | تعليق صوتي (TTS), experimental: offline voice is the new part |
| Scene detection | moves across | Scene detection / auto-cut |
| Beat detection | moves across | Beat detection → markers |
| Publishing to YouTube, TikTok, Facebook | new | — |
| Pre-export quality check | new | nearest: Export cancel / progress / step log |
| Style assistant | new | builds on Asset vault (save/restore clip look) |
| Media indexing and in-project search | new | nearest: the ميديا library tab |
| Platform previews and safe zones | exists, extend | Safe areas overlay: per-platform crop previews are new |
| Analytics | new | — |
| Idea generator | new | — |
| Production dashboard | new | — |
| Script assistant | new | nearest: Assistant command bus (local), experimental |
| Episode research library | new | — |
| Title, description and tag generator | new | — |
| Review by link | new | — |
| Mobile review view | new | — |
| Collaboration with roles | new | product work, not editor work |
| Template marketplace | new | nearest: قوالب library tab and قوالب جاهزة tool, which are local templates |
| Change log with rollback | new | nearest: Undo / redo (in-session only) |
| Published version linked to its project | new | — |
| Hours-per-episode counter | new | — |
| Clean second-screen preview | new | — |
| Automatic archiving with search | exists, extend | Projects in IndexedDB (new/save/open/duplicate/delete/recent) |
| The chart tool, rebuilt properly | exists, extend | إنفوجرافيك ورسوم بيانية studio tool (the placeholder he rejected) |
| Style packs, forty of them | exists, extend | Asset vault + قوالب tab + فلاتر tab |
| Forty grades and the automatic grade | exists, extend | Colour grade / curves / HSL / LUT export + فلاتر: the automatic suggestion is new |
| Colour page: curves, LUTs, masks, tracking | exists, extend | Colour grade / curves / HSL / LUT export, Masks, Object tracking |
| Colour page: scopes, node graph, wheels, qualifier | new | — |

Counted: **15 requests already exist and simply move across or extend an existing
row with no new machinery; 30 are genuinely new work; the rest of the editor is
the 131 rows themselves.** Nothing on the list is being built twice.

## Free audio editing on the timeline

Real audio work, not mute and volume:

- **Cutting on the waveform:** split and trim an audio clip freely, with fade
  handles at the clip's head and tail dragged directly on the clip.
- **Gain envelope:** points placed anywhere along the clip, with the waveform
  redrawn to show the result.
- **Copy, paste and overlap** between audio clips, on any track, consistent with
  the free-dragging rule for every clip type.
- **Filters from the same effect tray as everything else:** multi-band EQ,
  compressor, limiter, noise reduction, de-esser, reverb, pitch and speed change.
  This is the reconciliation case he warned about: the old app already has about
  twenty processors, so they are moved and extended, never written twice. There
  is one EQ, not an old one and a new one.
- **Solo an audio clip** to hear it alone, and a real loudness meter in LUFS so the
  mix can be judged against the platform target before export.

Sample-accurate editing is the requirement: a cut a few milliseconds off is
audible, so the audio path stays exact rather than approximate.

## The single execution order

Every approved addition, merged with the port, in the order work actually runs.
Protective items lead, because they guard the user's work from the first day, and
each later block builds on the one before it. This document stays the one source
of truth for these and the 131 rows, and nothing is marked done without its test
and its recording.

1. **Protective:** autosave and crash recovery · proxy media · project version
   history with its change log and rollback.
2. **Assets:** the Eftekasat asset library (logo, fonts, recorded effects, intro) ·
   the bundled font library and font manager · the style-pack library.
3. **Media indexing, in-project search and the project archive.** Its own block,
   straight after the asset library, because the library is what there is to index
   and search; the archive is the same index pointed at finished projects.
4. **Text:** the one text style model · automatic Arabic captions with word timing
   and SRT export (offline, free, with size and speed stated first) · the English
   caption track · the style assistant, last in this block because it needs both
   the asset library and the text engine.
5. **Audio:** cleanup (silence, breath, loudness target) · music ducking under
   narration · audio sync.
6. **Export:** multi-platform output from one project · automatic reframing for
   vertical · thumbnail maker · music rights check · the pre-export quality check ·
   platform previews and safe zones.
7. **Production habits:** screen recording · voice recording · text-to-speech in
   the approved voice · scene detection · beat detection · the clean second-screen
   preview.
8. **The production dashboard**, with the hours-per-episode counter. It reads the
   projects, the renders and the published work, so it comes after there is
   something to show.
9. **The content pipeline:** the script assistant · the episode research library ·
   the title, description and tag generator per platform.
10. **Review:** review by link · the mobile review view. Both need a rendered cut
    and a project to attach comments to.
11. **Publishing:** YouTube, TikTok and Facebook from inside the app, with each
    published version linked back to the project and version that made it.
12. **Analytics and the idea generator.** They depend on published work existing,
    so they are last of the editor's own features.
13. **Product work, not editor work:** collaboration with roles · the template
    marketplace. Neither is part of the editor build: both need accounts, a server
    and other people using the app, and none of that exists yet. They are recorded
    here so they are not lost, and they are not scheduled into the editor blocks.

Cross-cutting, done alongside because later blocks inherit them: the shared value
slider, the colour wheel and eyedropper, the motion control, the canvas tools, the
properties panel with its effect tray, the module system for tools and effects,
memory ceilings, GPU detection and resumable export.

State: the port's 131 rows and this list are both open work. What is built and
tested is what the C++ column says is built and tested, nothing more.

## Look: icons and palette (applied)

- One palette drives the whole window: background, panels, borders, text, accent, playhead. The calm palette is the default theme; the dark and neutral ones stay selectable.
- Each section carries one colour: media, preview, timeline, inspector, tools, export. Drawn as a three-pixel edge on the panel and as its title colour, from one list (`sectionColor`).
- Each item kind carries one colour and one glyph: video, audio, text, image, chart. The same glyph and colour appear on the clip badge and on its track head (`itemColor`).
- Every tool and section icon is drawn in code on a 16-unit grid: no image files, no icon font, identical on both platforms.
- Import: image, subtitle (SRT), text file and video/audio all open a dialog and land on the timeline; a file dropped from the desktop lands on the timeline at the drop point, or in the bin if dropped on the bin. Every menu row has a handler, and a test fails if one is added without.
- Media bin: the project's own files with a thumbnail, duration, kind and use count; drag to a track, double-click to place at the playhead, right-click for the row menu, and a search box.
- The header menus carry a glyph each, and every menu row shows the icon of the job it runs, from one action-to-icon map (`iconForAction`), so the same job never shows two different glyphs.
