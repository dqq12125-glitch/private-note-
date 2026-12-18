# 回声岛 · 石头、尖晶、硬零件、铁皮（石头巨人、水晶怪、机器人；试点四做的）
#
#   rock(c, at, size, rot=…, chip=.22, puff=.35, seed=1)    往黏土里加一块凿出棱的石头（圆角方块切掉角和棱，棱是圆的）
#   shard(c, at, dir, h, r, sides=5, tip=.4, lean=…)          往黏土里加一根尖晶 / 石刺（多棱柱 + 尖顶，table>0 是平顶宝石）
#   rock_part(name, at, size, …) / shard_part(name, [shard 参数, …], …)   直接做成一块零件（整块跟一根骨头）
#   seams(clay, names, col, w)                                Skin 的层：几块石头挤在一起的地方画一道墨线（板缝）
#   rigid(part, bone)                                         整块零件只跟一根骨头
#   scatter(clay, n, r, seed, keep=…)                         在表面上撒斑点（给 spots 用）；off_patch(poly) 避开正面色块
#   spot_groups(clay, [(方向, 个数, 张角, (r小, r大)), …])      斑点一堆一堆地撒（有大有小、不对称），像原画随手点的
#   facet_tone(hi, lo, light)                                 Skin 的层：棱面按朝向分亮 / 中 / 暗三块（石头、宝石都用这一个）
#   dots(col, n, r, seed, toward)                             Skin 的层：在零件自己的表面上随手撒几个圆斑
#   dense_poly(pts)                                           直边多边形补密点（给 face_draw 的 'fill' 用，免得直边鼓成圆）
#   surf_frame(clay, at, dir, sink)                           表面上的一点 + 贴着表面的旋转（往身上贴石板用）
# 直接算的硬零件（不走体素：面平、棱清楚、点少、文件小）：
#   hard_part(name, [点, …], skin, bone)                      几块凸的东西各自求凸包，并成一个零件
#   flat_part(name, solids, col, …)                          和 hard_part 一样，但每一面整块涂亮 / 中 / 暗（颜色放在一张小色板图上，
#                                                             整个零件只占图集里一小块；零件多的时候导出快很多，贴图也小）
#   rock_pts / stone_pts / slab_pts / prism_pts / disc_pts / cone_pts   凿石块、切角方石、贴身石板、尖晶、圆片螺栓、圆台圆锥的角点
#   hull(P) / hull_hit(P, at, dir)                           凸包；从里往外打一条线找凸包表面上的点和法线（放嵌石用）
#   metal_sheen(hi, lo, light)                                Skin 的层：铁皮朝光的一小块很亮、背光压暗（不像黏土）
#   凶眼、白眼珠：见 eyes.py；脚不踩进地里、举手往两边张、平着出拳：见 motion.py
import math
import numpy as np
from .base import F32, mix, rgb, unit
from .clay import Clay, _rot_mat
from .paint import aa_mask

__all__ = ['rock', 'shard', 'rock_part', 'shard_part', 'seams', 'rigid', 'frame_of', 'scatter', 'off_patch',
           'facet_tone', 'dots', 'dense_poly', 'surf_frame', 'hull', 'hull_hit', 'hard_part', 'flat_part',
           'stone_pts', 'rock_pts', 'slab_pts', 'prism_pts', 'disc_pts', 'cone_pts', 'metal_sheen', 'spot_groups']


def _smax(a, b, k):
    """圆滑的取大（两块相交，棱是圆的）"""
    if k <= 1e-6:
        return np.maximum(a, b)
    h = np.clip(.5 - .5 * (b - a) / k, 0, 1)
    return (b * (1 - h) + a * h + k * h * (1 - h)).astype(F32)


def frame_of(dir, roll=0., up=(0, 0, 1)):
    """局部 +Z 对准 dir 的旋转矩阵（列 = 局部轴在身上的方向），roll 是绕 dir 转多少度"""
    z = unit(np.asarray(dir, float))
    u = np.asarray(up, float)
    if abs(z @ unit(u)) > .95: u = np.array([0., -1., 0.])
    x = unit(np.cross(u, z)); y = np.cross(z, x)
    a = math.radians(roll); ca, sa = math.cos(a), math.sin(a)
    return np.stack([x * ca + y * sa, -x * sa + y * ca, z], 1).astype(F32)


_CORNER = [(sx, sy, sz) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]


_EDGE = ([(0, sy, sz) for sy in (-1, 1) for sz in (-1, 1)] + [(sx, 0, sz) for sx in (-1, 1) for sz in (-1, 1)] +
         [(sx, sy, 0) for sx in (-1, 1) for sy in (-1, 1)])


_FACE = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]


def _rock_fn(at, size, rot, chip, puff, tilt, bevel, seed, corner, edge, round_, flat):
    c = np.asarray(at, F32)
    r = np.asarray(size, F32)
    R = _rot_mat(rot) if np.ndim(rot) == 1 or np.shape(rot) != (3, 3) else np.asarray(rot, F32)
    rng = np.random.default_rng(int(seed))
    ea = math.sqrt(3) - float(puff) * (math.sqrt(3) - 1.06)            # 鼓多少：1.73 = 不鼓，1.06 = 快成蛋了
    re = r * F32(ea)
    planes = []

    def support(n):
        return min(float(np.sum(np.abs(r * n))), float(np.linalg.norm(re * n)))
    for set_, amt in ((_CORNER, corner), (_EDGE, edge)):
        for s in set_:
            if amt <= 0: continue
            n = unit(np.asarray(s, float) / np.maximum(r, 1e-3) * float(np.min(r)) + rng.normal(0, .18, 3))
            f = float(chip) * float(amt) * rng.uniform(.45, 1.35)
            planes.append((n.astype(F32), F32(support(n) * (1 - f))))
    for s in _FACE:                                                     # 六个大面各歪一点，不像机器做的方块
        if s[2] == -1 and flat: continue
        n = unit(np.asarray(s, float) + rng.normal(0, float(tilt), 3))
        planes.append((n.astype(F32), F32(support(n) * (1 - abs(rng.normal(0, .025))))))
    rd = F32(min(float(round_), float(r.min()) * .9))
    rr = r - rd
    inv2 = F32(1) / (re * re)

    def fn(P):
        q = (np.asarray(P, F32) - c) @ R
        a = np.abs(q) - rr
        d = np.sqrt(np.sum(np.maximum(a, 0) ** 2, -1)) + np.minimum(np.max(a, -1), 0) - rd
        k0 = np.sqrt(np.sum((q / re) ** 2, -1)); k1 = np.sqrt(np.sum((q * inv2) ** 2, -1))
        e = np.where(k0 > 1e-6, k0 * (k0 - 1) / np.maximum(k1, 1e-9), -re.min())
        d = _smax(d, e.astype(F32), bevel)
        for n, o in planes:
            d = _smax(d, q @ n - o, bevel)
        if flat:                                                        # 底面切平（脚掌、坐着的石头）
            d = _smax(d, -q[..., 2] - r[2] * F32(flat), bevel * .5)
        return d.astype(F32)
    ext = (np.abs(R) @ r).astype(F32) + F32(.01)
    return fn, (c - ext, c + ext)


def rock(c, at, size, rot=(0, 0, 0), chip=.22, puff=.35, tilt=.10, bevel=.012, seed=1, corner=1., edge=.7,
         round=.006, flat=0., bone='body', bones=None, k=None, crease=0., op='add', both=False, name=None):
    """凿出来的石块：圆角方块（半长宽高 size，旋转 rot）先鼓一点（puff），再切掉八个角、十二条棱（chip 切多深），
    大面各歪一点（tilt）；bevel 是棱的圆角。seed 换一个就是另一块石头。flat=.9 把底切平。"""
    fn, bb = _rock_fn(at, size, rot, chip, puff, tilt, bevel, seed, corner, edge, round, flat)
    return c.sdf(fn, bb, bone=bone, bones=bones, k=k, crease=crease, op=op, both=both, name=name)


def _shard_fn(at, dir, h, r, sides, tip, lean, taper, bury, bevel, seed, roll, table, jit):
    c = np.asarray(at, F32)
    R = frame_of(dir, roll)
    rx, ry = (float(r), float(r)) if np.ndim(r) == 0 else (float(r[0]), float(r[1]))
    rng = np.random.default_rng(int(seed))
    hb = float(h) * (1 - float(tip))                                    # 柱身多高，往上是尖顶
    a0 = rng.uniform(0, 2 * math.pi / sides)
    ang = a0 + 2 * math.pi * np.arange(sides) / sides + rng.uniform(-.25, .25, sides) * (2 * math.pi / sides) * jit
    ang = np.sort(ang)
    V = np.stack([rx * np.cos(ang), ry * np.sin(ang)], 1) * (1 + rng.uniform(-.12, .12, (sides, 1)) * jit)
    A = np.array([float(lean[0]), float(lean[1])]) * float(h) if np.ndim(lean) else np.zeros(2)
    planes = []
    for i in range(sides):
        p, q = V[i], V[(i + 1) % sides]
        e = q - p; n2 = unit(np.array([e[1], -e[0]]))
        o = float(n2 @ p)
        if o < 0: n2, o = -n2, -o
        t = o * float(taper) / max(hb, 1e-4)                            # 往上收一点
        s3 = math.sqrt(1 + t * t)
        planes.append((np.array([n2[0], n2[1], t]) / s3, o / s3))
        ot = o * (1 - float(taper))
        s = (ot - float(n2 @ A)) / max(float(h) - hb, 1e-4)             # 尖顶的斜面：过柱顶的边和尖
        s2 = math.sqrt(1 + s * s)
        planes.append((np.array([n2[0], n2[1], s]) / s2, (ot + s * hb) / s2))
    planes = [(n.astype(F32), F32(o)) for n, o in planes]
    top = F32(hb + (float(h) - hb) * (1 - float(table))) if table else None

    def fn(P):
        q = (np.asarray(P, F32) - c) @ R
        d = -q[..., 2] - F32(bury)
        for n, o in planes:
            d = _smax(d, q @ n - o, bevel)
        if top is not None:
            d = _smax(d, q[..., 2] - top, bevel)
        return d.astype(F32)
    ext = max(rx, ry) * 1.3 + float(h) * float(np.hypot(*A)) / max(float(h), 1e-4) + .01
    pts = np.array([[sx * ext, sy * ext, z] for sx in (-1, 1) for sy in (-1, 1) for z in (-float(bury) - .01, float(h) + .01)])
    W = c + pts @ R.T
    return fn, (W.min(0).astype(F32), W.max(0).astype(F32))


def shard(c, at, dir, h, r, sides=5, tip=.4, lean=(0, 0), taper=.12, bury=.03, bevel=.006, seed=1, roll=0., table=0.,
          jit=1., bone='body', bones=None, k=None, crease=0., op='add', both=False, name=None):
    """一根尖晶 / 石刺：sides 棱柱（半径 r 或 (rx, ry)），从 at 沿 dir 长 h，最上面 tip 那一截收成尖；
    lean=(x, y) 尖往旁边偏（按 h 的比例），taper 柱身往上收，bury 往根里埋多深，table>0 尖顶切平（宝石）"""
    fn, bb = _shard_fn(at, dir, h, r, sides, tip, lean, taper, bury, bevel, seed, roll, table, jit)
    return c.sdf(fn, bb, bone=bone, bones=bones, k=k, crease=crease, op=op, both=both, name=name)


def rigid(part, bone):
    """整块零件只跟一根骨头（石头、铁块不该弯）"""
    part.bone, part.w = bone, None
    return part


def rock_part(name, at, size, rot=(0, 0, 0), skin=None, bone='body', tris=200, voxel=None, line=1., **kw):
    """一块单独的石头零件（自己有描边，压在身子上像原画里一块一块的石板）"""
    c = Clay(k=0)
    rock(c, at, size, rot, bone=bone, name=name, **kw)
    vx = voxel or float(np.clip(min(size) / 6, .006, .012))          # 太细的格子减面减不下去，发布的文件会太大
    p = c.build(name, skin=skin, tris=tris, voxel=vx, face=False, sym=False, curv_w=.9, line=line)
    return rigid(p, bone)


def shard_part(name, items, skin=None, bone='body', tris=260, voxel=.007, k=0., line=1., glow=None, loose=False):
    """几根尖晶并成一簇做成一块零件：items = [dict(at=, dir=, h=, r=, …), …]（参数同 shard）"""
    c = Clay(k=k)
    for i, it in enumerate(items):
        shard(c, bone=bone, name=f'{name}{i}', **it)
    p = c.build(name, skin=skin, tris=tris, voxel=voxel, face=False, sym=False, curv_w=.9, line=line, glow=glow, loose=loose)
    return rigid(p, bone)


def seams(clay, names=None, col='#2a1c18', w=.0045, soft=.0018, alpha=1., gap=None):
    """几块形状挤在一起的地方画一道墨线（石板之间的缝）。names = 参与的形状名（None = 全部相加的形状）；
    w 是线宽的一半；gap 给了就只画「两块都贴着表面」的缝（不画融得很圆的地方）"""
    ids = [p.idx for p in clay.prims if p.op == 'add'] if names is None else [clay.prim_id(n) if isinstance(n, str) else int(n) for n in names]
    cc = rgb(col)

    def layer(ctx, cur):
        if len(ids) < 2: return cur                                     # 只有一块就没有缝
        P = ctx.pos.astype(F32)
        D = np.stack([clay.prims[i].eval_fn(P) for i in ids])
        D.sort(0)
        g = D[1] - D[0]
        m = aa_mask((g - F32(w)).astype(F32), soft)
        if gap is not None: m = m * (D[1] < F32(gap))
        return mix(cur, cc, (m * F32(alpha))[:, None])
    return layer


def scatter(clay, n, r=(.022, .045), seed=1, center=(0, 0, .5), keep=None, gap=.014, tries=40):
    """在黏土最外层表面上撒 n 个圆斑，返回 spots(pts=…) 用的 [(x, y, z, r), …]（点就在表面上，圆斑不会缩小）。
    方向从 center 往外随机；keep(pos, nrm) 返回 False 的位置不要（脸上、肚皮上）；gap 是两个斑之间最少留多宽"""
    rng = np.random.default_rng(int(seed))
    out = []
    c = np.asarray(center, float)
    for _ in range(int(n) * int(tries)):
        if len(out) >= n: break
        d = rng.normal(size=3); d /= np.linalg.norm(d) + 1e-9
        pos, nrm = clay.surface(c, d)
        if pos is None: continue
        pos = np.asarray(pos, float).reshape(3)
        if keep is not None and not keep(pos, np.asarray(nrm, float).reshape(3)): continue
        rad = float(rng.uniform(*r))
        if any(np.linalg.norm(pos - q[:3]) < rad + q[3] + gap for q in out): continue
        out.append(np.array([*pos, rad]))
    return [tuple(map(float, q)) for q in out]


def spot_groups(clay, groups, center=(0, 0, .5), seed=1, gap=.010, keep=None, tries=60):
    """斑点一堆一堆地撒：groups = [(方向, 个数, 张角度数, (最小半径, 最大半径)), …]，从 center 往「方向」附近
    张角以内随机找表面上的点；小的多、大的少（不是一样大一样匀的波点）。返回 spots(pts=…) 用的列表"""
    rng = np.random.default_rng(int(seed))
    out = []
    c = np.asarray(center, float)
    for d0, n, spread, (r0, r1) in groups:
        d0 = unit(np.asarray(d0, float))
        got = 0
        for _ in range(int(n) * tries):
            if got >= n: break
            v = unit(d0 + rng.normal(0, math.tan(math.radians(spread)) * .6, 3))
            if math.degrees(math.acos(float(np.clip(v @ d0, -1, 1)))) > spread: continue
            pos, nrm = clay.surface(c, v)
            if pos is None: continue
            pos = np.asarray(pos, float).reshape(3)
            if keep is not None and not keep(pos, np.asarray(nrm, float).reshape(3)): continue
            rad = float(r0 + (r1 - r0) * rng.uniform() ** 1.8)
            if any(np.linalg.norm(pos - q[:3]) < rad + q[3] + gap for q in out): continue
            out.append(np.array([*pos, rad])); got += 1
    return [tuple(map(float, q)) for q in out]


def off_patch(poly, margin=.025, y_max=.04, z_min=.10):
    """给 scatter 的 keep：正面投影落在 poly（和 patch 用的同一个多边形）里面的不要，脚底下的也不要"""
    from .paint import _sd_poly2d
    P = np.asarray(poly, F32)

    def keep(p, n):
        if p[2] < z_min: return False
        if p[1] > y_max: return True
        sd = float(_sd_poly2d(np.array([p[0]], F32), np.array([p[2]], F32), P)[0])
        return sd > margin
    return keep


def facet_tone(hi=None, lo=None, light=(-.45, -.55, .70), up=.30, down=-.15, amt=(.55, .45), soft=.05, prim=None):
    """石头、水晶的面按朝向分成亮、中、暗三块（原画里石头朝上的面亮、侧面暗，一块一块很清楚）。
    hi / lo 是亮面、暗面的颜色（不给就在原色上提亮 / 压暗）；light 是从哪边照过来；up / down 是分界"""
    L = unit(np.asarray(light, float)).astype(F32)

    def layer(ctx, col):
        t = ctx.nrm.astype(F32) @ L
        a = (np.clip((t - F32(up)) / F32(soft) + .5, 0, 1) * F32(amt[0]))[:, None]
        b = (np.clip((F32(down) - t) / F32(soft) + .5, 0, 1) * F32(amt[1]))[:, None]
        h = col * F32(.55) + F32(.45) if hi is None else rgb(hi)[None, :]
        l = col * F32(.62) if lo is None else rgb(lo)[None, :]
        out = col * (1 - a) + h * a
        out = out * (1 - b) + l * b
        if prim is not None and ctx.prim is not None:
            out = np.where(np.isin(ctx.prim, np.atleast_1d(prim))[:, None], out, col)
        return out.astype(F32)
    return layer


def dots(col, n=3, r=(.016, .030), seed=1, toward=None, min_dot=.25, gap=.012, soft=.003):
    """Skin 的层：在这块零件自己的表面上随手撒 n 个圆斑（石块、甲片上的小石斑，不用自己算坐标）。
    toward 给了就只撒在朝这个方向的面上（比如朝外、朝前）"""
    cc = rgb(col)

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        if len(P) == 0: return cur
        rng = np.random.default_rng(int(seed))
        ok = np.arange(len(P))
        if toward is not None and ctx.nrm is not None:
            t = unit(np.asarray(toward, float)).astype(F32)
            ok = ok[(ctx.nrm.astype(F32) @ t) > min_dot]
        if len(ok) == 0: return cur
        pick = []
        for i in rng.permutation(ok)[:400]:
            rad = float(rng.uniform(*r))
            if all(np.linalg.norm(P[i] - q[:3]) > rad + q[3] + gap for q in pick):
                pick.append(np.r_[P[i], rad])
            if len(pick) >= n: break
        out = cur
        for q in pick:
            d = np.linalg.norm(P - q[:3].astype(F32), axis=1)
            a = np.clip((q[3] - d) / max(soft, 1e-5) + .5, 0, 1)[:, None]
            out = out * (1 - a) + cc[None, :] * a
        return out.astype(F32)
    return layer


def dense_poly(pts, step=.006):
    """把多边形每条边按直线补上密点（face_draw 的 'fill' 会把点连成圆滑曲线，点少了直边会鼓出去）"""
    P = np.asarray(pts, float)
    out = []
    for i in range(len(P)):
        a, b = P[i], P[(i + 1) % len(P)]
        k = max(1, int(np.ceil(np.linalg.norm(b - a) / step)))
        out += [tuple(a + (b - a) * t / k) for t in range(k)]
    return out


def surf_frame(clay, at, dir=(0, -1, 0), sink=0., up=(0, 0, 1), roll=0.):
    """从 at 朝 dir 找到黏土表面的点和法线，返回 (位置, 旋转)：位置往里缩 sink，旋转的局部 +Z 是法线方向
    （rock / rock_part 的 rot 可以直接用它：size 写成 (宽, 高, 厚)，石板就服帖地贴在身上）"""
    p, n = clay.surface(at, dir)
    p = np.asarray(p, float).reshape(3); n = unit(np.asarray(n, float).reshape(3))
    return tuple(p - n * float(sink)), frame_of(n, roll, up)


def hull(P, tol=1e-6):
    """一小撮点（≤ 60 个）的凸包 → (点, 三角面)。同一平面上的点并成一个面再扇形切三角，共线的点去掉"""
    P = np.asarray(P, float)
    n = len(P)
    c = P.mean(0)
    s = float(np.ptp(P, 0).max()) or 1.
    eps = tol * s * 50
    planes = []
    for i in range(n - 2):
        A = P[i]
        for j in range(i + 1, n - 1):
            e1 = P[j] - A
            E2 = P[j + 1:] - A
            N = np.cross(e1, E2)
            L = np.linalg.norm(N, axis=1)
            ok = L > 1e-9 * s * s
            if not ok.any(): continue
            N = N[ok] / L[ok, None]
            o = N @ A
            flip = (N @ c) > o
            N[flip] *= -1; o[flip] *= -1
            D = P @ N.T - o                                         # (n, m) 每个点到每个面的距离
            good = D.max(0) <= eps
            for nn, oo in zip(N[good], o[good]):
                if not any(abs(nn @ q - 1) < 1e-6 and abs(oo - w) < eps for q, w in planes):
                    planes.append((nn, oo))
    faces = []
    used = set()
    for nn, oo in planes:
        idx = np.where(np.abs(P @ nn - oo) <= eps * 2)[0]
        if len(idx) < 3: continue
        u = unit(np.cross(nn, [0, 0, 1]) if abs(nn[2]) < .9 else np.cross(nn, [1, 0, 0])); v = np.cross(nn, u)
        Q = P[idx]; q0 = Q.mean(0)
        a = np.arctan2((Q - q0) @ v, (Q - q0) @ u)
        idx = idx[np.argsort(a)]
        keep = []                                                   # 去掉共线的点
        m = len(idx)
        for t in range(m):
            p0, p1, p2 = P[idx[t - 1]], P[idx[t]], P[idx[(t + 1) % m]]
            if np.linalg.norm(np.cross(p1 - p0, p2 - p1)) > 1e-7 * s * s: keep.append(idx[t])
        if len(keep) < 3: continue
        for t in range(1, len(keep) - 1):
            faces.append([keep[0], keep[t], keep[t + 1]])
        used.update(keep)
    used = sorted(used)
    remap = {o: i for i, o in enumerate(used)}
    return P[used], [[remap[a] for a in f] for f in faces]


def hull_hit(P, at, dir):
    """从 at（在这块石头里面）朝 dir 射出去，打到凸包表面的点和那一面的法线（往石头上镶东西用）"""
    V, F = hull(np.asarray(P, float))
    c = np.asarray(at, float); u = np.asarray(dir, float); u = u / np.linalg.norm(u)
    best, bn = 1e9, None
    for f in F:
        a, b, d = V[f[0]], V[f[1]], V[f[2]]
        n = np.cross(b - a, d - a); ln = np.linalg.norm(n)
        if ln < 1e-12: continue
        n = n / ln
        if np.dot(n, V.mean(0) - a) > 0: n = -n                  # 朝外
        dn = np.dot(n, u)
        if dn <= 1e-9: continue
        t = np.dot(n, a - c) / dn
        if 0 <= t < best: best, bn = t, n
    return c + u * best, bn


def _join(solids):
    V, F = [], []
    for P in solids:
        v, f = hull(P)
        F += [[a + len(V) for a in q] for q in f]
        V += list(v)
    return np.array(V), F


def hard_part(name, solids, skin=None, bone='body', sharp=20., line=1., glow=None, loose=False):
    """几块凸的硬东西（每块一撮点，自己求凸包）并成一个零件：面是平的（sharp 度以上的棱不圆）"""
    from .base import Part
    V, F = _join(solids)
    p = Part(name, V, F, skin=skin, bone=bone, sharp=sharp, keep=True, line=line, glow=glow, loose=loose)
    p.uv = np.zeros((len(V), 2))
    return p


def _flat_one(name, solids, col, hi, lo, light, up, down, amt, bone, glow, line, sharp, size, loose):
    from .base import Part, Skin
    V, F = _join(solids)
    F = np.asarray(F, int)
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    N = np.cross(b - a, c - a)
    A3 = np.linalg.norm(N, axis=1) * .5
    N = N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
    L = unit(np.asarray(light, float))
    t = N @ L
    cls = np.where(t > up, 2, np.where(t < down, 0, 1))          # 0 暗 1 中 2 亮
    c0 = rgb(col).astype(float)
    pal = [c0 * (1 - amt[1]) + rgb(lo if lo is not None else c0 * .62) * amt[1], c0,
           c0 * (1 - amt[0]) + rgb(hi if hi is not None else c0 * .55 + .45) * amt[0]]
    K = 3
    # 同一平面上的三角（凸包一个面扇形切出来的）共用一组点，不同面各自一组（每一面 UV 放进自己那一格的小圆里）
    key = np.c_[np.round(N * 300), np.round(np.sum(N * a, 1) * 600)].astype(np.int64)
    _, gid = np.unique(key, axis=0, return_inverse=True)
    gid = np.asarray(gid).reshape(-1)
    V2, UV2, F2, ang = [], [], np.zeros_like(F), []
    for g in range(gid.max() + 1):
        tri = np.where(gid == g)[0]
        vs = np.unique(F[tri].reshape(-1))
        n = N[tri[0]]
        R = frame_of(n)
        q = (V[vs] - V[vs].mean(0)) @ R[:, :2]
        th = np.arctan2(q[:, 1], q[:, 0])
        k = int(cls[tri[0]])
        remap = {}
        for v, a_ in zip(vs, th):
            remap[v] = len(V2)
            V2.append(V[v]); ang.append((k, a_))
        for ti in tri:
            F2[ti] = [remap[v] for v in F[ti]]
    ang = np.array(ang)
    ku, th = ang[:, 0], ang[:, 1]

    def uv_for(rho):
        return np.c_[(ku + .5 + rho * np.cos(th)) / K, .5 + rho * np.sin(th)]
    uv = uv_for(.40)
    u3 = uv[F2]
    ua = np.abs((u3[:, 1, 0] - u3[:, 0, 0]) * (u3[:, 2, 1] - u3[:, 0, 1]) - (u3[:, 2, 0] - u3[:, 0, 0]) * (u3[:, 1, 1] - u3[:, 0, 1])) * .5
    sc = math.sqrt(A3.sum() / max(ua.sum(), 1e-9)) * 1.8               # 导出时贴花岛的缩放（export.py 一样算）
    rho = .40 * min(1., sc / size)                                       # 岛大约 size 见方，太大就把小圆缩小
    uv = uv_for(rho)
    img = np.zeros((8, 8 * K, 4), np.uint8)
    for i in range(K):
        img[:, 8 * i:8 * i + 8, :3] = np.clip(np.round(pal[i] * 255), 0, 255).astype(np.uint8)
    img[..., 3] = 255
    p = Part(name, np.array(V2), F2.tolist(), skin=Skin(col), bone=bone, sharp=sharp, keep=True, line=line, glow=glow, loose=loose,
             img=img, img_uv=uv)
    p.uv = np.zeros((len(V2), 2))
    return p


def flat_part(name, solids, col, hi=None, lo=None, light=(-.40, -.55, .73), up=.40, down=-.05, amt=(.65, .85), bone='body', both=False,
              glow=None, line=1., sharp=20., size=.08, loose=False):
    """几块凸的硬东西并成一个零件，每一面按朝向整块涂亮 / 中 / 暗（和 facet_tone 一样的分法，但颜色在一张 24×8 的色板上）。
    整个零件在图集里只占约 size 见方一块，导出时不用给几百个小面一个个排 UV（hard_part 零件一多导出要几十秒）。
    both=True 返回 [+X 这边, -X 那边]（那边重新按光照分亮暗，不是照抄）"""
    from .base import swap
    out = [_flat_one(name, solids, col, hi, lo, light, up, down, amt, bone, glow, line, sharp, size, loose)]
    if both:
        sm = [np.asarray(P, float) * np.array([-1., 1., 1.]) for P in solids]
        out.append(_flat_one(swap(name), sm, col, hi, lo, light, up, down, amt, swap(bone), glow, line, sharp, size, loose))
    return out


def stone_pts(at, size, rot=(0, 0, 0), chip=.28, seed=1, jit=.06, bulge=0., flat=False, edges=0):
    """一块凿出来的石头的角点（给 hard_part）：方块（半长宽高 size）八个角各斜切一刀（chip = 切多深），
    点再抖一点（jit）；bulge>0 每个大面中间鼓出一个小尖（像凿过的面）；flat=True 底不切角（贴地、贴身的那面平）；
    edges = 再随机切掉几条棱"""
    rng = np.random.default_rng(int(seed))
    r = np.asarray(size, float)
    R = _rot_mat(rot) if np.ndim(rot) == 1 or np.shape(rot) != (3, 3) else np.asarray(rot, float)
    pts = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                C = np.array([sx, sy, sz], float) * r
                if flat and sz < 0:
                    pts.append(C); continue
                t = chip * rng.uniform(.55, 1.45, 3)
                for ax in range(3):
                    q = C.copy(); q[ax] -= np.sign(C[ax]) * t[ax] * r[ax] * 1.0
                    pts.append(q)
    E = [(a, b) for a in range(3) for b in range(3) if a < b]
    for _ in range(int(edges)):                                    # 切棱：沿一条棱把两头的角点往里收
        a, b = E[rng.integers(3)]
        sa, sb = rng.choice([-1, 1]), rng.choice([-1, 1])
        k = chip * rng.uniform(.5, 1.1)
        for q in pts:
            if np.sign(q[a]) == sa and np.sign(q[b]) == sb and abs(q[a]) > r[a] * .7 and abs(q[b]) > r[b] * .7:
                q[a] -= sa * k * r[a] * .6; q[b] -= sb * k * r[b] * .6
    P = np.array(pts)
    P += rng.normal(0, jit, P.shape) * r.min()
    if bulge > 0:
        for ax in range(3):
            for sg in (-1, 1):
                if flat and ax == 2 and sg < 0: continue
                q = np.zeros(3); q[ax] = sg * r[ax] * (1 + bulge)
                P = np.vstack([P, q + rng.normal(0, jit * .5, 3) * r.min()])
    return P @ R.T + np.asarray(at, float)


def rock_pts(at, size, rot=(0, 0, 0), n=16, box=2.6, seed=1, jit=.10, flat=False):
    """一块凿出来的石头的角点（给 hard_part）：在「方圆之间」的鼓面（box=2 是椭球、4 快成方块）上均匀撒 n 个点，
    求凸包后是十几到二十几个大小不一的平面，像一刀一刀凿出来的；flat=True 底面切平（脚掌、贴身的石板）"""
    rng = np.random.default_rng(int(seed))
    r = np.asarray(size, float)
    R = _rot_mat(rot) if np.ndim(rot) == 1 or np.shape(rot) != (3, 3) else np.asarray(rot, float)
    k = np.arange(n) + .5
    phi = np.arccos(1 - 2 * k / n)
    th = math.pi * (1 + 5 ** .5) * k + rng.uniform(0, 2 * math.pi)
    D = np.stack([np.cos(th) * np.sin(phi), np.sin(th) * np.sin(phi), np.cos(phi)], 1)
    D = D + rng.normal(0, .16, D.shape)
    D /= np.linalg.norm(D, axis=1, keepdims=True)
    rad = np.sum(np.abs(D / r) ** box, 1) ** (-1 / box)
    P = D * (rad * rng.uniform(1 - jit, 1 + jit * .4, n))[:, None]
    if flat:
        z0 = -r[2] * .78
        P[:, 2] = np.maximum(P[:, 2], z0)
        a = 2 * math.pi * np.arange(7) / 7 + rng.uniform(0, 1)
        q = np.stack([np.cos(a), np.sin(a), np.zeros(7)], 1)
        qr = np.sum(np.abs(q[:, :2] / r[:2]) ** box, 1) ** (-1 / box) * .86
        P = np.vstack([P, np.c_[q[:, 0] * qr, q[:, 1] * qr, np.full(7, z0)]])
    return P @ R.T + np.asarray(at, float)


def slab_pts(at, R, size, sides=6, curve=(.24, .36), bevel=.78, bury=.02, seed=1, jit=.16):
    """贴在圆身子上的一块多边形石板的角点（给 hard_part / flat_part）：R 的局部 +Z 是表面法线（surf_frame 给的），
    size = (半宽, 半高, 厚)；石板跟着身子弯（curve = 左右、上下的弯曲半径），边上斜切一刀（顶面缩到 bevel），中间微微鼓"""
    rng = np.random.default_rng(int(seed))
    rx, ry, h = map(float, size)
    a = rng.uniform(0, 2 * math.pi) + 2 * math.pi * np.arange(sides) / sides + rng.uniform(-.25, .25, sides) * jit * 2 * math.pi / sides
    k = 1 + rng.uniform(-1, 1, sides) * jit * .6
    x, y = rx * np.cos(a) * k, ry * np.sin(a) * k
    sag = lambda u, v: u * u / (2 * curve[0]) + v * v / (2 * curve[1])
    P = [np.c_[x, y, -sag(x, y) - bury], np.c_[x * .97, y * .97, h * .45 - sag(x, y)],
         np.c_[x * bevel, y * bevel, h - sag(x * bevel, y * bevel)], np.array([[0, 0, h * 1.12]])]
    return np.vstack(P) @ np.asarray(R, float).T + np.asarray(at, float)


def prism_pts(at, dir, h, r, sides=6, tip=.35, lean=(0, 0), taper=.1, bury=.03, roll=0., seed=1, jit=.12, table=0.):
    """一根尖晶 / 水晶 / 石刺的角点（给 hard_part）：sides 棱柱从 at 沿 dir 长 h，上面 tip 那一截收成尖；
    lean 尖往旁边偏（按 h 算），table>0 顶切平（宝石）。r 可以是 (rx, ry)"""
    rng = np.random.default_rng(int(seed))
    R = frame_of(dir, roll)
    rx, ry = (float(r), float(r)) if np.ndim(r) == 0 else (float(r[0]), float(r[1]))
    a = rng.uniform(0, 2 * math.pi) + 2 * math.pi * np.arange(sides) / sides + rng.uniform(-.2, .2, sides) * jit * 2 * math.pi / sides
    k = 1 + rng.uniform(-1, 1, sides) * jit
    ring = np.stack([rx * np.cos(a) * k, ry * np.sin(a) * k], 1)
    hb = h * (1 - tip)
    L = np.array([lean[0], lean[1]], float) * h
    pts = [np.r_[ring[i], -bury] for i in range(sides)]
    pts += [np.r_[ring[i] * (1 - taper) + L * (hb / h) * .5, hb] for i in range(sides)]
    if table > 0:
        pts += [np.r_[ring[i] * (1 - taper) * table + L, h] for i in range(sides)]
    else:
        pts.append(np.r_[L, h])
    return np.array(pts) @ R.T + np.asarray(at, float)


def disc_pts(at, axis, r, t, sides=10, bevel=.25, roll=0.):
    """圆片 / 螺栓头 / 圆柱段（给 hard_part，sharp 开大一点就是圆的）：半径 r、厚 t，bevel 倒角占几成"""
    R = frame_of(axis, roll)
    a = 2 * math.pi * np.arange(sides) / sides
    pts = []
    for z, rr in ((-t / 2, r * (1 - bevel)), (-t / 2 + t * bevel, r), (t / 2 - t * bevel, r), (t / 2, r * (1 - bevel))):
        pts += [(rr * math.cos(q), rr * math.sin(q), z) for q in a]
    return np.array(pts) @ R.T + np.asarray(at, float)


def cone_pts(a, b, ra, rb, sides=10, cap=0.):
    """从 a 到 b 的圆台 / 圆锥（rb=0 是尖）：给 hard_part；sharp 开 40 以上侧面就是圆的"""
    a = np.asarray(a, float); b = np.asarray(b, float)
    R = frame_of(b - a)
    h = float(np.linalg.norm(b - a))
    ang = 2 * math.pi * np.arange(sides) / sides
    pts = [(ra * math.cos(q), ra * math.sin(q), 0) for q in ang]
    if rb > 1e-5:
        pts += [(rb * math.cos(q), rb * math.sin(q), h) for q in ang]
        if cap: pts += [(rb * (1 - cap) * math.cos(q), rb * (1 - cap) * math.sin(q), h + rb * cap * .6) for q in ang]
    else:
        pts.append((0, 0, h))
    return np.array(pts) @ R.T + a


def metal_sheen(hi='#f4fbff', lo=None, light=(-.40, -.55, .73), spec=(.80, .93), amt=.85, dark=.35, rim=None, prim=None):
    """铁皮的亮：朝着光的一小块很亮（像反光）、背光的一面压暗一截，圆东西一看就是金属；
    spec = 高光从哪儿开始到哪儿最亮（法线和光的点积）；dark = 背面压暗多少；rim 给颜色就在边上加一圈冷光"""
    L = unit(np.asarray(light, float)).astype(F32)
    H = rgb(hi)

    def layer(ctx, col):
        t = ctx.nrm.astype(F32) @ L
        s = np.clip((t - F32(spec[0])) / F32(spec[1] - spec[0]), 0, 1)
        s = (s * s * (3 - 2 * s) * F32(amt))[:, None]
        d = (np.clip(-t, 0, 1) * F32(dark))[:, None]
        lo_c = col * F32(.55) if lo is None else np.broadcast_to(rgb(lo)[None, :], col.shape)
        out = col * (1 - d) + lo_c * d
        if rim is not None:
            v = np.clip(1 - np.abs(ctx.nrm[:, 1].astype(F32)) * 1.6, 0, 1) * np.clip(-ctx.nrm[:, 2].astype(F32) + .2, 0, 1)
            out = out + (rgb(rim)[None, :] - out) * (v * F32(.35))[:, None]
        out = out * (1 - s) + H[None, :] * s
        if prim is not None and ctx.prim is not None:
            out = np.where(np.isin(ctx.prim, np.atleast_1d(prim))[:, None], out, col)
        return out.astype(F32)
    return layer
