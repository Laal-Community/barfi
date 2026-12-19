# recompress.sh in-rigged.glb out-public.glb  (reproduces main's public/3d/*.glb)
set -e; G=${GT:?dir with tojpg.py + node_modules/@gltf-transform/cli}
T=$(mktemp -d); python3 "$(dirname "$0")/tojpg.py" "$1" $T/j.glb && $G/node_modules/.bin/gltf-transform optimize $T/j.glb "$2" --compress meshopt --simplify false --texture-compress false >/dev/null 2>&1; rm -rf $T
