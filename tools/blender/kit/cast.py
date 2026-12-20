# 回声岛 · 搭一个人（照原画）：主角男孩那套做法收成通用零件。坐标都是原画像素（kit/figure.py 的写法：x 往右、d 往前、y 往下）
#
#   c = Cast('brown', tex=512)
#   c.skin('#…' 或 (x, y))                      皮肤
#   c.body(chin=…, eye=…, hw=…, sh=…, el=…, wr=…, tip=…, hip=…, knee=…, ankle=…, waist=…, crotch=…)   量出来的关节
#   c.face(…); c.head(); c.ears(); c.neck(…)
#   c.egg(…); c.hair_front(…) / hair_back(…) / lock(…)   头发
#   c.auto_torso(…); c.top(…) / inner(…) / sleeves(…) / hands(…)
#   c.pelvis(…) / legs(…) / skirt(…) / shoes(…)
#   return c.done()
#
# 料子 c.mat((x, y) …)：底色从原画那一点取，阴影、线从原画里算出来重新画（art.py 的 tone）；颜色是我们自己的几种平涂，不是把原画贴上去。
import math
import numpy as np
from .base import F32, Part, Skin, rgb, smoothstep, catmull, unit, mirror
from .human import Person
from .figure import Ref, Fig, ell, resample, arcpath
from .face import VectorCanvas
from . import art as A_

A0 = np.array


def mir(p, name=None):
    q = p.mirrored(name or p.name + '_r')
    if getattr(p, '_flat', None) is not None: q._flat = p._flat * A0([-1, 1])
    return q


def lift(c, sat=1.06, up=1.02):
    c = np.asarray(c, float); g = c.mean(); return np.clip((g + (c - g) * sat) * up, 0, 1)


def table(rows, y, k):
    r = np.asarray(rows, float); return np.interp(y, r[:, 0], r[:, k])


def inpts(C, P):
    """点在不在多边形里"""
    P = np.asarray(P, float); o = np.zeros(len(P), bool)
    for (ax, ay), (bx, by) in zip(C, np.roll(C, -1, 0)):
        if ay == by: continue
        o ^= ((ay > P[:, 1]) != (by > P[:, 1])) & (P[:, 0] < ax + (P[:, 1] - ay) * (bx - ax) / (by - ay))
    return o


# 主角男孩的头（眼睛 161.5、下巴 231.5、脸半宽 46.6）：y 半宽 前 后 方圆
HEAD = [(231.5, 1.5, 47, 38, 2.0), (229, 8, 53.5, 25, 2.0), (225, 15.5, 57, 12, 2.0), (219.5, 23.5, 59, 0, 2.05), (213, 31, 61.5, -12, 2.1),
        (206, 37.5, 63.5, -24, 2.1), (199, 42, 64, -36, 2.15), (192, 44.6, 63, -46, 2.2), (187.5, 45.8, 62, -50, 2.2), (182.5, 46.6, 61, -54, 2.2),
        (175, 47.7, 59.8, -58, 2.2), (168, 48.4, 58.8, -60, 2.2), (159, 49, 59, -62, 2.2), (149, 49.6, 60.5, -63, 2.2), (138, 50, 62, -64, 2.15), (124, 49.5, 62, -63, 2.1), (108, 46, 58, -60, 2.05)]
NOSE = {192: .8, 187.5: 6.5, 182.5: 12.5, 175: 8.5, 168: 4.2, 159: 1.2}
HANG = [-128, -104, -84, -66, -51, -38, -26, -16, -7.5, 0, 7.5, 16, 26, 38, 51, 66, 84, 104, 128]


def _inC(C, P): return inpts(C, P)


def hairmap(f):
    """头发的深浅图 → (下面那层深的, 高光)，0..1，.5 是边"""
    low = A_.gauss(np.clip(f, .4, 1.06), 3.5); hi = A_.gauss(f, .9) - A_.gauss(np.clip(f, .7, 1.1), 10); hi = np.clip((hi - .05) / .10, 0, 1); hi = hi * A_.dil(A_.big(hi, 26) > .5, 2); dk = 1 - A_.sst(.70, .84, low); return A_.gauss(A_.big(dk, 400), 1.2), hi


class Cast:
    def __init__(self, id_, tex=1024, side=None, cx=None, art=None, fine=True, **opt):
        self.fine = fine
        self.id, self.opt = id_, opt
        self.art = A_.Art(art or id_, side=side, cx=cx); a = self.art
        self.R = Ref(cx=a.cx, foot=a.foot, top=a.top, side=a.cx); self.cx = a.cx
        self.P = None; self.tex = tex; self.n = {}; self._face = None

    # ---------- 颜色 ----------
    def mat(self, *cols, views='FB', sv=False, clip=None, shade=.35, lines=True, dark=None, line=None, sat=1.06, up=1.02, tol=.10, sh=(.80, .90), hi=None, lw=(.16, .26), extra=(), show=None, back=None, skip=None, hic=None):
        """cols：原画里的点 (x, y) / (x, y, 'B') 或 '#色'（决定「哪些像素是这块料子」，可以给几种）。show：显示用的颜色（不写 = 取到的颜色提一点鲜度）；clip (y0, y1)：只有这一段高度用原画的阴影和线；sv：侧着的面看侧面图"""
        art, R = self.art, self.R
        B = [np.asarray(rgb(q) if isinstance(q, str) else art.pick(*q), float) for q in cols]
        vw = ['F' if isinstance(q, str) or len(q) < 3 else q[2] for q in cols]
        D = [np.asarray(lift(art.dark_of(v, b, tol=tol), sat, up), float) if dark is None else rgb(dark) for v, b in zip(vw, B)]
        show_ = [lift(b, sat, up) for b in B] if show is None else [np.asarray(rgb(s), float) for s in (show if isinstance(show, (list, tuple)) else [show])]
        if show is not None and dark is None: D = [s * np.clip(d / np.maximum(lift(b, sat, up), .02), .5, 1) for s, d, b in zip(show_, D, B)]
        if dark is None: D = [b * np.clip(d / np.maximum(b, .02), A0([.76, .68, .72]), A0([.92, .86, .88])) for b, d in zip(show_, D)]
        L = [np.asarray(rgb(line), float) if line else np.clip(s * .40 + A0([.05, .02, .03]), 0, 1) for s in show_]
        H = [np.clip(s * 1.16 + .03, 0, 1) if hic is None else np.asarray(rgb(hic), float) for s in show_]
        if getattr(self, 'fine', False):                                          # 底色用原画里这块料子的中间色；show 和原画差得远的（换了颜色的）照写的
            for n, (v, b) in enumerate(zip(vw, B)):
                m = np.asarray(art.med(v, B, tol=tol, sh=sh, hi=hi, line=lw)[n], float)
                if show is None or np.abs(np.asarray(show_[n]) - b).max() < .13: show_[n] = lift(m, 1.04, 1.015)
        C = [A0(q, F32) for q in (show_, D, L, H)]
        kw = dict(tol=tol, sh=sh, hi=hi, line=lw); sharp = lambda a: smoothstep(.34, .66, a)

        def one(view, u, y):
            cls, s, l, h, own, rat = art.tone(view, B, **kw)
            if fine: return cls[np.clip(y.astype(int), 0, cls.shape[0] - 1), np.clip(u.astype(int), 0, cls.shape[1] - 1)].astype(int), np.maximum(np.stack([A_.bil(r, u - .5, y - .5) for r in rat], 1), 0 if lines else .78)
            i = cls[np.clip(y.astype(int), 0, cls.shape[0] - 1), np.clip(u.astype(int), 0, cls.shape[1] - 1)].astype(int)
            return i, sharp(A_.bil(s, u - .5, y - .5)), smoothstep(.25, .75, A_.bil(l, u - .5, y - .5)), sharp(A_.bil(h, u - .5, y - .5))

        fine = getattr(self, 'fine', False)

        def layer(ctx, cur):
            x, d, y = R.art(ctx.pos); nx, nf = ctx.nrm[:, 0], -ctx.nrm[:, 1]
            if fine:                                                             # 原画里的褶子、缝线、口袋逐像素搬过来（正面看正面图、背面看背面图、sv 的侧面看侧面图）
                out = cur.copy(); w = 1.0 if not clip else smoothstep(clip[0] - 1, clip[0] + 1, y) * (1 - smoothstep(clip[1] - 1, clip[1] + 1, y))
                for view, sel, u in (('F', nf >= 0, x), ('B', nf < 0, 2 * self.cx - x)):
                    k = np.where(sel)[0]; fade = 1.0
                    if not len(k): continue
                    if view not in views or not art.has(view):
                        if view == 'F' or back != 'F': continue
                        view, u, fade = 'F', x, 0.0
                    i, f = one(view, u[k], y[k]); q = smoothstep(.50, .80, np.abs(nf[k])) * fade * (w if np.isscalar(w) else w[k])
                    if fade == 0 and skip: i = np.where((x[k] > skip[0]) & (x[k] < skip[1]), 0, i)
                    out[k] = C[0][i] * (1 + (f - 1) * q[:, None])
                if sv and art.has('S'):                                         # 袖子、裤腿的侧面：侧面图
                    q = smoothstep(.80, .92, np.abs(nx)); k = np.where(q > 0)[0]
                    if len(k): i, f = one('S', self.cx + d[k], y[k]); q = (q[k] * (w if np.isscalar(w) else w[k]))[:, None]; out[k] = out[k] * (1 - q) + C[0][i] * np.maximum(f, .62) * q
                return np.clip(out, 0, 1)
            out = cur.copy(); cf = smoothstep(.56, .84, np.abs(nf))
            for view, sel, u in (('F', nf >= 0, x), ('B', nf < 0, 2 * self.cx - x)):
                fade = 1.0
                if view not in views or not art.has(view):
                    if view == 'F': continue
                    view, u, fade = 'F', x, 0.0                                  # 没有背面图：只留底色（back='F' = 花纹也用正面的）
                    if back != 'F': continue
                k = np.where(sel)[0]; hard = sv and art.has('S')
                if not len(k): continue
                i, s, l, h = one(view, u[k], y[k]); q = (smoothstep(.56, .78, np.abs(nf[k])) if hard else cf[k]) * fade
                if sv and art.has('S'):                                          # 侧着的面看侧面图
                    side = smoothstep(.62, .84, np.abs(nx[k])); j, s2, l2, h2 = one('S', self.cx + d[k], y[k])
                    s = s * q * (1 - side) + s2 * side; l = l * q * (1 - side) + l2 * side; h = h * q * (1 - side) + h2 * side
                else: s, l, h = s * q, l * q, h * q
                if not lines: l = l * 0
                if clip: w = smoothstep(clip[0] - 1, clip[0] + 1, y[k]) * (1 - smoothstep(clip[1] - 1, clip[1] + 1, y[k])); s, l, h = s * w, l * w, h * w
                if fade == 0 and skip: i = np.where((x[k] > skip[0]) & (x[k] < skip[1]), 0, i)
                c = C[0][i]; c = c * (1 - h[:, None]) + C[3][i] * h[:, None]; c = c * (1 - s[:, None]) + C[1][i] * s[:, None]; c = c * (1 - l[:, None]) + C[2][i] * l[:, None]
                out[k] = c
            return out
        sk = Skin(show_[0], layer, *extra, shade=shade)
        sk.cols = C; return sk

    def flat(self, col, *extra, shade=.35, sat=1.06, up=1.02):
        """平涂一个颜色（没有从原画来的阴影和线）"""
        c = rgb(col) if isinstance(col, (str, np.ndarray)) else lift(self.art.pick(*col), sat, up)
        return Skin(np.asarray(c, float), *extra, shade=shade)

    def skin(self, col, dark=None):
        c = rgb(col) if isinstance(col, str) else np.clip(self.art.pick(*col), 0, 1)
        self.SK = np.asarray(c, float); self.SKD = np.asarray(rgb(dark), float) if dark else np.clip(self.SK * A0([.90, .76, .70]), 0, 1)

    # ---------- 身子 ----------
    def body(self, chin, eye, hw, sh, el, wr, tip, hip, knee, ankle, toe=None, heel=None, waist=430, crotch=576, nb=None, rarm=24, rleg=40, kind='cast', gait=1.0, jaw=1.0, hd=None):
        """sh / el / wr / tip / hip / knee / ankle：(x, d, y) 或 (x, y)，画面右边那一侧。hw：眼睛下面 20 像素处脸的半宽；jaw：下巴多宽（1 = 男孩）；hd：头往前多少（不写 = 从侧面图的鼻尖量）"""
        q3 = lambda p, d=0: tuple(p) if len(p) == 3 else (p[0], d, p[1])
        J = dict(shoulder=q3(sh, -5), elbow=q3(el, -4), wrist=q3(wr, 10), tip=q3(tip, 14), hip=q3(hip), knee=q3(knee, 2), ankle=q3(ankle, -12))
        a = J['ankle']; J['toe'] = q3(toe, 70) if toe else (a[0] + 20, 70, self.R.foot - 2); J['heel'] = q3(heel, -45) if heel else (a[0] - 5, -45, self.R.foot - 2)
        self.J, self.chin, self.eye, self.hw, self.jaw, self.waist, self.crotch = J, chin, eye, hw, jaw, waist, crotch
        self.sy = (chin - eye) / 70; self.sx = hw / 46.6; self.sd = (self.sx + self.sy) / 2
        if hd is None:
            r = self.art.run('S', self.hy(183), self.cx + 60) if self.art.has('S') else None
            hd = float(np.clip((r[1] - self.cx - 1) - 73.5 * self.sd, -14, 22)) if r else 0.0
        self.hd = hd
        self.nb = nb or chin + 19 * self.sy
        mid = dict(hips=(self.cx, 0, (waist + crotch) / 2 + 12), chest=(self.cx, -2, waist - 10), head=(self.cx, hd - 10, chin - 15 * self.sy))
        self.B = Fig(self.R, J, mid, chin=chin, nb=self.nb, waist=waist, crotch=crotch, r_arm=rarm, r_leg=rleg, kind=kind)
        self.opt.setdefault('px', 1.0 / self.R.S); self.opt.setdefault('contact', {}).setdefault('zarm', float(self.R.P(A0([[0, 0, self.J['shoulder'][2] + 30.]]))[0][2])); self.opt.setdefault('skin', tuple(float(v) for v in self.SK)); self.P = Person(self.id, self.B, tex=self.tex, slots=False, gait=gait, **self.opt)

    def add(self, part, mode, both=False):
        n = self.n.get(part.name, 0); self.n[part.name] = n + 1
        if n: part.name += str(n)
        self.P.add(part, mode)
        if both: self.P.add(mir(part), mode)
        return part

    # 头上的换算：男孩头上的 y → 这个人的 y
    def hy(self, y): return self.eye + (y - 161.5) * self.sy
    def hx(self, dx): return self.cx + dx * self.sx
    def hdp(self, d): return self.hd + d * self.sd
    @property
    def hw_ear(self): return 49.6 * self.sx
    def fd(self, x, y):
        """脸上 (x, y) 那一点的前后位置 d（眼镜、胡子、贴在脸上的东西）"""
        x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); H = sorted(self.head_rows()); Y = [h[0] for h in H]; w, f = (np.interp(y, Y, [h[k] for h in H]) for k in (1, 2))
        return self.hd + (f - self.hd) * (1 - np.clip(np.abs(x - self.cx) / np.maximum(w, 1), 0, .99) ** 2.2) ** (1 / 2.2)

    def face_hd(self, eyes, chin, dx, hair=None, sh=(1.2, 5.0), gain=.85, **kw):
        """高清脸（kit/facehd.py）：art/people/face/<id>.png + _s.png。eyes / chin：图里（2048）两只虹膜中心、下巴最低处；dx 原画里眼睛离中线；hair：头发颜色的取样点（额头上的发影）"""
        from . import facehd as H
        fh = self.fh = H.FaceHD(self.id, eyes, chin, gold=getattr(self, 'gold', False), **kw); self._dx = dx; self._dtip = self.hdp(73.5); self._rows = H.rows(self, fh, self._dtip); m = None
        if hair:
            b = self.art.pick(*hair); m = self.art.mask('F', b, hair, box=(int(self.cx - 110), 0, int(self.cx + 110), int(self.eye + 46)), tol=.14, no=[self.SK], open_=1.3, close=3.0)
        self._face = H.paint(self, fh, m, sh=sh, gain=gain); c, e = self.cx, self.eye
        self._eyes = [[(c + s * (dx - 14), e - 8), (c + s * (dx + 15), e - 8), (c + s * (dx + 15), e + 9), (c + s * (dx - 14), e + 9)] for s in (1, -1)]

    def head_rows(self):
        if getattr(self, '_rows', None): return [q[:5] for q in self._rows]
        o = []
        for y, w, f, b, sq in HEAD:
            j = 1 + (self.jaw - 1) * float(np.interp(y, [175, 205, 231], [0, .7, 1]))
            o.append((self.hy(y), w * self.sx * j, self.hdp(f), self.hdp(b), sq))
        return o

    def _hring(self, y, w, f, b, sq, nose=0.0):
        cd = self.hd + float(((f + b) * .5 - self.hd) * smoothstep(-46, 20, (b - self.hd) / self.sd))
        q = ell(self.cx, cd, y, w, f - cd, 0, sq, angs=HANG, rdb=cd - b)
        if nose: q[:, 1] += nose * self.sd * np.exp(-((q[:, 0] - self.cx) / (6.2 * self.sx)) ** 2) * (q[:, 1] > self.hdp(40))
        return q

    def head(self, shadow=None, nose=1.0, skull=None, extra=()):
        """头（脸用 c.face 画好的）。shadow：刘海和帽檐的影子（多边形列表）；skull：光头时头顶的高度（把头盖骨也做出来）"""
        R = self.R; H = self.head_rows()
        hd_ = getattr(self, '_rows', None)
        if hd_:
            from .facehd import HANG as HA
            def ring(y, w, f, b, sq, bump, sg, k):
                cd = self.hd + float(((f + b) * .5 - self.hd) * smoothstep(-46, 20, (b - self.hd) / self.sd)); q = ell(self.cx, cd, y, w, f - cd, 0, sq, angs=HA, rdb=cd - b)
                if k: q[:, 1] += bump * np.exp(-((q[:, 0] - self.cx) / sg) ** 2) * (q[:, 1] > self.hdp(30))
                return q
            rings = [ring(*q, 1) for q in hd_]; base = [ring(*q, 0) for q in hd_]
        else: rings = [self._hring(*h, nose=NOSE.get(b[0], 0) * nose) for h, b in zip(H, HEAD)]; base = [self._hring(*h) for h in H]
        L = [R.area('F', p, self.SKD, alpha=.55, soft=.8, nmin=-.5, smooth=False) for p in shadow or ()]
        if not hd_: L.append(R.line('F', [(self.cx + 2.5 * self.sx, self.hy(176)), (self.cx + 5.5 * self.sx, self.hy(184)), (self.cx + self.sx, self.hy(190))], self.SKD, 2.4 * self.sx, alpha=.35))
        if self._face is not None: L.append(R.img('F', *self._face))
        f = R.loft('face', rings, Skin(self.SK, *L, *extra, shade=.25), closed=False, dense=4.6 if hd_ else 3.0 if self.tex > 600 else 4.2, nsrc=base, out=(0, 1, 0), line=.4)
        f.n = unit(f.n * .5 + unit(A0([0, -1., .5])) * .5)
        self.add(f, 'head')
        if skull:                                                                # 光头：从脸上沿一圈圈收到头顶 + 后脑勺
            y0, w0, f0, b0, _ = H[-1]; rr = []
            for t in (0, .22, .45, .66, .84, .95):
                k = math.sqrt(max(1 - t * t, 0)); rr.append(ell(self.cx, self.hd, y0 + (skull - y0) * t, w0 * k, (f0 - self.hd) * k, 20, 2.1, rdb=(self.hd - b0) * k))
            self.add(R.loft('skull', rr, Skin(self.SK, *extra, shade=.25), cap1=(self.cx, self.hd, skull), line=.5), 'head')
            bk = [ell(self.cx, self.hd, y, w, max(f - self.hd, 1), 0, sq, rdb=self.hd - b, angs=np.linspace(96, 264, 13)) for y, w, f, b, sq in H[5:]]
            bk[0][:, 1] = np.maximum(bk[0][:, 1], self.hd - 34 * self.sd)
            self.add(R.loft('skull_back', bk, Skin(self.SK, R.band('y', self.hy(192), 400, self.SKD, soft=5), shade=.3), closed=False, out=(0, -1, 0), line=.5), 'head')

    def ears(self, cy=None, k=1.0, out=0.0, fwd=0.0):
        """cy：耳朵中间的 y（不写 = 眼睛下面 11）；k 大小；out 往外多少；fwd 往前多少（高清脸用）"""
        if getattr(self, 'fh', None):
            from . import facehd as H
            im, box, P = H.ear(self, self.fh); R = self.R; box = (box[0] + fwd, box[1], box[2] + fwd, box[3]); P = P + [fwd, 0]; P = P - P.mean(0); m0 = A0([(box[0] + box[2]) / 2 - self.cx, (box[1] + box[3]) / 2]); dy = (cy - m0[1]) if cy is not None else 0; K = self.sx; w = float(np.interp(m0[1], *np.array([(q[0], q[1]) for q in sorted(self.head_rows())]).T))
            def ring(o, s, lean, inn=0.0): q = P * s * k; return np.stack([self.cx + w - 3.5 * K + o * K + lean * K * (-q[:, 0] / 10) - inn * K * np.clip(q[:, 1] / 18, 0, 1), m0[0] + q[:, 0] + (1 - s) * 2, m0[1] + dy + q[:, 1]], 1)
            bx = ((box[0] - self.cx - m0[0]) * k + self.cx + m0[0], (box[1] - m0[1]) * k + m0[1] + dy, (box[2] - self.cx - m0[0]) * k + self.cx + m0[0], (box[3] - m0[1]) * k + m0[1] + dy)
            self.add(R.loft('ear', [ring(-2, .80, 0), ring(7, .96, 4.6, 2.5), ring(12, 1.0, 6.4, 4), ring(13, .86, 6.2, 4), ring(9.4, .60, 4.6, 2.5)], Skin(self.SK, R.img('S', im, bx, nmin=-2.), shade=.2), cap1=True, dense=2.6, line=.45, out=None), 'head', both=True); p = self.P.parts[-2]; e = self.P.parts[-1]
            for e in (p, e):
                if e.name.startswith('ear'): x_, d_, y_ = R.art(np.asarray(e.v)); e.line = .45 * np.maximum(smoothstep(m0[0] + 7.5, m0[0] + 1.5, d_), smoothstep(w + 5, w + 9, np.abs(x_ - self.cx)))
            return
        n = 12; y0 = cy if cy is not None else self.hy(173); R = self.R; K = k * self.sd; X = self.cx + (46 + out) * self.sx; dd = self.hdp(-9)
        a = np.linspace(0, 2 * math.pi, n, endpoint=False); f, v = np.cos(a), np.sin(a)
        ring = lambda o, r1, r2, tw: np.stack([X + o * K + (tw * (-f) * .5 - v * 1.5 - 8 * np.clip(v, 0, 1) ** 1.5) * K, dd + (f * r1 + v * 2.5) * K, y0 + v * r2 * K * (1 + .10 * (v < 0))], 1)
        ink = self.SKD * A0([.86, .72, .70]); ox = lambda x, y: (X + (x - 558) * K, y0 + (y - 173) * K); os_ = lambda d, y: (self.cx + dd + (d + 9) * K, y0 + (y - 173) * K)
        sk = Skin(self.SK, R.area('F', [ox(565, 163), ox(572, 164), ox(574, 171), ox(570, 180), ox(562, 185), ox(563, 175)], self.SKD, both=True, nmin=-.2, soft=.8),
                  R.area('S', [os_(-15, 163), os_(-4, 162), os_(0, 172), os_(-6, 186), os_(-13, 180), os_(-11, 171)], self.SKD, nmin=.2),
                  R.line('S', [os_(-14, 166), os_(-9, 161), os_(-3, 164), os_(-2, 174), os_(-8, 186)], ink, 1.4), shade=.3)
        self.add(R.loft('ear', [ring(-3, 8, 14, 0), ring(8, 11, 18, 9), ring(15.5, 10, 17, 12), ring(11, 6.5, 12, 9)], sk, cap1=True, dense=1.5, line=.45), 'head', both=True)

    def neck(self, r=22, to=None, chest=46, mat=None, shadow=True, up=26):
        """脖子；to：往下露到哪个 y（敞领子露出胸口）"""
        c, y0, R = self.cx, self.chin, self.R; hd = self.hd * .6; y1 = self.nb; to = to or y1 + 36
        rr = [ell(c, hd - 7, y, a, b, 14) for y, a, b in ((y0 - up * self.sy, r, r * 1.18), (y0 - 6, r, r * 1.18), (y1 - 10, r * 1.05, r * 1.22), (y1 + 2, r * 1.36, r * 1.45))]
        for y in np.linspace(y1 + 14, to, 3):
            t = (y - y1) / max(to - y1, 1); b = 40 + 6 * t
            if getattr(self, 'T', None) is not None: b = max(float(self.at(c, y)) - 19, 20)
            rr.append(ell(c, 0, y, chest * (.8 + .5 * t), b, 14))
        wv = lambda x, d, y: ((x - c) / 22) ** 2 * 7
        hw = R.band('d', hd - 999, hd - 2, tuple(rgb(self.SK) * .5 + rgb(self.SKD) * .5), soft=9)                  # 下巴的影子只落在前面，耳朵后面那截浅一点（不然侧面看下巴后面有一块方的色差）
        sk = mat or Skin(self.SK, *([R.band('y', 0, y0 + 13 * self.sy, self.SKD, soft=1.0, wave=wv), lambda ctx, cur: cur * (1 - (k := smoothstep(y0 + 14 * self.sy, y0 + 12 * self.sy, R.art(ctx.pos)[2])[:, None])) + hw(ctx, cur) * k] if shadow else []), shade=.2)
        self.add(R.loft('neck', rr, sk, cell=lambda i, j: i < 3 or j in (12, 13, 0, 1, 2), line=.45, dense=1.0 if mat is None else 2.2), 'neck').clean = mat is not None

    # ---------- 脸 ----------
    def face(self, dx=28, ey=None, w=12.2, h=10.6, iris=('#33211f', '#a37c50'), lash='m', tilt=0.0, brow=None, browc=None, bw=3.7, nose=1.0, mouth=None, mouthc='#8a4536', blush=.26, K=1.0, lid=1.0,
             wrinkle=0, ink='#3a2420', iw=.60, pupil='#22140f', cheek='#f2926f', lower=1.0, size=None, draw=None, closed=False, dxl=None):
        """脸（矢量画，单位都是原画像素）：dx 眼睛中心离中线、ey 眼睛中心 y、w / h 眼睛半宽半高（连上眼线）、iris 虹膜上深下浅、iw 虹膜占眼宽、
        lash 'm' 平常 / 'f' 长睫毛；tilt 外眼角往上几像素；brow 眉毛的点 [(离中线 x, y)…] 从眉头到眉尾；mouth 嘴的点 [(x 离中线, y)…]；
        wrinkle 1–3 皱纹；closed 眯成一条线笑着；draw(cv, X, L) 另外加画（胡茬、痣、红鼻子）"""
        c = self.cx; ey = ey if ey is not None else self.eye; self._eyes = [[(c + s * (dx - w - 2), ey - h - 1), (c + s * (dx + w + 3), ey - h - 1), (c + s * (dx + w + 3), ey + h + 3), (c + s * (dx - w - 2), ey + h + 3)] for s in (1, -1)]; n = 704 if self.tex > 600 else 448
        u = 55 * self.sx; y0 = ey + 18 * self.sy
        cv = VectorCanvas(n, n, aa=4); X = lambda p: [((x - c) / u, -(y - y0) / u) for x, y in p]; L = lambda q: q / u
        SKD = self.SKD; Q = lambda s, p, kx=1.0, ky=1.0, ox=0, oy=0: X([(c + s * ((dxl if s < 0 and dxl else dx) + x * kx) + ox, ey + y * ky + oy) for x, y in p])
        kx, ky = w / 12.2 * K, h / 10.6 * K; bc = browc or '#33262a'
        hexd = lambda a, k: np.clip(np.asarray(a, float) * k, 0, 1)
        for s in (1, -1):
            T = lambda p: [(x, y - tilt * (x + 12.2) / 24.4 / max(ky, .2)) for x, y in p]
            E = lambda p: Q(s, T(p), kx, ky)
            if closed:
                cv.stroke_curve(E([(-11.5, 2.5), (-5, -2.2), (2, -3.2), (9, -.8), (13, 3.5)]), ink, w0=L(2.8), taper=.5)
            else:
                e0 = E([(0, 0)])[0]
                white = cv.sd_curved_poly(E([(-11.6, -1.2), (-8, -6.8 * lid), (-1, -9.4 * lid), (6.5, -7.6 * lid), (11.6, -1.6), (10.8, 4.4), (6, 9.2), (-1, 10.6), (-7.6, 8.2), (-11, 3.4)]))
                cv.fill(white, '#fdf8f2'); cv.push_clip(white)
                ir_h = L(10.6 * ky); ir_w = L(12.2 * iw * kx)
                ir = cv.sd_ellipse(e0[0], e0[1] - L(.3), ir_w, ir_h)
                cv.fill_gradient(ir, iris[0], iris[1], p0=(0, e0[1] + L(5 * ky)), p1=(0, e0[1] - L(9 * ky)))
                cv.fill(cv.sd_ellipse(e0[0], e0[1] - L(5.4 * ky), ir_w * .63, L(3.6 * ky)), hexd(rgb(iris[1]), 1.22), alpha=.75, soft=L(1.2))
                cv.fill(cv.sd_ellipse(e0[0], e0[1] - L(.6), ir_w * .48, ir_h * .53), pupil)
                cv.stroke(ir, hexd(rgb(iris[0]), .8), width=L(1.5 * min(kx, 1)))
                cv.fill_gradient(cv.sd_halfplane(0, e0[1] + L(5.2 * ky * lid), 0, -1), '#2a1814', '#2a1814', alpha=.45, soft=L(2))
                cv.pop_clip()
                cv.fill(cv.sd_ellipse(e0[0] - L(3.4 * kx), e0[1] + L(3.6 * ky), L(2.5 * kx), L(2.9 * ky)), '#ffffff')
                cv.fill(cv.sd_circle(e0[0] + L(2.9 * kx), e0[1] - L(5.2 * ky), L(1.15 * min(kx, ky))), '#ffffff', alpha=.9)
                lw = 3.5 if lash == 'm' else 4.1
                cv.stroke_curve(E([(-12.2, -1.5), (-8.5, -7.2 * lid), (-1, -10 * lid), (6.5, -8.2 * lid), (11.8, -2.2), (13, 3.6 if lash == 'm' else .6)]), ink,
                                width_fn=lambda t: L(lw) * (.42 + .58 * np.sin(np.clip(t * 1.02, 0, 1) * math.pi).clip(0, 1) ** .7), samples=40)
                if lash == 'm': cv.stroke_curve(E([(11.6, -2.6), (14.0, .4)]), ink, w0=L(2.2), w1=L(.7))
                else:
                    cv.stroke_curve(E([(10.2, -4.4), (14.2, -5.4), (17, -8.2)]), ink, w0=L(2.8), w1=L(.5)); cv.stroke_curve(E([(11.8, -1.8), (15.4, -1.6), (17.6, -3)]), ink, w0=L(2.3), w1=L(.5))
                    cv.stroke_curve(E([(9.4, 6.6), (12, 3.2)]), ink, w0=L(1.3), taper=.8, alpha=.8)
                cv.stroke_curve(E([(-10.5, -8 * lid - 1), (-2, -12.8 * lid - 1), (7.5, -11.4 * lid - 1)]), SKD, w0=L(1.1), taper=.6)
                cv.stroke_curve(E([(8.6, 7.4), (4.8, 10.2), (0, 11.2)]), hexd(SKD, .78), w0=L(1.0 * lower), taper=.8, alpha=.8)
            b = brow or [(13.5, -14.6), (20, -19.2), (29, -20.6), (37.5, -18.6), (41, -15.8)]
            bp = X([(c + s * x, (y if y > 60 else ey + y)) for x, y in b])
            cv.stroke_curve(bp, bc, width_fn=lambda t: L(bw) * (1 - .72 * t ** 1.6) * (.55 + .45 * np.clip(t / .2, 0, 1)))
            if blush:
                q = X([(c + s * (dx + 6), ey + 22.5 * self.sy)])[0]; cv.fill(cv.sd_ellipse(q[0], q[1], L(9 * self.sx), L(4.6 * self.sy)), cheek, alpha=blush, soft=L(3.5))
            if wrinkle:
                wc = hexd(SKD, .86); m = self.sy
                cv.stroke_curve(X([(c + s * 11.5 * self.sx, ey + 20 * m), (c + s * 19 * self.sx, ey + 30 * m), (c + s * 21.5 * self.sx, ey + 41 * m)]), wc, w0=L(1.5), taper=.7, alpha=.9)      # 法令纹
                if wrinkle > 1: cv.stroke_curve(X([(c + s * (dx - 9), ey + h + 5), (c + s * dx, ey + h + 7.5), (c + s * (dx + 9), ey + h + 5)]), wc, w0=L(1.2), taper=.7, alpha=.8)
                if wrinkle > 1: cv.stroke_curve(X([(c + s * (dx + 14), ey - 1), (c + s * (dx + 19), ey - 3.5)]), wc, w0=L(1.1), taper=.7, alpha=.8); cv.stroke_curve(X([(c + s * (dx + 14), ey + 3), (c + s * (dx + 19), ey + 4)]), wc, w0=L(1.1), taper=.7, alpha=.8)
        if wrinkle > 2:
            for q in (-34, -41): cv.stroke_curve(X([(c - 16, ey + q), (c, ey + q - 1.5), (c + 16, ey + q)]), hexd(SKD, .9), w0=L(1.2), taper=.7, alpha=.7)
        nc = hexd(SKD, .82); ny = ey + 19 * self.sy
        if nose:
            cv.stroke_curve(X([(c - 2 * nose, ny), (c - 4 * nose, ny + 4.5 * self.sy), (c - 1.7 * nose, ny + 8.1 * self.sy)]), nc, w0=L(1.4), taper=.6)
            q = X([(c + 2.6 * nose, ny + 8.5 * self.sy)])[0]; cv.fill(cv.sd_circle(q[0], q[1], L(.9)), nc, alpha=.8)
        m = mouth or [(-16.5, 40.1), (-10, 42.4), (0, 43.3), (10, 42.4), (16.5, 40.1)]
        mp = [(c + x, (y if y > 60 else ey + y * self.sy)) for x, y in m]; cv.stroke_curve(X(mp), mouthc, w0=L(1.9), taper=.45)
        yb = max(q[1] for q in mp) + 6 * self.sy; cv.stroke_curve(X([(c - 4.5, yb), (c, yb + .6), (c + 4.5, yb)]), SKD, w0=L(1.5), taper=.6, alpha=.8)
        if draw: draw(cv, X, L)
        self._face = (cv.render(), (c - u, y0 - u, c + u, y0 + u))

    # ---------- 上身的面 ----------
    def torso(self, rows):
        """上衣外面一圈圈的尺寸 [(y, 半宽, 前, 后, 方圆)…]，前后 d 都写数（后面写负的）；别的东西（领子、围裙、口袋）贴着它放"""
        self.T = [tuple(r) + ((2.25,) if len(r) == 4 else ()) for r in rows]

    def auto_torso(self, y0, y1, w, shy=None, f=None, b=None, sq=2.3, step=45):
        """自己量：w = 腋下的半宽或 [(y, 半宽)…]；前后从侧面图量（f / b 写了就用写的：数或 [(y, 值)…]，都写正数）。y0 领子根，y1 下摆"""
        shy = shy or self.J['shoulder'][2]; W = [(shy, w)] if np.isscalar(w) else list(w); wa = W[0][1]
        fx = lambda t, y: t if np.isscalar(t) else float(np.interp(y, [q[0] for q in t], [q[1] for q in t]))

        def dep(y, g, s):
            if g is not None: return fx(g, y)
            r = self.art.run('S', y, self.cx) if self.art.has('S') else None
            return (r[1] - self.cx if s > 0 else self.cx - r[0]) if r else wa * float(np.interp(y, [270, 340, 440, 560], [.60, .70, .72, .72] if s > 0 else [.62, .68, .62, .70]))
        rows = []
        for dy, kw, kf, kb in ((-28, .55, .47, .74), (-18, .82, .64, .88), (0, .97, .78, .98)):
            y = shy + dy
            if y < y0 - 2: continue
            rows.append((y, wa * kw, dep(shy + 60, f, 1) * kf, -dep(shy + 50, b, -1) * kb, 2.0 + .25 * (dy + 28) / 28))
        for y in list(np.arange(shy + 50, y1 - step * .5, step)) + [y1]: rows.append((y, fx(W, y) if len(W) > 1 else wa, dep(y, f, 1), -dep(y, b, -1), sq))
        self.T = rows; return rows

    def shell(self, y1, w, f=None, b=None, neck=(32, 23, 36), y0=242, shy=288, sq=2.3):
        """上衣的面，带脖子根往肩膀那几圈；y0 领子根、shy 肩膀最宽处；w / f / b 同 auto_torso"""
        self._fit = True; self.auto_torso(y0, y1, w, shy=shy, f=f, b=b, sq=sq); k = [q for q in self.T if q[0] >= shy - 1]; w0, f0, b0 = k[0][1:4]; s = (shy - y0) / 46.0; Y = lambda y: y0 + (y - 242) * s
        self.T = [(Y(238), neck[0], neck[1], -neck[2], 2.0), (Y(248), w0 * .52, f0 * .50, b0 * .78, 2.0), (Y(256), w0 * .70, f0 * .64, b0 * .86, 2.05), (Y(266), w0 * .87, f0 * .79, b0 * .92, 2.15)] + k; return self
    def pouch(self, x, y, d, w, h, t, col, flap=None, ink='#4a382c', yaw=0.0, name='pouch', knob='#cdbda4', back=False, k=.46):
        """腰包：一个圆角盒子 + 盖子 + 扣；盖子占上面 k 那么高"""
        fl = flap or np.clip(rgb(col) * 1.12 + .02, 0, 1); a = math.radians(yaw); s = -1 if back else 1
        self.box(name, x, y, d, w, h, t, self.flat(col, self.R.band('y', y + h * .62, y + h * 2, np.clip(rgb(col) * .78, 0, 1), soft=1.6)), back=back, yaw=yaw, sq=4.5, rnd=5)
        fy = y - h + h * k; ox, od = math.sin(a), math.cos(a)
        self.box(name + '_flap', x + ox * t * .25, fy, d + s * od * t * .25, w + 1.5, h * k + 1.5, t * .75 + 3, self.flat(fl), back=back, yaw=yaw, sq=4.5, rnd=3)
        e = t + 4.5; self.box(name + '_knob', x + ox * e, fy + h * k - 5, d + s * od * (e - 1.5), 3.4, 3.4, 2.5, self.flat(knob), back=back, yaw=yaw, sq=2, n=8, rnd=1)
    def at(self, x, y, off=0.0, back=False):
        """上衣面上这一点的 d"""
        T = self.T; w = table(T, y, 1) + off; f = table(T, y, 3 if back else 2); q = table(T, y, 4); f = (f - off) if back else (f + off)
        t = np.clip(np.abs((np.asarray(x, float) - self.cx) / w), 0, .995)
        return f * (1 - t ** q) ** (1 / q)

    def shoulder_y(self, off):
        """上衣面在离中线 off 的地方最高到哪个 y（肩带、肩章搭在这上面）"""
        return float(np.interp(off, [q[1] for q in self.T[:6]], [q[0] for q in self.T[:6]]))

    def ring(self, y, off=0.0, n=24, dip=0.0, **kw):
        T = self.T
        if dip and n and getattr(self, '_fit', False):                                 # 领口落在身子的面上：往前低下去的地方，宽和厚也用那个高度的
            a = np.linspace(0, 2 * math.pi, n, endpoint=False); Y = y + dip * np.clip(np.cos(a), 0, 1) ** 1.6; o = []
            for i, yy in enumerate(Y): w, f, b, q = (float(table(T, yy, k)) for k in (1, 2, 3, 4)); o.append(ell(self.cx, 0, yy, w + off, f + off, n, q, rdb=-b + off)[i])
            return A0(o)
        w, f, b, q = (float(table(T, y, k)) for k in (1, 2, 3, 4))
        return ell(self.cx, 0, y, w + off, f + off, n, q, rdb=-b + off, dy=(lambda a: dip * np.clip(np.cos(a), 0, 1) ** 1.6) if dip else None, **kw)

    def top(self, mat, y0, y1, open=None, dip=0.0, hem=2.5, mode='torso', off=0.0, n=25, line=.55, lining=None, name='top', dense=1.05, arc=0.0, inner=10.0):
        """上衣的身子。open：None = 前面合着；[(y, 半个开口)…] = 敞着（边上往里折一道，lining = 里子颜色）。arc：下摆前面往下弯多少；hem：下摆往里收多少"""
        c = self.cx; ys = [y0] + [r[0] for r in self.T if y0 + 3 < r[0] < y1 - 3] + [y1]; rings = []
        for i, y in enumerate(ys + [y1 - .5]):
            o = off - (hem + 6 if i == len(ys) else 0)
            if open is None:
                if dip and getattr(self, '_fit', False) and i and y < y0 + dip + 14:
                    a = np.linspace(0, 2 * math.pi, n - 1, endpoint=False); N = y0 + dip * np.clip(np.cos(a), 0, 1) ** 1.6 + i * 2.0; q = []
                    for j, yy in enumerate(np.maximum(y, N)): w_, f_, b_, q_ = (float(table(self.T, yy, k)) for k in (1, 2, 3, 4)); q.append(ell(c, 0, yy, w_ + o, f_ + o, n - 1, q_, rdb=-b_ + o)[j])
                    rings.append(A0(q)); continue
                q = self.ring(y, o, n - 1, dip=dip if i == 0 else 0); q[:, 2] += arc * np.clip(q[:, 1] / 60, -1, 1) * smoothstep(y1 - 60, y1, y)
                rings.append(q); continue
            g = float(np.interp(y, [p[0] for p in open], [p[1] for p in open]))
            q = self.ring(y, o, 361, angs=np.linspace(0, 360, 361))
            k = np.where((q[:, 1] > 0) & (np.abs(q[:, 0] - c) < g))[0]
            k1, k2 = k[k < 180], k[k >= 180]; i0 = (k1.max() if len(k1) else 0) + 1; i1 = (k2.min() if len(k2) else 360) - 1
            s = resample(q[i0:i1 + 1], n - 4); s[0, 0], s[-1, 0] = c + g, c - g
            s[:, 2] += arc * np.clip(s[:, 1] / 60, -1, 1) * smoothstep(y1 - 60, y1, y)
            e = lambda p, sg: [p + [sg * 1.5, -inner + 1, 0], p + [-sg * 1.0, -3.5, 0]]
            rings.append(np.vstack([e(s[0], 1), s, e(s[-1], -1)[::-1]]))
        if open is not None and lining is not None:
            lc = rgb(lining) if isinstance(lining, str) else lift(self.art.pick(*lining))

            def lin(ctx, cur):
                m = ((ctx.uv[:, 1] < .075) | (ctx.uv[:, 1] > .925))[:, None] * 1.0; return cur * (1 - m) + lc * m
            mat.layers.append(lin)
        return self.add(self.R.loft(name, rings, mat, closed=open is None, dense=dense, line=line), mode)

    def inner(self, mat, y0, y1, gap=12.0, dip=13.0, arc=80, n=13, line=.5, name='shirt', tuck=True):
        """敞开的外套里面那件：只有前面一片。gap：比外套的面往里多少；dip：领口前面低下去多少"""
        ys = [y0] + [r[0] for r in self.T if y0 + 8 < r[0] < y1 - 8] + [y1]
        rr = [self.ring(y, -gap, 0, angs=np.linspace(-arc, arc, n), dip=dip if i == 0 else 0) for i, y in enumerate(ys)]
        if tuck: rr.append(self.ring(y1 + 3, -gap - 9, 0, angs=np.linspace(-arc, arc, n)))
        return self.add(self.R.loft(name, rr, mat, closed=False, out=(0, 1, 0), line=line), 'torso')

    # ---------- 胳膊 ----------
    def _arm(self):
        S, E, W = (A0(self.J[k], float) for k in ('shoulder', 'elbow', 'wrist')); C = resample(catmull(np.stack([S, E, W]), 200), 41)
        T = np.gradient(C, axis=0); return C, T / np.linalg.norm(T, axis=1, keepdims=True)

    def arm_ring(self, t, ro, ri, rf, rb, n=12, sh=0.0):
        C, T = self._arm(); u = min(max(t, 0), 1) * 40; k = int(min(u, 39)); f = u - k
        c = C[k] * (1 - f) + C[k + 1] * f; d = T[k] * (1 - f) + T[k + 1] * f; d = d / np.linalg.norm(d); c = c + d * sh
        o = np.cross(A0([0, 1., 0]), d); o /= np.linalg.norm(o); o = o if o[0] > 0 else -o
        g = np.cross(o, d); g /= np.linalg.norm(g); g = g if g[1] > 0 else -g
        a = np.linspace(0, 2 * math.pi, n, endpoint=False) + math.pi * 1.5; s, q = np.sin(a), np.cos(a)
        return c + np.outer(np.where(s > 0, ro, ri) * s, o) + np.outer(np.where(q > 0, rf, rb) * q, g)

    def arm_width(self, t, lim=60):
        """原画上胳膊在 t 处往外、往里各多粗（量轮廓）"""
        C, T = self._arm(); u = min(max(t, 0), 1) * 40; k = int(min(u, 39)); f = u - k; c = C[k] * (1 - f) + C[k + 1] * f; d = T[k]; o = A0([d[2], -d[0]]); o = o / np.linalg.norm(o); o = o if o[0] > 0 else -o
        al = self.art.im['F'][..., 3]; r = []
        for s in (1, -1):
            q = np.arange(0, lim, .5); v = A_.bil(al, c[0] + o[0] * q * s - .5, c[2] + o[1] * q * s - .5); m = np.where(v < .5)[0]; r.append(float(q[m[0]]) if len(m) else np.nan)
        return r

    def sleeves(self, mat, t1=1.0, r=None, cuff=None, n=12, line=.55, cap=True, deep=1.0, end=3.0, t0=0.0, name='sleeve', ts=None, rmax=34, k=1.0):
        """袖子，从肩到 t1（1 = 手腕，.45 ≈ 肘上）。r：[(t, 外, 里)…]，不写就从原画量。cuff：(料子, 长几像素, 多鼓)；end：袖口往里折"""
        ts = ts or [q for q in (.12, .28, .40, .50, .62, .75, .88) if t0 < q < t1 - .05]
        if r is None:
            w = {t: self.arm_width(t) for t in ts + [t1 - .015]}; ok = [v for v in w.values() if not np.isnan(v).any() and max(v) < rmax]; med = np.median(ok, 0) if ok else A0([24, 24])
            g = lambda v, i: v[i] if not np.isnan(v[i]) and v[i] < rmax else med[i]
            r = [(t, g(v, 0), g(v, 1)) for t, v in w.items()]
        f = lambda t, i: float(np.interp(t, [q[0] for q in r], [q[i] for q in r])) * k
        self.arm_r = r
        m0 = (f(max(t0, .12), 1) + f(max(t0, .12), 2)) / 2; rings = []
        if t0 <= 0:
            if cap: rings += [self.arm_ring(0, .33 * m0, .33 * m0, .40 * m0, .40 * m0, n, -.84 * m0), self.arm_ring(0, .74 * m0, .62 * m0, .85 * m0, .84 * m0, n, -.56 * m0)]
            rings.append(self.arm_ring(0, .95 * m0, .82 * m0, 1.12 * m0, 1.08 * m0, n, -.12 * m0))
        for t in ([t0] if t0 > 0 else []) + list(ts) + [t1]:
            a, b = f(t, 1), f(t, 2); m = (a + b) / 2 * deep * float(np.interp(t, [0, .3, 1], [1.2, 1.1, 1.0])); rings.append(self.arm_ring(t, a, b, m, m * .97, n))
        a, b = f(t1, 1), f(t1, 2); m = (a + b) / 2
        if end: rings.append(self.arm_ring(t1, a - end, b - end, m - end, m - end, n, -1.0))
        self.add(self.R.loft(name, rings, mat, cap0=cap and t0 <= 0, line=line), 'arm', both=True)
        if cuff:
            q, L, g = cuff[:3]; fz = cuff[3] if len(cuff) > 3 else 0; rr = [self.arm_ring(t1, a + o, b + o, m + o, m + o, n + 4, z) for o, z in ((-4, -4), (g * .5, -2), (g, 3), (g * 1.15, L * .5), (g * .9, L - 4), (g * .3, L), (-5, L - 3))] if fz else [self.arm_ring(t1, a - 4, b - 4, m - 4, m - 4, n, -3), self.arm_ring(t1, a + g, b + g, m + g, m + g, n, 2), self.arm_ring(t1, a + g * .6, b + g * .6, m + g * .6, m + g * .6, n, L), self.arm_ring(t1, a - 5, b - 5, m - 5, m - 5, n, L - 2)]
            c_ = self.R.loft(name + '_cuff', rr, q, line=.5)
            if fz: self._fuzz(c_, fz)
            self.add(c_, 'arm', both=True)

    def bare_arm(self, t0=.2, t1=1.0, r=None, n=10, mat=None):
        """光着的胳膊（袖子下面露出来的那截）"""
        self.sleeves(mat or Skin(self.SK, shade=.35), t1=t1, t0=t0, r=r, n=n, cap=False, end=0, name='arm_skin', line=.45)

    def hands(self, mat=None, k=None, glove=False):
        """手（k 大小，1 = 男孩）；方向从手腕到指尖"""
        R = self.R; W0, TP = A0(self.J['wrist'], float), A0(self.J['tip'], float); dv = TP - W0; ln = np.linalg.norm(dv); A = dv / ln; K = k or ln / 85.0
        Th = A0([-.42, .88, .13]); Th -= A * (Th @ A); Th /= np.linalg.norm(Th); Nn = np.cross(A, Th); Nn = Nn if Nn[0] > 0 else -Nn; fat = 1.18 if glove else 1.0

        def sec(u, off, r1, r2, n=8, sq=2.4):
            a = np.linspace(0, 2 * math.pi, n, endpoint=False); s, c = np.sin(a), np.cos(a); e = 2 / sq
            return W0 + (A * u + Th * off + np.outer(r1 * fat * np.sign(c) * np.abs(c) ** e, Th) + np.outer(r2 * fat * np.sign(s) * np.abs(s) ** e, Nn)) * K
        wy = W0[2] + 9 * K; sk = mat or Skin(self.SK, R.band('y', 0, wy, self.SKD, soft=1.2, wave=lambda x, d, y: (np.abs(x - self.cx) - (W0[0] - self.cx)) * .42), shade=.45)
        self.add(R.loft('palm', [sec(-8, 0, 11, 9), sec(8, 0, 11.5, 8.5), sec(19, 1, 14.5, 8.8), sec(34, 1.5, 17.5, 8.4), sec(47, 0, 16, 6)], sk, cap1=True, dense=1.1, line=.45), 'hand', both=True)

        def finger(nm, C, rr, n):
            T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); rg = []; a = np.linspace(0, 2 * math.pi, n, endpoint=False)
            for c_, t_, q in zip(C, T, rr):
                s_ = np.cross(Nn, t_); s_ /= np.linalg.norm(s_); n_ = np.cross(t_, s_); rg.append(c_ + np.outer(np.cos(a) * q, s_) + np.outer(np.sin(a) * q * .95, n_))
            self.add(R.loft(nm, rg, sk, cap1=C[-1] + T[-1] * rr[-1] * .9, line=.32), 'hand', both=True)
        for i, (off, u0, l, r, sp) in enumerate([(12.6, 44, 32, 4.9, .10), (4.4, 46, 36, 5.1, .02), (-4.0, 45, 33, 4.9, -.05), (-11.6, 42, 26, 4.3, -.14)]):
            dr = A + Th * sp; dr /= np.linalg.norm(dr); p0 = W0 + (A * (u0 - 7) + Th * off) * K; l *= K; u7 = 7 * K; r *= K * fat
            finger(f'finger{i}_', arcpath([p0, p0 + dr * (u7 + l * .45) - Nn * .8 * K, p0 + dr * (u7 + l * .78) - Nn * 4.0 * K, p0 + dr * (u7 + l) - Nn * 9.0 * K], 4), [r, r, r * .96, r * .6], 5)
        q = lambda a, b, c: W0 + (A * a + Th * b - Nn * c) * K
        finger('thumb', arcpath([q(6, 5, 0), q(17, 15, 2), q(30, 23, 4), q(45, 26, 6)], 5), [v * K * fat for v in (7.5, 7.4, 6.2, 5.4, 3.2)], 6)

    # ---------- 腿 ----------
    def leg_rows(self, y0, y1, n=9, xs=None, pad=0.0):
        """从原画量：[(y, 中心 x, 半宽, d 中心, 前, 后)…]，画面右边那条腿"""
        o = []; J = self.J; kx = lambda y: float(np.interp(y, [J['hip'][2], J['knee'][2], J['ankle'][2]], [J['hip'][0], J['knee'][0], J['ankle'][0]]))
        for y in (np.linspace(y0, y1, n) if np.isscalar(n) else n):
            r = self.art.run('F', y, kx(y) if xs is None else float(np.interp(y, [q[0] for q in xs], [q[1] for q in xs])), gap=2)
            if r is None: continue
            a, b = max(r[0], self.cx + 1), r[1]; w = (b - a) / 2; s = self.art.run('S', y, self.cx - 5) if self.art.has('S') else None
            if s and s[1] - s[0] < w * 3.6: cd = (s[0] + s[1]) / 2 - self.cx; h = (s[1] - s[0]) / 2
            else: cd = float(np.interp(y, [J['hip'][2], J['knee'][2], J['ankle'][2]], [0, 2, J['ankle'][1] - 2])); h = w * 1.08
            o.append((y, (a + b) / 2, w + pad, cd, h + pad, h + pad))
        return o

    def pelvis(self, mat, w, f=None, b=None, n=20, line=.55, name='pelvis'):
        """胯那一截；w [(y, 半宽)…] 从上到裆。f / b 前后（正数），不写从侧面图量"""
        rr = []
        for i, (y, ww) in enumerate(w):
            s = self.art.run('S', y, self.cx) if self.art.has('S') else None; g = lambda v, d: d if v is None else v[i] if hasattr(v, '__len__') else v
            rr.append(ell(self.cx, 0, y, ww, g(f, s[1] - self.cx if s else ww * .62), n, 2.4, rdb=g(b, self.cx - s[0] if s else ww * .62)))
        self._pel = rr[-1]; return self.add(self.R.loft(name, rr, mat, line=line), 'pants')

    def legs(self, mat, rows, join=True, end=None, mode='pants', line=.55, name='leg', cap1=False, dense=1.0):
        """裤腿 / 袜子 / 光腿（rows 用 leg_rows 或自己写）。join：上面接着 pelvis；end：裤脚往里折多少"""
        ang = np.concatenate([np.linspace(-38, 218, 11), [244, 270, 296]])
        rings = [ell(cx, cd, y, w, f, 0, 2.15, rdb=b, angs=ang) for y, cx, w, cd, f, b in rows]
        if join:
            half = self._pel[:11]; y = self.crotch; dm = half[:, 1]
            rings = [np.vstack([half, [(self.cx, dm.min() * .55, y), (self.cx, 0, y + 3), (self.cx, dm.max() * .55, y)]])] + rings
        if end: y, cx, w, cd, f, b = rows[-1]; rings.append(ell(cx, cd, y - .5, w - end, f - end, 0, 2.15, rdb=b - end, angs=ang))
        return self.add(self.R.loft(name, rings, mat, line=line, cap1=cap1, dense=dense), mode, both=True)

    def skirt(self, mat, rows, hem=7, n=28, mode='skirt', folds=0, amp=3.0, line=.55, name='skirt', cap0=False, wave=0.0):
        """裙子：rows [(y, 半宽, 前, 后)…]（前后写正数，不写就从侧面图量）；folds 褶子数"""
        rr = []; y0, y1 = rows[0][0], rows[-1][0]
        for q in list(rows) + [(rows[-1][0] - 1, rows[-1][1] - hem) + tuple(rows[-1][2:])]:
            y, w = q[:2]; s = self.art.run('S', y, self.cx) if self.art.has('S') else None
            f = q[2] if len(q) > 2 else (s[1] - self.cx if s else w * .7); b = q[3] if len(q) > 3 else (self.cx - s[0] if s else w * .7)
            if len(rr) == len(rows): f, b = f - hem, b - hem
            e = ell(self.cx, 0, y, w, f, n, 2.1, rdb=b)
            if folds: k = 1 + amp / w * ((y - y0) / (y1 - y0)) * np.cos(np.linspace(0, 2 * math.pi, n, endpoint=False) * folds); e[:, 0] = self.cx + (e[:, 0] - self.cx) * k; e[:, 1] *= k
            if wave and folds: e[:, 2] += wave * ((y - y0) / (y1 - y0)) ** 3 * np.cos(np.linspace(0, 2 * math.pi, n, endpoint=False) * folds)
            rr.append(e)
        return self.add(self.R.loft(name, rr, mat, line=line, cap0=cap0), mode)

    # ---------- 鞋 ----------
    def shoes(self, mat, sole, h=103, w=30, L=None, turn=15, kind='boot', cx=None, cd=None, sole_h=14, cuff=None, name='shoe', leg=1.0, laces=None, seam=None, low=None, vamp=None, toe=None):
        """h 鞋筒到地面多高（靴子 ~100，运动鞋 ~45，皮鞋 ~38）；w 脚掌半宽、L 脚长（不写从侧面图量）；turn 脚尖朝外几度；kind 'boot' / 'low'；leg 鞋筒粗细倍数；cuff (料子, y0, y1, 半径) 翻边；laces / seam / low：鞋带、缝线、靠底暗一点的颜色"""
        R = self.R; a = self.J['ankle']; cx = cx if cx is not None else a[0]; gy = R.foot - 1.0; s = self.art.run('S', R.foot - 12, self.cx + 15) if self.art.has('S') else None
        L = L or ((s[1] - s[0]) if s else 142); kf = L / 141.0; kw = w / 30.0; ax = math.radians(turn); fv, lv = A0([math.sin(ax), math.cos(ax), 0]), A0([math.cos(ax), -math.sin(ax), 0])
        cd = cd if cd is not None else (s[0] - self.cx + 37 * kf if s else -12)
        pt = lambda f, l, z: A0([cx, cd, gy]) + fv * f * kf + lv * l * kw + A0([0, 0, -z])

        def ring(Fp, Bp, hw, n=12, sq=2.1, flat=0):
            t = np.linspace(0, 2 * math.pi, n, endpoint=False) + math.pi; sn, c = np.sin(t), np.cos(t); e = 2 / sq; F_, B_ = A0(Fp, float), A0(Bp, float); m = (F_ + B_) / 2; q = (F_ - B_) / 2
            cc, ss = np.sign(c) * np.abs(c) ** e, np.sign(sn) * np.abs(sn) ** e
            return A0([pt(m[0] + q[0] * i, hw * j, max(m[1] + q[1] * i, flat)) for i, j in zip(cc, ss)])
        sh = sole_h * .72; G = leg / kw if kw else 1.0
        if kind == 'boot':
            hs = [h] + ([h * .85, h * .5 + 30] if h > 112 else [h * .72 + 14])
            B = [((24 * leg, q), (-31 * leg, q), 25.5 * G) for q in hs] + [((28, 70), (-32, 64), 25.5 * (G + 1) / 2), ((37, 59), (-34, 42), 25.5), ((51, 50), (-35, sh + 2), 25.5), ((74, 46), (28, sh), 28.5), ((91, 39), (66, sh), 28), ((101, 28), (88, sh), 21), ((105, 18), (98, sh), 9)]
        else:                                                                    # 矮帮：脚踝露在外面
            B = [((20, h + 3), (-32, h), 21 * G), ((28, h - 3), (-35, h * .62), 23.5), ((47, h * .93), (-36, sh + 2), 25), ((70, h * .80), (28, sh), 28.5), ((90, h * .66), (64, sh), 28), ((101, h * .5), (87, sh), 21), ((105, h * .34), (98, sh), 9)]
        if laces or seam or low or vamp or toe:
            def paint(ctx, cur):
                x, d, y = R.art(ctx.pos); x = self.cx + np.abs(x - self.cx); q = np.stack([x - cx, d - cd], 1); f = q @ fv[:2] / kf; l = q @ lv[:2] / kw; z = gy - y
                put = lambda cur, m, col: cur * (1 - m[:, None]) + rgb(col) * m[:, None]; ln = lambda v: 1 - smoothstep(.7, 1.6, np.abs(v))
                if vamp: vc, f0, f1, vw = vamp; q_ = np.sqrt(((f - (f0 + f1) / 2) / ((f1 - f0) / 2)) ** 2 + (l / vw) ** 2); cur = put(cur, (1 - smoothstep(1.06, 1.16, q_)) * (z > sole_h + 3), self.SKD * .45); cur = put(cur, (1 - smoothstep(.93, 1.03, q_)) * (z > sole_h + 3), vc)
                if toe: cur = put(cur, smoothstep(toe[1] - 1, toe[1] + 1, f - (l / 28) ** 2 * 10 + (z - 20) * .2), toe[0])
                if low: cur = put(cur, (1 - smoothstep(sole_h - 1, sole_h + 9, z)) * .6, low)
                top_ = h - 6; bot = 48 if kind == 'boot' else h * .62; wd = 8 + 2 * np.clip((top_ - z) / max(top_ - bot, 1), 0, 1)
                if seam:
                    m = ln(np.abs(l) - wd - 3) * (np.abs(l) < 17) * (f > 0) * (z > bot - 2) * .9 if laces else np.zeros(len(x))
                    m = np.maximum(m, ln(f - 70 + (l / 28) ** 2 * 18 + (z - 25) * .25) * (z > sole_h) * .85); m = np.maximum(m, ln(f + 6 + (z - 10) * .28) * (z < min(h * .9, 62)) * (z > sole_h) * .8); cur = put(cur, m, seam)
                if laces:
                    m = np.zeros(len(x)); step = 10.5
                    for k in range(int((top_ - bot) / step) + 1):
                        for sg in (1, -1): m = np.maximum(m, (1 - smoothstep(.9, 1.9, np.abs(z - (top_ - k * step - 5 * (l * sg / 10 + 1))))) * (np.abs(l) < wd + 1) * (f > 0))
                    cur = put(cur, m, laces)
                return cur
            mat.layers.append(paint)
        self.add(R.loft(name, [ring(f, b, q, flat=sh) for f, b, q in B], mat, cap1=True, dense=1.1, line=.55), 'foot', both=True)
        out = [(-37.5, 0), (-34, 14), (-22, 24), (12, 25), (40, 28.5), (72, 30), (92, 23.5), (104, 11), (107.5, 0)]; out = A0(out + [(f, -l) for f, l in out[-2:0:-1]], float)
        so = lambda k, z: A0([pt(35 + (f - 35) * k, l * k, z) for f, l in out])
        self.add(R.loft(name + '_sole', [so(.97, 0), so(1, 3), so(.985, sole_h)], sole, cap0=True, cap1=True, dense=.7, line=.5), 'foot', both=True)
        self.foot_pt = pt
        if cuff:
            m, y0, y1, r = cuff; cf = lambda y, q: ell(cx, cd - 2, y, q, q * 1.08, 12, 2.3); self.add(R.loft(name + '_cuff', [cf(y0 + 6, r - 6), cf(y0 - 1, r - 2), cf(y0 + 2, r + 1), cf(y1 - 2, r + .5), cf(y1, r - 5)], m, line=.55), 'foot', both=True)

    # ---------- 头发 ----------
    def egg(self, crown, hw, f=None, b=None, mid=None):
        """头发的大外形：crown 头顶 y、hw 最宽处半宽、f / b 前后（离头中心多远；不写 = 头 + 头发厚）、mid 最宽处 y（不写 = 眼睛上面 23）"""
        self.E = dict(crown=crown, hw=hw, f=f or 70 * self.sd, b=b or 74 * self.sd, mid=mid or self.hy(138))

    def egg_at(self, x, y, back=False, off=0.0):
        E = self.E; x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); t = np.clip((E['mid'] - y) / (E['mid'] - E['crown']), 0, .999)
        k = (1 - t ** 2.25) ** (1 / 2.25); w = (E['hw'] + off) * k; d = ((E['b'] if back else E['f']) + off) * k
        if back: d = d * np.interp(y, [E['mid'], self.hy(185), self.hy(215), self.chin + 30], [1, .98, .80, .70])
        u = np.clip(np.abs(x - self.cx) / np.maximum(w, 1e-3), 0, .995); z = d * (1 - u ** 2.3) ** (1 / 2.3)
        return self.hd + (-z if back else z)

    @staticmethod
    def _cut(C, rnd, grid):
        """轮廓 C 里面铺三角形：(点, 三角, 离边的远近函数, 边上的有向线段)；离边 rnd 有一圈点，鼓起来的边才圆"""
        from mathutils import Vector
        from mathutils.geometry import delaunay_2d_cdt
        C = np.asarray(C, float); n = len(C); a = C; b = np.roll(C, -1, 0)

        def dist(P):
            P = np.asarray(P, float)[:, None]; e = (b - a)[None]; u = np.clip(((P - a[None]) * e).sum(-1) / np.maximum((e * e).sum(-1), 1e-9), 0, 1); return np.sqrt(((P - a[None] - e * u[..., None]) ** 2).sum(-1)).min(1)
        x0, y0 = C.min(0); x1, y1 = C.max(0)
        area = .5 * np.sum(a[:, 0] * b[:, 1] - b[:, 0] * a[:, 1]); sg = 1 if area > 0 else -1
        D = resample(C, max(int(np.linalg.norm(b - a, axis=1).sum() / (grid * .85)), 6), closed=True); T = np.roll(D, -1, 0) - np.roll(D, 1, 0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); N = np.stack([-T[:, 1], T[:, 0]], 1) * sg
        I1 = D + N * rnd; gx, gy = np.meshgrid(np.arange(x0, x1, grid), np.arange(y0, y1, grid * .87)); gx[1::2] += grid / 2; I2 = np.stack([gx.ravel(), gy.ravel()], 1)
        I1 = I1[inpts(C, I1)]; I1 = I1[dist(I1) > rnd * .72] if len(I1) else I1
        I2 = I2[inpts(C, I2)]; I2 = I2[dist(I2) > rnd * 1.9] if len(I2) else I2
        pts = np.vstack([C, I1, I2]); keep = list(range(n))
        for i in range(n, len(pts)):
            if all((pts[i] - pts[j]) @ (pts[i] - pts[j]) > (grid * .42) ** 2 for j in keep if j >= n): keep.append(i)
        pts = pts[keep]
        r = delaunay_2d_cdt([Vector(p) for p in pts], [(i, (i + 1) % n) for i in range(n)], [], 0, 1e-4)
        V2 = A0([tuple(v) for v in r[0]]); F = A0([f for f in r[2] if len(f) == 3], int); F = F[inpts(C, V2[F].mean(1))]
        cr = (V2[F[:, 1], 0] - V2[F[:, 0], 0]) * (V2[F[:, 2], 1] - V2[F[:, 0], 1]) - (V2[F[:, 1], 1] - V2[F[:, 0], 1]) * (V2[F[:, 2], 0] - V2[F[:, 0], 0])
        F = np.where(cr[:, None] < 0, F[:, ::-1], F)                              # 都按同一个方向绕
        cnt = {(int(f[i]), int(f[(i + 1) % 3])) for f in F for i in range(3)}; bd = [k for k in cnt if (k[1], k[0]) not in cnt]
        return V2, F, dist, bd

    def _part(self, name, V3, G, fl, uv, mat, line, dense, weld=None):
        V = self.R.P(V3); w = np.arange(len(V)) if weld is None else weld; nr = np.zeros_like(V); cc = np.cross(V[G[:, 1]] - V[G[:, 0]], V[G[:, 2]] - V[G[:, 0]])
        for q in range(3): np.add.at(nr, w[G[:, q]], cc)
        p = Part(name, V, G, skin=mat, n=unit(nr[w]), uv=uv, line=line, dense=dense); p._flat = np.asarray(fl, float) / self.R.S; return p

    def sheet(self, name, C, depth, mat, t=7.0, rnd=6.0, grid=13.0, mode='head', back=False, line=.5, dense=1.0, rim=9.0, tuck=4.0, side=False, noline=None):
        """照轮廓 C 剪一片，贴在 depth(x, y) 上：中间鼓、边上圆下去，边缘往里折（从侧面看有厚度）"""
        V2, F, dist, bd = self._cut(C, rnd, grid); x0, y0 = V2.min(0); x1, y1 = V2.max(0)
        e = np.clip(dist(V2) / rnd, 0, 1); h = np.sqrt(1 - (1 - e) ** 2); sgn = -1 if back else 1
        V3 = np.stack([V2[:, 0], depth(V2[:, 0], V2[:, 1]) + sgn * (t * h - t), V2[:, 1]], 1)
        bi = sorted({i for k in bd for i in k}); mp = {v: len(V3) + j for j, v in enumerate(bi)}                   # 边往里折
        tq = self._outs(V2, bd); W = V3[bi].copy(); NN = A0([tq[i] for i in bi]); tk = np.minimum(tuck, .8 * np.max([np.where(_inC(C, V2[bi] - NN * s), np.minimum(dist(V2[bi] - NN * s), s), 0) for s in (.6, 1.2, 2, 3, 4)], 0)); W[:, 1] -= sgn * rim * np.clip(.35 + .65 * tk / tuck, 0, 1); W[:, [0, 2]] -= NN * tk[:, None]; V3 = np.vstack([V3, W])
        G = A0([tuple(f) for f in F] + [q for i, j in bd for q in ((j, i, mp[i]), (j, mp[i], mp[j]))], int)
        fl = np.stack([V3[:, 0], V3[:, 2]], 1)                                    # 折进去的那一圈在展开图里往外翻
        for i in bi: fl[mp[i]] = fl[i] + tq[i] * rim * .7
        uv = np.stack([(V3[:, 2] - y0) / max(y1 - y0, 1), (V3[:, 0] - x0) / max(x1 - x0, 1)], 1)
        LV = np.full(len(V2), float(line)); LV[bi] *= np.clip(.5 + .5 * tk / max(tuck * .6, 1e-3), 0, 1); line = np.concatenate([LV, LV[bi] * .08])      # 尖上的描边细一点；折进去的那一圈不往外推（不然发尖和描边之间露一条缝）
        if noline is not None: k = np.concatenate([np.arange(len(V2)), A0(bi, int)]); line = np.where(noline(V2[k, 0], V2[k, 1]), 0.0, line)
        if side:                                                                  # 侧面的一片：C 是侧面图上的 (cx + d, y)，depth = 离中线多远；左右各一片
            V3 = np.stack([self.cx + V3[:, 1], V3[:, 0] - self.cx, V3[:, 2]], 1); V = self.R.P(V3); c = np.cross(V[G[:len(F), 1]] - V[G[:len(F), 0]], V[G[:len(F), 2]] - V[G[:len(F), 0]]).sum(0)[0]; G = G[:, ::-1] if c < 0 else G
            return self.add(self._part(name, V3, G, fl - A0([(x0 + x1) / 2, (y0 + y1) / 2]), uv, mat, line, dense), mode, both=True)
        return self.add(self._part(name, V3, self._fix(G, V3, len(F), back), fl - A0([(x0 + x1) / 2, (y0 + y1) / 2]), uv, mat, line, dense), mode)

    @staticmethod
    def _outs(P, bd):
        """边上每个点朝外的方向"""
        tq = {}
        for i, j in bd:
            v = P[j] - P[i]; nn = A0([v[1], -v[0]]) / (np.linalg.norm(v) + 1e-9)
            for k in (i, j): tq[k] = tq.get(k, 0) + nn
        return {k: q / (np.linalg.norm(q) + 1e-9) for k, q in tq.items()}

    def _fix(self, G, V3, n, back):
        V = self.R.P(V3); c = np.cross(V[G[:n, 1]] - V[G[:n, 0]], V[G[:n, 2]] - V[G[:n, 0]]).sum(0)[1]
        return G[:, ::-1] if (c < 0 if back else c > 0) else G

    def pillow(self, name, C, mid, half, mat, rnd=12.0, grid=14.0, mode='head', line=.45, dense=1.0, edge=1.8, both=False):
        """照轮廓 C 做一个两面鼓的垫子（马尾、蝴蝶结的翅膀）：mid(x, y) 中间的前后位置，half(x, y) 中间有多厚（半边）；边上还剩 edge 那么厚"""
        V2, F, dist, bd = self._cut(C, rnd, grid); x0, y0 = V2.min(0); x1, y1 = V2.max(0); n = len(V2); f = lambda g: np.broadcast_to(np.asarray(g(V2[:, 0], V2[:, 1]) if callable(g) else g, float), (n,))
        e = np.clip(dist(V2) / rnd, 0, 1); h = np.maximum(np.sqrt(1 - (1 - e) ** 2) * f(half), edge); m = f(mid); bi = sorted({i for k in bd for i in k}); mp = {v: 2 * n + j for j, v in enumerate(bi)}
        bk = np.stack([V2[:, 0], m - h, V2[:, 1]], 1); V3 = np.vstack([np.stack([V2[:, 0], m + h, V2[:, 1]], 1), bk, bk[bi]]); tq = self._outs(V2, bd)
        G = A0([tuple(f) for f in F] + [q for i, j in bd for q in ((j, i, mp[i]), (j, mp[i], mp[j]))] + [(a + n, c + n, b + n) for a, b, c in F], int)
        weld = np.arange(len(V3)); weld[[mp[i] for i in bi]] = [i + n for i in bi]
        fl = np.stack([V3[:, 0] - x0, V3[:, 2] - y0], 1); fl[n:2 * n, 0] = -fl[n:2 * n, 0] - 24
        for i in bi: fl[mp[i]] = fl[i] + tq[i] * edge * 2
        return self.add(self._part(name, V3, self._fix(G, V3, len(F), False), fl, np.stack([(V3[:, 2] - y0) / max(y1 - y0, 1), (V3[:, 0] - x0) / max(x1 - x0, 1)], 1), mat, line, dense, weld), mode, both=both)

    def egg_x(self, d, y, off=0.0, side=1):
        """头发外形上 (d, y) 那一点的 x（发带、帽圈贴着头绕的时候用）"""
        E = self.E; t = np.clip((E['mid'] - y) / (E['mid'] - E['crown']), 0, .999); k = (1 - t ** 2.25) ** (1 / 2.25); q = d - self.hd
        r = ((E['f'] if q > 0 else E['b'] * float(np.interp(y, [E['mid'], self.hy(185), self.hy(215), self.chin + 30], [1, .98, .80, .70]))) + off) * k
        return self.cx + side * (E['hw'] + off) * k * max(1 - min(abs(q) / r, 1) ** 2.3, 0) ** (1 / 2.3)

    def gloss(self, y0, col, h=13.0, n=26, alpha=.6, seed=1, on=.42, arc=.5, soft=1.1):
        """头发上一圈高光：一条一条长短不齐的（绕着头）；arc：两边比中间低多少"""
        g = np.random.default_rng(seed); K = 4 * n; a1, a2, o = (np.repeat(g.random(n), 4) for _ in range(3)); ph = np.linspace(0, 1, K, endpoint=False); j = (np.arange(K) % 4 - 1.5) / 1.5
        up, dn = h * (.25 + .75 * a1) * (1 - .5 * np.abs(j)), h * (.2 + .8 * a2) * (1 - .6 * np.abs(j)); gate = (np.repeat(g.random(max(n // 3, 2)), 12)[:K] if n >= 6 else o) > on; gate = np.resize(gate, K); c = rgb(col)

        def layer(ctx, cur):
            x, d, y = self.R.art(ctx.pos); a = (np.arctan2(x - self.cx, d - self.hd) / (2 * math.pi)) % 1; q = y - y0 - arc * 20 * (1 - np.cos(a * 2 * math.pi)) * .5
            u = np.interp(a, ph, up, period=1); v = np.interp(a, ph, dn, period=1); w = gate[(a * K).astype(int) % K] * 1.0
            m = (smoothstep(-soft, soft, q + u) * (1 - smoothstep(-soft, soft, q - v)) * w * alpha)[:, None]; return cur * (1 - m) + c * m
        return layer

    def scalp(self, hair=None, line=.4, y=158, n=9, nape=None):
        """后脑勺里面那层（头发下面露出来的脖根、耳朵后面）；hair：发际以上用的颜色（不写 = 皮肤暗一点）"""
        H = [h for h in self.head_rows() if h[0] > self.hy(y)]
        rr = [ell(self.cx, self.hd, yy, w * .97, 1, 0, sq, rdb=self.hd - b, angs=np.linspace(92, 268, n)) for yy, w, f, b, sq in H]

        m = tuple(rgb(self.SK) * .5 + rgb(self.SKD) * .5); c = m if hair is None else rgb(hair); self.add(self.R.loft('scalp', rr, Skin(c, shade=.2) if nape is None else Skin(m, self.R.band('y', 0, nape, c, soft=.8), shade=.2), cap0=True, cap1=True, line=line), 'head')         # 前面也封上，从斜前面看不到头发里面的黑边

    def hair_mat(self, at, hi=(1.16, 1.28), **kw):
        """头发：底色、阴影、发丝线、高光都照原画"""
        kw.setdefault('sh', (.74, .86)); kw.setdefault('tol', .085); kw.setdefault('lw', (.13, .24)); self.hair_at = at; return self.mat(at, hi=hi, **kw)

    def hair(self, col, dark, ink, at=None, gl=None, gy=None, box=None, boxS=None, boxB=None, tol=.12, kmax=1.42, y1=None, y2=None, lines=14, lv=.10, w=1.7, gh=12, on=.2, seeds=None, sub=None, gseed=5, extra=()):
        """头发的上色：一种底色 + 下面两层深一点的波浪边 + 照原画描的发丝线 + 一圈高光。返回 Hm(*另加的, g=要不要高光)。
        at 取色点；seeds {'S': (x, y), 'B': …} 侧面 / 背面图里头发上的一点；box* 看哪一块"""
        R, e = self.R, self.eye; at = at or self.hair_at; self.hair_at = at; base = self.art.pick(*at); L = []; n0 = [self.art.pick(self.cx + 12, e + 26)]; D = {}
        y1, y2 = y1 or e - 9, y2 or e + 20; t, b = self.E['crown'], e + 60
        for v, bx in (('F', box or (self.cx - 92, t - 14, self.cx + 92, b)), ('S', boxS or (self.cx - 160, t - 30, self.cx + 92, b)), ('B', boxB or (self.cx - 92, t - 14, self.cx + 92, b))):
            if not self.art.has(v): continue
            sd = (seeds or {}).get(v) or (at if v == 'F' else (self.cx, t + 22))
            P = A_.strands(self.art, v, base, sd, bx, tol=tol, top=lines, lv=lv, kmax=kmax, sub=(sub or {}).get(v, []) + (getattr(self, '_eyes', []) if v == 'F' else []), no=n0 if v != 'B' else None); D[v] = P
            L += [R.line(v, p, ink, w if len(p) > 4 else w * .8, taper=.72, nmin=.60 if v != 'S' else .70) for p in P]
        self._strands = D; G = self.gloss(gy or self.hy(101), gl, h=gh, n=30, seed=gseed, on=on) if gl else None; mid = tuple(rgb(col) * .42 + rgb(dark) * .58)
        for v, P in D.items(): self._dump('strands' + v, v, P, many=True)
        def Hm(*more, g=True, deep=True, low=True):
            q = [] if not low else [R.band('y', y1, 999, np.asarray(mid), soft=10, wave=lambda x, d, y: 6 * np.sin(x * .22))] + ([R.band('y', y2, 999, dark, soft=8, wave=lambda x, d, y: 7 * np.sin(x * .31 + d * .2))] if deep else [])
            return Skin(col, *q, *([G] if g and G else []), *extra, *L, *more, shade=.35)
        return Hm
    def egg_side(self, d, y, off=0.0):
        """头发外形在 (d, y) 处离中线多远"""
        E = self.E; d, y = np.broadcast_arrays(np.asarray(d, float), np.asarray(y, float)); t = np.clip((E['mid'] - y) / (E['mid'] - E['crown']), 0, .999); k = (1 - t ** 2.25) ** (1 / 2.25); q = d - self.hd
        r = (np.where(q > 0, E['f'], E['b'] * np.interp(y, [E['mid'], self.hy(185), self.hy(215), self.chin + 30], [1, .98, .80, .70])) + off) * k
        return (E['hw'] + off) * k * (1 - np.clip(np.abs(q) / np.maximum(r, 1e-3), 0, .997) ** 2.3) ** (1 / 2.3)

    def egg_auto(self, r=12.0, dw=-6.0, df=-3.0, db=-6.0, dc=4.0):
        """头发的大外形照原画量：磨掉尖以后的轮廓"""
        F = self.art.core('F', self.eye - 6, r); S_ = self.art.core('S', self.eye - 6, r) if self.art.has('S') else None; g = [q for q in F if q[2] - q[1] > 60]
        crown = g[0][0] + 1; hw = max(min(self.cx - q[1], q[2] - self.cx) for q in g); mid = next(q[0] for q in g if min(self.cx - q[1], q[2] - self.cx) > hw - 2); f = b = None
        if S_: f = max(q[2] for q in S_) - self.cx - self.hd; b = self.hd - (min(q[1] for q in S_) - self.cx)
        self.egg(crown=crown + dc, hw=hw + dw, f=f + df if f else None, b=b + db if b else None, mid=mid + 4); print('EGG', {k: round(float(v), 1) for k, v in self.E.items()})

    def hair_paint(self, at, tol=.14, sat=1.04, up=1.015, extra=(), cut=(46, 128), dark=.66, lines=14, lv=.10, w=2.1, hl=1.22, stol=.12):
        """头发：颜色、发丝、高光、下面深的那层都照原画；按绕着头的角度，正面、侧面、背面三张图各贴一段"""
        self.hair_at = at; base = [np.asarray(self.art.pick(*at), float)]; art, R, E = self.art, self.R, self.E; kw = dict(tol=tol, sh=(.80, .90)); sk = art.pick(self.cx + 12, self.eye + 26); sd = lambda v: at if v == 'F' else (self.cx, E['crown'] + (E['mid'] - E['crown']) * .7)
        kp = {v: art.mask(v, base[0], sd(v), (self.cx - 190, 0, self.cx + 190, self.eye + 190), tol=tol, no=[sk], sub=getattr(self, '_eyes', []) if v == 'F' else None) > .5 for v in 'FSB' if art.has(v)}; V = {v: hairmap(np.mean(art.tone(v, base, only=k, **kw)[5], 0)) for v, k in kp.items()}; col = A0(lift(art._md[('F', tuple(np.round(np.ravel(base), 3)), tol, (.80, .90), None, 1.6, 3.5, (.16, .26), 'only')][0], sat, up), F32); self.hair_col = col; ink = np.clip(col * .42 + A0([.03, .01, .01]), 0, 1); dcol = np.clip(col * dark * A0([1.02, .98, .98]), 0, 1); LN = []; e = self.eye; tp = E['crown']
        for v, bx in (('F', (self.cx - 92, tp - 14, self.cx + 92, e + 60)), ('S', (self.cx - 160, tp - 30, self.cx + 92, e + 60)), ('B', (self.cx - 92, tp - 14, self.cx + 92, e + 60))):
            if v in kp: LN += [R.line(v, p, ink, w if len(p) > 4 else w * .8, taper=.72, nmin=.60 if v != 'S' else .70) for p in A_.strands(art, v, base[0], sd(v), bx, tol=stol, top=lines, lv=lv, sub=getattr(self, '_eyes', []) if v == 'F' else [], no=[sk] if v != 'B' else None)]

        def layer(ctx, cur):
            x, d, y = R.art(ctx.pos); q = d - self.hd; a = np.degrees(np.abs(np.arctan2((x - self.cx) / E['hw'], q / np.where(q > 0, E['f'], E['b'])))); wf = 1 - smoothstep(cut[0] - 4, cut[0] + 4, a); wb = smoothstep(cut[1] - 4, cut[1] + 4, a)
            if 'S' not in V: wf = 1 - smoothstep(86, 94, a); wb = 1 - wf
            o = np.zeros_like(cur)
            for v, w, u in (('F', wf, x), ('B', wb, 2 * self.cx - x), ('S', 1 - wf - wb, self.cx + d)):
                k = np.where(w > 1e-3)[0]
                if not len(k): continue
                dk, hi = (smoothstep(.42, .58, A_.bil(r, u[k] - .5, y[k] - .5))[:, None] for r in V[v if v in V else 'F']); c = col * (1 - dk) + dcol * dk; c = c * (1 - hi * .8) + np.clip(col * hl + .03, 0, 1) * hi * .8; o[k] += w[k][:, None] * c       # 先放大再切一刀，边是利的
            return np.clip(o, 0, 1)
        return Skin(col, layer, *LN, *extra, shade=.25)

    # ---------- 高清头发（kit/facehd.py HairHD） ----------
    def hair_hd(self, at, seed=None, cut=(60, 128), soft=9.0, gain=1.0, fit=True, **kw):
        """头发：贴图、轮廓都用高清重画的三张图。返回材料；接着用 hair_sheet（前面一片）、hair_back（后脑勺）、hair_fin（外轮廓的尖）"""
        from . import facehd as H
        self.hair_at = at; hh = self.hh = H.HairHD(self, seed or at, **kw); fit and hh.fit(self.E); R, E = self.R, self.E; m = hh.m['F'] > .5; self.hair_col = col = np.median(hh.f['F'][m], 0)

        def layer(ctx, cur):
            x, d, y = R.art(ctx.pos); q = d - self.hd; a = np.degrees(np.abs(np.arctan2((x - self.cx) / E['hw'], q / np.where(q > 0, E['f'], E['b'])))); wf = 1 - smoothstep(cut[0] - soft, cut[0] + soft, a); wb = smoothstep(cut[1] - soft, cut[1] + soft, a)
            if getattr(ctx, 'hv', None): pass
            o = np.zeros_like(cur)
            for v, w, u in (('F', wf, x), ('B', wb, 2 * self.cx - x), ('S', 1 - wf - wb, self.cx + d)):
                k = np.where(w > 1e-3)[0]
                if len(k): o[k] += w[k][:, None] * hh.at(v if v in hh.f else 'F', u[k], y[k])
            return np.clip(o * gain, 0, 1)
        return Skin(col, layer, shade=.12)

    def hair_view(self, v, gain=1.0):
        """只用一张图的头发材料（外轮廓的片）"""
        hh, R = self.hh, self.R; f = {'F': lambda x, d: x, 'S': lambda x, d: self.cx + d, 'B': lambda x, d: 2 * self.cx - x}[v]
        def layer(ctx, cur): x, d, y = R.art(ctx.pos); return np.clip(hh.at(v, f(x, d), y) * gain, 0, 1)
        return Skin(self.hair_col, layer, shade=.12)

    def hair_sheet(self, mat, eps=.5, off=4.0, t=8, rnd=6, rim=13, grid=14, line=.5, dense=1.8, hug=1.0, sub=None, shoulder=8.0):
        C = self.hh.contour('F', eps, sub=sub); self._dump('hair_front', 'F', C)
        def dep(x, y):
            d = self.egg_at(x, y, off=off); u = np.clip(np.abs(x - self.cx) / (50 * self.sx * hug), 0, .997); f = self.hd + (-2 + 74 * (1 - u ** 2.2) ** .4545) * self.sd; w = np.clip((y - self.hy(124.5)) / (36 * self.sy), 0, 1) ** 1.2; return d * (1 - w) + np.minimum(f, d) * w
        return self.sheet('hair_front', C, dep, mat, t=t, rim=rim, grid=grid, rnd=rnd, line=line, dense=dense)

    def hair_fin(self, v='S', half=8.0, at=0.0, eps=.5, rnd=8.0, grid=11.0, sub=None, keep=-1.5, line=.45, dense=1.5, low=None):
        """外轮廓上翘出去的尖：S = 从侧面看到的（放在正中间那个面上），F = 从正面看到的（放在左右那个面上）；只留头发外形以外的，两面都有，像一撮一撮的头发"""
        E = self.E; S_ = v == 'S'; C = self.hh.contour(v, eps, sub=sub); self._dump('fin' + v, v, C); V2, F, dist, bd = self._cut(C, rnd, grid); n = len(V2); e = np.clip(dist(V2) / rnd, 0, 1); h = np.maximum(np.sqrt(1 - (1 - e) ** 2) * half, 1.2)
        tt = np.clip((E['mid'] - V2[:, 1]) / (E['mid'] - E['crown']), 0, .999); k = (1 - tt ** 2.25) ** (1 / 2.25); u = V2[:, 0] - self.cx
        if S_: q = u - self.hd; r = np.where(q > 0, E['f'], E['b'] * np.interp(V2[:, 1], [E['mid'], self.hy(185), self.hy(215), self.chin + 30], [1, .98, .80, .70])) * k; ins = np.abs(q) < r - keep
        else: ins = np.abs(u) < E['hw'] * k - keep
        ins |= V2[:, 1] > (low or (E['mid'] + 45 if S_ else self.eye - 6)); F = [f for f in F if not (ins[f[0]] and ins[f[1]] and ins[f[2]])]; bd = [(i, j) for i, j in bd if not (ins[i] and ins[j])]; us = sorted({i for f in F for i in f}); mp0 = {a: i for i, a in enumerate(us)}
        F = [tuple(mp0[i] for i in f) for f in F]; bd = [(mp0[i], mp0[j]) for i, j in bd if i in mp0 and j in mp0]; V2 = V2[us]; h = h[us]; n = len(V2); mk = lambda s: np.stack([self.cx + at + s * h, V2[:, 0] - self.cx, V2[:, 1]], 1) if S_ else np.stack([V2[:, 0], self.hd + at + s * h, V2[:, 1]], 1)
        bi = sorted({i for q in bd for i in q}); mp = {a: 2 * n + j for j, a in enumerate(bi)}; V3 = np.vstack([mk(1), mk(-1), mk(-1)[bi]]); G = A0([tuple(f) for f in F] + [q for i, j in bd for q in ((j, i, mp[i]), (j, mp[i], mp[j]))] + [(a + n, c_ + n, b + n) for a, b, c_ in F], int)
        weld = np.arange(len(V3)); weld[[mp[i] for i in bi]] = [i + n for i in bi]; tq = self._outs(V2, bd); x0, y0 = V2.min(0); x1, y1 = V2.max(0); fl = np.stack([V3[:, 1] + self.cx if S_ else V3[:, 0], V3[:, 2]], 1) - [x0, y0]; fl[n:2 * n, 0] = -fl[n:2 * n, 0] - 24
        for i in bi: fl[mp[i]] = fl[i] + tq[i] * 2.4
        V = self.R.P(V3); c = np.cross(V[G[:len(F), 1]] - V[G[:len(F), 0]], V[G[:len(F), 2]] - V[G[:len(F), 0]]).sum(0); ok = c[0] > 0 if S_ else c[1] < 0; G = G if ok else G[:, ::-1]
        return self.add(self._part('hair_fin' + v, V3, G, fl, np.stack([(V3[:, 2] - y0) / max(y1 - y0, 1), fl[:, 0] / max(x1 - x0, 1) % 1], 1), self.hair_view(v), line, dense, weld), 'head')

    def outside(self, off=1.0):
        """头发大外形以外的（尖另外做成立体的）"""
        E = self.E; h = E['hw'] + off; o = self.above(off)
        for s in (1, -1): o.append([(self.cx + s * h, E['mid'] - 1), (self.cx + s * (h + 90), E['mid'] - 1), (self.cx + s * (h + 90), E['mid'] + 400), (self.cx + s * h, E['mid'] + 400)])
        return o

    def on_egg(self, a, y, off=0.0):
        """头发外形上、绕头 a 弧度（0 = 正前、π = 正后、正数 = 画面右边）、高 y 的那一点，再往外 off"""
        E = self.E; k = (1 - float(np.clip((E['mid'] - y) / (E['mid'] - E['crown']), 0, .999)) ** 2.25) ** (1 / 2.25); s, c = math.sin(a), math.cos(a); e = 2 / 2.3; r = (E['f'] if c > 0 else E['b'] * float(np.interp(y, [E['mid'], self.hy(185), self.hy(215), self.chin + 30], [1, .98, .80, .70])))
        return A0([self.cx + (E['hw'] * k + off) * np.sign(s) * abs(s) ** e, self.hd + (r * k + off) * np.sign(c) * abs(c) ** e, y])

    def hair_tips(self, mat, y1=None, r=10.0, line=.45, seed=3, th=.42, L=58.0, w=2.0, n=6, only=None, dup=((36, .9), (-34, .85)), dupS=((26, .9), (-24, .9)), skip=None, front=True, extra=(), swirl=9.0, out=1.25):
        """头发外轮廓上的一撮一撮：尖的位置照正面图、侧面图量，做成一绺从头顶那边贴着头走下来、末端翘出去的；绕着头再补几绺。extra：另外加的 [(角度, 尖的 y, 翘出去多少, 宽)…]"""
        E, g = self.E, np.random.default_rng(seed); y1 = y1 or self.eye - 2; T = {v: self.art.tips(v, y1, self.cx, r) for v in 'FS' if self.art.has(v)}; cnt = 0; used = []; rd = math.radians; pt = lambda q: (.72 + .28 * math.sin(min(q / .28, 1) * math.pi / 2)) * max(1 - max(0, (q - .22) / .78) ** 1.15, .02); mF = getattr(self, '_mF', None)

        def put(a, yb, yt, o, wd, k=1.0):
            nonlocal cnt; j = g.random(); yt = yt + 6 * (j - .5) * (k < 1); yb = min(yb + 6 * (j - .5) * (k < 1), yt - 2); sw = rd(swirl) * (1 if a > 0 else -1); LL = L * (.85 + .3 * j); P = [self.on_egg(a - sw, max(yb - LL, E['crown'] + 5), -2.5), self.on_egg(a - sw * .4, yb - LL * .42, 2.0), self.on_egg(a, yb, 2.5), self.on_egg(a, yt, o * k * out)]
            wd = float(np.clip(wd * w, 20, 34)) * (.9 + .2 * j); self.lock(mat, P, wd, max(wd * th, 6), out=(math.sin(a), math.cos(a), 0), n=n, line=line, name='tip', prof=pt); cnt += 1
        top = lambda q: q[0][1] < E['crown'] + 12 and q[0][1] < q[1][1]
        for q in T['F']:
            t, b, m, wd = q
            if only: continue
            if skip and skip('F', *t): continue
            if top(q):                                                            # 头顶翘起来的：侧面图里同一个高度的尖给出前后
                z = min([p for p in T.get('S', []) if top(p)], key=lambda p: abs(p[0][1] - t[1]), default=None); z = z if z is not None and abs(z[0][1] - t[1]) < 5 else None
                if z is not None: used.append(tuple(z[0]))
                d = lambda i: z[i][0] - self.cx if z is not None else self.hd; P = [A0([p[0], d(i), p[1]]) for i, p in ((1, b), (0, t))]; u = P[1] - P[0]; P = [P[0] - u / max(np.linalg.norm(u), 1) * 10 + A0([0, 0, 14.]), P[0] + A0([0, 0, 2.]), P[1]]
                self.lock(mat, P, float(np.clip(wd * 2.0, 18, 32)), 12, out=(0, 1, 0), n=n, line=line, name='tip', prof=pt); cnt += 1; continue
            s = 1 if t[0] > self.cx else -1; o = abs(t[0] - self.cx) - abs(self.on_egg(math.pi / 2, t[1])[0] - self.cx); put(s * rd(90), b[1], t[1], o, wd)
            for k, f in dup: put(s * rd(90 + k + 6 * (g.random() - .5)), b[1], t[1], o, wd, f)
        for q in T.get('S', []):
            t, b, m, wd = q
            if (skip and skip('S', *t)) or tuple(t) in used or (only and not top(q)): continue
            if top(q): x_ = min([p for p in T['F'] if top(p)], key=lambda p: abs(p[0][1] - t[1]), default=None); hit = only and x_ is not None and abs(x_[0][1] - t[1]) < 3; x_ = x_[0][0] if x_ is not None and abs(x_[0][1] - t[1]) < 6 else self.cx; P = [A0([x_, p[0] - self.cx, p[1]]) for p in (b, t)]; u = P[1] - P[0]; P = [P[0] - u / max(np.linalg.norm(u), 1) * 10 + A0([0, 0, 14.]), P[0] + A0([0, 0, 2.]), P[1]]; self.lock(mat, P, float(np.clip(wd * 2.0, 18, 32)), 12, out=(1, 0, 0), n=n, line=line, name='tip', prof=pt) if not hit else None; cnt += 1; continue
            z = t[0] - self.cx - self.hd; c0 = 0.0 if z > 0 else math.pi; o = abs(z) - abs(self.on_egg(c0, t[1])[1] - self.hd)
            if z > 0 and not front: continue
            for k, f in (((14, 1.0), (-18, .95)) if z > 0 else ((5, 1.0),) + tuple(dupS)):
                a = rd(k) if z > 0 else math.pi + rd(k); a = a - 2 * math.pi if a > math.pi else a
                if z > 0 and mF is not None:                                       # 前面的：下面得是头发，不盖在额头上
                    x = self.on_egg(a, t[1])[0]
                    if mF[int(min(t[1] + 2, mF.shape[0] - 1)), int(x)] < .5: continue
                put(a, b[1], t[1], o, wd, f)
        for a, yt, o, wd in extra: put(rd(a), yt - 12, yt, o, wd, .99)
        print('TIPS', {k: [(int(q[0][0] - self.cx), int(q[0][1])) for q in v] for k, v in T.items()}, cnt)

    def hair_layer(self, mat, view, seed=None, box=None, k2=.80, tol=.14, off=None, t=5.0, eps=1.2, sub=None, d1=.62, top=None, line=.45, grid=15.0, name=None, close=3.0, rim=9.0, full=True, sm=1.8):
        """侧面 / 背面上面那一层头发（下沿一撮一撮的），照原画里浅色那一块的轮廓剪，压在下面深色那层上"""
        E = self.E; cx = self.cx; S_ = view == 'S'; off = off if off is not None else 4.5 if S_ else 8.0; top = top if top is not None else (.16 if S_ else .42); y0 = E['crown'] + (E['mid'] - E['crown']) * top; seed = seed or (cx, E['crown'] + (E['mid'] - E['crown']) * .7)
        x0, x1 = (cx + self.hd - E['b'] * .96 - (60 if full else 0), cx + self.hd + E['f'] * d1) if S_ else (cx - E['hw'] * .90, cx + E['hw'] * .90); box = box or (x0, y0, x1, self.eye + 70)
        m = self.art.mask(view, self.art.pick(*self.hair_at), seed, box, sub=sub, tol=tol, kmin=k2, close=close, open_=1.2, sm=sm, rim=self.eye - 8 if S_ else None, no=[self.art.pick(cx + 12, self.eye + 26)]); C = A_.contour(m, eps); name = name or ('side' if S_ else 'back3'); self._dump(name, view, C)
        cutedge = lambda u, y: (y < y0 + 5) | (u < x0 + 4) | (u > x1 - 4) | ((u > x1 - 26) if S_ else (np.abs(u - cx) > E['hw'] * .78))
        if S_:
            we = lambda d, y: (lambda a, w: a * (1 - w) + np.minimum(a, self.hw_ear + 5) * w)(self.egg_side(d, y, off), smoothstep(self.eye - 16, self.eye + 2, y)); return self.sheet(name, C, lambda u, y: we(u - cx, y), mat, t=t, rnd=5, grid=grid, rim=rim, line=line, dense=1.5, side=True, noline=cutedge)
        return self.sheet(name, C, lambda x, y: self.egg_at(x, y, back=True, off=off), mat, t=t, rnd=5, grid=grid, rim=rim, line=line, dense=1.5, back=True, noline=cutedge)

    def above(self, off=0.0):
        """头顶外形以上的不要（高马尾、丸子头和头顶连成一片的时候用）"""
        E = self.E; x = np.linspace(-E['hw'] - off, E['hw'] + off, 41); k = 1 - np.clip(np.abs(x) / (E['hw'] + off), 0, 1) ** 2.25; y = E['mid'] - (E['mid'] - E['crown'] + off) * k ** (1 / 2.25)
        return [[(self.cx + a, b) for a, b in zip(x, y)] + [(self.cx + x[-1] + 80, E['mid']), (self.cx + x[-1] + 80, 0), (self.cx + x[0] - 80, 0), (self.cx + x[0] - 80, E['mid'])]]
    def vcut(self, x0, y0, xt, yt, x1, y1):
        """两鬓的头发剪成尖：里边 (x0, y0) → 尖 (xt, yt) → 外边 (x1, y1) 下面的不要（x 是离中线）；给 hair_front 的 sub 用"""
        q = [(x0, y0), (xt, yt), (x1, y1), (x1 + 40, y1), (x1 + 40, yt + 70), (x0 - 8, yt + 70), (x0 - 8, y0)]; return [[(self.cx + s * x, y) for x, y in q] for s in (1, -1)]
    def hair_front(self, mat, seed, box, sub=None, add=None, eps=1.8, t=7.0, rim=12.0, off=0.0, tol=.085, shoulder=8.0, view='F', name='hair_front', grid=13.0, rnd=6.0, base=None, close=3.2, kmax=1.42, line=.5, hug=1.0, open_=2.8, dense=1.6, tipy=None):
        """前面的头发（刘海、垂在脸两边的）：照原画里头发颜色那一块的轮廓剪。seed 头发里的一点；box 只看这一块 (x0, y0, x1, y1)；sub / add 多边形去掉 / 加上"""
        if view == 'F' and getattr(self, '_eyes', None): sub = list(sub or ()) + self._eyes
        m = self.art.mask(view, base if base is not None else self.art.pick(*self.hair_at), seed, box, sub=sub, add=add, tol=tol, close=close, kmax=kmax, open_=open_, rim=tipy, no=[self.art.pick(self.cx + 12, self.eye + 26)] if view == 'F' else None); C = A_.contour(m, eps)
        if view == 'F' and getattr(self, 'fh', None):
            from . import facehd as H
            h4, o4, k4 = H.fringe(self, seed, box, sub=[p for p in sub if not any(p is e for e in self._eyes)], add=add, low=m); C = A_.contour(h4, eps * 2.0) / k4 + A0(o4) + .5
        self._dump(name, view, C)
        if view == 'F': self._mF = m

        def dep(x, y):
            d = self.egg_at(x, y, off=off)
            if hug:                                                              # 往下越靠近脸（眼睛以下完全贴着脸的弧）
                u = np.clip(np.abs(x - self.cx) / (49 * self.sx * hug), 0, .985); f = self.hd + (14 + 58 * (1 - u ** 2.2) ** .4545) * self.sd; w = np.clip((y - self.hy(124.5)) / (36 * self.sy), 0, 1) ** 1.2
                d = d * (1 - w) + np.minimum(f, d) * w
            if getattr(self, 'T', None) is not None and shoulder is not None:
                g = np.where(y > self.T[0][0] - 6, self.at(x, y) + shoulder + 6, -999); w = smoothstep(self.T[0][0] - 10, self.T[0][0] + 22, y); d = d * (1 - w) + np.maximum(d, g) * w
            return d
        return self.sheet(name, C, dep, mat, t=t, rim=rim, grid=grid, rnd=rnd, line=line, dense=dense)

    def hair_back(self, mat, nape, n=17, off=0.0, over=12, name='hair_back', line=.5, sides=None, zig=0.0, tuck=5.0, backs=None):
        """后脑勺一整片（从头顶到发际）。nape：[(角度, y)…] 下沿，角度 90 = 正侧面（耳朵）、180 = 正后面；over：往前多包几度"""
        E = self.E; yb = lambda a: float(np.interp(180 - abs(180 - a), [p[0] for p in nape], [p[1] for p in nape])); m, cr = E['mid'], E['crown']; L = (m - cr) * 1.35; e = 2 / 2.2; rr = []
        for t in (.06, .18, .32, .46, .60, .74, .88, 1.0):
            ring = []
            for a in np.linspace(90 - over, 270 + over, n):
                o2 = off - 6 * (1 - smoothstep(90 - over, 112, min(a, 360 - a)))
                s = t * (L + max(yb(a) - m, 2))                                  # 先沿圆顶下来，再直着往下
                if s < L: q = s / L * math.pi / 2; y = m - (m - cr) * math.cos(q) ** (2 / 2.25); k = math.sin(q) ** (2 / 2.25)
                else: y = m + s - L; k = 1.0
                g = np.interp(y, [m, self.hy(185), self.hy(215), self.chin + 30], [1, .98, .80, .70]) if backs is None else float(np.interp(y, [q[0] for q in backs], [q[1] for q in backs])); sn, c = math.sin(math.radians(a)), math.cos(math.radians(a))
                kw = k if sides is None else k * float(np.interp(y, [q[0] for q in sides], [q[1] for q in sides]))
                ring.append((self.cx + (E['hw'] + o2) * kw * np.sign(sn) * abs(sn) ** e, self.hd + ((E['f'] if c > 0 else E['b'] * g) + o2) * k * np.sign(c) * abs(c) ** e, y))
            rr.append(A0(ring))
        if zig:                                                                  # 下沿一个一个尖：往下、往里收
            q = rr[-1]; k = A0([(i % 2) * (1 if 1 < i < n - 2 else .5) for i in range(n)]); c_ = A0([self.cx, self.hd, 0.]); v = (q - c_) * A0([1, 1, 0]); v /= np.linalg.norm(v, axis=1, keepdims=True)
            rr[-1] = q + A0([0, 0, 1.]) * (k * zig)[:, None] - v * (k * tuck)[:, None]
        return self.add(self.R.loft(name, rr, mat, closed=False, out=(0, -1, 0), line=line, dense=1.45), 'head')

    def _dump(self, name, view, C, many=False):
        """调试：描出来的轮廓存一份（环境变量 ECHO_POLY = 目录）"""
        import json, os
        d = os.environ.get('ECHO_POLY')
        if d: open(f'{d}/{self.id}_{name}.json', 'w').write(json.dumps(dict(view=view, side=0, C=[[[round(float(x), 1), round(float(y), 1)] for x, y in q] for q in C] if many else [[round(float(x), 1), round(float(y), 1)] for x, y in C])))
    def lock(self, mat, pts, w, th=8, out=(0, 1, 0), n=6, both=False, mode='head', line=.42, name='lock', **kw):
        """一绺头发（原画坐标 (x, d, y) 的路径，从根到尖）"""
        return self.add(self.R.lock(name, pts, w, th, mat, out=out, n=n, dense=.9, line=line, **kw), mode, both=both)

    # ---------- 现成的小件 ----------
    def panel(self, mat, rows, off=4.0, back=False, n=9, mode='torso', line=.5, name='panel', th=5.0, dense=1.0, dip=0.0):
        """贴在上衣外面的一片（背带裤的胸片、围裙、背心的一边）：rows [(y, 半宽)…] 或 [(y, x0, x1)…]；off 离上衣多远；dip 上沿中间低多少"""
        rr = []; s = -1 if back else 1
        for i, q in enumerate(rows):
            y = q[0]; a, b = (self.cx - q[1], self.cx + q[1]) if len(q) == 2 else q[1:]; X = np.linspace(a, b, n); t = (X - a) / (b - a) * 2 - 1
            yy = y + (dip * (1 - t ** 2) if i == 0 else 0); o = np.stack([X, A0([float(self.at(x, y, back=back)) for x in X]) + s * off, np.full(n, y) + yy - y], 1)
            rr.append(np.vstack([o, o[-1] - [.5, s * th, 0], o[0] - [-.5, s * th, 0]]))
        return self.add(self.R.loft(name, rr, mat, cap0=True, cap1=True, line=line, dense=dense), mode)

    def sweep(self, name, ST, mat, n=17, mode='chest', line=.5, open=False):
        """领子、帽兜：一半的截面（从前面到后中线，每个截面同样多的点 (x, d, y)），另一半翻过去，圆滑地连起来"""
        st = np.asarray(ST, float); full = np.concatenate([st, np.stack([np.stack([2 * self.cx - s[:, 0], s[:, 1], s[:, 2]], 1) for s in st[:-1][::-1]])])
        return self.add(self.R.loft(name, list(np.stack([arcpath(full[:, k], n) for k in range(st.shape[1])], 1)), mat, cap0=True, cap1=True, line=line), mode)

    def collar(self, mat, top, front, tip, r=(25, 30), d0=-6.0, fall=20.0, wide=12.0, inner=None, th=3.0, name='collar', n=17, line=.5, edge=None, front_d=None):
        """翻领：top 后面最高处 y；front (x, y) 前面开口处领子上沿；tip (x, y) 领尖；r 脖子那一圈 (左右, 前后)；fall / wide 后面翻下来多长、多宽；inner 里面的颜色；edge (颜色, 粗) 领边一道线"""
        cx = self.cx; fx, fy = front; a0 = math.degrees(math.asin(min(abs(fx - cx) / r[0], .98))); ST = []
        for t in (0, .22, .45, .70, 1):
            a = math.radians(a0 + (180 - a0) * t); w = min(t / .45, 1); x, d = cx + r[0] * math.sin(a), d0 + r[1] * math.cos(a); y = fy + (top - fy) * (1 - (1 - min(t / .55, 1)) ** 1.6)
            if t == 0: x = fx
            ox, od = math.sin(a), math.cos(a); k = wide * (.6 + .4 * w); tx, ty = x + ox * k, y + fall * (1 + .1 * (1 - w)); td = d + od * k - (3 if t > .5 else 0)
            if t < .30: q = 1 - t / .30; tx, ty = tx + (tip[0] - tx) * q, ty + (tip[1] - ty) * q
            if getattr(self, 'T', None): b = a > math.pi / 2; e = float(self.at(tx, max(ty, self.T[0][0]), back=b)); td = max(td, e + 4) if not b else min(td, e - 4)
            ST.append([(x - ox * 1.5, d - od * 1.5, y + 12), (x - ox * .5, d - od * .5, y), (x + ox * th, d + od * th, y - 1.5), (x + ox * th * 2 + (tx - x) * .35, d + (td - d) * .5 + od * 2, y + (ty - y) * .40), (tx, td + (1 if a < 1.57 else -1), ty), (tx - ox * 2, td - od * th, ty - 1), (x + (tx - x) * .4, d + (td - d) * .4, y + 12)])
        L = []
        if inner is not None:
            ic = rgb(inner) if isinstance(inner, str) else inner
            L.append(lambda ctx, cur: cur * (1 - (m := (ctx.uv[:, 1] < .22)[:, None] * 1.0)) + ic * m)
        if edge: ec = rgb(edge[0]); w_ = edge[1]; L.append(lambda ctx, cur: cur * (1 - (m := ((ctx.uv[:, 1] > .60 - w_) & (ctx.uv[:, 1] < .68))[:, None] * 1.0)) + ec * m)
        mat.layers += L; return self.sweep(name, ST, mat, n=n, line=line)

    def stand(self, mat, rows, name='stand', inner=None, n=18, gap=0.0, th=3.0, line=.5, d0=-6.0, tilt=0.0, mode='chest'):
        """立着的一圈（立领、高领、头盔圈）：rows [(y, 半宽, 半深)…] 从下到上；gap 前面开多宽；tilt 前面比后面低多少"""
        cx = self.cx; A = np.linspace(0, 360, n, endpoint=False) if not gap else np.linspace(math.degrees(math.asin(gap / rows[-1][1])), 360 - math.degrees(math.asin(gap / rows[-1][1])), n)
        ring = lambda y, a, b: ell(cx, d0, y, a, b, 0, 2, angs=A) + np.stack([0 * A, 0 * A, tilt * (np.cos(np.radians(A)) * .5 + .5)], 1)
        rr = [ring(*q) for q in rows] + [ring(y + .5, a - th, b - th) for y, a, b in rows[:0:-1]] + [ring(rows[0][0] - 2, rows[0][1] - th, rows[0][2] - th)]
        if inner is not None: ic, m_ = rgb(inner), (len(rows) - .5) / (len(rr) - 1); mat.layers.append(lambda ctx, cur: cur * (1 - (m := (ctx.uv[:, 0] > m_)[:, None] * 1.0)) + ic * m)
        return self.add(self.R.loft(name, rr, mat, closed=not gap, out=(0, 0, -1) if gap else None, line=line), mode)

    def yoke(self, y1, r=20, chest=50):
        """脖子和胸口的皮肤（换装的身子没有头：脖子留一截，插进头那边的脖子里）"""
        c, n = self.cx, self.nb; rr = [ell(c, -7, y, a, b, 14) for y, a, b in ((n - 34, r, r * 1.18), (n - 10, r, r * 1.18), (n + 2, r * 1.32, r * 1.42))]
        for y in np.linspace(n + 14, y1, 3): k = (y - n) / (y1 - n); rr.append(ell(c, 0, y, chest * (.75 + .35 * k), max(float(self.at(c, y)) - 15, 20), 14))
        self.add(self.R.loft('yoke', rr, Skin(self.SK, self.R.band('y', 0, self.chin + 13, self.SKD, soft=1.0, wave=lambda x, d, y: ((x - c) / 22) ** 2 * 7), shade=.2), line=.4), 'chest')

    def flatcollar(self, name, mat, ST, t=5.0, n=17, line=.5, mode='chest', fill=None, fuzz=0.0, rnd=0.0):
        """平贴着肩膀的领子（水手领、西装领、睡衣领）：ST 从前面到后中线，每站（里沿 (x, d, y), 外沿 (x, d, y)），d 写 None = 贴着上衣的面。绕着截面 v：里沿 .21、外沿 .60"""
        q = []
        for a, b in ST:
            g = lambda p: A0([p[0], (float(self.at(p[0], max(p[2], self.T[0][0] + 4))) + 2.5) if p[1] is None else p[1], p[2]], float); i, o = g(a), g(b); m = i * .45 + o * .55
            if a[1] is None or b[1] is None: m[1] = max(m[1], float(self.at(m[0], max(m[2], self.T[0][0] + 4))) + 2.5)
            N = lambda p: (lambda s: A0([0, s, -math.sqrt(max(1 - s * s, 0)) - .12]))(float(np.clip(p[1] / 26, -1, 1)))
            q.append([i - N(i) * 5 + A0([0, 0, 6]), i + N(i) * t * .5, m + N(m) * t, o + N(o) * t * .8] + ([o + unit((o - m)[None])[0] * rnd + N(o) * t * .30] if rnd else []) + [o - N(o) * 2.5, m - N(m) * 5])
        p = self.sweep(name, q, mat, n=n, mode=mode, line=line)
        if fuzz: self._fuzz(p, fuzz)
        if fill is not False: self.neckhole([a[1] for a in q], fill or tuple(np.clip(rgb(mat.base if getattr(mat, 'base', None) is not None else '#555') * A0([.90, .87, .83]), 0, 1)), mode)
        return p

    def _fuzz(self, p, k, seed=1, y0=None):
        """毛边：沿法线一鼓一鼓的（羊羔毛的领子、袖口）"""
        x, d, y = self.R.art(np.asarray(p.v)); n = np.asarray(p.n); s = np.sin(x * .52 + seed) * np.sin(d * .47 + 1.7 * seed) + np.sin(y * .55 + x * .21 + 2 * seed) * .8; p.v = np.asarray(p.v) + n * (s * k / self.R.S)[:, None]

    def neckhole(self, ST, col, mode='chest', name='neckhole'):
        """领子和脖子之间的空当补上（里子的颜色，不描边），不然从正面看到的是领子背面的黑描边。ST：右边里沿从前到后的点"""
        C = resample(catmull(A0(ST, float), 60), 11); C = C[C[:, 1] < max(C[:, 1].max() - 4, 4)] if (C[:, 1] < 30).sum() > 3 else C
        if len(C) < 4: return
        o = C + A0([0, 0, 7]); k = np.linspace(.35, .30, len(C))[:, None]; i = A0([self.cx, -8, 0]) + (o - A0([self.cx, -8, 0])) * np.concatenate([k, k, np.ones_like(k)], 1) + A0([0, 0, 5]); f = lambda q: np.vstack([q, (q[-2::-1] * A0([-1, 1, 1]) + A0([2 * self.cx, 0, 0]))])
        self.add(self.R.loft(name, [f(i), f(o)], Skin(col, shade=0), closed=False, out=(0, 0, -1), line=0, dense=.6), mode)

    def belt(self, mat, y0, y1, w, f, b, t=5.0, n=24, name='belt', mode='hips', sq=2.4, tilt=0.0, arc=None):
        """一整圈皮带；w / f / b 一个数或 (上, 下)"""
        g = lambda v, k: v if np.isscalar(v) else v[k]
        def q(k, y, o):
            e = ell(self.cx, 0, y, g(w, k) + o, g(f, k) + o, n, sq, rdb=g(b, k) + o, **({} if arc is None else dict(angs=np.linspace(arc[0], arc[1], n)))); e[:, 2] -= (e[:, 0] - self.cx) * tilt; return e
        return self.add(self.R.loft(name, [q(0, y0, -2), q(0, y0, t), q(1, y1, t), q(1, y1 + .5, -2)], mat, closed=arc is None, out=None if arc is None else (0, 1, 0), line=.5), mode)

    def neckband(self, mat, y0, dip, h=9, off=1.0, name='neckband'):
        """圆领口的一圈边（上衣 top(y0, dip) 的上沿）"""
        q = lambda y, o, k=0: self.ring(y, o, 24, dip=dip + k); return self.add(self.R.loft(name, [q(y0 + h, off, 1), q(y0 + h - 1, off + 1.6, 1), q(y0 + 1, off, 0), q(y0 - 1, off - 3), q(y0 + 5, off - 7)], mat, line=.45), 'torso')

    def gauntlet(self, mat, r0, r1, a=-30, b=12, flare=0.0, name='gauntlet'):
        """长手套的口：手腕往上 a、往下 b 像素，上口半径 r0、手腕处 r1"""
        q = lambda r, s: self.arm_ring(1, r, r, r, r, 12, s); return self.add(self.R.loft(name, [q(r0 - 5, a + 4), q(r0 - .5, a), q(r0 + flare, a + 3), q((r0 + r1) / 2, (a + b) / 2), q(r1, b), q(r1 - 4, b + 1)], mat, line=.5), 'hand', both=True)

    def tail(self, name, mat, seed, box, rows, sub=None, base=None, tol=.14, eps=1.6, rnd=22, grid=13, view='B', mode='head', edge=3.0, line=.45, add=None, close=2.4):
        """马尾、披着的长发：照背面图的轮廓做一个两面鼓的垫子；rows [(y, 后 d, 前 d)…] 照侧面图写"""
        m = self.art.mask(view, base if base is not None else self.art.pick(*seed, view), seed, box, sub=sub, add=add, tol=tol, close=close); C = A_.contour(m, eps); self._dump(name, view, C)
        if view == 'B': C = [(2 * self.cx - x, y) for x, y in C][::-1]
        ys, a, b = (A0([r[k] for r in rows], float) for k in range(3))
        return self.pillow(name, C, lambda x, y: (np.interp(y, ys, a) + np.interp(y, ys, b)) / 2, lambda x, y: np.maximum((np.interp(y, ys, b) - np.interp(y, ys, a)) / 2, 3), mat, rnd=rnd, grid=grid, mode=mode, edge=edge, line=line, dense=1.25)

    def hairtie(self, o, ax, r, mat, w=6, name='hairtie'):
        """扎头发的圈：o 中心 (x, d, y)、ax 朝哪边穿过去、r 半径"""
        ax = A0(ax, float); ax /= np.linalg.norm(ax); e1 = A0([1, .2, 0.]); e1 -= ax * (e1 @ ax); e1 /= np.linalg.norm(e1); e2 = np.cross(ax, e1); t = np.linspace(0, 2 * math.pi, 10, endpoint=False); o = A0(o, float)
        q = lambda s, k: o + ax * s + np.outer(np.cos(t) * k, e1) + np.outer(np.sin(t) * k, e2); return self.add(self.R.loft(name, [q(-w, r * .75), q(-w * .8, r), q(w * .8, r), q(w, r * .75)], mat, line=.4), 'head')

    def arm_band(self, lo, hi, col, soft=.7, alpha=1.0):
        """袖子上的一圈：从肩往下 lo–hi 像素"""
        C = rgb(col); S, E, W = (A0(self.J[k], float) for k in ('shoulder', 'elbow', 'wrist')); L1 = np.linalg.norm(E - S); u1, u2 = (E - S) / L1, (W - E) / np.linalg.norm(W - E)

        def layer(ctx, cur):
            x, d, y = self.R.art(ctx.pos); P = np.stack([self.cx + np.abs(x - self.cx), d, y], 1); a = (P - S) @ u1; q = np.where(a < L1, a, L1 + (P - E) @ u2)
            m = (smoothstep(lo - soft, lo + soft, q) * (1 - smoothstep(hi - soft, hi + soft, q)) * alpha)[:, None]; return cur * (1 - m) + C * m
        return layer

    def box(self, name, x, y, d, w, h, t, mat, mode='hips', back=False, sq=5, n=12, line=.45, rnd=3.0, yaw=0.0, both=False):
        """贴着身子的小盒子（腰包、扣子、皮带扣）：中间 (x, y)，从 d 往外 t 那么厚；yaw 朝外侧转几度"""
        s = -1 if back else 1; a = math.radians(yaw); e = ell(0, 0, 0, 1, 1, n, sq)
        def q(k, o): u = e[:, 0] * (w - k); v = e[:, 1] * (h - k); return np.stack([x + u * math.cos(a) + o * math.sin(a), d + s * (o * math.cos(a) - u * math.sin(a)), y - v], 1)
        return self.add(self.R.loft(name, [q(0, 0), q(0, t - rnd * .5), q(rnd, t)], mat, cap1=True, cap0=False, line=line), mode, both=both)

    def dots(self, view, pts, r, col, rim=None, both=False):
        """几个圆点（扣子、铆钉）画在皮上"""
        a = np.linspace(0, 2 * math.pi, 9)[:-1]; o = []
        for x, y in pts:
            c = [(x + r * math.cos(t), y + r * math.sin(t)) for t in a]
            if rim: o.append(self.R.area(view, [(x + (r + 1.3) * math.cos(t), y + (r + 1.3) * math.sin(t)) for t in a], rim, both=both))
            o.append(self.R.area(view, c, col, both=both))
        return o

    def scatter(self, shapes, box, gap, views='FB', seed=1, size=(6, 9), avoid=None, nmin=.45, inside=None):
        """花纹撒在衣服上（星星、小花、云）：shapes [(单位多边形 或 [(多边形, 颜色)…], 颜色)…]；gap 两个之间至少多远"""
        g = np.random.default_rng(seed); L = []
        for v in views:
            P = []; x0, y0, x1, y1 = box if v != 'S' else (self.cx - 60, box[1], self.cx + 60, box[3])
            for _ in range(3000):
                p = A0([g.uniform(x0, x1), g.uniform(y0, y1)])
                if avoid and any(a <= p[0] <= c and b <= p[1] <= d for a, b, c, d in avoid): continue
                if all((p - q) @ (p - q) > gap * gap for q in P): P.append(p)
            for k, p in enumerate(P):
                sh = shapes[int(g.integers(len(shapes)))]; r = g.uniform(*size); a = g.uniform(0, 6.28) if len(sh) < 3 or sh[2] else 0.0; c, s = math.cos(a), math.sin(a)
                for poly, col in (sh[0] if isinstance(sh[0], list) and isinstance(sh[0][0], tuple) and isinstance(sh[0][0][1], str) else [(sh[0], sh[1])]):
                    q = A0(poly, float) * r; L.append(self.R.area(v, np.stack([p[0] + q[:, 0] * c - q[:, 1] * s, p[1] + q[:, 0] * s + q[:, 1] * c], 1), col, smooth=len(q) > 11, nmin=nmin, soft=.5))
        return L

    def done(self): return self.P
