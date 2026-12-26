# 第一岛店员。帽檐与软帽分开，前胸、腰身和两侧围裙按三面轮廓放样。
import os
import numpy as np
from kit import facehd
from kit.base import F32, rgb, smoothstep
from kit.cast import Cast
from kit.locks import Hair
from people.scientist import G, clean, armseam, derby
from people.mom import panel, neckstrap, stitch
from people.fit_champ import limp

SK = '#ffdab9'
IV, TAN, EDGE = '#f8eed8', '#cdb99e', '#78604c'
AP, LOW, SEW = '#edb967', '#bc7d40', '#84532c'
PT, PD = '#795946', '#53392d'


def portrait(c):
    # 侧面用帽沿以下的脸。正面下巴末端超出图框，照全身图收尖。
    load = facehd._load

    def image(path):
        if os.path.basename(path) == 'clerk_s.png':
            a = load(os.path.join(facehd.DIR, 'clerk_h_s.png'))
            y, x = np.ogrid[:1110, :2048]
            right = np.interp(y, [0, 470, 760, 975, 1110], [1090, 1460, 1558, 1567, 1538])
            a[:1110][x >= right] = 1
            a[:1110][(x < right) & (x > right-160), :3] = rgb(SK)
            return a
        a = load(path)
        if os.path.basename(path) == 'clerk.png':
            out = np.ones((2100, 2048, 4), a.dtype)
            out[:2012] = a[:2012]
            y, x = np.ogrid[2012:2100, :2048]
            w = np.interp(y, [2012, 2040, 2057, 2065], [114, 66, 33, 0])
            out[2012:][abs(x-1035) < w, :3] = np.median(a[1980:2010, 990:1070, :3], (0, 1))
            return out
        return a

    facehd._load = image
    try:
        c.face_hd(eyes=((753, 1372), (1323, 1369)), chin=2065, dx=27.6, s_eye=1186, s_chin=1746)
    finally:
        facehd._load = load
    c.ear_pts = [(u*.9, v*.9) for u, v in [(396, 521), (374, 527), (359, 548), (366, 598),
        (385, 639), (417, 669), (443, 679), (462, 664), (463, 612), (450, 566), (428, 532)]]
    c.egg(crown=63, hw=60, f=64, b=56, mid=130)
    H = Hair(c, [(78, 50, 53, 46), (96, 61, 69, 57), (113, 66, 73, 64), (128, 68, 72, 65),
                 (144, 66, 69, 64), (156, 61, 65, 63), (167, 55, 61, 59), (179, 51, 59, 49),
                 (191, 44, 56, 40), (201, 35, 52, 35), (210, 30, 50, 30)],
             light='#473b36', dark='#382a25', ink='#211a19')
    def pos(view, u, v):
        x, y = H.xy(view, u, v)
        return c.cx + x, y
    cut = {'F': [(0, 495), (230, 473), (410, 412), (530, 410), (760, 472), (1000, 500)],
           'S': [(0, 600), (175, 553), (490, 446), (710, 386), (1000, 460)],
           'B': [(0, 446), (270, 575), (500, 626), (730, 575), (1000, 446)]}
    c.hair_hd((456, 137), fit=False, nape=209,
              sub={v: [[pos(v, *p) for p in a+[(1100, -100), (-100, -100)]]] for v, a in cut.items()},
              seeds={v: pos(v, u, y) for v, u, y in [('F', 205, 537), ('S', 305, 579), ('B', 489, 693)]})
    side = [(53, 112), (61, 128, -3), (67, 123), (78, 147), (88, 143), (99, 148),
            (107, 159), (113, 179), (125, 188), (132, 203, 1), (141, 197),
            (152, 209, 0), (162, 201), (172, 210, .5), (180, 205)]
    E = [(-52, 113), (-47, 136, -5), (-30, 105), (-21, 101), (-13, 128, -4),
         (-8, 108), (8, 133, -2), (21, 100), (34, 132, -4)] + side
    E += [(-a, y, *o) for a, y, *o in side[-2:0:-1]]
    E = [('t' if o else 'v', 'A', a, y, *o) for a, y, *o in E]
    c.head(extra=[H.sideburn([(563, 427), (524, 511), (500, 619), (453, 544), (405, 505), (358, 555),
                              (358, 626), (387, 686), (295, 774), (228, 580), (442, 480)]),
                  c.R.area('F', H.shadow(E)[0], '#c7815a', alpha=.34, soft=1.4, smooth=False)])
    c.ears(cy=169, k=1.02, fwd=10)
    H.tuck(155, 191, amt=9)
    H.mass(E, crown=(0, 0), rows=13, low=5)
    # 从发根往右梳出前额的分缝。
    p = H.p
    x, d, y = c.R.art(np.asarray(p.v))
    f = smoothstep(99, 134, y)*smoothstep(46, 67, d)
    x += (6*smoothstep(-29, -12, x-c.cx)+2)*f
    d -= 3*f
    p.v = c.R.P(np.stack([x, d, y], 1))
    for s in (-1, 1):
        H.flick('temple'+str(s), [(55*s, -20, 132), (65*s, -18, 137), (75*s, -20, 148)],
                16, 8, (0, 1, 0), root=.7)


def cap(g):
    c, R, F = g.c, g.R, g.F
    a = np.linspace(0, 2*np.pi, 72, endpoint=False)
    def ring(w, h, d, y, slope):
        return np.stack([c.cx+w*np.sin(a), d+h*np.cos(a), y-slope*np.cos(a)], 1)

    # 帽圈向后倾，帽顶的六道拼缝越靠近顶扣越窄。
    F.add(R.loft('capband', [ring(*p) for p in [(61, 64, 1, 126, 23), (68, 71, 1, 128, 23),
          (70, 72, 1, 126, 23), (71, 73, 1, 114, 24), (67, 70, 1, 110, 24)]],
          c.flat('#d39753', R.band('u', 0, .23, SEW, soft=.02)), line=.44), 'head')

    def canvas(ctx, cur):
        x, d, y = R.art(ctx.pos)
        u = smoothstep(117, 94, y+.27*d)
        co = rgb('#ba8046') + (rgb('#f1bd68')-rgb('#ba8046'))*u[:, None]
        r = np.hypot(x-c.cx, d)
        phi = np.arctan2(x-c.cx, d)
        k = smoothstep(1.35, .2, np.abs(np.sin(3*phi))*r/3) * smoothstep(28, 60, r)
        return (co + (rgb(SEW)-co)*k[:, None]*.84).astype(F32)
    crown = [(65, 69, 1, 111, 23), (70, 73, 1, 115, 23), (76, 80, 1, 112, 22),
             (81, 85, 0, 104, 21), (80, 86, 1, 97, 20), (75, 82, 1, 88, 17),
             (66, 75, 0, 78, 14), (54, 63, -2, 68, 11), (39, 48, -4, 59, 8),
             (25, 33, -7, 53, 4), (14, 20, -10, 50, 2), (6, 9, -12, 49, 1)]
    F.add(R.loft('cap', [ring(*p) for p in crown], c.flat(AP, canvas, shade=.25),
                 cap1=(c.cx, -12, 48), line=.5, dense=1.5), 'head')
    g.T.blob('capstud', (c.cx, -13, 49), (9, 9, 5.5), c.flat('#dca458'), 'head', n=16)
    # 弧形硬檐，下面一层较暗，前沿内收一道线。
    b = np.linspace(-1, 1, 39)
    def brim(t, dy):
        x = (63+2*t)*np.sin(b*1.29)
        d = 70*np.cos(b*1.07) + t*(45-44*b*b)**.99
        return np.stack([c.cx+x, d, 92+22*b*b + t*(12-6*b*b)+dy + 2*np.sin(np.pi*t)], 1)
    rows = [brim(t, 0) for t in (0, .3, .65, .9, 1)] + [brim(t, 3.9) for t in (1, .9, .5, 0)] + [brim(0, 0)]
    F.add(R.loft('visor', rows, c.flat('#efb75f', R.band('u', .49, 1, '#a96b38', soft=.018),
               R.band('u', .394, .413, '#ae7335', soft=.012)), closed=False, line=.44), 'head')


def shirt(g):
    c, F, R, cx = g.c, g.F, g.R, g.cx
    body = [(232, 32, 34, 36, 2), (240, 45, 40, 42, 2), (251, 76, 48, 52, 2),
            (265, 100, 53, 61, 2), (282, 103, 59, 67, 2.1), (310, 93, 64, 70, 2.1),
            (345, 85, 65, 69, 2.15), (380, 80, 67, 65, 2.2), (410, 77, 68, 62, 2.2),
            (430, 81, 70, 68, 2.2), (449, 73, 65, 56, 2.2), (460, 73, 64, 55, 2.2),
            (475, 78, 67, 61, 2.2)]
    mask = [(v, [(398, 190), (625, 190), (625, 308 if v=='F' else 251), (398, 308)]) for v in 'FB']
    m = F.pic(IV, TAN, parts=('shirt',), mask=mask, no=(AP, PT, SK), tol=.14, views='FB')
    m.layers.append(R.line('B', g.q([(431, 301), (511, 297), (592, 301)]), EDGE, 1.25))
    g.top(body)
    # 每列从领口向下插值，避免前片因斜率过大而翻面。
    a = np.linspace(0, 2*np.pi, 64, endpoint=False)
    y0 = np.interp(np.cos(a), [-1, 0, .52, .82, .95, 1], [222, 231, 239, 249, 269, 290])
    rows = [g.T.wrap(y0+(474-y0)*t, a, 0) for t in np.linspace(0, 1, 39)]
    F.add(R.loft('shirt', rows, m, line=.45), 'coat')
    edge = rows[0].copy()
    edge[:, 2] += 5
    root = np.stack([cx+24*np.sin(a), -6+27*np.cos(a), np.full_like(a, 214)], 1)
    bridge = [root-[0, 0, 34], root]
    for t in np.linspace(.15, 1, 8):
        q = root+(edge-root)*t
        q[:, 0] = cx+(q[:, 0]-cx)*(1-.18*np.sin(np.pi*t))
        q[:, 1] -= 4*np.sin(np.pi*t)
        bridge.append(q)
    F.add(R.loft('neck', bridge, c.flat(SK, R.band('y', 0, 236, '#df9f80', soft=4)), line=.3), 'neck')
    # 领座在后颈闭合，前方翻出两片尖领。
    a = np.linspace(.56, 2*np.pi-.38, 48)
    def neck(t, o):
        return np.stack([cx + (31+14*t+o)*np.sin(a), (32+13*t+o)*np.cos(a)-3,
                         223+14*np.cos(a)+23*t], 1)
    F.add(R.loft('collar', [neck(t, o) for t, o in [(.13, -12), (0, -6), (0, 0), (.2, 1), (.8, 1), (1, 0), (1, -8), (.13, -12)]],
                 c.flat(IV), closed=False, line=.43), 'chest')
    c.pillow('lapel', g.q([(539, 223), (555, 241), (564, 277), (540, 260), (533, 265),
                            (537, 276), (512, 291), (528, 261)]),
             lambda x, y: np.interp(y, [223, 242, 262, 290], [13, 36, 55, 65])-.004*(x-cx)**2,
             3.7, c.flat(IV, R.line('F', g.q([(564, 277), (540, 260), (533, 265), (537, 276), (512, 291)]), EDGE, 1.4, both=True, smooth=False)), grid=3.8, rnd=2, mode='chest', both=True)
    F.patch('placket', g.q([(505, 291), (519, 291), (519, 329), (505, 329)]), 1.9,
            ('shirt',), c.flat(IV), 'coat', both=False, grid=4)
    g.button('button', cx, 301, ('placket',), r=4.3, col='#fef1d4', dark=EDGE, mode='coat')
    neckstrap(g, [(55, 49, 318, (.5, 1, 0)), (55, 49, 306, (.4, 1, -.2)),
              (54, 47, 284, (.4, 1, -.3)), (52, 39, 268, (.5, 1, -.5)),
              (49, 29, 253, (.6, 1, -.8)), (48, 14, 245, (.7, .6, -1)),
              (47, 0, 243, (.7, 0, -1)), (44, -21, 240, (.5, -.5, -1)),
              (34, -34, 239, (.3, -1, -.5)), (17, -45, 239, (.1, -1, -.4)), (0, -48, 239, (0, -1, -.3))],
              14.5, 3.5, c.flat(AP), ('shirt', 'collar'), glue=11, lift=2.5)
    sleeve = [((598, 261), (594, 309), -13, 20), ((614, 267), (594, 328), -13, 29),
              ((624, 279), (594, 350), -13, 37), ((636, 321), (591, 373), -12, 38),
              ((643, 337), (593, 390), -11, 36), ((645, 354), (601, 404), -9, 36),
              ((654, 376), (604, 418), -6, 37), ((652, 394), (607, 427), -3, 32)]
    mat = F.pic(IV, TAN, parts=('sleeve',), tol=.18, no=(AP, SK))
    mat.layers.append(armseam(g, EDGE, y1=342))
    F.tube('sleeve', g.S(sleeve), mat, 'sleeve', n=30, rows=28, cap0=True, cap1=True)
    cuff = [((649, 390), (607, 415), -4, 31), ((659, 392), (604, 418), -3, 40),
            ((660, 402), (607, 430), 0, 39), ((666, 413), (610, 437), 3, 41),
            ((667, 422), (614, 447), 6, 40), ((662, 424), (620, 446), 7, 33),
            ((651, 425), (625, 439), 7, 17)]
    F.tube('cuff', g.S(cuff), F.pic(IV, TAN, parts=('cuff',), tol=.18, no=(SK, AP)),
           'arm', n=32, rows=14, cap1=True)
    g.arm([((659, 418), (617, 439), 5, 21), ((664, 433), (625, 452), 8, 23),
           ((672, 461), (638, 475), 15, 20), ((680, 487), (651, 499), 20, 17),
           ((687, 510), (661, 518), 25, 14), ((690, 520), (666, 527), 27, 12)],
          hand=((675, 25, 515), (707, 34, 593)), s=.91, thin=1.02, curl=.14, splay=1.46)


def apron(g):
    c, F, R, X = g.c, g.F, g.R, g.X
    cloth = [(309, 93, 71, 68, 2.2), (343, 89, 73, 69, 2.2), (380, 85, 75, 67, 2.25),
             (409, 82, 76, 66, 2.25), (432, 84, 78, 70, 2.25), (450, 77, 72, 62, 2.3),
             (460, 77, 72, 62, 2.3), (477, 85, 76, 66, 2.3), (517, 94, 79, 72, 2.35),
             (570, 101, 81, 77, 2.4), (600, 104, 83, 78, 2.4), (692, 109, 87, 84, 2.4)]
    edges = [(309, 54), (347, 50), (380, 39), (410, 18), (438, -16), (453, -39),
             (470, -54), (500, -48), (590, -42), (692, -37)]
    def tilt(d, y):
        return smoothstep(570, 692, y)*np.interp(d, [-40, 0, 87], [-15, -12, 8])
    mat = F.pic(AP, LOW, parts=('apron',), views='F', no=(SK, IV, PT), tol=.135,
                mask=g.both([(553, 495), (625, 495), (625, 605), (553, 605)]) +
                     [('F', g.q([(444, 300), (580, 300), (580, 418), (444, 418)])),
                      ('F', g.q([(397, 662), (624, 662), (624, 703), (397, 703)])),
                      ('F', g.q([(471, 451), (552, 451), (552, 565), (471, 565)]))])
    mat.layers += [stitch(g, [(451, 316), (572, 316)], SEW),
                   stitch(g, [(408, 675), (428, 683), (474, 690), (512, 692), (550, 690), (595, 683), (615, 675)], SEW)]
    panel(g, 'apron', cloth, edges, np.linspace(309, 692, 46), mat, '#bf854a', tilt=tilt, n=54)
    F._bvh = {}
    g.button('rivet', X(566), 322, ('apron',), r=5.7, t=3, col=LOW, both=True, mode='coat')
    g.button('stud', X(566), 322, ('rivet',), r=2.6, t=1, col='#f7d192', both=True, mode='coat')
    bag = [(467, 343), (556, 343), (556, 400), (512, 417), (467, 400)]
    pk = c.flat('#efbb6a', R.line('F', g.q(bag+bag[:1]), SEW, 1.8, smooth=False), stitch(g, [(472, 353), (551, 353), (551, 396), (512, 412), (472, 396), (472, 353)], SEW, .72),
                R.line('F', g.q([(468, 352), (554, 352)]), LOW, 1.5))
    F.patch('bib', g.q(bag), 2.7, ('apron',), pk, 'coat', both=False, rnd=3, puff=1.4, grid=6)
    # 两侧口袋沿斜向贴合围裙，避免边缘在正投影下拉长。
    F.patch('pocket', g.q([(497, 513), (560, 506), (568, 584), (505, 596)]), 2.9,
            ('apron',), c.flat('#e9ad58', R.line('F', g.q([(561, 514), (583, 513), (599, 508)]), SEW, 2, both=True), R.band('y', 520, 522.5, SEW, soft=.7),
              R.line('F', g.q([(563, 519), (569, 589), (611, 586)]), SEW, 1.5, both=True)),
            'coat', ang=48, puff=1.7, rnd=4, grid=6)
    g.top(cloth)
    g.T.girdle('sash', c.flat('#e3a957', R.band('u', .25, .32, SEW, soft=.04)), lambda x, d: 458+d*.05, 8, t=4, mode='coat', rows=[(-8, -14), (-8, 3), (-6, 4), (6, 4), (8, 3), (8, -14)])
    for side, name in [(1, 'front'), (-1, 'back')]:
        dist = 76 if side > 0 else 63
        def depth(x, y):
            return side*(dist+1+np.interp(y, [459, 485, 515, 567], [0, 5, 10, 13]))
        c.pillow(name+'tail', g.q([(514, 463), (525, 470), (538, 547), (524, 557)]),
                 depth, 2.7, c.flat('#e5a959', R.line('F' if side==1 else 'B', g.q([(514, 463), (524, 557), (538, 547), (525, 470)]), SEW, 1.9, both=True, smooth=False), R.band('y', 450, 498, LOW, soft=9)), grid=6, mode='coat', both=True, rnd=2)
        c.pillow(name+'loop', g.q([(513, 458), (524, 456), (549, 495), (535, 507), (517, 476)]),
                 lambda x, y: depth(x, y)+side*(y-455)*.26, 5,
                 c.flat(AP, R.line('F' if side==1 else 'B', g.q([(518, 462), (529, 479), (537, 504)]),
                                  SEW, 1.25, both=True)), grid=5, mode='coat', both=True, rnd=4)
        g.T.blob(name+'knot', (g.cx, side*(dist+5), 463), (10, 8, 9), c.flat('#e7af63'), 'coat', n=14)



def turn_palms(g, wrist, slope, amount):
    # 在袖口下方渐转手掌，手腕处保持原位。
    for part in g.c.P.parts:
        if not part.name.startswith(('hand', 'finger', 'thumb')):
            continue
        x, d, y = g.R.art(np.asarray(part.v))
        s = np.sign(x-g.cx)
        dx = abs(x-g.cx)-wrist[0]-(y-wrist[2])*slope
        dd = d-wrist[1]-(y-wrist[2])*.12
        phi = amount*smoothstep(wrist[2], wrist[2]+44, y)
        co, sn = np.cos(phi), np.sin(phi)
        x += s*((co-1)*dx-sn*dd)
        d += sn*dx+(co-1)*dd
        part.v = g.R.P(np.stack([x, d, y], 1))
        nx, nd, nz = np.asarray(part.n).T
        part.n = np.stack([co*nx+s*sn*nd, co*nd-s*sn*nx, nz], 1).astype(F32)


def pants(g):
    m = g.F.pic(PT, PD, parts=('pelvis', 'leg'), no=(AP, SK), tol=.135, side=lambda x, d, y: d)
    hip = [(462, 73, 60, 55, 2.3), (481, 80, 64, 62, 2.3), (516, 88, 67, 68, 2.3),
           (544, 92, 66, 69, 2.3), (573, 93, 60, 66, 2.3)]
    leg = [(593, 561, 44, -1, 56), (631, 564, 41, 0, 53), (680, 568, 37, 1, 48),
           (713, 570, 34, 0, 44), (730, 570, 35, -2, 45), (745, 569, 32, -6, 43),
           (781, 570, 34, -13, 44), (804, 571, 34, -17, 42), (846, 574, 28, -20, 37),
           (871, 574, 34, -20, 41), (882, 576, 30, -20, 39), (896, 578, 32, -18, 41),
           (912, 578, 31, -17, 40)]
    g.F.pants(m, hip, [(y, g.X(x), w, d, h, h) for y, x, w, d, h in leg], 580, sag=(881, 9))
    derby(g, (g.X(578), -17), 23, -58, 87, col='#916648', dark='#684432', ink='#462c21',
          hi='#be9471', sole='#513628', lace='#553021')


def build():
    c = Cast('clerk', tex=int(os.environ.get('ECHO_TEX', 2048)), side=503)
    c.skin(SK, '#de9f83')
    c.body(chin=227, eye=157, hw=49, hd=-1, sh=(604, -12, 284), el=(639, 0, 412),
           wr=(675, 25, 515), tip=(707, 34, 593), hip=(559, 571), knee=(570, -2, 730),
           ankle=(578, -17, 909), waist=458, crotch=580, nb=242, rarm=26, rleg=43, gait=.88)
    g = G(c)
    portrait(c)
    cap(g)
    shirt(g)
    turn_palms(g, (163.5, 25, 515), .41, .87)
    pants(g)
    apron(g)
    limp(c.P.body)
    clean(c, 'neck', 'cap', 'sleeve', 'boot', 'leg', 'apron', 'shirt', 'collar', 'placket', 'lapel', 'button')
    # 减面后里衬与外层会贴近，关掉布面描边，避免深色背面穿过外层。
    for part in c.P.parts:
        if part.name in ('apron',):
            part.line = 0
    return g.done()
