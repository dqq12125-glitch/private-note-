# 第 54 批自用（下划线开头，all.js 不会把它当怪兽）：一圈一圈放样出来的立体火苗、蓬尾巴、圆管边。
# 1. rings_part：给一串圈（每圈点数一样）加两头的尖，缝成一块封闭的零件，朝向自动摆对；
# 2. Fire：有体积的火苗。主火舌弯成 S，旁边带小火舌，从正面、侧面、背面看都是尖的；
# 3. Plume：沿中线放样的蓬尾巴，外沿有几撮尖毛，花纹按「走了多远、朝哪边」画，绕一圈都有。
import numpy as np
from kit import *

__all__ = ['rings_part', 'Fire', 'Plume', 'tri_wave', 'tube_ring', 'taper', 'unroll']


def tri_wave(x):
    """0..1..0 的三角波，周期 1"""
    x = np.asarray(x, float) % 1.
    return 1 - abs(2 * x - 1)


def rings_part(name, rows, skin, lo=None, hi=None, bone='body', uv=None, closed=False, ends='lh', **kw):
    """rows = [(n,3), …]；lo / hi 是两头收口的点；closed = 首尾两圈相接（环）；ends 里少写哪头，哪头就敞着"""
    rows = [np.asarray(r, float) for r in rows]
    n = len(rows[0])
    V, F = [p for r in rows for p in r], []
    m = len(rows)
    for j in range(m if closed else m - 1):
        a, b = j * n, (j + 1) % m * n
        for i in range(n):
            k = (i + 1) % n
            F.append([a + i, a + k, b + k, b + i])
    if not closed:
        lo = rows[0].mean(0) if lo is None else lo
        hi = rows[-1].mean(0) if hi is None else hi
        V += [np.asarray(lo, float), np.asarray(hi, float)]
        b = (m - 1) * n
        for i in range(n):
            k = (i + 1) % n
            F += [[n * m, k, i]] * ('l' in ends) + [[n * m + 1, b + i, b + k]] * ('h' in ends)
        if 'h' not in ends:
            V = V[:-1]
    V = np.array(V)
    mid = V.mean(0)
    # 体积是负的就整块翻面
    vol = 0.
    for f in F:
        for k in range(1, len(f) - 1):
            vol += (V[f[0]] - mid) @ np.cross(V[f[k]] - mid, V[f[k + 1]] - mid)
    if vol < 0:
        F = [f[::-1] for f in F]
    p = Part(name, V, F, skin=skin, bone=bone, uv=uv, **kw)
    p._grid = [(0, m, n, closed)]
    return p


def join(name, parts, skin, bone):
    V, F, k = [], [], 0
    for p in parts:
        V.append(p.v)
        F += [[int(i) + k for i in f] for f in p.f]
        k += len(p.v)
    q = Part(name, np.vstack(V), F, skin=skin, bone=bone)
    q._grid, k = [], 0
    for p in parts:
        q._grid += [(k + a, *b) for a, *b in p._grid]
        k += len(p.v)
    return q


def unroll(m, cuts=4):
    """一圈圈放样的零件自己摊平成整条（写进 _flat）。自动展开会切成很多弯弯的小块，边上全是别的颜色，贴图又花又大"""
    from kit.export import _corner_normals
    grid = {p.name: p._grid for p in m.parts if hasattr(p, '_grid')}
    for at, p in enumerate(m.parts):
        g = grid.get(p.name) or grid.get(swap(p.name))
        if not g or p.img is not None:
            continue
        T = np.array([(f[0], f[k], f[k + 1]) for f in p.f for k in range(1, len(f) - 1)])
        cn = _corner_normals(p.v, T, p.n, p.sharp)
        fl, side = np.zeros((len(T), 3, 2)), 0.
        for a, r, n, closed in g:
            own = np.nonzero((T >= a).all(1) & (T < a + r * n + 2).all(1))[0]
            G = p.v[a:a + r * n].reshape(r, n, 3)
            if closed:
                G = np.concatenate([G, G[:1]])
            W = np.linalg.norm(np.roll(G, -1, 1) - G, axis=2).sum(1)
            Y = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2).mean(1))]
            for t in own:
                q = T[t] - a
                ring = q < r * n
                j, i = q // n, (q % n).astype(float)
                if (i[ring] == 0).any() and (i[ring] == n - 1).any():
                    i[ring & (i == 0)] = n
                shift = 0.
                if closed:
                    if (j == 0).any() and (j == r - 1).any():
                        j = np.where(j == 0, r, j)
                    shift = int(j.min() * cuts / r) * W.max() * 1.3
                for c in range(3):
                    if ring[c]:
                        fl[t, c] = (i[c] / n - .5) * W[j[c]] + shift, Y[j[c]]
                    else:                       # 两头的尖：每一瓣各用一个尖
                        e = 0 if q[c] == r * n else -1
                        d = np.linalg.norm(G[e] - p.v[T[t, c]], axis=1).mean()
                        fl[t, c] = (i[ring].mean() / n - .5) * W[e], Y[e] + (d if e else -d)
            lo, hi = fl[own].reshape(-1, 2).min(0), fl[own].reshape(-1, 2).max(0)
            fl[own] += (side - lo[0], -lo[1])
            side += (hi - lo)[0] + .05
        key = np.concatenate([T.reshape(-1, 1), np.round(fl.reshape(-1, 2) * 1e5), np.round(cn.reshape(-1, 3) * 1e3)], 1)
        _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        o = T.reshape(-1)[first]
        pick = lambda x: x if x is None or np.ndim(x) == 0 else np.asarray(x)[o]
        q = Part(p.name, p.v[o], inv.reshape(-1, 3), p.skin, p.bone, {b: x[o] for b, x in p.w.items()} if p.w else None,
                 cn.reshape(-1, 3)[first].astype(float), pick(p.uv), pick(p.prim), None, None, pick(p.glow), pick(p.line), p.dense, None, p.loose, p.keep)
        q._flat = fl.reshape(-1, 2)[first]
        if getattr(p, '_ao', None) is not None:
            q._ao = p._ao[o]
        m.parts[at] = q
    return m


class Fire:
    """at 根，up 往哪边烧，face 正面朝哪。tongue = [(x, y, 半宽, 半厚), …]：正面看的 S 形中线（y 从 0 到尖）；
    licks = [([(x, y, z), …], 粗), …]：小火舌的中线，z 是往正面那一边。所有数乘 size"""

    def __init__(self, at, tongue, licks=(), up=(0, 0, 1), face=(0, -1, 0), size=1., flip=False):
        self.o = np.asarray(at, float)
        U = unit(up)
        D = np.asarray(face, float)
        D = unit(D - U * (D @ U))
        S = np.cross(U, D) * (-1 if flip else 1)
        self.M = np.stack([S, U, D], 1)
        self.t = np.array(tongue, float) * size
        self.h = self.t[-1, 1]
        self.licks = [(np.array(p, float) * size, r * size) for p, r in licks]

    def world(self, q):
        return self.o + np.asarray(q, float) @ self.M.T

    def local(self, P):
        return (np.asarray(P, float) - self.o) @ self.M

    def part(self, name, bone='body', segs=8, rows=7, lsegs=5, lrows=3, outer='#f4692f', mid=None, core='#ffdc5d',
             glow=.85, top=.62, wide=.7, line=.5):
        C = catmull(self.t, rows * 6 + 1)[::6]
        a = 2 * np.pi * (np.arange(segs) + .5) / segs
        R = [np.stack([c[0] + c[2] * np.cos(a), np.full(segs, c[1]), c[3] * np.sin(a)], 1) for c in C[:-1]]
        # 圈顺着火舌的走向歪一点，尖才不会像切出来的
        parts = [rings_part(name, [self.world(r) for r in R], None, lo=self.world((C[0, 0], C[0, 1] - .1 * self.h, 0)),
                            hi=self.world((C[-1, 0], C[-1, 1], 0)))]
        for pts, r in self.licks:
            Q = catmull(pts, lrows * 5 + 1)[::5]
            b = 2 * np.pi * np.arange(lsegs) / lsegs
            T = np.gradient(Q, axis=0)
            rr = r * np.array([1., .92, .55, .3, .2])[:lrows]
            row = []
            for q, t, w in zip(Q[:-1], T[:-1], rr):
                t = unit(t)
                s = unit(np.cross(t, (0, .2, 1.)))
                d = np.cross(s, t)
                row.append(self.world(q + w * (np.cos(b)[:, None] * s + np.sin(b)[:, None] * d)))
            parts.append(rings_part(name, row, None, hi=self.world(Q[-1])))
        zs, cx, w, d = C[:, 1], C[:, 0], np.maximum(C[:, 2], 1e-3), np.maximum(C[:, 3], 1e-3)

        def paint(ctx, col):
            x, y, z = self.local(ctx.pos).T
            u = abs(x - np.interp(y, zs, cx)) / np.interp(y, zs, w)      # 正面看离中线几成
            v = abs(z) / np.interp(y, zs, d)                             # 侧面看离中线几成
            t = y / self.h
            inside = np.hypot(u, v) < 1.25                               # 小火舌不画芯
            def drop(q, hh, ww):
                k = np.clip(t / hh, 0, 1)
                lim = ww * np.where(k < .3, .86 + .14 * k / .3, np.clip(1 - ((k - .3) / .7) ** 1.35, 0, 1))
                return q - lim
            for c, a_, b_ in ([(mid, 1.24, 1.22)] if mid else []) + [(core, 1., 1.)]:
                f = drop(u, top * a_, wide * b_)
                g = drop(v, top * .8 * a_, wide * .62 * b_)
                m = np.maximum(aa_mask(f, .06) * (v > .38), aa_mask(g, .08) * (u > .55)) * inside
                col = mix(col, c, m[:, None])
            return col
        p = join(name, parts, Skin(outer, paint, shade=0), bone)
        p.glow = glow
        # 描边细一点；小火舌的根埋在主火舌里，那里不描，不然缝里会冒黑线
        p.line = np.full(len(p.v), float(line))
        for a, r, n, _ in p._grid[1:]:
            p.line[a:a + n] = 0
            p.line[a + n:a + r * n] *= .6
        return p


class Plume:
    """中线 pts = [(x, y, z, 半径), …]；外沿 = 切向 × 水平侧向。
    locks = [(在哪 0..1, 角度, 半宽角, 长, 从多远开始翘), …]：顺着毛流翘出去的尖毛，到两边就没有了；
    bumps = [(在哪, 角度, 半宽角, 高), …]：只在轮廓上看得出的小台阶，背面不留黑缝"""

    def __init__(self, pts, oval=.92, segs=14, ts=None, locks=(), bumps=()):
        self.P = np.array(pts, float)
        D = catmull(self.P, 401)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(D[:, :3], axis=0), axis=1))]
        self.s, self.D = s / s[-1], D
        self.oval, self.segs, self.locks, self.bumps = oval, segs, locks, bumps
        T = np.gradient(D[:, :3], axis=0)
        self.T = T / np.linalg.norm(T, axis=1)[:, None]
        # 走到竖直的地方水平方向不稳，侧向取整条尾巴的平均再顺着慢慢变
        az = np.arctan2(D[:, 0] - D[0, 0], D[:, 1] - D[0, 1])
        az[:40] = az[40]
        S = np.stack([np.cos(az), -np.sin(az), 0 * az], 1)
        S -= self.T * (S * self.T).sum(1)[:, None]
        self.S = S / np.linalg.norm(S, axis=1)[:, None]
        self.N = np.cross(self.T, self.S)
        base = np.asarray(ts if ts is not None else np.linspace(0, .97, 15), float)
        extra = [q for l in locks for q in (l[0], l[0] + .028)] + [q for b in bumps for q in (b[0], b[0] + .045)]
        keep = [b for b in base if all(abs(b - e) > .017 for e in extra)]
        self.ts = np.array(sorted(set(keep) | set(extra)))

    def at(self, t):
        g = lambda A: np.stack([np.interp(t, self.s, A[:, i]) for i in range(A.shape[1])], -1)
        return g(self.D), g(self.T), g(self.S), g(self.N)

    def part(self, name, skin, bone):
        a = 2 * np.pi * np.arange(self.segs) / self.segs
        a = (a + np.pi) % (2 * np.pi) - np.pi
        rows = []
        for t in self.ts:
            c, T, S, N = self.at(t)
            r = np.full(self.segs, c[3])
            out, push = np.zeros(self.segs), np.zeros(self.segs)
            for t0, a0, wid, ln, rise in self.locks:
                k = (t - t0 + rise) / rise
                if 0 < k <= 1.0001:
                    f = np.clip(1 - abs(a - a0) / (wid * (1.05 - .45 * k)), 0, 1)
                    out += ln * .55 * k ** 1.4 * f
                    push += ln * .42 * k ** 2 * f
            for t0, a0, wid, ln in self.bumps:
                k = np.interp(t, [t0 - .1, t0, t0 + .045], [0, 1, 0])
                out += ln * k * np.clip(1 - abs(a - a0) / wid, 0, 1)
            rows.append(c[:3] + (np.cos(a) * (r + out))[:, None] * N + (np.sin(a) * (r * self.oval + out))[:, None] * S
                        + push[:, None] * T)
        c, T, _, _ = self.at(0.)
        return rings_part(name, rows, skin, lo=c[:3] - T * .02, hi=self.at(1.)[0][:3], bone=bone)

    def coords(self, P):
        """位置 → (走到几成, 绕着的角度：0 = 外沿)"""
        P = np.asarray(P, float)
        idx = np.empty(len(P), int)
        C = self.D[::4, :3]
        for i in range(0, len(P), 20000):
            q = P[i:i + 20000]
            idx[i:i + 20000] = ((q[:, None] - C[None]) ** 2).sum(2).argmin(1) * 4
        idx = np.minimum(idx, len(self.D) - 1)
        d = P - self.D[idx, :3]
        t = self.s[idx] + (d * self.T[idx]).sum(1) / np.linalg.norm(np.diff(self.D[:, :3], axis=0), axis=1).sum()
        return t, np.arctan2((d * self.S[idx]).sum(1), (d * self.N[idx]).sum(1))


def tube_ring(name, C, r, skin, segs=7, up=(0, 0, 1), bone='body', flat=1., tilt=None):
    """首尾相接的圆管：C = (m,3) 一圈中线，r = 粗（数或一圈），flat = 上下压扁几成"""
    C = np.asarray(C, float)
    r = np.broadcast_to(r, len(C))
    T = np.roll(C, -1, 0) - np.roll(C, 1, 0)
    T /= np.linalg.norm(T, axis=1)[:, None]
    mid = C.mean(0)
    O = C - mid
    O -= T * (O * T).sum(1)[:, None]
    O /= np.linalg.norm(O, axis=1)[:, None]
    B = np.cross(T, O)
    a = 2 * np.pi * np.arange(segs) / segs
    rows = [c + q * (np.cos(a)[:, None] * o + flat * np.sin(a)[:, None] * b) for c, q, o, b in zip(C, r, O, B)]
    return rings_part(name, rows, skin, bone=bone, closed=True)


def taper(name, pts, r, skin, body, bone, segs=12, rows=9, up=(1, 0, 0), reach=.05, tipk=1.):
    """一头粗一头尖的圆管（尾巴）：圈整齐，根部的法线借身子的，看不出接缝"""
    from kit.limb import melt
    C = catmull(np.column_stack([np.asarray(pts, float), r]), rows * 6 + 1)
    T = np.gradient(C[:, :3], axis=0)[::6]
    C = C[::6]
    a = 2 * np.pi * np.arange(segs) / segs
    row, nor = [], []
    for c, t in zip(C, T):
        t = unit(t)
        s = np.asarray(up, float)
        s = unit(s - t * (s @ t))
        d = np.cross(t, s)
        n = np.cos(a)[:, None] * s + np.sin(a)[:, None] * d
        row.append(c[:3] + c[3] * n)
        nor.append(n)
    t = unit(T[-1])
    p = rings_part(name, row, skin, hi=C[-1, :3] + t * C[-1, 3] * tipk, bone=bone)
    p.n = np.vstack(nor + [-unit(T[0])[None], t[None]]).astype(np.float32)
    return melt(p, body, reach, .5)
