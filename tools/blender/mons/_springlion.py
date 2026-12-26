# 泡泡狮自己用的小工具（下划线开头，all.js 不当怪兽）：
#   Weave            一绺一绺扫出来的厚发绺：curl（逗号形、末尾卷成蜗牛圈）、flick（尖尖的一绺）；左右两边共用贴图；埋在里面的面自动去掉
#   comb(色表)        发绺的上色：上沿淡蓝、下沿深蓝，交界是火苗形的尖齿，卷里一道深线，几道梳出来的细纹
#   head_grid        脸：从脸心往外打一张整齐的格子，有一行正好压在嘴线上，那一行上下嘴唇分开，下巴能张
#   unfold           左右对称的黏土：两边共用一块贴图
#   mouth_bag        嘴里面：上下两片腔壁 + 舌头，闭着嘴收成一条缝
import math
import numpy as np
from kit import *
from kit.base import F32, Part, Skin, catmull, frames, mix, rgb, smoothstep, swap, unit
from kit.clay import ray_hit

V3 = lambda *a: np.array(a, float)


def lerp_at(t, keys):
    """keys = [(t, 值), …]，中间圆滑过渡"""
    k = np.array(keys, float)
    i = np.clip(np.searchsorted(k[:, 0], t, side='right') - 1, 0, len(k) - 2)
    a, b = k[i], k[i + 1]
    q = np.clip((t - a[:, 0]) / np.maximum(b[:, 0] - a[:, 0], 1e-9), 0, 1)
    q = q * q * (3 - 2 * q)
    return a[:, 1] * (1 - q) + b[:, 1] * q


class Weave:
    def __init__(self):
        self.v, self.n, self.uv, self.flat, self.prim, self.ring = [], [], [], [], [], []
        self.f, self.w, self.tubes, self.names, self.solid = [], [], [], {}, []
        self.nv, self.own, self.ink = 0, [], []

    def _put(self, V, N, UV, FL, F, pid, W):
        fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        bad = (fn * N[F].sum(1)).sum(1) < 0
        F = np.where(bad[:, None], F[:, ::-1], F)
        self.v.append(V); self.n.append(N); self.uv.append(UV); self.flat.append(FL)
        self.prim.append(np.full(len(V), pid)); self.f.append(F + self.nv); self.w.append(W)
        self.nv += len(V)

    def sweep(self, name, C, N, rn, rb, side, sides=7, w=None, both=False, cap=True, tip=.8, seam=180., pid=None, ink=1., ink_in=None, rin=None):
        """C 中线，N 朝外的方向，rn / rb 朝外和横着的半径，side 横着那一边朝哪（凸的一侧）；w = {骨头: 每圈的权重}"""
        C = np.asarray(C, float); m = len(C)
        N = np.broadcast_to(np.asarray(N, float), C.shape); side = np.broadcast_to(np.asarray(side, float), C.shape)
        T = unit(np.gradient(C, axis=0))
        N = unit(N - T * (N * T).sum(1, keepdims=True))
        B = np.cross(T, N); B = B * np.sign((B * side).sum(1, keepdims=True) + 1e-9)
        # 方向不许半路翻
        for i in range(1, m):
            if B[i] @ B[i - 1] < 0: B[i] = -B[i]
        rn, rb = np.broadcast_to(np.asarray(rn, float), (m,)), np.broadcast_to(np.asarray(rb, float), (m,))
        a = np.radians(seam) + np.linspace(-np.pi, np.pi, sides + 1) + np.pi
        ca, sa = np.cos(a), np.sin(a)
        hb = np.where(sa[None] < 0, (rb if rin is None else np.minimum(rb, rin))[:, None], rb[:, None])[:, :, None]     # 凹的那一侧不许伸过圆心，不然一圈圈会折叠
        P = C[:, None] + rn[:, None, None] * ca[None, :, None] * N[:, None] + hb * sa[None, :, None] * B[:, None]
        Q = unit(ca[None, :, None] * N[:, None] / rn[:, None, None] + sa[None, :, None] * B[:, None] / hb)
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
        u = L / L[-1]
        circ = np.pi * (rn + rb)
        k = sides + 1
        x = (np.linspace(-.5, .5, k)[None] * np.maximum(circ, circ.max() * .30)[:, None])
        V = P.reshape(-1, 3); NN = Q.reshape(-1, 3)
        UV = np.stack([np.repeat(u, k), np.tile(a / (2 * np.pi), m)], 1)
        FL = np.stack([x.reshape(-1) + len(self.v) * 9., np.repeat(L, k)], 1)               # 每一绺摊在自己的地方，不叠到别的绺上
        F = [q for i in range(m - 1) for j in range(sides) for q in
             ((i * k + j, i * k + j + 1, i * k + k + j + 1), (i * k + j, i * k + k + j + 1, i * k + k + j))]
        ww = {b: np.repeat(np.broadcast_to(q, (m,)), k) for b, q in (w or {'head': 1.}).items()}
        if cap:
            e = float(min(rn[-1], rb[-1])) * tip
            V = np.vstack([V, C[-1] + T[-1] * e]); NN = np.vstack([NN, T[-1]])
            UV = np.vstack([UV, [1., 0.]]); FL = np.vstack([FL, [len(self.v) * 9., L[-1] + e]])
            F += [((m - 1) * k + j, (m - 1) * k + j + 1, len(V) - 1) for j in range(sides)]
            ww = {b: np.append(q, q[-1]) for b, q in ww.items()}
        V = np.vstack([V, C[0] - T[0] * .004]); NN = np.vstack([NN, -T[0]])       # 根上也封住：露在外面时不会看见黑洞，埋住的自动去掉
        UV = np.vstack([UV, [0., 0.]]); FL = np.vstack([FL, [len(self.v) * 9., -.004]])
        F += [(j + 1, j, len(V) - 1) for j in range(sides)]
        ww = {b: np.append(q, q[0]) for b, q in ww.items()}
        F = np.array(F)
        pid = self.names.setdefault(name, len(self.names)) if pid is None else pid
        ik = np.broadcast_to(np.asarray(ink, float), (m,))[:, None] * np.ones(k)
        if ink_in is not None: ik = np.where(sa[None] < -.2, np.asarray(ink_in, float)[:, None], ik)               # 凹的那一侧另算描边粗细
        ik = ik.reshape(-1)
        ik = np.concatenate([ik, ik[-1:], ik[:1]]) if cap else np.append(ik, ik[0])
        self._put(V, NN, UV, FL, F, pid, ww); self.ink.append(ik)
        self.tubes.append((C, np.minimum(rn, rb), len(self.v) - 1, N, B, rn, rb)); self.own.append((pid, both))
        if both:
            X = V3(-1, 1, 1)
            self._put(V * X, NN * X, UV.copy(), FL.copy(), F.copy(), pid, {swap(b): q for b, q in ww.items()}); self.ink.append(ik)
            self.tubes.append((C * X, np.minimum(rn, rb), len(self.v) - 1, N * X, B * X, rn, rb)); self.own.append((pid, both))
        return C

    def curl(self, name, root, c, n, R, turns=1.05, w=(.030, .046, .026, .018), thick=1.05, pop=.012, s=1, ap=120., k=5, per=9,
             sides=6, bone='head', soft=.6, both=False, base='head', lay=None):
        """逗号形的一绺：从 root 绕过来，末尾在 c 那里卷成一圈多。n 圈面朝哪，R 圈的半径，s 往哪边绕，ap 绕到圈上要多少度"""
        root, c, n = np.asarray(root, float), np.asarray(c, float), unit(np.asarray(n, float))
        d = root - c; h0 = d @ n; e1 = unit(d - n * h0); D = np.linalg.norm(d - n * h0); e2 = np.cross(n, e1) * s
        tot = ap + turns * 360.
        ph = np.concatenate([np.linspace(0, ap, k, endpoint=False), np.linspace(ap, tot, int(round(turns * per)) + 1)])
        q = np.clip(ph / ap, 0, 1); z = np.clip((ph - ap) / (tot - ap), 0, 1)
        rho = np.where(ph < ap, R + (D - R) * (1 - q) ** 1.5, R * (1 - .84 * z))
        off = np.where(ph < ap, h0 * (1 - q) ** 1.3, pop * z)
        if lay is not None: off = off + lay * np.sin(np.pi * q) * (ph < ap)
        r = np.radians(ph)
        C = c + (e1 * np.cos(r)[:, None] + e2 * np.sin(r)[:, None]) * rho[:, None] + n * off[:, None]
        rb = lerp_at(ph, [(0, w[0]), (ap * .62, w[1]), (ap + 70, w[2]), (tot, w[3] * 1.35)])
        rn = lerp_at(ph, [(0, w[0]), (ap * .62, w[1] * thick), (ap + 70, w[2] * 1.45), (tot, w[3] * 1.7)])
        side = C - (c + n * off[:, None])
        t = np.linspace(0, 1, len(C)) ** 1.0
        ww = {base: 1 - soft * smoothstep(.1, .8, t), bone: soft * smoothstep(.1, .8, t)} if bone != base else {base: np.ones(len(C))}
        self.sweep(name, C, n, rn, rb, side, sides=sides, w=ww, both=both, tip=.35, ink=1 - smoothstep(ap + turns * 130., ap + turns * 190., ph), ink_in=1 - smoothstep(ap * .35, ap * .72, ph), rin=np.maximum(rho * .80, .002))     # 卷心里不描边，免得糊成黑洞
        return ap / tot

    def flick(self, name, pts, w, n, side, rings=8, thick=.9, sides=7, bone='head', soft=.6, both=False, base='head'):
        """尖尖的一绺：pts 经过的点，w 每个点的半宽，n 朝外的方向（一个或每点一个）"""
        P = np.column_stack([np.asarray(pts, float), np.asarray(w, float)])
        C = catmull(P, rings)
        N = np.asarray(n, float)
        if N.ndim == 2: N = catmull(N, rings)
        S = np.asarray(side, float)
        if S.ndim == 2: S = catmull(S, rings)
        rb = np.maximum(C[:, 3], .003)
        t = np.linspace(0, 1, rings)
        ww = {base: 1 - soft * smoothstep(.1, .8, t), bone: soft * smoothstep(.1, .8, t)} if bone != base else {base: np.ones(rings)}
        self.sweep(name, C[:, :3], N, rb * thick, rb, S, sides=sides, w=ww, both=both, tip=1.4)

    # ---- 收尾 ----
    def depth(self, P, skip, reach=.12, solid=True):
        """点离别的发绺还有多远（负数 = 埋在里面）；skip(第几根) = 这根不算"""
        best = np.full(len(P), 1.)
        for ti, (C, r, own, N, B, rn, rb) in enumerate(self.tubes):
            if skip(ti): continue
            rr = np.maximum(rn, rb).max() + reach
            lo, hi = C.min(0) - rr, C.max(0) + rr
            near = np.where(np.all((P > lo) & (P < hi), 1))[0]
            if not len(near): continue
            p = P[near]; d = np.full(len(p), 1.)
            for i in range(len(C) - 1):
                e = C[i + 1] - C[i]; t = np.clip((p - C[i]) @ e / max(e @ e, 1e-12), 0, 1)
                q = p - C[i] - t[:, None] * e
                a, b = rn[i] * (1 - t) + rn[i + 1] * t, rb[i] * (1 - t) + rb[i + 1] * t
                x, y = q @ N[i], q @ B[i]; z = np.linalg.norm(q - x[:, None] * N[i] - y[:, None] * B[i], axis=1)
                g = np.sqrt((x / a) ** 2 + (y / b) ** 2 + (z / np.minimum(a, b)) ** 2)
                d = np.minimum(d, (g - 1) * np.minimum(a, b))
            best[near] = np.minimum(best[near], d)
        if solid:
            for fn in self.solid: best = np.minimum(best, fn(P))
        return best

    def contact(self, line, dark, w=.0040, far=.024, amt=.50, soft=()):
        """两绺挨着的地方：贴边一道深线，旁边一圈影子。成对的发绺左右共用贴图，只算左右都有的邻居。soft 里的只有影子、不描线（夹在中间的扁绺，描了会糊成一团黑）"""
        line, dark = rgb(line), rgb(dark)

        def layer(ctx, cur):
            out = cur.copy(); pr = np.asarray(ctx.prim)
            P = np.asarray(ctx.pos, float)
            for pid in np.unique(pr):
                on = np.where(pr == pid)[0]
                pair = any(b for q, b in self.own if q == pid)
                d = self.depth(P[on], lambda ti: self.own[ti][0] == pid or (pair and not self.own[ti][1]), reach=.035, solid=False)
                c = mix(out[on], dark, ((1 - smoothstep(.002, far, d)) * amt)[:, None])
                out[on] = mix(c, line, (1 - smoothstep(w * .6, w * 1.4, d))[:, None] * (pid not in soft))
            return out
        return layer

    def part(self, name, skin, margin=.009, ao=.035, keep=(), ink_at=None):
        """ink_at = {发绺名: (离别的发绺多远才开始描边, 多远描满)}，没写的按 (-.010, .004)；贴得紧的那几绺要放宽，不然边上漏出一截截黑线头"""
        V, N, UV, FL, PR = (np.concatenate(q) for q in (self.v, self.n, self.uv, self.flat, self.prim))
        D = np.concatenate([self.depth(v, lambda ti, i=i: self.tubes[ti][2] == i) for i, v in enumerate(self.v)])
        F = np.concatenate(self.f)
        gone = (D[F] < -margin).all(1) & (D[F].mean(1) < -margin * 1.4)
        F = F[~gone]
        bones = sorted({b for w in self.w for b in w})
        W = {b: np.concatenate([w.get(b, np.zeros(len(v))) for w, v in zip(self.w, self.v)]) for b in bones}
        idx = np.unique(F); at = np.full(len(V), -1); at[idx] = np.arange(len(idx))
        p = Part(name, V[idx], at[F], skin=skin, w={b: q[idx] for b, q in W.items()}, n=N[idx], uv=UV[idx], prim=PR[idx])
        p._flat = FL[idx]
        p._ao = np.ones(len(idx))
        g = smoothstep(-.010, .004, D)
        for q, (a, b) in (ink_at or {}).items():
            on = PR == self.names[q]; g[on] = smoothstep(a, b, D[on])
        p.line = np.clip(g[idx], .0, 1.) * np.concatenate(self.ink)[idx]
        print(f'WEAVE {name}: {len(F)} 面（埋住去掉 {int(gone.sum())}）')
        return p


def flame(x):
    """一排火苗尖：0 = 谷底，1 = 尖"""
    f = x - np.floor(x)
    return np.where(f < .62, f / .62, (1 - f) / .38) ** 1.7


def comb(pal, spec):
    """发绺上色：淡色从卷往根上烧出几条火苗；根上、凹下去的一侧是深蓝；圈里一道深线。
    spec[编号] = dict(c=圈从多长开始, b=淡色到哪为止, L=火苗多长, n=几条, sd=错开, ridge=凸边上那道淡色从哪起, lo=深色占到哪, r=根上深色多长, ring='pale'|'mid')"""
    pale, light, mid, deep, line = (rgb(pal[k]) for k in ('pale', 'light', 'mid', 'deep', 'line'))

    def layer(ctx, cur):
        out = cur.copy()
        u, a = ctx.uv[:, 0], ctx.uv[:, 1] * 2 * np.pi
        for pid, s in spec.items():
            on = ctx.prim == pid
            if not on.any(): continue
            U, A = u[on], (a[on] + np.pi) % (2 * np.pi) - np.pi                 # A = 0 正朝外，+90° 凸的一侧，-90° 凹的一侧
            q = np.sin(A); c = s.get('c', 1.); sd = s.get('sd', 0.); n = s.get('n', 3.)
            inn = smoothstep(c - .05, c + .03, U)
            step = lambda x, w=.012: smoothstep(-w, w, x)
            col = np.repeat(mid[None], on.sum(), 0)
            # 根上的深蓝，往外也烧几条火苗
            r = s.get('r', .16)
            col = mix(col, deep, step(r + r * 1.1 * flame(A / (2 * np.pi) * n * 1.3 + sd + .4) - U)[:, None])
            # 凹的一侧压深
            lo = s.get('lo', -.62)
            col = mix(col, deep, (step(lo - q, .05) * (1 - inn))[:, None])
            # 淡色：过了 b 就是淡的，火苗朝根上伸
            b, L = s.get('b', .55), s.get('L', .34)
            pl = step(U - b + L * flame(A / (2 * np.pi) * n + sd))
            pl = np.maximum(pl, step(q - s.get('ridge', .80) + .25 * (U - .2), .05) * step(U - .10, .04))
            if s.get('ring', 'pale') == 'mid':                                  # 卷的外圈中蓝、里圈淡
                pl = pl * (1 - inn) + inn * step(.05 - q, .05)
            col = mix(col, pale, pl[:, None])
            if s.get('ring', 'pale') == 'pale':                                 # 淡色的卷：朝下的外沿带一点中蓝
                col = mix(col, light, (inn * step(q - .62, .06))[:, None])
            for k0, k1, at, w, cc in s.get('hair', ()):                          # 顺着头发的细纹，两头尖
                e = np.clip((U - k0) / (k1 - k0), 0, 1)
                hw = w * np.clip(np.sin(np.pi * e), 0, 1) ** .7
                col = mix(col, rgb(pal.get(cc, cc)), ((1 - smoothstep(-.02, .02, np.abs(A - at) - hw)) * (hw > .004))[:, None])
            g = (1 - smoothstep(-.86, -.70, q)) * smoothstep(c + .05, c + .14, U) * (1 - smoothstep(.93, .97, U))   # 圈里的深线
            out[on] = mix(col, line, g[:, None])
        return out
    return layer


def locks_on(pid, cen, pal, n=9):
    """底子上也画一缕一缕往下的头发，缝里露出来还是头发"""
    deep, mid, line = rgb(pal['deep']), rgb(pal['mid']), rgb(pal['line'])

    def layer(ctx, cur):
        on = ctx.prim == pid
        if not on.any(): return cur
        out = cur.copy(); p = np.asarray(ctx.pos)[on] - cen
        x = np.arctan2(p[:, 0], p[:, 1]) / (2 * np.pi) * n + p[:, 2] * 1.6 + .10 * np.sin(p[:, 2] * 26)
        f = np.abs((x - np.floor(x)) * 2 - 1)
        c = mix(mix(deep, line, .35), deep, smoothstep(.12, .30, f)[:, None])
        c = mix(c, mid, smoothstep(.74, .84, f)[:, None])
        out[on] = c
        return out
    return layer


def by_normal(p, size=.03):
    """颜色只跟朝上朝下有关的小零件（白沫、水滴）：同一个朝向用同一点贴图，整个零件只占一小块"""
    n = p.n
    if n is None:
        V = np.asarray(p.v, float); n = np.zeros_like(V)
        for f in p.f:
            c = np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]])
            for i in f: n[i] += c
        n = unit(n); p.n = n
    n = np.asarray(n, float)
    p._flat = np.stack([(n[:, 0] * .8 + n[:, 1] * .6) * size, n[:, 2] * size], 1)
    return p


def cloud_band(at, bumps, sides=6, end=.30):
    """一条鼓鼓的白沫：一包接一包，包和包之间收一点腰。at(k, 大小) → (中心, 朝外, 横着)；bumps = [(从哪, 到哪, 多大), …]，首尾相接。
    比一堆小圆球融在一起省面，边也圆，不会一粒粒扎成锯齿"""
    ks, rs = [], []
    for i, (a, b, r) in enumerate(bumps):
        r0 = r * end if i == 0 else min(r, bumps[i - 1][2]) * .66
        ks += [a, a + (b - a) * .30, a + (b - a) * .70]; rs += [r0, r, r]
    ks.append(bumps[-1][1]); rs.append(bumps[-1][2] * end)
    O = [at(k) for k in ks]
    C, N, B = (np.array([o[i] for o in O], float) for i in range(3))
    q = 2 * np.pi * (np.arange(sides) + .5) / sides; m = len(ks); rs = np.array(rs)
    V = (C[:, None] + (N[:, None] * np.cos(q)[None, :, None] + B[:, None] * np.sin(q)[None, :, None]) * rs[:, None, None]).reshape(-1, 3)
    T = unit(np.gradient(C, axis=0))
    V = np.vstack([V, C[0] - T[0] * rs[0] * .7, C[-1] + T[-1] * rs[-1] * .7])
    F = [f for i in range(m - 1) for j in range(sides) for f in
         ((i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides), (i * sides + j, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j))]
    F += [((j + 1) % sides, j, m * sides) for j in range(sides)] + [((m - 1) * sides + j, (m - 1) * sides + (j + 1) % sides, m * sides + 1) for j in range(sides)]
    F = np.array(F); mid = np.vstack([np.repeat(C, sides, 0), C[:1], C[-1:]])
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    if (fn * (V[F].mean(1) - mid[F].mean(1))).sum() < 0: F = F[:, ::-1]
    return V, F


def grid_part(P, N, FL, name, skin):
    """一张 (行, 列) 的格子 → 零件"""
    r, c = P.shape[:2]
    F = [(i * c + j, i * c + j + 1, i * c + c + j + 1, i * c + c + j) for i in range(r - 1) for j in range(c - 1)]
    return F


def head_grid(clay, cen, az, lo, hi, mouth, corner, name='head', skin=None):
    """从 cen 往外打格子：az 一列列的方位角（度，0 = 正前方，左右对称），lo / hi 嘴线下面、上面各行的仰角；
    mouth(x) = 嘴线高度，|x| ≥ corner 的地方上下不分开。返回 (零件, 上唇的点, 下唇的点)"""
    az = np.radians(np.asarray(az, float)); cen = np.asarray(cen, float)
    D = lambda a, e: np.stack([np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)], -1)

    def hit(a, e):
        d = D(a, e).reshape(-1, 3)
        p, n, ok = ray_hit(clay, cen + d * .9, -d, max_dist=1.4)
        if not ok.all(): print('HEAD 有', int((~ok).sum()), '条射线落空')
        return p.reshape(a.shape + (3,)), n.reshape(a.shape + (3,))
    # 有一列正好落在嘴角上
    t = np.radians(np.linspace(5, 75, 281)); e = np.zeros(281) + math.radians(-14)
    for _ in range(6):
        q, _n = hit(t, e)
        e = e + (mouth(q[:, 0]) - q[:, 2]) / np.maximum(np.linalg.norm(q[:, :2] - cen[:2], axis=1), .05)
    ac = t[np.argmax(q[:, 0] >= corner)]
    j = int(np.argmin(np.abs(az - ac))); az = az.copy(); az[len(az) - 1 - j] = -ac; az[j] = ac
    print('HEAD 嘴角在', round(float(np.degrees(ac)), 1), '度')
    # 每一列找嘴线的仰角
    es = np.radians(np.linspace(-60, 25, 171))
    A, E = np.meshgrid(az, es, indexing='ij')
    P, _ = hit(A, E)
    em = np.zeros(len(az))
    for i in range(len(az)):
        g = P[i, :, 2] - mouth(P[i, :, 0])
        k = np.where((g[:-1] < 0) & (g[1:] >= 0))[0]
        if len(k):
            k = k[-1]; t = -g[k] / (g[k + 1] - g[k]); em[i] = es[k] * (1 - t) + es[k + 1] * t
        else: em[i] = np.nan
    good = ~np.isnan(em); em = np.interp(az, az[good], em[good])
    e0 = np.radians(-16.)
    lo, hi = np.radians(np.asarray(lo, float)), np.radians(np.asarray(hi, float))
    # 离嘴线近的行跟着嘴线弯，远的行慢慢变平
    row = lambda e: e + (em - e0) * np.exp(-((e - e0) / math.radians(24)) ** 2)
    up = [em] + [np.maximum(row(e), em + math.radians(4.5)) for e in hi]
    dn = [np.minimum(row(e), em - math.radians(5)) for e in lo] + [em]
    pts = []
    for rows in (dn, up):
        E = np.array(rows); A = np.broadcast_to(az, E.shape)
        p, n = hit(A, E)
        th = np.arccos(np.clip(-D(A, E)[..., 1], -1, 1))
        f = unit(np.stack([np.sin(A) * np.cos(E), np.sin(E)], -1))
        pts.append((p, n, f * th[..., None], A, E))
    c = len(az); nd, nu = len(dn), len(up)
    V = np.concatenate([pts[0][0].reshape(-1, 3), pts[1][0].reshape(-1, 3)])
    NN = np.concatenate([pts[0][1].reshape(-1, 3), pts[1][1].reshape(-1, 3)])
    FL = np.concatenate([pts[0][2].reshape(-1, 2), pts[1][2].reshape(-1, 2)]) * .2
    F = [(i * c + j, i * c + j + 1, i * c + c + j + 1, i * c + c + j) for i in range(nd - 1) for j in range(c - 1)]
    o = nd * c
    F += [(o + i * c + j, o + i * c + j + 1, o + i * c + c + j + 1, o + i * c + c + j) for i in range(nu - 1) for j in range(c - 1)]
    lowlip = np.arange((nd - 1) * c, nd * c); uplip = np.arange(o, o + c)
    # 嘴角外面上下两行的点并成一个
    at = np.arange(len(V))
    for a_, b_ in zip(lowlip, uplip):
        if abs(az[b_ - o]) >= ac - 1e-6: at[a_] = b_
    F = np.array([[at[q] for q in f] for f in F])
    keep = np.unique(F); re = np.full(len(V), -1); re[keep] = np.arange(len(keep))
    F = re[F]
    lowlip, uplip = re[at[lowlip]], re[uplip]
    V, NN, FL = V[keep], NN[keep], FL[keep]
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    F = np.where(((fn * NN[F].sum(1)).sum(1) < 0)[:, None], F[:, ::-1], F)
    p = Part(name, V, F, skin=skin, n=NN)
    p._flat = FL; p._clay = clay; p._ao = clay.ao_at(V, NN); p.prim = clay.prim_at(V)
    lo_ = np.array([a for a, b in zip(lowlip, uplip) if a != b]); V[lo_] += (0, .0035, .0035); p.v = V
    p._below = keep < o                                              # 嘴线下面的点（下巴那一片）
    return p, uplip, lowlip


def mouth_bag(head, up, low, jaw_w, corner, depth=.055, rise=.012, drop=.020, skin=None, tongue=None):
    """嘴里面：上唇往里一片跟着头，下唇往里一片跟着下巴，最里头接上；闭着嘴时两片贴在一起藏在里面"""
    V = np.asarray(head.v)
    a = [i for i in range(len(up)) if up[i] != low[i]]
    lo_, hi_ = min(a) - 1, max(a) + 1
    ids = list(range(lo_, hi_ + 1))
    U, L = V[up[ids]], V[low[ids]]
    x = U[:, 0] / max(np.abs(U[:, 0]).max(), 1e-6); bow = np.sqrt(np.clip(1 - x ** 2, 0, 1))
    rows, w = [], []
    jw = jaw_w[low[ids]]
    for t, P, r, k in ((0., U, 0., 0.), (.5, U, rise, 0.), (1., U, rise * .3, .35), (1., L, -drop * .3, .65), (.5, L, -drop, 1.), (0., L, 0., 1.)):
        q = P.copy(); q[:, 1] += depth * t * (.35 + .65 * bow); q[:, 0] *= 1 - .22 * t; q[:, 2] += r * bow
        rows.append(q); w.append(jw * k)
    G = np.array(rows); m, c = G.shape[:2]
    F = np.array([(i * c + j, i * c + j + 1, i * c + c + j + 1, i * c + c + j) for i in range(m - 1) for j in range(c - 1)])
    P = G.reshape(-1, 3)
    # 朝嘴外面（往 -Y）看得见的那一面
    cen = P.mean(0) + V3(0, 0, 0)
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    mid = P[F].mean(1); inward = (V3(0, cen[1] - .02, cen[2]) - mid)
    F = np.where(((fn * inward).sum(1) < 0)[:, None], F[:, ::-1], F)
    W = np.concatenate(w)
    p = Part('gum', P, F, skin=skin, w={'head': 1 - W, 'jaw': W})
    p.line = 0.; p.dense = .6
    p._ao = np.ones(len(P))
    return p


def teardrop(at, dir, size, sides=6):
    """一滴水珠：一头圆一头尖"""
    prof = [(-.50, 0.), (-.34, .30), (.02, .40), (.42, .16), (.85, 0.)]
    d = unit(np.asarray(dir, float)); x = unit(np.cross(d, V3(0, 0, 1) if abs(d[2]) < .9 else V3(0, 1, 0))); y = np.cross(d, x)
    V = [np.asarray(at) + d * prof[0][0] * size]; F = []
    for h, r in prof[1:-1]:
        for j in range(sides):
            q = 2 * np.pi * j / sides
            V.append(np.asarray(at) + (d * h + (x * np.cos(q) + y * np.sin(q)) * r) * size)
    V.append(np.asarray(at) + d * prof[-1][0] * size)
    n = len(prof) - 2
    for j in range(sides):
        k = (j + 1) % sides
        F.append((0, 1 + k, 1 + j))
        for i in range(n - 1):
            F.append((1 + i * sides + j, 1 + i * sides + k, 1 + i * sides + sides + k, 1 + i * sides + sides + j))
        F.append((1 + (n - 1) * sides + j, 1 + (n - 1) * sides + k, len(V) - 1))
    return np.array(V), F


def unfold(p, ang=78.):
    """左右对称的黏土零件：只摊平左半边，右半边翻过来共用同一块贴图；按朝向一片片长大、压平不许叠，接缝少，省顶点也省贴图"""
    V, T = np.asarray(p.v, float), np.array([(q[0], q[i], q[i + 1]) for q in [list(q) for q in p.f] for i in range(1, len(q) - 1)])
    V[np.abs(V[:, 0]) < .004, 0] = 0.                                # 中线上的点归到正中，左右才配得上对
    M = V * (-1, 1, 1)
    twin = np.array([int(np.argmin(((V - q) ** 2).sum(1))) for q in M])
    off = np.linalg.norm(V[twin] - M, axis=1).max()
    if off > 4e-3 or (twin[twin] != np.arange(len(V))).any():
        print('MAKE 左右配不上对，照常切：', p.name, round(float(off), 4))
        return p                                                     # 不对称就不动，照常交给导出去切
    V = (V + V[twin] * (-1, 1, 1)) / 2
    if p.n is not None:                                              # 夹缝里法线和面朝向对不上的点，换成面的平均朝向
        n, f = np.array(p.n, float), np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
        flat = np.zeros_like(V)
        for i in range(3): np.add.at(flat, T[:, i], f)
        bad = np.unique(T[(f * n[T].sum(1)).sum(1) < .3 * np.linalg.norm(f, axis=1)])
        n[bad] = unit(flat[bad]); p.n = n
    H = T[V[T].mean(1)[:, 0] > -1e-6]
    self_ = {tuple(sorted(t)) for t in H.tolist()} & {tuple(sorted(twin[t])) for t in H}
    cr = np.cross(V[H[:, 1]] - V[H[:, 0]], V[H[:, 2]] - V[H[:, 0]])
    A = np.linalg.norm(cr, axis=1); N = cr / np.maximum(A, 1e-12)[:, None]
    em = {}
    for t, q in enumerate(H.tolist()):
        for i in range(3):
            em.setdefault(tuple(sorted((q[i], q[(i + 1) % 3]))), []).append(t)
    adj = [[] for _ in H]
    for e, ts in em.items():
        for a in ts:
            adj[a] += [b for b in ts if b != a]

    def clash(q, Q):
        """三角 q (3,2) 和一堆三角 Q (n,3,2) 有没有叠（只碰边不算）"""
        if not len(Q): return False
        q = q.mean(0) + (q - q.mean(0)) * .985
        hit = np.ones(len(Q), bool)
        for P in (np.broadcast_to(q, Q.shape), Q):
            for i in range(3):
                d = P[:, (i + 1) % 3] - P[:, i]
                n = np.stack([-d[:, 1], d[:, 0]], 1)
                u, w = q @ n.T, np.einsum('nij,nj->in', Q, n)
                hit &= (u.max(0) > w.min(0)) & (w.max(0) > u.min(0))
        return bool(hit.any())
    ch, charts = np.full(len(H), -1), []

    def grow(seed, lim):
        near = [seed] + adj[seed] + [b for a in adj[seed] for b in adj[a]]
        n = unit((N[near] * A[near, None]).sum(0))
        x = unit(np.cross((0, 0, 1.) if abs(n[2]) < .9 else (0, 1., 0), n)); y = np.cross(n, x)
        P = np.stack([V @ x, V @ y], 1)
        got, tri, st, seen = [seed], [P[H[seed]]], list(adj[seed]), {seed}
        while st:
            t = st.pop(0)
            if t in seen: continue
            seen.add(t)
            if ch[t] >= 0 or N[t] @ n < lim or clash(P[H[t]], np.array(tri)): continue
            got.append(t); tri.append(P[H[t]]); st += adj[t]
        return got, np.array(tri)
    lim = math.cos(math.radians(ang))
    while (ch < 0).any():                                            # 每次从剩下的里挑能长得最大的一片
        left = np.where(ch < 0)[0]
        best = max((grow(int(t), lim) for t in left[np.argsort(-A[left])[:14]]), key=lambda g: A[g[0]].sum())
        ch[best[0]] = len(charts)
        charts.append(best)
    uv = np.zeros((len(H), 3, 2))
    for c, (got, tri) in enumerate(charts):
        uv[got] = tri - tri.reshape(-1, 2).min(0) + (c * 3., 0)      # 各片错开放，导出再装箱
    idx, src, fl, F = {}, [], [], []

    def at(v, c, q):
        key = (v, c, round(float(q[0]), 4), round(float(q[1]), 4))
        if key not in idx:
            idx[key] = len(src); src.append(v); fl.append(q)
        return idx[key]
    for t, q in enumerate(H.tolist()):
        F.append([at(v, ch[t], uv[t, i]) for i, v in enumerate(q)])
        if tuple(sorted(q)) not in self_:
            F.append([at(int(twin[q[i]]), ch[t], uv[t, i]) for i in (0, 2, 1)])
    src = np.array(src)
    p.v, p.f, p._flat = V[src], F, np.array(fl, float)
    if np.ndim(p.line): p.line = np.asarray(p.line)[src]
    for a in ('n', 'uv', 'prim'):
        if getattr(p, a) is not None: setattr(p, a, np.asarray(getattr(p, a))[src])
    if p.w: p.w = {b: np.asarray(w)[src] for b, w in p.w.items()}
    return p


def keep_faces(p, ok):
    """只留 ok 的面，没人用的点一起扔掉"""
    F = np.array([list(f) for f in p.f])[ok]
    idx = np.unique(F); at = np.full(len(p.v), -1); at[idx] = np.arange(len(idx)); n = len(p.v)
    p.f = at[F]
    for k in ('n', 'uv', 'prim', '_flat', '_ao', 'line'):
        q = getattr(p, k, None)
        if q is not None and np.ndim(q) and len(q) == n: setattr(p, k, np.asarray(q)[idx])
    if p.w is not None: p.w = {b: np.asarray(q)[idx] for b, q in p.w.items()}
    p.v = np.asarray(p.v)[idx]
    return p


def round_weights(parts, n=8):
    """骨头管多少取整到 1/n：看不出差别，压缩后省两千字节，贴图才留得住 1024"""
    for p in parts:
        if not p.w: continue
        ks = list(p.w); W = np.stack([np.broadcast_to(np.asarray(p.w[k], float), (len(p.v),)) for k in ks], 1)
        W = W / np.maximum(W.sum(1, keepdims=True), 1e-9)
        q = np.round(W * n) / n; i = W.argmax(1)
        q[np.arange(len(q)), i] += 1 - q.sum(1)
        p.w = {k: q[:, j] for j, k in enumerate(ks) if q[:, j].max() > 1e-6}


def facing(p, d, lim, u, v):
    """只留朝着 d 的面（贴着、埋着的背面不要），贴图按 u、v 两个方向平铺一整片，不切缝"""
    p.f = np.array([(f[0], f[i], f[i + 1]) for f in map(list, p.f) for i in range(1, len(f) - 1)])
    P = np.asarray(p.v, float); n = unit(np.cross(P[p.f[:, 1]] - P[p.f[:, 0]], P[p.f[:, 2]] - P[p.f[:, 0]]))
    p._flat = np.stack([P @ np.asarray(u, float), P @ np.asarray(v, float)], 1)
    return keep_faces(p, n @ np.asarray(d, float) > lim)


def drop_unseen(parts, names, cover=(), dirs=90):
    """从哪个方向都看不见的面（压在别的发绺底下、贴着脑袋的背面）去掉，省下来的面给看得见的地方。
    parts 里互相遮挡；names = 要清理的零件；cover = 只当遮挡用的零件"""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    ps = [p for p in parts if p.name in tuple(names) + tuple(cover)]
    for p in ps: p.f = np.array([(f[0], f[i], f[i + 1]) for f in map(list, p.f) for i in range(1, len(f) - 1)])
    V, F = [], []
    for p in ps:
        o = sum(len(v) for v in V)
        F += [[int(i) + o for i in f] for f in p.f]; V.append(np.asarray(p.v, float))
    V = np.concatenate(V); T = BVHTree.FromPolygons([tuple(v) for v in V], F)
    k = np.arange(dirs) + .5; z = 1 - 1.55 * k / dirs; a = np.pi * (1 + 5 ** .5) * k; r = np.sqrt(1 - z * z)      # 上面和四周都看，正下方不看
    D = np.stack([r * np.cos(a), r * np.sin(a), z], 1)
    B = np.array([(.34, .33, .33), (.80, .10, .10), (.10, .80, .10), (.10, .10, .80), (.46, .46, .08), (.08, .46, .46), (.46, .08, .46), (.60, .20, .20), (.20, .60, .20), (.20, .20, .60)])
    # 一圈相机照着画一遍：从窄缝里看得见的面也要留，不然缝里会露出背面
    seen = np.zeros(len(F), bool); lo, hi = V.min(0), V.max(0); c = (lo + hi) / 2; R = np.linalg.norm(hi - lo) / 2
    for i in range(24):
        a = 2 * np.pi * (i % 16) / 16; e = math.radians(6 if i < 16 else 45 + 12 * (i % 2)); d = V3(np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e))
        x = unit(np.cross(V3(0, 0, 1), d)); y = np.cross(d, x); q = (V - c) @ np.stack([x, y], 1); g0, g1 = q.min(0), q.max(0)
        for s in np.arange(g0[0], g1[0], .0062):
            for t in np.arange(g0[1], g1[1], .0062):
                h = T.ray_cast(Vector(c + x * s + y * t + d * R * 1.5), Vector(-d), 9.)
                if h[2] is not None: seen[h[2]] = True
    base = 0
    for p in ps:
        ns = len(p.f); mine = seen[base:base + ns]; base += ns
        if p.name not in names: continue
        P = np.asarray(p.v, float); G = np.array([list(f) for f in p.f])
        n = unit(np.cross(P[G[:, 1]] - P[G[:, 0]], P[G[:, 2]] - P[G[:, 0]])); ok = np.zeros(len(G), bool)
        for i, g in enumerate(G):
            if mine[i]: ok[i] = True; continue
            dd = D[D @ n[i] > .02]
            for q in B @ P[g]:
                o = Vector(q + n[i] * 1.5e-3)
                if any(T.ray_cast(o, Vector(d), 3.)[0] is None for d in dd): ok[i] = True; break
        print('WEAVE 看不见的面', p.name, int((~ok).sum()), '/', len(ok))
        keep_faces(p, ok)


# ---------- 动作 ----------

# 每个动作只让这些骨头动：一条通道光说明就要三百字节，动作多了会把体积撑破，看不出来的一律不写
LEGS = ('leg.fl', 'leg.fr', 'leg.bl', 'leg.br'); TOES = ('toe.fl', 'toe.fr', 'toe.bl', 'toe.br'); SIDES = ('crest2', 'crest3')
USE = dict(idle=('body', 'head', 'tail1', 'tail2', 'tail3', 'crest4', 'ear.L', 'ear.R') + SIDES, walk=('root', 'body', 'head', 'tail1', 'tail2', 'crest4') + LEGS + TOES,
           run=('root', 'body', 'head', 'tail1', 'tail2', 'crest4') + LEGS + TOES, attack=('root', 'body', 'head', 'jaw', 'tail1', 'tail2', 'crest4') + LEGS,
           cast=('root', 'body', 'head', 'jaw', 'tail1', 'tail2', 'crest4') + SIDES, hit=('root', 'body', 'head', 'tail1', 'tail2'), faint=('root', 'body', 'head', 'tail1', 'tail2') + LEGS,
           happy=('root', 'body', 'head', 'jaw', 'tail1', 'tail2', 'crest4') + LEGS, swim=('root', 'body', 'head', 'tail1', 'tail2', 'crest4') + LEGS,
           talk=('body', 'head', 'jaw', 'tail1', 'tail2', 'crest1', 'crest4'), listen=('body', 'head', 'neck', 'tail1', 'tail2', 'ear.L', 'ear.R'),
           proud=('body', 'spine2', 'head', 'tail1', 'tail2', 'crest1', 'crest4') + SIDES)
STEP = dict(idle=10, talk=3, listen=10, hit=2, run=2, proud=3)


def thrift(cw):
    """贴地、脚掌放平，然后省着写：用不上的骨头不动，剩下的关键姿势对齐成一份时间表，整个动作共用"""
    from mathutils import Quaternion
    from kit.motion import _plant, _level_feet
    nm, n = cw.name, cw.span
    for b in LEGS:
        for q in cw._data.get(b, {}).values(): q['s'] = (1., 1., 1.)
    # 游水不踩地：一贴地后腿就被顶上去，胯骨高出脊梁，背塌成一道沟
    if nm in ('walk', 'run', 'attack', 'happy'): _plant(cw)
    if nm in ('walk', 'run'): _level_feet(cw)
    step = STEP.get(nm, 3)
    knots = sorted(set(range(1, n + 2, step)) | {n + 1})
    if len(knots) > 2 and knots[-1] - knots[-2] < step * .6: knots.pop(-2)
    for b in list(cw._data):
        fd = cw._data[b]
        if b.startswith('lid') or b in ('prop.hit', 'prop.faint') or not fd: continue
        if b not in USE.get(nm, ()) and not b.startswith('prop'):
            del cw._data[b]; continue
        for f in range(1, n + 2): cw._slot(b, f)
        lim = dict(s=(.012 if b == 'body' and nm != 'walk' else .05), l=(.004 if b in ('root', 'body') or b.startswith('prop') else .012))
        if max(max(abs(a - 1) for a in q['s']) for q in fd.values()) < lim['s']:
            for q in fd.values(): q['s'] = (1., 1., 1.)
        if max(max(abs(a) for a in q['l']) for q in fd.values()) < lim['l']:
            for q in fd.values(): q['l'] = (0., 0., 0.)
        if (b.startswith('prop') and (b != 'prop.halo' or nm not in ('proud', 'cast'))) or max(2 * math.acos(min(1., abs(q['q'][0]))) for q in fd.values()) < math.radians(1.2):
            for q in fd.values(): q['q'] = (1., 0., 0., 0.)
        # 中间的关键姿势错开一根头发丝，压缩时就不会这条少一帧、那条少一帧，时间表才共用得上
        flat = {k: max(max(abs(x - y) for x, y in zip(fd[f][k], fd[1][k])) for f in knots) < 1e-5 for k in 'qls'}
        for i, f in enumerate(knots[1:-1]):
            e = 4e-4 * (1 if i % 2 else -1)
            for k in 'qls':
                if not flat[k]:
                    v = np.array(fd[f][k], float); v[1] += e
                    fd[f][k] = tuple(float(x) for x in (v / np.linalg.norm(v) if k == 'q' else v))
        for a, c in zip(knots[:-1], knots[1:]):
            A, C = fd[a], fd[c]
            q0, q1 = Quaternion(A['q']), Quaternion(C['q'])
            if q0.dot(q1) < 0: q1.negate(); C['q'] = tuple(q1)
            for f in range(a + 1, c):
                t = (f - a) / (c - a)
                fd[f]['q'] = tuple(q0.slerp(q1, t))
                for k in 'ls': fd[f][k] = tuple(float(x * (1 - t) + y * t) for x, y in zip(A[k], C[k]))
        cw._exact_bones.add(b)



SHINE_K = 12.5                                                       # 光芒平时缩成一点藏在脑袋里，亮起来时放大这么多倍


def _bump(f, a, b, c, d):
    """a→b 升上去，b→c 停住，c→d 落下来"""
    g = lambda x: x * x * (3 - 2 * x)
    if f <= a or f >= d: return 0.
    if f < b: return g((f - a) / (b - a))
    if f > c: return g((d - f) / (d - c))
    return 1.


def _world_axis_angle(info, bone, q):
    from mathutils import Quaternion
    ax, an = Quaternion(q).to_axis_angle()
    if an > math.pi: an -= 2 * math.pi
    return info._inv3[bone].transposed() @ ax, an


def mane_follow(cw, amt=.55, lag=3):
    """鬃毛慢半拍：头往哪边转，四撮鬃毛就往回拖一点；脑袋停了它再跟上来"""
    from mathutils import Quaternion
    hd = cw._data.get('head')
    if not hd: return
    n = cw.span; q = [Quaternion(hd[f]['q']) if f in hd else Quaternion() for f in range(1, n + 2)]
    for f in range(1, n + 2):
        i = f - 1; j = i - lag
        if j < 0: j = j % n if cw.loop else 0
        d = q[i].inverted() @ q[j]
        ax, an = _world_axis_angle(cw.info, 'head', d)
        an = max(-.16, min(.16, an * amt))
        for b in ('crest1', 'crest2', 'crest3', 'crest4'):
            r = cw._slot(b, f)
            if r is not None and abs(an) > 1e-4:
                r['q'] = tuple(Quaternion((cw.info._inv3[b] @ ax).normalized(), an) @ Quaternion(r['q']))


def mane_breathe(cw, k=1., cyc=1):
    """鬃毛自己也在动：一起一伏，像泡在水里"""
    n = cw.span
    for f in range(1, n + 2):
        t = 2 * math.pi * cyc * (f - 1) / n
        cw.set(f, 'crest1', rot=[((1, 0, 0), math.radians(2.0 * k * math.sin(t - .3)))])
        for b, sd in (('crest2', 1), ('crest3', -1)):
            cw.set(f, b, rot=[((0, 1, 0), math.radians(sd * 2.6 * k * math.sin(t - .9))), ((0, 0, 1), math.radians(sd * 1.6 * k * math.sin(t - 1.5)))])
        cw.set(f, 'crest4', rot=[((1, 0, 0), math.radians(3.0 * k * math.sin(t - 1.6)))])


def halo_move(cw, hc, up=None, big=None, bob=.010, cyc=1, pitch=None):
    """光环稳稳浮着：只轻轻起伏，不往鬃毛里钻；up / big 每帧抬高多少、放大多少"""
    n = cw.span
    cw._data.pop('prop.halo', None)
    for f in range(1, n + 2):
        t = 2 * math.pi * cyc * (f - 1) / n; e = 1. if cw.loop else math.sin(math.pi * (f - 1) / n)
        cw.set(f, 'prop.halo', loc=(0, 0, .004 * e + bob * e * math.sin(t) + (up(f) if up else 0.)),
               rot=[((1, 0, 0), math.radians(pitch(f) if pitch else 0.))], scale=1. + (big(f) if big else 0.))


def shine(cw, hc, s0, show, up=0.):
    """光芒：show(f) = 0 藏着，1 全亮"""
    cw._data.pop('prop.shine', None)
    d = np.asarray(hc) - np.asarray(s0)
    for f in range(1, cw.span + 2):
        k = show(f)
        cw.set(f, 'prop.shine', loc=tuple(d * min(1., k * 6) + V3(0, 0, up) * k), scale=1. + (SHINE_K - 1.) * k)
    cw._exact_bones.add('prop.shine')


def acts(hc, s0):
    """默认动作的小改动 + 他自己的动作：游水、说话、听人说话、得意"""
    from kit.anim import _ClipWriter
    from kit.motion import add_turn
    from mathutils import Quaternion
    X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)

    def damp(cw, bone, k):
        one = Quaternion((1, 0, 0, 0))
        for r in cw._data.get(bone, {}).values(): r['q'] = tuple(one.slerp(Quaternion(r['q']), k))

    def turn(a, f, b, x=0, y=0, z=0, **kw):
        a.set(f, b, rot=[(X, math.radians(x)), (Y, math.radians(y)), (Z, math.radians(z))], **kw)

    def rest(a, k=1., cyc=2):
        """站着说话、听话时的底子：慢慢喘气，尾巴轻轻扫"""
        n = a.span
        for f in range(1, n + 2):
            t = 2 * math.pi * (f - 1) / n
            turn(a, f, 'body', .7 * k * math.sin(cyc * t - .4), .8 * k * math.sin(t), squash=1 + .014 * k * math.sin(cyc * t))
            turn(a, f, 'spine2', .8 * k * math.sin(cyc * t - .7))
            turn(a, f, 'tail1', 1.5 * k * math.sin(t), 0, 5 * k * math.sin(t))
            turn(a, f, 'tail2', 0, 0, 6 * k * math.sin(t - .8))
            turn(a, f, 'tail3', 0, 3 * k * math.sin(t - 1.2), 7 * k * math.sin(t - 1.5))
        mane_breathe(a, .8 * k)

    def fn(cw):
        nm, n = cw.name, cw.span
        if nm in ('swim', 'talk', 'listen', 'proud'):
            thrift(cw); return
        F = range(1, n + 2)
        # 跑和放招：仰头少一点、尾巴少往前甩，浪花球始终留在身后
        for b, amt in (('tail1', {'run': .3, 'cast': .3, 'attack': .5, 'happy': .4, 'faint': .5}), ('head', {'run': .7, 'cast': .45, 'happy': .5})):
            if nm in amt: damp(cw, b, amt[nm])
        if nm == 'idle':
            cw._data.pop('jaw', None)                                 # 平时闭着嘴
            mane_breathe(cw, 1., 1)
        if nm == 'faint':                                             # 倒下时光环先缩没
            cw._data.pop('prop.shine', None); cw._data.pop('prop.halo', None)
            d = np.asarray(s0) - np.asarray(hc)
            for f in F:                                               # 原地缩到只剩一点，再落进脑袋里：不从鬃毛里穿过去，半空也不剩小黑点
                k = float(smoothstep(.12, .42, (f - 1) / n))
                cw.set(f, 'prop.halo', loc=tuple(d * float(smoothstep(.86, 1., k))), scale=max(1e-3, 1 - k))
        else:
            pk = (lambda f: _bump(f, 1, n * .35, n * .72, n + 1)) if nm == 'cast' else None
            if nm not in ('idle', 'cast'): cw._data.pop('prop.halo', None)
            else: halo_move(cw, hc, up=(lambda f: .045 * pk(f)) if pk else None, big=(lambda f: .12 * pk(f)) if pk else None, pitch=(lambda f: 15 * pk(f)) if pk else None, cyc=1 if nm in ('idle', 'walk', 'run') else 2)
            if pk: shine(cw, hc, s0, lambda f: _bump(f, n * .30, n * .46, n * .66, n * .84), .045)
            else: cw._data.pop('prop.shine', None)
        mane_follow(cw, .55 if nm != 'idle' else .8)
        thrift(cw)
        if nm != 'happy': return

        # ---- 游水：身子沉下去放平，头抬着；前腿轮流往前伸再往下划，后腿拖在后面打水，尾巴左右扫 ----
        a = _ClipWriter(cw.info, 'swim', 30, loop=True)
        for f in range(1, 32):
            t = (f - 1) * 2 * math.pi / 30
            a.set(f, 'root', loc=(0, 0, -.085 + .014 * math.sin(2 * t)))
            turn(a, f, 'body', -5 + 1.5 * math.sin(2 * t), 3 * math.sin(t))
            turn(a, f, 'head', 3 - 2 * math.sin(2 * t - .6), 0, -2 * math.sin(t))
            turn(a, f, 'tail1', 20 + 4 * math.sin(2 * t), 0, 6 + 10 * math.sin(t - .4))      # 尾巴抬在水面上、偏到外侧，不许扫进后腿里（逐帧量过，胯以下一处都不碰）
            turn(a, f, 'tail2', 0, 0, 14 * math.sin(t - 1.2)); turn(a, f, 'tail3', 0, 0, 12 * math.sin(t - 2.))
            for i, sd in enumerate('lr'):
                q = t + i * math.pi
                turn(a, f, 'leg.f' + sd, -46 + 30 * math.sin(q)); turn(a, f, 'toe.f' + sd, 24 - 22 * math.cos(q))
                turn(a, f, 'leg.b' + sd, 27 + 13 * math.sin(2 * t + i * math.pi)); turn(a, f, 'toe.b' + sd, 30)
        mane_breathe(a, 1.6); mane_follow(a, .8); a.commit()

        # ---- 说话（循环 2 秒）：下巴一张一合，长短不一；头跟着字句轻轻点、轻轻转 ----
        a = _ClipWriter(cw.info, 'talk', 60, loop=True); rest(a)
        jaw = lambda f: 13 * _bump(f, 2, 6, 7, 12) + 8 * _bump(f, 11, 14, 15, 19) + 16 * _bump(f, 20, 25, 27, 33) + 7 * _bump(f, 32, 35, 36, 40) + 12 * _bump(f, 40, 45, 46, 53)
        for f in range(1, 62):
            t = 2 * math.pi * (f - 1) / 60; j = jaw(f)
            turn(a, f, 'jaw', j)
            turn(a, f, 'head', 1.6 * math.sin(2 * t - .5) - .16 * j, 2.4 * math.sin(t + .7), 4.2 * math.sin(t))
            turn(a, f, 'neck', .8 * math.sin(2 * t))
            for b, sd in (('ear.L', 1), ('ear.R', -1)):
                turn(a, f, b, 3 * _bump(f, 20, 26, 30, 38), sd * 2 * math.sin(t))
        for b in ('lid.L', 'lid.R'): a.overlay_span(b, [(54, 56)])
        mane_follow(a, .9); a.commit()

        # ---- 听人说话（循环 2 秒）：歪着头不动，耳朵朝前，只有呼吸和尾巴尖 ----
        a = _ClipWriter(cw.info, 'listen', 60, loop=True); rest(a, .6)
        for f in range(1, 62):
            t = 2 * math.pi * (f - 1) / 60
            turn(a, f, 'head', 3.0 + .6 * math.sin(2 * t - .6), 12.5 + .7 * math.sin(t), -5)
            turn(a, f, 'neck', 3.5, 2)
            for b, sd in (('ear.L', 1), ('ear.R', -1)):
                turn(a, f, b, 13, -sd * 7, -sd * 10)
        for b in ('lid.L', 'lid.R'): a.overlay_span(b, [(38, 40)])
        mane_follow(a, .8); a.commit()

        # ---- 得意（一次 1.5 秒）：挺胸昂头，鬃毛一抖撑开，光环升起来放光，再慢慢放下 ----
        a = _ClipWriter(cw.info, 'proud', 45, loop=False)
        for f in range(1, 47):
            e = _bump(f, 1, 13, 31, 46); o = math.sin(math.pi * min(1., (f - 1) / 9.)) if f < 10 else 0.
            r = _bump(f, 8, 15, 30, 44)
            turn(a, f, 'body', -3.2 * e + 1.5 * o, 0, 0, loc=(0, .010 * e, .010 * e - .008 * o), squash=1 + .035 * e - .02 * o)
            turn(a, f, 'spine2', -5.5 * e)
            turn(a, f, 'head', -11 * e + 5 * o, 0, 5 * r)
            w = math.sin((f - 8) * .9) * _bump(f, 8, 12, 16, 28) * 3.
            turn(a, f, 'crest1', -5 * e + w)
            turn(a, f, 'crest2', 0, 6 * e * -1 + w, 4 * e); turn(a, f, 'crest3', 0, 6 * e - w, -4 * e)
            turn(a, f, 'crest4', 5 * e + w)
            turn(a, f, 'tail1', -9 * e, 0, 5 * math.sin(f * .28) * e); turn(a, f, 'tail2', -6 * e, 0, 7 * math.sin(f * .28 - .8) * e); turn(a, f, 'tail3', 0, 0, 8 * math.sin(f * .28 - 1.5) * e)
            for b, sd in (('ear.L', 1), ('ear.R', -1)): turn(a, f, b, 6 * e, sd * -5 * e)
        # 头往后仰，光环不跟着翻过去，还是平平地浮着
        halo_move(a, hc, up=lambda f: .050 * _bump(f, 4, 15, 31, 46), big=lambda f: .14 * _bump(f, 4, 15, 31, 46), bob=0., pitch=lambda f: 17 * _bump(f, 1, 13, 31, 46))
        shine(a, hc, s0, lambda f: _bump(f, 10, 16, 30, 38), .055)
        a.commit()
    return fn


def rays(hc, hd, s0, R0=.345, n=12):
    """一圈光芒（细长菱形，两面都有），做好以后缩小藏进脑袋"""
    e1 = unit(np.cross(hd, V3(0, 1, 0))); e2 = np.cross(hd, e1); V, F = [], []
    for i in range(n):
        a = 2 * np.pi * (i + .5) / n; d = np.cos(a) * e1 + np.sin(a) * e2; p = np.cross(hd, d)
        r0, r1 = R0, R0 + (.150 if i % 2 else .085); w = .024 if i % 2 else .017
        k = len(V)
        V += [d * r0, d * (r0 * .70 + r1 * .30) + p * w, d * r1, d * (r0 * .70 + r1 * .30) - p * w]
        F += [(k, k + 1, k + 2), (k, k + 2, k + 3), (k, k + 2, k + 1), (k, k + 3, k + 2)]
    return s0 + np.array(V) / SHINE_K, F
