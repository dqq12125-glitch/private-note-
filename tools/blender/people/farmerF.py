# 女农民。低马尾从后颈绕到右肩前，双线格子布、亚麻围裙和裙子各自放样。
import os
import numpy as np
from kit.cast import Cast
from kit.base import F32, rgb, smoothstep
from kit.locks import Hair
from kit.fine import pch
from people.scientist import G, clean, revers, armseam, vshirt
from people.fit_champ import limp
from people.farmer import strawhat, dash
from people.farmG import cuffs
from people.mom import lock

SK, SD = '#ffd5b4', '#dc9779'
HONEY, CHECK, INK = '#f3b779', '#bc753e', '#6c3928'
HAIR, LOW = '#855a40', '#56362a'
LINEN, SHADE = '#f0e2c4', '#c5a987'
MOSS, DEEP = '#80804e', '#57552f'


def head(g):
    c, F, R, X = g.c, g.F, g.R, g.X
    c.face_hd(eyes=((832, 1024), (1211, 1024)), chin=1535, dx=24.3, s_eye=938, s_chin=1380)
    c.ear_pts = [(u*.9, v*.9) for u, v in [(460, 409), (442, 417), (430, 443),
        (427, 471), (439, 500), (462, 530), (487, 542), (502, 535), (502, 485), (497, 439), (483, 416)]]
    c.egg(crown=66, hw=53, f=55, b=55, mid=132)
    W = [(88, 52, 60, 56), (103, 57, 65, 61), (120, 62, 67, 64),
         (138, 63, 66, 65), (152, 60, 63, 65), (165, 55, 59, 63),
         (181, 48, 53, 58), (193, 41, 49, 52), (204, 31, 42, 45), (210, 22, 36, 41)]
    H = Hair(c, W, light=HAIR, dark=LOW, ink='#41281c')
    sub = {'F': [(0, 610), (244, 506), (264, 419), (316, 342), (425, 305), (550, 297),
                 (685, 339), (740, 409), (756, 514), (1000, 610)],
           'S': [(0, 540), (255, 400), (526, 340), (792, 273), (1000, 256)],
           'B': [(0, 422), (305, 466), (500, 480), (714, 464), (1000, 422)]}
    def point(v, u, y):
        x, h = H.xy(v, u, y)
        return c.cx+x, h
    c.hair_hd((461, 133), fit=False, nape=203,
              sub={v: [[point(v, *p) for p in pts + [(1100, -10), (-100, -10)]]] for v, pts in sub.items()},
              seeds={v: point(v, x, y) for v, x, y in [('F', 336, 377), ('S', 339, 478), ('B', 500, 538)]})
    c.head(extra=[H.sideburn([(601, 312), (538, 345), (452, 398), (496, 475), (561, 550), (594, 429)]),
                  R.area('F', g.q([(446, 94), (574, 94), (555, 130), (520, 122), (481, 127), (456, 144)]),
                         '#b46141', alpha=.25, soft=1.5)])
    c.ears(cy=162, k=.85, fwd=6)
    H.tuck(149, 198, amt=11)
    # 分缝偏右，左边刘海向眉尾扫，耳前两绺自然垂下来。
    E = [('v', 'A', a, y) for a, y in [(9, 101), (20, 120), (37, 129), (56, 139), (69, 151),
         (79, 151), (92, 146), (100, 152), (109, 177), (118, 189), (139, 199),
         (156, 203), (180, 205), (201, 201), (223, 199), (242, 190), (251, 176),
         (260, 151), (269, 146), (280, 150), (293, 146), (308, 138), (323, 131),
         (340, 120), (354, 108)]]
    def lit(lip):
        # 帽檐底下的头发会被压暗，前面这半圈先提亮，不然刘海是一片黑褐色；只提暗的，发梢本来就亮，再提就发橘
        m = H.mat(lip)
        def up(ctx, cur):
            x, d, y = R.art(ctx.pos)
            k = .38*smoothstep(100, 72, np.abs(H.ang(x, d, y)))*smoothstep(.44, .30, cur.mean(1))
            return np.clip(cur*(1+k)[:, None], 0, 1).astype(F32)
        m.layers.append(up)
        return m
    H.mass(E, rows=13, low=4, skin=lit)
    for s in [-1, 1]:
        pts = [(c.cx+s*x, d, y) for x, d, y in [(51, 25, 128), (53, 27, 151), (53, 26, 182),
                                                 (50, 25, 202), (43, 30, 217)]]
        lock(c, 'temple', pts, 20, 10, c.flat(HAIR, R.band('v', .24, .32, LOW)), n=19)
    lock(c, 'fringe', [(X(524), 60, 95), (X(519), 65, 108), (X(508), 66, 121), (X(491), 64, 130)],
         8, 5, c.flat(HAIR), nrm=(0, 1, 0))
    strawhat(c, F)
    # 正面帽檐略向上卷。前沿高，后沿低，露出发际线和两鬓。
    for part in c.P.parts:
        if part.name.startswith('hat'):
            x, d, y = R.art(np.asarray(part.v))
            k = smoothstep(50, 118, np.hypot(x-c.cx, d))
            if part.name == 'hat_brim':
                x += (x-c.cx)*.025*k
                y += -8*k*d/126 + 3*k
            else:
                y += 5*np.exp(-((y-72)/25)**2)
            part.v = R.P(np.stack([x, d, y], 1))
        if part.name.startswith(('temple', 'fringe')):
            x, d, y = R.art(np.asarray(part.v))
            if part.name.startswith('temple'):
                k = smoothstep(170, 215, y)
                center = c.cx + np.sign(x-c.cx)*np.interp(y, [170, 193, 203, 217], [53, 52, 50, 43])
                x += (center-x)*.78*k
                d += (27-d)*.65*k
            else:
                y -= 3
                x -= 4
            part.v = R.P(np.stack([x, d, y], 1))


def pony(g):
    # 发束绕过领口，越过肩顶以后逐渐交给胸骨。
    c, R, F = g.c, g.R, g.F
    tab = [(0, 10, -45, 186, 13), (1, 26, -55, 191, 15), (2, 40, -46, 204, 17),
           (3, 49, -21, 210, 19), (4, 53, 8, 216, 20), (5, 58, 32, 225, 20),
           (6, 58, 53, 245, 17), (7, 49, 62, 265, 14), (8, 43, 69, 284, 9), (9, 46, 74, 299, 4),
           (10, 56, 77, 309, .4)]
    P = pch(tab, np.linspace(0, 10, 41))
    a = np.linspace(0, 2*np.pi, 26, endpoint=False)
    def ring(i, off):
        x, d, y, w = P[i]
        axis = np.gradient(P[:, :3], axis=0)[i]
        axis /= np.linalg.norm(axis)
        b = np.cross(axis, [1, 0, 0])
        b /= np.linalg.norm(b)
        u = np.cross(b, axis)
        r = (w+off) * (1 + .045*np.cos(a*5+i*.16))
        return (c.cx+x, d, y) + np.outer(r*np.cos(a), u) + np.outer(.89*r*np.sin(a), b)
    def streak(ctx, cur):
        u, v = ctx.uv.T
        q = v*4 + .52*np.sin(5*u)
        h = np.sin(6.28*q)
        k = (smoothstep(-.7, -.99, h)*.7 + .23*smoothstep(.9, .2, v))[:, None]
        col = cur + (rgb(LOW)-cur)*k
        return col + (rgb('#c69468')-col)*(.74*smoothstep(.24, .91, h)*np.sin(u*np.pi)**2)[:, None]
    F.add(R.loft('tail', [ring(i, 0) for i in range(len(P))], c.flat(HAIR, streak), cap0=True,
                 cap1=True, dense=1.6, line=.48), 'head')
    F.add(R.loft('tie', [ring(i, k) for i, k in [(3, 0), (3, 1.7), (4, 2), (5, 1.7), (5, 0)]],
                 c.flat('#823c2e'), line=.38), 'head')
    for part in c.P.parts:
        if part.name in ('tail', 'tie'):
            part.wmode = 'ponytail'
    body = c.P.body
    old = body.weights
    def weights(v, mode):
        # 侧边比膝前少跟一部分大腿，裙脚多跟小腿。两层布用同一条过渡曲线。
        if mode == 'skirt':
            x, d, y = R.art(np.asarray(v))
            u = x-g.cx
            # 在膝盖前后慢慢过渡，避免折线挤在一排顶点上。裙脚不再由胯骨牵住。
            lr = smoothstep(-53, 53, u)
            leg = smoothstep(530, 685, y)
            shin = smoothstep(685, 876, y)*.63
            w = old(v, 'hips')*(1-leg[:, None])
            for share, thigh, calf in [(lr, 9, 10), (1-lr, 12, 13)]:
                w[:, thigh] = leg*share*(1-shin)
                w[:, calf] = leg*share*shin
            return w
        if mode != 'ponytail':
            return old(v, mode)
        y = R.art(np.asarray(v))[2]
        blend = smoothstep(190, 244, y)[:, None]
        return old(v, 'head')*(1-blend) + old(v, 'chest')*blend
    body.weights = weights


def gingham(g, arm=False):
    def layer(ctx, cur):
        x, d, y = g.R.art(ctx.pos)
        if arm:
            u = np.arctan2(np.abs(x-g.cx)-81-(y-273)*.47, d+9)*34
            v = y*.88+np.abs(x-g.cx)*.43
        else:
            u = np.arctan2(np.abs(x-g.cx), d+1)*76
            v = y + .00055*(x-g.cx)**2
        def stripe(t):
            dist = np.abs((t+26)%52-26)
            return .20*smoothstep(7.8, 6.6, dist) + .78*smoothstep(2.55, 1.15, np.abs(dist-5.3))
        k = stripe(u+22)+stripe(v-281)
        base = cur + (rgb(CHECK)-cur)*np.minimum(k, 1)[:, None]
        return base + (rgb('#a25331')-base)*np.clip(k-1, 0, 1)[:, None]
    return layer


def blouse(g):
    c, F, X, R = g.c, g.F, g.X, g.R
    rows = [(231, 30, 30, 39, 2), (238, 45, 36, 48, 2), (246, 68, 42, 53, 2.1),
            (255, 82, 46, 57, 2.1), (272, 85, 52, 61, 2.2), (294, 81, 65, 62, 2.2),
            (315, 79, 76, 60, 2.2), (332, 77, 81, 58, 2.3), (345, 75, 78, 55, 2.3),
            (364, 70, 67, 53, 2.2), (386, 67, 61, 54, 2.3), (402, 71, 66, 59, 2.3),
            (413, 67, 62, 56, 2.3), (425, 61, 54, 50, 2.3), (436, 59, 51, 49, 2.3)]
    g.top(rows)
    # 格纹跨过门襟对齐，腋下和收腰处另画斜褶。
    fabric = c.flat(HONEY, gingham(g),
        R.area('F', g.q([(437, 341), (487, 351), (535, 351), (587, 340), (580, 362),
                           (568, 380), (516, 367), (457, 380)]), INK, alpha=.24, soft=2),
        R.line('B', g.q([(428, 298), (511, 291), (595, 298)]), INK, 1.1, alpha=.85),
        R.line('F', g.q([(555, 421), (560, 411), (575, 399)]), INK, 1.8, both=True),
        R.line('F', g.q([(567, 416), (576, 406)]), INK, 1.4, both=True))
    F.coat('blouse', rows, fabric, 231, 436, rows=38, n=60, lip=4, lining='#c47f49',
           open=[(231, 25), (245, 23), (264, 13), (286, .6), (436, .4)],
           tilt=lambda d, y: smoothstep(258, 231, y)*np.interp(d, [-45, -10, 32], [-13, -6, 4]))
    c.neck(r=21, chest=36, up=43, to=303)
    vshirt(g, [(241, 13), (262, 8), (290, 10)], [(0, 243), (16, 244), (27, 241)], 294,
           c.flat(SK, R.line('F', g.q([(519, 258), (528, 255), (536, 255)]), '#b97756', 1.15, both=True)),
           half=27, name='chest_skin')
    p, _ = revers(g, [[(529, 44, 264), (532, 45, 256), (535, 46, 253), (546, 43, 263), (561, 40, 274)],
                       [(535, 32, 248), (535, 33, 239), (538, 34, 230), (549, 31, 245), (556, 30, 255)],
                       [(538, 6, 239), (539, 6, 226), (540, 6, 218), (548, 6, 228), (556, 5, 239)],
                       [(537, -20, 232), (538, -21, 215), (540, -22, 210), (546, -25, 219), (551, -31, 232)],
                       [(511.5, -36, 228), (511.5, -37, 210), (511.5, -39, 204), (511.5, -43, 213), (511.5, -48, 228)]],
                   HONEY, CHECK, ink=INK, n=45)
    p.skin.layers.insert(0, gingham(g))
    F._bvh = {}
    flap = g.q([(513, 287), (531, 249), (541, 258), (534, 264), (537, 271)])
    F.patch('lapel', flap, 2.2, ('blouse',), c.flat('#d08b50', gingham(g),
            R.line('F', flap[2:]+[flap[0]], INK, 1.6, smooth=False, both=True)), 'chest', grid=4)
    F.patch('placket', g.q([(505, 290), (518, 280), (518, 426), (505, 426)]), 1.8,
            ('blouse',), c.flat(HONEY, gingham(g),
            R.line('F', g.q([(505, 288), (505, 423)]), INK, 1.4, taper=.01),
            R.line('F', g.q([(518, 283), (518, 423)]), INK, 1.5, taper=.01)), 'torso', grid=6, both=False)
    F._bvh = {}
    for i, y in enumerate([300, 336, 371, 406]):
        g.button('stud%d' % i, X(512), y, ('placket',), r=4, t=2.8, col='#ebad64', dark=INK)
    st = [((582, 250), (582, 291), -12, 22), ((598, 255), (580, 307), -13, 30),
          ((608, 265), (580, 326), -14, 33), ((619, 293), (583, 345), -14, 35),
          ((628, 311), (588, 356), -13, 34), ((639, 340), (596, 371), -11, 34),
          ((652, 354), (604, 388), -9, 36), ((653, 372), (608, 397), -8, 31),
          ((657, 385), (613, 408), -7, 29)]
    roll = [((653, 373), (609, 399), -8, 30), ((660, 370), (610, 399), -8, 35),
            ((664, 380), (614, 410), -7, 36), ((673, 398), (624, 425), -3, 34),
            ((672, 405), (629, 428), -2, 30), ((666, 403), (633, 424), -2, 26)]
    arm = [((661, 395), (625, 414), -5, 21), ((670, 411), (635, 430), -1, 22),
           ((685, 440), (658, 455), 7, 19), ((699, 469), (676, 481), 16, 15),
           ((707, 489), (686, 499), 22, 13), ((709, 497), (692, 504), 23, 11),
           ((711, 502), (696, 510), 24, 10)]
    sm = c.flat(HONEY, gingham(g, True), armseam(g, INK, y1=332),
                R.line('F', g.q([(619, 383), (632, 366), (645, 362)]), INK, 1.6, both=True))
    cuffs(g, st, roll, arm, sm, c.flat(HONEY, gingham(g, True)), SK, SD,
          (697, 21, 492), (727, 32, 572), .9, .18)


def skirt(g):
    c, R, F, X = g.c, g.R, g.F, g.X
    shape = [(416, 60, 54, 50), (430, 64, 57, 53), (453, 80, 69, 65),
             (490, 93, 78, 84), (548, 108, 86, 91), (618, 122, 96, 99),
             (710, 135, 106, 116), (778, 143, 111, 128)]
    def ring(a, y, off=0, apron=False):
        w, f, b = pch(shape, y)[0]
        cs, sn = np.cos(a), np.sin(a)
        t = smoothstep(445, 778, y)
        fold = (2+3.5*np.cos(8*a+.1)-1.5*np.cos(16*a+.2))*t
        r = fold + off + (2*np.sin(11*a)**2 if apron else 0)
        dy = t*t*(24 if apron else 36)*cs**2 + t*t*6*sn**2 + 2*t*np.cos(8*a)
        return np.stack([g.cx + (w+r)*sn, (np.where(cs>0, f, b)+r)*cs, y+dy], 1)
    a = np.linspace(0, 2*np.pi, 88, endpoint=False)
    cloth = F.pic(MOSS, DEEP, parts=('skirt',), tol=.16, no=(LINEN, SK, SHADE), edge=3)
    rr = [ring(a, y) for y in np.linspace(416, 778, 30)]
    rr += [ring(a, 778, -2.5), ring(a, 774, -5)]
    F.add(R.loft('skirt', rr, cloth, cap0=True, line=.29), 'skirt')
    # 裙内衬沿裙脚向上，封面留到离膝盖较远的位置，不让大三角横跨裙脚。
    lining = rr[-1:] + [ring(a, y, -6) for y in np.linspace(769, 595, 12)]
    F.add(R.loft('skirt_in', lining, c.flat(DEEP), cap1=True, line=0), 'skirt')
    # 围裙贴合裙身的褶子，侧边带回折，裙脚一圈明线。
    u = np.linspace(-1, 1, 34)
    def linen(y, off):
        a = u*np.interp(y, [424, 490, 565, 705], [1.17, .99, .935, .91])
        return ring(a, y, off, True)
    hem = [(410, 634), (414, 694), (450, 704), (511, 718), (572, 704), (609, 694), (613, 634)]
    m = F.pic(LINEN, SHADE, mask=g.both([(595, 618), (632, 618), (632, 710), (595, 710)]), views='F', parts=('apron',), tol=.145, no=(MOSS, SK), edge=3)
    m.layers.append(dash(R, 'F', g.q(hem), '#946e49', w=1.45, per=11))
    rr = [linen(y, 1.5+6.5*smoothstep(437, 464, y)) for y in np.linspace(428, 705, 30)]
    rr += [linen(705, 5), linen(701, 4)]
    for p in rr:
        p[0, :2] = (p[0, :2]-[g.cx, 0])*.95 + [g.cx, 0]
        p[-1, :2] = (p[-1, :2]-[g.cx, 0])*.95 + [g.cx, 0]
    F.add(R.loft('apron', rr, m, closed=False, out=(0, 1, 0), line=.24), 'skirt')
    # 腰带、蝴蝶结和两条斜剪的垂带。
    belt = [ring(a, y, off) for y, off in [(420, -2), (416, 7), (419, 8), (429, 7),
                                             (438, 6), (441, 5), (440, -2)]]
    F.add(R.loft('sash', belt, c.flat('#e4cead'), line=.5), 'hips')
    ribbon = c.flat(LINEN, R.line('B', g.q([(520, 432), (535, 449), (546, 470)]), '#906d50', 1.6, both=True),
                    R.area('B', g.q([(518, 434), (531, 454), (540, 480), (525, 467)]), SHADE, both=True))
    c.pillow('bow', g.q([(514, 427), (526, 428), (546, 446), (562, 463), (544, 484),
                         (534, 478), (522, 451), (513, 441)]), lambda x, y: -65-.44*(y-426),
             7, ribbon, rnd=6, grid=5, mode='hips', both=True)
    c.pillow('tailband', g.q([(515, 437), (524, 439), (538, 489), (549, 535), (531, 550), (523, 488)]),
             lambda x, y: -np.interp(y, [437, 458, 490, 550], [63, 71, 88, 95]), 2,
             c.flat(LINEN), rnd=3, grid=6, mode='hips', both=True)
    g.T.blob('knot', (g.cx, -68, 432), (10, 7, 11), c.flat('#dfc29b'), 'hips', n=16, line=.4)


def boots(g):
    c, F, R, X = g.c, g.F, g.R, g.X
    a = np.linspace(0, 2*np.pi, 28, endpoint=False)
    leg = [np.stack([X(558)+w*np.sin(a), -9+r*np.cos(a), np.full_like(a, y)], 1)
           for y, w, r in [(730, 26, 30), (777, 25, 29), (808, 22, 26), (847, 18, 22), (875, 17, 21)]]
    F.add(R.loft('calf', leg, c.flat(SK, R.band('y', 730, 824, SD)), cap0=True), 'pants', both=True)
    boot = F.pic('#805139', '#573522', parts=('boot',), tol=.15, no=(MOSS, SK),
                 side=F.boot_side(), sdir=F.boot_dir, edge=2)
    boot.layers.append(R.band('y', 843, 868, '#795039', soft=2))
    boot.layers.append(R.line('B', g.q([(558, 849), (558, 907), (559, 936)]), '#482b20', 1.2, both=True))
    F.boot(boot, c.flat('#4f3326'), (X(558), -9, -9), 22,
           [(844, -44), (898, -38), (908, -40), (919, -37), (945, -40), (969, -42)],
           [(26, 844), (21, 898), (23, 905), (22, 913), (31, 927), (48, 940),
            (66, 944), (79, 952), (83, 960), (84, 970)],
           [(-43, 0, 0), (-40, 12, 0), (-31, 20, 0), (-18, 22, 0), (6, 21, 1),
            (30, 25, 2), (49, 29, 2), (66, 27, 2), (79, 18, 1), (86, 0, 0)],
           [(-43, 958, 974), (-33, 960, 978), (-7, 962, 978), (-4, 963, 971),
            (12, 966, 974), (41, 971, 981), (68, 970, 980), (86, 966, 976)],
           (23, 2.2), [971, 967, 962, 957, 952, 948, 945, 942, 940, 936, 931, 924,
                       916, 909, 904, 898, 878, 855, 844], rim=c.flat('#563420'), n=36)
    for p in c.P.parts:
        if p.name.startswith('boot') and 'sole' not in p.name:
            x, d, y = R.art(np.asarray(p.v))
            center = g.cx + np.sign(x-g.cx)*46.5
            x += (x-center)*.14*smoothstep(907, 844, y)
            p.v = R.P(np.stack([x, d, y], 1))


def build():
    c = Cast('farmerF', tex=int(os.environ.get('ECHO_TEX', 2048)), side=516)
    c.skin(SK, SD)
    c.body(chin=219, eye=154, hw=46, hd=0, sh=(592, -13, 276), el=(635, -8, 379),
           wr=(697, 21, 492), tip=(727, 32, 572), hip=(558, 547), knee=(558, -1, 714),
           ankle=(558, -9, 910), waist=429, crotch=574, nb=238, rarm=24, rleg=39, gait=.82)
    g = G(c)
    head(g)
    blouse(g)
    pony(g)
    skirt(g)
    boots(g)
    # 领口露出的皮肤和脖子连续，接缝处不描边。
    for part in c.P.parts:
        if part.name in ('chest_skin', 'neck'):
            part.line = 0
    limp(c.P.body)
    clean(c, 'chest_skin', 'blouse', 'lapel', 'collar', 'placket', 'roll', 'sleeve', 'arm', 'skirt', 'apron', 'calf', 'neck')
    return g.done()
