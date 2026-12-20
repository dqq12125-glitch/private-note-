# 换装的衣服，「最细」那一档（和人物第三版一个做法：照三面高清图，一层一件地搭；数字是原画里的像素）。图怎么切好：tools/blender/PEOPLE.md 的「衣服」一节
# 一套一个文件：people/fit_farm.py …（def build()），有了就盖过 people/fits.py 里同名的那套老的。身子的骨头、脖子全部一样（游戏里八个头都能接上）
import os
import numpy as np
from .cast import *
from .fine import Fine, pch, sup
from .tailor import Tailor
from .base import F32, Skin, rgb, smoothstep

SK, SKD, SKIN = '#ffe1c8', '#e6ab90', '#ffd9bd'



def smooth3(P, k):
    """一串点磨顺（两头不动）"""
    for _ in range(k): P = np.vstack([P[:1], (P[:-2] + 2 * P[1:-1] + P[2:]) / 4, P[-1:]])
    return P


class Fit:
    """一套衣服要用的东西：c（身子）、F（高清料子、贴片）、T（皮带、扣子、手）"""
    def __init__(self, id_, side=514, **j):
        self.c = c = Cast('fit' + id_, tex=int(os.environ.get('ECHO_TEX', 2048)), keepTop=True, side=side); c.skin(SK, SKD)
        J = dict(chin=226, eye=158.5, hw=46, sh=(586, 288), el=(626, 404), wr=(656, 522), tip=(672, 600), hip=(553, 575), knee=(571, 745), ankle=(573, -14, 905), waist=440, crotch=578, nb=246, rarm=25, rleg=42, hd=2); J.update(j); c.body(**J)
        self.F, self.R, self.cx = Fine(c), c.R, c.cx; self.T = Tailor(self.F); print('CX', self.cx)

    def X(self, x): return self.cx + x - 511.5

    def q(self, P): return [(self.X(a), b) for a, b in P]

    def both(self, P, v='F'):
        """同一块，左右各一份（给 mask 用）"""
        return [(v, [(self.X(a), b) for a, b in P]), (v, [(self.X(1023 - a), b) for a, b in P])]

    def S(self, L): return [((self.X(a[0]), a[1]), (self.X(b[0]), b[1]), *r) for a, b, *r in L]

    def top(self, T): self.c.T = [tuple(r) for r in np.concatenate([np.linspace(T[0][0], T[-1][0], 90)[:, None], pch(T, np.linspace(T[0][0], T[-1][0], 90))], 1)]; self.c._fit = True

    def arm(self, ST, hand=None, side=None, **k):
        """露出来的小臂 + 手。小臂也从高清图取颜色"""
        F = self.F; F.tube('arm', self.S(ST), F.pic(SKIN, '#e9b292', side=side or (lambda x, d, y: d - np.interp(y, [440, 462, 500, 532], [-7, -5, 3, 11]) + np.interp(y, [440, 470, 500, 520, 540], [-42, -38, -28, -19.5, -12])), tol=.16, no=('#e9dccb', '#c08a4a', '#5f7f9f')), 'arm', n=26, rows=16)
        W, TP = hand or ((659, 12, 528), (674, 16, 606)); self.T.hand((self.X(W[0]), *W[1:]), (self.X(TP[0]), *TP[1:]), sk=SKIN, dark='#e0a184', **k)
        for p in self.c.P.parts:                                                   # 手腕接缝那儿两边都不描
            if p.name.split('_')[0] in ('arm', 'hand'): y = self.R.art(np.asarray(p.v))[2]; p.line = p.line * (smoothstep(W[2] - 4, W[2] - 14, y) if p.name.startswith('arm') else smoothstep(W[2] + 4, W[2] + 16, y))

    def seat(self, name, x, y, on, up, ang=0.0):
        """衣服面上 (x, y) 那一点往外 up：放扣子用"""
        P, N = self.F.drop(on if isinstance(on, tuple) else (on,), [x], [y], ang); return P[0] + N[0] * up, N[0]

    def above(self, names, x, d, up=0.0):
        """正上方往下落到衣服面上的点 + 往外 up（肩膀上的带子）"""
        from mathutils import Vector
        h = self.F.bvh(names).ray_cast(Vector(self.R.P(A0([x, d, 180.0]))), Vector((0, 0, -1))); p = self.R.art(np.asarray(h[0])[None]); n = np.asarray(h[1]); n = A0([n[0], -n[1], -n[2]]); return A0([p[0][0], p[1][0], p[2][0]]) + n * up, n

    def band(self, mat, y, tilt, rows, n=56, name='neckband', mode='torso'):
        """领口、下摆一圈边，跟着上衣的斜度走：rows [(往下多少, 往外多少)…]"""
        a = np.linspace(0, 2 * np.pi, n, endpoint=False); L = []
        for dy, o in rows: p = self.T.wrap(np.full(n, float(y + dy)), a, o); p[:, 2] = y + dy + tilt(p[:, 1], np.full(n, float(y + dy))); L.append(p)
        return self.F.add(self.R.loft(name, L, mat, line=.45), mode)

    def stripes(self, y0, step, w, col, axis='y', curve=None):
        """横条纹：axis 'y' 按高度（curve(x, d) 往下弯多少），'a' 沿着胳膊"""
        c, C = self.c, rgb(col); P0, E, W = (A0(c.J[k], float) for k in ('shoulder', 'elbow', 'wrist')); L1 = np.linalg.norm(E - P0); u1, u2 = (E - P0) / L1, (W - E) / np.linalg.norm(W - E)

        def layer(ctx, cur):
            x, d, y = self.R.art(ctx.pos); v = y
            if axis == 'a': P = np.stack([self.cx + np.abs(x - self.cx), d, y], 1); a = (P - P0) @ u1; v = np.where(a < L1, a, L1 + (P - E) @ u2)
            elif curve: v = y - curve(x, d)
            e = np.abs(((v - y0) / step + .5) % 1 - .5) * step; m = smoothstep(w / 2 + .6, w / 2 - .6, e)[:, None]; return cur * (1 - m) + C * m
        return layer

    def button(self, name, x, y, on, r=6.0, t=2.6, col='#c08a4a', dark='#7d5527', mode='torso', ang=0.0, both=False):
        """圆扣子：一圈边、中间凹一点"""
        o, n = self.seat(name, x, y, on, 0.0, ang); u = np.cross(n, [0, 0, 1.0]); u /= np.linalg.norm(u); v = np.cross(u, n); a = np.linspace(0, 2 * np.pi, 18, endpoint=False); ring = lambda k, h: o + n * h + np.outer(np.sin(a) * r * k, u) + np.outer(np.cos(a) * r * k, v); C, D = rgb(col), rgb(dark)
        sk = Skin(C, lambda ctx, cur: (lambda q: cur * (1 - q) + D * q)(smoothstep(.50, .60, (lambda e: e)(np.linalg.norm(np.stack(self.R.art(ctx.pos), 1) * [1, 1, 1] - o, axis=1) / r))[:, None] * smoothstep(.86, .74, np.linalg.norm(np.stack(self.R.art(ctx.pos), 1) - o, axis=1) / r)[:, None] * .55), shade=.15) if not both else Skin(C, shade=.25)
        self.F._bvh = {}; return self.F.add(self.R.loft(name, [ring(1.0, -1.5), ring(1.0, t * .7), ring(.88, t), ring(.60, t), ring(.50, t * .72)], sk, cap1=True, line=.45), mode, both=both)

    def done(self):
        if os.environ.get('ECHO_TRI'):
            n = {}
            for p in self.c.P.parts: n[p.name] = n.get(p.name, 0) + len(p.f)
            print('TRI', sorted(n.items(), key=lambda v: -v[1])[:30])
        return self.c.done()
