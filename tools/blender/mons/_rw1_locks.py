# 第 1 路返工自己用的鬃毛小工具（抄自泡泡狮的做法）：一绺一绺扫出来的厚发绺，打卷的 curl、带尖的 flick；左右共用贴图，埋住的面去掉
import math
import numpy as np
from kit import *
from kit.base import Part, Skin, catmull, mix, rgb, smoothstep, swap, unit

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




class Locks:
    """几层往后飘的大缕：每缕给几个点和半宽，扁扁的、边上收成尖；朝外的方向按离核心的方向算。spec 记下每缕的上色参数"""
    def __init__(self, core, radii, bone='head'):
        self.k, self.spec, self.bone = Weave(), {}, bone
        self.core, self.radii = V3(*core), V3(*radii)
        self.k.solid.append(lambda P: (np.linalg.norm((P - self.core) / self.radii, axis=1) - 1) * float(self.radii.min()))

    fat, stub = 1., 0.

    def lock(self, name, pts, w, both=False, thick=.45, sides=5, rings=7, n=None, side=None, curl=0., **paint):
        P = np.asarray(pts, float).copy()
        P[-1] += (P[-2] - P[-1]) * self.stub
        w = [q * self.fat for q in w[:-1]] + [w[-1]]
        if curl:                                                             # 尖往上甩一下：尖前面先沉一点，走成浪一样的 S
            a, b = P[-2], P[-1].copy()
            P = np.vstack([P[:-1], a + (b - a) * .62 - (0, 0, curl * .30), b + (0, 0, curl)])
            w = w[:-1] + [w[-2] * .62, w[-1]]
        if n is None: n = unit((P - self.core) / self.radii)
        n = np.asarray(n, float)
        if side is None:
            side = unit(np.cross(P[-1] - P[0], n if n.ndim == 1 else n.mean(0)))
        self.k.flick(name, P, w, n, side, rings=rings, thick=thick, sides=sides, bone=self.bone, both=both, base=self.bone)
        self.spec[self.k.names[name]] = paint

    def ball(self, A=13, B=9, shrink=.97):
        """里面一团底子，补缝"""
        k = self.k
        th = np.linspace(-np.pi, np.pi, A); ph = np.linspace(-np.pi / 2 + .01, np.pi / 2, B)
        V = np.array([[np.sin(t) * np.cos(q), -np.cos(t) * np.cos(q), np.sin(q)] for q in ph for t in th])
        F = np.array([q for i in range(B - 1) for j in range(A - 1) for q in ((i * A + j, i * A + j + 1, i * A + A + j + 1), (i * A + j, i * A + A + j + 1, i * A + A + j))])
        k.names['core'] = len(k.names)
        k._put(self.core + V * self.radii * shrink, unit(V / self.radii), np.full((len(V), 2), .5),
               np.stack([np.tile(th, B) * .2 * np.cos(np.repeat(ph, A)), np.repeat(ph, A) * .25], 1), F, k.names['core'], {self.bone: np.ones(len(V))})
        k.ink.append(np.ones(len(V)))
        return k.names['core']


def streaks(pal, spec):
    """缕子的上色：根上深、往尖上亮一点；朝外那面中间一道深沟、旁边一道亮线；背里那面深。
    spec[编号] 里可以写 fire=(从多远, 到多远)：这一段烧一朵橘黄的火苗；tip=从多远起换尖上的颜色"""
    base, dark, hi = (rgb(pal[k]) for k in ('base', 'dark', 'hi'))

    def layer(ctx, cur):
        out = cur.copy()
        u, a = ctx.uv[:, 0], ctx.uv[:, 1] * 2 * np.pi
        for pid, s in spec.items():
            on = ctx.prim == pid
            if not on.any(): continue
            U, A = u[on], (a[on] + np.pi) % (2 * np.pi) - np.pi                 # A = 0 正朝外
            col = np.repeat(base[None], on.sum(), 0)
            col = mix(col, dark, (1 - smoothstep(.10, .34, U))[:, None] * .9)
            col = mix(col, hi, smoothstep(.62, .92, U)[:, None] * s.get('hi', .7))
            g = s.get('groove', .42)                                            # 沟偏在一边
            col = mix(col, dark, ((1 - smoothstep(.10, .20, np.abs(A - g) + .28 * np.maximum(U - .55, 0))) * smoothstep(.12, .3, U) * (1 - smoothstep(.72, .86, U)))[:, None])
            col = mix(col, hi, ((1 - smoothstep(.08, .18, np.abs(A + .55))) * smoothstep(.3, .45, U) * (1 - smoothstep(.8, .9, U)))[:, None] * .8)
            col = mix(col, dark, smoothstep(1.9, 2.4, np.abs(A))[:, None] * .75)
            if s.get('tip') is not None:
                col = mix(col, rgb(pal['tip']), smoothstep(s['tip'] - .02, s['tip'] + .02, U + .12 * flame(A / (2 * np.pi) * 3))[:, None])
            if s.get('fire'):
                k0, k1 = s['fire']
                t = np.clip((U - k0) / (k1 - k0), 0, 1)
                for col_, k_, short in ((pal['fire'], 1., 1.), (pal['fire_hi'], .48, .66)):
                    # 三条尖火舌：中间那条长还带一点扭，两边两条短
                    inside = np.zeros(len(U), bool)
                    for d, wid, L in ((0, .80, 1.), (-.82, .40, .66), (.86, .38, .74)):
                        e = np.clip(t / (L * short), 0, 1)
                        inside |= (np.abs(A - d * (1 - .45 * e) - .28 * np.sin(e * 5.2)) < wid * k_ * (1 - e) ** .85) & (U > k0) & (t < L * short)
                    col[inside] = rgb(col_)
            out[on] = col
        return out
    return layer


def mass(pal, cen=(0, .675), r0=.225, reach=.085, front=-.17, teeth=11, amp=1.):
    """整团鬃毛按位置上色（跨着一缕一缕连成一片）：脸边往外窜火舌，上面旺、下面没有；外圈一圈比一圈深"""
    base, dark, hi, f1, f2 = (rgb(pal[k]) for k in ('base', 'dark', 'hi', 'fire', 'fire_hi'))

    def layer(ctx, cur):
        P = np.asarray(ctx.pos, float)
        x, y, z = P[:, 0], P[:, 1], P[:, 2] - cen[1]
        r = np.hypot(x - cen[0], z); th = np.arctan2(np.abs(x), z)                  # 0 = 正上
        col = np.repeat(base[None], len(P), 0)
        col = mix(col, hi, smoothstep(.02, -.02, r - .345 - .03 * flame(th * 4.5))[:, None] * .75)
        col = mix(col, dark, smoothstep(.10, .14, y + .13 + .06 * flame(th * 5 + P[:, 2] * 7))[:, None] * .45)
        up = 1 - smoothstep(1.7, 2.3, th)
        ph = (th + 1.3 * np.maximum(r - r0, 0)) * teeth / math.pi                     # 火舌往上拧一点
        lim = r0 + reach * flame(ph + .15) * up * amp
        for c, shrink in ((f1, 0.), (f2, .040)):
            on = (1 - smoothstep(-.004, .004, r - (lim - shrink - (.018 if shrink else 0) * (1 - up)))) * smoothstep(.02, -.02, y - front) * up
            col = mix(col, c, on[:, None])
        col = mix(col, dark, smoothstep(.56, .46, P[:, 2])[:, None] * .7)
        # 每一缕自己的根和沟，淡淡的
        u, a = ctx.uv[:, 0], (ctx.uv[:, 1] * 2 * np.pi) % (2 * np.pi)
        a = (a + np.pi) % (2 * np.pi) - np.pi
        g = (1 - smoothstep(.05, .13, np.abs(a - .45))) * smoothstep(.25, .45, u) * (1 - smoothstep(.75, .9, u))
        col = mix(col, rgb(pal['deep']), (g * .55)[:, None])
        return mix(cur, col, (ctx.prim >= 0).astype(float)[:, None])
    return layer
