# mon-31 这一批几只共用的飞行姿势（下划线开头，all.js 不当怪兽）：身子绕重心放平，两节翅膀张开，腿跟着胯走
import math
import numpy as np
from kit import *
from mons._fly43 import X, Y, Z, R, Wing, Pose, clips, still, raise_, sweep, pitched, ss, mirx


def air(W, *, m, pitch, hover, centre, flap=True, amp=36, tip=26, base=8, back=4, scale=1., legs=30, head=.85,
        tail=0., tailwave=8, c1=(0, 1, 0), d1=(1, .03, 0), beats=1, extra=None, wing_loc=(0, 0, 0)):
    """返回 fn(P, u)。pitch 身子前倾几度，hover 整只离地多高，centre 身子绕哪一点转"""
    C = np.array(centre, float)
    B = np.array(m.bones['body'][1], float)
    legn = [n for n in m.bones if n.startswith('leg.')]

    def fn(P, u):
        t = 2 * math.pi * u
        w = beats * t
        th = pitch + (1.4 * math.sin(w - .5) if flap else .5 * math.sin(t))
        P('root', loc=(0, 0, hover + (-.028 * math.sin(w + .5) if flap else .014 * math.cos(t))))
        P('body', R(X, th), loc=pitched(B, C, th) - B)
        P('head', R(X, -pitch * head + (2.5 * math.sin(w - .9) if flap else 0)))
        for n in legn:
            hip = np.array(m.bones[n][1], float)
            P(n, R(X, pitch + legs + (6 * math.sin(w - .8) if flap else 2 * math.sin(t))), loc=pitched(hip, C, th) - hip)
        if 'tail1' in m.bones and tail is not None:
            P('tail1', R(X, tail + (tailwave if flap else tailwave * .35) * math.sin(w - 1)))
        up = base + amp * math.sin(w) if flap else base + 3 + 2 * math.sin(t)
        bend = tip * math.sin(w - 1.0) if flap else 6 + 2 * math.sin(t - .9)
        for s, k in ((1, 'L'), (-1, 'R')):
            P('wing.' + k, W.aim(s, d1, c1), sweep(s, back + (5 * math.cos(w) if flap else 0)), raise_(s, up), R(X, -th),
              scale=scale, loc=(s * wing_loc[0], wing_loc[1], wing_loc[2]))
            P('wing.tip' + k, W.bend(s, bend))
        if extra:
            extra(P, t, th, up)
    return fn


# ---------- 薄片直接搭面：边是照剪影一点一点取的，不经过体素和减面，凑近看也是圆顺的 ----------
def _rdp(P, tol):
    """折线抽稀，两头一定留"""
    keep = np.zeros(len(P), bool); keep[[0, -1]] = True
    st = [(0, len(P) - 1)]
    while st:
        a, b = st.pop()
        if b - a < 2:
            continue
        d = P[b] - P[a]; L = max(float(np.hypot(*d)), 1e-9)
        q = P[a + 1:b] - P[a]
        h = np.abs(q[:, 0] * d[1] - q[:, 1] * d[0]) / L if L > 1e-6 else np.hypot(q[:, 0], q[:, 1])
        i = int(h.argmax())
        if h[i] > tol:
            keep[a + 1 + i] = True
            st += [(a, a + 1 + i), (a + 1 + i, b)]
    return np.where(keep)[0]


def _ring_pts(poly, tol, gap):
    """剪影折线 → 边上的点：尖角一定留，弯的地方密、直的地方稀，两点最远 gap"""
    n = len(poly)
    d = np.roll(poly, -1, 0) - poly
    a = np.arctan2(d[:, 1], d[:, 0])
    turn = np.abs((a - np.roll(a, 1) + np.pi) % (2 * np.pi) - np.pi)
    corner = [i for i in range(n) if turn[i] > math.radians(32)]
    if len(corner) < 2:
        i0 = corner[0] if corner else int(poly[:, 1].argmin())
        corner = sorted({i0, (i0 + n // 3) % n, (i0 + 2 * n // 3) % n})
    out = []
    for k, i in enumerate(corner):
        j = corner[(k + 1) % len(corner)]
        seg = poly[[(i + q) % n for q in range(((j - i) % n or n) + 1)]]
        idx = _rdp(seg, tol)
        for u, v in zip(idx[:-1], idx[1:]):
            L = float(np.hypot(*(seg[v] - seg[u])))
            m = max(1, int(math.ceil(L / gap)))
            arc = np.r_[0, np.cumsum(np.hypot(*np.diff(seg[u:v + 1], axis=0).T))]
            for t in range(m):
                s = arc[-1] * t / m
                out.append([np.interp(s, arc, seg[u:v + 1, 0]), np.interp(s, arc, seg[u:v + 1, 1])])
    return np.array(out)


def plate(p, name, skin, bone, tol=.0013, gap=.06, grid=.085, inset=None, every=1, same=True, ball=False):
    """Puff 剪影 → 圆边薄片。p 照旧用来定位、上色（p.line / p.fill / p.edge）。
    inset 边上那一圈斜面多宽；every 斜面里圈隔几个点取一个；same=True 正反两面共用同一块贴图（花纹一样的时候省一半）；
    ball=True 边上多一圈，截面是圆的（云团这种厚的）"""
    from mathutils.geometry import delaunay_2d_cdt
    from mathutils import Vector
    from kit.paint import _sd_poly2d
    poly = np.asarray(p.poly, float)
    sd = lambda Q: np.asarray(_sd_poly2d(np.asarray(Q[:, 0], np.float32), np.asarray(Q[:, 1], np.float32), p.poly), float)
    B = _ring_pts(poly, tol, gap)
    if np.sum(B[:, 0] * np.roll(B[:, 1], -1) - np.roll(B[:, 0], -1) * B[:, 1]) < 0:
        B = B[::-1]
    n = len(B)
    e1 = B - np.roll(B, 1, 0); e2 = np.roll(B, -1, 0) - B
    nn = lambda e: np.stack([e[:, 1], -e[:, 0]], 1) / np.maximum(np.hypot(e[:, 0], e[:, 1])[:, None], 1e-9)
    N1, N2 = nn(e1), nn(e2)
    Nb = N1 + N2; Nb /= np.maximum(np.hypot(Nb[:, 0], Nb[:, 1])[:, None], 1e-9)
    miter = 1 / np.maximum(np.sum(Nb * N1, 1), .42)
    dl = float(inset or max(p.rim * 1.1, .009))
    pts = []
    sharp = np.sum(N1 * N2, 1) < .75
    if ball:
        dl = .62 * p.puff_w
        for i in range(n):
            q = B[i] - Nb[i] * .22 * p.puff_w * min(miter[i], 1.3)
            if sd(q[None])[0] < -.12 * p.puff_w and all(np.hypot(*(q - r)) > .2 * p.puff_w for r in pts):
                pts.append(q)
    first = len(pts)
    for i in range(n):
        if i % every and not sharp[i]:
            continue
        q = B[i] - Nb[i] * dl * miter[i]
        if sd(q[None])[0] < -dl * .7 and all(np.hypot(*(q - r)) > dl * .9 for r in pts[first:]):
            pts.append(q)
    lo, hi = poly.min(0), poly.max(0)
    row = 0
    y = lo[1] + grid * .5
    while y < hi[1]:
        x = lo[0] + grid * (.5 if row % 2 else 0.)
        while x < hi[0]:
            q = np.array([x, y])
            if sd(q[None])[0] < -(dl + .33 * grid) and all(np.hypot(*(q - r)) > .5 * grid for r in pts):
                pts.append(q)
            x += grid
        y += grid * .866; row += 1
    Q = np.vstack([B] + [np.array(pts).reshape(-1, 2)])
    vs, _, fs, orig, _, _ = delaunay_2d_cdt([Vector(q) for q in Q], [], [list(range(n))], 1, 1e-7)
    Q2 = np.array([tuple(v) for v in vs]); on = np.array([bool(o) and min(o) < n for o in orig])
    # 两头都在边上的横线：正反两面在这条线上会贴到一起，侧着看翼尖就掐成一颗珠子。每条横线中间补一个鼓起来的点
    ring = {}
    for i, o in enumerate(orig):
        for k in o:
            if k < n:
                ring[k] = i
    rim_edges = {frozenset((ring[k], ring[(k + 1) % n])) for k in range(n)}
    midp, more = {}, []
    for f in fs:
        for a, b in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0])):
            e_ = frozenset((a, b))
            if on[a] and on[b] and e_ not in rim_edges and e_ not in midp and np.hypot(*(Q2[a] - Q2[b])) > .004:
                midp[e_] = len(Q2) + len(more); more.append((Q2[a] + Q2[b]) / 2)
    fs2 = []
    for f in fs:
        a, b, c = f
        ms = [midp.get(frozenset(e_)) for e_ in ((a, b), (b, c), (c, a))]
        k = sum(q is not None for q in ms)
        while k and k < 3 and (ms[0] is None or (k == 2 and ms[1] is None)):     # 转到第一条边有中点（两个中点时头两条边有）
            a, b, c = b, c, a; ms = ms[1:] + ms[:1]
        p0, p1, p2 = ms
        fs2 += {0: [(a, b, c)], 1: [(a, p0, c), (p0, b, c)], 2: [(p0, b, p1), (a, p0, p1), (a, p1, c)],
                3: [(a, p0, p2), (p0, b, p1), (p2, p1, c), (p0, p1, p2)]}[k]
    fs = fs2
    if more:
        Q2 = np.vstack([Q2, more]); on = np.r_[on, np.zeros(len(more), bool)]

    def height(q):
        t = np.clip(-sd(q) / p.puff_w, 0, 1)
        if ball:
            return p.half * np.sqrt(np.maximum(1 - (1 - t) ** 2, 0))
        r0 = np.minimum(p.rim * .8, np.maximum(-sd(q), .0015) * 1.1)            # 很窄的尖上薄一点，越往尖越薄
        return r0 + (p.half - p.rim * .8) * np.sqrt(np.maximum(1 - (1 - t) ** 2, 0))
    h = np.where(on, 0., height(Q2))
    e = 2e-3
    gx = (height(Q2 + (e, 0)) - height(Q2 - (e, 0))) / (2 * e); gy = (height(Q2 + (0, e)) - height(Q2 - (0, e))) / (2 * e)
    out2 = np.zeros((len(Q2), 2))
    for k in np.where(on)[0]:
        out2[k] = Nb[min(orig[k])]
    F0 = [list(f) for f in fs]
    f = F0[0]
    if np.cross(Q2[f[1]] - Q2[f[0]], Q2[f[2]] - Q2[f[0]]) < 0:
        F0 = [q[::-1] for q in F0]
    V, NN, FL, F = [], [], [], []
    m = len(Q2); wide = float(hi[0] - lo[0]) + .02
    for side in ((-1, 1) if same else (1, -1)):              # 正面最后画：共用贴图的时候以正面为准
        off = len(V)
        for k in range(m):
            x, y = Q2[k]; z = side * h[k]
            V.append(p.at(x, y, z))
            nl = np.array([out2[k, 0], out2[k, 1], 0.]) if on[k] else np.array([-gx[k], -gy[k], 1.]) * (1, 1, side)
            ex = np.array(p.at(x + e, y, z)) - p.at(x - e, y, z); ey = np.array(p.at(x, y + e, z)) - p.at(x, y - e, z)
            ez = np.array(p.at(x, y, z + e)) - p.at(x, y, z - e)
            NN.append(unit(np.linalg.solve(np.stack([ex, ey, ez]) / (2 * e), nl)))
            FL.append((x, y) if same or side > 0 else (x + 50, y))
        F += [[off + a for a in (q if side > 0 else q[::-1])] for q in F0]
    part = Part(name, np.array(V), F, skin, bone=bone, n=np.array(NN))
    x, y = np.array(V)[:, 0], None
    lx, ly, _ = p.local(part.v)
    part.uv = np.stack([np.clip(ly / max(p.len, 1e-6), 0, 1), .25 + .5 * (lx - lo[0]) / max(hi[0] - lo[0], 1e-6)], 1)
    part._flat = np.array(FL)
    return part


def own_uv(part):
    """零件自己先摊好贴图（给 pair 用：左右两块的贴图坐标一样，导出就只画一份）"""
    from kit.export import _smart_project_part, _triangulate
    V = np.asarray(part.v, float)
    T = _triangulate(V, part.f)
    uv = np.round(np.asarray(_smart_project_part(V, T), float), 5)
    key, new, F = {}, [], []
    for t in range(len(T)):
        q = []
        for c in range(3):
            k = (int(T[t, c]), uv[t, c, 0], uv[t, c, 1])
            if k not in key:
                key[k] = len(new); new.append(k)
            q.append(key[k])
        F.append(q)
    i = np.array([k[0] for k in new])
    r = Part(part.name, V[i], F, part.skin, bone=part.bone, w={b: np.asarray(a)[i] for b, a in part.w.items()} if part.w else None,
             n=np.asarray(part.n, float)[i] if part.n is not None else None, uv=np.asarray(part.uv)[i] if part.uv is not None else None,
             glow=part.glow, line=part.line, dense=part.dense, sharp=part.sharp, loose=part.loose)
    if r.n is None and part.sharp is None:                      # 没给法线的：按原来连着的点算圆滑法线，接缝处不裂
        N = np.zeros_like(V); cr = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
        for c in range(3):
            np.add.at(N, T[:, c], cr)
        r.n = unit(N)[i]
    r._flat = np.array([k[1:] for k in new], float)
    return r


def pair(m, part, dense=None, prims=False):
    """左右各一块合成一个零件，共用同一块贴图（写 +X 那块）；骨头名照 add_lr 的规矩换边"""
    from kit.bird import swap_lr
    clay = getattr(part, '_clay', None) if prims else None       # prims=True：皮里用到了 prim_color（按黏土第几块上色）
    if part.img is None and getattr(part, '_flat', None) is None:
        part = own_uv(part)
    q = part.mirrored(name=swap_lr(part.name))
    n = len(part.v)
    W = {}
    for p, off, sw in ((part, 0, False), (q, n, True)):
        src = part.w or {part.bone: np.ones(n)}
        for b, a in src.items():
            W.setdefault(swap_lr(b) if sw else b, np.zeros(2 * n))[off:off + n] += np.asarray(a, float)
    F = [[int(a) + n for a in f] for f in q.f] + [list(map(int, f)) for f in part.f]
    r = Part(part.name, np.vstack([part.v, q.v]), F, part.skin, bone=part.bone, w=W, n=np.vstack([part.n, q.n]) if part.n is not None else None,
             uv=np.vstack([part.uv, q.uv]) if part.uv is not None else None, line=part.line, glow=part.glow, sharp=part.sharp,
             loose=part.loose, img=part.img, img_uv=None if part.img_uv is None else np.vstack([part.img_uv, part.img_uv]))
    r.dense = dense if dense is not None else part.dense
    if getattr(part, '_flat', None) is not None:
        r._flat = np.vstack([part._flat, part._flat])
    if clay is not None:
        r._clay = clay
    m.add(r)
    return r


def tube(name, pts, r, skin, bone, segs=8, samples=14, cap=.6, up=(0, 0, 1)):
    """圆管：贴图照「多长 × 绕到哪一面」摊开，左右两半共用，颜色能按上面 / 下面分（用 around）"""
    from kit.parts import _tube_mesh, _wrap_part
    V, F, UV = _tube_mesh(pts, r, segs=segs, samples=samples, round_cap=cap, up=up)
    part = _wrap_part(name, V, F, UV, skin, bone=bone)
    L = float(np.linalg.norm(np.diff(np.asarray(pts, float), axis=0), axis=1).sum())
    u = np.asarray(UV[:, 0], float); a = 1 - np.abs(2 * (np.asarray(UV[:, 1], float) % 1.) - 1)
    # 两头的圆帽在 u 上挤成一条线，按离端点的远近往外摊一点
    P = np.asarray(V, float); d0 = (P - np.asarray(pts[0], float)) @ -unit(np.subtract(pts[1], pts[0]))
    d1 = (P - np.asarray(pts[-1], float)) @ unit(np.subtract(pts[-1], pts[-2]))
    ex = np.where(u <= 1e-6, -np.maximum(d0, 0), 0) + np.where(u >= 1 - 1e-6, np.maximum(d1, 0), 0)
    part._flat = np.stack([u * L + ex, a * math.pi * float(np.mean(r))], 1)
    return part


def around(col, a0, a1, soft=6., u0=-1., u1=2., alpha=1., us=.01):
    """圆管上从 a0 到 a1 度那一条（0 = 正上方，180 = 正下方），长度 u0..u1 之间"""
    def f(ctx, cur):
        a = 180 * (1 - np.abs(2 * (ctx.uv[:, 1] % 1.) - 1)); u = ctx.uv[:, 0]
        k = smoothstep(a0 - soft, a0 + soft, a) * smoothstep(a1 + soft, a1 - soft, a)
        k = k * smoothstep(u0 - us, u0 + us, u) * smoothstep(u1 + us, u1 - us, u)
        return mix(cur, col, (k * alpha)[:, None])
    return f


def wings_up(cw, up=45, tip=20, fwd=14, wind=8):
    """垂着的翅膀出招时往上往外掀（工具箱的标准出招是往下压，会压进肚子里）；高兴的时候也只往外扇"""
    if cw.name == 'happy':
        for f in range(1, cw.span + 2):
            t = (f - 1) / cw.span
            k = math.sin(math.pi * t) ** .5 * (.5 - .5 * math.cos(6 * math.pi * t)) if 0 < t < 1 else 0.
            for s, b in ((1, 'L'), (-1, 'R')):
                cw.set(f, 'wing.' + b, rot=[raise_(s, up * .9 * k), sweep(s, -fwd * .5 * k)])
                cw.set(f, 'wing.tip' + b, rot=[raise_(s, tip * k)])
    if cw.name not in ('attack', 'cast'):
        return
    for f in range(1, cw.span + 2):
        if f <= 9:
            k = wind / up * ss((f - 1) / 8)
        elif f <= 15:
            k = wind / up + (1 - wind / up) * ss((f - 9) / 6)
        elif f <= 18:
            k = 1.
        else:
            k = 1 - ss((f - 18) / max(cw.span - 17, 1))
        for s, b in ((1, 'L'), (-1, 'R')):
            cw.set(f, 'wing.' + b, rot=[raise_(s, up * k), sweep(s, -fwd * k)])
            cw.set(f, 'wing.tip' + b, rot=[raise_(s, tip * k)])
