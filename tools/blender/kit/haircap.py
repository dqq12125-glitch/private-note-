# 回声岛 · 整顶头发：一张壳从头顶罩下来，下沿按一圈角度照正面 / 侧面 / 背面三张高清图剪（中间没有接缝），翘出去的尖单独做成有厚度的片
import math
import numpy as np
from .base import F32, Part, Skin, smoothstep, unit
from . import art as A_
from .art import gauss, flood, bil
from .facehd import K

PW = 2 / 2.3


def _env(v, r):
    """下包络：±r 里最小的，再抹平"""
    n = len(v); q = np.array([v[max(0, i - r):i + r + 1].min() for i in range(n)]); k = np.exp(-np.linspace(-2, 2, 2 * r + 1) ** 2); k /= k.sum(); return np.convolve(np.pad(q, r, mode='edge'), k, 'valid')


class Cap:
    """头发的底形：y → 左右半宽 W、前面 D1、后面 D2（都从头中心量），和三张图怎么对上去"""
    def __init__(self, c, hh, burn=71.0, off=4.0, nape=182.0, hug=4.8, front=5.5, xb=None, db=None, cut=None, cutb=128.0, ear=.96):
        self.c, self.hh, self.nape, self.burn = c, hh, nape, burn; E = c.E; self.M, self.cr = E['mid'], E['crown']; y = self.y = np.arange(self.M, nape + 14.0, 1.0); H = sorted(c.head_rows()); hy = [h[0] for h in H]
        def ext(v, a, yy):                                                           # 图 v 上第 yy 行，从中间往 a 那边头发到哪里
            m = hh.m[v]; i = int(np.clip((yy - hh.y0) * K, 0, m.shape[0] - 1)); x = np.where(m[i] > .5)[0]
            if not len(x): return None
            return ((x[-1] + 1) if a > 0 else x[0]) / K + hh.x0 - c.cx
        e = c.eye - 8; wi = []
        for q in y:
            a = [abs(z) for v in (('F', 'B') if q < e else ('B',)) for s in (-1, 1) for z in [ext(v, s, q)] if z is not None]; wi.append(min(a) if a else wi[-1])
        hw = np.interp(y, hy, [h[1] for h in H]); lim = np.interp(y, [self.M, c.eye - 24, c.eye - 10, c.eye + 4, c.chin], [E['hw'], E['hw'] * ear, E['hw'] * ear - 3, 0, 0]); lim = np.where(y < c.eye + 2, np.maximum(lim, hw + hug), 999); sk = np.where(y < c.eye + 34, hw + hug, 0)
        W = np.maximum(np.minimum(_env(np.asarray(wi), 5), lim), sk); W = np.minimum.accumulate(np.minimum(W, E['hw'])); self.W = gauss(np.repeat(W[:, None], 3, 1).astype(F32), 2.5)[:, 1].astype(float)
        bk = [];
        for q in y: z = ext('S', -1, q); bk.append(-(z - c.hd) if z is not None else bk[-1])
        B = np.minimum.accumulate(np.minimum(_env(np.asarray(bk), 5), E['b'])); hb = c.hd - np.interp(y, hy, [h[3] for h in H]); self.B = gauss(np.repeat(np.maximum(B, np.where(y < c.eye + 10, hb + 2, 0))[:, None], 3, 1).astype(F32), 2.5)[:, 1].astype(float)
        fd = np.interp(y, hy, [h[2] for h in H]) - c.hd + front; w = np.clip((y - self.M) / 26, 0, 1); self.D = (E['f'] + off) * (1 - w) + fd * w
        t = np.linspace(0, 1, 400); k = (1 - (1 - t) ** 2.25) ** (1 / 2.25); yt = self.cr + t * (self.M - self.cr); ds = np.hypot(np.diff(k * E['hw']), np.diff(yt)); self.s_ = np.concatenate([[0], np.cumsum(ds)]); self.ys = yt; self.s1 = self.s_[-1]; self.off = off
        # 鬓角：正面图、侧面图里前沿的位置 → 壳上同一个角度
        r = c.eye - 3; Wr, Dr = (float(np.interp(r, y, q)) for q in (self.W, self.D))
        if xb is None:
            m = hh.m['F']; i = int((r - hh.y0) * K); o = []
            for s in (-1, 1):
                for u in np.arange(20, 60, .25):
                    if m[i, int((c.cx + s * u - hh.x0) * K)] > .5: o.append(u); break
            xb = float(np.mean(o)) if o else 43.0
        if db is None:
            m = hh.m['S']; i = int((r - hh.y0) * K); db = 0.0
            for u in np.arange(c.hd + 60, -20, -.25):
                if m[i, int((c.cx + u - hh.x0) * K)] > .5 and m[i, int((c.cx + u - 1.5 - hh.x0) * K)] > .5:
                    db = u
                    if u < c.hd + 45: break
        self.xb, self.db = xb, db; self.tF = math.degrees(math.asin(min(xb / Wr, 1) ** (1 / PW))); self.tS = math.degrees(math.acos(np.clip((db - c.hd) / Dr, 0, 1) ** (1 / PW))); self.cut = cut or burn - 3; self.cutb = cutb
        print('CAP', dict(xb=round(xb, 1), db=round(db, 1), tF=round(self.tF, 1), tS=round(self.tS, 1), W=self.W[::12].round(0).tolist(), B=self.B[::12].round(0).tolist(), D=self.D[::12].round(0).tolist()))

    def rad(self, y):
        c, E = self.c, self.c.E; y = np.asarray(y, float); t = np.clip((self.M - y) / (self.M - self.cr), 0, 1); k = (1 - t ** 2.25) ** (1 / 2.25)
        return tuple(np.where(y < self.M, a * k, np.interp(y, self.y, q)) for a, q in ((E['hw'], self.W), (E['f'] + self.off, self.D), (E['b'], self.B)))

    def pos(self, th, y, o=0.0):
        """角度 th（0 = 正前、90 = 正右边、180 = 正后）、高 y → 原画坐标；o 往外多少"""
        W, D, B = self.rad(y); s, k = np.sin(th), np.cos(th); R = np.where(k > 0, D, B); x, d = W * np.sign(s) * np.abs(s) ** PW, R * np.sign(k) * np.abs(k) ** PW
        n = np.stack([x / np.maximum(W, 4) ** 2, d / np.maximum(R, 4) ** 2], -1); n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9); return np.stack([self.c.cx + x + n[..., 0] * o, self.c.hd + d + n[..., 1] * o, np.broadcast_to(y, x.shape)], -1)

    def ang(self, x, d, y):
        W, D, B = self.rad(y); u, v = x - self.c.cx, d - self.c.hd; return np.arctan2(np.sign(u) * (np.abs(u) / np.maximum(W, 2)) ** (1 / PW), np.sign(v) * (np.abs(v) / np.maximum(np.where(v > 0, D, B), 2)) ** (1 / PW))

    def s2y(self, s): return np.where(s < self.s1, np.interp(s, self.s_, self.ys), self.M + s - self.s1)
    def y2s(self, y): return np.where(np.asarray(y) < self.M, np.interp(y, self.ys, self.s_), self.s1 + np.asarray(y) - self.M)

    def uv(self, th, y):
        """这个角度、高度上，三张图各看哪里，各占多少"""
        a = np.degrees(np.abs(th)); sg = np.sign(th) + (th == 0); c = self.c; low = smoothstep(self.M - 8, self.M + 14, y)
        tF = np.radians(a + (self.tF - self.burn) * smoothstep(22, self.burn, a) * low); tS = np.radians(a + (self.tS - self.burn) * (1 - smoothstep(self.burn, max(self.tS + 12, self.burn + 22), a)) * low)
        xF = self.pos(sg * tF, y)[..., 0]; dS = self.pos(tS, y)[..., 1]; xB = 2 * c.cx - self.pos(th, y)[..., 0]; wF = 1 - smoothstep(self.cut - 5, self.cut + 5, a); wB = smoothstep(self.cutb - 8, self.cutb + 8, a); return (('F', wF, xF), ('S', 1 - wF - wB, c.cx + dS), ('B', wB, xB))

    def mask(self, th, y):
        o = 0; y = np.where(np.abs(th) > 1.75, np.minimum(y, self.nape - 3), y)
        for v, w, u in self.uv(th, y): o = o + w * bil(self.hh.m[v if v in self.hh.m else 'F'], (u.ravel() - self.hh.x0) * K - .5, (y.ravel() - self.hh.y0) * K - .5).reshape(u.shape)
        return np.where(y < self.M - 12, 1.0, o)

    def color(self, th, y):
        o = 0; y = np.where(np.abs(th) > 1.75, np.minimum(y, self.nape - 4), y)
        for v, w, u in self.uv(th, y): o = o + w[..., None] * self.hh.at(v if v in self.hh.f else 'F', u, y)
        return o


def cap(c, hh, t=7.0, rnd=7.0, rim=9.0, tuck=4.0, grid=13.0, eps=.45, line=.5, dense=1.8, gain=1.0, split=97.0, sink=.40, sub=(), open_=.8, **kw):
    """整顶头发。sub：[[(角度, y)…]…] 不要的地方（左右都算）"""
    from mathutils import Vector
    from mathutils.geometry import delaunay_2d_cdt
    cp = c.cap = Cap(c, hh, **kw); R = c.R; Z = 3.0; smax = float(cp.y2s(cp.nape + 8)) + 4; n = int(smax * 2 * Z) + 8; yy, xx = np.mgrid[0:n, 0:n].astype(float); X, Y = (xx + .5 - n / 2) / Z, (yy + .5 - n / 2) / Z; s = np.hypot(X, Y); th = np.arctan2(X, Y); y = cp.s2y(np.minimum(s, smax + 2)); m = cp.mask(th, y); m = np.where(s > smax - 2, 0, m)
    for P in sub: P = np.asarray(P, float); S0 = float(cp.y2s(P[:, 1].max())) + 5; G = A_.inpoly(np.stack([P[:, 0] * 4, P[:, 1] * 4], 1), (int(cp.nape + 12) * 4, 181 * 4)); m = np.where(G[np.clip((y * 4).astype(int), 0, G.shape[0] - 1), np.clip((np.degrees(np.abs(th)) * 4).astype(int), 0, 723)], 0, m)
    r_ = 1.8 * Z; cl = ~A_.grow(~A_.grow(m > .5, r_), r_); m = np.where(cl & (np.degrees(np.abs(th)) > 98) & (y > c.eye + 8), np.maximum(m, 1.0), m); r = open_ * Z; nb = gauss((m < .5).astype(F32), r * .55) < .42; op = gauss(nb.astype(F32), r * .7) > .22; m = np.where(op, m, 0); sl = flood(m > .5, (n // 2, n // 2)); o = ~sl; o = flood(o, (2, 2)); hole = ~sl & ~o; m = np.where(hole, 1, np.where(A_.grow(sl, 2), m, 0)).astype(F32); C = A_.contour(gauss(m, .7), eps * Z) / Z - n / 2 / Z
    # ---- 铺三角形 ----
    N = len(C); a, b = C, np.roll(C, -1, 0)
    def dist(P): P = np.asarray(P, float)[:, None]; e = (b - a)[None]; u = np.clip(((P - a[None]) * e).sum(-1) / np.maximum((e * e).sum(-1), 1e-9), 0, 1); return np.sqrt(((P - a[None] - e * u[..., None]) ** 2).sum(-1)).min(1)
    def ins(P): x, q = np.asarray(P, float).T; f = np.zeros(len(x), bool); [f.__ixor__(((p[1] > q) != (z[1] > q)) & (x < p[0] + (q - p[1]) * (z[0] - p[0]) / (z[1] - p[1] if z[1] != p[1] else 1e-9))) for p, z in zip(a, b)]; return f
    I = [np.zeros((1, 2))]
    for k in np.arange(grid, smax, grid * .9): q = max(6, int(round(2 * math.pi * float(np.mean([cp.rad(cp.s2y(k))[0], cp.rad(cp.s2y(k))[2]])) / grid))); A = np.linspace(0, 2 * math.pi, q, endpoint=False) + (math.pi / q) * (int(k / grid) % 2); I.append(np.stack([np.sin(A) * k, np.cos(A) * k], 1))
    I = np.vstack(I); I = I[ins(I)]; I = I[dist(I) > rnd * 1.5]; T = np.roll(C, -1, 0) - np.roll(C, 1, 0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); area = .5 * np.sum(a[:, 0] * b[:, 1] - b[:, 0] * a[:, 1]); NI = np.stack([-T[:, 1], T[:, 0]], 1) * (1 if area > 0 else -1); J = C + NI * rnd; J = J[ins(J)]; J = J[dist(J) > rnd * .75]; kp = []
    for p in np.vstack([J, I]):
        if all((p - q) @ (p - q) > (grid * .45) ** 2 for q in kp): kp.append(p)
    pts = np.vstack([C, np.asarray(kp)]); q = delaunay_2d_cdt([Vector(p) for p in pts], [(i, (i + 1) % N) for i in range(N)], [], 0, 1e-4); V2 = np.array([tuple(v) for v in q[0]]); F = np.array([f for f in q[2] if len(f) == 3], int); F = F[ins(V2[F].mean(1))]
    cr = (V2[F[:, 1], 0] - V2[F[:, 0], 0]) * (V2[F[:, 2], 1] - V2[F[:, 0], 1]) - (V2[F[:, 1], 1] - V2[F[:, 0], 1]) * (V2[F[:, 2], 0] - V2[F[:, 0], 0]); F = np.where(cr[:, None] < 0, F[:, ::-1], F); ed = {(int(f[i]), int(f[(i + 1) % 3])) for f in F for i in range(3)}; bd = [k for k in ed if (k[1], k[0]) not in ed]
    # ---- 放到头上 ----
    e = np.clip(dist(V2) / rnd, 0, 1); h = np.sqrt(1 - (1 - e) ** 2); S_, TH = np.hypot(V2[:, 0], V2[:, 1]), np.arctan2(V2[:, 0], V2[:, 1]); Y3 = cp.s2y(S_); V3 = cp.pos(TH, Y3, t * (h - 1) * sink); bi = sorted({i for k in bd for i in k}); mp = {v: len(V2) + j for j, v in enumerate(bi)}; tq = c._outs(V2, bd); NN = np.array([tq[i] for i in bi]); d0 = [(s_, V2[bi] - NN * s_) for s_ in (.6, 1.2, 2, 3, 4)]
    tk = np.minimum(tuck, .8 * np.max([np.where(ins(P), np.minimum(dist(P), s_), 0) for s_, P in d0], 0)); Q = V2[bi] - NN * tk[:, None]; V3 = np.vstack([V3, cp.pos(np.arctan2(Q[:, 0], Q[:, 1]), cp.s2y(np.hypot(Q[:, 0], Q[:, 1])), -t * sink - rim * np.clip(.35 + .65 * tk / tuck, 0, 1))])
    G = np.array([tuple(f) for f in F] + [q for i, j in bd for q in ((j, i, mp[i]), (j, mp[i], mp[j]))], int); V = R.P(V3); cc = np.cross(V[G[:len(F), 1]] - V[G[:len(F), 0]], V[G[:len(F), 2]] - V[G[:len(F), 0]]); ctr = V[F].mean(1) - V[F].mean((0, 1)); G = G if (cc * ctr).sum() > 0 else G[:, ::-1]
    nr = np.zeros_like(V); cc = np.cross(V[G[:, 1]] - V[G[:, 0]], V[G[:, 2]] - V[G[:, 0]]); [np.add.at(nr, G[:, q], cc) for q in range(3)]; nr = unit(nr); LV = np.full(len(V2), float(line)); LV[bi] *= np.clip(.5 + .5 * tk / max(tuck * .6, 1e-3), 0, 1); LV = np.concatenate([LV, LV[bi] * .08])
    def layer(ctx, cur): x, d, yy_ = R.art(ctx.pos); return np.clip(cp.color(cp.ang(x, d, yy_), yy_) * gain, 0, 1)
    mat = c.hair_mat = Skin(np.median(hh.f['F'][hh.m['F'] > .5], 0), layer, shade=.12)
    THr = np.concatenate([TH, TH[bi]]); Sr = np.concatenate([S_, S_[bi]]); src = np.concatenate([np.arange(len(V2)), bi]); fa = np.degrees(np.abs(np.arctan2(np.mean(np.sin(THr[G]) * np.minimum(Sr[G], 40), 1), np.mean(np.cos(THr[G]) * np.minimum(Sr[G], 40), 1))))
    for nm, sel, t0 in (('hair_front', fa < split, 0.0), ('hair_back', fa >= split, math.pi)):
        g = G[sel]; us = np.unique(g); im = np.full(len(V), -1); im[us] = np.arange(len(us)); tt = (THr[us] - t0 + math.pi) % (2 * math.pi) - math.pi; W, D, B = cp.rad(cp.s2y(Sr[us])); per = (W + (D if t0 == 0 else B)) * .5 * 1.08; fl = np.stack([tt * per * (1 if t0 == 0 else -1), Sr[us]], 1); gg = im[g]
        be = [(int(im[i]), int(im[j])) for i, j in bd if im[i] >= 0 and im[j] >= 0]; oq = c._outs(fl, be) if be else {}; cf = fl.mean(0); w = {i: (v if v @ (fl[i] - fl[[p for p in range(0, len(fl), 7)]].mean(0)) > -1e9 else v) for i, v in oq.items()}
        ar = 0.0
        for f in gg[:200]: ar += (fl[f[1], 0] - fl[f[0], 0]) * (fl[f[2], 1] - fl[f[0], 1]) - (fl[f[1], 1] - fl[f[0], 1]) * (fl[f[2], 0] - fl[f[0], 0])
        for j, i in enumerate(us):
            if i >= len(V2):
                k = int(im[src[i]])
                if k in w: fl[j] = fl[k] + w[k] * rim * .7 * cp_sign(fl, gg, be, w)
        p = Part(nm, V[us], gg, skin=mat, n=nr[us], uv=np.stack([(Sr[us]) / smax, (tt + math.pi) / (2 * math.pi)], 1), line=LV[us], dense=dense); p._flat = fl / R.S; c.add(p, 'head')
    return cp


def cp_sign(fl, gg, be, w):
    """_outs 给的方向在展开图里是不是真的朝外（镜像过的要反过来）"""
    key = id(be)
    if getattr(cp_sign, 'k', None) == key: return cp_sign.v
    P = {}
    for f in gg:
        for i in range(3): P[(int(f[i]), int(f[(i + 1) % 3]))] = P[(int(f[(i + 1) % 3]), int(f[i]))] = int(f[(i + 2) % 3]) if (int(f[i]), int(f[(i + 1) % 3])) not in P else P[(int(f[i]), int(f[(i + 1) % 3]))]
    s = 0.0
    for i, j in be[:40]:
        o = P.get((i, j)); s += 0 if o is None or i not in w else float(np.sign(w[i] @ (fl[i] - fl[o])))
    cp_sign.k, cp_sign.v = key, (1.0 if s >= 0 else -1.0); return cp_sign.v


def c_in(C, P):
    from .cast import _inC
    return _inC(C, P)


def tuft_at(c, hh, v):
    """图 v 里头顶最高的那撮翘发在哪（F → 离中线的 x，S → 离头中心的 d）；没有就是 None"""
    m = hh.m[v] > .5; r = np.where(m.any(1))[0][0]; y = r / K + hh.y0
    if y > c.cap.cr - 4: return None
    i = r + int(min(6.0, (c.cap.cr - y) * .6) * K); x = np.where(m[i])[0]; x0 = np.where(m[r])[0].mean(); s = np.split(x, np.where(np.diff(x) > 2)[0] + 1); q = min(s, key=lambda a: max(a[0] - x0, x0 - a[-1], 0)); return float((np.clip(q.mean(), x0 - 5 * K, x0 + 5 * K)) / K + hh.x0 - c.cx - (c.hd if v == 'S' else 0))


def fins(c, hh, v='S', half=7.0, at=0.0, eps=.6, rnd=7.0, grid=11.0, low=None, high=None, least=3.5, line=0.0, edge=2.4, dense=1.5, sub=(), amin=30, gain=1.0, tuft=None):
    """外轮廓上翘出去的尖：只挑比底形高出 least 以上的那几撮，两面都鼓，根插在底形里面"""
    cp = c.cap; m = hh.m[v] > .5; H, W = m.shape; y = (np.arange(H) + .5) / K + hh.y0; x = (np.arange(W) + .5) / K + hh.x0 - c.cx; w, d, b = cp.rad(np.maximum(y, cp.cr)); L, Rr = (-b + c.hd, d + c.hd) if v == 'S' else (-w, w); top = y < cp.cr; L, Rr = np.where(top, 999, L), np.where(top, -999, Rr)
    sh = (x[None] > L[:, None]) & (x[None] < Rr[:, None]); sh |= A_.inpoly([(0, 0), (0, -1), (1, 0)], sh.shape); lim = low or (c.eye + 20 if v == 'S' else c.eye - 8); m = m & (y[:, None] < lim)
    for P in sub: m = m & ~A_.inpoly((np.asarray(P, float) - [hh.x0, hh.y0]) * K, m.shape)
    g1 = gauss(sh.astype(F32), K * 1.5) > .12; out = m & ~g1; far = out & ~(gauss(sh.astype(F32), K * least * .9) > .02); tips = []
    while out.any():
        q = np.argwhere(out)[0]; o = flood(out, (int(q[1]), int(q[0]))); out = out & ~o
        if o.sum() < amin * K * K or not (o & far).any(): continue
        tips.append(o)
    print('FIN', v, len(tips), [int(o.sum() / K / K) for o in tips])
    f = {'F': lambda X, D: X, 'S': lambda X, D: c.cx + D, 'B': lambda X, D: 2 * c.cx - X}[v]; R = c.R
    for o in tips:
        root = (gauss(o.astype(F32), K * 4.5) > .10) & (gauss(sh.astype(F32), K * 1.2) > .80) & m; z = A_.grow(o, K * .8) & m; a = np.where(z | root | (A_.grow(o, K * 2.2) & m & g1), 1.0, 0.0); a = np.where(gauss(a.astype(F32), 2) > .5, 1.0, 0.0); s0 = np.argwhere(o); s0 = s0[len(s0) // 2]; a = flood(a > .5, (int(s0[1]), int(s0[0]))) if a[s0[0], s0[1]] else a > .5
        C = A_.contour(np.where(a, np.maximum(hh.m[v], .75 * (gauss(a.astype(F32), 1.5) > .9)), 0).astype(F32), eps * K) / K + [hh.x0, hh.y0]; V2, F, dist, bd = c._cut(C, rnd, grid); n = len(V2)
        if n < 4 or not len(F): continue
        bi = sorted({i for q in bd for i in q}); tq = c._outs(V2, bd); dV = dist(V2); lw = dV.copy()
        for i in bi:                                                              # 边上的点：这里有多宽（往里走最多能离边多远）
            P = V2[i] - tq[i] * np.array([.5, 1, 1.5, 2.2, 3, 4, 5.5, 7, 9])[:, None]; lw[i] = max([min(a, b) for a, b, ok in zip(dist(P), (.5, 1, 1.5, 2.2, 3, 4, 5.5, 7, 9), c_in(C, P)) if ok] or [.2])
        tall = float(np.percentile(np.argwhere(o)[:, 0], 60)) / K + hh.y0 < cp.cr + 6; ed_ = edge; u_ = np.argwhere(o)[:, 1].mean() / K + hh.x0 - c.cx; at_ = at if not tall or tuft is None or (v == 'F' and abs(u_ - tuft[1]) > 12) else tuft[0]; eg = np.clip(lw * .75, .35, ed_);     # 头顶竖起来的：插在另一张图里那撮翘发的位置，侧着看时正好躲在它后面
        e = np.clip((dV - 1.2) / rnd, 0, 1); hf = np.maximum(np.minimum(np.sqrt(1 - (1 - e) ** 2) * half, np.maximum(dV * 1.1, .35)), eg)
        if tall: q_ = V2[:, 1] - V2[:, 1].min(); eg = np.minimum(eg, .3 + q_ * .20); hf = np.minimum(hf, .3 + q_ * .45)
        def layer(ctx, cur, dist=dist, tall=tall): X, D, Y = R.art(ctx.pos); u = f(X, D); k = smoothstep(.04, .16, np.concatenate([dist(q) for q in np.array_split(np.stack([u, Y], 1), max(1, len(u) // 4000))]))[:, None]; return np.clip((hh.at_ink(v, u, Y) * k + cp.color(cp.ang(X, D, Y), Y) * (1 - k)) * gain, 0, 1)
        mat = Skin(np.median(hh.f[v][hh.m[v] > .5], 0), layer, shade=.12); S3 = v == 'S'; mk = lambda s: np.stack([c.cx + at_ + s * hf, V2[:, 0] - c.cx, V2[:, 1]], 1) if S3 else np.stack([V2[:, 0], c.hd + at_ + s * hf, V2[:, 1]], 1)
        mp = {i: 2 * n + j for j, i in enumerate(bi)}; V3 = np.vstack([mk(1), mk(-1), mk(-1)[bi]]); G = np.array([tuple(q) for q in F] + [q for i, j in bd for q in ((j, i, mp[i]), (j, mp[i], mp[j]))] + [(p + n, r + n, q + n) for p, q, r in F], int); weld = np.arange(len(V3)); weld[[mp[i] for i in bi]] = [i + n for i in bi]
        p0 = V2.min(0); fl = np.stack([V2[:, 0], V2[:, 1]], 1) - p0; fl = np.vstack([fl, fl * [-1, 1] - [24, 0], fl[bi]])
        for i in bi: fl[mp[i]] = fl[i] + tq[i] * 2 * edge
        V = R.P(V3); cc = np.cross(V[G[:len(F), 1]] - V[G[:len(F), 0]], V[G[:len(F), 2]] - V[G[:len(F), 0]]).sum(0); G = G if (cc[0] > 0 if S3 else cc[1] < 0) else G[:, ::-1]
        lv = np.full(len(V3), line); c.add(c._part('tip_fin' + v, V3, G, fl, np.stack([(V3[:, 2] - p0[1]) / 60, np.concatenate([np.zeros(2 * n), np.ones(len(bi))])], 1), mat, lv, dense, weld), 'head')
