# 第 mon-68 批自用的小工具（下划线开头，all.js 不会把它当怪兽）：
#   blob(色, [(中心, 半径)…])        空间里的小圆斑（泥点、花斑）
#   curve_tip(色, 点列, t0)          沿尾巴中线走到 t0 以后换色，边是锯齿的
#   belly_down(色, prim, z1)         朝下的那一面（肚皮底下）
#   ring(名, 中心, rx, ry, …)        绕脖子的一圈布（项圈、围巾），按高度分权重
#   tube_part(名, 点列, 半径, …)      一根压扁或不压扁的软管子（耷拉耳、毛卷）
import math
import numpy as np
from kit.base import Part, catmull, rgb, smoothstep, unit


def blob(col, spots, prim=None, soft=.003):
    """spots = [(x, y, z, r), …]；皮上离球心比 r 近的地方涂色"""
    c0 = rgb(col)
    S = np.asarray(spots, float)

    def layer(ctx, cur):
        P = ctx.pos
        d = np.full(len(P), 9.)
        for x, y, z, r in S:
            d = np.minimum(d, np.linalg.norm(P - (x, y, z), axis=1) - r)
        a = smoothstep(soft, -soft, d)
        if prim is not None:
            a = a * np.isin(ctx.prim, list(prim))
        return cur + (c0 - cur) * a[:, None]
    return layer


def curve_tip(col, pts, t0, amp=.04, n=4, soft=.006):
    c0 = rgb(col)
    C = catmull(np.asarray(pts, float), 120)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    L /= L[-1]
    T = unit(np.gradient(C, axis=0))

    def layer(ctx, cur):
        P = ctx.pos
        i = np.argmin(((P[:, None] - C[None]) ** 2).sum(2), 1)
        q = P - C[i]
        a = np.arctan2(q[:, 0], q[:, 2] * T[i, 1] - q[:, 1] * T[i, 2])
        t = L[i] + ((P - C[i]) * T[i]).sum(1) * 1.
        w = np.abs(np.mod(a / (2 * math.pi) * n, 1.) - .5) * 2
        m = smoothstep(-soft, soft, t - (t0 + amp * (w * 2 - 1)))
        return cur + (c0 - cur) * m[:, None]
    return layer


def belly_down(col, prim, z1, nz=-.45, soft=.08):
    c0 = rgb(col)

    def layer(ctx, cur):
        a = smoothstep(nz + soft, nz - soft, ctx.nrm[:, 2]) * (ctx.pos[:, 2] < z1) * np.isin(ctx.prim, list(prim))
        return cur + (c0 - cur) * a[:, None]
    return layer


def ring(name, ctr, rx, ry, half_w, half_t, skin, weight, tilt=.0, n=28, m=8, wav=0., dense=.8):
    """绕竖轴的一圈布：中线是个椭圆（tilt = 前面比后面低多少），截面是扁椭圆（上下 half_w、里外 half_t）"""
    cx, cy, cz = ctr
    V, N, UV = [], [], []
    for i in range(n):
        a = 2 * math.pi * i / n
        out = np.array([math.sin(a), -math.cos(a), 0.])
        z = cz - tilt * math.cos(a) + wav * math.sin(a * 6)
        p = np.array([cx + rx * math.sin(a), cy - ry * math.cos(a), z])
        for j in range(m):
            b = 2 * math.pi * j / m
            V.append(p + out * half_t * math.cos(b) + np.array([0, 0, half_w * math.sin(b)]))
            N.append(unit(out * math.cos(b) / half_t + np.array([0, 0, math.sin(b) / half_w])))
            UV.append((j / m, i / n))
    F = [[i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + (j + 1) % m, i * m + (j + 1) % m] for i in range(n) for j in range(m)]
    V, N = np.array(V), np.array(N)
    q = F[0]
    if np.cross(V[q[1]] - V[q[0]], V[q[2]] - V[q[0]]) @ N[q[0]] < 0:
        F = [f[::-1] for f in F]
    W = {}
    for k, z in enumerate(V[:, 2]):
        for b, w in weight(z).items():
            W.setdefault(b, np.zeros(len(V)))[k] = w
    return Part(name, V, F, skin, bone=next(iter(W)), w=W, n=N, uv=np.array(UV), dense=dense)


def tube_part(name, pts, r, skin, bone, seg=8, n=9, flat=1., face=(0, -1, 0), dense=.7, bones=None):
    """沿 pts 扫一根圆头软管；flat<1 时在 face 方向压扁（耳朵）。两头都收圆"""
    P = catmull(np.asarray(pts, float), n)
    R = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(r)), r)
    T = unit(np.gradient(P, axis=0))
    F0 = np.asarray(face, float)
    rings = [(P[0] - T[0] * R[0] * .6 * 0.9, R[0] * .55, T[0], 0)] + [(P[i], R[i], T[i], i) for i in range(n)] + \
        [(P[-1] + T[-1] * R[-1] * .65, R[-1] * .68, T[-1], n - 1)]
    V, N, UV = [], [], []
    for k, (p, rr, t, i) in enumerate(rings):
        f = unit(F0 - t * (F0 @ t))
        s = np.cross(t, f)
        for j in range(seg):
            b = 2 * math.pi * j / seg
            V.append(p + s * math.cos(b) * rr + f * math.sin(b) * rr * flat)
            nn = s * math.cos(b) + f * math.sin(b) / flat
            if k == 0:
                nn = unit(nn) - t * 1.1
            if k == len(rings) - 1:
                nn = unit(nn) + t * 1.1
            N.append(unit(nn))
            UV.append((k / (len(rings) - 1), j / seg))
    K = len(rings)
    F = [[i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j] for i in range(K - 1) for j in range(seg)]
    F.append(list(range(seg))[::-1])
    F.append(list(range((K - 1) * seg, K * seg)))
    V, N = np.array(V), np.array(N)
    q = F[seg]
    if np.cross(V[q[1]] - V[q[0]], V[q[2]] - V[q[0]]) @ N[q[0]] < 0:
        F = [f[::-1] for f in F]
    return Part(name, V, F, skin, bone=bone, n=N, uv=np.array(UV), dense=dense)


def warm_under(cream, tan, z1=9., lo=-.55, hi=.05):
    """奶油色的下巴、肚皮朝下的地方换成暖一点的米色（游戏里的背光会把奶油色照成灰白）：只改本来就是奶油色的像素"""
    c0, c1 = rgb(cream), rgb(tan)

    def layer(ctx, cur):
        near = np.abs(cur - c0).sum(1) < .12
        a = smoothstep(hi, lo, ctx.nrm[:, 2]) * near * (ctx.pos[:, 2] < z1)
        return cur + (c1 - cur) * a[:, None]
    return layer


def arc_slab(name, pts, w, t, skin, bone, up=(1, 0, 0), n=9, power=.55, seg=12, dense=.8, sharp=None):
    """沿 pts 扫一条方圆截面的厚片（盔顶那种一节一节的硬脊）：w = 沿 up 的半宽，t = 另一边的半厚；两头封平、倒角"""
    P = catmull(np.asarray(pts, float), n)
    W = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(w)), w)
    Tn = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(t)), t)
    T = unit(np.gradient(P, axis=0))
    U = np.asarray(up, float)
    rings = [(P[0] - T[0] * .006, .78, 0)] + [(P[i], 1., i) for i in range(n)] + [(P[-1] + T[-1] * .006, .78, n - 1)]
    V, N, UV = [], [], []
    for k, (p, s_, i) in enumerate(rings):
        a = unit(U - T[i] * (U @ T[i])); b = np.cross(T[i], a)
        for j in range(seg):
            q = 2 * math.pi * j / seg
            c, s = math.cos(q), math.sin(q)
            x, y = math.copysign(abs(c) ** power, c), math.copysign(abs(s) ** power, s)
            V.append(p + a * x * W[i] * s_ + b * y * Tn[i] * s_)
            nn = unit(a * x ** 3 / W[i] + b * y ** 3 / Tn[i])
            if k in (0, len(rings) - 1):
                nn = unit(nn + T[i] * (-2. if k == 0 else 2.))
            N.append(nn)
            UV.append((k / (len(rings) - 1), j / seg))
    K = len(rings)
    F = [[i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j] for i in range(K - 1) for j in range(seg)]
    F.append(list(range(seg))[::-1]); F.append(list(range((K - 1) * seg, K * seg)))
    V, N = np.array(V), np.array(N)
    q = F[seg]
    if np.cross(V[q[1]] - V[q[0]], V[q[2]] - V[q[0]]) @ N[q[0]] < 0:
        F = [f[::-1] for f in F]
    return Part(name, V, F, skin, bone=bone, n=N, uv=np.array(UV), dense=dense, sharp=sharp)


def arm_bands(col, pts, ts, w=.016, side=(1, 0, 0), span=.25, soft=.003):
    """沿一条胳膊 / 腿中线的几道虎纹：朝 side 那一面最宽，往两边收尖"""
    c0 = rgb(col)
    C = catmull(np.asarray(pts, float), 80)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    S = unit(np.asarray(side, float))

    def layer(ctx, cur):
        P = ctx.pos
        i = np.argmin(((P[:, None] - C[None]) ** 2).sum(2), 1)
        q = unit(P - C[i] + 1e-9)
        k = np.clip((q @ S + span) / (1 + span), 0, 1)
        t = L[i] + ((P - C[i]) * unit(np.gradient(C, axis=0))[i]).sum(1)
        d = np.full(len(P), 9.)
        for x in ts:
            d = np.minimum(d, np.abs(t - x * L[-1] - .012 * (1 - k)) - w * k)
        a = smoothstep(soft, -soft, d)
        return cur + (c0 - cur) * a[:, None]
    return layer


def armor(name, at, half, skin, bone, rot=(0, 0, 0), e=.55, seg=10, rings=6, dense=.8, taper=0.):
    """一块圆角石甲（超椭球，法线算出来的，边是圆滑的倒角）：half = 半宽、半深、半高；e 越小越方；taper>0 下面收窄"""
    from kit.clay import _rot_mat
    r = np.asarray(half, float)
    sp = lambda c, p: math.copysign(abs(c) ** p, c)
    V, N, UV = [], [], []
    for k in range(rings + 1):
        v = -math.pi / 2 + math.pi * k / rings
        for j in range(seg):
            u = 2 * math.pi * (j + .5) / seg
            d = np.array([sp(math.cos(v), e) * sp(math.cos(u), e), sp(math.cos(v), e) * sp(math.sin(u), e), sp(math.sin(v), e)])
            nn = np.array([sp(math.cos(v), 2 - e) * sp(math.cos(u), 2 - e), sp(math.cos(v), 2 - e) * sp(math.sin(u), 2 - e),
                           sp(math.sin(v), 2 - e)]) / r
            if k in (0, rings):
                d = np.array([0, 0, -1. if k == 0 else 1.]); nn = d / r
            p = d * r
            f = 1 - taper * (1 - d[2]) / 2
            p[:2] *= f
            V.append(p); N.append(unit(nn)); UV.append((k / rings, j / seg))
    V, N = np.array(V), np.array(N)
    F = [[k * seg + j, k * seg + (j + 1) % seg, (k + 1) * seg + (j + 1) % seg, (k + 1) * seg + j] for k in range(1, rings - 1) for j in range(seg)]
    # 两个极点各并成一个点，免得有面积为零的三角
    south, north = 0, rings * seg
    F += [[south, seg + (j + 1) % seg, seg + j] for j in range(seg)]
    F += [[(rings - 1) * seg + j, (rings - 1) * seg + (j + 1) % seg, north] for j in range(seg)]
    used = sorted({i for f in F for i in f})
    ren = {o: n for n, o in enumerate(used)}
    F = [[ren[i] for i in f] for f in F]
    V, N, UV = V[used], N[used], np.array(UV)[used]
    R = _rot_mat(rot)
    V = V @ R.T + np.asarray(at, float)
    N = N @ R.T
    q = F[0]
    if np.cross(V[q[1]] - V[q[0]], V[q[2]] - V[q[0]]) @ N[q[0]] < 0:
        F = [f[::-1] for f in F]
    return Part(name, V, F, skin, bone=bone, n=N, uv=UV, dense=dense)
