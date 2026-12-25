# 第零岛船长 Polly。正面量眉眼和胡须，侧面量发顶、立领、靴子，后开衩按背面量。
import os
import numpy as np
from kit import facehd
from kit.base import rgb, smoothstep
from kit.cast import Cast
from kit.locks import Hair
from people.scientist import G, clean, armseam, vshirt
from people.fit_champ import Tails, limp

SK, TAN = '#efc19d', '#b87f63'
COAT, SHADE, INK = '#534c48', '#393235', '#241e21'
WINE, RED, BRASS = '#673337', '#833d3c', '#af9270'
PANTS, BOOT = '#302e2d', '#413b38'


def head(g):
    c, R, F, cx = g.c, g.R, g.F, g.cx
    load = facehd._load

    def profile(path):
        if os.path.basename(path) != 'leader_s.png':
            return load(path)
        a = load(os.path.join(facehd.DIR, 'leader_h_s.png'))
        y, x = np.ogrid[:1045, :2048]
        border = np.interp(y, [0, 540, 700, 874, 985, 1045], [1380, 1540, 1640, 1672, 1686, 1700])
        a[:1045][x >= border] = 1
        a[:1045][(x < border) & (x > border-123), :3] = rgb(SK)
        return a

    facehd._load = profile
    try:
        c.face_hd(eyes=((795, 1196), (1246, 1196)), chin=1984, dx=22.7, s_eye=1130, s_chin=1890)
    finally:
        facehd._load = load
    # 颌角被胡子盖住，单独量宽度。露出的嘴唇保留原画的表情。
    jaw = [(90, 48), (123, 46), (143, 44), (162, 42), (179, 39), (188, 36), (196, 28),
           (205, 17), (212, 9), (215, 2)]
    c._rows = [(y, np.interp(y, *np.array(jaw).T), f-3*smoothstep(190, 207, y), b, sq, bump, sg)
               for y, w, f, b, sq, bump, sg in c._rows]
    # 浓眉与鼻影把原画的肤色区分成几块。按颊线圈出连续的五官取样区。
    fh = c.fh
    v, u = np.ogrid[:fh.A.shape[0], :fh.A.shape[1]]
    width = np.interp(v, [365, 450, 540, 601, 685, 756, 798, 832, 870, 913, 940],
                      [142, 184, 211, 221, 209, 181, 161, 152, 123, 70, 0])
    fh.m = (np.abs(u-fh.cu) < width) & (v > 361)
    fh.col = np.median(fh.A[fh.m], axis=0)
    c._face = facehd.paint(c, fh)
    c.ear_pts = [(x*900/512, y*900/512) for x, y in [
        (225, 250), (211, 254), (199, 266), (193, 286), (198, 306), (215, 334),
        (229, 345), (244, 342), (250, 323), (249, 294), (242, 264)]]
    c.egg(crown=58, hw=54, f=61, b=55, mid=114)
    h = Hair(c, [(52, 5, 11, 18), (56, 21, 32, 32), (62, 36, 49, 49), (69, 46, 59, 61),
                 (79, 54, 72, 63), (89, 56, 73, 65), (104, 56, 67, 64), (123, 55, 62, 62),
                 (137, 52, 59, 57), (148, 48, 56, 50), (165, 44, 51, 43), (180, 38, 45, 36)],
             light='#55443c', dark='#382b29', ink='#241b1b')
    c.hair_hd((490, 77), fit=False, nape=177)
    c.head(extra=[h.sideburn([(606, 335), (556, 457), (533, 544), (529, 673), (478, 611), (456, 465)])])
    # 鼻尖已有原画的线，只给脸的外沿保留描边。
    face = c.P.parts[-1]
    x, d, y = R.art(np.asarray(face.v))
    face.line = .4*smoothstep(8, 17, abs(x-cx))
    c.ears(cy=154, k=1, fwd=6)
    h.tuck(140, 172, amt=8)
    edge = [(0, 100), (14, 97), (29, 96), (44, 98), (54, 107), (62, 124), (69, 147, -2),
            (75, 135), (87, 135), (98, 139), (106, 154), (115, 167), (124, 176, .5),
            (133, 169), (141, 176, 1), (148, 172), (155, 176, 1), (166, 172), (180, 176)]
    h.mass([('t' if o else 'v', 'A', a, y, *o)
            for a, y, *o in edge + [(-a, y, *o) for a, y, *o in edge[-2:0:-1]]], crown=(0, -9))
    # 前额垂下一绺，发旋偏左，两侧顺着鬓角向后扫。
    h.flick('curl', [(4, 53, 84), (13, 68, 89), (19, 71, 101), (20, 65, 115)], 13, 11, root=.8)
    for i, (a, b, z) in enumerate([(-22, -6, 42), (-7, 26, 47), (14, 50, 64), (-31, -37, 54)]):
        h.flick('crown'+str(i), [(a, 7, 78), (a*.58+b*.42, 10, z+14), (b, -5+i*7, z)], 33, 33, root=.78)
    # 在整块发壳上顺着后梳的方向起伏，鬓角和后脑之间连成一片。
    for part in c.P.parts:
        if part.name != 'hair_top':
            continue
        x, d, y = R.art(np.asarray(part.v))
        a = np.abs(x-cx)
        side = smoothstep(34, 53, a)*smoothstep(139, 103, y)*smoothstep(55, 83, y)
        wave = np.maximum(np.sin((y+.28*d)*.36+.8*np.sign(x-cx)), 0)**3
        x += np.sign(x-cx)*side*(.6+3.5*wave)
        back = smoothstep(-34, -62, d)*smoothstep(69, 100, y)*smoothstep(139, 107, y)
        d -= side*wave*7 + back*(1+4*np.maximum(np.sin(.20*y-.12*a), 0)**2)
        y -= side*wave*1.6
        part.v = R.P(np.stack([x, d, y], 1))
    for i, (x, y, z, d) in enumerate([(-45, 90, 81, -31), (-49, 111, 104, -27),
                                       (46, 80, 70, -26), (49, 105, 100, -31)]):
        h.flick('sweep'+str(i), [(x*.76, 24, y), (x*1.08, -3, y-4), (np.sign(x)*63, d, z)], 26, 24, root=.85)
    beard(g)


def beard(g):
    # 沿下颌从下巴中央经过颊侧到鬓角。每一站记录顶缘、下缘和向外的方向。
    c, F, R, cx = g.c, g.F, g.R, g.cx
    stations = [
        ((0, 55, 194), (0, 51, 216.5), (0, 1)), ((5, 55, 196), (6, 50, 217), (.3, 1)),
        ((11, 51, 203), (11, 46, 215), (.5, 1)), ((15, 51, 201), (17, 42, 210), (.65, 1)),
        ((22, 48, 194), (24, 35, 205), (.8, 1)), ((27, 44, 187), (31, 24, 200), (1, .6)),
        ((31, 39, 188), (36, 14, 195), (1, .45)), ((36, 32, 180), (39, 6, 191), (1, .25)),
        ((39, 25, 176), (40, 0, 188), (1, .12)), ((41, 21, 166), (41, -8, 187), (1, 0)),
        ((43, 16, 157), (42, -8, 181), (1, 0)), ((43, 13, 139), (43, 3, 153), (1, 0))]
    def fiber(ctx, cur):
        x, d, y = R.art(ctx.pos)
        t = abs(x-cx)+.3*(y-190)+d*.45
        k = np.sin(t*2.1)*np.sin(y*.57+t*.2)+.5*np.cos(t*1.3+y*.2)
        return cur*(1+.08*k[:, None])
    mat = c.flat('#59463a', fiber, shade=.23)
    rr = []
    for a, b, (nx, nd) in stations:
        def p(t, lift):
            return np.array(a)*(1-t)+np.array(b)*t+[cx+nx*lift, nd*lift, 0]
        rr.append([p(0,-5), p(0,1), p(.19,3), p(.55,3.8), p(.91,3), p(1,1), p(1,-5), p(.5,-8)])
    F.add(R.loft('beard', rr, mat, cap1=True, dense=3, line=.34), 'head', both=True)
    front = [(0, 176), (8, 173.8), (17, 174.5), (22, 176), (27, 184), (29, 193), (24, 196),
             (22, 185), (19, 180), (12, 180), (9, 179.4), (6, 180.2), (2, 179)]
    F.patch('moustache', [(cx+x, y) for x, y in front], 2.2, ('face',), mat, 'head',
            grid=2, rnd=1, bev=.7, puff=1, dense=3, line=.23)


def coat(g):
    c, F, R, X, cx = g.c, g.F, g.R, g.X, g.cx
    rows = [(211, 35, 23, 51, 2), (223, 57, 33, 58, 2), (235, 85, 42, 63, 2.1),
            (247, 109, 50, 70, 2.15), (260, 115, 55, 75, 2.15), (282, 112, 62, 79, 2.2),
            (310, 105, 71, 80, 2.25), (342, 99, 78, 77, 2.3), (380, 94, 81, 71, 2.35),
            (413, 90, 80, 66, 2.35), (429, 92, 81, 68, 2.35), (444, 89, 81, 69, 2.4),
            (470, 96, 83, 74, 2.4), (500, 104, 86, 80, 2.4), (544, 112, 90, 87, 2.35),
            (590, 121, 96, 94, 2.3), (650, 133, 103, 101, 2.3), (710, 144, 109, 106, 2.3),
            (741, 149, 114, 109, 2.3)]
    op = [(210, 31), (237, 39), (266, 41), (320, 39), (394, 38), (455, 42),
          (519, 51), (587, 61), (674, 72), (775, 81)]
    def tilt(d, y):
        return smoothstep(490, 741, y)*np.interp(d, [-109, -60, 0, 60, 100], [6, -4, -15, 0, 28])
    g.top(rows)
    c.neck(r=29, to=310, chest=53, up=45)
    neck = c.P.parts[-1]
    neck.skin.layers.extend([R.line('F', g.q([(546, 248), (531, 251), (519, 258)]), '#9d644e', 1.5, both=True),
                             R.line('F', g.q([(535, 216), (529, 237), (523, 249)]), '#b57758', 1.25, both=True)])
    tail = Tails(g, rows, op, [(211, 0), (576, 0), (610, 2), (755, 11)], tilt, th=3.8, n=17)
    def edges(ctx, cur):
        x, d, y = R.art(ctx.pos)
        a = np.abs(x-cx)
        e = np.where(d>0, a-np.interp(y, *np.array(op).T), np.where(y>582, a-(y-576)*.06, 90))
        e = np.minimum(e, 741+tilt(d, 741)-y)
        color = np.where(((d>0)&(y>356)|(d<0)&(y>575))[:, None], rgb(WINE), rgb(COAT))
        m = np.where((e<7)[:, None], color, cur)
        return np.where(((e<1.2)|(np.abs(e-7)<.8))[:, None], rgb(INK), m)
    mask = g.both([(539, 223), (603, 223), (603, 362), (540, 405)])
    mask += g.both([(548, 382), (623, 382), (623, 543), (548, 543)])
    mask += [('B', [(438, 415), (587, 415), (587, 467), (438, 467)])]
    m = F.pic(COAT, SHADE, parts=('greatcoat',), views='FB', no=(RED, PANTS, SK), mask=mask, tol=.13)
    m.layers += [edges,
                 R.line('B', g.q([(407, 300), (454, 295), (512, 293), (569, 295), (616, 300)]), INK, 1.65, taper=.04),
                 R.line('B', g.q([(407, 304), (454, 299), (512, 297), (569, 299), (616, 304)]), SHADE, 1.25, taper=.04),
                 R.line('B', [(cx, 235), (cx, 579)], INK, 1.2),
                 R.line('B', g.q([(550, 309), (562, 438), (585, 597), (611, 730)]), INK, 1, both=True),
                 R.line('F', g.q([(585, 362), (582, 433), (606, 591)]), INK, 1, both=True)]
    # 后摆开衩，两边各跟一条腿。外布和里衬使用同一套三角形，反向着色。
    # 抬腿时两层的骨骼权重完全相同，远看减面也不会把内层翻到外面。
    levels = [212, 218, 223, 230, 237, 243, 250, 258, 269, 281, 294, 310, 324,
              340, 358, 380, 398, 413, 429, 442, 463, 489, 518, 541, 558, 578,
              597, 620, 651, 687, 720, 741]
    rings = []
    for y in levels:
        points, normal = tail.ring(y)
        # 前襟向内折边藏住衬衣边缘，后中线的两片布对接。
        rings.append(np.vstack([points[0]-normal[0]*4, points]))
    outer = R.loft('greatcoat', rings, m, closed=False, line=.51)
    n = tail.n+1
    if np.mean(np.sum(outer.v[:, :2]*outer.n[:, :2], axis=1)) < 0:
        outer.f = np.asarray(outer.f)[:, ::-1]
        outer.n = -outer.n
    seam = np.arange(n-1, levels.index(578)*n, n)
    outer.n[seam] = [0, 1, 0]
    F.add(outer, 'coat', both=True)
    start = levels.index(442)
    lining_part = R.loft('lining', rings[start:], c.flat('#592a30'), closed=False, line=0, dense=.55)
    faces = np.asarray(outer.f)
    lining_part.f = faces[faces.min(axis=1) >= start*n, ::-1]-start*n
    lining_part.n = -np.asarray(outer.n)[start*n:].copy()
    F.add(lining_part, 'coat', both=True)
    shirt = F.pic(RED, '#602a2d', parts=('shirt',), no=(COAT, SK), views='F')
    vshirt(g, [(230, 6), (298, 10), (410, 13), (471, 16)],
           [(0, 293), (6, 280), (10, 266), (27, 262), (41, 254), (55, 247)], 471, shirt, half=57)
    # 翻起的领座，内侧为酒红色，后片沿脖子向外展开。
    stations = [((43, 55, 265), (85, 39, 222)), ((37, 43, 251), (67, 17, 207)),
                ((36, 14, 236), (52, -14, 193)), ((36, -20, 225), (45, -41, 182)),
                ((24, -43, 224), (28, -58, 174)), ((0, -57, 226), (0, -62, 169))]
    rr = []
    for a, b in stations:
        def p(t, lift):
            base = np.array(a)*(1-t)+np.array(b)*t
            v = np.array([b[0], b[1]-20, 0])
            return base + [cx, 0, 0] + lift*v/np.linalg.norm(v)
        rr.append([p(0, -2), p(.25, -2), p(.86, -2), p(.98, -2), p(1, -.4), p(.98, 2), p(.56, 3), p(0, 2)])
    def lining(ctx, cur):
        x, d, y = R.art(ctx.pos)
        nx, nd, nz = ctx.nrm.T
        inside = (nx*(x-cx)-nd*(d-20)) < 0
        edge = ctx.uv[:, 1]
        color = np.where((inside & (edge<.41))[:, None], rgb(WINE), cur)
        return np.where(((edge>.415)&(edge<.51))[:, None], rgb('#352a2c'), color)
    F.add(R.loft('stand', rr, c.flat(COAT, lining), cap0=True, line=.51), 'chest', both=True)
    # 驳头、胸前嵌线、斜插袋、后腰调节带。
    def patch(name, outline, t, col, on=('greatcoat',), ang=0, both=True):
        F._bvh = {}
        F.patch(name, g.q(outline), t, on, c.flat(col, R.line('B' if ang else 'F', g.q(outline+[outline[0]]),
                INK, 1.7, both=both, smooth=False, taper=.02)), 'coat', ang=ang, both=both, grid=5, rnd=1.4, line=.38)
    patch('lapel', [(553, 259), (594, 282), (554, 389), (550, 382)], 3.2, COAT)
    patch('lapel_in', [(555, 265), (587, 284), (554, 373)], 1.5, WINE, ('lapel',))
    patch('welt', [(582, 322), (610, 320), (610, 325), (580, 327)], 1.7, COAT)
    patch('pocket', [(590, 482), (617, 502), (621, 523), (591, 501)], 3, COAT)
    patch('adjust', [(454, 445), (460, 434), (562, 434), (570, 445), (564, 456), (460, 456)],
          3.2, COAT, on=('greatcoat', 'greatcoat_r'), ang=180, both=False)
    F._bvh = {}
    g.button('back_stud', X(555), 445, ('adjust',), 5.1, 2.6, BRASS, INK, 'coat', ang=180, both=True)
    for i, (x, y) in enumerate([(563, 398), (568, 448), (575, 500)]):
        g.button('brass'+str(i), X(1023-x), y, ('greatcoat_r',), 5.7, 3, BRASS, INK, 'coat')
        patch('buttonhole'+str(i), [(x-6, y), (x+6, y-2), (x+6, y+1), (x-6, y+3)], .8, INK, both=False)


def arms(g):
    c, F, X, R = g.c, g.F, g.X, g.R
    st = [((608, 245), (605, 304), -12, 27), ((626, 250), (606, 324), -14, 36),
          ((634, 262), (605, 350), -15, 40), ((643, 290), (605, 366), -14, 43),
          ((648, 317), (607, 382), -14, 42), ((653, 330), (612, 396), -13, 42),
          ((657, 354), (616, 407), -10, 41), ((667, 389), (616, 420), -6, 40),
          ((672, 408), (621, 432), -2, 38), ((675, 432), (624, 454), 6, 37),
          ((682, 458), (631, 476), 15, 36), ((687, 486), (636, 503), 25, 34),
          ((687, 500), (641, 516), 29, 31)]
    m = F.pic(COAT, SHADE, parts=('sleeve',), no=(SK, WINE), tol=.15, views='FB')
    m.layers.append(armseam(g, INK, y1=369))
    F.tube('sleeve', g.S(st), m, 'sleeve', cap0=True, rows=38, n=32)
    # 袖头按侧图用酒红布，中段压一根皮带，外侧一颗小扣。
    def cuff(name, color, profile):
        rings = [((686+o+t*.18, 480+t), (634-o+t*.18, 492+t), 24+t*.26, 34+o) for t, o in profile]
        F.tube(name, g.S(rings), c.flat(color), 'arm', n=28, cap1=True, line=.38)
    cuff('cuff', WINE, [(0,-3), (1,2), (6,2), (36,1), (39,1), (39,-6)])
    cuff('strap', COAT, [(6,1), (7,4), (9,4), (24,4), (26,3), (26,0)])
    g.button('cuff_stud', g.cx-28, 495, ('strap',), 3.8, 2, BRASS, INK, 'arm', ang=90, both=True)
    g.T.hand((X(667), 31, 519), (X(664), 44, 607), s=.97, curl=.62, thin=1.01, sk=SK, dark='#d39a7a')
    for p in c.P.parts:
        if p.name.startswith(('hand', 'finger', 'thumb')):
            x, d, y = R.art(np.asarray(p.v))
            u, v = abs(x-g.cx)-155, d-31-.15*(y-519)
            a = .56*smoothstep(517, 562, y)
            x += np.sign(x-g.cx)*((np.cos(a)-1)*u-np.sin(a)*v)
            d += np.sin(a)*u+(np.cos(a)-1)*v
            p.v = R.P(np.stack([x, d, y], 1))
            nx, nd, nz = np.asarray(p.n).T
            s = np.sign(x-g.cx)
            p.n = np.stack([nx*np.cos(a)+s*nd*np.sin(a), nd*np.cos(a)-s*nx*np.sin(a), nz], 1)
    ep = [g.above(('greatcoat', 'sleeve'), X(x), -9, 2) for x in (624, 613, 595, 584, 573, 566)]
    F.strip('epaulette', [p for p, n in ep], [17, 17, 17, 17, 15, 8], 3.8, c.flat(COAT), 'sleeve',
            out=[tuple(n) for p, n in ep], n=16, line=.45)
    p, n = g.above(('epaulette',), X(578), -9, 1)
    g.T.blob('stud', p, (5.3, 5.3, 2.5), c.flat(BRASS), 'sleeve', both=True)


def lower(g):
    c, F, T, X, R = g.c, g.F, g.T, g.X, g.R
    pelvis = [(456, 76, 63, 52, 2.4), (477, 80, 64, 54, 2.4), (511, 89, 66, 59, 2.4),
              (543, 94, 63, 63, 2.4), (568, 95, 57, 60, 2.4)]
    leg = [(585, 563, 47, 1, 55), (621, 571, 43, 0, 52), (662, 578, 40, 0, 50),
           (703, 581, 38, -1, 46), (729, 582, 39, -2, 46), (743, 583, 37, -5, 44),
           (780, 583, 40, -10, 48), (793, 585, 43, -14, 48), (805, 585, 39, -16, 45),
           (816, 586, 36, -17, 40), (824, 586, 31, -18, 36)]
    m = F.pic(PANTS, '#211f20', parts=('pelvis', 'leg'), no=(WINE, COAT, BOOT), tol=.14,
              mask=[('F', [(411, 448), (613, 448), (613, 546), (411, 546)])])
    F.pants(m, pelvis, [(y, X(x), w, d, r, r) for y, x, w, d, r in leg], 570, end=5)
    g.top(pelvis)
    # 腰间两条皮带各自绕胯。第二条斜着穿过第一条的下沿。
    for i, (y, k, x) in enumerate([(469, 0, 0), (507, .32, -10)]):
        def mark(ctx, cur, y=y, k=k):
            u, d, v = R.art(ctx.pos)
            return np.where((abs(v-y+k*(u-g.cx))>9)[:, None], rgb('#392821'), cur)
        T.girdle('belt'+str(i), c.flat('#795844', mark), lambda u, d: y-k*(u-g.cx), 12, t=5, mode='coat')
        o = T.on_girdle(g.cx+x, 6)
        T.frame('buckle'+str(i), o, (1, 0, -k), (-k, 0, -1), 17, 13, 2.3, '#b6a48d', 'coat', bar=False)
        F.strip('pin'+str(i), [o+[-17, 2, 17*k], o+[-11, 3, 11*k], o+[-4, 3, 4*k]],
                3, 2.5, c.flat(BRASS), 'coat', n=6, both=False)
        a = T.on_girdle(g.cx+27, 5)
        F.strip('keeper'+str(i), [a+[-k*12, 0, -12], a+[0, 1, 0], a+[k*12, 0, 12]],
                6, 3, c.flat('#805f46'), 'coat', n=7, both=False)
    leather = F.pic(BOOT, '#282528', parts=('boot',), tol=.15, no=(PANTS,), views='FB')
    pt = F.boot(leather, c.flat('#272327'), (X(586), -19, -19), 32,
                [(814,-55), (846,-52), (892,-49), (901,-51), (911,-49), (939,-56), (966,-56)],
                [(18,814), (15,844), (11,894), (16,906), (14,912), (25,922), (36,931),
                 (51,940), (73,945), (81,951), (84,966)],
                [(-58,0,0), (-57,10,0), (-46,21,0), (-31,26,0), (-9,24,0), (10,24,1),
                 (25,27,2), (47,31,3), (67,29,3), (81,20,1), (86,0,0)],
                [(-58,958,976), (-20,960,978), (-15,961,971), (0,963,973),
                 (20,966,978), (43,969,981), (68,968,980), (86,962,975)], (26,2.35),
                [966,960,955,950,946,942,939,934,928,922,917,911,906,900,893,872,850,833,814], n=36)
    a = np.linspace(0, np.pi*2, 34, endpoint=False)
    rings = [np.stack([X(586)+w*np.sin(a), -18+(w+7)*np.cos(a), y+3*np.cos(a)], 1)
             for w, y in [(27,815), (35,813), (35,820), (34,842), (33,847), (23,846)]]
    F.add(R.loft('turnover', rings, c.flat('#484039'), line=.5), 'foot', both=True)
    # 交叉靴带和鞋面横袢。
    for i in range(6):
        y = 852 + i*11
        for s in (-1, 1):
            path = [pt(np.interp(y+t, [845,893,904,913], [15,12,16,16])+h, s*u, y+t)[0]
                    for t, u, h in [(0,-9,0), (5,0,2), (10,9,0)]]
            F.strip('lace%d_%d' % (i,s), path, 2, 1.6, c.flat('#1d191a'), 'foot', n=6, line=.15)
    F.strip('boot_strap', [pt(u, v, y)[0] for u, v, y in [(13,-23,936), (23,-20,928),
            (30,-12,925), (33,0,925), (30,12,925), (23,20,928), (13,23,936)]],
            11, 3, c.flat('#604838'), 'foot', n=18, out=(0, .6, -.8))
    T.blob('boot_stud', pt(23, -22, 929)[0], (3, 3, 4), c.flat(BRASS), 'foot', both=True)


def build():
    c = Cast('leader', tex=int(os.environ.get('ECHO_TEX', 2048)), side=510)
    c.skin(SK, TAN)
    c.body(chin=214, eye=141, hw=44, hd=0, sh=(617, -14, 275), el=(645, -7, 403),
           wr=(667, 31, 519), tip=(664, 44, 607), hip=(562, 560), knee=(582, -2, 726),
           ankle=(586, -19, 910), waist=449, crotch=570, nb=237, rarm=28, rleg=43, gait=.74)
    g = G(c)
    head(g)
    coat(g)
    arms(g)
    lower(g)
    limp(c.P.body)
    for p in c.P.parts:
        if not np.isfinite(p.v).all() or not np.isfinite(p.n).all():
            raise ValueError('零件落点无效 ' + p.name)
    clean(c, 'greatcoat', 'lining', 'stand', 'lapel', 'neck', 'sleeve', 'leg', 'pelvis', 'beard', 'boot', 'shirt')
    return g.done()
