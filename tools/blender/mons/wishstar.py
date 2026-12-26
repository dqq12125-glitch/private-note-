# 发条龟：旧青铜做的浮空发条兽。小小的头、窄一点的嘴筒、厚眼皮半闭着；头顶是敞口的圆筒，后沿合页上掀着一弯月牙盖（一只空心球壳）；
# 身子一节节铜板拼成，板缝、铆钉、齿轮都看得见；四条细细的机械腿，屁股上一把上弦钥匙，一条一节节的长尾巴卷到肚子底下；
# 翅膀是一片片分开的水晶叶子，长在细细的水晶梗上。
# 下面的数都是从原画上量的：1 个单位 = 原画（放大到 1024）的 1 个像素，U() 换成米。CAM 是原画的机位，cast() 把原画上的一点打到模型表面。
import math
from kit import *
from kit.base import Part, swap
from mons._fly43 import R, X, Y, Z
from mons._ride43 import key_at, steps, tidy
from mons._mon34 import face_dense, gear_poly, hug_eyes, lean_tracks, lift_lids, limit, thin_decals, unfold

S, Z0 = .0012, 45.
BASE, MID, DARK, DEEP, INK, LIGHT, SHINE = '#c99c55', '#9d6637', '#784829', '#452a17', '#281710', '#ecca86', '#fff0c0'
YAW, PITCH, DIST = math.radians(46), math.radians(6), 3450.


def U(*p):
    p = np.asarray(p[0] if len(p) == 1 else p, float)
    return (p + np.array([0, 0, Z0])) * S


# ---------- 原画机位：把画上的点打到模型上 ----------
def _hit(parts, px):
    c, s, ct, st = math.cos(YAW), math.sin(YAW), math.cos(PITCH), math.sin(PITCH)
    def at(d):                                             # 画上一点、离镜头多近 → 世界坐标（单位）
        k = (DIST - d) / DIST
        X_, up = (px[0] - 500) * k, (985 - px[1] - 350) * k
        W, z = d * ct - up * st, d * st + up * ct
        return np.array([X_ * c + W * s, X_ * s - W * c, z + 350])
    a, b = U(at(700.)), U(at(-700.))
    d = b - a; best = None
    for p in parts:
        T = p._tri; e1, e2 = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]
        h = np.cross(d, e2); det = np.einsum('ij,ij->i', e1, h); ok = np.abs(det) > 1e-14
        inv = np.where(ok, 1 / np.where(ok, det, 1), 0); q = a - T[:, 0]
        u = np.einsum('ij,ij->i', q, h) * inv; r = np.cross(q, e1); v = r @ d * inv; t = np.einsum('ij,ij->i', e2, r) * inv
        g = ok & (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (t > 0)
        if g.any():
            i = np.where(g)[0][np.argmin(t[g])]
            if best is None or t[i] < best[0]:
                best = (t[i], a + d * t[i], unit(np.cross(e1[i], e2[i])))
    return best


def cast(parts, pts, n=None):
    """原画上的一条线 → 模型表面上的一串点（米）；没打中的点丢掉"""
    from kit.export import _triangulate
    for p in parts:
        if not hasattr(p, '_tri'):
            p._tri = np.asarray(p.v, float)[np.asarray(_triangulate(np.asarray(p.v, float), p.f), int)]
    P = np.asarray(pts, float)
    if len(P) > 1:
        P = catmull(P, n or max(8, int(np.linalg.norm(np.diff(P, axis=0), axis=1).sum() / 9)))
    H = [_hit(parts, q) for q in P]
    return np.array([h[1] for h in H if h is not None])


# ---------- 画法 ----------
def near(P, C):
    """每个点到折线 C 的距离"""
    best = np.full(len(P), 1e3)
    C = np.asarray(C, float)
    if len(C) == 1:
        return np.linalg.norm(P - C[0], axis=1)
    lo, hi = C.min(0) - .03, C.max(0) + .03
    idx = np.where(np.all((P > lo) & (P < hi), 1))[0]
    if not len(idx):
        return best
    q = P[idx]; d = np.full(len(q), 1e3)
    for a, b in zip(C[:-1], C[1:]):
        e = b - a; t = np.clip((q - a) @ e / max(e @ e, 1e-12), 0, 1)
        d = np.minimum(d, np.linalg.norm(q - a - t[:, None] * e, axis=1))
    best[idx] = d
    return best


def ink(curves, w=2.4, col=DEEP, both=True, soft=.0012, prim=None):
    """贴着表面的线：curves 是一串串表面上的点（米），w 半宽（单位）"""
    cs = [np.asarray(c, float) for c in curves if len(c)]
    if both:
        cs += [c * np.array([-1., 1., 1.]) for c in cs]
    def layer(ctx, cur):
        P = ctx.pos.astype(float); d = np.full(len(P), 1e3)
        for c in cs:
            d = np.minimum(d, near(P, c))
        m = aa_mask((d - w * S).astype(np.float32), soft)
        if prim is not None:
            m = m * np.isin(ctx.prim, np.atleast_1d(prim))
        return mix(cur, col, m[:, None])
    return layer


def near2(P, C):
    """点到折线多远，带正负：在线的后面（+Y）为正"""
    C = np.asarray(C, float); d = np.full(len(P), 1e3); s = np.ones(len(P))
    for a, b in zip(C[:-1], C[1:]):
        e = b - a; t = np.clip((P - a) @ e / max(e @ e, 1e-12), 0, 1); v = P - a - t[:, None] * e; k = np.linalg.norm(v, axis=1); g = k < d
        d = np.where(g, k, d); s = np.where(g, np.where(v[:, 1] >= 0, 1., -1.), s)
    return d * s


def flatink(curves, w=2.2, col=DEEP, soft=.0012):
    """正面画的线：前后方向放宽了量，表面稍微差一点也不会断"""
    q = np.array([1., .5, 1.]); cs = [np.asarray(c, float) * q for c in curves if len(c)]
    def layer(ctx, cur):
        P = ctx.pos.astype(float) * q; P[:, 0] = np.abs(P[:, 0]); d = np.full(len(P), 1e3)
        for c in cs:
            d = np.minimum(d, near(P, c))
        return mix(cur, col, aa_mask((d - w * S).astype(np.float32), soft)[:, None])
    return layer


def drop(curve, r0, r1, col=INK, inner='#6d4122'):
    """一滴：沿着曲线从粗到细（鼻孔）"""
    c = np.asarray(curve, float) * (1, .5, 1); R = np.linspace(r0, r1, len(c)) * S
    def layer(ctx, cur):
        P = ctx.pos.astype(float) * (1, .5, 1); P[:, 0] = np.abs(P[:, 0]); D = np.linalg.norm(P[:, None] - c[None], axis=2)
        cur = mix(cur, col, aa_mask((D - R).min(1).astype(np.float32), .0011)[:, None])
        return mix(cur, inner, aa_mask((D - R + 2.6 * S).min(1).astype(np.float32), .0011)[:, None])
    return layer


def weld(p):
    """同一个地方的点共用一条朝向（按面积平均）：外圈的描边合得拢，不会从棱上裂开"""
    from kit.export import _triangulate
    V = np.asarray(p.v, float); T = np.asarray(_triangulate(V, p.f), int); g = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    _, i = np.unique(np.round(V / 2e-4).astype(int), axis=0, return_inverse=True); i = np.asarray(i).ravel(); N = np.zeros((i.max() + 1, 3))
    for k in range(3):
        np.add.at(N, i[T[:, k]], g)
    p.n = unit(N[i]); p.sharp = None
    return p


def rivets(pts, r=7.2, both=True, dark=DEEP, light=LIGHT):
    """铆钉：深色一圈、里面亮、左上一点高光"""
    P0 = np.asarray(pts, float).reshape(-1, 3)
    if both:
        P0 = np.vstack([P0, P0 * np.array([-1., 1., 1.])])
    def layer(ctx, cur):
        P = ctx.pos.astype(float); d = np.full(len(P), 1e3)
        for q in P0:
            d = np.minimum(d, np.linalg.norm(P - q, axis=1))
        cur = mix(cur, dark, aa_mask((d - r * S).astype(np.float32), .0014)[:, None])
        return mix(cur, light, aa_mask((d - r * .50 * S).astype(np.float32), .0014)[:, None])
    return layer


def bronze(*lay, base=BASE, low=.42, z=(None, None), sheen=.75, shade=.5, streak=True, up=None):
    """旧青铜：朝下的面、靠下的地方发褐；朝光的地方一条干净的亮"""
    L = unit(np.array((.46, -.50, .72)))                      # 左右对称的光：左右两边共用一块贴图
    def tone(ctx, cur):
        nz = ctx.nrm[:, 2].astype(float) if up is None else up(ctx)
        cur = mix(cur, MID, (smoothstep(-.24, -.44, nz) * .85)[:, None])
        cur = mix(cur, DARK, (smoothstep(-.70, -.84, nz) * low * 1.6)[:, None])
        if z[0] is not None:                                  # 再往下一点整个暗下去（肚子、下巴底下）
            k = smoothstep(z[1] * 1., z[0] * 1., ctx.pos[:, 2] / S - Z0)
            cur = mix(cur, MID, (k * .75)[:, None]); cur = mix(cur, DARK, (smoothstep(.55, 1., k) * low)[:, None])
        return cur
    def gloss(ctx, cur):
        n = ctx.nrm.astype(float) * 1.; n[:, 0] = np.abs(n[:, 0])
        s = n @ L
        cur = mix(cur, LIGHT, (smoothstep(.80, .90, s) * .50)[:, None])
        return mix(cur, SHINE, (smoothstep(.958, .976, s) * sheen)[:, None]) if streak else cur
    return Skin(base, tone, gloss, *lay, shade=shade)


# ---------- 网格：一圈圈点连起来 ----------
def loft(name, rings, skin, bone='body', w=None, cap=(True, True), line=1., dense=1., hard=(), ref=None, fold=None):
    """rings：(M, K, 3) 的点圈（单位），K 个点一圈不重复；hard：哪几圈是硬棱。贴图自己摊平成一条（接缝只有一道）。
    Ctx.uv = (第几圈, 转到哪)。fold：左右对称的零件，两半叠着用同一块贴图（同样大的图，清楚一倍）；True = 第 0 点和对面那点在正中，
    或者直接给每个点在半圈上的位置（K+1 个，0..1）"""
    Q = np.array([[U(p) for p in r] for r in rings]); M, K = Q.shape[:2]
    V, N, uv, fl, F, W = [], [], [], [], [], []
    ctr = Q.mean(1); rad = np.linalg.norm(Q - ctr[:, None], axis=2).mean(1)
    seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=2).mean(1))]
    per = np.linalg.norm(Q - np.roll(Q, 1, 1), axis=2).sum(1)
    if fold is True:
        fold = np.minimum(np.arange(K + 1), K - np.arange(K + 1)) / K
    acc = {}
    def add(key, n):
        acc[key] = acc.get(key, 0) + n
    quads = []
    for i in range(M - 1):
        for j in range(K):
            a, b, c, d = Q[i, j], Q[i, (j + 1) % K], Q[i + 1, (j + 1) % K], Q[i + 1, j]
            n = np.cross(c - a, d - b) * .5
            lo, hi = (i, 1 if i in hard else 0), (i + 1, 0)
            for k_, jj in ((lo, j), (lo, (j + 1) % K), (hi, (j + 1) % K), (hi, j)):
                add((k_, jj), n)
            quads.append((lo, hi, j))
    # 朝外：和离轴心的方向比一比
    t = sum(float(np.dot(acc[k], Q[k[0][0], k[1]] - ctr[k[0][0]])) for k in acc if ref is None or k[0][0] in ref)     # ref：只看这几圈（圆口那种里外两层的）
    s = 1. if t > 0 else -1.
    ids = {}
    def vid(k_, j):
        key = (k_, j)
        if key not in ids:
            ids[key] = len(V); i = k_[0]
            V.append(Q[i, j % K]); N.append(unit(acc[(k_, j % K)] * s) if np.linalg.norm(acc[(k_, j % K)]) > 0 else np.array([0, 0, 1.]))
            uv.append((i / (M - 1), j / K)); fl.append((((j / K - .5) if fold is None else float(fold[j])) * per[i], seg[i]))
        return ids[key]
    for lo, hi, j in quads:
        q = [vid(lo, j), vid(lo, j + 1), vid(hi, j + 1), vid(hi, j)]
        if per[lo[0]] < 1e-7: q = q[1:]
        elif per[hi[0]] < 1e-7: q = q[:3]
        F.append(q if s > 0 else q[::-1])
    for e, on in ((0, cap[0]), (M - 1, cap[1])):
        if not on or per[e] < 1e-7:
            continue
        c = len(V); V.append(ctr[e]); nn = unit(ctr[e] - ctr[1 if e == 0 else M - 2]); N.append(nn); uv.append((e / (M - 1), 0.)); 
        fl.append((0. if fold is None else per[e] * .25, seg[e] + (rad[e] if e else -rad[e])))
        for j in range(K):
            a, b = vid((e, 0), j), vid((e, 0), j + 1)
            f = [c, a, b]; n = np.cross(V[a] - V[c], V[b] - V[c])
            F.append(f if n @ nn > 0 else f[::-1])
    p = Part(name, np.array(V), F, skin, bone=bone, n=np.array(N), uv=np.array(uv, float), line=line, dense=dense, w=w)
    p._flat = np.array(fl); p._u = np.array(uv, float)[:, 0]
    return p


def oval(c, tilt, rx, rl, K=16, pw=2., start=180.):
    """身子的一圈：过 c，横的半宽 rx，竖的半高 rl，竖直方向往后仰 tilt 度；从肚子底下起头"""
    t = math.radians(tilt); L = np.array([0, math.sin(t), math.cos(t)]); out = []
    for a in np.radians(start + np.arange(K) * 360. / K):
        x, y = math.sin(a), math.cos(a); k = (abs(x) ** pw + abs(y) ** pw) ** (-1 / pw)
        out.append(np.asarray(c, float) + np.array([1., 0, 0]) * rx * x * k + L * rl * y * k)
    return out


def pipe(pts, r, K=8, n=None, side=(1, 0, 0), flat=1., start=0.):
    """一根管子：pts 折线（单位），r 每点的半径（或 (横, 竖)）"""
    P = np.asarray(pts, float); rr = np.array([(q, q * flat) if np.ndim(q) == 0 else q for q in r], float)
    if n:
        A = catmull(np.hstack([P, rr]), n); P, rr = A[:, :3], A[:, 3:]
    T = np.gradient(P, axis=0); T = T / np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    out = []
    for p, t, (a, b) in zip(P, T, rr):
        s = np.asarray(side, float); s = unit(s - t * (s @ t)); u = np.cross(t, s)
        out.append([p + s * a * math.cos(q) + u * b * math.sin(q) for q in start + np.arange(K) * 2 * math.pi / K])
    return out


def ball(name, c, r, skin, bone, K=12, M=6, axis=0, **kw):
    """椭球（沿 axis 轴一圈圈）"""
    c, r = np.asarray(c, float), np.asarray(r, float); o = [(1, 2), (2, 0), (0, 1)][axis]; rings = []
    for a in (np.linspace(-math.pi / 2, math.pi / 2, M) if np.ndim(M) == 0 else np.radians(M)):
        ring = []
        for q in np.arange(K) * 2 * math.pi / K:
            v = np.zeros(3); v[axis] = math.sin(a); v[o[0]] = math.cos(a) * math.cos(q); v[o[1]] = math.cos(a) * math.sin(q)
            ring.append(c + v * r)
        rings.append(ring)
    return loft(name, rings, skin, bone, cap=(False, False), **kw)


def coin(name, c, n, r, h, bone, K=8, base=LIGHT, mark=True):
    """螺栓：矮矮的圆柱，面上一圈深线"""
    n = unit(np.asarray(n, float)); a = unit(np.cross(n, (0, 0, 1)) if abs(n[2]) < .9 else np.cross(n, (1, 0, 0))); b = np.cross(n, a)
    ring = lambda q, d: [np.asarray(c, float) + n * d + (a * math.cos(t) + b * math.sin(t)) * q for t in np.arange(K) * 2 * math.pi / K]
    c0 = U(np.asarray(c, float) + n * h)
    def paint(ctx, cur):
        d = np.linalg.norm(ctx.pos - c0, axis=1) / S
        if not mark:
            return mix(cur, DEEP, aa_mask((d - r * .45).astype(np.float32), .8)[:, None])
        cur = mix(cur, DEEP, aa_mask((np.abs(d - r * .62) - r * .10).astype(np.float32), .6)[:, None])
        return mix(cur, DARK, aa_mask((d - r * .30).astype(np.float32), .6)[:, None])
    return loft(name, [ring(r, -h * .6), ring(r, h * .75), ring(r * .86, h)], bronze(paint, base=base, streak=False), bone, cap=(False, True), line=.7, dense=.9)


def pair(p, center=False):
    """左右一对并成一块、共用同一块贴图；自己这边排在后面（烤贴图时后画的算数）。骨头换到另一边"""
    V, N = np.asarray(p.v, float), np.asarray(p.n, float); n = len(V); fx = np.array([-1., 1., 1.])
    F = [[int(i) for i in f][::-1] for f in p.f] + [[int(i) + n for i in f] for f in p.f]
    w0 = p.w if p.w else {p.bone: np.ones(n)}; w = {}
    for b, k in w0.items():
        k = np.asarray(k, float)
        for bb, kk in ((swap(b), np.r_[k, k * 0]), (b, np.r_[k * 0, k])):
            w[bb] = w.get(bb, 0) + kk
    two = lambda x: None if x is None or np.ndim(x) == 0 else np.concatenate([np.asarray(x)] * 2)
    q = Part(p.name.split('.')[0], np.vstack([V * fx, V]), F, p.skin, w=w, n=np.vstack([N * fx, N]), uv=two(p.uv), prim=two(p.prim),
             glow=p.glow, line=p.line if np.ndim(p.line) == 0 else two(p.line), dense=p.dense)
    q._flat = np.vstack([p._flat, p._flat]); q._clay = getattr(p, '_clay', None)
    return q


def add2(m, parts):
    """左右各一块（共用贴图）"""
    m.parts += [pair(p) for p in (parts if isinstance(parts, (list, tuple)) else [parts])]


def spread(p):
    """没摊平的零件先剪开摊平"""
    from types import SimpleNamespace
    unfold(SimpleNamespace(parts=[p]))
    return p


def halved(p):
    """左右对称的黏土：只留 +X 那一半摊平，另一半照着翻过去、共用贴图"""
    from kit.export import _triangulate
    V = np.asarray(p.v, float); T = np.asarray(_triangulate(V, p.f), int); x = V[T][:, :, 0]
    bad = int(((x.min(1) < -2e-4) & (x.max(1) > 2e-4)).sum()); keep = T[x.max(1) > 2e-4]
    if bad or abs(2 * len(keep) - len(T)) > 2:
        print('  halved 不对称，照原样', p.name, bad, len(keep), len(T)); return p
    ids = np.unique(keep); at = np.full(len(V), -1); at[ids] = np.arange(len(ids)); N = np.asarray(p.n, float)[ids]; V = V[ids]
    mid = np.abs(V[:, 0]) < 2e-4; V[mid, 0] = 0; N[mid, 0] = 0
    h = Part(p.name, V, at[keep], p.skin, bone=p.bone, w={b: np.asarray(k)[ids] for b, k in p.w.items()} if p.w else None, n=unit(N),
             uv=None if p.uv is None else np.asarray(p.uv)[ids], prim=None if p.prim is None else np.asarray(p.prim)[ids], glow=p.glow, line=p.line, dense=p.dense)
    h._clay = getattr(p, '_clay', None)
    return pair(spread(h))


def glint(pts, a=9., b=5., dirs=(0, 0, 1), col=SHINE, amt=.9):
    """几点干净的高光：扁扁的椭圆，a 长半轴、b 短半轴（单位）"""
    P0 = np.asarray(pts, float).reshape(-1, 3); P0 = np.vstack([P0, P0 * (-1, 1, 1)]); D0 = unit(np.asarray(dirs, float)); D0 = [D0] * (len(P0) // 2) + [D0 * (-1, 1, 1)] * (len(P0) // 2)
    def layer(ctx, cur):
        P = ctx.pos.astype(float); d = np.full(len(P), 9.)
        for q, u in zip(P0, D0):
            e = (P - q) / S; t = e @ u; d = np.minimum(d, np.sqrt((t / a) ** 2 + np.maximum((e * e).sum(1) - t * t, 0) / b ** 2))
        return mix(cur, col, (smoothstep(1.12, .86, d) * amt)[:, None])
    return layer


def shine(raw, items, col=SHINE, amt=.9):
    """原画上的几道亮斑：(起点, 终点, 半宽)，画上的像素；打到 raw 的表面上，两边各一道"""
    L = []
    for p0, p1, b in items:
        h = cast(raw, [p0, p1], 2)
        if len(h) < 2:
            print('  亮斑没打中', p0, p1); continue
        d = h[1] - h[0]; L.append(glint(h.mean(0), max(np.linalg.norm(d) / S * .5 + b * .5, b), b, d, col, amt))
    def layer(ctx, cur):
        for f in L:
            cur = f(ctx, cur)
        return cur
    return layer


def egg(q, C, R):
    """点到椭球面大约多远（外面是正数，单位和 q 一样）"""
    v = (q - C) / np.asarray(R, float); k = np.linalg.norm(v, axis=1)
    return k * (k - 1) / np.maximum(np.linalg.norm(v / np.asarray(R, float), axis=1), 1e-9)


def contact(C, R, w=5.5, soft=26., amt=.42):
    """别的零件（椭球：中心 C、半径 R，单位，+X 那只）挨着的地方：一道深线，外面一圈往外化开的影子"""
    C, R = np.asarray(C, float), np.asarray(R, float)
    def layer(ctx, cur):
        q = (ctx.pos / S - (0, 0, Z0)) * 1.; q[:, 0] = np.abs(q[:, 0]); e = egg(q, C, R)
        cur = mix(cur, DARK, (smoothstep(soft, 2, e) * amt)[:, None])
        cur = mix(cur, INK, aa_mask((e - w).astype(np.float32), 1.)[:, None])
        return mix(cur, '#7d5030', aa_mask((e + 1.5).astype(np.float32), 1.)[:, None])            # 罩子里面露出来的那块：暗铜色，不是黑洞
    return layer


def merge(name, parts):
    """几块同一根骨头、同一张皮的小零件并成一块"""
    V, N, uv, F, fl, k, off = [], [], [], [], [], 0, 0.
    for p in parts:
        V.append(p.v); N.append(p.n); uv.append(p.uv); F += [[i + k for i in f] for f in p.f]; k += len(p.v)
        f = p._flat - p._flat.min(0); fl.append(f + (off, 0)); off += f[:, 0].max() + .004
    q = Part(name, np.vstack(V), F, parts[0].skin, bone=parts[0].bone, n=np.vstack(N), uv=np.vstack(uv), dense=parts[0].dense,
             line=parts[0].line if np.ndim(parts[0].line) == 0 else np.concatenate([p.line for p in parts]))
    q._flat = np.vstack(fl)
    return q


# ---------- 水晶 ----------
ICE = [rgb(c) for c in ('#ffffff', '#d3e8f0', '#fbdcdc', '#dfd5e4', '#d6f1ec', '#c6e0ea', '#fdebd9', '#d3cedd')]
EDGE, FACET = '#2b2438', '#5b5674'


def facets(name, polys, edges, lines, bone, glow=.30, line=.8, dense=1.02, seed=0, wedge=1.7, wline=1.35):
    """一块块平面拼成的水晶。polys：(平面上的点（米）, 摊平的坐标, 根→尖的位置, 颜色号)；edges 轮廓、lines 棱（折线，米），都画成深色细线"""
    V, N, uv, fl, F = [], [], [], [], []
    for i, (P, Q, t, n) in enumerate(polys):
        k = len(V); V += list(P); N += [n] * len(P); fl += list(Q); uv += [(i, .25 + .5 * float(q)) for q in t]
        F += [[k, k + j, k + j + 1] for j in range(1, len(P) - 1)]
    C = np.array(ICE)
    def paint(ctx, cur):
        i = np.round(ctx.uv[:, 0]).astype(int); t = np.clip((ctx.uv[:, 1] - .25) * 2, 0, 1)
        a, b = C[(i * 3 + seed) % 8], C[(i * 3 + seed + 1 + i % 3) % 8]
        g = smoothstep(.30, .72, t + .10 * np.sin(i * 2.3 + seed))[:, None]
        cur = a * (1 - g) + b * g
        cur = mix(cur, '#ffffff', (smoothstep(.055, .035, np.abs(t - .40 - .13 * np.sin(i * 1.7 + seed))) * .75)[:, None])
        P = ctx.pos.astype(float); d = np.full(len(P), 1e3)
        for c in lines:
            d = np.minimum(d, near(P, c))
        cur = mix(cur, FACET, aa_mask((d - wline * S).astype(np.float32), .0010)[:, None])
        d = np.full(len(P), 1e3)
        for c in edges:
            d = np.minimum(d, near(P, c))
        return mix(cur, EDGE, aa_mask((d - wedge * S).astype(np.float32), .0012)[:, None])
    p = Part(name, np.array(V), np.array(F), Skin('#eef3ff', paint, shade=0, glow=glow), bone=bone, n=np.array(N), uv=np.array(uv, float), line=line, dense=dense)
    p._flat = np.array(fl, float)
    return weld(p)


def leaves(name, items, bone, seed=0, thick=.36, **kw):
    """一片片水晶叶子：(根, 尖, 半宽, 正面朝哪)。两头尖、最宽在前三分之一多一点，前后各一条折起来的脊（从哪边看都有厚度）；
    轮廓一圈深线、面上两三道细棱线。前后两面叠着用同一块贴图"""
    polys, edges, lines = [], [], []; off = 0.
    for i, (a, b, wd, up) in enumerate(items):
        a, b = U(a), U(b); wd *= S; T = b - a; ln = np.linalg.norm(T); T = T / ln
        Up = np.asarray(up, float); Up = unit(Up - T * (Up @ T)); Sd = np.cross(T, Up); sk = -1. if (i + seed) % 2 else 1.
        X = lambda t, x, h=0.: (a + T * ln * t + Sd * x * wd + Up * h * wd, (off + wd * (1 + x), ln * t), t)
        A_, B_ = X(0, 0), X(1, 0)
        L1, L2, R1, R2 = X(.27, -1.), X(.70, -.72), X(.38, 1.), X(.62, .84)
        M0, M1 = X(.30, .14 * sk, thick * 2), X(.67, -.16 * sk, thick * 1.7)
        K0, K1 = X(.30, .14 * sk, -thick * 1.6), X(.67, -.16 * sk, -thick * 1.4)
        mid = X(.5, 0)[0]
        for m0, m1 in ((K0, K1), (M0, M1)):                              # 背面先放、正面后放：贴图上正面说了算
            for f in ([A_, m0, L1], [A_, R1, m0], [L1, m0, m1, L2], [m0, R1, R2, m1], [L2, m1, B_], [m1, R2, B_]):
                P = [q[0] for q in f]; n = unit(np.cross(P[1] - P[0], P[2] - P[0]))
                if n @ (sum(P) / len(P) - mid) < 0:
                    f = f[::-1]; P = P[::-1]; n = -n
                polys.append((P, [q[1] for q in f], [q[2] for q in f], n))
        edges.append(np.array([q[0] for q in (A_, L1, L2, B_, R2, R1, A_)]))
        lines += [np.array([q[0] for q in (A_, M0, M1, B_)]), np.array([M0[0], L1[0]]), np.array([M1[0], R2[0]])]
        off += wd * 2 + .006
    return facets(name, polys, edges, lines, bone, seed=seed, **kw)


def gem(name, c, nn, h, r, bone, side=(1, 0, 0), seed=0, tip=(0., 0.), K=6, **kw):
    """背上的水晶：一根矮矮的六棱柱，上头削成尖"""
    nn = unit(np.asarray(nn, float)); a = unit(np.asarray(side, float) - nn * (np.asarray(side, float) @ nn)); b = np.cross(nn, a); c = np.asarray(c, float)
    ring = lambda q, z: [c + nn * z + (a * math.cos(t) + b * math.sin(t) * .86) * q for t in np.arange(K) * 2 * math.pi / K + .35]
    R0, R1 = ring(r * .80, -h * .22), [p + nn * h * .10 * math.sin(1.7 * j) for j, p in enumerate(ring(r, h * .52))]
    T = c + nn * h + a * tip[0] * r + b * tip[1] * r; polys, edges, off = [], [], 0.
    for j in range(K):
        k = (j + 1) % K; w = np.linalg.norm(R1[k] - R1[j]) * S
        P = [U(p) for p in (R0[j], R0[k], R1[k], R1[j])]; z0, z1 = 0., h * .74 * S
        n = unit(np.cross(P[1] - P[0], P[2] - P[0])); polys.append((P, [(off, z0), (off + w, z0), (off + w, z1), (off, z1)], [0, 0, .55, .55], n))
        Q = [P[3], P[2], U(T)]; n = unit(np.cross(Q[1] - Q[0], Q[2] - Q[0])); polys.append((Q, [(off, z1), (off + w, z1), (off + w * .5, z1 + h * .5 * S)], [.55, .55, 1.], n))
        edges += [np.array([P[0], P[3], P[2]]), np.array([P[3], U(T)])]; off += w
    return facets(name, polys, edges, [], bone, seed=seed, wedge=1.7, **kw)


# ---------- 头 ----------
HC = (0, -187)                                             # 圆筒中轴
RIM, RT = 648., 12.                                        # 圆筒口多高、往前低多少度


def sleepy(side=1, size=192, aa=4):
    """半闭的蓝眼睛：上半截是铜眼皮（不画，露出下面的铜），眼皮下沿里低外高地斜着，底下一条深青的影子，再下面是亮亮的浅蓝"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa); s = 1. if side >= 0 else -1.
    eye = cv.sd_ellipse(0., -.05, .95, .78, rot=s * 20)
    edge = lambda P: cv.sd_polygon([(s * -1.4, 1.5)] + [(s * a, b) for a, b in P] + [(s * 1.4, 1.5)])
    lid = edge([(-1.4, -.50), (-1., -.14), (-.78, .10), (-.45, .33), (0, .46), (.5, .56), (1.4, .66)])
    op = cv.sub(eye, lid, k=.02)
    cv.fill(op, '#c3e6e8')
    cv.push_clip(op)
    cv.fill(cv.sd_ellipse(s * .10, -.92, 1.05, .40, rot=s * 16), '#8fc3ca', soft=.10)
    cv.fill(cv.sd_ellipse(s * .08, -.22, .62, .17, rot=s * 17), '#eefbfa', soft=.05)
    cv.fill(edge([(-1.4, -.62), (-1., -.26), (-.78, -.10), (-.45, .06), (0, .13), (.5, .22), (.9, .36), (1.4, .6)]), '#33474e')
    cv.fill(cv.sd_ellipse(s * -.30, .22, .17, .09, rot=s * 20), '#8fb0b4')
    cv.pop_clip()
    cv.stroke(op, INK, width=.115)
    return cv.render()


def dome_eyes(m, c, r, f, w, h):
    """眼睛、眼皮、挨打、晕倒的贴片都铺到圆圆的眼皮球上（kit 只会朝正前方投，这只的眼睛朝外偏）：c 球心，r 半径，f 朝哪，w h 半宽半高（单位）。
    眼皮那三种平时缩成一半藏在头里（骨头伸长 + 放大两倍就正好弹回眼睛上），骨头也跟着搬过来"""
    tuck = {}
    for p in m.parts:
        if p.img is None or not p.name.startswith(('eye.', 'lid.', 'face_hit.', 'face_faint.')):
            continue
        eye = p.name.startswith('eye'); s = 1. if p.name.endswith('.L') else -1.; k = 1. if eye else 1.07; q = r + (3.6 if eye else 6.)
        uv = np.asarray(p.img_uv, float); up = np.corrcoef(uv[:, 1], np.asarray(p.v)[:, 2])[0, 1] > 0
        x, y = uv[:, 0] * 2 - 1, (uv[:, 1] * 2 - 1) * (1 if up else -1)
        F = unit(np.array(f, float) * (s, 1, 1)); rt = unit(np.cross((0, 0, 1), F)); u = np.cross(F, rt)
        a, b = x * w * k / r, y * h * k / r
        n = (F * (np.cos(a) * np.cos(b))[:, None] + rt * (np.sin(a) * np.cos(b))[:, None] + u * np.sin(b)[:, None])
        p.v = U(np.array(c, float) * (s, 1, 1) + n * q); p.n = n
        if not eye:
            tuck.setdefault(p.name if p.name.startswith('lid') else 'prop.' + p.name[5:].split('.')[0], []).append((p, F, U(np.array(c, float) * (s, 1, 1) + F * q)))
    for bone, L in tuck.items():
        T = np.mean([t for _, _, t in L], 0); F = unit(np.mean([f_ for _, f_, _ in L], 0)); H = T - F * (.085 if len(L) == 1 else .10)
        m.bones[bone] = (m.bones[bone][0], tuple(map(float, H)), tuple(map(float, T)))
        for p, _, _ in L:
            p.v = H + .5 * (p.v - T)


def skirt_eyes(m, d=11.):
    """眼睛贴片朝外的那条边往眼球里折一圈薄边：贴片离眼球有一点缝，从正后方不会看见它的背面；正面一点不动"""
    for p in m.parts:
        if p.img is None or not p.name.startswith('eye.'):
            continue
        V, N = np.asarray(p.v, float), np.asarray(p.n, float); E = {(f[i], f[(i + 1) % len(f)]) for f in p.f for i in range(len(f))}
        B = [(a, b) for a, b in E if (b, a) not in E and min(abs(N[a, 0]), abs(N[b, 0])) > .5]
        ids = sorted({i for e in B for i in e}); at = {i: len(V) + k for k, i in enumerate(ids)}
        if not ids:
            continue
        p.v = np.vstack([V, V[ids] - N[ids] * d * S]); p.n = np.vstack([N, N[ids]]); p.f = [list(f) for f in p.f] + [[b, a, at[a], at[b]] for a, b in B]
        for k in ('img_uv', 'uv', 'prim'):
            x = getattr(p, k, None)
            if x is not None:
                setattr(p, k, np.concatenate([np.asarray(x), np.asarray(x)[ids]]))
        if p.glow is not None and np.ndim(p.glow) > 0:
            p.glow = np.concatenate([np.asarray(p.glow), np.asarray(p.glow)[ids]])
        if p.w:
            p.w = {b: np.concatenate([np.asarray(a), np.asarray(a)[ids]]) for b, a in p.w.items()}


def well(m, K=26):
    """圆筒口：一圈厚边，里面一口深色的井"""
    t = RT
    def r(dz, k, c=(0, 0)):
        tt = math.radians(t); L = np.array([0, math.cos(tt), math.sin(tt)]); n = np.array([0, -math.sin(tt), math.cos(tt)])
        o = np.array([HC[0], HC[1], RIM]) + n * dz
        return [o + np.array([1., 0, 0]) * 119 * k * math.sin(a) + L * 103 * k * math.cos(a) for a in np.arange(K) * 2 * math.pi / K]
    def paint(ctx, cur):
        u = ctx.uv[:, 0] * 5; back = smoothstep(-90, 90, ctx.pos[:, 1] / S - HC[1])
        d = rgb('#5d4332') * (1 - back[:, None]) + rgb('#7a5638') * back[:, None]
        cur = np.where((u > 3.0)[:, None], mix(d, rgb('#4a3324')[None], smoothstep(3.25, 3.9, u)[:, None]), cur)
        cur = mix(cur, LIGHT, (smoothstep(1.02, 1.12, u) * (u < 1.9) * .55)[:, None])
        cur = mix(cur, INK, aa_mask((np.abs(u - 3.04) - .05).astype(np.float32), .03)[:, None])
        cur = mix(cur, DEEP, aa_mask((np.abs(u - .10) - .10).astype(np.float32), .04)[:, None])
        a = np.abs(((ctx.uv[:, 1] * 6 + .25) % 1) - .5)
        return mix(cur, '#33211a', (aa_mask((a - .016).astype(np.float32), .010) * (u > 3.1))[:, None])
    p = loft('rim', [r(-26, .90), r(-3, 1.07), r(7, 1.035), r(9, .87), r(-11, .83), r(-12, 0)], bronze(paint, streak=False), 'head', cap=(False, False), hard=(3, 4), dense=1.1, ref=(0,), fold=True)
    m.add(p)
    return p


def lid(m):
    """掀开的盖子（就是画上头顶那弯「月亮」）：圆圆的一只空心球壳，边上一圈翻出来的厚沿；侧面看是一弯月牙，正面看是张开的圆口（宽窄照四面图，弯度照原画）"""
    n = 12; Wk, Dk = 1.06, .82
    # 每排：口沿的 (y, z)、口沿半宽、鼓出去最宽的半宽 ｜ 背后正中的 (y, z)
    A = catmull([(-272, 915, 4, 5), (-194, 904, 36, 52), (-100, 875, 61, 89), (-45, 825, 80, 115), (-30, 772, 90, 125), (-50, 724, 96, 121), (-108, 690, 94, 106), (-128, 663, 58, 65)], n)
    tip = math.radians(4.); ct, st = math.cos(tip), math.sin(tip)
    B = catmull([(-272, 918, 3, 0), (-212, 934, 50, 0), (-136, 938, 84, 0), (-57, 916, 95, 0), (-15, 865, 96, 0), (3, 799, 91, 0), (-13, 720, 78, 0), (-58, 661, 48, 0)], n)
    for C_ in (A, B):
        dy, dz = (C_[:, 0] + 98) * Dk, C_[:, 1] - 655; C_[:, 0], C_[:, 1] = -105 + dy * ct - dz * st, 659 + dz * ct + dy * st
        C_[:, 2:] *= Wk
    KO = [0., .18, .48, .80, 1.]                                      # 外壳：从口沿鼓出去再收到背后正中
    KI = [(.85, .03), (.80, .50), (0, .80)]                           # 里面：翻边、内壁、内壁正中
    rows = []
    for (y0, z0, w, W), (y1, z1, *_) in zip(A, B):
        at = lambda x, k: (x, y0 + (y1 - y0) * k, z0 + (z1 - z0) * k)
        xs = [w] + [W * (1 - .10 * max(0, .48 - k) / .30) * math.sqrt(max(0, 1 - (max(0, k - .48) / .52) ** 2)) for k in KO[1:]]
        o = [at(x, k) for x, k in zip(xs, KO)]; i = [at(w * x, k) for x, k in KI]
        fl = lambda q: [(-x, y, z) for x, y, z in q]
        rows.append(o + fl(o[:-1][::-1]) + fl(i[:-1]) + [i[-1]] + i[:-1][::-1])
    K = len(rows[0]); half = [4, 3, 2, 1, 0, 1, 2, 3, 4, 5, 6, 7, 6, 5]      # 每个点在半圈上排第几：背后正中 0 … 口沿 4 … 内壁正中 7
    Q = np.array(rows, float); mid = Q[n // 2]; order = [4, 3, 2, 1, 0, 13, 12, 11]
    step = np.r_[0, np.cumsum([np.linalg.norm(mid[order[i + 1]] - mid[order[i]]) for i in range(7)])]; step = step / (2 * step[-1])
    fold = np.array([step[half[j % K]] for j in range(K + 1)])
    s_rim, s_lip = step[4], step[5]
    U_ = np.linspace(0, 1, n)
    def paint(ctx, cur):
        q = ctx.pos / S - (0, 0, Z0); u = ctx.uv[:, 0]; v = (ctx.uv[:, 1] * K) % K
        t = np.interp(v, np.arange(K + 1), fold); w = np.interp(u, U_, A[:, 2]); W = np.interp(u, U_, A[:, 3]); x = np.abs(q[:, 0])
        ins = t > (s_lip + .004)
        # 里面：灰褐色，越往下越亮，一道一道的弧
        c = np.tile(rgb('#665238'), (len(q), 1)); z = q[:, 2] + .16 * x
        for lv, col in ((850, '#7a6647'), (790, '#8e7a58'), (742, '#a5906b'), (712, '#93805d')):
            c = mix(c, col, aa_mask((z - lv).astype(np.float32), 1.5)[:, None])
        c = mix(c, '#43321f', (aa_mask((np.abs(x - .52 * w) - 1.6).astype(np.float32), 1.))[:, None])
        c = rivets(RI, 5., dark='#43321f', light='#9d8a66')(ctx, c)
        cur = np.where(ins[:, None], c, cur)
        lip = (t > s_rim - .004) & ~ins
        cur = np.where(lip[:, None], mix(rgb(LIGHT)[None], cur, .35), cur)
        for e in (s_rim - .004, s_lip + .002):                       # 翻边两边各一道深线
            cur = mix(cur, INK, aa_mask((np.abs(t - e) * 2 * 330 - 2.2).astype(np.float32), 1.)[:, None])
        out = ~ins & ~lip
        cur = mix(cur, DEEP, (aa_mask((np.abs(x - .56 * W) - 2.1).astype(np.float32), 1.) * out * (W > 30))[:, None])
        for uu in (.27, .80):
            cur = mix(cur, DEEP, (aa_mask((np.abs(u - uu) - .0065).astype(np.float32), .003) * out)[:, None])
        return np.where(out[:, None], rivets(RO, 6.6)(ctx, cur), cur)
    pick = lambda j, us: [U(np.array([np.interp(u, U_, Q[:, j, k]) for k in range(3)])) for u in us]
    RI = pick(12, (.34, .52, .70))
    RO = [a * .62 + b * .38 for a, b in zip(pick(1, (.20, .36, .50, .64, .88)), pick(2, (.20, .36, .50, .64, .88)))]
    p = loft('lid', rows, bronze(paint, shade=.35), 'head', cap=(False, False), fold=fold)      # 底下那圈藏在筒口里，不用封
    m.add(p)
    # 合页：三节，后面一块带两颗铆钉的座板
    ax = (0, -98, 660)
    h = pipe([(x, *ax[1:]) for x in (-46, -44, 44, 46)], [9, 15.5, 15.5, 9], K=9, side=(0, 1, 0))
    m.add(loft('hinge', h, bronze(lambda c, k: mix(k, INK, aa_mask((np.abs(np.abs(c.pos[:, 0]) / S - 17) - 2.2).astype(np.float32), 1.)[:, None]), base='#d3a55c', streak=False), 'head', hard=(1, 2), dense=.9))
    nb = unit(np.array((0, .97, .24))); ub = np.cross((1, 0, 0), nb) * -1; ub = ub if ub[2] > 0 else -ub; c0 = np.array((0, -86, 620.))
    rect = lambda w, hh, t: [c0 + np.array((x * w, 0, 0)) + ub * z * hh + nb * t for x, z in ((-1, -1), (0, -1), (1, -1), (1, 1), (0, 1), (-1, 1))]
    def plate(ctx, cur):
        q = ctx.pos / S - (0, 0, Z0); x = np.abs(q[:, 0]); z = (q - c0) @ ub
        cur = mix(cur, INK, (aa_mask((np.minimum(48 - x, 25 - np.abs(z)) - 3.).astype(np.float32), 1.) * ((q - c0) @ nb > 4))[:, None])
        return rivets([U(c0 + np.array((29., 0, 0)) + nb * 9)], 7.5)(ctx, cur)
    m.add(loft('plate', [rect(48, 25, -14), rect(48, 25, 6), rect(45, 22, 9)], bronze(plate, base='#cf9f58', streak=False), 'head', cap=(False, True), hard=(1,), dense=.9))


def front(parts, pts, n=40):
    """正面画的线（x, z）→ 从正前方打到表面上"""
    cast(parts, [(500, 500)], 1)                                        # 顺手把三角形备好
    P = catmull(np.asarray(pts, float), n) if len(pts) > 1 else np.asarray(pts, float); out = []
    for x, z in P:
        o, d = U(x, -800, z), np.array([0, 1100 * S, 0]); best = None
        for p in parts:
            T = p._tri; e1, e2 = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]; h = np.cross(d, e2); det = np.einsum('ij,ij->i', e1, h); ok = np.abs(det) > 1e-14
            inv = np.where(ok, 1 / np.where(ok, det, 1), 0); q = o - T[:, 0]; u = np.einsum('ij,ij->i', q, h) * inv; r = np.cross(q, e1); v = r @ d * inv
            t = np.einsum('ij,ij->i', e2, r) * inv; g = ok & (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (t > 0)
            if g.any() and (best is None or t[g].min() < best):
                best = t[g].min()
        if best is not None:
            out.append(o + d * best)
    return np.array(out)


# 脸上的线，正面坐标 (x, z)：嘴角、嘴、鼻梁上两道弯、鼻孔（四面图的正面量的，高低照原画）
MOUTH = [(139, 469), (134, 456), (121, 444), (104, 438), (88, 437), (77, 429), (68, 424), (58, 425), (46, 416), (33, 409), (20, 411), (0, 417)]
TICK = [(121, 471), (130, 475), (140, 474), (150, 467)]
ARC1 = [(0, 539), (18, 537), (38, 527), (55, 513), (68, 499)]
ARC2 = [(0, 510), (24, 508), (46, 501), (63, 489), (74, 476)]
NC, NR = (46., -350., 465.), (27., 28., 21.)
DIP = [(0, 464), (12, 466), (22, 471), (30, 478)]
DOME, DR = (120., -241., 533.), 53.
CHEEK, CHR = (116., -200., 470.), (64., 74., 60.)


def skull(k=1.):
    """头的大形：圆筒头、窄窄的往下斜的嘴筒、两腮、两只眼皮球"""
    E3 = lambda *r: tuple(q * S for q in r)
    h = Clay(k=.03)
    h.ell(U(0, -184, 545), E3(150, 104, 106), bone='head', name='skull')
    h.ell(U(0, -187, 596), E3(129, 111, 96), bone='head', k=.02, name='drum')
    h.ell(U(0, -206, 452), E3(158, 128, 84), bone='head', k=.03, name='jaw')
    h.ell(U(CHEEK), E3(*CHR), bone='head', k=.006, both=True, name='cheek.L')
    h.ell(U(0, -304, 440), E3(104, 94, 54), rot=(10, 0, 0), bone='head', k=.030, name='snout')
    h.ell(U(0, -272, 422), E3(113, 101, 52), bone='head', k=.026, name='chin')
    h.ell(U(0, -262, 505), E3(62, 88, 36), rot=(36, 0, 0), bone='head', k=.022, name='bridge')
    h.ell(U(NC), E3(*NR), bone='head', k=.014, both=True, name='nose.L')
    h.ell(U(DOME), E3(DR, DR, DR), bone='head', k=.003, both=True, name='dome.L')
    tt = math.radians(RT)
    h.disc(U(HC[0], HC[1] - 90 * math.sin(tt), RIM - 15 + 90 * math.cos(tt)), 190 * S, 90 * S, round=.004, axis=(0, -math.sin(tt), math.cos(tt)), bone='head', op='sub', k=.002, name='top')
    return h


def head(m):
    h = skull(); raw = h.build('head', Skin(BASE), tris=2400, face=False, voxel=.008); H = [raw]; F = lambda P, n=40: front(H, P, n); L = lambda *p: cast(H, p)
    mouth, tick, arc1, arc2, dip = F(MOUTH, 70), F(TICK, 16), F(ARC1, 34), F(ARC2, 34), F(DIP, 20)
    seams = [F([ARC1[-1], ARC2[-1]], 12), L((432, 372), (450, 420), (460, 462), (462, 478)), L((430, 458), (447, 450), (461, 440))]
    nos = F([(39, 452), (45, 460), (56, 467)], 14)
    ridge = arc1[0][2] / S - Z0
    riv = [L(q) for q in ((468, 418), (471, 467))]
    DC = DOME; f = unit(np.array((.40, -.915, .05))); a1 = unit(np.cross((0, 0, 1), f)); a2 = np.cross(f, a1)
    on = lambda a, q, o: np.array(DC) + f * o + (a1 * math.cos(math.radians(a)) + a2 * math.sin(math.radians(a))) * q
    arc = [on(*p) for p in ((240, 55, 16), (228, 60, 24), (205, 62, 26), (176, 62, 26), (148, 61, 28), (120, 60, 28), (92, 60, 24), (66, 59, 16), (44, 57, 4), (30, 54, -10))]
    AR = [4.5, 9.5, 12.5, 13.8, 14.5, 14.5, 14, 13, 10.5, 7]
    AC = catmull(np.c_[np.array(arc), AR], 40)
    def edges(ctx, cur):
        q = ctx.pos / S - (0, 0, Z0); x = np.abs(q[:, 0]); front_ = q[:, 1] < -190
        # 眉骨外面一圈线
        p = np.c_[x, q[:, 1:]]; dd = np.linalg.norm(p[:, None] - AC[None, :, :3], axis=2) - AC[None, :, 3]; e = dd.min(1)
        cur = mix(cur, DARK, (smoothstep(12, 2, e) * front_ * .4)[:, None]); cur = mix(cur, INK, (aa_mask((e - 3.).astype(np.float32), 1.) * front_)[:, None])
        # 圆筒口下面挂着的小牌子：上宽下窄，深色一框、里面一块更深的
        d = np.maximum((x - (26 + .36 * (q[:, 2] - 568))) * .94, 568 - q[:, 2])
        cur = np.where(((d < 0) & front_)[:, None], mix(cur, LIGHT, .35), cur)
        cur = mix(cur, DEEP, (aa_mask((np.abs(d) - 2.2).astype(np.float32), 1.) * front_)[:, None])
        cur = mix(cur, '#7a4a28', (aa_mask((d + 12).astype(np.float32), 1.) * front_)[:, None])
        cur = mix(cur, DEEP, (aa_mask((np.abs(d + 12) - 1.6).astype(np.float32), 1.) * front_)[:, None])
        cur = mix(cur, DEEP, (aa_mask((np.maximum(x - 1.8, np.maximum(ridge - q[:, 2], q[:, 2] - 568))).astype(np.float32), .8) * front_)[:, None])      # 额头正中一道竖缝
        # 后脑勺：正中一道竖缝、两边各一道弯缝
        back = q[:, 1] > -150
        cur = mix(cur, DEEP, (aa_mask((np.minimum(x, np.abs(x - 78 - .10 * (560 - q[:, 2]))) - 2.).astype(np.float32), 1.) * back)[:, None])
        # 腮帮子鼓起来的那条边：从眼角绕过脸颊到下巴后面，一条线
        e = egg(np.c_[x, q[:, 1:]], CHEEK, CHR)
        ed = np.linalg.norm(p - DC, axis=1) - DR; ok = (q[:, 1] > -262) & (q[:, 2] > 455) & (ed > 1)
        cur = mix(cur, DARK, (smoothstep(15, 3, e) * (e > .8) * ok * .45)[:, None])
        meet = (e < 11) & (ed < 11)                                                      # 两个鼓包挨着的地方只画一条线
        one = lambda v: smoothstep(.6, 1.6, v) * smoothstep(5.0, 3.8, v)
        cur = mix(cur, INK, np.where(meet, aa_mask((np.abs(e - ed) - 2.6).astype(np.float32), 1.2) * front_, np.maximum(one(e) * ok, one(ed) * front_))[:, None])
        # 鼻包后上方一弯线，两头收细
        v = p - NC; e = egg(p, NC, NR); k = (v / np.linalg.norm(v, axis=1, keepdims=True)) @ unit(np.array((.12, .62, .78)))
        return mix(cur, INK, aa_mask((np.abs(e - 4.2) - 2.3 * smoothstep(.30, .62, k)).astype(np.float32), .9)[:, None] * (k > .30)[:, None])
    def jaw(ctx):
        q = ctx.pos.astype(float) / S - (0, 0, Z0); v = (q - (0, -212, 462)) / np.array((178., 176., 96.)) ** 2; k = smoothstep(505, 455, q[:, 2])
        return ctx.nrm[:, 2] * (1 - k) * .6 + k * (v / np.linalg.norm(v, axis=1, keepdims=True))[:, 2] * .68 + k * .19
    skin = bronze(ink(seams, 2.2), flatink([dip], 1.7, LIGHT), flatink([arc1, arc2], 2.1), ink([mouth], 2.8, INK), ink([tick], 2.5, INK), drop(nos, 7.2, 3.2), edges,
                  rivets(np.vstack(riv), 6.) if all(len(r) for r in riv) else (lambda c, k: k),
                  shine(H, [((434, 519), (458, 507), 9)]), glint(F([(0, 494)]), 11, 4.5, (0, -.5, -.6)), up=jaw, streak=False, shade=.2)
    part = m.add(halved(h.build('head', skin, tris=1170, face=False, voxel=.008)))
    # 脸上的明暗按一个大圆球来（腮和嘴筒之间的沟里不再闪一块白）；鼻梁两边的沟里描边收细
    q = np.asarray(part.v, float) / S - (0, 0, Z0); big = unit((q - (0, -200, 470)) / np.array((178., 190., 110.)) ** 2); k = smoothstep(530, 480, q[:, 2]) * smoothstep(-150, -230, q[:, 1]) * .7
    part.n = unit(np.asarray(part.n, float) * (1 - k[:, None]) + big * k[:, None])
    part.line = 1 - .8 * smoothstep(42, 22, np.linalg.norm(np.c_[np.abs(q[:, 0]), q[:, 1:]] - (74, -285, 492), axis=1))
    # 眼睛：先借 kit 做出骨头和眨眼、挨打、晕倒的贴片，再把贴片铺到眼皮球上
    e = Clay(k=.002)
    e.ell(U(122, -205, 520), (74 * S, 74 * S, 74 * S), bone='head', both=True, name='dome.L')
    lidskin = bronze(base='#cb9f58')
    dome = e.build('eyeball', lidskin, tris=500, voxel=.012, face=False)
    face(m, dome, style='bead', at=U(0, -280, 518), size=(72 * S, 62 * S), gap=128 * S, iris='#8fd3d6', pupil='#2b5a62', rim=INK, mouth=None, cheek=None, skin_col='#cb9f58')
    eyes_paint(m, sleepy)
    dome_eyes(m, DC, DR, (.48, -.845, -.26), 48, 38)
    for p in m.parts:
        if p.name in ('eye.L', 'eye.R'):
            p.skin = lidskin
    # 眉骨：一道粗粗的分节的弯，从鼻梁边上起来、绕过眼皮、到太阳穴收细埋进头里
    ring = pipe(arc, AR, K=8, n=13, side=tuple(f), start=.3)
    cut = lambda u: sum(aa_mask((np.abs(u - q) - .0055).astype(np.float32), .003) for q in (.30, .50, .74))
    brow = loft('browlid.L', ring, bronze(lambda ctx, cur: mix(cur, DEEP, np.clip(cut(ctx.uv[:, 0]), 0, 1)[:, None]), base='#cb9f58'), 'head', cap=(False, False), dense=1.1); brow.line = np.interp(brow._u, [0, .1, .88, 1], [0, .85, .85, 0])
    add2(m, brow)
    well(m)
    lid(m)
    return part


# ---------- 腿 ----------
def talon(x, y, z, k, ln=54., r=14.5):
    """一根爪子的中线和粗细：根上圆、中间鼓、往下弯着收成一个钝尖"""
    f = unit(np.array((0, -.62, -.78))); a = np.array((x, y, z), float); dn = np.array((0, .10, -.99))
    return [a - f * 6, a + f * ln * .14 * k, a + f * ln * .42 * k + (0, -2, 0), a + f * ln * .70 * k + dn * 3, a + f * ln * .90 * k + dn * 8, a + f * ln * .97 * k + dn * 11], [r * .62, r * .98, r * 1.02, r * .76, r * .40, 0]


def claws(P, bone, name, ln=54., K=6):
    """一排爪子"""
    skin = clawskin(P); ps = [loft(name, pipe(*talon(*p, ln), K=K, start=math.pi / 2), skin, bone, cap=(False, False), dense=.9) for p in P]
    for p in ps:
        p.line = np.interp(p._u, [0, .75, 1], [.8, .8, .35])                 # 尖上描边收细，不起毛刺
    return merge(name, ps)


def around(P, ln=54., w=2.6):
    """脚面上沿着每根爪子的根描一圈深线"""
    T = []
    for p in P:
        c, r = talon(*p, ln); T.append(catmull(np.c_[np.array(c), r], 24))
    def layer(ctx, cur):
        q = (ctx.pos / S - (0, 0, Z0)) * 1.; q[:, 0] = np.abs(q[:, 0]); e = np.full(len(q), 99.)
        for c in T:
            e = np.minimum(e, (np.linalg.norm(q[:, None] - c[None, :, :3], axis=2) - c[None, :, 3]).min(1))
        return mix(cur, INK, aa_mask((e - w).astype(np.float32), 1.)[:, None])
    return layer


def bands(*us, w=.010):
    """管子上绕一圈的缝：us 是沿管子的位置 0..1"""
    return lambda c, k: mix(k, DEEP, np.clip(sum(aa_mask((np.abs(c.uv[:, 0] - u) - w).astype(np.float32), .005) for u in us), 0, 1)[:, None])


def clawskin(P):
    """爪子的颜色：深一点的铜，前面一道亮，根上和两根之间压暗"""
    X0 = np.array([p[0] for p in P], float)
    def paint(ctx, cur):
        q = ctx.pos / S - (0, 0, Z0); x = np.abs(q[:, 0]); d = x[:, None] - X0; i = np.argmin(np.abs(d), 1); e = d[np.arange(len(x)), i]; u = ctx.uv[:, 0]
        cur = mix(cur, DARK, (smoothstep(9, 14, np.abs(e)) * .55)[:, None])
        cur = mix(cur, LIGHT, (aa_mask((np.abs(e + 4) - 2.6).astype(np.float32), 1.2) * smoothstep(.30, .40, u) * smoothstep(.78, .66, u) * (ctx.nrm[:, 1] < .1) * .8)[:, None])
        return cur
    return bronze(paint, base='#b3854a', streak=False)


CAP = (134., -59., 347.)                                   # 肩上圆球罩的球心


def fore(m):
    """前腿：肩上扣着一只圆球罩、上臂从罩子底下伸出来、肘上一道深色的环（环上一颗大螺栓）、往前伸的小臂、三根圆头爪"""
    A, E, F_ = np.array((134., -61., 356.)), np.array((134., -80., 271.)), np.array((82., -64., 184.))
    b = 'leg.fl'; m.bone(b, 'body', U(A), U(F_), both=True)
    d = unit(E - A); K = 12
    # 肩上的圆球罩：开口朝前、朝外、朝下，手臂从开口里伸出来
    ax = unit(np.array((.50, -.65, -.56))); sd = unit(np.cross(ax, (0, 0, 1))); fr = np.cross(ax, sd); C0 = np.array(CAP)
    cap = []
    for th, r in ((4, 1.), (38, 1.), (70, 1.), (97, 1.), (117, 1.), (120, .84)):
        th = math.radians(th); o = -math.cos(th) * 70 * r; q = math.sin(th) * 70 * r
        cap.append([C0 + (ax * o + (sd * math.cos(t) + fr * math.sin(t)) * q) * (.96, .96, 1.12) for t in np.arange(14) * math.pi / 7])
    def lip(c, k):                                           # 开口一圈：亮边、深线、里面暗下去
        u = np.interp(c.uv[:, 0] * 5, (0, 1, 2, 3, 4, 5), (0, 1.2, 2.5, 3.7, 5, 6))
        k = np.where((u > 5.03)[:, None], mix(rgb('#8f5f36')[None], rgb('#6b4325')[None], smoothstep(5.3, 5.9, u)[:, None]), k)
        k = mix(k, LIGHT, (aa_mask((np.abs(u - 4.74) - .11).astype(np.float32), .04) * .8)[:, None])
        k = mix(k, INK, aa_mask((np.abs(u - 5.0) - .075).astype(np.float32), .03)[:, None])
        return mix(k, DEEP, (aa_mask((np.abs(np.sin((c.uv[:, 1] - .30) * math.pi)) * 70 - 2.2).astype(np.float32), 1.) * (u < 4.95) * (u > 1.2))[:, None])
    add2(m, loft('ball.L', cap, bronze(lip), b, cap=(False, False), hard=(4,), ref=(0, 1, 2, 3), dense=1.05))
    arm = pipe([A + ax * 8 + (4, 4, 34), A + ax * 14 + (5, 0, 6), A + d * 40 + ax * 4 + (1, 0, 0), E + d * 2], [40, 51, 47.5, 42.5], K=K, start=.6)
    raw = [loft('arm.L', arm, Skin(BASE), b, cap=(False, True))]
    def under(ctx, cur):                                     # 手臂从罩子口伸出来的地方：一弯褐色的影子，外面一道深线
        q = (ctx.pos / S - (0, 0, Z0)) * 1.; q[:, 0] = np.abs(q[:, 0]); t = ((q - C0) / (.96, .96, 1.12)) @ ax
        cur = mix(cur, '#85532d', aa_mask((t - 47).astype(np.float32), 1.)[:, None])
        return mix(cur, INK, aa_mask((np.abs(t - 48) - 2.2).astype(np.float32), 1.)[:, None])
    add2(m, loft('arm.L', arm, bronze(shine(raw, [((533, 676), (529, 716), 8)], amt=.75), under, z=(250, 284)), b, cap=(False, False), dense=.9))
    # 肘上的环：比上臂、小臂都深，两边各一道线
    g = unit(F_ - E); e0, e1 = E - d * 5, E + g * 13
    ring = pipe([e0 - d * 1, e0, e1, e1 + g], [37, 47.5, 47.5, 40], K=K, start=.6)
    def elbow(ctx, cur):
        u = ctx.uv[:, 0]; n = ctx.nrm * 1.; n[:, 0] = np.abs(n[:, 0])
        cur = mix(cur, '#a8733f', (smoothstep(.62, .80, n @ unit(np.array((.46, -.50, .72)))) * .8)[:, None])
        return mix(cur, INK, aa_mask((np.abs(np.minimum(u, 1 - u) - 1 / 3) - .05).astype(np.float32), .025)[:, None])
    add2(m, loft('elbow.L', ring, bronze(elbow, base='#7b4c2a', streak=False), b, cap=(False, False), line=.6, dense=.8))
    c0 = F_ + (0, -16, 3); P = [(c0[0] + dx, c0[1] + dy, c0[2], k) for dx, dy, k in ((-26, 1, .94), (0, -7, 1.03), (25, 9, .97))]
    fo = pipe([e1 - g * 2, e1 + g * 1, E + g * 38, F_ - g * 24, F_ - g * 1, F_ + g * 9, F_ + g * 14], [40, 49, 48.5, 44, 36, 25, 13], K=13, start=.6)
    raw = [loft('fore.L', fo, Skin(BASE), b, cap=(False, True))]
    add2(m, loft('fore.L', fo, bronze(shine(raw, [((512, 752), (497, 800), 8)], amt=.75), bands(.42, w=.009), around(P), lambda c, k: mix(mix(k, LIGHT, (aa_mask((np.abs(c.uv[:, 0] - .205) - .016).astype(np.float32), .008) * .6)[:, None]), INK, aa_mask((c.uv[:, 0] - .172).astype(np.float32), .006)[:, None]), z=(168, 208)),
                 b, cap=(False, True), hard=(1,), dense=.9))
    add2(m, claws(P, b, 'clawf.L'))
    nx = unit(np.array((1., -.35, .05)))
    add2(m, [bolt('bolt1.L', A + d * 17 + ax * 9 + nx * 53, nx, 15.5, 8, b), bolt('bolt2.L', (e0 + e1) / 2 + nx * 45 + (0, 2, -2), nx, 19., 11, b)])


def bolt(name, c, n, r, h, bone, K=10):
    """圆头螺栓：矮圆柱，面上一圈深线、中间一颗芯"""
    n = unit(np.asarray(n, float)); a = unit(np.cross(n, (0, 0, 1))); b = np.cross(n, a); c = np.asarray(c, float)
    ring = lambda q, d: [c + n * d + (a * math.cos(t) + b * math.sin(t)) * q for t in np.arange(K) * 2 * math.pi / K]
    def paint(ctx, cur):
        q = (ctx.pos / S - (0, 0, Z0)) * 1.; q[:, 0] = np.abs(q[:, 0]); v = q - c; v = v - (v @ n)[:, None] * n; d = np.linalg.norm(v, axis=1)
        cur = mix(cur, '#8d5d32', aa_mask((d - r * .56).astype(np.float32), 1.)[:, None])
        cur = mix(cur, INK, aa_mask((np.abs(d - r * .56) - 1.5).astype(np.float32), .9)[:, None])
        cur = mix(cur, '#d9b06a', aa_mask((np.linalg.norm(v - (a * -.10 + b * .10) * r, axis=1) - r * .24).astype(np.float32), .9)[:, None])
        return mix(cur, INK, aa_mask((r * .93 - d).astype(np.float32), .9)[:, None])
    return loft(name, [ring(r * 1.02, -h * .8), ring(r * 1.02, h * .55), ring(r * .84, h)], bronze(paint, base='#d0a159', streak=False), bone, cap=(False, True), line=.6, dense=1.)


def hind(m):
    """后腿：一只大圆鼓当大腿，鼓面上一个圆坑、坑里一只齿轮；前下方一块扁圆的膝盖盖子；下面一截脚脖子，再一只往前伸的脚、三根爪"""
    D = np.array((164., 192., 292.)); b = 'leg.bl'
    m.bone(b, 'body', U(D), U(80, 280, 122), both=True)
    shape = lambda skin: ball('drum.L', D, (66, 112, 113), skin, b, K=20, M=(-52, -8, 30, 60, 90), dense=1.)          # 里侧收进肚子里：从底下看不到空壳
    raw = shape(Skin(BASE))
    sp = [(664, 640), (674, 657), (708, 663), (742, 672), (743, 706), (778, 737), (812, 702)]; step = np.vstack([cast([raw], [sp[i], sp[i + 1]], 10) for i in range(len(sp) - 1)])      # 折线，拐角是直的
    nrm = lambda p: unit((p - D) / np.array((66., 112., 113.)) ** 2)
    G = cast([raw], [(787, 658)], 1)[0] / S - (0, 0, Z0); gn = nrm(G); KN = cast([raw], [(700, 772)], 1)[0] / S - (0, 0, Z0); kn = nrm(KN)
    ka = unit(np.cross((0, 0, 1), kn)); ka = -ka if ka[1] < 0 else ka; kb = np.cross(kn, ka); kb = -kb if kb[2] < 0 else kb
    t = math.radians(-20); ka, kb = ka * math.cos(t) + kb * math.sin(t), kb * math.cos(t) - ka * math.sin(t)
    def paint(ctx, cur):
        q = (ctx.pos / S - (0, 0, Z0)) * 1.; q[:, 0] = np.abs(q[:, 0]); v = q - G; d = np.linalg.norm(v - (v @ gn)[:, None] * gn * .6, axis=1); ok = q[:, 0] > 170
        cur = mix(cur, INK, (aa_mask((d - 42.5).astype(np.float32), 1.) * ok)[:, None])
        cur = mix(cur, '#7a4b28', (aa_mask((d - 38.5).astype(np.float32), 1.) * ok)[:, None])
        cur = mix(cur, '#5a3519', (aa_mask((d - 35.5).astype(np.float32), 1.) * ok * (v[:, 2] > d * .25))[:, None])      # 坑的上沿：影子
        v = q - KN; e = np.hypot((v @ ka) / 39, (v @ kb) / 28)
        cur = mix(cur, MID, (aa_mask(((e - 1.) * 32).astype(np.float32), 1.) * ((v @ kn) > -13))[:, None])
        return mix(cur, INK, (aa_mask((np.abs(e - 1.) * 32 - 2.4).astype(np.float32), 1.) * ((v @ kn) > -13))[:, None])
    add2(m, shape(bronze(shine([raw], [((748, 590), (716, 638), 9), ((702, 676), (697, 706), 4)]), ink([step], 2.4), paint, z=(186, 240), streak=False)))
    m.add(gear(tuple(U(G - gn * 3)), tuple(gn), size=62 * S, teeth=10, col='#b98a4a', dark='#5d3a1e', bone=b, name='gear.L', sink=.30, thick=9 * S, hole=.34, depth=.20, line=.2), both=True)
    # 膝盖盖子：扁扁的一片扁圆，平贴着大腿
    lay = lambda p: D + (p - D) / np.linalg.norm((p - D) / np.array((66., 112., 113.)))                   # 贴到大腿的弧面上
    lay2 = lambda p, h: (lay(p) * .75 + p * .25 if h > 0 else lay(p)) + kn * h
    disc = [[lay2(KN + (ka * 38 * math.cos(q) + kb * 27 * math.sin(q)) * r, h) for q in np.arange(16) * math.pi / 8] for r, h in ((1.02, -4), (1., 3.5), (.86, 7.5), (0, 9.5))]
    def kpaint(c, k):
        q = (c.pos / S - (0, 0, Z0)) * 1.; q[:, 0] = np.abs(q[:, 0]); v = q - KN; e = np.hypot((v @ ka) / 38, (v @ kb) / 27)
        k = mix(k, LIGHT, (aa_mask((np.abs(e - .76) - .045).astype(np.float32), .03) * ((v @ kb) > 0) * .8)[:, None])
        return mix(k, INK, aa_mask((np.abs(e - .93) * 32 - 1.3).astype(np.float32), .8)[:, None])
    add2(m, loft('knee.L', disc, bronze(kpaint, base='#b5844a', streak=False), b, cap=(False, False), dense=.9, line=.5))
    # 脚脖子（从大腿底下往后伸，末了一圈箍）和往前伸的脚
    an = pipe([(146, 196, 226), (120, 240, 196), (98, 280, 171), (92, 296, 159)], [42, 42, 39, 29], K=10, start=.6)
    p = loft('ankle.L', an, bronze(bands(.62, w=.014), z=(140, 196)), b, cap=(False, True), dense=.8); p.line = np.interp(p._u, [0, .5, .75, 1], [1, 1, 0, 0]); add2(m, p)
    P = [(74 + dx, 230 + dy, 113, k) for dx, dy, k in ((-26, 2, .92), (0, -5, 1.03), (25, 9, .97))]
    ft = pipe([(88, 319, 162), (86, 311, 157), (81, 284, 139), (75, 248, 119), (74, 230, 111), (73, 224, 108)], [13, 25, 34, 33.5, 24, 13], K=12, start=.6)
    raw = [loft('foot.L', ft, Skin(BASE), b)]
    add2(m, loft('foot.L', ft, bronze(bands(.52, w=.013), around(P, 50.), shine(raw, [((742, 836), (766, 806), 6)], amt=.7), z=(92, 124)), b, cap=(True, True), dense=.9))
    add2(m, claws(P, b, 'clawb.L', ln=50.))


# ---------- 翅膀 ----------
def lean(p, k=.13):
    """整只翅膀往后收：离身子越远越靠后"""
    p = np.array(p, float); q = max(p[0] - 180, 0); p += (-q * .02, q * k, q * .015)
    return p


def wings(m):
    """水晶叶子：里面一丛贴着头后面张开，外面一丛长在两根细细的水晶梗上；里面的跟翅根走，外面的跟翅尖走"""
    root, elbow, tip = lean((160, -182, 596)), lean((300, -165, 700)), lean((500, -80, 880))
    m.bone('wing.L', 'head', U(root), U(elbow), both=True)          # 翅膀长在太阳穴上：头一转就得跟着走，挂在身子上会脱开
    m.bone('wing.tipL', 'wing.L', U(elbow), U(tip))
    m.bone('wing.tipR', 'wing.R', mirror(U(elbow)), mirror(U(tip)))
    fA, fB = (.66, -.70, .28), (.12, -.96, .24)                      # 相邻的叶子一片朝外、一片朝前：从侧面看也是面，不是刀背
    Lf = lambda a, b, w, f: (lean(a), lean(b), w, f)
    inner = [Lf((160, -196, 628), (260, -165, 750), 23, fB), Lf((180, -196, 606), (330, -169, 704), 27, fA), Lf((166, -164, 580), (370, -177, 602), 24, fA),
             Lf((166, -158, 560), (304, -178, 520), 17, fA), Lf((272, -170, 602), (372, -178, 656), 14, fB)]
    outer = [Lf((276, -166, 696), (326, -138, 794), 18, fA), Lf((280, -98, 713), (311, -18, 840), 21, fB), Lf((352, -132, 730), (526, -71, 893), 34, fA),
             Lf((386, -160, 694), (556, -104, 766), 28, fB), Lf((330, -160, 688), (412, -132, 737), 14, fA), Lf((334, -152, 646), (440, -124, 640), 12, fB)]
    add2(m, leaves('crystal.L', inner, 'wing.L'))
    c2 = leaves('crystal2.L', outer, 'wing.tipL', seed=3); c3 = c2.mirrored(bone='wing.tipR'); c3._flat = c2._flat; m.parts += [c2, c3]
    # 翅根：一只暗铜齿轮，半埋在头侧面；细梗是淡紫灰的水晶
    m.add(gear(tuple(U(130, -163, 588)), (.93, .16, .30), size=74 * S, teeth=9, col='#8d6033', dark='#4d2f18', bone='head', name='hub.L', sink=.45, thick=20 * S, hole=.30, depth=.22, line=.1), both=True)
    st = Skin('#b9b3cf', lambda c, k: mix(k, '#8f89ad', smoothstep(.2, -.3, c.nrm[:, 2])[:, None]), shade=0, glow=.2)
    rods = [loft('rod', pipe([lean(p) for p in q], r, K=3), st, 'wing.L', line=.35, dense=.4)
            for q, r in (([(150, -184, 600), (274, -153, 702), (400, -120, 790)], [4.4, 3.4, 2.2]),
                         ([(152, -180, 594), (282, -170, 660), (430, -146, 728)], [4.4, 3.4, 2.2]))]
    # 离得远的叶子：各有一根细枝连过来
    rods += [loft('rod', pipe([lean(p) for p in q], [2.8, 2.2], K=3), st, 'wing.L', cap=(False, False), line=.3, dense=.4)
             for q in ([(276, -152, 703), (285, -86, 731)], [(300, -167, 668), (350, -148, 645)], [(282, -170, 660), (300, -174, 612)])]
    r = merge('rod.L', rods)
    x = r.v[:, 0] / S; k = np.where((r.v[:, 1] / S > -120) & (x < 330), 1., smoothstep(270, 330, x))
    r.bone = None; r.w = {'wing.L': 1 - k, 'wing.tipL': k}
    r2 = r.mirrored(); r2.w = {'wing.R': 1 - k, 'wing.tipR': k}; r2._flat = r._flat; m.parts += [r, r2]


# ---------- 钥匙 ----------
def key(m):
    """上弦的钥匙：一根轴，一块平平的「8」字板，板上两个圆孔"""
    d = unit(np.array((0, .94, .34))); base = np.array((0., 432., 420.)); ac = np.array((.56, .25, -.79)); ac = unit(ac - d * (ac @ d)); nn = np.cross(ac, d)
    m.add(loft('keystem', pipe([base - d * 24, base + d * 26, base + d * 29, base + d * 128], [25, 23, 13.5, 12.5], K=10, start=.5),
               bronze(lambda c, k: mix(k, DEEP, np.clip(aa_mask((np.abs(c.uv[:, 0] - .84) - .014).astype(np.float32), .008), 0, 1)[:, None]), base='#c39c5b'), 'body', cap=(False, True), dense=.8))
    mid = base + d * 156; R, rh, sep, h, wst = 42., 16., 45., 8.5, 20.; V, N, F, fl, uv = [], [], [], [], []
    def quad(P, Q, n, u):
        k = len(V); g = np.cross(P[1] - P[0], P[2] - P[0]); o = list(range(4)) if g @ (sum(n) / 4) > 0 else [3, 2, 1, 0]
        for i in o: V.append(P[i]); N.append(unit(n[i])); fl.append(Q[i]); uv.append((u[i], .5))
        F.append([k, k + 1, k + 2, k + 3])
    for s in (1, -1):
        o = mid + ac * s * sep; e = lambda x, y: o + ac * s * x + d * y
        t = np.radians(np.linspace(-128, 128, 14)); out = [(R * math.cos(a), R * math.sin(a)) for a in t] + [(-sep + 6, wst + 3), (-sep, wst), (-sep, 0), (-sep, -wst), (-sep + 6, -wst - 3)]
        n = len(out); hole = [(rh * math.cos(a), rh * math.sin(a)) for a in (math.atan2(y, x) for x, y in out)]
        fx = lambda p: np.array(((s * sep + s * p[0]), p[1])) * S
        for i in range(n):
            j = (i + 1) % n; a, b_, c, g = out[i], out[j], hole[j], hole[i]
            for q in (-1, 1):
                quad([U(e(*p) + nn * h * q) for p in (a, b_, c, g)], [fx(p) for p in (a, b_, c, g)], [nn * q] * 4, (1, 1, 0, 0))
            for (p0, p1, sg, x0) in ((a, b_, 1, .13), (g, c, -1, .16)):
                if sg > 0 and p0[0] <= -sep and p1[0] <= -sep:
                    continue
                mv = lambda p: ac * s * p[0] * sg + d * p[1] * sg; l0 = math.atan2(p0[1], p0[0]) * (R if sg > 0 else rh) * S; l1 = l0 + math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * S
                quad([U(e(*p0) - nn * h), U(e(*p1) - nn * h), U(e(*p1) + nn * h), U(e(*p0) + nn * h)], [(x0, l0), (x0, l1), (x0 + 2 * h * S, l1), (x0 + 2 * h * S, l0)], [mv(p0), mv(p1), mv(p1), mv(p0)], (2, 2, 2, 2))
    def paint(ctx, cur):
        q = ctx.pos / S - (0, 0, Z0) - mid; x, y = q @ ac, q @ d; r = np.hypot(np.abs(x) - sep, y); face = ctx.uv[:, 0] < 1.5
        cur = mix(cur, LIGHT, (aa_mask((np.abs(r - R + 6) - 1.8).astype(np.float32), 1.) * face * (np.abs(x) > 14) * .8)[:, None])
        cur = mix(cur, INK, (aa_mask((np.abs(r - rh) - 1.8).astype(np.float32), 1.) * face)[:, None])
        return mix(cur, DARK, ((~face) * (r < rh + 4) * .8)[:, None])
    p = Part('keyring', np.array(V), F, bronze(paint, base='#c39c5b', shade=.35, streak=False), bone='body', n=np.array(N), uv=np.array(uv, float), dense=.9)
    p._flat = np.array(fl); m.add(weld(p))


# ---------- 身子 ----------
# 尾巴接着身子的锥往后伸，再卷到肚子底下（中线 y, z 和粗细，外沿照原画）
TAIL = [(0, 324, 338, 121), (0, 345, 332, 118), (0, 405, 316, 101), (0, 463, 292, 88), (0, 512, 254, 78), (0, 549, 204, 66), (0, 567, 150, 58.5), (0, 566, 97, 50), (0, 541, 44, 39), (0, 474, 0, 31), (0, 394, -14, 26),
        (0, 304, -9, 23), (0, 231, 13, 20.5), (0, 174, 55, 15.5), (0, 130, 107, 5)]
TAIL_R = [p[3] for p in TAIL]; TAIL = [p[:3] for p in TAIL]


def barrel_rings():
    """身子一圈圈：中线 y, z，往后仰几度，半宽，半高。大腿后面收成一个锥，直接接到尾巴里"""
    P = [(-103, 432, 40, 146, 122), (-98, 425, 39, 160, 139), (-80, 394, 31, 170, 172), (-36, 369, 17, 172, 190), (36, 361, 7, 169, 196), (110, 362, 1, 167, 198),
         (185, 361, -3, 165, 198), (240, 355, -1, 158, 190), (283, 352, 5, 147, 171), (312, 345, 12, 135, 148), (338, 335, 17, 125, 130), (345, 332.6, 18, 123, 127), (346, 332, 18, 106, 110)]
    return P


FINE = (0, 1, 2, 2.5, 3, 4, 6, 7, 8, 9, 10, 11, 12)               # 实际做出来的圈：胸口下面弯得急，多一圈


def barrel(P, K=24):
    Q = catmull(np.array(P, float), 12 * (len(P) - 1) + 1)
    return [oval((0, Q[int(round(u * 12))][0], Q[int(round(u * 12))][1]), Q[int(round(u * 12))][2], *Q[int(round(u * 12))][3:], K) for u in FINE]


def build():
    m = Mon('wishstar', tex_size=1024, gait='float', hover=.14, habit='look', energy=.75, heaviness=.9, attack_style='lunge')
    m.bone('body', None, U(0, 60, 180), U(0, 10, 470))
    m.bone('head', 'body', U(0, -110, 440), U(0, -200, 650))
    path = Path([tuple(U(p)) for p in TAIL])
    bones = path.chain(m, 'tail', .05, 1., 3, parent='body')

    P = barrel_rings(); rings = barrel(P)
    raw = loft('body', rings, Skin(BASE), 'body', cap=(False, False))
    B = [raw]; L = lambda *p: cast(B, p)
    mu = len(P) - 1.
    # 板缝：绕身子一整圈的三道，在原画上一点一点打到身子上量的（离背脊几度 → 第几圈）；越往下越靠前
    SA = lambda a: np.interp(a, (5, 25, 59, 74, 90, 112, 135, 180), (4.38, 3.85, 2.76, 2.20, 2.25, 2.9, 3.3, 3.45))
    SB = lambda a: np.interp(a, (5, 21, 60, 86, 114, 180), (5.55, 5.33, 4.52, 4.27, 4.07, 3.95))
    SC = lambda a: np.interp(a, (5, 30, 59, 74, 110, 180), (7.55, 7.2, 6.72, 6.47, 6.3, 6.25))
    ey = np.array([p[0] for p in P], float)
    Pp = np.array(P, float); Q_ = catmull(Pp, 361)
    def loop(f):                                                # 一道绕身子的缝 → 表面上一条圆滑的线（+X 那半边）
        A_ = np.linspace(0, 180, 73); q = [_on(P, float(f(a)), a) for a in A_]; C = np.array([U(p) for p in q])
        for _ in range(14):
            C[1:-1] = C[1:-1] * .5 + (C[:-2] + C[2:]) * .25
        return C
    LINES = [loop(f) for f in (SA, SB, SC, lambda a: 10.75)]
    def seams(ctx, cur):
        u, v = np.interp(ctx.uv[:, 0], np.linspace(0, 1, len(FINE)), FINE), ctx.uv[:, 1]; X = ctx.pos.astype(float) * 1.; X[:, 0] = np.abs(X[:, 0])
        a = np.abs(v - .5) * 360                       # a：0 = 背脊，180 = 肚皮正中
        sA, sB, sC = SA(a), SB(a), SC(a)
        step = np.maximum(np.interp(u, np.arange(len(P)), np.gradient(ey)), 12)
        def line(d, w=2.4, ok=True, col=DEEP):
            nonlocal cur
            cur = mix(cur, col, (aa_mask((np.abs(d) - w).astype(np.float32), 1.) * ok)[:, None])
        # 每块板后沿亮一点、缝后面压暗一条
        for c in LINES:
            d = near2(X, c) / S
            cur = mix(cur, DARK, (smoothstep(13, 2, d) * (d > 0) * .4)[:, None])
            cur = mix(cur, LIGHT, (aa_mask((np.abs(d + 5.5) - 1.8).astype(np.float32), 1.) * .8 * (a < 125))[:, None])
            line(d, 2.7, col=INK)
        r = 165 * math.pi / 180
        # 中间两块板上一道长长的亮（两头圆），靠近肚子一截发褐；后面收窄的地方不画亮条
        g = np.minimum.reduce([np.abs(u - q) * step for q in (sA, sB, sC)]); w_ = smoothstep(6, 18, g) * (u > 1.2) * (u < sC)
        cur = mix(cur, LIGHT, (smoothstep(15, 10, np.abs(a - 40)) * w_ * .75)[:, None]); cur = mix(cur, SHINE, (smoothstep(5.5, 3.5, np.abs(a - 37)) * w_ * .8)[:, None])
        cur = mix(cur, MID, (smoothstep(98, 112, a + 14 * (u > sB)) * np.where(u > sA, .75, .30))[:, None]); cur = mix(cur, DARK, (smoothstep(146, 158, a) * .5 * (u > sA))[:, None])
        cur = mix(cur, MID, (smoothstep(56, 78, a) * (u > sC) * .55)[:, None])
        line((a - 80) * r, 2.4, (u > sB) & (u < sC)); line((a - 114) * r, 2.4, (u > sA) & (u < sB)); line((a - 104) * r, 2.4, (u > sC))
        line((a - 128) * r, 2.4, (u > 1.5) & (u < sA)); line((a - 180) * r, 2.4, (u > 1.0) & (u < 9.5)); line((a - 62) * r, 2.4, (u > .9) & (u < sA) & (a < 120))
        line((u - 1.) * 12, 2., True)
        return cur
    # 侧面、胸口印着的齿轮：在每只齿轮自己那块切平面上画，从正前方、斜前方看都是圆的
    gc = [L(q)[0] for q in ((622, 575), (643, 533), (440, 702), (432, 746))]
    GN = []
    for g_ in gc:
        i = np.argsort(np.linalg.norm(raw.v - g_, axis=1))[:6]; GN.append(unit(raw.n[i].mean(0)))
    GEARS = [(gc[0], GN[0], 34, 10, '#84552b'), (gc[1], GN[1], 19, 8, '#84552b'), (gc[2], GN[2], 20, 8, '#7f4f27'), (gc[3], GN[3], 31, 10, '#7f4f27')]
    def gears(ctx, cur):
        from kit.paint import _sd_poly2d
        q = ctx.pos.astype(float) * 1.; q[:, 0] = np.abs(q[:, 0])
        for (c, n, r, t, col) in GEARS:
            e1 = unit(np.cross((0, 0, 1), n)); e2 = np.cross(n, e1); v = (q - c) / S; h = v @ n; a_, b_ = v @ e1, v @ e2
            k = np.linalg.norm(v, axis=1) / np.maximum(np.hypot(a_, b_), 1e-6); k = np.minimum(k, 1.35); a_, b_ = a_ * k, b_ * k; ok = np.abs(h) < 40
            d = np.hypot(a_, b_); g = np.asarray(_sd_poly2d(a_.astype(np.float32), b_.astype(np.float32), gear_poly(r, t)), float)
            sd = np.maximum(g, -np.maximum(d - r * .56, r * .36 - d)); sd = np.maximum(sd, r * .16 - d)
            cur = mix(cur, col, (aa_mask(sd.astype(np.float32), .9) * ok * .92)[:, None])
        return cur
    ang = lambda u, a: _on(Q_, u * 360 / mu, a) if 2 < u < 3 else _on(P, u, a)
    rv = [ang(SB(a) + .24, a) for a in (22, 68, 88, 130, 152)] + [ang(SC(a) - .24, a) for a in (22, 62)] + [ang(SC(a) + .30, a) for a in (22, 52, 100, 128)] + \
         [ang(SA(a) - .18, a) for a in (30, 142)] + [ang(SB(a) - .2, a) for a in (132,)] + [ang(1.6, a) for a in (169,)] + [ang(10.2, a) for a in (24, 58, 92)]
    skin = bronze(seams, gears, contact(CAP, (67, 67, 78), w=4.6), contact((164, 192, 292), (66, 112, 113), w=4.6), rivets(np.array([U(p) for p in rv]), 6.6), z=(165, 300))
    body = loft('body', rings, skin, 'body', cap=(False, False), dense=1., fold=True, hard=(len(FINE) - 2,), ref=tuple(range(1, len(FINE) - 3))); m.add(body)
    # 脖子：四圈叠着的暗铜环
    nk = []
    for i in range(6):
        t = i / 5; g = 1. if i % 2 == 0 else .95
        nk.append(oval((0, -84 - 78 * t, 418 + 60 * t), 40, (142 - 12 * t) * g, (134 - 16 * t) * g, 18))
    bw = lambda p: smoothstep(.45, 1., p._u)
    neck = loft('neck', nk, Skin('#5f3d22', lambda c, k: mix(k, '#8c6036', (smoothstep(.2, .8, c.nrm[:, 2]) * .8)[:, None]),
                                 lambda c, k: mix(k, INK, aa_mask((np.abs((c.uv[:, 0] * 4 + .5) % 1 - .5) - .08).astype(np.float32), .04)[:, None]), shade=.7), None, cap=(False, False), dense=.8, fold=True)
    k = bw(neck); neck.w = {'body': 1 - k, 'head': k}; m.add(neck)
    head(m); fore(m); hind(m); wings(m); key(m)
    # 尾巴：一节节套着的铜环，一道纵缝、每道环缝旁边两颗铆钉
    n = 7; ts = np.linspace(0, 1, 22); M_ = len(ts)
    rr = np.interp(ts, np.linspace(0, 1, 200), catmull(np.array(TAIL_R, float)[:, None], 200)[:, 0]); rr[-1] = 3
    C = np.array([path.at(t) for t in ts]) / S - (0, 0, Z0)
    tr = pipe(C, rr, K=12, start=-math.pi / 2)
    seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    CUT = [.165, .30, .43, .56, .69, .82, .93]
    def tpaint(ctx, cur):
        t = ctx.uv[:, 0]; v = ctx.uv[:, 1]; s = np.interp(t, ts, seg)
        a = np.minimum(v, 1 - v)                                                           # a：离尾巴外侧多远（0 外，.5 里）
        rad = np.interp(t, ts, rr) * 2 * math.pi
        cur = mix(cur, MID, (smoothstep(.25, .33, a) * .8)[:, None]); cur = mix(cur, DARK, (smoothstep(.36, .46, a) * .7)[:, None])
        cur = mix(cur, LIGHT, (smoothstep(.050, .032, np.abs(a - .10)) * .7 * smoothstep(.10, .16, t) * (t < .93))[:, None])
        cur = mix(cur, DEEP, aa_mask((np.abs(a - .315) * rad - 2.0).astype(np.float32), 1.)[:, None])          # 纵缝：靠里三分之一
        for c in CUT:
            d = s - np.interp(c, ts, seg)
            cur = mix(cur, DARK, (smoothstep(12, 2, d) * (d > 0) * .45)[:, None]); cur = mix(cur, LIGHT, (aa_mask((np.abs(d + 5.5) - 1.7).astype(np.float32), 1.) * .7 * (a < .3))[:, None])
            cur = mix(cur, INK, aa_mask((np.abs(d) - 2.4).astype(np.float32), 1.)[:, None])
            for v0 in (.10, .245):
                e = np.hypot((a - v0) * rad, d - 15); k = np.interp(c, ts, rr) / 60; k = min(max(k, .6), 1.)
                cur = mix(cur, DEEP, aa_mask((e - 6.4 * k).astype(np.float32), 1.)[:, None]); cur = mix(cur, LIGHT, aa_mask((e - 3.2 * k).astype(np.float32), 1.)[:, None])
        return cur
    tail = loft('tail', tr, bronze(tpaint), None, cap=(False, True), dense=.9, fold=True)
    tail.w = _tail_w(tail._u, bones); m.add(tail)
    # 背脊两颗、尾背三颗水晶
    def spike(name, t0, ln, wd, bone, on='b', back=.35, tipx=0.):
        if on == 'b':
            c = np.array(_on(P, t0, 0.)); nn = unit(np.array((0, back, 1.)))
        else:
            c0 = np.array(path.at(t0)) / S - (0, 0, Z0); c1 = np.array(path.at(t0 + .02)) / S - (0, 0, Z0); tg = unit(c1 - c0)
            nn = np.cross(tg, (1, 0, 0)); nn = nn if nn @ (c0 - (0, 330, 120)) > 0 else -nn
            c = c0 + nn * np.interp(t0, ts, rr) * .96; nn = unit(nn - tg * .30)
        m.add(gem(name, c, nn, ln, wd, bone, seed=len(m.parts), tip=(0, tipx)))
        return c, nn
    c, nn = spike('spine0', 7.2, 88, 27, 'body', back=.42, tipx=.25)
    m.add(coin('socket', c - nn * 4, unit(np.array((0, .10, 1.))), 34, 9, 'body', K=14, base='#b98a4b', mark=False))
    spike('spine1', 9.3, 66, 19, 'body', back=.70, tipx=.2)
    for i, (t0, ln, wd) in enumerate(((.215, 80, 24), (.30, 68, 21), (.385, 56, 18))):
        spike(f'spike{i}', t0, ln, wd, bones[min(int(t0 * 3), 2)], 't')

    face_dense(m, eye=2.4, lids=1.2)
    hug_eyes(m, .96, .95)
    lift_lids(m)
    thin_decals(m)
    skirt_eyes(m)
    unfold(m)

    # 飞：水晶翅膀放平了扇；滑翔：张着不动
    def air(flap):
        def fn(P, u):
            t = 2 * math.pi * u + .3
            P('root', loc=(0, 0, .20 + (.028 if flap else .012) * math.cos(t)))
            P('body', R(X, 9 + 2 * math.sin(t)))
            P('head', R(X, -7 - 2 * math.sin(t - .6)))
            for s, k in ((1, 'L'), (-1, 'R')):
                a = (-6 + 34 * math.sin(t)) if flap else 6 + 3 * math.sin(t)
                b = (-4 + 22 * math.sin(t - .9)) if flap else 4 + 3 * math.sin(t - .9)
                P('wing.' + k, R(Y, -s * a), R(Z, -s * 4))
                P('wing.tip' + k, R(Y, -s * b))
                P('leg.f' + k.lower(), R(X, 34 + 5 * math.sin(t - 1)))
                P('leg.b' + k.lower(), R(X, 30 + 5 * math.sin(t - 1.3)))
            for i in range(3 if flap else 2):
                P(f'tail{i + 1}', R(X, (10 if i == 0 else 4) + 5 * math.sin(t - 1.1 - i * .7)))
        return fn
    def fix(cw):
        lean_tracks(cw)
        if cw.name in ('attack', 'cast', 'hit', 'faint'):     # 这几条很短：铁尾巴整条一起甩（后两节不单独开轨道，省地方）
            from mathutils import Quaternion
            for t_ in ('tail2', 'tail3'):
                cw._data.pop(t_, None)
            for rec in cw._data.get('tail1', {}).values():
                ax_, an = Quaternion(rec['q']).to_axis_angle(); an = an - 2 * math.pi if an > math.pi else an
                rec['q'] = tuple(Quaternion(ax_, an * 1.6))
        if cw.name == 'run':
            cw._data.pop('tail3', None)
        if cw.name != 'idle' and 'body' in cw._data:             # 铁皮身子不会一扁一鼓
            for rec in cw._data['body'].values():
                rec['s'] = (1., 1., 1.)
        if cw.name == 'faint':                                # 倒下时脑袋少歪一点：脖子不会从筒底捅进来
            limit(cw, 'head', total=9)
    return clips(m, {'fly': (30, True, steps(30, 10), air(True)), 'glide': (30, True, steps(30, 6), air(False))}, fix=fix)


def clips(m, table, fix):
    """table = {名字: (帧数, 循环吗, 关键帧, fn(P, u))}；原有的动作先过 fix，再抽稀到同一串关键帧"""
    from kit.anim import _ClipWriter
    from kit.motion import clip_tweak
    from mons._fly43 import Pose
    def hook(cw):
        if cw.name in table:
            return
        fix(cw)
        tidy(cw, tol=(.0018, .0022, .0065) if cw.name == 'faint' else (.006, .0135, .010))
        if cw.name == 'happy':
            for name, (span, loop, keys, fn) in table.items():
                a = _ClipWriter(cw.info, name, span, loop=loop)
                for f in range(1, span + 2):
                    fn(Pose(a, f), (f - 1) / span)
                key_at(a, keys); a.commit()
    return clip_tweak(m, hook)


def _on(P, u, a):
    """身子表面上的点：第 u 圈、离背脊 a 度（+X 那边），单位"""
    y, z, t, rx, rl = [float(np.interp(u, np.arange(len(P)), [p[i] for p in P])) for i in range(5)]
    t = math.radians(t); a = math.radians(a)
    return (rx * math.sin(a), y + math.sin(t) * rl * math.cos(a), z + math.cos(t) * rl * math.cos(a))


def _tail_w(t, bones):
    """尾巴的权重：三根骨头一段段接过去，根上归身子"""
    n = len(bones); W = {'body': smoothstep(.12, .02, t)}; c = (np.arange(n) + .5) / n; left = 1 - W['body']
    x = np.clip(t * n - .5, 0, n - 1); i = np.minimum(x.astype(int), n - 2); f = smoothstep(.15, .85, x - i)
    for k, b in enumerate(bones):
        W[b] = left * (np.where(i == k, 1 - f, 0) + np.where(i + 1 == k, f, 0))
    return W
