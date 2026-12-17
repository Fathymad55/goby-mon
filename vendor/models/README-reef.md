# reef_shark.glb

Grey reef shark, 18,399 triangles, 3 swim clips (`swim` 2.0 s, `swim_fast` 1.0 s,
`turn_L` 2.0 s), 1.82 m long. Source: https://tevy.dev/models/reef-shark
(pinned v1, downloaded 2026-12-17 from `https://tevy.dev/models/reef-shark/v1/lod0.glb`).
The model page states "License CC0 1.0" and the glb's `asset.copyright` reads
"CC0 1.0, https://tevy.dev" — public domain, no attribution required.

## How this copy was made

The published glb needs two loaders we do not ship: `KHR_texture_basisu` (KTX2
textures) and `EXT_meshopt_compression`. It was converted once, offline, with
three r160 + KTX2Loader + MeshoptDecoder + GLTFExporter, so the file here loads
with the plain `vendor/three/GLTFLoader.js`:

- meshopt-compressed buffers decoded to plain accessors
- KTX2 textures decoded, then **dropped**: the textured export sampled wrong in
  our loader (black body, rainbow patches). Colour is baked into a `COLOR_0`
  vertex-colour gradient instead (dark grey back `#3f5c6b`, pale belly
  `#dfe7ea`, blended on the vertex normal's Y), which also matches the flat,
  stylised look of the reef scene.
- animations re-exported unchanged

541 KB, no textures, no compression extensions. `KHR_mesh_quantization` remains
and is supported by our GLTFLoader.
