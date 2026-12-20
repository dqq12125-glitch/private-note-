# 回声岛 · 现成的装备：背包、系带靴的画法……（第一次给谁搭的写在说明里，别人拿来换颜色和大小）
import math
import numpy as np
from .base import Skin, rgb, smoothstep
from .figure import Ref, ell, arcpath, resample

A0 = np.asarray


def mir(p, name=None):
    q = p.mirrored(name or p.name + '_r')
    if getattr(p, '_flat', None) is not None: q._flat = p._flat * np.array([-1, 1])
    return q


class RefT(Ref):
    """换了位置和大小的尺子：装备还按原来那个人的像素写，放到别人身上时
    x = cx + (x0 − 512)·kx，d = d1 + d0·kd，y = y1 + (y0 − yref)·ky"""
    def __init__(self, R, kx=1.0, kd=1.0, ky=1.0, d1=0.0, yref=0.0, y1=0.0):
        self.b, self.kx, self.kd, self.ky, self.d1, self.yref, self.y1 = R, kx, kd, ky, d1, yref, y1
        self.cx, self.side, self.S, self.foot, self.top = 512, 545, R.S, R.foot, R.top

    def P(self, q):
        q = np.asarray(q, float)
        return self.b.P(np.stack([self.b.cx + (q[..., 0] - 512) * self.kx, self.d1 + q[..., 1] * self.kd, self.y1 + (q[..., 2] - self.yref) * self.ky], -1))

    def art(self, pos):
        x, d, y = self.b.art(pos); return (x - self.b.cx) / self.kx + 512, (d - self.d1) / self.kd, (y - self.y1) / self.ky + self.yref


# ---------- 背包 ----------
def backpack(P, R=None, BAG='#dcab61', BAG_D='#b27e45', BAG_L='#ecc584', LEA='#9a6a4a', LEA_D='#6b4532', straps=True):
    """双肩包（照主角男孩的原画搭的）。别人用：R = RefT(c.R, …) 换位置和大小；straps=False 肩带自己另做"""
    R = R or P.body.R
    def bx(y, rx, d0, d1, n=16, sq=4.5): return ell(512, (d0 + d1) / 2, y, rx, abs(d1 - d0) / 2, n, sq)
    body = [bx(272, 56, -78, -118, sq=3), bx(275, 66, -70, -132, sq=3.6), bx(284, 74, -64, -143), bx(360, 87, -63, -158), bx(470, 93, -66, -162), bx(495, 88, -68, -156), bx(508, 76, -72, -146, sq=3.6), bx(512, 60, -80, -134, sq=3)]
    sk = Skin(BAG, R.band('y', 486, 520, BAG_D, soft=1.5, wave=lambda x, d, y: ((x - 512) / 90) ** 2 * 14 - 2), R.area('B', [(425, 400), (440, 400), (440, 500), (424, 480)], BAG_D, both=True, alpha=.7),
              R.line('B', [(440, 290), (430, 370), (424, 440), (428, 490)], LEA_D, 1.3, both=True, taper=.1, alpha=.8), R.line('S', [(404, 300), (394, 400), (392, 480)], LEA_D, 1.4, taper=.1, alpha=.7), R.area('B', [(508, 388), (540, 370), (548, 372), (530, 384)], BAG_D), shade=.5)
    P.add(R.loft('bag', body, sk, cap0=True, cap1=True, dense=.9, line=.55), 'chest')

    def sl(x, y, d, rx, ry, n=12, sq=4.5):
        e = ell(0, 0, 0, rx, ry, n, sq); return np.stack([x + e[:, 0], np.full(n, float(d)), y - e[:, 1]], 1)
    # 翻盖：从包顶翻到后面
    A = np.linspace(-1, 1, 9)

    def fl(y, d, w, dip=0, dd=7, dy=0):
        o = np.stack([512 + A * w, float(d) + np.abs(A) ** 4 * 7, float(y) + dip * (1 - A ** 4)], 1)
        return np.concatenate([o, [[512 + w * .96, d + 7 + dd, y + dy], [512 - w * .96, d + 7 + dd, y + dy]]])      # 外面 9 点 + 里面 2 点，一圈
    top = [fl(271, -84, 62, dd=0, dy=8), fl(269, -108, 66, dd=0, dy=9), fl(274, -138, 70, dd=5, dy=8), fl(288, -154, 73, dy=3), fl(320, -162, 76), fl(352, -167, 78, 4), fl(364, -168.5, 76, 5)]
    sk = Skin(BAG_L, R.line('B', [(436, 300), (436, 344), (444, 358), (512, 364), (580, 358), (588, 344), (588, 300)], LEA_D, 1.2, taper=.05, alpha=.75), R.area('B', [(432, 350), (470, 360), (512, 362), (554, 360), (594, 350), (594, 375), (432, 375)], BAG_D, alpha=.8), R.area('B', [(492, 344), (512, 334), (532, 328), (524, 340), (504, 346)], BAG_D), shade=.45)
    P.add(R.loft('bag_flap', top, sk, cap0=True, cap1=True, line=.45), 'chest')
    # 前兜 + 它的小翻盖、两边的侧兜
    P.add(R.loft('bag_pocket', [sl(512, 452, -158, 71, 46), sl(512, 452, -174, 72, 47), sl(512, 452, -180, 64, 40)], Skin(BAG, R.band('y', 482, 505, BAG_D, soft=1.4), R.line('B', [(446, 440), (446, 486), (456, 493), (568, 493), (578, 486), (578, 440)], LEA_D, 1.2, taper=.05, alpha=.7), shade=.45), cap1=True, line=.45), 'chest')
    P.add(R.loft('bag_pflap', [sl(512, 426, -176, 70, 21), sl(512, 426, -184, 71, 22), sl(512, 426, -186, 66, 18)], Skin(BAG_L, R.line('B', [(446, 412), (446, 436), (454, 443), (570, 443), (578, 436), (578, 412)], LEA_D, 1.2, taper=.05, alpha=.75), shade=.45), cap1=True, line=.45), 'chest')

    def sx(x, y, d, ry, rd, n=10, sq=4):
        e = ell(0, 0, 0, rd, ry, n, sq); return np.stack([np.full(n, float(x)), d + e[:, 0], y - e[:, 1]], 1)
    s = R.loft('bag_side', [sx(598, 441, -112, 43, 34), sx(616, 441, -112, 42, 33), sx(626, 443, -112, 32, 25)], Skin(BAG, R.band('y', 470, 490, BAG_D, soft=1.4), R.area('S', [(404, 398), (462, 398), (462, 418), (433, 426), (404, 418)], BAG_L), R.line('S', [(402, 416), (432, 426), (464, 416)], LEA_D, 1.5, taper=.1), shade=.45), cap1=True, line=.5); P.add(s, 'chest'); P.add(mir(s), 'chest')

    # 后面四条皮带和扣
    def strap(nm, x, pts, yb, w):
        y1 = pts[-1][1]
        bk = [R.line('B', [(x - 8, yb - 8), (x + 8, yb - 8), (x + 8, yb + 7), (x - 8, yb + 7), (x - 8, yb - 8)], '#d9cfc4', 3.0, taper=0, smooth=False, both=True), R.line('B', [(x - 8, yb + 14), (x + 8, yb + 14)], LEA_D, 2.2, taper=0, both=True), R.line('B', [(x, yb - 8), (x, yb + 6)], '#d9cfc4', 1.8, taper=0, both=True)]
        p = R.ribbon(nm, [(x, d, y) for d, y in pts], w, 4.5, Skin(LEA, *bk, R.band('y', y1 - 3, y1 + 9, LEA_D), shade=.4), out=[(0, -.4, -1), (0, -1, -.2), (0, -1, 0), (0, -1, 0)], n=7, sec=4, dense=1.2, line=.3); P.add(p, 'chest'); P.add(mir(p), 'chest')
    strap('bag_strap', 557, [(-128, 269.5), (-156, 287), (-165, 320), (-170, 352), (-166, 374), (-161.5, 411)], 376, 15); strap('bag_strap2', 557, [(-182, 426), (-190, 430), (-189, 448), (-184, 488)], 460, 13)
    if not straps: return
    # 肩带：从包顶翻过肩膀到胸前，再从腋下绕回去
    pts = [(574, -66, 284), (590, -46, 260), (598, -12, 250.5), (598, 24, 257.5), (594, 50, 281), (596, 65, 322), (601, 68, 362), (607, 67, 392)]
    outs = [(0, -.6, -.8), (.1, -.5, -.9), (.15, 0, -1), (.15, .5, -.9), (.1, .9, -.4), (.2, 1, -.15), (.35, 1, -.1), (.5, 1, 0)]
    sk = Skin(BAG, R.line('F', [(579, 278), (583, 310), (590, 338)], BAG_D, 1.4, both=True, taper=.1), R.line('F', [(596, 270), (599, 306), (603, 338)], BAG_D, 1.4, both=True, taper=.1), R.area('F', [(586, 334), (606, 334), (608, 356), (589, 358)], LEA, both=True, smooth=False),
              R.line('F', [(586, 334), (606, 333)], LEA_D, 1.5, both=True, taper=0), R.line('F', [(588, 358), (609, 355)], LEA_D, 2.4, both=True, taper=0), shade=.4)
    p = R.ribbon('strap', pts, [19, 20, 21, 22, 22, 21, 19, 16], 6, sk, out=outs, n=12, sec=6, round_=.2, line=.5); P.add(p, 'chest'); P.add(mir(p), 'chest')
    pts = [(606, 66, 385), (612, 56, 420), (616, 20, 448), (610, -30, 462), (600, -70, 470)]
    p = R.ribbon('strap_low', pts, [13, 12, 11, 11], 5, Skin(BAG_D, shade=.4), out=[(.4, 1, 0), (.8, .6, 0), (1, 0, 0), (1, -.2, 0), (1, -.4, 0)], n=6, sec=4, line=.45); P.add(p, 'chest'); P.add(mir(p), 'chest')


# ---------- 领巾（主角男孩那条） ----------
def kerchief(c, K='#e5834a', KD='#b45a38', dy=0.0, dx=0.0, dd=0.0, tail=1.0, wide=1.0):
    """绕脖子一圈、前面打个结、垂两片；dy 上下挪、dd 前后挪；tail 垂下来多长、wide 多宽"""
    R, cx = c.R, c.cx; st = [((515, 53, 266), 11), ((528, 52, 262), 17), ((546, 43, 253), 24), ((557, 22, 241), 25), ((555, -4, 231), 23), ((543, -30, 224), 19), ((526, -42, 220), 17), ((512, -46, 219), 16)]
    half = [np.array([cx + p[0] - 512, p[1] + dd * (p[1] > 0), p[2] + dy], float) for p, w in st]; w = [w * wide for p, w in st]; pts = half + [np.array([2 * cx - p[0], p[1], p[2]]) for p in half[:-1][::-1]]; outs = []
    for p in pts: o = p - np.array([cx, -6, 0.]); o[2] = 0; o /= np.linalg.norm(o); outs.append(o * .8 + np.array([0, 0, -.62]))
    L = lambda q, w_: R.line('F', [(cx + x - 512, y + dy) for x, y in q], KD, w_, both=True)
    c.add(R.ribbon('kerchief', pts, w + w[:-1][::-1], 9, c.flat(K, L([(518, 262), (531, 259), (541, 250)], 2.2), L([(519, 268), (532, 268), (545, 261)], 1.8), R.area('F', [(cx + x - 512, y + dy) for x, y in [(519, 269), (535, 271), (550, 261), (556, 252), (560, 262), (545, 278), (520, 278)]], KD, both=True, alpha=.8)), out=outs, n=19, dense=1.1, round_=.8, sec=6, line=.5), 'chest')
    c.add(R.loft('knot', [ell(cx + dx, d + dd, y + dy, a, b, 8) for d, y, a, b in ((55, 257, 5.5, 5), (57, 260, 8.5, 8), (58, 268, 9, 9), (57, 277, 7.5, 7), (55, 281, 4.5, 4))], c.flat(K, L([(515, 260), (516, 270), (515, 279)], 1.6)), cap0=True, cap1=True, line=.5), 'chest')
    for s in (1, -1):
        p = [(cx + s * x, d + dd, 272 + dy + (y - 272) * tail) for x, d, y in ((5, 55, 272), (14, 60, 287), (17.5, 62, 305), (19, 60, 336))]
        c.add(R.ribbon('tail', p, [v * wide for v in (9, 18, 24, 22, 13, .8)], 5, c.flat(K, R.line('F', [(cx + 6, 276 + dy), (cx + 11, 290 + dy), (cx + 14, 306 + dy)], KD, 3, both=True)), n=7, round_=1.0, sec=6, line=.5), 'chest')


# ---------- 棒球帽 / 报童帽（从主角男孩那顶改的） ----------
def cap(c, CAP, CAP_D, K, O, rows, top, th=9, brim=(52, 122, 136), lines=(), btn=None, back=None, a=72, bw=.92):
    """O = (d, y) 帽圈中间；th 帽圈往后低几度；rows [(高, 半宽, 前, 后)…]；top 帽顶高；brim = (帽檐往前多长, 前沿 y, 两边 y)；back 后面的开口 (半宽, 高, 颜色)"""
    R, cx = c.R, c.cx; t_ = math.radians(th); up, fw = np.array([0, -math.sin(t_), -math.cos(t_)]), np.array([0, math.cos(t_), -math.sin(t_)]); O = np.array([cx, O[0], O[1]], float)
    def ring(h, rx, rf, rb, n=24):
        A = np.linspace(0, 2 * math.pi, n, endpoint=False) + math.pi; s, q = np.sin(A), np.cos(A)
        return O + np.outer(rx * s, [1, 0, 0]) + np.outer(np.where(q >= 0, rf, rb) * q, fw) + np.outer(np.full(n, h), up)
    r0 = rows[0]; y1 = O[2] - top; ym = O[2] - top * .62; w = max(r[1] for r in rows)
    L = [R.line(v, [(cx, y1 + 4), (cx, y1 + top * .28), (cx, y1 + top * (.5 if v == 'F' else .55))], K, 1.3, taper=.3, nmin=.4) for v in 'FB'] + [R.line(v, [(cx, y1 + 2), (cx + w * .42, y1 + 9), (cx + w * .68, ym), (cx + w * .72, O[2] - 14)], K, 1.2, both=True, taper=.3, nmin=.4) for v in 'FB']
    L += [R.band('u', -.1, .22, CAP_D, soft=1.6, alpha=.75)]
    if back: L += [R.area('B', [(cx + back[0] * math.cos(q), O[2] - 6 + 8 - back[1] * math.sin(q)) for q in np.linspace(0, math.pi, 9)], back[2], soft=.5, smooth=False), R.area('B', [(cx - back[0] - 14, O[2] - 3), (cx + back[0] + 14, O[2] - 3), (cx + back[0] + 14, O[2] + 8), (cx - back[0] - 14, O[2] + 8)], CAP_D, smooth=False)]
    c.add(R.loft('cap', [ring(*r) for r in rows], Skin(CAP, *L, *lines, shade=.5), cap1=O + up * top, dense=1.15, line=.6), 'head')
    i = lambda h, o: ring(h, r0[1] + o, r0[2] + o, r0[3] + o, 20); c.add(R.loft('cap_band', [i(rows[0][0] + 2, -8), i(rows[0][0] - 1, -3), i(rows[0][0] + 3, .5)], Skin(CAP_D, shade=.4), dense=.8, line=0), 'head')
    if btn: c.add(R.loft('cap_btn', [ring(top - 3, 9.5, 9, 9.5, 8), ring(top + 3, 9, 8.5, 9, 8), ring(top + 6, 5.5, 5, 5.5, 8)], Skin(btn, shade=.4), cap1=True, line=.5), 'head')
    A = np.radians(np.linspace(-a, a, 13)); s, q = np.sin(A), np.cos(A)
    def vis(t, dz):
        p = O + np.outer((r0[1] + 1) * s, [1, 0, 0]) + np.outer((r0[2] + 1) * q, fw) + np.outer(r0[0] + 1 + 6 * q * q, up)
        p[:, 1] += brim[0] * np.clip(np.cos(A * 1.2), 0, 1) ** .8 * t; p[:, 0] = cx + (p[:, 0] - cx) * (1 - (1 - bw) * t)
        p[:, 2] = p[:, 2] * (1 - t) + (brim[1] + (brim[2] - brim[1]) * np.abs(s / s[-1]) ** 2.6) * t - 4.5 * math.sin(math.pi * t) * q + dz; return p
    tp, bt = [vis(t, 0) for t in (0, .5, 1)], [vis(t, 4.2) for t in (1, .5, 0)]
    c.add(R.loft('cap_brim', tp + bt + [tp[0]], Skin(CAP, R.band('u', .44, 1.1, CAP_D, soft=.4), shade=.3), closed=False, dense=1.1, line=.55), 'head')


# ---------- 书包（学生那种：圆顶、前面一个拉链兜） ----------
def schoolbag(c, BAG, BAG_D, POC=None, SIDE=None, w=93, y0=258, y1=487, d0=-58, d1=-152, strap=None, strap_d=None, buckle='#33343c', zipc='#d9d3cf', K=None, pts=None, sw=26, hem=None):
    R, cx = c.R, c.cx; POC = POC or BAG; SIDE = SIDE or POC; K = K or tuple(np.clip(rgb(BAG) * .42, 0, 1)); h = y1 - y0; dm = (d0 + d1) / 2; hd = (d0 - d1) / 2; Y = lambda t: y0 + h * t
    r = lambda t, k, kd, sq=3.6: ell(cx, dm, Y(t), w * k, hd * kd, 16, sq)
    L = [R.band('y', Y(.93), Y(1.3), BAG_D, soft=2), R.line('B', [(cx + w * .42, Y(.06)), (cx + w * .70, Y(.16)), (cx + w * .82, Y(.36)), (cx + w * .90, Y(.62))], K, 1.5, both=True, taper=.1), R.line('S', [(cx + dm, Y(.05)), (cx + dm - 2, Y(.52))], zipc, 2.6, taper=0), R.line('S', [(cx + dm - 3, Y(.05)), (cx + dm - 5, Y(.52))], K, 1.0, taper=0)]
    c.add(R.loft('bag', [r(0, .42, .62, 2.4), r(.02, .58, .84, 2.6), r(.07, .72, .95, 3), r(.16, .82, 1), r(.38, .90, 1), r(.72, 1, 1), r(.92, .98, .97), r(.985, .88, .86), r(1, .72, .66)], Skin(BAG, *L, shade=.5), cap0=True, cap1=True, line=.55), 'chest')
    sl = lambda x, y, d, a, b, n=14, sq=4.5: np.stack([x + (e := ell(0, 0, 0, a, b, n, sq))[:, 0], np.full(n, float(d)), y - e[:, 1]], 1); py, ph, pw = Y(.71), h * .205, w * .78
    tag = R.area('B', [(cx + s_ * 1.0, t_) for s_, t_ in ((pw * .42, Y(.80)), (pw * .74, Y(.80)), (pw * .74, Y(.87)), (pw * .42, Y(.87)))], '#cfc6bf', smooth=False)
    c.add(R.loft('bag_pocket', [sl(cx, py, d1 + 4, pw, ph), sl(cx, py, d1 - 12, pw, ph), sl(cx, py, d1 - 17, pw - 8, ph - 8)], Skin(POC, R.line('B', [(cx - pw * .92, Y(.60)), (cx, Y(.592)), (cx + pw * .92, Y(.60))], zipc, 2.4, taper=0), R.line('B', [(cx - pw * .92, Y(.612)), (cx, Y(.604)), (cx + pw * .92, Y(.612))], K, 1.0, taper=0), R.line('B', [(cx + pw * .78, Y(.60)), (cx + pw * .79, Y(.66))], zipc, 3.4, taper=0), tag, R.band('y', Y(.86), Y(2), np.clip(rgb(POC) * .8, 0, 1), soft=2, alpha=.8), shade=.45), cap1=True, line=.5), 'chest')
    sx = lambda x, a, b, n=10: np.stack([np.full(n, float(x)), dm + 2 + (e := ell(0, 0, 0, b, a, n, 4))[:, 0], Y(.76) - e[:, 1]], 1)
    c.add(R.loft('bag_side', [sx(cx + w * .92, h * .19, hd * .80), sx(cx + w + 5, h * .185, hd * .78), sx(cx + w + 9, h * .15, hd * .62)], Skin(SIDE, R.band('y', Y(.50), Y(.605), np.clip(rgb(SIDE) * .8, 0, 1), soft=.6), shade=.45), cap1=True, line=.45), 'chest', both=True)
    c.add(R.ribbon('bag_loop', [(cx - 18, dm + 16, Y(.02)), (cx - 16, dm + 16, Y(-.05)), (cx, dm + 16, Y(-.075)), (cx + 16, dm + 16, Y(-.05)), (cx + 18, dm + 16, Y(.02))], 9, 5, Skin(strap_d or BAG_D, shade=.4), out=(0, 0, -1), n=9, sec=4, line=.45), 'chest')
    pts = pts or [(556, -62, y0 + 34), (574, -44, y0 + 8), (582, -10, y0 - 6), (582, 24, y0 + 3), (583, 48, y0 + 26), (587, 62, y0 + 64), (594, 69, y0 + 105), (600, 66, y0 + 140), (604, 48, y0 + 176), (604, 0, y0 + 198), (594, -50, y0 + 208)]
    outs = [(0, -.6, -.8), (.1, -.5, -.9), (.15, 0, -1), (.15, .5, -.9), (.1, .9, -.4), (.2, 1, -.15), (.35, 1, -.1), (.5, 1, 0), (.9, .6, 0), (1, 0, 0), (1, -.3, 0)]; b0, b1 = y0 + 96, y0 + 116
    S_ = Skin(strap or BAG, R.line('F', [(cx + 66, y0 + 20), (cx + 70, y0 + 60), (cx + 76, b0)], strap_d or BAG_D, 1.5, both=True, taper=.1), R.band('y', b1, 999, buckle if hem is None else hem, soft=.5), R.band('y', b0, b1, buckle, soft=.5), shade=.35)
    c.add(R.ribbon('strap', [(cx + x - 512, d, y) for x, d, y in pts], [sw * k for k in (.8, 1, 1.05, 1.05, 1, .92, .74, .46, .42, .40, .40)], 6, S_, out=outs, n=17, sec=6, round_=.25, line=.5), 'chest', both=True)


# ---------- 西装校服：外套、翻领、衬衫、领带 / 蝴蝶结 ----------
def blazer(c, at, y1, w, vy=380, f=None, b=None, y0=246, shy=292, neck=(34, 24, 37), shirt='#f4f1ee', btn=((514, 403), (514, 460)), lap=None, clip=None, extra=(), name='jacket', tone=True):
    """藏青西装：vy 领口 V 最低处；lap 翻领的站（默认照 student 那件）；btn 扣子"""
    R, cx = c.R, c.cx; c.shell(y1, w, f=f, b=b, neck=neck, y0=y0, shy=shy)
    J = c.mat(at, sh=(.83, .92), clip=clip, extra=[*c.dots('F', [(cx + x - 512, y) for x, y in btn], 4.6, '#c9a45c', rim='#5c4526'), *extra]); g0 = vy - y0
    c.top(J, y0, y1, open=[(y0, 34), (y0 + g0 * .30, 29), (y0 + g0 * .62, 18), (vy - 8, 3), (vy, 1), (y1 - 34, 1), (y1 - 16, 2.5), (y1, 11)], lining='#23314d', name=name, arc=3)
    c.inner(c.mat(shirt, show=shirt, lines=False, sh=(.80, .90), clip=(y0 + 30, vy)), y0 + 2, vy + 10, gap=9, dip=4, arc=58)
    ST = lap or [((513, None, vy - 1), (514.5, None, vy + 3)), ((523, None, vy - 34), (545, None, vy - 34)), ((533, None, vy - 70), (570, None, vy - 64)), ((540, None, y0 + 36), (561, None, y0 + 44)), ((546, 36, y0 + 10), (568, None, y0 + 24)), ((549, 12, y0 - 10), (573, 10, y0 + 10)), ((541, -20, y0 - 24), (560, -36, y0)), ((512, -37, y0 - 32), (512, -56, y0 - 6))]
    mv = lambda p: (cx + p[0] - 512, p[1], p[2]); LP = c.mat(at, show=[tuple(J.cols[0][0])], lines=False, views='', extra=[R.line('F', [(cx + 36, y0 + 42), (cx + 47, y0 + 47), (cx + 58, y0 + 46)], tuple(J.cols[2][0]), 1.8, both=True, taper=.1)]); c.flatcollar('lapel', LP, [(mv(a), mv(b)) for a, b in ST], t=4.0, n=21)
    SK_ = tuple(np.clip(rgb(shirt) * .84, 0, 1)); c.collar(c.flat(shirt, R.band('y', 0, y0 - 14, SK_, soft=1.2, alpha=.0)), top=y0 - 27, front=(cx + 5, y0 + 7), tip=(cx + 22, y0 + 38), r=(25, 30), fall=17, wide=9, inner=SK_, name='shirt_collar')
    return J


def tie(c, col, y0, y1, d=47, w=12, ink=None):
    """领带：结 + 垂下来一条（贴着衬衫）"""
    R, cx = c.R, c.cx; K = ink or tuple(np.clip(rgb(col) * .62, 0, 1)); m = lambda: c.flat(col, R.line('F', [(cx - 8, y0 + 4), (cx - 4, y0 + 22)], K, 1.5, both=True, taper=.1), R.area('F', [(cx + 2, y0 + 30), (cx + w + 3, y0 + 34), (cx + w + 4, y1), (cx + 7, y1 + 4)], K, alpha=.45, smooth=False))
    c.add(R.loft('tie_knot', [ell(cx, d, y0 + y, a, b, 8) for y, a, b in ((0, 8, 5), (4, 11.5, 8), (15, 8.5, 7.5), (22, 5.5, 5))], m(), cap0=True, cap1=True, line=.5), 'chest')
    c.panel(m(), [(y0 + 18, w * .42), (y0 + 40, w * .72), (y1 - 12, w), (y1 + 8, w * .9)], off=-2.5, n=5, mode='chest', name='tie', th=4)


# ---------- 各种人常用的配件：眼镜、帽子、背带、辫子、胡子、格子布、翻领 ----------
def blob(c, name, x, y, d, rx, ry, rd, mat, mode='head', n=14, rot=0.0, line=.5, both=False):
    """一个椭圆球（丸子头、毛球、小丑的鼻子、圆扣子）：中心 (x, y, d)，半径 左右 rx、上下 ry、前后 rd；rot 在画面里歪几度"""
    t = math.radians(rot); A = []
    for q in (-.80, -.45, 0, .45, .80):
        k = math.sqrt(1 - q * q); e = ell(0, 0, 0, rx * k, rd * k, n); X, Y = e[:, 0], np.full(n, ry * q); A.append(np.stack([x + X * math.cos(t) - Y * math.sin(t), d + e[:, 1], y + X * math.sin(t) + Y * math.cos(t)], 1))
    e = lambda s: (x - s * ry * math.sin(t), d, y + s * ry * math.cos(t)); return c.add(c.R.loft(name, A, mat, cap0=e(-1), cap1=e(1), line=line), mode, both=both)


def glasses(c, dx, w, h, col, y=None, sq=2.4, t=2.8, out=6.0, half=False, temple=None, name='glasses'):
    """眼镜：镜片中心离中线 dx、半宽 w、半高 h、中心高度 y（不写 = 眼睛）；sq 2 = 圆、4 = 方；half 只有上半框；t 框多粗"""
    R, cx = c.R, c.cx; y = c.eye if y is None else y; D = lambda x: c.fd(x, y) * .55 + c.fd(cx, y) * .45 + out; M = lambda: c.flat(col); P = []
    A = np.linspace(0, 2 * math.pi, 21) if not half else np.linspace(math.pi * .97, math.pi * 2.03, 12)
    for a in A:
        s, q = math.sin(a), math.cos(a); X, Y = np.sign(q) * abs(q) ** (2 / sq), np.sign(s) * abs(s) ** (2 / sq); o = []
        for u, v in ((-1, 0), (0, 1), (1, 0), (0, -1)): x = cx + dx + (w + u * t * .5) * X; o.append((x, D(x) + v * t * .5, y + (h + u * t * .5) * Y))
        P.append(A0(o))
    c.add(R.loft(name, P, M(), line=.28, cap0=half, cap1=half, dense=.5), 'head', both=True)
    b = dx - w; c.add(R.ribbon('bridge', [(cx - b, D(cx), y - h * .10), (cx, D(cx) + 1.5, y - h * .24), (cx + b, D(cx), y - h * .10)], t, t * .8, M(), out=(0, 1, 0), n=5, sec=4, line=.28, dense=.5), 'head')
    xo = cx + dx + w; xe = cx + c.hw_ear; c.add(R.ribbon('temple', [(xo - .5, D(xo) - .5, y - h * .18), (xo + (xe - xo) * .6, D(xo) - 14, y - h * .18), (xe + 1.5, c.hd + 8, y - h * .10), (xe + 1.5, c.hd - 8, y + 2)], t * .95, t * .7, c.flat(temple or col), out=[(0, 1, 0), (.8, .6, 0), (1, 0, 0), (1, 0, 0)], n=7, sec=4, line=.28, dense=.5), 'head', both=True)


def _hatring(c, O, th):
    t_ = math.radians(th); up, fw = np.array([0, -math.sin(t_), -math.cos(t_)]), np.array([0, math.cos(t_), -math.sin(t_)]); O = np.array([c.cx, O[0], O[1]], float)
    def ring(h, rx, rf, rb=None, rise=0.0, n=26, side=0.0):
        rb = rf if rb is None else rb; A = np.linspace(0, 2 * math.pi, n, endpoint=False) + math.pi; s, q = np.sin(A), np.cos(A)
        return O + np.outer(rx * s, [1, 0, 0]) + np.outer(np.where(q >= 0, rf, rb) * q, fw) + np.outer(h + rise * q + side * s * s, up)
    return ring, O, up


def brimhat(c, mat, O, rows, top, brim, th=8, band=None, under=None, dent=0.0, t=4.0):
    """一圈宽帽檐的帽子（草帽、牛仔帽、护林员帽）。O = (d, y) 帽圈中间，th 往后低几度；rows [(高, 半宽, 前, 后)…] 帽身，top 帽顶高（dent 顶上凹下去多少）；
    brim = (半宽, 前, 后, 前沿低几, 两边低几, 后沿低几)；band = (颜色, 多高) 帽带；under 帽檐底下的颜色；mat 一个函数 mat(*另加的图层) → 料子"""
    R = c.R; ring, O, up = _hatring(c, O, th); r0 = rows[0]
    L = [ring(*r) for r in rows] + ([ring(top, rows[-1][1] * .72, rows[-1][2] * .72, rows[-1][3] * .72), ring(top - dent * .7, rows[-1][1] * .46, rows[-1][2] * .46, rows[-1][3] * .46)] if dent else [])
    c.add(R.loft('hat', L, mat(), cap1=O + up * (top - dent), dense=1.1, line=.6), 'head')
    if band: c.add(R.loft('hat_band', [ring(r0[0] - 1, r0[1] + o, r0[2] + o, r0[3] + o) for o in (0, 3)] + [ring(r0[0] + band[1], *[np.interp(r0[0] + band[1], [r[0] for r in rows], [r[k] for r in rows]) + o for k in (1, 2, 3)]) for o in (3, 0)], c.flat(band[0]), line=.4), 'head')
    W, F, B, df, ds, db = brim
    def b(k, dz):
        q = ring(r0[0] + 1, r0[1] - 2 + (W - r0[1] + 2) * k, r0[2] - 2 + (F - r0[2] + 2) * k, r0[3] - 2 + (B - r0[3] + 2) * k, n=34); A = np.linspace(0, 2 * math.pi, 34, endpoint=False) + math.pi; s, g = np.sin(A), np.cos(A)
        q[:, 2] += (np.where(g > 0, df, db) * g * g + ds * s * s) * k ** 1.5 + dz; return q
    T = [b(k, 0) for k in (0, .5, 1)]; U = [b(k, t) for k in (1, .5, 0)]
    c.add(R.loft('hat_brim', T + U, mat(*([] if under is None else [R.band('u', .52, 1.1, under, soft=1.0)])), dense=1.0, line=.6), 'head')


def peakcap(c, CAP, K, O, rows, top, th=6, band=None, visor=None, vis=(40, 118, 108), a=62, badge=None, lines=(), name='cap'):
    """大檐帽（警察、船长、站长）：rows [(高, 半宽, 前, 后, 前高后低)…]；band = (颜色, 高) 帽墙；visor 帽檐颜色、vis = (往前多长, 前沿 y, 两边 y)；badge = (颜色, 半宽, 半高, 中心 y)"""
    R, cx = c.R, c.cx; ring, O, up = _hatring(c, O, th); r0 = rows[0]; rr = [ring(r[0], r[1], r[2], r[3], r[4] if len(r) > 4 else 0) for r in rows]; m = rows[-1]
    rr.append(ring(top, m[1] * .6, m[2] * .6, m[3] * .6, (m[4] if len(m) > 4 else 0) * .6)); c.add(R.loft(name, rr, Skin(CAP, *lines, shade=.45), cap1=O + up * (top + 1), dense=1.1, line=.6), 'head')
    if band: c.add(R.loft(name + '_band', [ring(r0[0] - 2, r0[1] - 2, r0[2] - 2, r0[3] - 2), ring(r0[0] - 2, r0[1] + 1.6, r0[2] + 1.6, r0[3] + 1.6), ring(r0[0] + band[1], r0[1] + 2.4, r0[2] + 2.4, r0[3] + 2.4), ring(r0[0] + band[1], r0[1] - 1, r0[2] - 1, r0[3] - 1)], c.flat(band[0]), line=.4), 'head')
    if visor:
        A = np.radians(np.linspace(-a, a, 13)); s, q = np.sin(A), np.cos(A)
        def v(t, dz):
            p = O + np.outer((r0[1] + 2) * s, [1, 0, 0]) + np.outer((r0[2] + 2) * q, [0, 1, 0]); p[:, 2] = O[2] - math.tan(math.radians(th)) * (p[:, 1] - O[1]) - 1
            k = np.clip(np.cos(A * 90 / a), 0, 1) ** .7; p[:, 1] += vis[0] * k * t; p[:, 2] = p[:, 2] * (1 - t) + (vis[1] + (vis[2] - vis[1]) * np.abs(s / s[-1]) ** 2.4) * t - 3 * math.sin(math.pi * t) + dz; return p
        tp, bt = [v(t, 0) for t in (0, .5, 1)], [v(t, 3.6) for t in (1, .5, 0)]; G = tuple(np.clip(rgb(visor) + .16, 0, 1))
        c.add(R.loft(name + '_visor', tp + bt + [tp[0]], c.flat(visor, R.area('F', [(cx - 34, vis[1] - 18), (cx - 22, vis[1] - 20), (cx - 18, vis[1]), (cx - 30, vis[1] - 1)], G, alpha=.8)), closed=False, line=.5), 'head')
    if badge:
        col, bw, bh, by = badge; h = (O[2] - by) / math.cos(math.radians(th)); d = O[1] + float(np.interp(h, [r[0] for r in rows], [r[2] for r in rows])) + (h * -math.sin(math.radians(th)))
        c.pillow(name + '_badge', [(cx, by - bh), (cx + bw, by - bh * .6), (cx + bw * .9, by + bh * .35), (cx, by + bh), (cx - bw * .9, by + bh * .35), (cx - bw, by - bh * .6)], lambda x, y: d + 2 - (np.abs(x - cx) / bw) ** 2 * 1.5, 3, c.flat(col, R.area('F', [(cx + bw * .5 * math.cos(q), by + bw * .5 * math.sin(q)) for q in np.linspace(0, 6.28, 10)], tuple(np.clip(rgb(col) * .72, 0, 1)), alpha=.8)), rnd=6, grid=9)


def strap(c, mat, front, back, w, off=3.5, th=4.5, mode='torso', both=True, name='strap', sx=None, n=13):
    """搭在肩膀上的带子（背带裤、围裙、连衣裙吊带）：front / back [(x, y)…] 都从下往上写，右边那根；中间自动绕过肩膀。sx 肩上的 x"""
    sx = sx or (front[-1][0] + back[-1][0]) / 2; ys = c.shoulder_y(sx - c.cx) - off; A, O = [], []
    for x, y in front: A.append((x, float(c.at(x, y)) + off, y)); O.append((0, 1, -.15))
    A.append((sx, 0, ys)); O.append((0, 0, -1))
    for x, y in back[::-1]: A.append((x, float(c.at(x, y, back=True)) - off, y)); O.append((0, -1, -.15))
    return c.add(c.R.ribbon(name, A, w, th, mat, out=O, n=n, sec=6, round_=.25, line=.5), mode, both=both)


def braid(c, mat, pts, r, n=5, both=True, name='braid', mode='head', tie=None, tail=26, zig=.32, flat=.8):
    """麻花辫：沿 pts（原画坐标 (x, d, y) 从上到下）一节一节；r 粗细（一个数或 (上, 下)）；tie 扎头绳颜色，下面再留 tail 长的发梢"""
    R = c.R; r0, r1 = (r, r) if np.isscalar(r) else r; m = n * 4 + 1; C = arcpath([tuple(p) for p in pts], m); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; P = []
    for i in range(m):
        t = i / (m - 1); k = r0 + (r1 - r0) * t; u = abs(math.sin(math.pi * i / 4)); s = (1 if (i // 4) % 2 else -1) * u * zig; a = np.cross(T[i], [0, 1., 0]); a /= np.linalg.norm(a); b = np.cross(T[i], a); rr = k * (.62 + .38 * u); o = C[i] + a * s * k
        P.append(A0([o + a * rr * math.cos(q) + b * rr * flat * math.sin(q) for q in np.linspace(0, 2 * math.pi, 9, endpoint=False)]))
    c.add(R.loft(name, P, mat, cap0=True, cap1=True, line=.5), mode, both=both)
    if tail:
        e, d = C[-1], T[-1]; c.add(R.lock(name + '_tail', [tuple(e - d * 3), tuple(e + d * tail * .45), tuple(e + d * tail)], r1 * 2.3, r1 * 1.5, mat, out=(0, 1, 0), n=5, line=.5), mode, both=both)
        if tie: a = np.cross(d, [0, 1., 0]); a /= np.linalg.norm(a); b = np.cross(d, a); g = lambda k, q: A0([e + d * k + a * q * math.cos(z) + b * q * math.sin(z) for z in np.linspace(0, 2 * math.pi, 9, endpoint=False)]); c.add(R.loft(name + '_tie', [g(-4, r1 * .7), g(-3, r1 * .95), g(4, r1 * .95), g(5, r1 * .7)], c.flat(tie), cap0=True, cap1=True, line=.4), mode, both=both)


def moustache(c, col, y, w, h, ink=None, drop=.55, name='stache', d=3.0):
    """八字胡：y 中线上沿、w 半宽、h 厚；drop 两头往下垂多少（倍 h）"""
    cx = c.cx; K = ink or tuple(np.clip(rgb(col) * .72, 0, 1)); C = [(cx, y + h * .28), (cx + w * .28, y), (cx + w * .62, y + h * .25), (cx + w, y + h * (.45 + drop)), (cx + w * .8, y + h * (.62 + drop)), (cx + w * .45, y + h * .95), (cx + w * .12, y + h), (cx, y + h * .9)]
    C = C + [(2 * cx - x, q) for x, q in C[-2:0:-1]]
    return c.pillow(name, C, lambda x, q: c.fd(x, q) + d, h * .30, c.flat(col, *[c.R.line('F', [(cx + w * a, y + h * .35), (cx + w * (a + .10), y + h * .8)], K, 1.2, both=True, taper=.5) for a in (.12, .34, .56)]), rnd=h * .4, grid=8, line=.4)


def plaid(c, col, col2, gap=(18, 18), w=.42, off=(0.0, 0.0), a1=.55, arm=False):
    """格子布（一个图层）：横竖两组宽条叠在底色上，交叉处用 col2；gap 像素；arm=True 袖子上用（沿着胳膊走）"""
    C1, C2 = rgb(col), rgb(col2); Sh, E, W = (np.asarray(c.J[k], float) for k in ('shoulder', 'elbow', 'wrist')); L1 = np.linalg.norm(E - Sh); u1, u2 = (E - Sh) / L1, (W - E) / np.linalg.norm(W - E)
    def layer(ctx, cur):
        x, d, y = c.R.art(ctx.pos); side = np.abs(ctx.nrm[:, 0]) > .72; p, q = np.where(side, d, x), y
        if arm:
            P = np.stack([c.cx + np.abs(x - c.cx), d, y], 1); a = (P - Sh) @ u1; hi = a < L1; q = np.where(hi, a, L1 + (P - E) @ u2); n1, n2 = np.array([u1[2], 0, -u1[0]]), np.array([u2[2], 0, -u2[0]]); r = np.where(hi, (P - Sh) @ n1, (P - E) @ n2); p = np.where(np.abs(ctx.nrm[:, 1]) < .6, d, r)
        f = lambda v, g, o: 1 - smoothstep(w - .06, w + .06, np.abs(((v - o) / g) % 1 - .5) * 2)
        m1, m2 = f(p, gap[0], off[0]) * a1, f(q, gap[1], off[1]) * a1
        for m in (m1, m2): cur = cur * (1 - m[:, None]) + C1 * m[:, None]
        k = (m1 * m2 / max(a1 * a1, 1e-6) * .8)[:, None]; return cur * (1 - k) + C2 * k
    return layer


def lapel(c, mat, vy, y0, gv=0.0, w=1.0, notch=True, name='lapel', dy=0.0, k=None, t=4.0):
    """敞开的外套 / 西装的翻领（平贴在身上）：vy 最低处；y0 领子根（= shell 的 y0）；gv 最低处左右各离中线多远（敞着的外套 = 开口的一半）；w 领面宽几倍"""
    cx = c.cx; H = vy - y0; k = k or H / 134.0
    S = [((1, None, vy - 1), (2.5, None, vy + 3), 1), ((11, None, vy - 34 * k), (33, None, vy - 34 * k), .95), ((21, None, vy - 70 * k), (58, None, vy - 64 * k), .75)]
    S += [((28, None, y0 + 36), (49, None, y0 + 44), .5), ((34, 36, y0 + 10), (56, None, y0 + 24), .3)] if notch else [((30, None, y0 + 24), (60, None, y0 + 30), .4)]
    S += [((37, 12, y0 - 10), (61, 10, y0 + 10), 0), ((29, -20, y0 - 24), (48, -36, y0), 0), ((0, -37, y0 - 32), (0, -56, y0 - 6), 0)]
    o = []
    for a, b, g in S: x0 = cx + a[0] + gv * g; x1 = cx + a[0] + gv * g + (b[0] - a[0]) * w if b[0] else cx; o.append(((x0 if a[0] else cx, a[1], a[2] + dy), (x1, b[1], b[2] + dy)))
    return c.flatcollar(name, mat, o, t=t, n=21)


def headband(c, mat, yf, yb, h, off=3.0, th=3.0, name='headband', n=26):
    """绕头一圈的带子（吸汗带、发带）：yf 前面中间的高度、yb 后面的；h 多宽；贴着头发外形"""
    def g(dy, o):
        A = np.linspace(0, 2 * math.pi, n, endpoint=False); P = []
        for a in A:
            y = (yf + yb) / 2 + (yf - yb) / 2 * math.cos(a) + dy; E = c.E; t = np.clip((E['mid'] - y) / (E['mid'] - E['crown']), 0, .999); k = (1 - t ** 2.25) ** (1 / 2.25); s, q = math.sin(a), math.cos(a); m = (abs(s) ** 2.3 + abs(q) ** 2.3) ** (-1 / 2.3)
            P.append((c.cx + (E['hw'] + o) * k * s * m, c.hd + ((E['f'] if q > 0 else E['b']) + o) * k * q * m, y))
        return A0(P)
    return c.add(c.R.loft(name, [g(-h / 2, off - 4), g(-h / 2, off + th * .6), g(0, off + th), g(h / 2, off + th * .6), g(h / 2, off - 4)], mat, line=.45), 'head')


def _eggp(c, a, y, off=0.0):
    """头发外形上绕头角度 a（弧度，0 = 正前、π/2 = 画面右边）、高度 y 的点"""
    E = c.E; t = np.clip((E['mid'] - y) / (E['mid'] - E['crown']), 0, .999); k = (1 - t ** 2.25) ** (1 / 2.25); s, q = math.sin(a), math.cos(a); m = (abs(s) ** 2.3 + abs(q) ** 2.3) ** (-1 / 2.3)
    b = E['b'] * float(np.interp(y, [E['mid'], c.hy(185), c.hy(215), c.chin + 30], [1, .98, .80, .70])); w = E['hw'] * (1 if y < c.eye else float(np.interp(y, [c.eye, c.hy(215)], [1, .86])))
    return (c.cx + (w + off) * k * s * m, c.hd + ((E['f'] if q > 0 else b) + off) * k * q * m, y)


def fringe(c, mat, top, bot, off=0.0, th=6.0, n=25, zig=0.0, name='fringe'):
    """绕着两鬓和后脑勺的一圈短发（帽子底下露出来的、秃顶的人）：top / bot [(角度, y)…] 上沿、下沿，角度 90 = 耳朵、180 = 正后面，从最前面那个角度开始；zig 下沿锯齿多深"""
    a0 = top[0][0]; A = np.linspace(a0, 360 - a0, n); g = lambda T, a: float(np.interp(a if a <= 180 else 360 - a, [q[0] for q in T], [q[1] for q in T])); rr = []
    for u, o in ((0, off - th), (0, off - 1), (.25, off), (.6, off), (1, off - 1), (1, off - th)):
        P = []
        for i, a in enumerate(A):
            y0, y1 = g(top, a), g(bot, a); y = y0 + (y1 - y0) * u + (zig if u == 1 and i % 2 else 0); P.append(_eggp(c, math.radians(a), y, o))
        rr.append(A0(P))
    return c.add(c.R.loft(name, rr, mat, closed=False, out=(0, -1, 0), line=.5), 'head')
