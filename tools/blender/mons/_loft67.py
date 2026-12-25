# 放样零件（mon-67 这批自己用）：一圈一圈的点直接连成皮。铠甲、头盔、护臂、靴子这种硬零件用它：
# 棱在哪一圈自己定、面是顺的、点少，贴图摊成一整条（接缝只有一道，放在看不见的那边）
import math

import numpy as np

from kit import *
from kit.base import F32

UP = np.array([0., 0., 1.])


def oval(c, u, v, ru, rv, n=12, sq=2., a0=0., bump=None):
    """一圈：圆心 c，u / v 是这一圈平面里的两个方向，半径 ru / rv；sq 大 = 方一点；a0 = 第一个点在哪个角度（度，接缝就在那）；
    bump(角度) = 每个点另外加的偏移（3 维）"""
    a = np.radians(a0 + np.arange(n) * 360. / n)
    cs, sn, e = np.cos(a), np.sin(a), 2. / sq
    P = (np.asarray(c, float)[None] + np.outer(ru * np.sign(cs) * np.abs(cs) ** e, u) + np.outer(rv * np.sign(sn) * np.abs(sn) ** e, v))
    return P if bump is None else P + np.array([bump(t) for t in a])


def flat_ring(z, rx, ry, cx=0., cy=0., n=16, sq=2., a0=90., bump=None):
    """水平的一圈（俯视）：a0=90 接缝在正后方"""
    return oval((cx, cy, z), (1, 0, 0), (0, 1, 0), rx, ry, n, sq, a0, bump)


def path_rings(pts, rs, up=(0, 1, 0), n=8, a0=90., sq=2.):
    """沿一条折线放圈：pts 每圈的圆心，rs 每圈 (半径 u, 半径 v)；v 尽量朝 up"""
    C = np.asarray(pts, float)
    T = np.gradient(C, axis=0)
    out = []
    for c, t, r in zip(C, T, rs):
        t = unit(t); v = unit(np.asarray(up, float) - t * float(np.dot(up, t))); u = np.cross(v, t)
        ru, rv = (r, r) if np.ndim(r) == 0 else r
        out.append(oval(c, u, v, ru, rv, n, sq, a0))
    return out


def loft(name, rings, skin, cap0=None, cap1=None, crease=(), bone=None, line=1., dense=1., closed=True, glow=None, inside=False):
    """rings 每圈 (n,3)；crease 里的那几圈是硬棱（两边的光不混）；cap0 / cap1：True 用一个点封平，写坐标 = 收到那个尖上；
    inside=True 面朝里（头盔的内壁）"""
    G0 = [np.asarray(r, float) for r in rings]
    cr = {c % len(G0) for c in crease}
    G, grp, g = [], [], 0
    for i, r in enumerate(G0):
        G.append(r); grp.append(g)
        if i in cr and 0 < i < len(G0) - 1:
            g += 1; G.append(r); grp.append(g)
    G = np.array(G); m, n = G.shape[:2]
    if closed: G = np.concatenate([G, G[:, :1]], 1)
    k = G.shape[1]
    V = [p for p in G.reshape(-1, 3)]
    idx = np.arange(m * k).reshape(m, k)
    F, FG = [], []
    for i in range(m - 1):
        if grp[i] != grp[i + 1]: continue
        for j in range(k - 1):
            a, b, c, d = idx[i, j], idx[i, j + 1], idx[i + 1, j + 1], idx[i + 1, j]
            q = [[a, b, c], [a, c, d]] if np.linalg.norm(V[a] - V[c]) <= np.linalg.norm(V[b] - V[d]) else [[a, b, d], [b, c, d]]
            F += q; FG += [grp[i]] * 2
    seg = np.linalg.norm(np.diff(G, axis=1), axis=2)
    xs = np.concatenate([np.zeros((m, 1)), np.cumsum(seg, 1)], 1); xs -= xs[:, -1:] * .5
    ys = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2).mean(1))])
    flat = [list(q) for q in np.stack([xs, np.repeat(ys[:, None], k, 1)], -1).reshape(-1, 2)]
    for cap, r, sg, hard in ((cap0, 0, -1, 0 in cr), (cap1, m - 1, 1, (len(G0) - 1) in cr)):
        if cap is None or cap is False: continue
        p = G[r, :n].mean(0) if cap is True else np.asarray(cap, float)
        gg = grp[r]
        ids = list(idx[r])
        if hard:                                                    # 盖子和侧面之间是硬棱：盖子那圈点另存一份
            gg = 1000 + r
            ids = list(range(len(V), len(V) + k)); V += list(G[r]); flat += [list(flat[idx[r, j]]) for j in range(k)]
        ci = len(V); V.append(p)
        flat.append([0., ys[r] + sg * max(float(np.linalg.norm(G[r, :n] - p, axis=1).mean()), 1e-5)])
        for j in range(k - 1):
            F.append([ids[j + 1], ids[j], ci] if r == 0 else [ids[j], ids[j + 1], ci]); FG.append(gg)
    V = np.array(V); F = np.array(F, int); FG = np.array(FG); flat = np.array(flat)
    cr_ = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    ok = np.linalg.norm(cr_, axis=1) > 1e-9
    F, FG, cr_ = F[ok], FG[ok], cr_[ok]
    vol = float(np.sum((V[F].mean(1) - V.mean(0)) * cr_))
    if (vol < 0) != inside:
        F = F[:, ::-1]; cr_ = -cr_
    # 圆滑法线：同一个位置、同一组（没有硬棱隔开）的面混在一起
    acc = {}
    keys = [tuple(q) for q in np.round(V, 6)]
    for t in range(len(F)):
        for v in F[t]:
            acc.setdefault((keys[v], int(FG[t])), np.zeros(3)); acc[(keys[v], int(FG[t]))] += cr_[t]
    N = np.zeros_like(V)
    for t in range(len(F)):
        for v in F[t]: N[v] = acc[(keys[v], int(FG[t]))]
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    N[np.linalg.norm(N, axis=1) < .5] = UP
    used = np.unique(F); mp = -np.ones(len(V), int); mp[used] = np.arange(len(used))
    p = Part(name, V[used], mp[F], skin=skin, bone=bone, n=N[used], uv=np.zeros((len(used), 2)), line=line, dense=dense, glow=glow, keep=True)
    p._flat = flat[used]
    return p


def add(m, part, both=False):
    """放进怪兽；both=True 另一边也来一份（摊好的贴图一起带过去）"""
    m.add(part)
    if both:
        q = part.mirrored(); q._flat = part._flat * np.array([-1., 1.]); m.add(q)
    return part


def borrow(part, body):
    """甲片的权重照抄它底下最近的皮肤：弯腰、扭头时跟着一起动，不陷进去也不飘起来"""
    A, B = np.asarray(part.v, float), np.asarray(body.v, float)
    i = np.concatenate([((B[None] - a[:, None]) ** 2).sum(2).argmin(1) for a in np.array_split(A, max(1, len(A) // 200))])
    part.w = {b: np.asarray(w)[i].astype(F32) for b, w in body.w.items() if np.asarray(w)[i].max() > .002}
    part.bone = None
    return part


def follow(part, body):
    """脸上的贴片：权重按底下那个三角形的三个角插值，仰头、低头时和皮肤一丝不差，线条不会断"""
    V, T = np.asarray(body.v, float), np.asarray(body.f, int)
    a, e1, e2 = V[T[:, 0]], V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]
    d11, d12, d22 = (e1 * e1).sum(1), (e1 * e2).sum(1), (e2 * e2).sum(1); den = np.maximum(d11 * d22 - d12 * d12, 1e-12)
    I, B = [], []
    for p in np.asarray(part.v, float):
        q = p - a; x, y = (q * e1).sum(1), (q * e2).sum(1)
        v, w = (d22 * x - d12 * y) / den, (d11 * y - d12 * x) / den
        b = np.clip(np.stack([1 - v - w, v, w], 1), 0, None); b /= b.sum(1, keepdims=True)
        k = int(((a + e1 * b[:, 1:2] + e2 * b[:, 2:3] - p) ** 2).sum(1).argmin()); I.append(T[k]); B.append(b[k])
    I, B = np.array(I), np.array(B)
    part.w = {b: (np.asarray(w)[I] * B).sum(1).astype(F32) for b, w in body.w.items() if np.asarray(w)[I].max() > .002}
    part.bone = None
    return part


def snap(part, pts):
    """把大概的位置挪到零件表面上最近的一点（撒斑点用）：pts = [(x, y, z, 半径), …]，零件要还没给皮肤也行"""
    V, F = np.asarray(part.v, float), np.asarray(part.f, int)
    A = [(i / 6, j / 6, 1 - (i + j) / 6) for i in range(7) for j in range(7 - i)]
    Q = np.concatenate([V[F[:, 0]] * a + V[F[:, 1]] * b + V[F[:, 2]] * c for a, b, c in A])
    out = []
    for x, y, z, r in pts:
        q = Q[((Q - np.array([x, y, z])) ** 2).sum(1).argmin()]
        out.append((float(q[0]), float(q[1]), float(q[2]), r))
    return out


def sheets(name, grids, skin, bone=None, line=1., dense=1., group=None, glow=None):
    """几张方格皮拼成一个零件：每张 grids[i] 是 (行, 列, 3)，面朝「行方向 × 列方向」那边（反了就 grids[i][:, ::-1]）。
    group[i] 一样的几张之间光是顺的，不一样的就是硬棱（默认每张各一组）。每张在贴图上各摊成一条"""
    V, F, FG, flat, off = [], [], [], [], 0.
    for gi, G in enumerate(grids):
        G = np.asarray(G, float); m, k = G.shape[:2]; base = len(V)
        g = gi if group is None else group[gi]
        V += list(G.reshape(-1, 3)); idx = base + np.arange(m * k).reshape(m, k)
        for i in range(m - 1):
            for j in range(k - 1):
                a, b, c, d = idx[i, j], idx[i + 1, j], idx[i + 1, j + 1], idx[i, j + 1]
                q = [[a, b, c], [a, c, d]] if np.linalg.norm(V[a] - V[c]) <= np.linalg.norm(V[b] - V[d]) else [[a, b, d], [b, c, d]]
                F += q; FG += [g, g]
        seg = np.linalg.norm(np.diff(G, axis=1), axis=2)
        xs = np.concatenate([np.zeros((m, 1)), np.cumsum(seg, 1)], 1); xs -= xs[:, -1:] * .5
        ys = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2).mean(1))])
        flat += list(np.stack([xs - xs.min() + off, np.repeat(ys[:, None], k, 1)], -1).reshape(-1, 2)); off += float(np.ptp(xs)) + 1.
    V, F, FG, flat = np.array(V), np.array(F, int), np.array(FG), np.array(flat)
    cr = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    ok = np.linalg.norm(cr, axis=1) > 1e-9
    F, FG, cr = F[ok], FG[ok], cr[ok]
    keys = [tuple(q) for q in np.round(V, 6)]; acc = {}
    for t in range(len(F)):
        for v in F[t]:
            q = (keys[v], int(FG[t])); acc[q] = acc.get(q, 0) + cr[t]
    N = np.zeros_like(V)
    for t in range(len(F)):
        for v in F[t]: N[v] = acc[(keys[v], int(FG[t]))]
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    used = np.unique(F); mp = -np.ones(len(V), int); mp[used] = np.arange(len(used))
    p = Part(name, V[used], mp[F], skin=skin, bone=bone, n=N[used], uv=np.zeros((len(used), 2)), line=line, dense=dense, glow=glow, keep=True)
    p._flat = flat[used]
    return p
