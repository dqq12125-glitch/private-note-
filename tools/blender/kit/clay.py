# 回声岛 · 黏土建模（有向距离场 → OpenVDB → 四边面 → 精确投影 → 曲率/脸部加权减面 → 梯度法线 + 光滑骨骼权重）
#
# 对外接口（其他模块和怪兽文件按这里调）：
#   c = Clay(k=0.04)                                 # 默认融接半径 k；每个形状都能单独覆写 k / crease / op / bone / both
#   c.ell(c, r, rot=(0,0,0), bone='body', k=None, crease=0.0, op='add', both=False, name=None)
#   c.bean(rings, bone='body', bones=None, axis=None, cap=0.55, k=None, crease=0.0, op='add', both=False, name=None)
#       rings 每圈支持 (z, r) / (z, rx, ry) / (z, rx, ry, cy) / (cx, cy, cz, rx, ry[, sq]) 或 dict
#   c.tube(pts, r=None, ry=None, bone='body', bones=None, up=(0,0,1), k=None, crease=0.0, op='add', both=False, name=None)
#   c.box(c, r, round=0.025, rot=(0,0,0), bone='body', k=None, crease=0.0, op='add', both=False, name=None)
#   c.cone(a, b, r0, r1=0.0, round=0.01, flat=False, bone='body', k=None, crease=0.0, op='add', both=False, name=None)
#   c.torus(c, R, r, axis=(0,0,1), rot=None, bone='body', k=None, crease=0.0, op='add', both=False, name=None)
#   c.disc(c, r, h, round=None, axis=(0,0,1), rot=None, bone='body', k=None, crease=0.0, op='add', both=False, name=None)
#   c.sdf(fn, bbox, bone='body', k=None, crease=0.0, op='add', both=False, name=None)
#   c.sub(other, k=0.02, mark=False, both=False, name=None)       # 用另一块 Clay 或 SDF 挖空（嘴窝、耳窝、眼窝）
#   part = c.build(name='body', skin=None, tris=2400, voxel=0.011, face=None, sym=True, dense=1.0, ...) -> Part
#
# 表面查询与贴合（face.py / parts.py / 怪兽文件共用；target 可以是 Clay 也可以是 Part）：
#   ray_hit(target, origin, direction, max_dist=4.0)              -> (pos, nrm) 或 (None, None)；支持单条或批量
#   on_surface(target, center, direction, reach=2.5)              -> (pos, nrm) 从外面朝中心找最外层表面
#   snap_to_surface(part, target, direction=None, offset=0.0, center=None, conform=False, follow_normal=False) -> Part
#   c.eval(pts) / c.grad(pts) / c.ao_at(pts, nrm) / c.prim_at(pts) / c.uv_at(pts) / c.prim_id(name)

import math
import numpy as np
from .base import F32, Part, catmull, frames, mirror, swap, unit

__all__ = ['Clay', 'ray_hit', 'on_surface', 'snap_to_surface']

_MX = np.diag([-1.0, 1.0, 1.0]).astype(F32)
_FINE = 6


def _rot_mat(rot):
    """欧拉角（度，XYZ）或 3×3 矩阵 → float32 的 3×3 旋转矩阵（列向量左乘 R @ v）"""
    if rot is None:
        return np.eye(3, dtype=F32)
    a = np.asarray(rot, dtype=float)
    if a.shape == (3, 3):
        return a.astype(F32)
    rx, ry, rz = [math.radians(float(x)) for x in a]
    cx, sx = math.cos(rx), math.sin(rx)
    cy, sy = math.cos(ry), math.sin(ry)
    cz, sz = math.cos(rz), math.sin(rz)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]], dtype=float)
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]], dtype=float)
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]], dtype=float)
    return (Rz @ Ry @ Rx).astype(F32)


def _axis_mat(axis, rot=None):
    """把局部 +Z 对准 axis 的旋转矩阵；给了 rot 就用 rot"""
    if rot is not None:
        return _rot_mat(rot)
    z = unit(np.asarray(axis, dtype=float))
    ref = np.array([1.0, 0.0, 0.0]) if abs(z[2]) > 0.92 else np.array([0.0, 0.0, 1.0])
    x = unit(np.cross(ref, z))
    y = np.cross(z, x)
    return np.column_stack([x, y, z]).astype(F32)


def _mirror_rot(R):
    """绕 X=0 平面镜像旋转矩阵（保持右手系）"""
    return (_MX @ R @ _MX).astype(F32)


def _pchip_eval(xs, ys, xq):
    """单调三次插值（PCHIP），保证轮廓半径不震荡、不出负值"""
    xs = np.asarray(xs, dtype=float)
    ys = np.asarray(ys, dtype=float)
    xq = np.asarray(xq, dtype=float)
    n = len(xs)
    if n == 1:
        return np.full_like(xq, ys[0], dtype=float)
    if n == 2:
        return np.interp(xq, xs, ys)
    h = np.diff(xs)
    d = np.diff(ys) / np.maximum(h, 1e-12)
    m = np.zeros(n, dtype=float)
    for k in range(1, n - 1):
        if d[k - 1] * d[k] > 0:
            w1 = 2 * h[k] + h[k - 1]
            w2 = h[k] + 2 * h[k - 1]
            m[k] = (w1 + w2) / (w1 / d[k - 1] + w2 / d[k])
    # 端点斜率（带单调截断）
    m0 = ((2 * h[0] + h[1]) * d[0] - h[0] * d[1]) / max(h[0] + h[1], 1e-12)
    if m0 * d[0] <= 0:
        m0 = 0.0
    elif d[0] * d[1] <= 0 and abs(m0) > 3 * abs(d[0]):
        m0 = 3 * d[0]
    m[0] = m0
    mn = ((2 * h[-1] + h[-2]) * d[-1] - h[-1] * d[-2]) / max(h[-1] + h[-2], 1e-12)
    if mn * d[-1] <= 0:
        mn = 0.0
    elif d[-1] * d[-2] <= 0 and abs(mn) > 3 * abs(d[-1]):
        mn = 3 * d[-1]
    m[-1] = mn
    xc = np.clip(xq, xs[0], xs[-1])
    idx = np.clip(np.searchsorted(xs, xc, side='right') - 1, 0, n - 2)
    hi = h[idx]
    t = (xc - xs[idx]) / np.maximum(hi, 1e-12)
    t2 = t * t
    t3 = t2 * t
    h00 = 2 * t3 - 3 * t2 + 1
    h10 = t3 - 2 * t2 + t
    h01 = -2 * t3 + 3 * t2
    h11 = t3 - t2
    return h00 * ys[idx] + h10 * hi * m[idx] + h01 * ys[idx + 1] + h11 * hi * m[idx + 1]


def _blend_op(d1, d2, op, k, crease):
    """把新形状 d2 按 op（add/sub/int）、融接半径 k、折痕强度 crease 揉进已有场 d1"""
    if op == 'sub':
        if k <= 1e-6:
            return np.maximum(d1, -d2)
        h = np.clip(0.5 - 0.5 * (d2 + d1) / k, 0.0, 1.0)
        return (d1 * (1.0 - h) + (-d2) * h + k * h * (1.0 - h)).astype(F32)
    if op == 'int':
        if k <= 1e-6:
            return np.maximum(d1, d2)
        h = np.clip(0.5 - 0.5 * (d2 - d1) / k, 0.0, 1.0)
        return (d2 * (1.0 - h) + d1 * h + k * h * (1.0 - h)).astype(F32)
    # add（融接 + 可选折痕）
    if crease > 1e-5:
        c = float(np.clip(crease, 0.0, 1.5))
        k_eff = max(float(k) * max(0.18, 1.0 - 0.72 * min(c, 1.0)), 0.004)
        h = np.clip(0.5 + 0.5 * (d2 - d1) / k_eff, 0.0, 1.0)
        d_min = d2 * (1.0 - h) + d1 * h - k_eff * h * (1.0 - h)
        # 在交界槽（d1≈0 且 d2≈0）里向内轻轻压出一道圆润的折痕
        rg = max(float(k), 0.022)
        groove = (0.22 * c * rg) * np.exp(-((d1 * d1 + d2 * d2) / (rg * rg)))
        return (d_min + groove).astype(F32)
    if k <= 1e-6:
        return np.minimum(d1, d2)
    h = np.clip(0.5 + 0.5 * (d2 - d1) / k, 0.0, 1.0)
    return (d2 * (1.0 - h) + d1 * h - k * h * (1.0 - h)).astype(F32)


class _Prim:
    """黏土里的单个基本形状"""
    __slots__ = ('idx', 'name', 'op', 'k', 'crease', 'bones', 'w_blur', 'mark', 'bbox', 'eval_fn', 'uv_fn')

    def __init__(self, idx, name, op, k, crease, bones, w_blur, mark, bbox, eval_fn, uv_fn):
        self.idx = idx
        self.name = name
        self.op = op
        self.k = float(k)
        self.crease = float(crease)
        self.bones = bones
        self.w_blur = w_blur
        self.mark = bool(mark)
        self.bbox = (np.asarray(bbox[0], F32), np.asarray(bbox[1], F32))
        self.eval_fn = eval_fn
        self.uv_fn = uv_fn


def _norm_bones(bone, bones):
    b = bones if bones is not None else bone
    if b is None:
        return []
    if isinstance(b, str):
        return [b]
    return [x for x in b if x]


def _swap_bones(blist):
    return [swap(b) for b in blist]


# ---------- 各形状的 SDF 与 UV 构造 ----------

def _make_ell(c, r, R):
    c = np.asarray(c, F32)
    r = np.asarray([r, r, r] if np.ndim(r) == 0 else r, F32)
    r = np.maximum(r, F32(1e-4))
    inv_r = F32(1.0) / r
    inv_r2 = inv_r * inv_r
    r_min = F32(r.min())
    ext = (np.abs(R) @ r).astype(F32)
    bbox = (c - ext, c + ext)

    def eval_fn(P):
        q = (P - c) @ R
        qr = q * inv_r
        k0 = np.sqrt(np.sum(qr * qr, axis=-1))
        qr2 = q * inv_r2
        k1 = np.sqrt(np.sum(qr2 * qr2, axis=-1))
        d = np.where(k0 > 1e-6, k0 * (k0 - F32(1.0)) / np.maximum(k1, F32(1e-9)), -r_min)
        return d.astype(F32)

    def uv_fn(P):
        q = (P - c) @ R
        u = np.clip(F32(0.5) + q[..., 2] / (F32(2.0) * r[2]), F32(0.0), F32(1.0))
        v = (np.arctan2(q[..., 1], q[..., 0]) / F32(2.0 * math.pi)) % F32(1.0)
        return np.stack([u, v], axis=-1).astype(F32)

    return bbox, eval_fn, uv_fn


def _parse_rings(rings):
    out = []
    for item in rings:
        if isinstance(item, dict):
            c = item.get('c')
            if c is not None:
                cx, cy, cz = float(c[0]), float(c[1]), float(c[2])
            else:
                cx = float(item.get('x', item.get('cx', 0.0)))
                cy = float(item.get('y', item.get('cy', 0.0)))
                cz = float(item.get('z', item.get('cz', 0.0)))
            rx = float(item.get('rx', item.get('w', item.get('r', 0.1))))
            ry = float(item.get('ry', item.get('d', rx)))
            sq = float(item.get('sq', 2.0))
            out.append((cx, cy, cz, rx, ry, sq))
        else:
            t = tuple(float(x) for x in item)
            n = len(t)
            if n == 2:
                out.append((0.0, 0.0, t[0], t[1], t[1], 2.0))
            elif n == 3:
                out.append((0.0, 0.0, t[0], t[1], t[2], 2.0))
            elif n == 4:
                out.append((0.0, t[3], t[0], t[1], t[2], 2.0))
            elif n == 5:
                out.append((t[0], t[1], t[2], t[3], t[4], 2.0))
            elif n >= 6:
                out.append((t[0], t[1], t[2], t[3], t[4], t[5]))
            else:
                raise ValueError('bean 每圈至少需要 2 个数 (z, r)')
    return np.asarray(out, dtype=float)


def _make_bean(rings, axis=None, cap=0.55, samples=44):
    samples = samples * _FINE                                      # 轮廓取得很密，表面的法线才顺（先粗找再细找，不会慢）
    R0 = _parse_rings(rings)
    if len(R0) < 2:
        raise ValueError('bean 至少需要 2 圈')
    cs = R0[:, :3]
    # 确定主轴方向：默认从首圈到末圈（若基本竖直就对齐 +Z）
    if axis is not None:
        z_ax = unit(np.asarray(axis, float))
    else:
        dv = cs[-1] - cs[0]
        if np.linalg.norm(dv) < 1e-6:
            z_ax = np.array([0.0, 0.0, 1.0])
        elif abs(dv[2]) >= max(abs(dv[0]), abs(dv[1])) * 1.5:
            z_ax = np.array([0.0, 0.0, 1.0 if dv[2] >= 0 else -1.0])
        else:
            z_ax = unit(dv)
    # 局部坐标系：竖直时 +X/+Y 原样保留；水平躯干时 +X 仍朝左右、+Y 朝上
    if abs(z_ax[2]) > 0.9:
        x_ax = np.array([1.0, 0.0, 0.0])
        y_ax = unit(np.cross(z_ax, x_ax))
        x_ax = np.cross(y_ax, z_ax)
    else:
        ref = np.array([1.0, 0.0, 0.0]) if abs(z_ax[0]) < 0.85 else np.array([0.0, 0.0, 1.0])
        y_ax = unit(np.cross(z_ax, ref))
        x_ax = unit(np.cross(y_ax, z_ax))
    B = np.column_stack([x_ax, y_ax, z_ax]).astype(float)
    origin = cs[0].copy()
    loc = (cs - origin) @ B
    s_in = loc[:, 2]
    # 保证沿主轴单调递增
    if s_in[-1] < s_in[0]:
        loc = loc[::-1]
        R0 = R0[::-1]
        s_in = loc[:, 2]
    # 去掉重复 s
    for i in range(1, len(s_in)):
        if s_in[i] <= s_in[i - 1] + 1e-5:
            s_in[i] = s_in[i - 1] + 1e-5
    ox_in, oy_in = loc[:, 0], loc[:, 1]
    rx_in = np.maximum(R0[:, 3], 0.0)
    ry_in = np.maximum(R0[:, 4], 0.0)
    sq_in = np.clip(R0[:, 5], 1.2, 8.0)

    # 采样高密度轮廓曲线（显式 r=0 极点圈改用四分之一椭圆光滑封顶，绝不出尖头）
    s_list, rx_list, ry_list, ox_list, oy_list, sq_list = [], [], [], [], [], []
    cap_f = float(cap) if cap is not None else 0.55
    has_pole0 = (rx_in[0] <= 1e-4 and ry_in[0] <= 1e-4 and len(s_in) >= 3)
    has_pole1 = (rx_in[-1] <= 1e-4 and ry_in[-1] <= 1e-4 and len(s_in) >= 3)
    i_lo = 1 if has_pole0 else 0
    i_hi = len(s_in) - 2 if has_pole1 else len(s_in) - 1

    if i_lo < i_hi:
        s_body = np.linspace(s_in[i_lo], s_in[i_hi], max(14, samples - 14 * _FINE))
        ox_b = _pchip_eval(s_in[i_lo:i_hi + 1], ox_in[i_lo:i_hi + 1], s_body)
        oy_b = _pchip_eval(s_in[i_lo:i_hi + 1], oy_in[i_lo:i_hi + 1], s_body)
        rx_b = np.maximum(_pchip_eval(s_in[i_lo:i_hi + 1], rx_in[i_lo:i_hi + 1], s_body), 0.0)
        ry_b = np.maximum(_pchip_eval(s_in[i_lo:i_hi + 1], ry_in[i_lo:i_hi + 1], s_body), 0.0)
        sq_b = np.clip(_pchip_eval(s_in[i_lo:i_hi + 1], sq_in[i_lo:i_hi + 1], s_body), 1.2, 8.0)
    else:
        s_body = np.array([s_in[i_lo]], float)
        ox_b, oy_b = np.array([ox_in[i_lo]]), np.array([oy_in[i_lo]])
        rx_b, ry_b, sq_b = np.array([rx_in[i_lo]]), np.array([ry_in[i_lo]]), np.array([sq_in[i_lo]])

    # 底部圆帽：显式 r=0 极点用 [s0, s1] 椭圆穹顶；否则在首圈外按 cap 封圆帽
    if has_pole0:
        h0 = max(s_in[1] - s_in[0], 0.008)
        th = np.linspace(0.0, math.pi * 0.5, 7 * _FINE + 1)[:-1]
        s_list.append(s_in[1] - h0 * np.cos(th))
        rx_list.append(rx_b[0] * np.sin(th))
        ry_list.append(ry_b[0] * np.sin(th))
        t_c = 1.0 - np.cos(th)
        ox_list.append(ox_in[0] * (1.0 - t_c) + ox_b[0] * t_c)
        oy_list.append(oy_in[0] * (1.0 - t_c) + oy_b[0] * t_c)
        sq_list.append(np.full_like(th, sq_b[0]))
    elif rx_b[0] > 1e-4 or ry_b[0] > 1e-4:
        h0 = max(cap_f * min(rx_b[0], ry_b[0]), 0.008)
        th = np.linspace(0.0, math.pi * 0.5, 6 * _FINE + 1)[:-1]
        s_list.append(s_body[0] - h0 * np.cos(th))
        rx_list.append(rx_b[0] * np.sin(th))
        ry_list.append(ry_b[0] * np.sin(th))
        ox_list.append(np.full_like(th, ox_b[0]))
        oy_list.append(np.full_like(th, oy_b[0]))
        sq_list.append(np.full_like(th, sq_b[0]))
    s_list.append(s_body); rx_list.append(rx_b); ry_list.append(ry_b)
    ox_list.append(ox_b); oy_list.append(oy_b); sq_list.append(sq_b)
    # 顶部圆帽
    if has_pole1:
        h1 = max(s_in[-1] - s_in[-2], 0.008)
        th = np.linspace(0.0, math.pi * 0.5, 7 * _FINE + 1)[1:]
        s_list.append(s_in[-2] + h1 * np.sin(th))
        rx_list.append(rx_b[-1] * np.cos(th))
        ry_list.append(ry_b[-1] * np.cos(th))
        t_c = np.sin(th)
        ox_list.append(ox_b[-1] * (1.0 - t_c) + ox_in[-1] * t_c)
        oy_list.append(oy_b[-1] * (1.0 - t_c) + oy_in[-1] * t_c)
        sq_list.append(np.full_like(th, sq_b[-1]))
    elif rx_b[-1] > 1e-4 or ry_b[-1] > 1e-4:
        h1 = max(cap_f * min(rx_b[-1], ry_b[-1]), 0.008)
        th = np.linspace(0.0, math.pi * 0.5, 6 * _FINE + 1)[1:]
        s_list.append(s_body[-1] + h1 * np.sin(th))
        rx_list.append(rx_b[-1] * np.cos(th))
        ry_list.append(ry_b[-1] * np.cos(th))
        ox_list.append(np.full_like(th, ox_b[-1]))
        oy_list.append(np.full_like(th, oy_b[-1]))
        sq_list.append(np.full_like(th, sq_b[-1]))

    ss = np.concatenate(s_list).astype(F32)
    rxs = np.concatenate(rx_list).astype(F32)
    rys = np.concatenate(ry_list).astype(F32)
    oxs = np.concatenate(ox_list).astype(F32)
    oys = np.concatenate(oy_list).astype(F32)
    sqs = np.concatenate(sq_list).astype(F32)
    r_iso = np.sqrt(np.maximum(rxs * rys, F32(0.0))).astype(F32)
    r_iso[0] = F32(0.0)
    r_iso[-1] = F32(0.0)
    s_lo, s_hi = float(ss[0]), float(ss[-1])
    inv_span = F32(1.0 / max(s_hi - s_lo, 1e-6))

    # 预计算 2D 子午线段（r_iso, s）
    seg_r0, seg_s0 = r_iso[:-1], ss[:-1]
    seg_dr = r_iso[1:] - r_iso[:-1]
    seg_ds = ss[1:] - ss[:-1]
    seg_l2 = np.maximum(seg_dr * seg_dr + seg_ds * seg_ds, F32(1e-12))
    n_seg = len(seg_r0)
    co = np.unique(np.append(np.arange(0, n_seg + 1, _FINE), n_seg))   # 粗轮廓：每 _FINE 个点取一个
    c_r0, c_s0 = r_iso[co[:-1]], ss[co[:-1]]
    c_dr, c_ds = r_iso[co[1:]] - c_r0, ss[co[1:]] - c_s0
    c_l2 = np.maximum(c_dr * c_dr + c_ds * c_ds, F32(1e-12))

    # 准确包围盒
    corners_loc = []
    for k in list(range(0, len(ss), 4)) + [len(ss) - 1]:
        cxk, cyk, sk, rxk, ryk = float(oxs[k]), float(oys[k]), float(ss[k]), float(rxs[k]), float(rys[k])
        for sx in (-1.0, 1.0):
            for sy in (-1.0, 1.0):
                corners_loc.append([cxk + sx * rxk, cyk + sy * ryk, sk])
    wpts = np.asarray(corners_loc, float) @ B.T + origin
    bbox = (wpts.min(axis=0).astype(F32), wpts.max(axis=0).astype(F32))

    # 预备均匀查表（比 np.interp 快约 3 倍）
    TAB = 1024
    s_tab = np.linspace(s_lo, s_hi, TAB).astype(F32)
    ox_tab = np.interp(s_tab, ss, oxs).astype(F32)
    oy_tab = np.interp(s_tab, ss, oys).astype(F32)
    rx_tab = np.maximum(np.interp(s_tab, ss, rxs), 1e-4).astype(F32)
    ry_tab = np.maximum(np.interp(s_tab, ss, rys), 1e-4).astype(F32)
    ri_tab = np.interp(s_tab, ss, r_iso).astype(F32)
    sq_tab = np.interp(s_tab, ss, sqs).astype(F32)
    is_ell = bool(np.allclose(sq_tab, 2.0, atol=1e-3))
    B32 = B.astype(F32)
    O32 = origin.astype(F32)
    tab_scale = F32((TAB - 1) / max(s_hi - s_lo, 1e-6))

    def _lookup(ls):
        u = np.clip((ls - F32(s_lo)) * tab_scale, F32(0.0), F32(TAB - 1.0001))
        i = u.astype(np.int32)
        f = u - i
        i1 = i + 1
        ox = ox_tab[i] * (F32(1.0) - f) + ox_tab[i1] * f
        oy = oy_tab[i] * (F32(1.0) - f) + oy_tab[i1] * f
        rx = rx_tab[i] * (F32(1.0) - f) + rx_tab[i1] * f
        ry = ry_tab[i] * (F32(1.0) - f) + ry_tab[i1] * f
        ri = ri_tab[i] * (F32(1.0) - f) + ri_tab[i1] * f
        sq = None if is_ell else (sq_tab[i] * (F32(1.0) - f) + sq_tab[i1] * f)
        return ox, oy, rx, ry, ri, sq

    def eval_fn(P):
        L = (P - O32) @ B32
        lx, ly, ls = L[..., 0], L[..., 1], L[..., 2]
        ox, oy, rx, ry, ri, sq = _lookup(ls)
        dx = lx - ox
        dy = ly - oy
        # 把横截面椭圆 / 超椭圆映到等面积圆半径 rho（零等值面 100% 精确）
        ar = np.sqrt(rx / ry)
        if is_ell:
            rho = np.sqrt((dx / ar) ** 2 + (dy * ar) ** 2)
        else:
            ax = np.abs(dx / ar)
            ay = np.abs(dy * ar)
            m = np.maximum(np.maximum(ax, ay), F32(1e-9))
            rho = m * ((ax / m) ** sq + (ay / m) ** sq) ** (F32(1.0) / sq)
        # 计算 (rho, ls) 到 2D 轮廓折线的精确最短距离
        best2 = np.full_like(rho, F32(1e12))
        near = np.zeros(rho.shape, np.int32)
        for k in range(len(c_r0)):
            pr = rho - c_r0[k]
            ps = ls - c_s0[k]
            t = np.clip((pr * c_dr[k] + ps * c_ds[k]) / c_l2[k], F32(0.0), F32(1.0))
            er = pr - c_dr[k] * t
            es = ps - c_ds[k] * t
            d2 = er * er + es * es
            m = d2 < best2
            best2 = np.where(m, d2, best2)
            near = np.where(m, np.int32(co[k]), near)
        # 在最近的那一小段附近细找；里外看在线的哪一边
        best2 = np.full_like(rho, F32(1e12)); side = np.zeros_like(rho)
        for j in range(-3, _FINE + 3):
            i = np.clip(near + j, 0, n_seg - 1)
            pr = rho - seg_r0[i]; ps = ls - seg_s0[i]; dr = seg_dr[i]; dz = seg_ds[i]
            t = np.clip((pr * dr + ps * dz) / seg_l2[i], F32(0.0), F32(1.0))
            er = pr - dr * t; es = ps - dz * t
            d2 = er * er + es * es
            m = d2 < best2
            best2 = np.where(m, d2, best2)
            side = np.where(m, pr * dz - ps * dr, side)
        dist = np.sqrt(best2)
        return np.where(side < 0, -dist, dist).astype(F32)

    def uv_fn(P):
        L = (P - O32) @ B32
        lx, ly, ls = L[..., 0], L[..., 1], L[..., 2]
        ox, oy, _, _, _, _ = _lookup(ls)
        u = np.clip((ls - F32(s_lo)) * inv_span, F32(0.0), F32(1.0))
        v = (np.arctan2(ly - oy, lx - ox) / F32(2.0 * math.pi)) % F32(1.0)
        return np.stack([u, v], axis=-1).astype(F32)

    return bbox, eval_fn, uv_fn


def _make_tube(pts, r=None, ry=None, up=(0, 0, 1), samples=None):
    P0 = [tuple(float(x) for x in p) for p in pts]
    if len(P0) < 2:
        raise ValueError('tube 至少需要 2 个点')
    # 解析位置与椭圆半径 (rx, ry)
    pos_in, rx_in, ry_in = [], [], []
    r_seq = None
    if r is not None:
        if np.ndim(r) == 0:
            r_seq = [(float(r), float(ry) if (ry is not None and np.ndim(ry) == 0) else float(r))] * len(P0)
        else:
            r_seq = []
            for idx, item in enumerate(r):
                if np.ndim(item) == 0:
                    rv = float(item)
                    ryv = rv if ry is None else (float(ry) if np.ndim(ry) == 0 else float(ry[idx]))
                    r_seq.append((rv, ryv))
                else:
                    r_seq.append((float(item[0]), float(item[1])))
    for idx, p in enumerate(P0):
        pos_in.append(p[:3])
        if r_seq is not None:
            rxv, ryv = r_seq[idx]
        elif len(p) >= 5:
            rxv, ryv = p[3], p[4]
        elif len(p) == 4:
            rxv = p[3]
            ryv = rxv if ry is None else (float(ry) if np.ndim(ry) == 0 else float(ry[idx]))
        else:
            rxv = ryv = 0.05
        rx_in.append(max(rxv, 1e-4))
        ry_in.append(max(ryv, 1e-4))

    ctrl = np.column_stack([np.asarray(pos_in, float), np.asarray(rx_in, float), np.asarray(ry_in, float)])
    n_samp = int(samples) if samples is not None else max(16, min(64, (len(P0) - 1) * 14 + 1))
    C5 = catmull(ctrl, n_samp)
    C = C5[:, :3].astype(F32)
    RX = np.maximum(C5[:, 3], 1e-4).astype(F32)
    RY = np.maximum(C5[:, 4], 1e-4).astype(F32)
    is_circ = bool(np.allclose(RX, RY, rtol=1e-3, atol=1e-4))
    T, N, B = frames(C.astype(float), up=up)
    T = T.astype(F32); N = N.astype(F32); B = B.astype(F32)

    # 沿曲线弧长算 u ∈ [0, 1]
    seg_lens = np.linalg.norm(np.diff(C, axis=0), axis=1)
    arc = np.concatenate([[0.0], np.cumsum(seg_lens)]).astype(F32)
    total_len = float(arc[-1]) if arc[-1] > 1e-6 else 1.0
    u_nodes = (arc / F32(total_len)).astype(F32)

    rmax = np.maximum(RX, RY)[:, None]
    lo = (C - rmax).min(axis=0).astype(F32)
    hi = (C + rmax).max(axis=0).astype(F32)
    bbox = (lo, hi)

    n_seg = len(C) - 1
    A = C[:-1]; AB = C[1:] - C[:-1]
    AB2 = np.maximum(np.sum(AB * AB, axis=1), F32(1e-12))
    N_mid = unit(N[:-1] + N[1:]).astype(F32)
    B_mid = unit(B[:-1] + B[1:]).astype(F32)
    T_mid = unit(AB).astype(F32)

    def eval_fn(P):
        best = np.full(P.shape[:-1], F32(1e9), dtype=F32)
        if is_circ:
            for i in range(n_seg):
                pa = P - A[i]
                h = np.clip((pa[..., 0] * AB[i, 0] + pa[..., 1] * AB[i, 1] + pa[..., 2] * AB[i, 2]) / AB2[i], F32(0.0), F32(1.0))
                ex = pa[..., 0] - AB[i, 0] * h
                ey = pa[..., 1] - AB[i, 1] * h
                ez = pa[..., 2] - AB[i, 2] * h
                r_h = RX[i] + (RX[i + 1] - RX[i]) * h
                d = np.sqrt(ex * ex + ey * ey + ez * ez) - r_h
                np.minimum(best, d, out=best)
        else:
            for i in range(n_seg):
                pa = P - A[i]
                h = np.clip((pa[..., 0] * AB[i, 0] + pa[..., 1] * AB[i, 1] + pa[..., 2] * AB[i, 2]) / AB2[i], F32(0.0), F32(1.0))
                ex = pa[..., 0] - AB[i, 0] * h
                ey = pa[..., 1] - AB[i, 1] * h
                ez = pa[..., 2] - AB[i, 2] * h
                qn = ex * N_mid[i, 0] + ey * N_mid[i, 1] + ez * N_mid[i, 2]
                qb = ex * B_mid[i, 0] + ey * B_mid[i, 1] + ez * B_mid[i, 2]
                qt = ex * T_mid[i, 0] + ey * T_mid[i, 1] + ez * T_mid[i, 2]
                rx_h = RX[i] + (RX[i + 1] - RX[i]) * h
                ry_h = RY[i] + (RY[i + 1] - RY[i]) * h
                rt_h = np.minimum(rx_h, ry_h)
                k0 = np.sqrt((qn / rx_h) ** 2 + (qb / ry_h) ** 2 + (qt / rt_h) ** 2)
                k1 = np.sqrt((qn / (rx_h * rx_h)) ** 2 + (qb / (ry_h * ry_h)) ** 2 + (qt / (rt_h * rt_h)) ** 2)
                d = np.where(k0 > 1e-6, k0 * (k0 - F32(1.0)) / np.maximum(k1, F32(1e-9)), -rt_h)
                np.minimum(best, d, out=best)
        return best

    def uv_fn(P):
        best_d2 = np.full(P.shape[:-1], F32(1e12), dtype=F32)
        best_u = np.zeros(P.shape[:-1], dtype=F32)
        best_v = np.zeros(P.shape[:-1], dtype=F32)
        for i in range(n_seg):
            pa = P - A[i]
            h = np.clip((pa[..., 0] * AB[i, 0] + pa[..., 1] * AB[i, 1] + pa[..., 2] * AB[i, 2]) / AB2[i], F32(0.0), F32(1.0))
            ex = pa[..., 0] - AB[i, 0] * h
            ey = pa[..., 1] - AB[i, 1] * h
            ez = pa[..., 2] - AB[i, 2] * h
            d2 = ex * ex + ey * ey + ez * ez
            closer = d2 < best_d2
            if np.any(closer):
                best_d2 = np.where(closer, d2, best_d2)
                u_h = u_nodes[i] + (u_nodes[i + 1] - u_nodes[i]) * h
                qn = ex * N_mid[i, 0] + ey * N_mid[i, 1] + ez * N_mid[i, 2]
                qb = ex * B_mid[i, 0] + ey * B_mid[i, 1] + ez * B_mid[i, 2]
                v_h = (np.arctan2(qb, qn) / F32(2.0 * math.pi)) % F32(1.0)
                best_u = np.where(closer, u_h, best_u)
                best_v = np.where(closer, v_h, best_v)
        return np.stack([best_u, best_v], axis=-1).astype(F32)

    return bbox, eval_fn, uv_fn


def _make_box(c, r, rd, R):
    c = np.asarray(c, F32)
    r = np.asarray([r, r, r] if np.ndim(r) == 0 else r, F32)
    r = np.maximum(r, F32(1e-4))
    rd = F32(min(float(rd), float(r.min()) * 0.98))
    b = r - rd
    ext = (np.abs(R) @ r).astype(F32)
    bbox = (c - ext, c + ext)

    def eval_fn(P):
        q = np.abs((P - c) @ R) - b
        out = np.sqrt(np.sum(np.maximum(q, F32(0.0)) ** 2, axis=-1))
        inn = np.minimum(np.maximum(np.maximum(q[..., 0], q[..., 1]), q[..., 2]), F32(0.0))
        return (out + inn - rd).astype(F32)

    def uv_fn(P):
        q = (P - c) @ R
        u = np.clip(F32(0.5) + q[..., 2] / (F32(2.0) * r[2]), F32(0.0), F32(1.0))
        v = (np.arctan2(q[..., 1], q[..., 0]) / F32(2.0 * math.pi)) % F32(1.0)
        return np.stack([u, v], axis=-1).astype(F32)

    return bbox, eval_fn, uv_fn


def _make_cone(a, b, r0, r1, rd, flat):
    a = np.asarray(a, F32)
    b = np.asarray(b, F32)
    r0 = F32(max(float(r0), 1e-4))
    r1 = F32(max(float(r1), 1e-4 if not flat else 0.0))
    ba = b - a
    L = F32(max(float(np.linalg.norm(ba)), 1e-5))
    z_ax = (ba / L).astype(F32)
    R = _axis_mat(z_ax)
    rmax = max(float(r0), float(r1)) + (float(rd) if flat else 0.0)
    lo = np.minimum(a, b) - F32(rmax)
    hi = np.maximum(a, b) + F32(rmax)
    bbox = (lo.astype(F32), hi.astype(F32))

    if not flat:
        # IQ 精确圆头圆锥（球冠两头 + 精确切面侧壁；若小头被大头包住则直接退化为大球）
        l2 = F32(float(np.dot(ba, ba)))
        rr = F32(float(r0 - r1))
        if float(l2) <= float(rr * rr) + 1e-8:
            c_big, r_big = (a, r0) if r0 >= r1 else (b, r1)
            def eval_fn(P):
                return (np.linalg.norm(P - c_big, axis=-1) - r_big).astype(F32)
        else:
            a2 = F32(float(l2 - rr * rr))
            il2 = F32(1.0 / float(l2))

            def eval_fn(P):
                pa = P - a
                y = pa[..., 0] * ba[0] + pa[..., 1] * ba[1] + pa[..., 2] * ba[2]
                z = y - l2
                # x2 = |pa * l2 - ba * y|^2
                ex = pa[..., 0] * l2 - ba[0] * y
                ey = pa[..., 1] * l2 - ba[1] * y
                ez = pa[..., 2] * l2 - ba[2] * y
                x2 = ex * ex + ey * ey + ez * ez
                y2 = y * y * l2
                z2 = z * z * l2
                k = np.sign(rr) * rr * rr * x2
                d_cap1 = np.sqrt(x2 + z2) * il2 - r1
                d_cap0 = np.sqrt(x2 + y2) * il2 - r0
                d_mid = (np.sqrt(np.maximum(x2 * a2 * il2, F32(0.0))) + y * rr) * il2 - r0
                return np.where(np.sign(z) * a2 * z2 > k, d_cap1,
                                np.where(np.sign(y) * a2 * y2 < k, d_cap0, d_mid)).astype(F32)
    else:
        # 平底倒角圆台
        rd32 = F32(max(float(rd), 0.0))
        h = F32(float(L) * 0.5)
        mid = ((a + b) * F32(0.5)).astype(F32)
        rb0 = F32(max(float(r0) - float(rd32), 1e-4))
        rb1 = F32(max(float(r1) - float(rd32), 0.0))
        hb = F32(max(float(h) - float(rd32), 1e-4))

        def eval_fn(P):
            q = (P - mid) @ R
            qx = np.sqrt(q[..., 0] ** 2 + q[..., 1] ** 2)
            qy = q[..., 2]
            k1x, k1y = rb1, hb
            k2x, k2y = rb1 - rb0, F32(2.0) * hb
            k2_dot = k2x * k2x + k2y * k2y
            cax = qx - np.minimum(qx, np.where(qy < 0, rb0, rb1))
            cay = np.abs(qy) - hb
            t = np.clip(((k1x - qx) * k2x + (k1y - qy) * k2y) / np.maximum(k2_dot, F32(1e-9)), F32(0.0), F32(1.0))
            cbx = qx - k1x + k2x * t
            cby = qy - k1y + k2y * t
            s = np.where((cbx < 0) & (cay < 0), F32(-1.0), F32(1.0))
            return (s * np.sqrt(np.minimum(cax * cax + cay * cay, cbx * cbx + cby * cby)) - rd32).astype(F32)

    def uv_fn(P):
        q = (P - a) @ R
        u = np.clip(q[..., 2] / L, F32(0.0), F32(1.0))
        v = (np.arctan2(q[..., 1], q[..., 0]) / F32(2.0 * math.pi)) % F32(1.0)
        return np.stack([u, v], axis=-1).astype(F32)

    return bbox, eval_fn, uv_fn


def _make_torus(c, maj, minr, R):
    c = np.asarray(c, F32)
    maj = F32(max(float(maj), 1e-4))
    minr = F32(max(float(minr), 1e-4))
    ext = (np.abs(R) @ np.array([maj + minr, maj + minr, minr], F32)).astype(F32)
    bbox = (c - ext, c + ext)

    def eval_fn(P):
        q = (P - c) @ R
        qr = np.sqrt(q[..., 0] ** 2 + q[..., 1] ** 2) - maj
        return (np.sqrt(qr * qr + q[..., 2] ** 2) - minr).astype(F32)

    def uv_fn(P):
        q = (P - c) @ R
        u = (np.arctan2(q[..., 1], q[..., 0]) / F32(2.0 * math.pi)) % F32(1.0)
        qr = np.sqrt(q[..., 0] ** 2 + q[..., 1] ** 2) - maj
        v = (np.arctan2(q[..., 2], qr) / F32(2.0 * math.pi)) % F32(1.0)
        return np.stack([u, v], axis=-1).astype(F32)

    return bbox, eval_fn, uv_fn


def _make_disc(c, r, h, rd, R):
    c = np.asarray(c, F32)
    if np.ndim(r) == 0:
        rx = ry = F32(max(float(r), 1e-4))
    else:
        rx, ry = F32(max(float(r[0]), 1e-4)), F32(max(float(r[1]), 1e-4))
    h = F32(max(float(h), 1e-4))
    rd = F32(min(float(h) * 0.95, float(min(rx, ry)) * 0.95) if rd is None else min(float(rd), float(h) * 0.98, float(min(rx, ry)) * 0.98))
    ext = (np.abs(R) @ np.array([rx, ry, h], F32)).astype(F32)
    bbox = (c - ext, c + ext)
    is_circ = abs(float(rx - ry)) < 1e-5
    r_in = rx - rd
    h_in = h - rd
    rx_in = np.maximum(rx - rd, F32(1e-4))
    ry_in = np.maximum(ry - rd, F32(1e-4))

    def eval_fn(P):
        q = (P - c) @ R
        if is_circ:
            dx = np.sqrt(q[..., 0] ** 2 + q[..., 1] ** 2) - r_in
        else:
            k0 = np.sqrt((q[..., 0] / rx_in) ** 2 + (q[..., 1] / ry_in) ** 2)
            k1 = np.sqrt((q[..., 0] / (rx_in * rx_in)) ** 2 + (q[..., 1] / (ry_in * ry_in)) ** 2)
            dx = np.where(k0 > 1e-6, k0 * (k0 - F32(1.0)) / np.maximum(k1, F32(1e-9)), -np.minimum(rx_in, ry_in))
        dy = np.abs(q[..., 2]) - h_in
        out = np.sqrt(np.maximum(dx, F32(0.0)) ** 2 + np.maximum(dy, F32(0.0)) ** 2)
        inn = np.minimum(np.maximum(dx, dy), F32(0.0))
        return (out + inn - rd).astype(F32)

    def uv_fn(P):
        q = (P - c) @ R
        u = np.clip(np.sqrt((q[..., 0] / rx) ** 2 + (q[..., 1] / ry) ** 2), F32(0.0), F32(1.0))
        v = (np.arctan2(q[..., 1], q[..., 0]) / F32(2.0 * math.pi)) % F32(1.0)
        return np.stack([u, v], axis=-1).astype(F32)

    return bbox, eval_fn, uv_fn


# ---------- 主类：Clay ----------

class Clay:
    """用有向距离场捏怪兽身体：加形状 → 自动融接 / 折痕 / 挖空 → 生成光滑低面 Part"""

    def __init__(self, k=0.04):
        self.k = float(k)
        self.prims = []
        self._grid = None         # 缓存 (field, origin, voxel)，烤贴图算 AO 时直接查表

    def _add(self, op, k, crease, bones, w_blur, mark, bbox, eval_fn, uv_fn, name=None):
        idx = len(self.prims)
        kv = self.k if k is None else float(k)
        self.prims.append(_Prim(idx, name, op, kv, crease, bones, w_blur, mark, bbox, eval_fn, uv_fn))
        self._grid = None
        return self

    def prim_id(self, name):
        """按名字查形状编号（给 paint.py 的 prim 参数用）"""
        for p in self.prims:
            if p.name == name:
                return p.idx
        raise KeyError(f'黏土里没有叫 {name!r} 的形状')

    def ell(self, c, r, rot=(0, 0, 0), bone='body', bones=None, k=None, crease=0.0,
            op='add', both=False, w_blur=None, mark=False, name=None):
        """旋转椭球（r 可写一个数当球，或 (rx, ry, rz)）"""
        R = _rot_mat(rot)
        bl = _norm_bones(bone, bones)
        bb, fn, uv = _make_ell(c, r, R)
        self._add(op, k, crease, bl, w_blur, mark, bb, fn, uv, name)
        if both:
            bb2, fn2, uv2 = _make_ell(mirror(c), r, _mirror_rot(R))
            self._add(op, k, crease, _swap_bones(bl), w_blur, mark, bb2, fn2, uv2, swap(name) if name else None)
        return self

    def bean(self, rings, bone='body', bones=None, axis=None, cap=0.55, k=None, crease=0.0,
             op='add', both=False, w_blur=None, mark=False, name=None, samples=44):
        """按多圈轮廓扫出的圆润团子 / 梨形 / 躯干（每圈支持中心、宽、深、方圆度 sq）"""
        bl = _norm_bones(bone, bones)
        bb, fn, uv = _make_bean(rings, axis=axis, cap=cap, samples=samples)
        self._add(op, k, crease, bl, w_blur, mark, bb, fn, uv, name)
        if both:
            R0 = _parse_rings(rings)
            R0[:, 0] *= -1.0
            ax2 = mirror(axis) if axis is not None else None
            bb2, fn2, uv2 = _make_bean(R0.tolist(), axis=ax2, cap=cap, samples=samples)
            self._add(op, k, crease, _swap_bones(bl), w_blur, mark, bb2, fn2, uv2, swap(name) if name else None)
        return self

    profile = bean

    def tube(self, pts, r=None, ry=None, bone='body', bones=None, up=(0, 0, 1), k=None, crease=0.0,
             op='add', both=False, w_blur=None, mark=False, name=None, samples=None):
        """沿光滑曲线的渐变圆管 / 椭圆管（可绑一条骨骼链如 ['tail1','tail2','tail3']）"""
        bl = _norm_bones(bone, bones)
        bb, fn, uv = _make_tube(pts, r=r, ry=ry, up=up, samples=samples)
        self._add(op, k, crease, bl, w_blur, mark, bb, fn, uv, name)
        if both:
            pts2 = [(-p[0],) + tuple(p[1:]) for p in pts]
            up2 = (-up[0], up[1], up[2])
            bb2, fn2, uv2 = _make_tube(pts2, r=r, ry=ry, up=up2, samples=samples)
            self._add(op, k, crease, _swap_bones(bl), w_blur, mark, bb2, fn2, uv2, swap(name) if name else None)
        return self

    def box(self, c, r, round=0.025, rot=(0, 0, 0), bone='body', bones=None, k=None, crease=0.0,
            op='add', both=False, w_blur=None, mark=False, name=None):
        """圆角方体（r 是半长宽高，round 是倒角半径）"""
        R = _rot_mat(rot)
        bl = _norm_bones(bone, bones)
        bb, fn, uv = _make_box(c, r, round, R)
        self._add(op, k, crease, bl, w_blur, mark, bb, fn, uv, name)
        if both:
            bb2, fn2, uv2 = _make_box(mirror(c), r, round, _mirror_rot(R))
            self._add(op, k, crease, _swap_bones(bl), w_blur, mark, bb2, fn2, uv2, swap(name) if name else None)
        return self

    def cone(self, a, b, r0, r1=0.0, round=0.01, flat=False, bone='body', bones=None, k=None, crease=0.0,
             op='add', both=False, w_blur=None, mark=False, name=None):
        """从 a（半径 r0）到 b（半径 r1）的圆锥 / 圆台"""
        bl = _norm_bones(bone, bones)
        bb, fn, uv = _make_cone(a, b, r0, r1, round, flat)
        self._add(op, k, crease, bl, w_blur, mark, bb, fn, uv, name)
        if both:
            bb2, fn2, uv2 = _make_cone(mirror(a), mirror(b), r0, r1, round, flat)
            self._add(op, k, crease, _swap_bones(bl), w_blur, mark, bb2, fn2, uv2, swap(name) if name else None)
        return self

    def torus(self, c, R, r, axis=(0, 0, 1), rot=None, bone='body', bones=None, k=None, crease=0.0,
              op='add', both=False, w_blur=None, mark=False, name=None):
        """圆环（中心 c，大半径 R，管半径 r，朝向 axis 或旋转 rot）"""
        M = _axis_mat(axis, rot)
        bl = _norm_bones(bone, bones)
        bb, fn, uv = _make_torus(c, R, r, M)
        self._add(op, k, crease, bl, w_blur, mark, bb, fn, uv, name)
        if both:
            bb2, fn2, uv2 = _make_torus(mirror(c), R, r, _mirror_rot(M))
            self._add(op, k, crease, _swap_bones(bl), w_blur, mark, bb2, fn2, uv2, swap(name) if name else None)
        return self

    def disc(self, c, r, h, round=None, axis=(0, 0, 1), rot=None, bone='body', bones=None, k=None, crease=0.0,
             op='add', both=False, w_blur=None, mark=False, name=None):
        """扁圆盘 / 圆角圆柱（r 可为数或 (rx, ry)，h 是半厚）"""
        M = _axis_mat(axis, rot)
        bl = _norm_bones(bone, bones)
        bb, fn, uv = _make_disc(c, r, h, round, M)
        self._add(op, k, crease, bl, w_blur, mark, bb, fn, uv, name)
        if both:
            bb2, fn2, uv2 = _make_disc(mirror(c), r, h, round, _mirror_rot(M))
            self._add(op, k, crease, _swap_bones(bl), w_blur, mark, bb2, fn2, uv2, swap(name) if name else None)
        return self

    def sdf(self, fn, bbox, bone='body', bones=None, k=None, crease=0.0,
            op='add', both=False, w_blur=None, mark=False, name=None, uv_fn=None):
        """任意自定义 numpy 有向距离函数 fn(P) -> d，需提供包围盒 bbox=(lo, hi)"""
        bl = _norm_bones(bone, bones)
        lo, hi = np.asarray(bbox[0], F32), np.asarray(bbox[1], F32)
        c = (lo + hi) * F32(0.5)
        sz = np.maximum(hi - lo, F32(1e-4))
        uv0 = uv_fn if uv_fn is not None else (lambda P: np.stack([
            np.clip((P[..., 2] - lo[2]) / sz[2], F32(0.0), F32(1.0)),
            (np.arctan2(P[..., 1] - c[1], P[..., 0] - c[0]) / F32(2.0 * math.pi)) % F32(1.0)
        ], axis=-1).astype(F32))
        self._add(op, k, crease, bl, w_blur, mark, (lo, hi), lambda P: np.asarray(fn(P), F32), uv0, name)
        if both:
            lo2 = np.array([-hi[0], lo[1], lo[2]], F32)
            hi2 = np.array([-lo[0], hi[1], hi[2]], F32)
            def fn2(P):
                Pm = P.copy()
                Pm[..., 0] *= F32(-1.0)
                return np.asarray(fn(Pm), F32)
            def uv2(P):
                Pm = P.copy()
                Pm[..., 0] *= F32(-1.0)
                return uv0(Pm)
            self._add(op, k, crease, _swap_bones(bl), w_blur, mark, (lo2, hi2), fn2, uv2, swap(name) if name else None)
        return self

    def sub(self, other, k=0.02, mark=False, both=False, name=None, bbox=None):
        """把另一块 Clay 或 SDF 函数从当前黏土里圆滑挖掉"""
        if isinstance(other, Clay):
            bb = other.bbox()
            fn = other.eval
        else:
            if bbox is None:
                raise ValueError('sub(fn) 需要提供 bbox=(lo, hi)')
            bb = bbox
            fn = other
        return self.sdf(fn, bb, bone=None, k=k, op='sub', both=both, mark=mark, name=name)

    # ---------- 场求值、梯度、AO、prim、UV、权重 ----------

    def bbox(self):
        """所有相加形状的总包围盒 (lo, hi)"""
        adds = [p for p in self.prims if p.op == 'add']
        if not adds:
            raise ValueError('Clay 里还没有任何形状')
        lo = np.min([p.bbox[0] for p in adds], axis=0)
        hi = np.max([p.bbox[1] for p in adds], axis=0)
        return lo.astype(F32), hi.astype(F32)

    def eval(self, pts):
        """精确有向距离场求值：pts (..., 3) → float32 (...)"""
        P = np.asarray(pts, F32)
        d = None
        for p in self.prims:
            d2 = p.eval_fn(P)
            if d is None:
                d = d2 if p.op == 'add' else -d2
            else:
                d = _blend_op(d, d2, p.op, p.k, p.crease)
        return d

    def grad(self, pts, eps=1.5e-3):
        """用中心差分算外法线（单位向量）：pts (N, 3) → float32 (N, 3)"""
        P = np.asarray(pts, F32)
        s = P.shape
        Q = P.reshape(-1, 3)
        e = F32(eps)
        gx = self.eval(Q + np.array([e, 0, 0], F32)) - self.eval(Q - np.array([e, 0, 0], F32))
        gy = self.eval(Q + np.array([0, e, 0], F32)) - self.eval(Q - np.array([0, e, 0], F32))
        gz = self.eval(Q + np.array([0, 0, e], F32)) - self.eval(Q - np.array([0, 0, e], F32))
        g = np.stack([gx, gy, gz], axis=-1)
        n = np.linalg.norm(g, axis=-1, keepdims=True)
        g = np.where(n > 1e-9, g / np.maximum(n, F32(1e-9)), np.array([0.0, 0.0, 1.0], F32))
        return g.reshape(s).astype(F32)

    def prim_at(self, pts):
        """每个点离得最近的形状编号 (N,) int32（按包围盒过滤，高分辨率烤图快约 6–10 倍）"""
        P = np.asarray(pts, F32)
        n = P.shape[0]
        if n == 0:
            return np.zeros(0, dtype=np.int32)
        best_d = np.full(n, F32(1e9), dtype=F32)
        best_i = np.zeros(n, dtype=np.int32)
        # 表面点必定落在所属形状的包围盒 + 融接半径内；仅对盒内像素算精确 SDF
        for p in self.prims:
            if p.op == 'add':
                pad = F32(max(p.k * 2.0, 0.06))
                lo, hi = p.bbox[0] - pad, p.bbox[1] + pad
                mask = (
                    (P[:, 0] >= lo[0]) & (P[:, 0] <= hi[0]) &
                    (P[:, 1] >= lo[1]) & (P[:, 1] <= hi[1]) &
                    (P[:, 2] >= lo[2]) & (P[:, 2] <= hi[2])
                )
                if not np.any(mask):
                    continue
                idx = np.where(mask)[0]
                d = p.eval_fn(P[idx])
                closer = d < best_d[idx]
                if np.any(closer):
                    ci = idx[closer]
                    best_d[ci] = d[closer]
                    best_i[ci] = p.idx
        # 极少数不在任何扩大包围盒内的远点（如贴花偏出时），补做一次全量求最近
        miss = np.where(best_d > F32(1e8))[0]
        if len(miss):
            Pm = P[miss]
            for p in self.prims:
                if p.op == 'add':
                    d = p.eval_fn(Pm)
                    closer = d < best_d[miss]
                    if np.any(closer):
                        ci = miss[closer]
                        best_d[ci] = d[closer]
                        best_i[ci] = p.idx
        for p in self.prims:
            if p.op == 'sub' and p.mark:
                thr = F32(max(p.k, 0.015))
                lo, hi = p.bbox[0] - thr - F32(0.02), p.bbox[1] + thr + F32(0.02)
                mask = (
                    (P[:, 0] >= lo[0]) & (P[:, 0] <= hi[0]) &
                    (P[:, 1] >= lo[1]) & (P[:, 1] <= hi[1]) &
                    (P[:, 2] >= lo[2]) & (P[:, 2] <= hi[2])
                )
                if not np.any(mask):
                    continue
                idx = np.where(mask)[0]
                d = p.eval_fn(P[idx])
                m = (np.abs(d) < thr) & (-d >= best_d[idx] - thr)
                if np.any(m):
                    best_i[idx[m]] = p.idx
        return best_i

    def uv_at(self, pts, prim=None):
        """按最近形状取零件自身走向 (u, v) ∈ [0, 1]²"""
        P = np.asarray(pts, F32)
        if prim is None:
            prim = self.prim_at(P)
        out = np.zeros((len(P), 2), dtype=F32)
        for idx in np.unique(prim):
            m = prim == idx
            out[m] = self.prims[int(idx)].uv_fn(P[m])
        return out

    def weights_at(self, pts):
        """按各形状距离算光滑骨骼权重（关节折痕过渡自然，管/团子支持骨骼链）"""
        P = np.asarray(pts, F32)
        n = len(P)
        active = [p for p in self.prims if p.op == 'add' and p.bones]
        if not active:
            return {'body': np.ones(n, dtype=F32)}
        ds = [p.eval_fn(P) for p in active]
        d_min = np.min(ds, axis=0)
        acc = {}
        for p, d in zip(active, ds):
            sig = max(p.w_blur if p.w_blur is not None else max(p.k, 0.04), 0.012)
            aff = np.exp(-np.maximum(d - d_min, F32(0.0)) / F32(0.65 * sig)).astype(F32)
            bl = p.bones
            if len(bl) == 1:
                b = bl[0]
                acc[b] = acc[b] + aff if b in acc else aff
            else:
                # 沿形状 u ∈ [0, 1] 平滑分摊到骨骼链
                u = p.uv_fn(P)[:, 0]
                m = len(bl)
                # 链上每根骨头占中心 (j + 0.5) / m，高斯平滑重叠，弯折不起棱
                step = F32(1.0 / m)
                w_chain = []
                for j in range(m):
                    c_j = F32((j + 0.5) / m)
                    w_chain.append(np.exp(-F32(0.5) * ((u - c_j) / (F32(0.62) * step)) ** 2))
                w_sum = np.maximum(np.sum(w_chain, axis=0), F32(1e-9))
                for b, wj in zip(bl, w_chain):
                    val = (aff * (wj / w_sum)).astype(F32)
                    acc[b] = acc[b] + val if b in acc else val
        # 归一
        tot = np.zeros(n, dtype=F32)
        for v in acc.values():
            tot += v
        tot = np.maximum(tot, F32(1e-9))
        return {b: (v / tot).astype(F32) for b, v in acc.items()}

    def _eval_grid(self, voxel):
        """在 float32 网格上按每块包围盒局部求场（速度快）"""
        lo, hi = self.bbox()
        max_k = max((p.k for p in self.prims), default=self.k)
        pad = max(3.5 * voxel, max_k + 2.5 * voxel)
        origin = (lo - pad).astype(F32)
        dims = np.ceil((hi + pad - origin) / voxel).astype(int) + 1
        nx, ny, nz = int(dims[0]), int(dims[1]), int(dims[2])
        bg = F32(max(12.0 * voxel, max_k * 2.5 + 0.1))
        field = np.full((nx, ny, nz), bg, dtype=F32)

        xs = origin[0] + np.arange(nx, dtype=F32) * F32(voxel)
        ys = origin[1] + np.arange(ny, dtype=F32) * F32(voxel)
        zs = origin[2] + np.arange(nz, dtype=F32) * F32(voxel)

        first = True
        for p in self.prims:
            if p.op == 'int':
                i0, j0, k0 = 0, 0, 0
                i1, j1, k1 = nx, ny, nz
            else:
                # 局部包围盒扩出融接半径 + 保护边（确保场值和等值面完整）
                m = max(p.k * 1.6, 3.0 * voxel) + (0.04 if p.crease > 0 else 0.0)
                blo = p.bbox[0] - m
                bhi = p.bbox[1] + m
                i0 = max(0, int(math.floor((blo[0] - origin[0]) / voxel)))
                j0 = max(0, int(math.floor((blo[1] - origin[1]) / voxel)))
                k0 = max(0, int(math.floor((blo[2] - origin[2]) / voxel)))
                i1 = min(nx, int(math.ceil((bhi[0] - origin[0]) / voxel)) + 1)
                j1 = min(ny, int(math.ceil((bhi[1] - origin[1]) / voxel)) + 1)
                k1 = min(nz, int(math.ceil((bhi[2] - origin[2]) / voxel)) + 1)
                if i0 >= i1 or j0 >= j1 or k0 >= k1:
                    continue
            gx, gy, gz = np.meshgrid(xs[i0:i1], ys[j0:j1], zs[k0:k1], indexing='ij')
            P = np.stack([gx, gy, gz], axis=-1)
            d2 = p.eval_fn(P)
            sub = field[i0:i1, j0:j1, k0:k1]
            if first and p.op == 'add':
                field[i0:i1, j0:j1, k0:k1] = np.minimum(sub, d2)
                first = False
            else:
                field[i0:i1, j0:j1, k0:k1] = _blend_op(sub, d2, p.op, p.k, p.crease)
        self._grid = (field, origin, float(voxel))
        return field, origin, float(voxel)

    def _sample_grid(self, pts):
        """对缓存好的 3D 场网格做三线性插值（给像素级 AO 用，极快）"""
        field, origin, voxel = self._grid
        nx, ny, nz = field.shape
        u = (np.asarray(pts, F32) - origin) / F32(voxel)
        x = np.clip(u[:, 0], F32(0.0), F32(nx - 1.001))
        y = np.clip(u[:, 1], F32(0.0), F32(ny - 1.001))
        z = np.clip(u[:, 2], F32(0.0), F32(nz - 1.001))
        ix = x.astype(np.int32); iy = y.astype(np.int32); iz = z.astype(np.int32)
        fx = x - ix; fy = y - iy; fz = z - iz
        c000 = field[ix, iy, iz];         c100 = field[ix + 1, iy, iz]
        c010 = field[ix, iy + 1, iz];     c110 = field[ix + 1, iy + 1, iz]
        c001 = field[ix, iy, iz + 1];     c101 = field[ix + 1, iy, iz + 1]
        c011 = field[ix, iy + 1, iz + 1]; c111 = field[ix + 1, iy + 1, iz + 1]
        c00 = c000 * (1 - fx) + c100 * fx; c10 = c010 * (1 - fx) + c110 * fx
        c01 = c001 * (1 - fx) + c101 * fx; c11 = c011 * (1 - fx) + c111 * fx
        c0 = c00 * (1 - fy) + c10 * fy;    c1 = c01 * (1 - fy) + c11 * fy
        return (c0 * (1 - fz) + c1 * fz).astype(F32)

    def ao_at(self, pts, nrm, steps=((0.016, 0.34), (0.038, 0.30), (0.075, 0.22), (0.13, 0.14))):
        """从距离场算无噪点的夹缝遮蔽（1=敞亮，0=深夹缝）"""
        P = np.asarray(pts, F32)
        N = np.asarray(nrm, F32)
        use_grid = self._grid is not None
        ao = np.ones(len(P), dtype=F32)
        for s, w in steps:
            q = P + N * F32(s)
            d = self._sample_grid(q) if use_grid else self.eval(q)
            occ = np.clip((F32(s) - d) / F32(s), F32(0.0), F32(1.0))
            ao -= F32(w) * occ
        return np.clip(ao, F32(0.0), F32(1.0))

    # ---------- 表面投影与射线查询 ----------

    def project(self, pts, steps=3, max_step=0.05):
        """把点沿场梯度拉回精确的 f(p)=0 表面，返回 (pos, nrm)"""
        P = np.asarray(pts, dtype=F32).copy()
        eps = F32(max(min(max_step * 0.2, 1.5e-3), 2e-4))
        for _ in range(steps):
            d = self.eval(P)
            g = self.grad(P, eps=eps)
            P -= np.clip(d, -F32(max_step), F32(max_step))[:, None] * g
        return P, self.grad(P, eps=eps)

    def ray(self, origin, direction, max_dist=4.0, steps=96, tol=1e-4):
        """沿射线找与黏土表面的第一个交点和法线（支持单条 (3,) 或批量 (N, 3)）"""
        O = np.asarray(origin, dtype=float)
        D = np.asarray(direction, dtype=float)
        single = O.ndim == 1 and D.ndim == 1
        if O.ndim == 1:
            O = O[None, :]
        if D.ndim == 1:
            D = D[None, :]
        if len(O) == 1 and len(D) > 1:
            O = np.repeat(O, len(D), axis=0)
        elif len(D) == 1 and len(O) > 1:
            D = np.repeat(D, len(O), axis=0)
        D = unit(D).astype(F32)
        O = O.astype(F32)
        n = len(O)
        t = np.zeros(n, dtype=F32)
        hit = np.zeros(n, dtype=bool)
        prev_t = np.zeros(n, dtype=F32)
        prev_d = self.eval(O)
        # 若起点就在内部，先顺着反方向或小步推进直到穿过表面
        for _ in range(steps):
            alive = (~hit) & (t < F32(max_dist))
            if not np.any(alive):
                break
            idx = np.where(alive)[0]
            p = O[idx] + D[idx] * t[idx, None]
            d = self.eval(p)
            crossed = (prev_d[idx] * d <= 0.0) & (t[idx] > 0.0)
            close = np.abs(d) < F32(tol)
            done = crossed | close
            if np.any(done):
                ci = idx[crossed]
                if len(ci):
                    # 二分精化到交点
                    ta = prev_t[ci].copy()
                    tb = t[ci].copy()
                    da = prev_d[ci].copy()
                    for _ in range(10):
                        tm = (ta + tb) * F32(0.5)
                        dm = self.eval(O[ci] + D[ci] * tm[:, None])
                        same = (da * dm) > 0.0
                        ta = np.where(same, tm, ta)
                        da = np.where(same, dm, da)
                        tb = np.where(same, tb, tm)
                    t[ci] = (ta + tb) * F32(0.5)
                hit[idx[done]] = True
            cont = idx[~done]
            if len(cont):
                prev_t[cont] = t[cont]
                prev_d[cont] = d[~done]
                # 步长保守一点（防折痕/拉伸椭球越步）
                step = np.maximum(np.abs(d[~done]) * F32(0.75), F32(0.004))
                t[cont] += step
        P = O + D * t[:, None]
        N = self.grad(P)
        if single:
            return (P[0].astype(float), N[0].astype(float)) if hit[0] else (None, None)
        P_out = np.where(hit[:, None], P, np.nan).astype(float)
        N_out = np.where(hit[:, None], N, np.nan).astype(float)
        return P_out, N_out, hit

    def surface(self, center, direction, reach=2.5):
        """从 center 朝 direction 方向的最外层表面点与法线（脸、耳朵、贴片都用它）"""
        c = np.asarray(center, float)
        d = unit(np.asarray(direction, float))
        single = c.ndim == 1 and d.ndim == 1
        origin = c + d * float(reach)
        res = self.ray(origin, -d, max_dist=float(reach) * 2.0)
        if single:
            return res
        return res

    # ---------- 生成网格 Part ----------

    def build(self, name='body', skin=None, tris=2400, voxel=0.011, smooth=1, relax=4,
              face=None, face_w=0.85, curv_w=0.75, sym=True, dense=1.0,
              glow=None, line=1.0, sharp=None, loose=False, keep=False):
        """把黏土体素化成光滑四边面 → 精确投影 → 曲率与脸部加权减面 → 梯度法线 → 返回 Part"""
        import openvdb as vdb
        import bpy

        field, origin, vox = self._eval_grid(float(voxel))
        grid = vdb.FloatGrid(float(field[0, 0, 0]))
        grid.copyFromArray(np.ascontiguousarray(field, dtype=F32))
        pts, quads = grid.convertToQuads(0.0)
        if len(pts) == 0 or len(quads) == 0:
            raise RuntimeError(f'Clay.build({name!r}): 等值面为空，请检查形状位置和半径')

        V = (origin[None, :] + pts.astype(F32) * F32(vox)).astype(F32)
        Q = quads.astype(np.int32)

        # 1. 轻度切向拉普拉斯去体素微锯齿，再精确投影回 f=0 表面（零缩水）
        if smooth > 0:
            V = _tangential_smooth(V, Q, iters=int(smooth), lam=0.32)
        V, N_hi = self.project(V, steps=3, max_step=vox * 0.85)

        # 2. 算每个点的曲率权重和脸部权重（QEM 本身就会保高曲率，这里再温和加权保脸和细节）
        n_v = len(V)
        curv = _vertex_curvature(N_hi, Q, n_v)
        fmask = _face_mask(V, N_hi, face)
        keep_w = np.clip(float(curv_w) * 0.45 * curv + float(face_w) * 0.75 * fmask, 0.0, 1.0)
        # 平滑 2 轮权重场，避免边界陡变导致减面翻折
        keep_w = _smooth_scalar(keep_w, Q, n_v, iters=2)
        collapse_w = (1.0 - 0.55 * keep_w).astype(F32)

        # 3. 交给 Blender DECIMATE 减到目标三角形数，并自动检验零翻面
        cur_tris = len(Q) * 2
        ratio = min(1.0, float(tris) / max(cur_tris, 1)) if tris and tris > 0 else 1.0
        V_out, F_out = _decimate_safe(self, V, Q, collapse_w, ratio)

        # 三角形摊匀一点（光影的边才顺），再
        V_out, F_out = _relax(self, V_out, F_out, iters=int(relax), max_step=vox)
        # 左右对称的形状：只留 +X 一半再翻过去，脸和身子的三角形两边一模一样
        if sym and _is_symmetric(self, V_out):
            V_out, F_out = _mirror_half(V_out, F_out, snap=vox * 0.6)

        # 4. 减面后的点轻推 1 步回精确表面（若某点移动会导致邻面翻转则跳过），再用场梯度算完美圆滑法线
        V_out = _safe_project(self, V_out, F_out, max_step=vox * 0.25)
        N_out = self.grad(V_out, eps=max(vox * 0.2, 5e-4))
        prim = self.prim_at(V_out)
        uv = self.uv_at(V_out, prim=prim)
        w = self.weights_at(V_out)
        ao = self.ao_at(V_out, N_out)

        part = Part(name, V_out.astype(float), F_out, skin=skin, w=w, n=N_out.astype(float),
                    uv=uv.astype(float), prim=prim, glow=glow, line=line, dense=dense,
                    sharp=sharp, loose=loose, keep=keep)
        part._clay = self
        part._ao = ao
        return part


# ---------- 网格辅助函数（纯 numpy + Blender 减面） ----------

def _tangential_smooth(V, Q, iters=1, lam=0.3):
    """轻微均匀平滑（随后会被 project 拉回精确表面，不缩体积）"""
    n = len(V)
    e0 = np.concatenate([Q[:, 0], Q[:, 1], Q[:, 2], Q[:, 3]])
    e1 = np.concatenate([Q[:, 1], Q[:, 2], Q[:, 3], Q[:, 0]])
    u = np.concatenate([e0, e1])
    v = np.concatenate([e1, e0])
    deg = np.bincount(u, minlength=n).astype(F32)
    deg = np.maximum(deg, F32(1.0))[:, None]
    out = V.copy()
    for _ in range(iters):
        acc = np.zeros_like(out)
        np.add.at(acc, u, out[v])
        avg = acc / deg
        out = out + F32(lam) * (avg - out)
    return out


def _vertex_curvature(N, Q, n_v):
    """按相邻点法线夹角估局部曲率（归一到 0..1）"""
    e0 = np.concatenate([Q[:, 0], Q[:, 1], Q[:, 2], Q[:, 3]])
    e1 = np.concatenate([Q[:, 1], Q[:, 2], Q[:, 3], Q[:, 0]])
    diff = np.clip(F32(1.0) - np.sum(N[e0] * N[e1], axis=1), F32(0.0), F32(2.0))
    c_acc = np.zeros(n_v, dtype=F32)
    deg = np.zeros(n_v, dtype=F32)
    np.add.at(c_acc, e0, diff); np.add.at(c_acc, e1, diff)
    np.add.at(deg, e0, F32(1.0)); np.add.at(deg, e1, F32(1.0))
    c = np.sqrt(c_acc / np.maximum(deg, F32(1.0)))
    hi = float(np.percentile(c, 96)) if n_v > 10 else 1.0
    return np.clip(c / max(hi, 1e-4), 0.0, 1.0).astype(F32)


def _face_mask(V, N, face):
    """脸部保护权重 0..1：默认保护朝 -Y 的正面区域"""
    if face is False:
        return np.zeros(len(V), dtype=F32)
    if isinstance(face, (list, tuple)) and len(face) == 4:
        cx, cy, cz, r = [float(x) for x in face]
        d = np.linalg.norm(V - np.array([cx, cy, cz], F32), axis=1)
        return np.clip(1.0 - d / max(r, 1e-3), 0.0, 1.0).astype(F32)
    if isinstance(face, (list, tuple)) and len(face) == 2 and np.ndim(face[0]) == 1:
        lo, hi = np.asarray(face[0], F32), np.asarray(face[1], F32)
        inside = np.all((V >= lo) & (V <= hi), axis=1)
        return inside.astype(F32)
    # 默认：正面（法线朝 -Y 且位于上半身中前）
    zmin, zmax = float(V[:, 2].min()), float(V[:, 2].max())
    zrel = (V[:, 2] - zmin) / max(zmax - zmin, 1e-4)
    front = np.clip(-N[:, 1] * 1.4 - 0.15, 0.0, 1.0)
    upper = np.clip((zrel - 0.28) / 0.25, 0.0, 1.0)
    return (front * upper).astype(F32)


def _relax(clay, V, F, iters=4, lam=0.5, max_step=0.011):
    """沿着表面把点摊匀：每步往邻居中间挪（只走切线方向），再拉回表面；会翻面的不挪；最后把长条三角换一下对角线"""
    if iters <= 0 or len(F) == 0: return V, F
    F = np.asarray(F, np.int32)
    for _ in range(iters):
        F = _flip_edges(V, F, clay)
        u = np.concatenate([F[:, 0], F[:, 1], F[:, 2], F[:, 1], F[:, 2], F[:, 0]])
        v = np.concatenate([F[:, 1], F[:, 2], F[:, 0], F[:, 0], F[:, 1], F[:, 2]])
        deg = np.maximum(np.bincount(u, minlength=len(V)), 1)[:, None]
        acc = np.zeros_like(V); np.add.at(acc, u, V[v])
        N = clay.grad(V)
        # 弯得厉害的地方少挪，免得把尖和折痕抹平
        flat = np.ones(len(V), F32) * 2; np.minimum.at(flat, u, np.sum(N[u] * N[v], 1))
        d = (acc / deg - V) * np.clip((flat - .55) / .35, 0, 1)[:, None] * F32(lam)
        d -= N * np.sum(d * N, 1, keepdims=True)
        P, _ = clay.project(V + d, steps=2, max_step=max_step)
        a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
        fn = np.cross(b - a, c - a)
        bad = np.sum(fn * clay.grad((a + b + c) / 3), 1) < .5 * np.linalg.norm(fn, axis=1)
        keep = np.unique(F[bad]); P[keep] = V[keep]
        V = P.astype(F32)
    return V, _flip_edges(V, F, clay)


def _flip_edges(V, F, clay):
    """两个三角拼成的四边形，换一条对角线更匀就换（三角里最小的角变大才换）"""
    F = F.copy()
    owner = {}
    for t, (a, b, c) in enumerate(F.tolist()):
        for e, o in (((a, b), c), ((b, c), a), ((c, a), b)): owner[e] = (t, o)
    has = {(min(e), max(e)) for e in owner}
    N = clay.grad(V)

    def q(i, j, k):
        a, b, c = V[i], V[j], V[k]
        l = [np.dot(b - a, b - a), np.dot(c - b, c - b), np.dot(a - c, a - c)]
        n = np.cross(b - a, c - a); s = math.sqrt(float(n @ n))
        if s < 1e-12 or n @ (N[i] + N[j] + N[k]) < .8 * s: return -1.   # 法线歪了不要
        return 2 * math.sqrt(3) * s / (l[0] + l[1] + l[2])
    used = set()
    for (a, b), (t, c) in list(owner.items()):
        if a > b or (b, a) not in owner: continue
        s, d = owner[(b, a)]
        if t in used or s in used or (min(c, d), max(c, d)) in has: continue
        if min(q(a, d, c), q(d, b, c)) > min(q(a, b, c), q(b, a, d)) + .05:
            F[t] = (a, d, c); F[s] = (d, b, c)
            used.update((t, s)); has.discard((a, b)); has.add((min(c, d), max(c, d)))
    return F


def _is_symmetric(clay, V, tol=2e-4):
    """抽一些点看看场是不是左右一样"""
    P = V[::max(1, len(V) // 1500)]
    return float(np.abs(clay.eval(P * np.array([-1, 1, 1], F32)) - clay.eval(P)).max()) < tol


def _mirror_half(V, F, snap=0.006):
    """在 x=0 切开，留 +X 一半，再翻一份接上（中线上的点共用）"""
    V = V.copy()
    V[np.abs(V[:, 0]) < snap, 0] = 0
    X = V[:, 0]
    pts, faces, cut = [p for p in V], [], {}

    def mid(a, b):
        key = (min(a, b), max(a, b))
        if key not in cut:
            t = X[a] / (X[a] - X[b])
            p = V[a] + (V[b] - V[a]) * t
            p[0] = 0
            cut[key] = len(pts)
            pts.append(p)
        return cut[key]

    for tri in F:
        xs = X[tri]
        if xs.max() <= 0: continue
        if xs.min() >= 0:
            faces.append([int(i) for i in tri]); continue
        poly = []
        for i in range(3):
            a, b = int(tri[i]), int(tri[(i + 1) % 3])
            if X[a] >= 0: poly.append(a)
            if X[a] * X[b] < 0: poly.append(mid(a, b))
        for i in range(1, len(poly) - 1):
            faces.append([poly[0], poly[i], poly[i + 1]])
    P = np.array(pts, F32); H = np.array(faces, np.int32)
    used = np.unique(H)
    remap = np.full(len(P), -1, np.int32); remap[used] = np.arange(len(used))
    P = P[used]; H = remap[H]
    on = P[:, 0] == 0
    other = np.where(on, np.arange(len(P)), -1)
    other[~on] = len(P) + np.arange(int((~on).sum()))
    Q = P[~on] * np.array([-1, 1, 1], F32)
    return np.vstack([P, Q]).astype(F32), np.vstack([H, other[H][:, ::-1]]).astype(np.int32)


def _smooth_scalar(val, Q, n_v, iters=2):
    """在四边面网格上平滑顶点标量场（让脸部/曲率保护过渡柔和）"""
    e0 = np.concatenate([Q[:, 0], Q[:, 1], Q[:, 2], Q[:, 3]])
    e1 = np.concatenate([Q[:, 1], Q[:, 2], Q[:, 3], Q[:, 0]])
    u = np.concatenate([e0, e1])
    v = np.concatenate([e1, e0])
    deg = np.maximum(np.bincount(u, minlength=n_v).astype(F32), F32(1.0))
    out = val.astype(F32, copy=True)
    for _ in range(iters):
        acc = np.zeros(n_v, dtype=F32)
        np.add.at(acc, u, out[v])
        out = F32(0.5) * out + F32(0.5) * (acc / deg)
    return out


def _count_flipped(clay, V, F):
    """统计三角几何法线与精确 SDF 梯度反向的面数"""
    if len(F) == 0:
        return 0
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    fl = np.linalg.norm(fn, axis=1, keepdims=True)
    fn = fn / np.maximum(fl, F32(1e-12))
    N = clay.grad(V[F].mean(axis=1))
    return int(np.sum(np.sum(fn * N, axis=1) < F32(0.0)))


def _safe_project(clay, V, F, max_step=0.003):
    """单步拉回精确表面，同时守住邻面不翻折"""
    P_new, _ = clay.project(V, steps=1, max_step=max_step)
    if len(F) == 0:
        return P_new
    fn0 = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    fn1 = np.cross(P_new[F[:, 1]] - P_new[F[:, 0]], P_new[F[:, 2]] - P_new[F[:, 0]])
    # 若某面法线反向或面积骤缩，把该面三个顶点退回原位
    bad = (np.sum(fn0 * fn1, axis=1) <= F32(0.0)) | (np.sum(fn1 * fn1, axis=1) < np.sum(fn0 * fn0, axis=1) * F32(0.05))
    if np.any(bad):
        bad_v = np.unique(F[bad])
        P_new[bad_v] = V[bad_v]
    return P_new


def _decimate_safe(clay, V, Q, collapse_w, ratio):
    """逐级尝试脸部/曲率加权减面，确保 0 翻面"""
    best = None
    for vg_fac in (0.14, 0.06, 0.0):
        Vd, Fd = _blender_decimate(V, Q, collapse_w, ratio, vg_factor=vg_fac)
        nfl = _count_flipped(clay, Vd, Fd)
        if nfl == 0:
            return Vd, Fd
        if best is None or nfl < best[0]:
            best = (nfl, Vd, Fd)
    return best[1], best[2]


def _blender_decimate(V, Q, collapse_w, ratio, vg_factor=0.14):
    """临时建 Blender 网格跑曲率/脸部加权减面，读回干净 (V, F) 后清干净"""
    import bpy
    me = bpy.data.meshes.new('_clay_tmp')
    me.from_pydata(V.tolist(), [], Q.tolist())
    me.update()
    ob = bpy.data.objects.new('_clay_tmp', me)
    bpy.context.scene.collection.objects.link(ob)
    try:
        if ratio < 0.999:
            m = ob.modifiers.new('dec', 'DECIMATE')
            m.decimate_type = 'COLLAPSE'
            m.ratio = max(0.01, float(ratio))
            m.use_collapse_triangulate = True
            if vg_factor > 1e-4:
                vg = ob.vertex_groups.new(name='dec_w')
                for i, w in enumerate(collapse_w.tolist()):
                    vg.add([i], float(w), 'REPLACE')
                m.vertex_group = 'dec_w'
                m.vertex_group_factor = float(vg_factor)
                m.invert_vertex_group = False
            bpy.context.view_layer.objects.active = ob
            bpy.ops.object.modifier_apply(modifier='dec')
        me = ob.data
        me.calc_loop_triangles()
        n_v = len(me.vertices)
        v_buf = np.empty(n_v * 3, dtype=F32)
        me.vertices.foreach_get('co', v_buf)
        V_out = v_buf.reshape(n_v, 3)
        n_t = len(me.loop_triangles)
        f_buf = np.empty(n_t * 3, dtype=np.int32)
        me.loop_triangles.foreach_get('vertices', f_buf)
        F_out = f_buf.reshape(n_t, 3)
        # 去掉极细尖端减面可能产生的退化面或重复三角
        good = (F_out[:, 0] != F_out[:, 1]) & (F_out[:, 1] != F_out[:, 2]) & (F_out[:, 0] != F_out[:, 2])
        F_out = F_out[good]
        if len(F_out):
            keys = np.sort(F_out, axis=1)
            _, uniq = np.unique(keys, axis=0, return_index=True)
            F_out = F_out[np.sort(uniq)]
        return V_out, F_out
    finally:
        bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.meshes.remove(me, do_unlink=True)


# ---------- 通用射线 / 贴面工具（Clay 和 Part 都能用） ----------

def _part_tris(part):
    """把 Part 的多边形面统一拆成 (M, 3) 三角索引数组"""
    f = part.f
    if isinstance(f, np.ndarray) and f.ndim == 2 and f.shape[1] == 3:
        return f.astype(np.int32, copy=False)
    tris = []
    for poly in f:
        k = len(poly)
        if k == 3:
            tris.append((poly[0], poly[1], poly[2]))
        elif k == 4:
            tris.append((poly[0], poly[1], poly[2]))
            tris.append((poly[0], poly[2], poly[3]))
        elif k > 4:
            for i in range(1, k - 1):
                tris.append((poly[0], poly[i], poly[i + 1]))
    return np.asarray(tris, dtype=np.int32)


def _ray_mesh(part, O, D, max_dist=4.0):
    """Möller-Trumbore 向量化射线求交（支持批量射线，无外部依赖）"""
    V = np.asarray(part.v, dtype=float)
    T = _part_tris(part)
    v0 = V[T[:, 0]]
    e1 = V[T[:, 1]] - v0
    e2 = V[T[:, 2]] - v0
    fn = unit(np.cross(e1, e2))
    has_vn = part.n is not None
    VN = np.asarray(part.n, dtype=float) if has_vn else None

    n_rays = len(O)
    P_out = np.full((n_rays, 3), np.nan, dtype=float)
    N_out = np.full((n_rays, 3), np.nan, dtype=float)
    hit = np.zeros(n_rays, dtype=bool)
    EPS = 1e-8

    # 逐射线向量化扫所有三角形（单只怪兽 2000-6000 面，几十条射线仅需几毫秒）
    for i in range(n_rays):
        o = O[i]; d = D[i]
        h = np.cross(d, e2)
        a = np.einsum('ij,ij->i', e1, h)
        valid = np.abs(a) > EPS
        if not np.any(valid):
            continue
        f = np.zeros_like(a)
        f[valid] = 1.0 / a[valid]
        s = o - v0
        u = f * np.einsum('ij,ij->i', s, h)
        valid &= (u >= -1e-6) & (u <= 1.0 + 1e-6)
        if not np.any(valid):
            continue
        q = np.cross(s, e1)
        v = f * np.einsum('ij,j->i', q, d)
        valid &= (v >= -1e-6) & (u + v <= 1.0 + 1e-6)
        if not np.any(valid):
            continue
        t = f * np.einsum('ij,ij->i', e2, q)
        valid &= (t > 1e-6) & (t <= max_dist)
        if not np.any(valid):
            continue
        idx = np.where(valid)[0]
        bi = idx[np.argmin(t[idx])]
        bt = t[bi]
        P_out[i] = o + d * bt
        if has_vn:
            bu, bv = u[bi], v[bi]
            bw = 1.0 - bu - bv
            tri = T[bi]
            N_out[i] = unit(VN[tri[0]] * bw + VN[tri[1]] * bu + VN[tri[2]] * bv)
        else:
            N_out[i] = fn[bi]
        hit[i] = True
    return P_out, N_out, hit


def ray_hit(target, origin, direction, max_dist=4.0):
    """通用射线求交：target 可为 Clay 或 Part。
    单条射线返回 (pos, nrm) 或 (None, None)；批量射线返回 (pos(N,3), nrm(N,3), hit(N,))。"""
    if isinstance(target, Clay):
        return target.ray(origin, direction, max_dist=max_dist)
    # 若 Part 来自 Clay 且想快查或精确查，用网格求交保证贴合最终导出网格
    O = np.asarray(origin, dtype=float)
    D = np.asarray(direction, dtype=float)
    single = O.ndim == 1 and D.ndim == 1
    if O.ndim == 1:
        O = O[None, :]
    if D.ndim == 1:
        D = D[None, :]
    if len(O) == 1 and len(D) > 1:
        O = np.repeat(O, len(D), axis=0)
    elif len(D) == 1 and len(O) > 1:
        D = np.repeat(D, len(O), axis=0)
    D = unit(D)
    P, N, hit = _ray_mesh(target, O, D, max_dist=max_dist)
    if single:
        return (P[0], N[0]) if hit[0] else (None, None)
    return P, N, hit


def on_surface(target, center, direction, reach=2.5):
    """从 center 朝 direction 方向找 target 的最外层表面 (pos, nrm)"""
    c = np.asarray(center, dtype=float)
    d = unit(np.asarray(direction, dtype=float))
    return ray_hit(target, c + d * float(reach), -d, max_dist=float(reach) * 2.0)


def snap_to_surface(part, target, direction=None, offset=0.0, center=None,
                    conform=False, follow_normal=False, anchor=None):
    """把一块零件贴到 target（Clay 或 Part）表面，返回新 Part。
    - conform=False（默认，刚体贴合）：整块平移到表面 + offset（负值微嵌进身体防悬空）；
      follow_normal=True 时同时把局部 +Z 转到表面法线方向。
    - conform=True（贴片弯曲贴合）：每个顶点各自投影到表面 + offset，适合腮红/贴花/徽章。"""
    V = part.v.copy()
    N = None if part.n is None else part.n.copy()

    if conform:
        if direction is not None:
            d = unit(np.asarray(direction, float))
            P, HN, hit = ray_hit(target, V - d * 1.5, d, max_dist=3.5)
        elif center is not None:
            c = np.asarray(center, float)
            dv = unit(V - c)
            P, HN, hit = ray_hit(target, c + dv * 2.5, -dv, max_dist=5.0)
        elif isinstance(target, Clay):
            P, HN = target.project(V, steps=4, max_step=0.25)
            hit = np.ones(len(V), dtype=bool)
        elif getattr(target, '_clay', None) is not None:
            P, HN = target._clay.project(V, steps=4, max_step=0.25)
            hit = np.ones(len(V), dtype=bool)
        else:
            c = target.v.mean(axis=0)
            dv = unit(V - c)
            P, HN, hit = ray_hit(target, c + dv * 2.5, -dv, max_dist=5.0)
        if np.any(hit):
            V[hit] = P[hit] + HN[hit] * float(offset)
            if follow_normal:
                if N is None:
                    N = np.zeros_like(V)
                    N[~hit] = np.array([0.0, -1.0, 0.0])
                N[hit] = HN[hit]
    else:
        # 刚体贴合：找锚点（默认零件几何中心），沿方向移到表面
        anc = np.asarray(anchor, float) if anchor is not None else V.mean(axis=0)
        if direction is not None:
            d = unit(np.asarray(direction, float))
            p, hn = ray_hit(target, anc - d * 1.5, d, max_dist=3.5)
        else:
            c = np.asarray(center, float) if center is not None else (
                target.bbox()[0] * 0.5 + target.bbox()[1] * 0.5 if isinstance(target, Clay) else target.v.mean(axis=0)
            )
            p, hn = on_surface(target, c, anc - c)
        if p is not None:
            dst = p + hn * float(offset)
            if follow_normal:
                R = _axis_mat(hn).astype(float)
                V = (V - anc) @ R.T + dst
                if N is not None:
                    N = unit(N @ R.T)
            else:
                V = V + (dst - anc)

    out_part = Part(part.name, V, part.f, part.skin, part.bone,
                    None if part.w is None else {k: a.copy() for k, a in part.w.items()},
                    N, None if part.uv is None else part.uv.copy(),
                    None if part.prim is None else part.prim.copy(),
                    part.img, None if part.img_uv is None else part.img_uv.copy(),
                    part.glow, part.line, part.dense, part.sharp, part.loose, part.keep)
    if getattr(part, '_ao', None) is not None:
        out_part._ao = np.asarray(part._ao, F32).copy()
    return out_part
