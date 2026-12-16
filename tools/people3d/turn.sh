# 用法：bash tools/people3d/turn.sh <glb> <输出 jpg> [角度…] [--head]
B=D:/Claude/tools/blender-5.2.1-windows-x64/blender.exe; o="${2%.*}"; "$B" -b --factory-startup --python "$(dirname "$0")/turn.py" -- "$1" "$o.png" "${@:3}" > /dev/null 2>&1
python - "$o" "$2" <<'PY'
import sys, os
from PIL import Image
L=open(sys.argv[1]+'.lst').read().split('\n'); I=[Image.open(x).convert('RGB') for x in L]; w=sum(i.width for i in I); o=Image.new('RGB',(w,I[0].height)); x=0
for i in I: o.paste(i,(x,0)); x+=i.width
o.save(sys.argv[2],quality=88); [os.remove(x) for x in L]; os.remove(sys.argv[1]+'.lst')
PY
