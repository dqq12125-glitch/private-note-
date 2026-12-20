# 冠军礼服：奶白长礼服（前短后长、后面开衩、金边金绣花）、青绿马甲、白衬衫、青绿领结、青绿长裤、棕色系带皮鞋
import math
import numpy as np
from kit.cast import *
from kit import school
from kit.fit import Fit, SKIN
from kit.fine import pch, sup
from kit.figure import arcpath, catmull, resample
from kit.base import F32, Skin, rgb, smoothstep
from kit.human import BONES

WH, WD, GO, GL, GD, TE, TD, TL, PT, PD, SHO, SHD, INK = '#fbf6ea', '#cfc6c4', '#e2bd76', '#f0d495', '#9c7434', '#3d8186', '#235a63', '#4d979a', '#274f5e', '#1a3644', '#694433', '#3f281e', '#4a382c'
G_ = lambda v, w: np.exp(-(v / w) ** 2)


def pline(P, a, b):
    """点到折线的距离（平面里）"""
    d = np.full(len(a), 1e9)
    for (x0, y0), (x1, y1) in zip(P[:-1], P[1:]):
        ex, ey = x1 - x0, y1 - y0; t = np.clip(((a - x0) * ex + (b - y0) * ey) / max(ex * ex + ey * ey, 1e-9), 0, 1); d = np.minimum(d, np.hypot(a - x0 - t * ex, b - y0 - t * ey))
    return d


class Tails:
    """长礼服的身子：只搭画面右边那半件（另一半翻过去），前面敞开、后面从中线开衩；外面一层、里子一层，下摆前短后长"""
    def __init__(self, g, T, front, slit, tilt, th=4.0, n=44):
        self.mode = 'coat'; self.g, self.T, self.fr, self.sl, self.tilt, self.th, self.n = g, T, front, slit, tilt, th, n

    def ring(self, y, off=0.0):
        """高度 y（还没算下摆斜度）那一圈：从前襟边到后中线，(点, 往外的方向)"""
        w, f, b, q = pch(self.T, y)[0]; cx = self.g.cx; yf, yb = y + self.tilt(A0([f]), y)[0], y + self.tilt(A0([-b]), y)[0]; gf, gb = float(pch(self.fr, yf, 1)[0]), float(np.interp(yb, [s[0] for s in self.sl], [s[1] for s in self.sl]))
        a0, a1 = math.asin(min((gf / w) ** (q / 2), 1)), math.pi - math.asin(min((gb / w) ** (q / 2), 1)); a = np.linspace(a0, a1, 721); cs, sn = sup(a, q); P = resample(np.stack([cx + w * sn, np.where(cs >= 0, f, b) * cs, np.full(len(a), float(y))], 1), self.n)
        t = np.gradient(P, axis=0); N = np.stack([-t[:, 1], t[:, 0], 0 * t[:, 0]], 1); N /= np.linalg.norm(N, axis=1, keepdims=True); N *= np.sign((N * (P - [cx, 0, 0])).sum(1).mean())
        if gb < .05: N[-1] = [0, -1, 0]
        P = P + N * off; P[:, 2] += self.tilt(P[:, 1], y); return P, N

    def build(self, name, mat, ys, lining, inner=16):
        rr = []; th = self.th
        for y in ys:
            P, N = self.ring(y); t0, t1 = P[0] - P[1], P[-1] - P[-2]; t0, t1 = t0 / np.linalg.norm(t0), t1 / np.linalg.norm(t1); k = 1.0 if y + self.tilt(A0([-80.0]), y)[0] > 560 else 0.0
            rr.append(np.vstack([P[0] - N[0] * th, P[0] - N[0] * th * .4 + t0 * .7, P, P[-1] - N[-1] * th * .4 + t1 * .7 * k, P[-1] - N[-1] * th]))
        no = len(rr); R, g = self.g.R, self.g
        for y in np.linspace(ys[-1], ys[0] + 2, inner): P, N = self.ring(y); Q = P - N * th + [0, 0, -1.2 * (y == ys[-1])]; rr.append(np.vstack([Q[0], Q[0], Q, Q[-1], Q[-1]]))
        box = {}; LC = rgb(lining); mat.layers.append(lambda ctx, cur: np.where((ctx.uv[:, 0] > box['u'])[:, None], LC, cur).astype(F32)); p = R.loft(name, rr, mat, closed=False, line=.55); k = len(rr[0]); box['u'] = float(np.asarray(p.uv)[(no - 1) * k][0] + np.asarray(p.uv)[no * k][0]) / 2
        v, n_ = np.asarray(p.v), np.asarray(p.n); i = np.arange(no // 2 * k, no // 2 * k + k); c = R.P(A0([[g.cx, 0, float(ys[no // 2])]]))[0]
        if np.sum((v[i] - c)[:, :2] * n_[i][:, :2]) < 0: p.f = np.asarray(p.f)[:, ::-1]; p.n = n_ = -n_
        x, d, y = R.art(v); m = (np.abs(x - g.cx) < .5) & (d < 0) & (np.arange(len(v)) < no * k); n_ = np.asarray(p.n).copy(); n_[m, 0] = 0; n_[m] /= np.maximum(np.linalg.norm(n_[m], axis=1, keepdims=True), 1e-9); p.n = n_          # 后中缝两边的法线朝正后，接得上
        return g.F.add(p, self.mode, both=True)

    def trim(self, name, mat, P, Q, t=1.5):
        """一条金边：P、Q 两条边上的 (点, 法线) 序列"""
        rr = []
        for (p, n), (q, m) in zip(P, Q):
            e = q - p; e /= np.linalg.norm(e); rr.append([p - n * 1.2 - e * .7, p + n * t * .6 - e * .9, p + n * t + e * .2, (p + q) / 2 + (n + m) / 2 * (t + .25), q + m * t - e * .4, q + m * t * .35 + e * .3, q - m * 1.2 + e * .3])
        p = self.g.R.loft(name, rr, mat, closed=False, line=.4, out=None); v, n_ = np.asarray(p.v), np.asarray(p.n); w = np.asarray([P[len(P) // 2][1]])[0]; i = (len(rr) // 2) * 7 + 3
        if n_[i] @ A0([w[0], -w[1], -w[2]]) < 0: p.f = np.asarray(p.f)[:, ::-1]; p.n = -n_
        return self.g.F.add(p, self.mode, both=True)

    def along(self, y, s, edge='f'):
        """那一圈上离前襟边（'f'）/ 后衩边（'b'）s 那么远的 (点, 法线)"""
        P, N = self.ring(y); P, N = (P, N) if edge == 'f' else (P[::-1], N[::-1]); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); f = lambda A: A0([np.interp(s, L, A[:, k]) for k in range(3)]); n = f(N); return f(P), n / np.linalg.norm(n)


def collar(g, ST, paint, name='collar', n=53, line=.5):
    """翻下来的领子（和 school.collar 一样的七点截面），自己上色"""
    S = A0(ST, float).copy(); S[..., 0] += g.cx - 511.5; full = np.concatenate([S, S[:-1][::-1] * [-1, 1, 1] + [2 * g.cx, 0, 0]]); L = np.stack([arcpath(full[:, k], n) for k in range(7)], 1); e = np.minimum(np.arange(n), np.arange(n)[::-1]); L = np.stack([resample(np.vstack([catmull(q, 60), q[:1]]), 25)[:-1] * (1 - k) + resample(np.vstack([q, q[:1]]), 25)[:-1] * k for q, k in zip(L, np.interp(e, [0, 8, 14], [.85, .6, .25]))])
    return g.F.add(g.R.loft(name, list(L), paint, cap0=True, cap1=True, line=line), 'chest')


def derby(g, org, turn, u0, u1, yb=981.0):
    """系带皮鞋：鞋面、两片鞋帮、包头、后跟、鞋带"""
    F, R, cx = g.F, g.R, g.cx; L = (u1 - u0) / 147.0; U = lambda t: u0 + t * L; CO, DK, LN, HI = rgb(SHO), rgb(SHD), rgb('#24130d'), rgb('#b98a68'); ys = yb - 13
    plan = [(U(a), b * (L * .5 + .5), m) for a, b, m in ((0, 0, 0), (1.6, 8.5, 0), (6, 15, 0), (14, 20, 0), (28, 22, 0), (46, 21.6, .5), (64, 22.6, 1), (80, 25.8, 2), (98, 29, 3.3), (114, 29, 3.5), (127, 25, 2.8), (137, 18, 1.8), (143.5, 9.2, .8), (147, 0, 0))]
    prof = [(U(57), 898), (U(60.5), 908), (U(65.5), 917), (U(72), 926), (U(80), 934), (U(91), 940.5), (U(106), 945), (U(118), 948.5), (U(129), 952.5), (U(137), 957), (U(142), 961.5), (U(144.8), ys)]; back = [(898, U(5.5)), (925, U(4.5)), (940, U(2.6)), (ys, U(1.8))]

    def loc(ctx): x, d, y = R.art(ctx.pos); O, fv, lv, o0 = F.bt; X_ = np.where(x >= cx, x, 2 * cx - x); return ((X_ - O[0]) * fv[0] + (d - O[1]) * fv[1] + o0 - u0) / L, (X_ - O[0]) * lv[0] + (d - O[1]) * lv[1], y

    def paint(ctx, cur):
        t, v, y = loc(ctx); av = np.abs(v - 2.2 * smoothstep(60, 110, t)); k = np.clip(smoothstep(44, 16, t) * .45 + smoothstep(ys - 12, ys + 2, y) * .45 + smoothstep(86, 100, t) * smoothstep(114, 100, t) * smoothstep(10, 24, av) * .25, 0, .8)[:, None]; o = CO * (1 - k) + DK * k
        tg = (smoothstep(9.0, 7.8, av) * (t > 60) * smoothstep(90, 88, t))[:, None]; o = o * (1 - tg) + (DK * 1.15) * tg; ln = G_(av - 8.9, .75) * (t > 60) * (t < 88.5) * .95; ln = np.maximum(ln, G_(av - 13.4, .5) * (t > 60) * (t < 86) * (y < 938) * .35)
        s = pline([(88, 937), (89.5, 944), (84, 949), (72, 947.5), (61, 951), (54, 958), (51, ys + 3)], t, y); ln = np.maximum(ln, G_(s, .9) * (av > 8.5) * .95); ln = np.maximum(ln, G_(pline([(86, 940), (86, 945), (72, 944), (59, 948), (51, 957)], t, y), .5) * (av > 9) * .3)
        ln = np.maximum(ln, G_(t - (114 - 7 * np.clip(av / 25, 0, 1.2) ** 2), .75) * .7); ln = np.maximum(ln, G_(pline([(12, 914), (24, 930), (31, 946), (33, ys + 2)], t, y), .7) * (av > 4) * .6); ln = np.maximum(ln, smoothstep(ys - 2.6, ys - .6, y) * .5)
        hl = G_(t - 128, 5) * G_(v - 8, 7) * .50 + G_(t - 133, 3) * G_(v + 8, 4) * .45 + G_(t - 101, 2.6) * G_(v - 13, 5) * .42 + G_(t - 44, 5) * G_(y - 932, 9) * (av > 14) * .16; o = o * (1 - np.clip(hl, 0, .7)[:, None]) + HI * np.clip(hl, 0, .7)[:, None]
        return (o * (1 - ln[:, None]) + LN * ln[:, None]).astype(F32)
    yy = [ys + 5, ys, ys - 3, ys - 6, ys - 9, ys - 12, ys - 15, ys - 18, ys - 21, ys - 24, ys - 28, ys - 32, ys - 37, ys - 43, ys - 50, ys - 58, 901]

    def sp(ctx, cur): t, v, y = loc(ctx); q = (G_(y - (ys + 3.4 + 3 * smoothstep(48, 20, t)), .7) * .6)[:, None]; e = (smoothstep(yb - 3, yb - 1, y) * .25)[:, None]; return (cur * (1 - e) * (1 - q) + LN * q).astype(F32)
    F.boot(Skin(CO, paint, shade=.24), Skin(rgb('#4c3126'), sp, shade=.2), (org[0], org[1], org[1]), turn, back, prof, plan, [(U(0), 961, 977.5), (U(38), 962.5, 978.5), (U(45), 963.5, 978.5), (U(47), 964, 971.5), (U(62), 967, 973), (U(74), 969.5, 977.5), (U(100), 971.5, 980.5), (U(125), 970.5, 979.5), (U(147), 967, 975.5)], (20.5, 2.25), yy, name='boot', line=.5)
    F._bvh = {}; LC = g.c.flat('#2b1811', shade=.2); a = math.radians(turn); r = A0([math.cos(a), -math.sin(a)]); uc = cx + (org[0] - cx) * r[0] + org[1] * r[1]; nf = A0([math.sin(a), math.cos(a), -.6]); EY = np.linspace(916, 935, 4); hw = 10.8; pt = lambda du, y: F.drop(('boot',), np.ravel(du) + uc + .8, np.ravel(y), turn)[0]
    for i in range(4):
        t = np.linspace(-1, 1, 8); q = pt(hw * t, EY[i] + 1.0 * (1 - t * t)); F.strip(f'lace{i}', q + nf * 1.4, 2.7, 2.1, LC, 'foot', out=tuple(nf), n=9, line=.3, sec=6, dense=.7)
        if i < 3: q = pt(hw * .72 * t, EY[i] + (EY[i + 1] - EY[i]) * (t + 1) / 2); F.strip(f'lacex{i}', q + nf * .8, 2.2, 1.8, LC, 'foot', out=tuple(nf), n=8, line=.25, sec=6, dense=.6)


def limp(B):
    """敞开的礼服前襟：跑起来大腿抬得高，胯下面一小段前襟要和裤腿跟得一样紧，不然膝盖上面会戳出来；后摆照原来的（只改这一个人身上的算法）"""
    old = B.weights; ix = {n: i for i, n in enumerate(BONES)}

    def weights(V, mode):
        if mode != 'coat': return old(V, mode)
        V = np.asarray(V, float); x, y, z = V.T; h, zh, zk, hx = B.h, B.z['hip'], B.L['kneeL'][2], abs(B.L['hipL'][0]); fr = smoothstep(.012 * h, -.020 * h, y - B.L['hipL'][1]); W = np.zeros((len(V), len(BONES)))
        lr = smoothstep(-.30 * hx, .30 * hx, x); leg = np.clip(smoothstep(0.0, .62, np.clip((zh - z) / max(zh - zk, 1e-3), 0, 2)) * .92, 0, .92); t = .97 * smoothstep(zh + .01, zh - 1.21 * B.r_leg, z); leg = leg + (np.maximum(leg, t) - leg) * fr; shin = smoothstep(zk + .03, zk - .10, z) * .85
        up = smoothstep(zh - .02 * h, zh + .10 * h, z); tw = smoothstep(B.z['waist'] - .15 * h, B.z['waist'] + .15 * h, z); W[:, ix['hips']] = (1 - leg) * (1 - up) + (1 - tw) * up; W[:, ix['chest']] = tw * up
        for s, nm in ((lr, 'L'), (1 - lr, 'R')): W[:, ix['thigh' + nm]] = s * leg * (1 - shin) * (1 - up); W[:, ix['shin' + nm]] = s * leg * shin * (1 - up)
        np.put_along_axis(W, np.argsort(-W, 1)[:, 4:], 0, 1); W[W < 1e-3] = 0; return W / W.sum(1, keepdims=True)
    B.weights = weights


def build():
    g = Fit('Champ'); c, F, T_, R, cx, X, q = g.c, g.F, g.T, g.R, g.cx, g.X, g.q; CR = lambda *k, **j: F.pic(WH, WD, GO, GL, '#c89f57', *k, **j)
    # ---------- 礼服的身子 ----------
    T = [(230, 38, 18, 44, 2.0), (238, 55, 25, 52, 2.0), (246, 72, 32, 57.5, 2.0), (254, 88, 37, 60.5, 2.0), (261, 98, 41, 62.5, 2.0), (268, 98.5, 44.5, 64, 2.05), (280, 96.5, 49.5, 65.5, 2.1), (300, 91.5, 55, 66.5, 2.2), (325, 85, 59.5, 65.5, 2.3), (350, 80.5, 62, 64, 2.35), (380, 78, 64, 60.5, 2.35), (410, 77.5, 65, 57.5, 2.35), (435, 80.5, 65.5, 58, 2.3), (460, 87, 66, 62, 2.25), (485, 93, 66, 68, 2.2), (510, 99, 66, 75, 2.15), (540, 105.5, 66, 84, 2.1), (570, 112, 66, 93, 2.05), (600, 117.5, 66, 100, 2.0), (632, 122, 66, 106, 2.0)]
    OP = [(230, 33), (245, 34.5), (265, 35.5), (304, 35.3), (348, 32.5), (385, 30), (405, 28.8), (420, 29.5), (440, 31.5), (460, 34), (500, 39.5), (540, 45), (580, 50.5), (620, 55.5), (650, 59.5)]; SL = [(230, 0), (572, 0), (600, .9), (690, 10.5)]
    tl = [(-107, 52), (-99, 43), (-89, 32), (-72, 17), (-50, 5), (-28, -5), (0, -2), (25, 5), (45, 11), (66, 15)]; tilt = lambda d, y: pch(tl, d, 1) * smoothstep(440, 632, float(y))
    c.T = [tuple(r) for r in np.concatenate([np.linspace(230, 632, 120)[:, None], pch(T, np.linspace(230, 632, 120))], 1)]; c._fit = True; c.yoke(286, chest=44)
    TA = Tails(g, T, OP, SL, tilt); K_ = '#8f8078'
    J = CR(parts=('jacket',), tol=.16, no=(TE, PT), edge=2.6, hi=(.30, .50), mask=[('B', [(493, 225), (506, 225), (506, 560), (493, 560)])] + g.both([(566, 455), (606, 450), (610, 486), (572, 492)]) + g.both([(566, 308), (594, 308), (594, 328), (566, 330)]) + [('F', [(X(546), 412), (X(566), 412), (X(566), 422), (X(546), 422)]), ('F', [(X(551), 450), (X(570), 450), (X(570), 460), (X(551), 460)])])
    J.layers += [R.line('B', [(cx, 246), (cx, 380), (cx, 430), (cx + .8, 440), (cx, 452), (cx, 558)], K_, 1.3, taper=.1, smooth=False), R.line('S', [(cx - 27, 560), (cx - 26, 600), (cx - 25, 630)], K_, 1.2, taper=.2)]
    ys = np.unique(np.concatenate([np.linspace(231, 270, 9), np.linspace(270, 540, 22), np.linspace(540, 632, 14)])); TA.build('jacket', J, ys, '#b9b2ae')
    # 金边：前襟、下摆、后衩
    GM = lambda: c.flat(GO, lambda ctx, cur: (lambda v: cur * (1 - v) + rgb(GD) * v)(np.clip(smoothstep(.76, .84, ctx.uv[:, 1]) * .55 + smoothstep(.10, .04, ctx.uv[:, 1]) * .3, 0, 1)[:, None]), lambda ctx, cur: cur + (rgb(GL) - cur) * (smoothstep(.28, .34, ctx.uv[:, 1]) * smoothstep(.56, .50, ctx.uv[:, 1]) * .55)[:, None], shade=.22)
    yf = np.linspace(402, 632, 30); TA.trim('trimfront', GM(), [TA.along(y, .2) for y in yf], [TA.along(y, 8.2) for y in yf])
    yb = np.linspace(530, 632, 18); yb = [y for y in yb if y + tilt(A0([-90.0]), y)[0] > 556]; TA.trim('trimslit', GM(), [TA.along(y, .2, 'b') for y in yb], [TA.along(y, .6 + 7.6 * float(smoothstep(554, 592, y + tilt(A0([-90.0]), y)[0])), 'b') for y in yb])
    P0, N0 = TA.ring(632); P1, N1 = TA.ring(623.8); TA.trim('trimhem', GM(), list(zip(P0, N0)), list(zip(P1, N1)))
    # ---------- 里面：衬衫、马甲 ----------
    F.front('shirt', c.flat('#f6f5f5', R.area('F', [(X(529), 290), (X(540), 292), (X(526), 322), (X(512), 336), (X(512), 330)], '#cfcbd6', both=True, alpha=.8), R.line('F', [(X(505.5), 292), (X(505.5), 326)], '#a9a6b4', 1.1, taper=.2), R.line('F', [(X(518.5), 292), (X(518.5), 322)], '#a9a6b4', 1.1, taper=.2), R.band('y', 452, 999, PD, soft=1)), [(244.5, 4, 7), (250, 5, 6), (262, 8, 2), (280, 10, 0), (305, 11, 0), (330, 12, 0), (360, 12, 0), (400, 12, 0), (440, 12, 0), (470, 12, 0), (484, 12.6, 0), (494, 15, 0), (500, 20, 0)], arc=44, n=27, follow=True, mode='coat')
    F._bvh = {}; VM = lambda n_: F.pic(TE, TD, TL, '#17464f', parts=(n_,), tol=.16, no=(GO, '#c8a86c', WH), edge=1.8, views='F', mask=g.both([(538.5, 262), (541, 300), (537, 350), (532.5, 400), (535, 440), (539, 484), (572, 484), (572, 262)])); VL = q([(474, 258), (482, 284), (489, 303), (500, 320), (511, 333), (516, 338), (516, 466), (509, 468), (493, 489.5), (470, 480), (466, 440), (470, 400), (468, 340), (462, 290), (466, 262)]); VR = q([(549, 258), (541, 284), (534, 303), (523, 320), (512, 333), (505, 344.5), (504, 400), (504, 463), (512, 471), (531.5, 489.5), (553, 480), (557, 440), (553, 400), (555, 340), (561, 290), (557, 262)])
    kw = dict(both=False, rnd=1.2, bev=1.0, grid=7.5, line=.5, sink=1.0, dense=1.5); F.patch('vestL', VL, 2.4, ('shirt',), VM('vestL'), 'coat', **kw); F._bvh = {}; F.patch('vestR', VR, 3.6, ('shirt',), VM('vestR'), 'coat', **kw)
    for i, y in enumerate((352, 384.5, 416, 448)): F._bvh = {}; g.button(f'vb{i}', X(513), y, ('vestR',), r=4.0, t=2.4, col='#c9a362', dark='#8a6a35', mode='coat'); P = [g.seat('s', X(x), y + .3, ('vestR',), .5) for x in (517.5, 519.5, 521.5)]; F.strip(f'vh{i}', [p for p, _ in P], 1.3, 1.0, c.flat('#173f48'), 'coat', out=tuple(P[1][1]), n=4, both=False, line=.15)
    # 衬衫领、领结
    school.collar(T_, [[(518, 31, 252), (519, 30, 244), (521.5, 30, 240), (526, 33, 242), (532, 37.5, 256), (534, 38, 264.5), (525, 35, 255)],
                       [(530, 24, 249), (529.5, 23, 238), (532, 22, 232), (536.5, 23.5, 234), (542.5, 27, 246), (544.5, 28, 256), (537, 26, 251)],
                       [(535, 9, 246), (534, 8, 230), (536, 7, 223), (540, 7, 223.5), (544.5, 7, 234), (545.5, 7, 243), (541, 8, 245)],
                       [(534, -16, 242), (532, -18, 224), (534, -20, 216.5), (538, -22, 216.5), (542, -25, 226), (543, -26, 235), (539, -20, 242)],
                       [(523.5, -30, 240), (522.5, -32, 222), (524.5, -34, 214), (527.5, -37, 214), (531, -41, 224), (532, -43, 233), (528, -35, 240)],
                       [(511.5, -35, 240), (511.5, -37, 221), (511.5, -39, 213), (511.5, -42, 213), (511.5, -46, 223), (511.5, -48, 232), (511.5, -40, 240)]], '#f8f7f6', '#c9c8d2', 511.5, name='shirt_collar')
    TB = lambda *L: c.flat(TE, *L, shade=.24); dk = lambda P, w=1.2, **k: R.line('F', [(X(a), b) for a, b in P], '#17464f', w, both=True, **k); sh = lambda P, al=.6: R.area('F', [(X(a), b) for a, b in P], TD, both=True, alpha=al); F._bvh = {}
    dz = lambda x, y: 48 + (y - 258) * .20 - np.abs(x - cx) * .10
    c.pillow('bowtail', q([(513, 259), (519, 255), (526.5, 258), (532, 270), (537, 282.5), (530, 291), (522.5, 299.5), (518, 285), (514, 270)]), dz, 3.6, TB(sh([(514, 262), (519, 264), (526, 290), (521, 296), (516, 278)]), dk([(518, 262), (523, 272), (527, 280)], 1.1)), rnd=6, grid=7, mode='chest', both=True)
    bx = lambda w, t, d, y: T_.ringbox((cx, d, y), w, t, n=20, sq=3.4)
    F.add(R.loft('bowknot', [bx(5.6, 3.2, 43, 243.5), bx(7.9, 5.0, 45, 245.5), bx(8.3, 5.6, 47, 250), bx(7.4, 5.4, 49, 257), bx(5.8, 4.4, 50, 262.5), bx(4.0, 3.0, 50, 264.5)], TB(sh([(514, 250), (519, 247), (518, 258), (515, 264), (513, 262)], .5), dk([(514.5, 252), (514, 259)], 1.0)), cap0=True, cap1=True, line=.5), 'chest')
    # ---------- 驳头、翻领 ----------
    def over():                                                                    # 往外挪一点，盖住底下那件的襟边
        for p in c.P.parts:
            if p.name in ('lapel', 'lapel_r'): x, d, y = R.art(np.asarray(p.v)); e = np.abs(x - cx); m = (e < pch(OP, y, 1) + 2.2) & (y > 264); v = np.asarray(p.v).copy(); v[m] += R.P(A0([[cx, 0, 0.]]))[0] * 0; dx = (R.P(A0([[cx + 1.6, 0, 0.]])) - R.P(A0([[cx, 0, 0.]])))[0]; v[m] -= np.sign(x[m] - cx)[:, None] * dx; p.v = v
    F._bvh = {}; LM = CR(parts=('lapel',), tol=.22, views='F', no=(TE,), edge=2.0, hi=(.10, .25)); F.patch('lapel', q([(547.2, 262), (554, 268), (564, 274), (583.5, 285), (582.5, 296), (576, 322), (561, 360), (548, 392), (541.5, 410), (540.5, 404), (544, 350), (547.2, 304)]), 2.8, ('jacket',), LM, 'coat', rnd=1.2, bev=1.2, grid=5.0, line=.5, flat_=.3); over()
    CO, DG, GG = rgb(WH), rgb(WD), rgb(GO)

    def cpaint(ctx, cur):
        u, v = ctx.uv[:, 0], (ctx.uv[:, 1] - .02) / .96; x, d, y = R.art(ctx.pos); e = np.minimum(u, 1 - u); o = np.repeat(CO[None], len(u), 0); k = np.clip(smoothstep(.36, .12, v) * .75 + smoothstep(.80, .90, v) * .5, 0, .85)[:, None]; o = o * (1 - k) + DG * k
        s = (np.interp(e, [0, .08, .18, .5], [.625, .640, .655, .660]) - v) * np.interp(e, [0, .5], [90, 78]); s2 = np.where(v > .12, e * 250, 99.0); w = 5.6; q = np.minimum(np.where(s < -7, 99, np.maximum(s, 0)), s2); m = smoothstep(w, w - .6, q)[:, None]; ln = (G_(q - w - .5, .65) * .8)[:, None]
        o = o * (1 - m) + GG * m; return (o * (1 - ln) + rgb(GD) * ln).astype(F32)
    CP = Skin(CO, cpaint, shade=.22); collar(g, [[(547, 34, 273), (545.5, 36, 265), (548, 38.5, 260), (553, 40.5, 261), (565, 41, 273.5), (580, 31, 266), (562, 33, 272)],
                                                  [(544.5, 27, 262), (543, 28, 248), (545, 29.5, 240), (550, 31, 239.5), (562, 32.5, 247.5), (573.5, 24.5, 251), (560, 24, 257)],
                                                  [(542, 8, 249), (541, 7.5, 235), (543, 7, 227.5), (548, 6.5, 226), (558, 4.5, 229.5), (567, 2, 235), (553, 1, 241)],
                                                  [(536.5, -20, 247), (535, -22, 231), (538, -24, 225), (543, -27, 223.5), (552, -36, 229.5), (559.5, -45.5, 240.5), (547, -33, 246)],
                                                  [(525, -33, 245), (526, -36, 230), (528, -39, 224), (531, -43, 223), (536.5, -49, 231), (541.5, -55, 242.5), (531, -46, 248)],
                                                  [(511.5, -37, 245), (511.5, -40, 230), (511.5, -43, 223.5), (511.5, -47, 222.5), (511.5, -53.5, 231), (511.5, -59.5, 242.5), (511.5, -50, 248)]], CP)
    CP.layers += [R.line('F', [(X(a), b) for a, b in P], '#d3ad6c', w, both=True, taper=.5) for P, w in (([(557, 243), (559, 248), (564, 251), (566, 256), (565, 261)], 1.7), ([(565, 261), (561, 264), (559, 261), (562, 258.5), (564.5, 261.5)], 1.5))]
    # ---------- 口袋、扣子 ----------
    an = math.radians(46); uu = lambda ctx: (lambda x, d, y: (np.abs(x - cx) * math.cos(an) - d * math.sin(an) + cx, y))(*R.art(ctx.pos)); fp = A0([(cx + 11, 463.5), (cx + 66, 458.5), (cx + 69.5, 479), (cx + 15.5, 485)])

    def flapc(ctx, cur):
        u, y = uu(ctx); L3 = [pline([tuple(fp[i]), tuple(fp[j])], u, y) for i, j in ((3, 2), (0, 3), (1, 2))]; e = np.minimum(np.minimum(L3[0], L3[1]), L3[2]); m = smoothstep(5.2, 4.7, e)[:, None]; o = cur * (1 - m) + GG * m; l_ = (G_(e - 5.4, .6) * .75)[:, None]; return (o * (1 - l_) + rgb(GD) * l_).astype(F32)
    F._bvh = {}; F.patch('flap', [tuple(p) for p in fp], 2.6, ('jacket',), c.flat(WH, flapc, shade=.22), 'coat', ang=46, both=True, rnd=2.0, bev=1.2, grid=5.5, line=.5); F.patch('welt', q([(576, 317.2), (590.5, 314.5), (591, 322.5), (577, 325.5)]), 1.5, ('jacket',), c.flat(WH, shade=.22), 'coat', both=False, rnd=.8, bev=.8, grid=5, line=.4)
    for i, (x, y) in enumerate(((468.5, 417.5), (463.5, 455.5))): F._bvh = {}; g.button(f'cb{i}', X(x), y, ('jacket_r', 'trimfront_r'), r=5.4, t=3.0, col='#c9a362', dark='#8a6a35', mode='coat')
    for i, (x, y, dy) in enumerate(((550.5, 417.6, -.8), (554.5, 455.8, -1.2))): P = [g.seat('s', X(x + k), y + dy * k / 8, ('jacket',), .5) for k in (0, 4, 8.5)]; F.strip(f'hole{i}', [p for p, _ in P], 1.8, 1.0, c.flat('#6f625c'), 'coat', out=tuple(P[1][1]), n=5, both=False, line=.12)
    # ---------- 袖子、翻上去的袖口、白袖口、手 ----------
    ST = [((580, 247), (582, 296), -16, 20), ((599, 252.5), (584, 314), -17, 29), ((612.3, 260), (586.5, 331), -17.5, 34), ((617.2, 272), (589, 345), -18, 35.5), ((622, 291), (591, 358), -18, 35), ((627, 312), (592.5, 372), -18.5, 34), ((633, 334), (594.5, 386), -19, 32), ((639, 357), (598, 400), -19, 31), ((646.5, 380), (602.5, 413), -18.5, 31), ((652.5, 400), (606.5, 427), -17.5, 31), ((658.5, 420), (611, 443), -15.5, 30.5), ((664, 440), (615.5, 458), -13.5, 30), ((669.5, 461), (620.5, 475), -11, 29.5), ((674, 482), (626, 494), -8, 28.5)]
    SV = lambda n_, **k: CR(parts=(n_,), tol=.17, side=lambda x, d, y: d - np.interp(y, [300, 400, 520], [20, 20, 18]), no=(TE,), edge=2.6, sdir=lambda nx, nd, raw: .60 + .14 * smoothstep(.70, .74, nx), mask=[('S', [(503, 285), (494, 348), (489, 395), (497, 440), (503, 478), (524, 478), (519, 440), (507, 395), (507, 348), (516, 285)])], **k); F.tube('sleeve', g.S(ST), SV('sleeve'), 'sleeve', n=36, rows=40, cap0=True)
    CS = [((670, 476), (623.5, 489), -8, 27), ((674.3, 471.2), (620, 488), -8.5, 30.5), ((675.6, 473), (620.4, 490.5), -8.3, 31.6), ((680.5, 492), (626, 509), -5.5, 31.4), ((684.6, 507.5), (631.5, 526), -2.8, 31.2), ((684.6, 511.5), (633.6, 529), -2.2, 30.4), ((681.5, 512), (636.5, 527.5), -2, 27.5), ((677, 506), (638, 520), -2, 23)]
    EM = [[(0, 24), (-4.6, 17.5), (-4.4, 11), (0, 6), (4.4, 11), (4.6, 17.5), (0, 24)], [(0, 20), (-1.8, 15.5), (0, 11), (1.8, 15.5), (0, 20)]] + [[(k * a_, b_) for a_, b_ in L] for k in (1, -1) for L in (
        [(4.4, 11), (8, 5), (13, 3), (17.5, 5), (18.5, 9.5), (15, 12.5), (11.5, 10.5), (12.2, 7.8)], [(18.5, 9.5), (24, 12.5), (30, 11.5), (35, 7), (41, 5), (46, 7.5), (46, 11), (42.5, 12)], [(4.6, 17.5), (9.5, 19.5), (13.5, 17), (12.6, 14.4)],
        [(27, 12), (31.5, 16), (36, 15)], [(46, 7.5), (53, 9.5), (60, 7.5), (67, 6), (74, 8), (81, 9.5), (88, 8), (98, 7.5)], [(64, 6.4), (68, 10.5), (72, 11.4)])]

    def cuffp(ctx, cur):                                                           # 袖口的金绣：绕一圈自己画，正中间（外侧）那朵最大，不会在转角糊掉
        x, d, y = R.art(ctx.pos); X_ = np.where(x >= cx, x, 2 * cx - x); a = (((ctx.uv[:, 1] - .02) / .96 * 2 * np.pi - np.pi / 2 + np.pi) % (2 * np.pi) - np.pi) * 31; b = (X_ - 649.5) * .262 + (y - 486.5) * .965; nx = ctx.nrm[:, 0] * np.where(x >= cx, 1, -1)
        cur = cur * (1 - .15 * smoothstep(-.02, -.12, nx))[:, None]; D = np.full(len(a), 1e9)
        for L in EM: D = np.minimum(D, pline(L, a, b))
        m = smoothstep(1.15, .55, D) * .95; return (cur * (1 - m[:, None]) + rgb('#d3b068') * m[:, None]).astype(F32)
    F.tube('cuff', g.S(CS), c.flat(WH, cuffp, shade=.16), 'arm', n=40, rows=24, dense=1.5); TC = [((673.4, 470.6), (619.8, 487.4), -8.5, 30.8), ((675.4, 470.8), (619.4, 488.4), -8.4, 32.1), ((676.6, 474.8), (620.2, 492.4), -7.9, 32.4), ((677.1, 476.6), (621.2, 494.2), -7.6, 32.1), ((676.0, 477.6), (622.4, 494.4), -7.5, 30.8)]
    F.tube('cufftrim', g.S(TC), c.flat(GO, R.band('u', .80, 1.0, GD, soft=.5), lambda ctx, cur: cur + (rgb(GL) - cur) * (smoothstep(.30, .40, ctx.uv[:, 0]) * smoothstep(.62, .54, ctx.uv[:, 0]) * .5)[:, None], shade=.22), 'arm', n=40, rows=9, sm=False)
    F.tube('shirtcuff', g.S([((674, 500), (640, 513), -1, 23), ((681.5, 510), (639.5, 525), -.5, 26), ((682.5, 517), (641.5, 531.5), .5, 25.6), ((680, 519.5), (645, 532), 1, 22), ((672, 516), (652, 523), 1, 13)]), c.flat('#f5f4f5', lambda ctx, cur: cur * (1 - .16 * smoothstep(.1, -.8, ctx.nrm[:, 0] * np.where(R.art(ctx.pos)[0] >= cx, 1, -1))[:, None])), 'arm', n=32, rows=12)
    T_.hand((X(662), 12, 526), (X(676), 18, 604), s=.98, thin=.94, sk=SKIN, dark='#e0a184')
    # ---------- 长裤、皮鞋 ----------
    of = lambda y: np.interp(y, [600, 700, 780, 910], [0, -2, -6, -8]); PM = F.pic(PT, PD, '#33667a', tol=.17, parts=('pelvis', 'leg'), no=(WH, WD, GO, SHO, TL), edge=2.6, side=lambda x, d, y: d + of(y), mask=[('F', [(X(400), 440), (X(623), 440), (X(623), 490), (X(532), 494), (X(512), 474), (X(492), 494), (X(400), 490)])])
    PM.layers += [R.line('F', [(cx - 1, 478), (cx - 1, 560)], '#14303c', 1.2, taper=.1), R.line('F', [(X(521), 492), (X(520), 524), (X(516), 534), (X(511), 538)], '#17343f', 1.0, taper=.2)]
    LR = [(X(x) * 0 + y, X(x), w, d, f, b) for y, x, w, d, f, b in [(586, 560.5, 45, 0, 51, 56), (604, 560.5, 41.5, -1, 49, 53), (622, 561, 38, -3, 46, 49), (640, 561.7, 35, -5, 43, 45), (660, 562.5, 33.6, -7, 40, 42), (680, 563.5, 32.4, -9, 38, 39.5), (700, 564.5, 31.2, -11, 36, 37.5), (720, 565.5, 30.6, -13, 35, 36.5), (740, 567, 29.4, -15.5, 34, 35), (760, 568.3, 30.2, -18, 33, 34.5), (780, 569.3, 30.6, -20.5, 32.5, 34), (800, 570, 29.2, -22, 31.5, 32.5), (820, 570.8, 27.4, -22.5, 30, 31), (840, 571.5, 26.2, -23, 28.5, 30), (860, 572.5, 25.8, -23, 28, 29), (876, 573, 27, -22.5, 29, 29.5), (890, 573.8, 26.6, -22, 30, 29), (901, 574, 26.6, -22, 31.5, 29), (912, 574.4, 26.4, -22, 32.5, 28.6)]]
    F.pants(PM, [(466, 70, 49, 50, 2.35), (484, 75, 51.5, 54, 2.35), (502, 80, 54, 58.5, 2.35), (522, 84.5, 56, 62, 2.35), (540, 87.5, 56.5, 63.5, 2.35), (556, 89, 55, 62, 2.35), (568, 89.5, 53, 59.5, 2.35)], LR, 566, end=4, sag=(850, 11))
    derby(g, (X(574.5), -21), 23, -52, 86)
    limp(c.P.body)
    return g.done()
