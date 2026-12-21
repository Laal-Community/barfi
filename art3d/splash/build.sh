#!/bin/bash
# Rebuilds the splash's 3D Barfi (public/3d/splash/barfi-splash.glb) and its still render (public/img/splash-barfi.webp).
# The splash's fonts are built separately: python3 art3d/splash/make_splash_fonts.py (see that file).
# Needs: Blender 4.3 (apt install blender python3-numpy), Python 3 + Pillow, Node (npx @gltf-transform/cli@4).
# The rig and the clip helpers come from the art3d/handoff branch (the owner-approved Blender rig).
# usage: art3d/splash/build.sh            (run from the repo root)
set -e
cd "$(git rev-parse --show-toplevel)"
HERE=art3d/splash; W=$(mktemp -d)
git fetch -q origin art3d/handoff
git archive origin/art3d/handoff art3d/models/barfi-rigged.glb art3d/pipeline/blender | tar x -C "$W"
mkdir -p "$W/art3d/splash" && cp "$HERE"/*.py "$W/art3d/splash/"
python3 "$HERE/make_phone_textures.py" public/img/barfi-logo.webp - "$HERE/tex"
cp -r "$HERE/tex" "$W/art3d/splash/"
( cd "$W/art3d/splash" && blender -b --python build_splash.py -- ../models/barfi-rigged.glb tex out/barfi-splash.blend out/barfi-splash-raw.glb )
# the wave (frames 38-90 of splash_notice_1) must stay beside/in front of the head: no frame behind it, never touching
( cd "$W/art3d/splash" && blender -b out/barfi-splash.blend --python wave_probe.py -- splash_notice_1 38 90 strict | grep 'WAVE CHECK' )
npx -y @gltf-transform/cli@4 optimize "$W/art3d/splash/out/barfi-splash-raw.glb" public/3d/splash/barfi-splash.glb --compress meshopt --simplify false --texture-compress false
( cd "$W/art3d/splash" && blender -b out/barfi-splash.blend --python render_poster.py -- "$OLDPWD/public/3d/faces/barfi-face-grin.jpg" out/splash-barfi.png 720 )
python3 -c "from PIL import Image; Image.open('$W/art3d/splash/out/splash-barfi.png').save('public/img/splash-barfi.webp', quality=86, method=6)"
cp "$W/art3d/splash/out/barfi-splash.blend" "$W/art3d/splash/out/barfi-splash-raw.glb" "$W/art3d/splash/out/splash-barfi.png" "$HERE/source/"
rm -rf "$W"; echo "built public/3d/splash/barfi-splash.glb and public/img/splash-barfi.webp"
