#!/bin/bash
# 有形状、还没绑（或者原画比绑好的新）的人都绑一遍，同时 3 个。bash tools/people3d/rigall.sh [--force]
cd "$(dirname "$0")/../.." || exit 1; export PYTHONIOENCODING=utf-8; A=art/people; PY=${HY3D_PY:-D:/Claude/tools/hy3d/Scripts/python}; L=()
for s in $A/raw/*_shape.glb; do i=$(basename "$s" _shape.glb); g=$A/rig/$i.glb
  if [ "$1" = --force ] || [ ! -f "$g" ] || [ "$s" -nt "$g" ] || [ $A/cut/$i.png -nt "$g" ] || [ $A/cut/${i}_s.png -nt "$g" ] || [ $A/cut/${i}_b.png -nt "$g" ] || [ tools/people3d/rig.py -nt "$g" ]; then L+=("$i"); fi; done
echo "要绑 ${#L[@]} 个"; [ ${#L[@]} = 0 ] && exit 0
printf '%s\n' "${L[@]}" | xargs -P 3 -I{} sh -c "$PY tools/people3d/rig.py --plain {} > $A/_j/{}.log 2>&1 || echo '!! {} 没绑成'"
for i in "${L[@]}"; do grep -a '秒\|Error\|  !' "$A/_j/$i.log"; done
