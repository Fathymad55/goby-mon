# Assets — sources and licences

Every file here is CC0 or free for commercial use, and the licence is recorded next to it.
Nothing here is generated. Sounds stay real recordings (see ../CREDITS.md).

## Fonts (assets/fonts/)

| File | Use | Licence | Source |
|---|---|---|---|
| Cairo-Variable.ttf | Arabic sign text in scenes and UI | SIL Open Font License 1.1 | https://github.com/google/fonts/tree/main/ofl/cairo |
| Tajawal-Bold.ttf | Arabic headlines | SIL Open Font License 1.1 | https://github.com/google/fonts/tree/main/ofl/tajawal |
| Amiri-Bold.ttf | Arabic serif / signage | SIL Open Font License 1.1 | https://github.com/google/fonts/tree/main/ofl/amiri |

OFL 1.1: https://openfontlicense.org/

## Icons (assets/icons/) — MIT

| Source | Licence | Files |
|---|---|---|
| https://github.com/tabler/tabler-icons | MIT | home, building, building-bank, hospital, school, car, bus, coffee, tools, device-desktop, microphone, map-pin, tree (SVG, outline) |

MIT: https://github.com/tabler/tabler-icons/blob/main/LICENSE

## Textures (assets/tex/) — CC0

| Pack | Files | Licence | Source |
|---|---|---|---|
| ambientCG Bricks075A (1K JPG) | Color — alley walls | CC0 1.0 | https://ambientcg.com/view?id=Bricks075A |
| ambientCG Plaster001 (1K JPG) | Color — walls, sidewalks | CC0 1.0 | https://ambientcg.com/view?id=Plaster001 |
| ambientCG Ground037 (1K JPG) | Color | CC0 1.0 | https://ambientcg.com/view?id=Ground037 |
| ambientCG Asphalt012 (1K JPG) | Color — street road surface | CC0 1.0 | https://ambientcg.com/view?id=Asphalt012 |

CC0 1.0: https://creativecommons.org/publicdomain/zero/1.0/

## Sounds (assets/sfx/) — real recordings

| File | Use | Licence | Source |
|---|---|---|---|
| pen-writing-paper.ogg | قلم بيكتب على ورق — أوترو السلاسل | Public domain | https://commons.wikimedia.org/wiki/File:Writing_with_inkpen.ogg (artist: stephan, pdsounds.org pen01; trimmed 3.2s, mono, +12dB, no other processing) |

## Libraries (vendor/) — MIT

| File | Use | Licence | Source |
|---|---|---|---|
| vendor/opentype.min.js (2.0.0) | Arabic text metrics / ink box for sign fitting | MIT | https://github.com/opentypejs/opentype.js |
| vendor/three/three.min.js + GLTFLoader.js | 3D characters rendered to a canvas and composited into scenes | MIT | https://threejs.org |

## 3D character models (vendor/models/) — CC0

Already in the project before this work (used by the 3D character tool); reused for scene figures:

| File | Clips | Licence | Source |
|---|---|---|---|
| adult_man.glb, woman_cast.glb, cafe_man.glb, teen_lite.glb, child_cast.glb | walk, run (+idle, sit on cafe_man) | CC0 1.0 | grab3d.com (see vendor/models/LICENSE-*.md) |

| fxpack (94 transparent WebM effects, assets/fxpack) | lower thirds, titles, transitions, light leaks, bokeh, particles, HUD, countdowns, arrows, social | Original, generated for Goby mon, free for any use | per-file manifest: assets/fxpack/manifest.json |

Nothing here is downloaded at runtime: every file above is copied into the build.
