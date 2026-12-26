# mon-30 这一批共用的小工具（下划线开头，all.js 不当怪兽）：
#   split_dense(m, 名字, 选面, 高, 低)   把一块黏土按位置拆成两份贴图密度（脸细、后脑勺省），形状和法线一点不动，看不出缝
#   sheet(名字, 轮廓, at, …)            薄片：平面轮廓三角化以后按 at(u, v, 离面多高) 铺到弯面上（布角、花瓣、飘带尾）
#   trim_eyes(m)                       眼睛贴片上全透明的格子去掉（从侧后方看不会露出贴片的背面）
#   slim(cw, 几帧一个)                  动作通道省着用：小动作去掉、所有通道共用一份时间表，省下的体积给贴图
#   ink_line(平面, 点, 宽)               粗细一路变化的描边线（两头细、中间粗），点里第三个数是半宽
import copy
import math
import numpy as np
from kit import *
from kit.base import F32, catmull, mix, rgb, unit
from kit.puff import _polyline_d


def split_dense(m, name, pick, hi=1.6, lo=.7):
    """pick(每个面的中心, 每个面的法线) → 哪些面要细的贴图"""
    i = next(k for k, p in enumerate(m.parts) if p.name == name)
    p = m.parts[i]
    F = [tuple(int(a) for a in q) for q in p.f]
    V, N = np.asarray(p.v), np.asarray(p.n)
    C = np.array([V[list(q)].mean(0) for q in F]); D = unit(np.array([N[list(q)].mean(0) for q in F]))
    on = np.asarray(pick(C, D), bool)
    out = []
    for tag, sel, dn in (('', on, hi), ('.back', ~on, lo)):
        if not sel.any():
            continue
        q = copy.copy(p)
        idx = np.unique(np.concatenate([np.array(F[k]) for k in np.nonzero(sel)[0]]))
        at = np.full(len(V), -1); at[idx] = np.arange(len(idx))
        q.name, q.dense = name + tag, dn
        q.v, q.n = V[idx], N[idx]
        q.f = [[int(at[a]) for a in F[k]] for k in np.nonzero(sel)[0]]
        q.w = None if p.w is None else {b: np.asarray(w)[idx] for b, w in p.w.items()}
        q.uv = None if p.uv is None else np.asarray(p.uv)[idx]
        q.prim = None if p.prim is None else np.asarray(p.prim)[idx]
        if getattr(p, '_ao', None) is not None:
            q._ao = np.asarray(p._ao)[idx]
        for a in ('glow', 'line'):
            g = getattr(p, a)
            if g is not None and np.ndim(g):
                setattr(q, a, np.asarray(g)[idx])
        out.append(q)
    m.parts[i:i + 1] = out
    return out


def trim_eyes(m):
    """眼睛贴片做大了，边上全透明的格子会绕过脸的侧边露出背面：两只眼都透明的那几格成对去掉（两只大小还一样）"""
    from kit.export import _sample_rgba_bilinear
    E = {p.name: p for p in m.parts if p.name in ('eye.L', 'eye.R')}
    w = np.array([(a, b, 1 - a - b) for a in np.linspace(0, 1, 7) for b in np.linspace(0, 1, 7) if a + b <= 1.0001])
    out = []
    for n, p in E.items():
        o = E['eye.R' if n == 'eye.L' else 'eye.L']
        F = np.array([t for q in p.f for t in ([q[0], q[1], q[2]], [q[0], q[2], q[3]])[:len(q) - 2]]); T = w @ np.asarray(p.img_uv, float)[F]        # 每个三角里撒几个点看透明度
        al = lambda q, u, v: np.asarray(_sample_rgba_bilinear(q.img, u.ravel().astype(F32), v.ravel().astype(F32)))[:, 3].reshape(u.shape).max(1)
        a, b = al(p, T[..., 0], T[..., 1]), al(o, 1 - T[..., 0], T[..., 1])
        on = np.maximum(a / max(a.max(), 1e-6), b / max(b.max(), 1e-6)) > .01
        out.append((p, F[on]))
    for p, F in out:
        idx = np.unique(F); at = np.full(len(p.v), -1); at[idx] = np.arange(len(idx))
        k = len(p.v)
        p.f = [[int(at[a]) for a in q] for q in F]
        for key, val in list(vars(p).items()):
            if key not in ('f', 'v', 'img') and isinstance(val, np.ndarray) and val.ndim and len(val) == k:
                setattr(p, key, val[idx])
        if isinstance(p.w, dict): p.w = {b: np.asarray(v)[idx] for b, v in p.w.items()}
        p.v = np.asarray(p.v)[idx]


def sheet(name, poly, at, skin, bone, inner=(), thick=.008, line=.5, uv=None, edge=.6):
    """poly：平面里的轮廓（smooth_poly 过的折线）；at(u, v, h) → 身上的点，h 沿外法线。边上厚度收到 0"""
    from mathutils import Vector
    from mathutils.geometry import delaunay_2d_cdt
    E = np.asarray(poly, float)
    E = E[np.linalg.norm(E - np.roll(E, 1, 0), axis=1) > 1e-4]
    if (E[:, 0] * np.roll(E[:, 1], -1) - np.roll(E[:, 0], -1) * E[:, 1]).sum() < 0:
        E = E[::-1]
    n = len(E)
    P = np.vstack([E, np.asarray(inner, float).reshape(-1, 2)])
    vs, _, tri, _, _, _ = delaunay_2d_cdt([Vector(q) for q in P], [(i, (i + 1) % n) for i in range(n)], [list(range(n))], 1, 1e-6)
    Q, T = [np.array(tuple(v)) for v in vs], []
    for f in tri:
        if max(f) < n:                                          # 三个角都在边上：中间加一个点，正反面才不贴在一起
            Q.append((Q[f[0]] + Q[f[1]] + Q[f[2]]) / 3); c = len(Q) - 1
            T += [(f[0], f[1], c), (f[1], f[2], c), (f[2], f[0], c)]
        else:
            T.append(tuple(f))
    Q = np.array(Q)
    e = np.roll(E, -1, 0) - E
    o = np.stack([e[:, 1], -e[:, 0]], 1); o /= np.linalg.norm(o, axis=1)[:, None] + 1e-9
    o = o + np.roll(o, 1, 0); o /= np.linalg.norm(o, axis=1)[:, None] + 1e-9
    d = 2e-3
    A = np.array([at(u, v, 0.) for u, v in Q]); U = np.array([at(u + d, v, 0.) for u, v in Q]) - A
    W = np.array([at(u, v + d, 0.) for u, v in Q]) - A
    up = np.array([at(u, v, d) for u, v in Q]) - A
    G = unit(np.cross(U, W)); s0 = 1. if (G * up).sum() > 0 else -1.
    G *= s0
    V, N, F, uvs = [], [], [], []
    for side in (1, -1):
        b = len(V)
        for i, (u, v) in enumerate(Q):
            rim = i < n
            V.append(at(u, v, 0. if rim else side * thick / 2))
            nn = G[i] * side
            if rim:
                nn = unit(nn + edge * unit(o[i][0] * unit(U[i]) + o[i][1] * unit(W[i])))
            N.append(nn); uvs.append((u, v))
        for f in T:
            f = [int(k) for k in f]
            F.append([b + k for k in (f if (side > 0) == (s0 > 0) else f[::-1])])
    V, N = np.array(V), np.array(N)
    bad = sum(1 for f in F if np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]) @ N[f].mean(0) < 0)
    if bad > len(F) / 2:
        F = [f[::-1] for f in F]
    p = Part(name, V, F, skin, bone=bone, n=N, line=line)
    p.uv = np.array(uvs) if uv is None else np.array([uv(*q) for q in uvs])
    return p


def ink_line(plane, col, pts, soft=.0016, front=None):
    """plane 是 Puff（只用它的平面坐标）；pts = [(x, y, 半宽), …]"""
    P = np.asarray(pts, float)
    C = catmull(P, len(P) * 5)
    pad = C[:, 2].max() + 3 * soft
    lo, hi = C[:, :2].min(0) - pad, C[:, :2].max(0) + pad

    def f(ctx, cur):
        x, y, _ = plane.local(ctx.pos)
        near = (x > lo[0]) & (x < hi[0]) & (y > lo[1]) & (y < hi[1])     # 只算线附近的像素，快很多
        if front is not None:
            near &= ctx.pos[:, 1] < front
        if not near.any():
            return cur
        d, u = _polyline_d(x[near], y[near], C[:, :2])
        w = np.interp(u * (len(C) - 1), np.arange(len(C)), C[:, 2])
        out = np.array(cur, F32)
        out[near] = mix(out[near], col, aa_mask((d - w).astype(F32), soft)[:, None])
        return out
    return f


def in_poly(plane, poly):
    """平面里一块多边形的有向距离（负的在里面）"""
    from kit.paint import _sd_poly2d
    Q = np.asarray(poly, float)

    def f(ctx):
        x, y, _ = plane.local(ctx.pos)
        return _sd_poly2d(x.astype(F32), y.astype(F32), Q)
    return f


class Shell:
    """一块黏土绕竖轴的外皮，先量成一张（角度 × 高度）的半径表，后面查表：比一条条打射线快得多。
    at(角, 高) → (点, 外法线)；角 0 = 正前面 -Y，往 +X 转"""
    def __init__(self, clay, z0, z1, nz=25, na=72, far=.6):
        self.z = np.linspace(z0, z1, nz); self.a = np.linspace(-np.pi, np.pi, na + 1)
        A, H = np.meshgrid(self.a, self.z)
        D = np.stack([np.sin(A), -np.cos(A)], -1).reshape(-1, 2); h = H.reshape(-1)
        r = np.full(len(h), far)
        for _ in range(60):
            d = np.asarray(clay.eval(np.column_stack([D * r[:, None], h]).astype(F32)), float)
            r = np.maximum(r - np.clip(d, -.02, .05) * .9, .001)
        self.r = r.reshape(A.shape)

    def rad(self, a, z):
        a = (a + np.pi) % (2 * np.pi) - np.pi
        i = np.clip((a + np.pi) / (self.a[1] - self.a[0]), 0, len(self.a) - 1.001); j = np.clip((z - self.z[0]) / (self.z[1] - self.z[0]), 0, len(self.z) - 1.001)
        i0, j0 = int(i), int(j); s, t = i - i0, j - j0; R = self.r
        return (R[j0, i0] * (1 - s) + R[j0, i0 + 1] * s) * (1 - t) + (R[j0 + 1, i0] * (1 - s) + R[j0 + 1, i0 + 1] * s) * t

    def at(self, a, z):
        P = lambda b, h: np.array((np.sin(b) * self.rad(b, h), -np.cos(b) * self.rad(b, h), h))
        e = .03
        n = unit(np.cross(P(a + e, z) - P(a - e, z), P(a, z + .01) - P(a, z - .01)))
        p = P(a, z)
        return p, n if n[:2] @ p[:2] > 0 else -n


def slim(cw, step=3, loc=.012, scl=.055, rot=4., keep=()):
    """动作通道省着用（一条通道光说明就要两百多字节，动作多了会超体积）：
    看不出来的小转动、小位移、小缩放整条去掉；剩下的关键姿势对齐到每 step 帧一个，整个动作所有通道共用一份时间"""
    from mathutils import Quaternion
    n = cw.span
    knots = sorted(set(range(1, n + 2, step)) | {n + 1})
    if len(knots) > 2 and knots[-1] - knots[-2] < step * .6:
        knots.pop(-2)
    for b, fd in cw._data.items():
        if b.startswith(('lid', 'prop')) or not fd:
            continue
        if b not in ('root', 'body') and max(max(abs(a - 1) for a in q['s']) for q in fd.values()) < scl:
            for q in fd.values(): q['s'] = (1., 1., 1.)
        if b != 'root' and max(max(abs(a) for a in q['l']) for q in fd.values()) < loc:
            for q in fd.values(): q['l'] = (0., 0., 0.)
        k_ = {'tail': 1.8, 'arm.': 1.6}.get(b[:4], 1.)
        if b not in keep and b != 'head' and max(2 * math.acos(min(1., abs(q['q'][0]))) for q in fd.values()) < math.radians(rot * k_):
            for q in fd.values(): q['q'] = (1., 0., 0., 0.)
        if not all(k in fd for k in range(1, n + 2)):
            continue
        # 中间的关键姿势都错开一根头发丝（0.05 度），压缩时就不会这条少一帧、那条少一帧，时间表才共用得上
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
                for k in 'ls':
                    fd[f][k] = tuple(float(x * (1 - t) + y * t) for x, y in zip(A[k], C[k]))
        cw._exact_bones.add(b)
