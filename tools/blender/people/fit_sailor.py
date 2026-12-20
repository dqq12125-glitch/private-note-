# 水手服：宽松白套头衫（V 领里一片白胸襟）、一整片藏青大翻领（绕过肩膀接到后面的方披肩，两道白条走一整圈）、红领巾打结、袖口藏青白条、藏青长裤、白帆布鞋
import math
import numpy as np
from kit.cast import *
from kit.fit import Fit, SKIN
from kit.fine import pch, sup
from kit.figure import resample
from kit.base import F32, Skin, rgb, smoothstep, catmull
from people.fit_champ import pline

WHT, SHD, NV, NVD, NVL, RED, DRD, PT, PTD, PTL = '#f5f4ef', '#cfcfdb', '#36496b', '#283654', '#425780', '#a94543', '#7c2b30', '#2f4160', '#222e4c', '#3a4d6f'
G_ = lambda v, w: np.exp(-(v / w) ** 2)
cv = lambda *P: [tuple(v) for v in catmull(A0(P, float), len(P) * 7)]                # 一串点磨圆
mixc = lambda cur, m, C: (cur * (1 - m[:, None]) + rgb(C) * m[:, None]).astype(F32)


def pl3(P, Q):
    """点到一条空间折线的距离"""
    d = np.full(len(P), 1e9)
    for a, b in zip(Q[:-1], Q[1:]): e = b - a; t = np.clip((P - a) @ e / max(e @ e, 1e-9), 0, 1); d = np.minimum(d, np.linalg.norm(P - a - t[:, None] * e, axis=1))
    return d


def drape(g, I, O, on, gap, kc, n1=20, n2=9, w=(0, .05, .13, .24, .36, .49, .62, .74, .85, .94, 1.0), it=5):
    """一片布：里沿 I（翻折的那条线）、外沿 O（一对一的站，[离中线多远, d, y]，从前面的尖到后中线，第 kc 站是方角），搭在 on 这几件上，离开 gap。返回整圈的 (站, 一站里几个点, 3) 和每点朝外的方向"""
    from mathutils import Vector
    F, R, cx = g.F, g.R, g.cx; I, O = A0(I, float), A0(O, float)

    def dens(a, b, n):
        A, B = catmull(I[a:b + 1], 400), catmull(O[a:b + 1], 400); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(B, axis=0), axis=1))]); k = np.interp(np.linspace(0, s[-1], n + 1), s, np.arange(400.)); f = lambda C: np.stack([np.interp(k, np.arange(400.), C[:, j]) for j in range(3)], 1); return f(A), f(B)
    (a1, b1), (a2, b2) = dens(0, kc, n1), dens(kc, len(I) - 1, n2); A, B = np.vstack([a1, a2[1:]]), np.vstack([b1, b2[1:]]); w = A0(w)[None, :, None]; P = A[:, None] * (1 - w) + B[:, None] * w; T = F.bvh(tuple(on)); ext = lambda Q: np.concatenate([Q, Q[-2:-1] * [-1, 1, 1]])

    def nrm(Q):
        E = ext(Q); s = np.gradient(E, axis=0)[:-1]; t = np.gradient(Q, axis=1); N = np.cross(s, t); N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9); o = Q - A0([0, -8, 0.]); o[..., 2] = -22; return N * np.where((N * o).sum(2, keepdims=True) < 0, -1, 1)
    for k in range(it):
        N = nrm(P); H = np.full(P.shape[:2], -99.0)
        for i in range(P.shape[0]):
            for j in range(P.shape[1]):
                p, n = P[i, j] + [cx, 0, 0], N[i, j]; h = T.ray_cast(Vector(R.P(p + n * 45)), Vector((n[0], -n[1], -n[2])) * -1, 70 / R.S)
                if h[0] is not None: H[i, j] = 45 - h[3] * R.S + gap
        P = P + N * np.maximum(H, 0)[..., None]; P[-1, :, 0] = 0
        if k < it - 1:
            Q = np.concatenate([P[1:2], P, P[-2:-1] * [-1, 1, 1]]); L = (Q[:-2] + Q[2:]) / 2; M = P.copy(); M[:, 1:-1] = P[:, 1:-1] * .5 + (P[:, :-2] + P[:, 2:]) * .125 + L[:, 1:-1] * .25; M[1:-1, -1] = P[1:-1, -1] * .6 + (P[:-2, -1] + P[2:, -1]) * .2; M[n1, -1] = P[n1, -1]; P = M
    return P, nrm(P)


def sheet(g, name, P, N, mat, th, stand, mode='torso', line=.55):
    """把上面那片布做成有厚度的一整圈（左右翻过去、后中线接上），stand(第几站 0..1) → 翻折线往里多少、往下多少（领子里面那一截）"""
    n = len(P); R = g.R; rr = []
    for i in range(n):
        p, q = P[i], N[i]; e = p[-1] - p[-2]; e /= np.linalg.norm(e); r = p[0] - [0, -8, 0]; r[2] = 0; r /= max(np.linalg.norm(r), 1e-6); a, b = stand(i / (n - 1.0)); dn = A0([0, 0, 1.0])
        rr.append(np.vstack([p[:-1], p[-1] - e * .5, p[-1] + e * .35 - q[-1] * th * .45, p[-1] - e * .6 - q[-1] * th, p[-3] - q[-3] * th, p[3] - q[3] * th, p[0] - r * (a + 1.6) + dn * b, p[0] - r * (a + 3) + dn * b, p[0] - r * (a * .5 + 2.2) + dn * b * .45, p[0] - r * 1.4 + dn * .8 - q[0] * .3]))
    full = rr + [A0(r) * [-1, 1, 1] for r in rr[-2::-1]]; return g.F.add(R.loft(name, [r + [g.cx, 0, 0] for r in full], mat, cap0=True, cap1=True, line=line), mode)


def kicks(g, org, turn, u0, u1, sty, yb=981.0):
    """低帮系带球鞋。sty 'canvas' = 帆布鞋（胶底两道线、鞋头一道弧）；'run' = 跑鞋（厚底、粉红底）"""
    F, R, cx, c = g.F, g.R, g.cx, g.c; L = (u1 - u0) / 147.0; U = lambda t: u0 + t * L; run = sty == 'run'; sole = 18.5 if run else 18.0; ys = yb - sole; W = 1.07
    CO, SH, LN, HI = (rgb('#f3efee'), rgb('#cbc2c8'), rgb('#54393f'), rgb('#fcfbfa')) if run else (rgb('#f3f2f0'), rgb('#c9c8cc'), rgb('#35363f'), rgb('#fdfdfc')); PK, PKD = rgb('#e78a90'), rgb('#cf6f78'); NL = rgb('#27324f')
    plan = [(U(a), b * W * (L * .5 + .5), m) for a, b, m in ((0, 0, 0), (1.6, 9.5, 0), (6, 16, 0), (14, 20.4, 0), (28, 22.4, 0), (46, 22, .5), (64, 23, 1), (80, 26, 2), (96, 28.4, 3.2), (108, 28.8, 3.3), (118, 27, 2.9), (127, 23.2, 2.3), (135, 17.6, 1.6), (141.4, 11, .9), (145.4, 5, .3), (147, 0, 0))]
    prof = [(U(57), 900), (U(60.5), 908), (U(65.5), 915.5), (U(72), 923), (U(80), 930.5), (U(91), 937), (U(106), 942), (U(118), 945.5), (U(129), 949.5), (U(137), 954), (U(142), 958.5), (U(144.8), ys)]; back = [(900, U(6.5)), (925, U(5.0)), (940, U(2.8)), (ys, U(1.6))]

    def loc(ctx): x, d, y = R.art(ctx.pos); O, fv, lv, o0 = F.bt; X_ = np.where(x >= cx, x, 2 * cx - x); return ((X_ - O[0]) * fv[0] + (d - O[1]) * fv[1] + o0 - u0) / L, (X_ - O[0]) * lv[0] + (d - O[1]) * lv[1], y
    top_ = lambda t: np.interp(t, [0, 40, 60, 100, 125, 147], [ys - 2, ys, ys + 1, ys + 1.5, ys, ys - 4])

    def paint(ctx, cur):
        t, v, y = loc(ctx); av = np.abs(v - 2.2 * smoothstep(60, 110, t)); o = np.repeat(CO[None], len(t), 0); k = np.clip(smoothstep(30, 22, t - (y - 930) * .12) * .85 + smoothstep(8, -4, v) * smoothstep(10, 17, av) * .75 + smoothstep(90, 96, t) * smoothstep(112, 100, t) * smoothstep(17, 24, av) * .5, 0, .9)[:, None]; o = o * (1 - k) + SH * k
        tg = smoothstep(9.6, 8.6, av) * (t > 58) * smoothstep(91, 90, t); o = o * (1 - tg[:, None] * .5) + SH * tg[:, None] * .5; ln = np.maximum(G_(av - 9.8, .75) * (t > 58) * (t < 90.5), G_(t - 91, .75) * (av < 9.8) * (y < ys - 8))
        if run:
            s = pline(cv((91, 937), (88, 944), (70, 950), (58, 956), (54, ys + 3)), t, y); ln = np.maximum(ln, G_(s, .7) * (av > 9) * .85); ln = np.maximum(ln, G_(pline(cv((78, ys + 2), (94, 957), (104, 951), (120, 951.5), (138, 957)), t, y), .7) * (av > 6) * .8); ln = np.maximum(ln, G_(t - (121 - 8 * np.clip(av / 20, 0, 1.2) ** 2), .7) * (av < 17) * .75)
            ln = np.maximum(ln, G_(pline(cv((8, 925), (20, 929), (28, 940), (34, ys + 2)), t, y), .7) * (av > 3) * .75)
        else:
            q = t - (117 - 13 * np.clip(av / 25, 0, 1.15) ** 2); ln = np.maximum(ln, G_(q, .95)); ln = np.maximum(ln, G_(pline(cv((92, 940), (89, 945.5), (80, 945), (68, 940), (58, 932), (53, 924)), t, y), .6) * (av > 9.8) * .6)
            ln = np.maximum(ln, G_(pline(cv((10, 921), (22, 929), (29, 943), (31, ys + 2)), t, y), .65) * (av > 3) * .7); ln = np.maximum(ln, G_(v, .6) * (t < 10) * .6)
        hl = G_(t - 130, 4) * G_(v - 8, 6) * .6; o = o * (1 - hl[:, None]) + HI * hl[:, None]; ln = np.maximum(ln, smoothstep(-2.2, -.9, y - top_(t)) * .85); return (o * (1 - ln[:, None]) + LN * ln[:, None]).astype(F32)

    def spaint(ctx, cur):
        t, v, y = loc(ctx); o = np.repeat(CO[None], len(t), 0); k = np.clip(smoothstep(30, 22, t) * .7 + smoothstep(8, -4, v) * (t < 116) * .7, 0, .9)[:, None]; o = o * (1 - k) + SH * k; h = y - top_(t)
        if run:
            m = np.maximum(smoothstep(0, .9, y - np.interp(t, [0, 10, 30, 46, 58, 66, 76, 104, 116, 121, 130, 147], [yb - 9.5, yb - 8, yb - 6, yb - 4.5, yb + 2, yb + 2, yb - 4.5, yb - 5, yb - 6, yb - 10, yb - 17, yb - 19])), 0); pk = PK * (1 - .14 * smoothstep(8, -4, v)[:, None]); o = o * (1 - m[:, None]) + pk * m[:, None]; l_ = G_(m - .5, .28) * .75
        else:
            l_ = G_(h - 6.6, .75) * (t < 112) * .95; bp = (t > 112).astype(float); l_ = np.maximum(l_, G_(t - 112, .7) * (h > 1.8) * .9); l_ = np.maximum(l_, G_(h - 2.6, .55) * bp * .8); o2 = np.abs(v); l_ = np.maximum(l_, (G_(o2 - 10, .6) * (h > 5) + G_(h - 5.4, .55) * (o2 < 10)) * (t < 9) * .6)
            l_c = NL if not run else LN; o = o * (1 - l_[:, None]) + l_c * l_[:, None]; l_ = l_ * 0
        g_ = smoothstep(yb - 2.6, yb - 1.2, y) * .18; return ((o * (1 - l_[:, None]) + LN * l_[:, None]) * (1 - g_[:, None])).astype(F32)
    yy = [ys + 4, ys, ys - 3, ys - 6, ys - 9, ys - 12, ys - 15, ys - 18, ys - 21, ys - 24, ys - 28, ys - 32, ys - 37, ys - 43, ys - 50, ys - 57, 903]
    so = [(U(0), ys - 2, yb - 4), (U(30), ys - .2, yb - 1), (U(62), ys + 1, yb - (1.4 if run else .4)), (U(100), ys + 1.5, yb), (U(125), ys, yb - 1.5), (U(147), ys - 4, yb - 4)]
    F.boot(Skin(CO, paint, shade=.2), Skin(CO, spaint, shade=.16), (org[0], org[1], org[1]), turn, back, prof, plan, so, (20.0, 2.25), yy, name='boot', line=.5)
    # 鞋带：几排交叉，顶上一个蝴蝶结、两根头垂下来
    for p in c.P.parts:
        if p.name in ('boot_sole', 'boot_sole_r'):
            p.dense = 1.7
            x, d, y = R.art(np.asarray(p.v)); X_ = np.where(x >= cx, x, 2 * cx - x); O, fv, lv, o0 = F.bt; t = ((X_ - O[0]) * fv[0] + (d - O[1]) * fv[1] + o0 - u0) / L; k = np.zeros(len(y)); k[61 * 3:61 * 4] = 1; b = np.zeros(len(y)); b[61 * 4:61 * 5] = 1
            y = y - k * 4.0 - (k + b) * 2.6 * smoothstep(96, 147, t); ce = 70.0; f_ = 1 - .085 * b; w_ = np.stack([x, d, y], 1); o = np.where((x >= cx)[:, None], O + fv * ((u0 + ce * L) - o0), (O + fv * ((u0 + ce * L) - o0)) * [-1, 1, 1] + [2 * cx, 0, 0]); w_[:, :2] = o[:, :2] + (w_[:, :2] - o[:, :2]) * f_[:, None]; p.v = R.P(w_)
    F._bvh = {}; LC = c.flat('#fbfaf9', shade=.2); a = math.radians(turn); r = A0([math.cos(a), -math.sin(a)]); uc = cx + (org[0] - cx) * r[0] + org[1] * r[1]; nf = A0([math.sin(a), math.cos(a), -.7]); nf /= np.linalg.norm(nf); m = 4; EY = np.linspace(916.5, 935.5, m); pt = lambda du, y: F.drop(('boot',), np.ravel(du) + uc + .9, np.ravel(y), turn)[0]; hw = A0([9.5, 10.5, 11.2, 11.6])
    for i in range(m):
        t = np.linspace(-1, 1, 8)
        if i < m - 1: q = pt(hw[i] * t, EY[i] + (EY[i + 1] - EY[i]) * (t + 1) / 2); F.strip(f'lacex{i}', q + nf * .9, 3.0, 2.0, LC, 'foot', out=tuple(nf), n=9, line=.28, sec=6, dense=.7)
        q = pt(hw[i] * t, EY[i] + 1.2 * (1 - t * t)); F.strip(f'lace{i}', q + nf * 1.6, 3.3, 2.2, LC, 'foot', out=tuple(nf), n=9, line=.3, sec=6, dense=.7)
    lv, fv, dn = A0([r[0], r[1], 0]), A0([math.sin(a), math.cos(a), 0]), A0([0, 0, 1.0]); k0 = pt(A0([0.0]), A0([914.5]))[0] + nf * 3.0
    for s_, nm in ((1, 'a'), (-1, 'b')):
        F.strip('bow' + nm, [k0, k0 + lv * 7 * s_ + fv * 1.6 - dn * 1.0, k0 + lv * 14 * s_ + fv * 1.6 + dn * 1.2, k0 + lv * 16.5 * s_ + fv * 3.2 + dn * 6.5, k0 + lv * 11.5 * s_ + fv * 5.2 + dn * 8.5, k0 + lv * 4 * s_ + fv * 3.4 + dn * 4, k0 + fv * 1.4 + dn * 1], 3.2, 2.2, LC, 'foot', out=tuple(nf), n=18, line=.3, sec=6, dense=.7)
        F.strip('bowt' + nm, [k0 + fv * .6, k0 + lv * 5 * s_ + fv * 5.5 + dn * 6, k0 + lv * 9.5 * s_ + fv * 9.6 + dn * 13, k0 + lv * 11.5 * s_ + fv * 11.8 + dn * 19], 2.8, 2.0, LC, 'foot', out=tuple(nf), n=10, line=.3, sec=6, dense=.7)
    c.box('lknot', k0[0], k0[2] + .5, k0[1] + .6, 3.6, 3.2, 3.6, LC, mode='foot', rnd=1.4, line=.3, sq=3, both=True, yaw=turn)


def build():
    g = Fit('Sailor'); c, F, T_, R, cx, X, q = g.c, g.F, g.T, g.R, g.cx, g.X, g.q; NO = (SKIN, '#e9b292', RED, NV, NVD, PT)
    # ---------- 上衣：一整圈不开襟；领口那块往里推，藏在翻领和白胸襟后面 ----------
    T = [(230, 38, 18, 44, 2.0), (238, 55, 25, 52, 2.0), (246, 72, 32, 57.5, 2.0), (254, 88, 37, 60.5, 2.0), (261, 98, 41, 62.5, 2.0), (268, 98.5, 44.5, 64, 2.05), (280, 96.5, 49.5, 65.5, 2.1), (300, 92, 55, 66.5, 2.2), (325, 87, 59.5, 66, 2.3), (350, 84, 62, 65, 2.35), (380, 82, 63.5, 63.5, 2.35), (410, 82, 64, 63, 2.35), (435, 84, 65, 64, 2.35), (460, 87.5, 66, 66, 2.3), (485, 91.5, 67, 68, 2.3), (505, 94, 67.5, 69.5, 2.3), (520, 94.5, 67.5, 69.5, 2.3)]
    wavy = lambda d, y: (2.4 * np.abs(np.clip(d / 66, -1, 1)) ** 1.5 - 1.2) * smoothstep(440, 510, y)
    BL = F.pic(WHT, SHD, '#e4e5ee', parts=('blouse',), no=NO, tol=.24, up=1.0, edge=2.8, hi=(.30, .50), mask=g.both([(585, 268), (625, 268), (625, 530), (576, 530), (574, 470), (560, 452), (560, 345), (580, 335)]) + g.both([(583, 268), (625, 268), (625, 530), (574, 530), (572, 400), (580, 360)], 'B') + [('F', [(X(400), 496), (X(623), 496), (X(623), 530), (X(400), 530)]), ('B', [(X(400), 498), (X(623), 498), (X(623), 530), (X(400), 530)])])
    hem_ = lambda x, d, y: -wavy(d, y); BL.layers += [R.band('y', 505.6, 506.7, '#7d8096', soft=.5, alpha=.85, wave=hem_), R.band('y', 513, 530, SHD, soft=4, alpha=.35, wave=hem_)]
    SV_ = q([(511.5, 309.5), (526, 308), (537, 305), (546.5, 301), (554, 295), (561.5, 285.5), (567.5, 275.5), (571, 268)]); sh = lambda v, P, a=.85: R.area(v, [(X(a_), b_) for a_, b_ in P], SHD, both=True, alpha=a, soft=.8)
    VN = [(230, 47), (240, 43), (250, 37), (264, 28), (278, 18.5), (291, 9.5), (299, 2), (303, 0)]; nk = lambda ctx, cur: (lambda x, d, y: (lambda m, e: mixc(mixc(cur, m, SKIN), m * smoothstep(.5, -.5, y - 235 - (e - 19) * 2.0), NVD))(smoothstep(-1, 2, pch(VN, y, 1) - np.abs(x - cx)) * (d > 0) * (y < 303), np.abs(x - cx)))(*R.art(ctx.pos))
    BL.layers += [sh('F', [(571, 360), (576, 382), (582.5, 396), (587, 372), (593, 395), (593, 440), (588.5, 472), (583, 425)]), R.line('F', [(X(573), 380), (X(580), 408), (X(590), 440)], '#8a8da6', 1.1, both=True, taper=.9), sh('F', [(599, 330), (595, 350), (589, 388), (586, 420), (590, 460), (596, 508), (612, 508), (606, 420), (606, 330)]), sh('B', [(598, 330), (594, 352), (588, 384), (583, 420), (580, 450), (586, 470), (594, 508), (612, 508), (606, 400), (606, 330)]), sh('F', [(540, 303), (552, 297), (561, 288), (568, 277), (575, 268), (577, 272), (569, 285), (561, 296), (552, 304.5), (540, 309.5), (527, 313), (527, 308)]), R.line('F', SV_, '#43121a', 2.2, both=True, taper=.25), nk]
    F.coat('blouse', T, BL, 240, 517, rows=40, n=72, tilt=wavy)
    for p in c.P.parts:
        if p.name == 'blouse': x, d, y = R.art(np.asarray(p.v)); e = np.abs(x - cx); k = smoothstep(0, 5, pch(VN, y, 1) - e) * (d > 0) * (y < 303); v = np.asarray(p.v).copy(); v[:, 1] += k * 16 / R.S; p.v = v
    c.yoke(286, chest=44); SKL = [R.line('F', [(X(a), b) for a, b in P], '#c98f72', w, both=True, taper=.7) for P, w in (([(541, 246.5), (530, 247), (523.5, 249), (519.5, 251.5)], 1.2),)]; c.P.parts[-1].skin.layers += SKL
    p = c.P.parts[-1]; x, d, y = R.art(np.asarray(p.v)); p.v = R.P(np.stack([np.where(y < 252, cx + np.clip(x - cx, -22, 22), x), d, y], 1))      # 脖子根收进翻领里面
    F.front('dickey', c.flat(WHT, R.area('F', [(X(540), 256), (X(531), 258), (X(521), 279), (X(512), 290), (X(512), 310), (X(545), 300)], SHD, both=True, alpha=.8, soft=.9), shade=.16), [(255.2, 12, -2), (255.0, 8, -2), (256, 6.2, -2), (264, 6.6, -1), (276, 7, 0), (290, 7.6, 0), (306, 9, 0), (318, 12, 0)], arc=40, n=21, follow=True, mode='torso')
    # ---------- 袖子、藏青袖口、手 ----------
    ST = [((580, 247), (582, 296), -16, 20), ((600, 252.5), (584, 314), -17, 29), ((614, 260), (586.5, 331), -17.5, 34.5), ((620, 272), (589, 345), -18, 36), ((626, 291), (591, 358), -18, 35.5), ((632, 312), (593, 372), -18.5, 35), ((638, 334), (595, 386), -19, 33.5), ((644, 357), (598, 401), -19, 33), ((650.5, 380), (602, 415), -18.5, 33), ((656.5, 400), (606, 430), -17.5, 33), ((663, 420), (610, 446), -15.5, 33), ((668.5, 440), (614, 461), -13, 33), ((675, 461), (618, 476), -9, 32.5), ((678.5, 477), (622, 489), -4.5, 30.5), ((678.5, 490), (627.5, 499), 0, 27.5), ((675, 499), (632, 508), 4, 23.5)]
    SL = F.pic(WHT, SHD, '#e4e5ee', parts=('sleeve',), no=NO, tol=.24, up=1.0, edge=2.8, side=lambda x, d, y: d - np.interp(y, [300, 400, 480], [23, 23, 18]), sdir=lambda nx, nd, raw: .60 + .14 * smoothstep(.70, .74, nx), mask=[('S', [(498, 250), (530, 250), (530, 520), (516, 520), (512, 470), (500, 408), (486, 396), (484, 310), (478, 268), (470, 250)]), ('S', [(415, 236), (470, 236), (500, 250), (470, 256), (446, 275), (437, 330), (415, 330)])] + g.both([(586, 238), (625, 238), (625, 262), (612, 266), (600, 275), (590, 275)]))
    F.tube('sleeve', g.S(ST), SL, 'sleeve', n=38, rows=44, cap0=True)

    def cuffp(ctx, cur): v = ctx.uv[:, 0]; w = np.maximum(smoothstep(.034, .022, np.abs(v - .37)), smoothstep(.034, .022, np.abs(v - .60))); o = mixc(np.repeat(rgb(NV)[None], len(v), 0), w, '#f2f4f8'); return (o * (1 - .22 * smoothstep(0, -.7, ctx.nrm[:, 0] * np.where(R.art(ctx.pos)[0] >= cx, 1, -1))[:, None])).astype(F32)
    F.tube('cuff', g.S([((674, 495), (631, 505.5), 4, 22), ((680.5, 498.5), (630.5, 509), 5, 26.5), ((683, 506), (633, 516), 6, 27.5), ((684.5, 515), (637, 525), 7.5, 27), ((684.5, 522), (640.5, 531.5), 8.5, 26), ((681, 525), (645, 533), 9, 22.5), ((674, 522), (650, 528), 9.5, 17)]), Skin(rgb(NV), cuffp, shade=.2), 'arm', n=44, rows=22, dense=1.3)
    T_.hand((X(662), 12, 527), (X(676), 18, 605), s=.98, thin=.94, sk=SKIN, dark='#e0a184')
    # ---------- 长裤 ----------
    PM = F.pic(PT, PTD, PTL, parts=('pelvis', 'leg'), no=(SKIN, WHT), tol=.2, edge=3.0, mask=[('S', [(450, 505), (548, 505), (548, 626), (450, 626)])] + g.both([(524, 566), (556, 566), (556, 580.5), (524, 580.5)]), side=lambda x, d, y: d + np.interp(y, [600, 700, 800, 900], [-2, -8, -8, -10])); PM.layers.append(R.band('y', 500, 523, '#1b2540', soft=3, alpha=.6)); trousers(g, PM, [(604, 561, 44.5, 0, 50, 56), (622, 562, 43.5, -1, 47.5, 53), (642, 562.8, 42, -3, 45, 50), (662, 564, 40.5, -6, 43, 47), (682, 565, 39.3, -8.5, 41.5, 45), (702, 566.5, 38.2, -11, 40, 43), (722, 567.6, 38.4, -13.5, 39, 42), (742, 568.6, 36.4, -16, 37.5, 41), (762, 570, 36.2, -18.5, 36.5, 40), (782, 571.2, 37, -21, 36, 40.5), (802, 572.2, 36.2, -22.5, 35.5, 39.5), (822, 573.3, 34.4, -23, 34.5, 37.5), (842, 574.2, 33.4, -23.5, 33.5, 36), (860, 575, 33.4, -23.5, 33.5, 35.5), (876, 575.8, 35, -23.5, 34.5, 36.5), (890, 576.2, 34.4, -23.5, 34, 37), (902, 576.8, 33.4, -23.5, 33.5, 36.5), (913, 577, 33, -23.5, 33.5, 36.5)], (860, 11))
    kicks(g, (X(575.5), -22), 22, -57, 88, 'canvas')
    # ---------- 红领巾绕在领子底下的那一截 ----------
    RM = lambda *L: Skin(rgb(RED), *L, shade=.22); rl = lambda P, w=1.2, **k: R.line('F', [(X(a), b) for a, b in P], '#43121a', w, **k); ra = lambda P, al=.9, **k: R.area('F', [(X(a), b) for a, b in P], DRD, alpha=al, soft=.8, **k)
    F.patch('scarf', q([(511.5, 304), (516, 300), (524, 292), (536, 284), (552, 274), (566, 262), (572, 266), (567.5, 275), (561.5, 285), (554, 294.5), (546.5, 300.5), (537, 304.5), (526, 307.5), (511.5, 309)]), 3.0, ('blouse', 'dickey'), RM(ra([(518, 307), (527, 297), (540, 289), (556, 280), (560, 272), (540, 280), (520, 290)], both=True), rl([(514, 306), (526, 299), (541, 292)], both=True), rl([(516, 308), (529, 303), (537, 299)], 1.0, both=True)), 'torso', both=True, rnd=2.0, bev=2.0, grid=5.5, line=.5, sink=2.0, puff=2.0)
    # ---------- 大翻领 ----------
    ST = [((.8, 57, 299.5), (2.2, 57, 303)), ((5.4, 54, 290.5), (14.5, 56, 295)), ((11.4, 48, 278), (30, 51, 286)), ((17.8, 41, 264), (48, 44, 277.5)), ((24.2, 33, 249.5), (66, 34, 267)), ((30, 23, 236), (82, 20, 256)), ((33.4, 9, 226.5), (91, 3, 249)), ((34.6, -7, 221.5), (93.4, -17, 247)), ((33.2, -22, 219.2), (92, -35, 250.5)), ((28.5, -34, 218.2), (90.5, -50, 259.5)),
          ((22.5, -41, 218), (88, -59, 274)), ((16.5, -45, 218.4), (84.5, -65, 295)), ((11, -47, 218.8), (80, -70, 316)), ((7, -48, 219), (54, -76, 318)), ((3.4, -48.6, 219.2), (27, -79, 319.2)), ((0, -48.8, 219.2), (0, -80, 319.6))]
    F._bvh = {}; P, N = drape(g, [s[0] for s in ST], [s[1] for s in ST], ('blouse', 'sleeve', 'scarf'), 3.4, 12, n1=24, n2=9); ED, IN = P[:, -1].copy(), P[:, 0].copy()

    def capep(ctx, cur):
        x, d, y = R.art(ctx.pos); e = pl3(np.stack([np.abs(x - cx), d, y], 1), ED); v = ctx.uv[:, 1]; n = ctx.nrm; o = np.repeat(rgb(NV)[None], len(x), 0); top = v < .62; k = np.clip(smoothstep(-.02, .10, v) * smoothstep(.20, .06, v) * .55 * (d < 4) + (~top) * .8 + smoothstep(.2, .8, -n[:, 2] * 0 + np.abs(n[:, 0])) * .35 * (d < -20), 0, .9); o = mixc(o, k, NVD)
        w = np.maximum(smoothstep(2.05, 1.35, np.abs(e - 8.6)), smoothstep(2.05, 1.35, np.abs(e - 15.2))) * top * smoothstep(1.0, 2.4, pl3(np.stack([np.abs(x - cx), d, y], 1), IN)); return mixc(o, w, '#f2f4f8')
    CM = Skin(rgb(NV), capep, R.area('F', [(X(548), 219), (X(556), 228), (X(573), 233), (X(557), 231.5), (X(549), 238), (X(545), 230)], NVD, both=True, alpha=.8, soft=1.0), shade=.2); hs = lambda t: (float(np.interp(t, [0, .10, .2, .40, .52, 1], [2, 5, 7.5, 4.5, 2.6, 2.6])), float(np.interp(t, [0, .10, .2, .40, .52, 1], [2, 3, 4, 14, 27, 28])))
    sheet(g, 'collar', P, N, CM, 2.4, hs); ef = [(cx + a, b - .9) for a, d, b in ED if d > 30]                                # 翻领下边压在衣服上的那道线
    for M_ in (BL, next(p for p in c.P.parts if p.name == 'scarf').skin): M_.layers.append(R.line('F', ef, '#171e33', 3.4, both=True, taper=.1))
    for p in c.P.parts:                                                           # 袖山和身子交界那儿两边都不描
        n_ = p.name.rsplit('_r', 1)[0]
        if n_ in ('blouse', 'sleeve'): x, d, y = R.art(np.asarray(p.v)); e = np.abs(x - cx); p.line = p.line * (smoothstep(262, 290, y) if n_ == 'blouse' else np.maximum(smoothstep(88, 97, e), smoothstep(280, 310, y)))
    # ---------- 结、两片尾巴（中间鼓、尖往下） ----------
    rb = lambda w, t, d, y: T_.ringbox((cx - .3, d, y), w, t, n=22, sq=3.2); fd = lambda y: float(np.interp(y, [t[0] for t in c.T], [t[2] for t in c.T]))
    tl = lambda s, P: [(X(511.5 + s * (a - 511.5)), b) for a, b in P]
    base = lambda x, y: np.interp(y, [320, 340, 360, 380, 400], [61, 65, 68.5, 70, 70.5])
    LT = q([(502.5, 319), (512.5, 319), (513, 335), (513.2, 350), (511.8, 361), (506.5, 372), (499, 384), (493, 395.5), (491, 397), (489.8, 394), (488, 380), (487, 363), (488.8, 350), (493, 339.5), (498, 330)]); RT = q([(510.5, 319), (520.5, 319), (526, 331), (532, 344.5), (535.3, 357), (536, 369), (534.8, 385), (533.6, 396), (532.2, 398), (530.2, 395.5), (525.5, 385.5), (518, 374), (512.8, 363.5), (511.4, 350), (511, 335)])
    f1 = [(507.6, 321), (503, 329), (499.6, 341), (499.8, 349), (502.4, 349), (506, 341), (508.3, 331), (508.6, 322)]; f2 = [(514.6, 321), (515.6, 333), (518.2, 346), (521.4, 354), (523.6, 352), (522.6, 343), (519.4, 332), (516.6, 322)]; shd_ = lambda lo, hi, a: (lambda ctx, cur: mixc(cur, smoothstep(lo, hi, R.art(ctx.pos)[0] - cx) * a, DRD))
    c.pillow('tailR', RT, lambda x, y: base(x, y) - 1.0 + (x - cx) * .06, lambda x, y: np.interp(y, [320, 345, 370, 398], [3.2, 5.4, 4.8, 1.6]), RM(ra(f2), rl(f2 + f2[:1], 1.1, taper=0, smooth=True), ra([(511, 345), (514, 352), (517, 366), (523, 380), (516, 372), (511, 362)], .7)), rnd=7, grid=6.0, mode='torso', line=.5)
    c.pillow('tailL', LT, lambda x, y: base(x, y) + 1.2 - (x - cx) * .05, lambda x, y: np.interp(y, [320, 345, 370, 397], [3.4, 5.6, 4.8, 1.6]), RM(ra(f1), rl(f1 + f1[:1], 1.1, taper=0, smooth=True), ra([(487, 358), (491, 360), (493, 376), (492.5, 394), (489, 384)], .55)), rnd=7, grid=6.0, mode='torso', line=.5)
    KM = Skin(rgb(NV), lambda ctx, cur: (lambda x: mixc(mixc(cur, smoothstep(-5.8, -6.6, x) * .75, NVD), smoothstep(6.6, 7.4, x) * .5, NVD))(R.art(ctx.pos)[0] - cx), shade=.22)
    F.add(R.loft('knot', [rb(8.5, 4.6, 63, 300.5), rb(11.8, 6.6, 63.4, 302), rb(12.8, 7.6, 63.8, 305.4), rb(12.2, 7.8, 64.4, 312), rb(11.2, 7.6, 65, 317.5), rb(10.4, 7.0, 65.4, 320.8), rb(8.4, 5.0, 65.6, 322)], KM, cap0=True, cap1=True, line=.55), 'torso')
    for p in c.P.parts:
        n_ = p.name.rsplit('_r', 1)[0]; p.clean = p.wmode != 'hand'
        if n_ in ('blouse', 'sleeve', 'dickey'): p.ink = rgb('#2b3044')
        if n_.startswith(('boot', 'lace', 'bow', 'lknot')): p.ink = rgb('#35363f')                                            # 影子、线都照原画画好了，不再自动压一遍
    return g.done()


def trousers(g, mat, L, sag, PL=None, drop=0.0):
    """长裤：胯照着公共的身子；L [(y, 中心 x, 半宽, d 中心, 前, 后)…]；裤脚一整圈、有厚度，后面比前面低 sag"""
    X = g.X; PL = PL or [(490, 80, 56, 58, 2.35), (502, 84, 57, 61.5, 2.35), (522, 88.5, 57, 63.5, 2.35), (540, 90.5, 57, 64.5, 2.35), (556, 92, 55.5, 63, 2.35), (568, 92.5, 53.5, 60.5, 2.35)]
    return g.F.pants(mat, PL, [(y, X(x), w, d, f, b) for y, x, w, d, f, b in L], 568, n=29, end=4.5, sag=sag)
