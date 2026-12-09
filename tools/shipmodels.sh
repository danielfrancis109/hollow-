#!/bin/bash
# Compress finished Meshy models into the game's assets/models folder.
# Rigged humanoids: NAME.glb = rigged character, NAME.walk.glb / NAME.run.glb = animation-only clips.
set -e
S=$(cd "$(dirname "$0")/.." && pwd); M=$S/meshy; OUT=$S/src/src/assets/models; mkdir -p $OUT
cd $S/gltf
opt(){ npx gltf-transform optimize "$1" "$2" --compress meshopt --texture-compress webp --texture-size ${3:-1024} --simplify false >/dev/null 2>&1; }
for f in $M/*.glb; do
  b=$(basename $f .glb); case $b in *.*) continue;; esac
  if [ -f $M/$b.rigged_character_glb_url.glb ]; then
    opt $M/$b.rigged_character_glb_url.glb $OUT/$b.glb
    [ -f $M/$b.walking_armature_glb_url.glb ] && npx gltf-transform meshopt $M/$b.walking_armature_glb_url.glb $OUT/$b.walk.glb >/dev/null 2>&1
    [ -f $M/$b.running_armature_glb_url.glb ] && npx gltf-transform meshopt $M/$b.running_armature_glb_url.glb $OUT/$b.run.glb >/dev/null 2>&1
  else
    opt $f $OUT/$b.glb
  fi
done
ls -la $OUT | awk '{print $5, $9}'
python3 $S/tools/glb2json.py $OUT/*.glb
