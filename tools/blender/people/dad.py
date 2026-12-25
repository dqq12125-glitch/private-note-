# 爸爸。按正面保留浅胡茬、宽下颌和双排扣，帽冠及肩章按侧面量。
import os
import numpy as np
from kit import facehd
from kit.base import rgb, smoothstep, F32
from kit.cast import Cast
from kit.locks import Hair
from people.scientist import G, clean, armseam, vshirt
from people.fit_champ import Tails, limp, derby
from people.guard import peakcap

BLUE, DARK, INK = '#344563', '#23314c', '#171e30'
GOLD, BRASS, WHITE = '#dbbe85', '#846039', '#fffaf1'
SKIN, PANTS = '#f6c5a3', '#292f40'


def head(g):
    c, R, F = g.c, g.R, g.F
    load = facehd._load

    def profile(path):
        if os.path.basename(path) != 'dad_s.png':
            return load(path)
        a = load(os.path.join(facehd.DIR, 'dad_h_s.png'))
        y, x = np.ogrid[:1150, :2048]
        edge = np.interp(y, [0, 690, 940, 1050, 1110, 1150], [1300, 1520, 1590, 1610, 1606, 1590])
        a[:1150][x > edge] = 1
        a[:1150][(x <= edge) & (x > edge-165), :3] = rgb(SKIN)
        return a

    facehd._load = profile
    try:
        c.face_hd(eyes=((798, 1221), (1266, 1221)), chin=1968, dx=22.9, s_eye=1190, s_chin=1900)
    finally:
        facehd._load = load
    jaw = [(80, 46), (120, 47), (144, 45), (165, 42), (183, 39.8), (192, 36),
           (202, 27), (212, 17), (215, 11), (217, 2)]
    c._rows = [(y, np.interp(y, *np.array(jaw).T), f-4*smoothstep(180, 210, y), b, sq, bump, sg)
               for y, w, f, b, sq, bump, sg in c._rows]
    # 浅胡须在肤色分区外，取样范围按鬓角与下颌逐行圈定。
    fh = c.fh
    y, x = np.ogrid[:fh.A.shape[0], :fh.A.shape[1]]
    w = np.interp(y, [360, 430, 510, 610, 690, 765, 832, 911, 960, 980],
                  [143, 189, 204, 216, 211, 191, 176, 110, 59, 9])
    fh.m = (abs(x-fh.cu) < w) & (y > 362) & (y < 979)
    fh.col = np.median(fh.A[fh.m], 0)
    c._face = facehd.paint(c, fh)
    c.ear_pts = [(x*2.25, y*2.25) for x, y in [(165, 211), (154, 216), (146, 232), (147, 249),
                 (158, 268), (176, 281), (186, 274), (185, 251), (180, 224)]]
    c.egg(crown=65, hw=52, f=58, b=58, mid=116)
    h = Hair(c, [(85, 47, 48, 49), (104, 55, 58, 59), (123, 56, 58, 60),
                 (136, 55, 55, 59), (149, 51, 52, 56), (161, 44, 47, 50),
                 (176, 36, 45, 43), (185, 31, 41, 40)], light='#604d43', dark='#42312b', ink='#241c1a')
    def point(v, x, y):
        u, t = h.xy(v, x, y)
        return c.cx+u, t
    c.hair_hd((458, 133), fit=False, nape=180,
              sub={v: [[point(v, u, y) for u, y in [(0, a), (500, b), (1000, d), (1100, 0), (-100, 0)]]]
                   for v, a, b, d in [('F', 433, 499, 433), ('S', 528, 445, 414), ('B', 455, 528, 455)]},
              seeds={v: point(v, x, y) for v, x, y in [('F', 251, 526), ('S', 293, 620), ('B', 500, 644)]})
    h.light = rgb('#604d43')
    c.head(extra=[h.sideburn([(574, 421), (522, 533), (512, 583), (469, 559), (393, 501)])])
    c.ears(cy=155, k=.97, fwd=9)
    h.tuck(141, 176, amt=10)
    edge = [(0, 98), (36, 102), (55, 112), (66, 146, -1.5), (76, 134), (88, 136),
            (101, 142), (113, 166), (125, 178, 1), (139, 173), (148, 178, 1),
            (158, 174), (166, 176, 1), (180, 174)]
    h.mass([('t' if o else 'v', 'A', a, y, *o) for a, y, *o in edge + [(-a, y, *o) for a, y, *o in edge[-2:0:-1]]],
           crown=(0, 0), rows=12, low=4)


def hat(g):
    c, F, R, cx = g.c, g.F, g.R, g.cx
    start = len(c.P.parts)
    peakcap(c, F, g.T, D0=1, BW=57, BL=62)
    # 帽顶比守卫窄，压低前沿，帽墙和帽带是藏蓝与黄铜色。
    for p in c.P.parts[start:]:
        x, d, y = R.art(np.array(p.v))
        if p.name == 'cap_strap':
            p.skin = c.flat('#c6a56e')
            y += 3.5*smoothstep(40, 60, d)
        if p.name == 'cap_band':
            p.skin = c.flat('#252d41')
        if p.name == 'cap_crown':
            p.skin.layers.append(lambda ctx, cur: (cur*[.66, .65, .68]).astype(F32))
            x = cx+(x-cx)*.88
            d *= .94
            # 侧面帽顶前端是圆弧，和帽墙之间有一段缓坡。
            y += 5*smoothstep(72, 44, y) - 3
            d -= 5*smoothstep(74, 42, y)
            y += 4*smoothstep(47, 68, d)*smoothstep(63, 47, y)
            y -= 2*smoothstep(52, 22, d)*smoothstep(80, 52, y)
        if p.name == 'cap_visor':
            y -= 2.6*smoothstep(40, 88, d)
        p.v = R.P(np.stack([x, d, y-7], 1))
    c.P.parts[:] = [p for p in c.P.parts if p.name != 'cap_star']
    # 圆形帽徽有卷边、菱盾和两侧麦穗。
    n = np.linspace(0, 2*np.pi, 32, endpoint=False)
    def ring(r, lift):
        h = -r*np.cos(n)
        return np.stack([cx+r*np.sin(n), 68-.29*h+lift, 76+h], 1)
    F.add(R.loft('medal', [ring(r, v) for r, v in [(13, -6), (15, 1), (14, 3), (12, 4), (11, 2.5), (6, 3)]],
                 c.flat(GOLD), cap1=True, line=.4), 'head')
    F.strip('wreath', [(cx+11, 74, 70), (cx+11, 72, 76), (cx+8, 71, 82), (cx+1, 70, 86)],
            2.5, 2, c.flat('#ac8346'), 'head', n=10, line=.19)
    F.strip('shield', [(cx, 77, 65), (cx+7, 74, 74), (cx+5, 73, 78), (cx, 72, 82)],
            2, 2, c.flat('#ffe09b'), 'head', n=10, line=.22)


def jacket(g):
    c, F, R, X = g.c, g.F, g.R, g.X
    T = [(212, 38, 41, 45, 2), (224, 57, 47, 57, 2.1), (236, 88, 51, 65, 2.2),
         (249, 112, 55, 72, 2.2), (267, 111, 60, 78, 2.25), (293, 105, 69, 83, 2.3),
         (331, 100, 78, 81, 2.35), (375, 94, 79, 73, 2.35), (414, 90, 77, 69, 2.35),
         (437, 92, 78, 70, 2.35), (470, 98, 80, 75, 2.35), (515, 104, 83, 82, 2.35),
         (556, 107, 85, 86, 2.4)]
    g.top(T)
    c.neck(r=30, up=52, chest=38, to=290)
    mask = [('F', g.q([(427, 188), (595, 188), (605, 349), (480, 387), (461, 581), (451, 372)]))]
    mask += g.both([(564, 448), (623, 448), (623, 497), (564, 497)])
    mask += g.both([(530, 364), (554, 364), (554, 498), (530, 498)])
    def navy():
        return F.pic(BLUE, DARK, tol=.14, edge=2, no=(GOLD, WHITE, SKIN), mask=mask)
    opening = [(212, 34), (240, 40), (267, 32), (300, 17), (318, 0), (435, 0)]
    F.coat('jacket', T, navy(), 212, 443, open=opening, lining=DARK, mode='coat', rows=32, n=58,
           tilt=lambda d, y: -20*smoothstep(250, 212, y)*smoothstep(12, -40, d), under=False)
    tails = Tails(g, T, [(411, 0), (584, 0)], [(422, 0), (486, 0), (563, 9)],
                  lambda d, y: smoothstep(453, 556, y)*np.interp(d, [-85, 0, 85], [6, -1, 19]), n=32)
    tails.build('skirt', navy(), np.linspace(439, 556, 15), DARK, inner=6)
    # 领座绕过肩膀直到背后，后领露出一圈白布。
    a = np.radians(np.linspace(50, 310, 43))
    def stand(k, o):
        return np.stack([g.cx+(34+13*k+o)*np.sin(a), (42+14*k+o)*np.cos(a)-4,
                         205+11*np.cos(a)+31*k], 1)
    for name, col, hi, lo, off in [('whiteband', WHITE, -.19, .63, 1), ('blueband', BLUE, .01, 1, 3)]:
        F.add(R.loft(name, [stand(t, off+j) for t, j in [(lo, -6), (hi, -6), (hi, 0), (lo, 1)]],
                     c.flat(col), closed=False, line=.36), 'chest')
    # 白衬衫、翻领和两片交叉的驳头各有厚度，金线沿驳头外侧镶嵌。
    vshirt(g, [(210, 6), (270, 6), (340, 6)], [(0, 265), (12, 243), (22, 216), (37, 211), (55, 225)],
           335, c.flat(WHITE, R.line('F', g.q([(507, 269), (508, 320)]), '#ac998b', 1.3)), half=55)
    def on(x, y, lift):
        return X(x), float(c.at(X(x), y))+lift, y
    def fold(name, pts, col, lift, both=False, trim=True):
        rings, border = [], []
        for x, u, y in pts:
            a = np.linspace(0, 1, 9)
            row = [on(x+(u-x)*k, y, lift+2*np.sin(np.pi*k)) for k in a]
            rings.append(np.vstack([row, np.array(row[::-1])-[0, 4, 0]]))
            border.append(on(u, y, lift+1))
        F.add(R.loft(name, rings, c.flat(col), cap0=True, cap1=True, line=.38), 'chest', both=both)
        if trim:
            F.strip(name+'_trim', border, 3.5, 2.6, c.flat('#d2b77f'), 'chest', both=both, n=24, line=.33)
    fold('shirtcollar', [(537, 548, 211), (533, 552, 220), (524, 551, 237),
                         (534, 549, 246), (541, 543, 259)], WHITE, 2, True, False)
    fold('upper', [(544, 549, 209), (548, 559, 220), (549, 574, 241), (543, 583, 260),
                   (542, 554, 264)], BLUE, 3, True)
    fold('underlap', [(477, 472, 264), (485, 442, 280), (495, 458, 301), (510, 480, 321),
                       (516, 494, 332), (510, 508, 337)], BLUE, 3)
    fold('lapel', [(546, 551, 264), (537, 583, 280), (524, 568, 300), (506, 546, 320),
                   (488, 518, 342), (471, 477, 370), (470, 471, 375)], BLUE, 6)
    F.strip('binding', [on(471, y, 2) for y in [372, 386, 425, 450, 483, 514, 543, 571]],
            3.8, 3, c.flat(GOLD), 'coat', both=False, line=.33)
    F._bvh = {}
    g.button('pearl', g.cx, 278, ('shirt',), 3.2, 2.5, '#ded6c9', '#8c8075', 'chest')
    for i, y in enumerate((383, 433, 482)):
        g.button('stud'+str(i), X(541), y, ('jacket', 'skirt'), 6.2, 3.9, GOLD, BRASS, 'coat', both=True)
        p, n = g.seat('boss', X(541), y, ('jacket', 'skirt'), 4)
        g.T.blob('boss%d' % i, p, (2.8, 1.1, 2.8), c.flat('#bc9656'), 'coat', both=True, n=9, line=.2)
    F.patch('welt', g.q([(554, 320), (595, 319), (595, 329), (554, 330)]), 2.5, ('jacket',),
            c.flat('#293956'), 'chest', both=False, grid=5)
    flap = [(573, 466), (602, 460), (608, 480), (577, 488)]
    F.patch('pocket', g.q(flap), 4.6, ('skirt',), c.flat('#2c3b54', R.line('F', g.q([(576, 467), (580, 485), (605, 480)]),
            GOLD, 3.2, both=True, smooth=False, taper=.05)), 'coat', grid=4, rnd=2, puff=1.3)


def arms(g):
    c, F, R, X = g.c, g.F, g.R, g.X
    st = [((609, 245), (602, 298), -12, 23), ((627, 248), (605, 327), -13, 34),
          ((638, 261), (604, 348), -14, 40), ((645, 301), (604, 366), -15, 42),
          ((655, 340), (608, 392), -12, 40), ((665, 385), (611, 411), -9, 36),
          ((671, 413), (614, 425), -4, 36), ((672, 422), (614, 434), 0, 36),
          ((678, 455), (621, 465), 11, 35), ((683, 492), (626, 501), 22, 34),
          ((686, 531), (631, 539), 34, 33), ((683, 532), (634, 540), 34, 29)]
    mat = F.pic(BLUE, DARK, parts=('sleeve',), no=(SKIN, GOLD, WHITE), tol=.14,
                mask=g.both([(609, 456), (692, 456), (692, 515), (609, 515)]))
    mat.layers.append(armseam(g, INK, y1=363))
    F.tube('sleeve', g.S(st), mat, 'sleeve', rows=36, n=30, cap0=True, cap1=True)
    def band(name, y, width, w, r, color):
        rows = []
        for t, lift in [(-1, -3), (0, 0), (1, .5), (width-1, .5), (width, 0), (width+1, -3)]:
            a = y+t
            u = 655+(a-495)*.115
            rows.append(((u+w+lift, a-4), (u-w-lift, a+4), 22+.31*(a-495), r+lift))
        F.tube(name, g.S(rows), c.flat(color), 'arm', n=28, line=.29, cap1=name=='cuff')
    band('cuff', 530, 12, 21, 26, WHITE)
    for i, y in enumerate([485, 496]):
        band('braid'+str(i), y, 5.6, 29.8, 35.6, GOLD)
    F._bvh = {}
    a = np.linspace(0, np.pi*2, 21)
    pts, normals = F.drop(('sleeve',), X(673)+6.4*np.sin(a), 474+8.1*np.cos(a))
    F.strip('knot', pts+normals*1.4, 4, 2.4, c.flat(GOLD), 'arm', out=list(normals), n=23, line=.2)
    ep = [g.above(('jacket', 'sleeve'), X(x), -5, 2) for x in (626, 619, 612, 606, 594, 583, 572)]
    F.strip('epaulette', [p for p, n in ep], 18, 4, c.flat('#243047'), 'sleeve',
            out=[tuple(n) for p, n in ep], n=18, sec=8)
    F._bvh = {}
    for i, x in enumerate((610, 618)):
        p, n = g.above(('epaulette',), X(x), -5, 1)
        F.strip('bars'+str(i), [p+[0, d, .006*d*d] for d in [-9, 0, 9]], 4.5, 2,
                c.flat(GOLD), 'sleeve', out=(0, 0, -1), n=6, line=.2)
    p, n = g.above(('epaulette',), X(581), -5, .9)
    g.T.blob('ep_button', p, (5, 5, 2.4), c.flat(GOLD), 'sleeve', both=True, n=12)
    g.T.hand((X(659), 34, 537), (X(655), 42, 621), s=1, curl=.45, thin=1.09, splay=1.22)
    # 手腕留在衬衫袖口里，掌指略向前转。
    for p in c.P.parts:
        if not p.name.startswith(('hand', 'finger', 'thumb')):
            continue
        x, d, y = R.art(np.asarray(p.v))
        side = np.sign(x-g.cx)
        u = abs(x-g.cx)-147.5+.05*(y-537)
        v = d-34-.095*(y-537)
        a = .47*smoothstep(538, 581, y)
        cs, sn = np.cos(a), np.sin(a)
        x += side*((cs-1)*u-sn*v)
        d += sn*u+(cs-1)*v
        p.v = R.P(np.stack([x, d, y], 1))
        nx, nd, nz = np.asarray(p.n).T
        p.n = np.stack([cs*nx+side*sn*nd, cs*nd-side*sn*nx, nz], 1).astype(F32)


def legs(g):
    F, X = g.F, g.X
    mat = F.pic(PANTS, '#181f30', tol=.12, parts=('leg', 'pelvis'), side=lambda x, d, y: d, edge=2)
    pl = [(510, 93, 65, 65, 2.3), (551, 99, 66, 66, 2.4), (570, 100, 62, 65, 2.35),
          (585, 100, 57, 63, 2.25)]
    leg = [(605, 563, 49, -1, 56), (640, 567, 45, -2, 51), (683, 572, 40, -5, 46),
           (720, 575, 37, -8, 44), (739, 576, 37, -11, 44), (754, 577, 36, -15, 43),
           (786, 579, 37, -20, 44), (817, 581, 35, -22, 42), (851, 582, 32, -23, 40),
           (872, 584, 33, -24, 40), (886, 585, 35, -24, 42), (898, 586, 32, -24, 40),
           (911, 589, 31, -23, 41), (919, 590, 31, -22, 42)]
    F.pants(mat, pl, [(y, X(x), w, d, r, r) for y, x, w, d, r in leg], 587, sag=(871, 20), end=9)
    derby(g, (X(590), -23), 23, -60, 92)


def build():
    c = Cast('dad', tex=int(os.environ.get('ECHO_TEX', 2048)), side=505, cx=510.5)
    c.skin(SKIN, '#cf9171')
    c.body(chin=217, eye=143, hw=43, hd=2, sh=(616, -12, 272), el=(641, -6, 408),
           wr=(658, 34, 537), tip=(654, 42, 621), hip=(562, 574), knee=(575, -11, 738),
           ankle=(589, -23, 910), waist=435, crotch=587, nb=227, rarm=30, rleg=46)
    g = G(c)
    head(g)
    hat(g)
    jacket(g)
    arms(g)
    legs(g)
    limp(c.P.body)
    clean(c, 'cap_', 'jacket', 'skirt', 'shirt', 'lapel', 'upper', 'underlap', 'sleeve', 'leg', 'pelvis',
          'boot', 'neck', 'braid', 'epaulette')
    for part in c.P.parts:
        if not np.isfinite(part.v).all():
            raise ValueError(part.name)
    return g.done()

