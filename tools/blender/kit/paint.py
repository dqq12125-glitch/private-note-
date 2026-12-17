# 回声岛 · 3D 表面上色层（给 Skin 用；按像素的 3D 位置/法线/走向/AO 算清脆抗锯齿平涂色块，不糊、没噪点脏污）
#
# 对外接口（每个函数都返回 layer(ctx, col) -> col，直接传进 Skin(base, layer1, layer2, ...)）：
#   patch(col, shape='ell', c=(0,-0.2,0.4), r=..., rot=(0,0,0), dir=(0,-1,0), poly=None,
#         wave=None, tuft=None, dip=None, back_cut=0.05, edge_col=None, edge_w=0.008, soft=0.003, prim=None, alpha=1.0)
#   belly(col, ...)                           # patch 的便捷别名（肚皮 / 胸毛）
#   mask(col, style='band', c=(0,-0.22,0.72), r=(0.24,0.14), gap=0.11, dir=(0,-1,0), ...)
#   stripes(col, by='u', count=5, width=0.45, axis=(0,0,1), step=0.12, curves=None, taper=True, both=True, ...)
#   tiger_stripes(col, curves, width=0.028, taper=True, both=True, ...)
#   spots(col, pts=None, n=10, seed=1, r=(0.035,0.08), c=(0,0,0.45), spread=(0.35,0.35,0.35), both=True, ring=None, ...)
#   tip(col, start=0.65, soft=0.05, by='u', axis=None, lo=0.0, hi=1.0, wave=None, tuft=None, prim=None)
#   root(col, end=0.35, soft=0.05, by='u', axis=None, lo=0.0, hi=1.0, wave=None, tuft=None, prim=None)
#   gradient(col_b, col_a=None, axis=(0,0,1), lo=0.0, hi=1.0, by='axis', center=None, r0=0.0, r1=0.5, steps=0, ...)
#   top_light(amt=0.12, col=None, thresh=0.35, soft=0.2, steps=0, prim=None)
#   underside(amt=0.18, col=None, thresh=-0.12, soft=0.22, z_fade=0.35, steps=0, prim=None)
#   fold_ao(amt=0.26, col=None, lo=0.25, hi=0.88, prim=None)
#   shading(top=0.10, bottom=0.18, ao=0.24, steps=0, prim=None)
#   speckles(col, density=14.0, radius=0.18, fill=0.55, seed=1, both=False, region=None, prim=None)
#   scales(col, edge=None, scale=0.065, dir=(0,1,0), up=(0,0,1), prim=None, ...)
#   feathers(col, edge=None, scale=0.075, dir=(0,-1,0), up=(0,0,1), sharp=0.35, prim=None, ...)
#   bricks(col, mortar=None, size=(0.14,0.07), gap=0.012, stagger=0.5, prim=None, ...)
#   wood(col, grain=None, scale=0.055, axis=(0,0,1), twist=0.4, prim=None, ...)
#   scutes(col, edge=None, hi=None, scale=0.14, gap=0.014, dir=(0,1,0), up=(0,0,1), prim=None, ...)
#   emblem(kind, col, at, size=0.12, dir=(0,-1,0), rot=0.0, edge_col=None, edge_w=0.008, both=False, ...)
#       快捷：star / moon / leaf_mark / heart / bolt / diamond / ring / spiral
#   fur_strokes(col, pts=None, n=12, seed=1, size=0.045, c=(0,-0.15,0.5), spread=(0.25,0.2,0.25), both=True, ...)
#   prim_color(prim, col, alpha=1.0)
#   strokes(col, curves, w=0.006, both=True, prim=None)   # 照坐标画线：爪缝、脚趾缝
#   aa_mask(sd, soft=0.003)                   # 有向距离 → 0..1 清脆抗锯齿遮罩

import math
import numpy as np
from .base import F32, catmull, mirror, mix, rgb, smoothstep, unit
from .clay import _rot_mat

__all__ = [
    'aa_mask', 'patch', 'belly', 'mask', 'stripes', 'tiger_stripes', 'spots',
    'tip', 'root', 'gradient', 'top_light', 'underside', 'fold_ao', 'ao_shade',
    'shading', 'speckles', 'scales', 'feathers', 'bricks', 'wood', 'scutes',
    'emblem', 'star', 'moon', 'leaf_mark', 'heart', 'bolt', 'diamond', 'ring',
    'cross', 'spiral', 'fur_strokes', 'tufts', 'prim_color', 'strokes',
]


# ---------- 基础遮罩与混色 ----------

def aa_mask(sd, soft=0.003):
    """把 3D/2D 有向距离（负值在内）转成清脆抗锯齿的 0..1 遮罩"""
    s = max(float(soft), 1e-5)
    return (F32(1.0) - smoothstep(-s, s, np.asarray(sd, F32))).astype(F32)


def _prim_ok(ctx, prim):
    if prim is None or ctx.prim is None:
        return None
    if isinstance(prim, (list, tuple, set)):
        m = np.zeros(len(ctx.pos), dtype=bool)
        for p in prim:
            m |= (ctx.prim == int(p))
        return m
    return ctx.prim == int(prim)


def _apply(ctx, col, target, m, prim=None, alpha=1.0, edge_col=None, sd=None, edge_w=0.008, soft=0.003, vis=None):
    """把遮罩 m（0..1）对应的颜色 target 盖到 col 上，支持 prim 过滤、可见性裁剪与描边"""
    out = col.copy()
    pm = _prim_ok(ctx, prim)
    a = np.asarray(m, F32) * F32(alpha)
    if pm is not None:
        a = np.where(pm, a, F32(0.0))
    if edge_col is not None and sd is not None and edge_w > 0:
        ew = F32(edge_w)
        # 描边压在轮廓外圈 [-ew*0.4, +ew*0.6]，并乘以 vis 防止穿透背面
        em = (aa_mask(sd - ew * F32(0.6), soft) - aa_mask(sd + ew * F32(0.4), soft))
        em = np.clip(em, F32(0.0), F32(1.0)) * F32(alpha)
        if vis is not None:
            em = em * np.asarray(vis, F32)
        if pm is not None:
            em = np.where(pm, em, F32(0.0))
        ec = rgb(edge_col)
        out = out * (F32(1.0) - em[:, None]) + ec[None, :] * em[:, None]
    tc = target(ctx) if callable(target) else rgb(target)[None, :]
    out = out * (F32(1.0) - a[:, None]) + tc * a[:, None]
    return out.astype(F32)


def _proj_basis(direction, up=(0, 0, 1)):
    """给定朝向 dir，建正交投影基 (right, up_v, fwd)；默认 dir=(0,-1,0) 时 right=+X, up=+Z"""
    fwd = unit(np.asarray(direction, float))
    u = np.asarray(up, float)
    if abs(float(np.dot(fwd, unit(u)))) > 0.94:
        u = np.array([0.0, 1.0, 0.0]) if abs(fwd[1]) < 0.9 else np.array([1.0, 0.0, 0.0])
    # 注意：从正面（-Y）往里看，右侧是 +X（与右手坐标系 right = up × fwd 一致：Z × (-Y) = +X）
    right = unit(np.cross(u, fwd))
    up_v = unit(np.cross(fwd, right))
    return right.astype(F32), up_v.astype(F32), fwd.astype(F32)


def _border_mod(theta, wave=None, tuft=None):
    """计算波浪或毛尖轮廓扰动量（加到有向距离上：正值外扩，负值内凹）"""
    mod = np.zeros_like(theta, dtype=F32)
    if wave is not None:
        amp = float(wave[0])
        freq = float(wave[1]) if len(wave) > 1 else 6.0
        phase = float(wave[2]) if len(wave) > 2 else 0.0
        mod += F32(amp) * np.cos(theta * F32(freq) + F32(phase))
    if tuft is not None:
        amp = float(tuft[0])
        freq = float(tuft[1]) if len(tuft) > 1 else 8.0
        sharp = float(tuft[2]) if len(tuft) > 2 else 1.8
        phase = float(tuft[3]) if len(tuft) > 3 else 0.0
        t = ((theta * F32(freq) / F32(2.0 * math.pi) + F32(phase)) % F32(1.0))
        tri = F32(1.0) - F32(2.0) * np.abs(t - F32(0.5))
        mod += F32(amp) * (tri ** F32(sharp) - F32(0.4))
    return mod


def _sd_poly2d(px, py, poly):
    """精确 2D 任意多边形有向距离（负值在多边形内部）"""
    P = np.asarray(poly, dtype=F32)
    m = len(P)
    d2 = np.full_like(px, F32(1e12))
    inside = np.zeros(px.shape, dtype=bool)
    for i in range(m):
        ax, ay = P[i, 0], P[i, 1]
        bx, by = P[(i + 1) % m, 0], P[(i + 1) % m, 1]
        ex, ey = bx - ax, by - ay
        wx, wy = px - ax, py - ay
        el2 = max(float(ex * ex + ey * ey), 1e-12)
        t = np.clip((wx * ex + wy * ey) / F32(el2), F32(0.0), F32(1.0))
        dx, dy = wx - ex * t, wy - ey * t
        np.minimum(d2, dx * dx + dy * dy, out=d2)
        # 射线奇偶法则判内外
        c1 = (ay <= py) & (by > py)
        c2 = (by <= py) & (ay > py)
        cross = (ex * wy - ey * wx)
        flip = (c1 & (cross > 0)) | (c2 & (cross < 0))
        inside ^= flip
    d = np.sqrt(d2)
    return np.where(inside, -d, d).astype(F32)


def _sd_ell2d(ux, uy, rx, ry):
    """精确近似 2D 椭圆有向距离（负值在内）"""
    rx = F32(max(float(rx), 1e-4))
    ry = F32(max(float(ry), 1e-4))
    k0 = np.sqrt((ux / rx) ** 2 + (uy / ry) ** 2)
    k1 = np.sqrt((ux / (rx * rx)) ** 2 + (uy / (ry * ry)) ** 2)
    return np.where(k0 > 1e-6, k0 * (k0 - F32(1.0)) / np.maximum(k1, F32(1e-9)), -min(rx, ry)).astype(F32)


# ---------- 1. 色块 / 肚皮（patch / belly） ----------

def patch(col, shape='ell', c=(0.0, -0.22, 0.38), r=(0.22, 0.22, 0.28), rot=(0, 0, 0),
          dir=(0, -1, 0), up=(0, 0, 1), poly=None, round=0.03, wave=None, tuft=None,
          dip=None, back_cut=-0.12, depth=0.32, edge_col=None, edge_w=0.008, soft=0.003, prim=None, alpha=1.0):
    """清脆的 3D 色块：
    - shape='ell'：3D 旋转椭球（c, r=(rx,ry,rz), rot）
    - shape='box'：3D 圆角方盒（c, r=(rx,ry,rz), round, rot）
    - shape='front'：从 dir（默认正面 -Y）投影的 2D 椭圆或自定义多边形 poly，带防穿背裁剪；
      支持波浪边 wave=(amp, freq[, phase])、毛尖边 tuft=(amp, freq[, sharp, phase])、额头 M 形下凹 dip=(depth, width)"""
    c3 = np.asarray(c, F32)
    R = _rot_mat(rot)
    right, up_v, fwd = _proj_basis(dir, up)

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        N = ctx.nrm.astype(F32)
        if shape == 'front':
            dp = P - c3
            ux = dp @ right
            uy = dp @ up_v
            if poly is not None:
                sd = _sd_poly2d(ux, uy, poly)
            else:
                if np.ndim(r) == 0:
                    rx = ry = float(r)
                else:
                    rx = float(r[0])
                    ry = float(r[1] if len(r) == 2 else r[2])
                sd = _sd_ell2d(ux, uy, rx, ry)
            theta = np.arctan2(uy, ux)
            if wave is not None or tuft is not None:
                sd = sd - _border_mod(theta, wave=wave, tuft=tuft)
            if dip is not None:
                # 额头上方中间向内压出经典可爱 M 形美人尖（dip=(下凹深度, 半宽)）
                d_dep = F32(float(dip[0]))
                d_wid = F32(float(dip[1]) if len(dip) > 1 else 0.10)
                ry_e = F32(float(r if np.ndim(r) == 0 else (r[1] if len(r) == 2 else r[2])))
                top_w = smoothstep(F32(0.0), ry_e * F32(0.6), uy)
                sd = sd + d_dep * top_w * np.exp(-((ux / np.maximum(d_wid, F32(1e-3))) ** 2))
            # 防穿到背面或身后翘起的尾巴：同时查法线朝向与沿投影轴的深度（并同步裁剪外描边）
            vis = np.ones(len(P), dtype=F32)
            if back_cut is not None:
                dot = N @ fwd
                vis = vis * smoothstep(F32(back_cut - 0.04), F32(back_cut + 0.04), dot)
            if depth is not None:
                lz = dp @ fwd
                vis = vis * smoothstep(F32(-depth - 0.02), F32(-depth + 0.02), lz)
            m = aa_mask(sd, soft) * vis
            return _apply(ctx, cur, col, m, prim=prim, alpha=alpha, edge_col=edge_col, sd=sd, edge_w=edge_w, soft=soft, vis=vis)
        elif shape == 'box':
            rr = np.asarray([r, r, r] if np.ndim(r) == 0 else r, F32)
            rd = F32(min(float(round), float(rr.min()) * 0.95))
            q = (P - c3) @ R
            qa = np.abs(q) - (rr - rd)
            sd = np.sqrt(np.sum(np.maximum(qa, F32(0.0)) ** 2, axis=-1)) + np.minimum(np.maximum(np.maximum(qa[:, 0], qa[:, 1]), qa[:, 2]), F32(0.0)) - rd
            if wave is not None or tuft is not None:
                theta = np.arctan2(q[:, 2], q[:, 0])
                sd = sd - _border_mod(theta, wave=wave, tuft=tuft)
            m = aa_mask(sd, soft)
        else:
            rr = np.asarray([r, r, r] if np.ndim(r) == 0 else r, F32)
            rr = np.maximum(rr, F32(1e-4))
            q = (P - c3) @ R
            k0 = np.sqrt(np.sum((q / rr) ** 2, axis=-1))
            k1 = np.sqrt(np.sum((q / (rr * rr)) ** 2, axis=-1))
            sd = np.where(k0 > 1e-6, k0 * (k0 - F32(1.0)) / np.maximum(k1, F32(1e-9)), -F32(rr.min()))
            if wave is not None or tuft is not None:
                theta = np.arctan2(q[:, 2], q[:, 0])
                sd = sd - _border_mod(theta, wave=wave, tuft=tuft)
            if dip is not None:
                d_dep = F32(float(dip[0]))
                d_wid = F32(float(dip[1]) if len(dip) > 1 else 0.10)
                top_w = smoothstep(F32(0.0), rr[2] * F32(0.6), q[:, 2])
                sd = sd + d_dep * top_w * np.exp(-((q[:, 0] / np.maximum(d_wid, F32(1e-3))) ** 2))
            m = aa_mask(sd, soft)
        return _apply(ctx, cur, col, m, prim=prim, alpha=alpha, edge_col=edge_col, sd=sd, edge_w=edge_w, soft=soft)

    return layer


def belly(col, c=(0.0, -0.20, 0.36), r=(0.22, 0.22, 0.28), shape='ell', **kw):
    """肚皮色块（patch 的便捷写法）"""
    return patch(col, shape=shape, c=c, r=r, **kw)


# ---------- 2. 脸罩 / 眼罩 / 额头白道（mask） ----------

def mask(col, style='band', c=(0.0, -0.22, 0.72), r=(0.24, 0.11), gap=0.11,
         dir=(0, -1, 0), up=(0, 0, 1), tilt=0.0, wave=None, tuft=None,
         back_cut=-0.10, depth=0.30, edge_col=None, edge_w=0.006, soft=0.003, prim=None, alpha=1.0):
    """脸部花纹罩：
    - style='band'：过眼横带（浣熊 / 侠客）
    - style='goggle'：左右双椭圆连起来的眼罩（熊猫 / 猫头鹰）
    - style='blaze'：额头竖道往下展开成口鼻白斑（小火狗类）
    - style='hood'：罩住头顶和后脑勺，只露出正面脸
    - style='half'：按波浪线分上下半张脸"""
    c3 = np.asarray(c, F32)
    right, up_v, fwd = _proj_basis(dir, up)
    rx = float(r[0] if np.ndim(r) > 0 else r)
    ry = float(r[1] if np.ndim(r) > 0 and len(r) > 1 else rx * 0.55)
    ca, sa = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        N = ctx.nrm.astype(F32)
        dp = P - c3
        ux = dp @ right
        uy = dp @ up_v
        dot = N @ fwd

        if style == 'goggle':
            # 左右对称斜椭圆，中间用平滑并连在一起
            ax = np.abs(ux) - F32(gap)
            lx = ax * F32(ca) + uy * F32(sa)
            ly = -ax * F32(sa) + uy * F32(ca)
            sd_eye = _sd_ell2d(lx, ly, rx * 0.52, ry)
            sd_mid = _sd_ell2d(ux, uy, gap * 0.85, ry * 0.42)
            k = F32(0.03)
            h = np.clip(F32(0.5) + F32(0.5) * (sd_mid - sd_eye) / k, F32(0.0), F32(1.0))
            sd = sd_mid * (1 - h) + sd_eye * h - k * h * (1 - h)
        elif style == 'blaze':
            # 上细（额头鼻梁）下宽（口鼻脸颊）的可爱连体白斑
            sd_top = _sd_ell2d(ux, uy - F32(ry * 0.45), rx * 0.28, ry * 0.85)
            sd_bot = _sd_ell2d(ux, uy + F32(ry * 0.45), rx, ry * 0.62)
            k = F32(max(rx * 0.22, 0.025))
            h = np.clip(F32(0.5) + F32(0.5) * (sd_bot - sd_top) / k, F32(0.0), F32(1.0))
            sd = sd_bot * (1 - h) + sd_top * h - k * h * (1 - h)
        elif style == 'hood':
            # 盖住除正面椭圆以外的整个头部
            sd_face = _sd_ell2d(ux, uy, rx, ry)
            if wave is not None or tuft is not None:
                sd_face = sd_face - _border_mod(np.arctan2(uy, ux), wave=wave, tuft=tuft)
            # 正面脸洞在 sd_face < 0 且 dot > back_cut，罩子是其反面
            front_hole = aa_mask(sd_face, soft) * smoothstep(F32(back_cut - 0.1), F32(back_cut + 0.1), dot)
            m = F32(1.0) - front_hole
            return _apply(ctx, cur, col, m, prim=prim, alpha=alpha, edge_col=edge_col, sd=-sd_face, edge_w=edge_w, soft=soft)
        elif style == 'half':
            # 分界线 uy = 波浪（默认涂上半边，r[1] 负值可翻到下半边）
            w = _border_mod(ux * F32(12.0), wave=wave, tuft=tuft) if (wave or tuft) else F32(0.0)
            sd = -(uy - w) if ry >= 0 else (uy - w)
        else:
            # band：横向眼罩带
            sd = _sd_ell2d(ux, uy, rx, ry)
            if wave is not None or tuft is not None:
                sd = sd - _border_mod(np.arctan2(uy, ux), wave=wave, tuft=tuft)

        if style != 'half' and (wave is not None or tuft is not None) and style != 'band':
            sd = sd - _border_mod(np.arctan2(uy, ux), wave=wave, tuft=tuft)
        vis = np.ones(len(P), dtype=F32)
        if back_cut is not None and style != 'half':
            vis = vis * smoothstep(F32(back_cut - 0.04), F32(back_cut + 0.04), dot)
        if depth is not None and style not in ('half', 'hood'):
            lz = dp @ fwd
            vis = vis * smoothstep(F32(-depth - 0.02), F32(-depth + 0.02), lz)
        m = aa_mask(sd, soft) * vis
        return _apply(ctx, cur, col, m, prim=prim, alpha=alpha, edge_col=edge_col, sd=sd, edge_w=edge_w, soft=soft, vis=vis)

    return layer


# ---------- 3. 条纹（stripes / tiger_stripes） ----------

def stripes(col, by='u', count=5, width=0.42, u0=0.08, u1=0.92, phase=0.0,
            axis=(0, 0, 1), step=0.12, offset=0.0, wave=None, side_dir=None, side_cut=0.0,
            curves=None, taper=True, both=True, edge_col=None, edge_w=0.005,
            soft=0.004, prim=None, alpha=1.0):
    """身体条纹（三种模式）：
    - by='u'：沿管子 / 尾巴 / 躯干的 uv.u 方向等距画圈（蜜蜂、虫、条纹尾）
    - by='plane'：按 3D 平行平面切出条纹（axis, step, width, wave），可用 side_dir 限制只画在背上
    - by='curve'：沿 3D 曲线的渐细虎斑（同 tiger_stripes）"""
    if by == 'curve' or curves is not None:
        w0 = float(width) if width < 0.25 else 0.028
        return tiger_stripes(col, curves, width=w0, taper=taper, both=both,
                             edge_col=edge_col, edge_w=edge_w, soft=soft, prim=prim, alpha=alpha)

    ax = unit(np.asarray(axis, float)).astype(F32)
    sdir = unit(np.asarray(side_dir, float)).astype(F32) if side_dir is not None else None
    # 建垂于 ax 的正交轴，方便加波浪
    ref = np.array([1.0, 0.0, 0.0], F32) if abs(float(ax[0])) < 0.8 else np.array([0.0, 1.0, 0.0], F32)
    t1 = unit(np.cross(ax, ref)).astype(F32)

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        N = ctx.nrm.astype(F32)
        if by == 'u':
            if ctx.uv is None:
                return cur
            u = ctx.uv[:, 0].astype(F32)
            if wave is not None:
                v = ctx.uv[:, 1].astype(F32)
                u = u + F32(wave[0]) * np.sin(v * F32(2.0 * math.pi * (wave[1] if len(wave) > 1 else 2.0)))
            in_span = smoothstep(F32(u0 - 0.02), F32(u0 + 0.02), u) * (F32(1.0) - smoothstep(F32(u1 - 0.02), F32(u1 + 0.02), u))
            p = ((u - F32(u0)) / F32(max(u1 - u0, 1e-4)) * F32(count) + F32(phase)) % F32(1.0)
            # 距最近条纹中心的归一化距离（转成大致世界尺度用于抗锯齿）
            sd = (np.abs(p - F32(0.5)) - F32(width * 0.5)) * F32(max(u1 - u0, 0.1) / max(count, 1))
            m = aa_mask(sd, soft) * in_span
        else:
            s = P @ ax + F32(offset)
            if wave is not None:
                ang = (P @ t1) * F32(wave[1] if len(wave) > 1 else 14.0)
                s = s + F32(wave[0]) * np.sin(ang + F32(wave[2] if len(wave) > 2 else 0.0))
            st = F32(max(float(step), 1e-3))
            p = ((s / st + F32(phase)) % F32(1.0))
            sd = (np.abs(p - F32(0.5)) - F32(width * 0.5)) * st
            m = aa_mask(sd, soft)
        if sdir is not None:
            m = m * smoothstep(F32(side_cut - 0.12), F32(side_cut + 0.12), N @ sdir)
        return _apply(ctx, cur, col, m, prim=prim, alpha=alpha, edge_col=edge_col, sd=sd, edge_w=edge_w, soft=soft)

    return layer


def tiger_stripes(col, curves, width=0.028, taper=True, both=True, samples=14,
                  edge_col=None, edge_w=0.005, soft=0.003, prim=None, alpha=1.0):
    """沿 3D 曲线的渐细虎斑（每条曲线是一串 3D 点，可带第 4 维粗细；taper=True 两头收尖，both=True 左右对称）"""
    raw_list = list(curves)
    if both:
        for cv in list(curves):
            # 若整条线完全在 X=0 中轴线上就不重复镜像
            xs = [abs(float(p[0])) for p in cv]
            if max(xs) > 1e-3:
                raw_list.append([(-float(p[0]),) + tuple(float(x) for x in p[1:]) for p in cv])
    # 按每条曲线建紧凑包围盒，跳过 90%+ 无关像素（1024px 烤贴图提速约 10 倍）
    curve_groups = []
    pad_m = float(soft) * 2.0 + (float(edge_w) if edge_col is not None else 0.0) + 0.005
    for cv in raw_list:
        pts = np.asarray([[float(p[0]), float(p[1]), float(p[2])] for p in cv], float)
        if len(cv[0]) >= 4:
            ws = np.asarray([float(p[3]) for p in cv], float)
        else:
            ws = np.full(len(cv), float(width), float)
        n_s = max(6, int(samples))
        C = catmull(np.column_stack([pts, ws]), n_s)
        P3 = C[:, :3].astype(F32)
        W = np.maximum(C[:, 3], 1e-4).astype(F32)
        if taper:
            ts = np.linspace(0.0, 1.0, n_s, dtype=F32)
            # 两端平滑收成尖角（像画里的火猫/老虎条纹）
            W = W * (np.maximum(np.sin(ts * F32(math.pi)), F32(0.0)) ** F32(0.68))
            W = np.maximum(W, F32(0.0015))
        w_max = float(W.max()) + pad_m
        lo = P3.min(axis=0) - F32(w_max)
        hi = P3.max(axis=0) + F32(w_max)
        c_segs = []
        for i in range(n_s - 1):
            a = P3[i]; ab = P3[i + 1] - a
            ab2 = max(float(np.dot(ab, ab)), 1e-10)
            c_segs.append((a, ab, F32(ab2), W[i], W[i + 1]))
        curve_groups.append((lo, hi, c_segs))

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        sd = np.full(len(P), F32(1e9), dtype=F32)
        for lo, hi, c_segs in curve_groups:
            bm = (
                (P[:, 0] >= lo[0]) & (P[:, 0] <= hi[0]) &
                (P[:, 1] >= lo[1]) & (P[:, 1] <= hi[1]) &
                (P[:, 2] >= lo[2]) & (P[:, 2] <= hi[2])
            )
            if not np.any(bm):
                continue
            idx = np.where(bm)[0]
            Ps = P[idx]
            ds = sd[idx]
            for a, ab, ab2, w0, w1 in c_segs:
                pa = Ps - a
                h = np.clip((pa[:, 0] * ab[0] + pa[:, 1] * ab[1] + pa[:, 2] * ab[2]) / ab2, F32(0.0), F32(1.0))
                ex = pa[:, 0] - ab[0] * h
                ey = pa[:, 1] - ab[1] * h
                ez = pa[:, 2] - ab[2] * h
                d = np.sqrt(ex * ex + ey * ey + ez * ez) - (w0 + (w1 - w0) * h)
                np.minimum(ds, d, out=ds)
            sd[idx] = ds
        m = aa_mask(sd, soft)
        return _apply(ctx, cur, col, m, prim=prim, alpha=alpha, edge_col=edge_col, sd=sd, edge_w=edge_w, soft=soft)

    return layer


# ---------- 4. 斑点（spots） ----------

def spots(col, pts=None, n=10, seed=1, r=(0.035, 0.085), c=(0.0, 0.0, 0.45),
          spread=(0.32, 0.30, 0.35), min_gap=0.015, both=True, stretch=(1.0, 1.0, 1.0),
          ring=None, ring_w=0.01, soft=0.003, prim=None, alpha=1.0):
    """表面斑点：可手写 pts=[(x,y,z,r), ...]，也可按 seed 自动撒点（带最小间距，可选对称与套圈）"""
    items = []
    if pts is not None:
        r_def = float(r[0] if np.ndim(r) > 0 else r)
        for p in pts:
            if len(p) >= 4:
                items.append((float(p[0]), float(p[1]), float(p[2]), float(p[3])))
            else:
                items.append((float(p[0]), float(p[1]), float(p[2]), r_def))
    else:
        rng = np.random.default_rng(int(seed))
        r_lo, r_hi = (float(r[0]), float(r[1])) if np.ndim(r) > 0 else (float(r) * 0.75, float(r) * 1.25)
        c0 = np.asarray(c, float)
        sp = np.asarray([spread] * 3 if np.ndim(spread) == 0 else spread, float)
        target = n // 2 if both else n
        tries = 0
        while len(items) < target and tries < target * 40:
            tries += 1
            # 均匀撒在椭球壳表面附近，斑点分布自然
            v = rng.normal(size=3)
            v /= (np.linalg.norm(v) + 1e-9)
            if both:
                v[0] = abs(v[0])
                if v[0] < 0.18:
                    v[0] = 0.18 + rng.uniform(0, 0.5)
            p = c0 + v * sp
            rad = float(rng.uniform(r_lo, r_hi))
            ok = True
            for ox, oy, oz, orad in items:
                if math.dist((p[0], p[1], p[2]), (ox, oy, oz)) < (rad + orad + float(min_gap)):
                    ok = False
                    break
            if ok:
                items.append((float(p[0]), float(p[1]), float(p[2]), rad))

    if both:
        all_items = list(items)
        for x, y, z, rad in items:
            if abs(x) > 1e-3:
                all_items.append((-x, y, z, rad))
    else:
        all_items = items

    inv_st = F32(1.0) / np.maximum(np.asarray(stretch, F32), F32(1e-3))
    st_arr = np.maximum(np.asarray(stretch, F32), F32(1e-3))
    pad_s = F32(float(soft) * 2.0 + (float(ring_w) if ring is not None else 0.0) + 0.005)

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        sd = np.full(len(P), F32(1e9), dtype=F32)
        for x, y, z, rad in all_items:
            ext = st_arr * F32(rad) + pad_s
            bm = (
                (np.abs(P[:, 0] - F32(x)) <= ext[0]) &
                (np.abs(P[:, 1] - F32(y)) <= ext[1]) &
                (np.abs(P[:, 2] - F32(z)) <= ext[2])
            )
            if not np.any(bm):
                continue
            idx = np.where(bm)[0]
            q = (P[idx] - np.array([x, y, z], F32)) * inv_st
            d = np.sqrt(np.sum(q * q, axis=-1)) - F32(rad)
            sd[idx] = np.minimum(sd[idx], d)
        m = aa_mask(sd, soft)
        return _apply(ctx, cur, col, m, prim=prim, alpha=alpha, edge_col=ring, sd=sd, edge_w=ring_w, soft=soft)

    return layer


# ---------- 5. 尖端色 / 根部色 / 渐变（tip / root / gradient） ----------

def tip(col, start=0.65, soft=0.04, by='u', axis=(0, 0, 1), lo=0.0, hi=1.0,
        wave=None, tuft=None, prim=None, alpha=1.0):
    """尖端上色（耳尖、尾尖、爪袜、角尖、叶尖）：沿 uv.u 或任意 3D 轴"""
    ax = unit(np.asarray(axis, float)).astype(F32)

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        if by == 'u' and ctx.uv is not None:
            t = ctx.uv[:, 0].astype(F32)
            ang = ctx.uv[:, 1].astype(F32) * F32(2.0 * math.pi)
        else:
            s = P @ ax
            t = (s - F32(lo)) / F32(max(hi - lo, 1e-4))
            ang = np.arctan2(P[:, 1], P[:, 0])
        if wave is not None or tuft is not None:
            t = t + _border_mod(ang, wave=wave, tuft=tuft)
        m = smoothstep(F32(start - soft), F32(start + soft), t)
        return _apply(ctx, cur, col, m, prim=prim, alpha=alpha)

    return layer


def root(col, end=0.35, soft=0.04, by='u', axis=(0, 0, 1), lo=0.0, hi=1.0,
         wave=None, tuft=None, prim=None, alpha=1.0):
    """根部上色（与 tip 相反，从 0 到 end）"""
    ax = unit(np.asarray(axis, float)).astype(F32)

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        if by == 'u' and ctx.uv is not None:
            t = ctx.uv[:, 0].astype(F32)
            ang = ctx.uv[:, 1].astype(F32) * F32(2.0 * math.pi)
        else:
            s = P @ ax
            t = (s - F32(lo)) / F32(max(hi - lo, 1e-4))
            ang = np.arctan2(P[:, 1], P[:, 0])
        if wave is not None or tuft is not None:
            t = t + _border_mod(ang, wave=wave, tuft=tuft)
        m = F32(1.0) - smoothstep(F32(end - soft), F32(end + soft), t)
        return _apply(ctx, cur, col, m, prim=prim, alpha=alpha)

    return layer


def gradient(col_b, col_a=None, axis=(0, 0, 1), lo=0.0, hi=1.0, by='axis',
             center=None, r0=0.0, r1=0.5, steps=0, prim=None, alpha=1.0):
    """渐变层：支持沿轴 / 沿 u / 径向，steps>0 时切成干净的卡通阶梯色（2–3 阶）"""
    ax = unit(np.asarray(axis, float)).astype(F32)
    cb = rgb(col_b)
    ca = rgb(col_a) if col_a is not None else None
    c3 = np.asarray(center, F32) if center is not None else None

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        if by == 'u' and ctx.uv is not None:
            t = np.clip((ctx.uv[:, 0] - F32(lo)) / F32(max(hi - lo, 1e-4)), F32(0.0), F32(1.0))
        elif by == 'radial' or c3 is not None:
            cc = c3 if c3 is not None else np.array([0.0, 0.0, 0.5], F32)
            d = np.linalg.norm(P - cc, axis=-1)
            t = np.clip((d - F32(r0)) / F32(max(r1 - r0, 1e-4)), F32(0.0), F32(1.0))
        else:
            s = P @ ax
            t = np.clip((s - F32(lo)) / F32(max(hi - lo, 1e-4)), F32(0.0), F32(1.0))
        if steps and int(steps) > 1:
            st = float(int(steps) - 1)
            # 阶梯之间保留 0.03 的清脆抗锯齿过渡
            q = t * F32(st)
            k = np.floor(q)
            f = smoothstep(F32(0.46), F32(0.54), q - k)
            t = np.clip((k + f) / F32(st), F32(0.0), F32(1.0))
        if ca is not None:
            tc = ca[None, :] * (F32(1.0) - t[:, None]) + cb[None, :] * t[:, None]
            return _apply(ctx, cur, lambda _: tc, np.ones(len(P), F32), prim=prim, alpha=alpha)
        return _apply(ctx, cur, cb, t, prim=prim, alpha=alpha)

    return layer


# ---------- 6. 顶光提亮、底面压暗、夹缝 AO（干净 2-3 阶，不发灰） ----------

def top_light(amt=0.11, col=None, thresh=0.38, soft=0.18, steps=0, dir=(0.0, -0.25, 0.96), prim=None):
    """顶面暖亮（像画里头顶和背上的高光区）"""
    ld = unit(np.asarray(dir, float)).astype(F32)
    hc = rgb(col) if col is not None else None

    def layer(ctx, cur):
        d = ctx.nrm.astype(F32) @ ld
        s = F32(0.035 if steps else max(soft, 1e-3))
        m = smoothstep(F32(thresh) - s, F32(thresh) + s, d)
        if hc is not None:
            return _apply(ctx, cur, hc, m * F32(amt), prim=prim)
        # 往暖白方向提亮，避免洗白发灰
        hi_col = np.clip(cur + (np.array([1.0, 0.99, 0.94], F32) - cur) * F32(amt), 0.0, 1.0)
        return _apply(ctx, cur, lambda _: hi_col, m, prim=prim)

    return layer


def underside(amt=0.18, col=None, thresh=-0.12, soft=0.22, z_fade=0.30, steps=0, prim=None):
    """底面和下腹压暗（向微冷深色偏移，保持卡通色干净饱满）"""
    sc = rgb(col) if col is not None else None

    def layer(ctx, cur):
        nz = ctx.nrm[:, 2].astype(F32)
        s = F32(0.04 if steps else max(soft, 1e-3))
        m = F32(1.0) - smoothstep(F32(thresh) - s, F32(thresh) + s, nz)
        if z_fade > 0:
            z = ctx.pos[:, 2].astype(F32)
            # 越接近脚底（z<z_fade）越带一点底影
            zm = (F32(1.0) - smoothstep(F32(0.0), F32(z_fade), z)) * F32(0.45)
            m = np.clip(m + zm * (F32(1.0) - m), F32(0.0), F32(1.0))
        if sc is not None:
            return _apply(ctx, cur, sc, m * F32(amt), prim=prim)
        # 暗部偏一点饱和冷暗（比纯灰乘法好看得多）
        tint = np.array([1.0 - amt * 1.05, 1.0 - amt * 1.12, 1.0 - amt * 0.85], F32)
        sh = np.clip(cur * tint[None, :], 0.0, 1.0)
        return _apply(ctx, cur, lambda _: sh, m, prim=prim)

    return layer


def fold_ao(amt=0.24, col=None, lo=0.22, hi=0.88, prim=None):
    """夹缝轻压暗（腋下、下巴、耳窝、趾缝；用场算出的 ctx.ao，零噪点）"""
    sc = rgb(col) if col is not None else None

    def layer(ctx, cur):
        if ctx.ao is None:
            return cur
        occ = F32(1.0) - smoothstep(F32(lo), F32(hi), ctx.ao.astype(F32))
        if sc is not None:
            return _apply(ctx, cur, sc, occ * F32(amt), prim=prim)
        tint = np.array([1.0 - amt * 1.05, 1.0 - amt * 1.14, 1.0 - amt * 0.90], F32)
        sh = np.clip(cur * tint[None, :], 0.0, 1.0)
        return _apply(ctx, cur, lambda _: sh, occ, prim=prim)

    return layer


ao_shade = fold_ao


def shading(top=0.10, bottom=0.17, ao=0.22, steps=0, prim=None):
    """一键加干净的 2-3 阶明暗（顶光 + 底影 + 夹缝 AO）"""
    f_top = top_light(amt=top, steps=steps, prim=prim) if top > 0 else None
    f_bot = underside(amt=bottom, steps=steps, prim=prim) if bottom > 0 else None
    f_ao = fold_ao(amt=ao, prim=prim) if ao > 0 else None

    def layer(ctx, cur):
        c = cur
        if f_top: c = f_top(ctx, c)
        if f_bot: c = f_bot(ctx, c)
        if f_ao: c = f_ao(ctx, c)
        return c

    return layer


# ---------- 7. 细碎斑点（speckles，干净圆点，无噪点脏污） ----------

def _hash3(ix, iy, iz, seed):
    s = np.uint32((int(seed) * 1274126177) & 0xFFFFFFFF)
    h = (ix.astype(np.uint32) * np.uint32(374761393)
         ^ iy.astype(np.uint32) * np.uint32(668265263)
         ^ iz.astype(np.uint32) * np.uint32(2147483647)
         ^ s)
    h = (h ^ (h >> np.uint32(13))) * np.uint32(1274126177)
    return (h ^ (h >> np.uint32(16))).astype(F32) / F32(4294967296.0)


def speckles(col, density=14.0, radius=0.18, fill=0.55, seed=1, both=False,
             region=None, soft=0.025, prim=None, alpha=1.0):
    """干净的细小平涂圆点（3D 网格抖动圆点，绝不是糊噪点；适合石头、蛋壳、蟾蜍背、星点）"""
    den = F32(max(float(density), 1.0))
    rad = F32(np.clip(radius, 0.04, 0.42))
    fl = F32(np.clip(fill, 0.0, 1.0))
    sd_i = int(seed)

    def layer(ctx, cur):
        P = ctx.pos.astype(F32).copy()
        if both:
            P[:, 0] = np.abs(P[:, 0])
        Q = P * den
        cell = np.floor(Q).astype(np.int32)
        frac = Q - cell.astype(F32)
        # 在当前格内放一个抖动圆心（0.2..0.8 避免跨格截断）
        jx = F32(0.22) + F32(0.56) * _hash3(cell[:, 0], cell[:, 1], cell[:, 2], sd_i + 1)
        jy = F32(0.22) + F32(0.56) * _hash3(cell[:, 0], cell[:, 1], cell[:, 2], sd_i + 2)
        jz = F32(0.22) + F32(0.56) * _hash3(cell[:, 0], cell[:, 1], cell[:, 2], sd_i + 3)
        on = _hash3(cell[:, 0], cell[:, 1], cell[:, 2], sd_i + 4) < fl
        rs = rad * (F32(0.75) + F32(0.45) * _hash3(cell[:, 0], cell[:, 1], cell[:, 2], sd_i + 5))
        d = np.sqrt((frac[:, 0] - jx) ** 2 + (frac[:, 1] - jy) ** 2 + (frac[:, 2] - jz) ** 2) - rs
        m = np.where(on, aa_mask(d, soft), F32(0.0))
        if region is not None:
            lo, hi = np.asarray(region[0], F32), np.asarray(region[1], F32)
            m = np.where(np.all((ctx.pos >= lo) & (ctx.pos <= hi), axis=-1), m, F32(0.0))
        return _apply(ctx, cur, col, m, prim=prim, alpha=alpha)

    return layer


# ---------- 8. 表面几何花纹：鳞片 / 羽毛 / 砖墙 / 木纹 / 龟甲 ----------

def _surface_coords(ctx, dir=(0, 1, 0), up=(0, 0, 1), use_uv=False, period=None):
    """给表面花纹建局部 (u, v) 展开坐标；指定 period 时周长对齐整数周期，绕身体一圈 0 接缝"""
    P = ctx.pos.astype(F32)
    if use_uv and ctx.uv is not None:
        return ctx.uv[:, 1].astype(F32), ctx.uv[:, 0].astype(F32)
    right, up_v, fwd = _proj_basis(dir, up)
    x = P @ right
    z = P @ up_v
    y = P @ fwd
    # 绕该零件的中心展开（多球或偏心零件也能正确闭合），周长凑成 period 整数倍消除 ±π 接缝
    xc = float(np.median(x)) if len(x) else 0.0
    yc = float(np.median(y)) if len(y) else 0.0
    dx, dy = x - F32(xc), y - F32(yc)
    ang = np.arctan2(dx, dy)
    r_est = np.maximum(np.sqrt(dx * dx + dy * dy), F32(0.14))
    circ = 2.0 * math.pi * float(np.median(r_est))
    if period is not None and float(period) > 1e-5:
        n_rep = max(4, int(round(circ / float(period))))
        u = (ang / F32(2.0 * math.pi)) * F32(n_rep * float(period))
    else:
        u = ang * F32(circ / (2.0 * math.pi))
    return u.astype(F32), z.astype(F32)


def scales(col, edge=None, scale=0.065, dir=(0, 1, 0), up=(0, 0, 1),
           side_dir=None, side_cut=0.0, use_uv=False, soft=0.003, prim=None, alpha=1.0):
    """叠瓦鱼鳞 / 龙鳞（半圆交错叠片，两色清脆平涂）"""
    sc = F32(max(float(scale), 1e-3))
    sdir = unit(np.asarray(side_dir, float)).astype(F32) if side_dir is not None else None

    def layer(ctx, cur):
        u, v = _surface_coords(ctx, dir=dir, up=up, use_uv=use_uv, period=float(sc))
        gx = u / sc
        gy = v / (sc * F32(0.75))
        # 两层交错半圆，上排压下排
        row = np.floor(gy)
        best_sd = np.full_like(gx, F32(1e3))
        in_scale = np.zeros_like(gx)
        for dr in (0, 1):
            r_id = row + F32(dr)
            off = F32(0.5) * (np.abs(r_id) % F32(2.0))
            lx = ((gx + off) % F32(1.0)) - F32(0.5)
            ly = gy - r_id
            # 圆心在 (0, 0.45)，半径 0.52 的下弧
            sd_c = np.sqrt(lx * lx + (ly - F32(0.45)) ** 2) - F32(0.52)
            # 只看最靠前的这一排（dr=1 的上排盖住下排）
            if dr == 0:
                best_sd = sd_c
                in_scale = aa_mask(sd_c * sc, soft)
            else:
                over = aa_mask(sd_c * sc, soft)
                best_sd = np.where(sd_c < F32(0.06), sd_c, best_sd)
                in_scale = np.maximum(in_scale * (F32(1.0) - over), over * F32(0.65))
        # 每片鳞内部亮、边缘沟暗（干净两色）
        rim = aa_mask((np.abs(best_sd) - F32(0.055)) * sc, soft)
        m_fill = aa_mask((best_sd + F32(0.05)) * sc, soft)
        if sdir is not None:
            vis = smoothstep(F32(side_cut - 0.12), F32(side_cut + 0.12), ctx.nrm.astype(F32) @ sdir)
            m_fill = m_fill * vis
            rim = rim * vis
        out = _apply(ctx, cur, col, m_fill, prim=prim, alpha=alpha * 0.85)
        if edge is not None:
            out = _apply(ctx, out, edge, rim, prim=prim, alpha=alpha)
        return out

    return layer


def feathers(col, edge=None, scale=0.075, dir=(0, -1, 0), up=(0, 0, 1),
             sharp=0.35, side_dir=None, side_cut=0.0, soft=0.003, prim=None, alpha=1.0):
    """叠层羽毛花纹（猫头鹰胸羽 / 鸟背羽；sharp 越高羽尖越尖）"""
    sc = F32(max(float(scale), 1e-3))
    sh = F32(np.clip(sharp, 0.0, 0.9))
    sdir = unit(np.asarray(side_dir, float)).astype(F32) if side_dir is not None else None

    def layer(ctx, cur):
        u, v = _surface_coords(ctx, dir=dir, up=up, period=float(sc))
        gx = u / sc
        gy = v / (sc * F32(0.95))
        row = np.floor(gy)
        off = F32(0.5) * (np.abs(row) % F32(2.0))
        lx = ((gx + off) % F32(1.0)) - F32(0.5)
        ly = gy - row
        # 羽片外轮廓：底部带尖的 U 形
        tip_y = F32(0.15) + sh * F32(0.25) * np.abs(lx) * F32(2.0)
        sd = np.sqrt((lx * F32(1.15)) ** 2 + np.minimum(ly - F32(0.55), F32(0.0)) ** 2) - (F32(0.48) - tip_y * F32(0.35))
        # 每片羽毛一条清脆的 V 形/U 形暗色描边
        rim = aa_mask((np.abs(sd) - F32(0.06)) * sc, soft)
        fill = aa_mask((sd + F32(0.08)) * sc, soft)
        if sdir is not None:
            vis = smoothstep(F32(side_cut - 0.12), F32(side_cut + 0.12), ctx.nrm.astype(F32) @ sdir)
            rim *= vis; fill *= vis
        out = _apply(ctx, cur, col, fill * F32(0.75), prim=prim, alpha=alpha)
        if edge is not None:
            out = _apply(ctx, out, edge, rim, prim=prim, alpha=alpha)
        return out

    return layer


def bricks(col, mortar=None, size=(0.14, 0.075), gap=0.010, stagger=0.5,
           dir=(0, -1, 0), up=(0, 0, 1), vary=0.06, soft=0.0025, prim=None, alpha=1.0):
    """工字错缝砖墙花纹（城墙 / 砖块怪；每块砖带轻微明暗差 + 清脆灰缝）"""
    bw, bh = F32(max(float(size[0]), 1e-3)), F32(max(float(size[1]), 1e-3))
    gw = F32(max(float(gap), 1e-4))
    st = F32(float(stagger))
    base_c = rgb(col)

    def layer(ctx, cur):
        u, v = _surface_coords(ctx, dir=dir, up=up, period=float(bw))
        row = np.floor(v / bh)
        u_sh = u + (row % F32(2.0)) * st * bw
        col_i = np.floor(u_sh / bw)
        lu = (u_sh % bw)
        lv = (v % bh)
        du = np.minimum(lu, bw - lu)
        dv = np.minimum(lv, bh - lv)
        sd_gap = np.minimum(du, dv) - gw * F32(0.5)
        is_brick = aa_mask(-sd_gap, soft)
        # 每块砖固定一档干净的明暗微差（3 档）
        h = _hash3(col_i.astype(np.int32), row.astype(np.int32), np.zeros_like(row, np.int32), 17)
        tone = np.where(h < 0.33, F32(1.0 - vary), np.where(h > 0.67, F32(1.0 + vary), F32(1.0)))
        bcol = np.clip(base_c[None, :] * tone[:, None], 0.0, 1.0)
        out = _apply(ctx, cur, lambda _: bcol, is_brick, prim=prim, alpha=alpha)
        if mortar is not None:
            out = _apply(ctx, out, mortar, F32(1.0) - is_brick, prim=prim, alpha=alpha)
        return out

    return layer


def wood(col, grain=None, scale=0.055, axis=(0, 0, 1), twist=0.35, soft=0.004, prim=None, alpha=1.0):
    """平涂风格化木纹（2-3 阶顺纹色带，干净不脏）"""
    ax = unit(np.asarray(axis, float)).astype(F32)
    ref = np.array([1.0, 0.0, 0.0], F32) if abs(float(ax[0])) < 0.8 else np.array([0.0, 1.0, 0.0], F32)
    x_ax = unit(np.cross(ax, ref)).astype(F32)
    y_ax = np.cross(ax, x_ax).astype(F32)
    sc = F32(max(float(scale), 1e-3))

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        z = P @ ax
        x = P @ x_ax
        y = P @ y_ax
        r = np.sqrt(x * x + y * y)
        # 轻度波纹年轮
        w = r + F32(twist) * sc * np.sin(z * F32(8.0) + np.arctan2(y, x) * F32(2.0))
        p = (w / sc) % F32(1.0)
        sd1 = (np.abs(p - F32(0.5)) - F32(0.22)) * sc
        m1 = aa_mask(sd1, soft)
        out = _apply(ctx, cur, col, m1, prim=prim, alpha=alpha)
        if grain is not None:
            sd2 = (np.abs(p - F32(0.5)) - F32(0.06)) * sc
            out = _apply(ctx, out, grain, aa_mask(sd2, soft), prim=prim, alpha=alpha)
        return out

    return layer


def scutes(col, edge=None, hi=None, scale=0.14, gap=0.012, dir=(0, 1, 0), up=(0, 0, 1),
           soft=0.003, prim=None, alpha=1.0):
    """六边形龟甲 / 盔甲盾片（清脆沟缝 + 可选中心高光块）"""
    sc = F32(max(float(scale), 1e-3))
    gw = F32(max(float(gap), 1e-4))
    S3 = F32(math.sqrt(3.0))

    def _hex_dist(px, py):
        # 精确 2D 六边形网格距边界距离（0 在边上，正值向中心递增）
        qx = np.abs(px)
        qy = np.abs(py)
        return np.maximum(qx * F32(0.5) + qy * (S3 * F32(0.5)), qx)

    def layer(ctx, cur):
        u, v = _surface_coords(ctx, dir=dir, up=up, period=float(sc) * math.sqrt(3.0))
        # 把 (u, v) 映到两组交错的矩形六边形晶胞里，取最近格心
        gx = u / sc
        gy = v / sc
        rx1 = np.floor(gx / S3 + F32(0.5)) * S3
        ry1 = np.floor(gy + F32(0.5))
        d1x, d1y = gx - rx1, gy - ry1
        rx2 = np.floor((gx - S3 * F32(0.5)) / S3 + F32(0.5)) * S3 + S3 * F32(0.5)
        ry2 = np.floor((gy - F32(0.5)) + F32(0.5)) + F32(0.5)
        d2x, d2y = gx - rx2, gy - ry2
        use1 = (d1x * d1x + d1y * d1y) < (d2x * d2x + d2y * d2y)
        lx = np.where(use1, d1x, d2x)
        ly = np.where(use1, d1y, d2y)
        # 六边形外接边距 = sqrt(3)/4 ≈ 0.433
        hd = _hex_dist(ly, lx)
        edge_d = (F32(0.5) - hd) * sc
        m_plate = aa_mask(gw * F32(0.5) - edge_d, soft)
        out = _apply(ctx, cur, col, m_plate, prim=prim, alpha=alpha)
        if edge is not None:
            out = _apply(ctx, out, edge, F32(1.0) - m_plate, prim=prim, alpha=alpha)
        if hi is not None:
            m_hi = aa_mask(F32(0.18) * sc - edge_d, soft)
            out = _apply(ctx, out, hi, m_hi, prim=prim, alpha=alpha)
        return out

    return layer


# ---------- 9. 投影徽记（星 / 月 / 叶 / 心 / 闪电 / 菱形 / 环 / 螺旋） ----------

def _sd_star2d(x, y, r, n=5, inner=0.45):
    """精确 n 角星 2D 有向距离"""
    an = math.pi / n
    pts = []
    for i in range(2 * n):
        rad = r if (i % 2 == 0) else (r * inner)
        # +Y 朝上，所以主星尖朝 +Y 用 +math.pi*0.5
        ang = math.pi * 0.5 + i * an
        pts.append((rad * math.cos(ang), rad * math.sin(ang)))
    return _sd_poly2d(x, y, pts)


def _sd_heart2d(x, y, r):
    """可爱圆润心形 2D 有向距离（缩放后归到世界尺寸 r）"""
    px = np.abs(x / F32(r))
    py = (y / F32(r)) + F32(0.52)
    c1 = (px + py) > F32(1.0)
    d1 = np.sqrt((px - F32(0.25)) ** 2 + (py - F32(0.75)) ** 2) - F32(math.sqrt(2.0) / 4.0)
    t = F32(0.5) * np.maximum(px + py, F32(0.0))
    d2a = (px) ** 2 + (py - F32(1.0)) ** 2
    d2b = (px - t) ** 2 + (py - t) ** 2
    d2 = np.sqrt(np.minimum(d2a, d2b)) * np.sign(px - py)
    return np.where(c1, d1, d2).astype(F32) * F32(r)


def _sd_emblem(kind, ux, uy, size, **opt):
    r = F32(max(float(size), 1e-4))
    if kind == 'star':
        return _sd_star2d(ux, uy, float(r), n=int(opt.get('points', 5)), inner=float(opt.get('inner', 0.45)))
    if kind == 'moon':
        # 弯月 = 主圆减去偏移圆
        off = F32(float(opt.get('offset', 0.42))) * r
        r2 = F32(float(opt.get('cut_r', 0.88))) * r
        d1 = np.sqrt(ux * ux + uy * uy) - r
        d2 = np.sqrt((ux - off) ** 2 + (uy - off * F32(0.25)) ** 2) - r2
        return np.maximum(d1, -d2)
    if kind == 'heart':
        return _sd_heart2d(ux, uy, float(r))
    if kind == 'leaf':
        # 双弧交集形成饱满的尖头树叶
        w = F32(float(opt.get('width', 0.62))) * r
        off = (r * r - w * w) / np.maximum(F32(2.0) * w, F32(1e-4))
        rc = off + w
        d1 = np.sqrt((ux + off) ** 2 + uy * uy) - rc
        d2 = np.sqrt((ux - off) ** 2 + uy * uy) - rc
        return np.maximum(d1, d2)
    if kind == 'diamond':
        # 4 角菱形 / 四角星
        wx = F32(float(opt.get('aspect', 0.72)))
        return (np.abs(ux) / wx + np.abs(uy) - r) * F32(0.7)
    if kind == 'bolt':
        pts = [(-0.08, 1.0), (0.48, 1.0), (0.06, 0.12), (0.50, 0.12), (-0.36, -1.0), (-0.06, -0.06), (-0.48, -0.06)]
        return _sd_poly2d(ux, uy, [(px * float(r), py * float(r)) for px, py in pts])
    if kind == 'ring':
        thick = F32(float(opt.get('thick', 0.24))) * r
        return np.abs(np.sqrt(ux * ux + uy * uy) - r * F32(0.82)) - thick * F32(0.5)
    if kind == 'cross':
        w = F32(float(opt.get('thick', 0.34))) * r
        dx = np.maximum(np.abs(ux) - r, np.abs(uy) - w)
        dy = np.maximum(np.abs(ux) - w, np.abs(uy) - r)
        return np.minimum(dx, dy)
    if kind == 'spiral':
        # 阿基米德螺旋线（涡纹 / 腮红旋涡）
        turns = F32(float(opt.get('turns', 2.0)))
        thick = F32(float(opt.get('thick', 0.11))) * r
        rad = np.sqrt(ux * ux + uy * uy)
        ang = np.arctan2(uy, ux)
        step = r / turns
        k = np.round((rad - (ang / F32(2.0 * math.pi)) * step) / step)
        k = np.clip(k, F32(0.0), turns)
        r_arm = (k + ang / F32(2.0 * math.pi)) * step
        return np.maximum(np.abs(rad - r_arm) - thick, rad - r)
    if kind == 'circle' or kind == 'oval':
        asp = float(opt.get('aspect', 1.0))
        return _sd_ell2d(ux, uy, float(r) * asp, float(r))
    if kind == 'poly':
        return _sd_poly2d(ux, uy, [(px * float(r), py * float(r)) for px, py in opt['poly']])
    raise ValueError(f'不认识的徽记类型：{kind!r}')


def emblem(kind, col, at, size=0.11, dir=(0, -1, 0), up=(0, 0, 1), rot=0.0,
           back_cut=0.0, depth=0.35, both=False, edge_col=None, edge_w=0.007,
           soft=0.0025, prim=None, alpha=1.0, **opt):
    """把清脆的 2D 矢量徽记（star/moon/leaf/heart/bolt/diamond/ring/cross/spiral/circle）投影到表面"""
    sites = [(np.asarray(at, F32), np.asarray(dir, F32), float(rot))]
    if both and abs(float(at[0])) > 1e-3:
        sites.append((mirror(at).astype(F32), mirror(dir).astype(F32), -float(rot)))

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        N = ctx.nrm.astype(F32)
        sd_all = np.full(len(P), F32(1e9), dtype=F32)
        vis_all = np.zeros(len(P), dtype=F32)
        for c3, d3, deg in sites:
            right, up_v, fwd = _proj_basis(d3, up)
            dp = P - c3
            lx = dp @ right
            ly = dp @ up_v
            lz = dp @ fwd
            ca, sa = math.cos(math.radians(deg)), math.sin(math.radians(deg))
            ux = lx * F32(ca) - ly * F32(sa)
            uy = lx * F32(sa) + ly * F32(ca)
            sd = _sd_emblem(kind, ux, uy, size, **opt)
            vis = smoothstep(F32(back_cut - 0.04), F32(back_cut + 0.04), N @ fwd)
            if depth is not None:
                vis = vis * (F32(1.0) - smoothstep(F32(depth * 0.7), F32(depth), np.abs(lz)))
            # 只有看得见的那一侧才更新最小距离
            sd_v = np.where(vis > 0.01, sd, F32(1e9))
            better = sd_v < sd_all
            sd_all = np.where(better, sd_v, sd_all)
            vis_all = np.where(better, vis, vis_all)
        m = aa_mask(sd_all, soft) * vis_all
        return _apply(ctx, cur, col, m, prim=prim, alpha=alpha, edge_col=edge_col, sd=sd_all, edge_w=edge_w, soft=soft, vis=vis_all)

    return layer


def star(col, at, size=0.10, **kw): return emblem('star', col, at, size=size, **kw)
def moon(col, at, size=0.10, **kw): return emblem('moon', col, at, size=size, **kw)
def leaf_mark(col, at, size=0.10, **kw): return emblem('leaf', col, at, size=size, **kw)
def heart(col, at, size=0.10, **kw): return emblem('heart', col, at, size=size, **kw)
def bolt(col, at, size=0.11, **kw): return emblem('bolt', col, at, size=size, **kw)
def diamond(col, at, size=0.09, **kw): return emblem('diamond', col, at, size=size, **kw)
def ring(col, at, size=0.10, **kw): return emblem('ring', col, at, size=size, **kw)
def cross(col, at, size=0.10, **kw): return emblem('cross', col, at, size=size, **kw)
def spiral(col, at, size=0.10, **kw): return emblem('spiral', col, at, size=size, **kw)


# ---------- 10. 风格化平涂毛簇笔触（fur_strokes / tufts） ----------

def fur_strokes(col, pts=None, n=10, seed=1, size=0.042, c=(0.0, -0.15, 0.50),
                spread=(0.24, 0.18, 0.24), dir=(0, -1, 0), up=(0, 0, 1),
                style='v', both=True, back_cut=0.0, soft=0.0025, prim=None, alpha=1.0):
    """干净的平涂毛簇短笔触（V 形小毛尖或弯弧绒毛，给胸口、肩膀、猫头鹰、小熊用，不糊）"""
    items = []
    if pts is not None:
        for p in pts:
            if len(p) >= 4:
                items.append((float(p[0]), float(p[1]), float(p[2]), float(p[3])))
            else:
                items.append((float(p[0]), float(p[1]), float(p[2]), float(size)))
    else:
        rng = np.random.default_rng(int(seed))
        c0 = np.asarray(c, float)
        sp = np.asarray([spread] * 3 if np.ndim(spread) == 0 else spread, float)
        target = n // 2 if both else n
        for _ in range(target):
            v = rng.uniform(-1.0, 1.0, size=3)
            if both:
                v[0] = abs(v[0]) * 0.85 + 0.15
            p = c0 + v * sp
            items.append((float(p[0]), float(p[1]), float(p[2]), float(size * rng.uniform(0.8, 1.25))))
    if both:
        all_items = list(items)
        for x, y, z, s in items:
            if abs(x) > 1e-3:
                all_items.append((-x, y, z, s))
    else:
        all_items = items

    right, up_v, fwd = _proj_basis(dir, up)

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        N = ctx.nrm.astype(F32)
        sd_all = np.full(len(P), F32(1e9), dtype=F32)
        for x, y, z, sz in all_items:
            dp = P - np.array([x, y, z], F32)
            # 沿局部切面投影（每个毛簇按表面近似中心法线方向判断正反）
            ux = dp @ right
            uy = dp @ up_v
            lz = dp @ fwd
            s = F32(sz)
            if style == 'arc':
                # 弯弧绒毛（下弯月牙）
                d1 = np.sqrt(ux * ux + (uy + s * F32(0.35)) ** 2) - s * F32(0.75)
                d2 = np.sqrt(ux * ux + (uy + s * F32(0.62)) ** 2) - s * F32(0.72)
                sd = np.maximum(d1, -d2)
            else:
                # 经典两笔小 V 毛尖
                ax = np.abs(ux)
                # 两条对称斜线段：(0, -0.55s) → (0.55s, 0.35s)
                bx, by = s * F32(0.55), s * F32(0.90)
                px, py = ax, uy + s * F32(0.55)
                t = np.clip((px * bx + py * by) / (bx * bx + by * by), F32(0.0), F32(1.0))
                dx = px - bx * t
                dy = py - by * t
                # 中间略粗、两头微细
                w = s * (F32(0.16) * (F32(1.0) - F32(0.55) * t))
                sd = np.sqrt(dx * dx + dy * dy) - w
            # 限制在锚点邻域与正面法线（不穿透薄零件背面）
            sd = np.where(np.abs(lz) < s * F32(2.6), sd, F32(1e9))
            np.minimum(sd_all, sd, out=sd_all)
        m = aa_mask(sd_all, soft)
        if back_cut is not None:
            m = m * smoothstep(F32(back_cut - 0.10), F32(back_cut + 0.10), N @ fwd)
        return _apply(ctx, cur, col, m, prim=prim, alpha=alpha)

    return layer


tufts = fur_strokes


# ---------- 11. 按形状编号直接上色 ----------

def prim_color(prim, col, alpha=1.0):
    """给指定编号的黏土形状（单个或元组）涂色"""
    def layer(ctx, cur):
        return _apply(ctx, cur, col, np.ones(len(ctx.pos), F32), prim=prim, alpha=alpha)
    return layer


def strokes(col, curves, w=0.006, dir=(0, -1, 0), depth=0.05, taper=True, both=True, soft=0.002, prim=None, alpha=1.0):
    """在身上直接画线（爪缝、脚趾缝、皱纹）：curves = [[(x, y, z), …], …]，从 dir 那边看过去画，两头收尖；
    点不用正好在表面上，前后差 depth 以内都画得到"""
    cs = [catmull(np.asarray(c, float), max(len(c) * 5, 8)) for c in curves]
    D = unit(np.asarray(dir, float)); K = np.eye(3) - (1 - w / depth) * np.outer(D, D)      # 前后方向压扁了再量距离
    if both: cs += [c * np.array([-1., 1., 1.]) for c in cs]

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        best = np.full(len(P), F32(1e3))
        for C in cs:
            near = np.where(np.all((P > C.min(0) - depth) & (P < C.max(0) + depth), 1))[0]
            if len(near) == 0: continue
            q = P[near]; n = len(C) - 1; d = np.full(len(q), F32(1e3)); u = np.zeros(len(q), F32)
            for i in range(n):
                e = C[i + 1] - C[i]
                t = np.clip(((q - C[i]) @ K @ (K @ e)) / max((K @ e) @ (K @ e), 1e-12), 0, 1)
                k = np.linalg.norm((q - C[i] - t[:, None] * e) @ K, axis=1)
                u = np.where(k < d, (i + t) / n, u); d = np.minimum(d, k)
            ww = w * (np.sin(np.pi * np.clip(u * .8 + .1, 0, 1)) ** .5 if taper else 1.)
            best[near] = np.minimum(best[near], d - ww)
        m = aa_mask(best, soft) * F32(alpha)
        if prim is not None: m = m * np.isin(ctx.prim, np.atleast_1d(prim))
        return mix(cur, col, m[:, None])
    return layer
