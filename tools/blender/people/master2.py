# 道场师父 2。齐刘海，鬓发长过下巴。星纹沿驳领、袖口和两片前襟排布。
import os
import numpy as np
from kit import facehd
from kit.base import F32, rgb, smoothstep
from kit.cast import Cast
from kit.locks import Hair
from kit.human import BONES
from people.scientist import G, vshirt, clean, armseam
from people.fit_champ import Tails, limp, pline
from people.granny import aline
from people.master1 import coat_outline

SKIN, TAN = '#ffe4ca', '#da9981'
NAVY, DARK, INK = '#413e5f', '#2b2945', '#19162a'
SILK, VIOLET = '#b499c0', '#655682'
LILAC, SILVER = '#a699be', '#cbc4d6'


def head(g):
    c, cx = g.c, g.cx
    load = facehd._load

    def portrait(path):
        if os.path.basename(path) == 'master2.png':
            # 脸颊高光一度接近白底，略压蓝通道，让取样区连续。
            a = load(path)
            a[..., 2] *= .96
            return a
        if os.path.basename(path) != 'master2_s.png':
            return load(path)
        a = load(os.path.join(facehd.DIR, 'master2_h_s.png'))
        # 去掉侧图的刘海，按眉弓至下颌量轮廓。
        y, x = np.ogrid[:2048, :2048]
        edge = np.interp(y/4.096, [0, 125, 191, 245, 265, 290, 299, 312, 331, 341, 347,
                         366, 377, 383, 388, 395, 399, 413, 433, 438, 500],
                         [236, 365, 398, 409, 408, 403, 403, 407, 418, 427, 424,
                          408, 407, 401, 403, 399, 399, 393, 386, 376, 311])*4.096
        a[x > edge] = 1
        a[(x <= edge) & (x > edge-140), :3] = rgb(SKIN)
        return a

    facehd._load = portrait
    try:
        c.face_hd(eyes=((744, 1286), (1300, 1287)), chin=1924, dx=27, s_eye=1182, s_chin=1794,
                  hair=(484, 85), gain=.68)
    finally:
        facehd._load = load
    # 正脸下颌沿两颊收弧，最后几圈向后退，避免下巴中心拖出一条尖。
    c._rows = [(y, np.interp(y, [154, 164, 174, 184, 191, 198, 205, 209, 211, 212],
               [48, 45, 42, 38, 34, 28, 17, 10, 6, 2]) if y>154 else w,
               f, min(b, f-3), *tail) for y, w, f, b, *tail in c._rows]
    c.egg(crown=51, hw=59, f=73, b=68, mid=116)
    c.head()
    # 耳廓藏在两侧发片里，只露出耳垂。侧图完全遮耳，按正面补轮廓。
    for k in (1, -1):
        g.T.blob('ear'+str(k), (cx+k*46, 16, 161), (6.3, 9, 13), c.flat(SKIN), 'head', n=14, line=.25)
    w = [(43, 13, 17, 16), (45, 23, 30, 26), (51, 35, 46, 39), (61, 47, 61, 52),
         (75, 58, 71, 65), (91, 65, 79, 71), (109, 70, 82, 75), (125, 74, 77, 77),
         (143, 78, 75, 81), (163, 82, 76, 83), (177, 79, 75, 81), (190, 75, 74, 73),
         (201, 68, 72, 62), (211, 59, 70, 53), (219, 53, 70, 47)]
    H = Hair(c, w, light='#443b56', dark='#272338', ink='#161322')
    c.hair_hd((469, 100), fit=False, nape=218,
              seeds={'F': (cx-39, 86), 'S': (cx-31, 106), 'B': (cx, 115)})
    H.tuck(156, 194, amt=4)
    edge = [(0, 132), (5, 132), (9, 121), (11, 132, -1), (15, 111),
            (18, 130), (24, 130), (26, 121), (28, 130), (32, 129), (36, 130),
            (38, 128), (38.5, 133), (38.7, 178), (43, 220, 1), (58, 204),
            (69, 215, 3), (77, 201), (87, 211, 4), (95, 196), (109, 208, 3),
            (117, 195), (126, 206, 1), (134, 198), (143, 206), (147, 198),
            (155, 204, 0), (164, 199), (180, 202)]
    e = [('t' if o else 'v', 'A', a, y, *o) for a, y, *o in edge]
    H.mass(e+[(k, v, -a, y, *o) for k, v, a, y, *o in e[-2:0:-1]],
           crown=(0, 2), rows=19, low=6, bulge=1.2, t=5, wall=(124, c.flat('#221d33')))
    # 刘海下面不投脸上的肤色。
    def fringe(ctx, cur):
        x, d, y = g.R.art(ctx.pos)
        k = smoothstep(.05, .17, cur[:, 0]-cur[:, 2])*smoothstep(136, 124, y)
        return (cur+(rgb('#352d46')-cur)*k[:, None]).astype(F32)
    H.p.skin.layers.append(fringe)
    for s in (1, -1):
        H.flick('tip', [(s*73, -4, 139), (s*84, -6, 165), (s*85, -5, 186),
                       (s*78, -3, 200)], 15, 11, root=.74, line=.36)


def embroidery(g, stars, border=(), width=1.5):
    # 星纹以原画像素为单位。大星有纵向长尖，小星是短十字。
    def paint(ctx, cur):
        x, d, y = g.R.art(ctx.pos)
        x = abs(x-g.cx)+511.5
        k = np.zeros_like(x)
        for a, b, r in stars:
            dist = (np.sqrt(abs(x-a)) + np.sqrt(abs(y-b)*.8))**2
            k = np.maximum(k, smoothstep(r+1.2, r-.6, dist))
        if border:
            k = np.maximum(k, .83*smoothstep(width+.5, width-.6, pline(border, x, y)))
        k *= smoothstep(0, 20, d)
        return (cur+(rgb(SILVER)-cur)*k[:, None]).astype(F32)
    return paint


def coat(g):
    c, F, R, X, cx = g.c, g.F, g.R, g.X, g.cx
    body = [(217, 35, 32, 45, 2), (232, 53, 42, 49, 2.1), (246, 86, 52, 54, 2.2),
            (260, 93, 61, 58, 2.2), (291, 84, 77, 59, 2.25), (322, 80, 85, 55, 2.3),
            (346, 77, 81, 51, 2.3), (387, 70, 70, 45, 2.3), (407, 71, 70, 49, 2.3),
            (431, 77, 72, 56, 2.3), (470, 92, 76, 65, 2.3), (515, 107, 81, 73, 2.3),
            (598, 130, 88, 86, 2.3), (680, 150, 95, 98, 2.2), (744, 159, 98, 110, 2.25)]
    g.top(body)
    c.neck(r=20, chest=43, up=44, to=305)
    # 把领窝处的皮肤接到前片里，侧看不露内衬。
    neck = next(p for p in c.P.parts if p.name == 'neck')
    x, d, y = R.art(np.asarray(neck.v))
    d += 11*smoothstep(224, 258, y)*smoothstep(310, 278, y)*smoothstep(0, 18, d)
    neck.v = R.P(np.stack([x, d, y], 1))
    neck.skin.layers.append(R.line('F', g.q([(518, 253), (526, 249), (544, 247)]),
                                   '#ac796d', 1.35, alpha=.8, both=True, taper=.12))
    gap = [(217, 24), (263, 34), (322, 36), (398, 34), (433, 36), (515, 46), (621, 60),
           (729, 74), (800, 79)]
    def tilt(d, y):
        return smoothstep(554, 744, y)*np.interp(d, [-110, -48, 0, 45, 85], [-7, -10, -11, 11, 47])
    tails = Tails(g, body, gap, [(217, 0), (590, 0), (744, 0)], tilt, th=3, n=37)
    mask = g.both([(536, 222), (609, 249), (623, 516), (550, 520)])
    mask += g.both([(569, 608), (628, 608), (651, 811), (574, 811)])
    cloth = F.pic(NAVY, DARK, parts=('coat',), views='FB', no=(VIOLET, SILK), tol=.118, mask=mask)
    hem = [(511.5+x+7, y) for y, x in gap[:-1]]+[(596, 780), (608, 777), (625, 766),
          (639, 751), (657, 744), (672, 729)]
    cloth.layers += [R.line('B', [(cx, 226), (cx, 578)], INK, 1, alpha=.8),
                     embroidery(g, [(609, 757, 9.2), (607, 735, 6), (605, 716, 3),
                         (603, 701, 2.5), (600, 686, 2.5), (598, 670, 2), (596, 653, 1.8),
                         (627, 744, 2.7), (620, 747, 1.8)], hem, 1.25)]
    tails.build('coat', cloth, np.linspace(217, 744, 51), '#24223c', inner=23)
    # 领座在头发下，领角和驳头分开折出缺口。
    a = np.radians(np.linspace(44, 316, 39))
    F.add(R.loft('collar', [g.T.wrap(y, a, off) for y, off in [(205, -13), (202, -5),
          (207, 1), (218, 3), (228, 2), (233, -7)]], c.flat(NAVY), closed=False, line=.33), 'chest')
    for i, (pts, stars, line) in enumerate([
            ([(220, 23, 33), (234, 29, 49), (250, 32, 63), (264, 35, 72), (274, 35, 50)],
             [(560, 240, 3), (565, 248, 2), (572, 255, 2)], [(550, 229), (574, 260), (552, 270)]),
            ([(269, 34, 37), (289, 34, 74), (316, 35, 67), (354, 34, 53), (394, 33, 35)],
             [(569, 297, 6), (560, 288, 2), (567, 311, 2.8), (563, 326, 2), (558, 340, 4)],
             [(551, 277), (578, 292), (565, 335), (547, 383)])]):
        rr = []
        for y, lo, hi in pts:
            row = np.array([(cx+u, float(c.at(cx+u, y))+5, y) for u in np.linspace(lo, hi, 10)])
            rr.append(np.vstack([row, row[::-1]-[0, 6, 0]]))
        mat = c.flat('#4b496b', embroidery(g, stars, line, 1.1))
        F.add(R.loft('lapel'+str(i), rr, mat, cap0=True, cap1=True, line=.42, dense=2), 'chest', both=True)
    F._bvh = {}
    flap = [(579, 468), (607, 486), (611, 500), (581, 482)]
    F.patch('welt', g.q(flap), 2.7, ('coat',), c.flat('#4c4b70',
            R.line('F', g.q([(582, 479), (610, 497)]), LILAC, 1.4, both=True)), 'coat', grid=4, rnd=1.2)
    g.button('stud', X(557), 419, ('coat',), r=5.1, t=3, col=SILVER, dark='#685e76', mode='coat')
    # 浅紫上衣与裙腰交叠，皮带下另有一根斜着系的带子。
    shirt = F.pic(SILK, '#9376a3', parts=('shirt',), views='F', no=(SKIN, NAVY), tol=.16)
    shirt.layers.append(R.line('F', g.q([(512, 302), (526, 279), (548, 271)]),
                               '#e6d7ee', 1.55, both=True, smooth=False))
    vshirt(g, [(232, 5), (290, 8), (325, 8), (386, 9), (443, 11)],
           [(0, 292), (8, 273), (20, 270), (32, 265), (43, 251)], 429, shirt, half=45, m=25)
    skirt = [(415, 60, 62, 43, 2.25), (450, 72, 64, 53, 2.26), (499, 88, 69, 62, 2.25),
             (550, 99, 69, 63, 2.25), (617, 111, 71, 68, 2.26)]
    g.top(skirt)
    dress = F.pic(VIOLET, '#524668', parts=('skirt',), views='F', no=(NAVY, DARK), tol=.123,
                  mask=[('F', [(447, 406), (576, 406), (576, 482), (447, 487)])])
    aline(g, skirt, dress, 415, 617, nf=7, amp=3, drop=10, n=60).wmode = 'coat'
    for j, (yc, width) in enumerate([(lambda x, d: 463-.36*(x-cx), 8), (lambda x, d: 426+0*x, 10)]):
        g.T.girdle('belt'+str(j), c.flat('#38314a'), yc, width, t=3.9, n=52, mode='coat')
    g.T.frame('buckle', (cx, 68, 426), (1, 0, 0), (0, 0, -1), 13.5, 10, 1.6, SILVER, 'coat', bar=False)
    F.strip('pin', [(cx-13, 68, 426), (cx-8, 69, 426), (cx-5, 69, 426)], 2.1,
            1.8, c.flat(SILVER), 'coat', n=6, both=False)
    g.top(body)


def arms(g):
    c, F, X, R = g.c, g.F, g.X, g.R
    st = [((589, 245), (582, 292), -5, 21), ((606, 251), (587, 316), -5, 29),
          ((615, 274), (588, 334), -6, 34), ((626, 309), (587, 351), -5, 34),
          ((641, 354), (595, 375), -3, 32), ((649, 383), (601, 401), -1, 32),
          ((655, 396), (608, 419), 3, 31), ((670, 423), (620, 450), 9, 31),
          ((684, 459), (637, 482), 18, 30), ((695, 484), (649, 506), 23, 28)]
    m = F.pic(NAVY, DARK, parts=('sleeve',), views='FB', no=(SKIN,), tol=.132)
    m.layers.append(armseam(g, INK, y1=340))
    F.tube('sleeve', g.S(st), m, 'sleeve', rows=34, n=26, cap0=True, cap1=True)
    def row(t, o):
        return ((678+t*.46+o, 454+t-.46*o), (633+t*.46-o, 477+t+.46*o), 17+t*.21, 29+o)
    stars = [(650, 490, 4), (661, 485, 5), (670, 477, 2.8), (680, 474, 6)]
    F.tube('cuff', g.S([row(t, o) for t, o in [(0, -4), (0, 4), (4, 5), (32, 5), (37, 4), (38, -6)]]),
           c.flat('#4b456a', R.band('u', .22, .27, LILAC), embroidery(g, stars)),
           'arm', n=32, cap1=True, dense=1.6)
    g.T.hand((X(675), 25, 500), (X(717), 36, 578), s=.87, curl=.13, splay=1.65, thin=.88, sk=SKIN, dark=TAN)
    for p in c.P.parts:
        if not p.name.startswith(('hand', 'finger', 'thumb')):
            continue
        x, d, y = R.art(np.array(p.v))
        side = np.sign(x-g.cx)
        u = abs(x-g.cx)-163.5-.53*(y-500)
        v = d-25-.135*(y-500)
        a = .51*smoothstep(500, 543, y)
        cs, sn = np.cos(a), np.sin(a)
        x += side*((cs-1)*u-sn*v)
        d += sn*u+(cs-1)*v
        p.v = R.P(np.stack([x, d, y], 1))
        nx, nd, nz = np.asarray(p.n).T
        p.n = np.stack([cs*nx+side*sn*nd, cs*nd-side*sn*nx, nz], 1).astype(F32)


def lower(g):
    c, F, X, R = g.c, g.F, g.X, g.R
    pl = [(439, 53, 48, 36, 2.3), (451, 59, 51, 42, 2.35), (481, 68, 54, 48, 2.3),
          (510, 77, 55, 51, 2.3), (536, 80, 55, 55, 2.28)]
    leg = [(552, 553, 39, 0, 51), (596, 552, 36, 1, 47), (650, 550, 33, 2, 42),
           (700, 546, 29, 1, 36), (714, 546, 28, -2, 36), (731, 547, 26, -6, 34),
           (767, 548, 26, -10, 36), (805, 545, 23, -12, 31), (836, 544, 20, -13, 27),
           (862, 544, 18, -13, 26)]
    F.pants(F.pic('#393044', '#261f30', parts=('pelvis', 'leg'), tol=.14, no=(VIOLET, NAVY, DARK)),
            pl, [(y, X(x), w, d, r, r) for y, x, w, d, r in leg], 540)
    m = F.pic('#363248', '#232033', parts=('boot',), side=F.boot_side(), sdir=F.boot_dir, tol=.115)
    m.layers += [R.line('F', g.q([(540, 950), (546, 954), (557, 955), (566, 952)]),
                        '#797187', 1.4, alpha=.67, both=True),
                 R.line('F', g.q([(544, 942), (555, 941), (565, 944)]), INK, 1.35, both=True)]
    F.boot(m, c.flat('#221f2e'), (X(544), -9, -9), 7,
           [(838, -40), (863, -37), (886, -34), (903, -36), (910, -33), (943, -39), (970, -37)],
           [(22, 838), (19, 868), (17, 890), (20, 901), (17, 912), (26, 922), (41, 934),
            (61, 944), (76, 948), (81, 954), (83, 969)],
           [(-41, 0, 0), (-39, 10, 0), (-26, 18, 0), (-9, 19, 0), (14, 18, 1),
            (41, 22, 1), (60, 24, 1), (76, 18, 1), (84, 0, 0)],
           [(-41, 959, 977), (-16, 961, 979), (-6, 962, 979), (-4, 963, 965),
            (24, 963, 970), (45, 969, 980), (63, 969, 981), (84, 964, 975)], (20.5, 2.25),
           [969, 966, 963, 960, 957, 954, 950, 946, 943, 938, 934, 928, 921, 913,
            906, 901, 895, 885, 870, 859, 849, 838], n=32, dip=5)
    a = np.linspace(0, 2*np.pi, 32, endpoint=False)
    def rim(y, r):
        return np.stack([X(544)+(23+r)*np.sin(a), -9+(32+r)*np.cos(a), y+5*np.cos(a)], 1)
    F.add(R.loft('boot_rim', [rim(y, o) for y, o in [(848, -6), (838, -2), (837, 1),
          (841, 1), (861, -1), (865, -4)]], c.flat('#39364d', R.band('u', .26, .34, '#28263a')), line=.37), 'pants', both=True)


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
        t = .42*smoothstep(knee+.085, knee-.018, z)*smoothstep(.031, .084, back)
        side = smoothstep(-.011, .011, x)
        w *= 1-t[:, None]
        w[:, calves[0]] += t*side
        w[:, calves[1]] += t*(1-side)
        return w

    body.weights = weights


def build():
    c = Cast('master2', tex=int(os.environ.get('ECHO_TEX', 2048)), side=517, cx=511.5)
    c.skin(SKIN, TAN)
    c.body(chin=212, eye=149, hw=47, hd=4, sh=(595, -5, 271), el=(624, -1, 392),
           wr=(675, 25, 500), tip=(717, 36, 578), hip=(552, 540), knee=(546, -2, 714),
           ankle=(544, -9, 907), waist=422, crotch=540, nb=228, rarm=23, rleg=37, gait=.68)
    g = G(c)
    head(g)
    lower(g)
    coat(g)
    arms(g)
    limp(c.P.body)
    hem_weights(c.P.body)
    coat_outline(c)
    clean(c, 'coat', 'lapel', 'collar', 'shirt', 'skirt', 'leg', 'pelvis', 'sleeve', 'hair', 'neck', 'boot')
    return g.done()
