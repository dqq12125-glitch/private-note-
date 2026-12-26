# 第 43 批两只坐骑（天空龙、风暴鹰）自用的小工具（下划线开头，all.js 不会把它当怪兽）：
# 1. 动作按「约定的几帧」打关键帧，中间走圆弧插值：几条动作、几根骨头共用同一串时间，文件小，
#    幅度再小也不会被抽稀抽没（以前放宽容差，6 度以下的摆动整个没了）；
# 2. 背带、挎包、水晶贴着皮肤走：抄它底下那块身子的权重；
# 3. 把一个零件上的零面积小碎面并掉。
import numpy as np
from kit.anim import _ClipWriter, _rdp_indices
from mons._fly43 import Pose


def _slerp(a, b, t):
    c = float(a @ b)
    if c < 0:
        b, c = -b, -c
    if 1 - c < 1e-6:
        q = a * (1 - t) + b * t
        return q / np.linalg.norm(q)
    o = np.arccos(min(c, 1.))
    return (np.sin((1 - t) * o) * a + np.sin(t * o) * b) / np.sin(o)


def _refill(cw, bone, key, idx):
    """这根骨头这条通道只留 idx 那几帧，别的帧按（圆弧）插值重填"""
    d = cw._data[bone]
    fr = sorted(d)
    v = np.array([d[f][key] for f in fr], float)
    if key == 'q':
        for i in range(1, len(v)):
            if v[i] @ v[i - 1] < 0:
                v[i] = -v[i]
    for a, b in zip(idx[:-1], idx[1:]):
        for i in range(a, b + 1):
            t = (i - a) / (b - a)
            w = _slerp(v[a], v[b], t) if key == 'q' else v[a] * (1 - t) + v[b] * t
            d[fr[i]][key] = tuple(float(x) for x in w)


def key_at(cw, frames):
    """所有骨头都只在 frames（从 1 数）这几帧打关键帧，中间插值"""
    for b in list(cw._data):
        fr = sorted(cw._data[b])
        idx = [fr.index(f) for f in frames]
        for k in 'qls':
            _refill(cw, b, k, idx)
        cw._exact_bones.add(b)


def tidy(cw, skip=(), tol=(.0045, .0085, .0065)):
    """原有动作：抽稀的容差一点不变，只是整条动作的骨头共用同一串关键帧（每个时间表要占一百多个字节，
    以前一条动作十几个），中间走圆弧插值。姿势和原来差不到容差那么多，省下来的地方给贴图"""
    use, fr0 = [], list(range(1, cw.span + 2))
    for b in list(cw._data):
        if b in cw._exact_bones or b.startswith(skip) or sorted(cw._data[b]) != fr0:
            continue
        d = cw._data[b]
        for k, tl in zip('lqs', tol):
            v = np.array([d[f][k] for f in fr0], float)
            if k == 'q':
                for i in range(1, len(v)):
                    if v[i] @ v[i - 1] < 0:
                        v[i] = -v[i]
            if np.abs(v - v[0]).max() > 1e-5:
                use.append(v / tl)                                   # 按容差归一：1 = 刚好到容差
        cw._exact_bones.add(b)
    if not use:
        return
    idx = _rdp_indices(fr0, np.concatenate(use, 1), 1.)
    for b in list(cw._data):
        if b in cw._exact_bones and not b.startswith(('lid.', 'prop.hit', 'prop.faint')) and sorted(cw._data[b]) == fr0:
            for k in 'lqs':
                _refill(cw, b, k, idx)


def steps(span, n):
    """1..span+1 里匀着取 n 段"""
    return [1 + int(round(span * i / n)) for i in range(n + 1)]


def ride_clips(m, table, fix=None, skip=()):
    """table = {名字: (帧数, 循环吗, 关键帧列表, fn(P, u))}；fix(cw) 改原有的标准动作"""
    from kit.motion import clip_tweak

    def hook(cw):
        if cw.name in table:
            return
        if fix:
            fix(cw)
        tidy(cw, skip=skip if cw.name in ('walk', 'run') else (), **({'tol': (.0018, .0022, .0065)} if cw.name == 'faint' else {}))
        if cw.name != 'happy':
            return
        for name, (span, loop, keys, fn) in table.items():
            a = _ClipWriter(cw.info, name, span, loop=loop)
            for f in range(1, span + 2):
                fn(Pose(a, f), (f - 1) / span)
            key_at(a, keys)
            a.commit()
    return clip_tweak(m, hook)


def _near(body, pts):
    """每个点在身子表面最近的那块三角形：(顶点号 ×3, 占比 ×3)"""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    from mathutils.interpolate import poly_3d_calc
    F = []
    for q in body.f:
        q = [int(i) for i in q]
        F += [q] if len(q) == 3 else [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
    V = [Vector(map(float, v)) for v in body.v]
    T = BVHTree.FromPolygons(V, F)
    out = []
    for p in pts:
        loc, _, i, _ = T.find_nearest(Vector(map(float, p)))
        out.append((F[i], poly_3d_calc([V[j] for j in F[i]], loc)))
    return out


def ride_skin(part, body, at=None):
    """零件跟着皮肤走：每个点抄身子上最近那一点的权重；at 给一个点，就整块都用那一点的权重（硬的挂件不变形）"""
    n = len(part.v)
    hits = _near(body, [at] if at is not None else part.v)
    w = {}
    for b, a in body.w.items():
        a = np.asarray(a, float)
        x = np.array([sum(a[i] * k for i, k in zip(ii, kk)) for ii, kk in hits])
        x = np.full(n, x[0]) if at is not None else x
        if x.max() > .004:
            w[b] = x.astype(np.float32)
    part.w, part.bone = w, None
    return part


def sink_rim(parts, d=.003):
    """脸上贴片最外一圈往肉里按一点：边上本来就是皮肤色，正面看不出来，从侧后方也不会露出贴片的背面"""
    for p in parts:
        cnt = {}
        for q in p.f:
            for a, b in zip(q, list(q[1:]) + [q[0]]):
                e = (min(int(a), int(b)), max(int(a), int(b)))
                cnt[e] = cnt.get(e, 0) + 1
        rim = sorted({i for e, c in cnt.items() if c == 1 for i in e})
        n = np.asarray(p.n, float) if p.n is not None else np.tile((0., -1., 0.), (len(p.v), 1))
        p.v[rim] -= n[rim] * d


def drop_slivers(part, eps=1e-4):
    """零面积的小碎面：把它最短的那条边两头并成一个点，再扔掉塌掉的面（形状不变）"""
    V = np.asarray(part.v, float)
    F = [[int(i) for i in q] for q in part.f]
    to = np.arange(len(V))
    n = 0
    for q in F:
        if len(q) != 3:
            continue
        a, b, c = V[q]
        if np.linalg.norm(np.cross(b - a, c - a)) * .5 > eps * eps * 50:
            continue
        i, j = min(((0, 1), (1, 2), (2, 0)), key=lambda e: np.linalg.norm(V[q[e[0]]] - V[q[e[1]]]))
        to[to == to[q[j]]] = to[q[i]]
        n += 1
    F = [[int(to[i]) for i in q] for q in F]
    part.f = [q for q in F if len(set(q)) == len(q)]
    return n
