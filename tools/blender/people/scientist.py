# 科学家：短棕发、圆眼镜、敞开的白大褂、浅蓝衬衫、深灰长裤、系带皮鞋，胸袋里插着两支笔。照原画三面图 + 高清重画图搭，「最细」那一档
#   给别人抄的：glasses()（眼镜）、derby()（系带皮鞋）、G（借 kit/fit.py 的小工具：扣子、找落点）、vshirt()（敞开领口的衬衫前片）
import math
import os
import numpy as np
from kit.cast import *
from kit import school
from kit.fine import Fine, pch, sup
from kit.fit import Fit
from kit.tailor import Tailor
from kit.base import F32, Skin, rgb, smoothstep
from kit.locks import Hair
from people.fit_champ import Tails, collar, limp, pline, G_


class G(Fit):
    """借 Fit 的 X / q / S / button / seat / above / band / arm，身子用自己的"""
    def __init__(self, c): self.c = c; self.F, self.R, self.cx = Fine(c), c.R, c.cx; self.T = Tailor(self.F)


def glasses(c, F, x, y, w, h, r=.95, sq=2.25, col='#45403d', hi='#8a827c', clear=1.8, wrap=7.0, bridge=2.4, hinge=-4.0, back=6.0, ear=-7.5, on=('face',), hair=('hair_low',), mode='head'):
    """眼镜：两个镜框圈、鼻梁、两条镜腿（没有镜片）。放在脸、耳朵、头发都搭好以后。单位都是原画像素
    x / y 镜圈中心离中线、高；w / h 半宽、半高（量到黑线中间）；r 框多粗（半径）；sq 2 = 正圆，越大越方；clear 离脸最近的地方空多少；wrap 外侧比里侧往后多少；
    bridge 鼻梁拱起来多少；hinge 镜腿接在镜圈中心上面多少（负 = 上）；back / ear 镜腿到耳朵那里的 d、比眼睛高多少"""
    R, cx = c.R, c.cx; CO, HI = rgb(col), rgb(hi); n = 44; a = np.linspace(0, 2 * np.pi, n, endpoint=False); cs, sn = sup(a, sq); X, Y = x + w * sn, y - h * cs; plane = lambda u: -wrap * (np.clip(u - (x - w), 0, None) / (2 * w)) ** 1.6
    P, _ = F.drop(on, cx + X, Y); b, _ = F.drop(on, A0([cx + .01, cx + 2., cx + 4.]), A0([y - h * .25] * 3)); D = float(np.nanmax(np.concatenate([P[:, 1] - plane(X), b[:, 1] - 1.0]))) + clear + r; lift = lambda u: D + plane(u)
    M = lambda: Skin(CO, lambda ctx, cur: (cur + (HI - cur) * (smoothstep(.35, .85, -ctx.nrm[:, 1] * .55 + ctx.nrm[:, 2] * .75) * .5)[:, None]).astype(F32), shade=.12)

    def tube(name, C, rr, closed=False, k=7, both=True, out=(0., 1., 0.)):
        C = A0(C, float); T = (np.roll(C, -1, 0) - np.roll(C, 1, 0)) if closed else np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); o = A0(out); t = np.linspace(0, 2 * np.pi, k, endpoint=False); rg = []
        for p, q in zip(C, T): s = np.cross(q, o); s /= np.linalg.norm(s); u = np.cross(s, q); rg.append(p + np.outer(np.cos(t) * rr[0], s) + np.outer(np.sin(t) * rr[1], u))
        return F.add(R.loft(name, rg + ([rg[0]] if closed else []), M(), line=.12, dense=1.2, **({} if closed else dict(cap0=True, cap1=True))), mode, both=both)
    tube('glasses', np.stack([cx + X, lift(X), Y], 1), (r, r * .95), True)
    t = np.linspace(-1, 1, 11); xb = x - w + r * .2; tube('glasses_bridge', np.stack([cx + xb * t, lift(x - w) + 1.0 * (1 - t * t), y - h * .13 - bridge * (1 - t * t)], 1), (r * 1.05, r), both=False)
    # 镜腿：从镜圈外沿的合页 → 沿着头边上往后（脸、鬓角外面 1.2 像素）→ 插到耳朵后面
    xo = x + w; d0 = float(lift(xo)); yh = y + hinge; ye = c.eye + ear; ds = np.concatenate([[d0, d0 - 1.5, d0 - 5], np.linspace(d0 - 10, back, 12), [back - 3]]); yy = np.interp(ds, [back, d0], [ye, yh])
    F._bvh = {}; H, _ = F.drop(tuple(on) + tuple(hair), cx - ds, yy, 90); sx = np.where(np.isnan(H[:, 0]), 0, H[:, 0] - cx) + r + 1.2; xe = float(sx[np.abs(ds - back) < 9].max()); base = np.interp(ds, [back, d0 - 5, d0 - 1.5, d0], [xe, xo + 3.2, xo + 2.6, xo + .2]); lo = np.maximum(sx, base); lo[:3] = base[:3]
    for _ in range(3): lo[3:-1] = np.maximum(sx[3:-1], (lo[2:-2] + 2 * lo[3:-1] + lo[4:]) / 4)
    lo[-1] = lo[-2] - 5                                                            # 末端扎进耳朵根里，不露头
    tube('temple', np.stack([cx + lo, ds, yy], 1), (r * 1.25, r * .85), out=(1., 0., 0.))
    F.add(c.R.loft('temple_hinge', [A0([cx + xo + u, d0 + .6, yh]) + A0([[0, -1.6, -2.6], [0, 1.4, -2.6], [0, 1.4, 2.6], [0, -1.6, 2.6]]) * k for u, k in ((-.8, .8), (-.2, 1), (3.2, 1), (4.0, .75))], M(), cap0=True, cap1=True, line=.12), mode, both=True)


def settle(c, p, lift=2.8, lo=.2, y1=300, end=None, k=25):
    """搭好的领子（零件 p，一圈 k 个点）朝外的那一面，至少离衣服面（c.T）lift 那么远：陷进去的顺着衣服面的法线推出来（推多少沿着领子磨顺），尖角还是尖的。end：最前头那两圈放低到多少（塞到驳头底下）"""
    R = c.R; x, d, y = R.art(np.asarray(p.v)); x = x - c.cx; n = np.asarray(p.n); n = np.stack([n[:, 0], -n[:, 1], -n[:, 2]], 1)
    def f(x, d, y): w, a, b, e = pch(c.T, y).T; return (np.abs(x / w) ** e + np.abs(d / np.where(d >= 0, a, b)) ** e) ** (1 / e) - 1
    V0 = np.stack([x, d, y], 1); n_ = len(x) // k * k; i = np.arange(len(x)) // k; i = np.minimum(i, n_ // k - 1 - i).clip(0); L_ = lift + .5 if end is None else np.interp(i, [1, 5], [end, lift + .5])
    for _ in range(4):
        v = f(x, d, y); g = np.stack([f(x + .5, d, y) - v, f(x, d + .5, y) - v, f(x, d, y + .5) - v], 1) / .5; L = np.maximum(np.linalg.norm(g, axis=1), 1e-6); g /= L[:, None]; gap = v / L; t = smoothstep(-.25, .35, (n * g).sum(1)); m = np.clip(t * L_ + (1 - t) * lo - gap, 0, 12) * (t > .02) * (y < y1) * (y > c.T[0][0]); x, d, y = x + g[:, 0] * m, d + g[:, 1] * m, y + g[:, 2] * m
    D = np.stack([x, d, y], 1) - V0; Q = D[:n_].reshape(-1, k, 3)
    for _ in range(4): Q = np.concatenate([Q[:1], (Q[:-2] + 2 * Q[1:-1] + Q[2:]) / 4, Q[-1:]])
    D[:n_] = Q.reshape(-1, 3); p.v = R.P(V0 + D + [c.cx, 0, 0])
    if end is not None: j = np.where(np.arange(len(x)) < n_, i, 0); p.line = np.float32(.5) * smoothstep(0, 2, j)          # 两头的断面不描边（不然翻出来一块黑的）
    return p


def vshirt(g, off, V, y1, mat, half=47.0, n=35, m=17, name='shirt', mode='coat'):
    """敞开领口的衬衫前片：off [(y, 比外套的面往里多少)…]；V [(离中线, 领口边的 y)…] 从正中往外。只有前面一片，两边藏在外套里面"""
    c, cx = g.c, g.cx; u = np.linspace(-1, 1, n); u = np.sign(u) * np.abs(u) ** 1.25 * half; top = pch(V, np.abs(u), 1); d = lambda y: np.asarray([float(c.at(cx + a, b)) - float(np.interp(b, [q[0] for q in off], [q[1] for q in off])) for a, b in zip(u, y)]); rr = [np.stack([cx + u, d(top) - 3.2, top + 1.5], 1)]
    for s in np.linspace(0, 1, m) ** 1.15: y = top + (y1 - top) * s; rr.append(np.stack([cx + u, d(y), y], 1))
    return g.F.add(g.R.loft(name, rr, mat, closed=False, out=(0, 1, 0), line=.5), mode)


def gap(c, x, d, y):
    """离衣服面（c.T）有多远（原画像素，外面是正的）和朝外的方向。x 是离中线多远"""
    def f(x, d, y): w, a, b, e = pch(c.T, np.clip(y, c.T[0][0], c.T[-1][0])).T; return (np.abs(x / w) ** e + np.abs(d / np.where(d >= 0, a, b)) ** e) ** (1 / e) - 1
    v = f(x, d, y); g = np.stack([f(x + .5, d, y) - v, f(x, d + .5, y) - v, f(x, d, y + .5) - v], 1) / .5; L = np.maximum(np.linalg.norm(g, axis=1), 1e-6); return v / L, g / L[:, None]


def over(c, P, lift, push=False):
    """把点放到衣服面外面 lift 那么远。push：只往外推，本来就在外面的不动。P [(离中线, d, y)…]"""
    P = A0(P, float).reshape(-1, 3).copy()
    for _ in range(6): q, g = gap(c, *P.T); m = lift - q; P += g * (np.maximum(m, 0) if push else m)[:, None]
    return P


def near3(P, Q):
    """每个点到折线 Q 有多远（P、Q 都是 (x, d, y)）"""
    b = np.full(len(P), 1e9)
    for u, v in zip(Q[:-1], Q[1:]): e = v - u; t = np.clip((P - u) @ e / max(e @ e, 1e-9), 0, 1); b = np.minimum(b, ((P - u - t[:, None] * e) ** 2).sum(1))
    return np.sqrt(b)


def revers(g, ST, base, dark, ink='#3f4552', lift=2.2, th=1.5, n=65, w=.8, name='collar', mode='chest'):
    """西装 / 大褂翻下来的上领片：薄、平、领角是尖的，外沿和领角那条斜边用代码画一条干净的细线。
    ST 从领角到后中线（只写画面右边），每站五个点 (x, d, y)：里面下沿、折线里、折线顶、领面中间、外沿；后两个只要大概对，会贴到衣服面外面。第一站的领面中间 = 领子和驳头接缝的拐角"""
    c, F, R, cx = g.c, g.F, g.R, g.cx; S = A0(ST, float).copy(); S[..., 0] -= 511.5; S[:, 4] = over(c, S[:, 4], lift); S[:, 3] = over(c, S[:, 3], lift + .4, True); S[0, 3] = over(c, S[0, 3], lift)[0]
    full = np.concatenate([S, S[:-1][::-1] * [-1, 1, 1]]); t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(full, axis=0), axis=2).mean(1))]); e_ = np.linspace(0, 1, n); tt = t[-1] * (e_ - .04 * np.sin(4 * math.pi * e_)); L = pch(np.concatenate([t[:, None], full.reshape(len(full), -1)], 1), tt).reshape(n, 5, 3); i = np.minimum(np.arange(n), np.arange(n)[::-1]); rr = []
    for q, k in zip(L, np.interp(i, [0, 3, 9], [1, .7, .15])):
        s = np.concatenate([np.linspace(0, 1, 3)[:-1], np.linspace(1, 2, 4)[:-1], np.linspace(2, 3, 6)[:-1], np.linspace(3, 4, 7)]); lin = np.stack([np.interp(s, np.arange(5), q[:, j]) for j in range(3)], 1); sm = catmull(q, 121)[np.round(s * 30).astype(int)]; A = lin * k + sm * (1 - k); A[5:] = over(c, A[5:], th + .3, True)
        B = A[5:].copy(); _, m = gap(c, *B.T); B = (B - m * th)[::-1]; B[-1] = B[-1] * .6 + A[0] * .4; rr.append(np.vstack([A, B]) + [cx, 0, 0])
    E = A0([r[16] for r in rr]); ends = [A0(r[5:17]) for r in (rr[0], rr[-1])]; box = [E] + ends; BC, DC, IC = rgb(base), rgb(dark), rgb(ink); k_ = len(rr[0])

    def paint(ctx, cur):
        P = np.stack(R.art(ctx.pos), 1); q = np.min([near3(P, e) for e in box], 0); m = (smoothstep(w + .3, w - .3, q) * .95)[:, None]; v = ctx.uv[:, 1]; i = (smoothstep(.30, .20, v) * .18)[:, None]; o = cur * (1 - i) + DC * i; return (o * (1 - m) + IC * m).astype(F32)
    p = F.add(R.loft(name, rr, g.c.flat(base, paint, shade=.16), cap0=True, cap1=True, line=.5), mode); p.clean = True; return p, E


def armseam(g, col='#6d7483', w=1.0, y1=340, alpha=.7, up=1.0):
    """袖窿缝：袖子刚从衣服身子里露出来的那一圈，用代码画一条细线（自动压出来的线近看是毛的）。y1 往下画到哪"""
    C = rgb(col)
    def f(ctx, cur): x, d, y = g.R.art(ctx.pos); q, _ = gap(g.c, np.abs(x - g.cx), d, y); m = (smoothstep(w + .3, w - .3, np.abs(q - up)) * smoothstep(y1, y1 - 30, y) * alpha)[:, None]; return (cur * (1 - m) + C * m).astype(F32)
    return f


def clean(c, *names):
    """这些零件不要自动压的落影和线（白布上近看是灰毛刺），影子、线都自己画"""
    for p in c.P.parts:
        if p.name.startswith(names): p.clean = True


def derby(g, org, turn, u0, u1, yb=981.0, col='#57524f', dark='#2f2c2b', ink='#131212', hi='#a39c96', sole='#3b3736', lace='#211f1e'):
    """系带皮鞋（照 fit_champ.derby，颜色都能换）：org 脚踝 (x, d)，turn 脚尖朝外几度，u0 / u1 侧面图上脚跟、脚尖的 d"""
    F, R, cx = g.F, g.R, g.cx; L = (u1 - u0) / 147.0; U = lambda t: u0 + t * L; CO, DK, LN, HI = rgb(col), rgb(dark), rgb(ink), rgb(hi); ys = yb - 13
    plan = [(U(a), b * (L * .5 + .5), m) for a, b, m in ((0, 0, 0), (1.6, 8.5, 0), (6, 15, 0), (14, 20, 0), (28, 22, 0), (46, 21.6, .5), (64, 22.6, 1), (80, 25.8, 2), (98, 29, 3.3), (114, 29, 3.5), (127, 25, 2.8), (137, 18, 1.8), (143.5, 9.2, .8), (147, 0, 0))]
    prof = [(U(57), 898), (U(60.5), 908), (U(65.5), 917), (U(72), 926), (U(80), 934), (U(91), 940.5), (U(106), 945), (U(118), 948.5), (U(129), 952.5), (U(137), 957), (U(142), 961.5), (U(144.8), ys)]; back = [(898, U(5.5)), (925, U(4.5)), (940, U(2.6)), (ys, U(1.8))]

    def loc(ctx): x, d, y = R.art(ctx.pos); O, fv, lv, o0 = F.bt; X_ = np.where(x >= cx, x, 2 * cx - x); return ((X_ - O[0]) * fv[0] + (d - O[1]) * fv[1] + o0 - u0) / L, (X_ - O[0]) * lv[0] + (d - O[1]) * lv[1], y

    def paint(ctx, cur):
        t, v, y = loc(ctx); av = np.abs(v - 2.2 * smoothstep(60, 110, t)); k = np.clip(smoothstep(44, 16, t) * .45 + smoothstep(ys - 12, ys + 2, y) * .45 + smoothstep(86, 100, t) * smoothstep(114, 100, t) * smoothstep(10, 24, av) * .25, 0, .8)[:, None]; o = CO * (1 - k) + DK * k
        tg = (smoothstep(9.0, 7.8, av) * (t > 60) * smoothstep(90, 88, t))[:, None]; o = o * (1 - tg) + (DK * 1.15) * tg; ln = G_(av - 8.9, .75) * (t > 60) * (t < 88.5) * .95; ln = np.maximum(ln, G_(av - 13.4, .5) * (t > 60) * (t < 86) * (y < 938) * .35)
        s = pline([(88, 937), (89.5, 944), (84, 949), (72, 947.5), (61, 951), (54, 958), (51, ys + 3)], t, y); ln = np.maximum(ln, G_(s, .9) * (av > 8.5) * .95); ln = np.maximum(ln, G_(pline([(86, 940), (86, 945), (72, 944), (59, 948), (51, 957)], t, y), .5) * (av > 9) * .3)
        ln = np.maximum(ln, G_(t - (114 - 7 * np.clip(av / 25, 0, 1.2) ** 2), .75) * .7); ln = np.maximum(ln, G_(pline([(12, 914), (24, 930), (31, 946), (33, ys + 2)], t, y), .7) * (av > 4) * .6); ln = np.maximum(ln, smoothstep(ys - 2.6, ys - .6, y) * .5)
        hl = G_(t - 128, 5) * G_(v - 8, 7) * .50 + G_(t - 133, 3) * G_(v + 8, 4) * .45 + G_(t - 101, 2.6) * G_(v - 13, 5) * .42 + G_(t - 44, 5) * G_(y - 932, 9) * (av > 14) * .16; o = o * (1 - np.clip(hl, 0, .7)[:, None]) + HI * np.clip(hl, 0, .7)[:, None]
        return (o * (1 - ln[:, None]) + LN * ln[:, None]).astype(F32)
    yy = [ys + 5, ys, ys - 3, ys - 6, ys - 9, ys - 12, ys - 15, ys - 18, ys - 21, ys - 24, ys - 28, ys - 32, ys - 37, ys - 43, ys - 50, ys - 58, 901]

    def sp(ctx, cur): t, v, y = loc(ctx); q = (G_(y - (ys + 3.4 + 3 * smoothstep(48, 20, t)), .7) * .6)[:, None]; e = (smoothstep(yb - 3, yb - 1, y) * .25)[:, None]; return (cur * (1 - e) * (1 - q) + LN * q).astype(F32)
    F.boot(Skin(CO, paint, shade=.24), Skin(rgb(sole), sp, shade=.2), (org[0], org[1], org[1]), turn, back, prof, plan, [(U(0), 961, 977.5), (U(38), 962.5, 978.5), (U(45), 963.5, 978.5), (U(47), 964, 971.5), (U(62), 967, 973), (U(74), 969.5, 977.5), (U(100), 971.5, 980.5), (U(125), 970.5, 979.5), (U(147), 967, 975.5)], (20.5, 2.25), yy, name='boot', line=.5)
    F._bvh = {}; LC = g.c.flat(lace, shade=.2); a = math.radians(turn); r = A0([math.cos(a), -math.sin(a)]); uc = cx + (org[0] - cx) * r[0] + org[1] * r[1]; nf = A0([math.sin(a), math.cos(a), -.6]); EY = np.linspace(916, 935, 4); hw = 10.8; pt = lambda du, y: F.drop(('boot',), np.ravel(du) + uc + .8, np.ravel(y), turn)[0]
    for i in range(4):
        t = np.linspace(-1, 1, 8); q = pt(hw * t, EY[i] + 1.0 * (1 - t * t)); F.strip(f'lace{i}', q + nf * 1.4, 2.7, 2.1, LC, 'foot', out=tuple(nf), n=9, line=.3, sec=6, dense=.7)
        if i < 3: q = pt(hw * .72 * t, EY[i] + (EY[i + 1] - EY[i]) * (t + 1) / 2); F.strip(f'lacex{i}', q + nf * .8, 2.2, 1.8, LC, 'foot', out=tuple(nf), n=8, line=.25, sec=6, dense=.6)


WH, WD, LN, SB, SD, TRO, DTRO, SKIN, GREY = '#f4f6f9', '#b9c2ce', '#a9b0c2', '#b5cbd9', '#8ea3b7', '#4f5d66', '#38414c', '#ffd9bd', '#8d929d'


def build():
    c = Cast('scientist', tex=int(os.environ.get('ECHO_TEX', 2048)), side=512); c.skin('#ffe1c8', '#e6ab90')
    c.body(chin=217.6, eye=145.2, hw=46, sh=(602, -14, 272), el=(643, -11, 400), wr=(686, 7, 506), tip=(728, 20, 578), hip=(558, 575), knee=(574, 752), ankle=(584, -20, 914), waist=456, crotch=571, nb=236, rarm=27, rleg=42)
    c.opt['contact'].update(cast=9.0, band=2.2, ink=1.7, cover=8.0)                           # 白衣服上的落影是暖灰的，多了显脏：收小，影子靠原画自己的冷灰
    g = G(c); F, T_, R, cx, X, q = g.F, g.T, g.R, g.cx, g.X, g.q; print('CX', cx, 'hd', c.hd)
    head(c, F, T_, X, q)
    # ---------- 白大褂的身子（前面敞开、后面开衩，和 fit_champ 的长礼服一个做法） ----------
    T = [(214, 30, 16, 42, 2.0), (220, 47, 23, 48, 2.0), (227, 63, 28.5, 53, 2.0), (235, 81, 34, 57, 2.0), (243, 96, 38, 60, 2.0), (251, 105, 42, 63, 2.0), (260, 107, 46, 66, 2.05), (274, 105, 52, 69.5, 2.1), (290, 101.5, 57.5, 72, 2.2), (310, 98, 64, 73.5, 2.3), (330, 95.5, 69.5, 73.5, 2.35), (355, 95, 74, 71.5, 2.35), (385, 96, 77.5, 68.5, 2.35), (410, 97.5, 79, 66, 2.35), (428, 98.5, 79.5, 66, 2.3), (445, 100, 80, 68.5, 2.3), (465, 101.5, 80.5, 70.5, 2.25), (490, 104.5, 82, 73.5, 2.2), (515, 108.5, 84, 77.5, 2.2), (545, 113, 86.5, 81.5, 2.15), (575, 117, 88, 84.5, 2.1), (605, 120.5, 89, 87, 2.1), (640, 124, 90, 90, 2.05), (684, 127, 90, 92, 2.0)]
    OP = [(214, 33), (230, 38), (250, 39.5), (270, 38), (300, 35.5), (330, 32), (360, 29), (380, 28.5), (400, 29.5), (420, 30.5), (450, 32), (470, 33.5), (500, 36), (550, 39.5), (600, 43.5), (650, 47.5), (697, 51)]; SL = [(214, 0), (603, 0), (625, 1.2), (690, 9)]
    tilt = lambda d, y: pch([(-93, 3), (-60, 0), (-20, -5), (15, -6), (50, 1), (88, 12)], d, 1) * smoothstep(480, 684, float(y))
    c.T = [tuple(r) for r in np.concatenate([np.linspace(214, 684, 130)[:, None], pch(T, np.linspace(214, 684, 130))], 1)]; c._fit = True; c.neck(r=20.5, to=300, chest=44, up=40)
    TA = Tails(g, T, OP, SL, tilt, th=3.6, n=44); K_ = '#7f8592'

    def pale(x, d, y, n, o): k = (smoothstep(.15, -.35, -n[:, 1]) * .74)[:, None]; return o + (rgb(WH) - o) * k * (o.mean(-1, keepdims=True) > .62)          # 背后的影子按原画背面调淡
    J = F.pic(WH, WD, parts=('jacket',), no=(SB, TRO, SD), tol=.16, edge=2.6, side=lambda x, d, y: d, post=pale, mask=g.both([(590, 232), (628, 240), (628, 350), (590, 350)]) + [('B', [(440, 205), (583, 205), (583, 224), (440, 224)]), ('S', [(440, 222), (560, 222), (560, 300), (440, 300)])] + g.both([(572, 476), (640, 470), (640, 594), (580, 592)]) + g.both([(537, 388), (566, 388), (566, 403), (537, 403)]) + g.both([(540, 456), (572, 456), (572, 471), (540, 471)]) + g.both([(544, 524), (576, 524), (576, 542), (544, 542)]) + [('F', [(X(553), 304), (X(607), 304), (X(607), 385), (X(553), 385)]), ('S', [(486, 478), (584, 478), (584, 594), (486, 594)]), ('B', [(458, 350), (486, 300), (492, 302), (466, 352)]), ('B', [(558, 352), (530, 300), (538, 298), (566, 350)]), ('B', [(604, 250), (628, 250), (628, 365), (604, 365)]), ('B', [(395, 250), (419, 250), (419, 365), (395, 365)]), ('S', [(574, 383), (586, 383), (590, 474), (577, 474)])] + g.both([(549, 225), (586, 225), (586, 300), (560, 360), (538, 392)]))
    SH_ = '#c6cdd9'; J.layers += [R.area('F', [(X(a), b) for a, b in P], SH_, both=True, alpha=.85, soft=.6, smooth=False) for P in ([(581.5, 283.5), (585.5, 287), (583.5, 298), (575, 320), (561, 348), (549, 376), (543, 394), (541, 388), (556, 345), (574, 305)], [(558, 268), (581.5, 259.5), (584.5, 262), (578, 266), (567, 272)])]
    J.layers.append(lambda ctx, cur: (lambda x, d, y: (cur * (1 - (k := (smoothstep(1.6, .9, np.abs(x - cx) - pch(OP, y, 1)) * (d > 0) * .85)[:, None])) + rgb('#4a505d') * k).astype(F32))(*R.art(ctx.pos)))          # 前襟那条边（料子的厚度）画成原画那条深线，不露出一条灰的
    J.layers += [R.line('B', [(cx, 214), (cx, 300), (cx, 420)], K_, 1.1, taper=.15, smooth=False), R.line('B', [(cx, 466), (cx, 604)], K_, 1.1, taper=.15, smooth=False)]
    ys = np.unique(np.concatenate([np.linspace(215, 262, 10), np.linspace(262, 570, 24), np.linspace(570, 684, 13)])); TA.build('jacket', J, ys, LN)
    # ---------- 里面：衬衫、皮带 ----------
    SM = F.pic(SB, SD, '#d0e2ec', parts=('shirt',), tol=.15, views='F', no=(WH, '#423e3c'), edge=2.2, mask=[('F', [(X(502), 268), (X(521), 268), (X(521), 470), (X(502), 470)])])
    vshirt(g, [(231, 5), (245, 7), (262, 9), (290, 10), (330, 11), (400, 12), (455, 13), (476, 13)], [(0, 265), (2.5, 260), (5.5, 251), (8, 245), (11, 239.5), (16, 235), (24, 232), (48, 232)], 476, SM)
    SM.layers += [R.area('F', [(X(a), b) for a, b in P], SD, both=True, alpha=.75, soft=.6, smooth=False) for P in ([(520, 250), (531, 256), (519.5, 275), (528, 267.5), (541, 270), (551, 250), (540, 240)],)]
    F._bvh = {}; PM = F.pic(SB, SD, '#d0e2ec', parts=('placket',), tol=.15, views='F', no=(WH,), edge=1.6, mask=[('F', [(X(502), 268), (X(508), 268), (X(508), 470), (X(502), 470)]), ('F', [(X(515.5), 268), (X(521), 268), (X(521), 470), (X(515.5), 470)])] + [('F', [(X(507.5), y - 6), (X(517), y - 6), (X(517), y + 6), (X(507.5), y + 6)]) for y in (280, 325, 371, 417.5, 455)]); PM.layers.append(R.line('F', [(X(517.2), 272), (X(517.2), 468)], '#6c87a0', .8, taper=.05, smooth=False))
    F.patch('placket', q([(506.4, 274), (511.5, 266.2), (514.2, 260.6), (517, 252.8), (519.2, 247), (520, 262), (520, 320), (520, 400), (519.5, 474), (504.5, 474), (505, 440), (505.5, 350), (505.5, 285)]), 1.5, ('shirt',), PM, 'coat', both=False, rnd=1.5, bev=.9, grid=7, line=.42, sink=1.0)
    for i, y in enumerate((280.5, 325.2, 371, 417.3, 455.3)): F._bvh = {}; g.button(f'sb{i}', X(512.4), y, ('placket',), r=3.2, t=1.6, col='#eef4f8', dark='#8ea3b7', mode='coat')
    PL = [(456, 80, 61.5, 60, 2.35), (468, 84, 63, 62.5, 2.35), (480, 86.5, 64, 64, 2.35), (492, 89, 65, 66, 2.35), (510, 93, 66, 69, 2.35), (530, 96.5, 66, 70, 2.35), (548, 98, 64, 69, 2.35), (564, 98.5, 61, 66, 2.35)]
    old = c.T; c.T = [tuple(r) for r in np.concatenate([np.linspace(456, 564, 60)[:, None], pch(PL, np.linspace(456, 564, 60))], 1)]; T_.girdle('belt', c.flat('#4b423c', R.band('y', 0, 471.2, '#2f2926', soft=.6), R.band('y', 485.6, 999, '#2f2926', soft=.6)), lambda x, d: 0 * x + 478.5, 9.6, t=3.4, n=56); c.T = old
    F._bvh = {}; F.patch('buckle', q([(497, 468.2), (526.5, 468.2), (526.5, 488.8), (497, 488.8)]), 2.4, ('belt',), c.flat('#a3a3a3', R.area('F', [(X(497), 468), (X(527), 468), (X(527), 474), (X(497), 474)], '#82807e', soft=.5, smooth=False), R.area('F', [(X(504), 488), (X(520), 474), (X(527), 474), (X(527), 488)], '#b3b3b2', soft=.5, smooth=False)), 'hips', both=False, rnd=1.6, bev=1.2, grid=8, line=.5)
    # ---------- 衬衫领、大褂的翻领和驳头 ----------
    white = lambda *L: c.flat('#fafbfd', *L, shade=.20)
    school.collar(T_, [[(528, 37, 251), (523, 37.5, 245), (522, 38, 239.5), (526, 41, 240.5), (534, 45, 253), (541, 47, 266.5), (534, 42, 257)],
                       [(531, 29, 252), (529.5, 29, 237), (531.5, 29, 228), (535.5, 31, 228.5), (543, 35, 242), (548.5, 35.5, 255), (539, 33, 250)],
                       [(538, 13, 244), (536.5, 12, 227), (538, 11, 217), (541, 11, 216.5), (546, 11, 229), (548.5, 11, 239), (543, 12, 241)],
                       [(536.5, -13, 240), (535, -15, 218), (536.5, -17, 204), (540, -19, 203.5), (544, -22, 214), (545.5, -23, 223), (541, -18, 234)],
                       [(524.5, -28, 236), (523.5, -30, 212), (525, -32.5, 195), (528, -35, 194.5), (531.5, -38, 205), (532.5, -40, 215), (528, -34, 226)],
                       [(511.5, -32, 234), (511.5, -34, 209), (511.5, -36, 191), (511.5, -38.5, 190), (511.5, -41, 201), (511.5, -43, 212), (511.5, -38, 224)]], SB, SD, 511.5, name='shirt_collar')
    revers(g, [[(549, 35.5, 264), (549, 37, 260.5), (551, 39.5, 259.2), (562, 41, 268.4), (581.6, 31, 259.5)],
               [(548, 27, 254), (547.5, 27.5, 244), (549.5, 29, 241.5), (561, 29, 244), (573.5, 22, 245)],
               [(545.5, 8, 240), (544.5, 7.5, 226), (546.5, 6.5, 219.5), (556.5, 3, 224.5), (565.5, -1.5, 231)],
               [(537.5, -21, 232), (537, -23.5, 211), (539.5, -26.5, 202), (549, -34, 210), (556.5, -41, 220.5)],
               [(525, -33, 228), (526, -36.5, 207), (528.5, -40.5, 197), (535, -46, 206.5), (540.5, -47, 217.5)],
               [(511.5, -36, 226), (511.5, -39.5, 205), (511.5, -43, 194.6), (511.5, -47.5, 205), (511.5, -48, 216.5)]], '#fafbfd', WD)
    F._bvh = {}; F.patch('lapel', q([(549.6, 250), (553.5, 258), (562, 266.5), (566, 271.2), (581.6, 283.4), (580, 296), (573, 314), (563, 337), (552, 362), (543, 382), (539.5, 391), (539.2, 376), (541.5, 352), (545, 318), (548.5, 285)]), 2.6, ('jacket',), white(R.area('F', [(X(549), 256), (X(556), 264), (X(552), 300), (X(546), 340), (X(541), 388), (X(538), 388), (X(541), 340)], WD, both=True, alpha=.35, soft=2.5)), 'coat', rnd=.9, bev=.9, grid=5.5, line=.5, flat_=.3)
    # ---------- 口袋、笔、扣子 ----------
    gl = lambda P, w=1.0: R.line('F', [(X(a), b) for a, b in P], K_, w, taper=.1)
    F._bvh = {}; F.patch('pocket', q([(561, 324), (602, 324), (602.5, 350), (601.5, 368), (594, 379.5), (569, 380), (561.5, 370), (560.5, 350)]), 1.8, ('jacket',), white(gl([(562, 334.5), (581, 334.2), (601, 334.5)])), 'coat', both=False, rnd=3, bev=1.0, grid=7, line=.42, flat_=.4)
    for i, (x, y0, y1, r, on, up) in enumerate(((585.6, 308.5, 330, 2.2, 'jacket', 1.4), (590.0, 312.5, 341, 1.7, 'pocket', 1.2))):
        F._bvh = {}; yy = np.linspace(y0, y1, 6); P, N = F.drop((on, 'jacket'), np.full(6, X(x)), yy); g_ = N[2]; P = P[2] + (P[-1] - P[2]) / (yy[-1] - yy[2]) * (yy - yy[2])[:, None] if i == 0 else P; P = P + g_ * (r + up - 1.0); F.strip(f'pen{i}', [tuple(p) for p in P], [r * 1.5, r * 2, r * 2, r * 2, r * 2, r * 1.4], r * 1.9, c.flat('#4a494e', shade=.3), 'coat', out=tuple(g_), n=10, both=False, sec=8, line=.35)
    F._bvh = {}; an = math.radians(60); F.patch('pocket2', [(cx - 22, 484), (cx + 20, 481.5), (cx + 60, 478.5), (cx + 64, 515), (cx + 68, 556), (cx + 54, 570), (cx + 24, 572), (cx - 8, 570), (cx - 19, 560), (cx - 21, 520)], 2.2, ('jacket',), white(lambda ctx, cur: cur * (1 - .30 * np.exp(-((R.art(ctx.pos)[2] - 497.5) / .7) ** 2))[:, None]), 'coat', ang=60, both=True, rnd=4, bev=1.1, grid=8.5, line=.45, flat_=.3)
    for i, (x, y) in enumerate(((470.6, 396), (465.6, 464), (459.8, 533))): F._bvh = {}; g.button(f'cb{i}', X(x), y, ('jacket_r',), r=5.4, t=2.8, col='#e3e5ea', dark='#9aa0ac', mode='coat')
    for i, (x, y) in enumerate(((547, 396), (551.5, 464), (557, 533))): F._bvh = {}; P = [g.seat('s', X(x + k), y - k * .04, ('jacket',), .5) for k in (0, 4.5, 9)]; F.strip(f'hole{i}', [p for p, _ in P], 1.7, 1.0, c.flat('#858a95'), 'coat', out=tuple(P[1][1]), n=5, both=False, line=.12)
    # ---------- 袖子、衬衫袖口、手 ----------
    ST = [((597, 238), (596, 296), -14, 22), ((613, 244), (597, 312), -14, 32), ((622.5, 252.5), (598.5, 330), -14, 37), ((629, 267), (600, 344), -14, 39), ((635, 285), (601.5, 357), -14, 39.5), ((641, 304), (603, 369), -14, 39), ((647, 321), (604, 380), -14, 38), ((654, 343), (606, 391), -13.5, 37), ((662, 367), (609, 400), -12.5, 36.5), ((668.5, 384), (612.5, 408), -11.5, 36.5), ((673, 398), (617, 417), -10, 36.5), ((679.5, 412), (622, 429), -8, 36), ((688, 434), (629, 446), -4.5, 35.5), ((696, 456), (637, 464), -.5, 35), ((703, 474), (645, 483), 3.5, 34.5), ((708.5, 487), (653.5, 502), 7, 33.5), ((710, 491.5), (658.5, 513.5), 8.5, 33), ((707.5, 490), (661, 512), 8.5, 30.5)]
    SV = F.pic(WH, WD, parts=('sleeve',), tol=.16, side=lambda x, d, y: d + np.interp(y, [360, 403, 440, 478, 502], [1, 3, 7.5, 12.5, 14.5]), no=(SB, SKIN), edge=2.6, mask=g.both([(602, 250), (623, 250), (623, 350), (602, 350)]) + g.both([(602, 250), (630, 250), (630, 362), (602, 362)], 'B')); F.tube('sleeve', g.S(ST), SV, 'sleeve', n=36, rows=42, cap0=True); SV.layers.append(armseam(g))
    F.tube('shirtcuff', g.S([((699, 483), (662, 503), 6, 26), ((704.5, 489.5), (665, 510.5), 7, 28), ((706.5, 496.5), (670, 515), 8.5, 27.8), ((704, 499), (673.5, 514), 9, 25), ((697, 498.5), (682, 508), 9, 15)]), c.flat(SB, lambda ctx, cur: cur * (1 - .20 * smoothstep(.1, -.8, ctx.nrm[:, 0] * np.where(R.art(ctx.pos)[0] >= cx, 1, -1))[:, None]), shade=.2), 'arm', n=32, rows=10)
    T_.hand((X(688.5), 9, 508), (X(728.5), 20, 581), s=.98, sk=SKIN, dark='#e0a184')
    # ---------- 长裤、皮鞋 ----------
    PT = F.pic(TRO, DTRO, tol=.14, side=lambda x, d, y: d, parts=('pelvis', 'leg'), no=(WH, WD, '#817c78', '#423e3c', '#303130'), edge=2.6); PT.layers += [R.line('F', [(X(506), 492), (X(506), 530), (X(508), 552), (X(509), 568)], '#222a33', 1.2, taper=.1), R.line('F', [(X(520), 492), (X(520), 534), (X(517), 542), (X(509), 550)], '#262f38', 1.0, taper=.15)]
    PT.layers.append(lambda ctx, cur: (lambda x, d, y: (cur * (1 - (smoothstep(706, 694, y - np.where(d > 0, 6, -4)) * .22)[:, None])).astype(F32))(*R.art(ctx.pos)))
    LR = [(y, X(x), w, d, f, b) for y, x, w, d, f, b in [(582, 561.3, 45, 0, 57, 62), (603, 563, 43, 0, 54, 57), (624, 564.5, 40.5, .5, 50.5, 52.5), (645, 566.5, 38.5, 1, 47.5, 48.5), (665, 568, 37, 1, 45, 45.5), (685, 569, 35.8, 1, 42.8, 42.8), (700, 569.7, 34.8, 1, 41.5, 42), (715, 570.5, 34, -1, 41, 41), (730, 571, 33.5, -4, 41.5, 42.5), (743, 572.6, 32, -5.5, 41, 42.5), (755, 573.7, 32.3, -10, 41.5, 42), (770, 574.8, 33, -15.5, 41.5, 41.5), (785, 575.5, 33.5, -18.5, 41.3, 41.3), (800, 576.5, 32.6, -20, 40.5, 40.5), (820, 578.3, 30.5, -21.3, 39.5, 39.5), (840, 579.5, 28.4, -22.4, 38.2, 38.2), (855, 580, 27.4, -23, 36.5, 36.5), (868, 582, 29, -23, 36.5, 36), (880, 583, 31.2, -21.5, 38.2, 37.8), (890, 581.7, 30.2, -22, 37.5, 38.3), (898, 582, 29.5, -24, 36, 37.8), (906, 584, 29.2, -22.8, 37.5, 39), (914, 585.3, 28.6, -21.8, 39.2, 39.6)]]
    F.pants(PT, PL, LR, 571, end=4.5, sag=(850, 22))
    derby(g, (X(585), -20), 22, -57, 85)
    limp(c.P.body); clean(c, 'jacket', 'sleeve', 'lapel', 'pocket', 'shirt', 'placket', 'pelvis', 'leg', 'hole')
    return g.done()


def head(c, F, T_, X, q):
    """脸、头发照高清重画图；棕色短发：从中间偏右分开，刘海一边三绺一边两绺，两边各翘一绺，头顶一根"""
    R, cx = c.R, c.cx; c.ear_pts = [((441 + (a - 441) * .88) * .9, (622 + (b - 622) * .88) * .9) for a, b in ((487, 554), (470, 538), (448, 531), (425, 533), (405, 546), (391, 568), (384, 597), (386, 628), (396, 655), (412, 680), (430, 700), (447, 714), (462, 720), (480, 715), (493, 703), (499, 675), (499, 630), (495, 590))]
    c.face_hd(eyes=((786, 1240), (1290, 1240)), chin=1984, dx=24.7, hair=(490, 68), s_eye=1204, s_chin=1878); c.egg(crown=44, hw=66, f=80, b=69, mid=108)
    LT, DK = '#6a5446', '#4b3a2f'
    W = [(43.6, 8, 14, 6), (44.2, 14, 20, 12), (45.4, 20.5, 27, 18.5), (47.8, 27, 35, 25), (51.5, 34, 45, 31.5), (57, 43, 56, 38), (64, 50.5, 66, 47), (72, 56.5, 73.5, 54.5), (82, 61.5, 79, 61), (92, 64.5, 81.5, 65), (102, 66, 82, 67.5), (112, 65.5, 81, 69), (122, 64, 79, 69), (132, 61.5, 75.5, 67), (142, 57, 71, 60.5), (152, 52, 66, 53), (162, 45, 60, 45), (172, 38, 53, 38), (182, 32, 46, 34), (192, 28, 40, 31)]
    H = Hair(c, W, light=LT, dark=DK, ink='#1c1310'); at = lambda v, P: [(cx + a, b) for a, b in (H.xy(v, *p) for p in P)]; L = lambda s, P: [(k, v + s, *r) for k, v, *r in P]
    c.hair_hd((490, 68), fit=False, nape=190, seeds={v: at(v, [p])[0] for v, p in (('F', (400, 200)), ('S', (400, 200)), ('B', (500, 300)))}); H.light = np.asarray(rgb(LT), F32)
    S1 = [('v', 'S', 606, 432), ('t', 'S', 592, 548, -1.2), ('v', 'S', 566, 462), ('t', 'S', 528, 500, -1.5), ('v', 'S', 470, 452), ('t', 'S', 396, 522, -1), ('v', 'S', 384, 470), ('t', 'S', 350, 542, -.8), ('v', 'S', 330, 470), ('t', 'S', 296, 534, -.8), ('v', 'S', 280, 462), ('t', 'S', 250, 532, -.8), ('v', 'S', 212, 450)]
    E = [('v', 'F', 565, 322), ('v', 'F', 619, 338), ('v', 'F', 676, 342), ('t', 'F', 712, 462, -3), ('v', 'F', 728, 396), ('t', 'F', 752, 488, -5), ('v', 'F', 772, 414), ('t', 'S', 639, 488, -6)] + L('+', S1) + [('t', 'B', 320, 572, -.5), ('v', 'B', 350, 524), ('t', 'B', 390, 606, -.5), ('v', 'B', 425, 556), ('t', 'B', 511, 624, -.5), ('v', 'B', 585, 560), ('t', 'B', 615, 598, -.5), ('v', 'B', 650, 520), ('t', 'B', 684, 580, -.5)] + L('-', S1[::-1]) + [('t', 'S-', 639, 488, -7), ('v', 'F', 245, 425), ('t', 'F', 287, 500, -8), ('v', 'F', 377, 385), ('t', 'F', 354, 447, -5), ('v', 'F', 502, 345), ('t', 'F', 442, 428, -1)]
    c.head(extra=[R.area('F', H.shadow(E)[0], '#dc9a78', alpha=.42, soft=.7, nmin=-.5, smooth=False), H.sideburn([(604, 400), (600, 440), (580, 490), (560, 525), (545, 570), (535, 620), (522, 620), (505, 585), (487, 552), (470, 536), (470, 400)])]); c.ears(k=1.08, fwd=7); H.tuck(175, 189)
    H.under([(90, 59, 66, 61), (104, 62.5, 68, 65), (116, 63.5, 68, 67), (128, 62, 66, 66), (140, 58, 62, 60.5), (150, 52.5, 58, 53.5), (160, 46.5, 53, 46.5), (170, 39.8, 48, 39.5), (178, 34, 43, 35), (186, 29.5, 39, 32.5), (194, 27, 36, 31)],
            [('S', *p) for p in ((604, 420), (588, 470), (562, 520), (546, 570), (535, 622), (522, 622), (505, 585), (487, 556), (441, 533), (400, 550), (384, 600), (390, 650), (410, 690), (430, 708), (424, 738), (406, 764), (382, 768), (352, 802))] + [('B', *p) for p in ((395, 768), (415, 806), (440, 775), (465, 808), (490, 778), (500, 800))], edge=8)
    H.mass(E, crown=(3, 2), rows=17, bulge=1.2); v = np.stack(R.art(np.asarray(H.p.v)), 1); v[:, 0] += 5 * smoothstep(94, 62, v[:, 2]); H.p.v = R.P(v)          # 头顶偏右（照正面图）
    H.flick('lock_l', ((-58, -2, 94), (-66, -4, 106), (-74.5, -6, 116)), 14, 7, (0, 1, 0), n=13, root=.5)
    H.flick('lock_r', ((58, -2, 91), (65.5, -4, 103), (74, -6, 113.5)), 14, 7, (0, 1, 0), n=13, root=.5)
    H.flick('lock_w', ((-14, 4, 54), (-38, 5, 60.5), (-59, 4, 61)), 34, 13, (0, 0, 1), n=13, root=.7)
    H.flick('lock_b', ((0, -50, 90), (0, -63, 114), (0, -64.5, 139)), 36, 12, (1, 0, 0), n=13, root=.5)
    H.flick('lock_s', ((39, 8, 70), (36, 9, 57), (28, 9, 46.5), (13, 8, 40.6)), 17, 13, (0, 1, 0), n=13, root=.8)
    F._bvh = {}; glasses(c, F, 26.0, 147.6, 17.8, 16.7, back=9.0)
