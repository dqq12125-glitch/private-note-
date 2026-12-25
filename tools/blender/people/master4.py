# 道场师父四。红发向画面左侧扫，短皮衣的底边压住斜挎带。
import os
import numpy as np
from kit import facehd
from kit.cast import Cast
from kit.locks import Hair
from kit.base import rgb, F32, smoothstep
from people.scientist import G, clean, armseam, vshirt
from people.fit_champ import limp

SKIN, SHADOW = '#dfa579', '#ad664d'
HIDE, DARK, INK = '#80543f', '#523225', '#351f1c'
BRASS, SHIRT, PANTS = '#c39767', '#edb674', '#795b46'


def head(c):
    # 识别脸缘时提高暖肤色的亮度，贴图按正面肤色复原。
    load = facehd._load

    def portrait(path):
        a = load(path)
        if os.path.basename(path) == 'master4.png':
            m = (a[:, :, 0] > .67) & (a[:, :, 0]-a[:, :, 2] > .16)
            a[m, :3] = np.minimum(1, a[m, :3]*[1.14, 1.19, 1.22])
        return a

    facehd._load = portrait
    try:
        c.face_hd(eyes=((810, 1302), (1280, 1301)), chin=1991, dx=23.6, s_eye=1264, s_chin=1925)
    finally:
        facehd._load = load
    c.ear_pts = [(x*1.8, y*1.8) for x, y in [(227, 276), (209, 277), (195, 293), (191, 316),
                 (202, 342), (222, 364), (239, 366), (245, 350), (232, 319)]]
    c.egg(crown=61, hw=55, f=59, b=58, mid=119)
    # 红发高光和肤色亮度接近。用三张高清头图的红绿差识别发丝，边缘过渡到发色。
    class Red:
        def __init__(self):
            self.pics = {v: facehd.down(load(os.path.join(facehd.DIR, 'master4_h'+s+'.png'))[:, :, :3], 2)
                         for v, s in zip('FSB', ['', '_s', '_b'])}

        def at(self, v, u, y):
            x = u+({'F': 0, 'S': -3, 'B': 0}[v])
            a = facehd.bil(self.pics[v], (x-dict(F=411, S=412, B=413)[v])*5.12, (y-24)*5.12)
            w = smoothstep(.185, .245, a[:, 0]-a[:, 1])*smoothstep(.94, .82, a[:, 0])
            # 只保留铜红色发丝高光，滤掉皮肤和纸白。
            w *= smoothstep(.036, .115, a[:, 1]-a[:, 2])
            base = rgb('#b45842')+(rgb('#783129')-rgb('#b45842'))*smoothstep(98, 156, y)[:, None]
            copper = base+(a-base)*w[:, None]
            light = np.exp(-((y-87+3*np.sin(x*.34)+1.4*np.cos(x*1.05))/3.5)**2)
            light *= .24*(.5+.5*np.cos(x*.125))
            return (copper+(rgb('#fcaf76')-copper)*light[:, None]).astype(F32)
    c.hh = Red()
    W = [(54, 8, 12, 12), (57, 23, 29, 25), (66, 40, 47, 46),
         (78, 52, 66, 60), (96, 61, 76, 71), (114, 63, 78, 76),
         (132, 61, 74, 75), (152, 55, 64, 69), (170, 49, 56, 59),
         (185, 43, 51, 49), (201, 34, 45, 34)]
    h = Hair(c, W, light='#b6553e', dark='#752c26', ink='#441d1c')
    edge = [(-66, 128), (-50, 142, 1), (-45, 106), (-35, 128, 1),
            (-22, 102), (-16, 121, 2), (3, 98), (4, 115, 2), (18, 100),
            (27, 105), (34, 125, 3), (38, 108), (52, 144, 1), (60, 123),
            (73, 153, 0), (80, 134), (97, 147, 5), (104, 121),
            (118, 150, 7), (128, 131), (140, 159, 3), (149, 142),
            (160, 156, 2), (166, 142), (181, 157, 3), (197, 136), (209, 151, 3),
            (218, 133), (233, 155, 4), (242, 125), (254, 150, 5), (265, 126),
            (276, 142), (281, 132), (289, 155, 1)]
    E = [('t' if extra else 'v', 'A', a, y, *extra) for a, y, *extra in edge]
    c.head(extra=[c.R.area('F', h.shadow(E[:14])[0], SHADOW, alpha=.36, soft=1.3, smooth=False)])
    c.ears(cy=164, k=.84, fwd=8)
    h.tuck(146, 182, amt=9)
    h.mass(E, rows=16, low=6)
    h.flick('fringe', [(19, 58, 81), (4, 73, 91), (-13, 77, 102), (-35, 68, 127)],
            27, 15, root=.82, n=17)
    h.flick('fringe_tip', [(24, 55, 79), (17, 70, 93), (1, 79, 106), (-15, 80, 125)],
            20, 15, root=.76, n=16)
    h.under([(y, w-5, f-7, b-5) for y, w, f, b in W],
            [('A', a, y) for a, y in [(53, 117), (63, 143), (73, 159), (80, 143),
             (99, 141), (111, 160), (120, 178), (128, 188), (133, 181), (140, 196),
             (148, 187), (155, 198), (163, 192), (172, 195)]])
    # 头顶两束方向不同，鬓边向两侧展开。
    for i, (pts, w, t) in enumerate([
        ([(21, 9, 80), (11, 15, 60), (-10, 11, 53), (-23, 2, 41)], 35, 34),
        ([(21, -9, 80), (32, -14, 64), (30, -16, 54), (20, -21, 43)], 22, 24),
        ([(-24, -3, 86), (-43, 0, 77), (-56, -2, 76), (-67, -5, 69)], 32, 40),
        ([(23, 5, 86), (38, 6, 82), (49, 8, 76), (59, 7, 77)], 23, 21),
        ([(-43, 5, 92), (-54, 3, 101), (-64, 2, 111), (-77, 0, 115)], 24, 26),
        ([(40, 7, 85), (56, 4, 91), (65, 2, 100), (76, 2, 104)], 28, 31),
        ([(-42, -17, 102), (-54, -25, 115), (-61, -32, 128), (-70, -38, 139)], 23, 27),
        ([(42, -22, 101), (54, -27, 113), (64, -32, 126), (72, -36, 130)], 23, 26),
        ([(-14, -40, 91), (-24, -52, 91), (-32, -63, 93), (-45, -66, 88)], 31, 23),
        ([(7, -45, 106), (14, -60, 116), (17, -70, 127), (19, -77, 144)], 29, 17)]):
        h.flick('tuft'+str(i), pts, w, t, n=14, root=.82,
                nrm=(1, 0, 0) if i >= 8 else (0, 1, 0))


def jacket(g):
    c, X, F, R, T = g.c, g.X, g.F, g.R, g.T
    body = [(218, 41, 38, 47, 2.1), (230, 63, 46, 53, 2.2), (246, 103, 51, 60, 2.25),
            (259, 116, 55, 66, 2.25), (279, 111, 62, 72, 2.28), (317, 100, 73, 75, 2.3),
            (356, 95, 76, 70, 2.3), (406, 90, 78, 68, 2.4), (452, 97, 81, 74, 2.4),
            (465, 96, 81, 74, 2.4), (479, 94, 80, 73, 2.4), (496, 97, 80, 75, 2.35)]
    opening = [(218, 31), (260, 32), (324, 29), (380, 31), (465, 39), (496, 42)]
    c.neck(r=26, chest=37, up=47, to=307)
    # 衣领下的内折边连续贴着颈侧，盖住敞襟上角。
    fold = []
    for y, x0, x1, front in [(217, 28, 34, 17), (229, 27, 41, 27), (242, 29, 43, 36),
                             (253, 30, 43, 43), (267, 32, 40, 49), (280, 32, 35, 53)]:
        a = np.linspace(0, 1, 7)
        row = np.stack([g.cx+x0+(x1-x0)*a, front-5*a, y+0*a], 1)
        fold.append(np.vstack([row, row[::-1]-[0, 14, 0]]))
    F.add(R.loft('fold', fold, c.flat('#694534'), cap0=True, cap1=True, line=.22), 'chest', both=True)
    mask = g.both([(540, 395), (603, 395), (610, 453), (553, 457)])
    mask += [('F', g.q([(548, 318), (608, 317), (608, 345), (549, 345)]))]
    mat = F.pic(HIDE, DARK, '#a47558', parts=('jacket',), tol=.13, no=(SKIN, SHIRT), mask=mask)
    mat.layers += [R.line('B', g.q([(512, 302), (512, 465)]), INK, 1.4),
                   R.line('F', g.q([(542, 322), (579, 319), (610, 316)]), INK, 1.5, both=True)]
    F.coat('jacket', body, mat, 218, 495, rows=34, n=62, open=opening, mode='coat',
           lining=DARK, back=(c.flat(DARK), 287, 6), tilt=lambda d, y: smoothstep(437, 495, y)*(-11+.15*d))
    vshirt(g, [(218, 7), (345, 8), (460, 11), (496, 13)],
           [(0, 302), (6, 287), (11, 269), (27, 263), (41, 250), (55, 241)], 478,
           F.pic(SHIRT, '#c58c50', parts=('shirt',), tol=.13, no=(HIDE, SKIN)), half=56)
    def at(x, y, off):
        return X(x), float(c.at(X(x), y))+off, y
    F.strip('binding', [at(x, y, -5.6) for x, y in [(512, 301), (519, 282), (524, 269), (537, 265), (547, 257)]],
            5, 3, c.flat('#eab168'), 'chest', n=18, line=.26)
    F._bvh = {}
    # 前襟、拉链和胸口的拉头。
    zipline = [at(x, y, 1.8) for x, y in [(544, 240), (544, 263), (541, 324), (543, 380),
               (548, 428), (551, 466), (553, 494)]]
    F.strip('zip', zipline, 5.4, 3, c.flat('#b99577', R.band('v', .23, .53, DARK)), 'coat', n=37, line=.34)
    F.strip('pull', [zipline[-1], (X(553), 79, 501), (X(554), 79, 513)], 6, 4, c.flat('#aa9383'), 'coat', both=False, n=8)
    F.strip('breast', [at(x, 329-(x-558)*.08, 2) for x in (558, 568, 584, 600)], 5.6, 2.6,
            c.flat('#b79a7e'), 'chest', n=15, both=False)
    F.strip('tab', [at(560, y, 4) for y in (329, 335, 342)], 4.8, 3, c.flat('#af9480'), 'chest', n=8, both=False)
    for name, poly, col in [('pocket', [(574, 404), (581, 399), (603, 442), (598, 450)], '#91654d'),
                            ('welt', [(553, 477), (582, 473), (605, 466), (607, 487), (556, 501)], '#704935')]:
        F.patch(name, g.q(poly), 2.2, ('jacket',), c.flat(col), 'coat', grid=5, line=.39)
    g.button('brass_stud', X(458), 484, ('welt_r',), r=3.6, t=1.8, col=BRASS, dark=DARK, mode='coat')
    # 后领整圈翻折，两端延伸到驳头上方。
    a = np.radians(np.linspace(40, 320, 49))
    def rim(t, o):
        return np.stack([g.cx+(39+22*t+o)*np.sin(a), (48+12*t+o)*np.cos(a),
                         218+25*np.cos(a)+t*(23+6*np.cos(a))], 1)
    F.add(R.loft('collar', [rim(t, o) for t, o in [(0, -8), (0, 0), (.2, 2), (.85, 3), (1, 2), (1, -4)]],
                 c.flat(HIDE, R.band('u', .71, .77, DARK)), closed=False, line=.48), 'chest')
    # 后领座衔接翻领和肩线。
    arc = np.radians(np.linspace(52, 308, 45))
    def seat(y, off):
        row = T.wrap(y, arc, off)
        row[:, 2] += (1-smoothstep(202, 235, y))*(15+19*np.cos(arc))
        return row
    F.add(R.loft('collar_base', [seat(y, off) for y, off in
                 [(200, -13), (204, -7), (216, -4), (228, -5), (239, -8)]],
                 c.flat('#694431'), closed=False, line=.26), 'chest')
    for i, sections in enumerate([[(216, 30, 37), (231, 28, 53), (255, 29, 69), (271, 72, 76)],
                                  [(257, 35, 45), (278, 33, 49), (302, 30, 39), (322, 29, 30)]]):
        rr = []
        for y, lo, hi in sections:
            pts = np.array([at(511.5+x, y, 6) for x in np.linspace(lo, hi, 9)])
            rr.append(np.vstack([pts, pts[::-1]-[0, 8, 0]]))
        F.add(R.loft('revers'+str(i), rr, c.flat('#88604a' if not i else DARK), cap0=True, cap1=True, line=.5), 'chest', both=True)


def arms(g):
    c, F, X, R = g.c, g.F, g.X, g.R
    st = [((607, 248), (599, 294), -11, 23), ((627, 255), (597, 312), -12, 34),
          ((641, 281), (598, 337), -12, 40), ((650, 322), (601, 361), -9, 41),
          ((659, 363), (604, 391), -7, 39), ((668, 400), (610, 422), -5, 37),
          ((668, 415), (616, 431), -2, 35), ((675, 443), (622, 461), 4, 36),
          ((684, 488), (632, 497), 12, 33), ((681, 505), (635, 515), 15, 30)]
    m = F.pic(HIDE, DARK, '#ac7a5c', parts=('sleeve',), no=(SKIN, SHIRT), tol=.14)
    m.layers.append(armseam(g, INK, y1=356))
    F.tube('sleeve', g.S(st), m, 'sleeve', n=28, rows=32, cap0=True, cap1=True)
    F.tube('cuff', g.S([((682+t*.14+o, 498+t), (634+t*.14-o, 506+t), 14+t*.21, 31+o)
            for t, o in [(0, -3), (0, 1), (4, 1), (28, 0), (32, 1), (33, -4)]]),
           c.flat('#80563f', R.band('u', .15, .2, DARK), R.band('u', .8, .87, DARK)), 'arm', n=28, cap1=True)
    g.T.hand((X(662), 20, 528), (X(663), 31, 622), s=1.03, curl=.48, thin=1.06, sk=SKIN, dark=SHADOW, nail='#d99d77')
    for p in c.P.parts:
        if not p.name.startswith(('hand', 'finger', 'thumb')):
            continue
        x, d, y = R.art(np.array(p.v))
        side = np.sign(x-g.cx)
        u = abs(x-g.cx)-150.5-.01*(y-528)
        v = d-20-.117*(y-528)
        a = .56*smoothstep(528, 574, y)
        cs, sn = np.cos(a), np.sin(a)
        x += side*((cs-1)*u-sn*v)
        d += sn*u+(cs-1)*v
        p.v = R.P(np.stack([x, d, y], 1))
        nx, nd, nz = np.asarray(p.n).T
        p.n = np.stack([cs*nx+side*sn*nd, cs*nd-side*sn*nx, nz], 1).astype(F32)
    F._bvh = {}
    pts = [g.above(('jacket', 'sleeve'), X(x), 0, 1.8) for x in (625, 615, 606, 591, 581, 575)]
    F.strip('epaulette', [p for p, n in pts], 16, 3, c.flat(HIDE), 'sleeve', out=[tuple(n) for p, n in pts], n=17)
    g.T.blob('stud', pts[-2][0]+pts[-2][1]*2, (4, 4, 2), c.flat(BRASS), 'sleeve', both=True, n=10)
    F.patch('badge', [(g.cx-d, y) for d, y in [(-25, 325), (8, 321), (10, 342), (-22, 346)]],
            2, ('sleeve',), c.flat('#82523b', R.band('y', 330, 333, DARK)), 'sleeve', ang=90, both=False, grid=4)


def lower(g):
    c, F, T, R, X = g.c, g.F, g.T, g.R, g.X
    pl = [(461, 80, 65, 61, 2.3), (495, 86, 66, 65, 2.3), (536, 93, 67, 68, 2.3),
          (561, 96, 65, 65, 2.3), (574, 96, 60, 62, 2.3)]
    leg = [(592, 561, 47, 1, 56), (632, 566, 44, 3, 53), (682, 572, 38, 4, 49),
           (711, 575, 39, 2, 48), (730, 575, 36, 0, 46), (747, 577, 35, -4, 43),
           (777, 580, 40, -10, 46), (795, 581, 36, -14, 45), (808, 583, 38, -16, 45),
           (819, 584, 34, -18, 40), (829, 584, 28, -19, 32)]
    mat = F.pic(PANTS, '#483124', '#93705a', tol=.14, parts=('pelvis', 'leg'),
                mask=[('B', [(398, 467), (625, 467), (625, 563), (398, 563)]),
                      ('F', [(389, 459), (619, 459), (619, 503), (390, 547)])])
    F.pants(mat, pl, [(y, X(x), w, d, r, r) for y, x, w, d, r in leg], 578)
    F._bvh = {}
    F.patch('seatbag', g.q([(537, 511), (590, 507), (587, 547), (564, 560), (540, 549)]),
            1.9, ('pelvis',), c.flat(PANTS, R.band('y', 516, 518, DARK)), 'pants', ang=180, grid=6)
    g.top(pl)
    T.girdle('belt', c.flat(DARK), lambda x, d: 479+0*x, 12, t=5, mode='coat')
    T.frame('buckle', (g.cx, 73, 479), (1, 0, 0), (0, 0, -1), 17, 13, 2.4, '#c2ad95', 'coat', bar=False)
    F.strip('prong', [(X(x), 75, 480) for x in (494, 499, 506)], 3.4, 3, c.flat('#bfad90'), 'coat', both=False, n=6)
    T.girdle('sling', c.flat('#855a40', R.band('u', .13, .17, DARK)), lambda x, d: 509-.265*(x-g.cx), 10, t=6, mode='pants', smooth=False)
    for j, x in enumerate([-48, -29]):
        p = T.on_girdle(g.cx+x, 7)
        T.frame('keeper'+str(j), p, (.968, -x*.008, -.25), (-.25, .04, -.968), 5, 11, 1.8, '#64412e', 'pants', bar=False)
    for j, x in enumerate([-12, 0, 12, 24]):
        T.blob('hole'+str(j), T.on_girdle(g.cx+x, 6.7), (1.8, 1.1, 1.9), c.flat(INK), 'pants', n=8)
    T.satchel('pouch', (X(424), 47, 537), 21, 36, 14, -31, '#86583e', DARK, snap=BRASS, lean=9, mode='pants')
    # 腰包的带耳扣住斜挎带，避免抬腿时包背离带子太远。
    F.strip('loop', [(X(432), 47, 502), (X(431), 53, 515), (X(429), 52, 531)],
            13, 4, c.flat(DARK), 'pants', n=9, both=False, line=.31)
    leather = F.pic('#6a4534', '#472c22', '#845841', parts=('boot',), side=F.boot_side(), sdir=F.boot_dir, tol=.13)
    F.boot(leather, c.flat('#3f2a23', R.band('y', 969, 971, INK)), (X(589), -22, -22), 26,
           [(818, -61), (847, -60), (896, -55), (907, -56), (917, -53), (953, -59), (967, -58)],
           [(20, 818), (16, 851), (11, 894), (16, 908), (24, 921), (37, 931), (62, 940),
            (72, 946), (79, 953), (82, 966)],
           [(-61, 0, 0), (-58, 14, 0), (-45, 22, 0), (-23, 25, 0), (0, 24, 1),
            (23, 28, 2), (50, 32, 3), (69, 28, 3), (80, 15, 2), (84, 0, 0)],
           [(-61, 956, 973), (-29, 959, 975), (-13, 962, 970), (1, 964, 970), (23, 968, 979),
            (51, 967, 978), (73, 968, 981), (84, 966, 979)], (25, 2.25),
           [966, 963, 960, 955, 951, 948, 944, 941, 938, 935, 930, 923, 916, 910, 905, 898,
            882, 860, 839, 820, 818], n=34)
    a = np.linspace(.12, 2*np.pi-.09, 34)
    # 靴筒正面沿中缝压出一道皮条。
    F._bvh = {}
    p, normal = F.drop(('boot',), [X(x) for x in (599, 599, 600, 601, 605)], [838, 861, 886, 906, 918])
    F.strip('bootseam', p+normal*1.05, 4.6, 2.5, c.flat('#563526'), 'pants', n=20, line=.19)
    def ring(y, o):
        ring = np.stack([X(585)+(33+o)*np.sin(a), -19+(41+o)*np.cos(a), y+5*np.cos(a)], 1)
        ring[[0, -1], 1] -= 9
        return ring
    # 翻口两端向靴筒折回去。
    F.add(R.loft('bootfold', [ring(y, o) for y, o in [(811, -6), (812, 1), (819, 1), (846, 2), (850, 1), (849, -6)]],
                 c.flat('#744a37', R.band('u', .77, .82, DARK)), closed=False, line=.46), 'pants', both=True)


def build():
    c = Cast('master4', tex=int(os.environ.get('ECHO_TEX', 2048)), side=509, cx=512)
    c.skin(SKIN, SHADOW)
    c.body(chin=218, eye=151, hw=44, hd=4, sh=(615, -11, 277), el=(640, -5, 409),
           wr=(662, 20, 530), tip=(664, 31, 619), hip=(561, 573), knee=(575, 2, 715),
           ankle=(589, -22, 901), waist=468, crotch=578, nb=231, rarm=29, rleg=44)
    g = G(c)
    head(c)
    jacket(g)
    arms(g)
    lower(g)
    limp(c.P.body)
    clean(c, 'hair', 'tuft', 'fold', 'jacket', 'sleeve', 'leg', 'pelvis', 'boot', 'shirt', 'neck', 'collar')
    for part in c.P.parts:
        if not np.isfinite(part.v).all():
            raise ValueError(part.name)
    return g.done()

