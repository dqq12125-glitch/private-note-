# 道场师父三。偏分的冰蓝长发，白呢长衣下露出一截蓝灰色里衬。
import os
import numpy as np
from kit import facehd
from kit.base import F32, rgb, smoothstep, catmull
from kit.cast import Cast
from kit.locks import Hair
from people.scientist import G, clean, armseam, vshirt
from people.fit_champ import Tails, limp

SKIN, SHADOW = '#ffebda', '#d49c90'
WHITE, GREY, TRIM = '#faf9f7', '#c4cad9', '#bcd5e9'
HAIR, LOW, INK = '#daedf7', '#8faec9', '#4d6079'
SHIRT, PANTS = '#e4f3fc', '#80a6c5'


def head(g):
    c, R, F, cx = g.c, g.R, g.F, g.cx
    load = facehd._load

    def portrait(path):
        a = load(path)
        if os.path.basename(path) == 'master3.png':
            # 只用去发图的五官。将浅肤色暂时压入取轮廓的色域，避开发际线。
            m = (a[:, :, 0]-a[:, :, 2] > .057) & (a[:, :, 0] > .87)
            a[m, :3] *= [1, .94, .88]
        return a

    facehd._load = portrait
    try:
        c.face_hd(eyes=((739, 1308), (1295, 1308)), chin=1954, dx=27.2, s_eye=1225, s_chin=1834)
    finally:
        facehd._load = load
    c.egg(crown=61, hw=55, f=64, b=59, mid=124)
    W = [(44, 9, 13, 11), (48, 25, 33, 32), (57, 43, 47, 48), (72, 56, 64, 61),
         (90, 66, 76, 71), (112, 71, 79, 77), (130, 73, 75, 81), (155, 74, 67, 83),
         (176, 77, 64, 85), (201, 83, 54, 93), (226, 92, 43, 104)]
    h = Hair(c, W, light=HAIR, dark=LOW, ink=INK)
    edge = [(16, 91), (20, 103), (26, 114), (33, 124), (43, 134), (49, 144),
            (59, 152), (73, 158), (81, 151), (91, 175), (99, 195), (111, 213),
            (126, 220), (150, 224), (180, 225), (209, 224), (232, 219), (248, 212),
            (258, 193), (268, 176), (282, 153), (295, 157), (309, 148), (318, 139),
            (329, 131), (340, 124), (349, 114), (357, 104), (367, 98)]
    c.head(extra=[R.area('F', [(cx+x, y) for x, y in [(-56, 103), (22, 87), (50, 133), (47, 142),
                 (32, 129), (19, 101), (-13, 142), (-4, 124), (-50, 147)]], SHADOW, alpha=.38, soft=1.4)])
    c.ear_pts = [(x*1.8, y*1.8) for x, y in [(292, 269), (277, 277), (267, 295), (268, 319),
                 (280, 339), (297, 356), (302, 340), (296, 305)]]
    c.ears(cy=164, k=.79, fwd=8)
    h.tuck(144, 181, amt=7)
    # 按高清正头采高光，去掉白底和肤色。发冠由偏右的分缝向两边展开。
    a = facehd.down(load(os.path.join(facehd.DIR, 'master3_h.png'))[:, :, :3], 2)
    def ice(ctx, cur):
        x, d, y = R.art(ctx.pos)
        col = facehd.bil(a, (x-414)*5.12, (y-24)*5.12)
        k = smoothstep(.018, .075, col[:, 2]-col[:, 0])*smoothstep(.32, .63, col[:, 0])
        k *= smoothstep(13, 47, d)
        o = cur+(col-cur)*k[:, None]
        dim = .07*smoothstep(102, 226, y)+.075*np.sin(np.arctan2(x-cx, d)*10)**6
        return (o+(rgb(LOW)-o)*dim[:, None]).astype(F32)
    h.mass([('v', 'A', a, y) for a, y in edge], crown=(6, 0), rows=20, low=4,
           wall=(136, c.flat(LOW)), skin=lambda lip: c.flat(HAIR, ice, shade=.12))

    def lock(name, points, mode='chest', both=True, n=24, sec=10):
        arc = catmull(np.array(points, float), n)
        angle = np.arange(sec)*2*np.pi/sec
        rings = []
        for i, (x, d, y, w, r) in enumerate(arc):
            t = arc[min(n-1, i+1), :3]-arc[max(0, i-1), :3]
            u = np.cross([0, 1, 0], t)
            u /= max(.001, np.linalg.norm(u))
            b = np.cross(t, u)
            b /= max(.001, np.linalg.norm(b))
            rings.append([cx+x, d, y]+np.outer(np.sin(angle)*w, u)+np.outer(np.cos(angle)*r, b))

        def silk(ctx, cur):
            u, v = ctx.uv.T
            x, d, y = R.art(ctx.pos)
            tone = .13+.26*np.sin(np.pi*2*v)**2+.54*smoothstep(.54, .98, u)
            tone += .31*np.sin(v*13+u*.9)**16+.26*np.exp(-((v-.185)/.019)**2)
            if mode == 'chest':
                tone += .32*smoothstep(-116, -64, d)
                tone *= smoothstep(133, 257, y)
                tone += .15*smoothstep(342, 460, y)
            glint = np.exp(-((y-313+8*np.cos(v*58)+11*np.cos(x*.12))/6)**2)*.075
            glint *= .52+.48*np.sin(x*.19+v*17)
            return np.clip(cur+(rgb(LOW)-cur)*tone[:, None]+glint[:, None], 0, 1).astype(F32)
        p = R.loft(name, rings, c.flat(HAIR, silk, shade=.12), cap0=True, cap1=True, line=.41, dense=1.1)
        # 发根嵌入上层，在交叠处收掉描边。
        p.line = .43*smoothstep(137 if mode=='chest' else 88, 242 if mode=='chest' else 129,
                                R.art(np.asarray(p.v))[2])
        p.ink = rgb(INK)
        F.add(p, mode, both=both)

    lock('bang', [(14, 43, 64, 8, 5), (13, 62, 82, 11, 8), (8, 78, 100, 10, 7),
                  (-1, 80, 120, 6, 5), (-15, 78, 140, .4, .4)], 'head', False)
    lock('sweep', [(11, 43, 65, 8, 6), (-6, 64, 87, 16, 8), (-22, 72, 108, 13, 7),
                   (-39, 62, 126, 7, 6), (-55, 49, 141, .4, .4)], 'head', False)
    lock('temple', [(46, 36, 91, 10, 9), (54, 42, 129, 10, 13), (54, 42, 165, 9, 13),
                    (49, 47, 214, 8, 11), (53, 63, 245, 9, 11), (59, 77, 280, 8, 9),
                    (55, 83, 304, 5, 6), (43, 85, 318, .4, .4)], 'neck', n=32)
    # 后发内层填满肩胛后的空间，外层逐束绕开手肘并向内回勾。
    lock('mantle', [(0, -35, 117, 49, 24), (0, -55, 175, 70, 30), (0, -73, 234, 85, 36),
                    (0, -94, 301, 109, 39), (0, -109, 368, 118, 33), (0, -105, 406, 105, 23),
                    (0, -97, 438, 63, 12), (0, -98, 447, 16, 2)], both=False, n=31, sec=22)
    lock('center', [(0, -55, 123, 29, 10), (0, -86, 211, 48, 20), (-6, -117, 294, 54, 24),
                    (3, -137, 372, 53, 24), (10, -138, 436, 29, 15), (5, -127, 472, 9, 5),
                    (-10, -122, 493, .5, .5)], both=False, sec=14, n=31)
    lock('tress', [(37, -42, 144, 16, 12), (53, -79, 217, 32, 21), (68, -114, 292, 39, 22),
                   (78, -133, 361, 36, 23), (71, -126, 414, 26, 17), (54, -115, 450, 12, 7),
                   (28, -105, 475, .5, .5)], n=29, sec=12)
    lock('ends', [(16, -116, 285, 17, 12), (29, -138, 350, 23, 19), (38, -139, 418, 15, 11),
                  (28, -130, 451, 9, 8), (31, -125, 472, .6, .6)])
    lock('outer', [(53, -18, 129, 9, 10), (68, -47, 195, 15, 15), (91, -81, 251, 20, 18),
                   (126, -119, 319, 23, 21), (130, -137, 370, 15, 16), (113, -137, 413, 10, 11),
                   (96, -124, 465, .4, .4)], n=32)
    lock('wisps', [(58, -29, 156, 4, 6), (81, -55, 214, 5, 8), (109, -89, 259, 4, 7),
                   (142, -128, 302, 8, 10), (152, -141, 345, 4, 6), (143, -139, 398, .5, .5)])
    lock('point', [(61, -91, 251, 13, 14), (91, -113, 311, 21, 17),
                   (103, -134, 368, 17, 15), (97, -137, 417, 11, 10),
                   (85, -131, 451, 6, 6), (63, -127, 474, .35, .35)])
    lock('thread', [(62, -24, 135, 3, 4), (87, -39, 209, 2, 3), (118, -63, 251, 1.8, 2.3),
                    (151, -98, 297, 2.6, 3), (157, -121, 329, 2, 3), (146, -139, 368, .35, .35)])
    lock('flyaway', [(93, -91, 262, 5, 8), (136, -119, 317, 8, 8), (163, -147, 360, 7, 8),
                      (171, -166, 397, 4, 5), (161, -169, 418, .4, .4)])


def coat(g):
    c, F, R, X, cx = g.c, g.F, g.R, g.X, g.cx
    body = [(219, 36, 33, 43, 2), (233, 56, 43, 47, 2.1), (250, 89, 50, 55, 2.2),
            (264, 95, 57, 59, 2.2), (295, 84, 79, 62, 2.25), (322, 81, 87, 64, 2.28),
            (345, 78, 82, 59, 2.3), (386, 72, 69, 52, 2.3), (410, 71, 66, 52, 2.3),
            (428, 74, 69, 57, 2.35), (470, 93, 77, 71, 2.38), (523, 111, 84, 80, 2.4),
            (605, 135, 92, 94, 2.4), (675, 151, 101, 109, 2.4), (730, 162, 107, 121, 2.42)]
    g.top(body)
    c.neck(r=19.5, chest=34, up=43, to=303)
    gap = [(213, 27), (256, 34), (323, 37), (413, 37), (474, 45), (531, 54),
           (615, 67), (720, 81), (792, 87)]
    def tilt(d, y):
        return smoothstep(610, 730, y)*np.interp(d, [-121, -46, 0, 57, 98], [12, -20, -15, 30, 56])
    tails = Tails(g, body, gap, [(213, 0), (584, 0), (633, 8), (750, 20)], tilt, th=3, n=34)
    mask = g.both([(570, 459), (630, 459), (635, 515), (568, 515)])
    cloth = F.pic(WHITE, GREY, parts=('coat',), tol=.09, edge=2, no=(HAIR, PANTS, SKIN, SHIRT), mask=mask, views='FB')
    cloth.layers += [R.line('B', g.q([(512, 434), (512, 586)]), '#8493a6', 1.15),
                     R.line('B', g.q([(577, 436), (601, 558), (625, 720)]), '#9aa5b3', 1.1, both=True)]
    tails.build('coat', cloth, np.linspace(219, 730, 48), '#9daec4', inner=21)
    tails.trim('edging', c.flat(TRIM), [tails.along(y, 0) for y in np.linspace(239, 730, 44)],
               [tails.along(y, 6) for y in np.linspace(239, 730, 44)])
    tails.trim('hem', c.flat(TRIM), list(zip(*tails.ring(707))), list(zip(*tails.ring(730))))
    F._bvh = {}
    F.patch('welt', g.q([(581, 468), (611, 485), (615, 501), (582, 482)]),
            2.5, ('coat',), c.flat('#d3e2ee'), 'coat', grid=5, rnd=1.4, line=.44)
    # 衬衫从 V 领收进高腰裤，排扣坐在独立门襟上。
    shirt = F.pic(SHIRT, '#b4ccde', parts=('shirt',), tol=.095, no=(SKIN, WHITE, PANTS),
                  mask=[('F', [(503, 288), (521, 288), (521, 424), (503, 424)])])
    vshirt(g, [(219, 5), (295, 6), (386, 6), (421, 6), (439, 14)],
           [(0, 297), (11, 278), (23, 254), (30, 235), (50, 226)], 441, shirt, half=51, n=29, m=22)
    F._bvh = {}
    F.patch('placket', g.q([(506, 294), (517, 301), (517, 425), (506, 425)]), 1.6, ('shirt',),
            c.flat('#d9eaf6'), 'coat', both=False, grid=5, line=.25)
    F._bvh = {}
    for j, y in enumerate([308, 336, 366, 396]):
        g.button('pearl'+str(j), cx, y, ('placket',), r=3.45, t=2, col='#e7f3fa', dark='#8ca4b7', mode='coat')
    # 翻领每个截面折回到衣料下，外沿另加一条蓝色滚边。
    for i, sections in enumerate([[(218, 24, 31), (233, 27, 50), (251, 32, 64), (269, 44, 74), (279, 48, 51)],
                                  [(269, 39, 46), (294, 36, 74), (320, 37, 65), (363, 37, 50), (404, 37, 38)],
                                  [(228, 22, 28), (244, 22, 34), (257, 21, 34), (275, 13, 36), (296, 1, 4)]]):
        rr, edge = [], []
        for y, lo, hi in sections:
            row = np.array([(cx+u, float(c.at(cx+u, y))+(5 if i < 2 else 0), y) for u in np.linspace(lo, hi, 9)])
            rr.append(np.vstack([row, row[::-1]-[0, 6, 0]]))
            edge.append(row[-1])
        F.add(R.loft('lapel'+str(i), rr, c.flat(SHIRT if i==2 else WHITE), cap0=True, cap1=True, line=.39), 'chest', both=True)
        if i<2:
            F.strip('piping'+str(i), edge, 4, 2.8, c.flat(TRIM), 'chest', n=17, line=.25)
    # 领座合到衬衫内，防止斜侧面透出后发。
    # 缝入两片有厚度的领里，斜着看也能盖住脖子与翻领的间隙。
    panels = []
    for y, inner, outer, front in [(218, 18, 28, 12), (228, 19, 36, 19),
                                    (240, 21, 40, 28), (253, 21, 41, 35), (266, 22, 43, 39)]:
        pts = np.array([(cx+u, min(float(c.at(cx+u, y))-4, front+(.65*(u-inner))), y)
                        for u in np.linspace(inner, outer, 8)])
        panels.append(np.vstack([pts, pts[::-1]-[0, 17, 0]]))
    F.add(R.loft('facing', panels, c.flat('#ccdeea'), cap0=True, cap1=True, line=.14), 'chest', both=True)
    a = np.radians(np.linspace(46, 314, 41))
    F.add(R.loft('yoke', [g.T.wrap(y, a, off) for y, off in [(220, -15), (224, -6),
                     (237, -6), (249, -8), (263, -12)]], c.flat(SHIRT), closed=False, line=.15), 'chest')
    F.add(R.loft('collar', [g.T.wrap(y, a, off) for y, off in [(216, -15), (217, 0), (219, 3), (236, 3), (242, -9)]],
                 c.flat(TRIM), closed=False, line=.32), 'chest')


def arms(g):
    c, F, X, R = g.c, g.F, g.X, g.R
    st = [((590, 250), (582, 292), -5, 21), ((606, 254), (587, 316), -5, 29),
          ((615, 274), (588, 334), -6, 34), ((626, 309), (587, 351), -5, 34),
          ((641, 354), (595, 375), -3, 32), ((649, 383), (601, 401), -1, 32),
          ((655, 396), (608, 419), 3, 31), ((670, 423), (620, 450), 9, 31),
          ((684, 459), (637, 482), 18, 30), ((689, 472), (645, 494), 23, 28)]
    m = F.pic(WHITE, GREY, parts=('sleeve',), no=(SKIN, TRIM, HAIR), tol=.1)
    m.layers.append(armseam(g, INK, y1=340))
    F.tube('sleeve', g.S(st), m, 'sleeve', rows=34, n=26, cap0=True, cap1=True)
    def row(t, o):
        return ((684+t*.49+o, 457+t-.48*o), (635+t*.49-o, 482+t+.48*o), 18+t*.24, 30+o)
    F.tube('cuff', g.S([row(t, o) for t, o in [(0, -4), (0, 2), (4, 3), (26, 3), (31, 2), (33, -4)]]),
           c.flat(TRIM, R.band('u', .22, .26, '#7e98b5')), 'arm', n=32, cap1=True)
    F.tube('cuff_edge', g.S([row(t, o) for t, o in [(0, 2), (0, 5), (4, 5), (5, 3)]]),
           c.flat('#deebf5'), 'arm', n=32, line=.26)
    F._bvh = {}
    g.button('wrist', X(684), 477, ('cuff',), r=3.7, t=2.2, col='#f3fbff', mode='arm', both=True)
    g.T.hand((X(674), 25, 497), (X(717), 36, 578), s=.87, curl=.13, splay=1.47, thin=.94, sk=SKIN, dark=SHADOW)
    for p in c.P.parts:
        if not p.name.startswith(('hand', 'finger', 'thumb')):
            continue
        x, d, y = R.art(np.array(p.v))
        side = np.sign(x-g.cx)
        u = abs(x-g.cx)-162.5-.53*(y-497)
        v = d-25-.135*(y-497)
        a = .76*smoothstep(497, 543, y)
        cs, sn = np.cos(a), np.sin(a)
        x += side*((cs-1)*u-sn*v)
        d += sn*u+(cs-1)*v
        p.v = R.P(np.stack([x, d, y], 1))
        nx, nd, nz = np.asarray(p.n).T
        p.n = np.stack([cs*nx+side*sn*nd, cs*nd-side*sn*nx, nz], 1).astype(F32)


def lower(g):
    c, F, X, R = g.c, g.F, g.X, g.R
    pl = [(422, 62, 60, 47, 2.3), (443, 67, 60, 53, 2.35), (481, 77, 65, 61, 2.3),
          (510, 83, 67, 66, 2.3), (536, 82, 58, 61, 2.28)]
    leg = [(552, 553, 39, 0, 51), (596, 552, 37, 1, 47), (650, 551, 34, 2, 42),
           (700, 548, 29, 1, 36), (714, 548, 28, -2, 36), (731, 549, 27, -6, 34),
           (767, 550, 29, -10, 36), (805, 548, 25, -12, 31), (836, 547, 22, -13, 27),
           (852, 547, 20, -13, 26)]
    F.pants(F.pic(PANTS, '#58799c', parts=('pelvis', 'leg'), tol=.14, no=(TRIM, WHITE)),
            pl, [(y, X(x), w, d, r, r) for y, x, w, d, r in leg], 540)
    g.top(pl)
    g.T.girdle('belt', c.flat('#82a9c7', R.band('y', 441, 444, '#506d90')), lambda x, d: 435+0*x, 10, mode='coat')
    m = F.pic('#f3f2f2', GREY, parts=('boot',), side=F.boot_side(), sdir=F.boot_dir, no=(PANTS,), tol=.12)
    F.boot(m, c.flat('#8297ae'), (X(546), -13, -13), 7,
           [(835, -42), (860, -41), (897, -37), (909, -39), (933, -37), (972, -40)],
           [(17, 835), (16, 869), (13, 895), (16, 905), (20, 919), (36, 933),
            (56, 943), (77, 950), (85, 957), (87, 972)],
           [(-41, 0, 0), (-39, 11, 0), (-26, 18, 0), (-9, 19, 0), (14, 18, 1),
            (41, 22, 1), (60, 25, 1), (73, 22, 1), (82, 15, 1), (88, 0, 0)],
           [(-41, 960, 978), (-16, 962, 980), (-3, 964, 979), (0, 964, 971),
            (24, 966, 974), (45, 966, 976), (63, 967, 978), (88, 971, 981)], (19.5, 2.25),
           [972, 969, 966, 963, 960, 957, 954, 950, 946, 943, 938, 934, 928, 921, 913,
            906, 901, 895, 885, 870, 859, 849, 835], n=32)
    a = np.linspace(.135, 2*np.pi-.135, 33)
    # 靴筒纵缝和前口的浅蓝色包边。
    F._bvh = {}
    p, normal = F.drop(('boot',), [X(x) for x in (549, 550, 550, 551, 552)], [855, 870, 892, 918, 930])
    F.strip('bootseam', p+normal*.9, 1.6, 1.5, c.flat('#b8c4cf'), 'pants', n=17, line=.13)
    def top(y, off, v):
        q = a+np.sign(np.pi-a)*v
        return np.stack([X(547)+(25+off)*np.sin(q), -13+(30+off)*np.cos(q),
                         y+7*np.cos(q)+3*np.cos(q)**9], 1)
    F.add(R.loft('bootfold', [top(y, o, v) for y, o, v in [(829, -5, .16), (828, 1, .16),
           (831, 2, .13), (850, 1, 0), (855, 1, 0), (859, 1, 0), (859, -6, 0)]],
           c.flat(WHITE, R.band('u', .67, .9, TRIM)), closed=False, line=.4), 'pants', both=True)


def build():
    c = Cast('master3', tex=int(os.environ.get('ECHO_TEX', 2048)), side=551, cx=512)
    c.skin(SKIN, SHADOW)
    c.body(chin=214, eye=152, hw=46, hd=8, sh=(596, -6, 270), el=(626, -1, 391),
           wr=(674, 25, 497), tip=(717, 36, 578), hip=(552, 537), knee=(548, -2, 714),
           ankle=(546, -13, 906), waist=424, crotch=540, nb=229, rarm=24, rleg=38, gait=.69)
    g = G(c)
    head(g)
    coat(g)
    arms(g)
    lower(g)
    limp(c.P.body)
    clean(c, 'hair', 'temple', 'bang', 'sweep', 'tress', 'center', 'mantle', 'outer', 'ends', 'wisps',
          'flyaway', 'point', 'thread', 'sleeve', 'coat', 'leg', 'boot', 'pelvis', 'shirt', 'neck', 'lapel', 'edging',
          'collar', 'facing', 'yoke', 'piping')
    for part in c.P.parts:
        if not np.isfinite(part.v).all():
            raise ValueError(part.name)
    return g.done()

