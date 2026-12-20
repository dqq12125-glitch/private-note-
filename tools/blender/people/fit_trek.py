# 登山队服：卡其短袖衬衫（翻领、肩章、胸袋、臂章、卷起来的袖子和扣带）、绿领巾、皮带、橄榄绿短裤（翻边）、光腿、灰长袜、高帮登山靴
import math
import numpy as np
from kit.cast import *
from kit.fit import Fit, SKIN
from kit.fine import pch, sup
from kit.base import F32, Skin, catmull, rgb, smoothstep
from kit.figure import arcpath, resample

SA, SD, SL, INK = '#d8bf96', '#ab8d68', '#e0cba5', '#4a3420'
G = lambda v, w: np.exp(-(v / w) ** 2)


def snap(F, names, P, up=0.0):
    """离这几个点最近的衣服面，再往外 up"""
    from mathutils import Vector
    T = F.bvh(names); P = np.atleast_2d(A0(P, float)); up = np.broadcast_to(up, len(P)); o, N = [], []
    for p, u in zip(P, up):
        h = T.find_nearest(Vector(F.R.P(p))); x, d, y = F.R.art(np.asarray(h[0])[None]); n = np.asarray(h[1]); n = A0([n[0], -n[1], -n[2]]); o.append(A0([x[0], d[0], y[0]]) + n * u); N.append(n)
    return A0(o), A0(N)


def drape(g, name, A, B, mat, on, n=45, k=9, up=1.2, th=2.6, puff=0.0, mode='chest', free=0.0, line=.5, cut=None):
    """搭在身上的一片布：A 里沿、B 外沿（从前面到后中线，x 按 511.5 写），中间贴着衣服；free 里沿这么多不贴"""
    F, R, cx = g.F, g.R, g.cx; F._bvh = {}; h = lambda L: (lambda P: np.concatenate([P, P[:-1][::-1] * [-1, 1, 1] + [2 * cx, 0, 0]]))(A0([(g.X(q[0]), *q[1:]) for q in L], float)); a, b = arcpath(h(A), n), arcpath(h(B), n); tt = np.linspace(0, 1, k); O, I = [], []
    for t in tt:
        P = a + (b - a) * t; w = float(smoothstep(free - .05, free + .25, t)) if free else 1.0; e = float(np.sin(np.pi * min(max(t, .0), 1)) ** .6); S, N = snap(F, on, P); Q = S * w + P * (1 - w); s1 = np.vstack([N[:1], (N[:-2] + 2 * N[1:-1] + N[2:]) / 4, N[-1:]]); s1 /= np.linalg.norm(s1, axis=1, keepdims=True); O.append(Q + s1 * (up + th * (.55 + .45 * e) + puff * e)); I.append(Q + s1 * (up - .4))
    O, I = np.stack(O, 1), np.stack(I, 1); sec = np.concatenate([O, I[:, ::-1]], 1); return F.add(R.loft(name, list(sec), mat, cap0=True, cap1=True, line=line), mode)


def oval(cx, w, cd, f, b, y, dip=0.0, n=40, q=2.15):
    """腿上的一圈；dip：前后正中比两侧低多少"""
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); cs, sn = sup(a, q); return np.stack([cx + w * sn, cd + np.where(cs >= 0, f, b) * cs, y + dip * np.abs(np.cos(a)) ** 1.6], 1)


def sidewin(g, polys, off, mat):
    """外侧那一面直接照侧面高清图（polys 图上的一块，off = 图上的 d − 模型的 d）"""
    F = g.F; from kit.fine import bil, K, Y0; import kit.fine as fi
    def layer(ctx, cur):
        x, d, y = F.R.art(ctx.pos); n = ctx.nrm; u = F.cx + d + off; w = smoothstep(.62, .80, n[:, 0] * np.where(x >= F.cx, 1, -1)); m = np.zeros(len(x))
        for P in polys:
            P = A0(P, float); e0, e1 = P, np.roll(P, -1, 0); q = np.stack([u, y], 1); k = np.where((w > 0) & (u > P[:, 0].min()) & (u < P[:, 0].max()) & (y > P[:, 1].min()) & (y < P[:, 1].max()))[0]
            if len(k): q = q[k]; s = e1 - e0; t = np.clip(((q[:, None] - e0) * s).sum(-1) / (s ** 2).sum(-1), 0, 1); r = np.sqrt((((q[:, None] - e0) - s * t[..., None]) ** 2).sum(-1)).min(1); m[k] = np.maximum(m[k], smoothstep(0, 5, r) * inpts(P, q))
        k = np.where(m * w > 0)[0]; out = cur.copy()
        if len(k): a, b = F.raw('S', u[k], y[k]); c = bil(F.im['S'], (a - fi.X0) * K - .5, (b - Y0) * K - .5); v = (m * w)[k][:, None]; out[k] = cur[k] * (1 - v) + c * v
        return out
    mat.layers.append(layer); return mat


def forearm(g, ST, hand, **k):
    """露出来的小臂 + 手（和 Fit.arm 一样，多几样别认错的颜色：短裤、皮带）"""
    F, R, cx = g.F, g.R, g.cx
    def paint(ctx, cur):
        x, d, y = R.art(ctx.pos); o = np.abs(x - cx); k = smoothstep(13, 6, y - (408 + (144 - o) * .47)); k = np.maximum(k * .95, smoothstep(.35, .80, -ctx.nrm[:, 0] * np.where(x >= cx, 1, -1)) * .75 * smoothstep(540, 500, y))[:, None]; return (cur * (1 - k) + rgb('#eab596') * k).astype(F32)
    F.tube('arm', g.S(ST), Skin(rgb(SKIN), paint, shade=.2), 'arm', n=26, rows=18); W, TP = hand
    g.T.hand((g.X(W[0]), *W[1:]), (g.X(TP[0]), *TP[1:]), sk=SKIN, dark='#e0a184', **k)
    for p in g.c.P.parts:
        if p.name.split('_')[0] in ('arm', 'hand'): y = g.R.art(np.asarray(p.v))[2]; p.line = p.line * (smoothstep(W[2] - 4, W[2] - 14, y) if p.name.startswith('arm') else smoothstep(W[2] + 4, W[2] + 16, y))


def build():
    g = Fit('Trek'); c, F, T_, R, cx, X, q = g.c, g.F, g.T, g.R, g.cx, g.X, g.q
    GR, GD, OL, OD, LE, LD, SO, BR = '#7f8a4f', '#5c6339', '#7a744e', '#575235', '#80523a', '#4b2c1e', '#9c9084', '#c9a565'; NO = (GR, GD, SKIN, '#e9b292', LE, OL); pos = lambda ctx: R.art(ctx.pos)
    # ---------- 衬衫：身子、门襟 ----------
    TT = [(234, 38, 20, 44, 2.0), (241, 50, 25, 47, 2.0), (246, 61, 29, 50, 2.05), (251, 70, 33, 52.5, 2.1), (258, 77.5, 37, 55.5, 2.2), (268, 82, 41, 58.5, 2.25), (282, 83, 45.5, 61.5, 2.3), (305, 82.5, 51, 64.5, 2.35), (330, 81.5, 56, 66, 2.35), (360, 81, 59, 65.5, 2.35), (390, 80, 61, 64, 2.35), (412, 80, 63.5, 64, 2.35), (428, 82, 66.5, 66, 2.35), (439, 84, 68, 67.5, 2.35), (447, 82.5, 66.5, 66.5, 2.35), (454, 78.5, 62.5, 63, 2.35), (462, 75, 59.5, 59.5, 2.35)]
    g.top(TT); c.yoke(286, chest=44); tilt = lambda d, y: pch([(-60, -2), (-25, 0), (0, 4), (16, 10), (32, 15), (50, 17)], d, 1) * smoothstep(296, 246, y)
    sh = F.pic(SA, SD, SL, parts=('shirt',), no=NO, tol=.2, side=lambda x, d, y: np.where(d < 0, d * 1.16, d), mask=g.both([(530, 306), (594, 306), (594, 390), (530, 390)]) + g.both([(587, 264), (626, 264), (620, 330), (606, 362), (585, 362)]) + g.both([(587, 264), (626, 264), (620, 330), (606, 362), (585, 362)], 'B') + [('F', [(497, 270), (526, 270), (526, 462), (497, 462)]), ('S', [(425, 235), (516, 235), (520, 330), (512, 470), (425, 470)])])
    sh.layers += [R.line('B', [(cx - 93, 315), (cx - 53, 310.3), (cx, 309.7), (cx + 53, 310.3), (cx + 93, 315)], '#5b4229', 1.5, taper=.2)]
    F.coat('shirt', TT, sh, 241, 460, rows=36, n=62, tilt=tilt, under=False, open=[(241, 19.5), (245, 15), (250, 10), (256, 5), (262, 1.4), (267, 0), (462, 0)], lining=SA)
    stitch = lambda f: (lambda ctx, cur: (lambda m: cur * (1 - m) + rgb('#8a6f4e') * m)(f(*pos(ctx))[:, None] * .75)); F._bvh = {}
    F.patch('placket', q([(503.3, 272), (519.5, 272), (519.5, 340), (519, 452), (518, 459), (504, 459), (503, 452)]), 1.3, ('shirt',), c.flat(SA, stitch(lambda x, d, y: G(np.abs(x - cx + .2) - 6.0, .45) * (((y * .22) % 1) < .64)), R.band('y', 442, 462, SD, soft=8, alpha=.7), shade=.2), 'torso', both=False, rnd=.6, bev=.7, grid=7, line=.5, sink=1.6)
    for y in (308, 351.5, 395.5, 437.5): g.button(f'btn{y:.0f}', X(511.5), y, ('placket',), r=3.7, t=1.7, col='#a98a63', dark='#6d5233')
    # ---------- 袖子、卷起来的袖口 ----------
    wm = g.both([(616, 300), (648, 300), (668, 420), (648, 420), (640, 362), (622, 350), (614, 312)]) + g.both([(616, 300), (648, 300), (668, 420), (648, 420), (640, 362), (622, 350), (614, 312)], 'B')
    SM = lambda p: F.pic(SA, SD, SL, parts=(p,), no=NO, tol=.2, side=lambda x, d, y: d - 22, mask=wm)
    SB = [[(436, 290), (470, 276), (500, 280), (514, 320), (506, 388), (482, 388), (482, 364), (460, 364), (460, 388), (443, 384), (438, 340)]]
    ST = [((582, 258), (588, 302), -16, 19), ((596, 259.5), (590, 318), -17, 26.5), ((608, 266), (591, 333), -18, 31.5), ((617, 277), (592, 347), -18.5, 34), ((623, 291), (592, 358), -19, 34), ((628, 305), (592, 367), -19, 33.5), ((633, 322), (592, 376), -19, 33), ((638, 341), (592.5, 385), -19, 33), ((643, 354), (593, 392), -19, 33.5), ((645.5, 366), (595, 399), -18.5, 34), ((646, 376), (598, 404), -18, 33), ((645, 385), (602, 408), -17.5, 30)]
    SV = sidewin(g, SB, -22, SM('sleeve')); SV.layers += [R.line('F', q(P_), '#6a4f35', w_, both=True) for P_, w_ in (([(608.5, 276), (607, 290), (604, 307), (599.5, 328), (595, 352)], 1.7), ([(611.5, 333), (606, 350), (599.5, 380)], 1.6))] + [R.line('B', q(P_), '#6a4f35', w_, both=True) for P_, w_ in (([(608, 276), (606, 297), (602, 320), (594, 352)], 1.7), ([(610, 303), (604, 325), (595, 348)], 1.5))]
    F.tube('sleeve', g.S(ST), SV, 'sleeve', n=36, rows=38, cap0=True)
    CS = [((642, 376), (602, 395), -17.5, 29), ((647, 379.5), (596, 395.5), -17.5, 34), ((651, 387), (594, 402), -17.5, 36.3), ((654, 398), (596.5, 412), -17, 36.6), ((656, 408), (600, 423), -16.5, 35.8), ((655, 415), (604, 430), -16.5, 34), ((650, 417), (609, 431), -16, 30), ((647.5, 411), (612, 427), -15.5, 24.5), ((646, 402), (611, 419), -15.5, 22.5)]
    CB = [[(441, 398), (459, 392), (459, 422), (444, 424)], [(482, 391), (506, 399), (504, 424), (482, 420)]]
    F.tube('cuff', g.S(CS), sidewin(g, CB, -22, SM('cuff')), 'arm', n=36, rows=22)
    forearm(g, [((647, 398), (608, 415), -15, 21.5), ((652, 412), (609.5, 428), -14.5, 22.5), ((657.5, 427), (613.5, 442), -12, 22.8), ((662, 443), (619, 458), -9, 22.2), ((664.5, 462), (621, 472), -5, 21), ((667, 480), (631, 489), -2, 19.5), ((671, 500), (640, 506), 3, 17.5), ((672.3, 515), (648.3, 519), 8.5, 14), ((673, 527), (650, 530), 11.5, 12.2), ((672.5, 535), (653, 537), 12.5, 10)], hand=((662, 12, 526), (676, 18, 604)), s=.98, thin=.94)
    # 臂章：一圈边、里面深一点；袖子上的扣带
    BD = [(-17, 314), (0, 309.5), (17, 314), (16, 338), (11, 344), (0, 351), (-11, 344), (-16, 338)]; dc = -18.5; F._bvh = {}
    def badge(ctx, cur):
        x, d, y = pos(ctx); P = A0(BD, float); p = np.stack([d - dc, y], 1); s = np.roll(P, -1, 0) - P; t = np.clip(((p[:, None] - P) * s).sum(-1) / (s ** 2).sum(-1), 0, 1); r = np.sqrt((((p[:, None] - P) - s * t[..., None]) ** 2).sum(-1)).min(1); m = smoothstep(3.6, 4.2, r)[:, None]; o = rgb('#c8aa7f') * (1 - m) + rgb('#b3926a') * m; l = (G(r - 3.9, .55) * .9)[:, None]; return (o * (1 - l) + rgb('#5f452c') * l).astype(F32)
    F.patch('badge', [(cx - d - dc, y) for d, y in BD], 1.9, ('sleeve',), Skin(rgb('#b3926a'), badge, shade=.2), 'sleeve', ang=90, both=True, rnd=1.2, grid=5, line=.5)
    ty = [367.5, 376, 386, 396, 406, 415, 420]; PN = [g.seat('t', cx - dc, y, ('sleeve', 'cuff'), 2.2, 90) for y in ty]; P = [p for p, _ in PN]; P[2] = (P[1] + P[3]) / 2 + [1.2, 0, 0]; N = [tuple(n) for _, n in PN]
    P += [P[-1] + [-4.5, 0, 3.2], P[-1] + [-11, 0, 2.2]]; N += [(.5, 0, .85), (0, 0, 1)]
    TB = c.flat(SA, lambda ctx, cur: (lambda m: cur * (1 - m) + rgb('#7d6244') * m)((G(np.abs(pos(ctx)[1] - dc) - 5.3, .45) * .7 * (ctx.uv[:, 0] < .86))[:, None]), shade=.22)
    F.strip('tab', P, [5, 15.5, 15.5, 15.5, 15.5, 15.5, 15.5, 15.5, 15.5], 2.8, TB, 'arm', out=N, n=26, both=True, sec=8, line=.5); g.button('tabbtn', cx - dc, 377.5, ('tab',), r=3.5, t=1.5, col='#a98a63', dark='#6d5233', mode='arm', ang=90, both=True)
    # ---------- 胸袋：袋身、中间的箱褶、袋盖、扣子 ----------
    PM = lambda p: F.pic(SA, SD, SL, parts=(p,), no=NO, tol=.2, views='F', edge=1.8); F._bvh = {}; F.patch('pocket', q([(540, 336), (588, 336), (587, 378), (581, 384.5), (564.5, 386.5), (546, 384.5), (539, 377)]), 1.7, ('shirt',), PM('pocket'), 'torso', both=True, rnd=1.5, grid=6, line=.5)
    F._bvh = {}; F.patch('pleat', q([(557.5, 340), (571.5, 340), (571, 385.3), (557, 385.8)]), 1.2, ('pocket',), c.flat(SA, R.band('y', 344, 354, SD, soft=3, alpha=.75), shade=.2), 'torso', both=True, rnd=.5, bev=.6, grid=7, line=.45, sink=.8); F._bvh = {}
    fl = lambda x, d, y: np.maximum(G(y - (pch([(541, 337), (565, 343.5), (588.5, 336)], np.clip(511.5 + np.abs(x - cx), 541, 588.5), 1)), .5), G(np.abs(x - cx) - 73.4, .5)) * (np.abs(x - cx) > 30)
    F.patch('flap', q([(541.5, 319), (588, 321.5), (589.5, 339), (565, 347), (540.5, 340)]), 2.6, ('pocket', 'shirt'), c.flat(SA, stitch(fl), shade=.2), 'torso', both=True, rnd=1.4, grid=6, line=.55, flat_=.8, sink=2.2); g.button('pbtn', X(565), 334, ('flap',), r=3.9, t=1.7, col='#a98a63', dark='#6d5233', both=True)
    # ---------- 肩章 ----------
    sn = ('shirt', 'sleeve'); F._bvh = {}; PN = [g.above(sn, X(x), -15, 1.9) for x in (562, 570, 579, 588, 597, 605, 611)]; P = [p for p, _ in PN]; N = A0([n for _, n in PN]); N = [tuple(v) for v in (N * .5 + N.mean(0) * .5)]
    ep = lambda ctx, cur: (lambda m: cur * (1 - m) + rgb('#7d6244') * m)((np.maximum(G(np.abs(ctx.uv[:, 1] - .5) - .315, .012) * 0, G(np.abs(pos(ctx)[1] + 15) - 9.0, .5)) * .6)[:, None])
    F.strip('epaulet', P, [23, 24, 25, 25.5, 26, 26, 25.5], 3.0, c.flat(SL, ep, shade=.25), 'sleeve', out=N, n=20, both=True, sec=8, line=.5); F._bvh = {}; p, n = g.above(('epaulet',), X(580), -15, 0.0); T_.blob('epbtn', p + n * .6, (4.0, 4.2, 1.9), c.flat('#a98a63'), 'sleeve', both=True, n=12, line=.4)
    # ---------- 绿领巾：绕肩一圈、后面一个三角、前面打结垂两条 ----------
    KM = lambda *p: F.pic(GR, GD, '#94a05c', tol=.26, parts=p, no=(SA, SD, SL), edge=2.2)
    A = [(515, 40, 280), (523, 38, 270), (533, 34, 258), (541, 24, 248), (546, 10, 241), (546, -8, 238), (543, -24, 238), (536, -38, 239), (525, -45, 240), (511.5, -48, 240)]
    B = [(516, 46, 290), (528, 45, 288), (543, 41, 283), (556, 31, 272), (567.5, 14, 260), (576, -5, 252.5), (573, -26, 256), (558, -50, 264), (536, -63, 280), (511.5, -70, 299)]
    drape(g, 'kerchief', A, B, KM('kerchief'), ('shirt', 'sleeve'), n=61, k=9, up=2.2, th=2.6, puff=1.8)
    F._bvh = {}; kd = lambda y, o: g.seat('k', cx, y, ('shirt', 'placket'), 0.0)[0][1] + o; el = lambda y, a, b, d, n=20: np.stack([cx + a * np.sin(np.linspace(0, 2 * np.pi, n, endpoint=False)), d + b * np.cos(np.linspace(0, 2 * np.pi, n, endpoint=False)), np.full(n, float(y))], 1); d0 = kd(288, 6)
    F.add(R.loft('knot', [el(275.5, 5, 4, d0 - 1), el(276.5, 8.2, 6.2, d0), el(281, 10.2, 8.2, d0 + .6), el(288, 9.6, 8.4, d0 + .8), el(295, 7.6, 7.0, d0 + .6), el(298.5, 6.2, 5.4, d0), el(299.5, 3.6, 3.2, d0 - .6)], KM('knot'), cap0=True, cap1=True, line=.5), 'chest')
    for s in (1, -1):
        P, N = [], []
        for x, y, o in ((515, 292, 4.5), (522, 303, 4.6), (529.5, 318, 4.4), (535.5, 334, 5.2), (540, 350, 6.6), (543, 364, 7.0)): p, n_ = g.seat('w', cx + s * (x - 511.5), y, ('shirt', 'pocket', 'flap'), o); P.append(p); N.append(tuple(n_ * .5 + A0([0, .5, 0])))
        F.add(R.ribbon('tail' + 'LR'[s < 0], P, [7, 17, 24, 27, 27.5, 24, 18.5, 11, .8], 4.4, KM('tail' + 'LR'[s < 0]), out=N, n=21, round_=1.0, sec=8, line=.5), 'chest')
    # ---------- 翻领 ----------
    F._bvh = {}; ST = [((523, 30, 265), (526.5, 35, 257.5), (558, None, 280)), ((529.5, 23, 254), (533, 28, 246), (558, 26, 268)), ((534, 13, 246), (538.5, 17, 234.5), (557, 10, 254)), ((535, 2, 240), (540, 4, 226), (555.5, -8, 244.5)), ((533, -12, 237), (538, -13, 220.5), (551.5, -25, 238.5)), ((526, -25, 236), (531, -29, 216.5), (541.5, -43, 236)), ((518, -32, 235.5), (521.5, -38, 215), (527, -51, 235)), ((511.5, -34, 235.5), (511.5, -40.5, 214.5), (511.5, -53, 235))]; S = []
    for i, (I, K_, O) in enumerate(ST):
        I, K_ = A0(I, float), A0(K_, float)
        if O[1] is None: O = g.seat('c', X(O[0]), O[2], ('shirt', 'kerchief'), 1.6)[0] - [cx - 511.5, 0, 0]
        else:
            O = A0(O, float)
            try: O[2] = min(O[2], g.above(('shirt', 'kerchief', 'epaulet'), X(O[0]), O[1], 1.4)[0][2])
            except (TypeError, IndexError): pass
        w = O - K_; m1 = K_ * .62 + O * .38; m2 = K_ * .3 + O * .7; ou = A0([m1[0] - 511.5, m1[1] + 8, 0]); ou /= np.linalg.norm(ou) + 1e-6; ou = ou * .75 + A0([0, 0, -.66]); S.append([I, I * .42 + K_ * .58 - ou * [1, 1, 0] * .4, K_, m1 + ou * 2.4, m2 + ou * 1.6, O, O - ou * 2.0, m1 - ou * .6])
        if i < 3:
            for j, u_ in ((3, 3.2), (4, 2.8), (5, 2.2)):
                try: S[-1][j][1] = max(S[-1][j][1], g.seat('c', X(S[-1][j][0]), S[-1][j][2], ('shirt', 'kerchief'), 0.0)[0][1] + u_)
                except (TypeError, IndexError, ValueError): pass
    S = A0(S); S[..., 0] += cx - 511.5; full = np.concatenate([S, S[:-1][::-1] * [-1, 1, 1] + [2 * cx, 0, 0]]); L = np.stack([arcpath(full[:, k], 47) for k in range(8)], 1); L = [resample(np.vstack([catmull(v[[0, 1, 2, 3, 4, 5]], 50), v[6:7], v[7:8], v[:1]]), 27)[:-1] for v in L]; LL = A0([np.linalg.norm(np.diff(np.vstack([v, v[:1]]), axis=0), axis=1).sum() for v in L])
    def colp(ctx, cur):
        v = ctx.uv[:, 1]; x, d, y = pos(ctx); k = np.clip(smoothstep(.27, .16, v) * .75 + smoothstep(.72, .80, v) * .8, 0, .85)[:, None]; o = rgb(SA) * (1 - k) + rgb(SD) * k; t = np.abs(ctx.uv[:, 0] - .5) * 2; l = np.maximum(G(v - .575, .008), G(t - .965, .006) * (v > .3) * (v < .6)) * .6 * (v < .65); l = l[:, None]; return (o * (1 - l) + rgb('#8a6f4e') * l).astype(F32)
    F.add(R.loft('collar', L, Skin(rgb(SA), colp, shade=.22), cap0=True, cap1=True, line=.55), 'chest')
    # ---------- 短裤、翻边 ----------
    dn = F.pic(OL, OD, '#8b865c', parts=('pelvis', 'leg'), no=(SKIN, '#e9b292', LE, SA), tol=.2, side=lambda x, d, y: d, mask=[('S', [(470, 450), (538, 450), (545, 625), (500, 640), (480, 600)])] + g.both([(425, 450), (600, 450), (600, 487), (425, 487)])[:1] + [('B', [(420, 450), (600, 450), (600, 486), (420, 486)])])
    LR = [(y, X(x), w, d, f, b) for y, x, w, d, f, b in [(594, 562, 49.2, -2, 60, 63), (606, 562.6, 48.7, -3, 59, 61), (618, 564, 47.6, -4, 58, 59.5), (630, 565.6, 47.4, -5, 57.5, 58.5), (642, 567, 47, -6, 57, 57.5), (655, 568, 46.6, -6.5, 56.5, 57), (666, 568.6, 46, -7, 55.5, 56)]]; k9 = [(451, 75, 58, 58, 2.35), (453, 79.4, 63, 62.6, 2.35), (462, 79.8, 63, 63, 2.35), (474, 80.6, 62.8, 64, 2.35), (486, 84, 62.6, 66, 2.35), (498, 87, 62.4, 68.5, 2.35), (510, 89, 62.2, 70.5, 2.35), (522, 91.5, 62, 72, 2.35), (534, 94, 62, 72.5, 2.35), (546, 95.5, 62, 72, 2.35), (558, 96.8, 62, 70, 2.35), (572, 98, 61.5, 67, 2.35)]
    dn.layers += [R.line('F', q([(506.5, 486), (507, 520), (508.5, 556), (510.8, 580)]), '#33301a', 1.7, taper=.1), R.line('F', q([(522, 490), (522, 520), (521.6, 539), (517.5, 548.5), (509.5, 555)]), '#33301a', 1.5, taper=.3), R.line('B', [(cx, 484), (cx, 530), (cx, 578)], '#33301a', 1.6, taper=.1), R.line('B', [(cx + 4, 574), (cx + 22, 577), (cx + 42, 581)], '#33301a', 1.6, both=True), R.line('B', [(cx + 3, 577), (cx + 17, 590), (cx + 33, 605)], '#33301a', 1.6, both=True)]
    F.pants(dn, k9, LR, 580, end=3); CF = [(653, 568.6, 45.6, -7, 55, 55.5, 12, 6), (647, 568.8, 47.4, -7, 57, 57.6, 13, 7), (645.8, 569, 48.8, -7, 58.4, 59, 13.4, 7.4), (648, 569, 49.6, -7, 59.2, 59.8, 13.3, 7.2), (657, 569, 49.8, -7, 59.4, 60, 12, 5.4), (666, 569, 49.6, -7, 59.2, 59.8, 10.6, 3.6), (672.5, 569, 49.0, -7, 58.6, 59.2, 10, 2.8), (675, 569, 47.6, -7, 57, 57.6, 9.6, 2.5), (674, 569, 45.4, -7, 54.8, 55.2, 9, 2.5), (667, 569, 44.6, -7, 53.8, 54.2, 9, 2.5)]
    def cfp(ctx, cur):
        x, d, y = pos(ctx); n = ctx.nrm; i = -n[:, 0] * np.where(x >= cx, 1, -1); k = np.clip(smoothstep(.15, .75, i) * .75 + smoothstep(.45, .85, n[:, 1]) * smoothstep(.3, -.3, i) * .0, 0, .8)[:, None]; o = cur * (1 - k) + rgb(OD) * k; l = (G(d + 7, .6) * (i < -.6) * .8)[:, None]; hi = (G(n[:, 0] * np.where(x >= cx, 1, -1) - .45, .25) * (n[:, 1] < 0) * .25)[:, None]; o = o * (1 - hi) + rgb('#8f8a62') * hi; return (o * (1 - l) + rgb('#33301a') * l).astype(F32)
    def cuffring(y, x, w, d, f, b, dip, inn): P = oval(X(x), w, d, f, b, y, dip); t = np.clip(-(P[:, 0] - X(x)) / w, 0, 1); P[:, 2] += inn * t ** 1.6; return P
    F.add(R.loft('turnup', [cuffring(*v) for v in CF], c.flat('#807a54', cfp, shade=.25), line=.55), 'pants', both=True)
    OT = c.T; c.T = [(t[0], t[1], t[2], t[3], t[4]) for t in k9]; F._bvh = {}; F.patch('welt', q([(533, 507.5), (580.5, 504.5), (581, 512), (533.5, 515.5)]), 1.5, ('pelvis',), c.flat('#807a53', lambda ctx, cur: (lambda m: cur * (1 - m) + rgb('#3b371f') * m)((G(pos(ctx)[2] - (511 - (np.abs(pos(ctx)[0] - cx) - 22) * .06), .5) * .8)[:, None])), 'hips', ang=180, both=True, rnd=1.0, grid=6, line=.45)
    # ---------- 皮带、裤袢、方扣 ----------
    yb = lambda x, d: 467.5 + 7 * np.clip(d / 62, 0, 1) ** 1.5 + 3.5 * np.clip(-d / 64, 0, 1) ** 1.5
    def bp(ctx, cur):
        x, d, y = pos(ctx); e = y - yb(x, d); o = cur * (1 - .30 * smoothstep(.45, .95, np.abs(ctx.nrm[:, 0])))[:, None]; u = x - cx; l = G(np.abs(e) - 9.4, .5) * .55; fr = d > 20; tp = np.hypot(np.maximum(u - 62, 0) * 1.25, e) ; l = np.maximum(l, G(tp - 11.3, .8) * (u > 62) * fr)
        for h in (-27.5, 9.0, 32.5): l = np.maximum(l, smoothstep(2.2, 1.5, np.hypot(u - h, e)) * fr)
        dk = ((u > 62) & (tp > 11.5) & fr)[:, None] * .35; o = o * (1 - dk); l = l[:, None]; return (o * (1 - l) + rgb('#2a160d') * l).astype(F32)
    T_.girdle('belt', Skin(rgb(LE), bp, shade=.3), yb, 11.4, t=2.6, n=84); LP = lambda: c.flat('#85805a', shade=.25); F._bvh = {}
    def loop(nm, x, back=False, both=False, w=8.5, col=None):
        p = [T_.on_girdle(X(x), o, back) + [0, 0, e] for e, o in ((-14.2, .2), (-11.6, 4.2), (-6, 4.9), (0, 5.0), (6, 4.9), (11.6, 4.2), (14.2, .2))]; a = p[3] - [cx, 0, 0]; n = A0([a[0] / 80 ** 2, a[1] / 62 ** 2, 0]); n /= np.linalg.norm(n); F.strip(nm, p, w, 2.4, col or LP(), 'hips', out=tuple(n), n=15, both=both, sec=8, line=.45)
    loop('loop', 559, both=True); loop('loopb', 511.5, back=True, w=10); loop('loopc', 559, back=True, both=True); loop('keeper', 531.5, w=6.6, col=c.flat('#8c5b41', shade=.3))
    a = np.linspace(0, 2 * np.pi, 41)[:-1]; e = 2 / 7; sg = lambda v: np.sign(v) * np.abs(v) ** e; x0, x1 = X(495.5), X(523); P = np.stack([T_.on_girdle(x, 4.6) for x in (x0 + x1) / 2 + (x1 - x0) / 2 * sg(np.sin(a))]); P[:, 2] += 13.4 * sg(np.cos(a)); F.hoop('buckle', P, 2.1, c.flat(BR, shade=.3), 'hips', line=.4); p0, p1 = T_.on_girdle(X(495.5), 5.4), T_.on_girdle(X(505.5), 5.2); F.strip('prong', [p0, (p0 + p1) / 2 + [0, .5, 0], p1], 3.4, 2.6, c.flat('#dcc186', shade=.25), 'hips', both=False, n=8, line=.4); c.T = OT
    # ---------- 光腿、长袜 ----------
    KL = [(660, 566, 33, -7, 34, 35), (680, 564.5, 31.2, -8, 32, 33), (700, 564, 28.6, -10.5, 30, 30.5), (714, 564.8, 27.2, -12.5, 29, 29), (726, 565.8, 26.4, -14.5, 27.8, 28), (738, 567, 26.6, -17, 27, 28), (750, 568, 27.8, -19.5, 27.5, 29), (764, 568.6, 28.6, -21.5, 28.5, 30.5), (780, 568.6, 28.6, -22.5, 28.5, 30.5), (790, 568.6, 27, -22.5, 27, 29)]
    kn = [R.area('F', [(X(a_), b_) for a_, b_ in P_], col, both=True, alpha=al, soft=sf) for P_, col, al, sf in (([(551, 728), (560, 722), (574, 724), (578, 736), (566, 745), (554, 740)], '#eeb592', .75, 4), ([(1, 1), (2, 1), (2, 2)], '#e0a585', 0, 1))] + [R.line('F', q(P_), '#b4765a', 1.1, both=True) for P_ in ([(549, 722), (553, 729), (556, 737)], [(579, 717), (578, 727), (575, 737)])] + [R.band('y', 600, 692, '#e0a585', soft=1.6, alpha=.9, wave=lambda x, d, y: -10 * np.clip(1 - ((np.abs(x - cx) - 56) / 34) ** 2, 0, 1)), R.line('B', q([(557, 728), (566, 726.5), (575, 729)]), '#c98b6c', 1.0, both=True), R.line('B', q([(553, 713), (554, 722), (552, 731)]), '#c98b6c', 1.1, both=True), R.line('B', q([(582, 713), (580, 722), (582, 730)]), '#c98b6c', 1.1, both=True), lambda ctx, cur: (lambda k: cur * (1 - k) + rgb('#e0a585') * k)((smoothstep(.2, .85, -ctx.nrm[:, 0] * np.where(pos(ctx)[0] >= cx, 1, -1)) * .55)[:, None])]
    ly = np.linspace(660, 790, 20); F.add(R.loft('knee', [oval(X(v[0]), v[1], v[2], v[3], v[4], y, n=34) for y, v in zip(ly, pch(KL, ly))], Skin(rgb(SKIN), *kn, shade=.2), line=.5), 'pants', both=True)
    for p in c.P.parts:
        if p.name in ('knee', 'knee_r'): x, d, y = R.art(np.asarray(p.v)); kmid_ = np.interp(y, ly, pch(KL, ly)[:, 2]); p.line = p.line * (1 - np.clip(smoothstep(20, 8, d - kmid_) * smoothstep(696, 706, y) * smoothstep(766, 756, y), 0, 1))      # 膝盖弯：跑步时折得很深，描边会戳出一个黑点
    SK = [(774, 568.5, 27.6, -22.5, 28, 30, 5), (771.5, 568.5, 30, -22.5, 30, 32, 6.5), (773, 568.5, 30.8, -22.5, 30.8, 32.8, 6.5), (786, 568.6, 30.6, -22.6, 30.6, 32.6, 6), (797, 569, 29.8, -22.6, 29.6, 31.4, 5), (800, 569.2, 28.8, -22.6, 28.8, 30.4, 4.6), (812, 569.8, 27, -23, 27.2, 28.6, 3.5), (828, 570, 24.4, -24.4, 24.8, 25.6, 2), (844, 570, 22.2, -26, 22.6, 23.4, 1), (860, 569.4, 20.8, -27.4, 21.4, 22.2, 0), (886, 569, 20.4, -28, 21, 21.6, 0)]
    def sockp(ctx, cur):
        x, d, y = pos(ctx); a_ = np.arctan2(np.abs(x - cx) - 57.3, d + 22); dip = np.abs(np.cos(a_)) ** 1.6; top = smoothstep(800.5, 799, y - 4.6 * dip); r = np.abs(((a_ * 15 / np.pi) % 1) - .5) * 2; l = top * smoothstep(.30, .12, r) * .62 * smoothstep(773, 780, y - 6 * dip); l = np.maximum(l, G(y - (799.8 + 4.6 * dip), .7) * .75); k = smoothstep(.25, .8, -ctx.nrm[:, 0] * np.where(x >= cx, 1, -1)) * .5 + smoothstep(.6, .95, ctx.nrm[:, 1]) * .25; k = np.clip(k, 0, .7)[:, None]; o = cur * (1 - k) + rgb('#776b62') * k; l = l[:, None]; return (o * (1 - l) + rgb('#4f463f') * l).astype(F32)
    F.add(R.loft('sock', [oval(X(x), w, d, f, b, y, dip, n=34) for y, x, w, d, f, b, dip in SK], Skin(rgb(SO), sockp, shade=.22), line=.5), 'pants', both=True)
    boots(g)
    return g.done()


def boots(g):
    """系带登山靴：深色软靴口、鞋舌、粗鞋带蝴蝶结、后面的提带和一条竖皮、带齿的厚底"""
    c, F, T_, R, cx, X = g.c, g.F, g.T, g.R, g.cx, g.X; pos = lambda ctx: R.art(ctx.pos); turn = 20; org = (X(573), -14, -14); w = 26.4; CO, DK, LN = rgb('#9c6a45'), rgb('#744a32'), rgb('#27160e')
    top = [(1, 862), (2, 876), (4.5, 889), (9, 900), (14.5, 909), (22, 919), (32, 928), (46, 934.5), (60, 938), (69.5, 943), (75, 951), (77, 961), (77.4, 966)]; back = [(862, -58.5), (876, -58), (890, -58.5), (903, -59), (912, -58), (924, -62.5), (940, -65.5), (955, -66.5), (966, -67)]
    plan = [(-67.5, 0, 0), (-65.5, 9, 0), (-61, 16, 0), (-53, 21, 0), (-40, 23.8, 0), (-26, 23.4, .5), (-10, 22.8, 1), (8, 24.6, 2), (28, 28.6, 3), (45, 30.4, 3.5), (59, 28.8, 3), (68, 23.6, 2), (74, 15.5, 1), (77.5, 7.5, .5), (78.8, 0, 0)]
    soles = [(-68, 954, 976), (-40, 957, 979), (-28, 958.5, 979), (-25, 959, 970.5), (-10, 961.5, 971), (2, 963.5, 977), (24, 966, 981), (46, 966.5, 981), (63, 963.5, 978), (79, 957.5, 972)]
    loc = lambda ctx: (lambda x, d, y: (lambda O, fv, lv, o0, X_: ((X_ - O[0]) * fv[0] + (d - O[1]) * fv[1] + o0, (X_ - O[0]) * lv[0] + (d - O[1]) * lv[1], y))(*F.bt, np.where(x >= cx, x, 2 * cx - x)))(*pos(ctx))
    ys = lambda u: np.interp(u, [q[0] for q in soles], [q[1] for q in soles])

    def paint(ctx, cur):
        u, v, y = loc(ctx); av = np.abs(v); o = np.repeat(CO[None], len(u), 0); k = np.clip(smoothstep(-36, -60, u) * .55 + smoothstep(-13, -1, y - ys(u)) * .55 + smoothstep(.3, .9, -v / 26) * .25, 0, .8)[:, None]; o = o * (1 - k) + DK * k; ln = np.zeros(len(u))
        tg = smoothstep(8.6, 7.4, av) * (u > -20) * (u < 33) * (y < 930); o = o * (1 - tg[:, None]) + DK * .92 * tg[:, None]; ln = np.maximum(ln, G(av - 8.4, .8) * (u > -20) * (u < 34) * (y < 931) * .95); ln = np.maximum(ln, G(np.hypot(av, (u - 30) * 1.2) - 9.4, .8) * (u > 30) * .9)
        s_ = u - (27 - 18 * np.clip((y - 936) / 22, 0, 1)); hc = -24 - 38 * np.clip(1 - (y - 915) / 42, 0, 1) ** 1.8; ln = np.maximum(ln, G(u - hc, 1.0) * (y > 914) * (u < -18) * .9)                # 后跟那块
        yv = np.interp(u, [-12, -4, 6, 20, 36, 41], [958, 949, 944.5, 944.5, 947.5, 948.5]); ln = np.maximum(ln, G(y - yv, .95) * (u > -12) * (u < 41) * smoothstep(8, 12, av) * .9); ln = np.maximum(ln, G((u - 41) - (y - 948.5) * -.32, 1.0) * (y > 934) * (y < 949) * smoothstep(8, 12, av) * .9)            # 鞋帮往前伸的那一片
        hi = (G(u - 63, 6) * G(v - 9, 7) * (y < 952) * .30 + G(u - 48, 8) * G(v - 14, 5) * .16)[:, None]; o = o + (1 - o) * hi; ln = np.maximum(ln, smoothstep(-2.2, -.6, y - ys(u)) * .5)[:, None]; return (o * (1 - ln) + LN * ln).astype(F32)

    def spaint(ctx, cur):
        u, v, y = loc(ctx); t = y - ys(u); o = cur * (1.16 - .30 * smoothstep(3, 15, t) - .22 * smoothstep(-34, -48, u))[:, None]; l = np.maximum(G(t - 4.6, .75) * .7, smoothstep(.34, .24, np.abs(((u * .075) % 1) - .5) * 2) * smoothstep(11.5, 13, t) * .75)[:, None]; return (o * (1 - l) + LN * l).astype(F32)
    P_ = F.boot(Skin(CO, paint, shade=.24), Skin(rgb('#564739'), spaint, shade=.24), org, turn, back, top, plan, soles, (w, 2.25), [966, 962, 957, 952, 947.5, 944, 941, 938.5, 936.5, 934.5, 932, 929, 925, 920, 914, 907, 899, 891, 883, 876, 870.5], name='boot')
    a = math.radians(turn); r = A0([math.cos(a), -math.sin(a)]); uc = cx + (org[0] - cx) * r[0] + org[1] * r[1]; nf = A0([math.sin(a), math.cos(a), -.35]); lv, fv, dn = A0([r[0], r[1], 0]), A0([math.sin(a), math.cos(a), 0]), A0([0, 0, 1.0]); pr = lambda u, v, y: P_(A0([u], float), A0([v], float), A0([y], float))[0]
    um, hl = -28.5, 30.5; cs = lambda t, w_, l, y: P_(np.cos(t) * l + um, np.sin(t) * w_, np.full(len(t), float(y))); tt = np.linspace(0, 2 * np.pi, 48, endpoint=False)
    F.add(R.loft('boot_rim', [cs(tt, w + .3, hl + .3, 875), cs(tt, w + 1.2, hl + 1.2, 870), cs(tt, w - .2, hl - .2, 868.2), cs(tt, w - 3, hl - 3, 870), cs(tt, w - 3.4, hl - 3.4, 884)], c.flat('#7a4e35', shade=.2), line=.45), 'foot', both=True)
    # 软靴口：绕后面大半圈，厚厚一条
    A = np.radians(np.linspace(62, 308, 39)); sec = [(-3.4, 874), (-3.0, 866.5), (-1.2, 863), (1.6, 862), (4.2, 864.5), (5.4, 871), (5.3, 879), (4.2, 886), (2.2, 889), (.2, 888), (-1.0, 882)]; ring = []
    for i, t in enumerate(A): k = float(np.interp(min(i, len(A) - 1 - i), [0, 1, 2.2], [.62, .9, 1.0])); ring.append(np.concatenate([cs(A0([t]), w + o * k, hl + o * k, 875.5 + (y - 875.5) * (.86 + .14 * k)) for o, y in sec]))
    F.add(R.loft('bootpad', ring, c.flat('#574538', lambda ctx, cur: cur * (1 + .12 * smoothstep(884, 866, pos(ctx)[2]) - .22 * smoothstep(880, 889, pos(ctx)[2]))[:, None], shade=.28), cap0=True, cap1=True, line=.5), 'foot', both=True)
    # 鞋舌：比靴口高出来一截，圆头
    T_.strap('tongue', [pr(9, 0, 901), pr(5.5, 0, 890), pr(3.6, 0, 878), pr(2.6, 0, 868), pr(.4, 0, 862.5), pr(-1.6, 0, 860.8)], [15, 19, 23, 26, 25, 18], 4.6, '#a06d48', 'foot', out=tuple(fv), n=16, both=True)
    F._bvh = {}; LC = c.flat('#a8714c', shade=.2); EY = np.linspace(894, 927, 5); pt = lambda U_, Y_: F.drop(('boot', 'tongue'), np.ravel(U_) + uc, np.ravel(Y_), turn)[0]
    for i in range(4):
        for j in (0, 1): t = np.linspace(0, 1, 7); t2 = t if j == 0 else 1 - t; m_ = pt(-9.6 + 19.2 * t2, EY[i] + (EY[i + 1] - EY[i]) * t); F.strip(f'lace{i}{j}', m_ + nf * (1.3 + 1.2 * j), 3.5, 2.6, LC, 'foot', out=tuple(nf), n=8, line=.34, sec=6, dense=.7)
    for i in range(5):
        for s_ in (1, -1): q = pt([s_ * 11.6], [EY[i]])[0]; e = np.linspace(0, 2 * math.pi, 9, endpoint=False); f3 = nf / np.linalg.norm(nf); u3 = np.cross(lv, f3); F.add(R.loft(f'eye{i}{"ab"[s_ < 0]}', [q + f3 * z + np.outer(np.cos(e) * ra, lv) + np.outer(np.sin(e) * ra, u3) for ra, z in ((2.3, -.4), (2.2, 1.0), (1.1, 1.0), (.9, .3))], c.flat('#b3a08c'), cap1=True, line=.25), 'foot', both=True)
    t = np.linspace(-1, 1, 7); F.strip('lacetop', pt(10.5 * t, 889.5 + 1.2 * t * 0) + nf * 1.6, 3.5, 2.6, LC, 'foot', out=tuple(nf), n=8, line=.34, sec=6); kn = pt([0], [888])[0] + nf * 4.6
    for s_ in (1, -1):
        L_ = [kn, kn + lv * 7 * s_ - dn * 4 + nf * 2.2, kn + lv * 15 * s_ - dn * 1 + nf * 2, kn + lv * 19 * s_ + dn * 7 + nf * .6, kn + lv * 16 * s_ + dn * 14 + nf * .6, kn + lv * 10 * s_ + dn * 10 + nf * 1.5, kn + lv * 4 * s_ + dn * 3 + nf * 1.5, kn]; F.strip(f'bow{"ab"[s_ < 0]}', A0(L_), 3.5, 2.7, LC, 'foot', out=tuple(nf), n=19, line=.36, sec=6, dense=.7)
        L_ = [kn, kn + lv * 4 * s_ + dn * 8 + nf * 2.2, kn + lv * 9 * s_ + dn * 19 + nf * 3, kn + lv * 11.5 * s_ + dn * 30 + nf * 5]; F.strip(f'bowt{"ab"[s_ < 0]}', A0(L_), 3.3, 2.5, LC, 'foot', out=tuple(nf), n=10, line=.34, sec=6, dense=.6)
    T_.blob('bowknot', kn + nf * 1.2, (4.4, 3.2, 3.8), LC, 'foot', both=True, line=.4)
    bk = tuple(-fv); T_.strap('heelloop', [pr(u, 0, y) for u, y in ((-62, 894), (-66.5, 890), (-70.5, 883), (-70.5, 877), (-67, 874.5), (-64, 877), (-63.4, 885))], 12, 2.6, '#a06d48', 'foot', out=[bk, bk, bk, tuple(-fv * .3 - dn), tuple(-dn), tuple(fv), tuple(fv)], n=17, both=True)
    T_.strap('heelstrip', [pr(u, 0, y) for u, y in ((-61.8, 885), (-60.6, 896), (-60.2, 908), (-62.4, 919))], 12.5, 2.4, '#a06d48', 'foot', out=bk, n=9, both=True)
