# 回声岛 · 怪兽零件库（一）：生物有机零件与基础闭合几何构造
#
# 对外接口（全部返回闭合实体 Part 或 list[Part]，带默认 Skin、沿长度 u∈[0,1] 的 uv、外法线与骨骼链权重）：
#   植物叶花 : leaf, leaf_pair, sprout, clover, vine, petal, flower, rose, lotus, sunflower, daisy
#   水生鱼鳍 : fin, ear_fin, fish_tail, whale_fluke
#   羽毛翅膀 : feather, feather_fan, feather_wing, feather_crest,
#              bat_wing, dragon_wing, insect_wing, butterfly_wing, moth_wing, beetle_cover
#   角刺水晶 : horn, ram_horn, unicorn_horn, antler, crystal_cluster, ice_cluster, back_spikes, back_plates
#   爪蹄钳触 : claw, toes, paw, hoof, bird_foot, pincer, tentacle, beak, whiskers
#   各式尾巴 : fluffy_tail, pom_tail, striped_tail, flame_tail, bulb_tail, plug_tail, club_tail
#   火云毛鬃 : flame, spark, cloud_puff, wool_curl, mane, ruff, fur_tuft
#   甲壳护甲 : snail_shell, turtle_shell, beetle_shell, hermit_shell, armour_segments, woodlouse_shell

import math
import numpy as np
from .base import F32, Part, Skin, catmull, frames, mirror, mix, rgb, smoothstep, swap, unit
from .paint import gradient, root, scutes, speckles, spots, stripes, tip

__all__ = [
    'leaf', 'leaf_pair', 'sprout', 'clover', 'vine',
    'petal', 'flower', 'rose', 'lotus', 'sunflower', 'daisy',
    'fin', 'ear_fin', 'fish_tail', 'whale_fluke',
    'feather', 'feather_fan', 'feather_wing', 'feather_crest',
    'bat_wing', 'dragon_wing', 'insect_wing', 'butterfly_wing', 'moth_wing', 'beetle_cover',
    'horn', 'ram_horn', 'unicorn_horn', 'antler',
    'crystal_cluster', 'ice_cluster', 'back_spikes', 'back_plates',
    'claw', 'toes', 'paw', 'hoof', 'bird_foot', 'pincer', 'tentacle', 'beak', 'whiskers',
    'fluffy_tail', 'pom_tail', 'striped_tail', 'flame_tail', 'bulb_tail', 'plug_tail', 'club_tail',
    'flame', 'spark', 'cloud_puff', 'wool_curl', 'mane', 'ruff', 'fur_tuft',
    'snail_shell', 'turtle_shell', 'beetle_shell', 'hermit_shell', 'armour_segments', 'woodlouse_shell',
]


# ---------- 基础数学、变换与骨骼链权重（parts2.py 共用） ----------

def _rot_mat(rot):
    """欧拉角（度，XYZ）或 3×3 矩阵 → 3×3 旋转矩阵"""
    if rot is None:
        return np.eye(3, dtype=float)
    a = np.asarray(rot, dtype=float)
    if a.shape == (3, 3):
        return a.copy()
    rx, ry, rz = [math.radians(float(x)) for x in a]
    cx, sx = math.cos(rx), math.sin(rx)
    cy, sy = math.cos(ry), math.sin(ry)
    cz, sz = math.cos(rz), math.sin(rz)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]], dtype=float)
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]], dtype=float)
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]], dtype=float)
    return Rz @ Ry @ Rx


def _dir_mat(direction, up=None):
    """把局部 +Z 转到 direction（默认最短旋转保留水平宽度；若显式给 up 则对齐局部 +Y）"""
    if direction is None:
        return np.eye(3, dtype=float)
    z = unit(np.asarray(direction, dtype=float))
    if up is not None:
        u = np.asarray(up, dtype=float)
        if abs(float(np.dot(z, unit(u)))) < 0.96:
            y = unit(u - z * float(np.dot(u, z)))
            x = unit(np.cross(y, z))
            return np.column_stack([x, y, z])
    c = float(z[2])
    if c > 1.0 - 1e-7:
        return np.eye(3, dtype=float)
    if c < -1.0 + 1e-7:
        return np.diag([1.0, -1.0, -1.0])
    vx, vy = -float(z[1]), float(z[0])
    K = np.array([[0.0, 0.0, vy], [0.0, 0.0, -vx], [-vy, vx, 0.0]], dtype=float)
    return np.eye(3, dtype=float) + K + (K @ K) / (1.0 + c)


def _compose_rot(direction=None, rot=None, up=None):
    """合并朝向矩阵与局部欧拉旋转"""
    R = _dir_mat(direction, up=up)
    if rot is not None:
        R = R @ _rot_mat(rot)
    return R


def _chain_weights(u, bones, overlap=0.42):
    """沿 u∈[0,1] 给骨骼链生成平滑归一化权重（相邻最多两根重叠，关节弯曲不起折）"""
    if not bones:
        return None
    bl = [bones] if isinstance(bones, str) else [b for b in bones if b]
    if len(bl) <= 1:
        return None
    u = np.clip(np.asarray(u, dtype=F32), F32(0.0), F32(1.0))
    k = len(bl)
    hw = min(float(overlap), 0.48) / k
    steps = [smoothstep(i / k - hw, i / k + hw, u) for i in range(1, k)]
    w = {}
    for i, bn in enumerate(bl):
        if i == 0:
            wi = F32(1.0) - steps[0]
        elif i == k - 1:
            wi = steps[-1]
        else:
            wi = steps[i - 1] - steps[i]
        w[bn] = np.clip(wi, F32(0.0), F32(1.0)).astype(F32)
    return w


def _resolve_bones(bone, bones):
    if bones is not None:
        bl = [bones] if isinstance(bones, str) else [b for b in bones if b]
        if len(bl) == 1:
            return bl[0], None
        if len(bl) >= 2:
            return None, bl
    return bone, None


def _signed_vol6(V, F):
    """计算闭合网格 6 倍有向体积，负值说明面法线朝内"""
    vol = 0.0
    for f in F:
        if len(f) == 3:
            a, b, c = V[f[0]], V[f[1]], V[f[2]]
            vol += float(np.dot(a, np.cross(b, c)))
        else:
            a = V[f[0]]
            for i in range(1, len(f) - 1):
                vol += float(np.dot(a, np.cross(V[f[i]], V[f[i + 1]])))
    return vol


def _ensure_outward(V, F):
    """保证闭合实体外法线朝外（逆时针绕序）"""
    if len(F) and _signed_vol6(V, F) < 0.0:
        return [list(q)[::-1] for q in F]
    return F


def _merge_raw(items):
    """把多块同皮子原始网格 (V, F, UV) 拼成一个，减少零件数量"""
    vs, fs, uvs = [], [], []
    off = 0
    for V, F, UV in items:
        V = np.asarray(V, dtype=float)
        UV = np.asarray(UV, dtype=F32)
        vs.append(V)
        uvs.append(UV)
        for f in F:
            fs.append([int(idx) + off for idx in f])
        off += len(V)
    return np.vstack(vs), fs, np.vstack(uvs)


def _xform_raw(V, R=None, t=(0.0, 0.0, 0.0), s=1.0):
    V = np.asarray(V, dtype=float) * s
    if R is not None:
        V = V @ np.asarray(R, dtype=float).T
    return V + np.asarray(t, dtype=float)


def _make_skin(skin, col, default_fn):
    """若传了 skin 直接用；若传了 col 按主色生成柔和渐变皮；否则用零件默认配色"""
    if skin is not None:
        return skin
    if col is not None:
        c0 = rgb(col)
        c_hi = np.clip(c0 * 1.18 + 0.06, 0.0, 1.0)
        c_lo = np.clip(c0 * 0.78, 0.0, 1.0)
        return Skin(c0, tip(c_hi, start=0.62, soft=0.22), root(c_lo, end=0.24, soft=0.16))
    return default_fn()


def _wrap_part(name, V, F, UV, skin, at=(0.0, 0.0, 0.0), dir=None, rot=None, up=None,
               scale=1.0, bone=None, bones=None, sharp=None, glow=None, line=1.0,
               dense=1.0, loose=False, keep=False, u_override=None):
    """把局部闭合网格变换到世界位姿并挂好皮肤、UV 与骨骼权重"""
    R = _compose_rot(dir, rot, up=up)
    s_arr = np.asarray(scale, dtype=float)
    Vw = (np.asarray(V, dtype=float) * s_arr) @ R.T + np.asarray(at, dtype=float)
    UV = np.asarray(UV, dtype=F32)
    b1, bchain = _resolve_bones(bone, bones)
    w = _chain_weights(u_override if u_override is not None else UV[:, 0], bchain) if bchain else None
    return Part(name, Vw, F, skin=skin, bone=b1, w=w, uv=UV,
                glow=glow, line=line, dense=dense, sharp=sharp, loose=loose, keep=keep)


# ---------- 基础闭合实体网格生成器（全部严格外向 CCW） ----------

def _sweep_rings(rings, closed_u=False, cap0=True, cap1=True, u_vals=None):
    """把 (M, K, 3) 截面点圈扫成闭合流形网格；保证外法线朝外与规范 (u, v)"""
    R = np.asarray(rings, dtype=float)
    M, K, _ = R.shape
    if u_vals is None:
        ctr = R.mean(axis=1)
        seg = np.linalg.norm(np.diff(ctr, axis=0), axis=1)
        arc = np.concatenate([[0.0], np.cumsum(seg)])
        u_vals = arc / max(float(arc[-1]), 1e-6)
    u_vals = np.asarray(u_vals, dtype=F32)
    v_vals = np.linspace(0.0, 1.0, K, endpoint=False, dtype=F32)

    verts = R.reshape(M * K, 3).tolist()
    uvs = [[float(u_vals[i]), float(v_vals[j])] for i in range(M) for j in range(K)]
    faces = []
    n_span = M if closed_u else M - 1
    for i in range(n_span):
        i1 = (i + 1) % M
        for j in range(K):
            j1 = (j + 1) % K
            faces.append([i * K + j, i * K + j1, i1 * K + j1, i1 * K + j])

    if not closed_u and cap0:
        c0 = len(verts)
        verts.append(R[0].mean(axis=0).tolist())
        uvs.append([float(u_vals[0]), 0.0])
        for j in range(K):
            j1 = (j + 1) % K
            faces.append([c0, j1, j])
    if not closed_u and cap1:
        c1 = len(verts)
        verts.append(R[-1].mean(axis=0).tolist())
        uvs.append([float(u_vals[-1]), 0.0])
        base = (M - 1) * K
        for j in range(K):
            j1 = (j + 1) % K
            faces.append([c1, base + j, base + j1])

    V = np.asarray(verts, dtype=float)
    UV = np.asarray(uvs, dtype=F32)
    faces = _ensure_outward(V, faces)
    return V, faces, UV


def _lathe_mesh(rz_pts, segs=14, cap0=True, cap1=True, sx=1.0, sy=1.0,
                wave=None, twist=0.0):
    """绕 +Z 轴旋转 (r, z) 轮廓生成闭合实体（支持椭圆缩放与周向波浪起伏）"""
    pts = [(float(r), float(z)) for r, z in rz_pts]
    # 沿轮廓长度算 u∈[0,1]
    d = [0.0]
    for i in range(1, len(pts)):
        d.append(d[-1] + math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
    tot = max(d[-1], 1e-6)
    us = [x / tot for x in d]

    # 处理首尾极点（r≈0 时单独收成一个极点，杜绝零面积退化三角）
    pole0 = pts[0][0] <= 1e-5
    pole1 = pts[-1][0] <= 1e-5
    i0 = 1 if pole0 else 0
    i1 = len(pts) - 1 if pole1 else len(pts)
    body = pts[i0:i1]
    body_u = us[i0:i1]

    th = np.linspace(0.0, 2.0 * math.pi, segs, endpoint=False)
    v_ang = np.linspace(0.0, 1.0, segs, endpoint=False, dtype=F32)
    verts, uvs = [], []
    for idx, (r, z) in enumerate(body):
        u = body_u[idx]
        t_off = twist * u
        for j in range(segs):
            a = float(th[j]) + t_off
            rr = r
            if wave is not None:
                amp, freq = float(wave[0]), float(wave[1])
                ph = float(wave[2]) if len(wave) > 2 else 0.0
                rr = max(1e-4, r * (1.0 + amp * math.cos(freq * a + ph)))
            verts.append([rr * math.cos(a) * sx, rr * math.sin(a) * sy, z])
            uvs.append([u, float(v_ang[j])])

    M = len(body)
    faces = []
    for i in range(M - 1):
        for j in range(segs):
            j1 = (j + 1) % segs
            faces.append([i * segs + j, i * segs + j1, (i + 1) * segs + j1, (i + 1) * segs + j])

    if pole0 or cap0:
        z0 = pts[0][1]
        c0 = len(verts)
        verts.append([0.0, 0.0, z0])
        uvs.append([0.0, 0.0])
        for j in range(segs):
            j1 = (j + 1) % segs
            faces.append([c0, j1, j])
    if pole1 or cap1:
        z1 = pts[-1][1]
        c1 = len(verts)
        verts.append([0.0, 0.0, z1])
        uvs.append([1.0, 0.0])
        base = (M - 1) * segs
        for j in range(segs):
            j1 = (j + 1) % segs
            faces.append([c1, base + j, base + j1])

    V = np.asarray(verts, dtype=float)
    UV = np.asarray(uvs, dtype=F32)
    faces = _ensure_outward(V, faces)
    return V, faces, UV


def _sphere_mesh(c=(0.0, 0.0, 0.0), r=0.1, rings=7, segs=12, sx=1.0, sy=1.0, sz=1.0):
    """低面圆滑椭球（闭合实体，u 从底到顶 0..1）"""
    rz = []
    for i in range(rings + 1):
        phi = -0.5 * math.pi + math.pi * (i / rings)
        rr = 0.0 if (i == 0 or i == rings) else r * math.cos(phi)
        zz = r * math.sin(phi) * sz
        rz.append((rr, zz))
    V, F, UV = _lathe_mesh(rz, segs=segs, sx=sx, sy=sy)
    V = V + np.asarray(c, dtype=float)
    return V, F, UV


def _poly2d_area(P):
    x, y = P[:, 0], P[:, 1]
    return 0.5 * float(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y))


def _poly_inset(P, d):
    """CCW 二维多边形沿角平分线向内缩 d（用于倒角），防止尖角自交"""
    P = np.asarray(P, dtype=float)
    k = len(P)
    ctr = P.mean(axis=0)
    out = np.zeros_like(P)
    for i in range(k):
        p0, p1, p2 = P[(i - 1) % k], P[i], P[(i + 1) % k]
        e1 = unit(p1 - p0)
        e2 = unit(p2 - p1)
        n1 = np.array([-e1[1], e1[0]])
        n2 = np.array([-e2[1], e2[0]])
        bis = n1 + n2
        bl = float(np.linalg.norm(bis))
        if bl < 1e-4:
            step = n1 * d
        else:
            bis /= bl
            cos_h = max(float(np.dot(bis, n1)), 0.35)
            step = bis * min(d / cos_h, d * 2.2)
        cand = p1 + step
        # 若内缩过度越过中心，退回按质心比例内缩
        if float(np.dot(cand - ctr, p1 - ctr)) < 0.04 * float(np.dot(p1 - ctr, p1 - ctr)):
            cand = ctr + (p1 - ctr) * 0.78
        out[i] = cand
    return out


def _extrude_poly(poly2d, thick=0.04, bevel=0.008, dome=0.0, center=None,
                  inset_mode='miter', u_axis='y'):
    """把二维多边形挤成带倒角和微拱厚度的闭合立体（适合星星、徽章、盾牌、风筝、宝石、砖块）"""
    P = np.asarray(poly2d, dtype=float)
    if _poly2d_area(P) < 0.0:
        P = P[::-1].copy()
    K = len(P)
    ctr = np.asarray(center, dtype=float) if center is not None else P.mean(axis=0)
    bv = min(float(bevel), float(thick) * 0.42)
    h = float(thick) * 0.5
    if bv > 1e-5:
        if inset_mode == 'radial':
            r_avg = float(np.mean(np.linalg.norm(P - ctr, axis=1)))
            frac = max(0.35, 1.0 - bv / max(r_avg, 1e-4))
            Pin = ctr + (P - ctr) * frac
        else:
            Pin = _poly_inset(P, bv)
        rings = [
            np.column_stack([Pin, np.full(K, -h)]),
            np.column_stack([P, np.full(K, -h + bv)]),
            np.column_stack([P, np.full(K, h - bv)]),
            np.column_stack([Pin, np.full(K, h)]),
        ]
    else:
        rings = [
            np.column_stack([P, np.full(K, -h)]),
            np.column_stack([P, np.full(K, h)]),
        ]

    R = np.asarray(rings, dtype=float)
    M = len(R)
    verts = R.reshape(M * K, 3).tolist()
    faces = []
    for i in range(M - 1):
        for j in range(K):
            j1 = (j + 1) % K
            faces.append([i * K + j, i * K + j1, (i + 1) * K + j1, (i + 1) * K + j])

    # 底面与顶面中心（可微拱出饱满感）
    c0 = len(verts)
    verts.append([float(ctr[0]), float(ctr[1]), -h - float(dome)])
    for j in range(K):
        j1 = (j + 1) % K
        faces.append([c0, j1, j])
    c1 = len(verts)
    verts.append([float(ctr[0]), float(ctr[1]), h + float(dome)])
    base = (M - 1) * K
    for j in range(K):
        j1 = (j + 1) % K
        faces.append([c1, base + j, base + j1])

    V = np.asarray(verts, dtype=float)
    faces = _ensure_outward(V, faces)
    # 沿长度方向（默认 Y，或径向）算规范 u∈[0,1]，v 绕一圈
    if u_axis == 'radial':
        d_r = np.linalg.norm(V[:, :2] - ctr, axis=1)
        u = np.clip(d_r / max(float(d_r.max()), 1e-5), 0.0, 1.0)
    elif u_axis == 'z':
        lo, hi = float(V[:, 2].min()), float(V[:, 2].max())
        u = np.clip((V[:, 2] - lo) / max(hi - lo, 1e-5), 0.0, 1.0)
    else:
        lo, hi = float(V[:, 1].min()), float(V[:, 1].max())
        u = np.clip((V[:, 1] - lo) / max(hi - lo, 1e-5), 0.0, 1.0)
    v = (np.arctan2(V[:, 1] - ctr[1], V[:, 0] - ctr[0]) / (2.0 * math.pi)) % 1.0
    UV = np.column_stack([u, v]).astype(F32)
    return V, faces, UV


def _rounded_rect_2d(hx, hy, r=0.02, segs=2):
    """CCW 圆角矩形二维轮廓"""
    r = min(float(r), float(hx) * 0.85, float(hy) * 0.85)
    if r <= 1e-5:
        return np.array([[hx, -hy], [hx, hy], [-hx, hy], [-hx, -hy]], dtype=float)
    pts = []
    corners = [
        (hx - r, -hy + r, -0.5 * math.pi, 0.0),
        (hx - r, hy - r, 0.0, 0.5 * math.pi),
        (-hx + r, hy - r, 0.5 * math.pi, math.pi),
        (-hx + r, -hy + r, math.pi, 1.5 * math.pi),
    ]
    for cx, cy, a0, a1 in corners:
        for k in range(segs + 1):
            a = a0 + (a1 - a0) * (k / segs)
            pts.append([cx + r * math.cos(a), cy + r * math.sin(a)])
    return np.asarray(pts, dtype=float)


def _box_mesh(c=(0.0, 0.0, 0.0), r=(0.1, 0.1, 0.1), bevel=0.02, segs=2):
    """倒角方体（平实厚重，配合 sharp=28 留清脆棱）"""
    rx, ry, rz = [float(x) for x in ([r] * 3 if np.ndim(r) == 0 else r)]
    bv = min(float(bevel), rx * 0.45, ry * 0.45, rz * 0.45)
    poly = _rounded_rect_2d(rx, ry, r=bv, segs=segs)
    V, F, UV = _extrude_poly(poly, thick=rz * 2.0, bevel=bv, u_axis='z')
    V = V + np.asarray(c, dtype=float)
    return V, F, UV


def _tube_mesh(pts, rx, ry=None, segs=10, samples=None, up=(0.0, 0.0, 1.0),
               cap0=True, cap1=True, round_cap=0.6, sq=2.0, twist=0.0, ridge=None):
    """沿 Catmull-Rom 曲线扫出的圆润实体管（支持椭圆、方圆度 sq、拧麻花 twist、环纹 ridge 与半球圆帽）"""
    P0 = np.asarray(pts, dtype=float)
    n_in = len(P0)
    if np.ndim(rx) == 0:
        rx_in = np.full(n_in, float(rx), dtype=float)
    else:
        rx_in = np.asarray(rx, dtype=float)
    if ry is None:
        ry_in = rx_in.copy()
    elif np.ndim(ry) == 0:
        ry_in = np.full(n_in, float(ry), dtype=float)
    else:
        ry_in = np.asarray(ry, dtype=float)

    n_s = int(samples) if samples is not None else max(8, min(32, (n_in - 1) * 5 + 1))
    ctrl = np.column_stack([P0, rx_in, ry_in])
    C5 = catmull(ctrl, n_s)
    C = C5[:, :3]
    RX = np.maximum(C5[:, 3], 1e-4)
    RY = np.maximum(C5[:, 4], 1e-4)

    T, N, B = frames(C, up=up)
    seg_l = np.linalg.norm(np.diff(C, axis=0), axis=1)
    arc = np.concatenate([[0.0], np.cumsum(seg_l)])
    u_body = arc / max(float(arc[-1]), 1e-6)

    th = np.linspace(0.0, 2.0 * math.pi, segs, endpoint=False)
    ct, st = np.cos(th), np.sin(th)
    if abs(float(sq) - 2.0) > 1e-3:
        p = 2.0 / max(float(sq), 0.5)
        ct = np.sign(ct) * (np.abs(ct) ** p)
        st = np.sign(st) * (np.abs(st) ** p)

    rings = []
    u_list = []

    def _ring_at(pos, ni, bi, rxi, ryi, ang_off):
        ca, sa = math.cos(ang_off), math.sin(ang_off)
        n2 = ni * ca + bi * sa
        b2 = -ni * sa + bi * ca
        return pos[None, :] + n2[None, :] * (ct * rxi)[:, None] + b2[None, :] * (st * ryi)[:, None]

    # 起点圆润球冠帽
    if cap0 and round_cap > 0.0 and RX[0] > 2e-3:
        rc = float(round_cap) * min(float(RX[0]), float(RY[0]))
        for frac_z, frac_r in ((0.86, 0.45), (0.48, 0.84)):
            rings.append(_ring_at(C[0] - T[0] * (rc * frac_z), N[0], B[0], RX[0] * frac_r, RY[0] * frac_r, 0.0))
            u_list.append(0.0)

    for i in range(n_s):
        u = float(u_body[i])
        r_mul = 1.0
        if ridge is not None:
            amp, freq = float(ridge[0]), float(ridge[1])
            r_mul = max(0.3, 1.0 + amp * math.sin(2.0 * math.pi * freq * u))
        rings.append(_ring_at(C[i], N[i], B[i], RX[i] * r_mul, RY[i] * r_mul, twist * u))
        u_list.append(u)

    # 终点圆润球冠帽
    if cap1 and round_cap > 0.0 and RX[-1] > 2e-3:
        rc = float(round_cap) * min(float(RX[-1]), float(RY[-1]))
        for frac_z, frac_r in ((0.48, 0.84), (0.86, 0.45)):
            rings.append(_ring_at(C[-1] + T[-1] * (rc * frac_z), N[-1], B[-1], RX[-1] * frac_r, RY[-1] * frac_r, twist))
            u_list.append(1.0)

    V, F, UV = _sweep_rings(np.asarray(rings, dtype=float), cap0=cap0, cap1=cap1, u_vals=u_list)
    # 起点与终点极点也往外轻推成圆顶
    if cap0 and round_cap > 0.0 and RX[0] > 2e-3:
        rc = float(round_cap) * min(float(RX[0]), float(RY[0]))
        p_idx = len(V) - (2 if cap1 else 1)
        V[p_idx] = C[0] - T[0] * rc
    if cap1 and round_cap > 0.0 and RX[-1] > 2e-3:
        rc = float(round_cap) * min(float(RX[-1]), float(RY[-1]))
        V[-1] = C[-1] + T[-1] * rc
    return V, F, UV


def _pillow_blade(spine_pts, width_l, width_r, thick, fold=0.0, midrib=0.0,
                  arch=0.0, segs_v=10, up=(0.0, -1.0, 0.0), edge_pow=0.72):
    """沿脊线扫出饱满圆边的双面实体叶片/花瓣/羽片/鱼鳍/火舌（绝非纸片，保证封闭有厚度）
    spine_pts: (M,3); width_l/width_r/thick: (M,) 或标量；fold: V 形对折角高度；midrib: 隆起中脉厚度"""
    C = np.asarray(spine_pts, dtype=float)
    M = len(C)
    wl = np.full(M, float(width_l)) if np.ndim(width_l) == 0 else np.asarray(width_l, dtype=float)
    wr = np.full(M, float(width_r)) if np.ndim(width_r) == 0 else np.asarray(width_r, dtype=float)
    thk = np.full(M, float(thick)) if np.ndim(thick) == 0 else np.asarray(thick, dtype=float)
    fld = np.full(M, float(fold)) if np.ndim(fold) == 0 else np.asarray(fold, dtype=float)
    ar = np.full(M, float(arch)) if np.ndim(arch) == 0 else np.asarray(arch, dtype=float)

    T, Y_ax, X_ax = frames(C, up=up)
    # X_ax 为宽方向，Y_ax 为厚/法向；(X, Y, T) 与 (Y, X, T) 方向由 _sweep_rings 自动校外向
    seg_l = np.linalg.norm(np.diff(C, axis=0), axis=1)
    arc = np.concatenate([[0.0], np.cumsum(seg_l)])
    u_vals = arc / max(float(arc[-1]), 1e-6)

    ang = np.linspace(0.0, 2.0 * math.pi, segs_v, endpoint=False)
    s = np.cos(ang)  # -1..+1 沿宽
    h_raw = np.sin(ang)
    # 饱满枕形断面：边缘圆润不薄成刀片
    h = np.sign(h_raw) * (np.abs(h_raw) ** float(edge_pow))
    rib = np.exp(-((s / 0.22) ** 2))

    rings = []
    for i in range(M):
        w_side = np.where(s >= 0.0, wr[i], wl[i])
        xw = s * np.maximum(w_side, 1e-4)
        # 厚度在边缘保留圆角，中脉可隆起一条筋
        yw = h * np.maximum(thk[i] * 0.5, 1e-4) + fld[i] * np.abs(s) + ar[i] * (1.0 - s * s)
        if abs(float(midrib)) > 1e-5:
            yw = yw + np.sign(h_raw + 1e-9) * (float(midrib) * rib * min(1.0, thk[i] / max(float(thk.max()), 1e-5)))
        ring = C[i][None, :] + X_ax[i][None, :] * xw[:, None] + Y_ax[i][None, :] * yw[:, None]
        rings.append(ring)

    return _sweep_rings(np.asarray(rings, dtype=float), cap0=True, cap1=True, u_vals=u_vals)


# ==============================================================================
# 1. 叶与植物（leaf / leaf_pair / sprout / clover / vine）
# ==============================================================================

def _leaf_raw(size=0.26, width=0.58, thick=0.14, fold=0.22, curl=0.28,
              serrated=0, stem=True, midrib=0.014, nu=11):
    """单叶原始几何（含柄 + 饱满带中脉叶片）"""
    L = float(size)
    ts = np.linspace(0.0, 1.0, nu)
    # 脊线微弓弯曲（curl 控制叶尖垂弯程度）
    y_bend = -L * float(curl) * (ts ** 1.85)
    z_stem = L * (0.18 if stem else 0.0)
    z_pos = z_stem + L * (1.0 - (0.18 if stem else 0.0)) * ts
    # 垂弯太强时略拉长 Z 保持叶长感
    spine = np.column_stack([np.zeros(nu), y_bend, z_pos])

    # 饱满水滴叶轮廓（根圆、中胖、尖俏）
    base_w = L * float(width) * 0.5
    prof = (np.sin(ts * math.pi) ** 0.72) * (1.0 - 0.18 * ts) + 0.05 * (1.0 - ts)
    prof[0] = 0.08
    prof[-1] = 0.05
    w_arr = base_w * prof
    if serrated and int(serrated) > 0:
        n_t = int(serrated)
        # 在叶片中段 [0.18..0.86] 切出胖锯齿
        mask = np.clip((ts - 0.15) / 0.15, 0.0, 1.0) * np.clip((0.92 - ts) / 0.15, 0.0, 1.0)
        tooth = 1.0 + 0.18 * mask * np.sin(ts * n_t * 2.0 * math.pi)
        w_arr = w_arr * tooth
    thk_arr = L * float(thick) * (0.35 + 0.65 * np.sin(ts * math.pi) ** 0.55)
    thk_arr[0] = max(thk_arr[0], L * 0.045)
    thk_arr[-1] = max(thk_arr[-1], L * 0.032)
    fld_arr = L * float(fold) * 0.25 * (np.sin(ts * math.pi) ** 0.8)

    items = [_pillow_blade(spine, w_arr, w_arr, thk_arr, fold=fld_arr, midrib=L * float(midrib),
                           arch=-L * 0.03 * np.sin(ts * math.pi), segs_v=10)]
    if stem:
        s_pts = [[0.0, 0.0, 0.0], [0.0, -L * 0.015 * curl, z_stem * 0.55], [0.0, 0.0, z_stem * 1.12]]
        r_s = [L * 0.048, L * 0.038, L * 0.034]
        items.append(_tube_mesh(s_pts, r_s, segs=7, samples=6, round_cap=0.5))
    return _merge_raw(items)


def leaf(at=(0, 0, 0), dir=None, rot=None, size=0.26, width=0.58, thick=0.15,
         fold=0.25, curl=0.28, serrated=0, stem=True, skin=None, col=None,
         bone=None, bones=None, name='leaf'):
    """厚实圆润的树叶（带中脉隆起、V形对折 fold、卷曲 curl、锯齿 serrated 与叶柄）"""
    sk = _make_skin(skin, col, lambda: Skin('#58b947', tip('#86e058', start=0.58, soft=0.25),
                                            root('#368432', end=0.24, soft=0.14)))
    V, F, UV = _leaf_raw(size=size, width=width, thick=thick, fold=fold, curl=curl,
                         serrated=serrated, stem=stem)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones)


def leaf_pair(at=(0, 0, 0), dir=None, rot=None, size=0.24, spread=34.0, curl=0.25,
              fold=0.22, skin=None, col=None, bone=None, bones=None, name='leaf_pair'):
    """头顶对称双芽叶（小芽芽经典 V 字双叶 + 共用短茎）"""
    sk = _make_skin(skin, col, lambda: Skin('#58b947', tip('#8ce65c', start=0.55, soft=0.25),
                                            root('#388632', end=0.22, soft=0.14)))
    L = float(size)
    st_h = L * 0.28
    items = [_tube_mesh([[0, 0, 0], [0, 0, st_h * 0.55], [0, 0, st_h]], [L * 0.055, L * 0.045, L * 0.04],
                        segs=8, samples=6, round_cap=0.5)]
    for sgn in (1.0, -1.0):
        V1, F1, UV1 = _leaf_raw(size=L * 0.95, width=0.60, thick=0.16, fold=fold, curl=curl, stem=False)
        R1 = _rot_mat((8.0, sgn * float(spread), sgn * 18.0))
        V1 = _xform_raw(V1, R=R1, t=(sgn * L * 0.02, 0.0, st_h * 0.88))
        UV1 = UV1.copy()
        UV1[:, 0] = 0.22 + UV1[:, 0] * 0.78
        items.append((V1, F1, UV1))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones)


def sprout(at=(0, 0, 0), dir=None, rot=None, size=0.26, curl=0.35, bud=False,
           skin=None, col=None, bone=None, bones=None, name='sprout'):
    """弯茎嫩芽（bud=False 顶上长两片小圆嫩叶，bud=True 顶上长一颗圆花苞）"""
    sk = _make_skin(skin, col, lambda: Skin('#62c44b', tip('#a4ee68', start=0.60, soft=0.24),
                                            root('#3a8632', end=0.25, soft=0.16)))
    L = float(size)
    pts = [
        [0.0, 0.0, 0.0],
        [0.0, -L * 0.08 * curl, L * 0.28],
        [0.0, -L * 0.22 * curl, L * 0.52],
    ]
    items = [_tube_mesh(pts, [L * 0.052, L * 0.042, L * 0.036], segs=8, samples=8)]
    top = np.array(pts[-1], dtype=float)
    if bud:
        rz = [(0.0, 0.0), (L * 0.13, L * 0.06), (L * 0.16, L * 0.16), (L * 0.10, L * 0.28), (0.0, L * 0.36)]
        Vb, Fb, UVb = _lathe_mesh(rz, segs=10)
        Vb = _xform_raw(Vb, R=_rot_mat((18.0 * curl, 0.0, 0.0)), t=top - np.array([0, 0, L * 0.02]))
        UVb[:, 0] = 0.55 + UVb[:, 0] * 0.45
        items.append((Vb, Fb, UVb))
    else:
        for sgn, ang in ((1.0, 48.0), (-1.0, -48.0)):
            Vl, Fl, UVl = _leaf_raw(size=L * 0.56, width=0.68, thick=0.18, fold=0.20, curl=0.20, stem=False)
            Vl = _xform_raw(Vl, R=_rot_mat((18.0 * curl, ang, sgn * 12.0)), t=top)
            UVl[:, 0] = 0.50 + UVl[:, 0] * 0.50
            items.append((Vl, Fl, UVl))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones)


def clover(at=(0, 0, 0), dir=None, rot=None, size=0.24, leaves=3, stem=True,
           skin=None, col=None, bone=None, bones=None, name='clover'):
    """三叶草 / 四叶草（饱满心形缺口小叶，leaves=3 或 4）"""
    sk = _make_skin(skin, col, lambda: Skin('#4cb852', tip('#7be06c', start=0.55, soft=0.25),
                                            root('#2e7d38', end=0.25, soft=0.15)))
    L = float(size)
    n_l = max(3, int(leaves))
    st_h = L * 0.34 if stem else 0.0
    items = []
    if stem:
        items.append(_tube_mesh([[0, 0, 0], [0, -L * 0.04, st_h * 0.5], [0, 0, st_h]],
                                [L * 0.045, L * 0.036, L * 0.032], segs=7, samples=6))
    # 经典圆胖心形小叶（根部在原点，双圆瓣朝 +Y 带可爱心形凹口）
    k_p = 18
    poly = []
    for i in range(k_p):
        t = 2.0 * math.pi * i / k_p
        hx = 16.0 * (math.sin(t) ** 3)
        hy = 13.0 * math.cos(t) - 5.0 * math.cos(2.0 * t) - 2.0 * math.cos(3.0 * t) - math.cos(4.0 * t) + 17.0
        sc = L * 0.44 / 29.0
        poly.append([hx * sc, hy * sc])
    V0, F0, UV0 = _extrude_poly(poly, thick=L * 0.088, bevel=L * 0.026, dome=L * 0.022,
                                center=(0.0, L * 0.22), inset_mode='radial', u_axis='y')
    for i in range(n_l):
        ang = 360.0 * i / n_l
        Ri = _rot_mat((0.0, 0.0, ang)) @ _rot_mat((22.0, 0.0, 0.0))
        Vi = _xform_raw(V0, R=Ri, t=(0.0, 0.0, st_h))
        UVi = UV0.copy()
        UVi[:, 0] = 0.28 + UVi[:, 0] * 0.72
        items.append((Vi, F0, UVi))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones)


def vine(at=(0, 0, 0), dir=None, rot=None, pts=None, size=0.55, r=0.026, leaves=5,
         curl=0.35, seed=1, skin=None, col=None, bone=None, bones=None, name='vine'):
    """蜿蜒藤蔓（主藤管 + 沿途交错小叶，支持自定义 pts 与骨骼链）"""
    sk = _make_skin(skin, col, lambda: Skin('#4ba844', tip('#82dc5a', start=0.65, soft=0.25),
                                            root('#2e6f2c', end=0.20, soft=0.15)))
    L = float(size)
    if pts is None:
        ts = np.linspace(0.0, 1.0, 7)
        pts = np.column_stack([
            L * 0.14 * float(curl) * np.sin(ts * 2.2 * math.pi),
            -L * 0.16 * float(curl) * np.sin(ts * 1.4 * math.pi),
            L * ts,
        ])
    else:
        pts = np.asarray(pts, dtype=float)
    r0 = float(r)
    radii = np.linspace(r0, r0 * 0.38, len(pts))
    items = [_tube_mesh(pts, radii, segs=8, samples=16)]
    if leaves and int(leaves) > 0:
        C = catmull(pts, 24)
        T, N, B = frames(C)
        n_lf = int(leaves)
        for i in range(n_lf):
            u = 0.18 + 0.68 * (i / max(n_lf - 1, 1)) if n_lf > 1 else 0.5
            idx = min(int(round(u * (len(C) - 1))), len(C) - 1)
            sgn = 1.0 if (i % 2 == 0) else -1.0
            ldir = unit(T[idx] * 0.45 + B[idx] * (sgn * 0.85) + N[idx] * 0.25)
            lsize = L * (0.24 - 0.08 * u)
            Vl, Fl, UVl = _leaf_raw(size=lsize, width=0.62, thick=0.16, fold=0.2, curl=0.22, stem=False, nu=7)
            Vl = _xform_raw(Vl, R=_dir_mat(ldir), t=C[idx])
            UVl[:, 0] = np.clip(u + UVl[:, 0] * 0.18, 0.0, 1.0)
            items.append((Vl, Fl, UVl))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones)


# ==============================================================================
# 2. 花与花瓣（petal / flower / rose / lotus / sunflower / daisy）
# ==============================================================================

def _petal_raw(size=0.16, width=0.72, thick=0.16, cup=0.30, curl=0.22, pointed=0.35, nu=8, segs_v=8):
    """单枚圆润碗状花瓣（pointed=0 圆瓣，pointed=1 尖瓣）"""
    L = float(size)
    ts = np.linspace(0.0, 1.0, nu)
    # 先微前倾再外翻卷边
    y_c = -L * (0.18 * np.sin(ts * math.pi) - float(curl) * (ts ** 2.1))
    z_c = L * ts
    spine = np.column_stack([np.zeros(nu), y_c, z_c])
    p = float(np.clip(pointed, 0.0, 1.0))
    # 圆润宽瓣 vs 尖莲瓣
    prof = (np.sin(ts * math.pi) ** (0.52 + 0.38 * p)) * (0.85 + 0.35 * (1.0 - p) * np.sin(ts * math.pi * 0.8))
    prof[0] = 0.18
    prof[-1] = 0.06 if p > 0.5 else 0.12
    w_arr = (L * float(width) * 0.5) * prof
    thk_arr = L * float(thick) * (0.45 + 0.55 * np.sin(ts * math.pi) ** 0.5)
    thk_arr[0] = max(thk_arr[0], L * 0.06)
    thk_arr[-1] = max(thk_arr[-1], L * 0.04)
    arch_arr = L * float(cup) * 0.25 * (np.sin(ts * math.pi) ** 0.8)
    return _pillow_blade(spine, w_arr, w_arr, thk_arr, arch=arch_arr, segs_v=segs_v)


def petal(at=(0, 0, 0), dir=None, rot=None, size=0.16, width=0.72, thick=0.16,
          cup=0.30, curl=0.22, pointed=0.35, skin=None, col=None,
          bone=None, bones=None, name='petal'):
    """单枚有厚度的碗状花瓣"""
    sk = _make_skin(skin, col, lambda: Skin('#f78fb3', tip('#ffd6e5', start=0.60, soft=0.25),
                                            root('#d95b84', end=0.25, soft=0.18)))
    V, F, UV = _petal_raw(size=size, width=width, thick=thick, cup=cup, curl=curl, pointed=pointed)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones)


def daisy(at=(0, 0, 0), dir=None, rot=None, size=0.24, petals=8,
          skin=None, col=None, center_skin=None, bone=None, name='daisy'):
    """雏菊（圆鼓花心 + 一圈胖圆花瓣，返回 [花心, 花瓣]）"""
    R = float(size) * 0.5
    sk_p = _make_skin(skin, col, lambda: Skin('#fffaf0', root('#f2dfba', end=0.28, soft=0.18)))
    sk_c = center_skin or Skin('#ffcc33', tip('#ffe785', start=0.55, soft=0.30))
    Vc, Fc, UVc = _sphere_mesh((0, 0, R * 0.22), R * 0.36, rings=6, segs=12, sz=0.62)
    Vp0, Fp0, UVp0 = _petal_raw(size=R * 0.78, width=0.56, thick=0.22, cup=0.12, curl=0.12, pointed=0.12, nu=6)
    items = []
    n_p = max(5, int(petals))
    for i in range(n_p):
        a = 360.0 * i / n_p
        # 花瓣朝外放射，微向上翘
        Rp = _rot_mat((0.0, 0.0, a)) @ _rot_mat((-76.0, 0.0, 0.0))
        rad = math.radians(a)
        px, py = -math.sin(rad) * R * 0.24, math.cos(rad) * R * 0.24
        Vi = _xform_raw(Vp0, R=Rp, t=(px, py, R * 0.16))
        items.append((Vi, Fp0, UVp0))
    Vp, Fp, UVp = _merge_raw(items)
    return [
        _wrap_part(f'{name}_center', Vc, Fc, UVc, sk_c, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_petals', Vp, Fp, UVp, sk_p, at=at, dir=dir, rot=rot, bone=bone),
    ]


def rose(at=(0, 0, 0), dir=None, rot=None, size=0.26, sepals=True,
         skin=None, col=None, sepal_skin=None, bone=None, name='rose'):
    """层叠卷瓣玫瑰（3 层螺旋包瓣 + 可选底萼片，风格照玫瑰花怪）"""
    R = float(size) * 0.5
    sk_p = _make_skin(skin, col, lambda: Skin('#e6455d', tip('#ff8aa0', start=0.62, soft=0.25),
                                            root('#a61f38', end=0.28, soft=0.18)))
    items = []
    # 花心紧卷圆苞 + 三层错位螺旋花瓣（中心饱满隆起，像玫瑰花怪蓬蓬大花）
    Vb, Fb, UVb = _sphere_mesh((0, 0, R * 0.56), R * 0.30, rings=5, segs=8, sz=1.12)
    items.append((Vb, Fb, UVb))
    layers = [
        (4, R * 0.68, 0.98, 0.16, 16.0, 0.38, 0.18, 0.0, 0.28),
        (5, R * 0.86, 0.94, 0.26, 34.0, 0.42, 0.34, 36.0, 0.20),
        (6, R * 0.96, 0.88, 0.36, 54.0, 0.36, 0.46, 18.0, 0.12),
    ]
    for cnt, plen, w_r, r_off, tilt, cup_v, curl_v, ph, z0 in layers:
        Vp0, Fp0, UVp0 = _petal_raw(size=plen, width=w_r, thick=0.17, cup=cup_v, curl=curl_v,
                                    pointed=0.12, nu=5, segs_v=6)
        for i in range(cnt):
            a = ph + 360.0 * i / cnt
            rad = math.radians(a)
            # Rx(-tilt) 让花瓣向上往外敞开，内弧抱住花心、瓣尖向外卷
            Rp = _rot_mat((0.0, 0.0, a)) @ _rot_mat((-tilt, 0.0, 0.0))
            t = (-math.sin(rad) * R * r_off, math.cos(rad) * R * r_off, R * z0)
            items.append((_xform_raw(Vp0, R=Rp, t=t), Fp0, UVp0))
    Vp, Fp, UVp = _merge_raw(items)
    parts = [_wrap_part(f'{name}_bloom', Vp, Fp, UVp, sk_p, at=at, dir=dir, rot=rot, bone=bone)]
    if sepals:
        sk_s = sepal_skin or Skin('#4aa844', tip('#78d45c', start=0.6))
        Vs0, Fs0, UVs0 = _leaf_raw(size=R * 0.72, width=0.52, thick=0.16, fold=0.15, curl=0.25, stem=False, nu=5)
        s_items = []
        for i in range(5):
            a = 360.0 * i / 5 + 20.0
            rad = math.radians(a)
            Rs = _rot_mat((0.0, 0.0, a)) @ _rot_mat((-84.0, 0.0, 0.0))
            s_items.append((_xform_raw(Vs0, R=Rs, t=(-math.sin(rad) * R * 0.18, math.cos(rad) * R * 0.18, R * 0.08)), Fs0, UVs0))
        Vs, Fs, UVs = _merge_raw(s_items)
        parts.append(_wrap_part(f'{name}_sepals', Vs, Fs, UVs, sk_s, at=at, dir=dir, rot=rot, bone=bone))
    return parts


def lotus(at=(0, 0, 0), dir=None, rot=None, size=0.28,
          skin=None, col=None, pod_skin=None, bone=None, name='lotus'):
    """莲花（金色莲蓬 + 两层尖瓣向上合抱盛放）"""
    R = float(size) * 0.5
    sk_p = _make_skin(skin, col, lambda: Skin('#f78fb8', tip('#ffe4f1', start=0.55, soft=0.28),
                                            root('#d9578c', end=0.22, soft=0.16)))
    sk_c = pod_skin or Skin('#f7ca44', tip('#ffe88a', start=0.60, soft=0.25), root('#cc9922', end=0.25))
    rz_pod = [(0.0, 0.0), (R * 0.22, R * 0.06), (R * 0.34, R * 0.36), (R * 0.30, R * 0.44), (0.0, R * 0.48)]
    Vc, Fc, UVc = _lathe_mesh(rz_pod, segs=10)
    items = []
    for cnt, plen, tilt, r_off, ph in ((6, R * 0.86, 26.0, 0.28, 0.0), (8, R * 0.96, 52.0, 0.36, 22.5)):
        Vp0, Fp0, UVp0 = _petal_raw(size=plen, width=0.56, thick=0.16, cup=0.38, curl=0.06,
                                    pointed=0.82, nu=5, segs_v=6)
        for i in range(cnt):
            a = ph + 360.0 * i / cnt
            rad = math.radians(a)
            Rp = _rot_mat((0.0, 0.0, a)) @ _rot_mat((-tilt, 0.0, 0.0))
            items.append((_xform_raw(Vp0, R=Rp, t=(-math.sin(rad) * R * r_off, math.cos(rad) * R * r_off, R * 0.08)), Fp0, UVp0))
    Vp, Fp, UVp = _merge_raw(items)
    return [
        _wrap_part(f'{name}_pod', Vc, Fc, UVc, sk_c, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_petals', Vp, Fp, UVp, sk_p, at=at, dir=dir, rot=rot, bone=bone),
    ]


def sunflower(at=(0, 0, 0), dir=None, rot=None, size=0.30, petals=12,
              skin=None, col=None, center_skin=None, bone=None, name='sunflower'):
    """向日葵（厚实褐盘 + 双层交错明黄尖瓣）"""
    R = float(size) * 0.5
    sk_p = _make_skin(skin, col, lambda: Skin('#ffca28', tip('#fff078', start=0.62, soft=0.25),
                                            root('#e08a18', end=0.25, soft=0.18)))
    sk_c = center_skin or Skin('#5e3b22', speckles('#7d5232', density=22.0, radius=0.24, fill=0.65))
    Vc, Fc, UVc = _sphere_mesh((0, 0, R * 0.16), R * 0.50, rings=6, segs=12, sz=0.48)
    n_p = max(8, int(petals))
    Vp0, Fp0, UVp0 = _petal_raw(size=R * 0.62, width=0.52, thick=0.18, cup=0.14, curl=0.12,
                                pointed=0.68, nu=5, segs_v=6)
    items = []
    for layer_i, (tilt, z_off, ph) in enumerate(((-80.0, R * 0.15, 0.0), (-92.0, R * 0.10, 180.0 / n_p))):
        for i in range(n_p):
            a = ph + 360.0 * i / n_p
            rad = math.radians(a)
            Rp = _rot_mat((0.0, 0.0, a)) @ _rot_mat((tilt, 0.0, 0.0))
            items.append((_xform_raw(Vp0, R=Rp, t=(-math.sin(rad) * R * 0.40, math.cos(rad) * R * 0.40, z_off)), Fp0, UVp0))
    Vp, Fp, UVp = _merge_raw(items)
    return [
        _wrap_part(f'{name}_disc', Vc, Fc, UVc, sk_c, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_petals', Vp, Fp, UVp, sk_p, at=at, dir=dir, rot=rot, bone=bone),
    ]


def flower(at=(0, 0, 0), dir=None, rot=None, size=0.26, style='daisy',
           skin=None, col=None, bone=None, name='flower', **kw):
    """统一花朵入口（style='daisy' / 'rose' / 'lotus' / 'sunflower'）"""
    fn = {'rose': rose, 'lotus': lotus, 'sunflower': sunflower, 'daisy': daisy}.get(style, daisy)
    return fn(at=at, dir=dir, rot=rot, size=size, skin=skin, col=col, bone=bone, name=name, **kw)


# ==============================================================================
# 3. 鱼鳍与水生尾（fin / ear_fin / fish_tail / whale_fluke）
# ==============================================================================

def fin(at=(0, 0, 0), dir=None, rot=None, size=0.26, width=0.72, thick=0.13,
        rays=4, sweep=0.48, style='dorsal', skin=None, col=None,
        bone=None, bones=None, name='fin'):
    """厚膜带鳍条的鱼鳍（style='dorsal'/'pectoral'/'sail'；后掠优雅且鳍条严丝合缝藏在鳍膜内）"""
    sk = _make_skin(skin, col, lambda: Skin('#4ac0f0', tip('#96ecff', start=0.60, soft=0.24),
                                            root('#2782bd', end=0.25, soft=0.18)))
    L = float(size)
    W = L * float(width)
    nu = 9
    ts = np.linspace(0.0, 1.0, nu)
    sw = float(sweep) if style != 'sail' else float(sweep) * 0.55
    # 优雅后掠脊线（前缘圆弧凸、后缘微凹）
    y_sp = L * sw * (ts ** 1.55)
    z_sp = L * ts
    spine = np.column_stack([np.zeros(nu), y_sp, z_sp])
    if style == 'sail':
        wl = W * 0.44 * (0.72 + 0.28 * np.sin(ts * math.pi))
        wr = W * 0.56 * (0.70 + 0.30 * np.sin(ts * math.pi))
    else:
        wl = W * 0.42 * (1.0 - ts ** 1.35) + W * 0.14 * np.sin(ts * math.pi)
        wr = W * 0.52 * (1.0 - ts ** 0.92) + W * 0.10 * np.sin(ts * math.pi)
    wl[-1] = wr[-1] = W * 0.05
    thk = L * float(thick) * (0.36 + 0.64 * (1.0 - ts * 0.68))
    items = [_pillow_blade(spine, wl, wr, thk, segs_v=8, up=(1.0, 0.0, 0.0))]

    # 鳍条严格在鳍膜内部从根部扇向后缘（绝不捅出前缘）
    n_r = max(0, int(rays))
    r_rad = max(L * float(thick) * 0.34, 0.008)
    for i in range(n_r):
        f = (i + 0.5) / n_r if n_r > 1 else 0.5
        s_off = -0.35 + 0.95 * f  # 位于 [-0.35 .. +0.60] 偏后半鳍膜
        u_end = 0.88 - 0.22 * f if style != 'sail' else 0.90
        pts_r = []
        for k_s in (0.06, 0.48, u_end):
            idx_f = k_s * (nu - 1)
            k0 = min(int(idx_f), nu - 2)
            fr = idx_f - k0
            y0 = y_sp[k0] * (1 - fr) + y_sp[k0 + 1] * fr
            z0 = z_sp[k0] * (1 - fr) + z_sp[k0 + 1] * fr
            w_loc = (wr[k0] if s_off >= 0 else wl[k0]) * (1 - fr) + (wr[k0 + 1] if s_off >= 0 else wl[k0 + 1]) * fr
            pts_r.append([0.0, y0 + s_off * w_loc * 0.72, z0])
        items.append(_tube_mesh(pts_r, [r_rad * 1.10, r_rad * 0.85, r_rad * 0.48], segs=6, samples=6))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones)


def ear_fin(at=(0, 0, 0), dir=None, rot=None, size=0.22, rays=3,
            skin=None, col=None, bone=None, name='ear_fin'):
    """泡泡鱼/水怪耳鳍（上宽下收、柔美扇贝弧边与 3 条圆鳍骨）"""
    sk = _make_skin(skin, col, lambda: Skin('#58c8f5', tip('#a6f0ff', start=0.58, soft=0.25),
                                            root('#2b88c8', end=0.26, soft=0.16)))
    L = float(size)
    n_r = max(2, int(rays))
    angles = np.linspace(-0.62, 0.62, n_r)
    # 平滑扇贝外缘采样（16 点，圆润可爱不生硬）
    pts_2d = [[0.0, 0.0], [L * 0.45 * math.sin(-0.66), L * 0.45 * math.cos(-0.66)]]
    for idx, a in enumerate(angles):
        r_tip = L * (1.0 - 0.14 * abs(idx - (n_r - 1) * 0.5))
        pts_2d.append([r_tip * math.sin(a), r_tip * math.cos(a)])
        if idx < n_r - 1:
            a_next = angles[idx + 1]
            r_next = L * (1.0 - 0.14 * abs((idx + 1) - (n_r - 1) * 0.5))
            for fr in (0.33, 0.50, 0.67):
                am = a * (1 - fr) + a_next * fr
                dip = 1.0 - 0.18 * math.sin(fr * math.pi)
                rm = (r_tip * (1 - fr) + r_next * fr) * dip
                pts_2d.append([rm * math.sin(am), rm * math.cos(am)])
    pts_2d.append([L * 0.45 * math.sin(0.66), L * 0.45 * math.cos(0.66)])
    V0, F0, UV0 = _extrude_poly(pts_2d, thick=L * 0.16, bevel=L * 0.048, dome=L * 0.032,
                                center=(0.0, L * 0.42), inset_mode='radial', u_axis='y')
    V0 = np.column_stack([V0[:, 2], V0[:, 0], V0[:, 1]])
    items = [(V0, F0, UV0)]
    rr = max(L * 0.056, 0.009)
    for idx, a in enumerate(angles):
        r_tip = L * (0.98 - 0.14 * abs(idx - (n_r - 1) * 0.5))
        p0 = [0.0, 0.0, L * 0.05]
        p1 = [0.0, r_tip * 0.50 * math.sin(a), r_tip * 0.52 * math.cos(a)]
        p2 = [0.0, r_tip * math.sin(a), r_tip * math.cos(a)]
        items.append(_tube_mesh([p0, p1, p2], [rr * 1.1, rr * 0.85, rr * 0.58], segs=6, samples=5))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


def fish_tail(at=(0, 0, 0), dir=(0, 1, 0), rot=None, size=0.30, fork=0.45,
              spread=32.0, rays=3, skin=None, col=None, bone=None, bones=None, name='fish_tail'):
    """分叉鱼尾（粗圆尾柄 + 上下两片带鳍条的饱满尾叶）"""
    sk = _make_skin(skin, col, lambda: Skin('#45baf0', tip('#96ecff', start=0.58, soft=0.25),
                                            root('#257ab5', end=0.28, soft=0.18)))
    L = float(size)
    # 尾柄
    items = [_tube_mesh([[0, 0, 0], [0, 0, L * 0.28]], [L * 0.14, L * 0.095], segs=10, samples=5)]
    # 上下两片尾叶（局部 Y 为上下，X 为厚度，Z 为向后延伸；配合默认 dir=(0,1,0) 即竖直叉尾）
    lobe_L = L * (0.85 + 0.12 * float(fork))
    for sgn in (1.0, -1.0):
        nu = 8
        ts = np.linspace(0.0, 1.0, nu)
        ang = math.radians(float(spread)) * sgn
        # 尾叶向外弯展
        y_sp = lobe_L * math.sin(ang) * (ts ** 0.92) + sgn * L * 0.04 * np.sin(ts * math.pi)
        z_sp = L * 0.20 + lobe_L * math.cos(ang) * ts
        spine = np.column_stack([np.zeros(nu), y_sp, z_sp])
        w_out = L * 0.18 * (np.sin(ts * math.pi) ** 0.62 + 0.18 * (1.0 - ts))
        w_in = L * (0.24 - 0.11 * float(fork)) * (np.sin(ts * math.pi) ** 0.68 + 0.18 * (1.0 - ts))
        w_out[-1] = w_in[-1] = L * 0.03
        thk = L * 0.11 * (0.35 + 0.65 * (1.0 - ts * 0.7))
        Vl, Fl, UVl = _pillow_blade(spine, w_in if sgn > 0 else w_out, w_out if sgn > 0 else w_in,
                                    thk, segs_v=8, up=(1.0, 0.0, 0.0))
        UVl[:, 0] = 0.20 + UVl[:, 0] * 0.80
        items.append((Vl, Fl, UVl))
        # 每叶加 2 条立鳍筋
        for ri in range(max(1, int(rays) - 1)):
            f = 0.35 + 0.40 * (ri / max(int(rays) - 2, 1)) if rays > 2 else 0.5
            a2 = ang * (0.65 + 0.45 * f)
            p0 = [0.0, 0.0, L * 0.22]
            p1 = [0.0, lobe_L * 0.88 * math.sin(a2), L * 0.22 + lobe_L * 0.88 * math.cos(a2)]
            Vr, Fr, UVr = _tube_mesh([p0, p1], [L * 0.026, L * 0.015], segs=6, samples=5)
            UVr[:, 0] = 0.22 + UVr[:, 0] * 0.75
            items.append((Vr, Fr, UVr))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones)


def whale_fluke(at=(0, 0, 0), dir=(0, 1, 0), rot=None, size=0.34, sweep=0.45,
                skin=None, col=None, bone=None, bones=None, name='whale_fluke'):
    """水平新月鲸尾（左右两片圆滑厚翼，默认水平朝后延伸）"""
    sk = _make_skin(skin, col, lambda: Skin('#5888d6', tip('#8eb8f5', start=0.62, soft=0.25),
                                            root('#385da3', end=0.25, soft=0.18)))
    L = float(size)
    items = [_tube_mesh([[0, 0, 0], [0, 0, L * 0.36]], [L * 0.14, L * 0.095], segs=10, samples=5)]
    for sgn in (1.0, -1.0):
        nu = 9
        ts = np.linspace(0.0, 1.0, nu)
        x_sp = sgn * L * 0.56 * (ts ** 0.88)
        z_sp = L * 0.28 + L * float(sweep) * 0.65 * (ts ** 1.55)
        y_sp = L * 0.04 * np.sin(ts * math.pi)
        spine = np.column_stack([x_sp, y_sp, z_sp])
        w_f = L * 0.22 * (np.sin(ts * math.pi) ** 0.58 + 0.22 * (1.0 - ts))
        w_b = L * 0.17 * (np.sin(ts * math.pi) ** 0.68 + 0.18 * (1.0 - ts))
        w_f[-1] = w_b[-1] = L * 0.025
        thk = L * 0.12 * (0.30 + 0.70 * (1.0 - ts * 0.72))
        Vl, Fl, UVl = _pillow_blade(spine, w_f, w_b, thk, segs_v=10, up=(0.0, 1.0, 0.0))
        UVl[:, 0] = 0.25 + UVl[:, 0] * 0.75
        items.append((Vl, Fl, UVl))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones)


# ==============================================================================
# 4. 羽毛与各类翅膀（feather / feather_fan / feather_wing / feather_crest /
#                   bat_wing / dragon_wing / insect_wing / butterfly_wing / moth_wing / beetle_cover）
# ==============================================================================

def _feather_raw(size=0.26, width=0.34, thick=0.10, curl=0.22, notch=True, nu=8, segs_v=8, quill=True):
    """单根饱满羽毛（羽轴 + 圆厚羽片 + 可选小缺口）"""
    L = float(size)
    ts = np.linspace(0.0, 1.0, nu)
    spine = np.column_stack([np.zeros(nu), -L * float(curl) * (ts ** 1.8), L * ts])
    prof = (np.sin(ts * math.pi) ** 0.55) * (0.78 + 0.32 * ts)
    prof[0] = 0.16
    prof[-1] = 0.12
    wl = (L * float(width) * 0.46) * prof
    wr = (L * float(width) * 0.54) * prof
    if notch and nu >= 7:
        wr[int(nu * 0.65)] *= 0.72
    thk = L * float(thick) * (0.45 + 0.55 * (1.0 - ts * 0.45))
    vane = _pillow_blade(spine, wl, wr, thk, fold=L * 0.015, midrib=L * 0.016, segs_v=segs_v)
    if not quill:
        return vane
    q_m = _tube_mesh([[0, 0, -L * 0.08], [0, -L * 0.02 * curl, L * 0.35],
                      [0, -L * 0.65 * curl, L * 0.80]], [L * 0.024, L * 0.020, L * 0.011], segs=6, samples=5)
    return _merge_raw([vane, q_m])


def feather(at=(0, 0, 0), dir=None, rot=None, size=0.26, width=0.34, thick=0.10,
            curl=0.22, notch=True, skin=None, col=None, bone=None, bones=None, name='feather'):
    """单根胖厚羽毛（带中央羽轴与羽片缺口）"""
    sk = _make_skin(skin, col, lambda: Skin('#e89448', tip('#ffd466', start=0.64, soft=0.18),
                                            root('#a85624', end=0.22, soft=0.15)))
    V, F, UV = _feather_raw(size=size, width=width, thick=thick, curl=curl, notch=notch)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones)


def feather_fan(at=(0, 0, 0), dir=(0, 1, 0.25), rot=None, size=0.32, count=5,
                spread=76.0, curl=0.18, skin=None, col=None, bone=None, bones=None, name='feather_fan'):
    """层叠扇形尾羽（中间长、两边略短，扇面饱满交错）"""
    sk = _make_skin(skin, col, lambda: Skin('#d96838', tip('#ffd854', start=0.68, soft=0.14),
                                            root('#8c391e', end=0.20, soft=0.14)))
    L = float(size)
    n_f = max(3, int(count))
    items = []
    for i in range(n_f):
        f = (i / (n_f - 1)) * 2.0 - 1.0  # -1..+1
        ang = f * float(spread) * 0.5
        flen = L * (1.0 - 0.16 * (f * f))
        Vf, Ff, UVf = _feather_raw(size=flen, width=0.36, thick=0.10, curl=curl, notch=(i % 2 == 0), nu=7)
        # 微微错开厚度层，避免重叠闪烁
        z_lay = (1.0 - abs(f)) * L * 0.032
        Rf = _rot_mat((0.0, ang, 0.0))
        Vf = _xform_raw(Vf, R=Rf, t=(0.0, z_lay, 0.0))
        items.append((Vf, Ff, UVf))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones)


def feather_wing(at=(0, 0, 0), dir=None, rot=None, size=0.44, folded=False,
                 primaries=6, coverts=5, skin=None, col=None,
                 bone=None, bones=None, name='feather_wing.L'):
    """层叠鸟翼（+X 侧建，folded=False 密叠厚展翼、folded=True 流线收拢叠羽，肩羽+飞羽无缝衔接）"""
    sk = _make_skin(skin, col, lambda: Skin('#9c6b43', tip('#e6c28c', start=0.70, soft=0.16),
                                            root('#6b4426', end=0.25, soft=0.18)))
    L = float(size)
    items = []
    if folded:
        # 流线收拢翼：贴身弧形肩覆羽 + 4 根清晰错落层叠向后收尖的飞羽（猫头鹰/歌雀站立款）
        nu = 8
        ts = np.linspace(0.0, 1.0, nu)
        sp = np.column_stack([
            L * (0.08 + 0.05 * np.sin(ts * math.pi)),
            L * (-0.02 + 0.42 * ts),
            L * (0.16 - 0.32 * (ts ** 1.1)),
        ])
        w_u = L * 0.22 * (np.sin(ts * math.pi) ** 0.55 + 0.16 * (1.0 - ts))
        w_d = L * 0.25 * (np.sin(ts * math.pi) ** 0.60 + 0.18 * (1.0 - ts))
        w_u[-1] = w_d[-1] = L * 0.06
        items.append(_pillow_blade(sp, w_d, w_u, L * 0.14 * (0.50 + 0.50 * (1.0 - ts * 0.45)), segs_v=8, up=(1.0, 0.0, 0.0)))
        for i in range(4):
            f = i / 3.0
            flen = L * (0.48 + 0.26 * f)
            Vf, Ff, UVf = _feather_raw(size=flen, width=0.38, thick=0.12, curl=0.18, notch=False, nu=5, segs_v=6, quill=False)
            f_dir = unit([0.14 - 0.06 * f, 0.68 + 0.16 * f, -0.72 + 0.12 * f])
            pos = (L * (0.12 - 0.015 * f), L * (0.04 + 0.18 * f), L * (0.04 - 0.10 * f))
            Vf = _xform_raw(Vf, R=_dir_mat(f_dir, up=(1.0, 0.0, 0.0)), t=pos)
            UVf[:, 0] = np.clip(0.35 + UVf[:, 0] * 0.65, 0.0, 1.0)
            items.append((Vf, Ff, UVf))
    else:
        # 密叠展翼：厚弧翼臂 + 无缝密排宽飞羽 + 上层短覆羽（饱满成片，不岔成细指）
        arm_pts = [
            [0.0, 0.0, 0.0],
            [L * 0.32, L * 0.04, L * 0.18],
            [L * 0.68, L * 0.08, L * 0.24],
            [L * 0.94, L * 0.14, L * 0.18],
        ]
        items.append(_tube_mesh(arm_pts, [L * 0.11, L * 0.095, L * 0.078, L * 0.048],
                                ry=[L * 0.085, L * 0.075, L * 0.060, L * 0.038], segs=8, samples=8))
        C = catmull(arm_pts, 18)
        n_p = max(5, int(primaries))
        for i in range(n_p):
            f = i / max(n_p - 1, 1)
            idx = min(int(round((0.12 + 0.84 * f) * (len(C) - 1))), len(C) - 1)
            flen = L * (0.48 + 0.22 * math.sin(f * math.pi * 0.82))
            Vf, Ff, UVf = _feather_raw(size=flen, width=0.46, thick=0.11, curl=0.14, notch=False, nu=5, segs_v=6, quill=False)
            # 紧密扇形展开且每根平躺成翼面（羽宽顺翼展方向）
            f_dir = unit([0.15 + 0.82 * f, 0.52 - 0.12 * f, -0.58 + 0.42 * f])
            Vf = _xform_raw(Vf, R=_dir_mat(f_dir, up=(0.0, -1.0, 0.3)), t=C[idx] + np.array([0.0, 0.0, -L * 0.015]))
            UVf[:, 0] = np.clip(0.18 + 0.60 * f + 0.22 * UVf[:, 0], 0.0, 1.0)
            items.append((Vf, Ff, UVf))
        n_c = max(4, int(coverts))
        for i in range(n_c):
            f = i / max(n_c - 1, 1)
            idx = min(int(round((0.08 + 0.66 * f) * (len(C) - 1))), len(C) - 1)
            flen = L * (0.34 + 0.08 * math.sin(f * math.pi))
            Vf, Ff, UVf = _feather_raw(size=flen, width=0.52, thick=0.12, curl=0.12, notch=False, nu=5, segs_v=6, quill=False)
            f_dir = unit([0.12 + 0.65 * f, 0.48, -0.45 + 0.24 * f])
            Vf = _xform_raw(Vf, R=_dir_mat(f_dir, up=(0.0, -1.0, 0.3)), t=C[idx] + np.array([0.0, -L * 0.025, L * 0.02]))
            UVf[:, 0] = np.clip(0.08 + 0.44 * f + 0.20 * UVf[:, 0], 0.0, 1.0)
            items.append((Vf, Ff, UVf))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones)


def feather_crest(at=(0, 0, 0), dir=None, rot=None, size=0.22, count=3,
                  curl=0.35, skin=None, col=None, bone=None, name='feather_crest'):
    """头顶翎冠（3–5 根前高后低、顺势后弯的胖羽簇）"""
    sk = _make_skin(skin, col, lambda: Skin('#e8563c', tip('#ffd447', start=0.60, soft=0.18),
                                            root('#a32f22', end=0.22, soft=0.15)))
    L = float(size)
    n_c = max(2, int(count))
    items = []
    for i in range(n_c):
        f = i / max(n_c - 1, 1)
        flen = L * (1.0 - 0.30 * f)
        Vf, Ff, UVf = _feather_raw(size=flen, width=0.36, thick=0.13, curl=float(curl) + 0.10 * f, notch=False, nu=7)
        Rf = _rot_mat((-18.0 - 28.0 * f, 0.0, 0.0))
        Vf = _xform_raw(Vf, R=Rf, t=(0.0, L * 0.20 * f, -L * 0.03 * f))
        items.append((Vf, Ff, UVf))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


def _wing_bay_mesh(pts_a, pts_b, thick=0.024, scallop=0.26):
    """两根指骨曲线之间的厚扇贝翼膜（上下面+圆边封口，绝非单面纸片）"""
    A = np.asarray(pts_a, dtype=float)
    B = np.asarray(pts_b, dtype=float)
    nu = len(A)
    nv = 5
    # 沿指骨间横跨参数 s∈[0,1]，下缘（u=1）向内凹出经典蝠翼扇贝弧
    us = np.linspace(0.0, 1.0, nu)
    ss = np.linspace(0.0, 1.0, nv)
    mid = np.zeros((nu, nv, 3), dtype=float)
    for i in range(nu):
        u = float(us[i])
        for j in range(nv):
            s = float(ss[j])
            p = A[i] * (1.0 - s) + B[i] * s
            # 靠近自由边 u→1 时往翼根凹进去成扇贝弧
            arch_s = math.sin(s * math.pi)
            pull = float(scallop) * (u ** 1.7) * arch_s
            root_p = A[0] * (1.0 - s) + B[0] * s
            p = p + (root_p - p) * pull
            # 翼膜微微鼓起有迎风弧度
            mid[i, j] = p
    # 算局部法线（朝翼面外）
    nrm = np.zeros_like(mid)
    for i in range(nu):
        i0, i1 = max(0, i - 1), min(nu - 1, i + 1)
        for j in range(nv):
            j0, j1 = max(0, j - 1), min(nv - 1, j + 1)
            du = mid[i1, j] - mid[i0, j]
            ds = mid[i, j1] - mid[i, j0]
            nrm[i, j] = unit(np.cross(du, ds))

    h = float(thick) * 0.5
    top = mid + nrm * h
    bot = mid - nrm * h
    # 顶点排列：上面 nu*nv，下面 nu*nv
    V = np.vstack([top.reshape(-1, 3), bot.reshape(-1, 3)])
    UV = np.zeros((len(V), 2), dtype=F32)
    off = nu * nv
    for i in range(nu):
        for j in range(nv):
            UV[i * nv + j] = [us[i], ss[j] * 0.5]
            UV[off + i * nv + j] = [us[i], 0.5 + ss[j] * 0.5]
    faces = []
    # 上下面
    for i in range(nu - 1):
        for j in range(nv - 1):
            a, b = i * nv + j, i * nv + j + 1
            c, d = (i + 1) * nv + j + 1, (i + 1) * nv + j
            faces.append([a, b, c, d])
            faces.append([off + a, off + d, off + c, off + b])
    # 四周厚边封口
    for j in range(nv - 1):
        faces.append([j, off + j, off + j + 1, j + 1])
        r = (nu - 1) * nv
        faces.append([r + j, r + j + 1, off + r + j + 1, off + r + j])
    for i in range(nu - 1):
        a0, a1 = i * nv, (i + 1) * nv
        faces.append([a0, a1, off + a1, off + a0])
        b0, b1 = i * nv + nv - 1, (i + 1) * nv + nv - 1
        faces.append([b0, off + b0, off + b1, b1])
    faces = _ensure_outward(V, faces)
    return V, faces, UV


def bat_wing(at=(0, 0, 0), dir=None, rot=None, size=0.46, folded=False,
             fingers=3, style='bat', skin=None, col=None, mem_skin=None,
             bone=None, bones=None, name='bat_wing.L'):
    """蝠翼 / 龙翼（+X 侧建，粗翼臂 + 拇指爪 + 指骨 + 带厚度扇贝翼膜；支持展翼与收拢）"""
    if style == 'dragon':
        sk_b = _make_skin(skin, col, lambda: Skin('#2b9682', tip('#f2c852', start=0.72, soft=0.18)))
        sk_m = mem_skin or Skin('#1f7568', tip('#48bfa8', start=0.65, soft=0.25))
    else:
        sk_b = _make_skin(skin, col, lambda: Skin('#383f52', tip('#5c6680', start=0.70, soft=0.20)))
        sk_m = mem_skin or Skin('#525b75', tip('#707c9e', start=0.68, soft=0.25))

    L = float(size)
    n_f = max(2, int(fingers))
    if folded:
        # 收拢姿势：前缘折高，指骨并拢下垂
        p_sh = np.array([0.0, 0.0, 0.0])
        p_el = np.array([L * 0.16, L * 0.14, L * 0.06])
        p_wr = np.array([L * 0.24, L * 0.06, L * 0.38])
        tips = [
            np.array([L * 0.42, L * 0.14, L * 0.10]),
            np.array([L * 0.34, L * 0.18, -L * 0.16]),
            np.array([L * 0.22, L * 0.20, -L * 0.28]),
            np.array([L * 0.10, L * 0.16, -L * 0.24]),
        ]
    else:
        p_sh = np.array([0.0, 0.0, 0.0])
        p_el = np.array([L * 0.26, L * 0.10, L * 0.12])
        p_wr = np.array([L * 0.54, L * 0.04, L * 0.42])
        tips = [
            np.array([L * 1.02, L * 0.14, L * 0.28]),
            np.array([L * 0.88, L * 0.18, -L * 0.06]),
            np.array([L * 0.58, L * 0.18, -L * 0.24]),
            np.array([L * 0.24, L * 0.14, -L * 0.20]),
        ]
    # 按 fingers 数插值指尖列表（最后一根回到身体侧下缘）
    f_tips = []
    for i in range(n_f):
        t = i / max(n_f - 1, 1)
        idx_f = t * (len(tips) - 2)
        k0 = min(int(idx_f), len(tips) - 3)
        fr = idx_f - k0
        f_tips.append(tips[k0] * (1.0 - fr) + tips[k0 + 1] * fr)
    body_edge = tips[-1]

    bone_items = []
    # 主翼臂（肩→肘→腕）
    bone_items.append(_tube_mesh([p_sh, p_el, p_wr], [L * 0.068, L * 0.056, L * 0.052], segs=7, samples=7))
    # 腕顶小拇指爪
    thumb_tip = p_wr + np.array([L * 0.05, -L * 0.06, L * 0.14])
    bone_items.append(_tube_mesh([p_wr, (p_wr + thumb_tip) * 0.5 + np.array([0, -L * 0.02, L * 0.02]), thumb_tip],
                                 [L * 0.036, L * 0.024, L * 0.008], segs=6, samples=5))

    # 每根指骨弧线（用于生成指骨管和相邻翼膜）
    finger_curves = []
    for idx, tp in enumerate(f_tips):
        mid = p_wr * 0.45 + tp * 0.55 + np.array([0.0, -L * 0.04, L * 0.06])
        cv = catmull([p_wr, mid, tp], 5)
        finger_curves.append(cv)
        r_f = L * (0.036 - 0.004 * idx)
        bone_items.append(_tube_mesh(cv, np.linspace(r_f, r_f * 0.36, len(cv)), segs=6, samples=5))
    # 身体后缘辅助曲线
    inner_cv = catmull([p_sh, (p_sh + body_edge) * 0.5 + np.array([L * 0.04, L * 0.04, -L * 0.02]), body_edge], 5)
    # 所有连续翼膜段
    mem_items = []
    all_cvs = finger_curves + [inner_cv]
    for i in range(len(all_cvs) - 1):
        mem_items.append(_wing_bay_mesh(all_cvs[i], all_cvs[i + 1], thick=L * 0.042, scallop=0.28))

    Vb, Fb, UVb = _merge_raw(bone_items)
    Vm, Fm, UVm = _merge_raw(mem_items)
    # 沿翼展 +X 归一 u，让骨骼链从肩到翼尖平滑弯折
    u_b = np.clip(Vb[:, 0] / max(float(Vb[:, 0].max()), 1e-4), 0.0, 1.0)
    u_m = np.clip(Vm[:, 0] / max(float(Vm[:, 0].max()), 1e-4), 0.0, 1.0)
    UVb[:, 0] = u_b
    UVm[:, 0] = u_m
    return [
        _wrap_part(f'{name}_frame', Vb, Fb, UVb, sk_b, at=at, dir=dir, rot=rot, bone=bone, bones=bones, u_override=u_b),
        _wrap_part(f'{name}_mem', Vm, Fm, UVm, sk_m, at=at, dir=dir, rot=rot, bone=bone, bones=bones, u_override=u_m),
    ]


def dragon_wing(at=(0, 0, 0), dir=None, rot=None, size=0.50, folded=False,
                fingers=4, skin=None, col=None, mem_skin=None,
                bone=None, bones=None, name='dragon_wing.L'):
    """龙翼（带 4 指与翡翠金配色，支持展开/收拢）"""
    return bat_wing(at=at, dir=dir, rot=rot, size=size, folded=folded, fingers=fingers,
                    style='dragon', skin=skin, col=col, mem_skin=mem_skin,
                    bone=bone, bones=bones, name=name)


def insect_wing(at=(0, 0, 0), dir=None, rot=None, size=0.34, width=0.44, veins=4,
                skin=None, col=None, vein_skin=None, bone=None, name='insect_wing.L'):
    """昆虫透明感厚膜翅（+X 侧伸展，带立体翅脉与外框；适合蜜蜂/蜻蜓/齿轮甲虫）"""
    sk_m = _make_skin(skin, col, lambda: Skin('#dff5ff', tip('#ffffff', start=0.55, soft=0.30),
                                            root('#a6d8f0', end=0.25, soft=0.20), glow=0.18))
    sk_v = vein_skin or Skin('#607a8f')
    L = float(size)
    W = L * float(width)
    # 沿 +X 伸展的胖水滴虫翅
    nu = 9
    ts = np.linspace(0.0, 1.0, nu)
    spine = np.column_stack([L * ts, L * 0.08 * (ts ** 1.4), L * 0.14 * np.sin(ts * math.pi * 0.85)])
    w_up = W * 0.44 * (np.sin(ts * math.pi) ** 0.52)
    w_dn = W * 0.56 * (np.sin(ts * math.pi) ** 0.62)
    w_up[0] = w_dn[0] = W * 0.10
    w_up[-1] = w_dn[-1] = W * 0.10
    thk = L * 0.055 * (0.45 + 0.55 * (1.0 - ts * 0.55))
    Vm, Fm, UVm = _pillow_blade(spine, w_dn, w_up, thk, segs_v=8, up=(0.0, -1.0, 0.0))

    # 立体前缘主脉 + 分叉支脉（略厚于翅膜，正背面均清晰）
    v_items = []
    vr = max(L * 0.028, 0.008)
    lead = np.column_stack([L * ts, spine[:, 1], spine[:, 2] + w_up * 0.80])
    v_items.append(_tube_mesh(lead[::2], [vr * 1.25, vr * 1.12, vr * 0.95, vr * 0.78, vr * 0.62], segs=6, samples=7))
    n_v = max(2, int(veins))
    for i in range(n_v):
        f = 0.22 + 0.60 * (i / max(n_v - 1, 1))
        idx = min(int(round(f * (nu - 1))), nu - 1)
        p0 = [L * 0.08, 0.0, 0.0] if i == 0 else lead[idx].tolist()
        p1 = [L * min(0.92, f + 0.22), spine[idx, 1], spine[idx, 2] - w_dn[idx] * (0.65 - 0.12 * i)]
        v_items.append(_tube_mesh([p0, p1], [vr * 0.92, vr * 0.62], segs=5, samples=4))
    Vv, Fv, UVv = _merge_raw(v_items)
    return [
        _wrap_part(f'{name}_mem', Vm, Fm, UVm, sk_m, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_veins', Vv, Fv, UVv, sk_v, at=at, dir=dir, rot=rot, bone=bone),
    ]


def butterfly_wing(at=(0, 0, 0), dir=None, rot=None, size=0.42, style='butterfly',
                   skin=None, col=None, bone=None, name='butterfly_wing.L'):
    """蝴蝶 / 飞蛾双瓣彩翼（+X 侧，前翅 + 后翅带可选燕尾，厚实圆边 + 默认花斑配色）"""
    L = float(size)
    if style == 'moth':
        default_sk = lambda: Skin(
            '#6bc458',
            spots('#ffe066', pts=[(L * 0.58, L * 0.02, L * 0.24, L * 0.11)], both=False, ring='#4d3626', ring_w=L * 0.02),
            tip('#4c382a', start=0.84, soft=0.05),
            root('#458f3a', end=0.18, soft=0.12),
        )
    else:
        default_sk = lambda: Skin(
            '#7a5cf0',
            spots('#ffd954', pts=[(L * 0.62, L * 0.02, L * 0.26, L * 0.11),
                                  (L * 0.46, L * 0.02, -L * 0.22, L * 0.08)], both=False,
                  ring='#32225e', ring_w=L * 0.018),
            tip('#32225e', start=0.85, soft=0.05),
            root('#583dc2', end=0.16, soft=0.12),
        )
    sk = _make_skin(skin, col, default_sk)

    # 前翅与后翅用 Catmull-Rom 闭合平滑圆润轮廓（照叶蛾/夜蛾原画柔美线条）
    fore_ctrl = np.array([
        [0.02, 0.02], [0.22, 0.30], [0.58, 0.54], [0.92, 0.58], [1.00, 0.40],
        [0.88, 0.16], [0.64, 0.00], [0.30, -0.04],
    ], dtype=float) * L
    if style == 'moth':
        hind_ctrl = np.array([
            [0.02, -0.02], [0.38, -0.02], [0.70, -0.14], [0.72, -0.34],
            [0.58, -0.60], [0.46, -0.56], [0.36, -0.38], [0.14, -0.34],
        ], dtype=float) * L
    else:
        hind_ctrl = np.array([
            [0.02, -0.02], [0.40, -0.02], [0.70, -0.16], [0.66, -0.40],
            [0.42, -0.52], [0.16, -0.40],
        ], dtype=float) * L

    def _smooth_loop(P, n_out=18):
        Q = np.vstack([P[-1], P, P[0], P[1]])
        pts_s = []
        m = len(P)
        for k in range(n_out):
            s = (k / n_out) * m
            i = int(s); t = s - i
            a, b, c, d = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]
            pts_s.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        return np.asarray(pts_s, dtype=float)

    items = []
    for ctrl, y_off in ((fore_ctrl, 0.0), (hind_ctrl, L * 0.022)):
        poly = _smooth_loop(ctrl, n_out=18)
        V2, F2, UV2 = _extrude_poly(poly, thick=L * 0.072, bevel=L * 0.024, dome=L * 0.020,
                                    inset_mode='radial', u_axis='radial')
        V3 = np.column_stack([V2[:, 0], -V2[:, 2] + y_off + V2[:, 0] * 0.20, V2[:, 1]])
        UV2[:, 0] = np.clip(V2[:, 0] / max(L, 1e-4), 0.0, 1.0)
        items.append((V3, F2, UV2))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


def moth_wing(at=(0, 0, 0), dir=None, rot=None, size=0.42,
              skin=None, col=None, bone=None, name='moth_wing.L'):
    """飞蛾双瓣叶翅（带燕尾角，butterfly_wing(style='moth') 快捷版）"""
    return butterfly_wing(at=at, dir=dir, rot=rot, size=size, style='moth',
                          skin=skin, col=col, bone=bone, name=name)


def beetle_cover(at=(0, 0, 0), dir=None, rot=None, size=0.34, width=0.58, thick=0.06,
                 skin=None, col=None, bone=None, name='beetle_cover.L'):
    """甲虫单侧硬鞘翅（+X 侧拱壳，带圆润外缘，左右配对合拢或微张）"""
    sk = _make_skin(skin, col, lambda: Skin('#d94448', spots('#2c2426', pts=[(size * 0.14, size * 0.14, size * 0.45, size * 0.075),
                                                                             (size * 0.12, size * 0.12, size * 0.72, size * 0.06)], both=False),
                                            root('#a32a30', end=0.16, soft=0.10)))
    L = float(size)
    W = L * float(width)
    # 弯成穹顶的厚壳片（内直外圆）
    nu, nv = 9, 6
    us = np.linspace(0.0, 1.0, nu)
    ss = np.linspace(0.0, 1.0, nv)
    mid = np.zeros((nu, nv, 3), dtype=float)
    for i, u in enumerate(us):
        # 轮廓宽：前端直切，中段圆胖，尾端圆收
        w_u = W * (math.sin(u * math.pi) ** 0.55 + 0.18 * (1.0 - u))
        if i == nu - 1:
            w_u = W * 0.08
        for j, s in enumerate(ss):
            ang = s * math.pi * 0.52
            x = w_u * math.sin(ang)
            y = L * 0.24 * math.sin(u * math.pi) * math.cos(ang * 0.9)
            z = L * u
            mid[i, j] = [x, y, z]
    # 借 _wing_bay_mesh 逻辑做成双面厚壳
    nrm = np.zeros_like(mid)
    for i in range(nu):
        i0, i1 = max(0, i - 1), min(nu - 1, i + 1)
        for j in range(nv):
            j0, j1 = max(0, j - 1), min(nv - 1, j + 1)
            nrm[i, j] = unit(np.cross(mid[i1, j] - mid[i0, j], mid[i, j1] - mid[i, j0]))
    h = float(thick) * 0.5
    V = np.vstack([(mid + nrm * h).reshape(-1, 3), (mid - nrm * h).reshape(-1, 3)])
    UV = np.zeros((len(V), 2), dtype=F32)
    off = nu * nv
    for i in range(nu):
        for j in range(nv):
            UV[i * nv + j] = [us[i], ss[j] * 0.5]
            UV[off + i * nv + j] = [us[i], 0.5 + ss[j] * 0.5]
    faces = []
    for i in range(nu - 1):
        for j in range(nv - 1):
            a, b, c, d = i * nv + j, i * nv + j + 1, (i + 1) * nv + j + 1, (i + 1) * nv + j
            faces.append([a, b, c, d])
            faces.append([off + a, off + d, off + c, off + b])
    for j in range(nv - 1):
        faces.append([j, off + j, off + j + 1, j + 1])
        r = (nu - 1) * nv
        faces.append([r + j, r + j + 1, off + r + j + 1, off + r + j])
    for i in range(nu - 1):
        a0, a1 = i * nv, (i + 1) * nv
        faces.append([a0, a1, off + a1, off + a0])
        b0, b1 = i * nv + nv - 1, (i + 1) * nv + nv - 1
        faces.append([b0, off + b0, off + b1, b1])
    faces = _ensure_outward(V, faces)
    return _wrap_part(name, V, faces, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


# ==============================================================================
# 5. 角、鹿角、水晶、背刺与背甲（horn / ram_horn / unicorn_horn / antler /
#                                crystal_cluster / ice_cluster / back_spikes / back_plates）
# ==============================================================================

def horn(at=(0, 0, 0), dir=None, rot=None, size=0.22, r=0.052, style='curved',
         curl=0.45, ridges=0, skin=None, col=None, bone=None, bones=None, name='horn'):
    """兽角（style='straight' 直角 / 'curved' 弯角 / 'ram' 盘羊螺旋纹角 / 'unicorn' 独角兽拧麻花角）"""
    if style == 'ram':
        return ram_horn(at=at, dir=dir, rot=rot, size=size, r=r, curl=max(curl, 0.85),
                        ridges=ridges or 11, skin=skin, col=col, bone=bone, name=name)
    if style == 'unicorn':
        return unicorn_horn(at=at, dir=dir, rot=rot, size=size, r=r,
                            skin=skin, col=col, bone=bone, name=name)
    sk = _make_skin(skin, col, lambda: Skin('#ede0c4', tip('#5c4636', start=0.58, soft=0.22),
                                            root('#b59f7e', end=0.18, soft=0.14)))
    L = float(size)
    r0 = float(r)
    if style == 'straight':
        pts = [[0, 0, 0], [0, 0, L * 0.5], [0, 0, L]]
        radii = [r0, r0 * 0.58, r0 * 0.16]
    else:
        c = float(curl)
        pts = [
            [0.0, 0.0, 0.0],
            [0.0, L * 0.10 * c, L * 0.36],
            [0.0, L * 0.34 * c, L * 0.72],
            [0.0, L * 0.22 * c, L * 1.00],
        ]
        radii = [r0, r0 * 0.74, r0 * 0.42, r0 * 0.14]
    rdg = (0.08, int(ridges)) if ridges and int(ridges) > 0 else None
    V, F, UV = _tube_mesh(pts, radii, segs=8, samples=9, ridge=rdg, round_cap=0.65)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones)


def ram_horn(at=(0, 0, 0), dir=None, rot=None, size=0.26, r=0.068, curl=1.05,
             ridges=12, skin=None, col=None, bone=None, name='ram_horn.L'):
    """盘羊螺旋角（+X 侧绕耳后前卷 1 圈以上，带立体横棱与深色纹）"""
    sk = _make_skin(skin, col, lambda: Skin('#9e7856',
                                            stripes('#6b4c33', by='u', count=max(6, int(ridges)), width=0.34, soft=0.012),
                                            tip('#593d28', start=0.80, soft=0.14)))
    L = float(size)
    r0 = float(r)
    n_p = 15
    ts = np.linspace(0.0, 1.0, n_p)
    # 在 Y-Z 平面向后下前画螺旋，同时沿 +X 逐渐外扩避开头颊（卷羊怪风格）
    ang = ts * math.pi * (1.55 + 0.55 * float(curl))
    rad_sp = L * (0.42 - 0.16 * ts)
    pts = np.column_stack([
        L * (0.14 + 0.36 * (ts ** 0.78)),
        rad_sp * np.sin(ang) + L * 0.14,
        rad_sp * (np.cos(ang) - 0.35) + L * 0.16,
    ])
    pts -= pts[0]  # 根部对齐原点
    radii = r0 * ((1.0 - 0.78 * ts) ** 0.85)
    V, F, UV = _tube_mesh(pts, radii, segs=10, samples=22,
                          ridge=(0.11, max(6, int(ridges))), round_cap=0.6)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


def unicorn_horn(at=(0, 0, 0), dir=None, rot=None, size=0.28, r=0.052, twists=3.2,
                 skin=None, col=None, bone=None, name='unicorn_horn'):
    """独角兽螺旋拧纹角（清脆三棱麻花拧上去，根圆尖俏带金晕）"""
    sk = _make_skin(skin, col, lambda: Skin('#fff2cc',
                                            stripes('#e3b852', by='u', count=7, width=0.22, soft=0.025),
                                            tip('#ffe070', start=0.68, soft=0.22), glow=0.12))
    L = float(size)
    r0 = float(r)
    nu = 20
    segs = 15
    ts = np.linspace(0.0, 1.0, nu)
    th = np.linspace(0.0, 2.0 * math.pi, segs, endpoint=False)
    rings = []
    for i, t in enumerate(ts):
        rr = r0 * (1.0 - 0.86 * (t ** 0.90))
        tw = float(twists) * 2.0 * math.pi * t
        # 根部渐入、中段清晰的三道麻花螺旋槽
        env = math.sin(min(1.0, t * 4.0) * math.pi * 0.5) * (1.0 - 0.45 * t)
        flute = 1.0 + 0.17 * env * np.cos(3.0 * th - tw)
        rings.append(np.column_stack([rr * flute * np.cos(th), rr * flute * np.sin(th), np.full(segs, L * t)]))
    V, F, UV = _sweep_rings(np.asarray(rings, dtype=float), cap0=True, cap1=True, u_vals=ts)
    V[-1, 2] = L * 1.04
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


def antler(at=(0, 0, 0), dir=None, rot=None, size=0.34, r=0.036, branches=3,
           seed=1, skin=None, col=None, bone=None, name='antler.L'):
    """分叉鹿角（+X 侧略外撇的主枝 + 2–4 根光滑圆头分叉枝）"""
    sk = _make_skin(skin, col, lambda: Skin('#8f6440', tip('#d6b48c', start=0.68, soft=0.22),
                                            root('#5e3f26', end=0.20, soft=0.14)))
    L = float(size)
    r0 = float(r)
    main = np.array([
        [0.0, 0.0, 0.0],
        [L * 0.18, L * 0.06, L * 0.34],
        [L * 0.36, L * 0.12, L * 0.68],
        [L * 0.42, L * 0.02, L * 1.00],
    ], dtype=float)
    items = [_tube_mesh(main, [r0, r0 * 0.80, r0 * 0.62, r0 * 0.36], segs=8, samples=10)]
    C = catmull(main, 16)
    n_b = max(1, int(branches))
    rng = np.random.default_rng(int(seed))
    tine_specs = [
        (0.28, [-0.15, -0.85, 0.50], 0.44),
        (0.54, [0.45, -0.35, 0.82], 0.48),
        (0.74, [-0.30, 0.35, 0.88], 0.36),
        (0.42, [0.60, 0.35, 0.72], 0.34),
    ]
    for i in range(n_b):
        u_s, d_vec, len_f = tine_specs[i % len(tine_specs)]
        idx = min(int(round(u_s * (len(C) - 1))), len(C) - 1)
        p0 = C[idx]
        dv = unit(np.asarray(d_vec, float) + rng.uniform(-0.08, 0.08, 3))
        tl = L * len_f
        p1 = p0 + dv * (tl * 0.55) + np.array([0.0, 0.0, tl * 0.12])
        p2 = p0 + dv * tl + np.array([0.0, 0.0, tl * 0.24])
        rb = r0 * (0.68 - 0.08 * i)
        Vt, Ft, UVt = _tube_mesh([p0, p1, p2], [rb, rb * 0.72, rb * 0.38], segs=7, samples=6)
        UVt[:, 0] = np.clip(u_s + UVt[:, 0] * (1.0 - u_s), 0.0, 1.0)
        items.append((Vt, Ft, UVt))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


def _crystal_prism(height=0.24, r=0.055, sides=6, tip_frac=0.30):
    """单根六棱/五棱尖水晶柱（配合 sharp=28 棱面利落）"""
    h = float(height)
    r0 = float(r)
    h_sh = h * (1.0 - float(tip_frac))
    rz = [(0.0, 0.0), (r0 * 0.92, 0.0), (r0, h_sh * 0.35), (r0 * 0.90, h_sh), (0.0, h)]
    return _lathe_mesh(rz, segs=max(5, int(sides)), cap0=True, cap1=True)


def crystal_cluster(at=(0, 0, 0), dir=None, rot=None, size=0.28, count=5, style='crystal',
                    seed=1, skin=None, col=None, glow=0.35, bone=None, name='crystal_cluster'):
    """多棱水晶簇 / 冰晶簇（sharp=28 保留利落切面，带柔和发光与高亮尖）"""
    if style == 'ice':
        default_sk = lambda: Skin('#72d8ff', tip('#e8fbff', start=0.52, soft=0.24),
                                  root('#3694cc', end=0.22, soft=0.14), glow=glow)
    else:
        default_sk = lambda: Skin('#b56bff', tip('#f2d6ff', start=0.55, soft=0.24),
                                  root('#6934ad', end=0.22, soft=0.14), glow=glow)
    sk = _make_skin(skin, col, default_sk)
    L = float(size)
    rng = np.random.default_rng(int(seed))
    items = []
    # 主晶柱居中微斜，副晶柱向四周舒展放射（Rx(-tilt) 对齐 (-sin a, cos a) 外倾）
    Vc, Fc, UVc = _crystal_prism(L, L * 0.22, sides=6, tip_frac=0.30)
    items.append((_xform_raw(Vc, R=_rot_mat((rng.uniform(-5, 5), rng.uniform(-5, 5), rng.uniform(0, 60)))), Fc, UVc))
    n_sub = max(0, int(count) - 1)
    for i in range(n_sub):
        a = 2.0 * math.pi * i / max(n_sub, 1) + rng.uniform(-0.22, 0.22)
        h_i = L * rng.uniform(0.54, 0.78)
        r_i = L * rng.uniform(0.14, 0.19)
        Vi, Fi, UVi = _crystal_prism(h_i, r_i, sides=5 if i % 2 else 6, tip_frac=0.32)
        tilt = rng.uniform(26.0, 46.0)
        Ri = _rot_mat((0.0, 0.0, math.degrees(a))) @ _rot_mat((-tilt, 0.0, rng.uniform(0, 60)))
        off = np.array([-math.sin(a) * L * 0.12, math.cos(a) * L * 0.12, -L * 0.02])
        items.append((_xform_raw(Vi, R=Ri, t=off), Fi, UVi))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, sharp=28.0, glow=glow)


def ice_cluster(at=(0, 0, 0), dir=None, rot=None, size=0.28, count=5, seed=1,
                skin=None, col=None, glow=0.35, bone=None, name='ice_cluster'):
    """寒冰晶簇（crystal_cluster(style='ice') 快捷版）"""
    return crystal_cluster(at=at, dir=dir, rot=rot, size=size, count=count, style='ice',
                           seed=seed, skin=skin, col=col, glow=glow, bone=bone, name=name)


def back_spikes(pts=None, count=6, size=0.12, taper=0.55, sweep=0.28,
                up=(0.0, 0.0, 1.0), skin=None, col=None, bone=None, bones=None, name='back_spikes'):
    """沿背脊曲线排成一列的胖厚背刺（中间高、两头渐小，自动绑骨骼链）"""
    sk = _make_skin(skin, col, lambda: Skin('#f0c854', tip('#fff0a8', start=0.62, soft=0.20),
                                            root('#b57f24', end=0.24, soft=0.16)))
    if pts is None:
        pts = [[0.0, -0.22, 0.06], [0.0, 0.0, 0.14], [0.0, 0.24, 0.10], [0.0, 0.44, 0.0]]
    C = catmull(pts, max(20, int(count) * 4))
    T, N, B = frames(C, up=up)
    n_s = max(2, int(count))
    items = []
    u_chain = []
    for i in range(n_s):
        u = 0.06 + 0.88 * (i / max(n_s - 1, 1))
        idx = min(int(round(u * (len(C) - 1))), len(C) - 1)
        sc = (1.0 - float(taper)) + float(taper) * math.sin(u * math.pi)
        h = float(size) * sc
        r = h * 0.42
        sp_pts = [[0, 0, -h * 0.15], [0, h * float(sweep) * 0.45, h * 0.48], [0, h * float(sweep), h]]
        Vs, Fs, UVs = _tube_mesh(sp_pts, [r, r * 0.62, r * 0.18], ry=[r * 0.72, r * 0.46, r * 0.15],
                                 segs=8, samples=6, round_cap=0.55)
        # 法向朝外、略向后倾（+T 方向）
        R_loc = np.column_stack([B[idx], T[idx], N[idx]])
        Vs = _xform_raw(Vs, R=R_loc, t=C[idx])
        items.append((Vs, Fs, UVs))
        u_chain.append(np.full(len(Vs), u, dtype=F32))
    V, F, UV = _merge_raw(items)
    u_all = np.concatenate(u_chain)
    return _wrap_part(name, V, F, UV, sk, bone=bone, bones=bones, u_override=u_all)


def back_plates(pts=None, count=5, size=0.14, thick=0.045, shape='hex',
                up=(0.0, 0.0, 1.0), skin=None, col=None, bone=None, bones=None, name='back_plates'):
    """沿背脊曲线排列的厚实倒角背甲板（shape='hex' / 'diamond'）"""
    sk = _make_skin(skin, col, lambda: Skin('#588c66', tip('#8ec492', start=0.60, soft=0.22),
                                            root('#386144', end=0.25, soft=0.16)))
    if pts is None:
        pts = [[0.0, -0.22, 0.06], [0.0, 0.0, 0.14], [0.0, 0.24, 0.10], [0.0, 0.44, 0.0]]
    C = catmull(pts, max(20, int(count) * 4))
    T, N, B = frames(C, up=up)
    n_p = max(2, int(count))
    if shape == 'diamond':
        base_poly = np.array([[0.0, -0.42], [0.46, 0.05], [0.0, 0.58], [-0.46, 0.05]], dtype=float)
    else:
        base_poly = np.array([[-0.28, -0.42], [0.28, -0.42], [0.48, 0.05],
                              [0.24, 0.55], [-0.24, 0.55], [-0.48, 0.05]], dtype=float)
    items, u_chain = [], []
    for i in range(n_p):
        u = 0.08 + 0.84 * (i / max(n_p - 1, 1))
        idx = min(int(round(u * (len(C) - 1))), len(C) - 1)
        sc = 0.60 + 0.40 * math.sin(u * math.pi)
        sz = float(size) * sc
        Vp, Fp, UVp = _extrude_poly(base_poly * sz, thick=float(thick) * sc,
                                    bevel=float(thick) * sc * 0.30, dome=float(thick) * sc * 0.18, u_axis='y')
        # 2D (x=前后, y=高, z=左右厚) → 沿背脊竖立（纵排剑龙板）
        V3 = np.column_stack([Vp[:, 2], Vp[:, 0], Vp[:, 1] + sz * 0.26])
        R_loc = np.column_stack([B[idx], T[idx], N[idx]])
        V3 = _xform_raw(V3, R=R_loc, t=C[idx])
        items.append((V3, Fp, UVp))
        u_chain.append(np.full(len(V3), u, dtype=F32))
    V, F, UV = _merge_raw(items)
    u_all = np.concatenate(u_chain)
    return _wrap_part(name, V, F, UV, sk, bone=bone, bones=bones, sharp=30.0, u_override=u_all)


# ==============================================================================
# 6. 爪、脚趾、肉垫脚掌、蹄、鸟爪、蟹钳、触手、喙、胡须
# ==============================================================================

def claw(at=(0, 0, 0), dir=(0, -1, -0.35), rot=None, size=0.10, r=0.026, curl=0.45,
         skin=None, col=None, bone=None, name='claw'):
    """单枚圆润弧形尖爪"""
    sk = _make_skin(skin, col, lambda: Skin('#f5eedc', tip('#d6c6a8', start=0.65, soft=0.25)))
    L = float(size)
    r0 = float(r)
    pts = [[0, 0, 0], [0, -L * 0.18 * curl, L * 0.45], [0, -L * 0.48 * curl, L * 0.85],
           [0, -L * 0.62 * curl, L]]
    V, F, UV = _tube_mesh(pts, [r0, r0 * 0.72, r0 * 0.38, r0 * 0.12], segs=8, samples=8, round_cap=0.55)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


def toes(at=(0, 0, 0), dir=None, rot=None, size=0.14, count=3, claws=True,
         skin=None, col=None, claw_skin=None, bone=None, name='toes'):
    """一排圆胖脚趾（可选每趾配小白爪）"""
    sk = _make_skin(skin, col, lambda: Skin('#e89454', tip('#f7b880', start=0.65, soft=0.22)))
    L = float(size)
    n_t = max(2, int(count))
    t_items, c_items = [], []
    for i in range(n_t):
        f = (i / (n_t - 1)) * 2.0 - 1.0
        ang = f * 0.42
        l_i = L * (1.0 - 0.12 * f * f)
        r_i = L * 0.24
        px = f * L * 0.42
        p0 = [px * 0.55, 0.0, r_i * 0.85]
        p1 = [px * 0.85 + math.sin(ang) * l_i * 0.4, -l_i * 0.45, r_i * 0.80]
        p2 = [px + math.sin(ang) * l_i * 0.7, -l_i * 0.82, r_i * 0.68]
        t_items.append(_tube_mesh([p0, p1, p2], [r_i * 0.95, r_i * 0.92, r_i * 0.82], segs=8, samples=6))
        if claws:
            cp0 = p2
            cp1 = [p2[0] + math.sin(ang) * L * 0.22, p2[1] - L * 0.28, r_i * 0.42]
            c_items.append(_tube_mesh([cp0, cp1], [r_i * 0.44, r_i * 0.14], segs=6, samples=4))
    Vt, Ft, UVt = _merge_raw(t_items)
    parts = [_wrap_part(f'{name}_digits', Vt, Ft, UVt, sk, at=at, dir=dir, rot=rot, bone=bone)]
    if claws and c_items:
        sk_c = claw_skin or Skin('#f7f0e0', tip('#d8c8ae', start=0.7))
        Vc, Fc, UVc = _merge_raw(c_items)
        parts.append(_wrap_part(f'{name}_claws', Vc, Fc, UVc, sk_c, at=at, dir=dir, rot=rot, bone=bone))
    return parts if len(parts) > 1 else parts[0]


def paw(at=(0, 0, 0), dir=None, rot=None, size=0.18, toe_count=3, claws=False,
        pads=True, skin=None, col=None, pad_skin=None, bone=None, name='paw'):
    """软萌肉垫爪掌（圆掌 + 3–4 胖脚趾 + 底面粉肉垫 + 可选小爪）"""
    sk = _make_skin(skin, col, lambda: Skin('#f09d58', tip('#ffbe85', start=0.62, soft=0.25)))
    L = float(size)
    # 主掌（底面压在 z=0 附近，掌心朝下，趾朝 -Y 前方）
    items = [_sphere_mesh((0.0, L * 0.04, L * 0.26), L * 0.36, rings=7, segs=12, sx=1.18, sy=1.08, sz=0.72)]
    p_items = []
    if pads:
        p_items.append(_sphere_mesh((0.0, L * 0.02, L * 0.05), L * 0.22, rings=6, segs=10, sx=1.15, sy=0.95, sz=0.38))
    n_t = max(2, int(toe_count))
    c_items = []
    for i in range(n_t):
        f = (i / (n_t - 1)) * 2.0 - 1.0
        tx = f * L * 0.34
        ty = -L * (0.30 - 0.06 * f * f)
        r_t = L * 0.165
        items.append(_sphere_mesh((tx, ty, r_t * 1.15), r_t, rings=6, segs=10, sx=0.88, sy=1.28, sz=0.88))
        if pads:
            p_items.append(_sphere_mesh((tx, ty - L * 0.02, L * 0.04), r_t * 0.56, rings=5, segs=8, sx=0.9, sy=1.15, sz=0.38))
        if claws:
            c_items.append(_tube_mesh([[tx, ty - r_t * 0.85, r_t * 1.10],
                                       [tx, ty - r_t * 1.75, r_t * 0.65]], [r_t * 0.36, r_t * 0.10], segs=6, samples=4))
    V, F, UV = _merge_raw(items)
    out = [_wrap_part(f'{name}_base', V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)]
    if pads and p_items:
        sk_p = pad_skin or Skin('#f598a8', tip('#ffbfd0', start=0.6))
        Vp, Fp, UVp = _merge_raw(p_items)
        out.append(_wrap_part(f'{name}_pads', Vp, Fp, UVp, sk_p, at=at, dir=dir, rot=rot, bone=bone))
    if claws and c_items:
        Vc, Fc, UVc = _merge_raw(c_items)
        out.append(_wrap_part(f'{name}_claws', Vc, Fc, UVc, Skin('#f7f0df'), at=at, dir=dir, rot=rot, bone=bone))
    return out if len(out) > 1 else out[0]


def hoof(at=(0, 0, 0), dir=None, rot=None, size=0.14, cloven=True,
         skin=None, col=None, bone=None, name='hoof'):
    """厚实倒角蹄子（cloven=True 偶蹄中间微裂，cloven=False 整圆马蹄）"""
    sk = _make_skin(skin, col, lambda: Skin('#5e4638', root('#856854', end=0.30, soft=0.16)))
    L = float(size)
    if cloven:
        items = []
        for sgn in (1.0, -1.0):
            rz = [(0.0, 0.0), (L * 0.32, 0.0), (L * 0.36, L * 0.14),
                  (L * 0.30, L * 0.65), (L * 0.24, L * 0.78), (0.0, L * 0.80)]
            Vh, Fh, UVh = _lathe_mesh(rz, segs=10, sx=0.72, sy=1.18)
            Vh = _xform_raw(Vh, t=(sgn * L * 0.18, -L * 0.04, 0.0))
            items.append((Vh, Fh, UVh))
        V, F, UV = _merge_raw(items)
    else:
        rz = [(0.0, 0.0), (L * 0.44, 0.0), (L * 0.48, L * 0.14),
              (L * 0.40, L * 0.68), (L * 0.34, L * 0.80), (0.0, L * 0.82)]
        V, F, UV = _lathe_mesh(rz, segs=12, sx=0.95, sy=1.08)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, sharp=38.0)


def bird_foot(at=(0, 0, 0), dir=None, rot=None, size=0.18,
              skin=None, col=None, claw_skin=None, bone=None, name='bird_foot'):
    """鸟爪（三前趾一后趾 + 弧形小尖爪，踩平 z=0）"""
    sk = _make_skin(skin, col, lambda: Skin('#e8a23c', root('#c77d24', end=0.25, soft=0.16)))
    sk_c = claw_skin or Skin('#4d3c32', tip('#2e221c', start=0.6))
    L = float(size)
    r_a = L * 0.13
    t_items = [_tube_mesh([[0, 0, L * 0.36], [0, 0, L * 0.12]], [r_a * 0.88, r_a], segs=8, samples=4)]
    c_items = []
    # 三前趾（朝 -Y）+ 一后趾（朝 +Y）
    specs = [(-0.48, 0.85, -1.0), (0.0, 1.0, -1.0), (0.48, 0.85, -1.0), (0.0, 0.60, 1.0)]
    for ang, lf, fwd in specs:
        tl = L * 0.68 * lf
        rt = L * 0.11
        dx, dy = math.sin(ang) * tl, fwd * math.cos(ang) * tl
        p0 = [0.0, 0.0, rt * 1.05]
        p1 = [dx * 0.55, dy * 0.55, rt * 1.05]
        p2 = [dx, dy, rt * 0.90]
        t_items.append(_tube_mesh([p0, p1, p2], [rt * 1.05, rt * 0.95, rt * 0.78], segs=7, samples=6))
        # 弯曲小爪
        c_end = [dx * 1.32, dy * 1.32, rt * 0.28]
        c_items.append(_tube_mesh([p2, [(p2[0] + c_end[0]) * 0.5, (p2[1] + c_end[1]) * 0.5, rt * 0.78], c_end],
                                  [rt * 0.55, rt * 0.34, rt * 0.10], segs=6, samples=5))
    Vt, Ft, UVt = _merge_raw(t_items)
    Vc, Fc, UVc = _merge_raw(c_items)
    return [
        _wrap_part(f'{name}_toes', Vt, Ft, UVt, sk, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_claws', Vc, Fc, UVc, sk_c, at=at, dir=dir, rot=rot, bone=bone),
    ]


def pincer(at=(0, 0, 0), dir=None, rot=None, size=0.26, open_ang=24.0,
           skin=None, col=None, bone=None, name='pincer.L'):
    """厚实大蟹钳（粗圆掌 + 上主钳弯钩 + 下动指，张开可爱 C 形口）"""
    sk = _make_skin(skin, col, lambda: Skin('#e85642', tip('#ff9470', start=0.65, soft=0.22),
                                            root('#b53226', end=0.24, soft=0.16)))
    L = float(size)
    # 腕节与胖圆掌部
    items = [
        _tube_mesh([[0, 0, 0], [0, 0, L * 0.24]], [L * 0.13, L * 0.18], segs=9, samples=4),
        _sphere_mesh((0.0, 0.0, L * 0.42), L * 0.25, rings=7, segs=12, sx=1.08, sy=0.88, sz=1.18),
    ]
    oa = math.radians(float(open_ang))
    # 上钳大弯指
    up_pts = [
        [-L * 0.14, 0.0, L * 0.52],
        [-L * 0.26, 0.0, L * 0.78],
        [-L * 0.10, 0.0, L * 0.98],
        [L * 0.08, 0.0, L * 0.96],
    ]
    items.append(_tube_mesh(up_pts, [L * 0.14, L * 0.12, L * 0.085, L * 0.036],
                            ry=[L * 0.11, L * 0.095, L * 0.070, L * 0.032], segs=8, samples=10))
    # 下动指（绕掌前张开）
    lo_pts = [
        [L * 0.14, 0.0, L * 0.48],
        [L * (0.22 + 0.12 * math.sin(oa)), 0.0, L * 0.70],
        [L * (0.14 + 0.16 * math.sin(oa)), 0.0, L * 0.86],
        [L * (0.04 + 0.12 * math.sin(oa)), 0.0, L * 0.88],
    ]
    items.append(_tube_mesh(lo_pts, [L * 0.10, L * 0.088, L * 0.065, L * 0.030],
                            ry=[L * 0.09, L * 0.076, L * 0.056, L * 0.026], segs=8, samples=9))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


def tentacle(at=(0, 0, 0), dir=None, rot=None, size=0.42, r=0.058, curl=0.65,
             suckers=6, skin=None, col=None, sucker_skin=None,
             bone=None, bones=None, name='tentacle'):
    """卷曲触手（渐细软管 + 内侧双排圆杯吸盘，支持骨骼链）"""
    sk = _make_skin(skin, col, lambda: Skin('#7c52bd', tip('#b085f5', start=0.68, soft=0.22),
                                            root('#52328a', end=0.20, soft=0.14)))
    sk_s = sucker_skin or Skin('#f7c6db', tip('#ffe6f0', start=0.6))
    L = float(size)
    r0 = float(r)
    n_p = 10
    ts = np.linspace(0.0, 1.0, n_p)
    c = float(curl)
    # 末端向上卷起可爱问号勾
    pts = np.column_stack([
        L * 0.08 * np.sin(ts * math.pi * 1.4),
        -L * 0.35 * c * (ts ** 1.65) + L * 0.22 * c * np.sin(ts * math.pi * 1.8) * ts,
        L * (ts - 0.28 * c * (ts ** 2.6)),
    ])
    radii = r0 * (1.0 - 0.78 * (ts ** 0.9))
    Vt, Ft, UVt = _tube_mesh(pts, radii, segs=10, samples=18, round_cap=0.65)

    parts = [_wrap_part(f'{name}_body', Vt, Ft, UVt, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones)]
    if suckers and int(suckers) > 0:
        C = catmull(pts, 28)
        T, N, B = frames(C, up=(0.0, -1.0, 0.0))
        n_sk = int(suckers)
        s_items, u_s = [], []
        for i in range(n_sk):
            u = 0.14 + 0.72 * (i / max(n_sk - 1, 1))
            idx = min(int(round(u * (len(C) - 1))), len(C) - 1)
            r_loc = r0 * (1.0 - 0.78 * (u ** 0.9))
            sr = max(r_loc * 0.38, 0.008)
            for sgn in (-1.0, 1.0):
                pos = C[idx] + N[idx] * (r_loc * 0.85) + B[idx] * (sgn * r_loc * 0.42)
                rz = [(0.0, 0.0), (sr * 0.75, 0.0), (sr, sr * 0.55), (sr * 0.60, sr * 0.70), (0.0, sr * 0.30)]
                Vs, Fs, UVs = _lathe_mesh(rz, segs=8)
                Vs = _xform_raw(Vs, R=_dir_mat(unit(N[idx] * 0.85 + B[idx] * (sgn * 0.45))), t=pos)
                s_items.append((Vs, Fs, UVs))
                u_s.append(np.full(len(Vs), u, dtype=F32))
        Vs, Fs, UVs = _merge_raw(s_items)
        parts.append(_wrap_part(f'{name}_suckers', Vs, Fs, UVs, sk_s, at=at, dir=dir, rot=rot,
                                bone=bone, bones=bones, u_override=np.concatenate(u_s)))
    return parts if len(parts) > 1 else parts[0]


def beak(at=(0, 0, 0), dir=(0, -1, 0), rot=None, size=0.14, style='songbird',
         skin=None, col=None, bone='head', name='beak'):
    """鸟喙（style='songbird' 短圆小嘴 / 'hooked' 猛禽钩喙 / 'duck' 扁圆鸭嘴）"""
    sk = _make_skin(skin, col, lambda: Skin('#f5b233', tip('#ffd966', start=0.65, soft=0.20),
                                            root('#c77b1a', end=0.22, soft=0.15)))
    L = float(size)
    if style == 'hooked':
        up_pts = [[0, 0, 0], [0, L * 0.08, L * 0.45], [0, -L * 0.04, L * 0.82], [0, -L * 0.28, L * 0.96]]
        V1, F1, UV1 = _tube_mesh(up_pts, [L * 0.34, L * 0.28, L * 0.16, L * 0.05],
                                 ry=[L * 0.32, L * 0.26, L * 0.14, L * 0.04], segs=9, samples=9)
        lo_pts = [[0, -L * 0.12, 0], [0, -L * 0.14, L * 0.45], [0, -L * 0.10, L * 0.64]]
        V2, F2, UV2 = _tube_mesh(lo_pts, [L * 0.24, L * 0.18, L * 0.08],
                                 ry=[L * 0.16, L * 0.12, L * 0.06], segs=8, samples=6)
        V, F, UV = _merge_raw([(V1, F1, UV1), (V2, F2, UV2)])
    elif style == 'duck':
        pts = [[0, 0, 0], [0, -L * 0.02, L * 0.50], [0, 0.0, L]]
        # up=(1,0,0) 保证宽轴沿局部 ±X、扁厚轴沿局部 ±Y（转到 -Y 前朝向后为宽扁鸭嘴）
        V, F, UV = _tube_mesh(pts, [L * 0.50, L * 0.56, L * 0.42],
                              ry=[L * 0.18, L * 0.15, L * 0.09], segs=12, samples=7, up=(1.0, 0.0, 0.0))
    else:
        pts = [[0, 0, 0], [0, -L * 0.02, L * 0.52], [0, -L * 0.06, L]]
        V, F, UV = _tube_mesh(pts, [L * 0.36, L * 0.24, L * 0.06],
                              ry=[L * 0.30, L * 0.20, L * 0.05], segs=10, samples=7)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


def whiskers(at=(0, 0, 0), dir=None, rot=None, size=0.16, count=3, spread=22.0,
             curl=0.18, skin=None, col=None, bone='head', name='whiskers.L'):
    """单侧猫/鼠胡须（+X 侧，2–3 根有一定粗度的实体须，100px 清晰不发虚）"""
    sk = _make_skin(skin, col, lambda: Skin('#423836'))
    L = float(size)
    n_w = max(2, int(count))
    items = []
    for i in range(n_w):
        f = (i / (n_w - 1)) * 2.0 - 1.0
        ang = math.radians(f * float(spread))
        wl = L * (1.0 - 0.12 * abs(f))
        pts = [
            [0.0, 0.0, f * L * 0.08],
            [wl * 0.52 * math.cos(ang), -wl * 0.06, f * L * 0.08 + wl * 0.52 * math.sin(ang)],
            [wl * math.cos(ang), -wl * 0.02, f * L * 0.08 + wl * math.sin(ang) - wl * float(curl) * 0.32],
        ]
        items.append(_tube_mesh(pts, [L * 0.044, L * 0.036, L * 0.020], segs=6, samples=6))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


# ==============================================================================
# 7. 各式尾巴（fluffy_tail / pom_tail / striped_tail / flame_tail / bulb_tail /
#               plug_tail / club_tail）
# ==============================================================================

def fluffy_tail(at=(0, 0, 0), dir=(0, 1, 0.25), rot=None, size=0.46, curl=0.55,
                skin=None, col=None, bone=None, bones=None, name='fluffy_tail'):
    """蓬松大刷子狐狸/松鼠尾（粗软S形大尾 + 尾尖三簇胖毛尖，默认带白尾尖）"""
    sk = _make_skin(skin, col, lambda: Skin('#eb7b38', tip('#fff6e8', start=0.58, soft=0.07, tuft=(0.06, 5, 1.8)),
                                            root('#bf5420', end=0.18, soft=0.14)))
    L = float(size)
    c = float(curl)
    pts = [
        [0.0, 0.0, 0.0],
        [0.0, L * 0.18 * c, L * 0.24],
        [0.0, -L * 0.34 * c, L * 0.60],
        [0.0, -L * 0.36 * c, L * 0.94],
        [0.0, -L * 0.12 * c, L * 1.14],
    ]
    radii = [L * 0.10, L * 0.22, L * 0.31, L * 0.23, L * 0.055]
    items = [_tube_mesh(pts, radii, ry=[r * 0.90 for r in radii], segs=10, samples=14)]
    # 尾尖补三簇蓬松毛尖增加狐尾大刷子剪影
    tip_c = np.array(pts[-2], dtype=float)
    for dx, dy, dz in ((0.10, -0.06, 0.16), (-0.10, -0.06, 0.16), (0.0, 0.12, 0.24)):
        p_t = [
            tip_c + np.array([L * dx * 0.4, L * dy * 0.4, -L * 0.05]),
            tip_c + np.array([L * dx, L * (dy + 0.05 * c), L * dz * 0.55]),
            tip_c + np.array([L * dx * 0.85, L * (dy + 0.18 * c), L * dz]),
        ]
        Vt, Ft, UVt = _tube_mesh(p_t, [L * 0.11, L * 0.08, L * 0.024], segs=7, samples=6)
        UVt[:, 0] = 0.72 + UVt[:, 0] * 0.28
        items.append((Vt, Ft, UVt))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones)


def pom_tail(at=(0, 0, 0), dir=None, rot=None, size=0.18, puffs=6, seed=1,
             skin=None, col=None, bone=None, name='pom_tail'):
    """蓬松毛球兔尾/羊尾（多颗胖圆球攒成的棉花团）"""
    sk = _make_skin(skin, col, lambda: Skin('#fffaf0', root('#e6dfd0', end=0.25, soft=0.20)))
    R = float(size) * 0.5
    rng = np.random.default_rng(int(seed))
    items = [_sphere_mesh((0.0, R * 0.35, 0.0), R * 0.78, rings=7, segs=12)]
    n_p = max(4, int(puffs))
    for i in range(n_p):
        a = 2.0 * math.pi * i / n_p + rng.uniform(-0.2, 0.2)
        el = rng.uniform(-0.4, 0.55)
        dist = R * rng.uniform(0.36, 0.50)
        cx = math.cos(a) * math.cos(el) * dist
        cy = R * 0.42 + math.sin(el) * dist * 0.8 + R * 0.16
        cz = math.sin(a) * math.cos(el) * dist
        items.append(_sphere_mesh((cx, cy, cz), R * rng.uniform(0.46, 0.58), rings=5, segs=9))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


def striped_tail(at=(0, 0, 0), dir=(0, 1, 0.15), rot=None, size=0.52, r=0.056,
                 curl=0.50, stripe_count=5, stripe_col='#4a3628',
                 skin=None, col=None, bone=None, bones=None, name='striped_tail'):
    """长条纹圆尾（清晰沿 u 环纹，适合猫/虎/鼠/浣熊，支持骨骼链）"""
    base_c = col or '#f2a44b'
    sk = skin or Skin(base_c, stripes(stripe_col, by='u', count=int(stripe_count), width=0.42, soft=0.012),
                      tip(stripe_col, start=0.88, soft=0.04))
    L = float(size)
    r0 = float(r)
    c = float(curl)
    pts = [
        [0.0, 0.0, 0.0],
        [0.0, L * 0.06 * c, L * 0.30],
        [0.0, -L * 0.20 * c, L * 0.64],
        [0.0, -L * 0.34 * c, L * 0.90],
        [0.0, -L * 0.18 * c, L * 1.04],
    ]
    radii = [r0, r0 * 0.86, r0 * 0.72, r0 * 0.58, r0 * 0.44]
    V, F, UV = _tube_mesh(pts, radii, segs=10, samples=18)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones)


def _flame_raw(size=0.22, tongues=3, curl=0.30, seed=1):
    """分层实体火舌原始几何，返回 (外焰, 内核)"""
    L = float(size)
    rng = np.random.default_rng(int(seed))
    c = float(curl)
    outer_items = []
    # 主外焰：饱满宽扁扭动火舌（前后厚度适中，把明黄内芯衬在前后两面显眼处）
    nu = 9
    ts = np.linspace(0.0, 1.0, nu)
    spine = np.column_stack([
        L * 0.18 * c * np.sin(ts * math.pi * 1.5),
        -L * 0.12 * c * np.sin(ts * math.pi * 1.0),
        L * ts,
    ])
    w_m = L * 0.36 * (np.sin(ts * math.pi) ** 0.58) * (1.20 - 0.58 * ts)
    w_m[0] = L * 0.13
    w_m[-1] = L * 0.022
    thk_m = w_m * 0.96
    outer_items.append(_pillow_blade(spine, w_m, w_m, thk_m, segs_v=8))

    # 侧面副火舌（左右张扬翘起，火狼/小火狗经典三叉火轮廓）
    n_side = max(0, int(tongues) - 1)
    for i in range(n_side):
        sgn = 1.0 if (i % 2 == 0) else -1.0
        fl = L * rng.uniform(0.60, 0.78)
        sp_s = np.column_stack([
            sgn * L * (0.14 + 0.26 * (ts ** 1.15) - 0.08 * (ts ** 2.2)),
            L * (0.04 if i % 2 else -0.04) * np.sin(ts * math.pi),
            fl * ts + L * 0.06,
        ])
        ws = fl * 0.28 * (np.sin(ts * math.pi) ** 0.60) * (1.12 - 0.50 * ts)
        ws[0] = fl * 0.08
        ws[-1] = fl * 0.02
        outer_items.append(_pillow_blade(sp_s, ws, ws, ws * 0.92, segs_v=6))

    # 内亮黄火芯（清晰高对比水滴核，略鼓出于外焰前后两面，正背面皆一目了然）
    inner_sp = np.column_stack([
        spine[:, 0] * 0.55,
        spine[:, 1] * 0.55,
        L * 0.04 + L * 0.66 * ts,
    ])
    wi = L * 0.23 * (np.sin(ts * math.pi) ** 0.56) * (1.16 - 0.50 * ts)
    wi[0] = L * 0.10
    wi[-1] = L * 0.018
    thk_i = L * 0.48 * (np.sin(ts * math.pi) ** 0.55) * (1.14 - 0.44 * ts)
    inner = _pillow_blade(inner_sp, wi, wi, thk_i, segs_v=8)
    return _merge_raw(outer_items), inner


def flame(at=(0, 0, 0), dir=None, rot=None, size=0.24, tongues=3, curl=0.32,
          seed=1, skin=None, col=None, core_skin=None, glow=0.92,
          bone=None, bones=None, name='flame'):
    """多层实体火苗（饱满橙红外焰 + 明黄高光内芯，带发光 glow）"""
    sk_o = _make_skin(skin, col, lambda: Skin('#ff6d1c', tip('#ff2e00', start=0.68, soft=0.22),
                                              root('#ffaa26', end=0.22, soft=0.16), glow=glow, shade=0.0))
    sk_i = core_skin or Skin('#fff478', tip('#ffd43b', start=0.70, soft=0.22), glow=min(1.0, glow + 0.08), shade=0.0)
    (Vo, Fo, UVo), (Vi, Fi, UVi) = _flame_raw(size=size, tongues=tongues, curl=curl, seed=seed)
    return [
        _wrap_part(f'{name}_outer', Vo, Fo, UVo, sk_o, at=at, dir=dir, rot=rot, bone=bone, bones=bones, glow=glow),
        _wrap_part(f'{name}_core', Vi, Fi, UVi, sk_i, at=at, dir=dir, rot=rot, bone=bone, bones=bones, glow=min(1.0, glow + 0.08), line=0.0),
    ]


def spark(at=(0, 0, 0), dir=None, rot=None, size=0.08, style='drop',
          skin=None, col=None, glow=1.0, loose=True, bone=None, name='spark'):
    """飞散小火星 / 星闪（style='drop' 水滴火星 / 'star' 四角星闪，默认发光飘浮）"""
    sk = _make_skin(skin, col, lambda: Skin('#ffe854', tip('#ff7b1c', start=0.65, soft=0.25), glow=glow, shade=0.0))
    L = float(size)
    if style == 'star':
        pts = []
        for i in range(8):
            a = i * math.pi * 0.25
            rr = L * (0.62 if i % 2 == 0 else 0.19)
            pts.append([rr * math.cos(a), rr * math.sin(a)])
        V, F, UV = _extrude_poly(pts, thick=L * 0.24, bevel=L * 0.06, dome=L * 0.14, inset_mode='radial', u_axis='radial')
        # 竖立正面朝 -Y（右手正交旋转保持外法线）
        V = np.column_stack([V[:, 0], -V[:, 2], V[:, 1]])
    else:
        rz = [(0.0, 0.0), (L * 0.32, L * 0.16), (L * 0.36, L * 0.38), (L * 0.20, L * 0.72), (0.0, L)]
        V, F, UV = _lathe_mesh(rz, segs=10)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, glow=glow, loose=loose)


def flame_tail(at=(0, 0, 0), dir=(0, 1, 0.2), rot=None, size=0.46, r=0.052, curl=0.45,
               flame_size=0.22, skin=None, col=None, bone=None, bones=None, name='flame_tail'):
    """火尾（弯尾 + 尾尖实体双层发光火苗，小火狗/火猫经典款）"""
    sk = _make_skin(skin, col, lambda: Skin('#e85c2a', root('#b83b18', end=0.25, soft=0.18)))
    L = float(size)
    r0 = float(r)
    c = float(curl)
    pts = [[0, 0, 0], [0, L * 0.06 * c, L * 0.32], [0, -L * 0.22 * c, L * 0.68], [0, -L * 0.14 * c, L * 0.96]]
    Vt, Ft, UVt = _tube_mesh(pts, [r0, r0 * 0.78, r0 * 0.56, r0 * 0.34], segs=9, samples=14)
    p_tail = _wrap_part(f'{name}_stem', Vt, Ft, UVt, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones)
    R = _compose_rot(dir, rot)
    tip_w = np.asarray(pts[-1], dtype=float) @ R.T + np.asarray(at, dtype=float)
    b_tip = (bones[-1] if isinstance(bones, (list, tuple)) and bones else bone)
    f_parts = flame(at=tip_w, dir=(0, 0, 1), size=flame_size, tongues=3, curl=0.28,
                    bone=b_tip, name=f'{name}_flame')
    return [p_tail] + f_parts


def bulb_tail(at=(0, 0, 0), dir=(0, 1, 0.2), rot=None, size=0.44, r=0.036, curl=0.45,
              bulb_r=0.095, skin=None, col=None, bulb_skin=None,
              bone=None, bones=None, name='bulb_tail'):
    """电灯尾（弯尾 + 金属灯座 + 发光圆灯泡，电鼠/萤火虫款）"""
    sk = _make_skin(skin, col, lambda: Skin('#58b59c', root('#388573', end=0.25)))
    sk_b = bulb_skin or Skin('#fff066', tip('#ffffff', start=0.55, soft=0.35), glow=0.92, shade=0.0)
    sk_m = Skin('#788596')
    L = float(size)
    r0 = float(r)
    c = float(curl)
    pts = [[0, 0, 0], [0, L * 0.05 * c, L * 0.34], [0, -L * 0.24 * c, L * 0.72], [0, -L * 0.16 * c, L * 0.96]]
    Vt, Ft, UVt = _tube_mesh(pts, [r0, r0 * 0.85, r0 * 0.72, r0 * 0.65], segs=8, samples=14)
    p_tail = _wrap_part(f'{name}_stem', Vt, Ft, UVt, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones)
    R = _compose_rot(dir, rot)
    tip_w = np.asarray(pts[-1], dtype=float) @ R.T + np.asarray(at, dtype=float)
    t_dir = unit(np.asarray(pts[-1]) - np.asarray(pts[-2])) @ R.T
    b_tip = (bones[-1] if isinstance(bones, (list, tuple)) and bones else bone)
    br = float(bulb_r)
    # 金属螺纹底座 + 发光圆泡
    rz_cap = [(0.0, 0.0), (br * 0.56, 0.0), (br * 0.60, br * 0.22), (br * 0.52, br * 0.42), (br * 0.58, br * 0.60), (0.0, br * 0.62)]
    Vc, Fc, UVc = _lathe_mesh(rz_cap, segs=10)
    Vb, Fb, UVb = _sphere_mesh((0, 0, br * 1.42), br, rings=8, segs=12)
    return [
        p_tail,
        _wrap_part(f'{name}_cap', Vc, Fc, UVc, sk_m, at=tip_w, dir=t_dir, bone=b_tip, sharp=32.0),
        _wrap_part(f'{name}_bulb', Vb, Fb, UVb, sk_b, at=tip_w, dir=t_dir, bone=b_tip, glow=0.92),
    ]


def plug_tail(at=(0, 0, 0), dir=(0, 1, 0.1), rot=None, size=0.46, r=0.026, curl=0.42,
              skin=None, col=None, bone=None, bones=None, name='plug_tail'):
    """插头电线尾（弯电缆 + 绝缘方头 + 双金属插片，插头狗经典款）"""
    sk_c = _make_skin(skin, col, lambda: Skin('#383d4a'))
    sk_m = Skin('#d8dee8')
    L = float(size)
    r0 = float(r)
    c = float(curl)
    pts = [[0, 0, 0], [0, L * 0.12 * c, L * 0.30], [0, -L * 0.26 * c, L * 0.68], [0, -L * 0.12 * c, L * 0.96]]
    Vt, Ft, UVt = _tube_mesh(pts, [r0, r0 * 0.95, r0 * 0.95, r0 * 1.05], segs=8, samples=14)
    p_cord = _wrap_part(f'{name}_cord', Vt, Ft, UVt, sk_c, at=at, dir=dir, rot=rot, bone=bone, bones=bones)
    R = _compose_rot(dir, rot)
    tip_w = np.asarray(pts[-1], dtype=float) @ R.T + np.asarray(at, dtype=float)
    t_dir = unit(np.asarray(pts[-1]) - np.asarray(pts[-2])) @ R.T
    b_tip = (bones[-1] if isinstance(bones, (list, tuple)) and bones else bone)
    ps = max(r0 * 2.2, 0.055)
    # 绝缘插头体 + 两侧扁插片
    Vb, Fb, UVb = _box_mesh((0, 0, ps * 0.65), (ps * 0.85, ps * 0.56, ps * 0.72), bevel=ps * 0.18)
    prongs = []
    for sgn in (-1.0, 1.0):
        prongs.append(_box_mesh((sgn * ps * 0.36, 0.0, ps * 1.72), (ps * 0.11, ps * 0.24, ps * 0.45), bevel=ps * 0.03, segs=1))
    Vp, Fp, UVp = _merge_raw(prongs)
    return [
        p_cord,
        _wrap_part(f'{name}_plug', Vb, Fb, UVb, sk_c, at=tip_w, dir=t_dir, bone=b_tip, sharp=30.0),
        _wrap_part(f'{name}_prongs', Vp, Fp, UVp, sk_m, at=tip_w, dir=t_dir, bone=b_tip, sharp=28.0),
    ]


def club_tail(at=(0, 0, 0), dir=(0, 1, 0.1), rot=None, size=0.48, r=0.055, club_r=0.11,
              spikes=6, skin=None, col=None, spike_skin=None,
              bone=None, bones=None, name='club_tail'):
    """狼牙锤尾（粗壮尾干 + 末端大锤头 + 一圈钝尖刺，铁甲/石怪款）"""
    sk = _make_skin(skin, col, lambda: Skin('#6b7680', root('#4a545e', end=0.25)))
    sk_s = spike_skin or Skin('#e8e0cf', tip('#b8aa96', start=0.65))
    L = float(size)
    r0 = float(r)
    pts = [[0, 0, 0], [0, -L * 0.08, L * 0.38], [0, -L * 0.04, L * 0.78]]
    Vt, Ft, UVt = _tube_mesh(pts, [r0 * 1.1, r0 * 0.85, r0 * 0.78], segs=9, samples=10)
    cr = float(club_r)
    club_c = np.array([0.0, -L * 0.03, L * 0.90])
    Vc, Fc, UVc = _sphere_mesh(club_c, cr, rings=7, segs=12, sx=1.08, sy=1.02, sz=1.18)
    UVc[:, 0] = 0.78 + UVc[:, 0] * 0.22
    Vm, Fm, UVm = _merge_raw([(Vt, Ft, UVt), (Vc, Fc, UVc)])
    out = [_wrap_part(f'{name}_club', Vm, Fm, UVm, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones)]
    if spikes and int(spikes) > 0:
        sp_items = []
        n_sp = int(spikes)
        for i in range(n_sp):
            a = 2.0 * math.pi * i / n_sp
            d_v = unit([math.cos(a), math.sin(a), 0.22 if i % 2 == 0 else -0.18])
            p0 = club_c + d_v * (cr * 0.78)
            p1 = club_c + d_v * (cr * 1.52)
            sp_items.append(_tube_mesh([p0, p1], [cr * 0.32, cr * 0.08], segs=7, samples=4))
        sp_items.append(_tube_mesh([club_c + [0, 0, cr * 0.82], club_c + [0, 0, cr * 1.58]],
                                   [cr * 0.34, cr * 0.08], segs=7, samples=4))
        Vs, Fs, UVs = _merge_raw(sp_items)
        u_tip = np.ones(len(Vs), dtype=F32)
        out.append(_wrap_part(f'{name}_spikes', Vs, Fs, UVs, sk_s, at=at, dir=dir, rot=rot,
                              bone=bone, bones=bones, u_override=u_tip))
    return out


# ==============================================================================
# 8. 云、羊毛、卷毛、鬃毛、领毛与毛簇（cloud_puff / wool_curl / mane / ruff / fur_tuft）
# ==============================================================================

def cloud_puff(at=(0, 0, 0), dir=None, rot=None, size=0.34, puffs=7, flat_bottom=True,
               seed=1, skin=None, col=None, bone=None, loose=False, name='cloud_puff'):
    """饱满棉花云 / 羊毛团（多颗错落胖球融成可爱云朵轮廓）"""
    sk = _make_skin(skin, col, lambda: Skin('#fffaf2', root('#dce6f2', end=0.22, soft=0.20)))
    L = float(size)
    rng = np.random.default_rng(int(seed))
    items = [_sphere_mesh((0.0, 0.0, L * 0.22), L * 0.32, rings=7, segs=12, sx=1.25, sy=0.95, sz=0.88)]
    n_p = max(4, int(puffs))
    for i in range(n_p):
        a = 2.0 * math.pi * i / n_p + rng.uniform(-0.22, 0.22)
        rad = L * rng.uniform(0.20, 0.28)
        rx = L * rng.uniform(0.22, 0.34) * math.cos(a)
        ry = L * rng.uniform(0.14, 0.24) * math.sin(a)
        rz = L * (0.18 if flat_bottom else rng.uniform(0.12, 0.30)) + (L * 0.14 if i % 3 == 0 else 0.0)
        items.append(_sphere_mesh((rx, ry, rz), rad, rings=6, segs=10, sz=0.88 if flat_bottom else 1.0))
    V, F, UV = _merge_raw(items)
    if flat_bottom:
        z_lo = float(V[:, 2].min())
        # 底部微微压平更有玩具云坐落感
        V[:, 2] = np.where(V[:, 2] < z_lo + L * 0.08, z_lo + (V[:, 2] - z_lo) * 0.45, V[:, 2])
    V[:, 2] -= float(V[:, 2].min())
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, loose=loose)


def wool_curl(at=(0, 0, 0), dir=None, rot=None, size=0.16, turns=1.15,
              skin=None, col=None, bone=None, name='wool_curl'):
    """胖逗号螺旋卷毛团（绵羊额前/云狮卷发款）"""
    sk = _make_skin(skin, col, lambda: Skin('#fff7eb', tip('#ffe8cc', start=0.68, soft=0.25),
                                            root('#ded4c5', end=0.20, soft=0.16)))
    L = float(size)
    n_p = 12
    ts = np.linspace(0.0, 1.0, n_p)
    ang = ts * 2.0 * math.pi * float(turns)
    rad = L * 0.42 * (1.0 - 0.62 * ts)
    pts = np.column_stack([
        rad * np.cos(ang) - L * 0.42,
        L * 0.14 * np.sin(ts * math.pi),
        rad * np.sin(ang) + L * 0.42,
    ])
    radii = L * (0.24 - 0.13 * (ts ** 0.85))
    V, F, UV = _tube_mesh(pts, radii, segs=9, samples=16, round_cap=0.75)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


def _fur_lock_raw(length=0.22, width=0.11, thick=0.08, curl=0.28, nu=6, segs_v=6):
    """单缕胖尖鬃毛/毛簇（宽圆根 + 饱满尖端，照原画块状毛造型）"""
    L = float(length)
    ts = np.linspace(0.0, 1.0, nu)
    spine = np.column_stack([np.zeros(nu), -L * float(curl) * (ts ** 1.7), L * ts])
    prof = (1.0 - ts ** 1.55) * (0.78 + 0.42 * np.sin(ts * math.pi * 0.85))
    prof[-1] = 0.08
    w = (float(width) * 0.5) * prof
    th = float(thick) * (0.42 + 0.58 * (1.0 - ts * 0.68))
    return _pillow_blade(spine, w, w, th, fold=float(thick) * 0.16, segs_v=segs_v)


def mane(at=(0, 0, 0), dir=None, rot=None, radius=0.26, lock_len=0.24, count=10,
         layers=2, curl=0.26, seed=1, skin=None, col=None, bone='head', name='mane'):
    """狮/火狼圆环大鬃毛（蓬松内底环 + 两圈密叠粗壮胖毛块，绝不空洞不露缝）"""
    sk = _make_skin(skin, col, lambda: Skin('#f7a25c', tip('#ffd48a', start=0.65, soft=0.22),
                                            root('#cc6830', end=0.24, soft=0.16)))
    R0 = float(radius)
    L = float(lock_len)
    rng = np.random.default_rng(int(seed))
    # 内底厚毛环托底，彻底消除毛块间隙
    th_m = np.linspace(0.0, 2.0 * math.pi, 16, endpoint=False)
    ph_m = np.linspace(0.0, 2.0 * math.pi, 7, endpoint=False)
    r_tube = L * 0.36
    base_rings = []
    for a in th_m:
        ca, sa = math.cos(a), math.sin(a)
        ctr = np.array([R0 * 0.94 * ca, L * 0.16, R0 * 0.94 * sa])
        rd = np.array([ca, 0.0, sa])
        yd = np.array([0.0, 1.0, 0.0])
        base_rings.append(ctr[None, :] + rd[None, :] * (r_tube * np.cos(ph_m))[:, None]
                          + yd[None, :] * (r_tube * 1.15 * np.sin(ph_m))[:, None])
    items = [_sweep_rings(np.asarray(base_rings, dtype=float), closed_u=True, cap0=False, cap1=False)]
    n_l = max(1, int(layers))
    for ly in range(n_l):
        cnt = max(6, int(count) - ly * 2)
        rad_ly = R0 * (0.94 - 0.10 * ly)
        y_off = L * 0.22 * ly
        tilt_out = 46.0 + 16.0 * ly
        for i in range(cnt):
            a = (i + 0.5 * ly) * (2.0 * math.pi / cnt) + rng.uniform(-0.07, 0.07)
            bottom_boost = 1.0 + 0.32 * max(0.0, -math.sin(a))
            ll = L * bottom_boost * rng.uniform(0.92, 1.12)
            lw = (2.0 * math.pi * rad_ly / cnt) * 1.65
            Vl, Fl, UVl = _fur_lock_raw(length=ll, width=lw, thick=lw * 0.72, curl=curl, nu=5, segs_v=6)
            out_dir = unit([math.cos(a) * math.sin(math.radians(tilt_out)),
                            math.cos(math.radians(tilt_out)),
                            math.sin(a) * math.sin(math.radians(tilt_out))])
            pos = np.array([math.cos(a) * rad_ly, y_off, math.sin(a) * rad_ly])
            Vl = _xform_raw(Vl, R=_dir_mat(out_dir), t=pos)
            items.append((Vl, Fl, UVl))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


def ruff(at=(0, 0, 0), dir=None, rot=None, radius=0.22, lock_len=0.19, count=8,
         curl=0.22, skin=None, col=None, bone='body', name='ruff'):
    """蓬松颈圈领毛（厚软领环 + 一圈密叠微垂胖毛尖，温暖饱满）"""
    sk = _make_skin(skin, col, lambda: Skin('#fff6e5', root('#e3d4bc', end=0.25, soft=0.18)))
    R0 = float(radius)
    L = float(lock_len)
    cnt = max(6, int(count))
    th_m = np.linspace(0.0, 2.0 * math.pi, 16, endpoint=False)
    ph_m = np.linspace(0.0, 2.0 * math.pi, 7, endpoint=False)
    rt = L * 0.34
    base_rings = []
    for a in th_m:
        ca, sa = math.cos(a), math.sin(a)
        ctr = np.array([R0 * 0.96 * ca, R0 * 0.96 * sa, L * 0.08])
        rd = np.array([ca, sa, 0.0])
        zd = np.array([0.0, 0.0, 1.0])
        base_rings.append(ctr[None, :] + rd[None, :] * (rt * np.cos(ph_m))[:, None]
                          + zd[None, :] * (rt * 0.90 * np.sin(ph_m))[:, None])
    items = [_sweep_rings(np.asarray(base_rings, dtype=float), closed_u=True, cap0=False, cap1=False)]
    for i in range(cnt):
        a = 2.0 * math.pi * i / cnt
        front_b = 1.0 + 0.34 * max(0.0, -math.sin(a))
        ll = L * front_b
        lw = (2.0 * math.pi * R0 / cnt) * 1.68
        Vl, Fl, UVl = _fur_lock_raw(length=ll, width=lw, thick=lw * 0.68, curl=curl, nu=5, segs_v=6)
        out_dir = unit([math.cos(a) * 0.72, math.sin(a) * 0.72, -0.68])
        pos = np.array([math.cos(a) * R0 * 0.94, math.sin(a) * R0 * 0.94, L * 0.04])
        Vl = _xform_raw(Vl, R=_dir_mat(out_dir), t=pos)
        items.append((Vl, Fl, UVl))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


def fur_tuft(at=(0, 0, 0), dir=None, rot=None, size=0.16, locks=3, spread=34.0,
             curl=0.24, skin=None, col=None, bone=None, name='fur_tuft'):
    """胖毛簇（2–3 缕错落尖毛，适合耳尖、脸颊毛、胸毛、头顶呆毛）"""
    sk = _make_skin(skin, col, lambda: Skin('#f7b56b', tip('#ffe4ad', start=0.62, soft=0.22),
                                            root('#d4853b', end=0.22, soft=0.16)))
    L = float(size)
    n_l = max(1, int(locks))
    items = []
    for i in range(n_l):
        f = 0.0 if n_l == 1 else (i / (n_l - 1)) * 2.0 - 1.0
        ll = L * (1.0 - 0.24 * abs(f))
        lw = L * (0.48 - 0.08 * abs(f))
        Vl, Fl, UVl = _fur_lock_raw(length=ll, width=lw, thick=lw * 0.72, curl=curl)
        Rl = _rot_mat((0.0, f * float(spread) * 0.5, 0.0))
        Vl = _xform_raw(Vl, R=Rl, t=(f * L * 0.10, -abs(f) * L * 0.03, 0.0))
        items.append((Vl, Fl, UVl))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


# ==============================================================================
# 9. 甲壳与护甲（snail_shell / turtle_shell / beetle_shell / hermit_shell /
#                 armour_segments / woodlouse_shell）
# ==============================================================================

def snail_shell(at=(0, 0, 0), dir=None, rot=None, size=0.34, turns=2.3,
                skin=None, col=None, bone='body', name='snail_shell'):
    """蜗牛胖螺旋壳（等角螺线粗管 + 加厚卷边壳口，自带暖色螺带）"""
    sk = _make_skin(skin, col, lambda: Skin('#f09562',
                                            stripes('#c95836', by='u', count=7, width=0.34, soft=0.015),
                                            tip('#ffd8b3', start=0.88, soft=0.06)))
    L = float(size)
    n_p = 32
    ts = np.linspace(0.0, 1.0, n_p)  # 0=内尖螺心 .. 1=大壳口
    ang = ts * 2.0 * math.pi * float(turns)
    # 在 Y-Z 平面螺旋（左右两侧对称鼓起）
    r_sp = L * (0.04 + 0.34 * (ts ** 1.15))
    pts = np.column_stack([
        L * 0.06 * (1.0 - ts),
        r_sp * np.cos(ang),
        r_sp * np.sin(ang) + L * 0.42,
    ])
    radii = L * (0.045 + 0.22 * (ts ** 1.18))
    # 壳口一圈微微外翻卷唇
    radii[-1] *= 1.14
    V, F, UV = _tube_mesh(pts, radii, segs=12, samples=34, round_cap=0.55)
    # 整体落地到 z=0
    V[:, 2] -= float(V[:, 2].min())
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


def turtle_shell(at=(0, 0, 0), dir=None, rot=None, size=0.44, dome=0.58,
                 plates=True, skin=None, col=None, rim_skin=None, bone='body', name='turtle_shell'):
    """穹顶龟壳（厚实翻边底环 + 立体六边龟甲块，铁甲龟/灯塔龟款）"""
    sk = _make_skin(skin, col, lambda: Skin('#4b9652',
                                            scutes('#66b868', edge='#2c5c32', scale=size * 0.32),
                                            root('#346b3b', end=0.18, soft=0.12)))
    sk_r = rim_skin or Skin('#e8d5a3', root('#bfa672', end=0.30, soft=0.18))
    L = float(size)
    rx, ry, hz = L * 0.48, L * 0.56, L * float(dome) * 0.65
    # 主穹顶（略椭圆，底部圆润收口）
    rz_dome = [
        (0.0, 0.0), (rx * 0.88, 0.0), (rx * 1.00, hz * 0.14), (rx * 0.96, hz * 0.44),
        (rx * 0.80, hz * 0.74), (rx * 0.52, hz * 0.94), (0.0, hz),
    ]
    Vd, Fd, UVd = _lathe_mesh(rz_dome, segs=16, sy=ry / rx)
    # 立体凸起甲块（顶中 1 块 + 中排 3 块 + 两侧 4 块）
    if plates:
        p_items = [(Vd, Fd, UVd)]
        hex6 = np.array([[math.cos(k * math.pi / 3.0), math.sin(k * math.pi / 3.0)] for k in range(6)])
        plate_pos = [
            (0.0, 0.0, hz * 0.96, 0.16, (0, 0, 0)),
            (0.0, -ry * 0.46, hz * 0.76, 0.15, (32, 0, 0)),
            (0.0, ry * 0.46, hz * 0.76, 0.15, (-32, 0, 0)),
            (rx * 0.52, -ry * 0.24, hz * 0.68, 0.14, (16, 38, 0)),
            (-rx * 0.52, -ry * 0.24, hz * 0.68, 0.14, (16, -38, 0)),
            (rx * 0.52, ry * 0.24, hz * 0.68, 0.14, (-16, 38, 0)),
            (-rx * 0.52, ry * 0.24, hz * 0.68, 0.14, (-16, -38, 0)),
        ]
        for px, py, pz, sc, rot_p in plate_pos:
            Vp, Fp, UVp = _extrude_poly(hex6 * (L * sc), thick=L * 0.055, bevel=L * 0.018, dome=L * 0.015, u_axis='radial')
            Vp = _xform_raw(Vp, R=_rot_mat(rot_p), t=(px, py, pz))
            p_items.append((Vp, Fp, UVp))
        Vd, Fd, UVd = _merge_raw(p_items)

    # 底部厚圆环边
    th = np.linspace(0.0, 2.0 * math.pi, 20, endpoint=False)
    rim_pts = np.column_stack([rx * 1.02 * np.cos(th), ry * 1.02 * np.sin(th), np.full(20, hz * 0.09)])
    # 闭合圆环扫掠
    T, N, B = frames(np.vstack([rim_pts, rim_pts[0]]), up=(0, 0, 1))
    T, N, B = T[:-1], N[:-1], B[:-1]
    a_r = np.linspace(0.0, 2.0 * math.pi, 8, endpoint=False)
    rr_x, rr_z = L * 0.052, L * 0.044
    rim_rings = [rim_pts[i][None, :] + N[i][None, :] * (rr_z * np.cos(a_r))[:, None]
                 + B[i][None, :] * (rr_x * np.sin(a_r))[:, None] for i in range(len(rim_pts))]
    Vr, Fr, UVr = _sweep_rings(np.asarray(rim_rings, dtype=float), closed_u=True, cap0=False, cap1=False)
    return [
        _wrap_part(f'{name}_dome', Vd, Fd, UVd, sk, at=at, dir=dir, rot=rot, bone=bone, sharp=36.0),
        _wrap_part(f'{name}_rim', Vr, Fr, UVr, sk_r, at=at, dir=dir, rot=rot, bone=bone),
    ]


def beetle_shell(at=(0, 0, 0), dir=None, rot=None, size=0.42,
                 skin=None, col=None, collar_skin=None, bone='body', name='beetle_shell'):
    """甲虫整背硬壳（带前胸盾甲 + 左右双鞘翅拼缝）"""
    sk = _make_skin(skin, col, lambda: Skin('#3d75b5', tip('#6ea8e6', start=0.60, soft=0.25),
                                            root('#264c7d', end=0.24, soft=0.16)))
    sk_c = collar_skin or Skin('#2c4466', tip('#486896', start=0.60, soft=0.22))
    L = float(size)
    # 左右两片靠拢的穹顶鞘翅 + 前端前胸甲
    items = []
    for sgn in (1.0, -1.0):
        Ve, Fe, UVe = _sphere_mesh((sgn * L * 0.14, L * 0.06, L * 0.22), L * 0.34,
                                   rings=8, segs=12, sx=0.72, sy=1.30, sz=0.76)
        # 切平底面以上保留厚壳感
        Ve[:, 2] = np.maximum(Ve[:, 2], 0.0)
        items.append((Ve, Fe, UVe))
    V, F, UV = _merge_raw(items)
    Vc, Fc, UVc = _sphere_mesh((0.0, -L * 0.32, L * 0.19), L * 0.26, rings=7, segs=12, sx=1.22, sy=0.72, sz=0.72)
    Vc[:, 2] = np.maximum(Vc[:, 2], 0.0)
    return [
        _wrap_part(f'{name}_elytra', V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_collar', Vc, Fc, UVc, sk_c, at=at, dir=dir, rot=rot, bone=bone),
    ]


def hermit_shell(at=(0, 0, 0), dir=None, rot=None, size=0.38, turns=3.2,
                 skin=None, col=None, bone='body', name='hermit_shell'):
    """寄居蟹圆锥螺壳（层层阶梯旋尖的厚海螺，适合寄居蟹/珊瑚壳怪）"""
    sk = _make_skin(skin, col, lambda: Skin('#e8785a',
                                            stripes('#ffd2a8', by='u', count=8, width=0.36, soft=0.015),
                                            tip('#b84430', start=0.82, soft=0.12)))
    L = float(size)
    n_p = 36
    ts = np.linspace(0.0, 1.0, n_p)  # 0=尖顶 .. 1=宽口
    ang = ts * 2.0 * math.pi * float(turns)
    rad_c = L * (0.01 + 0.24 * (ts ** 1.15))
    pts = np.column_stack([
        rad_c * np.cos(ang),
        L * (1.0 - ts) * 0.72 - L * 0.20,
        rad_c * np.sin(ang) + L * 0.36,
    ])
    radii = L * (0.032 + 0.23 * (ts ** 1.12))
    radii[-1] *= 1.12
    V, F, UV = _tube_mesh(pts, radii, segs=11, samples=38, round_cap=0.55)
    V[:, 2] -= float(V[:, 2].min())
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


def armour_segments(at=(0, 0, 0), dir=None, rot=None, size=0.46, count=5, width=0.36,
                    arch=0.60, skin=None, col=None, bone=None, bones=None, name='armour_segments'):
    """层叠弧形分节甲片（鼠妇/穿山甲/铠甲背，厚实叠瓦每节清晰）"""
    sk = _make_skin(skin, col, lambda: Skin('#5e6b78',
                                            stripes('#3e4854', by='u', count=max(3, int(count)), width=0.22, soft=0.015),
                                            tip('#8696a6', start=0.70, soft=0.22)))
    L = float(size)
    W = float(width)
    n_s = max(3, int(count))
    items, u_chain = [], []
    # 沿弧形背线（-Y 前到 +Y 后）紧密叠瓦排弧形甲片，节节交叠不露缝
    for i in range(n_s):
        u = i / max(n_s - 1, 1)
        ang_y = (u - 0.5) * math.pi * float(arch)
        cy = math.sin(ang_y) * L * 0.46
        cz = math.cos(ang_y) * L * 0.36
        sc_w = 0.78 + 0.22 * math.sin((0.12 + 0.76 * u) * math.pi)
        seg_len = (L / n_s) * 2.15
        nv = 7
        a_arc = np.linspace(-math.pi * 0.50, math.pi * 0.50, nv)
        rw = W * 0.5 * sc_w
        rh = rw * 0.76
        # 每节后缘略外扩压住下一节前缘，形成干净的叠甲台阶
        sp_a = np.column_stack([rw * np.sin(a_arc) * 0.96, np.full(nv, -seg_len * 0.48), rh * np.cos(a_arc) * 0.96])
        sp_b = np.column_stack([rw * np.sin(a_arc) * 1.05, np.full(nv, seg_len * 0.52), rh * np.cos(a_arc) * 1.05])
        Vs, Fs, UVs = _wing_bay_mesh(sp_a, sp_b, thick=L * 0.062, scallop=0.0)
        Vs = _xform_raw(Vs, R=_rot_mat((-math.degrees(ang_y) * 0.88, 0.0, 0.0)), t=(0.0, cy, cz))
        UVs[:, 0] = u
        items.append((Vs, Fs, UVs))
        u_chain.append(np.full(len(Vs), u, dtype=F32))
    V, F, UV = _merge_raw(items)
    V[:, 2] -= float(V[:, 2].min())
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones,
                      sharp=32.0, u_override=np.concatenate(u_chain))


def woodlouse_shell(at=(0, 0, 0), dir=None, rot=None, size=0.46, count=6,
                    skin=None, col=None, bone='body', name='woodlouse_shell'):
    """潮虫/球鼠妇圆滚分节壳（6 节密叠弧甲 + 内衬圆穹，浑圆厚实零镂空）"""
    p = armour_segments(at=(0, 0, 0), size=size, count=count,
                        width=float(size) * 0.88, arch=0.80, skin=skin, col=col,
                        bone=bone, name=name)
    # 里面补一层稍缩的内衬穹顶，确保任何角度都不穿空
    L = float(size)
    Vc, Fc, UVc = _sphere_mesh((0.0, 0.0, L * 0.24), L * 0.38, rings=6, segs=10, sx=0.96, sy=1.12, sz=0.72)
    Vc[:, 2] = np.maximum(Vc[:, 2], 0.0)
    V, F, UV = _merge_raw([(p.v, p.f, p.uv), (Vc, Fc, UVc)])
    return _wrap_part(name, V, F, UV, p.skin, at=at, dir=dir, rot=rot, bone=bone, sharp=32.0)
