# 回声岛 · 会飘的、布做的、灯泡、点心、卷毛、带脸的东西（试点六做的）
#
# 距离场小积木（给 Clay.sdf 用，P 是 (…, 3) 的 float32）：
#   smin / smax(a, b, k)                    圆滑的并 / 交
#   shell_of(fn, t)                         实心 → 一层壳（斗篷、兜帽、杯子、船壳）
#   above_wave(z0, amp, n, …)               波浪线以上留着（下摆、裙边、幽灵的底边）；用 op='int' 切
#   helix_pts(c, r, z, turns)               螺旋点列（奶油、发条、卷角）；交给 c.tube
#   bell_solid(c, rings, …)                 按几圈半径围成的钟形实心（斗篷、裙子、灯罩），返回 (fn, bbox)
#   lumps_on(clay, c, r, n, size)           在椭球面上撒一圈小团（羊毛、云、菜花、石头疙瘩）
#   ell_pts(c, r, n, keep)                  椭球面上均匀撒点（斑点、种子、卷毛的位置）
#   star_poly(r_out, r_in, n)               星星剪影（给 Puff / face_draw）
#   sym_phase(n, front)                     波浪下摆左右对称的相位（不对称的波浪在中线会裂一道缝）
# 直接算的网格零件（棱和纹清清楚楚，黏土做会糊）：
#   pleat_cup(name, skin, z, r, n)          折纸一样的褶边杯（纸托、灯罩、裙摆）
#   lathe_part(name, skin, prof)            绕竖轴转出来的东西（灯头螺纹、瓶子、木桶、瞭望台）
#   cloth_sheet(name, skin, grid, th)       一片有厚度的布（斗篷、裙子、帆）：直接做网格，面是光的，边是圆的
# 零件后处理：
#   drop_crumbs(part, min_tris)             删掉零件里没连上的小碎块
#   pin_bone(part, bone, fn)                某一片整块跟一根骨头（脸那一片全跟 head，走路时脸不滑）
# 上色（Skin 的层）：
#   curl_marks(col, items, w)               身上一个个小卷（羊毛卷、云卷）
#   contour_lines(col, field, levels, w)    一条条等高线（船板、螺纹、年轮）
#   angle_bands(col, n, …)                  绕竖轴一条亮一条暗（纸托褶、南瓜瓣）
#   soft_glow(col, c, r)                    从一点往外渐淡的亮光（灯泡芯、魂火）
#   facing_in(col, c, axis)                 朝里的那一面（斗篷、兜帽里面暗一点）
#   wave_band(col, z0, h, …)                波浪边上的一条色带（下摆的花边）
#   near_shade(col, fn, reach)              挨着另一块东西的地方压暗（分开做的零件之间的夹缝阴影）
#   edge_band(col, fn, w)                   沿一个距离场的零线画一圈清楚的边（兜帽口的浅边）
import math
import numpy as np
from .base import F32, catmull, mix, rgb, smoothstep, unit
from .paint import aa_mask, _apply

__all__ = ['smin', 'smax', 'shell_of', 'above_wave', 'sym_phase', 'helix_pts', 'bell_solid', 'lumps_on', 'ell_pts',
           'star_poly', 'pleat_cup', 'lathe_part', 'cloth_sheet', 'drop_crumbs', 'pin_bone', 'curl_marks',
           'contour_lines', 'angle_bands', 'soft_glow', 'facing_in', 'wave_band', 'near_shade', 'edge_band']


def smin(a, b, k=0.01):
    """圆滑地取小（两块融在一起，交界圆 k）"""
    k = F32(max(k, 1e-6)); h = np.clip(F32(.5) + F32(.5) * (b - a) / k, 0, 1)
    return (b * (1 - h) + a * h - k * h * (1 - h)).astype(F32)


def smax(a, b, k=0.01):
    """圆滑地取大（切口、开口的边是圆的，不出尖棱、法线不翻）"""
    return -smin(-a, -b, k)


def shell_of(fn, t, out=0.0):
    """把实心 fn 变成厚 t 的一层壳；out=0 壳在原表面里面，out=1 在外面"""
    t = F32(t); o = F32(out)
    return lambda P: (np.abs(fn(P) + t * (F32(.5) - o)) - t * F32(.5)).astype(F32)


def _wave(P, z0, amp, n, phase, c, amp2=0.0, n2=0, phase2=0.0, hub=0.0):
    dx, dy = P[..., 0] - F32(c[0]), P[..., 1] - F32(c[1])
    a = np.arctan2(dy, dx)
    w = np.cos(F32(n) * a + F32(phase)) * F32(amp)
    if amp2:
        w = w + F32(amp2) * np.cos(F32(n2) * a + F32(phase2))
    if hub > 0:                                                 # 中间 hub 以内渐渐不起伏：轴上所有角度挤在一点，会拧出星形的褶
        w = w * smoothstep(F32(0), F32(hub), np.sqrt(dx * dx + dy * dy)).astype(F32)
    return F32(z0) + w


def above_wave(z0, amp=0.02, n=6, phase=0.0, c=(0, 0), amp2=0.0, n2=0, phase2=0.0, tilt=(0.0, 0.0), hub=0.0):
    """只留下高于一圈波浪线的部分（绕竖轴 n 个起伏）。tilt=(dz/dx, dz/dy) 让整圈斜着（前短后长）。
    切幽灵的底这种「整个底面」的，给 hub（约半径的一半）：中间不起伏，底下才不会拧出一个星形的褶。
    左右对称的零件 phase 用 sym_phase(n)，不然中线两边接不上，裂一道缝"""
    def fn(P):
        z = _wave(P, z0, amp, n, phase, c, amp2, n2, phase2, hub) + F32(tilt[0]) * P[..., 0] + F32(tilt[1]) * P[..., 1]
        return ((z - P[..., 2]) * F32(.9)).astype(F32)
    return fn


def sym_phase(n, front='lobe'):
    """n 个起伏的波浪（cos(n·角 + 相位)）左右对称用的相位：front='lobe' 正前方垂下一个弧，'notch' 正前方是缺口"""
    return (n * math.pi / 2 + (math.pi if front == 'lobe' else 0.0)) % (2 * math.pi)


def helix_pts(c, r, z, turns=1.5, n=None, phase=0.0, sx=1.0, sy=1.0, tube=None):
    """绕竖轴的螺旋点：r、z 都可以写 (起, 止)；phase 是起始角（度，0 = +X，90 = 脸的反方向 +Y）。
    tube=(起粗, 止粗) 就在每个点后面带上管子半径，直接交给 c.tube(pts)"""
    n = n or max(8, int(turns * 16))
    t = np.linspace(0, 1, n)
    r0, r1 = (r, r) if np.ndim(r) == 0 else r
    z0, z1 = (z, z) if np.ndim(z) == 0 else z
    a = math.radians(phase) + t * turns * 2 * math.pi
    rr = r0 + (r1 - r0) * t
    out = [(c[0] + sx * rr[i] * math.cos(a[i]), c[1] + sy * rr[i] * math.sin(a[i]), c[2] + z0 + (z1 - z0) * t[i]) for i in range(n)]
    if tube is not None:
        out = [p + (tube[0] + (tube[1] - tube[0]) * t[i],) for i, p in enumerate(out)]
    return out


def bell_solid(c=(0, 0, 0), rings=((0.0, 0.3), (0.5, 0.1)), sx=1.0, sy=1.0, cy=None):
    """几圈 (高, 半径) 围成的竖直实心（侧面按半径插值，上下平口）。sx、sy 横竖压扁；cy 每圈前后偏多少"""
    R = np.asarray(rings, float)
    zs, rs = R[:, 0], R[:, 1]
    cys = np.zeros(len(R)) if cy is None else np.asarray(cy, float)

    def fn(P):
        zz = P[..., 2] - F32(c[2])
        rz = np.interp(zz, zs, rs).astype(F32)
        oy = np.interp(zz, zs, cys).astype(F32)
        x = (P[..., 0] - F32(c[0])) / F32(sx); y = (P[..., 1] - F32(c[1]) - oy) / F32(sy)
        rho = np.sqrt(x * x + y * y)
        side = (rho - rz) * F32(min(sx, sy))
        cap = np.maximum(zz - F32(zs[-1]), F32(zs[0]) - zz)
        d = np.maximum(side, cap)
        return (d * F32(.85)).astype(F32)
    Rm = rs.max() * max(sx, sy) + abs(cys).max() + .03
    return fn, ((c[0] - Rm, c[1] - Rm, c[2] + zs.min() - .03), (c[0] + Rm, c[1] + Rm, c[2] + zs.max() + .03))


def ell_pts(c, r, n=40, keep=None, seed=0, jitter=0.0):
    """椭球面上大致均匀的 n 个点（黄金角螺旋）；keep(p, nrm) 返回 False 的扔掉。返回 [(位置, 外法线)]"""
    rng = np.random.default_rng(seed)
    out = []
    ga = math.pi * (3 - math.sqrt(5))
    c = np.asarray(c, float); r = np.asarray(r, float)
    for i in range(n):
        zz = 1 - 2 * (i + .5) / n
        rr = math.sqrt(max(0, 1 - zz * zz))
        a = i * ga + (rng.uniform(-jitter, jitter) if jitter else 0)
        u = np.array([rr * math.cos(a), rr * math.sin(a), zz])
        p = c + u * r
        nrm = unit(u / r)
        if keep is None or keep(p, nrm):
            out.append((p, nrm))
    return out


def lumps_on(clay, c, r, n=40, size=0.06, keep=None, bone='body', bones=None, k=None, crease=0.0,
             seed=1, jitter=0.25, sink=0.45, vary=0.25, name='lump'):
    """在椭球 (c, r) 面上撒 n 个小团（半径 size，埋进去 sink 成），融进 clay 里；返回放下的 [(位置, 外法线, 半径)]。
    羊毛、云要干净的扇贝边：少撒大团（一圈身子 24–30 个，size 约身子半径的 1/3，sink .6，jitter ≤ .1，vary ≤ .15），
    轮廓上一圈十二三个大弧、中间是平的；撒很多小团（50 个以上、jitter .3）就成了爆米花"""
    rng = np.random.default_rng(seed)
    put = []
    for j, (p, nrm) in enumerate(ell_pts(c, r, n, keep, seed, jitter)):
        s = size * (1 + rng.uniform(-vary, vary))
        q = p + nrm * s * (1 - 2 * sink) * .5
        clay.ell(tuple(q), (s, s, s * .92), bone=bone, bones=bones, k=k, crease=crease, name=f'{name}{j}')
        put.append((q, nrm, s))
    return put


def star_poly(r_out=0.1, r_in=0.05, n=5, rot=90.0, sharp=False, cx=0.0, cy=0.0):
    """星星剪影：外尖 n 个；sharp=False 尖头圆一点（可爱），True 尖"""
    pts = []
    for i in range(2 * n):
        a = math.radians(rot) + i * math.pi / n
        rr = r_out if i % 2 == 0 else r_in
        p = (cx + rr * math.cos(a), cy + rr * math.sin(a))
        pts.append(p + ((1,) if (sharp and i % 2 == 0) else ()))
    return pts


def pleat_cup(name, skin, z=(0.0, 0.4), r=(0.2, 0.3), n=16, depth=0.010, rows=4, bevel=0.012, bone='body',
              c=(0, 0), phase=0.0, sharp=18, top=True):
    """折纸一样的褶边杯（纸托、灯罩、裙摆）：一圈 n 道褶，每道两个平面，棱是硬的。
    直接做网格，褶棱清清楚楚（黏土的话褶会糊）。uv = (高 0..1, 角度 0..1)。返回 Part"""
    from .base import Part
    z0, z1 = z; r0, r1 = r
    m = 2 * n
    ang = (np.arange(m) + phase * 2) * (2 * math.pi / m)
    sgn = np.where(np.arange(m) % 2 == 0, 1.0, -1.0)            # 偶数是往外的棱，奇数是往里的折
    V, U, F = [], [], []
    zs = [z0] + list(np.linspace(z0 + bevel, z1, rows + 1))
    for i, zz in enumerate(zs):
        t = (zz - z0) / max(z1 - z0, 1e-6)
        rr = r0 + (r1 - r0) * t - (bevel * .8 if i == 0 else 0.0)
        dd = depth * (.5 if i == 0 else 1.0)
        for j in range(m):
            q = rr + dd * sgn[j]
            V.append((c[0] + q * math.cos(ang[j]), c[1] + q * math.sin(ang[j]), zz)); U.append((t, j / m))
    for i in range(len(zs) - 1):
        for j in range(m):
            a, b = i * m + j, i * m + (j + 1) % m
            F.append([a, b, b + m, a + m])
    cb = len(V); V.append((c[0], c[1], z0)); U.append((0, 0))
    for j in range(m):
        F.append([cb, (j + 1) % m, j])
    if top:
        ct = len(V); V.append((c[0], c[1], z1)); U.append((1, 0)); o = (len(zs) - 1) * m
        for j in range(m):
            F.append([ct, o + j, o + (j + 1) % m])
    p = Part(name, np.array(V), F, skin=skin, bone=bone, uv=np.array(U, float), sharp=sharp)
    return p


def lathe_part(name, skin, prof, segs=28, c=(0, 0), slant=0.0, slant_dir=0.0, sy=1.0, bone='body', sharp=None, n_rows=None):
    """绕竖轴转出来的零件（灯头、瓶子、柱子、蜡烛、桅杆、木桶）：prof = [(高, 半径[, 斜]), …] 从下往上，
    两头半径写 0 就封成尖顶。n_rows 给了就按曲线圆滑加密。slant 让那一圈斜一点（第三个数是倍数，
    螺纹那样斜着的线），sy 前后压扁。网格是直接算的，圈圈的纹路干净清楚。返回 Part（uv = (高 0..1, 角度 0..1)）"""
    from .base import Part
    Pz = np.array([tuple(p) + (0.0,) * (3 - len(p)) for p in prof], float)
    if n_rows:
        Pz = catmull(Pz, n_rows)
    zs, rs, ss = Pz[:, 0], np.maximum(Pz[:, 1], 0), Pz[:, 2]
    ang = np.arange(segs) * (2 * math.pi / segs)
    zlo, zhi = zs.min(), zs.max()
    V, U, F, rows = [], [], [], []
    for zz, rr, sl in zip(zs, rs, ss):
        u = (zz - zlo) / max(zhi - zlo, 1e-6)
        if rr < 1e-5:                                           # 尖顶：一个点
            rows.append([len(V)]); V.append((c[0], c[1], zz)); U.append((u, 0))
            continue
        row = []
        for j, a in enumerate(ang):
            row.append(len(V))
            V.append((c[0] + rr * math.cos(a), c[1] + sy * rr * math.sin(a), zz + slant * sl * math.sin(a - slant_dir)))
            U.append((u, j / segs))
        rows.append(row)
    for A, B in zip(rows[:-1], rows[1:]):
        if len(A) == 1 and len(B) == 1:
            continue
        for j in range(segs):
            j1 = (j + 1) % segs
            if len(A) == 1:
                F.append([A[0], B[j1], B[j]])
            elif len(B) == 1:
                F.append([A[j], A[j1], B[0]])
            else:
                F.append([A[j], A[j1], B[j1], B[j]])
    if len(rows[0]) > 1:                                        # 底和顶没收口就补平盖
        cb = len(V); V.append((c[0], c[1], zs[0])); U.append((0, 0))
        for j in range(segs): F.append([cb, rows[0][(j + 1) % segs], rows[0][j]])
    if len(rows[-1]) > 1:
        ct = len(V); V.append((c[0], c[1], zs[-1])); U.append((1, 0))
        for j in range(segs): F.append([ct, rows[-1][j], rows[-1][(j + 1) % segs]])
    return Part(name, np.array(V), F, skin=skin, bone=bone, uv=np.array(U, float), sharp=sharp)


def curl_marks(col, items, w=0.006, turns=0.8, soft=0.002, face_min=0.35, prim=None, alpha=1.0):
    """身上画一个个小卷：items = [(位置, 外法线, 半径[, 起始角度])]，像羊毛、云朵上的卷线。
    卷从外往里收 turns 圈（0.5 是一个 C，1.2 是一个小漩涡）"""
    its = []
    for it in items:
        p, nrm, r = np.asarray(it[0], F32), unit(np.asarray(it[1], float)).astype(F32), float(it[2])
        a0 = math.radians(it[3]) if len(it) > 3 else 0.0
        up = np.array([0, 0, 1.0]) if abs(nrm[2]) < .9 else np.array([0, 1.0, 0])
        u = unit(np.cross(up, nrm)).astype(F32); v = np.cross(nrm, u).astype(F32)
        its.append((p, nrm, u, v, r, a0))
    tot = turns * 2 * math.pi

    def layer(ctx, cur):
        P = ctx.pos.astype(F32); N = ctx.nrm.astype(F32)
        sd = np.full(len(P), F32(9), F32)
        for p, nrm, u, v, r, a0 in its:
            q = P - p
            bm = (np.abs(q) < r * 1.6 + w).all(1)
            if not bm.any(): continue
            idx = np.where(bm)[0]
            qq = q[idx]; nn = N[idx]
            ok = (nn @ nrm) > face_min
            a = (np.arctan2(qq @ v, qq @ u) - F32(a0)) % F32(2 * math.pi)
            rho = np.hypot(qq @ u, qq @ v)
            best = np.full(len(idx), F32(9), F32)
            for k in range(int(math.ceil(turns)) + 1):
                t = (a + F32(2 * math.pi * k))
                inside = t <= F32(tot)
                rs = F32(r) * (F32(1) - F32(.62) * t / F32(max(tot, 1e-6)))
                d = np.abs(rho - rs)
                # 两头收细
                taper = np.sin(np.clip(t / F32(tot), 0, 1) * F32(math.pi)) ** F32(.5)
                d = d - F32(w) * (taper - F32(1))
                best = np.where(inside, np.minimum(best, d), best)
            best = np.where(ok, best, F32(9))
            sd[idx] = np.minimum(sd[idx], best - F32(w))
        m = aa_mask(sd, soft)
        return _apply(ctx, cur, col, m, prim=prim, alpha=alpha)
    return layer


def contour_lines(col, field, levels, w=0.005, soft=0.002, keep=None, prim=None, alpha=1.0):
    """field(P) → 一个数（最好是长度单位），在 levels 那几个值上画线；keep(P) → 0..1 哪里要画"""
    lv = np.asarray(levels, F32)

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        s = np.asarray(field(P), F32)
        d = np.min(np.abs(s[:, None] - lv[None, :]), 1) - F32(w)
        m = aa_mask(d, soft)
        if keep is not None: m = m * np.asarray(keep(P), F32)
        return _apply(ctx, cur, col, m, prim=prim, alpha=alpha)
    return layer


def angle_bands(col, n=16, duty=0.5, c=(0, 0), phase=0.0, soft=0.004, line=None, line_w=0.004, z=None, prim=None, alpha=1.0):
    """绕竖轴一条一条换颜色（n 条一圈，duty 是这一色占几成）；line 给颜色就在每条边上再描一道线；z=(下, 上) 只画这一段"""
    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        x = P[:, 0] - F32(c[0]); y = P[:, 1] - F32(c[1])
        rho = np.hypot(x, y)
        a = np.arctan2(y, x) * F32(n / (2 * math.pi)) + F32(phase)
        f = a - np.floor(a)
        arc = F32(2 * math.pi / n) * rho                               # 一条有多宽（长度）
        dist = (np.minimum(np.abs(f - F32(duty)), np.minimum(f, F32(1) - f))) * arc
        inside = f < F32(duty)
        sd = np.where(inside, -dist, dist)
        m = aa_mask(sd.astype(F32), soft)
        zm = 1.0 if z is None else smoothstep(F32(z[0]) - .005, F32(z[0]) + .005, P[:, 2]) * (1 - smoothstep(F32(z[1]) - .005, F32(z[1]) + .005, P[:, 2]))
        out = _apply(ctx, cur, col, m * zm, prim=prim, alpha=alpha)
        if line is not None:
            d2 = np.minimum(f, F32(1) - f) * arc - F32(line_w)
            out = _apply(ctx, out, line, aa_mask(d2.astype(F32), soft) * zm, prim=prim, alpha=alpha)
        return out
    return layer


def soft_glow(col, c, r, power=1.5, prim=None, alpha=1.0):
    """从 c 往外 r 远渐渐淡掉的一团亮色（灯泡芯、鬼火、宝石里的光）"""
    c3 = np.asarray(c, F32); r3 = np.asarray([r, r, r] if np.ndim(r) == 0 else r, F32)

    def layer(ctx, cur):
        q = (ctx.pos.astype(F32) - c3) / r3
        t = np.clip(F32(1) - np.sqrt((q * q).sum(1)), 0, 1) ** F32(power)
        return _apply(ctx, cur, col, t, prim=prim, alpha=alpha)
    return layer


def facing_in(col, c=(0, 0, .5), axis=None, soft=0.25, prim=None, alpha=1.0):
    """布、壳朝里的那一面换个颜色（斗篷里子、兜帽里面、杯子里面）：法线朝着 c 点（给 axis 就是朝着过 c 的那条轴）"""
    c3 = np.asarray(c, F32)
    ax = None if axis is None else unit(np.asarray(axis, float)).astype(F32)

    def layer(ctx, cur):
        q = c3 - ctx.pos.astype(F32)
        if ax is not None:
            q = q - (q @ ax)[:, None] * ax
        d = (unit(q).astype(F32) * ctx.nrm.astype(F32)).sum(1)
        m = smoothstep(F32(-soft * .5), F32(soft * .5), d)
        return _apply(ctx, cur, col, m, prim=prim, alpha=alpha)
    return layer


def wave_band(col, z0, h, amp=0.02, n=6, phase=0.0, c=(0, 0), line=None, line_w=0.004, soft=0.002, prim=None, alpha=1.0, amp2=0.0, n2=0, phase2=0.0, hub=0.0):
    """沿一圈波浪线往上 h 高的一条色带（斗篷下摆的里衬、裙边、奶油滴的边）；line 给颜色就在上沿描一道线"""
    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        zw = _wave(P, z0, amp, n, phase, c, amp2, n2, phase2, hub)
        sd = (P[:, 2] - (zw + F32(h))) * F32(.9)
        out = _apply(ctx, cur, col, aa_mask(sd, soft), prim=prim, alpha=alpha)
        if line is not None:
            out = _apply(ctx, out, line, aa_mask(np.abs(sd) - F32(line_w), soft), prim=prim, alpha=alpha)
        return out
    return layer


def near_shade(col, fn, reach=0.04, power=1.0, prim=None, alpha=1.0):
    """另一块东西（斗篷、帽子、壳）挨得近的地方压暗：fn 是那块的距离场（Clay.eval 就行），reach 以内渐渐变成 col。
    两块分开做的零件之间没有夹缝阴影，用它补上（兜帽在脸边上的影子、下摆在身子上的影子）"""
    def layer(ctx, cur):
        d = np.asarray(fn(ctx.pos.astype(F32)), F32)
        m = (F32(1) - smoothstep(F32(0), F32(reach), d)) ** F32(power)
        return _apply(ctx, cur, col, m, prim=prim, alpha=alpha)
    return layer


def edge_band(col, fn, w=0.008, soft=0.002, prim=None, alpha=1.0):
    """沿距离场 fn 的零线（|fn| < w 的地方）画一圈边，边缘清楚：兜帽口的浅色边、领口、杯沿"""
    def layer(ctx, cur):
        d = np.abs(np.asarray(fn(ctx.pos.astype(F32)), F32)) - F32(w)
        return _apply(ctx, cur, col, aa_mask(d, soft), prim=prim, alpha=alpha)
    return layer


def cloth_sheet(name, skin, grid, th=0.025, bone='body', w=None, out=(0.0, 0.0), round_rim=True, line=1.0, uv=None):
    """一片有厚度的布（斗篷、裙子、披风、帆）。grid = (行, 列, 3) 外面那层的点（行从上往下，列从左往右），
    th 是厚度（往里长）。外面、里面两层 + 四周一圈圆边，法线直接算，面是光的、波浪边清清楚楚（黏土做薄壳会皱、会碎）。
    out=(x, y)：法线朝离开这根竖轴的方向（斗篷、裙子）；out=None 就照网格的走向。
    w 可以是 fn(点) → {骨头: 权重}；不给就整块跟 bone。返回 Part（uv = (行 0..1, 列 0..1)，给 Skin 用）"""
    from .base import Part
    G = np.asarray(grid, float)
    nv, nu = G.shape[:2]
    # 外层法线：沿网格两个方向的差
    du = np.gradient(G, axis=1); dv = np.gradient(G, axis=0)
    N = unit(np.cross(du, dv))
    if out is not None:
        rad = G.copy(); rad[..., 0] -= out[0]; rad[..., 1] -= out[1]; rad[..., 2] = 0
        if (N * rad).sum() < 0:
            N = -N
    Gi = G - N * th
    idx_o = np.arange(nv * nu).reshape(nv, nu)
    idx_i = idx_o + nv * nu
    V = [G.reshape(-1, 3), Gi.reshape(-1, 3)]
    NN = [N.reshape(-1, 3), -N.reshape(-1, 3)]
    if uv is None:
        vv, uu = np.meshgrid(np.linspace(0, 1, nv), np.linspace(0, 1, nu), indexing='ij')
        UV = np.stack([vv, uu], -1).reshape(-1, 2)
    else:
        UV = np.asarray(uv, float).reshape(-1, 2)
    UVs = [UV, UV]
    F, want = [], []                                          # 每个面想要的朝向（拿来统一绕向）
    for i in range(nv - 1):
        for j in range(nu - 1):
            a, b, c, d = idx_o[i, j], idx_o[i, j + 1], idx_o[i + 1, j + 1], idx_o[i + 1, j]
            F.append([a, b, c, d]); want.append(N[i, j] + N[i + 1, j + 1])
            a, b, c, d = idx_i[i, j], idx_i[i, j + 1], idx_i[i + 1, j + 1], idx_i[i + 1, j]
            F.append([a, b, c, d]); want.append(-(N[i, j] + N[i + 1, j + 1]))
    # 四周一圈：顺着边走一圈（上边 → 右边 → 下边 → 左边）
    loop = [(0, j) for j in range(nu)] + [(i, nu - 1) for i in range(1, nv)] + \
           [(nv - 1, j) for j in range(nu - 2, -1, -1)] + [(i, 0) for i in range(nv - 2, 0, -1)]
    nxt = len(V[0]) * 2
    mids, edir = [], []
    for (i, j) in loop:
        e = np.zeros(3)
        if i == 0: e -= unit(dv[i, j])
        if i == nv - 1: e += unit(dv[i, j])
        if j == 0: e -= unit(du[i, j])
        if j == nu - 1: e += unit(du[i, j])
        e = e - (e @ N[i, j]) * N[i, j]
        e = unit(e)
        edir.append(e)
        mids.append((G[i, j] + Gi[i, j]) / 2 + e * th * (.45 if round_rim else 0.0))
    if round_rim:
        V.append(np.array(mids)); NN.append(np.array(edir)); UVs.append(np.array([UV[idx_o[i, j]] for i, j in loop]))
    L = len(loop)
    for k in range(L):
        (i0, j0), (i1, j1) = loop[k], loop[(k + 1) % L]
        o0, o1, n0, n1 = idx_o[i0, j0], idx_o[i1, j1], idx_i[i0, j0], idx_i[i1, j1]
        ew = edir[k] + edir[(k + 1) % L]
        if round_rim:
            m0, m1 = nxt + k, nxt + (k + 1) % L
            F.append([o0, o1, m1, m0]); want.append(ew + .5 * (N[i0, j0] + N[i1, j1]))
            F.append([m0, m1, n1, n0]); want.append(ew - .5 * (N[i0, j0] + N[i1, j1]))
        else:
            F.append([o0, o1, n1, n0]); want.append(ew)
    V = np.concatenate(V); NN = np.concatenate(NN); UV = np.concatenate(UVs)
    # 统一绕向：面的法线要和想要的朝向一致（从外面看逆时针）
    for f, wv in zip(F, want):
        p = V[f]
        fn_ = np.cross(p[1] - p[0], p[2] - p[0]) + np.cross(p[2] - p[0], p[3] - p[0])
        if fn_ @ wv < 0:
            f.reverse()
    part = Part(name, V, F, skin=skin, bone=bone, n=NN, uv=UV, line=line)
    if w is not None:
        part.w = w(V)
    return part


def drop_crumbs(part, min_tris=40):
    """删掉零件里没连上主体的小碎块（薄壳、切口边上常会剩几粒），面数少于 min_tris 的连通块都删。返回删了几块"""
    V = np.asarray(part.v, float)
    F = [list(f) for f in part.f]
    n = len(V)
    par = np.arange(n)

    def find(a):
        while par[a] != a:
            par[a] = par[par[a]]; a = par[a]
        return a

    def join(a, b):
        a, b = find(a), find(b)
        if a != b: par[b] = a
    for f in F:
        for q in f[1:]:
            join(f[0], q)
    key = np.round(V / 1e-5).astype(np.int64)                  # 位置重合的点（缝上的）也算连着
    _, inv = np.unique(key, axis=0, return_inverse=True)
    first = {}
    for i, k in enumerate(inv.ravel()):
        if k in first: join(first[k], i)
        else: first[k] = i
    root = np.array([find(i) for i in range(n)])
    cnt = {}
    for f in F:
        r = root[f[0]]; cnt[r] = cnt.get(r, 0) + len(f) - 2
    bad = {r for r, c in cnt.items() if c < min_tris}
    if not bad:
        return 0
    keepf = [f for f in F if root[f[0]] not in bad]
    used = np.zeros(n, bool)
    for f in keepf: used[f] = True
    remap = -np.ones(n, int); remap[used] = np.arange(used.sum())
    part.f = [[int(remap[q]) for q in f] for f in keepf]
    part.v = V[used]
    for attr in ('n', 'uv', 'prim', 'img_uv', '_ao'):
        a = getattr(part, attr, None)
        if a is not None and np.ndim(a) >= 1 and len(a) == n:
            setattr(part, attr, np.asarray(a)[used])
    for attr in ('glow', 'line'):
        a = getattr(part, attr, None)
        if a is not None and np.ndim(a) >= 1 and len(a) == n:
            setattr(part, attr, np.asarray(a)[used])
    if part.w:
        part.w = {b: np.asarray(a)[used] for b, a in part.w.items()}
    return len(bad)


def pin_bone(part, bone, fn):
    """fn(点) → 0..1：这么多成的权重改成整块跟 bone。脸那一片 pin 到 head，走路转身时眼睛嘴巴和底下的皮一起动，不会滑"""
    V = np.asarray(part.v, float)
    f = np.clip(np.asarray(fn(V), float), 0, 1)
    w = part.w if part.w else {part.bone or 'body': np.ones(len(V))}
    out = {b: np.asarray(a, float) * (1 - f) for b, a in w.items()}
    out[bone] = out.get(bone, np.zeros(len(V))) + f
    part.w = out
    return part
