# 黄色连帽雨衣（牛角扣一排、兜帽堆在背后、两个带盖大口袋、袖口搭扣、后背一道缝）+ 深蓝裤子 + 绿雨靴
import math
import numpy as np
from kit.cast import *
from kit.fit import Fit, SKIN, smooth3
from kit.fine import pch, sup
from kit.base import F32, Skin, rgb, smoothstep, catmull
from kit.figure import arcpath, resample


def build():
    g = Fit('Rain'); c, F, T_, R, cx, X, q = g.c, g.F, g.T, g.R, g.cx, g.X, g.q; side = lambda x, d, y: d
    YL, DY, BR, DBR, ROPE, JN, DJ, GRN, DGR = '#f6c63a', '#d4a02a', '#6e4a34', '#4c3122', '#dccaa0', '#3e4d6d', '#2d3a55', '#4b6b47', '#34502f'
    T = [(246, 44, 26, 44, 2.0), (262, 60, 34, 52, 2.05), (272, 70, 40, 55, 2.15), (286, 79, 47, 59, 2.3), (305, 82, 52, 62, 2.35), (330, 83, 57, 64, 2.35), (360, 84, 61, 66, 2.35), (390, 86, 64, 67, 2.35), (420, 89, 67, 69, 2.35), (450, 93, 70, 72, 2.35), (480, 98, 73, 76, 2.35), (510, 103, 77, 81, 2.35), (540, 108, 81, 86, 2.35), (570, 111, 84, 90, 2.35), (600, 114, 87, 93, 2.35), (630, 114, 89, 95, 2.35), (642, 113, 89, 95, 2.35)]
    g.top(T); c.yoke(286, chest=44)
    OP = [(246, 22), (258, 15), (272, 8), (284, 2.5), (294, 1.3)]
    NO = (SKIN, '#e9b292', BR, DBR, ROPE, JN)
    TG = [296, 379, 456, 532]
    msk = []
    for yy in TG: msk += [('F', [(452, yy - 14), (572, yy - 14), (572, yy + 14), (452, yy + 14)])]
    PKR = [(560, 497), (617, 494), (619, 598), (612, 606), (568, 604), (560, 596)]
    msk += g.both(PKR, 'F') + [('F', [(486, 262), (528, 262), (528, 340), (486, 340)])]
    CT = F.pic(YL, DY, '#fbd95a', parts=('coat', 'coat_top'), no=NO, tol=.3, side=side, mask=msk + [('S', [(430, 290), (520, 290), (520, 560), (430, 560)])])
    F.coat('coat_top', T, CT, 240, 296, rows=18, n=60, open=OP, lining='#c9a02c', under=False)
    F.coat('coat', T, CT, 294, 642, rows=70, n=96, off=-.3)
    F.hem('hemline', c.flat(YL, shade=.22), [(640, -.5), (642, 1.0), (644.5, 1.2), (646, .2)], 2.0)
    # 里面的深蓝上衣
    F.front('tee', c.flat('#2f3d5e', shade=.2), [(250, 5, -6), (262, 6, -4), (276, 7, -2), (292, 8, 0), (310, 10, 0)], arc=56, n=29, follow=True)
    # 门襟、后背缝
    F._bvh = {}
    F.patch('placket', q([(522, 286), (490, 286), (490, 636), (522, 640)]), 1.5, ('coat', 'coat_top'), c.flat(YL, shade=.22), 'torso', both=False, rnd=1.0, bev=.8, grid=7.0, line=.5, sink=1.0)
    F._bvh = {}
    F.patch('yokeseam', q([(425, 336), (598, 336), (598, 340.5), (425, 340.5)]), 1.0, ('coat',), c.flat(YL, shade=.22), 'torso', ang=180, both=False, rnd=.6, bev=.6, grid=7.0, line=.45, sink=.8)
    F.patch('backseam', q([(509.7, 340), (513.3, 340), (513.3, 636), (509.7, 636)]), 1.0, ('coat',), c.flat(YL, shade=.22), 'torso', ang=180, both=False, rnd=.6, bev=.6, grid=7.0, line=.45, sink=.8)
    # 口袋 + 袋盖 + 扣子
    F._bvh = {}
    PM = F.pic(YL, DY, '#fbd95a', parts=('pocket',), no=NO, tol=.25, edge=2.2, side=side)
    F.patch('pocket', q(PKR), 2.4, ('coat',), PM, 'torso', both=True, rnd=5.0, bev=1.4, grid=6.0, line=.5, sink=1.2)
    FL = [(558, 481), (618, 478), (620, 505), (613, 511), (566, 513), (558, 508)]
    F.patch('flap', q(FL), 2.4, ('pocket', 'coat'), c.flat(YL, shade=.24), 'torso', both=True, rnd=2.5, bev=1.4, grid=5.5, line=.55, sink=1.0)
    F._bvh = {}; g.button('pbtn', X(587), 499, ('flap',), r=3.6, t=1.8, col='#7a5236', dark='#4c3122', both=True)
    # 兜帽（搭在肩上，后面堆成一兜；里子深黄）
    HS = np.asarray([[(546, 50, 299), (548, 54, 290), (551, 59, 287), (555, 62, 289), (560, 61, 295), (556, 59, 306), (549, 55, 305)],
          [(545, 44, 280), (549, 50, 264), (562, 57, 259), (569, 58, 260), (577, 56, 270), (580, 53, 284), (562, 48, 288)],
          [(546, 30, 262), (551, 31, 238), (566, 35, 230), (579, 36, 231), (592, 32, 243), (601, 26, 266), (577, 22, 270)],
          [(545, 2, 254), (549, 2, 226), (562, 2, 219), (576, 0, 221), (592, -3, 236), (605, -6, 262), (578, -6, 272)],
          [(540, -24, 250), (543, -27, 219), (556, -35, 215), (573, -43, 221), (592, -50, 243), (596, -54, 272), (572, -46, 280)],
          [(528, -36, 248), (530, -41, 217), (537, -52, 218), (548, -67, 228), (562, -86, 252), (559, -93, 292), (546, -72, 304)],
          [(512, -39, 248), (512, -44, 217), (512, -56, 221), (512, -76, 236), (512, -96, 262), (512, -99, 308), (512, -74, 318)]], float)
    HS[..., 0] = cx + (HS[..., 0] - 512) * .9; HS[..., 2] += 4
    full = np.concatenate([HS, HS[:-1][::-1] * [-1, 1, 1] + [2 * cx, 0, 0]]); G = np.stack([arcpath(full[:, k], 53) for k in range(7)], 1); G = np.stack([resample(np.vstack([catmull(g_, 60), g_[:1]]), 33)[:-1] for g_ in G])

    def hoodp(ctx, cur):
        x, d, y = R.art(ctx.pos); t, v = ctx.uv[:, 0], ctx.uv[:, 1]; n = ctx.nrm; gs = lambda a, w: np.exp(-(a / w) ** 2); s_ = np.abs(t - .5) * 2
        yl, dy, ki, inn = rgb(YL), rgb(DY), rgb('#6b4a10'), rgb('#d9a835')
        a = np.clip(smoothstep(.13, .02, v) * .6, 0, .85)[:, None]; li = inn * (1 - a) + rgb('#b88a22') * a
        f = lambda c0, c1, w, k: gs(v - (c0 + (c1 - c0) * s_), w) * k
        fold = f(.56, .66, .020, .5) * smoothstep(.05, .25, s_) * smoothstep(.95, .70, s_) + f(.70, .60, .016, .35) * smoothstep(.30, .50, s_) * smoothstep(.98, .80, s_) + f(.80, .84, .030, .4) * smoothstep(.75, .35, s_)
        sd = np.clip(fold + smoothstep(.80, 1.0, v) * .6 + smoothstep(-.15, -.75, n[:, 2]) * .4, 0, .9)[:, None]; ot = yl * (1 - sd) + dy * sd
        ln = (gs(v - .452, .0045) * .4 * ((t * 95) % 1 > .32) + gs(t - .5, .0032) * .6)[:, None]; ot = ot * (1 - ln) + ki * ln
        m = (smoothstep(.388, .398, v) * smoothstep(1.0, .992, v))[:, None]; return (li * (1 - m) + ot * m).astype(F32)
    F.add(R.loft('hood', list(G), Skin(rgb(YL), hoodp, shade=.26), cap0=True, cap1=True, line=.55), 'chest')
    # 帽绳
    F._bvh = {}; CO = c.flat(ROPE)
    for sg, xs in ((1, 548), (-1, 470)):
        py = np.linspace(268, 316, 6); xx = np.interp(py, [268, 316], [xs - 2, xs + (1 if sg > 0 else -1)]); xx = X(xx) if sg > 0 else X(xx)
        pp, _ = F.drop(('coat_top', 'hood'), xx, py); gg = np.isnan(pp[:, 1]); pp[gg, 1] = np.interp(py[gg], py[~gg], pp[~gg, 1]) if (~gg).any() else 50
        pp[:, 0] = xx; pp[:, 2] = py; F.strip(f'cord{sg}', pp + [0, 1.8, 0], 2.6, 2.4, CO, 'chest', n=12, line=.35, both=False)
        e0 = pp[-1] + [0, 1.8, 0]; ring = lambda o, r, n=10: np.stack([o[0] + r * np.sin(np.linspace(0, 2 * np.pi, n, endpoint=False)), o[1] + r * np.cos(np.linspace(0, 2 * np.pi, n, endpoint=False)), np.full(n, o[2])], 1)
        F.add(R.loft(f'cordend{sg}', [ring(e0 + [0, 0, -1], 1.4), ring(e0 + [0, 0, 2], 3.4), ring(e0 + [0, 0, 6], 3.6), ring(e0 + [0, 0, 10], 2.2), ring(e0 + [0, 0, 11], 1.0)], CO, cap0=True, cap1=True, line=.35), 'chest')
    # 牛角扣：两头的角、中间一根斜的、绳子
    HDM = c.flat(BR, shade=.28)

    def horn(name, a, b, r0, r1, sy=.8):
        a, b = np.asarray(a, float), np.asarray(b, float); ax = (b - a) / np.linalg.norm(b - a); u = np.cross(ax, [0, 0, 1.0]); u /= np.linalg.norm(u); v = np.cross(ax, u); th = np.linspace(0, 2 * np.pi, 12, endpoint=False); L = []
        for t_, k in ((0, .3), (.04, .8), (.14, 1.0), (.55, .86), (.92, .62), (1.0, .35)):
            r = (r0 + (r1 - r0) * t_) * k; L.append(a + (b - a) * t_ + np.outer(np.cos(th) * r, u) + np.outer(np.sin(th) * r * sy, v))
        return F.add(R.loft(name, L, HDM, cap0=True, cap1=True, line=.4), 'torso')
    F._bvh = {}
    for i, yy in enumerate(TG):
        P = {}
        for k, xx, ddy in (('lo', 462, 0), ('li', 485, 0), ('ro', 561, 0), ('ri', 538, 0), ('ca', 498, 8), ('cb', 526, -8), ('m', 511.5, 0)):
            P[k], _ = (lambda o, n: (o, n))(*g.seat('t', X(xx), yy + ddy, ('coat', 'coat_top', 'placket'), 3.4))
        horn(f'hl{i}', P['lo'], P['li'], 8.4, 4.6, .85); horn(f'hr{i}', P['ro'], P['ri'], 8.4, 4.6, .85); horn(f'hc{i}', P['ca'], P['cb'], 5.6, 5.6, .85)
        F.strip(f'rope{i}', np.asarray([P['li'], P['m'] + [0, .6, 1.2], P['ri']]), 3.0, 2.4, CO, 'torso', n=9, line=.3, both=False)
    # 袖子
    ST = [((566, 288), (582, 310), -14, 20), ((584, 284), (585, 318), -16, 25), ((600, 288), (588, 330), -17.5, 30), ((614, 294), (590, 344), -18, 32.5), ((626, 302), (592, 358), -18, 33), ((635, 318), (594, 374), -18, 32.5), ((642, 341), (596.5, 389), -18, 32), ((650, 363), (600, 404), -17, 32), ((658, 383), (604, 417), -15.5, 32), ((664, 399), (608, 430), -14, 32.5), ((668, 416), (612, 444), -12, 33), ((673, 438), (614, 460), -9, 33.5), ((679, 462), (618, 478), -6, 34), ((685, 484), (622, 496), -2, 34.5), ((690, 505), (628, 515), 3, 35), ((693, 525), (636, 533), 7, 34.5), ((691, 543), (643, 548), 10, 31.5)]
    SL = F.pic(YL, DY, '#fbd95a', parts=('sleeve',), no=NO, tol=.3, side=lambda x, d, y: d - 24)
    F.tube('sleeve', g.S(ST), SL, 'sleeve', n=44, rows=52, cap0=True, cap1=True)
    TB = [((694, 497), (633, 507), 4, 37), ((697, 501), (636, 510), 5, 38.2), ((698.5, 512), (640, 521), 6.5, 38.4), ((698.5, 523), (643, 531), 8, 38.2), ((697, 531), (645, 538), 9, 37.4), ((693, 533), (647, 539), 9.5, 35.5)]
    F.tube('tab', g.S(TB), c.flat(YL, shade=.24), 'arm', n=44, rows=14)
    F._bvh = {}; g.button('cbtn', X(668), 515, ('tab',), r=3.4, t=1.8, col='#7a5236', dark='#4c3122', both=True, mode='arm')
    T_.hand((X(663), 13, 540), (X(678), 19, 612), s=.95, thin=.94, sk=SKIN, dark='#e0a184')
    # 裤子（塞进靴筒）
    dn = F.pic(JN, DJ, '#4c5d82', parts=('pelvis', 'leg'), no=(SKIN, YL, DY), tol=.3, side=side, edge=3.0)
    LR = [(y_, a_, min(w_, float(np.interp(y_, [700, 780, 815], [42, 31, 25]))), d_, min(f_, float(np.interp(y_, [780, 815], [40, 22]))), min(b_, float(np.interp(y_, [780, 815], [40, 22])))) for y_, a_, w_, d_, f_, b_ in c.leg_rows(650, 815, [650, 690, 730, 770, 790, 802, 815])]
    F.pants(dn, [(500, 80, 61, 63, 2.35), (516, 84, 60, 64, 2.35), (530, 87, 59, 63, 2.35), (546, 89, 57, 62, 2.35), (556, 90.5, 55, 58, 2.35), (568, 91.5, 53, 54, 2.35)], LR, 571, n=34)
    # 雨靴
    rainboot((X(577), -16), 20, 4, GRN, DGR, c, F, R, cx)
    return g.done()


def rainboot(org, turn, shift, col, dark, c, F, R, cx):
    """高筒雨靴：光面、鞋底有齿"""
    S = lambda T_: [(u + shift, *q) for u, *q in T_]; CO, DK = rgb(col), rgb(dark); LN = rgb('#1f3320'); HL = rgb('#9bb894')
    top = [(u + shift, y) for u, y in ((4, 796), (5.2, 890), (6.2, 900), (6.8, 912), (13, 921), (21, 930), (31, 935.2), (44, 937.8), (56, 940), (64, 944), (69, 952), (70.5, 963), (70.8, 967))]
    back = [(y, u + shift) for y, u in ((796, -65.5), (846, -64.5), (880, -62.6), (895, -61.4), (910, -59.6), (917, -62.6), (924, -60.6), (936, -63.5), (950, -65.5), (967, -66))]
    plan = S([(-66.5, 0, 0), (-64.5, 9, 0), (-60, 16, 0), (-52, 21, 0), (-40, 23.5, 0), (-26, 23.2, .5), (-10, 22.6, 1), (6, 24.5, 2), (24, 28.4, 3), (40, 30.2, 3.5), (53, 28.6, 3), (62, 23.5, 2), (68, 15.5, 1), (71.2, 7.5, .5), (72.5, 0, 0)])
    soles = [(u, a, b) for u, a, b in S([(-67, 961, 978.5), (-40, 962.8, 980), (-27, 964, 980), (-25, 964.2, 974), (-10, 966, 974), (6, 969.5, 979), (24, 971.3, 981.5), (44, 971, 980.5), (60, 967.5, 977.5), (73, 964, 973.5)])]
    G = lambda v, w: np.exp(-(v / w) ** 2)

    def loc(ctx): x, d, y = R.art(ctx.pos); O, fv, lv, o0 = F.bt; X_ = np.where(x >= cx, x, 2 * cx - x); return (X_ - O[0]) * fv[0] + (d - O[1]) * fv[1] + o0 - shift, (X_ - O[0]) * lv[0] + (d - O[1]) * lv[1], y

    def paint(ctx, cur):
        u, v, y = loc(ctx); o = np.repeat(CO[None], len(u), 0); k_ = np.clip(smoothstep(955, 968, y) * .3 + smoothstep(-40, -62, u) * .25 + smoothstep(840, 800, y) * 0 + smoothstep(-.1, -.9, ctx.nrm[:, 2]) * 0, 0, .6)[:, None]; o = o * (1 - k_) + DK * k_
        hi = (G(v - 13, 4.5) * (u > -30) * (y < 930) * .35 + G(u - 52, 8) * G(v - 6, 7) * (y < 952) * .3)[:, None]; o = o + (HL - o) * hi
        ln = np.zeros(len(u)); q_ = u - (43 - 13 * np.clip(np.abs(v) / 25, 0, 1.15) ** 2); ln = np.maximum(ln, G(q_, .8) * .5 * (y > 925))                      # 鞋头那道缝
        ln = np.maximum(ln, G(y - 964, 1.1) * .4); ln = np.maximum(ln, G(v + 0, .7) * (y < 900) * (y > 810) * (u > -30) * .0)
        ln = np.maximum(ln, G(y - (902 + 18 * np.clip(np.abs(v) / 28, 0, 1) ** 1.5), .8) * (u > -20) * (u < 10) * .5)                                           # 脚面上的弧缝
        return (o * (1 - ln[:, None]) + LN * ln[:, None]).astype(F32)

    def spaint(ctx, cur):
        u, v, y = loc(ctx); o = cur * (.82 + .3 * smoothstep(977, 966, y))[:, None]; q_ = G((u * .24) % 1 - .5, .18) * (y > 971) * .35; return (o * (1 - q_[:, None])).astype(F32)
    rows = [973, 967, 962, 957, 952, 948, 945, 942.5, 940.5, 939, 937.5, 936, 934, 931.5, 928.5, 924.5, 919.5, 913, 905, 896, 886, 876, 864, 846, 826, 808, 800]
    F.boot(Skin(CO, paint, shade=.26), Skin(rgb('#2c4230'), spaint, shade=.26), (org[0], org[1], org[1]), turn, back, top, plan, soles, (36, 2.4), rows, name='boot', rim=Skin(DK * 1.05, shade=.24))
