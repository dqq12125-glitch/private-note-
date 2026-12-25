# 冰雹龙、跳跳电虫、喷气隼这几只返工时自己用的小工具（只在文件里被叫到时才生效，不改工具箱）
#   plate(w, …)        照 Puff 的剪影直接铺三角的薄片：边是一条顺的线，没有锯齿
#   lift_eyes(m, d)    眼睛贴片整片再抬一点，下沿不会陷进腮帮子
#   turns(cw, …)       某个动作里给某根骨头多转几度（按进度给曲线）
#   low_lift(cw, …)    量真的网格：哪一帧穿到地底下就把整只抬上来
import math
from kit import *
from kit.motion import add_turn


def _thin(P, eps):
    """闭合折线抽稀：弯的地方点密，直的地方点疏，尖角留着"""
    n = len(P)
    keep = set()

    def go(i, j):
        if j - i < 2:
            return
        a, b = P[i % n], P[j % n]
        q = np.array([P[k % n] for k in range(i + 1, j)])
        e = b - a
        L = max(np.hypot(*e), 1e-9)
        t = np.clip(((q - a) @ e) / L ** 2, 0, 1)
        d = np.linalg.norm(q - a - t[:, None] * e, axis=1)
        k = int(d.argmax())
        if d[k] > eps:
            keep.add((i + 1 + k) % n)
            go(i, i + 1 + k)
            go(i + 1 + k, j)
    i0 = int(np.argmin(P[:, 1]))
    i1 = int(np.argmax(np.linalg.norm(P - P[i0], axis=1)))
    i1 = i1 if i1 > i0 else i1 + n
    keep |= {i0, i1 % n}
    go(i0, i1)
    go(i1, i0 + n)
    return P[sorted(keep)]


def plate(w, name, skin, bone='body', eps=.0014, maxseg=.09, grid=.075, inset=.012, half=None, line=1., fill=False):
    """照 Puff 的剪影直接铺三角的薄片：边是一条圆滑的线（不经过体素和减面，不会有锯齿），中间鼓、边上薄。
    eps = 边最多偏离剪影多少；grid = 里面的点隔多远（要能弯就密一点）；half = 中间厚度的一半；
    fill = 三个角全在边上的三角补一个中间点（缺口深的羽毛不补会有一块反光的斑）"""
    from mathutils.geometry import delaunay_2d_cdt
    from mathutils import Vector
    half = half or w.half
    P0 = _thin(np.asarray(w.poly, float), eps)
    rim = []
    for a, b in zip(P0, np.roll(P0, -1, 0)):
        k = max(1, int(math.ceil(np.linalg.norm(b - a) / maxseg)))
        rim += [a + (b - a) * i / k for i in range(k)]
    rim = np.array(rim)
    if np.sum(rim[:, 0] * np.roll(rim[:, 1], -1) - np.roll(rim[:, 0], -1) * rim[:, 1]) < 0:
        rim = rim[::-1]
    n = len(rim)
    e1, e2 = unit(rim - np.roll(rim, 1, 0)), unit(np.roll(rim, -1, 0) - rim)
    out = unit(np.c_[e1[:, 1], -e1[:, 0]] + np.c_[e2[:, 1], -e2[:, 0]])
    from kit.paint import _sd_poly2d
    sd = lambda q: _sd_poly2d(q[:, 0].astype(np.float32), q[:, 1].astype(np.float32), w.poly)
    ins = rim - out * inset
    ins = ins[sd(ins) < -inset * .72]
    lo, hi = rim.min(0), rim.max(0)
    g = [(x + (grid / 2 if j % 2 else 0), y) for j, y in enumerate(np.arange(lo[1] + grid * .3, hi[1], grid * .87))
         for x in np.arange(lo[0], hi[0], grid)]
    g = np.array(g)
    g = g[sd(g) < -(inset + grid * .42)]
    inner = [ins]
    for q in g:
        if np.linalg.norm(ins - q, axis=1).min() > grid * .38:
            inner.append(q[None])
    inn = np.concatenate(inner)
    allp = np.concatenate([rim, inn])
    vs, _, fs, ov, _, _ = delaunay_2d_cdt([Vector(q) for q in allp], [(i, (i + 1) % n) for i in range(n)], [], 1, 1e-6)
    for _ in range(3 if fill else 0):
        P = np.array([tuple(v) for v in vs])
        on = np.array([any(k < n for k in o) if o else False for o in ov])
        add = []
        for a, b, c in fs:
            if on[a] and on[b] and on[c]:
                q = (P[a] + P[b] + P[c]) / 3
                if sd(q[None])[0] < -inset * .55 and all(np.linalg.norm(q - z) > inset * 1.2 for z in add):
                    add.append(q)
        if not add:
            break
        allp = np.concatenate([allp, np.array(add)])
        vs, _, fs, ov, _, _ = delaunay_2d_cdt([Vector(q) for q in allp], [(i, (i + 1) % n) for i in range(n)], [], 1, 1e-6)
    P = np.array([tuple(v) for v in vs])
    isrim = np.array([any(k < n for k in o) if o else False for o in ov])
    s = np.minimum(sd(P), 0)
    t = np.clip(-s / w.puff_w, 0, 1)
    h = np.where(isrim, 0, half * (.45 + .55 * np.sqrt(1 - (1 - t) ** 2)))
    m = len(P)
    top = list(range(m))
    bot, V, N = [], [w.at(x, y, z) for (x, y), z in zip(P, h)], []
    ex = 1e-3
    gx = (np.minimum(sd(P + (ex, 0)), 0) - np.minimum(sd(P - (ex, 0)), 0)) / (2 * ex)
    gy = (np.minimum(sd(P + (0, ex)), 0) - np.minimum(sd(P - (0, ex)), 0)) / (2 * ex)
    slope = np.where(t < 1, .35, 0) * (half / max(w.puff_w, 1e-3))
    X_, Y_, Z_ = w.M[:, 0], w.M[:, 1], w.M[:, 2]
    for i in range(m):
        cz = np.array((-2 * w.cup * P[i, 0], 0, 1.)) + (gx[i] * slope[i], gy[i] * slope[i], 0)
        if isrim[i]:
            j = int(np.argmin(np.linalg.norm(rim - P[i], axis=1)))
            cz = np.array((out[j, 0], out[j, 1], 0))
        N.append(unit(w.M @ cz))
    for i in range(m):
        if isrim[i]:
            bot.append(i)
        else:
            bot.append(len(V))
            V.append(w.at(P[i, 0], P[i, 1], -h[i]))
            cz = np.array((-2 * w.cup * P[i, 0], 0, 1.)) - (gx[i] * slope[i], gy[i] * slope[i], 0)
            N.append(-unit(w.M @ cz))
    F = []
    for f in fs:
        a, b, c = f
        A = np.cross(P[b] - P[a], P[c] - P[a])
        if abs(A) < 1e-9:
            continue
        if A < 0:
            b, c = c, b
        F.append([top[a], top[b], top[c]])
        F.append([bot[a], bot[c], bot[b]])
    V = np.array(V)
    uv = np.c_[np.clip(w.local(V)[1] / max(w.len, 1e-6), 0, 1), np.full(len(V), .5)]
    p = Part(name, V, F, skin=skin, bone=bone, n=np.array(N), uv=uv, line=line)
    print('plate', name, len(F), 'tris')
    return p


def lift_eyes(m, d=.003, rim=.003):
    """中间抬 d，最外一圈往肉里按 rim：下沿不陷进腮帮子，从侧后方也看不到贴片的背面"""
    for p in m.parts:
        if p.name in ('eye.L', 'eye.R') and p.img is not None:
            n = np.asarray(p.n if p.n is not None else np.tile((0., -1., 0.), (len(p.v), 1)), float)
            n = n / np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
            cnt = {}
            for q in p.f:
                for a, b in zip(q, list(q[1:]) + [q[0]]):
                    e = (min(int(a), int(b)), max(int(a), int(b)))
                    cnt[e] = cnt.get(e, 0) + 1
            edge = sorted({i for e, c in cnt.items() if c == 1 for i in e})
            k = np.full(len(p.v), float(d))
            k[edge] = -rim
            p.v = np.asarray(p.v, float) + n * k[:, None]


def turns(cw, bone, axis, keys):
    """keys = [(进度 0..1, 度数), …]，中间直线过渡"""
    k = np.asarray(keys, float)
    for f in range(1, cw.span + 2):
        add_turn(cw, bone, f, axis, float(np.interp((f - 1) / cw.span, k[:, 0], k[:, 1])))


def low_lift(cw, floor=0., bone='root', smooth=2):
    """每帧量网格最低点，低于 floor 就把 bone 往上抬那么多；抬多少再前后抹匀一点，不会一跳一跳"""
    import bpy
    from kit import anim as A
    dg = bpy.context.evaluated_depsgraph_get()
    n = cw.span + 1
    up = np.zeros(n)
    for f in range(1, n + 1):
        A._apply_frame_pose_live(cw.info, cw, f)
        up[f - 1] = max(0., floor - A._eval_mesh_min_z(cw.info, dg))
    if up.max() < 1e-4:
        return
    if smooth:                                              # 先往两边铺开取最大，再取平均：抹匀以后仍然够高
        w = 2 * smooth + 1
        pad = np.pad(up, smooth, mode='wrap' if cw.loop else 'edge')
        mx_ = np.array([pad[i:i + w].max() for i in range(n)])
        pad = np.pad(mx_, smooth, mode='wrap' if cw.loop else 'edge')
        up = np.array([pad[i:i + w].mean() for i in range(n)])
    for f in range(1, n + 1):
        rec = cw._slot(bone, f)
        d = cw.info.local_vec(bone, (0, 0, float(up[f - 1])))
        rec['l'] = tuple(a + b for a, b in zip(rec['l'], d))
