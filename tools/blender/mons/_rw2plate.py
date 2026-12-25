# 第 2 路返工用的私有小工具（硬甲类）：一块一块的甲片——鼓面、一圈亮棱、四周深色的缝；铆钉和划痕画在贴图上，不费三角形。
# 下划线开头，all.js 不当怪兽。只给 irongiant / streetlamp / runegolem / trainbeetle / gearbeetle 用。
import math
import numpy as np
from kit.base import Part, Skin, rgb, mix, smoothstep, unit, swap

V3 = lambda *a: np.array(a if len(a) == 3 else a[0], float)
SUN = unit(np.array([-.18, -.50, .85]))


def rot(deg):
    x, y, z = np.radians(deg)
    cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Rz @ Ry @ Rx


class Ell:
    """方圆之间的鼓面：u = 绕圈角（0 正前 -Y，90 = +X），v = 仰角。p=2 椭球，越大越方"""

    def __init__(self, c, r, tilt=(0, 0, 0), p=2.4):
        self.c, self.r, self.R, self.p = V3(c), V3(r), rot(tilt), p

    def pt(self, u, v):
        a, e = math.radians(u), math.radians(v)
        d = V3(math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))
        t = np.sum(np.abs(d / self.r) ** self.p) ** (-1 / self.p)
        q = d * t
        n = np.sign(q) * np.abs(q / self.r) ** (self.p - 1) / self.r
        return self.c + self.R @ q, unit(self.R @ n)


class Tube:
    """两头 a→b 的筒：u = 绕圈角（0 朝前），v = 沿筒 0..1（可超出一点）。ra / rb = 两头半径（数或 (横, 前后)）；mid = 中间鼓多少"""

    def __init__(self, a, b, ra, rb, p=2.4, mid=0.):
        self.a, self.b = V3(a), V3(b)
        ax = unit(self.b - self.a)
        f = V3(0, -1, 0); f = unit(f - ax * (f @ ax))
        s = unit(np.cross(f, ax))
        if s[0] < 0:
            s = -s
        self.f, self.s, self.p, self.mid = f, s, p, mid
        two = lambda r: np.array(r if np.ndim(r) else (r, r), float)
        self.ra, self.rb = two(ra), two(rb)

    def rad(self, v):
        return (self.ra * (1 - v) + self.rb * v) * (1 + self.mid * math.sin(math.pi * min(max(v, 0), 1)))

    def pt(self, u, v):
        a = math.radians(u); r = self.rad(v)
        dx, dy = math.sin(a), math.cos(a)
        t = (abs(dx / r[0]) ** self.p + abs(dy / r[1]) ** self.p) ** (-1 / self.p)
        x, y = dx * t, dy * t
        nx = math.copysign(abs(x / r[0]) ** (self.p - 1) / r[0], x); ny = math.copysign(abs(y / r[1]) ** (self.p - 1) / r[1], y)
        ln = math.hypot(nx, ny); nx, ny = nx / ln, ny / ln
        ax = self.b - self.a; L = np.linalg.norm(ax)
        slope = float(np.mean(self.rad(min(v + .02, 1)) - self.rad(max(v - .02, 0)))) / (.04 * L)
        n = self.s * nx + self.f * ny - ax / L * slope
        return self.a + ax * v + self.s * x + self.f * y, unit(n)


class Flat:
    """一个平面（给角、牌子用）：u 横、v 竖（世界单位）"""

    def __init__(self, c, x=(1, 0, 0), z=(0, 0, 1)):
        self.c, self.x = V3(c), unit(V3(x))
        z = V3(z); self.z = unit(z - self.x * (z @ self.x)); self.n = unit(np.cross(self.x, self.z))

    def pt(self, u, v):
        return self.c + self.x * u + self.z * v, self.n


class Plates:
    """pals：{名字: dict(face=(暗,中,亮), edge=(暗,中,亮), dark=缝色, ink=铆钉圈色)}"""

    def __init__(self, pals, sun=SUN, back=.8):
        self.names = list(pals); self.pals = pals; self.sun = sun; self.back = back
        self.g = {}
        self.rivets = []           # (点, 法线, 半径, 色板号)
        self.scratch = []          # (p0, p1, 宽, 色板号)
        self.paints = []           # 额外的画法 f(ctx, col, cls) -> col

    # ---------- 攒三角形 ----------
    def _grp(self, key):
        return self.g.setdefault(key, dict(V=[], N=[], F=[], UV=[], FL=[], off=0))

    def _add(self, key, V, N, F, cls, flat, edge=None):
        g = self._grp(key); k = len(g['V'])
        V = [V3(x) for x in V]; N = [unit(V3(x)) for x in N]
        out = []
        for f in F:
            a, b, c = (V[i] for i in f)
            fn = np.cross(b - a, c - a)
            if np.linalg.norm(fn) < 1e-9:
                continue
            out.append([k + i for i in (f if fn @ (N[f[0]] + N[f[1]] + N[f[2]]) >= 0 else f[::-1])])
        g['V'] += V; g['N'] += N; g['F'] += out
        g['UV'] += [(c, e) for c, e in zip(cls, edge or [0.] * len(cls))]
        g['FL'] += [np.array(x, float) for x in flat]

    def _flat_off(self, key, pts2):
        g = self._grp(key)
        pts2 = np.array(pts2, float); pts2 -= pts2.min(0)
        pts2[:, 0] += g['off']; g['off'] = pts2[:, 0].max() + .05
        return pts2

    def cid(self, pal, band):
        return self.names.index(pal) * 4 + band

    # ---------- 一块甲片 ----------
    def plate(self, host, poly, key='body', h=.012, bev=.012, depth=.028, seg=.14, rings=1, pal=None, bulge=0.,
              rv=0., rin=None, rsel=None, scr=0, side=False, seam=.64, mirror=False, lift=0., seed=None):
        """poly：host 的 (u,v) 多边形；h 高出鼓面多少；bev 亮棱宽；rv>0 在每个角往里钉一颗铆钉（rsel 指定哪几个角）"""
        pal = pal or self.names[0]
        poly = [np.array(p, float) for p in poly]
        n0 = len(poly)
        uv = []; corner = []
        for i in range(n0):
            a, b = poly[i], poly[(i + 1) % n0]
            pa, pb = host.pt(*a)[0], host.pt(*b)[0]; pm = host.pt(*(a + b) / 2)[0]
            L = np.linalg.norm(pm - pa) + np.linalg.norm(pb - pm)
            k = max(1, int(math.ceil(L / seg - .25)))
            corner.append(len(uv))
            uv += [a + (b - a) * j / k for j in range(k)]
        cen = np.mean(uv, 0)
        N = len(uv)
        PN = [host.pt(*q) for q in uv]; C, Cn = host.pt(*cen)
        dist = [max(np.linalg.norm(P - C), 1e-4) for P, _ in PN]
        bev = bev * 1.35
        inset = lambda d, i: uv[i] + (cen - uv[i]) * min(.6, d / dist[i])
        IN = [host.pt(*inset(bev, i)) for i in range(N)]
        base = [P + n * (lift - depth) for P, n in PN]
        top = [P + n * (lift - .034) for P, n in PN]                      # 棱的外沿直接扎到底下的身子里，不留缝口（不然看得见背面）
        inn = [P + n * (lift + h) for P, n in IN]
        out = [unit(P - C - Cn * ((P - C) @ Cn)) for P, _ in PN]
        # 摊平：以中心切面做坐标，侧墙往外翻
        x = unit(np.cross(Cn, (0, 0, 1.)) if abs(Cn[2]) < .9 else np.cross(Cn, (0, 1., 0))); y = np.cross(Cn, x)
        P2 = lambda P: np.array([(P - C) @ x, (P - C) @ y])
        o2 = [unit(np.append(P2(P), 0))[:2] for P, _ in PN]
        f_top = [P2(P) for P in top]; f_inn = [P2(P) for P in inn]; f_base = [f_top[i] + o2[i] * depth * .7 for i in range(N)]
        layers = []                                  # 面上的圈：从棱往中心
        layers.append(inn)
        lnorm = [[n for _, n in IN]]
        lflat = [f_inn]
        for r in range(1, rings):
            t = r / rings
            Q = [host.pt(*(inset(bev, i) * (1 - t) + cen * t)) for i in range(N)]
            layers.append([P + n * (lift + h + bulge * math.sin(t * math.pi / 2)) for P, n in Q]); lnorm.append([n for _, n in Q]); lflat.append([P2(P) for P, _ in Q])
        allf = f_base + f_top + [p for l in lflat for p in l] + [np.zeros(2)]
        allf = self._flat_off(key, allf)
        fb, ft = allf[:N], allf[N:2 * N]; fl = [allf[2 * N + r * N: 3 * N + r * N] for r in range(rings)]; fc = allf[-1]
        sides = [[i, (i + 1) % N, (i + 1) % N + N] for i in range(N)] + [[i, (i + 1) % N + N, i + N] for i in range(N)]
        if side:
            self._add(key, base + top, out + [unit(out[i] * .9 + PN[i][1] * .45) for i in range(N)], sides,
                      [self.cid(pal, 2)] * (2 * N), list(fb) + list(ft))
        bn = [unit(PN[i][1] * .60 + out[i] * .80) for i in range(N)]
        self._add(key, top + inn, bn + [unit(IN[i][1] * .80 + out[i] * .55) for i in range(N)], sides,
                  [self.cid(pal, 1)] * (2 * N), list(ft) + list(fl[0]), [seam] * N + [seam - 1.] * N)
        V = [p for l in layers for p in l] + [C + Cn * (lift + h + bulge)]
        Ns = [n for l in lnorm for n in l] + [Cn]
        F = []
        for r in range(rings - 1):
            a, b = r * N, (r + 1) * N
            F += [[a + i, a + (i + 1) % N, b + (i + 1) % N] for i in range(N)] + [[a + i, b + (i + 1) % N, b + i] for i in range(N)]
        F += [[(rings - 1) * N + i, (rings - 1) * N + (i + 1) % N, len(V) - 1] for i in range(N)]
        self._add(key, V, Ns, F, [self.cid(pal, 0)] * len(V), [p for l in fl for p in l] + [fc])
        pi = self.names.index(pal)
        if rv:
            for j in (rsel if rsel is not None else range(n0)):
                i = corner[j]
                P, n = host.pt(*inset(bev + (rin if rin is not None else rv * 1.9), i))
                self.rivets.append((P + n * (lift + h), n, rv, pi))
        if scr:
            rng = np.random.default_rng(seed if seed is not None else int(abs(C.sum()) * 9973) + 7)
            for _ in range(scr):
                i = int(rng.integers(N)); q = cen + (uv[i] - cen) * rng.uniform(.25, .6)
                P, n = host.pt(*q)
                t = unit(np.cross(n, unit(rng.normal(0, 1, 3)))); L = rng.uniform(.018, .034)
                m_ = P + n * (lift + h)
                b_ = unit(np.cross(n, t)) * rng.uniform(-.006, .006)
                self.scratch.append((m_ - t * L / 2, m_ + b_, .0024, pi)); self.scratch.append((m_ + b_, m_ + t * L / 2, .0016, pi))
        if mirror:
            key2 = mkey(key)
            self._mirror_last(key, key2, (3 if rings == 1 else 3), side, N, rings, rv, scr, rsel, n0)

    def _mirror_last(self, key, key2, _n, side, N, rings, rv, scr, rsel, n0):
        g = self.g[key]
        cnt = (2 * N if side else 0) + 2 * N + rings * N + 1
        k0 = len(g['V']) - cnt
        V = [v * V3(-1, 1, 1) for v in g['V'][k0:]]; Ns = [v * V3(-1, 1, 1) for v in g['N'][k0:]]
        F = [[i - k0 for i in f] for f in g['F'] if min(f) >= k0]
        cls = [int(u[0]) for u in g['UV'][k0:]]; eg = [u[1] for u in g['UV'][k0:]]
        fl = self._flat_off(key2, g['FL'][k0:])
        self._add(key2, V, Ns, F, cls, fl, eg)
        m = V3(-1, 1, 1)
        nr = (len(rsel) if rsel is not None else n0) if rv else 0
        if nr:
            self.rivets += [(P * m, n * m, r, pi) for P, n, r, pi in self.rivets[-nr:]]
        if scr:
            self.scratch += [(a * m, b * m, w, pi) for a, b, w, pi in self.scratch[-scr * 2:]]

    # ---------- 甲片底下的深色身子 ----------
    def under(self, host, nu=10, nv=6, key='body', pal=None, band=2, urange=(-180, 180), vrange=(-90, 90), mirror=False, caps=False, lift=0., tuck=0.):
        pal = pal or self.names[0]
        keys = [(key, 1.)] + ([(mkey(key), -1.)] if mirror else [])
        tube = isinstance(host, Tube)
        if tube and vrange == (-90, 90):
            vrange = (0, 1)
        for kk, sx in keys:
            V, N, F, fl = [], [], [], []
            m = V3(sx, 1, 1)
            for j in range(nv + 1):
                v = vrange[0] + (vrange[1] - vrange[0]) * j / nv
                if not tube:
                    v = max(-89.9, min(89.9, v))
                for i in range(nu + 1):
                    u = urange[0] + (urange[1] - urange[0]) * i / nu
                    P, n = host.pt(u, v)
                    V.append((P + n * (lift - (tuck if j == 0 else 0.))) * m); N.append(n * m); fl.append((i * .06, j * .06))
            w = nu + 1
            for j in range(nv):
                for i in range(nu):
                    a = j * w + i
                    F += [[a, a + 1, a + w + 1], [a, a + w + 1, a + w]]
            if caps and tube:
                for j, sgn in ((0, -1), (nv, 1)):
                    c = sum(V[j * w: j * w + nu]) / nu; k = len(V)
                    ax = unit(host.b - host.a) * sgn * m
                    V.append(c); N.append(ax); fl.append((-.06, j * .06))
                    F += [[j * w + i, j * w + i + 1, k] for i in range(nu)]
            fl = self._flat_off(kk, fl)
            self._add(kk, V, N, F, [self.cid(pal, band)] * len(V), fl)

    def rivet(self, host, u, v, r=.011, lift=.014, pal=None, mirror=False):
        P, n = host.pt(u, v)
        pi = self.names.index(pal or self.names[0])
        self.rivets.append((P + n * lift, n, r, pi))
        if mirror:
            m = V3(-1, 1, 1); self.rivets.append(((P + n * lift) * m, n * m, r, pi))

    # ---------- 上色 ----------
    def tone(self, pal, band, n):
        n = np.array(n, float); n[:, 1] = np.where(n[:, 1] > 0, -self.back * n[:, 1], n[:, 1])
        n[:, 0] = n[:, 0] * np.where(n[:, 0] > 0, -.55, 1.)          # 两侧不能黑成一片
        k = n @ self.sun
        p = self.pals[pal]
        if band == 2:
            return np.repeat(rgb(p['dark'])[None], len(k), 0)
        lo, mid, hi = (rgb(c) for c in p['face' if band == 0 else 'edge'])
        a, b = (.62, .14) if band == 0 else (.52, .06)
        t = mix(mid[None], hi, smoothstep(a - .10, a + .12, k)[:, None])
        return mix(t, lo, smoothstep(b + .10, b - .12, k)[:, None])

    def paint(self, ctx, col):
        P = np.asarray(ctx.pos, float); nrm = np.asarray(ctx.nrm, float)
        cls = np.round(np.asarray(ctx.uv, float)[:, 0]).astype(int)
        out = np.zeros((len(P), 3))
        for pi, name in enumerate(self.names):
            for band in range(3):
                s = np.where(cls == pi * 4 + band)[0]
                if len(s):
                    out[s] = self.tone(name, band, nrm[s])
        ey = np.asarray(ctx.uv, float)[:, 1]
        for pi, name in enumerate(self.names):
            hs = np.where((cls == pi * 4 + 1) & (ey <= .02))[0]
            if len(hs):                                              # 棱带里侧再提一条亮线（朝光的那几边最亮）
                k = nrm[hs] @ self.sun
                a = smoothstep(-.52, -.34, ey[hs]) * smoothstep(.04, -.12, ey[hs]) * smoothstep(-.05, .55, k) * .85
                out[hs] = mix(out[hs], rgb(self.pals[name]['edge'][2]), a[:, None])
            sm = np.where((cls == pi * 4 + 1) & (ey > 0))[0]
            if len(sm):
                out[sm] = mix(out[sm], rgb(self.pals[name]['dark']), smoothstep(0., .03, ey[sm])[:, None])
        face = (cls % 4) != 2
        for a, b, w, pi in self.scratch:
            s = self._near(P, (a + b) / 2, .05, face)
            if len(s) == 0:
                continue
            d = b - a; t = np.clip((P[s] - a) @ d / (d @ d), 0, 1); r = np.linalg.norm(P[s] - a - t[:, None] * d, axis=1)
            pal = self.pals[self.names[pi]]
            r2 = np.linalg.norm(P[s] - a - t[:, None] * d + np.array([0, 0, .0036]), axis=1)
            out[s] = mix(out[s], rgb(pal['edge'][2]), (smoothstep(w + .0012, w, r2) * .55)[:, None])
            out[s] = mix(out[s], rgb(pal['dark']), (smoothstep(w + .0012, w * .3, r) * .80)[:, None])
        for p, n, r, pi in self.rivets:
            s = self._near(P, p, r * 2.6, face)
            if len(s) == 0:
                continue
            pal = self.pals[self.names[pi]]
            q = P[s] - p; q = q - (q @ n)[:, None] * n
            up = V3(-.35, 0, .93); up = unit(up - n * (up @ n))
            d = np.linalg.norm(q, axis=1)
            dd = np.linalg.norm(q + up * r * .42, axis=1)              # 下面的影子
            hl = np.linalg.norm(q - up * r * .34, axis=1)
            ink = rgb(pal.get('ink', pal['dark']))
            c = out[s]
            c = mix(c, ink, (smoothstep(r * 1.42, r * 1.12, dd) * .85)[:, None])
            c = mix(c, ink, (smoothstep(r * 1.34, r * 1.12, d))[:, None])
            c = mix(c, self.tone(self.names[pi], 0, nrm[s]), (smoothstep(r * 1.0, r * .84, d))[:, None])
            c = mix(c, rgb(pal['edge'][1]), (smoothstep(r * .55, r * .35, hl))[:, None])
            out[s] = c
        for f in self.paints:
            out = f(ctx, out, cls)
        return out

    @staticmethod
    def _near(P, c, r, face):
        s = np.where(np.abs(P[:, 0] - c[0]) < r)[0]
        s = s[(np.abs(P[s, 1] - c[1]) < r) & (np.abs(P[s, 2] - c[2]) < r)]
        return s[face[s]]

    def emit(self, m, line=.75, dense=1.):
        """key = 骨头名，或 (名字, ((骨头, 权重), …))"""
        parts = {}
        print('PLATE tris', {(k if isinstance(k, str) else k[0]): len(g['F']) for k, g in self.g.items()}, sum(len(g['F']) for g in self.g.values()))
        for key, g in self.g.items():
            name, bone, w = (key, key, None) if isinstance(key, str) else (key[0], None, dict(key[1]))
            p = Part(name, np.array(g['V']), g['F'], Skin('#808080', self.paint, shade=0.), bone=bone, n=np.array(g['N']),
                     uv=np.array(g['UV'], float), line=line, dense=dense, keep=True)
            p._flat = np.array(g['FL'], float)
            if w:
                p.w = {b: np.full(len(g['V']), v, np.float32) for b, v in w.items()}
            m.add(p); parts[name] = p
        import os
        if os.environ.get('RW2DUMP'):
            np.savez(os.environ['RW2DUMP'], **{('V%d' % i): np.array(g['V']) for i, g in enumerate(self.g.values())},
                     **{('F%d' % i): np.array(g['F']) for i, g in enumerate(self.g.values())})
        return parts


def mkey(key):
    if isinstance(key, str):
        return swap(key)
    return (swap(key[0]), tuple((swap(b), v) for b, v in key[1]))
