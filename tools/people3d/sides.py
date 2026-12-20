# 侧面和背面也要有原画：把做好正面的模型从侧面、背面各渲一张，和正面原画排成一张，交给 Gemini 网页版「照着轮廓重画」，画好再切开给 rig.py 投上去
# python tools/people3d/sides.py make <组号> <名字> …     → art/people/side/in/T<组号>.jpg（上传这张）
# python tools/people3d/sides.py split <组号>              → art/people/cut/<名字>_s.png（右侧面，脸朝画面右边）、<名字>_b.png（背面）；画好的图放在 art/people/side/out/T<组号>.png
# 名单记在 art/people/side/in/T<组号>.json
import os, sys, json, subprocess
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')).replace('\\', '/'); A = os.environ.get('ECHO_ART', R + '/art/people').rstrip('/') + '/'; B = 'D:/Claude/tools/blender-5.2.1-windows-x64/blender.exe'
for d in ('side/in', 'side/out', 'side/cell'): os.makedirs(A + d, exist_ok=True)
W, H, U, FR = 2752, 1536, 1000, .6   # FR：正面原画只给它看衣服怎么画的，缩小一点，省下地方给侧面和背面
def crop(im): a = np.asarray(im)[..., 3] > 128; ys, xs = np.where(a); return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
def make(k, ids):
    figs = []
    for i in ids:
        subprocess.run([B, '-b', '--factory-startup', '--python', R + '/tools/people3d/turn.py', '--', A + 'rig/' + i + '.glb', A + 'side/cell/' + i + '.png', '270', '180', '--flat', '--cells'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        f = crop(Image.open(A + 'cut/' + i + '.png')); f = f.resize((round(f.width * U * FR / f.height), round(U * FR)), Image.LANCZOS); figs += [(i, 'f', f), (i, 's', crop(Image.open(A + 'side/cell/' + i + '_270.png'))), (i, 'b', crop(Image.open(A + 'side/cell/' + i + '_180.png')))]
    # 三个人一排；超过三个人排两排（网页版每隔几小时只给十几张图，一张多放几个人）
    per = 9; rows = [figs[j:j + per] for j in range(0, len(figs), per)]; gap = 40; o = Image.new('RGB', (W, H), (255, 255, 255)); L = []; hh = H / len(rows); s = min([(W - 60 - gap * (len(r) - 1)) / sum(f.width for _, _, f in r) for r in rows] + [(hh - 44) / U])
    for n, r in enumerate(rows):
        g = min((W - 60 - sum(f.width for _, _, f in r) * s) / max(len(r) - 1, 1), 160); x = (W - sum(f.width for _, _, f in r) * s - g * (len(r) - 1)) / 2; base = round(hh * n + (hh + U * s) / 2)
        for i, v, f in r: f = f.resize((round(f.width * s), round(f.height * s)), Image.LANCZOS); y = base - f.height; o.paste(f, (round(x), y), f); L.append([i, v, round(x), y, f.width, f.height]); x += f.width + g
    o.save(A + 'side/in/T%02d.jpg' % k, quality=94); json.dump(L, open(A + 'side/in/T%02d.json' % k, 'w')); print('T%02d' % k, ids, '人高', round(U * s), '像素')
def split(k):
    L = json.load(open(A + 'side/in/T%02d.json' % k)); im = np.asarray(Image.open(A + 'side/out/T%02d.png' % k).convert('RGB')).astype(np.float32); sc = im.shape[1] / W; lo, hi = im.min(2), im.max(2); cand = (lo > 236) & (hi - lo < 14); lab, n = ndi.label(cand); edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])); bg = np.isin(lab, edge[edge > 0]); sz = ndi.sum(cand, lab, range(n + 1))
    for i in range(1, n + 1):
        if sz[i] > 500 and ndi.mean(lo, lab, i) > 252.5 and ndi.standard_deviation(lo, lab, i) < 1.6: bg |= lab == i
    fg = ~bg; Z, m = ndi.label(ndi.binary_dilation(fg, iterations=2)); ar = ndi.sum(fg, Z, range(m + 1)); cen = ndi.center_of_mass(fg, Z, range(1, m + 1)); bad = 0; sy = im.shape[0] / H; used = set()
    for i, v, bx, by, bw, bh in L:
        # 哪几块是这个人的：重心落在原来那个框里（放宽一点）
        keep = [c + 1 for c, (cy, cx) in enumerate(cen) if ar[c + 1] > 60 and c + 1 not in used and (bx - 14) * sc < cx < (bx + bw + 14) * sc and (by - 20) * sy < cy < (by + bh + 20) * sy]; used |= set(keep); A0 = sum(ar[c] for c in keep)
        if not keep: print('  !! T%02d' % k, i, v, '没找到'); bad = 1; continue
        if v == 'f' or (v == 'b' and i in ('boy', 'girl')): continue
        f = fg & np.isin(Z, keep); a = np.clip(ndi.gaussian_filter(f.astype(np.float32), .8) * 1.3 - .15, 0, 1); rgb = im.copy(); e = (a > .02) & (a < .98); rgb[e] = np.clip((im[e] - 255 * (1 - a[e, None])) / a[e, None], 0, 255); ys, xs = np.where(a > .05); cr = Image.fromarray(np.dstack([rgb, a * 255]).astype(np.uint8)[ys.min():ys.max() + 1, xs.min():xs.max() + 1], 'RGBA'); S = int(max(cr.height / .92, cr.width / .96)); can = Image.new('RGBA', (S, S), (0, 0, 0, 0)); can.alpha_composite(cr, ((S - cr.width) // 2, S - int(S * .04) - cr.height)); can.resize((1024, 1024), Image.LANCZOS).save(A + 'cut/' + i + '_' + v + '.png'); r0, r1 = cr.width / cr.height, bw / bh; print('T%02d' % k, i, v, cr.size, '' if abs(r0 / r1 - 1) < .06 else '  !! 胖瘦变了 %.2f → %.2f' % (r1, r0))
    return bad
if sys.argv[1] == 'make': make(int(sys.argv[2]), sys.argv[3:])
else: sys.exit(max([split(int(x)) or 0 for x in sys.argv[2:]]))
