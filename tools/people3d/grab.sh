# Gemini 页面上点了「下载」以后：把下载文件夹里新出来的那张图挪成 art/people/side/out/<名字>.png（只动新出来的）
# bash tools/people3d/grab.sh before   记下现在有哪些；bash tools/people3d/grab.sh <名字>   等新的那张（最多 60 秒）、挪走
cd "$(dirname "$0")/../.." || exit 1
D="C:/Users/Frank/Downloads"; L=art/people/side/dl.txt; ls1() { ls -1 "$D" | grep -iE '\.(png|jpe?g|webp)$' | sort; }
if [ "$1" = before ]; then ls1 > $L; exit; fi
for t in $(seq 60); do f=$(ls1 | comm -13 $L - | head -1); [ -n "$f" ] && break; sleep 1; done; [ -z "$f" ] && { echo 没有新图; exit 1; }
sleep 1; python - "$D/$f" "art/people/side/out/$1.png" <<'PY'
import sys, os
from PIL import Image
im=Image.open(sys.argv[1]); im.load(); im.convert('RGB').save(sys.argv[2]); im.close(); os.remove(sys.argv[1]); print('存好', sys.argv[2], im.size)
PY
