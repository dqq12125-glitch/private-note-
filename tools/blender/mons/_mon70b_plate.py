# mon-70 这批用的薄片：鬃毛卷、胡子、鳍。正面鼓、背面平，两面共用边上一圈点（点少一半，剪影是准的）
from kit import *

V3 = lambda *a: np.asarray(a[0] if len(a) == 1 else a, float)


def plate(m, q, name, skin, bone, tol=.003, inner=.045, both=False, dense=1., line_=.8, extra=(), fill=False):
    """q 是 Puff。省点的薄片：正面鼓起来，背面是平的、和正面共用一圈边；both=True 左右两片合成一个零件、共用同一块贴图；extra = 手工点的中线点"""
    from mathutils import Vector
    from mathutils.geometry import delaunay_2d_cdt
    from mons._mon35 import _thin
    from kit.paint import _sd_poly2d
    B = _thin(np.asarray(q.poly, float), tol); n = len(B)
    if np.sum(B[:, 0] * np.roll(B[:, 1], -1) - np.roll(B[:, 0], -1) * B[:, 1]) < 0:
        B = B[::-1]
    f32 = np.float32; lo, hi = B.min(0), B.max(0)
    G = np.array([(x, y) for j, y in enumerate(np.arange(lo[1] + inner * .5, hi[1], inner * .87)) for x in np.arange(lo[0] + inner * (.25 if j % 2 else .75), hi[0], inner)]).reshape(-1, 2)
    G = G[_sd_poly2d(G[:, 0].astype(f32), G[:, 1].astype(f32), q.poly) < -inner * .40]

    def cdt(X):
        v, _, f, _, _, _ = delaunay_2d_cdt([Vector(p) for p in X], [(i, (i + 1) % n) for i in range(n)], [], 1, 1e-7)
        assert len(v) == len(X); f = np.array([list(t) for t in f], int); a, b, c = X[f[:, 0]], X[f[:, 1]], X[f[:, 2]]
        neg = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]) < 0
        return np.where(neg[:, None], f[:, ::-1], f)
    if len(extra):                                                          # 细尖里手工点几个中线点，免得那里没厚度
        E = np.asarray(extra, float); G = np.vstack([G[[min(np.hypot(*(E - g).T)) > inner * .6 for g in G]].reshape(-1, 2), E])
    X = np.vstack([B, G]); T = cdt(X); K = cdt(B)[:, ::-1]
    # 尖角上正面、背面会是同三个点的一片，导出时当重复的删掉一片，尖就黑了：正面那片中间加一个点
    same = {tuple(sorted(t)) for t in K.tolist()}; new = []
    for t in T.tolist():
        if tuple(sorted(t)) in same or (fill and max(t) < n):               # fill：三个点都在边上的片一律垫起来，不和背面贴在一起
            c = len(X); X = np.vstack([X, X[t].mean(0)]); new += [[t[0], t[1], c], [t[1], t[2], c], [t[2], t[0], c]]
        else:
            new.append(t)
    T = np.array(new, int)
    d = np.maximum(-_sd_poly2d(X[:, 0].astype(f32), X[:, 1].astype(f32), q.poly), 0); t = np.clip(d / q.puff_w, 0, 1)
    h = np.where(np.arange(len(X)) < n, 0., q.rim + (q.half * 2 - q.rim) * np.sqrt(1 - (1 - t) ** 2))
    V = np.array([q.at(x, y, z) for (x, y), z in zip(X, h)]); N = np.zeros_like(V)
    cr = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    for c in range(3):
        np.add.at(N, T[:, c], cr)
    N = unit(N + 1e-12); e = np.roll(B, -1, 0) - np.roll(B, 1, 0); e = unit(np.stack([e[:, 1], -e[:, 0]], 1))
    N[:n] = np.array([q.M @ V3(x, y, -.06) for x, y in e])        # 边上的法线朝外、稍微朝后一点：背面那几片才不算翻面
    F = np.vstack([T, K]); fl = X.copy()
    if both:
        k = len(V); f = V3(-1, 1, 1)
        V, N, F, fl = np.vstack([V, V * f]), np.vstack([N, N * f]), np.vstack([F, F[:, ::-1] + k]), np.vstack([fl, fl])
    p = Part(name, V, F, skin, bone=bone, n=N, uv=np.zeros((len(V), 2)), dense=dense, line=line_)
    p._flat = fl
    m.add(p)
    return p
