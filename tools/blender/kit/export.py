# 回声岛 · 怪兽模型打包导出（UV 展开与紧凑排布 → 2×2 超采样烤贴图 + 贴花合成 → COLOR_0 → 骨骼与动作 → GLB + JSON）
#
# 对外接口：
#   export_mon(mon, out_dir=None, tex_size=None, anim=True, image_format='AUTO',
#              save_blend=None, save_tex=None) -> dict（统计信息，同时写出 <out_dir>/<id>.glb 与 <id>.json）
#
# 与 kit/rig.py、kit/anim.py 的衔接约定（存在就优先调，还没写时自动用内置简版骨架与 8 个基础动作）：
#   kit/rig.py : build_rig(mon, obj) -> arm   或 build_armature(mon) -> arm
#   kit/anim.py: make_anims(arm, mon)        或 make_clips(arm, mon)
#
# 导出的 GLB 严格符合 tools/blender/MONSTERS.md §3：
#   - 单个蒙皮网格、一份材质、一张贴图（sRGB PNG/WebP）；脚底 z=0、身高约 1、脸朝 glTF +Z（Blender -Y）
#   - 线性顶点色 COLOR_0：R = 发光（0..1），G = 描边粗细（0..1），B = 1
#   - 每顶点最多 4 根骨骼、权重归一；保留黏土精确梯度法线与 sharp 锐边

import importlib
import importlib.util
import json
import math
import os
import time
import numpy as np
from .base import Ctx, F32, Skin, rgb, smoothstep, unit

__all__ = ['export_mon']

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
DEFAULT_OUT = os.path.join(ROOT, 'art', 'mon4')


# ---------- 三角化与法线计算 ----------

def _triangulate(v, faces):
    """把多边形面拆成干净无重复、无退化的 (M, 3) 三角索引（四边面沿较短对角线切）"""
    if isinstance(faces, np.ndarray) and faces.ndim == 2 and faces.shape[1] == 3:
        arr = faces.astype(np.int32, copy=False)
    else:
        tris = []
        for f in faces:
            k = len(f)
            if k == 3:
                tris.append((int(f[0]), int(f[1]), int(f[2])))
            elif k == 4:
                a, b, c, d = int(f[0]), int(f[1]), int(f[2]), int(f[3])
                d_ac = float(np.sum((v[a] - v[c]) ** 2))
                d_bd = float(np.sum((v[b] - v[d]) ** 2))
                if d_ac <= d_bd:
                    tris.append((a, b, c)); tris.append((a, c, d))
                else:
                    tris.append((a, b, d)); tris.append((b, c, d))
            elif k > 4:
                a = int(f[0])
                for i in range(1, k - 1):
                    tris.append((a, int(f[i]), int(f[i + 1])))
        arr = np.asarray(tris, dtype=np.int32)
    if len(arr) == 0:
        return arr.reshape(0, 3)
    good = (arr[:, 0] != arr[:, 1]) & (arr[:, 1] != arr[:, 2]) & (arr[:, 0] != arr[:, 2])
    arr = arr[good]
    if len(arr):
        keys = np.sort(arr, axis=1)
        _, uniq = np.unique(keys, axis=0, return_index=True)
        arr = arr[np.sort(uniq)]
    return arr


def _corner_normals(v, tris, vn=None, sharp_deg=None):
    """算每个三角角点的单位法线 (M, 3, 3)：保留 Clay 梯度法线，或按 sharp_deg 保留锐利棱角"""
    m = len(tris)
    if m == 0:
        return np.zeros((0, 3, 3), dtype=F32)
    if vn is not None:
        nrm = unit(np.asarray(vn, float)).astype(F32)
        return nrm[tris]

    p0, p1, p2 = v[tris[:, 0]], v[tris[:, 1]], v[tris[:, 2]]
    cross = np.cross(p1 - p0, p2 - p0)
    fn_len = np.linalg.norm(cross, axis=1, keepdims=True)
    fn = (cross / np.maximum(fn_len, 1e-12)).astype(F32)

    if sharp_deg is None:
        # 面积加权平滑顶点法线
        acc = np.zeros((len(v), 3), dtype=np.float64)
        np.add.at(acc, tris[:, 0], cross)
        np.add.at(acc, tris[:, 1], cross)
        np.add.at(acc, tris[:, 2], cross)
        vn_s = unit(acc).astype(F32)
        return vn_s[tris]

    # 按折角阈值 sharp_deg 只合并夹角小于阈值的邻面法线（石头、水晶留棱）
    cos_thr = math.cos(math.radians(float(sharp_deg)))
    inc = [[] for _ in range(len(v))]
    for ti in range(m):
        a, b, c = int(tris[ti, 0]), int(tris[ti, 1]), int(tris[ti, 2])
        inc[a].append(ti); inc[b].append(ti); inc[c].append(ti)
    cn = np.empty((m, 3, 3), dtype=F32)
    for ti in range(m):
        fni = fn[ti]
        for ci in range(3):
            vi = int(tris[ti, ci])
            acc = np.zeros(3, dtype=np.float64)
            for tj in inc[vi]:
                if float(np.dot(fni, fn[tj])) >= cos_thr:
                    acc += cross[tj]
            ln = float(np.linalg.norm(acc))
            cn[ti, ci] = (acc / ln) if ln > 1e-12 else fni
    return cn


def _tri_areas(v, tris):
    p0, p1, p2 = v[tris[:, 0]], v[tris[:, 1]], v[tris[:, 2]]
    return (0.5 * np.linalg.norm(np.cross(p1 - p0, p2 - p0), axis=1)).astype(F32)


# ---------- UV 展开与按密度紧凑排布 ----------

def _smart_project_part(v, tris, angle_deg=66.0):
    """用 Blender smart_project 给单个非贴花零件算无重叠角点 UV (M, 3, 2)"""
    import bpy
    me = bpy.data.meshes.new('_uv_tmp')
    me.from_pydata(v.tolist(), [], tris.tolist())
    me.update()
    ob = bpy.data.objects.new('_uv_tmp', me)
    bpy.context.scene.collection.objects.link(ob)
    try:
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(angle_deg), island_margin=0.004, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        uv_layer = me.uv_layers.active
        m = len(tris)
        uv = np.zeros((m, 3, 2), dtype=F32)
        if uv_layer is not None:
            buf = np.empty(m * 3 * 2, dtype=F32)
            uv_layer.data.foreach_get('uv', buf)
            uv = buf.reshape(m, 3, 2)
        return uv
    finally:
        bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.meshes.remove(me, do_unlink=True)


def _split_uv_islands(uv_corners):
    """按共享 UV 顶点把三角分成连通的 UV 岛列表（每个元素是三角索引数组）"""
    m = len(uv_corners)
    if m == 0:
        return []
    # 把相近 UV 顶点量化成键，通过共享键连成岛
    q = np.round(uv_corners * 1e4).astype(np.int64)
    vmap = {}
    adj = [[] for _ in range(m)]
    for ti in range(m):
        for ci in range(3):
            key = (int(q[ti, ci, 0]), int(q[ti, ci, 1]))
            prev = vmap.get(key)
            if prev is None:
                vmap[key] = [ti]
            else:
                for oj in prev:
                    adj[ti].append(oj)
                    adj[oj].append(ti)
                if len(prev) < 16:
                    prev.append(ti)
    seen = np.zeros(m, dtype=bool)
    islands = []
    for i in range(m):
        if seen[i]:
            continue
        stack = [i]
        seen[i] = True
        comp = []
        while stack:
            cur = stack.pop()
            comp.append(cur)
            for nb in adj[cur]:
                if not seen[nb]:
                    seen[nb] = True
                    stack.append(nb)
        islands.append(np.asarray(comp, dtype=np.int32))
    return islands


def _maxrects_pack(rects, side, pad):
    """MaxRects-BSSF 装箱：rects = [(id, w, h)], 尝试装进 side×side，留边距 pad；成功返回 {id: (x, y, rot)}"""
    free = [(0.0, 0.0, side, side)]
    placed = {}
    # 按最长边降序排，利用率最高
    order = sorted(rects, key=lambda r: (max(r[1], r[2]), r[1] * r[2]), reverse=True)
    for rid, rw, rh in order:
        w = rw + pad
        h = rh + pad
        best_score = (1e18, 1e18)
        best_pos = None
        for fx, fy, fw, fh in free:
            if w <= fw + 1e-7 and h <= fh + 1e-7:
                short_s = min(fw - w, fh - h)
                long_s = max(fw - w, fh - h)
                if (short_s, long_s) < best_score:
                    best_score = (short_s, long_s)
                    best_pos = (fx, fy, w, h, False)
            if abs(w - h) > 1e-6 and h <= fw + 1e-7 and w <= fh + 1e-7:
                short_s = min(fw - h, fh - w)
                long_s = max(fw - h, fh - w)
                if (short_s, long_s) < best_score:
                    best_score = (short_s, long_s)
                    best_pos = (fx, fy, h, w, True)
        if best_pos is None:
            return None
        px, py, pw, ph, rot = best_pos
        placed[rid] = (px + pad * 0.5, py + pad * 0.5, rot)
        # 切分所有与已放置块相交的空闲矩形
        new_free = []
        for fx, fy, fw, fh in free:
            if px >= fx + fw - 1e-7 or px + pw <= fx + 1e-7 or py >= fy + fh - 1e-7 or py + ph <= fy + 1e-7:
                new_free.append((fx, fy, fw, fh))
                continue
            if px > fx + 1e-7:
                new_free.append((fx, fy, px - fx, fh))
            if px + pw < fx + fw - 1e-7:
                new_free.append((px + pw, fy, (fx + fw) - (px + pw), fh))
            if py > fy + 1e-7:
                new_free.append((fx, fy, fw, py - fy))
            if py + ph < fy + fh - 1e-7:
                new_free.append((fx, py + ph, fw, (fy + fh) - (py + ph)))
        # 剔除被其他空闲块完全包含的冗余块
        pruned = []
        n_f = len(new_free)
        for i in range(n_f):
            ax, ay, aw, ah = new_free[i]
            if aw <= 1e-6 or ah <= 1e-6:
                continue
            contained = False
            for j in range(n_f):
                if i == j:
                    continue
                bx, by, bw, bh = new_free[j]
                if bx <= ax + 1e-7 and by <= ay + 1e-7 and bx + bw >= ax + aw - 1e-7 and by + bh >= ay + ah - 1e-7:
                    contained = True
                    break
            if not contained:
                pruned.append((ax, ay, aw, ah))
        free = pruned
    return placed


def _pack_all_uvs(parts_prep, tex_size):
    """给所有零件建 UV 岛、按 3D 面积 × part.dense 缩放、整体紧凑排入 [0,1]²，返回 (atlas_uv_list, fill_ratio)"""
    islands = []  # (part_idx, tri_indices, local_uv(K,3,2), w, h)
    uv_raw_per_part = []

    for pi, pinfo in enumerate(parts_prep):
        part = pinfo['part']
        v = pinfo['v']
        tris = pinfo['tris']
        areas3 = pinfo['areas']
        dense = max(float(part.dense), 0.25)

        if part.img is not None and part.img_uv is not None:
            # 贴花（眼睛、嘴等）整块保持原矩形不断裂，按密度放进图集
            iuv = np.asarray(part.img_uv, dtype=F32)
            uv_c = iuv[tris]
            u0 = uv_c.reshape(-1, 2).min(axis=0)
            uv_loc = uv_c - u0
            uv_a = float(0.5 * np.sum(np.abs(
                (uv_loc[:, 1, 0] - uv_loc[:, 0, 0]) * (uv_loc[:, 2, 1] - uv_loc[:, 0, 1]) -
                (uv_loc[:, 2, 0] - uv_loc[:, 0, 0]) * (uv_loc[:, 1, 1] - uv_loc[:, 0, 1])
            )))
            a3 = float(np.sum(areas3))
            # 至少保留原图对应的较高清密度
            sc = math.sqrt(max(a3, 1e-6) / max(uv_a, 1e-6)) * max(dense, 1.8)
            uv_loc = uv_loc * F32(sc)
            mx = uv_loc.reshape(-1, 2).max(axis=0)
            w, h = max(float(mx[0]), 1e-4), max(float(mx[1]), 1e-4)
            islands.append((pi, np.arange(len(tris), dtype=np.int32), uv_loc, w, h))
            uv_raw_per_part.append(np.zeros((len(tris), 3, 2), dtype=F32))
        else:
            uv_c = _smart_project_part(v, tris)
            comps = _split_uv_islands(uv_c)
            for comp in comps:
                sub = uv_c[comp]
                u0 = sub.reshape(-1, 2).min(axis=0)
                sub_loc = sub - u0
                uv_a = float(0.5 * np.sum(np.abs(
                    (sub_loc[:, 1, 0] - sub_loc[:, 0, 0]) * (sub_loc[:, 2, 1] - sub_loc[:, 0, 1]) -
                    (sub_loc[:, 2, 0] - sub_loc[:, 0, 0]) * (sub_loc[:, 1, 1] - sub_loc[:, 0, 1])
                )))
                a3 = float(np.sum(areas3[comp]))
                sc = math.sqrt(max(a3, 1e-8) / max(uv_a, 1e-8)) * dense
                sub_loc = sub_loc * F32(sc)
                mx = sub_loc.reshape(-1, 2).max(axis=0)
                w, h = max(float(mx[0]), 1e-4), max(float(mx[1]), 1e-4)
                islands.append((pi, comp, sub_loc, w, h))
            uv_raw_per_part.append(np.zeros((len(tris), 3, 2), dtype=F32))

    if not islands:
        return uv_raw_per_part, 0.0

    rects = [(idx, isl[3], isl[4]) for idx, isl in enumerate(islands)]
    tot_area = sum(w * h for _, w, h in rects)
    max_dim = max(max(w, h) for _, w, h in rects)
    margin_frac = max(3.5, tex_size / 128.0) / float(tex_size)

    # 二分搜索最小正方形边长 side（含每块四周像素边距）
    lo = max(math.sqrt(tot_area) * 1.02, max_dim / max(1.0 - margin_frac * 2, 0.5))
    hi = lo * 1.5
    placed = None
    for _ in range(12):
        res = _maxrects_pack(rects, hi, hi * margin_frac)
        if res is not None:
            placed = res
            break
        hi *= 1.4
    if placed is None:
        raise RuntimeError('UV 装箱失败')
    best_side = hi
    best_placed = placed
    for _ in range(10):
        mid = 0.5 * (lo + hi)
        res = _maxrects_pack(rects, mid, mid * margin_frac)
        if res is not None:
            best_side = mid
            best_placed = res
            hi = mid
        else:
            lo = mid

    inv = F32(1.0 / max(best_side, 1e-6))
    for idx, (pi, comp, uv_loc, w, h) in enumerate(islands):
        px, py, rot = best_placed[idx]
        if rot:
            # 旋转 90°：(u, v) → (v, w - u) 放入 (h × w) 槽
            u_new = uv_loc[..., 1]
            v_new = F32(w) - uv_loc[..., 0]
            uv_rot = np.stack([u_new, v_new], axis=-1)
        else:
            uv_rot = uv_loc
        uv_placed = (uv_rot + np.array([px, py], F32)) * inv
        uv_raw_per_part[pi][comp] = np.clip(uv_placed, F32(0.0), F32(1.0))

    fill = tot_area / (best_side * best_side)
    return uv_raw_per_part, float(fill)


# ---------- 2×2 超采样 numpy UV 烤贴图 + 贴花合成 + 扩边 ----------

def _sample_rgba_bilinear(img, u, v):
    """从 (H, W, 4) uint8 sRGB RGBA 贴花里双线性采样（v 向上：v=1 在第 0 行）"""
    H, W = img.shape[0], img.shape[1]
    x = np.clip(u, F32(0.0), F32(1.0)) * F32(W - 1)
    y = np.clip(F32(1.0) - v, F32(0.0), F32(1.0)) * F32(H - 1)
    x0 = np.floor(x).astype(np.int32); x1 = np.minimum(x0 + 1, W - 1)
    y0 = np.floor(y).astype(np.int32); y1 = np.minimum(y0 + 1, H - 1)
    fx = (x - x0)[:, None]; fy = (y - y0)[:, None]
    c00 = img[y0, x0].astype(F32) / F32(255.0)
    c10 = img[y0, x1].astype(F32) / F32(255.0)
    c01 = img[y1, x0].astype(F32) / F32(255.0)
    c11 = img[y1, x1].astype(F32) / F32(255.0)
    c0 = c00 * (F32(1.0) - fx) + c10 * fx
    c1 = c01 * (F32(1.0) - fx) + c11 * fx
    return c0 * (F32(1.0) - fy) + c1 * fy


def _apply_builtin_shade(col, ctx, strength):
    """按 Skin.shade 自动加一层干净克制的明暗（轻顶光 + 暖/冷底影 + 夹缝 AO）"""
    s = float(np.clip(strength, 0.0, 2.0))
    if s <= 1e-4:
        return col
    out = col.copy()
    nz = ctx.nrm[:, 2].astype(F32)
    # 轻微顶光提亮
    top_m = smoothstep(F32(0.35), F32(0.88), nz) * F32(0.065 * s)
    out = out + (np.array([1.0, 0.99, 0.95], F32)[None, :] - out) * top_m[:, None]
    # 干净的底面压暗（偏一点饱和冷色，不发脏）
    bot_m = (F32(1.0) - smoothstep(F32(-0.55), F32(0.05), nz)) * F32(0.14 * s)
    bot_tint = np.array([0.84, 0.82, 0.89], F32)
    out = out * (F32(1.0) - bot_m[:, None]) + (out * bot_tint[None, :]) * bot_m[:, None]
    # 夹缝 AO 轻压暗
    if ctx.ao is not None:
        occ = (F32(1.0) - smoothstep(F32(0.22), F32(0.86), ctx.ao.astype(F32))) * F32(0.20 * s)
        ao_tint = np.array([0.78, 0.76, 0.84], F32)
        out = out * (F32(1.0) - occ[:, None]) + (out * ao_tint[None, :]) * occ[:, None]
    return np.clip(out, F32(0.0), F32(1.0))


def _dilate_borders(tex, valid, iters=16):
    """快速向量化 8 邻域外扩 + 剩余空隙填补，彻底消除 UV 缝与深层 mipmap 黑边"""
    img = tex.copy()
    val = valid.copy()
    H, W = val.shape
    shifts = [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)]
    for _ in range(iters):
        if np.all(val):
            break
        acc = np.zeros_like(img)
        cnt = np.zeros((H, W), dtype=F32)
        for dy, dx in shifts:
            y0s = max(0, -dy); y1s = H - max(0, dy)
            x0s = max(0, -dx); x1s = W - max(0, dx)
            y0d = max(0, dy);  y1d = H - max(0, -dy)
            x0d = max(0, dx);  x1d = W - max(0, -dx)
            mv = val[y0s:y1s, x0s:x1s]
            acc[y0d:y1d, x0d:x1d] += img[y0s:y1s, x0s:x1s] * mv[..., None]
            cnt[y0d:y1d, x0d:x1d] += mv.astype(F32)
        fill = (~val) & (cnt > 0.5)
        if not np.any(fill):
            break
        img[fill] = acc[fill] / cnt[fill, None]
        val[fill] = True
    # 若极大空隙里还有未填像素，用已涂像素均色补平（免得黑块干扰 WebP/PNG 压缩）
    if not np.all(val) and np.any(val):
        img[~val] = img[val].mean(axis=0)
    return img


def _bake_texture(parts_prep, uv_list, tex_size, primary_clay, primary_skin, z_shift=0.0):
    """在 UV 空间做 2×2 超采样光栅化，逐像素求 Skin.eval + 贴花混合 + 扩边，返回 (H, W, 3) float32 sRGB（底行在前）"""
    S = int(tex_size) * 2
    tri_part = []
    tri_local = []
    uv_all = []
    for pi, uv_c in enumerate(uv_list):
        m = len(uv_c)
        if m == 0:
            continue
        tri_part.append(np.full(m, pi, dtype=np.int32))
        tri_local.append(np.arange(m, dtype=np.int32))
        uv_all.append(uv_c)
    if not uv_all:
        return np.full((tex_size, tex_size, 3), 0.8, dtype=F32)

    uv_all = np.concatenate(uv_all, axis=0)
    tri_part = np.concatenate(tri_part, axis=0)
    tri_local = np.concatenate(tri_local, axis=0)

    hit_tri = np.full((S, S), -1, dtype=np.int32)
    bary1 = np.zeros((S, S), dtype=F32)
    bary2 = np.zeros((S, S), dtype=F32)

    # 像素中心坐标 [0.5/S .. (S-0.5)/S]
    inv_S = F32(1.0 / S)
    # 逐三角在各自小包围盒里向量化光栅化（几千个三角只需 ~0.15s）
    U0 = uv_all[:, 0, 0] * S; V0 = uv_all[:, 0, 1] * S
    U1 = uv_all[:, 1, 0] * S; V1 = uv_all[:, 1, 1] * S
    U2 = uv_all[:, 2, 0] * S; V2 = uv_all[:, 2, 1] * S
    X0 = np.clip(np.floor(np.minimum(np.minimum(U0, U1), U2)).astype(np.int32), 0, S - 1)
    X1 = np.clip(np.ceil(np.maximum(np.maximum(U0, U1), U2)).astype(np.int32), 0, S)
    Y0 = np.clip(np.floor(np.minimum(np.minimum(V0, V1), V2)).astype(np.int32), 0, S - 1)
    Y1 = np.clip(np.ceil(np.maximum(np.maximum(V0, V1), V2)).astype(np.int32), 0, S)
    D10_u = U1 - U0; D10_v = V1 - V0
    D20_u = U2 - U0; D20_v = V2 - V0
    DET = D10_u * D20_v - D20_u * D10_v

    for ti in range(len(uv_all)):
        det = float(DET[ti])
        if abs(det) < 1e-8:
            continue
        x0, x1 = int(X0[ti]), int(X1[ti])
        y0, y1 = int(Y0[ti]), int(Y1[ti])
        if x0 >= x1 or y0 >= y1:
            continue
        inv_d = F32(1.0 / det)
        xs = np.arange(x0, x1, dtype=F32) + F32(0.5)
        ys = np.arange(y0, y1, dtype=F32) + F32(0.5)
        pu = xs[None, :] - U0[ti]
        pv = ys[:, None] - V0[ti]
        w1 = (pu * D20_v[ti] - pv * D20_u[ti]) * inv_d
        w2 = (D10_u[ti] * pv - D10_v[ti] * pu) * inv_d
        w0 = F32(1.0) - w1 - w2
        inside = (w0 >= F32(-2e-3)) & (w1 >= F32(-2e-3)) & (w2 >= F32(-2e-3))
        if np.any(inside):
            sl_t = hit_tri[y0:y1, x0:x1]
            sl_1 = bary1[y0:y1, x0:x1]
            sl_2 = bary2[y0:y1, x0:x1]
            sl_t[inside] = ti
            sl_1[inside] = np.clip(w1[inside], F32(0.0), F32(1.0))
            sl_2[inside] = np.clip(w2[inside], F32(0.0), F32(1.0))

    # 逐零件分批求 Skin.eval（全向量化）
    buf = np.zeros((S, S, 3), dtype=F32)
    cov = hit_tri >= 0
    ys_all, xs_all = np.where(cov)
    if len(ys_all) == 0:
        return np.full((tex_size, tex_size, 3), 0.8, dtype=F32)

    t_all = hit_tri[ys_all, xs_all]
    p_all = tri_part[t_all]
    lt_all = tri_local[t_all]
    w1_all = bary1[ys_all, xs_all]
    w2_all = bary2[ys_all, xs_all]
    w0_all = np.clip(F32(1.0) - w1_all - w2_all, F32(0.0), F32(1.0))
    ws = w0_all + w1_all + w2_all
    w0_all /= np.maximum(ws, F32(1e-6))
    w1_all /= np.maximum(ws, F32(1e-6))
    w2_all /= np.maximum(ws, F32(1e-6))

    for pi in np.unique(p_all):
        sel = p_all == pi
        pinfo = parts_prep[int(pi)]
        part = pinfo['part']
        v = pinfo['v'].astype(F32)
        tris = pinfo['tris']
        cn = pinfo['cn']
        lt = lt_all[sel]
        i0, i1, i2 = tris[lt, 0], tris[lt, 1], tris[lt, 2]
        a0 = w0_all[sel][:, None]; a1 = w1_all[sel][:, None]; a2 = w2_all[sel][:, None]

        pos_w = v[i0] * a0 + v[i1] * a1 + v[i2] * a2
        # 还原到作者建模时的原始坐标（z_shift 前），让 Clay 查表和 paint.py 坐标 100% 严丝合缝
        if abs(z_shift) > 1e-6:
            pos = pos_w.copy()
            pos[:, 2] -= F32(z_shift)
        else:
            pos = pos_w
        nrm = cn[lt, 0] * a0 + cn[lt, 1] * a1 + cn[lt, 2] * a2
        nrm = (nrm / np.maximum(np.linalg.norm(nrm, axis=-1, keepdims=True), F32(1e-9))).astype(F32)

        # 局部走向 uv（v 沿单位圆插值，消除 0↔1 绕圈接缝跳变）
        if part.uv is not None:
            puv = np.asarray(part.uv, dtype=F32)
            u_i = puv[i0, 0] * a0[:, 0] + puv[i1, 0] * a1[:, 0] + puv[i2, 0] * a2[:, 0]
            ang = puv[:, 1] * F32(2.0 * math.pi)
            vc, vs = np.cos(ang), np.sin(ang)
            cx = vc[i0] * a0[:, 0] + vc[i1] * a1[:, 0] + vc[i2] * a2[:, 0]
            sy = vs[i0] * a0[:, 0] + vs[i1] * a1[:, 0] + vs[i2] * a2[:, 0]
            v_i = (np.arctan2(sy, cx) / F32(2.0 * math.pi)) % F32(1.0)
            uv = np.stack([u_i, v_i], axis=-1).astype(F32)
        else:
            uv = None

        # 像素级夹缝 AO（黏土直接查缓存的 3D 场网格，零件若挨着黏土也能吃到接缝投影暗影）
        clay = getattr(part, '_clay', None)
        if clay is not None and clay._grid is not None:
            ao = clay.ao_at(pos, nrm)
        else:
            vao = pinfo['ao']
            ao = (vao[i0] * a0[:, 0] + vao[i1] * a1[:, 0] + vao[i2] * a2[:, 0]).astype(F32)
            if primary_clay is not None and primary_clay._grid is not None and not part.loose:
                d_body = primary_clay._sample_grid(pos)
                # 贴近身体表面 4cm 内自动柔和压暗，让耳朵/叶子/手脚长在身上更结实
                contact = smoothstep(F32(-0.005), F32(0.045), d_body)
                ao = np.minimum(ao, F32(0.35) + F32(0.65) * contact)

        # 像素级 prim（黏土按像素精确算，彻底杜绝三角边缘锯齿）
        if clay is not None:
            prim = clay.prim_at(pos)
        elif part.prim is not None:
            pp = np.asarray(part.prim, dtype=np.int32)
            # 选重心权重最大的顶点 prim
            pick = np.where((a0[:, 0] >= a1[:, 0]) & (a0[:, 0] >= a2[:, 0]), pp[i0],
                            np.where(a1[:, 0] >= a2[:, 0], pp[i1], pp[i2]))
            prim = pick
        else:
            prim = None

        ctx = Ctx(pos, nrm, uv=uv, ao=ao, prim=prim)
        # 底色（贴花零件若没填 skin，自动用主身体的皮色，保证贴花透明边完全隐形）
        skin = part.skin if part.skin is not None else (primary_skin if part.img is not None else None)
        if skin is not None:
            col = np.asarray(skin.eval(ctx), dtype=F32)
            if skin.shade > 0:
                col = _apply_builtin_shade(col, ctx, skin.shade)
        else:
            col = np.ones((len(pos), 3), dtype=F32)

        # 合成贴花（Part.img）
        if part.img is not None and part.img_uv is not None:
            iuv = np.asarray(part.img_uv, dtype=F32)
            s_uv = iuv[i0] * a0 + iuv[i1] * a1 + iuv[i2] * a2
            rgba = _sample_rgba_bilinear(part.img, s_uv[:, 0], s_uv[:, 1])
            al = rgba[:, 3:4]
            col = col * (F32(1.0) - al) + rgba[:, :3] * al

        buf[ys_all[sel], xs_all[sel]] = np.clip(col, F32(0.0), F32(1.0))

    # 覆盖率加权 2×2 下采样到 (tex_size, tex_size)
    cov_f = cov.astype(F32).reshape(tex_size, 2, tex_size, 2, 1)
    buf_r = buf.reshape(tex_size, 2, tex_size, 2, 3)
    w_sum = cov_f.sum(axis=(1, 3))
    valid = w_sum[..., 0] > 0.5
    tex = np.where(w_sum > 0.5, (buf_r * cov_f).sum(axis=(1, 3)) / np.maximum(w_sum, F32(1.0)), F32(0.0)).astype(F32)
    tex = _dilate_borders(tex, valid, iters=max(14, tex_size // 32))
    return np.clip(tex, F32(0.0), F32(1.0))


# ---------- 骨架与内置兜底动作（rig.py / anim.py 还没建好时接管） ----------

def _load_sibling(mod_name):
    pkg = __package__ or 'kit'
    full = f'{pkg}.{mod_name}'
    if importlib.util.find_spec(full) is None:
        return None
    return importlib.import_module(full)


def _build_standin_armature(mon, bbox_min, bbox_max):
    """按 Mon.bones 建 Blender 骨架（若没写骨头则自动给一对 body/head）"""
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
        h = max(float(bbox_max[2] - bbox_min[2]), 0.4)
        cx, cy = float(0.5 * (bbox_min[0] + bbox_max[0])), float(0.5 * (bbox_min[1] + bbox_max[1]))
        bones_spec['body'] = (None, (cx, cy, h * 0.12), (cx, cy, h * 0.55))
        bones_spec['head'] = ('body', (cx, cy, h * 0.55), (cx, cy, h * 0.95))

    for name, (parent, a, b) in bones_spec.items():
        eb = ad.edit_bones.new(name)
        ha = np.asarray(a, float)
        hb = np.asarray(b, float)
        if np.linalg.norm(hb - ha) < 1e-3:
            hb = ha + np.array([0.0, 0.0, 0.08])
        eb.head = tuple(ha.tolist())
        eb.tail = tuple(hb.tolist())
        p_name = parent if (parent and parent in ad.edit_bones) else 'root'
        eb.parent = ad.edit_bones[p_name]
        eb.use_connect = False
        eb.use_deform = True

    bpy.ops.object.mode_set(mode='OBJECT')
    return arm


def _assign_weights(obj, arm, parts_prep):
    """写蒙皮权重（每点最多保留 4 根、自动归一；无权重顶点挂到最近形变骨头），返回无权重补救顶点数"""
    valid_bones = {b.name for b in arm.data.bones if b.use_deform}
    segs = [(b.name, np.array(b.head_local, float), np.array(b.tail_local, float))
            for b in arm.data.bones if b.use_deform]

    def nearest_bone(pt):
        best_n, best_d = segs[0][0], 1e18
        for bn, h, t in segs:
            ab = t - h
            l2 = float(np.dot(ab, ab))
            k = float(np.clip(np.dot(pt - h, ab) / max(l2, 1e-9), 0.0, 1.0))
            d = float(np.sum((pt - (h + ab * k)) ** 2))
            if d < best_d:
                best_d, best_n = d, bn
        return best_n

    vgroups = {}
    def get_vg(bn):
        vg = vgroups.get(bn)
        if vg is None:
            vg = obj.vertex_groups.new(name=bn)
            vgroups[bn] = vg
        return vg

    v_off = 0
    fallback_cnt = 0
    for pinfo in parts_prep:
        part = pinfo['part']
        v = pinfo['v']
        n = len(v)
        if part.w:
            # 过滤有效骨头并按每点最多 4 根截断归一
            items = [(bn, np.asarray(arr, dtype=F32)) for bn, arr in part.w.items() if bn in valid_bones]
            if items:
                names = [x[0] for x in items]
                W = np.stack([x[1] for x in items], axis=1)  # (n, B)
                for vi in range(n):
                    row = W[vi]
                    nz = np.where(row > 1e-4)[0]
                    if len(nz) == 0:
                        bn = nearest_bone(v[vi])
                        get_vg(bn).add([v_off + vi], 1.0, 'REPLACE')
                        fallback_cnt += 1
                    else:
                        if len(nz) > 4:
                            top = nz[np.argsort(row[nz])[-4:]]
                        else:
                            top = nz
                        vals = row[top]
                        s = float(np.sum(vals))
                        for k_i, val in zip(top, vals):
                            get_vg(names[int(k_i)]).add([v_off + vi], float(val) / s, 'REPLACE')
            else:
                for vi in range(n):
                    get_vg(nearest_bone(v[vi])).add([v_off + vi], 1.0, 'REPLACE')
                    fallback_cnt += 1
        elif part.bone and part.bone in valid_bones:
            vg = get_vg(part.bone)
            vg.add(list(range(v_off, v_off + n)), 1.0, 'REPLACE')
        else:
            # 没写骨头或骨头名不在骨架里 → 按最近骨头绑定
            for vi in range(n):
                get_vg(nearest_bone(v[vi])).add([v_off + vi], 1.0, 'REPLACE')
                fallback_cnt += 1
        v_off += n

    obj.parent = arm
    mod = obj.modifiers.new('Armature', 'ARMATURE')
    mod.object = arm
    return fallback_cnt


def _make_standin_anims(arm, mon, v_grounded=None):
    """内置兜底 8 个标准动作（idle/walk/run/attack/cast/hit/faint/happy）；kit/anim.py 写好后会自动切换过去"""
    import bpy
    from mathutils import Quaternion, Vector

    def local_rot(pb, axis, ang):
        R = pb.bone.matrix_local.to_3x3()
        a = (R.inverted() @ Vector(axis)).normalized()
        return Quaternion(a, ang)

    def local_vec(pb, v):
        return pb.bone.matrix_local.to_3x3().inverted() @ Vector(v)

    def side(name):
        s = name.split('.')[-1].lower()
        return 1 if s in ('l', 'fl', 'bl', 'ml') or s.endswith('l') else -1

    def front(name):
        s = name.split('.')[-1].lower()
        return 1 if s.startswith('f') else (-1 if s.startswith('b') else 0)

    def bones_of(prefix):
        return sorted([b.name for b in arm.data.bones if b.name.startswith(prefix)])

    X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
    tails = bones_of('tail')
    legs = bones_of('leg.')
    arms_ = bones_of('arm.')
    ears = bones_of('ear.')
    wings = bones_of('wing.')
    fins = bones_of('fin.')
    lids = bones_of('lid.')
    fly = mon.gait in ('fly', 'float', 'swim')
    hover = float(mon.opt.get('hover', 0.08 if fly else 0.0))
    sw, S = math.sin, math.radians

    class _Clip:
        def __init__(self, name, frames):
            self.name = name
            self.frames = frames
            arm.animation_data_create()
            self.act = bpy.data.actions.new(name)
            arm.animation_data.action = self.act
            for pb in arm.pose.bones:
                pb.rotation_mode = 'QUATERNION'
                pb.rotation_quaternion = (1, 0, 0, 0)
                pb.location = (0, 0, 0)
                pb.scale = (1, 1, 1)

        def key(self, f, bone, rot=None, loc=None, scale=None):
            pb = arm.pose.bones.get(bone)
            if not pb:
                return
            q = Quaternion()
            for axis, ang in (rot or []):
                q = local_rot(pb, axis, ang) @ q
            pb.rotation_quaternion = q
            pb.location = local_vec(pb, loc) if loc else Vector()
            pb.scale = (scale[1], scale[0], scale[1]) if scale else (1, 1, 1)
            for p in ('rotation_quaternion', 'location', 'scale'):
                pb.keyframe_insert(p, frame=f)

        def done(self):
            ad = arm.animation_data
            tr = ad.nla_tracks.new(); tr.name = self.name
            tr.strips.new(self.name, 1, self.act)
            ad.action = None
            return self.frames / 30.0

    clips = {}

    # 1. idle（2.0s 循环：呼吸体积守恒 + 摇尾 + 轻眨眼）
    a = _Clip('idle', 60)
    for f in range(0, 61, 5):
        t = f / 60.0 * 2 * math.pi
        a.key(f + 1, 'root', loc=(0, 0, hover + (0.03 * sw(t) if fly else 0)))
        a.key(f + 1, 'body', scale=(1 + 0.025 * sw(t), 1 - 0.012 * sw(t)))
        a.key(f + 1, 'head', rot=[(X, S(3) * sw(t + 1.0)), (Y, S(2.5) * sw(t * 0.5))])
        for i, b in enumerate(tails):
            a.key(f + 1, b, rot=[(Z, S(32 / max(1, len(tails))) * sw(t * 2 - i * 0.7))])
        for b in ears:
            a.key(f + 1, b, rot=[(Y, side(b) * S(6) * sw(t + 0.6))])
        for b in wings:
            a.key(f + 1, b, rot=[(Y, side(b) * S(24 if fly else 7) * sw(t * (3 if fly else 1)))])
        for b in arms_:
            a.key(f + 1, b, rot=[(X, S(5) * sw(t))])
        for b in fins:
            a.key(f + 1, b, rot=[(Z, side(b) * S(10) * sw(t * 2))])
        blink = 1.0 if (40 <= f <= 45) else 0.02
        for b in lids:
            a.key(f + 1, b, scale=(blink, blink))
    clips['idle'] = a.done()

    # 2. walk（0.6s 循环）
    a = _Clip('walk', 18)
    hop_z = 0.09 if mon.gait == 'hop' else 0.045
    for f in range(0, 19, 3):
        t = f / 18.0 * 2 * math.pi
        a.key(f + 1, 'root', loc=(0, 0, hover + hop_z * abs(sw(t))))
        a.key(f + 1, 'body', rot=[(Y, S(4) * sw(t))])
        a.key(f + 1, 'head', rot=[(X, S(4) * sw(t * 2))])
        for b in legs:
            ph = (0 if side(b) > 0 else math.pi) + (math.pi if front(b) < 0 else 0)
            a.key(f + 1, b, rot=[(X, S(28) * sw(t + ph))])
        for b in arms_:
            a.key(f + 1, b, rot=[(X, S(20) * sw(t + (math.pi if side(b) > 0 else 0)))])
        for i, b in enumerate(tails):
            a.key(f + 1, b, rot=[(Z, S(42 / max(1, len(tails))) * sw(t * 2 - i * 0.8))])
        for b in wings:
            a.key(f + 1, b, rot=[(Y, side(b) * S(28 if fly else 10) * sw(t * 2))])
        for b in ears:
            a.key(f + 1, b, rot=[(X, S(8) * sw(t * 2))])
    clips['walk'] = a.done()

    # 3. run（0.4s 轻快奔跑循环）
    a = _Clip('run', 12)
    for f in range(0, 13, 2):
        t = f / 12.0 * 2 * math.pi
        a.key(f + 1, 'root', loc=(0, 0, hover + 0.07 * abs(sw(t))), rot=[(X, S(8))])
        a.key(f + 1, 'body', rot=[(Y, S(6) * sw(t))])
        for b in legs:
            ph = (0 if side(b) > 0 else math.pi) + (math.pi if front(b) < 0 else 0)
            a.key(f + 1, b, rot=[(X, S(38) * sw(t + ph))])
        for b in arms_:
            a.key(f + 1, b, rot=[(X, S(28) * sw(t + (math.pi if side(b) > 0 else 0)))])
        for i, b in enumerate(tails):
            a.key(f + 1, b, rot=[(Z, S(45 / max(1, len(tails))) * sw(t * 2 - i * 0.6))])
    clips['run'] = a.done()

    # 4. attack（0.9s：后撤蓄力 → 前扑命中 → 回位）
    a = _Clip('attack', 27)
    for f, back, lunge, lean, hn in [(1, 0, 0, 0, 0), (8, .06, 0, -12, -8), (13, 0, -.30, 16, 14), (18, 0, -.25, 12, 8), (27, 0, 0, 0, 0)]:
        a.key(f, 'root', loc=(0, back + lunge, hover + (0.06 if 8 < f < 18 else 0)), rot=[(X, S(lean))])
        a.key(f, 'head', rot=[(X, S(hn))])
        for b in arms_: a.key(f, b, rot=[(X, S(lean * 2.5))])
        for b in legs: a.key(f, b, rot=[(X, S(-lean * front(b) if front(b) else lean))])
        for b in wings: a.key(f, b, rot=[(Y, side(b) * S(lean * 2.2))])
    clips['attack'] = a.done()

    # 5. cast（0.9s：原地压低蓄力 → 抬头释放）
    a = _Clip('cast', 27)
    for f, z_o, sc, hn in [(1, 0, 1.0, 0), (9, -0.02, 0.90, 14), (15, 0.08, 1.09, -18), (21, 0.04, 1.02, -8), (27, 0, 1.0, 0)]:
        a.key(f, 'root', loc=(0, 0, hover + z_o))
        a.key(f, 'body', scale=(sc, 1 + (1 - sc) * 0.55))
        a.key(f, 'head', rot=[(X, S(hn))])
        for b in arms_: a.key(f, b, rot=[(X, S(hn * 2.0))])
        for b in wings: a.key(f, b, rot=[(Y, side(b) * S(-hn * 2.0))])
    clips['cast'] = a.done()

    # 6. hit（0.5s：受击后仰压缩）
    a = _Clip('hit', 15)
    for f, back, lean, sq in [(1, 0, 0, 1), (4, .14, -14, .88), (9, .08, -6, 1.04), (15, 0, 0, 1)]:
        a.key(f, 'root', loc=(0, back, hover), rot=[(X, S(lean))])
        a.key(f, 'body', scale=(sq, 1 + (1 - sq) * .5))
        a.key(f, 'head', rot=[(X, S(-lean * .8))])
        for b in ears: a.key(f, b, rot=[(X, S(lean * 1.5))])
    clips['hit'] = a.done()

    # 7. faint（1.2s：摇晃侧倒，按侧倒后的真实最低点抬高，保证躺稳在地不穿地）
    def _lift_for_tilt(deg):
        if v_grounded is None or len(v_grounded) == 0:
            return 0.22
        rad = math.radians(deg)
        # 绕 Y 轴转 rad 后新高度 z' = -x*sin(rad) + z*cos(rad)
        zr = -v_grounded[:, 0] * math.sin(rad) + v_grounded[:, 2] * math.cos(rad)
        return max(0.0, float(-zr.min()) + 0.005)

    a = _Clip('faint', 36)
    l22, l28, l36 = _lift_for_tilt(72), _lift_for_tilt(86), _lift_for_tilt(84)
    for f, tilt, lift, hd in [(1, 0, hover, 0), (8, -8, hover, 10), (22, 72, l22, 22), (28, 86, l28, 26), (36, 84, l36, 26)]:
        a.key(f, 'root', loc=(0, 0, lift), rot=[(Y, S(tilt))])
        a.key(f, 'head', rot=[(X, S(hd))])
        for b in wings + ears: a.key(f, b, rot=[(Y, side(b) * S(-hd))])
    clips['faint'] = a.done()

    # 8. happy（0.8s：高兴原地蹦起歪头）
    a = _Clip('happy', 24)
    for f, z_o, sc, yaw in [(1, 0, 1.0, 0), (5, 0, 0.88, 0), (12, 0.22, 1.08, 14), (18, 0.05, 0.96, -8), (24, 0, 1.0, 0)]:
        a.key(f, 'root', loc=(0, 0, hover + z_o))
        a.key(f, 'body', scale=(sc, 1 + (1 - sc) * 0.5))
        a.key(f, 'head', rot=[(Z, S(yaw)), (X, S(-10 if z_o > 0.1 else 0))])
        for b in ears: a.key(f, b, rot=[(Y, side(b) * S(16 if z_o > 0.1 else 0))])
    clips['happy'] = a.done()

    return clips


# ---------- 主导出入口 ----------

def export_mon(mon, out_dir=None, tex_size=None, anim=True, image_format='AUTO',
               save_blend=None, save_tex=None):
    """把 Mon 打包导出为 <out_dir>/<id>.glb 与 <out_dir>/<id>.json，返回统计字典"""
    import bpy

    t_start = time.perf_counter()
    if not mon.parts:
        raise ValueError(f'Mon({mon.id!r}) 里没有任何零件')

    out_dir = out_dir or DEFAULT_OUT
    os.makedirs(out_dir, exist_ok=True)
    tex_sz = int(tex_size or mon.opt.get('tex_size', 512))

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30

    # 1. 算脚底 z_shift（排除飘着的 loose 零件），把模型和骨头整体放到 z=0
    grounded_zs = [float(p.v[:, 2].min()) for p in mon.parts if len(p.v) and not p.loose]
    if not grounded_zs:
        grounded_zs = [float(p.v[:, 2].min()) for p in mon.parts if len(p.v)]
    z_shift = 0.0 if mon.opt.get('keep_z') else -min(grounded_zs)

    orig_bones = dict(mon.bones)
    if abs(z_shift) > 1e-6:
        for bn, (par, a, b) in orig_bones.items():
            mon.bones[bn] = (par, (a[0], a[1], a[2] + z_shift), (b[0], b[1], b[2] + z_shift))

    try:
        return _export_mon_inner(mon, out_dir, tex_sz, z_shift, anim, image_format, save_blend, save_tex, t_start)
    finally:
        # 还原 mon.bones，保证同一只 Mon 反复导出不重复平移
        if abs(z_shift) > 1e-6:
            mon.bones.clear()
            mon.bones.update(orig_bones)


def _export_mon_inner(mon, out_dir, tex_sz, z_shift, anim, image_format, save_blend, save_tex, t_start):
    import bpy

    # 2. 预处理每个零件：三角化、法线、3D 面积、包围盒
    parts_prep = []
    primary_clay = None
    primary_skin = None
    for p in mon.parts:
        v = np.asarray(p.v, dtype=float).copy()
        if abs(z_shift) > 1e-6:
            v[:, 2] += z_shift
        tris = _triangulate(v, p.f)
        if len(tris) == 0:
            continue
        cn = _corner_normals(v, tris, vn=p.n, sharp_deg=p.sharp)
        areas = _tri_areas(v, tris)
        clay = getattr(p, '_clay', None)
        if primary_clay is None and clay is not None:
            primary_clay = clay
        if primary_skin is None and p.skin is not None and p.img is None:
            primary_skin = p.skin
        vao = getattr(p, '_ao', None)
        if vao is None:
            vao = np.ones(len(v), dtype=F32)
        else:
            vao = np.asarray(vao, dtype=F32)
        # 发光与描边（支持标量或逐顶点数组）
        glow_v = p.glow if p.glow is not None else (p.skin.glow if p.skin is not None else 0.0)
        line_v = p.line
        parts_prep.append({
            'part': p, 'v': v, 'tris': tris, 'cn': cn, 'areas': areas,
            'ao': vao, 'glow': glow_v, 'line': line_v,
        })

    # 3. UV 展开与紧凑排布
    uv_list, atlas_fill = _pack_all_uvs(parts_prep, tex_sz)

    # 4. 2×2 超采样烤贴图（sRGB，底行在前，直接匹配 Blender Image.pixels）
    tex_srgb = _bake_texture(parts_prep, uv_list, tex_sz, primary_clay, primary_skin, z_shift=z_shift)
    if save_tex:
        os.makedirs(os.path.dirname(os.path.abspath(save_tex)), exist_ok=True)
        _save_blender_png(tex_srgb, save_tex)

    # 5. 合并成单一 Blender 网格（保留精确法线、UV、线性 COLOR_0）
    v_chunks, f_chunks, uv_chunks, cn_chunks, c0_chunks = [], [], [], [], []
    v_off = 0
    for pinfo, uv_c in zip(parts_prep, uv_list):
        v = pinfo['v']
        tris = pinfo['tris']
        cn = pinfo['cn']
        n = len(v)
        m = len(tris)
        v_chunks.append(v)
        f_chunks.append(tris + v_off)
        uv_chunks.append(uv_c)
        cn_chunks.append(cn)

        gv = pinfo['glow']
        lv = pinfo['line']
        part_p = pinfo['part']
        if np.ndim(gv) == 0:
            g_arr = np.full((m, 3), float(np.clip(gv, 0.0, 1.0)), dtype=F32)
            # 贴花（眼睛等）透明外圈不该自发光，否则四周会出现发亮方框；按贴花 alpha 调制角点发光
            if part_p.img is not None and part_p.img_uv is not None and float(gv) > 1e-4:
                iuv = np.asarray(part_p.img_uv, dtype=F32)[tris].reshape(-1, 2)
                al = _sample_rgba_bilinear(part_p.img, iuv[:, 0], iuv[:, 1])[:, 3].reshape(m, 3)
                g_arr = g_arr * smoothstep(F32(0.05), F32(0.35), al)
        else:
            g_arr = np.clip(np.asarray(gv, F32), 0.0, 1.0)[tris]
        if np.ndim(lv) == 0:
            l_arr = np.full((m, 3), float(np.clip(lv, 0.0, 1.0)), dtype=F32)
        else:
            l_arr = np.clip(np.asarray(lv, F32), 0.0, 1.0)[tris]
        c0 = np.ones((m, 3, 4), dtype=F32)
        c0[..., 0] = g_arr
        c0[..., 1] = l_arr
        c0_chunks.append(c0)
        v_off += n

    V_all = np.concatenate(v_chunks, axis=0)
    F_all = np.concatenate(f_chunks, axis=0)
    UV_all = np.concatenate(uv_chunks, axis=0)
    CN_all = np.concatenate(cn_chunks, axis=0)
    C0_all = np.concatenate(c0_chunks, axis=0)

    me = bpy.data.meshes.new(mon.id)
    me.from_pydata(V_all.tolist(), [], F_all.tolist())
    me.update()
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))

    uv_layer = me.uv_layers.new(name='UVMap')
    uv_layer.data.foreach_set('uv', UV_all.reshape(-1))

    # 线性顶点色 COLOR_0：R=发光，G=描边，B=1
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    ca.data.foreach_set('color', C0_all.reshape(-1))

    # 写入精确自定义法线（黏土梯度法线 / 石头锐边）
    me.normals_split_custom_set(CN_all.reshape(-1, 3).tolist())
    mesh_invalid = bool(me.validate(verbose=False))

    obj = bpy.data.objects.new(mon.id, me)
    bpy.context.scene.collection.objects.link(obj)

    # 6. 单一材质 + 打包贴图
    img = bpy.data.images.new(f'{mon.id}_tex', tex_sz, tex_sz, alpha=False)
    img.colorspace_settings.name = 'sRGB'
    rgba = np.ones((tex_sz, tex_sz, 4), dtype=F32)
    rgba[..., :3] = tex_srgb
    img.pixels.foreach_set(rgba.ravel())
    img.pack()

    mat = bpy.data.materials.new('mon_mat')
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    tex_node = nt.nodes.new('ShaderNodeTexImage')
    tex_node.image = img
    nt.links.new(tex_node.outputs['Color'], bsdf.inputs['Base Color'])
    if 'Roughness' in bsdf.inputs:
        bsdf.inputs['Roughness'].default_value = 0.85
    if 'Specular IOR Level' in bsdf.inputs:
        bsdf.inputs['Specular IOR Level'].default_value = 0.0
    me.materials.append(mat)

    # 7. 骨架 + 权重 + 动作（优先用 kit/rig.py 和 kit/anim.py，没有则走内置兜底）
    bmin = V_all.min(axis=0)
    bmax = V_all.max(axis=0)
    rig_mod = _load_sibling('rig')
    if rig_mod is not None and hasattr(rig_mod, 'build_rig'):
        arm = rig_mod.build_rig(mon, obj)
        unweighted = 0
    elif rig_mod is not None and hasattr(rig_mod, 'build_armature'):
        arm = rig_mod.build_armature(mon)
        unweighted = _assign_weights(obj, arm, parts_prep)
    else:
        arm = _build_standin_armature(mon, bmin, bmax)
        unweighted = _assign_weights(obj, arm, parts_prep)

    clip_durs = {}
    if anim:
        anim_mod = _load_sibling('anim')
        if anim_mod is not None and hasattr(anim_mod, 'make_anims'):
            res = anim_mod.make_anims(arm, mon)
            if isinstance(res, dict):
                clip_durs = res
        elif anim_mod is not None and hasattr(anim_mod, 'make_clips'):
            res = anim_mod.make_clips(arm, mon)
            if isinstance(res, dict):
                clip_durs = res
        else:
            v_g = [pi['v'] for pi in parts_prep if not pi['part'].loose]
            v_grd = np.concatenate(v_g, axis=0) if v_g else V_all
            clip_durs = _make_standin_anims(arm, mon, v_grounded=v_grd)
        if not clip_durs:
            for act in bpy.data.actions:
                r0, r1 = act.frame_range
                clip_durs[act.name] = round(max(0.0, (r1 - r0) / 30.0), 3)

    if save_blend:
        os.makedirs(os.path.dirname(os.path.abspath(save_blend)), exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(save_blend))

    # 8. 导出 GLB（用带 id 和 pid 的临时文件再原子改名，多进程并行不打架）
    glb_path = os.path.join(out_dir, f'{mon.id}.glb')
    tmp_glb = os.path.join(out_dir, f'.{mon.id}.{os.getpid()}.tmp.glb')
    for o in bpy.context.scene.objects:
        o.select_set(o in (obj, arm))
    bpy.context.view_layer.objects.active = arm

    bpy.ops.export_scene.gltf(
        filepath=tmp_glb,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_normals=True,
        export_texcoords=True,
        export_materials='EXPORT',
        export_image_format=image_format,
        export_vertex_color='NAME',
        export_vertex_color_name='Col',
        export_skins=True,
        export_influence_nb=4,
        export_animations=bool(anim),
        export_animation_mode='ACTIONS',
        export_optimize_animation_size=True,
    )
    os.replace(tmp_glb, glb_path)

    # 9. 统计信息与自动告警 → <out_dir>/<id>.json
    tris_n = int(len(F_all))
    verts_n = int(len(V_all))
    bone_names = [b.name for b in arm.data.bones]
    bones_n = len(bone_names)
    file_bytes = os.path.getsize(glb_path)
    height = float(bmax[2] - bmin[2])

    parts_meta = []
    eyes_meta = []
    loose_parts = []
    for pinfo in parts_prep:
        p = pinfo['part']
        pv = pinfo['v']
        lo_p = pv.min(axis=0); hi_p = pv.max(axis=0)
        ctr = (lo_p + hi_p) * 0.5
        sz_p = hi_p - lo_p
        entry = {
            'name': p.name,
            'tris': int(len(pinfo['tris'])),
            'verts': int(len(pv)),
            'bbox': {'min': [round(float(x), 4) for x in lo_p], 'max': [round(float(x), 4) for x in hi_p]},
            'center': [round(float(x), 4) for x in ctr],
            'size': [round(float(x), 4) for x in sz_p],
            'loose': bool(p.loose),
            'has_img': bool(p.img is not None),
            'glow': float(np.mean(pinfo['glow'])),
            'line': float(np.mean(pinfo['line'])),
        }
        parts_meta.append(entry)
        if p.loose:
            loose_parts.append(p.name)
        lname = p.name.lower()
        if 'eye' in lname and 'brow' not in lname and 'lid' not in lname and 'mask' not in lname:
            eyes_meta.append({'name': p.name, 'center': entry['center'], 'size': entry['size'], 'bbox': entry['bbox']})

    warnings = []
    if mesh_invalid:
        warnings.append('网格校验发现异常面（已自动修复）')
    if tris_n > 11000:
        warnings.append(f'三角形超上限：{tris_n} > 11000')
    elif tris_n > 8000:
        warnings.append(f'三角形偏多：{tris_n}（普通上限 8000，神兽 11000）')
    if bones_n > 40:
        warnings.append(f'骨骼超过 40 根：{bones_n}')
    if height < 0.65 or height > 1.65:
        warnings.append(f'身高偏离标准（约 1）：{height:.3f}')
    if atlas_fill < 0.45:
        warnings.append(f'贴图利用率偏低：{atlas_fill:.1%}')
    if unweighted > 0:
        warnings.append(f'有 {unweighted} 个顶点没有明确权重，已自动挂到最近骨骼')
    if len(eyes_meta) == 2:
        e0, e1 = eyes_meta[0], eyes_meta[1]
        if abs(e0['center'][2] - e1['center'][2]) > 0.015:
            warnings.append('左右眼高度不一致')
        s0, s1 = max(e0['size']), max(e1['size'])
        if max(s0, s1) > 1e-4 and abs(s0 - s1) / max(s0, s1) > 0.08:
            warnings.append('左右眼大小不一致')

    sec = round(time.perf_counter() - t_start, 3)
    info = {
        'id': mon.id,
        'gait': mon.gait,
        'tris': tris_n,
        'verts': verts_n,
        'bones': bones_n,
        'bone_names': bone_names,
        'tex_size': tex_sz,
        'atlas_fill': round(atlas_fill, 4),
        'file_bytes': file_bytes,
        'build_sec': sec,
        'bbox': {
            'min': [round(float(x), 4) for x in bmin],
            'max': [round(float(x), 4) for x in bmax],
            'size': [round(float(x), 4) for x in (bmax - bmin)],
        },
        'height': round(height, 4),
        'z_shift': round(z_shift, 5),
        'clips': {k: round(float(v), 3) for k, v in clip_durs.items()},
        'parts': parts_meta,
        'eyes': eyes_meta,
        'loose_parts': loose_parts,
        'unweighted_verts': int(unweighted),
        'warnings': warnings,
    }
    json_path = os.path.join(out_dir, f'{mon.id}.json')
    tmp_json = os.path.join(out_dir, f'.{mon.id}.{os.getpid()}.tmp.json')
    with open(tmp_json, 'w', encoding='utf-8') as f:
        json.dump(info, f, ensure_ascii=False, indent=2)
    os.replace(tmp_json, json_path)
    return info


def _save_blender_png(tex_srgb, filepath):
    import bpy
    H, W = tex_srgb.shape[:2]
    im = bpy.data.images.new('_tex_dump', W, H, alpha=False)
    im.colorspace_settings.name = 'sRGB'
    rgba = np.ones((H, W, 4), dtype=F32)
    rgba[..., :3] = tex_srgb
    im.pixels.foreach_set(rgba.ravel())
    im.filepath_raw = os.path.abspath(filepath)
    im.file_format = 'PNG'
    im.save()
    bpy.data.images.remove(im)
