# 碎花裙：浅蓝底白花连衣裙（高腰、一道道活褶、裙边有起伏）、奶油色针织短开衫（罗纹领口 / 下摆 / 袖口、木扣子）、白短袜、棕色扣带小皮鞋
import math
import numpy as np
from kit.cast import *
from kit.fit import Fit, SK, SKD, SKIN
from kit.fine import pch, sup
from kit.figure import arcpath, catmull, resample
from kit.base import F32, Skin, rgb, smoothstep
from people.fit_champ import Tails, pline

BL, BD, BK_, BH, WH, YE, LF, CR, CD, CK, SH, SHD, SHL, SO, SX, SXD = '#a3c9e3', '#86a5c8', '#33507c', '#b4d6ea', '#fbfaf5', '#eec57e', '#6f9f83', '#f9ecd4', '#e2d0b4', '#8a6f52', '#d29a69', '#a66d45', '#eabb8a', '#94694b', '#fcf8ee', '#d9cfca'
G_ = lambda v, w: np.exp(-(v / w) ** 2)
# 正面图上量的花：x、y、多大、转几度、梗（往右、往下多少）、几片叶子；背面和正面一样
FL = [(504, 430.4, 9, 10, None, 0), (512, 447.4, 6.6, 30, (-11, 8), 0), (472, 469.6, 7.6, 0, None, 0), (545.4, 471, 9.6, 20, (-12, 25), 2), (579, 492.4, 8.2, 5, (1.5, 25.5), 2), (436, 500.4, 8.4, 40, (-2, -19), 1), (495, 500.6, 10, 25, (10.5, 28), 2), (435.4, 464.4, 7.6, 0, None, 0), (588, 460.6, 8, 30, None, 0), (528.4, 526.6, 6.6, 15, (-14, 17.5), 2),
      (464.6, 531, 10, 5, (-3, 17), 0), (560.4, 546.4, 9.5, 12, (-6.5, 25.5), 2), (426.6, 545.6, 6.2, 20, None, 0), (485, 559.4, 6.4, 8, None, 0), (418, 561.4, 9.2, 30, None, 0), (527, 573.4, 9.6, 0, (-6, 25), 0), (513.6, 587.4, 6.6, 35, None, 0), (451, 576, 9.4, 18, (11, 23.5), 2), (603.2, 568.2, 9.3, 10, None, 0), (590.8, 589.4, 8.4, 25, None, 0), (570.4, 610.2, 9.2, 5, None, 0),
      (617.6, 613, 9, 15, (5, 23.5), 1), (418, 612.8, 9.6, 0, (6.5, 26.5), 2), (481.4, 614.4, 7.6, 20, None, 0), (471.8, 629, 9, 45, None, 0), (530.6, 633.6, 10, 10, (17.5, 23), 1), (395.4, 639, 8.6, 25, (2, 23), 1), (601.2, 640.2, 6, 0, None, 0), (439.8, 650.2, 9.4, 12, (10, 25), 2), (489, 659.8, 7.4, 30, None, 0), (571, 668, 8, 0, (-11, 9), 0), (555.2, 680, 10, 20, None, 0), (616, 664, 7, 10, None, 0)]
PE = [(541, 433.6, 60), (512, 477.6, 85), (462, 501.4, -60), (552, 512.6, 60), (553.4, 590.6, 40), (408.4, 588, 45), (513.4, 622, -20), (572.8, 642, -45), (529.4, 667, 80), (632, 649, -50)]; LV = [(423, 525.4, 70), (446.6, 612, 70), (542, 601.4, 85), (605, 545, -75)]
SIDE = [(80, 476, 8.2, 10, (3, 22), 2), (102, 498, 7.6, 30, None, 0), (87, 528, 6.6, 5, None, 0), (75, 545, 8.0, 20, None, 0), (104, 552, 9.2, 15, (-5, 24), 2), (88, 582, 8.8, 0, None, 0), (101, 606, 7.2, 25, None, 0), (82, 626, 9.4, 12, (8, 24), 2), (97, 645, 8.6, 35, None, 0)]


class Print:
    """印花：把一朵朵花贴着衣服面画（离开那一点多远按衣服面量，侧面的花不会被压扁）"""
    def __init__(self, g, on): self.g, self.on, self.L = g, on, []

    def put(self, kind, P, N, *a):
        if np.isnan(P[0]): return
        N = N / np.linalg.norm(N); U = A0([N[1], -N[0], 0]); U /= np.linalg.norm(U); D = A0([0, 0, 1.0]); V = D - N * (N @ D); V /= np.linalg.norm(V); self.L.append((kind, P, N, U, V) + a)

    def flat(self, FL_, PE_=(), LV_=(), back=False):
        F, cx = self.g.F, self.g.cx; X = lambda x: 2 * cx - self.g.X(x) if back else self.g.X(x); an = 180.0 if back else 0.0
        for x, y, r, a, st, nl in FL_: P, N = F.drop(self.on, [X(x)], [y], an); self.put('flower', P[0], N[0], r, a, st, nl)
        for x, y, a in PE_: P, N = F.drop(self.on, [X(x)], [y], an); self.put('petal', P[0], N[0], a)
        for x, y, a in LV_: P, N = F.drop(self.on, [X(x)], [y], an); self.put('leaf', P[0], N[0], a)
        return self

    def side(self, L):
        F, cx = self.g.F, self.g.cx
        for s in (1, -1):
            for an, y, r, a, st, nl in L: P, N = F.drop(self.on, [cx], [y], an * s); self.put('flower', P[0], N[0], r, a, (st[0] * s, st[1]) if st else None, nl)
        return self

    def layer(self):
        R = self.g.R; W, Y, LC = rgb(WH), rgb(YE), rgb(LF)

        def lf(a, b, c, t, L=5.2, w=2.2):                                           # 一片叶子：中心 c、朝向 t
            t = t / np.linalg.norm(t); u, v = (a - c[0]) * t[0] + (b - c[1]) * t[1], -(a - c[0]) * t[1] + (b - c[1]) * t[0]; return np.where(np.abs(u) < L, smoothstep(.35, -.35, np.abs(v) - w * np.clip(1 - (u / L) ** 2, 0, 1) ** .8), 0)

        def f(ctx, cur):
            x, d, y = R.art(ctx.pos); p = np.stack([x, d, y], 1); n = A0([1, -1, -1]) * ctx.nrm; o = cur.copy()
            for kind, P, N, U, V, *q in self.L:
                k = np.where((np.abs(y - P[2]) < 44) & (np.abs(x - P[0]) < 48) & (np.abs(d - P[1]) < 48))[0]
                if not len(k): continue
                w = p[k] - P; k2 = (np.abs(w @ N) < 14) & (n[k] @ N > .1); k, w = k[k2], w[k2]; a, b = w @ U, w @ V
                if not len(k): continue
                mix = lambda m, C: o.__setitem__(k, (o[k] * (1 - m[:, None]) + C * m[:, None]).astype(F32))
                if kind == 'leaf': t = math.radians(q[0]); mix(lf(a, b, (0, 0), A0([math.cos(t), math.sin(t)]), 5.0, 1.9), LC); continue
                if kind == 'petal': t = math.radians(q[0]); mix(lf(a, b, (0, 0), A0([math.cos(t), math.sin(t)]), 4.4, 2.2), W); continue
                r, rot, st, nl = q
                if st:
                    E = A0(st, float); Lg = np.linalg.norm(E); e = E / Lg; s_ = np.sign(e[0]) if abs(e[0]) > .1 else 1; nrm_ = A0([-e[1], e[0]]); t = np.linspace(0, 1, 9); C = np.outer(t, E) + np.outer(np.sin(t * math.pi) * Lg * .07 * s_, nrm_); mix(smoothstep(.95, .45, pline([tuple(v) for v in C], a, b)), LC)
                    for j in range(nl): sd = 1 if j == 0 else -1; c0 = E * (.62 + .05 * j) + nrm_ * sd * 4.4; mix(lf(a, b, c0, -e * .72 + nrm_ * sd * .70), LC)
                rr = np.hypot(a, b); th = np.degrees(np.arctan2(a, -b)) - rot; ph = (th + 36) % 72 - 36; ed = r * (.30 + .72 * np.abs(np.cos(np.radians(ph * 2.5))) ** .62 - .16 * np.exp(-(ph / 5.5) ** 2)); mix(smoothstep(.40, -.40, rr - ed), W)
                mix(np.exp(-(((rr - r * .40) / (r * .10)) ** 2)) * (np.abs(ph) < 20) * .12, rgb('#d9d4cf')); mix(smoothstep(.35, -.35, rr - r * .225), Y)
            return o
        return f


def build():
    g = Fit('Dress'); c, F, T_, R, cx, X, q = g.c, g.F, g.T, g.R, g.cx, g.X, g.q
    # ---------- 开衫的身子（先定形状，后面的东西照它量） ----------
    T = [(232, 34, 16, 43, 2.0), (236, 42, 18, 46, 2.0), (242, 56, 22.5, 50, 2.0), (249, 71, 28, 54.5, 2.0), (256, 83, 32.5, 57, 2.0), (264, 91, 37, 59, 2.05), (273, 93.5, 41.5, 60, 2.1), (286, 92, 47, 61.5, 2.15), (305, 88, 53.5, 63, 2.2), (330, 82.5, 59.5, 63, 2.3), (360, 79.5, 61, 62, 2.35), (390, 80.5, 60, 61.5, 2.35), (405, 82, 60, 62.5, 2.35), (418, 83, 60.5, 63, 2.35), (426, 81.5, 60, 61.5, 2.35), (455, 82, 61, 62, 2.35)]
    OP = [(232, 41), (250, 41.5), (262, 39.5), (270, 34), (276, 26.5), (280, 20.5), (290, 22.5), (304, 27), (318, 30.5), (330, 32.5), (362, 34.5), (402, 37), (440, 39.5), (455, 41)]
    tl = [(-64, 6), (-40, 2), (-10, -5), (15, -5), (40, 1), (62, 4)]; tilt = lambda d, y: pch(tl, d, 1) * smoothstep(392, 440, y); L_ = lambda v, P, w=1.1, col=CK, **k: R.line(v, [(X(a), b) for a, b in P], col, w, **k)
    c.T = [tuple(r) for r in np.concatenate([np.linspace(232, 455, 90)[:, None], pch(T, np.linspace(232, 455, 90))], 1)]; c._fit = True; c.yoke(286, chest=44)
    for p in c.P.parts: p.clean = True
    BT = [(539, 285), (549, 321), (552.6, 359), (554.6, 398), (559, 436.4)]; HO = [(484.6, 283.4, .95), (474, 320.6, .22), (470.4, 359, .06), (468.8, 398, .04), (464.6, 435.5, .12)]
    CM = F.pic(CR, CD, '#efdfc2', '#c4a988', '#8a6f52', '#5a4028', parts=('cardigan',), tol=.15, up=1.03, no=(BL, BD, SKIN, LF), edge=2.6, hi=(.30, .50), mask=[('F', [(X(a - 6), b - 6), (X(a + 6), b - 6), (X(a + 6), b + 6), (X(a - 6), b + 6)]) for a, b in BT] + [('F', [(X(a - 5), b - 6), (X(a + 5), b - 6), (X(a + 5), b + 6), (X(a - 5), b + 6)]) for a, b, _ in HO] + [(v, [(X(511.5 + k * a), b) for a, b in P]) for k in (1, -1) for v, P in (('F', [(64, 236), (120, 236), (120, 346), (76, 346), (74, 330), (70, 300)]), ('F', [(74, 340), (120, 340), (120, 424), (71, 424)]), ('F', [(43, 322), (90, 322), (90, 412), (46, 412)]), ('B', [(73, 236), (120, 236), (120, 424), (73, 424), (70, 340)]))])
    for k_, so in (('#f3e5cb', 4.0), ('#efdfc3', 1.6)): P_ = [(561, 347), (575, 341), (588, 346), (589, 368), (582, 381), (571, 380), (563, 366)]; CM.layers.append(R.area('F', [(X(576 + (a - 576) * (1.25 if so > 3 else .92)), 362 + (b - 362) * (1.2 if so > 3 else .92)) for a, b in P_], k_, both=True, alpha=.9, soft=so))
    F.coat('cardigan', T, CM, 234, 428, rows=38, n=68, open=OP, lining='#cdb797', tilt=tilt, back=(c.flat('#cdb797'), 330, 4.0))
    # ---------- 胸口的皮肤、连衣裙上身 ----------
    CH = [(224, 20.6, 17, 31), (230, 22.5, 17.4, 31.5), (234, 28, 18.2, 33), (238, 36.5, 19.6, 36.5), (243, 46, 22.5, 41), (250, 56, 27.5, 46), (260, 65.5, 34, 51), (272, 72, 39.5, 54.5), (286, 74.5, 44, 56), (300, 74.5, 46.5, 57), (312, 73, 45, 56)]; a = np.linspace(0, 2 * np.pi, 49)[:-1]; cs, sn = sup(a, 2.05)
    wv = lambda x, d, y: ((x - cx) / 22) ** 2 * 7; SKc = rgb(SK)
    F.add(R.loft('chest', [np.stack([cx + w * sn, np.where(cs >= 0, f, b) * cs, np.full(48, float(y))], 1) for y, (w, f, b) in zip(np.linspace(224, 312, 24), pch(CH, np.linspace(224, 312, 24)))],
                 Skin(SKc, R.band('y', 0, 239, SKD, soft=1.0, wave=wv), L_('F', [(545.5, 254.5), (526, 256.6), (519, 261.5)], 1.2, '#c98f72', both=True, taper=.5), R.area('F', [(X(546), 236), (X(549), 250), (X(546), 262), (X(538), 273), (X(530), 279), (X(531), 296), (X(560), 296), (X(562), 236)], '#e9ab8c', both=True, alpha=.75, soft=1.2), shade=.2), line=.45), 'chest'); p = c.P.parts[-1]; p.line = p.line * smoothstep(240, 250, R.art(np.asarray(p.v))[2])
    BO = [(289.5, 60, 45.5), (291.5, 61.5, 48), (295, 61.5, 49.6), (303, 60.5, 52), (314, 59, 56), (327, 57.5, 60.5), (341, 57, 63.5), (353, 57, 63.6), (367, 57.5, 61), (382, 58.5, 57), (396, 60, 54), (406, 61.5, 52.6), (414, 63, 52)]; an = np.radians(np.linspace(-66, 66, 35)); bl = lambda *L: Skin(rgb(BL), *L, shade=.22)
    ar = lambda v, P, col=BD, al=.85, **k: R.area(v, [(X(a_), b_) for a_, b_ in P], col, alpha=al, **k)
    BM = bl(ar('F', [(470, 345), (490, 348), (512, 349), (534, 348), (556, 345), (556, 412), (546, 412), (541, 381), (527, 374), (512, 372), (497, 374), (489, 381), (500, 412), (470, 412)], al=.8)); F.add(R.loft('bodice', [np.stack([cx + w * np.sin(an), f * np.cos(an), y - 2.2 * np.sin(an) ** 2 * float(y < 300)], 1) for y, (w, f) in zip([289.5] + list(np.linspace(291.5, 414, 24)), pch(BO, [289.5] + list(np.linspace(291.5, 414, 24))))], BM, closed=False, out=(0, 1, 0), line=.5), 'torso')
    sd_ = [(y, float(pch(OP, y, 1)[0])) for y in (288, 304, 318, 330, 346, 362, 382, 402, 416)]; BM.layers += [Print(g, ('bodice',)).flat([(506, 308.6, 6.4, 0, (-7, -14), 0), (487, 326, 7.2, 10, None, 0), (536, 321, 9, 15, None, 0), (512, 346.6, 8.4, 5, (12, 12), 0), (500.8, 362.6, 8.6, 20, None, 0), (535, 364, 6, 0, None, 0), (482, 390, 9, 12, (8, 20), 1), (524, 399.6, 8, 0, None, 0)], [(484.6, 352.6, 10)], [(494.4, 300, -60), (531, 299, -50)]).layer(),
                  L_('F', [(500.5, 410), (497, 398), (489.5, 380)], 1.3, '#4d72a6', taper=.4), L_('F', [(530, 410), (535, 396), (541, 381)], 1.3, '#4d72a6', taper=.4), R.area('F', [(cx + u - 4.2, y) for y, u in sd_] + [(cx + u + 9, y) for y, u in sd_[::-1]], '#6f90b8', both=True, alpha=.75, smooth=False, soft=.8), R.band('y', 0, 294.4, BK_, soft=.4)]
    # ---------- 裙子：一圈圈往下放，活褶里收进去 ----------
    SR = [(408, 60, 52.4, 47), (416, 63, 53.6, 49), (430, 69.5, 56.5, 53.5), (444, 75, 59.5, 57.5), (456, 80, 63, 63), (470, 86, 66.5, 71), (490, 90, 70.5, 79), (512, 93, 74.5, 86), (536, 96.5, 79, 91.5), (560, 101, 82.5, 96), (584, 107.5, 86, 101), (608, 115, 89.5, 106), (632, 122, 92.5, 111), (656, 129, 95, 115), (676, 131.5, 97, 117.5)]
    FO = [(0, .10), (6, .28), (14, .80), (24, .95), (34, .90), (41.5, 1.0), (43.6, .30), (46, .0), (53, .25), (64, .75), (74, .72), (84, .40), (90, .25)]; Y0, Y1 = 408.0, 676.0; n = 112
    tha = np.concatenate([(k := np.unique(np.concatenate([np.linspace(0, 40, 13), [41.5, 43.6, 46, 49], np.linspace(53, 90, 10)]))), 180 - k[::-1][1:]]); tha = np.radians(np.concatenate([tha, 360 - tha[::-1][1:-1]])); fold = lambda t: np.interp(np.abs(((np.degrees(t) + 90) % 180) - 90), [v[0] for v in FO], [v[1] for v in FO])
    def ring(y, off=0.0, dy=0.0):
        w, f, b = pch([s[:4] for s in SR], y)[0]; k = (y - Y0) / (Y1 - Y0); am = fold(tha) * (.8 + 8.2 * k ** 1.25) + off; cs, sn = sup(tha, 2.05); return np.stack([cx + (w + am - 3 * k) * sn, (np.where(cs >= 0, f, b) + am - 3 * k) * cs, y + dy + k ** 2 * (13 * np.abs(np.cos(tha)) ** 1.4 - 5 + 2.5 * fold(tha))], 1)
    ys = np.concatenate([[408, 411], np.linspace(416, 676, 27)]); rr = [ring(408, -3)] + [ring(y) for y in ys] + [ring(676, -1.4, 1.2)] + [ring(y, -3.4) for y in np.linspace(675, 440, 10)]; no = len(ys) + 2; box = {}

    def lin(ctx, cur): return np.where((ctx.uv[:, 0] > box['u'])[:, None], rgb('#6d8cb4'), cur).astype(F32)

    def deg(ctx): x, d, y = R.art(ctx.pos); w, f, b = pch([s[:4] for s in SR], np.clip(y, Y0, Y1)).T; return np.degrees(np.arctan2(np.abs(x - cx) / w, d / np.where(d >= 0, f, b))), y

    def folds(ctx, cur):                                                           # 褶子里的暗面：越往下越宽；褶边一道深线
        t, y = deg(ctx); t = np.minimum(t, 180 - t); k = np.clip((y - 535) / 145, 0, 1.1); m = np.maximum(smoothstep(1.0, -.2, t - 11.5 * k) * (k > 0), smoothstep(-.4, .4, t - 43.2) * smoothstep(.8, -.6, t - 43.2 - 15 * k) * (k > 0)); m = np.maximum(m, smoothstep(.8, -.6, np.abs(t - 88) - 9 * np.clip((y - 500) / 180, 0, 1)) * (y > 500)); m = np.maximum(m, smoothstep(474, 452, y) * .9); ln = G_(t - 43.2, .42) * smoothstep(538, 590, y) * .95
        o = cur * (1 - m[:, None] * (1 - A0([.835, .835, .895]))); return (o * (1 - ln[:, None]) + rgb(BK_) * ln[:, None]).astype(F32)
    SM = bl(); F.add((p := R.loft('skirt', rr, SM, line=.55)), 'coat'); kk = len(tha) + 1; u = np.asarray(p.uv)[:, 0]; box['u'] = float(u[(no - 1) * kk] + u[no * kk]) / 2; v, n_ = np.asarray(p.v), np.asarray(p.n); i = np.arange(12 * kk, 13 * kk); ce = v[i].mean(0)
    if np.sum((v[i] - ce)[:, :2] * n_[i][:, :2]) < 0: p.f = np.asarray(p.f)[:, ::-1]; p.n = -n_
    F._bvh = {}; PT_ = Print(g, ('skirt',)).flat(FL, PE, LV).flat(FL, PE, LV, back=True).side(SIDE); gth = []
    for v_ in 'FB':
        for P, A_ in (([(529, 412), (532, 450), (539, 505), (541, 538)], [(529, 412), (535, 412), (541, 450), (544, 500), (541, 536), (534, 470)]), ([(556, 430), (566, 456), (574, 500), (576, 520)], [(556, 430), (566, 432), (578, 470), (578, 516), (570, 480)]), ([(576, 444), (585, 470), (590, 492)], None), ([(518, 412), (519, 430)], None), ([(543, 412), (549, 432)], None)):
            if A_: gth.append(ar(v_, A_, BD, .55, both=True, soft=1.2))
            gth.append(L_(v_, P, 1.5, '#4d72a6', both=True, taper=.7))
    SM.layers += gth + [PT_.layer(), folds, R.band('y', 0, 411.5, BK_, soft=.4, alpha=.85), lin]
    # ---------- 开衫：门襟、罗纹下摆、领口、扣子、扣眼 ----------
    TA = Tails(g, T, OP, [(230, 0), (700, 0)], lambda d, y: tilt(d, np.full(np.shape(d), float(y)))); TA.mode = 'torso'; rib = lambda k, v, w=.10, al=.9: (lambda ctx, cur: (lambda m: cur * (1 - m) + rgb('#ab8f68') * m)((smoothstep(w, w * .45, np.abs((ctx.uv[:, v] * k) % 1 - .5)) * al)[:, None]).astype(F32))
    RM = c.flat(CR, rib(64, 1), R.band('u', .08, .16, CK, soft=.8, alpha=.0), lambda ctx, cur: cur * (1 - .10 * smoothstep(.55, .95, ctx.uv[:, 0]))[:, None], shade=.24)
    F.hem('ribhem', RM, [(424.5, -1.5), (424.8, 1.2), (427, 2.6), (432, 3.0), (440, 2.9), (446, 2.2), (448, .8), (448, -1.5), (445, -4.5)], 38.5, n=70, mode='torso')
    yp = np.linspace(283, 447.6, 26); BA = lambda e0, e1: ([TA.along(y, e0) for y in yp], [TA.along(y, e1) for y in yp])
    PLK = c.flat(CR, lambda ctx, cur: cur * (1 - .30 * (smoothstep(.80, .86, ctx.uv[:, 1]))[:, None]), shade=.22); lift = lambda L, o: [(p_ + n_ * o * smoothstep(420, 427, p_[2]), n_) for p_, n_ in L]; A_, B_ = BA(.1, 11.5); TA.trim('placket', PLK, lift(A_, 2.9), lift(B_, 2.9), t=1.5)
    sn_ = ('cardigan',); F._bvh = {}; s_ = lambda x, y, u_=1.4: g.seat('n', X(x), y, sn_, u_)[0]; ab = lambda x, d: g.above(sn_, X(x), d, 1.6)[0]
    inn = [(X(531), 43.5, 279), (X(537), 41, 275.5), (X(544), 35, 269), (X(550), 24, 258), (X(553), 6, 246), (X(552), -15, 240), (X(543.5), -33, 238.5), (X(528.5), -43.5, 238), (X(511.5), -47, 238.5)]
    out = [s_(543, 288.5), s_(550, 283.5), s_(557, 275.5), ab(564, 24), ab(567, 4), ab(565.5, -19), ab(555, -42.5), ab(533.5, -54), ab(511.6, -56.5)]; out = [tuple(v) for v in out]; print('BAND', [tuple(round(float(k), 1) for k in v) for v in out])
    NB = c.flat(CR, rib(46, 0, .10, .9), shade=.24); F.roll('neckband', list(zip(inn, out)), NB, 'chest', t=2.6, n=49, fuzz=0)
    for i, (x, y) in enumerate(BT): F._bvh = {}; g.button(f'btn{i}', X(x), y, ('placket', 'neckband'), r=4.3, t=2.0, col='#d3b996', dark='#8d7050')
    F._bvh = {}
    for i, (x, y, sl) in enumerate(HO): P = [g.seat('s', X(x + sl * k), y + k * (1 if sl < .5 else .55), ('placket_r', 'placket', 'neckband'), .45) for k in (-3.2, 0, 3.2)]; F.strip(f'hole{i}', [p_ for p_, _ in P], 1.2, .7, c.flat('#94775a'), 'torso', out=tuple(P[1][1]), n=5, both=False, line=.12)
    # ---------- 袖子 ----------
    ST = [((576, 248), (582, 297), -16, 20), ((593, 255), (585, 315), -17, 28), ((605, 264), (587, 331), -17.5, 33), ((611.5, 275), (589, 346), -18, 34.5), ((617.5, 292), (590, 359), -18, 34), ((622.5, 312), (591, 373), -18.5, 33), ((627.5, 334), (592.5, 387), -19, 31.5), ((633, 356), (594.5, 401), -19, 31), ((641, 379), (597, 414), -18.5, 31), ((648.5, 401), (600, 428), -17.5, 31.5), ((656, 424), (604.5, 444), -15.5, 31.5), ((664, 446), (609.5, 461), -12, 31.5), ((671, 465), (615, 477), -8, 31), ((675.5, 481), (620, 490.5), -4, 30), ((676, 491.5), (625.5, 501), -.5, 28), ((673, 497.5), (631.5, 507.5), 1.5, 24.5), ((669, 498), (636, 507), 2, 20)]
    # 袖子的褶子自己画：从图上取的话，正面、侧面两张图在转角叠成脏脏的一团
    S_ = lambda P: [(R.side + a, b) for a, b in P]; oth = lambda ctx: ctx.nrm[:, 0] * np.where(R.art(ctx.pos)[0] >= cx, 1, -1) > 0; LC, SC, SD = '#a17d58', '#ecdabc', '#e3ccab'

    def inner(ctx, cur): n_ = ctx.nrm[:, 0] * np.where(R.art(ctx.pos)[0] >= cx, 1, -1); return cur * (1 - .085 * smoothstep(-.30, -.42, n_))[:, None]
    arF = lambda v, P, col, w=True: R.area(v, P, col, both=v != 'S', alpha=.95, soft=.9, when=oth if v == 'S' else None); lnF = lambda v, P, w=1.25: R.line(v, P, LC, w, both=v != 'S', taper=.85, when=oth if v == 'S' else None)
    SL = c.flat(CR, inner, arF('F', [(607, 427), (620, 418.5), (634, 416), (623, 426), (608, 443)], SC), arF('F', [(630, 398), (627, 405), (614, 416.5), (616, 408), (622, 402)], SD), lnF('F', [(631, 397.5), (625, 406), (613, 417)]), arF('F', [(604, 276), (603, 296), (596, 318), (597, 298)], SC), lnF('F', [(605, 274), (601, 296), (594.5, 320)], 1.1),
                arF('F', [(657, 489), (649, 484), (638, 487), (647, 488.5)], SD), lnF('F', [(659, 490), (650, 484.5), (636, 488)], 1.1), arF('S', S_([(-17, 396), (-8, 400), (7, 417), (-6, 412), (-13, 405)]), SD), lnF('S', S_([(-19, 394.5), (-7, 404), (9, 419)])), arF('S', S_([(-14, 486), (0, 480.5), (14, 484), (1, 487)]), SD), lnF('S', S_([(-16, 487), (0, 481.5), (16, 486)]), 1.1),
                arF('S', S_([(-30, 330), (-26, 372), (-24, 410), (-31, 396), (-36, 350)]), SC), arF('B', [(X(637), 402), (X(624), 425), (X(605), 413), (X(598), 394), (X(610), 407), (X(624), 413)], SC), lnF('B', [(X(604), 284), (X(598), 304), (X(591), 326)], 1.1), shade=.16)
    F.tube('sleeve', g.S(ST), SL, 'sleeve', n=36, rows=44, cap0=True)
    F.tube('cuff', g.S([((669, 490), (634, 501), .5, 20), ((673.4, 495.5), (630.6, 507), 2, 24.5), ((676, 501), (631.6, 512.5), 4, 26), ((679, 511), (636, 522), 7.5, 26), ((682, 519.5), (639.6, 530.5), 10, 25.4), ((682, 522.5), (641.4, 533.2), 10.6, 24.4), ((678.5, 522), (644.6, 531), 10.8, 21), ((672, 516), (648, 523), 10.8, 16)]), c.flat(CR, rib(34, 1, .11, .9), shade=.24), 'arm', n=40, rows=20)
    T_.hand((X(662), 12, 526), (X(676), 18, 604), s=.98, thin=.94, sk=SKIN, dark='#e0a184')
    # ---------- 腿、短袜、扣带小皮鞋 ----------
    LR = [(600, 552, 34, -2, 34, 38), (640, 555, 31, -5, 32, 34), (676, 557, 29, -8, 30, 31), (692, 557.5, 28, -9.5, 29, 29.5), (704, 557.6, 27.2, -10.5, 29, 29), (716, 558, 26.2, -12, 29, 29), (728, 559.5, 25.2, -14, 28.4, 28), (740, 561, 25.2, -16, 27.6, 27.6), (752, 562.4, 26, -18, 27.4, 28), (766, 563.2, 26.8, -20, 27.8, 28.4), (780, 563.6, 26.8, -21, 27.6, 28.4), (794, 563.6, 25.8, -21.6, 26.4, 27.2), (808, 563.2, 24, -22, 24.4, 25.2), (822, 562.8, 22, -22, 22, 23), (836, 562.2, 20, -22, 19.6, 20.6), (850, 561.8, 18.3, -22, 17.6, 18.4), (866, 561.4, 17, -22, 16.4, 17), (884, 561, 15, -22, 15, 15.5)]; an = np.linspace(0, 2 * np.pi, 33)[:-1]; cs, sn = sup(an, 2.08); y_ = np.linspace(600, 884, 30)
    kn = [R.band('y', 0, 706, '#e8a58c', soft=.8, alpha=.85, wave=lambda x, d, y: 2 * ((np.abs(x - cx) - 46) / 26) ** 2), R.area('F', [(X(553), 724), (X(562), 730), (X(572), 724), (X(570), 738), (X(562), 744), (X(555), 738)], '#f3b89c', both=True, alpha=.45, soft=3), L_('F', [(551, 716), (553.5, 728), (556.5, 735)], 1.3, '#b87858', both=True), L_('F', [(573, 716), (571, 728), (568, 735)], 1.3, '#b87858', both=True), L_('B', [(551, 712), (553, 728)], 1.2, '#b87858', both=True), L_('B', [(573, 712), (571, 728)], 1.2, '#b87858', both=True)]
    F.add(R.loft('leg', [np.stack([X(a_) + w * sn, d + np.where(cs >= 0, f, b) * cs, np.full(32, float(y))], 1) for y, (a_, w, d, f, b) in zip(y_, pch(LR, y_))], Skin(rgb(SKIN), *kn, shade=.24), line=.5), 'pants', both=True)
    sh = lambda ctx, cur: (lambda nx: cur * (1 - .16 * smoothstep(.30, .55, nx)[:, None]))(-ctx.nrm[:, 0] * np.where(R.art(ctx.pos)[0] >= cx, 1, -1)).astype(F32); wr = [L_('F', [(551, 900), (560, 898.4), (570, 899.5)], 1.2, '#b9aca6', both=True), L_('F', [(553, 908), (561, 905), (571, 906.5)], 1.2, '#b9aca6', both=True)]
    SK_ = [(856.5, 562, 16.5, -22, 16.5, 17, 0), (857, 562, 20, -22, 20, 20.5, 0), (859.5, 562, 20.6, -22, 20.6, 21.2, 0), (866, 561.8, 19.6, -22, 19.8, 20.2, 0), (878, 561.2, 18.4, -22, 18.8, 19.0, 0), (890, 560.6, 18.2, -22, 18.6, 19, 0), (899, 560.4, 19.2, -21.6, 19.6, 20.6, 0), (908, 560.4, 18.8, -21.4, 20.2, 21.4, 0), (918, 560.4, 18.6, -21, 22, 22.4, 0), (930, 560.4, 18, -21, 22, 22, 0)]
    F.add(R.loft('sock', [np.stack([X(a_) + w * sn, d + np.where(cs >= 0, f, b) * cs, y - 5.5 * cs * smoothstep(885, 860, float(y))], 1) for y, a_, w, d, f, b, _ in SK_], Skin(rgb(SX), sh, *wr, shade=.22), line=.5), 'pants', both=True)
    maryjane(g, (X(561), -22), 13, -51, 80)
    for p in c.P.parts:
        if p.name.startswith(('sock', 'chest', 'bodice', 'placket')): p.clean = True
    return g.done()


def maryjane(g, org, turn, u0, u1, yb=980.0):
    """扣带小皮鞋：鞋帮从鞋底一圈收到鞋口（露出袜子），一条横带、方扣，后跟矮"""
    F, R, T_, cx, c = g.F, g.R, g.T, g.cx, g.c; L = (u1 - u0) / 147.0; U = lambda t: u0 + t * L; a = math.radians(turn); fv, lv = A0([math.sin(a), math.cos(a), 0]), A0([math.cos(a), -math.sin(a), 0]); O = A0([org[0], org[1], 0.0]); pt = lambda t, v, y: O + np.outer(U(np.asarray(t, float)) - org[1], fv) + np.outer(np.asarray(v, float), lv) + np.outer(np.broadcast_to(np.asarray(y, float), np.shape(t)), [0, 0, 1.0]); F.bt = (O, fv, lv, org[1]); ys = yb - 12.6
    PL = [(0, 0, 0), (1.6, 8.6, 0), (6, 15.4, 0), (14, 20.2, 0), (28, 22.2, 0), (46, 22.2, .5), (64, 23.4, 1), (80, 26.2, 1.8), (98, 28.6, 2.6), (114, 27.8, 2.8), (127, 24, 2.2), (137, 17.4, 1.4), (143.5, 9, .6), (147, 0, 0)]; u = (1 - np.cos(np.linspace(0, np.pi, 300))) * 73.5; W, m = np.maximum(pch(PL, u, 1), 0), pch(PL, u, 2); n = 56
    S = resample(np.stack([np.concatenate([u, u[-2:0:-1]]), np.concatenate([m + W, (m - W)[-2:0:-1]])], 1), n, closed=True); ph = np.arctan2(S[:, 1] - 1, S[:, 0] - 62); th = np.linspace(0, 2 * np.pi, 720, endpoint=False); uo = 50 + 47.5 * np.cos(th); OU = np.stack([uo, (np.interp(uo, [2, 20, 45, 70, 90, 98], [15.5, 17.4, 19, 20.8, 20.6, 19.4]) * np.sign(np.sin(th)) * np.abs(np.sin(th)) ** .68) + 1.2 * smoothstep(50, 95, uo)], 1)
    # 鞋底上一点 → 鞋口上对着的一点
    an = np.arctan2(OU[:, 1] - 1, OU[:, 0] - 62); Q = np.stack([np.interp(ph, *(lambda o: (np.concatenate([an[o] - 2 * np.pi, an[o], an[o] + 2 * np.pi]), np.tile(OU[o, k], 3)))(np.argsort(an))) for k in (0, 1)], 1); yo = np.interp(Q[:, 0], [2.5, 8, 20, 34, 50, 64, 80, 92, 98], [921, 922.5, 928, 934, 938.5, 941.5, 944.5, 947.5, 948.5]); rr = []
    for t in np.linspace(0, 1, 11):
        h, v = 1 - np.cos(t * np.pi / 2) ** 1.0, np.sin(t * np.pi / 2) ** .92; far = np.linalg.norm(S - Q, axis=1); bul = 1.0 * np.sin(t * np.pi); D = S + (Q - S) * h[..., None]; o_ = (S - [62, 0]); o_ /= np.linalg.norm(o_, axis=1, keepdims=True); D = D + o_ * bul; rr.append(pt(D[:, 0], D[:, 1], ys + 2 + (yo - ys - 2) * v))
    ci = A0([50, 0]); inr = lambda k, dy: pt(Q[:, 0] + (ci[0] - Q[:, 0]) * k, Q[:, 1] * (1 - k), yo + dy); rr += [inr(.035, -.6), inr(.09, 1.0), inr(.14, 5)]

    def loc(ctx): x, d, y = R.art(ctx.pos); X_ = np.where(x >= cx, x, 2 * cx - x); return ((X_ - O[0]) * fv[0] + (d - O[1]) * fv[1] + org[1] - u0) / L, (X_ - O[0]) * lv[0] + (d - O[1]) * lv[1], y
    CO, DK, HI, LN = rgb(SH), rgb(SHD), rgb(SHL), rgb('#5a3520')

    def paint(ctx, cur):
        t, v, y = loc(ctx); k = np.clip(smoothstep(22, 13, t) * .55 + smoothstep(ys - 7, ys + 1, y) * .45 + smoothstep(4, -8, v) * smoothstep(14, 20, np.abs(v)) * .25, 0, .8)[:, None]; o = CO * (1 - k) + DK * k; hl = G_(pline([(120, 13), (128, 8)], t, v), 2.0) * .75 + G_(pline([(131, -3), (134, -9)], t, v), 1.8) * .65; o = o * (1 - hl[:, None]) + HI * 1.06 * hl[:, None]; ln = G_(v - .5, .6) * (t < 9) * .6; ln = np.maximum(ln, smoothstep(ys - 1.6, ys + .4, y) * .5)
        o = np.where((ctx.uv[:, 0] > .905)[:, None], DK * .9, o); return (o * (1 - ln[:, None]) + LN * ln[:, None]).astype(F32)
    F.add(R.loft('shoe', rr, Skin(CO, paint, shade=.24), line=.5), 'foot', both=True)
    # 鞋底：后跟一块、中间收上去
    sl = [(0, ys - 4.5, yb - 2.5), (36, ys - 2.5, yb - 1.5), (44, ys - 2, yb - 1.5), (46.5, ys - 1.6, yb - 7.5), (60, ys - .4, yb - 6.5), (74, ys + .8, yb - 2.5), (100, ys + 1.8, yb), (126, ys + 1.0, yb - 1), (147, ys - 1.5, yb - 4)]; X_ = A0(sl, float); C = resample(np.stack([np.concatenate([u, u[-2:0:-1]]), np.concatenate([m + W + 1.3, (m - W - 1.3)[-2:0:-1]])], 1), 60, closed=True); y0, y1 = np.interp(C[:, 0], X_[:, 0], X_[:, 1]), np.interp(C[:, 0], X_[:, 0], X_[:, 2]); s_ = lambda k, y: pt(73 + (C[:, 0] - 73) * k, C[:, 1] * k, y)
    sp = lambda ctx, cur: (lambda t, v, y: cur * (1 - .30 * smoothstep(40, 34, t) * smoothstep(10, 2, t * 0 + v) * 0 - .22 * smoothstep(yb - 4, yb - 1, y) - .18 * (v < 0))[:, None])(*loc(ctx)).astype(F32); F.add(R.loft('shoe_sole', [s_(.93, y0 - .6), s_(1.0, y0), s_(1.012, y0 + 2), s_(1.005, y1 - 2), s_(.975, y1)], Skin(rgb(SO), sp, shade=.22), cap1=True, dense=.8, line=.5), 'foot', both=True)
    # 鞋口里露出来的袜子（脚背）
    ft = [(900, 22, 44, 11), (906, 14, 53, 15.5), (911, 12, 59.5, 17), (917, 11, 66.5, 17.2), (924, 10, 74.5, 18.6), (931, 9, 82.5, 19.8), (938, 8, 90.5, 20.2), (944, 8, 96.5, 19.6), (950, 8, 101, 18.5), (957, 8, 103, 16)]; e = np.linspace(0, 2 * np.pi, 40, endpoint=False); cs, sn = sup(e, 2.3)
    F.add(R.loft('sockfoot', [pt((b + f) / 2 + (f - b) / 2 * cs, w * sn * (1 - .10 * np.clip(cs, 0, 1)) + 1.0 * smoothstep(40, 90, (b + f) / 2 + (f - b) / 2 * cs), y) for y, b, f, w in ft], Skin(rgb(SX), lambda ctx, cur: cur * (1 - .14 * smoothstep(2, -10, loc(ctx)[1]))[:, None], shade=.22), cap0=True, line=0), 'foot', both=True)
    # 横带、方扣
    F._bvh = {}; up = A0([0, 0, -1.0]); ov = [(66.5, -23.0, 947), (68.5, -21.6, 939.5), (70.5, -19.4, 932.5), (72, -13, 925.6), (72.6, 0, 921.8), (71.6, 13.4, 925.4), (68.5, 20.2, 931.5), (63, 22.6, 938), (57, 24.4, 945), (51.5, 25.0, 951.5)]; P = [pt([t], [v], y)[0] for t, v, y in ov]; oo = [tuple(lv * s * w_ + up * z + fv * .85 * z) for s, w_, z in ((-1, 1, .1), (-1, 1, .25), (-1, .85, .6), (-1, .45, 1), (1, 0, 1), (1, .45, 1), (1, .85, .6), (1, 1, .3), (1, 1, .15), (1, 1, .05))]
    T_.strap('strap', [tuple(p) for p in P], 12.4, 2.0, '#d9a06d', 'foot', out=oo, n=26, both=True, tip=3); k = pt([59.6], [25.4], 942.2)[0]; ax = P[8] - P[7]; ax /= np.linalg.norm(ax); nz = lv * 1.0 + up * .25; fx = np.cross(ax, nz); T_.frame('buckle', tuple(k), tuple(fx), tuple(ax), 6.6, 5.2, 1.5, '#c08a50', 'foot', both=True)
