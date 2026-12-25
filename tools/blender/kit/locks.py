# 回声岛 · 头发「最细」这一档（2026-12-20）：两层。上面一层浅色、下沿是一绺一绺的尖，尖往外翘；下面一层深色贴着头皮，到鬓角和后脖子；再加几绺翘出去的。
#
# 尖、凹口、翘的位置都写成高清头部图上的坐标（那张图按 1000×1000 看：art/people/face/<id>_h.png 正面、_h_s 侧面、_h_b 背面），自己换算成绕着头的角度 + 高度。
#   H = Hair(c, W)                            W [(y, 半宽, 前, 后)…]：上面那一层的外形（照三张图的轮廓量）
#   H.mass([('v','F',605,392), ('t','F',695,558,3), …])   绕一圈：v = 凹口，t = 尖（最后一个数 = 往外翘多少）；从正面中间往画面右边、绕到后面、再从左边回来
#   H.under(Wu, [('S',595,470), …])           下面那一层的下沿，只写一边（侧面图）
#   H.flick(name, [(x,d,y)…], 宽, 厚, 朝向)     翘出去的一绺
import math
import numpy as np
from .base import F32, Skin, catmull, rgb, smoothstep
from . import facehd as HD, art as A_
from .facehd import crops
from .figure import arcpath, ell
from .fine import pch

A0 = np.array


def curve(P, sharp=58, step=2.6):
    """手写的轮廓（一圈点）变成圆滑的线：拐得比 sharp 度还急的点当尖角留着，别的地方走曲线"""
    P = A0(P, float); n = len(P); a = P - np.roll(P, 1, 0); b = np.roll(P, -1, 0) - P; t = np.degrees(np.abs(np.arctan2(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0], (a * b).sum(1)))); k = [i for i in range(n) if t[i] > sharp] or [0]; o = []
    for i, j in zip(k, k[1:] + [k[0] + n]): q = P[np.arange(i, j + 1) % n]; L = np.linalg.norm(np.diff(q, axis=0), axis=1).sum(); o.append(arcpath(catmull(q, 16 * len(q)), max(2, int(L / step)))[:-1] if len(q) > 2 else arcpath(q, max(2, int(L / step)))[:-1])
    return np.concatenate(o)


class Bit:
    """高清头部图里单独一块（蝴蝶结、马尾、发带、帽子上的图案）：polys {'F': [(u, v)…], 'S': …, 'B': …}，1000×1000 的坐标；往里收 inset（去掉外圈黑边），外面用旁边的颜色补。
    b.skin(底色) → 按法线挑正 / 侧 / 背哪一张图"""
    K = 5

    def __init__(self, c, polys, inset=9, half=150, y0=30, y1=262):
        self.c = c; self.x0, self.y0 = c.cx - half, y0; W, H = 2 * half * self.K, (y1 - y0) * self.K; self.f = {}; a = c.art; CR = crops(c.id); yy, xx = np.mgrid[0:H, 0:W].astype(F32); X, Y = self.x0 + (xx + .5) / self.K, self.y0 + (yy + .5) / self.K
        for v, P in polys.items():
            A = HD.down(HD._load(f'{HD.DIR}/{c.id}_h{dict(F="", S="_s", B="_b")[v]}.png')[..., :3], 2); C_ = CR[v]; s = A.shape[0] / C_[2]
            if v == 'F': xr, yr = X, Y
            else: sx, k, b0 = getattr(a, 'mid_' + v); xr, yr = (X - c.cx) * k + sx, (Y - a.top) * k + b0
            U, V = (xr - C_[0]) * s, (yr - C_[1]) * s; q = HD.bil(A, np.clip(U - .5, 0, A.shape[1] - 1).ravel(), np.clip(V - .5, 0, A.shape[0] - 1).ravel()).reshape(H, W, 3); k_ = 1000 / A.shape[0]; m = np.zeros((H, W), bool)
            for p in (P if isinstance(P[0][0], (tuple, list)) else [P]):
                if v == 'F': e = [(C_[0] + u * C_[2] / 1000, C_[1] + w * C_[2] / 1000) for u, w in p]
                else: e = [((C_[0] + u * C_[2] / 1000 - sx) / k + c.cx, (C_[1] + w * C_[2] / 1000 - b0) / k + a.top) for u, w in p]
                m |= A_.inpoly((np.asarray(catmull(e + e[:1], 12 * len(e)), float) - [self.x0, self.y0]) * self.K, m.shape)
            m = ~A_.grow(~m, inset * C_[2] / 1000 * self.K); w_ = q.min(-1) > .86; m &= ~A_.grow(w_, 4); self.f[v] = HD.fill(q, m)

    def at(self, v, u, y): return HD.bil(self.f[v], (u - self.x0) * self.K - .5, (y - self.y0) * self.K - .5)

    def skin(self, base, dark=None, hard=.12, shade=.12, views='FSB', low=None, gain=1.0):
        c = self.c; R = c.R; CO = rgb(base); DK = rgb(dark) if dark is not None else CO * .7

        def layer(ctx, cur):
            x, d, y = R.art(ctx.pos); n = ctx.nrm; o = np.repeat(CO[None], len(x), 0).astype(F32); w = {'F': -n[:, 1], 'S': np.abs(n[:, 0]), 'B': n[:, 1]}; w = {k: w[k] for k in views if k in self.f}; W = {k: np.clip((v - .25) / .5, 0, 1) ** (1 / hard * .25) for k, v in w.items()}; t = sum(W.values()) + 1e-3
            for k, g in W.items(): u = x if k == 'F' else c.cx + d if k == 'S' else 2 * c.cx - x; o += (self.at(k, u, y) - CO) * (g / np.maximum(t, 1))[:, None]
            q = smoothstep(-.35, -.85, n[:, 2])[:, None] * .4; o = o * (1 - q) + DK * q
            if low: q = (smoothstep(low[0], low[1], y) * low[2])[:, None]; o = o * (1 - q) + DK * q
            return np.clip(o * gain, 0, 1).astype(F32)
        return Skin(CO, layer, shade=shade)


class Hair:
    twist = None                                                                   # (高度…, 度数…)：垂到胸前的那一绺越往下越往前转

    def __init__(self, c, W, light=None, dark='#50322a', ink='#2b1611', win=((48, 62), (66, 78), (116, 128), (132, 144))):
        self.c, self.R, self.cx, self.W, self.win = c, c.R, c.cx, W, win; self.crop = crops(c.id); self.dark, self.ink = rgb(dark), rgb(ink); self.light = rgb(light) if light is not None else np.asarray(c.hair_col, F32)

    # ---------- 图上的坐标 → 头上 ----------
    def xy(self, v, u, w):
        a = self.c.art; C_ = self.crop[v[0]]; X, Y = C_[0] + u * C_[2] / 1000, C_[1] + w * C_[2] / 1000
        if v == 'F': return X - self.cx, Y
        sx, k, b0 = getattr(a, 'mid_' + v[0]); return (X - sx) / k, (Y - b0) / k + a.top

    def shape(self, y, T=None):
        """这一圈的样子：w 半宽、f 前、b 后、d0 后半圈的圆心、p 前半圈有多鼓（2 = 椭圆，1 = 尖的）、wf 前半圈的半宽、d1 前半圈的圆心。W 里后面几个可以不写"""
        q = pch(T or self.W, y); n = q.shape[-1]; g = lambda i, v: q[..., i] if n > i else v
        return q[..., 0], q[..., 1], q[..., 2], g(3, 0 * q[..., 0]), g(4, 0 * q[..., 0] + 2), g(5, q[..., 0]), g(6, 0 * q[..., 0])

    def pos(self, v, u, w, T=None):
        """→ (角度, y)：角度 0 正前、+90 画面右边、±180 正后。v = 'A' 直接写角度和 y"""
        s = -1 if v.endswith('-') else 1
        if v[0] == 'A': return s * u, w
        q, y = self.xy(v, u, w); hw, f, b, d0, p, wf, d1 = (float(t[0]) for t in self.shape(np.asarray([y], float), T))
        if v == 'F': return math.copysign(math.degrees(math.asin(min(abs(q) / wf, .999) ** (p / 2))), q), y
        if v[0] == 'S':
            a = np.linspace(0, 180, 361); d = self.ring(np.full(361, y), a, T)[:, 1]; return s * float(np.interp(-q, -d, a)), y
        a = 180 - math.degrees(math.asin(np.clip(-q / hw, -.999, .999))); return (a if a <= 180 else a - 360), y

    def ring(self, y, a, T=None, off=0.0):
        w, f, b, d0, p, wf, d1 = self.shape(y, T)
        if self.twist: a = np.asarray(a, float); e = (a + 180) % 360 - 180; a = a - np.sign(e) * np.interp(y, *self.twist) * smoothstep(90, 72, np.abs(e))
        r = np.radians(a); c_, s_ = np.cos(r), np.sin(r); C, S, k = np.abs(c_), np.abs(s_), 2 / p; fr = c_ >= 0; g = smoothstep(90, 109, np.abs((np.asarray(a, float) + 180) % 360 - 180))
        W_ = np.where(fr, wf, wf + (w - wf) * g); D_ = np.where(fr, d1, d1 + (d0 - d1) * g); x = W_ * np.sign(s_) * np.where(fr, S ** k, S); d = np.where(fr, d1 + (f - d1) * C ** k, D_ - (b + D_) * C)
        nx, nd = np.sign(s_) * np.where(fr, S ** (2 - k), S) / W_, np.where(fr, C ** (2 - k) / np.maximum(f - d1, 1), -C / np.maximum(b + D_, 1)); L = np.maximum(np.hypot(nx, nd), 1e-6); return np.stack([self.cx + x + nx / L * off, d + nd / L * off, y + 0 * x], -1)

    def ang(self, x, d, y, T=None):
        w, f, b, d0, p, wf, d1 = self.shape(y, T); u = x - self.cx; fr = d >= np.minimum(d1, d0); k = p / 2
        X = np.where(fr, np.abs(u / np.maximum(wf, 1)) ** k, np.abs(u) / np.maximum(w, 1)); D = np.where(fr, (np.maximum(d - d1, 0) / np.maximum(f - d1, 1)) ** k, np.minimum(d - d0, 0) / np.maximum(b + d0, 1)); return np.degrees(np.arctan2(np.sign(u) * X, D))

    # ---------- 料子 ----------
    def mat(self, lip=None, gain=1.0):
        """正 / 侧 / 背三张图各管一段，交界的地方是干净的底色（图和图之间不硬接）"""
        hh, R, w = self.c.hh, self.R, self.win

        def layer(ctx, cur):
            x, d, y = R.art(ctx.pos); a = np.abs(self.ang(x, d, y)); up = np.abs(ctx.nrm[:, 2]); k_ = smoothstep(.88, .62, up); o = np.repeat(self.light[None], len(x), 0).astype(F32)
            for v, g, u in (('F', 1 - smoothstep(*w[0], a), x), ('S', smoothstep(*w[1], a) * (1 - smoothstep(*w[2], a)), self.cx + d), ('B', smoothstep(*w[3], a), 2 * self.cx - x)):
                g = g * k_; k = np.where(g > 1e-3)[0]
                if len(k): o[k] += (hh.at(v, u[k], y[k]) - self.light) * g[k][:, None]
            if lip is not None: q = smoothstep(lip, lip + .02, ctx.uv[:, 0])[:, None]; o = o * (1 - q) + self.dark * .86 * q
            return np.clip(o * gain, 0, 1)
        return Skin(self.light, layer, shade=.10)

    def satin(self, base, lo, hy=90.0, gloss=.15, front=82.0, ink=None, lines=(), low=True, grain=1.0, keep=False):
        """上面那一层自己画、不贴原画（原画上发绺之间的深线摊到鼓起来的面上是一块一块的脏印）：底色、顺着发绺走的细线、一圈断开的高光（高度 hy），
        lines [(粗, 浓淡, [(u, v)…])…]：照高清正面图描的发绺线；grain 细线多浓；keep = 只画前面，侧面、背面照旧贴原画。给 mass 的 skin= 用"""
        c, R, L = self.c, self.R, rgb(lo); C_ = self.crop['F']; xy = lambda P: [(C_[0] + u * C_[2] / 1000, C_[1] + v * C_[2] / 1000) for u, v in P]

        def skin(lip):
            pic = self.mat(lip).layers[0] if keep else None

            def tint(ctx, cur):
                u, v = ctx.uv.T; x, d, y = R.art(ctx.pos); t, a = 2 * np.pi * v, np.abs(self.ang(x, d, y)); fr = smoothstep(front, front - 20, a)
                n = np.sin(23 * t + 1.3) + .6 * np.sin(41 * t + .4) + .45 * np.sin(67 * t + 2); k = .34 * grain * smoothstep(-.95, -1.6, n) * smoothstep(.22, .55, u) * (.45 + .55 * fr)
                k += (.13 * smoothstep(.34, .05, u) if low else 0) + .17 * fr * smoothstep(.70, 1, u) + .05 * np.sin(11 * t + 2) * smoothstep(.2, .5, u)
                g = gloss * np.exp(-((y - hy - 4.5 * np.sin(19 * t) - 2.5 * np.sin(37 * t + 1)) / 6.5) ** 2) * (.25 + .75 * smoothstep(-.2, .8, np.sin(29 * t + .7)))
                o = np.clip(cur + (L - cur) * k[:, None] + g[:, None], 0, 1); q = (smoothstep(lip, lip + .02, u) * smoothstep(96, 70, a))[:, None]; o = o * (1 - q) + L * .9 * q
                if pic: b = smoothstep(front + 6, front - 16, a)[:, None]; o = o * b + pic(ctx, cur) * (1 - b)
                return o.astype(F32)
            return c.flat(base, tint, *[R.line('F', xy(P), ink or lo, w, taper=.75, alpha=al) for w, al, P in lines], shade=.10)
        return skin

    # ---------- 上面那一层 ----------
    def shadow(self, E, dx=3.6, dy=4.6, lim=72):
        """刘海落在额头上的影子：下沿的轮廓往右下挪一点（正面图的坐标，给 c.head(shadow=…)）"""
        P = []
        for e in E:
            a, y = self.pos(e[1], e[2], e[3])
            if abs(a) < lim: x, _ = self.xy(e[1], e[2], e[3]) if e[1] == 'F' else (self.ring(np.asarray([y], float), np.asarray([a], float))[0, 0] - self.cx, 0); P.append((self.cx + x + dx, y + dy))
        i = int(np.argmax([abs(P[k][0] - P[k - 1][0]) for k in range(1, len(P))])) + 1 if len(P) > 2 else 0; Q = P[i:] + P[:i]; x = [p[0] for p in Q]; top = min(self.c.eye - 75, min(p[1] for p in P) - 2)          # 封口要比最高的凹口还高，不然缝里填出一块红的
        return [Q + [(max(x) + 6, top), (min(x) - 6, top)]]

    def brow(self, crown):
        """额头往上再接一截。分缝开得比脸的上沿还高的人要接，不然缝里是一个黑洞。crown 头顶多高"""
        c = self.c; y0, w0, f0, b0, sq = c.head_rows()[-1]; rr = [ell(c.cx, c.hd, y0 + 3, w0 - 1, f0 - c.hd - 1, 0, sq, angs=np.linspace(-66, 66, 17))]
        for t in (0, .15, .3, .45, .6): k = math.sqrt(1 - t * t); rr.append(ell(c.cx, c.hd, y0 + (crown - y0) * t, w0 * k, (f0 - c.hd) * k, 0, sq, angs=np.linspace(-66, 66, 17)))
        c.add(self.R.loft('brow', rr, Skin(np.asarray(c.SK) * .55 + np.asarray(c.SKD) * .45, shade=.1), closed=False, out=(0, 1, 0), line=0), 'head')

    def mass(self, E, crown=(0, -6), rows=15, low=5, bulge=2.2, line=.5, t=4.0, dense=1.7, name='hair_top', skin=None, inner=.86, wall=None, drape=None, clear=None, lining=None):
        c = self.c; P = []
        for e in E:
            a, y = self.pos(e[1], e[2], e[3]); P.append([e[0], a, y, e[4] if len(e) > 4 else 2.0])
        for i in range(1, len(P)):                                                 # 角度连着走，不跳
            while P[i][1] < P[i - 1][1] - 180: P[i][1] += 360
        assert P[0][0] == 'v'; P.append([P[0][0], P[0][1] + 360, P[0][2], P[0][3]]); col = []
        for i in range(len(P) - 1):                                                # 一列 = (根角度, 根 y, 尖角度, 尖 y, 翘, 鼓, 是不是凹口)
            k, a, y, o = P[i]; k2, a2, y2, o2 = P[i + 1]
            if k == 'v':
                col.append((a, y - 3, a, y, 0, -.5, 1))
                if k2 == 'v': col.append(((a + a2) / 2, (y + y2) / 2 - 3, (a + a2) / 2, (y + y2) / 2 + .6, .3, .4, 0)); continue
            v0 = P[i] if k == 'v' else P[i - 1]; v1 = P[i + 1] if k2 == 'v' else P[i + 2] if i + 2 < len(P) else P[1]; T_ = P[i + 1] if k == 'v' else P[i]; ra, ry = (v0[1] + v1[1]) / 2, (v0[2] + v1[2]) / 2 - 3; V = P[i] if k == 'v' else P[i + 1]
            q = lambda s, g: (V[1] + (ra - V[1]) * s, V[2] + (ry - V[2]) * s - 3 * (1 - s), V[1] + (T_[1] - V[1]) * s, V[2] + (T_[2] - V[2]) * (s * .93 + .09 * math.sin(s * math.pi)), T_[3] * g, bulge * (.35 + .65 * g), 0)
            if k == 't': col.append((ra, ry, a, y, o, bulge, 0)); col += [q(.72, .62), q(.36, .25)]
            else: col += [q(.36, .25), q(.72, .62)]
        M = A0(col, float); yc = self.W[0][0]; n = len(M); rr = []; m = rows + low + 2
        for i in range(rows):
            s = (i + 1) / rows; y = yc + (M[:, 1] - yc) * s ** 1.75; g = smoothstep(.45, 1, A0([s]))[0] * .55; rr.append(self.ring(y, M[:, 0], off=M[:, 5] * g))
        for i in range(low):
            s = (i + 1) / low; a = M[:, 0] + (M[:, 2] - M[:, 0]) * s ** 1.25; y = M[:, 1] + (M[:, 3] - M[:, 1]) * s; rr.append(self.ring(y, a, off=M[:, 5] * (.55 + .45 * math.sin(s * math.pi / 2)) + M[:, 4] * s ** 1.6))
        h = M[:, 3] - M[:, 1]; rr.append(self.ring(M[:, 3] - np.minimum(h * .12, 2.5), M[:, 2], off=M[:, 4] * .9 - t * .8)); rr.append(self.ring(M[:, 1] - 4, M[:, 0], off=-t * 1.5)); lip = (rows + low - 1 + .25) / (m - 1)
        if clear:                                                                  # 前半圈至少比脸高出 clear[1]（clear = (脸那几块的名字, 高出多少)）：头发陷到额头里面，刘海、鬓角的边会被脸吃掉一截，变成锯齿
            from mathutils import Vector
            from mathutils.bvhtree import BVHTree
            V, F_, b = [], [], 0
            for q in c.P.parts:
                if q.name in clear[0]: V.append(np.asarray(q.v)); F_ += [[int(i) + b for i in t_] for t_ in q.f]; b += len(q.v)
            B = BVHTree.FromPolygons(np.concatenate(V).tolist(), F_); R = self.R
            for i, r in enumerate(rr[:-2]):
                x, d = r[:, 0] - self.cx, r[:, 1] + 6; L = np.maximum(np.hypot(x, d), 1e-6); e = np.stack([x / L, d / L], 1); up = np.zeros(n)
                for j in np.where(np.abs((M[:, 0] + 180) % 360 - 180) < 112)[0]:
                    h = B.ray_cast(Vector(R.P(A0([self.cx + e[j, 0] * 300, -6 + e[j, 1] * 300, r[j, 2]]))), Vector((-e[j, 0], e[j, 1], 0)))
                    if h[0] is not None: x_, d_, _ = (float(t_[0]) for t_ in R.art(np.asarray(h[0])[None])); up[j] = max((x_ - self.cx) * e[j, 0] + (d_ + 6) * e[j, 1] + clear[1] - L[j], 0)
                g = np.maximum(np.maximum(up, np.roll(up, 1) * .8), np.roll(up, -1) * .8); r[:, 0] += e[:, 0] * g; r[:, 1] += e[:, 1] * g
                if i == m - 3: rr[-2][:, 0] += e[:, 0] * g; rr[-2][:, 1] += e[:, 1] * g
        if drape:                                                                  # 垂到胸前的：落在衣服上面，不埋进去（drape = 衣服那几块的名字）
            from mathutils import Vector
            from mathutils.bvhtree import BVHTree
            V, F_, b = [], [], 0
            for q in c.P.parts:
                if q.name.startswith(drape): V.append(np.asarray(q.v)); F_ += [[int(i) + b for i in t_] for t_ in q.f]; b += len(q.v)
            B = BVHTree.FromPolygons(np.concatenate(V).tolist(), F_); fr = np.abs((M[:, 0] + 180) % 360 - 180) < 89; lift = np.zeros(n); R = self.R
            for i, r in enumerate(rr):
                for j in np.where(fr & (r[:, 2] > 196))[0]:
                    h = B.ray_cast(Vector(R.P(A0([r[j, 0], 200., r[j, 2]]))), Vector((0, 1, 0)))
                    if h[0] is not None: lift[j] = max(lift[j], float(R.art(np.asarray(h[0])[None])[1][0]) + 3.2 - r[j, 1])
                if i < m - 2: g = np.where(fr, lift, 0); g = np.maximum(np.maximum(g, np.roll(g, 1)), np.roll(g, -1)); g = sum(np.roll(g, k) * w_ for k, w_ in ((-2, .1), (-1, .22), (0, .36), (1, .22), (2, .1)))      # 旁边几列一起抬，不起尖角
                r[:, 1] += np.where(fr, g if i < m - 2 else np.maximum(g - 2, 0), 0) * smoothstep(196, 215, r[:, 2])
        p = self.R.loft(name, rr, skin(lip) if skin else self.mat(lip), line=line, cap0=(self.cx + crown[0], crown[1], yc - 1.2), dense=dense); k = n + 1; uv = np.asarray(p.uv).copy(); uv[:m * k, 0] = np.repeat(np.arange(m) / (m - 1), k); p.uv = uv; self.p = p
        if wall:                                                                   # 长头发从前面看得到里面那一面：补一张朝前的面（wall = (从哪个高度, 料子)）
            j = np.where((np.abs(M[:, 0]) > 104) | (np.abs(M[:, 0]) > 180))[0]; j = j[(M[j, 0] % 360 > 104) & (M[j, 0] % 360 < 256)]; j = j[np.argsort(M[j, 0] % 360)]; y0 = np.minimum(wall[0], M[j, 3] - 6)
            c.add(self.R.loft(name + '_in', [self.ring(y0 + (M[j, 3] - 2 - y0) * s, M[j, 0], off=-t * 1.2) for s in np.linspace(0, 1, 9)], wall[1], closed=False, out=(0, 1, 0), line=0, dense=.8), 'head')
        if lining:                                                                 # 刘海里面那一面：分缝那儿斜着看进去本来是描边壳的背面，一个黑洞（lining = (往上多深, 料子)）
            j = np.where(np.abs((M[:, 0] + 180) % 360 - 180) < 84)[0]; j = j[np.argsort((M[j, 0] + 180) % 360)]
            c.add(self.R.loft(name + '_lin', [self.ring(M[j, 1] - 3 - lining[0] * s, M[j, 0], off=-t * 1.3) for s in np.linspace(1, 0, 5)], lining[1], closed=False, out=(0, -1, 0), line=0, dense=.6), 'head')
        # 侧面、背面的尖底下还是头发：原画这里没有黑边，只是颜色变深 → 这几圈的描边用深头发的颜色（在轮廓上还是看得见一圈边）
        an = np.abs(np.tile(np.append(M[:, 2], M[0, 2]), m)); an = np.abs((an + 180) % 360 - 180); i_ = np.repeat(np.arange(m), k); v_ = len(p.v) - len(an); g = smoothstep(66, 82, an) * smoothstep(rows - 4, rows, i_); q = np.zeros(len(p.v)); q[:len(an)] = g; p.ink = (self.ink * (1 - q[:, None]) + self.dark * inner * q[:, None]).astype(F32); p.line = line * (1 - .35 * q)
        return c.add(p, 'head')

    # ---------- 下面那一层 ----------
    def under(self, T, E, top=100.0, n=34, line=.5, hug=('face',), dense=1.2, edge=0, name='hair_low', lines=None):
        """E [(view, u, v)…]：下沿，从鬓角前面绕到后脑勺正中（侧面图写一边，另一边翻过去）"""
        P = [self.pos(*e, T=T) for e in E] + [(180.0, E and self.pos(*E[-1], T=T)[1])]; a, y = A0([p[0] for p in P]), A0([p[1] for p in P]); a = np.concatenate([a, 360 - a[:-1][::-1]]); y = np.concatenate([y, y[:-1][::-1]]); i_ = np.linspace(0, len(a) - 1, 2 * len(a) - 1); a, y = np.interp(i_, np.arange(len(a)), a), np.interp(i_, np.arange(len(y)), y); rr = []; N = len(a); R = self.R
        rows = [0, .22, .44, .64, .82, 1.0]
        for s in rows: rr.append(self.ring(top + (y - top) * s, a, T))
        if hug:                                                                    # 鬓角贴着脸
            from mathutils import Vector
            from mathutils.bvhtree import BVHTree
            V, F_, b = [], [], 0
            for p in self.c.P.parts:
                if p.name in hug: V.append(np.asarray(p.v)); F_ += [[int(i) + b for i in q] for q in p.f]; b += len(p.v)
            B = BVHTree.FromPolygons(np.concatenate(V).tolist(), F_)
            for r in rr:
                for q in r:
                    v_ = A0([q[0] - self.cx, q[1] + 6]); r_ = np.hypot(*v_); e_ = v_ / max(r_, 1e-6); o = A0([self.cx + e_[0] * 300, -6 + e_[1] * 300, q[2]]); h = B.ray_cast(Vector(R.P(o)), Vector((-e_[0], e_[1], 0)))
                    if h[0] is not None: x_, d_, _ = (float(t[0]) for t in R.art(np.asarray(h[0])[None])); r2 = max(r_, (x_ - self.cx) * e_[0] + (d_ + 6) * e_[1] + 2.4); q[0], q[1] = self.cx + e_[0] * r2, -6 + e_[1] * r2
        e = rr[-1]; ax = A0([self.cx, -6, 0]); inn = e + (ax - e) * [.045, .045, 0] + [0, 0, -1.0]; rr.append(inn); dk, ink = self.dark, self.ink

        def layer(ctx, cur):
            x, d, y = R.art(ctx.pos); an = self.ang(x, d, y, T); o = np.repeat(dk[None], len(x), 0); s = np.zeros(len(x))
            for a0_, y0_, y1_, w_, ln in lines or (): t = np.clip((y - y0_) / (y1_ - y0_), 0, 1); s = np.maximum(s, smoothstep(w_, w_ * .35, np.abs(np.abs(an) - a0_ - ln * t)) * (y > y0_) * (y < y1_))
            return (o * (1 - s[:, None] * .45)).astype(F32)
        p = R.loft(name, rr, Skin(dk, layer, shade=.16), closed=False, out=(0, -1, 0), line=line, dense=dense); p.ink = self.ink; k = np.arange(len(p.v)) % N; p.line = line * smoothstep(edge - 1, edge + 2, np.minimum(k, N - 1 - k)) if edge else line; return self.c.add(p, 'head')

    def tuck(self, y0=204, y1=212, amt=8.0, d0=-21, d1=-29):
        """耳朵后面那截脸皮往里收，不从头发底下露出来"""
        c, R = self.c, self.R; self.jaw()
        for p in c.P.parts:
            if p.name == 'face': x, d, y = R.art(np.asarray(p.v)); k = smoothstep(d0, d1, d) * smoothstep(y1, y0, y) * amt; a = np.stack([self.cx - x, -6 - d, 0 * y], 1); a /= np.linalg.norm(a, axis=1, keepdims=True); p.v = R.P(np.stack([x, d, y], 1) + a * k[:, None])

    def jaw(self, b=26):
        """下巴底下到脖子后面封上（不然从后面看，脸皮是空的，露出里面的深色）"""
        from .figure import ell
        c = self.c; fh = c.fh; L = c.chin - c.eye; rr = [ell(c.cx, c.hd, c.eye + t * L, fh.half(t) * c._dx * k, 26 * k, 20, rdb=b * k) for t, k in ((.12, .88), (.34, .94), (.52, .94), (.66, .88), (.78, .68))]
        c.add(c.R.loft('jaw', rr, Skin(np.asarray(c.SK) * .75 + np.asarray(c.SKD) * .25, shade=.1), cap1=(c.cx, c.hd, c.eye + .83 * L), line=0, dense=.5), 'head')
        y0, w0, f0, b0 = min(c._rows, key=lambda r: r[0])[:4]; h = 34; rr = [ell(c.cx, c.hd, y0 + 1.5 - h * t, (w0 - 1) * math.sqrt(1 - t * t), (f0 - c.hd - 1) * math.sqrt(1 - t * t), 20, rdb=(c.hd - b0) * .8 * math.sqrt(1 - t * t)) for t in (0, .25, .5, .75, .93)]
        c.add(c.R.loft('brow', rr, Skin(c.SK, shade=.2), cap1=(c.cx, c.hd, y0 - h), line=0, dense=.5), 'head')            # 额头往上接一截，分头缝里看到的是皮肤

    def sideburn(self, P, col=None):
        """侧脸上鬓角底下那块画成头发色 [(u, v)…]（侧面图）"""
        return self.R.area('S', [(self.R.side + a, b) for a, b in (self.xy('S', *p) for p in P)], self.dark if col is None else col, soft=.35, nmin=-.9, smooth=False)

    # ---------- 翘出去的 ----------
    def flick(self, name, pts, w, th, nrm=(0, 1, 0), n=11, line=.5, root=.45, soft=False, dense=1.3, low=False, skin=None):
        """pts [(x - cx, d, y)…] 从根到尖；nrm = 从哪边看是宽的那一面；low = 长在下面那一层（深颜色，只有轮廓上看得见）"""
        C = arcpath(catmull(A0(pts, float) + [self.cx, 0, 0], 40), n); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); rr = []; N0 = A0(nrm, float); dk, lt, R = self.dark, self.light, self.R; lt = np.clip(dk * 1.06, 0, 1) if low else lt
        for i, (p, t) in enumerate(zip(C[:-1], T[:-1])):
            s = np.cross(N0, t); s /= np.linalg.norm(s); u = np.cross(t, s); k = (1 - (i / (n - 1)) ** 1.35) * (root + (1 - root) * smoothstep(0, .42, i / (n - 1))); h, z = w * .5 * k, th * .5 * k; rr.append(A0([p + s * h, p + s * h * .35 + u * z, p - s * h * .45 + u * z, p - s * h, p - s * h * .45 - u * z, p + s * h * .35 - u * z]))

        base = (lambda ctx, cur: np.repeat(dk[None], len(ctx.pos), 0)) if low else self.mat().layers[0]; K = R.P(C)

        def layer(ctx, cur):                                                       # 根上和底下那一层同一个颜色（同一张图），越往尖越是干净的底色
            t = np.concatenate([np.linalg.norm(q[:, None] - K[None], axis=-1).argmin(1) for q in np.array_split(ctx.pos, max(len(ctx.pos) // 20000, 1))]) / (n - 1); g = smoothstep(.30, .62, t)[:, None]; q = smoothstep(-.25, -.62, ctx.nrm[:, 2])[:, None] * (.25 if soft else .45) * g; return ((base(ctx, cur) * (1 - g) + lt * g) * (1 - q) + dk * q).astype(F32)
        p = R.loft(name, rr, skin or Skin(lt, layer, shade=.12), cap1=tuple(C[-1]), line=line, dense=dense); v = np.asarray(p.v); q = np.linalg.norm(v[:, None] - R.P(C)[None], axis=-1).argmin(1) / (n - 1); p.line = line * smoothstep(*((.50, .80) if soft else (.30, .58)), q); p.ink = self.ink; return self.c.add(p, 'head')
