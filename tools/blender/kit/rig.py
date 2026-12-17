# 回声岛 · 怪兽骨骼与蒙皮权重工具（供 export.py 与怪兽脚本使用；规矩见 tools/blender/MONSTERS.md）
#
# 对外接口：
#   核心装骨 : build_rig(mon, obj), build_armature(mon, bbox=None),
#              assign_weights(mon, arm, obj, smooth=None), smooth_weights(obj, ...),
#              check_rig(mon, arm, obj=None)
#   权重工具 : rig_chain, rig_face_bones, chain_weights, auto_weights,
#              blend_weights, smooth_part_weights
#   标准骨架 : rig_bean, rig_biped, rig_quad, rig_bird, rig_snake, rig_fish,
#              rig_insect, rig_dragon, rig_float, rig_giant, rig_ball, rig_thing
#
# 坐标约定（Blender）：Z 朝上、脸朝 -Y、+X 为 .L（.fl/.ml/.bl）、脚底 z=0、身高约 1。

import math
import numpy as np
from .base import F32, mirror, swap, unit

__all__ = [
    'build_rig', 'build_armature', 'assign_weights', 'smooth_weights', 'check_rig',
    'rig_chain', 'rig_face_bones', 'chain_weights', 'auto_weights',
    'blend_weights', 'smooth_part_weights',
    'rig_bean', 'rig_biped', 'rig_quad', 'rig_bird', 'rig_snake', 'rig_fish',
    'rig_insect', 'rig_dragon', 'rig_float', 'rig_giant', 'rig_ball', 'rig_thing',
]

# 眼皮与表情覆盖骨只能由明确指定它的零件绑定，不参与自动就近权重
_NO_AUTO_PREFIX = ('lid.', 'prop.')


def _is_overlay_bone(name):
    return name.startswith(_NO_AUTO_PREFIX)


def _point_seg_dist2(pts, a, b):
    """批量算点集 (N,3) 到线段 a->b 的平方距离与投影参数 t∈[0,1]"""
    a = np.asarray(a, dtype=float)
    b = np.asarray(b, dtype=float)
    ab = b - a
    l2 = float(np.dot(ab, ab))
    if l2 < 1e-12:
        diff = pts - a[None, :]
        return np.sum(diff * diff, axis=1), np.zeros(len(pts), dtype=float)
    t = np.clip(np.sum((pts - a[None, :]) * ab[None, :], axis=1) / l2, 0.0, 1.0)
    proj = a[None, :] + t[:, None] * ab[None, :]
    diff = pts - proj
    return np.sum(diff * diff, axis=1), t


def _has_valid_tri(v, faces):
    """判断零件是否至少含一个非退化三角形（与 export.py 的过滤保持一致）"""
    if len(v) == 0 or faces is None or len(faces) == 0:
        return False
    vv = np.asarray(v, dtype=float)
    n = len(vv)
    for f in faces:
        if len(f) < 3:
            continue
        i0, i1, i2 = int(f[0]), int(f[1]), int(f[2])
        if 0 <= i0 < n and 0 <= i1 < n and 0 <= i2 < n and i0 != i1 and i1 != i2 and i2 != i0:
            c = np.cross(vv[i1] - vv[i0], vv[i2] - vv[i0])
            if float(np.dot(c, c)) > 1e-16:
                return True
        if len(f) >= 4:
            i3 = int(f[3])
            if 0 <= i0 < n and 0 <= i2 < n and 0 <= i3 < n and i0 != i2 and i2 != i3 and i3 != i0:
                c = np.cross(vv[i2] - vv[i0], vv[i3] - vv[i0])
                if float(np.dot(c, c)) > 1e-16:
                    return True
    return False


def _mesh_bbox(mon):
    """从 Mon.parts 算非飘浮零件的包围盒，供独立调用 build_armature 兜底"""
    pts = [np.asarray(p.v, float) for p in mon.parts if len(p.v) and not p.loose]
    if not pts:
        pts = [np.asarray(p.v, float) for p in mon.parts if len(p.v)]
    if not pts:
        return np.array([-0.3, -0.3, 0.0]), np.array([0.3, 0.3, 1.0])
    all_v = np.concatenate(pts, axis=0)
    return all_v.min(axis=0), all_v.max(axis=0)


# ---------- 怪兽脚本用的骨骼链与 numpy 权重辅助 ----------

def rig_chain(mon, prefix, pts, parent='body', start=1, both=False):
    """沿一串 3D 关节点建连续骨骼链（如 tail1..tailN 或 wing.L + wing2.L）"""
    P = [tuple(map(float, p)) for p in pts]
    if len(P) < 2:
        raise ValueError('rig_chain 至少需要 2 个关节点')
    added = []
    cur_parent = parent
    dot = prefix.find('.')
    for i in range(len(P) - 1):
        idx = start + i
        if dot >= 0:
            stem, suf = prefix[:dot], prefix[dot:]
            name = f'{stem}{suf}' if (i == 0 and start == 1) else f'{stem}{idx}{suf}'
        else:
            name = f'{prefix}{idx}'
        mon.bone(name, cur_parent, P[i], P[i + 1], both=both)
        added.append(name)
        cur_parent = name
    return added


def rig_face_bones(mon, eye_pos, eye_nrm=(0.0, -1.0, 0.0), length=0.03,
                   parent='head', both=True, hit=False, faint=False,
                   hit_pos=None, faint_pos=None, face_nrm=(0.0, -1.0, 0.0)):
    """按脸部与动作约定注册眼皮骨（lid.L/R）和受击/倒下覆盖骨（prop.hit/prop.faint）。
    规则：骨头起点藏在头内 target - length*nrm，终点在表面 target，绑定时缩到 0.5 藏头内；
    显示时由 anim.py 沿局部 +Y 推 length 并放大到 (2,2,2) 精确弹出到眼表。"""
    nrm = unit(np.asarray(eye_nrm, dtype=float))
    t_eye = np.asarray(eye_pos, dtype=float)
    h_eye = t_eye - nrm * float(length)
    added = [mon.bone('lid.L', parent, h_eye, t_eye, both=both)]
    fn = unit(np.asarray(face_nrm, dtype=float))
    if hit:
        th = np.asarray(hit_pos if hit_pos is not None else (0.0, t_eye[1], t_eye[2]), dtype=float)
        added.append(mon.bone('prop.hit', parent, th - fn * float(length), th))
    if faint:
        tf = np.asarray(faint_pos if faint_pos is not None else (0.0, t_eye[1], t_eye[2]), dtype=float)
        added.append(mon.bone('prop.faint', parent, tf - fn * float(length), tf))
    return added


def chain_weights(v, bone_segs, uv_u=None, falloff=0.14):
    """按骨骼链（[(name, head, tail), ...]）或沿 uv_u∈[0,1] 给顶点生成平滑蒙皮权重字典"""
    V = np.asarray(v, dtype=float)
    n = len(V)
    m = len(bone_segs)
    if m == 0 or n == 0:
        return {}
    if m == 1:
        return {bone_segs[0][0]: np.ones(n, dtype=F32)}

    if uv_u is not None and len(uv_u) == n:
        u = np.clip(np.asarray(uv_u, dtype=float), 0.0, 1.0)
        centers = np.linspace(0.5 / m, 1.0 - 0.5 / m, m)
        sigma = max(0.35 / m, float(falloff))
        W = np.exp(-0.5 * ((u[:, None] - centers[None, :]) / sigma) ** 2)
    else:
        d2 = np.empty((n, m), dtype=float)
        for j, (_, ha, hb) in enumerate(bone_segs):
            d2[:, j], _ = _point_seg_dist2(V, ha, hb)
        d = np.sqrt(np.maximum(d2, 0.0))
        d_min = d.min(axis=1, keepdims=True)
        sig = max(float(falloff), 1e-3)
        W = np.exp(-((d - d_min) / sig) ** 2)

    W = _top4_normalize(W)
    return {bone_segs[j][0]: W[:, j].astype(F32) for j in range(m) if np.any(W[:, j] > 1e-4)}


def auto_weights(v, bones, falloff=0.11, exclude=_NO_AUTO_PREFIX):
    """按顶点到所有形变骨头线段的距离算平滑权重字典（自动排除眼皮与 prop 覆盖骨）"""
    V = np.asarray(v, dtype=float)
    if isinstance(bones, dict):
        segs = [(bn, a, b) for bn, (_, a, b) in bones.items()
                if not (exclude and bn.startswith(exclude))]
    else:
        segs = [(bn, a, b) for bn, a, b in bones
                if not (exclude and bn.startswith(exclude))]
    if not segs and isinstance(bones, dict):
        segs = [(bn, a, b) for bn, (_, a, b) in bones.items()]
    elif not segs:
        segs = list(bones)
    return chain_weights(V, segs, falloff=falloff)


def blend_weights(v, bone_a, bone_b, p0, p1, sharp=1.0):
    """沿两点 p0->p1 的方向在两根骨头之间做圆滑过渡权重"""
    V = np.asarray(v, dtype=float)
    a = np.asarray(p0, dtype=float)
    b = np.asarray(p1, dtype=float)
    ab = b - a
    l2 = float(np.dot(ab, ab))
    if l2 < 1e-12:
        t = np.full(len(V), 0.5, dtype=float)
    else:
        t = np.clip(np.sum((V - a[None, :]) * ab[None, :], axis=1) / l2, 0.0, 1.0)
    if sharp != 1.0:
        t = np.clip(0.5 + (t - 0.5) * float(sharp), 0.0, 1.0)
    s = t * t * (3.0 - 2.0 * t)
    return {bone_a: (1.0 - s).astype(F32), bone_b: s.astype(F32)}


def _top4_normalize(W, eps=1e-4):
    """矩阵 (N, B) 每行最多留 4 个最大权重并归一到 1"""
    W = np.maximum(np.asarray(W, dtype=float), 0.0)
    n, b = W.shape
    if b > 4:
        # 找每行最大的 4 列，其余清零
        top_idx = np.argpartition(W, -4, axis=1)[:, -4:]
        mask = np.zeros_like(W, dtype=bool)
        mask[np.arange(n)[:, None], top_idx] = True
        W = np.where(mask, W, 0.0)
    W = np.where(W >= eps, W, 0.0)
    s = W.sum(axis=1, keepdims=True)
    ok = s[:, 0] > 1e-8
    W[ok] /= s[ok]
    return W


def _laplacian_smooth_matrix(W, edges, iters=2, factor=0.45, lock_verts=None, lock_cols=None):
    """在网格邻接边上对权重矩阵 (N,B) 做拉普拉斯平滑，跳过锁定顶点和覆盖骨列"""
    n, b = W.shape
    if n == 0 or b <= 1 or len(edges) == 0 or iters <= 0:
        return W
    u = edges[:, 0]
    v = edges[:, 1]
    deg = np.zeros(n, dtype=float)
    np.add.at(deg, u, 1.0)
    np.add.at(deg, v, 1.0)
    valid = deg > 0
    if lock_verts is not None:
        valid = valid & (~lock_verts)
    if not np.any(valid):
        return W

    free_cols = np.ones(b, dtype=bool)
    if lock_cols is not None:
        free_cols = ~lock_cols
    if not np.any(free_cols):
        return W

    # 只平滑受非锁定骨头控制的顶点，防止覆盖骨与普通骨互相渗透
    if lock_cols is not None and np.any(lock_cols):
        has_locked = np.any(W[:, lock_cols] > 1e-4, axis=1)
        valid = valid & (~has_locked)

    cur = W.copy()
    alpha = float(np.clip(factor, 0.0, 1.0))
    cols = np.where(free_cols)[0]
    for _ in range(int(iters)):
        acc = np.zeros((n, len(cols)), dtype=float)
        sub = cur[:, cols]
        np.add.at(acc, u, sub[v])
        np.add.at(acc, v, sub[u])
        avg = np.zeros_like(sub)
        avg[valid] = acc[valid] / deg[valid, None]
        nxt = sub.copy()
        nxt[valid] = sub[valid] * (1.0 - alpha) + avg[valid] * alpha
        cur[:, cols] = nxt
        cur = _top4_normalize(cur)
    return cur


def _faces_to_edges(faces):
    """把多边形面表转成去重无向边数组 (E,2)"""
    pairs = []
    for f in faces:
        m = len(f)
        for i in range(m):
            a, b = int(f[i]), int(f[(i + 1) % m])
            if a != b:
                pairs.append((a, b) if a < b else (b, a))
    if not pairs:
        return np.zeros((0, 2), dtype=np.int32)
    return np.unique(np.asarray(pairs, dtype=np.int32), axis=0)


def smooth_part_weights(part, iters=2, factor=0.45):
    """在导出前对单个 Part 的 part.w 做拉普拉斯平滑（原地更新并返回 part）"""
    if not part.w or len(part.v) == 0:
        return part
    names = list(part.w.keys())
    W = np.stack([np.asarray(part.w[k], dtype=float) for k in names], axis=1)
    edges = _faces_to_edges(part.f)
    lock_cols = np.array([_is_overlay_bone(k) for k in names], dtype=bool)
    W = _laplacian_smooth_matrix(W, edges, iters=iters, factor=factor, lock_cols=lock_cols)
    part.w = {names[j]: W[:, j].astype(F32) for j in range(len(names))}
    return part


# ---------- 12 套标准骨架模板（少量关节点生成完整合规骨骼） ----------

def rig_bean(mon, height=1.0, width=0.30, legs=True, arms=True,
             ears=True, ear_type='side', tail=2, spine2=False):
    """1. 两脚团子骨架（梨形/小圆身：body/head + 短腿/短手/耳朵或芽叶/尾巴）"""
    h, w = float(height), float(width)
    if spine2:
        mon.bone('body', None, (0.0, 0.0, 0.12 * h), (0.0, 0.0, 0.36 * h))
        mon.bone('spine2', 'body', (0.0, 0.0, 0.36 * h), (0.0, 0.0, 0.54 * h))
        chest = 'spine2'
        head_z0 = 0.54 * h
    else:
        mon.bone('body', None, (0.0, 0.0, 0.12 * h), (0.0, 0.0, 0.50 * h))
        chest = 'body'
        head_z0 = 0.50 * h
    mon.bone('head', chest, (0.0, 0.0, head_z0), (0.0, 0.0, 0.94 * h))
    if legs:
        mon.bone('leg.L', None, (0.48 * w, -0.02 * h, 0.18 * h), (0.48 * w, -0.03 * h, 0.0), both=True)
    if arms:
        mon.bone('arm.L', chest, (0.76 * w, -0.04 * h, 0.44 * h), (0.98 * w, -0.10 * h, 0.28 * h), both=True)
    if ears:
        if ear_type == 'sprout' or ears == 1:
            mon.bone('ear.L', 'head', (0.0, 0.0, 0.92 * h), (-0.16 * h, 0.02 * h, 1.15 * h))
        elif ear_type == 'top':
            mon.bone('ear.L', 'head', (0.34 * w, 0.0, 0.88 * h), (0.44 * w, 0.02 * h, 1.14 * h), both=True)
        else:
            mon.bone('ear.L', 'head', (0.55 * w, 0.0, 0.82 * h), (0.94 * w, 0.02 * h, 1.02 * h), both=True)
    if tail and int(tail) > 0:
        n = int(tail)
        pts = [(0.0, 0.68 * w + i * 0.14 * h, 0.20 * h + i * 0.08 * h) for i in range(n + 1)]
        rig_chain(mon, 'tail', pts, parent='body')
    return mon


def rig_biped(mon, height=1.0, hip_z=0.30, shoulder_z=0.60, head_z=0.68, width=0.22,
              spine2=False, neck=False, arms=True, hands=False, toes=False,
              ears=True, tail=2, wings=False, jaw=False):
    """2. 标准两足骨架（站立型：body/(spine2)/(neck)/head + 双腿/双臂/耳朵/尾巴）"""
    h, w = float(height), float(width)
    hz, sz, hdz = float(hip_z) * h, float(shoulder_z) * h, float(head_z) * h
    if spine2:
        mid_z = 0.5 * (hz + sz)
        mon.bone('body', None, (0.0, 0.0, hz), (0.0, 0.0, mid_z))
        mon.bone('spine2', 'body', (0.0, 0.0, mid_z), (0.0, 0.0, sz))
        chest = 'spine2'
    else:
        mon.bone('body', None, (0.0, 0.0, hz), (0.0, 0.0, sz))
        chest = 'body'
    if neck:
        mon.bone('neck', chest, (0.0, 0.0, sz), (0.0, -0.02 * h, hdz))
        head_par = 'neck'
    else:
        head_par = chest
    mon.bone('head', head_par, (0.0, -0.02 * h, hdz), (0.0, -0.02 * h, h))
    if jaw:
        mon.bone('jaw', 'head', (0.0, -0.06 * h, hdz + 0.06 * h), (0.0, -0.18 * h, hdz + 0.03 * h))
    foot_z = 0.04 * h if toes else 0.0
    mon.bone('leg.L', None, (0.55 * w, 0.0, hz), (0.55 * w, -0.02 * h, foot_z), both=True)
    if toes:
        mon.bone('toe.L', 'leg.L', (0.55 * w, -0.02 * h, foot_z), (0.55 * w, -0.13 * h, 0.0), both=True)
    if arms:
        ax1, ay1, az1 = 1.40 * w, -0.06 * h, sz - 0.22 * h
        mon.bone('arm.L', chest, (0.90 * w, 0.0, sz - 0.03 * h), (ax1, ay1, az1), both=True)
        if hands:
            mon.bone('hand.L', 'arm.L', (ax1, ay1, az1), (ax1 + 0.06 * h, ay1 - 0.06 * h, az1 - 0.05 * h), both=True)
    if ears:
        mon.bone('ear.L', 'head', (0.52 * w, 0.0, 0.90 * h), (0.88 * w, 0.02 * h, 1.10 * h), both=True)
    if wings:
        mon.bone('wing.L', chest, (0.75 * w, 0.06 * h, sz - 0.04 * h), (2.0 * w, 0.14 * h, sz + 0.04 * h), both=True)
    if tail and int(tail) > 0:
        n = int(tail)
        pts = [(0.0, 0.10 * h + i * 0.15 * h, hz + i * 0.05 * h) for i in range(n + 1)]
        rig_chain(mon, 'tail', pts, parent='body')
    return mon


def rig_quad(mon, length=0.66, height=0.92, body_z=0.42, width=0.26,
             neck=True, spine2=True, ears=True, tail=3, jaw=False, wings=False):
    """3. 四足兽骨架（水平躯干 body/(spine2)/(neck)/head + 四条腿 leg.fl/fr/bl/br + 尾巴）"""
    L, h, bz, w = float(length), float(height), float(body_z), float(width)
    if spine2:
        mon.bone('body', None, (0.0, 0.36 * L, bz), (0.0, 0.0, bz + 0.02 * h))
        mon.bone('spine2', 'body', (0.0, 0.0, bz + 0.02 * h), (0.0, -0.36 * L, bz + 0.04 * h))
        chest = 'spine2'
    else:
        mon.bone('body', None, (0.0, 0.36 * L, bz), (0.0, -0.36 * L, bz + 0.04 * h))
        chest = 'body'
    if neck:
        mon.bone('neck', chest, (0.0, -0.36 * L, bz + 0.04 * h), (0.0, -0.44 * L, bz + 0.22 * h))
        mon.bone('head', 'neck', (0.0, -0.44 * L, bz + 0.22 * h), (0.0, -0.52 * L, h))
    else:
        mon.bone('head', chest, (0.0, -0.36 * L, bz + 0.08 * h), (0.0, -0.46 * L, h))
    if jaw:
        mon.bone('jaw', 'head', (0.0, -0.52 * L, bz + 0.24 * h), (0.0, -0.66 * L, bz + 0.20 * h))
    mon.bone('leg.fl', None, (0.58 * w, -0.32 * L, bz - 0.03 * h), (0.58 * w, -0.34 * L, 0.0), both=True)
    mon.bone('leg.bl', None, (0.58 * w, 0.32 * L, bz - 0.03 * h), (0.58 * w, 0.34 * L, 0.0), both=True)
    if ears:
        mon.bone('ear.L', 'head', (0.48 * w, -0.46 * L, h - 0.08 * h), (0.76 * w, -0.42 * L, h + 0.14 * h), both=True)
    if wings:
        mon.bone('wing.L', chest, (0.70 * w, -0.10 * L, bz + 0.10 * h), (2.2 * w, 0.08 * L, bz + 0.24 * h), both=True)
    if tail and int(tail) > 0:
        n = int(tail)
        pts = [(0.0, 0.38 * L + i * 0.14 * h, bz + 0.04 * h + i * 0.09 * h) for i in range(n + 1)]
        rig_chain(mon, 'tail', pts, parent='body')
    return mon


def rig_bird(mon, height=1.0, body_z=0.38, width=0.24, wings=True, wing_segs=2,
             neck=False, tail=2, crest=True):
    """4. 鸟类骨架（斜立躯干 body + 颈/头 + 双翅两节折扇 + 鸟腿 + 尾羽）"""
    h, bz, w = float(height), float(body_z), float(width)
    mon.bone('body', None, (0.0, 0.14 * h, bz - 0.06 * h), (0.0, -0.06 * h, bz + 0.24 * h))
    if neck:
        mon.bone('neck', 'body', (0.0, -0.06 * h, bz + 0.24 * h), (0.0, -0.09 * h, bz + 0.36 * h))
        mon.bone('head', 'neck', (0.0, -0.09 * h, bz + 0.36 * h), (0.0, -0.12 * h, h))
    else:
        mon.bone('head', 'body', (0.0, -0.06 * h, bz + 0.24 * h), (0.0, -0.10 * h, h))
    mon.bone('leg.L', None, (0.45 * w, 0.02 * h, bz - 0.06 * h), (0.45 * w, -0.04 * h, 0.0), both=True)
    if wings:
        p0 = (0.80 * w, 0.02 * h, bz + 0.14 * h)
        p1 = (1.85 * w, 0.10 * h, bz + 0.04 * h)
        if int(wing_segs) >= 2:
            p2 = (2.75 * w, 0.18 * h, bz - 0.02 * h)
            rig_chain(mon, 'wing.L', [p0, p1, p2], parent='body', both=True)
        else:
            mon.bone('wing.L', 'body', p0, p1, both=True)
    if tail and int(tail) > 0:
        n = int(tail)
        pts = [(0.0, 0.16 * h + i * 0.14 * h, bz - 0.06 * h - i * 0.04 * h) for i in range(n + 1)]
        rig_chain(mon, 'tail', pts, parent='body')
    if crest:
        mon.bone('ear.L', 'head', (0.46 * w, -0.08 * h, h - 0.06 * h), (0.78 * w, -0.04 * h, h + 0.12 * h), both=True)
    return mon


def rig_snake(mon, pts=None, segs=6, height=0.88, length=1.15, ears=False, fins=False, jaw=False):
    """5. 蛇/长虫骨架（立起头颈 + 多节顺地蜿蜒尾链 tail1..tailN，适合行波游走）"""
    h, L = float(height), float(length)
    if pts is not None and len(pts) >= 4:
        P = [tuple(map(float, p)) for p in pts]
        # 约定 pts[0]=头尖, pts[1]=头根, pts[2]=颈根(胸), pts[3..]=沿躯干到尾尖
        mon.bone('body', None, P[3], P[2])
        mon.bone('neck', 'body', P[2], P[1])
        mon.bone('head', 'neck', P[1], P[0])
        if len(P) >= 5:
            rig_chain(mon, 'tail', P[3:], parent='body')
    else:
        mon.bone('body', None, (0.0, -0.02 * L, 0.14 * h), (0.0, -0.10 * L, 0.42 * h))
        mon.bone('neck', 'body', (0.0, -0.10 * L, 0.42 * h), (0.0, -0.16 * L, 0.66 * h))
        mon.bone('head', 'neck', (0.0, -0.16 * L, 0.66 * h), (0.0, -0.24 * L, h))
        n = max(3, int(segs))
        tpts = []
        for i in range(n + 1):
            u = i / n
            y = -0.02 * L + u * 0.78 * L
            x = 0.12 * L * math.sin(u * math.pi * 1.4)
            z = max(0.06, 0.14 * h * (1.0 - 0.55 * u))
            tpts.append((x, y, z))
        rig_chain(mon, 'tail', tpts, parent='body')
    if jaw:
        hp = mon.bones['head'][1]
        ht = mon.bones['head'][2]
        mon.bone('jaw', 'head', (hp[0], hp[1] - 0.04, 0.5 * (hp[2] + ht[2])),
                 (ht[0], ht[1] - 0.10, hp[2] + 0.04))
    if ears:
        ht = mon.bones['head'][2]
        mon.bone('ear.L', 'head', (0.08, ht[1] + 0.04, ht[2] - 0.04),
                 (0.18, ht[1] + 0.10, ht[2] + 0.10), both=True)
    if fins:
        bp = mon.bones['body'][2]
        mon.bone('fin.L', 'body', (0.10, bp[1], bp[2] - 0.04), (0.24, bp[1] + 0.08, bp[2] - 0.08), both=True)
    return mon


def rig_fish(mon, length=0.85, height=0.68, z=0.34, width=0.24, tail=3, fins=True, back_fins=False):
    """6. 鱼/水生骨架（流线水平 body/head + 尾鳍链 tail1..tailN + 胸鳍 fin.L/R）"""
    L, h, w, cz = float(length), float(height), float(width), float(z)
    mon.bone('body', None, (0.0, 0.12 * L, cz), (0.0, -0.18 * L, cz))
    mon.bone('head', 'body', (0.0, -0.18 * L, cz), (0.0, -0.46 * L, cz))
    if tail and int(tail) > 0:
        n = int(tail)
        pts = [(0.0, 0.12 * L + i * (0.46 * L / n), cz) for i in range(n + 1)]
        rig_chain(mon, 'tail', pts, parent='body')
    if fins:
        mon.bone('fin.L', 'body', (0.72 * w, -0.10 * L, cz - 0.06 * h),
                 (1.48 * w, 0.06 * L, cz - 0.12 * h), both=True)
    if back_fins:
        mon.bone('fin.bl', 'body', (0.52 * w, 0.10 * L, cz - 0.10 * h),
                 (1.05 * w, 0.22 * L, cz - 0.16 * h), both=True)
    return mon


def rig_insect(mon, length=0.72, height=0.58, body_z=0.26, width=0.24,
               tail=2, wings=False, antennae=True):
    """7. 六足虫骨架（胸 body + 头 head + 腹 tail1.. + 六腿 leg.fl/fr/ml/mr/bl/br + 触角）"""
    L, h, bz, w = float(length), float(height), float(body_z), float(width)
    mon.bone('body', None, (0.0, 0.14 * L, bz), (0.0, -0.18 * L, bz + 0.02 * h))
    mon.bone('head', 'body', (0.0, -0.18 * L, bz + 0.02 * h), (0.0, -0.44 * L, bz + 0.16 * h))
    if tail and int(tail) > 0:
        n = int(tail)
        pts = [(0.0, 0.14 * L + i * (0.38 * L / n), bz + i * 0.02 * h) for i in range(n + 1)]
        rig_chain(mon, 'tail', pts, parent='body')
    mon.bone('leg.fl', None, (0.70 * w, -0.18 * L, bz - 0.02 * h), (1.16 * w, -0.26 * L, 0.0), both=True)
    mon.bone('leg.ml', None, (0.78 * w, 0.00 * L, bz - 0.02 * h), (1.28 * w, 0.00 * L, 0.0), both=True)
    mon.bone('leg.bl', None, (0.72 * w, 0.18 * L, bz - 0.02 * h), (1.20 * w, 0.28 * L, 0.0), both=True)
    if antennae:
        mon.bone('ear.L', 'head', (0.34 * w, -0.38 * L, bz + 0.16 * h),
                 (0.66 * w, -0.52 * L, bz + 0.34 * h), both=True)
    if wings:
        mon.bone('wing.L', 'body', (0.55 * w, 0.02 * L, bz + 0.12 * h),
                 (1.85 * w, 0.22 * L, bz + 0.28 * h), both=True)
    return mon


def rig_dragon(mon, height=1.12, width=0.28, quad=False, wing_segs=2,
               tail=4, neck_segs=2, jaw=True, horns=True):
    """8. 带翼龙骨架（双足或四足躯干 + 长颈 + 下巴 + 两节折翼 + 长尾链 + 龙角）"""
    h, w = float(height), float(width)
    if quad:
        L = 0.72 * h
        bz = 0.42 * h
        mon.bone('body', None, (0.0, 0.34 * L, bz), (0.0, 0.0, bz + 0.03 * h))
        mon.bone('spine2', 'body', (0.0, 0.0, bz + 0.03 * h), (0.0, -0.34 * L, bz + 0.08 * h))
        chest = 'spine2'
        n0 = (0.0, -0.34 * L, bz + 0.08 * h)
        head0 = (0.0, -0.46 * L, 0.76 * h)
        head1 = (0.0, -0.56 * L, h)
        mon.bone('leg.fl', None, (0.62 * w, -0.30 * L, bz - 0.02 * h), (0.62 * w, -0.32 * L, 0.0), both=True)
        mon.bone('leg.bl', None, (0.62 * w, 0.30 * L, bz - 0.02 * h), (0.62 * w, 0.32 * L, 0.0), both=True)
        wing_root = (0.72 * w, -0.14 * L, bz + 0.14 * h)
        tail_root = (0.0, 0.38 * L, bz + 0.02 * h)
    else:
        mon.bone('body', None, (0.0, 0.04 * h, 0.28 * h), (0.0, 0.0, 0.48 * h))
        mon.bone('spine2', 'body', (0.0, 0.0, 0.48 * h), (0.0, -0.04 * h, 0.66 * h))
        chest = 'spine2'
        n0 = (0.0, -0.04 * h, 0.66 * h)
        head0 = (0.0, -0.12 * h, 0.84 * h)
        head1 = (0.0, -0.18 * h, h)
        mon.bone('leg.L', None, (0.58 * w, 0.02 * h, 0.30 * h), (0.60 * w, -0.02 * h, 0.0), both=True)
        mon.bone('arm.L', chest, (0.88 * w, -0.04 * h, 0.60 * h), (1.32 * w, -0.16 * h, 0.42 * h), both=True)
        wing_root = (0.74 * w, 0.06 * h, 0.62 * h)
        tail_root = (0.0, 0.12 * h, 0.26 * h)

    if int(neck_segs) >= 2:
        mid = tuple(0.5 * (n0[k] + head0[k]) for k in range(3))
        mon.bone('neck', chest, n0, mid)
        mon.bone('neck2', 'neck', mid, head0)
        head_par = 'neck2'
    else:
        mon.bone('neck', chest, n0, head0)
        head_par = 'neck'
    mon.bone('head', head_par, head0, head1)
    if jaw:
        mon.bone('jaw', 'head', (0.0, head0[1] - 0.04 * h, head0[2] + 0.04 * h),
                 (0.0, head1[1] - 0.12 * h, head0[2] + 0.01 * h))
    if horns:
        mon.bone('ear.L', 'head', (0.44 * w, head1[1] + 0.06 * h, head1[2] - 0.04 * h),
                 (0.76 * w, head1[1] + 0.18 * h, head1[2] + 0.14 * h), both=True)
    # 两节折翼（wing.L -> wing2.L）
    w1 = (wing_root[0] + 1.15 * w, wing_root[1] + 0.10 * h, wing_root[2] + 0.16 * h)
    if int(wing_segs) >= 2:
        w2 = (wing_root[0] + 2.35 * w, wing_root[1] + 0.20 * h, wing_root[2] + 0.02 * h)
        rig_chain(mon, 'wing.L', [wing_root, w1, w2], parent=chest, both=True)
    else:
        mon.bone('wing.L', chest, wing_root, w1, both=True)
    if tail and int(tail) > 0:
        n = int(tail)
        pts = [(0.0, tail_root[1] + i * 0.16 * h,
                max(0.08 * h, tail_root[2] - 0.04 * h * math.sin(i / n * math.pi) + i * 0.03 * h))
               for i in range(n + 1)]
        rig_chain(mon, 'tail', pts, parent='body')
    return mon


def rig_float(mon, height=0.92, width=0.28, arms=True, tail=2, wings=False, ears=True, props=0):
    """9. 飘浮/幽灵/蜜蜂/蝙蝠骨架（无腿脚，建在 z≈0，离地高度由动作 hover 控制）"""
    h, w = float(height), float(width)
    mon.bone('body', None, (0.0, 0.0, 0.14 * h), (0.0, 0.0, 0.54 * h))
    mon.bone('head', 'body', (0.0, 0.0, 0.54 * h), (0.0, 0.0, h))
    if arms:
        mon.bone('arm.L', 'body', (0.78 * w, -0.02 * h, 0.48 * h), (1.18 * w, -0.10 * h, 0.34 * h), both=True)
    if wings:
        mon.bone('wing.L', 'body', (0.72 * w, 0.08 * h, 0.52 * h), (1.95 * w, 0.16 * h, 0.64 * h), both=True)
    if ears:
        mon.bone('ear.L', 'head', (0.48 * w, 0.0, 0.88 * h), (0.82 * w, 0.02 * h, 1.08 * h), both=True)
    if tail and int(tail) > 0:
        n = int(tail)
        pts = [(0.0, 0.08 * h + i * 0.14 * h, 0.18 * h - i * 0.03 * h) for i in range(n + 1)]
        rig_chain(mon, 'tail', pts, parent='body')
    for i in range(int(props)):
        ang = i * (2.0 * math.pi / max(1, int(props)))
        px, py = math.cos(ang) * 1.15 * w, math.sin(ang) * 1.15 * w
        mon.bone(f'prop.{i + 1}', 'body', (px, py, 0.65 * h), (px, py, 0.78 * h))
    return mon


def rig_giant(mon, height=1.15, width=0.38, hip_z=0.32, shoulder_z=0.76, hands=True, props=0):
    """10. 巨人/岩石傀儡骨架（宽肩厚臂粗腿，配 stomp 重步动作）"""
    h, w = float(height), float(width)
    hz, sz = float(hip_z) * h, float(shoulder_z) * h
    mid = 0.5 * (hz + sz)
    mon.bone('body', None, (0.0, 0.0, hz), (0.0, 0.0, mid))
    mon.bone('spine2', 'body', (0.0, 0.0, mid), (0.0, 0.0, sz))
    mon.bone('head', 'spine2', (0.0, -0.04 * h, sz - 0.02 * h), (0.0, -0.04 * h, h))
    mon.bone('leg.L', None, (0.58 * w, 0.0, hz), (0.60 * w, -0.02 * h, 0.0), both=True)
    ax1, az1 = 1.38 * w, hz + 0.06 * h
    mon.bone('arm.L', 'spine2', (0.98 * w, 0.0, sz - 0.04 * h), (ax1, -0.04 * h, az1), both=True)
    if hands:
        mon.bone('hand.L', 'arm.L', (ax1, -0.04 * h, az1), (ax1 + 0.04 * h, -0.08 * h, az1 - 0.14 * h), both=True)
    for i in range(int(props)):
        s = 1.0 if i % 2 == 0 else -1.0
        mon.bone(f'prop.{i + 1}', 'spine2', (s * 0.85 * w, 0.10 * h, sz + 0.08 * h),
                 (s * 0.95 * w, 0.12 * h, sz + 0.22 * h))
    return mon


def rig_ball(mon, radius=0.45, center_z=None, ears=False, tail=0, props=0):
    """11. 无四肢圆球骨架（球形/滚球/蛋形，下半 body + 上半 head，零手脚）"""
    r = float(radius)
    cz = r if center_z is None else float(center_z)
    mon.bone('body', None, (0.0, 0.0, max(0.03, cz - 0.65 * r)), (0.0, 0.0, cz + 0.05 * r))
    mon.bone('head', 'body', (0.0, 0.0, cz + 0.05 * r), (0.0, 0.0, cz + 0.82 * r))
    if ears:
        mon.bone('ear.L', 'head', (0.55 * r, 0.0, cz + 0.65 * r), (0.95 * r, 0.0, cz + 1.02 * r), both=True)
    if tail and int(tail) > 0:
        n = int(tail)
        pts = [(0.0, 0.82 * r + i * 0.22 * r, cz - 0.10 * r + i * 0.10 * r) for i in range(n + 1)]
        rig_chain(mon, 'tail', pts, parent='body')
    for i in range(int(props)):
        mon.bone(f'prop.{i + 1}', 'head', (0.0, 0.0, cz + 0.95 * r), (0.0, 0.0, cz + 1.15 * r))
    return mon


def rig_thing(mon, height=0.95, width=0.30, split_z=0.52, arms=False, ears=False, props=1):
    """12. 器物/植物/灯笼/蛋糕骨架（底座 body + 顶盖 head + 可选挂件 prop.top）"""
    h, w = float(height), float(width)
    sz = float(split_z) * h
    mon.bone('body', None, (0.0, 0.0, 0.06 * h), (0.0, 0.0, sz))
    mon.bone('head', 'body', (0.0, 0.0, sz), (0.0, 0.0, 0.94 * h))
    if arms:
        mon.bone('arm.L', 'body', (0.85 * w, 0.0, sz - 0.06 * h), (1.20 * w, -0.06 * h, sz - 0.14 * h), both=True)
    if ears:
        mon.bone('ear.L', 'head', (0.45 * w, 0.0, 0.88 * h), (0.78 * w, 0.0, 1.06 * h), both=True)
    if props:
        if isinstance(props, (list, tuple)):
            for nm in props:
                bn = nm if nm.startswith('prop.') else f'prop.{nm}'
                mon.bone(bn, 'head', (0.0, 0.0, 0.94 * h), (0.0, 0.0, 1.12 * h))
        else:
            for i in range(int(props)):
                bn = 'prop.top' if i == 0 else f'prop.{i + 1}'
                mon.bone(bn, 'head', (0.0, 0.0, 0.94 * h + i * 0.02), (0.0, 0.0, 1.12 * h + i * 0.02))
    return mon


# ---------- Blender 骨架生成、蒙皮绑定与自动校验 ----------

def build_armature(mon, bbox=None):
    """按 Mon.bones 创建 Blender 骨架 'rig'（含非形变 root 骨）；若未填骨头则自动配 body/head"""
    import bpy

    ad = bpy.data.armatures.new('rig')
    arm = bpy.data.objects.new('rig', ad)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')

    eb_root = ad.edit_bones.new('root')
    eb_root.head = (0.0, 0.0, 0.0)
    eb_root.tail = (0.0, 0.15, 0.0)
    eb_root.use_deform = False

    bones_spec = dict(mon.bones)
    if not bones_spec:
        bmin, bmax = bbox if bbox is not None else _mesh_bbox(mon)
        bmin = np.asarray(bmin, dtype=float)
        bmax = np.asarray(bmax, dtype=float)
        h = max(float(bmax[2] - bmin[2]), 0.4)
        cx = float(0.5 * (bmin[0] + bmax[0]))
        cy = float(0.5 * (bmin[1] + bmax[1]))
        z0 = float(bmin[2])
        bones_spec['body'] = (None, (cx, cy, z0 + h * 0.12), (cx, cy, z0 + h * 0.54))
        bones_spec['head'] = ('body', (cx, cy, z0 + h * 0.54), (cx, cy, z0 + h * 0.94))

    # 第一遍：先建全部骨头（避免父骨写在子骨后面时找不到）
    created = {}
    for name, (_, a, b) in bones_spec.items():
        eb = ad.edit_bones.new(name)
        ha = np.asarray(a, dtype=float)
        hb = np.asarray(b, dtype=float)
        if np.linalg.norm(hb - ha) < 1e-3:
            hb = ha + np.array([0.0, 0.0, 0.06], dtype=float)
        eb.head = tuple(ha.tolist())
        eb.tail = tuple(hb.tolist())
        eb.roll = 0.0
        eb.use_deform = True
        created[name] = eb

    # 第二遍：接上父子关系
    for name, (parent, _, _) in bones_spec.items():
        eb = created[name]
        p_name = parent if (parent and parent in ad.edit_bones and parent != name) else 'root'
        eb.parent = ad.edit_bones[p_name]
        eb.use_connect = False

    bpy.ops.object.mode_set(mode='OBJECT')
    return arm


def _match_parts_to_mesh(mon, n_verts):
    """匹配 export.py 合并进 obj 的有效零件与顶点区间；若顶点数对不上返回 None"""
    non_empty = [p for p in mon.parts if len(p.v) > 0 and p.f is not None and len(p.f) > 0]
    if sum(len(p.v) for p in non_empty) == n_verts:
        return non_empty
    valid = [p for p in non_empty if _has_valid_tri(p.v, p.f)]
    if sum(len(p.v) for p in valid) == n_verts:
        return valid
    return None


def assign_weights(mon, arm, obj, smooth=None, smooth_factor=None):
    """给合并网格写归一权重（每点最多 4 根、零无权重顶点），并支持按需平滑。
    返回无明确权重而自动就近绑定的顶点数。"""
    deform_bones = [b for b in arm.data.bones if b.use_deform]
    if not deform_bones:
        raise ValueError('骨架里没有任何形变骨头')
    bone_names = [b.name for b in deform_bones]
    bone_idx = {bn: i for i, bn in enumerate(bone_names)}
    segs_all = [(b.name, np.array(b.head_local, dtype=float), np.array(b.tail_local, dtype=float))
                for b in deform_bones]
    segs_auto = [s for s in segs_all if not _is_overlay_bone(s[0])]
    if not segs_auto:
        segs_auto = segs_all

    n_verts = len(obj.data.vertices)
    if n_verts == 0:
        return 0
    co_flat = np.empty(n_verts * 3, dtype=float)
    obj.data.vertices.foreach_get('co', co_flat)
    V = co_flat.reshape(n_verts, 3)

    W = np.zeros((n_verts, len(bone_names)), dtype=float)
    rigid_mask = np.zeros(n_verts, dtype=bool)
    fallback_cnt = 0

    def _fill_auto(verts_sub, row_slice):
        wdict = auto_weights(verts_sub, segs_auto, falloff=0.11, exclude=None)
        for bn, arr in wdict.items():
            if bn in bone_idx:
                W[row_slice, bone_idx[bn]] = arr

    matched = _match_parts_to_mesh(mon, n_verts)
    if matched is not None:
        v_off = 0
        for p in matched:
            n = len(p.v)
            sl = slice(v_off, v_off + n)
            vp = V[sl]
            is_rigid_part = bool(p.loose or p.img is not None)

            if p.w:
                used = False
                for bn, arr in p.w.items():
                    if bn in bone_idx:
                        a = np.asarray(arr, dtype=float)
                        if len(a) == n:
                            W[sl, bone_idx[bn]] += np.maximum(a, 0.0)
                            used = True
                            if _is_overlay_bone(bn):
                                is_rigid_part = True
                if not used:
                    _fill_auto(vp, sl)
                    fallback_cnt += n
                else:
                    empty = W[sl].sum(axis=1) <= 1e-5
                    if np.any(empty):
                        idx_e = np.where(empty)[0]
                        wdict = auto_weights(vp[idx_e], segs_auto, falloff=0.11, exclude=None)
                        for bn, arr in wdict.items():
                            if bn in bone_idx:
                                W[v_off + idx_e, bone_idx[bn]] = arr
                        fallback_cnt += int(len(idx_e))
            elif isinstance(p.bone, (list, tuple)):
                sub_segs = [s for s in segs_all if s[0] in p.bone]
                if sub_segs:
                    uv_u = p.uv[:, 0] if (p.uv is not None and len(p.uv) == n) else None
                    wdict = chain_weights(vp, sub_segs, uv_u=uv_u, falloff=0.14)
                    for bn, arr in wdict.items():
                        W[sl, bone_idx[bn]] = arr
                else:
                    _fill_auto(vp, sl)
                    fallback_cnt += n
            elif isinstance(p.bone, str) and p.bone in bone_idx:
                W[sl, bone_idx[p.bone]] = 1.0
                if _is_overlay_bone(p.bone):
                    is_rigid_part = True
            else:
                _fill_auto(vp, sl)
                fallback_cnt += n

            if is_rigid_part:
                rigid_mask[sl] = True
            v_off += n
    else:
        _fill_auto(V, slice(0, n_verts))
        fallback_cnt = n_verts

    W = _top4_normalize(W)

    # 可选权重平滑（仅平滑软体连接部位，不碰贴花、飘浮件和眼皮/表情骨）
    if smooth is None:
        sm_opt = mon.opt.get('weight_smooth', 0)
        iters = 2 if sm_opt is True else int(sm_opt or 0)
    else:
        iters = 2 if smooth is True else int(smooth or 0)
    if iters > 0:
        fac = float(mon.opt.get('weight_smooth_factor', 0.45) if smooth_factor is None else smooth_factor)
        edges = _obj_edges(obj)
        lock_cols = np.array([_is_overlay_bone(bn) for bn in bone_names], dtype=bool)
        W = _laplacian_smooth_matrix(W, edges, iters=iters, factor=fac,
                                     lock_verts=rigid_mask, lock_cols=lock_cols)

    # 兜底：彻底保证零无权重顶点
    bad = W.sum(axis=1) <= 1e-6
    if np.any(bad):
        bad_idx = np.where(bad)[0]
        d2 = np.stack([_point_seg_dist2(V[bad_idx], ha, hb)[0] for _, ha, hb in segs_auto], axis=1)
        best = np.argmin(d2, axis=1)
        for k, vi in enumerate(bad_idx):
            W[vi, bone_idx[segs_auto[int(best[k])][0]]] = 1.0
        fallback_cnt += int(len(bad_idx))

    W = _top4_normalize(W)
    _write_vertex_groups(obj, bone_names, W)
    return fallback_cnt


def _obj_edges(obj):
    """读取 Blender 网格全部无向边为 (E,2) int32"""
    me = obj.data
    ne = len(me.edges)
    if ne == 0:
        return np.zeros((0, 2), dtype=np.int32)
    arr = np.empty(ne * 2, dtype=np.int32)
    me.edges.foreach_get('vertices', arr)
    return arr.reshape(ne, 2)


def _write_vertex_groups(obj, bone_names, W):
    """把归一权重矩阵 (N, B) 写入 Blender 顶点组（整块 1.0 批量写，零旧组残留）"""
    obj.vertex_groups.clear()
    n = W.shape[0]
    for j, bn in enumerate(bone_names):
        col = W[:, j]
        nz = np.where(col > 1e-4)[0]
        if len(nz) == 0:
            continue
        vg = obj.vertex_groups.new(name=bn)
        ones = nz[col[nz] >= 0.9995]
        frac = nz[col[nz] < 0.9995]
        if len(ones):
            vg.add(ones.tolist(), 1.0, 'REPLACE')
        for vi in frac:
            vg.add([int(vi)], float(col[vi]), 'REPLACE')


def smooth_weights(obj, iters=2, factor=0.45, lock_bones=_NO_AUTO_PREFIX):
    """对已经写好顶点组的 Blender 网格做拉普拉斯权重平滑（保留每点最多 4 根并归一）"""
    if not obj.vertex_groups or len(obj.data.vertices) == 0:
        return obj
    n = len(obj.data.vertices)
    names = [vg.name for vg in obj.vertex_groups]
    b = len(names)
    W = np.zeros((n, b), dtype=float)
    for v in obj.data.vertices:
        for g in v.groups:
            if 0 <= g.group < b:
                W[v.index, g.group] = g.weight
    edges = _obj_edges(obj)
    lock_cols = np.array([bool(lock_bones and nm.startswith(lock_bones)) for nm in names], dtype=bool)
    W = _laplacian_smooth_matrix(W, edges, iters=iters, factor=factor, lock_cols=lock_cols)
    _write_vertex_groups(obj, names, W)
    return obj


def _point_inside_mesh(bvh, pt, margin=0.038):
    """用 6 方向首击面法线朝向 + 最近面距离判断点是否在任意闭合零件体内（兼容多零件重叠网格）"""
    from mathutils import Vector
    p = Vector((float(pt[0]), float(pt[1]), float(pt[2])))
    loc, nrm, _, dist = bvh.find_nearest(p)
    if loc is not None and dist <= margin:
        return True, float(dist)
    # 6 条斜方向射线：在闭合壳内部发出时，首击必然打在壳体内壁（射线与外法线同向 dot > 0）；
    # 多块闭合零件相互穿插重叠时，首击依旧打在内壁，不会受奇偶穿刺次数翻转误判
    dirs = (
        Vector((0.913, 0.311, 0.264)).normalized(),
        Vector((-0.821, 0.437, -0.367)).normalized(),
        Vector((0.219, -0.942, 0.254)).normalized(),
        Vector((-0.341, -0.289, 0.895)).normalized(),
        Vector((0.412, 0.773, -0.482)).normalized(),
        Vector((-0.267, 0.231, -0.935)).normalized(),
    )
    in_votes = 0
    for d in dirs:
        h_loc, h_nrm, _, _ = bvh.ray_cast(p + d * 1e-4, d)
        if h_loc is not None and h_nrm is not None and float(d.dot(h_nrm)) > 0.0:
            in_votes += 1
    return in_votes >= 3, float(dist if loc is not None else 999.0)


def check_rig(mon, arm, obj=None, margin=0.038):
    """骨骼与权重自检：骨头数 ≤ 40、零无权重顶点、每点 ≤ 4 根、骨头落在身体里（排除 loose/prop/lid）"""
    from mathutils.bvhtree import BVHTree

    bone_count = len(arm.data.bones)
    warnings = []
    if bone_count > 40:
        warnings.append(f'骨骼超过 40 根：{bone_count}')

    unweighted = 0
    max_inf = 0
    outside_bones = []
    loose_bones = set()
    solid_bones = set()
    if mon is not None:
        for p in mon.parts:
            dst = loose_bones if p.loose else solid_bones
            if isinstance(p.bone, str):
                dst.add(p.bone)
            elif isinstance(p.bone, (list, tuple)):
                dst.update(p.bone)
            if p.w:
                dst.update(p.w.keys())
        loose_bones -= solid_bones

    if obj is not None and obj.type == 'MESH' and len(obj.data.vertices) > 0:
        for v in obj.data.vertices:
            cnt = sum(1 for g in v.groups if g.weight > 1e-5)
            if cnt == 0:
                unweighted += 1
            if cnt > max_inf:
                max_inf = cnt
        if unweighted > 0:
            warnings.append(f'有 {unweighted} 个顶点没有骨骼权重')
        if max_inf > 4:
            warnings.append(f'有顶点绑定超过 4 根骨骼（最多 {max_inf}）')

        # 建网格 BVH 检查形变骨中点是否在体内
        verts = [tuple(v.co) for v in obj.data.vertices]
        polys = [tuple(p.vertices) for p in obj.data.polygons]
        if verts and polys:
            bvh = BVHTree.FromPolygons(verts, polys)
            for b in arm.data.bones:
                if not b.use_deform or _is_overlay_bone(b.name) or b.name in loose_bones:
                    continue
                mid = (b.head_local + b.tail_local) * 0.5
                ok_in, dist = _point_inside_mesh(bvh, mid, margin=margin)
                if not ok_in:
                    outside_bones.append((b.name, round(dist, 4)))
            if outside_bones:
                names_s = ', '.join(f'{bn}({d})' for bn, d in outside_bones[:6])
                warnings.append(f'骨骼中点落在身体外：{names_s}')

    return {
        'ok': len(warnings) == 0,
        'bone_count': bone_count,
        'unweighted': unweighted,
        'max_influences': max_inf,
        'outside_bones': outside_bones,
        'warnings': warnings,
    }


def build_rig(mon, obj):
    """export.py 主入口：按 Mon.bones 建骨架、写归一权重、挂 ARMATURE 修改器并自检，返回 arm"""
    n_verts = len(obj.data.vertices)
    if n_verts > 0:
        co = np.empty(n_verts * 3, dtype=float)
        obj.data.vertices.foreach_get('co', co)
        V = co.reshape(n_verts, 3)
        bbox = (V.min(axis=0), V.max(axis=0))
    else:
        bbox = None

    arm = build_armature(mon, bbox=bbox)
    assign_weights(mon, arm, obj)

    obj.parent = arm
    mod = next((m for m in obj.modifiers if m.type == 'ARMATURE'), None)
    if mod is None:
        mod = obj.modifiers.new('Armature', 'ARMATURE')
    mod.object = arm

    chk = check_rig(mon, arm, obj)
    arm['rig_check_ok'] = bool(chk['ok'])
    if chk['warnings']:
        print('RIG_CHECK', mon.id, '; '.join(chk['warnings']))
    return arm
