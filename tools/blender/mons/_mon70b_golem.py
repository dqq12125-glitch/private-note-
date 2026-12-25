# 第 70 批三只巨人（苔藓 / 冰窖 / 钟楼）的第二版身架：每一组石块融成一整块黏土，棱角磨圆；
# 石块的明暗、棱上的亮线、裂纹、石缝的深描线，还有苔藓 / 积雪一滴一滴的下沿都画在贴图上（照已验收的宝石巨人的做法），
# 苔藓、积雪、铁箍在形状上也真的鼓起来一层。下划线开头，all.js 不当怪兽。
# 坐标：脸朝 -Y，+X 是它自己的左边，脚底 0，头顶约 1
import math
import numpy as np
from kit import *
from kit.base import F32, Part, Skin, mirror, mix, rgb, smoothstep, unit
from mons._mon35 import own_eyes
from mons._mon70b_uv import flatten, straight

V3 = lambda *a: np.array(a[0] if len(a) == 1 else a, float)
SUN = unit(np.array([-.10, -.46, .88]))


def rot_mat(rot):
    x, y, z = np.radians(np.asarray(rot, float))
    X = np.array([[1, 0, 0], [0, math.cos(x), -math.sin(x)], [0, math.sin(x), math.cos(x)]])
    Y = np.array([[math.cos(y), 0, math.sin(y)], [0, 1, 0], [-math.sin(y), 0, math.cos(y)]])
    Z = np.array([[math.cos(z), -math.sin(z), 0], [math.sin(z), math.cos(z), 0], [0, 0, 1]])
    return Z @ Y @ X


def smax(a, b, k):
    h = np.clip(.5 - .5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h + k * h * (1 - h)


def line(d, w, soft=.0016):
    """离线 d 远：线宽一半 w 以内是 1"""
    t = np.clip((w + soft - np.asarray(d, float)) / (2 * soft), 0, 1)
    return t * t * (3 - 2 * t)


class Solid:
    """一块实心的东西：sdf(P) 形状，paint(P, col) 自己的颜色，bbox 包围盒"""
    seam = 1.

    def surface(self, d, c=None):
        """从里面往 d 方向走，走到表面的那一点"""
        c = self.c if c is None else np.asarray(c, float)
        s = np.linspace(0, .45, 400)
        P = c + s[:, None] * unit(np.asarray(d, float))
        v = np.asarray(self.sdf(P), float)
        i = int(np.argmax(v > 0))
        return P[i]


def crack_lines(solid, rng, n, L, front=True):
    """石头面上几道短短的折线裂纹"""
    out = []
    for _ in range(n):
        d = rng.normal(size=3) * (1, 1, .6)
        d[1] = -abs(d[1]) - .5 if rng.random() < .6 else abs(d[1]) + .5
        p0 = solid.surface(d)
        n_ = unit(d)
        u = rng.normal(size=3) + V3(0, 0, .8); u = unit(u - n_ * (u @ n_)); v = np.cross(n_, u)
        l = L * rng.uniform(.6, 1.1)
        out.append((np.array([p0 - u * l * .5, p0 + v * l * rng.uniform(-.16, .16), p0 + u * l * .28 + v * l * .05, p0 + u * l * .5 + v * l * rng.uniform(-.2, .2)]), rng.uniform(.0020, .0029)))
    return out


def paint_cracks(P, out, cracks, ink, amt=.8):
    for q, w in cracks:
        c = q.mean(0); R = np.linalg.norm(q - c, axis=1).max() + .012
        on = np.where(np.linalg.norm(P - c, axis=1) < R)[0]
        if not len(on):
            continue
        p = P[on]; best = np.full(len(on), 9.); tt = np.zeros(len(on)); k = len(q) - 1
        for i in range(k):
            a, b = q[i], q[i + 1]; e = b - a
            t = np.clip((p - a) @ e / max(e @ e, 1e-9), 0, 1)
            d = np.linalg.norm(p - a - t[:, None] * e, axis=1)
            tt = np.where(d < best, (i + t) / k, tt); best = np.minimum(best, d)
        ww = w * (.35 + .65 * np.sin(np.pi * np.clip(tt, .02, .98)) ** .6)
        out[on] = mix(out[on], ink, (line(best, ww, .0014) * amt)[:, None])


class Stone(Solid):
    """一块凿出来又磨圆的石头 / 冰块：十几刀切出来的凸块；哪一刀朝哪边记着，上色时按刀面分明暗、棱上画亮线"""

    def __init__(self, at, size, rot=(0, 0, 0), seed=1, p=3.2, rnd=.020, jit=.09, flat=False, cracks=None, pal=None, edges=5, chip=(.94, 1.0)):
        rng = np.random.default_rng(seed)
        r = np.asarray(size, float)
        a = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]
        a += [(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1) if not (flat and z < 0)]
        E = [(0, y, z) for y in (-1, 1) for z in (-1, 1)] + [(x, 0, z) for x in (-1, 1) for z in (-1, 1)] + [(x, y, 0) for x in (-1, 1) for y in (-1, 1)]
        E = [e for e in E if not (flat and e[2] < 0)]
        if edges and min(r) > .045:
            a += [E[i] for i in rng.permutation(len(E))[:edges]]
        a = np.array(a, float)
        n = unit(a / r * r.min() + rng.normal(0, jit, a.shape))
        q = p / (p - 1)
        h = np.sum(np.abs(n * r) ** q, 1) ** (1 / q) * rng.uniform(chip[0], chip[1], len(n))
        if flat:
            n[5], h[5] = (0, 0, -1), r[2]
        R = rot_mat(rot)
        self.R, self.r = R, r
        self.c, self.n, self.h, self.k = np.asarray(at, float), n @ R.T, h, rnd * .42
        e = (np.abs(R) @ r) * 1.12 + .01
        self.bbox = (self.c - e, self.c + e)
        self.pal = pal
        self.lit = self.n @ SUN + rng.uniform(-.09, .09, len(n))
        self.small = min(1., r.min() / .06)
        k = int(round(2 * (r.min() > .050) + (r.max() > .10))) if cracks is None else cracks
        self.cracks = crack_lines(self, rng, k, min(.055, r.max() * .55)) if k else []

    def mirror(self, seed=1):
        """另一边的同一块石头（裂纹换一换，不要左右一模一样）"""
        import copy
        q = copy.copy(self); f = V3(-1, 1, 1)
        q.c, q.n = self.c * f, self.n * f
        q.bbox = (np.minimum(self.bbox[0] * f, self.bbox[1] * f), np.maximum(self.bbox[0] * f, self.bbox[1] * f))
        q.R = np.diag(f) @ self.R @ np.diag(f)
        q.cracks = crack_lines(q, np.random.default_rng(seed), len(self.cracks), min(.055, self.r.max() * .55)) if self.cracks else []
        return q

    def planes(self, P):
        return (np.asarray(P, float) - self.c) @ self.n.T - self.h

    def sdf(self, P):
        a = (np.asarray(P, F32) - self.c.astype(F32)) @ self.n.T.astype(F32) - self.h.astype(F32)
        m = a.max(-1, keepdims=True)
        a -= m; a /= F32(self.k)
        return m[..., 0] + np.log(np.exp(np.maximum(a, -14, out=a), out=a).sum(-1)) * F32(self.k)

    def paint(self, P, col):
        g = self.pal
        a = self.planes(P); idx = np.arange(len(a))
        j = a.argmax(1); top = a[idx, j].copy(); a[idx, j] = -9
        j2 = a.argmax(1)
        s = np.sqrt(np.maximum(1 - np.sum(self.n[j] * self.n[j2], 1) ** 2, .05))
        gap = (top - a[idx, j2]) / s                                   # 离这条棱多远（贴着面量）
        tone = np.stack([mix(mix(rgb(g['mid']), rgb(g['hi']), self.small * float(smoothstep(.40, .62, v))),
                             rgb(g['lo']), self.small * float(smoothstep(.02, -.30, v))) for v in self.lit])
        w = (smoothstep(-.006, .006, gap) * .5 + .5)[:, None]
        t = tone[j] * w + tone[j2] * (1 - w)
        up = np.maximum(self.lit[j], self.lit[j2])
        lite = line(gap, g.get('edge_w', .0022), .0018) * smoothstep(.12, .42, up) * g.get('edge', .55) * self.small
        t = mix(t, g['shine'], lite[:, None])
        if 'glint' in g and self.small >= .95:
            t = g['glint'](self, P, j, t)
        if self.cracks:
            paint_cracks(P, t, self.cracks, g['crack'], g.get('crack_a', .8))
        return t


class Smooth(Solid):
    """圆鼓鼓的光面块：p=2 是椭球，越大越方；bar=True 是上下平头的桶（taper：下面比上面宽几成）"""

    def __init__(self, at, size, rot=(0, 0, 0), p=2.6, bar=False, taper=0., rnd=.016, pal=None, paint=None, cracks=0, seed=1, shell=None):
        self.c, self.r, self.R = np.asarray(at, float), np.asarray(size, float), rot_mat(rot)
        self.p, self.bar, self.taper, self.rnd, self.pal, self._paint, self.shell = p, bar, taper, rnd, pal, paint, shell
        e = np.abs(self.R) @ (self.r * (1 + abs(taper))) + .012
        self.bbox = (self.c - e, self.c + e)
        rng = np.random.default_rng(seed)
        self.cracks = crack_lines(self, rng, cracks, min(.05, self.r.max() * .5)) if cracks else []

    def loc(self, P):
        return (np.asarray(P, float) - self.c) @ self.R

    def sdf(self, P):
        q = self.loc(P)
        if self.bar:
            k = 1 - self.taper * q[..., 2] / self.r[2]
            a = np.abs(q[..., :2] / (self.r[:2] * np.maximum(k, .2)[..., None]))
            g = np.sum(a ** self.p, -1) ** (1 / self.p)
            d = (g - 1) * self.r[:2].min() * np.maximum(k, .2)
            return smax(d, np.abs(q[..., 2]) - self.r[2], self.rnd).astype(F32)
        a = np.abs(q / self.r) + 1e-6
        g = np.sum(a ** self.p, -1) ** (1 / self.p)
        dg = np.linalg.norm(a ** (self.p - 1) / self.r, axis=-1) * g ** (1 - self.p)
        d = (g - 1) / np.maximum(dg, 1e-3)
        if self.shell is not None:
            d = smax(d, self.shell(P), .010)
        return np.clip(d, -.3, .6).astype(F32)

    def paint(self, P, col):
        t = self._paint(self, P, col) if self._paint else np.array(col, float)
        if self.cracks:
            paint_cracks(P, t, self.cracks, self.pal['crack'], self.pal.get('crack_a', .8))
        return t


class Tube(Solid):
    """一根粗细会变的软条（长着苔藓的眉毛、铁环）"""

    def __init__(self, pts, r, paint, bump=0.):
        P = catmull(pts, 40); self.P, self.rr = P, np.interp(np.linspace(0, 1, 40), np.linspace(0, 1, len(r)), r)
        self.c, self._paint, self.bump = P.mean(0), paint, bump
        self.bbox = (P.min(0) - max(r) * 1.3 - .01, P.max(0) + max(r) * 1.3 + .01)

    def sdf(self, P):
        P = np.asarray(P, float); best = np.full(P.shape[:-1], 9.)
        for i in range(len(self.P) - 1):
            a, e = self.P[i], self.P[i + 1] - self.P[i]
            t = np.clip((P - a) @ e / (e @ e), 0, 1)
            best = np.minimum(best, np.linalg.norm(P - a - t[..., None] * e, axis=-1) - (self.rr[i] * (1 - t) + self.rr[i + 1] * t))
        if self.bump:
            best = best - self.bump * wob(P, 46.)
        return best.astype(F32)

    def paint(self, P, col):
        return self._paint(self, P, col)


def wob(P, f):
    """-1..1 的软疙瘩"""
    return np.sin(P[..., 0] * f + 1.3) * np.sin(P[..., 1] * f * .93 + .4) * np.sin(P[..., 2] * f * 1.07 + 2.1)


def smin_all(over, P, k):
    v = None
    for o in over:
        d = np.asarray(o.sdf(P), float)
        v = d if v is None else -smax(-v, -d, k)
    return v


class Cap:
    LOW = -.021                                                             # 下沿这么宽的一条是深色

    """盖在石头上的一层苔藓 / 积雪：over 是底下的几块；下沿是一滴一滴圆圆的（中间往下垂、两滴之间往上尖）。
    c、r：帽子的中心和椭圆半径（只用来算绕一圈的角度）；edge：下沿离 c 多高；amp：滴下来多长；n：几滴；tilt：(绕 X, 绕 Y) 歪多少度"""

    def __init__(self, over, c, r, edge, amp=.030, n=9, tilt=(0, 0), t=.011, bump=.005, seed=1, pal=None, flecks=5, clip=None, k=.022, under=1.):
        rng = np.random.default_rng(seed); self.k, self.under = k, under
        self.over, self.c, self.r, self.edge, self.t, self.bump, self.pal, self.clip = over, np.asarray(c, float), np.asarray(r, float), edge, t, bump, pal, clip
        self.R = rot_mat((tilt[0], tilt[1], 0))
        w = rng.uniform(.65, 1.35, n); br = np.r_[0, np.cumsum(w)] / w.sum()
        dep = rng.uniform(.35, 1.15, n)
        self.th = np.linspace(0, 1, 720, endpoint=False); T = np.zeros(720); T2 = np.zeros(720)
        for i in range(n):
            on = (self.th >= br[i]) & (self.th < br[i + 1]); u = (self.th[on] - br[i]) / (br[i + 1] - br[i])
            T[on] = -amp * dep[i] * np.sin(np.pi * u) ** .62
            T2[on] = -amp * .55 * rng.uniform(.4, 1.1) * np.sin(np.pi * u) ** .8
        self.T, self.T2, self.ph = T, T2, rng.uniform(0, 1)
        self.lo = np.min([o.bbox[0] for o in over], 0) - t - bump; self.hi = np.max([o.bbox[1] for o in over], 0) + t + bump
        self.bbox = (self.lo, self.hi)
        self.flecks = []
        for _ in range(flecks):
            d = self.R @ unit(V3(rng.normal(), rng.normal() - .3, rng.uniform(.5, 1.6)))
            s = np.linspace(0, .4, 300); P = self.c + s[:, None] * d
            v = np.asarray(self.sdf(P)); i = np.argmax(v > 0) if (v <= 0).any() else 0
            if i:
                self.flecks.append((P[i], rng.uniform(.0045, .0085), rng.random() < .62))

    def loc(self, P):
        q = (np.asarray(P, float) - self.c) @ self.R
        a = (np.arctan2(q[..., 1] / self.r[1], q[..., 0] / self.r[0]) / (2 * np.pi) + self.ph) % 1.
        return q, np.interp(a, self.th, self.T, period=1.), np.interp((a + .07) % 1., self.th, self.T2, period=1.)

    def region(self, P):
        """离下沿多远：负 = 在苔藓里"""
        q, e, _ = self.loc(P)
        v = self.edge + e - q[..., 2]
        return v if self.clip is None else np.maximum(v, self.clip(np.asarray(P, float)))

    def up(self, P, q):
        return unit(q / self.r)[:, 2]

    def sdf(self, P):
        P = np.asarray(P, float)
        b = smin_all(self.over, P, self.k) - self.t - self.bump * wob(P, 58.)
        return smax(b, self.region(P), .010).astype(F32)

    def paint(self, P, nrm, out, own):
        """own：这一点最近的东西是不是这层苔藓自己或者它底下的石头"""
        g = self.pal
        q, e, e2 = self.loc(P)
        reg = self.region(P)
        near = smin_all(self.over, P, self.k)
        on = own & (near < self.t + self.bump + .014)
        ink = line(np.abs(reg - .0032), .0052, .0016) * on                 # 下沿一道深描线
        ins = smoothstep(.0014, -.0014, reg) * on
        up = self.up(P, q)                                         # 按位置分明暗（用面的法线会一格一格的）
        k = up + .20 * wob(P, 34.) + .12 * wob(P, 71.)
        t = mix(rgb(g['mid'])[None], g['hi'], smoothstep(.50, .56, k)[:, None])
        low = np.maximum(smoothstep(self.LOW * g.get('low', 1.), self.LOW * g.get('low', 1.) + .004, reg + e2 * .55 + .004), smoothstep(.02, -.06, k) * self.under)      # 下沿和背光处的深色
        t = mix(t, g['lo'], low[:, None])
        for p0, rr, lite in self.flecks:
            d = np.linalg.norm((P - p0) * (1, 1, 1.5), axis=1)
            t = mix(t, g['fleck'] if lite else g['lo'], (smoothstep(rr + .0012, rr - .0012, d) * .9)[:, None])
        out = mix(out, g['ink'], ink[:, None])
        return mix(out, t, ins[:, None])


class Collar(Cap):
    """脚背上绕一圈的苔藓：上沿、下沿都是一滴一滴的；z0(P)、z1(P) 是下沿和上沿的高度"""

    LOW = -.007

    def __init__(self, over, c, r, z0, z1, **k):
        self.z0, self.z1 = z0, z1
        super().__init__(over, c, r, 0., **k)

    def region(self, P):
        P = np.asarray(P, float); q, e, e2 = self.loc(P)
        return np.maximum(self.z0(P) + e - P[..., 2], P[..., 2] - self.z1(P) - e2 * .6)

    def up(self, P, q):
        a, b = self.z0(P), self.z1(P)
        return np.clip((P[:, 2] - a) / (b - a), 0, 1) * .55 + .28


class Dot(Cap):
    """石头上零星一小坨苔藓 / 雪点"""

    def __init__(self, over, d, r, c=None, t=.006, pal=None, sq=(1, 1, 1.35)):
        self.over, self.t, self.bump, self.pal, self.k = [over], t, 0., pal, .01
        self.c = over.surface(d, c); self.rr, self.sq = r, np.asarray(sq, float)
        self.bbox = (self.c - r * 1.6 - .01, self.c + r * 1.6 + .01)

    def region(self, P):
        return np.linalg.norm((np.asarray(P, float) - self.c) / self.sq, axis=-1) - self.rr

    def paint(self, P, nrm, out, own):
        g = self.pal; reg = self.region(P)
        near = np.asarray(self.over[0].sdf(P), float)
        on = own & (near < .02)
        out = mix(out, g['ink'], (line(np.abs(reg - .0020), .0040, .0014) * on)[:, None])
        t = mix(rgb(g['mid'])[None], g['hi'], smoothstep(-.001, .001, (P - self.c) @ V3(-.4, 0, 1) + .1 * self.rr)[:, None])
        return mix(out, t, (smoothstep(.0012, -.0012, reg) * on)[:, None])


class Band:
    """箍在外面的一圈铁带子：绕 axis（局部 Z）一圈，宽 w、鼓出来 t"""

    def __init__(self, over, c, axis, w, t=.011, pal=None, clip=None, roll=0.):
        from kit.rock import frame_of
        self.over, self.c, self.w, self.t, self.pal, self.clip = over, np.asarray(c, float), w, t, pal, clip
        self.R = np.asarray(frame_of(axis, roll), float)
        self.bbox = (np.min([o.bbox[0] for o in over], 0) - t, np.max([o.bbox[1] for o in over], 0) + t)

    def region(self, P):
        v = np.abs((np.asarray(P, float) - self.c) @ self.R[:, 2]) - self.w / 2
        return v if self.clip is None else np.maximum(v, self.clip(np.asarray(P, float)))

    def sdf(self, P):
        P = np.asarray(P, float)
        return smax(np.min([np.asarray(o.sdf(P), float) for o in self.over], 0) - self.t, self.region(P), .007).astype(F32)

    def at(self, deg):
        """绕一圈第几度外表面上的点和朝外的方向（钉铆钉用）"""
        a = math.radians(deg); d = self.R @ V3(math.cos(a), math.sin(a), 0)
        s = np.linspace(.6, 0, 1200); P = self.c + s[:, None] * d
        v = np.min([np.asarray(o.sdf(P), float) for o in self.over], 0) - self.t
        i = int(np.argmax(v < 0)); p = P[i]; e = 2e-3
        g = V3([float(np.min([o.sdf((p + e * k)[None])[0] for o in self.over]) - np.min([o.sdf((p - e * k)[None])[0] for o in self.over])) for k in np.eye(3)])
        return p, unit(g)

    def paint(self, P, nrm, out, own):
        g = self.pal; reg = self.region(P)
        near = np.min([np.asarray(o.sdf(P), float) for o in self.over], 0)
        on = own & (near < self.t + .012)
        z = (P - self.c) @ self.R[:, 2]
        out = mix(out, g['ink'], (line(np.abs(reg - .0028), .0042, .0014) * on)[:, None])
        t = g['tone'](P, nrm)
        t = mix(t, g['shine'], (line(np.abs(z - self.w * .5 + .0062), .0018, .0014) * .75)[:, None])
        return mix(out, t, (smoothstep(.0012, -.0012, reg) * on)[:, None])


class Hoop(Band):
    """真正的一圈铁箍：绕着 over 走一圈的规整带子（不进大模型，边是直的）。arc=(起,止) 度就只做一段"""

    def __init__(self, over, c, axis, w, t=.012, pal=None, n=14, arc=None, roll=0.):
        super().__init__(over, c, axis, w, t, pal, None, roll)
        self.n, self.arc = n, arc

    def ray(self, a, z, reach=.42):
        d = self.R @ V3(math.cos(a), math.sin(a), 0); o = self.c + self.R[:, 2] * z
        s = np.linspace(reach, 0, 700); P = o + s[:, None] * d
        v = np.min([np.asarray(q.sdf(P), float) for q in self.over], 0)
        return float(s[int(np.argmax(v < 0))]) if (v < 0).any() else 0.

    def rings(self):
        if not hasattr(self, '_r'):
            a0, a1 = (0., 360.) if self.arc is None else self.arc
            A = np.radians(np.linspace(a0, a1, self.n + (0 if self.arc is None else 1), endpoint=self.arc is not None)); h = self.w / 2
            self._r = (A, np.array([max(self.ray(a, -h), self.ray(a, -h * .5)) for a in A]), np.array([max(self.ray(a, h), self.ray(a, h * .5)) for a in A]))
        return self._r

    def at(self, deg):
        """箍的外表面上第几度（照做出来的那几个平面算，铆钉才贴得住）"""
        A, lo, hi = self.rings(); D = np.stack([np.cos(A), np.sin(A), 0 * A], 1) @ self.R.T
        X = self.c + D * ((lo + hi) / 2 + self.t)[:, None]; a = math.radians(deg); k = len(A)
        seg = [(i, (i + 1) % k) for i in range(k if self.arc is None else k - 1)]
        i, j = min(seg, key=lambda e: abs((math.atan2(*(((D[e[0]] + D[e[1]]) @ self.R)[[1, 0]])) - a + math.pi) % (2 * math.pi) - math.pi))
        d = self.R @ V3(math.cos(a), math.sin(a), 0); e = X[j] - X[i]
        n = unit(np.cross(e, self.R[:, 2])); n = n if n @ d > 0 else -n
        return self.c + d * float((X[i] - self.c) @ n / max(d @ n, .2)), n

    def shadow(self, ctx, col):
        """底下那块铁板上，箍的两边各一道深线（ctx/col 是大模型的）"""
        P = np.asarray(ctx.pos, float); q = P - self.c
        near = np.min([np.asarray(o.sdf(P), float) for o in self.over], 0) < .010
        if self.arc:
            a = np.degrees(np.arctan2(q @ self.R[:, 1], q @ self.R[:, 0])); m = (self.arc[0] + self.arc[1]) / 2
            near = near & (np.abs((a - m + 180) % 360 - 180) < (self.arc[1] - self.arc[0]) / 2 + 2)
        reg = np.abs(q @ self.R[:, 2]) - self.w / 2
        return mix(np.asarray(col, float), self.pal['ink'], (smoothstep(.0062, .0040, reg) * near)[:, None])

    def build(self, m, name, bone=None, w=None, extra=(), line_=.8):
        """剖面四点：下沿贴肉、下外沿、上外沿、上沿贴肉"""
        full, h = self.arc is None, self.w / 2
        A, lo, hi = self.rings()
        V, N, F = [], [], []
        for a, l_, u_ in zip(A, lo, hi):
            d = self.R @ V3(math.cos(a), math.sin(a), 0); z = self.R[:, 2]
            for r, zz, nn in ((l_ - .012, -h, -z * .9 + d * .5), (l_ + self.t, -h + .003, d - z * .45), (u_ + self.t, h - .003, d + z * .45), (u_ - .012, h, z * .9 + d * .5)):
                V.append(self.c + d * r + z * zz); N.append(unit(nn))
        k = len(A)
        for i in range(k if full else k - 1):
            j = (i + 1) % k
            for q in range(3):
                x, y, u, v = i * 4 + q, j * 4 + q, j * 4 + q + 1, i * 4 + q + 1
                F += [[x, y, u], [x, u, v]]
        if not full:
            F += [[0, 1, 2], [0, 2, 3]]; b = (k - 1) * 4; F += [[b, b + 2, b + 1], [b, b + 3, b + 2]]
        g = self.pal

        def tone(ctx, col):
            P = np.asarray(ctx.pos, float); z = (P - self.c) @ self.R[:, 2]
            t = g['tone'](P, np.asarray(ctx.nrm, float))
            t = mix(t, g['shine'], (line(np.abs(z - h + .0085), .0022, .0016) * .8)[:, None])
            t = mix(t, g['ink'], (smoothstep(h - .0050, h - .0032, np.abs(z)) * .92)[:, None])
            for f in extra:
                t = f(ctx, t)
            return t
        p = Part(name, np.array(V), F, Skin(g['ink'], tone, shade=.2), n=np.array(N), bone=bone, line=line_, dense=1.1)
        flatten(p)
        if w:
            p.w = {b_: np.full(len(p.v), v_, F32) for b_, v_ in w.items()}; p.bone = None
        m.add(p)
        return p


def lathe(name, pts, radii, axes, tone, bone, n=10, dense=1., line_=.8, nz=None):
    """顺着一串圆心转出来的规整零件（角、圆盘）：pts 圆心，axes 每一圈朝哪，radii 半径；头尾半径小的收成尖/封平"""
    from kit.rock import frame_of
    V, N, F = [], [], []; k = len(pts); P = [V3(*p) for p in pts]
    for i in range(k):
        R = np.asarray(frame_of(axes[i] if np.ndim(axes[0]) else axes), float)
        a, b = max(i - 1, 0), min(i + 1, k - 1)
        run = float((P[b] - P[a]) @ R[:, 2]); dr = radii[b] - radii[a]
        for j in range(n):
            t = 2 * math.pi * (j + .5) / n; d = R @ V3(math.cos(t), math.sin(t), 0)
            V.append(P[i] + d * radii[i]); N.append(unit(d * max(run, 1e-4) - R[:, 2] * dr))
    for i in range(k - 1):
        for j in range(n):
            q = (j + 1) % n; a, b, c, e = i * n + j, i * n + q, (i + 1) * n + q, (i + 1) * n + j
            F += [[a, b, c]] + ([[a, c, e]] if radii[i + 1] > .0025 else [])
    if radii[-1] > .0025:
        V.append(P[-1]); N.append(np.asarray(frame_of(axes[-1] if np.ndim(axes[0]) else axes), float)[:, 2])
        F += [[(k - 1) * n + j, (k - 1) * n + (j + 1) % n, len(V) - 1] for j in range(n)]
    p = Part(name, np.array(V), F, Skin('#888888', tone, shade=.2), n=np.array(N), bone=bone, line=line_, dense=dense)
    flatten(p)
    return p


def near_sdf(s, P, pad=.035):
    """只在它的盒子附近细算，远处一律当 9（上色时一百万个点，全算太慢）"""
    out = np.full(len(P), 9.)
    if hasattr(s, 'bbox'):
        on = np.where(np.all((P > np.asarray(s.bbox[0]) - pad) & (P < np.asarray(s.bbox[1]) + pad), 1))[0]
    else:
        on = np.arange(len(P))
    if len(on):
        out[on] = np.asarray(s.sdf(P[on]), float)
    return out


def paint_all(solids, covers, near, ink, seam_w=.0100, extra=()):
    """整组的颜色：先每一块自己的，再画石缝，再盖苔藓；near 是别组挨着的石块（只画接触线）"""
    def layer(ctx, col):
        P = np.asarray(ctx.pos, float)
        D = np.stack([near_sdf(s, P) for s in solids], 1)
        i0 = D.argmin(1); d0 = D[np.arange(len(P)), i0]
        out = np.array(col, float); nrm = np.asarray(ctx.nrm, float)
        for i, s in enumerate(solids):
            on = np.where(i0 == i)[0]
            if len(on):
                out[on] = s.paint(P[on], out[on])
        # 石缝：离旁边那块的交线大约多远，按两面夹角收
        G = []
        e = 1.5e-3
        far = np.full(len(P), 9.)
        for i, s in enumerate(solids):
            on = np.where((i0 != i) & (D[:, i] - d0 < .030))[0]
            if not len(on):
                continue
            g = np.stack([(np.asarray(s.sdf(P[on] + e * k), float) - np.asarray(s.sdf(P[on] - e * k), float)) for k in np.eye(3)], 1)
            bend = np.sqrt(np.maximum(1 - np.sum(unit(g) * nrm[on], 1) ** 2, .10))
            far[on] = np.minimum(far[on], (D[on, i] - np.maximum(d0[on], -.004)) / bend / max(s.seam, .05))
        out = mix(out, ink, smoothstep(seam_w + .0022, seam_w - .0022, far)[:, None])
        for c in covers:
            on = np.where(np.all((P > c.bbox[0] - .012) & (P < c.bbox[1] + .012), 1))[0]
            if len(on):
                out[on] = c.paint(P[on], nrm[on], out[on], np.ones(len(on), bool))
        if near:
            d = np.min([near_sdf(s, P) for s in near], 0)
            out = mix(out, ink, smoothstep(.0075, .0035, d)[:, None])
        for f in extra:
            out = f(ctx, np.asarray(out, F32))
        return np.asarray(out, F32)
    return layer


def crumbs(p, few=8):
    """石块之间的空隙里会剩几片碎三角（从外面看不见）：不连着大块的都扔掉"""
    F = [[int(i) for i in f] for f in p.f]; _, w = np.unique(np.round(np.asarray(p.v, float) * 2000).astype(int), axis=0, return_inverse=True)
    w = w.ravel(); g = np.arange(w.max() + 1)

    def top(a):
        while g[a] != a:
            g[a] = g[g[a]]; a = g[a]
        return a
    for f in F:
        for i in f[1:]:
            g[top(w[i])] = top(w[f[0]])
    r = [top(w[f[0]]) for f in F]; n = {}
    for a in r:
        n[a] = n.get(a, 0) + 1
    p.f = [f for f, a in zip(F, r) if n[a] > few]


def group(m, name, solids, covers=(), bone='body', tris=600, near=(), ink='#2a1b16', core=(), both=False, voxel=.0090, dense=1., k=.004,
          shade=.45, w=None, extra=(), seam_w=.0100, bones=None):
    """一组石块融成一个零件。core：只为了补里面的空，涂成深色"""
    c = Clay(k=k)
    first = True
    allb = list(solids) + list(core)
    for i, s in enumerate(allb):
        c.sdf(s.sdf, s.bbox, bone=(bones or {}).get(i, bone), k=0. if first else k, name='s%d' % i)
        first = False
    for i, q in enumerate(covers):
        c.sdf(q.sdf, q.bbox, bone=bone, k=.002, name='c%d' % i)
    p = c.build(name, Skin(ink, paint_all(allb, list(covers), list(near), ink, seam_w, extra), shade=shade), tris=tris, face=False, voxel=voxel)
    p.dense = dense
    crumbs(p)
    flatten(p)
    if w:
        p.w = {b: np.full(len(p.v), v, np.float32) for b, v in w.items()}
        p.bone = None
    else:
        p.bone, p.w = (bone, None) if not bones else (None, p.w)
    m.add(p, both=both)
    return p


def glints(col='#ffffff', amt=.85, every=.55):
    """冰面上斜着的白反光：朝前朝上的大面，一长一短两道"""
    def f(st, P, j, t):
        for i in np.unique(j):
            if not (-.05 < st.lit[i] < .85) or (math.sin(i * 7.3 + st.c[0] * 31 + st.c[2] * 57) * .5 + .5) > every:
                continue
            n = st.n[i]
            if abs(n[2]) > .8:
                continue
            on = np.where(j == i)[0]
            e1 = unit(np.cross(n, (0, 0, 1.))); e2 = np.cross(e1, n); e2 = e2 * np.sign(e2[2])
            c = P[on].mean(0); q = P[on] - c; L = min(.030, .30 * st.r.min() + .006)
            u = q @ unit(e1 * .62 + e2 * .78); v = q @ unit(e1 * .78 - e2 * .62)
            m = np.maximum(line(np.abs(v + .004), .0040, .0014) * line(np.abs(u), L, .002),
                           line(np.abs(v - .0085), .0019, .0012) * line(np.abs(u - .004), L * .7, .002))
            t[on] = mix(t[on], col, (m * amt)[:, None])
        return t
    return f


def dark(at, r, ink):
    """补在关节里的深色芯子"""
    return Smooth(at, r, p=2., paint=lambda s, P, col: np.repeat(rgb(ink)[None].astype(float), len(P), 0))


def flipx(s):
    """左右翻一份（只用来算接触线）"""
    class F(Solid):
        def sdf(self, P):
            return s.sdf(np.asarray(P, float) * (-1, 1, 1))
    f = F(); f.c = s.c * (-1, 1, 1)
    a, b = s.bbox[0] * (-1, 1, 1), s.bbox[1] * (-1, 1, 1); f.bbox = (np.minimum(a, b), np.maximum(a, b))
    return f


def rig(m):
    m.bone('body', None, (0, .02, .36), (0, .01, .70))
    m.bone('head', 'body', (0, -.03, .76), (0, -.07, .98))
    m.bone('arm.L', 'body', (.275, .030, .715), (.400, -.03, .29), both=True)
    m.bone('leg.L', None, (.130, .012, .375), (.180, -.02, .02), both=True)


def glow_eyes(m, head, base, draw, skin_col, z=.861, gap=.043, size=(.058, .034), glow=.9, off=.0040):
    """眼睛贴在 base（几块实心）上，不贴在整个脑袋上：眉毛、下巴鼓出来，贴片会被带得歪掉"""
    c = Clay(k=.004)
    for b in base:
        c.sdf(b.sdf, b.bbox, bone='head', k=.004)
    f = c.build('eyebase', Skin(skin_col), tris=900, face=False, voxel=.0075); f.bone, f.w = 'head', None
    at = (0, -.22, z)
    face(m, f, style='bead', at=at, size=(size[0] * .8, size[1] * .8), gap=gap, iris=skin_col, pupil=skin_col, rim=skin_col,
         mouth=None, cheek=None, brow=None, nose=None, skin_col=skin_col)
    own_eyes(m, f, at, gap, size, draw, offset=off, glow=glow, dense=3.2, tex=144)


# ---------- 石头 / 冰的身子（两只共用；数是从四面图和原画量的） ----------

def golem(m, pal, cpal, ink, gem=(), gem_paint=(), head_extra=(), crackless=False, tris=(1180, 210, 520, 520, 620), brow=None, eye_z=.861):
    """pal：石块的颜色；cpal：苔藓 / 积雪的颜色；gem：胸口跟身子融在一起的东西（石框）；返回 head 零件和 {名字: 石块}"""
    S = lambda at, size, rot=(0, 0, 0), seed=1, **k: Stone(at, size, rot, seed, pal=pal, **k)
    two = lambda *a, **k: (lambda s: [s, s.mirror(a[3] + 100)])(S(*a, **k))
    cap = lambda *a, **k: Cap(*a, pal=cpal, **k)
    dot = lambda *a, **k: Dot(*a, pal=cpal, **k)
    m1 = lambda s: flipx(s)
    # 身子
    pec = two((.107, -.066, .642), (.108, .092, .094), (6, 6, 10), 1, p=3.0, rnd=.026)
    back = two((.104, .076, .694), (.122, .102, .100), (0, 6, -6), 2, p=3.0, rnd=.026) + two((.094, .068, .588), (.110, .092, .078), (0, 16, -4), 12, p=3.0, rnd=.024)
    rib = two((.142, -.010, .530), (.056, .094, .060), (0, 16, 0), 3)
    rib2 = two((.126, -.012, .464), (.060, .094, .046), (0, 8, 0), 4)
    belly = S((0, -.088, .486), (.100, .068, .074), (0, 0, 0), 5, p=3.0, rnd=.024)
    loin = two((.068, .062, .506), (.080, .074, .070), (0, 0, -6), 6)
    hip = two((.118, -.018, .412), (.070, .096, .047), (0, -5, 6), 7)
    crotch = S((0, -.074, .364), (.066, .058, .080), (0, 0, 0), 8, p=3.4)
    rump = S((0, .044, .386), (.138, .082, .078), (0, 0, 0), 9, p=3.2, rnd=.024)
    hump = S((0, .066, .784), (.196, .116, .108), (0, 0, 0), 10, p=2.5, rnd=.03, cracks=0, edges=12)
    sh = S((.297, .020, .740), (.118, .126, .120), (0, 14, 0), 21, p=3.1, rnd=.030)
    legs_near = [S((.136, .012, .316), (.090, .090, .106), (0, -10, 0), 41)]
    body = pec + back + rib + rib2 + [belly] + loin + hip + [crotch, rump, hump] + list(gem)
    waist = lambda P: np.maximum(.040 - np.abs(P[..., 0]) * 1., np.abs(P[..., 1] + .0) - 9)         # 腰前后正中不长：左右各一片
    covers = [
        cap([hump] + back + pec, (0, .066, .784), (.194, .115, .10), -.050, amp=.040, n=12, tilt=(5, 0), seed=5, t=.014, bump=.010, flecks=9, under=0.,
            clip=lambda P: np.minimum(.118 - np.abs(P[..., 0]) + .10 * (P[..., 2] - .72) + .010 * np.sin(P[..., 2] * 70 + P[..., 0] * 20), -.02 - P[..., 1])),
        cap(hip, (0, -.010, .418), (.180, .115, .05), .010, amp=.026, n=12, seed=14, t=.007, bump=.003, flecks=4, clip=lambda P: .062 - np.abs(P[..., 0]) + .010 * np.sin(P[..., 2] * 90)),
        dot(pec[0], (.10, -1, .42), .0135), dot(pec[1], (-.22, -1, .52), .0120), dot(back[1], (-.10, 1, .02), .0150),
    ]
    near = [sh, m1(sh)] + legs_near + [m1(legs_near[0])]
    core = [dark((0, .0, .60), (.125, .070, .16), ink), dark((0, -.030, .760), (.095, .085, .080), ink), dark((0, .02, .42), (.120, .080, .07), ink)]
    m.torso = group(m, 'torso', body, covers, 'body', tris[0], near, ink, core, extra=gem_paint, dense=1.02, voxel=.0088)
    # 肩
    for b, s_, q, sd in (('arm.L', 'L', sh, 6), ('arm.R', 'R', sh.mirror(121), 9)):
        sg = 1 if s_ == 'L' else -1
        cv = [cap([q], (sg * .297, .020, .740), (.118, .126, .1), .022, amp=.050, n=9, tilt=(-4, sg * 8), seed=sd, t=.013, bump=.010, flecks=8),
              dot(q, (sg * .30, -1, -.10), .0110), dot(q, (sg * .60, -.9, -.17), .0090)]
        group(m, 'shoulder.' + s_, [q], cv, b, tris[1], [], ink, w={b: .30, 'body': .70}, voxel=.0088)
    # 胳膊
    arm = [S((.332, .022, .598), (.074, .080, .080), (0, -14, 0), 31, p=3.0),
           S((.356, .076, .532), (.046, .046, .052), (0, -10, 0), 32),
           S((.400, .000, .456), (.105, .110, .120), (4, -9, 0), 33, p=3.7, rnd=.024),
           S((.422, -.022, .286), (.095, .092, .080), (0, -4, 0), 34, p=3.4),
           S((.341, -.088, .292), (.031, .038, .050), (10, 16, 0), 38, rnd=.014)]
    arm += [S((.371 + .046 * i, -.098 - .006 * (i == 1), .231 - .004 * (i == 1)), (.0265, .042, .055), (14, -3, 0), 35 + i, rnd=.014, cracks=0) for i in range(3)]
    for s_, q, sd in (('L', arm, 51), ('R', [a.mirror(200 + i) for i, a in enumerate(arm)], 57)):
        sg = 1 if s_ == 'L' else -1
        cv = [cap([q[2]], (sg * .400, .000, .466), (.105, .110, .1), .040, amp=.040, n=8, tilt=(-4, sg * 32), seed=sd, t=.012, bump=.009, flecks=6),
              cap([q[3]], (sg * .420, -.022, .294), (.095, .092, .07), .026, amp=.030, n=8, tilt=(-4, sg * 40), seed=sd + 1, t=.010, bump=.005, flecks=4),
              dot(q[2], (sg * -.02, -1, .10), .0125)]
        group(m, 'arm.' + s_, q, cv, 'arm.' + s_, tris[2], [sh if sg > 0 else sh.mirror(121)], ink,
              [dark((sg * .305, .024, .675), (.062, .070, .062), ink)], voxel=.0085, dense=1.04)
    # 腿
    leg = [legs_near[0],
           S((.160, -.074, .234), (.050, .036, .055), (0, -4, 0), 42, rnd=.018, cracks=1),
           S((.190, .008, .140), (.092, .086, .092), (0, -2, 0), 43, p=3.6, rnd=.022),
           S((.200, -.012, .042), (.108, .104, .042), (0, 0, 6), 44, p=3.6, flat=True)]
    leg += [S((.135 + .067 * i, -.120 - .010 * (i == 1), .035), (.039, .046, .035), (0, 0, -8 + 12 * i), 45 + i, rnd=.014, flat=True, cracks=0) for i in range(3)]
    for s_, q, sd in (('L', leg, 71), ('R', [a.mirror(300 + i) for i, a in enumerate(leg)], 76)):
        sg = 1 if s_ == 'L' else -1
        cv = [Collar(q[2:], (sg * .195, -.010, .085), (.100, .110, .05), lambda P: .076 + .10 * np.maximum(P[..., 1] + .02, 0), lambda P: .116 + .10 * np.maximum(P[..., 1] + .02, 0),
                     amp=.017, n=9, seed=sd, t=.0035, bump=0., flecks=0, k=.012, pal=cpal),
              cap([q[1]], (sg * .160, -.074, .238), (.050, .036, .05), .026, amp=.018, n=5, seed=sd + 1, t=.004, bump=0., flecks=0)]
        group(m, 'leg.' + s_, q, cv, 'leg.' + s_, tris[3], [crotch, hip[0], hip[1], rump], ink, [dark((sg * .164, .010, .225), (.060, .066, .05), ink)], voxel=.0085)
    # 脑袋
    skull = S((0, -.052, .880), (.107, .112, .108), (0, 0, 0), 61, p=2.3, rnd=.034, jit=.05, cracks=2, chip=(.97, 1.), edges=12)
    jaw = Stone((0, -.134, .780), (.110, .072, .063), (-3, 0, 0), 62, p=4.2, rnd=.022, jit=.04, pal=pal, cracks=2, edges=8)
    hd = [skull, jaw] + (brow(skull) if brow else [])
    cv = [cap([skull], (0, -.050, .884), (.104, .110, .1), .064, amp=.018, n=10, tilt=(-5, 0), seed=64, t=.012, bump=.008, flecks=6),
          dot(skull, (.50, -1, .45), .0075)]
    head = group(m, 'head', hd, cv, 'head', tris[4], [hump], ink, voxel=.0070, dense=1.75, extra=head_extra)
    return head, dict(pec=pec, back=back, belly=belly, shoulder=sh, skull=skull, jaw=jaw)
