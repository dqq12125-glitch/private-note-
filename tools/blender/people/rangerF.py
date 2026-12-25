# 女护林员。栗色长发从后颈向左肩收拢，单辫垂在左胸。
import os
import numpy as np
from kit.base import rgb, smoothstep, catmull, unit, F32
from kit.figure import arcpath
from kit.cast import Cast
from people.scientist import G
from people.ranger import haircap, felt, vest, sleeves, trousers, finish

COPPER, BROWN, INK = '#b35a38', '#723421', '#401d17'


def strand(g, name, points, widths, thickness, mode='head', count=18, shade=1):
    # 一束发丝有椭圆截面，发尾收成尖，根部埋在上一束下。
    path = arcpath(catmull(np.asarray(points, float), 30), count)
    tangents = np.gradient(path, axis=0)
    a = np.linspace(0, 2*np.pi, 12, endpoint=False)
    rings = []
    for j, (p, t) in enumerate(zip(path, tangents)):
        across = unit(np.cross(t, [0., 1., 0.]))
        normal = unit(np.cross(across, t))
        w = np.interp(j/(count-1), np.linspace(0, 1, len(widths)), widths)
        rings.append(p+np.outer(np.cos(a), across)*w+np.outer(np.sin(a), normal)*w*thickness)
    def paint(ctx, cur):
        u, v = ctx.uv.T
        light = .49+.32*np.sin(4*np.pi*v)+.21*np.cos(12*np.pi*v+u*3)
        light += .2*np.cos(22*np.pi*v+2*np.sin(np.pi*u))
        light += .36*np.exp(-((u-.46)/.18)**2)
        return ((rgb(BROWN)+(rgb(COPPER)-rgb(BROWN))*light[:, None])*shade).astype(F32)
    p = g.F.add(g.R.loft(name, rings, g.c.flat(COPPER, paint, shade=.21),
                        cap0=True, cap1=True, line=.23 if name in ('sweep', 'gather') else .41, dense=1.45), mode)
    p.ink = rgb(INK)
    if name in ('sweep', 'gather'):
        p.clean = True


def braid(g):
    # 后脑勺下的两束拢向肩头，过肩后按胸口曲面编成一条，发圈以下松开。
    x = g.cx
    strand(g, 'sweep', [(x-33, -31, 140), (x-30, -44, 165), (x, -48, 185),
                        (x+33, -36, 195), (x+49, -16, 197)], [8, 20, 21, 17, 11], .78)
    strand(g, 'gather', [(x+27, -32, 143), (x+42, -24, 174), (x+47, 0, 196),
                         (x+49, 27, 207), (x+51, 46, 224)], [16, 21, 19, 16, 10], 1)
    # 左右交替压在彼此上边，每股下端折回辫心。
    path = np.array([(x+51, 2, 188), (x+51, 33, 202), (x+50, 47, 224),
                     (x+50, 54, 250), (x+48, 61, 275), (x+48, 73, 296)], float)
    p = arcpath(catmull(path, 32), 101)
    for i in range(10):
        j = i*9
        s = 1 if i%2 else -1
        w = 11.5-.53*i
        pts = [p[min(100, j+k)]+[s*dx*w, z*w, 0] for k, dx, z in
               [(0, .24, -.65), (6, .75, .04), (13, .42, .48), (20, -.52, .49), (24, -.72, -.08)]]
        strand(g, 'braid'+str(i), pts, [w*.66, w, w, w*.82, w*.28], .86,
               'chest', count=11, shade=1.09 if s==1 else .94)
    a = np.linspace(0, 2*np.pi, 18, endpoint=False)
    for i in range(2):
        rr = [np.stack([x+48+r*np.sin(a), 74+r*np.cos(a), 293+4*i+off+0*a], 1)
              for off, r in [(-2.5, 5), (-2, 7.5), (0, 8), (2, 7.5), (2.5, 5)]]
        g.F.add(g.R.loft('tie'+str(i), rr, g.c.flat('#583820', g.R.band('u', .31, .45, '#95724e', soft=3)), cap0=True, cap1=True, line=.33), 'chest')
    strand(g, 'tuft', [(x+48, 74, 296), (x+48, 83, 311), (x+53, 87, 328),
                       (x+55, 86, 340), (x+49, 82, 353)], [4, 10, 12.5, 10, 6, .45], .75, 'chest')


def head(g):
    c = g.c
    c.red = True
    c.face_hd(eyes=((835, 1001), (1223, 1001)), chin=1544, dx=23, s_eye=935, s_chin=1376)
    # 正脸图最下方一圈墨线压窄了颏部，按下颌两边的弧度接回下巴尖。
    for i, width in enumerate((1.05, 3.25, 5.65, 8.85, 12.65)):
        y, _, *row = c._rows[i]
        c._rows[i] = (y, width, *row)
    c.egg(crown=71, hw=53, f=59, b=54, mid=130)
    c.ear_pts = [(1.8*x, 1.8*y) for x, y in [(228, 210), (217, 215), (213, 225), (216, 241),
                 (226, 256), (240, 265), (244, 264), (242, 238), (244, 224), (235, 213)]]
    H = haircap(c, [(92, 53, 57, 57), (114, 59, 62, 64), (134, 62, 62, 68),
                    (149, 64, 61, 70), (162, 64, 60, 69), (177, 60, 55, 64),
                    (191, 52, 48, 58), (203, 43, 45, 48), (209, 35, 40, 44)], True)
    c.head(extra=[g.R.band('y', 74, 131, '#ca7b59', alpha=.42, soft=3)])
    c.ears(cy=157, k=1.07, fwd=12)
    H.tuck(146, 186, amt=9)
    E = [('v', 'A', a, y) for a, y in [(0, 103), (18, 104), (33, 108), (43, 122), (56, 141),
         (70, 143), (82, 142), (94, 148), (112, 181), (132, 199), (156, 202), (180, 203),
         (-155, 202), (-132, 196), (-112, 181), (-93, 149), (-81, 141), (-70, 143),
         (-56, 138), (-43, 121), (-33, 108), (-18, 104)]]
    H.mass(E, crown=(0, 1), rows=14, low=4, wall=(126, H.mat(None, .79)))
    for s in [-1, 1]:
        strand(g, 'wave'+str(s), [(g.cx+s*b, d, y) for b, d, y in
               [(34, 38, 112), (46, 42, 131), (60, 31, 151), (66, 23, 166), (65, 19, 181), (57, 16, 191)]],
               [5, 10, 10, 7, 4, .5], .85)
    strand(g, 'curl', [(g.cx-39, 36, 119), (g.cx-46, 43, 141), (g.cx-51, 35, 166),
                      (g.cx-55, 33, 194), (g.cx-51, 32, 208), (g.cx-42, 31, 216)],
           [5, 7, 5, 4, 3, .45], .87)
    braid(g)
    felt(g, True)


def build():
    c = Cast('rangerF', tex=int(os.environ.get('ECHO_TEX', 2048)), side=511, cx=511.5)
    c.skin('#ffd5b7', '#d79678')
    c.body(chin=212, eye=147, hw=43, hd=-1, sh=(593, -13, 265), el=(635, -8, 396),
           wr=(679, 27, 507), tip=(699, 36, 593), hip=(564, 549), knee=(565, 0, 698),
           ankle=(573, -20, 907), waist=462, crotch=559, nb=228, rarm=27, rleg=46)
    g = G(c)
    head(g)
    vest(g, [(217, 34, 29, 43, 2), (227, 50, 37, 53, 2), (236, 76, 43, 62, 2.1),
             (245, 80, 50, 68, 2.2), (265, 80, 56, 74, 2.25), (295, 79, 72, 76, 2.3),
             (326, 84, 84, 71, 2.3), (342, 83, 83, 69, 2.3), (376, 77, 68, 63, 2.35),
             (395, 76, 65, 60, 2.35), (423, 81, 68, 64, 2.35), (451, 91, 74, 72, 2.4),
             (470, 95, 77, 78, 2.4)], [(217, 27), (239, 42), (263, 40), (297, 32),
             (335, 37), (392, 36), (425, 38), (470, 46)], True)
    sleeves(g, [((581, 241), (578, 284), -13, 20), ((603, 246), (581, 303), -14, 34),
                ((615, 260), (589, 325), -15, 39), ((624, 286), (591, 342), -16, 40),
                ((632, 319), (593, 363), -15, 40), ((640, 345), (598, 382), -12, 38),
                ((650, 366), (603, 397), -10, 36), ((650, 379), (608, 406), -7, 34),
                ((659, 397), (618, 421), -4, 31)],
            [((654, 385), (610, 407), -7, 33), ((663, 391), (607, 418), -6, 39),
             ((664, 403), (613, 431), -3, 39), ((670, 417), (620, 443), 1, 36),
             ((666, 422), (625, 444), 3, 32), ((662, 420), (626, 438), 3, 24)],
            [((657, 410), (618, 428), 1, 21), ((669, 433), (630, 450), 9, 23),
             ((679, 464), (646, 478), 18, 20), ((688, 488), (660, 498), 23, 16),
             ((693, 505), (666, 512), 27, 15), ((691, 518), (670, 523), 28, 12)],
            (679, 27, 507), (699, 36, 593), True)
    trousers(g, [(446, 79, 60, 62, 2.35), (469, 84, 60, 65, 2.35), (492, 91, 64, 76, 2.4),
                 (521, 98, 65, 82, 2.35), (541, 100, 61, 79, 2.3), (557, 100, 55, 70, 2.3)],
             [(574, 563, 48, -2, 60), (600, 564, 46, -2, 55), (637, 564, 42, 0, 51),
              (675, 565, 36, 1, 46), (700, 565, 35, 0, 45), (711, 566, 36, -3, 46),
              (725, 567, 32, -8, 42), (744, 569, 33, -12, 43), (780, 570, 36, -17, 46),
              (809, 572, 31, -19, 40), (829, 573, 35, -20, 43), (842, 573, 30, -20, 38),
              (854, 573, 22, -20, 29)], True)
    # 靠肩的翻领沿边收窄，衬衫口袋的盖子与袋面分色。
    for part in c.P.parts:
        if part.name == 'collar':
            x, d, y = c.R.art(np.asarray(part.v))
            u = np.abs(x-c.cx)
            x -= np.sign(x-c.cx)*smoothstep(33, 53, u)*smoothstep(266, 228, y)*4
            part.v = c.R.P(np.stack([x, d, y], 1))
        if part.name.startswith('flap'):
            part.skin = c.flat('#999960', c.R.line('F', g.q([(534, 316), (536, 319), (551, 315)]),
                                                   '#45422a', 1.8, both=True))
    return finish(g)
