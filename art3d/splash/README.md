# Splash: 3D Barfi with his phone

The launch splash (index.html `#splash`, `src/splash/`) shows the owner-approved Barfi rig holding a phone whose back
(the Barfi logo) faces you. Clip `splash_notice_1` (3.0 s, once): he looks down at the phone, lifts his head and
notices you (surprised → blink → smile → grin), flicks an ear, waves with his free paw (out beside his cheek, in front, never behind his head) and goes back to holding the
phone. Clip `splash_idle_1` (3.0 s, loop): holds the phone, smiles, blinks, tail swish (for a slow load).

| File | What |
|---|---|
| `build.sh` | One command: rebuilds `public/3d/splash/barfi-splash.glb` and `public/img/splash-barfi.webp` |
| `build_splash.py` | Blender 4.3: imports `art3d/models/barfi-rigged.glb` (branch `art3d/handoff`), models the phone (rounded slab, logo back, lit screen, lens), adds bone `Phone` under `mixamorig:RightHand`, authors both clips (pose functions from `pipeline/blender/clips.py`, wrists IK-solved onto the phone, baked to keys), exports the GLB |
| `make_phone_textures.py` | Phone back (logo) and screen textures from `public/img/barfi-logo.webp` |
| `render_poster.py` | The still: a Cycles render of the same model and pose (grin face), framed like the web camera. Used where WebGL can't run, with reduced motion, or while the 3D loads |
| `wave_probe.py` | Per-frame check of the waving arm against the head from the web camera (`strict` fails the build if the arm is ever behind the head or within 2 cm of it) |
| `make_splash_fonts.py` | The splash's fonts: Vazirmatn/Inter subsets of exactly the splash's text → `public/fonts/splash/` (rerun after changing the splash text) |
| `render_check.py` | Quick Cycles stills of any frame (pose checks) |
| `source/` | The Blender file (textures packed), the uncompressed GLB, the full-size still |
| `tex/` | Phone textures |
| `capture/` | Playwright scripts: deterministic splash frames (fake clock) → `previews/splash-web.mp4`, nav bar screenshots and video, course-sheet check |
| `previews/` | What the owner reviews: `splash-web.mp4`, `splash-contact.jpg` (every 0.2 s), `splash-wave-closeup.jpg` (the wave, every 3rd frame), `splash-sizes.png` (360×800, 390×844, tablet, desktop), still/dark/reduced-motion splash, `nav-bar.mp4`, nav screenshots, course sheet |

The face textures are the existing `public/3d/faces/barfi-face-*.jpg` (same UVs); the splash's face timelines are in
`src/three/faceSets/barfi-splash.json`. Free tools only (Blender, three.js, gltf-transform, Playwright).
