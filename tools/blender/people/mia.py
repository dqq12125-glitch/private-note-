# Mia。黄发箍压住偏分刘海，双辫垂到肩后。侧面衣袋按正面的挎包位置调整。
import os
import numpy as np
from kit import facehd
from kit.base import rgb, F32, smoothstep, unit
from kit.cast import Cast
from kit.human import BONES
from kit.locks import Hair
from people.lily import lobe
from people.granny import aline
from people.mom import ribs
from people.scientist import G, clean, armseam, vshirt
from people.fit_champ import Tails, limp

SKIN, ROSY = '#ffe2ca', '#d99980'
KNIT, LOW, INK = '#d2b1d3', '#a07da4', '#664766'
CREAM, APRICOT, BOOT = '#fff8f0', '#efa871', '#805c83'
HAIR, DARK = '#413e48', '#26242e'


def head(g):
    c, R, F, cx = g.c, g.R, g.F, g.cx
    load = facehd._load

    def portrait(path):
        if os.path.basename(path) != 'mia_s.png':
            return load(path)
        a = load(os.path.join(facehd.DIR, 'mia_h_s.png'))
        y, x = np.ogrid[:1260, :2048]
        edge = np.interp(y/4.096, [0, 127, 182, 237, 281, 302, 308],
                         [287, 378, 410, 423, 424, 419, 417])*4.096
        a[:1260][x > edge] = 1
        a[:1260][(x <= edge) & (x > edge-106), :3] = rgb(SKIN)
        return a

    facehd._load = portrait
    try:
        c.face_hd(eyes=((730, 1373), (1319, 1373)), chin=2034, dx=28.8,
                  s_eye=1351, s_chin=2006, hair=(499, 101), sh=(1, 3), gain=.35)
    finally:
        facehd._load = load
    c.egg(crown=58, hw=64, f=72, b=65, mid=129)
    c.head(extra=[R.line('F', [(cx-13, 196), (cx, 199), (cx+13, 196)], '#965d55', 1, alpha=.45)])
    c.ear_pts = [(1.8*x, 1.8*y) for x, y in [(251, 325), (239, 310), (228, 309),
                 (216, 317), (207, 335), (208, 352), (216, 371), (232, 387), (247, 393), (251, 379)]]
    c.ears(cy=166, k=1.03, fwd=11)
    W = [(44, 15, 16, 20), (47, 30, 37, 35), (55, 47, 56, 52), (66, 59, 72, 62),
         (84, 70, 84, 72), (107, 77, 87, 79), (130, 79, 84, 81), (146, 80, 77, 82),
         (165, 83, 73, 81), (181, 84, 66, 76), (196, 77, 58, 65), (207, 67, 51, 53),
         (217, 53, 45, 45)]
    W = [(y, w, f, b, 0, 2.15, min(w, np.interp(y, [132, 156, 185, 217],
         [82, 70, 64, 52])), 0) for y, w, f, b in W]
    h = Hair(c, W, light=HAIR, dark=DARK, ink='#17151e')
    h.tuck(156, 211)
    c.hair_hd((488, 95), fit=False, nape=209)
    # 左眉上方开口，右眉上方是一束较宽的斜刘海。
    E = [(-19, 91), (-6, 142, 0), (-5, 112), (0, 130), (6, 137), (12, 138),
         (13, 114), (16, 142, -.6), (18, 110), (31, 141, 1), (35, 121),
         (45, 147), (54, 155), (68, 145), (79, 150), (86, 151), (93, 165), (102, 190), (106, 206),
         (118, 217), (133, 213), (145, 210), (159, 208), (174, 201), (180, 195),
         (186, 201), (201, 208), (215, 210), (227, 213), (242, 217), (254, 206),
         (258, 190), (267, 165), (274, 151), (281, 150), (292, 145), (306, 155), (319, 147), (326, 118),
         (329, 143, 0), (334, 111)]
    # 去掉侧图里原有的发箍与耳朵颜色。
    def hair(lip):
        mat = h.mat(lip)
        def clean_side(ctx, cur):
            x, d, y = R.art(ctx.pos)
            k = smoothstep(.008, .065, cur[:, 0]-cur[:, 2])
            k = np.maximum(k, smoothstep(.27, .50, cur[:, 0])*smoothstep(126, 151, y))
            return (cur+(rgb(HAIR)-cur)*k[:, None]).astype(F32)
        mat.layers.append(clean_side)
        return mat
    h.mass([('t' if o else 'v', 'A', a, y, *o) for a, y, *o in E], crown=(0, -2),
           rows=18, low=4, skin=hair, wall=(143, c.flat(DARK)))
    # 发箍沿发壳横向包住头顶，向耳根收窄。
    F._bvh = {}
    arc = [(0, 59), (14, 60), (26, 65), (37, 72), (47, 84), (55, 99),
           (62, 115), (68, 131), (73, 142), (76, 150)]
    arc = [(-a, y) for a, y in arc[:0:-1]]+arc
    points, normals = [], []
    for a, y in arc:
        def pos(angle, level):
            return h.ring(np.array([level], float), np.array([angle], float))[0]
        p = pos(a, y)
        normal = unit(np.cross(pos(a, y+1)-pos(a, y-1), pos(a+1, y)-pos(a-1, y)))
        points.append(p+normal*(2.45-4*smoothstep(139, 150, y)))
        normals.append(tuple(normal))
    F.strip('band', points, [3, 8, 14, 19, 22, 19, 14, 8, 3], 4.8,
            c.flat('#ffdb80', R.band('v', .44, .54, '#ffeca2', soft=.02)), 'head',
            out=normals, n=60, both=False, sec=10, line=.31)
    F.strip('strand', [(cx+x, d, y) for x, d, y in [(52, 53, 108), (55, 46, 137),
            (56, 32, 163), (52, 30, 188), (44, 25, 215)]], [18, 15, 12, 9, .8], 10,
            c.flat('#383540'), 'head', n=22, sec=9, line=.35)
    F.strip('wisp', [(cx+x, d, y) for x, d, y in [(71, -7, 113), (79, -15, 146),
            (86, -24, 178), (75, -35, 201), (66, -44, 208)]], [6, 5, 4, 3, .5], 3,
            c.flat(HAIR), 'head', n=18, line=.22)
    braids(g)


def braids(g):
    c, F, cx = g.c, g.F, g.cx
    for s in (1, -1):
        for i in range(5):
            p = np.array([cx+s*(58+i*6.2), -42-i*6, 203+i*10])
            ax = unit(np.array([s*.55, -.52, 1.]))
            across = unit(np.cross(ax, [s, 1., 0]))*(-1)**i
            mat = c.flat(HAIR if i%2 else '#35313c', shade=.25)
            lobe(c, 'braid%d_%d' % (s, i), p+across*5, ax+across*.88, across,
                 18-i, 28-i*1.8, 25-i*1.45, mat, n=10, m=10)
    ax = unit(np.array([.59, -.42, 1.]))
    a = np.arange(18)*np.pi/9
    u = unit(np.cross(ax, [0, 1., 0]))
    ring = np.outer(np.cos(a), u)+np.outer(np.sin(a), np.cross(ax, u))
    F.add(g.R.loft('tie', [[cx+86, -70, 250]+ax*t+ring*r for t, r in
          [(-4, 7), (-3, 10), (0, 11), (3, 10), (4, 7)]], c.flat('#c16a79'), cap0=True, cap1=True,
          line=.37), 'head', both=True)
    # 辫尾沿三条弧线收尖，后面有一绺反翘。
    for i, (tail, radii) in enumerate([
            ([(86, -70, 250), (97, -77, 258), (108, -83, 271), (112, -82, 282), (111, -78, 293)],
             [6, 11, 10, 5, .4]),
            ([(86, -70, 250), (97, -76, 254), (111, -80, 259), (121, -80, 254)], [4, 6, 3, .3]),
            ([(89, -71, 253), (102, -77, 259), (115, -81, 270), (118, -82, 283)], [5, 8, 5, .35])]):
        points = np.array(tail, float)+[cx, 0, 0]
        rr = []
        for pt, tangent, r in zip(points, np.gradient(points, axis=0), radii):
            v = unit(np.cross(tangent, [0., 1., 0.]))
            w = unit(np.cross(v, tangent))
            rr.append(pt+r*(np.outer(np.cos(a), v)+np.outer(np.sin(a), w)*.78))
        F.add(g.R.loft('tuft'+str(i), rr, c.flat(HAIR if i != 1 else DARK),
              cap0=True, cap1=True, line=.33), 'head', both=True)


def cardigan(g):
    c, F, R, cx, X = g.c, g.F, g.R, g.cx, g.X
    body = [(230, 39, 33, 41, 2), (242, 55, 41, 48, 2.1), (254, 85, 48, 55, 2.15),
            (268, 94, 58, 59, 2.2), (294, 88, 71, 62, 2.22), (336, 83, 84, 63, 2.28),
            (371, 82, 78, 60, 2.28), (397, 83, 74, 58, 2.3), (421, 89, 77, 63, 2.32),
            (455, 102, 83, 75, 2.36), (480, 107, 89, 79, 2.35), (494, 105, 88, 78, 2.33),
            (500, 101, 84, 74, 2.3), (522, 104, 86, 77, 2.3)]
    g.top(body)
    c.neck(r=20.5, chest=34, up=41, to=302)
    gap = [(225, 32), (246, 44), (271, 42), (335, 28), (390, 30), (451, 36), (537, 50)]
    def tilt(d, y):
        return smoothstep(450, 522, y)*np.interp(d, [-79, -31, 0, 55, 86], [-39, -22, -12, 4, 10])
    t = Tails(g, body, gap, [(220, 0), (555, 0)], tilt, th=3, n=37)
    mask = g.both([(531, 326), (557, 329), (577, 524), (536, 524)])
    mask += g.both([(563, 416), (628, 416), (628, 526), (563, 526)])
    cloth = F.pic(KNIT, LOW, parts=('knit',), tol=.13, views='FB', no=(SKIN, CREAM, APRICOT), mask=mask)
    t.build('knit', cloth, np.linspace(230, 522, 36), '#96779b', inner=14)
    # 里层贴得很近，减面后内衬的黑线会穿到肩头和后腰。
    for p in c.P.parts:
        if p.name in ('knit', 'knit_r'):
            outer = (np.asarray(p.v)[:, :2]*np.asarray(p.n)[:, :2]).sum(1) >= 0
            p.line = np.where(outer, .42, 0).astype(F32)

    def ribbing(ctx, cur):
        x, d, y = R.art(ctx.pos)
        q = np.abs((y/6.3)%1-.5)
        return (cur+(rgb(LOW)-cur)*(smoothstep(.16, .04, q)*.76)[:, None]).astype(F32)
    t.trim('border', c.flat('#d8b7d9', ribbing), [t.along(y, 0) for y in np.linspace(240, 522, 52)],
           [t.along(y, 15) for y in np.linspace(240, 522, 52)], t=2.4)
    t.trim('hem', c.flat(KNIT, lambda ctx, cur: cur*(1-.16*(np.cos(ctx.uv[:, 0]*232)>.66)[:, None])),
           list(zip(*t.ring(498))), list(zip(*t.ring(522))), t=1.8)
    F._bvh = {}
    for i, (x, y) in enumerate([(547, 341), (549, 383), (553, 427), (559, 472), (566, 516)]):
        g.button('button'+str(i), X(x), y, ('border', 'knit'), r=5.4, t=3.2, col='#9e766d', dark=INK, mode='coat')
        points = [g.seat('hole', X(1023-x-k*.12), y+k, ('border_r', 'knit_r'), .6)[0] for k in [-4, 0, 4]]
        F.strip('hole'+str(i), points, 1.9, 1, c.flat(INK), 'coat', both=False, line=.1, n=5)
    for name, pts, mat, on in [
            ('pocket', [(575, 436), (599, 430), (610, 476), (605, 488), (585, 494)], c.flat('#c8a5ca'), ('knit',)),
            ('lip', [(574, 435), (600, 429), (603, 441), (576, 448)], c.flat('#bd98bf'), ('pocket', 'knit'))]:
        F._bvh = {}
        mat.layers.append(R.line('F', g.q(pts+[pts[0]]), INK, 1.65, taper=.02, both=True,
                                 smooth=False, alpha=.85))
        F.patch(name, g.q(pts), 2.8, on, mat, 'coat', grid=4, puff=.85, line=.39, dense=1.7)
    # 里衫和小圆领。
    m = F.pic(CREAM, '#d8c6c4', parts=('shirt',), views='F', tol=.115, no=(SKIN, KNIT),
              mask=[('F', [(501, 257), (522, 257), (522, 431), (501, 431)])])
    vshirt(g, [(230, 5), (265, 7), (341, 8), (400, 9), (443, 17)],
           [(0, 260), (15, 251), (24, 241), (34, 232), (53, 238)], 440, m, half=54, m=22)
    F._bvh = {}
    F.patch('placket', g.q([(505, 260), (518, 260), (519, 427), (505, 427)]), 1.6,
            ('shirt',), c.flat(CREAM), 'coat', both=False, grid=6, line=.22)
    for i, y in enumerate([274, 311, 349, 382, 409]):
        F._bvh = {}
        g.button('pearl'+str(i), cx, y, ('placket',), r=3.1, t=1.7, col=CREAM, dark='#9c7a6f', mode='coat')
    a = np.radians(np.linspace(48, 312, 46))
    F.add(R.loft('neckband', [g.T.wrap(y, a, off) for y, off in [(220, -14), (219, -9),
          (225, -3), (236, 3), (244, 3), (248, -5)]], c.flat(CREAM), closed=False, line=.33), 'chest')
    F._bvh = {}
    F.patch('collar', g.q([(514, 260), (531, 244), (541, 234), (554, 244), (552, 260),
            (543, 275), (536, 280), (530, 279)]), 5, ('shirt', 'neckband', 'knit'),
            c.flat(CREAM, R.line('F', g.q([(515, 260), (532, 278), (541, 276), (552, 261)]),
                   '#937170', 1.6, both=True)), 'chest', puff=2, rnd=3.2, grid=4, line=.4)
    bag(g)


def bag(g):
    c, F, R, X = g.c, g.F, g.R, g.X
    leather = '#ab849f'
    F.strip('strap', [(X(x), d, y) for x, d, y in [(411, 7, 455), (425, 54, 462),
            (448, 80, 466), (475, 82, 463), (499, 79, 458), (528, 78, 449), (550, 66, 438)]],
            14, 4, c.flat(leather), 'coat', n=34, both=False, line=.38)
    def depth(x, y):
        return 74+.42*(x-X(424))+.055*(y-470)
    c.pillow('bag', g.q([(406, 441), (456, 452), (459, 460), (447, 510), (438, 513),
             (403, 503), (398, 495)]), depth, 20, c.flat('#976e90'), mode='coat',
             rnd=9, grid=6, edge=5, line=.52)
    F._bvh = {}
    F.patch('flap', g.q([(410, 446), (453, 456), (446, 475), (428, 484), (414, 481),
            (404, 470)]), 5, ('bag',), c.flat('#c39cb4', R.line('F', g.q([(405, 469), (414, 480), (429, 482),
             (445, 474), (452, 455)]), INK, 2.2, taper=.05)), 'coat', both=False, rnd=4, grid=4, puff=2, dense=1.9)
    F._bvh = {}
    g.button('snap', X(420), 471, ('flap',), r=4.2, t=2, col='#d9acaa', dark=INK, mode='coat')


def arms(g):
    c, F, X, R = g.c, g.F, g.X, g.R
    st = [((586, 253), (581, 300), -10, 18), ((600, 263), (582, 326), -10, 29),
          ((613, 286), (584, 340), -10, 36), ((626, 318), (588, 366), -10, 37),
          ((642, 367), (596, 393), -9, 35), ((652, 387), (606, 417), -7, 36),
          ((662, 408), (617, 438), -3, 36), ((681, 443), (628, 463), 4, 39),
          ((690, 461), (635, 485), 10, 40), ((689, 476), (642, 495), 14, 35),
          ((685, 485), (651, 497), 16, 25)]
    m = F.pic(KNIT, LOW, parts=('sleeve',), no=(SKIN, APRICOT), tol=.14)
    m.layers.append(armseam(g, LOW, y1=367))
    F.tube('sleeve', g.S(st), m, 'sleeve', n=28, rows=34, cap0=True, cap1=True)
    def cuff(t, r):
        return ((687+t*.44+r, 479+t), (649+t*.44-r, 497+t), 15+t*.27, 25+r)
    F.tube('cuff', g.S([cuff(*v) for v in [(0, -4), (0, 1), (2, 1.4), (20, 1.4),
           (22, 1), (22, -6)]]), ribs(21, KNIT, LOW, w=.14), 'arm', n=31, cap1=True)
    g.T.hand((X(677), 21, 507), (X(719), 32, 580), s=.9, curl=.12, splay=1.93, sk=SKIN, dark=ROSY)
    for p in c.P.parts:
        if not p.name.startswith(('hand', 'finger', 'thumb')):
            continue
        x, d, y = R.art(np.array(p.v))
        side = np.sign(x-g.cx)
        u = abs(x-g.cx)-165.5-.57*(y-507)
        v = d-21-.15*(y-507)
        a = .68*smoothstep(507, 551, y)
        cs, sn = np.cos(a), np.sin(a)
        x += side*((cs-1)*u-sn*v)
        d += sn*u+(cs-1)*v
        p.v = R.P(np.stack([x, d, y], 1))
        nx, nd, nz = np.asarray(p.n).T
        p.n = np.stack([cs*nx+side*sn*nd, cs*nd-side*sn*nx, nz], 1).astype(F32)


def lower(g):
    c, F, R, X = g.c, g.F, g.R, g.X
    skirt = [(422, 73, 67, 50, 2.2), (446, 78, 70, 56, 2.22), (487, 88, 73, 64, 2.25),
             (529, 99, 78, 70, 2.3), (593, 117, 88, 88, 2.3), (650, 128, 98, 102, 2.32)]
    peach = F.pic(APRICOT, '#c47d57', parts=('skirt',), tol=.14, no=(KNIT, LOW, CREAM),
                  mask=[('B', [(355, 622), (673, 622), (673, 702), (355, 702)])])
    def pleat(ctx, cur):
        x, d, y = R.art(ctx.pos)
        edge = smoothstep(602, 656, y)*smoothstep(0, -34, d)
        p = cur+(rgb(APRICOT)-cur)*edge[:, None]
        v = abs(x-c.cx)-.32*(y-424)
        return (p*(1-.12*smoothstep(435, 622, y)*np.exp(-(v/7)**2))[:, None]).astype(F32)
    peach.layers.append(pleat)
    hem = aline(g, skirt, peach, 424, 650, nf=9, amp=8, drop=33, n=84)
    hem.wmode = 'coat'
    x, d, y = R.art(np.array(hem.v))
    y += smoothstep(568, 650, y)*(3*np.cos(8*np.arctan2(x-c.cx, d))-5*smoothstep(0, -70, d))
    hem.v = R.P(np.stack([x, d, y], 1))
    g.top(skirt)
    g.T.girdle('waist', c.flat('#eca473', R.band('y', 440, 444, '#9f5d42')), lambda x, d: 433+0*x,
               9, t=3, mode='coat')
    leg = [(568, 554, 38, 0, 45), (603, 556, 36, 1, 43), (650, 559, 31, 3, 39),
           (689, 561, 27, 4, 33), (709, 562, 26, 1, 32), (733, 566, 24, -6, 30),
           (759, 570, 26, -13, 32), (779, 571, 26, -17, 31), (814, 571, 22, -18, 27),
           (846, 571, 18, -18, 22), (876, 571, 16, -18, 20), (904, 571, 16, -18, 18)]
    F.pants(F.pic('#503d42', '#32252d', parts=('leg', 'pelvis'), tol=.13, no=(APRICOT, BOOT)),
            [(492, 69, 51, 48, 2.2), (520, 79, 54, 56, 2.24), (550, 82, 51, 55, 2.2)],
            [(y, X(x), w, d, r, r) for y, x, w, d, r in leg], 553, n=23)
    g.T.workboot((X(571), -18), turn=8, shift=12, col=BOOT, dark='#63426b', cuff='#b493a8',
                 sole='#382836', lace='#433048', ink='#2e1d36', cuffs=False,
                 ey=(868, 927), bow=866, w=23.5, up=850)
    for part in c.P.parts:
        if part.name.startswith('boot_tongue'):
            part.skin = c.flat(BOOT)
        if part.name.startswith('boot_rim'):
            x, d, y = R.art(np.asarray(part.v))
            y = 850+(y-850)*1.8+3
            x += np.sign(x-g.cx)*(abs(x-g.cx)-59.5)*.055
            part.v = R.P(np.stack([x, d, y], 1))


def build():
    c = Cast('mia', tex=int(os.environ.get('ECHO_TEX', 2048)), side=514, cx=511)
    c.skin(SKIN, ROSY)
    c.body(chin=223, eye=158, hw=54, hd=1, sh=(592, -10, 280), el=(629, -8, 396),
           wr=(677, 21, 507), tip=(719, 32, 580), hip=(554, 552), knee=(562, 1, 709),
           ankle=(571, -18, 909), waist=429, crotch=553, nb=240, rarm=23, rleg=36, gait=.78)
    g = G(c)
    head(g)
    cardigan(g)
    arms(g)
    lower(g)
    limp(c.P.body)
    # 裙面分区控制描边，让远看减面时保留跑步中弯折的裙褶。
    for p in c.P.parts:
        if p.name != 'skirt':
            continue
        v = np.asarray(p.v, float)
        # 导出时保留四根骨骼，权重按字节量化。
        w = c.P.body.weights(v, p.wmode)
        idx = np.argsort(-w, axis=1)[:, :4]
        w = np.take_along_axis(w, idx, axis=1)
        w[w < .01] = 0
        wb = np.rint(255*w/w.sum(1, keepdims=True)).astype(int)
        wb[:, 0] += 255-wb.sum(1)
        thigh = [BONES.index('thigh'+s) for s in 'LR']
        leg = (wb*np.isin(idx, thigh)).sum(1)/255
        p.line = (np.where(v[:, 1] > 0, .12+.43*leg, .55)).astype(F32)
    clean(c, 'hair', 'tuft', 'braid', 'strand', 'knit', 'border', 'cuff', 'sleeve', 'waist', 'skirt',
          'leg', 'boot', 'pelvis', 'shirt', 'placket', 'neck', 'collar', 'pocket', 'bag')
    return g.done()
