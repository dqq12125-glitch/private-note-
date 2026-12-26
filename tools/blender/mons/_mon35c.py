# 第 mon-35 批第二遍看以后加的私有小工具（下划线开头，all.js 不会把它当怪兽）：
#   sharpen(零件, [(尖, 尖前面一点)…])   黏土做出来的细尖被体素和减面磨成一截平头：把尖附近那几个点收成真的一个点，火舌、毛尖才像火、像毛
#   ring_tips(中心, 半径, rows)          mane_ring 那一圈毛尖的位置，给 sharpen 用
import math
import numpy as np
from kit.base import unit


def sharpen(part, tips, ext=.010, near=.009, reach=.045):
    """ext 往前再伸多少，near 跟最近那个点差多少以内的一起收，reach 最近的点都比这远就不动（尖已经埋在里头了）"""
    V = np.asarray(part.v, float).copy()
    for T, Q in tips:
        T, Q = np.asarray(T, float), np.asarray(Q, float)
        to = T + unit(T - Q) * ext
        d = np.linalg.norm(V - to, axis=1)
        if d.min() > reach:
            continue
        V[d < d.min() + near] = to
    part.v = V
    keep = []
    for f in part.f:                                                        # 收成一条线、一个点的面丢掉
        f = [int(i) for i in f if int(i) >= 0]
        g = [i for k, i in enumerate(f) if not np.allclose(V[i], V[f[k - 1]], atol=1e-7)]
        if len(g) < 3:
            continue
        a = sum(np.linalg.norm(np.cross(V[g[k]] - V[g[0]], V[g[k + 1]] - V[g[0]])) for k in range(1, len(g) - 1))
        if a > 1e-10:
            keep.append(g)
    part.f = np.array(keep, np.int32) if keep and all(len(g) == 3 for g in keep) else keep
    return part


def ring_tips(ctr, rad, rows):
    cx, cy, cz = ctr; rx, ry, rz = rad
    out = []

    def surf(a, z, o):
        s = math.sqrt(max(1 - ((z - cz) / rz) ** 2, 0))
        return np.array([cx + math.sin(a) * (rx * s + o), cy - math.cos(a) * (ry * s + o), z])
    for deg, z0, z1, o, r in rows:
        for sg in ((1,) if deg in (0, 180) else (1, -1)):
            a = math.radians(deg) * sg
            q = surf(a, max(z0 + (z1 - z0) * .72, cz - rz * .72), o * .55); q[2] = z0 + (z1 - z0) * .72
            t = surf(a, max(z1, cz - rz * .72), o); t[2] = z1
            out.append((t, q))
    return out


def both_sides(tips):
    m = np.array([-1., 1., 1.])
    return list(tips) + [(np.asarray(t, float) * m, np.asarray(q, float) * m) for t, q in tips]
