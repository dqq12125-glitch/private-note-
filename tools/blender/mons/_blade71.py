# mon-71 两只（珊瑚鲸、时之芽）自用的小工具（下划线开头，all.js 不会把它当怪兽）：
# 用一圈圈的点直接连成面，边缘就是给的轮廓，不走体素，所以没有锯齿、没有折角。
# 1. loft   一圈圈的点连成一条（身子、角、飘带、鳍都用它），法线自己算，贴图摊成一整张；
# 2. blade  两条边线围成的薄片（鳍、叶子）：正反两面共用边上的点，边是圆的；
# 3. patch  一圈轮廓围成的小薄片（水花、扇贝）；
# 4. whorl  真的绕着轴转上去的尖螺；snail 盘螺。
import math
import numpy as np
from kit import *
from kit.base import Ctx

F32 = np.float32


def mesh_n(V, F):
    """每个点的法线：位置一样的点算同一个点（接缝两边一样），按面积和夹角加权"""
    V = np.asarray(V, float)
    _, key = np.unique(np.round(V * 2e4).astype(np.int64), axis=0, return_inverse=True)
    key = np.asarray(key).reshape(-1)
    n = np.zeros((key.max() + 1, 3))
    for f in F:
        q = V[f]
        for k in range(1, len(f) - 1):
            c = np.cross(q[k] - q[0], q[k + 1] - q[0])
            for i in (0, k, k + 1):
                n[key[f[i]]] += c
    return unit(n[key])


def clean(V, F, eps=1e-10):
    """去掉零面积的面（四边形里有两点重合就变成三角形）"""
    out = []
    for f in F:
        g = []
        for i in f:
            if not g or np.abs(V[i] - V[g[-1]]).max() > 1e-6:
                g.append(i)
        if len(g) > 2 and np.abs(V[g[0]] - V[g[-1]]).max() < 1e-6:
            g.pop()
        if len(g) < 3:
            continue
        if len(g) == 4:                                            # 四边形沿短的那条对角线剪开（长条不扭）
            a, b, c, d = g
            if np.linalg.norm(V[a] - V[c]) <= np.linalg.norm(V[b] - V[d]):
                tri = [[a, b, c], [a, c, d]]
            else:
                tri = [[a, b, d], [b, c, d]]
        else:
            tri = [g]
        for t in tri:
            if np.linalg.norm(np.cross(V[t[1]] - V[t[0]], V[t[2]] - V[t[0]])) > eps:
                out.append(t)
    return out


def volume(V, F):
    return sum(np.dot(V[f[0]], np.cross(V[f[k]], V[f[k + 1]])) for f in F for k in range(1, len(f) - 1))


def loft(name, R, skin, ends=(None, None), uv=None, flat=None, seam=0, bone='body', flip=None, **kw):
    """R：(S, K, 3) 一圈圈的点。ends 两头收口的点（None 不收）；uv：(S, K, 2) 自己的走向；
    flat：(S, K+1, 2) 摊平的位置（第 K 列是接缝那一列的另一边），不给就按长度摊；seam 从哪一列剪开"""
    R = np.asarray(R, float)
    S, K = R.shape[:2]
    R = np.concatenate([R[:, seam:], R[:, :seam + 1]], 1)          # 剪开：第 K 列 = 第 0 列
    if uv is not None:
        uv = np.asarray(uv, float); uv = np.concatenate([uv[:, seam:], uv[:, :seam + 1]], 1)
    else:
        uv = np.stack(np.meshgrid(np.linspace(0, 1, S), np.linspace(0, 1, K + 1), indexing='ij'), 2)
    if flat is None:
        x = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R[:, :K].mean(1), axis=0), axis=1))]
        w = np.linalg.norm(np.diff(R, axis=1), axis=2)
        y = np.concatenate([np.zeros((S, 1)), np.cumsum(w, 1)], 1); y -= y[:, -1:] / 2
        flat = np.stack([np.repeat(x[:, None], K + 1, 1), y], 2)
    V, U, L = list(R.reshape(-1, 3)), list(uv.reshape(-1, 2)), list(np.asarray(flat, float).reshape(-1, 2))
    F = []
    for i in range(S - 1):
        for j in range(K):
            a = i * (K + 1) + j
            F.append([a, a + 1, a + K + 2, a + K + 1])
    for e, i in ((0, 0), (1, S - 1)):
        if ends[e] is None:
            continue
        c = len(V); V.append(np.asarray(ends[e], float))
        r = np.arange(i * (K + 1), (i + 1) * (K + 1))
        d = np.linalg.norm(V[c] - R[i, :K].mean(0)); g = np.asarray(flat, float)[i]
        U.append((uv[i, :, 0].mean(), .5 * (uv[i, 0, 1] + uv[i, -1, 1]) if K < 2 else uv[i, K // 2, 1]))
        L.append((g[:, 0].mean() + (-1 if e == 0 else 1) * max(d, .004), g[:, 1].mean()))
        for a, b in zip(r[:-1], r[1:]):
            F.append([c, b, a] if e == 0 else [c, a, b])
    V = np.array(V); F = clean(V, F)
    if flip if flip is not None else volume(V, F) < 0:
        F = [f[::-1] for f in F]
    p = Part(name, V, F, skin=skin, bone=bone, uv=np.array(U), **kw)
    p.n = mesh_n(V, F)
    p._flat = np.array(L)
    return p


def curve(pts, n, corner=()):
    """过点的圆滑曲线，按弧长均匀取 n 个点；corner 里写着的点号是尖角（两边分开圆滑）"""
    P = np.asarray(pts, float)
    cut = [0] + [c for c in corner] + [len(P) - 1]
    C = np.concatenate([catmull(P[a:b + 1], 60)[(1 if k else 0):] for k, (a, b) in enumerate(zip(cut[:-1], cut[1:]))])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    t = np.linspace(0, s[-1], n)
    return np.stack([np.interp(t, s, C[:, i]) for i in range(C.shape[1])], 1)


def line_d(Q, pts, n=24):
    """平面上的点到一条圆滑曲线的距离，和走到第几成"""
    C = catmull(np.asarray(pts, float), n)
    a, b = C[:-1], C[1:]
    d = b - a
    t = np.clip(((Q[:, None] - a) * d).sum(2) / ((d * d).sum(1) + 1e-12), 0, 1)
    D = np.linalg.norm(Q[:, None] - (a + d * t[..., None]), axis=2)
    k = D.argmin(1); r = np.arange(len(Q))
    return D[r, k], (k + t[r, k]) / (n - 1)


def blade(name, left, right, M, skin, thick=.02, rim=.16, warp=None, bone='body', corner=((), ()), n=14, tip=True, ts=None, cap=False, **kw):
    """薄片：left / right 是从根到尖的两条边线（平面坐标，横 x、竖 y），M(局部 (x, y, z)) → 身上的位置。
    ts：在边线上取哪几成（尖上密一点）；cap：根上封口。零件的 uv 记着平面坐标：xy_of(ctx) 取出来"""
    L, R = curve(left, 200, corner[0]), curve(right, 200, corner[1])
    t = np.linspace(0, 1, n) if ts is None else np.asarray(ts, float)
    n = len(t)
    k = np.linspace(0, 1, 200)
    A = np.stack([np.interp(t, k, L[:, i]) for i in (0, 1)], 1); B = np.stack([np.interp(t, k, R[:, i]) for i in (0, 1)], 1)
    end = .5 * (A[-1] + B[-1]) if tip else None
    if tip:
        A, B = A[:-1], B[:-1]; n -= 1
    w = np.linalg.norm(B - A, axis=1); h = np.minimum(thick * .5, w * .30)
    cols = []
    for f, sg in ((0, 0), (rim, 1), (1 - rim, 1), (1, 0), (1 - rim, -1), (rim, -1)):
        cols.append(np.c_[A * (1 - f) + B * f, sg * h])
    Q = np.stack(cols, 1)                                           # (n, 6, 3)
    ref = float(np.abs(np.r_[L, R]).max()) * 1.05
    uv = np.stack([Q[..., 1] / ref * .5 + .5, .5 + .1 * Q[..., 0] / ref], 2)
    P = M(Q.reshape(-1, 3)).reshape(Q.shape)
    p = loft(name, P, skin, ends=(P[0].mean(0) if cap else None, M(np.r_[end, 0][None])[0] if tip else None), uv=uv, bone=bone, **kw)
    if tip:                                                         # 尖上那一点的平面坐标
        p.uv[-1] = (end[1] / ref * .5 + .5, .5 + .1 * end[0] / ref)
    p.ref = ref
    return p


def xy_of(uv, ref):
    return np.stack([(uv[:, 1] - .5) * 10 * ref, (uv[:, 0] - .5) * 2 * ref], 1).astype(F32)


def patch(name, pts, M, skin, thick=.008, bone='body', mid=None, inner=.0, back=True, **kw):
    """一圈轮廓（平面坐标，绕一圈）围成的小薄片，正反两面，中间一个点（inner>0 再加一圈）"""
    O = np.asarray(pts, float); N = len(O)
    c = O.mean(0) if mid is None else np.asarray(mid, float)
    V = [np.r_[o, 0] for o in O]; F = []
    ref = float(np.abs(O).max()) * 1.05
    for sg in (1, -1):
        if inner:
            b = len(V); V += [np.r_[c + (o - c) * inner, sg * thick * .5] for o in O]
            F += [([i, (i + 1) % N, b + (i + 1) % N, b + i])[::sg] for i in range(N)]
        else:
            b = 0
        k = len(V); V.append(np.r_[c, sg * thick * .5])
        F += [([b + i, b + (i + 1) % N, k])[::sg] for i in range(N)]
    Q = np.array(V); P = M(Q); F = clean(P, F)
    if volume(P, F) < 0:
        F = [f[::-1] for f in F]
    p = Part(name, P, F, skin=skin, bone=bone, uv=np.stack([Q[:, 1] / ref * .5 + .5, .5 + .1 * Q[:, 0] / ref], 1), **kw)
    p.n = mesh_n(P, F); p.ref = ref
    return p


def plane(at, axis, face):
    """平面坐标 → 身上：y 沿 axis，z 朝 face"""
    y = unit(np.asarray(axis, float)); z = np.asarray(face, float); z = unit(z - y * (z @ y)); x = np.cross(y, z)
    at = np.asarray(at, float)
    f = lambda Q: at + np.asarray(Q, float) @ np.stack([x, y, z])
    f.x, f.y, f.z, f.at = x, y, z, at
    f.inv = lambda P: (np.asarray(P, float) - at) @ np.stack([x, y, z]).T
    return f


def tape(part, bins=48):
    """细长的带子：颜色只随长度变，直接在每一格中心算一次颜色，画成一条色带（比按顶点平均的顺，没有一截一截的硬边）"""
    u = (np.arange(bins) + .5) / bins
    n = np.zeros((bins, 3), np.float32); n[:, 2] = 1
    c = np.interp(u, *(lambda o: (part.uv[o, 0], np.arange(len(o))))(np.argsort(part.uv[:, 0], kind='stable')))
    V = np.asarray(part.v, np.float32)[np.argsort(part.uv[:, 0], kind='stable')[np.round(c).astype(int)]]
    col = np.asarray(part.skin.eval(Ctx(V, n, uv=np.stack([u, u * 0 + .5], 1).astype(np.float32), ao=np.ones(bins, np.float32), prim=None)), float)
    img = np.full((4, bins, 4), 255, np.uint8)
    img[..., :3] = np.clip(np.round(col * 255), 0, 255)[None]
    part.img = img
    part.img_uv = np.stack([np.clip(part.uv[:, 0], 0, 1) * (bins - 1) / bins + .5 / bins, .25 + .5 * np.abs(2 * (part.uv[:, 1] % 1.) - 1)], 1)
    return part


def bend(pts, n, k=.10):
    """过点的圆滑曲线上取 n 个点：弯的地方密、直的地方疏（k = 直线上每多长算一步）"""
    C = curve(pts, 400)
    T = np.diff(C, axis=0); L = np.linalg.norm(T, axis=1); T = T / L[:, None]
    turn = np.r_[0, np.arccos(np.clip((T[1:] * T[:-1]).sum(1), -1, 1)), 0]
    turn = np.convolve(np.r_[[0] * 12, turn, [0] * 12], np.ones(25) / 25, 'valid')[:len(L) + 1]
    a = np.r_[0, np.cumsum((turn[1:] + turn[:-1]) / 2 + L / k * .22)]
    t = np.linspace(0, a[-1], n)
    s = np.r_[0, np.cumsum(L)]
    return np.stack([np.interp(t, a, C[:, i]) for i in range(3)], 1), np.interp(t, a, s) / s[-1]


def whorl(name, base, tip, r0, skin, tiers=5, K=10, q=.74, body=.84, groove=.78, bone='head', up=(0, 0, 1), turn=1, p=.92, rows=None, **kw):
    """尖螺：一条脊、一条缝绕着轴一直转到尖上；uv.u = 第几圈 / (tiers + 1)。
    rows = 一圈里从下往上几行 [(第几成, 半径倍数), …]：两行是尖棱，三行就鼓成圆的"""
    rows = rows or [(0., groove), (.5, 1.03)]; R_ = len(rows)
    base, tip = np.asarray(base, float), np.asarray(tip, float)
    d = tip - base; L = float(np.linalg.norm(d)); d /= L
    u = np.asarray(up, float); a = unit(np.cross(u, d)) if abs(u @ d) < .97 else unit(np.cross((0, 1, 0), d)); b = np.cross(d, a)
    M = R_ * tiers
    V, U, Fl = [], [], []
    for m in range(M + 1):
        for j in range(K + 1):
            T = min(m // R_ + rows[m % R_][0] + j / K, tiers)
            z = L * body * (1 - q ** T) / (1 - q ** tiers)
            r = r0 * max(1 - z / L, 0) ** p * rows[m % R_][1]
            if T >= tiers - 1e-9:
                z, r = L, 0.
            th = turn * 2 * math.pi * j / K
            V.append(base + d * z + (a * math.cos(th) + b * math.sin(th)) * r)
            U.append((T / (tiers + 1), j / K)); Fl.append((z * 1.15, (j / K - .5) * 2 * math.pi * r0 * (.35 + .65 * (1 - z / L))))
    V = np.array(V); F = []
    for m in range(M):
        for j in range(K):
            i = m * (K + 1) + j
            F.append([i, i + 1, i + K + 2, i + K + 1])
    F = clean(V, F)
    mid = base + d * L * .3
    s = sum(np.dot(np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]), V[f].mean(0) - (base + d * ((V[f].mean(0) - base) @ d))) for f in F)
    if s < 0:
        F = [f[::-1] for f in F]
    p_ = Part(name, V, F, skin=skin, bone=bone, uv=np.array(U), **kw)
    p_.n = mesh_n(V, F); p_._flat = np.array(Fl)
    return p_


def sweep(at, axis, face, L, deg=0., cup=0.):
    """弯着的平面坐标 → 身上：y 沿叶脉（弧长不变，全长 L 一共往背面弯 deg 度，at 是根，axis / face 说的是中间那一段），
    x 是叶脉两侧（cup > 0 往正面拱），z 朝正面"""
    y = unit(np.asarray(axis, float)); z = np.asarray(face, float); z = unit(z - y * (z @ y)); x = np.cross(y, z)
    at = np.asarray(at, float); B = math.radians(deg)

    def f(Q):
        Q = np.asarray(Q, float)
        p = (Q[:, 1] / L - .5) * B
        if abs(B) < 1e-6:
            a, b = Q[:, 1], 0 * p
        else:
            a, b = L / B * (np.sin(p) + math.sin(B / 2)), L / B * (np.cos(p) - math.cos(B / 2))
        n = np.cos(p)[:, None] * z + np.sin(p)[:, None] * y
        return at + a[:, None] * y + b[:, None] * z + Q[:, :1] * x + (Q[:, 2:3] - cup * Q[:, :1] ** 2) * n
    f.x, f.y, f.z, f.at, f.L = x, y, z, at, L
    return f
