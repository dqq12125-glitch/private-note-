# 女画家。紫呢帽斜向画面左边，鬓发外翘，围裙背后留开口。
import os
import numpy as np
from kit.cast import Cast
from kit.base import F32, rgb, smoothstep
from kit.locks import Hair
from people.scientist import G, clean
from people.mom import panel, stitch, neckstrap
from people.fit_champ import limp

SK, TAN = '#ffd0aa', '#dd9c7d'
WHITE, FOLD = '#faf3e9', '#d5c5ba'
BLUE, DEEP, INK = '#57738c', '#3d536e', '#26374b'
BROWN, LEATHER = '#7e5b43', '#8d5839'
HAIR, DARK = '#393435', '#241f21'


def beret(g):
    c, F, R, cx = g.c, g.F, g.R, g.cx
    a = np.linspace(0, 2*np.pi, 64, endpoint=False)
    s, t = np.sin(a), np.cos(a)
    def ring(row):
        u, d, y, w, h, slant, rise = row
        return np.stack([cx+u+w*s, d+h*t, y-slant*s-rise*t+4*s*s*t], 1)
    # 从帽口的深色包边向外翻出松软的帽身，帽顶偏向右上。
    band = [(0, -3, 116, 52, 62, 10, 18), (0, -3, 119, 64, 72, 10, 19),
            (0, -3, 116, 66, 74, 10, 19), (0, -3, 105, 65, 73, 10, 18),
            (0, -3, 100, 61, 70, 10, 18)]
    F.add(R.loft('rim', [ring(p) for p in band], c.flat('#654169'), line=.45), 'head')
    cap = [(-5, -3, 103, 59, 65, 16, 12), (-9, -4, 113, 68, 74, 22, 12),
           (-12, -5, 110, 74, 81, 23, 13), (-12, -5, 104, 78, 82, 23, 13),
           (-11, -5, 95, 79, 83, 22, 12), (-9, -5, 85, 75, 84, 20, 9),
           (-7, -5, 76, 68, 79, 18, 7), (-3, -6, 66, 57, 64, 13, 5),
           (0, -6, 58, 44, 50, 8, 3), (3, -6, 51.5, 29, 34, 3.2, 1),
           (5, -6, 47.5, 13, 16, .7, .5)]
    wool = F.pic('#865e89', '#64416e', parts=('beret',), tol=.15, no=(HAIR, SK))
    wool.layers += [R.area('F', g.q([(434, 112), (476, 85), (518, 72), (555, 76),
                             (506, 82), (469, 101)]), '#543056', soft=2, alpha=.53),
                    R.area('F', g.q([(435, 99), (467, 67), (510, 49), (476, 70)]),
                           '#b188aa', soft=2.1, alpha=.7)]
    F.add(R.loft('beret', [ring(p) for p in cap], wool, cap1=(cx+5, -6, 46.5), line=.55), 'head')
    F.tube('stem', g.S([((491, 58), (484, 63), -3, 4), ((488, 51), (481, 56), -3, 4),
                         ((481, 45), (475, 51), -3, 4), ((478, 43), (475, 47), -3, 2.5)]), c.flat('#815885'), 'head',
           both=False, cap1=True, n=12, rows=9)


def head(g):
    c, cx = g.c, g.cx
    c.face_hd(eyes=((752, 1302), (1285, 1302)), chin=1952, dx=25.5,
              s_eye=1270, s_chin=1888, hair=(548, 114))
    c.ear_pts = [(u*1.8, v*1.8) for u, v in [(241, 308), (230, 294), (218, 290),
                 (207, 302), (203, 321), (209, 347), (227, 368), (248, 372), (252, 357)]]
    c.egg(crown=72, hw=56, f=63, b=61, mid=132)
    W = [(67, 36, 41, 44), (88, 55, 64, 69), (110, 64, 72, 78),
         (133, 68, 69, 82), (149, 75, 60, 83), (161, 79, 52, 85),
         (176, 75, 42, 80), (190, 65, 34, 71), (206, 50, 28, 57), (217, 38, 25, 46)]
    H = Hair(c, W, light=HAIR, dark=DARK, ink='#181417')
    c.mono = True
    c.hair_hd((548, 114), fit=False, flow=200, nape=216, seeds={'F': (565, 120), 'S': (cx-52, 147), 'B': (cx, 168)})
    H.light = rgb(HAIR)
    c.head()
    c.ears(cy=161, k=1, fwd=7)
    edge = [(0, 95), (22, 97), (38, 105), (52, 119), (65, 133), (82, 138),
            (95, 144), (101, 171), (105, 184), (111, 191, 4), (118, 184),
            (124, 195), (131, 203, 4), (140, 193), (147, 202), (153, 210, 4),
            (161, 200), (171, 207), (180, 215, 3)]
    E = [('t' if u else 'v', 'A', a, y, *u) for a, y, *u in edge]
    H.mass(E + [(k, v, -a, y, *u) for k, v, a, y, *u in E[-2:0:-1]], wall=(139, H.mat(None, .84)))
    # 逐缕放样。耳前的细卷贴着脸颊，耳后的发尾向外钩。
    def curl(path, w, th, s=1, col=HAIR):
        from kit.base import catmull
        from kit.figure import arcpath
        # 椭圆截面沿发束旋转，末段渐缩，最后封成一个尖。
        points = arcpath(catmull(np.array([(cx+s*x, d, y) for x, d, y in path], float), 44), 24)
        a = np.linspace(0, 2*np.pi, 10, endpoint=False)
        rings = []
        for u, p, tangent in zip(np.linspace(0, 1, 24)[:-1], points, np.gradient(points, axis=0)):
            t = tangent / np.linalg.norm(tangent)
            side = np.cross(t, [.6*s, 1, .05])
            side /= np.linalg.norm(side)
            scale = (.78+.22*np.sin(np.pi*u))*(1-.91*smoothstep(.55, 1, u))
            rings.append(p+scale*(np.outer(np.cos(a)*th/2, np.cross(side, t))+np.outer(np.sin(a)*w/2, side)))
        mat = c.flat(col, c.R.band('u', .29, .41, '#554c48', alpha=.55, soft=.055), shade=.18)
        c.add(c.R.loft('curl', rings, mat, cap0=True, cap1=tuple(points[-1]), line=.32), 'head')
    for s in (1, -1):
        curl([(32, 35, 99), (48, 39, 118), (51, 38, 141), (46, 37, 159), (34, 42, 165)], 19, 14, s)
        curl([(48, 23, 121), (52, 23, 147), (45, 30, 169), (49, 19, 181), (43, 25, 195)], 17, 14, s, DARK)
        curl([(48, -19, 132), (66, -18, 136), (79, -17, 142), (89, -16, 130)], 16, 16, s)
        curl([(62, -25, 141), (81, -24, 151), (87, -26, 165), (76, -26, 179), (79, -26, 190), (87, -28, 186)], 13, 15, s)
        curl([(52, -20, 139), (66, -22, 164), (60, -18, 180), (49, -16, 189), (54, -13, 201)], 19, 17, s, DARK)
        curl([(53, -32, 164), (60, -38, 185), (55, -37, 201), (65, -40, 206)], 17, 18, s)
    curl([(-17, 42, 85), (-10, 65, 105), (4, 66, 124), (-4, 63, 134)], 13, 10)
    curl([(2, 42, 87), (14, 62, 106), (30, 57, 120), (30, 56, 135)], 19, 11)
    # 耳后到后颈的几层卷尾错开高度，垂到领子上方。
    for s in (1, -1):
        curl([(39, -49, 176), (44, -47, 194), (34, -43, 206), (36, -40, 215)], 18, 15, s)
        curl([(17, -64, 179), (21, -60, 194), (14, -50, 209), (21, -47, 216)], 21, 14, s, DARK)
    beret(g)


def blouse(g):
    c, F, R, X = g.c, g.F, g.R, g.X
    T = [(218, 30, 24, 37, 2), (230, 42, 30, 42, 2), (242, 66, 39, 48, 2),
         (254, 89, 46, 54, 2), (271, 93, 54, 60, 2), (294, 83, 67, 63, 2.1),
         (324, 76, 80, 61, 2.1), (348, 74, 81, 58, 2.1), (379, 71, 72, 55, 2.2),
         (405, 73, 67, 59, 2.2), (426, 69, 65, 55, 2.2), (442, 71, 64, 58, 2.2),
         (463, 79, 65, 61, 2.2)]
    white = F.pic(WHITE, FOLD, parts=('shirt',), tol=.13, no=(SK, BLUE), edge=3)
    F.coat('shirt', T, white, 218, 462, rows=33)
    c.neck(r=22, to=266, up=40)
    # 露出的颈部沿衬衫向下收成尖角，跨过衣领上口。
    a = np.linspace(-1, 1, 24)
    rings = []
    for y, width, front, bend in [(195, 20, 17, 9), (211, 21, 21, 11), (218, 22, 27, 9),
                                  (230, 21, 33, 4), (244, 21, 43, 2), (261, 14, 53, 1),
                                  (278, 6, 61, .5), (288, 1, 66, 0)]:
        rings.append(np.stack([g.cx+width*a, front-bend*a*a, a*0+y], 1))
    F.add(R.loft('throat', rings, c.flat(SK, R.band('y', 185, 222, TAN, soft=6),
                 R.line('F', g.q([(519, 252), (524, 250), (532, 249)]), '#bf8464', .85, both=True)), closed=False,
                 out=(0, 1, 0), line=0), 'chest')
    F._bvh = {}
    F.patch('collar', g.q([(534, 218), (549, 228), (562, 269), (540, 254), (532, 261),
                           (535, 266), (512, 287), (531, 243)]), 5, ('shirt',),
            c.flat(WHITE, R.line('F', g.q([(512, 287), (528, 266), (542, 254)]), '#967c6b', 1, both=True)),
            'chest', grid=4)
    g.band(c.flat(WHITE), 218, lambda d, y: d*.16, [(0, -4), (0, 1), (5, 1.4), (13, 1), (15, -2)],
           name='collar_back')
    st = [((590, 248), (581, 300), -10, 20), ((605, 261), (582, 324), -9, 30),
          ((615, 282), (582, 346), -8, 35), ((626, 312), (584, 356), -6, 36),
          ((639, 344), (593, 370), -5, 37), ((655, 367), (599, 389), -3, 39),
          ((654, 377), (602, 399), 0, 35), ((660, 383), (611, 408), 3, 33)]
    F.tube('sleeve', g.S(st), F.pic(WHITE, FOLD, parts=('roll', 'sleeve'), no=(SK, BLUE), tol=.14),
           'sleeve', rows=30, cap0=True)
    cuff = [((652, 379), (604, 404), 0, 31), ((662, 378), (604, 408), 1, 36),
            ((667, 391), (614, 419), 4, 35), ((674, 409), (620, 435), 7, 34),
            ((671, 414), (624, 437), 8, 31), ((662, 412), (630, 430), 9, 21)]
    F.tube('roll', g.S(cuff), F.pic(WHITE, FOLD, parts=('roll', 'sleeve'), no=(SK, BLUE), tol=.14),
           'arm', rows=14, cap1=True)
    g.arm([((662, 408), (624, 425), 7, 22), ((670, 429), (635, 447), 9, 21),
           ((682, 453), (652, 470), 14, 19), ((697, 483), (671, 496), 19, 15),
           ((708, 502), (681, 514), 23, 14)], hand=((690, 21, 497), (725, 33, 574)),
          s=.9, thin=.9, splay=1.22, side=lambda x, d, y: d)

    # 手背向前转开，手腕处平滑过渡到小臂。
    for p in c.P.parts:
        if not p.name.startswith(('hand', 'thumb', 'finger')):
            continue
        x, d, y = R.art(np.asarray(p.v))
        s = np.sign(x-g.cx)
        u = np.abs(x-g.cx)-(X(690)-g.cx)-.45*(y-497)
        v = d-21-.155*(y-497)
        a = .66*smoothstep(497, 548, y)
        cs, sn = np.cos(a), np.sin(a)
        x += s*((cs-1)*u-sn*v)
        d += sn*u+(cs-1)*v
        p.v = R.P(np.stack([x, d, y], 1))
        nx, nd, nz = np.asarray(p.n).T
        p.n = np.stack([cs*nx+s*sn*nd, cs*nd-s*sn*nx, nz], 1).astype(F32)


def apron(g):
    c, F, R, X = g.c, g.F, g.R, g.X
    T = [(295, 87, 73, 66, 2), (326, 80, 85, 66, 2.1), (348, 78, 86, 63, 2.1),
         (382, 75, 76, 58, 2.2), (405, 78, 73, 63, 2.2), (418, 74, 70, 60, 2.2),
         (429, 77, 71, 63, 2.2), (436, 76, 69, 60, 2.2), (460, 86, 72, 68, 2.2),
         (500, 97, 79, 77, 2.2), (550, 106, 86, 82, 2.2), (605, 111, 93, 84, 2.2),
         (672, 116, 96, 87, 2.2)]
    edge = [(295, 49), (335, 42), (359, 31), (390, -6), (428, -40), (450, -44), (510, -48), (672, -49)]
    # 取高清布料上的颜料斑，袋口和袋底另缝线。
    def denim(names):
        return F.pic(BLUE, DEEP, '#a79865', '#9c6365', '#789058', '#ac7257', parts=names,
                     views='F', no=(BROWN, WHITE, SK), tol=.14, shade=.18,
                     post=lambda x, d, y, n, col: np.where(((y>650) & (col[:, 0]>col[:, 2]))[:, None], rgb(BLUE), col))
    cloth = denim(('apron', 'bib', 'pocket'))
    # 左右褪色的颜料和下摆缝线。
    for shape, color in [([(434, 643), (444, 625), (462, 640), (470, 679), (440, 676)], '#aea07c'),
                         ([(571, 643), (577, 625), (582, 653), (591, 670), (571, 676)], '#ac7159'),
                         ([(553, 468), (558, 457), (564, 462), (560, 483)], '#91a35a')]:
        cloth.layers.append(R.area('F', g.q(shape), color, alpha=.53, soft=2))
    cloth.layers.append(stitch(g, [(403, 666), (460, 681), (512, 685), (565, 681), (621, 666)], INK))
    cloth.layers.append(stitch(g, [(452, 302), (511, 303), (571, 302)], INK))
    panel(g, 'apron', T, edge, np.linspace(295, 672, 51), cloth, DEEP,
          tilt=lambda d, y: 20*smoothstep(560, 672, y)*d/92)
    for name, contour in [
            ('bib', [(470, 333), (512, 334), (553, 333), (551, 381), (545, 388), (512, 392), (478, 388), (472, 382)]),
            ('pocket', [(449, 481), (512, 485), (573, 481), (580, 565), (568, 572), (512, 575), (454, 572), (443, 565)])]:
        F._bvh = {}
        m = denim(('apron', 'bib', 'pocket'))
        m.layers.append(stitch(g, [(a+(512-a)*.08, b+5 if i<3 else b-5)
                                   for i, (a, b) in enumerate(contour+contour[:1])], INK))
        F.patch(name, g.q(contour), 2.7, ('apron',), m, 'coat', both=False, grid=6, puff=1)
    # 侧袋绕过髋部的弧线。
    F.patch('toolbag', [(g.cx-d, y) for d, y in [(49, 498), (-16, 493), (-19, 563), (48, 569)]],
            3, ('apron',), c.flat(BLUE, R.band('y', 499, 501, DEEP)), 'coat', ang=90, grid=6)
    strap = c.flat(BLUE, shade=.24)
    neckstrap(g, [(51, 56, 312, (.5, 1, 0)), (51, 54, 294, (.5, 1, -.3)),
                  (49, 44, 268, (.5, 1, -.4)), (44, 32, 247, (.4, 1, -.6)),
                  (39, 13, 232, (.6, .5, -1)), (37, -7, 226, (.7, .1, -1)),
                  (33, -30, 227, (.5, -.6, -1)), (20, -40, 229, (.2, -1, -.6)),
                  (0, -45, 230, (0, -1, -.3))], 15, 3, strap, ('shirt', 'apron'), glue=5)
    F._bvh = {}
    g.button('brass', X(562), 305, ('neckstrap', 'apron'), r=4.1, t=2.1, col='#ba8849', dark='#5f4027', both=True, mode='chest')
    F.strip('tie', [(X(x), d, y) for x, d, y in [(585, -19, 420), (572, -41, 428), (554, -54, 435),
             (533, -61, 440), (510, -63, 443)]], 19, 3, strap, 'coat', out=(.4, -1, 0))
    for name, shape, depth in [
        ('loop', [(514, 440), (528, 441), (554, 492), (539, 505), (520, 473)], 7),
        ('end', [(516, 445), (525, 448), (542, 552), (527, 564)], 2.3)]:
        c.pillow(name, g.q(shape), lambda x, y: -68-.2*(y-440), depth,
                 strap, rnd=5, grid=6, mode='coat', both=True)
    g.T.blob('knot', (g.cx, -66, 445), (10, 11, 11), strap, 'coat', n=16)


def legs(g):
    c, F, X, R = g.c, g.F, g.X, g.R
    mat = F.pic(BROWN, '#674732', parts=('leg', 'pelvis'), tol=.15, no=(BLUE, WHITE, SK))
    hip = [(440, 69, 57, 52, 2.2), (465, 79, 61, 62, 2.2), (520, 93, 67, 69, 2.3),
           (552, 95, 67, 69, 2.3), (576, 94, 63, 65, 2.3)]
    leg = [(598, 560, 45, 1, 56), (651, 560, 41, 2, 51), (697, 559, 35, 1, 45),
           (723, 559, 34, -1, 43), (752, 560, 35, -7, 42), (772, 559, 37, -11, 44),
           (811, 557, 33, -16, 40), (835, 558, 32, -17, 41), (851, 558, 30, -17, 39)]
    # 抬膝时裤腿前侧会挤到围裙折回的地方，藏在围裙下的部分让出空间。
    hip = [(y, w, f*k, b, q) for (y, w, f, b, q), k in zip(hip, [1, 1, .88, .72, .63])]
    F.pants(mat, hip, [(y, X(x), w, d, r*np.interp(y, [598, 638, 675], [.62, .78, 1]), r)
                       for y, x, w, d, r in leg], 585)
    for name, rows, col in [
        ('turnup', [(831, 33, 41), (833, 36, 44), (843, 34, 42), (859, 33, 40), (866, 31, 39), (868, 26, 36)], '#a67f62'),
        ('shin', [(853, 19, 24), (872, 17, 22), (892, 16, 20), (916, 18, 23)], SK)]:
        F.tube(name, g.S([((558+w, y), (558-w, y), -17, r, 3) for y, w, r in rows]),
               c.flat(col, R.line('S', [(501, 831), (503, 850), (502, 869)], '#604434', 1.4, both=True)),
               'pants', rows=10, cap1=True)
    leather = F.pic(LEATHER, '#69422d', parts=('boot',), tol=.14, views='F', no=(SK,))
    F.boot(leather, c.flat('#49332a'), (X(558), -17, -17), 16,
           [(882, -46), (900, -43), (923, -42), (954, -46), (969, -47)],
           [(12, 882), (9, 909), (18, 924), (38, 936), (69, 943), (82, 951), (86, 966)],
           [(-48, 0, 0), (-45, 14, 0), (-32, 22, 0), (1, 23, 0), (38, 28, 2),
            (59, 30, 2), (80, 22, 0), (88, 0, 0)],
           [(-48, 956, 970), (-20, 959, 972), (-12, 961, 966), (8, 966, 974),
            (40, 969, 981), (64, 968, 980), (88, 963, 975)], (22, 2.25),
           [969, 965, 961, 956, 951, 947, 944, 941, 937, 932, 923, 912, 898, 882],
           n=36, dip=4, rim=c.flat('#71442f'))
    F._bvh = {}
    F.patch('gusset', g.q([(565, 888), (578, 886), (578, 915), (588, 936), (581, 944), (569, 933)]),
            2.1, ('boot',), c.flat('#78452e'), 'foot', grid=4)


def build():
    c = Cast('painterF', tex=int(os.environ.get('ECHO_TEX', 2048)), side=514)
    c.skin(SK, TAN)
    c.body(chin=214, eye=151, hw=44, hd=1, sh=(593, -9, 270), el=(629, -3, 388),
           wr=(690, 21, 497), tip=(725, 33, 574), hip=(559, 570), knee=(559, -2, 729),
           ankle=(558, -17, 906), waist=432, crotch=585, nb=232, rarm=25, rleg=38, gait=.78)
    g = G(c)
    head(g)
    blouse(g)
    apron(g)
    legs(g)
    limp(c.P.body)
    # 腰以下把前片两侧逐渐交给同侧大腿，裆中保留两腿平滑混合。
    B = c.P.body
    original = B.weights
    def weights(v, mode):
        wt = original(v, mode)
        if mode != 'coat':
            return wt
        x, d, y = c.R.art(np.asarray(v))
        follow = smoothstep(557, 618, y)*smoothstep(-20, 30, d)*smoothstep(4, 22, np.abs(x-c.cx))
        wt += (original(v, 'pants')-wt)*follow[:, None]
        return wt
    B.weights = weights
    clean(c, 'shirt', 'throat', 'collar', 'neck', 'apron', 'leg', 'pelvis', 'sleeve', 'roll', 'boot', 'curl', 'beret')
    return g.done()
