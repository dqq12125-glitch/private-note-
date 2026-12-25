# 第 46 批自用的小工具（下划线开头，all.js 不当怪兽）：照身子抄权重、胡须、游泳动作、压小某根骨头的摆幅
import math
import numpy as np
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from kit.anim import _ClipWriter


def follow(part, body, bones=None):
    """贴在身上的东西（围巾、结、带子）每个点抄身子上最近那一点的权重，身子弯它跟着弯，不陷不飘"""
    V = np.asarray(part.v, float)
    B = np.asarray(body.v, float)
    idx = np.array([int(((B - v) ** 2).sum(1).argmin()) for v in V])
    old = body.w if body.w else {body.bone: np.ones(len(B), np.float32)}
    w = {k: np.asarray(a, np.float32)[idx] for k, a in old.items()}
    part.w = {k: a for k, a in w.items() if a.max() > .002}
    part.bone = None
    return part


def follow_tri(part, body, bones=None):
    """和 follow 一样，但按落在哪个三角形里、三个角各占多少来混权重：贴得很薄的嘴在头和身子交界处也不会陷进皮里"""
    V, B = np.asarray(part.v, float), np.asarray(body.v, float)
    T = np.array([(q[0], q[i], q[i + 1]) for q in body.f for i in range(1, len(q) - 1)], int)
    A, U, W = B[T[:, 0]], B[T[:, 1]] - B[T[:, 0]], B[T[:, 2]] - B[T[:, 0]]
    uu, uw, ww = (U * U).sum(1), (U * W).sum(1), (W * W).sum(1)
    den = np.maximum(uu * ww - uw * uw, 1e-14)
    idx, bar = np.zeros((len(V), 3), int), np.zeros((len(V), 3))
    for i, v in enumerate(V):
        p = v - A
        d1, d2 = (p * U).sum(1), (p * W).sum(1)
        s, t = np.clip((ww * d1 - uw * d2) / den, 0, 1), np.clip((uu * d2 - uw * d1) / den, 0, 1)
        k = np.maximum(s + t, 1.)
        s, t = s / k, t / k
        j = int((((A + U * s[:, None] + W * t[:, None]) - v) ** 2).sum(1).argmin())
        idx[i], bar[i] = T[j], (1 - s[j] - t[j], s[j], t[j])
    old = body.w if body.w else {body.bone: np.ones(len(B), np.float32)}
    w = {k: (np.asarray(a, np.float32)[idx] * bar).sum(1).astype(np.float32) for k, a in old.items()}
    part.w = {k: a for k, a in w.items() if a.max() > .002}
    part.bone = None
    return part


def round_ear(m, at, dir, face, r, fur, inner, fold, line, rim, tris=200):
    """圆耳朵：亮边一圈、浅色内耳、靠头这边一道深色内折（从外上角绕过顶弯到耳根，外缘压一条墨线）"""
    q = lambda pts: [(x * r, y * r) for x, y in pts]
    arc = [(.62, 1.22), (.36, 1.52), (-.06, 1.60), (-.44, 1.40), (-.60, 1.02), (-.52, .66), (-.30, .34)]
    e = Puff(q([(-.38, -.17), (-.86, .45), (-1, 1.02), (-.72, 1.68), (0, 1.98), (.72, 1.68), (1, 1.02), (.86, .45),
                (.38, -.17)]), at=at, dir=dir, face=face, thick=r * .55, rim=r * .14, cup=.55)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, r * 1.7), both=True)
    lay = [e.edge(rim, r * .10)]
    if inner:
        lay.append(e.fill(inner, q(arc + [(-.02, .26), (.40, .40), (.66, .80)]), sides='front'))
    lay += [e.fill(fold, q(arc + [(-.22, .64), (-.24, .98), (-.02, 1.26), (.30, 1.34)]), sides='front'),
            e.line(line, q(arc), r * .075, sides='front')]
    m.add(e.part('ear.L', Skin(fur, *lay), bone='ear.L', tris=tris), both=True)
    return e


def whisker(m, name, pts, r, col, bone='head'):
    """一对细胡须（写 +X 那根，另一根自动翻）"""
    rr = [r, r * .85, r * .25][:len(pts)]
    m.add(strip_decal(_wrap_part(name, *_tube_mesh(pts, rr, segs=4, samples=6), Skin(col), line=.1, bone=bone),
                      bins=6), both=True)


def on(c, p, d):
    """从 p 沿方向 d 找最外层表面上的点"""
    q, _ = c.surface(p, d)
    return tuple(float(v) for v in q)


def damp(cw, bone, keep):
    """这根骨头的转动只留 keep 成"""
    from mathutils import Quaternion
    for f, rec in cw._data.get(bone, {}).items():
        rec['q'] = tuple(Quaternion((1, 0, 0, 0)).slerp(Quaternion(rec['q']), keep))


def swim(m, span=30, lift=.10, tails=('tail1', 'tail2')):
    """四脚小兽的狗刨：身子放平、前后腿交替划、头仰着、尾巴左右摆（以静止姿势为中心）"""
    X, Z = (1, 0, 0), (0, 0, 1)

    def hook(cw):
        if cw.name != 'happy':
            return
        a = _ClipWriter(cw.info, 'swim', span, loop=True)
        for f in range(1, span + 2, 2):
            t = 2 * math.pi * (f - 1) / span

            def turn(b, ax, deg, loc=None, f=f):
                a.set(f, b, rot=[(ax, math.radians(deg))], loc=loc)
                a._exact_bones.add(b)
            turn('root', X, -5 + 2 * math.sin(t), loc=(0, 0, lift + .022 * math.sin(2 * t)))
            turn('head', X, -7 + 3 * math.sin(2 * t - .7))
            for leg, ph, base in (('fl', 0, -22), ('fr', math.pi, -22), ('bl', math.pi, 24), ('br', 0, 24)):
                turn('leg.' + leg, X, base + 30 * math.sin(t + ph))
            for i, b in enumerate(tails):
                turn(b, Z, (15 + 6 * i) * math.sin(t * 1 - 1.1 * i))
            for k, s in (('L', 1), ('R', -1)):
                if 'ear.' + k in m.bones:
                    turn('ear.' + k, X, 6 * math.sin(2 * t - 1.4))
        a.commit()
    return clip_tweak(m, hook)


def calm(m, table):
    """table = {动作名: {骨头: 留几成}}：某个动作里这根骨头转得太狠就压小"""
    def fn(cw):
        for b, keep in table.get(cw.name, {}).items():
            damp(cw, b, keep)
    return clip_tweak(m, fn)


def lift_tail(m, table, bone='tail1'):
    """table = {动作名: 度}：这些动作里身子一仰尾巴会扎进地里，尾根往上抬一下（两头回到原样）"""
    def fn(cw):
        deg = table.get(cw.name)
        if not deg:
            return
        for f in range(1, cw.span + 2):
            u = (f - 1) / cw.span
            add_turn(cw, bone, f, (1, 0, 0), deg * max(0., min(1., u * 8, (1 - u) * 3)))
    return clip_tweak(m, fn)
