# 徒步者。以正面为准，帽檐下露出两撮短发，络腮胡沿下颌接到鬓角。
import os
import numpy as np
from kit import facehd
from kit.base import rgb, smoothstep
from kit.cast import Cast
from kit.locks import Hair
from people.scientist import G, clean, armseam, revers, vshirt
from people.farmer import plaid, strawhat
from people.fit_champ import limp

SK, TAN = '#f4c19f', '#cc886b'
CLOTH, CHECK, CROSS = '#e7c8a5', '#ac7f5e', '#77503c'
VEST, SEAM, PANT = '#c5ac88', '#614733', '#604d41'


def head(g):
    c, R = g.c, g.R
    # 原图的胡须截断肤色区域。先用整条下颌线取轮廓，再恢复高清眉眼、笑纹和胡须。
    load = facehd._load
    src = load(os.path.join(facehd.DIR, 'hiker.png'))
    def profile(path):
        if os.path.basename(path) != 'hiker.png':
            return load(path)
        a = np.ones_like(src)
        y, x = np.ogrid[:2048, :2048]
        w = np.interp(y, [480, 620, 810, 970, 1100, 1260, 1400, 1450, 1510, 1580, 1630, 1668],
                      [0, 290, 378, 399, 389, 369, 360, 347, 286, 204, 123, 8])
        a[(np.abs(x-1031) < w) & (y < 1669), :3] = rgb(SK)
        return a

    facehd._load = profile
    try:
        c.face_hd(eyes=((846, 1005), (1219, 1003)), chin=1668, dx=22.6, s_eye=855, s_chin=1431)
    finally:
        facehd._load = load
    fh = c.fh
    fh.A = facehd.down(src[:, :, :3], 2)
    c._face = facehd.paint(c, fh)
    c.ear_pts = [(u*900/440, v*900/440) for u, v in [
        (218, 169), (210, 171), (204, 179), (202, 190), (205, 203), (215, 216),
        (226, 225), (232, 225), (235, 214), (234, 198), (231, 180), (226, 172)]]
    c.egg(crown=64, hw=54, f=61, b=57, mid=125)
    h = Hair(c, [(86, 51, 60, 57), (110, 58, 68, 64), (126, 60, 66, 65),
                 (142, 56, 65, 64), (164, 50, 60, 57), (181, 44, 52, 49),
                 (195, 35, 45, 38), (201, 31, 42, 36)], light='#61483e', dark='#47332b', ink='#271d1c')
    def point(v, u, y):
        a, b = h.xy(v, u, y)
        return c.cx+a, b
    cut = {'F': [(0, 545), (250, 456), (317, 352), (504, 319), (706, 363), (771, 530), (1000, 550)],
           'S': [(0, 477), (310, 388), (580, 333), (1000, 290)],
           'B': [(0, 500), (300, 480), (500, 531), (700, 480), (1000, 500)]}
    c.hair_hd((464, 133), fit=False, nape=195,
              sub={v: [[point(v, *p) for p in pts + [(1100, -100), (-100, -100)]]] for v, pts in cut.items()},
              seeds={v: point(v, u, y) for v, u, y in [('F', 288, 431), ('S', 395, 435), ('B', 503, 570)]})

    def whiskers(ctx, cur):
        x, d, y = R.art(ctx.pos)
        edge = np.interp(d, [-20, -2, 7, 15, 20, 30, 39, 50, 61], [183, 160, 141, 137, 167, 177, 186, 201, 211])
        k = smoothstep(-1, 1, y-edge+1.5*np.sin(d*1.3)) * smoothstep(50, 26, d)
        k = np.maximum(k, smoothstep(218, 223, y))
        k = np.maximum(k, smoothstep(44, 47, np.abs(x-g.cx))*smoothstep(151, 182, y))
        # 胡茬的明暗过渡沿下颌，不在腮边重复一条原画轮廓。
        hair = rgb('#705342')*(1+.05*np.sin(3*d+.56*y))[:, None]
        k = np.maximum(k, smoothstep(13, 4, np.abs(y-edge-10))*smoothstep(53, 33, d))
        return cur + (hair-cur)*k[:, None]

    c.head(extra=[whiskers, R.area('F', g.q([(455, 94), (567, 94), (564, 134), (516, 119), (459, 135)]),
                                  TAN, alpha=.38, soft=2)])
    c.ears(cy=164, k=.92, fwd=7)
    h.tuck(151, 192, amt=10)
    # 后脑的深发层盖住脸片接缝，沿颈部收束。
    a = np.linspace(0, 2*np.pi, 36, endpoint=False)
    rr = [np.stack([g.cx+w*np.sin(a), -9+w*np.cos(a), y+0*a], 1)
          for y, w in [(116, 48), (148, 51), (171, 46), (185, 40), (193, 34), (198, 26)]]
    g.F.add(R.loft('hair_low', rr, c.flat('#4a352e'), cap1=True, line=.24), 'head')
    for p in c.P.parts:
        if p.name == 'face':
            x, d, y = R.art(np.asarray(p.v))
            d += 3.6*np.exp(-((x-g.cx)/6)**2-((y-170)/8)**2)*smoothstep(42, 65, d)
            d += (np.maximum(d, 7+1.22*(y-198))-d)*smoothstep(186, 213, y)
            p.v = R.P(np.stack([x, d, y], 1))
    edge = [(53, 111), (62, 120), (71, 150, -1), (78, 139), (91, 142), (103, 155),
            (112, 177), (120, 181), (130, 194, 1), (138, 187), (149, 198, 1),
            (158, 191), (169, 197, 1), (180, 194)]
    fringe = [(-47, 108), (-39, 112, 1), (-28, 99), (-25, 117, 1), (-6, 100),
              (-3, 113, 1), (17, 99), (43, 110)]
    h.mass([('t' if o else 'v', 'A', a, y, *o)
            for a, y, *o in fringe + edge + [(-a, y, *o) for a, y, *o in edge[-2::-1]]],
           crown=(0, 0), rows=12, low=4)
    # 两瓣上唇髭顺着面颊贴合，嘴角留出笑纹。
    g.F.patch('moustache', g.q([(511, 179), (525, 178), (536, 181), (541, 191),
                               (534, 185), (524, 185), (511, 183)]), 1.6, ('face',),
              c.flat('#62483a', R.line('F', g.q([(513, 180), (527, 180), (535, 183)]),
                                       '#95735a', 1.1, both=True)), 'head', grid=3, rnd=1.4, line=.21)
    strawhat(c, g.F)
    def weave(ctx, cur):
        x, d, y = R.art(ctx.pos)
        a = np.arctan2(x-g.cx, d)
        r = np.hypot(x-g.cx, d*.95)
        short = smoothstep(.36, .15, np.abs((r/9+.25*np.sin(4*a)) % 1-.5))
        thread = smoothstep(.26, .06, np.abs((a*17.5+r*.035) % 1-.5))
        m = short*thread*(.28+.11*np.sin(37*a))*smoothstep(67, 85, r)
        return cur+(rgb('#71482f')-cur)*m[:, None]
    for p in c.P.parts:
        if p.name.startswith('hat'):
            x, d, y = R.art(np.asarray(p.v))
            if p.name == 'hat_brim':
                p.skin.layers.append(weave)
                a = np.arctan2(x-g.cx, d)
                y += smoothstep(65, 114, np.hypot(x-g.cx, d))*(2-1.5*np.cos(a)+.28*np.sin(a*34))
            elif p.name == 'hat_band':
                y -= 4*smoothstep(108, 91, y)
            elif p.name == 'hat':
                k = smoothstep(90, 47, y)
                x += k*.15*(x-g.cx)
                y += k*(2-3*np.sin((x-g.cx)*.083)**2)
            p.v = R.P(np.stack([x, d, y], 1))


def waistcoat(g):
    c, F, R, X = g.c, g.F, g.R, g.X
    rows = [(222, 36, 33, 43, 2), (233, 58, 39, 53, 2), (245, 83, 45, 62, 2.1),
            (257, 103, 51, 69, 2.2), (277, 107, 58, 71, 2.25), (305, 101, 67, 73, 2.3),
            (343, 96, 73, 73, 2.35), (390, 95, 78, 73, 2.35), (420, 97, 80, 72, 2.35),
            (455, 102, 81, 72, 2.4), (478, 105, 81, 73, 2.4), (508, 106, 82, 75, 2.4)]
    op = [(222, 33), (247, 45), (277, 41), (308, 34), (343, 23), (366, 24),
          (418, 30), (476, 36), (500, 39), (508, 45)]
    def tilt(d, y):
        return 12*smoothstep(451, 508, y)*d/82-8*smoothstep(250, 222, y)*smoothstep(0, -45, d)
    def piping(ctx, cur):
        x, d, y = R.art(ctx.pos)
        v = np.abs(x-g.cx) - np.interp(y, *np.array(op).T)
        edge = np.minimum(np.where(d > 0, v, 99), 508+tilt(d, y)-y)
        line = np.minimum(np.abs(edge-6), np.abs(y-294-.0009*(x-g.cx)**2))
        return cur + (rgb(SEAM)-cur)*(.74*smoothstep(1.4, .4, line))[:, None]
    F.coat('vest', rows, c.flat(VEST, piping), 222, 508, rows=36, n=64,
           open=op, lining='#806448', tilt=tilt, mode='coat')
    c.neck(r=26, to=303, chest=49, up=46)
    neck = next(p for p in c.P.parts if p.name == 'neck')
    neck.skin.layers.extend([
        R.line('F', g.q([(518, 263), (530, 257), (538, 255)]), '#985d47', 1.3, both=True),
        R.line('F', g.q([(508, 236), (514, 239), (513, 244)]), '#9b5e43', 1.5)])
    def check(**kw):
        return plaid(c, CLOTH, CHECK, CROSS, **kw)
    vshirt(g, [(222, 5), (290, 7), (416, 10), (483, 13)], [(0, 285), (19, 259), (32, 221), (53, 217)],
           485, c.flat(CLOTH, check(), R.line('F', g.q([(518, 281), (518, 349), (518, 471)]),
                                   SEAM, 1.5, both=True)), half=56)
    F.patch('placket', g.q([(505, 286), (518, 278), (518, 477), (505, 477)]), 1.8, ('shirt',),
            c.flat(CLOTH, check(step=20, u0=8)), 'coat', both=False, grid=7, rnd=1)
    F._bvh = {}
    for y in (298, 337, 377, 417, 457):
        g.button('button'+str(y), X(512), y, ('placket',), 3.7, 2, '#a78662', SEAM, 'coat')
    p, _ = revers(g, [[(531, 42, 260), (532, 44, 255), (534, 47, 250), (547, 48, 260), (565, 47, 271)],
               [(538, 32, 247), (539, 34, 237), (541, 36, 231), (555, 36, 244), (562, 35, 254)],
               [(542, 8, 235), (544, 10, 219), (549, 10, 212), (554, 7, 226), (558, 5, 239)],
               [(540, -22, 230), (541, -25, 213), (543, -28, 203), (548, -35, 211), (553, -40, 224)],
               [(527, -37, 226), (527, -41, 207), (528, -44, 199), (533, -48, 209), (536, -53, 219)],
               [(511.5, -42, 225), (511.5, -45, 206), (511.5, -48, 197), (511.5, -52, 206), (511.5, -56, 217)]],
            CLOTH, CHECK, ink=SEAM, lift=3.3, n=51)
    p.skin.layers.insert(0, check(step=16, w=6))
    for i, (l, r, y, b) in enumerate([(553, 595, 322, 381), (565, 609, 426, 499)]):
        name = 'cargo'+str(i)
        bag = [(l, y), (r-2, y-2), (r, b-8), (r-4, b-4), (l+6, b+1), (l+3, b-4)]
        lid = [(l-1, y), (r-2, y-2), (r-1, y+16), (r-17, y+23), (l+4, y+19)]
        folds = [l+22, l+26] if not i else [l+30]
        lines = [R.line('F', g.q([(x, y+12), (x+3, y+38), (x+2, b-4)]), '#957456', 1.8, both=True) for x in folds]
        def patch(n, pts, t, on, col, *extra):
            F._bvh = {}
            F.patch(n, g.q(pts), t, on, c.flat(col, R.line('F', g.q(pts+[pts[0]]), SEAM, 2.35,
                    both=True, smooth=False, taper=.01), *extra), 'coat', rnd=2, grid=6, puff=1.6, line=.4)
        patch(name, bag, 9, ('vest',), VEST, *lines)
        patch(name+'_lid', lid, 3, (name,), '#ceb693')
        F._bvh = {}
        g.button(name+'_snap', X(l+24), y+13, (name+'_lid',), 3.1, 1.7, '#a18360', SEAM, 'coat', both=True)
    for name, pts, w, col, off in [('zip', [(x, 407-(x-557)*.085) for x in range(558, 604, 6)], 5, '#7c6248', 1),
                                   ('pull', [(560, 407), (560, 411), (562, 416)], 4, '#ba9c76', 3.5)]:
        F.strip(name, [g.seat(name, X(x), y, 'vest', off)[0] for x, y in pts], w, 2.4, c.flat(col),
                'coat', n=10, line=.31)


def pack(g):
    c, T, F, R = g.c, g.T, g.F, g.R
    T.backpack(k=(.94, 1.05, 1.01), y0=-32, BAG='#a87953', DBAG='#744a35',
               LEA='#674533', metal='#b99778', loop=False)
    # 卷垫的两端稍鼓，端面绘螺旋，外圈两条束带。
    a = np.linspace(0, 2*np.pi, 44, endpoint=False)
    def ring(x, r):
        return np.stack([g.cx+x+0*a, -98+r*np.cos(a), 235+r*np.sin(a)+5*(x/100)**2], 1)
    def spiral(ctx, cur):
        x, d, y = R.art(ctx.pos)
        r = np.hypot(d+98, y-240)
        u = (r/10.6-np.arctan2(y-240, d+98)/(2*np.pi)) % 1
        k = smoothstep(92, 100, np.abs(x-g.cx))*smoothstep(.16, .05, np.abs(u-.5))
        return cur+(rgb('#503727')-cur)*k[:, None]
    shape = [(0, 34), (37, 33), (52, 31), (68, 35), (86, 37), (96, 35), (100, 32), (102, 24), (102, 9)]
    F.add(R.loft('mat', [ring(x, r) for x, r in [(-x, r) for x, r in shape[:0:-1]]+shape],
                 c.flat('#ba9371', spiral), cap0=True, cap1=True, line=.48, dense=1.45), 'chest')
    F.add(R.loft('binding', [ring(x, r) for x, r in [(45, 30), (45, 34), (47, 35), (58, 35), (60, 34), (60, 30)]],
                 c.flat('#654431'), line=.38), 'chest', both=True)
    T.pads([(g.cx+x, d, y) for x, d, y in [(58, -88, 258), (57, -67, 241), (58, -42, 232),
            (59, -17, 226), (61, 5, 227), (64, 24, 234)]],
           g.q([(580, 252), (587, 272), (595, 296), (599, 321), (601, 344), (603, 364)]),
           [25, 26, 26, 26, 26, 26, 25, 25, 24, 22, 19, 14],
           [(356, 64, 5), (376, 70, 4), (396, 85, 3), (411, 104, 3), (419, 126, 3), (427, 141, 8)],
           12, jacket='vest', col='#ce7845', tcol='#4c372e', lea='#594035', clip=(g.X(595), 292, g.X(601), 363), off=4)
    # 双肩垫外缝较亮，中央压一条深色织带。
    F._bvh = {}
    pts = [g.seat('webbing', g.X(x), y, 'shoulder', 1.1)
           for x, y in [(582, 257), (587, 272), (594, 292), (599, 320), (601, 344), (603, 356)]]
    pts = [(p, n) for p, n in pts if np.isfinite(p).all()]
    T.strap('webbing', [tuple(p) for p, n in pts], 14, 2.5, '#614235', 'chest',
            out=[tuple(n) for p, n in pts], n=23, both=True)
    F._bvh = {}
    F.patch('strap_loop', g.q([(581, 287), (604, 285), (608, 297), (585, 299)]), 3.5,
            ('webbing', 'shoulder'), c.flat('#533d34'), 'chest', rnd=1.5, grid=3, line=.41)
    c.box('label', g.cx, 299, -162, 18, 7, 2.1, c.flat('#734931'), mode='chest', back=True, rnd=1.5, line=.31)


def sleeves(g):
    c, F, R, X = g.c, g.F, g.R, g.X
    st = [((591, 249), (589, 299), -16, 23), ((613, 256), (597, 316), -16, 35),
          ((626, 268), (598, 337), -16, 42), ((637, 293), (600, 355), -16, 45),
          ((646, 322), (603, 372), -16, 44), ((654, 351), (607, 389), -15, 42),
          ((666, 373), (613, 406), -14, 43), ((666, 388), (617, 421), -11, 40),
          ((674, 404), (626, 433), -7, 36)]
    m = c.flat(CLOTH, plaid(c, CLOTH, CHECK, CROSS, arm=True, step=19, w=7, y0=0))
    m.layers.append(armseam(g, SEAM, y1=370))
    F.tube('sleeve', g.S(st), m, 'sleeve', rows=32, cap0=True)
    fold = [((672, 394), (623, 418), -10, 36), ((677, 398), (618, 422), -9, 41),
            ((679, 409), (620, 432), -6, 43), ((685, 425), (628, 450), 0, 42),
            ((682, 433), (635, 454), 2, 35), ((678, 431), (637, 450), 1, 22)]
    F.tube('roll', g.S(fold), m, 'arm', rows=16, cap1=True)
    arm = [((675, 421), (634, 438), 0, 24), ((681, 449), (641, 462), 9, 25),
           ((697, 476), (662, 491), 19, 22), ((705, 501), (678, 511), 29, 18),
           ((707, 510), (681, 517), 33, 16), ((707, 517), (686, 522), 34, 12)]
    F.tube('arm', g.S(arm), F.pic(SK, TAN, parts=('arm',), views='F', no=(CLOTH, VEST)), 'arm', rows=14)
    g.T.hand((X(691), 31, 511), (X(725), 40, 583), s=.94, sk=SK, dark=TAN, splay=1.7, curl=.26, thin=1.06)
    for p in c.P.parts:
        if p.name.startswith(('hand', 'finger', 'thumb')):
            x, d, y = R.art(np.asarray(p.v))
            s = np.sign(x-g.cx)
            u, v = np.abs(x-g.cx)-179.5-(y-511)*.46, d-31-(y-511)*.12
            a = .41*smoothstep(514, 553, y)
            x += s*((np.cos(a)-1)*u-np.sin(a)*v)
            d += np.sin(a)*u+(np.cos(a)-1)*v
            p.v = R.P(np.stack([x, d, y], 1))
            nx, nd, nz = np.asarray(p.n).T
            p.n = np.stack([nx*np.cos(a)+s*nd*np.sin(a), nd*np.cos(a)-s*nx*np.sin(a), nz], 1)
        if p.name.split('_')[0] in ('arm', 'hand'):
            y = R.art(np.asarray(p.v))[2]
            if p.name.startswith('hand'):
                x, d, y = R.art(np.asarray(p.v))
                p.v = R.P(np.stack([x, d, y-4*smoothstep(541, 515, y)], 1))
            p.line = p.line * (smoothstep(509, 499, y) if p.name.startswith('arm') else smoothstep(520, 531, y))


def trousers(g):
    c, F, X = g.c, g.F, g.X
    pelvis = [(468, 88, 65, 65, 2.3), (496, 91, 67, 69, 2.3), (537, 96, 68, 70, 2.35),
              (560, 98, 67, 67, 2.3), (576, 98, 59, 63, 2.3)]
    leg = [(591, 563, 47, 1, 57), (624, 568, 44, 0, 54), (662, 572, 39, -1, 51),
           (692, 575, 37, -2, 48), (714, 576, 39, -4, 49), (729, 579, 36, -6, 47),
           (747, 580, 36, -10, 45), (786, 582, 40, -14, 48), (803, 583, 39, -17, 47),
           (824, 585, 33, -19, 42), (843, 586, 38, -21, 45), (857, 586, 31, -21, 37), (870, 586, 23, -21, 29)]
    m = F.pic(PANT, '#44332b', parts=('pelvis', 'leg'), no=(VEST, SK), views='FB', tol=.15,
              mask=[('B', g.q([(402, 468), (621, 468), (621, 569), (402, 569)])),
                    ('F', g.q([(415, 466), (608, 466), (608, 502), (415, 502)]))])
    F.pants(m, pelvis, [(y, X(x), w, d, r, r) for y, x, w, d, r in leg], 578)
    F.patch('seat_pocket', g.q([(539, 516), (594, 511), (595, 550), (569, 565), (542, 554)]),
            2.3, ('pelvis',), c.flat(PANT), 'pants', ang=180, line=.39)
    # 两侧贴袋绕到腿外，袋盖中央各压一枚暗扣。
    for name, uv, on, thick in [
            ('leg_bag', [(-33, 597), (31, 597), (30, 670), (24, 677), (-23, 678), (-31, 671)], 'leg', 4.2),
            ('leg_flap', [(-32, 597), (31, 597), (30, 618), (0, 624), (-32, 618)], 'leg_bag', 2.2)]:
        F._bvh = {}
        pts = [(g.cx+u, y) for u, y in uv]
        mat = c.flat('#654f42', g.R.line('S', pts+pts[:1], '#3e302a', 2.2, smooth=False))
        F.patch(name, pts, thick, (on,), mat, 'pants', ang=90, rnd=3.2, line=.39)
    F._bvh = {}
    g.button('leg_snap', g.cx, 614, ('leg_flap',), 3.1, 1.6, '#8f7155', SEAM,
             'pants', ang=90, both=True)
    # 裤腰不取原图里的格子下摆，背面露出真实的衬衫下沿。
    g.top(pelvis)
    g.T.girdle('shirt_tail', c.flat(CLOTH, plaid(c, CLOTH, CHECK, CROSS)),
               lambda x, d: 487-27*d/70, 11, t=3, mode='coat')
    g.T.girdle('belt', c.flat('#47312a'), lambda x, d: 484, 11, mode='coat')
    g.T.frame('buckle', (g.cx, 72, 485), (1, 0, 0), (0, 0, -1), 16, 11, 2, '#c6b199', 'coat')
    g.T.workboot((X(586), -21), turn=27, shift=11, col='#855b42', dark='#604032',
                 sole='#382923', cuff='#614133', lace='#533323', ey=(882, 930), w=27, dy=4, bow=883)
    # 鞋尖略长，厚底和鞋面一起放宽。
    for p in c.P.parts:
        if p.name.startswith('boot'):
            x, d, y = g.R.art(np.asarray(p.v))
            k = smoothstep(18, 82, d)*smoothstep(920, 951, y)
            d += k*11
            x += np.sign(x-g.cx)*k*5
            p.v = g.R.P(np.stack([x, d, y], 1))


def build():
    c = Cast('hiker', tex=int(os.environ.get('ECHO_TEX', 2048)), side=536, cx=515.5)
    c.skin(SK, TAN)
    c.body(chin=227, eye=147, hw=46, hd=4, sh=(612, -13, 278), el=(649, -8, 392),
           wr=(695, 31, 509), tip=(729, 40, 583), hip=(566, 566), knee=(580, -4, 718),
           ankle=(590, -21, 910), waist=480, crotch=578, nb=241, rarm=29, rleg=45)
    g = G(c)
    head(g)
    waistcoat(g)
    pack(g)
    sleeves(g)
    trousers(g)
    limp(c.P.body)
    clean(c, 'leg_bag', 'vest', 'collar', 'shirt', 'cargo', 'sleeve', 'roll', 'arm', 'leg', 'pelvis', 'boot', 'neck', 'hat', 'bag')
    return g.done()
