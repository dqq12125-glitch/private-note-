# 第 66 批（火锅怪、山巅花、水洼仔、雨水獭、雪铃花）自用的小工具（下划线开头，all.js 不会把它当怪兽）：
# 1. seat_face：眼睛、嘴的贴片整片浮在皮肤外面一点点。原来的 sink_rim 把边按进肉里，粗格子下三四成的眼睛埋住了，
#    边上成了锯齿；这里在贴片上密密取点量离皮肤多高，低了就抬，直到哪儿都不低于 lo；闭眼、挨打、晕眼片再压在眼睛外面。
# 2. rigid_face：脸那一块皮肤只跟一根骨头走，点头、挥手时眼睛和皮肤一起动，不会一深一浅。
# 3. steer：整条重写一根骨头的转动（胳膊往前伸，不往上举过锅的环耳）；no_dig：哪一帧有东西插进地里就把整只抬上来；
#    still：飘着的道具骨头不许离开原位；on_side：从斜侧面看过去画线（石缝）。
import math
import numpy as np
from kit import *
from kit.export import _triangulate

__all__ = ['seat_face', 'rigid_face', 'steer', 'no_dig', 'still', 'on_side', 'again',
           'thorns', 'snap_w', 'tail_skin', 'wag', 'clean_uv']

_B = np.array([(a / 4, b / 4, 1 - (a + b) / 4) for a in range(5) for b in range(5 - a)])


def _tree(v, f):
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    T = _triangulate(np.asarray(v, float), f)
    return BVHTree.FromPolygons([Vector(map(float, p)) for p in v], [tuple(int(i) for i in t) for t in T])


def _over(tree, S, D, reach=.09):
    """点 S 沿 D（朝外）离皮肤多高；打不到的给 nan"""
    from mathutils import Vector
    out = np.full(len(S), np.nan)
    for i, (s, d) in enumerate(zip(S, D)):
        d = Vector(map(float, d)).normalized()
        hit = tree.ray_cast(Vector(map(float, s)) + d * reach, -d, reach * 2)
        if hit[0] is not None:
            out[i] = hit[3] - reach
    return out


def _round(p):
    """方的眼睛贴片收成椭圆（四个角按格子插值往里挪，图跟着走）：角上那一小块皮肤色就不会盖住嘴角"""
    n = int(round(math.sqrt(len(p.v))))
    if n * n != len(p.v) or n < 3:
        return
    g = np.linspace(-1, 1, n)
    sx, sy = np.meshgrid(g, g)
    u = (sx * np.sqrt(1 - .5 * sy ** 2) + 1) / 2 * (n - 1)
    v = (sy * np.sqrt(1 - .5 * sx ** 2) + 1) / 2 * (n - 1)
    i, j = np.clip(np.floor(u).astype(int), 0, n - 2), np.clip(np.floor(v).astype(int), 0, n - 2)
    a, b = (u - i)[..., None], (v - j)[..., None]
    for k in ('v', 'n', 'img_uv', 'uv'):
        x = getattr(p, k, None)
        if x is None:
            continue
        x = np.asarray(x, float).reshape(n, n, -1)
        y = (x[j, i] * (1 - a) + x[j, i + 1] * a) * (1 - b) + (x[j + 1, i] * (1 - a) + x[j + 1, i + 1] * a) * b
        setattr(p, k, (unit(y) if k == 'n' else y).reshape(n * n, -1))


def _push(v, n, tri, floors, rounds=10):
    """floors = [(哪块面, 至少高出多少), …]：在每个三角形上密密取点，哪里不够高就抬哪里的角"""
    for _ in range(rounds):
        S = np.einsum('kb,nbd->nkd', _B, v[tri]).reshape(-1, 3)
        D = np.einsum('kb,nbd->nkd', _B, n[tri]).reshape(-1, 3)
        lack = np.zeros((len(tri), len(_B)))
        for tree, lo in floors:
            h = _over(tree, S, D).reshape(len(tri), -1)
            lack = np.maximum(lack, np.where(np.isnan(h), 0, lo - h))
        if lack.max() < 2e-5:
            break
        up = np.zeros(len(v))
        for t, row in zip(tri, lack):
            for j in range(3):                                           # 离哪个角近，就主要抬哪个角
                up[t[j]] = max(up[t[j]], float((row * np.clip(_B[:, j] * 1.7, 0, 1)).max()))
        v = v + n * up[:, None]
    return v


def _seat(p, skin, lo, hi, more=()):
    v, n = np.asarray(p.v, float).copy(), unit(np.asarray(p.n, float))
    h = _over(skin, v, n)
    ok = ~np.isnan(h)
    v[ok] += n[ok] * (hi - h[ok])[:, None]                                # 先让每个格点自己离皮肤 hi
    p.v = _push(v, n, _triangulate(v, p.f), [(skin, lo)] + list(more))


def _join(parts):
    v, f, k = [], [], 0
    for p in parts:
        v.append(np.asarray(p.v, float))
        f += [[int(i) + k for i in q] for q in p.f]
        k += len(p.v)
    return _tree(np.concatenate(v), f)


def _skin_normals(body, pts):
    """皮肤在这些点底下的（圆滑）法线：贴片用同一套，明暗就和周围接得上，看不出一块方的"""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    from mathutils.interpolate import poly_3d_calc
    v = np.asarray(body.v, float)
    T = _triangulate(v, body.f)
    if body.n is not None:
        n = np.asarray(body.n, float)
    else:
        c = np.cross(v[T[:, 1]] - v[T[:, 0]], v[T[:, 2]] - v[T[:, 0]])
        n = np.zeros_like(v)
        for j in range(3):
            np.add.at(n, T[:, j], c)
        n = unit(n)
    V = [Vector(map(float, q)) for q in v]
    tree = BVHTree.FromPolygons(V, [tuple(int(i) for i in t) for t in T])
    out = []
    for q in pts:
        loc, _, i, _ = tree.find_nearest(Vector(map(float, q)))
        w = poly_3d_calc([V[j] for j in T[i]], loc)
        out.append(sum(n[j] * k for j, k in zip(T[i], w)))
    return unit(np.array(out))


def seat_face(m, body, lo=.0026, hi=.0040, lid=.0020, mouth=(.0018, .0030)):
    """眼睛贴片收成椭圆、贴好在 body 外面；嘴略低一点，眼睛压在嘴那块皮肤色的上面；眼皮、挨打、晕眼片再高过眼睛 lid"""
    skin = _tree(body.v, body.f)
    lips = [p for p in m.parts if p.img is not None and p.name.startswith('mouth')]
    eyes = [p for p in m.parts if p.img is not None and p.name.startswith('eye')]
    for p in lips:
        _seat(p, skin, *mouth)
        p.n = _skin_normals(body, p.v)
    over = [(_join(lips), .0012)] if lips else []
    for p in eyes:
        _round(p)
        _seat(p, skin, lo, hi, over)
    if not eyes:
        return
    cover = [(_join(eyes), lid), (skin, lo)] + over
    for p in m.parts:
        b = p.bone
        if p.img is None or b not in m.bones or not (b.startswith('lid') or b in ('prop.hit', 'prop.faint')):
            continue
        H, T = (np.asarray(x, float) for x in m.bones[b][1:])
        show = T + 2 * (np.asarray(p.v, float) - H)                      # 弹出来以后在哪
        show = _push(show, unit(np.asarray(p.n, float)), _triangulate(show, p.f), cover)
        p.v = H + .5 * (show - T)
        p.n = _skin_normals(body, show)


def rigid_face(body, bone, z0, z1, others=(), y=None):
    """z0 → z1 之间（可再限定 y 以前）慢慢过渡，往上全归 bone；others 给了就只收走这几根的权重"""
    v = np.asarray(body.v, float)
    k = smoothstep(z0, z1, v[:, 2])
    if y is not None:
        k = k * smoothstep(y[1], y[0], v[:, 1])
    w = {b: np.asarray(a, float).copy() for b, a in body.w.items()}
    tot = sum(w.values())
    take = np.zeros(len(v))
    for b in list(w):
        if b == bone or (others and b not in others):
            continue
        d = w[b] * k
        w[b] = w[b] - d
        take += d
    w[bone] = w.get(bone, np.zeros(len(v))) + take
    body.w = {b: a.astype(np.float32) for b, a in w.items()}
    return body


def steer(cw, bone, table):
    """整条重写一根骨头的转动：table = [(进度, (绕 X, 绕 Y, 绕 Z 几度)), …]，中间圆滑过渡"""
    u = np.array([t for t, _ in table], float)
    r = np.array([a for _, a in table], float)
    for f in range(1, cw.span + 2):
        t = (f - 1) / cw.span
        i = int(np.clip(np.searchsorted(u, t, side='right') - 1, 0, len(u) - 2))
        q = float(np.clip((t - u[i]) / (u[i + 1] - u[i]), 0, 1))
        q = q * q * (3 - 2 * q)
        a = r[i] * (1 - q) + r[i + 1] * q
        cw.set(f, bone, rot=[((1, 0, 0), math.radians(a[0])), ((0, 1, 0), math.radians(a[1])), ((0, 0, 1), math.radians(a[2]))])


def no_dig(cw, lo=.0012):
    """每一帧量网格最低点，低于 lo 就把整只抬上来（抬脚、尾巴尖、爪子都算）"""
    import bpy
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
    for f in range(1, cw.span + 2):
        A._apply_frame_pose_live(info, cw, f)
        z = A._eval_mesh_min_z(info, dg)
        if z < lo:
            rec = cw._slot('root', f)
            rec['l'] = tuple(float(a + b) for a, b in zip(rec['l'], info.local_vec('root', (0, 0, lo - z))))
    if ad:
        ad.use_nla = prev


def still(cw, bone, total=None):
    """道具骨头只许转不许跑：位移清零（花离开头顶就悬空了）；total 给了就顺便夹住转动"""
    from mons._mon34 import limit
    for rec in cw._data.get(bone, {}).values():
        rec['l'] = (0., 0., 0.)
    if total is not None:
        limit(cw, bone, total=total)


def on_side(col, curves, dir, w=.005, facing=.12, both=True, prim=None):
    """从 dir 那边看过去画线：curves = [[(横, 高), …], …]，横 = 沿水平方向（dir 的右手边）离原点多远；只画朝着 dir 的那面"""
    from kit.paint import aa_mask
    d = unit(np.asarray(dir, float))
    h = unit(np.cross((0, 0, 1), d))
    cs = [catmull(np.asarray(c, float), max(len(c) * 5, 8)) for c in curves]

    def layer(ctx, cur):
        out = np.zeros(len(ctx.pos), np.float32)
        for s in ((1, -1) if both else (1,)):
            P, N = ctx.pos * np.array([s, 1, 1]), ctx.nrm * np.array([s, 1, 1])
            q = np.stack([P @ h, P[:, 2]], 1)
            see = N @ d > facing
            if both:
                see = see & (P[:, 0] > 0)
            for C in cs:
                near = np.where(see & np.all((q > C.min(0) - .02) & (q < C.max(0) + .02), 1))[0]
                if not len(near):
                    continue
                g = q[near]
                best, u = np.full(len(g), 9.), np.zeros(len(g))
                for i in range(len(C) - 1):
                    e = C[i + 1] - C[i]
                    t = np.clip(((g - C[i]) @ e) / max(e @ e, 1e-12), 0, 1)
                    k = np.linalg.norm(g - C[i] - t[:, None] * e, axis=1)
                    u = np.where(k < best, (i + t) / (len(C) - 1), u)
                    best = np.minimum(best, k)
                ww = w * np.sin(np.pi * np.clip(u * .8 + .1, 0, 1)) ** .5
                out[near] = np.maximum(out[near], aa_mask((best - ww).astype(np.float32), .002))
        if prim is not None:
            out = out * np.isin(ctx.prim, np.atleast_1d(prim))
        return mix(cur, col, out[:, None])
    return layer


def again(part, a, b, name, skin, bone=None):
    """同一个剪影厚片再摆一片：part 是照 Puff a 做好的，搬到 Puff b 的位置和朝向（形状必须一样），省得每片都重新建"""
    import copy
    p = copy.copy(part)
    p.name, p.skin, p.bone = name, skin, bone or part.bone
    p.v = (np.asarray(part.v, float) - a.o) @ a.M @ b.M.T + b.o
    p.n = np.asarray(part.n, float) @ a.M @ b.M.T
    p.uv = part.uv.copy()
    p._clay = None
    return p


def snap_w(body, lo=.05, step=16):
    """权重去掉零头、取成 1/16 的整数倍：看不出差别，发布版能小一两 KB"""
    names = list(body.w)
    W = np.stack([np.asarray(body.w[b], float) for b in names], 1)
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    W[W < lo] = 0
    W = np.round(W / np.maximum(W.sum(1, keepdims=True), 1e-9) * step) / step
    W[W.sum(1) == 0, 0] = 1
    W /= W.sum(1, keepdims=True)
    body.w = {b: W[:, j].astype(np.float32) for j, b in enumerate(names) if W[:, j].max() > 0}
    return body


def thorns(name, items, col, tip, bone, sides=5, line=1.):
    """一串圆头尖爪并成一个零件：items = [(根, 朝哪, 多长, 根部多粗[, 压扁]), …]；中间一圈鼓一点，像原画那种厚厚的脚趾尖。
    每根只有十来个点，共用一张从根到尖变亮的小图（发布版很省）"""
    V, N, F, UV = [], [], [], []
    for it in items:
        o, d, L, r = np.asarray(it[0], float), unit(np.asarray(it[1], float)), float(it[2]), float(it[3])
        sq = float(it[4]) if len(it) > 4 else 1.
        u = unit(np.cross((0, 0, 1) if abs(d[2]) < .9 else (0, 1, 0), d))
        w = np.cross(d, u)
        k = len(V)
        a = 2 * np.pi * (np.arange(sides) + .5) / sides
        for h, q, rho, lean in ((-.5 * r, 1., .46, -.14), (.52 * L, .74, .27, .5)):
            for t in a:
                e = u * np.cos(t) + w * np.sin(t) * sq
                V.append(o + d * h + e * r * q)
                N.append(unit(unit(e) + d * lean))
                UV.append((.5 + rho * np.cos(t), .5 + rho * np.sin(t)))
        V.append(o + d * L)
        N.append(d)
        UV.append((.5, .5))
        n = sides
        for i in range(n):
            j = (i + 1) % n
            F += [[k + i, k + j, k + n + j], [k + i, k + n + j, k + n + i], [k + n + i, k + n + j, k + 2 * n]]
        F += [[k, k + i + 1, k + i] for i in range(1, n - 1)]
    g = np.linspace(-1, 1, 24)
    x, y = np.meshgrid(g, g)
    t = smoothstep(.95, .25, np.hypot(x, y))[..., None]
    c = rgb(col) * (1 - t) + rgb(tip) * t
    img = np.dstack([np.clip(np.round(c * 255), 0, 255), np.full((24, 24), 255)]).astype(np.uint8)
    p = Part(name, np.array(V), F, skin=Skin(col), bone=bone, n=np.array(N), keep=True, line=line, img=img, img_uv=np.array(UV))
    p.uv = np.zeros((len(V), 2))
    return p


def tail_skin(body, b1, b2, root, bend, z=(.22, .34), x=(.10, .15), skip=()):
    """尾巴和身子是同一块黏土：背后往后 root=(y0, y1) 之间慢慢从身子换成 b1，bend=(y0, y1) 之间从 b1 换成 b2；
    z 以上（后背）、x 以外（胯）不许归尾巴，过了 y1 就不再限制；skip = 腿脚的零件号，一点都不许分给尾巴"""
    v = np.asarray(body.v, float)
    X, Y, Z = np.abs(v[:, 0]), v[:, 1], v[:, 2]
    k = smoothstep(root[0], root[1], Y) * smoothstep(z[1], z[0], Z)
    k = k * np.maximum(smoothstep(x[1], x[0], X), smoothstep(root[1] - .03, root[1] + .05, Y))
    if len(skip) and body.prim is not None:
        k = k * ~np.isin(body.prim, skip)
    t = smoothstep(bend[0], bend[1], Y)
    w = {b: np.asarray(a, float) for b, a in body.w.items() if b not in (b1, b2)}
    tot = np.maximum(sum(w.values()), 1e-6)
    out = {b: a / tot * (1 - k) for b, a in w.items()}
    # 只剩尾巴权重的点（黏土里就是尾巴那一段）全归尾巴
    lone = sum(w.values()) < 1e-3
    k = np.where(lone, 1., k)
    out[b1], out[b2] = k * (1 - t), k * t
    body.w = {b: a.astype(np.float32) for b, a in out.items()}
    return body


def wag(cw, a=9, b=13, n=2, up=3):
    """尾巴左右摆得一样多，开头正好在正中"""
    for f in range(1, cw.span + 2):
        t = 2 * math.pi * (f - 1) / cw.span
        for i, (bone, d) in enumerate((('tail1', a), ('tail2', b))):
            cw.set(f, bone, rot=[((0, 0, 1), math.radians(d * math.sin(n * t))),
                                 ((1, 0, 0), math.radians(up * (1 + i) * math.sin((1 + i) * n * t)))])


def _over_uv(uv, res=420):
    """一块展开图里自己压自己的三角：按次序往格子里涂，压到别的（不挨着的）三角的那些返回 True"""
    q = (uv - uv.reshape(-1, 2).min(0)) / max(np.ptp(uv.reshape(-1, 2), axis=0).max(), 1e-9) * res
    q = q + (q.mean(1, keepdims=True) - q) * .08
    own = np.full((res + 2, res + 2), -1, np.int32)
    bad = np.zeros(len(uv), bool)
    for t, (a, b, c) in enumerate(q):
        d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-6:
            continue
        lo, hi = np.floor(np.minimum(np.minimum(a, b), c)).astype(int), np.ceil(np.maximum(np.maximum(a, b), c)).astype(int)
        y, x = np.mgrid[lo[1]:hi[1] + 1, lo[0]:hi[0] + 1]
        px, py = x + .5 - a[0], y + .5 - a[1]
        u = (px * (c[1] - a[1]) - (c[0] - a[0]) * py) / d
        v = ((b[0] - a[0]) * py - px * (b[1] - a[1])) / d
        m = (u > 0) & (v > 0) & (u + v < 1)
        o = own[y[m], x[m]]
        if (o >= 0).sum() >= 2:
            bad[t] = True
        else:
            own[y[m], x[m]] = t
    return bad


def clean_uv(part):
    """自动展开有时把肚皮和腿的底面叠在同一块贴图上（肚子上一块蓝、脚底一块黄）：
    叠了的那块按零件拆开，拆完还叠就把压着的三角单独拿出来。最后一步再调用"""
    from kit.export import _smart_project_part, _split_uv_islands
    v = np.asarray(part.v, float)
    tris = np.asarray(_triangulate(v, part.f), int)
    uv = np.asarray(_smart_project_part(v, tris), float)
    kind = np.asarray(part.prim)[tris].max(1) if part.prim is not None else np.zeros(len(tris), int)
    todo, fixed = [(np.asarray(c), 0) for c in _split_uv_islands(uv)], 0
    while todo:
        c, lv = todo.pop()
        bad = _over_uv(uv[c])
        if not bad.any():
            if lv:
                fixed += 1
                uv[c] += (1.5 * (fixed % 9), 1.5 * (fixed // 9))
        elif lv == 0 and len(np.unique(kind[c])) > 1:
            todo += [(c[kind[c] == k], 1) for k in np.unique(kind[c])]
        else:
            todo += [(c[~bad], lv + 1), (c[bad], lv + 1)]
    key = np.c_[tris.reshape(-1, 1), np.round(uv.reshape(-1, 2) * 1e5).astype(int)]
    new, inv = np.unique(key, axis=0, return_inverse=True)
    i = new[:, 0]
    part.v, part.f = v[i], np.asarray(inv).reshape(-1, 3)
    for k in ('n', 'uv', 'prim', '_ao', 'line', 'glow'):
        a = getattr(part, k, None)
        if a is not None and np.ndim(a) and len(a) == len(v):
            setattr(part, k, np.asarray(a)[i])
    if part.w:
        part.w = {b: np.asarray(a)[i] for b, a in part.w.items()}
    part._flat = new[:, 1:] / 1e5
    return part
