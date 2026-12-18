# 回声岛 · 剪影厚片：画一个平面剪影，鼓成圆边的厚片，还能弯、能兜、能在上面画线（叶子、鱼鳍、尾巴、耳朵、翅膀都用它）
#
# 用法：
#   lf = Puff([(0, 0, 1), (.08, .1), (.06, .25), (0, .36, 1)], sym=True,    # 剪影：x 横着、y 从根到尖；第三个数 1 = 尖角，不写 = 圆滑
#             at=(0, 0, 1), dir=(-.7, .2, .6), face=(0, -1, .4),            # 根放在哪、尖朝哪、正面朝哪
#             thick=.05, rim=.012, bend=60)                                 # 最厚多厚、边多圆、从根到尖一共弯多少度（正数 = 尖往正面弯）
#   skin = Skin('#6cb863', lf.side('#7cc86e', 0), lf.line('#3a1a12', [(0, .05), (.01, .3)], .006))
#   m.add(lf.part('leaf', skin, bone='ear.L', tris=360))
#   lf.at(x, y, z=0)   剪影上的一点在怪兽身上的位置（放骨头用）
import math
import numpy as np
from .base import F32, catmull, mix, rgb, smoothstep, unit
from .clay import Clay
from .paint import _sd_poly2d, aa_mask

__all__ = ['Puff', 'smooth_poly']


def smooth_poly(pts, sym=False, step=5):
    """把控制点连成一圈折线：(x, y) 圆滑地经过，(x, y, 1) 是尖角；sym=True 只写 +x 那一半（从 y 小的一头写到 y 大的一头），另一半自动翻"""
    P = [tuple(map(float, p)) + ((0.,) if len(p) == 2 else ()) for p in pts]
    if sym:
        P = P + [(-x, y, c) for x, y, c in reversed(P) if abs(x) > 1e-6]
    n = len(P)
    xy = np.array([p[:2] for p in P])
    sharp = [i for i in range(n) if P[i][2]]
    out = []
    if not sharp:
        Q = np.vstack([xy[-2:], xy, xy[:3]])
        C = catmull(Q, (len(Q) - 1) * step + 1)
        return C[2 * step:(2 + n) * step]
    for a, i in enumerate(sharp):
        j = sharp[(a + 1) % len(sharp)]
        k = (j - i) % n or n
        seg = xy[[(i + q) % n for q in range(k + 1)]]
        out.append(catmull(seg, k * step + 1)[:-1])
    return np.vstack(out)


def _polyline_d(x, y, C):
    """点到折线的距离，和走到折线的百分之几"""
    best = np.full(x.shape, 1e9, F32); u = np.zeros(x.shape, F32)
    m = len(C) - 1
    for i in range(m):
        ax, ay = C[i]; ex, ey = C[i + 1] - C[i]
        t = np.clip(((x - ax) * ex + (y - ay) * ey) / max(ex * ex + ey * ey, 1e-12), 0, 1)
        d = np.hypot(x - ax - ex * t, y - ay - ey * t)
        c = d < best
        best = np.where(c, d, best); u = np.where(c, (i + t) / m, u)
    return best, u


class Puff:
    def __init__(self, outline, sym=False, at=(0, 0, 0), dir=(0, 0, 1), face=(0, -1, 0),
                 thick=.05, rim=.012, puff_w=None, bend=0., cup=0., size=1.):
        self.poly = smooth_poly(outline, sym) * size
        self.rim = float(rim)
        self.half = max(float(thick) / 2, self.rim)
        lo, hi = self.poly.min(0), self.poly.max(0)
        self.len = float(hi[1])
        self.lo, self.hi = lo, hi
        self.puff_w = puff_w or .42 * float(min(hi - lo))     # 从边往里走多远鼓到最厚
        self.k = math.radians(bend) / max(self.len, 1e-6)     # 弯曲：每单位长度转多少
        self.cup = float(cup) / max(abs(lo[0]), abs(hi[0]))   # 横着兜起来：两边往正面翘（负数往背面）
        self.o = np.asarray(at, float)
        Y = unit(dir); Z = np.asarray(face, float); Z = unit(Z - Y * (Z @ Y)); X = np.cross(Y, Z)
        self.M = np.stack([X, Y, Z], 1)                       # 列：横、根到尖、正面

    # ---- 坐标换来换去 ----
    def local(self, P):
        """身上的位置 → 剪影里的 (x, y, 厚度方向)"""
        q = (np.asarray(P, float) - self.o) @ self.M
        x, y, z = q[..., 0], q[..., 1], q[..., 2]
        if abs(self.k) > 1e-6:
            r = 1 / self.k                                    # 圆心在 (y=0, z=r)
            y, z = np.arctan2(y * np.sign(r), (r - z) * np.sign(r)) * r, r - np.sign(r) * np.hypot(y, r - z)
        return x, y, z - self.cup * x * x

    def at(self, x, y, z=0.):
        z = z + self.cup * x * x
        if abs(self.k) > 1e-6:
            r = 1 / self.k
            y, z = (r - z) * math.sin(y * self.k), r - (r - z) * math.cos(y * self.k)
        return tuple(self.o + self.M @ np.array([x, y, z]))

    # ---- 形状 ----
    def sdf(self, P):
        x, y, z = self.local(P)
        s = _sd_poly2d(x.astype(F32), y.astype(F32), self.poly)
        t = np.clip(-s / self.puff_w, 0, 1)
        h = self.rim + (self.half - self.rim) * np.sqrt(1 - (1 - t) ** 2)     # 圆圆地鼓起来
        a = s + self.rim; b = np.abs(z) - h + self.rim
        d = np.minimum(np.maximum(a, b), 0) + np.hypot(np.maximum(a, 0), np.maximum(b, 0)) - self.rim
        return (d * .85).astype(F32)

    def bbox(self):
        g = [self.at(x, y, z) for x in np.linspace(self.lo[0], self.hi[0], 5)
             for y in np.linspace(self.lo[1], self.hi[1], 9) for z in (-self.half, self.half)]
        g = np.array(g); pad = .03
        return g.min(0) - pad, g.max(0) + pad

    def part(self, name, skin, bone=None, bones=None, tris=360, voxel=None, **kw):
        """做成零件。bones 给一串骨头就沿长度分（柔软地甩）"""
        c = Clay(k=0)
        c.sdf(self.sdf, self.bbox(), bone=bone or (bones or ['body'])[0], k=0, name=name)
        p = c.build(name, skin=skin, tris=tris, voxel=voxel or max(.0055, min(.011, self.rim * .75)), face=False, sym=False,
                    curv_w=.9, **kw)
        p.bone = bone or (bones or ['body'])[0]; p.w = None
        x, y, _ = self.local(p.v)
        u = np.clip(y / max(self.len, 1e-6), 0, 1)
        p.uv = np.stack([u, .25 + .5 * (x - self.lo[0]) / max(self.hi[0] - self.lo[0], 1e-6)], 1)
        if bones and len(bones) > 1:
            n = len(bones); s = u * n - .5; i = np.clip(np.floor(s), 0, n - 1); w = {}
            f = smoothstep(0, 1, np.clip(s - i, 0, 1))
            for j, b in enumerate(bones):
                w[b] = np.where(i == j, 1 - f if j < n - 1 else 1., 0) + np.where(i == j - 1, f, 0)
            p.w = w
        return p

    # ---- 在上面画（都是 Skin 的层） ----
    def line(self, col, pts, w, taper=True, sides='both', alpha=1.):
        """画一条线：pts 是剪影里的点，w 是最粗处的一半，两头收尖；sides = both / front / back"""
        C = catmull(np.asarray(pts, float), max(len(pts) * 6, 12))

        def f(ctx, col0):
            x, y, z = self.local(ctx.pos)
            d, u = _polyline_d(x, y, C)
            ww = w * (np.sin(np.pi * np.clip(u * .86 + .1, 0, 1)) ** .6 if taper else 1.)
            m = aa_mask((d - ww).astype(F32), .002)
            if sides != 'both': m = m * ((z > 0) if sides == 'front' else (z < 0))
            return mix(col0, col, (m * alpha)[:, None])
        return f

    def fill(self, col, pts, sym=False, soft=.002, alpha=1., sides='both'):
        """填一块：pts 和剪影一样写"""
        Q = smooth_poly(pts, sym)

        def f(ctx, col0):
            x, y, z = self.local(ctx.pos)
            m = aa_mask(_sd_poly2d(x.astype(F32), y.astype(F32), Q), soft)
            if sides != 'both': m = m * ((z > 0) if sides == 'front' else (z < 0))
            return mix(col0, col, (m * alpha)[:, None])
        return f

    def edge(self, col, w=.02, soft=.004, alpha=1.):
        """沿着边一圈换个颜色"""
        def f(ctx, col0):
            x, y, _ = self.local(ctx.pos)
            s = _sd_poly2d(x.astype(F32), y.astype(F32), self.poly)
            return mix(col0, col, (smoothstep(-w - soft, -w + soft, s) * alpha)[:, None])
        return f

    def along(self, col, a, b, alpha=1.):
        """从根到尖渐渐换颜色（a、b 是 0..1 的位置）"""
        def f(ctx, col0):
            y = self.local(ctx.pos)[1] / max(self.len, 1e-6)
            return mix(col0, col, (smoothstep(a, b, y) * alpha)[:, None])
        return f

    def half_tint(self, col, curve, sign=1, soft=.003, alpha=1.):
        """中线一边的颜色深一点（原画里叶子常这样）：curve 是中线，sign 选哪一边"""
        C = np.asarray(catmull(np.asarray(curve, float), 24))

        def f(ctx, col0):
            x, y, _ = self.local(ctx.pos)
            cx = np.interp(y, C[:, 1], C[:, 0])
            return mix(col0, col, (smoothstep(-soft, soft, (x - cx) * sign) * alpha)[:, None])
        return f
