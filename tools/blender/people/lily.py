# 莉莉（小女孩）：两条低麻花辫、斜刘海、黄色背带裙（方领胸片、背后交叉背带、后腰松紧、碎褶伞裙）、米白长袖 T 套短泡泡袖、蓝打底裤、白袜、黄色粘扣球鞋。照原画三面图 + 高清重画图搭，孩子的比例照原画
import math
import os
import numpy as np
from kit.cast import *
from kit.fine import pch, sup
from kit.base import F32, Skin, rgb, smoothstep, unit
from kit.figure import arcpath, catmull
from kit.locks import Hair
import kit.facehd as FH
from people.fit_champ import limp
from people.scientist import G
from people.mom import rim

SH, SHD, SHL, YE, YED, YEL, BL, BLD, SO, SHO, SHOD, WH, SKIN = '#fbf5e6', '#ddd2c0', '#b9ab96', '#f8d676', '#e2b455', '#9b7536', '#5e7f9e', '#43617f', '#f7f2e8', '#efc56c', '#cf9f45', '#f3efe6', '#fcdcc0'
LT, DK, INK, TIE = '#b4875e', '#7f543a', '#4a2a1c', '#f0c050'

# ---------- 正脸图下巴被切掉了：照原画的下巴尖往下补（描边接着画） ----------
_ld = FH._load
CH = [(2034, 380), (2070, 318), (2100, 252), (2130, 180), (2155, 112), (2170, 62), (2180, 22), (2184, 0)]


def _chin(A):
    o = np.ones((2240, A.shape[1], A.shape[2]), A.dtype); o[:2034] = A[:2034]; xc = 1050.75
    L = A[..., :3].mean(-1); sk = np.median(A[1990:2030, 900:1200, :3].reshape(-1, 3), 0); dk = np.median(A[1990:2034][L[1990:2034] < .3][:, :3], 0); rimc = np.median(A[2020, 670:690, :3], 0) if False else np.array([1.0, .93, .87], F32)
    ys = np.arange(2020, 2186, .5); hw = np.interp(ys, [p[0] for p in CH], [p[1] for p in CH]); P = np.concatenate([np.stack([xc - hw, ys], 1), np.stack([xc + hw, ys], 1)]); xs = np.arange(480, 1620, dtype=float)
    for y in range(2034, 2240):
        h = float(np.interp(y, [p[0] for p in CH], [p[1] for p in CH], right=-1)); Q = P[np.abs(P[:, 1] - y) < 40]; dist = np.min(np.hypot(xs[:, None] - Q[None, :, 0], y - Q[None, :, 1]), 1) if len(Q) else np.full(len(xs), 99.)
        ins = (np.abs(xs - xc) < h).astype(F32); c = np.where(ins[:, None] > 0, sk, 1.0); r = smoothstep(26, 14, dist) * ins * .55; c = c * (1 - r[:, None]) + rimc * r[:, None]; a = smoothstep(12.5, 10, dist); c = c * (1 - a[:, None]) + dk * a[:, None]
        o[y, 480:1620, :3] = c; o[y, :, 3] = 1.0
    return o


def _load(p):
    A = _ld(p)
    return _chin(A) if str(p).replace('\\', '/').endswith('/lily.png') else A


FH._load = _load


def glue(g, P, on, lift, ax=None):
    """一串 (x, d, y) 吸到衣服面上、再往外 lift → (点, 朝外)"""
    from mathutils import Vector
    g.F._bvh = {}; B = g.F.bvh(on); R = g.R; Q, O = [], []
    for i, (x, d, y) in enumerate(P):
        h = B.find_nearest(Vector(R.P(A0([x, d, y], float)))); q = A0([float(v[0]) for v in R.art(np.asarray(h[0])[None])]); m = A0([h[1][0], -h[1][1], -h[1][2]]); o = A0([x - g.cx, d - (ax if ax is not None else 8.0), -max(300 - y, 0) * 2.0])
        m = m if m @ o > 0 else -m; L_ = lift[i] if hasattr(lift, '__len__') else lift; Q.append(q + m * L_); O.append(m)
    return Q, O


def lobe(c, name, o, ax, side, L, w, th, mat, n=12, m=12):
    """麻花辫的一节：两头圆的椭球。o 中心，ax 长的方向，side 宽的方向"""
    ax, side = unit(A0(ax, float)), A0(side, float); side = unit(side - ax * (side @ ax)); nv = np.cross(ax, side); a = np.linspace(0, 2 * np.pi, m, endpoint=False); rr = []
    for t in np.linspace(-1, 1, n)[1:-1]:
        k = (1 - t * t) ** .8; rr.append(A0(o, float) + ax * L * t + np.outer(np.cos(a), side) * w * .5 * k + np.outer(np.sin(a), nv) * th * .5 * k)
    return c.add(c.R.loft(name, rr, mat, cap0=tuple(A0(o) - ax * L), cap1=tuple(A0(o) + ax * L), line=.45), 'head')


def braid(c, H, s, C, tuft):
    """一条麻花辫：C 根 → 发圈（原画坐标，画面右边那条；s = -1 翻到左边），tuft 发圈下面那一撮"""
    cx = c.cx; f = lambda P: [(cx + s * (x - cx), d, y) for x, d, y in P]; C = arcpath(catmull(np.asarray(f(C), float), 30), 40); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    MT = c.flat(LT, lambda ctx, cur: cur * (1 - .16 * smoothstep(.1, .9, -ctx.nrm[:, 2]))[:, None], shade=.18); nb = 5; ink = H.ink
    for i in range(nb):
        t = (i + .5) / nb; j = int(t * 39); p, tg = C[j], T[j]; out = unit(A0([s * 1.0, .9, 0])); sg = 1 if i % 2 else -1; sd = unit(np.cross(tg, out)); ax = unit(tg + sd * .78 * sg)          # 一节一节在辫子的平面里左右斜着交错
        w_ = 27 - 1.9 * i; lobe(c, f'braid{"ab"[s < 0]}{i}', p + sd * sg * 5.6 * w_ / 27, ax, sd, 16 - .7 * i, w_, 19 - 1.3 * i, MT).ink = ink
    e = C[-1]; tg = T[-1]; u = unit(np.cross(tg, A0([0, 0, 1.0]))); v = np.cross(tg, u); a = np.linspace(0, 2 * np.pi, 16, endpoint=False)
    c.add(c.R.loft(f'tie{"ab"[s < 0]}', [e + tg * dz + (np.outer(np.cos(a), u) + np.outer(np.sin(a), v)) * r for dz, r in ((-3.2, 6.4), (-2.2, 8.4), (0, 9.0), (2.2, 8.4), (3.2, 6.4))], c.flat(TIE, shade=.2), cap0=True, cap1=True, line=.4), 'head').ink = rgb('#7a5520')
    U = arcpath(catmull(np.asarray(f(tuft), float), 30), 14); TT = np.gradient(U, axis=0); TT /= np.linalg.norm(TT, axis=1, keepdims=True); rr = []
    for i, (p, tg) in enumerate(zip(U[:-1], TT[:-1])):
        q = i / (len(U) - 2); w = (8 + 22 * math.sin(min(q * 1.6, 1) * math.pi / 2)) * (1 - smoothstep(.55, 1.0, q) * .95); th = w * .62; uu = unit(np.cross(tg, A0([0, 1.0, 0]))); vv = np.cross(tg, uu); rr.append(p + (np.outer(np.cos(a), uu) * w * .5 + np.outer(np.sin(a), vv) * th * .5))
    c.add(c.R.loft(f'tuft{"ab"[s < 0]}', rr, MT, cap0=tuple(U[0]), cap1=tuple(U[-1]), line=.45), 'head').ink = ink


def head(c, F, X, q):
    """脸、头发照高清重画图：斜刘海（中间一大绺往右下扫）、两边盖到耳朵上沿、后脑勺包到后颈、耳朵后面两条麻花辫"""
    R, cx = c.R, c.cx; EAR = ((557, 812), (519, 818), (495, 804), (471, 776), (453, 735), (450, 697), (457, 662), (474, 641), (498, 634), (523, 638), (540, 648), (554, 666), (561, 686), (564, 735), (561, 776))
    c.ear_pts = [((505 + (a - 505) * .92) * .9, (726 + (b - 726) * .92) * .9) for a, b in EAR]
    c.face_hd(eyes=((720, 1462), (1382, 1462)), chin=2184, dx=35.65, hair=(500, 112), s_eye=1382, s_chin=1997); c.egg(crown=43, hw=103, f=96, b=108, mid=140)
    W = [(43.5, 10, -4, 24), (45, 24, 10, 34), (46.5, 32, 16, 40), (48.5, 40, 22, 46), (51, 46, 29, 51), (54, 52, 36, 58), (57, 57, 43, 64), (61, 62, 54, 70), (66, 68, 63, 76), (71, 72.5, 69.5, 81), (77, 78, 75.5, 86), (83, 82, 80.5, 90.5), (90, 86, 85.5, 94.5), (98, 90, 89.5, 98.5), (106, 92.5, 92.5, 101.5), (114, 95, 94.5, 103.5), (122, 97.5, 95.5, 106), (130, 100, 96, 107.5), (138, 101, 95.5, 108), (146, 102, 94.5, 108), (154, 102, 91.5, 107.5), (162, 101.5, 84, 106), (170, 99.5, 76, 104), (178, 97, 72, 100), (186, 94, 71, 95), (194, 91, 70, 90), (202, 88, 68, 85), (210, 86, 64, 78), (218, 84, 58, 68), (226, 80, 50, 56), (234, 74, 40, 44)]
    PP = lambda y: float(np.interp(y, [154, 162, 170, 178], [2.0, 2.3, 2.6, 2.8]))          # 耳朵那几圈前半圈方一点：耳朵前面那缕头发在两边，不在脸前面
    FW = lambda y, w: min(w, float(np.interp(y, [154, 162, 170, 178, 186, 194, 210, 234], [102, 101, 97, 91, 85, 81, 76, 66])))          # 前半圈收窄：耳朵前面那绺贴着脸颊垂下来
    W = [(y, w, f, b, 0.0, PP(y), FW(y, w), 0.0) for y, w, f, b in W]
    H = Hair(c, W, light=LT, dark=DK, ink=INK); at = lambda v, P: [(cx + a, b) for a, b in (H.xy(v, *p) for p in P)]; L = lambda s, P: [(k, v + s, *r) for k, v, *r in P]
    _hm = H.mat; H.mat = lambda lip=None, gain=1.0: (lambda k: (k.layers.append(lambda ctx, cur: (lambda g: (cur * (1 - g) + rgb(DK) * g).astype(F32))((((cur[:, 0] - cur[:, 2]) < .13) & (cur.mean(-1) > .5))[:, None] * 1.0)), k)[1])(_hm(lip, gain))      # 发梢底下取到的白灰色（衣领、皮肤）换成深头发
    c.hair_hd((480, 80), fit=False, nape=236, flow=200, seeds={v: at(v, [p])[0] for v, p in (('F', (500, 230)), ('S', (300, 300)), ('B', (500, 400)))}); H.light = np.asarray(rgb(LT), F32)
    S1 = [('v', 'S', 740, 590), ('v', 'S', 700, 600), ('v', 'S', 668, 690), ('t', 'S', 659, 761, -1), ('v', 'S', 625, 690), ('t', 'S', 588, 731, -1), ('v', 'S', 566, 662), ('v', 'S', 530, 630), ('v', 'S', 490, 628), ('v', 'S', 455, 660), ('v', 'S', 446, 720), ('v', 'S', 452, 790), ('v', 'S', 462, 850), ('v', 'A', 128, 222), ('v', 'A', 142, 228), ('t', 'A', 158, 233, 1), ('v', 'A', 171, 228)]
    E = [('v', 'F', 530, 598), ('t', 'F', 588, 612, -3), ('v', 'F', 612, 500), ('v', 'F', 680, 560), ('t', 'F', 730, 607, -3), ('v', 'F', 758, 575)] + L('+', S1) + [('v', 'A', 180, 224)] + L('-', S1[::-1]) + [('t', 'F', 255, 626, -3), ('v', 'F', 310, 500), ('v', 'F', 395, 420), ('t', 'F', 476, 603, -3)]
    SKt = np.asarray(rgb('#fde0c6'), F32)

    def temple(ctx, cur):                                                          # 正脸图两鬓画着往后梳的头发，贴到太阳穴上成了一块块棕色：换成皮肤
        x, d, y = R.art(ctx.pos); ax_ = np.abs(x - cx); m = cur.mean(-1); hb = ((cur[:, 0] - cur[:, 2]) > .2) & (m < .76)
        k = ((hb & (ax_ > 63)) | ((m < .5) & (ax_ > 66) & (y < 178))) * smoothstep(214, 204, y) * smoothstep(120, 130, y)
        return (cur * (1 - k[:, None]) + SKt * k[:, None]).astype(F32)
    c.head(extra=[temple, R.area('F', H.shadow(E)[0], '#e6a88a', alpha=.40, soft=.7, nmin=-.5, smooth=False)]); c.ears(k=1.0, fwd=4); H.tuck(212, 224)
    H.under([(100, 80, 70, 88), (130, 86, 72, 94), (160, 84, 62, 94), (185, 70, 50, 88), (205, 64, 40, 78), (220, 58, 32, 64), (234, 52, 24, 48)],
            [('S', *p) for p in ((625, 690), (566, 662), (530, 630), (490, 628), (455, 660), (446, 720), (452, 790), (462, 850), (430, 900), (330, 905))] + [('B', 380, 915), ('B', 440, 930), ('B', 500, 930)], edge=8)
    H.mass(E, crown=(0, -10), rows=24, low=6)
    # 两条麻花辫：耳朵后面垂下来、发圈、下面散开一撮往外翘
    for s in (1, -1): braid(c, H, s, [(cx + 72, -28, 206), (cx + 78, -20, 224), (cx + 86, -15, 243), (cx + 95, -9, 262), (cx + 103, -3, 281)], [(cx + 104, -2, 286), (cx + 110, 0, 298), (cx + 117, 2, 310), (cx + 123, 3, 322)])
    return H


def build():
    c = Cast('lily', tex=int(os.environ.get('ECHO_TEX', 2048)), side=522); c.skin('#fde0c6', '#e9ae94')
    c.body(chin=260, eye=182.5, hw=58, sh=(586, -6, 300), el=(642, -14, 420), wr=(706, -18, 505), tip=(772, -10, 548), hip=(556, 668), knee=(561, -13, 762), ankle=(562, -10, 905), waist=438, crotch=678, nb=278, rarm=21, rleg=31)
    c.opt['contact'].update(cast=10.0, band=2.6, ink=1.8, cover=8.0)
    g = G(c); F, T_, R, cx, X, q = g.F, g.T, g.R, g.cx, g.X, g.q; side = lambda x, d, y: d; print('CX', cx, 'hd', c.hd)
    head(c, F, X, q)
    NO = (YE, YED, SKIN, BL, LT, DK)
    # ---------- 米白长袖 T：身子、圆领 ----------
    T = [(263, 37, 46, 34, 2.0), (268, 47, 50, 40, 2.0), (274, 60, 53, 46, 2.0), (280, 74, 55, 52, 2.0), (288, 86, 56.5, 56, 2.05), (298, 90, 58, 59, 2.1), (312, 86, 65, 61, 2.15), (328, 80, 70, 61.5, 2.2), (345, 77, 74, 60.5, 2.2), (365, 76, 76, 58.5, 2.25), (390, 76, 77, 56.5, 2.25), (410, 75.5, 77, 55, 2.25), (430, 74.5, 76, 54, 2.25), (450, 75, 75, 55, 2.25), (470, 77, 74, 57, 2.25)]
    tilt = lambda d, y: pch([(-34, 0), (-18, 3), (0, 15), (16, 27), (28, 34)], d, 1) * smoothstep(330, 263, y)
    c.T = [tuple(r) for r in np.concatenate([np.linspace(263, 470, 90)[:, None], pch(T, np.linspace(263, 470, 90))], 1)]; c._fit = True; c.neck(r=23, to=300, chest=30, up=40)          # 胸口那片窄一点，别从领口两边戳出来
    SM = F.pic(SH, SHD, SHL, parts=('shirt',), tol=.15, side=side, no=NO, edge=2.6)
    F.coat('shirt', T, SM, 263, 470, rows=40, n=60, tilt=tilt, under=False)
    rim(g, c.flat(SH, R.band('y', 0, 999, SHD, soft=1, alpha=0), shade=.2), 263, tilt, [(6.0, .4), (5.6, 1.7), (4.5, 2.2), (1.0, 2.0), (-.4, 1.2), (-.7, -.8), (2.5, -3.0)])
    nl = lambda d: 263 + tilt(d, 263.0); th_ = np.radians(np.linspace(34, 326, 44))
    rg_ = lambda rx, rd, dc, y: (lambda x, d: np.stack([x, d, y(d)], 1))(cx + rx * np.sin(th_), dc + rd * np.cos(th_))
    F.add(R.loft('neckfill', [rg_(22.5 + 12.5 * t, 22.5 + 6.0 * t, -4 + 2 * t, lambda d, t=t: 258 + (nl(d) + 1.2 - 258) * t + 2.0 * np.sin(np.pi * t)) for t in np.linspace(0, 1, 7)], c.flat(SKIN, R.band('y', 260, 272, '#e9b79b', soft=4, alpha=.6), shade=.2), closed=False, out=(0, 0, -1), line=0, dense=2.5), 'chest')
    # ---------- 袖子：长袖 + 外面一节短泡泡袖 ----------
    SLM = lambda: F.pic(SH, SHD, SHL, parts=('sleeve', 'puff'), tol=.15, side=side, no=NO, edge=2.6)
    ST = [((604.0, 283.0), (574.0, 300.0), -6, 22), ((618.0, 300.0), (578.0, 326.0), -7, 26), ((630.9, 325.8), (587.1, 355.2), -9, 26.6), ((643.1, 373.1), (598.9, 398.9), -12, 26.7), ((661.0, 399.8), (617.0, 426.2), -14, 26.0), ((676.0, 421.8), (632.0, 448.2), -16, 25.5), ((693.0, 447.8), (649.0, 474.2), -18, 25.1), ((708.0, 466.8), (664.0, 493.2), -19, 24.2), ((719.7, 483.4), (678.3, 507.6), -19, 23.4), ((724.0, 494.6), (684.0, 515.5), -18, 22.8)]
    F.tube('sleeve', g.S(ST), SLM(), 'sleeve', n=36, rows=40, cap0=True)
    PS = [((602, 280), (572, 292), -6, 25), ((619, 298), (578, 324), -7, 28.5), ((634, 321), (585, 353), -9, 29.5), ((646, 343), (593, 380), -11, 29.5), ((652, 360), (600, 394), -12, 29.5), ((651, 364), (603, 397), -12, 28)]
    F.tube('puff', g.S(PS), SLM(), 'sleeve', n=36, rows=16, cap0=True)
    T_.hand((X(706), -18, 506), (X(772), -10, 548), s=.9, thin=.95, sk=SKIN, dark='#e6a98e')
    # ---------- 背带裙：方领胸片（包到两边）、后腰松紧、碎褶伞裙 ----------
    from people.mom import panel
    TA = [(y, w + 3, f + 3.5, b + 3, s_) for y, w, f, b, s_ in T if 320 <= y <= 450]
    YM = lambda *pp: F.pic(YE, YED, '#e8c262', parts=pp, tol=.14, side=side, no=(SH, SHD, SKIN, BL, LT, DK, '#fcdcc0'), edge=2.8)
    ED = [(327, 18), (360, 15), (390, 10), (410, 4), (440, 2)]
    panel(g, 'bib', [(y, w, f, b, s_) for y, w, f, b, s_ in [(320, 82, 74, 64, 2.2), (345, 80, 77.5, 63.5, 2.2), (365, 79, 79.5, 61.5, 2.25), (390, 79, 80.5, 59.5, 2.25), (410, 78.5, 80.5, 58, 2.25), (440, 78, 79.5, 57.5, 2.25)]], ED, np.linspace(327, 426, 22), YM('bib'), YED, th=2.2, n=46, mode='coat')
    a = np.linspace(0, 2 * np.pi, 73)[:-1]
    def shirr(ctx, cur):
        x, d, y = R.art(ctx.pos); m = smoothstep(.10, .04, np.abs(((ctx.uv[:, 1] * 64) % 1) - .5)) * smoothstep(.15, .3, ctx.uv[:, 0]) * smoothstep(.85, .7, ctx.uv[:, 0]) * smoothstep(-25, -45, d) * .75; e = smoothstep(.2, 0, ctx.uv[:, 0]) * .25 + smoothstep(.8, 1, ctx.uv[:, 0]) * .25
        return (cur * (1 - (m + e)[:, None]) + rgb(YEL) * m[:, None] + rgb(YED) * e[:, None]).astype(F32)
    WB = [T_.wrap(np.full(72, y), a, o) for y, o in ((409, -.5), (410, 3.0), (413, 4.8), (424, 5.4), (436, 5.2), (440, 3.6), (441, -.5))]
    F.add(R.loft('waistband', WB, c.flat(YE, shirr, shade=.22), line=.5), 'coat')
    # 裙子：一圈圈往下放，碎褶是一道道波，越往下越深
    SR = [(437, 77, 79, 58), (445, 81, 80, 63), (460, 87, 81, 71), (480, 94, 84, 80), (510, 102, 87, 90), (540, 110, 90, 97), (570, 117, 94, 104), (600, 124, 98, 112), (630, 130, 102, 119), (650, 134, 104, 123), (666, 136, 105, 125)]
    Y0, Y1 = 437.0, 666.0; tha = np.radians(np.linspace(0, 360, 145)[:-1])
    def ring(y, off=0.0, dy=0.0):
        w, f, b = pch(SR, y)[0]; k = (y - Y0) / (Y1 - Y0); am = (.5 + .5 * np.cos(14 * tha)) * (.6 + 5.0 * k ** 1.3) + off; cs, sn = sup(tha, 2.05)
        return np.stack([cx + (w + am) * sn, (np.where(cs >= 0, f, b) + am) * cs, y + dy + k ** 2 * (10 * np.abs(np.cos(tha)) ** 1.4 - 4)], 1)
    ys = np.concatenate([[437, 440], np.linspace(445, 666, 26)]); rr = [ring(437, -3)] + [ring(y) for y in ys] + [ring(666, -1.4, 1.2)] + [ring(y, -3.0) for y in np.linspace(665, 445, 10)]; no = len(ys) + 2; box = {}
    SKM = YM('skirt'); SKM.layers.append(lambda ctx, cur: np.where((ctx.uv[:, 0] > box['u'])[:, None], rgb('#e2b65a'), cur).astype(F32))
    F.add((p := R.loft('skirt', rr, SKM, line=.55)), 'coat'); kk = len(tha) + 1; u = np.asarray(p.uv)[:, 0]; box['u'] = float(u[(no - 1) * kk] + u[no * kk]) / 2; v, n_ = np.asarray(p.v), np.asarray(p.n); i = np.arange(12 * kk, 13 * kk); ce = v[i].mean(0)
    if np.sum((v[i] - ce)[:, :2] * n_[i][:, :2]) < 0: p.f = np.asarray(p.f)[:, ::-1]; p.n = -n_
    # 背带：胸片两角往上、翻过肩膀、背后交叉、扣到对面的后腰
    for s, lf in ((1, 2.6), (-1, 1.5)):
        P = [(cx + s * 56.5, 70, 350), (cx + s * 57, 66, 332), (cx + s * 57.5, 58, 314), (cx + s * 58, 46, 298), (cx + s * 58, 30, 286), (cx + s * 58, 10, 279), (cx + s * 58, -14, 276), (cx + s * 57, -36, 280), (cx + s * 52, -50, 290)] + [(cx + s * (57 - 101 * (y - 285) / 127), -60, y) for y in (300, 318, 336, 352, 368, 386, 402, 414)]
        Q, O = glue(g, P, ('bib', 'shirt', 'waistband'), [1.4] * 9 + [lf] * 8)
        T_.strap(f'strap{"ab"[s < 0]}', [tuple(p_) for p_ in Q], 20.0, 2.0, YE, 'chest', [tuple(o_) for o_ in O], n=40, dark=YED)
    # ---------- 蓝打底裤、白袜、黄球鞋 ----------
    PM = c.flat(BL, R.band('y', 0, 999, BLD, soft=1, alpha=0), lambda ctx, cur: cur * (1 - .18 * smoothstep(.2, .7, np.abs(ctx.nrm[:, 0])))[:, None], shade=.24)
    LR = [(y, X(x), w, d, f, b) for y, x, w, d, f, b in [(672, 556, 35, 2, 42, 42), (690, 557.5, 32.5, 0, 40.5, 40.5), (720, 556.5, 30, -2, 38, 38), (750, 560, 28.5, -10, 37.5, 37), (780, 563, 29, -15, 36.5, 36), (810, 563, 27.5, -15.5, 34.5, 34), (840, 562.5, 24, -14.5, 30.5, 30), (870, 561.5, 21, -12, 27.5, 27)]]
    F.pants(PM, [(440, 74, 72, 55, 2.2), (500, 82, 70, 60, 2.3), (560, 86, 66, 62, 2.3), (620, 88, 60, 60, 2.3), (665, 88, 50, 52, 2.3)], LR, 678, end=3.0)
    an = np.linspace(0, 2 * np.pi, 33)[:-1]; cs, sn = sup(an, 2.08)
    SK_ = [(864, 561.5, 21, -12, 27.5, 27), (866, 561.5, 23.5, -12, 30, 29.5), (872, 561.5, 23.5, -12, 30, 29.5), (884, 561.5, 22.5, -12, 29, 28.5), (886, 561.5, 21, -11.5, 27.5, 27), (900, 561.5, 20, -11, 26, 26), (915, 561.5, 20, -11, 26, 26.5), (930, 561.5, 20, -11, 26, 26.5)]
    rb = lambda ctx, cur: (lambda x, d, y: cur * (1 - (.14 * smoothstep(.12, .05, np.abs(((np.arctan2(x - X(561.5), d + 11) / (2 * np.pi) * 26) % 1) - .5)) * (y < 885))[:, None]))(*R.art(ctx.pos)).astype(F32)
    F.add(R.loft('sock', [np.stack([X(a_) + w * sn, d + np.where(cs >= 0, f, b) * cs, np.full(32, float(y))], 1) for y, a_, w, d, f, b in SK_], Skin(rgb(SO), rb, R.band('y', 884, 887, '#d8d0c4', soft=1.2, alpha=.7), shade=.22), line=.5), 'pants', both=True)
    T_.sneaker((X(562), -12), 8, -44, 103, yb=982, col=SHO, dark=SHOD, white=WH, lace=None, toe=.74, tongue=SHO)
    # 粘扣带：两条横在脚背上
    F._bvh = {}
    for k_, (y0, d0) in enumerate(((934, 40), (947, 62))):
        P, N = F.drop(('boot',), A0([X(546), X(554), X(562), X(570), X(578)]), A0([y0 + 3, y0, y0 - 1, y0, y0 + 3]), 8)
        if np.isnan(P).any(): continue
        T_.strap(f'velcro{k_}', [tuple(p_ + n_ * 1.2) for p_, n_ in zip(P, N)], 9.0, 2.2, SHO, 'foot', [tuple(n_) for n_ in N], n=12, both=True, dark=SHOD)
    limp(c.P.body)
    for p in c.P.parts: p.clean = True if p.name.startswith(('neckfill', 'sock')) else getattr(p, 'clean', False)
    return g.done()
