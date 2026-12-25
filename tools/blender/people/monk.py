# 老和尚。光头和下颌连成一片，前襟按正面交叠，布鞋露出脚背。
import os
import numpy as np
from kit.cast import Cast, ell
from kit.base import Skin, rgb, smoothstep, unit
from kit.fine import pch
from kit.facehd import HANG
from people.scientist import G, clean
from people.fit_champ import limp

SK, TAN = '#f4c6a2', '#ca9073'
OCHRE, UMBER, INK = '#df9951', '#aa744e', '#563225'
PANTS, BELT = '#805944', '#805034'


def head(g):
    c, R, cx = g.c, g.R, g.cx
    c.face_hd(eyes=((765, 1091), (1292, 1091)), chin=1919, dx=25.8, s_eye=1068, s_chin=1880)
    c.ear_pts = [(u * 1.8, v * 1.8) for u, v in [
        (234, 257), (221, 240), (206, 233), (190, 237), (178, 254), (174, 279),
        (177, 299), (191, 319), (203, 345), (213, 353), (228, 351), (235, 328)]]
    # 用同一组角度从下巴绕至后枕，鼻尖只改变形状，不在鼻翼压出阴影。
    angles = np.sort(np.unique(np.r_[HANG, np.arange(-126, 232, 6)]))
    rings, base = [], []
    profile = c._rows[::-1]
    heights = [row[0] for row in profile]
    heights += [y for y in range(68, 125, 4) if min(abs(y-h) for h in heights) > 2.4]
    for y in sorted(set(heights), reverse=True):
        w, f, b, sq, bump, sig = pch(profile, y)[0]
        b = np.interp(y, [60, 72, 83, 94, 105, 115, 129, 148, 169, 181, 194, 204, 212],
                      [-28, -41, -48, -52, -54, -54, -51, -43, -31, -27, -20, 16, 51])
        if y > 150:
            w = np.interp(y, [150, 167, 183, 193, 201, 209, 212], [52, 48, 43, 37, 27, 16, 6])
        if y <= 151:
            w = np.interp(y, [59, 69, 80, 96, 110, 126, 141, 151], [40, 50, 56, 60, 61, 59, 55, 52])
        if y < 106:
            sq = 2.06
        if y < 91:
            f = np.interp(y, [60, 70, 80, 91], [67, 75, 80, 83])
        mid = (f + b) / 2
        q = ell(cx, mid, y, w, f-mid, 0, sq, angs=angles, rdb=mid-b)
        base.append(q.copy())
        q[:, 1] += bump * np.exp(-((q[:, 0]-cx)/sig)**2) * (q[:, 1] > mid)
        rings.append(q)
    for y, w, r in [(61, 43, 48), (55, 36, 40), (50, 28, 31), (46, 19, 21), (43.5, 9, 10)]:
        q = ell(cx, 17, y, w, r, 0, 2, angs=angles)
        base.append(q)
        rings.append(q)
    # 面部投影上端接额纹和头顶高光，后枕单独画一弧暖色。
    def nape(ctx, cur):
        x, d, y = R.art(ctx.pos)
        k = smoothstep(0, -23, d)*smoothstep(128, 132, y - 14*((x-cx)/55)**2)
        return cur + (c.SKD-cur)*k[:, None]*.86
    mat = Skin(c.SK, R.img('F', *c._face), nape,
               R.line('F', g.q([(491, 88), (510, 89), (532, 88)]), '#ac725a', 1.05),
               R.line('F', g.q([(499, 80), (511, 81), (524, 80)]), '#ba8065', 1),
               R.area('F', g.q([(469, 71), (474, 61), (492, 54), (486, 62)]), '#ffe2c9', soft=1.6),
               shade=.23)
    p = R.loft('face', rings, mat, nsrc=base, cap0=True, cap1=(cx, 17, 42.8), line=.43, dense=3.5)
    p.n = unit(p.n + unit(np.array([0., -1., .5])) * .55)
    c.add(p, 'head')
    c.ears(cy=146, k=.94, fwd=4)
    for ear in c.P.parts[-2:]:
        x, d, y = R.art(np.asarray(ear.v))
        x -= np.sign(x-cx)*smoothstep(143, 172, y)*4.2
        ear.v = R.P(np.stack([x, d, y], 1))


def robe(g):
    c, R, F, X = g.c, g.R, g.F, g.X
    # 里衣、交领和两道腰带。领口中露出脖子的一小块。
    tunic = [(196, 31, 30, 35, 2), (209, 40, 38, 38, 2), (228, 57, 45, 45, 2),
             (255, 89, 53, 63, 2.1), (300, 95, 64, 68, 2.2), (360, 94, 73, 69, 2.2),
             (412, 97, 81, 71, 2.3), (438, 92, 76, 65, 2.3), (462, 91, 75, 65, 2.3),
             (493, 98, 81, 71, 2.3), (555, 111, 86, 76, 2.3), (630, 119, 89, 81, 2.3)]
    gold = F.pic(OCHRE, '#be743d', parts=('inner',), views='F', no=(UMBER, BELT, SK), tol=.13)
    F.coat('inner', tunic, gold, 196, 627, mode='coat', rows=44,
           tilt=lambda d, y: 6*(d/90-1)*smoothstep(555, 625, y))
    # 后颈从枕骨向下展开，后领包住内衣上缘。
    neck = [(146, 16, 3, 16), (162, 21, 1, 23), (176, 25, 1, 28),
            (188, 27, 0, 30), (200, 28, 0, 33), (215, 27, 0, 33), (237, 27, 2, 32)]
    F.add(R.loft('neck', [ell(c.cx, d, y, w, r, 32) for y, w, d, r in neck],
                 c.flat(SK, R.band('y', 142, 191, TAN, soft=8)), cap1=True, line=.32), 'neck')
    # 白内领沿后颈包到两侧，与胸前交领重合。
    a = np.linspace(.87, 2*np.pi-.87, 46)
    collar = []
    for w, rad, y in [(28, 32, 198), (29, 34, 187), (34, 38, 185), (39, 42, 186),
                      (43, 45, 192), (45, 46, 202)]:
        collar.append(np.stack([g.cx+w*np.sin(a), rad*np.cos(a),
                                y+21*smoothstep(-.8, .65, np.cos(a))], 1))
    F.add(R.loft('linen_rim', collar, c.flat('#fae9ce'), closed=False, line=.32), 'chest')
    def patch(name, pts, depth, mat, on=('inner',), mode='coat'):
        F._bvh = {}
        F.patch(name, g.q(pts), depth, on, mat, mode, both=False, rnd=1.5, grid=6, bev=1, line=.37)
    patch('throat', [(481, 200), (542, 200), (540, 223), (513, 261), (487, 226)], 1.4,
          c.flat(SK, R.band('y', 190, 234, TAN, soft=5)), mode='chest')
    for i, pts in enumerate([[(475, 201), (484, 203), (519, 263), (512, 281), (481, 232)],
                             [(540, 201), (549, 202), (543, 232), (512, 281), (503, 267), (530, 230)]]):
        patch('linen'+str(i), pts, 2.7+i, c.flat('#fff0d7'), mode='chest')
    patch('fold_under', [(466, 222), (477, 202), (489, 245), (517, 284), (494, 317), (461, 252)],
          4.1, c.flat('#df9b54'), mode='chest')
    patch('cross', [(546, 204), (562, 240), (534, 294), (456, 425), (442, 393), (496, 303), (533, 239)],
          5, c.flat('#e6a25e', R.line('F', g.q([(547, 213), (521, 266), (451, 379)]), INK, 1.3)), mode='coat')
    belt = c.flat(BELT, *[R.line('F', g.q(p), '#4b281b', 2.2) for p in (
        [(443, 434), (482, 444), (544, 452)], [(450, 431), (513, 439), (578, 431)], [(449, 466), (497, 462), (552, 452)],
        [(455, 454), (510, 457), (552, 451)])])
    g.T.girdle('sash', belt, lambda x, d: 448 + d*.04, 18, t=6, n=56, mode='coat')
    for i, pts in enumerate([[(538, 452), (550, 451), (554, 594), (525, 586), (529, 502)],
                             [(550, 450), (562, 451), (574, 558), (556, 564)]]):
        patch('tail'+str(i), pts, 9, c.flat(BELT, R.line('F', g.q([pts[0], pts[-1]]), INK, 1.8),
              R.line('F', g.q([(545+i*10, 455), (542+i*18, 490), (537+i*30, 581-i*28)]), '#512f1f', 2.3)))
    g.T.blob('knot', (X(548), 83, 455), (12, 12, 14),
             c.flat('#936142', R.line('F', g.q([(542, 443), (549, 452), (551, 468)]), INK, 2)), 'coat', n=16)
    # 外袍从后颈整片垂下，前摆比侧缝长，里面做深色衬里。
    outer = [(189, 43, 41, 45, 2), (212, 62, 57, 59, 2), (229, 86, 61, 65, 2.1),
             (249, 110, 73, 74, 2.2), (272, 116, 84, 80, 2.25), (313, 109, 94, 83, 2.4),
             (369, 107, 101, 83, 2.4), (425, 110, 108, 81, 2.4), (468, 114, 107, 83, 2.4),
             (530, 124, 109, 90, 2.4), (619, 136, 113, 97, 2.4), (740, 149, 119, 103, 2.35)]
    cloth = F.pic(UMBER, '#855437', parts=('robe',), tol=.135, no=(OCHRE, SK))
    cloth.layers.append(lambda ctx, col: np.where(((R.art(ctx.pos)[2] < 217) &
                        (R.art(ctx.pos)[1] > 2))[:, None], rgb(UMBER), col))
    cloth.layers.append(lambda ctx, col: np.where(((R.art(ctx.pos)[1]>0) &
                        (np.abs(R.art(ctx.pos)[0]-g.cx)>88) & (R.art(ctx.pos)[2]<528))[:, None],
                        rgb(UMBER)*.81+col*.19, col))
    cloth.layers.append(R.line('F', g.q([(567, 209), (587, 270), (593, 425), (612, 754)]),
                               '#70422c', 1.4, both=True))
    F.coat('robe', outer, cloth, 189, 740, rows=60, n=72, mode='coat',
           open=[(189, 28), (208, 38), (260, 51), (412, 58), (550, 65), (740, 76)],
           lip=5, back=(c.flat('#70452f'), 780, 3),
           tilt=lambda d, y: 18*smoothstep(630, 740, y)*(np.abs(d)/94*1.7-1)+
                             12*smoothstep(254, 189, y)*smoothstep(-30, 29, d))


def sleeves(g):
    c, F, X = g.c, g.F, g.X
    st = [((604, 236), (599, 306), -9, 26), ((624, 245), (600, 337), -10, 43),
          ((638, 263), (603, 357), -11, 48), ((653, 305), (605, 381), -10, 51),
          ((668, 356), (607, 419), -7, 55), ((687, 406), (612, 468), -2, 59, 6),
          ((702, 449), (624, 515), 7, 62, 14), ((721, 498), (637, 550), 24, 64, 21)]
    mat = F.pic(UMBER, '#75472e', parts=('sleeve',), tol=.15, no=(OCHRE, SK),
                post=lambda x, d, y, n, col: np.where((d>0)[:, None], rgb(UMBER)*.86+col*.14, col))
    for pts in [[(625, 272), (618, 348), (625, 425), (629, 387)],
                [(651, 365), (633, 418), (644, 461), (642, 421)],
                [(645, 465), (656, 508), (663, 537), (640, 546)]]:
        mat.layers.append(g.R.area('F', g.q(pts), '#74452c', both=True, alpha=.75, soft=1))
    # 侧面参考的两道折痕，避开肩头投影到腋窝的暗块。
    mat.layers.append(g.R.area('S', [(491, 311), (501, 329), (534, 393), (509, 364)],
                               '#734630', alpha=.72, soft=1))
    mat.layers.append(g.R.area('S', [(492, 372), (509, 389), (538, 424), (510, 405)],
                               '#70432e', alpha=.76, soft=1))
    F.tube('sleeve', g.S(st), mat, 'sleeve', rows=39, n=34, cap0=True)
    F.tube('cuff', g.S([st[-1], ((718, 498), (640, 548), 24, 61, 21),
                         ((704, 465), (626, 503), 13, 52, 14)]), c.flat('#68402d'), 'arm', n=34, cap1=True)
    F.tube('wrist', g.S([((687, 439), (645, 453), 19, 24), ((698, 493), (664, 505), 35, 21),
                         ((699, 515), (675, 522), 40, 16), ((698, 523), (678, 526), 42, 14)]), c.flat(SK), 'arm', rows=10)
    g.T.hand((X(688), 41, 522), (X(701), 55, 610), s=1.04, curl=.48, thin=.98, sk=SK, dark=TAN)
    for p in c.P.parts:
        # 放松手指，手掌稍微朝前，避免正面只看得到一根手指。
        if p.name.startswith(('hand', 'thumb', 'finger')):
            x, d, y = g.R.art(np.asarray(p.v))
            s = np.sign(x-g.cx)
            u = np.abs(x-g.cx)-(X(688)-g.cx)-.15*(y-522)
            v = d-41-.16*(y-522)
            a = .5*smoothstep(522, 571, y)
            cs, sn = np.cos(a), np.sin(a)
            x += s*((cs-1)*u-sn*v)
            d += sn*u+(cs-1)*v
            p.v = g.R.P(np.stack([x, d, y], 1))
            nx, nd, nz = np.asarray(p.n).T
            p.n = np.stack([cs*nx+s*sn*nd, cs*nd-s*sn*nx, nz], 1).astype(np.float32)
        if p.name.startswith(('hand', 'wrist')):
            y = g.R.art(np.asarray(p.v))[2]
            p.line *= smoothstep(524, 539, y) if p.name.startswith('hand') else smoothstep(518, 506, y)


def legs(g):
    c, F, X, R = g.c, g.F, g.X, g.R
    mat = F.pic(PANTS, '#603e33', parts=('pelvis', 'leg'), tol=.13, no=(UMBER, OCHRE, SK))
    hip = [(530, 95, 60, 63, 2.2), (585, 106, 68, 68, 2.3), (619, 112, 70, 66, 2.3)]
    leg = [(638, 570, 56, 1, 63), (685, 574, 56, 2, 62), (734, 576, 54, 1, 60),
           (779, 578, 50, -5, 57), (813, 579, 54, -11, 60), (840, 580, 55, -14, 62),
           (855, 580, 49, -15, 57), (871, 580, 39, -15, 49), (882, 580, 31, -15, 38)]
    F.pants(mat, hip, [(y, X(x), w, d, r, r) for y, x, w, d, r in leg], 628)
    for name, rows, col in [('binding', [(871, 27, 35), (881, 28, 36), (898, 26, 33), (902, 24, 31)], '#815741'),
                            ('ankle', [(890, 20, 23), (907, 19, 21), (921, 18.5, 20), (939, 17, 19), (949, 15, 18)], SK)]:
        F.tube(name, g.S([((580+w, y), (580-w, y), -15, r) for y, w, r in rows]),
               c.flat(col), 'pants', rows=9, cap1=True)
    # 斜口布鞋。沿鞋长布置截面，鞋口一圈由后跟斜落到脚背。
    a = np.linspace(0, 2*np.pi, 48, endpoint=False)
    sn, co = np.sin(a), np.cos(a)
    def shoe(w, back, toe, y, drop=0, turn=27):
        u = (back+toe)/2+(toe-back)*co/2
        v = w*sn*(1+.04*co)
        t = np.radians(turn)
        return np.stack([X(580)+u*np.sin(t)+v*np.cos(t), -15+u*np.cos(t)-v*np.sin(t),
                         y+drop*co-3*np.maximum(co, 0)**6], 1)
    sole = [shoe(w, b, f, y) for w, b, f, y in [(28,-35,95,981),(30,-37,97,979),
            (31,-38,98,974),(30,-37,97,971),(28,-35,95,970)]]
    F.add(R.loft('sole', sole, c.flat('#b9a18c', R.band('y', 969, 973, '#574036')),
                 cap0=True, cap1=True, line=.38), 'foot', both=True)
    rows = [(29,-36,96,973), (30,-36,96,962), (30,-35,94,955,4), (29,-35,87,948,7),
            (28,-35,71,941,11), (27,-34,56,936,12), (26,-33,39,930,12),
            (23,-31,35,930,12), (21,-30,31,936,10)]
    F.add(R.loft('boot', [shoe(*r) for r in rows], c.flat('#403b39', R.band('u', .8, 1, '#292526')),
                 line=.46), 'foot', both=True)
    instep = [shoe(*r) for r in [(21,-31,35,938,9), (22,-30,33,930,11),
                                (20,-27,31,925,10), (19,-22,26,922,8), (16,-18,20,920,6)]]
    F.add(R.loft('instep', instep, c.flat(SK), cap1=True, line=0), 'foot', both=True)


def build():
    c = Cast('monk', tex=int(os.environ.get('ECHO_TEX', 2048)), side=508)
    c.skin(SK, TAN)
    c.body(chin=211.5, eye=130, hw=53, hd=8, sh=(611, -10, 271), el=(646, -5, 393),
           wr=(688, 41, 522), tip=(701, 55, 610), hip=(569, 591), knee=(577, 748),
           ankle=(580, -15, 915), waist=449, crotch=628, nb=228, rarm=32, rleg=52, gait=.76)
    g = G(c)
    head(g)
    robe(g)
    sleeves(g)
    legs(g)
    limp(c.P.body)
    clean(c, 'face', 'neck', 'robe', 'inner', 'sleeve', 'leg', 'pelvis', 'boot', 'wrist', 'hand', 'instep', 'linen_rim')
    return g.done()
