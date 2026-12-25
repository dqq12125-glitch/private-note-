# Kai。浅绿碎发、连帽衫、帆布双肩包、窄脚牛仔裤。
import os
import numpy as np
from kit import facehd
from kit.cast import Cast
from kit.base import rgb, smoothstep, F32, catmull
from kit.figure import arcpath, resample
from kit.locks import Hair
from people.scientist import G, clean
from people.fit_champ import limp

SKIN = '#ffdbbb'
CLOTH, SHADOW, SEAM = '#b1c89d', '#7f976f', '#47573d'
DENIM = '#52667a'


def portrait(c, eyes, chin, dx, profile, brow, ear, cy):
    # 两张正面都裁在下巴稍上方，按全身图补最后一小段弧线。
    # 从侧面头图提取鼻尖以下的轮廓，剔掉额前的刘海。
    load = facehd._load
    def read(path):
        name = os.path.basename(path)
        if name == c.id + '_s.png':
            a = load(os.path.join(facehd.DIR, c.id + '_h_s.png'))
            stop = int(brow[-1][0] * 2.048)
            y, x = np.ogrid[:stop, :2048]
            u = np.interp(y / 2.048, *zip(*brow)) * 2.048
            a[:stop][x > u] = 1
            a[:stop][(x <= u) & (x > u-136), :3] = c.SK
            return a
        a = load(path)
        if name != c.id + '.png':
            return a
        b = np.ones((chin+32, 2048, 4), a.dtype)
        b[:2020] = a[:2020]
        y, x = np.ogrid[2020:chin+32, :2048]
        w = np.interp(y, [2020, 2048, chin-15, chin-4, chin], [220, 173, 60, 30, 0])
        b[2020:][abs(x - np.mean(eyes, axis=0)[0]) < w, :3] = np.median(a[1990:2020, 980:1070, :3], (0, 1))
        return b
    facehd._load = read
    try:
        c.face_hd(eyes=eyes, chin=chin, dx=dx, s_eye=profile[0], s_chin=profile[1])
    finally:
        facehd._load = load
    c.ear_pts = [(.9*x, .9*y) for x, y in ear]
    c.egg(crown=68, hw=65, f=71, b=67, mid=131)
    c.ear_y = cy


def fringe(c, W, colors, front, rear, under, crown):
    # 前额两边分别量，后脑勺的碎发沿耳后对称。下层深色头发包住后颈。
    H = Hair(c, W, light=colors[0], dark=colors[1], ink=colors[2])
    # 两种浅发的绿通道都明显高于蓝通道，单靠明度会漏掉浅绿发。
    c.gold = True
    c.hair_hd((500, 103), fit=False, nape=c.chin-22,
              seeds={v: (c.cx + x, y) for v, (x, y) in zip('FSB', [(0, 104), (-14, 104), (0, 111)])})
    H.light = rgb(colors[0])
    for v, tone in c.hh.f.items():
        if not np.isfinite(tone).all():
            raise ValueError('头发取色失败 ' + v)
    edge = front + rear + [(-a, y, *o) for a, y, *o in rear[-2::-1]]
    E = [('t' if o else 'v', 'A', a, y, *o) for a, y, *o in edge]
    c.head(extra=[c.R.area('F', H.shadow(E)[0], '#d38d6b', alpha=.42, soft=.9, smooth=False)])
    c.ears(cy=c.ear_y, k=1.04, fwd=6)
    H.tuck(c.eye+18, c.chin-22)
    H.under(under, [('A', a, y) for a, y in [
        (40, 121), (47, c.eye-11), (56, c.eye+7), (65, c.eye-16), (73, c.eye-19),
        (90, c.eye-16), (101, c.eye+15), (109, c.eye+32), (117, c.chin-21),
        (124, c.chin-32), (129, c.chin-15), (136, c.chin-21), (143, c.chin-12),
        (150, c.chin-18), (157, c.chin-9), (166, c.chin-19), (174, c.chin-13)]], edge=5)
    H.mass(E, crown=crown, rows=16, bulge=2.6)
    return H


def head(c):
    portrait(c, ((785, 1445), (1312, 1445)), 2112, 26.7, (1380, 1964),
             [(0, 390), (365, 723), (504, 770), (608, 778), (672, 775), (698, 774)],
             [(438, 613), (414, 606), (392, 619), (377, 648), (375, 691), (392, 729),
              (423, 765), (452, 780), (471, 779), (482, 742), (469, 677)], 182)
    W = [(60, 9, 12, 12), (62, 23, 24, 24), (68, 41, 43, 41), (77, 54, 56, 55),
         (90, 67, 68, 66), (104, 75, 77, 73), (122, 80, 82, 78), (139, 81, 80, 78),
         (151, 80, 76, 76), (164, 77, 72, 71), (174, 72, 73, 65), (186, 62, 65, 56)]
    front = [(-39, 139), (-36, 158, -5), (-31, 134), (-28, 156, -5), (-19, 119),
             (9, 166, -5), (10, 132), (13, 154, -5), (15, 122), (29, 156, -6),
             (33, 140)]
    rear = [(40, 148), (59, 184, -6), (71, 155), (94, 179, 10), (99, 140),
            (119, 157, 7), (127, 143), (146, 161, 2), (151, 143), (168, 174, 1),
            (171, 151), (180, 172, 1)]
    under = [(100, 66, 69, 66), (136, 73, 75, 73), (157, 70, 66, 70),
             (177, 62, 61, 64), (192, 54, 56, 56), (208, 47, 50, 44), (230, 32, 37, 31)]
    H = fringe(c, W, ('#b8c88c', '#717d54', '#353d26'), front, rear, under, (3, 1))
    H.flick('sprout', [(10, 12, 72), (14, 9, 56), (6, 0, 48), (-13, -15, 45)], 14, 12)
    for s in (1, -1):
        H.flick('tuft', [(44*s, -5, 83), (66*s, -19, 94), (83*s, -38, 91+4*s)], 24, 19, soft=True)
        H.flick('wave', [(67*s, 1, 122), (77*s, -17, 141), (94*s, -40, 145)], 28, 21, soft=True)
        H.flick('nape', [(38*s, -24, 186), (45*s, -24, 207), (52*s, -25, 218)], 17, 13, low=True)
    H.flick('back', [(0, -54, 128), (0, -74, 141), (0, -94, 141)], 27, 18, (1, 0, 0))


def jeans(g, col, shade, shoe, dark, extra, end, toe):
    c, F, X = g.c, g.F, g.X
    # 浅色鞋、深色鞋都远离裤线，单独排除肤色，保留膝盖和脚踝处的折痕。
    def wash(x, d, y, n, color):
        return color*.78 + rgb(col)*.22
    mat = F.pic(col, shade, parts=('leg', 'pelvis'), tol=.21, no=(SKIN,), post=wash,
                side=lambda x, d, y: d, edge=2.2, mask=g.both([(531, 511), (598, 511),
                (597, 600), (534, 605)], v='B'))
    mat.layers += [
        g.R.line('F', g.q([(511, 519), (511, 543), (511, 572)]), shade, 1.4),
        g.R.line('F', g.q([(524, 521), (524, 552), (512, 561)]), shade, 1.25),
        g.R.line('F', g.q([(581, 526), (589, 548), (604, 561)]), shade, 1.4, both=True),
        g.R.area('F', g.q([(544, 727), (566, 747), (591, 746), (571, 773)]),
                 shade, alpha=.37, both=True)]
    leg = [(599, 560, 44, 1, 49), (624, 563, 43, 1, 48), (659, 568, 39, 0, 44),
           (694, 572, 35, 1, 41), (717, 574, 36, 0, 42), (727, 574, 35, -3, 41),
           (737, 575, 33, -5, 38), (748, 577, 32, -7, 38), (762, 579, 33, -9, 39),
           (789, 581, 34, -13, 40), (814, 583, 31, -16, 36), (837, 584, 29, -17, 34),
           (848, 585, 31, -17, 36), (857, 586, 34, -17, 38), (870, 586, 30, -17, 36),
           (880, 587, 32, -17, 37), (891, 587, 30, -17, 36), (end, 587, 29, -17, 35)]
    F.pants(mat, [(485, 78, 56, 54, 2.3), (510, 85, 59, 61, 2.4), (538, 89, 61, 63, 2.4),
                  (559, 91, 60, 61, 2.4), (580, 92, 55, 55, 2.3)],
            [(y, X(x), w+extra, d, h+extra, h+extra) for y, x, w, d, h in leg],
            582, end=9, sag=(841, 27))
    pocket = g.q([(540, 519), (589, 521), (591, 570), (566, 585), (539, 573)])
    F._bvh = {}
    F.patch('jeans_pocket', pocket, 1.9, ('pelvis', 'leg'), c.flat(col,
            g.R.line('B', pocket+[pocket[0]], shade, 1.4, both=True, smooth=False)),
            'pants', ang=180, grid=7, line=.32)
    g.T.sneaker((X(587), -17), 23, -52, 91, yb=981, col=shoe, dark=dark, white='#f2eee6',
                lace='#fff9ef', line='#383132', sole=14, wide=1.08, high=11, toe=toe, tongue=shoe)


def hands(g, x, d, y, dx, size):
    # 转动手掌让正面露出指缝，转角在腕骨收回。
    g.T.hand((g.X(x), d, y), (g.X(x+dx), d+13, 590), s=size, thin=1.04, splay=1.63, curl=.16)
    for p in g.c.P.parts:
        if not p.name.startswith(('hand', 'finger', 'thumb')):
            continue
        a, b, h = g.R.art(np.asarray(p.v))
        sign = np.sign(a-g.cx)
        u = abs(a-g.cx) - (x-511.5) - (h-y)*dx/(590-y)
        v = b-d-(h-y)*13/(590-y)
        t = .70*smoothstep(y-3, y+44, h)
        cs, sn = np.cos(t), np.sin(t)
        a += sign*((cs-1)*u-sn*v)
        b += sn*u+(cs-1)*v
        p.v = g.R.P(np.stack([a, b, h], 1))
        nx, nd, nz = np.asarray(p.n).T
        p.n = np.stack([cs*nx+sign*sn*nd, cs*nd-sign*sn*nx, nz], 1).astype(F32)


def hood(g):
    # 从交叠的前领沿肩头绕到背后，外缘和内衬合成一圈。
    c, F, R, cx = g.c, g.F, g.R, g.cx
    half = np.array([
        [(-2, 49, 293), (-2, 54, 289), (-2, 58, 288), (-2, 61, 292), (-2, 62, 298), (-2, 57, 300), (-2, 50, 299)],
        [(21, 35, 275), (19, 45, 271), (23, 51, 269), (34, 54, 272), (49, 51, 283), (38, 53, 290), (26, 47, 294)],
        [(34, 19, 259), (37, 27, 243), (52, 33, 236), (68, 34, 241), (84, 28, 262), (81, 23, 274), (51, 30, 279)],
        [(33, -5, 255), (39, -6, 234), (54, -6, 228), (69, -9, 234), (85, -13, 254), (86, -16, 268), (54, -14, 275)],
        [(26, -29, 247), (31, -35, 223), (46, -49, 221), (62, -58, 230), (78, -62, 251), (73, -65, 271), (49, -47, 283)],
        [(0, -35, 245), (0, -45, 217), (0, -64, 213), (0, -78, 219), (0, -96, 249), (0, -88, 290), (0, -60, 302)]
    ], float)
    full = np.concatenate([half, half[-2::-1]*[-1, 1, 1]]) + [cx, 0, 0]
    curves = np.stack([arcpath(full[:, k], 49) for k in range(7)], 1)
    rings = [resample(np.vstack([catmull(q, 54), q[:1]]), 29)[:-1] for q in curves]
    def folds(ctx, cur):
        u, v = ctx.uv.T
        k = abs(u-.5)*2
        line = np.exp(-((v-.64+.13*k)/.045)**2) * .87
        line += .94*np.exp(-((v-.43)/.019)**2) + .6*np.exp(-((v-.76+.10*k)/.026)**2)
        line += np.exp(-((u-.5)/.0022)**2)*.75
        line += .85*np.exp(-((v-.57+.09*k*k)/.014)**2)*smoothstep(.68, .3, k)
        a = np.clip(line+.86*smoothstep(.46, .33, v)+.58*smoothstep(.80, .94, v), 0, 1)
        return (cur+(rgb('#698260')-cur)*a[:, None]).astype(F32)
    F.add(R.loft('hood', rings, c.flat(CLOTH, folds), cap0=True, cap1=True, line=.5), 'chest')
    for sign, end in [(1, 355), (-1, 364)]:
        yy = np.linspace(287, end, 12)
        pts, _ = F.drop(('hood', 'jacket'), cx+sign*(23+2*np.sin((yy-287)/31)), yy)
        pts[:, 1] += 3
        F.strip('cord', pts, 5.2, 4.4, c.flat('#fff5da'), 'chest', n=18, both=False)
        g.T.blob('eyelet', pts[0]-[0, 1, 0], (4, 2, 4), c.flat(SEAM), 'chest')
        F.strip('tip', [pts[-1]+[0, 0, j] for j in (-1, 1, 11, 13)], 4, 4,
                c.flat('#e1cfab'), 'chest', n=7, both=False)


def sweatshirt(g):
    c, F, R = g.c, g.F, g.R
    section = [(242, 38, 31, 42, 2), (249, 61, 36, 48, 2), (260, 80, 42, 54, 2.1),
               (274, 94, 48, 59, 2.2), (297, 95, 57, 62, 2.25), (330, 92, 64, 65, 2.3),
               (376, 90, 70, 64, 2.3), (424, 88, 74, 64, 2.3), (459, 95, 79, 68, 2.4),
               (494, 101, 82, 73, 2.4), (506, 99, 80, 72, 2.4), (519, 92, 74, 69, 2.4),
               (545, 91, 73, 68, 2.4)]
    mask = g.both([(554, 240), (614, 240), (617, 453), (580, 453)])
    mask += [('F', g.q([(420, 228), (611, 228), (611, 301), (420, 301)])),
             ('F', g.q([(423, 429), (599, 429), (599, 520), (423, 520)]))]
    mask += g.both([(526, 278), (547, 278), (547, 380), (526, 380)])
    m = F.pic(CLOTH, SHADOW, parts=('jacket',), no=('#e7ca91', SKIN, DENIM), mask=mask, tol=.15)
    tilt = lambda d, y: smoothstep(475, 536, y)*(np.interp(d, [-70, 0, 76], [-1, -9, 4]))
    F.coat('jacket', section, m, 242, 523, mode='coat', tilt=tilt,
           open=[(242, 34), (261, 31), (277, 16), (297, 0), (523, 0)], lining=SHADOW)
    c.neck(r=22, chest=41, to=308, up=42)
    F.front('tee', c.flat('#fff7e8', R.line('F', g.q([(481, 270), (511, 277), (542, 270)]),
                        '#ab9d82', 1.25)), [(269, 6, 6), (272, 5, 5), (285, 6, 0), (305, 7, 0)], follow=True)
    g.T.girdle('hem', c.flat('#9fb98c', R.band('u', .16, .21, '#6d825e', soft=.018)), lambda x, d: 531 + tilt(d, 534), 13.7, mode='coat')
    hood(g)
    bag = g.q([(458, 435), (564, 435), (573, 462), (591, 489), (586, 516),
               (512, 522), (438, 516), (432, 489), (451, 461)])
    seam = R.line('F', g.q([(558, 440), (567, 466), (584, 493), (582, 513)]), SEAM, 1.4, both=True)
    F.patch('pouch', bag, 3, ('jacket',), c.flat(CLOTH, seam, R.line('F', bag+[bag[0]], SEAM, 1.0, smooth=False, alpha=.75),
            R.area('F', g.q([(469, 483), (505, 488), (548, 477), (511, 495)]), SHADOW, alpha=.44)),
            'coat', grid=8, puff=2.3, line=.46)
    st = [((582, 268), (584, 310), -11, 19), ((604, 275), (591, 338), -12, 32),
          ((620, 295), (600, 366), -13, 37), ((637, 337), (603, 385), -12, 38),
          ((654, 380), (612, 418), -10, 38), ((666, 395), (618, 430), -7, 39),
          ((670, 409), (621, 441), -4, 36), ((690, 444), (635, 469), 5, 36),
          ((705, 465), (646, 494), 13, 36), ((704, 481), (655, 505), 17, 30),
          ((703, 488), (663, 510), 19, 23)]
    F.tube('sleeve', g.S(st), F.pic(CLOTH, SHADOW, parts=('sleeve',), tol=.14, mask=mask),
           'sleeve', rows=34, n=30, cap0=True, cap1=True)
    F.tube('cuff', g.S([((699, 480), (661, 501), 17, 21), ((704, 484), (662, 505), 18, 25),
           ((713, 502), (673, 524), 23, 24), ((707, 502), (678, 518), 23, 18)]),
           c.flat('#a6bf90'), 'arm', cap1=True)
    hands(g, 692, 23, 510, 36, .89)


def pack(g):
    c, F, T, X, cx = g.c, g.F, g.T, g.X, g.cx
    sand, leather, buckle = '#d5af7b', '#885b3c', '#604432'
    # 沿用帆布包的袋身、侧袋和提手。翻盖按原画改为单扣，下袋改拉链。
    start = len(c.P.parts)
    T.backpack(k=(.916, .94, .8), y0=93, BAG=sand, DBAG='#a27652', LEA=leather)
    skip = ('bag_strap', 'bag_keeper', 'bag_buckle', 'pocket_lid', 'pocket_strap',
            'pocket_keeper', 'pocket_buckle', 'side_strap', 'side_clip')
    c.P.parts[start:] = [p for p in c.P.parts[start:] if not p.name.startswith(skip)]
    T.strap('latch', [(cx, -144, 360), (cx, -147, 376), (cx, -144, 392), (cx, -141, 402)],
            14, 4, leather, 'chest', (0, -1, 0), tip=4)
    T.frame('buckle', (cx, -148.5, 385), (1, 0, 0), (0, 0, -1), 9, 7, 2, buckle, 'chest')
    F.strip('zip', [(cx+x, -162+.0016*x*x, 436-.001*x*x) for x in range(-52, 53, 13)],
            3, 2.8, c.flat(buckle), 'chest', both=False, out=(0, -1, 0))
    T.frame('pull', (cx+43, -162, 443), (1, 0, 0), (0, 0, -1), 2.3, 6.5, 1.35, '#edce95', 'chest', bar=False)
    # 帆布包盖沿折边压线。
    for p in c.P.parts[start:]:
        if p.name == 'bag_lid':
            p.skin.layers.append(g.R.line('B', [(cx+x, y) for x, y in [
                (64, 328), (65, 357), (54, 373), (24, 381), (0, 382)]],
                '#825c3c', 1.5, both=True))
    T.pads([(X(x), d, y) for x, d, y in [(550, -77, 319), (558, -68, 294), (563, -52, 271),
            (570, -33, 260), (572, -12, 259), (577, 11, 262)]],
           g.q([(584, 277), (588, 296), (590, 317), (592, 336), (592, 351), (592, 364)]),
           [19, 20, 23, 25, 26, 27, 29, 29, 28, 27, 25, 18],
           [(357, 59, 4), (373, 61, 4), (395, 68, 4), (414, 81, 4), (429, 101, 4),
            (446, 118, 5), (462, 134, 8), (468, 143, 12)], [11]*8, col='#e9cd8d',
           tcol='#b38c5d', lea=leather, clip=(X(591), 354, X(591), 373), off=4)


def build():
    c = Cast('kai', tex=int(os.environ.get('ECHO_TEX', 2048)), side=548)
    c.skin(SKIN, '#e3a483')
    c.body(chin=239, eye=171, hw=49, hd=-2, sh=(604, -12, 296), el=(641, -7, 401),
           wr=(692, 23, 510), tip=(733, 36, 588), hip=(559, 576), knee=(574, 0, 723),
           ankle=(587, -17, 911), waist=450, crotch=582, nb=254, rarm=29, rleg=42)
    g = G(c)
    head(c)
    sweatshirt(g)
    pack(g)
    jeans(g, DENIM, '#343e52', '#e3ded5', '#b9afa5', 0, 907, .72)
    limp(c.P.body)
    clean(c, 'neck', 'hood', 'sleeve', 'jacket', 'pelvis', 'leg', 'boot', 'pouch', 'hem', 'bag')
    return g.done()
