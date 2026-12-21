# 妈妈：中分齐肩卷发（耳朵露出来、耳前各垂一绺）、橙色毛衣卷着袖子、米色围裙（胸口绣花口袋、肚子上大口袋、后腰蝴蝶结）、酒红九分裤、棕色浅口鞋。照原画三面图 + 高清重画图搭，「最细」那一档
#   给别人抄的：rim()（圆领口那一圈罗纹，顺着衣服面往外量，肩膀上不会变宽）、panel()（包住前面和两边、后面敞开的围裙）、neckstrap()（挂脖子的带子）、stitch()（虚线缝线）、ribs()（罗纹）
import math
import os
import numpy as np
from kit.cast import *
from kit import school
from kit.fine import pch, sup
from kit.base import F32, Skin, rgb, smoothstep
from kit.figure import resample
from kit.locks import Hair
from people.fit_champ import limp
from people.scientist import G

SW, SWD, SWL, AP, APD, APL, PT, PTD, SKIN = '#ee9f5c', '#c87443', '#a9612f', '#f5e6c6', '#d4b89b', '#8d7258', '#855465', '#633848', '#fcd9bb'


def near(P, x, y):
    """到折线的 (距离, 走了多远)"""
    P = A0(P, float); best = np.full(len(x), 1e9); s = np.zeros(len(x)); L0 = 0.0
    for a, b in zip(P[:-1], P[1:]):
        e = b - a; L = math.hypot(*e); t = np.clip(((x - a[0]) * e[0] + (y - a[1]) * e[1]) / (L * L + 1e-9), 0, 1); q = np.hypot(x - a[0] - e[0] * t, y - a[1] - e[1] * t); k = q < best; best[k] = q[k]; s[k] = L0 + t[k] * L; L0 += L
    return best, s


def stitch(g, P, col=APL, w=.75, on=5.0, off=3.8, alpha=.9):
    """正面图上的一条虚线缝线。P [(原画 x, y)…]"""
    R = g.R; P = [(g.X(a), b) for a, b in P]; C = rgb(col)
    def f(ctx, cur): x, d, y = R.art(ctx.pos); q, s = near(P, x, y); m = (smoothstep(w + .35, w - .35, q) * ((s % (on + off)) < on) * (ctx.nrm[:, 1] < -.1) * alpha)[:, None]; return (cur * (1 - m) + C * m).astype(F32)
    return f


def ribs(n, col, lo=SWL, w=.10, v0=.16, v1=.86, shade=.22, dark=None, lean=0.0):
    """罗纹：一道道短竖线。n 一圈几道；w 线多宽（占一道的几成）；v0 / v1 从哪画到哪（0..1，沿着料子的宽）；dark = 上下边上暗多少"""
    C, D = rgb(col), rgb(lo)
    def f(ctx, cur):
        v, t = ctx.uv[:, 0], ctx.uv[:, 1]; q = np.abs(((t * n + lean * v) % 1) - .5); m = smoothstep(w, w * .45, q) * smoothstep(v0 - .05, v0 + .05, v) * smoothstep(v1 + .05, v1 - .05, v) * .85; e = (smoothstep(.5, .0, q) * .10)[:, None]; o = cur * (1 - e) + D * e
        return (o * (1 - m[:, None]) + D * m[:, None]).astype(F32)
    return Skin(C, f, shade=shade)


def rim(g, mat, y0, tilt, prof, n=60, name='neckband', mode='chest', reach=40.0):
    """领口那一圈：prof [(顺着衣服面离领口多远, 往外多高)…]。每个方向都沿着衣服面量，所以前后、肩膀上一样宽"""
    T_ = g.T; a = np.linspace(0, 2 * np.pi, n, endpoint=False); ys = np.linspace(y0, y0 + reach, 81); S = np.stack([T_.wrap(np.full(n, v), a, 0) for v in ys]); S[..., 2] = ys[:, None] + tilt(S[..., 1].ravel(), np.repeat(ys, n)).reshape(len(ys), n)
    L = np.concatenate([np.zeros((1, n)), np.cumsum(np.linalg.norm(np.diff(S, axis=0), axis=2), axis=0)]); ts = np.gradient(S, axis=0); ta = np.roll(S, -1, 1) - np.roll(S, 1, 1); N = np.cross(ts, ta); N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9); N *= np.sign((N * (S - [g.cx, 0, 400])).sum(-1, keepdims=True)); rr = []
    for s, up in prof: rr.append(A0([[np.interp(max(s, 0), L[:, j], S[:, j, k]) + np.interp(max(s, 0), L[:, j], N[:, j, k]) * up for k in range(3)] - (S[4, j] - S[0, j]) / np.linalg.norm(S[4, j] - S[0, j]) * max(-s, 0) for j in range(n)]))
    return g.F.add(g.R.loft(name, rr, mat, line=.45), mode)


def panel(g, name, T, edge, ys, mat, lining, tilt=None, th=2.6, n=58, mode='coat', inner=20):
    """围裙：包住前面和两边，后面敞开。T [(y, 半宽, 前, 后, 方圆)…] 外皮的形状；edge [(y, 边在哪个 d)…]；外面一层 + 里子一层"""
    R, cx = g.R, g.cx; rr = []; LC = rgb(lining); tilt = tilt or (lambda d, y: 0 * d)

    def ring(y):
        w, f, b, q = pch(T, y)[0]; e = float(pch(edge, y, 1)[0]); a1 = math.acos(min(e / f, 1) ** (q / 2)) if e >= 0 else math.pi - math.acos(min(-e / b, 1) ** (q / 2)); a = np.linspace(-a1, a1, 721); cs, sn = sup(a, q); P = resample(np.stack([cx + w * sn, np.where(cs >= 0, f, b) * cs, np.full(721, float(y))], 1), n)
        t = np.gradient(P, axis=0); N = np.stack([-t[:, 1], t[:, 0], 0 * t[:, 0]], 1); N /= np.linalg.norm(N, axis=1, keepdims=True); N *= np.sign((N * (P - [cx, 0, 0])).sum(1).mean()); P[:, 2] += tilt(P[:, 1], y); return P, N
    for y in ys:
        P, N = ring(y); t0, t1 = P[0] - P[1], P[-1] - P[-2]; t0, t1 = t0 / np.linalg.norm(t0), t1 / np.linalg.norm(t1); rr.append(np.vstack([P[0] - N[0] * th, P[0] - N[0] * th * .4 + t0 * .7, P, P[-1] - N[-1] * th * .4 + t1 * .7, P[-1] - N[-1] * th]))
    no = len(rr)
    for y in np.linspace(ys[-1], ys[0], inner): P, N = ring(y); Q = P - N * th + [0, 0, -1.0 * (y == ys[-1]) + 1.0 * (y == ys[0])]; rr.append(np.vstack([Q[0], Q[0], Q, Q[-1], Q[-1]]))
    box = {}; mat.layers.append(lambda ctx, cur: np.where((ctx.uv[:, 0] > box['u'])[:, None], LC, cur).astype(F32)); p = R.loft(name, rr, mat, closed=False, line=.5); k = len(rr[0]); box['u'] = float(np.asarray(p.uv)[(no - 1) * k][0] + np.asarray(p.uv)[no * k][0]) / 2
    v, n_ = np.asarray(p.v), np.asarray(p.n); i = np.arange(no // 2 * k, no // 2 * k + k); c = R.P(A0([[cx, 0, float(ys[no // 2])]]))[0]
    if np.sum((v[i] - c)[:, :2] * n_[i][:, :2]) < 0: p.f = np.asarray(p.f)[:, ::-1]; p.n = -n_
    return g.F.add(p, mode)


def neckstrap(g, P, w, th, mat, on, lift=2.0, name='neckstrap', mode='chest', glue=8, n=64):
    """挂脖子的带子：P 从胸片的角往上、翻过肩膀、到脖子后面正中（只写画面右边）[(离中线, d, y, 朝外的方向)…]。前 glue 个点吸到衣服面上（离开 lift），后面的照写"""
    from mathutils import Vector
    g.F._bvh = {}; B = g.F.bvh(on); R = g.R; Q, O = [], []
    for i, (x, d, y, o) in enumerate(P):
        p = A0([g.cx + x, d, y], float); o = A0(o, float); o /= np.linalg.norm(o)
        if i < glue:
            h = B.find_nearest(Vector(R.P(p))); q = A0([float(v[0]) for v in R.art(np.asarray(h[0])[None])]); m = A0([h[1][0], -h[1][1], -h[1][2]]); m = m if m @ o > 0 else -m; m = m * .5 + o * .5; m /= np.linalg.norm(m); p, o = q + m * (lift if i else .4), m
        Q.append(p); O.append(o)
    Q, O = A0(Q), A0(O); Q2, O2 = Q[:-1][::-1] * [-1, 1, 1] + [2 * g.cx, 0, 0], O[:-1][::-1] * [-1, 1, 1]
    return g.F.strip(name, [tuple(p) for p in np.vstack([Q, Q2])], w, th, mat, mode, out=[tuple(o) for o in np.vstack([O, O2])], n=n, both=True, sec=8, line=.5)      # 里面那面也画：正面从带子和脖子中间看得到绕到后面那段


def build():
    c = Cast('mom', tex=int(os.environ.get('ECHO_TEX', 2048)), side=514); c.skin('#ffe2c8', '#e6ab90')
    c.body(chin=214, eye=146.9, hw=47, sh=(594, -8, 270), el=(633, -3, 404), wr=(682, 26, 521), tip=(716, 34, 592), hip=(557, 572), knee=(559, 742), ankle=(553, -10, 905), waist=432, crotch=583, nb=230, rarm=26, rleg=40)
    c.opt['contact'].update(cast=10.0, band=2.6, ink=1.8, cover=8.0)
    g = G(c); F, T_, R, cx, X, q = g.F, g.T, g.R, g.cx, g.X, g.q; side = lambda x, d, y: d; print('CX', cx, 'hd', c.hd)
    head(c, F, T_, X, q)
    # ---------- 毛衣 ----------
    T = [(231, 44, 38, 43, 2.0), (236, 57, 40.5, 46.5, 2.0), (243, 75, 43.5, 50.5, 2.0), (250, 90, 47, 54, 2.0), (258, 97, 50.5, 56.5, 2.0), (268, 97, 55, 59.5, 2.0), (282, 90, 61.5, 62.5, 2.0), (300, 81, 71, 64.5, 2.0), (320, 79, 81, 64, 2.0), (340, 77.5, 85.5, 61, 2.05), (360, 76, 83.5, 57, 2.1), (380, 73.5, 78.5, 53.5, 2.15), (396, 73, 74, 53, 2.2), (412, 75.5, 75.5, 56.5, 2.2), (424, 72.5, 74, 53, 2.2), (432, 71, 71, 49.8, 2.2), (440, 73, 71, 52, 2.2), (455, 79, 74, 58.5, 2.2), (475, 86, 76, 65.5, 2.2), (495, 91.5, 77.5, 70.5, 2.2), (512, 95, 78, 71.5, 2.2), (526, 97, 78, 70.5, 2.2), (540, 97.5, 77, 69.5, 2.2)]
    tilt = lambda d, y: pch([(-46, -5), (-20, -2), (0, 1), (20, 10), (40, 20)], d, 1) * smoothstep(305, 231, y); hemt = lambda d, y: pch([(-70, -3), (0, 0), (78, 4)], d, 1)
    c.T = [tuple(r) for r in np.concatenate([np.linspace(231, 540, 110)[:, None], pch(T, np.linspace(231, 540, 110))], 1)]; c._fit = True; c.neck(r=21.5, to=268, chest=46, up=40)       # 脖子根粗一点：正面从带子和脖子中间看不进领口里
    SM = F.pic(SW, SWD, SWL, '#b87040', parts=('sweater',), tol=.15, side=side, no=(AP, APD, SKIN, PT), edge=2.6, mask=[('B', [(440, 420), (583, 420), (583, 446), (440, 446)]), ('B', [(460, 440), (563, 440), (563, 520), (460, 520)]), ('F', [(X(450), 225), (X(575), 225), (X(575), 270), (X(450), 270)]), ('B', [(440, 215), (583, 215), (583, 246), (440, 246)])])
    F.coat('sweater', T, SM, 231, 516, rows=40, n=60, tilt=lambda d, y: tilt(d, y) + hemt(d, y) * smoothstep(440, 512, y), under=False)
    rim(g, ribs(27, SW), 231, tilt, [(14.5, .5), (14.0, 2.2), (11.5, 3.0), (2.5, 2.8), (-.4, 1.6), (-.8, -1.0), (3.0, -4.0)])
    # 领口两边、后面和脖子之间补一圈皮（kit 的脖子下段只有前面一片，两边是空的：正面从带子两边看进去是深色的洞，从上往下能看穿）
    nl = lambda d: 231 + tilt(d, 231.0); th_ = np.radians(np.linspace(50, 310, 40))
    rg_ = lambda rx, rd, dc, y: (lambda x, d: np.stack([x, d, y(d)], 1))(cx + rx * np.sin(th_), dc + rd * np.cos(th_))
    F.add(R.loft('neckfill', [rg_(20.5 + 20.5 * t, 20.5 + 18.5 * t, -4 + 1.5 * t, lambda d, t=t: 219 + (nl(d) + 1.2 - 219) * t + 2.5 * np.sin(np.pi * t)) for t in np.linspace(0, 1, 7)], c.flat(SKIN, R.band('y', 222, 234, '#e9b79b', soft=4, alpha=.6), shade=.2), closed=False, out=(0, 0, -1), line=0, dense=2.5), 'chest')          # 圈数少、太窄的话贴图那块只有几个像素高，2048 烘出来边上会混进别的颜色
    g.band(ribs(47, SW, w=.085), 510, hemt, [(-1, .4), (0, 1.9), (3, 2.6), (13, 2.8), (24, 2.7), (27, 1.6), (27.6, -.4), (25, -4)], n=72, name='hemband', mode='torso')
    ST = [((583, 243), (580, 296), -9, 22), ((597, 248.5), (583, 312), -9, 31), ((606, 256), (585, 328), -9, 35.5), ((613, 266), (587, 342), -9, 37), ((619.5, 278), (589, 354), -8.5, 37.5), ((625, 292), (590.5, 364), -8.5, 37), ((630, 307), (591.5, 372), -8.5, 36), ((635, 323), (592.5, 380), -8.5, 35.5), ((641, 340), (594, 388), -8.5, 36), ((648, 354), (596, 395), -8, 36.5), ((653.5, 368), (598.5, 402), -7, 37), ((654.5, 381), (600.5, 409), -5, 37.5), ((661, 389.5), (601.5, 416), -3, 39.5), ((666, 399), (601.5, 424), -2, 40), ((666, 407), (604, 431), -1, 38), ((663, 413), (610, 437), 0, 34)]
    F.tube('sleeve', g.S(ST), F.pic(SW, SWD, SWL, '#b87040', parts=('sleeve',), tol=.15, side=side, no=(AP, APD, SKIN), edge=2.6), 'sleeve', n=36, rows=42, cap0=True)
    F.tube('cuff', g.S([((661, 411), (613, 436), 0, 30), ((666, 414), (612, 439.5), 1, 34), ((670, 423), (615, 447), 3, 34), ((673, 433), (619, 455), 5.5, 33), ((673.5, 440), (623.5, 461.5), 8, 31.2), ((671, 446), (629, 464), 9.5, 28), ((664, 445.5), (634.5, 460), 10, 22), ((660, 440), (636, 454), 9, 19)]), ribs(19, SW, v0=.14, v1=.62, w=.10, shade=.26), 'arm', n=36, rows=18)
    g.arm([((667.5, 441), (629, 455), 10, 21), ((672, 455), (636, 468), 13, 21), ((677, 470), (644, 481), 16.5, 20), ((682, 485), (652, 494), 20, 18.5), ((688, 500), (660, 507), 23, 17), ((693, 512), (666, 517), 25, 15.2), ((697, 522), (667, 526), 26.5, 13.8), ((699, 530), (669, 533), 27.5, 11)], hand=((682, 26.5, 521), (716, 34, 592)), side=lambda x, d, y: d + np.interp(y, [485, 510, 526], [0, 3.5, 6.5]), s=.93, thin=.9)
    # ---------- 九分裤、光脚踝、浅口鞋 ----------
    dn = lambda y: np.interp(y, [690, 740, 800, 866], [0, 3, 8, 13]); sd = lambda x, d, y: (d, y + dn(y)); L_ = lambda v, P, w=1.1, col='#4a2733', **k: R.line(v, [(X(a) if v == 'F' else a, b) for a, b in P], col, w, **k)
    PM = F.pic(PT, PTD, tol=.16, side=sd, parts=('pelvis', 'leg'), no=(SW, AP, APD, SKIN, '#e0a589'), edge=2.6, mask=[('B', [(470, 440), (553, 440), (553, 565), (470, 565)]), ('S', [(518, 520), (620, 520), (620, 690), (518, 690)]), ('S', [(490, 838), (516, 838), (516, 890), (490, 890)])]); PM.layers += [L_('S', [(503.5, 832), (502.5, 852), (502.6, 866)], 1.5, taper=.2)]
    LR = [(y, X(x), w, d, f, b) for y, x, w, d, f, b in [(598, 563.5, 47.5, 2, 59, 56.5), (620, 563, 46, 2, 56.5, 54), (640, 562.2, 44.2, 2.5, 53.5, 51.5), (660, 561, 42, 3, 51.5, 49.5), (680, 559.2, 38.8, 3, 50, 48), (700, 558.8, 35.8, 4, 47, 45.5), (715, 558.9, 34.9, 2.5, 46, 45.5), (730, 559, 34, -.5, 44, 44.5), (745, 558.9, 32.8, -3, 42.5, 42.3), (760, 559.3, 33.5, -7, 41.8, 42.2), (775, 559.1, 34, -9.8, 41.8, 42), (790, 558.6, 33.6, -10.6, 41.5, 41.7), (805, 558.2, 32.2, -10.6, 40.5, 40.5), (820, 557.6, 30.8, -10.7, 39, 39), (835, 556.9, 29.9, -10.9, 38, 38), (848, 556.6, 29.5, -11.1, 37.8, 37.8), (858, 556.5, 29.3, -11.2, 38, 38), (865, 556.5, 29.2, -11.4, 38.2, 38.2)]]
    F.pants(PM, [(500, 88, 70, 64, 2.3), (516, 91, 71, 65.5, 2.3), (530, 94.5, 71.5, 66.5, 2.3), (540, 98.5, 71, 66.3, 2.3), (550, 101.3, 70, 65, 2.3), (562, 102, 67, 62, 2.3), (576, 100.5, 63.5, 58.5, 2.3)], LR, 584, end=4.0, sag=(838, 6))
    # 裤脚一圈薄翻边（照 fit_farm.py 的 turnup：一节管子从裤子面上鼓出来 1.2、包过裤口、再折回里面；前面比后面高 3 = 跟着裤口的斜）
    F.tube('turnup', g.S([((556.5 + w, y), (556.5 - w, y), -11.3, h, 3) for y, w, h in ((853, 29.3, 37.9), (854.2, 30.5, 39.1), (860, 30.7, 39.3), (866, 30.6, 39.2), (868.6, 30.2, 38.8), (869.3, 29.2, 37.8), (867.5, 28.3, 36.9))]), c.flat(PT, R.band('y', 858, 874, PTD, soft=5, alpha=.3), shade=.24), 'pants', n=32, rows=9)
    an = np.linspace(0, 2 * np.pi, 31)[:-1]; cs, sn = sup(an, 2.1); SH = [(846, 556.5, 18, -10.5, 23), (862, 555.7, 17.6, -10, 22), (876, 554.8, 16.4, -9.8, 21), (890, 553.6, 15.6, -9.6, 20), (902, 552.8, 15.6, -9.4, 19.8), (912, 553.2, 16.6, -9, 20.2), (922, 553.8, 17.6, -8, 21.5), (934, 554.5, 17.4, -7, 22), (946, 555, 16, -7, 20)]
    F.add(R.loft('shin', [np.stack([X(a) + w * sn, d + h * cs, np.full(30, float(y))], 1) for y, a, w, d, h in SH], c.flat(SKIN, R.band('y', 0, 877, '#dfa58f', soft=1.0, wave=lambda x, d, y: -((x - X(555)) / 18) ** 2 * 3), R.area('F', [(X(535), 870), (X(541), 884), (X(541), 915), (X(546), 940), (X(530), 940), (X(530), 870)], '#e8b397', both=True, alpha=.8), R.line('S', [(496, 898), (493, 908), (497, 918)], '#b5806a', 1.5, both=True), shade=.2), cap0=True, cap1=True, line=.5), 'pants', both=True)
    school.loafer(T_, (X(554), -9.5), 24, -42, 90, yb=980, col='#a16b4a', dark='#74483a', sole='#5f4438', hi='#d6ab89', h=10.5, top=52, vy=45, seam=False, dip=13, line='#3f2419')
    # ---------- 围裙 ----------
    TA = [(291, 85, 68, 66, 2.0), (300, 84, 75, 67, 2.0), (320, 82, 85.5, 67, 2.0), (340, 80.5, 90, 64, 2.05), (360, 79, 88, 60.5, 2.1), (380, 76.8, 83, 57, 2.15), (396, 76.5, 78.5, 57, 2.2), (412, 79.2, 80, 60.5, 2.2), (424, 76.5, 78.5, 57, 2.2), (432, 75.8, 75.5, 54.5, 2.2), (440, 79.5, 76, 58, 2.2), (455, 85, 78.5, 63, 2.2), (475, 92, 80.5, 70, 2.2), (500, 99, 82.2, 74, 2.15), (520, 103, 83, 76, 2.15), (540, 106, 84, 78, 2.15), (560, 108.5, 85, 80, 2.1), (580, 110.8, 86, 81, 2.1), (600, 112.6, 87, 82, 2.1), (640, 116, 89.5, 84, 2.1), (680, 118.5, 91, 86, 2.1)]
    ED = [(291, 46), (310, 46.5), (330, 45.5), (345, 43), (360, 38), (372, 30), (382, 18), (390, 6), (397, -6), (405, -14), (416, -20), (428, -23), (441, -23), (452, -17), (465, -11), (480, -8.5), (520, -8), (600, -7.5), (680, -7)]
    ah = lambda d, y: pch([(-10, -8), (40, -1), (90, 3)], d, 1) * smoothstep(540, 680, float(np.max(y)))
    KM = [('F', [(X(466), 318), (X(558), 318), (X(560), 345), (X(558), 384), (X(548), 394), (X(476), 394), (X(466), 384), (X(464), 345)]), ('F', [(X(450), 485), (X(573), 485), (X(575), 560), (X(560), 580), (X(463), 580), (X(448), 560)]), ('S', [(575, 488), (606, 488), (606, 584), (575, 584)]), ('S', [(466, 290), (560, 290), (552, 420), (556, 450), (582, 560), (582, 598), (520, 598), (526, 560), (470, 440)])]
    AM = F.pic(AP, APD, '#e7d3b3', parts=('apron',), views='F', tol=.13, side=side, no=(SW, SKIN, PT), edge=2.8, mask=KM); HEM = lambda d: 680 + ah(d, 680.0)
    AM.layers += [stitch(g, [(453, 301.5), (482, 300.6), (511.5, 300.8), (541, 300.6), (570, 301.5)]), stitch(g, [(570, 302), (576, 320), (580, 342), (581.5, 366), (581.5, 392)]), stitch(g, [(453, 302), (447, 320), (443, 342), (441.5, 366), (441.5, 392)])]
    LN_ = lambda P, w=1.0, **k: L_('F', P, w, '#8a6a4f', **k); AM.layers += [LN_([(466, 430), (480, 434), (497, 436)], taper=.7), LN_([(452, 435), (470, 445), (502, 456)], 1.2, taper=.7), LN_([(568, 424), (548, 431), (517, 435)], taper=.7), LN_([(570, 429), (548, 444), (516, 457)], 1.2, taper=.7), LN_([(450, 444), (455, 462), (460, 484)], .9, taper=.7), LN_([(578, 444), (572, 460), (560, 484)], .9, taper=.7)]

    def hemst(ctx, cur): x, d, y = R.art(ctx.pos); s = np.abs(np.arctan2((x - cx) / 118, d / 90)) * 104; m = (smoothstep(1.1, .4, np.abs(HEM(d) - 8.2 - y)) * ((s % 9.4) < 5.6) * .85)[:, None]; return (cur * (1 - m) + rgb(APL) * m).astype(F32)
    AM.layers.append(hemst); ys = np.unique(np.concatenate([np.linspace(291.5, 400, 18), np.linspace(400, 470, 14), np.linspace(470, 680, 24)])); panel(g, 'apron', TA, ED, ys, AM, '#cbae91', tilt=ah)
    # 胸口绣花口袋、肚子上的大口袋
    F._bvh = {}; K_ = '#75593f'; el = lambda x, y, a, b, r=0.0: [(X(x + a * math.cos(t) * math.cos(r) - b * math.sin(t) * math.sin(r)), y + a * math.cos(t) * math.sin(r) + b * math.sin(t) * math.cos(r)) for t in np.linspace(.2, .2 + 2 * np.pi, 13)]; fl = lambda P, w=1.25, **k: R.line('F', P, K_, w, taper=.05, **k); LF = lambda P: [R.area('F', q(P), '#a8917b', smooth=True, soft=.4), fl(q(P + P[:1]), 1.1)]
    PK = c.flat(AP, R.area('F', q([(466, 356), (490, 359.5), (511.5, 361.5), (534, 359.5), (558, 355), (560, 395), (464, 395)]), APD, soft=.6, smooth=False), shade=.14); WH = '#fdf3dc'
    for a in ((512, 343.6, 3.7, 6.2), (504.6, 347.2, 4.5, 4.1), (519.4, 347.2, 4.5, 4.1), (506, 355.4, 4.6, 3.9), (518, 355.4, 4.6, 3.9)): PK.layers += [R.area('F', el(*a), WH, soft=.4), fl(el(*a))]
    PK.layers += [R.area('F', el(512, 350.6, 2.4, 3.0), K_, soft=.4), fl(q([(512.2, 360.5), (512.4, 369), (512.2, 376.7), (510.4, 382.4)]), 1.4)] + LF([(498.6, 363.2), (506.4, 366), (512.2, 376.7), (503.4, 373.8)]) + LF([(526.6, 364.4), (518.4, 366), (512.4, 376.7), (522.4, 372.4)])
    PK.layers += [stitch(g, P, K_, .6, 3.8, 3.2, .8) for P in ([(474, 330), (511.5, 328.6), (550, 330)], [(551, 332), (551.6, 352), (549.5, 374), (544, 382.5)], [(472.5, 332), (472, 352), (474, 374), (479.5, 382.5)], [(481, 384), (511.5, 385.4), (543, 384)])]
    F.patch('bibpocket', q([(471.5, 323.2), (490, 321.4), (511.5, 320.8), (533, 321.4), (552.5, 323.2), (555, 345), (555, 364), (551.5, 380), (545, 386.6), (533, 389), (511.5, 389.8), (490, 389), (479, 386.6), (472, 380), (468.8, 364), (468.8, 345)]), 1.9, ('apron',), PK, 'coat', both=False, rnd=1.6, bev=1.1, grid=6, line=.42)
    F._bvh = {}; BK = c.flat(AP, R.area('F', q([(556, 510), (550, 540), (536, 574), (546, 574), (556, 545)]), '#e4cfae', alpha=.9, soft=1.2), R.area('F', q([(464, 508), (482, 545), (490, 562), (478, 545)]), '#e9d6b6', alpha=.9, soft=1.2), shade=.14)
    BK.layers += [stitch(g, P, APL) for P in ([(459, 496.5), (484, 499.6), (511.5, 501), (540, 499.6), (564, 496.5)], [(565, 500), (566, 530), (566, 552), (562, 561)], [(458, 500), (457, 530), (457, 552), (461, 561)], [(463, 563.5), (482, 567), (511.5, 568.6), (541, 567), (560, 563.5)])]
    F.patch('bellypocket', q([(455.8, 488.6), (484, 490.6), (511.5, 491.6), (540, 490.6), (567.4, 488.6), (569.4, 520), (570.6, 550), (568.5, 562), (560, 569), (540, 573), (511.5, 574.8), (483, 573), (463, 569), (454.8, 562), (452.6, 550), (453.8, 520)]), 2.6, ('apron',), BK, 'coat', both=False, rnd=2.0, bev=1.4, grid=7.5, line=.45, puff=1.5)
    # 挂脖子的带子、后腰的带子、蝴蝶结
    SM_ = c.flat('#f6e7c9', lambda ctx, cur: (lambda d, y: cur * (1 - (k := (smoothstep(-8, -24, d) * .75)[:, None])) + rgb(APD) * k)(*R.art(ctx.pos)[1:]), shade=.2)
    neckstrap(g, [(53.5, 52, 299, (.4, 1, -.2)), (52.5, 49, 290, (.4, 1, -.3)), (50.5, 45, 275, (.4, 1, -.4)), (47.5, 38, 260, (.4, 1, -.6)), (42, 29, 247, (.45, .9, -.8)), (36.5, 18.5, 236.5, (.45, .9, -.8)), (34, 6, 228, (.6, .7, -1)), (33.3, -.5, 225.3, (.8, .45, -.9)), (32.5, -7, 222.5, (.9, .1, -.7)), (30, -20, 219, (1, -.4, -.4)), (22, -31, 217.2, (.7, -1, -.25)), (11, -38, 216.6, (.3, -1, -.2)), (0, -40, 216.4, (0, -1, -.2))], 12.8, 2.4, SM_, ('sweater', 'neckband', 'neck'), glue=13)          # 绕脖子那段也贴着脖子（不贴的话正面从带子和脖子中间看进去是一块黑）
    a = np.radians(np.linspace(98, 262, 41)); e = np.abs(np.degrees(a) - 180); yc = np.interp(e, [0, 20, 40, 57, 68, 82], [435.7, 434.6, 432, 429, 424, 418]); hh = np.interp(e, [0, 20, 40, 57, 68, 82], [5.0, 6.6, 9.0, 12, 15.5, 20]); up = 2.4; rr = []
    for a_, y_, h_ in zip(a, yc, hh): rr.append(A0([T_.wrap(np.array([y_ + k * h_]), np.array([a_]), u)[0] for k, u in ((-1, -1.5), (-.97, up * .7), (-.86, up), (-.4, up + .5), (.1, up + .6), (.5, up + .4), (.86, up), (.97, up * .7), (1, -1.5))]))
    F.add(R.loft('tie', rr, c.flat('#ecd9b7', lambda ctx, cur: (lambda x, d, y: cur * (1 - (k := (smoothstep(30, 58, np.abs(x - cx)) * .6)[:, None])) + rgb(APD) * k)(*R.art(ctx.pos)), *[R.line('B', [(cx + s * a_, b) for a_, b in P], '#8a6a4f', 1.0, taper=.7) for s in (1, -1) for P in ([(58, 426), (36, 431), (14, 434.5)], [(60, 437), (40, 437.6), (22, 436.6)])], shade=.2), line=.5, cap0=True, cap1=True), 'coat')
    BW = lambda *L: c.flat('#f5e6c8', *L, shade=.22); bl = lambda P, w=1.1: R.line('B', [(cx + s_ * a_, b) for s_ in (1,) for a_, b in P], '#7d5f47', w, both=True, taper=.5)
    far = lambda x, y: np.hypot(np.abs(x - cx) - 4, y - 438)
    c.pillow('bow', q([(514, 433), (519, 430.6), (531, 437), (545, 450), (555, 465), (558, 472), (550, 481), (542, 488), (535, 480), (527, 467), (519.5, 453), (514.5, 444)]), lambda x, y: -(53.5 + far(x, y) * .52), lambda x, y: 3.0 + 4.2 * smoothstep(2, 24, far(x, y)), BW(R.area('B', [(cx + a_, b) for a_, b in ((8, 440), (24, 456), (30, 472), (28, 486), (18, 470), (10, 452))], APD, both=True, alpha=.9, soft=1.0), bl([(8, 438), (19, 450), (27, 465)]), bl([(7, 441), (17, 458), (25, 477), (29, 485)]), bl([(9, 436), (24, 449)], .8)), rnd=9, grid=6.5, mode='coat', both=True)
    c.pillow('bowtail', q([(513, 444), (522, 450), (531, 470), (537, 494), (542, 520), (545, 540), (529.5, 551.5), (527.5, 525), (524, 498), (519, 470), (513.5, 455)]), lambda x, y: -np.interp(y, [444, 460, 480, 505, 530, 552], [57, 65.5, 73, 78.5, 81, 83]), 1.6, BW(R.area('B', [(cx + a_, b) for a_, b in ((2, 446), (12, 452), (22, 478), (24, 492), (12, 476), (4, 458))], APD, both=True, alpha=.9, soft=1.5)), rnd=3, grid=7, mode='coat', both=True, edge=1.3)
    T_.blob('bowknot', (cx, -56, 437.8), (8.4, 6.0, 10.2), BW(R.line('B', [(cx - 2, 431), (cx - 3, 438), (cx - 2, 445)], '#a98d70', .9), R.line('B', [(cx + 3, 431), (cx + 3.6, 438), (cx + 3, 444)], '#a98d70', .9)), 'coat', n=16, line=.45)
    limp(c.P.body)
    for p in c.P.parts: p.clean = True if p.name.startswith('neckfill') else getattr(p, 'clean', False)          # 补的那圈皮不要自动压线（贴着带子、领口，会压出一道道深色毛刺）
    return g.done()


def side_pt(c, u, v):
    """侧面原画（1000 制，和 ear_pts 同一套）上的点 → (d, y)：照高清脸的比例算，和耳朵、脸皮对得上（H.xy('S') 是头发框的比例，会差 10 左右）"""
    fh = c.fh; k = (c.chin - c.eye) / (fh.sc - fh.se); f9 = fh.B.shape[1] / 900
    return c._dtip + (u * .9 * f9 - fh.prof[fh.stip]) * k, c.eye + (v * .9 * f9 - fh.se) * k


def hug(c, P, off, s=1, parts=('face',), step=3.0):
    """侧面量的一串 (d, y) → 贴在脸侧面外 off 的 (x, d, y)：从外面往里打到脸皮再退 off（s = 1 右边、-1 左边）；
    下巴底下脸收得快：每点最多往里收 step，这样一缕是垂下来的，不贴脖子"""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    V, F_, b = [], [], 0
    for p in c.P.parts:
        if p.name in parts: V.append(np.asarray(p.v)); F_ += [[int(i) + b for i in q] for q in p.f]; b += len(p.v)
    B = BVHTree.FromPolygons(np.concatenate(V).tolist(), F_); R = c.R; o = []
    for d, y in P:
        h = B.ray_cast(Vector(R.P(np.array([c.cx + s * 300., d, y]))), Vector((-s, 0, 0))); x = abs(float(R.art(np.asarray(h[0])[None])[0][0]) - c.cx) + off if h[0] is not None else 0.0
        if o: x = max(x, o[-1][0] - step)
        o.append((x, d, y))
    return [(c.cx + s * x, d, y) for x, d, y in o]


def lock(c, name, P, w, th, mat, n=16, m=14, nrm=(1, 0, 0), ink=None, line=.5):
    """一缕有厚度的头发：P [(x, d, y)…] 原画坐标，根 → 尖；w 宽、th 厚（厚的方向朝 nrm，比如贴脸的一缕 nrm = 往外）。中间不怎么收，尖收成圆头"""
    from kit.base import catmull
    from kit.figure import arcpath
    C = arcpath(catmull(np.asarray(P, float), 40), n); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); N0 = np.asarray(nrm, float) * [np.sign(C[0, 0] - c.cx or 1), 1, 1]          # 左边那缕 x 翻过去
    a = np.linspace(0, 2 * np.pi, m, endpoint=False); rr = []
    for i, (p, t) in enumerate(zip(C[:-1], T[:-1])):
        s = i / (n - 1); k = (1 - .3 * s) * np.sqrt(max(1 - (max(s - .72, 0) / .3) ** 2, .02)); u = N0 - t * (N0 @ t); u /= np.linalg.norm(u); v = np.cross(t, u)
        rr.append(p + np.outer(np.cos(a), u) * th * .5 * k + np.outer(np.sin(a), v) * w * .5 * k)
    p = c.R.loft(name, rr, mat, line=line, cap0=tuple(C[0]), cap1=tuple(C[-1]))
    if ink is not None: p.ink = ink
    return c.add(p, 'head')


def head(c, F, T_, X, q):
    """脸、头发照高清重画图。中分：两边的头发往外撇、盖到耳朵上沿；耳朵后面一直垂到肩膀，发梢一绺绺往外卷；耳前各垂一绺"""
    R, cx = c.R, c.cx; c.ear_pts = [((505 + (a - 505) * .90) * .9, (662 + (b - 662) * .90) * .9) for a, b in ((548, 700), (553, 660), (552, 625), (543, 598), (525, 582), (503, 576), (482, 580), (466, 596), (456, 622), (453, 650), (460, 680), (475, 705), (493, 726), (512, 742), (532, 746), (548, 738), (553, 718))]
    c.face_hd(eyes=((783, 1190), (1287, 1190)), chin=1862, dx=25.7, hair=(490, 68), s_eye=1229, s_chin=1874); c.egg(crown=48, hw=62, f=68, b=70, mid=110)
    LT, DK = '#8a604b', '#5f4036'
    W = [(44.2, 8, 1, 22), (45, 13, 7, 31), (46.3, 17.5, 13, 37), (48.5, 23.5, 20, 43.5), (52, 32.5, 28, 51), (56, 40.5, 38, 57), (60, 47, 48, 62), (66, 54, 57, 69), (72, 59.5, 64, 75), (80, 65, 71, 80), (88, 69.5, 75, 85), (96, 73, 77, 89), (104, 75.5, 78.5, 93), (112, 77.8, 79, 96.5), (120, 79.8, 78.5, 99.5), (128, 81.5, 77, 101.5), (134, 83, 75, 103), (140, 85.5, 72, 104), (147, 90.5, 68, 104.5), (154, 96, 64, 105), (161, 98.5, 60, 105.5), (168, 100.5, 56, 104.5), (175, 102, 52, 101.5), (183, 98, 48, 96.5), (192, 89, 44, 88), (200, 82, 40, 78), (208, 77, 36, 68), (216, 73, 32, 61), (224, 69, 30, 56), (231, 63, 30, 50)]          # 底下 w 不收：两边的卷往外翻（正后面只看 b）
    it = lambda X_, Y: lambda y: float(np.interp(y, X_, Y)); PP = it((58, 90, 120, 145, 170), (2, 1.5, 1.35, 1.35, 1.6)); WF = it((80, 100, 120, 138, 150, 170, 185, 200, 216), (62, 65, 66, 66, 66, 64, 58, 50, 42)); W = [(y, w, f, b, 0.0, PP(y), min(WF(y), w), 0.0) for y, w, f, b in W]
    H = Hair(c, W, light=LT, dark=DK, ink='#3a2118'); at = lambda v, P: [(cx + a, b) for a, b in (H.xy(v, *p) for p in P)]; L = lambda s, P: [(k, v + s, *r) for k, v, *r in P]
    _hm = H.mat; H.mat = lambda lip=None, gain=1.0: (lambda k: (k.layers.append(lambda ctx, cur: (lambda g: (cur * (1 - g) + rgb(DK) * g).astype(F32))((((cur[:, 0] - cur[:, 2]) < .13) & (cur.mean(-1) > .5))[:, None] * 1.0)), k)[1])(_hm(lip, gain))      # 后颈发梢底下原画是白领子：取到的白灰色换成深头发
    # 下面几圈外轮廓按角度起伏（一卷一卷，鼓的地方对着下沿的圆头）；两侧再加三道横的波 → 正面看两边一个个往外的弧
    _rg = H.ring; TIP = (99, 111.5, 123, 136, 148, 159, 170, 180)
    def _wave(y, a):
        e = np.abs((np.asarray(a, float) + 180) % 360 - 180); y = np.asarray(y, float) + 0 * e; k = .5 - .5 * np.cos(np.pi * np.interp(e, TIP, np.arange(len(TIP))))
        r = (.5 - .5 * np.cos(2 * np.pi * (y - 154.5) / 23)) * smoothstep(92, 104, e) * smoothstep(150, 124, e) * smoothstep(150, 160, y) * smoothstep(204, 194, y); bk = smoothstep(126, 140, e)
        return (8.0 * smoothstep(160, 205, y) * k + 4.0 * smoothstep(198, 222, y)) * bk + 4.0 * smoothstep(196, 208, y) * k * (1 - bk) + 3.0 * r          # 背面照旧：下面几圈一卷一卷 + 整圈外翻；两侧（正面看的轮廓）不整体加，只在最下面一圈的波峰翻 4，不然像两片翅膀
    H.ring = lambda y, a, T=None, off=0.0: _rg(y, a, T, off + (_wave(y, a) if T is None else 0))
    c.hair_hd((490, 68), fit=False, nape=232, flow=200, seeds={v: at(v, [p])[0] for v, p in (('F', (380, 230)), ('S', (450, 200)), ('B', (500, 400)))}); H.light = np.asarray(rgb(LT), F32)
    S1 = [('v', 'S', 640, 566), ('v', 'S', 600, 582), ('v', 'S', 560, 588), ('v', 'S', 520, 579), ('v', 'S', 486, 573), ('v', 'A', 99.5, 143), ('v', 'A', 103, 163), ('v', 'A', 105.5, 190), ('v', 'A', 107.5, 202), ('t', 'A', 111.5, 210, 3), ('v', 'A', 115.5, 206), ('v', 'A', 118.5, 204), ('v', 'A', 123, 203), ('v', 'A', 126.5, 209), ('v', 'A', 129.5, 215), ('t', 'A', 136, 222, 2.5), ('v', 'A', 142.5, 217), ('v', 'A', 145.5, 212), ('v', 'A', 148, 208), ('v', 'A', 151, 213), ('v', 'A', 153.5, 217), ('t', 'A', 159, 222, 2.5), ('v', 'A', 164, 217), ('v', 'A', 166.5, 212), ('v', 'A', 170, 209), ('v', 'A', 173, 215), ('v', 'A', 175.5, 221)]          # 一个卷 = 凹口 v、两个 v 往下、尖 t（只比旁边低 4–5，翘 2.5–3）、两个 v 回来：下沿是圆头；最外面那个卷短（210），越往后越长（222）——正面看外面的卷翘在下巴上面、里面的垂到下巴，下沿是斜的不是一刀平
    E = [('v', 'F', 557, 307), ('v', 'F', 600, 306), ('v', 'F', 635, 316), ('v', 'F', 656, 345), ('v', 'F', 672, 405), ('v', 'F', 696, 465), ('v', 'F', 728, 520)] + L('+', S1) + [('t', 'A', 180, 228, 0)] + L('-', S1[::-1]) + [('v', 'F', 300, 520), ('v', 'F', 355, 480), ('v', 'F', 398, 428), ('v', 'F', 424, 368), ('v', 'F', 440, 332), ('v', 'F', 455, 313), ('v', 'F', 480, 305), ('v', 'F', 520, 309)]          # 两个拱里面原画是深色头发底：一起盖上
    hl = [(404, 60), (404, 340), (440, 332), (455, 312), (480, 305), (520, 309), (571, 306), (600, 306), (635, 316), (655, 345), (690, 340), (690, 60)]
    c.head(extra=[R.area('F', at('F', hl), DK, soft=.5, nmin=-.5, smooth=False), R.area('F', H.shadow(E)[0], '#dc9a78', alpha=.42, soft=.7, nmin=-.5, smooth=False), H.sideburn([(660, 400), (645, 560), (600, 582), (560, 588), (520, 580), (486, 575), (455, 592), (440, 400)])]); c.ears(k=1.06, fwd=4); H.tuck(170, 184)
    H.under([(90, 56, 60, 60), (108, 58.5, 62, 64), (126, 59.5, 62, 66), (144, 60, 60, 67), (160, 59, 56, 65), (176, 54, 50, 60), (190, 46, 44, 53), (204, 38, 38, 47), (218, 34, 34, 43)],
            [('S', *p) for p in ((650, 440), (640, 520), (620, 566), (580, 580), (540, 580), (500, 572), (462, 590), (446, 640), (456, 690), (482, 732), (505, 760), (490, 820), (470, 880), (430, 900), (330, 910))] + [('B', 380, 905), ('B', 440, 925), ('B', 500, 930)], edge=8)
    IN = c.flat('#60402f', R.band('y', 170, 260, '#4d3129', soft=20, alpha=.7), shade=.16)
    H.mass(E, crown=(4, -10), rows=24, low=6, wall=(136, H.mat(None, .8)));                                                   # 分头缝不压沟：侧面看会成一条竖缝
    LK = c.flat(LT, shade=.16); LKS = [side_pt(c, u, v) for u, v in ((594, 555), (596, 585), (596, 640), (610, 672), (622, 700), (638, 735), (642, 765), (632, 800), (612, 830), (598, 860), (600, 890), (618, 915), (640, 926))]          # 侧面原画上这一缕的中线（和 ear_pts 同一套坐标）
    for s in (1, -1):                                                              # 耳朵前面垂一缕：贴脸（离脸皮 1），下巴底下不跟着往里收、垂着，尖往前卷
        P_ = hug(c, LKS, 4.0, s); print('LOCK', [tuple(round(v - (cx if i == 0 else 0), 1) for i, v in enumerate(p_)) for p_ in P_]) if s > 0 else 0; lock(c, f'earlock_{"ab"[s < 0]}', P_, 11, 6, LK, nrm=(1, -.45, 0), ink=H.ink, line=.4)          # 宽面稍微朝前转：正面看是一缕头发，不是一根细线
