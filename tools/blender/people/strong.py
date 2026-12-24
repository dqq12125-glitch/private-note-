# 壮汉。宽下颌、剃光的头顶、向上收尖的八字胡。肩臂和背心分别放样。
import os
import numpy as np
from kit.art import bil
from kit.cast import Cast, ell
from kit.base import Skin, rgb, smoothstep, unit, F32
from people.scientist import G, clean, derby
from kit.fine import pch

SK, TAN = '#fac9a5', '#ce8969'
RED, WINE = '#b64d43', '#813332'
BLUE, NAVY = '#496381', '#2b3e58'


def head(g):
    c, R, F, cx = g.c, g.R, g.F, g.cx
    c.face_hd(eyes=((779, 1011), (1269, 1011)), chin=1832, dx=23.9, s_eye=1055, s_chin=1853)
    c.ear_pts = [(x*1.8, y*1.8) for x, y in [
        (252, 250), (244, 232), (230, 221), (215, 220), (201, 230), (192, 247),
        (189, 267), (195, 286), (205, 302), (217, 321), (230, 327), (243, 325), (246, 295)]]
    c.egg(crown=44, hw=53, f=64, b=65, mid=107)
    # 侧图的上唇带有胡须，先退回皮肤，再单独做两绺胡子。后颈顺着头骨收进去。
    rows = []
    for y, w, f, b, q, bump, width in c._rows:
        w = np.interp(y, [60, 70, 87, 103, 119, 136, 151, 165, 173, 181, 190, 198, 201, 203],
                     [40, 47, 52, 53, 52, 50, 48, 46, 44, 36, 25, 16, 10, 2])
        b = np.interp(y, [60, 71, 94, 113, 133, 153, 169, 178, 190, 200, 203],
                      [-37, -48, -56, -56, -51, -45, -34, -14, 13, 36, 45])
        if y < 110:
            f = np.interp(y, [60, 70, 80, 93, 110], [61, 70, 75, 78, 81])
        if 153 < y < 180:
            f = np.interp(y, [153, 158, 165, 171, 177, 180], [77, 74, 73, 72, 72, 71])
            bump = 0
        rows.append((y, w, f, b, q, bump, width))
    # 头顶轮廓在太阳穴上方补采样，平缓接到圆顶。
    lower = [r for r in rows if r[0] >= 96]
    ys = np.linspace(lower[-1][0], rows[-1][0], 9)[1:]
    c._rows = lower+[(y, *row) for y, row in zip(ys, pch(rows[::-1], ys))]

    def scalp(ctx, cur):
        x, d, y = R.art(ctx.pos)
        side = smoothstep(44, 12, d)*smoothstep(134, 111, y)
        cur = cur + (c.SK-cur)*side[:, None]
        occ = smoothstep(112, 132, y - 13 * (np.abs(x-cx)/53)**2) * smoothstep(7, -23, d)
        spot = np.exp(-((x-cx+26+(y-67)*.65)/4.3)**2 - ((y-67)/6.3)**2) * smoothstep(5, 37, d)
        return (cur + (rgb(TAN)-cur)*occ[:, None]*.78 + (1-cur)*spot[:, None]*.68).astype(F32)

    # 深眉、眼白和胡须会截断连通肤色区。只在五官内部直接取高清图，避开外轮廓。
    def features(ctx, cur):
        x, d, y = R.art(ctx.pos)
        u = c.fh.cu+(x-cx)*c.fh.he/23.9
        v = c.fh.ve+(y-123)*(c.fh.vc-c.fh.ve)/79
        im = bil(c.fh.A, u, v)
        k = smoothstep(45, 41, np.abs(x-cx))*smoothstep(74, 90, y)*smoothstep(184, 175, y)*smoothstep(14, 44, d)
        return (cur+(im-cur)*k[:, None]).astype(F32)

    c.head(extra=[features, scalp])
    # 同一圈接后脑和头顶，脸覆盖的部分缩进三像素。
    a = np.arange(0, 360, 6)
    s = np.abs((a + 180) % 360 - 180)
    rings = []
    for y, w, f, b, q in c.head_rows():
        mid = c.hd + ((f+b)*.5-c.hd) * smoothstep(-46, 20, (b-c.hd)/c.sd)
        r = ell(cx, mid, y, w, f-mid, 0, q, angs=a, rdb=mid-b)
        v = r[:, :2] - [cx, mid]
        r[:, :2] -= v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), .1) * (
            9.5 * smoothstep(126, 110, s) * smoothstep(61, 71, y))[:, None]
        r[:, 1] -= 16 * smoothstep(55, 5, s) * smoothstep(62, 84, y)
        rings.append(r)
    for y, w, f, b in [(59, 38, 59, -35), (54, 32, 52, -28), (50, 25, 44, -19),
                        (47, 18, 35, -10), (45, 11, 26, -2), (44, 5, 18, 6)]:
        rings.append(ell(cx, 12, y, w, f-12, 0, 2, angs=a, rdb=12-b))
    p = R.loft('skull', rings, Skin(c.SK, scalp, shade=.25), cap0=True, cap1=(cx, 12, 43.8), line=.45)
    k = smoothstep(95, 65, R.art(p.v)[2])[:, None]
    p.n = unit(p.n*(1-k) + unit(p.n + unit(np.array([0, -1., .5])))*k)
    c.add(p, 'head')
    c.ears(cy=137, k=.94, fwd=2)
    for part in c.P.parts:
        if part.name == 'face':
            part.line *= smoothstep(1, 7, np.abs(R.art(part.v)[2]-ys[-1]))
    # 胡须根部沿面颊弯曲，前缘拱起。两端向外翘，暗面保留原画笔触。
    stations = [(-2, 154, 162, 3), (1, 152, 165, 6), (6, 150, 168, 9),
                (12, 149, 170, 10), (18, 150, 171, 10), (23, 153, 171, 9),
                (28, 157, 171, 8), (33, 160, 170, 7), (37, 160, 168, 6),
                (39, 158, 165, 4.8), (40, 156, 162, 3.4), (39, 154, 157, 1.8)]
    t = np.linspace(0, 2*np.pi, 18, endpoint=False)
    rings = []
    for u, top, bottom, height in stations:
        y = (top+bottom)*.5 + (bottom-top)*.5*np.sin(t)
        x = np.full_like(y, cx+u)
        depth = F.drop(('face',), x, y)[0][:, 1]
        rings.append(np.stack([x, depth + 1 + height*np.cos(t), y], 1))

    def hairs(ctx, cur):
        col = features(ctx, cur)
        k = smoothstep(.48, .23, col[:, 0])[:, None]
        return (cur + (col-cur)*k*.85).astype(F32)
    F.add(R.loft('whisker', rings, Skin(rgb('#3d302b'), hairs, shade=.23),
                 cap0=True, cap1=True, dense=3, line=.31), 'head', both=True)


def vest(g):
    c, F, R, T, cx = g.c, g.F, g.R, g.T, g.cx
    # 脖子到锁骨，宽度随斜方肌往下放开。
    neck = [(144, 40, 39, 43), (169, 42, 40, 44), (194, 44, 40, 50), (205, 65, 43, 54),
            (217, 87, 47, 59), (228, 104, 53, 63), (242, 111, 59, 68),
            (261, 87, 67, 66), (281, 92, 71, 68), (315, 94, 70, 68)]
    skin = F.pic(SK, TAN, parts=('neck',), tol=.16, no=(RED, WINE))
    rr = [ell(cx, 0, y, w, f, 56, 2.16, rdb=b) for y, w, f, b in neck]
    F.add(R.loft('neck', rr, skin, cap0=True, cap1=True, line=.35), 'neck')
    body = [(201, 66, 42, 57, 2), (216, 95, 51, 66, 2.1), (239, 103, 65, 75, 2.25),
            (275, 106, 80, 83, 2.35), (310, 110, 89, 86, 2.45), (328, 111, 86, 84, 2.45),
            (344, 112, 80, 81, 2.4), (358, 110, 84, 78, 2.35), (381, 101, 87, 71, 2.4),
            (400, 94, 85, 65, 2.4), (418, 92, 83, 63, 2.4), (434, 95, 87, 66, 2.4),
            (445, 91, 82, 62, 2.4), (455, 89, 79, 61, 2.4), (492, 92, 80, 66, 2.4)]
    g.top(body)
    # 从领口绕过肩膀到后背，一圈连续的布。上沿内折，另加滚边。
    a = np.linspace(0, np.pi*2, 80, endpoint=False)
    ang = np.abs((np.degrees(a)+180)%360-180)
    points = [(0, 0, 73, 265), (16, 29, 67, 261), (32, 52, 54, 248), (47, 63, 42, 229),
              (62, 66, 25, 210), (75, 67, 7, 203), (91, 69, -15, 204), (112, 70, -36, 210),
              (131, 63, -56, 215), (150, 47, -65, 223), (165, 25, -69, 227), (180, 0, -70, 228)]
    u, d, y = [np.interp(ang, np.array(points)[:, 0], col) for col in np.array(points).T[1:]]
    edge = np.stack([cx+u*np.sign(np.sin(a)), d, y], 1)
    def row(t):
        base = T.wrap(y+(322-y)*t, a, 0)
        k = np.minimum(t*3, 1)
        base[:, :2] = edge[:, :2] + (base[:, :2]-edge[:, :2])*(k*(2-k))
        # 领口下方的肩带外扩，跨过斜方肌前缘。
        bump = np.exp(-((ang-55)/24)**2)*np.sin(np.minimum(1, t*2.4)*np.pi)
        base[:, 1] += 15*bump
        # 肩后侧给三角肌留出凹口，前后片在肩峰上连成一条带。
        shoulder = np.exp(-((ang-97)/34)**2)*np.sin(np.pi*min(1, t*2.6))
        base[:, 0] += np.sign(np.sin(a))*(3*bump+7*shoulder)
        base[:, 2] -= 7*shoulder
        base[:, 1] -= 5*shoulder*smoothstep(95, 131, ang)
        return base
    rr = [row(t) for t in np.linspace(0, 1, 23)]
    rr.extend(T.wrap(np.full_like(a, y0), a, 0) for y0 in np.linspace(326, 463, 25))
    mat = F.pic(RED, WINE, parts=('vest',), tol=.17, no=(SK, BLUE), edge=2)
    mat.layers.extend(R.line(view, g.q(line), '#652624', 1.5, both=True, alpha=.86) for view, line in [
        ('F', [(603, 213), (606, 254), (614, 294), (620, 320)]),
        ('B', [(604, 214), (607, 260), (615, 293), (621, 322)])])
    F.add(R.loft('vest', rr, mat, line=.47), 'torso')
    v = row(.055)-edge
    v /= np.linalg.norm(v, axis=1, keepdims=True)
    n = np.cross(v, np.roll(edge, -1, 0)-np.roll(edge, 1, 0))
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    band = [edge + v*w + n*h for w, h in [(4,-5), (-1,-3), (-1,1), (0,2), (5,2), (6,1), (7,-2)]]
    F.add(R.loft('binding', band, c.flat('#ad453d', R.band('u', .67, .73, WINE)), line=.29), 'chest')


def arms(g):
    c, F, R, X = g.c, g.F, g.R, g.X
    # 肩峰、三角肌、肱二头肌、肘窝、前臂和手腕。每一圈的内外端高低不同。
    stations = [((578, 244), (577, 287), -4, 20), ((611, 228), (591, 299), -5, 35),
                ((643, 231), (606, 305), -8, 54), ((662, 246), (612, 312), -9, 57),
                ((677, 267), (617, 318), -9, 56), ((682, 291), (619, 327), -9, 53),
                ((682, 305), (620, 338), -9, 48), ((691, 324), (623, 359), -7, 50),
                ((698, 342), (629, 378), -6, 51), ((701, 365), (636, 391), -5, 45),
                ((703, 380), (647, 403), -5, 36), ((710, 395), (651, 414), -3, 37),
                ((716, 414), (650, 435), 0, 41), ((721, 442), (654, 454), 5, 42),
                ((722, 462), (663, 474), 11, 36), ((721, 487), (675, 497), 18, 29),
                ((721, 509), (679, 518), 24, 25), ((720, 524), (681, 531), 28, 23),
                ((717, 531), (684, 536), 29, 20)]
    skin = F.pic(SK, TAN, parts=('arm',), side=lambda x, d, y: d-3, tol=.18, no=(RED, WINE, BLUE))
    F.tube('arm', g.S(stations), skin, 'sleeve', n=38, rows=53, cap0=True, cap1=True, dense=1.2)
    # 肩部内圈藏进肩带，消除摆臂时从背面看到的断面。
    for p in c.P.parts:
        if p.name.startswith('arm'):
            x, d, y = R.art(np.asarray(p.v))
            k = smoothstep(119, 86, np.abs(x-g.cx))*smoothstep(315, 244, y)
            y += 13*k
            d *= 1-.19*k
            p.v = R.P(np.stack([x, d, y], 1))
    g.T.hand((X(700), 26, 521), (X(697), 48, 619), s=1.13, thin=1.35, curl=.66, splay=1.15, sk=SK, dark=TAN)
    for p in c.P.parts:
        if p.name.startswith(('hand', 'finger', 'thumb')):
            x, d, y = R.art(np.asarray(p.v))
            u = np.abs(x-g.cx) - 188
            v = d-26-(y-521)*.21
            a = .42*smoothstep(517, 553, y)
            x += np.sign(x-g.cx)*((np.cos(a)-1)*u - np.sin(a)*v)
            d += np.sin(a)*u + (np.cos(a)-1)*v
            p.v = R.P(np.stack([x, d, y], 1))
            nx, nd, nz = np.asarray(p.n).T
            sn = np.sin(a)*np.sign(x-g.cx)
            p.n = np.stack([nx*np.cos(a)+nd*sn, nd*np.cos(a)-nx*sn, nz], 1).astype(F32)
        if p.name.startswith(('arm', 'hand')):
            y = R.art(np.asarray(p.v))[2]
            p.line *= .9*smoothstep(260, 298, y)*smoothstep(531, 510, y) if p.name.startswith('arm') else smoothstep(520, 542, y)


def jeans(g):
    F, R, T, X, c = g.F, g.R, g.T, g.X, g.c
    pelvis = [(468, 90, 77, 62, 2.4), (479, 96, 78, 68, 2.4), (493, 100, 81, 75, 2.4),
              (512, 104, 82, 81, 2.4), (531, 108, 81, 85, 2.4), (552, 110, 79, 82, 2.4),
              (570, 113, 74, 74, 2.4), (582, 114, 69, 66, 2.35)]
    legs = [(595, 570, 56, 1, 65), (615, 573, 55, 2, 62), (638, 576, 53, 2, 61),
            (662, 579, 50, 1, 58), (688, 583, 45, 1, 54), (705, 586, 42, 0, 51),
            (718, 587, 44, 0, 53), (731, 588, 43, -2, 51), (745, 590, 40, -4, 48),
            (764, 592, 42, -8, 50), (786, 594, 44, -13, 50), (807, 596, 42, -17, 49),
            (831, 599, 37, -20, 45), (853, 601, 34, -22, 43), (873, 603, 39, -22, 46),
            (889, 605, 36, -21, 44), (898, 606, 37, -20, 46), (914, 607, 36, -19, 45)]
    mask = g.both([(531, 497), (614, 495), (614, 579), (530, 579)], 'B')
    m = F.pic(BLUE, NAVY, parts=('pelvis', 'leg'), tol=.13, no=(RED, SK, '#724e38'), mask=mask)
    F.pants(m, pelvis, [(y, X(x), w, d, r, r) for y, x, w, d, r in legs], 584, sag=(886, 20))
    pocket = [(541, 514), (597, 510), (601, 559), (573, 576), (544, 563)]
    rear = c.flat(BLUE, R.line('B', g.q(pocket+[pocket[0]]), NAVY, 1.5, both=True, smooth=False),
                  R.line('B', g.q([(545, 521), (593, 517)]), NAVY, 1.25, both=True))
    F.patch('pocket', g.q(pocket), 2.6, ('pelvis',), rear, 'pants', ang=180, grid=6, puff=1.3)
    F.patch('front_pocket', g.q([(586, 487), (605, 484), (612, 518), (604, 515), (592, 502)]),
            1.8, ('pelvis',), c.flat('#405875'), 'pants', grid=4)
    # 双层皮带、穿孔、扣舌和牛仔布裤袢。
    leather = c.flat('#80583f', R.band('u', 0, .16, '#42291e'), R.band('u', .84, 1, '#44291d'))
    T.girdle('belt', leather, lambda x, d: 468 + .06*d, 18, t=5, n=80)
    T.frame('buckle', (X(508), 87, 472), (1, 0, 0), (0, 0, -1), 20, 20, 3.1, '#b1a79c', 'hips', bar=False)
    F.strip('prong', [(X(486), 88, 473), (X(491), 91, 473), (X(501), 90, 473)],
            4.2, 3.5, c.flat('#a79c92'), 'hips', both=False, n=8)
    F._bvh = {}
    F.patch('belt_end', g.q([(529, 456), (588, 455), (599, 466), (599, 474), (587, 485), (529, 488)]),
            2, ('belt',), leather, 'hips', both=False, grid=5, rnd=4)
    for i, x in enumerate([471, 521, 553]):
        p, n = g.seat('hole', X(x), 473, ('belt', 'belt_end'), .3)
        T.blob('hole%d' % i, p, (2.4, 1, 2.6), c.flat('#241812'), 'hips', n=10)
    for x, y, angle in [(540, 472, 0), (571, 470, 0), (512, 464, 180), (576, 464, 180)]:
        F.patch('loop', g.q([(x-5, y-19), (x+5, y-19), (x+5, y+19), (x-5, y+19)]),
                4, ('belt', 'belt_end'), c.flat(BLUE if x != 540 else '#684431'), 'hips', ang=angle,
                both=x in (571, 576), grid=4, rnd=1)
    derby(g, (X(607), -19), 24, -61, 92, col='#44403c', dark='#282629', hi='#807970', sole='#252323')


def build():
    c = Cast('strong', tex=int(os.environ.get('ECHO_TEX', 2048)), side=510)
    c.skin(SK, TAN)
    c.body(chin=202, eye=123, hw=49, hd=8, sh=(636, -8, 274), el=(679, -4, 394),
           wr=(700, 26, 521), tip=(697, 48, 619), hip=(569, 573), knee=(588, 0, 724),
           ankle=(607, -19, 910), waist=466, crotch=584, nb=220, rarm=39, rleg=51)
    g = G(c)
    head(g)
    vest(g)
    arms(g)
    jeans(g)
    # 粗手臂转动时扩大肩头权重的渐变区，避免后肩折出横沟。
    body = c.P.body
    original = body.weights
    def weights(v, mode):
        if mode != 'sleeve':
            return original(v, mode)
        x, d, y = c.R.art(np.asarray(v))
        blend = smoothstep(171, 92, np.abs(x-c.cx))*smoothstep(347, 273, y)
        return original(v, 'arm')*(1-blend[:, None])+original(v, 'chest')*blend[:, None]
    body.weights = weights
    clean(c, 'vest', 'binding', 'neck', 'arm', 'leg', 'pelvis', 'skull', 'boot', 'hand')
    return g.done()

