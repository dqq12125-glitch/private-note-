# 设定图（一张一排人）→ 一人一张透明图 art/people/cut/<名字>.png（1024 见方，脚底对齐，人占画面高的 92%）
# 用法：python tools/people3d/split.py [组号 …]；名单在 cast.json 的 sheets；人数对不上会说
import os, sys, json
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); A = os.environ.get('ECHO_ART', R + '/art/people')
C = json.load(open(R + '/tools/people3d/cast.json', encoding='utf-8'))['sheets']
os.makedirs(A + '/cut', exist_ok=True)
for k in ([int(a) for a in sys.argv[1:]] or range(len(C))):
    p = A + '/sheets/S%02d.png' % k
    if not os.path.exists(p): continue
    ids = [c.split(':')[0] for c in C[k]]
    im = np.asarray(Image.open(p).convert('RGB')).astype(np.float32)
    lo, hi = im.min(2), im.max(2)
    cand = (lo > 236) & (hi - lo < 14)
    lab, n = ndi.label(cand); edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    bg = np.isin(lab, edge[edge > 0])
    # 胳膊和身子、两腿中间圈住的白：大块、很白的也算背景
    sz = ndi.sum(cand, lab, range(n + 1)); wh = ndi.minimum(lo, lab, range(n + 1))
    small = []
    for i in range(1, n + 1):
        if sz[i] > 900 and ndi.mean(lo, lab, i) > 252.5 and ndi.standard_deviation(lo, lab, i) < 1.6: bg |= lab == i
        elif 90 < sz[i] < 900 and ndi.mean(lo, lab, i) > 245 and ndi.mean(hi - lo, lab, i) < 7.5: cy, cx = ndi.center_of_mass(lab == i); small.append((int(sz[i]), int(cx), int(cy), round(float(ndi.mean(lo, lab, i)), 1), i))
    # 头发和脖子中间那种小块的白：只在头那一截找（衣服上的白不动）
    ty = np.where(~bg)[0]; y0, y1 = ty.min(), ty.max()
    for q in small:
        if k == 11 and q[1] < 900: continue   # 学生白衬衫的领口，不是背景
        if y0 + (y1 - y0) * .14 < q[2] < y0 + (y1 - y0) * .30: bg |= ndi.binary_dilation(lab == q[4]); print('   小块', k, q[:4])
    fg = ~bg; L, m = ndi.label(ndi.binary_dilation(fg, iterations=3)); s = ndi.sum(fg, L, range(1, m + 1))
    keep = sorted([i + 1 for i, v in enumerate(s) if v > s.max() * .25], key=lambda c: ndi.center_of_mass(L == c)[1])
    if len(keep) != len(ids): print('S%02d 人数不对' % k, len(keep), '要', len(ids)); continue
    for id_, c in zip(ids, keep):
        f = fg & (L == c)
        a = np.clip(ndi.gaussian_filter(f.astype(np.float32), .8) * 1.3 - .15, 0, 1)
        rgb = im.copy(); e = (a > .02) & (a < .98); rgb[e] = np.clip((im[e] - 255 * (1 - a[e, None])) / a[e, None], 0, 255)
        ys, xs = np.where(a > .05); cr = Image.fromarray(np.dstack([rgb, a * 255]).astype(np.uint8)[ys.min():ys.max() + 1, xs.min():xs.max() + 1], 'RGBA')
        S = int(max(cr.height / .92, cr.width / .96)); can = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        can.alpha_composite(cr, ((S - cr.width) // 2, S - int(S * .04) - cr.height)); can.resize((1024, 1024), Image.LANCZOS).save(A + '/cut/' + id_ + '.png')
        print('S%02d' % k, id_, cr.size)
