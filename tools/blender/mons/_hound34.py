# 锚链犬、海狼船长 12-23 照四面图重做时自用的小工具（下划线开头，all.js 不会把它当怪兽）：
# 身子按「侧面上下边 + 半宽」一段段给，条纹按绕腿、绕背的角度给，尾巴照侧面剪影做
import math
import numpy as np
from kit import *
from kit.base import Part
from kit.paint import _sd_poly2d


def _quick(fn):
    """圆管的距离函数，点少的时候一次算完所有小段（原来一段一段地循环，找表面、贴领巾要几分钟）；算式一样，结果一样"""
    names = getattr(fn, '__code__', None) and fn.__code__.co_freevars
    if not names or 'RX' not in names or 'AB2' not in names:
        return fn
    g = dict(zip(names, (q.cell_contents for q in fn.__closure__)))
    A, AB, AB2, RX, RY = (np.asarray(g[k], np.float32) for k in ('A', 'AB', 'AB2', 'RX', 'RY'))
    circ = g['is_circ']; F = [np.asarray(g[k], np.float32) for k in ('N_mid', 'B_mid', 'T_mid')]; one = np.float32(1)

    def f(P):
        P = np.asarray(P, np.float32)
        if P.size > 9000:
            return fn(P)
        Q = P.reshape(-1, 3); pa = Q[None] - A[:, None]
        h = np.clip(np.einsum('snk,sk->sn', pa, AB) / AB2[:, None], 0, one)
        e = pa - AB[:, None] * h[..., None]
        rx = RX[:-1, None] + (RX[1:] - RX[:-1])[:, None] * h
        if circ:
            d = np.sqrt((e * e).sum(2)) - rx
        else:
            ry = RY[:-1, None] + (RY[1:] - RY[:-1])[:, None] * h; rt = np.minimum(rx, ry)
            q = [np.einsum('snk,sk->sn', e, m) for m in F]
            k0 = np.sqrt((q[0] / rx) ** 2 + (q[1] / ry) ** 2 + (q[2] / rt) ** 2)
            k1 = np.sqrt((q[0] / rx ** 2) ** 2 + (q[1] / ry ** 2) ** 2 + (q[2] / rt ** 2) ** 2)
            d = np.where(k0 > 1e-6, k0 * (k0 - one) / np.maximum(k1, 1e-9), -rt)
        return d.min(0).astype(np.float32).reshape(P.shape[:-1])
    return f


class Clay(Clay):
    """和工具箱的黏土一模一样，只是圆管算得快一点"""
    def _add(self, op, k, crease, bones, w_blur, mark, bbox, eval_fn, uv_fn, name=None):
        return super()._add(op, k, crease, bones, w_blur, mark, bbox, _quick(eval_fn), uv_fn, name)


def barrel(c, secs, bones, name='torso', k=None, bone=None):
    """横着的身子：secs = [(前后 y, 背 z, 肚 z, 半宽)…]，尺寸直接从侧面图、正面图上量"""
    pts = [(0, y, (a + b) / 2) for y, a, b, w in secs]
    c.tube(pts, r=[(a - b) / 2 for y, a, b, w in secs], ry=[w for *_, w in secs], bones=bones, bone=bone or 'body', name=name, k=k,
           samples=24)


def shank(c, pts, bone, name, k=.03, crease=.12, both=True):
    """一条腿：pts = [(x, y, z, 前后半径, 左右半径)…]，从上往下，粗细一截一截给"""
    c.tube([p[:3] for p in pts], r=[p[3] for p in pts], ry=[p[4] for p in pts], up=(0, 1, 0), bone=bone, both=both, k=k, crease=crease,
           name=name, samples=24)


def oval(cx, cz, rx, rz, deg=0., n=20):
    """歪着的椭圆（给 patch 的 poly 用）"""
    a = np.linspace(0, 2 * math.pi, n, endpoint=False); t = math.radians(deg)
    x, z = rx * np.cos(a), rz * np.sin(a)
    return [(cx + p * math.cos(t) - q * math.sin(t), cz + p * math.sin(t) + q * math.cos(t)) for p, q in zip(x, z)]


def crescent(c, x, y, r, z, a0, a1, w, lift=.012, n=11):
    """腿上一弯月牙：绕着腿从 a0 度到 a1 度（0 正前、90 外侧），两头尖、往上翘"""
    A = np.linspace(a0, a1, n); t = np.linspace(-1, 1, n)
    P = on_skin(c, [(x + r * math.sin(math.radians(a)), y - r * math.cos(math.radians(a)), z + lift * q * q) for a, q in zip(A, t)], steps=6)
    return [p + (float(w * max(0., 1 - abs(q) ** 2.2) ** .8 + .0008),) for p, q in zip(P, t)]


def under(col, line, hw=.12, prim=None, soft=.004):
    """肚子底下的浅色：line = [(y, 这里浅到多高)…]，横着不超过 hw"""
    ys, zs = np.array(line, float).T; c0 = rgb(col)

    def f(ctx, cur):
        q = ctx.pos
        d = q[:, 2] - np.interp(q[:, 1], ys, zs, left=-1, right=-1)
        a = smoothstep(soft, -soft, d) * smoothstep(hw + .01, hw - .01, np.abs(q[:, 0]))
        if prim is not None:
            a = a * np.isin(ctx.prim, list(prim))
        return cur + (c0 - cur) * a[:, None]
    return f


def sheet_part(name, puffs, skin, path, bones, tris, voxel=.008, dense=1., more=None):
    """照侧面剪影做的尾巴：puffs 是几片剪影厚片（融在一起），path = 中线点列，权重沿中线分给 bones"""
    c = Clay(k=.012)
    for i, p in enumerate(puffs):
        c.sdf(p.sdf, p.bbox(), bone=bones[0], k=.012, name=f'{name}{i}')
    if more:
        more(c)
    q = c.build(name, skin=skin, tris=tris, voxel=voxel, face=False, sym=False, curv_w=.9)
    C = catmull(np.asarray(path, float), 60)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); L /= L[-1]
    u = L[np.argmin(np.linalg.norm(q.v[:, None] - C[None], axis=2), axis=1)]
    n = len(bones); s = u * n - .5; i0 = np.clip(np.floor(s), 0, n - 1); f = smoothstep(0, 1, np.clip(s - i0, 0, 1)); w = {}
    for j, b in enumerate(bones):
        w[b] = np.where(i0 == j, 1 - f if j < n - 1 else 1., 0) + np.where(i0 == j - 1, f, 0)
    q.w, q.bone, q.dense = w, None, dense
    q.uv = np.stack([u, np.full(len(u), .25)], 1)
    return q


def knot(m, at, col, shade, tails, bone='neck', r=(.030, .026, .030)):
    """脖子后面的结：一个小疙瘩 + 几条叶子形的布头 tails = [(方向, 长, 半宽[, 正面朝哪])…]"""
    kc = Clay(k=0)
    kc.ell(at, r, bone=bone, name='knot')
    m.add(kc.build('knotball', Skin(col), tris=70, voxel=.008, face=False))
    for i, (d, ln, w, *fc) in enumerate(tails):
        d = np.asarray(d, float); fc = np.asarray(fc[0], float) if fc else np.array([-d[0] * .4, -d[1] * .3, 1.])
        t = Puff([(-.010, 0), (.010, 0), (w, ln * .50), (w * .55, ln * .80), (.002, ln, 1), (-w * .75, ln * .72), (-w, ln * .40)],
                 at=tuple(np.asarray(at) + unit(d) * .010), dir=tuple(d), face=tuple(fc), thick=.026, rim=.008)
        m.add(t.part(f'knot{i}', Skin(col, t.line(shade, [(0, .012), (.004, ln * .72)], .0045)), bone=bone, tris=44))


def anchor_lines(q, mid, s, ink, col='#ffc93c'):
    """领巾上的锚：圆环（中间看得见洞）、横杠、弯弯的底、两个箭头"""
    ring = [(.0125 * math.sin(a), .048 + .0125 * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 9)]
    lines = [(ring, .0052), ([(0, .034), (0, -.044)], .0068), ([(-.027, .020), (.027, .020)], .0062),
             ([(-.043, -.014), (-.034, -.034), (-.016, -.045), (0, -.047), (.016, -.045), (.034, -.034), (.043, -.014)], .0066)] + \
            [([(x * .034, -.022), (x * .046, -.004), (x * .054, -.022)], .0052) for x in (1, -1)]
    return [q.line(c, [(x * s, mid - y * s) for x, y in pts], (w + d) * s, taper=False, sides='front')
            for d, c in ((.0052, ink), (0, col)) for pts, w in lines]


def scarf(m, body, near, *, top, low, tip, spread, axis, col, shade, ink, anchor=1., anchor_at=.5, band=.05, lift=.013, roll=.010, cols=28,
          rows=6, folds=(), drop=(), bone='neck', power=1.0):
    """一整条领巾：绕脖子一圈的布带（前低后高），前面往下垂成一个尖，一张干净的面。near 是只有脖子和胸的黏土。
    top / low：布带上边在正前、正后的高度；tip 尖的高度；spread 尖从多少度开始往下垂；band 布带多宽；
    folds=[(起角, 止角, 起处高低 0..1, 止处, 半粗)…] 绕着走的褶子（左右各一条）"""
    from mons._ride43 import ride_skin
    az, ay = np.array(sorted(axis)).T
    A = np.linspace(-180, 180, cols + 1); vs = np.linspace(0, 1, rows)

    def edge(a):
        t = (1 - math.cos(math.radians(a))) / 2
        zt = top + (low - top) * t
        k = max(0., 1 - abs(a) / spread) ** power
        return zt, (zt - band) * (1 - k) + tip * k
    G = np.zeros((rows + 2, cols + 1, 3)); N = np.zeros_like(G)
    E = np.array([edge(a) for a in A]); D0 = np.stack([np.sin(np.radians(A)), -np.cos(np.radians(A)), A * 0], 1)
    Z = E[:, 0] + (E[:, 1] - E[:, 0]) * vs[:, None]                                       # 一次把整张网的点都打到脖子上
    P0, N0, _ = near.surface(np.stack([Z * 0, np.interp(Z, az, ay), Z], 2).reshape(-1, 3), np.tile(D0, (rows, 1)))
    P0, N0 = P0.reshape(rows, cols + 1, 3), N0.reshape(rows, cols + 1, 3)
    for j, a in enumerate(A):
        zt, zb = edge(a); d = D0[j]
        for i, v in enumerate(vs):
            p, n = P0[i, j], unit(N0[i, j])
            h = (zt - zb) * v
            G[i + 1, j] = np.asarray(p, float) + n * (lift + roll * math.exp(-((h - .016) / .016) ** 2)); N[i + 1, j] = n
        G[0, j] = G[1, j] - N[1, j] * (lift + .014) + np.array([0, 0, -.004]); N[0, j] = unit(np.array([0, 0, 1.]) + N[1, j] * .4)
        G[-1, j] = G[-2, j] - N[-2, j] * (lift + .012) + np.array([0, 0, .004]); N[-1, j] = unit(N[-2, j] * .4 + np.array([0, 0, -1.]))
    G[:, -1], N[:, -1] = G[:, 0], N[:, 0]
    K = lambda i, j: i * (cols + 1) + j
    F = [[K(i, j), K(i + 1, j), K(i + 1, j + 1), K(i, j + 1)] for i in range(rows + 1) for j in range(cols)]
    V = G.reshape(-1, 3)
    uv = np.array([[(j / cols), np.clip((i - 1) / (rows - 1), 0, 1)] for i in range(rows + 2) for j in range(cols + 1)], float)
    hs = np.array([edge(a)[0] - edge(a)[1] for a in A])
    cs = rgb(shade)

    def cloth(ctx, cur):
        a = ctx.uv[:, 0] * 360 - 180; v = ctx.uv[:, 1]; h = np.interp(a, A, hs)
        k = smoothstep(.013, .009, (1 - v) * h) * .8                             # 底下一道深边
        for a0, a1, v0, v1, w in folds:
            t = (np.abs(a) - a0) / (a1 - a0)
            ww = w * np.clip(np.sin(np.clip(t, 0, 1) * math.pi), 0, 1) ** .6
            d = np.abs(v * h - (v0 + (v1 - v0) * t))
            k = np.maximum(k, smoothstep(.0025, -.0025, d - ww) * ((t > 0) & (t < 1)))
        return cur + (cs - cur) * k[:, None]
    mid = cols // 2; y0 = float(G[1:-1, mid, 1].max()) + .015; h0 = top - tip
    pl = Puff([(-.3, -.1), (.3, -.1), (.3, h0 + .1), (-.3, h0 + .1)], at=(0, y0, top), dir=(0, 0, -1), face=(0, -1, 0))
    p = Part('bib', V, F, Skin(col, cloth, *anchor_lines(pl, h0 * anchor_at, anchor, ink)), bone=bone, n=N.reshape(-1, 3), uv=uv)
    ride_skin(p, body)
    for b in drop:                                   # 不跟腿走（蹲下时前腿往前伸，领巾别被扯过去）
        p.w.pop(b, None)
    m.add(p)
    return p


def lion_eye(side=1, size=128, ball='#17405f', low='#5b9db4', rim='#0c2748', corner='#ffc93c', aa=4):
    """狮子的眼睛：上眼皮从鼻梁往外缓缓抬高，外眼角一小块黄，深蓝眼珠一个白点、底下一弯浅蓝绿"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa); s = 1. if side >= 0 else -1.
    X = lambda q: [(s * p[0],) + tuple(p[1:]) for p in q]
    eye = cv.sd_curved_poly(X([(-.80, .00), (-.30, .13), (.30, .30), (.84, .44), (.84, .06), (.62, -.38), (.16, -.60), (-.36, -.52), (-.70, -.28)]))
    cv.fill(eye, corner)
    cv.push_clip(eye)
    cv.fill(cv.sd_ellipse(s * -.16, -.12, .70, .70), rim)
    cv.fill(cv.sd_ellipse(s * -.16, -.12, .60, .60), ball)
    cv.fill(cv.sd_ellipse(s * -.14, -.44, .42, .17), low)
    cv.fill(cv.sd_ellipse(s * -.10 - .03, .00, .17, .20), '#ffffff')
    cv.pop_clip()
    cv.stroke(eye, rim, width=.075)
    cv.stroke_curve(X([(-.92, -.10), (-.62, .04), (-.10, .18), (.40, .34), (.94, .50)]), rim, w0=.20, w1=.17, taper=.30, samples=24)
    return cv.render()


# ---- 12-25 重做鬃毛：每一绺都是一条厚厚的、弯着收尖的毛，融在一整团上（像捏出来的，不是一片片瓦）----

def _wide(t, belly=.26, pw=1.25):
    """一绺毛从根到尖的宽窄：根上七成，肚子最宽，往尖上一路收成一个尖（pw 越大越尖）"""
    t = np.asarray(t, float)
    return np.where(t < belly, .66 + .34 * np.sin(np.clip(t / belly, 0, 1) * math.pi / 2), np.cos(np.clip((t - belly) / (1 - belly), 0, 1) * math.pi / 2) ** pw)


def lock(c, pts, w, th, bone, name, up, k=.016, crease=0., both=True, n=9, belly=.26, tip=.0035, bones=None, pw=1.25):
    """一绺毛：pts 从根到尖（3–4 个点），w 最宽处的半宽，th 半厚，up 朝外的方向"""
    P = catmull(np.asarray(pts, float), n); t = np.linspace(0, 1, n); s = _wide(t, belly, pw)
    r = np.maximum(th * np.where(t < belly, 1., s ** .75), tip); ry = np.maximum(w * s, tip)
    c.tube([tuple(q) for q in P], r=list(r), ry=list(ry), up=tuple(up), bone=bone, bones=bones, both=both, k=k, crease=crease, name=name, samples=16)


def lock_line(c, pts, up, th, a0, a1, off, w, n=7, bow=0.):
    """顺着一绺毛画一道黄丝：a0..a1 从根到尖的哪一段，off 往旁边偏多少，w 半粗；点拉到毛的表面上"""
    P = catmull(np.asarray(pts, float), 40); T = np.gradient(P, axis=0); u = unit(np.asarray(up, float)); out = []
    for t in np.linspace(0, 1, n):
        i = int(round((a0 + (a1 - a0) * t) * 40)); i = min(max(i, 0), 40); i = min(i, len(P) - 1)
        s = unit(np.cross(u, T[i])); nn = unit(np.cross(T[i], s))
        out.append(P[i] + s * (off + bow * math.sin(math.pi * t)) + nn * th)
    Q = on_skin(c, out, steps=5)
    return [tuple(q) + (float(w * max(.06, math.sin(math.pi * (.04 + .92 * t)) ** .8)),) for q, t in zip(Q, np.linspace(0, 1, n))]


def fur_tone(c, table, seam, dark, *, seam_w=.0042, cut=.34, root=.42, deep=.75):
    """毛的颜色：每绺自己的底色（table = {名字: 颜色}），根上压深，两绺挨着的地方从 cut 往尖上画一道深缝；
    deep 可以写 {名字: 多深}：上面一层的毛根不压，压在底下的那层根上才有影子"""
    ids = {c.prim_id(k): rgb(v) for k, v in table.items()}
    dp = {c.prim_id(k): (deep.get(k, 0.) if isinstance(deep, dict) else deep) for k in table}
    s0, d0 = rgb(seam), rgb(dark)

    def f(ctx, cur):
        out = cur.copy(); P = ctx.pos.astype(np.float32); pr = ctx.prim
        on = np.isin(pr, list(ids))
        if not on.any():
            return out
        u = np.zeros(len(P), np.float32); u[on] = c.uv_at(P[on], prim=pr[on])[:, 0]      # 顺着这一绺走到几成
        for i, col in ids.items():
            m = pr == i
            if m.any():
                a = (1 - smoothstep(.10, root, u[m])) * dp[i]
                out[m] = col + (d0 - col) * a[:, None]
        # 缝：自己这绺和旁边最近那绺离得差不多远的地方
        d1 = np.full(len(P), 1e3, np.float32); d2 = np.full(len(P), 1e3, np.float32)
        for i in ids:
            p = c.prims[i]; lo, hi = p.bbox[0] - .05, p.bbox[1] + .05
            b = on & ((P >= lo) & (P <= hi)).all(1)
            if not b.any():
                continue
            d = p.eval_fn(P[b].astype(np.float32)); own = pr[b] == i
            a = d1[b]; a[own] = d[own]; d1[b] = a
            a = d2[b]; o = ~own; a[o] = np.minimum(a[o], d[o]); d2[b] = a
        g = np.clip(d2 - d1, 0, 1) * .5
        a = smoothstep(seam_w, seam_w * .45, g) * smoothstep(cut - .10, cut + .12, u) * on
        return out + (s0 - out) * (a * .92)[:, None]
    return f


# ---- 嘴：一条贴着嘴筒绕过去的细带子（网格，不是贴花），从哪个角度看都一样粗、不糊 ----

def ribbon(name, clay, pts, w, col, bone='head', lift=.0022, n=22, taper=.45, tuck=0.):
    """pts 是黏土表面附近的点（顺着线走），w 半宽；贴在表面上抬高 lift。
    tuck：嘴唇往下兜的地方（面朝下）把带子的边收进皮里这么多，不然从头顶往下看会看到带子的背面"""
    P = catmull(np.asarray(pts, float), n + 1)
    P = np.asarray(clay.project(P.astype(np.float32), steps=5)[0], float)
    N = unit(np.asarray(clay.grad(P.astype(np.float32)), float))
    T = unit(np.gradient(P, axis=0)); B = unit(np.cross(N, T)); t = np.linspace(0, 1, n + 1)
    k = (taper + (1 - taper) * np.sin(math.pi * np.clip(t, .0, 1)) ** .6)[:, None] * w
    V = np.concatenate([P + B * k, P + N * w * .30, P - B * k])                      # 中间略鼓，边贴着皮
    Q = np.asarray(clay.project(V.astype(np.float32), steps=4)[0], float); M = unit(np.asarray(clay.grad(Q.astype(np.float32)), float))
    V = Q + M * np.r_[np.full(n + 1, lift), np.full(n + 1, lift * 1.7), np.full(n + 1, lift)][:, None]
    if tuck:
        V = V - M * (tuck * np.clip(-M[:, 2] * 2 - .2, 0, 1) * np.r_[np.ones(n + 1), np.zeros(n + 1), np.ones(n + 1)])[:, None]
    F = []
    for a in (0, 1):
        for i in range(n):
            q = [a * (n + 1) + i, a * (n + 1) + i + 1, (a + 1) * (n + 1) + i + 1, (a + 1) * (n + 1) + i]
            F.append(q)
    g = np.cross(V[F[0][1]] - V[F[0][0]], V[F[0][2]] - V[F[0][0]])
    if g @ M[0] < 0:
        F = [q[::-1] for q in F]
    p = Part(name, V, F, Skin(col), bone=bone, n=M, line=0., dense=.35, keep=True)
    p.uv = np.stack([np.tile(t, 3), np.repeat([0., .5, 1.], n + 1)], 1)
    return p


def lip_path(clay, axis_y, pts):
    """嘴线：pts = [(绕嘴筒的角度, 高度)…]，0 度正前、正数往他自己的左边；从里往外找表面"""
    out = []
    for a, z in pts:
        r = math.radians(a)
        p, _ = clay.surface((0, axis_y, z), (math.sin(r), -math.cos(r), 0))
        out.append(tuple(float(v) for v in p))
    return out


def fang(name, clay, axis_y, deg, z, length, r, col='#ffd15a', bone='head', out=.004, sink=.006, lean=0.):
    """一颗小尖牙：从嘴线底下长出来，贴着下巴往下，三棱带圆"""
    a = math.radians(deg); d = np.array([math.sin(a), -math.cos(a), 0.])
    p, _ = clay.surface((0, axis_y, z), tuple(d)); p = np.asarray(p, float)
    q, _ = clay.surface((0, axis_y, z - length), tuple(d)); q = np.asarray(q, float) + d * out
    s = np.array([d[1] * -1, d[0], 0.]); m = 6
    A = np.linspace(0, 2 * math.pi, m, endpoint=False)
    rows = []
    for t, k in ((0., 1.), (.45, .80), (.80, .38)):
        c0 = p * (1 - t) + q * t + d * (out * (1 - t) * .6 - sink * .2) + s * lean * t
        rows.append([c0 + s * r * k * math.cos(x) + d * r * .62 * k * math.sin(x) for x in A])
    V = np.concatenate([np.array(rows).reshape(-1, 3), [q + s * lean]]); F = []
    for i in range(2):
        for j in range(m):
            F.append([i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j])
    F += [[2 * m + j, 2 * m + (j + 1) % m, 3 * m] for j in range(m)]
    c0 = V[:m].mean(0); g = np.cross(V[F[0][1]] - V[F[0][0]], V[F[0][2]] - V[F[0][0]])
    if g @ (V[0] - c0) < 0:
        F = [f[::-1] for f in F]
    ctr = np.array([V[i * m:(i + 1) * m].mean(0) for i in range(3)])
    N = np.concatenate([unit(V[i * m:(i + 1) * m] - ctr[i] + np.array([0, 0, -.2]) * r) for i in range(3)] + [[(0, 0, -1.)]])
    return Part(name, V, F, Skin(col), bone=bone, n=N, uv=np.full((len(V), 2), .5), dense=.3, line=.8, keep=True)


def split_under(m, part, clay, ups, col, cut=-.12, ao=.16):
    """毛底下朝里的那些面（看不到、一个深色就够）单拿出来：不用一片片摊贴图，发布以后省好几 KB。
    ups = {第几块: 朝外的方向}；一绺里朝里的面、夹缝最深处的面都算"""
    V = np.asarray(part.v, float); T = []
    for q in part.f:
        for i in range(1, len(q) - 1):
            T.append((q[0], q[i], q[i + 1]))
    T = np.asarray(T, int); C = V[T].mean(1)
    N = unit(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]))
    pr = clay.prim_at(C.astype(np.float32)); a = clay.ao_at(C.astype(np.float32), N.astype(np.float32)); U = np.zeros_like(C)
    for i, u in ups.items():
        U[pr == i] = unit(np.asarray(u, float))
    on = np.isin(pr, list(ups)); inn = on & (((N * U).sum(1) < cut) | (a < ao))
    if inn.sum() < 8:
        return None

    def take(sel, name):
        ids, F = np.unique(T[sel].ravel(), return_inverse=True); F = F.reshape(-1, 3)
        q = Part(name, V[ids], F, part.skin, bone=part.bone, w={b: np.asarray(x)[ids] for b, x in part.w.items()} if part.w else None,
                 n=np.asarray(part.n, float)[ids], uv=np.asarray(part.uv, float)[ids] if part.uv is not None else None,
                 prim=np.asarray(part.prim)[ids] if part.prim is not None else None,
                 line=np.asarray(part.line)[ids] if np.ndim(part.line) else part.line, dense=part.dense, keep=part.keep)
        q._clay = clay
        if getattr(part, '_ao', None) is not None:
            q._ao = np.asarray(part._ao)[ids]
        return q
    top, low = take(~inn, part.name), take(inn, part.name + '_in')
    low.skin = Skin(col, shade=0.); low.uv = None; low.dense = .25; low._flat = low.v[:, 1:3] + low.v[:, :1] * .3
    i = m.parts.index(part); m.parts[i] = top; m.parts.insert(i + 1, low)
    print(f'  {part.name}: 朝里的面 {int(inn.sum())} / {len(T)}')
    return top


def cull_hidden(m, skip=('eye', 'lid', 'face_', 'mouth', 'fang'), dirs=220, off=.004, tips=(), tip_r=.032, spare=None):
    """从哪个方向都看不见的面（埋在头里的脖子、压在身子里的下巴后面、毛根）不发布：省面数、省点数。
    每个面取 7 个点往外打一圈射线，全被挡住的才删；会眨的眼皮、换着用的表情不动；
    tips = 毛尖的位置，附近的面一律不删（尖上太细，会判成看不见，删断了就留一个飘着的小黑点）；
    spare(零件名, 面的中心) = 哪些面不许删：站着看不见、蹲下或者迈腿时会露出来的"""
    try:
        from mathutils.bvhtree import BVHTree
        from mathutils import Vector
    except ImportError:                                # 不开 Blender 的预览里没有，跳过
        return 0
    V, F, own = [], [], []; n0 = 0; tr = {}
    for p in m.parts:
        if p.name.startswith(('lid', 'face_')):
            continue
        T = np.asarray([(q[0], q[i], q[i + 1]) for q in p.f for i in range(1, len(q) - 1)], int)
        tr[id(p)] = T; V.append(np.asarray(p.v, float)); F.append(T + n0); n0 += len(p.v)
    VV, FF = np.concatenate(V), np.concatenate(F)
    tree = BVHTree.FromPolygons([tuple(v) for v in VV], [tuple(map(int, f)) for f in FF], epsilon=0.)
    k = np.arange(dirs) + .5; ph = np.arccos(1 - 2 * k / dirs); th = math.pi * (1 + 5 ** .5) * k
    D = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1); gone = 0
    for p in m.parts:
        if id(p) not in tr or p.img is not None or p.name.startswith(skip):
            continue
        T = tr[id(p)]; P = np.asarray(p.v, float); a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
        N = unit(np.cross(b - a, c - a)); keep = np.zeros(len(T), bool)
        near = np.zeros(len(T), bool)
        for q in tips:
            near |= np.linalg.norm((a + b + c) / 3 - np.asarray(q, float), axis=1) < tip_r
        for t in range(len(T)):
            ds = D[D @ N[t] > .08]
            for w in ((1 / 3, 1 / 3, 1 / 3), (.9, .05, .05), (.05, .9, .05), (.05, .05, .9), (.48, .48, .04), (.04, .48, .48), (.48, .04, .48)):
                q = Vector(a[t] * w[0] + b[t] * w[1] + c[t] * w[2] + N[t] * off)
                if any(tree.ray_cast(q, Vector(d))[0] is None for d in ds):
                    keep[t] = True; break
        keep |= near
        if spare is not None:
            keep |= np.asarray(spare(p.name, (a + b + c) / 3), bool)
        if keep.all():
            continue
        ids, G = np.unique(T[keep].ravel(), return_inverse=True); n1 = len(P)
        for x in ('v', 'n', 'uv', 'prim', 'glow', 'line', '_ao', '_flat'):
            y = getattr(p, x, None)
            if y is not None and np.ndim(y) > 0 and len(y) == n1:
                setattr(p, x, np.asarray(y)[ids])
        if p.w:
            p.w = {q: np.asarray(y)[ids] for q, y in p.w.items()}
        p.f = G.reshape(-1, 3); gone += int((~keep).sum())
        print(f'  cull {p.name}: {int((~keep).sum())} / {len(T)}')
    print('cull', gone); return gone


def face_line(part, ids, k=.45, nose=None, r=.05, more=(), lips=(), thin=None):
    """脸上那几块的描边放细：鼻梁、嘴筒从正面看会自己挡住自己，照常的粗细会在脸中间画出黑道。
    nose = 鼻头的位置，r 以内完全不描（鼻头自己有描边，再描一圈就成了双圈）；more = [(哪几块, 粗细)] 别的地方也放细"""
    V = np.asarray(part.v, float); ln = np.ones(len(V)) * (part.line if np.ndim(part.line) == 0 else 1.); pr = np.asarray(part.prim)
    on = np.isin(pr, list(ids)) & (np.asarray(part.n)[:, 1] < .25)
    out = np.where(on, ln * k, ln)
    for g, q in more:
        out = np.where(np.isin(pr, list(g)), ln * q, out)
    if nose is not None:
        out *= smoothstep(r * .75, r * 1.25, np.linalg.norm(V - np.asarray(nose, float), axis=1))
    if lips:                                           # 嘴唇两团朝上、朝里的面：从正面看会绕着鼻头再画一圈，不描
        N = np.asarray(part.n, float); q = np.isin(pr, list(lips)) & (np.abs(V[:, 0]) < .085)
        out = np.where(q & ((N[:, 2] > .12) | (N[:, 0] * np.sign(V[:, 0]) < -.05)), 0., out)
    if thin:                                           # 嘴筒顶上那一段（y 往前、z 往上）只描细细一条
        y, z, q = thin; on = np.isin(pr, list(ids)) & (np.abs(V[:, 0]) < .09)
        out = np.where(on, out * (1 - (1 - q) * smoothstep(y + .03, y - .01, V[:, 1]) * smoothstep(z - .02, z + .01, V[:, 2])), out)
    part.line = out
    return part


def same_sides(part, clay, snap=.004):
    """左右对齐：好多块揉在一起时，先揉左边还是先揉右边差一丝丝，套件就不肯翻了，两只眼睛会贴得一大一小。
    这里只留他左边（+X）一半，翻一份接上，再按黏土重新取法线、颜色、权重"""
    from kit.clay import _mirror_half
    V, F = _mirror_half(np.asarray(part.v, np.float32), np.asarray(part.f, np.int32), snap=snap)
    G = np.asarray(clay.grad(V)); M = np.array([-1, 1, 1], np.float32)
    N = unit(G + np.asarray(clay.grad(V * M)) * M)
    part.v, part.f, part.n = V.astype(float), F, N.astype(float)
    part.prim = clay.prim_at(V); part.uv = np.asarray(clay.uv_at(V, prim=part.prim), float); part.w = clay.weights_at(V)
    part._ao = clay.ao_at(V, N.astype(np.float32))
    print(f'  {part.name}: 左右对齐 {len(F)} 面')
    return part


def soft_kneel(low, zt, paw=.085, front=78., body_low=None, tilt=4.):
    """趴下时前爪、胸口的毛别插进地里：前腿先放平、再往下落（quad_ride 原来是一起落，中途爪子会扎进地面）；
    body_low / tilt 给了就把身子落浅一点、少低头。给 quad_ride 的 extra 用（同一根骨头后写的算数）"""
    from mons._fly43 import R, X, ss

    def extra(P, clip, u):
        if clip != 'kneel':
            return
        q = ss(u / .92); a = math.radians(front * q)
        room = zt - (zt - paw * .1) * math.cos(a) - paw * math.sin(a)          # 这个角度下腿根最多能落多少
        d = min(low * q, .7 * max(room, 0.) + .3 * low * q)
        for k in 'lr':
            P('leg.f' + k, R(X, -front * q), loc=(0, -.015 * q, -d))
        if body_low is not None:
            P('body', R(X, tilt * q), loc=(0, 0, -body_low * q)); P('head', R(X, -tilt * q))
    return extra


def glance(cw, deg, a=.05, b=.15, c=.36, d=.46, bone='head'):
    """待机时转头看你一眼：a..b 转过去、停到 c、d 转回来；deg 负数 = 往他自己的右边（原画里看着我们的那一眼）"""
    from kit.motion import add_turn
    for f in range(1, cw.span + 2):
        u = (f - 1) / cw.span; cw._slot(bone, f)                              # 每一帧都有，抽稀时才和别的骨头共用时间
        k = float(smoothstep(a, b, u) * (1 - smoothstep(c, d, u)))
        if k > 1e-3:
            add_turn(cw, bone, f, (0, 0, 1), deg * k)


def half_yellow(core, col, side, teeth, soft=.0025):
    """尾巴的黄毛边：他右边那一面照 side 这个多边形涂；左边那一面只涂外沿一条锯齿边——
    从正后面看是一半蓝一半黄，不是一整条黄。teeth = [(高 z, 从外沿往里多深)…]（剪影里的 y）"""
    Q = smooth_poly(side); c0 = rgb(col); ty, td = np.array(teeth, float).T

    def f(ctx, cur):
        x, y, z = core.local(ctx.pos)
        x, y = x.astype(np.float32), y.astype(np.float32)
        a = smoothstep(soft, -soft, np.asarray(_sd_poly2d(x, y, Q), float))
        dep = -np.asarray(_sd_poly2d(x, y, core.poly), float)                    # 离剪影边多深
        b = smoothstep(soft, -soft, dep - np.interp(y, ty, td))
        k = a * np.where(z > 0, b, 1.)
        return cur + (c0 - cur) * k[:, None]
    return f


def tuck_nose(part, y0, y1, k=1.):
    """鼻头埋在嘴筒里的那半边不描边：不然描边壳会从嘴筒顶上冒出来，鼻子上方多出一道黑弧。y0 以前照描（k 倍粗），y1 以后不描"""
    y = np.asarray(part.v, float)[:, 1]
    part.line = np.asarray(k * (1 - smoothstep(y0, y1, y)), float)
    return part


def sharp_tips(m, name, clay, table, over=.003, back=.050, both=True):
    """毛尖收成真的尖：体素化以后尖上那几厘米会变成一个圆头（像剪断了一样）。
    把每绺最靠尖的那一小段往尖上拉、往中线并。要放在删看不见的面之后做（先收尖再删，针尖会被删断，留下飘着的小黑点）；
    name 和 name_in（翻出去的底面）是同一块拆开的，一起算"""
    ps = [p for p in m.parts if p.name in (name, name + '_in')]
    if not ps:
        return 0
    cut = np.cumsum([0] + [len(p.v) for p in ps])
    V = np.concatenate([np.asarray(p.v, float) for p in ps]); pr = np.concatenate([np.asarray(p.prim) for p in ps]); n = 0
    for nm, pts, w, *_ in table:
        for e, sx in ((('.L', 1), ('.R', -1)) if both and abs(pts[1][0]) >= .001 else (('', 1),)):
            i = next((p.idx for p in clay.prims if p.name == nm + e), None)
            if i is None:
                continue
            C = catmull(np.asarray(pts, float), 24) * (sx, 1, 1); T = unit(C[-1] - C[-4]); tip = C[-1] + T * over
            s = (V - tip) @ T; rad = (V - tip) - s[:, None] * T
            on = (pr == i) & (s > -.075) & (np.linalg.norm(rad, axis=1) < w * .95)
            if not on.any():
                continue
            top = float(s[on].max()); k = np.clip((s - (top - back)) / back, 0, 1) * on
            V = V + T * (np.clip(-top, -.004, .016) * k ** 2)[:, None] - rad * (.70 * k ** 1.5)[:, None]; n += 1
            e0 = on & (s > top - .009)                      # 最后几个点并成一个点：针尖一样细的三角导出时会被丢掉，尖就断了
            V[e0] = tip + T * float(np.clip(top, -.012, .004))
    for p, a, b in zip(ps, cut[:-1], cut[1:]):
        p.v = V[a:b]
    return n


def lion_eye2(side=1, size=128, ball='#1d4c6e', low='#5b9db4', rim='#0c2748', corner='#ffc93c', white='#eaf8ff', aa=4):
    """狮子的眼睛（照正面图量的）：横的，比高宽三成多；上眼皮粗粗一笔往外抬一点，眼珠圆圆的占大半，
    黄色只在外眼角一小块；白点在眼珠里、偏上"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa); s = 1. if side >= 0 else -1.
    X = lambda q: [(s * p[0],) + tuple(p[1:]) for p in q]
    eye = cv.sd_curved_poly(X([(-.86, -.20), (-.60, .16), (-.10, .40), (.45, .56), (.86, .60), (.84, .06), (.60, -.46), (.10, -.72), (-.42, -.66), (-.72, -.46)]))
    cv.fill(eye, corner)
    cv.push_clip(eye)
    cv.fill(cv.sd_curved_poly(X([(-1.1, -1.), (-1.1, 1.), (.02, 1.), (.02, -1.)])), white)
    cv.fill(cv.sd_ellipse(s * -.06, -.06, .60, .90), rim)
    cv.fill(cv.sd_ellipse(s * -.06, -.06, .52, .78), ball)
    cv.fill(cv.sd_ellipse(s * -.06, -.52, .34, .24), low)
    cv.fill(cv.sd_ellipse(s * -.06 - .05, .06, .135, .23), '#ffffff')
    cv.pop_clip()
    cv.stroke(eye, rim, width=.070)
    cv.stroke_curve(X([(-.97, -.42), (-.74, .02), (-.20, .38), (.42, .60), (.96, .70)]), rim, w0=.24, w1=.24, taper=.35, samples=24)
    return cv.render()


def no_line(part, at, r, ids=None, both=True):
    """这几处窝里不描边：两团肉挤出来的窝，描边壳会从里面冒出来，变成一根竖着的黑刺。at = 他左边的位置，右边照翻"""
    V = np.asarray(part.v, float); ln = np.ones(len(V)) * (part.line if np.ndim(part.line) == 0 else 1.)
    on = np.ones(len(V), bool) if ids is None else np.isin(np.asarray(part.prim), list(ids))
    for p in at:
        for sx in ((1, -1) if both else (1,)):
            d = np.linalg.norm(V - np.asarray(p, float) * (sx, 1, 1), axis=1)
            ln = np.where(on, ln * smoothstep(r * .7, r, d), ln)
    part.line = ln
    return part


def clear_of(part, base, gap=.0035, n=6, cap=1.):
    """贴在脸上的那一片（眼睛、眼皮）从正面看一定要在脸的外面：脸的网格减过面，窝的地方会比原来的面高出来一点，
    把眼角顶破。逐个小三角打点往脸上射，哪儿被盖住就把那几个角往前挪（最多挪 cap）。base = 不许盖住它的那几块"""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    vv, ff, k = [], [], 0
    for b in (base if isinstance(base, (list, tuple)) else [base]):
        vv += [tuple(map(float, q)) for q in b.v]
        ff += [(int(q[0]) + k, int(q[i]) + k, int(q[i + 1]) + k) for q in b.f for i in range(1, len(q) - 1)]; k += len(b.v)
    T = BVHTree.FromPolygons(vv, ff)
    V = np.asarray(part.v, float).copy(); mv = 0.; V0 = V[:, 1].copy()
    W = [(i / n, j / n, 1 - (i + j) / n) for i in range(n + 1) for j in range(n + 1 - i)]
    for _ in range(6):
        push = np.zeros(len(V))
        for f in part.f:
            f = [int(q) for q in f if q >= 0]
            for t in ([f[0], f[1], f[2]], [f[0], f[2], f[3]]) if len(f) == 4 else (f,):
                for w in W:
                    p = V[t[0]] * w[0] + V[t[1]] * w[1] + V[t[2]] * w[2]
                    h = T.ray_cast(Vector((p[0], -2., p[2])), Vector((0, 1, 0)))[0]
                    if h is not None and p[1] > h.y - gap:
                        push[t] = np.maximum(push[t], (p[1] - h.y + gap) * np.clip(np.asarray(w) * 2.5, 0, 1))      # 离得近的角多挪，远的少挪：别把整片掀起来
        if push.max() < 2e-4:
            break
        V[:, 1] = np.maximum(V[:, 1] - push * .8, V0 - cap); mv = float((V0 - V[:, 1]).max())
    part.v = V
    return mv


def clear_popup(m, part, base, gap=.003, cap=.02, k=(1., 1.)):
    """平时缩一半藏在头里的那几片（闭眼、挨打、晕倒）：按弹出来以后的样子算（尖点 + 2 倍），再缩回去存。
    k = 弹出来以后左右、上下再放大多少"""
    H, T = (np.asarray(q, float) for q in m.bones[part.bone][1:])
    V = T + 2 * (np.asarray(part.v, float) - H); o = V.mean(0)
    part.v = o + (V - o) * (k[0], k[0], k[1]); g = clear_of(part, base, gap, cap=cap)
    part.v = H + .5 * (part.v - T)
    return g


def line_near(part, clays, r0=.002, r1=.014, lo=0.):
    """两块接起来的地方，描边慢慢收没（不然两边的描边壳互相戳穿，接缝上是一撮乱黑线）"""
    V = np.asarray(part.v, np.float32); ln = np.ones(len(V)) * (part.line if np.ndim(part.line) == 0 else 1.)
    for c in clays:
        ln = ln * (lo + (1 - lo) * smoothstep(r0, r1, np.asarray(c.eval(V), float)))
    part.line = ln
    return part


def widen_lids(m, kx=1.15, kz=.94, names=('lid.', 'face_')):
    """闭眼那片往两边放宽、上下收一点：眉尾那一笔从外角漏出来一个小黑点，上边又别盖住白眉毛"""
    for p in m.parts:
        if p.img is not None and p.name.startswith(names):
            v = np.asarray(p.v, float); o = v.mean(0)
            p.v = o + (v - o) * (kx, kx, kz)


def tip_points(*tables):
    """每绺毛的尖在哪儿（左右都算），给 cull_hidden 用"""
    out = []
    for table, both in tables:
        for nm, pts, *_ in table:
            p = np.asarray(pts[-1], float); out.append(p)
            if both and abs(pts[1][0]) >= .001:
                out.append(p * (-1, 1, 1))
    return out


def drop_specks(m, names, most=3):
    """和谁都不连着的一两个小三角（毛尖减面断下来的）去掉：描边会把它画成飘在旁边的小黑点。names = 哪几块（连 _in 一起看）"""
    gone = 0
    for name in names:
        ps = [p for p in m.parts if p.name in (name, name + '_in')]
        if not ps:
            continue
        for p in ps:                                           # 并到毛尖上的几个点合成一个，压成一条线的三角扔掉（不然展贴图时每个都要单剪一片）
            q = np.round(np.asarray(p.v, float), 5); _, first, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
            F = first[np.asarray(inv).ravel()][np.asarray(p.f, int).reshape(-1, 3)]; V = np.asarray(p.v, float)
            ar = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1)
            ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2]) & (ar > 2e-7); gone += int((~ok).sum()); p.f = F[ok]
        ids = {}; own = []; tri = []
        for a, p in enumerate(ps):
            key = np.array([ids.setdefault(tuple(q), len(ids)) for q in np.round(np.asarray(p.v, float), 5)])
            F = np.asarray(p.f, int).reshape(-1, 3); tri.append(key[F]); own += [(a, i) for i in range(len(F))]
        T = np.concatenate(tri); par = np.arange(len(ids))
        for _ in range(200):                                   # 连着的点标成同一个号
            lo = par[T].min(1); new = par.copy(); np.minimum.at(new, T.ravel(), np.repeat(lo, 3)); new = new[new]
            if (new == par).all():
                break
            par = new
        lab = par[T[:, 0]]; n = np.bincount(lab, minlength=len(ids))[lab]; bad = n <= most
        for a, p in enumerate(ps):
            b = np.array([bad[i] for i, (o, _) in enumerate(own) if o == a])
            if b.any():
                p.f = np.asarray(p.f, int).reshape(-1, 3)[~b]; gone += int(b.sum())
    print('  去掉飘着的小三角', gone)
    return gone


def unfold_best(m, big=('headpart', 'body', 'mane', 'crown', 'fluke', 'bib'), tries=((72., 14), (64., 14), (80., 14), (88., 14), (72., 24), (80., 24))):
    """展贴图：大的几块换几种剪法各试一遍，留接缝最少的（剪得碎一点点，发布出来就多好几百个点、一两 KB）"""
    import copy, types, io, contextlib
    from mons._mon34 import unfold
    names = []
    for i, p in enumerate(m.parts):
        if not p.name.startswith(big) or p.img is not None or getattr(p, '_flat', None) is not None:
            continue
        best = None
        for ang, small in tries:
            q = copy.copy(p); q.w = dict(p.w) if p.w else p.w
            with contextlib.redirect_stdout(io.StringIO()):
                unfold(types.SimpleNamespace(parts=[q]), ang=ang, small=small)
            if best is None or len(q.v) < len(best[0].v):
                best = (q, ang, small)
        for a, x in vars(best[0]).items():
            setattr(p, a, x)
        names.append(p.name); print(f'  剪法 {p.name} {best[1]:.0f}/{best[2]} -> {len(p.v)} 点')
    unfold(m)
