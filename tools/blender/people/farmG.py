# 绿帽农夫。照正面的眉眼、胡茬和下颌量，胸前只留门襟，后腰两只贴袋。
import os
import numpy as np
from kit.cast import Cast
from kit.base import smoothstep
from kit.locks import Hair
from people.scientist import G, clean, armseam, revers, vshirt
from people.fit_champ import limp

SK, SD = '#efbc96', '#d69573'
RUST, DEEP, INK = '#ce804e', '#a85834', '#643522'
JEAN, DARK, LINE = '#566878', '#37475a', '#263345'


def beard(c):
    # 原图细胡茬在脸的边缘，投影到侧面会被淡掉，沿下颌弧线补短线。
    def draw(ctx, cur):
        x, d, y = c.R.art(ctx.pos)
        u = np.abs(x-c.cx)
        bottom = np.interp(u, [0, 9, 17, 26, 32, 37, 41, 45, 48],
                           [204, 203, 198, 191, 185, 179, 169, 151, 141])
        z = bottom-y
        active = smoothstep(-2, 1, z)*smoothstep(16, 7, z)*smoothstep(10, 29, d)
        a = u*.92 + (60-d)*.69 + .18*z
        frac = (a/3.5)%1
        k = smoothstep(.26, .04, np.abs(frac-.5))*smoothstep(9, 3, z-2*np.sin(np.floor(a/3.5)*5))
        return cur*(1-(active*(.055+.35*k))[:, None])
    return draw


def head(g):
    c, F, T = g.c, g.F, g.T
    c.face_hd(eyes=((796, 1103), (1251, 1103)), chin=1846, dx=22.5, s_eye=1143, s_chin=1829)
    c.egg(crown=57, hw=48, f=54, b=53, mid=121)
    c.ear_pts = [(u*.9, v*.9) for u, v in [
        (371, 491), (348, 496), (328, 520), (319, 552), (324, 590), (355, 637),
        (383, 670), (407, 680), (430, 671), (442, 646), (442, 593), (428, 543), (402, 507)]]
    rows = [(83, 47, 51, 51), (105, 52, 56, 58), (117, 52, 55, 58),
            (131, 51, 54, 56), (146, 48, 53, 53), (156, 45, 50, 50),
            (167, 41, 48, 45), (176, 36, 46, 40), (182, 32, 44, 35)]
    hair = Hair(c, rows, light='#654d3f', dark='#453229', ink='#2c1f1c')
    # 帽檐以下一圈短头发，后脑有参差的剪口。
    c.hair_hd((463, 120), fit=False, nape=173, seeds={'F': (465, 121), 'S': (494, 138), 'B': (511, 140)},
              sub={v: [[(360, 0), (680, 0), (680, h), (360, h)]] for v, h in [('F', 112), ('S', 121), ('B', 121)]})
    c.head(extra=[beard(c), hair.sideburn([(551, 396), (535, 474), (483, 542), (473, 593),
                                 (446, 597), (429, 530), (397, 495), (339, 521), (315, 387)]),
                  c.R.area('F', g.q([(452, 80), (570, 80), (561, 127), (534, 117),
                                    (511, 116), (491, 117), (462, 125)]), '#a75a36', alpha=.27, soft=2)])
    c.ears(cy=145, k=.83, fwd=10)
    hair.tuck(131, 165, amt=9)
    # 额头在帽圈以内逐行收住，帽冠往后倾，顶部还要给帽扣留余量。
    for part in c.P.parts:
        if part.name not in ('face', 'brow'):
            continue
        x, d, y = c.R.art(np.asarray(part.v))
        t = smoothstep(112, 87, y)
        y = np.where(y < 88, 88 + (y-88)*.24, y)
        d = d*(1-.37*t)-5*t
        x = c.cx+(x-c.cx)*(1-.27*t)
        part.v = c.R.P(np.stack([x, d, y], 1))

    edge = [(0, 88), (32, 93), (56, 107), (67, 120), (74, 125, 1), (80, 122),
            (87, 131), (96, 127), (107, 136), (114, 153), (121, 162, .4), (128, 165),
            (136, 170, .6), (143, 166), (150, 170, .5), (157, 166), (164, 169, .4),
            (171, 165), (180, 167, .2)]
    E = [('t' if o else 'v', 'A', a, y, *o) for a, y, *o in edge]
    hair.mass(E + [(k, v, -a, y, *o) for k, v, a, y, *o in E[-2:0:-1]], rows=10, low=4)
    T.cap((1, 112), [(0, 55, 65, 63), (8, 55, 65, 63), (23, 54, 63, 62),
                      (38, 50, 57, 58), (49, 44, 50, 51), (59, 32, 36, 38), (66, 14, 16, 17)],
          68, th=10, brim=(43, 96, 115), col='#70865c', dark='#496143', ink='#24311f',
          back=(21, 27), hair='#624c40', a=74, bw=.92, eyes=False, puff=.85, bh=(1, 9), arch=1.8)


def cuffs(g, st, fold, arm, shirt, cuff, skin, shadow, wrist, tip, size, curl):
    # 袖口卷边压在小臂上，接腕的一圈不描线。
    F, c, R, X = g.F, g.c, g.R, g.X
    F.tube('sleeve', g.S(st), shirt, 'sleeve', n=30, rows=27, cap0=True, cap1=True)
    F.tube('roll', g.S(fold), cuff, 'arm', n=32, rows=15, cap0=True, cap1=True)
    arm_mat = F.pic(skin, shadow, parts=('arm',), views='F', tol=.14, edge=3.2)
    F.tube('arm', g.S(arm), arm_mat, 'arm', n=24, rows=15, cap1=True)
    g.T.hand((X(wrist[0]), *wrist[1:]), (X(tip[0]), *tip[1:]), s=size, sk=skin,
             dark=shadow, curl=curl, thin=.96, splay=1.2)
    h = wrist[2]
    for p in c.P.parts:
        if p.name.startswith(('hand', 'thumb', 'finger')):
            x, d, y = R.art(np.asarray(p.v))
            sign = np.sign(x-g.cx)
            t = (y-h)/(tip[2]-h)
            u = np.abs(x-g.cx)-(X(wrist[0])-g.cx)-(tip[0]-wrist[0])*t
            v = d-wrist[1]-(tip[1]-wrist[1])*t
            a = .71*smoothstep(h, h+51, y)
            cs, sn = np.cos(a), np.sin(a)
            x += sign*((cs-1)*u-sn*v)
            d += sn*u+(cs-1)*v
            p.v = R.P(np.stack([x, d, y], 1))
            nx, nd, nz = np.asarray(p.n).T
            p.n = np.stack([cs*nx+sign*sn*nd, cs*nd-sign*sn*nx, nz], 1).astype(np.float32)
        if p.name.startswith(('arm', 'hand')):
            y = R.art(np.asarray(p.v))[2]
            p.line = p.line * (smoothstep(h-3, h-13, y) if p.name.startswith('arm') else smoothstep(h+6, h+16, y))


def shirt(g):
    c, F, R, X = g.c, g.F, g.R, g.X
    rows = [(203, 36, 36, 50, 2), (213, 56, 42, 64, 2), (225, 83, 48, 71, 2.1),
            (237, 106, 53, 77, 2.1), (251, 115, 57, 81, 2.2), (271, 115, 62, 84, 2.2),
            (303, 108, 69, 87, 2.3), (339, 103, 75, 83, 2.3), (380, 95, 78, 76, 2.3),
            (407, 91, 80, 76, 2.3), (432, 97, 85, 82, 2.4), (442, 97, 84, 79, 2.4),
            (454, 90, 78, 74, 2.4), (465, 85, 71, 68, 2.4), (477, 83, 68, 66, 2.4)]
    g.top(rows)
    mask = [('F', g.q([(497, 202), (526, 202), (526, 478), (497, 478)])),
            ('F', g.q([(440, 180), (582, 180), (582, 258), (440, 258)]))]
    m = F.pic(RUST, DEEP, parts=('shirt',), views='FB', mask=mask, edge=2.2, tol=.17, no=(SK, JEAN))
    m.layers.append(R.line('B', g.q([(411, 265), (456, 258), (512, 254), (568, 258), (612, 265)]), INK, 1.2))
    F.coat('shirt', rows, m, 203, 477, rows=35, n=60, lip=4, lining=DEEP,
           open=[(203, 27), (222, 31), (242, 25), (263, 13), (284, .6), (478, .4)],
           tilt=lambda d, y: smoothstep(265, 203, y)*np.interp(d, [-70, -20, 30], [-15, -6, 7])
           + smoothstep(401, 465, y)*smoothstep(50, -66, d)*-12)
    c.neck(r=29, to=285, up=43, chest=42)
    # V 领里的皮肤向前补到两侧领根。
    vshirt(g, [(215, 14), (234, 9), (254, 11), (275, 13)], [(0, 220), (21, 223), (36, 234)],
           272, c.flat(SK, R.line('F', g.q([(519, 246), (530, 241), (541, 240)]), '#b27353', 1.1, both=True)),
           half=36, name='chest_skin')
    vshirt(g, [(228, 9), (298, 6)], [(0, 252), (16, 249), (31, 240), (40, 236)], 299,
           c.flat('#eee2c8', R.band('y', 249, 251, '#b2987d')), half=40, name='vest')
    revers(g, [[(539, 45, 247), (541, 46, 239), (546, 47, 234), (560, 42, 244), (575, 39, 255)],
               [(544, 33, 231), (545, 35, 214), (547, 34, 206), (558, 32, 216), (568, 30, 235)],
               [(547, 8, 222), (547, 8, 201), (549, 8, 192), (559, 8, 204), (566, 7, 222)],
               [(544, -25, 217), (544, -27, 193), (545, -28, 184), (553, -34, 195), (562, -41, 212)],
               [(531, -43, 207), (531, -44, 184), (532, -46, 178), (535, -49, 185), (540, -56, 201)],
               [(511.5, -48, 204), (511.5, -49, 181), (511.5, -51, 175), (511.5, -54, 184), (511.5, -60, 198)]],
           RUST, DEEP, ink=INK, n=47)
    F._bvh = {}
    # 领角下面两片翻折，门襟连续压到裤腰。
    F.patch('lapel', g.q([(513, 285), (542, 238), (555, 238), (542, 247), (546, 258)]),
            2.7, ('shirt',), c.flat('#bb6c40', R.line('F', g.q([(515, 281), (546, 258), (542, 247)]), INK, 1.4, both=True)), 'chest', grid=4, rnd=1.1)
    pl = [(504, 297), (509, 284), (520, 276), (520, 465), (504, 465)]
    F.patch('placket', g.q(pl), 1.6, ('shirt',), c.flat(RUST, R.line('F', g.q([(504, 465), (504, 297), (509, 284), (520, 276)]), INK, 1.7, taper=.03),
                    R.line('F', g.q([(520, 292), (520, 462)]), INK, 1, alpha=.65)),
            'torso', both=False, grid=7, rnd=1.5)
    F._bvh = {}
    for i, y in enumerate([299, 347, 395, 439]):
        g.button('stud%d' % i, X(513), y, ('placket',), r=4.5, t=3.4, col='#f1b679', dark=INK)
    st = [((607, 236), (607, 289), -16, 23), ((626, 243), (608, 312), -17, 34),
          ((638, 255), (606, 332), -18, 40), ((648, 278), (604, 345), -18, 42),
          ((656, 307), (603, 361), -17, 42), ((665, 324), (604, 369), -16, 41),
          ((668, 345), (609, 383), -14, 39), ((682, 366), (611, 394), -12, 42),
          ((679, 379), (618, 412), -10, 37), ((681, 392), (623, 421), -9, 35)]
    roll = [((676, 383), (617, 412), -11, 34), ((685, 385), (618, 416), -10, 40),
            ((687, 394), (622, 424), -9, 41), ((693, 409), (626, 438), -6, 42),
            ((689, 422), (634, 444), -3, 38), ((681, 420), (639, 440), -2, 31)]
    arm = [((683, 411), (632, 434), -6, 28), ((688, 425), (636, 447), -2, 30),
           ((692, 444), (646, 464), 3, 29), ((696, 475), (657, 486), 10, 24),
           ((699, 495), (664, 503), 15, 20), ((700, 511), (667, 515), 19, 18), ((696, 521), (670, 524), 20, 15),
           ((694, 530), (672, 531), 21, 12)]
    sm = F.pic(RUST, DEEP, parts=('sleeve',), views='FB', edge=2, tol=.16, no=(SK, JEAN))
    sm.layers.append(armseam(g, INK, y1=339))
    cm = F.pic('#d78c59', DEEP, parts=('roll',), views='FB', tol=.15, no=(SK,), edge=2)
    cuffs(g, st, roll, arm, sm, cm, SK, SD, (683, 19, 514), (690, 27, 605), 1.04, .36)


def jeans(g):
    c, F, T, R, X = g.c, g.F, g.T, g.R, g.X
    pelvis = [(447, 84, 70, 71, 2.3), (471, 87, 74, 75, 2.4), (493, 93, 76, 79, 2.4),
              (521, 97, 75, 82, 2.4), (548, 100, 73, 79, 2.4), (576, 102, 69, 70, 2.4)]
    legs = [(605, 565, 51, 1, 61), (627, 567, 50, 0, 58), (660, 569, 47, 0, 55),
            (695, 571, 43, 0, 52), (717, 573, 45, -2, 54), (732, 574, 43, -4, 53),
            (746, 575, 40, -8, 50), (778, 577, 43, -15, 52), (797, 578, 44, -19, 52),
            (826, 579, 40, -20, 48), (848, 580, 37, -20, 46), (866, 582, 41, -19, 48),
            (884, 583, 38, -20, 46), (902, 585, 39, -21, 46), (909, 585, 38, -21, 47), (920, 585, 37, -21, 46)]
    m = F.pic(JEAN, DARK, parts=('pelvis', 'leg'), tol=.19, edge=2.5, no=(RUST, SK, '#80593c'),
              mask=g.both([(533, 491), (619, 491), (619, 575), (533, 575)]) +
              [('F', g.q([(480, 480), (545, 480), (545, 588), (480, 588)])),
               ('B', g.q([(400, 491), (625, 491), (625, 573), (400, 573)]))])
    m.layers.extend([R.line('F', g.q([(524, 480), (524, 545), (519, 553), (512, 557)]), LINE, 1.25),
                     R.line('B', g.q([(512, 462), (512, 575)]), LINE, 1.2)])
    F.pants(m, pelvis, [(y, X(x), w, d, r, r) for y, x, w, d, r in legs], 592, end=5, sag=(865, 11))
    g.top(pelvis)
    T.girdle('waist', c.flat('#495a6a', R.band('u', .78, .83, LINE)), lambda x, d: 465 + .14*d, 21, t=3.8)
    F._bvh = {}
    g.button('jean_button', X(514), 476, ('waist',), r=5, t=2.4, col='#76838a', dark=LINE, mode='hips')
    for a, x in [(0, 561), (180, 587), (180, 511.5)]:
        F.patch('loop', g.q([(x-5, 444 if a else 461), (x+4, 444 if a else 461),
                             (x+4, 468 if a else 488), (x-5, 468 if a else 488)]),
                2.4, ('waist', 'pelvis', 'shirt'), c.flat('#596e7e'), 'hips', ang=a, grid=4, both=x>520)
    pocket = [(540, 504), (598, 498), (601, 548), (574, 568), (545, 555)]
    sm = c.flat('#506474', R.line('B', g.q([(545, 509), (594, 504), (596, 546),
                     (574, 562), (550, 552), (545, 509)]), LINE, 1.25, both=True, smooth=False))
    F.patch('pocket', g.q(pocket), 2.5, ('pelvis',), sm, 'pants', ang=180, rnd=2, grid=5, puff=1)
    F.patch('slant', g.q([(575, 481), (581, 480), (589, 499), (607, 522), (606, 532), (584, 505)]),
            2, ('pelvis',), c.flat('#46586b'), 'pants', rnd=1.6, grid=4)
    T.workboot((X(585), -21), turn=29, shift=9, w=27, cuffs=False, up=884, ey=(914, 936),
               col='#886346', dark='#603f2c', lace='#493023', sole='#4b3828', ink='#392417')


def build():
    c = Cast('farmG', tex=int(os.environ.get('ECHO_TEX', 2048)), side=492)
    c.skin(SK, SD)
    c.body(chin=204, eye=132, hw=45, hd=3, sh=(617, -16, 266), el=(650, -9, 402),
           wr=(683, 19, 514), tip=(682, 27, 605), hip=(564, 566), knee=(573, -2, 720),
           ankle=(585, -21, 911), waist=464, crotch=592, nb=222, rarm=31, rleg=47)
    g = G(c)
    head(g)
    shirt(g)
    jeans(g)
    # 领口露出的皮肤和脖子连续，接缝处不描边。
    for part in c.P.parts:
        if part.name in ('chest_skin', 'neck'):
            part.line = 0
    limp(c.P.body)
    clean(c, 'chest_skin', 'shirt', 'placket', 'lapel', 'collar', 'sleeve', 'roll', 'arm', 'waist', 'leg', 'pelvis', 'neck')
    return g.done()
