# 天气播报员 Rita。蓝发箍压住齐肩短发，敞襟雨衣内穿白衬衣。
import os
import math
import numpy as np
from kit.cast import Cast
from kit.locks import Hair
from kit.base import F32, Skin, rgb, smoothstep, catmull
from kit.figure import arcpath, resample
from kit.fine import pch
from people.scientist import G, glasses, vshirt, armseam, clean
from people.fit_champ import Tails, limp
from people.mom import lock

SK = '#ffe1ca'
BLUE, DARK, DEEP = '#91bfde', '#5b80a6', '#314968'
WHITE, PANTS = '#fcf8f0', '#414c60'


def portrait(g):
    c, R, cx = g.c, g.R, g.cx
    c.face_hd(eyes=((756, 1311), (1308, 1311)), chin=1983, dx=27.6, s_eye=1286, s_chin=1940)
    c.ear_pts = [(u*.9, v*.9) for u, v in [(516, 607), (485, 575), (452, 573),
                 (425, 598), (418, 647), (431, 695), (464, 741), (502, 769), (526, 751)]]
    c.egg(crown=50, hw=60, f=69, b=79, mid=123)
    W = [(44, 12, 8, 22), (47, 26, 23, 36), (55, 43, 43, 52), (68, 56, 60, 68),
         (83, 66, 73, 76), (102, 73, 82, 83), (122, 77, 84, 86), (139, 79, 76, 88),
         (160, 84, 65, 93), (180, 87, 63, 96), (197, 82, 59, 91), (208, 72, 56, 82),
         (220, 56, 54, 68)]
    H = Hair(c, W, light='#424e66', dark='#28344d', ink='#141f34')
    c.mono = True
    c.hair_hd((510, 90), fit=False, nape=213, flow=213,
              seeds={'F': (513, 93), 'S': (cx-42, 98), 'B': (cx, 113)})
    # 前额偏分，侧面留出耳朵和镜腿。耳后发片内扣，下面补深色内层。
    # 刘海从偏左的分缝往右扫：高清正面图上的 (u, v)，尖比自己的凹口更靠右
    fringe = [('v', 'A', -47, 134), ('t', 'F', 286, 548, 0), ('v', 'F', 385, 352), ('t', 'F', 478, 552, 0), ('v', 'F', 480, 492),
              ('t', 'F', 594, 550, 0), ('v', 'F', 588, 486), ('t', 'F', 640, 546, 0), ('v', 'F', 640, 470), ('t', 'F', 722, 562, 0), ('v', 'A', 48, 132)]
    edge = [(57, 147), (69, 137), (80, 133), (93, 140), (99, 169), (103, 206, 1),
            (107, 197), (113, 216, 2), (119, 207), (127, 215, 1), (135, 206),
            (145, 214, 1), (152, 207), (160, 213, 1), (171, 208), (180, 211, 1)]
    E = fringe + [('t' if o else 'v', 'A', a, y, *o) for a, y, *o in edge + [(-a, y, *o) for a, y, *o in edge[-2::-1]]]
    c.head(extra=[R.area('F', H.shadow(E)[0], '#c98970', alpha=.36, soft=1.1, smooth=False)]); H.brow(50)
    c.ears(cy=160, k=.96, fwd=12)
    H.tuck(160, 188, amt=9)
    # 刘海自己画：贴原画的话，尖上会带出额头的肉色和一道道黑印
    ln = [(1.9, .9, [(385, 350), (390, 300), (405, 258)]), (1.6, .85, [(478, 552), (430, 480), (408, 400), (402, 325)]),
          (1.5, .8, [(594, 550), (560, 470), (540, 400), (528, 350)]), (1.6, .85, [(640, 546), (610, 470), (590, 395), (566, 300)]),
          (1.6, .85, [(722, 562), (680, 470), (640, 370), (585, 275)]), (1.1, .6, [(505, 505), (462, 420), (436, 335)]),
          (1.3, .7, [(262, 540), (290, 430), (335, 345)]), (1.1, .5, [(700, 500), (690, 420), (668, 350)])]
    H.mass(E, crown=(0, -7), rows=21, low=6, wall=(139, c.flat('#253249')), clear=(('face',), 1.8), lining=(20, c.flat('#253249')),
           skin=H.satin('#424e66', '#28344d', hy=93, gloss=.17, front=74, ink='#1b263d', lines=ln, low=False, keep=True))
    for s in (-1, 1):
        pts = [(cx+s*x, d, y) for x, d, y in [(51, 45, 100), (57, 31, 130), (58, 30, 166),
                                                (55, 34, 193), (48, 41, 209), (42, 46, 218)]]
        lock(c, 'temple_lock'+str(s), pts, 28, 14, c.flat('#35425a'), n=23, ink=H.ink)
        # 耳后两束往里卷，外层留一绺稍翘的发梢。
        for j, (curve, width, thick, col) in enumerate([
            ([(68,-14,118),(72,-16,149),(77,-16,181),(71,-15,203),(61,-14,215)],42,19,'#344057'),
            ([(70,-20,130),(79,-24,157),(86,-26,181),(85,-24,196),(80,-23,205)],21,10,'#424f66')]):
            lock(c, 'side_bob%d_%d'%(s,j), [(cx+s*x,d,y) for x,d,y in curve],
                 width, thick, c.flat(col, shade=.16), n=19, m=11, ink=H.ink, line=.36)
    glasses(c, g.F, 28.1, 154.5, 20.4, 18.7, r=.91, sq=2.02, col='#53423f',
            hi='#aa9081', wrap=9, bridge=2.6, back=1, ear=-6)
    # 发尾内层遮住后颈，向前卷。
    arc = np.linspace(102, 258, 48)
    rr = [H.ring(np.full(48, y), arc, off=o) for y,o in
          [(149,-7), (184,-5), (200,-4), (208,-3), (211,-7), (207,-15), (174,-21)]]
    g.F.add(R.loft('nape', rr, c.flat('#293651'), closed=False, line=.2), 'head')
    # 沿放射线求发箍和发壳的交点，使中间连续、两端收进鬓发。
    a = np.linspace(-1.52, 1.52, 69)
    rings = []
    for z, h in [(-9,-5), (-10,.6), (-9,2), (0,2.8), (9,2), (10,.6), (9,-5)]:
        d = 8+42*np.cos(a)+z*(1-.4*smoothstep(1,1.5,np.abs(a)))
        lo, hi = np.zeros_like(a), np.full_like(a, 98.)
        for _ in range(15):
            r = (lo+hi)*.5
            w, f = H.shape(141-r*np.cos(a))[:2]
            inside = (r*np.sin(a)/w)**2+(d/f)**2 < 1
            lo, hi = np.where(inside,r,lo), np.where(inside,hi,r)
        r = lo+h-9*smoothstep(1.31,1.52,np.abs(a))
        rings.append(np.stack([cx+r*np.sin(a),d,141-r*np.cos(a)],1))
    g.F.add(R.loft('hairband', list(np.stack(rings, 1)), c.flat('#9cd0ee', shade=.18),
                   cap0=True, cap1=True, line=.32), 'head')


def coat(g):
    F, R, c, X, cx = g.F, g.R, g.c, g.X, g.cx
    T = [(225, 40, 28, 44, 2), (239, 63, 39, 52, 2.1), (254, 85, 46, 58, 2.2),
         (270, 95, 55, 62, 2.3), (296, 92, 66, 63, 2.25), (330, 86, 76, 64, 2.2),
         (358, 86, 77, 65, 2.2), (395, 89, 73, 66, 2.3), (445, 96, 74, 72, 2.3),
         (483, 103, 78, 78, 2.3), (538, 111, 85, 84, 2.3), (582, 116, 92, 91, 2.25),
         (631, 122, 99, 99, 2.2)]
    g.top(T)
    c.neck(r=20, chest=42, up=40, to=292)
    gap = [(220, 25), (242, 37), (270, 39), (299, 30), (346, 21), (397, 21),
           (452, 24), (530, 28), (652, 35)]
    tilt = lambda d, y: smoothstep(505, 631, y)*np.where(d>0, 23, 15)*(d/100)**2
    shell = Tails(g, T, gap, [(225, 0), (555, 0), (648, 10)], tilt, th=3.1, n=41)
    mask = g.both([(511, 210), (575, 210), (567, 662), (511, 662)])
    mask += g.both([(569, 460), (628, 460), (628, 573), (569, 573)])
    mat = F.pic(BLUE, DARK, parts=('raincoat',), no=(SK, WHITE, PANTS), mask=mask, edge=2, tol=.17)
    mat.layers += [R.line('B', g.q([(427, 315), (597, 315)]), DEEP, 1.3),
                   R.line('B', g.q([(512, 315), (512, 557)]), DEEP, .9)]
    rows = np.linspace(225, 631, 45)
    lining = 16
    shell.build('raincoat', mat, rows, '#537599', inner=lining)
    # 只给雨衣外面描边，内衬描边在跑步弯折时会透到外面。
    for part in c.P.parts:
        if part.name in ('raincoat', 'raincoat_r'):
            line = np.full((len(rows)+lining, len(part.v)//(len(rows)+lining)), part.line, F32)
            line[len(rows):] = 0
            part.line = line.ravel()
    ys = np.linspace(234, 630, 47)
    shell.trim('facing', c.flat('#93c4e4', shade=.24), [shell.along(y, 0) for y in ys],
               [shell.along(y, 17) for y in ys], t=1.1)
    # 腰线以下还有一粒暗扣。左右各一排，扣面和扣座分色。
    for j, y in enumerate([289, 355, 424, 493, 563]):
        x = cx+float(pch(gap, y, 1)[0])+8
        g.button('snap'+str(j), x, y, ('facing',), r=3.9, col='#6f98b6', dark=DEEP, both=True, mode='coat')
    bag = [(575, 470), (612, 485), (623, 557), (618, 561), (587, 565), (582, 561)]
    flap = [(575, 466), (614, 480), (617, 498), (604, 507), (578, 490)]
    for name, poly, on, col in [('pocket', bag, ('raincoat',), BLUE),
                                ('flap', flap, ('raincoat', 'pocket'), '#9ac9e8')]:
        F._bvh = {}
        seam = R.line('F', g.q(poly+[poly[0]]), DEEP, 1.2, both=True, smooth=False)
        F.patch(name, g.q(poly), 2.8, on, c.flat(col, seam, shade=.24), 'coat', rnd=2.5, grid=5, puff=.8)
    F._bvh = {}
    g.button('flap_snap', X(604), 494, ('flap',), r=4.1, col='#6995b7', both=True, mode='coat')
    # 白衬衣，V 形领口，独立的翻领、扣眼襟和小白扣。
    shirt = F.pic(WHITE, '#d5cbc4', parts=('blouse',), no=(SK, BLUE, PANTS), tol=.1)
    vshirt(g, [(226, 10), (270, 13), (360, 14), (425, 12), (460, 19)],
           [(0, 265), (7, 247), (21, 229), (47, 234)], 461, shirt, half=46, m=30, name='blouse')
    F._bvh = {}
    F.patch('buttonline', g.q([(506, 260), (516, 272), (517, 449), (505, 449)]), 1.2,
            ('blouse',), c.flat(WHITE), 'coat', grid=5, both=False, line=.22)
    F._bvh = {}
    for j, y in enumerate([278, 312, 348, 390, 426]):
        g.button('pearl'+str(j), cx, y, ('buttonline',), r=2.9, t=1.6, col='#eee9df', dark='#867f78', mode='coat')
    c.collar(c.flat(WHITE), 216, (X(522), 244), (X(538), 270), r=(24, 27), d0=-2, n=26, th=3)
    hood(g)
    # 从兜帽里侧翻向胸前的折边，左右各绕过领尖。
    edge = [(39,62,284),(51,63,273),(66,53,259),(75,41,248),
            (76,28,236),(68,15,224),(57,6,218),(45,-6,217)]
    F._bvh = {}
    xx, _, yy = np.asarray(edge, float).T
    rim, _ = F.drop(('hood', 'raincoat'), cx+xx, yy)
    curve = [(cx+x, p[1]+1.3 if np.isfinite(p[1]) else d, y) for p,(x,d,y) in zip(rim,edge)]
    F.strip('hood_fold',curve,[3,6,8,9,9,8,6,3],4,
            c.flat('#acd3eb'), 'chest', out=(0,1,-.45),n=22,sec=8,line=.34)


def sleeves(g):
    F, c, X = g.F, g.c, g.X
    st = [((591, 259), (590, 304), -9, 19), ((604, 259), (592, 323), -10, 28),
          ((616, 272), (593, 346), -10, 34), ((626, 309), (594, 367), -10, 36),
          ((641, 367), (599, 398), -9, 35), ((651, 393), (603, 422), -6, 35),
          ((652, 407), (607, 444), -1, 33), ((668, 481), (620, 501), 10, 32),
          ((681, 515), (628, 533), 16, 33), ((679, 516), (630, 532), 16, 30)]
    m = F.pic(BLUE, DARK, parts=('sleeve',), tol=.18, no=(SK, PANTS))
    m.layers.append(armseam(g, DEEP))
    F.tube('sleeve', g.S(st), m, 'sleeve', rows=36, n=32, cap0=True, cap1=True)
    band = [((675+o+t*.27, 486+t), (621-o+t*.27, 504+t), 12+t*.14, 33+o)
            for t, o in [(0, -2), (0, 1), (2, 2), (14, 2), (16, 1), (16, -2)]]
    F.tube('wristband', g.S(band), c.flat('#87b4d5'), 'arm', n=32)
    F._bvh = {}
    g.button('wrist_snap', X(666), 498, ('wristband',), r=3.8, t=2, col='#5984a9', mode='arm', both=True)
    g.T.hand((X(655), 16, 520), (X(662), 23, 600), s=.87, curl=.23, thin=.93,
             sk=SK, dark='#d8997d', splay=1.15)


    # 手腕不动，指尖逐渐转向正面。
    for part in c.P.parts:
        if not part.name.startswith(('hand', 'finger', 'thumb')):
            continue
        x, d, y = c.R.art(np.asarray(part.v))
        sign = np.sign(x-c.cx)
        u = np.abs(x-c.cx) - (X(655)-c.cx) - (y-520)*0.1
        v = d-16 - (y-520)*0.09
        a = 0.56*smoothstep(520, 563, y)
        cs, sn = np.cos(a), np.sin(a)
        x += sign*((cs-1)*u-sn*v)
        d += sn*u+(cs-1)*v
        part.v = c.R.P(np.stack([x,d,y],1))
        nx, nd, nz = np.asarray(part.n).T
        part.n = np.stack([cs*nx+sign*sn*nd, cs*nd-sign*sn*nx, nz],1).astype(F32)


def legs(g):
    c, F, X, R = g.c, g.F, g.X, g.R
    mat = F.pic(PANTS, '#29344b', parts=('pelvis', 'leg'), tol=.13, no=(BLUE, DARK), side=lambda x,d,y:d)
    hip = [(449, 67, 59, 56, 2.2), (474, 77, 61, 62, 2.2), (515, 85, 63, 66, 2.25),
           (540, 89, 58, 61, 2.2), (555, 88, 54, 55, 2.2)]
    leg = [(568, 556, 43, 1, 54), (610, 557, 40, 0, 50), (651, 557, 37, 1, 46),
           (696, 556, 32, 1, 39), (723, 555, 32, 1, 36), (744, 555, 29, -5, 34),
           (766, 557, 32, -11, 35), (785, 557, 32, -15, 34), (802, 557, 29, -17, 33),
           (812, 557, 26, -18, 30), (828, 557, 24, -18, 27)]
    F.pants(mat, hip, [(y, X(x), w, d, r, r) for y, x, w, d, r in leg], 559)
    c.belt(c.flat('#424e60'), 451, 471, 73, 64, 61, t=3, n=48)
    F._bvh = {}
    g.button('jean_button', g.cx, 462, ('belt',), r=4.2, col='#aba79f', mode='hips')
    rainboot((X(557), -18), 17, 12, '#ffd35c', '#cc913b', c, F, R, g.cx)


def build():
    c = Cast('weather', tex=int(os.environ.get('ECHO_TEX', 2048)), side=507, cx=511)
    c.skin(SK, '#dea084')
    c.body(chin=217.5, eye=151.5, hw=50, hd=0, sh=(603, -10, 282), el=(627, -6, 406),
           wr=(655, 16, 524), tip=(663, 23, 600), hip=(556, 549), knee=(555, 1, 722),
           ankle=(557, -18, 905), waist=450, crotch=559, nb=233, rarm=27, rleg=42, gait=.69)
    g = G(c)
    portrait(g)
    coat(g)
    sleeves(g)
    legs(g)
    limp(c.P.body)
    # 裤腿后片从雨衣下缘向上渐收，给后摆留出屈腿的空间。
    floor = min(np.min(np.asarray(p.v)[:, 2]) for p in c.P.parts if not p.loose)
    span = max(np.max(np.asarray(p.v)[:, 2]) for p in c.P.parts) - floor
    for part in c.P.parts:
        if part.name in ('pelvis', 'leg', 'leg_r'):
            v = np.array(part.v, dtype=float, copy=True)
            back, height = v[:, 1]/span, (v[:, 2]-floor)/span
            k = np.clip((height-.318)/.075, 0, 1) * np.clip((.025+back)/.046, 0, 1)
            v[:, 1] *= 1 - .30*k
            part.v = v
    clean(c, 'raincoat', 'sleeve', 'blouse', 'neck', 'leg', 'pelvis', 'hood', 'boot', 'facing')
    return g.done()


def hood(g):
    # 兜帽从肩头向后堆起，前沿连帽绳。
    c, F, R, cx, X = g.c, g.F, g.R, g.cx, g.X
    YL, DY, ROPE = BLUE, DARK, '#f6f2e9'
    HS = np.asarray([[(546, 50, 299), (548, 54, 290), (551, 59, 287), (555, 62, 289), (560, 61, 295), (556, 59, 306), (549, 55, 305)],
          [(545, 44, 280), (549, 50, 264), (562, 57, 259), (569, 58, 260), (577, 56, 270), (580, 53, 284), (562, 48, 288)],
          [(546, 30, 262), (551, 31, 238), (566, 35, 230), (579, 36, 231), (592, 32, 243), (601, 26, 266), (577, 22, 270)],
          [(545, 2, 254), (549, 2, 226), (562, 2, 219), (576, 0, 221), (592, -3, 236), (605, -6, 262), (578, -6, 272)],
          [(540, -24, 250), (543, -27, 219), (556, -35, 215), (573, -43, 221), (592, -50, 243), (596, -54, 272), (572, -46, 280)],
          [(528, -36, 248), (530, -41, 217), (537, -52, 218), (548, -67, 228), (562, -86, 252), (559, -93, 292), (546, -72, 304)],
          [(512, -39, 248), (512, -44, 217), (512, -56, 221), (512, -76, 236), (512, -96, 262), (512, -99, 308), (512, -74, 318)]], float)
    HS[..., 0] = cx + (HS[..., 0] - 512) * .96
    HS[..., 2] -= 9 + np.clip(-HS[..., 1]/80, 0, 1)*8
    full = np.concatenate([HS, HS[:-1][::-1] * [-1, 1, 1] + [2 * cx, 0, 0]]); G = np.stack([arcpath(full[:, k], 53) for k in range(7)], 1); G = np.stack([resample(np.vstack([catmull(g_, 60), g_[:1]]), 33)[:-1] for g_ in G])

    def hoodp(ctx, cur):
        t, v = ctx.uv[:, 0], ctx.uv[:, 1]; n = ctx.nrm; gs = lambda a, w: np.exp(-(a / w) ** 2); s_ = np.abs(t - .5) * 2
        yl, dy, ki, inn = rgb(YL), rgb(DY), rgb('#304a67'), rgb('#849fbe')
        a = np.clip(smoothstep(.13, .02, v) * .6, 0, .85)[:, None]; li = inn * (1 - a) + rgb('#546d90') * a
        f = lambda c0, c1, w, k: gs(v - (c0 + (c1 - c0) * s_), w) * k
        fold = f(.56, .66, .020, .5) * smoothstep(.05, .25, s_) * smoothstep(.95, .70, s_) + f(.70, .60, .016, .35) * smoothstep(.30, .50, s_) * smoothstep(.98, .80, s_) + f(.80, .84, .030, .4) * smoothstep(.75, .35, s_)
        sd = np.clip(fold + smoothstep(.80, 1.0, v) * .6 + smoothstep(-.15, -.75, n[:, 2]) * .4, 0, .9)[:, None]; ot = yl * (1 - sd) + dy * sd
        ln = (gs(v - .452, .0045) * .4 * ((t * 95) % 1 > .32) + gs(t - .5, .0032) * .6)[:, None]; ot = ot * (1 - ln) + ki * ln
        m = (smoothstep(.388, .398, v) * smoothstep(1.0, .992, v))[:, None]; return (li * (1 - m) + ot * m).astype(F32)
    F.add(R.loft('hood', list(G), Skin(rgb(YL), hoodp, shade=.26), cap0=True, cap1=True, line=.55), 'chest')
    # 帽绳和银色调节扣
    F._bvh = {}; CO = c.flat(ROPE)
    for sg, xs in ((1, 566), (-1, 457)):
        py = np.linspace(264, 325, 6); xx = np.interp(py, [264, 325], [xs - 2, xs + (1 if sg > 0 else -1)]); xx = X(xx)
        pp, _ = F.drop(('raincoat', 'hood'), xx, py); gg = np.isnan(pp[:, 1]); pp[gg, 1] = np.interp(py[gg], py[~gg], pp[~gg, 1]) if (~gg).any() else 50
        pp[:, 0] = xx; pp[:, 2] = py; F.strip(f'cord{sg}', pp + [0, 1.8, 0], 3.4, 3.2, CO, 'chest', n=12, line=.35, both=False)
        e0 = pp[-1] + [0, 1.8, 0]; ring = lambda o, r, n=10: np.stack([o[0] + r * np.sin(np.linspace(0, 2 * np.pi, n, endpoint=False)), o[1] + r * np.cos(np.linspace(0, 2 * np.pi, n, endpoint=False)), np.full(n, o[2])], 1)
        g.T.blob('stopper'+str(sg), e0, (4,3.7,3.6), c.flat('#b7cbd7'), 'chest', n=14, line=.42)
        F.add(R.loft(f'cordend{sg}', [ring(e0 + [0, 0, -1], 1.4), ring(e0 + [0, 0, 2], 3.4), ring(e0 + [0, 0, 6], 3.6), ring(e0 + [0, 0, 10], 2.2), ring(e0 + [0, 0, 11], 1.0)], CO, cap0=True, cap1=True, line=.35), 'chest')


def rainboot(org, turn, shift, col, dark, c, F, R, cx):
    """高筒雨靴：光面、鞋底有齿"""
    S = lambda T_: [(u + shift, *q) for u, *q in T_]; CO, DK = rgb(col), rgb(dark); LN = rgb('#895c28'); HL = rgb('#fff6c4')
    top = [(u + shift, y) for u, y in ((4, 796), (5.2, 890), (6.2, 900), (6.8, 912), (13, 921), (21, 930), (31, 935.2), (44, 937.8), (56, 940), (64, 944), (69, 952), (70.5, 963), (70.8, 967))]
    back = [(y, u + shift) for y, u in ((796, -65.5), (846, -64.5), (880, -62.6), (895, -61.4), (910, -59.6), (917, -62.6), (924, -60.6), (936, -63.5), (950, -65.5), (967, -66))]
    plan = S([(-66.5, 0, 0), (-64.5, 9, 0), (-60, 16, 0), (-52, 21, 0), (-40, 23.5, 0), (-26, 23.2, .5), (-10, 22.6, 1), (6, 24.5, 2), (24, 28.4, 3), (40, 30.2, 3.5), (53, 28.6, 3), (62, 23.5, 2), (68, 15.5, 1), (71.2, 7.5, .5), (72.5, 0, 0)])
    soles = [(u, a, b) for u, a, b in S([(-67, 961, 978.5), (-40, 962.8, 980), (-27, 964, 980), (-25, 964.2, 974), (-10, 966, 974), (6, 969.5, 979), (24, 971.3, 981.5), (44, 971, 980.5), (60, 967.5, 977.5), (73, 964, 973.5)])]
    G = lambda v, w: np.exp(-(v / w) ** 2)

    def loc(ctx): x, d, y = R.art(ctx.pos); O, fv, lv, o0 = F.bt; X_ = np.where(x >= cx, x, 2 * cx - x); return (X_ - O[0]) * fv[0] + (d - O[1]) * fv[1] + o0 - shift, (X_ - O[0]) * lv[0] + (d - O[1]) * lv[1], y

    def paint(ctx, cur):
        u, v, y = loc(ctx); o = np.repeat(CO[None], len(u), 0); k_ = np.clip(smoothstep(955, 968, y) * .3 + smoothstep(-40, -62, u) * .25, 0, .6)[:, None]; o = o * (1 - k_) + DK * k_
        hi = (G(v - 13, 3.8) * (u > -30) * (y < 930) * .53 + G(u - 52, 8) * G(v - 6, 7) * (y < 952) * .3)[:, None]; o = o + (HL - o) * hi
        ln = np.zeros(len(u)); q_ = u - (43 - 13 * np.clip(np.abs(v) / 25, 0, 1.15) ** 2); ln = np.maximum(ln, G(q_, .8) * .5 * (y > 925))                      # 鞋头那道缝
        ln = np.maximum(ln, G(y - 964, 1.1) * .4); ln = np.maximum(ln, G(v, .9) * (y < 910) * (y > 818) * (u < -48) * .46)
        ln = np.maximum(ln, G(y - (902 + 18 * np.clip(np.abs(v) / 28, 0, 1) ** 1.5), .8) * (u > -20) * (u < 10) * .5)                                           # 脚面上的弧缝
        return (o * (1 - ln[:, None]) + LN * ln[:, None]).astype(F32)

    def spaint(ctx, cur):
        u, v, y = loc(ctx); o = cur * (.82 + .3 * smoothstep(977, 966, y))[:, None]; q_ = G((u * .24) % 1 - .5, .18) * (y > 971) * .35; return (o * (1 - q_[:, None])).astype(F32)
    rows = [973, 967, 962, 957, 952, 948, 945, 942.5, 940.5, 939, 937.5, 936, 934, 931.5, 928.5, 924.5, 919.5, 913, 905, 896, 886, 876, 864, 846, 831, 821, 814]
    F.boot(Skin(CO, paint, shade=.26), Skin(rgb('#c98c38'), spaint, shade=.26), (org[0], org[1], org[1]), turn, back, top, plan, soles, (31, 2.25), rows, name='boot', rim=Skin(DK * 1.05, shade=.24))

    # 橡胶筒从靴口向脚踝收窄。
    for part in c.P.parts:
        if part.name in ('boot', 'boot_r'):
            x,d,y = R.art(np.asarray(part.v))
            k = .25*smoothstep(816,892,y)*smoothstep(933,899,y)
            x -= (x-cx-np.sign(x-cx)*(org[0]-cx))*k
            part.v = R.P(np.stack([x,d,y],1))
