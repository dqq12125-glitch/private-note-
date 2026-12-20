# 回声岛 · 高清脸：一张正脸 + 一张侧脸（art/people/face/<id>.png、<id>_s.png，头发全梳到后面、露出额头和耳朵）→ 脸的贴图、脸的宽窄、侧面的起伏、耳朵
import json, os, math
import numpy as np
from . import art as A_
from .art import CUT, _load, gauss, flood, bil

F32 = np.float32
DIR = os.path.join(os.path.dirname(CUT), 'face')
sst = A_.sst
# 一圈圈的位置：眼睛 = 0，下巴 = 1（鼻子和嘴那里密）
TS = [1.0, .988, .965, .930, .885, .83, .77, .71, .65, .605, .56, .515, .475, .435, .395, .355, .32, .275, .215, .15, .075, 0, -.075, -.16, -.27, -.40, -.56, -.764]
HANG = [-128, -104, -84, -66, -51, -38, -26, -17, -11, -6.5, -3, 0, 3, 6.5, 11, 17, 26, 38, 51, 66, 84, 104, 128]


def has(id_): return os.path.exists(f'{DIR}/{id_}.png')


def down(a, k): H, W = a.shape[0] // k * k, a.shape[1] // k * k; return a[:H, :W].reshape(H // k, k, W // k, k, *a.shape[2:]).mean((1, 3))


class FaceHD:
    """正脸图里的位置（2048 的像素）：eyes 两只虹膜中心 [(x, y), (x, y)]，chin 下巴最低处（描边的中间）；
    侧脸图：s_eye 眼睛的 y，s_chin 下巴最低处的 y；没有侧脸图就用 base 那个人的"""
    def __init__(self, id_, eyes, chin, s_eye=1217, s_chin=1868, sid=None, gold=False):
        A = _load(f'{DIR}/{id_}.png')[..., :3]; self.k = 2; A = down(A, 2); self.A = A; k = self.k
        e = np.asarray(eyes, float) / k; self.cu = float(e[:, 0].mean()); self.he = float(abs(e[1, 0] - e[0, 0]) / 2); self.ve = float(e[:, 1].mean()); self.vc = chin / k
        r, g, b = A[..., 0], A[..., 1], A[..., 2]
        m = (r > .86) & (g > .64) & (g < .93) & (b > .44) & (b < (.90 if gold else .82)) & (r - b > .10) & (g - b < (.14 if gold else 9))                              # 皮肤
        m = flood(m, (int(self.cu), int(self.ve + (self.vc - self.ve) * .35)))
        ys = np.where(m.any(1))[0]; o = flood(~m, (2, 2)); m = ~o | m                                              # 里面的眼睛、眉毛、鼻子补回来
        m[int(self.vc):] = False; self.m = m; self.col = np.median(A[flood(m, (int(self.cu), int(self.ve)))].reshape(-1, 3), 0)
        # 半宽（到描边的中间）
        self.W = {}
        for y in range(int(ys[0]) + 1, int(self.vc)):
            x = np.where(m[y])[0]
            if len(x): self.W[y] = (x[-1] - x[0]) / 2 + 5 / k * 2
        # 侧脸的轮廓
        B = _load(f'{DIR}/{sid or id_}_s.png')[..., :3]; B = down(B, 2); self.B = B; bg = flood(B.min(-1) > .965, (B.shape[1] - 3, 3))
        q = []
        for y in range(B.shape[0]):
            x = np.where(~bg[y])[0]; q.append(x[-1] if len(x) else 0)
        self.prof = gauss(np.repeat(np.asarray(q, F32)[:, None], 3, 1), 1.2)[:, 1] - 4; self.se, self.sc = s_eye / k, s_chin / k
        a, b_ = int(self.se + .12 * (self.sc - self.se)), int(self.se + .55 * (self.sc - self.se)); self.stip = a + int(np.argmax(self.prof[a:b_]))

    def half(self, t):
        """t（0 眼睛 1 下巴）处脸的半宽，按两眼半距 = 1"""
        y = self.ve + t * (self.vc - self.ve); Y = sorted(self.W); return float(np.interp(y, Y, [self.W[q] for q in Y])) / self.he

    def depth(self, t):
        """侧脸轮廓离鼻尖多远（负的 = 往后），按眼睛到下巴 = 1"""
        n = self.sc - self.se; return float(np.interp(self.se + t * n, np.arange(len(self.prof)), self.prof) - self.prof[self.stip]) / n

    def tip(self): return (self.stip - self.se) / (self.sc - self.se)


def rows(c, fh, dtip):
    """脸的一圈圈 → [(y, 半宽, 没有鼻子的前面, 后面, 方圆, [(鼓出来多少, 宽窄)…])]"""
    from .cast import HEAD
    L = c.chin - c.eye; T = np.asarray(TS); yh = lambda t: 161.5 + t * 70
    P = np.asarray([fh.depth(min(t, .962)) for t in T]) * L + dtip
    P[:3] -= np.array([8.0, 3.2, .8]) * c.sd
    tt = np.linspace(-.8, .97, 178); pp = np.asarray([fh.depth(t) for t in tt]) * L + dtip; tn = fh.tip()
    i1 = np.where((tt > -.06) & (tt < tn))[0]; i2 = np.where((tt > tn) & (tt < tn + .17))[0]; a = i1[np.argmin(pp[i1])]; b = i2[np.argmin(pp[i2])]
    base = pp.copy(); base[a:b + 1] = np.interp(tt[a:b + 1], [tt[a], tt[b]], [pp[a], pp[b]]); base = np.convolve(np.pad(base, 7, 'edge'), np.hanning(15) / np.hanning(15).sum(), 'valid')
    H = sorted(HEAD); Y = [h[0] for h in H]; g = lambda j, t: float(np.interp(yh(t), Y, [h[j] for h in H])); out = []
    for i, t in enumerate(T):
        w0 = g(1, t) * c.sx; w = fh.half(t) * c._dx if t > -.02 else None
        if w is None: wk = fh.half(-.02) * c._dx; w = w0 * wk / max(g(1, -.02) * c.sx, 1) if t > -.3 else w0 * (1 + (wk / (g(1, -.02) * c.sx) - 1) * .5)
        if t >= .95: w = min(w, float(np.interp(t, [.95, .97, .99, 1.0], [1, .80, .50, .16])) * fh.half(.945) * c._dx)
        f = float(np.interp(t, tt, base)) if t <= .95 else P[i]
        bump = 0.0 if t > .95 else P[i] - f; nose = tt[a] < t < tt[b]
        sg = (float(np.interp(t, [tt[a], tn - .06, tn, tt[b]], [3.4, 3.6, 4.6, 5.2])) if nose else 10.0) * c.sx
        out.append((c.eye + t * L, w, f, c.hdp(g(3, t)), g(4, t), bump, sg))
    return out


def paint(c, fh, hair=None, sh=(1.2, 5.0), n=1100, gain=1.0):
    """脸的贴图：(RGBA uint8, 原画里的框)。hair：原画正面头发那一块（0..1），往下挪一点当影子"""
    u = 55 * c.sx; L = c.chin - c.eye; y0 = c.eye + .26 * L; yy, xx = np.mgrid[0:n, 0:n].astype(F32); X = c.cx - u + (xx + .5) / n * 2 * u; Y = y0 - u + (yy + .5) / n * 2 * u
    U = (fh.cu + (X - c.cx) / c._dx * fh.he).ravel(); V = (fh.ve + (Y - c.eye) / L * (fh.vc - fh.ve)).ravel()
    M = gauss((~A_.grow(~fh.m, 7)).astype(F32), 4.0)
    im = bil(np.dstack([fh.A, M]), U, V).reshape(n, n, 4); ok = ((U > 1) & (V > 1) & (U < fh.A.shape[1] - 2) & (V < fh.A.shape[0] - 2)).reshape(n, n)
    rgb = np.clip(im[..., :3] * (c.SK / np.maximum(fh.col, .2)) ** .9, 0, 1); a = im[..., 3] * ok
    rgb = rgb * a[..., None] + c.SK * (1 - a[..., None])
    if hair is not None:
        h = gauss(hair.astype(F32), .8); q = bil(h[..., None], (X - sh[0]).ravel(), (Y - sh[1]).ravel()).reshape(n, n); q = (sst(.42, .58, q) * (1 - sst(.62, .80, np.abs(X - c.cx) / (46.6 * c.sx))) * (1 - sst(c.eye - 4, c.eye + 8, Y)))[..., None] * gain
        rgb = rgb * (1 - q) + rgb * (c.SKD / c.SK) ** .62 * q
    return (np.dstack([rgb, np.ones((n, n), F32)]) * 255).astype(np.uint8), (c.cx - u, y0 - u, c.cx + u, y0 + u)


EAR = [(402, 486), (374, 489), (353, 506), (342, 534), (341, 566), (349, 595), (364, 619), (383, 638), (404, 648), (424, 640), (431, 600), (430, 545), (424, 505)]          # 侧脸图（900 宽）里耳朵的外沿


def ear(c, fh, m=256):
    """耳朵的图（侧面看）→ (RGBA, 框 (d0, y0, d1, y1)（画在 S 图里的 x = cx + d）, 外沿 [(d, y)…])"""
    L = c.chin - c.eye; n = fh.sc - fh.se; k = L / n; f9 = fh.B.shape[1] / 900; dt = c._dtip; D = lambda u: dt + (u - fh.prof[fh.stip]) * k; Y = lambda v: c.eye + (v - fh.se) * k
    P = np.asarray(getattr(c, 'ear_pts', None) or EAR, float) * f9; pts = np.stack([D(P[:, 0]), Y(P[:, 1])], 1); d0, y0 = pts.min(0) - 1.5; d1, y1 = pts.max(0) + 1.5
    yy, xx = np.mgrid[0:m, 0:m].astype(F32); u = ((d0 + (xx + .5) / m * (d1 - d0)) - dt) / k + fh.prof[fh.stip]; v = ((y0 + (yy + .5) / m * (y1 - y0)) - c.eye) / k + fh.se
    im = bil(fh.B, u.ravel(), v.ravel()).reshape(m, m, 3); tu = fh.prof[fh.stip]; q = fh.B[int(fh.se):int(fh.se + .5 * n), int(tu - 1.05 * n):int(tu - .6 * n)].reshape(-1, 3); w = q.sum(1); md = np.median(q[w > np.percentile(w, 45)], 0)      # 脸颊的肤色
    from .cast import inpts
    q = np.stack([xx.ravel(), yy.ravel()], 1); C = (pts - [d0, y0]) / [d1 - d0, y1 - y0] * m; a = gauss((~A_.grow(~inpts(C, q).reshape(m, m), m * .055)).astype(F32), m * .012)
    rgb = np.clip(im * (c.SK / md) ** .9, 0, 1)
    return (np.dstack([rgb, a]) * 255).astype(np.uint8), (c.cx + d0, y0, c.cx + d1, y1), pts


def browmask(c, fh, X, Y, lim=39.0):
    """高清脸上的眉毛落在原画里的地方（X、Y 原画坐标的格子）；lim：离中线多远以外不算（那里多半被头发盖着）"""
    L = c.chin - c.eye; A = fh.A; lum = A @ np.array([.3, .59, .11], F32); d = fh.m & (lum < .55); y0 = int(fh.ve - .02 * (fh.vc - fh.ve)); n = fh.vc - fh.ve
    d[:int(fh.ve - .48 * n)] = False; g = np.zeros_like(d)
    for s in (-1, 1):                                                         # 眉毛：眼睛上方离得最近的一块深色；眼睛那块去掉
        sd = None
        for v in np.arange(.15, .46, .01):
            for du in (0, .15, -.15, .3):
                y, x = int(fh.ve - v * n), int(fh.cu + s * fh.he * (1 + du))
                if d[y, x] and v > .17: sd = (x, y); break
            if sd: break
        if sd: g |= flood(d, sd)
    g[int(fh.ve - .13 * n):] = False
    U = fh.cu + (X - c.cx) / c._dx * fh.he; V = fh.ve + (Y - c.eye) / L * n; q = bil(g.astype(F32), U.ravel(), V.ravel()).reshape(X.shape) > .5
    return q & (np.abs(X - c.cx) < lim * c.sx), g


def fringe(c, seed, box, sub=None, add=None, low=None, k=4, lim=39.0, yl=None, skin=None):
    """正面的头发（放大 k 倍描）：眼睛上面不是皮肤、不是眉毛的都算；yl 以下用 low（按头发颜色取的那块）。→ (k 倍的 0..1, 左上角)"""
    A = c.art.im['F']; x0, y0, x1, y1 = [int(v) for v in box]; W, Hh = (x1 - x0) * k, (y1 - y0) * k; yy, xx = np.mgrid[0:Hh, 0:W].astype(F32); X, Y = x0 + (xx + .5) / k - .5, y0 + (yy + .5) / k - .5
    q = np.dstack([bil(A, X.ravel(), Y.ravel()).reshape(Hh, W, 4)] + ([bil(low.astype(F32), X.ravel(), Y.ravel()).reshape(Hh, W)] if low is not None else [])); q = gauss(q, k * .35)
    s = np.asarray(skin if skin is not None else c.SK, F32); rgb = q[..., :3]; kk = (rgb * s).sum(-1) / (s * s).sum(); res = np.linalg.norm(rgb - kk[..., None] * s, axis=-1) / np.linalg.norm(s) / np.maximum(kk, .5)
    f = sst(.60, .80, kk) * (1 - sst(.13, .24, res)); h = np.minimum(1 - f, sst(.35, .65, q[..., 3])); yl = yl if yl is not None else c.eye - 8 * c.sy
    if getattr(c, 'fh', None) is not None: b, _ = browmask(c, c.fh, X, Y, lim); h = np.where(gauss(A_.grow(b, k * 1.3).astype(F32), k * .3) > .5, 0, h)
    if low is not None: w = sst(yl - 2, yl + 2, Y); h = h * (1 - w) + q[..., 4] * w
    for p in sub or (): h = np.where(A_.inpoly((np.asarray(p, float) - [x0 - .5, y0 - .5]) * k, h.shape), 0, h)
    for p in add or (): h = np.where(A_.inpoly((np.asarray(p, float) - [x0 - .5, y0 - .5]) * k, h.shape), 1, h)
    m = flood(h > .5, ((seed[0] - x0 + .5) * k, (seed[1] - y0 + .5) * k)); inv = ~m; o = flood(inv, (1, 1)) | flood(inv, (W - 2, 1)) | flood(inv, (1, Hh - 2)) | flood(inv, (W - 2, Hh - 2)); rest = inv & ~o
    if rest.any(): m |= rest & ~(A_.big(rest.astype(F32), 60 * k * k) > .5)      # 小洞填上
    return np.where(A_.grow(m, 2), np.maximum(h, np.where(A_.grow(~m, 2), 0, 1)), 0), (x0 - .5, y0 - .5), k


# ---------- 高清头发：三张按原样重画的头（<id>_h.png、_h_s、_h_b，原画里 CROP 那一块放大的） ----------
CROP = (412, 24, 200)


def crops(id_):
    """头部三张图各是原画里的哪一块：face/<id>.json 的 head（没有就是大哥哥那一种）"""
    p = f'{DIR}/{id_}.json'; q = json.load(open(p))['head'] if os.path.exists(p) else {}; return {v: tuple(q.get(v, CROP)) for v in 'FSB'}


K = 5


def fill(A, m, steps=(2, 4, 8, 16, 32, 64)):
    """m 以外的地方用旁边的颜色补上（从近到远）"""
    out = A * m[..., None]; w = m.astype(F32)
    for s in steps:
        ws = gauss(m.astype(F32), s); cs = np.dstack([gauss(A[..., i] * m, s) for i in range(3)]) / np.maximum(ws, 1e-4)[..., None]; k = (np.clip(ws / .02, 0, 1) * (1 - w)); out = out + cs * k[..., None]; w = w + k
    md = np.median(A[m], 0); out = out + md * np.clip(1 - w, 0, 1)[..., None]
    for s, r in ((3, 2.5), (8, 8)): a = np.clip(gauss(m.astype(F32), r) * 2.2 - .1, 0, 1)[..., None]; a = np.where(m[..., None], 1, a); out = out * a + np.dstack([gauss(out[..., i], s) for i in range(3)]) * (1 - a)      # 补出来的地方抹匀（不然是一丝一丝的放射纹）
    return out.astype(F32)


class HairHD:
    def __init__(self, c, seed, ears=True, crop=None, low=64, nape=182, lim=39.0, sub=None, seeds=None, flow=None):
        CR = crops(c.id) if crop is None else dict.fromkeys('FSB', crop); self.c = c; a = c.art; self.x0, self.y0 = c.cx - 112, a.top - 12; self.W, self.H = 224, int(nape + 8 - self.y0); self.im, self.m, self.f, self.ink = {}, {}, {}, {}
        yy, xx = np.mgrid[0:self.H * K, 0:self.W * K].astype(F32); X, Y = self.x0 + (xx + .5) / K, self.y0 + (yy + .5) / K          # 原画坐标（像素左上角 = 整数）
        for v, sfx in (('F', ''), ('S', '_s'), ('B', '_b')):
            p = f'{DIR}/{c.id}_h{sfx}.png'; crop = CR[v]
            if not os.path.exists(p): continue
            A = down(_load(p)[..., :3], 2); bg = flood(A.min(-1) > .955, [(3, 3), (A.shape[1] - 4, 3), (3, int(A.shape[0] * .5)), (A.shape[1] - 4, int(A.shape[0] * .5))]); A = np.dstack([A, 1 - bg.astype(F32)]); s = A.shape[0] / crop[2]
            if v == 'F': xr, yr = X, Y
            else: sx, k, b0 = getattr(a, 'mid_' + v); xr, yr = (X - c.cx) * k + sx, (Y - a.top) * k + b0
            u, w = (xr - crop[0]) * s - .5, (yr - crop[1]) * s - .5; q = bil(A, u.ravel(), w.ravel()).reshape(*X.shape, 4); q[(u < 0) | (w < 0) | (u > A.shape[1] - 1) | (w > A.shape[0] - 1)] = (1, 1, 1, 0)
            rgb = q[..., :3]; sk = np.asarray(c.SK, F32); kk = (rgb * sk).sum(-1) / (sk * sk).sum(); res = np.linalg.norm(rgb - kk[..., None] * sk, axis=-1) / np.linalg.norm(sk) / np.maximum(kk, .5)
            h = 1 - sst(.60, .78, kk)
            if getattr(c, 'gold', False): h = np.maximum(h, sst(.095, .15, gauss(rgb[..., 1] - rgb[..., 2], .8)))      # 金头发和皮肤一样亮，靠「黄不黄」分
            if getattr(c, 'mono', False): h = np.minimum(h, 1 - sst(.07, .13, gauss(rgb[..., 0] - rgb[..., 2], .8)))          # 黑头发：发红的（额头上的影子、脸的描边）都不算
            if getattr(c, 'red', False): h = np.minimum(h, sst(.16, .24, gauss(rgb[..., 0] - rgb[..., 1], .6)))          # 红头发：眼睛、眉毛、黑衣服都没这么红
            h = np.minimum(h, sst(.35, .65, q[..., 3]))
            if v == 'F' and getattr(c, 'fh', None) is not None: b, _ = browmask(c, c.fh, X, Y, lim); h = np.where(gauss(A_.grow(b, K * 1.5).astype(F32), 1.2) > .5, 0, h)
            for P in (sub or {}).get(v, ()): h = np.where(A_.inpoly((np.asarray(P, float) - [self.x0, self.y0]) * K, h.shape), 0, h)
            h = np.where(Y > (nape if v != 'F' else flow or c.eye + .14 * (c.chin - c.eye)), 0, h); m = h > .5; r = K * 1.25; n_ = gauss((~m).astype(F32), r * .55) < .42; op = gauss(n_.astype(F32), r * .7) > .22; low_ = Y > c.eye - 5; m2 = m & (op | ~low_)        # 眼睛以下只留成块的（耳朵、脸的描边去掉）
            R_ = lambda r, g: (lambda e: A_.grow(A_.grow(e, r), g) & m)(~A_.grow(~m, r)); big_ = R_(K * 1.7, K * 1.6); near = np.zeros_like(m) if v != 'F' or getattr(c, 'fh', None) is None else A_.grow(b, K * 5); m2 = np.where((Y > c.eye - 8) | near, m2 & big_, m2)
            sd = (seeds or {}).get(v) or (seed if v == 'F' else (c.cx, c.eye - 60)); m2 = flood(m2, ((sd[0] - self.x0) * K, (sd[1] - self.y0) * K)); o = flood(~m2, [(1, 1), (m2.shape[1] - 2, 1), (1, m2.shape[0] - 2), (m2.shape[1] - 2, m2.shape[0] - 2), (int((c.cx - self.x0) * K), m2.shape[0] - 2)]); rest = ~m2 & ~o; m2 = m2 | (rest & ~(A_.big(rest.astype(F32), 60 * K * K) > .5))
            self.im[v], self.m[v] = rgb, np.where(A_.grow(m2, 2), np.where(A_.grow(~m2, 2), h, 1), 0).astype(F32)
            core = gauss((~m2).astype(F32), K * 1.1) < .05; self.f[v] = fill(rgb, core & m2); self.ink[v] = fill(rgb, gauss((~m2).astype(F32), K * .16) < .25)

    def fit(self, E, pc=28, off=4.0):
        """头发的底形照三张图的轮廓量：贴着凹下去的地方，翘出去的尖留在外面"""
        c = self.c; g = lambda v: np.where(self.m[v] > .5); M = E['mid']
        def ext(v):
            m = self.m[v] > .5; o = []
            for i in range(0, m.shape[0], 3):
                x = np.where(m[i])[0]
                if len(x): o.append((self.y0 + i / K, self.x0 + x[0] / K - c.cx, self.x0 + (x[-1] + 1) / K - c.cx))
            return np.asarray(o)
        tops = []
        for v in self.m:
            m = self.m[v] > .5; x0 = c.cx + (c.hd if v == 'S' else 0); j = [int((x0 + q - self.x0) * K) for q in range(-24, 25, 3)]; tops += [self.y0 + np.argmax(m[:, i]) / K for i in j if m[:, i].any()]
        E['crown'] = float(np.percentile(tops, 72)) + 1.0; k = lambda y: (1 - np.clip((M - y) / (M - E['crown']), 0, .999) ** 2.25) ** (1 / 2.25)
        q = ext('F'); r = q[(q[:, 0] > E['crown'] + 14) & (q[:, 0] < c.eye - 12)]; E['hw'] = float(np.percentile(np.concatenate([-r[:, 1], r[:, 2]]) / np.tile(k(r[:, 0]), 2), pc)) - 1
        if 'S' in self.m:
            q = ext('S'); r = q[(q[:, 0] > E['crown'] + 14) & (q[:, 0] < c.eye - 12)]; E['b'] = float(np.percentile((c.hd - r[:, 1]) / k(r[:, 0]), pc)) - 1
            r = r[r[:, 0] < M + 4]; E['f'] = float(np.percentile((r[:, 2] - c.hd) / k(r[:, 0]), pc)) - off - 1
        print('EGG HD', {a: round(b, 1) for a, b in E.items()})

    def at_ink(self, v, u, y):
        """带着图里外圈那道深色描边（翘出去的尖用：描边画在贴图上，从窄的那一面看就没有黑边）"""
        return bil(self.ink[v], (u - self.x0) * K - .5, (y - self.y0) * K - .5)

    def at(self, v, u, y):
        """(u, y)：F 的 x、S 的 cx + d、B 的 2cx - x"""
        return bil(self.f[v], (u - self.x0) * K - .5, (y - self.y0) * K - .5)

    def contour(self, v, eps=.5, sub=None):
        m = self.m[v]
        for P in sub or (): m = np.where(A_.inpoly((np.asarray(P, float) - [self.x0, self.y0]) * K, m.shape), 0, m)
        s = flood(m > .5, ((self.c.cx - self.x0) * K, (self.c.eye - 60 - self.y0) * K)); return A_.contour(np.where(A_.grow(s, 2), m, 0), eps * K) / K + [self.x0, self.y0]
