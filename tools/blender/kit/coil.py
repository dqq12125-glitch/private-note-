# 回声岛 · 蛇、龙、鱼：沿一条中线长出来的身子（试点三做的，别的怪兽也能用）
#
#   p = Path([(x, y, z, 粗), …])            一条圆滑的中线（蛇身、脖子、尾巴）；按弧长 0..1 取点、找最近点
#   p.tube(c, bones=p.split([...]))         沿中线往黏土里加一根管子，骨头按弧长分
#   p.chain(m, 'tail', f0, f1, n, parent)   沿中线建一串骨头
#   p.pegs(m, 'tail', f0, f1, n)           盘在地上的身子：每段竖一根骨头（走路起波纹，圈不散；动作见 motion.coil_anim）
#   tube_belly(色, p, dirs, width)          沿管子画一条肚皮（方向一路可变：脖子朝前、盘着的朝下），可带金边
#   tube_bands(色, p, at, dirs)             沿管子背上画横纹（两头收尖，像画里的条纹）
#   tube_crescents(色, p, at, dirs)         沿管子画两头尖的月牙纹（粗细、长短随机差一点）
#   point_gem(at, dir, size, 色)            埋在身上的尖顶宝石（六棱、棱是硬的）；r=.5/长宽比、top=.72、sides=5 就是细长水晶
#   crown_spikes(at, dir, r, n)             一圈带尖角的皇冠（正前面的尖最高，棱是硬的）
#   add_puff(c, puff, bone)                 把剪影厚片揉进黏土（一排背刺一起做成一块）
#   fan_spikes(c, p, fs, side, size)        沿中线背上插一排三角尖刺（龙背、尾巴）
#   surf_line(c, 中心, 点)                  把一串点投到黏土表面上（tiger_stripes 画曲面上的楔形纹用）
#   ridge(p, f, up, out)                   管子脊上的点和朝外方向（插水晶、背刺）
import math
import zlib
import numpy as np
from .base import F32, Part, Skin, catmull, mix, rgb, smoothstep, unit
from .paint import aa_mask

__all__ = ['Path', 'tube_belly', 'tube_bands', 'tube_crescents', 'point_gem', 'crown_spikes', 'add_puff',
           'fan_spikes', 'interp_keys', 'surf_line', 'ridge']


def interp_keys(keys, f):
    """按 0..1 的位置插值：keys = [(f, 值), …]，值可以是数或向量"""
    ks = sorted(keys, key=lambda k: k[0])
    fs = np.array([k[0] for k in ks], float)
    vs = np.array([np.atleast_1d(np.asarray(k[1], float)) for k in ks])
    f = np.atleast_1d(np.asarray(f, float))
    out = np.stack([np.interp(f, fs, vs[:, j]) for j in range(vs.shape[1])], -1)
    return out


class Path:
    """圆滑中线：点可带第 4 个数当粗细"""
    def __init__(self, pts, n=140):
        P = np.asarray(pts, float)
        C = catmull(P, n)
        self.C = C[:, :3]
        self.R = C[:, 3] if P.shape[1] > 3 else np.full(len(C), .05)
        seg = np.linalg.norm(np.diff(self.C, axis=0), axis=1)
        self.s = np.concatenate([[0.], np.cumsum(seg)])
        self.L = float(self.s[-1])
        self.f = self.s / self.L
        self.T = unit(np.gradient(self.C, axis=0))
        self._key = None

    def at(self, f):
        f = np.asarray(f, float)
        return np.stack([np.interp(f, self.f, self.C[:, j]) for j in range(3)], -1)

    def tan(self, f):
        f = np.asarray(f, float)
        return unit(np.stack([np.interp(f, self.f, self.T[:, j]) for j in range(3)], -1))

    def rad(self, f):
        return np.interp(np.asarray(f, float), self.f, self.R)

    def near(self, P):
        """每个点最近的中线位置：(弧长比例 f, 中心点, 切线, 离中心多远)"""
        P = np.asarray(P, F32)
        key = (P.shape, zlib.crc32(np.ascontiguousarray(P).tobytes()))   # 按内容认，别的数组碰巧同一个 id 也不会认错
        if self._key == key:
            return self._val
        A = self.C[:-1].astype(F32); E = (self.C[1:] - self.C[:-1]).astype(F32)
        E2 = np.maximum((E * E).sum(1), 1e-12)
        best = np.full(len(P), F32(1e9)); bi = np.zeros(len(P), np.int32); bt = np.zeros(len(P), F32)
        for i in range(len(A)):
            q = P - A[i]
            t = np.clip((q @ E[i]) / E2[i], 0, 1)
            d = ((q - t[:, None] * E[i]) ** 2).sum(1)
            c = d < best
            best = np.where(c, d, best); bi = np.where(c, i, bi); bt = np.where(c, t, bt)
        f = (self.f[bi] * (1 - bt) + self.f[bi + 1] * bt).astype(F32)
        cen = (A[bi] + bt[:, None] * E[bi]).astype(F32)
        T = unit(self.T[bi] * (1 - bt[:, None]) + self.T[bi + 1] * bt[:, None]).astype(F32)
        self._key, self._val = key, (f, cen, T, np.sqrt(best))
        return self._val

    def split(self, marks, m=40):
        """骨头按弧长分：marks = [(从哪起 f, 骨头名), …] → 给 Clay.tube(bones=…) 的名单"""
        ms = sorted(marks)
        out = []
        for j in range(m):
            u = (j + .5) / m
            name = ms[0][1]
            for f0, b in ms:
                if u >= f0: name = b
            out.append(name)
        return out

    def tube(self, c, f0=0., f1=1., bones=None, bone='body', n=None, name='tube', k=None, **kw):
        """沿中线 f0..f1 这一段往黏土 c 里加管子"""
        n = n or max(6, int((f1 - f0) * 24) + 1)
        fs = np.linspace(f0, f1, n)
        pts = [tuple(self.at(f)) for f in fs]
        c.tube(pts, r=list(self.rad(fs)), bone=bone, bones=bones, name=name, k=k, **kw)
        return c

    def chain(self, m, prefix, f0, f1, n, parent='body'):
        """沿中线建 n 根骨头（名字 prefix1…prefixN），返回名字列表"""
        fs = np.linspace(f0, f1, n + 1)
        P = self.at(fs)
        names = []
        par = parent
        for i in range(n):
            nm = f'{prefix}{i + 1}'
            m.bone(nm, par, P[i], P[i + 1])
            names.append(nm); par = nm
        return names

    def surf(self, f, dir, out=1.):
        """管子表面上朝 dir 那一边的点和朝向（插宝石、背刺用）：返回 (位置, 朝外方向)"""
        C = np.atleast_2d(self.at(f))[0]; T = np.atleast_2d(self.tan(f))[0]
        d = np.asarray(dir, float); n = unit(d - T * (d @ T))
        return C + n * float(np.atleast_1d(self.rad(f))[0]) * out, n

    def pegs(self, m, prefix, f0, f1, n, parent='body', up=(0, 0, 1), h=.12):
        """盘在地上的身子用：每段中间竖一根骨头（都挂在 parent 上，不连成串）。
        走路时尾巴骨绕竖轴转，竖着的骨头只让这一段原地扭一下，圈子起波纹但不会甩开。
        返回 (名字列表, 每根管的弧长起点)，起点给 split 用"""
        edges = np.linspace(f0, f1, n + 1)
        mids = (edges[:-1] + edges[1:]) / 2
        P = self.at(mids)
        u = np.asarray(up, float)
        names = []
        for i in range(n):
            nm = f'{prefix}{i + 1}'
            m.bone(nm, parent, P[i], P[i] + u * h)
            names.append(nm)
        return names, list(edges[:-1])


def _band_frame(ctx, path, dirs):
    """像素在管子上的位置：弧长、离肚皮方向的角度（0 = 正肚皮，π = 正背上）、在左边还是右边"""
    f, cen, T, dist = path.near(ctx.pos)
    r = ctx.pos.astype(F32) - cen
    r = r - T * (r * T).sum(1, keepdims=True)
    r = unit(r).astype(F32)
    b = interp_keys(dirs, f).astype(F32)
    b = unit(b - T * (b * T).sum(1, keepdims=True)).astype(F32)
    cosang = np.clip((r * b).sum(1), -1, 1)
    ang = np.arccos(cosang)
    side = np.sign((np.cross(b, r) * T).sum(1))
    return f, ang, side, dist


def tube_belly(col, path, dirs, width=70., edge=None, edge_w=.012, soft=.003, f0=0., f1=1., fade=.02,
               prim=None, reach=1.7, alpha=1.):
    """沿管子的一条肚皮：dirs = [(f, 肚皮朝向), …]；width 是从正肚皮往两边各多少度（可写 [(f, 度), …]）；
    edge 给颜色就在外沿描一道边（宽 edge_w 米）"""
    wk = width if isinstance(width, (list, tuple)) else [(0, width), (1, width)]

    def layer(ctx, cur):
        f, ang, side, dist = _band_frame(ctx, path, dirs)
        half = np.radians(interp_keys(wk, f)[:, 0]).astype(F32)
        rr = path.rad(f).astype(F32)
        sd = (ang - half) * rr                                  # 换成米，边缘抗锯齿才一样宽
        on = smoothstep(f0 - fade, f0 + fade, f) * (1 - smoothstep(f1 - fade, f1 + fade, f)) if (f0 > 0 or f1 < 1) else np.ones_like(f)
        on = on * (dist < rr * reach)
        if prim is not None and ctx.prim is not None:
            on = on * np.isin(ctx.prim, np.atleast_1d(prim))
        out = cur
        if edge is not None:
            m = aa_mask(sd - edge_w, soft) * on * alpha
            out = mix(out, edge, m[:, None])
        m = aa_mask(sd, soft) * on * alpha
        return mix(out, col, m[:, None]).astype(F32)
    return layer


def tube_bands(col, path, at, dirs, w=.026, reach=118., power=1.4, slant=0., bend=0., soft=.003, prim=None,
               only=None, both_sides=True, alpha=1.):
    """沿管子背上画横纹：at = 每道纹在哪（弧长比例 f，或 (f, 粗细倍数, 伸多远倍数)）；
    reach = 从正背上往两边伸多少度（再往下收尖）；slant 让纹往尾巴那边斜（米 / 弧度）；bend 让两头往前弯"""
    items = [(a, 1., 1.) if np.ndim(a) == 0 else (a[0], a[1], a[2] if len(a) > 2 else 1.) for a in at]

    def layer(ctx, cur):
        f, ang, side, dist = _band_frame(ctx, path, dirs)
        back = np.pi - ang                                       # 0 = 正背上
        s = f * path.L
        rr = path.rad(f).astype(F32)
        best = np.full(len(f), F32(1e3))
        for fk, wm, rm in items:
            rch = np.radians(reach * rm)
            t = np.clip(back / rch, 0, 1)
            hw = w * wm * np.maximum(1 - t ** power, 0) ** .7
            off = slant * back + bend * back * back
            d = np.abs(s - fk * path.L - off) - hw
            d = np.where(back < rch, d, 1e3)
            if only is not None:
                d = np.where(side * only >= 0, d, 1e3)
            best = np.minimum(best, d)
        m = aa_mask(best, soft) * (dist < rr * 1.7)
        if prim is not None and ctx.prim is not None:
            m = m * np.isin(ctx.prim, np.atleast_1d(prim))
        return mix(cur, col, (m * alpha)[:, None]).astype(F32)
    return layer


def _facet_light(hi, lo=None, light=(-.45, -.55, .7), amt=.85):
    """有棱的东西按朝向分亮面暗面（宝石、水晶、皇冠）"""
    L = unit(np.asarray(light, float)).astype(F32)

    def layer(ctx, cur):
        d = ctx.nrm.astype(F32) @ L
        out = mix(cur, hi, (smoothstep(.35, .75, d) * amt)[:, None])
        if lo is not None:
            out = mix(out, lo, (smoothstep(-.05, -.5, d) * amt)[:, None])
        return out.astype(F32)
    return layer


def point_gem(at, dir=(0, 0, 1), size=.08, col='#fed458', hi='#fff1a8', lo='#d99a2b', sides=6, r=.48, top=.55,
        roll=0., bone='body', name='gem', bury=.35, skin=None, squash=1.):
    """一颗带棱的宝石 / 水晶：六棱、尖顶（top 越小越尖），根部埋进身子 bury 那么多；棱是硬的"""
    h = float(size); rad = h * r
    a = np.radians(roll) + np.arange(sides) * 2 * np.pi / sides
    ring = lambda rr, z, tw=0.: np.stack([rr * np.cos(a + tw) * squash, rr * np.sin(a + tw), np.full(sides, z)], 1)
    V = np.vstack([ring(rad * .78, -h * bury), ring(rad, h * .22), ring(rad * .92, h * top), [[0, 0, h]], [[0, 0, -h * bury]]])
    F = []
    tip, bot = 3 * sides, 3 * sides + 1
    for i in range(sides):
        j = (i + 1) % sides
        F += [[i, j, sides + j, sides + i], [sides + i, sides + j, 2 * sides + j, 2 * sides + i],
              [2 * sides + i, 2 * sides + j, tip], [j, i, bot]]
    Z = unit(np.asarray(dir, float))
    ref = np.array([0., 0., 1.]) if abs(Z[2]) < .9 else np.array([1., 0., 0.])
    X = unit(np.cross(ref, Z)); Y = np.cross(Z, X)
    M = np.stack([X, Y, Z], 1)
    V = V @ M.T + np.asarray(at, float)
    sk = skin or Skin(col, _facet_light(hi, lo), shade=.4)
    uv = np.stack([np.clip((np.r_[np.full(sides, 0.), np.full(sides, .4), np.full(sides, .8), [1.], [0.]]), 0, 1),
                   np.r_[np.tile(np.arange(sides) / sides, 3), [0, 0]]], 1)
    return Part(name, V, F, skin=sk, bone=bone, uv=uv, sharp=25, keep=True)


def _tilt(dir):
    """把 +Z 转到 dir 的旋转矩阵（最短的那种转法）"""
    Z = unit(np.asarray(dir, float))
    v = np.cross([0., 0., 1.], Z); c = float(Z[2])
    if np.linalg.norm(v) < 1e-8:
        return np.eye(3) if c > 0 else np.diag([1., -1., -1.])
    vx = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + vx + vx @ vx / (1 + c)


def crown_spikes(at, dir=(0, 0, 1), r=.08, band=.035, spike=.09, n=5, front=(0, -1, 0), low=.45, flare=1.12,
                 th=.014, col='#fed458', hi='#fff1a8', lo='#c98a22', bone='head', name='crown', skin=None, sink=.02):
    """一圈带尖角的皇冠（棱是硬的）：n 个尖，正前面那个最高，往后渐渐变矮到 low；
    r 底圈半径，band 圈多高，spike 最高的尖多高，flare 往上张开多少，sink 往头里埋多少"""
    K = 2 * n
    F0 = unit(np.asarray(front, float))
    a0 = math.atan2(F0[1], F0[0])
    th_ = a0 + np.arange(K) * np.pi / n                     # 偶数是尖，奇数是两尖之间的凹
    face_k = np.cos(th_ - a0) * .5 + .5                      # 1 = 正前，0 = 正后
    peak = (np.arange(K) % 2 == 0)
    top = band + np.where(peak, spike * (low + (1 - low) * face_k ** 1.2), 0.)
    R1 = r * np.where(peak, flare * 1.04, flare)
    cs, sn = np.cos(th_), np.sin(th_)
    O0 = np.stack([r * cs, r * sn, np.full(K, -sink)], 1)
    O1 = np.stack([R1 * cs, R1 * sn, top], 1)
    I1 = np.stack([(R1 - th) * cs, (R1 - th) * sn, top - th * .6], 1)
    I0 = np.stack([(r - th) * cs, (r - th) * sn, np.full(K, -sink)], 1)
    V = np.vstack([O0, O1, I1, I0])
    F = []
    for k in range(K):
        j = (k + 1) % K
        F += [[k, j, K + j, K + k], [K + k, K + j, 2 * K + j, 2 * K + k],
              [2 * K + k, 2 * K + j, 3 * K + j, 3 * K + k], [3 * K + k, 3 * K + j, j, k]]
    V = V @ _tilt(dir).T + np.asarray(at, float)          # 从竖直转到 dir（最短的转法，正前大致不变）
    hgt = np.r_[np.zeros(K), top / (band + spike), top / (band + spike), np.zeros(K)]
    uv = np.stack([np.clip(hgt, 0, 1), np.tile(np.arange(K) / K, 4)], 1)
    sk = skin or Skin(col, _facet_light(hi, lo), shade=.4)
    return Part(name, V, F, skin=sk, bone=bone, uv=uv, sharp=25, keep=True)


def add_puff(c, puff, bone='body', k=0., name=None):
    """把一片剪影厚片当成黏土里的一块（好几片一起做成一个零件，省面也省时间）"""
    c.sdf(puff.sdf, puff.bbox(), bone=bone, k=k, name=name)
    return c


def fan_spikes(c, path, fs, size, up=(0, 0, 1), side=None, lean=.45, thick=.05, rim=.012, bones=None, outline=None,
               sink=.35, name='spike', k=0.):
    """沿中线背上插一排三角尖刺：fs = 每根在哪（弧长比例），size = 每根多高（数或列表）；
    up = 背朝哪（可写 [(f, 方向), …]）；lean 越大越往尾巴那边倒；bones = 每根跟哪根骨头"""
    from .puff import Puff
    outline = outline or [(-.5, 0, 1), (-.32, .35), (-.08, .8), (.02, 1., 1), (.1, .62), (.28, .25), (.5, 0, 1)]
    sizes = np.broadcast_to(np.asarray(size, float), (len(fs),))
    ups = up if isinstance(up, list) else [(0, up), (1, up)]
    for i, f in enumerate(fs):
        P = path.at(f); T = path.tan(f)
        U = unit(interp_keys(ups, f)[0]); U = unit(U - T * (U @ T))
        hgt = sizes[i]
        pts = [(x * hgt * .9, y * hgt, *rest) for x, y, *rest in outline]
        root = P + U * (path.rad(f) - hgt * sink)
        d = unit(U + T * lean)
        p = Puff(pts, at=tuple(root), dir=tuple(d), face=tuple(np.cross(T, U)), thick=thick * max(hgt / .1, .6), rim=rim)
        c.sdf(p.sdf, p.bbox(), bone=(bones[i] if bones else 'body'), k=k, name=f'{name}{i}')
    return c


def tube_crescents(col, path, at, dirs, w=.035, span=(-60., 110.), power=.75, var=.3, seed=1, bend=0., slant=0.,
                   soft=.003, prim=None, reach=1.7, alpha=1.):
    """沿管子画一道道两头尖、中间粗的月牙纹（像画里蛇身上的花纹）：
    at = 每道在哪（弧长比例 f，或 (f, 起角, 止角[, 粗细倍数])）；角度从正背上量，往 side>0 那边为正（度）；
    w = 最粗处的宽（米）；var = 每道粗细、长短、位置随机差多少（0.3 = ±30%）；bend 让纹两头往前弯（米 / 弧度²）"""
    rng = np.random.default_rng(seed)
    items = []
    for a in at:
        if np.ndim(a) == 0:
            f, a0, a1, wm = float(a), span[0], span[1], 1.
        else:
            f, a0, a1 = float(a[0]), float(a[1]), float(a[2])
            wm = float(a[3]) if len(a) > 3 else 1.
        j = rng.uniform(-1, 1, 4) * var
        wm *= 1 + j[0]
        ext = (a1 - a0) * j[1] * .5
        items.append((f + j[2] * .01, np.radians(a0 - ext * .5), np.radians(a1 + ext * .5), wm, j[3]))

    def layer(ctx, cur):
        f, ang, side, dist = _band_frame(ctx, path, dirs)
        phi = np.where(side >= 0, 1., -1.).astype(F32) * (np.pi - ang)          # 0 = 正背上
        s = f * path.L
        rr = path.rad(f).astype(F32)
        best = np.full(len(f), F32(1e3))
        for fk, a0, a1, wm, jb in items:
            t = (phi - a0) / max(a1 - a0, 1e-6)
            inside = (t > 0) & (t < 1)
            hw = w * .5 * wm * np.sin(np.pi * np.clip(t, 0, 1)) ** power
            mid = (a0 + a1) * .5
            off = slant * (phi - mid) + bend * (1 + .3 * jb) * (phi - mid) ** 2
            d = np.abs(s - fk * path.L - off) - hw
            best = np.minimum(best, np.where(inside, d, 1e3))
        m = aa_mask(best, soft) * (dist < rr * reach)
        if prim is not None and ctx.prim is not None:
            m = m * np.isin(ctx.prim, np.atleast_1d(prim))
        return mix(cur, col, (m * alpha)[:, None]).astype(F32)
    return layer


def surf_line(c, center, pts, out=0.):
    """把一串点从 center 往外投到黏土 c 的表面上（画在曲面上的线、楔形纹用）；点可带第 4 个数（粗细），原样留着"""
    res = []
    for p in pts:
        p = tuple(p)
        d = np.asarray(p[:3], float) - np.asarray(center, float)
        hit, n = c.surface(np.asarray(center, float), d)
        q = (np.asarray(p[:3], float) if hit is None else hit + n * out)
        res.append(tuple(q) + p[3:])
    return res


def ridge(path, f, up=(0, 0, 1), out=(0, 0, 0), lean=0., sink=.15, clay=None, reach=1.35):
    """管子「脊」上一点：从中线朝 up（偏 out 往外）那边的表面点，和朝外上方的方向（插水晶、背刺用）；
    lean 让方向往管子前进方向倒；sink 让根往里埋一点（占半径的比例）；
    给了 clay 就顺着这个方向找真的表面（几根管子融在一起、表面不在名义半径上时用）；
    找到的表面比半径 × reach 还远（穿进别的块里了）就不用它"""
    d = unit(np.asarray(up, float) + np.asarray(out, float))
    pos, n = path.surf(f, d, 1. - sink)
    if clay is not None:
        C = np.atleast_2d(path.at(f))[0]
        hit, _ = clay.surface(C, n)
        rr = float(np.atleast_1d(path.rad(f))[0])
        if hit is not None and np.linalg.norm(np.asarray(hit, float) - C) < rr * reach:
            pos = np.asarray(hit, float) - n * rr * sink
    T = np.atleast_2d(path.tan(f))[0]
    return pos, unit(n + T * lean)
