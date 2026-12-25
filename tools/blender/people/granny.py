# 奶奶：灰白头发中分往后梳、脑后低低一个发髻、圆眼镜、淡紫开衫（圆领罗纹、门襟五颗扣、罗纹下摆和袖口）、肩上搭一条带流苏的披肩、藏青 A 字长裙、肉色长袜、棕色乐福鞋。照原画三面图 + 高清重画图搭，「最细」那一档
#   给别人抄的：shawl()（搭在肩上的三角披肩：前面两片垂到胸前、后面一个尖、下沿一圈流苏）、aline()（A 字裙，几道大褶越往下越鼓）
import math
import os
import numpy as np
from kit.cast import *
from kit import facehd as HD
from kit import school
from kit.fine import pch, sup
from kit.base import F32, Skin, rgb, smoothstep
from kit.facehd import HANG
from kit.locks import Hair, Bit
from people.fit_champ import limp, G_
from people.fit_cape import Wide, clear
from people.scientist import G, glasses, clean
from people.mom import ribs, rim
from people.prof import axst, chinpad, sframe, sface, sfix

CD, CDD, CDL, SHW, SHD, SKT, SKTD, LEG, LEGD, SKIN = '#c6abc8', '#a68aa9', '#6e5572', '#cdc1cf', '#a597a9', '#5f6289', '#3b3d56', '#e6c4a8', '#c9a185', '#ffe0c8'
BTN, BTD = '#b093b2', '#6a5070'
BY = (290.5, 354, 418, 483, 553)                                                     # 扣子的 y


def _grey(p, ld, k=None):
    """读高清头图（<id>_h*.png）时把灰白头发压暗，白底不动：k 数 → 乘 (1 - k)（HairHD 只认比皮肤暗的是头发）；k=None → 只把太亮的压到 .85（Bit 把 .86 以上的当白底扔掉）"""
    A = ld(p)
    if '_h' not in os.path.basename(p): return A
    rgb_ = A[..., :3]; mx, mn = rgb_.max(-1), rgb_.min(-1); g = smoothstep(.12, .06, (mx - mn) / np.maximum(mx, 1e-3))
    g = g * ~HD.flood(mn > .955, [(3, 3), (A.shape[1] - 4, 3), (3, A.shape[0] // 2), (A.shape[1] - 4, A.shape[0] // 2)])
    s = np.minimum(1, .85 / np.maximum(mn, 1e-3)) if k is None else np.full(mn.shape, 1 - k, F32)
    A = A.copy(); A[..., :3] = rgb_ * (1 - g * (1 - s))[..., None]; return A


def greyhair():
    """白头发用 HairHD：先拿压暗的图量出头发是哪一块，颜色再换回原图的（贴图、补边、描边都重算）。返回还原的函数"""
    ld, HH = HD._load, HD.HairHD

    def mk(c_, seed, **kw):
        HD._load = lambda p: _grey(p, ld, .5)
        try: h = HH(c_, seed, **kw)
        finally: HD._load = ld
        o = HH(c_, seed, **kw); K = HD.K
        for v in h.m:
            m2 = h.m[v] > .5; im = o.im[v]; h.im[v] = im
            h.f[v] = HD.fill(im, (HD.gauss((~m2).astype(F32), K * 1.1) < .05) & m2); h.ink[v] = HD.fill(im, HD.gauss((~m2).astype(F32), K * .16) < .25)
        return h
    HD.HairHD = mk
    return lambda: setattr(HD, 'HairHD', HH)


def soften(c, band=300, y0=1480):
    """正脸图脸边上一圈（眼睛以下）抹成附近的肤色：侧面的脸颊是把正脸图的边拉宽贴上去的，边上的皱纹会拉成一大片（耳朵前面那段脸是往回转的，取的是离边 0–150 像素那一条，所以要抹到 160 像素）；图最底下几行也抹平（下巴是补出来的平色）"""
    ld = HD._load

    def f(p):
        A = ld(p)
        if os.path.basename(p) != c.id + '.png': return A
        r, g, b = A[..., 0], A[..., 1], A[..., 2]; m = (r > .86) & (g > .64) & (g < .93) & (b > .44) & (b < .82) & (r - b > .10)
        m = HD.flood(m, (int(A.shape[1] * .38), int(A.shape[0] * .75))); H, W = m.shape; k = 8; h, w = H // k, W // k
        ms = m[:h * k, :w * k].reshape(h, k, w, k).mean((1, 3)).astype(F32); As = (A[:h * k, :w * k, :3] * m[:h * k, :w * k, None]).reshape(h, k, w, k, 3).mean((1, 3)).astype(F32)
        mc = HD.flood((r > .765) & (g > .56) & (g < .93) & (b > .44) & (b < .82) & (r - b > .10), (int(A.shape[1] * .38), int(A.shape[0] * .75)))          # 抹的范围放宽到浅一点的皱纹（r .77–.84）：只抹肤色的话，周围抹平了皱纹反而更显眼
        fr = ~HD.flood(~mc, (2, 2)); fs = fr[:h * k, :w * k].reshape(h, k, w, k).mean((1, 3)).astype(F32)          # 离边多远按整张脸（里面的鼻子、嘴的线不算边，不然鼻头的影子也会被抹掉）
        e = HD.gauss(fs, band / k * .5); S = HD.gauss(HD.fill(As / np.maximum(ms, 1e-3)[..., None], ms > .6), 40 / k)          # 缩小 8 倍算：离边多远、附近的肤色（糊开的）
        yy, xx = np.mgrid[0:H, 0:W].astype(F32); U, V = (xx / k - .5).ravel(), (yy / k - .5).ravel()
        e = HD.bil(e[..., None], U, V).reshape(H, W); S = HD.bil(S, U, V).reshape(H, W, 3)
        wt = smoothstep(.965, .86, e) * mc * smoothstep(y0, y0 + 60, yy); wt = np.maximum(wt, smoothstep(1960, 2040, yy) * .85 * m)[..., None]
        A = A.copy(); A[..., :3] = A[..., :3] * (1 - wt) + S * wt; return A
    HD._load = f
    return lambda: setattr(HD, '_load', ld)


def shawl(g, W_, inner, top, bot, names, r=(2.2, 5.0), gap=2.8, m=17, nh=76, fr=(28.0, 12.0), mat=None, under=SHD, name='shawl'):
    """披肩：里边那条边（rim）从胸前的尖往上、绕过脖子后面、再下到另一边的尖，整条都往里翻一道卷（胸前细、脖子上粗，r）；卷底下接着一截里衬，往里看见的是料子，不是背面的黑描边。
    W_ [(y, 半宽, 前, 后, 方圆)…] 大概的外形；inner [(y, 离中线)…] 胸前那条边；top [(绕到背后几成, y)…] 脖子那圈多高；bot (x 离中线, d) → 下沿的 y。推到 names 这几件外面 gap 那么远（领圈、脖子不写：领圈里面那半圈朝里，会把披肩往衣服里推；卷边本来就比领圈厚）。
    下沿接一圈流苏（fr：一长一短），短的那列画深线；mat 披肩的料子。左右一起搭，不翻面（翻一份会和自己叠在一起，花成一道一道）"""
    c, F, R, cx = g.c, g.F, g.R, g.cx

    def pt(t, y):                                                                  # t：0 = 胸前那条边，1 = 正后面（画面右边那半）
        Q = pch(W_, y); w, f, b, e = Q[..., 0], Q[..., 1], Q[..., 2], Q[..., 3]; a0 = np.degrees(np.arcsin(np.clip(pch(inner, y, 1) / w, 0, .985) ** (e / 2))); cs, sn = sup(np.radians(a0 + t * (180 - a0)), e); return np.stack([cx + w * sn, np.where(cs >= 0, f, b) * cs, y], -1)

    def even(P, *q):                                                               # 照长短重新排匀
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); return [np.interp(np.linspace(0, L[-1], nh), L, v) for v in q]
    t = np.linspace(0, 1, 400); y = np.full(400, 430.0)
    for _ in range(8): P = pt(t, y); y = .5 * y + .5 * bot(P[:, 0] - cx, P[:, 1])
    th, yh = even(pt(t, y), t, y); y1 = float(yh[0]) - 5; k = nh // 2; q = np.linspace(0, 1, nh - k + 1); _t, yr = np.concatenate([np.zeros(k), q[1:]]), np.concatenate([np.linspace(y1, top[0][1], k), pch(top, q, 1)[1:]])
    for _ in range(5): _t[1:-1] = (_t[:-2] + 2 * _t[1:-1] + _t[2:]) / 4; yr[1:-1] = (yr[:-2] + 2 * yr[1:-1] + yr[2:]) / 4          # 胸前那条边转到脖子上：拐角磨圆
    v = np.linspace(0, 1, m)[:, None] ** 1.25; V = pt(_t + (th - _t) * v, yr + (yh - yr) * v); V = np.concatenate([V, V[:, -2::-1] * [-1, 1, 1] + [2 * cx, 0, 0]], 1); n = V.shape[1]
    yy = np.concatenate([yr, yr[-2::-1]]); rr = (r[0] + (r[1] - r[0]) * smoothstep(300, 244, yy)) * (.15 + .85 * smoothstep(0, 26, y1 - yy)); far = lambda V: np.concatenate([np.zeros((1, n)), np.cumsum(np.linalg.norm(np.diff(V, axis=0), axis=2), axis=0)]); go = lambda V, o: V + push_out(F, V, names, o)
    for i in range(4):
        L = far(V); D = go(V, gap + (2 * rr + .8 - gap) * smoothstep(16, 5, L) + (1.0 if i < 3 else 0)) - V
        if i < 3:
            for _ in range(4): D = np.pad(D, ((1, 1), (1, 1), (0, 0)), 'edge'); D = (D[:-2, 1:-1] + 2 * D[1:-1, 1:-1] + D[2:, 1:-1] + D[1:-1, :-2] + D[1:-1, 2:]) / 6
        V = V + D

    def nrm(V):
        a_, b_ = np.gradient(V, axis=0), np.gradient(V, axis=1); N = np.cross(a_, b_); N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9); o = V - A0([cx, 0, 330]); return N * np.sign((N * o).sum(-1).mean())
    N = nrm(V); L = far(V); B = V[0] - V[2]; B -= N[0] * (B * N[0]).sum(1, keepdims=True); B /= np.linalg.norm(B, axis=1, keepdims=True); rk = rr[:, None]; C = V[0] - N[0] * rk
    at = lambda A, l: np.stack([[np.interp(min(l, L[-1, j] * .8), L[:, j], A[:, j, q]) for q in range(3)] for j in range(n)])
    IN = [at(V, l) - at(N, l) * (2 * rk + (1.8 - 2 * rk) * smoothstep(0, 20, l)) for l in (66, 48, 32, 18, 6)]; IN = [go(P, .7) for P in IN]                                                        # 里衬：贴着外皮里面，不碰衣服
    RO = [C + rk * (N[0] * math.cos(f) + B * math.sin(f)) for f in np.radians((180, 145, 110, 75, 40))]; rows = IN + RO + list(V); box = {}

    def paint(ctx, cur):
        u = ctx.uv[:, 0]; x, d, y = R.art(ctx.pos); px = (u - box['v0']) * box['len']; k = smoothstep(box['roll'] + .004, box['roll'] - .004, u)[:, None]; cur = cur * (1 - k) + rgb(under) * .93 * k          # 卷过去的里面：暗一档
        fold = (np.exp(-((px - 15) / 1.5) ** 2) * .42 + smoothstep(16, 24, px) * smoothstep(40, 24, px) * .22) * smoothstep(12, -4, d); far_ = (1 - u) / (1 - box['v0']) * np.interp(ctx.uv[:, 1] * (n - 1), np.arange(n), L[-1]); ln = np.maximum(smoothstep(4.6, 1.4, far_) * .85, fold)[:, None]; return (cur * (1 - ln) + rgb(CDL) * ln).astype(F32)          # 下沿一道深线（按这一列自己有多长算离下沿几像素：胸前那几列短，按平均长度算线就没了）；背后翻折的那道褶（前面的在原画上）
    mat.layers.append(paint); p = R.loft(name, rows, mat, closed=False, line=.55); uv = np.asarray(p.uv)[:len(rows) * n, 0].reshape(len(rows), n)[:, 0]; i0 = len(IN) + len(RO); box.update(v0=float(uv[i0]), roll=float(uv[len(IN) + 2]), len=float(np.linalg.norm(np.diff(np.stack(rows), axis=0), axis=2).mean(1).sum())); F.add(p, Wide('coat'))
    ln = np.where(np.arange(n) % 2 == 0, fr[0], fr[1]); ln[[0, -1]] = fr[0]; st = np.linspace(0, 1, 5); FR = np.stack([V[-1] + N[-1] * .8 * s + A0([0, 0, 1.0]) * (ln * s)[:, None] for s in st]); FR = FR + (go(FR, 1.8) - FR) * smoothstep(0, .3, st)[:, None, None]

    def strands(ctx, cur):
        v, s = ctx.uv[:, 0], ctx.uv[:, 1] * (n - 1); q = np.abs((s % 2) - 1); m_ = (smoothstep(.55, .14, q) * smoothstep(.04, .2, v) * .95)[:, None]; return (cur * (1 - m_) + rgb(CDL) * m_).astype(F32)
    F.add(R.loft(name + '_fringe', list(FR), c.flat(SHW, strands, shade=.2), closed=False, line=.45), Wide('coat'))
    return V


def push_out(F, V, names, gap):
    """在衣服外面至少 gap（一个数，或者一个点一个数）→ 要挪多少。袖子先单独推一遍：肩头那儿袖子和身子叠着，最近的面可能是压在袖子里的身子，那样袖子尖会戳出来"""
    g_ = np.broadcast_to(np.asarray(gap, float), V.shape[:2]); Q = V.copy()
    for lo in np.unique(np.ceil(g_ * 2)) / 2:
        k = np.ceil(g_ * 2) / 2 == lo; P = Q[k][None]
        for nm in [(q,) for q in names if q.startswith('sleeve')] + [names]: P = clear(F, P, nm, lo + 2.8 * (len(nm) == 1))
        Q[k] = P[0]
    return Q - V


def aline(g, T, mat, y0, y1, nf=8, amp=5.0, drop=10.0, n=80, name='skirt', mode='pants'):
    """A 字裙：T [(y, 半宽, 前, 后, 方圆)…] 从腰到裙边；nf 一圈几道大褶（越往下越鼓）；裙边前后正中比两侧低 drop"""
    R, cx = g.R, g.cx; a = np.linspace(0, 2 * np.pi, n, endpoint=False)

    def ring(y, k=1.0, off=0.0, dy=0.0):
        w, f, b, e = pch(T, y)[0]; s = float(smoothstep(y0 + 30, y1, y)); r = amp * s * (.5 + .5 * np.cos(nf * a + .4)) * k + off; cs, sn = sup(a, e)
        return np.stack([cx + (w + r) * sn, np.where(cs >= 0, f + r, b + r) * cs, y + dy + drop * s ** 2 * np.abs(cs) ** 1.5 + 0 * a], 1)
    ys = np.linspace(y0, y1, 24); rr = [ring(y) for y in ys] + [ring(y1, .9, -1.4, .9), ring(y1 - 4, .8, -3.2, .3)]
    return g.F.add(R.loft(name, rr, mat, line=.55), mode)


def build():
    c = Cast('granny', tex=int(os.environ.get('ECHO_TEX', 2048)), side=512); c.skin('#ffe0c8', '#e3a98f')
    c.body(chin=241, eye=160, hw=54, sh=(612, -6, 292), el=(656, -8, 432), wr=(700, 38, 536), tip=(737, 52, 602), hip=(558, 580), knee=(558, 745), ankle=(557.5, -6, 906), waist=470, crotch=595, nb=258, rarm=28, rleg=40)
    c.opt['contact'].update(cast=10.0, band=2.6, ink=1.8, cover=8.0)
    g = G(c); F, T_, R, cx, X, q = g.F, g.T, g.R, g.cx, g.X, g.q; print('CX', cx, 'hd', c.hd, 'sd', c.sd, 'midS', c.art.mid_S)
    head(c, F, T_, X, q)
    # ---------- 开衫的身子 ----------
    T = [(256, 44, 34, 42, 2.0), (262, 60, 42, 50, 2.0), (270, 78, 52, 58, 2.0), (280, 93, 61, 65, 2.05), (292, 101, 70, 72, 2.1), (306, 104, 80, 76, 2.15), (322, 105, 90, 79, 2.2), (340, 106, 97, 80, 2.2), (360, 107, 101, 80, 2.25), (380, 107.5, 102.5, 79.5, 2.25), (400, 108, 103, 79.5, 2.25),
         (420, 110, 103.5, 81, 2.25), (440, 112, 104, 84, 2.25), (460, 114.5, 105, 88, 2.25), (480, 117, 106, 93, 2.2), (500, 119.5, 107.5, 96, 2.2), (520, 121, 109, 97, 2.2), (540, 121.5, 110, 96.5, 2.2), (564, 121, 110, 96, 2.2)]
    tilt = lambda d, y: pch([(-60, -2), (-20, 0), (0, 3), (30, 10), (55, 16)], d, 1) * smoothstep(300, 256, y)
    c.T = [tuple(r) for r in np.concatenate([np.linspace(256, 564, 110)[:, None], pch(T, np.linspace(256, 564, 110))], 1)]; c._fit = True; c.neck(r=28, to=292, chest=56, up=40)
    nk = c.P.parts[-1]; nk.clean = True; x, d, y = R.art(np.asarray(nk.v)); k = pch([(236, 1), (248, .82), (260, .60), (271, .86), (281, .95), (292, 1)], y, 1); d = np.where(d > 6, 6 + (d - 6) * k, d); nk.v = np.stack([R.P(A0([[a, b, e]]))[0] for a, b, e in zip(x, d, y)])          # 脖子往下收进领圈里：原来喉咙底下那圈比领圈还靠前，侧面戳出一个尖、正面皮肤压在领圈上
    dn = lambda e, k: e + A0([0, 0, 1.0]) * (k * smoothstep(-6, 34, e[:, 1]))[:, None]; nf = R.loft('neckfill', [dn(ell(cx, 2, 255, 32, 27, 24, rdb=33), 12), dn(ell(cx, 0, 269, 57, 41, 24, rdb=53), 15)], Skin(c.SK, shade=.2), out=(0, 0, -1), line=0); nf.clean = True; F.add(nf, 'chest')          # 脖子和领圈中间那圈空当补上（从上往下看见的是衣服背面的深描边）
    MK = [('F', q([(330, 225), (692, 225), (692, 398), (588, 538), (556, 538), (556, 262), (466, 262), (466, 538), (434, 538), (330, 398)]))]          # 原画正面披肩、流苏盖着的地方：开衫不取这块的颜色（侧面、背面原画没画披肩）
    CM = F.pic(CD, CDD, CDL, parts=('cardigan',), tol=.15, side=lambda x, d, y: d, no=(SKIN, SKT), edge=2.6, mask=MK)

    def placket(ctx, cur):                                                         # 门襟：两道竖线，中间一道道短横线（扣子旁边不画）
        x, d, y = R.art(ctx.pos); u = np.abs(x - X(510)); fr = smoothstep(15, 35, d); ln = G_(u - 11.5, .6) * smoothstep(262, 272, y)
        dash = (np.abs(((y - 262) / 12.8) % 1 - .5) > .43) * (u < 8.5) * smoothstep(266, 276, y) * (np.min([np.abs(y - b) for b in BY], 0) > 9.5); m_ = (np.clip(ln * .8 + dash * .5, 0, 1) * fr)[:, None]
        return (cur * (1 - m_) + rgb(CDL) * m_).astype(F32)
    CM.layers.append(placket)
    F.coat('cardigan', T, CM, 256, 538, rows=40, n=64, tilt=tilt, under=False)
    nb_ = rim(g, ribs(34, CD, lo=CDL), 256, tilt, [(10.5, .5), (10.0, 2.2), (8.0, 2.8), (2.0, 2.6), (-.4, 1.5), (-.8, -1.0), (3.0, -4.0), (9.0, -5.5), (17.0, -6.5)])          # 里面多伸一截：不然脖子两边看到的是领圈背面的深描边
    v_, n_ = np.asarray(nb_.v), np.asarray(nb_.n); k_ = slice(61, 122)          # 第二圈（贴着外面的那圈）法线要朝外：多伸了一截以后自动判断会反
    if ((v_[k_] - v_[:61 * 8].mean(0)) * n_[k_]).sum() < 0: nb_.f = np.asarray(nb_.f)[:, ::-1]; nb_.n = -n_; print('neckband 翻回来')
    g.band(ribs(70, CD, lo=CDL, w=.085), 536, lambda d, y: 0 * d, [(-1, .4), (0, 2.0), (3, 2.7), (14, 2.9), (24, 2.8), (26.5, 1.7), (27, -.4), (25, -4)], n=88, name='hemband', mode='torso')
    for i, y in enumerate(BY): F._bvh = {}; g.button(f'cb{i}', X(510), y, ('cardigan', 'hemband'), r=6.6, t=2.6, col=BTN, dark=BTD, mode='coat')
    # ---------- 袖子、罗纹袖口、手 ----------
    SV = F.pic(CD, CDD, CDL, parts=('sleeve',), tol=.15, side=lambda x, d, y: d, no=(SKIN, SKT), edge=2.6, mask=MK)
    ST = axst([(600, 270), (610, 290), (619, 315), (626, 340), (633, 365), (640, 390), (648, 415), (657, 440), (666, 465), (675, 488), (681, 505)], [16, 21, 24, 26, 28, 31, 33.5, 35.5, 36.5, 36, 34], [22, 28, 33, 36, 38, 39, 40, 40.5, 40, 38, 35], [-6, -5, -4, -3, -2, 0, 2, 5, 10, 16, 22])          # 肩头往里收：原画正面披肩外沿 290 处才 ±122
    F.tube('sleeve', g.S(ST), SV, 'sleeve', n=36, rows=40, cap0=True)
    F.tube('cuff', g.S(axst([(679, 499), (686, 511), (693, 524), (699, 537)], [35, 33.5, 30, 25], [36, 34, 31, 26], [20, 26, 32, 37])), ribs(22, CD, lo=CDL, v0=.06, v1=.94, w=.10, shade=.24), 'arm', n=36, rows=12)
    T_.hand((X(703), 38, 537), (X(738), 52, 602), s=.95, sk=SKIN, dark='#dca184')
    # ---------- 披肩 + 流苏 ----------
    WS = [(225, 38, 24, 34, 2.0), (228, 47, 29, 40, 2.0), (231, 55, 33, 44, 2.0), (236, 65, 38, 49, 2.0), (243, 75, 42, 54, 2.0), (250, 86, 45, 58, 2.0), (262, 100, 50, 63, 2.0), (272, 109, 54, 66, 2.1), (285, 117, 60, 69, 2.2), (300, 123, 66, 72, 2.2), (320, 133, 72, 75, 2.2), (340, 142, 76, 76, 2.2), (360, 150, 78, 76, 2.2), (380, 154, 80, 76, 2.2), (420, 156, 82, 77, 2.2), (460, 156, 84, 80, 2.2), (512, 156, 86, 84, 2.2)]
    SH = F.pic(SHW, SHD, parts=('shawl',), views='F', tol=.12, no=(CD, CDD, SKIN), edge=2.6)                  # 原画只有正面画了披肩：正面照图，背面用底色
    fb = lambda u: np.where(u < 60, 474 - 1.3 * u, 396 - .85 * (u - 60))          # 前片下沿（量的布边，流苏另算）：尖在 474，往外斜上去，到胳膊上变平
    shawl(g, WS, [(225, 40), (232, 40.5), (240, 44), (250, 47), (285, 50), (330, 52), (470, 53.5), (512, 53.5)], [(0, 232), (.3, 229.5), (.6, 231), (1, 235)], lambda x, d: np.where(d > 0, np.maximum(fb(np.maximum(np.abs(x) - 52, 0)), 359), 431 - .465 * np.abs(x)), ('cardigan', 'sleeve', 'sleeve_r'), mat=SH)          # 量的：里边那条边 232 处离中线 36、285 处 48、470 处 51（再加上卷进去的那一点）
    # ---------- A 字裙、长袜、乐福鞋 ----------
    SM = F.pic(SKT, SKTD, '#4e5072', parts=('skirt',), tol=.16, side=lambda x, d, y: d, no=(CD, LEG, SKIN, '#997157'), edge=2.6, mask=[('S', [(528, 520), (628, 520), (628, 606), (528, 606)])],
               post=lambda x, d, y, n, o: o * (1 + (A0([1.46, 1.50, 1.56], F32) - 1) * np.maximum(smoothstep(.62, .82, np.abs(n[:, 0])), smoothstep(-.02, .12, n[:, 1]))[:, None]))          # 侧面、背面图的裙子画得比正面暗一大截：提到和正面一样亮，侧缝不再是一道黑
    aline(g, [(544, 116, 100, 90, 2.3), (560, 121, 104, 94, 2.3), (580, 124.5, 108, 96, 2.3), (600, 126.5, 110, 98, 2.3), (630, 131, 111, 100, 2.25), (660, 134.5, 112, 102, 2.2), (700, 139, 114, 106, 2.2), (740, 144, 117, 110, 2.2), (780, 148, 120, 115, 2.2), (810, 150.5, 122, 119, 2.2), (833, 150, 122, 120, 2.2)], SM, 544, 833, mode='skirt')          # 裙子的权重：跑起来两条腿各拉一半，前面会戳出一个大尖
    LR = c.leg_rows(858, 918, [858, 866, 880, 895, 905, 918]); print('LEG', [tuple(round(float(v), 1) for v in r[:5]) for r in LR])
    AW = lambda y: float(np.interp(y, [820, 860, 880, 900, 918], [26, 24.5, 22.5, 21.5, 22.5])); AH = lambda y: float(np.interp(y, [820, 860, 880, 900, 918], [33, 33, 31.5, 30.5, 30]))
    rows = [(y, X(560), AW(y), -5.0, AH(y)) for y in (812, 828, 844)] + [(y, x, max(w, AW(y)), d, max(h, AH(y))) for y, x, w, d, h in (r[:5] for r in LR) if 858 <= y <= 905] + [(930, X(557.5), 19, -6, 25), (944, X(557.5), 17, -7, 22)]; an = np.linspace(0, 2 * np.pi, 33)[:-1]; cs, sn = sup(an, 2.1)          # 裙子底下原画量不到：照裙边下面的粗细往上接
    SP = F.pic(LEG, LEGD, tol=.14, side=lambda x, d, y: d, parts=('stock',), no=(SKT, SKTD, '#997157'))
    F.add(R.loft('stock', [np.stack([a + w * sn, d + h * cs, np.full(32, float(y))], 1) for y, a, w, d, h in rows], SP, cap0=True, cap1=True, line=.55), 'pants', both=True)
    school.loafer(T_, (X(557.5), -6), 18, -48, 99, yb=980, col='#9a7256', dark='#6e4c38', sole='#5a3f30', hi='#c9a185', h=10.5, top=57, vy=50, seam=False, dip=13, line='#3b2418')
    limp(c.P.body); clean(c, 'cardigan', 'sleeve', 'shawl', 'skirt', 'stock', 'hemband', 'neckband', 'cuff')
    return g.done()


def bun(c, H, LT, DK):
    """脑后低低的发髻：一个往后鼓的扁球，贴图取背面、侧面高清图上发髻那一块（一圈圈盘起来的）"""
    R, cx = c.R, c.cx; fwd, _ = sframe(c); sx = c.art.mid_S[0]; dc, _y = fwd(456.6 - sx, 182.0); p0, p1 = (H.ring(A0([190.0]), A0([143.0]), off=k)[0] for k in (0.0, 1.0)); nr = p1 - p0; o = p0 + nr * 17.0; o[2] = 191.0; sh, dd, dy = o[0] - cx, o[1] - dc, 9.0; n = A0([nr[0], nr[1], .12]); n /= np.linalg.norm(n); e1 = A0([1.0, 0, 0]); e2 = np.cross(n, e1); ra, rp = 25.5, 35.5; print('BUN', round(float(dc), 1), round(float(_y), 1))
    el = lambda u, v, a, b, k=14: [(u + a * math.cos(t), v + b * math.sin(t)) for t in np.linspace(0, 2 * np.pi, k, endpoint=False)]
    ld = HD._load; HD._load = lambda p: _grey(p, ld)                              # 灰白的发髻：太亮的地方 Bit 会当白底扔掉
    try: BT = Bit(c, {'B': el(495, 776, 176, 170), 'S': el(167, 727, 122, 145)}, inset=6, y0=130, y1=236)
    finally: HD._load = ld
    at0 = BT.at; BT.at = lambda v, u, y: at0(v, u + sh if v == 'B' else u - dd, y - dy)          # 正面图上发髻从画面右边、耳朵底下露出来一大块（背面图又在正中）：照正面，挪到右后方，贴图跟着走
    sfix(c, None, BT); BM = BT.skin(LT, DK, hard=.14); a = np.linspace(0, 2 * np.pi, 36, endpoint=False); rr = []
    for f in np.linspace(-1.35, 1.45, 15):
        k = 1 + .04 * np.cos(4 * a + f * 2.0) * math.cos(f); rr.append(o + n * ra * math.sin(f) + (np.outer(np.cos(a), e1) + np.outer(np.sin(a), e2)) * (rp * math.cos(f) * k)[:, None])
    p = R.loft('bun', rr, BM, cap0=tuple(o - n * ra * .99), cap1=tuple(o + n * ra * 1.0), line=.45); p.ink = H.ink; c.add(p, 'head')


def brow(c, top=74.0, extra=()):
    """额头上沿：发际线比脸的最上面一圈还高（奶奶额头高），中间会露空看到后脑勺里面；从脸的上沿往上补一圈皮，收进头发里"""
    R = c.R; y0, w0, f0, b0, sq = c.head_rows()[-1]; cd = c.hd + float(((f0 + b0) * .5 - c.hd) * smoothstep(-46, 20, (b0 - c.hd) / c.sd)); rr = []
    for t in np.linspace(0, 1, 6):
        y = y0 + (top - y0) * t; k = math.sqrt(max(1 - ((y0 - y) / (y0 - 40)) ** 2, 0)); rr.append(ell(c.cx, cd, y, w0 * k, (f0 - cd) * k, 0, sq, angs=HANG, rdb=(cd - b0) * k))
    c.add(R.loft('brow', rr, Skin(c.SK, *extra, shade=.25), closed=False, out=(0, 1, 0), line=0), 'head')
    H = [q[:5] for q in c._rows0 if q[0] <= c._jy0]; bk = [ell(c.cx, c.hd, y, w, max(f - c.hd, 1), 0, sq, rdb=c.hd - b, angs=np.linspace(96, 264, 13)) for y, w, f, b, sq in H]          # 后脑勺、后颈的皮（耳朵后面、发髻两边原画露着皮）：抄光头的 skull_back
    bk[0][:, 1] = np.maximum(bk[0][:, 1], c.hd - 34 * c.sd)
    c.add(R.loft('nape', bk, Skin(c.SK, R.band('y', c.hy(192), 400, c.SKD, soft=5), shade=.3), closed=False, out=(0, -1, 0), line=.5), 'head')


def jaw(c, P, y0=4.0):
    """侧面下巴到脖子那条线：脸最底下几圈的后沿收到这条线上（原来一直伸到后脑勺，侧面看像一张面具）。P：侧面图上的点 (d, y)"""
    fwd, _ = sframe(c); J = [fwd(d, y) for d, y in P]; Jy = [J[0][1] - y0] + [q[1] for q in J]; Jd = [-60.0] + [q[0] for q in J]; a = np.radians(HANG); ca = np.cos(a)

    def rear(f, b, sq):
        cd = c.hd + float(((f + b) * .5 - c.hd) * smoothstep(-46, 20, (b - c.hd) / c.sd)); return float((cd + np.where(ca >= 0, f - cd, cd - b) * np.sign(ca) * np.abs(ca) ** (2 / sq)).min())
    out = []
    for r in c._rows:
        y, w, f, b, sq = r[:5]
        if y > Jy[0] and rear(f, b, sq) < np.interp(y, Jy, Jd):
            t = float(np.interp(y, Jy, Jd)); lo, hi = b, f - 2.0
            for _ in range(40):
                m = (lo + hi) / 2; lo, hi = (m, hi) if rear(f, m, sq) < t else (lo, m)
            b = lo
        out.append((y, w, f, b) + tuple(r[4:]))
    c._rows0, c._rows, c._jy0 = c._rows, out, Jy[0]; print('JAW', [(round(r[0], 1), round(r0[3], 1), round(r[3], 1)) for r, r0 in zip(out, c._rows0) if r[0] > Jy[0]])


def underjaw(c):
    """下巴底、耳朵底下往里收的那块皮：脸是个后面开口的壳，从背后看得见里面的深描边（发髻两边两块黑）。照壳的后沿左右连起来补上"""
    R = c.R; rr = []
    for y, w, f, b, sq in (r[:5] for r in sorted(c._rows, key=lambda r: r[0]) if r[0] > c._jy0 - 3):
        cd = c.hd + float(((f + b) * .5 - c.hd) * smoothstep(-46, 20, (b - c.hd) / c.sd)); e = ell(c.cx, cd, y, w, f - cd, 0, sq, angs=HANG, rdb=cd - b); k = np.linspace(0, 1, 9)[:, None]; q = e[0] * (1 - k) + e[-1] * k; q[:, 1] = np.maximum(q[:, 1] + .6, -12); rr.append(q)
    c.add(R.loft('jaw_under', [rr[0] + A0([0, 3.0, -7.0])] + rr, Skin(c.SKD, shade=.15), closed=False, out=(0, -1, .4), line=0), 'head')


def head(c, F, T_, X, q):
    """脸、头发照高清重画图；中间分开往两边、往后梳，压着耳朵上沿，后面收到脖子上那个发髻里"""
    R, cx = c.R, c.cx; c.ear_pts = [((495 + (a - 495) * .9) * .9, (660 + (b - 660) * .9) * .9) for a, b in ((552, 700), (555, 660), (548, 610), (535, 572), (517, 551), (498, 546), (478, 549), (458, 560), (442, 585), (434, 620), (435, 660), (445, 695), (463, 720), (488, 748), (515, 768), (540, 770), (553, 750))]
    u0 = soften(c); undo = chinpad(c, 2236, 2300, rp=2.2); c.face_hd(eyes=((717, 1377), (1354, 1377)), chin=2236, dx=30.0, hair=(480, 70), s_eye=1255, s_chin=1966); undo(); u0(); print('TIP', c._dtip, 'hd', c.hd, 'sd', c.sd)
    jaw(c, [(12, 196), (20, 199), (25, 208), (30, 215), (37, 220), (48, 226), (60, 230), (74, 233), (84, 233)])          # 耳垂底下 → 下巴底（侧面高清图量的）
    c.egg(crown=44, hw=82, f=88, b=74, mid=130)
    LT, DK = '#dcdbd6', '#a9a7a2'
    W = sface(c, [(44, 19, 27, 3), (50, 36, 48, 25), (56, 47, 60, 37), (62, 55, 74, 46), (68, 61, 84, 53), (74, 66, 90, 58), (80, 70, 91, 63), (86, 73, 92, 66), (92, 76, 92, 69), (98, 78, 91, 71), (104, 80, 93, 73), (110, 81, 92, 75),
                  (120, 82, 91, 77), (130, 84, 89, 77.5), (140, 85, 85, 76), (150, 77, 79, 72), (160, 68, 71, 66), (170, 64, 62, 60), (180, 59, 52, 52), (190, 51, 44, 45), (200, 42, 38, 39), (210, 34, 33, 34), (220, 28, 28, 30)])          # 150 以下的半宽照背面图耳朵后面那圈头发量（原来照正面量，把耳朵也算进去了，背面看耳朵全被盖住）
    wf = lambda y: float(np.interp(y, [130, 140, 150, 160, 170, 180], [84, 82, 78, 72, 66, 60]))
    dl = lambda y: float(np.interp(y, [44, 60, 150, 190, 216], [14, 14, 13, 8, 4])); pull = lambda T: [(y, w, f, b - dl(y)) for y, w, f, b in T]          # 侧面整个后脑勺比原画（全身侧面）往后多了 12–16，往前收
    W = [(y, w, f, b, 0.0, 2.0, min(w, wf(y)), 0.0) for y, w, f, b in pull(W)]          # 前面那半圈到耳朵这儿收窄（贴着太阳穴），耳朵后面那半圈照原画宽
    H = Hair(c, W, light=LT, dark=DK, ink='#55524f'); L = lambda s, P: [(k, v + s, *r) for k, v, *r in P]; at = lambda v, P: [(cx + a, b) for a, b in (H.xy(v, *p) for p in P)]
    u1 = greyhair(); el = lambda u, v, a, b: [(u + a * math.cos(t), v + b * math.sin(t)) for t in np.linspace(0, 2 * np.pi, 20, endpoint=False)]
    c.hair_hd((480, 70), fit=False, nape=216, sub={'B': [at('B', el(495, 776, 196, 190))], 'S': [at('S', el(160, 727, 140, 165))]}, seeds={v: at(v, [p])[0] for v, p in (('F', (300, 250)), ('S', (500, 300)), ('B', (500, 400)))}); u1();          # sub：头发的图上把画着的发髻挖掉（发髻是另外一块）
    H.light = np.asarray(rgb(LT), F32)
    sfix(c, H, c.hh)                                                               # 以后侧面图的点都换到脸的比例
    bA = lambda x, y: ('v', 'A', 180 - math.degrees(math.asin(min(x / float(H.shape(np.asarray([y], float))[0][0]), .999))), y)          # 背面图量的（离中线 x, y）→ 角度
    S1 = [('v', 'S', u, v) for u, v in ((640, 560), (600, 561), (560, 552), (520, 546), (490, 552), (462, 572), (445, 610), (440, 660), (444, 720), (425, 780), (385, 815))] + [bA(12, 203)]          # 太阳穴 → 压着耳朵上沿 → 耳朵后面往下（侧面图）→ 收到发髻底下（背面图；侧面图的点再往后会都算成正后 180 度，叠成一片竖的）。bA 的角度按这一行头发半宽算：半宽改窄了 x 也要跟着小，不然角度往回折（v7 x=40 在半宽 42 的地方算成 108 度，后脑勺一圈小黑三角）
    FR = [(500, 341), (540, 314), (573, 297), (622, 308), (668, 351), (700, 413), (737, 477), (773, 521), (806, 552)]                                                                          # 额头上的发际线：中分两个拱（脸是照正脸图放的，眉毛比头部图低一点，发际线跟着低 24，不然额头显高），写到太阳穴（再往下是侧面图的，正面图耳朵前那几点按半宽换角度会偏前，下沿往下戳一块）
    E = [('v', 'F', u, v) for u, v in FR] + L('+', S1) + [('t', 'A', 180, 204, 0)] + L('-', S1[::-1]) + [('v', 'F', 1000 - u, v) for u, v in FR[:0:-1]]          # 正后面最低点别比发髻底低（原来 219：中间一条窄舌头，侧面看在发髻和脖子之间戳出一片）
    EX = [R.area('F', H.shadow(E)[0], '#dca184', alpha=.35, soft=.7, nmin=-.5, smooth=False), H.sideburn([(715, 460), (707, 477), (672, 512), (640, 543), (600, 552), (560, 548), (530, 546), (530, 470)])]; c.head(extra=EX); underjaw(c); brow(c, extra=EX); c.ears(k=1.05, fwd=0)
    dk0, H.dark = H.dark, np.asarray(rgb('#bdbbb6'), F32)          # 鬓角后面露出来的里层：太暗的话正面看是耳朵前面一块黑
    H.under(pull(sface(c, [(100, 70, 86, 70), (120, 76, 86, 72), (140, 78, 80, 70), (160, 64, 68, 62), (180, 55, 52, 50), (200, 39, 40, 38), (216, 30, 30, 30)])),
            [('S', *p) for p in ((707, 477), (672, 512), (640, 543), (600, 552), (560, 548), (520, 546), (490, 552), (462, 572), (445, 610))] + [('S', *p) for p in ((440, 648), (444, 708), (425, 768), (385, 803))] + [('B', *p) for p in ((385, 825), (440, 845), (488, 858))], edge=8)          # 下沿比头发的高 2–3；背面最后一点别过中线
    H.dark = dk0; H.mass(E, crown=(0, 2), rows=17, bulge=1.2, t=5.0, clear=(('face', 'brow'), 2.0))
    bun(c, H, LT, DK)
    F._bvh = {}; glasses(c, F, 33.5, 164.5, 23.0, 20.0, r=.8, sq=2.05, col='#8b796b', hi='#cbbcad', back=9.0)
