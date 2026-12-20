# 宇航服：大圆领圈（灰圈、两颗螺丝）、深色高领里衣、上身一块护胸、肩上一道道的垫子、橙色滚边、胸牌、臂章、护肘、硬护腕、灰手套、腰带扣和两个盒子、护膝、白靴子（灰鞋头、搭扣）
import math
import numpy as np
from kit.cast import *
from kit.fit import Fit
from kit.fine import pch, sup
from kit.figure import resample
from kit.base import F32, Skin, rgb, smoothstep
from people.fit_champ import pline

WH, WD, OR, ORD, GY, GYD, GYL, PL, LN, NV = '#f7f4ee', '#d2c8ca', '#ef8a52', '#c75f33', '#a8a9a8', '#7f7d7d', '#c3c5c3', '#d7d6d4', '#5a5250', '#474c58'
G_ = lambda v, w: np.exp(-(v / w) ** 2)


def snap(F, names, P, up=0.0):
    """离这几个点最近的面，再往外 up；(点, 法线)"""
    from mathutils import Vector
    T = F.bvh(names); P = np.atleast_2d(A0(P, float)); o, N = [], []
    for p in P: h = T.find_nearest(Vector(F.R.P(p))); x, d, y = F.R.art(np.asarray(h[0])[None]); n = np.asarray(h[1]); n = A0([n[0], -n[1], -n[2]]); o.append(A0([x[0], d[0], y[0]]) + n * up); N.append(n)
    return A0(o), A0(N)


def ring(g, name, on, A, B, d, w, t, mat, mode, n=44, both=True, dip=0.0):
    """绕着管子（袖子、裤腿）一圈的带子：A 外、B 里 (x, y)，d 轴心；从轴心往外打到面上，宽 w（数或 [外, 里]），厚 t"""
    from mathutils import Vector
    F, R = g.F, g.R; T = F.bvh(on); A, B = A0(A, float), A0(B, float); C = A0([(A[0] + B[0]) / 2, d, (A[1] + B[1]) / 2]); e1 = A0([A[0] - B[0], 0, A[1] - B[1]]); e1 /= np.linalg.norm(e1); e2 = A0([0, 1.0, 0]); ax = np.cross(e2, e1); ax *= np.sign(ax[2]); a = np.linspace(0, 2 * np.pi, n, endpoint=False); W = np.interp(np.cos(a), [-1, 1], [w[1], w[0]]) if np.ndim(w) else np.full(n, float(w)); rows = []
    def hit(k):
        P, N = [], []
        for th, w_ in zip(a, W):
            o = C + ax * (w_ * k + dip * np.sin(th) ** 2); dr = e1 * math.cos(th) + e2 * math.sin(th); h = T.ray_cast(Vector(R.P(o + dr * .5)), Vector(A0([dr[0], -dr[1], -dr[2]])))
            if h[0] is None: P.append(P[-1] if P else o + dr * 30); N.append(dr); continue
            x, d_, y = R.art(np.asarray(h[0])[None]); P.append(A0([x[0], d_[0], y[0]])); n_ = np.asarray(h[1]); n_ = A0([n_[0], -n_[1], -n_[2]]); N.append(n_ * (1 if n_ @ dr > 0 else -1))
        return A0(P), A0(N)
    for k, z in ((-.5, -1.2), (-.5, t * .65), (-.40, t), (0, t * 1.08), (.40, t), (.5, t * .65), (.5, -1.2)): P, N = hit(k); rows.append(P + N * z)
    return F.add(R.loft(name, rows, mat, line=.45), mode, both=both)


def turn(p, i, w):
    """第 i 个点的法线要朝 w（原画方向），不对就整片翻过来"""
    n_ = np.asarray(p.n)
    if n_[i] @ A0([w[0], -w[1], -w[2]]) < 0: p.f = np.asarray(p.f)[:, ::-1]; p.n = -n_
    return p


def tab(g, name, xs, h, o, mat, back=False, both=True, t=3.2, o0=-1.5, line=.45):
    """卡在腰带上的一块（带环、扣子）：xs 左右从哪到哪（离中线），h 半高（数或 fn(x)），o 比腰带高多少；横着一截截放样，两头封住"""
    T_, R, cx = g.T, g.R, g.cx; P = A0([T_.on_girdle(cx + x, t, back) for x in xs]); d = np.gradient(P, axis=0); N = np.stack([-d[:, 1], d[:, 0], 0 * d[:, 0]], 1); N /= np.linalg.norm(N, axis=1, keepdims=True); N *= np.sign(N[len(N) // 2, 1]) * (-1 if back else 1); rr = []
    for x, p, n in zip(xs, P, N): H = h(x) if callable(h) else h; rr.append(A0([p + n * z + [0, 0, y] for y, z in ((-H + .4, o0), (-H, o * .5), (-H + .7, o * .92), (-H + 1.8, o), (0, o + .2), (H - 1.8, o), (H - .7, o * .92), (H, o * .5), (H - .4, o0))]))
    return g.F.add(turn(R.loft(name, rr, mat, cap0=True, cap1=True, line=line), (len(rr) // 2) * 10 + 4, N[len(N) // 2]), 'hips', both=both)


def build():
    g = Fit('Star'); c, F, T_, R, cx, X, q = g.c, g.F, g.T, g.R, g.cx, g.X, g.q; off = lambda x: np.abs(x - cx); L_ = lambda v, P, w=1.2, col=LN, **k: R.line(v, [(X(a), b) for a, b in P], col, w, **k)
    OM = lambda: c.flat(OR, lambda ctx, cur: cur + (rgb(ORD) - cur) * (smoothstep(.72, .84, ctx.uv[:, 1]) * .5)[:, None], shade=.24); GM = lambda col=GY, *L, **k: c.flat(col, *L, shade=k.get('shade', .26))
    # ---------- 身子 ----------
    T = [(230, 34, 3, 42, 2.0), (236, 48, 4.5, 47, 2.0), (241, 58.5, 6.5, 53, 2.0), (248, 73.5, 11.5, 61, 2.0), (253, 83, 16.5, 65.5, 2.05), (260, 88, 25, 69, 2.1), (269, 90.5, 36, 72, 2.15), (278, 91, 44.5, 74.5, 2.2), (290, 90, 50, 76.5, 2.25), (304, 86.5, 54.5, 77.5, 2.3), (320, 81.5, 58.5, 77, 2.35), (342, 79.5, 62, 74.5, 2.35), (366, 78, 62.5, 70, 2.35), (390, 76, 62.5, 65.5, 2.35), (405, 75.2, 62.5, 63.5, 2.35), (418, 77, 64, 63.5, 2.35), (430, 78.3, 66, 65, 2.35), (440, 77.6, 65.5, 65, 2.35), (450, 75.5, 62, 63, 2.35), (462, 76, 61.5, 63.5, 2.35), (475, 79.5, 62.5, 65.5, 2.3), (492, 85.5, 63.5, 68, 2.3)]
    g.top(T); c.yoke(286, chest=44)
    for p in c.P.parts: p.clean = True
    BF = [(0, 358.6), (29, 358.8), (36, 360), (43, 364.5), (53, 374), (64, 383), (77, 389.5), (90, 390)]; BB = [(0, 353), (34, 353), (41, 354.6), (49, 360), (60, 371), (70, 381), (78, 389.5), (90, 390)]; n = 76; a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    def bot(a_):                                                                   # 护胸下沿（每个角度一个高度）
        y = np.full(len(a_), 372.0)
        for _ in range(5): P = T_.wrap(y, a_, 0); u = np.abs(P[:, 0] - cx); y = np.where(np.cos(a_) >= 0, pch(BF, u, 1), pch(BB, u, 1))
        return y
    yb = bot(a); rr = []
    for t in np.concatenate([np.linspace(0, 1, 25) ** 1.05]): y = 238 + (yb - 238) * t; rr.append(T_.wrap(y, a, 2.0 * smoothstep(290, 350, y)[:, None][:, 0].mean()))
    rr += [T_.wrap(yb + .9, a, .9), T_.wrap(yb + .6, a, -1.6), T_.wrap(yb - 5, a, -2.5)]
    ed = lambda v, B, w: [(v, [(X(511.5 + s * u), y - w) for u, y in B] + [(X(511.5 + s * u), y + w) for u, y in B[::-1]]) for s in (1, -1)]; quad = lambda v, A, B, w: [(v, [(X(511.5 + s * a_), b_ + k) for (a_, b_), k in ((A, -w), (B, -w), (B, w), (A, w))]) for s in (1, -1)]
    MK = ed('F', BF, 2.2) + ed('B', BB, 2.2) + quad('F', (36, 260), (92, 293), 6) + quad('B', (0, 286.5), (36, 286.5), 6) + quad('B', (33, 288), (55, 271), 6) + quad('B', (53, 270), (92, 293), 6) + [('F', [(X(498), 225), (X(525), 225), (X(525), 470), (X(498), 470)]), ('F', [(X(533), 301), (X(577), 301), (X(577), 320), (X(533), 320)])]
    rc = lambda v, x0, x1, y0, y1, s=(1, -1): [(v, [(X(511.5 + k * a_), b_) for a_, b_ in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]) for k in s]; MK += rc('F', 50, 102, 428, 502) + rc('B', 68, 102, 428, 496) + rc('B', 72, 92, 280, 384)
    SM = lambda *nm, **k: F.pic(WH, WD, '#e6dfdc', '#a09590', '#7d706b', '#5e514c', parts=nm, tol=.11, no=(OR, ORD, '#f6b48e', '#8a4a30'), edge=2.6, **k)
    PM = SM('panel', views='FB', hi=(.24, .44), mask=MK); dbl = lambda v, B, dy: L_(v, [(511.5 + u, y - dy) for u, y in B], 1.0, '#8b817e', both=True, taper=.1); F.add(R.loft('panel', rr, PM, line=.55), 'torso')
    BM = SM('suit', views='FB', hi=(.24, .44), mask=MK); F.add(R.loft('suit', [T_.wrap(np.full(n, y), a, 0) for y in np.concatenate([np.linspace(346, 446, 20), [451, 458, 464]])], BM, line=.5), 'torso')
    for v in 'FB': BM.layers.append(L_(v, [(511.5 + u, y + 3) for u, y in (BF if v == 'F' else BB)], 5.0, '#cbbfc2', both=True, taper=.0, alpha=.7, soft=1.2))
    F._bvh = {}; ft = lambda *k: tuple(k)
    # ---------- 门襟 ----------
    ZM = c.flat(WH, L_('F', [(504.4, 285), (504.6, 452)], .9, '#8b817e', taper=.1), R.band('y', 0, 287, WD, soft=3, alpha=.8), shade=.22); F.patch('placket', q([(502, 270), (521, 270), (521, 360), (520.4, 452), (501, 452), (501.6, 360)]), 1.7, ('panel', 'suit'), ZM, 'torso', both=False, rnd=.6, bev=.9, grid=7, line=.45, flat_=.8, smooth=4)
    # ---------- 肩垫：从前面的橙线翻过肩膀到后面的橙线 ----------
    from mathutils import Vector
    m, s_ = 17, 15; J = np.linspace(0, 1, m); U = np.linspace(0, 1, s_); gr = np.zeros((m, s_, 3)); on = ('panel',)
    for i, s in enumerate(U):
        u0, u1 = 42 + 45 * s, 50 + 37.5 * s; pf, nf = F.drop(on, [cx + u0], [262 + .575 * (u0 - 39.5)], 0); pb, nb = F.drop(on, [cx - u1], [270.5 + .60 * (u1 - 54) + 14 * smoothstep(56, 44, u1)], 180); pf, pb = pf[0], pb[0]
        x_, d_, y_ = (pf[0] + pb[0]) / 2, (pf[1] + pb[1]) / 2, max(pf[2], pb[2]) + 4; f0, f1 = math.atan2(y_ - pf[2], pf[1] - d_), math.atan2(y_ - pb[2], pb[1] - d_); T3 = F.bvh(on)
        for j, t in enumerate(J):
            f = f0 + (f1 - f0) * t; x = pf[0] + (pb[0] - pf[0]) * t + 2.0 * np.sin(np.pi * t) * s; h = next(h_ for k_ in range(0, 30, 2) for h_ in [T3.ray_cast(Vector(R.P(A0([x + k_, d_, y_]))), Vector((0, -math.cos(f), math.sin(f))))] if h_[0] is not None); P = A0([v[0] for v in R.art(np.asarray(h[0])[None])]); N = np.asarray(h[1]) * [1, -1, -1]; N = N * np.sign(N @ A0([0, math.cos(f), -math.sin(f)]))
            gr[j, i] = P + N * (1.0 + 2.6 * np.abs(np.sin(np.pi * (s * 3.0))) ** .5)
    for _ in range(2): gr[1:-1] = gr[1:-1] * .5 + (gr[:-2] + gr[2:]) * .25
    lo = [np.vstack([r[0] - [0, 0, -4], r, r[-1] - [0, 0, -4]]) for r in gr]; QM = c.flat(WH, lambda ctx, cur: (lambda v: cur * (1 - v) + rgb(LN) * v)((np.exp(-((((ctx.uv[:, 1] - .02) / .96 * (s_ + 1) - 1) / (s_ - 1) * 3 + .5) % 1 - .5) ** 2 / .022 ** 2) * .9)[:, None]).astype(F32), shade=.26)
    p = R.loft('quilt', lo, QM, closed=False, line=.4, cap0=False); v_, n_ = np.asarray(p.v), np.asarray(p.n); i = (m // 2) * (s_ + 2) + s_ // 2
    if n_[i][2] < 0: p.f = np.asarray(p.f)[:, ::-1]; p.n = -n_
    F.add(p, 'chest', both=True)
    # ---------- 橙色滚边（前面两道、后面折的一道） ----------
    def tape(name, P, ang, w=5.6, up=1.3, n=16, both=True): P_, N = F.drop(('panel',), [b_[0] for b_ in P], [b_[1] for b_ in P], ang); k = ~np.isnan(P_[:, 0]); F.strip(name, P_[k] + N[k] * up, w, 2.2 if ang else 2.8, OM(), 'chest', out=[tuple(v) for v in N[k]], n=n, both=both, line=.42)
    ln = lambda A, B, k=7: [(X(A[0] + (B[0] - A[0]) * t), A[1] + (B[1] - A[1]) * t) for t in np.linspace(0, 1, k)]; tape('tapef', ln((549, 262), (599.5, 290.5)), 0)
    bk = ln((511.5, 286.5), (544, 286.5), 6) + ln((549, 284), (561, 273.6), 4) + ln((565, 271), (568.5, 272.4), 2) + ln((574, 275.6), (601, 291.2), 5); full = [(2 * cx - a_, b_) for a_, b_ in bk[::-1]] + bk[1:]; tape('tapeb', full, 180, up=.9, n=58, both=False)
    # ---------- 领圈 ----------
    th = np.linspace(0, 2 * np.pi, 64, endpoint=False); yt = lambda t: 227 + 19.5 * np.cos(t); BFc = [(0, 278.5), (19, 278.4), (23, 276), (27, 271.5), (34, 267), (41, 263.5), (49, 260.5), (54, 258), (57.4, 251.5), (59, 243)]; BBc = [(0, 250), (20, 249.5), (40, 247), (52, 244.5), (59, 243)]
    def cr(k, o=0.0, y=None, dy=0.0):                                              # k 0 上沿 … 1 下沿
        W, Fr, Bk = 57.6 + 1.2 * k + o, 48 + 2.0 * k + o, 52 + 10 * k + o; cs, sn = sup(th, 2.1); u = np.abs(W * sn); b_ = np.where(np.cos(th) >= 0, pch(BFc, u, 1), pch(BBc, u, 1)); y0 = yt(th); return np.stack([cx + W * sn, np.where(cs >= 0, Fr, Bk) * cs - 1, (y0 + (b_ - y0) * k if y is None else y) + dy], 1)
    bowl = lambda W, f, b, dy: np.stack([cx + W * np.sin(th), np.where(np.cos(th) >= 0, f, b) * np.cos(th) - 3, yt(th) + dy], 1); CR_ = [cr(0, -6.4, dy=1.4), cr(0, -6.2, dy=-.4), cr(0, -4.6, dy=-1.3), cr(0, -1.4, dy=-1.2), cr(0, -.2, dy=-.2), cr(0, .2, dy=1.2)] + [cr(k) for k in np.linspace(.10, 1, 11)] + [cr(1, -2.5, dy=.5), cr(1, -8, dy=-3)]
    box = {}; C0, CD_, G0, G1, LK = rgb(WH), rgb(WD), rgb('#bfc2c0'), rgb('#8f9190'), rgb('#3f3836')

    def cpaint(ctx, cur):
        x, d, y = R.art(ctx.pos); u = np.abs(x - cx); fr = d > 4; t = np.arctan2((x - cx) / 57.6, np.where(d >= -1, (d + 1) / 49, (d + 1) / 56)); h = y - yt(t); hb = np.where(fr, pch([(0, 12.6), (16, 12.6), (18.5, 10.5), (21, 6.2), (26, 5.6), (40, 6.6), (60, 7.0)], u, 1), np.interp(np.cos(t), [-1, 0], [9.8, 7.0])); o = np.repeat(C0[None], len(x), 0); e = np.clip(smoothstep(.55, .95, np.abs(np.sin(t))) * .55 + smoothstep(13, 24, h) * .35, 0, .8)[:, None]; o = o * (1 - e) + CD_ * e
        m = (smoothstep(.6, 1.2, h) * smoothstep(.4, -.4, h - hb))[:, None]; sh = (smoothstep(.35, .75, np.sin(t) * np.sign(x - cx + 1e-6)) * .35 + (~fr) * .25)[:, None]; o = o * (1 - m) + (G0 * (1 - sh) + G1 * sh) * m; l_ = np.maximum(G_(h - .9, .55), G_(h - hb, .6)) * .95; l_ = np.where(h > 22, 0, l_)[:, None]; return (o * (1 - l_) + LK * l_).astype(F32)
    F.add(R.loft('collar', CR_, Skin(C0, cpaint, shade=.24), line=.55), 'chest'); IN = c.flat('#8b898a', lambda ctx, cur: cur * (1 - .30 * smoothstep(.35, .9, ctx.uv[:, 0]))[:, None], shade=.25)
    F.add(R.loft('collarin', [cr(0, -6.3, dy=.6), bowl(49.6, 42, 45, 8), bowl(45, 37.5, 42, 12), bowl(36, 29, 37, 13.5), bowl(25, 20, 31, 14.5)], IN, line=.35), 'chest'); turn(c.P.parts[-1], 65 + 16, (-1, 0, -.3))
    F._bvh = {}; g.button('screw', X(540), 257, ('collar',), r=3.5, t=1.3, col='#b4b7b5', dark='#8b8e8c', mode='chest', both=True)
    # 里衣的高领
    gt = lambda w, f, b, y0, y1: np.stack([cx + w * np.sin(th[::2]), np.where(np.cos(th[::2]) >= 0, f, b) * np.cos(th[::2]), (y0 + y1) / 2 + (y0 - y1) / 2 * np.cos(th[::2])], 1); NM = c.flat(NV, L_('F', [(509, 222), (509, 260)], 1.1, '#2c303a', taper=.1), L_('F', [(515.5, 222), (515.5, 260)], 1.1, '#2c303a', taper=.1), shade=.28)
    F.add(R.loft('gaiter', [gt(21.6, 17.6, 31.4, 229, 214), gt(22.0, 18.0, 31.8, 226.6, 211), gt(24.4, 20.2, 34.2, 226.2, 210.4), gt(25.8, 21.4, 35.4, 228, 212), gt(26.2, 21.8, 35.8, 238, 222), gt(26.6, 22.4, 36.2, 250, 233), gt(27.4, 23.5, 37, 262, 242)], NM, line=.5), 'chest')
    # ---------- 胸牌 ----------
    F._bvh = {}; F.patch('badge', q([(537, 305), (572.5, 305), (572.5, 316.6), (537, 316.6)]), 1.8, ('panel',), GM(PL, R.area('F', q([(538, 306), (558, 306), (550, 309), (538, 312)]), '#e9e8e6', alpha=.8)), 'torso', both=False, rnd=1.6, bev=.9, grid=5, line=.5, flat_=.6)
    # ---------- 袖子 ----------
    ST = [((580, 244), (584, 318), -17, 30), ((594, 250), (588, 334), -18, 37), ((604, 255.5), (590.5, 341), -18, 39), ((613, 264.5), (590.5, 346), -18, 39), ((621.5, 275), (590.5, 352), -18, 38.5), ((628.5, 288), (590.7, 359), -18, 37.5), ((633.5, 302), (591, 366), -18, 36.5), ((637.8, 318), (591.7, 375), -18, 35.5), ((640, 336), (593, 384), -18.5, 34.5), ((645, 353), (595, 395), -19, 34.5), ((651, 370), (598, 407), -19, 35), ((656, 387), (602, 419), -18.5, 35.5), ((662, 404), (606, 431), -17.5, 35), ((665.5, 420), (609, 442), -16, 34), ((670, 436), (612.5, 453), -14.5, 33), ((672, 447), (616, 462), -13.5, 31.5), ((671.5, 456), (621, 471), -12.5, 28)]
    sd = lambda x, d, y: d - np.interp(y, [300, 400, 460, 520], [20, 20, 20, 17]); F.tube('sleeve', g.S(ST), SM('sleeve', side=sd, mask=rc('F', 99, 132, 286, 341) + rc('B', 99, 132, 286, 341) + [('S', [(X(448), 288), (X(500), 288), (X(500), 340), (X(448), 340)]), ('S', [(X(512), 310), (X(495), 350), (X(494), 372), (X(498), 400), (X(499), 466), (X(515), 466), (X(512), 400), (X(507), 372), (X(508), 350), (X(526), 310)])]), 'sleeve', n=38, rows=44, cap0=True); F._bvh = {}
    ring(g, 'armhole', ('sleeve',), (X(609), 259.5), (X(591), 340), -18, (9.6, 5.0), 2.2, OM(), 'sleeve', n=52); ring(g, 'armband', ('sleeve',), (X(641), 347), (X(592), 366), -18.5, 7.2, 1.2, OM(), 'sleeve', n=46)
    dd = lambda L: [(cx - (a_ - 514 + 20), b_) for a_, b_ in L]; WM = lambda *L: c.flat(WH, *L, shade=.24)
    F.patch('armplate', dd([(450.5, 300), (455, 291), (489, 291), (496, 301), (496, 325), (486, 335), (460, 335), (450.5, 325)]), 1.0, ('sleeve',), WM(), 'sleeve', ang=90, rnd=2, bev=.8, grid=7, line=.35); F._bvh = {}; F.patch('armpatch', dd([(454.5, 299), (459.5, 292), (485, 292), (492, 298.5), (491.5, 322), (485, 329.5), (461, 329.5), (455, 323)]), 2.0, ('armplate', 'sleeve'), GM(PL), 'sleeve', ang=90, rnd=2.5, bev=1.0, grid=7, line=.5, puff=.5)
    bx_ = lambda L: [(2 * cx - X(1019 - a_), b_) for a_, b_ in L]; EL = c.flat(PL, lambda ctx, cur: (lambda y, x: cur * (1 - .16 * smoothstep(413, 416, y + .12 * (x - cx - 115)))[:, None])(R.art(ctx.pos)[2], np.abs(R.art(ctx.pos)[0] - cx) + cx), shade=.26); F._bvh = {}
    F.patch('elbow', [(2 * cx - X(a_), b_) for a_, b_ in [(620, 388), (639, 387.5), (651, 397), (652, 421), (643, 435), (630, 437.5), (618.5, 428), (615, 407)]], 2.4, ('sleeve',), EL, 'sleeve', ang=180, rnd=4, bev=1.2, grid=7, line=.5, puff=1.0)
    # ---------- 硬护腕、手套 ----------
    S_ = lambda o, i, d, h, tl=6.5: (o, i, d, h, tl); GT = [S_((669, 451.5), (627, 463.5), -12, 25.5), S_((672.6, 448.6), (623.4, 463), -12.2, 29.6), S_((673.8, 449.8), (623.2, 465), -12, 30.6), S_((676, 464), (628.5, 479), -9.5, 29.2), S_((678.8, 480), (634.5, 494), -6, 27.4), S_((681.8, 496), (640.6, 508.5), -2.5, 25.6), S_((682, 499.5), (642.5, 511.5), -2, 24)]
    def gp(ctx, cur): x, d, y = R.art(ctx.pos); u = ctx.uv[:, 0]; k = (smoothstep(-.2, -.75, ctx.nrm[:, 0] * np.where(x >= cx, 1, -1)) * .75)[:, None]; return (cur * (1 - k) + rgb(WD) * k).astype(F32)
    F.tube('gauntlet', g.S(GT), WM(gp, L_('F', [(654.5, 462), (659.5, 478), (663, 500)], 1.1, LN, both=True, taper=.2), L_('B', [(651, 462), (656, 480), (661, 502)], 1.1, LN, both=True, taper=.2)), 'arm', n=40, rows=18); BT = [S_((670, 449), (625, 462), -12, 27), S_((673.4, 447.2), (622.2, 462), -12.2, 30.4), S_((674.8, 448.2), (621.6, 463.6), -12.1, 31.6), S_((675.6, 453.6), (623.4, 469.4), -11.4, 31.5), S_((675, 455), (624.4, 470.6), -11.2, 30.6)]
    F.tube('gauntrim', g.S(BT), GM('#b0b1af', gp and (lambda ctx, cur: cur * (1 - .22 * smoothstep(-.1, -.7, ctx.nrm[:, 0] * np.where(R.art(ctx.pos)[0] >= cx, 1, -1)))[:, None])), 'arm', n=40, rows=10, sm=False); F._bvh = {}
    P90 = lambda L, o: [(cx - (a_ - 514 + o), b_) for a_, b_ in L]; F.patch('gauntplate', P90([(475, 476), (499, 472), (504, 500), (484, 505.5)], 18.5), 1.3, ('gauntlet',), WM(), 'arm', ang=86, rnd=3, bev=.8, grid=7, line=.5, flat_=.3)
    WR = [S_((677, 497), (644, 508), -2, 22), S_((683, 496.6), (640.5, 509.5), -2, 25.6), S_((684.6, 499), (640.2, 512), -1.6, 26.8), S_((685, 504.4), (641.6, 516.6), -.8, 26.8), S_((684.2, 505.2), (642.4, 517.4), -.6, 26.2), S_((685, 506.2), (642.4, 518.2), -.5, 26.8), S_((684.6, 513), (645, 524), .6, 26.4), S_((682.5, 515), (647, 525), 1, 24.4), S_((678, 513), (650, 522), 1.2, 19)]
    dk = lambda ctx, cur: (cur * (1 - .24 * smoothstep(-.1, -.7, ctx.nrm[:, 0] * np.where(R.art(ctx.pos)[0] >= cx, 1, -1)))[:, None]).astype(F32); F.tube('wristring', g.S(WR), GM('#a3a4a3', dk), 'arm', n=40, rows=9, sm=False, cap1=True)
    T_.hand((X(664), 13, 524), (X(677), 18, 605), s=1.04, thin=1.16, glove=GM('#acadab', dk, shade=.3)); F._bvh = {}
    F.patch('handplate', P90([(490, 541), (516, 534.5), (521, 553), (494, 559.5)], 15), 1.5, ('hand',), GM('#dcdddb'), 'hand', ang=84, rnd=2, bev=.8, grid=6, line=.5, flat_=.4, sink=2.0)
    # ---------- 裤子 ----------
    PLV = [(456, 72, 58, 59.5, 2.35), (466, 75.5, 60.5, 62.5, 2.3), (480, 81.5, 62.5, 66, 2.3), (500, 87.5, 64, 69, 2.3), (520, 91, 64, 70.5, 2.3), (540, 93.5, 63, 70, 2.3), (558, 95.3, 61.5, 67, 2.3), (570, 96.3, 60, 64, 2.3)]
    LR = [(y, X(x), w, d, f, b) for y, x, w, d, f, b in [(588, 561, 47.5, 0, 57, 60), (604, 561.5, 47, -1, 55, 57), (620, 563, 45, -2, 52, 54), (636, 564, 43.6, -3.4, 50, 51.5), (652, 564.8, 43, -5, 48, 49.5), (668, 566.5, 43.5, -7, 46.5, 48), (684, 566.5, 43, -8.6, 45, 46.5), (700, 568, 40.4, -10.6, 43, 44.2), (716, 569.5, 39.6, -13, 42.5, 43.5), (732, 570.6, 38.8, -15, 42, 42.6), (748, 571.8, 38.6, -17, 41, 42.4), (764, 573, 40, -19, 41, 43), (778, 573, 41, -20.2, 41, 43), (790, 573.4, 39.4, -21, 39.8, 41.6), (802, 574.2, 37.2, -22, 38.4, 39.8), (814, 575, 37.8, -22.2, 38.8, 41), (825, 575.5, 39.6, -22.5, 40, 43.4), (833, 575.7, 38.2, -22.5, 39, 42), (840, 576, 35, -22.2, 36, 38.5), (845.5, 576.4, 32.4, -22, 33.6, 36), (848.5, 576.6, 31.2, -22, 32.6, 35)]]
    of = lambda y: np.interp(y, [600, 700, 780, 910], [0, -2, -6, -8]); LM = SM('pelvis', 'leg', 'thighband', hi=(.42, .62), side=lambda x, d, y: d + of(y), mask=[('F', [(X(497), 440), (X(523), 440), (X(523), 541), (X(497), 541)]), ('S', [(440, 440), (556, 440), (556, 500), (546, 530), (550, 618), (478, 618), (466, 540), (446, 480)]), ('S', [(446, 617), (574, 617), (574, 648), (446, 648)])] + rc('F', 46, 102, 440, 503) + rc('B', 66, 102, 440, 498) + rc('F', 0, 104, 617, 647) + rc('B', 0, 104, 617, 647)); F.pants(LM, PLV, LR, 574, end=4); F._bvh = {}
    ring(g, 'thighband', ('leg',), (X(607.5), 628.5), (X(519), 633), -3, 12.5, .9, LM, 'pants', n=46, dip=3.5)
    F.patch('fly', q([(500, 468), (520.5, 468), (520.5, 539.5), (507.5, 539.5), (502, 536), (500, 529)]), 1.4, ('pelvis',), WM(L_('F', [(512, 541), (512, 575)], 1.1)), 'pants', both=False, rnd=2.5, bev=.9, grid=7, line=.45, flat_=.5)
    KP = [(555, 684.5), (591.5, 682.5), (597, 690), (604, 720), (600.5, 748), (594, 760.5), (563, 763), (557, 757), (546, 726), (546.6, 712), (551.5, 690)]; ce = A0([575, 723]); KI = [(558.5, 690), (588.6, 688.3), (592, 693), (598, 720), (595, 746), (590, 755), (565.5, 757.4), (561.6, 753), (551.8, 725), (552.2, 713), (556.6, 693)]
    F.patch('kneeframe', q(KP), 3.0, ('leg',), OM(), 'pants', rnd=2.5, bev=1.2, grid=7, line=.5, flat_=.35, smooth=2.5, puff=.6); F._bvh = {}; KM = c.flat('#dad9d8', *[L_('F', [(553 - .0 * i, y - 1.6), (575, y + 1.2), (597, y - 2.2)], 1.2, '#6c6665', both=True, taper=.25) for i, y in enumerate((706, 723.5, 741))], R.band('y', 741.5, 790, '#c3babd', soft=1.0, alpha=.8), shade=.26); F.patch('kneeplate', q(KI), 1.8, ('kneeframe',), KM, 'pants', rnd=2.5, bev=1.0, grid=6, line=.5, puff=1.2)
    # ---------- 腰带、扣、带环、盒子 ----------
    yc = lambda x, d: 462.6 - 3.0 * np.clip(np.abs(x - cx) / 78, 0, 1) ** 3 + 0 * d; BL = c.flat('#9c9c9b', lambda ctx, cur: (lambda x, d, y: (lambda e: cur * (1 - e) + rgb('#6e6b6b') * e)((G_(np.abs(y - yc(x, d)) - 8.6, .55) * .55)[:, None]))(*R.art(ctx.pos)).astype(F32), shade=.28); T_.girdle('belt', BL, yc, 11.4, t=3.2, n=68); F._bvh = {}
    tab(g, 'buckle', np.linspace(-21.5, 21.5, 9), 14.2, 2.2, GM('#77787a'), both=False); bh = lambda x: float(np.interp(abs(x), [0, 7.4, 10.4, 30], [8.6, 8.6, 13.6, 13.6])); tab(g, 'buckletop', [-21, -18, -14.5, -10.6, -7.4, 0, 7.4, 10.6, 14.5, 18, 21], bh, 4.2, GM('#a9acad', L_('F', [(495.5, 453), (495.5, 473)], 1.0, '#6e6b6b', both=True, taper=.1)), both=False, o0=1.0)
    tab(g, 'loopf', np.linspace(38, 48, 5), 14.6, 2.0, WM()); tab(g, 'loopb', np.linspace(-49.5, -39.5, 5), 14.4, 2.0, WM(), back=True)
    for s, nm in ((1, 'pouch'), (-1, 'pouchb')): T_.satchel(nm, (cx + s * 74.5, 32, 466), 17.2, 28.6, 9.2, s * 48, '#a19e9a', '#77726f', edge='#a8a5a1', flap=.50, snap='#8f8b87', tongue=.06, line='#3a3432')
    moonboot(g, (X(577), -22), 19)
    for p in c.P.parts:
        if p.name.startswith(('tape', 'armhole', 'armband')): p.clean = True
    return g.done()


def moonboot(g, org, turn):
    """白靴子：灰口、前面一截灰舌、两边鞋帮、灰后跟、灰鞋头、厚底、一条搭扣带"""
    F, R, T_, cx, c = g.F, g.R, g.T, g.cx, g.c; u0 = org[1]; CO, SD, GR, GD, LK = rgb('#eef0ed'), rgb('#cdc5c9'), rgb('#adafae'), rgb('#868585'), rgb('#4b4543')
    top = [(10.7, 842), (10, 860), (9, 876), (6.8, 898), (8.6, 906), (14, 914), (24, 924), (32, 930.5), (39, 934.8), (52, 938), (62, 941.4), (69, 947), (73, 954), (75, 962), (75.2, 966)]; back = [(842, -55.6), (870, -53.8), (900, -51.8), (910, -53.6), (922, -52.8), (940, -56.8), (953, -58.2), (970, -58.8)]
    plan = [(-60, 0, 0), (-58, 10, 0), (-53, 17, 0), (-44, 22, 0), (-30, 24.4, 0), (-12, 24.4, .4), (4, 25.8, 1), (20, 29.4, 2), (38, 31.6, 3), (52, 30.6, 3), (62, 26.4, 2.2), (70, 18.6, 1.4), (74.6, 9.2, .6), (76.5, 0, 0)]; soles = [(-61, 953, 971), (-53, 956, 973.5), (-39, 958.7, 975.5), (-18, 962, 977), (-14, 962.4, 973), (0, 965, 973.4), (6, 966.4, 978), (22, 968.6, 980.4), (40, 969.4, 981.8), (52, 968, 981.2), (61, 965, 980.6), (66, 960.5, 980), (70, 957.6, 979.2), (77.5, 956.4, 977.4)]

    def loc(ctx): x, d, y = R.art(ctx.pos); O, fv, lv, o0 = F.bt; X_ = np.where(x >= cx, x, 2 * cx - x); return (X_ - O[0]) * fv[0] + (d - O[1]) * fv[1] + o0, (X_ - O[0]) * lv[0] + (d - O[1]) * lv[1], y

    def paint(ctx, cur):
        u, v, y = loc(ctx); av = np.abs(v); mix = lambda o, C, m: o * (1 - np.clip(m, 0, 1)[:, None]) + C * np.clip(m, 0, 1)[:, None]; o = np.repeat(CO[None], len(u), 0); o = mix(o, SD, smoothstep(-30, -44, u) * .75 + smoothstep(6, -8, v) * smoothstep(13, 22, av) * .6 + smoothstep(948, 964, y) * .3); o = mix(o, SD, G_(y - (904 + .10 * u), 2.6) * G_(u - 6, 8) * .9 + G_(y - (909 - .08 * u), 1.8) * G_(u + 32, 9) * .8)
        w = 15.5 - .05 * (y - 856); tg = smoothstep(.5, -.5, av - w) * (u > -10); gz = np.maximum(smoothstep(858.6, 857.6, y + 2.5 * smoothstep(0, -50, u)), tg * smoothstep(872, 871, y)); hc = pch([(-60, 921.5), (-53, 922.5), (-42.7, 930), (-33.5, 943), (-29.3, 960), (-28, 975), (-27.5, 990)], u, 1); hc = np.where(u > -27.8, 999, hc); tc = pch([(22, 972), (24.5, 961), (27.5, 955), (32, 952.2), (49, 951.7), (60, 950.6), (66, 949.8), (70, 949.8), (80, 950.5)], u, 1); tc = np.where(u < 22, 999, tc)
        gz = np.maximum(gz, np.maximum(smoothstep(-.5, .5, y - hc), smoothstep(-.5, .5, y - tc))); sh = smoothstep(-40, -56, u) * .6 + smoothstep(8, -14, v) * .55 * (u < 60); o = mix(o, GR * (1 - np.clip(sh, 0, .9)[:, None]) + GD * np.clip(sh, 0, .9)[:, None], gz); ln = np.zeros(len(u)); L = lambda q_, m, k=.9: np.maximum(ln, G_(q_, .72) * m * k)
        ln = L(y + 2.5 * smoothstep(0, -50, u) - 858.1, (av > w) | (u < -10)); ln = L(av - w, (u > -10) * (y > 857) * (y < 912)); ln = L(y - 871.5, (av < w) * (u > -10)); ln = L(y - 865, (av < w) * (u > -10), .6); ln = L((y - hc) * .7, u < -28.5); ln = L(u + 29, (y > 955)); ln = L((y - tc) * .8, u > 23)
        ln = L(pline([(-9, 912), (-5, 920), (-6.5, 946), (-12.5, 964)], u, y), av > 12, .8); ln = L(u - 37.5, av < 12); ln = L(av - 12, (u > 18) * (u < 37.5)); ln = L(pline([(-47, 903), (-36, 909)], u, y), v > 0, .6); ln = L(pline([(-44, 914), (-35, 921)], u, y), v > 0, .5); ln = L(av - 4.2, (u < -40) * (y > 859) * (y < 921), .8); ln = np.maximum(ln, smoothstep(961, 966, y) * 0)
        return (o * (1 - ln[:, None]) + LK * ln[:, None]).astype(F32)

    def sp(ctx, cur):
        u, v, y = loc(ctx); lug = np.zeros(len(u))
        for q_ in (-50, -39.5, 18, 33, 48, 62): lug = np.maximum(lug, smoothstep(1.6, .9, np.abs(u - q_)) * (y > np.interp(u, [s[0] for s in soles], [s[2] for s in soles]) - 4.2))
        e = np.clip(smoothstep(-40, -56, u) * .18 + smoothstep(6, -12, v) * .12 + smoothstep(974, 981, y) * .12, 0, .4)[:, None]; o = cur * (1 - e); return (o * (1 - .62 * lug[:, None])).astype(F32)
    pt = F.boot(Skin(CO, paint, shade=.24), Skin(rgb('#94959a') * .5 + rgb('#8f8d8c') * .5, sp, shade=.24), (org[0], org[1], u0), turn, back, top, plan, soles, (29.4, 2.3), [972, 966, 961, 956, 951, 947, 943.5, 941, 938.6, 936, 933, 930, 926, 921, 915, 909, 904, 898, 890, 881, 872, 864, 856, 849, 843], n=46, name='boot', line=.5)
    F._bvh = {}; W = [(-9.5, 27, 943.5), (-5, 26.6, 938.5), (2, 25, 932), (9, 20.5, 925.5), (14.5, 12.5, 920), (17, 1, 917.6), (15, -10.5, 919.4), (9.5, -19, 925), (3, -24, 931.5), (-1.5, -26, 936)]; P, N = snap(F, ('boot',), [pt([u], [v], [y])[0] for u, v, y in W], 1.6); N = (N + np.roll(N, 1, 0) * np.r_[0, np.ones(len(N) - 1)][:, None] + np.roll(N, -1, 0) * np.r_[np.ones(len(N) - 1), 0][:, None]); N /= np.linalg.norm(N, axis=1, keepdims=True)
    SMt = c.flat('#eff1ee', lambda ctx, cur: cur + (rgb('#cdc5c9') - cur) * (smoothstep(.72, .86, ctx.uv[:, 1]) * .5)[:, None], shade=.26); F.add(R.ribbon('velcro', [tuple(p) for p in P], 15.0, 3.2, SMt, out=[tuple(v) for v in N], n=26, sec=8, line=.5), 'foot', both=True)
