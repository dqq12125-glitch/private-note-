# Mute。正脸不留须，银发从画面左侧分开。立领内露出白衫和石墨色马甲。
import os
import numpy as np
from kit import facehd
from kit.base import rgb, F32, smoothstep
from kit.cast import Cast
from kit.locks import Hair, Bit
from kit.human import BONES
from people.granny import soften, jaw, brow
from people.scientist import G, glasses, vshirt, clean, derby, armseam
from people.fit_champ import Tails, limp
from people.master1 import coat_outline

CLOTH, SHADE, INK = '#383739', '#24242b', '#141419'
SKIN, TAN = '#f7d4b6', '#bd846a'
WHITE, VEST = '#f6f3ed', '#444b55'


def head(g):
    c, F, R, cx = g.c, g.F, g.R, g.cx
    load = facehd._load

    def portrait(path):
        if os.path.basename(path) != 'mute_s.png':
            return load(path)
        a = load(os.path.join(facehd.DIR, 'mute_h_s.png'))
        # 侧稿的头发、镜架和下巴短须从量鼻梁的轮廓里扣掉，耳朵保留。
        y, x = np.ogrid[:2048, :2048]
        edge = np.interp(y/4.096, [0, 93, 140, 191, 232, 242, 264, 278, 322, 331, 337,
                         342, 348, 360, 366, 372, 383, 391, 407, 420, 428, 500],
                         [272, 357, 389, 399, 406, 405, 396, 400, 419, 422, 417,
                          400, 395, 396, 390, 393, 390, 384, 383, 379, 353, 308])*4.096
        a[x > edge] = 1
        a[(x <= edge) & (x > edge-155), :3] = rgb(SKIN)
        return a

    facehd._load = portrait
    restore = soften(c, band=134, y0=1210)
    try:
        c.face_hd(eyes=((809, 1100), (1260, 1099)), chin=1829, dx=21.9, s_eye=1079, s_chin=1745)
    finally:
        restore()
        facehd._load = load
    jaw(c, [(3, 154), (12, 170), (26, 182), (48, 192), (60, 198)])
    c.egg(crown=56, hw=49, f=58, b=49, mid=99)
    c.head()
    brow(c, top=65)
    c.ear_pts = [(1.8*x, 1.8*y) for x, y in [(246, 318), (244, 280), (232, 253),
                 (222, 238), (210, 236), (199, 248), (193, 271), (196, 291),
                 (212, 313), (224, 327), (235, 331)]]
    c.ears(cy=143, k=.96, fwd=8)
    W = [(42, 9, 16, 8), (45, 21, 34, 19), (52, 34, 52, 37), (61, 43, 67, 47),
         (75, 51, 76, 55), (92, 56, 72, 61), (108, 56, 67, 62), (121, 53, 65, 58),
         (131, 49, 64, 55), (145, 45, 59, 49), (160, 37, 55, 43), (178, 30, 48, 34)]
    h = Hair(c, W, light='#cbc7c0', dark='#868180', ink='#433a39')
    h.tuck(130, 173, amt=9)
    # 封后颈的皮要藏在后脑轮廓里，额头上沿避开偏分发旋。
    # 已经用高额头的补片，删去收下颌时附带的第二块额顶。
    c.P.parts[:] = [p for p in c.P.parts if p.name != 'brow1']
    nape = next(p for p in c.P.parts if p.name == 'nape')
    x, d, y = R.art(np.asarray(nape.v))
    d = np.maximum(d, -np.interp(y, [90, 130, 145, 175], [47, 43, 39, 27]))
    nape.v = R.P(np.stack([x, d, y], 1))
    hair = Bit(c, {
        'F': [(241, 505), (228, 362), (299, 205), (370, 182), (459, 107), (575, 124),
              (705, 208), (773, 347), (760, 493), (708, 365), (588, 271), (409, 286), (307, 337)],
        'S': [(192, 436), (227, 269), (392, 131), (607, 122), (759, 151), (793, 266),
              (622, 259), (563, 314), (500, 462), (418, 446), (368, 526), (365, 615),
              (308, 708), (269, 565)],
        'B': [(230, 442), (275, 261), (386, 148), (540, 119), (707, 210),
              (772, 412), (677, 593), (617, 704), (380, 697)]}, inset=8)
    # 偏分头顶向左移，右边一绺顺额头落下，两鬓向耳后梳。
    edge = [(0, 81), (15, 80), (29, 84), (41, 94), (52, 100), (59, 118),
            (65, 139), (73, 125), (88, 121), (99, 132), (110, 155), (124, 167),
            (130, 172), (139, 166), (147, 172), (158, 169), (166, 173), (180, 171)]
    outline = edge + [(360-a, y) for a, y in edge[-2:3:-1]]
    outline += [(319, 95), (329, 87), (339, 83), (344, 85), (350, 81)]
    # 银发从偏分线向两侧分束，用细弧线接上正、侧两张图的明暗。
    def silver(lip):
        mat = hair.skin('#c4bfba', gain=1.055)
        for points in [
                [(492, 81), (482, 68), (469, 73), (457, 93)],
                [(489, 82), (475, 79), (463, 87), (457, 99)],
                [(493, 81), (504, 61), (521, 59), (547, 70), (565, 86)],
                [(513, 67), (534, 72), (552, 90), (566, 95)]]:
            mat.layers.append(R.line('F', g.q(points), '#736b68', 1.38, alpha=.69, taper=.22))
            mat.layers.append(R.line('F', g.q([(x, y-2) for x, y in points]), '#fffaf0', 1.8, alpha=.52))
        return mat

    h.mass([('v', 'A', a, y) for a, y in outline], crown=(1, 6), rows=19,
           low=4, skin=silver, bulge=1.15)
    x, d, y = R.art(np.asarray(h.p.v))
    y += smoothstep(81, 49, y)*(6*smoothstep(cx-5, cx-30, x)-2)
    h.p.v = R.P(np.stack([x, d, y], 1))
    for name, path, width in [
            ('sweep', [(-22, 28, 77), (-16, 58, 68), (-2, 71, 69), (12, 75, 81), (23, 68, 99)], 29),
            ('crest', [(13, 13, 62), (31, 13, 63), (52, 10, 62)], 16),
            ('wisp', [(-39, 12, 78), (-50, 10, 91), (-63, 6, 96)], 15),
            ('curl', [(41, 10, 74), (52, 9, 84), (63, 5, 88)], 16)]:
        h.flick(name, path, width, 11, low=True, skin=hair.skin('#d3cec5', views='F', gain=1.075), root=.75, line=.31)
    F._bvh = {}
    glasses(c, F, 23.1, 132.3, 16.2, 10.4, r=.79, clear=.6, sq=3.05,
            col='#403b39', hi='#b7b1a7', back=-2, wrap=6, ear=-7, hair=('hair_top',))


def coat(g):
    c, F, R, cx, X = g.c, g.F, g.R, g.cx, g.X
    body = [(200, 44, 33, 44, 2), (212, 48, 39, 50, 2), (221, 69, 43, 55, 2.1),
            (231, 95, 47, 61, 2.2), (242, 113, 52, 65, 2.2), (254, 114, 57, 69, 2.2),
            (289, 103, 73, 77, 2.2), (345, 94, 83, 72, 2.3), (407, 86, 86, 64, 2.3),
            (430, 89, 87, 66, 2.3), (480, 98, 89, 74, 2.3), (553, 111, 92, 86, 2.3),
            (635, 124, 95, 98, 2.25), (701, 135, 98, 105, 2.2), (747, 140, 100, 110, 2.15)]
    g.top(body)
    c.neck(r=28, chest=32, up=53, to=264)
    gap = [(200, 29), (230, 27), (250, 19), (310, 24), (398, 32), (504, 43), (621, 56), (780, 70)]
    def tilt(d, y):
        return smoothstep(574, 747, y)*np.interp(d, [-110, -70, 0, 58, 100], [-12, -13, -7, 16, 31])
    tails = Tails(g, body, gap, [(200, 0), (595, 0), (751, 9.5)], tilt, th=3.5, n=38)
    mask = g.both([(526, 190), (629, 215), (636, 512), (548, 533)])
    cloth = F.pic(CLOTH, SHADE, parts=('coat',), tol=.123, mask=mask, views='FB', no=(VEST,))
    cloth.layers += [R.line('B', [(cx, 208), (cx, 591)], INK, 1.25, alpha=.7),
                     R.line('F', g.q([(596, 321), (590, 394), (602, 485)]), INK, 1, both=True),
                     R.line('F', [(cx+x+7, y) for y, x in gap], INK, 1.45, both=True, taper=.01)]
    tails.build('coat', cloth, np.linspace(200, 747, 51), '#20212a', inner=22)
    shirt = c.flat(WHITE, R.band('y', 462, 598, '#28272a'), R.line('F', [(cx+5, 236), (cx+5, 326)], '#989390', 1, both=True),
                   R.line('F', g.q([(512, 236), (532, 230), (545, 218)]), '#a69e96', 1.2, both=True))
    linen = vshirt(g, [(200, -3), (245, 6), (290, 11), (364, 14), (485, 15)],
           [(0, 236), (4, 220), (8, 211), (24, 205), (32, 202), (43, 220)], 495, shirt, half=48, m=24)
    # 白衫的肩端向后收，前中留出立领里的窄 V 口。
    x, d, y = R.art(np.asarray(linen.v))
    d -= 13*smoothstep(15, 28, abs(x-cx))*smoothstep(304, 243, y)
    linen.v = R.P(np.stack([x, d, y], 1))

    def patch(name, pts, height, on, col, both=True, **kw):
        F._bvh = {}
        mat = c.flat(col, shade=.23) if isinstance(col, str) else col
        F.patch(name, g.q(pts), height, on, mat, 'coat', both=both, **kw)
    vest = [(465, 250), (482, 258), (492, 282), (511, 318), (531, 282), (541, 258),
            (558, 250), (558, 488), (534, 500), (511, 471), (489, 500), (465, 488)]
    waist = c.flat(VEST, R.line('F', g.q([(513, 317), (506, 332), (507, 460), (512, 474)]),
                              INK, 1.5, taper=.01), R.area('F', g.q([(471, 409), (511, 430),
                              (553, 410), (542, 430), (517, 436), (485, 429)]), '#333740', alpha=.72))
    patch('vest', vest, 5, ('shirt', 'pelvis'), waist, False, grid=6, sink=3, rnd=1.3)
    F._bvh = {}
    for i, y in enumerate([339, 377, 414, 451]):
        g.button('veststud'+str(i), cx+2, y, ('vest',), r=4, t=3, col='#656971', dark=INK, mode='coat')
    # 领座前开口，下沿收进肩部。前角与外套门襟对齐。
    a = np.radians(np.linspace(30, 330, 53))
    def ring(w, f, b, z, slope):
        u = np.cos(a)
        return np.stack([cx+w*np.sin(a), np.where(u>0, f, b)*u, z+slope*u], 1)
    rings = [ring(*v) for v in [(34, 32, 33, 212, 21), (39, 34, 36, 192, 19),
             (46, 40, 42, 189, 18), (49, 42, 45, 192, 18), (50, 45, 51, 210, 19),
             (52, 53, 58, 224, 21), (48, 43, 43, 228, 16), (38, 35, 39, 222, 17)]]
    F.add(R.loft('stand', np.stack(rings, axis=1), c.flat('#39383a', R.band('v', 0, .27, '#1e1e24'),
                 R.band('v', .31, .35, '#544f50', soft=.1)),
                 cap0=True, cap1=True, line=.39), 'chest')
    flap = [(582, 468), (604, 479), (608, 501), (585, 489)]
    seam = R.line('F', g.q(flap+[flap[0]]), INK, 2, both=True, smooth=False, taper=.02)
    patch('flap', flap, 3.3, ('coat',), c.flat('#39383b', seam), grid=4, rnd=1.3, puff=.9)
    for i, (x, y) in enumerate([(479, 260), (474, 308), (470, 356), (466, 405), (462, 453), (456, 503)]):
        F._bvh = {}
        g.button('stud'+str(i), X(x), y, ('coat_r',), r=5.5, t=3.4, col='#918b84', dark='#2a292b', mode='coat')
        ps = [g.seat('hole', X(1023-x+u), y-u*.09, ('coat',), .5)[0] for u in [-5, 0, 6]]
        F.strip('hole'+str(i), ps, 1.9, 1, c.flat(INK), 'coat', n=5, both=False, line=.14)


def arms(g):
    c, F, X = g.c, g.F, g.X
    st = [((612, 237), (603, 290), -14, 21), ((626, 242), (601, 318), -14, 31),
          ((632, 256), (599, 346), -14, 36), ((640, 289), (601, 365), -14, 38),
          ((648, 314), (609, 381), -13, 38), ((661, 360), (619, 400), -9, 36),
          ((672, 380), (621, 410), -6, 36), ((678, 396), (625, 418), -2, 35),
          ((689, 420), (635, 441), 4, 33), ((702, 451), (650, 470), 11, 31),
          ((718, 489), (672, 511), 19, 29)]
    m = F.pic(CLOTH, SHADE, parts=('sleeve',), tol=.13, no=(SKIN, WHITE), views='FB')
    m.layers.append(armseam(g, INK, y1=355))
    F.tube('sleeve', g.S(st), m, 'sleeve', rows=38, n=29, cap0=True, cap1=True)
    def cuff(t, r):
        return ((705+t*.45+r, 454+t-r*.45), (659+t*.45-r, 476+t+r*.45), 12+t*.19, 31+r)
    for name, col, rows in [('cuff', CLOTH, [(0, -3), (1, 2.4), (4, 3), (38, 3), (40, 2), (40, -5)]),
                            ('linen', WHITE, [(32, -5), (39, -4), (46, -4), (47, -11)])]:
        F.tube(name, g.S([cuff(*p) for p in rows]), c.flat(col), 'arm', n=28, cap1=True)
    g.T.hand((X(701), 21, 509), (X(737), 32, 583), s=.98, thin=.96, curl=.26, splay=1.55, sk=SKIN, dark=TAN)
    for p in c.P.parts:
        if not p.name.startswith(('hand', 'finger', 'thumb')):
            continue
        x, d, y = g.R.art(np.array(p.v))
        side = np.sign(x-g.cx)
        u = abs(x-g.cx)-189.5-.485*(y-509)
        v = d-21-.15*(y-509)
        a = .48*smoothstep(509, 553, y)
        cs, sn = np.cos(a), np.sin(a)
        x += side*((cs-1)*u-sn*v)
        d += sn*u+(cs-1)*v
        p.v = g.R.P(np.stack([x, d, y], 1))
        nx, nd, nz = np.asarray(p.n).T
        p.n = np.stack([cs*nx+side*sn*nd, cs*nd-side*sn*nx, nz], 1).astype(F32)



def lower(g):
    F, X = g.F, g.X
    pl = [(458, 78, 57, 54, 2.3), (490, 86, 66, 60, 2.3), (531, 96, 65, 64, 2.3),
          (557, 97, 61, 63, 2.3), (569, 96, 59, 62, 2.3)]
    leg = [(586, 562, 46, 1, 56), (637, 564, 43, 2, 53), (693, 567, 39, 1, 48),
           (722, 569, 38, -2, 45), (751, 571, 36, -6, 44), (792, 572, 35, -11, 42),
           (849, 574, 32, -17, 38), (868, 575, 33, -19, 39), (883, 576, 31, -20, 38),
           (897, 576, 33, -21, 40), (919, 577, 31, -21, 38)]
    F.pants(F.pic('#363537', '#222126', parts=('pelvis', 'leg'), no=(VEST,), tol=.13),
            pl, [(y, X(x), w, d, r, r) for y, x, w, d, r in leg], 573, sag=(856, 18))
    derby(g, (X(577), -21), 27, -58, 87, col='#343338', dark='#212125', sole='#212124', hi='#706f72')


def hem_weights(body):
    # 高抬腿时后摆会擦过小腿。只让膝窝下方的后摆多跟随小腿，后中线平滑过渡。
    original = body.weights
    calves = [BONES.index('shin'+side) for side in 'LR']

    def weights(v, mode):
        w = original(v, mode)
        if mode != 'coat':
            return w
        x, back, z = np.asarray(v).T
        knee = body.L['kneeL'][2]
        t = .48*smoothstep(knee+.09, knee-.015, z)*smoothstep(.031, .084, back)
        side = smoothstep(-.011, .011, x)
        w *= 1-t[:, None]
        w[:, calves[0]] += t*side
        w[:, calves[1]] += t*(1-side)
        return w

    body.weights = weights


def build():
    c = Cast('mute', tex=int(os.environ.get('ECHO_TEX', 2048)), side=517, cx=512)
    c.skin(SKIN, TAN)
    c.body(chin=200, eye=130, hw=43, hd=7, sh=(619, -14, 269), el=(647, -6, 394),
           wr=(701, 21, 509), tip=(737, 32, 583), hip=(562, 571), knee=(569, -2, 725),
           ankle=(577, -21, 912), waist=431, crotch=573, nb=214, rarm=27, rleg=45, gait=.71)
    g = G(c)
    head(g)
    lower(g)
    coat(g)
    arms(g)
    limp(c.P.body)
    hem_weights(c.P.body)
    coat_outline(c)
    clean(c, 'coat', 'stand', 'shirt', 'vest', 'sleeve', 'leg', 'pelvis', 'hair', 'neck', 'flap')
    return g.done()
