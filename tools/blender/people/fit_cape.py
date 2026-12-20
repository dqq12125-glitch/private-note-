# 旅人：蓝色大斗篷（一整片布：肩上绕一圈、前面敞开、里子深一点、下摆有弧度和竖褶）+ 搭在背后的兜帽 + 圆扣针；枣红短袍（领口、袖口、下摆织带是叶子花）、米色里衣、交叉系绳的护腕、皮带皮包、灰裤子、翻口长靴
import math
import numpy as np
from kit.cast import *
from kit.fit import Fit, SKIN, smooth3
from kit.fine import pch, sup
from kit.base import F32, Skin, catmull, rgb, smoothstep
from kit.figure import arcpath, resample
from kit.human import Body, _BI

BL, BD, BH, BK = '#42598a', '#2d3f66', '#5c75a6', '#131c32'
LI, LH = '#2a3858', '#3e4f77'
MA, MD, ML, MK = '#9b636b', '#714450', '#ad7680', '#401f2a'
BE, BDK, BLT, BEK = '#c1ae93', '#8d7c67', '#cfc0a6', '#3a2c20'
LE, LD, LH2, LK = '#7d553b', '#553628', '#94694a', '#22130c'
PT, PD, PLT, PK = '#524d48', '#36312d', '#5f5a54', '#171310'
BO, BOD, BOH, BOK = '#7f5a40', '#563728', '#9a7250', '#23130c'
G = lambda v, w: np.exp(-(v / w) ** 2)
mixc = lambda cur, c, k: cur * (1 - k[:, None]) + rgb(c) * k[:, None]


class Wide(str):
    """绑骨头的方式还是 'coat'（胯以上跟身子、往下跟腿），只是左右腿之间过渡得很宽：斗篷是一整片，不能在正中间裂成两半；
    两侧贴着胳膊的地方跟上臂走一大半：跑起来胳膊往后摆，把布顶开，不会戳穿"""


_weights = Body.weights


def _wide(self, V, mode):
    W = _weights(self, V, mode)
    if not isinstance(mode, Wide): return W
    V = np.asarray(V, float); hx = abs(self.L['hipL'][0]); k = smoothstep(-1.5 * hx, 1.5 * hx, V[:, 0]); W = W.copy()
    for b in ('thigh', 'shin'): i, j = _BI[b + 'L'], _BI[b + 'R']; t = (W[:, i] + W[:, j]) * .94; W[:, _BI['hips']] += (W[:, i] + W[:, j]) * .06; W[:, i] = t * k; W[:, j] = t * (1 - k)
    S, E = self.L['shoulderL'], self.L['elbowL']; u = (S[2] - V[:, 2]) / (S[2] - E[2]); ax = np.abs(V[:, 0]) / abs(S[0]); o = smoothstep(.95, 1.3, ax); w = (.74 + .14 * o) * smoothstep(-.15, .35, u + .5 * o) * smoothstep(2.1, 1.0, u) * smoothstep(.30, .95, ax); W *= (1 - w)[:, None]
    for n_, sd in (('L', V[:, 0] >= 0), ('R', V[:, 0] < 0)): W[sd, _BI['uarm' + n_]] += w[sd]
    ix = np.argsort(-W, 1)[:, 4:]; np.put_along_axis(W, ix, 0, 1); return W / W.sum(1, keepdims=True)


Body.weights = _wide


def vine(u, v, step=17.6, s=1.0):
    """叶子花：一根细茎，一对一对斜着的叶子（u 沿着走、v 横着）→ 线的深浅"""
    a = ((u / step) % 1 - .5) * step; l = G(v - .5 * s * np.sin(u / step * 2 * np.pi), .62) * .8
    for g_ in (1, -1):
        ph = math.radians(34); q0, q1 = a + 1.2, v - g_ * 4.5 * s; p = q0 * math.cos(ph) + q1 * math.sin(ph) * g_; r = -q0 * math.sin(ph) * g_ + q1 * math.cos(ph); L_ = 6.4; w = 2.7 * s * np.clip(1 - (p / L_) ** 2, 0, 1); l = np.maximum(l, np.maximum(G(np.abs(r) - w, .62) * (np.abs(p) < L_ + .4), G(r, .4) * (np.abs(p) < L_ * .2) * 0))
    return l


def trim(cur, e, u, H, side, step=17.6):
    """一道织带：e 离边多远（0 = 边上），H 多宽；两条浅边、中间叶子花；side 0..1 压暗"""
    m = smoothstep(H + .6, H - .4, e) * (e > -3); o = np.repeat(rgb('#a56d77')[None], len(e), 0); st = np.maximum(smoothstep(5.0, 4.4, e), smoothstep(H - 5.2, H - 4.6, e)); o = mixc(o, '#c48b94', st * .9); k = np.clip(side, 0, 1); o = mixc(o, MD, k * .62)
    l = np.maximum.reduce([G(e - 5.0, .62), G(e - (H - 5.0), .62), G(e - H, .7)]) * .9; l = np.maximum(l, vine(u, e - H / 2, step, (H - 10) / 22 * 1.06) * .88); o = mixc(o, MK, l); return (cur * (1 - m[:, None]) + o * m[:, None]).astype(F32)


def sidewin(g, polys, off, mat):
    """外侧那一面直接照侧面高清图（polys 图上的一块，off = 图上的 d − 模型的 d）"""
    F = g.F; from kit.fine import bil, K, Y0; import kit.fine as fi
    def layer(ctx, cur):
        x, d, y = F.R.art(ctx.pos); n = ctx.nrm; u = F.cx + d + off; w = smoothstep(.60, .78, n[:, 0] * np.where(x >= F.cx, 1, -1)); m = np.zeros(len(x))
        for P in polys:
            P = A0(P, float); e0, e1 = P, np.roll(P, -1, 0); q = np.stack([u, y], 1); k = np.where((w > 0) & (u > P[:, 0].min()) & (u < P[:, 0].max()) & (y > P[:, 1].min()) & (y < P[:, 1].max()))[0]
            if len(k): q = q[k]; s = e1 - e0; t = np.clip(((q[:, None] - e0) * s).sum(-1) / (s ** 2).sum(-1), 0, 1); r = np.sqrt((((q[:, None] - e0) - s * t[..., None]) ** 2).sum(-1)).min(1); m[k] = np.maximum(m[k], smoothstep(0, 6, r) * inpts(P, q))
        k = np.where(m * w > 0)[0]; out = cur.copy()
        if len(k): a, b = F.raw('S', u[k], y[k]); c = bil(F.im['S'], (a - fi.X0) * K - .5, (b - Y0) * K - .5); v = (m * w)[k][:, None]; out[k] = cur[k] * (1 - v) + c * v
        return out
    mat.layers.append(layer); return mat


def clear(F, P, names, gap):
    """这些点要在那几件衣服外面至少 gap，太近的往外推"""
    from mathutils import Vector
    F._bvh = {}; T = F.bvh(names); S = P.shape; Q = P.reshape(-1, 3).copy()
    for i, p in enumerate(Q):
        h = T.find_nearest(Vector(F.R.P(p)))
        if h[0] is None: continue
        x, d, y = F.R.art(np.asarray(h[0])[None]); n = np.asarray(h[1]); n = A0([n[0], -n[1], -n[2]]); v = p - A0([x[0], d[0], y[0]]); s = float(v @ n)
        if s < gap and np.linalg.norm(v) < 45: Q[i] = p + n * (gap - s)
    return Q.reshape(S)


def build():
    g = Fit('Cape'); c, F, T_, R, cx, X, q = g.c, g.F, g.T, g.R, g.cx, g.X, g.q; pos = lambda ctx: R.art(ctx.pos); out_ = lambda ctx: ctx.nrm[:, 0] * np.where(pos(ctx)[0] >= cx, 1, -1)
    # ---------- 枣红短袍 ----------
    TT = [(245, 38, 23, 40, 2.0), (255, 53, 31, 45, 2.05), (265, 64, 38, 49.5, 2.1), (278, 72, 46, 53.5, 2.2), (300, 78.5, 55, 58, 2.35), (330, 79, 60.5, 60, 2.35), (360, 77.5, 62.5, 58, 2.35), (388, 75.5, 64.5, 57, 2.35), (402, 78, 67.5, 58.5, 2.35), (411, 77.5, 67.5, 58.5, 2.35), (420, 73.5, 64, 56, 2.35), (436, 72, 62, 55, 2.35), (452, 73, 63, 57, 2.35), (470, 79, 66, 61, 2.35), (500, 88.5, 70, 66, 2.35), (530, 96, 73.5, 71, 2.35), (555, 101, 76.5, 74.5, 2.35), (572, 103.5, 78.5, 76.5, 2.35)]
    g.top(TT); c.yoke(286, chest=44); lift = lambda d: 17 * np.clip(np.abs(d) / 76, 0, 1) ** 1.5; tilt = lambda d, y: lift(d) * smoothstep(480, 572, y)
    TM = F.pic(MA, MD, ML, parts=('tunic',), no=(BL, LI, LE, BE, PT, '#d5cbb5'), tol=.2, views='F', mask=[('F', P_) for P_ in ([(X(474), 262), (X(548), 262), (X(546), 330), (X(512), 350), (X(478), 330)], [(X(425), 397), (X(598), 397), (X(598), 468), (X(578), 474), (X(578), 532), (X(538), 532), (X(538), 474), (X(474), 494), (X(474), 530), (X(470), 541), (X(396), 541), (X(396), 440)], [(X(396), 534), (X(628), 534), (X(628), 598), (X(396), 598)], [(X(583), 296), (X(606), 296), (X(606), 420), (X(583), 420)], [(X(418), 296), (X(441), 296), (X(441), 420), (X(418), 420)], [(X(545), 272), (X(606), 272), (X(606), 322), (X(580), 318), (X(546), 304)], [(X(478), 272), (X(418), 272), (X(418), 322), (X(444), 318), (X(477), 304)])])
    def tun(ctx, cur):
        x, d, y = pos(ctx); s = out_(ctx); k = smoothstep(.62, .95, np.abs(s)) * .62; k = np.maximum(k, G(y - 462, 9) * .5 * (y > 452)); k = np.maximum(k, smoothstep(.2, .6, -(-ctx.nrm[:, 1])) * .6); o = mixc(cur, MD, np.clip(k, 0, .8)); ax = np.abs(x - cx); fr = (d > 15)
        ou = np.interp(y, [278, 326, 343.5], [28.0, 18.8, 0]); in_ = np.interp(y, [270, 311], [9.5, 0]); e = (ou - ax) * np.interp(y, [318, 332], [.985, .70]); m = smoothstep(-.4, .6, e) * fr * (y < 345); b = np.repeat(rgb('#a56d77')[None], len(y), 0); b = mixc(b, '#c48b94', smoothstep(5.0, 4.4, e) * .95); b = mixc(b, MD, smoothstep(296, 270, y) * .55)
        xc = np.interp(y, [270, 300, 331], [17.6, 13.0, 5.5]); l = np.maximum.reduce([G(e, .7), G(e - 5, .6) * (ou > ax), vine(-y + 4, ax - xc, 16.0, .86) * (e > 6) * (ax > in_ + .5) * (y < 325)]) * .9 * fr * (y < 345.5); b = mixc(b, MK, np.clip(l, 0, 1)); o = o * (1 - m[:, None]) + b * m[:, None]; o = mixc(o, MK, G(e, .7) * .9 * fr * (y < 345))
        z = np.where(y > 520, 572 + lift(d) - y, 99.0); th = np.arctan2(x - cx, d * 1.3); return trim(o, z, th / (2 * np.pi) * 34 * 17.6, 32, np.maximum(smoothstep(.55, .92, np.abs(s)), smoothstep(.1, .5, ctx.nrm[:, 1])))
    TM.layers += [R.area('F', [(cx + 34, 276), (cx + 84, 276), (cx + 84, 306), (cx + 60, 296), (cx + 37, 285)], MD, both=True, alpha=.45, soft=5)] + [R.line('F', P_, '#5a2f3b', w_, both=True, alpha=.8) for P_, w_ in (([(cx + 73, 399), (cx + 65, 403.5), (cx + 55, 405)], 1.2), ([(cx + 42, 397), (cx + 35, 403), (cx + 24, 406)], 1.1), ([(cx + 66, 372), (cx + 60, 388), (cx + 48, 397)], 1.1))]
    TM.layers.append(tun); F.coat('tunic', TT, TM, 247, 572, rows=40, n=64, tilt=tilt, under=True, mode='coat', open=[(243, 42), (252, 33), (260, 20), (267, 11.5), (275, 8), (292, 4.3), (305, 1.3), (310, 0), (572, 0)], lining=MD)
    for p in c.P.parts:
        if p.name == 'tunic': x, d, y = R.art(np.asarray(p.v)); p.line = p.line * np.where((np.abs(x - cx) < 3) & (d > 10) & (y > 309), 0.0, 1.0)      # 前面合着的那条缝不描边
    F.front('undershirt', c.flat(BE, R.band('y', 240, 292, BDK, soft=8, alpha=.55), shade=.2), [(262, 5, 3), (275, 5, 2), (290, 5, 0), (305, 5, 0), (322, 5.5, 0)], arc=24, n=9, follow=True)
    # ---------- 短袖（袖口一道织带）、米色里袖 ----------
    ST = [((582, 270), (588, 302), -16, 16), ((595, 269.5), (590, 318), -17, 23), ((605.5, 276.5), (590, 331), -18, 28), ((615.5, 288.5), (590.5, 343), -18, 31.5), ((626.5, 307), (591, 355), -17, 34), ((636.5, 329), (590, 366), -14.5, 36), ((646.5, 344.5), (588, 373), -12, 38.5), ((652, 352), (587, 376.5), -11, 39.5), ((650, 354.5), (589, 377), -11, 38), ((641, 347), (594, 368), -12, 34)]
    hm = lambda x, y: -((np.abs(x - cx) + 511.5 - 587) * 24.5 + (y - 376.5) * 65) / 69.5
    def slv(ctx, cur):
        x, d, y = pos(ctx); e = hm(x, y); a = ((np.abs(x - cx) + 511.5 - 619.5) * 65 - (y - 364) * 24.5) / 69.5 / 34; s = -out_(ctx); k = np.clip(smoothstep(.25, .8, s) * .62 + smoothstep(330, 316, y - np.interp(np.abs(x - cx), [78, 140], [-14, 4])) * .5, 0, .8); o = mixc(cur, MD, k)
        for p_ in (((90, 306), (84, 350)), ((97, 312), (87, 342))): t = np.clip(((np.abs(x - cx) - p_[0][0]) * (p_[1][0] - p_[0][0]) + (y - p_[0][1]) * (p_[1][1] - p_[0][1])) / ((p_[1][0] - p_[0][0]) ** 2 + (p_[1][1] - p_[0][1]) ** 2), 0, 1); r = np.hypot(np.abs(x - cx) - p_[0][0] - t * (p_[1][0] - p_[0][0]), y - p_[0][1] - t * (p_[1][1] - p_[0][1])); o = mixc(o, MK, G(r, .75) * smoothstep(0, .3, t) * smoothstep(1, .6, t) * (np.abs(ctx.nrm[:, 1]) > .35) * .85)
        return trim(o, np.where(y > 318, e, 99.0), np.arctan2(a, (d + 11) / 38) / (2 * np.pi) * 13 * 17.6, 22, smoothstep(.2, .8, s) * .9)
    F.tube('tsleeve', g.S(ST), c.flat(MA, slv, shade=.22), 'sleeve', n=36, rows=34, cap0=True); [setattr(p, 'clean', True) for p in c.P.parts if p.name.startswith('tsleeve')]
    US = [((630, 336), (596, 360), -18, 25), ((640, 355), (592, 374), -19, 27), ((645.5, 378), (596, 390), -18.5, 28), ((652, 394), (599.5, 406), -17.5, 28.5), ((656, 407), (601, 417), -16, 28.3), ((663, 418), (603, 428), -14.5, 29), ((666, 430), (607, 440), -13, 28.5), ((663, 441), (610.5, 450), -11.5, 26), ((656, 449), (617, 457), -10, 22), ((650, 454), (622, 461), -9.5, 18)]
    UM = F.pic(BE, BDK, BLT, parts=('usleeve',), no=(MA, MD, LE, LD, BL, LI), tol=.2, side=lambda x, d, y: d - 18, mask=[('S', [(430, 330), (530, 330), (530, 470), (430, 470)])])
    sidewin(g, [[(457, 376), (482, 374), (505, 380), (503, 404), (509, 428), (506, 444), (480, 448), (466, 452), (456, 438), (455, 404)]], -18, UM); UM.layers.append(lambda ctx, cur: mixc(cur, BDK, np.clip(smoothstep(12, 5, 24.5 / 69.5 * 0 - hm(pos(ctx)[0], pos(ctx)[2])) * .75 + smoothstep(.45, .9, -out_(ctx)) * .45, 0, .8)))
    UM.layers += [R.line('F', [(cx + a_ - 511.5, b_) for a_, b_ in P_], '#4a3a2b', 1.35, both=True, taper=.5) for P_ in ([(639, 395.5), (628, 401), (614.5, 406)], [(614.5, 406), (618.5, 411.5), (625, 416), (632, 415.5)])]
    F.tube('usleeve', g.S(US), UM, 'arm', n=32, rows=26)
    bracer(g); cloak(g); hood(g); belts(g); legs(g); boots(g)
    return g.done()


def bracer(g):
    """护腕：皮筒、里侧压着的深色那条、三道箍；外侧一道缝，绳子交叉系着"""
    c, F, T_, R, cx, X, q = g.c, g.F, g.T, g.R, g.cx, g.X, g.q; pos = lambda ctx: R.art(ctx.pos)
    BS = [((660, 448), (622, 459.5), -9.5, 19), ((664, 445.5), (618, 459), -9.5, 23.5), ((666, 449), (617, 463), -9.3, 24.8), ((668.5, 466), (621.5, 478), -7, 24), ((671, 486), (628.5, 495), -2.6, 22), ((674, 505), (636, 511.5), 3, 20.6), ((677, 516.5), (641, 523), 6.6, 18.8), ((676.5, 520), (642.5, 526), 7.6, 17.8), ((671, 518.5), (648, 523), 7.6, 14.5)]
    dc = lambda y: np.interp(y, [450, 490, 530], [-12.5, -4.5, 5.0]); wd = lambda y: np.interp(y, [450, 530], [7.4, 5.2])
    def paint(ctx, cur):
        x, d, y = pos(ctx); ax = np.abs(x - cx) + 511.5; s = ctx.nrm[:, 0] * np.where(x >= cx, 1, -1); n = ctx.nrm; top = 446 + (664 - ax) * .30; bot = 520.5 + (676 - ax) * .17; o = cur; o = mixc(o, LH2, G(s - .2, .34) * (n[:, 1] < 0) * .35); o = mixc(o, LD, smoothstep(.15, .7, -s) * .7); o = mixc(o, LD, smoothstep(.2, .8, n[:, 1]) * .35)
        l = np.maximum(G(y - top - 4.6, .55) * .55, G(bot - 5.2 - y, .55) * .7); bx = np.interp(y, [448, 470, 495, 526], [632, 636.5, 644, 652.5]); ins = smoothstep(.6, -.6, ax - bx) * (n[:, 1] < .2); o = mixc(o, LD, ins * .85); l = np.maximum(l, G(ax - bx, .85) * (n[:, 1] < .2) * .95); l = np.maximum(l, G(ax - bx - 4.5, .45) * (n[:, 1] < -.1) * .4)
        sd = s > .45; e = np.abs(d - dc(y)) - wd(y); o = mixc(o, '#4a2e22', smoothstep(.5, -.5, e) * sd * .95); l = np.maximum(l, G(e, .85) * sd * .95); return mixc(o, LK, np.clip(l, 0, 1)).astype(F32)
    F.tube('bracer', g.S(BS), c.flat(LE, paint, shade=.25), 'arm', n=36, rows=24); F._bvh = {}; LC = lambda: c.flat('#94694a', shade=.3)
    for i, (y0, y1) in enumerate(((456, 474), (480, 497), (502, 517))):
        for j in (0, 1):
            t = np.linspace(0, 1, 6); s = (t - .5) * 2 * (1 if j else -1); ys = y0 + (y1 - y0) * t; PN = [g.seat('l', cx - (dc(v) + (wd(v) + 3.4) * u), float(v), ('bracer',), 1.1 + 1.3 * j, 90) for u, v in zip(s, ys)]; F.strip(f'lace{i}{j}', [p for p, _ in PN], 3.3, 2.5, LC(), 'arm', out=[tuple(n) for _, n in PN], n=8, sec=6, line=.36, dense=.8)
        for k in (1, -1): y = (y0 + y1) / 2; PN = [g.seat('l', cx - (dc(v) + (wd(v) + 3.6) * k), float(v), ('bracer',), .9, 90) for v in (y0 - .5, y, y1 + .5)]; F.strip(f'laceb{i}{"ab"[k < 0]}', [p for p, _ in PN], 2.6, 1.8, LC(), 'arm', out=[tuple(n) for _, n in PN], n=5, sec=6, line=.34, dense=.8)
    for i, (P_, w) in enumerate((([(621.5, 474), (629, 470.5), (641, 466.5)], 7.4), ([(637, 497.5), (641.5, 492), (647, 486.5)], 4.4), ([(636.5, 488), (642.5, 492.5), (648.5, 497)], 4.2), ([(637.5, 510.5), (644, 508), (653, 505.5)], 6.6))):
        PN = [g.seat('b', X(x), y, ('bracer',), 1.4 + .9 * (i == 2), 0) for x, y in P_]; F.strip(f'bstrap{i}', [p for p, _ in PN], w, 2.6, LC(), 'arm', out=[tuple(n) for _, n in PN], n=8, sec=8, line=.42)
    g.T.hand((X(661.5), 9, 528), (X(677), 17, 606), sk=SKIN, dark='#e0a184', s=.98, thin=.94)


def cloak(g):
    """斗篷：一整片。每一行从前襟（s=0）绕过肩膀、背后、到另一边前襟；外面一层、里子一层，边上有厚度"""
    c, F, R, cx = g.c, g.F, g.R, g.cx; pos = lambda ctx: R.art(ctx.pos)
    N_ = [[(0, 44, 250), (16, 40, 243), (36, 28, 237), (50, 2, 235), (46, -30, 236), (26, -48, 240), (0, -54, 243)], [(2, 47, 256), (26, 47, 250), (54, 38, 244), (76, 6, 242), (74, -36, 244), (42, -58, 250), (0, -64, 254)],
          [(3, 49, 262), (34, 52, 258), (68, 44, 253), (97, 6, 250), (97, -40, 255), (58, -67, 264), (0, -72, 270)], [(4, 50.5, 269), (40, 55, 267), (80, 46, 267), (112, 8, 270), (112, -44, 277), (66, -73, 286), (0, -78, 290)],
          [(42, 51, 284), (76, 42, 284), (102, 22, 286), (118, -12, 290), (117, -50, 298), (70, -79, 308), (0, -83, 313)], [(72, 44, 295), (92, 34, 297), (112, 14, 301), (124, -20, 308), (121.5, -56, 319), (73, -84, 332), (0, -88, 338)],
          [(102, 22, 307), (116, 8, 310), (126, -12, 317), (130, -36, 328), (124.5, -64, 342), (75, -89, 357), (0, -93, 364)], [(124.5, -3, 317), (130, -15, 322), (132.5, -29, 330), (131.5, -48, 344), (125.5, -70, 361), (77, -94, 381), (0, -98, 390)],
          [(132, -39, 330), (132.5, -46, 337), (132, -54, 347), (131, -63, 362), (126, -77, 384), (79, -100, 408), (0, -104, 418)], [(132, -55, 342), (132, -58, 350), (131.5, -64, 362), (132, -71, 382), (128, -84, 408), (81, -106, 436), (0, -110, 446)],
          [(132, -60, 362), (132.5, -64, 372), (133.5, -68, 386), (136, -76, 406), (130, -91, 434), (84, -112, 464), (0, -116, 474)], [(133, -61, 395), (136, -65, 405), (138, -73, 418), (138, -84, 438), (133, -98, 464), (87, -119, 494), (0, -123, 504)],
          [(133, -65, 440), (138, -70, 448), (142, -79, 458), (142, -91, 476), (137, -105, 500), (90, -126, 528), (0, -130, 537)], [(136, -68, 500), (142, -74, 504), (147, -84, 511), (148, -97, 525), (143, -112, 544), (94, -133, 566), (0, -137, 573)],
          [(141, -70, 560), (148, -78, 562), (154, -88, 566), (156, -102, 574), (150, -118, 588), (98, -139, 604), (0, -143, 610)], [(145, -71, 620), (154, -80, 620), (162, -91, 621), (165, -106, 625), (158, -123, 634), (103, -144, 646), (0, -148, 650)],
          [(147, -70, 672), (158, -80, 669), (168, -93, 665), (172, -110, 661), (165, -127, 660), (106, -149, 674), (0, -151, 680)], [(143.5, -66, 719), (157, -78, 712), (170, -92, 700), (174, -110, 688), (167, -127, 680), (108, -147, 697), (0, -152, 699)]]
    M = 59; N = 45; A = A0(N_, float); H = np.stack([arcpath(np.concatenate([r, r[:-1][::-1] * [-1, 1, 1]]), M) for r in A]); V = np.stack([arcpath(H[:, j], N) for j in range(M)], 1); s = np.linspace(-1, 1, M); t = np.linspace(0, 1, N); V[..., 0] += cx
    V[..., 2] += 7 * (np.exp(-((np.abs(V[..., 0] - cx) - 55) / 26) ** 2) * (V[..., 1] < -60)) * smoothstep(.8, 1.0, t)[:, None]
    wt = lambda V: smoothstep(356, 330, V[:, :, 2].min(1))[:, None, None]
    for k in range(4):
        D = (clear(F, V, ('tunic', 'tsleeve'), 4.4 if k < 3 else 2.8) - V) * wt(V)
        if k < 3:
            for _ in range(4): D = np.pad(D, ((1, 1), (1, 1), (0, 0)), 'edge'); D = (D[:-2, 1:-1] + 2 * D[1:-1, 1:-1] + D[2:, 1:-1] + D[1:-1, :-2] + D[1:-1, 2:]) / 6
        V = V + D
    def nrm(V):
        a, b = np.gradient(V, axis=0), np.gradient(V, axis=1); n = np.cross(a, b); n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-9); o = V - A0([cx, -25, 0]); o[..., 2] = np.minimum(0, V[..., 2] - 330) * .6; return n * np.sign((n * o).sum(-1).mean())
    n = nrm(V); fr = smoothstep(5, 30, V[..., 1]); ax = np.abs(V[..., 0] - cx)
    # 褶：背后竖着的几道，越往下越深；前面从扣针散开的几道
    ph = np.abs(s); pl = np.cos(ph * 2 * np.pi * 4.4 + .9) + .45 * np.cos(ph * 2 * np.pi * 7.6 + 2.0); V = V + n * (pl[None] * (smoothstep(.30, 1.0, t) * 4.2 + smoothstep(.16, .4, t) * 1.0)[:, None] * (1 - fr) * smoothstep(0, .10, 1 - ph)[None])[..., None]
    V = V + n * (np.cos(np.arange(N) / N * 2 * np.pi * 14)[:, None] * 1.5 * fr * smoothstep(8, 26, ax) * smoothstep(118, 80, ax))[..., None]
    V[..., 0] += -19 * np.exp(-(np.abs(V[..., 0] - cx) / 38) ** 2) * smoothstep(8, 34, V[..., 1]); n = nrm(V); I = V - n * 3.2; mid = (V + I) / 2
    rr = [np.vstack([mid[0] , mid[0][::-1]])] + [np.vstack([V[i], I[i][::-1]]) for i in range(N)]; e = mid[-1] + [0, 0, 1.3]; rr.append(np.vstack([e, e[::-1]]))
    CM = F.pic(BL, BD, BH, parts=('cloak',), no=(MA, MD, BE, LE, LD, SKIN, PT, '#d5cbb5'), tol=.22, edge=2.6, side=lambda x, d, y: d - 6 * smoothstep(-110, -70, d) * smoothstep(350, 420, y), mask=[('S', [(455, 320), (530, 320), (530, 725), (452, 725)])] + g.both([(636, 520), (692, 520), (692, 624), (636, 624)]))
    def inner(ctx, cur):
        x, d, y = pos(ctx); m = smoothstep(.494, .498, ctx.uv[:, 1]); th = np.arctan2(x - cx, -(d + 20)); o = np.repeat(rgb(LI)[None], len(x), 0); k = smoothstep(.35, .75, np.sin(np.abs(th) * 8.5 + .9 + (y - 500) * .0022)) * smoothstep(420, 600, y); o = mixc(o, LH, k * .8); o = mixc(o, '#1c2742', smoothstep(460, 330, y) * .7); l = G(np.sin(np.abs(th) * 4.25 - .55), .035) * smoothstep(470, 540, y) * .6; o = mixc(o, BK, l); return (cur * (1 - m[:, None]) + o * m[:, None]).astype(F32)
    CM.layers.append(inner); F.add(R.loft('cloak', rr, CM, line=.6), Wide('coat'))


def hood(g):
    """兜帽：放下来搭在背后，前面两边收到扣针那儿"""
    c, F, R, cx = g.c, g.F, g.R, g.cx; pos = lambda ctx: R.art(ctx.pos)
    S = [[(0, 42, 262), (0, 43.5, 256), (0, 45, 251), (1, 48, 250), (1, 50.5, 252), (1, 51, 254), (1, 50.7, 255.5), (1, 51.4, 257), (1, 51, 259), (1, 50, 261), (0, 47, 263), (0, 44, 263.5)],
         [(10, 38, 258), (14, 40, 249), (18, 42, 242), (22, 45.5, 240), (26, 49.5, 243), (27, 50, 246), (28, 49.5, 248), (30, 51, 249), (31, 51, 252), (29, 50, 255), (24, 47, 258), (18, 43, 259)],
         [(24, 30, 254), (31, 30, 240), (38, 30, 227), (43, 32, 224), (50, 38, 229), (52, 39, 234), (53, 38, 237), (58, 40, 239), (60, 40, 243), (58, 39, 247), (48, 36, 251), (38, 33, 253)],
         [(36, 14, 250), (42, 13, 230), (48, 12, 216), (54, 12, 212), (63, 14, 219), (66, 15, 226), (67, 15, 229), (75, 16, 232), (80, 16, 239), (79, 15, 244), (70, 13, 249), (56, 12, 250)],
         [(42, -6, 246), (46, -8, 226), (50, -10, 212), (55, -12, 208.5), (64, -14, 215), (69, -15, 223), (69.5, -14, 226), (80, -17, 229), (87.5, -19, 238), (87.5, -20, 245), (80, -18, 250), (66, -14, 248)],
         [(36, -26, 246), (42, -28, 226), (47, -31, 212.5), (52, -35, 209), (63, -44, 217), (68, -50, 226), (67, -49, 231), (78, -57, 236), (83, -62, 246), (81, -65, 256), (74, -62, 265), (60, -50, 258)],
         [(22, -38, 248), (26, -40, 228), (30, -45, 214.5), (34, -51, 210.5), (44, -62, 219), (48, -69, 230), (47, -67, 238), (56, -79, 246), (59, -84, 264), (55, -85, 283), (46, -80, 299), (38, -68, 290)],
         [(0, -42, 250), (0, -44, 232), (0, -50, 220), (0, -57, 216.5), (0, -70, 226), (0, -77, 240), (0, -75, 250), (0, -89, 258), (0, -95, 280), (0, -93, 303), (0, -84, 321), (0, -72, 312)]]
    A = A0(S, float); K_ = A.shape[1]; fl = np.concatenate([A, A[:-1][::-1] * [-1, 1, 1]]); m = 63; V = np.stack([arcpath(fl[:, k], m) for k in range(K_)], 1); rr = []
    for r in V: P = np.vstack([catmull(r[[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]], 60), catmull(r[[10, 11, 0]], 12)[1:]]); rr.append(resample(P, 31)[:-1])
    rr = A0(rr); rr[..., 0] += -19 * np.exp(-(np.abs(rr[..., 0]) / 38) ** 2) * smoothstep(8, 34, rr[..., 1]) + cx; F._bvh = {}
    HDM = F.pic(BL, BD, BH, parts=('hood',), no=(SKIN, MA, BE, '#b39a78'), tol=.22, edge=2.4, side=lambda x, d, y: d)
    def ins(ctx, cur):
        x, d, y = pos(ctx); v = ctx.uv[:, 1]; k = np.maximum(smoothstep(.20, .13, v), smoothstep(.955, .97, v)); o = mixc(cur, LI, k * .92); sm = G(x - cx, .7) * (d < -60) * smoothstep(252, 262, y) * smoothstep(312, 296, y) * .7; return mixc(o, BK, sm).astype(F32)
    HDM.layers.append(ins); F.add(R.loft('hood', rr, HDM, cap0=True, cap1=True, line=.6), 'chest')
    # 圆扣针
    F._bvh = {}; nn = A0([-.16, .97, -.16]); nn /= np.linalg.norm(nn); o = A0([g.X(490), g.seat('b', g.X(490), 261, ('hood', 'cloak'), 0.0)[0][1] + 2.2, 261]); u = np.cross(nn, [0, 0, 1.0]); u /= np.linalg.norm(u); v = np.cross(u, nn); a = np.linspace(0, 2 * np.pi, 28, endpoint=False); rg = lambda r, h: o + nn * h + np.outer(np.sin(a) * r, u) + np.outer(np.cos(a) * r, v)
    def br(ctx, cur):
        p = np.stack(pos(ctx), 1) - o; r = np.linalg.norm(p - np.outer(p @ nn, nn), axis=1); w = p @ u; z = p @ v; o_ = mixc(cur, '#8a7150', smoothstep(7.4, 6.8, r) * .75); dots = smoothstep(.15, .55, np.sin(w * 2.3 + np.sin(z * 1.7)) * np.sin(z * 2.2 + np.sin(w * 1.9))) * (r < 6.6); o_ = mixc(o_, '#c9b28c', dots * .8); return mixc(o_, '#33251a', G(r - 7.1, .5) * .85).astype(F32)
    F.add(R.loft('brooch', [rg(9.6, -5), rg(10.2, 1.5), rg(9.8, 3.6), rg(8.4, 4.4), rg(7.2, 3.6), rg(5.2, 4.2), rg(2.4, 4.8)], c.flat('#bda583', br, shade=.2), cap1=True, line=.6, dense=1.5), 'chest')


def belts(g):
    """宽皮带 + 方扣 + 甩下来的带头、一条挂下来的带子（金属头）、斜挎到小包的细带、腰包"""
    c, F, T_, R, cx, X, q = g.c, g.F, g.T, g.R, g.cx, g.X, g.q; pos = lambda ctx: R.art(ctx.pos); yb = lambda x, d: 434.5 + 6.8 * np.clip(d / 62, 0, 1) ** 1.5 + 2 * np.clip(-d / 60, 0, 1) ** 1.5
    def bp(ctx, cur):
        x, d, y = pos(ctx); e = y - yb(x, d); u = x - cx; s = np.abs(ctx.nrm[:, 0]); o = mixc(cur, LD, smoothstep(.45, .95, s) * .75); o = mixc(o, LH2, G(e + 6, 4) * (s < .5) * .35); l = G(np.abs(e) - 10.2, .5) * .6
        for h in (-30.5, 9.2): l = np.maximum(l, smoothstep(2.0, 1.3, np.hypot(u - h, e)) * (d > 20))
        return mixc(o, LK, l).astype(F32)
    T_.girdle('belt', Skin(rgb(LE), bp, shade=.25), yb, 12.8, t=3.0, n=84); F._bvh = {}
    st = lambda L=None: (lambda ctx, cur: mixc(mixc(cur, LH2, G(ctx.uv[:, 1] - .5, .10) * .0), LK, np.maximum(G(np.abs(ctx.uv[:, 1] - .5) - .155, .010), 0) * .55))
    def loop(nm, x, w, back=False):
        p = [T_.on_girdle(X(x), o, back) + [0, 0, e] for e, o in ((-15.4, .2), (-13, 4.6), (-6, 5.6), (0, 5.8), (6, 5.6), (13, 4.6), (15.4, .2))]; a = p[3] - [cx, 0, 0]; n = A0([a[0] / 80 ** 2, a[1] / 62 ** 2, 0]); n /= np.linalg.norm(n); F.strip(nm, p, w, 2.6, c.flat(LH2, shade=.3), 'hips', out=tuple(n), n=15, both=False, sec=8, line=.5)
    loop('loop', 464, 9.6); loop('keeper', 533.5, 7.2)
    a = np.linspace(0, 2 * np.pi, 41)[:-1]; e = 2 / 6; sg = lambda v: np.sign(v) * np.abs(v) ** e; x0, x1 = X(494.5), X(522.5); P = np.stack([T_.on_girdle(x, 5.4) for x in (x0 + x1) / 2 + (x1 - x0) / 2 * sg(np.sin(a))]); P[:, 2] += 15.0 * sg(np.cos(a)); F.hoop('buckle', P, 2.5, c.flat('#c3b79f', shade=.35), 'hips', line=.45); p0, p1 = T_.on_girdle(X(495.5), 6.6), T_.on_girdle(X(506), 6.2); F.strip('prong', [p0, (p0 + p1) / 2 + [0, .6, 0], p1], 4.0, 3.0, c.flat('#cbbfa8', shade=.3), 'hips', both=False, n=8, line=.4)
    # 挂下来的带子：绕过皮带往下垂，末端包金属
    F._bvh = {}; on = ('tunic',); pt = lambda x, y, o: g.seat('h', X(x), y, on, o); gx = lambda x, dy, o: T_.on_girdle(X(x), o) + [0, 0, dy]
    P = [gx(554, -14.5, 2.0), gx(554, -12, 6.2), gx(554.5, 0, 7.0), gx(555, 12, 6.8)]; N = [A0([.25, .6, -.7]), A0([.35, .9, -.2]), A0([.38, .92, 0]), A0([.38, .92, 0])]
    for x, y, o in ((555.5, 468, 4.6), (556, 482, 4.0), (556.5, 496, 3.8), (557, 507, 3.8)): p, n = pt(x, y, o); P.append(p); N.append(n)
    def hp(ctx, cur): x, d, y = pos(ctx); u = x - X(556); l = np.maximum(G(np.abs(u) - 8.0, .5) * .5, smoothstep(1.9, 1.2, np.hypot(u, y - 485.5))); return mixc(mixc(cur, LD, smoothstep(474, 458, y) * .6), LK, l).astype(F32)
    F.strip('hang', P, 21.5, 3.2, c.flat(LE, hp, shade=.28), 'hips', out=[tuple(n) for n in N], n=20, both=False, sec=8, line=.5)
    P, N = [], []
    for x, y, o in ((557, 503.5, 4.2), (557, 510, 4.4), (557, 516, 4.2), (557, 521, 3.8), (557, 525.5, 3.4)): p, n = pt(x, y, o); P.append(p); N.append(tuple(n))
    F.strip('hangtip', P, [22.6, 22.8, 18, 10.5, 1.5], 5.0, c.flat('#c9bda0', lambda ctx, cur: mixc(mixc(cur, '#8f8268', smoothstep(.62, .70, ctx.uv[:, 1]) * .5), LK, G(pos(ctx)[2] - (511 - np.abs(pos(ctx)[0] - X(557)) * .85), .7) * .85).astype(F32), shade=.3), 'hips', out=N, n=10, both=False, sec=8, line=.5)
    # 皮带头：穿过小环以后甩下来，斜着搭在外面
    P = [gx(531, 0, 4.2), gx(540, 2.5, 6.5), gx(552, 7.5, 10.4), gx(563, 13.0, 10.4), gx(572, 17.5, 8.6)]; N = [(.2, 1, 0), (.25, 1, 0), (.36, .94, 0), (.5, .88, 0), (.62, .8, 0)]
    T_.strap('tail', P, [23, 23, 23, 22, 20], 3.2, LE, 'hips', out=N, n=18, tip=6.0, skin=c.flat(LE, st(), lambda ctx, cur: mixc(cur, LK, smoothstep(2.0, 1.3, np.hypot(pos(ctx)[0] - X(545), pos(ctx)[2] - 446)) * .95), shade=.28))
    # 细带：从小包那边斜着上来，钻进皮带底下
    P, N = [], []
    for x, y in ((446, 474), (458, 475.5), (475, 475.5), (495, 473), (515, 468.5), (532, 462.5), (545, 456)): p, n = pt(x, y, 2.6); P.append(p); N.append(tuple(n))
    F.strip('strap2', P, 10.5, 2.8, c.flat(LE, st(), shade=.28), 'hips', out=N, n=22, both=False, sec=8, line=.5)
    # 腰包
    yaw = -44; o = A0([cx - 75, 47, 488]); w, h, t = 26.5, 32, 13.5; T_.satchel('pouch', tuple(o), w, h, t, yaw, '#83593d', LD, edge=LH2, flap=.43, tongue=.10, snap='#c9b48e', lean=5, line=LK); a_ = math.radians(yaw); fx, nz = A0([math.cos(a_), -math.sin(a_), 0]), A0([math.sin(a_), math.cos(a_), 0]); dn = A0([0, 0, 1.0]); f = lambda v, z: o + nz * (t * 1.12 + z + 5 * v / h * .5) + dn * v
    T_.strap('ptab', [f(-13, 1.2), f(-6, 1.8), f(2, 1.8), f(10, .6), f(16, -.2)], [9.4, 9.8, 9.8, 9.6, 8.6], 2.6, LH2, 'hips', out=tuple(nz), n=12, tip=1.2); T_.blob('psnap', f(-5, 3.6), (2.7, 2.2, 2.7), c.flat('#d3c09a'), 'hips')
    F.strip('ploop', [T_.on_girdle(X(449), .5) + [0, 0, 11], o + nz * -6 - dn * (h + 2) + fx * 2, o + nz * -8 - dn * (h - 8) + fx * 2], 13, 2.6, c.flat(LD, shade=.3), 'hips', out=tuple(nz), n=8, both=False, sec=8, line=.45)


def legs(g):
    c, F, R, cx, X, q = g.c, g.F, g.R, g.cx, g.X, g.q
    PM = F.pic(PT, PD, PLT, parts=('pelvis', 'leg'), no=(BL, LI, SKIN, MA, BO, LE), tol=.2, side=lambda x, d, y: d, mask=[('S', [(503, 676), (510, 690), (478, 722), (466, 708)]), ('S', [(470, 560), (545, 560), (545, 632), (470, 632)])])
    PM.layers += [lambda ctx, cur: mixc(cur, PD, np.maximum(smoothstep(616, 602, R.art(ctx.pos)[2]) * .8, smoothstep(762, 775, R.art(ctx.pos)[2]) * .6))] + [R.line('S', [(cx + a_, b_) for a_, b_ in P_], PK, w_, taper=.35) for P_, w_ in (([(-10.5, 634), (-11, 664), (-13, 685), (-18, 708), (-21, 732), (-27, 752), (-31, 770)], 1.4), ([(-11, 683), (-22, 697), (-36, 711)], 1.2), ([(-37, 725), (-28, 726), (-18, 725)], 1.1))] + [R.line('B', [(cx + a_, b_) for a_, b_ in P_], PK, 1.2, both=True, taper=.5) for P_ in ([(62, 731), (48, 732), (36, 730.5)], [(65, 739), (52, 747), (39, 739)])] + [R.line('F', [(cx + 70, 766), (cx + 60, 767.5), (cx + 49, 766.5)], PK, 1.2, both=True)]
    LR = [(y, X(x), w, d, f, b) for y, x, w, d, f, b in [(604, 560.5, 42.3, -2, 51, 53), (618, 561.5, 41.2, -3, 49.5, 51), (632, 562.5, 39.8, -4, 48, 49.5), (650, 563.5, 38, -5.5, 46, 47), (668, 564.7, 36.4, -7, 44.4, 45.4), (686, 565.6, 34.8, -8.5, 43, 44), (700, 566, 35, -10, 42.4, 43.6), (714, 568, 37.2, -11.5, 43.6, 46), (728, 568.6, 34, -13.5, 41.5, 43), (740, 571.5, 33.8, -15.5, 40, 41.5), (752, 573, 36, -18, 41, 42.8), (761, 572, 37.2, -19.5, 40.8, 42), (769, 572, 33, -20.5, 37, 38.4), (776, 572, 28.5, -21.5, 32.6, 33.6), (784, 571.6, 25, -22, 29, 30), (794, 571, 23, -22.5, 27, 28)]]
    F.pants(PM, [(500, 74, 52, 50, 2.35), (530, 82, 55, 54, 2.35), (556, 89, 56, 57, 2.35), (576, 91.6, 55, 57.5, 2.35), (592, 91.5, 52, 55, 2.35)], LR, 596, end=2); [setattr(p, 'clean', True) for p in c.P.parts if p.name.split('_')[0] in ('pelvis', 'leg')]


def boots(g):
    """翻口长靴：靴筒往上撑开、脚踝有褶、翻下来的大靴口前面开一道口子、带跟的底"""
    c, F, T_, R, cx, X = g.c, g.F, g.T, g.R, g.cx, g.X; pos = lambda ctx: R.art(ctx.pos); turn = 20; org = (X(573.5), -14, -14); CO, DK, HI, LN = rgb(BO), rgb(BOD), rgb(BOH), rgb(BOK)
    top = [(2.6, 786), (2.8, 850), (3.0, 886), (3.3, 901), (5, 910), (14, 920), (24, 929.5), (34, 937), (47, 942), (60, 947.5), (68, 953.5), (73, 961), (74.2, 968)]; back = [(786, -54), (830, -54), (850, -52.5), (870, -50.5), (886, -49), (895, -52), (905, -50), (912, -52.5), (930, -55.5), (945, -57), (960, -56.5), (970, -56.5)]
    plan = [(-58, 0, 0), (-56, 9.5, 0), (-51.5, 16.5, 0), (-44, 21.5, 0), (-33, 24, 0), (-20, 24, .5), (-6, 24.2, 1), (8, 26, 2), (26, 29.6, 3), (42, 31, 3.5), (56, 29.5, 3), (65, 24.5, 2), (71, 16, 1), (74.5, 7.5, .5), (75.6, 0, 0)]
    soles = [(-59, 957, 973), (-40, 959.5, 976), (-25, 961.5, 976.5), (-21.5, 962, 976), (-18, 962.5, 969.5), (-4, 965.5, 973), (16, 968.5, 980), (40, 969, 981), (60, 966, 979.5), (76, 957.5, 972.5)]
    loc = lambda ctx: (lambda x, d, y: (lambda O, fv, lv, o0, X_: ((X_ - O[0]) * fv[0] + (d - O[1]) * fv[1] + o0, (X_ - O[0]) * lv[0] + (d - O[1]) * lv[1], y))(*F.bt, np.where(x >= cx, x, 2 * cx - x)))(*pos(ctx)); ys = lambda u: np.interp(u, [q[0] for q in soles], [q[1] for q in soles])
    def seg(u, y, p0, p1, w_): t = np.clip(((u - p0[0]) * (p1[0] - p0[0]) + (y - p0[1]) * (p1[1] - p0[1])) / ((p1[0] - p0[0]) ** 2 + (p1[1] - p0[1]) ** 2), 0, 1); return np.hypot(u - p0[0] - t * (p1[0] - p0[0]), y - p0[1] - t * (p1[1] - p0[1])) / (w_ * np.sin(t * np.pi).clip(.06, 1))

    def paint(ctx, cur):
        u, v, y = loc(ctx); av = np.abs(v); o = np.repeat(CO[None], len(u), 0); k = np.clip(smoothstep(-36, -54, u) * .7 + smoothstep(.2, .8, -v / 26) * .6 + smoothstep(838, 826, y) * .75 + smoothstep(-8, -1, y - ys(u)) * .3, 0, .85); o = mixc(o, BOD, k); o = mixc(o, BOH, (G(v - 7, 4.5) * smoothstep(-16, 0, u) * smoothstep(900, 870, y) * smoothstep(828, 842, y) * .5 + G(u - 50, 10) * G(v - 12, 4) * (y < 958) * .55 + G(u - 22, 10) * G(v - 10, 5) * (y < 945) * .35))
        for p0, p1, w_ in (((-34, 893), (-14, 889), 3.6), ((-20, 911), (0, 903), 3.2), ((-46, 909), (-26, 920), 2.8)): o = mixc(o, BOD, smoothstep(1, .55, seg(u, y, p0, p1, w_)) * .8)
        ln = np.zeros(len(u)); sm = 1.5 + 1.5 * np.sin((y - 880) * .16) * (y > 878); ln = np.maximum(ln, G(v - sm, .7) * (u > -22) * (y > 826) * (y < 912) * .85); ln = np.maximum(ln, G(v - 1.5 - (y - 912) * .10, .7) * (u > -5) * (y >= 912) * (y < 931) * smoothstep(931, 922, y) * .8)
        for p0, p1, w_ in (((-24, 909), (0, 902), 1.2), ((-22, 910.5), (-4, 911), 1.0), ((-45, 905), (-30, 914), 1.0), ((-44, 917), (-28, 919), 1.0), ((-2, 921), (-14, 931), 1.0), ((20, 941), (33, 934), 1.1), ((25, 944.5), (36, 938.5), 1.0)): ln = np.maximum(ln, smoothstep(1.1, .5, seg(u, y, p0, p1, w_)) * .85 * (av > 3))
        hc = -27 - 24 * np.clip(1 - (y - 922) / 36, 0, 1) ** 1.7; ln = np.maximum(ln, G(u - hc, .8) * (y > 922) * (u < -20) * .85); ln = np.maximum(ln, smoothstep(-2.0, -.6, y - ys(u)) * .5); return mixc(o, BOK, np.clip(ln, 0, 1)).astype(F32)

    def spaint(ctx, cur): u, v, y = loc(ctx); t = y - ys(u); o = cur * (1.12 - .24 * smoothstep(3, 14, t) - .16 * smoothstep(-34, -50, u))[:, None]; return mixc(o, BOK, G(u + 19.5, 1.0) * (y > 968) * .8).astype(F32)
    P_ = F.boot(Skin(CO, paint, shade=.22), Skin(rgb('#5a4234'), spaint, shade=.24), org, turn, back, top, plan, soles, (24.6, 2.2), [970, 966, 961, 956, 951, 946.5, 942.5, 938.5, 935, 931.5, 928, 924.5, 920.5, 916, 911.5, 907, 902.5, 898, 894, 890, 885, 877, 866, 852, 836, 818, 800, 788], name='boot')
    # 靴筒不是直筒：往上撑开，脚踝那儿一鼓一收
    O, fv, lv, u0 = F.bt; yy = [788, 826, 850, 866, 880, 889, 897, 904, 911]
    for p in c.P.parts:
        if p.name in ('boot', 'boot_r'):
            x, d, y = R.art(np.asarray(p.v)); sg = np.where(x >= cx, 1, -1); x_ = np.abs(x - cx) + cx; u = (x_ - O[0]) * fv[0] + (d - O[1]) * fv[1] + u0; v = (x_ - O[0]) * lv[0] + (d - O[1]) * lv[1]; k = np.interp(y, yy, [1.24, 1.2, 1.10, 1.02, .98, 1.06, .97, 1.03, 1.0]); f = np.clip((u + 24) / 26, 0, 1); u2 = u + f * np.interp(y, yy, [5, 4.6, 3.6, 2.4, .8, 2.6, .4, 1.2, 0]); v2 = v * k; w = O + np.outer(u2 - u0, fv) + np.outer(v2, lv); p.v = R.P(np.stack([cx + sg * (w[:, 0] - cx), w[:, 1], y], 1)); p.n = None
    # 翻口
    s = np.linspace(0, 2 * np.pi, 60, endpoint=False); tt = s - .55 * np.sin(s); nt = np.clip(1 - np.abs((tt + np.pi) % (2 * np.pi) - np.pi) / .30, 0, 1); um = -23.5; cs = lambda w, l, y: P_(np.cos(tt) * l + um, np.sin(tt) * w, np.broadcast_to(np.asarray(y, float), len(tt))); yb_ = 823 - 35 * nt ** .85 + 2.5 * np.cos(tt) ** 2; Y = lambda k: 773 + (yb_ - 773) * k
    def cp(ctx, cur):
        u, v, y = loc(ctx); w = ctx.uv[:, 0]; o = mixc(cur, BOD, np.clip(smoothstep(.15, .7, -v / 36) * .7 + smoothstep(-40, -56, u) * .45, 0, .8)); o = mixc(o, BOH, G(v - 16, 12) * smoothstep(800, 776, y) * .45 + smoothstep(781, 776, y) * .35); return o.astype(F32)
    F.add(R.loft('bootcuff', [cs(28, 30.5, 802), cs(30.5, 32.5, 786), cs(33.8, 35, 775.5), cs(36, 37, 772.5), cs(37.6, 38.4, 775), cs(37.8, 38.6, Y(.22)), cs(37.8, 38.8, Y(.42)), cs(38.4, 39.6, Y(.64)), cs(39.2, 40.6, Y(.84)), cs(39.8, 41.2, Y(1.0)), cs(37.4, 38.8, Y(1.0) + .3), cs(35.4, 36.8, Y(.86)), cs(33, 35, Y(.5))], c.flat('#8a6245', cp, shade=.25), line=.6), 'foot', both=True)
