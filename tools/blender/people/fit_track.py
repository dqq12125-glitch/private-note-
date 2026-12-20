# 运动服：立领拉链外套（插肩袖青绿、白胸片、袖子白条和斜白带）、白拉链带拉头、斜插袋、罗纹下摆和袖口、里面白 T、侧白条运动裤、白跑鞋粉红底
import math
import numpy as np
from kit.cast import *
from kit.fit import Fit, SKIN
from kit.fine import pch, sup
from kit.figure import arcpath, catmull, resample
from kit.base import F32, Skin, rgb, smoothstep
from people.fit_champ import pline, collar
from people.fit_sailor import G_, cv, kicks, mixc, trousers

GR, DG, GL, INK, WH, WD, TEE = '#8ccdb4', '#6fa894', '#9dd8c1', '#24544a', '#eef7f2', '#cdd6d8', '#f7f6f3'
# 图上量的：插肩缝（离中线多远, 高）前、后
RF, RB = [(26, 246), (34, 257), (45, 270), (56, 283.5), (67, 299.5), (79, 318), (90, 337)], [(24, 236), (30, 242), (40, 254), (48, 266), (63, 290), (73, 307.5), (81, 325), (88, 342)]
YF, YB, AB = 366.0, 339.0, (318.5, 341.5)                                         # 白胸片前面的 V 尖、后面的下边、袖子白带在袖窿那儿的上下边


def build():
    g = Fit('Track'); c, F, T_, R, cx, X, q = g.c, g.F, g.T, g.R, g.cx, g.X, g.q
    ar = lambda v, P, col=DG, al=.9, so=.7, **k: R.area(v, [(X(a), b) for a, b in P], col, alpha=al, soft=so, **k); ln = lambda v, P, w=1.2, col=INK, **k: R.line(v, [(X(a), b) for a, b in P], col, w, **k)
    # ---------- 外套的身子 ----------
    T = [(232, 34, 18, 42, 2.0), (238, 44, 23, 49, 2.0), (244, 57, 28, 54.5, 2.0), (250, 69, 32.5, 57.5, 2.0), (256, 82, 36.5, 60, 2.0), (263, 94, 41, 62.5, 2.0), (271, 97.5, 45, 64.5, 2.05), (282, 96, 50, 65.5, 2.1), (300, 91.5, 55, 66, 2.2), (325, 85.5, 59.5, 65.5, 2.3), (350, 82, 62, 64, 2.35), (380, 79.5, 63.5, 62.5, 2.35), (410, 80, 64.5, 62, 2.35), (435, 84.5, 66.5, 65, 2.35), (455, 90.5, 69, 69, 2.3), (468, 93.5, 70.5, 71.5, 2.3), (479, 92.5, 70, 70.5, 2.3), (488, 88.5, 67.5, 67.5, 2.3), (496, 85.5, 65, 65, 2.3), (526, 84.5, 64, 64, 2.3)]
    OP = [(232, 21), (240, 18.5), (250, 14.5), (260, 10.5), (270.5, 6.5), (280, 3), (287, 1.0), (300, .7), (526, .7)]
    sc = lambda e: np.interp(e, [30, 55, 86, 112], [2, -1.5, -12.5, -13.8])                      # 肩膀顶上那条白条走到哪儿（前后）

    def lines(o, L, w=.62, al=.92): m = np.zeros(len(o)); [np.maximum(m, G_(l_, w) * k, out=m) for l_, k in L]; return mixc(o, np.clip(m, 0, 1) * al, INK)

    def body(ctx, cur):
        """插肩缝里面是白胸片，外面青绿；前面白片的下边是 V 形，后面是平的；肩膀顶上一条白"""
        x, d, y = R.art(ctx.pos); e = np.abs(x - cx); fr = d > 0; A, B = A0(RF, float), A0(RB, float); yr = np.where(fr, np.interp(e, A[:, 0], A[:, 1], left=0), np.interp(e, B[:, 0], B[:, 1], left=0)); sl = np.where(fr, np.gradient(A[:, 1], A[:, 0]).mean(), np.gradient(B[:, 1], B[:, 0]).mean()); u = (y - yr) / np.sqrt(1 + sl * sl); lo = np.where(fr, (YF - .32 * e - y) / 1.05, YB - .6 * np.cos(e / 30) - y)
        w = smoothstep(-.45, .45, np.minimum(u, lo)); up = -ctx.nrm[:, 2] * -1; s_ = np.abs(d - sc(e)); st = smoothstep(8.8, 8.2, s_) * (y < 290) * smoothstep(.15, .3, up); o = mixc(mixc(np.repeat(rgb(GR)[None], len(x), 0), w, WH), st * (1 - w), WH)
        o = mixc(o, (d > 0) * (e < 40) * (y < np.interp(e, [11, 22, 34.5, 42.5], [268, 266, 258.5, 249]) - 3.0), DG); return lines(o, [(u, (lo > -.5) * 1.0), (lo, (u > -.5) * 1.0), (s_ - 9.1, (y < 290) * smoothstep(.15, .3, up) * (1 - w))])
    white = lambda v, P, **k: ar(v, P, WD, .8, 1.0, **k)
    JM = Skin(rgb(GR), body, ar('F', [(590, 330), (585, 352), (577, 372), (580, 388), (584, 420), (587, 446), (600, 440), (600, 330)], both=True, when=lambda ctx: (lambda x, d, y: y > YF - .32 * np.abs(x - cx) + .6)(*R.art(ctx.pos))), ar('B', [(592, 338), (586, 362), (576, 380), (580, 400), (584, 440), (600, 440), (600, 338)], both=True), ar('F', [(422, 482), (440, 486), (470, 483), (505, 487), (540, 483), (575, 486), (602, 478), (602, 500), (422, 500)], al=.85), ar('B', [(418, 476), (440, 482), (475, 486), (512, 489), (548, 486), (584, 482), (606, 476), (606, 500), (418, 500)], al=.85), ar('F', [(476, 438), (500, 441), (525, 436), (549, 424), (536, 440), (516, 448), (494, 447)], al=.75), ar('B', [(466, 442), (490, 448), (512, 448), (535, 441), (568, 420), (548, 444), (524, 458), (502, 461), (482, 455)], al=.8), ln('F', [(520, 441), (536, 434), (549, 424)], 1.1, taper=.9), ln('B', [(502, 462), (530, 455), (552, 440), (568, 420)], 1.2, taper=.9),
              ar('B', [(492, 344), (490, 362), (480, 388), (472, 400), (482, 366)], al=.7), ln('B', [(492, 340), (488, 362), (476, 392)], 1.0, taper=.9), ar('B', [(531, 344), (535, 368), (546, 388), (554, 396), (542, 366)], al=.7), ln('B', [(531, 342), (537, 368), (552, 394)], 1.0, taper=.9), ln('F', [(462, 487), (484, 493), (505, 494)], 1.1, taper=.8),
              white('F', [(531, 268), (545, 276), (552, 284), (560, 296), (548, 286), (536, 277)], both=True), white('B', [(493, 318), (489, 337), (484, 337), (488, 326)]), white('B', [(530, 320), (536, 337), (530, 337)]), white('B', [(478, 244), (490, 250), (502, 251), (490, 254), (480, 250)]), white('B', [(546, 244), (534, 250), (522, 251), (534, 254), (544, 250)]),
              shade=.2)

    def seams(ctx, cur):                                                           # 拉链两边：贴边一道深线，再往外一道压线
        x, d, y = R.art(ctx.pos); e = np.abs(x - cx); f_ = (d > 0) * (y > 284); cur = mixc(cur, G_(e - 9.2, .5) * f_ * smoothstep(292, 330, y) * np.where(y > 362, .6, .38), '#4b8877'); v_ = np.interp(y, [250, 260, 270.5, 280, 287], [15.0, 11.0, 7.0, 3.6, 1.6]) + 2.7; cur = mixc(cur, G_((e - v_) * .94, .62) * (d > 0) * (y > 262) * (y <= 285) * .95, INK); return mixc(cur, G_(e - 2.9, .62) * f_ * .95, INK)
    JM.layers.append(seams)
    F.coat('jacket', T, JM, 234, 492, rows=46, n=78, open=OP, lining=DG, back=(c.flat(DG), 320, 4.5)); c.yoke(286, chest=44)

    # ---------- 罗纹（下摆、袖口） ----------
    def ribs(n, ax, w=.17): return lambda ctx, cur: mixc(cur, smoothstep(w, w * .55, np.abs((ctx.uv[:, ax] * n) % 1 - .5)) * .62, '#5f9c88')
    BM = Skin(rgb(GR), ribs(92, 1), lambda ctx, cur: mixc(cur, np.maximum(smoothstep(.30, .16, ctx.uv[:, 0]) * .55, smoothstep(.72, .86, ctx.uv[:, 0]) * .45), DG), lambda ctx, cur: mixc(cur, G_(ctx.uv[:, 0] - .175, .016) * .9, INK), seams, shade=.2)
    F.hem('ribhem', BM, [(489, -2.5), (489.4, .6), (491, 2.4), (495, 3.4), (505, 3.8), (515, 3.5), (521, 2.6), (523.4, 1.0), (523.4, -1.4), (519, -5)], .9, n=84, mode='torso')
    # ---------- 白 T、领口 ----------
    F.front('tee', Skin(rgb(TEE), ln('F', [(494, 266.6), (511.5, 268.4), (529, 266.6)], 1.0, '#b4aeb4', taper=.2), white('F', [(498, 259), (505, 274), (511, 286), (511, 300), (496, 290), (490, 262)]), shade=.16), [(260.6, 13, -2), (260.2, 8, -2), (261, 6.2, -2), (264, 5.6, -2), (272, 6, -1), (284, 7, 0), (296, 9, 0), (312, 12, 0)], arc=30, n=17, follow=True); c.P.parts[-1].skin.layers.insert(0, ln('F', [(490, 260), (511.5, 261.6), (533, 260)], 1.2, '#8a5c50', taper=.2))
    # ---------- 立领 ----------
    def colp(ctx, cur):
        x, d, y = R.art(ctx.pos); v = (ctx.uv[:, 1] - .02) / .96; e = np.abs(x - cx); inn = (v < .40); o = mixc(cur, inn * 1.0, DG); o = mixc(o, smoothstep(.60, .52, v) * (v > .40) * .0 + smoothstep(.2, .9, np.abs(ctx.nrm[:, 0])) * smoothstep(8, 24, np.abs(d + 12)) * (~inn) * 0.0, DG); return o
    CM = Skin(rgb(GR), ar('F', [(552, 229), (555, 240), (548, 251), (538, 259.5), (529, 264.5), (537, 254), (545, 243)], both=True, al=.8), ar('B', [(555, 228.5), (544, 231), (534, 232.5), (545, 235.5), (555, 240)], both=True, al=.8), colp, shade=.2)
    out = [[(11, 42.5, 268), (19.5, 34, 235)], [(22, 39.5, 266), (27.5, 32, 230.5)], [(34.5, 31, 258.5), (37, 24, 225.5)], [(42.5, 14, 249), (43, 8, 221)], [(44.5, -7, 244.5), (44, -11, 218.4)], [(40.5, -29, 242), (39, -31, 216.2)], [(25.5, -45.5, 241.5), (24, -45.5, 215)], [(0, -52, 241), (0, -50.5, 214.6)]]; ST = []
    for (b, t) in out:
        b, t = A0([511.5 + b[0], b[1], b[2]], float), A0([511.5 + t[0], t[1], t[2]], float); m = (b + t) / 2; i = A0([511.5, -8, 0]) - m; i[2] = 0; i /= np.linalg.norm(i); dn = A0([0, 0, 1.0]); ST.append([b + i * 4.2 - dn * 1, m + i * 4.0, t + i * 3.6 + dn * 2.2, t + i * 1.6 - dn * .8, t + dn * 1.2, m - i * .9, b + dn * 2])
    collar(g, ST, CM, name='collar', n=51, line=.5)
    # ---------- 拉链：领子两边敞开的那两条、下面合起来的一条、拉头 ----------
    F._bvh = {}; on = ('jacket', 'ribhem', 'collar'); tooth = lambda ctx, cur: mixc(cur, (np.abs(((R.art(ctx.pos)[2] * .42) % 1) - .5) > .34) * .45, '#b5c2c0'); ZM = lambda: Skin(rgb('#f6faf8'), tooth, shade=.16)
    zy = np.concatenate([np.linspace(234.5, 284, 12)]); ze = A0([float(np.interp(y, [234.5, 250, 260, 270.5, 280, 287], [19.5, 15.0, 11.0, 7.0, 3.6, 1.6])) for y in zy]); zd = np.interp(zy, [234.5, 268], [34.6, 43.4]); P = []
    for y, e, d0 in zip(zy, ze, zd): p, _ = F.drop(on, [cx + e + 2.2], [y]); P.append((cx + e, max(d0 if y < 268 else 0, p[0][1] if not np.isnan(p[0][1]) else 0) + 1.5, y))
    F.strip('zipv', P, 3.2, 2.4, ZM(), 'chest', out=(-.25, 1, 0), n=20, both=True, line=.42, sec=6)
    zy = np.linspace(285, 523, 30); p, n_ = F.drop(on, 0 * zy + cx + 3.0, zy); d0 = p[:, 1]; k = np.isnan(d0); d0[k] = np.interp(zy[k], zy[~k], d0[~k]); F.strip('zip', np.stack([0 * zy + cx, d0 + 1.2, zy], 1), 5.0, 2.4, ZM(), 'torso', n=34, both=False, line=.2, sec=6)
    dz = float(np.interp(288, zy, d0)); GY = '#dfe6e6'; F.add(R.loft('slider', [T_.ringbox((cx, dz + 2.0, y), w, t, n=14, sq=3) for y, w, t in ((283.4, 2.0, 1.4), (284.4, 3.3, 2.0), (288, 3.7, 2.2), (291.4, 2.8, 1.9), (292.4, 1.6, 1.2))], c.flat(GY, R.area('F', [(cx - 1.2, 285.6), (cx + 1.2, 285.6), (cx + 1.2, 289.6), (cx - 1.2, 289.6)], '#6f807e', soft=.4)), cap0=True, cap1=True, line=.4), 'torso')
    F.add(R.loft('pull', [T_.ringbox((cx, dz + o, y), w, .95, n=14, sq=4) for y, w, o in ((289.8, 1.5, 4.2), (291.2, 2.1, 4.4), (295, 2.7, 4.0), (302.4, 3.3, 3.6), (303.6, 2.8, 3.5))], c.flat('#eef2f1', R.area('F', [(cx - 1.2, 297.4), (cx + 1.2, 297.4), (cx + 1.4, 301), (cx - 1.4, 301)], '#b9c4c3', soft=.4)), cap0=True, cap1=True, line=.42), 'torso')
    # ---------- 斜插袋 ----------
    F._bvh = {}; F.patch('welt', q([(564.6, 413), (571.4, 410.6), (591.6, 462.4), (585.6, 466.6)]), 1.8, ('jacket',), c.flat(WH, shade=.16), 'torso', both=True, rnd=.8, bev=.8, grid=5, line=.45); JM.layers.append(ln('F', [(564.6, 413), (571.4, 410.6), (591.6, 462.4), (585.6, 466.6), (564.6, 413)], 2.6, both=True, taper=0, smooth=False))
    # ---------- 袖子：青绿，外侧一条白、上臂一道斜白带（接着胸前的白片） ----------
    ST = [((578, 250.5), (582, 297), -15, 20), ((596.5, 256), (584, 314), -16.5, 28.5), ((609.5, 264), (586.5, 331), -17.5, 34), ((616, 276), (589, 345), -18, 35.5), ((621.5, 293), (591, 358), -18, 35), ((627, 313), (592.5, 372), -18.5, 34), ((632.5, 334), (594.5, 386), -19, 32.5), ((638.5, 357), (597.5, 400), -19, 32), ((646, 380), (601, 414), -18.5, 32), ((654, 402), (605, 429), -17.5, 32), ((661, 420), (609.5, 444), -15.5, 32), ((666, 440), (615, 459), -13, 32), ((673, 461), (620, 474), -9, 31.5), ((678, 477), (624.5, 488), -4.5, 30), ((678.5, 489), (629.5, 498.5), 0, 27.5), ((675, 498), (634, 507), 4, 23.5)]
    SR = [R.side + v for v in (0,)][0]; oth = lambda ctx: ctx.nrm[:, 0] * np.where(R.art(ctx.pos)[0] >= cx, 1, -1) > 0; box = {}

    def slv(ctx, cur):
        x, d, y = R.art(ctx.pos); e = np.abs(x - cx); o_ = ctx.nrm[:, 0] * np.where(x >= cx, 1, -1); up = ctx.nrm[:, 2]; dc = np.interp(ctx.uv[:, 0], box['u'], box['d']); k_ = smoothstep(292, 264, y); s_ = np.abs(d - (dc + 4) * (1 - k_) - sc(e) * k_) * (1 + .03 * 0); ok = smoothstep(-.05, .1, o_ + .75 * np.clip(up, 0, 1)); st = smoothstep(8.8, 8.2, s_) * ok
        t1, t2 = (y - (AB[0] - .34 * (e - 80))) / 1.06, (y - (AB[1] - .34 * (e - 80))) / 1.06; bd = smoothstep(-.4, .4, np.minimum(t1, -t2)); o = mixc(cur, np.maximum(st, bd), WH); cu = cur.mean(1) / rgb(GR).mean(); o = o * (1 - np.maximum(st, bd)[:, None] * (1 - np.clip(.45 + .55 * cu, 0, 1))[:, None] * .8)
        return lines(o, [(s_ - 9.1, ok * (1 - bd)), (t1, 1 - st), (t2, 1 - st)])
    S_ = lambda P: [(R.side + a, b) for a, b in P]; arS = lambda P, al=.85: R.area('S', S_(P), DG, alpha=al, soft=.9, when=oth); lnS = lambda P, w=1.1: R.line('S', S_(P), INK, w, taper=.85, when=oth)
    inner = lambda ctx, cur: mixc(cur, smoothstep(-.25, -.40, ctx.nrm[:, 0] * np.where(R.art(ctx.pos)[0] >= cx, 1, -1)) * .85, DG)
    SM = Skin(rgb(GR), inner, ar('F', [(600, 290), (597, 318), (592, 345), (600, 352), (604, 322)], both=True, al=.8), ar('F', [(610, 418), (622, 414), (628, 420), (622, 432), (618, 450), (622, 470), (640, 482), (652, 476), (646, 488), (628, 492), (612, 470), (606, 440)], both=True), ar('F', [(609, 408), (618, 398), (634, 392), (626, 404), (614, 412)], both=True, al=.75), ln('F', [(609, 411), (618, 400), (635, 392)], 1.1, both=True, taper=.9), ln('F', [(626, 489), (640, 484), (654, 478)], 1.1, both=True, taper=.9), ln('F', [(598, 282), (600, 305), (593, 336)], 1.1, both=True, taper=.9),
              ar('B', [(604, 300), (600, 330), (594, 350), (606, 360), (610, 330)], both=True, al=.75), ar('B', [(601, 392), (612, 404), (636, 402), (626, 416), (632, 436), (616, 422), (606, 416)], both=True), ar('B', [(620, 470), (640, 480), (660, 474), (646, 490), (624, 490)], both=True), ln('B', [(602, 286), (603, 312), (595, 344)], 1.1, both=True, taper=.9),
              arS([(-14, 400), (-4, 403), (9, 414), (0, 418), (-10, 412)]), lnS([(-16, 399), (-2, 404), (10, 415)]), arS([(-24, 470), (-10, 478), (-14, 490), (-30, 486)], .7), arS([(8, 470), (18, 478), (16, 490), (0, 486)], .7), slv, shade=.2)
    p = F.tube('sleeve', g.S(ST), SM, 'sleeve', n=42, rows=46, cap0=True); uv, xx, dd = np.asarray(p.uv), *R.art(np.asarray(p.v))[:2]; uu = np.unique(np.round(uv[:, 0], 6)); box['u'] = uu; box['d'] = A0([(dd[np.abs(uv[:, 0] - u) < 1e-5].max() + dd[np.abs(uv[:, 0] - u) < 1e-5].min()) / 2 for u in uu])
    F.tube('cuff', g.S([((674, 494), (633, 505), 4, 22), ((680, 498), (632, 508.5), 5, 26), ((682, 505), (634.5, 515), 6, 26.5), ((683.5, 513), (638, 523), 7.5, 26), ((683.5, 520), (641.5, 529.5), 8.5, 25), ((680, 523.5), (646, 531.5), 9, 21.5), ((673, 521), (651, 527), 9.5, 16)]), Skin(rgb(GR), ribs(40, 1), lambda ctx, cur: mixc(cur, np.maximum(smoothstep(.30, .12, ctx.uv[:, 0]) * .5, smoothstep(.1, -.7, ctx.nrm[:, 0] * np.where(R.art(ctx.pos)[0] >= cx, 1, -1)) * .8), DG), shade=.2), 'arm', n=44, rows=22)
    T_.hand((X(662), 12, 526), (X(676), 18, 604), s=.98, thin=.94, sk=SKIN, dark='#e0a184')
    # ---------- 运动裤：两侧一条白 ----------
    LG = [(604, 560, 43, 0, 49, 55), (632, 561.5, 41, -2, 46, 51), (662, 563, 38.6, -6, 42.5, 46.5), (692, 564.6, 36.4, -10, 40, 43.5), (712, 566.4, 36, -12.5, 39, 42), (732, 567.8, 35, -15, 37.5, 41), (752, 569, 34.4, -17.5, 36.5, 39.5), (772, 570, 34.3, -20, 36, 39), (792, 570.8, 34.2, -22, 35.5, 38.5), (812, 572, 33, -22.8, 34, 37), (832, 573, 31.4, -23.2, 32.5, 35), (852, 574.4, 31.8, -23.5, 33, 35), (868, 575, 34, -23.5, 35, 37), (878, 574.6, 33.4, -23.5, 34, 37), (889, 575.2, 30.8, -23.5, 32.5, 35), (898, 575.6, 31, -23.5, 33.5, 36), (907, 576, 30.6, -23.5, 33.5, 36)]
    PM = F.pic(GR, DG, '#7fbca5', parts=('pelvis', 'leg'), no=(WH, '#d3e6e0', SKIN), tol=.16, edge=3.4, hi=(.34, .54), mask=g.both([(592, 500), (615, 500), (615, 925), (594, 925), (590, 800), (589, 700)]) + g.both([(523, 732), (538, 732), (541, 774), (525, 774)]) + g.both([(572, 728), (584, 728), (584, 746), (574, 746)]) + g.both([(590, 500), (615, 500), (615, 925), (592, 925), (588, 800), (586, 700)], 'B')); ly, ld = [r[0] for r in LG], [r[3] for r in LG]

    def side(ctx, cur):
        x, d, y = R.art(ctx.pos); o_ = ctx.nrm[:, 0] * np.where(x >= cx, 1, -1); s_ = np.abs(d - np.interp(y, [520] + ly, [0] + ld) - 3.5); ok = smoothstep(.1, .3, o_); st = smoothstep(9.3, 8.7, s_) * ok; o = mixc(cur, st, WH); o = mixc(o, st * np.maximum(smoothstep(3, 0, np.abs(y - 722 - d * .2)) * .5, smoothstep(530, 518, y) * .8), WD); return lines(o, [(s_ - 9.6, ok)], al=.85)
    PM.layers += [R.band('y', 500, 529, '#4f8a79', soft=3, alpha=.6), ln('F', [(511.5, 524), (511.5, 572)], 1.1, taper=.2), ln('B', [(511.5, 524), (511.5, 572)], 1.1, taper=.2), ln('F', [(600, 520), (594, 536), (586, 548)], 1.3, both=True, taper=.5), side]
    trousers(g, PM, LG, (850, 17), PL=[(490, 78, 55, 57, 2.35), (502, 81, 56, 60, 2.35), (522, 86, 57, 63, 2.35), (540, 88.5, 57, 64, 2.35), (556, 90, 55.5, 62.5, 2.35), (568, 90.5, 53.5, 60, 2.35)])
    kicks(g, (X(574.5), -22), 22, -57, 88, 'run')
    for p in c.P.parts:
        n_ = p.name.rsplit('_r', 1)[0]; p.clean = p.wmode != 'hand'
        if n_ in ('jacket', 'sleeve', 'collar', 'ribhem', 'cuff', 'pelvis', 'leg', 'zip', 'zipv', 'welt', 'slider', 'pull'): p.ink = rgb('#1c443c')
        if n_.startswith(('boot', 'lace', 'bow', 'lknot')): p.ink = rgb('#4a3036')
        if n_ in ('jacket', 'sleeve'): x, d, y = R.art(np.asarray(p.v)); e = np.abs(x - cx); p.line = p.line * (np.maximum(smoothstep(86, 74, e), smoothstep(290, 330, y)) if n_ == 'jacket' else np.maximum(smoothstep(88, 97, e), smoothstep(290, 320, y)))
    return g.done()
