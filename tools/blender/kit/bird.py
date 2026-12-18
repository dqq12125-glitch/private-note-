# 回声岛 · 鸟、会飞的、身上的配饰（试点二做的；老的 parts 里同名的简单版已经删了）
#
#   scallop(a, b, n, depth)                 剪影上一段边做成一排羽尖 / 扇贝（给 Puff 用）
#   bird_foot(at, ...)                      黏土鸟脚：一截腿 + 三个前趾（+ 后趾）+ 爪尖，圆润，踩平 z=0
#   beak(at, dir, ...)                      黏土鸟喙：上喙（能带钩）+ 下喙，两色
#   bird_wing(m, puff, ...) / add_lr(m, p)  两节的鸟翅膀（wing.L → wing.tipL），出招时折着张开，不像一整块桨
#   feather_fan(root, ...)                  一把尾羽扇：每根各自歪一点、前后错开、横着兜起来
#   gear(at, dir, size, ...)                立体齿轮：圆角的齿、中间凹进去一个深色的孔和小轴（扁的贴片齿轮见 bug.gear_puff）
#   band_on(body, pts, ...)                 贴着身子走的带子（挎包带、绑带）
#   bag(at, dir, size, ...)                 圆鼓鼓的挎包：包身 + 翻盖 + 扣子
#   lens_in(c, at, ...) + glasses(body, ...) 眼镜：镜片是脸上鼓起的一块（眼睛画在镜片上），镜框贴着镜片边
#   gem_plate(at, dir, outline, ...)        镶在身上的切面宝石片（胸口的水晶）
#   crystal(at, dir, h, r, ...)             单根棱柱水晶（尖顶、棱清楚）；埋在身上的尖顶宝石见 coil.point_gem
#   gradient_dark(col)                      上色层：朝下的面暗一点（金属框、小零件）
#   local_sdf(at, dir, up) / rbox_sdf       在任意朝向的小坐标系里写形状（给 Clay.sdf 用）
#   surface_at(target, at, direction)       从 at 沿 direction 往回打，找最外层表面上的点（方向别反了）
#   one_island(part)                        零件的贴图自己展开成一整块（导出装箱快；只给小零件用）
#   tex_dense(m, {零件名: 密度})            颜色平平的小零件在贴图上少占地方（发布版小几 KB）
#   走路时脚掌放平、倒下时道具缩没：见 motion.py（Mon(level_feet=…, faint_props='shrink')）
import math
import numpy as np
from .base import F32, Part, Skin, catmull, mix, rgb, smoothstep, unit, swap
from .clay import Clay, on_surface
from .paint import prim_color
from .parts import _crystal_prism, _sweep_rings, _wrap_part

__all__ = ['scallop', 'bird_foot', 'beak', 'gear', 'band_on', 'bag', 'glasses', 'lens_in', 'gem_plate', 'crystal',
           'local_sdf', 'rbox_sdf', 'surface_at', 'one_island', 'bird_wing', 'add_lr', 'swap_lr', 'feather_fan',
           'gradient_dark', 'tex_dense']


def surface_at(target, at, direction, lift=0.0):
    """从 at 往 direction 找最外层表面，返回 (点, 法线)；lift 往外抬一点"""
    p, n = on_surface(target, at, direction)
    if p is None:
        return np.asarray(at, float), unit(direction)
    n = unit(n)
    return np.asarray(p, float) + n * lift, n


def _frame(dir, up=(0, 0, 1)):
    """dir 当 z，返回 (x, y, z) 三个方向"""
    z = unit(np.asarray(dir, float))
    u = np.asarray(up, float)
    if abs(z @ unit(u)) > .97:
        u = np.array([0., -1., 0.]) if abs(z[1]) < .9 else np.array([1., 0., 0.])
    x = unit(np.cross(u, z))
    y = np.cross(z, x)
    return x, y, z


def local_sdf(at, dir, up=(0, 0, 1)):
    """返回把身上的点换到小坐标系 (x, y, z) 的函数：z 沿 dir，y 尽量朝 up"""
    o = np.asarray(at, F32)
    x, y, z = [a.astype(F32) for a in _frame(dir, up)]

    def to_local(P):
        q = P - o
        return q @ x, q @ y, q @ z
    return to_local


def rbox_sdf(x, y, z, r, rd):
    """圆角方块的距离（中心在原点，r 是半长宽高，rd 倒角）"""
    qx = np.abs(x) - (r[0] - rd); qy = np.abs(y) - (r[1] - rd); qz = np.abs(z) - (r[2] - rd)
    out = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2 + np.maximum(qz, 0) ** 2)
    return (out + np.minimum(np.maximum(np.maximum(qx, qy), qz), 0) - rd).astype(F32)


def _extrude(d2, z, h0, h1, rr):
    """平面上的形状 d2 在 z∈[h0, h1] 拉成厚片，边倒圆 rr"""
    a = d2 + rr
    b = np.abs(z - (h0 + h1) * .5) - (h1 - h0) * .5 + rr
    return (np.minimum(np.maximum(a, b), 0) + np.hypot(np.maximum(a, 0), np.maximum(b, 0)) - rr).astype(F32)


def _bbox_around(at, rad):
    a = np.asarray(at, float)
    return a - rad, a + rad


def scallop(a, b, n, depth, lean=0.0, tip='round', side=1, shoulder=.72):
    """从 a 走到 b 的一段边做成 n 个羽尖：返回剪影点（含 a、不含 b，接着写下一段）。
    depth 往外凸多少；lean 羽尖往 b 那头偏（0..0.4，像梳过的羽毛）；
    tip='round' 圆头扇贝、'point' 尖头羽毛；side=1 凸向前进方向的右手边，-1 左手边"""
    a = np.asarray(a, float); b = np.asarray(b, float)
    d = b - a
    t = unit(d)
    nv = side * np.array([t[1], -t[0]])
    out = []
    for i in range(n):
        p0 = a + d * (i / n)
        out.append((p0[0], p0[1], 1))                                   # 两根羽毛之间的缝：尖角
        for f, h in ((.22, shoulder), (.5 + lean, 1.0), (.82 + lean * .5, shoulder * .85)):
            if h == 1.0 and tip == 'point':
                p = a + d * ((i + f) / n) + nv * depth
                out.append((p[0], p[1], 1))
            else:
                p = a + d * ((i + min(f, .95)) / n) + nv * depth * h
                out.append((p[0], p[1]))
    return out


def bird_foot(at, size=.09, r=.02, leg=.07, leg_r=None, toes=3, spread=32., back=True, yaw=0.,
               claw=None, claw_len=.35, skin=None, col='#e8916f', claw_col='#3b2a24', bone='leg.L',
               tris=420, name='foot', knee=None, more=None, toe_bone=None, island=False):
    """一只鸟脚（黏土，圆润）：at 是脚跟落地的点；size 前趾长；r 趾粗；leg 露出来的一截腿高；
    yaw 整只脚往外转多少度（+ 往 +X 转）；claw 不为 None 时趾尖加爪（长 = size*claw_len）；
    knee 给一个点就让腿从那里下来（腿上半截藏在身子里）；more(c) 再往上加形状；
    toe_bone 给了就让脚趾跟这根骨头走（配 mon.opt['level_feet']，走路时脚掌平贴地面）"""
    at = np.asarray(at, float)
    tb = toe_bone or bone
    c = Clay(k=r * .9)
    lr = leg_r or r * 1.25
    top = np.asarray(knee, float) if knee is not None else at + (0, 0, leg + r)
    heel = at + (0, 0, r * 1.15)
    c.tube([top, (top + heel) * .5 + (0, -.004, 0), heel], r=[lr, lr * .92, lr * .95], bone=bone, name='leg')
    c.ell(heel + (0, -r * .2, -r * .1), (lr * 1.15, lr * 1.25, lr * .95), bone=tb, name='heel')
    claws = []
    n = int(toes)
    for i in range(n):
        f = 0 if n == 1 else (i / (n - 1)) * 2 - 1
        ang = math.radians(f * spread + yaw)
        L = size * (1 - .12 * f * f)
        d = np.array([math.sin(ang), -math.cos(ang), 0.])
        p1 = heel + d * L * .5 + (0, 0, r * .25)
        p2 = at + d * L + (0, 0, r * .85)
        c.tube([heel, p1, p2], r=[r * 1.05, r * .98, r * .8], bone=tb, name=f'toe{i}')
        if claw is not None:
            q = p2 + d * size * claw_len * .45 + (0, 0, -r * .2)
            e = p2 + d * size * claw_len + (0, 0, -r * .75)
            c.tube([p2 - d * r * .2, q, e], r=[r * .62, r * .42, r * .12], bone=tb, k=r * .25, name=f'claw{i}')
            claws.append(c.prim_id(f'claw{i}'))
    if back:
        ang = math.radians(yaw)
        d = np.array([-math.sin(ang), math.cos(ang), 0.])
        p2 = at + d * size * .45 + (0, 0, r * .8)
        c.tube([heel, p2], r=[r * .95, r * .72], bone=tb, name='toe_back')
        if claw is not None:
            e = p2 + d * size * claw_len * .7 + (0, 0, -r * .6)
            c.tube([p2, e], r=[r * .55, r * .12], bone=tb, k=r * .25, name='claw_back')
            claws.append(c.prim_id('claw_back'))
    if more: more(c)
    sk = skin or Skin(col)
    if claws:
        sk = Skin(sk.base, *sk.layers, prim_color(tuple(claws), claw if isinstance(claw, str) else claw_col), shade=sk.shade)
    p = c.build(name, sk, tris=tris, voxel=max(.0045, r * .28), face=False, sym=False)
    p.bone = bone
    if toe_bone is None:
        p.w = None
    return one_island(p, ang=55.) if island else p


def beak(at, dir=(0, -1, -.25), length=.08, w=.045, h=.04, hook=0., lower=.55, col='#f08a5d', lower_col=None,
          bone='head', tris=360, name='beak', k=.006, gape=0.):
    """鸟喙（黏土）：at 是喙根中心（放在脸表面略往里），dir 尖朝哪；w、h 喙根的半宽、半高；
    hook 0..1 上喙尖往下勾（猛禽）；lower 下喙长占几成（0 = 没有）；gape 张嘴（下喙往下转的弧度）"""
    at = np.asarray(at, float)
    d = unit(dir)
    side = unit(np.cross(d, (0, 0, 1)))
    dn = unit(np.cross(side, d))                       # 喙的「上」方向
    c = Clay(k=k)
    tipp = at + d * length - dn * h * hook * 1.1
    mid = at + d * length * .55 + dn * h * .12 * (1 - hook) - dn * h * hook * .05
    c.tube([at, mid, tipp], r=[h * .95, h * .62, h * .16 + .004], ry=[w, w * .62, w * .14 + .003], up=dn, bone=bone, name='upper')
    if hook > 0:
        c.ell(tipp - dn * h * .12 - d * h * .1, (w * .16 + .004, h * .26 + .004, h * .22 + .004), bone=bone, k=k, name='hook')
    if lower > 0:
        dl = unit(d * math.cos(gape) - dn * math.sin(gape))
        a2 = at - dn * h * .55
        c.tube([a2, a2 + dl * length * lower * .55 - dn * h * .05, a2 + dl * length * lower],
               r=[h * .5, h * .34, h * .12], ry=[w * .82, w * .55, w * .14], up=dn, bone=bone, k=k * .5, crease=.6, name='lower')
    lo = [c.prim_id('lower')] if lower > 0 else []
    sk = Skin(col, prim_color(tuple(lo), lower_col or mix(col, '#7a3a28', .25))) if lo else Skin(col)
    p = c.build(name, sk, tris=tris, voxel=max(.0035, min(w, h) * .14), face=False, sym=abs(d[0]) < 1e-6)
    p.bone, p.w = bone, None
    return p


def gear(at, dir, size=.08, teeth=8, thick=None, hole=.36, col='#d9a64a', dark='#5a4128', side=None,
          spin=0., bone='body', name='gear', sink=.35, up=(0, 0, 1), depth=.26, tooth=.42, line=.7, back=False, sharp=85., **_):
    """齿轮（网格，棱是硬的，一个齿 12 个三角形）：at 贴着的表面点，dir 朝外；size 直径；hole 中间的孔占半径几成（画上去的）；
    sink 厚度有几成埋进身体；depth 齿高占半径几成；tooth 齿顶宽占一格几成；back=True 背面也封上（贴在薄翅膀上时用）。
    导出时整个齿轮是一小块贴图（不碎成几十块，装箱快、不占地方）"""
    R = size * .5
    h = thick or size * .2
    rr = R * (1 - depth)
    rh = R * hole
    x_ax, y_ax, z_ax = _frame(dir, up)
    o = np.asarray(at, float) - z_ax * h * sink
    n = int(teeth)
    ph = math.radians(spin)
    ta, ba = math.pi / n * tooth, math.pi / n * (tooth + .32)
    ang, rad = [], []
    for i in range(n):
        a = 2 * math.pi * i / n + ph
        ang += [a - ba, a - ta, a + ta, a + ba]
        rad += [rr, R, R, rr]
    ang = np.array(ang); rad = np.array(rad)
    K = len(ang)
    # 侧面一圈 + 正面一把扇子；背面埋在身体里不做（back=True 才封）；中间的孔是画上去的。
    # 贴图坐标：每个齿各自按「离中心多远、离自己的齿中线转了多少」摆，所有齿叠在同一块扇形上（颜色只和半径、高低有关，叠着画也对），
    # 侧面往外摊开一圈，背面摆在旁边；整个齿轮在贴图上只占一个齿那么大
    V, UV, F = [[0, 0, h]], [(0., 0.)], []
    gap = R * .12
    if back:
        V.append([0, 0, 0]); UV.append((-gap, 0.))
    for k in range(n):
        a0 = 2 * math.pi * k / n + ph
        idx = [(4 * k + j) % K for j in range(5)]
        phi = ang[idx] - a0
        phi[4] = phi[4] if phi[4] > phi[3] else phi[4] + 2 * math.pi
        cs_, sn_ = np.cos(phi), np.sin(phi)
        xy = np.c_[np.cos(ang[idx]) * rad[idx], np.sin(ang[idx]) * rad[idx]]
        base = len(V)
        for j in range(5):                                      # 正面一圈
            V.append([xy[j, 0], xy[j, 1], h]); UV.append((rad[idx[j]] * cs_[j], rad[idx[j]] * sn_[j]))
        for j in range(5):                                      # 底下一圈（侧面往外摊）
            V.append([xy[j, 0], xy[j, 1], 0]); UV.append(((rad[idx[j]] + h) * cs_[j], (rad[idx[j]] + h) * sn_[j]))
        if back:
            for j in range(5):                                  # 背面一圈（摆在旁边，左右翻一下）
                V.append([xy[j, 0], xy[j, 1], 0]); UV.append((-gap - rad[idx[j]] * cs_[j], rad[idx[j]] * sn_[j]))
        fr, bt, bk = base, base + 5, base + 10
        for j in range(4):
            F += [[bt + j, bt + j + 1, fr + j + 1], [bt + j, fr + j + 1, fr + j], [0, fr + j, fr + j + 1]]
            if back:
                F += [[1, bk + j + 1, bk + j]]
    V = np.asarray(V, float); UV = np.asarray(UV, float)
    W = o + V[:, 0:1] * x_ax + V[:, 1:2] * y_ax + V[:, 2:3] * z_ax
    ink, cs, cd = rgb(dark), rgb(side or mix(col, '#6b4a26', .35)), rgb(col)
    zo = z_ax.astype(F32); oo = o.astype(F32)

    def paint(ctx, c0):
        q = ctx.pos.astype(F32) - oo
        z = q @ zo
        r = np.linalg.norm(q - np.outer(z, zo), axis=1)
        inside = (z > h * .9) & (r < rh)
        ring = (z > h * .9) & (r >= rh) & (r < rh * 1.18)
        sidep = z <= h * .9
        c = np.where(inside[:, None], ink[None, :], np.where(sidep[:, None], cs[None, :], cd[None, :]))
        c = np.where(ring[:, None], c * .82, c)
        return c.astype(F32)
    # 只有正面、背面和侧面之间的直角是硬棱；侧面一圈齿是圆滑过渡的（小东西看不出来，导出的点少三成）
    p = Part(name, W, F, skin=Skin(col, paint, shade=.6), bone=bone, sharp=sharp, keep=True, line=line)
    p.uv = np.zeros((len(W), 2))
    lo = UV.min(0); S = max(float((UV.max(0) - lo).max()), 1e-6)
    p.img = np.zeros((2, 2, 4), np.uint8)
    p.img_uv = (UV - lo) / S
    return p


def band_on(body, pts, w=.03, t=.012, lift=.002, n=48, skin=None, col='#8a6a4a', bone='body', bones=None,
            name='strap', sq=4.0, segs=12, caps=True):
    """沿身体表面走的扁带子：pts 是大概的路线（靠近表面就行，会吸到表面上）；w 宽，t 厚。
    bones 给一串骨头就沿长度分配（比如从身子绕到肩膀）"""
    clay = getattr(body, '_clay', body)
    C = catmull(np.asarray(pts, float), n).astype(F32)
    P, N = clay.project(C, steps=8, max_step=.06)
    P = P.astype(float); N = unit(N.astype(float))
    # 法线抹匀一点，带子不拧
    for _ in range(3):
        N[1:-1] = unit(N[:-2] + N[1:-1] * 2 + N[2:])
    Cn = P + N * (lift + t * .5)
    T = unit(np.gradient(Cn, axis=0))
    B = unit(np.cross(T, N))
    N2 = np.cross(B, T)
    th = np.linspace(0, 2 * math.pi, segs, endpoint=False)
    ct, st = np.cos(th), np.sin(th)
    p = 2.0 / sq
    ct = np.sign(ct) * np.abs(ct) ** p; st = np.sign(st) * np.abs(st) ** p
    rings = Cn[:, None, :] + B[:, None, :] * (ct * w * .5)[None, :, None] + N2[:, None, :] * (st * t * .5)[None, :, None]
    V, F, UV = _sweep_rings(rings, cap0=caps, cap1=caps)
    sk = skin or Skin(col)
    part = Part(name, V, F, skin=sk, bone=bone if not bones else bones[0], uv=UV)
    if bones and len(bones) > 1:
        from .parts import _chain_weights
        part.w = _chain_weights(np.asarray(UV)[:, 0], list(bones))
        part.bone = None
    return part


def bag(at, dir, size=(.10, .075, .04), flap=.62, col='#a48663', flap_col=None, buckle_col='#d9a64a',
         seam_col=None, up=(0, 0, 1), bone='body', tris=900, name='bag', round_=None, island=False, crease=.8):
    """圆鼓鼓的挎包：at 是包背面贴身的中心，dir 朝外；size = (半宽, 半高, 半厚)；
    flap 翻盖盖住包身上面几成；crease 翻盖、扣子的棱有多硬（小一点三角形和导出的点都少很多，远看差不多）；
    返回 Part（翻盖、扣子分颜色）"""
    W, H, D = size
    rd = round_ or min(W, H, D) * .55
    at = np.asarray(at, float)
    dn = unit(dir)
    to_l = local_sdf(at, dir, up)        # 局部：x 横、y 朝上、z 朝外

    def body_fn(P):
        x, y, z = to_l(P)
        # 前面鼓一点
        bulge = D * .25 * (1 - np.clip((x / W) ** 2, 0, 1)) * (1 - np.clip((y / H) ** 2, 0, 1))
        return rbox_sdf(x, y, z - D, (W, H, D + bulge * .0), rd) - bulge * .5

    fh = H * flap

    def flap_fn(P):
        x, y, z = to_l(P)
        yy = y - (H - fh)
        # 翻盖：贴在包前面和顶上的一片，下边圆
        d_front = rbox_sdf(x, yy, z - D * 2.02, (W * 1.04, fh, D * .16), D * .12)
        d_top = rbox_sdf(x, y - H * .98, z - D, (W * 1.04, D * .16, D * 1.02), D * .12)
        return np.minimum(d_front, d_top)

    def buckle_fn(P):
        x, y, z = to_l(P)
        return rbox_sdf(x, y - (H - fh * 2 + H * .02), z - D * 2.2, (W * .2, H * .13, D * .1), D * .07)

    c = Clay(k=.004)
    c.sdf(body_fn, _bbox_around(at + dn * D, max(W, H, D) * 1.6), bone=bone, name='body')
    c.sdf(flap_fn, _bbox_around(at + dn * D, max(W, H, D) * 1.8), bone=bone, k=.003, crease=crease, name='flap')
    c.sdf(buckle_fn, _bbox_around(at + dn * D * 2, max(W, H) * .6), bone=bone, k=.002, crease=crease, name='buckle')
    sk = Skin(col, prim_color(c.prim_id('flap'), flap_col or mix(col, '#ffffff', .12)),
              prim_color(c.prim_id('buckle'), buckle_col))
    p = c.build(name, sk, tris=tris, voxel=max(.003, min(W, H, D) * .07), face=False, sym=False)
    p.bone, p.w = bone, None
    return one_island(p, ang=55.) if island else p


def lens_in(c, at, r=.08, h=.012, dir=(0, -1, 0), bone='head', k=.006, crease=.35, name='lens'):
    """往身子的黏土 c 里加左右两块微微鼓起的镜片（写 +X 那块）：at 大概的镜片中心（在脸附近就行，会贴到表面上），
    dir 镜片朝哪；r 半径，h 鼓出来多高。镜片是脸的一部分，眼睛就画在镜片上，转头时不会和镜框错开。
    返回 (镜片中心, 朝向, 左右两块的编号)：中心和朝向给 glasses，编号给 prim_color 涂镜片的颜色"""
    p, sn = c.surface(np.asarray(at, float), unit(dir))
    if p is None:
        p, sn = np.asarray(at, float), unit(dir)
    n = unit(unit(np.asarray(dir, float)) * .5 + unit(sn) * .5)
    ctr = p + n * (h * .25)
    c.disc(tuple(ctr), r, h, round=h * .85, axis=tuple(n), bone=bone, k=k, crease=crease, both=True, name=f'{name}.L')
    return ctr, n, (c.prim_id(f'{name}.L'), c.prim_id(f'{name}.R'))


def glasses(body, ctr, n, r, tube=.012, h=.012, col='#d9a43c', dark=None, temple_to=None, bridge_up=.012,
             bone='head', tris=420, name='glasses'):
    """镜框（黏土圆管，圆润）：ctr、n 是 lens_in 返回的 +X 镜片中心和朝向，r 镜片半径；圆环正好箍在镜片边上，另一边自动翻；
    鼻梁拱在两片中间；temple_to 给 +X 镜腿往后贴到头侧的终点（会吸到头的表面上）"""
    ctr = np.asarray(ctr, float); n = unit(n)
    R = r + tube * .2
    c = Clay(k=tube * .5)
    cen = ctr + n * h * .35
    for s in (1, -1):
        cc = cen * np.array([s, 1, 1]); nn = n * np.array([s, 1, 1])
        c.torus(tuple(cc), R, tube, axis=tuple(nn), bone=bone, name=f'rim{s}')
    # 鼻梁：从两片镜框靠里的边拱过去
    inw = unit(np.array([-1., 0, 0]) - n * (-n[0]))
    a = cen + inw * R
    b = a * np.array([-1, 1, 1])
    mid = (a + b) * .5 + np.array([0, -tube * .6, bridge_up])
    c.tube([a, mid, b], r=tube * .8, bone=bone, name='bridge')
    if temple_to is not None:
        clay = getattr(body, '_clay', body)
        outw = unit(np.array([1., 0, 0]) - n * n[0])
        st = cen + outw * R
        e = np.asarray(temple_to, float)
        pts = np.array([st, st * .6 + e * .4, st * .25 + e * .75, e])
        P, N = clay.project(pts[1:].astype(F32), steps=6, max_step=.05)
        P = np.asarray(P, float) + unit(np.asarray(N, float)) * tube * 1.1
        path = [st] + [tuple(q) for q in P]
        c.tube(path, r=[tube * .8, tube * .75, tube * .7, tube * .65], bone=bone, both=True, name='temple.L')
    sk = Skin(col, gradient_dark(dark or mix(col, '#5a3a18', .45)))
    p = c.build(name, sk, tris=tris, voxel=max(.0028, tube * .3), face=False, sym=True)
    p.bone, p.w = bone, None
    return p


def gradient_dark(col, lo=-.75, hi=-.15, alpha=.5):
    """上色层：朝下的面暗一点（金属框、小零件更立体）"""
    def f(ctx, c0):
        if ctx.nrm is None:
            return c0
        t = (1 - smoothstep(lo, hi, ctx.nrm[:, 2].astype(float)))[:, None] * alpha
        return c0 * (1 - t) + rgb(col)[None, :] * t
    return f


def _facet_two(dark, light, dir=(-.45, -.6, .65), lo=-.25, hi=.85, alpha=1.0):
    """上色层：朝着光的面亮、背着光的面暗（切面宝石、水晶用；零件要 sharp 才分得出面）"""
    L = unit(dir)

    def f(ctx, col):
        t = smoothstep(lo, hi, ctx.nrm.astype(float) @ L)[:, None]
        c = rgb(dark)[None, :] * (1 - t) + rgb(light)[None, :] * t
        return col * (1 - alpha) + c * alpha
    return f


def gem_plate(at, dir, outline, height=.02, table=.5, up=(0, 0, 1), skin=None, col='#f1dfb4',
              dark='#b89a6a', light='#fffaf0', bone='body', name='gem', sink=.004, island=False):
    """镶在身上的切面宝石片：outline 是平面轮廓点 [(x, y), …]（逆时针，x 横 y 竖），中间凸起一块平台；
    table 平台大小占几成；height 凸多高。棱是硬的，按朝向分亮暗"""
    x_ax, y_ax, z_ax = _frame(dir, up)
    o = np.asarray(at, float) - z_ax * sink
    O = np.asarray(outline, float)
    k = len(O)
    c2 = O.mean(0)
    ring0 = np.c_[O, np.full(k, -height * .4)]
    ring1 = np.c_[O, np.full(k, height * .25)]
    ring2 = np.c_[c2 + (O - c2) * table, np.full(k, height)]
    Vl = np.vstack([ring0, ring1, ring2, [[c2[0], c2[1], height * 1.04]], [[c2[0], c2[1], -height * .4]]])
    F = []
    for i in range(k):
        j = (i + 1) % k
        F.append([i, j, k + j, k + i])
        F.append([k + i, k + j, 2 * k + j, 2 * k + i])
        F.append([2 * k + i, 2 * k + j, 3 * k])
        F.append([j, i, 3 * k + 1])
    # 保证面朝外（轮廓若是顺时针就整体翻）
    area = .5 * np.sum(O[:, 0] * np.roll(O[:, 1], -1) - np.roll(O[:, 0], -1) * O[:, 1])
    if area < 0: F = [f[::-1] for f in F]
    V = o + Vl[:, 0:1] * x_ax + Vl[:, 1:2] * y_ax + Vl[:, 2:3] * z_ax
    sk = skin or Skin(col, _facet_two(dark, light, alpha=.85))
    p = Part(name, V, F, skin=sk, bone=bone, sharp=18., keep=True)
    p.uv = np.zeros((len(V), 2))
    return one_island(p) if island else p


def crystal(at, dir, h=.12, r=.03, sides=6, tip=.32, spin=0., skin=None, col='#b9e6ff', dark=None, light='#f4fcff',
            bone='body', name='crystal', glow=0., island=False):
    """单根棱柱水晶：at 根，dir 朝哪长；h 高，r 粗；棱是硬的"""
    V, F, UV = _crystal_prism(h, r, sides=sides, tip_frac=tip)
    sk = skin or Skin(col, _facet_two(dark or mix(col, '#2a4a7a', .35), light, alpha=.7), shade=.6)
    p = _wrap_part(name, V, F, UV, sk, at=at, dir=dir, rot=(0, 0, spin), bone=bone, sharp=26., glow=glow)
    return one_island(p) if island and not glow else p


def _tri_list(f):
    T = []
    for q in (f.tolist() if isinstance(f, np.ndarray) else f):
        q = list(q)
        for i in range(1, len(q) - 1):
            T.append((q[0], q[i], q[i + 1]))
    return np.asarray(T, np.int64).reshape(-1, 3)


def one_island(p, gap=.004, ang=40.):
    """把零件的贴图自己展开：按朝向把面分成几小块，各自压平、排成一整块，作为一个整体交给导出，导出不再把它切成几十个碎岛
    （碎岛多了装箱很慢）。颜色照常由 skin 按位置画。做法：把零件当成「贴花」，贴花图是全透明的 2×2，坐标就是这里排好的位置。
    代价：导出给贴花至少 1.8 倍的贴图密度，再加上拼块的空隙，同样大小要占大约 5 倍的贴图，只给很小的零件用"""
    V = np.asarray(p.v, float)
    T = _tri_list(p.f)
    m = len(T)
    if m == 0:
        return p
    cr = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    A = .5 * np.linalg.norm(cr, axis=1)
    N = cr / np.maximum(2 * A, 1e-12)[:, None]
    # 共边的三角是邻居
    em = {}
    for t in range(m):
        a, b, c = T[t]
        for u, v in ((a, b), (b, c), (c, a)):
            em.setdefault((min(u, v), max(u, v)), []).append(t)
    adj = [[] for _ in range(m)]
    for ts in em.values():
        for i in ts:
            for j in ts:
                if i != j:
                    adj[i].append(j)
    # 朝向差不多的连成一块
    ch = np.full(m, -1)
    cos_t = math.cos(math.radians(ang))
    charts = []
    for s0 in np.argsort(-A):
        if ch[s0] >= 0:
            continue
        cid = len(charts); ch[s0] = cid; n0 = N[s0]; mem = [s0]; st = [s0]
        while st:
            t = st.pop()
            for nb in adj[t]:
                if ch[nb] < 0 and N[nb] @ n0 > cos_t:
                    ch[nb] = cid; mem.append(nb); st.append(nb)
        charts.append(mem)
    # 每块压平到自己的平面
    rects = []
    for cid, mem in enumerate(charts):
        nn = (N[mem] * A[mem, None]).sum(0)
        if np.linalg.norm(nn) < 1e-9:
            nn = np.array([0., 0., 1.])
        nn = unit(nn)
        ax = np.array([1., 0, 0]) if abs(nn[0]) < .9 else np.array([0, 1., 0])
        bu = unit(np.cross(nn, ax)); bv = np.cross(nn, bu)
        vids = sorted(set(T[mem].ravel().tolist()))
        L = np.c_[V[vids] @ bu, V[vids] @ bv]
        lo = L.min(0); sz = L.max(0) - lo
        rects.append((cid, sz[0], sz[1], lo, dict(zip(vids, map(tuple, L)))))
    # 一排一排摆（按高矮）
    total = sum((w + gap) * (h + gap) for _, w, h, _, _ in rects)
    Wd = max(math.sqrt(total) * 1.15, max(w for _, w, _, _, _ in rects) + gap)
    x = y = rowh = 0.
    place = {}
    for cid, w, h, lo, _ in sorted(rects, key=lambda r: -r[2]):
        if x + w > Wd and x > 0:
            x = 0.; y += rowh + gap; rowh = 0.
        place[cid] = (x - lo[0], y - lo[1])
        x += w + gap; rowh = max(rowh, h)
    S = max(Wd, y + rowh, 1e-6)
    key, src, uv = {}, [], []
    for cid, w, h, lo, loc in rects:
        ox, oy = place[cid]
        for vi, (u, v) in loc.items():
            key[(vi, cid)] = len(src); src.append(vi); uv.append(((u + ox) / S, (v + oy) / S))
    F2 = np.array([[key[(T[t, k], ch[t])] for k in range(3)] for t in range(m)], np.int64)
    src = np.asarray(src)
    p.v = V[src]
    p.f = F2
    if p.n is not None:
        p.n = np.asarray(p.n)[src]
    if p.uv is not None:
        p.uv = np.asarray(p.uv)[src]
    if p.prim is not None:
        p.prim = np.asarray(p.prim)[src]
    if p.w:
        p.w = {b: np.asarray(a)[src] for b, a in p.w.items()}
    p.img = np.zeros((2, 2, 4), np.uint8)
    p.img_uv = np.clip(np.asarray(uv, float), 0, 1)
    return p


def swap_lr(s):
    """骨头 / 零件名换边：.L ↔ .R，另外认翅膀外节 wing.tipL ↔ wing.tipR"""
    if s and s.endswith('tipL'):
        return s[:-1] + 'R'
    if s and s.endswith('tipR'):
        return s[:-1] + 'L'
    return swap(s)


def add_lr(m, p):
    """左右各加一块（写 +X 那块）：和 m.add(p, both=True) 一样，但骨头名 wing.tipL 也会换成 wing.tipR"""
    q = p.mirrored(name=swap_lr(p.name))
    q.bone = swap_lr(p.bone)
    if p.w:
        q.w = {swap_lr(b): np.asarray(a).copy() for b, a in p.w.items()}
    m.parts.append(p)
    m.parts.append(q)
    return p


def bird_wing(m, w, skin, wrist=.5, soft=.16, parent='body', tris=260, name='wing', root_xy=None, wrist_xy=None,
              tip_xy=None):
    """两节的鸟翅膀：w 是 +X 翅膀的 Puff（根在肩、尖往后下）。建骨头 wing.L（肩 → 腕）、wing.tipL（腕 → 翅尖）
    和另一边；零件沿长度在 wrist（0..1）附近平滑分给两根骨头，长飞羽跟外节走：出招、挨打、高兴时翅膀是折着张开的，
    不会像一整块桨那样甩出去。左右都加好，返回 +X 那块"""
    L = w.len
    r0 = np.array(w.at(*(root_xy or (0., 0.))))
    wr = np.array(w.at(*(wrist_xy or (0., L * wrist))))
    tp = np.array(w.at(*(tip_xy or (0., L))))
    m.bone('wing.L', parent, r0, wr, both=True)
    m.bone('wing.tipL', 'wing.L', wr, tp)
    m.bone('wing.tipR', 'wing.R', wr * (-1, 1, 1), tp * (-1, 1, 1))
    p = w.part(f'{name}.L', skin, bone='wing.L', tris=tris)
    _, y, _ = w.local(p.v)
    f = smoothstep(wrist - soft, wrist + soft, np.asarray(y) / max(L, 1e-6))
    p.w = {'wing.L': (1 - f).astype(F32), 'wing.tipL': f.astype(F32)}
    add_lr(m, p)
    return p


def feather_fan(root, n=7, spread=90., length=.42, width=.06, aim=(0, .6, 1), face=(0, 1, -.3), shrink=.25,
                 stagger=.016, twist=14., cup=-.012, bend=-10., thick=.03, rim=.01, bone='tail1', skin=None, tris=110,
                 name='fan', outline=None, spread_root=.02):
    """一把尾羽扇（Puff 片）：n 根羽毛从 root 张成 spread 度的扇面；aim 是正中那根的方向，face 是扇面朝哪（从背后看到的那面）。
    相邻两根一前一后错开 stagger，各自绕杆转一点（越靠边转得越多，像捏在手里的一把牌），横着兜 cup，
    侧面看不是一张平板；靠边的短 shrink 成；skin(i, puff, L) 给每根上色；返回零件列表"""
    from .puff import Puff
    A = unit(aim)
    Fc = np.asarray(face, float); Fc = unit(Fc - A * (A @ Fc))
    S = np.cross(A, Fc)
    out = []
    for i in range(n):
        t = 0. if n == 1 else i / (n - 1) * 2 - 1
        a = math.radians(t * spread / 2)
        d = unit(A * math.cos(a) + S * math.sin(a))
        L = length * (1 - shrink * abs(t) ** 1.5)
        side = unit(np.cross(d, Fc))
        tw = math.radians(twist * t)
        fi = unit(Fc * math.cos(tw) + side * math.sin(tw))
        off = Fc * stagger * (1 if i % 2 else -1) + side * 0 + d * spread_root
        ol = outline(L) if outline else [(.008, 0), (width * .75, L * .18), (width, L * .55), (width * .72, L * .84), (0, L, 1)]
        pf = Puff(ol, sym=True, at=tuple(np.asarray(root, float) + off), dir=tuple(d), face=tuple(fi), thick=thick, rim=rim,
                  cup=cup, bend=bend)
        sk = skin(i, pf, L) if callable(skin) else (skin or Skin('#cccccc'))
        out.append(pf.part(f'{name}{i}', sk, bone=bone, tris=tris))
    return out


def tex_dense(m, table):
    """按零件名给贴图密度 dense（默认 1）：颜色平平的小零件（包、脚、带子）给 0.5～0.7，
    在贴图上占的地方小、碎块也小，发布版的贴图能小好几 KB，省下的地方留给身子。
    名字后面带 * 是按前缀配（'crest*' 管 crest0、crest1…），左右两只（.L/.R、.fl/.fr…）都算。
    贴花零件（眼睛、one_island 过的）导出那边至少 1.8，这里不管"""
    for p in m.parts:
        if p.img is not None:
            continue
        for k, d in table.items():
            if p.name == k or swap(p.name) == k or (k.endswith('*') and p.name.startswith(k[:-1])):
                p.dense = float(d)
                break
    return m
