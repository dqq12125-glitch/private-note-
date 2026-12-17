# 回声岛 · 怪兽零件库（二）：石木机械、器皿建筑、服饰配饰、徽章挂件与组装工具
#
# 对外接口（零重名碰撞，全部返回闭合实体 Part 或 list[Part]）：
#   石砖机械 : rock_slab, boulder, brick_block, brick_wall, metal_plate, gear, pipe,
#              lamp, bulb, plug_cable, candle
#   器皿建筑 : cake_tier, pot, balloon, basket, hourglass, kite, ship_hull, castle_tower, scroll
#   服饰帽具 : scarf, bow, neckerchief, crown, tiara, cap, police_cap, chef_hat, straw_hat,
#              graduation_cap, pirate_hat, helmet, goggles, glasses, headphones, satchel,
#              belt, boxing_glove, shield
#   挂件飘物 : medal, bell, halo, star_prop, crescent, gem, badge
#   组装摆放 : along_curve, in_ring, on_point, pair, xform_part

import math
import numpy as np
from .base import F32, Part, Skin, catmull, frames, mirror, rgb, swap, unit
from .clay import on_surface, ray_hit
from .paint import bricks, root, speckles, stripes, tip, wood
from .parts import (
    _box_mesh, _chain_weights, _compose_rot, _dir_mat, _ensure_outward,
    _extrude_poly, _flame_raw, _lathe_mesh, _make_skin, _merge_raw,
    _pillow_blade, _poly2d_area, _resolve_bones, _rot_mat, _rounded_rect_2d,
    _sphere_mesh, _sweep_rings, _tube_mesh, _wrap_part, _xform_raw, flame,
)

__all__ = [
    'rock_slab', 'boulder', 'brick_block', 'brick_wall', 'metal_plate', 'gear', 'pipe',
    'lamp', 'bulb', 'plug_cable', 'candle',
    'cake_tier', 'pot', 'balloon', 'basket', 'hourglass', 'kite', 'ship_hull', 'castle_tower', 'scroll',
    'scarf', 'bow', 'neckerchief', 'crown', 'tiara', 'cap', 'police_cap', 'chef_hat', 'straw_hat',
    'graduation_cap', 'pirate_hat', 'helmet', 'goggles', 'glasses', 'headphones', 'satchel',
    'belt', 'boxing_glove', 'shield',
    'medal', 'bell', 'halo', 'star_prop', 'crescent', 'gem', 'badge',
    'along_curve', 'in_ring', 'on_point', 'pair', 'xform_part',
]


def _torus_mesh(R=0.18, r=0.03, maj_segs=20, min_segs=10, sx=1.0, sy=1.0, rz_scale=1.0):
    """闭合圆环实体（中心在原点，环面在 XY 平面，u 绕大圈、v 绕管截面）"""
    th = np.linspace(0.0, 2.0 * math.pi, maj_segs, endpoint=False)
    ph = np.linspace(0.0, 2.0 * math.pi, min_segs, endpoint=False)
    rings = []
    for a in th:
        ca, sa = math.cos(a), math.sin(a)
        ctr = np.array([R * ca * sx, R * sa * sy, 0.0])
        rad_dir = unit([ca / max(sx, 1e-4), sa / max(sy, 1e-4), 0.0])
        up_dir = np.array([0.0, 0.0, 1.0])
        ring = ctr[None, :] + rad_dir[None, :] * (r * np.cos(ph))[:, None] + up_dir[None, :] * (r * rz_scale * np.sin(ph))[:, None]
        rings.append(ring)
    u_vals = np.linspace(0.0, 1.0, maj_segs, endpoint=False, dtype=F32)
    return _sweep_rings(np.asarray(rings, dtype=float), closed_u=True, cap0=False, cap1=False, u_vals=u_vals)


# ==============================================================================
# 1. 石块、砖、金属、齿轮、管道与灯具
# ==============================================================================

def rock_slab(at=(0, 0, 0), dir=None, rot=None, size=0.34, ratio=(1.0, 0.72, 0.56),
              chamfer=0.18, seed=1, style='slab', skin=None, col=None,
              bone=None, name='rock_slab'):
    """倒角粗犷石块 / 石板（给石头巨人当躯干/肩甲/拳头，sharp=30 保留清脆石棱）"""
    sk = _make_skin(skin, col, lambda: Skin('#8f8a84', speckles('#6b6660', density=16.0, radius=0.20, fill=0.55),
                                            tip('#b5b0a8', start=0.68, soft=0.20)))
    L = float(size)
    rx, ry, rz = [L * 0.5 * float(x) for x in ratio]
    rng = np.random.default_rng(int(seed))
    n_k = 8 if style == 'pillar' else 10
    angs = np.linspace(0.0, 2.0 * math.pi, n_k, endpoint=False) + rng.uniform(-0.14, 0.14, n_k)
    r_j = rng.uniform(0.82, 1.14, n_k)
    poly = np.column_stack([rx * r_j * np.cos(angs), ry * r_j * np.sin(angs)])
    ch = min(float(chamfer) * min(rx, ry, rz) * 1.4, rz * 0.52)
    V, F, UV = _extrude_poly(poly, thick=rz * 2.0, bevel=ch, dome=rz * 0.16, inset_mode='radial', u_axis='z')
    top_m = V[:, 2] > 0.0
    V[top_m, 0] *= rng.uniform(0.84, 0.95)
    V[top_m, 1] *= rng.uniform(0.84, 0.95)
    V[:, 2] -= float(V[:, 2].min())
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, sharp=30.0)


def boulder(at=(0, 0, 0), dir=None, rot=None, size=0.30, seed=1,
            skin=None, col=None, bone=None, name='boulder'):
    """多面切棱圆巨石（sharp=28，厚重玩具石块）"""
    sk = _make_skin(skin, col, lambda: Skin('#8c8882', speckles('#696560', density=18.0, radius=0.22, fill=0.55),
                                            root('#615d58', end=0.26, soft=0.18)))
    R = float(size) * 0.5
    rng = np.random.default_rng(int(seed))
    V, F, UV = _sphere_mesh((0, 0, R), R, rings=6, segs=10, sx=1.08, sy=0.96, sz=0.90)
    ctr = np.array([0.0, 0.0, R])
    Q = V - ctr
    for _ in range(7):
        n = unit(rng.normal(size=3))
        lim = R * rng.uniform(0.74, 0.90)
        proj = Q @ n
        over = proj > lim
        if np.any(over):
            Q[over] -= np.outer(proj[over] - lim, n) * 0.85
    V = Q + ctr
    V[:, 2] -= float(V[:, 2].min())
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, sharp=28.0)


def brick_block(at=(0, 0, 0), dir=None, rot=None, size=(0.24, 0.12, 0.11), bevel=0.018,
                skin=None, col=None, bone=None, name='brick_block'):
    """单块倒角陶土厚砖（sharp=28）"""
    sk = _make_skin(skin, col, lambda: Skin('#c46847', speckles('#9e4c32', density=24.0, radius=0.18, fill=0.5),
                                            tip('#de8864', start=0.72, soft=0.20)))
    sx, sy, sz = [float(x) * 0.5 for x in size]
    V, F, UV = _box_mesh((0, 0, sz), (sx, sy, sz), bevel=bevel, segs=1)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, sharp=28.0)


def brick_wall(at=(0, 0, 0), dir=None, rot=None, size=0.38, rows=3, cols=3, arch=0.0,
               skin=None, col=None, mortar_skin=None, bone=None, name='brick_wall'):
    """错缝立体砖墙块（真 3D 凸砖 + 灰浆内芯，可选弧弯贴背；砖墙怪/城堡怪用）"""
    sk_b = _make_skin(skin, col, lambda: Skin('#c46645', speckles('#9a482e', density=20.0, radius=0.18, fill=0.45)))
    sk_m = mortar_skin or Skin('#d9cfc0')
    W = float(size)
    nr, nc = max(2, int(rows)), max(2, int(cols))
    H = W * (nr / nc) * 0.68
    thk = W * 0.24
    bw = W / nc
    bh = H / nr
    gap = min(bw, bh) * 0.10
    b_items = []
    for r in range(nr):
        stagger = 0.5 if (r % 2 == 1) else 0.0
        zc = (r + 0.5) * bh
        for c in range(nc + (1 if stagger > 0 else 0)):
            x0 = max(-W * 0.5, (c - stagger) * bw - W * 0.5)
            x1 = min(W * 0.5, (c + 1.0 - stagger) * bw - W * 0.5)
            if x1 - x0 < bw * 0.28:
                continue
            xc = 0.5 * (x0 + x1)
            hx = max((x1 - x0 - gap) * 0.5, 0.01)
            hz = max((bh - gap) * 0.5, 0.01)
            hy = thk * 0.5
            Vb, Fb, UVb = _box_mesh((0, 0, 0), (hx, hy, hz), bevel=min(hx, hy, hz) * 0.24, segs=1)
            if abs(float(arch)) > 1e-4:
                ang = (xc / max(W * 0.5, 1e-4)) * float(arch) * 0.75
                rad_a = W / max(abs(float(arch)) * 1.5, 0.2)
                pos = (math.sin(ang) * rad_a, (1.0 - math.cos(ang)) * rad_a, zc)
                Vb = _xform_raw(Vb, R=_rot_mat((0, 0, -math.degrees(ang))), t=pos)
            else:
                Vb = _xform_raw(Vb, t=(xc, 0.0, zc))
            b_items.append((Vb, Fb, UVb))
    Vb_all, Fb_all, UVb_all = _merge_raw(b_items)
    # 灰浆内芯沿墙体弧线分段精确贴合，严格缩进砖面以内（正背面均显清脆砖缝）
    nu_m = 9
    xs_m = np.linspace(-W * 0.45, W * 0.45, nu_m)
    m_rings = []
    hy_m = thk * 0.34
    z0_m, z1_m = H * 0.05, H * 0.95
    for xm in xs_m:
        if abs(float(arch)) > 1e-4:
            ang = (xm / max(W * 0.5, 1e-4)) * float(arch) * 0.75
            rad_a = W / max(abs(float(arch)) * 1.5, 0.2)
            cx_m, cy_m = math.sin(ang) * rad_a, (1.0 - math.cos(ang)) * rad_a
            nx_m, ny_m = -math.sin(ang), math.cos(ang)
        else:
            cx_m, cy_m, nx_m, ny_m = xm, 0.0, 0.0, 1.0
        m_rings.append([
            [cx_m - nx_m * hy_m, cy_m - ny_m * hy_m, z0_m],
            [cx_m + nx_m * hy_m, cy_m + ny_m * hy_m, z0_m],
            [cx_m + nx_m * hy_m, cy_m + ny_m * hy_m, z1_m],
            [cx_m - nx_m * hy_m, cy_m - ny_m * hy_m, z1_m],
        ])
    Vm, Fm, UVm = _sweep_rings(np.asarray(m_rings, dtype=float), cap0=True, cap1=True)
    return [
        _wrap_part(f'{name}_bricks', Vb_all, Fb_all, UVb_all, sk_b, at=at, dir=dir, rot=rot, bone=bone, sharp=28.0),
        _wrap_part(f'{name}_mortar', Vm, Fm, UVm, sk_m, at=at, dir=dir, rot=rot, bone=bone, sharp=32.0),
    ]


def metal_plate(at=(0, 0, 0), dir=None, rot=None, size=(0.28, 0.22, 0.045), curve=0.22,
                rivets=4, skin=None, col=None, rivet_skin=None, bone=None, name='metal_plate'):
    """带铆钉的弧形倒角金属护甲板（铁甲/机甲怪常用，sharp=28）"""
    sk = _make_skin(skin, col, lambda: Skin('#8c9aa8', tip('#bcc8d4', start=0.65, soft=0.22),
                                            root('#5c6975', end=0.22, soft=0.16)))
    sk_r = rivet_skin or Skin('#c4cdd6', root('#6f7b87', end=0.30))
    w, h, t = [float(x) for x in size]
    poly = _rounded_rect_2d(w * 0.5, h * 0.5, r=min(w, h) * 0.14, segs=2)
    Vp, Fp, UVp = _extrude_poly(poly, thick=t, bevel=t * 0.28, u_axis='y')
    # 转到立面（宽 X，高 Z，厚 Y）并按 curve 绕 Z 轴轻弯
    V3 = np.column_stack([Vp[:, 0], -Vp[:, 2], Vp[:, 1] + h * 0.5])
    c = float(curve)
    if abs(c) > 1e-4:
        V3[:, 1] += c * ((V3[:, 0] / max(w * 0.5, 1e-4)) ** 2) * (w * 0.28)
    parts = [_wrap_part(f'{name}_plate', V3, Fp, UVp, sk, at=at, dir=dir, rot=rot, bone=bone, sharp=28.0)]
    if rivets and int(rivets) > 0:
        r_r = min(w, h) * 0.075
        rx_o, rz_o = w * 0.36, h * 0.34
        r_pos = [(-rx_o, rz_o), (rx_o, rz_o), (-rx_o, -rz_o), (rx_o, -rz_o)]
        if int(rivets) >= 6:
            r_pos += [(0.0, rz_o), (0.0, -rz_o)]
        r_items = []
        for px, pz in r_pos[:int(rivets)]:
            py = -t * 0.46 + (c * ((px / max(w * 0.5, 1e-4)) ** 2) * (w * 0.28) if abs(c) > 1e-4 else 0.0)
            r_items.append(_sphere_mesh((px, py, pz + h * 0.5), r_r, rings=5, segs=8, sy=0.55))
        Vr, Fr, UVr = _merge_raw(r_items)
        parts.append(_wrap_part(f'{name}_rivets', Vr, Fr, UVr, sk_r, at=at, dir=dir, rot=rot, bone=bone))
    return parts if len(parts) > 1 else parts[0]


def gear(at=(0, 0, 0), dir=None, rot=None, size=0.28, teeth=8, thick=0.06, hole=0.34,
         skin=None, col=None, bone=None, name='gear'):
    """实心穿孔倒角齿轮（真通孔 + 梯形粗齿 + 中央凸轮毂，sharp=28，齿轮甲虫/猫头鹰同款）"""
    sk = _make_skin(skin, col, lambda: Skin('#e5aa38', tip('#ffd970', start=0.65, soft=0.22),
                                            root('#a8721b', end=0.25, soft=0.18)))
    R = float(size) * 0.5
    n_t = max(5, int(teeth))
    r_tip = R
    r_root = R * 0.76
    r_hole = R * float(np.clip(hole, 0.16, 0.55))
    h = float(thick) * 0.5
    bv = min(h * 0.26, (r_tip - r_root) * 0.28)

    # 每齿 4 个角度点构成外轮廓（根→前坡→顶→后坡），总共 K = 4 * n_t 个顶点
    K = 4 * n_t
    step = 2.0 * math.pi / n_t
    outer = []
    inner = []
    for i in range(n_t):
        a0 = i * step
        for frac, rad in ((0.0, r_root), (0.18, r_tip), (0.52, r_tip), (0.70, r_root)):
            a = a0 + frac * step
            outer.append([rad * math.cos(a), rad * math.sin(a)])
            inner.append([r_hole * math.cos(a), r_hole * math.sin(a)])
    O = np.asarray(outer, dtype=float)
    I = np.asarray(inner, dtype=float)
    O_in = O * ((r_root - bv) / r_root)
    I_out = I * ((r_hole + bv) / r_hole)

    # 8 圈环形截面闭合扫掠（绕截面闭合）：底外→侧下→侧上→顶外→顶内→孔上→孔下→底内
    ring_specs = [
        (O_in, -h), (O, -h + bv), (O, h - bv), (O_in, h),
        (I_out, h), (I, h - bv), (I, -h + bv), (I_out, -h),
    ]
    R_arr = np.asarray([np.column_stack([xy, np.full(K, z)]) for xy, z in ring_specs], dtype=float)
    # 沿环面轴：M=8（截面闭合），K=周向；把 (M, K, 3) 转成沿截面闭合的扫掠
    verts = R_arr.reshape(len(ring_specs) * K, 3)
    M = len(ring_specs)
    faces = []
    for i in range(M):
        i1 = (i + 1) % M
        for j in range(K):
            j1 = (j + 1) % K
            faces.append([i * K + j, i * K + j1, i1 * K + j1, i1 * K + j])
    faces = _ensure_outward(verts, faces)
    # 径向 u（中心到齿尖 0..1）
    r_d = np.linalg.norm(verts[:, :2], axis=1)
    u = np.clip((r_d - r_hole) / max(r_tip - r_hole, 1e-4), 0.0, 1.0)
    v = (np.arctan2(verts[:, 1], verts[:, 0]) / (2.0 * math.pi)) % 1.0
    UV = np.column_stack([u, v]).astype(F32)
    return _wrap_part(name, verts, faces, UV, sk, at=at, dir=dir, rot=rot, bone=bone, sharp=28.0)


def pipe(at=(0, 0, 0), dir=None, rot=None, pts=None, size=0.40, r=0.048, flanges=True,
         skin=None, col=None, bone=None, bones=None, name='pipe'):
    """弯头工业金属管（带两头及转折处法兰盘，sharp=30）"""
    sk = _make_skin(skin, col, lambda: Skin('#7c8b99', tip('#b0bec9', start=0.72, soft=0.18),
                                            root('#525e6b', end=0.22, soft=0.16)))
    L = float(size)
    r0 = float(r)
    if pts is None:
        pts = [[0, 0, 0], [0, 0, L * 0.52], [0, -L * 0.14, L * 0.80], [0, -L * 0.44, L * 0.86]]
    else:
        pts = [list(p) for p in pts]
    items = [_tube_mesh(pts, r0, segs=12, samples=16, round_cap=0.25)]
    if flanges:
        C = catmull(pts, 16)
        T, _, _ = frames(C)
        for idx in (0, len(C) // 2, len(C) - 1):
            rz = [(0.0, -r0 * 0.25), (r0 * 1.42, -r0 * 0.25), (r0 * 1.46, 0.0),
                  (r0 * 1.42, r0 * 0.25), (0.0, r0 * 0.25)]
            Vf, Ff, UVf = _lathe_mesh(rz, segs=12)
            Vf = _xform_raw(Vf, R=_dir_mat(T[idx]), t=C[idx])
            items.append((Vf, Ff, UVf))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones, sharp=30.0)


def lamp(at=(0, 0, 0), dir=None, rot=None, size=0.34, style='lantern',
         skin=None, col=None, glow_skin=None, glow=0.92, bone=None, name='lamp'):
    """复古灯笼 / 路灯头（金属底座 + 四柱灯框 + 尖顶盖 + 发光暖黄灯芯）"""
    sk_f = _make_skin(skin, col, lambda: Skin('#4b5463', tip('#727f91', start=0.70, soft=0.22)))
    sk_g = glow_skin or Skin('#fff078', tip('#ffbe3b', start=0.70, soft=0.25), glow=glow, shade=0.0)
    L = float(size)
    r_b = L * 0.26
    # 底座 + 尖顶帽 + 顶挂环
    rz_base = [(0.0, 0.0), (r_b * 1.05, 0.0), (r_b * 0.92, L * 0.14), (0.0, L * 0.16)]
    rz_roof = [(0.0, L * 0.68), (r_b * 1.28, L * 0.68), (r_b * 0.85, L * 0.82),
               (r_b * 0.25, L * 0.92), (r_b * 0.18, L * 0.98), (0.0, L * 1.02)]
    items = [_lathe_mesh(rz_base, segs=6), _lathe_mesh(rz_roof, segs=6)]
    # 4 根粗灯框柱
    for i in range(4):
        a = math.pi * 0.25 + i * math.pi * 0.5
        p0 = [r_b * 0.82 * math.cos(a), r_b * 0.82 * math.sin(a), L * 0.12]
        p1 = [r_b * 0.98 * math.cos(a), r_b * 0.98 * math.sin(a), L * 0.70]
        items.append(_tube_mesh([p0, p1], L * 0.032, segs=6, samples=4))
    Vf, Ff, UVf = _merge_raw(items)
    # 发光玻璃芯
    rz_core = [(0.0, L * 0.14), (r_b * 0.72, L * 0.16), (r_b * 0.82, L * 0.44),
               (r_b * 0.78, L * 0.68), (0.0, L * 0.70)]
    Vg, Fg, UVg = _lathe_mesh(rz_core, segs=10)
    return [
        _wrap_part(f'{name}_frame', Vf, Ff, UVf, sk_f, at=at, dir=dir, rot=rot, bone=bone, sharp=30.0),
        _wrap_part(f'{name}_glow', Vg, Fg, UVg, sk_g, at=at, dir=dir, rot=rot, bone=bone, glow=glow),
    ]


def bulb(at=(0, 0, 0), dir=None, rot=None, size=0.24, skin=None, col=None,
         base_skin=None, glow=0.92, bone=None, name='bulb'):
    """圆胖发光灯泡（螺纹金属底 + 亮黄玻璃球，灯泡怪/电鼠同款）"""
    sk_g = _make_skin(skin, col, lambda: Skin('#fff275', tip('#ffffff', start=0.60, soft=0.30), glow=glow, shade=0.0))
    sk_b = base_skin or Skin('#7e8c9c', stripes('#596573', by='u', count=3, width=0.38, soft=0.02))
    L = float(size)
    rz_base = [
        (0.0, 0.0), (L * 0.15, 0.0), (L * 0.22, L * 0.08), (L * 0.20, L * 0.16),
        (L * 0.23, L * 0.24), (L * 0.21, L * 0.32), (0.0, L * 0.34),
    ]
    rz_glass = [
        (0.0, L * 0.28), (L * 0.21, L * 0.32), (L * 0.29, L * 0.44), (L * 0.38, L * 0.62),
        (L * 0.37, L * 0.80), (L * 0.26, L * 0.94), (0.0, L),
    ]
    Vb, Fb, UVb = _lathe_mesh(rz_base, segs=12)
    Vg, Fg, UVg = _lathe_mesh(rz_glass, segs=14)
    return [
        _wrap_part(f'{name}_base', Vb, Fb, UVb, sk_b, at=at, dir=dir, rot=rot, bone=bone, sharp=32.0),
        _wrap_part(f'{name}_glass', Vg, Fg, UVg, sk_g, at=at, dir=dir, rot=rot, bone=bone, glow=glow),
    ]


def plug_cable(at=(0, 0, 0), dir=None, rot=None, pts=None, size=0.44, r=0.024,
               skin=None, col=None, bone=None, bones=None, name='plug_cable'):
    """电线与两脚插头（弯曲电缆 + 绝缘握头 + 金属双片）"""
    sk_c = _make_skin(skin, col, lambda: Skin('#383e4c'))
    sk_m = Skin('#dce2ec')
    L = float(size)
    r0 = float(r)
    if pts is None:
        pts = [[0, 0, 0], [L * 0.08, 0, L * 0.28], [-L * 0.12, 0, L * 0.60], [0, 0, L * 0.82]]
    Vt, Ft, UVt = _tube_mesh(pts, r0, segs=8, samples=14)
    p_end = np.asarray(pts[-1], dtype=float)
    t_dir = unit(p_end - np.asarray(pts[-2], dtype=float))
    ps = max(r0 * 2.2, 0.052)
    Vb, Fb, UVb = _box_mesh((0, 0, ps * 0.65), (ps * 0.86, ps * 0.54, ps * 0.72), bevel=ps * 0.18)
    Vb = _xform_raw(Vb, R=_dir_mat(t_dir), t=p_end)
    prongs = [_box_mesh((sgn * ps * 0.36, 0.0, ps * 1.72), (ps * 0.11, ps * 0.22, ps * 0.45), bevel=ps * 0.03, segs=1)
              for sgn in (-1.0, 1.0)]
    Vp, Fp, UVp = _merge_raw(prongs)
    Vp = _xform_raw(Vp, R=_dir_mat(t_dir), t=p_end)
    u_tip = np.ones(len(Vp), dtype=F32)
    u_blk = np.ones(len(Vb), dtype=F32)
    return [
        _wrap_part(f'{name}_cord', Vt, Ft, UVt, sk_c, at=at, dir=dir, rot=rot, bone=bone, bones=bones),
        _wrap_part(f'{name}_plug', Vb, Fb, UVb, sk_c, at=at, dir=dir, rot=rot, bone=bone, bones=bones, sharp=30.0, u_override=u_blk),
        _wrap_part(f'{name}_prongs', Vp, Fp, UVp, sk_m, at=at, dir=dir, rot=rot, bone=bone, bones=bones, sharp=28.0, u_override=u_tip),
    ]


def candle(at=(0, 0, 0), dir=None, rot=None, size=0.28, r=0.048, lit=True, drips=True,
           skin=None, col=None, bone=None, name='candle'):
    """融蜡生日蜡烛（柱身 + 垂泪滴蜡边 + 灯芯 + 可选发光双层火苗）"""
    sk_w = _make_skin(skin, col, lambda: Skin('#fff4d4', root('#ebd7a7', end=0.22, soft=0.18)))
    L = float(size)
    r0 = float(r)
    h_w = L * 0.68
    rz = [(0.0, 0.0), (r0 * 1.02, 0.0), (r0, h_w * 0.5), (r0 * 1.04, h_w * 0.94),
          (r0 * 0.92, h_w), (0.0, h_w * 0.97)]
    items = [_lathe_mesh(rz, segs=12)]
    if drips:
        for a, dl in ((0.4, 0.24), (2.2, 0.18), (4.3, 0.28)):
            px, py = math.cos(a) * r0 * 0.96, math.sin(a) * r0 * 0.96
            items.append(_tube_mesh([[px, py, h_w * 0.94], [px * 1.05, py * 1.05, h_w * (0.94 - dl)]],
                                    [r0 * 0.24, r0 * 0.28], segs=6, samples=4))
    Vw, Fw, UVw = _merge_raw(items)
    Vwk, Fwk, UVwk = _tube_mesh([[0, 0, h_w * 0.95], [0, 0, h_w + L * 0.07]], r0 * 0.14, segs=6, samples=4)
    out = [
        _wrap_part(f'{name}_wax', Vw, Fw, UVw, sk_w, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_wick', Vwk, Fwk, UVwk, Skin('#3d312c'), at=at, dir=dir, rot=rot, bone=bone),
    ]
    if lit:
        R = _compose_rot(dir, rot)
        f_pos = np.array([0.0, 0.0, h_w + L * 0.05]) @ R.T + np.asarray(at, dtype=float)
        out.extend(flame(at=f_pos, dir=R @ np.array([0, 0, 1.0]), size=L * 0.34, tongues=1,
                         curl=0.14, bone=bone, name=f'{name}_flame'))
    return out


# ==============================================================================
# 2. 蛋糕、锅、热气球、篮子、沙漏、风筝、小船、城堡塔、卷轴
# ==============================================================================

def cake_tier(at=(0, 0, 0), dir=None, rot=None, size=0.36, height=0.20, cherries=6,
              frosting_col='#ff8fb8', skin=None, col=None, bone='body', name='cake_tier'):
    """奶油蛋糕层（厚海绵胚 + 波浪滴落糖霜帽 + 一圈亮红樱桃，蛋糕怪同款）"""
    sk_c = _make_skin(skin, col, lambda: Skin('#fff0c2', speckles('#e3c486', density=26.0, radius=0.18, fill=0.55)))
    sk_f = Skin(frosting_col, tip('#ffc2db', start=0.65, soft=0.25))
    sk_ch = Skin('#e63546', tip('#ff7888', start=0.65, soft=0.25))
    R = float(size) * 0.5
    H = float(height)
    # 蛋糕胚
    rz_c = [(0.0, 0.0), (R * 0.96, 0.0), (R, H * 0.08), (R, H * 0.88), (R * 0.94, H), (0.0, H)]
    Vc, Fc, UVc = _lathe_mesh(rz_c, segs=14)
    # 波浪垂边厚糖霜帽
    rz_f = [
        (R * 0.96, H * 0.58), (R * 1.08, H * 0.60), (R * 1.10, H * 0.78),
        (R * 1.06, H * 0.98), (R * 0.96, H * 1.08), (0.0, H * 1.10),
    ]
    segs = 18
    th = np.linspace(0.0, 2.0 * math.pi, segs, endpoint=False)
    rings = []
    for k_i, (rr, zz) in enumerate(rz_f[:-1]):
        ring = []
        for a in th:
            drip = (H * 0.14 * math.sin(6.0 * a)) if k_i <= 1 else (H * 0.05 * math.sin(6.0 * a) if k_i == 2 else 0.0)
            ring.append([rr * math.cos(a), rr * math.sin(a), zz + drip])
        rings.append(ring)
    rings.append([[R * 0.15 * math.cos(a), R * 0.15 * math.sin(a), H * 1.10] for a in th])
    Vf, Ff, UVf = _sweep_rings(np.asarray(rings, dtype=float), cap0=True, cap1=True)
    parts = [
        _wrap_part(f'{name}_sponge', Vc, Fc, UVc, sk_c, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_frosting', Vf, Ff, UVf, sk_f, at=at, dir=dir, rot=rot, bone=bone),
    ]
    if cherries and int(cherries) > 0:
        n_ch = int(cherries)
        ch_items, st_items = [], []
        cr = R * 0.18
        for i in range(n_ch):
            a = 2.0 * math.pi * i / n_ch
            px, py = math.cos(a) * R * 0.72, math.sin(a) * R * 0.72
            ch_items.append(_sphere_mesh((px, py, H * 1.08 + cr * 0.75), cr, rings=5, segs=7))
            st_items.append(_tube_mesh([[px, py, H * 1.08 + cr * 1.4],
                                        [px * 1.08, py * 1.08, H * 1.08 + cr * 2.5]], cr * 0.18, segs=4, samples=3, round_cap=0.2))
        Vch, Fch, UVch = _merge_raw(ch_items)
        Vst, Fst, UVst = _merge_raw(st_items)
        parts.append(_wrap_part(f'{name}_cherries', Vch, Fch, UVch, sk_ch, at=at, dir=dir, rot=rot, bone=bone))
        parts.append(_wrap_part(f'{name}_stems', Vst, Fst, UVst, Skin('#5e3b24'), at=at, dir=dir, rot=rot, bone=bone))
    return parts


def pot(at=(0, 0, 0), dir=None, rot=None, size=0.32, lid=True, handles=True,
        skin=None, col=None, lid_skin=None, bone='body', name='pot'):
    """圆滚滚小炖锅 / 陶罐（厚卷口 + 双耳提手 + 可选圆钮锅盖，火锅怪同款）"""
    sk = _make_skin(skin, col, lambda: Skin('#d94b3d', root('#9e2c24', end=0.25, soft=0.18)))
    sk_l = lid_skin or Skin('#e85f4f', tip('#ff8f78', start=0.65, soft=0.22))
    R = float(size) * 0.5
    H = float(size) * 0.72
    rz_p = [
        (0.0, 0.0), (R * 0.70, 0.0), (R * 0.96, H * 0.18), (R * 1.02, H * 0.50),
        (R * 0.96, H * 0.84), (R * 1.08, H * 0.94), (R * 1.06, H), (R * 0.86, H), (0.0, H * 0.90),
    ]
    items = [_lathe_mesh(rz_p, segs=16)]
    if handles:
        for sgn in (1.0, -1.0):
            h_pts = [
                [sgn * R * 0.92, 0.0, H * 0.76],
                [sgn * R * 1.28, 0.0, H * 0.74],
                [sgn * R * 1.26, 0.0, H * 0.50],
                [sgn * R * 0.94, 0.0, H * 0.52],
            ]
            items.append(_tube_mesh(h_pts, R * 0.10, segs=7, samples=10))
    Vp, Fp, UVp = _merge_raw(items)
    out = [_wrap_part(f'{name}_body', Vp, Fp, UVp, sk, at=at, dir=dir, rot=rot, bone=bone)]
    if lid:
        rz_l = [(0.0, H * 0.94), (R * 1.04, H * 0.94), (R * 0.96, H * 1.12),
                (R * 0.56, H * 1.26), (R * 0.18, H * 1.30), (R * 0.24, H * 1.42), (0.0, H * 1.46)]
        Vl, Fl, UVl = _lathe_mesh(rz_l, segs=16)
        out.append(_wrap_part(f'{name}_lid', Vl, Fl, UVl, sk_l, at=at, dir=dir, rot=rot, bone=bone))
    return out if len(out) > 1 else out[0]


def basket(at=(0, 0, 0), dir=None, rot=None, size=0.26, handle=True,
           skin=None, col=None, bone=None, name='basket'):
    """厚实编织野餐篮（斜口桶 + 粗卷边 + 弧形提梁，野餐鼠/热气球吊篮款）"""
    sk = _make_skin(skin, col, lambda: Skin('#c99252',
                                            stripes('#996934', by='u', count=5, width=0.32, soft=0.02),
                                            tip('#e3b374', start=0.80, soft=0.12)))
    R = float(size) * 0.5
    H = float(size) * 0.62
    rz = [
        (0.0, 0.0), (R * 0.72, 0.0), (R * 0.86, H * 0.35), (R * 0.98, H * 0.82),
        (R * 1.10, H * 0.92), (R * 1.06, H), (R * 0.86, H), (0.0, H * 0.82),
    ]
    items = [_lathe_mesh(rz, segs=14, sx=1.10, sy=0.92)]
    if handle:
        h_pts = [
            [-R * 1.04, 0.0, H * 0.90],
            [-R * 0.92, 0.0, H * 1.68],
            [0.0, 0.0, H * 1.98],
            [R * 0.92, 0.0, H * 1.68],
            [R * 1.04, 0.0, H * 0.90],
        ]
        items.append(_tube_mesh(h_pts, R * 0.11, segs=8, samples=14))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


def balloon(at=(0, 0, 0), dir=None, rot=None, size=0.40, style='hotair', basket_on=True,
            skin=None, col=None, basket_skin=None, bone=None, name='balloon'):
    """彩色热气球 / 派对气球（鼓鼓分瓣球囊 + 吊绳 + 可选小藤篮，热气球怪款）"""
    sk = _make_skin(skin, col, lambda: Skin('#ff6b54',
                                            stripes('#ffd84d', by='u', count=4, width=0.38, soft=0.015),
                                            tip('#48b5e8', start=0.72, soft=0.04)))
    L = float(size)
    if style == 'party':
        rz = [(0.0, 0.0), (L * 0.08, 0.0), (L * 0.05, L * 0.08), (L * 0.24, L * 0.24),
              (L * 0.36, L * 0.56), (L * 0.34, L * 0.80), (L * 0.20, L * 0.96), (0.0, L)]
        V, F, UV = _lathe_mesh(rz, segs=16)
        return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)

    # 热气球：吊篮在底 z=0，球囊在高处
    z0 = L * 0.34 if basket_on else 0.0
    eh = L * (0.66 if basket_on else 1.0)
    rz = [
        (0.0, z0), (eh * 0.16, z0), (eh * 0.20, z0 + eh * 0.10), (eh * 0.36, z0 + eh * 0.30),
        (eh * 0.50, z0 + eh * 0.58), (eh * 0.48, z0 + eh * 0.80), (eh * 0.30, z0 + eh * 0.95),
        (0.0, z0 + eh),
    ]
    Ve, Fe, UVe = _lathe_mesh(rz, segs=16, wave=(0.045, 8.0))
    parts = [_wrap_part(f'{name}_envelope', Ve, Fe, UVe, sk, at=at, dir=dir, rot=rot, bone=bone)]
    if basket_on:
        sk_b = basket_skin or Skin('#c48c4d', stripes('#8f6030', by='u', count=4, width=0.35, soft=0.02))
        br = L * 0.14
        bh = L * 0.18
        rz_b = [(0.0, 0.0), (br * 0.82, 0.0), (br, bh * 0.92), (br * 1.10, bh), (0.0, bh * 0.90)]
        b_items = [_lathe_mesh(rz_b, segs=10)]
        for i in range(4):
            a = math.pi * 0.25 + i * math.pi * 0.5
            p0 = [br * 0.92 * math.cos(a), br * 0.92 * math.sin(a), bh * 0.95]
            p1 = [eh * 0.18 * math.cos(a), eh * 0.18 * math.sin(a), z0 + eh * 0.08]
            b_items.append(_tube_mesh([p0, p1], L * 0.012, segs=5, samples=4))
        Vb, Fb, UVb = _merge_raw(b_items)
        parts.append(_wrap_part(f'{name}_basket', Vb, Fb, UVb, sk_b, at=at, dir=dir, rot=rot, bone=bone))
    return parts


def hourglass(at=(0, 0, 0), dir=None, rot=None, size=0.38, skin=None, col=None,
              frame_skin=None, sand_skin=None, bone='body', name='hourglass'):
    """精致玩具沙漏（上下木/铜圆盖 + 三支柱 + 束腰双泡玻璃 + 发光金沙，时间芽怪款）"""
    sk_g = _make_skin(skin, col, lambda: Skin('#9de6d4', tip('#d6fff4', start=0.60, soft=0.25), glow=0.18))
    sk_f = frame_skin or Skin('#d9a441', root('#9e6f20', end=0.25, soft=0.16))
    sk_s = sand_skin or Skin('#ffd954', tip('#fff2a6', start=0.65, soft=0.25), glow=0.45)
    H = float(size)
    R = H * 0.32
    # 上下圆盘盖 + 3 根外框柱
    rz_bot = [(0.0, 0.0), (R * 1.06, 0.0), (R * 1.08, H * 0.07), (R * 0.96, H * 0.10), (0.0, H * 0.10)]
    rz_top = [(0.0, H * 0.90), (R * 0.96, H * 0.90), (R * 1.08, H * 0.93), (R * 1.06, H), (0.0, H)]
    f_items = [_lathe_mesh(rz_bot, segs=16), _lathe_mesh(rz_top, segs=16)]
    for i in range(3):
        a = 2.0 * math.pi * i / 3.0 + math.pi / 6.0
        px, py = math.cos(a) * R * 0.94, math.sin(a) * R * 0.94
        f_items.append(_tube_mesh([[px, py, H * 0.06], [px, py, H * 0.94]], R * 0.085, segs=7, samples=4))
    Vf, Ff, UVf = _merge_raw(f_items)
    # 束腰玻璃泡
    rz_gl = [
        (0.0, H * 0.10), (R * 0.78, H * 0.11), (R * 0.84, H * 0.26), (R * 0.56, H * 0.41),
        (R * 0.18, H * 0.50), (R * 0.56, H * 0.59), (R * 0.84, H * 0.74), (R * 0.78, H * 0.89), (0.0, H * 0.90),
    ]
    Vg, Fg, UVg = _lathe_mesh(rz_gl, segs=16)
    # 底部流沙堆（略大于下腰带方便发光清晰）
    rz_sd = [(0.0, H * 0.11), (R * 0.68, H * 0.12), (R * 0.52, H * 0.22), (R * 0.14, H * 0.34), (0.0, H * 0.36)]
    Vs, Fs, UVs = _lathe_mesh(rz_sd, segs=12)
    return [
        _wrap_part(f'{name}_frame', Vf, Ff, UVf, sk_f, at=at, dir=dir, rot=rot, bone=bone, sharp=32.0),
        _wrap_part(f'{name}_glass', Vg, Fg, UVg, sk_g, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_sand', Vs, Fs, UVs, sk_s, at=at, dir=dir, rot=rot, bone=bone, glow=0.45),
    ]


def kite(at=(0, 0, 0), dir=None, rot=None, size=0.38, tail=True, bows=3,
         skin=None, col=None, spar_skin=None, bone=None, bones=None, name='kite'):
    """菱形风筝（倒角厚菱面 + 十字骨架 + 飘带与蝴蝶结尾，纸风筝怪同款）"""
    sk = _make_skin(skin, col, lambda: Skin('#ffda47', tip('#ff7854', start=0.58, soft=0.04),
                                            root('#4dc3f0', end=0.42, soft=0.04)))
    sk_s = spar_skin or Skin('#a67546')
    L = float(size)
    poly = np.array([[0.0, -L * 0.55], [L * 0.38, L * 0.08], [0.0, L * 0.45], [-L * 0.38, L * 0.08]], dtype=float)
    Vk, Fk, UVk = _extrude_poly(poly, thick=L * 0.065, bevel=L * 0.020, dome=L * 0.025,
                                center=(0.0, L * 0.04), inset_mode='radial', u_axis='y')
    # 竖立到 X-Z 平面（正面朝 -Y）
    V3 = np.column_stack([Vk[:, 0], -Vk[:, 2], Vk[:, 1] + L * 0.55])
    # 十字竹骨架（略凸于背面 +Y）
    s_items = [
        _tube_mesh([[0, L * 0.025, L * 0.02], [0, L * 0.025, L * 0.98]], L * 0.020, segs=6, samples=4),
        _tube_mesh([[-L * 0.36, L * 0.025, L * 0.63], [L * 0.36, L * 0.025, L * 0.63]], L * 0.020, segs=6, samples=4),
    ]
    out = [
        _wrap_part(f'{name}_sail', V3, Fk, UVk, sk, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_spars', *_merge_raw(s_items), sk_s, at=at, dir=dir, rot=rot, bone=bone),
    ]
    if tail:
        t_pts = [[0, 0, L * 0.02], [L * 0.10, L * 0.06, -L * 0.20], [-L * 0.10, L * 0.10, -L * 0.44], [L * 0.06, L * 0.12, -L * 0.64]]
        t_items = [_tube_mesh(t_pts, L * 0.016, segs=6, samples=12)]
        C = catmull(t_pts, 16)
        for i in range(max(0, int(bows))):
            u = 0.28 + 0.56 * (i / max(int(bows) - 1, 1)) if bows > 1 else 0.5
            idx = min(int(round(u * (len(C) - 1))), len(C) - 1)
            for sgn in (-1.0, 1.0):
                t_items.append(_sphere_mesh(C[idx] + np.array([sgn * L * 0.045, 0.0, 0.0]), L * 0.042,
                                            rings=5, segs=7, sx=1.25, sy=0.55, sz=0.75))
        Vt, Ft, UVt = _merge_raw(t_items)
        out.append(_wrap_part(f'{name}_tail', Vt, Ft, UVt, Skin('#ff6b81'), at=at, dir=dir, rot=rot, bone=bone, bones=bones))
    return out


def ship_hull(at=(0, 0, 0), dir=None, rot=None, size=0.46, sail=True, mast=True,
              skin=None, col=None, sail_skin=None, bone='body', name='ship_hull'):
    """玩具木帆船（圆润木船体 + 船首斜桅 + 桅杆瞭望桶 + 鼓风厚方帆，幽灵船怪同款）"""
    sk_w = _make_skin(skin, col, lambda: Skin('#8c5b3a', wood('#6b4126', scale=size * 0.16),
                                              tip('#ad764d', start=0.72, soft=0.18)))
    sk_s = sail_skin or Skin('#f5efe0', root('#d9cebc', end=0.20, soft=0.16))
    L = float(size)
    # 胖圆船体（沿前后 Y 方向：船头 -Y、船尾 +Y，船舷微微上翘）
    nu = 10
    ts = np.linspace(0.0, 1.0, nu)
    ys = (ts - 0.5) * L * 1.15
    ws = L * 0.36 * (np.sin(ts * math.pi) ** 0.58 + 0.14 * ts)
    ws[0] = L * 0.05; ws[-1] = L * 0.22
    hs = L * 0.30 * (0.85 + 0.25 * (ts ** 1.4))
    z_keel = L * 0.06 * ((2.0 * ts - 1.0) ** 2)
    # 每站画 10 点船体 U 形闭环（底龙骨→右舷→右舷顶→甲板→左舷顶→左舷）
    rings = []
    for i in range(nu):
        w, h, y, z0 = ws[i], hs[i], ys[i], z_keel[i]
        ring = [
            [0.0, y, z0],
            [w * 0.72, y, z0 + h * 0.18],
            [w * 1.00, y, z0 + h * 0.62],
            [w * 1.04, y, z0 + h * 1.00],
            [w * 0.82, y, z0 + h * 0.94],
            [0.0, y, z0 + h * 0.80],
            [-w * 0.82, y, z0 + h * 0.94],
            [-w * 1.04, y, z0 + h * 1.00],
            [-w * 1.00, y, z0 + h * 0.62],
            [-w * 0.72, y, z0 + h * 0.18],
        ]
        rings.append(ring)
    w_items = [_sweep_rings(np.asarray(rings, dtype=float), cap0=True, cap1=True)]
    # 船首斜桅
    w_items.append(_tube_mesh([[0, -L * 0.44, L * 0.24], [0, -L * 0.76, L * 0.44]], [L * 0.048, L * 0.028], segs=7, samples=5))
    if mast:
        # 主桅 + 横桁 + 顶部瞭望桶
        w_items.append(_tube_mesh([[0, L * 0.02, L * 0.22], [0, L * 0.02, L * 1.08]], [L * 0.044, L * 0.030], segs=8, samples=6))
        w_items.append(_tube_mesh([[-L * 0.48, -L * 0.02, L * 0.84], [L * 0.48, -L * 0.02, L * 0.84]], L * 0.026, segs=7, samples=5))
        rz_crow = [(0.0, L * 0.92), (L * 0.12, L * 0.92), (L * 0.15, L * 1.05), (L * 0.12, L * 1.06), (0.0, L * 0.99)]
        w_items.append(_lathe_mesh(rz_crow, segs=10))
    Vw, Fw, UVw = _merge_raw(w_items)
    out = [_wrap_part(f'{name}_hull', Vw, Fw, UVw, sk_w, at=at, dir=dir, rot=rot, bone=bone)]
    if sail and mast:
        # 饱满鼓风厚方帆（宽大舒展，迎风向 -Y 鼓起）
        nu_s = 7
        ts_s = np.linspace(0.0, 1.0, nu_s)
        sp_s = np.column_stack([
            np.zeros(nu_s),
            -L * 0.03 - L * 0.19 * np.sin(ts_s * math.pi),
            L * (0.34 + 0.49 * ts_s),
        ])
        w_s = L * 0.44 * (0.94 + 0.08 * np.sin(ts_s * math.pi))
        Vs, Fs, UVs = _pillow_blade(sp_s, w_s, w_s, np.full(nu_s, L * 0.048), segs_v=8)
        out.append(_wrap_part(f'{name}_sail', Vs, Fs, UVs, sk_s, at=at, dir=dir, rot=rot, bone=bone))
    return out


def castle_tower(at=(0, 0, 0), dir=None, rot=None, size=0.44, radius=0.14, merlons=6,
                 roof=False, skin=None, col=None, roof_skin=None, bone='body', name='castle_tower'):
    """城堡箭塔（微收塔身 + 外扩女墙 + 一圈实心城垛齿 + 可选尖锥塔顶）"""
    sk = _make_skin(skin, col, lambda: Skin('#b5aba0', bricks('#948a80', mortar='#d4ccc2', size=(size * 0.28, size * 0.14)),
                                            root('#7d746b', end=0.18, soft=0.14)))
    H = float(size)
    R = float(radius)
    h_body = H * (0.68 if roof else 0.86)
    rz = [
        (0.0, 0.0), (R * 1.12, 0.0), (R * 1.08, h_body * 0.14), (R * 0.96, h_body * 0.80),
        (R * 1.14, h_body * 0.86), (R * 1.14, h_body), (0.0, h_body),
    ]
    items = [_lathe_mesh(rz, segs=12)]
    # 实心城垛垛口齿
    n_m = max(4, int(merlons))
    mw = (2.0 * math.pi * R * 1.05 / n_m) * 0.30
    mh = H * 0.11
    for i in range(n_m):
        a = 2.0 * math.pi * i / n_m
        Vm, Fm, UVm = _box_mesh((0, 0, 0), (mw, R * 0.18, mh * 0.5), bevel=min(mw, mh) * 0.18, segs=1)
        Vm = _xform_raw(Vm, R=_rot_mat((0, 0, math.degrees(a) + 90.0)),
                        t=(math.cos(a) * R * 0.98, math.sin(a) * R * 0.98, h_body + mh * 0.45))
        items.append((Vm, Fm, UVm))
    # 正面拱门框装饰
    Vd, Fd, UVd = _box_mesh((0.0, -R * 1.02, h_body * 0.24), (R * 0.30, R * 0.10, h_body * 0.20), bevel=R * 0.05, segs=1)
    Vt, Ft, UVt = _merge_raw(items)
    parts = [
        _wrap_part(f'{name}_tower', Vt, Ft, UVt, sk, at=at, dir=dir, rot=rot, bone=bone, sharp=32.0),
        _wrap_part(f'{name}_door', Vd, Fd, UVd, Skin('#594436'), at=at, dir=dir, rot=rot, bone=bone, sharp=32.0),
    ]
    if roof:
        sk_r = roof_skin or Skin('#4c6fb8', tip('#789ee0', start=0.60, soft=0.25))
        rz_r = [(0.0, h_body + mh * 0.5), (R * 1.24, h_body + mh * 0.5), (R * 0.65, H * 0.88), (0.0, H * 1.08)]
        Vr, Fr, UVr = _lathe_mesh(rz_r, segs=12)
        parts.append(_wrap_part(f'{name}_roof', Vr, Fr, UVr, sk_r, at=at, dir=dir, rot=rot, bone=bone, sharp=32.0))
    return parts


def scroll(at=(0, 0, 0), dir=None, rot=None, size=0.30, open_amt=0.45,
           skin=None, col=None, rod_skin=None, bone=None, name='scroll'):
    """古卷轴（两卷厚羊皮纸筒 + 木轴圆头 + 展开弧形厚纸页，卷轴怪同款）"""
    sk_p = _make_skin(skin, col, lambda: Skin('#f5e8c8', root('#d9c294', end=0.20, soft=0.14)))
    sk_r = rod_skin or Skin('#8c5a34', tip('#c48852', start=0.65, soft=0.22))
    L = float(size)
    W = L * 0.72
    r_roll = L * 0.14
    span = L * float(np.clip(open_amt, 0.15, 1.0)) * 0.85
    p_items, r_items = [], []
    # 上下两卷纸筒与两端圆木轴
    for zc in (r_roll, r_roll + span):
        p_items.append(_tube_mesh([[-W * 0.5, 0, zc], [W * 0.5, 0, zc]], r_roll, segs=12, samples=6, round_cap=0.15))
        for sgn in (-1.0, 1.0):
            r_items.append(_sphere_mesh((sgn * (W * 0.56), 0.0, zc), r_roll * 0.58, rings=6, segs=9, sx=1.2))
    # 中间展开的厚纸页
    nu = 6
    ts = np.linspace(0.0, 1.0, nu)
    sp = np.column_stack([np.zeros(nu), -r_roll * 0.65 - L * 0.04 * np.sin(ts * math.pi), r_roll + span * ts])
    p_items.append(_pillow_blade(sp, np.full(nu, W * 0.48), np.full(nu, W * 0.48), np.full(nu, L * 0.036), segs_v=8))
    Vp, Fp, UVp = _merge_raw(p_items)
    Vr, Fr, UVr = _merge_raw(r_items)
    return [
        _wrap_part(f'{name}_paper', Vp, Fp, UVp, sk_p, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_rods', Vr, Fr, UVr, sk_r, at=at, dir=dir, rot=rot, bone=bone),
    ]


# ==============================================================================
# 3. 服饰、帽具与穿戴装备
# ==============================================================================

def scarf(at=(0, 0, 0), dir=None, rot=None, radius=0.20, thick=0.056, tail_len=0.26,
          knot=True, skin=None, col=None, bone='body', bones=None, name='scarf'):
    """暖绒围巾（围颈厚圈 + 正面围巾结 + 两片微飘下垂围巾尾，企鹅/熊怪同款）"""
    sk = _make_skin(skin, col, lambda: Skin('#e04848',
                                            stripes('#ffd454', by='u', count=5, width=0.18, u0=0.65, u1=0.95, soft=0.015),
                                            root('#a8282c', end=0.18, soft=0.14)))
    R = float(radius)
    th = float(thick)
    items = [_torus_mesh(R=R, r=th, maj_segs=20, min_segs=9, sx=1.06, sy=0.96, rz_scale=0.82)]
    knot_pos = np.array([R * 0.22, -R * 0.96, -th * 0.10])
    if knot:
        items.append(_sphere_mesh(knot_pos, th * 1.18, rings=6, segs=10, sx=1.15, sy=0.85, sz=0.95))
    # 两条重叠垂尾（朝前下微飘）
    L = float(tail_len)
    for dx, dy, yaw, lf in ((-0.03, -0.02, -14.0, 1.0), (0.045, 0.02, 16.0, 0.80)):
        nu = 8
        ts = np.linspace(0.0, 1.0, nu)
        tl = L * lf
        sp = np.column_stack([
            knot_pos[0] + dx + tl * 0.18 * math.sin(math.radians(yaw)) * ts,
            knot_pos[1] + dy - tl * 0.22 * (ts ** 1.4),
            knot_pos[2] - tl * ts,
        ])
        w_t = th * (0.75 + 0.35 * ts)
        Vt, Ft, UVt = _pillow_blade(sp, w_t, w_t, np.full(nu, th * 0.48), segs_v=8, up=(0.0, -1.0, 0.0))
        UVt[:, 0] = 0.45 + UVt[:, 0] * 0.55
        items.append((Vt, Ft, UVt))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, bones=bones)


def bow(at=(0, 0, 0), dir=None, rot=None, size=0.22, tails=True,
        skin=None, col=None, bone=None, name='bow'):
    """蓬蓬蝴蝶结（圆结心 + 左右鼓鼓双耳环 + 可选双垂丝带尾）"""
    sk = _make_skin(skin, col, lambda: Skin('#f55b7a', tip('#ff9cb0', start=0.65, soft=0.22),
                                            root('#bf3252', end=0.24, soft=0.16)))
    L = float(size)
    items = [_sphere_mesh((0, 0, 0), L * 0.16, rings=6, segs=10, sx=0.92, sy=0.85, sz=1.08)]
    for sgn in (1.0, -1.0):
        # 左右鼓起圆蝶耳
        nu = 7
        ts = np.linspace(0.0, 1.0, nu)
        sp = np.column_stack([sgn * L * 0.50 * ts, -L * 0.04 * np.sin(ts * math.pi), L * 0.08 * np.sin(ts * math.pi)])
        w_l = L * (0.08 + 0.24 * (np.sin(ts * math.pi * 0.85) ** 0.7))
        thk = L * (0.10 + 0.14 * np.sin(ts * math.pi))
        items.append(_pillow_blade(sp, w_l, w_l, thk, fold=-L * 0.03 * np.sin(ts * math.pi), segs_v=8, up=(0.0, -1.0, 0.0)))
        if tails:
            sp_t = np.column_stack([sgn * L * (0.08 + 0.26 * ts), -L * 0.03 * ts, -L * 0.44 * ts])
            wt = L * (0.07 + 0.07 * ts)
            items.append(_pillow_blade(sp_t, wt, wt, np.full(nu, L * 0.045), segs_v=6, up=(0.0, -1.0, 0.0)))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


def neckerchief(at=(0, 0, 0), dir=None, rot=None, radius=0.20, flap_len=0.20,
                skin=None, col=None, bone='body', name='neckerchief'):
    """领巾 / 红领巾（围脖厚卷边 + 领结 + 正面双尖角摆，海盗猫/厨师鼠同款）"""
    sk = _make_skin(skin, col, lambda: Skin('#e03e3e', tip('#ff786b', start=0.68, soft=0.22),
                                            root('#a32424', end=0.20, soft=0.15)))
    R = float(radius)
    th = R * 0.22
    items = [
        _torus_mesh(R=R, r=th, maj_segs=18, min_segs=8, sx=1.08, sy=0.96, rz_scale=0.80),
        _sphere_mesh((0.0, -R * 0.98, -th * 0.15), th * 1.15, rings=6, segs=9, sx=1.10, sy=0.88, sz=0.95),
    ]
    L = float(flap_len)
    for sgn in (-1.0, 1.0):
        nu = 7
        ts = np.linspace(0.0, 1.0, nu)
        sp = np.column_stack([sgn * L * (0.05 + 0.36 * ts), -R * 0.98 - L * 0.18 * ts, -th * 0.20 - L * 0.85 * ts])
        wf = L * 0.26 * (np.sin(ts * math.pi) ** 0.65 + 0.10 * (1.0 - ts))
        wf[-1] = L * 0.025
        items.append(_pillow_blade(sp, wf, wf, np.full(nu, th * 0.55), segs_v=8, up=(0.0, -1.0, 0.0)))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


def crown(at=(0, 0, 0), dir=None, rot=None, size=0.22, points=5, gem_on=True,
          skin=None, col=None, gem_skin=None, bone='head', name='crown'):
    """黄金小皇冠（厚金底环 + 5–6 个尖角顶珠 + 正面宝石，多只王者怪共用）"""
    sk = _make_skin(skin, col, lambda: Skin('#f5be36', tip('#fff08a', start=0.68, soft=0.22),
                                            root('#bf8418', end=0.22, soft=0.14)))
    sk_g = gem_skin or Skin('#e63956', tip('#ff94a8', start=0.60, soft=0.25), glow=0.35)
    R = float(size) * 0.5
    H = float(size) * 0.64
    n_p = max(4, int(points))
    # 用外环 + 内环扫成厚实冠墙（顶沿按正弦波起伏出尖峰）
    K = n_p * 4
    th = np.linspace(0.0, 2.0 * math.pi, K, endpoint=False)
    r_in = R * 0.78
    # 峰高曲线：每个齿处挑高
    peak = 0.5 + 0.5 * np.cos(n_p * th + math.pi * 0.5)
    z_top = H * (0.48 + 0.52 * (peak ** 1.4))
    r_top = R * (1.02 + 0.14 * peak)
    rings = [
        np.column_stack([r_in * np.cos(th), r_in * np.sin(th), np.full(K, 0.0)]),
        np.column_stack([R * 1.04 * np.cos(th), R * 1.04 * np.sin(th), np.full(K, 0.0)]),
        np.column_stack([R * 1.06 * np.cos(th), R * 1.06 * np.sin(th), np.full(K, H * 0.18)]),
        np.column_stack([r_top * np.cos(th), r_top * np.sin(th), z_top]),
        np.column_stack([(r_top - R * 0.16) * np.cos(th), (r_top - R * 0.16) * np.sin(th), z_top]),
        np.column_stack([r_in * np.cos(th), r_in * np.sin(th), np.full(K, H * 0.16)]),
    ]
    # 封闭环壁（绕截面闭合 6 圈）
    R_arr = np.asarray(rings, dtype=float)
    M = len(rings)
    verts = R_arr.reshape(M * K, 3)
    faces = []
    for i in range(M):
        i1 = (i + 1) % M
        for j in range(K):
            j1 = (j + 1) % K
            faces.append([i * K + j, i * K + j1, i1 * K + j1, i1 * K + j])
    faces = _ensure_outward(verts, faces)
    u = np.clip(verts[:, 2] / max(H, 1e-4), 0.0, 1.0)
    v = (np.arctan2(verts[:, 1], verts[:, 0]) / (2.0 * math.pi)) % 1.0
    UV = np.column_stack([u, v]).astype(F32)

    items = [(verts, faces, UV)]
    # 底部圆润金边 + 每个尖顶一颗圆金珠
    items.append(_torus_mesh(R=R * 1.00, r=R * 0.10, maj_segs=20, min_segs=8))
    for i in range(n_p):
        a = (2.0 * math.pi * i - math.pi * 0.5) / n_p
        items.append(_sphere_mesh((math.cos(a) * R * 1.10, math.sin(a) * R * 1.10, H * 1.04), R * 0.14, rings=5, segs=8))
    Vc, Fc, UVc = _merge_raw(items)
    parts = [_wrap_part(f'{name}_gold', Vc, Fc, UVc, sk, at=at, dir=dir, rot=rot, bone=bone, sharp=36.0)]
    if gem_on:
        g_poly = np.array([[0, -R * 0.22], [R * 0.16, 0], [0, R * 0.22], [-R * 0.16, 0]])
        Vg, Fg, UVg = _extrude_poly(g_poly, thick=R * 0.14, bevel=R * 0.04, dome=R * 0.05, u_axis='radial')
        V3 = np.column_stack([Vg[:, 0], -Vg[:, 2] - R * 1.05, Vg[:, 1] + H * 0.36])
        parts.append(_wrap_part(f'{name}_gem', V3, Fg, UVg, sk_g, at=at, dir=dir, rot=rot, bone=bone, sharp=24.0, glow=0.35))
    return parts


def tiara(at=(0, 0, 0), dir=None, rot=None, size=0.22, skin=None, col=None,
          gem_skin=None, bone='head', name='tiara'):
    """前额月牙公主冠（连续光滑的半月冠墙，中央优雅高尖 + 双侧副尖 + 顶部小珠与红宝，玫瑰公主同款）"""
    sk = _make_skin(skin, col, lambda: Skin('#f5dce6', tip('#ffffff', start=0.65, soft=0.22),
                                            root('#c79eb2', end=0.22, soft=0.16)))
    sk_g = gem_skin or Skin('#e8456b', tip('#ff9cb3', start=0.60), glow=0.35)
    R = float(size) * 0.52
    H = float(size) * 0.56
    # 沿前额半圈（-160°..-20°）扫出连续优雅的月牙冠墙（高度随角度起落成三峰）
    M = 19
    angs = np.linspace(-math.pi * 0.88, -math.pi * 0.12, M)
    thk = R * 0.14
    rings = []
    for i, a in enumerate(angs):
        u = i / (M - 1)  # 0..1，0.5 处为正中 -90°
        env = math.sin(u * math.pi) ** 0.72
        # 中央高尖峰 + 左右两座温柔副峰
        d0 = abs(u - 0.50)
        d1 = min(abs(u - 0.28), abs(u - 0.72))
        h_top = H * (0.14 + 0.86 * math.exp(-((d0 / 0.13) ** 2)) + 0.42 * math.exp(-((d1 / 0.10) ** 2))) * env
        h_top = max(h_top, H * 0.14)
        z_bot = 0.0
        ca, sa = math.cos(a), math.sin(a)
        r_out, r_in = R + thk * 0.5, R - thk * 0.5
        # 6 点圆角倒梯形冠墙截面（底部厚实、顶缘优雅收尖）
        t_top = thk * 0.34
        r_to, r_ti = R + t_top, R - t_top
        ring = [
            [r_in * ca, r_in * sa, z_bot],
            [r_out * ca, r_out * sa, z_bot],
            [(r_out + thk * 0.12) * ca, (r_out + thk * 0.12) * sa, z_bot + h_top * 0.38],
            [r_to * ca, r_to * sa, z_bot + h_top],
            [r_ti * ca, r_ti * sa, z_bot + h_top],
            [r_in * ca, r_in * sa, z_bot + h_top * 0.42],
        ]
        rings.append(ring)
    items = [_sweep_rings(np.asarray(rings, dtype=float), cap0=True, cap1=True)]
    # 3 座峰顶各缀一颗精致小圆珠
    for a_deg, ph in ((-90.0, 1.00), (-120.0, 0.56), (-60.0, 0.56)):
        a = math.radians(a_deg)
        items.append(_sphere_mesh((R * math.cos(a), R * math.sin(a), H * ph + R * 0.08), R * 0.095, rings=5, segs=8))
    Vt, Ft, UVt = _merge_raw(items)
    g_poly = np.array([[0, -R * 0.24], [R * 0.16, 0], [0, R * 0.24], [-R * 0.16, 0]])
    Vg, Fg, UVg = _extrude_poly(g_poly, thick=R * 0.14, bevel=R * 0.04, dome=R * 0.04, u_axis='radial')
    V3 = np.column_stack([Vg[:, 0], -Vg[:, 2] - (R + thk * 0.65), Vg[:, 1] + H * 0.38])
    return [
        _wrap_part(f'{name}_band', Vt, Ft, UVt, sk, at=at, dir=dir, rot=rot, bone=bone, sharp=38.0),
        _wrap_part(f'{name}_gem', V3, Fg, UVg, sk_g, at=at, dir=dir, rot=rot, bone=bone, sharp=24.0, glow=0.35),
    ]


def cap(at=(0, 0, 0), dir=None, rot=None, size=0.28, skin=None, col=None,
        visor_skin=None, bone='head', name='cap'):
    """运动鸭舌帽（圆帽顶 + 顶扣 + 厚实弯帽檐朝 -Y）"""
    sk = _make_skin(skin, col, lambda: Skin('#e04b4b', tip('#ff7b70', start=0.65, soft=0.22),
                                            root('#a32a2e', end=0.22, soft=0.14)))
    sk_v = visor_skin or Skin('#364966', tip('#546e94', start=0.65))
    R = float(size) * 0.5
    H = R * 0.92
    rz = [(0.0, 0.0), (R * 0.94, 0.0), (R * 1.02, H * 0.16), (R * 0.98, H * 0.50),
          (R * 0.78, H * 0.82), (R * 0.44, H * 0.96), (0.0, H)]
    c_items = [_lathe_mesh(rz, segs=16, sy=1.08),
               _sphere_mesh((0.0, 0.0, H * 1.02), R * 0.13, rings=5, segs=8, sz=0.65)]
    Vc, Fc, UVc = _merge_raw(c_items)
    # 厚弯曲鸭舌（朝 -Y 伸出）
    nu = 7
    ts = np.linspace(0.0, 1.0, nu)
    sp = np.column_stack([np.zeros(nu), -R * (0.48 + 0.95 * ts), H * (0.14 - 0.10 * (ts ** 1.6))])
    wv = R * (0.86 * (1.0 - 0.48 * (ts ** 1.5)))
    Vv, Fv, UVv = _pillow_blade(sp, wv, wv, np.full(nu, R * 0.14), arch=R * 0.14 * (1.0 - 0.5 * ts),
                                segs_v=8, up=(0.0, 0.0, 1.0))
    return [
        _wrap_part(f'{name}_crown', Vc, Fc, UVc, sk, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_visor', Vv, Fv, UVv, sk_v, at=at, dir=dir, rot=rot, bone=bone),
    ]


def police_cap(at=(0, 0, 0), dir=None, rot=None, size=0.30, skin=None, col=None,
               visor_skin=None, badge_skin=None, bone='head', name='police_cap'):
    """大檐警帽 / 机长帽（深蓝帽墙 + 上扩八角平顶 + 亮黑硬檐 + 正面金徽章，鸟儿飞行员款）"""
    sk = _make_skin(skin, col, lambda: Skin('#365282', root('#233659', end=0.35, soft=0.05)))
    sk_v = visor_skin or Skin('#2a2e38')
    sk_b = badge_skin or Skin('#f5c63d', tip('#fff094', start=0.65))
    R = float(size) * 0.5
    H = R * 0.96
    rz = [(0.0, 0.0), (R * 0.94, 0.0), (R * 0.96, H * 0.34), (R * 1.18, H * 0.72),
          (R * 1.14, H * 0.88), (R * 0.65, H * 0.98), (0.0, H)]
    Vc, Fc, UVc = _lathe_mesh(rz, segs=16, sy=1.08)
    # 亮黑帽檐
    nu = 6
    ts = np.linspace(0.0, 1.0, nu)
    sp = np.column_stack([np.zeros(nu), -R * (0.55 + 0.86 * ts), H * (0.14 - 0.14 * (ts ** 1.4))])
    wv = R * (0.86 * (1.0 - 0.45 * (ts ** 1.5)))
    Vv, Fv, UVv = _pillow_blade(sp, wv, wv, np.full(nu, R * 0.13), arch=R * 0.12, segs_v=8, up=(0.0, 0.0, 1.0))
    # 金色风带 + 正面盾形金徽
    b_items = [
        _torus_mesh(R=R * 0.96, r=R * 0.055, maj_segs=18, min_segs=6, sy=1.08),
    ]
    b_items[0] = (_xform_raw(b_items[0][0], t=(0, 0, H * 0.24)), b_items[0][1], b_items[0][2])
    b_poly = np.array([[0, -R * 0.22], [R * 0.18, 0.0], [R * 0.14, R * 0.18], [-R * 0.14, R * 0.18], [-R * 0.18, 0.0]])
    Vb0, Fb0, UVb0 = _extrude_poly(b_poly, thick=R * 0.10, bevel=R * 0.03, dome=R * 0.03, u_axis='radial')
    Vb0 = np.column_stack([Vb0[:, 0], -Vb0[:, 2] - R * 1.12, Vb0[:, 1] + H * 0.62])
    b_items.append((Vb0, Fb0, UVb0))
    Vb, Fb, UVb = _merge_raw(b_items)
    return [
        _wrap_part(f'{name}_crown', Vc, Fc, UVc, sk, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_visor', Vv, Fv, UVv, sk_v, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_badge', Vb, Fb, UVb, sk_b, at=at, dir=dir, rot=rot, bone=bone),
    ]


def chef_hat(at=(0, 0, 0), dir=None, rot=None, size=0.30, skin=None, col=None,
             bone='head', name='chef_hat'):
    """蓬松大厨师帽（圆筒帽箍 + 5 瓣蓬松云朵高帽顶，厨师鼠同款）"""
    sk = _make_skin(skin, col, lambda: Skin('#fafcff', root('#d9e2ee', end=0.28, soft=0.16)))
    R = float(size) * 0.44
    H = float(size)
    rz_band = [(0.0, 0.0), (R * 0.94, 0.0), (R * 0.98, H * 0.18), (R * 1.04, H * 0.36), (0.0, H * 0.38)]
    items = [_lathe_mesh(rz_band, segs=14),
             _sphere_mesh((0.0, 0.0, H * 0.68), R * 0.98, rings=7, segs=12, sz=0.86)]
    for i in range(5):
        a = 2.0 * math.pi * i / 5.0 + 0.3
        items.append(_sphere_mesh((math.cos(a) * R * 0.72, math.sin(a) * R * 0.72, H * 0.60), R * 0.68, rings=6, segs=10))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


def straw_hat(at=(0, 0, 0), dir=None, rot=None, size=0.40, skin=None, col=None,
              band_skin=None, bone='head', name='straw_hat'):
    """宽檐波浪草帽（宽厚垂檐 + 圆平帽顶 + 亮红缎带，稻草人款）"""
    sk = _make_skin(skin, col, lambda: Skin('#f0be4a',
                                            stripes('#cf9428', by='u', count=7, width=0.26, soft=0.015),
                                            tip('#ffe07d', start=0.72, soft=0.22)))
    sk_b = band_skin or Skin('#d94545')
    R = float(size) * 0.5
    H = R * 0.72
    # 带自然起伏的宽帽檐 + 圆顶
    segs = 22
    th = np.linspace(0.0, 2.0 * math.pi, segs, endpoint=False)
    prof = [
        (R * 0.50, 0.0), (R * 0.85, -H * 0.06), (R * 1.02, -H * 0.08),
        (R * 1.04, H * 0.04), (R * 0.66, H * 0.14), (R * 0.58, H * 0.64),
        (R * 0.44, H * 0.94), (R * 0.16, H),
    ]
    rings = []
    for k_i, (rr, zz) in enumerate(prof):
        w_amp = (H * 0.07) if k_i in (1, 2, 3) else 0.0
        rings.append([[rr * math.cos(a), rr * math.sin(a), zz + w_amp * math.cos(2.0 * a)] for a in th])
    Vh, Fh, UVh = _sweep_rings(np.asarray(rings, dtype=float), cap0=True, cap1=True)
    # 缎带圈
    Vb, Fb, UVb = _torus_mesh(R=R * 0.61, r=H * 0.10, maj_segs=20, min_segs=8, rz_scale=1.25)
    Vb[:, 2] += H * 0.22
    return [
        _wrap_part(f'{name}_straw', Vh, Fh, UVh, sk, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_band', Vb, Fb, UVb, sk_b, at=at, dir=dir, rot=rot, bone=bone),
    ]


def graduation_cap(at=(0, 0, 0), dir=None, rot=None, size=0.32, skin=None, col=None,
                   tassel_skin=None, bone='head', name='graduation_cap'):
    """博士方帽（圆帽托 + 倒角斜方帽板 + 金纽扣与垂穗，学士猫头鹰款）"""
    sk = _make_skin(skin, col, lambda: Skin('#42567a', tip('#6580ad', start=0.65, soft=0.20)))
    sk_t = tassel_skin or Skin('#f5c63d', tip('#ffe885', start=0.60))
    L = float(size)
    R = L * 0.34
    H = L * 0.38
    rz_c = [(0.0, 0.0), (R * 0.96, 0.0), (R, H * 0.45), (R * 0.88, H * 0.95), (0.0, H)]
    Vb, Fb, UVb = _box_mesh((0, 0, H * 1.05), (L * 0.48, L * 0.48, L * 0.045), bevel=L * 0.015, segs=1)
    Vb = _xform_raw(Vb, R=_rot_mat((0.0, 0.0, 45.0)))
    Vc, Fc, UVc = _merge_raw([_lathe_mesh(rz_c, segs=14), (Vb, Fb, UVb)])
    # 金色顶扣 + 绕角垂下的穗绳与胖流苏
    t_items = [
        _sphere_mesh((0.0, 0.0, H * 1.18), L * 0.052, rings=5, segs=8, sz=0.65),
        _tube_mesh([[0, 0, H * 1.16], [L * 0.28, -L * 0.20, H * 1.16],
                    [L * 0.40, -L * 0.28, H * 0.72], [L * 0.42, -L * 0.30, H * 0.38]], L * 0.020, segs=6, samples=10),
        _tube_mesh([[L * 0.42, -L * 0.30, H * 0.44], [L * 0.42, -L * 0.30, H * 0.14]],
                   [L * 0.032, L * 0.062], segs=8, samples=5),
    ]
    Vt, Ft, UVt = _merge_raw(t_items)
    return [
        _wrap_part(f'{name}_cap', Vc, Fc, UVc, sk, at=at, dir=dir, rot=rot, bone=bone, sharp=32.0),
        _wrap_part(f'{name}_tassel', Vt, Ft, UVt, sk_t, at=at, dir=dir, rot=rot, bone=bone),
    ]


def pirate_hat(at=(0, 0, 0), dir=None, rot=None, size=0.38, skin=None, col=None,
               trim_skin=None, bone='head', name='pirate_hat'):
    """船长双角海盗帽（圆黑帽顶 + 标志性高拱双角大翻檐 + 整圈金滚边与正面金徽）"""
    sk = _make_skin(skin, col, lambda: Skin('#323642', tip('#545b6e', start=0.68, soft=0.22)))
    sk_t = trim_skin or Skin('#f5c43d', tip('#fff094', start=0.65))
    L = float(size)
    R = L * 0.29
    H = L * 0.42
    # 圆润帽顶
    rz_c = [(0.0, 0.0), (R * 0.96, 0.0), (R * 1.00, H * 0.48), (R * 0.72, H * 0.88), (0.0, H * 0.96)]
    items = [_lathe_mesh(rz_c, segs=14)]
    # 连续环绕双角翻檐（沿 24 圈角度：左右拉宽到 ±0.56L，正前 -Y 高拱至 1.18H、正后 +Y 拱至 0.95H）
    K = 24
    th = np.linspace(0.0, 2.0 * math.pi, K, endpoint=False)
    r_in_x, r_in_y = R * 0.94, R * 0.94
    r_out_x, r_out_y = L * 0.54, R * 1.18
    # 前后（sin(a)=±1）高翻起、左右（cos(a)=±1）微垂尖展成经典双角帽
    s_a = np.sin(th)
    c_a = np.cos(th)
    z_top = H * (0.34 + 0.84 * (np.maximum(-s_a, 0.0) ** 1.2) + 0.64 * (np.maximum(s_a, 0.0) ** 1.2))
    r_top_x = r_in_x + (r_out_x - r_in_x) * (0.38 + 0.62 * np.abs(c_a))
    r_top_y = r_in_y + (r_out_y - r_in_y) * (0.85 + 0.15 * np.abs(s_a))
    thk_b = L * 0.050
    rings_b = [
        np.column_stack([r_in_x * c_a, r_in_y * s_a, np.full(K, 0.0)]),
        np.column_stack([(r_in_x + thk_b * 1.4) * c_a, (r_in_y + thk_b * 1.4) * s_a, np.full(K, 0.0)]),
        np.column_stack([(r_top_x + thk_b * 0.6) * c_a, (r_top_y + thk_b * 0.6) * s_a, z_top]),
        np.column_stack([(r_top_x - thk_b * 0.5) * c_a, (r_top_y - thk_b * 0.5) * s_a, z_top]),
        np.column_stack([r_in_x * c_a, r_in_y * s_a, np.full(K, H * 0.18)]),
    ]
    Mb = len(rings_b)
    verts_b = np.asarray(rings_b, dtype=float).reshape(Mb * K, 3)
    faces_b = [[i * K + j, i * K + (j + 1) % K, ((i + 1) % Mb) * K + (j + 1) % K, ((i + 1) % Mb) * K + j]
               for i in range(Mb) for j in range(K)]
    faces_b = _ensure_outward(verts_b, faces_b)
    u_b = np.clip(verts_b[:, 2] / max(float(z_top.max()), 1e-4), 0.0, 1.0)
    v_b = (np.arctan2(verts_b[:, 1], verts_b[:, 0]) / (2.0 * math.pi)) % 1.0
    items.append((verts_b, faces_b, np.column_stack([u_b, v_b]).astype(F32)))
    Vh, Fh, UVh = _merge_raw(items)

    # 沿帽檐上缘整圈亮金滚边 + 正中船长金徽
    trim_pts = [[float(r_top_x[i] * c_a[i]), float(r_top_y[i] * s_a[i]), float(z_top[i])] for i in range(K)]
    trim_pts.append(trim_pts[0])
    t_items = [
        _tube_mesh(trim_pts, L * 0.024, segs=6, samples=26, round_cap=0.0, cap0=False, cap1=False),
        _sphere_mesh((0.0, -r_out_y * 1.02, H * 0.56), L * 0.075, rings=6, segs=10, sy=0.52),
    ]
    # 闭合滚边收口改用 cap0=True, cap1=True 以保 100% 封闭流形
    t_items[0] = _tube_mesh(trim_pts, L * 0.024, segs=6, samples=26, round_cap=0.25)
    Vt, Ft, UVt = _merge_raw(t_items)
    return [
        _wrap_part(f'{name}_hat', Vh, Fh, UVh, sk, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_trim', Vt, Ft, UVt, sk_t, at=at, dir=dir, rot=rot, bone=bone),
    ]


def helmet(at=(0, 0, 0), dir=None, rot=None, size=0.32, style='knight',
           skin=None, col=None, accent_skin=None, bone='head', name='helmet'):
    """厚实圆顶头盔（style='knight' 骑士羽冠盔 / 'miner' 矿工头灯盔 / 'diver' 深海圆窗盔 / 'viking' 双角盔）"""
    if style == 'miner':
        default_sk = lambda: Skin('#f5be2e', tip('#ffe680', start=0.68, soft=0.22))
    elif style == 'diver':
        default_sk = lambda: Skin('#d6983c', tip('#f2c86b', start=0.65, soft=0.22))
    else:
        default_sk = lambda: Skin('#8f9dab', tip('#c4d0dc', start=0.65, soft=0.22), root('#5c6775', end=0.22))
    sk = _make_skin(skin, col, default_sk)
    R = float(size) * 0.5
    H = R * 1.14
    rz = [(0.0, 0.0), (R * 0.96, 0.0), (R * 1.10, H * 0.08), (R * 1.04, H * 0.22),
          (R * 0.98, H * 0.48), (R * 0.82, H * 0.80), (R * 0.48, H * 0.96), (0.0, H)]
    h_items = [_lathe_mesh(rz, segs=16)]
    if style == 'miner':
        nu = 6
        ts = np.linspace(0.0, 1.0, nu)
        sp = np.column_stack([np.zeros(nu), -R * (0.65 + 0.58 * ts), np.full(nu, H * 0.06)])
        h_items.append(_pillow_blade(sp, R * 0.82 * (1.0 - 0.35 * ts), R * 0.82 * (1.0 - 0.35 * ts),
                                     np.full(nu, R * 0.13), segs_v=8, up=(0.0, 0.0, 1.0)))
    elif style == 'knight':
        # 骑士眉檐加厚护脊 + 护鼻梁（稳坐帽沿内不垂穿底线）
        angs = np.linspace(-math.pi * 0.85, -math.pi * 0.15, 9)
        brow_pts = [[R * 1.06 * math.cos(a), R * 1.06 * math.sin(a), H * 0.18] for a in angs]
        h_items.append(_tube_mesh(brow_pts, R * 0.11, segs=7, samples=9))
        h_items.append(_box_mesh((0.0, -R * 1.05, H * 0.18), (R * 0.14, R * 0.08, H * 0.16), bevel=R * 0.04, segs=1))
    Vh, Fh, UVh = _merge_raw(h_items)
    parts = [_wrap_part(f'{name}_shell', Vh, Fh, UVh, sk, at=at, dir=dir, rot=rot, bone=bone)]
    if style == 'miner':
        # 对比深灰金属灯壳 + 亮白暖光头灯镜片
        sk_bezel = Skin('#464e5c')
        sk_a = accent_skin or Skin('#fff9c4', glow=0.95, shade=0.0)
        Vbz, Fbz, UVbz = _lathe_mesh([(0.0, 0.0), (R * 0.40, 0.0), (R * 0.42, R * 0.24), (R * 0.34, R * 0.26), (0.0, R * 0.20)], segs=12)
        Vbz = _xform_raw(Vbz, R=_rot_mat((90.0, 0.0, 0.0)), t=(0.0, -R * 0.90, H * 0.46))
        Vl, Fl, UVl = _sphere_mesh((0.0, -R * 1.14, H * 0.46), R * 0.32, rings=6, segs=10, sy=0.38)
        parts.append(_wrap_part(f'{name}_bezel', Vbz, Fbz, UVbz, sk_bezel, at=at, dir=dir, rot=rot, bone=bone, sharp=32.0))
        parts.append(_wrap_part(f'{name}_lamp', Vl, Fl, UVl, sk_a, at=at, dir=dir, rot=rot, bone=bone, glow=0.95))
    elif style == 'diver':
        sk_a = accent_skin or Skin('#7de3ff', tip('#d6f8ff', start=0.55), glow=0.35)
        Vg, Fg, UVg = _sphere_mesh((0.0, -R * 0.88, H * 0.44), R * 0.44, rings=6, segs=12, sy=0.45)
        parts.append(_wrap_part(f'{name}_window', Vg, Fg, UVg, sk_a, at=at, dir=dir, rot=rot, bone=bone, glow=0.35))
    elif style == 'viking':
        sk_a = accent_skin or Skin('#efe3c8', tip('#5c4636', start=0.60, soft=0.22))
        v_items = []
        for sgn in (1.0, -1.0):
            pts = [[sgn * R * 0.85, 0, H * 0.48], [sgn * R * 1.48, -R * 0.06, H * 0.68], [sgn * R * 1.38, -R * 0.14, H * 1.18]]
            v_items.append(_tube_mesh(pts, [R * 0.22, R * 0.15, R * 0.05], segs=8, samples=8))
        Va, Fa, UVa = _merge_raw(v_items)
        parts.append(_wrap_part(f'{name}_horns', Va, Fa, UVa, sk_a, at=at, dir=dir, rot=rot, bone=bone))
    else:
        # 威风宽厚弧形骑士红羽冠
        sk_a = accent_skin or Skin('#e04448', tip('#ff8075', start=0.65, soft=0.22), root('#a32428', end=0.20))
        nu_p = 9
        ts_p = np.linspace(0.0, 1.0, nu_p)
        ang_p = -0.35 + 2.35 * ts_p
        sp_p = np.column_stack([np.zeros(nu_p), R * 1.08 * np.sin(ang_p), H * 0.36 + R * 0.82 * np.cos(ang_p)])
        wp = R * (0.20 + 0.34 * np.sin(ts_p * math.pi) ** 0.7)
        Va, Fa, UVa = _pillow_blade(sp_p, wp * 0.45, wp, np.full(nu_p, R * 0.26), segs_v=8, up=(1.0, 0.0, 0.0))
        parts.append(_wrap_part(f'{name}_crest', Va, Fa, UVa, sk_a, at=at, dir=dir, rot=rot, bone=bone))
    return parts


def goggles(at=(0, 0, 0), dir=None, rot=None, width=0.24, lens_r=0.068, strap=True,
            strap_r=0.19, skin=None, col=None, lens_skin=None, bone='head', name='goggles'):
    """飞行员 / 发明家粗框护目镜（双厚镜筒 + 圆弧亮面镜片 + 鼻梁 + 绕头绑带，飞行鸟/学士猫头鹰款）"""
    sk_f = _make_skin(skin, col, lambda: Skin('#d99b38', root('#8c5d1c', end=0.25)))
    sk_l = lens_skin or Skin('#7be3ff', tip('#e0fbff', start=0.55, soft=0.30), glow=0.30)
    W = float(width)
    lr = float(lens_r)
    hx = W * 0.5
    f_items, l_items = [], []
    for sgn in (1.0, -1.0):
        Vr, Fr, UVr = _torus_mesh(R=lr, r=lr * 0.28, maj_segs=12, min_segs=6)
        Vr = _xform_raw(Vr, R=_rot_mat((90.0, 0.0, sgn * 10.0)), t=(sgn * hx, -lr * 0.30, 0.0))
        f_items.append((Vr, Fr, UVr))
        Vl, Fl, UVl = _sphere_mesh((0, 0, 0), lr * 0.88, rings=5, segs=10, sz=0.36)
        Vl = _xform_raw(Vl, R=_rot_mat((90.0, 0.0, sgn * 10.0)), t=(sgn * hx, -lr * 0.32, 0.0))
        l_items.append((Vl, Fl, UVl))
    f_items.append(_tube_mesh([[-hx + lr * 0.7, -lr * 0.25, lr * 0.12], [0.0, -lr * 0.34, lr * 0.22],
                               [hx - lr * 0.7, -lr * 0.25, lr * 0.12]], lr * 0.18, segs=6, samples=5))
    if strap:
        sr = float(strap_r)
        angs = np.linspace(-math.pi * 0.20, math.pi * 1.20, 11)
        s_pts = [[sr * math.cos(a), sr * (math.sin(a) + 0.85) - lr * 0.10, 0.0] for a in angs]
        f_items.append(_tube_mesh(s_pts, lr * 0.18, ry=lr * 0.34, segs=6, samples=11))
    Vf, Ff, UVf = _merge_raw(f_items)
    Vl, Fl, UVl = _merge_raw(l_items)
    return [
        _wrap_part(f'{name}_frame', Vf, Ff, UVf, sk_f, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_lens', Vl, Fl, UVl, sk_l, at=at, dir=dir, rot=rot, bone=bone, glow=0.30),
    ]


def glasses(at=(0, 0, 0), dir=None, rot=None, width=0.24, lens_r=0.062, temples=True,
            skin=None, col=None, lens_skin=None, bone='head', name='glasses'):
    """粗黑圆框玩具眼镜（粗圆镜框 + 鼻桥 + 两侧镜腿 + 微凸透亮镜片）"""
    sk_f = _make_skin(skin, col, lambda: Skin('#38343a'))
    sk_l = lens_skin or Skin('#d9f5ff', tip('#ffffff', start=0.55, soft=0.35), glow=0.20)
    W = float(width)
    lr = float(lens_r)
    hx = W * 0.5
    f_items, l_items = [], []
    for sgn in (1.0, -1.0):
        Vr, Fr, UVr = _torus_mesh(R=lr, r=lr * 0.18, maj_segs=12, min_segs=6)
        Vr = _xform_raw(Vr, R=_rot_mat((90.0, 0.0, 0.0)), t=(sgn * hx, 0.0, 0.0))
        f_items.append((Vr, Fr, UVr))
        Vl, Fl, UVl = _sphere_mesh((0, 0, 0), lr * 0.90, rings=4, segs=10, sz=0.22)
        Vl = _xform_raw(Vl, R=_rot_mat((90.0, 0.0, 0.0)), t=(sgn * hx, 0.0, 0.0))
        l_items.append((Vl, Fl, UVl))
        if temples:
            t_pts = [[sgn * (hx + lr * 0.96), 0.0, lr * 0.15],
                     [sgn * (hx + lr * 1.12), lr * 2.2, lr * 0.18],
                     [sgn * (hx + lr * 1.05), lr * 2.9, -lr * 0.25]]
            f_items.append(_tube_mesh(t_pts, lr * 0.14, segs=5, samples=6))
    f_items.append(_tube_mesh([[-hx + lr * 0.85, 0, lr * 0.12], [0, -lr * 0.08, lr * 0.22],
                               [hx - lr * 0.85, 0, lr * 0.12]], lr * 0.14, segs=5, samples=5))
    Vf, Ff, UVf = _merge_raw(f_items)
    Vl, Fl, UVl = _merge_raw(l_items)
    return [
        _wrap_part(f'{name}_frame', Vf, Ff, UVf, sk_f, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_lens', Vl, Fl, UVl, sk_l, at=at, dir=dir, rot=rot, bone=bone, glow=0.20, line=0.0),
    ]


def headphones(at=(0, 0, 0), dir=None, rot=None, width=0.34, cup_r=0.088,
               skin=None, col=None, pad_skin=None, bone='head', name='headphones'):
    """头戴式大耳机（粗圆弧头梁 + 左右厚耳罩与软垫，回声蝠同款）"""
    sk = _make_skin(skin, col, lambda: Skin('#7b5ce6', tip('#ad94ff', start=0.65, soft=0.22),
                                            root('#5036a8', end=0.22)))
    sk_p = pad_skin or Skin('#383c4a')
    W = float(width)
    cr = float(cup_r)
    rx = W * 0.5
    # 拱形头梁（绕过头顶）
    angs = np.linspace(0.0, math.pi, 13)
    b_pts = [[rx * math.cos(a), 0.0, rx * 1.05 * math.sin(a)] for a in angs]
    h_items = [_tube_mesh(b_pts, cr * 0.34, ry=cr * 0.22, segs=8, samples=14)]
    p_items = []
    for sgn in (1.0, -1.0):
        Vc, Fc, UVc = _sphere_mesh((0, 0, 0), cr, rings=7, segs=12, sz=0.62)
        Vc = _xform_raw(Vc, R=_rot_mat((0.0, sgn * 90.0, 0.0)), t=(sgn * (rx + cr * 0.16), 0.0, 0.0))
        h_items.append((Vc, Fc, UVc))
        Vp, Fp, UVp = _torus_mesh(R=cr * 0.72, r=cr * 0.30, maj_segs=14, min_segs=7)
        Vp = _xform_raw(Vp, R=_rot_mat((0.0, sgn * 90.0, 0.0)), t=(sgn * (rx - cr * 0.16), 0.0, 0.0))
        p_items.append((Vp, Fp, UVp))
    Vh, Fh, UVh = _merge_raw(h_items)
    Vp, Fp, UVp = _merge_raw(p_items)
    return [
        _wrap_part(f'{name}_band', Vh, Fh, UVh, sk, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_pads', Vp, Fp, UVp, sk_p, at=at, dir=dir, rot=rot, bone=bone),
    ]


def satchel(at=(0, 0, 0), dir=None, rot=None, size=0.24, strap=True, strap_r=0.22,
            skin=None, col=None, buckle_skin=None, bone='body', name='satchel'):
    """斜挎小邮差包（鼓鼓包身 + 弧形翻盖 + 金搭扣 + 可选背带）"""
    sk = _make_skin(skin, col, lambda: Skin('#9e6238', tip('#c48454', start=0.68, soft=0.22),
                                            root('#6b3d1e', end=0.22)))
    sk_b = buckle_skin or Skin('#f2c03d')
    L = float(size)
    b_items = [
        _box_mesh((0, 0, L * 0.38), (L * 0.50, L * 0.24, L * 0.38), bevel=L * 0.10, segs=2),
        _box_mesh((0, -L * 0.08, L * 0.56), (L * 0.52, L * 0.22, L * 0.22), bevel=L * 0.08, segs=2),
    ]
    if strap:
        sr = float(strap_r)
        angs = np.linspace(0.0, math.pi, 13)
        s_pts = [[sr * 0.92 * math.cos(a), 0.0, L * 0.64 + sr * 1.45 * math.sin(a)] for a in angs]
        b_items.append(_tube_mesh(s_pts, L * 0.055, ry=L * 0.030, segs=7, samples=14))
    Vb, Fb, UVb = _merge_raw(b_items)
    Vk, Fk, UVk = _box_mesh((0.0, -L * 0.30, L * 0.36), (L * 0.12, L * 0.045, L * 0.10), bevel=L * 0.02, segs=1)
    return [
        _wrap_part(f'{name}_bag', Vb, Fb, UVb, sk, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_buckle', Vk, Fk, UVk, sk_b, at=at, dir=dir, rot=rot, bone=bone, sharp=30.0),
    ]


def belt(at=(0, 0, 0), dir=None, rot=None, radius=0.24, height=0.075, thick=0.032,
         skin=None, col=None, buckle_skin=None, bone='body', name='belt'):
    """粗犷腰带（厚实环带 + 正面方框大金扣，柔道熊猫/堡主怪款）"""
    sk = _make_skin(skin, col, lambda: Skin('#4a3830', root('#2e221c', end=0.25)))
    sk_b = buckle_skin or Skin('#f2be38', tip('#ffe880', start=0.65))
    R = float(radius)
    H = float(height)
    th = float(thick)
    rz = [
        (R - th * 0.35, -H * 0.5), (R + th, -H * 0.45), (R + th, H * 0.45),
        (R - th * 0.35, H * 0.5), (R - th * 0.45, H * 0.42), (R - th * 0.45, -H * 0.42),
    ]
    # 闭合环带扫掠（6 圈闭合截面）
    segs = 22
    a_v = np.linspace(0.0, 2.0 * math.pi, segs, endpoint=False)
    rings = np.asarray([[[rr * math.cos(a), rr * math.sin(a), zz] for a in a_v] for rr, zz in rz], dtype=float)
    M = len(rz)
    verts = rings.reshape(M * segs, 3)
    faces = [[i * segs + j, i * segs + (j + 1) % segs, ((i + 1) % M) * segs + (j + 1) % segs, ((i + 1) % M) * segs + j]
             for i in range(M) for j in range(segs)]
    faces = _ensure_outward(verts, faces)
    u = np.clip((verts[:, 2] + H * 0.5) / max(H, 1e-4), 0.0, 1.0)
    v = (np.arctan2(verts[:, 1], verts[:, 0]) / (2.0 * math.pi)) % 1.0
    UV = np.column_stack([u, v]).astype(F32)
    # 正面方框大皮带扣（4 边方管框）
    bw, bh = H * 0.85, H * 0.72
    by = -(R + th * 1.10)
    k_items = [
        _box_mesh((0, by, bh), (bw, th * 0.55, th * 0.42), bevel=th * 0.14, segs=1),
        _box_mesh((0, by, -bh), (bw, th * 0.55, th * 0.42), bevel=th * 0.14, segs=1),
        _box_mesh((-bw * 0.84, by, 0), (th * 0.42, th * 0.55, bh), bevel=th * 0.14, segs=1),
        _box_mesh((bw * 0.84, by, 0), (th * 0.42, th * 0.55, bh), bevel=th * 0.14, segs=1),
        _box_mesh((0, by - th * 0.12, 0), (th * 0.25, th * 0.35, bh * 0.82), bevel=th * 0.08, segs=1),
    ]
    Vk, Fk, UVk = _merge_raw(k_items)
    return [
        _wrap_part(f'{name}_strap', verts, faces, UV, sk, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_buckle', Vk, Fk, UVk, sk_b, at=at, dir=dir, rot=rot, bone=bone, sharp=28.0),
    ]


def boxing_glove(at=(0, 0, 0), dir=None, rot=None, size=0.22, skin=None, col=None,
                 cuff_skin=None, bone=None, name='boxing_glove.L'):
    """大红拳击手套（+X 侧，饱满圆拳头 + 内侧大拇指 + 粗白腕箍，拳击袋鼠/兔款）"""
    sk = _make_skin(skin, col, lambda: Skin('#e03c3c', tip('#ff786b', start=0.62, soft=0.25),
                                            root('#a32024', end=0.24, soft=0.16)))
    sk_c = cuff_skin or Skin('#fafcff', root('#d4dce8', end=0.28, soft=0.16))
    L = float(size)
    # 腕箍在 z=0..0.30，大拳套在 z=0.28..1.00
    rz_c = [(0.0, 0.0), (L * 0.28, 0.0), (L * 0.32, L * 0.08), (L * 0.31, L * 0.28),
            (L * 0.34, L * 0.32), (0.0, L * 0.34)]
    Vc, Fc, UVc = _lathe_mesh(rz_c, segs=12)
    g_items = [
        _sphere_mesh((0.0, -L * 0.04, L * 0.64), L * 0.42, rings=8, segs=14, sx=0.96, sy=1.10, sz=1.08),
        # 内侧（-X）胖拇指包
        _sphere_mesh((-L * 0.34, -L * 0.14, L * 0.56), L * 0.21, rings=6, segs=10, sx=0.88, sy=1.18, sz=1.22),
    ]
    Vg, Fg, UVg = _merge_raw(g_items)
    return [
        _wrap_part(f'{name}_glove', Vg, Fg, UVg, sk, at=at, dir=dir, rot=rot, bone=bone),
        _wrap_part(f'{name}_cuff', Vc, Fc, UVc, sk_c, at=at, dir=dir, rot=rot, bone=bone),
    ]


def shield(at=(0, 0, 0), dir=None, rot=None, size=0.34, style='heater',
           skin=None, col=None, rim_skin=None, bone=None, name='shield'):
    """厚实倒角盾牌（style='heater' 骑士尖底盾 / 'round' 圆盾，带外金属框与中央盾脐）"""
    sk = _make_skin(skin, col, lambda: Skin('#426db8', tip('#729ee6', start=0.65, soft=0.22),
                                            root('#294885', end=0.22)))
    sk_r = rim_skin or Skin('#e8be48', tip('#fff094', start=0.65, soft=0.20))
    L = float(size)
    if style == 'round':
        k = 14
        angs = np.linspace(0.0, 2.0 * math.pi, k, endpoint=False)
        poly = np.column_stack([L * 0.48 * np.cos(angs), L * 0.48 * np.sin(angs)])
    else:
        poly = np.array([
            [0.0, -L * 0.54], [L * 0.34, -L * 0.22], [L * 0.42, L * 0.18], [L * 0.38, L * 0.44],
            [0.0, L * 0.50], [-L * 0.38, L * 0.44], [-L * 0.42, L * 0.18], [-L * 0.34, -L * 0.22],
        ], dtype=float)
    Vs, Fs, UVs = _extrude_poly(poly, thick=L * 0.11, bevel=L * 0.032, dome=L * 0.045, inset_mode='radial', u_axis='radial')
    # 盾面朝 -Y（竖立到 X-Z 平面）
    V3 = np.column_stack([Vs[:, 0], -Vs[:, 2], Vs[:, 1]])
    # 外框包边管 + 中央圆盾脐
    loop = np.vstack([poly, poly[0]])
    rim3 = np.column_stack([loop[:, 0] * 1.02, np.full(len(loop), -L * 0.03), loop[:, 1] * 1.02])
    r_items = [
        _tube_mesh(rim3, L * 0.048, segs=7, samples=max(14, len(poly) * 2), round_cap=0.2),
        _sphere_mesh((0.0, -L * 0.10, 0.0), L * 0.14, rings=5, segs=9, sy=0.55),
    ]
    Vr, Fr, UVr = _merge_raw(r_items)
    return [
        _wrap_part(f'{name}_body', V3, Fs, UVs, sk, at=at, dir=dir, rot=rot, bone=bone, sharp=32.0),
        _wrap_part(f'{name}_rim', Vr, Fr, UVr, sk_r, at=at, dir=dir, rot=rot, bone=bone),
    ]


# ==============================================================================
# 4. 挂件、飘浮物与徽章（避开 paint.py 全部保留名）
# ==============================================================================

def medal(at=(0, 0, 0), dir=None, rot=None, size=0.18, ribbon=True,
          skin=None, col=None, ribbon_skin=None, bone='body', name='medal'):
    """厚实金牌奖章（圆浮雕牌 + 顶部挂扣 + V 形彩带，奖牌熊/虎同款）"""
    sk = _make_skin(skin, col, lambda: Skin('#f7c638', tip('#fff096', start=0.65, soft=0.22),
                                            root('#c48a18', end=0.22)))
    sk_r = ribbon_skin or Skin('#e04848')
    R = float(size) * 0.5
    # 奖章圆饼 + 凸外圈 + 中心小星浮雕
    k = 16
    angs = np.linspace(0.0, 2.0 * math.pi, k, endpoint=False)
    poly = np.column_stack([R * np.cos(angs), R * np.sin(angs)])
    Vm, Fm, UVm = _extrude_poly(poly, thick=R * 0.34, bevel=R * 0.09, dome=R * 0.06, u_axis='radial')
    Vm = np.column_stack([Vm[:, 0], -Vm[:, 2], Vm[:, 1]])
    # 正面小凸星
    st_p = [[R * (0.58 if i % 2 == 0 else 0.26) * math.cos(i * math.pi / 5.0 + math.pi * 0.5),
             R * (0.58 if i % 2 == 0 else 0.26) * math.sin(i * math.pi / 5.0 + math.pi * 0.5)] for i in range(10)]
    Vst, Fst, UVst = _extrude_poly(st_p, thick=R * 0.18, bevel=R * 0.04, dome=R * 0.06, inset_mode='radial', u_axis='radial')
    Vst = np.column_stack([Vst[:, 0], -Vst[:, 2] - R * 0.20, Vst[:, 1]])
    V_all, F_all, UV_all = _merge_raw([(Vm, Fm, UVm), (Vst, Fst, UVst)])
    parts = [_wrap_part(f'{name}_coin', V_all, F_all, UV_all, sk, at=at, dir=dir, rot=rot, bone=bone, sharp=32.0)]
    if ribbon:
        r_items = []
        for sgn in (-1.0, 1.0):
            sp = np.array([[0.0, 0.0, R * 0.90], [sgn * R * 0.55, R * 0.18, R * 1.95], [sgn * R * 0.95, R * 0.45, R * 2.80]])
            r_items.append(_pillow_blade(sp, np.full(3, R * 0.28), np.full(3, R * 0.28), np.full(3, R * 0.10), segs_v=6))
        Vr, Fr, UVr = _merge_raw(r_items)
        parts.append(_wrap_part(f'{name}_ribbon', Vr, Fr, UVr, sk_r, at=at, dir=dir, rot=rot, bone=bone))
    return parts if len(parts) > 1 else parts[0]


def bell(at=(0, 0, 0), dir=None, rot=None, size=0.20, style='school',
         skin=None, col=None, bone=None, name='bell'):
    """铃铛（style='school' 喇叭铃带铃舌挂环 / 'jingle' 圆滚滚带腰圈小铃铛）"""
    sk = _make_skin(skin, col, lambda: Skin('#f7c638', tip('#fff094', start=0.65, soft=0.22),
                                            root('#c48a1c', end=0.22)))
    L = float(size)
    if style == 'jingle':
        R = L * 0.46
        items = [
            _sphere_mesh((0, 0, R), R, rings=8, segs=14),
            _torus_mesh(R=R * 0.98, r=R * 0.12, maj_segs=18, min_segs=7),
            _torus_mesh(R=R * 0.28, r=R * 0.10, maj_segs=12, min_segs=6),
        ]
        items[1] = (_xform_raw(items[1][0], t=(0, 0, R)), items[1][1], items[1][2])
        items[2] = (_xform_raw(items[2][0], R=_rot_mat((90, 0, 0)), t=(0, 0, R * 2.10)), items[2][1], items[2][2])
        V, F, UV = _merge_raw(items)
        return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)
    # 传统扩口铃
    R = L * 0.48
    rz = [(0.0, L * 0.14), (R * 0.72, L * 0.14), (R * 1.02, L * 0.16), (R * 0.96, L * 0.26),
          (R * 0.74, L * 0.48), (R * 0.64, L * 0.76), (R * 0.40, L * 0.94), (0.0, L)]
    items = [
        _lathe_mesh(rz, segs=16),
        _sphere_mesh((0.0, 0.0, L * 0.10), R * 0.26, rings=6, segs=9),
    ]
    Vt, Ft, UVt = _torus_mesh(R=R * 0.24, r=R * 0.09, maj_segs=12, min_segs=6)
    items.append((_xform_raw(Vt, R=_rot_mat((90, 0, 0)), t=(0, 0, L * 1.06)), Ft, UVt))
    V, F, UV = _merge_raw(items)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone)


def halo(at=(0, 0, 0), dir=None, rot=None, radius=0.18, r=0.028,
         skin=None, col=None, glow=0.95, loose=True, bone='head', name='halo'):
    """头顶飘浮发光金光环（整圈均匀暖金强发光，默认 loose=True，回声龙同款）"""
    sk = _make_skin(skin, col, lambda: Skin('#ffe85e', glow=glow, shade=0.0))
    V, F, UV = _torus_mesh(R=float(radius), r=float(r), maj_segs=20, min_segs=8)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, glow=glow, loose=loose)


def star_prop(at=(0, 0, 0), dir=None, rot=None, size=0.20, points=5, puff=0.36,
              skin=None, col=None, glow=0.88, loose=True, bone=None, name='star_prop'):
    """胖鼓鼓立体五角星（避开 paint.star 撞名，默认发光可飘浮，星核怪/许愿星同款）"""
    sk = _make_skin(skin, col, lambda: Skin('#ffe44d', tip('#fff8b0', start=0.62, soft=0.25), glow=glow, shade=0.0))
    R = float(size) * 0.5
    n_p = max(4, int(points))
    pts = []
    for i in range(n_p * 2):
        a = i * math.pi / n_p + math.pi * 0.5
        rr = R if (i % 2 == 0) else R * 0.48
        pts.append([rr * math.cos(a), rr * math.sin(a)])
    V, F, UV = _extrude_poly(pts, thick=R * 0.42, bevel=R * 0.12, dome=R * float(puff),
                             inset_mode='radial', u_axis='radial')
    # 竖立正面朝 -Y
    V = np.column_stack([V[:, 0], -V[:, 2], V[:, 1]])
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, glow=glow, loose=loose)


def crescent(at=(0, 0, 0), dir=None, rot=None, size=0.22, thick=0.068,
             skin=None, col=None, glow=0.85, loose=True, bone=None, name='crescent'):
    """胖弯弯立体月牙（避开 paint.moon 撞名，光滑弧管渐细两尖，永不自交）"""
    sk = _make_skin(skin, col, lambda: Skin('#ffec78', tip('#fff9c4', start=0.60, soft=0.25), glow=glow, shade=0.0))
    R = float(size) * 0.46
    nu = 15
    ts = np.linspace(0.0, 1.0, nu)
    ang = np.linspace(-math.pi * 0.68, math.pi * 0.68, nu)
    # 在 X-Z 平面画饱满弯月弧（开口朝右 +X，正面朝 -Y）
    pts = np.column_stack([-R * np.cos(ang), np.zeros(nu), R * np.sin(ang)])
    r_w = float(thick) * 0.5 * (np.sin(ts * math.pi) ** 0.72 + 0.10)
    r_d = r_w * 0.78
    V, F, UV = _tube_mesh(pts, r_w, ry=r_d, segs=10, samples=17, up=(0.0, -1.0, 0.0), round_cap=0.55)
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, glow=glow, loose=loose)


def gem(at=(0, 0, 0), dir=None, rot=None, size=0.18, style='diamond',
        skin=None, col=None, glow=0.45, bone=None, name='gem'):
    """清脆多面切割立体宝石（style='diamond' 菱切 / 'hex' 六方切 / 'oval' 蛋面切 / 'heart' 心切，sharp=25）"""
    sk = _make_skin(skin, col, lambda: Skin('#f5a623', tip('#fff099', start=0.55, soft=0.24),
                                            root('#b85d0b', end=0.25, soft=0.16), glow=glow))
    R = float(size) * 0.5
    if style == 'hex':
        angs = np.linspace(0.0, 2.0 * math.pi, 6, endpoint=False)
        poly = np.column_stack([R * 0.78 * np.cos(angs), R * 1.05 * np.sin(angs)])
    elif style == 'oval':
        angs = np.linspace(0.0, 2.0 * math.pi, 10, endpoint=False)
        poly = np.column_stack([R * 0.74 * np.cos(angs), R * 1.05 * np.sin(angs)])
    elif style == 'heart':
        ts = np.linspace(0.0, 2.0 * math.pi, 16, endpoint=False)
        hx = 16.0 * (np.sin(ts) ** 3)
        hy = 13.0 * np.cos(ts) - 5.0 * np.cos(2 * ts) - 2.0 * np.cos(3 * ts) - np.cos(4 * ts)
        poly = np.column_stack([hx, hy]) * (R / 16.5)
    else:
        poly = np.array([[0.0, -R * 1.10], [R * 0.74, 0.0], [0.0, R * 1.10], [-R * 0.74, 0.0]], dtype=float)
    V, F, UV = _extrude_poly(poly, thick=R * 0.75, bevel=R * 0.28, dome=R * 0.22,
                             inset_mode='radial', u_axis='radial')
    # 竖立正面朝 -Y（方便直接嵌在石头巨人胸口/皇冠前额）
    V = np.column_stack([V[:, 0], -V[:, 2], V[:, 1]])
    return _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=rot, bone=bone, sharp=25.0, glow=glow)


def badge(at=(0, 0, 0), dir=None, rot=None, size=0.14, style='shield',
          skin=None, col=None, accent_skin=None, bone='body', name='badge'):
    """倒角胸章 / 帽徽（style='shield' / 'star' / 'round'，双色叠层立体感强）"""
    sk = _make_skin(skin, col, lambda: Skin('#f5c438', tip('#fff094', start=0.65, soft=0.22)))
    sk_a = accent_skin or Skin('#3862ad', tip('#6c96e0', start=0.65))
    R = float(size) * 0.5
    if style == 'round':
        angs = np.linspace(0.0, 2.0 * math.pi, 14, endpoint=False)
        poly = np.column_stack([R * np.cos(angs), R * np.sin(angs)])
    elif style == 'star':
        poly = np.array([[R * (1.0 if i % 2 == 0 else 0.54) * math.cos(i * math.pi / 5.0 + math.pi * 0.5),
                          R * (1.0 if i % 2 == 0 else 0.54) * math.sin(i * math.pi / 5.0 + math.pi * 0.5)] for i in range(10)])
    else:
        poly = np.array([[0, -R * 1.08], [R * 0.82, -R * 0.35], [R * 0.88, R * 0.56],
                         [0, R * 0.92], [-R * 0.88, R * 0.56], [-R * 0.82, -R * 0.35]])
    Vb, Fb, UVb = _extrude_poly(poly, thick=R * 0.36, bevel=R * 0.10, dome=R * 0.06, inset_mode='radial', u_axis='radial')
    Vb = np.column_stack([Vb[:, 0], -Vb[:, 2], Vb[:, 1]])
    Vi, Fi, UVi = _extrude_poly(poly * 0.68, thick=R * 0.22, bevel=R * 0.06, dome=R * 0.08, inset_mode='radial', u_axis='radial')
    Vi = np.column_stack([Vi[:, 0], -Vi[:, 2] - R * 0.18, Vi[:, 1]])
    return [
        _wrap_part(f'{name}_frame', Vb, Fb, UVb, sk, at=at, dir=dir, rot=rot, bone=bone, sharp=28.0),
        _wrap_part(f'{name}_core', Vi, Fi, UVi, sk_a, at=at, dir=dir, rot=rot, bone=bone, sharp=28.0),
    ]


# ==============================================================================
# 5. 组装、贴面与对称辅助工具（xform_part / along_curve / in_ring / on_point / pair）
# ==============================================================================

def xform_part(part_or_list, at=(0.0, 0.0, 0.0), dir=None, rot=None, up=None,
               scale=1.0, bone=None, bones=None, skin=None, name=None):
    """复制并刚体变换一个 Part 或 list[Part]（支持缩放、旋转、平移、改骨名/皮肤），不改原件"""
    is_list = isinstance(part_or_list, (list, tuple))
    items = list(part_or_list) if is_list else [part_or_list]
    R = _compose_rot(dir, rot, up=up)
    s_arr = np.asarray(scale, dtype=float)
    at_arr = np.asarray(at, dtype=float)
    b1, bchain = _resolve_bones(bone, bones)

    out = []
    for idx, p in enumerate(items):
        V = (np.asarray(p.v, dtype=float) * s_arr) @ R.T + at_arr
        N = unit(np.asarray(p.n, dtype=float) @ R.T) if p.n is not None else None
        UV = None if p.uv is None else p.uv.copy()
        w = None if p.w is None else {k: a.copy() for k, a in p.w.items()}
        pb = p.bone
        if bchain is not None and UV is not None:
            w = _chain_weights(UV[:, 0], bchain)
            pb = None
        elif b1 is not None:
            pb = b1
            w = None
        nm = p.name if name is None else (f'{name}_{idx}' if is_list else name)
        np_p = Part(nm, V, [list(f) for f in p.f] if not isinstance(p.f, np.ndarray) else p.f.copy(),
                    skin=skin if skin is not None else p.skin, bone=pb, w=w, n=N, uv=UV,
                    prim=None if p.prim is None else p.prim.copy(), img=p.img,
                    img_uv=None if p.img_uv is None else p.img_uv.copy(),
                    glow=p.glow, line=p.line, dense=p.dense, sharp=p.sharp, loose=p.loose, keep=p.keep)
        out.append(np_p)
    return out if is_list else out[0]


def _spawn_at(builder, pos, direction, roll=0.0, scale=1.0, bone=None, idx=0, **kw):
    """内部辅助：在指定点与朝向实例化一个 builder（函数）或变换已有 Part"""
    rot_loc = (0.0, 0.0, float(roll)) if abs(float(roll)) > 1e-5 else None
    if callable(builder):
        call_kw = dict(kw)
        call_kw['at'] = tuple(float(x) for x in pos)
        call_kw['dir'] = tuple(float(x) for x in direction)
        if rot_loc is not None:
            call_kw['rot'] = rot_loc
        if bone is not None:
            call_kw['bone'] = bone
        if 'name' in call_kw:
            call_kw['name'] = f"{call_kw['name']}_{idx}"
        res = builder(**call_kw)
        if abs(float(scale) - 1.0) > 1e-5:
            # 围绕放置点 pos 缩放
            res = xform_part(res, at=-np.asarray(pos, float))
            res = xform_part(res, at=pos, scale=scale)
        return res if isinstance(res, (list, tuple)) else [res]
    res = xform_part(builder, at=pos, dir=direction, rot=rot_loc, scale=scale, bone=bone)
    return res if isinstance(res, (list, tuple)) else [res]


def along_curve(builder, pts, count=5, scale=1.0, align='normal', up=(0.0, 0.0, 1.0),
                offset=0.0, roll=0.0, t0=0.08, t1=0.92, bones=None, **kw):
    """沿 3D Catmull-Rom 曲线均匀摆放一排零件（背刺、甲片、藤叶、铆钉等），返回 list[Part]"""
    C = catmull(pts, max(24, int(count) * 5))
    T, N, B = frames(C, up=up)
    n_c = max(1, int(count))
    bl = [bones] if isinstance(bones, str) else (list(bones) if bones else None)
    out = []
    for i in range(n_c):
        u = 0.5 if n_c == 1 else (float(t0) + (float(t1) - float(t0)) * (i / (n_c - 1)))
        idx = min(int(round(u * (len(C) - 1))), len(C) - 1)
        if callable(scale):
            sc = float(scale(u))
        elif isinstance(scale, (list, tuple, np.ndarray)):
            sc = float(scale[min(i, len(scale) - 1)])
        else:
            sc = float(scale)
        if align == 'normal':
            d_v = N[idx]
        elif align == 'tangent':
            d_v = T[idx]
        elif align == 'binormal':
            d_v = B[idx]
        else:
            d_v = unit(np.asarray(align, dtype=float))
        pos = C[idx] + N[idx] * float(offset)
        bn = bl[min(int(u * len(bl)), len(bl) - 1)] if bl else None
        out.extend(_spawn_at(builder, pos, d_v, roll=roll, scale=sc, bone=bn, idx=i, **kw))
    return out


def in_ring(builder, center=(0.0, 0.0, 0.0), radius=0.22, count=8, axis=(0.0, 0.0, 1.0),
            phase=0.0, tilt=0.0, outward=True, scale=1.0, ry=None,
            jitter=0.0, seed=1, **kw):
    """围成一圈摆放零件（花瓣、鬃毛、小星星、城垛、樱桃等），返回 list[Part]"""
    c = np.asarray(center, dtype=float)
    ax = unit(np.asarray(axis, dtype=float))
    R_ax = _dir_mat(ax)
    ex, ey = R_ax[:, 0], R_ax[:, 1]
    rx = float(radius)
    ry_v = rx if ry is None else float(ry)
    n_c = max(1, int(count))
    rng = np.random.default_rng(int(seed))
    t_rad = math.radians(float(tilt))
    out = []
    for i in range(n_c):
        a = math.radians(float(phase)) + 2.0 * math.pi * i / n_c
        if jitter > 0.0:
            a += rng.uniform(-float(jitter), float(jitter))
        rad_v = unit(ex * math.cos(a) + ey * math.sin(a))
        pos = c + ex * (rx * math.cos(a)) + ey * (ry_v * math.sin(a))
        if outward:
            d_v = unit(rad_v * math.cos(t_rad) + ax * math.sin(t_rad))
        else:
            d_v = unit(ax * math.cos(t_rad) + rad_v * math.sin(t_rad))
        sc = float(scale(i / n_c)) if callable(scale) else float(scale)
        if jitter > 0.0:
            sc *= rng.uniform(1.0 - float(jitter) * 0.4, 1.0 + float(jitter) * 0.4)
        out.extend(_spawn_at(builder, pos, d_v, scale=sc, idx=i, **kw))
    return out


def on_point(part_or_builder, pos=None, normal=None, target=None, center=None,
             direction=None, offset=0.0, roll=0.0, scale=1.0, **kw):
    """把零件精准装到表面某点并对齐法线（支持直接传 (pos, normal)，也支持传 Clay/Part target 自动找表面）"""
    p = None if pos is None else np.asarray(pos, dtype=float)
    n = None if normal is None else unit(np.asarray(normal, dtype=float))

    if target is not None:
        if p is None:
            c0 = np.asarray(center, dtype=float) if center is not None else (
                target.bbox()[0] * 0.5 + target.bbox()[1] * 0.5 if hasattr(target, 'bbox') else target.v.mean(axis=0)
            )
            d0 = unit(np.asarray(direction if direction is not None else (0.0, -1.0, 0.0), dtype=float))
            p_hit, n_hit = on_surface(target, c0, d0)
            if p_hit is not None:
                p, n = np.asarray(p_hit, float), unit(np.asarray(n_hit, float))
        elif n is None:
            c0 = np.asarray(center, dtype=float) if center is not None else (
                target.bbox()[0] * 0.5 + target.bbox()[1] * 0.5 if hasattr(target, 'bbox') else target.v.mean(axis=0)
            )
            p_hit, n_hit = on_surface(target, c0, p - c0)
            if p_hit is not None:
                p, n = np.asarray(p_hit, float), unit(np.asarray(n_hit, float))
    if p is None:
        p = np.zeros(3, dtype=float)
    if n is None:
        n = np.array([0.0, 0.0, 1.0], dtype=float)

    dst = p + n * float(offset)
    res = _spawn_at(part_or_builder, dst, n, roll=roll, scale=scale, **kw)
    return res if isinstance(part_or_builder, (list, tuple)) or len(res) > 1 else res[0]


def pair(part_or_list, name=None, bone=None):
    """把 +X（.L）一侧的一个或多个零件自动镜像成左右对称一对 [左..., 右...]，自动互换 .L/.R 骨名"""
    items = list(part_or_list) if isinstance(part_or_list, (list, tuple)) else [part_or_list]
    mir = [p.mirrored(name=None if name is None else swap(name),
                      bone=None if bone is None else swap(bone)) for p in items]
    return items + mir
