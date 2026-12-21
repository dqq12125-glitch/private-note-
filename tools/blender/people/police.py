# 警察：藏青大檐帽（金帽徽、黑帽檐、黑帽带、两边金扣）、黑短发、敞开的藏青短夹克（翻领、肩章、胸前两个带盖口袋、臂章、斜插袋、下摆腰头、金扣）、浅蓝衬衫、
#   黑腰带和挂在上面的枪套 / 小包 / 警棍、藏青长裤、黑色系带皮鞋。照原画三面图 + 高清重画图搭，「最细」那一档
#   给别人抄的：peakcap()（大檐帽：帽圈、往外翻的帽顶、帽檐、帽带、帽徽）
import math
import os
import numpy as np
from kit.cast import *
from kit import school
from kit.fine import pch, sup
from kit.base import F32, Skin, rgb, smoothstep
from kit.locks import Bit, Hair
from people.fit_champ import limp
from people.scientist import G, revers, vshirt, derby, armseam, clean

NV, NVD, NVK, SB, SD, TR, TRD, BLK, GOLD, SKIN = '#40546f', '#29384f', '#1d2738', '#a6bfd6', '#7f9cbd', '#344153', '#232c3c', '#2f2e30', '#cdb377', '#fdd2ad'


def peakcap(c, F, T_, D0=3.5, BW=59.5, BL=63.5):
    """大檐帽：帽圈（前高后低）→ 帽顶往外翻（前面高、两边和后面低）→ 顶面像个软垫，前高后低；前面黑帽檐、帽圈上一道黑帽带、两边金扣、帽顶前面一块金帽徽。
    D0 帽圈中心往前多少；BW / BL 帽圈半宽 / 半长"""
    R, cx = c.R, c.cx; n = 80; th = np.linspace(0, 2 * np.pi, n, endpoint=False); s, co = np.sin(th), np.cos(th); a = np.degrees(np.abs((th + np.pi) % (2 * np.pi) - np.pi))
    ring = lambda w, l, y: np.stack([cx + w * s, D0 + l * co, np.broadcast_to(y, s.shape)], 1)
    yb, yt = 130.5 - 4.5 * co, 101 - 11 * co                                               # 帽圈下沿（前 126 后 135）、上沿（前 90 后 112）
    CO, DK, LT, INK = rgb('#3c5276'), rgb('#223049'), rgb('#4d6890'), rgb(NVK)

    def cloth(ctx, cur):
        up = ctx.nrm[:, 2]; o = cur + (DK - cur) * (smoothstep(-.05, -.7, up) * .6)[:, None]; return (o + (LT - o) * (smoothstep(.35, .95, up) * .4)[:, None]).astype(F32)
    band = [ring(BW - 2.5, BL - 2.5, yb - 1.2), ring(BW, BL, yb), ring(BW + .7, BL + .7, yb - 1.6), ring(BW + .9, BL + .9, yb - 9), ring(BW + .9, BL + .9, yt + 3), ring(BW + .7, BL + .7, yt)]
    F.add(R.loft('cap_band', band, Skin(rgb('#34496a'), cloth, shade=.25), line=.5), 'head')
    # 帽顶外沿：前 44、两边 95、后 103；顶面 = 前高后低的斜面 + 两边往下塌
    yr = np.interp(a, [0, 30, 60, 90, 120, 150, 180], [45, 51, 73, 96, 101.5, 103.5, 103.5]); RW = 79.5; RL = np.where(co >= 0, 81.5, 88.5)
    Rm = np.stack([cx + RW * s, D0 + RL * co, yr], 1); o = np.stack([s / RW, co / RL, 0 * s], 1); o /= np.linalg.norm(o, axis=1, keepdims=True); dn = np.array([0, 0, 1.0])
    yin = lambda x, d: 55 - .2 * (d - D0) + 6 * ((x - cx) / RW) ** 2
    U1 = ring(BW + .9, BL + .9, yt); rr = [ring(BW - .8, BL - .8, yt + 4), U1]
    for t in (.33, .66): rr.append(U1 + (Rm - U1) * t + o * 1.6 * math.sin(math.pi * t))
    rr += [Rm - o * 1.4 + dn * 1.9, Rm + o * .5 + dn * .4, Rm + o * .2 - dn * 1.0, Rm - o * 1.6 - dn * 1.9]; ur = len(rr) - 3
    C2 = np.array([cx, D0 + 2.0]); ye = yr - yin(Rm[:, 0], Rm[:, 1])
    for t in (.14, .3, .48, .66, .82, .94):
        xy = C2 + (Rm[:, :2] - C2) * (1 - t); rr.append(np.stack([xy[:, 0], xy[:, 1], yin(xy[:, 0], xy[:, 1]) + ye * (1 - t) ** 3 - 2.4 * t], 1))
    L = np.concatenate([[0], np.cumsum([np.linalg.norm(q - p, axis=1).mean() for p, q in zip(rr[:-1], rr[1:])])]); L /= L[-1]; u0 = L[ur]

    def crown(ctx, cur):
        o_ = cloth(ctx, cur); u = ctx.uv[:, 0]; k = (smoothstep(.016, .004, np.abs(u - u0)) * .8)[:, None]; return (o_ * (1 - k) + INK * k).astype(F32)
    F.add(R.loft('cap_crown', rr, Skin(CO, crown, shade=.25), cap1=(cx, D0 + 2.0, yin(cx, D0 + 2) - 2.5), line=.55, dense=1.3), 'head')
    # 帽檐：黑的、亮的，往前伸、往下斜得很陡
    m = 33; bt = np.radians(np.linspace(-82, 82, m)); bs, bc = np.sin(bt), np.cos(bt); e = np.clip(np.cos(bt * 90 / 82), 0, 1); Lv = 29 * e ** .55
    oo = np.stack([bs / (BW + 1), bc / (BL + 1), 0 * bs], 1); oo /= np.linalg.norm(oo, axis=1, keepdims=True)
    root = np.stack([cx + (BW + .8) * bs, D0 + (BL + .8) * bc, 104.5 + 14 * (1 - bc)], 1)

    def vis(t, dz):
        p = root + oo * (Lv * t)[:, None]; p[:, 2] += .66 * Lv * t - 1.2 * math.sin(math.pi * t) * e + dz; return p
    ts = (0, .25, .5, .75, .92, 1); tp, bo = [vis(t, 0) for t in ts], [vis(t, 2.2 if t < .97 else 1.4) for t in ts[::-1]]; k_ = len(ts); tot = 2 * k_
    V0, V1, V2 = rgb('#26282b'), rgb('#70747b'), rgb('#141516')

    def vp(ctx, cur):
        z = ctx.uv[:, 0] * tot; t = np.interp(z, np.arange(k_), ts); dn_ = smoothstep(k_ - .7, k_ - .4, z); v = ctx.uv[:, 1]; hl = (np.exp(-((t - .55) / .2) ** 2) * np.exp(-((v - .40) / .13) ** 2) * .75 + np.exp(-((t - .8) / .08) ** 2) * .25) * (1 - dn_); o_ = V0 + (V1 - V0) * hl[:, None]; return (o_ * (1 - dn_[:, None]) + V2 * dn_[:, None]).astype(F32)
    p = R.loft('cap_visor', tp + bo + [tp[0]], Skin(V0, vp, shade=.15), closed=False, dense=1.4, line=.55); uv = np.asarray(p.uv).copy(); uv[:, 0] = np.repeat(np.arange(tot + 1) / tot, m)[:len(uv)]; p.uv = uv; F.add(p, 'head')
    # 帽带：帽圈前面一道黑的（前 104–112，两边落到 114），两头一颗金扣
    bb = np.radians(np.linspace(-86, 86, 45)); P = np.stack([cx + (BW + 1.3) * np.sin(bb), D0 + (BL + 1.3) * np.cos(bb), 105 + 10 * (1 - np.cos(bb))], 1); N = np.stack([np.sin(bb) / BW, np.cos(bb) / BL, 0 * bb], 1); N /= np.linalg.norm(N, axis=1, keepdims=True)
    F.add(R.ribbon('cap_strap', [tuple(v) for v in P], list(8.0 - 2.0 * np.abs(np.sin(bb))), 1.5, Skin(rgb('#1f2022'), lambda ctx, cur: (cur + (rgb('#5a5e64') - cur) * (smoothstep(.3, .9, ctx.nrm[:, 2] * -.6 - ctx.nrm[:, 1] * .4) * .45)[:, None]).astype(F32), shade=.15), out=[tuple(v) for v in N], n=45, sec=6, line=.4), 'head')
    for sg in (1, -1):
        b_ = math.radians(88); T_.blob('cap_btn' + 'rl'[sg < 0], (cx + sg * (BW + 2.6) * math.sin(b_), D0 + (BL + 2.6) * math.cos(b_), 116.5), (1.5, 3.3, 3.3), c.flat(GOLD, shade=.3), 'head', n=12, line=.35)
    # 帽徽：盾牌形，颜色照高清正面头图
    F._bvh = {}; BD = Bit(c, {'F': [(500, 186), (532, 200), (568, 214), (566, 268), (556, 318), (530, 345), (500, 362), (470, 345), (444, 318), (434, 268), (432, 214), (468, 200)]}, inset=4)
    F.patch('cap_badge', [(412 + .2 * u + cx - 511.5, 24 + .2 * v) for u, v in ((500, 184), (534, 199), (570, 213), (568, 268), (558, 320), (531, 348), (500, 365), (469, 348), (442, 320), (432, 268), (430, 213), (466, 199))], 1.8, ('cap_crown', 'cap_band'), BD.skin(GOLD, views='F'), 'head', both=False, rnd=.8, bev=.6, grid=3.0, line=.45)


def head(c, F, T_, X, q):
    """脸、头发照高清重画图；黑短发：帽子底下两鬓、耳朵后面、后脑勺推得短短的，后颈一排小尖"""
    R, cx = c.R, c.cx; E_ = ((430, 546), (405, 550), (383, 566), (369, 590), (364, 620), (367, 650), (378, 676), (393, 697), (412, 708), (440, 706), (462, 690), (470, 660), (474, 625), (470, 590), (455, 560))
    c.ear_pts = [((420 + (a - 420) * .88) * .9, (625 + (b - 625) * .88) * .9) for a, b in E_]
    c.face_hd(eyes=((780, 1320), (1270, 1320)), chin=2040, dx=23.7, s_eye=1243, s_chin=1923); c.egg(crown=66, hw=54, f=62, b=50, mid=128)
    LT, DK = '#56473e', '#3a2f29'
    W = [(100, 53, 61, 50), (112, 55.5, 63, 52.5), (124, 56.5, 64, 53.5), (136, 56, 63.5, 52.5), (148, 53.5, 62, 49.5), (160, 50.5, 58.5, 43.5), (172, 47, 55, 37), (184, 41, 50, 30), (192, 35.5, 46, 26)]
    H = Hair(c, W, light=LT, dark=DK, ink='#1c1512'); at = lambda v, P: [(cx + a, b) for a, b in (H.xy(v, *p) for p in P)]; L = lambda s, P: [(k, v + s, *r) for k, v, *r in P]
    cut = {'F': [(0, 515), (150, 515), (210, 500), (320, 525), (420, 545), (500, 548), (580, 545), (680, 525), (790, 500), (850, 515), (1000, 515), (1000, -200), (0, -200)], 'S': [(-100, 562), (150, 562), (300, 532), (450, 506), (575, 484), (650, 472), (800, 500), (950, 530), (1100, 530), (1100, -200), (-100, -200)], 'B': [(0, 560), (200, 548), (350, 566), (500, 572), (650, 566), (800, 548), (1000, 560), (1000, -200), (0, -200)]}
    c.hair_hd((458, 135), fit=False, nape=192, sub={v: [at(v, P)] for v, P in cut.items()}, seeds={v: at(v, [p])[0] for v, p in (('F', (240, 570)), ('S', (300, 650)), ('B', (500, 680)))}); H.light = np.asarray(rgb(LT), F32)
    S1 = [('v', 'S', 575, 470), ('t', 'S', 497, 652, -1), ('v', 'S', 462, 548), ('v', 'S', 418, 538), ('v', 'S', 380, 556), ('v', 'S', 368, 640), ('v', 'S', 374, 700), ('v', 'S', 345, 752)]
    BK = [('v', 'B', 368, 790), ('t', 'B', 400, 808, 1), ('v', 'B', 432, 795), ('t', 'B', 466, 815, 1), ('v', 'B', 500, 800), ('t', 'B', 534, 815, 1), ('v', 'B', 568, 795), ('t', 'B', 600, 808, 1), ('v', 'B', 632, 790)]
    E = [('v', 'A', 0, 106), ('v', 'A', 25, 106.5), ('v', 'A', 48, 109)] + L('+', S1) + BK + L('-', S1[::-1]) + [('v', 'A', -48, 109), ('v', 'A', -25, 106.5)]
    c.head(extra=[H.sideburn([(565, 480), (522, 575), (497, 650), (482, 600), (462, 548), (470, 480)])]); c.ears(k=1.08, fwd=7); H.tuck(150, 186, amt=10)
    H.mass(E, crown=(0, 1), rows=12, low=4)
    peakcap(c, F, T_)


def build():
    c = Cast('police', tex=int(os.environ.get('ECHO_TEX', 2048)), side=505); c.skin('#fdd0a8', '#e3a07c')
    c.body(chin=223.5, eye=152.5, hw=43, sh=(603, -10, 272), el=(651, -15, 410), wr=(686, 3, 513), tip=(705, 20, 590), hip=(560, 575), knee=(574, 748), ankle=(585, -22, 910), waist=455, crotch=588, nb=240, rarm=27, rleg=42)
    g = G(c); F, T_, R, cx, X, q = g.F, g.T, g.R, g.cx, g.X, g.q; side = lambda x, d, y: d; print('CX', cx, 'hd', c.hd)
    head(c, F, T_, X, q)
    # ---------- 夹克：前面敞开，下摆一道腰头（前低后高，后面塞在腰带底下） ----------
    T = [(228, 30, 26, 46, 2.0), (234, 44, 32, 52, 2.0), (242, 64, 38, 58, 2.0), (250, 84, 44, 63, 2.05), (258, 97, 49, 67, 2.1), (268, 101, 55, 70, 2.15), (282, 100, 60, 72.5, 2.2), (300, 99, 64, 74, 2.25), (325, 98, 68, 74, 2.3), (350, 97.5, 70.5, 73, 2.3), (380, 97.5, 72, 71, 2.3), (410, 98, 72.5, 70, 2.3), (440, 99, 72.5, 70, 2.3), (470, 100, 72.5, 70, 2.3), (496, 100.5, 72.5, 70, 2.3)]
    OP = [(228, 21), (240, 26), (255, 32), (270, 37), (285, 39), (300, 37), (320, 34), (345, 32.5), (400, 32.5), (440, 33.5), (470, 36), (496, 39)]
    tilt = lambda d, y: pch([(-80, -24), (-45, -21), (-10, -9), (20, -1), (80, 0)], d, 1) * smoothstep(400, 496, y)
    NO = (SB, SD, BLK, SKIN, GOLD, '#565656')
    J = F.pic(NV, NVD, parts=('jacket',), no=NO, tol=.2, side=side, edge=2.6, mask=g.both([(556, 316), (606, 316), (606, 382), (556, 382)]) + g.both([(612, 292), (652, 292), (652, 350), (612, 350)]) + g.both([(540, 255), (585, 255), (585, 300), (540, 300)]) + [('S', [(455, 275), (515, 275), (515, 340), (455, 340)]), ('S', [(530, 250), (600, 250), (600, 470), (560, 470)])])
    F.coat('jacket', T, J, 230, 470, rows=40, n=70, open=OP, lining='#2e3d57', tilt=tilt, back=(c.flat('#27344b'), 300, 4.5))
    BM = F.pic(NV, NVD, parts=('band',), no=NO, tol=.2, side=side, edge=2.4); F.hem('band', BM, [(458, -1), (459, 1.6), (463, 2.6), (474, 2.9), (486, 2.7), (493, 1.8), (496, .3), (495.5, -2.5)], 38.5)
    c.neck(r=19.5, to=270, chest=44, up=40)
    # ---------- 衬衫：前片、门襟、扣子、领子 ----------
    SM = F.pic(SB, SD, '#c3d6e8', parts=('shirt',), tol=.15, views='F', no=(NV, NVD, BLK, SKIN), edge=2.2, mask=[('F', [(X(503), 268), (X(521), 268), (X(521), 470), (X(503), 470)])])
    vshirt(g, [(232, 5), (245, 7), (262, 9), (290, 10), (330, 11), (400, 12), (455, 13), (480, 13)], [(0, 270), (2.5, 264), (5.5, 255), (8, 248), (11, 242), (16, 237), (24, 234), (48, 234)], 480, SM)
    F._bvh = {}; PM = F.pic(SB, SD, '#c3d6e8', parts=('placket',), tol=.15, views='F', no=(NV,), edge=1.6, mask=[('F', [(X(507.5), y - 6), (X(517), y - 6), (X(517), y + 6), (X(507.5), y + 6)]) for y in (287, 328, 368, 412, 451)]); PM.layers.append(R.line('F', [(X(517.2), 274), (X(517.2), 470)], '#6c87a0', .8, taper=.05, smooth=False))
    F.patch('placket', q([(506.4, 276), (511.5, 269), (514.2, 263), (517, 256), (519.2, 250), (520, 264), (520, 320), (520, 400), (519.5, 478), (504.5, 478), (505, 440), (505.5, 350), (505.5, 287)]), 1.5, ('shirt',), PM, 'coat', both=False, rnd=1.5, bev=.9, grid=7, line=.42, sink=1.0)
    for i, y in enumerate((287, 328, 368, 412, 451)): F._bvh = {}; g.button(f'sb{i}', X(512.4), y, ('placket',), r=3.0, t=1.5, col='#e4eef6', dark='#7f9cbd', mode='coat')
    school.collar(T_, [[(533, 37, 257), (528, 37.5, 251), (527, 38, 245.5), (531, 41, 246.5), (539, 45, 259), (545, 47, 272), (539, 42, 263)],
                       [(535, 29, 257), (533.5, 29, 242), (535.5, 29, 233), (539.5, 31, 233.5), (547, 35, 247), (551.5, 35.5, 260), (543, 33, 255)],
                       [(541, 13, 249), (539.5, 12, 232), (541, 11, 222), (544, 11, 221.5), (549, 11, 234), (551.5, 11, 244), (546, 12, 246)],
                       [(539.5, -13, 245), (538, -15, 223), (539.5, -17, 209), (543, -19, 208.5), (547, -22, 219), (548.5, -23, 228), (544, -18, 239)],
                       [(527.5, -28, 241), (526.5, -30, 226), (528, -32.5, 213), (531, -35, 212.5), (534.5, -37.5, 218), (535.5, -39, 226), (531, -34, 234)],
                       [(511.5, -32, 239), (511.5, -34, 224), (511.5, -36, 212), (511.5, -38.5, 211.5), (511.5, -40.5, 217), (511.5, -41.5, 224), (511.5, -37, 232)]], SB, SD, 511.5, name='shirt_collar')
    # ---------- 夹克的领子、驳头 ----------
    revers(g, [[(553, 37.5, 270), (553, 39, 266.5), (555, 41.5, 265.2), (566, 42, 273.4), (583, 33, 268.5)],
               [(551, 28, 258), (550.5, 28.5, 248), (552.5, 30, 245.5), (563, 29, 248), (576, 22, 251)],
               [(548, 8, 244), (547, 7.5, 230), (549, 6.5, 223.5), (559, 3, 228.5), (568, -1.5, 235)],
               [(540, -21, 236), (539.5, -24, 213), (542, -27.5, 202), (551.5, -36, 213), (560, -44, 232)],
               [(527, -33, 232), (528, -37, 208), (530.5, -41.5, 196), (537.5, -48, 213), (543, -49, 232)],
               [(511.5, -36, 230), (511.5, -40, 206), (511.5, -44, 193), (511.5, -49.5, 211), (511.5, -50, 232)]], NV, NVD, ink=NVK)
    F._bvh = {}; LM = F.pic(NV, NVD, parts=('lapel',), no=NO, tol=.2, views='F', edge=2.0)
    F.patch('lapel', q([(548, 258), (552, 265), (557, 272), (566, 280), (576, 288), (568, 300), (558, 318), (549, 335), (541, 348), (540.5, 330), (542, 305), (544, 282), (546, 265)]), 2.4, ('jacket',), LM, 'coat', rnd=.9, bev=.9, grid=5.5, line=.5, flat_=.3)
    # ---------- 胸前口袋（盖 + 扣）、斜插袋、门襟的扣子 ----------
    F._bvh = {}; PK = F.pic(NV, NVD, parts=('pocket',), no=NO, tol=.2, views='F', edge=2.0); PK.layers.append(R.line('F', [(X(580.5), 342), (X(580.5), 376)], NVK, .9, taper=.1, both=True))
    F.patch('pocket', q([(557, 323), (603, 323), (603.5, 350), (602.5, 372), (598, 378.5), (562, 378.5), (557.5, 372), (556.5, 350)]), 1.8, ('jacket',), PK, 'coat', both=True, rnd=2.5, bev=1.0, grid=6, line=.45, flat_=.4)
    F._bvh = {}; F.patch('flap', q([(555.5, 318.5), (604.5, 318.5), (604.5, 330), (581, 342.5), (556, 331)]), 1.4, ('pocket', 'jacket'), F.pic(NV, NVD, parts=('flap',), no=NO, tol=.2, views='F', edge=1.8), 'coat', both=True, rnd=1.4, bev=.8, grid=5, line=.45)
    for nm, x, y, on, r in (('fb', 581, 333.5, ('flap',), 3.4), ('jb0', 475, 342, ('jacket',), 4.2), ('jb1', 472, 387.5, ('jacket',), 4.2), ('jb2', 467.5, 432.5, ('jacket',), 4.2), ('jb3', 463, 486.5, ('band',), 4.2)):
        F._bvh = {}; g.button(nm, X(x), y, on, r=r, t=2.0, col='#c7ad77', dark='#8a7244', mode='coat', both=nm == 'fb')
    for i, (x, y) in enumerate(((546, 342), (550, 387.5), (555, 432.5))): F._bvh = {}; P = [g.seat('s', X(x + k), y + k * .05, ('jacket',), .5) for k in (0, 3.5, 7)]; F.strip(f'hole{i}', [p for p, _ in P], 1.6, .9, c.flat(NVK), 'coat', out=tuple(P[1][1]), n=5, both=False, line=.12)
    F._bvh = {}; F.patch('welt', q([(579, 404), (584, 401), (605, 437), (600, 440.5)]), 1.4, ('jacket',), c.flat(NV, R.line('F', q([(581, 404), (602, 439)]), NVK, .9, both=True), shade=.2), 'coat', both=True, rnd=1.0, bev=.6, grid=4, line=.4)
    # ---------- 袖子、手 ----------
    ST = [((620, 256), (600, 298), -10, 22), ((634, 272), (603, 318), -11, 31), ((645, 295), (606, 340), -12, 35.5), ((653, 320), (609, 362), -13, 37.5), ((661, 347), (613, 380), -14, 37.5), ((668, 370), (618, 398), -15, 37), ((675, 393), (625, 412), -15, 36.5), ((682, 415), (632, 430), -14, 36), ((688, 435), (640, 452), -12, 35.5), ((693, 452), (648, 470), -9, 35), ((697, 472), (656, 488), -5, 34), ((700, 490), (661, 505), -1, 33), ((702, 505), (664, 518), 2, 31), ((700, 511), (668, 521), 3, 27), ((694, 513), (674, 519), 3, 22)]
    SV = F.pic(NV, NVD, parts=('sleeve',), tol=.2, side=lambda x, d, y: d, no=NO + ('#5b6877',), edge=2.6, mask=g.both([(622, 290), (654, 290), (654, 352), (622, 352)]) + [('S', [(455, 275), (515, 275), (515, 340), (455, 340)])])
    SV.layers += [R.band('u', .905, .915, NVK, soft=.35)]; F.tube('sleeve', g.S(ST), SV, 'sleeve', n=36, rows=44, cap0=True); SV.layers.append(armseam(g, col=NVK, y1=330))
    # ---------- 肩章（领口那头一颗金扣）、两只袖子上的盾形臂章 ----------
    F._bvh = {}; EP = [g.above(('jacket', 'sleeve'), X(x), -9.0, 1.4) for x in (613, 606, 598, 590, 582, 575, 571)]; N = A0([n for _, n in EP]); N = [tuple(v) for v in (N * .4 + N.mean(0) * .6)]
    F.strip('ep', [p for p, _ in EP], [12, 12, 12, 12, 11.5, 10, 6], 2.2, c.flat(NV, R.band('u', .97, 1, NVK, soft=.5), shade=.25), 'sleeve', out=N, n=18, both=True, sec=8, line=.5)
    F._bvh = {}; p, n = g.above(('ep',), X(576.5), -9.0, 0.0); T_.blob('epb', p + n * .8, (3.1, 3.1, 1.5), c.flat('#c7ad77', shade=.3), 'sleeve', both=True, n=12, line=.4)
    SH = [(463, 284), (467, 279), (490, 276.5), (513, 279), (518, 284), (519, 318), (506, 332), (490, 342), (474, 332), (461, 318)]
    sh_in = [(467, 287), (490, 284), (514, 287), (514.5, 316), (503, 328), (490, 336.5), (477, 328), (465.5, 316)]
    cir = [(490 + 10.5 * math.cos(t), 311 + 10.5 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 18, endpoint=False)]
    AP = c.flat('#c9b88e', R.area('S', sh_in, '#56637a', soft=.4), R.area('S', [(469, 289), (490, 287.5), (512, 289), (512, 295), (468.5, 295)], '#c4c8cf', soft=.3, smooth=False), R.line('S', [(475, 292), (505, 292)], '#3d4658', .7, taper=.1, smooth=False),
                R.area('S', [(p[0], p[1]) for p in cir], '#a98d55', soft=.4), R.area('S', [(490 + 7.5 * math.cos(t), 311 + 7.5 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 14, endpoint=False)], '#dcc27c', soft=.4), shade=.2)
    F._bvh = {}; F.patch('armpatch', [(cx - (x - 505), y) for x, y in SH], 1.3, ('sleeve',), AP, 'sleeve', ang=90, both=True, rnd=1.0, bev=.7, grid=3.5, line=.45, flat_=.6)
    T_.hand((X(686), 3, 515), (X(705), 20, 590), s=.98, sk=SKIN, dark='#e0a184')
    # ---------- 腰带：前面藏在腰头底下，后面压在夹克外面 ----------
    OT = c.T; c.T = [(y, 96.5, 69.5, 74.5, 2.3) for y in np.linspace(450, 500, 12)]
    T_.girdle('belt', c.flat(BLK, R.band('y', 0, 467.5, '#1c1b1c', soft=.6), R.band('y', 486.5, 999, '#1c1b1c', soft=.6)), lambda x, d: 0 * x + 477.5, 11, t=3.0, n=64); c.T = OT
    F._bvh = {}; T_.frame('buckle', (X(511.5), 72.6, 478.5), (1, 0, 0), (0, .05, -1), 14.5, 11, 1.7, '#9a9a98', 'hips', bar=True)
    # ---------- 长裤、皮鞋 ----------
    PT = F.pic(TR, TRD, tol=.16, side=side, parts=('pelvis', 'leg'), no=(NV, BLK, SKIN, '#282627'), edge=2.6, mask=g.both([(388, 465), (452, 465), (452, 595), (388, 595)]) + [('S', [(425, 450), (515, 450), (515, 575), (425, 575)]), ('B', [(395, 420), (450, 420), (450, 535), (395, 535)]), ('B', [(550, 450), (640, 450), (640, 565), (550, 565)])])
    PT.layers += [R.line('F', [(X(509), 492), (X(509), 530), (X(510), 570)], '#1d2433', 1.1, taper=.1)]
    PL = [(466, 95, 66, 67, 2.35), (480, 96.5, 67, 68, 2.35), (500, 99, 68, 69.5, 2.35), (520, 100.5, 68, 70.5, 2.35), (540, 101, 67, 70.5, 2.35), (560, 101, 65, 68.5, 2.35), (580, 100, 62, 64.5, 2.35)]
    LR = [(y, X(x), w, d, f, b) for y, x, w, d, f, b in [(600, 563.5, 46.5, -2, 52, 54), (625, 565, 45, -2, 51, 52), (650, 566, 43, -2.5, 50, 51), (675, 568, 41, -3, 48, 48.5), (700, 569.5, 39.5, -3.5, 46.5, 46.5), (725, 571.5, 38, -6, 45.5, 45.5), (748, 574, 37, -10, 45, 45), (775, 575.5, 37, -16, 44, 44), (800, 577, 36.5, -20.5, 43.5, 43.5), (825, 578.5, 34.5, -22, 41.5, 41.5), (850, 580, 33, -22.5, 40, 40), (875, 582, 32.5, -23.5, 39.5, 39.5), (900, 584.5, 32.5, -24, 40, 40), (916, 585.5, 33, -23.5, 41.5, 41.5), (928, 586, 34, -23, 43, 43)]]
    F.pants(PT, PL, LR, 588, end=4.5, sag=(880, 13))
    derby(g, (X(586), -23), 18, -61, 79, yb=977, col='#2f2d2e', dark='#1a1919', ink='#0c0c0c', hi='#77736f', sole='#1d1c1c', lace='#121212')
    # ---------- 腰上挂的：右边枪套 + 小包，左边警棍 + 小包 ----------
    for sg, nm in ((-1, 'pouchR'), (1, 'pouchL')):
        a = math.radians(122); T_.satchel(nm, (cx + sg * 99 * math.sin(a), 74 * math.cos(a) - 2, 503), 18, 23, 9, sg * 122, '#2f2c2a', '#1b1918', edge='#3e3a37', flap=.45, tongue=.10, snap='#8d8a86', lean=1)
    c.box('holster', cx - 104, 520, -6, 7.5, 44, 13, c.flat('#2a2826', R.band('y', 0, 486, '#3a3734', soft=.8)), mode='hips', rnd=3.5, yaw=-90)
    T_.blob('holster_top', (cx - 107, -8, 480), (6.5, 12, 5), c.flat('#353230'), 'hips', n=12, line=.4)
    an = np.linspace(0, 2 * np.pi, 12, endpoint=False); bx = cx + 104; bd = -16
    F.add(R.loft('baton', [np.stack([bx + r * np.sin(an), bd + r * np.cos(an), np.full(12, y)], 1) for y, r in ((424, 3.4), (426, 5.0), (440, 5.0), (447, 4.2), (520, 4.2), (548, 3.6))], c.flat('#262525', R.band('y', 0, 446, '#3c3b3a', soft=.6)), cap0=True, cap1=True, line=.4), 'hips')
    c.box('baton_ring', bx, 478, bd, 6.5, 6.5, 7.0, c.flat('#353331'), mode='hips', rnd=2.0)
    limp(c.P.body); clean(c, 'shirt', 'placket', 'shirt_collar', 'lapel', 'pocket', 'flap', 'jacket', 'sleeve', 'band', 'pelvis', 'leg', 'hole', 'cap_')
    return g.done()
