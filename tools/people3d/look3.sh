# 几个人各转五个角度拼成一张：bash tools/people3d/look3.sh <输出名> <名字> …
o=$1; shift; for x in "$@"; do bash tools/people3d/turn.sh art/people/rig/$x.glb art/people/_v/$x.jpg 0 45 90 180 225 --flat; done
python - "$o" "$@" <<'PY'
import sys
from PIL import Image
A='C:/Claude/echo-island/art/people/_v/'; I=[Image.open(A+x+'.jpg') for x in sys.argv[2:]]; h=520; I=[i.resize((i.width*h//700,h)) for i in I]; o=Image.new('RGB',(I[0].width,h*len(I)))
for k,i in enumerate(I): o.paste(i,(0,k*h))
o.save(A+sys.argv[1]+'.jpg',quality=88)
PY
