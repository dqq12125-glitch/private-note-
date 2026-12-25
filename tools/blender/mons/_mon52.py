# 第 52 批自己用的小工具（下划线开头，all.js 不会把它当怪兽）
# drop()  沿曲线一圈一圈放样的管子：触角、小手。圈是自己定的，外沿顺，不会像减面以后那样一节一节的
# sail()  照 Puff 的剪影直接连成薄鳍：外沿的点自己定，边是顺的，面数只要黏土做的三成
# seen()  侧面图上量到的 (前后, 高) → 斜着长的鳍自己的剪影坐标
# cells()  鳍上的色块（膜、前缘），bowl() 一层花瓣，wrap() 绕着身子量角度的脸斑
# firm()  把脸那一片皮肤的权重收到一根骨头上，眼睛和嘴的贴片才不会和皮肤错开
# upright()  把零件上法线反过去的小面掰正
# stick()  小零件整块跟着它贴着的那片皮肤走
# fish_eye()  鱼的白眼珠，ground() 倒下时重新贴地
# pair()  放进怪兽，左右各一块
# hold()  限制某根骨头在某一帧最多转多少度
# mimic()  让一根骨头照着另一根转几成（下面一对手跟着上面一对）
# inkring()  嘴根一圈贴着皮肤的墨线
import math
import numpy as np
from kit import *

__all__ = ['sail', 'seen', 'cells', 'bowl', 'wrap', 'sideline', 'ovals', 'fish_eye', 'ground', 'firm', 'upright', 'stick', 'drop', 'pair', 'hold', 'inkring', 'mimic']


def _frames(P):
    """沿曲线平行搬运的截面方向，不会突然拧转"""
    T = unit(np.gradient(P, axis=0))
    u = np.cross(T[0], (0, 1, 0))
    if np.linalg.norm(u) < .1:
        u = np.cross(T[0], (1, 0, 0))
    U = [unit(u)]
    for t in T[1:]:
        q = U[-1] - t * float(U[-1] @ t)
        U.append(unit(q))
    U = np.array(U)
    return T, U, np.cross(T, U)


def drop(name, pts, r, skin, bone, n=9, rings=9, cap=3, flat=1., face=None, dense=1., root=0):
    """pts 中线、r 半径（同样多个）。尖端收成半球（cap 圈），根部埋在身子里：root=0 敞着，>0 也收圆。
    flat < 1 把截面压扁，face = 扁的那一面朝哪"""
    Q = catmull(np.c_[np.asarray(pts, float), np.asarray(r, float)], 160)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q[:, :3], axis=0), axis=1))])
    L = s[-1]
    re = Q[-1, 3]
    at = lambda x: np.array([np.interp(x, s, Q[:, k]) for k in range(4)])
    st = [(x, 1.) for x in np.linspace(0, L, rings)]
    # 半球帽：中线照着末端切线再走 re 远
    C = [np.r_[at(x)[:3], at(x)[3]] for x, _ in st]
    t1 = unit(Q[-1, :3] - Q[-6, :3])
    for j in range(1, cap):
        a = math.pi / 2 * j / cap
        C.append(np.r_[Q[-1, :3] + t1 * re * math.sin(a), re * math.cos(a)])
    tip = Q[-1, :3] + t1 * re
    if root:
        t0 = unit(Q[0, :3] - Q[5, :3])
        r0 = Q[0, 3]
        C.insert(0, np.r_[Q[0, :3] + t0 * r0 * .7, r0 * .7])
        head = Q[0, :3] + t0 * r0
    C = np.array(C)
    P, R = C[:, :3], C[:, 3]
    T, U, V = _frames(P)
    if face is not None:                                     # 扁面朝 face
        for i in range(len(P)):
            v = np.asarray(face, float)
            v = unit(v - T[i] * float(v @ T[i]))
            V[i], U[i] = v, np.cross(v, T[i])
    k = n + 1
    a = np.linspace(0, 2 * np.pi, k)
    G = P[:, None] + R[:, None, None] * (np.cos(a)[None, :, None] * U[:, None] + flat * np.sin(a)[None, :, None] * V[:, None])
    m = len(P)
    v = [q for q in G.reshape(-1, 3)] + [tip] + ([head] if root else [])
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    fl = [((a[j] - np.pi) * R[i], d[i]) for i in range(m) for j in range(k)] + [(0, d[-1] + R[-1])] + ([(0, -R[0])] if root else [])
    f = []
    idx = np.arange(m * k).reshape(m, k)
    for i in range(m - 1):
        for j in range(n):
            p, q, x, y = idx[i, j], idx[i, j + 1], idx[i + 1, j + 1], idx[i + 1, j]
            f += [[p, q, x], [p, x, y]]
    for j in range(n):
        f.append([idx[-1, j], idx[-1, j + 1], m * k])
        if root:
            f.append([idx[0, j + 1], idx[0, j], m * k + 1])
    v, f = np.array(v), np.array(f)
    c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    cen = v[f].mean(1)
    near = P[np.argmin(((cen[:, None] - P[None]) ** 2).sum(2), 1)]
    if ((cen - near) * c).sum() < 0:
        f, c = f[:, ::-1], -c
    # 同一位置的点（接缝那一列）共用一条法线
    keys = [tuple(q) for q in np.round(v, 6)]
    acc = {}
    for t, tri in enumerate(f):
        for j in tri:
            acc[keys[j]] = acc.get(keys[j], 0) + c[t]
    nn = unit(np.array([acc.get(q, np.array([0, 0, 1.])) for q in keys]))
    uv = np.c_[np.clip(np.array(fl)[:, 1] / d[-1], 0, 1), np.zeros(len(v))]
    p = Part(name, v, f, skin=skin, bone=bone, n=nn, uv=uv, dense=dense, keep=True)
    p._flat = np.array(fl)
    return p


def pair(m, part):
    """左右各一块，摊好的贴图也一起翻过去"""
    m.add(part)
    q = part.mirrored()
    q._flat = part._flat * np.array([-1., 1.])
    m.add(q)
    return part


# ---------- 薄鳍 ----------

def _thin(Q, keep):
    """闭合折线去点：每次去掉三角形面积最小的那个，留下 keep 个"""
    Q = [tuple(q) for q in Q]
    while len(Q) > keep:
        A = np.array(Q)
        a, c = np.roll(A, 1, 0), np.roll(A, -1, 0)
        area = np.abs((A[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (A[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]))
        Q.pop(int(np.argmin(area)))
    return np.array(Q)


def _ears(Q):
    """简单多边形切耳朵，每次挑最胖的耳朵切（Q 逆时针）"""
    ix, out = list(range(len(Q))), []
    cr = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    while len(ix) > 3:
        best = None
        for k in range(len(ix)):
            i, j, l = ix[k - 1], ix[k], ix[(k + 1) % len(ix)]
            a, b, c = Q[i], Q[j], Q[l]
            ar = cr(a, b, c)
            if ar <= 1e-9:
                continue
            if any(cr(a, b, Q[q]) > -1e-9 and cr(b, c, Q[q]) > -1e-9 and cr(c, a, Q[q]) > -1e-9 for q in ix if q not in (i, j, l)):
                continue
            e = max(np.hypot(*(a - b)), np.hypot(*(b - c)), np.hypot(*(c - a)))
            if best is None or ar / e ** 2 > best[0]:
                best = (ar / e ** 2, k, (i, j, l))
        if best is None:
            raise ValueError('这个剪影切不开')
        out.append(best[2])
        ix.pop(best[1])
    return out + [tuple(ix)]


def _upright(F, fn, N):
    """三个角的法线加起来要和面同一边：哪个面反了，就把它的角往这个面掰一点，掰到没有反的为止"""
    N = N.copy()
    for _ in range(40):
        bad = np.where((fn * N[F].sum(1)).sum(1) < .15)[0]
        if not len(bad):
            break
        for t in bad:
            N[F[t]] = unit(N[F[t]] + .25 * fn[t])
    return N


def upright(part):
    v = np.asarray(part.v, float)
    f = np.array([t for q in part.f for t in ([list(q)] if len(q) == 3 else [[q[i], q[(i + 1) % 4], q[(i + 2) % 4]] for i in range(4)])])
    part.n = _upright(f, unit(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])), np.asarray(part.n, float))
    return part


def sail(p, name, skin, bone, n=24, inset=.02, dense=1., thin=.6):
    """p = Puff（只借它的剪影、弯兜和画线）：一圈外沿 + 正反两圈往里收的点，中间切三角；
    thin = 从根到尖薄掉几成"""
    from kit.paint import _sd_poly2d
    Q = _thin(p.poly, n)
    if np.sum(Q[:, 0] * np.roll(Q[:, 1], -1) - Q[:, 1] * np.roll(Q[:, 0], -1)) < 0:
        Q = Q[::-1]
    d0, d1 = unit(Q - np.roll(Q, 1, 0)), unit(np.roll(Q, -1, 0) - Q)
    N = unit(np.c_[-(d0 + d1)[:, 1], (d0 + d1)[:, 0]] + 1e-9)           # 逆时针：往里
    sd = lambda q: float(_sd_poly2d(np.array([q[0]], np.float32), np.array([q[1]], np.float32), Q)[0])
    I, H = [], []
    for q, m in zip(Q, N):
        for g in (1., .8, .62, .45, .3, .18):
            s = sd(q + m * inset * g)
            if s < -.42 * inset * g:
                break
        I.append(q + m * inset * g)
        H.append(p.half * min(1., (.25 + .75 * max(-s, 0) / inset)) * (1 - thin * float(smoothstep(0, p.len, (q + m * inset * g)[1]))))
    I, H, n = np.array(I), np.array(H), len(Q)
    for i in range(n):                                                  # 往里收以后两个点几乎叠在一起：顺着边拉开一点，不留碎面
        j = (i + 1) % n
        if np.hypot(*(I[j] - I[i])) < .005:
            t = unit(Q[j] - Q[i]) * .0035
            I[i], I[j] = I[i] - t, I[j] + t
    v = [p.at(x, y, 0) for x, y in Q] + [p.at(x, y, h) for (x, y), h in zip(I, H)] + [p.at(x, y, -h) for (x, y), h in zip(I, H)]
    f = []
    for i in range(n):
        j = (i + 1) % n
        f += [[i, j, n + j], [i, n + j, n + i], [j, i, 2 * n + i], [j, 2 * n + i, 2 * n + j]]
    for a, b, c in _ears(I):
        f += [[n + a, n + b, n + c], [2 * n + c, 2 * n + b, 2 * n + a]]
    v, f = np.array(v, float), np.array(f)
    c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    nn = np.zeros_like(v)
    for t, tri in enumerate(f):
        nn[tri] += c[t]
    nn = _upright(f, unit(c), unit(nn))
    part = Part(name, v, f, skin=skin, bone=bone, n=nn, dense=dense, keep=True,
                uv=np.c_[np.clip(np.r_[Q[:, 1], I[:, 1], I[:, 1]] / max(p.len, 1e-6), 0, 1), np.full(3 * n, .5)])
    part._flat = np.r_[Q, I, I].astype(float)                           # 正反两面的画一样，贴图合用一块
    return part


def seen(at, dir, face, pts):
    """鳍从 at 往 dir 长、朝 face：要让它在正侧面看过去正好盖住 pts（四面图量的 y、z），剪影该怎么写"""
    Y = unit(dir)
    Zf = np.asarray(face, float)
    Zf = unit(Zf - Y * (Zf @ Y))
    M = np.linalg.inv(np.stack([np.cross(Y, Zf)[1:], Y[1:]], 1))
    return [tuple(M @ (np.array(q[:2], float) - np.array(at, float)[1:])) + tuple(q[2:]) for q in pts]


def cells(p, table):
    """鳍上按顺序盖色块：(颜色, 点列)，点和剪影一样写"""
    return [p.fill(c, q, soft=.0018) for c, q in table]


# ---------- 花瓣 ----------

def bowl(name, count, phase, line, w, thick, paint, center, bone, cup=.35, rows=6, skip=None, dense=1., lift=0.):
    """一层花瓣：line = 中线 [(离轴多远, 多高), …]，w(t) = 半宽，cup = 两边往里兜起多少（占半宽）。
    外面五列点、里面三列点，边上共用；一层合用一块贴图。paint(t, x, 里面吗) → 颜色；
    lift = 法线往上抬多少（瓣底朝下的那截不至于暗成紫色）"""
    T = np.r_[np.linspace(0, .9, rows), 1.]
    C = catmull(np.asarray(line, float), 101)
    M = np.array([[np.interp(t, np.linspace(0, 1, 101), C[:, k]) for k in (0, 1)] for t in T])
    D = unit(np.gradient(M, axis=0))
    NR = np.c_[-D[:, 1], D[:, 0]]                                        # 朝轴心、朝上的那一面
    V, F, UV, FL = [], [], [], []
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(M, axis=0).T))]
    wide = max(w(t) for t in T)
    for j in range(count):
        if skip and j in skip:
            continue
        a = math.radians(360 * j / count + phase)
        out, side = np.array([math.sin(a), -math.cos(a), 0]), np.array([math.cos(a), math.sin(a), 0])
        P = lambda i, x, h: (np.asarray(center, float) + side * w(T[i]) * x + out * (M[i, 0] + NR[i, 0] * (h + cup * w(T[i]) * x * x))
                             + np.array([0, 0, 1.]) * (M[i, 1] + NR[i, 1] * (h + cup * w(T[i]) * x * x)))
        base = len(V)
        rowsv = []
        for i in range(len(T) - 1):
            k = len(V)
            th = thick / 2 * (1 - .5 * T[i])
            for x, h in [(-1, 0), (-.55, -th * .8), (0, -th), (.55, -th * .8), (1, 0)]:
                V.append(P(i, x, h)); UV.append((T[i], .25 + x * .2)); FL.append((x * w(T[i]), s[i]))
            for x, h in [(-1, 0), (0, th), (1, 0)]:
                V.append(P(i, x, h)); UV.append((T[i], .75 + x * .2)); FL.append((x * w(T[i]) + 2.4 * wide, s[i]))
            rowsv.append(k)
        for q in (0, 1):
            V.append(P(len(T) - 1, 0, 0)); UV.append((1., .25 + .5 * q)); FL.append((2.4 * wide * q, s[-1]))
        tip = len(V) - 2
        for a0, b0 in zip(rowsv[:-1], rowsv[1:]):
            for c in range(4):
                F += [[a0 + c, a0 + c + 1, b0 + c + 1], [a0 + c, b0 + c + 1, b0 + c]]
            for c in (5, 6):
                F += [[a0 + c + 1, a0 + c, b0 + c], [a0 + c + 1, b0 + c, b0 + c + 1]]
        e = rowsv[-1]
        F += [[e + c, e + c + 1, tip] for c in range(4)] + [[e + c + 1, e + c, tip + 1] for c in (5, 6)]
    V, F = np.array(V, float), np.array(F)
    c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    # 边上里外两面各算各的法线，再掺一半对面的，边是圆的又不会反过去；往上抬时不许和挨着的面背过去
    keys = [(tuple(q), u[1] > .5) for q, u in zip(np.round(V, 6), UV)]
    acc, touch = {}, [[] for _ in V]
    for t, tri in enumerate(F):
        for q in tri:
            acc[keys[q]] = acc.get(keys[q], 0) + c[t]
            touch[q].append(t)
    fn = unit(c)
    N1 = np.array([unit(unit(acc[k]) + .5 * unit(acc[(k[0], not k[1])]) if (k[0], not k[1]) in acc else acc[k]) for k in keys])
    for i, ts in enumerate(touch):
        for g in (1., .75, .5, .3, .15):
            q = unit(N1[i] + np.array([0, 0, lift * g]))
            if (fn[ts] @ q).min() > .12:
                N1[i] = q
                break
    N1 = _upright(F, fn, N1)
    def layer(ctx, col):
        t, x = np.asarray(ctx.uv, float).T
        ins = x > .5                                                     # 烘焙把第二个数当一圈 0..1，所以外面写在 .05–.45、里面 .55–.95
        return paint(np.clip(t, 0, 1), (x - np.where(ins, .75, .25)) * 5, ins)
    part = Part(name, V, F, skin=Skin('#ffffff', layer), bone=bone, n=N1, uv=np.array(UV),
                dense=dense, keep=True)
    part._flat = np.array(FL, float)
    return part


# ---------- 身上的画 ----------

def wrap(col, poly, yc, R, edge=None, edge_w=.006, soft=.0028, low=None):
    """绕着身子量角度的色块：poly 写右半边 [(从正前方绕过去几度, 高), …]，左右对称；edge = 边上的细线颜色"""
    from kit.paint import _sd_poly2d
    Q = smooth_poly([(math.radians(q[0]) * R, q[1]) + tuple(q[2:]) for q in poly], sym=True)

    def fn(ctx, c):
        x, y, z = np.asarray(ctx.pos, float).T
        u = np.arctan2(x, yc - y) * R
        sd = _sd_poly2d(u.astype(np.float32), z.astype(np.float32), Q)
        a = aa_mask(sd, soft)[:, None]
        k = rgb(col)[None]
        if low is not None:                                              # 底下一弯阴影色：(颜色, 正前方多高, 往两边翘多少)
            b = aa_mask(z - low[1] - low[2] * u * u, .003)[:, None]
            k = k * (1 - b) + rgb(low[0]) * b
        c = c * (1 - a) + k * a
        if edge:
            b = aa_mask(np.abs(sd) - edge_w / 2, .002)[:, None]
            c = c * (1 - b) + rgb(edge) * b
        return c
    return fn


def sideline(col, pts, w):
    """身子两侧的一道线：点是 (前后 y, 高 z)，两头收尖"""
    from kit.puff import _polyline_d
    C = catmull(np.asarray(pts, float), 40)

    def fn(ctx, c):
        x, y, z = np.asarray(ctx.pos, np.float32).T
        d, u = _polyline_d(y, z, C)
        a = (aa_mask(d - w * np.sin(np.pi * np.clip(u * .9 + .05, 0, 1)) ** .7, .002) * (np.abs(x) > .09))[:, None]
        return c * (1 - a) + rgb(col) * a
    return fn


def ovals(col, table):
    """正面投影的椭圆，左右各一个：(x, z, 半长, 半宽, 外头翘起几度)"""
    def fn(ctx, c):
        x, y, z = np.asarray(ctx.pos, float).T
        for px, pz, a, b, deg in table:
            r = math.radians(deg)
            u, v = np.abs(x) - px, z - pz
            p, q = u * math.cos(r) + v * math.sin(r), -u * math.sin(r) + v * math.cos(r)
            d = (np.hypot(p / a, q / b) - 1) * b
            m = (aa_mask(d, .0022) * (ctx.nrm[:, 1] < .1))[:, None]
            c = c * (1 - m) + rgb(col) * m
        return c
    return fn


def fish_eye(side=1, size=128, iris='#5aaad1', dark='#2f5f7c', pupil='#28506b', rim='#432526', r=.74, look=(-.10, 0.), flat=None, wide=.95):
    """白眼珠、大圆眼仁：上深下浅，左上一点大高光；flat = 下眼睑压平在多高（-1..1），外眼角带一小截颊线"""
    from kit.face import VectorCanvas, _brighten
    cv = VectorCanvas(size, size, aa=4)
    s = 1. if side >= 0 else -1.
    R = .88
    eye = cv.sd_ellipse(0, 0, R * wide, R)
    if flat is not None:
        eye = cv.sub(eye, cv.sd_halfplane(0., flat, 0., 1.), k=.06)
    cv.fill(eye, '#ffffff')
    cv.push_clip(eye)
    ix, iy, ir = s * look[0], look[1], r * R
    disc = cv.sd_ellipse(ix, iy, ir * .92, ir)
    cv.fill_gradient(disc, dark, iris, p0=(ix, iy + ir * .55), p1=(ix, iy - ir * .35))
    cv.push_clip(disc)
    cv.fill(cv.sd_ellipse(ix, iy - ir * .72, ir * .72, ir * .42), _brighten(rgb(iris), .30), soft=.04)
    cv.fill(cv.sd_ellipse(ix, iy + ir * .02, ir * .47, ir * .50), pupil)
    cv.pop_clip()
    cv.stroke(disc, pupil, width=.035)
    cv.fill(cv.sd_ellipse(ix - ir * .36, iy + ir * .46, ir * .31, ir * .31), '#ffffff')
    cv.fill(cv.sd_ellipse(ix + ir * .42, iy - ir * .34, ir * .12, ir * .10), '#ffffff', alpha=.9)
    cv.pop_clip()
    if flat is None:
        cv.stroke(eye, rim, width=.10)
    else:
        cv.stroke(eye, rim, width=.085)
        cv.stroke_curve([(-.80, .36), (-.45, .76), (0, .885), (.45, .76), (.80, .36)], rim, w0=.12, w1=.12, taper=.55, samples=30)
    return cv.render()


def ground(cw, frames, floor):
    """这几帧按做好的网格重新贴地：floor(帧) = 最低点放到多高"""
    import bpy
    from mathutils import Vector
    from kit import anim as A
    info = cw.info
    if info.mesh_obj is None:
        return
    ad = info.arm.animation_data
    prev = ad.use_nla if ad else True
    if ad:
        ad.action = None
        ad.use_nla = False
    dg = bpy.context.evaluated_depsgraph_get()
    for f in frames:
        A._apply_frame_pose_live(info, cw, f)
        mz = A._eval_mesh_min_z(info, dg)
        rec = cw._slot('root', f)
        l = Vector(rec['l']) + info._inv3['root'] @ Vector((0, 0, floor(f) - mz))
        rec['l'] = (l.x, l.y, l.z)
    if ad:
        ad.use_nla = prev


def firm(body, bone, k):
    """k(x, y, z) 0..1：这一片有几成改成只跟着 bone 走"""
    a = np.clip(k(*np.asarray(body.v, float).T), 0, 1)
    for b in list(body.w):
        body.w[b] = (np.asarray(body.w[b], float) * (1 - a) + (a if b == bone else 0)).astype(np.float32)
    return body


def stick(part, body, at, n=12):
    """整块零件的权重 = 身子上离 at 最近的几个点的平均：扭头、点头时不会从底下那圈皮肤上滑开"""
    d = ((np.asarray(body.v, float) - np.asarray(at, float)) ** 2).sum(1)
    k = np.argsort(d)[:n]
    part.w = {b: np.full(len(part.v), float(np.asarray(w)[k].mean()), np.float32) for b, w in body.w.items() if np.asarray(w)[k].mean() > .004}
    part.bone = None
    return part


def hold(cw, bone, frame, most):
    """这一帧这根骨头最多转 most 度（只缩小，不改方向）"""
    from mathutils import Quaternion
    rec = cw._data.get(bone, {}).get(int(frame))
    if rec is None:
        return
    ax, an = Quaternion(rec['q']).to_axis_angle()
    if an > math.pi:
        an -= 2 * math.pi
    lim = math.radians(most)
    if abs(an) > lim:
        rec['q'] = tuple(Quaternion(ax, math.copysign(lim, an)))


def mimic(cw, bone, lead, k):
    """bone 每一帧照着 lead 的转动转 k(世界转轴, 度数) 成"""
    from mathutils import Quaternion
    back = cw.info._inv3[lead].inverted()
    for f in range(1, cw.span + 2):
        rec = cw._data.get(lead, {}).get(f)
        if rec is None:
            continue
        ax, an = Quaternion(rec['q']).to_axis_angle()
        if an > math.pi:
            an -= 2 * math.pi
        w = back @ ax
        cw._slot(bone, f)['q'] = (1., 0., 0., 0.)                       # 动作库自己给它的转动先清掉
        add_turn(cw, bone, f, tuple(w), math.degrees(an) * k(np.array(w), an))


def inkring(clay, w, col='#3b1c18', soft=.0022):
    """皮肤上离另一块黏土不到 w 的地方描一圈墨线：贴着根，一圈不断，转到哪边都没有白缝"""
    def fn(ctx, c):
        a = aa_mask(clay.eval(ctx.pos) - w, soft)[:, None]
        return c * (1 - a) + rgb(col) * a
    return fn

