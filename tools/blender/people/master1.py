# 道场师父一。正面为准，银发向右分，只有唇髭。外衣敞开，马甲下摆露出两个尖。
import os
import numpy as np
from kit import facehd
from kit.base import rgb, F32, smoothstep
from kit.cast import Cast
from kit.human import BONES
from kit.locks import Hair, Bit
from people.granny import soften, jaw, brow
from people.scientist import G, glasses, vshirt, clean, derby, armseam
from people.fit_champ import Tails, limp

BLUE, SHADE, INK = '#5c718b', '#384b66', '#202d40'
SKIN, TAN = '#f6d3b7', '#be876f'
WHITE, VEST, TIE = '#f9f6f0', '#d3cfca', '#3a4050'


def head(g):
    c, F, R, cx = g.c, g.F, g.R, g.cx
    load = facehd._load

    def portrait(path):
        if os.path.basename(path) != 'master1_s.png':
            return load(path)
        a = load(os.path.join(facehd.DIR, 'master1_h_s.png'))
        # 侧稿的头发、髭和下巴长须从量鼻梁的轮廓里扣掉，耳朵保留。
        y, x = np.ogrid[:2048, :2048]
        edge = np.interp(y/4.096, [0, 98, 142, 190, 231, 239, 255, 271, 321, 329, 335,
                         340, 354, 366, 374, 385, 393, 405, 425, 437, 448, 452, 500],
                         [270, 365, 397, 404, 414, 413, 404, 409, 432, 431, 423,
                          407, 400, 398, 401, 396, 388, 394, 396, 391, 377, 350, 310])*4.096
        a[x > edge] = 1
        a[(x <= edge) & (x > edge-155), :3] = rgb(SKIN)
        return a

    facehd._load = portrait
    restore = soften(c, band=134, y0=1210)
    try:
        c.face_hd(eyes=((799, 1108), (1250, 1108)), chin=1876, dx=21.5, s_eye=1054, s_chin=1848)
    finally:
        restore()
        facehd._load = load
    jaw(c, [(1, 160), (10, 175), (24, 187), (45, 198), (61, 204)])
    c.egg(crown=57, hw=51, f=60, b=51, mid=104)
    c.head()
    brow(c, top=68)
    c.ear_pts = [(1.8*x, 1.8*y) for x, y in [(239, 316), (239, 277), (231, 253),
                 (219, 239), (208, 237), (198, 241), (189, 254), (186, 279),
                 (194, 298), (209, 321), (220, 333), (233, 335)]]
    c.ears(cy=147, k=.98, fwd=5)
    W = [(44, 8, 19, 8), (47, 22, 38, 25), (53, 36, 54, 41), (61, 45, 67, 50),
         (73, 52, 75, 59), (88, 59, 68, 66), (98, 58, 65, 68), (112, 57, 62, 67),
         (128, 54, 62, 61), (141, 49, 60, 54), (159, 41, 56, 45), (177, 33, 52, 39)]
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
        'F': [(222, 463), (212, 326), (292, 168), (473, 105), (597, 133), (643, 177),
              (726, 214), (792, 362), (768, 507), (728, 440), (696, 300), (621, 268),
              (511, 295), (371, 270), (298, 309), (279, 400), (254, 511)],
        'S': [(183, 267), (322, 149), (529, 109), (747, 153), (810, 216), (772, 264),
              (688, 258), (574, 333), (573, 400), (504, 497), (445, 454), (369, 486),
              (345, 587), (306, 676), (263, 714), (167, 525), (157, 426)],
        'B': [(239, 470), (218, 358), (269, 202), (372, 131), (557, 109), (723, 202),
              (789, 417), (709, 615), (639, 724), (491, 707), (358, 730)]}, inset=7)
    edge = [(0, 81), (14, 79), (26, 79), (37, 82), (44, 88), (48, 106), (57, 122),
            (65, 142), (74, 130), (87, 126), (98, 132), (109, 156), (119, 165),
            (128, 175), (135, 171), (143, 176), (152, 171), (158, 174), (168, 169), (180, 171)]
    outline = edge + [(360-a, y) for a, y in edge[-2:0:-1]]
    h.mass([('v', 'A', a, y) for a, y in outline], crown=(9, 6), rows=19, low=4,
           skin=lambda lip: hair.skin('#bcb7b1'), bulge=1.1)
    # 偏分一侧较高，鬓角处不加高度。
    x, d, y = R.art(np.asarray(h.p.v))
    y += 4.2*smoothstep(86, 52, y)*smoothstep(cx-8, cx+30, x)
    h.p.v = R.P(np.stack([x, d, y], 1))
    F._bvh = {}
    glasses(c, F, 23.4, 136, 16.3, 11.9, r=.78, clear=1.05, sq=2.65, col='#594638',
            hi='#cba886', back=5, wrap=6, ear=-3, hair=('hair_top',))
    # 髭根压在鼻子下面，每半边顺嘴角往下梳。
    F._bvh = {}
    def silver(ctx, cur):
        x, d, y = R.art(ctx.pos)
        u = abs(x-cx)
        v = .3 + .25*np.sin(u*1.39-y*1.2) + .12*np.sin(u*2.5-y*1.75)
        k = np.clip(v+smoothstep(176, 169, y)*.4, 0, 1)
        return (rgb('#655e5b')+(rgb('#d9d4cc')-rgb('#655e5b'))*k[:, None]).astype(F32)
    F.patch('moustache', g.q([(511, 166), (519, 165), (527, 166), (532, 170), (537, 178),
            (525, 177), (518, 177), (511, 176)]), 3.6, ('face',), c.flat('#aaa49f', silver),
            'head', puff=2.7, rnd=1, grid=2, line=.26, dense=3)


def coat(g):
    c, F, R, cx, X = g.c, g.F, g.R, g.cx, g.X
    body = [(202, 42, 29, 47, 2), (215, 59, 39, 55, 2.1), (228, 90, 45, 62, 2.1),
            (242, 119, 51, 68, 2.16), (257, 123, 57, 74, 2.2), (293, 115, 72, 78, 2.2),
            (345, 106, 84, 75, 2.3), (404, 98, 87, 71, 2.3), (438, 97, 87, 72, 2.3),
            (483, 105, 88, 79, 2.3), (555, 115, 91, 87, 2.3), (630, 123, 95, 94, 2.3),
            (700, 131, 101, 101, 2.3), (755, 137, 105, 111, 2.3)]
    g.top(body)
    c.neck(r=30, chest=35, up=52, to=258)
    gap = [(202, 35), (246, 40), (321, 38), (412, 35), (491, 41), (572, 47), (776, 62)]
    def tilt(d, y):
        return smoothstep(592, 755, y)*np.interp(d, [-111, -65, -15, 35, 100], [-10, -8, -9, 4, 25])
    tails = Tails(g, body, gap, [(201, 0), (648, 0), (753, 4.8)], tilt, th=3.5, n=38)
    mask = g.both([(540, 193), (610, 213), (622, 508), (546, 542)])
    cloth = F.pic(BLUE, SHADE, parts=('coat',), tol=.125, mask=mask, views='FB', no=(TIE, VEST))
    cloth.layers += [R.line('B', [(cx, 216), (cx, 634)], INK, 1.25, alpha=.68),
                     R.line('F', g.q([(592, 334), (591, 430), (601, 484)]), SHADE, 1, both=True)]
    tails.build('coat', cloth, np.linspace(202, 755, 50), '#303e53', inner=22)
    # 衬衫、领带、两尖马甲。最下端与长裤叠合。
    vshirt(g, [(203, 7), (276, 13), (347, 15), (463, 16), (517, 12)],
           [(0, 221), (18, 215), (32, 209), (46, 215)], 482, c.flat(WHITE), half=46, m=25)
    def patch(name, pts, height, on, col, both=True, **kw):
        F._bvh = {}
        mat = c.flat(col, shade=.23) if isinstance(col, str) else col
        F.patch(name, g.q(pts), height, on, mat, 'coat', both=both, **kw)
    patch('tie', [(507, 239), (516, 239), (529, 318), (511, 357), (494, 318)],
          3, ('shirt',), TIE, False, puff=1.4)
    patch('knot', [(496, 224), (527, 224), (518, 250), (505, 250)],
          6, ('shirt',), '#454959', False, puff=2.6)
    vest = [(467, 232), (475, 246), (487, 286), (511, 333), (536, 286), (548, 246),
            (556, 232), (556, 495), (535, 509), (511, 480), (488, 509), (467, 495)]
    waist = c.flat(VEST, R.line('F', g.q([(512, 333), (503, 345), (503, 469), (511, 481)]),
                              '#635c5c', 1.2, taper=.01), shade=.21)
    patch('vest', vest, 6, ('shirt', 'pelvis'), waist, False, grid=7, sink=3, rnd=1.5)
    F._bvh = {}
    for i, y in enumerate([352, 388, 425, 461]):
        g.button('veststud'+str(i), cx+1, y, ('vest',), r=4.6, t=2.9, col='#aaa299', dark='#726860', mode='coat')
    patch('points', [(515, 225), (540, 210), (549, 222), (535, 254)],
          8, ('shirt',), c.flat(WHITE, R.line('F', g.q([(516, 226), (535, 253), (549, 222)]), SHADE, 1.6, both=True, smooth=False)), puff=1.4, grid=4, rnd=1)
    # 领座从后颈包到肩上，再分成上下两片驳领。
    a = np.radians(np.linspace(49, 311, 45))
    F.add(R.loft('stand', [g.T.wrap(y, a, off) for y, off in [(184, -12), (182, -7), (191, 1),
          (202, 4), (210, 1.5), (216, -6), (218, -16)]], c.flat(BLUE, R.band('u', .55, .58, SHADE)), closed=False, line=.37), 'chest')
    F.add(R.loft('lining', [g.T.wrap(y, a, off) for y, off in
          [(188, -14), (196, -5), (206, -3), (221, -4), (232, -10)]],
          c.flat(SHADE), closed=False, line=.1), 'chest')
    lapel = c.flat('#687e98', R.line('F', g.q([(553, 252), (590, 277), (551, 393)]),
                   INK, 1.15, both=True, smooth=False, taper=.03))
    patch('notch', [(551, 211), (564, 220), (591, 250), (564, 264), (551, 254)],
          4, ('coat', 'stand'), BLUE, grid=4, rnd=1)
    patch('lapel', [(552, 248), (594, 275), (585, 311), (548, 411), (550, 308)],
          5, ('coat',), lapel, grid=5, rnd=1)
    for name, pts, pair in [
            ('welt', [(582, 316), (608, 313), (608, 324), (580, 327)], False),
            ('flap', [(590, 482), (613, 477), (616, 498), (595, 503)], True)]:
        seam = R.line('F', g.q(pts+[pts[0]]), INK, 2.15, both=pair, smooth=False, taper=.02)
        patch(name, pts, 3.8, ('coat',), c.flat('#607896', seam), pair, grid=4, rnd=1.7, puff=.8, dense=2)
    for i, (x, y) in enumerate([(463, 413), (459, 469), (454, 528)]):
        F._bvh = {}
        g.button('stud'+str(i), X(x), y, ('coat_r',), r=5.7, t=3, col='#bdb8b1', dark='#514d50', mode='coat')
        ps = [g.seat('hole', X(1023-x+u), y-u*.08, ('coat',), .5)[0] for u in [-5, 0, 6]]
        F.strip('hole'+str(i), ps, 1.7, 1, c.flat(INK), 'coat', n=5, both=False, line=.14)


def arms(g):
    c, F, X = g.c, g.F, g.X
    st = [((616, 237), (609, 286), -13, 21), ((633, 244), (610, 317), -13, 31),
          ((641, 258), (610, 348), -14, 36), ((648, 295), (610, 370), -14, 38),
          ((655, 336), (611, 388), -12, 38), ((665, 386), (614, 411), -8, 36),
          ((670, 405), (617, 426), -5, 37), ((671, 424), (621, 440), -2, 35),
          ((678, 458), (626, 474), 6, 32), ((684, 497), (633, 505), 15, 31),
          ((688, 523), (639, 532), 21, 29)]
    m = F.pic(BLUE, SHADE, parts=('sleeve',), tol=.14, no=(SKIN, WHITE), views='FB')
    m.layers.append(armseam(g, INK, y1=362))
    F.tube('sleeve', g.S(st), m, 'sleeve', rows=37, n=28, cap0=True, cap1=True)
    def cuff(t, r):
        return ((683+t*.15+r, 489+t), (632+t*.15-r, 497+t), 14+t*.21, 31+r)
    for name, col, rows in [('cuff', BLUE, [(0, -3), (1, 1.8), (4, 2), (40, 2), (43, 1), (44, -6)]),
                            ('linen', WHITE, [(33, -6), (42, -5), (49, -5), (51, -12)])]:
        F.tube(name, g.S([cuff(*p) for p in rows]), c.flat(col), 'arm', n=28, cap1=True)
    F._bvh = {}
    F.patch('tab', [(g.cx-u, y) for u, y in [(-2, 502), (34, 498), (37, 515), (0, 521)]],
            2, ('cuff',), c.flat('#647a93'), 'arm', ang=90, grid=4)
    F._bvh = {}
    g.button('cufflink', g.cx-27, 507, ('tab',), r=3.4, t=2, ang=90, mode='arm', both=True, col='#989798')
    g.T.hand((X(666), 24, 538), (X(659), 34, 623), s=1.02, curl=.62, splay=1.16, sk=SKIN, dark=TAN)
    for p in c.P.parts:
        if not p.name.startswith(('hand', 'finger', 'thumb')):
            continue
        x, d, y = g.R.art(np.array(p.v))
        side = np.sign(x-g.cx)
        u = abs(x-g.cx)-154.5+.08*(y-538)
        v = d-24-.12*(y-538)
        a = .38*smoothstep(538, 583, y)
        cs, sn = np.cos(a), np.sin(a)
        x += side*((cs-1)*u-sn*v)
        d += sn*u+(cs-1)*v
        p.v = g.R.P(np.stack([x, d, y], 1))
        nx, nd, nz = np.asarray(p.n).T
        p.n = np.stack([cs*nx+side*sn*nd, cs*nd-side*sn*nx, nz], 1).astype(F32)


def lower(g):
    F, X = g.F, g.X
    pl = [(478, 78, 57, 54, 2.3), (493, 86, 66, 60, 2.3), (531, 96, 65, 64, 2.3),
          (557, 97, 61, 63, 2.3), (569, 96, 59, 62, 2.3)]
    leg = [(586, 562, 46, 1, 56), (637, 564, 43, 2, 53), (693, 567, 39, 1, 48),
           (722, 569, 38, -2, 45), (751, 571, 36, -6, 44), (792, 572, 35, -11, 42),
           (849, 574, 32, -17, 38), (868, 575, 33, -19, 39), (883, 576, 31, -20, 38),
           (897, 576, 33, -21, 40), (919, 577, 31, -21, 38)]
    F.pants(F.pic('#404855', '#252832', parts=('pelvis', 'leg'), no=(BLUE,), tol=.13),
            pl, [(y, X(x), w, d, r, r) for y, x, w, d, r in leg], 573, sag=(856, 18))
    derby(g, (X(577), -21), 24, -58, 86, col='#343338', dark='#212125', sole='#212124')


def coat_outline(c):
    # 内衬不描边。外层在胯、膝弯处随蒙皮权重收细，让减面后衣摆仍能跟腿弯曲。
    thigh = [BONES.index('thigh'+s) for s in 'LR']
    shin = [BONES.index('shin'+s) for s in 'LR']
    for p in c.P.parts:
        if p.name not in ('coat', 'coat_r'):
            continue
        v = np.asarray(p.v, float)
        outer = (v[:, :2]*np.asarray(p.n)[:, :2]).sum(1) >= 0
        # 按导出时的四骨骼、单字节精度算描边，避免细线在两档模型间跳变。
        weights = c.P.body.weights(v, p.wmode)
        indices = np.argsort(-weights, axis=1)[:, :4]
        w = np.take_along_axis(weights, indices, axis=1)
        w[w < .01] = 0
        w /= w.sum(1, keepdims=True)
        wb = np.rint(w*255).astype(int)
        wb[:, 0] += 255-wb.sum(1)
        leg = (wb*np.isin(indices, thigh)).sum(1)/255
        calf = (wb*np.isin(indices, shin)).sum(1)/255
        p.line = np.where(outer, .46-.31*leg-.14*calf, 0).astype(F32)


def build():
    c = Cast('master1', tex=int(os.environ.get('ECHO_TEX', 2048)), side=507, cx=512)
    c.skin(SKIN, TAN)
    c.body(chin=207, eye=132, hw=46, hd=8, sh=(619, -13, 268), el=(642, -6, 407),
           wr=(666, 24, 538), tip=(659, 34, 623), hip=(562, 571), knee=(569, -2, 725),
           ankle=(577, -21, 912), waist=457, crotch=573, nb=214, rarm=27, rleg=45, gait=.71)
    g = G(c)
    head(g)
    lower(g)
    coat(g)
    arms(g)
    limp(c.P.body)
    coat_outline(c)
    clean(c, 'coat', 'lapel', 'stand', 'shirt', 'points', 'vest', 'sleeve', 'leg', 'pelvis', 'hair', 'neck', 'flap')
    return g.done()
