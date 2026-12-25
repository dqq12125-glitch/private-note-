# 树医生。以正面为准，帽带右侧插叶，圆眼镜下面露出笑纹和胡茬。
import os
import numpy as np
from kit.cast import Cast
from kit import school
from kit.base import rgb, smoothstep, F32
from kit.locks import Hair
from people.scientist import G, glasses, derby, revers, vshirt, clean, armseam
from people.fit_champ import Tails, limp
from people.farmer import strawhat

IVORY, SHADOW, INK = '#f5ebd8', '#c5b29b', '#776351'
SAGE, OLIVE, TROUSER = '#b3be8b', '#788055', '#805f49'
SKIN, BROWN = '#ffd4af', '#5c4130'


def head(g):
    c, F, R, cx = g.c, g.F, g.R, g.cx
    c.face_hd(eyes=((840, 1036), (1231, 1036)), chin=1647, dx=23.8, s_eye=1013, s_chin=1520)
    c.ear_pts = [(x*1.8, y*1.8) for x, y in [
        (237, 238), (229, 226), (216, 220), (206, 223), (199, 233), (197, 247),
        (201, 263), (210, 279), (222, 290), (232, 292), (239, 286), (240, 262)]]
    c.egg(crown=61, hw=55, f=63, b=59, mid=128)
    profile = [(94, 54, 64, 60), (110, 58, 67, 65), (126, 61, 69, 68),
               (139, 61, 67, 69), (152, 57, 64, 66), (167, 53, 61, 59),
               (180, 47, 55, 53), (190, 40, 50, 45), (198, 35, 46, 39)]
    H = Hair(c, profile, light='#70503d', dark='#493125', ink='#281914')
    # 剔除帽檐和眼镜腿。耳前的小尖贴在皮肤上，不让发片挡住镜腿。
    masks = {'F': [(0, 565), (231, 478), (277, 411), (338, 357), (500, 340), (662, 357),
                   (723, 411), (769, 478), (1000, 565)],
             'S': [(0, 462), (212, 424), (445, 381), (749, 342), (1000, 338)],
             'B': [(0, 344), (274, 437), (500, 451), (726, 437), (1000, 344)]}
    def at(v, p):
        x, y = H.xy(v, *p)
        return cx+x, y
    c.hair_hd((457, 134), fit=False, nape=196,
              sub={v: [[at(v, p) for p in line+[(1100, -100), (-100, -100)]]] for v, line in masks.items()},
              seeds={v: at(v, p) for v, p in [('F', (298, 437)), ('S', (335, 511)), ('B', (500, 558))]})
    H.light = rgb('#71513f')
    # 将贴图在下颌边缘被拉长的胡茬逐渐淡出。
    def cheek(ctx, cur):
        x, d, y = R.art(ctx.pos)
        k = smoothstep(40, 17, d)*smoothstep(165, 189, y)
        return (cur+(c.SK-cur)*k[:, None]*.83).astype(F32)
    c.head(extra=[cheek, H.sideburn([(572, 364), (532, 421), (506, 520), (484, 484),
                             (462, 445), (426, 433), (392, 456), (373, 479), (379, 384)]),
                  R.area('F', [(cx+x, y) for x, y in [(-56, 95), (55, 95), (54, 143), (28, 128),
                                                      (0, 124), (-27, 127), (-54, 142)]],
                         '#bb7852', alpha=.29, soft=2)])
    c.ears(cy=169, k=1.05, fwd=4)
    H.tuck(159, 198, amt=10)
    edge = [(0, 110), (6, 122, 1), (7, 111), (20, 124, 1), (21, 111), (39, 125, 1), (43, 112),
            (56, 122), (66, 142), (72, 151, 0), (79, 142), (90, 140), (101, 150), (112, 172),
            (120, 184, .5), (127, 178), (138, 191, 1), (142, 186), (151, 194, .7),
            (155, 188), (161, 194, .5), (166, 190), (173, 195, .6), (180, 191),
            (187, 195, .7), (194, 190), (199, 194, .5), (205, 188), (209, 194, .7),
            (218, 186), (222, 191, 1), (233, 178), (240, 184, .5), (248, 172), (259, 150),
            (270, 140), (281, 142), (288, 151, 0), (294, 142), (302, 123), (314, 114),
            (328, 108), (348, 107)]
    H.mass([('t' if o else 'v', 'A', a, y, *o) for a, y, *o in edge], crown=(0, 2), rows=11, low=4)
    glasses(c, F, 25, 155.5, 17, 17, sq=2, r=1.12, bridge=3, hinge=-2, back=4, ear=-3,
            col='#67452f', hi='#b78b60', hair=('hair_top',))
    strawhat(c, F)
    # 帽冠比农用草帽平，缎带略宽，靠后半圈的檐垂到耳朵下。
    for p in c.P.parts:
        if p.name.startswith('hat'):
            x, d, y = R.art(np.asarray(p.v))
            x = cx+(x-cx)*(.969+.12*smoothstep(98, 58, y))
            y += 5*smoothstep(94, 130, np.hypot(x-cx, d)) + 1.5*smoothstep(57, 120, -d)
            if p.name == 'hat_brim':
                # 檐底压暗，外圈添上交错的短编织纹。
                def weave(ctx, cur):
                    u, v = ctx.uv.T
                    k = np.floor(u*21)
                    dash = np.abs((v*72 + .31*k + .16*np.sin(k*5))%1-.5)
                    ink = smoothstep(.29, .20, dash)*smoothstep(.18, .08, abs(u*21%1-.5))
                    return (cur*(1-.32*ink[:, None])).astype(F32)
                p.skin.layers.append(weave)
            if p.name == 'hat_band':
                y -= 5*smoothstep(104, 95, y+.12*d)
                p.skin.layers.append(R.band('u', 0, .22, BROWN, soft=.035))
            p.v = R.P(np.stack([x, d, y], 1))
    leaf(g)


def leaf(g):
    # 叶脉两侧沿中线折起，叶尖朝画面右上方。
    c, F, R, cx = g.c, g.F, g.R, g.cx
    mid = [(54, 17, 101, 1.1), (58, 17, 94, 2), (59, 18, 89, 5),
           (62, 19, 84, 8), (67, 20, 79, 9), (73, 21, 75, 7), (80, 22, 71, 4), (87, 24, 66, .35)]
    def ring(x, d, y, w):
        return np.array([[cx+x+u*w*.67, d+v, y+u*w*.74] for u, v in
                         [(-1, 0), (-.52, 1), (0, 2.4), (.55, 1), (1, 0), (.5, -.6), (0, -.3), (-.5, -.6)]])
    mat = c.flat('#96ad50', R.line('F', [(cx+x, y) for x, d, y, w in mid], '#52612c', 1),
                 R.line('F', [(cx+66, 80), (cx+75, 80)], '#52612c', .85), shade=.22)
    F.add(R.loft('leaf', [ring(*q) for q in mid], mat, cap0=True, cap1=True, dense=2.6, line=.3), 'head')


def jacket(g):
    c, F, T, R, X, q = g.c, g.F, g.T, g.R, g.X, g.q
    # 外套松量在腰以下逐行增加。前襟露出衬衫，后摆从腰下开衩。
    body = [(215, 35, 23, 43, 2), (225, 49, 29, 50, 2), (237, 63, 36, 54, 2),
            (248, 91, 43, 60, 2.1), (259, 107, 48, 66, 2.15), (270, 112, 53, 69, 2.2),
            (286, 109, 60, 72, 2.25), (310, 105, 67, 75, 2.3), (340, 100, 74, 77, 2.35),
            (365, 98, 77, 76, 2.35), (395, 98, 79, 73, 2.35), (425, 99, 81, 73, 2.35),
            (445, 101, 82, 74, 2.35), (470, 105, 84, 77, 2.35), (490, 110, 86, 80, 2.3),
            (515, 113, 88, 84, 2.25), (545, 117, 90, 89, 2.25), (575, 120, 92, 94, 2.2)]
    opening = [(215, 31), (232, 38), (248, 41), (268, 42), (305, 40), (343, 37), (386, 35),
               (421, 36), (451, 38), (478, 40), (515, 44), (554, 48), (590, 52)]
    g.top(body)
    c.neck(r=24, chest=43, to=305, up=44)
    # 领座下方用衬衫的后片封住肩背。
    a = np.linspace(-np.pi, np.pi, 48, endpoint=False)
    lining = []
    for y in (216, 223, 234, 252, 265):
        row = T.wrap(y, a, -11)
        # 前半圈退到颈部中线后，不遮住敞开的领口。
        row[:, 1] = np.minimum(row[:, 1], 0) + .12*np.maximum(row[:, 1], 0) - 1
        lining.append(row)
    F.add(R.loft('shirt_back', lining, c.flat(IVORY), cap0=True, cap1=True, line=0), 'chest')
    def tilt(d, y):
        return smoothstep(477, 575, float(y))*np.interp(d, [-95, -45, 0, 45, 87], [3, 1, -6, 2, 14])
    tails = Tails(g, body, opening, [(215, 0), (498, 0), (525, 3), (585, 11)], tilt, th=5.5, n=37)
    def rect(x, y, u, v):
        return [(x, y), (u, y), (u, v), (x, v)]
    mask = g.both(rect(542, 211, 611, 400))+g.both(rect(577, 462, 635, 560))
    mask += g.both(rect(548, 390, 582, 531))+[('B', rect(416, 191, 608, 254))]
    cloth = F.pic(IVORY, SHADOW, parts=('jacket',), no=(SKIN, SAGE, TROUSER), tol=.14, edge=2, mask=mask)
    cloth.layers.append(R.line('B', [(g.cx, 232), (g.cx, 498)], '#aa9783', 1, alpha=.8))
    tails.build('jacket', cloth, np.linspace(216, 575, 39), '#b7a78f', inner=13)
    shirt = F.pic(SAGE, OLIVE, parts=('shirt',), views='F', no=(IVORY, TROUSER), tol=.14,
                  mask=[('F', rect(503, 248, 524, 474)), ('F', rect(530, 300, 554, 331))])
    vshirt(g, [(227, 7), (260, 9), (310, 11), (410, 14), (457, 17), (475, 22)],
           [(0, 279), (6, 265), (11, 251), (20, 244), (31, 234), (55, 234)], 476, shirt, half=50)
    F.patch('placket', q([(505, 291), (513, 275), (522, 258), (520, 472), (505, 472)]), 1.4, ('shirt',),
            c.flat(SAGE, R.line('F', q([(518, 282), (518, 469)]), OLIVE, 1.4)), 'coat', both=False, grid=6)
    F.patch('pen_pocket', q(rect(536, 309, 554, 323)), 1.6, ('shirt',), c.flat(SAGE), 'coat', both=False)
    for i, y in enumerate((293, 335, 379, 422, 453)):
        g.button('shirt_btn%d' % i, X(512.5), y, ('placket',), r=3.1, t=1.7, col='#d5d6a2', dark='#383921', mode='coat')
    # 衬衫领尖在翻领下面，后颈露出一圈绿色领座。
    school.collar(T, [
        [(531, 42, 265), (526, 43, 254), (525, 44, 248), (530, 46, 249), (536, 51, 263), (545, 54, 278), (538, 49, 269)],
        [(535, 33, 264), (533, 34, 249), (534, 35, 238), (539, 36, 239), (546, 40, 251), (551, 41, 266), (543, 39, 258)],
        [(541, 15, 253), (540, 14, 234), (541, 13, 220), (546, 13, 220), (550, 12, 235), (552, 11, 246), (546, 13, 242)],
        [(540, -14, 241), (540, -15, 218), (540, -18, 207), (544, -20, 206), (547, -23, 220), (549, -24, 232), (543, -20, 239)],
        [(527, -32, 234), (527, -34, 210), (528, -37, 195), (531, -39, 194), (535, -42, 205), (537, -43, 214), (531, -39, 228)],
        [(511.5, -37, 234), (511.5, -39, 207), (511.5, -41, 190), (511.5, -43, 189), (511.5, -45, 201), (511.5, -47, 214), (511.5, -43, 229)]],
                  SAGE, OLIVE, 511.5, name='shirt_collar')
    revers(g, [
        [(553, 43, 277), (552, 45, 271), (554, 46, 267), (569, 46, 278), (590, 37, 268)],
        [(553, 32, 267), (552, 33, 253), (553, 35, 248), (567, 34, 253), (581, 28, 254)],
        [(549, 7, 252), (548, 7, 235), (551, 6, 227), (562, 4, 232), (573, -2, 240)],
        [(541, -24, 242), (540, -26, 219), (543, -29, 210), (553, -38, 217), (560, -42, 231)],
        [(528, -38, 239), (529, -42, 213), (532, -45, 201), (538, -47, 210), (543, -52, 223)],
        [(511.5, -42, 238), (511.5, -45, 209), (511.5, -48, 196), (511.5, -51, 206), (511.5, -54, 219)]],
           IVORY, SHADOW, ink=INK, n=51)
    lapel = [(554, 266), (589, 293), (585, 306), (567, 345), (554, 376), (547, 399), (547, 371), (550, 325)]
    F.patch('lapel', q(lapel), 3, ('jacket',), c.flat(IVORY, R.line('F', q(lapel+[lapel[0]]), INK, 1.6, both=True, smooth=False),
            R.line('F', q([(555, 272), (584, 295),
            (565, 341), (548, 386)]), SHADOW, 1.2, both=True, smooth=False)), 'coat', grid=5, bev=1, rnd=1, flat_=.25)
    # 两个腰袋和一个胸袋。袋盖盖住袋身上沿。
    for key, bag, flap, x, y, both in [
        ('breast', [(568, 331), (606, 330), (606, 378), (601, 383), (571, 382), (567, 379)],
         [(569, 324), (606, 324), (607, 340), (589, 348), (568, 341)], 589, 338, False),
        ('hipbag', [(583, 482), (614, 476), (625, 542), (621, 549), (594, 554), (590, 550)],
         [(582, 474), (618, 469), (623, 490), (618, 495), (589, 497)], 613, 487, True)]:
        # 袋身面上的缝线向内让开倒角，减面后仍能辨认。
        center = np.mean(bag, axis=0)
        inset = [(x*.9+center[0]*.1, y*.93+center[1]*.07) for x, y in bag]
        seam = [R.line('F', q(inset+[inset[0]]), '#897259', 1.35, both=both, smooth=False)]
        if not both:
            seam.extend(R.line('F', q([(u, 353), (u, 377)]), INK, 1.1) for u in (588, 592))
        F.patch(key, q(bag), 2.6, ('jacket',), c.flat(IVORY, *seam), 'coat', both=both, grid=5, puff=1.5, rnd=3, dense=1.45)
        F.patch(key+'_flap', q(flap), 2.3, ('jacket', key), c.flat('#f1e6d1',
                R.line('F', q(flap+[flap[0]]), INK, 2.1, both=both, smooth=False)), 'coat', both=both, grid=4)
        g.button(key+'_btn', X(x), y, (key+'_flap',), r=4, t=2.2, col='#ae8d63', dark=BROWN, both=both, mode='coat')
    for i, (x, y) in enumerate([(464, 403), (460, 457), (455, 512)]):
        g.button('button%d' % i, X(x), y, ('jacket_r',), r=5.7, t=3, col='#97724d', dark=BROWN, mode='coat')
        p = [g.seat('hole', X(1023-x+u), y-u*.08, ('jacket',), .55)[0] for u in (-4, 0, 5)]
        F.strip('hole%d' % i, p, 1.9, 1, c.flat(INK), 'coat', n=6, both=False, line=.18)


def sleeves(g):
    c, F, R, X = g.c, g.F, g.R, g.X
    stations = [((599, 250), (594, 294), -12, 21), ((617, 255), (600, 318), -12, 31),
                ((630, 266), (606, 336), -13, 36), ((637, 285), (608, 351), -13, 39),
                ((645, 320), (610, 373), -13, 40), ((652, 335), (611, 386), -11, 39),
                ((656, 357), (611, 399), -10, 38), ((663, 386), (614, 415), -8, 37),
                ((671, 402), (619, 426), -6, 37), ((673, 418), (623, 445), -2, 36),
                ((682, 446), (630, 470), 6, 35), ((690, 477), (638, 495), 15, 34),
                ((699, 509), (645, 523), 24, 34), ((701, 518), (647, 532), 27, 33),
                ((699, 521), (649, 534), 28, 32), ((695, 520), (653, 531), 27, 27)]
    mat = F.pic(IVORY, SHADOW, parts=('sleeve',), no=(SKIN, SAGE), tol=.14,
                side=lambda x, d, y: d+5, mask=g.both([(600, 249), (629, 249), (629, 356), (600, 356)]))
    mat.layers.extend([armseam(g, INK), R.line('F', g.q([(637, 504), (661, 491), (695, 487)]), INK, 1, both=True)])
    F.tube('sleeve', g.S(stations), mat, 'sleeve', n=32, rows=39, cap0=True, cap1=True)
    F.tube('cuff', g.S([((690, 509), (650, 520), 24, 26), ((695, 522), (653, 535), 29, 27),
                         ((694, 527), (654, 538), 30, 26), ((692, 528), (656, 539), 30, 23),
                         ((688, 526), (662, 535), 29, 18)]), c.flat(SAGE), 'arm', n=30, cap1=True)
    for i, y in enumerate([490, 506]):
        g.button('wrist%d' % i, g.cx-2, y, ('sleeve',), ang=90, both=True, r=3.9, t=2.2,
                 col='#936d4e', dark=BROWN, mode='arm')
    g.T.hand((X(675), 30, 531), (X(685), 48, 615), s=.92, thin=1.14, curl=.42, sk=SKIN, dark='#db9978')
    # 让掌心朝内稍偏前，正面能分清各根手指。
    for p in c.P.parts:
        if p.name.startswith(('hand', 'finger', 'thumb')):
            x, d, y = R.art(np.asarray(p.v))
            u, v = np.abs(x-g.cx)-163.5-.12*(y-531), d-30-.21*(y-531)
            a = .32*smoothstep(531, 571, y)
            cs, sn = np.cos(a), np.sin(a)
            sign = np.sign(x-g.cx)
            x += sign*((cs-1)*u-sn*v)
            d += sn*u+(cs-1)*v
            p.v = R.P(np.stack([x, d, y], 1))
            nx, nd, nz = np.asarray(p.n).T
            p.n = np.stack([cs*nx+sign*sn*nd, cs*nd-sign*sn*nx, nz], 1).astype(F32)


def trousers(g):
    c, F, R, X, T = g.c, g.F, g.R, g.X, g.T
    pelvis = [(467, 71, 65, 49, 2.15), (485, 74, 67, 51, 2.15), (505, 81, 67, 58, 2.2),
              (528, 88, 69, 64, 2.3), (555, 95, 67, 67, 2.3), (578, 99, 62, 67, 2.35)]
    leg = [(591, 563, 48, 0, 61), (620, 566, 46, 1, 57), (650, 569, 43, 1, 52),
           (685, 573, 39, 1, 46), (702, 575, 38, 0, 44), (718, 577, 39, 0, 46),
           (732, 578, 37, -1, 43), (746, 580, 34, -4, 41), (767, 581, 36, -9, 41),
           (790, 582, 37, -13, 40), (811, 584, 35, -16, 39), (839, 586, 31, -19, 37),
           (861, 588, 34, -20, 39), (876, 589, 35, -20, 41), (888, 590, 32, -19, 38),
           (907, 591, 33, -18, 42), (916, 591, 32, -18, 41)]
    F.pants(F.pic(TROUSER, '#50382a', parts=('pelvis', 'leg'), tol=.14, no=(IVORY, SAGE)),
            pelvis, [(y, X(x), w, d, r, r) for y, x, w, d, r in leg], 581, sag=(884, 19))
    old = c.T
    g.top(pelvis)
    # 外套下面的腰带沿后腰收紧，避免远看减面后从侧缝露出。
    T.girdle('belt', c.flat('#704431'), lambda x, d: 482+0*x, 11, t=3.6, n=48)
    T.frame('buckle', (X(513), 74, 483), (1, 0, 0), (0, 0, -1), 17, 12, 2.3, '#c2a078', 'hips', bar=False)
    F.strip('prong', [(X(495), 75, 483), (X(501), 77, 483), (X(509), 76, 483)], 2.5, 2,
            c.flat('#c2a078'), 'hips', n=6, both=False)
    F.patch('keeper', g.q([(535, 471), (541, 471), (541, 494), (535, 494)]), 2.5, ('belt',),
            c.flat('#674332'), 'hips', both=False, grid=4)
    c.T = old
    derby(g, (X(591), -18), 21, -56, 82, col='#965e3e', dark='#673e29',
          ink='#3c2217', hi='#d59b69', sole='#553724', lace='#503123')


def build():
    c = Cast('treedoc', tex=int(os.environ.get('ECHO_TEX', 2048)), side=507)
    c.skin(SKIN, '#e3a581')
    c.body(chin=226, eye=152.5, hw=46, hd=1, sh=(608, -13, 284), el=(640, -7, 408),
           wr=(675, 30, 531), tip=(685, 48, 615), hip=(562, 571), knee=(578, -1, 730),
           ankle=(591, -18, 909), waist=467, crotch=581, nb=239, rarm=27, rleg=44)
    g = G(c)
    head(g)
    jacket(g)
    sleeves(g)
    trousers(g)
    limp(c.P.body)
    clean(c, 'jacket', 'neck', 'shirt', 'sleeve', 'lapel', 'collar', 'hipbag', 'breast',
          'placket', 'cuff', 'hat', 'leg', 'pelvis', 'boot')
    return g.done()

