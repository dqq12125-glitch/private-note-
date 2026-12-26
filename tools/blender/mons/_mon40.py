# 第 mon-40 批（列车甲虫、奖杯虎王、插头狮、冬雪鹿、卷角羊）返工时自己用的小工具（下划线开头，all.js 不会把它当怪兽）
import math
import numpy as np
from kit import *
from kit.base import F32, Part
from kit.parts import _sweep_rings, _tube_mesh, _wrap_part
from mons._mon38 import mend, trim_decals, unfold


def crop_ell(col, c, r, prim=None, soft=.0028, rot=0.):
    """一块椭圆的颜色（从正面看），只涂朝前的那一面"""
    a = math.radians(rot); ca, sa = math.cos(a), math.sin(a)

    def f(ctx, cur):
        x, y, z = ctx.pos.T; u, v = np.abs(x) - c[0], z - c[2]
        u, v = u * ca + v * sa, -u * sa + v * ca
        d = (np.hypot(u / r[0], v / r[1]) - 1) * min(r)
        d = np.maximum(d, y - c[1])
        k = aa_mask(d, soft)
        if prim is not None: k = k * np.isin(ctx.prim, list(prim))
        return mix(cur, col, k[:, None])
    return f


def field(col, fn, soft=.0028, alpha=1., prim=None):
    """fn(x, y, z, 法线) 给一个有向距离（负的 = 里面），里面涂 col"""
    def f(ctx, cur):
        x, y, z = ctx.pos.T.astype(float)
        k = aa_mask(np.asarray(fn(x, y, z, ctx.nrm), float), soft) * alpha
        if prim is not None: k = k * np.isin(ctx.prim, list(prim))
        return mix(cur, col, k[:, None])
    return f


def head_first(m, head):
    """脸上贴片透明的地方抄第一个零件的皮色，头要排第一"""
    m.parts.remove(head); m.parts.insert(0, head)


def tube_part(name, pts, r, skin, bone='body', segs=8, samples=12, cap=.4, up=(0, 0, 1), bones=None, ry=None):
    """不走体素的干净管子，法线从中线往外"""
    V, F, UV = _tube_mesh(np.asarray(pts, float), r, ry, segs=segs, samples=samples, round_cap=cap, up=up) if ry is not None else \
        _tube_mesh(np.asarray(pts, float), r, segs=segs, samples=samples, round_cap=cap, up=up)
    return _wrap_part(name, V, F, UV, skin, bone=bone if bones is None else bones[0], bones=bones)


def look_around(cw, deg, nod=0.):
    """待机时慢慢看一眼旁边再回来（两头都是 0，循环接得上）"""
    if cw.name != 'idle': return
    for f in range(1, cw.span + 2):
        q = math.sin(math.pi * (f - 1) / cw.span) ** 6
        add_turn(cw, 'head', f, (0, 0, 1), deg * q)
        if nod: add_turn(cw, 'head', f, (1, 0, 0), nod * q)


def wrap_up(m, dense, lids=('lid',), eyes=('eye',), flat=True):
    """收尾：贴图密度、眼皮减面、贴片剪边、贴图少剪几刀、扶正毛尖的法线"""
    from mons._mon34 import thin_decals
    from mons._ride43 import drop_slivers
    tex_dense(m, dense); thin_decals(m, lids); trim_decals(m, eyes)
    if flat: unfold(m)
    mend(m)
    n = sum(len(p.f) * (2 if len(p.f) and len(p.f[0]) == 4 else 1) for p in m.parts)
    print('PARTS', ' '.join(f'{p.name}:{sum(len(f) - 2 for f in p.f)}' for p in m.parts))


class Cape:
    """一层披着的卷毛：绕一圈的裙子，下沿是一个接一个往下鼓的圆弧（像云朵的边），每个圆弧自己也往外鼓一点。
    lobes = [(从几度, 到几度, 往下多垂几厘米)]，0 度是正前，两边对称写半圈就行（mirror=True）；
    c = (x, y)，rx / ry 半径，zb 下沿多高（正中轴那一点），tilt 每往后 1 米抬高多少，h 裙子多高"""
    def __init__(self, c, rx, ry, zb, tilt, h, lobes, mirror=True, depth=.034, bulge=.018, prof=((.50, 1.), (.84, .62), (1., .24), (.985, .02), (.80, .10)), per=4):
        L = list(lobes)
        if mirror:
            L = [(a, b, d) for a, b, d in L] + [(-b, -a, d) for a, b, d in L if a >= 0]
        self.L = sorted(L); self.c, self.rx, self.ry, self.zb, self.tilt, self.h = c, rx, ry, zb, tilt, h
        self.depth, self.bulge, self.prof, self.per = depth, bulge, prof, per

    def at(self, a):
        """角度 → (这一段里走到哪 -1..1, 下沿往上缩多少)"""
        a = (np.asarray(a, float) - self.L[0][0]) % 360 + self.L[0][0]; t = np.zeros_like(a); up = np.zeros_like(a)
        for p, q, d in self.L:
            k = (a >= p - 1e-6) & (a < q - 1e-6) if q - p < 359 else np.ones(a.shape, bool)
            tt = (a - (p + q) / 2) / ((q - p) / 2); t = np.where(k, tt, t)
            up = np.where(k, -d + (self.depth + d) * (1 - np.sqrt(np.maximum(1 - np.abs(tt) ** 2.4, 0))), up)
        return t, up

    def edge(self, a):
        r = np.radians(a); y = self.c[1] - self.ry * np.cos(r)
        return self.zb + self.tilt * (y - self.c[1]) + self.at(a)[1]

    def part(self, name, skin, bone):
        A = np.concatenate([p + (q - p) * np.arange(self.per) / self.per for p, q, _ in self.L]); r = np.radians(A); t, up = self.at(A)
        z0 = self.edge(A); fat = self.bulge * np.sqrt(np.maximum(1 - t * t, 0)); rings = []
        for i, (k, z) in enumerate(self.prof):
            zz = (z0 - up * min(1, z * 1.6)) + z * self.h; w = fat * (1 if i in (2, 3) else .5 if i == 1 else 0)
            rings.append(np.stack([self.c[0] + (self.rx * k + w) * np.sin(r), self.c[1] - (self.ry * k + w) * np.cos(r), zz], 1))
        V, F, UV = _sweep_rings(rings, cap0=False, cap1=False); V = np.asarray(V, float); F = np.asarray(F)
        # 法线朝外：_sweep_rings 靠体积判断，没封口的裙子自己再认一次
        q = V[F]; n = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); C = np.array([self.c[0], self.c[1], self.zb]); mid = len(self.L) * self.per
        s = (n[mid:2 * mid] * (q[mid:2 * mid].mean(1) - C) * (1, 1, 0)).sum()
        if s < 0: F = F[:, ::-1]
        return _wrap_part(name, V, F, UV, skin, bone=bone)

    def paint(self, shade, line, band=.028, lw=.0028, lh=.050):
        """下沿一弯暗的（跟着圆弧走），两个圆弧中间那道缝往上带一小撇线"""
        def f(ctx, cur):
            x, y, z = ctx.pos.T.astype(float); a = np.degrees(np.arctan2((x - self.c[0]) / self.rx, -(y - self.c[1]) / self.ry)); t, up = self.at(a)
            d = z - (self.zb + self.tilt * (y - self.c[1]) + up)
            cur = mix(cur, shade, aa_mask(d - band - .010 * (1 - t * t), .003)[:, None])
            wid = np.array([min(q - p for p, q, _ in self.L)])[0]; s = (1 - np.abs(t)) * np.radians(wid) * .5 * (self.rx + self.ry) * .5
            return mix(cur, line, aa_mask(np.maximum(s - lw * np.clip(1 - (d - lh * .3) / lh, .2, 1), d - lh), .0022)[:, None])
        return f
