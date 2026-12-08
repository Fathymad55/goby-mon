# 3D character actions — plan and current state

## What exists (branch feat/3d-drink)
`cafe_drink.html` — the existing cafe scene (`cafe_scene.html`: camera, lights, table, chair, cup, `cafe_man.glb` sit clip) plus a drink action.

Two pieces do the work:

1. **Two-bone arm IK** (`ik2`): shoulder → target solved with the law of cosines so the hand lands exactly on the target. The pole hint is projected perpendicular to the target direction first, otherwise it degenerates when the target is above the shoulder (hand to mouth) and the elbow flips up beside the head.
2. **A prop rigidly placed from the hand every frame**: the cup's centre is `hand position + forearm direction * GRIP`; it can never detach. The hand target is corrected iteratively (6 passes) until the held cup lands on its intended point, error < 2 mm.

Timeline in `T`: reach (0–0.9), lift (0.9–2.0), sip with head tilt (2.0–3.2), lower (3.2–4.1), release (4.25+).

**Determinism bug already fixed:** bones that the clip does not animate keep accumulated rotations across frames, so rendering frames in order drifted the arm. All bone local transforms are snapshotted once after `mixer.setTime(0.6)` and restored at the start of every frame.

## What is not good enough yet (parent rejected the send)
- The model's hand is one rigid mesh with **no finger bones**: the grip reads as a flat palm under the cup, not fingers around it. This is the blocker for every prop action.
- The cup sits at the lower lip, not the middle of the mouth.
- The elbow angle reads odd on the far side.

## Next: procedural fingers (the fix)
Build fingers as geometry parented to the hand bone, animated by one curl parameter:

- 4 fingers across the palm's front edge, 2 segments each (capsule/cylinder, ~45 mm + 35 mm, radius ~9 mm), curling around the cup's radius (35 mm).
- 1 thumb from the palm's side pressing the cup from the opposite side.
- Material: reuse the body mesh's skin material so the tone matches (find it by traversing the model for the first mesh with a skin-like material).
- Fingers are placed in the hand bone's local space so they follow any IK solution.
- Cup sits at the palm centre; the curl closes until the fingertip touches the cup surface; the thumb opposes it.
- Mouth target moves to the middle of the mouth, not the lip line.

Then the rest of the list, each = one prop + one target, same system:
cigarette / shisha → phone → door (handle + hinge swing) → driving (both hands on the wheel) → eating → sitting on arbitrary furniture (seat height + existing sit clip).
