# 冠军。中分波浪长发、菱形额冠、金滚边敞襟长衣。后摆的夹层用背面图补齐。
import os
import numpy as np
from kit import facehd
from kit.base import F32, rgb, smoothstep
from kit.cast import Cast
from kit.locks import Hair
from kit.base import catmull
from people.scientist import G, clean, armseam, vshirt
from people.fit_champ import Tails, limp

JADE, DEEP, INK = '#42745a', '#284e40', '#192e29'
GOLD, LIGHT, SHADE = '#dabe81', '#ffe7a9', '#92693e'
HAIR, LOW = '#75bcac', '#3c6b71'
SKIN, CREAM, PANT = '#ffe4ce', '#fbf4e6', '#263f38'


def head(g):
    c, R, F, cx = g.c, g.R, g.F, g.cx
    load = facehd._load

    def profile(path):
        if os.path.basename(path) != 'champion_s.png':
            return load(path)
        a = load(os.path.join(facehd.DIR, 'champion_h_s.png'))
        y, x = np.ogrid[:1110, :2048]
        edge = np.interp(y, [0, 480, 650, 810, 961, 1040, 1110], [1380, 1650, 1758, 1784, 1780, 1768, 1761])
        a[:1110][x > edge] = 1
        a[:1110][(x <= edge) & (x > edge-150), :3] = rgb(SKIN)
        return a

    facehd._load = profile
    try:
        c.face_hd(eyes=((759, 1184), (1287, 1184)), chin=1791, dx=26.5, s_eye=1115, s_chin=1704)
    finally:
        facehd._load = load
    c.egg(crown=61, hw=59, f=65, b=63, mid=119)
    c.head()
    c.ear_pts = [(x*2.25, y*2.25) for x, y in [(217, 212), (209, 224), (210, 240),
                 (218, 257), (230, 265), (232, 253), (232, 237), (230, 216)]]
    c.ears(cy=158, k=.85, fwd=6)
    # 绿色头发比工具箱默认的深色发亮，按原画区分冷色底与发丝高光。
    W = [(43, 7, 14, 14), (46, 24, 32, 31), (55, 41, 52, 48), (70, 56, 67, 62),
         (88, 65, 74, 73), (108, 70, 75, 79), (128, 73, 74, 81), (144, 76, 69, 83),
         (166, 72, 63, 89), (181, 74, 54, 96), (204, 82, 50, 103), (224, 90, 46, 114)]
    h = Hair(c, W, light=HAIR, dark=LOW, ink='#1c393f')
    h.tuck(145, 176, amt=8)
    edge = [(0, 89), (10, 88), (23, 89), (33, 93), (39, 105), (46, 123), (55, 136),
            (66, 150), (83, 146), (93, 160), (102, 192), (113, 207), (130, 215), (150, 221), (180, 222)]
    def base(ctx, cur):
        x, d, y = R.art(ctx.pos)
        u = np.abs(x-cx)
        a = np.arctan2(u, d+1)
        k = .12+.76*smoothstep(62, 188, y)+.14*np.cos(a*14+y*.026)
        shine = np.exp(-((y-82+3*np.cos(u*.62)+5*np.cos(u*.2))/5)**2)*.35
        col = cur + (rgb(LOW)-cur)*np.clip(k, 0, 1)[:, None]
        return (col+(rgb('#c1f3dc')-col)*shine[:, None]).astype(F32)
    h.mass([('v', 'A', a, y) for a, y in edge+ [(-a, y) for a, y in edge[-2:0:-1]]],
           crown=(0, -6), rows=21, low=4, wall=(129, c.flat(LOW)), skin=lambda lip: c.flat(HAIR, base))
    # 发梢逐渐变细，每绺独立闭合。侧边两绺从颞部绕到胸前。
    def curl(name, points, mode='head', dark=LOW, light=HAIR, n=19, sec=9, both=True):
        pts = np.array(points, float)
        curve = catmull(pts, n)
        a = np.arange(sec)*2*np.pi/sec
        rings = []
        for i, (x, d, y, w, t) in enumerate(curve):
            v = curve[min(i+1, n-1), :3]-curve[max(i-1, 0), :3]
            u = np.cross([0, 1, 0], v)
            u /= max(np.linalg.norm(u), .001)
            b = np.cross(v, u)
            b /= max(np.linalg.norm(b), .001)
            rings.append([cx+x, d, y]+np.outer(np.sin(a)*w, u)+np.outer(np.cos(a)*t, b))
        def tint(ctx, cur):
            u, v = ctx.uv.T
            x, d, y = R.art(ctx.pos)
            k = .06+.62*smoothstep(85, 420, y)+.24*np.sin(2*np.pi*v+.3)**2
            k += .34*np.exp(-((v-.39)/.022)**2)+.21*np.exp(-((v-.06)/.021)**2)
            k += .17*np.sin(8*np.pi*v+u*3)**6
            k += .15*smoothstep(.58, .92, u)
            glint = .34*np.exp(-((y-93-3*np.cos(v*39))/5)**2)+.042*np.cos(v*24+u*4)
            return np.clip(cur+(rgb(dark)-cur)*k[:, None]+glint[:, None], 0, 1).astype(F32)
        p = R.loft(name, rings, c.flat(light, tint, shade=.12), cap0=True, cap1=True, line=.41, dense=1.2)
        p.ink = rgb('#213e42')
        F.add(p, mode, both=both)
    curl('sweep', [(2, 53, 68, 9, 8), (19, 65, 68, 17, 11), (32, 65, 83, 16, 12),
                   (45, 62, 108, 15, 10), (59, 43, 127, 13, 11), (68, 20, 138, 10, 8),
                   (67, -12, 136, 5, 6)], n=28)
    curl('braid', [(69, 25, 132, 7, 7), (70, 3, 136, 7, 8), (62, -32, 130, 8, 9),
                   (45, -62, 139, 7, 8), (12, -81, 144, 5, 6)])
    # 后发盖住后领，外层分成五束，外侧另起两条细发丝。
    curl('mantle', [(0, -39, 105, 46, 20), (0, -56, 165, 70, 32), (0, -75, 223, 86, 36),
                    (0, -89, 286, 102, 38), (0, -98, 340, 103, 32), (0, -105, 395, 82, 22),
                    (0, -89, 424, 52, 15), (0, -92, 434, 4, 3)], 'chest', n=25, sec=20, both=False)
    curl('wave', [(0, -64, 120, 29, 12), (0, -82, 182, 47, 18), (0, -113, 245, 45, 19),
                  (10, -133, 305, 42, 22), (-9, -125, 369, 37, 21), (10, -123, 422, 23, 16),
                  (-1, -141, 459, .6, .6)], 'chest', n=29, sec=12, both=False)
    curl('tress', [(43, -47, 132, 22, 14), (44, -74, 201, 32, 21), (71, -98, 260, 35, 24),
                   (80, -126, 321, 35, 23), (55, -106, 383, 33, 20), (59, -94, 424, 20, 11),
                   (85, -72, 448, .6, .6)], 'chest', n=27, sec=12)
    curl('outer', [(58, -19, 127, 10, 11), (59, -35, 180, 13, 15), (82, -61, 237, 17, 19),
                   (112, -80, 286, 20, 20), (137, -113, 335, 16, 16), (128, -104, 378, 12, 12),
                   (143, -123, 398, 5, 6), (164, -142, 389, .5, .6)], 'chest', n=34)
    curl('strand', [(63, -14, 142, 4, 5), (83, -29, 197, 4, 5), (126, -51, 255, 3.3, 4),
                    (128, -74, 296, 5, 5), (109, -94, 337, 1, 1)], 'chest')
    curl('wisp', [(104, -78, 265, 5, 5), (146, -90, 312, 6, 6), (155, -92, 350, 4, 4),
                  (131, -94, 379, 1, 1)], 'chest')
    curl('temple', [(54, 27, 128, 9, 9), (53, 29, 168, 10, 10), (56, 36, 202, 10, 10),
                    (48, 48, 222, 10, 10), (36, 62, 248, 10, 10), (41, 73, 268, 9, 9),
                    (52, 81, 291, 7, 7), (47, 85, 307, 4, 4), (38, 85, 310, .6, .6)], 'neck', n=28)
    curl('sidelock', [(55, -50, 137, 9, 9), (61, -63, 214, 11, 12), (79, -84, 268, 15, 14),
                      (94, -105, 322, 15, 13), (94, -95, 373, 10, 10), (96, -71, 395, .5, .5)], 'neck')
    curl('innercurl', [(51, 23, 142, 5, 5), (62, 30, 192, 5, 5), (57, 49, 226, 4, 4),
                       (39, 65, 250, 4, 4), (35, 78, 273, 2, 2), (43, 82, 288, .5, .5)], 'neck')
    curl('flyaway', [(66, -12, 140, 3, 3), (88, -21, 206, 3, 3), (132, -57, 265, 2.4, 2.4),
                      (125, -81, 318, 2, 2), (114, -90, 357, .5, .5)], 'neck')
    curl('tips', [(72, -109, 307, 16, 14), (84, -128, 352, 17, 14), (91, -110, 383, 12, 10),
                  (100, -99, 413, 7, 6), (92, -113, 438, .4, .4)], 'chest')
    curl('ends', [(22, -118, 322, 18, 13), (36, -126, 373, 18, 14), (29, -120, 416, 13, 11),
                  (31, -116, 442, 7, 6), (44, -108, 456, .5, .5)], 'chest')
    crown(g)


def jewel(g, name, point, size, mode, both=False):
    # 菱形金托内再镶一层浅色切面。
    for j, (s, col) in enumerate([(1, GOLD), (.59, '#92d9bc')]):
        a = np.array([[0, 0, -1.2], [.94, 0, 0], [0, 0, 1.24], [-.94, 0, 0]])*size*s
        g.F.add(g.R.loft(name+str(j), [a*k+point+[0, j*2+d, 0] for k, d in [(1, -2), (1, 1), (.66, 2.2)]],
                         g.c.flat(col), cap0=True, cap1=tuple(np.array(point)+[0, 3+j*2, 0]), line=.24), mode, both=both)


def crown(g):
    c, F, R, cx = g.c, g.F, g.R, g.cx
    gold = c.flat(GOLD, shade=.25)
    F._bvh = {}
    for i, path in enumerate([[(0, 111), (13, 106), (24, 101), (39, 98)],
                              [(6, 111), (22, 106), (32, 106), (41, 101)]]):
        p, n = F.drop(('face', 'brow'), [cx+x for x, y in path], [y for x, y in path])
        F.strip('tiara'+str(i), p+n*2.3, 3.4, 2.5, gold, 'head', n=15, out=list(n), line=.22)
    p, n = g.seat('center', cx, 110, ('face', 'brow'), 2.5)
    jewel(g, 'center', p, 7, 'head')
    for i, y in enumerate((89, 114)):
        F.strip('pin'+str(i), [(cx+53, 48, 100), (cx+64, 35, 102), (cx+70, 17, (102+y)/2),
                              (cx+72, 2, y), (cx+65, -18, y-2)], 3.6, 2.5, gold,
                'head', out=(1, .25, 0), n=16, line=.23)
    g.T.blob('clasp', (cx, -87, 141), (14, 5, 19), gold, 'head', n=14, line=.41)
    g.T.blob('stone', (cx, -92, 141), (8, 3, 12), c.flat('#487672'), 'head', n=12)
    F.strip('drop', [(cx+45, 31, 165), (cx+44, 32, 178), (cx+44, 32, 188)], 1.4, 1.5,
            gold, 'head', both=False, n=9, line=.14)
    jewel(g, 'pendant', [cx+44, 33, 188], 3.5, 'head')


def coat(g):
    c, F, R, X, cx = g.c, g.F, g.R, g.X, g.cx
    T = [(224, 40, 46, 44, 2), (234, 62, 48, 53, 2.1), (246, 85, 52, 58, 2.1),
         (257, 90, 57, 61, 2.1), (285, 84, 75, 62, 2.2), (310, 80, 87, 61, 2.25),
         (328, 76, 85, 58, 2.25), (357, 70, 73, 53, 2.25), (391, 65, 69, 49, 2.25),
         (417, 65, 70, 50, 2.3), (435, 68, 72, 54, 2.3), (468, 86, 78, 69, 2.35),
         (503, 101, 84, 80, 2.4), (557, 119, 89, 93, 2.4), (614, 136, 93, 103, 2.4),
         (673, 151, 97, 114, 2.4), (723, 163, 100, 124, 2.45), (755, 168, 103, 129, 2.45)]
    g.top(T)
    c.neck(r=19, chest=32, up=37, to=298)
    gap = [(210, 34), (243, 31), (319, 30), (408, 32), (450, 36), (508, 47), (574, 59),
           (655, 75), (742, 87), (821, 95)]
    def tilt(d, y):
        return smoothstep(615, 755, y)*np.interp(d, [-129, -50, 0, 60, 100], [18, 8, -4, 24, 65])
    tails = Tails(g, T, gap, [(215, 0), (586, 0), (645, 68), (655, 74), (790, 94)], tilt, th=3.6, n=34)
    fabric = F.pic(JADE, DEEP, GOLD, '#b39557', parts=('coat',), tol=.12, edge=2, no=(HAIR, PANT, SKIN, CREAM),
                   mask=[('B', g.q([(300, 420), (724, 420), (724, 810), (300, 810)]))])
    # 衣摆上的卷草按金边的弧度走，避开侧面和里衬。
    def leaves(ctx, cur):
        x, d, y = R.art(ctx.pos)
        u = abs(x-cx)
        end = smoothstep(602, 674, y)*smoothstep(38, 64, d)
        shade = .11*np.cos(.125*u+.005*y)+.045*np.sin(.23*u)
        base = rgb(JADE)*(1+shade[:, None])
        return (cur+(base-cur)*end[:, None]).astype(F32)
    fabric.layers.append(leaves)
    for branch in [[(608, 803), (615, 781), (617, 750), (620, 726), (613, 707), (616, 691)],
                   [(616, 759), (629, 739), (630, 727), (623, 728), (623, 733)],
                   [(614, 785), (625, 764), (634, 762), (641, 773)],
                   [(617, 759), (606, 747), (607, 741), (612, 743)],
                   [(549, 477), (555, 458), (549, 433), (558, 409), (549, 392), (557, 372)],
                   [(555, 457), (564, 443), (561, 434), (558, 438)]]:
        fabric.layers.append(R.line('F', g.q(branch), GOLD, 2.7, both=True, taper=.2))
    first = len(c.P.parts)
    rows = np.linspace(224, 755, 46)
    tails.build('coat', fabric, rows, '#2a4e48', inner=20)
    # 只给外层描边，避免抬膝时反面的描边穿到衣摆正面。
    for part in c.P.parts[first:]:
        part.line = np.where(np.arange(len(part.v)) < len(rows)*(tails.n+4), .55, 0).astype(F32)
    gold = c.flat(GOLD, shade=.24)
    def edge(name, ys, a, b, end='f'):
        tails.trim(name, gold, [tails.along(y, a, end) for y in ys], [tails.along(y, b, end) for y in ys])
    edge('piping', np.linspace(228, 755, 50), 0, 5)
    edge('slit', np.linspace(588, 755, 21), 0, 8, 'b')
    # 背缝从腰线连续落到下摆，不随开衩宽度跳动。
    seam = []
    for y in np.linspace(417, 755, 41):
        a = np.radians(180-np.interp(y, [417, 565, 647, 755], [34, 32, 38, 41]))
        p = g.T.wrap(y, np.array([a]), 1.6)[0]
        p[2] += tilt(p[1], y)
        seam.append(p)
    F.strip('panels', seam, 4, 2.4, gold, 'coat', out=(.65, -.8, 0), n=41, line=.22)
    tails.trim('hem', gold, [*zip(*tails.ring(747))], [*zip(*tails.ring(755))])
    # 背面开衩内衬与金色倒尖腰饰。
    def rear(y, a, off):
        t = np.radians(180-a)
        p = g.T.wrap(np.broadcast_to(y, t.shape), t, off)
        p[:, 2] += tilt(p[:, 1], y)
        return p
    rr = []
    # 每一行从后衩金边向中央搭桥，边缘藏在滚边下，中央比两侧略长。
    for y in np.linspace(575, 755, 25):
        end, normal = tails.along(y, 2, 'b')
        u = np.linspace(-1, 1, 29)
        w = end[0]-cx
        d = end[1]+2-(1-u*u)*(.002*w*w+1)
        d -= 2*np.cos(3*np.pi*u)**2*smoothstep(611, 747, y)
        z = end[2]+smoothstep(648, 755, y)*(12-11*u**4)
        rr.append(np.stack([cx+u*w, d, z], 1))
    F.add(R.loft('insert', rr, c.flat('#e4cda3', R.band('y', 769, 776, LIGHT),
                    R.line('B', g.q([(556, 633), (567, 787)]), '#c3a379', 5, both=True)), closed=False,
                 out=(0, -1, 0), line=.4), 'coat')
    a = np.linspace(-88, 88, 45)
    y = 526-92*(abs(a)/88)**.8
    F.add(R.loft('chevron', [rear(y+i, a, s) for i, s in [(0, -1), (0, 3), (4, 4), (28, 4), (32, 3), (32, -1)]],
                 c.flat('#b99f6a', R.band('u', 0, .15, LIGHT), R.band('u', .83, 1, GOLD)),
                 closed=False, out=(0, -1, 0), line=.4), 'coat')
    # 内搭下摆分成两片。前胸先留出三角领口，再往下压一条斜带。
    vshirt(g, [(226, 5), (301, 6), (420, 5), (510, 6)], [(0, 292), (10, 264), (26, 259), (43, 237), (58, 228)],
           461, F.pic(CREAM, '#d8cdc1', no=(SKIN, JADE, GOLD), tol=.12, parts=('shirt',)), half=59, m=21, n=29)
    def at(x, y, off):
        return cx+x, float(c.at(cx+x, y))+off, y
    rr = [[at(x, y, -5) for x in np.linspace(max(0, (y-453)*.28), 61, 14)] for y in np.linspace(454, 505, 8)]
    F.add(R.loft('split', rr, c.flat(CREAM, R.line('F', g.q([(515, 455), (530, 498), (556, 492)]),
          '#ceb68e', 1.8, both=True, smooth=False)), closed=False, out=(0, 1, 0), line=.4), 'coat', both=True)
    for i, (pts, w, col) in enumerate([([(0, 292), (10, 265), (29, 258), (38, 251)], 4, '#dfc8a3'),
                                      ([(0, 302), (15, 272), (30, 268)], 2, GOLD)]):
        F.strip('necklace'+str(i), [at(x, y, -3.6) for x, y in pts], w, 2.4, c.flat(col), 'chest', n=14, line=.18)
    jewel(g, 'charm', at(0, 302, -3), 3.8, 'chest')
    for i, (y, slope, w) in enumerate([(443, .34, 10), (419, 0, 16)]):
        F.strip('belt'+str(i), [at(x, y+x*slope, -1-8*smoothstep(29, 39, abs(x))) for x in np.linspace(-40, 40, 17)], w, 4,
                c.flat('#77543d'), 'coat', both=False, n=27, sec=8, line=.35)
    g.T.blob('buckle', at(0, 419, 2), (13, 4, 9), gold, 'coat', n=16)
    g.T.blob('boss', at(0, 419, 5), (9, 3, 6), c.flat('#b58b53'), 'coat', n=12)
    # 肩颈内缝绕后领封口。
    az = np.radians(np.linspace(48, 312, 44))
    F.add(R.loft('yoke', [g.T.wrap(y, az, off) for y, off in [(215, -8), (225, -1), (237, -3), (248, -8)]],
                 c.flat(DEEP), closed=False, line=.22), 'chest')
    # 翻起的高领和金边驳头。
    a = np.radians(np.linspace(49, 311, 41))
    def stand(k, o):
        return np.stack([cx+(53-9*k+o)*np.sin(a), (59+o)*np.cos(a),
                         205+55*k+(11+5*k)*np.cos(a)], 1)
    F.add(R.loft('standing', [stand(k, o) for k, o in [(1, -6), (0, -5), (0, 1), (.12, 1), (.65, 1), (1, 0)]],
                 c.flat(DEEP, R.band('u', .41, .54, GOLD)), closed=False, line=.5), 'chest')
    F.strip('rim', stand(0, 0), 4.6, 4, gold, 'chest', out=(0, 0, -1), n=39, both=False, line=.27)
    for i, (x, u, y0, y1) in enumerate([(28, 67, 237, 270), (30, 64, 272, 374)]):
        rr, line = [], []
        for k in np.linspace(0, 1, 14):
            y = y0+(y1-y0)*k
            b = u-(u-x-1)*(k**1.1 if i else k**5)
            row = [at(t, y, 4) for t in np.linspace(x, b, 8)]
            rr.append(np.vstack([row, np.array(row[::-1])-[0, 5, 0]]))
            line.append(at(b, y, 5))
        F.add(R.loft('revers'+str(i), rr, c.flat('#356349'), cap0=True, cap1=True, line=.36), 'chest', both=True)
        F.strip('lapel'+str(i), line, 3.5, 2.5, gold, 'chest', n=17, line=.2)
    for i, pts in enumerate([[(42, 266), (56, 262), (61, 251), (55, 246), (48, 250)],
                              [(38, 347), (45, 328), (41, 313), (54, 292), (51, 284), (45, 287)]]):
        F.strip('scroll'+str(i), [at(x, y, 5.5) for x, y in pts], 2.3, 2, gold, 'chest', n=17, line=.18)
    for j, (x, y, size) in enumerate([(54, 254, 5), (45, 290, 6), (39, 321, 4)]):
        jewel(g, 'leaf'+str(j), at(x, y, 5), size, 'chest', True)


def arms(g):
    c, F, X, R = g.c, g.F, g.X, g.R
    st = [((588, 244), (576, 288), -5, 20), ((601, 248), (578, 308), -6, 29),
          ((610, 260), (580, 328), -6, 33), ((617, 297), (582, 347), -5, 34),
          ((625, 333), (588, 369), -3, 32), ((642, 376), (603, 399), 1, 31),
          ((647, 389), (608, 411), 5, 31), ((648, 395), (609, 418), 6, 30),
          ((660, 418), (618, 442), 14, 29), ((675, 449), (630, 476), 22, 29),
          ((686, 479), (638, 506), 29, 30)]
    mat = F.pic(JADE, DEEP, parts=('sleeve',), no=(HAIR, SKIN, GOLD), tol=.16, edge=2)
    mat.layers.append(armseam(g, INK, y1=336))
    F.tube('sleeve', g.S(st), mat, 'sleeve', rows=31, n=25, cap0=True, cap1=True)
    def row(t, o):
        return ((672+t*.43+o, 437+t-.5*o), (624+t*.43-o, 468+t+.5*o), 18+t*.28, 30+o)
    F.tube('cuff', g.S([row(t, o) for t, o in [(0, -3), (0, 1), (3, 2), (19, 4), (39, 6), (42, 6), (42, -2)]]),
           c.flat('#416d55', R.band('u', .76, .80, '#88905c')), 'arm', n=30, cap1=True)
    for j, (t, b) in enumerate([(0, 2.5), (37, 6.5)]):
        F.tube('braid'+str(j), g.S([row(t+i, b+k) for i, k in [(0, -2), (0, 1), (4, 1), (5, -1)]]),
               c.flat(GOLD), 'arm', n=30, line=.28)
    # 袖口正面金线沿手腕绕过一枚小菱形。
    F._bvh = {}
    p, n = F.drop(('cuff',), [X(x) for x in (643, 649, 660, 668, 679, 685)], [481, 472, 481, 466, 466, 462])
    ok = np.isfinite(p[:, 0])
    p, n = p[ok], n[ok]
    F.strip('vine', p+n*1.5, 3.5, 2.4, c.flat(GOLD), 'arm', out=list(n), n=16, line=.17)
    # 白色菱形袖衬，金边收在两端的小结上。
    F._bvh = {}
    poly = [(-4, 314), (15, 355), (7, 392), (-17, 354)]
    F.patch('inlay', [(g.cx-d, y) for d, y in poly], 1.8, ('sleeve',), c.flat(CREAM), 'sleeve',
            ang=90, rnd=1.5, grid=6, line=.28)
    for j, u in enumerate((15, -17)):
        p, n = F.drop(('sleeve',), g.cx-np.array([-4, (u-4)/2, u, (u+7)/2, 7]), [314, 335, 355, 375, 392], 90)
        F.strip('cord'+str(j), p+n*2.2, 3.9, 2.9, c.flat(GOLD), 'sleeve', out=list(n), n=14, line=.22)
    g.T.hand((X(665), 29, 490), (X(708), 36, 570), s=.88, curl=.12, splay=1.44, thin=.93)
    # 手背微转，让正面露出大小不同的四个指尖。
    for p in c.P.parts:
        if not p.name.startswith(('hand', 'finger', 'thumb')):
            continue
        x, d, y = R.art(np.array(p.v))
        side = np.sign(x-g.cx)
        u = abs(x-g.cx)-153.5-.53*(y-490)
        v = d-29-.09*(y-490)
        a = .73*smoothstep(490, 536, y)
        cs, sn = np.cos(a), np.sin(a)
        x += side*((cs-1)*u-sn*v)
        d += sn*u+(cs-1)*v
        p.v = R.P(np.stack([x, d, y], 1))
        nx, nd, nz = np.asarray(p.n).T
        p.n = np.stack([cs*nx+side*sn*nd, cs*nd-side*sn*nx, nz], 1).astype(F32)


def legs(g):
    c, F, R, X = g.c, g.F, g.R, g.X
    pl = [(442, 61, 49, 48, 2.2), (470, 72, 56, 56, 2.3), (500, 82, 62, 62, 2.3),
          (525, 84, 60, 60, 2.25), (536, 83, 53, 55, 2.25)]
    leg = [(553, 553, 40, 0, 51), (590, 553, 38, 0, 48), (636, 551, 34, 0, 42),
           (688, 549, 30, -1, 37), (708, 548, 30, -2, 36), (723, 548, 29, -3, 35),
           (742, 549, 29, -5, 35), (756, 550, 30, -6, 36), (771, 550, 27, -7, 33),
           (784, 550, 24, -7, 29)]
    F.pants(F.pic(PANT, '#1d302d', parts=('leg', 'pelvis'), no=(JADE, GOLD), tol=.12),
            pl, [(y, X(x), w, d, r, r) for y, x, w, d, r in leg], 539)
    mat = F.pic('#986d4c', '#b68a5f', '#694632', parts=('boot',), side=F.boot_side(), sdir=F.boot_dir,
                no=(PANT, JADE), tol=.16, edge=2)
    F.boot(mat, c.flat('#543623'), (X(543), -7, -7), 4,
           [(765, -42), (803, -39), (881, -33), (904, -31), (938, -37), (966, -37)],
           [(34, 765), (30, 802), (23, 873), (22, 901), (29, 922), (39, 934), (61, 945),
            (82, 954), (91, 961), (92, 970)],
           [(-38, 0, 0), (-35, 12, 0), (-24, 18, 0), (-7, 19, 0), (14, 19, 1),
            (45, 23, 1), (68, 24, 1), (84, 17, 1), (93, 0, 0)],
           [(-38, 955, 978), (-24, 959, 981), (0, 962, 980), (3, 963, 974), (22, 966, 973),
            (40, 968, 979), (64, 971, 981), (93, 967, 976)], (19, 2.2),
           [968, 965, 961, 958, 955, 951, 948, 944, 940, 935, 928, 920, 912, 905, 894, 881,
            856, 830, 812, 795, 782, 765], n=32)
    for p in c.P.parts:
        if p.name.startswith('boot') and 'sole' not in p.name:
            x, d, y = R.art(np.asarray(p.v))
            sign = np.sign(x-g.cx)
            k = smoothstep(891, 770, y)
            x += (x-g.cx-sign*31.5)*.41*k+sign*6*k
            p.v = R.P(np.stack([x, d, y], 1))
    a = np.arange(32)*np.pi/16
    def band(y, off):
        return np.stack([X(550)+(28+off)*np.sin(a), -6+(38+off)*np.cos(a),
                         y+9*np.maximum(np.cos(a), 0)**7], 1)
    F.add(R.loft('topboot', [band(y, o) for y, o in [(760, -5), (759, 1), (762, 2), (780, 2), (789, 1), (787, -5)]],
                 c.flat('#9a7250', R.band('u', .15, .36, GOLD)), line=.44), 'pants', both=True)
    F._bvh = {}
    # 鞋面分开的浅色包头和金扣下的竖饰。
    for j, xs in enumerate([[0, 0, 0, 0], [1, 5, 4, 0]]):
        p, norm = F.drop(('boot',), [X(550+x) for x in xs], [790, 802, 811, 818])
        F.strip('bootline'+str(j), p+norm*1.5, 3.4, 1.8, c.flat(GOLD), 'pants', n=12, line=.22)
    F.patch('toe', g.q([(531, 959), (536, 952), (545, 946), (558, 952), (565, 961), (556, 966), (545, 967),
                         (535, 965)]), 1.5, ('boot',), c.flat('#cfaa6e'), 'foot', grid=5, rnd=3, line=.25)
    jewel(g, 'bootgem', [X(550), 33, 786], 7, 'pants', True)


def build():
    c = Cast('champion', tex=int(os.environ.get('ECHO_TEX', 2048)), side=541, cx=512)
    c.skin(SKIN, '#e6ad96')
    c.body(chin=208, eye=145, hw=44, hd=6, sh=(594, -6, 268), el=(625, 3, 389),
           wr=(665, 29, 490), tip=(708, 36, 570), hip=(553, 536), knee=(548, -2, 713),
           ankle=(544, -7, 907), waist=413, crotch=539, nb=225, rarm=24, rleg=38, gait=.76)
    g = G(c)
    head(g)
    coat(g)
    arms(g)
    legs(g)
    limp(c.P.body)
    clean(c, 'hair', 'sweep', 'braid', 'mantle', 'wave', 'tress', 'outer', 'strand', 'wisp', 'temple',
          'coat', 'shirt', 'pelvis', 'leg', 'sleeve', 'boot', 'neck', 'insert', 'revers')
    for part in c.P.parts:
        if not np.isfinite(part.v).all():
            raise ValueError(part.name)
    return g.done()

