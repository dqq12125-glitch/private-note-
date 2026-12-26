# 第 mon-36 批（五只坐骑）返工用的小工具（下划线开头，all.js 不会把它当怪兽）。只给这五只用，别的批次改自己的那份不影响这里：
#   Mane / Fur    一大团圆润的毛当底子，边上一圈胖胖的弯毛尖从里面顺着长出来（照第 38 批的做法抄一份）
#   slashes       贴着皮肤画的斑纹，一头宽一头尖
#   by_height     一整块东西下半截跟身子、上半截跟头
#   lobe          一朵云团（拉长的椭球，外面一弯影子 + 一个小勾）
import math
import numpy as np
from kit.base import F32, Part, Skin, catmull, mirror, rgb, smoothstep, unit
from kit.clay import Clay
from kit.paint import aa_mask

LEAF = (.62, .92, 1., .92, .70, .38, .03)


class Fur:
    def __init__(self, k=.022, drop=(0, 0, -.020)):
        self.c = Clay(k=k); self.base = Clay(k=.06); self.balls = []; self.locks = []; self.drop = np.asarray(drop, float)

    def ball(self, c, r, bone='head', rot=(0, 0, 0), k=.06, name=None, both=False):
        for q in (self.c, self.base):
            q.ell(c, r, rot=rot, bone=bone, k=k, both=both, name=name)
        self.balls.append((c, r))
        if both: self.balls.append((tuple(mirror(c)), r))

    def snap(self, P):
        return self.base.project(np.asarray(P, float), steps=9)

    def lock(self, a, b, w, t, hug=.45, curl=0., bow=0., col=None, shade=None, line=None, geo=True, both=False, bone='head', k=None,
             prof=LEAF, sink=.5, fade=(.10, .42), paint=True, drop=1., ext=.024, sa=1.):
        """a 根（大概在哪就行，会贴到球面上），b 尖（就在这个点上）；w 半宽、t 半厚；hug 前几成贴着球面走；
        curl 往旁边弯多少（长度的几成），bow 中段往外鼓多少；ext 黏土那份的尖多伸出去一点（细尖会被体素和减面吃掉）；sa 影子多浓；col 这一绺的颜色，shade 它底下那道影子"""
        a, b = np.asarray(a, float), np.asarray(b, float)
        u = np.linspace(0, 1, 7)[:, None]
        L = np.linalg.norm(b - a)
        line0 = a + (b - a) * u
        S, N = self.snap(line0)
        g = smoothstep(hug, 1., u)
        P = (S + N * t * .30) * (1 - g) + line0 * g
        side = unit(np.cross(unit(b - a), N))
        P = P + side * curl * L * np.sin(np.pi * u ** .8) + N * bow * L * np.sin(np.pi * u)
        P[0] = P[0] - N[0] * t * (sink + .3)
        T = unit(np.gradient(P, axis=0)); B = unit(np.cross(T, N)); Nn = unit(np.cross(B, T))
        pr = np.interp(u[:, 0], np.linspace(0, 1, len(prof)), prof)
        if geo:
            G = P + unit(b - P[-3]) * ext * smoothstep(.45, 1., u)
            self.c.tube([tuple(p) for p in G], r=[max(.007, t * q ** .7) for q in pr], ry=[max(.008, w * q) for q in pr], bone=bone,
                        up=tuple(N[0]), k=k, both=both, samples=12)
        if paint:
            for s in ((1, -1) if both else (1,)):
                m = np.array([s, 1., 1.])
                Q = catmull(P * m, 15); E = np.diff(Q, axis=0)
                self.locks.append(dict(P=Q, N=unit(catmull(Nn * m, 15)), B=unit(catmull(B * m, 15)), T=unit(np.gradient(Q, axis=0)), E=E,
                                       E2=np.maximum((E * E).sum(1), 1e-12),
                                       W=np.interp(np.linspace(0, 1, 15), np.linspace(0, 1, len(prof)), prof) * w, t=t, col=col, shade=shade, sa=sa,
                                       line=line, fade=fade, drop=drop))
        return self

    @staticmethod
    def _leaf(q, k):
        """点 q 在这一绺的叶子形里吗：(有向距离, 走到几成, 离这一片多厚)"""
        # 先找最近的那个取样点，再在它前后那一小段上量：几十绺毛、几万个像素也只要几秒
        P, N, B, W, T, E, E2 = (k[x] for x in ('P', 'N', 'B', 'W', 'T', 'E', 'E2'))
        n = len(P) - 1
        j = np.argmin((P * P).sum(1)[None] - 2 * (q @ P.T), 1)
        d = q - P[j]
        i = np.clip(np.where(np.einsum('ij,ij->i', d, T[j]) < 0, j - 1, j), 0, n - 1)
        d = q - P[i]
        t = np.clip(np.einsum('ij,ij->i', d, E[i]) / E2[i], 0, 1)
        d -= t[:, None] * E[i]
        uu = (i + t) / n
        rd = np.einsum('ij,ij->i', d, N[i])
        d -= rd[:, None] * N[i]
        return np.linalg.norm(d, axis=1) - (W[i] * (1 - t) + W[i + 1] * t), uu, rd

    def layer(self, soft=.0028, prim=None):
        locks, dr = self.locks, self.drop

        def f(ctx, cur):
            P = ctx.pos.astype(float); out = cur
            for k in locks:
                pad = k['W'].max() + abs(dr[2]) + .012
                near = np.where(np.all((P > k['P'].min(0) - pad) & (P < k['P'].max(0) + pad), 1))[0]
                if len(near) == 0: continue
                q = P[near]
                sd, u, rd = self._leaf(q, k)
                lim = k['t'] + .045
                ok = (np.abs(rd) < lim)
                f0, f1 = k['fade']
                if k['shade'] is not None:
                    s2, u2, r2 = self._leaf(q - dr * k['drop'], k)
                    a = aa_mask(s2 - .002, soft) * (np.abs(r2) < lim + .01) * smoothstep(f0 + .1, f1 + .12, u2) * k['sa']
                    out[near] = out[near] + (rgb(k['shade']) - out[near]) * a[:, None]
                if k['col'] is not None:
                    a = aa_mask(sd, soft) * ok * smoothstep(f0, f1, u)
                    out[near] = out[near] + (rgb(k['col']) - out[near]) * a[:, None]
                if k['line'] is not None:
                    c, w = k['line']
                    a = aa_mask(np.abs(sd) - w, soft * .8) * ok * smoothstep(f1, f1 + .25, u)
                    out[near] = out[near] + (rgb(c) - out[near]) * a[:, None]
            return out
        return f

    def part(self, name, skin, tris, voxel=.009, soft=.55, **kw):
        p = self.c.build(name, skin, tris=tris, voxel=voxel, face=False, **kw)
        return soft_nrm(p, self.balls, soft)


def soft_nrm(part, balls, k=.6):
    """毛的法线借里面那几颗球的：形状还在，光影不再是一块一块的平面"""
    V = np.asarray(part.v, float); acc = np.zeros_like(V); tot = np.zeros(len(V))
    for c, r in balls:
        q = (V - np.asarray(c, float)) / np.asarray(r, float)
        d = np.linalg.norm(q, axis=1)
        w = np.exp(-6. * np.maximum(d - 1, -.6))
        acc += unit(q / np.asarray(r, float) + 1e-12) * w[:, None]; tot += w
    part.n = unit((1 - k) * np.asarray(part.n, float) + k * unit(acc + 1e-12))
    return part


WEDGE = (1., .97, .86, .66, .38, .03)
LENS = (.05, .62, .95, 1., .80, .45, .04)


def slashes(clay, col, items, both=True, soft=.0026, depth=.030, prim=None):
    """贴着皮肤画的斑纹：items = [(点列, 半宽[, 粗细变化])]，点先贴到黏土面上；粗细默认从头到尾收成一个尖（WEDGE）"""
    ks = []
    for it in items:
        pts, w = it[0], it[1]; prof = it[2] if len(it) > 2 else WEDGE
        P = catmull(np.asarray(pts, float), 17)
        P, N = clay.project(P, steps=9); P = P.astype(float); N = unit(N)
        for s in ((1, -1) if both else (1,)):
            m = np.array([s, 1., 1.]); Q = P * m; M = N * m
            E = np.diff(Q, axis=0); T = unit(np.gradient(Q, axis=0))
            ks.append(dict(P=Q, N=M, B=unit(np.cross(T, M)), T=T, E=E, E2=np.maximum((E * E).sum(1), 1e-12),
                           W=np.interp(np.linspace(0, 1, 17), np.linspace(0, 1, len(prof)), prof) * w))

    def f(ctx, cur):
        P = ctx.pos.astype(float); best = np.full(len(P), 1.)
        for k in ks:
            pad = k['W'].max() + .012
            near = np.where(np.all((P > k['P'].min(0) - pad) & (P < k['P'].max(0) + pad), 1))[0]
            if len(near) == 0: continue
            sd, u, rd = Fur._leaf(P[near], k)
            best[near] = np.minimum(best[near], np.where(np.abs(rd) < depth, sd, 1.))
        a = aa_mask(best, soft)
        if prim is not None: a = a * np.isin(ctx.prim, list(prim))
        return cur + (rgb(col) - cur) * a[:, None]
    return f


FAT = (.80, 1., 1., .92, .74, .42, 0.)                      # 一个毛尖从根到尖的宽窄


class Mane(Fur):
    def __init__(self, k=.05, drop=(0, 0, -.020)):
        super().__init__(k=k, drop=drop)
        self.V, self.F, self.N, self.L, self.P_, self.UV, self.info, self.flat = [], [], [], [], [], [], [], []
        self.nv = 0

    def leaf(self, pts, w, t=.036, hug=.45, both=False, prof=FAT, n=7, low=None, shade=.0, cup=.18, face=None, line=1., tone=0, sink=.55, only=0):
        """pts 根 → 尖（两三个点，前 hug 成贴着毛团走）；w 半宽、t 半厚；low 哪一边是背光面（方向，默认朝下）；shade 背光那一弯多宽（0 没有）；
        face 尖上那一段的正面朝哪（不写就顺着毛团）；tone 这一绺用第几个颜色；only 1 / -1 只要那一边"""
        P0 = np.asarray(pts, float); u = np.linspace(0, 1, n)[:, None]
        line0 = catmull(P0, n)
        S, N = self.snap(line0); N = unit(np.asarray(N, float)); S = np.asarray(S, float)
        g = smoothstep(hug, 1., u)
        pr = np.interp(u[:, 0], np.linspace(0, 1, len(prof)), prof)
        P = S * (1 - g) + line0 * g
        P = P + N * t * (-sink + (sink + .12) * smoothstep(.0, hug + .1, u))     # 根沉在毛团里，走出来的时候刚好浮到面上
        T = unit(np.gradient(P, axis=0))
        if face is not None: N = unit(N * (1 - g) + unit(np.asarray(face, float)) * g)
        N = unit(N - T * np.einsum('ij,ij->i', N, T)[:, None]); B = np.cross(T, N)
        W = (w * pr)[:, None]; H = (t * np.maximum(pr, .0) ** .8)[:, None]
        d = np.array([0, 0, -1.]) if low is None else unit(np.asarray(low, float))
        sg = np.sign(np.einsum('ij,j->i', B, d).mean()) or 1.
        L_ = P - B * W - N * W * cup; R_ = P + B * W - N * W * cup; Tp = P + N * H
        own = smoothstep(.15, .60, u)                                              # 根上的法线用毛团的，走到尖才是自己的
        S0N = np.asarray(self.snap(P)[1], float)
        nl = unit(S0N * (1 - own) + (N * .50 - B * .87) * own); nr = unit(S0N * (1 - own) + (N * .50 + B * .87) * own)
        nt = unit(S0N * (1 - own * .7) + N * own * .7)
        bl, br = unit(-N * .55 - B * .85), unit(-N * .55 + B * .85)
        ln = (line * smoothstep(.20, .55, u))[:, 0]
        arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        V, Nn, Ln, F, UV, FL = [], [], [], [], [], []
        # 上面三条线、底下两条线，各摊平成一条：贴图不用再剪
        for i in range(n - 1):
            V += [L_[i], Tp[i], R_[i]]; Nn += [nl[i], nt[i], nr[i]]; Ln += [ln[i]] * 3; UV += [(u[i, 0], -sg), (u[i, 0], 0.), (u[i, 0], sg)]
            FL += [(arc[i], -W[i, 0] * 1.05), (arc[i], 0.), (arc[i], W[i, 0] * 1.05)]
        t0 = len(V); V.append(P[-1]); Nn.append(unit(T[-1] + N[-1] * .6)); Ln.append(ln[-1]); UV.append((1., 0.)); FL.append((arc[-1], 0.))
        for i in range(n - 2):
            q = i * 3
            for j in (0, 1): F += [[q + j, q + j + 1, q + j + 4], [q + j, q + j + 4, q + j + 3]]
        q = (n - 2) * 3; F += [[q, q + 1, t0], [q + 1, q + 2, t0]]
        k0 = len(V); wm = .5 + W.max()
        for i in range(n - 1):
            V += [L_[i], R_[i]]; Nn += [bl[i], br[i]]; Ln += [ln[i]] * 2; UV += [(u[i, 0], 2.)] * 2
            FL += [(arc[i], wm - W[i, 0]), (arc[i], wm + W[i, 0])]
        t1 = len(V); V.append(P[-1]); Nn.append(unit(T[-1] - N[-1] * .6)); Ln.append(ln[-1]); UV.append((1., 2.)); FL.append((arc[-1], wm))
        for i in range(n - 2):
            q = k0 + i * 2; F += [[q, q + 3, q + 1], [q, q + 2, q + 3]]
        q = k0 + (n - 2) * 2; F += [[q, t1, q + 1]]
        F += [[0, 2, 1]]                                                                                    # 根上那个口子（埋在毛团里）
        V, Nn, F, FL = np.array(V), np.array(Nn), np.array(F), np.array(FL)
        q = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        if np.einsum('ij,ij->i', q[:-1], Nn[F[:-1]].mean(1)).sum() < 0: F = F[:, ::-1]
        sides = ((1, -1) if both else ((only,) if only else (1,)))
        for s in sides:
            m = np.array([s, 1., 1.]); f = F if s > 0 else F[:, ::-1]
            self.V.append(V * m); self.N.append(Nn * m); self.L.append(np.array(Ln)); self.F.append(f + self.nv); self.UV.append(np.array(UV)); self.flat.append(FL + (len(self.info) * 1., 0))
            self.P_.append(np.full(len(V), len(self.info))); self.nv += len(V)
            self.info.append(dict(P=P * m, B=B * m * sg, N=N * m, W=W[:, 0], shade=shade, tone=tone, tip=P[-1] * m))
        return self

    def tones(self, cols, shade, soft=.0030, lift=None):
        """毛尖自己的颜色：第几个调子，背光的那一弯，靠根慢慢化进毛团的颜色里（ctx.prim = 第几绺）"""
        info = self.info

        def f(ctx, cur):
            P = ctx.pos.astype(float); out = cur
            for i, k in enumerate(info):
                j = np.where(ctx.prim == i)[0]
                if len(j) == 0: continue
                q = P[j]; Q = catmull(np.column_stack([k['P'], k['B'], k['W']]), 25); C, B, W = Q[:, :3], unit(Q[:, 3:6]), np.maximum(Q[:, 6], 1e-4)
                D = ((q[:, None] - C[None]) ** 2).sum(2); a = D.argmin(1); u = a / 24.
                s = np.einsum('ij,ij->i', q - C[a], B[a])                       # 往背光那一边走了多少（米）
                g = smoothstep(.22, .50, u)
                col = out[j]
                if cols[k['tone']] is not None: col = col + (rgb(cols[k['tone']]) - col) * g[:, None]
                if k['shade'] > 0:
                    e = W[a] * (1 - 2 * k['shade'] * np.sin(np.pi * np.clip((u - .15) / .85, 0, 1)) ** .7)   # 一弯：根和尖细，中间宽
                    col = col + (rgb(shade) - col) * (aa_mask(e - s, soft) * smoothstep(.16, .30, u))[:, None]
                out = out.copy() if out is cur else out
                out[j] = col
            return out
        return f

    def parts(self, name, skin, tris, leaf_layers=(), voxel=.012, soft=.35, bone='head', lines=.9):
        """→ [毛团, 毛尖]。毛团只有几颗球揉成的大形；毛尖合成一块"""
        core = self.base.build(name, skin, tris=tris, voxel=voxel, face=False); core.line = lines
        sk = Skin(skin.base, *skin.layers, *leaf_layers, shade=skin.shade); sk.ao = getattr(skin, 'ao', 1.)
        lv = Part(name + '_tips', np.vstack(self.V), np.vstack(self.F), skin=sk, bone=bone, n=unit(np.vstack(self.N)), prim=np.concatenate(self.P_).astype(int),
                  uv=np.vstack(self.UV), line=np.concatenate(self.L), keep=True)
        lv._flat = np.vstack(self.flat)
        print('mane', name, 'core', len(core.f), 'tips', len(lv.f), 'leaves', len(self.info))
        return [core, lv]


def zig(xs, amp, n, phase=0.):
    """一排毛尖的锯齿：-1..1 的三角波（一边长一边短，像顺着风的毛）"""
    q = np.mod(xs * n + phase, 1); return amp * np.where(q < .7, q / .7, (1 - q) / .3)


def by_height(part, low, high, z0, z1):
    """z0 以下跟骨头 low，z1 以上跟 high，中间慢慢过渡（鬃毛从头一直垂到胸前，低头时胸前那一截不许戳进身子）"""
    f = smoothstep(z0, z1, np.asarray(part.v, float)[:, 2]).astype(np.float32)
    part.bone = None; part.w = {high: f, low: 1 - f}
    return part


# ---------- 云团鬃毛：一朵一朵拉长的椭球，互相压着；每朵自己有描边，中间不用再画沟 ----------

def lobe_mesh(c, r, M, nu=12, nv=7):
    """一朵的面：极点朝里外（局部 Z = 朝外），面数直接定。返回点、单位球上的坐标、法线、面"""
    c, r, M = np.asarray(c, float), np.asarray(r, float), np.asarray(M, float)
    S = [(0, 0, -1.)]
    for j in range(1, nv):
        b = -math.pi / 2 + math.pi * j / nv
        for i in range(nu):
            a = 2 * math.pi * (i + (j % 2) * .5) / nu
            S.append((math.cos(b) * math.cos(a), math.cos(b) * math.sin(a), math.sin(b)))
    S.append((0, 0, 1.)); S = np.array(S); k = lambda i, j: 1 + (j - 1) * nu + i % nu; F = []
    F += [[0, k(i + 1, 1), k(i, 1)] for i in range(nu)]
    for j in range(1, nv - 1):
        o = j % 2
        for i in range(nu):
            a, b, d, e = k(i, j), k(i + 1, j), k(i, j + 1), k(i + 1, j + 1)
            F += [[a, b, e], [a, e, d]] if o == 0 else [[a, b, d], [b, e, d]]
            if o: F[-1] = [b, e, d]
    F += [[k(i, nv - 1), k(i + 1, nv - 1), len(S) - 1] for i in range(nu)]
    return c + (S * r) @ M.T, S, unit((S / r) @ M.T), np.array(F)


class Lobes:
    """一堆云团：add(中心, 半径, 朝外的方向, 颜色编号, …)，最后 part() 合成一块；埋在别的云团（和 solid 里的椭球）里的三角形去掉"""
    def __init__(self):
        self.items, self.solid = [], []

    def add(self, c, r, face, low=None, nu=11, nv=7, both=True, **style):
        """face 正面朝哪（画勾的那一面），low 暗的一弯朝哪（默认朝下偏外）"""
        c = np.asarray(c, float); z = unit(np.asarray(face, float)); y = np.array([0, 0, 1.]); y = unit(y - z * (y @ z)); x = np.cross(y, z)
        for s in ((1, -1) if both else (1,)):
            m = np.array([s, 1, 1.]); M = np.stack([x, y, z], 1)
            self.items.append(dict(c=c * m, r=np.asarray(r, float), M=M, s=s, nu=nu, nv=nv, **style))
        return self

    def world(self, it, S):
        """局部单位球方向 → 世界里的点（镜像那边一起翻）"""
        c = it['c'] * (it['s'], 1, 1)
        return (c + (np.asarray(S, float) * it['r']) @ it['M'].T) * (it['s'], 1, 1)

    def inside(self, P, skip, k=.985):
        hit = np.zeros(len(P), bool)
        for i, it in enumerate(self.items):
            if i == skip: continue
            q = ((P * (it['s'], 1, 1) - it['c'] * (it['s'], 1, 1)) @ it['M']) / it['r']
            hit |= (q * q).sum(1) < k * k
        for c, r in self.solid:
            hit |= (((P - np.asarray(c, float)) / np.asarray(r, float)) ** 2).sum(1) < k * k
        return hit

    def part(self, name, skin, bone):
        V, N, F, PR, n0, a = [], [], [], [], 0, 0
        for i, it in enumerate(self.items):
            v, S, n, f = lobe_mesh(it['c'] * (it['s'], 1, 1), it['r'], it['M'], it['nu'], it['nv'])
            m = np.array([it['s'], 1, 1.])
            if it['s'] < 0: f = f[:, ::-1]
            v, n = v * m, n * m; W = np.array([(1, 0, 0), (0, 1, 0), (0, 0, 1), (.5, .5, 0), (0, .5, .5), (.5, 0, .5), (.34, .33, .33)])
            P = np.einsum('kj,njd->nkd', W, v[f]); hid = self.inside(P.reshape(-1, 3), i).reshape(len(f), -1).all(1)
            a += len(f); f = f[~hid]; use = np.unique(f); at = np.full(len(v), -1); at[use] = np.arange(len(use))
            V.append(v[use]); N.append(n[use]); F.append(at[f] + n0); PR.append(np.full(len(use), i)); n0 += len(use)
        F = np.concatenate(F); print('LOBES mane', name, a, '->', len(F))
        return Part(name, np.vstack(V), F, skin=skin, bone=bone, n=np.vstack(N), prim=np.concatenate(PR), uv=np.zeros((n0, 2)), keep=True)

    def paint(self, pal):
        """上色：底色 / 第二个颜色从一边漫过来 / 下沿一弯暗的 / 上沿一弯亮的 / 一个小勾"""
        items = self.items

        def f(ctx, cur):
            P = ctx.pos.astype(float); out = cur.copy()
            for i, it in enumerate(items):
                on = np.where(np.asarray(ctx.prim) == i)[0]
                if len(on) == 0: continue
                m = np.array([it['s'], 1, 1.]); q = unit(((P[on] * m - it['c'] * m) @ it['M']) / it['r'])     # 单位球上的方向：x 横、y 上、z 朝外
                x, y, z = q.T; R_ = float(it['r'].mean()); aa = lambda sd: aa_mask(sd * R_, .0022)[:, None]
                g = it.get('g', 0); base, dk, lt, ln = pal[g]
                col = np.repeat(rgb(base)[None], len(on), 0).astype(float)
                if it.get('mix') is not None:                                                                # 第二个颜色：(哪个方向, 漫到哪, 火苗多深)
                    d, t, w = it['mix']; b2, dk2, lt2, _ = pal[1 - g]; d = unit(np.asarray(d, float))
                    side = np.cross(d, (0, 0, 1.)); side = unit(side) if np.linalg.norm(side) > .1 else np.array([1., 0, 0])
                    e = (q @ d) - t + w * np.sin((q @ side) * 5.2 + .6)
                    k = aa(-e); col = col + (rgb(b2) - col) * k; dark = rgb(dk) + (rgb(dk2) - rgb(dk)) * k; light = rgb(lt) + (rgb(lt2) - rgb(lt)) * k
                else: dark, light = rgb(dk), rgb(lt)
                lo = unit(np.asarray(it.get('low', (.45, -.85, .1)), float)); off = q + .34 * lo                 # 一弯：偏心的圆外面那一牙
                col = col + (dark - col) * aa(it.get('cres', 1.175) - np.linalg.norm(off, axis=1))
                hi = unit(np.asarray(it.get('hi', (-.25, .92, .25)), float)); h = q @ hi
                col = col + (light - col) * aa(np.maximum(np.abs(np.linalg.norm(q + .30 * hi, axis=1) - 1.262) - .022, .80 - h)) * .9
                if it.get('hook') is not None:                                                               # 小勾：(在哪, 多大, 从几度绕起, 绕几圈, 往哪边绕)
                    h0, rr, a0, tn, hd = it['hook']; h0 = unit(np.asarray(h0, float)); e1 = unit(np.cross((0, 1., 0), h0)); e2 = np.cross(h0, e1)
                    u, v, w_ = q @ e1, q @ e2, q @ h0; T = np.linspace(0, 1, 26); A = math.radians(a0) + hd * T * tn * 2 * math.pi; ro = rr * (1 - .52 * T)
                    C = np.stack([np.cos(A) * ro, np.sin(A) * ro], 1); D = np.sqrt((u[:, None] - C[:, 0]) ** 2 + (v[:, None] - C[:, 1]) ** 2); j = D.argmin(1)
                    wd = .072 * np.interp(T[j], [0, .15, .75, 1], [.55, 1, 1, .35]) * (.095 / R_) ** .6
                    col = col + (rgb(ln) - col) * (aa(D.min(1) - wd) * (w_ > .1)[:, None])
                out[on] = col
            return out
        return f


# ---------- 圆边铠甲：超椭球、圆管、鼓起来的多边形甲片，颜色按「面朝哪」从同一张小画里取 ----------
# 画只有四格（2×2），每格是从正前方看一只球的样子：左上沿一弯亮、右下一片暗、边界是硬的。
# 大面朝一个方向，就是一整块颜色；圆边上朝左上的那一圈正好落进亮边 —— 和原画的画法一样，又不占贴图。

def matcap(cols, size=112):
    """cols = 四个 (底色, 亮, 暗, 暗到哪)，返回 2×2 的画（H, W, 4）"""
    t = (np.arange(size) + .5) / size * 2 - 1; u, v = np.meshgrid(t * 1.09, -t * 1.09); r = np.hypot(u, v)
    a = lambda sd: np.clip(.5 - sd * size / 2.18 / 1.2, 0, 1)[..., None]
    out = []
    for base, hi, lo, k in cols:
        d = -.42 * u + .91 * v; c = np.broadcast_to(rgb(base), (size, size, 3)).astype(float)
        c = c + (rgb(lo) - c) * a(d + k + .10 * np.sin(u * 3))
        c = c + (rgb(lo) * .80 - c) * a(d + k + .48) * .6
        c = c + (rgb(hi) - c) * a(np.maximum(.80 - r, .56 - d))
        q = np.full((size, size, 4), 255, np.uint8); q[..., :3] = np.clip(c * 255 if c.max() <= 1.001 else c, 0, 255).round().astype(np.uint8); out.append(q)
    return np.concatenate([np.concatenate(out[:2], 1), np.concatenate(out[2:4], 1)], 0)


class Armor:
    """把一堆铠甲件收成一个零件：ball 超椭球、tube 圆管、plate 鼓起来的多边形；每件整块跟一根骨头。
    埋在同一根骨头的别的件里的三角形去掉"""
    F_ = unit(np.array((.22, -.93, .22)))

    def __init__(self, cells):
        self.cells = list(cells); self.items = []; self.vol = []

    def _put(self, bone, cell, V, F, N, both, vol=None):
        V, N, F = np.asarray(V, float), np.asarray(N, float), np.asarray(F, int)
        self.items.append((bone, cell, V, F, N, len(self.vol)))
        self.vol.append((bone, vol))
        if both:
            m = np.array([-1., 1, 1]); sw = lambda b: b[:-1] + 'R' if b.endswith('L') else b
            self.items.append((sw(bone), cell, V * m, F[:, ::-1], N * m, len(self.vol)))
            self.vol.append((sw(bone), None if vol is None else (lambda P, g=vol: g(P * m))))

    def ball(self, bone, cell, c, r, rot=(0, 0, 0), e=.8, nu=10, nv=6, both=True, bend=None):
        """bend(P) 做完以后再捏一下形状（局部坐标，单位球大小）"""
        from mons._mon36 import blob, rot_m
        p = blob('_', (0, 0, 0), (1, 1, 1), None, e=e, nu=nu, nv=nv); q = p.v if bend is None else bend(p.v.copy())
        F = np.array([t for f in p.f for t in ([f] if len(f) == 3 else [[f[0], f[1], f[2]], [f[0], f[2], f[3]]])]); M = rot_m(rot); r = np.asarray(r, float); c = np.asarray(c, float)
        V = c + (q * r) @ M.T; N = unit((p.n / r) @ M.T) if bend is None else self._nrm(V, F)
        self._put(bone, cell, V, F, N, both, None if bend is not None else (lambda P: (np.abs(((P - c) @ M) / r) ** (2 / e)).sum(1)))

    @staticmethod
    def _nrm(V, F):
        cr = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V)
        for i in range(3): np.add.at(N, F[:, i], cr)
        return unit(N)

    def tube(self, bone, cell, pts, r, segs=6, samples=8, both=True, cap=.4, up=(0, 0, 1)):
        from mons._mon36 import tube
        p = tube('_', pts, r, None, segs=segs, samples=samples, cap=cap, up=up)
        F = np.array([t for f in p.f for t in ([f] if len(f) == 3 else [[f[0], f[1], f[2]], [f[0], f[2], f[3]]])])
        N = np.asarray(p.n, float) if p.n is not None else self._nrm(p.v, F)
        self._put(bone, cell, p.v, F, N, both)

    def plate(self, bone, cell, P, N, lift=.02, inset=.22, sink=.03, both=False, crown=.6):
        """贴着曲面的一块多边形甲片：P 一圈角点、N 那里的朝外方向。边沿往下埋一点、往里斜上来一圈、中间微微鼓"""
        P, N = np.asarray(P, float), unit(np.asarray(N, float)); n = len(P); c = P.mean(0); nc = unit(N.mean(0))
        b = P - N * sink; d = P + (c - P) * inset + N * lift * 1.25; e = c + nc * lift * (1.25 + crown)
        V = np.vstack([b, d, e[None]]); k = lambda j, i: j * n + i % n
        F = []
        for i in range(n):
            F += [[k(0, i), k(0, i + 1), k(1, i + 1)], [k(0, i), k(1, i + 1), k(1, i)]] + ([[k(1, i), k(1, i + 1), 2 * n]] if crown > 0 else [])
        if crown <= 0: F += [[k(1, 0), k(1, i), k(1, i + 1)] for i in range(1, n - 1)]
        F = np.array(F)
        if np.sum(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]) @ nc) < 0: F = F[:, ::-1]
        out = unit(P - c); NN = np.vstack([unit(out * .85 + N * .5), unit(N * 1.0 + out * .16), nc[None]])
        self._put(bone, cell, V, F, NN, both)

    def part(self, name, img, line=1., extra=()):
        """extra = [(骨头, f(P)→小于 1 算在里面), …]：别的零件的实心部分，也拿来去掉看不见的面"""
        Fr = self.F_; Rt = unit(np.cross((0, 0, 1.), -Fr)); Up = np.cross(-Fr, Rt) * -1.; Up = Up * np.sign(Up[2])
        Rt = Rt * np.sign(Rt[0]); V, N, F, UV, B, n0, a = [], [], [], [], [], 0, 0
        W = np.array([(1, 0, 0), (0, 1, 0), (0, 0, 1), (.5, .5, 0), (0, .5, .5), (.5, 0, .5), (.34, .33, .33)])
        for bone, cell, v, f, n, me in self.items:
            P = np.einsum('kj,njd->nkd', W, v[f]).reshape(-1, 3); hid = np.zeros(len(P), bool)
            for i, (b, g) in enumerate(self.vol):
                if i != me and b == bone and g is not None: hid |= g(P) < .965
            for b, g in extra:
                if b == bone: hid |= g(P) < .965
            keep = ~hid.reshape(len(f), -1).all(1); a += len(f); f = f[keep]
            if not len(f): continue
            use = np.unique(f); at = np.full(len(v), -1); at[use] = np.arange(len(use))
            k = self.cells.index(cell); u = np.stack([(k % 2 + .5 + n[use] @ Rt * .455) / 2, 1 - (k // 2 + .5 - n[use] @ Up * .455) / 2], 1)
            V.append(v[use]); N.append(n[use]); F.append(at[f] + n0); UV.append(u); B += [bone] * len(use); n0 += len(use)
        F = np.concatenate(F); V = np.vstack(V); B = np.array(B); print('ARMOR mane', name, a, '->', len(F))
        p = Part(name, V, F, skin=Skin('#18a5aa'), n=np.vstack(N), uv=np.zeros((len(V), 2)), img=img, img_uv=np.vstack(UV), line=line, keep=True)
        p.bone = None; p.w = {b: (B == b).astype(np.float32) for b in np.unique(B)}
        return p


def soft_part(name, solids, col, hi, lo, bone='body', both=False, light=(-.40, -.55, .73), size=.03, line=1.):
    """小爪子、小牙：每块凸包的角点只留一份、法线圆滑（flat_part 一面一套点，十几个小爪子就多出两百个点）；
    颜色按点的朝向从暗到亮取一条小色带"""
    from kit.rock import _join
    from kit.base import Part, swap
    L = unit(np.asarray(light, float)); T = np.linspace(0, 1, 16)[:, None]
    ramp = np.where(T < .5, rgb(lo) + (rgb(col) - rgb(lo)) * T * 2, rgb(col) + (rgb(hi) - rgb(col)) * (T * 2 - 1))
    img = np.full((8, 16, 4), 255, np.uint8); img[..., :3] = np.clip(ramp * 255, 0, 255).round().astype(np.uint8)[None]
    out = []
    for s, nm, b in ((1., name, bone),) + (((-1., swap(name), swap(bone)),) if both else ()):
        V, F = _join([np.asarray(P, float) * np.array([s, 1., 1.]) for P in solids])
        V, F = np.asarray(V, float), np.asarray(F, int)
        use, inv = np.unique(F, return_inverse=True); V = V[use]; F = np.asarray(inv).reshape(-1, 3)
        N = np.zeros_like(V); fn_ = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        for k in range(3): np.add.at(N, F[:, k], fn_)
        N = unit(N); t = np.clip(.5 + .5 * (N @ L), .04, .96)
        p = Part(nm, V, F.tolist(), skin=Skin(col), n=N, uv=np.zeros((len(V), 2)), img=img,
                 img_uv=np.c_[t, .3 + .4 * ((np.arange(len(V)) * .618) % 1)], line=line, keep=True, bone=b)
        out.append(p)
    return out
