# 爷爷：光头，两边和后脑勺一圈白头发，灰色八字胡，细框方眼镜；棕色 V 领毛线背心、米色长袖衬衫、深棕长裤、棕色系带皮鞋。照原画三面图 + 高清重画图搭，「最细」那一档
#   给别人抄的：vband()（贴着衣服面走的一条罗纹边：V 领、袖窿）、ring_hair()（光头一圈的头发带）
import math
import os
import numpy as np
from kit.cast import *
from kit import school
from kit.fine import pch, sup
from kit.base import F32, Skin, rgb, smoothstep, unit
from kit.locks import Hair, Bit
from people.fit_champ import limp
from people.scientist import G, glasses, derby, clean, over, gap
from people.mom import ribs

VS, VSD, VSL, SH, SHD, TR, TRD, SKIN = '#a47b59', '#7f583d', '#6a4530', '#efe6d0', '#cdbda2', '#675446', '#4a3b31', '#f8d2b4'
HL, HD_, HK = '#d6d1cb', '#a29d99', '#3b2c25'


def vband(g, E, W, prof, mat, name, mode='chest', n=90, closed=True, mirror=True, clamp=True, both=False):
    """贴着衣服面（c.T）走的一条边：E [(角度, y)…] 边的里沿（画面右边，角度 0 正前、90 右边、180 正后）；W(角度) 边多宽；prof [(往外几成宽, 离衣服面多高)…]。
    mirror：右边写完翻到左边接成一圈，正中那条缝两边对齐（V 领尖）"""
    c, T_, R, cx = g.c, g.T, g.R, g.cx; E = A0(E, float); t = np.linspace(0, 1, n); L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(E, axis=0).T))]); a = np.interp(t * L[-1], L, E[:, 0]); y = np.interp(t * L[-1], L, E[:, 1])
    P = A0([T_.wrap(np.asarray([yy]), np.radians([aa]), 0)[0] for aa, yy in zip(a, y)]); P[:, 0] -= cx
    for _ in range(2): P = over(c, P, 0)
    Tn = np.gradient(P, axis=0); Tn /= np.linalg.norm(Tn, axis=1, keepdims=True); _, N = gap(c, *P.T); D = np.cross(N, Tn); D /= np.linalg.norm(D, axis=1, keepdims=True)
    k = np.argmax(np.abs(a - 180) < 1e-6) if np.any(np.abs(a - 180) < 1e-6) else len(a) // 2; D *= np.sign(D[k, 2]) if abs(D[k, 2]) > .3 else np.sign(-(D[k] @ [P[k, 0], 0, 0]) or 1)
    w = np.asarray([W(v) for v in a]); rr = []
    for s, up in prof:
        Q = P + D * (s * w)[:, None]; Q = over(c, Q, up)
        if clamp: Q[:, 0] = np.maximum(Q[:, 0], 0)
        if mirror: Q = np.vstack([Q, Q[1:-1][::-1] * [-1, 1, 1]])
        rr.append(Q + [cx, 0, 0])
    return g.F.add(R.loft(name, rr, mat, closed=closed, line=.45), mode, both=both)


def ring_hair(c, R, top, bot, th, mat, name='hair_band', step=10.0, m=12, jag=(4.0, 2.0), ink=HK):
    """光头一圈头发带：top / bot [(角度, y)…] 上沿、下沿（0 正前、90 右边、180 正后，只写右边）；th [(角度, 厚)…]。
    贴着已经搭好的头（face / skull / skull_back）往外长；上沿、下沿是一个个尖（jag = 上沿、下沿尖多高）"""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    V, Fc, b = [], [], 0
    for p in c.P.parts:
        if p.name in ('face', 'skull', 'skull_back', 'jaw'): V.append(np.asarray(p.v)); Fc += [[int(i) + b for i in f] for f in p.f]; b += len(p.v)
    B = BVHTree.FromPolygons(np.concatenate(V).tolist(), Fc); a0 = top[0][0]; k = int(round((180 - a0) / (step / 4))); A = np.linspace(a0, 180, k + 1); A = np.concatenate([A, 360 - A[::-1][1:]])
    am = np.minimum(A, 360 - A); sg = np.where(A <= 180, 1.0, -1.0); it = lambda P, v: np.interp(v, [p[0] for p in P], [p[1] for p in P])
    ph = ((am - a0) / step) % 1; tri = np.abs(2 * ph - 1) ** .8; fade = smoothstep(a0, a0 + 8, am)
    yt = it(top, am) + jag[0] * tri * fade; yb = it(bot, am) - jag[1] * (1 - np.abs(2 * ((am - a0) / (step * .7) % 1) - 1)) * smoothstep(95, 110, am); TH = it(th, am)
    S = np.linspace(0, 1, m); out, inn = [], []; hd = c.hd
    for s in S:
        y = yt + (yb - yt) * s; ro, ri = [], []
        for aa, sgn, yy, tt in zip(am, sg, y, TH):
            r = math.radians(aa); e = A0([math.sin(r) * sgn, math.cos(r)]); o = A0([c.cx, hd]) + e * 300; h = B.ray_cast(Vector(R.P(A0([o[0], o[1], yy]))), Vector(R.P(A0([c.cx, hd, yy])) - R.P(A0([o[0], o[1], yy]))).normalized())
            p = A0([float(v[0]) for v in R.art(np.asarray(h[0])[None])]) if h[0] is not None else (ro[-1] - [0, 0, 0] if ro else A0([c.cx + e[0] * 60, hd + e[1] * 60, yy]))
            g_ = (smoothstep(0, .30, s) * (.55 + .45 * smoothstep(1, .6, s))) * tt; ro.append(p + A0([e[0], e[1], -.25 * (1 - s)]) * g_); ri.append(p - A0([e[0], e[1], 0]) * 1.2)
        out.append(A0(ro)); inn.append(A0(ri))
    rr = out + inn[::-1]; p = R.loft(name, rr, mat, closed=False, line=.45, dense=1.4); p.ink = rgb(ink); return c.add(p, 'head')


def build():
    c = Cast('grandpa', tex=int(os.environ.get('ECHO_TEX', 2048)), side=505); c.skin('#f7cfaf', '#e0a487')
    c.body(chin=218.1, eye=131.2, hw=53.6, sh=(603, -10, 272), el=(651, 6, 405), wr=(667, 43, 545), tip=(666, 60, 627), hip=(558, 580), knee=(572, 760), ankle=(577, -17, 915), waist=460, crotch=610, nb=232, rarm=27, rleg=44)
    c.opt['contact'].update(cast=9.0, band=2.2, ink=1.7, cover=8.0)
    g = G(c); F, T_, R, cx, X, q = g.F, g.T, g.R, g.cx, g.X, g.q; side = lambda x, d, y: d; print('CX', cx, 'hd', c.hd)
    head(c, F, T_, X, q)
    # ---------- 背心的身子（V 领里面露出来的衬衫直接照图画在上面） ----------
    T = [(200, 30, 16, 40, 2.0), (206, 40, 22, 46, 2.0), (212, 50, 28, 51, 2.0), (220, 64, 34, 57, 2.0), (228, 80, 39, 62, 2.0), (237, 95, 44, 66, 2.0), (246, 106, 48, 70, 2.05), (256, 110.5, 52, 74, 2.1), (270, 110, 57, 77, 2.15), (288, 107, 63, 80, 2.2), (310, 103.5, 69, 81.5, 2.25), (330, 101, 74, 81, 2.3), (355, 99.5, 78.5, 79, 2.3),
         (385, 99.5, 82.5, 76.5, 2.3), (410, 101.5, 86.5, 76.5, 2.3), (430, 104, 90, 79, 2.3), (450, 105.5, 92.5, 81.5, 2.3), (465, 105, 92, 81, 2.3), (480, 103, 89, 77.5, 2.3), (496, 101, 86, 73.5, 2.3)]
    c.T = [tuple(r) for r in np.concatenate([np.linspace(200, 496, 110)[:, None], pch(T, np.linspace(200, 496, 110))], 1)]; c._fit = True; c.neck(r=24, to=272, chest=42, up=40)
    VM = F.pic(VS, VSD, SH, SHD, SKIN, parts=('vest',), tol=.16, side=side, no=(TR,), edge=2.6, mask=[('F', [(452, 196), (484, 196), (484, 214), (476, 236), (452, 236)]), ('F', [(571, 196), (539, 196), (539, 214), (547, 236), (571, 236)])])          # 脖子两边原画是领子：不取，用旁边的颜色补
    F.coat('vest', T, VM, 200, 490, rows=44, n=64, under=False)
    # V 领、后领口那一圈罗纹
    def ang(y, x, back=False): w, f, b, q_ = pch(T, y)[0]; a = math.degrees(math.asin(min(x / w, .999) ** (q_ / 2))); return 180 - a if back else a
    EV = [(0, 309.5), (ang(292, 13), 292), (ang(271, 27.5), 271), (ang(250, 38.5), 250), (ang(234, 43.5), 234), (ang(223, 45.5), 223), (80, 213), (95, 207.5), (ang(205, 38, True), 205), (ang(203, 22, True), 203.5), (180, 203.5)]
    VW = lambda a: float(np.interp(a, [0, 40, 55, 70, 90, 180], [12.5, 13, 11.5, 9.5, 8.5, 8.5]))
    vband(g, EV, VW, [(-.25, -1.2), (-.12, 1.0), (0, 2.0), (.5, 2.5), (1, 2.2), (1.1, .8), (1.16, -1.2)], ribs(120, VS, VSL, w=.10, v0=.10, v1=.90), 'vneck')
    # 袖窿那一圈罗纹（贴在背心侧面，里面是袖子）
    AH = [(62, 300), (66, 280), (74, 262), (84, 250), (92, 246), (100, 250), (110, 262), (118, 280), (121, 300), (119, 325), (113, 350), (104, 368), (92, 374), (80, 368), (70, 350), (63, 325), (62, 300)]
    vband(g, AH, lambda a: 8.0, [(-.3, -1.2), (-.12, 1.0), (0, 1.9), (.5, 2.3), (1, 2.0), (1.1, .7), (1.18, -1.2)], ribs(70, VS, VSL, w=.10, v0=.10, v1=.90), 'armhole', mirror=False, clamp=False, both=True)
    g.band(ribs(64, VS, VSL, w=.09), 475, lambda d, y: 0 * d, [(-1, .4), (0, 1.9), (3, 2.6), (12, 2.8), (21, 2.7), (24, 1.6), (24.6, -.4), (22, -4)], n=72, name='hemband', mode='torso')
    # ---------- V 领里面：衬衫领子、门襟、两颗扣子 ----------
    school.collar(T_, [[(511.5 + (x - 511.5) * 1.3, d * 1.1 + 2, y - (3, 6, 13, 13, 10, 7)[i]) for x, d, y in st] for i, st in enumerate(
        [[(528, 37, 251), (523, 37.5, 245), (522, 38, 239.5), (526, 41, 240.5), (534, 45, 253), (541, 47, 266.5), (534, 42, 257)],
         [(531, 29, 252), (529.5, 29, 237), (531.5, 29, 228), (535.5, 31, 228.5), (543, 35, 242), (548.5, 35.5, 255), (539, 33, 250)],
         [(538, 13, 244), (536.5, 12, 227), (538, 11, 217), (541, 11, 216.5), (546, 11, 229), (548.5, 11, 239), (543, 12, 241)],
         [(536.5, -13, 240), (535, -15, 218), (536.5, -17, 204), (540, -19, 203.5), (544, -22, 214), (545.5, -23, 223), (541, -18, 234)],
         [(524.5, -28, 236), (523.5, -30, 212), (525, -32.5, 195), (528, -35, 194.5), (531.5, -38, 205), (532.5, -40, 215), (528, -34, 226)],
         [(511.5, -32, 234), (511.5, -34, 209), (511.5, -36, 191), (511.5, -38.5, 190), (511.5, -41, 201), (511.5, -43, 212), (511.5, -38, 224)]])], SH, SHD, 511.5, name='shirt_collar')
    F._bvh = {}; PM = c.flat(SH, R.line('F', [(X(517), 268), (X(517), 312)], '#9a8a74', .8, taper=.05, smooth=False), shade=.2)
    F.patch('placket', q([(506, 268), (517, 268), (517, 314), (506, 314)]), 1.3, ('vest',), PM, 'chest', both=False, rnd=1.2, bev=.8, grid=5, line=.4, sink=1.0)
    for i, y in enumerate((275, 300)): F._bvh = {}; g.button(f'sb{i}', X(511.8), y, ('placket',), r=3.0, t=1.5, col='#f6f0e4', dark='#b3a189', mode='chest')
    # ---------- 袖子、袖口、手 ----------
    ST = [((606, 236), (600, 292), -14, 26), ((619, 246), (602, 318), -10, 34), ((632, 258), (604, 334), -7, 38), ((642, 276), (605, 346), -5, 39), ((650, 300), (606, 356), -3, 39), ((657, 330), (608, 368), 0, 38.5), ((664, 360), (610, 384), 3, 37), ((670, 390), (613, 402), 7, 35),
          ((676, 420), (616, 425), 12, 35), ((682, 445), (621, 448), 18, 35.5), ((687, 470), (627, 472), 24, 35.5), ((691, 492), (633, 496), 30, 35.5), ((692, 504), (637, 509), 33, 35), ((690, 511), (642, 516), 35, 33)]
    SV = F.pic(SH, SHD, parts=('sleeve',), tol=.16, side=side, no=(VS, VSD, SKIN, TR, '#876047', VSL), edge=2.6); SV.layers.append(lambda ctx, cur: (lambda k: (cur * (1 - k) + rgb(SHD) * k).astype(F32))((smoothstep(.74, .62, cur.mean(-1)) * smoothstep(.13, .22, cur[:, 0] - cur[:, 2]))[:, None])); F.tube('sleeve', g.S(ST), SV, 'sleeve', n=36, rows=44, cap0=True)          # 袖子上取到的背心棕色换成衬衫的暗色
    F.tube('cuff', g.S([((690, 505), (643, 513), 33, 31), ((692.5, 514), (645, 521), 36, 33), ((693, 527), (647, 534), 39, 33), ((691, 537), (650, 545), 41, 31), ((684, 541), (657, 547), 42, 22)]), c.flat(SH, lambda ctx, cur: cur * (1 - .18 * smoothstep(.1, -.8, ctx.nrm[:, 0] * np.where(R.art(ctx.pos)[0] >= cx, 1, -1))[:, None]), shade=.2), 'arm', n=32, rows=10)
    T_.hand((X(667), 44, 545), (X(667), 61, 628), sk=SKIN, dark='#e0a184')
    # ---------- 皮带、长裤、皮鞋 ----------
    PL = [(488, 98, 80, 70, 2.3), (500, 100, 80, 73, 2.3), (515, 103, 79, 76, 2.3), (535, 105, 78, 77, 2.3), (555, 106.5, 77, 75, 2.3), (575, 106.5, 76, 71, 2.3), (595, 106, 74, 67, 2.3)]
    old = c.T; c.T = [tuple(r) for r in np.concatenate([np.linspace(488, 595, 60)[:, None], pch(PL, np.linspace(488, 595, 60))], 1)]
    T_.girdle('belt', c.flat('#4d3a2e', R.band('y', 0, 504.5, '#2e221b', soft=.6), R.band('y', 517.5, 999, '#2e221b', soft=.6)), lambda x, d: 0 * x + 511, 7.4, t=3.0, n=60); c.T = old
    F._bvh = {}; F.patch('buckle', q([(497, 505.5), (527, 505.5), (527, 521), (497, 521)]), 2.2, ('belt',), c.flat('#a9a7a3', R.area('F', q([(502, 509), (522, 509), (522, 516.5), (502, 516.5)]), '#4d3a2e', soft=.5, smooth=False), shade=.2), 'hips', both=False, rnd=1.5, bev=1.1, grid=7, line=.5)
    for x0 in (448, 562): F._bvh = {}; F.patch(f'loop{x0}', q([(x0, 503), (x0 + 7, 503), (x0 + 7, 519), (x0, 519)]), 1.4, ('belt',), c.flat('#56423a', shade=.2), 'hips', both=False, rnd=1.0, bev=.8, grid=5, line=.4)
    PT = F.pic(TR, TRD, tol=.14, side=side, parts=('pelvis', 'leg'), no=(VS, SH, '#4d3a2e', '#855c41'), edge=2.6)
    LR = [(y, X(x), w, d, f, b) for y, x, w, d, f, b in [(612, 565, 51.5, 5, 70, 66), (640, 566.5, 50, 3, 63, 62), (665, 567.5, 48.5, 2, 60, 59), (690, 569, 47, 1.5, 57.5, 57), (715, 570.5, 45.5, 0, 56, 55.5), (740, 571, 43.5, -2, 54.5, 54), (765, 572, 42.5, -6, 53.5, 54),
                                                     (790, 573, 43, -10, 53, 54), (815, 573.5, 42, -12.5, 51.5, 52), (840, 574.5, 40, -14, 51, 51), (865, 575, 38.5, -14, 50, 50), (890, 575, 39, -14, 50, 50), (910, 576, 39, -15, 50, 50), (925, 578, 37.5, -14, 52, 52)]]
    F.pants(PT, PL, LR, 610, end=4.5, sag=(880, 14))
    derby(g, (X(577), -17), 20, -61, 92, col='#86593c', dark='#5e3c28', ink='#24170f', hi='#c49068', sole='#4a3428', lace='#3a2518')
    limp(c.P.body); clean(c, 'sleeve', 'shirt', 'placket', 'cuff')
    return g.done()


EAR = [(470, 500), (450, 484), (431, 481), (410, 490), (390, 510), (381, 540), (379, 570), (381, 600), (388, 630), (399, 657), (420, 682), (445, 700), (468, 706), (484, 702), (487, 670), (486, 630), (484, 590), (481, 550), (476, 515)]


def head(c, F, T_, X, q):
    """光头：脸照高清图；头顶、后脑勺照三张头图的轮廓自己搭，皮肤颜色也照图（额头的皱纹、头顶的高光）；两边和后脑勺一圈白头发；八字胡是一块垫子；细框方眼镜"""
    R, cx = c.R, c.cx; c.ear_pts = [((433 + (a - 433) * .88) * .9, (595 + (b - 595) * .88) * .9) for a, b in EAR]
    c.face_hd(eyes=((757, 1098), (1304, 1098)), chin=1988, dx=26.7, s_eye=1116, s_chin=1917); c.egg(crown=43, hw=64, f=86, b=62, mid=104)
    it = lambda P, y: np.interp(y, [p[0] for p in P], [p[1] for p in P])
    SKB = [(60, -34), (64.8, -38.5), (69, -42.2), (74, -45.4), (79, -48), (84, -51.6), (89, -55), (94, -57.5), (99, -58.8), (109, -58.2), (119, -57), (129, -54.5), (139, -50.5), (149, -44), (159, -37), (169, -30.5), (179, -26.5)]
    c._rows = [tuple(r[:3]) + (float(r[3] + (it(SKB, r[0]) - r[3]) * smoothstep(196, 176, r[0])),) + tuple(r[4:]) for r in c._rows]          # 后脑勺照侧面图（头发底下的头皮）
    print('ROWS', [tuple(round(float(v), 1) for v in r[:5]) for r in c._rows])
    BS = Bit(c, {'F': [(400, 129), (450, 117), (500, 112), (550, 115), (600, 124), (654, 140), (706, 180), (740, 220), (758, 250), (752, 300), (748, 350), (745, 400), (255, 400), (252, 350), (248, 300), (242, 250), (269, 220), (303, 180), (354, 140)],
                 'S': [(375, 127), (425, 117), (475, 112), (525, 113), (575, 119), (623, 122), (698, 160), (743, 200), (772, 240), (791, 280), (805, 320), (816, 360), (827, 400), (700, 405), (645, 400), (600, 352), (556, 305), (490, 278), (410, 264), (320, 256), (245, 255), (205, 262), (225, 225), (250, 195), (285, 160), (318, 140)],
                 'B': [(400, 124), (450, 114), (500, 111), (550, 115), (600, 124), (653, 140), (704, 180), (736, 220), (767, 260), (794, 300), (809, 340), (815, 380), (817, 400), (179, 400), (181, 380), (188, 340), (202, 300), (232, 260), (263, 220), (294, 180), (342, 140)]}).skin(c.SK, c.SKD, views='FSB')        # 光头的颜色：外轮廓往里收，别把黑边取进来
    SKb = (np.asarray(c.SK) * .97).astype(F32); BS.layers.append(lambda ctx, cur: (lambda g: (cur * (1 - g) + SKb * g).astype(F32))(np.maximum(smoothstep(.13, .07, cur[:, 0] - cur[:, 2]), smoothstep(.62, .5, cur.mean(-1)))[:, None]))          # 光头那块取到的白发、黑线换成皮肤（头发那圈低一点的地方不露灰块）
    def bsl(ctx, cur):
        for f in BS.layers: cur = f(ctx, cur)
        return cur
    top = lambda ctx, cur: (lambda y: ((cur * (1 - (k := smoothstep(108, 97, y)[:, None])) + bsl(ctx, cur) * k)).astype(F32))(R.art(ctx.pos)[2])          # 额头往上照光头的图（和头顶同一张，接缝看不出）
    HR = sorted(c.head_rows()); hw_ = lambda y: np.interp(y, [r[0] for r in HR], [r[1] for r in HR]); SKm = (np.asarray(rgb(SKIN)) * .9 + np.asarray(c.SKD) * .1).astype(F32)
    def side_fade(ctx, cur):                                                       # 脸两边：正面图拉得太斜的地方淡成肤色，免得一道道脏印子
        x, d, y = R.art(ctx.pos); k = (smoothstep(.72, .95, np.abs(x - cx) / np.maximum(hw_(y), 1)) * .8 * smoothstep(95, 110, y))[:, None]
        return (cur * (1 - k) + SKm * k).astype(F32)
    c.head(extra=[top, side_fade])
    hd = c.hd; ring = lambda y, w, f, b, sq, n=48, angs=None, sh=0.0: (lambda cd: ell(cx, cd, y, w - sh, f - cd - sh, n, sq, rdb=cd - b - sh, angs=angs))(hd + ((f + b) * .5 - hd) * smoothstep(-46, 20, (b - hd) / c.sd))
    y0, w0, f0, b0, q0 = c.head_rows()[-1]
    WF = [(42.8, 0), (44, 10.7), (46, 19.6), (48, 25.3), (50, 29.6), (52, 33.2), (54, 36.3), (59, 42.5), (64.8, 47.6)]; FF = [(42.8, 16), (44, 29.2), (46, 38.6), (48, 44.8), (50, 49.6), (52, 53.4), (54, 56.8), (59, 63.8), (64.8, 69)]; BF = [(42.8, 16), (44, 2.4), (46, -7.4), (48, -13.6), (50, -18.6), (52, -22.6), (54, -26.2), (59, -33.2), (64.8, -38.5)]
    dw, df, db = w0 - it(WF, y0), f0 - it(FF, y0), b0 - it(BF, y0); rr = []
    for y in (y0, 62.5, 60, 57, 54, 51.2, 48.8, 46.6, 44.8, 43.5):
        k = (y - 42.8) / (y0 - 42.8); rr.append(ring(y, it(WF, y) + dw * k, it(FF, y) + df * k, it(BF, y) + db * k, q0 + (2.0 - q0) * (1 - k)))
    def bend(p): p.n = unit(p.n * .5 + unit(np.array([0, -1., .5])) * .5)
    # 后脑勺：接着头顶往下一圈圈到后颈，一整块（分开的两块接缝会描出一圈线）；前面那半圈缩进脸皮里藏着
    an = np.linspace(0, 360, 49)[:-1]; inn = 3.0 * smoothstep(122, 108, np.abs((an + 180) % 360 - 180))[:, None]
    bk = []
    for y, w, f, b, sq in sorted([r for r in c.head_rows() if y0 < r[0] < 206], key=lambda r: -r[0]):
        q = ring(y, w, f, b, sq, angs=an); v = q[:, :2] - [cx, c.hd]; q[:, :2] -= v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-6) * inn; bk.append(q)
    rr0 = [ring(y, it(WF, y) + dw * k_, it(FF, y) + df * k_, it(BF, y) + db * k_, q0 + (2.0 - q0) * (1 - k_), angs=an) for y, k_ in [(y_, (y_ - 42.8) / (y0 - 42.8)) for y_ in (y0, 62.5, 60, 57, 54, 51.2, 48.8, 46.6, 44.8, 43.5)]]
    sk = R.loft('skull', bk + rr0, BS, cap1=(cx, 16.0, 42.8), line=.5); yy = R.art(sk.v)[2]; kb = smoothstep(y0 + 26, y0, yy)[:, None]
    sk.n = unit(sk.n * (1 - kb) + unit(sk.n * .5 + unit(np.array([0, -1., .5])) * .5) * kb); c.add(sk, 'head')          # 法线：头顶和脸一样往前上偏（光照接得上），往后颈慢慢变回来
    fh = c.fh; L = c.chin - c.eye; jr = [ell(cx, hd, c.eye + t * L, fh.half(t) * c._dx * k, 26 * k, 20, rdb=26 * k) for t, k in ((.12, .88), (.34, .94), (.52, .94), (.66, .88), (.78, .68))]
    c.add(R.loft('jaw', jr, Skin(np.asarray(c.SK) * .75 + np.asarray(c.SKD) * .25, shade=.1), cap1=(cx, hd, c.eye + .83 * L), line=0, dense=.5), 'head')            # 下巴底下封上
    for p in c.P.parts:                                                            # 脸、头顶、后脑勺接缝那一圈不描边（不然头顶一道虚线）
        if p.name == 'face': p.line = np.asarray(p.line * smoothstep(1.5, 7, np.abs(R.art(p.v)[2] - y0)), float)
    c.ears(k=1.0, fwd=0)
    HL_ = [(235, 262), (228, 320), (232, 370), (225, 420), (220, 470), (215, 515), (190, 505), (178, 470), (172, 420), (176, 370), (190, 310), (215, 268)]          # 头发那一块（只取灰头发，不要黑边和皮肤）
    HB = Bit(c, {'F': [HL_, [(1000 - u, v) for u, v in HL_]],
                 'S': [(150, 335), (250, 335), (350, 330), (420, 335), (440, 350), (442, 462), (400, 470), (375, 520), (370, 600), (378, 690), (340, 755), (280, 770), (240, 720), (190, 640), (150, 560), (130, 480), (130, 400), (140, 350)],
                 'B': [(215, 300), (260, 330), (300, 350), (380, 375), (450, 395), (500, 400), (560, 410), (620, 392), (700, 368), (750, 348), (790, 320), (812, 340), (815, 450), (800, 520), (770, 600), (720, 680), (690, 718), (650, 702), (580, 688), (500, 688), (420, 698), (360, 718), (330, 730), (290, 680), (240, 600), (200, 520), (185, 450), (188, 340)]}, inset=4)
    ring_hair(c, R, [(64, 104), (68, 100), (72, 93), (78, 86), (86, 80), (95, 76), (105, 74), (118, 75), (130, 79), (141, 90), (161, 100), (180, 103)],
              [(64, 105), (68, 115), (73, 121), (84, 119.5), (100, 119), (104, 126), (108, 150), (112, 164), (125, 177), (145, 181), (160, 176), (180, 169)],
              [(64, 0.5), (68, 4), (76, 7), (84, 12), (95, 15.5), (108, 14), (125, 10), (145, 8), (180, 6.5)], HB.skin(HL, HD_, views='FSB'), jag=(5.0, 2.5))
    # 八字胡：贴在上嘴唇上的一块垫子，颜色照脸那张图
    MC = [(0, 167.0), (8, 167.6), (16, 168.8), (22, 170.8), (26, 173.2), (28.5, 176), (30, 179), (30.5, 182), (29, 184.2), (25, 184.6), (18, 183.8), (10, 183.4), (0, 184.0)]
    C = [(cx + u, v) for u, v in MC] + [(cx - u, v) for u, v in MC[::-1][1:-1]]
    face_d = lambda x, y: np.nan_to_num(F.drop(('face',), x, y)[0][:, 1], nan=60.0)
    F._bvh = {}; c.pillow('moustache', C, lambda x, y: face_d(x, y) + .3, lambda x, y: 1.6 + .9 * smoothstep(28, 6, np.abs(x - cx)), Skin(rgb(HL), R.img('F', *c._face), shade=.14), rnd=4.0, grid=2.2, mode='head', line=.45, edge=1.0)
    F._bvh = {}; glasses(c, F, 29.6, 135.8, 20.7, 14.4, r=1.0, sq=4.0, col='#5d4334', hi='#a07e66', hinge=-5.8, back=12.0, ear=-2.0, hair=('hair_band',))
