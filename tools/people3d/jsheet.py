# 关节位置拼成一张看：python tools/people3d/jsheet.py <输出名> [名字…]  → art/people/_v/<输出名>.jpg
import os, sys
from PIL import Image, ImageDraw
A = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')).replace('\\', '/') + '/art/people/'; L = sys.argv[2:] or sorted(f[:-4] for f in os.listdir(A + '_j') if f.endswith('.jpg')); W, H, C = (500, 335, 4) if len(sys.argv) > 2 else (330, 221, 6)
o = Image.new('RGB', (W * C, H * ((len(L) + C - 1) // C)), 'white')
for k, i in enumerate(L): m = Image.open(A + '_j/' + i + '.jpg'); m.thumbnail((W, H)); o.paste(m, (k % C * W + (W - m.width) // 2, k // C * H)); ImageDraw.Draw(o).text((k % C * W + 4, k // C * H + 4), i, fill='red')
o.save(A + '_v/' + sys.argv[1] + '.jpg', quality=88); print(o.size)
