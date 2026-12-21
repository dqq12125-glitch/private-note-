# Lucy（小女孩）：黑色齐刘海、耳朵后面两个低马尾（粉发圈、发尾散成几撮往外翘）、粉色罗纹圆领毛衣（灯笼袖、罗纹袖口和下摆）、紫色 A 字短裙、白连裤袜、白色搭扣小皮鞋（一条横带一颗扣）。照原画三面图 + 高清重画图搭，孩子的比例照原画
import math
import os
import numpy as np
from kit.cast import *
from kit.fine import pch, sup
from kit.base import F32, Skin, rgb, smoothstep
from kit.figure import arcpath, catmull, resample
from kit.locks import Hair
import kit.facehd as FH
from people.fit_champ import limp, pline
from people.scientist import G, clean
from people.mom import rim, ribs

PK, PKD, PKL, PU, PUD, PUL, TI, TID, SHO, SHOD, SHOL, SOLE, SKIN = '#f1b4b4', '#d99799', '#b5747b', '#9575a0', '#795b85', '#5c4268', '#f3efe9', '#d7d0ca', '#f2eee7', '#d2cbc2', '#ffffff', '#d8cfc3', '#fbe2cb'
LT, DK, INK, TIE, TIED = '#4d4a50', '#2f2d32', '#1b191d', '#cc8e9c', '#8f5565'
G_ = lambda v, w: np.exp(-(v / w) ** 2)

# ---------- 正脸图下巴被切掉了：照原画的下巴往下补（描边接着画） ----------
_ld = FH._load
CH = [(2028, 439), (2067, 393), (2106, 339), (2145, 273), (2184, 207), (2204, 151), (2223, 98), (2232, 52), (2238, 0)]


def _chin(A):
    o = np.ones((2300, A.shape[1], A.shape[2]), A.dtype); o[:2030] = A[:2030]; xc = 1033.5
    L = A[..., :3].mean(-1); sk = np.median(A[1995:2025, 900:1170, :3].reshape(-1, 3), 0); dk = np.median(A[1990:2030][L[1990:2030] < .3][:, :3], 0); rimc = np.array([1.0, .93, .87], F32)
    ys = np.arange(2020, 2242, .5); hw = np.interp(ys, [p[0] for p in CH], [p[1] for p in CH]); P = np.concatenate([np.stack([xc - hw, ys], 1), np.stack([xc + hw, ys], 1)]); xs = np.arange(560, 1510, dtype=float)
    for y in range(2030, 2300):
        h = float(np.interp(y, [p[0] for p in CH], [p[1] for p in CH], right=-1)); Q = P[np.abs(P[:, 1] - y) < 40]; dist = np.min(np.hypot(xs[:, None] - Q[None, :, 0], y - Q[None, :, 1]), 1) if len(Q) else np.full(len(xs), 99.)
        ins = (np.abs(xs - xc) < h).astype(F32); c = np.where(ins[:, None] > 0, sk, 1.0); r = smoothstep(26, 14, dist) * ins * .55; c = c * (1 - r[:, None]) + rimc * r[:, None]; a = smoothstep(12.5, 10, dist); c = c * (1 - a[:, None]) + dk * a[:, None]
        o[y, 560:1510, :3] = c; o[y, :, 3] = 1.0
    return o


def _load(p):
    A = _ld(p)
    return _chin(A) if str(p).replace('\\', '/').endswith('/kidF.png') else A


FH._load = _load


def bunch(c, name, P, w, th, mat, ink, n=16, m=12, peak=.36):
    """马尾里的一撮：P 根 → 尖（x, d, y）；根上细（扎在发圈里）、中间鼓、尖收尖。w 正面看多宽、th 侧面看多厚"""
    C = arcpath(catmull(np.asarray(P, float), 30), n); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); a = np.linspace(0, 2 * np.pi, m, endpoint=False); rr = []
    for i, (p, t) in enumerate(zip(C[:-1], T[:-1])):
        q = i / (n - 2); k = (.42 + .58 * math.sin(min(q / peak, 1) * math.pi / 2)) * (1 - smoothstep(peak + .05, 1.0, q) ** .85 * .96)
        u = np.cross(t, [0, 1.0, 0]); u = u / np.linalg.norm(u) if np.linalg.norm(u) > .2 else np.array([1.0, 0, 0]); v = np.cross(t, u)
        rr.append(p + np.outer(np.cos(a), u) * w * .5 * k + np.outer(np.sin(a), v) * th * .5 * k)
    p = c.R.loft(name, rr, mat, cap0=tuple(C[0]), cap1=tuple(C[-1]), line=.45); p.ink = ink
    return c.add(p, 'head')


def pigtail(c, H, s):
    """耳朵后面一个低马尾：发圈 + 散开的五撮（往外翘的、往下的、往后的）。坐标是画面右边那个（s = -1 翻到左边）"""
    cx = c.cx; f = lambda P: [(cx + s * x, d, y) for x, d, y in P]; R0 = (66, -42, 203)
    MT = c.flat(LT, lambda ctx, cur: cur * (1 - .18 * smoothstep(.1, .9, -ctx.nrm[:, 2]))[:, None], shade=.2)
    for k, (P, w, th) in enumerate((([R0, (84, -50, 208), (101, -55, 217), (113, -57, 232), (118, -57, 250)], 30, 26),
                                    ([R0, (82, -50, 220), (96, -55, 243), (103, -55, 264), (101, -53, 282)], 44, 36),
                                    ([R0, (76, -47, 224), (85, -51, 250), (88, -50, 270), (85, -48, 283)], 40, 34),
                                    ([R0, (70, -44, 226), (75, -45, 248), (77, -45, 268)], 30, 26),
                                    ([R0, (76, -56, 220), (84, -68, 243), (88, -73, 265)], 34, 30))):
        bunch(c, f'tail{"ab"[s < 0]}{k}', f(P), w, th, MT, H.ink)
    o = np.array(f([(67, -44, 205)])[0], float); tg = np.array([s * .6, -.3, .75]); tg /= np.linalg.norm(tg); u = np.cross(tg, [0, 0, 1.0]); u /= np.linalg.norm(u); v = np.cross(tg, u); a = np.linspace(0, 2 * np.pi, 18, endpoint=False)
    c.add(c.R.loft(f'tie{"ab"[s < 0]}', [o + tg * dz + (np.outer(np.cos(a), u) + np.outer(np.sin(a), v)) * r for dz, r in ((-4, 8), (-2.6, 10), (0, 10.8), (2.6, 10), (4, 8))], c.flat(TIE, shade=.22), cap0=True, cap1=True, line=.4), 'head').ink = rgb(TIED)


def head(c, F, X, q):
    """脸、头发照高清重画图：齐刘海（中间平、两边几个尖、额头上两道缝）、两边盖到耳朵上沿、后脑勺分成两半扎到耳朵后面"""
    R, cx = c.R, c.cx; EAR = ((500, 800), (470, 812), (440, 800), (410, 770), (398, 730), (396, 690), (403, 655), (420, 635), (445, 626), (470, 628), (490, 638), (502, 655), (508, 690), (510, 740), (507, 780))
    c.ear_pts = [((452 + (a - 452) * .88) * .9, (718 + (b - 718) * .88) * .9) for a, b in EAR]
    c.face_hd(eyes=((697, 1507), (1378, 1507)), chin=2236, dx=34.9, hair=(500, 112), s_eye=1438, s_chin=2089); c.egg(crown=48, hw=89, f=91, b=97, mid=136)
    W = [(44, 14, 6, 22), (46, 26, 18, 34), (50, 43, 34, 47), (56, 53, 52, 57), (62, 61, 63, 66), (68, 67, 70, 73), (74, 73, 76, 78), (80, 77, 81, 83), (86, 80.5, 85, 87), (92, 83.5, 88, 91), (98, 86.5, 90, 94), (104, 88.5, 93, 96), (110, 90.5, 94, 98), (116, 92.5, 96, 99), (122, 93, 97, 100), (128, 94, 97, 101.5), (134, 94.5, 97, 102), (140, 94.5, 96, 102), (146, 94, 94, 101), (152, 93, 90, 101), (158, 92.5, 84, 100), (164, 92.5, 78, 98), (170, 93, 72, 97), (176, 93, 68, 94), (182, 92, 64, 92), (188, 89.5, 60, 89), (194, 87, 56, 85), (200, 84, 52, 80), (206, 80, 48, 74), (212, 75, 44, 68), (220, 67, 38, 60), (228, 57, 32, 50), (236, 46, 26, 40)]
    PP = lambda y: float(np.interp(y, [148, 158, 168, 178], [2.0, 2.3, 2.6, 2.8]))          # 耳朵那几圈前半圈方一点：鬓角那缕在两边，不在脸前面
    FW = lambda y, w: min(w, float(np.interp(y, [140, 150, 158, 166, 174, 182, 192, 204, 216], [94, 90, 84, 77, 71, 68, 66, 64, 62])))          # 前半圈收窄：鬓角贴着脸颊
    W = [(y, w, f, b, 0.0, PP(y), FW(y, w), 0.0) for y, w, f, b in W]
    H = Hair(c, W, light=LT, dark=DK, ink=INK); at = lambda v, P: [(cx + a, b) for a, b in (H.xy(v, *p) for p in P)]; L = lambda s, P: [(k, v + s, *r) for k, v, *r in P]
    _hm = H.mat; H.mat = lambda lip=None, gain=1.0: (lambda k: (k.layers.append(lambda ctx, cur: (lambda g: (cur * (1 - g) + rgb(DK) * g).astype(F32))(((cur.mean(-1) > .55) | (cur[:, 0] - cur[:, 2] > .12))[:, None] * 1.0)), k)[1])(_hm(lip, gain))      # 发梢上取到的皮肤、粉毛衣、白底换成深头发
    c.hair_hd((500, 150), fit=False, nape=232, flow=200, seeds={v: at(v, [p])[0] for v, p in (('F', (500, 230)), ('S', (300, 300)), ('B', (500, 400)))}); H.light = np.asarray(rgb(LT), F32)
    # 下沿：正面齐刘海 → 侧面（鬓角两个尖、耳朵上沿、耳朵后面往下到发圈）→ 背面（发圈到后颈中间一个 V）
    S1 = [('v', 'S', 790, 430), ('t', 'S', 627, 707, -2), ('v', 'S', 588, 610), ('t', 'S', 533, 752, -2), ('v', 'S', 505, 640), ('v', 'S', 445, 628), ('v', 'S', 400, 655), ('v', 'S', 372, 735), ('v', 'S', 340, 790)]
    BK = [('v', 'B', 262, 745), ('v', 'B', 330, 790), ('t', 'B', 405, 836, 1), ('v', 'B', 440, 818), ('t', 'B', 465, 832, 1), ('v', 'B', 500, 792), ('t', 'B', 535, 832, 1), ('v', 'B', 560, 818), ('t', 'B', 595, 836, 1), ('v', 'B', 670, 790), ('v', 'B', 738, 745)]
    E = [('v', 'F', 503, 578), ('t', 'F', 523, 600, -2), ('v', 'F', 550, 597), ('t', 'F', 593, 604, -2), ('v', 'F', 607, 425), ('t', 'F', 725, 612, -2), ('v', 'F', 748, 582), ('t', 'F', 778, 616, -2), ('v', 'F', 800, 595)] + L('+', S1) + BK + L('-', S1[::-1]) + [('v', 'F', 200, 595), ('t', 'F', 250, 640, -2), ('v', 'F', 380, 322), ('t', 'F', 465, 603, -2), ('v', 'F', 490, 572)]
    SKt = np.asarray(rgb('#fde3cc'), F32)

    def temple(ctx, cur):                                                          # 正脸图两边的黑头发投到太阳穴的脸皮上：换成皮肤
        x, d, y = R.art(ctx.pos); ax_ = np.abs(x - cx); m = cur.mean(-1)
        k = (m < .45) * smoothstep(60, 64, ax_) * smoothstep(214, 204, y) * smoothstep(120, 130, y)
        return (cur * (1 - k[:, None]) + SKt * k[:, None]).astype(F32)
    c.head(extra=[temple, R.area('F', H.shadow(E)[0], '#e8b09c', alpha=.40, soft=.7, nmin=-.5, smooth=False)]); c.ears(k=1.04, fwd=5); H.tuck(206, 220)
    for p in c.P.parts:                                                            # 侧脸图把下巴切掉了：脸最下面两圈在中线上往后拖成一长条（侧面看是脖子上横着一根棍），收进脖子里
        if p.name == 'face': x, d, y = R.art(np.asarray(p.v)); p.v = R.P(np.stack([x, np.where(y > 246, np.maximum(d, -20.0), d), y], 1))
    H.mass(E, crown=(0, -8), rows=24, low=6)
    for s in (1, -1): pigtail(c, H, s)
    return H


def maryjane(g, org, turn, u0, u1, yb=980.0, wide=1.0):
    """搭扣小皮鞋（照 fit_dress.maryjane，白色）：鞋帮从鞋底一圈收到鞋口（露出袜子），一条横带、外侧一颗圆扣，后跟矮"""
    F, R, T_, cx, c = g.F, g.R, g.T, g.cx, g.c; L = (u1 - u0) / 147.0; U = lambda t: u0 + t * L; a = math.radians(turn); fv, lv = A0([math.sin(a), math.cos(a), 0]), A0([math.cos(a), -math.sin(a), 0]); O = A0([org[0], org[1], 0.0]); pt = lambda t, v, y: O + np.outer(U(np.asarray(t, float)) - org[1], fv) + np.outer(np.asarray(v, float), lv) + np.outer(np.broadcast_to(np.asarray(y, float), np.shape(t)), [0, 0, 1.0]); F.bt = (O, fv, lv, org[1]); ys = yb - 12.6
    PL = [(0, 0, 0), (1.6, 8.6, 0), (6, 15.4, 0), (14, 20.2, 0), (28, 22.2, 0), (46, 22.2, .5), (64, 23.4, 1), (80, 26.2, 1.8), (98, 28.6, 2.6), (114, 27.8, 2.8), (127, 24, 2.2), (137, 17.4, 1.4), (143.5, 9, .6), (147, 0, 0)]; PL = [(t, w * wide, m * wide) for t, w, m in PL]; u = (1 - np.cos(np.linspace(0, np.pi, 300))) * 73.5; W, m = np.maximum(pch(PL, u, 1), 0), pch(PL, u, 2); n = 56
    S = resample(np.stack([np.concatenate([u, u[-2:0:-1]]), np.concatenate([m + W, (m - W)[-2:0:-1]])], 1), n, closed=True); ph = np.arctan2(S[:, 1] - 1, S[:, 0] - 62); th = np.linspace(0, 2 * np.pi, 720, endpoint=False); uo = 50 + 47.5 * np.cos(th); OU = np.stack([uo, (np.interp(uo, [2, 20, 45, 70, 90, 98], [15.5, 17.4, 19, 20.8, 20.6, 19.4]) * wide * np.sign(np.sin(th)) * np.abs(np.sin(th)) ** .68) + 1.2 * smoothstep(50, 95, uo)], 1)
    an = np.arctan2(OU[:, 1] - 1, OU[:, 0] - 62); Q = np.stack([np.interp(ph, *(lambda o: (np.concatenate([an[o] - 2 * np.pi, an[o], an[o] + 2 * np.pi]), np.tile(OU[o, k], 3)))(np.argsort(an))) for k in (0, 1)], 1); yo = np.interp(Q[:, 0], [2.5, 8, 20, 34, 50, 64, 80, 92, 98], [922, 923.5, 928, 933, 937.5, 940.5, 943.5, 946.5, 947.5]); rr = []
    for t in np.linspace(0, 1, 11):
        h, v = 1 - np.cos(t * np.pi / 2) ** 1.0, np.sin(t * np.pi / 2) ** .92; bul = 1.0 * np.sin(t * np.pi); D = S + (Q - S) * h[..., None]; o_ = (S - [62, 0]); o_ /= np.linalg.norm(o_, axis=1, keepdims=True); D = D + o_ * bul; rr.append(pt(D[:, 0], D[:, 1], ys + 2 + (yo - ys - 2) * v))
    ci = A0([50, 0]); inr = lambda k, dy: pt(Q[:, 0] + (ci[0] - Q[:, 0]) * k, Q[:, 1] * (1 - k), yo + dy); rr += [inr(.035, -.6), inr(.09, 1.0), inr(.14, 5)]

    def loc(ctx): x, d, y = R.art(ctx.pos); X_ = np.where(x >= cx, x, 2 * cx - x); return ((X_ - O[0]) * fv[0] + (d - O[1]) * fv[1] + org[1] - u0) / L, (X_ - O[0]) * lv[0] + (d - O[1]) * lv[1], y
    CO, DKc, HI, LN = rgb(SHO), rgb(SHOD), rgb(SHOL), rgb('#5b5350')

    def paint(ctx, cur):
        t, v, y = loc(ctx); k = np.clip(smoothstep(22, 13, t) * .55 + smoothstep(ys - 7, ys + 1, y) * .45 + smoothstep(4, -8, v) * smoothstep(14, 20, np.abs(v)) * .25, 0, .8)[:, None]; o = CO * (1 - k) + DKc * k; hl = G_(pline([(120, 13), (128, 8)], t, v), 2.0) * .75 + G_(pline([(131, -3), (134, -9)], t, v), 1.8) * .65; o = o * (1 - hl[:, None]) + HI * hl[:, None]; ln = G_(v - .5, .6) * (t < 9) * .6; ln = np.maximum(ln, smoothstep(ys - 1.6, ys + .4, y) * .5)
        o = np.where((ctx.uv[:, 0] > .905)[:, None], DKc * .9, o); return (o * (1 - ln[:, None]) + LN * ln[:, None]).astype(F32)
    F.add(R.loft('shoe', rr, Skin(CO, paint, shade=.24), line=.5), 'foot', both=True)
    sl = [(0, ys - 4.5, yb - 2.5), (36, ys - 2.5, yb - 1.5), (44, ys - 2, yb - 1.5), (46.5, ys - 1.6, yb - 7.5), (60, ys - .4, yb - 6.5), (74, ys + .8, yb - 2.5), (100, ys + 1.8, yb), (126, ys + 1.0, yb - 1), (147, ys - 1.5, yb - 4)]; X_ = A0(sl, float); C = resample(np.stack([np.concatenate([u, u[-2:0:-1]]), np.concatenate([m + W + 1.3, (m - W - 1.3)[-2:0:-1]])], 1), 60, closed=True); y0, y1 = np.interp(C[:, 0], X_[:, 0], X_[:, 1]), np.interp(C[:, 0], X_[:, 0], X_[:, 2]); s_ = lambda k, y: pt(73 + (C[:, 0] - 73) * k, C[:, 1] * k, y)
    sp = lambda ctx, cur: (lambda t, v, y: cur * (1 - .22 * smoothstep(yb - 4, yb - 1, y) - .14 * (v < 0))[:, None])(*loc(ctx)).astype(F32); F.add(R.loft('shoe_sole', [s_(.93, y0 - .6), s_(1.0, y0), s_(1.012, y0 + 2), s_(1.005, y1 - 2), s_(.975, y1)], Skin(rgb(SOLE), sp, shade=.22), cap1=True, dense=.8, line=.5), 'foot', both=True)
    # 鞋口里露出来的连裤袜（脚背）
    ft = [(900, 22, 44, 11), (906, 14, 53, 15.5), (911, 12, 59.5, 17), (917, 11, 66.5, 17.2), (924, 10, 74.5, 18.6), (931, 9, 82.5, 19.8), (938, 8, 90.5, 20.2), (944, 8, 96.5, 19.6), (950, 8, 101, 18.5), (957, 8, 103, 16)]; e = np.linspace(0, 2 * np.pi, 40, endpoint=False); cs, sn = sup(e, 2.3)
    F.add(R.loft('sockfoot', [pt((b + f) / 2 + (f - b) / 2 * cs, w * wide * sn * (1 - .10 * np.clip(cs, 0, 1)) + 1.0 * smoothstep(40, 90, (b + f) / 2 + (f - b) / 2 * cs), y) for y, b, f, w in ft], Skin(rgb(TI), lambda ctx, cur: cur * (1 - .06 * smoothstep(2, -10, loc(ctx)[1]))[:, None], shade=.15), cap0=True, line=0), 'foot', both=True)
    # 横带、外侧一颗圆扣
    F._bvh = {}; up = A0([0, 0, -1.0]); ov = [(66.5, -23.0, 947), (68.5, -21.6, 939.5), (70.5, -19.4, 932.5), (72, -13, 925.6), (72.6, 0, 921.8), (71.6, 13.4, 925.4), (68.5, 20.2, 931.5), (63, 22.6, 938), (57, 24.4, 945), (51.5, 25.0, 951.5)]; P = [pt([t], [v * wide], y)[0] for t, v, y in ov]; oo = [tuple(lv * s * w_ + up * z + fv * .85 * z) for s, w_, z in ((-1, 1, .1), (-1, 1, .25), (-1, .85, .6), (-1, .45, 1), (1, 0, 1), (1, .45, 1), (1, .85, .6), (1, 1, .3), (1, 1, .15), (1, 1, .05))]
    T_.strap('strap', [tuple(p) for p in P], 11.0, 2.0, SHO, 'foot', out=oo, n=26, both=True, tip=3, dark=SHOD)
    k = pt([59.6], [(25.4 + 2.2) * wide], 942.2)[0]; T_.blob('button', tuple(k), (2.2, 3.6, 3.6), c.flat('#cfd3e4', shade=.2), 'foot', both=True, n=12)


def build():
    c = Cast('kidF', tex=int(os.environ.get('ECHO_TEX', 2048)), side=514); c.skin('#fde3cc', '#ebb39c')
    c.body(chin=254, eye=178.5, hw=61, sh=(588, -6, 304), el=(647, -5, 418), wr=(704, 8, 526), tip=(752, 16, 574), hip=(556, 662), knee=(564, -4, 800), ankle=(561, -1, 893), waist=505, crotch=690, nb=272, rarm=20, rleg=28)
    c.opt['contact'].update(cast=10.0, band=2.6, ink=1.8, cover=8.0)
    g = G(c); F, T_, R, cx, X, q = g.F, g.T, g.R, g.cx, g.X, g.q; side = lambda x, d, y: d; print('CX', cx, 'hd', c.hd)
    head(c, F, X, q)
    NO = (SKIN, PU, PUD, TI, LT, DK, '#262428')
    # ---------- 粉毛衣：身子、罗纹圆领、罗纹下摆 ----------
    T = [(262, 40, 30, 34, 2.0), (268, 55, 36, 42, 2.0), (276, 72, 42, 50, 2.0), (284, 86, 46, 56, 2.0), (292, 94, 50, 60, 2.05), (300, 96, 54, 63, 2.1), (310, 94, 57, 65, 2.15), (322, 90, 60, 66, 2.2), (340, 88, 63, 67, 2.2), (360, 88, 66, 67, 2.25), (380, 89, 69, 67, 2.25), (400, 90, 72, 68, 2.25), (420, 91, 75, 69, 2.25), (440, 93, 77, 71, 2.25), (460, 95.5, 80, 74, 2.25), (480, 97.5, 84, 77, 2.25), (496, 98.5, 86, 78, 2.25), (508, 98, 85, 77, 2.25)]
    tilt = lambda d, y: pch([(-40, -2), (-20, 0), (0, 8), (12, 16), (24, 24)], d, 1) * smoothstep(330, 262, y); hemt = lambda d, y: pch([(-70, -2), (0, 0), (80, 6)], d, 1)
    c.T = [tuple(r) for r in np.concatenate([np.linspace(262, 508, 100)[:, None], pch(T, np.linspace(262, 508, 100))], 1)]; c._fit = True; c.neck(r=24, to=290, chest=46, up=40)
    SM = F.pic(PK, PKD, PKL, parts=('sweater',), tol=.15, side=side, no=NO, edge=2.6)
    F.coat('sweater', T, SM, 262, 508, rows=44, n=64, tilt=lambda d, y: tilt(d, y) + hemt(d, y) * smoothstep(440, 500, y), under=False)
    rim(g, ribs(30, PK, lo=PKL), 262, tilt, [(14.0, .5), (13.5, 2.2), (11.0, 3.0), (2.5, 2.8), (-.4, 1.6), (-.8, -1.0), (3.0, -4.0)])
    nl = lambda d: 262 + tilt(d, 262.0); th_ = np.radians(np.linspace(50, 310, 40))
    rg_ = lambda rx, rd, dc, y: (lambda x, d: np.stack([x, d, y(d)], 1))(cx + rx * np.sin(th_), dc + rd * np.cos(th_))
    F.add(R.loft('neckfill', [rg_(24 + 14 * t, 24 + 6 * t, -4 + 2 * t, lambda d, t=t: 256 + (nl(d) + 1.2 - 256) * t + 2.0 * np.sin(np.pi * t)) for t in np.linspace(0, 1, 7)], c.flat(SKIN, R.band('y', 256, 270, '#ebb9a0', soft=4, alpha=.6), shade=.2), closed=False, out=(0, 0, -1), line=0, dense=2.5), 'chest')
    g.band(ribs(52, PK, lo=PKL, w=.085), 500, hemt, [(-1, .4), (0, 2.2), (3, 3.0), (18, 3.2), (33, 3.0), (36, 1.8), (36.6, -.4), (34, -4)], n=72, name='hemband', mode='torso')
    # ---------- 灯笼袖 + 罗纹袖口 + 手（上臂那段前后收一点：跑步手往后甩时背后不鼓一个包） ----------
    SV = F.pic(PK, PKD, PKL, parts=('sleeve',), tol=.15, side=side, no=NO, edge=2.6)
    ST = [((592, 290), (590, 338), -6, 24), ((606, 296), (596, 348), -6, 30), ((620, 310), (600, 362), -6, 33), ((634, 332), (602, 382), -6, 35), ((648, 360), (604, 405), -5, 37.5), ((664, 392), (608, 432), -4, 40), ((682, 425), (618, 456), -2, 41), ((700, 455), (632, 476), 1, 40), ((712, 475), (645, 492), 4, 37), ((718, 488), (656, 501), 6, 32), ((716, 492), (660, 503), 7, 27)]
    F.tube('sleeve', g.S(ST), SV, 'sleeve', n=40, rows=40, cap0=True)
    F.tube('cuff', g.S([((714, 486), (652, 500), 6, 30), ((720, 490), (654, 504), 7, 30), ((725, 498), (660, 512), 8, 29.5), ((730, 508), (668, 521), 9, 28.5), ((733, 517), (676, 529), 10, 27), ((733, 523), (683, 533), 10.5, 24), ((728, 525), (688, 532), 10.5, 19), ((724, 524), (692, 530), 10, 16)]), ribs(22, PK, lo=PKL, v0=.14, v1=.66, w=.10, shade=.26), 'arm', n=36, rows=18)
    T_.hand((X(704), 8, 527), (X(752), 16, 574), s=.9, thin=.95, sk=SKIN, dark='#e8ae94')
    # ---------- 紫色 A 字裙：一圈圈往下放，几道软褶，下摆折回里面一圈 ----------
    SR = [(526, 90, 74, 68), (536, 95, 78, 72), (546, 101, 82, 77), (560, 106, 85, 80), (580, 112.5, 89, 86), (600, 118.5, 92, 92), (620, 123.5, 96, 96), (640, 128.5, 98, 101), (660, 132, 102, 105), (674, 134, 104, 107)]
    Y0, Y1 = 526.0, 674.0; tha = np.radians(np.linspace(0, 360, 109)[:-1])

    def ring(y, off=0.0, dy=0.0):
        w, f, b = pch(SR, y)[0]; k = (y - Y0) / (Y1 - Y0); am = (.5 + .5 * np.cos(9 * tha + .4)) * (.2 + 3.6 * k ** 1.4) + off; cs, sn = sup(tha, 2.05)
        return np.stack([cx + (w + am) * sn, (np.where(cs >= 0, f, b) + am) * cs, y + dy + k ** 2 * (12 * np.abs(np.cos(tha)) ** 1.4 - 4)], 1)
    ys = np.linspace(526, 674, 21); rr = [ring(526, -3)] + [ring(y) for y in ys] + [ring(674, -1.4, 1.2)] + [ring(y, -3.0) for y in np.linspace(673, 580, 5)]; no = len(ys) + 2; box = {}
    SKM = F.pic(PU, PUD, PUL, parts=('skirt',), tol=.14, side=side, no=(PK, PKD, SKIN, TI, LT, DK), edge=2.8); SKM.layers.append(lambda ctx, cur: np.where((ctx.uv[:, 0] > box['u'])[:, None], rgb(PUD), cur).astype(F32))
    F.add((p := R.loft('skirt', rr, SKM, line=.55)), 'coat'); kk = len(tha) + 1; u = np.asarray(p.uv)[:, 0]; box['u'] = float(u[(no - 1) * kk] + u[no * kk]) / 2; v, n_ = np.asarray(p.v), np.asarray(p.n); i = np.arange(12 * kk, 13 * kk); ce = v[i].mean(0)
    if np.sum((v[i] - ce)[:, :2] * n_[i][:, :2]) < 0: p.f = np.asarray(p.f)[:, ::-1]; p.n = -n_
    # ---------- 白连裤袜 ----------
    PM = c.flat(TI, lambda ctx, cur: cur * (1 - .06 * smoothstep(.3, .8, np.abs(ctx.nrm[:, 0])))[:, None], shade=.15)
    LR = [(y, X(x), w, d, f, b) for y, x, w, d, f, b in [(694, 557.5, 34.5, 11, 37, 37), (710, 558, 32.5, 10.5, 35.5, 35.5), (730, 558.5, 30.5, 9.5, 33.5, 33.5), (750, 560.5, 29.5, 6, 32.5, 32.5), (770, 563, 29.5, .5, 32, 32), (790, 564.5, 29.5, -3.5, 32, 31.5), (810, 564.5, 28.5, -5, 31, 30.5), (830, 564, 26, -5, 29.5, 29.5), (850, 563, 23.5, -4, 27.5, 27), (870, 562, 21.5, -2.5, 25, 24.5), (890, 561, 21, -1, 23.5, 23.5), (906, 561, 21, -.5, 23.5, 23.5), (918, 561, 20.8, -.3, 23.2, 23.2), (930, 561, 20.5, 0, 23, 23)]]          # 袜口收进鞋里，鞋口露的是脚背
    F.pants(PM, [(526, 84, 66, 62, 2.2), (580, 90, 64, 64, 2.3), (630, 92, 58, 60, 2.3), (680, 92, 50, 52, 2.3)], LR, 690, end=3.0)
    maryjane(g, (X(565), -1), 4, -35, 104, yb=980, wide=1.18)
    limp(c.P.body); clean(c, 'neckfill', 'sockfoot')
    return g.done()
