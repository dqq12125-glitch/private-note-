# 第零岛的渔夫 Tom。帽沿后低前高，衬衣袖口卷到小臂，背心下摆在带扣两边分开。
import os
import numpy as np
from kit import facehd
from kit.base import rgb, smoothstep
from kit.cast import Cast
from kit.locks import Hair
from people.scientist import G, clean, armseam, revers, vshirt
from people.farmer import strawhat
from people.fit_champ import limp

SK, TAN = '#f7cba8', '#cd896b'
BLUE, SHADOW = '#a6c4d0', '#688696'
VEST, EDGE, SEAM = '#e6a867', '#ffc781', '#70442f'
DENIM, BOOT = '#59616d', '#403d3b'


def head(g):
    c = g.c
    load = facehd._load

    def profile(path):
        if os.path.basename(path) != 'fisher_s.png':
            return load(path)
        a = load(os.path.join(facehd.DIR, 'fisher_h_s.png'))
        y, x = np.ogrid[:824, :2048]
        border = np.interp(y, [0, 460, 605, 699, 784, 824], [1450, 1450, 1460, 1469, 1476, 1473])
        a[:824][x >= border] = 1
        a[:824][(x < border) & (x > border - 120), :3] = rgb(SK)
        return a

    facehd._load = profile
    try:
        c.face_hd(eyes=((839, 1002), (1221, 1003)), chin=1577, dx=23.8, s_eye=881, s_chin=1381)
    finally:
        facehd._load = load
    c.ear_pts = [(x*900/512, y*900/512) for x, y in [
        (232, 200), (222, 202), (213, 212), (209, 227), (215, 243), (229, 259),
        (239, 267), (246, 265), (251, 251), (252, 229), (245, 211)]]
    c.egg(crown=65, hw=55, f=63, b=54, mid=129)
    h = Hair(c, [(93, 53, 64, 59), (107, 59, 67, 65), (121, 61, 68, 67),
                 (137, 60, 67, 67), (152, 57, 63, 64), (166, 53, 60, 58),
                 (178, 47, 56, 51), (192, 40, 48, 43), (201, 35, 43, 39)],
             light='#715848', dark='#493934', ink='#2d221e')
    def point(v, u, y):
        a, b = h.xy(v, u, y)
        return c.cx+a, b
    cut = {'F': [(0, 558), (242, 426), (316, 350), (511, 313), (712, 352), (820, 552)],
           'S': [(0, 404), (300, 360), (600, 324), (1000, 330)],
           'B': [(0, 372), (284, 417), (510, 438), (740, 418), (1000, 370)]}
    c.hair_hd((463, 128), fit=False, nape=195,
              sub={v: [[point(v, *p) for p in pts + [(1100, -100), (-100, -100)]]] for v, pts in cut.items()},
              seeds={v: point(v, u, y) for v, u, y in [('F', 288, 428), ('S', 330, 456), ('B', 520, 508)]})
    c.head(extra=[h.sideburn([(574, 343), (528, 391), (516, 468), (497, 458), (463, 384)]),
                  g.R.area('F', g.q([(454, 98), (569, 98), (562, 134), (514, 124), (462, 134)]),
                           TAN, alpha=.45, soft=1.5)])
    c.ears(cy=166, k=.94, fwd=7)
    h.tuck(150, 193, amt=11)
    edge = [(56, 119), (65, 128), (73, 145, -1), (79, 137), (90, 139), (103, 153),
            (110, 176), (118, 183), (129, 192, 1), (135, 187), (143, 196, 1),
            (150, 190), (158, 197, 1), (165, 193), (172, 198, 1), (180, 194)]
    fringe = [(-44, 111), (-36, 127, 1), (-26, 109), (-11, 102), (1, 119, 2),
              (4, 107), (19, 120, 2), (21, 109), (37, 125, 1), (43, 115)]
    h.mass([('t' if o else 'v', 'A', a, y, *o)
            for a, y, *o in fringe + edge + [(-a, y, *o) for a, y, *o in edge[-2::-1]]],
           crown=(0, 0), rows=12, low=4)
    # 取编织纹，放宽檐圈，帽顶改成渔夫的平顶。
    strawhat(c, g.F)
    for p in c.P.parts:
        if p.name.startswith('hat'):
            x, d, y = g.R.art(np.asarray(p.v))
            if p.name == 'hat_brim':
                k = smoothstep(69, 121, np.hypot(x-g.cx, d))
                d *= 1 + .105*k
                y += k*(1 + d*.028) - 4*smoothstep(0, 64, d)
                # 帽沿中心留出刘海，前缘微垂，侧边编草有几道缺口。
                angle = np.arctan2(x-g.cx, d)
                fray = np.sin(angle*39)*np.sin(angle*27)*smoothstep(.90, 1, k)
                x += 2.1*fray
                y += 1.4*fray
            elif p.name == 'hat_band':
                y -= 4*smoothstep(0, 64, d)
            elif p.name == 'hat':
                k = smoothstep(95, 51, y)
                x += .095*k*(x-g.cx)
                d *= 1 + .09*k
                y -= 2*k + 4*smoothstep(0, 64, d)*smoothstep(59, 96, y)
            p.v = g.R.P(np.stack([x, d, y], 1))


def vest(g):
    c, F, X, R = g.c, g.F, g.X, g.R
    rows = [(218, 35, 31, 47, 2), (229, 55, 38, 57, 2), (240, 77, 45, 65, 2.1),
            (250, 92, 51, 71, 2.2), (264, 94, 57, 77, 2.25), (282, 95, 66, 81, 2.3),
            (315, 96, 75, 84, 2.32), (355, 96, 80, 82, 2.35), (387, 97, 83, 79, 2.35),
            (415, 96, 85, 76, 2.4), (431, 99, 86, 77, 2.4), (464, 101, 85, 79, 2.4),
            (487, 100, 82, 78, 2.4), (502, 100, 80, 76, 2.4)]
    op = [(218, 27), (239, 39), (260, 40), (284, 34), (310, 22), (346, 2),
          (364, 1), (465, 1), (480, 4), (493, 10), (502, 22)]
    def tilt(d, y):
        return 8*smoothstep(450, 502, y)*d/80 - 7*smoothstep(246, 218, y)*smoothstep(0, -45, d)
    def trim(ctx, cur):
        x, d, y = R.art(ctx.pos)
        gap = np.abs(x-g.cx) - np.interp(y, *np.array(op).T)
        border = 278 + .0014*(x-g.cx)**2 - 10*(d < 0)
        edge = np.minimum.reduce([np.where(d > 0, gap, 100), 502 + tilt(d, y)-y, np.abs(y-border)+2])
        base = np.where((y < border)[:, None], rgb('#9e724c'), cur)
        base = np.where((edge < 6)[:, None], rgb(EDGE), base)
        return np.where(((np.abs(edge-6) < .8) | (edge < 1.3))[:, None], rgb(SEAM), base)
    m = F.pic(VEST, '#d5a36f', views='FB', parts=('vest',), no=(BLUE, SK, DENIM),
              mask=[('F', [(393, 203), (630, 203), (630, 511), (393, 511)]),
                    ('B', [(394, 209), (630, 209), (630, 289), (394, 289)])])
    m.layers.append(trim)
    F.coat('vest', rows, m, 218, 502, rows=41, n=72, open=op, lining=SEAM, tilt=tilt, mode='coat')
    c.neck(r=26, to=301, chest=46, up=44)
    vshirt(g, [(217, 6), (324, 8), (501, 12)], [(0, 285), (19, 260), (32, 223), (53, 219)], 490,
           c.flat(BLUE, R.line('F', g.q([(506, 290), (506, 347)]), '#426174', 1.4),
                  R.line('F', g.q([(511, 286), (529, 275), (537, 269), (533, 262), (541, 252)]),
                         '#416070', 1.6, both=True, smooth=False)), half=53)
    for y in (297, 332):
        g.button('shell'+str(y), X(512), y, ('shirt',), 3.6, 2.2, '#7993a1', SHADOW, 'coat')
    revers(g, [[(531, 42, 260), (532, 44, 255), (534, 47, 250), (547, 48, 260), (565, 47, 271)],
               [(538, 32, 247), (539, 34, 237), (541, 36, 231), (555, 36, 244), (562, 35, 254)],
               [(542, 8, 235), (544, 10, 219), (549, 10, 212), (554, 7, 226), (558, 5, 239)],
               [(540, -22, 230), (541, -25, 213), (543, -28, 203), (548, -35, 211), (553, -40, 224)],
               [(527, -37, 226), (527, -41, 207), (528, -44, 199), (533, -48, 209), (536, -53, 219)],
               [(511.5, -42, 225), (511.5, -45, 206), (511.5, -48, 197), (511.5, -52, 206), (511.5, -56, 217)]],
            BLUE, SHADOW, ink='#32404c', lift=3.3, n=51)
    # 四只带侧褶的口袋，上下两排宽度、袋深不同。
    for i, (l, r, y, b) in enumerate([(541, 594, 318, 379), (539, 605, 421, 488)]):
        name = 'cargo'+str(i)
        bag = [(l, y-2), (r-2, y-2), (r, b-6), (r-4, b-1), (l+6, b+1), (l, b-3)]
        lid = [(l+1, y+1), (r-3, y+1), (r, y+15), (r-4, y+21), (l+7, y+23)]
        folds = [l+20, l+34] if not i else [l+42, l+46]
        lines = [R.line('F', g.q([(x, y+11), (x+2, y+38), (x+1, b-4)]), '#965533', 1.7, both=True) for x in folds]
        def patch(n, pts, t, on, col, *extra):
            F._bvh = {}
            F.patch(n, g.q(pts), t, on, c.flat(col, R.line('F', g.q(pts+[pts[0]]), SEAM, 2.05,
                    both=True, smooth=False, taper=.01), *extra), 'coat', rnd=3, grid=6, puff=2, line=.46)
        patch(name, bag, 10+i*2, ('vest',), VEST, *lines)
        patch(name+'_lid', lid, 3, (name,), '#edb475')
        x = (l+r)/2 + 5
        patch(name+'_tab', [(x-5, y+13), (x+5, y+13), (x+5, y+18), (x-5, y+18)], 1.6, (name+'_lid',), '#c18a54')
    # 横拉链与中央拉链，拉片单独搭。右胸一只挂环。
    def strip(name, pts, width, col, both=True, depth=2):
        F._bvh = {}
        pp = [g.seat(name, X(x), y, 'vest', depth)[0] for x, y in pts]
        if name in ('slider', 'center'):
            pp = [(g.cx+(0 if name=='slider' else 1.65), c.at(g.cx+3, y)+depth, y) for x, y in pts]
        F.strip(name, pp, width, 2.4, c.flat(col), 'coat', n=max(8, len(pp)*2), both=both, line=.27)
    strip('zip', [(x, 400-(x-535)*.025) for x in range(535, 602, 8)], 5, '#b19978')
    strip('pull', [(539, 398), (539, 403), (541, 414)], 4, '#89735c', depth=4)
    strip('center', [(513.5, y) for y in range(347, 474, 8)], 4, '#604534')
    strip('slider', [(516, 344), (515, 352), (515, 367)], 6, '#b39978', False, 5)
    strip('loop', [(573+9*np.cos(t), 296+9*np.sin(t)) for t in np.linspace(-.55, 3.7, 11)], 3.6, '#50392c', False, 4)
    strip('leather', [(566, 292), (574, 294), (581, 294)], 7, '#a76d42', False, 3)


def sleeves(g):
    c, F, R, X = g.c, g.F, g.R, g.X
    st = [((591, 249), (589, 299), -16, 23), ((613, 256), (597, 316), -16, 35),
          ((626, 268), (598, 337), -16, 42), ((637, 293), (600, 355), -16, 45),
          ((646, 322), (603, 372), -16, 44), ((654, 351), (607, 389), -15, 42),
          ((666, 373), (613, 406), -14, 43), ((666, 388), (617, 421), -11, 40),
          ((674, 404), (626, 433), -7, 36)]
    m = F.pic(BLUE, SHADOW, parts=('sleeve', 'roll'), no=(VEST, SK), tol=.16)
    m.layers.append(armseam(g, '#3e505b', y1=370))
    F.tube('sleeve', g.S(st), m, 'sleeve', rows=32, cap0=True)
    fold = [((672, 394), (623, 418), -10, 36), ((677, 398), (618, 422), -9, 41),
            ((679, 409), (620, 432), -6, 43), ((685, 425), (628, 450), 0, 42),
            ((682, 433), (635, 454), 2, 35), ((678, 431), (637, 450), 1, 22)]
    F.tube('roll', g.S(fold), m, 'arm', rows=16, cap1=True)
    arm = [((675, 421), (634, 438), 0, 24), ((681, 449), (641, 462), 9, 25),
           ((688, 479), (657, 492), 19, 22), ((696, 505), (668, 511), 29, 18),
           ((698, 519), (672, 523), 33, 16), ((695, 525), (677, 529), 34, 12)]
    F.tube('arm', g.S(arm), F.pic(SK, TAN, parts=('arm',), views='F', no=(BLUE, VEST)), 'arm', rows=14)
    g.T.hand((X(684), 31, 511), (X(705), 40, 587), s=.94, sk=SK, dark=TAN, splay=1.7, curl=.26, thin=1.06)
    for p in c.P.parts:
        if p.name.startswith(('hand', 'finger', 'thumb')):
            x, d, y = R.art(np.asarray(p.v))
            s = np.sign(x-g.cx)
            u, v = np.abs(x-g.cx)-172.5-(y-511)*.276, d-31-(y-511)*.12
            a = .54*smoothstep(514, 553, y)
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
    c, F, X, R = g.c, g.F, g.X, g.R
    pelvis = [(476, 87, 67, 65, 2.3), (510, 91, 68, 70, 2.3), (540, 96, 68, 71, 2.3),
              (565, 98, 65, 70, 2.3), (585, 98, 61, 66, 2.3)]
    leg = [(600, 563, 47, -1, 59), (629, 568, 44, 0, 56), (680, 573, 42, 0, 52),
           (716, 576, 41, -1, 50), (733, 576, 39, -3, 49), (748, 578, 41, -7, 48),
           (779, 580, 44, -12, 50), (794, 582, 40, -14, 46), (803, 583, 35, -15, 42), (808, 583, 32, -16, 36)]
    m = F.pic(DENIM, '#3d4350', parts=('pelvis', 'leg'), no=(VEST, BOOT), tol=.15,
              mask=[('B', [(416, 493), (611, 493), (611, 580), (416, 580)])])
    F.pants(m, pelvis, [(y, X(x), w, d, r, r) for y, x, w, d, r in leg], 587)
    F.patch('jean_pocket', g.q([(537, 517), (592, 512), (594, 554), (566, 573), (539, 560)]),
            2, ('pelvis',), c.flat(DENIM), 'pants', ang=180, line=.45)
    g.top(pelvis)
    g.T.girdle('belt', c.flat('#644a3b'), lambda x, d: 498+6*d/70, 10, mode='coat')
    g.T.frame('buckle', (g.cx, 73, 501), (1, 0, 0), (0, 0, -1), 16, 12, 2, '#a59882', 'coat')
    leather = F.pic(BOOT, '#29272b', '#514e49', parts=('boot',), no=(DENIM,), tol=.14, side=F.boot_side(), sdir=F.boot_dir)
    F.boot(leather, c.flat('#272526'), (X(584), -17, -17), 30,
           [(799, -59), (840, -54), (890, -50), (912, -50), (935, -54), (965, -54)],
           [(24, 799), (21, 841), (15, 895), (17, 911), (28, 926), (45, 936),
            (64, 941), (74, 945), (80, 953), (81, 967)],
           [(-56, 0, 0), (-54, 13, 0), (-46, 21, 0), (-28, 27, 0), (0, 26, 1),
            (24, 29, 2), (49, 32, 3), (68, 28, 2), (79, 17, 1), (83, 0, 0)],
           [(-56, 956, 975), (-19, 958, 977), (-14, 960, 971), (2, 963, 975), (37, 968, 981),
            (66, 966, 980), (83, 961, 976)], (29, 2.3),
           [965, 959, 953, 948, 943, 939, 934, 928, 921, 912, 900, 884, 860, 835, 815, 799],
           n=36, rim=c.flat('#35312e'))
    for p in c.P.parts:
        if p.name.startswith('boot'):
            x, d, y = R.art(np.asarray(p.v))
            x += (x-g.cx-np.sign(x-g.cx)*72.5)*.24*smoothstep(899, 800, y)
            p.v = R.P(np.stack([x, d, y], 1))


def build():
    c = Cast('fisher', tex=int(os.environ.get('ECHO_TEX', 2048)), side=508)
    c.skin(SK, TAN)
    c.body(chin=225, eye=151, hw=46, hd=-3, sh=(608, -16, 280), el=(644, -11, 393),
           wr=(684, 31, 514), tip=(705, 40, 589), hip=(562, 578), knee=(576, -2, 730),
           ankle=(584, -17, 910), waist=475, crotch=587, nb=240, rarm=28, rleg=46)
    g = G(c)
    head(g)
    vest(g)
    sleeves(g)
    trousers(g)
    limp(c.P.body)
    clean(c, 'vest', 'collar', 'shirt', 'cargo', 'sleeve', 'arm', 'leg', 'pelvis', 'boot', 'neck', 'hat')
    return g.done()
