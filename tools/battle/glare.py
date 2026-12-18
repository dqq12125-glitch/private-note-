# 回声岛 · 算 tools/battle/glare.js 截下来的每一帧：整个画面有几成是快白了的（亮度 > 0.9）、挨打的那只身上有几成被光糊住
# 用法：python tools/battle/glare.py <tag> [--sheet 目录]   （<tag> 就是 glare.js 的 --tag；--sheet 给每一段拼一张小图，框出挨打的那只）
# 亮度：sRGB 0–1 的 Rec.709 加权（0.2126 R + 0.7152 G + 0.0722 B，没去伽马，比按线性算更严）。
# 「身子」= 挨打的那只的框往里收：左右各收两成、上面收一成半、下面收一成（框是按模型的包围盒投影的，边上多半是背景）。
# 闪：整个画面的平均亮度（线性）一帧接一帧，来回变 0.1 以上算一次（一亮一暗）；数一秒里最多几次。
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
args = sys.argv[1:]
tag = args[0] if args else 'now'
sheet = args[args.index('--sheet') + 1] if '--sheet' in args else None
base = os.path.join(ROOT, 'tests', 'screenshots', 'battle', 'glare', tag)

def luma(a):
    a = a.astype(np.float32) / 255.0
    return a[..., 0] * .2126 + a[..., 1] * .7152 + a[..., 2] * .0722

def lin(a):
    a = a.astype(np.float32) / 255.0
    a = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
    return a[..., 0] * .2126 + a[..., 1] * .7152 + a[..., 2] * .0722

def core(box, w, h):
    if not box or box.get('behind'):
        return None
    x0, x1, y0, y1 = box['x0'], box['x1'], box['y0'], box['y1']
    bw, bh = x1 - x0, y1 - y0
    cx0, cx1, cy0, cy1 = x0 + bw * .2, x1 - bw * .2, y0 + bh * .15, y1 - bh * .1
    cx0, cx1, cy0, cy1 = max(0, int(cx0)), min(w, int(cx1)), max(0, int(cy0)), min(h, int(cy1))
    if cx1 - cx0 < 4 or cy1 - cy0 < 4:
        return None
    return cx0, cy0, cx1, cy1

def flashes(means, fps):
    # 来回变 0.1 以上：找出一串转折点，相邻两个转折点差 ≥ 0.1 记一次变化，两次（一亮一暗）算一闪；一秒里最多几闪
    ext, last, d = [], means[0], 0
    for i in range(1, len(means)):
        s = np.sign(means[i] - means[i - 1])
        if s and d and s != d:
            ext.append((i - 1, means[i - 1]))
        if s:
            d = s
    ext = [(0, means[0])] + ext + [(len(means) - 1, means[-1])]
    ch = [ext[k][0] for k in range(1, len(ext)) if abs(ext[k][1] - ext[k - 1][1]) >= .1]
    best = 0
    for i, a in enumerate(ch):
        best = max(best, sum(1 for b in ch[i:] if b - a < fps) // 2)
    return best

def run(d):
    meta = json.load(open(os.path.join(d, 'frames.json'), encoding='utf-8'))
    out, means = [], []
    for fr in meta['frames']:
        im = np.asarray(Image.open(os.path.join(d, fr['f'])).convert('RGB'))
        h, w = im.shape[:2]
        Y = luma(im)
        means.append(float(lin(im).mean()))
        c = core(fr.get('box'), w, h)
        r = {'t': fr['t'], 'scr': float((Y > .9).mean()), 'box': fr.get('box')}
        if c:
            Yc = Y[c[1]:c[3], c[0]:c[2]]
            r['body'] = float((Yc > .9).mean())
            r['body8'] = float((Yc > .8).mean())
            r['bstd'] = float(Yc.std())
            r['bmean'] = float(Yc.mean())
        out.append(r)
    step = (meta['frames'][1]['i'] - meta['frames'][0]['i']) if len(meta['frames']) > 1 else 1
    return meta, out, flashes(means, 60 / step) if len(means) > 2 else 0

def draw_sheet(d, meta, res, path, every=3, cols=13, cw=150):
    fr = meta['frames'][::every]
    rs = res[::every]
    if not fr:
        return
    w0, h0 = Image.open(os.path.join(d, fr[0]['f'])).size
    ch = round(cw * h0 / w0)
    rows = (len(fr) + cols - 1) // cols
    S = Image.new('RGB', (cols * (cw + 3), rows * (ch + 3)), (17, 17, 17))
    g = ImageDraw.Draw(S)
    for k, (f, r) in enumerate(zip(fr, rs)):
        im = Image.open(os.path.join(d, f['f'])).convert('RGB')
        c = core(f.get('box'), w0, h0)
        if c:
            ImageDraw.Draw(im).rectangle(c, outline=(255, 0, 255), width=2)
        im = im.resize((cw, ch), Image.LANCZOS)
        x, y = (k % cols) * (cw + 3), (k // cols) * (ch + 3)
        S.paste(im, (x, y))
        g.text((x + 3, y + 2), '%dms %.0f%%' % (f['t'], r['scr'] * 100), fill=(255, 255, 0))
    S.save(path, quality=86)

if __name__ == '__main__':
    rows = []
    for name in sorted(os.listdir(base)):
        d = os.path.join(base, name)
        if not os.path.isfile(os.path.join(d, 'frames.json')):
            continue
        meta, res, fl = run(d)
        scr = [r['scr'] for r in res]
        body = [r['body'] for r in res if 'body' in r]
        body8 = [r['body8'] for r in res if 'body8' in r]
        nb = sum(1 for r in res if 'body' not in r)
        # 前 0.6 秒最亮的那一段
        early = [r['scr'] for r in res if r['t'] <= 600]
        bad = sum(1 for b in body if b > .2)
        row = {'run': name, 'n': len(res), 'scrMax': max(scr), 'scrMean': float(np.mean(scr)), 'scr600': float(np.mean(early)) if early else 0,
               'over5': sum(1 for x in scr if x > .05), 'bodyMax': max(body) if body else None, 'body8Max': max(body8) if body8 else None,
               'bodyOver20': bad, 'noBox': nb, 'flash1s': fl}
        rows.append(row)
        if sheet:
            os.makedirs(sheet, exist_ok=True)
            draw_sheet(d, meta, res, os.path.join(sheet, name + '.jpg'))
        json.dump(res, open(os.path.join(d, 'stats.json'), 'w'), indent=0)
    json.dump(rows, open(os.path.join(base, 'summary.json'), 'w'), indent=1)
    f = lambda v: '-' if v is None else '%.1f' % (v * 100)
    print('%-28s %4s %7s %7s %7s %5s %7s %7s %5s %4s %4s' % ('段', '帧', '屏最大%', '屏平均%', '前0.6s%', '>5%帧', '身最大%', '身>.8%', '身>20', '无框', '闪/s'))
    for r in rows:
        print('%-28s %4d %7s %7s %7s %5d %7s %7s %5d %4d %4d' % (r['run'], r['n'], f(r['scrMax']), f(r['scrMean']), f(r['scr600']), r['over5'], f(r['bodyMax']), f(r['body8Max']), r['bodyOver20'], r['noBox'], r['flash1s']))
