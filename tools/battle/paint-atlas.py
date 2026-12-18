# -*- coding: utf-8 -*-
# 手绘特效图集：把黑底的手绘图（Antigravity CLI / Gemini 只凭文字生成的，提示词和母版的 SHA-256 在 tools/battle/paint-prompts.txt；母版在 art/fx/raw，不进仓库）抠成透明底，拼成 assets/fx/paint.webp + paint.json。
# 用法：python tools/battle/paint-atlas.py <母版文件夹> <输出文件夹> [--sheet 预览图]
# 每张母版 4 × 2 格。发光的东西：透明度 = 最亮的那个通道；石头、藤这种实心的（SOLID）：轮廓里面一律不透明，不然石头会变成玻璃。
import io, json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

SHEETS = {
    'fire':   ['flame', 'fireball', 'explosion', 'embers', 'smokecol', 'dustlow', 'smokering', 'flare'],
    'water':  ['wave', 'waterorb', 'splash', 'spray', 'waterspout', 'icecrystal', 'snowburst', 'iceshards'],
    'storm':  ['bolt', 'elecorb', 'elecburst', 'arcs', 'tornado', 'windblade', 'gust', 'slash'],
    'earth':  ['leafswirl', 'vine', 'petals', 'seedorb', 'rockspikes', 'boulder', 'rockburst', 'steelburst'],
    'astral': ['darkorb', 'darkflame', 'darkburst', 'wisps', 'holyburst', 'sparkswirl', 'shield', 'poison'],
    'hits':   ['hitstar', 'hitburst', 'claws', 'cross', 'ringlow', 'crater', 'pillar', 'speedlines'],
}
# 实心的：亮度过了这个数就算不透明（外面那圈光比它暗，照样是半透明）；第二个数 1 = 轮廓里面的黑也填实（石头的暗面），0 = 空的地方就是空的
SOLID = {
    'smokecol': (.3, 1), 'dustlow': (.3, 0), 'smokering': (.3, 0),
    'flame': (.5, 0), 'fireball': (.5, 0), 'explosion': (.3, 1), 'embers': (.6, 0),
    'wave': (.16, 1), 'waterorb': (.42, 0), 'splash': (.2, 1), 'spray': (.4, 0), 'waterspout': (.42, 0), 'icecrystal': (.42, 1), 'iceshards': (.5, 0), 'snowburst': (.6, 0),
    'tornado': (.34, 0), 'windblade': (.45, 0), 'gust': (.4, 0), 'slash': (.6, 0),
    'leafswirl': (.42, 0), 'vine': (.14, 1), 'petals': (.62, 0), 'seedorb': (.45, 0), 'rockspikes': (.2, 1), 'boulder': (.2, 1), 'rockburst': (.2, 1),
    'darkflame': (.36, 0), 'wisps': (.45, 0), 'poison': (.25, 0),
    'hitburst': (.5, 1), 'claws': (.55, 0), 'cross': (.55, 0), 'crater': (.13, 1),
}
CELL, COLS = 256, 8

def cut(im, name):
    a = np.asarray(im, np.float32) / 255
    v = a.max(2)
    al = np.clip((v - .02) / .98, 0, 1)
    if name in SOLID:
        th, fill = SOLID[name]
        m = ndi.gaussian_filter(v, .6) > th
        if fill:
            m = ndi.binary_fill_holes(ndi.binary_closing(np.pad(m, 4), iterations=2))[4:-4, 4:-4]
        lb, n = ndi.label(m)
        if n:  # 太小的碎点照发光的算
            sz = ndi.sum(m, lb, range(1, n + 1)); m = np.isin(lb, 1 + np.where(sz > 10)[0])
        al = np.maximum(al, np.clip(ndi.gaussian_filter(m.astype(np.float32), .8) * 1.5 - .25, 0, 1))
    # 还原成没乘过透明度的颜色；透明的地方用旁边的颜色填，缩小的时候边上才不发黑
    rgb = np.where(al[..., None] > .004, a / np.maximum(al[..., None], .004), 0).clip(0, 1)
    idx = ndi.distance_transform_edt(al < .02, return_distances=False, return_indices=True)
    rgb = rgb[idx[0], idx[1]]
    return np.dstack([rgb, al])

def main():
    src, out = sys.argv[1], sys.argv[2]
    names = [n for s in SHEETS.values() for n in s]
    rows = -(-len(names) // COLS)
    atlas = np.zeros((rows * CELL, COLS * CELL, 4), np.float32)
    meta = {}
    k = 0
    for sheet, ns in SHEETS.items():
        im = Image.open(os.path.join(src, sheet + '.jpg')).convert('RGB')
        w, h = im.width / 4, im.height / 2
        for i, n in enumerate(ns):
            c, r = i % 4, i // 4
            box = (round(c * w), round(r * h), round((c + 1) * w), round((r + 1) * h))
            p = cut(im.crop(box), n)
            if n == 'pillar':  # 光柱的上头是齐的，淡出去
                ys = np.where(p[..., 3].max(1) > .3)[0]; t = ys[0]
                p[..., 3] *= np.clip((np.arange(p.shape[0]) - t) / 46, 0, 1)[:, None]
            big = p[..., 3] > .05
            ys, xs = np.where(big)
            x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
            q = p[y0:y1, x0:x1]
            s = (CELL - 12) / max(q.shape[:2])
            nw, nh = max(1, round(q.shape[1] * s)), max(1, round(q.shape[0] * s))
            pm = q.copy(); pm[..., :3] *= pm[..., 3:]
            chans = [np.asarray(Image.fromarray(pm[..., j]).resize((nw, nh), Image.LANCZOS)) for j in range(4)]
            z = np.dstack(chans).clip(0, 1)
            z[..., :3] = np.where(z[..., 3:] > .004, z[..., :3] / np.maximum(z[..., 3:], .004), 0).clip(0, 1)
            cx, cy = (k % COLS) * CELL, (k // COLS) * CELL
            ox, oy = cx + (CELL - nw) // 2, cy + (CELL - nh) // 2
            atlas[oy:oy + nh, ox:ox + nw] = z
            # 格子里真正有东西的那一块（0–1，左上角起），和脚贴着哪（立在地上的用 foot 对齐）
            meta[n] = {'i': k, 'box': [round((ox - cx) / CELL, 3), round((oy - cy) / CELL, 3), round(nw / CELL, 3), round(nh / CELL, 3)], 'solid': n in SOLID}
            k += 1
    idx = ndi.distance_transform_edt(atlas[..., 3] < .02, return_distances=False, return_indices=True)
    atlas[..., :3] = atlas[..., :3][idx[0], idx[1]]
    os.makedirs(out, exist_ok=True)
    im = Image.fromarray((atlas * 255 + .5).astype(np.uint8), 'RGBA')
    f = os.path.join(out, 'paint.webp'); im.save(f, 'WEBP', quality=84, alpha_quality=90, method=6)
    with io.open(os.path.join(out, 'paint.json'), 'w', encoding='utf-8', newline='\n') as g:
        g.write(json.dumps({'cell': CELL, 'cols': COLS, 'rows': rows, 'names': meta}, separators=(',', ':')) + '\n')
    print(im.size, os.path.getsize(f) // 1024, 'KB', k)
    if '--sheet' in sys.argv:
        # 左半黑底、右半亮草地色：亮底上也要看得清
        for nm, bg in (('dark', (22, 26, 44)), ('light', (176, 205, 120))):
            b = Image.new('RGBA', im.size, bg + (255,)); b.alpha_composite(Image.open(f).convert('RGBA'))
            b.convert('RGB').save(sys.argv[sys.argv.index('--sheet') + 1] + '-' + nm + '.jpg', quality=88)

main()
