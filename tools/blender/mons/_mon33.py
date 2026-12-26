# mon-33 这一批（鸣歌虫、太空神龙、星核、雷暴鸢、潮翼）自用的小工具（下划线开头，不会被当成怪兽）
# 另外几条动作（fly / glide / swim / kneel / tuck / carry）、翅膀对齐朝向、描杆子
import math
import os
import numpy as np
from kit import *
from kit.anim import _ClipWriter, _rdp_indices
from kit.base import swap
from kit.parts import _tube_mesh, _wrap_part

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


def ss(t):
    t = min(max(float(t), 0.), 1.)
    return t * t * (3 - 2 * t)


def _only(cw, frames):
    """只留 frames 这几帧：所有骨头共用同一串关键帧时间，文件小（中间由游戏线性插值）"""
    for b, d in list(cw._data.items()):
        for f in list(d):
            if f not in frames:
                del d[f]
        cw._exact_bones.add(b)


def _slerp(a, b, t):
    c = float(a @ b)
    if c < 0:
        b, c = -b, -c
    if 1 - c < 1e-6:
        q = a * (1 - t) + b * t
        return q / np.linalg.norm(q)
    o = np.arccos(min(c, 1.))
    return (np.sin((1 - t) * o) * a + np.sin(t * o) * b) / np.sin(o)


SHARE = set()          # 这几只怪兽的动作：全部通道共用一串关键帧时间


def _dense(d, span):
    """少的帧按直线 / 球面插值补齐"""
    fr = sorted(d)
    for f in range(1, span + 2):
        if f in d:
            continue
        a = max([x for x in fr if x < f], default=fr[0])
        b = min([x for x in fr if x > f], default=fr[-1])
        t = 0. if a == b else (f - a) / (b - a)
        r = {}
        for c in 'lqs':
            u, v = np.array(d[a][c], float), np.array(d[b][c], float)
            r[c] = tuple(float(x) for x in (_slerp(u, v, t) if c == 'q' else u * (1 - t) + v * t))
        d[f] = r


def _final(cw, j=2.5e-4):
    """写盘前最后一步（踩地、放平脚掌都算完以后）：整条动作的骨头共用同一串关键帧时间。
    发布工具会把「正好在直线上」的关键帧一条一条删掉，每条通道又变回各有各的时间表（每张表约 110 字节）；
    中间的帧错开半丝（0.03 度，看不出来），时间表就能真的共用"""
    if cw.info.mon.id not in SHARE:
        return
    face = ('lid.', 'prop.hit', 'prop.faint')
    data = {b: d for b, d in cw._data.items() if not b.startswith(face) and len(d) > 2}
    if not data:
        return
    if any(len(d) == cw.span + 1 for d in data.values()):       # 有的骨头少几帧：补齐再一起抽稀
        for d in data.values():
            _dense(d, cw.span)
    note = []
    for b, d in data.items():                                    # 小到看不出来的通道不要了（每条约 250 字节）
        L = np.array([r['l'] for r in d.values()], float)
        S = np.array([r['s'] for r in d.values()], float)
        w = np.array([abs(r['q'][0]) for r in d.values()], float)
        amp = np.abs(L).max(), np.abs(S - 1).max(), 2 * math.degrees(math.acos(min(1., w.min())))
        cut = 0 < amp[0] < .005, 0 < amp[1] < .014, 0 < amp[2] < 1.6
        note.append('%s %.3f %.3f %.1f%s' % (b, *amp, '*' if any(cut) else ''))
        for r in d.values():
            if cut[0]:
                r['l'] = (0., 0., 0.)
            if cut[1]:
                r['s'] = (1., 1., 1.)
            if cut[2]:
                r['q'] = (1., 0., 0., 0.)
    if os.environ.get('DBG33'):
        print('dbg amp', cw.name, ' | '.join(note))
    full = [d for d in data.values() if len(d) == cw.span + 1]
    if os.environ.get('DBG33'):
        print('dbg clip', cw.name, cw.span, {b: len(d) for b, d in data.items() if len(d) != cw.span + 1})
    if len(full) == len(data) and cw.span + 1 > 14:             # 逐帧写的（标准动作）：一起抽稀
        k = getattr(cw.info.mon, 'loose33', 1.) * (.45 if cw.name == 'faint' else 1.)
        fr0 = list(range(1, cw.span + 2))
        use = []
        for d in data.values():
            for c, tl in zip('lqs', (.0055 * k, .0105 * k, .009 * k)):
                v = np.array([d[f][c] for f in fr0], float)
                if c == 'q':
                    for i in range(1, len(v)):
                        if v[i] @ v[i - 1] < 0:
                            v[i] = -v[i]
                if np.abs(v - v[0]).max() > 1e-5:
                    use.append(v / tl)
        if use:
            keys = {fr0[i] for i in _rdp_indices(fr0, np.concatenate(use, 1), 1.)}
            for b, d in data.items():
                for f in fr0:
                    if f not in keys:
                        del d[f]
    for b, d in data.items():
        cw._exact_bones.add(b)
        fr = sorted(d)
        L = np.array([d[f]['l'] for f in fr], float)
        S = np.array([d[f]['s'] for f in fr], float)
        Q = np.array([d[f]['q'] for f in fr], float)
        mv = np.ptp(L, 0).max() > 3e-4, np.ptp(S, 0).max() > 5e-4, np.abs(np.abs(Q @ Q[0]) - 1).max() > 1e-7
        for i, f in enumerate(fr[1:-1]):
            e = j if i % 2 else -j
            r = d[f]
            if mv[0]:
                r['l'] = (r['l'][0] + e, r['l'][1] + e, r['l'][2] + e)
            if mv[1]:
                r['s'] = tuple(x + e for x in r['s'])
            if mv[2]:
                w, x, y, z = r['q']
                q = np.array((w - x * e, x + w * e, y + z * e, z - y * e))
                r['q'] = tuple(float(v) for v in q / np.linalg.norm(q))
        _dense(d, cw.span)                                       # 中间帧按球面插值补满：导出是逐帧采样的，补准了发布工具才会正好只留这几帧


from kit import anim as _A
if _final not in _A.PRE_COMMIT:
    _A.PRE_COMMIT.append(_final)


# ---------- 贴图省地方：左右两边共用一块，水晶铜件的色板合成一小块 ----------
from kit import export as _E

_pack0 = _E._pack_all_uvs
PAL = .075             # 每种颜色的水晶 / 铜件在图集里占多大（米；和身子上同样大的一块一样多像素）
HALF = 'half33'        # 零件上写 part.half33 = True：左右完全对称的一整块（身子），两半共用一份贴图


def _is_flat(p):
    return p.img is not None and p.img.shape[:2] == (8, 24)


def _affine(src, dst):
    A = np.c_[src, np.ones(len(src))]
    return np.linalg.lstsq(A, dst, rcond=None)[0]


_smart0 = _E._smart_project_part
ANG = [66.0]


def _charts(v, t, cone=.10):
    """把一块圆滑的面分成尽量少的几片：每片里的面和这一片的平均朝向夹角余弦不小于 cone。返回每个三角属于第几片"""
    import heapq
    e1, e2 = v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]
    N = np.cross(e1, e2)
    A = np.linalg.norm(N, axis=1) + 1e-12
    N = N / A[:, None]
    C = v[t].mean(1)
    em, adj = {}, [[] for _ in t]
    for i, q in enumerate(t):
        for a, b in ((q[0], q[1]), (q[1], q[2]), (q[2], q[0])):
            em.setdefault((min(a, b), max(a, b)), []).append(i)
    for g in em.values():
        if len(g) == 2:
            adj[g[0]].append(g[1])
            adj[g[1]].append(g[0])
    for _ in range(2):                                             # 朝向抹匀一点：个别翻起来的小面不单独成片
        N = unit(np.array([N[i] * A[i] * 1.5 + (N[adj[i]] * A[adj[i]][:, None]).sum(0) for i in range(len(t))]))
    comp = np.full(len(t), -1)                                     # 先按连不连着分开
    k = 0
    for i in range(len(t)):
        if comp[i] >= 0:
            continue
        st = [i]
        comp[i] = k
        while st:
            x = st.pop()
            for y in adj[x]:
                if comp[y] < 0:
                    comp[y] = k
                    st.append(y)
        k += 1
    seeds = [int(np.where(comp == c)[0][A[comp == c].argmax()]) for c in range(k)]
    size = max(float(np.ptp(C, 0).max()), 1e-6)
    lab = None
    for rnd in range(18):
        for it in range(4):
            ax = N[seeds] if it == 0 else ax
            lab = np.full(len(t), -1)
            h = [(0., s_, j) for j, s_ in enumerate(seeds)]
            heapq.heapify(h)
            while h:
                c, i, j = heapq.heappop(h)
                if lab[i] >= 0:
                    continue
                lab[i] = j
                for y in adj[i]:
                    if lab[y] < 0:
                        d = 1 - float(N[y] @ ax[j])
                        heapq.heappush(h, (c * .0 + d + .25 * float(np.linalg.norm(C[y] - C[seeds[j]])) / size, y, j))
            live = [j for j in range(len(seeds)) if (lab == j).any()]
            if len(live) < len(seeds):
                seeds = [seeds[j] for j in live]
                lab = np.searchsorted(live, lab)
            ax = np.array([unit((N * A[:, None])[lab == j].sum(0)) for j in range(len(seeds))])
            for j in range(len(seeds)):                              # 种子挪到这一片里最像平均朝向的面
                w = np.where(lab == j)[0]
                m_ = C[w].mean(0)
                seeds[j] = int(w[((1 - N[w] @ ax[j]) + .5 * np.linalg.norm(C[w] - m_, axis=1) / size).argmin()])
        dev = np.sum(N * ax[lab], 1)
        w = int((dev + (A < np.median(A) * .05) * 9).argmin())
        if dev[w] > cone:                                          # 朝向够了，再看每一片是不是一整张（不是筒、不是环，不然摊不平）
            w = -1
            for j in range(len(seeds)):
                f = t[lab == j]
                e = np.unique(np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1), axis=0)
                if len(np.unique(f)) - len(e) + len(f) < 0:
                    q = np.where(lab == j)[0]
                    w = int(q[np.linalg.norm(C[q] - C[seeds[j]], axis=1).argmax()])
                    break
            if w < 0:
                break
        seeds.append(w)
    return lab, em


def _smart33(v, tris, angle_deg=None):
    """圆滑的零件：分成几大片、沿片的边界剪开，再按角度摊平。接缝比 smart_project 少一大半，顶点少、文件小"""
    if _E.__dict__.get('_sharp33') or len(tris) < 40:
        return _smart0(v, tris, angle_deg or ANG[0])
    import bpy
    v = np.asarray(v, float)
    lab, em = _charts(v, np.asarray(tris))
    me = bpy.data.meshes.new('_uv33')
    me.from_pydata(v.tolist(), [], np.asarray(tris).tolist())
    me.update()
    ob = bpy.data.objects.new('_uv33', me)
    bpy.context.scene.collection.objects.link(ob)
    try:
        seam = {k for k, g in em.items() if len(g) == 2 and lab[g[0]] != lab[g[1]]}
        for e in me.edges:
            a, b = e.vertices
            e.use_seam = (min(a, b), max(a, b)) in seam
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.unwrap(method='ANGLE_BASED', fill_holes=True, correct_aspect=False, margin=.02)
        bpy.ops.object.mode_set(mode='OBJECT')
        buf = np.empty(len(tris) * 6, np.float32)
        me.uv_layers.active.data.foreach_get('uv', buf)
        uv = buf.reshape(-1, 3, 2)
        d = (uv[:, 1, 0] - uv[:, 0, 0]) * (uv[:, 2, 1] - uv[:, 0, 1]) - (uv[:, 2, 0] - uv[:, 0, 0]) * (uv[:, 1, 1] - uv[:, 0, 1])
        bad = 0
        for j in range(lab.max() + 1):
            w = d[lab == j]
            bad += min((w > 1e-9).sum(), (w < -1e-9).sum())
        if os.environ.get('DBG33'):
            print('dbg charts', lab.max() + 1, 'tris', len(tris), 'flipped', bad)
        return uv
    finally:
        bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.meshes.remove(me, do_unlink=True)


_E._smart_project_part = _smart33


def _pack33(prep, tex):
    """先挑出要真的占地方的零件去装箱，再把坐标抄给另外的"""
    if not any(getattr(q['part'], 'mon33', None) for q in prep):
        return _pack0(prep, tex)
    ANG[0] = float(os.environ.get('ANG33', 66))
    n = len(prep)
    out = [None] * n
    copy_of, rep, pals = {}, [], {}
    by_name = {}
    for i, q in enumerate(prep):
        p = q['part']
        if _is_flat(p):
            pals.setdefault(p.img.tobytes(), []).append(i)
            continue
        o = by_name.get(swap_lr(p.name))
        if o is not None and swap_lr(p.name) != p.name:
            a = prep[o]
            pa = a['part']
            same = (pa.skin is not None and p.skin is not None and p.skin.layers is pa.skin.layers and p.skin.flip != pa.skin.flip
                    and p.img is pa.img and a['v'].shape == q['v'].shape and np.abs(a['v'] * (-1, 1, 1) - q['v']).max() < 1e-4)
            if same:
                q['tris'], q['areas'] = a['tris'][:, ::-1].copy(), a['areas']
                q['cn'] = (a['cn'][:, ::-1] * np.array((-1, 1, 1), a['cn'].dtype)).copy()
                copy_of[i] = o
                continue
        by_name[p.name] = i
        rep.append(i)
    sub, back = [], []
    for i in rep:
        q = prep[i]
        if getattr(q['part'], HALF, False):
            v, t = q['v'], q['tris']
            key = {tuple(k): a for a, k in enumerate(np.round(v * 2000).astype(int).tolist())}
            mir = np.array([key.get(tuple(k), -1) for k in np.round(v * (-1, 1, 1) * 2000).astype(int).tolist()])
            c = v[t].mean(1)[:, 0]
            right = np.where(c > 0)[0]
            tri = {tuple(sorted(t[k])): k for k in right}
            pair = np.full(len(t), -1)
            for k in np.where(c <= 0)[0]:
                pair[k] = tri.get(tuple(sorted(mir[t[k]])), -1)
            lone = np.where((c <= 0) & (pair < 0))[0]             # 对不上的（中线上的）自己占地方
            use = np.r_[right, lone]
            print('half33', q['part'].name, len(right), 'lone', len(lone), 'of', len(t))
            sub.append(dict(q, tris=t[use], areas=q['areas'][use]))
            back.append(('half', i, use, pair, mir))
        else:
            sub.append(q)
            back.append(('one', i))
    for k, ids in pals.items():
        q = prep[ids[0]]
        for i in ids:                                              # 每一面的小圆统一放大到格子的八成
            p = prep[i]['part']
            uv = np.asarray(p.img_uv, float)
            cell = np.floor(uv[:, 0] * 3).clip(0, 2)
            d = uv - np.c_[(cell + .5) / 3, np.full(len(uv), .5)]
            d[:, 0] *= 3
            r = np.linalg.norm(d, axis=1, keepdims=True).max()
            d = d / max(r, 1e-9) * .30
            p.img_uv = np.c_[(cell + .5 + d[:, 0]) / 3, .5 + d[:, 1]]
        # 三格都要量到，所以装箱时拿一个假的矩形零件占地方
        uv = np.array([(0, 0), (1, 0), (1, 1), (0, 1)], float)
        fake = Part('pal', np.zeros((4, 3)), [[0, 1, 2], [0, 2, 3]], img=q['part'].img, img_uv=uv)
        a3 = (PAL / 1.8) ** 2 / 2
        t2 = np.array([[0, 1, 2], [0, 2, 3]])
        w = PAL * getattr(q['part'], 'pal33', 1.)
        fake.img_uv = uv * (1., .45)
        ua = .45
        sub.append(dict(q, part=fake, v=np.zeros((4, 3)), tris=t2, areas=np.full(2, (w / 1.8) ** 2 * ua / 2)))
        back.append(('pal', ids))
    res, fill = _pack0(sub, tex)
    for r, b in zip(res, back):
        if b[0] == 'one':
            out[b[1]] = r
        elif b[0] == 'half':
            _, i, use, pair, mir = b
            t = prep[i]['tris']
            uv = np.zeros((len(t), 3, 2), r.dtype)
            uv[use] = r
            for k in np.where(pair >= 0)[0]:
                m_ = [int(np.where(t[pair[k]] == mir[a])[0][0]) for a in t[k]]
                uv[k] = uv[pair[k]][m_]
            out[i] = uv
        else:
            M = _affine(np.array([(0, 0), (1, 0), (1, 1), (0, 0), (1, 1), (0, 1)], float), r.reshape(-1, 2).astype(float))
            for i in b[1]:
                p = prep[i]['part']
                u = np.asarray(p.img_uv, float)[prep[i]['tris']]
                out[i] = (np.concatenate([u, np.ones(u.shape[:2] + (1,))], 2) @ M).astype(r.dtype)
    for i, o in copy_of.items():
        out[i] = out[o][:, ::-1].copy()
    if os.environ.get('DBG33'):
        for q, u in zip(prep, out):
            t = q['tris'].reshape(-1)
            k = np.c_[t, np.round(u.reshape(-1, 2) * 1e4)]
            print('dbg', q['part'].name, 'tris', len(q['tris']), 'pos', len(np.unique(t)), 'verts', len(np.unique(k, axis=0)))
    return out, fill


if _E._pack_all_uvs is not _pack33:
    _E._pack_all_uvs = _pack33


class P:
    """一帧的姿势：p(骨头, (轴, 度), …, loc=世界位移, scale=局部缩放)"""

    def __init__(self, cw, f):
        self.cw, self.f = cw, f

    def __call__(self, bone, *rots, loc=None, scale=None):
        self.cw.set(self.f, bone, rot=[(a, math.radians(d)) for a, d in rots] if rots else None, loc=loc, scale=scale)

    def rad(self, bone, *rots, loc=None, scale=None):
        self.cw.set(self.f, bone, rot=[(a, float(d)) for a, d in rots] if rots else None, loc=loc, scale=scale)

    def lean(self, deg, pivot, move=(0, 0, 0)):
        """整只绕 pivot 往前趴 deg 度（根骨头在脚底原点，位移补回来）"""
        a = math.radians(deg)
        v = np.asarray(pivot, float)
        r = np.array([v[0], v[1] * math.cos(a) - v[2] * math.sin(a), v[1] * math.sin(a) + v[2] * math.cos(a)])
        self('root', (X, deg), loc=tuple(float(x) for x in v - r + np.asarray(move, float)))


def _settle(cw, frames, floor):
    """量这几帧网格的最低点，把根骨头抬 / 压到离地 floor(u) 米"""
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
        for pb in info.arm.pose.bones:
            pb.rotation_mode = 'QUATERNION'
            pb.rotation_quaternion = (1, 0, 0, 0)
            pb.location = (0, 0, 0)
            pb.scale = (1, 1, 1)
        A._apply_frame_pose_live(info, cw, f)
        mz = A._eval_mesh_min_z(info, dg)
        rec = cw._slot('root', f)
        l = Vector(rec['l']) + info._inv3['root'] @ Vector((0, 0, floor((f - 1) / cw.span) - mz))
        rec['l'] = (l.x, l.y, l.z)
    if ad:
        ad.use_nla = prev


def clips(m, table, fix=None):
    """table = {名字: (帧数, 循环吗, 关键段数, fn(p, u), 离地)}；离地 = None 不量，数 / 函数(u) = 最低点放到多高。
    fix(cw) 改原有的标准动作"""
    SHARE.add(m.id)
    for q in m.parts:
        q.mon33 = True

    def hook(cw):
        if cw.name in table:
            return
        if fix:
            fix(cw)
        if cw.name != 'happy':
            return
        for name, (span, loop, n, fn, floor) in table.items():
            a = _ClipWriter(cw.info, name, span, loop=loop)
            keys = sorted({1 + int(round(span * i / n)) for i in range(n + 1)})
            for f in range(1, span + 2):
                fn(P(a, f), (f - 1) / span)
            if floor is not None:
                _settle(a, keys, floor if callable(floor) else (lambda u, v=floor: v))
            _only(a, keys)
            a.commit()
    return clip_tweak(m, hook)


def still(cw, bones, keep=()):
    """标准动作里把这些骨头的转动去掉（收着的翅膀、尾巴不跟着乱甩）"""
    if cw.name in keep:
        return
    for b in bones:
        cw._data.pop(b, None)


def aim(d0, n0, d1, n1):
    """把收着的朝向（长轴 d0、面法线 n0）转到张开的朝向（d1、n1），返回 (转轴, 弧度)"""
    from mathutils import Matrix, Vector

    def basis(d, n):
        d = Vector(d).normalized()
        n = Vector(n)
        n = (n - d * n.dot(d)).normalized()
        return Matrix((d, n, d.cross(n))).transposed()
    axis, ang = (basis(d1, n1) @ basis(d0, n0).transposed()).to_quaternion().to_axis_angle()
    return tuple(axis), float(ang)


def even(clay, name, skin, **kw):
    """左右一样的身子：黏土是一根一根融进去的，左右会差一两毫米，工具就当成不对称了。这里强行按对称做，再把成对的点取平均。
    之后 part.half33 = True 才能让两半共用一份贴图"""
    import importlib
    M = importlib.import_module('kit.clay')
    old = M._is_symmetric
    M._is_symmetric = lambda *a, **k: True
    try:
        part = clay.build(name, skin, **kw)
    finally:
        M._is_symmetric = old
    flip = np.array((-1., 1, 1))
    D = np.linalg.norm(part.v[:, None] - (part.v * flip)[None], axis=2)
    j = D.argmin(1)
    d = D[np.arange(len(j)), j]
    ok = (d < .012) & (j[j] == np.arange(len(j)))
    part.v[ok] = ((part.v + part.v[j] * flip) / 2)[ok]
    n = part.n.copy()
    part.n[ok] = unit(n + n[j] * flip)[ok]
    part.half33 = True
    return part


def flat_mesh(name, V, F, col, both=False, **kw):
    """和 flat_part 一样每面一个颜色，但形状是自己给的点和面（可以是空心的圈，不用拿一堆实心块去拼）"""
    import importlib
    R = importlib.import_module('kit.rock')
    V, F = np.asarray(V, float), [list(f) for f in F]
    tri = [[f[0], f[i], f[i + 1]] for f in F for i in range(1, len(f) - 1)]
    kw = dict(dict(hi=None, lo=None, light=(-.40, -.55, .73), up=.40, down=-.05, amt=(.65, .85), bone='body', glow=None, line=1.,
                   sharp=20., size=.08, loose=False), **kw)
    old, out = R._join, []
    try:
        R._join = lambda s: (V, np.array(tri))
        out.append(R._flat_one(name, None, col, **kw))
        if both:
            R._join = lambda s: (V * (-1, 1, 1), np.array(tri)[:, ::-1])
            out.append(R._flat_one(swap(name), None, col, **dict(kw, bone=swap(kw['bone']))))
    finally:
        R._join = old
    return out


def level(v, lean):
    """整只往前趴了 lean 度以后，要让某个方向在世界里是 v，趴之前（骨头自己的世界）该写什么方向"""
    a = math.radians(-lean)
    x, y, z = v
    return (x, y * math.cos(a) - z * math.sin(a), y * math.sin(a) + z * math.cos(a))


def mx(v):
    return tuple(np.asarray(v, float) * (-1, 1, 1))


def rod(name, pts, r, skin, bone='body', segs=5, samples=None, line=.6, **kw):
    """一根圆杆子 / 带子"""
    mesh = _tube_mesh(pts, r, segs=segs, samples=samples or len(pts), **kw)
    p = _wrap_part(name, *mesh, skin, bone=bone, line=line)
    return p


def tape(name, pts, wide, thick, skin, bone='body', samples=14, up=(0, -1, .15), line=.8):
    """一条扁扁的彩带：横断面是长方形，正反两面都是平的（圆杆子压扁还是像水管）"""
    V, F, UV = _tube_mesh(pts, thick / 2, wide / 2, segs=4, samples=samples, up=up, round_cap=0)
    n = samples * 4
    R = V[:n].reshape(-1, 4, 3)
    c = R.mean(1, keepdims=True)
    d = R - c
    N = np.zeros_like(V)
    V = V.copy()
    V[:n] = (c + d + np.roll(d, -1, 1)).reshape(-1, 3)
    f = unit(d[:, 0])
    b = unit(d[:, 1]) * .55                                      # 往两边也歪一点：描边和窄边的朝向才对
    N[:n] = unit(np.stack([f + b, b - f, -f - b, f - b], 1).reshape(-1, 3))
    t = unit(np.r_[c[1:, 0] - c[:-1, 0], c[-1:, 0] - c[-2:-1, 0]])
    N[n:] = [-t[0], t[-1]][:len(V) - n]
    p = _wrap_part(name, V, F, UV, skin, bone=bone, line=line)
    p.n = N
    return p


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


def plate(w, name, skin, bone='body', eps=.0014, maxseg=.09, grid=.075, inset=.012, half=None, line=1.):
    """照 Puff 的剪影直接铺三角的薄片：边是一条圆滑的线（不经过体素和减面，不会有锯齿），中间鼓、边上薄。
    eps = 边最多偏离剪影多少；grid = 里面的点隔多远（要能弯就密一点）；half = 中间厚度的一半"""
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


def seg(a, b, n=2):
    a, b = np.asarray(a, float), np.asarray(b, float)
    return [tuple(a + (b - a) * i / (n - 1)) for i in range(n)]


def sink_rim(parts, d=.003):
    """脸上贴片最外一圈往肉里按一点：从侧后方不会露出贴片的背面"""
    for p in parts:
        cnt = {}
        for q in p.f:
            for a, b in zip(q, list(q[1:]) + [q[0]]):
                e = (min(int(a), int(b)), max(int(a), int(b)))
                cnt[e] = cnt.get(e, 0) + 1
        rim = sorted({i for e, c in cnt.items() if c == 1 for i in e})
        n = np.asarray(p.n, float) if p.n is not None else np.tile((0., -1., 0.), (len(p.v), 1))
        p.v[rim] -= n[rim] * d
