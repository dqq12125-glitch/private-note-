# 回声岛 · 人物「最细」这一档（2026-12-20）：截面照原画量、贴图直接从高清重画的图上取、口袋扣带拉链都是真的零件
#
# 位置还是用原画像素 (x, d, y)：x 往画面右、d 往前、y 往下；只写画面右边那一半，另一半翻过去。
#   F = Fine(c)                              c = Cast；高清图在 art/people/face/<id>_{u,m,l}_{f,s,b}.png（上中下三段 × 正侧背）
#   F.pic(底色, …)                            一种料子：颜色从高清图上取（自动认出哪些像素是这个零件的，别的零件和外轮廓的黑线不要）
#   F.tube('sleeve', 站, mat, 'arm')          一节一节的管子：每一站 (外面那点 (x,y), 里面那点 (x,y), d 中心, d 半宽[, 前后高低差, 方圆])
#   F.patch('pocket', 多边形, 厚, 哪个零件, mat)  贴在别的零件上、凸起来一层的东西（口袋、盖子、补丁）
import json, math, os
import numpy as np
from .art import CUT, _load, bil, sst
from .art import gauss as _g0
from .base import F32, Part, Skin, catmull, mirror, rgb, smoothstep
from .facehd import DIR
from .figure import arcpath, ell, resample

A0 = np.array
K = 4                                                                             # 1 个原画像素 = 高清图上几个像素
X0, Y0, WW, HH = 312, 180, 400, 820                                               # 高清图盖住的范围（原图像素）；别人的写在 face/<id>.json（x、边长、三段从哪行开始），Fine() 里换上
SEG = {'u': 180, 'm': 420, 'l': 600}


def gauss(a, s):
    """高斯模糊；半径大的先缩小再算（快）"""
    if s < 5: return _g0(a, s)
    f = int(s / 2.2); H, W = a.shape[:2]; h, w = -(-H // f), -(-W // f); p = np.pad(a, [(0, h * f - H), (0, w * f - W)] + [(0, 0)] * (a.ndim - 2), mode='edge').reshape((h, f, w, f) + a.shape[2:]).mean((1, 3)); q = _g0(p.astype(F32), math.sqrt(max((s / f) ** 2 - .17, .2)))
    yy, xx = (np.arange(H) + .5) / f - .5, (np.arange(W) + .5) / f - .5; yy, xx = np.clip(yy, 0, h - 1.001) if h > 1 else yy * 0, np.clip(xx, 0, w - 1.001) if w > 1 else xx * 0; y, x = yy.astype(int), xx.astype(int); sh = (1,) * (a.ndim - 2); fy, fx = (yy - y).astype(F32).reshape((-1, 1) + sh), (xx - x).astype(F32).reshape((1, -1) + sh)
    y1, x1 = np.minimum(y + 1, h - 1), np.minimum(x + 1, w - 1); r0 = q[y] * (1 - fy) + q[y1] * fy; return (r0[:, x] * (1 - fx) + r0[:, x1] * fx).astype(F32)


def pch(T, x, k=None):
    """表格插值，圆滑、不冲过头（PCHIP）。T [(x, v…)…]"""
    T = np.asarray(T, float); X = T[:, 0]; Y = T[:, 1:] if k is None else T[:, k:k + 1]; h = np.diff(X)[:, None]; s = np.diff(Y, axis=0) / h; m = np.zeros_like(Y)
    m[0], m[-1] = s[0], s[-1]
    if len(X) > 2:
        w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]; a, b = s[:-1], s[1:]; ok = a * b > 0; q = np.zeros_like(a); d = w1 / np.where(ok, a, 1) + w2 / np.where(ok, b, 1); q[ok] = ((w1 + w2) / d)[ok]; m[1:-1] = q
    x = np.atleast_1d(np.asarray(x, float)); sh = x.shape; x = np.clip(x.ravel(), X[0], X[-1]); i = np.clip(np.searchsorted(X, x, 'right') - 1, 0, len(X) - 2); H = h[i]; t = ((x - X[i])[:, None]) / H
    r = (1 + 2 * t) * (1 - t) ** 2 * Y[i] + t * (1 - t) ** 2 * H * m[i] + t * t * (3 - 2 * t) * Y[i + 1] + t * t * (t - 1) * H * m[i + 1]
    return r.reshape(sh + (Y.shape[1],)) if k is None else r.reshape(sh)


def sup(a, q):
    """超椭圆：角度 → (cos, sin) 方向上的系数"""
    e = 2.0 / q; s, c = np.sin(a), np.cos(a); return np.sign(c) * np.abs(c) ** e, np.sign(s) * np.abs(s) ** e


def smin(a, r):
    """方块里最小的（快）"""
    n = int(r); o = a.copy()
    for ax in (0, 1):
        q = o.copy()
        for i in range(1, n + 1): q = np.minimum(q, np.minimum(np.roll(o, i, ax), np.roll(o, -i, ax)))
        o = q
    return o


class Fine:
    def __init__(self, c, grid=2):
        global X0, WW, SEG
        j = f'{DIR}/{c.art.id}.json'
        if os.path.exists(j): q = json.load(open(j)); X0, WW, SEG = q['x'], q['s'], q['seg']; self.xs = q['xs']
        self.c, self.R, self.cx = c, c.R, c.cx; self.im = {}; self.g = grid; self._id = None; self._bvh = {}; self._f = {}; self.bg = {}
        for v, s, o in (('F', 'f', ''), ('S', 's', '_s'), ('B', 'b', '_b')): self.im[v] = self._master(s, o)

    # ---------- 高清图 ----------
    def _master(self, s, o):
        """上中下三张拼成一张（K 倍），颜色对回原画（重画的图颜色会漂一点点）"""
        id_ = self.c.art.id; A = np.ones((HH * K, WW * K, 3), F32); W = np.zeros((HH * K, WW * K, 1), F32); A0_ = np.zeros_like(A); n = WW * K
        for p, y in SEG.items():
            f = f'{DIR}/{id_}_{p}_{s}.png'
            if not os.path.exists(f): continue
            im = _load(f)[..., :3]; st = im.shape[0] / n; yy, xx = np.mgrid[0:n, 0:n].astype(F32); dx = (X0 - getattr(self, 'xs', {}).get(s, X0)) * K; q = bil(gauss(im, .45) if st > 1.15 else im, ((xx + .5 + dx) * st - .5).ravel(), ((yy + .5) * st - .5).ravel()).reshape(n, n, 3); j = (y - Y0) * K; t = np.arange(n) / K
            w = np.minimum(np.clip(t / 16 if p != 'u' else 1, 0, 1), np.clip((WW - t) / 16 if p != 'l' else 1, 0, 1)) * (1.0 if p != 'm' else .6) + 1e-3; w = w[:, None, None].astype(F32); w = w ** 4; A0_[j:j + n] += q * w; W[j:j + n] += w
        L = _load(f'{CUT}/{id_}{o}.png'); al = L[..., 3:]; L = L[..., :3] * al + 1 - al; H, Wd = L.shape[:2]; P = np.ones((HH, WW, 3), F32); y1, x1 = min(Y0 + HH, H), min(X0 + WW, Wd); P[:y1 - Y0, :x1 - X0] = L[Y0:y1, X0:x1]
        yy, xx = np.mgrid[0:HH * K, 0:WW * K].astype(F32); low = bil(P, ((xx + .5) / K - .5).ravel(), ((yy + .5) / K - .5).ravel()).reshape(A.shape)     # 还没有高清图的那一段：先用原画放大的
        A = np.where(W > 0, A0_ / np.maximum(W, 1e-9), low)
        a = A.reshape(HH, K, WW, K, 3).mean((1, 3)); g = gauss(P, 7) / np.maximum(gauss(a, 7), .04); g = np.clip(g, .86, 1.16); yy, xx = np.mgrid[0:HH * K, 0:WW * K].astype(F32); G = bil(g, ((xx + .5) / K - .5).ravel(), ((yy + .5) / K - .5).ravel()).reshape(A.shape)
        A = np.clip(A * G, 0, 1).astype(F32); from .facehd import flood; w = A.reshape(HH, K, WW, K, 3).min((1, 3, 4)) > .93; b = flood(w, [(1, 1), (WW - 2, 1), (1, HH - 2), (WW - 2, HH - 2), (1, HH // 2), (WW - 2, HH // 2)]); b = b | (P.min(-1) > .995) & (al[Y0:y1, X0:x1, 0] < .05 if al.shape[0] >= Y0 + HH else False); self.bg[s] = gauss(b.astype(F32), 1.6) > .13; return A

    def raw(self, v, x, y):
        if v == 'F': return x, y
        sx, k, b0 = getattr(self.c.art, 'mid_' + v); return (x - self.cx) * k + sx, (y - self.c.art.top) * k + b0

    # ---------- 哪个像素是哪个零件 ----------
    def _ids(self):
        """把搭好的零件从正面 / 背面 / 外侧各看一遍（z 缓冲），记下每个格子最前面是哪个零件；外侧那张只看画面右边那半个人"""
        if self._id is not None: return self._id
        g = self.g; out = {}; P = [p for p in self.c.P.parts]; self._parts = P
        for v in 'FBS':
            Z = np.full((HH * g, WW * g), -1e9, F32); I = np.full((HH * g, WW * g), -1, np.int32)
            for n, p in enumerate(P):
                x, d, y = self.R.art(np.asarray(p.v, float)); f = np.asarray([t for q in p.f for t in ([q[0], q[1], q[2]],) + (([q[0], q[2], q[3]],) if len(q) == 4 else ())], int) if not (isinstance(p.f, np.ndarray) and p.f.ndim == 2 and p.f.shape[1] == 3) else p.f
                if v == 'F': u, z = x, d
                elif v == 'B': u, z = 2 * self.cx - x, -d
                else: u, z = self.cx + d, x
                u, w = self.raw(v, u, y); U, V = (u - X0) * g, (w - Y0) * g
                for a, b, e in f:
                    ax, ay, bx, by, ex, ey = U[a], V[a], U[b], V[b], U[e], V[e]; D = (bx - ax) * (ey - ay) - (ex - ax) * (by - ay)
                    if abs(D) < 1e-9: continue
                    i0, i1, j0, j1 = int(max(min(ax, bx, ex), 0)), int(min(max(ax, bx, ex) + 1, WW * g - 1)), int(max(min(ay, by, ey), 0)), int(min(max(ay, by, ey) + 1, HH * g - 1))
                    if i1 < i0 or j1 < j0: continue
                    X, Y = np.meshgrid(np.arange(i0, i1 + 1) + .5, np.arange(j0, j1 + 1) + .5); w1 = ((X - ax) * (ey - ay) - (ex - ax) * (Y - ay)) / D; w2 = ((bx - ax) * (Y - ay) - (X - ax) * (by - ay)) / D; m = (w1 >= -1e-6) & (w2 >= -1e-6) & (w1 + w2 <= 1 + 1e-6)
                    if not m.any(): continue
                    q = z[a] + (z[b] - z[a]) * w1 + (z[e] - z[a]) * w2; s = Z[j0:j1 + 1, i0:i1 + 1]; m &= q > s; s[m] = q[m]; I[j0:j1 + 1, i0:i1 + 1][m] = n
            out[v] = I
        self._id = out; return out

    def filled(self, v, key, bases, tol, edge, keep, no=(), mask=()):
        """(清楚的图, 糊的图)：这几个零件（名字）看得见的那一块，往外补颜色；贴着边的黑线不要"""
        kk = (v, key, edge, repr(no), repr(mask), keep)
        if kk in self._f: return self._f[kk]
        I = self._ids()[v]; nm = [i for i, p in enumerate(self._parts) if p.name in key or p.name.rsplit('_r', 1)[0] in key]; g = self.g; m = np.isin(I, nm); P_ = 30; ys, xs = np.where(m)
        if not len(ys): q = np.asarray(rgb(bases[0]) if bases is not None else [.5] * 3, F32); self._f[kk] = (np.ones((2, 2, 3), F32) * q, np.ones((2, 2, 3), F32) * q, q, 0, 0); return self._f[kk]
        j0, j1, i0, i1 = max(ys.min() // g - P_, 0), min(ys.max() // g + P_, HH), max(xs.min() // g - P_, 0), min(xs.max() // g + P_, WW); m = m[j0 * g:j1 * g, i0 * g:i1 * g]; A = self.im[v][j0 * K:j1 * K, i0 * K:i1 * K]; up = lambda a: np.repeat(np.repeat(a, K // g, 0), K // g, 1)
        up_ = lambda a: np.repeat(np.repeat(a, K, 0), K, 1); M = gauss(up(m).astype(F32), 1.0) > .5; lum = A.mean(-1)
        if bases is not None:                                                     # 颜色差得远的也不要（模型和图对不上的地方）
            B = np.stack([rgb(b) for b in bases]).astype(F32); k = np.maximum(A.max(-1, keepdims=True), .12); Bk = B / B.max(-1, keepdims=True); e = np.stack([np.linalg.norm(A / k - b, axis=-1) for b in Bk]).min(0); M &= (e < tol) | (lum < .30)
            if len(no): Bn = np.stack([rgb(b) for b in no]).astype(F32); Bn /= Bn.max(-1, keepdims=True); M &= (np.stack([np.linalg.norm(A / k - b, axis=-1) for b in Bn]).min(0) > e + np.where(lum < .30, -.10, 0))
        for mv, poly in mask:                                                     # 指定不要的地方（图上画着的、已经做成零件的东西）
            if mv != v: continue
            from .cast import inpts
            yy, xx = np.mgrid[0:M.shape[0], 0:M.shape[1]]; M[inpts(A0(poly, float), np.stack([(xx.ravel() + .5) / K + i0 + X0, (yy.ravel() + .5) / K + j0 + Y0], 1)).reshape(M.shape)] = False
        M &= ~((A.min(-1) > .985)); M &= ~up_(self.bg[v.lower()][j0:j1, i0:i1]); d = np.ones(M.shape, F32) * 99; q = M.astype(F32); r1, r2 = (float(keep) if keep else 1.0) * K, edge * K; near = gauss(q, r2 * .5) < .93; hard = gauss(q, r1 * .5) < .90; med = gauss(np.where(M & (lum > .24), lum, 0), 3 * K) / np.maximum(gauss((M & (lum > .24)).astype(F32), 3 * K), 1e-3); ink = gauss((lum < med * .66).astype(F32), .8) > .25
        ok = M & ~hard & ~(near & ink) if not keep else M & ~hard; src = ok & ~ink; lo = np.zeros_like(A); a = np.zeros(M.shape, F32)
        base = np.median(A[src], 0) if src.sum() > 50 else rgb(bases[0]) if bases is not None else np.array([.5, .5, .5]); F_ = np.ones_like(A) * base.astype(F32)
        for r in (34 * K, 12 * K, 4 * K, 1.5 * K):
            w = gauss(src.astype(F32), r); t = np.clip(w * 8 - .2, 0, 1)[..., None]; c_ = gauss(A * src[..., None], r) / np.maximum(w, 1e-4)[..., None]; F_ = F_ * (1 - t) + c_ * t
            if r == 12 * K: soft = F_.copy()
        w = np.clip(gauss(ok.astype(F32), .7) * 2 - 1, 0, 1)[..., None]; self._f[kk] = (F_ * (1 - w) + A * w, soft, base, i0, j0); return self._f[kk]

    def pic(self, *bases, parts=None, views='FB', tol=.30, edge=3.2, keep=False, side=None, sdir=None, hi=(.34, .56), sat=1.03, up=1.01, back=None, shade=.22, extra=(), post=None, no=(), mask=(), win=(), bmap=None):
        """从高清图取颜色的料子。bases 这块料子大概是什么颜色（认像素用，也是取不到时的底色）；side：侧面图怎么对（fn(x, d, y) → 侧面图的 d），写了就用侧面图；
        sdir：fn(nx, nd) → 往外侧的程度（靴子歪着，外侧不是正左右）；back='F' 背面没有就用正面的"""
        cx, R = self.cx, self.R; B = [rgb(b) for b in bases]; box = {}

        def layer(ctx, cur):
            x, d, y = R.art(ctx.pos); fl = False; n = ctx.nrm; nx, nd = n[:, 0] * np.where(x >= cx, 1, -1), -n[:, 1]; key = parts or sk.names; S = lambda im, o, u, w: bil(im, (u - X0 - o[0]) * K - .5, (w - Y0 - o[1]) * K - .5)
            o = np.abs(nx) if sdir is None else sdir(nx, nd, n[:, 0]); fb = np.abs(nd); out = np.repeat(np.asarray(B[0], F32)[None], len(x), 0)
            for v, sel, u in (('F', nd >= 0, x), ('B', nd < 0, 2 * cx - x)):
                k = np.where(sel)[0]
                if not len(k): continue
                fade = 1.0
                if v not in views:
                    if v == 'B': v, u = 'F', x
                    else: v, u = 'B', 2 * cx - x
                    fade = 0.0 if back is None else 1.0
                im, soft, base, *oo = self.filled(v, key, bases, tol, edge, keep, no, mask); a, w = self.raw(v, u[k], y[k] if bmap is None or v != 'B' else bmap(x[k], d[k], y[k])); q = (smoothstep(hi[0], hi[1], fb[k]) * fade)[:, None]; f0 = smoothstep(.02, .34, fb[k])[:, None] * .75 + .25
                out[k] = S(im, oo, a, w) * q + (S(soft, oo, a, w) * f0 + base * (1 - f0)) * (1 - q)
            if side is not None:
                q = smoothstep(.66, .80, o) if sdir is None else smoothstep(.60, .74, o); k = np.where((q > 0) & (nx > 0 if sdir is None else True))[0]
                if len(k):
                    im, soft, base, *oo = self.filled('S', key, bases, tol, edge, keep, no, mask); ax = cx + (x[k] - cx) * np.where(x[k] >= cx, 1, -1); sd = side(ax, d[k], y[k]); sd, sy = sd if isinstance(sd, tuple) else (sd, y[k]); a, w = self.raw('S', cx + sd, sy); out[k] = out[k] * (1 - q[k, None]) + S(im, oo, a, w) * q[k, None]
            for v, poly in win:                                                   # 这一块原样照图（翻出来的里子这种小地方）
                from .cast import inpts
                u = x if v == 'F' else 2 * cx - x; u = np.where(u >= cx, u, 2 * cx - u) if v == 'F' else u; k = np.where((nd > .12 if v == 'F' else nd < -.12) & inpts(A0(poly, float), np.stack([u, y], 1)))[0]
                if len(k): a, w = self.raw(v, x[k] if v == 'F' else u[k], y[k]); out[k] = bil(self.im[v], (a - X0) * K - .5, (w - Y0) * K - .5)
            lm = out.mean(-1, keepdims=True); out = np.clip(lm + (out - lm) * sat, 0, 1) * up
            if post is not None: out = post(x, d, y, n, out)
            return np.clip(out, 0, 1)
        sk = Skin(np.asarray(B[0], float), layer, *extra, shade=shade); sk.names = (); sk.pic = True; return sk

    def add(self, p, mode, both=False):
        sk = p.skin
        if getattr(sk, 'pic', False): sk.names = sk.names + (p.name,)
        return self.c.add(p, mode, both=both)

    # ---------- 形状 ----------
    def tube(self, name, ST, mat, mode, n=28, rows=None, both=True, line=.55, cap0=False, cap1=False, dense=1.0, fuzz=0.0, sm=True):
        """一节一节的管子；站 = (外 (x,y), 里 (x,y), d 中心, d 半宽[, 前面比后面高多少, 方圆 2..3])"""
        T = A0([[*s[0], *s[1], s[2], s[3], s[4] if len(s) > 4 else 0, s[5] if len(s) > 5 else 2.15] for s in ST], float)
        if sm and rows:
            L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(T[:, :6], axis=0), axis=1))]); T = pch(np.concatenate([L[:, None], T], 1), np.linspace(0, L[-1], rows))
        a = np.linspace(0, 2 * math.pi, n, endpoint=False); rr = []
        for q in T:
            o, i = q[:2], q[2:4]; m, h = (o + i) / 2, (o - i) / 2; cs, sn = sup(a, q[7]); rr.append(np.stack([m[0] + h[0] * sn, q[4] + q[5] * cs, m[1] + h[1] * sn - q[6] * cs], 1))
        p = self.R.loft(name, rr, mat, line=line, cap0=cap0, cap1=cap1, dense=dense)
        if fuzz: self.fuzz(p, fuzz)
        return self.add(p, mode, both=both)

    def fuzz(self, p, k, seed=1.0, w=None, f=1.0):
        """羊羔毛：一团一团的，边上看得出毛"""
        x, d, y = self.R.art(np.asarray(p.v)); n = np.asarray(p.n); x, d, y = x * f, d * f, y * f; s = np.sin(x * .42 + seed) * np.sin(d * .40 + 1.7 * seed) * np.cos(y * .38 + seed) * 1.2 + np.sin(y * .95 + x * .5 + 2 * seed) * np.sin(d * .9 + x * .3) * .75
        if w is not None: s = s * w(x / f, d / f, y / f)
        p.v = np.asarray(p.v) + n * (s * k / self.R.S)[:, None]; return p

    def bvh(self, names):
        from mathutils.bvhtree import BVHTree
        if names not in self._bvh:
            V, F, b = [], [], 0
            for p in self.c.P.parts:
                if p.name in names: V.append(np.asarray(p.v)); F += [[int(i) + b for i in q] for q in p.f]; b += len(p.v)
            self._bvh[names] = BVHTree.FromPolygons(np.concatenate(V).tolist(), F)
        return self._bvh[names]

    def drop(self, names, u, y, ang=0.0, far=400.0):
        """从 ang 方向（0 正前、90 外侧、180 背后）看过去的 (u, y)，落在这几个零件上的点和法线（原画坐标）；u：正前 = x，外侧 = d，背后 = x"""
        from mathutils import Vector
        T = self.bvh(names); a = math.radians(ang); e = A0([math.sin(a), math.cos(a)]); r = A0([math.cos(a), -math.sin(a)]); P, N = [], []
        for uu, yy in zip(np.ravel(u), np.ravel(y)):
            o = A0([self.cx, 0.0]) + r * (uu - self.cx) + e * far; h = T.ray_cast(Vector(self.R.P(A0([o[0], o[1], yy]))), Vector(A0([-e[0], e[1], 0])))
            if h[0] is None: P.append([np.nan] * 3); N.append([0, 0, 0]); continue
            x, d, y_ = self.R.art(np.asarray(h[0])[None]); n = np.asarray(h[1]); P.append([x[0], d[0], y_[0]]); N.append([n[0], -n[1], -n[2]])
        return A0(P), A0(N)

    def patch(self, name, poly, t, on, mat, mode, ang=0.0, both=True, rnd=1.6, bev=1.3, grid=6.0, line=.45, sink=1.2, smooth=3, dense=1.0, puff=0.0, flat_=0.0):
        """贴上去凸起来的一层。poly [(u, y)…]（ang 方向看过去），t 多厚，on 贴在哪几个零件上；rnd 角多圆；puff 中间鼓多少；flat_ 0..1 = 底下起伏时这一层多平"""
        from mathutils import Vector
        from mathutils.geometry import delaunay_2d_cdt
        P = A0(poly, float)
        if rnd:                                                                    # 角磨圆
            q = []
            for i in range(len(P)):
                a, b, c_ = P[i - 1], P[i], P[(i + 1) % len(P)]; l1, l2 = np.linalg.norm(a - b), np.linalg.norm(c_ - b); r = min(rnd, l1 * .45, l2 * .45); p0, p1 = b + (a - b) / l1 * r, b + (c_ - b) / l2 * r; q += [p0, (p0 + p1) / 4 + b / 2, p1]
            P = A0(q)
        D = []                                                                     # 边上加点
        for i in range(len(P)):
            a, b = P[i], P[(i + 1) % len(P)]; k = max(1, int(round(np.linalg.norm(b - a) / grid))); D += [a + (b - a) * j / k for j in range(k)]
        D = A0(D); n = len(D); T = np.roll(D, -1, 0) - np.roll(D, 1, 0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); ar = np.sum(D[:, 0] * np.roll(D[:, 1], -1) - np.roll(D[:, 0], -1) * D[:, 1]); N2 = np.stack([-T[:, 1], T[:, 0]], 1) * (1 if ar > 0 else -1)
        I = D + N2 * bev; x0, y0 = D.min(0); x1, y1 = D.max(0); gx, gy = np.meshgrid(np.arange(x0 + grid * .6, x1, grid), np.arange(y0 + grid * .6, y1, grid)); G = np.stack([gx.ravel(), gy.ravel()], 1)
        e0, e1 = D, np.roll(D, -1, 0); dist = lambda Q: np.sqrt((((Q[:, None] - e0[None]) - (e1 - e0)[None] * np.clip(((Q[:, None] - e0[None]) * (e1 - e0)[None]).sum(-1) / np.maximum(((e1 - e0) ** 2).sum(-1), 1e-9), 0, 1)[..., None]) ** 2).sum(-1)).min(1)
        from .cast import inpts
        if len(G): G = G[inpts(D, G)]
        if len(G): G = G[dist(G) > bev + grid * .55]
        for bv in (bev, bev * .6, bev * .3, .12):                                  # 角太尖的时候往里收少一点
            I = D + N2 * bv; Q = np.vstack([I, G]) if len(G) else I; r = delaunay_2d_cdt([Vector(p) for p in Q], [(i, (i + 1) % n) for i in range(n)], [list(range(n))], 1, 1e-6)
            if len(r[0]) == len(Q): break
        assert len(r[0]) == len(Q), name + '：贴片的三角化多出了点'
        top = [list(t_) for t_ in r[2]]; U = np.vstack([D, Q]); S, Nn = self.drop(tuple(on) if not isinstance(on, str) else (on,), U[:, 0], U[:, 1], ang); bad = np.isnan(S[:, 0])
        if bad.any():
            g = np.where(~bad)[0]
            for i in np.where(bad)[0]: j = g[np.linalg.norm(U[g] - U[i], axis=1).argmin()]; S[i], Nn[i] = S[j], Nn[j]
        w = np.exp(-((U[:, None] - U[None]) ** 2).sum(-1) / (2 * (grid * 1.6) ** 2)); Nn = w @ Nn; Nn /= np.linalg.norm(Nn, axis=1, keepdims=True); a = math.radians(ang); e = A0([math.sin(a), math.cos(a), 0]); dp = S @ e
        w2 = np.exp(-((U[:, None] - U[None]) ** 2).sum(-1) / (2 * (grid * smooth) ** 2)); ds = (w2 @ dp) / w2.sum(1); S = S + e * (np.maximum(ds - dp, -t * .3) * flat_)[:, None]
        hgt = np.concatenate([np.full(n, t * .55), np.full(n, t), t + puff * np.clip(dist(G) / 10, 0, 1)]) if len(G) else np.concatenate([np.full(n, t * .55), np.full(n, t)])
        V = np.vstack([S[:n] - Nn[:n] * sink, S + Nn * hgt[:, None]]); F_ = []
        for i in range(n):
            j = (i + 1) % n; F_ += [[i, j, n + j], [i, n + j, n + i], [n + i, n + j, 2 * n + j], [n + i, 2 * n + j, 2 * n + i]]
        F_ += [[2 * n + i for i in t_] for t_ in top]; V3 = self.R.P(V); F_ = np.asarray(F_, int); cr = np.cross(V3[F_[:, 1]] - V3[F_[:, 0]], V3[F_[:, 2]] - V3[F_[:, 0]]); out3 = A0([e[0], -e[1], 0])
        tp = F_[len(F_) - len(top):]; ct = np.cross(V3[tp[:, 1]] - V3[tp[:, 0]], V3[tp[:, 2]] - V3[tp[:, 0]]); tp = np.where((ct @ out3 < 0)[:, None], tp[:, ::-1], tp); sd = F_[:len(F_) - len(top)]; cs = np.cross(V3[sd[:, 1]] - V3[sd[:, 0]], V3[sd[:, 2]] - V3[sd[:, 0]]); mid = V3[2 * n:].mean(0); 
        if np.sum(cs * (V3[sd].mean(1) - mid)) < 0: sd = sd[:, ::-1]
        F_ = np.vstack([sd, tp]); n3 = np.zeros_like(V3); cr = np.cross(V3[F_[:, 1]] - V3[F_[:, 0]], V3[F_[:, 2]] - V3[F_[:, 0]])
        for k in range(3): np.add.at(n3, F_[:, k], cr)
        n3 /= np.maximum(np.linalg.norm(n3, axis=1, keepdims=True), 1e-12); p = Part(name, V3, F_, skin=mat, n=n3, uv=np.zeros((len(V3), 2)), line=line, dense=dense); fl = np.vstack([D - N2 * 1.5, U]); p._flat = fl / self.R.S
        return self.add(p, mode, both=both)

    def strip(self, name, pts, w, th, mat, mode, out=(0, 1, 0), n=24, both=True, line=.4, sec=6, dense=1.0):
        return self.add(self.R.ribbon(name, pts, w, th, mat, out=out, n=n, line=line, sec=sec, dense=dense), mode, both=both)

    # ---------- 上衣 ----------
    def coat(self, name, T, mat, y0, y1, rows=34, n=58, open=None, lining=None, off=0.0, mode='torso', lip=9.0, line=.55, under=True, tilt=None, back=None):
        """上衣的身子：T [(y, 半宽, 前, 后, 方圆)…]；open [(y, 半个开口)…]，边上往里折一道（lining = 里子颜色）"""
        c = self.cx; self.c.T = [tuple(r) for r in np.concatenate([np.linspace(T[0][0], T[-1][0], 90)[:, None], pch(T, np.linspace(T[0][0], T[-1][0], 90))], 1)]; self.c._fit = True; Yt = A0([t[0] for t in T], float); base = np.linspace(y0, y1, rows); rr = []
        for y in list(base) + ([y1 - 2] if under else []):
            w, f, b, q = pch(T, y)[0]; o = off - (5 if under and y == y1 - 2 and len(rr) == rows else 0); w, f, b = w + o, f + o, b + o; g = pch(open, y, 1)[0] if open else 0.0; a0 = math.asin(min((g / w) ** (q / 2), 1)) if g else 0.0
            a = np.linspace(a0, 2 * math.pi - a0, 721); cs, sn = sup(a, q); P = np.stack([c + w * sn, np.where(cs >= 0, f, b) * cs, np.full(len(a), y)], 1); P = resample(P, n + (0 if open else 1)); P = P if open else P[:-1]
            if open: e = lambda p, sg: [p + [sg * 3.0, -lip, 0], p + [0, -2.6, 0]]; P = np.vstack([e(P[0], 1), P, e(P[-1], -1)[::-1]])
            rr.append(P)
        if open and lining is not None:
            lc = rgb(lining); m_ = 1.5 / (n + 3); mat.layers.append(lambda ctx, cur: np.where(((ctx.uv[:, 1] < .02 + .96 * m_) | (ctx.uv[:, 1] > .98 - .96 * m_))[:, None], lc, cur))
        self.tilt = tilt or (lambda d, y: 0 * d)
        for r in rr: r[:, 2] += self.tilt(r[:, 1], r[:, 2])
        if back is not None:                                                       # 里面那一层（从领口看得见的里子），不描边
            bm, by1, bo = back; ya = [r for r in rr[:rows] if r[0, 2] < by1]; q = [np.stack([c + (r[2:-2:2, 0] - c) * (1 - bo / 95), r[2:-2:2, 1] * (1 - bo / 75), r[2:-2:2, 2]], 1) for r in ya]; p = self.R.loft(name + '_in', q, bm, closed=False, line=0, dense=.45); v = np.asarray(p.v); n_ = np.asarray(p.n)
            if np.sum((v - v.mean(0)) * [1, 1, 0] * n_) > 0: p.f = np.asarray(p.f)[:, ::-1]; p.n = -n_
            self.add(p, mode)
        return self.add(self.R.loft(name, rr, mat, closed=not open, line=line), mode)

    def front(self, name, mat, rows, arc=62, n=23, line=.5, mode='torso', follow=False):
        """敞开的外套里面那件，只有前面一片：rows [(y, 比外套的面往里多少, 领口弧度)…]（弧度 = 两边比中间高多少）；follow：翘上去的两边也照那个高度的外套面往里收，不会戳出来"""
        rr = []; a = np.radians(np.linspace(-arc, arc, n)); X = A0(self.c.T)
        for y, g, dip in rows:
            w, f, b, q = (float(np.interp(y, X[:, 0], X[:, k])) for k in (1, 2, 3, 4)); cs, sn = sup(a, q); u = (w - g) * sn; y_ = y - dip * np.clip(np.abs(u) / 31, 0, 1.12) ** 2.2
            if follow: w, f = np.interp(y_, X[:, 0], X[:, 1]), np.interp(y_, X[:, 0], X[:, 2]); u = (w - g) * sn
            rr.append(np.stack([self.cx + u, (f - g) * cs, y_], 1))
        return self.add(self.R.loft(name, rr, mat, closed=False, out=(0, 1, 0), line=line), mode)

    def hem(self, name, mat, rows, gap, n=62, mode='torso', fuzz=0.0, fw=None, line=.5):
        """下摆那一圈：rows [(y, 比上衣面高出多少)…]；gap 前面从中线往外多少开始"""
        T = self.c.T; X = A0(T); rr = []
        for y, o in rows:
            w, f, b, q = (float(np.interp(y, X[:, 0], X[:, k])) for k in (1, 2, 3, 4)); w, f, b = w + o, f + o, b + o; a0 = math.asin(min((gap / w) ** (q / 2), 1)); a = np.linspace(a0, 2 * math.pi - a0, 721); cs, sn = sup(a, q); rr.append(resample(np.stack([self.cx + w * sn, np.where(cs >= 0, f, b) * cs, np.full(len(a), y)], 1), n)); rr[-1][:, 2] += self.tilt(rr[-1][:, 1], rr[-1][:, 2])
        p = self.R.loft(name, rr, mat, closed=False, line=line)
        v = np.asarray(p.v); n_ = np.asarray(p.n); ctr = v.mean(0)
        if np.sum((v - ctr) * [1, 1, 0] * n_) < 0: p.f = np.asarray(p.f)[:, ::-1]; p.n = -n_
        if fuzz: self.fuzz(p, fuzz, w=fw)
        return self.add(p, mode)

    def roll(self, name, ST, mat, mode='chest', t=11.0, n=45, fuzz=1.0, line=.5, ff=1.0):
        """翻毛领：一条厚的带子绕着脖子。ST 从前面的领尖到后中线，每站 (翻折的那边 (x, d, y), 垂下来的那边 (x, d, y))"""
        a, b = A0([s[0] for s in ST], float), A0([s[1] for s in ST], float); mr = lambda P: np.vstack([P, (P[:-1][::-1] * [-1, 1, 1] + [2 * self.cx, 0, 0])]); A, B = arcpath(mr(a), n), arcpath(mr(b), n); M = (A + B) / 2; T = np.gradient(M, axis=0); w = B - A; L = np.linalg.norm(w, axis=1, keepdims=True); w = w / L; N = np.cross(T, w); N /= np.linalg.norm(N, axis=1, keepdims=True); o = M - A0([self.cx, -8, 260]); N *= np.where((N * (o * [1, 1, 0] + [0, 0, -20])).sum(1, keepdims=True) < 0, -1, 1)
        PR = [(-.04, -.10), (-.10, .28), (-.02, .74), (.16, 1.0), (.42, 1.08), (.68, 1.02), (.90, .78), (1.02, .38), (1.0, -.02), (.80, -.22), (.45, -.24), (.14, -.22)]; e = np.minimum(np.arange(n), np.arange(n)[::-1]); k = np.interp(e, [0, 1, 2.4], [.45, .86, 1.0])[:, None]; out = T / np.linalg.norm(T, axis=1, keepdims=True)
        sec = [A + w * L * (.5 + (u - .5) * (1 - (1 - k) * .10)) + N * (v * t * k) for u, v in PR]; rr = list(np.stack(sec, 1)); p = self.R.loft(name, rr, mat, line=line, cap0=True, cap1=True)
        if fuzz: self.fuzz(p, fuzz, f=ff)
        return self.add(p, mode)

    # ---------- 腿 ----------
    def pants(self, mat, PL, rows, crotch, n=27, line=.55, end=4.0, sag=None):
        """裤子：PL 胯 [(y, 半宽, 前, 后, 方圆)…]；rows 裤腿 [(y, 中心 x, 半宽, d 中心, 前, 后)…]"""
        c = self.cx; N = 2 * (n - 1); a = np.linspace(0, 2 * math.pi, N, endpoint=False); rr = []
        for y, w, f, b, q in PL: cs, sn = sup(a, q); rr.append(np.stack([c + w * sn, np.where(cs >= 0, f, b) * cs, np.full(N, float(y))], 1))
        self.add(self.R.loft('pelvis', rr, mat, line=line), 'pants'); half = rr[-1][:n]; dm = half[:, 1]; s = np.linspace(0, 1, 9)[1:-1]; inn = np.stack([np.full(7, c + .0), dm.min() + (dm.max() - dm.min()) * s, crotch + 4 * np.sin(s * math.pi)], 1); rg = [np.vstack([half, inn])]
        # 腿那一圈：前中 → 外 → 后 → 里
        an = np.radians(np.concatenate([np.linspace(-36, 216, n), np.linspace(216, 324, 9)[1:-1]]))
        dy = lambda y: 0.0 if sag is None else sag[1] * float(np.clip((y - sag[0]) / (rows[-1][0] - sag[0]), 0, 1)) ** 1.5 * (lambda t: t * t * (3 - 2 * t))(np.clip((np.abs((an + math.pi) % (2 * math.pi) - math.pi) - .25) / 1.5, 0, 1))      # sag (从哪个 y 起, 低多少)：裤脚前面搭在鞋面上、后面盖住鞋帮
        for y, cx, w, cd, f, b in rows: cs, sn = sup(an, 2.2); rg.append(np.stack([cx + w * sn, cd + np.where(cs >= 0, f, b) * cs, y + dy(y) * np.ones(len(an))], 1))
        y, cx, w, cd, f, b = rows[-1]; cs, sn = sup(an, 2.2); rg.append(np.stack([cx + (w - end) * sn, cd + np.where(cs >= 0, f - end, b - end) * cs, y - 1.0 + dy(y) * np.ones(len(an))], 1))
        return self.add(self.R.loft('leg', rg, mat, line=line), 'pants', both=True)

    # ---------- 靴子 ----------
    def boot(self, mat, sole, org, turn, back, top, plan, soles, shaft, rows, n=40, name='boot', line=.55, dip=0.0, rim=None):
        """org (x, d, u0)：鞋筒中心在哪、它在侧面图上是脚长方向的哪里；turn 脚尖朝外几度；back [(y, 后面 u)…] 鞋后跟的侧影；top [(u, y)…] 鞋面的侧影（从筒到脚尖）；
        plan [(u, 半宽, 往外偏)…] 鞋底的形状；soles [(u, 上沿 y, 下沿 y)…]；shaft (半宽, 方圆)；rows 一层层的 y（从下往上）"""
        ax = math.radians(turn); fv, lv = A0([math.sin(ax), math.cos(ax), 0]), A0([math.cos(ax), -math.sin(ax), 0]); O = A0([org[0], org[1], 0.0]); self.bt = (O, fv, lv, org[2]); pt = lambda u, v, y: O + np.outer(np.asarray(u, float) - org[2], fv) + np.outer(v, lv) + np.outer(y, [0, 0, 1.0])
        tp = A0(top, float); ty = np.minimum.accumulate(tp[::-1, 1])[::-1] if False else tp[:, 1]; uf = lambda y: float(np.interp(y, ty, tp[:, 0])); U1 = tp[-1, 0]; y1_ = float(min(rows)); ys = 967.0 if not soles else float(np.mean([s[1] for s in soles])); rr = []
        for y in rows:
            a, b = float(pch(back, y, 1)[0]), uf(y); u = a + (b - a) * (1 - np.cos(np.linspace(0, math.pi, 161))) / 2; W = pch(plan, u, 1) - 1.3; m = pch(plan, u, 2); H = np.where(u > tp[0, 0] + 1, ys - np.interp(u, tp[:, 0], ty), 1e3); dm = np.clip(1 - np.clip((ys - y) / np.maximum(H, 1e-3), 0, 1) ** 2.6, 0, 1) ** (1 / 2.6)
            e = np.clip((u - a) / 14, 0, 1); v1 = np.maximum(W, 0) * dm * np.sqrt(np.clip(1 - (1 - e) ** 2, 0, 1)) * (1 - .10 * float(smoothstep(965, 925, A0([y]))[0])); t = np.clip(np.abs(2 * (u - a) / (b - a) - 1), 0, 1); v2 = shaft[0] * (1 - t ** shaft[1]) ** (1 / shaft[1]); k = float(1 - smoothstep(898, 942, A0([y]))[0]); v = v1 * (1 - k) + v2 * k; m = m * (1 - k)
            R_ = np.stack([np.concatenate([u, u[-2:0:-1]]), np.concatenate([m + v, (m - v)[-2:0:-1]])], 1); q = resample(R_, n, closed=True); rr.append(pt(q[:, 0], q[:, 1], y + dip * smoothstep(y1_ + 26, y1_, float(y)) * np.clip(np.abs(q[:, 1]) / shaft[0], 0, 1) ** 2))
        self.add(self.R.loft(name, rr, mat, line=line), 'foot', both=True)
        if rim is not None:                                                        # 鞋口一圈软边，顺着鞋口的弧走
            e = rr[-1]; ce = e.mean(0); rn = (e - ce) * [1, 1, 0]; rn /= np.linalg.norm(rn, axis=1, keepdims=True); up = A0([0, 0, -1.0]); cs = [(-.6, -3.5), (.9, -1.8), (1.5, .4), (.9, 2.4), (-.9, 3.2), (-2.6, 2.0), (-3.2, -.6), (-3.2, -5)]; self.add(self.R.loft(name + '_rim', [e + rn * a_ + up * b_ for a_, b_ in cs], rim, line=.45), 'foot', both=True)
        u = np.linspace(plan[0][0], plan[-1][0], 400); W, m = np.maximum(pch(plan, u, 1), 0), pch(plan, u, 2); C = np.stack([np.concatenate([u, u[-2:0:-1]]), np.concatenate([m + W, (m - W)[-2:0:-1]])], 1); q = resample(C, 60, closed=True); X = A0(soles, float); y0, y1 = np.interp(q[:, 0], X[:, 0], X[:, 1]), np.interp(q[:, 0], X[:, 0], X[:, 2]); ce = A0([X[:, 0].mean(), 0]); s_ = lambda k, y: pt(ce[0] + (q[:, 0] - ce[0]) * k, q[:, 1] * k, y)
        self.add(self.R.loft(name + '_sole', [s_(.93, y0 - 1.5), s_(1.0, y0), s_(1.012, y0 + 2), s_(1.005, y1 - 2), s_(.975, y1)], sole, cap1=True, dense=.8, line=.5), 'foot', both=True); return pt

    def boot_side(self, dy=None):
        """靴子的侧面图怎么对：脚长方向；dy [(y, 侧面图上低多少)…]"""
        def f(x, d, y):
            O, fv, lv, u0 = self.bt; u = (x - O[0]) * fv[0] + (d - O[1]) * fv[1] + u0; return (u, y + np.interp(y, [q[0] for q in dy], [q[1] for q in dy]) if dy else y)
        return f

    def boot_dir(self, nx, nd, raw):
        O, fv, lv, u0 = self.bt; return np.abs(nx * lv[0] + nd * lv[1])

    # ---------- 手指 ----------
    def finger(self, name, pts, rr, mat, n=10, m=9, flat=.92, line=.35, out=(1, 0, 0)):
        C = arcpath(A0(pts, float), m); r = np.interp(np.linspace(0, 1, m), np.linspace(0, 1, len(rr)), rr); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); a = np.linspace(0, 2 * math.pi, n, endpoint=False); rg = []
        for c_, t, q in zip(C, T, r): s = np.cross(A0(out, float), t); s /= np.linalg.norm(s); o = np.cross(t, s); rg.append(c_ + np.outer(np.cos(a) * q, s) + np.outer(np.sin(a) * q * flat, o))
        e = C[-1] + T[-1] * r[-1] * .55; rg.append(C[-1] + T[-1] * r[-1] * .40 + (rg[-1] - C[-1]) * .72); return self.add(self.R.loft(name, rg, mat, cap1=C[-1] + T[-1] * r[-1] * .72, line=line), 'hand', both=True)

    def hoop(self, name, P, r, mat, mode, n=8, line=.35):
        """一圈闭合的细条（皮带扣）"""
        P = A0(P, float); T = np.roll(P, -1, 0) - np.roll(P, 1, 0); T /= np.linalg.norm(T, axis=1, keepdims=True); a = np.linspace(0, 2 * math.pi, n, endpoint=False); o = A0([0, 1.0, 0]); s = np.cross(T, o); s /= np.linalg.norm(s, axis=1, keepdims=True); rg = [p + np.outer(np.cos(a) * r, q) + np.outer(np.sin(a) * r, o) for p, q in zip(P, s)]
        return self.add(self.R.loft(name, rg + [rg[0]], mat, line=line), mode)
