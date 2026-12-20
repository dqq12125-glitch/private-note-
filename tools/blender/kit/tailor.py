# 回声岛 · 「最细」那一档里大家共用的零件（2026-12-21）：光着的手、球鞋、皮带、腰包、棒球帽。位置还是原画像素 (x, d, y)，只写画面右边那一半。
#   T = Tailor(F)                        F = Fine(c)
#   T.hand(W, TP)                        手腕 (x,d,y)、指尖 (x,d,y)；curl 手指弯多少；glove 给料子就是手套
#   T.sneaker(...)                       低帮球鞋：鞋面、鞋头、围边、鞋带、走线
#   T.girdle('belt', mat, yc, 半高)       绕身子一圈的带子，yc(x, d) = 带子中线的 y（斜着系的皮带）
#   T.satchel(...)                       腰包：盒子 + 盖子 + 包边 + 扣
#   T.cap(...)                           棒球帽：六片、走线、气眼、帽檐、后面的调节带
import math
import numpy as np
from .base import F32, Skin, catmull, rgb, smoothstep
from .figure import arcpath, resample
from .fine import pch, sup

A0 = np.array
unit = lambda v: A0(v, float) / np.linalg.norm(v)


class Tailor:
    def __init__(self, F): self.F, self.c, self.R, self.cx = F, F.c, F.R, F.cx

    # ---------- 手 ----------
    def hand(self, W, TP, s=None, curl=.45, thin=.86, glove=None, nail='#f7cdb6', sk=None, dark=None, splay=1.0):
        """大哥哥那只手量出来的样子，搬到别人的手腕上：t 手腕 → 指尖，n 手背，d 前后"""
        c, F, R = self.c, self.F, self.R; W, TP = A0(W, float), A0(TP, float); ax = unit([TP[0] - W[0], TP[2] - W[2]]); nn = A0([ax[1], -ax[0]]); L = math.hypot(TP[0] - W[0], TP[2] - W[2]); s = s or L / 86.0; kd = (TP[1] - W[1]) / L
        xy = lambda x, y: A0([W[0], W[2]]) + nn * (x - 661) * s * thin + ax * (y - 520) * s
        dz = lambda d, y: W[1] + (d - 25.5 - .13 * (y - 522)) * s * .95 + kd * (y - 520) * s
        P3 = lambda x, d, y: (lambda q: (q[0], dz(d, y), q[1]))(xy(x, y)); SK, SD = rgb(sk if sk is not None else c.SK), rgb(dark if dark is not None else c.SKD)
        if glove is None:                                                          # 皮肤：指缝、虎口深一点，指甲浅一点
            tips = []
            def layer(ctx, cur):
                x, d, y = R.art(ctx.pos); p = np.stack([np.where(x >= self.cx, x, 2 * self.cx - x), d, y], 1); o = cur.copy(); inn = (p[:, [0, 2]] - A0([W[0], W[2]])) @ nn; k = smoothstep(2, -9 * s, inn)[:, None] * .38; o = o * (1 - k) + SD * k
                for q, n_, t_, r in tips:
                    v = p - q; a = v @ t_; b = v @ np.cross(n_, t_); h = v @ n_; m = smoothstep(1.06, .90, np.sqrt((a / (r * 1.05)) ** 2 + (b / (r * .72)) ** 2)) * (h > -r * .3); e = smoothstep(1.35, 1.1, np.sqrt((a / (r * 1.05)) ** 2 + (b / (r * .72)) ** 2)) * (h > -r * .3); o = o * (1 - (e * .30)[:, None]) + SD * (e * .30)[:, None]; o = o * (1 - m[:, None]) + rgb(nail) * m[:, None]
                return o.astype(F32)
            mat = Skin(SK, layer, shade=.16)
        else: mat, tips = glove, []
        ST = [(503, 11.5, 14.5, 661, 22), (512, 11.6, 14.8, 661, 23), (521, 12.0, 16.0, 661.5, 24.6), (529, 12.6, 18.4, 662.5, 26.4), (538, 13.4, 21.6, 664.5, 28.8), (548, 13.8, 24.2, 667, 31.4), (557, 13.4, 25.4, 669, 33.8), (565, 12.2, 25.2, 670.5, 35.6), (571.5, 9.6, 22.6, 671, 36.4)]
        F.tube('hand', [(tuple(xy(x + w, y - .12 * w)), tuple(xy(x - w, y + .12 * w)), dz(d, y), h * s * .95, 0, 2.3) for y, w, h, x, d in ST], mat, 'hand', n=26, rows=20, cap1=True, line=.45); cc = curl
        for i, (d, l, r) in enumerate(((20, .86, 5.5), (31, .97, 6.0), (42.3, 1.03, 6.0), (53.0, .93, 5.8))):
            dd = (d - 36) * .10 * splay; a0 = [(673.5, d, 560), (676.5, d + dd * .5, 575), (674.5, d + dd, 566 + 22 * l), (666.5, d + dd, 566 + 33 * l), (657.5, d + dd * .8, 566 + 39.5 * l)]; a1 = [(673.5, d, 560), (676, d + dd * .5, 575), (676, d + dd, 566 + 24 * l), (673.5, d + dd * 1.3, 566 + 37 * l), (669.5, d + dd * 1.5, 566 + 49 * l)]
            p = [tuple(A0(u) * cc + A0(v) * (1 - cc)) for u, v in zip(a0, a1)]; C = [P3(*q) for q in p]; rr = [r * s * k for k in (1.02, 1.04, 1.0, .93, .74)]; F.finger(f'finger{i}', C, rr, mat, flat=.93)
            t_ = unit(A0(C[-1]) - A0(C[-2])); n_ = A0([nn[0], 0, nn[1]]); n_ = unit(n_ - t_ * (n_ @ t_)); tips.append((A0(C[-1]) + n_ * rr[-1] * .72 + t_ * r * s * .15, n_, t_, r * s * .82))
        C = [P3(*q) for q in ((657, 35, 534), (650, 42.5, 546), (647.5, 47, 558), (648.2, 48, 569), (650.5, 46.5, 579))]; rr = [r * s for r in (9.2, 7.8, 6.7, 6.3, 4.9)]; F.finger('thumb', C, rr, mat, flat=.93); t_ = unit(A0(C[-1]) - A0(C[-2])); n_ = A0([0, 1.0, 0]); n_ = unit(n_ - t_ * (n_ @ t_)); tips.append((A0(C[-1]) + n_ * rr[-1] * .72, n_, t_, 6.0 * s * .82)); return mat

    # ---------- 球鞋 ----------
    def sneaker(self, org, turn, u0, u1, yb=980.0, col='#5f9150', white='#f1efea', dark=None, lace='#f4f2ee', sole=17.0, wide=1.0, high=0.0, line='#2c2a26', toe=.70, stripe=None, name='boot', tongue=None, under=None, dip=0.0, rim=None, inkl=.35):
        """org (x, d)：脚踝中心；u0 / u1 侧面图上脚跟、脚尖在脚长方向的哪里（u = 0 就是脚踝那里的 d）；high 鞋帮比低帮高多少；toe 白鞋头从脚长的几成开始（None = 没有）"""
        F, c, R, cx = self.F, self.c, self.R, self.cx; L = (u1 - u0) / 147.0; U = lambda t: u0 + t * L; CO, WH = rgb(col), rgb(white); DK = rgb(dark) if dark is not None else np.clip(CO * .72, 0, 1); LN = rgb(line); top = yb - 66 - high; ys = yb - sole; Y = lambda v: yb - (yb - v if v > 1 else 0)
        plan = [(U(a), b * wide * (L * .5 + .5), m) for a, b, m in ((0, 0, 0), (1.6, 8.5, 0), (6, 15, 0), (14, 20.4, 0), (28, 23.0, 0), (46, 22.6, .5), (64, 22.8, 1), (80, 25.6, 2), (98, 29.2, 3.3), (114, 29.6, 3.5), (127, 25.6, 2.8), (137, 18.4, 1.8), (143.5, 9.5, .8), (147, 0, 0))]
        prof = [(U(72), top), (U(74), yb - 54), (U(79), yb - 49), (U(87), yb - 44.5), (U(96), yb - 41), (U(106), yb - 37.8), (U(118), yb - 34.4), (U(129), yb - 30.4), (U(137.5), yb - 25.5), (U(142.5), yb - 20.5), (U(144.5), ys)]
        hl = [(top, U(5.5)), (yb - 48, U(5)), (yb - 34, U(3.0)), (yb - 22, U(2.0)), (ys, U(2.2))]; ut = U(147 * toe) if toe else 1e9; TG = rgb(tongue) if tongue is not None else np.clip(CO * 1.07 + .01, 0, 1)
        def paint(ctx, cur):
            x, d, y = R.art(ctx.pos); O, fv, lv, o0 = F.bt; X_ = np.where(x >= cx, x, 2 * cx - x); u = (X_ - O[0]) * fv[0] + (d - O[1]) * fv[1] + o0; v = (X_ - O[0]) * lv[0] + (d - O[1]) * lv[1]; n = ctx.nrm; o = np.repeat(CO[None], len(x), 0).astype(F32); ln = np.zeros(len(x))
            k = smoothstep(U(40), U(28), u + (y - ys) * .25) * .8; o = o * (1 - k[:, None]) + DK * k[:, None]                                # 后跟深一点
            av = np.abs(v - 1.2 * smoothstep(U(64), U(100), u)); m = smoothstep(9.2, 7.8, av) * (u > U(66)) * (u < U(110)); o = o * (1 - m[:, None]) + TG * m[:, None]; ln = np.maximum(ln, np.exp(-((av - 9) / .7) ** 2) * (u > U(66)) * (u < U(110)) * .9)   # 鞋舌和两边的鞋眼片
            ln = np.maximum(ln, np.exp(-((av - 14.5) / .55) ** 2) * (u > U(70)) * (u < U(104)) * .45 * (y < yb - 36))
            ln = np.maximum(ln, np.exp(-((u - U(34) - (y - ys) * .35) / .7) ** 2) * .6 * (av > 6))                                              # 后跟那块的缝
            if toe:
                q = u - (ut + 6.5 * (1 - np.clip(av / 26, 0, 1) ** 2) * 0 - 8 * np.clip(av / 24, 0, 1.2) ** 2); m = smoothstep(-.5, .5, q); sh = 1 - .10 * smoothstep(.35, -.2, n[:, 2] if n.shape[1] > 2 else q * 0); o = o * (1 - m[:, None]) + WH * sh[:, None] * m[:, None]; ln = ln * (1 - m); ln = np.maximum(ln, np.exp(-(q / .8) ** 2) * .95)
            b = smoothstep(ys - 3.2, ys - 1.6, y); ln = np.maximum(ln, b * .35); return (o * (1 - ln[:, None]) + LN * ln[:, None] * 1.0 + 0).astype(F32)
        def spaint(ctx, cur):
            x, d, y = R.art(ctx.pos); O, fv, lv, o0 = F.bt; X_ = np.where(x >= cx, x, 2 * cx - x); u = (X_ - O[0]) * fv[0] + (d - O[1]) * fv[1] + o0; o = np.repeat(WH[None], len(x), 0).astype(F32); k = smoothstep(U(44), U(34), u + (y - ys) * .6) * .20; o = o * (1 - k[:, None]); m = np.exp(-((y - (ys + sole * .36)) / .8) ** 2) * .55; o = o * (1 - m[:, None]) + LN * m[:, None]
            if stripe is not None: m = smoothstep(.9, .5, np.abs(y - (ys + sole * .62)) / 1.8); o = o * (1 - m[:, None]) + rgb(stripe) * m[:, None]
            if under is not None: m = smoothstep(ys + sole * .50, ys + sole * .58, y); o = o * (1 - m[:, None]) + rgb(under) * m[:, None]
            g = smoothstep(yb - 3.0, yb - 1.5, y) * .35; return (o * (1 - g[:, None])).astype(F32)
        yy = [ys, ys - 4, ys - 8, ys - 12, ys - 15.5, ys - 18.5, ys - 21, ys - 23.5, ys - 26, ys - 29, ys - 32.5, ys - 37, ys - 43, top + 2]; yy = sorted(set(round(v, 2) for v in yy if v > top), reverse=True) + ([top - high * .0] if high else [])
        P_ = F.boot(Skin(CO, paint, shade=.22), Skin(WH, spaint, shade=.22), (org[0], org[1], org[1]), turn, hl, prof, plan, [(U(0), ys - 1.5, yb - 4), (U(30), ys - .5, yb - 1), (U(70), ys + .5, yb), (U(100), ys + .5, yb), (U(125), ys - 2, yb - 2), (U(147), ys - 5, yb - 8)], (21 * wide, 2.25), yy, name=name, line=.5, dip=dip, rim=None if rim is None else c.flat(rim))
        # 鞋带：两排交叉 + 一个蝴蝶结
        if lace is None: return P_
        F._bvh = {}; LC = c.flat(lace); a = math.radians(turn); r = A0([math.cos(a), -math.sin(a)]); uc = cx + (org[0] - cx) * r[0] + org[1] * r[1]; nf = A0([math.sin(a), math.cos(a), -.75]); m = 4; EY = np.linspace(yb - 55.5, yb - 40.5, m); hw = 9.6
        def pt(du, y): q, _ = F.drop((name,), np.ravel(du) + uc + 1.0, np.ravel(y), turn); return q
        for i in range(m):
            t = np.linspace(-1, 1, 7); q = pt(hw * t, np.full(7, EY[i]) + .8 * (1 - t * t)); F.strip(f'lace{i}', q + nf * 1.5, 3.1, 2.4, LC, 'foot', out=tuple(nf), n=8, line=inkl, sec=6, dense=.7)
            if i < m - 1: q = pt(hw * t, EY[i] + (EY[i + 1] - EY[i]) * (t + 1) / 2); F.strip(f'lacex{i}', q + nf * .9, 2.7, 2.0, LC, 'foot', out=tuple(nf), n=8, line=inkl * .85, sec=6, dense=.6)
        k0 = pt(A0([0.0]), A0([yb - 57.5]))[0] + nf * 2.6; lv3 = A0([r[0], r[1], 0]); fv3 = A0([math.sin(a), math.cos(a), 0]); dn = A0([0, 0, 1.0])
        for s_, nm in ((1, 'a'), (-1, 'b')):
            F.strip('bow' + nm, [k0, k0 + lv3 * 7 * s_ + fv3 * 2 - dn * 3, k0 + lv3 * 14.5 * s_ + fv3 * 1 + dn * 1, k0 + lv3 * 15 * s_ + fv3 * 3 + dn * 8, k0 + lv3 * 9 * s_ + fv3 * 4.5 + dn * 7, k0 + fv3 * 1.5 + dn * 1], 2.9, 2.2, LC, 'foot', out=tuple(nf), n=14, line=inkl, sec=6, dense=.7)
            F.strip('bowt' + nm, [k0 + fv3 * .6, k0 + lv3 * 6 * s_ + fv3 * 5 + dn * 7, k0 + lv3 * 10 * s_ + fv3 * 6.5 + dn * 15], 2.6, 2.0, LC, 'foot', out=tuple(nf), n=8, line=.3, sec=6, dense=.6)
        F.c.box('knot', k0[0], k0[2], k0[1] - 1, 3.4, 3.0, 3.6, LC, mode='foot', rnd=1.4, line=.35, sq=3, both=True, yaw=turn); return P_

    # ---------- 绕身子一圈的带子 ----------
    def wrap(self, y, a, off):
        """上衣面（c.T）外面 off 那么远、高 y、角度 a 的点"""
        X = A0(self.c.T); y = np.broadcast_to(np.asarray(y, float), np.shape(a)); w, f, b, q = (np.interp(y, X[:, 0], X[:, k]) for k in (1, 2, 3, 4)); cs, sn = np.cos(a), np.sin(a); e = 2 / q; S_ = np.sign(sn) * np.abs(sn) ** e; C_ = np.sign(cs) * np.abs(cs) ** e; return np.stack([self.cx + (w + off) * S_, np.where(cs >= 0, f + off, b + off) * C_, y], -1)

    def girdle(self, name, mat, yc, h, t=3.4, n=72, mode='hips', line=.45, smooth=True, rows=None, depth=None):
        """yc(x, d) 中线；h 半高；t 厚。衣服面上那一圈取上下两边的平均（衣服自己被勒进去一点）"""
        a = np.linspace(0, 2 * math.pi, 721); p = self.wrap(np.full(721, float(yc(self.cx, 60))), a, 0)
        for _ in range(6): y = yc(p[:, 0], p[:, 1]); p = self.wrap(y, a, 0)
        out = []; T_ = rows or [(-h, -2.0), (-h, t * .72), (-h + 1.6, t), (h - 1.6, t), (h, t * .72), (h, -2.0)]
        for dy, o in T_: q = self.wrap(y if smooth else y + dy, a, o); q[:, 2] = y + dy; out.append(resample(q, n + 1)[:-1])
        self.gird = (a, y); return self.F.add(self.R.loft(name, out, mat, line=line), mode)

    def on_girdle(self, x, t=3.4, back=False):
        """带子正面（背面）外皮上 x 处的 (x, d, y)"""
        a, y = self.gird; p = self.wrap(y, a, t); m = (np.cos(a) < 0) if back else (np.cos(a) > 0); p = p[m]; i = np.argsort(p[:, 0]); p = p[i]; return A0([x, np.interp(x, p[:, 0], p[:, 1]), np.interp(x, p[:, 0], p[:, 2])])

    # ---------- 腰包 ----------
    def satchel(self, name, o, w, h, t, yaw, col, dark, edge=None, flap=.48, snap='#cdbda4', lean=0.0, mode='hips', tongue=.12, line='#3a2a20'):
        """o (x, d, y) 盒子正中间；w / h / t 半宽、半高、半厚；yaw 正面朝外侧转几度（负 = 朝画面左边）；盖子占上面 flap 那么高、中间再垂下去 tongue；lean 底下往外撇多少"""
        F, c, R = self.F, self.c, self.R; a = math.radians(yaw); fx, nx_ = A0([math.cos(a), -math.sin(a), 0]), A0([math.sin(a), math.cos(a), 0]); o = A0(o, float); CO, DK, LN = rgb(col), rgb(dark), rgb(line); ED = rgb(edge) if edge is not None else np.clip(CO * 1.12 + .02, 0, 1); dn = A0([0, 0, 1.0])
        n = 40; e = np.linspace(0, 2 * math.pi, n, endpoint=False); sg = lambda v, p: np.sign(v) * np.abs(v) ** p
        def sec(k, z, sq=5.0, g=0.0): u, v = sg(np.sin(e), 2 / sq) * (w * k), sg(np.cos(e), 2 / sq) * (h * (1 - (1 - k) * w / h)); bul = 1 + .05 * v / h; return o + np.outer(u * bul, fx) + np.outer(z + lean * (v / h) * .5, nx_) + np.outer(v, dn)
        def loc(ctx): x, d, y = R.art(ctx.pos); p = np.stack([x, d, y], 1) - o; return p @ fx, p[:, 2], p @ nx_
        def body(ctx, cur):
            u, v, z = loc(ctx); r = np.repeat(CO[None], len(u), 0); k = smoothstep(t * .72, t * .55, z)[:, None]; r = r * (1 - k) + DK * k; m = (np.exp(-((z - t * .70) / .8) ** 2) * .85)[:, None]; r = r * (1 - m) + LN * m; q = (smoothstep(h * .55, h * .95, v) * .16)[:, None]; return (r * (1 - q)).astype(F32)
        F.add(R.loft(name, [sec(.82, -t), sec(.95, -t * .92), sec(1, -t * .7), sec(1.0, t * .55), sec(.985, t * .78), sec(.93, t * .94), sec(.80, t), sec(.40, t * 1.02)], Skin(CO, body, shade=.3), cap0=True, cap1=True, line=.5), mode)
        # 盖子：从后上沿翻过来，下沿中间垂一点
        fh = 2 * h * flap; m = 23; uu = np.linspace(-1, 1, m); rows = []; W_ = w * 1.035
        for s_, (zz, vv) in zip(np.linspace(0, 1, 9), ((-t * .95, -h * .97), (-t * .45, -h * 1.045), (t * .35, -h * 1.05), (t * .86, -h * .99), (t * 1.07, -h * .84), (t * 1.12, -h + fh * .40), (t * 1.12, -h + fh * .66), (t * 1.11, -h + fh * .88), (t * 1.10, -h + fh))):
            g = smoothstep(.45, 1, s_); dp = g * (2 * h * tongue * (1 - np.abs(uu) ** 2.2) - 2 * h * .05 * smoothstep(.72, 1, np.abs(uu))); wv = W_ * (1 - .03 * g); sag = -1.8 * smoothstep(.86, 1.0, np.abs(uu)) * (s_ > .25); rows.append(o + np.outer(uu * wv, fx) + np.outer(zz + sag + lean * (vv / h) * .5, nx_) + np.outer(vv + dp, dn))
        th = 2.6; inn = [q - nx_ * (th if i > 3 else 0) + dn * (th if i <= 3 else 0) for i, q in enumerate(rows)]; rr = [np.vstack([a_, b_[::-1]]) for a_, b_ in zip(rows, inn)]
        def lid(ctx, cur):
            u, v, z = loc(ctx); dp = 2 * h * tongue * (1 - np.clip(np.abs(u) / W_, 0, 1) ** 2.2) - 2 * h * .05 * smoothstep(.72, 1, np.abs(u) / W_); b = (-h + fh + dp) - v; s1 = np.minimum(b, W_ * .97 - np.abs(u)); r = np.repeat(np.clip(CO * 1.05, 0, 1)[None], len(u), 0); k = (smoothstep(4.0, 3.2, s1) * (z > t * .6))[:, None]; r = r * (1 - k) + ED * k; m_ = (np.exp(-((s1 - 4.0) / .65) ** 2) * (z > t * .6) * .85)[:, None]; r = r * (1 - m_) + LN * m_; return r.astype(F32)
        F.add(R.loft(name + '_flap', rr, Skin(CO, lid, shade=.25), cap0=True, cap1=True, line=.5), mode)
        k0 = o + nx_ * (t * 1.10 + lean * ((-h + fh + 2 * h * tongue * .35) / h) * .5) + dn * (-h + fh + 2 * h * tongue * .30); ring = lambda r, z: k0 + nx_ * z + np.outer(np.sin(e[::3]) * r, fx) + np.outer(np.cos(e[::3]) * r, dn); F.add(R.loft(name + '_snap', [ring(4.6, -.5), ring(4.5, 1.1), ring(3.4, 2.2), ring(2.6, 1.5), ring(1.3, 1.5), ring(1.1, 2.3)], Skin(rgb(snap), lambda ctx, cur: cur, shade=.3), cap1=True, line=.35, dense=1.4), mode)

    # ---------- 棒球帽 ----------
    def cap(self, O, rows, top, th=9, brim=(52, 124, 139), col='#7fa56f', dark='#5d8253', ink='#3c5738', btn=None, back=(26, 30), hair='#3a2f2c', a=72, bw=.92, panels=6, puff=1.4, under=None, bh=(1, 6), eyes=True, extra=(), rim=True, arch=2.2, rowst=(.18, .34, .50, .66, .82)):
        """O = (d, y) 帽圈中间；th 帽圈往后低几度；rows [(高, 半宽, 前, 后)…]；top 顶高；brim (往前多长, 前沿 y, 两边 y)；back 后面的开口 (半宽, 高)"""
        F, c, R, cx = self.F, self.c, self.R, self.cx; t_ = math.radians(th); up, fw = A0([0, -math.sin(t_), -math.cos(t_)]), A0([0, math.cos(t_), -math.sin(t_)]); O = A0([cx, O[0], O[1]], float); CO, DK, IK = rgb(col), rgb(dark), rgb(ink); n = 60; N = 14; RW = A0(rows, float); hs = RW[0, 0] + (top - RW[0, 0]) * np.sin(np.linspace(0, math.pi / 2, N)) ** 1.0; hs[-1] = RW[-1, 0]; hs = np.unique(np.clip(hs, RW[0, 0], RW[-1, 0])); T = pch(RW, hs); A = np.linspace(0, 2 * math.pi, n, endpoint=False); sx = 2 * math.pi / panels
        def ring(h, w, f, b, ang=A, pf=0.0): s, q = np.sin(ang), np.cos(ang); k = 1 + pf * np.abs(np.sin(ang * panels / 2)) ** .55 / 80; return O + np.outer(w * s * k, [1, 0, 0]) + np.outer(np.where(q >= 0, f, b) * q * k, fw) + np.outer(np.full(len(ang), float(h)), up)
        def loc(ctx): x, d, y = R.art(ctx.pos); p = np.stack([x, d, y], 1) - O; h = p @ up; u, v = p[:, 0], p @ fw; w, f, b = pch(RW, np.clip(h, RW[0, 0], RW[-1, 0]))[..., 0:3].T; return np.arctan2(u / w, v / np.where(v >= 0, f, b)), h, u, v, np.hypot(u, v)
        bk = back or (0, 0)
        def paint(ctx, cur):
            an, h, u, v, r = loc(ctx); o = np.repeat(CO[None], len(h), 0); k = smoothstep(RW[0, 0] + 16, RW[0, 0] - 1, h)[:, None] * .55; o = o * (1 - k) + DK * k; k = smoothstep(-.1, -1, np.cos(an))[:, None] * .22; o = o * (1 - k) + DK * k; m = np.abs((an + sx / 2) % sx - sx / 2) * r; hole = (np.abs(u) < bk[0] + 1.5) & (v < 0) & (h < RW[0, 0] + bk[1]); q = np.exp(-(m / .85) ** 2) * .85 * (r > 6); st = np.exp(-((m - 3.3) / .42) ** 2) * .30 * (r > 12) * ((h * .55) % 1 > .30); q = np.maximum(q, st)
            for i in range(panels if eyes else 0):                                                # 每片上一个气眼
                ea = (i + .5) * sx; hh = RW[0, 0] + (top - RW[0, 0]) * .70; w, f, b = pch(RW, hh)[0][:3]; e = A0([w * math.sin(ea), (f if math.cos(ea) >= 0 else b) * math.cos(ea)]); g = np.sqrt((u - e[0]) ** 2 + (v - e[1]) ** 2 + (h - hh) ** 2); q = np.maximum(q, np.exp(-((g - 2.3) / .7) ** 2) * .6); q = np.maximum(q, (g < 1.3) * .9)
            if back:                                                               # 后面的开口：里面看见头发，边上一圈包边
                rr_ = np.sqrt((u / bk[0]) ** 2 + (np.maximum(h - RW[0, 0] - 7, 0) / (bk[1] - 7)) ** 2); B = v < 0; ins = smoothstep(1.02, .98, rr_) * B * (h > RW[0, 0] + 5); rim = (np.exp(-((rr_ - 1.03) / .022) ** 2) + np.exp(-((rr_ - 1.17) / .016) ** 2) * .4) * B * (h > RW[0, 0] + 5); q = np.maximum(q * (1 - ins), np.clip(rim, 0, 1) * .85); o = o * (1 - ins[:, None]) + rgb(hair) * ins[:, None]
            b_ = np.exp(-((h - RW[0, 0] - 7.5) / .5) ** 2) * .35; q = np.maximum(q, b_ * (1 - (ins if back else 0))); return (o * (1 - q[:, None]) + IK * q[:, None]).astype(F32)
        F.add(R.loft('cap', [ring(h, *q[:3], pf=puff * smoothstep(top, top * .5, h) * smoothstep(RW[0, 0], RW[0, 0] + 12, h)) for h, q in zip(hs, T)], Skin(CO, paint, *extra, shade=.28), cap1=O + up * top, dense=1.5, line=.55), 'head'); r0 = RW[0]
        i = lambda h, o: ring(h, r0[1] + o, r0[2] + o, r0[3] + o); F.add(R.loft('cap_band', [i(r0[0] + 3, -8), i(r0[0] - .8, -3), i(r0[0] + .4, -.4), i(r0[0] + 3, .4)], Skin(DK, shade=.3), dense=.8, line=0), 'head')
        if back:                                                                   # 调节带
            st = np.linspace(-1, 1, 17) * (bk[0] + 11) / r0[1]; P = [ring(r0[0] + 3.4, r0[1] + 1.2, r0[2], r0[3] + 1.2, ang=math.pi - np.arcsin(np.clip(st, -1, 1)))]; P = P[0]; F.strip('cap_strap', P, 9.5, 2.6, Skin(np.clip(CO * .96, 0, 1), shade=.25), 'head', out=(0, -1, 0), n=21, both=False, line=.4, sec=6); q = P[4]; F.c.box('cap_buckle', q[0], q[2], q[1], 5.2, 5.8, 2.2, Skin(DK, shade=.3), mode='head', back=True, rnd=1.2, line=.4)
        bt_ = rgb(btn) if btn is not None else DK; F.add(R.loft('cap_btn', [ring(top - 2.5, 8.8, 8.4, 8.8, A[::4]), ring(top + 1.5, 8.6, 8.2, 8.6, A[::4]), ring(top + 4.2, 6.6, 6.2, 6.6, A[::4]), ring(top + 5.4, 3.4, 3.2, 3.4, A[::4])], Skin(bt_, shade=.3), cap1=True, line=.5), 'head')
        m = 31; B = np.radians(np.linspace(-a, a, m)); s, q = np.sin(B), np.cos(B)
        def vis(t, dz):
            p = O + np.outer((r0[1] + 1) * s, [1, 0, 0]) + np.outer((r0[2] + 1) * q, fw) + np.outer(r0[0] + bh[0] + bh[1] * q * q, up); e_ = np.clip(np.cos(B * 90 / a), 0, 1); g_ = smoothstep(0, .5, e_); p[:, 1] += brim[0] * e_ ** .62 * t; p[:, 0] = cx + (p[:, 0] - cx) * (1 - (1 - bw) * t); p[:, 2] = p[:, 2] * (1 - t * g_) + (brim[1] + (brim[2] - brim[1]) * np.abs(s / s[-1]) ** arch) * t * g_ - 4.5 * math.sin(math.pi * t) * q + dz * (.25 + .75 * g_); return p      # 两头收圆，不留一刀切的硬边
        ts = (0, .2, .4, .6, .8, .95, 1); tp, bt = [vis(t, 0) for t in ts], [vis(t, 4.0 if t < .97 else 2.8) for t in ts[::-1]]; k_ = len(ts); tot = 2 * k_; UN = rgb(under) if under is not None else DK
        def bp(ctx, cur):
            z = ctx.uv[:, 0] * tot; o = np.repeat(CO[None], len(z), 0); dn_ = smoothstep(k_ - .7, k_ - .4, z); t = np.interp(z, np.arange(k_), ts); q = np.zeros(len(z))
            for e in rowst: q = np.maximum(q, np.exp(-((t - e) / .011) ** 2) * .42)
            q = q * (1 - dn_); o = o * (1 - q[:, None]) + IK * q[:, None]; return (o * (1 - dn_[:, None]) + UN * dn_[:, None]).astype(F32)
        p = R.loft('cap_brim', tp + bt + [tp[0]], Skin(CO, bp, shade=.2), closed=False, dense=1.4, line=.55); uv = np.asarray(p.uv).copy(); uv[:, 0] = np.repeat(np.arange(tot + 1) / tot, m)[:len(uv)]; p.uv = uv; F.add(p, 'head')

    # ---------- 翻过来盖住的盖子（背包、口袋） ----------
    def lid(self, name, o, fx, nx, path, W, drop, col, mode, th=3.0, m=25, edge=None, line='#4a3018', stitch=True, both=False, shade=.28, rows=None, xf=None):
        """o 原点；fx 横着的方向、nx 朝外的方向；path [(往外多少, 往下多少)…] 从后上沿翻到下沿；W(s) 半宽；drop(u) 下沿各处再往下多少（u -1..1）"""
        F, R = self.F, self.R; o, fx, nx = A0(o, float), A0(fx, float), A0(nx, float); dn = A0([0, 0, 1.0]); C = arcpath(catmull(np.column_stack([A0(path, float), np.zeros(len(path))]), 60), rows or 12)[:, :2]; uu = np.linspace(-1, 1, m); k = len(C); G = np.gradient(C, axis=0); G /= np.linalg.norm(G, axis=1, keepdims=True); out = []; inn = []
        for i, ((z, v), g) in enumerate(zip(C, G)):
            s_ = i / (k - 1); q = smoothstep(.45, 1, A0([s_]))[0]; n_ = nx * g[1] - dn * g[0]; n_ = n_ * (1 if (n_ @ nx) > -.2 else 1); P = o + np.outer(uu * W(s_), fx) + nx * z + np.outer(v + q * drop(uu), dn); sag = smoothstep(.86, 1.0, np.abs(uu)) * 2.0; P = P - np.outer(sag, n_); out.append(P); inn.append(P - n_ * th)
        rr = [np.vstack([a, b[::-1]]) for a, b in zip(out, inn)]; rr = [xf[0](q) for q in rr] if xf else rr; CO, LN = rgb(col), rgb(line); ED = rgb(edge) if edge is not None else np.clip(CO * 1.10 + .015, 0, 1); n2 = 2 * m; L = C[-1, 1]
        def paint(ctx, cur):
            x, d, y = xf[1](ctx) if xf else R.art(ctx.pos); p = np.stack([x, d, y], 1) - o; u = p @ fx; v = p[:, 2]; z = p @ nx; w = W(1.0); b = (L + drop(np.clip(u / w, -1, 1))) - v; s1 = np.minimum(np.maximum(b, 0), w * .985 - np.abs(u)); r = np.repeat(CO[None], len(u), 0); f = z > C[-1, 0] - 14; e = (smoothstep(3.4, 2.6, s1) * f)[:, None] * .7; r = r * (1 - e) + ED * e
            if stitch: t = (u + v) * .16; q = (np.exp(-((s1 - 5.2) / .55) ** 2) * f * ((t % 1) > .28) * .55)[:, None]; r = r * (1 - q) + LN * q
            g = (smoothstep(.55, 0, b / max(L, 1)) * f * 0)[:, None]; return (r * (1 - g)).astype(F32)
        return F.add(R.loft(name, rr, Skin(CO, paint, shade=shade), cap0=True, cap1=True, line=.5), mode, both=both)

    def strap(self, name, P, w, th, col, mode, out, n=20, both=False, stitch=.36, line=.42, tip=None, dark=None, skin=None):
        """一条皮带 / 背带：两边有压线；tip = 末端收圆"""
        CO = rgb(col); DK = rgb(dark) if dark is not None else np.clip(CO * .62, 0, 1)
        def paint(ctx, cur):
            v = np.abs(ctx.uv[:, 1] - .5) * 2; return cur
        w_ = list(w) if np.ndim(w) else [w] * len(P)
        if tip: P = list(P) + [tuple(A0(P[-1], float) + unit(A0(P[-1], float) - A0(P[-2], float)) * tip)]; w_ = w_ + [w_[-1] * .35]
        out = list(out) + [out[-1]] if isinstance(out, list) and len(out) < len(P) else out
        return self.F.add(self.R.ribbon(name, P, w_, th, skin or Skin(CO, shade=.35), out=out, n=n, sec=8, line=line), mode, both=both)

    def frame(self, name, o, fx, up, w, h, r, col, mode, both=False, bar=True):
        """方扣：o 中心，fx 横、up 竖"""
        F, R = self.F, self.R; o, fx, up = A0(o, float), unit(fx), unit(up); nz = np.cross(fx, up); e = 2 / 6; a = np.linspace(0, 2 * math.pi, 33)[:-1]; sg = lambda v: np.sign(v) * np.abs(v) ** e; C = o + np.outer(w * sg(np.sin(a)), fx) + np.outer(h * sg(np.cos(a)), up); T = np.roll(C, -1, 0) - np.roll(C, 1, 0); T /= np.linalg.norm(T, axis=1, keepdims=True); b = np.linspace(0, 2 * math.pi, 8, endpoint=False); s = np.cross(T, nz); rg = [p + np.outer(np.cos(b) * r, q) + np.outer(np.sin(b) * r, nz) for p, q in zip(C, s)]; M = Skin(rgb(col), shade=.2)
        F.add(R.loft(name, rg + [rg[0]], M, line=.35), mode, both=both)
        if bar: F.add(R.ribbon(name + '_pin', [o - up * h * .9 + nz * r, o + nz * r * 1.5, o + up * h * .9 + nz * r], r * 1.5, r * 1.1, M, out=tuple(nz), n=6, sec=6, line=.25), mode, both=both)

    def blob(self, name, o, r, mat, mode, both=False, n=10, line=.3):
        """小圆疙瘩（绳结、扣子）"""
        a = np.linspace(0, 2 * math.pi, n, endpoint=False); o = A0(o, float); return self.F.add(self.R.loft(name, [o + np.stack([np.sin(a) * r[0] * math.cos(q), np.cos(a) * r[1] * math.cos(q), np.full(n, r[2] * math.sin(q))], 1) for q in np.linspace(-1.2, 1.2, 6)], mat, cap0=True, cap1=True, line=line), mode, both=both)

    # ---------- 系带的靴子 ----------
    def workboot(self, org, turn=18, shift=0.0, dy=0.0, col='#93674a', dark='#6a4632', sole='#4a3029', cuff='#a0714f', lace='#b48a68', ink='#2e1a12', name='boot', k=1.0, cuffs=True, ey=(889, 931), w=24.6, bow=None, up=848.0):
        """大哥哥那双的样子：org (x, d) 脚踝中心；shift 整只往前多少；dy 整只往下多少；cuffs 上面翻下来的一圈"""
        F, c, R, cx = self.F, self.c, self.R, self.cx; S = lambda T_: [(u + shift, *q) for u, *q in T_]; CO, DK, LN, CF = rgb(col), rgb(dark), rgb(ink), rgb(cuff); u0 = org[1]
        top = [(u + shift, y + dy) for u, y in ((4, 846), (5.2, 890), (6.2, 900), (6.8, 912), (13, 921), (21, 930), (31, 935.2), (44, 937.8), (56, 940), (64, 944), (69, 952), (70.5, 963), (70.8, 967))]; back = [(y + dy, u + shift) for y, u in ((846, -64), (880, -62.6), (895, -61.4), (910, -59.6), (917, -62.6), (924, -60.6), (936, -63.5), (950, -65.5), (967, -66))]
        plan = S([(-66.5, 0, 0), (-64.5, 9, 0), (-60, 16, 0), (-52, 21, 0), (-40, 23.5, 0), (-26, 23.2, .5), (-10, 22.6, 1), (6, 24.5, 2), (24, 28.4, 3), (40, 30.2, 3.5), (53, 28.6, 3), (62, 23.5, 2), (68, 15.5, 1), (71.2, 7.5, .5), (72.5, 0, 0)]); soles = [(u, a + dy, b + dy) for u, a, b in S([(-67, 961, 978.5), (-40, 962.8, 980), (-27, 964, 980), (-25, 964.2, 974), (-10, 966, 974), (6, 969.5, 979), (24, 971.3, 981.5), (44, 971, 980.5), (60, 967.5, 977.5), (73, 964, 973.5)])]
        def loc(ctx): x, d, y = R.art(ctx.pos); O, fv, lv, o0 = F.bt; X_ = np.where(x >= cx, x, 2 * cx - x); return (X_ - O[0]) * fv[0] + (d - O[1]) * fv[1] + o0 - shift, (X_ - O[0]) * lv[0] + (d - O[1]) * lv[1], y - dy
        G = lambda v, w: np.exp(-(v / w) ** 2); dash = lambda t: ((t * .17) % 1) > .30
        def paint(ctx, cur):
            u, v, y = loc(ctx); o = np.repeat(CO[None], len(u), 0); av = np.abs(v); fr = u > -22; k_ = smoothstep(955, 968, y) * .35 + smoothstep(-40, -62, u) * .28; o = o * (1 - np.clip(k_, 0, .6)[:, None]) + DK * np.clip(k_, 0, .6)[:, None]; ln = np.zeros(len(u))
            tg = smoothstep(9.2, 7.8, av) * fr * (u < 26) * (y < 936); o = o * (1 - tg[:, None]) + DK * .96 * tg[:, None]; ln = np.maximum(ln, G(av - 9, .75) * fr * (u < 27) * (y < 937) * .95); ln = np.maximum(ln, G(av - 15.5, .5) * fr * (u < 24) * (y < 934) * dash(y * 1.2 + u) * .5)
            q = u - (43 - 13 * np.clip(av / 25, 0, 1.15) ** 2); ln = np.maximum(ln, G(q, .85) * .9); ln = np.maximum(ln, G(q + 3.4, .5) * .45 * dash(v * 1.3))                                     # 鞋头
            q = u - (-36 - (y - 967) * .16); ln = np.maximum(ln, G(q, .8) * (y > 918) * (av > 4) * .85); ln = np.maximum(ln, G(q + 3.2, .5) * (y > 920) * .4 * dash(y * 1.3))                       # 后跟
            ln = np.maximum(ln, G(y - (916 + (u + 60) * .10), .7) * (u < -10) * .55); ln = np.maximum(ln, G(y - 964, 1.2) * .4); hi = G(u - 57, 9) * G(v - 6, 8) * (y < 952) * .16; o = o + (1 - o) * hi[:, None]; return (o * (1 - ln[:, None]) + LN * ln[:, None]).astype(F32)
        def spaint(ctx, cur):
            u, v, y = loc(ctx); o = cur * (.78 + .36 * smoothstep(977, 966, y))[:, None]; q = G((u * .22) % 1 - .5, .16) * (y > 971) * .22; return (o * (1 - q[:, None])).astype(F32)
        P_ = F.boot(Skin(CO, paint, shade=.26), Skin(rgb(sole), spaint, shade=.26), (org[0], org[1], org[1]), turn, back, top, plan, soles, (w, 2.25), [y + dy for y in (973, 967, 962, 957, 952, 948, 945, 942.5, 940.5, 939, 937.5, 936, 934, 931.5, 928.5, 924.5, 919.5, 913, 905, 896, 886, 876, 864) + (() if cuffs else (856, up + 2.5))], name=name)
        a = math.radians(turn); r = A0([math.cos(a), -math.sin(a)]); uc = cx + (org[0] - cx) * r[0] + org[1] * r[1]; nf = A0([math.sin(a), math.cos(a), -.35]); ce = lambda w, l, y, n=48: P_(np.cos(np.linspace(0, 2 * np.pi, n, endpoint=False) + np.pi) * l - 30.5 + shift, np.sin(np.linspace(0, 2 * np.pi, n, endpoint=False) + np.pi) * w, np.full(n, float(y) + dy))
        if cuffs:
            def cp(ctx, cur):
                u, v, y = loc(ctx); o = np.repeat(CF[None], len(u), 0); q = G(y - 875.5, .55) * .5 * dash((v + u) * 1.1) + G(y - 852.5, .55) * .4 * dash((v + u) * 1.1); o = o * (1 - smoothstep(866, 881, y)[:, None] * .12); return (o * (1 - q[:, None]) + LN * q[:, None]).astype(F32)
            F.add(R.loft(name + '_cuff', [ce(26, 33, 853), ce(30.5, 36.8, 848.5), ce(32.2, 38.2, 849.5), ce(31.9, 38, 858), ce(31, 37.6, 868), ce(30.2, 37.2, 876.5), ce(29.2, 36.2, 880), ce(25.5, 33, 878)], Skin(CF, cp, shade=.26), line=.55), 'foot', both=True); F._bvh = {}
            F.patch(name + '_flap', [(uc + a_, b_ + dy) for a_, b_ in ((-12, 850.5), (-4, 847.5), (6, 847.5), (12.5, 850), (11.5, 884), (3, 887.5), (-10.5, 885.5))], 5.0, name + '_cuff', Skin(DK, lambda ctx, cur: (np.repeat(DK[None], len(ctx.pos), 0) * 1.08).astype(F32), shade=.26), 'foot', ang=turn, flat_=1, smooth=5, puff=1.2, bev=2.0, rnd=3)
        if not cuffs:
            pr = lambda u_, v_, y_: P_(np.array([u_ + shift], float), np.array([v_], float), np.array([y_ + dy], float))[0]; cs, sn = np.cos(np.linspace(0, 2 * np.pi, 48, endpoint=False) + np.pi), np.sin(np.linspace(0, 2 * np.pi, 48, endpoint=False) + np.pi); rg = lambda a_, l, y: P_(cs * l - 30 + shift, sn * a_, up + y + dy - 3.0 * cs * 0)
            F.add(R.loft(name + '_rim', [rg(w + .4, 34.4, 8), rg(w + 2.0, 36.0, 7), rg(w + 2.6, 36.6, 2), rg(w + 1.2, 35.2, -1.8), rg(w - 1.6, 32.4, -1.6), rg(w - 2.4, 31.6, .5), rg(w - 2.5, 31.5, 2.5)], Skin(CF, shade=.22), line=.5), 'foot', both=True)
            self.strap(name + '_tongue', [pr(-2, 0, up + 20), pr(3.5, 0, up + 8), pr(6.5, 0, up - 2), pr(8.5, 0, up - 10)], [25, 26, 26, 22], 4.5, cuff, 'foot', out=tuple(nf * [1, 1, 0]), n=9, both=True, tip=1.5)
        F._bvh = {}; LC = c.flat(lace); EY = np.linspace(*ey, 6) + dy; pt = lambda U_, Y_: F.drop((name,), np.ravel(U_) + uc, np.ravel(Y_), turn)[0]
        for i in range(5):
            for j in (0, 1): t = np.linspace(0, 1, 6); m_ = pt(-9.8 + 19.6 * (t if j == 0 else 1 - t), EY[i] + (EY[i + 1] - EY[i]) * t); F.strip(f'lace{i}{j}', m_ + nf * (1.1 + .8 * j), 2.7, 2.2, LC, 'foot', out=tuple(nf), n=7, line=.3, sec=6, dense=.6)
            for s_ in (1, -1): q = pt([s_ * 11.4], [EY[i]])[0]; e = np.linspace(0, 2 * math.pi, 8, endpoint=False); lv = A0([r[0], r[1], 0]); f3 = unit(nf); u3 = np.cross(lv, f3); F.add(R.loft(f'eye{i}{"ab"[s_ < 0]}', [q + f3 * z + np.outer(np.cos(e) * ra, lv) + np.outer(np.sin(e) * ra, u3) for ra, z in ((2.1, -.4), (2.0, .9), (1.0, .9))], c.flat('#b9a48c'), cap1=True, line=.2, dense=1.0), 'foot', both=True)
        if bow:
            kn = pt([0], [bow + dy])[0] + nf * 3.5; lv = A0([r[0], r[1], 0]); dn = A0([0, 0, 1.0])
            for s_ in (1, -1):
                L_ = [kn, kn + lv * 8 * s_ - dn * 4 + nf * 2, kn + lv * 15 * s_ + dn * 1 + nf * 1.5, kn + lv * 14 * s_ + dn * 8, kn + lv * 6 * s_ + dn * 5 + nf * 1.5, kn]; F.strip(f'bow{"ab"[s_ < 0]}', np.asarray(L_), 2.8, 2.2, LC, 'foot', out=tuple(nf), n=15, line=.3, sec=6, dense=.6)
                L_ = [kn, kn + lv * 4 * s_ + dn * 8 + nf * 1.5, kn + lv * 8 * s_ + dn * 20 + nf * 1.0, kn + lv * 7 * s_ + dn * 30 + nf * .5]; F.strip(f'bowt{"ab"[s_ < 0]}', np.asarray(L_), 2.6, 2.1, LC, 'foot', out=tuple(nf), n=9, line=.3, sec=6, dense=.6)
            self.blob(name + '_knot', kn + nf * 1.2, (3.6, 2.6, 3.2), LC, 'foot', both=True)
        return P_

    def ringbox(self, o, w, t, n=14, sq=4.0):
        """一圈小方框（拉链头、皮带头这种往下一截截放样的）：o 中心，w / t 半宽、半厚"""
        a = np.linspace(0, 2 * math.pi, n, endpoint=False); g = lambda v: np.sign(v) * np.abs(v) ** (2 / sq); return np.stack([o[0] + w * g(np.sin(a)), o[1] + t * g(np.cos(a)), np.full(n, float(o[2]))], 1)

    # ---------- 登山双肩包（男女主角同一款） ----------
    def backpack(self, k=(1, 1, 1), y0=0.0, BAG='#d8aa5f', DBAG='#a97c44', LEA='#96694a', metal='#c9ccd0', ink='#4a3018', loop=True):
        """标准尺寸照男主角量；k (宽, 前后, 高) 缩放，y0 往下挪多少：画里的 y = 标准 y × 高 + y0。背带另外搭（pads）"""
        F, c, R, cx = self.F, self.c, self.R, self.cx; BK = A0([0, -1.0, 0]); FX = A0([1.0, 0, 0]); CO, DK, LN = rgb(BAG), rgb(DBAG), rgb(ink); K = A0(k, float); km = float(K.mean()); G = lambda v, w: np.exp(-(v / w) ** 2)
        M = lambda P: A0(P, float) * K + [cx, 0, y0]

        def U(ctx): x, d, y = R.art(ctx.pos); return (x - cx) / K[0], d / K[1], (y - y0) / K[2]
        BT = A0([(277, 60, -97, 22, 3.0), (283, 68, -97.5, 28, 3.2), (295, 73, -98.5, 34, 3.4), (312, 77, -100, 38, 3.5), (350, 84, -103.5, 43.5, 3.6), (400, 90.5, -106, 45.5, 3.6), (445, 92, -107, 46, 3.6), (475, 90, -107, 45.5, 3.6), (493, 85, -106.5, 43, 3.5), (505, 76, -106, 37, 3.3), (511, 62, -105.5, 28, 3.0)], float); a = np.linspace(0, 2 * np.pi, 57)[:-1]

        def ringb(y): w, d, h, s = pch(BT, y)[0]; cs, sn = sup(a, s); return M(np.stack([w * sn, d + h * cs, np.full(len(a), float(y))], 1))
        seg = lambda p, q, u, v, w0: (lambda t: smoothstep(1, .4, np.hypot(u - p[0] - t * (q[0] - p[0]), v - p[1] - t * (q[1] - p[1])) / (w0 * np.sin(t * np.pi).clip(.05, 1))))(np.clip(((u - p[0]) * (q[0] - p[0]) + (v - p[1]) * (q[1] - p[1])) / ((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2), 0, 1))

        def body(ctx, cur):
            x, d, y = U(ctx); n = ctx.nrm; o = np.repeat(CO[None], len(x), 0); m = smoothstep(470, 508, y) * .55 + smoothstep(300, 283, y) * .35 + smoothstep(-.2, .6, -n[:, 1]) * .25; m = np.clip(m, 0, .75)[:, None]; o = o * (1 - m) + DK * m; ax = np.abs(x); w = pch(BT, y, 1)
            ln = np.maximum(G(ax - w * .90 + (y - 400) * .02, .8) * (d < -118) * (y > 340) * .45, G(y - (496 + (ax / 60) ** 2 * -4), .8) * (d < -110) * .5)
            for p, q, w0 in (((30, 368), (4, 388), 3.2), ((-64, 372), (-60, 430), 1.6), ((62, 360), (66, 420), 1.6)): ln = np.maximum(ln, seg(p, q, x, y, w0) * (d < -120) * .30)
            for p, q, w0 in (((-84, 296), (-100, 340), 2.6), ((-100, 298), (-98, 345), 2.0), ((-72, 292), (-66, 330), 2.0)): ln = np.maximum(ln, seg(p, q, d, y, w0) * (np.abs(n[:, 0]) > .6) * .35)
            m = smoothstep(281.5, 280, y)[:, None]; o = o * (1 - ln[:, None]) + LN * ln[:, None]; return (o * (1 - m) + rgb('#5a3a26') * m).astype(F32)
        F.add(R.loft('bag', [ringb(y) for y in np.unique(np.concatenate([BT[:, 0], np.linspace(283, 505, 15)]))], Skin(CO, body, shade=.28), cap0=True, cap1=True, line=.55), 'chest'); O, xf = (0, 0, 0), (M, U); gr = lambda lo, hi, f0: (lambda ctx, cur: (CO * (1 - (m := f0(*U(ctx))[:, None])) + DK * m).astype(F32))
        # 翻盖 + 两条长皮带
        path = [(70, 284), (78, 273), (95, 267.5), (113, 270), (127, 281), (138, 299), (147, 322), (153, 345)]; self.lid('bag_lid', O, FX, BK, path, lambda s: 60 + 10 * smoothstep(0, .30, A0([s]))[0] + 8 * smoothstep(.3, 1, A0([s]))[0], lambda u: 22 * (1 - np.clip((np.abs(u) - .62) / .38, 0, 1) ** 2.0) - 2, BAG, 'chest', th=4.5, m=33, rows=15, xf=xf)
        BO = tuple(BK * .9 + A0([0, 0, -.35])); lea = lambda nm, w, P, tip, n: self.strap(nm, [tuple(q) for q in M([(42, d, y) for d, y in P])], w * K[0], 3.0 * km, LEA, 'chest', out=[BO] * len(P), n=n, both=True, tip=tip); P1 = lambda x, d, y: tuple(M([(x, d, y)])[0])
        lea('bag_strap', 17.5, [(-97.5, 263.5), (-116, 267), (-131, 279), (-142, 298), (-151, 322), (-157.5, 346), (-159.5, 366), (-157, 382), (-156, 396), (-156, 406)], 8, 22)
        bk = lambda nm, d, y, w, h: self.frame(nm, P1(42.5, d, y), (1, 0, 0), (0, 0, -1), w * K[0], h * K[2], 1.7 * km, metal, 'chest', both=True)
        kp = lambda nm, d, y, w: (lambda p: c.box(nm, p[0], p[2], p[1], w * K[0], 2.4 * km, 4.3 * km, c.flat(LEA), mode='chest', back=True, rnd=1.0, line=.4, both=True))(P1(42.5, d, y)); bk('bag_buckle', -160.5, 377, 9.6, 8.6); kp('bag_keeper', -157, 388.5, 9.8)
        # 下面的口袋
        sl = lambda d, w, h, y=453, n=40, sq=4.2: (lambda t: M(np.stack([w * np.sign(np.sin(t)) * np.abs(np.sin(t)) ** (2 / sq), np.full(n, float(d)), y - h * np.sign(np.cos(t)) * np.abs(np.cos(t)) ** (2 / sq)], 1)))(np.linspace(0, 2 * np.pi, n, endpoint=False))
        F.add(R.loft('bag_pocket', [sl(-146, 67, 45), sl(-160, 69, 46), sl(-166, 68, 45), sl(-170, 64, 41.5), sl(-171.5, 52, 31)], Skin(CO, gr(0, 0, lambda x, d, y: np.clip(smoothstep(475, 500, y) * .5 + smoothstep(-158, -150, d) * .4, 0, 1)), shade=.28), cap1=True, line=.5), 'chest')
        self.lid('pocket_lid', O, FX, BK, [(147, 408.5), (157, 406.5), (166, 408), (172, 414), (174.5, 424), (175, 434)], lambda s: 69.5, lambda u: 15.5 * (1 - np.clip((np.abs(u) - .70) / .30, 0, 1) ** 2.0) - 1, BAG, 'chest', th=3.4, m=29, rows=11, xf=xf)
        lea('pocket_strap', 13.5, [(-177.5, 428), (-178.5, 440), (-178, 452), (-175.5, 464), (-173.5, 474), (-173, 482)], 6, 14); bk('pocket_buckle', -178.5, 459.5, 8.6, 7.4); kp('pocket_keeper', -173.5, 469.5, 8.4)
        # 侧袋
        sx = lambda x, h, dd, y=441, n=36, sq=4.0: (lambda t: M(np.stack([np.full(n, float(x)), -107 + dd * np.sign(np.cos(t)) * np.abs(np.cos(t)) ** (2 / sq), y - h * np.sign(np.sin(t)) * np.abs(np.sin(t)) ** (2 / sq)], 1)))(np.linspace(0, 2 * np.pi, n, endpoint=False))
        F.add(R.loft('side_pocket', [sx(82, 45, 33), sx(94, 46, 34), sx(105, 45.5, 34), sx(112, 43.5, 32.5, 442), sx(115.5, 38, 28, 443), sx(116.5, 24, 18, 444)], Skin(CO, gr(0, 0, lambda x, d, y: .45 * smoothstep(462, 486, y)), shade=.28), cap1=True, line=.5), 'chest', both=True)
        xs = (M, lambda ctx: (lambda x, d, y: (np.abs(x), d, y))(*U(ctx))); self.lid('side_lid', (0, -107, 0), (0, -1.0, 0), (1.0, 0, 0), [(80, 398), (90, 391), (102, 390.5), (112, 395), (118, 405), (120, 416)], lambda s: 35.5, lambda u: 13 * (1 - np.clip((np.abs(u) - .62) / .38, 0, 1) ** 2.0) - 1, BAG, 'chest', th=3.4, m=23, both=True, rows=10, xf=xs)
        self.strap('side_strap', [P1(x, -107, y) for x, y in ((121, 411), (122, 424), (120.5, 436), (118.5, 445))], 11.5 * K[0], 3.0 * km, LEA, 'chest', out=(1.0, 0, 0), n=12, both=True, tip=5); c.add(R.ribbon('side_clip', [P1(122.6, -112.5, 428), P1(123.4, -107, 428), P1(122.6, -101.5, 428)], 5.5 * km, 2.2 * km, c.flat(metal), out=(1, 0, 0), n=5, sec=6, line=.35), 'chest', both=True)
        if loop: self.strap('bag_loop', [P1(*q) for q in ((-15, -80, 276), (-14, -84, 258), (-8, -89, 245), (0, -90.5, 241.5), (8, -89, 245), (14, -84, 258), (15, -80, 276))], 10 * km, 4 * km, LEA, 'chest', out=[(-1, -.2, 0), (-1, -.2, -.2), (-.5, -.2, -1), (0, -.2, -1), (.5, -.2, -1), (1, -.2, -.2), (1, -.2, 0)], n=21)

    def pads(self, over, front, w, tail, tw, jacket='jacket', col='#d8aa5f', tcol='#cfa055', lea='#96694a', clip=None, off=2.6):
        """背带：over [(x, d, y)…] 从包顶翻过肩膀；front [(x, y)…] 贴着衣服往下；w 一路的宽；tail [(y, 转几度, 离衣服多少)…] 下半截绕到胳膊底下；clip (x0, y0, x1, y1) 皮牌和塑料扣"""
        F, c, cx = self.F, self.c, self.cx; F._bvh = {}; JT = A0(c.T, float); P, N = F.drop((jacket,), A0([q[0] for q in front], float), A0([q[1] for q in front], float)); P = P + N * off; n0 = len(over); oo = [(0, -.8, -.5), (.1, -.8, -.6), (.1, -.6, -.8), (.1, -.25, -1), (.1, .1, -1), (.15, .55, -.8)]; oo = [oo[min(int(i * 6 / n0), 5)] for i in range(n0)] + [tuple(v) for v in N]
        self.strap('shoulder', [tuple(q) for q in over] + [tuple(p) for p in P], w, 4.6, col, 'chest', out=oo, n=36, both=True)

        def surf(y, g, o):                                                          # 衣服面上：高度 y、从正前往外转 g 度
            w_, f, b, e = (float(np.interp(y, JT[:, 0], JT[:, k])) for k in (1, 2, 3, 4)); g = np.radians(g); sn, cs = np.sin(g) ** (2 / e), np.sign(np.cos(g)) * np.abs(np.cos(g)) ** (2 / e); h = f if cs >= 0 else b; n = A0([np.sign(sn) * abs(sn) ** (e - 1) / w_, np.sign(cs) * abs(cs) ** (e - 1) / h, 0]); n /= np.linalg.norm(n); return A0([cx + w_ * sn, h * cs, y]) + n * o, n
        TQ = [surf(*t) for t in tail]; self.strap('shoulder_tail', [tuple(p) for p, n in TQ], tw, 3.0, tcol, 'chest', out=[tuple(n) for p, n in TQ], n=26, both=True)
        if clip:
            x0, ya, x1, yb = clip; P3, N3 = F.drop((jacket,), A0([x0, x1], float), A0([ya, yb], float)); n3 = (N3[0] + N3[1]) / 2; yaw = float(np.degrees(np.arctan2(n3[0], n3[1])))
            p = P3[0] + N3[0] * 4.6; c.box('tab', p[0], p[2], p[1], 6.4, 9.0, 2.4, c.flat(lea), mode='chest', rnd=1.2, line=.4, yaw=yaw, both=True); p = P3[1] + N3[1] * 2.4; c.box('clip', p[0], p[2], p[1], 8.2, 7.6, 5.0, c.flat('#6f4f38', lambda ctx, cur: cur * np.where((np.abs(self.R.art(ctx.pos)[2] - yb + 2.5) < .9)[:, None], .5, 1.0)), mode='chest', rnd=1.6, line=.45, yaw=yaw, both=True)
