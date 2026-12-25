# 云朵雏：圆滚滚的浅蓝小鸟，两绺冠羽（大的尖上一截黄），奶白脸和肚子，腮上黄点、胸前一串黄点
# 本文件里还放着这一家（云朵雏 / 云鹰 / 风暴雕）和风筝翼共用的东西：
#   Blade         羽毛片：剪影边是干净的折线，正反面各摊成一整块贴图，比 Puff 的黏土减面省一半点
#   bill          转出来的鸟喙：上喙带钩、下喙，中间一道深色的嘴缝，喙根不描边
#   fan           一把尾羽扇（Blade 做的）
#   two_flat      黏土小零件（脚、云）正反两面摊平，少切碎块
#   oval / scales 一颗椭圆点、几排错开的小羽片；feather_row 翅膀上一排圆羽尖的边线
#   bow           把一片羽毛（剪影和上面画的线一起）横着弯成火苗那样的弧
#   hem / seam    大腿下面一圈尖尖的毛边；大腿和肚子之间的分界线
#   flight        飞行动作：翅膀张开、尾巴转回正中摊平、fly / glide 两个循环
from kit import *
from kit.anim import _ClipWriter
from kit.paint import _sd_poly2d

SKY, DEEP, CREAM, YEL = '#8ecbf2', '#5b98cf', '#f7faff', '#ffc95c'
INK, TAN, TAN_D = '#22384f', '#cdaa76', '#9b7a52'
PALE = '#b9e2fb'
MASK = [(0, .150), (.13, .180), (.205, .27), (.195, .39), (.150, .47), (.160, .52),
        (.208, .58), (.212, .665), (.170, .742), (.095, .752), (.042, .712), (0, .682, 1)]


class FlatPart(Part):
    """自带摊平坐标的零件；左右翻一份时坐标也跟着翻"""
    def mirrored(self, name=None, bone=None):
        q = super().mirrored(name, bone)
        q._flat = self._flat * (-1, 1)
        return q


def smooth_normals(V, F, key):
    """按共用的点算圆滑法线；key 相同的点（正反面接缝）算同一个点"""
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    acc = np.zeros((int(key.max()) + 1, 3))
    for c in range(3):
        np.add.at(acc, key[F[:, c]], n)
    return unit(acc[key])


def _rdp_ring(P, tol):
    """一圈折线减点：偏差不超过 tol"""
    def go(a, b):
        if b - a < 2:
            return []
        p, q = Q[a], Q[b]
        d = q - p; L = max(np.hypot(*d), 1e-9)
        t = np.clip(((Q[a + 1:b] - p) @ d) / L ** 2, 0, 1)
        e = np.hypot(*(Q[a + 1:b] - p - t[:, None] * d).T)
        k = int(np.argmax(e))
        return go(a, a + 1 + k) + [a + 1 + k] + go(a + 1 + k, b) if e[k] > tol else []
    s0 = int(np.argmin(P[:, 1])); P = np.roll(P, -s0, 0); Q = np.vstack([P, P[:1]])
    m = int(np.argmax(np.hypot(*(P - P[0]).T)))
    return Q[[0] + go(0, m) + [m] + go(m, len(P))]


class Blade(Puff):
    """羽毛片。thin=(根, 尖) 厚度从根到尖剩几成；ink=(根, 尖) 描边粗细；grid 里面多密；tol 剪影边允许偏多少。
    其余参数和 Puff 一样"""
    def __init__(self, outline, thin=(1., 1.), ink=(1., 1.), grid=.075, tol=.0022, **kw):
        super().__init__(outline, **kw)
        self.thin, self.ink, self.grid, self.tol = thin, ink, grid, tol

    def warp(self, xy, z):
        x, y = xy[:, 0], xy[:, 1]
        z = z + self.cup * x * x
        if abs(self.k) > 1e-6:
            r = 1 / self.k
            y, z = (r - z) * np.sin(y * self.k), r - (r - z) * np.cos(y * self.k)
        return self.o + np.stack([x, y, z], 1) @ self.M.T

    def part(self, name, skin, bone=None, bones=None, tris=None, voxel=None, **kw):
        from mathutils import Vector
        from mathutils.geometry import delaunay_2d_cdt
        R = _rdp_ring(self.poly, self.tol)
        ring = []
        for a, b in zip(R, np.roll(R, -1, 0)):                    # 太长的边补点，弯起来才顺
            k = max(1, int(np.ceil(np.hypot(*(b - a)) / (self.grid * 1.7))))
            ring += [a + (b - a) * i / k for i in range(k)]
        ring = np.array(ring)
        if np.sum(ring[:, 0] * np.roll(ring[:, 1], -1) - np.roll(ring[:, 0], -1) * ring[:, 1]) < 0:
            ring = ring[::-1]
        lo, hi = ring.min(0), ring.max(0)
        inner = []
        for y in np.linspace(lo[1], hi[1], max(3, int(round((hi[1] - lo[1]) / self.grid)) + 1))[1:-1]:
            a, b = ring, np.roll(ring, -1, 0)
            hit = (a[:, 1] <= y) != (b[:, 1] <= y)
            xs = np.sort((a[:, 0] + (y - a[:, 1]) / np.where(hit, b[:, 1] - a[:, 1], 1.) * (b[:, 0] - a[:, 0]))[hit])
            for x0, x1 in zip(xs[::2], xs[1::2]):
                k = max(1, int(round((x1 - x0) / self.grid)))
                inner += [(x0 + (x1 - x0) * (i + 1) / (k + 1), y) for i in range(k)]
        inner = np.array(inner).reshape(-1, 2)
        s = _sd_poly2d(inner[:, 0].astype(F32), inner[:, 1].astype(F32), self.poly)
        inner = inner[s < -.16 * self.grid]
        for turn in range(2):
            xy = np.vstack([ring, inner])
            co, _, fc, _, _, _ = delaunay_2d_cdt([Vector(p) for p in xy], [], [list(range(len(ring)))], 1, 1e-6)
            xy = np.array([tuple(c) for c in co]); T = np.array([list(f) for f in fc], int)
            if turn:
                break
            # 三个点都在边上的三角是零厚度的，正反面贴在一起会闪黑：在它中间补一个点鼓起来
            rim = np.abs(_sd_poly2d(xy[:, 0].astype(F32), xy[:, 1].astype(F32), ring)) < 1e-5
            flat = xy[T[rim[T].all(1)]].mean(1)
            if not len(flat):
                break
            inner = np.vstack([inner, flat])
        ar = np.cross(xy[T[:, 1]] - xy[T[:, 0]], xy[T[:, 2]] - xy[T[:, 0]])
        T[ar < 0] = T[ar < 0][:, ::-1]
        s = -_sd_poly2d(xy[:, 0].astype(F32), xy[:, 1].astype(F32), ring)
        s = np.where(s < 1e-5, 0., s)
        t = np.clip(s / self.puff_w, 0, 1)
        k = self.thin[0] + (self.thin[1] - self.thin[0]) * np.clip(xy[:, 1] / max(self.len, 1e-6), 0, 1)
        h = np.maximum(self.half * k, .006) * np.sqrt(1 - (1 - t) ** 2)
        n = len(xy)
        V = np.vstack([self.warp(xy, h), self.warp(xy, -h)])
        F = np.vstack([T, T[:, ::-1] + n])
        key = np.r_[np.arange(n), np.where(s == 0, np.arange(n), np.arange(n) + n)]
        N = smooth_normals(V, F, key)
        p = FlatPart(name, V, F, skin=skin, bone=bone or (bones or ['body'])[0], n=N,
                     uv=np.stack([np.clip(np.r_[xy[:, 1], xy[:, 1]] / self.len, 0, 1),
                                  .25 + .5 * (np.r_[xy[:, 0], xy[:, 0]] - lo[0]) / (hi[0] - lo[0])], 1),
                     line=self.ink[0] + (self.ink[1] - self.ink[0]) * np.clip(np.r_[xy[:, 1], xy[:, 1]] / self.len, 0, 1), **kw)
        p._flat = np.vstack([xy, xy * (-1, 1) + (10, 0)])
        if bones and len(bones) > 1:
            u = p.uv[:, 0] * len(bones) - .5
            w = [np.clip(1 - np.abs(u - i), 0, 1) for i in range(len(bones))]
            w[0] = np.where(u < 0, 1., w[0]); w[-1] = np.where(u > len(bones) - 1, 1., w[-1])
            p.w = dict(zip(bones, w)); p.bone = None
        return p


def tube_mesh(rows, col0=0):
    """一圈一圈的点（每圈点数一样，绕一周）连成封口的管子：返回 点、三角、摊平坐标、接缝键、每点第几圈"""
    R = np.asarray(rows, float); m, k = R.shape[:2]
    V, FL, KEY, ROW = [], [], [], []
    per = np.linalg.norm(np.diff(np.concatenate([R, R[:, :1]], 1), axis=1), axis=2).sum(1).mean()
    lon = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R.mean(1), axis=0), axis=1))]
    for i in range(m):
        for j in range(k + 1):
            V.append(R[i, j % k]); FL.append((per * j / k, lon[i])); KEY.append(i * k + j % k); ROW.append(i)
    F = []
    for i in range(m - 1):
        for j in range(k):
            a, b, c, d = i * (k + 1) + j, i * (k + 1) + j + 1, (i + 1) * (k + 1) + j + 1, (i + 1) * (k + 1) + j
            F += [(a, b, c), (a, c, d)]
    for i, flip in ((0, True), (m - 1, False)):                  # 两头封口
        c = len(V); V.append(R[i].mean(0)); FL.append((per * .5, lon[i] + (-1e-3 if flip else 1e-3))); KEY.append(m * k + i); ROW.append(i)
        for j in range(k):
            a, b = i * (k + 1) + j, i * (k + 1) + j + 1
            F.append((c, b, a) if flip else (c, a, b))
    V = np.array(V); F = np.array(F)
    good = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1) > 1e-10
    F = F[good]
    if np.einsum('ij,ij->i', V[F[:, 0]], np.cross(V[F[:, 1]], V[F[:, 2]])).sum() < 0:      # 绕反了就整个翻过来
        F = F[:, ::-1]
    return V, F, np.array(FL), np.array(KEY), np.array(ROW)


def loft(name, rows, skin, bone='body', line=1.0, **kw):
    """tube_mesh 包成零件；rows 每圈从外面看逆时针（朝前进方向右手绕）"""
    V, F, fl, key, row = tube_mesh(rows)
    p = FlatPart(name, V, F, skin=skin, bone=bone, n=smooth_normals(V, F, key),
                 line=np.asarray(line, float)[row] if np.ndim(line) else line, **kw)
    p._flat = fl
    return p


def bill(at, dir=(0, -1, -.2), length=.08, w=.05, h=.045, hook=0., low=.72, low_h=.5, gape=.12, col=TAN, low_col=TAN_D,
         ink=INK, slit=.16, nostril=True):
    """鸟喙：at 喙根中心（埋进脸里一点），w、h 半宽和高；hook 尖往下勾多少；low 下喙长几成；gape 张开的弧度；
    slit 上喙下沿涂成嘴缝的一条占高的几成"""
    at = np.asarray(at, float); d = unit(dir); X = unit(np.cross((0, 0, 1), d)); U = np.cross(d, X)
    drop = lambda u: h * hook * 1.15 * u ** 2.3
    wid = lambda u: w * np.maximum(1 - u ** 1.9, 0) ** .72 + .0025
    top = lambda u: h * np.maximum(1 - .82 * u ** 2.2, 0) ** .9 * (1 - .35 * u) + .002
    A = np.radians([-90, -12, 22, 56, 90, 124, 158, 192])
    rows = []
    for u in (0, .2, .42, .64, .84, 1.):
        c = at + d * length * u - U * drop(u)
        z = np.where(np.sin(A) > 0, top(u) * np.sin(A), .18 * h * (1 - .4 * u) * np.sin(A))
        rows.append(c + X * (wid(u) * np.cos(A))[:, None] + U * z[:, None])

    def slot(ctx, cur):
        q = np.asarray(ctx.pos, float) - at
        x, u = np.abs(q @ X), np.clip(q @ d / length, 0, 1)
        z = q @ U + drop(u)
        m = (1 - smoothstep(h * slit - .0015, h * slit + .0015, z)) * (1 - smoothstep(.84, .92, u))     # 嘴缝到喙尖前收掉
        if nostril:
            m = np.maximum(m, 1 - smoothstep(.75, 1.25, np.hypot((u - .34) / .055, (z - top(u) * .72) / (h * .11))) * 1.)
        return mix(cur, ink, np.clip(m, 0, 1)[:, None])
    up = loft('beak', rows, Skin(col, slot), bone='head', line=[0, 0, .6, 1, 1, 1], dense=1.5)
    dl = unit(d * np.cos(gape) - U * np.sin(gape)); Ul = np.cross(dl, X); at2 = at - U * h * .10
    B = np.radians([-90, -38, 0, 90, 180, 218])
    rows = []
    for u in (0, .38, .74, 1.):
        c = at2 + dl * length * low * u
        z = np.where(np.sin(B) < -.01, h * low_h * (1 - .75 * u ** 1.6) * np.sin(B), .03 * h * np.sin(B))
        rows.append(c + X * (wid(u * .93) * .84 * np.cos(B))[:, None] + Ul * z[:, None])

    def lip(ctx, cur):
        q = np.asarray(ctx.pos, float) - at2
        return mix(cur, ink, smoothstep(-.12 * h, -.05 * h, q @ Ul)[:, None])
    lo = loft('beak.low', rows, Skin(low_col, lip), bone='head', line=0., dense=1.2)
    return [up, lo]


def fan(root, spec, aim, face, width, thick, skin, thin=(1., .55), bend=8., stagger=.012, bone='tail1', name='tail',
        grid=.085, tip=0, spread_root=.02):
    """尾羽扇：spec = [(偏多少度, 长), …]，从一边排到另一边；aim 正中那根的方向，face 扇面朝哪；skin(片, 长) 给颜色；
    tip=1 尖头、0 圆头。相邻两根一上一下错开"""
    A = unit(aim); Fc = np.asarray(face, float); Fc = unit(Fc - A * (A @ Fc)); S = np.cross(A, Fc)
    out = []
    for i, (deg, L) in enumerate(spec):
        a = np.radians(deg); d = A * np.cos(a) + S * np.sin(a)
        f = Blade([(.010, -.02), (width * .72, L * .24), (width, L * .60), (width * .74, L * .87), (0, L, tip)], sym=True,
                  at=np.asarray(root, float) + Fc * stagger * (1 if i % 2 else -1) + d * spread_root, dir=d, face=Fc,
                  thick=thick, rim=.010, bend=bend, thin=thin, grid=grid)
        out.append(f.part(f'{name}{i}', skin(f, L), bone=bone))
    return out


def two_flat(p, axis=(0, -.5, .85)):
    """黏土小零件按朝向分成正反两大块摊平：颜色单一的脚、云用，比自动展开少切很多缝"""
    A = unit(axis); X = unit(np.cross((0, 1, 0) if abs(A[1]) < .8 else (0, 0, 1), A)); Y = np.cross(A, X)
    V = np.asarray(p.v, float); F = np.array([list(f) for f in p.f], int)
    if F.shape[1] == 4:
        F = np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]) @ A
    idx, fl, F2 = [], [], np.zeros_like(F); at = 0
    for side in (n >= 0, n < 0):
        vs = np.unique(F[side]); mp = np.full(len(V), -1); mp[vs] = np.arange(len(vs)) + at
        F2[side] = mp[F[side]]; at += len(vs); idx.append(vs)
        fl.append(np.stack([V[vs] @ X, V[vs] @ Y], 1) * ((1, 1) if not fl else (-1, 1)) + ((0, 0) if not fl else (10, 0)))
    idx = np.concatenate(idx)
    q = FlatPart(p.name, V[idx], F2, skin=p.skin, bone=p.bone, w={b: np.asarray(a)[idx] for b, a in p.w.items()} if p.w else None,
                 n=None if p.n is None else np.asarray(p.n)[idx], uv=None if p.uv is None else np.asarray(p.uv)[idx],
                 prim=None if p.prim is None else np.asarray(p.prim)[idx], line=p.line, dense=p.dense, glow=p.glow)
    if getattr(p, '_clay', None) is not None:
        q._clay = p._clay
    if getattr(p, '_ao', None) is not None:
        q._ao = np.asarray(p._ao)[idx]
    q._flat = np.vstack(fl)
    return q

def press(p, body, d=.0018):
    """眼睛贴片压到减过面的脸上，只留 d：不压的话它浮在脸的棱角外面，从斜后方会露出一丝背面"""
    T = np.array([(f[0], f[i], f[i + 1]) for f in body.f for i in range(1, len(f) - 1)])
    A, B, C = (np.asarray(body.v, float)[T[:, k]] for k in range(3))
    xz = lambda v: v[..., [0, 2]]
    cr = lambda a, b: a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]
    den = cr(xz(B - A), xz(C - A)); den = np.where(np.abs(den) < 1e-12, 1e-12, den)
    v = np.array(p.v, float)
    for i, q in enumerate(v):
        s, t = cr(xz(q - A), xz(C - A)) / den, cr(xz(B - A), xz(q - A)) / den
        ok = (s >= -1e-6) & (t >= -1e-6) & (s + t <= 1 + 1e-6)
        if ok.any():
            v[i, 1] = (A[:, 1] + s * (B - A)[:, 1] + t * (C - A)[:, 1])[ok].min() - d
    p.v = v


def oval(x, z, rx, rz, deg=0., n=12):
    """正面投影上的一颗椭圆（给 patch 的 poly 用）"""
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); r = np.radians(deg)
    u, v = rx * np.cos(a), rz * np.sin(a)
    return np.stack([x + u * np.cos(r) - v * np.sin(r), z + u * np.sin(r) + v * np.cos(r)], 1)


def feather_row(f, col, pts, w):
    """羽毛片 f 上一排圆羽尖的边线：pts 里带第三个数 1 的点是两片羽毛之间的尖角。返回一串上色层"""
    cut = [0] + [i for i, q in enumerate(pts) if len(q) > 2 and 0 < i < len(pts) - 1] + [len(pts) - 1]
    return [f.line(col, [q[:2] for q in pts[a:b + 1]], w, taper=False) for a, b in zip(cut, cut[1:])]


def scales(col, rows, w=.007, **kw):
    """背上几排错开的小羽片：rows = [(z, 几片, 一片多宽, y), …]，每片一个小 U；排数、片数都不是一对，不会像眼睛"""
    cs = []
    for z, n, gap, y in rows:
        for i in range(n):
            x = (i - (n - 1) / 2) * gap
            cs.append([(x - gap * .34, y, z + gap * .16), (x, y, z - gap * .20), (x + gap * .34, y, z + gap * .16)])
    return strokes(col, cs, w=w, dir=(0, 1, 0), both=False, depth=.12, **kw)


def bow(L, a):
    """返回一个函数：把剪影里的点往 +x 推成一道弧（中段推 a×L，根和尖不动）。剪影、色块、线都过一遍，花纹才跟着弯"""
    def f(pts):
        return [(q[0] + a * L * np.sin(np.pi * np.clip(q[1] / L, 0, 1)), *q[1:]) for q in pts]
    return f


def hem(at, r=(.066, .074), z=(.150, .088), notch=.026, flare=1.0, n=7, col=SKY, low=DEEP, bone='leg.L', name='hem.L', phase=.5):
    """裤脚：大腿下沿一圈尖尖的毛边，at 是腿的中线（x, y），上口藏在大腿里，下口 n 个尖、尖与尖之间收上去 notch"""
    a = (np.arange(2 * n) + phase) * np.pi / n
    ring = lambda k, zz: np.stack([at[0] + r[0] * k * np.cos(a), at[1] + r[1] * k * np.sin(a), np.broadcast_to(zz, a.shape)], 1)
    tipz = np.where(np.arange(2 * n) % 2 == 0, z[1], z[1] + notch)
    V, F, fl, key, row = tube_mesh([ring(flare, tipz), ring(1., z[0])])
    F = F[(F < len(V) - 1).all(1)]; V, fl, key = V[:-1], fl[:-1], key[:-1]        # 上口在大腿里面，不用封
    p = FlatPart(name, V, F, skin=Skin(col, gradient(low, axis=(0, 0, -1), lo=-z[0], hi=-z[1] - .01, alpha=.9)), bone=bone,
                 n=smooth_normals(V, F, key), line=.8)
    p._flat = fl
    return p


def seam(c, a, b, col, w=.006, zmax=.40, xmax=.15):
    """黏土里 a、b 两块交界的地方画一道细线（大腿和肚子分得开）；只画朝里朝前的那半边，xmax 往外就没有"""
    pa = [c.prims[c.prim_id(n)] for n in a]; pb = [c.prims[c.prim_id(n)] for n in b]

    def layer(ctx, cur):
        P = np.asarray(ctx.pos, F32)
        da = np.min([q.eval_fn(P) for q in pa], 0); db = np.min([q.eval_fn(P) for q in pb], 0)
        m = (1 - smoothstep(w, w + .004, np.abs(da - db))) * (1 - smoothstep(zmax - .03, zmax, P[:, 2])) * \
            (1 - smoothstep(xmax - .03, xmax, np.abs(P[:, 0]))) * (P[:, 1] < .02)
        return mix(cur, col, m[:, None])
    return layer


def flight(w, pitch=52., hover=.30, scale=1.3, amp=31., zc=.45, tail_elev=8., leg=24., sweep=.10, head_k=.88,
           tails=('tail1',), sec=24, tail_rest=((0, 1, .3), (0, -.3, 1)), rise=.026):
    """翅膀从贴身收着转到向两侧全张开，另写 fly / glide 两个循环；出招、高兴时半张开。
    w 是 +X 翅膀的剪影厚片；pitch 是飞行时身子前倾多少度；zc 是身子中心高；
    tail_rest=(正中那根朝哪, 扇面朝上的一面)：站着时尾巴甩在一边，飞起来转回正中、摊平，往上翘 tail_elev 度；
    rise 整只上下起伏多少"""
    M = np.array(w.M, float)

    def spread_rot(up):
        Y = unit((1, sweep, .05))
        Z = np.array((0., 0., up)); Z = unit(Z - Y * (Z @ Y))
        return np.stack([np.cross(Y, Z), Y, Z], 1) @ M.T

    def axis_angle(R):
        from mathutils import Matrix
        axis, ang = Matrix(R.tolist()).to_quaternion().to_axis_angle()
        return np.array(axis), float(ang)

    def fan_frame(a, f):
        a = unit(a); f = np.asarray(f, float); f = unit(f - a * (a @ f))
        return np.stack([np.cross(a, f), a, f], 1)

    X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
    e = np.radians(tail_elev)
    tail_ax, tail_ang = axis_angle(fan_frame((0, np.cos(e), np.sin(e)), (0, -np.sin(e), np.cos(e))) @ fan_frame(*tail_rest).T)

    def fn(cw):
        if cw.name in ('fly', 'glide'):
            return
        half = axis_angle(spread_rot(1.))
        span = cw.span
        for f in range(1, span + 2):
            u = (f - 1) / span
            if cw.name in ('idle', 'walk', 'run'):
                k, flap = 0., 0.    # 走路待机翅膀收好不动，发布文件也小
            elif cw.name == 'attack':
                k, flap = .80 * np.sin(np.pi * u) ** 2, 14 * np.sin(3 * np.pi * u)
            elif cw.name == 'happy':
                k, flap = .78 * np.sin(np.pi * u) ** .8, 22 * np.sin(6 * np.pi * u) * np.sin(np.pi * u)
            elif cw.name == 'cast':
                k, flap = .68 * np.sin(np.pi * u), 9 * np.sin(5 * np.pi * u) * np.sin(np.pi * u)
            else:
                k, flap = .28 * np.sin(np.pi * min(u * 1.6, 1.)), 0.
                if cw.name == 'faint':
                    k = .20 * min(u * 2, 1.)
            for s, side in [(1, 'L'), (-1, 'R')]:
                ax, ang = half
                a = ax if s > 0 else ax * (1, -1, -1)
                cw.set(f, 'wing.' + side, rot=[(tuple(a), ang * k), (Y, np.radians(-s * flap))])
                cw.set(f, 'wing.tip' + side, rot=[])
        if cw.name != 'happy':
            return
        full = spread_rot(-1.)
        ax, ang = axis_angle(full)
        p = np.radians(pitch)
        for name, a_amp, n in [('fly', amp, sec), ('glide', 3.0, 40)]:
            a = _ClipWriter(cw.info, name, n, loop=True)
            for f in range(1, n + 2):
                t = 2 * np.pi * (f - 1) / n
                a.set(f, 'root', loc=(0, zc * np.sin(p), hover + zc * (1 - np.cos(p)) + rise * np.cos(t)), rot=[(X, p)])
                a.set(f, 'head', rot=[(X, -p * head_k)])
                for i, b in enumerate(tails):
                    wag = np.radians(max(a_amp, 9.) * .16 * np.sin(t - .8 - i))
                    a.set(f, b, rot=[(tuple(tail_ax), tail_ang), (X, wag - p)] if i == 0 else [(X, wag)])
                flap = a_amp * np.sin(t)
                for s, side in [(1, 'L'), (-1, 'R')]:
                    m1 = ax if s > 0 else ax * (1, -1, -1)
                    a.set(f, 'wing.' + side, rot=[(tuple(m1), ang), (Y, np.radians(-s * (flap + 4))), (X, -p)],
                          scale=scale)
                    R = full if s > 0 else np.diag((-1, 1, 1)) @ full @ np.diag((-1, 1, 1))
                    a.set(f, 'wing.tip' + side, rot=[(tuple(R.T @ np.array(Y, float)),
                                                      np.radians(-s * a_amp * .55 * np.sin(t - .9)))])
                    a.set(f, 'leg.' + side, rot=[(X, np.radians(leg + 4 * np.sin(t - .5)))])
            a.commit(tol_rot=.012, tol_loc=.004)
    return fn


def build():
    m = Mon('cloudchick', gait='bird', energy=1.14, habit='look', attack_style='lunge',
            level_feet=('walk', 'run'), ear_soft=.8, tail_wag=.9)
    m.bone('body', None, (0, 0, .16), (0, -.02, .50))
    m.bone('head', 'body', (0, -.02, .50), (0, -.05, .86))
    m.bone('leg.L', None, (.105, 0, .21), (.105, -.02, 0), both=True)
    m.bone('toe.L', 'leg.L', (.105, -.02, 0), (.105, -.13, 0), both=True)
    m.bone('tail1', 'body', (0, .21, .30), (-.05, .42, .47))

    c = Clay(k=.038)
    c.bean([(.128, 0, 0, .02), (.17, .175, .17, .02), (.27, .262, .252, .01), (.38, .272, .258, 0),
            (.48, .235, .228, -.01), (.57, .205, .205, -.025), (.70, 0, 0, -.03)],
           bones=['body', 'head'], name='torso')
    c.ell((0, -.040, .645), (.238, .222, .212), bone='head', k=.042, name='head')
    c.ell((.105, .0, .195), (.082, .095, .09), bone='leg.L', both=True, k=.03, name='thigh.L')
    front = [c.prim_id('torso'), c.prim_id('head')]
    skin = Skin(SKY,
                gradient(DEEP, axis=(0, 0, -1), lo=-.34, hi=-.14, alpha=.7),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), prim=front, depth=.02),
                patch('#c5d2ea', shape='front', c=(0, 0, 0), prim=front, depth=.02,
                      poly=smooth_poly([(0, .478), (.085, .482), (.150, .505, 1), (.09, .510), (0, .505)], sym=True)),
                *[patch(YEL, shape='front', c=(0, 0, 0), prim=front, depth=.02, poly=oval(s * x, z, rx, rz, s * dg))
                  for x, z, rx, rz, dg in [(.128, .412, .015, .022, -24), (.070, .360, .013, .020, -12),
                                           (.160, .578, .027, .018, 6)] for s in (1, -1)],
                patch(YEL, shape='front', c=(0, 0, 0), prim=front, depth=.02, poly=oval(0, .334, .016, .026)),
                scales(PALE, [(.505, 5, .070, .24), (.452, 4, .070, .26)], prim=front))
    body = m.add(c.build('body', skin, tris=1500, face=False))
    face(m, body, style='bead', at=(0, -.262, .648), size=(.062, .088), gap=.113,
         iris='#7ba3c9', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=CREAM)
    m.add(bill((0, -.236, .590), dir=(0, -1, -.16), length=.092, w=.056, h=.044, hook=.18, low=.78, low_h=.95, gape=.22,
               slit=.10))

    # 冠羽：大的一绺往后上方弯过去，圆头，靠外那一条边到尖上是黄的；小的一绺在它下面，也往后弯
    big = Blade([(-.034, -.05), (-.062, .05), (-.086, .15), (-.092, .235), (-.062, .300), (-.008, .305), (.036, .240),
                 (.056, .13), (.056, .03), (.040, -.05)],
                at=(.004, -.105, .825), dir=(-.24, .42, 1), face=(-.58, -.80, 0), thick=.076, rim=.012, bend=-42, thin=(1, .8),
                grid=.06, size=1.08)
    m.bone('ear.L', 'head', big.at(0, 0), big.at(0, .22))
    m.add(big.part('crest', Skin(SKY, big.fill(YEL, [(-.14, .150, 1), (-.050, .150), (.030, .195, 1), (.004, .250),
                                                     (-.020, .36, 1), (-.14, .36, 1)]),
                                 big.line(DEEP, [(.012, -.04), (.008, .06), (-.018, .145)], .010),
                                 big.line(PALE, [(.044, .03), (.044, .13), (.026, .22)], .007)),
                   bone='ear.L'))
    small = Blade([(-.030, -.05), (-.056, .06), (-.052, .15), (-.012, .205), (.034, .170), (.050, .07), (.032, -.05)],
                  at=(-.030, -.040, .832), dir=(-.58, .62, .50), face=(-.58, -.66, .30), thick=.060, rim=.011, bend=-32,
                  thin=(1, .8), grid=.06, size=1.14)
    m.add(small.part('crest2', Skin(SKY, small.line(DEEP, [(.016, -.02), (.010, .07), (-.006, .13)], .009),
                                    small.edge(PALE, .008, alpha=.7)), bone='ear.L'))

    # 翅膀：三个圆羽尖切得深一点，收着贴在身侧，张开时是一把小扇子
    wp, wn = surface_at(body, (0, -.02, .475), (1, -.03, 0))
    w = Blade([(-.055, -.045), (.045, -.05), (.112, .03), (.132, .105), (.116, .158), (.058, .166, 1), (.112, .205),
               (.108, .266), (.034, .268, 1), (.080, .312), (.066, .378), (.002, .352, 1), (.018, .418), (-.036, .436),
               (-.084, .33), (-.106, .18), (-.098, .045)],
              at=wp + wn * .024, dir=(.26, .62, -.74), face=(.93, -.40, .12), thick=.086, rim=.014, bend=-10, cup=-.03,
              thin=(1, .42), ink=(1, .5), grid=.07)
    wskin = Skin(SKY, w.line(DEEP, [(.075, .163), (.020, .176), (-.030, .150)], .0095, taper=False),
                 w.line(DEEP, [(.050, .266), (.006, .270), (-.040, .238)], .0095, taper=False),
                 w.line(DEEP, [(.012, .351), (-.024, .346), (-.058, .310)], .009),
                 w.edge(DEEP, .007, alpha=.8),
                 w.line(PALE, [(-.07, .03), (-.076, .16), (-.056, .28)], .010))
    bird_wing(m, w, wskin, wrist=.5, soft=.17)

    TAIL = ((-.55, .9, .72), (-.7, -.7, .42))
    m.add(fan((-.03, .205, .30), [(-34, .34), (-4, .45), (27, .33)], *TAIL, width=.072, thick=.050, bend=10,
              skin=lambda f, L: Skin(SKY, f.edge(DEEP, .006),
                                     f.fill(DEEP, [(0, L * .74, 1), (.030, L * .40, 1), (.012, -.05), (-.012, -.05),
                                                   (-.030, L * .40, 1)], alpha=.7),
                                     f.line(PALE, [(-.036, L * .40), (-.042, L * .62), (-.026, L * .84)], .008))))
    m.add(two_flat(bird_foot((.108, -.025, 0), size=.112, r=.022, leg_r=.027, knee=(.105, 0, .17), toes=3, spread=34,
                             yaw=12, back=True, col=TAN, bone='leg.L', toe_bone='toe.L', tris=170, name='foot.L')), both=True)
    tex_dense(m, {'foot*': .5, 'tail*': .8})
    return clip_tweak(m, flight(w, pitch=45, hover=.30, scale=1.2, zc=.42, tail_elev=10, amp=34, sec=20, tail_rest=TAIL))
