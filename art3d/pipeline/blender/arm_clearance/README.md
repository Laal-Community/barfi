# Arm clearance fix (hands/forearms inside the body)

Owner report (Dec 2026): "when Zaid claps, his hands go under his clothes". The clips in `clips.py` were tuned on chibi
Barfi; on the kids' wider torsos every pose that brings the arms across the body (clap "turn in", hug, chin hand,
crossed arms, crouch) put the forearms/hands 2-12 cm inside the vest/kameez/dress. In the clap the upper arms even
crossed to the midline, so the forearms made an X through the chest instead of the palms meeting.

This is an **animation-only** fix on the exported glTF (no Blender): only the `<Side>Arm` / `<Side>ForeArm` rotation
keyframe values change (same accessors, same byte layout). Mesh, skin weights, face, textures, other bones untouched.

- `clearance.py model.glb [clips] [sps]`: per clip and side, the clearance of hand / forearm / distal upper-arm verts to
  the torso surface (radial profile of the skinned spine/hips/upleg-weighted verts, Spine1-relative frame; negative =
  inside). "front" = in front of the chest/belly (|angle from forward| < 50 deg, above the rest hand height). Skin "web"
  verts half-bound to the body are skipped. Torso bands come from the bones, so it works on all five characters.
- `flag.py model.glb [sps] [out.json]`: clips that need the fix (front < +1 cm for hand/forearm, upper arm front < -1 cm,
  or deeper than -5.5 cm anywhere; idle's hanging arms brush the kameez at about -3 to -4 cm, that is the baseline).
- `fix_arm_clearance.py in.glb out.glb clip1,clip2|ALL`: per keyframe, grid-searches a shoulder correction (flexion,
  horizontal abduction, abduction) + an elbow turn-out that keeps the hand closest to where the clip had it while
  hand/forearm stay >= FRONT (3 cm) in front of the chest, the upper arm >= 0.5 cm, nothing deeper than -4.5 cm; for
  clap/cheer/celebrate the hands also stay on their own side of the midline (palms meet in front, arms don't cross).
  Smoothed over +-4 keys; both sides averaged in the symmetric clips. ~20-35 s per clip; run clips in parallel and
  combine with `merge.py base.glb out.glb part1.glb part2.glb ...`. A second pass (FRONT=0.035-0.045) on the
  output tops up keys the smoothing softened.
- `report.py`: before/after table (`clearance_report.txt` is the Dec 2026 run, cm, sampled at 30 fps).
- Public files: `GT=<dir with node_modules/@gltf-transform/cli> recompress.sh <name>-rigged.glb public/3d/<name>.glb`
  reproduces main's zaid/saad/gulnaz/aida.glb byte-exactly from the rigged file (Pillow JPEG q88 1024 px, then
  `gltf-transform optimize --compress meshopt --simplify false --texture-compress false`). Barfi's public file is not
  reproducible from `barfi-rigged.glb` (different JPEG encode), so `patchanim.mjs public.glb fixed-rigged.glb out.glb
  clips` swaps the fixed arm samplers into the public file, resamples, and keeps its mesh/texture bytes identical.
  `decode.mjs` turns a meshopt file back into a plain one for measuring.

Clips fixed in Dec 2026: Zaid 17 (celebrate_1/2, cheer_3, clap_1/2/3, encourage_1/2, idle_3, sad_1/2/3, surprised_2,
think_1/3, wave_1/3); Saad celebrate_1, cheer_3, clap_1/2/3; Gulnaz and Aida celebrate_1/2, cheer_3, clap_1/2/3;
Barfi celebrate_1/2, cheer_3, clap_1/3. The other characters' non-clap clips (sad, think, idle_3, wave_3,
encourage) show the same thing and can be fixed the same way.
