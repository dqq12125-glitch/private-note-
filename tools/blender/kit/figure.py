# 回声岛 · 人物建模零件（正常身材的人，照原画的三面图搭）
#
# 和怪兽一个办法：一块一块建、颜色干净地画上去、细的深色描边。不一样的是人要像原画：
#   先量原画（art/people/cut/<id>.png 正面、_s 侧面、_b 背面），位置全部用「原画的像素」写，Ref 负责换成模型坐标。
#   原画坐标写成 (x, d, y)：x 往画面右（= 人物自己的左边），d 往前（脸那边）为正，y 往下（和图片一样）。
#
# 写法 → 做什么
#   R = Ref(cx=512, foot=987, top=37, side=545)      一个人的尺子：中线、脚底、头顶、侧面图上身体的中线
#   ell(cx, cd, y, rx, rd, n, sq=2, a0=0, a1=360)     一圈（俯视的椭圆，sq 大 = 方一点）；角度 0 = 正前方，90 = 人物的左边
#   R.loft('名字', [圈, 圈…], skin, closed=True)       一圈圈连成皮（衣服、胳膊、腿、包……）；closed=False 是一片（外套敞着的前襟），out = 朝哪边算外面
#   R.ribbon('名字', 路径, 宽, 厚, skin, out=…)        带子（背带、皮带、绳子）
#   R.lock('名字', 路径, 宽, 厚, skin, out=…)          一绺头发：中间有棱、到尖上收成一个点
#   画在皮上的（位置也用原画像素，从正面 F / 背面 B / 侧面 S 投过去）：
#     R.line('F', [(x,y)…], 颜色, 粗)   R.area('F', [(x,y)…], 颜色)   R.band('y', y0, y1, 颜色)   R.img('F', 画布, 框)
#   Fig(R, 关节点…)                                   骨头和权重（接口和 kit/human.py 的 Body 一样，pexport 直接能用）
import math
import numpy as np
from .base import F32, Part, catmull, mirror, rgb, smoothstep, unit
from .human import Body

__all__ = ['Ref', 'Fig', 'ell', 'resample', 'arcpath']


def ell(cx, cd, y, rx, rd, n, sq=2.0, a0=0.0, a1=360.0, rdb=None, dy=None, angs=None):
    """俯视的一圈 (n,3) 原画坐标。rdb = 后半圈的深度（不写和前面一样）；dy(角度) 另外加的高低"""
    full = abs(a1 - a0 - 360) < 1e-6
    a = np.radians(np.asarray(angs, float)) if angs is not None else np.radians(np.linspace(a0, a1, n, endpoint=not full))
    s, c = np.sin(a), np.cos(a)
    e = 2.0 / sq
    x = cx + rx * np.sign(s) * np.abs(s) ** e
    d = cd + np.where(c >= 0, rd, rd if rdb is None else rdb) * np.sign(c) * np.abs(c) ** e
    yy = np.full(len(a), float(y))
    if dy is not None: yy = yy + dy(a)
    return np.stack([x, d, yy], 1)


def resample(P, n, closed=False):
    """折线按长度重新取 n 个点"""
    P = np.asarray(P, float)
    if closed: P = np.vstack([P, P[:1]])
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    t = np.linspace(0, L[-1], n, endpoint=not closed)
    return np.stack([np.interp(t, L, P[:, k]) for k in range(P.shape[1])], 1)


def arcpath(pts, n):
    """经过每个点的圆滑曲线，按长度均匀取 n 个点"""
    pts = np.asarray(pts, float)
    return resample(pts if len(pts) == 2 else catmull(pts, max(60, n * 8)), n)


def _normals(V, F, weld):
    """面积加权的圆滑法线；weld[i] = 这个点和哪个点是同一个位置"""
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    cr = np.cross(b - a, c - a)
    acc = np.zeros_like(V)
    for k in range(3): np.add.at(acc, weld[F[:, k]], cr)
    n = acc[weld]
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-15)


class Ref:
    def __init__(self, cx=512, foot=987, top=37, side=545):
        self.cx, self.foot, self.top, self.side = cx, foot, top, side
        self.S = float(foot - top)

    def P(self, q):
        """原画坐标 (x, d, y) → 模型坐标"""
        q = np.asarray(q, float)
        return np.stack([(q[..., 0] - self.cx) / self.S, -q[..., 1] / self.S, (self.foot - q[..., 2]) / self.S], -1)

    def art(self, pos):
        """模型坐标 → 原画 (x, d, y)"""
        return pos[:, 0] * self.S + self.cx, -pos[:, 1] * self.S, self.foot - pos[:, 2] * self.S

    # ---------- 放样 ----------
    def loft(self, name, rings, skin, closed=True, line=1.0, dense=1.0, out=None, cap0=False, cap1=False, cell=None, nsrc=None):
        """rings：每圈 (n,3) 原画坐标，圈数 ≥ 2。closed：首尾相接。cap0 / cap1：两头用一个点封上（写坐标 = 收到那个尖上）。
        out：一片的东西朝哪边算外面（原画方向 (x,d,y)）；不写就按体积判断。cell(i, j)：返回 False 的格子不要。
        nsrc：法线照另一组圈算（脸上的鼻子：形状是凸的，光影照没有鼻子的算，脸才干净）"""
        G = np.asarray([self.P(r) for r in rings])
        m, n = G.shape[:2]
        if closed: G = np.concatenate([G, G[:, :1]], 1)
        k = G.shape[1]
        V = G.reshape(-1, 3)
        id_ = np.arange(m * k).reshape(m, k)
        weld = np.arange(m * k)
        if closed: weld[id_[:, -1]] = id_[:, 0]
        F = []
        for i in range(m - 1):
            for j in range(k - 1):
                if cell and not cell(i, j): continue
                a, b, c, d = id_[i, j], id_[i, j + 1], id_[i + 1, j + 1], id_[i + 1, j]
                if np.linalg.norm(V[a] - V[c]) <= np.linalg.norm(V[b] - V[d]): F += [[a, b, c], [a, c, d]]      # 沿短的那条对角线切
                else: F += [[a, b, d], [b, c, d]]
        seg = np.linalg.norm(np.diff(G, axis=1), axis=2)                       # 每圈上一段多长
        xs = np.concatenate([np.zeros((m, 1)), np.cumsum(seg, 1)], 1)
        xs = xs - xs[:, -1:] * .5
        ys = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2).mean(1))])
        flat = np.stack([xs, np.repeat(ys[:, None], k, 1)], -1).reshape(-1, 2)
        uv = np.stack([np.repeat((ys / max(ys[-1], 1e-9))[:, None], k, 1), np.repeat(np.linspace(.02, .98, k)[None], m, 0)], -1).reshape(-1, 2)
        ev, ef, eu, el = [], [], [], []
        base = len(V)
        for on, r, up in ((cap0, 0, -1), (cap1, m - 1, 1)):
            if on is False: continue
            ci = base + len(ev)
            p = G[r, :n].mean(0) if on is True else self.P(on)
            ev.append(p); eu.append([0. if r == 0 else 1., .5])
            el.append([0., ys[r] + up * max(float(np.linalg.norm(G[r, :n] - p, axis=1).mean()), 1e-5)])
            for j in range(k - 1):
                a, b = id_[r, j], id_[r, j + 1]
                ef.append([b, a, ci] if r == 0 else [a, b, ci])
        if ev:
            V = np.vstack([V, ev]); weld = np.concatenate([weld, np.arange(base, base + len(ev))]); F = F + ef
            uv = np.vstack([uv, eu]); flat = np.vstack([flat, el])
        F = np.asarray(F, int)
        cr = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        F = F[np.linalg.norm(cr, axis=1) > 1e-10]
        cr = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        if out is not None: sign = float((cr.sum(0) * np.array([out[0], -out[1], -out[2]])).sum())
        else: sign = float(np.sum((V[F].mean(1) - V.mean(0)) * cr))             # 封闭的：面多半背着中心
        if sign < 0: F = F[:, ::-1]
        V2 = V
        if nsrc is not None:
            G2 = np.asarray([self.P(r) for r in nsrc])
            if closed: G2 = np.concatenate([G2, G2[:, :1]], 1)
            V2 = np.vstack([G2.reshape(-1, 3), V[base:]])
        p = Part(name, V, F, skin=skin, n=_normals(V2, F, weld), uv=uv, line=line, dense=dense)
        p._flat = flat
        return p

    @staticmethod
    def _frame(C, O):
        T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
        side = np.cross(T, O); side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-9)
        return T, side, np.cross(side, T)

    @staticmethod
    def _outs(out, n):
        O = np.asarray(out, float)
        O = np.repeat(O[None], n, 0) if O.ndim == 1 else resample(O, n) if len(O) == 2 else np.stack([np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(O)), O[:, k]) for k in range(3)], 1)
        return O / np.linalg.norm(O, axis=1, keepdims=True)

    def ribbon(self, name, pts, w, th, skin, out=(0, 1, 0), n=10, round_=.5, line=1.0, dense=1.0, sec=8):
        """一条带子：pts 原画坐标的路径；w 宽（一个数，或沿路均匀的几个数）；th 厚；out 带子面朝哪（一个方向，或每个控制点一个）；sec 截面几个点：8 厚布、6 薄布、4 皮带。接缝在里面"""
        C = arcpath(pts, n)
        T, side, up = self._frame(C, self._outs(out, n))
        w = np.atleast_1d(np.asarray(w, float))
        W = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(w)), w) if len(w) > 1 else np.full(n, w[0])
        rings = []
        for c, s, u, ww in zip(C, side, up, W):
            h = ww * .5; z = min(th, ww) * .5
            if sec == 4: rings.append([c - s * h * .9 - u * z, c - s * h + u * z, c + s * h + u * z, c + s * h * .9 - u * z])
            elif sec == 6: rings.append([c - u * z, c - s * h, c - s * h * .80 + u * z, c + u * z * (1 + round_), c + s * h * .80 + u * z, c + s * h])
            else: rings.append([c - u * z, c - s * h * .84 - u * z, c - s * h, c - s * h * .84 + u * z, c + u * z * (1 + round_), c + s * h * .84 + u * z, c + s * h, c + s * h * .84 - u * z])
        return self.loft(name, rings, skin, line=line, dense=dense, cap0=True, cap1=True)

    def lock(self, name, pts, w, th, skin, out=(0, 1, 0), n=6, prof=None, line=1.0, dense=1.0):
        """一绺头发：从根到尖。外面中间一道棱，prof(t) = 沿长度的粗细（默认根八成、三分之一处最宽、尖上收成点）"""
        C = arcpath(pts, n)
        T, side, up = self._frame(C, self._outs(out, n))
        prof = prof or (lambda t: (.80 + .20 * math.sin(min(t / .35, 1) * math.pi / 2)) * (1 - max(0, (t - .30) / .70) ** 1.7))
        rings = []
        for k in range(n - 1):
            q = prof(k / (n - 1)); h = w * .5 * q; z = th * (.30 + .70 * q)
            c, s, u = C[k], side[k], up[k]
            rings.append([c - s * h - u * z * .22, c - s * h * .58 + u * z * .30, c + u * z * .60, c + s * h * .58 + u * z * .30, c + s * h - u * z * .22])
        return self.loft(name, rings, skin, line=line, dense=dense, cap0=True, cap1=C[-1])

    # ---------- 画在皮上 ----------
    def _uvw(self, ctx, view):
        x, d, y = self.art(ctx.pos)
        n = ctx.nrm
        if view == 'F': return x, y, -n[:, 1]
        if view == 'B': return 2 * self.cx - x, y, n[:, 1]                       # 背面图是从后面看的，左右翻过来
        if view == 'S': return d + self.side, y, np.abs(n[:, 0])
        raise ValueError(view)

    def _mask(self, ctx, view, shape, box, both, nmin, alpha, when):
        u, v, f = self._uvw(ctx, view)
        m = np.zeros(len(u), F32)
        for uu in ((u, 2 * self.cx - u) if both else (u,)):
            sel = np.where((uu > box[0]) & (uu < box[2]) & (v > box[1]) & (v < box[3]) & (f > nmin - .06))[0]
            if len(sel): m[sel] = np.maximum(m[sel], shape(uu[sel], v[sel]))
        m = m * smoothstep(nmin - .06, nmin + .06, f) * alpha
        return m * when(ctx) if when is not None else m

    def line(self, view, pts, col, w=2.0, both=False, taper=.6, alpha=1.0, nmin=.12, soft=.45, smooth=True, when=None):
        """沿曲线画一笔（taper = 两头收尖多少）"""
        c = rgb(col)
        P = np.asarray(pts, float)
        C = catmull(P, max(12, len(P) * 6)) if smooth and len(P) > 2 else P
        box = (C[:, 0].min() - w * 2, C[:, 1].min() - w * 2, C[:, 0].max() + w * 2, C[:, 1].max() + w * 2)

        def shape(us, vs):
            b = np.full(len(us), 1e9); tt = np.zeros(len(us))
            for i in range(len(C) - 1):
                ax, ay = C[i]; ex, ey = C[i + 1] - C[i]; l2 = max(ex * ex + ey * ey, 1e-9)
                t = np.clip(((us - ax) * ex + (vs - ay) * ey) / l2, 0, 1)
                d2 = (us - ax - ex * t) ** 2 + (vs - ay - ey * t) ** 2
                q = d2 < b; b = np.where(q, d2, b); tt = np.where(q, (i + t) / (len(C) - 1), tt)
            ww = w * .5 * ((1 - taper) + taper * np.sin(np.clip(tt, 0, 1) * math.pi))
            return 1 - smoothstep(-soft, soft, np.sqrt(b) - ww)

        def layer(ctx, cur):
            m = self._mask(ctx, view, shape, box, both, nmin, alpha, when)[:, None]
            return cur * (1 - m) + c * m
        return layer

    def area(self, view, pts, col, both=False, alpha=1.0, nmin=.12, soft=.6, smooth=True, when=None):
        """填一块（圆滑的多边形）"""
        c = rgb(col)
        P = np.asarray(pts, float)
        if smooth: P = catmull(np.vstack([P, P[:1]]), len(P) * 6 + 1)[:-1]
        box = (P[:, 0].min() - 2, P[:, 1].min() - 2, P[:, 0].max() + 2, P[:, 1].max() + 2)

        def shape(us, vs):
            b = np.full(len(us), 1e9); ins = np.zeros(len(us), bool)
            for i in range(len(P)):
                ax, ay = P[i]; bx, by = P[(i + 1) % len(P)]; ex, ey = bx - ax, by - ay
                t = np.clip(((us - ax) * ex + (vs - ay) * ey) / max(ex * ex + ey * ey, 1e-9), 0, 1)
                b = np.minimum(b, (us - ax - ex * t) ** 2 + (vs - ay - ey * t) ** 2)
                if ey: ins ^= ((ay > vs) != (by > vs)) & (us < ax + (vs - ay) * ex / ey)
            return 1 - smoothstep(-soft, soft, np.where(ins, -np.sqrt(b), np.sqrt(b)))

        def layer(ctx, cur):
            m = self._mask(ctx, view, shape, box, both, nmin, alpha, when)[:, None]
            return cur * (1 - m) + c * m
        return layer

    def band(self, axis, lo, hi, col, soft=.6, alpha=1.0, wave=None):
        """一段高度（'y'）/ 左右（'x'）/ 前后（'d'）涂一种颜色（单位像素）；'u' 沿零件长度、'v' 绕圈（0..1，soft 的单位是百分之一）；wave(x, d, y) 让边弯"""
        c = rgb(col)

        def layer(ctx, cur):
            x, d, y = self.art(ctx.pos)
            q = {'x': x, 'd': d, 'y': y}.get(axis); s = soft
            if q is None: q = ctx.uv[:, 0 if axis == 'u' else 1]; s = soft * .01
            if wave is not None: q = q + wave(x, d, y)
            m = (smoothstep(lo - s, lo + s, q) * (1 - smoothstep(hi - s, hi + s, q)) * alpha)[:, None]
            return cur * (1 - m) + c * m
        return layer

    def ribs(self, col, n, lo, hi, axis='y', alpha=.5, duty=.4):
        """罗纹（袖口、下摆）：绕圈 n 道竖纹"""
        c = rgb(col)

        def layer(ctx, cur):
            x, d, y = self.art(ctx.pos)
            q = y if axis == 'y' else ctx.uv[:, 0]
            w = np.abs(((ctx.uv[:, 1] * n) % 1) - .5) * 2
            m = ((1 - smoothstep(duty - .12, duty + .12, w)) * alpha * (q > lo) * (q < hi))[:, None]
            return cur * (1 - m) + c * m
        return layer

    def img(self, view, im, box, nmin=.05, when=None):
        """把画好的一张图（(H,W,4) uint8）投上去，box = 原画里的 (x0, y0, x1, y1)"""
        H, W = im.shape[:2]
        A = im.astype(F32) / 255

        def layer(ctx, cur):
            u, v, f = self._uvw(ctx, view)
            s, t = (u - box[0]) / (box[2] - box[0]), (v - box[1]) / (box[3] - box[1])
            k = (s > 0) & (s < 1) & (t > 0) & (t < 1) & (f > nmin)
            if when is not None: k &= when(ctx)
            if not np.any(k): return cur
            X, Y = s[k] * (W - 1), t[k] * (H - 1)
            x0, y0 = np.floor(X).astype(int), np.floor(Y).astype(int)
            x1, y1 = np.minimum(x0 + 1, W - 1), np.minimum(y0 + 1, H - 1)
            fx, fy = (X - x0)[:, None], (Y - y0)[:, None]
            q = (A[y0, x0] * (1 - fx) + A[y0, x1] * fx) * (1 - fy) + (A[y1, x0] * (1 - fx) + A[y1, x1] * fx) * fy
            a = q[:, 3:4] * smoothstep(nmin, nmin + .12, f[k])[:, None]
            out = cur.copy(); out[k] = cur[k] * (1 - a) + q[:, :3] * a
            return out
        return layer


class Fig(Body):
    """原画量出来的关节点。J：shoulder elbow wrist tip hip knee ankle toe heel 各一个 (x,d,y)（写人物左边 = 画面右边），
    mid：hips / chest / head 三根中间骨头；chin / nb（脖子根）/ waist / crotch 的 y；r_arm / r_leg 像素"""

    def __init__(self, R, J, mid, chin, nb, waist, crotch, r_arm, r_leg, kind='fig'):
        self.kind, self.R = kind, R
        z = lambda y: (R.foot - y) / R.S
        self.h = (chin - R.top) / R.S
        self.p = {}
        self.z = dict(chin=z(chin), nb=z(nb), waist=z(waist), crotch=z(crotch), chest=z((nb + waist) / 2), hip=z(J['hip'][2]))
        self.r_arm, self.r_leg = r_arm / R.S, r_leg / R.S
        L = self.L = {}
        for k, q in J.items():
            v = R.P(q); n = 'handTip' if k == 'tip' else k
            L[n + 'L'] = v; L[n + 'R'] = mirror(v)
        self.J = {'hips': R.P(mid['hips']), 'chest': R.P(mid['chest']), 'head': R.P(mid['head'])}
        for s in 'LR':
            self.J.update({'uarm' + s: L['shoulder' + s], 'farm' + s: L['elbow' + s], 'hand' + s: L['wrist' + s],
                           'thigh' + s: L['hip' + s], 'shin' + s: L['knee' + s], 'foot' + s: L['ankle' + s]})
