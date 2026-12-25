# 文具摊的 Pen 女士。偏分刘海、披肩长发，收腰衬衣配长褶裙。
import os
import numpy as np
from kit import facehd
from kit.base import F32, rgb, smoothstep
from kit.cast import Cast
from kit.locks import Hair
from kit.fine import pch, sup
from people.scientist import G, armseam, clean
from people.mom import rim
from people.fit_champ import limp

SK, SH = '#ffe2cd', '#dfaa98'
RED, DARK, LINE = '#e89380', '#b85e55', '#773d39'
BLUE, NAVY = '#53657b', '#334054'
STOCK, SHADOW = '#594846', '#382e30'


def head(g):
    c = g.c
    # 用侧图鼻尖和下巴定纵深，额前刘海从轮廓采样中去掉。
    load = facehd._load
    def side(path):
        if os.path.basename(path) != 'msli_s.png':
            return load(path)
        a = load(os.path.join(facehd.DIR, 'msli_h_s.png'))
        y, x = np.ogrid[:1160, :2048]
        right = np.interp(y, [0, 460, 740, 920, 1080, 1160], [1080, 1510, 1643, 1694, 1707, 1695])
        a[:1160][x > right] = 1
        a[:1160][(x <= right) & (x > right-152), :3] = rgb(SK)
        return a
    facehd._load = side
    try:
        c.face_hd(eyes=((749, 1305), (1304, 1307)), chin=1979, dx=27.2, s_eye=1205, s_chin=1824)
    finally:
        facehd._load = load
    c.ear_pts = [(.9*x, .9*y) for x, y in [(445, 552), (421, 570), (414, 602), (419, 656),
                 (443, 687), (475, 716), (484, 661), (483, 583), (467, 552)]]
    c.egg(crown=53, hw=65, f=68, b=68, mid=137)
    c.hair_hd((489, 86), fit=False, nape=223, seeds={'F': (493, 82), 'B': (510, 100), 'S': (471, 128)})
    # 后半圈越过肩后渐渐向外散开。两束前发分别沿颊和胸口落下。
    shape = [(46, 7, 10, 11, 0), (47, 18, 22, 23, 0), (51, 28, 38, 37, 0),
             (59, 42, 52, 53, 0), (69, 54, 64, 64, 0), (85, 64, 74, 71, 0),
             (101, 70, 80, 75, 0), (123, 73, 81, 78, 0), (143, 74, 77, 78, -2),
             (170, 75, 70, 79, -5), (190, 76, 67, 81, -9), (211, 77, 65, 86, -15),
             (228, 78, 62, 90, -26), (250, 80, 65, 95, -38), (280, 85, 72, 101, -41),
             (301, 86, 74, 102, -39), (324, 82, 75, 96, -35), (347, 75, 76, 87, -32),
             (373, 58, 72, 70, -28)]
    H = Hair(c, shape, light='#38373d', dark='#22212a', ink='#18171d')
    bang = [(-53, 142), (-46, 133), (-31, 116), (-23, 132, -3), (-17, 105),
            (-10, 134, -4), (-2, 105), (4, 131, -5), (17, 84), (35, 129, -4), (38, 117), (53, 142)]
    back = [(65, 136), (79, 132), (89, 136), (96, 144), (104, 186), (110, 259),
            (116, 335, 1), (126, 287), (138, 353, 0), (147, 303), (154, 362, 1), (163, 320),
            (180, 374, 0)]
    edge = bang+back+[(-a, y, *o) for a, y, *o in back[-2::-1]]
    E = [('t' if o else 'v', 'A', a, y, *o) for a, y, *o in edge]
    c.head(extra=[g.R.area('F', H.shadow(E, dy=3)[0], '#d58e76', alpha=.35, soft=1.2, smooth=False)])
    c.ears(cy=158, k=1.04, fwd=13)
    H.tuck(157, 197, amt=10)
    def silk(lip):
        m = H.mat(lip)
        def ends(ctx, cur):
            x, d, y = g.R.art(ctx.pos)
            a = np.arctan2(x-g.cx, -d)
            band = .5+.5*np.cos(a*24+(y-245)*.012)
            k = smoothstep(171, 227, y)[:, None]
            col = rgb('#37363e') + (rgb('#21202a')-rgb('#37363e'))*(smoothstep(240, 371, y)*(.48+.48*band))[:, None]
            shine = np.exp(-((y-258-8*np.cos(a*11))/17)**2) * band**7
            return (cur*(1-k)+(col+shine[:, None]*.064)*k).astype(F32)
        m.layers.append(ends)
        return m
    H.mass(E, rows=28, low=7, t=9, wall=(132, c.flat('#24232c')), skin=silk, crown=(0, -3))
    # 刘海向画面左侧梳，后发沿背部向内弯。
    part = H.p
    x, d, y = g.R.art(np.asarray(part.v))
    mask = smoothstep(86, 135, y)*smoothstep(149, 131, y)*smoothstep(36, 57, d)
    diff = mask*smoothstep(26, 7, x-g.cx)*smoothstep(-56, -30, x-g.cx)
    x -= 14*diff
    d -= mask*(4+4*diff)
    x -= np.sign(x-g.cx)*smoothstep(282, 370, y)*smoothstep(-30, -60, d)*8
    part.v = g.R.P(np.stack([x, d, y], 1))
    for s in [-1, 1]:
        def strand(name, path, w, h, normal=(0, 1, 0), **kw):
            H.flick(name+str(s), [(x*s, d, y) for x, d, y in path], w, h, normal, n=20, root=.84, **kw)
        strand('lock', [(54, 34, 103), (60, 28, 143), (62, 26, 194), (58, 35, 235),
                        (45, 50, 270), (39, 58, 291)], 26, 29, (s*.6, 1, 0))
        strand('locktip', [(65, 24, 126), (65, 22, 177), (64, 27, 229), (51, 51, 277)], 19, 17)
        strand('wisp', [(65, -19, 113), (72, -23, 170), (82, -29, 212), (89, -28, 237), (84, -23, 260)],
               8, 10, soft=True)
        strand('fall', [(50, -42, 191), (70, -45, 235), (82, -56, 277), (84, -60, 314),
                        (66, -52, 339)], 20, 22, soft=True)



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


def skirt_back(w, x, d, y):
    # 大腿后侧到裙子的距离很近，后裙片提前跟随大腿，避免减面后腿从后面穿出。
    t = smoothstep(535, 575, y)*smoothstep(0, -45, d)
    side = smoothstep(-16, 16, x)
    leg = .89*smoothstep(545, 612, y)
    target = np.zeros_like(w)
    target[:, 0] = 1-leg
    target[:, 9] = leg*side
    target[:, 12] = leg*(1-side)
    return w+(target-w)*t[:, None]


def drape(c):
    # 发根随头转，越靠近胸口，越多跟随躯干。裙边外侧随步子牵动，两侧减少翻卷。
    body = c.P.body
    limp(body)
    original = body.weights
    def weights(v, mode):
        w = original(v, mode)
        if mode in ('head', 'coat'):
            x, d, y = c.R.art(np.asarray(v))
            if mode == 'head':
                t = smoothstep(188, 268, y)[:, None]
                w = w*(1-t)+original(v, 'chest')*t
            else:
                t = (smoothstep(556, 675, y)*(.045+.26*smoothstep(57, 112, np.abs(x-c.cx))))[:, None]
                w = w*(1-t)+original(v, 'hips')*t
                w = skirt_back(w, x-c.cx, d, y)
        return w
    body.weights = weights


def blouse(g):
    c, F, R = g.c, g.F, g.R
    T = [(235, 42, 39, 43, 2), (240, 62, 44, 47, 2), (250, 86, 48, 51, 2),
         (266, 94, 55, 55, 2), (285, 86, 65, 60, 2), (303, 79, 74, 62, 2.1),
         (322, 78, 81, 63, 2.1), (339, 76, 82, 61, 2.1), (355, 73, 76, 57, 2.1),
         (380, 69, 68, 54, 2.15), (401, 72, 69, 59, 2.15), (410, 70, 67, 56, 2.15),
         (420, 61, 59, 51, 2.2), (433, 61, 58, 51, 2.2), (445, 65, 60, 53, 2.2)]
    tilt = lambda d, y: np.interp(d, [-43, 0, 21, 39], [-10, 1, 15, 35])*smoothstep(310, 235, y)
    mat = F.pic(RED, DARK, parts=('blouse',), tol=.16, no=(SK, BLUE),
                mask=[('F', g.q([(502, 247), (521, 247), (521, 427), (502, 427)]))])
    F.coat('blouse', T, mat, 235, 437, rows=38, n=62, under=False, tilt=tilt)
    # 从颈部放样到领口，补上锁骨两侧露出的皮肤。
    a = np.linspace(0, 2*np.pi, 52, endpoint=False)
    rows = []
    for w, f, d0, y, t in [(19, 23, -7, 179, 0), (20, 24, -6, 213, 0), (21, 25, -5, 224, 0),
                             (24, 27, -4, 230, .16), (34, 34, -3, 234, .64), (44, 42, -2, 237, 1)]:
        d = d0+f*np.cos(a)
        rows.append(np.stack([g.cx+w*np.sin(a), d, y+tilt(d, 235)*t], 1))
    skin = c.flat(SK, R.band('y', 170, 230, SH, soft=4),
                  R.line('F', g.q([(518, 258), (529, 254), (544, 252)]), '#be826b', 1.25, both=True), shade=.18)
    F.add(R.loft('neck', rows, skin, line=.34, dense=2), 'neck')
    rim(g, c.flat('#ed9c86'), 235, tilt, [(-1, -4), (-1, 0), (.5, 2), (6, 2), (8, 1), (9, -2)])
    pl = [(505, 275), (518, 275), (519, 425), (505, 425)]
    F.patch('placket', g.q(pl), 2.0, ('blouse',), c.flat(RED,
            R.line('F', g.q([(505, 278), (505, 417)]), LINE, 1.8, both=True)), 'torso', both=False, grid=6)
    for i, y in enumerate([280, 318, 358, 398]):
        g.button('button'+str(i), g.cx, y, ('placket',), r=3.6, t=2.5, col='#e78979', dark=LINE)
    shape = [((583, 248), (580, 292), -11, 23), ((599, 253), (580, 316), -12, 32),
             ((609, 268), (581, 337), -12, 36), ((617, 294), (581, 350), -13, 35),
             ((629, 333), (589, 373), -12, 34), ((642, 375), (601, 410), -10, 33),
             ((651, 390), (604, 420), -7, 35), ((660, 408), (611, 435), -3, 34),
             ((679, 438), (620, 460), 5, 36), ((682, 453), (625, 477), 10, 36),
             ((680, 472), (647, 490), 15, 26), ((674, 477), (654, 488), 15, 18)]
    m = F.pic(RED, DARK, parts=('sleeve',), no=(SK, BLUE), tol=.165)
    m.layers.append(armseam(g, LINE, y1=335))
    F.tube('sleeve', g.S(shape), m, 'sleeve', n=34, rows=36, cap0=True, cap1=True)
    cuff = [((676, 473), (649, 486), 15, 17), ((679, 474), (647, 490), 16, 23),
            ((688, 492), (656, 508), 21, 23), ((686, 494), (658, 507), 21, 21),
            ((680, 493), (661, 503), 20, 14)]
    F.tube('cuff', g.S(cuff), c.flat(RED, R.band('u', .1, .18, LINE, soft=.025), R.band('u', .67, .73, LINE, soft=.025)),
           'arm', n=30, rows=10, cap1=True)
    g.T.hand((g.X(670), 20, 497), (g.X(719), 30, 572), s=.91, curl=.075, thin=.9,
             splay=1.72, sk=SK, dark=SH)


def skirt(g):
    c, R, F = g.c, g.R, g.F
    # 裙褶在腰带下收紧，前片中部平整，两侧与后面逐渐放开。
    T = [(424, 61, 59, 51, 2.15), (437, 64, 61, 53, 2.15), (453, 73, 67, 61, 2.1),
         (480, 82, 73, 69, 2.1), (515, 91, 79, 79, 2.1), (559, 99, 87, 87, 2.15),
         (610, 110, 95, 96, 2.15), (656, 117, 102, 103, 2.15)]
    a = np.linspace(0, np.pi*2, 112, endpoint=False)
    def ring(y, off=0):
        w, f, b, e = pch(T, y)[0]
        co, sn = sup(a, e)
        t = (y-424)/232
        pleat = (.5-.5*np.cos(14*a))**3
        k = 1-smoothstep(.68, .97, co)*.9
        r = (2+5*t)*smoothstep(424, 457, y)*k*(.44-pleat)+off
        return np.stack([g.cx+(w+r)*sn, np.where(co>0, f+r, b+r)*co,
                         y+t**3*(16*co**2+8+2*np.cos(14*a))], 1)
    m = F.pic(BLUE, NAVY, parts=('skirt',), no=(RED, STOCK), tol=.125, views='FB')
    def shade(ctx, cur):
        x, d, y = R.art(ctx.pos)
        theta = np.arctan2(x-g.cx, d*1.15)
        folds = (.5-.5*np.cos(14*theta))**7*(1-.85*smoothstep(.7, 1, np.cos(theta)))
        return (cur*(1-.23*folds[:, None])).astype(F32)
    m.layers.append(shade)
    # 反面里衬沿裙摆向上折，抬腿时可见。
    liner = [ring(y, -3.0) for y in np.linspace(653, 578, 10)]
    inner = F.add(R.loft('lining', liner, c.flat(NAVY), line=0), 'coat')
    v, n = np.asarray(inner.v), np.asarray(inner.n)
    if np.sum((v-v.mean(0))*n*[1, 1, 0]) > 0:
        inner.f = np.asarray(inner.f)[:, ::-1]
        inner.n = -n
    F.add(R.loft('skirt', [ring(y) for y in np.linspace(424, 656, 25)]+[ring(656, -2), ring(651, -4)],
                 m, line=.52), 'coat')
    g.T.girdle('belt', c.flat('#80583f'), lambda x, d: 429+d*.032, 9.8, t=4, mode='torso')
    g.T.frame('buckle', (g.cx, 65, 431), (1, 0, 0), (0, 0, -1), 13, 10, 1.6, '#e0bb89', 'torso', bar=False)
    F.strip('prong', [(g.cx-14, 66, 431), (g.cx-8, 67, 431), (g.cx-3, 67, 431)], 2.6, 2,
            c.flat('#d4b288'), 'torso', both=False, n=6)
    F.patch('keeper', g.q([(550, 419), (556, 419), (559, 440), (552, 440)]), 2.6, ('belt',),
            c.flat(BLUE), 'torso', grid=3)
    for i, x in enumerate([533, 540]):
        p, n = g.seat('hole', g.X(x), 430, ('belt',), .4)
        g.T.blob('hole'+str(i), p, (1.1, .7, 1.25), c.flat('#3a261c'), 'torso', n=8)


def boots(g):
    F, X, c = g.F, g.X, g.c
    m = F.pic(STOCK, SHADOW, parts=('leg',), no=(BLUE, RED), tol=.11)
    hip = [(510, 76, 57, 61, 2.1), (540, 78, 57, 60, 2.1), (564, 76, 53, 54, 2.1)]
    leg = [(583, 551, 35, 0, 48), (620, 551, 32, 2, 44), (662, 550, 29, 5, 41),
           (692, 550, 26, 6, 37), (713, 550, 24, 3, 34), (732, 551, 24, -2, 33),
           (755, 553, 25, -9, 35), (777, 553, 25, -13, 35), (805, 552, 22, -15, 30),
           (846, 549, 17, -14, 25), (871, 548, 15, -13, 22), (895, 549, 16, -13, 21)]
    F.pants(m, hip, [(y, X(x), w, d, h, h) for y, x, w, d, h in leg], 569)
    leather = F.pic('#916046', '#704431', parts=('boot',), tol=.14,
                    views='S', side=F.boot_side(), sdir=F.boot_dir, no=(STOCK,))
    # 鞋头留一条弧形高光，鞋筒中间压出两道浅褶。
    def finish(ctx, cur):
        x, d, y = g.R.art(ctx.pos)
        u = abs(x-g.cx)-38
        tint = smoothstep(24, 7, np.abs(u))*.44
        c0 = cur + (rgb('#99674b')-cur)*tint[:, None]
        a = np.exp(-((y-949+.015*u*u)/1.9)**2)*smoothstep(15, 4, np.abs(u))*smoothstep(48, 78, d)
        b = np.exp(-((y-901+.018*u*u)/2.4)**2)*smoothstep(22, 10, np.abs(u))*smoothstep(-3, 13, d)
        return (c0+.13*a[:, None]-.095*b[:, None]).astype(F32)
    leather.layers.append(finish)
    F.boot(leather, c.flat('#563729'), (X(549), -13, -13), 5,
           [(861, -43), (892, -39), (902, -42), (914, -39), (935, -44), (964, -43)],
           [(19, 861), (15, 890), (19, 899), (13, 910), (26, 921), (45, 936), (68, 942),
            (81, 946), (87, 953), (88, 966)],
           [(-46, 0, 0), (-43, 11, 0), (-35, 19, 0), (-13, 21, 0), (11, 21, 0), (31, 24, 1),
            (54, 26, 2), (70, 22, 2), (82, 15, 1), (89, 0, 0)],
           [(-46, 956, 972), (-14, 959, 973), (-10, 960, 969), (0, 962, 971),
            (25, 968, 978), (48, 969, 978), (69, 969, 980), (89, 963, 975)], (22, 2.15),
           [968, 963, 959, 956, 952, 949, 946, 943, 940, 936, 930, 923, 917, 911, 905,
            900, 895, 889, 878, 866, 861], n=36)
    F.tube('rim', g.S([((549+w, y), (549-w, y), -13, h) for y, w, h in
           [(867, 19, 28), (859, 21, 31), (860, 23, 33), (864, 23, 33), (868, 21, 30)]]),
           c.flat('#7a4d36'), 'foot', n=30, line=.38)


def build():
    c = Cast('msli', tex=int(os.environ.get('ECHO_TEX', 2048)), side=515)
    c.skin(SK, SH)
    c.mono = True
    c.body(chin=217, eye=151, hw=48, hd=1, sh=(593, -11, 269), el=(629, -8, 395),
           wr=(670, 20, 497), tip=(719, 30, 572), hip=(550, 559), knee=(550, 4, 710),
           ankle=(549, -13, 908), waist=430, crotch=569, nb=232, rarm=25, rleg=36, gait=.84)
    g = G(c)
    blouse(g)
    turn_palms(g, (158.5, 20, 497), .59, 1.02)
    skirt(g)
    boots(g)
    head(g)
    drape(c)
    clean(c, 'lining', 'neck', 'blouse', 'sleeve', 'placket', 'skirt', 'leg', 'boot', 'hair')
    return g.done()
