# Tutor Barfi: lip sync face, blink, confused face, jaw morph targets

Everything the voice tutor's 3D Barfi needs on top of his rigged GLB, made from his existing face textures by script
(no hand painting, no Blender needed). The app side is `src/tutor/stage/` (TutorAvatar, tutorScene, faceRig).

| Output | What |
|---|---|
| `public/3d/barfi.glb` | + 14 morph targets `viseme_PP … viseme_U` (jaw swing about a pivot behind the muzzle, lip rounding, widening), int16 normalized, meshopt. 1,363,840 → ~1,449,000 bytes |
| `public/3d/tutor/barfi-mouths.png` | 15 drawn mouths, one cell per viseme (sil = his own resting smile), cropped to the atlas regions the mouth covers |
| `public/3d/tutor/barfi-eyes.png` | closed eyes (from the blink face) for blinks over any face |
| `public/3d/faces/barfi-face-confused.jpg` | one brow raised, one worried, a small frown |
| `src/tutor/stage/barfiFaceLayers.json` | atlas rect → strip position of every crop (read by the shader patch) |

## Rebuild

```sh
cd art3d/tutor && npm install            # gltf-transform + meshoptimizer (this folder only, not the app)
pip install numpy pillow scipy opencv-python-headless
git show origin/main:public/3d/barfi.glb > work/barfi-orig.glb   # barfi.glb without the targets (or a re-export)
node mesh_dump.mjs work/barfi-orig.glb work/mesh.json
python3 build_face.py                    # mouths, eyes, confused face, layout json
python3 build_morphs.py                  # work/morphs.json
node add_morphs.mjs work/barfi-orig.glb work/morphs.json ../../public/3d/barfi.glb
```

**If barfi.glb is ever re-exported** (new clips, a new rig from `art3d/handoff`), run the last three steps again or
the tutor loses his jaw (the mouth layer still works: it depends only on the UVs). Any mesh with the same UV layout
works with the same strips.

## How it works

The face is painted into the body atlas across ~10 UV islands. `build_face.py` front-projects the head
(orthographic, 1500 px/m), paints the neutral face's mouth line out (a clean plate), draws each viseme mouth in
Barfi's own style (navy mouth, pink tongue, dark outline, smile hooks at the corners, a philtrum), bakes every
front-facing atlas texel back from that image, pushes colours into the UV gutters and crops the touched regions into a
strip. In the app one material patch (`onBeforeCompile` of his standard material) lays two mouth cells (blended) and
the closed-eyes cell over the base face, and crossfades base faces. Lip-sync weights also drive the morph targets.

Preview page (not part of the app): `npx vite build -c art3d/tutor/demo/vite.config.mjs && npx vite preview -c art3d/tutor/demo/vite.config.mjs`,
then `/?state=speaking&mood=happy` (`&t=0.6` pins the lip sync clock, `&v=aa` holds one viseme). `previews/` has phone shots.

## What is still missing (needs a 3D artist / Blender by hand)

* **No real mouth cavity or tongue/teeth geometry.** Mouths are painted; the jaw morph only stretches the muzzle.
  From a low camera or a big head pitch the puffy muzzle pads hide the top of the painted opening.
* **No eyelid geometry**: blinks are a texture layer (closed eyes), not lids closing over the eyeball.
* **No face bones / ARKit blend shapes** (brow up/down, cheek puff, eye look). Brows change only through whole-face
  textures (confused, sad, surprised).
* The drawn mouths are procedural, cleaner than the AI-painted grin/laugh faces; an artist pass on the 15 cells
  (`work/visemes_front.png` is the front view) would match his style better. The cells can be repainted in the strip
  directly, keeping the alpha.
