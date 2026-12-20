# 校服那一套：西装翻领、金扣子、书包、乐福鞋（男学生、女学生两个人用）。都按原画像素写，只写画面右半边
import math

import numpy as np

from .base import F32, Skin, catmull, rgb, smoothstep
from .figure import arcpath, resample

A0 = np.asarray
G = lambda v, w: np.exp(-(v / w) ** 2)


def sup_(a, e):
    c, s = np.cos(a), np.sin(a); return np.sign(c) * np.abs(c) ** (2 / e), np.sign(s) * np.abs(s) ** (2 / e)


def collar(T_, ST, col, dark, ref, seam=.60, name='collar', n=45, line=.5, mode='chest', cap=True):
    """绕脖子一圈的领子：ST 从前面到后中线，每站 7 个点（里下 → 里上 → 翻折 → 外面 → 外下 → 收回）；ref 这些 x 照哪条中线写的"""
    F, R, cx = T_.F, T_.R, T_.cx; S = A0(ST, float).copy(); S[..., 0] += cx - ref; full = np.concatenate([S, S[:-1][::-1] * [-1, 1, 1] + [2 * cx, 0, 0]]); k7 = S.shape[1]
    L = np.stack([arcpath(full[:, k], n) for k in range(k7)], 1); L = np.stack([resample(np.vstack([catmull(g, 60), g[:1]]), 25)[:-1] for g in L]); CO, DK = rgb(col), rgb(dark)

    def paint(ctx, cur): v = ctx.uv[:, 1]; k = np.clip(smoothstep(.34, .10, v) * .75 + smoothstep(.82, .95, v) * .55, 0, .9)[:, None]; return (CO * (1 - k) + DK * k).astype(F32)
    return F.add(R.loft(name, list(L), Skin(CO, paint, shade=.22), cap0=cap, cap1=cap, line=line), mode)


def lapels(T_, poly, on, mat, t=2.0, roll=None, name='lapel', line=.5):
    """驳头：一片翻在胸前的布"""
    T_.F._bvh = {}; return T_.F.patch(name, poly, t, on, mat, 'torso', rnd=1.2, bev=1.2, grid=5.0, line=line, flat_=.25)


def button(T_, x, y, on, r=4.2, col='#c8a86c', ang=0.0, mode='torso', both=False, name='button'):
    """金扣子：一圈边、中间凹一点"""
    F, c, R = T_.F, T_.c, T_.R; F._bvh = {}; P, N = F.drop(on, [x], [y], ang); p, n = P[0], N[0]; s = np.cross(n, [0, 0, 1.0]); s /= np.linalg.norm(s); u = np.cross(s, n); a = np.linspace(0, 2 * math.pi, 14, endpoint=False); CO = rgb(col)
    rg = lambda q, h: p + n * h + np.outer(np.cos(a) * q, s) + np.outer(np.sin(a) * q, u); dk = lambda ctx, cur: cur * (1 - (smoothstep(.60, .66, ctx.uv[:, 0]) * smoothstep(.80, .74, ctx.uv[:, 0]) * .35)[:, None])
    return F.add(R.loft(name, [rg(r * .9, -.6), rg(r, .4), rg(r, 1.5), rg(r * .82, 2.2), rg(r * .60, 1.7), rg(r * .3, 1.6)], Skin(CO, dk, shade=.2), cap1=True, line=.45), mode, both=both)


def tie(T_, ref, kn, bl, col='#a84a4b', dark='#7d3338', on=('shirt',)):
    """领带：kn 结 [(y, 半宽)…]，bl 带子 [(y, 半宽)…]（到尖）"""
    F, c, R = T_.F, T_.c, T_.R; F._bvh = {}; x0 = T_.cx; CO, DK = rgb(col), rgb(dark); ys = A0([q[0] for q in bl], float); P, _ = F.drop(on, np.full(len(ys), x0 + .01), ys); d = P[:, 1]; g = np.isnan(d); d[g] = np.interp(ys[g], ys[~g], d[~g])

    def paint(ctx, cur): x, dd, y = R.art(ctx.pos); k = np.clip(smoothstep(kn[-1][0] + 15, kn[-1][0], y) * .55 + smoothstep(.2, -.9, ctx.nrm[:, 0]) * .45, 0, .9)[:, None]; o = CO * (1 - k) + DK * k; ln = (G(x - x0 - (y - kn[-1][0]) * .06, .9) * smoothstep(kn[-1][0] + 26, kn[-1][0] + 6, y) * .5)[:, None]; return (o * (1 - ln) + DK * .6 * ln).astype(F32)
    bx = lambda w, t, dd, y: T_.ringbox((x0, dd, y), w, t, n=16, sq=3.2); M = Skin(CO, paint, shade=.24)
    F.add(R.loft('tie', [bx(w, 1.8, dd + 2.6, y) for (y, w), dd in zip(bl, d)], M, cap0=True, cap1=True, line=.5), 'chest')
    yk = A0([q[0] for q in kn], float); Pk, _ = F.drop(on, np.full(len(yk), x0 + .01), yk); dk = Pk[:, 1]; g = np.isnan(dk); dk[g] = np.interp(yk[g], yk[~g], dk[~g]) if (~g).any() else d[0]
    return F.add(R.loft('tieknot', [bx(w, 3.6 - 1.2 * i / len(kn), dd + 4.4, y) for i, ((y, w), dd) in enumerate(zip(kn, dk))], Skin(CO, lambda ctx, cur: cur * (1 - .28 * smoothstep(.2, -.9, ctx.nrm[:, 0])[:, None]), shade=.24), cap0=True, cap1=True, line=.5), 'chest')


def loafer(T_, org, turn, u0, u1, yb=981.0, col='#45423e', dark='#2c2a29', sole='#262425', hi='#6b6660', h=11.0, wide=1.0, vamp=None, vy=46.0, line='#161514', top=62.0, seam=True, dip=0.0):
    """乐福鞋：org (x, d) 脚踝中心；u0 / u1 侧面图上脚跟、脚尖；vy 鞋面最高处离地多少；vamp 鞋口里露出来的颜色（女学生的裤袜）"""
    F, c, R, cx = T_.F, T_.c, T_.R, T_.cx; L = (u1 - u0) / 147.0; U = lambda t: u0 + t * L; CO, DK, LN, HI = rgb(col), rgb(dark), rgb(line), rgb(hi); ys = yb - h; tp = yb - top
    plan = [(U(a), b * wide * (L * .5 + .5), m) for a, b, m in ((0, 0, 0), (1.6, 8.5, 0), (6, 15, 0), (14, 19.6, 0), (28, 21.6, 0), (46, 21.2, .5), (64, 22.2, 1), (80, 25.6, 2), (98, 28.8, 3.3), (114, 28.6, 3.5), (127, 24.4, 2.8), (137, 17.4, 1.8), (143.5, 8.8, .8), (147, 0, 0))]
    prof = [(U(68), tp), (U(76), yb - vy - 3), (U(84), yb - vy + 1), (U(95), yb - vy * .86), (U(106), yb - vy * .76), (U(118), yb - vy * .68), (U(129), yb - vy * .60), (U(137.5), yb - vy * .50), (U(142.5), yb - vy * .38), (U(145), ys)]; back = [(tp, U(4.5)), (yb - 46, U(4)), (yb - 30, U(2.4)), (ys, U(1.8))]

    def loc(ctx): x, d, y = R.art(ctx.pos); O, fv, lv, o0 = F.bt; X_ = np.where(x >= cx, x, 2 * cx - x); return ((X_ - O[0]) * fv[0] + (d - O[1]) * fv[1] + o0 - u0) / L, (X_ - O[0]) * lv[0] + (d - O[1]) * lv[1], y

    def paint(ctx, cur):
        t, v, y = loc(ctx); k = np.clip(smoothstep(40, 18, t) * .55 + smoothstep(yb - 26, ys + 2, y) * .35, 0, .8)[:, None]; o = CO * (1 - k) + DK * k; av = np.abs(v - 2.2 * smoothstep(60, 110, t)); ln = np.zeros(len(t))
        e = np.hypot((t - 92) / 38.0, av / (19.5 * wide)); ln = np.maximum(ln, G(e - 1, .035) * (t > 86) * .95); hl = G(e - .62, .22) * (t > 104) * G(v - 6, 7) * .5 + G(t - 139, 5) * G(v + 4, 9) * .35; o = o * (1 - hl[:, None]) + HI * hl[:, None]    # 鞋面那圈缝、亮光
        if seam:
            s = (np.abs(t - 90 + av * .10) < 6.0) & (av < 25); o = np.where(s[:, None], o * 1.12, o); q = np.abs(np.abs(t - 90 + av * .10) - 6.0); ln = np.maximum(ln, G(q, 1.0) * (av < 25.5)); ln = np.maximum(ln, G(t - 90, 1.4) * smoothstep(8, 6.5, av))                     # 横着那条皮带和小口
        ln = np.maximum(ln, G(t - 34 - (y - ys) * .3, 1.0) * .5 * (av > 5)); ln = np.maximum(ln, smoothstep(ys - 2.6, ys - 1.0, y) * .45); return (o * (1 - ln[:, None]) + LN * ln[:, None]).astype(F32)
    yy = sorted({round(v, 2) for v in (ys + 4, ys, ys - 4, ys - 8, ys - 12, ys - 16, ys - 20, ys - 24, ys - 28, ys - 32, ys - 37, ys - 43, tp + 2) if v >= tp}, reverse=True); sp = lambda ctx, cur: cur * (1 - .25 * smoothstep(yb - 3, yb - 1, R.art(ctx.pos)[2])[:, None])
    return F.boot(Skin(CO, paint, shade=.24), Skin(rgb(sole), sp, shade=.2), (org[0], org[1], org[1]), turn, back, prof, plan, [(U(0), ys - 1, yb), (U(40), ys - 1, yb), (U(46), ys - .5, yb), (U(48), ys - .5, yb - 5), (U(62), ys, yb - 4.5), (U(74), ys + .5, yb - 1), (U(100), ys + .5, yb), (U(125), ys - 1.5, yb - 2), (U(147), ys - 4, yb - 7)], (20.5 * wide, 2.25), yy, name='boot', line=.5, dip=dip)


def schoolbag(T_, out, d0, d1, col='#934d50', dark='#6b363c', navy='#484759', dnavy='#33323f', zipc='#c9c1ba', ink='#2b1519', pocket=(372, 470, 74), side=(386, 468, -136, -72), zip_y=398.0, label=(49, 446, 13.5, 8.5), top=10.0, loop=True, pd=20.0, side_zip=-107.0, rim=.90, name='bag'):
    """书包：out 背面图上的外形（右半边，从顶上正中到底下正中 [(x 离中线, y)…]）；d0 贴背那面、d1 最后面；pocket 前袋 (上, 下, 半宽)；side 侧袋 (上, 下, 后, 前)"""
    F, c, R, cx = T_.F, T_.c, T_.R, T_.cx; CO, DK, NV, DN, ZC, LN = (rgb(q) for q in (col, dark, navy, dnavy, zipc, ink)); H = A0(out, float); full = np.vstack([H, H[-2:0:-1] * [-1, 1]]); E = resample(np.vstack([catmull(np.vstack([full, full[:1]]), 400)]), 65)[:-1]; y0, y1 = E[:, 1].min(), E[:, 1].max(); mid = (y0 + y1) / 2 + 6; D = d0 - d1
    th = np.arctan2(E[:, 0], -(E[:, 1] - mid)); o_ = np.argsort(th); Rr = np.hypot(E[:, 0], E[:, 1] - mid); ths, Rs = th[o_], Rr[o_]; rad = lambda x, y: np.interp(np.arctan2(x, -(y - mid)), np.concatenate([ths - 2 * np.pi, ths, ths + 2 * np.pi]), np.tile(Rs, 3)); ex = lambda x, y: np.hypot(x, y - mid) / rad(x, y)

    def ring(k, d, dy=0.0): q = E.copy(); q[:, 0] *= k; q[:, 1] = mid + (q[:, 1] - mid) * k; q[:, 1] += dy * smoothstep(mid, y0, q[:, 1]); return np.stack([cx + q[:, 0], np.full(len(q), float(d)), q[:, 1]], 1)

    def paint(ctx, cur):
        x, d, y = R.art(ctx.pos); x = x - cx; n = ctx.nrm; e = ex(x, y); bk = n[:, 1] > .55; o = np.repeat(CO[None], len(x), 0); k = np.clip(smoothstep(y1 - 34, y1 - 4, y) * .55 + smoothstep(d0 - 16, d0 - 2, d) * .5 + smoothstep(y0 + 34, y0 + 12, y) * bk * (e < rim - .04) * .55, 0, .9)[:, None]; o = o * (1 - k) + DK * k; ln = np.zeros(len(x))
        z = (smoothstep(.016, .011, np.abs(e - rim)) * bk * (y < pocket[0] + 22)); z2 = smoothstep(2.0, 1.4, np.abs(d - side_zip)) * ~bk * (y < side[0] - 2) if side_zip else 0 * z; m = np.maximum(z, z2)[:, None]
        ln = np.maximum(ln, G(np.abs(e - rim) - .021, .006) * bk * .8); ln = np.maximum(ln, G(e - (rim - .06), .008) * bk * (y < pocket[0] + 40) * .55)
        if side_zip: ln = np.maximum(ln, G(np.abs(d - side_zip) - 2.8, .7) * ~bk * (y < side[0] - 2) * .8)
        ln = np.maximum(ln, G(d - (d1 + D * .14), .8) * ~bk * .75); ln = np.maximum(ln, G(d - (d0 - 7), .8) * ~bk * .55); o = o * (1 - ln[:, None]) + LN * ln[:, None]; return (o * (1 - m) + ZC * m).astype(F32)
    F.add(R.loft(name, [ring(.90, d0, 0), ring(.975, d0 - 4, 0), ring(1.0, d0 - 11, 0), ring(1.0, d0 - D * .45, top * .25), ring(1.0, d0 - D * .72, top * .6), ring(.985, d1 + D * .13, top * .85), ring(.95, d1 + D * .05, top), ring(.885, d1, top * 1.1), ring(.60, d1 - 3, top)], Skin(CO, paint, shade=.28), cap0=True, cap1=True, line=.55), 'chest')
    # 前袋
    py0, py1, pw = pocket; pc, ph = (py0 + py1) / 2, (py1 - py0) / 2; a = np.linspace(0, 2 * np.pi, 49)[:-1]; cs, sn = sup_(a, 5.2); slab = lambda k, d: np.stack([cx + sn * (pw - k), np.full(48, float(d)), pc - cs * (ph - k)], 1)

    def ppaint(ctx, cur):
        x, d, y = R.art(ctx.pos); x = x - cx; bk = ctx.nrm[:, 1] > .5; k = np.clip(smoothstep(py1 - 26, py1 - 4, y) * .7 + smoothstep(py0 + 16, py0 + 4, y) * .25 + smoothstep(-.3, -.8, ctx.nrm[:, 2]) * .5, 0, .9)[:, None]; o = NV * (1 - k) + DN * k; ln = G(np.abs(y - zip_y) - 2.9, .8) * (np.abs(x) < pw - 4) * .85; z = (smoothstep(2.1, 1.5, np.abs(y - zip_y)) * (np.abs(x) < pw - 3))[:, None]; o = o * (1 - ln[:, None]) + rgb('#17161d') * ln[:, None]; o = o * (1 - z) + ZC * z
        if label: lx, ly, lw, lh = label; q = np.maximum(np.abs(x + lx) - lw, np.abs(y - ly) - lh); m = (smoothstep(.4, -.4, q) * bk)[:, None]; o = o * (1 - m) + rgb('#b5aca5') * m; l_ = (G(q, .8) * bk * .9)[:, None]; o = o * (1 - l_) + rgb('#1c1b22') * l_
        return o.astype(F32)
    F.add(R.loft(name + '_pocket', [slab(1.5, d1 + 8), slab(0, d1 + 2), slab(0, d1 - pd * .45), slab(2.2, d1 - pd * .8), slab(6.5, d1 - pd), slab(22, d1 - pd - 1.5)], Skin(NV, ppaint, shade=.28), cap1=True, line=.5), 'chest')
    T_.strap(name + '_pull', [(cx + pw * .80, d1 - pd - 1.5, zip_y + 1), (cx + pw * .80, d1 - pd - 3.2, zip_y + 7), (cx + pw * .80, d1 - pd - 2.4, zip_y + 15)], 4.6, 1.8, zipc, 'chest', out=(0, -1, 0), n=7, line=.35)
    # 侧袋
    sy0, sy1, sa, sb = side; ws = lambda y: np.interp(y, *(lambda q: (q[:, 1], q[:, 0]))(H[np.argsort(H[:, 1], kind='stable')][1:-1])); m = 17; tt = np.linspace(0, 1, m); yy = np.linspace(sy0, sy1, 12); dd = sa + (sb - sa) * tt; bul = np.sin(tt * np.pi) ** .45
    rr = [np.stack([cx + ws(y) + .4 + 6.5 * bul * np.interp(i / 11, [0, .12, .6, .9, 1], [.62, .74, 1, .8, .25]), dd, np.full(m, float(y))], 1) for i, y in enumerate(yy)]; sn_ = [np.stack([r[:, 0] - 3.5, r[:, 1], r[:, 2] + 3], 1) for r in rr[:1]]
    def spaint(ctx, cur): x, d, y = R.art(ctx.pos); k = np.clip(smoothstep(sa + (sb - sa) * .55, sb, d + (y - sy0) * .25) * .75, 0, .8)[:, None]; o = NV * (1 - k) + DN * k; ln = (G(y - (sy0 + 8), .9) * .7 + smoothstep(sy0 + 1.2, sy0, y) * .3)[:, None]; return (o * (1 - ln) + rgb('#17161d') * ln).astype(F32)
    F.add(R.loft(name + '_side', sn_ + rr, Skin(NV, spaint, shade=.28), closed=False, out=(1.0, 0, 0), line=.5), 'chest', both=True)
    if loop: T_.strap(name + '_loop', [(cx - 23, d0 - 6, y0 + 9), (cx - 21, d0 - 10, y0 - 8), (cx - 13, d0 - 15, y0 - 19), (cx, d0 - 17, y0 - 22), (cx + 13, d0 - 15, y0 - 19), (cx + 21, d0 - 10, y0 - 8), (cx + 23, d0 - 6, y0 + 9)], 9.5, 4.2, navy, 'chest', out=[(-1, -.2, 0), (-1, -.2, -.2), (-.5, -.2, -1), (0, -.2, -1), (.5, -.2, -1), (1, -.2, -.2), (1, -.2, 0)], n=21)


def pleats(T_, rows, col, dark, n=22, amp=(.8, 4.6), drop=18.0, ink='#1b2438', name='skirt', inner='#26304a'):
    """百褶裙：rows [(y, 半宽, 前, 后, 方圆)…] 从腰到裙边；一条条顺着往两边倒的刀褶，裙边前后正中比两侧低 drop"""
    F, R, cx = T_.F, T_.R, T_.cx; CO, DK, LN = rgb(col), rgb(dark), rgb(ink); Y0, Y1 = rows[0][0], rows[-1][0]; X = A0(rows, float); h = n // 2; ph, am = [], []
    for j in range(h):
        for t, a_ in ((0, 1.0), (.30, .82), (.66, .45), (.95, .06)): ph.append((j + t) / h * math.pi); am.append(a_)
    ph, am = A0(ph), A0(am); a = np.concatenate([ph, 2 * math.pi - ph[::-1]]); am = np.concatenate([am, am[::-1]]); rr = []

    def ring(y, k=1.0, dy=0.0, off=0.0):
        w, f, b, e = (float(np.interp(y, X[:, 0], X[:, i])) for i in (1, 2, 3, 4)); s_ = float(smoothstep(Y0, Y1, float(y))); r = am * (amp[0] + (amp[1] - amp[0]) * s_) * k + off; cs, sn = sup_(a, e); return np.stack([cx + (w + r) * sn, np.where(cs >= 0, f + r, b + r) * cs, y + dy + drop * s_ * (np.abs(np.cos(a)) ** 1.3 - .5) + am * 1.2 * s_], 1)
    ys = np.linspace(Y0, Y1, 10); rr = [ring(y) for y in ys] + [ring(Y1, .9, -.4, -1.6)]

    def paint(ctx, cur):
        x, d, y = R.art(ctx.pos); t = ctx.uv[:, 0]; g = np.arctan2(np.abs(x - cx) / np.interp(y, X[:, 0], X[:, 1]), np.where(d >= 0, d / np.interp(y, X[:, 0], X[:, 2]), d / np.interp(y, X[:, 0], X[:, 3]))); q = (np.clip(g / math.pi, 0, .99999) * h) % 1
        sh = np.clip(smoothstep(.62, .93, q) * .85 + smoothstep(Y0 + 22, Y0 + 6, y) * .55, 0, .95)[:, None]; o = CO * (1 - sh) + DK * sh; l_ = np.maximum(smoothstep(.935, .97, q), smoothstep(.045, .015, q)) * smoothstep(Y0 + 2, Y0 + 26, y); hi = (smoothstep(.02, .07, q) * smoothstep(.22, .10, q) * .10)[:, None]; o = o + (1 - o) * hi; l_ = (l_ * .95)[:, None]; return (o * (1 - l_) + LN * l_).astype(F32)
    F.add(R.loft(name, rr, Skin(CO, paint, shade=.22), line=.5), 'pants'); return F.add(R.loft(name + '_in', [ring(Y1, .6, -1.5, -2.4), ring(Y1 - 40, .4, 0, -5), ring(Y1 - 90, .3, 0, -8)][::-1], Skin(rgb(inner), shade=.1), line=0), 'pants')
