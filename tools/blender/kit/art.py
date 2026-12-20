# 回声岛 · 照着原画取东西（只用 numpy + Blender 自己的读图）
#
# 原画 art/people/cut/<id>.png（正面）、_s（侧面，脸朝右）、_b（背面），都是 1024×1024 透明底、同一个人站同一个姿势。
# Art 把三张对齐到同一把尺子（脚底、头顶一样高），再做三件事：
#   pick(x, y)            这里是什么颜色
#   run('F', y, x)        这一行上、含 x 的那一段轮廓从哪到哪（量身子、胳膊、腿多粗）
#   tone('F', 底色)       这块料子在原画里哪儿是阴影、哪儿是线、哪儿是亮处 → 干净的几块平涂（不是把原画贴上去：颜色是我们自己的几种，边是重新算的）
#   mask / contour        某种颜色的那一块的轮廓（头发的刘海、碎尖照它剪）
import os
import numpy as np

F32 = np.float32
CUT = os.environ.get('ECHO_CUT', 'C:/Claude/echo-island/art/people/cut')
_cache = {}


def _load(path):
    try:
        import bpy
        im = bpy.data.images.load(path); im.colorspace_settings.name = 'Non-Color'; im.alpha_mode = 'CHANNEL_PACKED'
        w, h = im.size; a = np.empty(w * h * 4, F32); im.pixels.foreach_get(a); bpy.data.images.remove(im)
        return a.reshape(h, w, 4)[::-1].copy()
    except ImportError:
        from PIL import Image
        return np.asarray(Image.open(path).convert('RGBA')).astype(F32) / 255


def gauss(a, s):
    r = int(np.ceil(s * 3)); x = np.arange(-r, r + 1); k = np.exp(-(x / s) ** 2 / 2); k = (k / k.sum()).astype(F32)
    for ax in (0, 1):
        p = [(0, 0)] * a.ndim; p[ax] = (r, r); q = np.pad(a, p, mode='edge'); o = np.zeros_like(a)
        for i, w in enumerate(k):
            sl = [slice(None)] * a.ndim; sl[ax] = slice(i, i + a.shape[ax]); o += q[tuple(sl)] * w
        a = o
    return a


def sst(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def dil(m, r): return gauss(m.astype(F32), max(r * .5, .5)) > .06


def bil(A, u, v):
    """双线性取样；A (H,W) 或 (H,W,k)，u 列 v 行"""
    H, W = A.shape[:2]
    u = np.clip(u, 0, W - 1.001); v = np.clip(v, 0, H - 1.001)
    x, y = u.astype(int), v.astype(int); fx, fy = (u - x).astype(F32), (v - y).astype(F32)
    if A.ndim == 3: fx, fy = fx[:, None], fy[:, None]
    return (A[y, x] * (1 - fx) + A[y, x + 1] * fx) * (1 - fy) + (A[y + 1, x] * (1 - fx) + A[y + 1, x + 1] * fx) * fy


def _bbox(al):
    ys = np.where((al > .5).any(1))[0]; xs = np.where((al > .5).any(0))[0]; return xs[0], ys[0], xs[-1] + 1, ys[-1] + 1


class Art:
    def __init__(self, id_, side=None, cx=None):
        self.id = id_
        F = _load(f'{CUT}/{id_}.png'); self.im = {'F': F}
        x0, y0, x1, y1 = _bbox(F[..., 3]); self.top, self.foot = float(y0), float(y1)
        self.cx = float(cx if cx is not None else self._mid(F[..., 3], y1 - 60, y1 - 8))
        for v, s in (('S', '_s'), ('B', '_b')):
            p = f'{CUT}/{id_}{s}.png'
            if not os.path.exists(p): continue
            A = _load(p); a0, b0, a1, b1 = _bbox(A[..., 3]); k = (b1 - b0) / (y1 - y0)
            if v == 'B': sx = self._mid(A[..., 3], b1 - 60, b1 - 8)
            else: sx = side if side is not None else self._mid(A[..., 3], int(b0 + .52 * (b1 - b0)), int(b0 + .62 * (b1 - b0)))
            # 新的图：x' = cx + (x - sx)/k（侧面的中线也放在 cx 上），y' = top + (y - b0)/k
            H, W = F.shape[:2]; yy, xx = np.mgrid[0:H, 0:W].astype(F32)
            u = (xx - self.cx) * k + sx; w = (yy - y0) * k + b0
            q = bil(A, u.ravel(), w.ravel()).reshape(H, W, 4); q[(u < 0) | (u > W - 1) | (w < 0) | (w > H - 1)] = 0
            self.im[v] = q; setattr(self, 'mid_' + v, (float(sx), float(k), float(b0)))
        self._t = {}

    @staticmethod
    def _mid(al, r0, r1):
        m = []
        for y in range(int(r0), int(r1), 3):
            xs = np.where(al[y] > .5)[0]
            if len(xs): m.append((xs[0] + xs[-1]) / 2)
        return float(np.median(m))

    def has(self, v): return v in self.im

    def pick(self, x, y, view='F', r=4):
        A = self.im[view]; q = A[int(y) - r:int(y) + r + 1, int(x) - r:int(x) + r + 1].reshape(-1, 4); q = q[q[:, 3] > .9]
        return np.median(q[:, :3], 0) if len(q) else np.array([.5, .5, .5], F32)

    def run(self, view, y, x, gap=3):
        """(x0, x1) 或 None；缝比 gap 窄的算连着"""
        al = self.im[view][int(round(y)), :, 3] > .5; x = int(round(x))
        if not al[x]:
            n = np.where(al)[0]
            if not len(n) or np.abs(n - x).min() > 6: return None
            x = n[np.abs(n - x).argmin()]
        a = x
        while a > 0 and al[max(a - gap, 0):a].any(): a -= 1
        b = x
        while b < len(al) - 1 and al[b + 1:b + 1 + gap].any(): b += 1
        return float(a), float(b + 1)

    # ---------- 料子在原画里的几种色调 ----------
    def med(self, view, bases, **kw):
        """这几种底色在原画里的中间色（tone 的 rat 是相对它的）"""
        self.tone(view, bases, **kw); d = dict(tol=.10, sh=(.80, .90), hi=None, blur=1.6, edge=3.5, line=(.16, .26)); d.update(kw); return self._md[(view, tuple(np.round(np.ravel(bases), 3)), d['tol'], d['sh'], d['hi'], d['blur'], d['edge'], d['line'])]

    def tips(self, view, y1, cx, r=8.0, amin=22, lmin=4.5):
        """头发外轮廓上一个一个的尖：[(尖, 根, 中间, 根有多宽)…]。把轮廓「磨圆」（开运算），磨掉的那些块就是尖"""
        al = self.im[view][..., 3] > .5; x0, y0, x1, _ = _bbox(al & (np.arange(al.shape[0])[:, None] < y1)); P = int(r * 2 + 6); x0, y0 = int(x0) - P, int(y0) - P; m = al[y0:int(y1) + P, x0:int(x1) + P].copy()
        core = grow(~grow(~m, r), r) & m; res = m & ~grow(core, .9); o = []; yy, xx = np.mgrid[0:m.shape[0], 0:m.shape[1]]; lim = y1 - y0
        while res.any():
            y, x = [int(v[0]) for v in np.where(res)]; c = flood(res, (x, y)); res &= ~c
            if c.sum() < amin: continue
            p = np.stack([xx[c], yy[c]], 1).astype(float); nb = c & grow(core, 2.1)
            if not nb.any(): continue
            b = np.stack([xx[nb], yy[nb]], 1).astype(float); bm = b.mean(0); t = p[np.linalg.norm(p - bm, axis=1).argmax()]; u = t - bm; L = np.linalg.norm(u)
            if L < lmin or t[1] > lim: continue
            u /= L; w = np.ptp((b - bm) @ np.array([-u[1], u[0]])) + 2; off = np.array([x0 + .5, y0 + .5]); o.append((t + off, bm + off, p.mean(0) + off, float(w)))
        return o

    def core(self, view, y1, r=8.0):
        """磨圆以后的外轮廓（只看 y1 以上）：[(y, 左, 右)…]"""
        al = self.im[view][..., 3] > .5; m = al.copy(); m[int(y1) + int(r * 3):] = False; c = grow(~grow(~m, r), r) & m; o = []
        for y in range(int(y1)):
            n = np.where(c[y])[0]
            if len(n): o.append((y, float(n[0]), float(n[-1] + 1)))
        return o

    # ---------- 料子在原画里的几种色调 ----------
    def tone(self, view, bases, tol=.10, sh=(.80, .90), hi=None, blur=1.6, edge=3.5, line=(.16, .26), only=None):
        """bases：一种或几种底色。返回 (cls, shade, line, hi)：cls = 每个像素算第几种底色（取不到的用最近的补），其余 0..1"""
        key = (view, tuple(np.round(np.ravel(bases), 3)), tol, sh, hi, blur, edge, line) + (('only',) if only is not None else ())
        if key in self._t: return self._t[key]
        A = self.im[view]; rgb, al = A[..., :3], A[..., 3]
        # 只算人那一块
        x0, y0, x1, y1 = _bbox(al); P = 12; H, W = al.shape
        x0, y0, x1, y1 = max(x0 - P, 0), max(y0 - P, 0), min(x1 + P, W), min(y1 + P, H)
        rgb, al = rgb[y0:y1, x0:x1], al[y0:y1, x0:x1]
        solid = al > .5
        O, K = [], []
        for b in np.atleast_2d(np.asarray(bases, F32)):
            bb = (b * b).sum(); k = (rgb * b).sum(-1) / bb
            res = np.linalg.norm(rgb - k[..., None] * b, axis=-1) / np.sqrt(bb) / np.maximum(k, .4)
            O.append((1 - sst(tol, tol * 1.8, res)) * solid * (k > .42) * (k < (max(1.35, hi[1] * 1.5) if hi else 1.35))); K.append(k.astype(F32))
        O, K = np.stack(O).astype(F32), np.stack(K)
        i = O.argmax(0) if len(O) > 1 else np.zeros(al.shape, int)
        if len(O) > 1:                                                        # 几种都像：挑亮度最接近的
            sc = O - .35 * np.abs(1 - K); i = sc.argmax(0)
        own = np.take_along_axis(O, i[None], 0)[0]; k = np.take_along_axis(K, i[None], 0)[0]
        lum = rgb.mean(-1); lb = np.asarray([np.mean(b) for b in np.atleast_2d(bases)], F32)
        dark = solid & (k < .50) | solid & (lum < lb[i] * .46)
        foreign = solid & (own < .3) & ~dark
        foreign = gauss(foreign.astype(F32), 1.2) > .4
        ed = dil(foreign | ~solid, edge)
        w = gauss(own, blur); kb = gauss(own * k, blur) / np.maximum(w, 1e-3)
        s = np.where(w > .08, 1 - sst(sh[0], sh[1], kb), 0); s = sst(.38, .62, gauss(s, 2.0)); s = big(s * (1 - dil(foreign | ~solid, 10)), 130)         # 小碎块抹掉，边圆一点；贴着外轮廓、贴着别的料子的不要（腋下、袖子边上的脏印）
        w5 = gauss(own, 5); loc = gauss(own * k, 5) / np.maximum(w5, 1e-3)
        d = np.where(solid, loc - gauss(k, .7), 0)
        l = sst(line[0], line[1], d) * (~ed) * (w5 > .25)
        h = sst(hi[0], hi[1], kb) * (w > .25) if hi else np.zeros_like(s)
        if len(O) > 1:                                                        # 取不到的地方用最近的补
            cls = np.full(al.shape, -1)
            for r in (1.0, 3, 8, 20):
                q = np.stack([gauss(o * (i == n), r) for n, o in enumerate(O)]); j = q.argmax(0); cls = np.where((cls < 0) & (q.max(0) > .08), j, cls)
            cls = np.maximum(cls, 0)
        else: cls = np.zeros(al.shape, int)

        BB = np.atleast_2d(np.asarray(bases, F32))[cls]; fo2 = foreign | dark & dil(foreign, 5.0) if np.mean(bases) > .6 else foreign; ok = solid & ~dil(~solid, 6.5) & ~dil(fo2, 6.0) & (w5 > .12) & (True if only is None else only[y0:y1, x0:x1]); wr = np.clip(gauss(ok.astype(F32), 1.2) * 2 - 1, 0, 1)[..., None]
        near = np.abs(rgb / np.maximum(BB, .04) - 1).max(-1) < (.09 if BB.mean() > .6 else .16); q = ok & near; md = np.stack([np.median(rgb[q & (cls == n)], 0) if (q & (cls == n)).sum() > 60 else b for n, b in enumerate(np.atleast_2d(np.asarray(bases, F32)))]); self._md = getattr(self, '_md', {}); self._md[key] = md
        BM = md[cls]; lr = np.clip(lum / np.maximum(BM.mean(-1), .04), .10, 1.36); ch = np.clip(rgb / np.maximum(BM, .04) / np.maximum(rgb.mean(-1) / np.maximum(BM.mean(-1), .04), .05)[..., None], .75, 1.3); rr = lr[..., None] * (1 + (ch - 1) * .6)
        if BM.mean() > .6:                                                       # 浅色料子：成片的深色不是它自己的（旁边衣服的里子、影子）
            lf = gauss(lr * ok, 4) / np.maximum(gauss(ok.astype(F32), 4), 1e-3); ok = ok & ~dil(lf < .74, 6); wr = np.clip(gauss(ok.astype(F32), 1.2) * 2 - 1, 0, 1)[..., None]
        fl, fw = np.ones_like(rr), np.zeros(al.shape, F32); okf = ok.astype(F32)                    # 贴着轮廓和别的料子的地方：用里面最近的颜色补出去
        for r_ in (14, 6, 2.5):
            g = gauss(okf, r_); a_ = np.clip(g * 6 - .25, 0, 1)[..., None]; fl = fl * (1 - a_) + np.stack([gauss(rr[..., n] * okf, r_) for n in range(3)], -1) / np.maximum(g, 1e-3)[..., None] * a_
        rr = np.clip(rr + 1.1 * (rr - np.stack([gauss(rr[..., n], 1.3) for n in range(3)], -1)), .10, 1.40)   # 线再锐一点（贴图上看着才清楚）
        rat = fl * (1 - wr) + rr * wr                                           # 原画比底色深多少、浅多少（逐像素）

        def full(a, v=0.0):
            o = np.full((H, W), v, a.dtype); o[y0:y1, x0:x1] = a; return o
        r = tuple(full(a) for a in (cls.astype(F32), s.astype(F32), l.astype(F32), h.astype(F32), own.astype(F32))) + (tuple(full(rat[..., n].astype(F32), 1.0) for n in range(3)),)
        self._t[key] = r
        return r

    def dark_of(self, view, base, **kw):
        """这块料子在原画里阴影是什么颜色（取不到 = 底色压暗）"""
        _, s, _, _, own, _ = self.tone(view, [base], **kw); m = (s > .8) & (own > .6)
        b = np.asarray(base, F32)
        if m.sum() < 60: return b * np.array([.76, .73, .77], F32)
        q = np.median(self.im[view][m][:, :3], 0); lo, hi = b * .62, b * .88
        return np.clip(q, lo, hi)

    # ---------- 某种颜色的一块的轮廓 ----------
    def mask(self, view, base, seed, box=None, tol=.085, add=None, sub=None, sm=1.0, kmin=.42, kmax=1.42, close=2.4, hole=260, no=None, open_=0.0, rim=None):
        """含 seed 的那一整块（连着里面的深色线、亮处），(H,W) 0..1。box 只看这一块；add / sub：多边形，另外加上 / 去掉的地方"""
        A = self.im[view]; rgb, al = A[..., :3], A[..., 3]; b = np.asarray(base, F32); bb = (b * b).sum()
        k = (rgb * b).sum(-1) / bb; res = np.linalg.norm(rgb - k[..., None] * b, axis=-1) / np.sqrt(bb) / np.maximum(k, .5)
        m = (al > .5) & (res < tol) & (k > kmin) & (k < kmax)
        for q in no or ():                                                    # 更像皮肤的不算
            q = np.asarray(q, F32); kq = (rgb * q).sum(-1) / (q * q).sum(); rq = np.linalg.norm(rgb - kq[..., None] * q, axis=-1) / np.sqrt((q * q).sum()) / np.maximum(kq, .5); m &= ~((rq < res) & (kq > .62))
        if box is not None:
            box = [max(v, 0) for v in box]; q = np.zeros_like(m); q[int(box[1]):int(box[3]), int(box[0]):int(box[2])] = 1; m &= q
        m = gauss(m.astype(F32), .7) > .5
        m = ~grow(~grow(m, close), close)                                     # 合上里面的细线
        if open_:                                                             # 细线（脸的轮廓线）断开，头发尖留着
            core = grow(flood(~grow(~m, open_), seed), open_ * 2.2); m = m & core
        if rim:                                                               # 外轮廓上的尖只剩描边的深色：rim（y）以上、贴着外面的也算进来
            s = al > .5; c = s & grow(~s, 6) & grow(m, 13); c[int(rim):] = False
            for q in no or ():
                q = np.asarray(q, F32); kq = (rgb * q).sum(-1) / (q * q).sum(); rq = np.linalg.norm(rgb - kq[..., None] * q, axis=-1) / np.sqrt((q * q).sum()) / np.maximum(kq, .5); c &= ~((rq < .10) & (kq > .62))
            m = m | c; m = ~grow(~grow(m, 1.5), 1.5)
        for p in sub or (): m &= ~inpoly(p, m.shape)
        for p in add or (): m |= inpoly(p, m.shape)
        m = flood(m, seed)
        x0, y0, x1, y1 = [int(v) for v in _bbox(m)]; inv = ~m[y0 - 1:y1 + 1, x0 - 1:x1 + 1]; o = flood(inv, (0, 0)); rest = inv & ~o
        while rest.any():                                                     # 小洞填上，大洞（脸）留着
            yy, xx = np.where(rest); h = flood(rest, (xx[0], yy[0])); rest &= ~h
            if h.sum() < hole: m[y0 - 1:y1 + 1, x0 - 1:x1 + 1] |= h
        return gauss(m.astype(F32), sm)


def big(s, area):
    """一块一块的阴影，太小的整块不要"""
    m = s > .5; lab = np.zeros(m.shape, int); n = 0; H, W = m.shape; out = np.zeros(m.shape, bool)
    for y, x in zip(*np.where(m)):
        if lab[y, x]: continue
        n += 1; st = [(y, x)]; lab[y, x] = n; Q = []
        while st:
            a, b = st.pop(); Q.append((a, b))
            for c, d in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                if 0 <= c < H and 0 <= d < W and m[c, d] and not lab[c, d]: lab[c, d] = n; st.append((c, d))
        if len(Q) >= area: q = np.asarray(Q); out[q[:, 0], q[:, 1]] = True
    return s * np.clip(gauss(out.astype(F32), 1.5) * 2.2, 0, 1)


def grow(m, r):
    """m 往外长 r 个像素"""
    o = m.copy(); n = int(np.ceil(r))
    for dy in range(-n, n + 1):
        for dx in range(-n, n + 1):
            if (dx or dy) and dx * dx + dy * dy <= r * r: o |= np.roll(np.roll(m, dy, 0), dx, 1)
    return o


def inpoly(P, shape):
    P = np.asarray(P, float); H, W = shape; yy, xx = np.mgrid[0:H, 0:W]; o = np.zeros(shape, bool)
    for i in range(len(P)):
        (ax, ay), (bx, by) = P[i], P[(i + 1) % len(P)]
        if ay == by: continue
        o ^= ((ay > yy) != (by > yy)) & (xx < ax + (yy - ay) * (bx - ax) / (by - ay))
    return o


def flood(m, seed):
    """含 seed（一个 (x,y) 或几个）的连通块"""
    H, W = m.shape; o = np.zeros_like(m); sd = [seed] if np.ndim(seed) == 1 else list(seed)
    st = []
    for x, y in sd:
        x, y = int(x), int(y)
        if not m[y, x]:
            yy, xx = np.where(m[max(y - 9, 0):y + 10, max(x - 9, 0):x + 10])
            if not len(yy): continue
            i = np.argmin((yy - 9) ** 2 + (xx - 9) ** 2); y, x = max(y - 9, 0) + yy[i], max(x - 9, 0) + xx[i]
        st.append((y, x))
    while st:                                                                 # 一行一行填
        y, x = st.pop()
        if o[y, x] or not m[y, x]: continue
        a = x
        while a > 0 and m[y, a - 1] and not o[y, a - 1]: a -= 1
        b = x
        while b < W - 1 and m[y, b + 1] and not o[y, b + 1]: b += 1
        o[y, a:b + 1] = True
        for yy in (y - 1, y + 1):
            if 0 <= yy < H:
                q = m[yy, a:b + 1] & ~o[yy, a:b + 1]
                if q.any():
                    i = np.where(q & ~np.concatenate([[False], q[:-1]]))[0]; st += [(yy, a + j) for j in i]
    return o


def contour(m, eps=1.2, lv=.5):
    """最大的一圈轮廓（像素坐标 (n,2)），先沿格子走一圈再简化"""
    H, W = m.shape; b = m > lv; b[0] = b[-1] = False; b[:, 0] = b[:, -1] = False
    # 边：格子之间的线段，内部在左手边
    E = {}
    up = b & ~np.roll(b, 1, 0); dn = b & ~np.roll(b, -1, 0); lf = b & ~np.roll(b, 1, 1); rt = b & ~np.roll(b, -1, 1)
    for y, x in zip(*np.where(up)): E.setdefault((x, y), []).append((x + 1, y))
    for y, x in zip(*np.where(rt)): E.setdefault((x + 1, y), []).append((x + 1, y + 1))
    for y, x in zip(*np.where(dn)): E.setdefault((x + 1, y + 1), []).append((x, y + 1))
    for y, x in zip(*np.where(lf)): E.setdefault((x, y + 1), []).append((x, y))
    best = None
    while E:
        s = next(iter(E)); p = s; L = [s]
        while p in E:
            q = E[p].pop(); 
            if not E[p]: del E[p]
            p = q
            if p == s: break
            L.append(p)
        if best is None or len(L) > len(best): best = L
    C = np.asarray(best, float)
    # 亚像素：沿梯度挪到 0.5 的位置，再平滑一点
    g = np.gradient(m.astype(F32)); 
    for _ in range(3):
        v = bil(m, C[:, 0] - .5, C[:, 1] - .5); gx, gy = bil(g[1], C[:, 0] - .5, C[:, 1] - .5), bil(g[0], C[:, 0] - .5, C[:, 1] - .5)
        n2 = np.maximum(gx * gx + gy * gy, 4e-3); st = np.clip((lv - v) / n2, -2, 2); C[:, 0] += np.clip(gx * st, -.7, .7); C[:, 1] += np.clip(gy * st, -.7, .7)
    return simplify(C, eps)


def simplify(C, eps):
    """闭合折线 Douglas-Peucker"""
    n = len(C); i0 = 0; i1 = int(np.argmax(((C - C[0]) ** 2).sum(1)))

    def dp(a, b):
        if b - a < 2: return []
        p, q = C[a], C[b % n]; d = q - p; L = np.hypot(*d) + 1e-9; w = C[a + 1:b] - p; e = np.abs(d[0] * w[:, 1] - d[1] * w[:, 0]) / L
        k = int(e.argmax())
        return [] if e[k] < eps else dp(a, a + 1 + k) + [a + 1 + k] + dp(a + 1 + k, b)
    import sys; sys.setrecursionlimit(5000)
    return C[[i0] + dp(i0, i1) + [i1] + dp(i1, n)]


# ---------- 头发里的发丝线：从原画里描成一条条折线 ----------
def thin(m):
    """细化成一个像素宽（Zhang–Suen）"""
    m = m.copy()
    while True:
        n0 = m.sum()
        for s in (0, 1):
            p = [np.roll(np.roll(m, dy, 0), dx, 1) for dy, dx in ((1, 0), (1, -1), (0, -1), (-1, -1), (-1, 0), (-1, 1), (0, 1), (1, 1))]      # N NE E SE S SW W NW
            b = sum(q.astype(int) for q in p); a = sum(((~p[i]) & p[(i + 1) % 8]).astype(int) for i in range(8)); N, E, S_, W = p[0], p[2], p[4], p[6]
            c = (~(N & E & S_) & ~(E & S_ & W)) if s == 0 else (~(N & E & W) & ~(N & S_ & W)); m &= ~(m & (b >= 2) & (b <= 6) & (a == 1) & c)
        if m.sum() == n0: return m


def paths(m, minlen=18, eps=1.6):
    """细线图 → 折线（从端点开始走，岔口接着走最直的那条）"""
    P = {(int(x), int(y)) for y, x in zip(*np.where(m))}; nb = lambda p: [(p[0] + a, p[1] + b) for a in (-1, 0, 1) for b in (-1, 0, 1) if (a or b) and (p[0] + a, p[1] + b) in P]
    out = []
    while P:
        e = [p for p in P if len(nb(p)) == 1]; s = min(e, key=lambda p: p[1]) if e else next(iter(P)); L = [s]; P.discard(s)
        while True:
            q = nb(L[-1])
            if not q: break
            if len(L) > 5: d = np.subtract(L[-1], L[-6]); q.sort(key=lambda r: -np.dot(np.subtract(r, L[-1]), d) / np.hypot(*np.subtract(r, L[-1])))
            for r in q: P.discard(r)
            L.append(q[0])
        L = np.asarray(L, float)
        if len(L) < 6 or np.abs(np.diff(L, axis=0)).max(1).sum() < minlen: continue
        k = 5; pad = np.vstack([np.repeat(L[:1], k, 0), L, np.repeat(L[-1:], k, 0)]); L = np.stack([np.convolve(pad[:, i], np.ones(2 * k + 1) / (2 * k + 1), 'valid') for i in (0, 1)], 1); out.append(L)
    return sorted(out, key=lambda L: -len(L))


def strands(art, view, base, seed, box, tol=.14, minlen=20, top=14, lv=.10, kmax=1.42, inset=5.0, sub=None, no=None):
    """头发那一块里面的深色发丝线，长的在前"""
    A = art.im[view]; m = art.mask(view, base, seed, box, tol=tol, kmax=kmax, close=3.4, hole=900, sub=sub, no=no) > .5; w = m.astype(F32); lum = A[..., :3].mean(-1); loc = gauss(lum * w, 6) / np.maximum(gauss(w, 6), 1e-3)
    d = (loc - gauss(lum, .8)) / np.maximum(loc, .08); inn = ~grow(~m, inset); l = (d > lv) & inn
    o = []
    for L in paths(thin(l), minlen)[:top]:
        n = max(int(len(L) / 9), 3); o.append([tuple(q) for q in L[np.linspace(0, len(L) - 1, n).astype(int)]])
    return o
