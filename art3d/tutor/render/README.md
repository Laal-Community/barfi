# Pre-rendered tutor Barfi (alternative tutor avatar, behind ?avatar=rendered)

Live WebGL Barfi shimmered on iPhones ("rippling face"; since fixed in tutorScene, PR #110), so this is a **pre-rendered video loops** of his own
model (`public/3d/barfi.glb`), his own hand-made clips and his own face textures, rendered in Blender (Cycles), with
**rendered mouths laid over the talking loop frame by frame** so the lip sync still follows the speech. App side:
`src/tutor/stage/RenderedAvatar.tsx` + `renderedRig.ts` (behind the switch `?avatar=rendered`, remembered in localStorage `barfi.tutorAvatar`; `?avatar=webgl` goes back to the default live WebGL).

| Output (`public/3d/tutor/render/`) | What |
|---|---|
| `barfi-<clip>-<light\|dark>.mp4` | 480×480, 24 fps, H.264, seamless loop, on the session background (`--bg`: `#ffffff` / `#0a1220`) |
| `barfi-mouth-<shape>.webp` | per shape (PP FF DD aa E O) one sprite per talking frame, 10 per row, feathered alpha |
| `barfi-mouth.json` | sprite size, sheet columns, sprite position per frame, viseme → shape map |

Clips: `idle` = idle_1 (smile, one blink) · `listening` = idle_2 + head tilt, ears perked, neutral face ·
`thinking` = think_1 looking up/aside, neutral face · `talking` = encourage_3, resting smile (the mouth comes from the sprites).

## Clipping (hand through head / body), checked every frame

`renderlib.clip_frame` counts hand/forearm vertices inside the head and hand vertices inside the torso (BVH nearest +
normal sign, 4 mm tolerance). Results on barfi.glb (Dec 2026):

* clean: idle_1, idle_2, encourage_3 (and surprised_1 within tolerance)
* hand inside the head: encourage_2, think_2 (whole clip), think_3, cheer_1, cheer_2 (4 frames), cheer_3, wave_1, celebrate_1, clap_1
* hand sunk into the belly/scarf: idle_3, encourage_1, think_1, think_3, cheer_1, cheer_3, clap_1

So the loops use idle_1 / idle_2 / encourage_3 as they are, and think_1 with its resting (left) arm fixed:
LeftArm +0.75 rad and LeftForeArm +0.5 rad about the bone Z axis on every key → 0 clipped frames. `render.py` prints a
`REPORT` line per loop (clipped frames, loop seam) before rendering.

## Rebuild

Needs Blender 4.3 (`apt install blender`; Eevee needs a GPU, so Cycles CPU), numpy for Blender's python (`PYLIB=` a
folder with a numpy wheel unpacked for its python), ffmpeg, python3 + numpy + pillow.

```sh
cd art3d/tutor/render; export RENDER_WORK=$PWD/../work/render; mkdir -p $RENDER_WORK
(cd .. && npm install) && cp decode.mjs ../decode.tmp.mjs && node ../decode.tmp.mjs ../../../public/3d/barfi.glb $RENDER_WORK/barfi-dec.glb && rm ../decode.tmp.mjs
#   (barfi.glb is meshopt-compressed; Blender's importer can't read that)
python3 atlases.py                                   # face atlases: smile/neutral (+blink), smile + each viseme mouth
blender -b --python render.py -- idle 24; LOOPFIX=14 blender -b --python render.py -- talking 24   # encourage_3 does not end on its first pose: LOOPFIX eases the last 14 frames into it
for s in listening thinking; do blender -b --python render.py -- $s 12; done          # (shipped with 12 samples to save time)
python3 encode.py                                    # mp4/webm (light + dark), mouth sheets + json -> $RENDER_WORK/out
python3 preview.py                                   # offline preview of all states with a viseme timeline
cp $RENDER_WORK/out/*.mp4 $RENDER_WORK/out/barfi-mouth* ../../../public/3d/tutor/render/
```

Knobs: `CRF` (mp4, default 30), `MQ` (sprite WebP quality, default 80). The WebM files are made too but not shipped
(every target plays the H.264 MP4; the APK has a size cap).

## Known limits

* The painted mouths keep the art of `build_face.py`: the mouth layer's clean plate is a touch lighter than his fur,
  visible as a faint patch under the open mouths (same as in the WebGL version).
* The sprite follows the video by frame (`requestVideoFrameCallback`, or `currentTime` where it is missing); the
  feathered edge hides a one-frame slip.
