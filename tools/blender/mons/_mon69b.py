# mon-69 重做时自己的小帮手（不当怪兽）：照原画的眼睛、圆三角鼻子、大一号带扇形边的翅膀、飞和滑翔、走路抬脚
import math
import numpy as np
from kit import *
from kit.anim import _ClipWriter
from mons.crowlet import aim, deg, mir, X, Y, Z
from mons._mon69 import weld, cone, _child


def art_eye(side=1, size=128, aa=4, rim='#2c1a13', pupil='#2a1a14', shine=None, sclera='#ffffff', shade='#d9d6d6',
            rx=.80, ry=.87, p=(.13, .10), pr=(.50, .69), hi=(-.03, .30, .17), hi2=None, line=.085, top=.13,
            cut=None, slope=.42, lash=0., iris=None, ip=(.66, .66, .20)):
    """原画的眼睛：白眼珠 + 又大又黑的竖瞳孔，瞳孔顶着上眼皮、往鼻子那边靠，白的只露外侧和下面；一点高光。
    p = 瞳孔往鼻子那边、往上偏多少；shine = 瞳孔下面一弯亮一点的颜色；iris = 瞳孔外面一圈眼仁（ip = 里面黑瞳孔占多宽、多高、往上偏多少）；
    cut / slope = 压低的上眼皮（内低外高）；lash = 外眼角的睫毛翘多长"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa)
    s = 1. if side >= 0 else -1.
    base = cv.sd_ellipse(0, 0, rx, ry)
    eye = base if cut is None else cv.sub(base, -cv.sd_halfplane(0., cut, -s * slope, 1.), k=.03)
    cv.fill(eye, sclera)
    cv.push_clip(eye)
    if shade: cv.fill(cv.sub(base, cv.sd_ellipse(0, -.20, rx * 1.02, ry), k=.02), shade)      # 上眼皮投下来的一道浅影
    ix, iy = -s * p[0], p[1]
    pu = cv.sd_ellipse(ix, iy, pr[0], pr[1])
    if iris:
        cv.fill(pu, iris[0])
        cv.push_clip(pu)
        cv.fill(cv.sd_ellipse(ix, iy - pr[1] * .62, pr[0] * .72, pr[1] * .40), iris[1], soft=.03)
        cv.fill(cv.sd_ellipse(ix, iy + pr[1] * ip[2], pr[0] * ip[0], pr[1] * ip[1]), pupil, soft=.02)
        cv.pop_clip()
        cv.stroke(pu, pupil, width=.05)
    else:
        cv.fill(pu, pupil)
        if shine:
            cv.push_clip(pu)
            cv.fill(cv.sub(cv.sd_ellipse(ix, iy, pr[0] * .84, pr[1] * .86), cv.sd_ellipse(ix + s * pr[0] * .22, iy + pr[1] * .26, pr[0] * .92, pr[1] * .94), k=.03),
                    shine, soft=.02)
            cv.pop_clip()
    cv.fill(cv.sd_ellipse(ix + hi[0], iy + hi[1], hi[2] * .92, hi[2]), '#ffffff')
    if hi2: cv.fill(cv.sd_ellipse(ix + hi2[0], iy + hi2[1], hi2[2], hi2[2]), '#ffffff', alpha=.9)
    cv.pop_clip()
    cv.stroke(eye, rim, width=line)
    if cut is None:
        T = [(rx * math.cos(a), ry * math.sin(a)) for a in np.radians([18, 45, 72, 90, 108, 135, 162])]
        cv.stroke_curve(T, rim, w0=top, w1=top, taper=.35, samples=30)
        if lash:
            cv.stroke_curve([(s * rx * .72, ry * .70), (s * rx * .98, ry * .62), (s * (rx + lash), ry * .74)], rim, w0=top, w1=.03, taper=.2, samples=14)
    else:
        y = lambda x: cut + s * slope * x
        cv.stroke_curve([(-s * .84, y(-s * .84)), (0., y(0.)), (s * .84, y(s * .84))], rim, w0=top, w1=top, taper=.22, samples=16)
    return cv.render()


def spike(pts):
    """face_draw 的 fill 会把角磨圆：每条边补上贴着两头和正中的点，小牙的尖才是尖的"""
    P = [np.asarray(q, float) for q in pts]
    return [tuple(P[i] + (P[(i + 1) % len(P)] - P[i]) * t) for i in range(len(P)) for t in (.04, .35, .65, .96)]


def paint_eyes(m, **kw):
    """把 face() 做好的两只眼睛换成 art_eye 画的；眨眼、挨打的眼皮照旧"""
    return eyes_paint(m, art_eye, **kw)


def tri_nose(m, body, at, w, h, col, hi, thick=.026, sink=.35, up=(0, .10, 1), name='nose', bone='head'):
    """扁扁的圆三角鼻子：贴在嘴套前面，只鼓出来一点点（从侧面看不是一颗球）"""
    p, n = surface_at(body, at, (0, -1, .10))
    p = np.asarray(p, float) - np.array([0, -1., 0]) * thick * sink
    e = Puff([(-w * .50, h * .16), (-w * .36, h * .50), (0, h * .56), (w * .36, h * .50), (w * .50, h * .16), (w * .20, -h * .40), (0, -h * .50),
              (-w * .20, -h * .40)], at=tuple(p), dir=up, face=(0, -1, .05), thick=thick, rim=thick * .36)
    q = e.part(name, Skin(col, e.fill(hi, [(-w * .30, h * .26), (-w * .20, h * .40), (w * .06, h * .42), (w * .02, h * .26)], sides='front')),
               bone=bone, tris=100, voxel=.004)
    m.add(q)
    return q


def ringed(part, base, light, ink, at=(.30, .56, .80), w=.03, split=.5, flip=False):
    """角的色带自己画：一面亮一面暗（硬分开，像刻面），几道细环。part 是 cone 做的（贴图坐标：横着是长度，竖着是绕一圈对折）"""
    n, h = 160, 16
    rgb = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], float)
    img = np.zeros((h, n, 4)); img[..., 3] = 255
    y = (np.arange(h) + .5) / h
    hi = (y < split) if not flip else (y > split)
    img[..., :3] = np.where(hi[:, None, None], rgb(light), rgb(base))
    x = (np.arange(n) + .5) / n
    for a in at:
        k = np.clip((w / 2 - np.abs(x - a)) * n + .5, 0, 1)[None, :, None]
        img[..., :3] = img[..., :3] * (1 - k) + rgb(ink) * k
    part.img = np.clip(np.round(img), 0, 255).astype(np.uint8)
    return part


def sharp_face(m, body, test, dense=1.35):
    """脸的正面单独一块、贴图密一点：眼罩、嘴套的边才利落。test(三角形中心 (n,3)) -> 布尔。放在 build 的最后调用"""
    from kit.pexport import split_part
    a, b = split_part(body, lambda v, t: np.asarray(test(v[t].mean(1)), bool), body.name, body.name + '2')
    key = {tuple(q): i for i, q in enumerate(np.round(np.asarray(body.v, float), 7))}
    for q in (a, b):
        ix = [key[tuple(r)] for r in np.round(np.asarray(q.v, float), 7)]
        q.w = {k: np.asarray(w)[ix] for k, w in body.w.items()}
    a.dense = dense
    i = m.parts.index(body)
    m.parts[i:i + 1] = [b, a]


def wings2(m, body, at, memb, bonecol, parent='spine2', span=.29, tris=190):
    """站着整片收在身子里（原画没有翅膀），fly / glide 才放大张开。翅膀后缘是三道圆弧（蝙蝠翅），三根指骨"""
    k = span / .29
    out = [(-.030, -.02), (-.050, .06), (-.050, .15), (-.030, .235), (.004, .290, 1), (.022, .245), (.060, .222), (.098, .226, 1),
           (.086, .180), (.098, .138), (.128, .122, 1), (.104, .085), (.098, .040), (.104, .000, 1), (.040, -.015)]
    sc = lambda q: [(a[0] * k, a[1] * k) + tuple(a[2:]) for a in q]
    w = Puff(sc(out), at=at, dir=(0, 1, 0), face=(1, 0, 0), thick=.018, rim=.006)
    m.bone('wing.L', parent, w.at(0, 0), w.at(0, .125 * k), both=True)
    m.bone('wing.tipL', 'wing.L', w.at(0, .125 * k), w.at(0, .29 * k))
    m.bone('wing.tipR', 'wing.R', mirror(w.at(0, .125 * k)), mirror(w.at(0, .29 * k)))
    skin = Skin(memb, w.line(bonecol, sc([(-.024, -.01), (-.042, .10), (-.036, .20), (.002, .284)]), .0115 * k, taper=False),
                w.line(bonecol, sc([(-.040, .135), (.030, .190), (.092, .223)]), .0070 * k),
                w.line(bonecol, sc([(-.040, .125), (.040, .128), (.122, .121)]), .0070 * k))
    p = w.part('wing.L', skin, bone='wing.L', tris=tris, voxel=.004)
    _, y, _ = w.local(p.v)
    f = np.asarray(smoothstep(.09 * k, .165 * k, y), np.float32)
    p.w = {'wing.L': 1 - f, 'wing.tipL': f}
    p.loose = True              # 整片藏在肚子里是故意的，飞的时候从肩胛上伸出来
    add_lr(m, p)
    tex_dense(m, {'wing*': .8})


# 张开：翼展朝外、略往后；翅面往前仰 18 度，从正面看也是一片，不是一根棍
FLAT2 = aim((0, 1, 0), (1, 0, 0), (.965, .16, .06), (0, -.33, -.94))


def soften(cw, table):
    """某几根骨头的转动只留一部分：table = {动作: {骨头: 比例}}"""
    from mathutils import Quaternion
    for b, k in table.get(cw.name, {}).items():
        for rec in cw._data.get(b, {}).values():
            q = Quaternion().slerp(Quaternion(rec['q']), k)
            rec['q'] = (float(q.w), float(q.x), float(q.y), float(q.z))


def flyer2(m, scale=2.9, legs=(48, 60), up=(.02, 0, .05), head=8, rise=.22, keep=None, lift=None, table=None):
    """地上的动作里翅膀不动（收在身子里）；另加 fly（扇翅、收腿）和 glide（张着微微起伏）。
    lift = {动作: 身子整体抬多少}：抬脚最低那一下也不进地；table 见 soften"""
    def hook(cw):
        if cw.name not in ('fly', 'glide'):
            for b in [b for b in cw._data if b.startswith('wing')]:
                del cw._data[b]
        if cw.name in ('walk', 'run'):                # 看不出来的腿缩放通道拿掉，发布版贴图才留得住 512
            for b in [b for b in cw._data if b.startswith('leg.')]:
                for rec in cw._data[b].values():
                    rec['s'] = (1., 1., 1.)
        if table: soften(cw, table)
        if cw.name in ('cast', 'happy', 'hit', 'attack', 'idle'):         # 几乎看不出来的通道不写（每条约 200 字节），省下的给贴图
            cw._data.pop('spine2', None)
        if cw.name in ('cast', 'hit', 'run'):
            for b in ('ear.L', 'ear.R'): cw._data.pop(b, None)
        if cw.name != 'happy':
            return
        for name, n, flap in (('fly', 27, True), ('glide', 60, False)):
            a = _ClipWriter(cw.info, name, n, loop=True)
            for f in range(1, n + 2):
                t = 2 * math.pi * (f - 1) / n

                def turn(b, *rots, loc=None, scale=None):
                    a.set(f, b, rot=list(rots) or None, loc=loc, scale=scale)
                amp = 32 * math.sin(t) if flap else 2.0 * math.sin(t)
                turn('root', loc=(0, 0, rise + (.032 if flap else .012) * math.cos(t)))
                turn('head', deg(X, head - (2.5 * math.sin(t - .5) if flap else 0)))
                turn('tail1', deg(X, -5 + 7 * math.sin(t - 1.0)))
                turn('tail2', deg(X, 7 * math.sin(t - 1.9)))
                turn('tail3', deg(X, 7 * math.sin(t - 2.7)))
                for s, k in ((1, 'L'), (-1, 'R')):
                    r = FLAT2 if s > 0 else mir(FLAT2)
                    turn('wing.' + k, r, deg(Y, -s * (amp + 12)), loc=(s * up[0], up[1], up[2]), scale=(scale, scale, scale))
                    w2 = 22 * math.sin(t - .9) if flap else 3
                    turn('wing.tip' + k, _child(r, Y, -s * w2))
                    turn('leg.f' + k.lower(), deg(X, legs[0] + (5 * math.sin(t - .6) if flap else 0)), deg(Y, -s * 7))
                    turn('leg.b' + k.lower(), deg(X, legs[1] + (6 * math.sin(t - 1.0) if flap else 0)), deg(Y, -s * 5))
            a.commit()
    return clip_tweak(m, hook)


def band(name, cy, rx, ry, zc, sec, skin, n=26, wave=None):
    """领巾那一圈布带：截面 sec = [(往外, 往上), …]（从外面看逆时针闭合）直接扫一圈，轮廓干净，不靠减面。
    a = 0 在正前方、往 +x 转；zc(a) 是带子中线的高；wave(a) 让外沿有一点起伏"""
    V, F, k = [], [], len(sec)
    for i in range(n):
        a = 2 * math.pi * i / n
        g = wave(a) if wave else 0.
        for dr, dz in sec:
            e = dr + (g if dr > 0 else 0.)
            V.append(((rx + e) * math.sin(a), cy - (ry + e) * math.cos(a), zc(a) + dz))
    for i in range(n):
        for j in range(k):
            a, b = i * k + j, i * k + (j + 1) % k
            c, d = ((i + 1) % n) * k + j, ((i + 1) % n) * k + (j + 1) % k
            F += [[a, c, d], [a, d, b]]
    V = np.array(V, float)
    tri = V[np.array(F)]
    out = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    ctr = np.stack([tri.mean(1)[:, 0] * 0, tri.mean(1)[:, 1] * 0 + cy, tri.mean(1)[:, 2]], 1)
    big = np.argsort(-np.linalg.norm(tri.mean(1) - ctr, axis=1))[:n]
    if np.sum(out[big] * (tri.mean(1) - ctr)[big]) < 0:
        F = [q[::-1] for q in F]
    return Part(name, V, F, skin=skin)


def leaf(name, root, tip, face, prof, thick, skin, bone, bow=.0):
    """一片叶子形的布角：prof = [(沿长度 0..1, 左半宽, 右半宽), …]，两面鼓、两边薄；尖是尖的、轮廓是顺的。bow = 中段往前鼓多少"""
    root, tip, f = np.asarray(root, float), np.asarray(tip, float), np.asarray(face, float)
    d = unit(tip - root); f = unit(f - d * (f @ d)); s = np.cross(d, f)
    V, F = [], []
    for u, wl, wr in prof:
        p = root + (tip - root) * u + f * bow * math.sin(math.pi * u)
        h = thick * .5 * min(1., (wl + wr) * 22)
        V += [p - s * wl, p + f * h + s * (wr - wl) * .5, p + s * wr, p - f * h + s * (wr - wl) * .5]
    for i in range(len(prof) - 1):
        for j in range(4):
            a, b, c, e = i * 4 + j, i * 4 + (j + 1) % 4, (i + 1) * 4 + j, (i + 1) * 4 + (j + 1) % 4
            F += [[a, b, e], [a, e, c]]
    F += [[0, 2, 1], [0, 3, 2]]
    k = (len(prof) - 1) * 4
    F += [[k, k + 1, k + 2], [k, k + 2, k + 3]]
    V = np.array(V, float)
    c = V.mean(0); t = V[np.array(F)]
    if np.sum(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]) * (t.mean(1) - c)) < 0:
        F = [q[::-1] for q in F]
    return Part(name, V, F, skin=skin, bone=bone)


def tuck(part, depth):
    """贴片的一圈边收进皮里：贴片中间照样浮着不闪，从背后、侧面就看不到它的反面"""
    T = [list(q) for q in np.asarray(part.f).tolist()] if not isinstance(part.f, list) else part.f
    cnt = {}
    for q in T:
        for a, b in zip(q, list(q[1:]) + [q[0]]):
            k = (min(a, b), max(a, b)); cnt[k] = cnt.get(k, 0) + 1
    rim = sorted({i for k, c in cnt.items() if c == 1 for i in k})
    n = np.asarray(part.n, float) if part.n is not None else np.tile([0, -1., 0], (len(part.v), 1))
    v = np.asarray(part.v, float).copy()
    v[rim] -= n[rim] * depth
    part.v = v
    return part


def weld1(part, body, at, n=6):
    """整颗硬的零件（石刺）只用根部那一处皮的权重：尖不会去跟离它近的脑袋，仰头时不会拧烂"""
    B = np.asarray(body.v, float)
    near = np.argsort(((B - np.asarray(at, float)) ** 2).sum(1))[:n]
    w = {b: float(np.asarray(x)[near].mean()) for b, x in body.w.items()}
    s = sum(w.values()) or 1.
    part.w = {b: np.full(len(part.v), x / s, np.float32) for b, x in w.items() if x / s > .02}
    return part
