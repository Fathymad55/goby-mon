# Boy with tray: state at end of run (Dec 6, 16:48 EET)

## Files (all in /tmp/goby-mon, branch feat/cafe-man-sit, untracked)
- vendor/models/boy_cafe.glb     scaled + repainted, clips walk/run only (crown 1.30)
- vendor/models/boy_carry.glb    same + carry clip (single keyframe) + tray mesh skinned to Spine02
- /tmp/boy_paint3.py             working repaint: per-texel, colour-driven cloth split
- /tmp/boy_carry3.py             working carry bake: IK on both forearms, nla.bake
- /tmp/shot.mjs                  capture; CDPPORT env selects the debug port; args url out t w h
- boy_proof.html                 neutral preview, ?clip=__rest for the rest pose, ?marks=0 hides the 1 m bars
- cafe_scene.html                real camera + lights, ?m= ?clip= ?mx= ?mz= ?ry=

## Measured (bone world positions, never Box3)
- crown 1.317, head length 0.2607, head-to-body 5.1, hips 0.744 = 56.5% of height
- uniform scale 0.8117 applied to the armature (source teen_lite.glb, CC0 grab3d Teenager)

## Repaint rules that work (boy_paint3.py)
- per texel, not per island
- skin guard: r > b*1.30 and r > 0.30 -> never painted
- shirt: bone != 0 and blue (b >= r*0.98) -> #6E9089
- trousers: hip/leg bones and NOT blue -> #7E5F42
- shoes: foot bones -> #4A423A
- keeps the real cloth boundary, so the tee ends at the hip

## Open defect
- carry: hands L (0.172,-0.017,0.939) R (-0.191,-0.091,0.898), dZ 0.041, spread 0.373.
  IK target was (0.17,-0.30,0.90) but the wrists came back near the body, so the forearms
  do not reach forward and the tray intersects his chest and reads tilted.
  Fix: pull targets forward/lower, verify the wrists reach, re-place the tray on the palm line.
- scene placement: mx -1.05 / mz -4.55 put him inside the stand-in table; pick a clear spot.

## Carry pose: what failed
- iterative aim() of Arm then ForeArm does not converge: aiming is relative to the current
  pose, so repeated corrections compound. Latest attempt put the LEFT hand behind the hip
  at (0.215, 0.160, 0.824), right at (-0.104, -0.255, 0.893), spread 0.528.
- do it as a direct two-bone solve next: pick wrist points (x +-0.16, y -0.26, z 0.88),
  solve elbow from the shoulder-elbow-wrist triangle, set both bones once, then level the
  palms by construction, then place the tray on the palm line (top = palm + 0.012).
- IK route was tried too (boy_carry3.py): an empty at (0.17,-0.30,0.90) with chain_count 2
  did not reach, hands came back near the body. Likely an armature-space scale mismatch
  (armature object scale is ~4.2 after the 0.81 uniform scale). If IK is retried, put the
  target in armature space, not world space.

## New requirement from main (16:48)
- idle clip: 4 s, loopable, breathing + small weight shift, no gesture, in boy_carry.glb
  alongside carry/run/walk. Same construction as cafe_man's idle.
