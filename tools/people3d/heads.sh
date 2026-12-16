# 几个人的头拼成一张：bash tools/people3d/heads.sh <输出名> <名字> …
o=$1; shift; for x in "$@"; do bash tools/people3d/turn.sh art/people/rig/$x.glb art/people/_v/${x}h.jpg 0 35 90 180 --head --flat; done
python - "$o" "$@" <<'PY'
import sys
from PIL import Image
A='C:/Claude/echo-island/art/people/_v/'; I=[Image.open(A+x+'h.jpg') for x in sys.argv[2:]]; I=[i.resize((i.width*3//4,i.height*3//4)) for i in I]; o=Image.new('RGB',(I[0].width,I[0].height*len(I)))
for k,i in enumerate(I): o.paste(i,(0,k*i.height))
o.save(A+sys.argv[1]+'.jpg',quality=88)
PY
