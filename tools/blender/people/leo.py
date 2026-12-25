# Leo。金色偏分短发、橙色飞行夹克、斜挎包、左腕手表。
import os
import numpy as np
from kit.cast import Cast
from kit.base import rgb, F32, smoothstep
from kit.fine import pch
from people.scientist import G, clean
from people.fit_champ import limp
from people.kai import portrait, fringe, hands, jeans

ORANGE, RUST, SEAM = '#de8451', '#a95236', '#71392e'
RIB, DARK = '#343e55', '#1b243a'
OLIVE, MOSS = '#777c51', '#494c32'
SKIN, TEE = '#ffdab9', '#ffe9b0'


def head(c):
    portrait(c, ((762, 1435), (1329, 1435)), 2120, 27.2, (1320, 1925),
             [(0, 380), (400, 735), (518, 766), (585, 768), (628, 764), (658, 761)],
             [(442, 601), (416, 596), (391, 611), (376, 644), (376, 680), (390, 717),
              (417, 750), (449, 765), (472, 763), (479, 720), (467, 657)], 174)
    W = [(55, 8, 11, 9), (58, 26, 28, 26), (66, 43, 45, 44), (77, 57, 60, 54),
         (90, 67, 70, 64), (107, 75, 76, 71), (122, 77, 76, 74), (136, 76, 74, 72),
         (149, 72, 72, 68), (159, 67, 71, 63), (177, 61, 65, 57)]
    # 斜刘海露出上挑眉尾，额角留一条尖窄的发际线。
    front = [(-40, 124), (-37, 145, -7), (-30, 112), (-28, 141, -6), (-11, 104),
             (-10, 149, -5), (-1, 104), (2, 140, -4), (20, 99), (23, 108, -2),
             (26, 104), (35, 144, -6)]
    rear = [(41, 121), (59, 173, -7), (67, 148), (82, 161, 6), (90, 133),
            (107, 150, 9), (122, 123), (140, 156, 3), (144, 139), (161, 163, 2),
            (164, 140), (180, 165, 1)]
    under = [(100, 64, 66, 62), (125, 70, 70, 68), (145, 67, 68, 66), (166, 63, 62, 62),
             (185, 54, 58, 54), (202, 46, 50, 41), (226, 35, 40, 29)]
    H = fringe(c, W, ('#eec17a', '#bb8146', '#624025'), front, rear, under, (1, -4))
    H.flick('peak', [(23, 23, 80), (32, 23, 63), (29, 19, 54), (16, 16, 44)], 21, 16)
    H.flick('fan', [(26, 21, 80), (46, 18, 70), (61, 14, 72)], 14, 14)
    H.flick('flick', [(-7, -15, 71), (-32, -17, 61), (-42, -27, 47)], 32, 22, soft=True)
    for s in (1, -1):
        H.flick('nape', [(36*s, -25, 178), (44*s, -22, 199), (48*s, -20, 210)], 16, 11, low=True)
        H.flick('tuft', [(59*s, -7, 118), (72*s, -25, 135+5*s), (88*s, -54, 143+5*s)], 26, 26, soft=True)
    H.flick('left', [(-46, 0, 87), (-64, -21, 95), (-86, -48, 88)], 25, 22, soft=True)
    H.flick('right', [(53, 4, 95), (71, -17, 114), (87, -43, 120)], 23, 17, soft=True)
    H.flick('back', [(0, -52, 122), (0, -73, 136), (0, -91, 133)], 29, 20, (1, 0, 0))


def knit(g, count, axis=1):
    def ribs(ctx, cur):
        v = ctx.uv[:, axis]*count
        k = .55*np.exp(-((v-np.round(v))/.105)**2)
        return (cur+(rgb(DARK)-cur)*k[:, None]).astype(F32)
    return g.c.flat(RIB, ribs, shade=.27)


def jacket(g):
    c, F, R, X, cx = g.c, g.F, g.R, g.X, g.cx
    T = [(231, 39, 29, 43, 2), (240, 57, 36, 51, 2), (251, 81, 44, 57, 2.1),
         (266, 101, 50, 62, 2.25), (286, 104, 55, 66, 2.3), (320, 97, 63, 68, 2.3),
         (362, 92, 68, 68, 2.35), (408, 92, 71, 68, 2.35), (447, 98, 76, 72, 2.35),
         (470, 105, 79, 74, 2.35), (481, 103, 78, 73, 2.35), (495, 95, 74, 69, 2.4),
         (510, 93, 73, 68, 2.4), (529, 92, 72, 67, 2.4)]
    gap = [(231, 29), (261, 31), (288, 22), (321, 23), (387, 28), (458, 34), (530, 37)]
    masks = [('F', g.q([(410, 226), (467, 226), (552, 379), (620, 421), (620, 462), (485, 361)])),
             ('B', g.q([(618, 218), (560, 218), (483, 360), (405, 416), (405, 465), (546, 362)])),
             ('F', g.q([(548, 311), (601, 311), (601, 347), (548, 347)]))]
    masks += g.both([(574, 398), (621, 398), (621, 469), (568, 469)])
    mat = F.pic(ORANGE, RUST, parts=('jacket',), tol=.15, no=(OLIVE, RIB, TEE, SKIN), mask=masks)
    mat.layers.append(R.line('B', g.q([(417, 320), (511, 318), (606, 320)]), SEAM, 1.2))
    def tilt(d, y):
        return smoothstep(442, 520, y)*(.09*d-5) + smoothstep(285, 231, y)*smoothstep(-11, 32, d)*18
    F.coat('jacket', T, mat, 231, 529, rows=40, n=66, open=gap, mode='coat', lining=SEAM,
           tilt=tilt, back=(c.flat(RUST), 320, 5))
    c.neck(r=24, to=308, chest=45, up=44)
    tee = F.pic(TEE, '#dec38a', views='F', no=(ORANGE, OLIVE, SKIN), tol=.14, mask=masks)
    F.front('tee', tee, [(277, 13, 10), (279, 10, 10), (304, 9, 0), (376, 9, 0),
            (443, 10, 0), (475, 10, 0), (499, 10, 2), (511, 10, 3), (513, 17, 4)],
            arc=45, mode='coat', follow=True)
    F.hem('hem', knit(g, 51), [(498, -2), (499, 2), (503, 3), (523, 3), (528, 2), (528, -4)],
          66, mode='coat')
    # 立领前端低，后颈高，罗纹沿领口方向排列。
    def collar(w, f, b, y, drop):
        a = np.linspace(.583, 2*np.pi-.583, 54)
        h = np.cos(a)
        return np.stack([cx+w*np.sin(a), np.where(h>0, f, b)*h,
                         y+drop*h+15*np.maximum(h, 0)**4], 1)
    rings = [collar(*row) for row in [(35, 44, 34, 257, 18), (36, 43, 34, 231, 20),
             (40, 45, 37, 229, 19), (45, 50, 44, 231, 20), (51, 57, 58, 246, 25),
             (52, 56, 59, 258, 21), (44, 44, 46, 258, 16)]]
    # 沿领围放样，两头封住，压在拉链顶端上方。
    F.add(R.loft('collar', list(np.stack(rings, 1)), knit(g, 26, axis=0),
                 cap0=True, cap1=True, line=.46, dense=1.45), 'chest')
    # 拉链轨道和拉片独立，跟随敞开的两襟。
    yy = np.linspace(282, 527, 29)
    xx = cx+pch(gap, yy, 1)+3.1
    dd = np.array([float(c.at(a, b)) for a, b in zip(xx, yy)])
    z = np.stack([xx, dd+1.5, yy+tilt(dd, yy)], 1)
    F.strip('tape', z+[2, -1, 0], 10, 3, c.flat('#9c5535'), 'coat', n=32)
    F.strip('zip', z, 3.6, 3, c.flat('#d5b69d', lambda ctx, cur: cur*np.where(
            ((R.art(ctx.pos)[2] * .36) % 1 < .4)[:, None], .66, 1)), 'coat', n=32)
    g.T.blob('slider', z[-1], (4.2, 3.8, 5), c.flat('#bcb6b4'), 'coat', n=12)
    g.T.frame('pull', z[-1]+[1, 4, 9], (1, 0, 0), (-.15, 0, -1), 2.6, 7.3, 1.45,
              '#b6b2ac', 'coat', bar=False)
    F._bvh = {}
    for name, patch, both in [('welt', [(584, 409), (593, 416), (604, 456), (600, 463), (578, 418)], True),
                              ('chest_tab', [(553, 323), (589, 321), (591, 334), (554, 337)], False)]:
        P = g.q(patch)
        F.patch(name, P, 2.5, ('jacket',), c.flat('#d47944',
                R.line('F', P+[P[0]], SEAM, 1.6, both=both, smooth=False)), 'coat',
                both=both, grid=4, rnd=1.2, line=.42)


def sleeves(g):
    F, c, R, X = g.F, g.c, g.R, g.X
    st = [((587, 254), (586, 314), -12, 18), ((610, 261), (589, 344), -13, 33),
          ((622, 276), (600, 374), -13, 40), ((636, 310), (605, 391), -14, 42),
          ((650, 349), (608, 413), -11, 43), ((664, 372), (610, 426), -8, 43),
          ((667, 394), (613, 436), -4, 40), ((678, 410), (615, 444), 0, 42),
          ((686, 429), (622, 461), 5, 43), ((684, 444), (636, 469), 10, 34),
          ((679, 453), (643, 471), 11, 24)]
    mask = g.both([(615, 305), (655, 305), (665, 376), (631, 380)])
    F.tube('sleeve', g.S(st), F.pic(ORANGE, RUST, parts=('sleeve',), tol=.16, no=(OLIVE, SKIN),
           mask=mask, side=lambda x, d, y: d), 'sleeve', rows=38, n=32, cap0=True, cap1=True)
    F.tube('cuff', g.S([((679, 444), (641, 464), 10, 21), ((683, 447), (640, 468), 11, 25),
           ((689, 470), (651, 489), 16, 24), ((685, 471), (656, 485), 16, 17)]),
           knit(g, 21), 'arm', n=30, rows=9, cap1=True)
    F.tube('arm', g.S([((680, 459), (650, 475), 14, 20), ((684, 473), (655, 487), 16, 18),
           ((689, 489), (663, 501), 20, 17), ((696, 510), (672, 520), 25, 16),
           ((700, 521), (677, 531), 27, 15)]), c.flat(SKIN), 'arm', n=24, rows=12, line=.29)
    hands(g, 684, 25, 515, 30, .87)
    # 单侧袖袋，拉链顺上臂斜度，镜像在正面会多出一个。
    F._bvh = {}
    poly = [(g.cx-d, y) for d, y in [(-17, 316), (19, 317), (24, 363), (-14, 365)]]
    F.patch('arm_pocket', poly, 3.3, ('sleeve',), c.flat('#b65e34'), 'sleeve',
            ang=90, grid=5, rnd=3, both=False)
    F._bvh = {}
    z, n = F.drop(('arm_pocket',), np.linspace(g.cx-13, g.cx-18, 7), np.linspace(322, 359, 7), 90)
    assert np.isfinite(z).all(), '袖袋拉链越界'
    F.strip('sleeve_zip', z+2*n, 3.8, 2.7, c.flat('#e5b995'), 'sleeve', out=(1, 0, 0), both=False, n=10)
    g.T.blob('stud', z[-1]+2*n[-1], (2.4, 2.6, 4.1), c.flat('#673a2b'), 'sleeve')
    watch(g)


def watch(g):
    F, c, R = g.F, g.c, g.R
    # 表带环绕手腕，表盘略朝前。
    o = np.array([g.X(682), 23, 507])
    a = np.linspace(0, 2*np.pi, 28, endpoint=False)
    u, v, w = np.array([.926, 0, -.377]), np.array([0, 1, 0]), np.array([.377, 0, .926])
    rings = [o+w*h+np.outer(np.cos(a)*(14+k), u)+np.outer(np.sin(a)*(16+k), v)
             for h, k in [(-7, -2), (-9, 1), (-8, 3), (7, 3), (9, 1), (7, -2)]]
    F.add(R.loft('watchband', rings, c.flat('#80513b'), line=.4), 'arm')
    axis, tangent = u*.84+v*.54, v*.84-u*.54
    def disk(name, steps, col):
        rows = [o+axis*h+np.outer(np.cos(a)*r, tangent)+np.outer(np.sin(a)*r, w) for h, r in steps]
        F.add(R.loft(name, rows, c.flat(col), cap0=True, cap1=True, line=.25), 'arm')
    disk('case', [(14, 8), (16, 10.7), (21, 10.6), (22, 9.5)], '#736b63')
    disk('dial', [(21, 9), (22.6, 8.1)], '#283240')
    p = o+23*axis
    F.strip('hands', [p-5*w, p, p+5*tangent+2*w], 1.6, 1, c.flat('#f0d4a8'), 'arm',
            out=tuple(axis), n=6, both=False, line=.05)


def sling(g):
    # 正面从画面左肩斜跨到右腰，侧面仅在手肘后露出薄薄的包身。
    F, c, T, cx = g.F, g.c, g.T, g.cx
    F._bvh = {}
    front = [(447, 270), (453, 287), (464, 305), (480, 326), (501, 351),
             (521, 372), (543, 392), (568, 412), (588, 427), (600, 436)]
    q = np.array(g.q(front))
    pts, ns = F.drop(('jacket', 'zip', 'tee', 'tape'), *q.T)
    # 织带跨过拉链时拉直，不陷进内衫。
    pts[:, 1] = np.maximum(pts[:, 1]+4, [44, 50, 56, 65, 72, 76, 74, 65, 53, 39])
    P = [(cx-67, -26, 243), (cx-68, -8, 241), (cx-68, 13, 244), (cx-67, 30, 256)]
    N = [(0, -.55, -.84), (0, 0, -1), (0, .55, -.84), (0, .83, -.58)]
    tail = [(cx+99, 15, 441), (cx+99, -9, 441), (cx+95, -36, 432), (cx+79, -53, 420)]
    normal = [(1, .3, 0), (1, 0, 0), (.85, -.5, 0), (.7, -.7, 0)]
    T.strap('web', P+list(map(tuple, pts))+tail, 19, 4, OLIVE, 'coat', N+list(map(tuple, ns))+normal, n=54)
    back = [(cx-67, -24, 243), (cx-65, -43, 254), (cx-59, -57, 278),
            (cx-44, -67, 302), (cx-22, -72, 329), (cx+7, -73, 359),
            (cx+39, -70, 385), (cx+63, -60, 402), (cx+83, -48, 414)]
    T.strap('web_back', back, 20, 4, OLIVE, 'coat', [(0, -.5, -.86), (0, -.8, -.6)]+[(0, -1, 0)]*7, n=31)
    T.strap('pad', back[2:0:-1]+P+list(map(tuple, pts[:3])), 29, 9, '#87865a', 'chest',
            [(0, -1, 0), (0, -.8, -.6)]+N+list(map(tuple, ns[:3])), n=26)
    for i in (3, 4):
        T.frame('adjust', pts[i]+[0, 3, 0], (.78, -.17, -.58), (-.58, -.24, -.78),
                12, 10, 2.3, '#c4b699' if i==3 else MOSS, 'coat', bar=False)
    start = len(c.P.parts)
    T.satchel('sling', (cx+72, -62, 395), 33, 49, 20, 136, OLIVE, MOSS, mode='coat', line='#373522')
    # 软包的底角向里收，上沿顺斜带方向压低。
    for p in c.P.parts[start:]:
        x, d, y = g.R.art(np.asarray(p.v))
        t = np.clip((y-395)/52, -1, 1)
        x -= (x-cx-72)*.18*t*t
        d += .19*(d+62)*(1-t*t)
        y -= .34*(x-cx-72)
        p.v = g.R.P(np.stack([x, d, y], 1))


def build():
    c = Cast('leo', tex=int(os.environ.get('ECHO_TEX', 2048)), side=515)
    c.skin(SKIN, '#e09c7d')
    c.body(chin=230, eye=164, hw=48, hd=-1, sh=(605, -12, 285), el=(639, -7, 395),
           wr=(684, 25, 515), tip=(720, 38, 592), hip=(559, 574), knee=(574, 0, 723),
           ankle=(587, -17, 915), waist=446, crotch=582, nb=251, rarm=31, rleg=44)
    g = G(c)
    head(c)
    jacket(g)
    sleeves(g)
    sling(g)
    jeans(g, '#4a505b', '#2c303d', '#424668', '#303450', 2, 908, None)
    limp(c.P.body)
    clean(c, 'neck', 'jacket', 'tee', 'sleeve', 'arm', 'collar', 'hem', 'boot', 'leg', 'pelvis')
    return g.done()
