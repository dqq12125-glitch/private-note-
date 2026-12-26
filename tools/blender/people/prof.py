# 博士：头顶盘发髻（紫色发圈）、圆眼镜、奶白色长外套（西装领、贝壳胸针、带盖大口袋、袖口扣袢）、紫色高领罗纹毛衣、深灰窄腿裤、棕色系带短靴。照原画三面图 + 高清重画图搭，「最细」那一档
#   给别人抄的：ankleboot()（系带短靴，筒到脚踝上面）、axst()（按手臂中线和宽窄算袖子的站）、bun()（发髻 + 发圈）
import math
import os
import numpy as np
from kit.cast import *
from kit.fine import pch, sup
from kit.base import F32, Skin, rgb, smoothstep, catmull
from kit.locks import Hair, Bit
from people.fit_champ import Tails, limp, pline, G_
from people.scientist import G, glasses, vshirt, revers, armseam, clean, over
from people.mom import ribs, lock, side_pt
from kit.facehd import crops

WH, WD, LN, PU, PUD, PUL, TRO, DTRO, SKIN = '#f5f1e6', '#c9beb3', '#ddd5c7', '#a47ea7', '#7f5b86', '#6a4872', '#4f5258', '#36383e', '#ffd9bd'
BTN, BTD = '#a8885c', '#6e5536'


def axst(P, W, H, D, sl=None):
    """手臂中线 P [(x, y)…] → 袖子的站：W 正面看半宽，H 前后半宽，D 前后中心；sl 截面斜多少（0 = 垂直中线）"""
    P = A0(P, float); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); n = np.stack([t[:, 1], -t[:, 0]], 1); out = []
    for i, (p, q) in enumerate(zip(P, n)): w = W[i]; out.append((tuple(p + q * w), tuple(p - q * w), D[i], H[i]))
    return out


def ankleboot(g, org, turn, u0, u1, top=877.0, yb=980.0, col='#93664a', dark='#6b4532', ink='#2e1a12', hi='#c49470', sole='#4e372c', lace='#c79b6e', name='boot'):
    """系带短靴：org 脚踝 (x, d)，turn 脚尖朝外几度，u0 / u1 侧面图上脚跟、脚尖的 d；top 靴筒口的 y"""
    F, R, cx = g.F, g.R, g.cx; L = u1 - u0; U = lambda t: u0 + t * L; CO, DK, LN_, HI = rgb(col), rgb(dark), rgb(ink), rgb(hi); ys = yb - 13
    plan = [(U(a), b, m) for a, b, m in ((0, 0, 0), (.012, 8.5, 0), (.045, 15, 0), (.10, 20, 0), (.20, 22.5, 0), (.32, 22.4, .5), (.45, 23.5, 1), (.57, 26.5, 2), (.69, 29.5, 3.3), (.79, 29.6, 3.5), (.87, 26.5, 2.8), (.93, 20, 1.8), (.975, 11, .8), (1, 0, 0))]
    prof = [(U(.50), top), (U(.52), 892), (U(.55), 906), (U(.59), 917), (U(.64), 926), (U(.70), 933), (U(.78), 939.5), (U(.86), 944.5), (U(.92), 949.5), (U(.96), 955), (U(.985), 960.5), (U(1.0), ys)]
    back = [(top, U(.045)), (900, U(.025)), (925, U(.018)), (945, U(.012)), (ys, U(.010))]

    def loc(ctx): x, d, y = R.art(ctx.pos); O, fv, lv, o0 = F.bt; X_ = np.where(x >= cx, x, 2 * cx - x); return ((X_ - O[0]) * fv[0] + (d - O[1]) * fv[1] + o0 - u0) / L, (X_ - O[0]) * lv[0] + (d - O[1]) * lv[1], y

    def paint(ctx, cur):
        t, v, y = loc(ctx); av = np.abs(v); k = np.clip(smoothstep(.30, .08, t) * .35 + smoothstep(ys - 10, ys + 2, y) * .45, 0, .8)[:, None]; o = CO * (1 - k) + DK * k
        tg = (smoothstep(8.5, 7.0, av) * (t > .46) * (y < 938))[:, None]; o = o * (1 - tg) + (DK * 1.1) * tg; ln = G_(av - 8.6, .7) * (t > .46) * (y < 939) * .9                       # 鞋舌两边那道
        ln = np.maximum(ln, G_(t - (.80 - .05 * np.clip(av / 25, 0, 1.2) ** 2), .006) * .75)                                                                                                  # 鞋头那道缝
        ln = np.maximum(ln, G_(y - (top + 1.5), .8) * .7) + 0 * ln; ln = np.maximum(ln, smoothstep(ys - 2.6, ys - .6, y) * .5)                                                           # 靴口、鞋底上沿
        ln = np.maximum(ln, G_(pline([(.16, 905), (.24, 930), (.30, 950), (.32, ys + 2)], t * 100, y), .7) * (av > 5) * .55)                                                              # 后跟那块
        hl = G_(t - .88, .05) * G_(v - 7, 7) * .45 + G_(t - .62, .03) * G_(y - 930, 6) * (av > 12) * .2; o = o * (1 - np.clip(hl, 0, .7)[:, None]) + HI * np.clip(hl, 0, .7)[:, None]
        return (o * (1 - np.clip(ln, 0, 1)[:, None]) + LN_ * np.clip(ln, 0, 1)[:, None]).astype(F32)
    yy = [ys + 5, ys, ys - 3, ys - 6, ys - 9, ys - 12, ys - 15, ys - 18, ys - 21, ys - 24, ys - 28, ys - 32, ys - 37, ys - 43, ys - 50, ys - 58, 902, 894, 886, top + 2, top]

    def sp(ctx, cur): t, v, y = loc(ctx); q = (G_(y - (ys + 3.4 + 3 * smoothstep(.33, .14, t)), .7) * .6)[:, None]; e = (smoothstep(yb - 3, yb - 1, y) * .25)[:, None]; return (cur * (1 - e) * (1 - q) + LN_ * q).astype(F32)
    F.boot(Skin(CO, paint, shade=.24), Skin(rgb(sole), sp, shade=.2), (org[0], org[1], org[1]), turn, back, prof, plan, [(U(0), 961, 979.5), (U(.26), 962.5, 980), (U(.31), 963.5, 980), (U(.32), 964, 972.5), (U(.42), 966.5, 973.5), (U(.50), 968.5, 978.5), (U(.68), 970.5, 980.5), (U(.85), 969.5, 979.5), (U(1), 966, 975.5)], (24.0, 2.2), yy, name=name, line=.5)
    F._bvh = {}; LC = g.c.flat(lace, shade=.2); a = math.radians(turn); r = A0([math.cos(a), -math.sin(a)]); uc = cx + (org[0] - cx) * r[0] + org[1] * r[1]; nf = A0([math.sin(a), math.cos(a), -.45]); EY = np.linspace(884, 932, 6); hw = 9.5; pt = lambda du, y: F.drop((name,), np.ravel(du) + uc + .5, np.ravel(y), turn)[0]
    for i in range(6):
        t = np.linspace(-1, 1, 8); q = pt(hw * t, EY[i] + .8 * (1 - t * t)); F.strip(f'lace{i}', q + nf * 1.4, 2.5, 2.0, LC, 'foot', out=tuple(nf), n=9, line=.3, sec=6, dense=.7)
        for s_ in (1, -1): q = pt([s_ * 10.8], [EY[i]])[0]; g.T.blob(f'hook{i}{"ab"[s_ < 0]}', q + nf * 1.0, (1.5, 1.5, 1.5), g.c.flat('#b9a48c'), 'foot', both=True, n=8, line=.2)
    kn = pt([0], [EY[0] - 3])[0] + nf * 2.5                                                                                                                                         # 最上面打个结，两条小尾巴
    for s_ in (1, -1):
        lv = A0([r[0], r[1], 0]); L_ = [kn, kn + lv * 5 * s_ + A0([0, 0, -3.0]) + nf, kn + lv * 9 * s_ + A0([0, 0, 1.5]) + nf, kn + lv * 6 * s_ + A0([0, 0, 5.0]) + nf * 1.5, kn]; F.strip(f'bow{"ab"[s_ < 0]}', np.asarray(L_), 2.4, 1.9, LC, 'foot', out=tuple(nf), n=13, line=.3, sec=6, dense=.6)
        L_ = [kn, kn + lv * 3 * s_ + A0([0, 0, 7.0]) + nf * 1.5, kn + lv * 5 * s_ + A0([0, 0, 15.0]) + nf]; F.strip(f'bowt{"ab"[s_ < 0]}', np.asarray(L_), 2.2, 1.8, LC, 'foot', out=tuple(nf), n=9, line=.3, sec=6, dense=.6)


def build():
    c = Cast('prof', tex=int(os.environ.get('ECHO_TEX', 2048)), side=514); c.skin('#ffe1c8', '#e6ab90')
    c.body(chin=232, eye=168, hw=45, sh=(596, -12, 270), el=(634, -8, 405), wr=(678, -2, 546), tip=(712, 4, 603), hip=(558, 575), knee=(556, 752), ankle=(554, -12, 906), waist=445, crotch=575, nb=248, rarm=26, rleg=40, hd=8.1)          # hd：侧面原画的头画得高，自动量会量到嘴唇（鼻尖在 d 77）
    c.opt['contact'].update(cast=9.0, band=2.2, ink=1.7, cover=8.0)                           # 白衣服：落影收小
    g = G(c); F, T_, R, cx, X, q = g.F, g.T, g.R, g.cx, g.X, g.q; print('CX', cx, 'hd', c.hd, 'midS', c.art.mid_S)
    head(c, F, T_, X, q)
    # ---------- 外套的身子（前面敞开、后面开衩） ----------
    T = [(216, 28, 14, 40, 2.0), (222, 40, 20, 45, 2.0), (230, 52, 26, 50, 2.0), (238, 64, 31, 54, 2.0), (246, 74, 35, 57, 2.0), (254, 83, 40, 60, 2.0), (262, 89, 45, 62.5, 2.05), (272, 91.5, 51, 64, 2.1), (285, 91, 58, 65, 2.15), (300, 89, 66, 65.5, 2.2), (315, 87.5, 73.5, 65.5, 2.25), (330, 86.5, 79, 65, 2.3), (350, 86, 82, 63, 2.3), (375, 86.5, 82, 61, 2.3), (400, 87.5, 82, 59, 2.3), (420, 88.5, 82.5, 59, 2.3), (440, 91, 83, 62, 2.3), (460, 95, 83.5, 65.5, 2.25), (480, 100, 84, 70, 2.2), (500, 105, 85, 74.5, 2.2), (520, 109, 86, 78.5, 2.15), (545, 114, 87.5, 82.5, 2.15), (575, 119, 89, 86.5, 2.1), (605, 123.5, 90, 90, 2.1), (630, 126.5, 90.5, 92.5, 2.05), (652, 128.5, 91, 94, 2.0)]
    OP = [(216, 34), (240, 36.5), (260, 37), (300, 36), (350, 35), (400, 34.5), (450, 35), (490, 36), (520, 38), (560, 41.5), (600, 45.5), (640, 48.5), (665, 50)]; SL = [(216, 0), (572, 0), (600, 1.5), (660, 7)]
    tilt = lambda d, y: pch([(-95, -3), (-60, -3), (-20, -5), (15, -5), (50, 0), (91, 7)], d, 1) * smoothstep(470, 652, float(y))
    c.T = [tuple(r) for r in np.concatenate([np.linspace(216, 652, 130)[:, None], pch(T, np.linspace(216, 652, 130))], 1)]; c._fit = True; c.neck(r=20, to=300, chest=42, up=40)
    TA = Tails(g, T, OP, SL, tilt, th=3.4, n=44); K_ = '#857b72'

    def pale(x, d, y, n, o): k = (smoothstep(.15, -.35, -n[:, 1]) * .74)[:, None]; return o + (rgb(WH) - o) * k * (o.mean(-1, keepdims=True) > .62)          # 背后的影子按原画背面调淡
    J = F.pic(WH, WD, '#e9e2d4', parts=('jacket',), no=(PU, TRO, SKIN, BTN), tol=.16, edge=2.6, side=lambda x, d, y: d, post=pale,
              mask=g.both([(590, 258), (634, 258), (634, 420), (600, 420), (590, 330)]) + g.both([(594, 250), (645, 250), (645, 430), (602, 430)], 'B') + [('B', [(440, 205), (583, 205), (583, 238), (440, 238)])]
              + g.both([(572, 476), (636, 474), (640, 584), (586, 586)]) + [('F', q(P)) for P in ([(546, 298), (582, 298), (582, 334), (546, 334)], [(572, 332), (602, 332), (602, 350), (572, 350)])]
              + [('F', q([(x - 8, y - 8), (x + 8, y - 8), (x + 8, y + 8), (x - 8, y + 8)])) for x, y in ((555, 396), (557, 449), (561, 505), (565, 561), (470.8, 395), (468.7, 448), (464.6, 504), (460.5, 561))]
              + g.both([(546, 238), (592, 270), (595, 305), (556, 400), (546, 400)]) + [('S', [(458, 252), (540, 252), (548, 400), (562, 488), (562, 606), (468, 606), (460, 480)]), ('S', [(526, 478), (592, 478), (592, 580), (526, 580)])])
    J.layers.append(lambda ctx, cur: (lambda x, d, y: (cur * (1 - (k := (smoothstep(1.6, .9, np.abs(x - cx) - pch(OP, y, 1)) * (d > 0) * .85)[:, None])) + rgb('#5b5048') * k).astype(F32))(*R.art(ctx.pos)))          # 前襟那条边画成深线
    J.layers += [R.line('B', [(cx, 216), (cx, 300), (cx, 420)], K_, 1.1, taper=.15, smooth=False), R.line('B', [(cx, 470), (cx, 572)], K_, 1.1, taper=.15, smooth=False)]
    ys = np.unique(np.concatenate([np.linspace(217, 262, 10), np.linspace(262, 560, 24), np.linspace(560, 652, 11)])); TA.build('jacket', J, ys, LN)
    # ---------- 里面：高领毛衣 ----------
    SM = F.pic(PU, PUD, '#b896ba', parts=('sweater',), tol=.15, views='F', no=(WH, '#dcd2c4', TRO, SKIN), edge=2.0)
    vshirt(g, [(246, 6), (280, 9), (330, 11), (400, 12), (470, 12), (515, 12)], [(0, 248), (20, 248), (44, 248)], 515, SM, half=44.0, name='sweater')
    nd = 1.0; th = np.linspace(0, 2 * np.pi, 48, endpoint=False); cs, sn = sup(th, 2.0)
    ring = lambda y, rx, rf, rb: np.stack([cx + rx * sn, nd + np.where(cs >= 0, rf, rb) * cs, np.full(len(th), float(y))], 1)
    TN = [(219, 23, 22, 24), (221.5, 29, 28, 29.5), (226, 31.5, 30.5, 31.5), (236, 33, 32, 32.5), (246, 34, 33, 33), (254, 35.5, 34.5, 34), (260, 36, 35, 34.5), (265, 34.5, 33.5, 34), (271, 31, 30, 32)]
    tm = ribs(40, PU, lo=PUL, w=.11, v0=.0, v1=1.0, shade=.22); tm.layers.append(R.band('y', 257, 266, PUD, soft=2.5, alpha=.55))
    F.add(R.loft('turtle', [ring(*r) for r in TN], tm, line=.5), 'chest')
    # ---------- 西装领、驳头、贝壳胸针 ----------
    white = lambda *L: c.flat('#f8f5ec', *L, shade=.20)
    revers(g, [[(549, 34, 276), (549, 35.5, 271), (551, 37.5, 269), (561.5, 39, 285), (588.6, 30, 280)],
               [(548, 27, 262), (547.5, 28, 252), (549.5, 29.5, 248), (566, 26, 256), (600, 12, 267)],
               [(545, 8, 248), (544, 7.5, 236), (546, 6.5, 230), (563, 1, 241), (590, -8, 256)],
               [(537.5, -21, 238), (537, -23.5, 222), (539.5, -26, 216), (552, -33, 225), (564, -40, 236)],
               [(525, -33, 234), (526, -36, 218), (528.5, -40, 210), (536, -45, 219), (542, -47, 229)],
               [(511.5, -36, 232), (511.5, -39, 216), (511.5, -42, 208), (511.5, -46.5, 217), (511.5, -47.5, 228)]], '#f8f5ec', WD, ink='#5b5048')
    F._bvh = {}; F.patch('lapel', q([(549.5, 252), (553, 262), (558, 276), (561.5, 286), (575, 295), (588.5, 305.5), (584, 318), (576, 337), (566, 358), (556, 380), (549.5, 396), (548.5, 380), (548.5, 340), (549, 300), (549.2, 270)]), 2.6, ('jacket',), white(R.area('F', [(X(549), 260), (X(556), 270), (X(553), 320), (X(550), 380), (X(548), 380)], WD, both=True, alpha=.35, soft=2.5)), 'coat', rnd=.9, bev=.9, grid=5.5, line=.5, flat_=.3)
    SH_ = '#cba573'; shl = lambda P, w=.8: R.line('F', [(X(a), b) for a, b in P], '#8a6233', w, taper=.2)
    F._bvh = {}; F.patch('shell', q([(564, 331), (557.5, 327), (553, 321), (551.5, 314), (554, 307.5), (559, 304), (564.5, 303), (570, 304), (575, 307.5), (577.5, 314), (576, 321), (571, 327)]), 2.2, ('lapel', 'jacket'), c.flat(SH_, *[shl([(564, 330), (564 + 13 * math.sin(a_), 330 - 25 * math.cos(a_) * .95)]) for a_ in np.radians([-52, -34, -17, 0, 17, 34, 52])], R.area('F', q([(560, 331), (568, 331), (567, 335), (561, 335)]), '#a67f4c', soft=.5), shade=.18), 'coat', both=False, rnd=3, bev=1.4, grid=4, line=.45, puff=1.6)
    # ---------- 胸袋、带盖大口袋、扣子、扣眼 ----------
    gl = lambda P, w=1.0: R.line('F', [(X(a), b) for a, b in P], K_, w, taper=.1)
    F._bvh = {}; F.patch('welt', q([(577, 337.5), (597, 336.5), (597.5, 343.5), (577.5, 344.5)]), 1.3, ('jacket',), white(), 'coat', both=False, rnd=.8, bev=.6, grid=4, line=.42)
    F._bvh = {}; F.patch('pocket', [(X(a), b) for a, b in ((581, 506), (620, 500), (625, 530), (630, 562), (627, 571), (600, 577.5), (594, 574), (589, 545))], 2.0, ('jacket',), white(R.area('F', q([(619, 505), (627, 530), (628, 568), (622, 568), (620, 530)]), WD, both=True, alpha=.5, soft=2.0)), 'coat', both=True, rnd=3, bev=1.0, grid=7, line=.45, flat_=.4)
    F._bvh = {}; F.patch('flap', [(X(a), b) for a, b in ((577.5, 491.5), (613.5, 483.5), (621.5, 504), (618, 512.5), (610, 516.5), (584, 511.5))], 1.6, ('pocket', 'jacket'), white(), 'coat', both=True, rnd=1.6, bev=.9, grid=5, line=.45, flat_=.3)
    for i, s in enumerate((1, -1)): F._bvh = {}; g.button(f'fb{i}', cx + s * (608 - 511.5), 505, ('flap', 'flap_r'), r=4.6, t=2.4, col=BTN, dark=BTD, mode='coat')
    for i, (x, y) in enumerate(((555, 396.5), (557, 449), (561, 505), (565, 561))): F._bvh = {}; g.button(f'cb{i}', X(x), y, ('jacket',), r=5.0, t=2.6, col=BTN, dark=BTD, mode='coat')
    for i, (x, y) in enumerate(((470.8, 395), (468.7, 448), (464.6, 504), (460.5, 561))): F._bvh = {}; P = [g.seat('s', X(x + k), y - k * .04, ('jacket_r',), .5) for k in (-5, 0, 5)]; F.strip(f'hole{i}', [p for p, _ in P], 1.7, 1.0, c.flat('#8f857b'), 'coat', out=tuple(P[1][1]), n=5, both=False, line=.12)
    # ---------- 袖子、翻边袖口 + 扣袢、紫色毛衣袖口、手 ----------
    ST = [((584, 252), (586, 296), -14, 21), ((598, 258), (589, 308), -14, 29), ((609, 266), (592, 320), -14, 33), ((617, 277), (594, 332), -14, 35), ((622, 292), (596, 344), -13.5, 36), ((626, 308), (598, 356), -13, 36.5), ((629, 325), (599.5, 368), -12, 36.5), ((634, 342), (600.5, 380), -11, 36.5), ((639, 359), (601.5, 392), -10, 36), ((644, 375), (602, 404), -9, 36), ((650, 391), (602.5, 416), -8, 36),
          ((656, 406), (603.5, 428), -7, 36), ((662, 422), (607, 443), -6, 36), ((669, 439), (613, 459), -5, 36), ((676, 456), (620, 475), -4, 36), ((683, 472), (627, 491), -3.5, 36), ((689, 485), (633, 504), -3, 36), ((694, 497), (638, 516), -2.5, 35.5), ((697, 508), (643, 528), -2, 35), ((698, 514), (645, 534), -2, 34.5), ((694, 516), (650, 532), -2, 29)]
    SV = F.pic(WH, WD, '#e9e2d4', parts=('sleeve',), tol=.16, side=lambda x, d, y: d, post=pale, no=(PU, SKIN), edge=2.6, mask=g.both([(600, 250), (612, 250), (612, 330), (600, 330)])); F.tube('sleeve', g.S(ST), SV, 'sleeve', n=36, rows=42, cap0=True); SV.layers.append(armseam(g, col='#8a8076'))
    F._bvh = {}; CB = white(R.line('F', q([(642, 520), (670, 511), (694, 503)]), WD, 1.0, taper=.3)); F.tube('cuffband', g.S([((688, 482), (633.5, 501), -3, 37.6), ((690, 484.5), (634, 503.5), -3, 38.4), ((694, 497), (639, 516), -2.5, 38.2), ((697.5, 510), (644, 530), -2, 37.8), ((698.8, 516.5), (646.5, 536.5), -2, 37.4), ((696, 519), (650, 535), -2, 33)]), CB, 'sleeve', n=36, rows=12)
    F._bvh = {}; F.patch('strap', q([(657, 498.5), (687, 490), (690.5, 507), (661, 515.5)]), 1.4, ('cuffband',), white(), 'sleeve', both=True, rnd=1.2, bev=.7, grid=4, line=.42, ang=0.0)
    for i, s in enumerate((1, -1)): F._bvh = {}; g.button(f'sb{i}', cx + s * (671.5 - 511.5), 503, ('strap', 'strap_r'), r=4.0, t=2.2, col=BTN, dark=BTD, mode='sleeve')
    F.tube('pcuff', g.S([((690, 512), (648, 527), -2, 26), ((693, 521), (653, 535), -2, 25), ((693.5, 528), (656, 540), -2, 23), ((690, 533), (660, 543), -2, 19), ((684, 535), (666, 542), -2, 13)]), ribs(18, PU, lo=PUL, w=.12, v0=.0, v1=1.0, shade=.24), 'arm', n=32, rows=10)
    T_.hand((X(678), -2, 545), (X(712), 4, 603), s=.86, sk=SKIN, dark='#e0a184')
    # ---------- 窄腿裤、系带短靴 ----------
    PT = F.pic(TRO, DTRO, tol=.14, side=lambda x, d, y: d, parts=('pelvis', 'leg'), no=(WH, WD, '#e9e2d4', PU, '#93664a', '#6b4532'), edge=2.6, mask=[('S', [(440, 600), (610, 600), (610, 668), (440, 668)])])
    PT.layers.append(lambda ctx, cur: (lambda x, d, y: (cur * (1 - (smoothstep(700, 670, y) * .25)[:, None])).astype(F32))(*R.art(ctx.pos)))          # 外套底下暗一点
    PL = [(470, 80, 58, 58, 2.35), (490, 85, 60, 62, 2.35), (510, 89, 61, 65, 2.35), (530, 92, 61, 67, 2.35), (550, 93.5, 60, 67, 2.35), (566, 94, 58, 64, 2.35)]
    LR = [(y, X(x), w, d, f, b) for y, x, w, d, f, b in [(580, 557, 46, 3, 50, 54), (600, 557.5, 44, 3, 48, 51), (620, 558, 42, 3, 46.5, 48.5), (645, 558, 40.5, 3, 45, 46), (670, 558, 38.5, 3, 43.5, 43.5), (700, 556.5, 36, 2, 41, 41), (730, 555.5, 34.5, -1, 40, 40), (760, 556, 33, -7, 40, 40), (790, 556.5, 33, -11, 39.5, 39.5), (820, 555.5, 30.5, -12.5, 37.5, 37.5), (850, 554.5, 30, -13, 36, 36), (866, 554.5, 30.5, -13, 37.5, 37.5), (878, 554, 29.5, -13, 37.5, 37.5), (886, 554, 28, -12.5, 36, 36)]]
    F.pants(PT, PL, LR, 575, end=4.0)
    ankleboot(g, (X(554), -13), 17, -52, 83)
    limp(c.P.body); clean(c, 'jacket', 'sleeve', 'lapel', 'pocket', 'flap', 'welt', 'cuffband', 'strap', 'pelvis', 'leg', 'hole', 'collar')
    return g.done()


def bun(c, H, LT, DK):
    """头顶后面的发髻（一个斜着的椭球，贴图取三张高清图里发髻那一块）+ 底下一圈紫色发圈（一鼓一鼓的）"""
    R, cx = c.R, c.cx; n = A0([0, -.57, -.82]); e1 = A0([1.0, 0, 0]); e2 = np.cross(n, e1); o = A0([cx, -53.0, 71.0]); ra, rp = 34.0, 39.5          # 正面图上发髻高出头顶一大截：比侧面图量的再高 11、靠前 9
    BT = Bit(c, {'B': [(320, 300), (330, 230), (380, 160), (450, 115), (520, 100), (600, 110), (660, 160), (690, 230), (690, 300), (640, 330), (560, 365), (500, 380), (430, 365), (360, 330)],
                 'S': [(85, 300), (105, 230), (150, 170), (220, 140), (300, 145), (360, 180), (400, 235), (415, 300), (405, 380), (375, 440), (325, 465), (250, 465), (165, 440), (115, 390)],
                 'F': [(340, 320), (350, 250), (390, 185), (450, 130), (520, 105), (600, 115), (660, 160), (695, 225), (700, 290), (640, 280), (560, 262), (470, 262), (400, 285)]}, inset=6, y0=30, y1=140)
    at0 = BT.at; BT.at = lambda v, u, y: at0(v, u - 9 if v == 'S' else u, y + dict(F=-5, S=11, B=11)[v])          # 发髻挪了，贴图跟着挪
    sfix(c, None, BT); BM = BT.skin(LT, DK, hard=.14); a = np.linspace(0, 2 * np.pi, 36, endpoint=False); rr = []
    for f in np.linspace(-1.35, 1.45, 15):
        k = 1 + .05 * np.cos(5 * a + f * 2.2) * math.cos(f); rr.append(o + n * ra * math.sin(f) + (np.outer(np.cos(a), e1) + np.outer(np.sin(a), e2)) * (rp * math.cos(f) * k)[:, None])
    p = R.loft('bun', rr, BM, cap0=tuple(o - n * ra * .99), cap1=tuple(o + n * ra * 1.0), line=.45); p.ink = H.ink; c.add(p, 'head')
    # 发圈：套在发髻根上的一圈粗管子（和发髻同一根轴），一鼓一鼓的，褶子里深一点
    oc = o - n * ra * .62; RC = rp * math.sqrt(1 - .62 ** 2) + 2.0; NB = 13; t = np.linspace(0, 2 * np.pi, 104, endpoint=False); bump = np.cos(NB * t); u = np.linspace(0, 2 * np.pi, 12, endpoint=False); rr = []
    for i, tt in enumerate(t):
        rd = np.cos(tt) * e1 + np.sin(tt) * e2; r_ = 8.0 + 1.6 * bump[i]; cen = oc + rd * (RC + 1.2 * bump[i]); rr.append(cen + np.outer(np.cos(u) * r_, rd) + np.outer(np.sin(u) * r_ * 1.25, n))

    def gather(ctx, cur):
        q = R.art(ctx.pos); P = np.stack(q, 1) - oc; th = np.arctan2(P @ e2, P @ e1); h = P @ n
        k = (smoothstep(.15, .95, -np.cos(NB * th)) * .42 + smoothstep(2, -9, h) * .25)[:, None]; return (cur * (1 - k) + rgb('#6a4b78') * k).astype(F32)
    SC = c.flat('#ad8bb3', gather, shade=.22)
    q_ = R.loft('scrunchie', rr + [rr[0]], SC, line=.45); q_.ink = rgb('#3d2846'); c.add(q_, 'head')
    return BM


def chinpad(c, cy, ext=2176, rp=None):
    """正脸图（2048）把下巴切掉了一截：读图的时候在底下补上，照最后一行的脸宽往下收成尖下巴（cy 下巴尖在图里的 y）"""
    from kit import facehd as HD
    ld = HD._load

    def f(p):
        A = ld(p)
        if os.path.basename(p) != c.id + '.png' or A.shape[0] >= ext: return A
        S_ = lambda e: (e[..., 0] > .86) & (e[..., 1] > .66) & (e[..., 2] > .52) & (e[..., 0] - e[..., 2] > .08); A = A[:int(np.where(S_(A).sum(1) > 50)[0].max()) - 1]          # 底下几行白边先去掉
        H, W = A.shape[:2]; e = A[-3:].mean(0); sk = (e[:, 0] > .86) & (e[:, 1] > .66) & (e[:, 2] > .52) & (e[:, 0] - e[:, 2] > .08); xs = np.where(sk)[0]; x0, x1 = xs.min(), xs.max(); xc, h0 = (x0 + x1) / 2, (x1 - x0) / 2
        col = np.median(e[sk], 0); ink = A0([.36, .22, .17, 1.0], F32); yy = np.arange(H, ext)[:, None]; xx = np.arange(W)[None]; s = np.clip((yy - H + 1) / (cy - H + 1), 0, 1.2); hw = h0 * (np.clip(1 - s, 0, 1) ** .9 if rp is None else np.clip(1 - np.clip(s, 0, 1) ** rp, 0, 1) ** (1 / rp))          # p：圆下巴（2 = 半个椭圆）
        r = np.abs(xx - xc); P = np.ones((ext - H, W, 4), F32); P[(r < hw + 9) | ((np.abs(yy - cy) < 6) & (r < 22))] = ink; P[r < hw - 2] = col
        return np.concatenate([A, P], 0)
    HD._load = f
    return lambda: setattr(HD, '_load', ld)


def sframe(c):
    """侧面原画的头比正面画得高、小一点 → 侧面量的 (d, y) 换到脸的比例（和 mom.side_pt、耳朵同一套）。返回 (换过去, 换回来)"""
    fh = c.fh; C_ = crops(c.id)['S']; sx = c.art.mid_S[0]; k = (c.chin - c.eye) / (fh.sc - fh.se); g = .9 * fh.B.shape[1] / 900; z = C_[2] / 1000
    fwd = lambda d, y: side_pt(c, (d + sx - C_[0]) / z, (y - C_[1]) / z)
    back = lambda d, y: (C_[0] + z * ((d - c._dtip) / k + fh.prof[fh.stip]) / g - sx, C_[1] + z * ((y - c.eye) / k + fh.se) / g)
    return fwd, back


def sface(c, T):
    """(y, 半宽, 前, 后) 表：半宽是正面图量的、前后是侧面图量的 → 同一个 y 上前后换成脸的比例"""
    fwd, back = sframe(c); Y = [r[0] for r in T]; o = []
    for y, w, *_ in T:
        ys = back(0.0, y)[1]; f = float(np.interp(ys, Y, [r[2] for r in T])); b = float(np.interp(ys, Y, [r[3] for r in T])); o.append((y, w, fwd(f, ys)[0], -fwd(-b, ys)[0]))
    return o


def sfix(c, H, *T):
    """H.xy('S') 换到脸的比例；T 里的贴图（HairHD / Bit）取侧面图时反过来换回原画"""
    fwd, back = sframe(c); cx = c.cx
    if H is not None:
        xy = H.xy; H.xy = lambda v, u, w: side_pt(c, u, w) if v[0] == 'S' else xy(v, u, w)
    for t in T:
        def at(v, u, y, f_=t.at):
            if v != 'S': return f_(v, u, y)
            d, y2 = back(np.asarray(u, float) - cx, np.asarray(y, float)); return f_(v, cx + d, y2)
        t.at = at


def head(c, F, T_, X, q):
    """脸、头发照高清重画图；头发从中间分开往两边、往后梳，头顶后面盘个发髻；耳朵前面各垂一绺"""
    R, cx = c.R, c.cx; c.ear_pts = [((518 + (a - 518) * .88) * .9, (695 + (b - 695) * .88) * .9) for a, b in ((570, 700), (570, 664), (565, 640), (552, 622), (536, 612), (512, 607), (488, 615), (474, 634), (465, 658), (464, 688), (474, 718), (494, 748), (514, 768), (536, 782), (552, 783), (566, 770), (571, 740))]
    undo = chinpad(c, 2136); c.face_hd(eyes=((790, 1468), (1306, 1468)), chin=2136, dx=24.5, hair=(480, 100), s_eye=1368, s_chin=1985); undo(); c.egg(crown=64, hw=70, f=64, b=76, mid=130)
    LT, DK = '#ab8766', '#7c5c45'
    W = sface(c, [(59.5, 8, 10, 8), (60.5, 14, 16, 14), (62, 21, 22, 20), (65, 29, 30, 27), (69, 36, 42, 34), (74, 42, 55, 41), (80, 47, 66, 48), (88, 52, 71, 54), (96, 57, 76, 59), (104, 61, 80, 63), (112, 65, 82, 66), (120, 67.5, 84, 67.5), (130, 69.5, 84, 68), (140, 70.5, 81, 67.5), (150, 71, 74, 65.5), (160, 70.5, 68, 62), (170, 68, 62, 56), (180, 63, 56, 46), (190, 56, 50, 37), (200, 48, 44, 30)])
    cap = lambda y: float(np.interp(y, [69, 74, 80, 88, 96, 104, 112, 120, 130, 140, 150, 160], [44, 54, 62, 68.5, 72, 73.5, 73, 72.5, 72, 71, 69, 66]))
    wf = lambda y: float(np.interp(y, [120, 130, 140, 150, 160, 172], [67.5, 66, 64, 62, 61, 60]))
    W = [(y, w, min(f, cap(y)), b, 0.0, 2.0, min(w, wf(y)), 0.0) for y, w, f, b in W]          # 前面那半圈收窄（贴着太阳穴），耳朵后面那半圈照原画宽；额头前面那绺收回来，不起台阶          # 侧面原画前面那绺头发甩在额头前面十几：收回来，下沿往里卷（mass t）
    H = Hair(c, W, light=LT, dark=DK, ink='#3b2619'); at = lambda v, P: [(cx + a, b) for a, b in (H.xy(v, *p) for p in P)]; L = lambda s, P: [(k, v + s, *r) for k, v, *r in P]
    _hm = H.mat; H.mat = lambda lip=None, gain=1.0: (lambda k: (k.layers.append(lambda ctx, cur: (lambda g: (cur * (1 - g) + rgb(DK) * g).astype(F32))((((cur[:, 0] - cur[:, 2]) < .13) & (cur.mean(-1) > .5))[:, None] * 1.0)), k)[1])(_hm(lip, gain))      # 后颈底下的白领子换成深头发
    cut = {'F': [(300, -50), (300, 300), (350, 250), (400, 240), (470, 255), (560, 245), (650, 270), (720, 300), (720, -50)], 'B': [(280, -50), (280, 330), (330, 420), (420, 500), (500, 515), (590, 500), (680, 420), (720, 330), (720, -50)], 'S': [(0, -50), (0, 520), (180, 520), (330, 480), (430, 330), (470, 230), (470, -50)]}
    c.hair_hd((480, 100), fit=False, nape=198, sub={v: [at(v, P)] for v, P in cut.items()}, seeds={v: at(v, [p])[0] for v, p in (('F', (380, 380)), ('S', (640, 420)), ('B', (500, 680)))}); H.light = np.asarray(rgb(LT), F32)
    sfix(c, H, c.hh)                                                               # 以后侧面图的点都换到脸的比例
    bA = lambda x, y: ('v', 'A', 180 - math.degrees(math.asin(min(x / float(H.shape(np.asarray([y], float))[0][0]), .999))), y)
    S1 = [('v', 'S', 720, 587), ('v', 'S', 700, 601), ('v', 'S', 660, 618), ('v', 'S', 640, 646), ('v', 'S', 612, 642), ('v', 'S', 578, 606), ('v', 'S', 540, 598), ('v', 'S', 500, 603), ('v', 'S', 470, 625)] + [bA(x, y) for x, y in ((57, 168), (53, 178), (47, 186), (39, 192), (31, 196), (24, 199), (14, 198), (6, 200.5))]          # 侧面：鬓角、耳朵上沿；耳朵后面往下是背面图上的 V，收到后颈
    E = [('v', 'F', 548, 436), ('v', 'F', 585, 444), ('v', 'F', 628, 461), ('v', 'F', 646, 487), ('v', 'F', 662, 521), ('v', 'F', 682, 556), ('v', 'F', 695, 580)] + L('+', S1) + [('t', 'A', 180, 202, 0)] + L('-', S1[::-1]) + [('v', 'F', 373, 578), ('v', 'F', 385, 556), ('v', 'F', 405, 521), ('v', 'F', 426, 487), ('v', 'F', 442, 461), ('v', 'F', 470, 444), ('v', 'F', 510, 437)]          # 额头上的发际线是个拱（正面图量的）
    c.head(extra=[R.area('F', H.shadow(E)[0], '#dc9a78', alpha=.40, soft=.7, nmin=-.5, smooth=False), H.sideburn([(740, 560), (720, 587), (700, 601), (660, 618), (640, 646), (612, 642), (578, 606), (540, 598), (500, 603), (470, 625), (462, 540)])]); c.ears(k=1.08, fwd=2); H.tuck(192, 204)
    H.under(sface(c, [(100, 56, 72, 60), (115, 60, 74, 63), (130, 62, 70, 64), (145, 62, 64, 62), (160, 60, 56, 58), (172, 57, 48, 53), (184, 52, 40, 45), (194, 46, 34, 36), (200, 42, 30, 32), (210, 38, 26, 28)]),
            [('S', *p) for p in ((720, 587), (700, 601), (660, 618), (640, 646), (612, 642), (578, 606), (540, 598), (500, 603), (470, 625), (462, 700))] + [('B', *p) for p in ((212, 705), (232, 755), (262, 795), (302, 825), (342, 845), (377, 860), (427, 855), (472, 865), (488, 867))], edge=8)          # 背面下沿跟着头发；最后一点别过中线（过了会算成 -179 度，绕到正前面，额头正中戳出一条）的 V，比它高 3：V 下面露脖子
    H.mass(E, crown=(0, 2), rows=17, bulge=1.2, t=6.0, clear=(('face',), 1.6))
    bun(c, H, LT, DK)
    LK = c.flat(LT, R.band('u', 0, .2, DK, soft=12, alpha=.8), R.band('u', .8, 1, '#6f4a3a', soft=10, alpha=.45), shade=.18)
    for s in (1, -1):                                                              # 耳朵前面垂一绺：贴着鬓角下来，下巴那儿往里勾
        lock(c, f'earlock_{"ab"[s < 0]}', [(cx + s * x, d, y) for x, d, y in ((56, 8, 140), (59.5, 10.5, 155), (61.5, 12.5, 172), (60.5, 14.5, 188), (58, 16, 202), (54, 17, 213), (49.5, 17.5, 221))], 5.0, 2.8, LK, ink=H.ink)
    for nm, P, nr in (('wa', ((-30, -40, 87), (-41, -38, 83), (-48, -36, 74), (-47, -34, 63)), (0, 1, 0)), ('wa2', ((-31, -44, 78), (-38, -42, 72), (-42, -40, 63), (-40, -39, 54)), (0, 1, 0)), ('wb', ((28, -40, 88), (41, -38, 88), (51, -35, 83), (56, -33, 73)), (0, 1, 0)), ('wc', ((5, -77, 101), (6, -87, 110), (7, -94, 119), (7, -98, 128)), (1, 0, 0)), ('wd', ((7, -27, 72), (9, -32, 58), (9, -38, 46), (7, -43, 37)), (1, 0, 0))):
        H.flick('wisp_' + nm, P, 3.4, 2.0, nr, n=13, root=.5)          # 发髻根上弯出来的几丝：贴着发髻长，别像两根天线
    F._bvh = {}; glasses(c, F, 26.4, 169.0, 16.6, 16.9, r=.75, sq=2.05, col='#7a5a46', hi='#c7a27c', back=9.0)
