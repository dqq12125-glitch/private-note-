# 守卫 Hugo。以正面的立领、袖口和手势为准，背面留开衩，长靴按侧面量。
import os
import math
import numpy as np
from kit.cast import Cast
from kit.base import F32, Skin, rgb, smoothstep
from kit.locks import Hair
from kit.fine import pch
from kit import facehd
from people.scientist import G, clean, armseam
from people.fit_champ import Tails, limp

BLUE, DARK, INK = '#48648e', '#2d4064', '#1d2941'
GOLD, SHADE, SKIN = '#e3c38b', '#997047', '#ffd7b4'
TROUSER, LEATHER = '#343d51', '#403d3a'


def face(c):
    # 正脸高清图切在下巴上方约十像素，按上身图的下颌线补齐。
    load = facehd._load

    def portrait(path):
        if os.path.basename(path) == 'guard_s.png':
            # 从戴帽侧面取鼻梁以下，沿额头弧线剔除帽檐。
            a = load(os.path.join(facehd.DIR, 'guard_h_s.png'))
            y, x = np.ogrid[:1150, :2048]
            u = np.interp(y / 2.048, [0, 300, 358, 425, 484, 515, 540, 562],
                          [350, 670, 726, 762, 783, 787, 785, 780]) * 2.048
            a[:1150][x > u] = 1
            a[:1150][(x <= u) & (x > u - 190), :3] = rgb(SKIN)
            return a
        a = load(path)
        if os.path.basename(path) != 'guard.png':
            return a
        b = np.ones((2192, 2048, 4), a.dtype)
        b[:2010] = a[:2010]
        y, x = np.ogrid[2010:2192, :2048]
        w = np.interp(y, [2010, 2040, 2070, 2095, 2114, 2124, 2130], [202, 166, 128, 93, 60, 35, 0])
        b[2010:][np.abs(x - 1027) < w, :3] = np.median(a[1990:2010, 980:1070, :3], (0, 1))
        return b

    facehd._load = portrait
    try:
        c.face_hd(eyes=((762, 1388), (1291, 1386)), chin=2130, dx=25.7, s_eye=1286, s_chin=1886)
    finally:
        facehd._load = load
    c.ear_pts = [(u * .9, v * .9) for u, v in [
        (436, 566), (417, 568), (394, 590), (383, 621), (382, 653), (395, 684),
        (422, 720), (445, 738), (464, 741), (484, 733), (496, 694), (492, 645), (468, 586)]]
    c.egg(crown=73, hw=55, f=59, b=52, mid=132)
    # 帽圈以下只露出两鬓和后颈，后脑勺按侧影逐渐收窄。
    W = [(100, 54, 56, 54), (122, 59, 60, 60), (134, 60, 59, 60), (146, 58, 58, 59),
         (158, 54, 54, 58), (166, 51, 51, 55), (176, 48, 48, 47), (184, 43, 46, 40),
         (193, 34, 43, 34), (199, 29, 41, 31)]
    H = Hair(c, W, light='#59463e', dark='#40332f', ink='#241c1b')
    def point(v, u, y):
        a, b = H.xy(v, u, y)
        return c.cx + a, b
    cut = {'F': [(0, 530), (500, 552), (1000, 530)], 'S': [(0, 570), (530, 475), (1000, 490)],
           'B': [(0, 540), (260, 563), (500, 602), (740, 563), (1000, 540)]}
    c.hair_hd((455, 141), fit=False, nape=197,
              sub={v: [[point(v, *p) for p in pts + [(1100, -100), (-100, -100)]]] for v, pts in cut.items()},
              seeds={v: point(v, u, y) for v, u, y in [('F', 215, 583), ('S', 310, 614), ('B', 500, 711)]})
    H.light = rgb('#59463e')
    c.head(extra=[H.sideburn([(610, 457), (584, 528), (542, 581), (516, 670), (466, 581), (421, 554), (375, 589), (366, 654), (409, 712), (349, 776), (241, 809), (218, 500), (428, 460)]),
                  c.R.area('F', [(c.cx + x, y) for x, y in [(-55, 116), (55, 116), (52, 142), (25, 149), (0, 148), (-30, 147), (-53, 141)]],
                           '#cb805e', alpha=.31, soft=1.5)])
    c.ears(cy=172, k=.84, fwd=11)
    H.tuck(151, 190, amt=10)
    edge = [(0, 107), (28, 109), (51, 111), (64, 121), (72, 146, -1.5), (78, 144),
            (85, 148), (94, 149), (104, 157), (111, 176), (117, 184), (125, 189),
            (136, 195, .5), (144, 191), (150, 194, .7), (156, 191), (163, 194, .5), (170, 191), (180, 193, .5)]
    E = [('t' if o else 'v', 'A', a, y, *o) for a, y, *o in edge]
    H.mass(E + [(k, v, -a, y, *o) for k, v, a, y, *o in E[-2:0:-1]], crown=(0, 1), rows=12, low=4)


def peakcap(c, F, T_, D0=1, BW=62, BL=66):
    """大檐帽：帽圈（前高后低）→ 帽顶往外翻（前面高、两边和后面低）→ 顶面像个软垫，前高后低；前面黑帽檐、帽圈上一道黑帽带、两边金扣、帽顶前面一块金帽徽。
    D0 帽圈中心往前多少；BW / BL 帽圈半宽 / 半长"""
    R, cx = c.R, c.cx; n = 80; th = np.linspace(0, 2 * np.pi, n, endpoint=False); s, co = np.sin(th), np.cos(th); a = np.degrees(np.abs((th + np.pi) % (2 * np.pi) - np.pi))
    ring = lambda w, l, y: np.stack([cx + w * s, D0 + l * co, np.broadcast_to(y, s.shape)], 1)
    yb, yt = 126 - 17 * co, 101 - 14 * co                                               # 帽圈下沿（前 109 后 143）、上沿（前 87 后 115）
    CO, DK, LT, edge_ink = rgb('#506f9c'), rgb('#293f65'), rgb('#6084af'), rgb(INK)

    def cloth(ctx, cur):
        up = ctx.nrm[:, 2]; o = cur + (DK - cur) * (smoothstep(-.05, -.7, up) * .6)[:, None]; return (o + (LT - o) * (smoothstep(.35, .95, up) * .4)[:, None]).astype(F32)
    band = [ring(BW - 2.5, BL - 2.5, yb - 1.2), ring(BW, BL, yb), ring(BW + .7, BL + .7, yb - 1.6), ring(BW + .9, BL + .9, yb - 9), ring(BW + .9, BL + .9, yt + 3), ring(BW + .7, BL + .7, yt)]
    F.add(R.loft('cap_band', band, Skin(rgb('#405a82'), cloth, shade=.25), line=.5), 'head')
    # 帽顶外沿为前 44、两边 96、后 115；顶面 = 前高后低的斜面 + 两边往下塌
    yr = pch([(-30, 53), (0, 45), (30, 54), (60, 76), (81, 91), (96, 99), (120, 104), (150, 110), (180, 112), (205, 110)], a, 1); RW = 80.5; RL = np.where(co >= 0, 80.5, 88)
    Rm = np.stack([cx + RW * s, D0 + RL * co, yr], 1); o = np.stack([s / RW, co / RL, 0 * s], 1); o /= np.linalg.norm(o, axis=1, keepdims=True); dn = np.array([0, 0, 1.0])
    yin = lambda x, d: 58 - .20 * (d - D0) + 6 * ((x - cx) / RW) ** 2
    U1 = ring(BW + .9, BL + .9, yt); rr = [ring(BW - .8, BL - .8, yt + 4), U1]
    for t in (.33, .66): rr.append(U1 + (Rm - U1) * t + o * 1.6 * math.sin(math.pi * t))
    rr += [Rm - o * 1.4 + dn * 1.9, Rm + o * .5 + dn * .4, Rm + o * .2 - dn * 1.0, Rm - o * 1.6 - dn * 1.9]; ur = len(rr) - 3
    C2 = np.array([cx, D0 + 2.0]); ye = yr - yin(Rm[:, 0], Rm[:, 1])
    for t in (.14, .3, .48, .66, .82, .94):
        xy = C2 + (Rm[:, :2] - C2) * (1 - t); rr.append(np.stack([xy[:, 0], xy[:, 1], yin(xy[:, 0], xy[:, 1]) + ye * (1 - t) ** 3 - 2.4 * t], 1))
    L = np.concatenate([[0], np.cumsum([np.linalg.norm(q - p, axis=1).mean() for p, q in zip(rr[:-1], rr[1:])])]); L /= L[-1]; u0 = L[ur]

    def crown(ctx, cur):
        o_ = cloth(ctx, cur); u = ctx.uv[:, 0]; k = (smoothstep(.016, .004, np.abs(u - u0)) * .8)[:, None]; return (o_ * (1 - k) + edge_ink * k).astype(F32)
    F.add(R.loft('cap_crown', rr, Skin(CO, crown, shade=.25), cap1=(cx, D0 + 2.0, yin(cx, D0 + 2) - 2.5), line=.55, dense=1.3), 'head')
    # 帽檐往前伸，两侧下弯，左前留一道高光。
    m = 33; bt = np.radians(np.linspace(-82, 82, m)); bs, bc = np.sin(bt), np.cos(bt); e = np.clip(np.cos(bt * 90 / 82), 0, 1); Lv = 36 * e ** 1.48
    oo = np.stack([bs / (BW + 1), bc / (BL + 1), 0 * bs], 1); oo /= np.linalg.norm(oo, axis=1, keepdims=True)
    root = np.stack([cx + (BW + .8) * bs, D0 + (BL + .8) * bc, 106 + 18 * (1 - bc)], 1)

    def vis(t, dz):
        p = root + oo * (Lv * t)[:, None]; p[:, 2] += .59 * Lv * t + 23 * bs ** 2 * e * t - 1.2 * math.sin(math.pi * t) * e + dz; return p
    ts = (0, .25, .5, .75, .92, 1); tp, bo = [vis(t, 0) for t in ts], [vis(t, 2.2 if t < .97 else 1.4) for t in ts[::-1]]; k_ = len(ts); tot = 2 * k_
    V0, V1, V2 = rgb('#363539'), rgb('#b1b0ae'), rgb('#141516')

    def vp(ctx, cur):
        z = ctx.uv[:, 0] * tot; t = np.interp(z, np.arange(k_), ts); dn_ = smoothstep(k_ - .7, k_ - .4, z); v = ctx.uv[:, 1]; hl = (np.exp(-((t - .55) / .2) ** 2) * np.exp(-((v - .438) / .017) ** 2) * .86 + np.exp(-((t - .8) / .08) ** 2) * .25) * (1 - dn_); o_ = V0 + (V1 - V0) * hl[:, None]; return (o_ * (1 - dn_[:, None]) + V2 * dn_[:, None]).astype(F32)
    p = R.loft('cap_visor', tp + bo + [tp[0]], Skin(V0, vp, shade=.15), closed=False, dense=1.4, line=.55); uv = np.asarray(p.uv).copy(); uv[:, 0] = np.repeat(np.arange(tot + 1) / tot, m)[:len(uv)]; p.uv = uv; F.add(p, 'head')
    # 帽带：帽圈前面一道黑的（前 99–107，两边落到 122），两头一颗金扣
    bb = np.radians(np.linspace(-86, 86, 45)); P = np.stack([cx + (BW + 1.3) * np.sin(bb), D0 + (BL + 1.3) * np.cos(bb), 103 + 19 * (1 - np.cos(bb))], 1); N = np.stack([np.sin(bb) / BW, np.cos(bb) / BL, 0 * bb], 1); N /= np.linalg.norm(N, axis=1, keepdims=True)
    F.add(R.ribbon('cap_strap', [tuple(v) for v in P], list(8.0 - 2.0 * np.abs(np.sin(bb))), 1.5, Skin(rgb('#1f2022'), lambda ctx, cur: (cur + (rgb('#5a5e64') - cur) * (smoothstep(.3, .9, ctx.nrm[:, 2] * -.6 - ctx.nrm[:, 1] * .4) * .45)[:, None]).astype(F32), shade=.15), out=[tuple(v) for v in N], n=45, sec=6, line=.4), 'head')
    for sg in (1, -1):
        b_ = math.radians(88); T_.blob('cap_btn' + 'rl'[sg < 0], (cx + sg * (BW + 2.6) * math.sin(b_), D0 + (BL + 2.6) * math.cos(b_), 122.5), (1.5, 3.3, 3.3), c.flat(GOLD, shade=.3), 'head', n=12, line=.35)
    # 星徽的五个尖和五个谷共用一圈。外缘压暗，中间向前拱起。
    a = np.arange(10) * math.pi / 5
    radius = np.tile([15.3, 8.5], 5)
    def star(scale, depth):
        x, y = radius * scale * np.sin(a), -radius * scale * np.cos(a)
        return np.stack([cx + x, 72.7 - .285 * y - .006 * x ** 2 + depth, 83 + y], 1)
    def metal(ctx, cur):
        k = smoothstep(-.7, .7, ctx.nrm[:, 2] - ctx.nrm[:, 0] * .7)
        return (rgb('#b28449') + (rgb('#ffdf91') - rgb('#b28449')) * k[:, None]).astype(F32)
    F.add(R.loft('cap_star', [star(.92, -6), star(1, 1), star(.94, 3), star(.66, 3.7)],
                 c.flat(GOLD, metal, shade=.18), cap1=(cx, 77.7, 83), line=.44, dense=3), 'head')


def build():
    c = Cast('guard', tex=int(os.environ.get('ECHO_TEX', 2048)), side=505)
    c.skin(SKIN, '#df9e80')
    c.body(chin=229, eye=159, hw=47, hd=-2, sh=(606, -13, 279), el=(642, -10, 395),
           wr=(693, 21, 505), tip=(735, 33, 581), hip=(560, 570), knee=(574, -1, 721),
           ankle=(586, -18, 909), waist=447, crotch=579, nb=243, rarm=28, rleg=43)
    g = G(c)
    face(c)
    peakcap(c, g.F, g.T)
    tunic(g)
    arms(g)
    boots(g)
    limp(c.P.body)
    clean(c, 'tunic', 'collar', 'placket', 'sleeve', 'cap_', 'leg', 'pelvis', 'boot', 'neck', 'hipbag', 'breast', 'epaulette', 'braid')
    return g.done()


def tunic(g):
    c, F, R, X = g.c, g.F, g.R, g.X
    # 腰带下的前襟和后开衩分别量。袖窿处略内收，避免摆臂时肩头出尖。
    T = [(229, 30, 26, 39, 2), (237, 43, 34, 46, 2), (246, 60, 40, 48, 2.1),
         (254, 88, 45, 54, 2.15), (265, 103, 49, 60, 2.2), (277, 105, 53, 65, 2.2),
         (304, 100, 60, 70, 2.25), (327, 95, 66, 69, 2.3), (350, 91, 68, 66, 2.3),
         (380, 86, 69, 63, 2.35), (407, 81, 70, 63, 2.35), (419, 83, 73, 65, 2.35),
         (431, 77, 66, 59, 2.4), (447, 75, 64, 57, 2.4), (460, 77, 66, 59, 2.4),
         (470, 86, 70, 64, 2.4), (494, 92, 74, 70, 2.4), (520, 97, 78, 76, 2.4),
         (543, 101, 81, 81, 2.4), (553, 103, 82, 83, 2.4)]
    g.top(T)
    c.neck(r=24, chest=36, up=51, to=278)
    tilt = lambda d, y: smoothstep(465, 553, y) * np.interp(d, [-83, -30, 0, 40, 82], [0, -1, -2, 5, 15])
    def rect(a, b, u, v):
        return [(a, b), (u, b), (u, v), (a, v)]
    mask = g.both(rect(536, 310, 602, 382)) + g.both(rect(550, 461, 619, 548))
    mask += [('F', rect(493, 242, 523, 570)), ('B', rect(494, 213, 529, 568)), ('F', rect(399, 215, 624, 279)),
             ('B', rect(399, 215, 624, 260)),
             ('F', rect(400, 420, 626, 468)), ('B', rect(400, 416, 626, 453))]
    J = F.pic(BLUE, DARK, parts=('tunic',), tol=.16, no=(GOLD, TROUSER, SKIN), mask=mask, edge=2)
    J.layers += [R.line('B', g.q([(512, 236), (512, 490)]), INK, 1, alpha=.8),
                 R.line('F', g.q([(565, 376), (562, 407), (561, 428)]), DARK, .9, both=True)]
    # 躯干闭合，腰下单独翻出两片带里子的衣摆。
    F.coat('tunic', T, J, 229, 453, rows=36, n=68, under=False, mode='coat',
           tilt=lambda d, y: smoothstep(276, 229, y) * np.interp(d, [-40, -15, 0, 26], [-11, -4, 1, 14]))
    tails = Tails(g, T, [(438, 0), (516, 0), (541, 2), (568, 6)],
                  [(438, 0), (491, 0), (553, 10)], tilt, th=3, n=34)
    tails.build('tunic_tail', F.pic(BLUE, DARK, tol=.14, mask=mask, views='FB', no=(GOLD, TROUSER)),
                np.linspace(446, 553, 17), '#283651', inner=6)
    collar(g)
    # 门襟压在中线左侧，最下一粒扣子落在腰带以下。
    F._bvh = {}
    on = ('tunic', 'tunic_tail')
    pl = [(503, 264), (521, 263), (521, 436), (501, 436), (501, 277)]
    F.patch('placket', g.q(pl), 2.1, on, c.flat(BLUE, R.line('F', g.q([(502, 269), (502, 436)]), INK, 1.4, taper=.02)),
            'coat', both=False, grid=8, rnd=1, line=.27)
    F._bvh = {}
    for i, y in enumerate([279, 324, 369, 415, 482]):
        g.button('button%d' % i, X(512.5), y, ('placket',) if i < 4 else ('tunic_tail',),
                 r=5.6, t=3, col=GOLD, dark=SHADE, mode='coat')
    chest = [(541, 320), (591, 320), (590, 371), (586, 375), (546, 375), (542, 372)]
    flap = [(540, 316), (592, 316), (592, 331), (568, 341), (541, 332)]
    lower = [(559, 478), (596, 472), (608, 534), (597, 538), (574, 542), (570, 540)]
    lid = [(558, 474), (597, 467), (601, 483), (590, 496), (562, 491)]
    for name, bag, cover, x, y in [('breast', chest, flap, 568, 330.5), ('hipbag', lower, lid, 589, 485)]:
        F._bvh = {}
        lines = [[(561, 335), (561, 373)], [(574, 336), (573, 372)]] if name == 'breast' else [[(590, 489), (600, 536)]]
        lines.append(bag + [bag[0]])
        mat = c.flat(BLUE, *[R.line('F', g.q(l), INK, 1.15, both=True, alpha=.92, smooth=False, taper=.02) for l in lines], shade=.24)
        F.patch(name, g.q(bag), 2.4, on, mat, 'coat', rnd=2.6, grid=6, puff=.9, line=.43, dense=1.35)
        F._bvh = {}
        F.patch(name + '_lid', g.q(cover), 2.2, (name, 'tunic'), c.flat('#455f85', R.line('F', g.q(cover + [cover[0]]), INK, 1.3, both=True, smooth=False, taper=.02)), 'coat',
                grid=5, rnd=1.2, bev=.85, line=.42)
        F._bvh = {}
        g.button(name + '_stud', X(x), y, (name + '_lid',), r=3.3, t=1.9, col=GOLD, dark=SHADE, both=True, mode='coat')
    belt(g)


def collar(g):
    # 前低后高的立领。蓝布、内衬和金边沿同一组椭圆放样，领口向前分成窄 V。
    c, F, R, cx = g.c, g.F, g.R, g.cx
    a = np.linspace(0, 2 * math.pi, 56, endpoint=False)
    # 下沿跟随肩背的斜面，与上衣留出窄窄的压边。
    base_y = 240 + 5 * np.cos(a) + 13 * np.maximum(np.cos(a), 0) ** 2
    edge = g.T.wrap(base_y, a, 1.8)
    edge[:, 2] += F.tilt(edge[:, 1], base_y)

    def ring(t, off):
        x = (34 + t * 7 + off) * np.sin(a)
        d = (35 + t * 12 + off) * np.cos(a) - 2 * (1-np.cos(a))
        y = 220 + 30 * t + (17 - 3 * t) * np.cos(a)
        top = np.stack([cx + x, d, y], 1)
        bottom = edge + off * np.stack([np.sin(a), np.cos(a), 0*a], 1)
        return top + (bottom - top) * max(t, 0) ** 2.6

    cloth = c.flat('#3f5981', R.band('u', .811, .847, INK, soft=.28), shade=.22)
    F.add(R.loft('collar', [ring(t, s) for t, s in [(.10, -13), (.02, -4), (.04, 0), (.36, 1), (.72, 1),
                                                    (.86, 1), (.96, 1), (1, 0), (1.03, -6)]], cloth, line=.4), 'chest')
    F.add(R.loft('braid', [ring(t, s) for t, s in [(.07, -4), (-.04, -.8), (0, 1), (.2, 1.8), (.25, 1), (.22, 0)]],
                 c.flat(GOLD, shade=.21), line=.28, dense=1.6), 'chest')
    F.strip('braid_edge', [(cx+11, 35.3, 238), (cx+6, 39.8, 244), (cx+4, 45.3, 254), (cx+3.1, 50.4, 263)],
            5.8, 2.5, c.flat(GOLD), 'chest', out=(0, 1, -.4), n=12, both=True, line=.17)


def belt(g):
    c, T, F, R, X = g.c, g.T, g.F, g.R, g.X
    mat = c.flat('#684535', R.band('y', 0, 437, '#38272a', soft=.7), R.band('y', 459, 999, '#362320', soft=.7))
    T.girdle('belt', mat, lambda x, d: 447.5 + d * .025, 12.5, t=4.5, n=64, mode='coat')
    T.frame('buckle', (X(511.5), 71, 449), (1, 0, 0), (0, 0, -1), 17, 13.5, 2.1, GOLD, 'coat', bar=False)
    F.strip('prong', [(X(493), 72, 449), (X(499), 74, 449), (X(506), 73, 449)], 3.2, 2.5, c.flat(GOLD),
            'coat', both=False, n=7)
    F._bvh = {}
    F.patch('belt_tip', g.q([(530, 438), (572, 436), (579, 445), (579, 452), (570, 458), (530, 460)]),
            1.7, ('belt',), c.flat('#724d3a'), 'coat', both=False, rnd=2, grid=4)
    F._bvh = {}
    F.patch('keeper', g.q([(560, 435), (567, 434), (568, 461), (561, 462)]), 2.8, ('belt', 'belt_tip'),
            c.flat('#634131'), 'coat', both=False, rnd=1.3, grid=3)
    for i, x in enumerate([481, 546]):
        p, n = g.seat('hole', X(x), 449, ('belt', 'belt_tip'), .3)
        T.blob('hole%d' % i, p, (1.8, 1, 1.9), c.flat('#291c19'), 'coat', n=8)



def arms(g):
    F, R, T, X, c = g.F, g.R, g.T, g.X, g.c
    st = [((600, 260), (596, 304), -12, 22), ((616, 265), (596, 328), -13, 30),
          ((625, 273), (596, 345), -14, 34), ((635, 304), (598, 363), -15, 36),
          ((648, 338), (604, 384), -14, 36), ((662, 376), (618, 411), -12, 34),
          ((671, 389), (622, 418), -10, 35), ((674, 399), (626, 431), -7, 35),
          ((686, 422), (642, 461), 0, 33), ((700, 453), (653, 485), 9, 32),
          ((712, 480), (665, 507), 17, 31), ((717, 494), (671, 517), 21, 30),
          ((714, 495), (674, 515), 21, 27), ((708, 495), (678, 511), 20, 20)]
    m = F.pic(BLUE, DARK, parts=('sleeve',), no=(SKIN, GOLD, TROUSER), tol=.16,
              mask=g.both([(613, 296), (662, 296), (667, 353), (620, 353)]) +
                   g.both([(640, 443), (714, 443), (714, 492), (640, 492)]))
    m.layers.append(armseam(g, INK, y1=348))
    F.tube('sleeve', g.S(st), m, 'sleeve', n=34, rows=42, cap0=True, cap1=True)
    # 袖口上方的窄金箍顺着袖管斜度绕一圈。
    band = [((701+o+t*.44, 453+t-o*.45), (651-o+t*.44, 481+t+o*.45), 8+t*.3, 32+o)
            for t, o in [(-1, -2), (0, 1.8), (1, 2.2), (5, 2.2), (6, 1.8), (7, -2)]]
    F.tube('cuff_band', g.S(band), c.flat(GOLD), 'arm', n=32, line=.32)
    T.hand((X(693), 20, 504), (X(730), 34, 581), s=.91, curl=.16, thin=1.03, splay=1.35, sk=SKIN, dark='#d89576')
    # 掌心稍微向前转，让食指、中指在正面能分开，转角在袖口内收回。
    for p in c.P.parts:
        if not p.name.startswith(('hand', 'finger', 'thumb')):
            continue
        x, d, y = R.art(np.asarray(p.v))
        sign = np.sign(x - g.cx)
        u = np.abs(x - g.cx) - (X(693) - g.cx) - (y - 504) * .48
        v = d - 20 - (y - 504) * .21
        angle = .68 * smoothstep(503, 553, y)
        cs, sn = np.cos(angle), np.sin(angle)
        x += sign * ((cs - 1) * u - sn * v)
        d += sn * u + (cs - 1) * v
        p.v = R.P(np.stack([x, d, y], 1))
        nx, nd, nz = np.asarray(p.n).T
        p.n = np.stack([cs * nx + sign * sn * nd, cs * nd - sign * sn * nx, nz], 1).astype(F32)
    F._bvh = {}
    ep = [g.above(('tunic', 'sleeve'), X(x), 0, 1.65) for x in (614, 607, 598, 589, 579, 570, 562, 557)]
    F.strip('epaulette', [p for p, n in ep], [14, 14, 14, 14, 14, 13, 11, 6], 3,
            c.flat(BLUE), 'sleeve', out=[tuple(n) for p, n in ep], n=20, sec=8, line=.44)
    F._bvh = {}
    p, n = g.above(('epaulette',), X(569), 0, 1)
    T.blob('ep_stud', p, (5.6, 5, 2.4), c.flat(GOLD), 'sleeve', both=True, n=14, line=.32)
    # 背面图两袖不同，一侧为金盾，另一侧为银灰小条。
    shield = [(-33, 307), (-13, 303), (8, 307), (6, 329), (-12, 343), (-30, 331)]
    F.patch('arm_badge', [(g.cx-d, y) for d, y in shield], 1.8, ('sleeve',),
            c.flat(GOLD, R.line('S', [(g.cx+d, y) for d, y in [(-28, 312), (-13, 309), (3, 312),
                        (1, 327), (-12, 337), (-25, 326), (-28, 312)]], SHADE, 1.25, smooth=False)),
            'sleeve', ang=90, both=False, rnd=1.3, grid=4, line=.4)
    F.patch('arm_tab', [(g.cx+d, y) for d, y in [(-43, 313), (-10, 313), (-9, 323), (-42, 323)]],
            1.6, ('sleeve_r',), c.flat('#b8b9b9'), 'sleeve', ang=-90, both=False, grid=4, line=.38)


def boots(g):
    c, F, X, R = g.c, g.F, g.X, g.R
    m = F.pic(TROUSER, '#20273a', parts=('pelvis', 'leg'), side=lambda x, d, y: d,
              tol=.14, no=(BLUE, LEATHER, SKIN), edge=2.2)
    pelvis = [(493, 81, 58, 59, 2.4), (527, 88, 60, 62, 2.4), (552, 91, 60, 63, 2.4),
              (567, 92, 58, 61, 2.4), (577, 93, 54, 57, 2.35)]
    leg = [(592, 561, 46, 2, 55), (615, 563, 44, 2, 54), (640, 566, 42, 1, 51),
           (675, 569, 39, 1, 48), (702, 573, 37, 0, 45), (720, 574, 38, -1, 45),
           (734, 575, 37, -4, 46), (746, 576, 35, -6, 43), (763, 578, 36, -10, 43),
           (782, 579, 39, -13, 45), (798, 580, 40, -15, 46), (807, 580, 39, -16, 45),
           (817, 581, 33, -16, 39), (821, 581, 29, -16, 35)]
    F.pants(m, pelvis, [(y, X(x), w, d, r, r) for y, x, w, d, r in leg], 579, end=6)
    leather = F.pic(LEATHER, '#272728', '#514f4b', parts=('boot',), tol=.13, no=(TROUSER,),
                    side=F.boot_side(), sdir=F.boot_dir, edge=2.2)
    sole = c.flat('#262426', R.band('y', 958, 965, '#161518'), shade=.24)
    F.boot(leather, sole, (X(586), -18, -18), 21,
           [(804, -53), (834, -51), (887, -48), (897, -50), (907, -47), (932, -50), (965, -52)],
           [(19, 804), (17, 835), (13, 892), (16, 900), (14, 907), (24, 919), (35, 929),
            (48, 936), (64, 941), (72, 945), (76, 953), (77, 965)],
           [(-54, 0, 0), (-52, 9, 0), (-45, 19, 0), (-31, 24, 0), (-7, 23, 0), (10, 23, 1),
            (24, 26, 2), (43, 30, 3), (58, 29, 3), (70, 23, 2), (77, 11, 1), (79, 0, 0)],
           [(-54, 953, 967), (-35, 956, 970), (-15, 958, 971), (-12, 960, 966), (0, 963, 969),
            (15, 967, 977), (39, 970, 981), (64, 967, 979), (79, 962, 974)], (24, 2.25),
           [966, 963, 960, 955, 951, 947, 944, 942, 939, 936, 933, 930, 925, 920, 913, 907,
            902, 896, 890, 880, 860, 842, 826, 810, 804], n=38)
    # 靴筒上宽下窄，裤口内多留一段。
    for p in c.P.parts:
        if p.name.startswith('boot') and 'sole' not in p.name:
            x, d, y = R.art(np.asarray(p.v))
            center = g.cx + np.sign(x-g.cx)*73.5
            k = smoothstep(894, 810, y)
            x += (x-center)*.21*k - np.sign(x-g.cx)*3*k
            p.v = R.P(np.stack([x, d, y], 1))

