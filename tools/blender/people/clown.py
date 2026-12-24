# 小丑。正面歪戴平顶软帽，红鼻子独立于侧面量出的鼻梁。
import os
import numpy as np
from kit import facehd
from kit.base import rgb, smoothstep, catmull, unit
from kit.cast import Cast
from kit.locks import Hair
from people.scientist import G, clean, armseam, revers, vshirt
from people.fit_champ import limp

SK, TAN = '#ffdbc4', '#e79e87'
RED, DARK, INK = '#ce534a', '#9d332f', '#662526'
YELLOW, GOLD = '#ffd570', '#efb345'
BLUE, NAVY = '#4977a6', '#2b4e79'
HAIR, SHADE = '#ed8043', '#b74b2b'


def head(g):
    c, R = g.c, g.R
    load = facehd._load
    def portrait(path):
        a = load(path)
        if os.path.basename(path) != 'clown.png':
            return a
        # 原图裁到下唇下方，按正面全身图补下巴。红鼻子下的肤色从脸颊内侧取。
        b = np.ones((2280, 2048, 4), a.dtype)
        b[:2022] = a[:2022]
        y, x = np.ogrid[:2280, :2048]
        w = np.interp(y, [2022, 2073, 2120, 2169, 2200, 2220], [357, 300, 238, 148, 82, 6])
        b[(y >= 2022) & (y < 2221) & (np.abs(x-1020) < w), :3] = rgb(SK)
        b[(x-1021)**2+(y-1716)**2 < 140**2, :3] = rgb(SK)
        return b

    facehd._load = portrait
    try:
        c.face_hd(eyes=((770, 1536), (1270, 1534)), chin=2220, dx=23, s_eye=1326, s_chin=1880)
    finally:
        facehd._load = load
    c.ear_pts = [(u*900/440, v*900/440) for u, v in [
        (210, 269), (202, 272), (196, 280), (194, 292), (199, 307), (209, 320),
        (221, 330), (231, 333), (236, 329), (234, 309), (229, 284), (220, 273)]]
    c.egg(crown=85, hw=57, f=64, b=64, mid=148)
    c.red = True
    h = Hair(c, [(79, 23, 38, 35), (86, 46, 53, 57), (99, 64, 71, 74),
                 (118, 79, 81, 86), (137, 84, 82, 91), (151, 83, 80, 93),
                 (169, 81, 75, 90), (185, 75, 69, 81), (201, 59, 60, 65),
                 (215, 44, 53, 49), (226, 30, 43, 32)], light=HAIR, dark=SHADE, ink='#692729')
    c.hair_hd((461, 122), fit=False, nape=225, lim=48,
              seeds={'F': (461, 122), 'S': (459, 123), 'B': (518, 136)})
    c.head()
    c.ears(cy=188, k=.91, fwd=15)
    h.tuck(175, 207, amt=10)
    # 耳后到颈窝塞入深色底发，外层卷发仍能投下阴影。
    a = np.linspace(0, 2*np.pi, 44, endpoint=False)
    rr = [np.stack([g.cx+w*np.sin(a), -26+l*np.cos(a), y+0*a], 1)
          for y, w, l in [(117, 54, 48), (156, 68, 54), (179, 65, 38),
                          (195, 55, 34), (210, 44, 32), (218, 28, 21), (221, 21, 15)]]
    g.F.add(R.loft('hair_low', rr, c.flat(SHADE), cap1=True, line=.32), 'head')
    # 额发、鬓边和后颈分层，发尾往外折。
    bangs = [(-47, 143), (-39, 139), (-27, 126), (-21, 129, 1), (-14, 121),
             (3, 124, 1), (14, 112), (22, 135, 1), (29, 124), (41, 142, 1), (46, 140)]
    edge = [(53, 157, 0), (60, 158), (73, 171, 1), (80, 162), (91, 174, 2),
            (98, 167), (106, 187, 2), (115, 182), (126, 205, 2), (134, 197),
            (145, 217, 2), (153, 210), (161, 223, 1), (169, 214), (180, 225, 2)]
    e = bangs + edge + [(-a, y, *o) for a, y, *o in edge[-2::-1]]
    h.mass([('t' if o else 'v', 'A', a, y, *o) for a, y, *o in e],
           rows=16, low=5, t=8, bulge=5, wall=(148, c.flat(SHADE)))
    # 顺卷曲的中心线放样椭圆截面，根部藏入外层，发梢反翘。
    def curl(i, pts, w, t):
        points = catmull(np.array(pts, float), 17)
        tangent = unit(np.gradient(points, axis=0))
        axis = unit(np.cross(tangent, [0., 1., 0.]))
        depth = np.cross(axis, tangent)
        a = np.linspace(0, 2*np.pi, 12, endpoint=False)
        rr = []
        for j, (p, u, v) in enumerate(zip(points, axis, depth)):
            k = np.interp(j, [0, 4, 8, 11, 13, 15, 16], [.67, 1, .88, .57, .32, .13, .024])
            rr.append(p+[g.cx, 0, 0]+k*(np.outer(np.sin(a), u)*w+np.outer(np.cos(a), v)*t)*.5)
        def tint(ctx, cur):
            x, d, y = R.art(ctx.pos)
            low = smoothstep(138, 193, y)
            base = cur+(rgb(SHADE)-cur)*low[:, None]
            u, v = ctx.uv.T
            # 顺着弧度排短亮纹，避免高光截断在卷发尖端。
            glint = np.exp(-((u-.35-.07*np.sin(15*v))/.09)**2)*smoothstep(.6, .95, -ctx.nrm[:, 1])
            return base+(rgb('#ffbd82')-base)*(.23*smoothstep(.55, .98, ctx.nrm[:, 2])+.52*glint)[:, None]
        g.F.add(R.loft('hair_curl%d' % i, rr, c.flat(HAIR, tint, shade=.20), cap0=True,
                     cap1=True, line=.32, dense=1.4), 'head')
    curls = [
        ([(5, 49, 100), (-5, 75, 107), (-8, 83, 125), (0, 86, 139), (12, 83, 136)], 26, 22),
        ([(-21, 42, 95), (-33, 65, 115), (-46, 65, 137), (-36, 62, 149)], 25, 23),
        ([(19, 43, 102), (33, 66, 114), (41, 72, 136), (52, 68, 144), (61, 54, 134)], 23, 24),
        ([(-24, 1, 112), (-40, 27, 93), (-55, 29, 86), (-48, 31, 69)], 18, 20)]
    for s in (-1, 1):
        for points, w, t in [
                ([(51, 32, 121), (61, 48, 145), (58, 47, 165), (44, 45, 175)], 23, 25),
                ([(49, 6, 118), (69, 20, 126), (83, 16, 126), (92, 12, 114)], 26, 32),
                ([(56, 3, 142), (74, -8, 166), (83, -12, 177), (93, -13, 168)], 28, 32),
                ([(52, -26, 160), (68, -25, 180), (75, -23, 192), (71, -25, 204)], 24, 29),
                ([(44, -23, 178), (53, -20, 197), (51, -24, 215), (35, -23, 224)], 22, 27)]:
            curls.append(([(s*x, d, y+(7 if s > 0 and x > 80 else 0)) for x, d, y in points], w, t))
    for i, (p, w, t) in enumerate(curls):
        curl(i, p, w, t)
    def ruby(ctx, cur):
        x, d, y = R.art(ctx.pos)
        highlight = smoothstep(3, 1.6, np.hypot(x-g.cx+4, y-186)) * smoothstep(81, 89, d)
        base = cur+(rgb('#992029')-cur)*smoothstep(190, 202, y)[:, None]
        return base+(rgb('#ffe3c7')-base)*highlight[:, None]
    nose = [np.stack([g.cx+11.6*np.sin(a)*np.cos(q), c._dtip+3+12*np.cos(a)*np.cos(q),
                      191+11.6*np.sin(q)+0*a], 1) for q in np.linspace(-1.48, 1.48, 15)]
    g.F.add(R.loft('nose', nose, c.flat('#df3933', ruby, shade=.13), cap0=True, cap1=True,
                 dense=3, line=.41), 'head')
    cap(g)


def cap(g):
    c, R, F = g.c, g.R, g.F
    a = np.linspace(0, 2*np.pi, 56, endpoint=False)
    def ring(w, y):
        u = w*np.sin(a)
        return np.stack([g.cx+24+.934*u-.358*y, 2+w*1.12*np.cos(a), 90+.358*u+.934*y+4*np.cos(a)], 1)
    for name, profile, col in [
            ('hat', [(43, 3), (42, -8), (39, -31), (37, -37), (33, -39), (28, -39), (24, -37)], '#f4c35f'),
            ('band', [(42, -1), (44, -2), (43, -12), (40, -12)], '#da4037'),
            ('brim', [(37, 1), (48, -1), (60, 1), (67, 4), (68, 7), (66, 9), (57, 6), (36, 6)], '#f6c360')]:
        F.add(R.loft(name, [ring(w, y) for w, y in profile], c.flat(col), cap1=True, cap0=name=='hat',
                     line=.41, dense=1.4), 'head')


def jacket(g):
    c, F, X, R = g.c, g.F, g.X, g.R
    rows = [(242, 35, 29, 43, 2), (252, 50, 33, 51, 2), (267, 81, 43, 59, 2.1),
            (279, 98, 50, 64, 2.2), (299, 96, 57, 67, 2.25), (329, 89, 65, 69, 2.3),
            (365, 86, 71, 71, 2.35), (416, 85, 76, 70, 2.35), (444, 87, 78, 71, 2.35),
            (474, 94, 80, 77, 2.4), (512, 103, 82, 82, 2.4), (549, 111, 84, 86, 2.4)]
    op = [(242, 23), (258, 29), (283, 32), (335, 30), (408, 28), (460, 31),
          (502, 36), (532, 42), (542, 45), (549, 51)]
    def tilt(d, y):
        return smoothstep(470, 549, y)*np.interp(d, [-86, -28, 0, 46, 82], [17, -3, -10, 2, 12])
    no = (BLUE, SK, YELLOW, GOLD)
    mat = F.pic(RED, DARK, parts=('jacket',), no=no, tol=.16, views='FB',
                mask=g.both([(536, 243), (602, 243), (602, 500), (535, 500)]))
    mat.layers.append(R.line('B', g.q([(511, 250), (511, 411), (511, 522)]), DARK, 1.3))
    coat = F.coat('jacket', rows, mat, 242, 549, rows=44, n=71, open=op, mode='coat',
           lining='#842e2d', tilt=tilt, back=(c.flat(DARK), 335, 5))
    # 后中摆留三角开衩，收窄在中缝上。
    x, d, y = R.art(np.asarray(coat.v))
    y -= 39*smoothstep(490, 564, y)*smoothstep(13, 0, np.abs(x-g.cx))*smoothstep(-58, -80, d)
    coat.v = R.P(np.stack([x, d, y], 1))
    # 内衫的弧形领边单独放样。
    c.neck(r=22, to=306, chest=47, up=42)
    inner = F.pic(YELLOW, '#da994e', views='F', parts=('shirt',), no=(RED, BLUE, SK), tol=.18)
    vshirt(g, [(242, 4), (326, 7), (400, 9), (480, 11)],
           [(0, 279), (18, 277), (29, 270), (36, 266), (44, 266)], 483, inner, half=44)
    neck = [(479, 268), (492, 278), (512, 281), (531, 278), (544, 268)]
    F.strip('neckband', [(X(x), c.at(X(x), y)-3, y) for x, y in neck], 5, 3, c.flat('#eab754'),
            'chest', both=False, n=24, line=.28)
    revers(g, [[(543, 45, 307), (543, 49, 298), (544, 51, 292), (557, 54, 301), (581, 46, 289)],
               [(544, 30, 286), (544, 34, 272), (545, 37, 266), (560, 33, 273), (570, 30, 271)],
               [(540, 7, 267), (541, 9, 253), (542, 10, 244), (550, 7, 248), (563, 6, 259)],
               [(538, -22, 262), (538, -26, 242), (541, -29, 234), (549, -35, 244), (556, -41, 253)],
               [(528, -33, 254), (528, -38, 236), (529, -41, 230), (532, -47, 238), (538, -53, 250)],
               [(511.5, -37, 252), (511.5, -39, 233), (511.5, -41, 229), (511.5, -48, 236), (511.5, -56, 248)]],
            RED, DARK, ink=INK, n=53)
    lapel = [(545, 291), (559, 301), (581, 317), (575, 339), (557, 384), (541, 423),
             (541, 395), (542, 361), (544, 322)]
    F.patch('lapel', g.q(lapel), 3.4, ('jacket',), c.flat('#d95c50',
            R.line('F', g.q(lapel[1:6]), INK, 2, both=True, smooth=False)), 'coat', rnd=1.3, line=.48)
    flap = [(576, 468), (599, 461), (603, 480), (581, 488)]
    F.patch('flap', g.q(flap), 4.5, ('jacket',), c.flat('#d55850',
            R.line('F', g.q(flap+flap[:1]), INK, 3.1, both=True, smooth=False)), 'coat', rnd=3, line=.52)
    for i, y in enumerate((431, 483)):
        g.button('button'+str(i), X(467-5*i), y, ('jacket',), 8.7, 4.5, YELLOW, '#a56135', 'coat')
        F.strip('hole'+str(i), [g.seat('slot', X(x+4*i), y-t, 'jacket', 1)[0]
                for x, t in [(549, 0), (556, .7), (561, 1.6)]], 3, 1.4, c.flat(INK),
                'coat', both=False, n=8, line=.15)


def arms(g):
    c, F, X, R = g.c, g.F, g.X, g.R
    st = [((591, 274), (585, 306), -12, 22), ((609, 277), (587, 330), -13, 30),
          ((617, 292), (589, 350), -14, 36), ((628, 326), (592, 373), -14, 39),
          ((637, 347), (595, 392), -13, 37), ((647, 379), (599, 411), -12, 35),
          ((655, 392), (603, 420), -9, 36), ((658, 406), (607, 437), -6, 34),
          ((670, 429), (615, 451), 1, 34), ((683, 463), (628, 488), 12, 34),
          ((689, 482), (635, 504), 18, 32)]
    m = F.pic(RED, DARK, parts=('sleeve',), no=(SK, GOLD), tol=.17, views='FB')
    m.layers.append(armseam(g, INK, y1=374))
    F.tube('sleeve', g.S(st), m, 'sleeve', n=32, rows=36, cap0=True)
    cuff = [((685, 474), (631, 499), 15, 31), ((690, 471), (630, 497), 15, 37),
            ((692, 475), (630, 501), 16, 38), ((700, 503), (644, 532), 24, 39),
            ((700, 507), (645, 533), 25, 36), ((691, 508), (651, 526), 25, 30)]
    F.tube('cuff', g.S(cuff), c.flat('#d65b50'), 'arm', rows=16, n=30, cap1=True)
    F.tube('inner_cuff', g.S([((689, 501), (649, 516), 22, 25), ((693, 512), (653, 528), 26, 26),
                             ((691, 515), (655, 529), 27, 24)]), c.flat(YELLOW), 'arm', rows=6, cap1=True)
    F._bvh = {}
    for i, y in enumerate([484, 498]):
        g.button('stud'+str(i), g.cx-19, y, ('cuff',), 4, 2, GOLD, DARK, 'arm', ang=90, both=True)
    g.T.hand((X(674), 26, 516), (X(705), 38, 594), s=.92, sk=SK, dark=TAN, splay=1.6, curl=.16, thin=1.03)
    # 掌心略往前转，正面能分出手指。
    for p in c.P.parts:
        if p.name.startswith(('hand', 'finger', 'thumb')):
            x, d, y = R.art(np.asarray(p.v))
            s = np.sign(x-g.cx)
            u, v = np.abs(x-g.cx)-162.5-(y-516)*.397, d-26-(y-516)*.154
            a = .60*smoothstep(516, 557, y)
            x += s*((np.cos(a)-1)*u-np.sin(a)*v)
            d += np.sin(a)*u+(np.cos(a)-1)*v
            p.v = R.P(np.stack([x, d, y], 1))
            nx, nd, nz = np.asarray(p.n).T
            p.n = np.stack([nx*np.cos(a)+s*nd*np.sin(a), nd*np.cos(a)-s*nx*np.sin(a), nz], 1)


def pants(g):
    c, F, X, R, T = g.c, g.F, g.X, g.R, g.T
    pelvis = [(468, 79, 68, 65, 2.25), (490, 85, 69, 69, 2.3), (528, 92, 71, 72, 2.3),
              (566, 97, 70, 72, 2.3), (597, 100, 66, 69, 2.35), (612, 102, 64, 67, 2.35)]
    leg = [(629, 565, 51, 2, 61), (668, 568, 53, 2, 60), (707, 571, 53, 1, 58),
           (731, 572, 51, -2, 56), (763, 573, 54, -6, 59), (809, 578, 59, -10, 64),
           (825, 578, 56, -11, 60), (843, 577, 44, -11, 51), (854, 577, 31, -12, 39)]
    mat = F.pic(BLUE, NAVY, parts=('pelvis', 'leg'), no=(RED, SK), tol=.16, views='FB',
                mask=g.both([(534, 530), (604, 530), (605, 616), (534, 616)], 'B'))
    F.pants(mat, pelvis, [(y, X(x), w, d, r, r) for y, x, w, d, r in leg], 614)
    g.top(pelvis)
    T.girdle('waistband', c.flat('#3c6896'), lambda x, d: 480, 10, mode='hips')
    F.patch('pocket', g.q([(540, 548), (596, 542), (597, 592), (569, 608), (542, 596)]),
            2.4, ('pelvis',), c.flat(BLUE), 'pants', ang=180, line=.4)
    # 后袋外缘按背面图压深一道折线。
    pocket = next(p for p in c.P.parts if p.name == 'pocket')
    pocket.skin.layers.append(R.line('B', g.q([(540, 551), (542, 596), (569, 607),
                                              (596, 592), (596, 548)]), NAVY, 2, both=True, smooth=False))
    a = np.linspace(0, 2*np.pi, 32, endpoint=False)
    for name, col, profile in [('trouser_cuff', '#416d99', [(842, 29), (847, 35), (866, 34), (872, 31), (871, 20)]),
                               ('sock', YELLOW, [(853, 19), (874, 18), (892, 17), (915, 19)])]:
        rr = [np.stack([X(577)+w*np.sin(a), -12+1.15*w*np.cos(a), y+3*np.cos(a)], 1) for y, w in profile]
        F.add(R.loft(name, rr, c.flat(col), cap1=True, line=.46), 'pants', both=True)
    shoe = T.sneaker((X(577), -12), 31, -47, 106, yb=981, col=RED, dark=DARK, white='#edd2ad',
              lace='#f8d39e', sole=12, wide=1.21, high=20, toe=None, line=INK, rim='#a73e33')
    # 鞋舌抬过袜口。鞋头的弧线和小亮斑随足尖方向旋转。
    O, fv, lv, u0 = F.bt
    tongue = shoe([30, 31, 29, 26], [0]*4, [928, 912, 896, 884])
    T.strap('tongue', [tuple(p) for p in tongue], [25, 30, 32, 24], 6.5, '#d85148',
            'foot', out=tuple(fv), n=12, both=True, line=.33)
    def toecap(ctx, cur):
        x, d, y = R.art(ctx.pos)
        dx = np.abs(x-g.cx)-(O[0]-g.cx)
        u = dx*fv[0]+(d-O[1])*fv[1]+u0
        v = dx*lv[0]+(d-O[1])*lv[1]
        line = smoothstep(1.9, .5, np.abs(u-61+.009*v**2))
        shine = np.exp(-((u-86)/7)**2-((v-6)/10)**2)*smoothstep(960, 949, y)
        return cur+(rgb(INK)-cur)*line[:, None]*.9+(1-cur)*shine[:, None]*.55
    next(p for p in c.P.parts if p.name == 'boot').skin.layers.append(toecap)
    # 圆鞋头微微翘起，鞋面和底边保持同一弧度。
    for p in c.P.parts:
        if p.name.startswith('boot'):
            x, d, y = R.art(np.asarray(p.v))
            u = (np.abs(x-g.cx)-(O[0]-g.cx))*fv[0]+(d-O[1])*fv[1]+u0
            y -= 4*smoothstep(59, 103, u)
            p.v = R.P(np.stack([x, d, y], 1))


def build():
    c = Cast('clown', tex=int(os.environ.get('ECHO_TEX', 2048)), side=507, cx=511.5)
    c.skin(SK, TAN)
    c.body(chin=240, eye=173, hw=46, hd=6, sh=(601, -12, 298), el=(632, -8, 407),
           wr=(674, 26, 516), tip=(705, 38, 594), hip=(562, 592), knee=(572, -2, 731),
           ankle=(577, -12, 903), waist=478, crotch=614, nb=255, rarm=29, rleg=52)
    g = G(c)
    head(g)
    jacket(g)
    arms(g)
    pants(g)
    limp(c.P.body)
    clean(c, 'shirt', 'jacket', 'sleeve', 'lapel', 'collar', 'neck', 'leg', 'pelvis', 'cuff', 'boot')
    return g.done()
