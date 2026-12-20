# 唐装：大红立领唐装（金边、盘扣、祥云）、黑灯笼裤束脚、白袜、黑布鞋白底
import math
import numpy as np
from kit.cast import *
from kit.fit import Fit, SKIN, smooth3
import kit.fine as fine
from kit.art import bil
from kit.fine import K, gauss, pch, sup
from kit import school
from kit.base import F32, Skin, rgb, smoothstep
from people.fit_champ import pline

G_ = lambda x, s: np.exp(-(x / s) ** 2)


def cloth(g, org, turn, u0, u1, yb=981.0):
    """黑布鞋：圆鞋口（脚背露出白袜）、圆鞋头、一圈一样厚的白底。t = 0 鞋跟 … 147 鞋尖"""
    F, R, cx = g.F, g.R, g.cx; L = (u1 - u0) / 147.0; a = math.radians(turn); fv, lv = A0([math.sin(a), math.cos(a), 0]), A0([math.cos(a), -math.sin(a), 0]); O = A0([org[0], org[1], 0.0]); pt = lambda t, v, y: O + np.outer(u0 + np.asarray(t, float) * L, fv) + np.outer(np.asarray(v, float), lv) + np.outer(np.broadcast_to(np.asarray(y, float), np.shape(t)), [0, 0, 1.0]); ys = yb - 9.5; n = 56
    PL = [(0, 0, 0), (1.6, 9.0, 0), (6, 16.2, 0), (14, 21.2, 0), (28, 23.4, 0), (46, 23.6, .5), (64, 25, 1), (80, 27.8, 1.6), (98, 30.2, 2.2), (114, 30.4, 2.2), (127, 27.6, 1.8), (137, 21.8, 1.2), (143, 14, .7), (146, 7, .2), (147, 0, 0)]; u = (1 - np.cos(np.linspace(0, np.pi, 300))) * 73.5; W, m = np.maximum(pch(PL, u, 1), 0), pch(PL, u, 2); RG = lambda e: resample(np.stack([np.concatenate([u, u[-2:0:-1]]), np.concatenate([m + W + e, (m - W - e)[-2:0:-1]])], 1), n, closed=True)
    S = RG(0); ph = np.arctan2(S[:, 1] - 1, S[:, 0] - 62); th = np.linspace(0, 2 * np.pi, 720, endpoint=False); uo = 50 + 47 * np.cos(th); OU = np.stack([uo, np.interp(uo, [3, 20, 45, 70, 88, 97], [16, 18.6, 20, 21.6, 21.6, 20.4]) * np.sign(np.sin(th)) * np.abs(np.sin(th)) ** .80 + 1.2 * smoothstep(50, 95, uo)], 1)
    an = np.arctan2(OU[:, 1] - 1, OU[:, 0] - 62); Q = np.stack([np.interp(ph, *(lambda o: (np.concatenate([an[o] - 2 * np.pi, an[o], an[o] + 2 * np.pi]), np.tile(OU[o, k], 3)))(np.argsort(an))) for k in (0, 1)], 1); yo = np.interp(Q[:, 0], [3, 10, 22, 36, 52, 66, 80, 90, 97], [930, 931, 935, 940, 944, 946, 946.5, 945, 942.5]); rr = []
    for t in np.linspace(0, 1, 12): h, v = 1 - np.cos(t * np.pi / 2), np.sin(t * np.pi / 2) ** .86; D = S + (Q - S) * h; o_ = S - [62, 0]; o_ = o_ / np.linalg.norm(o_, axis=1, keepdims=True); D = D + o_ * 1.2 * np.sin(t * np.pi); lw = 4.2 * np.sin(t * np.pi) * smoothstep(98, 132, S[:, 0]); rr.append(pt(D[:, 0], D[:, 1], ys + 2 + (yo - ys - 2) * v + lw))
    inr = lambda k, dy: pt(Q[:, 0] + (50 - Q[:, 0]) * k, Q[:, 1] * (1 - k), yo + dy); rr += [inr(.035, -.5), inr(.09, 1.2), inr(.14, 5)]

    def loc(ctx): x, d, y = R.art(ctx.pos); X_ = np.where(x >= cx, x, 2 * cx - x); return ((X_ - O[0]) * fv[0] + (d - O[1]) * fv[1] - u0) / L, (X_ - O[0]) * lv[0] + (d - O[1]) * lv[1], y
    CO, DK, HI, LN = rgb('#33332f'), rgb('#20201e'), rgb('#4a4a45'), rgb('#0f0f0e')

    def paint(ctx, cur):                                                          # 鞋跟深一截、后跟一道缝、鞋头一点亮、鞋口一圈细边
        t, v, y = loc(ctx); r_ = ctx.uv[:, 0]; k = np.clip(smoothstep(26, 23, t + (y - 950) * .25) * .75 + smoothstep(ys - 8, ys, y) * .5, 0, .85)[:, None]; o = CO * (1 - k) + DK * k; hl = (G_(pline([(108, 14), (124, 12), (134, 5)], t, v), 2.4) * .55)[:, None]; o = o * (1 - hl) + HI * hl; ln = np.maximum(G_(v - .4, .7) * (t < 8) * .7, smoothstep(.80, .83, r_) * smoothstep(.90, .87, r_) * .7)[:, None]; o = o * (1 - ln) + LN * ln; return np.where((r_ > .93)[:, None], DK * .8, o).astype(F32)
    F.add(R.loft('shoe', rr, Skin(CO, paint, shade=.24), line=.5), 'foot', both=True); C = RG(1.5); s_ = lambda k, y: pt(73 + (C[:, 0] - 73) * k, C[:, 1] * k, y); lift_ = 2.2 * smoothstep(118, 147, C[:, 0]); sp = lambda ctx, cur: cur * (1 - .20 * smoothstep(yb - 3.2, yb - 1, R.art(ctx.pos)[2]) - .10 * (loc(ctx)[1] < 0))[:, None]
    F.add(R.loft('shoe_sole', [s_(.93, ys - .6), s_(1.0, ys), s_(1.012, ys + 2), s_(1.008, yb - 2.2 - lift_), s_(.98, yb - lift_)], Skin(rgb('#f1efe9'), sp, shade=.22), cap1=True, dense=.8, line=.5), 'foot', both=True)
    ft = [(892, 21, 58, 18.6), (900, 20, 59, 18.8), (908, 17, 62, 19.2), (915, 14, 67.5, 19.6), (922, 12, 74.5, 20.2), (929, 10, 82, 20.8), (936, 9, 89.5, 21.2), (942, 9, 96, 20.8), (949, 9, 101, 19.6), (957, 9, 103, 17)]; e = np.linspace(0, 2 * np.pi, 40, endpoint=False); cs, sn = sup(e, 2.3)

    def sp2(ctx, cur): t, v, y = loc(ctx); k = np.clip(smoothstep(913, 908, y + (t - 40) * .10) * .9 + smoothstep(22, 19, t) * .7 + smoothstep(-11, -15, v) * .6, 0, .9)[:, None]; return (cur * (1 - k) + rgb('#cbc7cc') * k).astype(F32)
    F.add(R.loft('sock', [pt((b + f) / 2 + (f - b) / 2 * cs, w * sn * (1 - .10 * np.clip(cs, 0, 1)) + 1.0 * smoothstep(40, 90, (b + f) / 2 + (f - b) / 2 * cs), y) for y, b, f, w in ft], Skin(rgb('#f4f3f0'), sp2, shade=.2), line=.45), 'foot', both=True)


CLOSE = ([(422.5, 486.0), (419.2, 489.6), (417.0, 494.5), (416.2, 499.5), (416.8, 505.0), (412.0, 508.6), (408.2, 513.4), (406.8, 519.0), (408.0, 524.4), (411.4, 527.9), (416.0, 529.0)], [(419.6, 508.6), (416.6, 510.2), (415.4, 513.6), (416.2, 517.2), (418.8, 518.8)])   # 原画里被身子边切掉的左半边，补成一整朵


def cloud(g, ST, y0, c0, box, col, sc=.75):
    """正面图上的一朵祥云（c0 中心、box 左右上下）缩小一点，绕着袖子外侧贴一圈，中心落在高 y0"""
    R, cx = g.R, g.cx; i0, i1, j0, j1 = (int((v - o) * K) for v, o in zip(box, (fine.X0, fine.X0, fine.Y0, fine.Y0))); A = g.F.im['F'][j0:j1, i0:i1]; m = smoothstep(.40, .60, A[..., 1] / np.maximum(A[..., 0], .05)) * smoothstep(.34, .50, A[..., 0]) * (A.min(-1) < .62); m = smoothstep(.30, .62, gauss(m.astype(F32), 1.6))
    yy, xx = np.mgrid[:m.shape[0], :m.shape[1]].astype(F32); ax, ay = xx / K + box[0] + .125, yy / K + box[2] + .125; m[ax < np.interp(ay, [480, 490, 500, 510, 520, 530], [422.6, 421.2, 418.8, 417.2, 415.6, 414.4])] = 0
    for P in CLOSE:
        t = np.linspace(0, 1, len(P)); P = A0(P, float); D = pch(np.concatenate([t[:, None], P], 1), np.linspace(0, 1, 160)); dd = np.sqrt(((ax[..., None] - D[:, 0]) ** 2 + (ay[..., None] - D[:, 1]) ** 2).min(-1)); m = np.maximum(m, smoothstep(1.2, .75, dd))
    for e in (m, m[::-1], m.T, m.T[::-1]): e[:4] = 0
    W = rgb(col); rd = 31.0; T = A0([(s[0][1], g.X(s[0][0]) - cx, s[2]) for s in ST], float); print('CLOUD', round(float(m.mean()), 3))

    def f(ctx, cur):
        x, d, y = R.art(ctx.pos); k = np.where((np.abs(y - y0) < 40) & (ctx.nrm[:, 0] * np.sign(x - cx) > -.2))[0]; o = cur.copy()
        if not len(k): return o
        xo, dc = np.interp(y[k], T[:, 0], T[:, 1]), np.interp(y[k], T[:, 0], T[:, 2]); a = np.arctan2(d[k] - dc, np.maximum(rd - xo + np.abs(x[k] - cx), 1.0)) * rd / sc + c0[0]; b = (y[k] - y0) / sc + c0[1]; u, v = (a - box[0]) * K, (b - box[2]) * K; q = (u > 1) & (v > 1) & (u < m.shape[1] - 2) & (v < m.shape[0] - 2); k, u, v = k[q], u[q], v[q]
        t = bil(m[..., None].astype(F32), u - .5, v - .5)[:, :1]; o[k] = (o[k] * (1 - t) + W * t).astype(F32); return o
    return f


def build():
    g = Fit('Fest'); c, F, T_, R, cx, X, q = g.c, g.F, g.T, g.R, g.cx, g.X, g.q; side = lambda x, d, y: d
    RD, DR, GO, GD, CF, BK, DB, WH = '#aa3335', '#7e2227', '#ddab6e', '#b07f3f', '#c04a4c', '#2d2d2a', '#1c1c1a', '#f1f0ee'
    T = [(234, 36, 20, 35, 2.0), (242, 50, 24, 42.8, 2.0), (247, 70, 27, 48.3, 2.0), (252, 82, 30, 50, 2.0), (260, 89, 35, 53, 2.1), (272, 88, 41, 56, 2.2), (286, 86, 46, 58, 2.3), (305, 84, 51, 59.5, 2.35), (330, 85.5, 56, 60, 2.35), (360, 86, 60, 60, 2.35), (390, 86.5, 62, 59, 2.35), (420, 87, 63, 58, 2.35), (450, 88.5, 64, 58, 2.35), (480, 92, 65, 59, 2.35), (510, 98, 66, 60, 2.35), (540, 101, 66, 61, 2.35), (565, 102, 66, 61, 2.35)]
    tilt = lambda d, y: pch([(-60, -2), (-25, 0), (0, 4), (16, 10), (32, 15), (50, 17)], d, 1) * smoothstep(296, 246, y)
    g.top(T); c.yoke(286, chest=34)
    NO = (SKIN, '#e9b292', BK, WH)
    FY = (262, 303, 359, 414, 469)
    MJ = [('F', [(cx - 14, 244), (cx + 14, 244), (cx + 14, 568), (cx - 14, 568)])] + [('F', [(cx - 32, y - 9), (cx + 32, y - 9), (cx + 32, y + 9), (cx - 32, y + 9)]) for y in FY]
    lite = lambda x, d, y, n, out: out * (1 - .2 * smoothstep(.68, .76, out[:, 0]) * smoothstep(.55, .38, out[:, 1]))[:, None]
    MJ += [('F', [(X(480), y - 9), (X(543), y - 9), (X(543), y + 9.5), (X(480), y + 9.5)]) for y in (253, 307.8, 363, 418.6, 474.2)] + [(v, [(300, 549), (720, 549), (720, 600), (300, 600)]) for v in 'FBS'] + [('F', [(400, 294), (431.5, 294), (431.5, 395), (428, 440), (400, 440)]), ('F', [(630, 294), (592, 294), (592, 395), (597, 440), (630, 440)])] + [(v, [(548, 438), (603, 438), (603, 459), (548, 459)]) for v in 'FB'] + [('S', [(x_ - 5, y - 10), (640, y - 10), (640, y + 10), (x_ - 5, y + 10)]) for x_, y in ((521.6, 252), (544, 306), (552, 361), (556, 418), (559, 474))] + [('S', [(524, 236), (545, 285), (559, 345), (566, 415), (567, 570), (660, 570), (660, 236)])]; J = F.pic(RD, DR, GO, GD, parts=('jacket',), no=(SKIN, '#e9b292', WH, '#a09a98'), tol=.30, edge=2.8, mask=MJ, hi=(.14, .30))
    F.coat('jacket', T, J, 235.5, 565, rows=46, n=66, tilt=tilt, under=False)
    # 两侧的衩：一条深色细缝、两边各一条细金线
    out = lambda ctx: ctx.nrm[:, 0] * np.sign(R.art(ctx.pos)[0] - cx) > .3; sx = cx - 12.0
    def under(ctx, cur):
        x, d, y = R.art(ctx.pos); e = np.interp(y, [286, 400, 426], [79.8, 80.2, 84.0]); t = (smoothstep(-.4, .5, np.abs(x - cx) - e) * smoothstep(290, 297, y) * smoothstep(432, 420, y) * (ctx.nrm[:, 1] < .12))[:, None]; return (cur * (1 - t) + rgb('#952c2f') * t).astype(F32)   # 胳膊底下：原画里是胳膊的描边，盖成素色
    J.layers += [under, R.area('F', [(cx - 1.5, 487), (cx + 1.5, 487), (cx + 13, 575), (cx - 13, 575)], DB, smooth=False), R.area('S', [(sx - .4, 521), (sx + .4, 521), (sx + 2.6, 572), (sx - 2.6, 572)], DB, smooth=False, when=out)] + [R.line('S', [(sx + k * .9, 519), (sx + k * 2.2, 534), (sx + k * 3.9, 572)], GO, 2.0, taper=0, when=out) for k in (1, -1)]
    # 立领：一圈跟着领口斜度的小圆筒，顶上一圈金边
    def ring(y, rx, rd, dc, a0=0.0, n=57):
        a = np.linspace(a0, 2 * np.pi - a0, n); a = a - .55 * np.sin(a); cs, sn = sup(a, 2.2); P = np.stack([cx + rx * sn, dc + rd * cs, np.full(n, float(y))], 1); return P
    def stand(name, rows, mat, **k):
        rr = []
        for kk, rx, rd, dc, yb, yt in rows:
            P = ring(0, rx, rd, dc); yt_ = yt + .17 * (P[:, 1] + 8) + 15 * np.exp(-((P[:, 0] - cx) / 8.5) ** 2) * (P[:, 1] > 0); P[:, 2] = (1 - kk) * (yb + tilt(P[:, 1], np.full(len(P), yb))) + kk * yt_; rr.append(P)
        return F.add(R.loft(name, rr, mat, closed=False, line=.5), 'chest')
    CO = c.flat(RD, shade=.22); CI = c.flat(DR, shade=.22)
    st = [(0, 51.5, 37.2, -9.8, 246, 231), (.3, 44.5, 35, -9.5, 246, 231), (.65, 40, 33, -9, 246, 231), (1, 37, 31.5, -8.5, 246, 231)]
    stand('collar', st, CO)
    stand('collar_in', [(1, 34.5, 29, -8.5, 246, 231), (.65, 37.5, 30.5, -9, 246, 231), (.3, 42, 32.5, -9.5, 246, 231), (0, 48, 35, -10, 246, 231)], CI)
    stand('piping', [(1.0, 37.8, 32.3, -8.5, 246, 230.2), (1.0, 37.9, 32.4, -8.5, 246, 233.4), (1.0, 34.0, 28.6, -8.5, 246, 233.4), (1.0, 34.0, 28.6, -8.5, 246, 230.2), (1.0, 37.8, 32.3, -8.5, 246, 230.2)], c.flat(GO, shade=.2))
    # 前襟金边
    F._bvh = {}
    TA = A0(T)
    def surf(xo, yn, up=1.0):
        w, f, b_, qq = (float(np.interp(yn, TA[:, 0], TA[:, k])) for k in (1, 2, 3, 4)); sr = min(abs(xo) / w, .98); d = f * (1 - sr ** qq) ** (1 / qq)
        return (cx + xo, d + up, yn + float(tilt(np.array([d]), np.array([yn]))[0]))
    def edge(name, xo, y0, y1, w, col=GO, th=1.6, up=1.0, k=24):
        P = [surf(xo(y), y, up) for y in np.linspace(y0, y1, k)]
        F.strip(name, P, w, th, c.flat(col, *([R.line('F', [(cx, 240), (cx, 486)], '#5a3a1a', 1.1, taper=0, smooth=False)] if name == 'mid' else []), shade=.2), 'torso', out=(0, 1, 0), n=40, both=False, sec=6, line=.35)
    sp = lambda y: float(np.interp(y, [485, 500, 520, 540, 566], [2.4, 5, 7.5, 10, 13.5]))
    edge('mid', lambda y: 0.0, 247.5, 487, 9.6); edge('trimL', lambda y: -sp(y), 484, 566, 4.8, k=12); edge('trimR', lambda y: sp(y), 484, 566, 4.8, k=12)
    F.patch('gap', [(cx - 1.5, 488), (cx + 1.5, 488), (cx + 12.5, 564.4), (cx - 12.5, 564.4)], 1.0, ('jacket',), c.flat(DB, shade=.2), 'torso', both=False, rnd=.5, line=.3)
    # 立领前面的金边：两头在中间碰上，一直接到门襟
    def cpar(kk): return [float(np.interp(kk, [r[0] for r in st], [r[i] for r in st])) for i in (1, 2, 3)]
    PP = []
    for kk in np.linspace(0, .97, 9): rx, rd, dc = cpar(kk); dd = dc + rd + .9; PP.append((cx, dd, (1 - kk) * (246 + float(tilt(np.array([dd]), np.array([246.0]))[0])) + kk * (231 + .17 * (dd + 8) + 15)))
    F.strip('collar_edge', PP, 9.0, 1.4, c.flat(GO, R.line('F', [(cx, 230), (cx, 270)], '#5a3a1a', 1.1, taper=0, smooth=False), shade=.2), 'chest', out=(0, 1, 0), n=16, both=False, sec=6, line=.3)
    # 盘扣：细一点，两头小圆结、中间扣结
    F._bvh = {}
    for i, y in enumerate(FY):
        F.patch(f'frog{i}', q([(481, y - 2.4), (508, y - 2.7), (535, y - 2.4), (535, y + 2.4), (508, y + 2.7), (481, y + 2.4)]), 1.8, ('jacket', 'collar'), c.flat(GO, shade=.28), 'torso', both=False, rnd=2.0, line=.35)
    F._bvh = {}
    for i, y in enumerate(FY):
        g.button(f'knot{i}', X(509), y, ('jacket', 'collar', f'frog{i}'), r=4.4, t=2.6, col=GO, dark=GD)
        g.button(f'tipL{i}', X(481.5), y, ('jacket', 'collar', f'frog{i}'), r=3.0, t=2.2, col=GO, dark=GD, both=False)
        g.button(f'tipR{i}', X(535), y, ('jacket', 'collar', f'frog{i}'), r=3.0, t=2.2, col=GO, dark=GD, both=False)
    # 袖子和翻上去的袖口
    # 袖子：平色 + 画的褶子 + 两朵整的祥云（从侧面图上描下来，绕着袖子贴）
    sh = lambda v, P, al=.85: R.area(v, [(X(a_), b_) for a_, b_ in P], DR, both=True, alpha=al, soft=.7); li = lambda v, P: R.line(v, [(X(a_), b_) for a_, b_ in P], '#5a1518', 1.1, both=True, taper=.75, alpha=.85)
    inn = lambda ctx, cur: cur + (rgb(DR) - cur) * (smoothstep(-.30, -.62, ctx.nrm[:, 0] * np.sign(R.art(ctx.pos)[0] - cx)) * .6)[:, None]
    SV = c.flat(RD, inn, sh('F', [(604, 338), (611, 360), (616, 384), (611, 402), (607, 380), (603, 358)]), sh('F', [(612, 412), (624, 404), (640, 386), (634, 404), (622, 418), (612, 426)]), li('F', [(608, 306), (613, 332), (621, 352)]), li('F', [(618, 436), (630, 430), (641, 421)]),
                sh('B', [(606, 346), (612, 372), (611, 398), (606, 384), (603, 362)]), sh('B', [(611, 408), (626, 418), (644, 418), (632, 428), (618, 430), (611, 424)]), li('B', [(611, 300), (615, 326), (624, 344)]), shade=.24)
    ST = [((590, 253), (584, 300), -14, 20), ((607, 256), (586, 314), -16, 26), ((618, 264), (588, 328), -17.5, 31), ((621, 272), (590, 338), -18, 32.5), ((621, 279), (591, 346), -18, 33), ((628, 297), (592.5, 359), -18, 32.5), ((636, 318), (594, 374), -18, 31.5), ((642, 341), (596.5, 389), -18, 31), ((650, 363), (600, 404), -17, 31), ((658, 383), (604, 417), -15.5, 31), ((665, 399), (607.5, 428), -14, 31.5), ((671, 416), (611, 441), -12, 31), ((675, 440), (614, 462), -11, 29), ((677.5, 474), (620, 490), -9.5, 28.4), ((679, 488), (621.5, 503), -9.2, 28.4)]
    F.tube('sleeve', g.S(ST), SV, 'sleeve', n=34, rows=40, cap0=True); SV.layers += [cloud(g, ST, y_, (448, 511), (402, 493, 479, 541), '#e0aa6c') for y_ in (322, 450)]
    CS = [((676, 478), (620, 492), -9, 29), ((684, 484), (620, 499), -9, 33.5), ((688, 502), (622, 520), -9, 34.5), ((685, 530), (624, 544), -9, 34), ((675, 542), (628, 550), -9, 31), ((668, 538), (631, 544), -9, 26)]
    F.tube('cuff', g.S(CS), c.flat('#bd4749', shade=.3), 'arm', n=34, rows=22)
    F.tube('cuffline', g.S([((685, 483), (619.5, 498), -9, 33.9), ((685, 486.2), (619.5, 501.2), -9, 33.9)]), c.flat('#7a2227', shade=.25), 'arm', n=34, rows=2)
    g.arm([((662, 440), (619, 455), -7, 22), ((664.5, 462), (621, 472), -5, 21), ((667, 480), (631, 489), -2, 19.5), ((671, 500), (640, 506), 3, 17.5), ((672.3, 515), (648.3, 519), 8.5, 14), ((673, 527), (650, 530), 11.5, 12.2), ((672.5, 535), (653, 537), 12.5, 10)], hand=((662, 12, 526), (676, 18, 604)), s=.98, thin=.94)
    # 黑灯笼裤
    F._bvh = {}
    PT = F.pic(BK, DB, parts=('pelvis', 'leg'), tol=.3, no=(RD, DR, GO, SKIN, WH), side=side, edge=2.4)
    LR = c.leg_rows(590, 868, [590, 606, 630, 656, 682, 708, 734, 760, 786, 810, 830, 846, 858, 868]); print('LEG', [tuple(round(float(v), 1) for v in r) for r in LR])
    LR += [(876, 575.5, 33, -24.5, 35, 35), (884, 576, 27, -28, 28.5, 29), (894, 576, 24.5, -29.5, 26, 26.5), (901, 576, 24.2, -30, 25.8, 26.2)]
    F.pants(PT, [(520, 88, 60, 53, 2.35), (540, 93, 61, 56, 2.35), (556, 96, 61, 59, 2.35), (574, 99, 61, 62, 2.35)], LR, 578, end=4)
    # 白袜和黑布鞋
    cloth(g, (X(585.5), -8.5), 24, -62, 80)
    for p in c.P.parts:
        if p.name.startswith(('sock', 'cuff', 'mid', 'trim', 'collar_edge', 'piping', 'sleeve', 'collar', 'yoke')): p.clean = True
    return g.done()
