# Character model licence

`teen_lite.glb` is a decimated re-export of the "Teenager" character from grab3d:

- Source page: https://grab3d.com/models/characters/teen-character/
- Download used: https://grab3d.com/dl/teen-character-rigged/teen-character-rigged.glb
- Licence stated by the source: CC0 / public domain (no attribution required)
- What was changed: decimated from 300,080 to 40,080 polygons in Blender 4.2.3 (Decimate), glTF export with compression off, original skeleton (24 bones) and both animation clips (`walk`, `run`) kept, materials kept.

It is used as a placeholder base to prove the 3D path (bones, skinning, animation clips, loader).
The final characters are built toward Fathy's reference photos.

`RobotExpressive.glb` (used by rig3d-proof.html) comes from the three.js examples repository and is also CC0.

## Vendored library

`vendor/three3/` is three.js r160 (`three.module.js`) with `loaders/GLTFLoader.js` and
`utils/BufferGeometryUtils.js`, MIT licence, copied from the official npm package so the
studio can load glTF 2.0 models with the current loader.
