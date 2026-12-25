# 爸爸 G。绿帽下露两绺刘海，方镜框，棕夹克。和爸爸 B 共用同款衣帽的剪裁。
import os
import numpy as np
from kit.cast import Cast
from kit.base import rgb, smoothstep, F32
from kit.locks import Hair
from people.scientist import G, clean, armseam, revers, glasses, derby, vshirt
from people.fit_champ import limp


def head(g):
    c = g.c
    c.face_hd(eyes=((797, 1100), (1243, 1100)), chin=1815, dx=21.9, s_eye=1135, s_chin=1802)
    jaw = [(78, 43), (111, 44), (131, 43), (151, 40), (172, 36), (181, 31),
           (193, 19), (199, 12), (200.5, 8), (201, 3)]
    c._rows = [(y, np.interp(y, *np.array(jaw).T), f, back, sq, bump, sg)
               for y, w, f, back, sq, bump, sg in c._rows]
    c.ear_pts = [(x*1.76, y*1.76) for x, y in [
        (182, 252), (168, 260), (157, 277), (157, 300), (167, 321), (184, 342),
        (200, 346), (212, 334), (215, 310), (212, 281), (201, 260)]]
    hair(g, [(82, 44, 49, 48), (104, 51, 55, 57), (120, 52, 55, 59),
             (135, 49, 51, 57), (149, 45, 47, 51), (162, 37, 42, 41), (174, 30, 39, 35)],
         [(0, 89), (26, 94), (48, 104), (59, 111), (68, 127, .2), (74, 120),
          (86, 124, 2), (94, 120), (105, 131), (114, 148), (127, 163, .6),
          (134, 161), (142, 170, .8), (149, 165), (156, 169, .6), (164, 165),
          (172, 168, .7), (180, 164)],
         [(515, 409), (470, 534), (442, 587), (415, 571), (390, 515), (346, 489), (315, 508), (301, 441)],
         145, 170, 10)
    # 两束不对称的发梢往右下斜，发根埋进帽圈。
    for j, (u, v) in enumerate([(-13, 4), (-1, 19)]):
        p = [(c.cx+u+(v-u)*t, 50-2*j+11*t+4*np.sin(t*np.pi), 89+20*t)
             for t in (0, .25, .55, .8, 1)]
        g.F.strip('fringe'+str(j), p, [9, 11, 9, 5, .6], 5, c.flat('#48362e'), 'head',
                  both=False, n=13, sec=8, line=.3)
    glasses(c, g.F, 23.8, 135, 17.4, 12.7, r=1.43, sq=3.25, col='#342923',
            hi='#6c5545', hinge=-5.5, ear=-8, wrap=8.5, back=4, clear=.85)
    # 镜圈上宽下窄，鼻侧贴近鼻梁。
    for part in c.P.parts:
        if part.name.startswith('glasses'):
            x, d, y = g.R.art(np.asarray(part.v))
            x -= np.sign(x-g.cx)*1.7*smoothstep(132, 148, y)
            part.v = g.R.P(np.stack([x, d, y], 1))
    cap(g, 54, 110, 64, 96, '#637f59', '#456040', '#2e392c')


def hair(g, rows, edge, burn, ear, nape, fwd):
    c = g.c
    c.egg(crown=66, hw=46, f=53, b=51, mid=118)
    h = Hair(c, rows, light='#604e43', dark='#3c302c', ink='#29211e')
    c.hair_hd((463, ear-24), fit=False, nape=nape,
              seeds={'F': (463, ear-24), 'S': (467 if ear > 145 else 490, ear-7), 'B': (511, ear-3)},
              sub={v: [[(380, 0), (655, 0), (655, y), (380, y)]] for v, y in
                   [('F', ear-31), ('S', ear-23), ('B', ear-24)]})
    h.light = rgb('#59473c')
    c.head(extra=[h.sideburn(burn), g.R.area('F', g.q([(457, 80), (566, 80), (562, ear-17),
            (540, ear-28), (512, ear-30), (483, ear-28), (461, ear-17)]), '#b76747', alpha=.26, soft=2)])
    c.ears(cy=ear, k=.92, fwd=fwd-3)
    h.tuck(ear-15, nape-4, amt=9)
    # 让额头的上半段收进帽冠。
    for p in c.P.parts:
        if p.name in ('face', 'brow'):
            x, d, y = g.R.art(np.asarray(p.v))
            k = smoothstep(ear-35, ear-62, y)
            p.v = g.R.P(np.stack([c.cx+(x-c.cx)*(1-.2*k), d*(1-.29*k), np.maximum(y, 79)], 1))
    e = [('t' if extra else 'v', 'A', a, y, *extra) for a, y, *extra in edge]
    h.mass(e+[(k, v, -a, y, *o) for k, v, a, y, *o in e[-2:0:-1]], rows=14, low=5)


def cap(g, w, y, top, brim, col, dark, ink):
    g.T.cap((1, y), [(0, w, 64, 63), (12, w-.4, 64, 63), (28, w-2, 61, 61),
             (top-22, w-6, 54, 54), (top-12, w-16, 43, 44), (top-5, 26, 30, 32),
             (top-1, 12, 14, 15)], top, th=10, brim=(43, brim, brim+22),
            col=col, dark=dark, ink=ink, back=(21, 27), hair='#554337', a=74,
            bw=.93, eyes=False, puff=.5, bh=(1, 8), arch=1.85, rowst=(.82,))


def build():
    c = Cast('dadG', tex=int(os.environ.get('ECHO_TEX', 2048)), side=506)
    c.skin('#f8cea9', '#d79c7b')
    c.body(chin=201, eye=132, hw=41, hd=3, sh=(616, -12, 269), el=(641, -6, 399),
           wr=(674, 28, 512), tip=(689, 39, 600), hip=(560, 559), knee=(566, -2, 718),
           ankle=(574, -20, 906), waist=443, crotch=570, nb=223, rarm=28, rleg=43)
    g = G(c)
    head(g)
    jacket(g, '#936e4e', '#664630', '#39291f', '#f3ebe0', 0)
    # 圆领上方露出锁骨的浅阴影，照正面保留，不把侧图的深纹带到嘴边。
    for p in c.P.parts:
        if p.name == 'neck':
            p.skin.layers += [g.R.line('F', g.q(points), '#bc8064', 1.1, both=True, alpha=.58)
                              for points in [[(536, 203), (531, 221), (523, 236)],
                                             [(543, 230), (534, 233), (526, 238)]]]
    arms(g, '#936e4e', '#664630', '#39291f', 0)
    legs(g, '#54504d', '#35302e', 0)
    return finish(g)


def finish(g):
    c = g.c
    limp(c.P.body)
    clean(c, 'cap', 'shirt', 'jacket', 'neck', 'band', 'sleeve', 'cuff', 'leg', 'pelvis', 'boot')
    for part in c.P.parts:
        if not np.isfinite(part.v).all():
            raise ValueError(part.name)
    return g.done()


def jacket(g, col, dark, ink, tee, b):
    c, R, X, F = g.c, g.R, g.X, g.F
    end = 526+5*b
    rows = [(204, 33, 26, 45, 2), (213, 48, 31, 51, 2), (226, 79, 41, 60, 2.1),
            (239, 103, 47, 68, 2.2), (252, 108, 53, 75, 2.25), (277, 103, 61, 80, 2.3),
            (312, 96, 68, 82, 2.35), (349, 92, 72, 80, 2.35), (389, 91, 73, 75, 2.35),
            (416, 93, 75, 73, 2.35), (454, 99, 78, 77, 2.35), (479, 102, 81, 80, 2.35),
            (491, 101, 81, 79, 2.35), (504, 96, 78, 76, 2.35), (end, 96, 78, 76, 2.35)]
    T = [(y, w+b*3*smoothstep(410, 260, y), f+b*2, r, q) for y, w, f, r, q in rows]
    op = [(204, 28), (234, 32), (265, 28), (295, 25), (362, 26), (410, 28), (473, 32), (end, 36+b*4)]
    g.top(T)
    c.neck(r=26.8+2*b, up=47, chest=42, to=284)
    def tilt(d, y):
        return -(7+2*b-.095*d)*smoothstep(438, end, y)
    mask = g.both([(570, 410), (590, 410), (613, 470), (598, 476)])
    mask += g.both([(538, 194), (595, 200), (585, 270), (536, 292)])
    if not b:
        mask += g.both([(537, 303), (613, 303), (613, 318), (537, 318)])
    mat = F.pic(col, dark, parts=('jacket',), tol=.16, no=(tee, '#f7cba5'), mask=mask, edge=2.2)
    # 领角底下有一小片随翻折走向变化的阴影。
    mat.layers.append(R.area('F', g.q([(540, 276+5*b), (550, 245+5*b), (562, 243+5*b),
                      (582, 258+5*b), (579, 264+5*b), (555, 254+5*b), (550, 261+5*b),
                      (538, 293+5*b)]), dark, both=True, soft=.9, alpha=.78))
    F.coat('jacket', T, mat, 205, end, open=op, lining=dark, tilt=tilt, rows=38, n=62,
           mode='coat', back=(c.flat(dark), 318, 4))
    # 下摆束带随前襟一起向下落。
    F.hem('band', c.flat(col, R.band('u', .09, .15, dark)), [(end-24, -2), (end-22, 2),
          (end-20, 3), (end-4, 3), (end-1, 2.5), (end, -4)], 37+4*b, mode='coat')
    # 内搭的弧形领口和独立包边。
    neck = [(0, 243+5*b), (12, 242+5*b), (25, 238+5*b), (37, 230+5*b), (53, 227+5*b)]
    sh = F.pic(tee, '#cdc3b4' if not b else '#c9c4cc', views='F', parts=('shirt',),
               no=(col, dark, '#f6c9a4'), tol=.14, edge=2.3)
    vshirt(g, [(215, 7), (262, 9), (337, 11), (end, 10)], neck, 498+19*b, sh, half=53, m=26)
    rim = []
    for x in np.linspace(-38, 38, 27):
        y = float(np.interp(abs(x), *np.array(neck).T))+3
        rim.append((g.cx+x, float(c.at(g.cx+x, y))-7, y))
    F.strip('shirt_edge', rim, 7, 3.6, c.flat(tee), 'chest', both=False, n=29, line=.28)
    # 翻领从尖角起，一直翻到后领正中，两片间露出白色圆领。
    st = [[(542, 29, 268), (542, 46, 257), (540, 60, 282), (555, 53, 248), (581, 44, 258)],
          [(539, 15, 235), (541, 29, 221), (544, 37, 225), (558, 42, 226), (569, 32, 233)],
          [(539, 2, 221), (541, 6, 201), (546, 7, 199), (555, 8, 205), (565, 8, 217)],
          [(535, -17, 216), (538, -17, 191), (541, -19, 189), (550, -24, 196), (558, -31, 213)],
          [(526, -31, 211), (528, -34, 182), (531, -36, 180), (537, -44, 193), (540, -47, 209)],
          [(511.5, -37, 211), (511.5, -39, 180), (511.5, -42, 178), (511.5, -48, 191), (511.5, -52, 207)]]
    for row in st:
        for i, (x, d, y) in enumerate(row):
            row[i] = (x+(2+i*.5)*b if x > 512 else x, d, y+5*b)
    collar, _ = revers(g, st, col, dark, ink, th=2.6, n=57)
    c.neckhole([row[0] for row in st], dark)
    if b:
        pts = np.asarray(collar.v)[:29][5:17]
        F.strip('collar_trim', np.stack(R.art(pts), 1)+[0, 1.9, 0], 3.3, 2.8, c.flat('#dde2e5'),
                'chest', n=15, line=.14)
    # 前襟嵌条和底端的拉头。两边的斜插袋各做一条凸起的袋唇。
    def edge(y):
        x = g.cx+float(np.interp(y, *np.array(op).T))+.8
        d = float(c.at(x, y))+1.1
        return x, d, y+tilt(d, y)
    F.strip('binding', [edge(y) for y in np.linspace(244, end-1, 28)], 3.2, 2.5,
            c.flat('#878c96' if b else '#543c2a'), 'coat', n=40, line=.23)
    x, d, y = edge(end-6)
    c.box('slider', x, y, d, 3.5, 4, 3, c.flat('#777881' if b else '#8c6747'), 'coat', rnd=1)
    F.strip('pull', [(x, d+2, y), (x+.5, d+5, y+5), (x+2, d+6, y+11+4*b)], 4.4, 2.5,
            c.flat('#bfc1c6' if b else '#af8359'), 'coat', both=False, n=7, line=.32)
    F._bvh = {}
    lip = [(577, 425), (583, 419), (607, 460), (603, 467)]
    F.patch('pocket', g.q(lip), 2.6, ('jacket',), c.flat(col, R.line('F', g.q(lip+[lip[0]]),
            ink, 1.25, smooth=False, both=True)), 'coat', rnd=1.1, grid=4, line=.39)
    if not b:
        F.patch('chest_welt', g.q([(545, 307), (600, 306), (600, 312), (545, 313)]),
                1.6, ('jacket',), c.flat(col, R.band('y', 311, 314, dark)), 'chest', grid=4, line=.27)


def arms(g, col, dark, ink, b):
    c, R, F, X = g.c, g.R, g.F, g.X
    st = [((600, 237), (594, 314), -13, 22), ((613, 238), (597, 328), -13, 30),
          ((624, 245), (599, 351), -14, 37), ((635, 272), (602, 366), -16, 40),
          ((643, 305), (604, 378), -16, 40), ((652, 338), (608, 388), -13, 38),
          ((661, 368), (614, 402), -9, 36), ((669, 384), (616, 414), -7, 37),
          ((670, 398), (622, 425), -2, 35), ((679, 419), (626, 441), 4, 34),
          ((686, 449), (636, 468), 14, 33), ((693, 474), (641, 490), 21, 32),
          ((692, 487), (645, 500), 24, 29), ((688, 488), (651, 499), 24, 25)]
    st = [((x+b*(5+(y-240)*.014), y+3*b), (u+5*b, v+2*b), d, r+b) for (x, y), (u, v), d, r in st]
    mat = F.pic(col, dark, parts=('sleeve',),
                side=lambda x, d, y: d+np.interp(y, [250, 310, 396, 466, 510], [-6, -8, -15, -7, 1]), no=('#f6caaa',), tol=.16, edge=2)
    mat.layers.append(armseam(g, ink, y1=350))
    F.tube('sleeve', g.S(st), mat, 'sleeve', n=30, rows=39, cap0=True, cap1=True)
    cuff = []
    for h, w in [(-2, 18), (0, 22), (2, 22), (21, 22), (24, 22), (25, 21), (25, 16)]:
        x, y = 669+8*b+.26*h, 492+3*b+h
        cuff.append(((x+w, y-6), (x-w, y+6), 24+.23*h, w+5))
    F.tube('cuff', g.S(cuff), c.flat(col, R.band('u', 0, .18, dark)), 'arm', n=28, cap1=True)
    if not b:
        F._bvh = {}
        g.button('cuff_button', X(350), 506, ('cuff',), r=3.6, t=2.2, col='#865f42',
                 dark=ink, mode='arm', ang=180, both=True)
    w = 674+8*b
    g.T.hand((X(w), 28, 512+2*b), (X(689+9*b), 39, 600), s=.966, sk='#f8ceab',
             dark='#d39679', curl=.51, splay=1.19, thin=.95)
    for p in c.P.parts:
        if not p.name.startswith(('hand', 'finger', 'thumb')):
            continue
        x, d, y = R.art(np.asarray(p.v))
        u = abs(x-g.cx)-(w-511.5)-.17*(y-512)
        v = d-28-.125*(y-512)
        s = np.sign(x-g.cx)
        a = .33*smoothstep(513, 552, y)
        cs, sn = np.cos(a), np.sin(a)
        x += s*((cs-1)*u-sn*v-4*smoothstep(541, 594, y))
        d += sn*u+(cs-1)*v
        p.v = R.P(np.stack([x, d, y], 1))
        nx, nd, nz = np.asarray(p.n).T
        p.n = np.stack([cs*nx+s*sn*nd, cs*nd-s*sn*nx, nz], 1).astype(F32)


def legs(g, col, dark, b):
    c, F, X = g.c, g.F, g.X
    # 裤袋单搭，两边各一只，取色时排掉原画的缝线。
    pocket = [(540, 506), (591, 506), (591, 548), (568, 562), (541, 549)]
    mat = F.pic(col, dark, parts=('leg', 'pelvis'), tol=.14,
                mask=g.both([(535, 496), (599, 496), (599, 568), (535, 568)], 'B'), edge=2)
    # 外侧的车线沿裤腿中心落下，膝盖的折影只取正背两面。
    def sideseam(ctx, cur):
        x, d, y = g.R.art(ctx.pos)
        m = np.interp(y, [487, 583, 701, 733, 779, 848, 886, 931], [-4, 1, 0, -4, -16, -20, -22, -18])
        k = smoothstep(1.4, .25, np.abs(d-m))*smoothstep(49, 77, abs(x-g.cx))
        return (cur*(1-.36*k[:, None])).astype(F32)
    mat.layers.append(sideseam)
    pl = [(475, 83, 60, 60, 2.35), (502, 87, 63, 65, 2.4), (532, 90, 64, 67, 2.4),
          (553, 91, 62, 66, 2.4), (568+6*b, 91, 57, 61, 2.35)]
    leg = [(588+6*b, 558, 44, 1, 56), (617, 561, 41, 1, 52), (664, 564, 36, 0, 47),
           (694, 565, 33, -1, 44), (717, 566, 34, -2, 44), (730, 567, 32, -4, 42),
           (755, 568, 32, -10, 42), (783, 569, 33, -15, 44), (810, 570, 32, -18, 41),
           (848, 571, 28, -20, 36), (872, 571, 32, -20, 38), (888, 573, 30, -20, 38),
           (899, 573, 31, -19, 41), (909, 574, 29, -19, 39), (917+6*b, 574, 29, -18, 40)]
    F.pants(mat, pl, [(y, X(x+b), w+b, d, r, r) for y, x, w, d, r in leg],
            570+6*b, sag=(868, 17), end=7)
    F._bvh = {}
    F.patch('back_pocket', g.q(pocket), 1.9, ('pelvis', 'leg'), c.flat(col,
            g.R.line('B', g.q(pocket+[pocket[0]]), '#241f20', 1.6, both=True, smooth=False)),
            'hips', ang=180, grid=6, rnd=2.6, line=.39)
    derby(g, (X(575+b), -20), 25-4*b, -57, 85, col='#393738' if b else '#604938',
          dark='#272528' if b else '#392b23', hi='#696565' if b else '#907463', sole='#2b2523')
