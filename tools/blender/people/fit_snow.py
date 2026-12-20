# 羽绒服：一节一节真的鼓起来的淡紫羽绒服（白肩片、拉链门襟、白袋口、下摆一圈）、红色麻花围巾绕两圈再垂一条带流苏、毛边袖口、连指手套、紫裤子、毛口雪地靴
import math
import numpy as np
from kit.cast import *
from kit.fit import Fit
from kit.fine import pch, sup
from kit.base import F32, Skin, catmull, rgb, smoothstep
from kit.figure import arcpath, resample

LA, LD, LL, LK = '#d1c0df', '#a894bd', '#e2d6ec', '#35264a'
WH, WD, RD, RK, RL = '#f3eee2', '#cabcae', '#c9474f', '#8f2c39', '#d95b60'
MI, MD, PU, PD, BT, BD = '#eddcc0', '#c9ae92', '#684660', '#4a2f48', '#ead9bd', '#c6ab8c'
G = lambda v, w: np.exp(-(v / w) ** 2)
NO = (RD, RK, PU, PD, MI, '#f3efe6', '#fbe3b4')


def sidewin(g, polys, off, mat):
    """外侧那一面直接照侧面高清图（polys 图上的一块，off = 图上的 d − 模型的 d，可以随 y 变）"""
    F = g.F; from kit.fine import bil, K, Y0; import kit.fine as fi
    def layer(ctx, cur):
        x, d, y = F.R.art(ctx.pos); n = ctx.nrm; u = F.cx + d + (off(y) if callable(off) else off); w = smoothstep(.60, .78, n[:, 0] * np.where(x >= F.cx, 1, -1)); m = np.zeros(len(x))
        for P in polys:
            P = A0(P, float); e0, e1 = P, np.roll(P, -1, 0); q = np.stack([u, y], 1); k = np.where((w > 0) & (u > P[:, 0].min()) & (u < P[:, 0].max()) & (y > P[:, 1].min()) & (y < P[:, 1].max()))[0]
            if len(k): q = q[k]; s = e1 - e0; t = np.clip(((q[:, None] - e0) * s).sum(-1) / (s ** 2).sum(-1), 0, 1); r = np.sqrt((((q[:, None] - e0) - s * t[..., None]) ** 2).sum(-1)).min(1); m[k] = np.maximum(m[k], smoothstep(0, 6, r) * inpts(P, q))
        k = np.where(m * w > 0)[0]; out = cur.copy()
        if len(k): a, b = F.raw('S', u[k], y[k]); c = bil(F.im['S'], (a - fi.X0) * K - .5, (b - Y0) * K - .5); v = (m * w)[k][:, None]; out[k] = cur[k] * (1 - v) + c * v
        return out
    mat.layers.append(layer); return mat


def noise(P, s, seed=0):
    """一团一团的（毛的明暗用）：每 s 像素一格的三维噪声，0..1"""
    q = np.stack(P, 1) / s + seed * 17.3; i = np.floor(q).astype(np.int64); f = q - i; f = f * f * (3 - 2 * f); o = np.zeros(len(q))
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): h = np.sin((i[:, 0] + a) * 127.1 + (i[:, 1] + b) * 311.7 + (i[:, 2] + c) * 74.7) * 43758.5453; o += (h - np.floor(h)) * np.where(a, f[:, 0], 1 - f[:, 0]) * np.where(b, f[:, 1], 1 - f[:, 1]) * np.where(c, f[:, 2], 1 - f[:, 2])
    return o


def plank(g, name, A, B, w, on, mat, mode, up=1.4, th=2.4, n=16, both=True):
    """一条直直的贴边：从 A 到 B（原画 x, y），底下一鼓一鼓的也不跟着弯"""
    F = g.F; F._bvh = {}; t = np.linspace(0, 1, n); A, B = A0([g.X(A[0]), A[1]]), A0([g.X(B[0]), B[1]]); u = (B - A) / np.linalg.norm(B - A); v = A0([-u[1], u[0]]); v = v * np.sign(v[0]); C = A + np.outer(t, B - A); E = []
    for k in (-1, 0, 1): q = C + v * k * w / 2; E.append(F.drop(on, q[:, 0], q[:, 1])[0][:, 1])
    E = A0(E); m = E.mean(0); sm = np.polyval(np.polyfit(t, m, 2), t); sm = sm + float((m - sm).max()) * .85 + up; sl = float(np.mean(E[2] - E[0])) / w; rows = []
    for i in range(n):
        k = min(1, .25 + min(i, n - 1 - i)); c = A0([C[i, 0], sm[i], C[i, 1]]); L = A0([v[0], sl, v[1]]); f = [(-.5, 0), (-.5, th * .75), (-.42, th), (0, th * 1.08), (.42, th), (.5, th * .75), (.5, 0), (.4, -7.5), (-.4, -7.5)]; rows.append([c + L * w * a + A0([0, (b if b <= 0 else b * k), 0]) for a, b in f])
    return F.add(g.R.loft(name, A0(rows), mat, cap0=True, cap1=True, line=.55), mode, both=both)


def tube(g, name, ST, mat, mode, n=36, rows=40, line=.5, cap0=False, cap1=False, seams=(), pk=1.5, waves=8, fuzz=0.0, both=True):
    """和 Fine.tube 一样，多一道：缝线（seams = 第几站）旁边有一褶一褶的皱"""
    F, R = g.F, g.R; T = A0([[*s[0], *s[1], s[2], s[3], s[4] if len(s) > 4 else 0, s[5] if len(s) > 5 else 2.15] for s in g.S(ST)], float); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(T[:, :6], axis=0), axis=1))]); ls = [L[i] for i in seams]; q = np.linspace(0, L[-1], rows)
    for s in ls: q = np.concatenate([q, [s - 2.2, s, s + 2.2]])
    q = np.unique(np.round(np.clip(q, 0, L[-1]), 2)); q = q[np.concatenate([[True], np.diff(q) > .7])]; T = pch(np.concatenate([L[:, None], T], 1), q); a = np.linspace(0, 2 * math.pi, n, endpoint=False); rr = []
    for l, t in zip(q, T):
        o, i = t[:2], t[2:4]; m, h = (o + i) / 2, (o - i) / 2; cs, sn = sup(a, t[7]); k = np.ones(n)
        for j, s in enumerate(ls): w = math.exp(-((abs(l - s) - 4) / 5.5) ** 2) if abs(l - s) > 1 else .25; k = k - pk / 35 * w * np.abs(np.sin(waves * a / 2 + 1.7 * j + (1.1 if l > s else 0)))
        rr.append(np.stack([m[0] + h[0] * sn * k, t[4] + t[5] * cs * k, m[1] + h[1] * sn * k - t[6] * cs], 1))
    p = R.loft(name, rr, mat, line=line, cap0=cap0, cap1=cap1)
    if len(ls): f = np.ones(len(p.v)); f[:len(q) * (n + 1)] = np.repeat(1 - np.exp(-(np.abs(q[:, None] - A0(ls)).min(1) / 5.0) ** 2), n + 1); p.line = p.line * f      # 缝线的沟里不要外描边（会露出一丝一丝的黑线）
    if fuzz: F.fuzz(p, fuzz)
    return F.add(p, mode, both=both)


def knit(L, per, cols=5, cw=13.0, off=0.0, dark=RK, hi=RL, inside=True):
    """麻花针：一列一列的人字；L 全长、per 截面一圈多长（像素）"""
    def f(ctx, cur):
        u, v = ctx.uv[:, 0] * L, (ctx.uv[:, 1] - .5) * per + off; c = ((v / cw + .5) % 1 - .5) * cw; i = np.floor(v / cw + .5); q = (u + .95 * np.abs(c) + i * 2.0) / 9.2 % 1; side = (c > 0).astype(float); q2 = (q + .0 * side) % 1
        l = smoothstep(.085, .04, np.abs(q2 - .5)) * smoothstep(.6, 1.4, np.abs(c)) * smoothstep(cw * .47, cw * .38, np.abs(c)); gv = G(np.abs(c) - cw * .5, 1.5) * .30; lt = (G(q2 - .02, .16) + G(q2 - .98, .16)) * .22 * smoothstep(cw * .46, cw * .25, np.abs(c))
        o = cur * (1 - lt[:, None]) + rgb(hi) * lt[:, None]; o = o * (1 - gv[:, None]) + rgb(dark) * gv[:, None]; l = l[:, None] * .78; return (o * (1 - l) + rgb('#86283a') * l).astype(F32)
    return f


def build():
    g = Fit('Snow'); c, F, T_, R, cx, X, q = g.c, g.F, g.T, g.R, g.cx, g.X, g.q; pos = lambda ctx: R.art(ctx.pos)
    # ---------- 羽绒服的身子：五节，每一节都真的鼓出来，缝线那儿收进去 ----------
    TT = [(236, 42, 24, 46, 2.0), (244, 56, 32, 52, 2.0), (252, 69, 38, 57, 2.1), (260, 78, 43, 61.5, 2.2), (270, 83.5, 48, 65.5, 2.25), (286, 86.5, 53, 70, 2.3), (305, 87, 58, 74, 2.3), (322, 87.5, 62, 76.5, 2.3), (350, 89.5, 66.5, 79, 2.3), (380, 91, 70, 80.5, 2.3), (410, 92.5, 74, 83, 2.3), (437, 94.5, 78, 85.5, 2.3), (465, 98, 81.5, 88, 2.3), (498, 100.5, 84.5, 90, 2.3), (525, 102.5, 86, 90, 2.3), (545, 102.5, 86, 87.5, 2.3), (558, 101.5, 84.5, 84.5, 2.3)]
    g.top(TT); c.yoke(284, chest=42); SEAM = [322.5, 381, 439, 500, 556]; LIFT = [-3.5, 2, 6.5, 10.5, 12.5]
    tilt = lambda d, y: pch([(-60, -2), (-25, 0), (0, 3), (16, 8), (32, 13), (50, 15)], d, 1) * smoothstep(296, 246, y); rr = []
    def ring(y, dy, amp, pk, j, n=74):
        """一圈：高度 y（前后正中），往两侧抬 dy；amp 鼓多少；pk 缝线边上的皱"""
        a = np.linspace(0, 2 * np.pi, n, endpoint=False); w, f, b, e = pch(TT, y)[0]; cs, sn = sup(a, e); k = amp - pk * np.abs(np.sin(5.5 * a + 1.9 * j)) * (1 - .0 * a); return np.stack([cx + (w + k) * sn, np.where(cs >= 0, f + k, b + k) * cs, y - dy * np.abs(np.sin(a)) ** 2.2], 1)
    for y in np.linspace(240, 318, 13): r = ring(y, LIFT[0] * smoothstep(290, 322, y), 1.5 - 1.2 * smoothstep(306, 320, y), 0, 0); r[:, 2] += tilt(r[:, 1], r[:, 2]); rr.append(r)
    for i in range(4):
        y0, y1, l0, l1 = SEAM[i], SEAM[i + 1], LIFT[i], LIFT[i + 1]
        for t in (0, .045, .11, .20, .33, .5, .67, .80, .89, .955): bulge = (1 - abs(2 * t - 1) ** 2.7); s0 = -1.0 if i == 0 else -5.0; a_ = (s0 if t < .5 else -5.0) * (1 - bulge) + 4.6 * bulge; pk = 2.3 * math.exp(-((min(t, 1 - t) - .07) / .10) ** 2) * (0 if i == 0 and t < .5 else 1); rr.append(ring(y0 + (y1 - y0) * t, l0 + (l1 - l0) * t, a_, pk, i + (t > .5)))
    rr += [ring(SEAM[4], LIFT[4], -4.5, 0, 0), ring(SEAM[4] + 3, LIFT[4], -6, 0, 0)]
    JM = F.pic(LA, LD, LL, parts=('jacket',), no=NO, tol=.13, side=lambda x, d, y: np.where(d < 0, d * 1.04, d), mask=[('S', [(415, 240), (526, 240), (522, 480), (534, 510), (550, 590), (470, 620), (440, 560), (415, 560)]), ('F', [(494, 270), (529, 270), (529, 575), (494, 575)]), ('F', [(530, 270), (598, 270), (598, 418), (530, 418)]), ('F', [(566, 440), (618, 440), (618, 522), (590, 522)]), ('F', [(457, 440), (405, 440), (405, 522), (433, 522)])])
    def yoke(ctx, cur):
        x, d, y = pos(ctx); e = y - (322.3 + 3.5 * np.abs((x - cx) / 88) ** 2.2); m = smoothstep(.5, -.5, e)[:, None]; k = np.clip(smoothstep(268, 252, y - np.where(d > 0, d * .42, 8)) * .75 + smoothstep(74, 90, np.abs(x - cx)) * .28, 0, .8)[:, None]; o = rgb('#f4f0e7') * (1 - k) + rgb('#c9bfc4') * k; o = cur * (1 - m) + o * m; l = np.maximum(G(e, .85) * .92, G(e + 5.4, .5) * .55)[:, None]; return (o * (1 - l) + rgb(LK) * l).astype(F32)
    JM.layers.append(yoke)
    def groove(ctx, cur):
        """缝线：断断续续的细线，两边暗一点"""
        x, d, y = pos(ctx); u = np.clip(np.abs(x - cx) / np.interp(y, [320, 460, 560], [92, 103, 108]), 0, 1); o = cur; an = np.arctan2(x - cx, d)
        for i in (1, 2, 3, 4): e = y - (SEAM[i] - LIFT[i] * u ** 2.2) + 3 * (i == 4); sh = (G(e, 4.5) * .34)[:, None]; o = o * (1 - sh) + rgb(LD) * sh; l = (G(e, .75) * (.50 + .42 * smoothstep(-.1, .5, np.sin(an * 4.3 + i * 2.1))))[:, None]; o = o * (1 - l) + rgb(LK) * l
        return o.astype(F32)
    # 衣服上的影子和压线自己画（烤出来的那道在浅紫色上是一圈毛边）：围巾和垂带的影子、门襟两边、斜插袋、两侧
    AR = [R.area('F', [(cx + a_, b_) for a_, b_ in P_], '#ffffff', soft=1.3) for P_ in ([(-90, 248), (-84, 266), (-70, 273.5), (-54, 279.5), (-25, 291.5), (0, 296), (27, 296.5), (48, 288), (62, 277), (84, 267), (94, 248), (0, 240)], [(23, 285), (23.5, 345), (24, 404), (29, 414.5), (52, 416), (77, 411), (82.5, 400), (80, 345), (70, 275)])] + [R.area('B', [(cx + a_, b_) for a_, b_ in [(-90, 246), (-85, 266), (-60, 270.5), (-30, 273), (0, 274), (30, 273), (60, 270.5), (85, 266), (90, 246), (0, 240)]], '#ffffff', soft=1.3)]
    def shadow(ctx, cur):
        x, d, y = pos(ctx); ax = np.abs(x - cx); z0 = np.zeros_like(cur); m = np.max([a_(ctx, z0)[:, 0] for a_ in AR], 0) / float(rgb('#ffffff')[0]); fr = smoothstep(5, 20, d); m = np.maximum(m * .9, smoothstep(19.5, 13.5, ax) * fr * .55); m = np.maximum(m, smoothstep(.70, .96, np.abs(ctx.nrm[:, 0])) * smoothstep(318, 334, y) * .75)
        w = A0([22.2, 68.5]); w = w / np.linalg.norm(w); p_ = np.stack([ax + 511.5 - 582.6, y - 447.5], 1); t = p_ @ w; v = p_ @ A0([w[1], -w[0]]); L_ = 72.0; e = np.maximum(np.abs(v) - 4.8, np.maximum(-t, t - L_)); m = np.maximum(m, smoothstep(7, 1, np.hypot(np.maximum(np.abs(v - 1.5) - 4.8, 0), np.maximum(np.maximum(-t, t - L_ - 3), 0))) * fr * .7)
        o = cur * (1 - m[:, None] * (1 - A0([.84, .80, .87]))); l = np.maximum(G(ax - 13.6, .8) * fr * .9, G(e - .4, .8) * fr * .85)[:, None]; return (o * (1 - l) + rgb(LK) * l).astype(F32)
    JM.layers.append(groove); JM.layers.append(shadow); F.add(R.loft('jacket', rr, JM, line=.55), 'torso').clean = True; c.T = [(y, w + 2, f + 2, b + 2, e) for y, w, f, b, e in c.T]
    # 下摆一圈
    HB = [(551, -3), (552.5, 1.4), (555, 3.2), (560, 3.6), (565, 3.0), (568.5, 1.2), (569, -2), (564, -5)]; hr = []
    for y, o in HB: r = ring(min(y, 558), 12.5, o, 0, 0, n=66); r[:, 2] += y - min(y, 558); hr.append(r)
    def hm(ctx, cur):
        x, d, y = pos(ctx); u = np.abs(np.sin(np.arctan2(x - cx, d * 1.2))); e = y + 12.5 * u ** 2.2; k = np.clip(smoothstep(.80, .98, u) * .7 + smoothstep(557.5, 553.5, e) * .55, 0, .85)[:, None]; o = cur * (1 - k) + rgb(LD) * k; hi = (smoothstep(559, 560.5, e) * smoothstep(.86, .80, u) * smoothstep(.12, .18, np.abs(u - .1)) * .75)[:, None]; o = o * (1 - hi) + rgb('#e6dcf0') * hi; l = (smoothstep(552.7, 551.6, e) * .88)[:, None]; return (o * (1 - l) + rgb(LK) * l).astype(F32)
    HDM = c.flat(LA, hm, shade=.2); F.add(R.loft('hem', hr, HDM, line=.55), 'torso').clean = True
    # 门襟：竖着的一条，压在最上面；两道压线
    F._bvh = {}; sn = ('jacket', 'hem')
    def plk(ctx, cur): x, d, y = pos(ctx); u = x - cx; k = (smoothstep(302, 288, y) * .55 + smoothstep(8.5, 12, np.abs(u)) * .25)[:, None]; hi = (G(u + 4 - (y - 320) * .02, 4.5) * smoothstep(300, 330, y) * smoothstep(372, 345, y) * .6 + G(u + 2, 5) * G(y - 452, 10) * .0)[:, None]; o = cur * (1 - k) + rgb(LD) * k; o = o * (1 - hi) + rgb('#eae1f2') * hi; l = np.maximum(G(np.abs(u) - 9.6, .5) * .75, G(y - 565.5, .5) * (np.abs(u) < 7.5) * .7)[:, None]; return (o * (1 - l) + rgb(LK) * l).astype(F32)
    py = np.concatenate([np.linspace(268, 560, 25), [566]]); P = np.stack([g.seat('p', cx, float(y), sn, 0.0)[0] for y in py]); dd = P[:, 1]; w_ = np.exp(-((py[:, None] - py[None]) / 13.0) ** 2); ds = np.maximum((w_ @ dd) / w_.sum(1), dd - 1.6) + 1.2; rows_ = []; un = np.linspace(-1, 1, 9)
    for y, d0 in zip(list(py) + [570.5], list(ds) + [ds[-1] - .4]): rows_.append(np.vstack([np.stack([cx + un * 13.4, d0 + 2.6 - un ** 2 * 1.2 - 1.5 * (np.abs(un) > .97), np.full(9, y)], 1), np.stack([cx + un[::-1] * 13.2, np.full(9, d0 - 10.0), np.full(9, y)], 1)]))
    F.add(R.loft('placket', rows_, c.flat(LL, plk, shade=.18), cap1=True, line=.6), 'torso')
    plank(g, 'welt', (582.6, 447.5), (604.8, 516), 9.6, ('jacket',), c.flat('#f3eee3', R.band('y', 498, 530, '#cfc5c2', soft=10, alpha=.6), shade=.2), 'torso')
    # ---------- 袖子：五节 ----------
    ST = [((582, 259), (588, 302), -15, 19), ((597, 260), (592, 315), -17, 28), ((609, 265.5), (597, 325), -18, 35), ((621, 278), (599.5, 331.5), -18.5, 38.5), ((631, 295), (601.5, 336), -19, 39), ((635.5, 308), (602, 340), -19, 37.5), ((636.5, 317.5), (602.5, 343.5), -19, 34.5), ((643, 328), (602, 351), -19, 38), ((649, 342), (602, 362.5), -19, 40.5), ((652, 356), (602.5, 377), -19, 39.5), ((652, 367), (604, 385), -19, 35), ((660, 379), (605.5, 396), -18.5, 38.5), ((666.5, 395), (607, 410), -18, 40), ((668.5, 408), (607, 422), -17, 38), ((667, 417.5), (608, 433.5), -16, 33), ((675, 431), (611.5, 447), -14.5, 36.5), ((681.5, 447), (616.5, 460), -12.5, 37.5), ((682.5, 458), (621, 473), -10, 36), ((680.5, 467), (626.5, 484), -8, 31.5), ((688, 480), (627.5, 495), -5.5, 34.5), ((691.5, 494), (632, 506), -3, 34.5), ((689.5, 506), (638.5, 516), .5, 30), ((682, 514), (648, 522), 3, 22)]
    SM = F.pic(LA, LD, LL, parts=('sleeve',), no=NO, tol=.13, side=lambda x, d, y: d - 19, mask=g.both([(626, 322), (656, 322), (656, 360), (634, 360)]) + [('S', [(425, 240), (540, 240), (540, 540), (425, 540)])])
    SP = [[(443, 300), (452, 284), (468, 271), (484, 271), (500, 281), (510, 298), (516, 322), (512, 322), (480, 316), (446, 328)], [(440, 334), (460, 324), (480, 320), (500, 326), (515, 340), (516, 372), (505, 378), (480, 370), (444, 382), (438, 360)], [(442, 386), (460, 378), (480, 374), (508, 384), (512, 410), (504, 424), (470, 424), (442, 432), (438, 408)], [(446, 436), (470, 428), (500, 432), (512, 440), (515, 468), (490, 468), (456, 482), (446, 458)], [(458, 488), (480, 476), (512, 474), (522, 488), (524, 506), (510, 512), (476, 520), (462, 504)]]
    SV = sidewin(g, SP, -19, SM); SQ = [[(636, 318.5), (622, 326), (603, 338)], [(652, 367), (632, 376), (608, 384)], [(666, 417.5), (642, 427), (615, 434)], [(680, 466), (655, 475), (625, 482)]]
    SV.layers += [R.line(v_, q(P_), LK, 1.3, both=True, taper=.5) for v_ in 'FB' for P_ in SQ]
    SV.layers += [lambda ctx, cur: (lambda k: cur * (1 - k * (1 - A0([.82, .78, .87]))))((smoothstep(.10, .62, -ctx.nrm[:, 0] * np.where(pos(ctx)[0] >= cx, 1, -1)) * smoothstep(300, 330, pos(ctx)[2]) * .8)[:, None]).astype(F32)]
    tube(g, 'sleeve', ST, SV, 'sleeve', n=38, rows=56, cap0=True, seams=(6, 10, 14, 18), pk=1.9)
    F._bvh = {}; F.patch('tag', [(cx - d, y) for d, y in ((-30, 329), (-7, 329), (-7, 354.5), (-30, 354.5))], 1.6, ('sleeve',), c.flat('#f2ede1', shade=.2), 'sleeve', ang=90, both=False, rnd=1.0, grid=5, line=.6, flat_=.6)
    # ---------- 毛边袖口、连指手套 ----------
    def fur(a0, a1, ax):
        def f(ctx, cur):
            x, d, y = pos(ctx); s = np.where(x >= cx, 1, -1); n = ctx.nrm; e = (noise((x, d, y), 7.0) - .5) * .62 + (noise((x, d, y), 3.2, 1) - .5) * .3; k = smoothstep(a0 + .22, a0 + .42, -n[:, 0] * s + e * 1.3 + ax(x, d, y)); k = np.clip(k * .85, 0, .85)[:, None]; b = (smoothstep(.74, .80, noise((x, d, y), 8.5, 2)) * .45)[:, None]; o = rgb('#f5f0e4') * (1 - k) + rgb('#cbbdb0') * k; return (o * (1 - b) + rgb('#d8ccc0') * b).astype(F32)
        return f
    CU = [((681, 513), (651, 521), 3, 19), ((687.5, 509.5), (645, 519), 3.5, 26), ((692.5, 511.5), (641.5, 523), 4, 30.5), ((694, 519), (641.5, 531), 4.8, 31.8), ((693, 528), (644, 540), 5.6, 31), ((689, 534.5), (648.5, 545), 6.3, 27.5), ((682.5, 535.5), (654.5, 543), 6.8, 21), ((679, 531), (656, 539), 6.8, 17)]
    FM = c.flat('#f3eee2', fur(.0, .7, lambda x, d, y: smoothstep(526, 541, y) * .45), shade=.2); tube(g, 'furcuff', CU, FM, 'arm', n=46, rows=18, fuzz=1.9, line=.55)
    def dash(ctx, cur): x, d, y = pos(ctx); e = G(np.abs(x - cx) - np.interp(y, [535, 560, 585, 612], [152, 155.5, 157.5, 156]), .55) * smoothstep(612, 590, y) * smoothstep(.3, .6, np.abs(ctx.nrm[:, 1])) * .8; k = np.clip(smoothstep(-.05, .8, -ctx.nrm[:, 0] * np.where(x >= cx, 1, -1)) * .75 + smoothstep(550, 538, y) * .5 + smoothstep(602, 618, y) * .4, 0, .85)[:, None]; o = cur * (1 - k) + rgb(MD) * k; e = e[:, None]; return (o * (1 - e) + rgb('#5f4934') * e).astype(F32)
    MM = lambda: c.flat(MI, dash, *[R.line(v_, q(P_), '#6b543c', 1.1, both=True) for v_ in 'FB' for P_ in ([(662, 541), (663, 549)], [(669, 540), (671, 551)], [(677, 539), (679, 547)], [(655, 543), (654, 549)])], shade=.22); MT = [((684, 526), (655, 534), 6, 20), ((687, 536), (649, 544), 6.3, 22.5), ((692, 551), (648, 557), 6, 25.5), ((696, 566), (652, 571), 5.6, 28.3), ((697.5, 582), (658, 585), 5.2, 29), ((695, 597), (660.5, 599), 4.8, 27), ((690, 608), (665, 609.5), 4.5, 21.5), ((683, 615), (671, 616), 4.3, 12)]
    tube(g, 'mitten', MT, MM(), 'hand', n=34, rows=26, cap1=True); F.finger('mthumb', [(X(x), d, y) for x, d, y in ((656, 15, 541), (649.5, 25, 555), (647, 31, 570), (648.5, 34, 583))], [10.5, 10.2, 9.0, 6.2], MM(), n=16, m=12, flat=.92, line=.5)
    scarf(g)
    # ---------- 紫裤子 ----------
    dn = F.pic(PU, PD, parts=('pelvis', 'leg'), no=(MI, MD, LA, LD, WH), tol=.2, side=lambda x, d, y: d, mask=[('S', [(470, 560), (552, 560), (545, 632), (470, 632)])]); LR = [(y, X(x), w, d, f, b) for y, x, w, d, f, b in [(602, 562, 49.3, -2, 62.5, 63), (616, 563, 48.2, -3, 60.5, 61), (632, 563.8, 46.8, -4.3, 57.8, 58.2), (650, 564.4, 45.2, -6, 54.2, 55.2), (668, 564.6, 43.4, -7.2, 49.5, 51), (686, 564.4, 42, -8.3, 46.5, 47.5), (700, 564.8, 41.4, -9.5, 45, 46), (714, 565.8, 42.6, -11, 45.5, 47.5), (728, 566, 41.4, -13, 44, 45), (740, 567.2, 39.4, -14.8, 43.6, 44.6), (752, 568.6, 40.4, -17.5, 43.4, 45), (766, 568, 42, -20, 43.5, 45.5), (779, 570, 40.4, -22, 43, 44), (792, 571, 42, -23.5, 43.6, 44.6), (803, 571, 43.8, -24, 44.4, 45.4), (813, 571.4, 41.2, -24.2, 42, 43), (822, 571.8, 36.5, -24.4, 38, 39), (829, 572, 31, -24.6, 33, 34), (834, 572, 28, -24.6, 30, 31)]]
    dn.layers += [R.line('F', q([(530, 690.5), (545, 694), (563, 695.5), (582, 694.6), (607, 690)]), '#2a1428', 1.4, both=True, taper=.3)]
    F.pants(dn, [(540, 92, 62, 66, 2.35), (556, 96.5, 64, 69, 2.35), (570, 99, 64.5, 69, 2.35), (582, 99.5, 63.2, 67, 2.35), (590, 99.4, 62, 66, 2.35)], LR, 595, end=2); boots(g, fur)
    return g.done()


def scarf(g):
    """围巾：一整条从里面绕出来，绕两圈，前面交叉，再垂一条下来"""
    c, F, R, cx = g.c, g.F, g.R, g.cx; pos = lambda ctx: R.art(ctx.pos)
    W = [(-104, -60, -24, 247, 9, 7), (-60, -55, 14, 258, 13, 10), (-25, -27, 43, 269.5, 16, 11.5), (0, 0, 51, 273, 16.5, 12), (30, 32, 42, 268, 17, 12), (60, 58, 16, 256, 17, 12.5), (90, 68, -14, 243, 17, 13), (125, 56, -46, 244, 17, 13), (155, 30, -61, 249, 17, 13), (180, 0, -65, 250, 17, 13), (205, -30, -61, 249, 17, 13), (235, -56, -46, 244, 17, 13), (270, -68, -14, 242.5, 17, 13), (300, -58, 18, 251, 17, 12.5), (330, -32, 45, 256, 16.5, 12), (360, 0, 54, 250.5, 16, 12), (385, 27, 46, 241, 16, 12), (415, 46, 20, 228.5, 16, 12), (450, 52, -12, 218.5, 16.5, 12), (485, 44, -40, 218, 16.5, 12), (515, 23, -52, 219.5, 16, 12), (540, 0, -55, 220, 16, 12), (565, -23, -52, 219.5, 16, 12), (595, -44, -40, 218, 16.5, 12), (630, -52, -11, 218.5, 16, 12), (660, -43, 16, 226.5, 14.5, 11), (690, -23, 34, 236, 13, 10), (715, 2, 39, 241, 11, 9), (738, 20, 34, 243, 8, 7)]
    n = 118; T = np.linspace(W[0][0], W[-1][0], n); A = A0(W, float); P = catmull(A, 1200); t_ = np.interp(T, P[:, 0], np.arange(1200)); V = np.stack([np.interp(t_, np.arange(1200), P[:, k]) for k in range(1, 6)], 1); m = 26; ph = np.linspace(0, 2 * np.pi, m, endpoint=False); rr = []; per = 92.0; L = float(np.linalg.norm(np.diff(V[:, :3], axis=0), axis=1).sum())
    for x, d, y, hh, ht in V:
        o = A0([x, (d + 10) * 1.02]); o = o / max(np.linalg.norm(o), 1e-6); cs, sn = sup(ph + np.pi, 2.5); u, v = cs * ht, sn * hh; rp = 1 + .045 * np.cos((np.arange(m) / m - .5) * per / 13.0 * 2 * np.pi) * (cs > -.2); u = u * rp; ti = .30 * (1 if True else 0); e, f = u + v * ti * .9, v - u * ti * .25; rr.append(np.stack([cx + x + o[0] * e, d + o[1] * e, y + f], 1))
    def shade(ctx, cur):
        v = ctx.uv[:, 1]; k = np.clip(smoothstep(.70, .88, np.abs(v - .5) * 2) * .75 + smoothstep(.2, .85, -ctx.nrm[:, 2]) * .45 , 0, .85)[:, None]; return (cur * (1 - k) + rgb(RK) * k).astype(F32)
    p = R.loft('scarf', rr, c.flat(RD, shade, knit(L, per), shade=.28), cap0=True, cap1=True, line=.6)
    F.add(p, 'chest')
    # 里面那一圈暗的：从领口看下去
    a = np.linspace(0, 2 * np.pi, 34, endpoint=False); el = lambda w, f, b, y, t: np.stack([cx + w * np.sin(a), np.where(np.cos(a) >= 0, f, b) * np.cos(a) - 8, y + t * np.cos(a)], 1); q = R.loft('scarf_in', [el(50, 52, 42, 222, 11), el(40, 42, 33, 226, 10), el(32, 33, 27, 236, 8), el(26, 28, 25, 250, 4)], c.flat('#7d2633'), line=0)
    nn = np.asarray(q.n)
    if nn[:, 2].mean() < 0: q.f = np.asarray(q.f)[:, ::-1]; q.n = -nn
    F.add(q, 'chest')
    # 垂下来的一条 + 流苏
    F._bvh = {}; on = ('jacket', 'placket'); S = []; N = []
    for x, y, o in ((555, 270, 2.5), (556, 286, 5.0), (558, 305, 6.0), (559.5, 328, 6.3), (561, 350, 6.5), (562, 367, 6.5), (562.5, 381, 6.4)): p_, n_ = g.seat('t', g.X(x), y, on, o); S.append(p_); N.append(n_)
    N = A0(N); N = N * .4 + N.mean(0) * .6; N /= np.linalg.norm(N, axis=1, keepdims=True); Lt = 118.0; C = arcpath(A0(S), 26); NN = np.stack([np.interp(np.linspace(0, 1, 26), np.linspace(0, 1, len(N)), N[:, k]) for k in range(3)], 1); wd = np.interp(np.linspace(0, 1, 26), [0, .2, .45, .7, 1], [33, 40.5, 46.5, 50, 52]); rows_ = []; uu = np.linspace(-1, 1, 15)
    for i, (p_, n_, w) in enumerate(zip(C, NN, wd)):
        t = i / 25; fold = smoothstep(.55, .10, t) * -4.5 * G(uu - .08 * 1, .16) + smoothstep(.6, .1, t) * 1.6 * (G(uu - .5, .3) + G(uu + .42, .3)); rib = .55 * np.cos(uu * w / 13.0 * np.pi); sg = np.where(np.abs(uu) > .97, -1.6, 0); la = A0([n_[1], -n_[0], 0]); la = la / la[0]; f_ = p_ + np.outer(uu * w / 2, la) + np.outer(2.6 + fold + rib + sg - .0 * uu, n_); bk = p_ + np.outer(uu[::-1] * w / 2 * .985, la) - np.outer(np.full(15, 4.0), n_); rows_.append(np.vstack([f_, bk])); LAT = la
    sf = A0([np.nanmax(F.drop(on, r_[15:, 0], r_[15:, 2])[0][:, 1] + .8 - r_[15:, 1]) for r_ in rows_]); sf = np.where(np.isfinite(sf), np.maximum(sf, 0), 0); wk = np.exp(-((np.arange(26)[:, None] - np.arange(26)[None]) / 3.0) ** 2); sf = np.maximum(sf, wk @ sf / wk.sum(1)); sf[:3] = sf[:3] * [0, .4, .8]
    for r_, e_ in zip(rows_, sf): r_[:, 1] += e_
    def tl(ctx, cur):
        x, d, y = pos(ctx); t = (y - 264) / 118; u = (x - cx - np.interp(t, [0, .5, 1], [44.5, 48.5, 51])) ; k = (G(u - 1.5 + (y - 280) * .03, 4.2) * smoothstep(330, 285, y) * .8 + smoothstep(298, 282, y) * .5 + smoothstep(373, 380, y) * .35); k = np.clip(k, 0, .85)[:, None]; return (cur * (1 - k) + rgb(RK) * k).astype(F32)
    p = R.loft('scarftail', rows_, c.flat(RD, tl, shade=.24), cap0=True, cap1=True, line=.6)
    def kt(ctx, cur):
        x, d, y = pos(ctx); t = (y - 264) / 118; w = np.interp(t, [0, .2, .45, .7, 1], [33, 40.5, 46.5, 50, 52]); v = (x - cx - np.interp(t, [0, .5, 1], [44.5, 48.5, 51])) / w * 52; cw = 17.3; c_ = ((v / cw + .5) % 1 - .5) * cw; q_ = (-y + .95 * np.abs(c_)) / 10.5 % 1; l = smoothstep(.085, .04, np.abs(q_ - .5)) * smoothstep(.8, 1.8, np.abs(c_)) * smoothstep(cw * .46, cw * .36, np.abs(c_)) * .8; gv = G(np.abs(c_) - cw * .5, 1.0) * .45; o = cur * (1 - gv[:, None]) + rgb(RK) * gv[:, None]; l = l[:, None]; return (o * (1 - l) + rgb('#86283a') * l).astype(F32)
    p.skin.layers.append(kt); F.add(p, 'torso'); F._bvh = {}; ba = C[-1] + [0, sf[-1], 0]
    for i in range(9):
        x = ba[0] - 23.2 + i * 5.8; lz = (i * 5.8 - 23.2) * LAT[1]; ln = 29 + 3.5 * math.sin(i * 2.4 + .6) - (4 if i == 8 else 0); d0 = ba[1] - 1.2 + lz; n_ = NN[-1]; ys_ = [ba[2] - 4, ba[2] + 8, ba[2] + ln * .6, ba[2] + ln]; sd = [float(np.nanmax(np.append(F.drop(on, [x - 2.5, x + 2.5], [y_, y_])[0][:, 1], d0 - 6))) + 4.0 for y_ in ys_]; e3 = max(sd[3], d0 - 4); F.strip('fringe', [(x, max(d0 + 1.5, sd[0]), ys_[0]), (x + .3, max(d0 + 1.8, sd[1]), ys_[1]), (x + .5 * math.sin(i), max((d0 + e3) / 2 + 1, sd[2]), ys_[2]), (x + .8 * math.sin(i * 1.7), e3, ys_[3])], [5.4, 6.6, 6.8, 6.4, 5.2], 5.6, c.flat('#c4444d', lambda ctx, cur: cur * (1 - .25 * smoothstep(.3, .9, np.abs(ctx.nrm[:, 0])))[:, None], R.band('y', 370, 385, RK, soft=4, alpha=.7), shade=.25), 'torso', out=tuple(n_), n=8, both=False, sec=8, line=.5)


def boots(g, fur):
    """雪地靴：毛口、筒、一圈圈的车线、厚底"""
    c, F, T_, R, cx, X = g.c, g.F, g.T, g.R, g.cx, g.X; pos = lambda ctx: R.art(ctx.pos); turn = 20; org = (X(574), -14, -14); CO, DK, LN = rgb(BT), rgb(BD), rgb('#4b3928')
    top = [(9, 846), (9.1, 880), (9.3, 898), (11.5, 908), (18, 917), (27, 925.5), (40, 932), (52, 936), (62, 940.5), (69.5, 947), (73.5, 956), (74.2, 965)]; back = [(846, -63), (866, -61.5), (885, -59.5), (900, -58.5), (907, -60.5), (915, -59), (926, -60.5), (940, -64), (955, -65.5), (966, -65.5)]
    plan = [(-66.5, 0, 0), (-64.5, 10, 0), (-60, 17.5, 0), (-52, 22.8, 0), (-40, 25.4, 0), (-26, 25.2, .5), (-10, 24.8, 1), (6, 26.4, 2), (25, 30, 3), (42, 31.6, 3.5), (56, 30, 3), (65, 25, 2), (71, 16.5, 1), (74.5, 8, .5), (75.6, 0, 0)]
    soles = [(-67, 954, 975), (-40, 959, 978), (-28, 960.5, 978), (-24, 961, 973), (-8, 964, 973), (2, 966, 978), (22, 969, 981), (44, 968.5, 981), (60, 964.5, 978), (76, 956.5, 972)]
    loc = lambda ctx: (lambda x, d, y: (lambda O, fv, lv, o0, X_: ((X_ - O[0]) * fv[0] + (d - O[1]) * fv[1] + o0, (X_ - O[0]) * lv[0] + (d - O[1]) * lv[1], y))(*F.bt, np.where(x >= cx, x, 2 * cx - x)))(*pos(ctx)); ys = lambda u: np.interp(u, [q[0] for q in soles], [q[1] for q in soles])

    def paint(ctx, cur):
        u, v, y = loc(ctx); av = np.abs(v); o = np.repeat(CO[None], len(u), 0); k = np.clip(smoothstep(-40, -60, u) * .75 + smoothstep(.25, .85, -v / 28) * .55 + smoothstep(868, 860, y) * .55 + smoothstep(-9, -1, y - ys(u)) * .25, 0, .85)[:, None]; o = o * (1 - k) + DK * k; ln = np.zeros(len(u))
        for p0, p1, w_ in (((-8, 904), (14, 901), 3.2), ((-38, 917), (-18, 915), 3.0), ((-52, 908), (-40, 922), 2.4)):                       # 脚踝那儿的褶
            t = np.clip(((u - p0[0]) * (p1[0] - p0[0]) + (y - p0[1]) * (p1[1] - p0[1])) / ((p1[0] - p0[0]) ** 2 + (p1[1] - p0[1]) ** 2), 0, 1); s = (smoothstep(1, .5, np.hypot(u - p0[0] - t * (p1[0] - p0[0]), y - p0[1] - t * (p1[1] - p0[1])) / (w_ * np.sin(t * np.pi).clip(.05, 1))) * .7)[:, None]; o = o * (1 - s) + DK * s
        for u0, a_ in ((-13.5, .95), (-8.8, .55)): ln = np.maximum(ln, G(u - u0 - 3 * smoothstep(903, 912, y) - 4 * smoothstep(912, 922, y), .85) * (y < 922) * (av > 10) * a_)
        hc = -20 - 38 * np.clip(1 - (y - 917) / 46, 0, 1) ** 1.7; ln = np.maximum(ln, G(u - hc, 1.0) * (y > 918) * (u < -14) * .92); ln = np.maximum(ln, G(u - (11 - (y - 913)), 1.2) * (y < 941) * (u < 13) * (y > 905) * .95); ln = np.maximum(ln, G(u - (26.5 - (y - 926) * .95), 1.2) * (u > 5) * (u < 29) * .95)
        ln = np.maximum(ln, G(y - (947 + (u - 6) * .195), .85) * (u > -36) * (u < 6.5) * .92); ln = np.maximum(ln, G(y - np.interp(u, [10, 30, 50, 60, 65], [948.5, 951.5, 950.5, 946.5, 941.5]), .7) * (u > 10) * (u < 65) * .7); ln = np.maximum(ln, smoothstep(-2.0, -.6, y - ys(u)) * .5)[:, None]; return (o * (1 - ln) + LN * ln).astype(F32)

    def spaint(ctx, cur):
        u, v, y = loc(ctx); t = y - ys(u); o = cur * (1.10 - .22 * smoothstep(4, 16, t) - .20 * smoothstep(-34, -50, u))[:, None]; l = (smoothstep(.30, .20, np.abs(((u * .062) % 1) - .5) * 2) * smoothstep(11.5, 13, t) * .7)[:, None]; return (o * (1 - l) + LN * l).astype(F32)
    P_ = F.boot(Skin(CO, paint, shade=.22), Skin(rgb('#ab9375'), spaint, shade=.22), org, turn, back, top, plan, soles, (31, 2.25), [970.5, 966, 962, 957, 952, 947, 943, 939.5, 936.5, 934, 931.5, 928.5, 925, 921, 916.5, 911.5, 907, 902, 896, 888, 878, 868, 858, 848], name='boot')
    cs = lambda t, w_, l, y: P_(np.cos(t) * l - 26.5, np.sin(t) * w_, np.full(len(t), float(y))); tt = np.linspace(0, 2 * np.pi, 54, endpoint=False); FR = [(30, 32.5, 840, 0), (31, 33.5, 826, 0), (35, 37.5, 820.5, 0), (40, 42.5, 821, 1), (43.5, 46, 827, 2), (44.8, 47.2, 836, 2.5), (44.3, 46.8, 846, 3), (41.5, 44, 854, 3.5), (36.5, 39, 857.5, 3.5), (32.5, 35, 855, 3), (31.5, 34, 848, 2)]
    p = R.loft('bootfur', [cs(tt, w_, l, y + dy * .6) for w_, l, y, dy in FR], c.flat('#f3eee2', fur(.0, .7, lambda x, d, y: smoothstep(842, 856, y) * .55), shade=.2), line=.55); F.fuzz(p, 2.0); F.add(p, 'foot', both=True)
