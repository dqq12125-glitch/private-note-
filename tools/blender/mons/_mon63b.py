# 第 63 批自用（砖墙怪 / 砖石巨人）：两只的身架一样——拱起来的六角甲背、厚下巴、一节一节的石头手脚、一排背石。
# 每一组融成一整块黏土（棱角磨圆、描边不断），石面的明暗、棱上的亮线、甲片的缝、裂纹都画在贴图上。
# 做法照已验收的石头巨人（_mon70b_golem，只引用，不改它）。下划线开头，all.js 不当怪兽。
# 坐标：脸朝 -Y，+X 是它自己的左边，脚底 0，头顶约 1
from mons._mon70b_golem import *
from mons._mon70c_golem import Stone
from mons._mon63 import footing, oval_eye, lids_over

CREAM, CSHADE, INK = '#f4c5ab', '#d8987c', '#431d16'
GREY = dict(mid='#8d6d60', hi='#a98475', lo='#725549', shine='#c6a18f', edge=.50, crack=INK, crack_a=.85)
PEB = dict(GREY, edge=0., hi='#9d7869', lo='#7a5c50')                         # 指头、脚趾这种小块：少画棱线，贴图省字节
flatc = lambda c, n: np.repeat(rgb(c)[None].astype(float), n, 0)


def dseg(X, Y, q):
    """二维折线的距离"""
    d = np.full(len(X), 9.)
    for (a, b), (c, e) in zip(q[:-1], q[1:]):
        u = np.clip(((X - a) * (c - a) + (Y - b) * (e - b)) / max((c - a) ** 2 + (e - b) ** 2, 1e-9), 0, 1)
        d = np.minimum(d, np.hypot(X - a - u * (c - a), Y - b - u * (e - b)))
    return d


class Over(Solid):
    """在一块石头自己的颜色上面再画点东西：fn(P, 颜色) → 颜色"""

    def __init__(self, base, fn):
        self.base, self.fn, self.c, self.bbox, self.seam = base, fn, base.c, base.bbox, base.seam

    def sdf(self, P):
        return self.base.sdf(P)

    def paint(self, P, col):
        return self.fn(P, np.asarray(self.base.paint(P, col), float))

    def mirror(self, seed=1):
        f = self.fn
        return Over(self.base.mirror(seed), lambda P, c: f(np.asarray(P) * (-1, 1, 1), c))


def stone_tone(pal, n, c0=0.):
    """按朝向分三档明暗（圆滚滚的块用）"""
    k = np.asarray(n, float) @ SUN + c0
    t = mix(rgb(pal['lo'])[None], pal['mid'], smoothstep(-.42, -.34, k)[:, None])
    return mix(t, pal['hi'], smoothstep(.62, .70, k)[:, None])


class Shell(Smooth):
    """拱起来的甲背：六角甲片一片压一片，片和片之间一道浅沟、一条深线；每片上沿一道亮边，下沿一片暗"""

    def __init__(self, at, size, pal, rows, p=2.15, groove=.010, y0=-.06, seed=3):
        super().__init__(at, size, p=p, pal=pal)
        rng = np.random.default_rng(seed); plain = Smooth(at, size, p=p)
        C = []
        for side, tilt, angles in rows:
            for a in angles:
                a = math.radians(a)
                for s in ((1, -1) if side else (1,)):
                    d = unit(V3(s * side, math.cos(a) * (1 - .25 * side), math.sin(a)))
                    C.append(plain.surface(d * self.r))
        self.C, self.groove, self.y0 = np.array(C), groove, y0
        self.tone = rng.uniform(-1, 1, len(C))

    def cells(self, P):
        P = np.asarray(P, float); d2 = ((P[..., None, :] - self.C) ** 2).sum(-1)
        i = d2.argmin(-1); a = np.take_along_axis(d2, i[..., None], -1)
        L = np.linalg.norm(self.C[i][..., None, :] - self.C, axis=-1) + 1e-6
        b = (d2 - a) / (2 * L); np.put_along_axis(b, i[..., None], 9., -1)
        j = b.argmin(-1)
        return i, j, np.take_along_axis(b, j[..., None], -1)[..., 0]

    def sdf(self, P):
        P = np.asarray(P, float)
        d = np.asarray(super().sdf(P), float)
        on = np.abs(d) < .05
        if on.any():
            _, _, b = self.cells(P[on]); y = P[on][:, 1]
            d[on] = d[on] + self.groove * (1 - smoothstep(0, .034, b)) * smoothstep(self.y0 - .02, self.y0 + .02, y) - self.groove * .4
        return d.astype(F32)

    def paint(self, P, col):
        g = self.pal; q = self.loc(P) / self.r; n = unit(q / self.r)
        n = n * V3(1, 1, 1); n[:, 1] = -np.abs(n[:, 1]) * .8
        t = mix(rgb(g['mid'])[None], g['lo'], smoothstep(-.02, -.10, n @ SUN)[:, None])
        i, j, b = self.cells(P)
        k = self.tone[i]
        t = mix(t, g['hi'], (np.clip(k, 0, 1) * .30)[:, None]); t = mix(t, g['lo'], (np.clip(-k, 0, 1) * .30)[:, None])
        e = unit(self.C[j] - self.C[i]); up = e[:, 2] + .25 * np.sign(P[:, 0]) * -e[:, 0]
        t = mix(t, g['lo'], (smoothstep(.030, .024, b) * smoothstep(-.25, -.40, up) * .8)[:, None])
        t = mix(t, g['shine'], (line(np.abs(b - .0125), .0024, .0018) * smoothstep(.20, .45, up) * .75)[:, None])
        back = smoothstep(self.y0 - .004, self.y0 + .004, P[:, 1])
        t = mix(t, INK, (line(b, .0052, .0014) * back)[:, None])
        return mix(t, INK, line(np.abs(P[:, 1] - self.y0), .0046, .0014)[:, None])                  # 甲背前沿一道边


def brow_line(t, x, z, a, b, w, ink=INK):
    """一条眉：a 里端、b 外端（左右对称），中间鼓一点，外端收尖"""
    u = np.clip((np.abs(x) - a[0]) / (b[0] - a[0]), 0, 1)
    d = np.hypot(np.abs(x) - a[0] - u * (b[0] - a[0]), z - a[1] - u * (b[1] - a[1]) - .006 * np.sin(np.pi * u)) - w * (1 - .55 * u)
    return mix(t, ink, smoothstep(.0012, -.0012, d)[:, None])


def rmin(a, b, k=.03):
    """取小，拐角磨圆（脸上浅色块的后上角）"""
    return -smax(-np.asarray(a, float), -np.asarray(b, float), k)


def lip_z(x, z0, rise, w, p=2.2):
    return z0 + rise * (np.abs(x) / w) ** p


class Jaw(Smooth):
    """单独一块厚下巴：上沿就是嘴线，中间低、两头往上翘；比上半张脸宽、往前站出来"""

    def __init__(self, at, size, lip, p=2.7, shade=.33, rot=(0, 0, 0)):
        super().__init__(at, size, rot, p=p)
        self.lip, self.shade = lip, shade

    def sdf(self, P):
        P = np.asarray(P, float)
        d = np.asarray(super().sdf(P), float)
        q = (P[..., :2] - self.c[:2]) / self.r[:2]; e = np.clip(1 - np.hypot(q[..., 0], q[..., 1]), 0, .24)         # 唇沿往里斜下去：正面看只见一道利落的唇线
        return smax(d, (P[..., 2] - self.lip(P[..., 0]) + .11 * e) * .85, .021).astype(F32)

    def paint(self, P, col):
        q = self.loc(P) / self.r
        t = flatc(CREAM, len(P))
        z = q[:, 2] + self.shade + .10 - .42 * np.abs(q[:, 0]) ** 2.4 * 1. + .20 * np.maximum(q[:, 1] + .2, 0)       # 底下一弯影子
        t = mix(t, CSHADE, smoothstep(.012, -.012, z)[:, None])
        k = unit(self.loc(P) / self.r ** 2)
        return mix(t, '#fbd9c5', (smoothstep(.72, .80, k @ unit(V3(-.25, -.62, .75))) * .8)[:, None])


class Spike(Stone):
    """背上一块上窄下宽的大石头：侧看宽、前后看薄；along 是顺着脊背的方向，up 朝外；tip 顶面剩底面的几成"""

    def __init__(self, at, up, H, L, W, seed=1, tip=.58, bury=.05, lean=.12, pal=GREY, rnd=.012):
        rng = np.random.default_rng(seed)
        U = unit(V3(*up)); X = V3(1, 0, 0); A = unit(np.cross(X, U)); self.c = V3(*at) + U * H * .42; at = V3(*at)
        N, h = [], []

        def add(n, d):
            n = unit(n); N.append(n); h.append(d @ n if np.ndim(d) else d)
        ta, tx = L * .5 * (1 - tip) / H, W * .5 * (1 - tip * .55) / H
        for s in (1, -1):
            add(A * s + U * (ta + s * lean), at + A * s * L * .5 - self.c)
            add(X * s + U * tx, at + X * s * W * .5 - self.c)
        for sa in (1, -1):
            for sx in (1, -1):
                n = A * sa * .62 + X * sx * .80 + U * (ta * .62 + tx * .80 + sa * lean * .6)
                add(n, at + A * sa * L * .5 * rng.uniform(.70, .82) + X * sx * W * .5 * rng.uniform(.70, .82) - self.c)
        top = at + U * H - self.c
        add(U + A * .30, top); add(U - A * .22 + X * rng.uniform(-.1, .1), top + A * L * .04); add(-U, at - U * bury - self.c)
        self.n, self.h, self.k = np.array(N), np.array(h) * rng.uniform(.985, 1.01, len(h)), rnd * .42
        self.r = V3(W, L, H) * .5; self.R = np.eye(3); e = V3(1, 1, 1) * (H * .62 + max(L, W) * .62 + bury); self.bbox = (self.c - e, self.c + e)
        n = self.n.copy(); n[:, 1] = -np.abs(n[:, 1]) * np.where(n[:, 1] > 0, .7, 1); self.lit = n @ SUN + rng.uniform(-.16, .16, len(n))
        self.pal, self.small, self.cracks, self.seam = pal, 1., [], .7


def face_eyes(m, head, skull, at, gap, size, dot=None, glow=None, fill=(.80, .87), cut=None, slope=.3, ink='#3a1c18'):
    """眼睛贴在脑壳上（不贴下巴、嘴角），深色一整块；眉毛画在皮上，整条都在眼睛贴片外面，闭眼、挨打的时候不会剩碎黑点"""
    c = Clay(k=.004); c.sdf(skull.sdf, skull.bbox, bone='head', k=.004)
    f = c.build('eyebase', Skin(CREAM), tris=900, face=False, voxel=.0075); f.bone, f.w = 'head', None
    face(m, f, style='bead', at=at, size=size, gap=gap, iris='#703322', pupil=INK, rim=INK, skin_col=CREAM, mouth=None, cheek=None)
    eyes_paint(m, oval_eye, ink=ink, glow=glow, dot=dot, fill=fill, cut=cut, slope=slope)
    for p in m.parts:                                                      # 贴片透明的地方按脑袋自己的画法补底色
        if p.img is not None and p.skin is None:
            p.skin, p._clay = head.skin, head._clay
    return f


def tail_limb(m, body, pts, r, col, dark_, under, bones=('tail1', 'tail2'), tris=240, lines=(), seg=None, side=(0, 0, -1), width=1.0):
    """弯尾巴：上半红、底下一条浅色（浅色和红色之间一道深线）；lines 是绕一圈的节"""
    P = catmull(np.array(pts, float), 60); T = unit(np.gradient(P, axis=0)); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; L /= L[-1]
    rr = np.interp(np.linspace(0, 1, 60), np.linspace(0, 1, len(r)), r)
    S0, S1 = V3(*side[0]) if np.ndim(side[0]) else V3(*side), V3(*side[1]) if np.ndim(side[0]) else V3(*side)

    def tone(ctx, cur):
        p = np.asarray(ctx.pos, float); d = np.linalg.norm(p[:, None] - P[None], axis=2); i = d.argmin(1); t = T[i]; q = p - P[i]; u = L[i] + np.sum(q * t, 1) / max(1e-6, np.linalg.norm(np.diff(P, axis=0), axis=1).sum())
        S = S0 + (S1 - S0) * u[:, None]; S = unit(S - t * np.sum(S * t, 1)[:, None]); q = unit(q - t * np.sum(q * t, 1)[:, None])
        a = np.sum(q * S, 1); w = np.arccos(np.clip(a, -1, 1)) * rr[i]                                    # 离正底线多远（沿着表面）
        c = mix(rgb(col)[None], dark_, smoothstep(.25, .32, a)[:, None])
        b = rr[i] * width
        c = mix(c, under, smoothstep(.002, -.002, w - b)[:, None])
        c = mix(c, INK, line(np.abs(w - b), .0032, .0014)[:, None])
        for k in lines:
            c = mix(c, INK, line(np.abs(u - k + .030 * a), .0038 / max(L_len, .1), .0016 / max(L_len, .1))[:, None])
        return c
    L_len = float(np.linalg.norm(np.diff(P, axis=0), axis=1).sum())
    p = limb(body, pts, r=r, bones=list(bones), skin=Skin(col, tone), name='tail', tris=tris, reach=.004, until=.06, voxel=.008)
    m.add(p)
    return p


class Crown(Solid):
    """一圈厚厚的石头王冠：下面实心一道箍，上面 n 个又宽又钝的峰，正前方一个；石面分块、几道裂纹，内壁压暗"""

    def __init__(self, at, r, h, t, n=5, band=.44, flare=.10, top=.17, pal=GREY, tilt=0., seed=1, wob_=.05, cracks=True):
        rng = np.random.default_rng(seed)
        self.c, self.r, self.h, self.t, self.n, self.band, self.flare, self.top, self.pal = V3(*at), V3(r[0], r[1], 1.), h, t, n, band, flare, top, pal
        self.R = rot_mat((tilt, 0, 0)); self.k = rng.uniform(1 - wob_ * 2, 1., n); self.k[0] = 1.; self.tone = rng.uniform(-1, 1, n * 4)
        e = V3(r[0] * (1 + flare) + t, r[1] * (1 + flare) + t, h) * 1.06 + .012; self.bbox = (self.c - e, self.c + e)
        self.ck = [(rng.uniform(-.34, .34) + i, rng.uniform(.10, .24), rng.uniform(.34, .52), rng.uniform(-.12, .12)) for i in range(n)] if cracks else []

    def loc(self, P):
        q = (np.asarray(P, float) - self.c) @ self.R; a = np.arctan2(q[..., 0], -q[..., 1]) / (2 * np.pi) * self.n
        rr = np.hypot(q[..., 0] / self.r[0], q[..., 1] / self.r[1]); u = q[..., 2] / self.h
        return q, a, rr, u

    def edge(self, a):
        """这个方向上沿有多高（几成）"""
        i = np.round(a).astype(int); d = np.abs(a - i) * 2                                   # 0 峰顶 … 1 谷底
        s = np.clip((d - self.top * 2) / (1 - self.top * 2 - .10), 0, 1)
        return self.band + (self.k[i % self.n] - self.band) * (1 - s)

    def sdf(self, P):
        q, a, rr, u = self.loc(P); rm = self.r[:2].min()
        g = 1 + self.flare * (u - .35)
        wall = np.abs((rr - g) * rm) - self.t * (1 - .30 * np.clip(u, 0, 1))
        d = smax(wall, (u - self.edge(a)) * self.h * .72, .008)
        return smax(d, -q[..., 2], .008).astype(F32)

    def paint(self, P, col):
        g = self.pal; q, a, rr, u = self.loc(P); e = self.edge(a); i = np.round(a).astype(int)
        f = a - i; cell = (i % self.n) * 2 + (f > .04)
        lit = np.sin(a / self.n * 2 * np.pi) * -.30 + .30 * np.abs(np.cos(a / self.n * np.pi)) + self.tone[cell % len(self.tone)] * .16 + (f < .04) * .16
        t = mix(rgb(g['lo'])[None], g['mid'], smoothstep(-.10, .02, lit)[:, None]); t = mix(t, g['hi'], smoothstep(.34, .42, lit)[:, None])
        t = mix(t, g['shine'], (line(np.abs(u - e) * self.h - .006, .0040, .0020) * .55 * (rr > .97))[:, None])       # 上沿一道亮
        m = self.r[0] * 2 * np.pi / self.n                                                                         # 一格多宽（米）
        t = mix(t, g['shine'], (line(np.abs(f - .04) * m, .0016, .0014) * smoothstep(self.band * .6, self.band * .8, u) * .6)[:, None])
        for c0, u0, u1, k in self.ck:
            da = (a - c0 + self.n / 2) % self.n - self.n / 2
            z = da * m - k * m * np.sin((u - u0) * 14) * .3
            t = mix(t, g['crack'], (line(np.abs(z), .0024, .0014) * smoothstep(u0 - .02, u0 + .02, u) * smoothstep(u1 + .02, u1 - .02, u) * .85)[:, None])
        inn = rr < 1 + self.flare * (u - .35) - .35 * self.t / self.r[0]
        return mix(t, '#5b443c', (inn * 1.)[:, None])
