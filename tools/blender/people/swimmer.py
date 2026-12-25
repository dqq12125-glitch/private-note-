# 游泳的男孩。正面量身材和掌心，侧面量躯干厚度。两件防晒泳衣共用裁片做法。
import os
import numpy as np
from kit.cast import Cast
from kit import facehd
from kit.base import F32, rgb, smoothstep
from kit.locks import Hair
from kit.fine import pch
from people.scientist import G, clean

SK = '#ffd3ae'
TAN = '#db9677'


def head(g):
    c = g.c
    c.mono = True
    # 正头的下巴尖在裁框下约两像素，按两颊延长弧线。
    load = facehd._load

    def chin(path):
        pic = load(path)
        if os.path.basename(path) != 'swimmer.png':
            return pic
        a = np.ones((2100, 2048, 4), pic.dtype)
        a[:2020] = pic[:2020]
        y, x = np.ogrid[2020:2100, :2048]
        w = np.interp(y, [2020, 2040, 2056, 2068, 2074], [127, 83, 51, 26, 0])
        a[2020:][abs(x-1051) < w, :3] = np.median(pic[2000:2020, 1020:1080, :3], (0, 1))
        return a

    facehd._load = chin
    try:
        c.face_hd(eyes=((771, 1380), (1327, 1380)), chin=2074, dx=27.1,
                  s_eye=1280, s_chin=1936)
    finally:
        facehd._load = load
    c.ear_pts = [(x*.9, y*.9) for x, y in [(433, 582), (410, 563), (386, 569),
                 (362, 594), (353, 642), (361, 680), (387, 719), (432, 755),
                 (465, 748), (469, 710), (452, 649)]]
    c.egg(crown=59, hw=61, f=64, b=61, mid=120)
    W = [(54, 9, 11, 15), (56, 21, 23, 27), (61, 34, 42, 44), (72, 49, 59, 58),
         (86, 63, 74, 68), (102, 70, 82, 73), (116, 72, 85, 75), (129, 71, 83, 74),
         (144, 68, 79, 72), (156, 63, 73, 67), (170, 56, 68, 59),
         (183, 48, 60, 47), (195, 35, 54, 37), (204, 26, 44, 30)]
    h = Hair(c, W, light='#404148', dark='#272a36', ink='#19171c')
    c.hair_hd((491, 97), fit=False, nape=207)
    # 刘海分缝向画面右边偏，额前两根长尖压在左眉上。
    fringe = [(-74, 142), (-62, 167, -4), (-47, 118), (-38, 139, -7),
              (-27, 111), (-28, 135, -7), (-13, 105), (-12, 144, -7),
              (9, 113), (10, 134, -7), (20, 101), (39, 137, -7),
              (44, 121), (62, 167, -4), (74, 141)]
    back = [(83, 151, 0), (92, 148), (103, 159, 0), (111, 174),
            (125, 189), (138, 198), (144, 204, 0), (151, 196), (157, 204, 0),
            (163, 196), (170, 203, 0), (176, 195)]
    edge = fringe + back + [(180, 202, 0)] + [(360-a, y, *o) for a, y, *o in reversed(back)]
    hairline(c, h, edge, 172, .87, '#c98769')
    h.flick('tuft', [(24, 0, 78), (26, 1, 61), (20, 0, 51), (8, -3, 43)], 16, 14, root=.86)
    h.flick('tuft_side', [(20, 1, 75), (37, 0, 66), (48, -1, 66), (57, -3, 71)], 13, 14)
    h.flick('cowlick', [(-26, -8, 88), (-46, -11, 81), (-62, -13, 83), (-76, -10, 81)], 19, 21)
    for s in (-1, 1):
        h.flick('temple', [(s*49, 4, 103), (s*62, 6, 116), (s*72, 8, 127),
                           (s*81, 9, 134)], 18, 21, root=.82)


def hairline(c, h, edge, cy, size, shade):
    E = [('t' if o else 'v', 'A', a, y, *o) for a, y, *o in edge]
    # 从最左鬓角到最右鬓角按原有次序闭合，投影不能跨过眼睛。
    points = [(c.cx+x+1.5, y+3.2) for a, y, *o in edge if abs(a)<64
              for x in [h.ring(np.array([float(y)]), np.array([float(a)]))[0, 0]-c.cx]]
    shadow = points + [(c.cx+60, c.eye-67), (c.cx-60, c.eye-67)]
    c.head(extra=[c.R.area('F', shadow, shade, alpha=.24, soft=1.4, smooth=False)])
    c.ears(cy=cy, k=size, fwd=6)
    h.tuck(cy-10, cy+20, amt=12)
    # 下颌后沿在耳垂以下向前收，避免从后面看见两片脸颊。
    for part in c.P.parts:
        if part.name == 'face':
            x, d, y = c.R.art(np.asarray(part.v))
            t = smoothstep(cy-5, cy+28, y)*smoothstep(14, -12, d)
            x += (c.cx-x)*t*.28
            d += 10*t
            part.v = c.R.P(np.stack([x, d, y], 1))
    h.mass(E, rows=16, low=6, bulge=1.6, t=5)


def suit(g, girl=False):
    c, F, R = g.c, g.F, g.R
    col, sh, trim, ink = (('#f18f8a', '#cf6568', '#ffdfb5', '#914045') if girl else
                          ('#71b7df', '#4176a2', '#486e94', '#203653'))
    # 前后分别量。从颈窝到袖窿，拼缝先向外走，再沿腰侧收进去。
    if girl:
        T = [(255, 27, 27, 31), (266, 44, 35, 40), (277, 78, 42, 49),
             (290, 85, 50, 53), (318, 81, 68, 54), (344, 75, 77, 51),
             (362, 73, 74, 47), (390, 65, 66, 40), (425, 61, 66, 37),
             (436, 64, 66, 39), (442, 63, 66, 41), (469, 75, 70, 51), (500, 84, 72, 61)]
        seam = [(268, 23), (295, 42), (333, 69), (391, 50), (437, 46), (505, 63)]
    else:
        T = [(231, 28, 27, 35), (243, 42, 35, 40), (253, 75, 41, 46),
             (262, 93, 45, 51), (277, 96, 50, 55), (310, 89, 55, 59),
             (339, 83, 59, 56), (370, 78, 60, 49), (395, 75, 61, 44),
             (432, 73, 61, 40), (442, 76, 63, 43), (451, 75, 61, 43),
             (470, 80, 63, 50), (495, 84, 65, 57)]
        seam = [(245, 23), (275, 49), (326, 81), (362, 62), (435, 57), (505, 66)]
    y0, y1 = T[0][0], T[-1][0]
    T = [(*r, 2.14) for r in T]
    def tilt(d, y):
        return smoothstep(y0+40, y0, y)*d*.20 + smoothstep(445, y1, y)*(d/68)**2*12
    m = F.pic(col, sh, parts=('suit',), tol=.125, no=(SK, '#364665', trim), edge=2.5)
    def stitch(ctx, cur):
        x, d, y = R.art(ctx.pos)
        u = np.abs(x-g.cx)
        v = np.abs(u-pch(seam, np.clip(y, seam[0][0], seam[-1][0]), 1))
        k = np.maximum(v, np.where(d > 0, 0, np.where(girl, 9, 0)))
        # 清掉原图的领口和较浅的第二道插肩线。
        clear = np.maximum(smoothstep(y0+42, y0+22, y), smoothstep(15, 5, k))
        cur = cur+(rgb(col)-cur)*clear[:, None]*.89
        border = smoothstep(2.9, 1.6, k)*.85
        face = smoothstep(1.85, .72, k)
        hem = smoothstep(1.1, .25, abs(y-y1+6-12*(d/68)**2))*.57
        out = cur + (rgb(ink)-cur)*np.maximum(border, hem)[:, None]
        return (out + (rgb(trim)-out)*face[:, None]).astype(F32)
    m.layers.append(stitch)
    F.coat('suit', T, m, y0, y1, tilt=tilt, rows=39, n=64)
    c.neck(r=20 if girl else 23, chest=27, up=43, to=y0+28)
    a = np.arange(56)*np.pi/28
    # 领座下边直接从衣片截取，滚边沿领座收口。
    w = 27 if girl else 31
    def band(t, off):
        y = np.full(len(a), y0+10+12*np.maximum(np.cos(a), 0)**2)
        base = g.T.wrap(y, a, off)
        base[:, 2] += tilt(base[:, 1], y)
        top = np.stack([g.cx+(w+off)*np.sin(a), (w+off+5)*np.cos(a)-3, y0-7+9*np.cos(a)], 1)
        base[:, 2] = top[:, 2]+(base[:, 2]-top[:, 2])*t
        base[:, :2] = top[:, :2]+(base[:, :2]-top[:, :2])*t**2.3
        return base
    F.add(R.loft('stand_collar', [band(t, s) for t, s in
          [(.1,-10), (0,-2), (.01,0), (.12,.4), (.56,1), (.84,1.7), (1,1.6), (1,-3)]],
          c.flat(col, shade=.25), line=.36), 'chest')
    F.add(R.loft('binding', [band(t, s) for t, s in
          [(.84,0), (.84,2.7), (.94,3.3), (1.01,3), (1.04,0)]],
          c.flat(trim), line=.24, dense=1.5), 'chest')
    sleeves(g, girl, col, sh, trim)


def sleeves(g, girl, col, sh, trim):
    c, F, R = g.c, g.F, g.R
    # 外肩、腋下和腕口分别落点，袖口用斜截面包边。
    stations = ([(579, 281, 574, 324, -7, 19), (600, 282, 573, 339, -8, 32),
                 (616, 305, 580, 365, -9, 33), (627, 339, 596, 379, -10, 30),
                 (648, 385, 614, 411, -8, 25), (663, 402, 624, 433, -3, 27),
                 (674, 426, 642, 459, 5, 26), (688, 461, 665, 487, 16, 22),
                 (705, 494, 681, 509, 27, 18)] if girl else
                [(584, 258, 579, 315, -11, 19), (606, 262, 581, 336, -12, 32),
                 (624, 281, 592, 340, -13, 36), (637, 327, 605, 366, -13, 34),
                 (658, 377, 626, 403, -11, 27), (674, 401, 638, 431, -4, 29),
                 (688, 434, 658, 457, 7, 27), (701, 465, 677, 483, 19, 22),
                 (714, 484, 686, 499, 26, 19)])
    st = [((u, y), (v, z), d, r) for u, y, v, z, d, r in stations]
    mat = F.pic(col, sh, parts=('sleeve',), tol=.13, no=(SK, trim), edge=2)
    F.tube('sleeve', g.S(st), mat, 'sleeve', n=29, rows=34, cap0=True, cap1=True)
    u, y, v, z, d, r = stations[-1]
    band = [((u+t*.5+o, y+t-o*.5), (v+t*.5-o, z+t+o*.5), d+t*.35, r+o)
            for t, o in [(-5, -1), (-4, 1), (-3, 1.4), (4, 1.4), (5, 1), (5, -4)]]
    F.tube('wrist', g.S(band), c.flat(col, R.band('u', .21, .39, trim, soft=.02)),
           'arm', n=26, cap1=True, line=.4)
    wrist, tip = c.J['wrist'], c.J['tip']
    g.T.hand(wrist, tip, s=.8 if girl else .9, curl=.18, thin=.93, splay=2.6,
             sk='#ffdfc6' if girl else SK, dark=TAN)
    # 拇指向内，掌心略朝前。
    for p in c.P.parts:
        if not p.name.startswith(('hand', 'thumb', 'finger')):
            continue
        x, d, y = R.art(np.asarray(p.v))
        s = np.sign(x-g.cx)
        t = (y-wrist[2])/(tip[2]-wrist[2])
        u = abs(x-g.cx) - (wrist[0]-g.cx) - (tip[0]-wrist[0])*t
        v = d-wrist[1]-(tip[1]-wrist[1])*t
        a = .75*smoothstep(-.05, .52, t)
        cs, sn = np.cos(a), np.sin(a)
        x += s*((cs-1)*u-sn*v)
        d += sn*u+(cs-1)*v
        p.v = R.P(np.stack([x, d, y], 1))
        nx, nd, nz = np.asarray(p.n).T
        p.n = np.stack([cs*nx+s*sn*nd, cs*nd-s*sn*nx, nz], 1).astype(F32)


def calves(g, rows, mat, name='calf'):
    a = np.arange(32)*np.pi/16
    rings = [np.stack([g.cx+x+w*np.sin(a), d+r*np.cos(a), np.full_like(a, y)], 1)
             for y, x, w, d, r in rows]
    g.F.add(g.R.loft(name, rings, mat, cap0=True, cap1=True, line=.47), 'pants', both=True)


def shorts(g):
    c, F, R = g.c, g.F, g.R
    navy = '#334e72'
    mat = F.pic(navy, '#223957', parts=('leg', 'pelvis'), edge=1.8, tol=.13, no=(SK, '#66b5dc'))
    mat.layers += [R.line('F', g.q([(523, 504), (523, 544), (513, 552)]), '#64819a', .9),
                   R.line('F', g.q([(512, 505), (512, 575)]), '#192f4c', 1.5),
                   R.line('B', g.q([(512, 499), (512, 576)]), '#192f4c', 1.4),
                   R.line('F', g.q([(581, 494), (589, 524), (603, 542)]), '#608199', 1.5, both=True)]
    pelvis = [(475, 74, 52, 44, 2.2), (495, 82, 57, 52, 2.2), (528, 89, 59, 58, 2.2),
              (553, 93, 57, 56, 2.2), (570, 95, 53, 54, 2.2)]
    legs = [(591, 51, 48, 0, 53), (613, 54, 48, -1, 52), (652, 59, 48, -2, 53),
            (673, 61, 47, -3, 53), (681, 61, 47, -3, 53), (682, 61, 45, -3, 50)]
    F.pants(mat, pelvis, [(y, g.cx+x, w, d, r, r) for y, x, w, d, r in legs], 575, end=6)
    # 斜插袋口压一道同色贴边，顺着裤腰曲面走。上端藏到衣摆里面。
    yy = np.linspace(490, 542, 15)
    w, f, _, q = pch(pelvis, yy).T
    a = np.radians(np.linspace(49, 74, len(yy)))
    path = np.stack([g.cx+(w+1)*np.sin(a)**(2/q), (f+1)*np.cos(a)**(2/q), yy], 1)
    F.strip('pocket_lip', path.tolist(), 5, 2.2,
            c.flat('#365277', R.band('v', .28, .4, '#678098', soft=.035)),
            'pants', out=[(np.sin(t), np.cos(t), 0) for t in a], n=16, sec=8, line=.22)
    # 裤口和裤管用同一方圆度，留出翻边厚度。
    a = np.arange(36)*np.pi/18
    def edge(v):
        return np.sign(v)*np.abs(v)**(2/2.2)
    rings = [np.stack([g.cx+61+w*edge(np.sin(a)), -3+r*edge(np.cos(a)), y+3*np.cos(a)**2], 1)
             for y, w, r in [(674, 45, 51), (675, 48.3, 54.5), (682, 48, 54),
                             (684, 46, 52), (683, 32, 38), (678, 28, 31)]]
    F.add(R.loft('hem', rings, c.flat(navy, R.band('u', .05, .12, '#213553', soft=.025)),
                 line=.36), 'pants', both=True)
    calf = F.pic(SK, TAN, parts=('calf',), tol=.14, no=(navy,), edge=2.6)
    calves(g, [(639, 57, 32, -3, 36), (682, 60, 30, -3, 34), (708, 63, 27, -5, 32),
               (725, 66, 25, -7, 31), (743, 68, 25, -13, 32), (765, 70, 28, -20, 34),
               (788, 72, 28, -23, 33), (813, 74, 24, -24, 29), (843, 78, 19, -24, 24),
               (871, 80, 16, -23, 21), (889, 80, 16.6, -23, 22), (904, 81, 18, -23, 24),
               (926, 81, 14, -23, 18)], calf)


def sandals(g):
    c, F, R = g.c, g.F, g.R
    turn = np.radians(26)
    sn, co = np.sin(turn), np.cos(turn)
    def pt(u, v, y):
        return np.stack(np.broadcast_arrays(g.cx+81+sn*u+co*v, -23+co*u-sn*v, y), -1)
    def part(name, rings, mat, line=.36):
        F.add(R.loft(name, rings, mat, cap0=True, cap1=True, line=line), 'foot', both=True)
    # 鞋底沿足弓收腰，脚趾各有长短。局部坐标沿脚尖向前。
    a = np.arange(48)*np.pi/24
    u = 35+71*np.cos(a)
    v = np.sin(a)*np.interp(u, [-36, -15, 20, 51, 82, 106], [44, 33, 23, 29, 39, 48])
    sole = c.flat('#303d54', R.band('u', .52, .64, '#1b253d', soft=.05))
    part('sole', [pt(35+(u-35)*k, v*k, y-4*np.cos(a)**2) for k, y in
                  [(.93, 965), (1, 966), (1.01, 969), (1.01, 977), (.98, 981)]], sole, .51)
    skin = c.flat(SK, shade=.28)
    b = np.arange(28)*np.pi/14
    rows = [(889, -15, 14, 12), (901, -21, 21, 16), (916, -25, 33, 19),
            (928, -27, 45, 20), (939, -29, 65, 22), (946, -30, 76, 24),
            (957, -29, 80, 25), (965, -26, 78, 22), (967, -21, 65, 19)]
    part('instep', [pt((l+h)/2+(h-l)*np.cos(b)/2, w*np.sin(b), y) for y, l, h, w in rows], skin)
    for j, (x, r, end) in enumerate([(-17, 7.4, 100), (-5, 5.7, 99), (5, 5.1, 96), (14, 4.6, 92), (22, 4, 87)]):
        part('toe%d'%j, [pt(56+t*(end-56), x*(.69+.31*t)+r*k*np.sin(b),
                            955+2*t+(r+1)*k*np.cos(b)) for t, k in
                         [(0, .81), (.47, 1), (.81, 1), (.95, .79), (1, .39)]], skin, .25)
    # 两条横带斜跨脚面，后带从脚跟两边接到脚背带上。
    strap = c.flat('#435372', R.band('v', .08, .15, '#27354c', soft=.025))
    for i, (d, w, y, h) in enumerate([(32, 24, 948, 40), (69, 29, 964, 26)]):
        a = np.linspace(-1.57, 1.57, 19)
        path = pt(d-(19 if i==0 else 13)*np.sin(a)**2, w*np.sin(a), y-h*np.cos(a))
        F.strip('strap%d'%i, path.tolist(), 21, 5.4, strap, 'foot',
                out=[(co*np.sin(t), -sn*np.sin(t), -np.cos(t)) for t in a], n=22, sec=8)
    a = np.linspace(-2.2, 2.2, 23)
    F.strip('heel_strap', pt(-29*np.cos(a), 22*np.sin(a), 918+7*np.sin(a)**2).tolist(),
            16, 5, c.flat('#33435f'), 'foot',
            out=[(np.sin(t-turn), -np.cos(t-turn), 0) for t in a], n=24, sec=8)
    for s in (-1, 1):
        F.strip('anchor', [tuple(pt(u, s*v, y)) for u, v, y in [(19, 22, 918), (12, 24, 934),
                (9, 23, 955), (4, 19, 968)]], 14, 5, strap, 'foot', out=(s*co, -s*sn, 0), n=10)


def build():
    c = Cast('swimmer', tex=int(os.environ.get('ECHO_TEX', 2048)), side=503, cx=511)
    c.skin(SK, TAN)
    c.body(chin=226, eye=159, hw=48, hd=1, sh=(603, -12, 287), el=(645, -9, 398),
           wr=(700, 26, 492), tip=(738, 45, 573), hip=(560, 568), knee=(577, -7, 725),
           ankle=(592, -23, 901), waist=433, crotch=575, nb=242, rarm=26, rleg=35)
    g = G(c)
    head(g)
    suit(g)
    shorts(g)
    sandals(g)
    clean(c, 'suit', 'sleeve', 'wrist', 'binding', 'stand_collar', 'leg', 'pelvis', 'calf', 'toe', 'instep')
    return g.done()

