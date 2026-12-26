# 第 70 批自用：把一块零件按朝向分成不多的几大片摊平（零件的 _flat），代替自动展开。
# 坑坑洼洼的石头自动展开会碎成几百小片：贴图浪费、接缝多、装箱要一分钟；这样分只有十来片。
# 下划线开头，all.js 不当怪兽。
import numpy as np
from kit.base import unit


def tri_list(f):
    out = []
    for q in f:
        q = [int(i) for i in q]
        out += [[q[0], q[i], q[i + 1]] for i in range(1, len(q) - 1)]
    return np.array(out, int)


def _comps(lab, nb):
    c = np.full(len(lab), -1); k = 0
    for i in range(len(lab)):
        if c[i] >= 0:
            continue
        st = [i]; c[i] = k
        while st:
            a = st.pop()
            for b in nb[a]:
                if c[b] < 0 and lab[b] == lab[a]:
                    c[b] = k; st.append(b)
        k += 1
    return c, k


def flatten(p, smooth=5, small=.0016, slack=.12):
    """按「朝哪边」分片，片的交界处把点复制一份（法线照旧，看不出缝）。small：比这还小的片并进旁边（面积）"""
    F = tri_list(p.f); V = np.asarray(p.v, float)
    key = {}; W = np.empty(len(V), int)                                    # 位置一样的点当一个点（找邻居用）
    for i, q in enumerate(np.round(V * 1e5).astype(int)):
        W[i] = key.setdefault(tuple(q), len(key))
    G = W[F]
    keep = (G[:, 0] != G[:, 1]) & (G[:, 1] != G[:, 2]) & (G[:, 0] != G[:, 2])
    F, G = F[keep], G[keep]
    cr = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    ar = np.linalg.norm(cr, axis=1) / 2; fn = unit(cr)
    ed = {}; nb = [[] for _ in F]
    for i, t in enumerate(G):
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            j = ed.setdefault((min(a, b), max(a, b)), [])
            for q in j:
                nb[i].append(q); nb[q].append(i)
            j.append(i)
    s = fn * ar[:, None]
    for _ in range(smooth):
        s = np.array([s[i] + sum((s[j] for j in nb[i]), np.zeros(3)) for i in range(len(F))])
    s = unit(s)
    AX = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)], float)
    d = fn @ AX.T
    lab = (s @ AX.T - 9. * (d < .22)).argmax(1)
    for _ in range(4):                                                     # 锯齿边抹平
        new = lab.copy()
        for i in range(len(F)):
            c = np.bincount(lab[nb[i]], minlength=6) if nb[i] else np.zeros(6)
            k = int(c.argmax())
            if k != lab[i] and c[k] >= 2 and d[i, k] > slack:
                new[i] = k
        lab = new
    for _ in range(6):                                                     # 小片并进旁边
        c, n = _comps(lab, nb); A = np.bincount(c, ar, n); hit = False
        for k in np.argsort(A):
            if A[k] > small:
                break
            on = np.where(c == k)[0]
            cand = np.bincount([lab[j] for i in on for j in nb[i] if c[j] != k] or [0], minlength=6).astype(float)
            cand[[a for a in range(6) if (d[on, a] < .02).mean() > .12]] = 0
            if cand.max() > 0:
                lab[on] = int(cand.argmax()); hit = True
        if not hit:
            break
    c, n = _comps(lab, nb)
    # 每片照自己的平均朝向投影；前后叠住的（后面那层）单独成片
    done, jobs = [], [np.where(c == k)[0] for k in range(n)]
    while jobs:
        on = jobs.pop()
        N = unit((fn[on] * ar[on, None]).sum(0))
        if (fn[on] @ N).min() < .05:
            N = unit(N + 1.2 * AX[lab[on[0]]])
        u = unit(np.cross((0, 0, 1.), N) if abs(N[2]) < .9 else np.cross((0, 1., 0), N)); v = np.cross(N, u)
        P = V[F[on]]; X = np.stack([P @ u, P @ v], -1); Z = P @ N
        cell = {}; bad = set()
        for q, (a, b, e) in enumerate(((1, 1, 1), (4, 1, 1), (1, 4, 1), (1, 1, 4), (3, 3, .5), (.5, 3, 3), (3, .5, 3))):
            w = np.array([a, b, e], float) / (a + b + e)
            g = np.round((X * w[None, :, None]).sum(1) / .0045).astype(int); z = (Z * w).sum(1)
            for i in range(len(on)):
                cell.setdefault((g[i, 0], g[i, 1]), []).append((z[i], i))
        for L in cell.values():
            if len(L) > 1:
                zt, it = max(L)
                for z, i in L:
                    if zt - z > .012 and not set(G[on[i]]) & set(G[on[it]]):
                        bad.add(i)
        bad = np.array(sorted(bad), int)
        if len(bad) and len(bad) < len(on) and len(jobs) + len(done) < 90:
            m = np.zeros(len(on), int); m[bad] = 1
            pos = {t: i for i, t in enumerate(on)}
            loc = [[pos[j] for j in nb[t] if j in pos] for t in on]
            cc, k = _comps(m, loc)
            jobs += [on[cc == i] for i in range(k)]
            continue
        done.append((on, u, v))
    src, flat, T = [], [], np.empty_like(F)
    for k, (on, u, v) in enumerate(done):
        ids, inv = np.unique(F[on].ravel(), return_inverse=True)
        T[on] = inv.reshape(-1, 3) + len(src)
        q = np.stack([V[ids] @ u, V[ids] @ v], 1)
        flat += list(q - q.min(0) + (3. * k, 0)); src += list(ids)
    src = np.array(src)
    p.v = V[src]; p.f = T
    for a in ('n', 'uv', 'prim', '_ao', 'line', 'glow'):
        x = getattr(p, a, None)
        if x is not None and np.ndim(x) and len(x) == len(V):
            setattr(p, a, np.asarray(x)[src])
    if p.w:
        p.w = {b: np.asarray(x)[src] for b, x in p.w.items()}
    p._flat = np.array(flat)
    p._charts = len(done)
    return p


def straight(m, few=.12):
    """收尾：有几片三角（薄片边上、石头急转的棱上）点的法线和这一片朝的方向反着，把那几个点的法线往这片掰一点，直到都朝外"""
    for p in m.parts:
        if p.n is None:
            continue
        F = tri_list(p.f); V = np.asarray(p.v, float); N = unit(np.asarray(p.n, float) + 1e-12)
        fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); ok = np.linalg.norm(fn, axis=1) > 1e-10; fn = unit(fn + 1e-15)
        for _ in range(30):
            bad = ok & ((N[F].sum(1) * fn).sum(1) < few)
            if not bad.any():
                break
            A = np.zeros_like(N)
            for c in range(3):
                np.add.at(A, F[bad, c], fn[bad])
            N = unit(N + .15 * unit(A + 1e-12) * (np.linalg.norm(A, axis=1) > 1e-6)[:, None])
        p.n = N
