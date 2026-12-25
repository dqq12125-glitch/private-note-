# 护林员。两套制服共用裁剪和配件，各自按三视图量肩、腰和四肢。
import os
import numpy as np
from kit.base import rgb, smoothstep, F32
from kit.cast import Cast
from kit.locks import Hair
from people.scientist import G, clean, armseam, vshirt, revers
from people.fit_champ import limp

SHIRT, DARK, SEAM = '#a3a370', '#72734e', '#454330'
VEST, EDGE, INK = '#91654b', '#a47755', '#492f24'
PANTS, SHADE = '#55553d', '#373729'
SKIN, TAN = '#f6c59f', '#cc8868'


def felt(g, female=False):
    # 帽檐前缘轻微波浪，两角下方露出深色的檐底。帽顶压槽与左右两处指窝。
    c, R, F = g.c, g.R, g.F
    col, shadow, band = ('#a69a5c', '#665e39', '#684531') if female else ('#b78e64', '#79583f', '#583c2e')
    a = np.linspace(0, 2*np.pi, 72, endpoint=False)
    u, v = np.sin(a), np.cos(a)
    base = 113 if female else 119
    def ring(w, l, y, pinch=0):
        k = np.exp(-((np.abs(u)-.57)/.26)**2) * np.maximum(0, v)**.5
        return np.stack([g.cx+(w-pinch*k)*u, (l-pinch*k)*v, y+0*u], 1)
    top = [ring(w, l, y+4*v**4*smoothstep(58, 44, y), s) for w, l, y, s in [
        (55, 60, base+3, 0), (61, 69, base, 0), (58, 66, 96, 0), (54, 62, 79, 1),
        (51, 58, 72, 5), (48, 54, 66, 9), (42, 49, 61, 10), (36, 44, 56, 8),
        (29, 40, 51, 4), (23, 36, 47, 1), (17, 32, 44, 0), (12, 28, 44, 0),
        (8, 23, 47, 0), (5, 15, 50, 0)]]
    def press(ctx, cur):
        x, d, y = R.art(ctx.pos)
        t = np.abs(x-g.cx)
        q = ((t-28-.75*(y-65))/8.8)**2+((y-65)/13)**2
        k = smoothstep(1.18, .86, q)*smoothstep(6, 22, d)
        k = np.maximum(k, smoothstep(13, 6, t)*smoothstep(54, 47, y))
        rim = smoothstep(.26, .04, np.abs(q-1))*smoothstep(10, 25, d)
        lit = smoothstep(27, 41, t)*smoothstep(102, 69, y)
        out = cur+(rgb(shadow)-cur)*(k*.85+rim*.54+lit*.15)[:, None]
        return out.astype(F32)
    F.add(R.loft('hat_crown', top, c.flat(col, press, shade=.29), cap1=(g.cx, 0, 51), line=.52), 'head')
    def brim(t, z):
        y = base-6*v + t*(8-6*v+4*np.cos(4*a)*np.maximum(v, 0) - 5*u**4) + z
        return ring(49+65*t, 57+65*t, y)
    def underside(ctx, cur):
        return cur+(rgb(shadow)-cur)*smoothstep(.24, -.44, ctx.nrm[:, 2])[:, None]
    lip = [brim(t, z) for t, z in [(0, 0), (.26, 0), (.58, 0), (.9, 0), (.988, .1),
          (1, 1.3), (.99, 3), (.91, 3.2), (.6, 3.3), (.25, 3.3), (0, 3.3)]]
    F.add(R.loft('hat_brim', lip, c.flat(col, underside, shade=.16), line=.53), 'head')
    rr = [ring(62+z*.18+o, 70+z*.18+o, base+z-5*v)
          for z, o in [(-2, -5), (2, 0), (1, 1), (-3, 1), (-13, 1), (-15, .6), (-15, -4)]]
    F.add(R.loft('hat_band', rr, c.flat(band, shade=.22), line=.46), 'head')
    if female:
        for i, t in enumerate([.78, .94, 1.1, 1.26]):
            s, co = np.sin(t), np.cos(t)
            F.strip('hat_loop'+str(i), [(g.cx+(64+.18*z)*s, (72+.18*z)*co, base+z-5*co)
                    for z in (-16, -7, 1)], 5.5, 2.2, c.flat('#825039'), 'head',
                    n=5, both=False, out=(s, co, 0), line=.3)


def haircap(c, W, female=False):
    # 从高清头部图只取帽檐下的头发，避开帽檐与后领。
    lt, dk, ink = ('#ae5839', '#743325', '#402018') if female else ('#67493a', '#463027', '#281d18')
    H = Hair(c, W, light=lt, dark=dk, ink=ink)
    def pos(v, u, y):
        x, b = H.xy(v, u, y)
        return c.cx+x, b
    cut = {'F': [(0, 495), (220, 480), (300, 370), (700, 370), (780, 480), (1000, 495)],
           'S': [(0, 445), (500, 390), (1000, 355)], 'B': [(0, 440), (500, 466), (1000, 440)]}
    if female:
        cut = {'F': [(0, 482), (235, 471), (260, 364), (740, 364), (765, 471), (1000, 482)],
               'S': [(0, 420), (470, 348), (1000, 333)], 'B': [(0, 420), (500, 441), (1000, 420)]}
    c.hair_hd((459, 137), fit=False, nape=203 if female else 193,
              sub={v: [[pos(v, *p) for p in pts+[(1100, -100), (-100, -100)]]] for v, pts in cut.items()},
              seeds={v: pos(v, u, y) for v, u, y in [('F', 277, 423), ('S', 325, 482), ('B', 500, 544)]})
    H.light = rgb(lt)
    return H


def head(g):
    c = g.c
    c.face_hd(eyes=((821, 1080), (1230, 1080)), chin=1719, dx=24, s_eye=1001, s_chin=1550)
    c.egg(crown=72, hw=54, f=60, b=52, mid=130)
    c.ear_pts = [(1.8*x, 1.8*y) for x, y in [(221, 220), (211, 222), (203, 230), (200, 243),
                 (203, 259), (212, 272), (226, 286), (235, 286), (240, 275), (240, 258), (236, 236), (229, 223)]]
    H = haircap(c, [(92, 51, 55, 50), (114, 57, 62, 60), (132, 59, 62, 63),
                (145, 57, 59, 62), (160, 54, 56, 58), (176, 48, 53, 50), (190, 39, 47, 43), (197, 34, 44, 40)])
    c.head(extra=[H.sideburn([(585, 380), (569, 439), (532, 474), (507, 541), (498, 544), (488, 521),
                             (476, 467), (431, 435), (400, 487), (385, 545), (304, 586), (330, 407)]),
                  g.R.band('y', 80, 132, '#bf7856', alpha=.42, soft=3)])
    c.ears(cy=165, k=.97, fwd=10)
    H.tuck(147, 191, amt=11)
    edge = [(0, 109), (27, 109), (46, 111), (57, 125), (67, 142, 1), (75, 140), (83, 143),
            (94, 145), (103, 157), (112, 176), (122, 181), (129, 190, 1), (136, 185),
            (144, 192, .5), (151, 188), (158, 193, 1), (164, 190), (172, 193, 1), (180, 191)]
    E = [('t' if o else 'v', 'A', a, y, *o) for a, y, *o in edge]
    H.mass(E+[(k, v, -a, y, *o) for k, v, a, y, *o in E[-2:0:-1]], crown=(0, 1), rows=12, low=4)
    felt(g)


def patch(g, name, poly, on, col, height, mode='coat', ang=0, extra=(), grid=6, puff=.6):
    g.F._bvh = {}
    g.F.patch(name, g.q(poly), height, (on,), g.c.flat(col, *extra, shade=.25),
              mode, ang=ang, rnd=1.8, bev=.9, grid=grid, puff=puff, line=.44)


def vest(g, rows, gap, female=False):
    c, F, R, X = g.c, g.F, g.R, g.X
    end = rows[-1][0]
    def tilt(d, y):
        return (9 if female else 7)*smoothstep(end-56, end, y)*d/74-9*smoothstep(251, 220, y)*smoothstep(0, -41, d)
    def piping(ctx, cur):
        x, d, y = R.art(ctx.pos)
        t = np.abs(x-g.cx)
        front = t-np.interp(y, *np.array(gap).T)
        hem = end+tilt(d, y)-y
        shoulder = np.where(d>0, 294+.11*(t-50), 280+.0007*t*t)
        # 袖窿压边和肩缝在前后片连成一圈。
        side_edge = np.interp(y, *np.array(rows).T[:2])-t
        binding = np.where(y<shoulder+26, np.abs(side_edge-5), 99)
        line = np.minimum.reduce([np.where(d>0, np.abs(front-5), 99), np.abs(hem-18),
                                  np.abs(y-shoulder), np.abs(y-shoulder-4), binding])
        if female:
            darts = np.abs(t-(56+.0005*(y-370)**2))
            line = np.minimum(line, np.where((y>shoulder+4)&(hem>18), darts, 99))
        back = smoothstep(6, -32, d)[:, None]
        cloth = rgb(VEST)*(1-.11*smoothstep(342, 420, y)[:, None])
        cur = cur+(cloth-cur)*back*.96
        o = cur+(rgb(INK)-cur)*(.77*smoothstep(1.45, .33, line))[:, None]
        return o.astype(F32)
    m = F.pic(VEST, EDGE, '#714935', parts=('vest',), views='FB', no=(SHIRT, PANTS, SKIN),
              mask=[('F', [(388, 196), (635, 196), (635, 383), (388, 383)]),
                    ('B', [(380, 180), (642, 180), (642, 401), (380, 401)])]
                   +g.both([(560, 389), (615, 389), (615, 476), (560, 476)]))
    m.layers.append(piping)
    for fold in [[(514, 318), (518, 359), (520, 401)], [(544, 296), (554, 328), (569, 357)],
                 [(519, 435), (551, 427), (573, 415)]]:
        m.layers.append(R.line('B', g.q(fold), '#583926', 1.65, alpha=.52, taper=.4))
    m.layers.append(R.area('B', g.q([(473, 400), (505, 411), (541, 409), (569, 396),
                                    (553, 412), (526, 422), (501, 417)]), '#553122', alpha=.36, soft=2))
    F.coat('vest', rows, m, rows[0][0], end, rows=37, n=68, open=gap, lining='#503428',
           tilt=tilt, mode='coat', lip=12, back=(c.flat('#60412f'), 286, 5))
    c.neck(r=23 if female else 29, to=302, chest=41, up=48)
    waist = 462 if female else 486
    mat = F.pic(SHIRT, DARK, parts=('shirt',), views='F', no=(VEST, SKIN),
                mask=[('F', [(463, 218), (562, 218), (562, 331), (463, 331)]),
                      ('F', [(501, 280), (522, 280), (522, 480), (501, 480)])])
    mat.layers.append(R.line('F', g.q([(512, 281), (535, 267), (533, 256), (540, 250)]),
                             SEAM, 1.5, both=True, smooth=False))
    vshirt(g, [(216, 5), (297, 7), (410, 9), (waist, 13)], [(0, 281), (18, 253), (30, 226), (39, 235), (54, 252)],
           waist+1, mat, half=54, m=31)
    F.patch('placket', g.q([(505, 290), (518, 281), (518, waist-8), (505, waist-8)]), 1.6,
            ('shirt',), c.flat(SHIRT, R.line('F', g.q([(506, 289), (506, waist-9)]), SEAM, 1.6, taper=.03)),
            'coat', both=False, grid=7, rnd=1)
    F._bvh = {}
    for i, y in enumerate(np.linspace(296, waist-28, 5)):
        g.button('button'+str(i), X(512), y, ('placket',), 3.6, 2.15, '#868357', SEAM, 'coat')
    revers(g, [[(531, 42, 262), (532, 44, 255), (535, 47, 250), (547, 48, 258), (562, 47, 266 if female else 275)],
               [(538, 32, 247), (539, 34, 237), (541, 36, 231), (555, 36, 244), (562, 35, 254)],
               [(542, 8, 235), (544, 10, 219), (549, 10, 212), (554, 7, 226), (558, 5, 239)],
               [(540, -22, 230), (541, -25, 213), (543, -28, 203), (548, -35, 211), (553, -40, 224)],
               [(527, -37, 226), (527, -41, 207), (528, -44, 199), (533, -48, 209), (536, -53, 223)],
               [(511.5, -42, 225), (511.5, -45, 206), (511.5, -48, 197), (511.5, -52, 206), (511.5, -56, 220)]],
            SHIRT, DARK, ink=SEAM, lift=3.3, n=48)
    if female:
        patch(g, 'chest', [(534, 302), (551, 300), (553, 358), (535, 354)], 'shirt', SHIRT, 2)
        patch(g, 'flap', [(533, 302), (551, 300), (553, 316), (535, 320)], 'chest', '#aeae7d', 2)
        slit = [(568, 400), (593, 423), (593, 431), (567, 409)]
    else:
        bag = [(554, 320), (598, 319), (599, 370), (592, 375), (560, 375), (556, 371)]
        lid = [(554, 316), (598, 316), (599, 332), (581, 340), (555, 333)]
        def stitch(p):
            return R.line('F', g.q(p), INK, 1.4, both=True, taper=.01, smooth=False)
        patch(g, 'chest', bag, 'vest', VEST, 5,
              extra=[stitch([(x, 327), (x+1, 374)]) for x in [576, 586]]+[stitch(bag+[bag[0]])])
        patch(g, 'flap', lid, 'chest', EDGE, 2.7, extra=[stitch(lid+[lid[0]])])
        F._bvh = {}
        g.button('snap', X(581), 330, ('flap',), 3.65, 2, '#d8b381', INK, 'coat', both=True)
        slit = [(575, 420), (581, 414), (605, 455), (601, 462)]
    patch(g, 'welt', slit, 'vest', EDGE, 2.5, grid=4)


def sleeves(g, st, roll, arm, wrist, tip, female=False):
    c, F, R, X = g.c, g.F, g.R, g.X
    sk, tan = ('#ffd5b7', '#d79678') if female else (SKIN, TAN)
    m = F.pic(SHIRT, DARK, parts=('sleeve',), no=(VEST, sk), tol=.18)
    m.layers.append(armseam(g, SEAM, y1=372, w=1.55, alpha=.85))
    F.tube('sleeve', g.S(st), m, 'sleeve', n=28, rows=26, cap0=True, cap1=True)
    roll_mat = F.pic(SHIRT, DARK, parts=('roll',), no=(VEST, sk), tol=.18)
    roll_mat.layers.append(R.band('u', .085, .141, SEAM, soft=1, alpha=.79))
    F.tube('roll', g.S(roll), roll_mat, 'arm', n=28, rows=13, cap1=True)
    F.tube('arm', g.S(arm), F.pic(sk, tan, parts=('arm',), views='F', no=(SHIRT, VEST)),
           'arm', n=22, rows=15, cap1=True)
    if female:
        patch(g, 'badge', [(499, 284), (531, 285), (529, 317), (516, 325), (500, 318)],
              'sleeve', '#89845a', 1.9, 'sleeve', 90)
    x0, d0, y0 = wrist
    x1, d1, y1 = tip
    g.T.hand((X(x0), d0, y0), (X(x1), d1, y1), s=.91 if female else .96,
             sk=sk, dark=tan, splay=1.56, curl=.2 if female else .66, thin=1.02)
    # 手掌转向身体，掌根接入小臂，两层接合处收掉描边。
    for p in c.P.parts:
        if p.name.startswith(('hand', 'finger', 'thumb')):
            x, d, y = R.art(np.asarray(p.v))
            s = np.sign(x-g.cx)
            t = (y-y0)/(y1-y0)
            u, v = np.abs(x-g.cx)-x0+511.5-t*(x1-x0), d-d0-t*(d1-d0)
            a = .66*smoothstep(y0, y0+36, y)
            x += s*((np.cos(a)-1)*u-np.sin(a)*v)
            d += np.sin(a)*u+(np.cos(a)-1)*v
            p.v = R.P(np.stack([x, d, y-4*smoothstep(y0+27, y0, y)], 1))
            nx, nd, nz = np.asarray(p.n).T
            p.n = np.stack([nx*np.cos(a)+s*nd*np.sin(a), nd*np.cos(a)-s*nx*np.sin(a), nz], 1)
        if p.name.split('_')[0] in ('arm', 'hand'):
            y = R.art(np.asarray(p.v))[2]
            p.line = p.line*(smoothstep(y0-2, y0-13, y) if p.name.startswith('arm') else smoothstep(y0+8, y0+18, y))


def trousers(g, pelvis, leg, female=False):
    c, F, X, R, T = g.c, g.F, g.X, g.R, g.T
    belt = 462 if female else 486
    m = F.pic(PANTS, SHADE, parts=('pelvis', 'leg'), no=(VEST, SHIRT, SKIN), views='FB', tol=.15,
              mask=[('B', [(400, 448), (620, 448), (620, 577), (400, 577)])])
    m.layers.append(R.line('B', g.q([(511, belt), (511, pelvis[-1][0])]), '#302e21', 1.5))
    F.pants(m, pelvis, [(y, X(x), w, d, r, r) for y, x, w, d, r in leg], pelvis[-1][0]+2, n=24)
    y = 477 if female else 518
    patch(g, 'seat_pocket', [(429, y-1), (484, y+3), (482, y+44), (454, y+56), (430, y+43)],
          'pelvis', PANTS, 3, 'pants', 180, extra=[
              R.line('B', g.q([(431, y+5), (479, y+9)]), '#2b2b1d', 1.8, both=True, taper=.02),
              R.line('B', g.q([(431, y+4), (432, y+42), (454, y+54), (480, y+43), (482, y+7)]),
                     '#373725', 1.35, both=True, smooth=False)])
    y = 589 if female else 611
    patch(g, 'cargo', [(481, y+4), (542, y+5), (540, y+70), (535, y+74), (485, y+73)],
          'leg', PANTS, 5, 'pants', 90, extra=[R.line('S', [(X(z), y+18), (X(z), y+71)], SHADE, 1.55) for z in [506, 515]])
    patch(g, 'cargo_lid', [(480, y), (543, y+2), (543, y+22), (511, y+30), (481, y+21)],
          'cargo', '#626046', 2.6, 'pants', 90)
    F._bvh = {}
    g.button('cargo_stud', X(512), y+17, ('cargo_lid',), 3, 1.9, '#95825c', SEAM, 'pants', 90, True)
    g.top(pelvis)
    T.girdle('belt', c.flat('#664331', R.band('y', belt+9, 999, INK)), lambda x, d: belt,
             11.5, t=4, mode='coat')
    dep = pelvis[0][2]+5
    T.frame('buckle', (g.cx, dep, belt), (1, 0, 0), (0, 0, -1), 15.5, 11.7, 2,
            '#b8ada0' if female else '#c9a16d', 'coat', bar=False)
    for i, dx in enumerate([-22, 21]):
        q, _ = g.seat('punch', g.cx+dx, belt, 'belt', .5)
        T.blob('punch'+str(i), q, (1.6, .9, 1.7), c.flat('#281915'), 'coat', n=9)
    F.strip('prong', [(X(494), dep+1, belt), (X(499), dep+4, belt), (X(506), dep+3, belt)],
            3, 2.4, c.flat('#d5ba90'), 'coat', n=6, both=False)
    patch(g, 'keeper', [(537, belt-12), (544, belt-12), (544, belt+12), (537, belt+12)],
          'belt', '#75503c', 2.5, grid=4)
    T.workboot((X(573 if female else 585), -20), turn=18 if female else 24, shift=10, col='#81583f',
               dark='#54372c', sole='#412f27', cuff='#6a4432', lace='#503227', ink='#301d17', cuffs=False,
               ey=(863 if female else 872, 931), w=26.5, up=845 if female else 856, bow=867 if female else 875)


def finish(g):
    c = g.c
    limp(c.P.body)
    clean(c, 'vest', 'collar', 'shirt', 'cargo', 'sleeve', 'roll', 'arm', 'leg', 'pelvis',
          'boot', 'neck', 'hat', 'chest', 'welt', 'flap', 'placket', 'seat_pocket')
    return g.done()


def build():
    c = Cast('ranger', tex=int(os.environ.get('ECHO_TEX', 2048)), side=505, cx=511.5)
    c.skin(SKIN, TAN)
    c.body(chin=225, eye=150, hw=46, hd=0, sh=(609, -14, 280), el=(639, -9, 405),
           wr=(655, 28, 531), tip=(658, 35, 617), hip=(560, 568), knee=(574, -1, 720),
           ankle=(585, -20, 909), waist=486, crotch=583, nb=240, rarm=29, rleg=45)
    g = G(c)
    head(g)
    vest(g, [(220, 37, 33, 46, 2), (231, 54, 40, 56, 2), (244, 88, 47, 65, 2.1),
             (253, 101, 50, 69, 2.2), (273, 101, 56, 76, 2.25), (305, 98, 68, 81, 2.3),
             (343, 95, 76, 79, 2.35), (390, 93, 80, 72, 2.35), (423, 95, 82, 70, 2.35),
             (462, 101, 85, 77, 2.4), (480, 99, 83, 78, 2.4), (505, 101, 80, 78, 2.4)],
         [(220, 31), (243, 44), (266, 44), (291, 40), (330, 26), (400, 29), (505, 39)])
    sleeves(g, [((598, 253), (596, 298), -14, 20), ((619, 261), (597, 324), -15, 34),
                ((631, 271), (600, 341), -16, 40), ((640, 297), (602, 359), -16, 43),
                ((646, 326), (606, 382), -14, 43), ((653, 350), (608, 399), -13, 42),
                ((663, 382), (610, 410), -11, 40), ((661, 393), (611, 421), -8, 38),
                ((667, 413), (616, 431), -4, 34)],
            [((662, 399), (616, 418), -7, 35), ((670, 405), (611, 423), -6, 40),
             ((669, 419), (612, 434), -2, 40), ((673, 436), (615, 451), 3, 39),
             ((670, 443), (619, 454), 5, 35), ((666, 440), (623, 450), 5, 26)],
            [((664, 426), (618, 437), 1, 24), ((668, 455), (622, 464), 10, 25),
             ((668, 480), (632, 487), 18, 21), ((668, 509), (639, 512), 25, 17),
             ((669, 531), (640, 532), 28, 16), ((666, 543), (643, 543), 29, 13)],
            (655, 28, 531), (658, 35, 617))
    trousers(g, [(467, 86, 68, 64, 2.35), (491, 87, 68, 65, 2.35), (522, 90, 67, 71, 2.4),
                 (552, 94, 65, 72, 2.35), (581, 95, 56, 64, 2.3)],
             [(595, 562, 46, 0, 57), (621, 565, 44, 1, 55), (655, 568, 41, 1, 52),
              (690, 573, 37, 0, 48), (714, 574, 39, -1, 47), (729, 575, 37, -4, 45),
              (748, 578, 35, -10, 44), (789, 582, 40, -16, 47), (802, 582, 38, -17, 45),
              (820, 584, 32, -19, 41), (839, 585, 36, -20, 44), (853, 585, 30, -20, 38),
              (866, 585, 23, -20, 29)])
    return finish(g)
