# 农夫：宽檐草帽（上面捏出一道凹、棕帽带、往下塌的宽帽檐）、帽子底下前面深棕、两边和后面灰白的短发、胡茬；
#   绿格子衬衫（尖领、门襟扣子、袖子卷到胳膊肘上面）、牛仔背带裤（前胸片 + 胸袋 + 铆钉、背带 + 方扣 + 挂钩 + 铜扣、背后 X 形背带和背片、
#   腰头 + 裤袢 + 两边铜扣、前面斜插袋、后面两个贴袋、裤脚翻边）、棕色系带工装靴。照原画三面图 + 高清重画图搭
#   给别人抄的：strawhat()（宽檐草帽）、plaid()（格子布）、dash()（虚线缝线）
import math
import os
import numpy as np
from kit.cast import *
from kit.fit import smooth3
from kit.fine import pch
from kit.figure import catmull
from kit.base import F32, Skin, rgb, smoothstep
from kit.locks import Hair
from people.fit_champ import limp
from people.scientist import G, revers, clean

CR, GR, GD, DEN, DD, DL, CU, BR, SKIN = '#ddd8a6', '#9ea672', '#6f7c55', '#566f88', '#3d5068', '#7c93a8', '#8d9aa5', '#c2a56c', '#e9b791'


def plaid(c, base=CR, mid=GR, dark=GD, step=19.0, w=8.0, y0=262.0, u0=0.0, arm=False, k=1.0):
    """格子布：横、竖两组宽条，交叉的地方更深。身子：竖条按绕身子一圈的弧长；袖子（arm）：沿胳膊、绕胳膊"""
    R, cx = c.R, c.cx; B, M, D = rgb(base), rgb(mid), rgb(dark)
    def bands(v, o): e = np.abs(((v - o) / step + .5) % 1 - .5) * step; return smoothstep(w / 2 + .7, w / 2 - .7, e)
    def layer(ctx, cur):
        x, d, y = R.art(ctx.pos)
        if arm:
            P0, E_, W_ = (A0(c.J[q], float) for q in ('shoulder', 'elbow', 'wrist')); X_ = np.stack([cx + np.abs(x - cx), d, y], 1); L1 = np.linalg.norm(E_ - P0); a1 = (E_ - P0) / L1; a2 = (W_ - E_) / np.linalg.norm(W_ - E_)
            t = (X_ - P0) @ a1; up = t < L1; ax = np.where(up[:, None], a1[None], a2[None]); O = np.where(up[:, None], P0[None], E_[None]); r = X_ - O - ((X_ - O) * ax).sum(1)[:, None] * ax
            ref = np.cross(ax, [0, 0, 1.0]); ref /= np.linalg.norm(ref, axis=1, keepdims=True) + 1e-9; ref2 = np.cross(ax, ref); ang = np.arctan2((r * ref2).sum(1), (r * ref).sum(1))
            v = np.where(up, t, L1 + ((X_ - E_) * a2[None]).sum(1)); u = ang * 30.0
        else: v = y; u = np.arctan2(np.abs(x - cx), d + 4) * 74.0
        h, g = bands(v, y0) * k, bands(u, u0 + step * .5) * k; o = B * (1 - h)[:, None] + M * h[:, None]; o = o * (1 - g * .9)[:, None] + M * (g * .9)[:, None]
        o = o * (1 - h * g)[:, None] + D * (h * g)[:, None]; return (cur * 0 + o).astype(F32)
    return layer


def dash(R, view, pts, col, w=1.0, per=5.0, on=.55, both=False, alpha=.85, nmin=.12, soft=.35):
    """虚线缝线：沿曲线每 per 像素一段，on 是实的那一截占多少"""
    C = rgb(col); P = np.asarray(pts, float); P = catmull(P, max(12, len(P) * 6)) if len(P) > 2 else P; seg = np.linalg.norm(np.diff(P, axis=0), axis=1); s0 = np.concatenate([[0], np.cumsum(seg)])
    box = (P[:, 0].min() - w * 2, P[:, 1].min() - w * 2, P[:, 0].max() + w * 2, P[:, 1].max() + w * 2)
    def shape(us, vs):
        b = np.full(len(us), 1e9); ss = np.zeros(len(us))
        for i in range(len(P) - 1):
            ax, ay = P[i]; ex, ey = P[i + 1] - P[i]; l2 = max(ex * ex + ey * ey, 1e-9); t = np.clip(((us - ax) * ex + (vs - ay) * ey) / l2, 0, 1); d2 = (us - ax - ex * t) ** 2 + (vs - ay - ey * t) ** 2; q = d2 < b; b = np.where(q, d2, b); ss = np.where(q, s0[i] + t * seg[i], ss)
        return (1 - smoothstep(-soft, soft, np.sqrt(b) - w * .5)) * smoothstep(on + .08, on - .08, (ss / per) % 1)
    def layer(ctx, cur): m = R._mask(ctx, view, shape, box, both, nmin, alpha, None)[:, None]; return cur * (1 - m) + C * m
    return layer


def strawhat(c, F):
    """宽檐草帽：帽身前低后高地往后仰（前面帽圈 y≈97、后面 121），顶上像个圆垫、中间前后一道浅凹；棕帽带；帽檐一圈往下塌（前沿 110、两边 131、后沿 152），边上有点毛"""
    R, cx = c.R, c.cx; n = 96; th = np.linspace(0, 2 * np.pi, n, endpoint=False); s, co = np.sin(th), np.cos(th)
    ring = lambda w, lf, lb, yc, t, dc=0.0: np.stack([cx + w * s, dc + np.where(co >= 0, lf, lb) * co, yc - t * co], 1)
    ST, SD, SL, INK = rgb('#e1c385'), rgb('#b8925a'), rgb('#f0dba6'), rgb('#9b7646')
    def weave(rows, per, a=.38, on=.26, flat=False, keep_=.42):
        def f(ctx, cur):
            u, v = ctx.uv[:, 0] * rows, ctx.uv[:, 1] * per; r_ = np.floor(u); ph = (np.sin(r_ * 12.99 + 3.1) * 437.58) % 1; t = (v + ph) % 1; cell = np.floor(v + ph); keep = ((np.sin(r_ * 7.13 + cell * 3.71) * 913.7) % 1) > keep_
            fr = u % 1; m = (smoothstep(.32, .42, fr) * smoothstep(.68, .58, fr) * smoothstep(.5, .36, np.abs(t - .5)) if flat else smoothstep(.12, .3, fr) * smoothstep(.88, .7, fr) * smoothstep(on, on * .55, np.abs(t - .5))) * keep * a; return (cur * (1 - m[:, None]) + INK * m[:, None]).astype(F32)
        return f
    def light(ctx, cur):
        nz = ctx.nrm[:, 2]; o = cur + (SD - cur) * (smoothstep(.1, -.6, -nz) * .0 + smoothstep(-.2, -.9, ctx.nrm[:, 1] * 0 + nz * -1) * .0)[:, None]; return o.astype(F32)
    # 帽身：帽圈 → 往上收 → 顶上的肩 → 圆垫一样的顶（中间一道凹）
    C = [(59.5, 70, 69, 107, 8.5), (58.5, 68, 67.5, 100.5, 8.5), (57, 65, 66, 94, 8.5), (54, 60, 65.5, 82, 8), (50.5, 55.5, 63.5, 71, 7.5), (46, 50, 61, 62, 7), (40.5, 45, 58, 55.5, 6.5), (35.5, 39.5, 52.5, 50.5, 6)]
    rr = [ring(*q) for q in C]
    for (w, lf, lb, yc, t), dz in (((27, 30, 41, 46.5, 4.5), 2.4), ((15, 17, 23, 45, 3.5), 3.4)):
        p = ring(w, lf, lb, yc, t); p[:, 2] += dz * np.exp(-((p[:, 0] - cx) / 9) ** 2); rr.append(p)
    top = A0([cx, -3.0, 48.5])
    def crown(ctx, cur):
        x, d, y = R.art(ctx.pos); nz = -ctx.nrm[:, 2]; o = cur * (1 - (smoothstep(.2, .95, nz) * .0))[:, None]; o = o + (SL - o) * (smoothstep(.45, .95, nz) * .45)[:, None]; o = o + (SD - o) * (smoothstep(-.1, .5, -ctx.nrm[:, 1]) * smoothstep(80, 110, y) * .25)[:, None]; return o.astype(F32)
    F.add(R.loft('hat', rr, Skin(ST, crown, weave(30, 46, .42, flat=True, keep_=.55), shade=.3), cap1=top, dense=1.2, line=.55), 'head')
    # 帽带：贴在帽圈外面一圈，上下两道深边
    BD = rgb('#8c6a49'); band = [ring(58.2, 68.7, 67.7, 107.2, 8.5), ring(60.3, 70.8, 69.8, 106.2, 8.5), ring(59.1, 68.1, 69.0, 94.4, 8.5), ring(57.1, 64.4, 65.4, 94.8, 8.5)]
    def bp(ctx, cur): v = ctx.uv[:, 0]; e = (smoothstep(.40, .33, v) * smoothstep(.20, .27, v) * .0 + smoothstep(.2, .32, v) * smoothstep(.6, .5, v) * 0); x, d, y = R.art(ctx.pos); hl = smoothstep(.5, .95, -ctx.nrm[:, 2]) * .25; return (cur + (rgb('#b08c66') - cur) * hl[:, None]).astype(F32)
    F.add(R.loft('hat_band', band, Skin(BD, bp, shade=.3), dense=1.2, line=.5), 'head')
    # 帽檐：上面一层 + 底下一层（厚 2.6），边上一圈小毛刺
    rough = 1 + .010 * np.sin(th * 7 + .7) + .006 * np.sin(th * 19 + 2.1)
    def brim(k, dz):
        w = 59 + (118 - 59) * k; lf = 70 + (126 - 70) * k; lb = 69 + (120 - 69) * k; e = k ** 1.12; yc = 107 + (128 - 107) * e; t = 8.5 + (24 - 8.5) * e
        p = ring(w, lf, lb, yc, t); g = rough if k > .95 else 1.0; p[:, 0] = cx + (p[:, 0] - cx) * g; p[:, 1] = p[:, 1] * g; p[:, 2] += dz + 1.4 * np.sin(th * 3 + .4) * k ** 2 + 14 * k ** 2 * np.clip(-co, 0, 1) * s ** 2; return p
    K = (0, .18, .4, .62, .82, .95, 1.0)
    def bm(ctx, cur):
        u = ctx.uv[:, 0]; un = smoothstep(.47, .53, u); x, d, y = R.art(ctx.pos); o = cur + (SD - cur) * (un * .62)[:, None]; o = o + (SL - o) * ((1 - un) * smoothstep(.55, .95, -ctx.nrm[:, 2]) * .35)[:, None]; return o.astype(F32)
    F.add(R.loft('hat_brim', [brim(k, 0) for k in K] + [brim(k, 2.6) for k in K[::-1]], Skin(ST, bm, weave(14, 80, .30, .22, keep_=.62), shade=.28), dense=1.2, line=.55), 'head')


def head(c, F, T_, X, q):
    """脸、耳朵、头发照高清重画图；头发帽子底下只露一圈：前面一点刘海、两鬓、耳朵后面、后脑勺推到后颈（一排小尖）"""
    R, cx = c.R, c.cx; E_ = ((437, 428), (410, 437), (395, 460), (388, 493), (392, 527), (408, 553), (433, 572), (460, 577), (475, 560), (481, 530), (480, 500), (475, 467), (460, 440))
    c.ear_pts = [((435 + (a - 435) * .88) * .9, (503 + (b - 503) * .88) * .9) for a, b in E_]
    c.face_hd(eyes=((840, 993), (1208, 993)), chin=1592, dx=23.8, s_eye=958, s_chin=1509); c.egg(crown=58, hw=55, f=64, b=58, mid=126)
    LT, DK = '#6f5b4c', '#4a382e'
    W = [(96, 53, 67, 57), (106, 55.5, 70.5, 59.5), (116, 57.5, 72, 61), (128, 58.5, 71, 61.5), (140, 58, 68, 61), (152, 56.5, 63.5, 59), (164, 53.5, 60.5, 55.5), (175, 49.5, 57, 50.5), (184, 45, 53.5, 46), (192, 39.5, 49.5, 41), (198, 34, 46, 36)]
    H = Hair(c, W, light=LT, dark=DK, ink='#2a211c'); at = lambda v, P: [(cx + a, b) for a, b in (H.xy(v, *p) for p in P)]; L = lambda s, P: [(k, v + s, *r) for k, v, *r in P]
    cut = {'F': [(0, 600), (240, 585), (258, 470), (275, 395), (300, 355), (340, 318), (500, 304), (660, 318), (700, 355), (725, 395), (742, 470), (760, 585), (1000, 600), (1000, -200), (0, -200)],
           'S': [(-100, 495), (37, 485), (250, 430), (500, 405), (733, 390), (980, 342), (1100, 342), (1100, -200), (-100, -200)],
           'B': [(0, 430), (35, 405), (200, 455), (300, 482), (500, 497), (700, 482), (800, 455), (965, 405), (1000, 430), (1000, -200), (0, -200)]}
    c.hair_hd((461, 128), fit=False, nape=196, sub={v: [at(v, P)] for v, P in cut.items()}, seeds={v: at(v, [p])[0] for v, p in (('F', (300, 420)), ('S', (320, 520)), ('B', (500, 560)))}); H.light = np.asarray(rgb(LT), F32)
    # 正面图是棕头发、侧面和背面图画成灰的：侧、背往棕里带一点，接得上
    BRN = np.asarray(rgb('#6a5142'), F32); BRN = BRN / BRN.mean()
    for v, k in (('S', .6), ('B', .4)): f = c.hh.f[v]; c.hh.f[v] = (f * (1 - k) + f.mean(-1, keepdims=True) * BRN * k).astype(F32)
    c.hh.f['F'] = (c.hh.f['F'] * .55 + np.asarray(rgb('#6f5445'), F32) * .45).astype(F32)          # 正面图帽檐底下那圈影子把头发压得快成黑的了，提亮一点
    # 鬓角下半截只画在皮肤上（sideburn），头发壳到耳朵上沿就收，不然侧面看翘出一片
    S1 = [('v', 'S', 563, 362), ('v', 'S', 533, 407), ('v', 'S', 510, 440), ('v', 'S', 486, 446), ('v', 'S', 437, 426), ('v', 'S', 397, 455), ('v', 'S', 392, 530), ('v', 'S', 418, 566), ('v', 'S', 385, 592), ('v', 'S', 348, 612)]
    BK = [('v', 'B', 373, 606), ('t', 'B', 402, 642, 1), ('v', 'B', 432, 628), ('t', 'B', 466, 648, 1), ('v', 'B', 500, 636), ('t', 'B', 534, 648, 1), ('v', 'B', 568, 628), ('t', 'B', 598, 642, 1), ('v', 'B', 627, 606)]
    # 帽檐底下露出来的三绺刘海 + 两鬓盖到耳朵上沿（照正面高清图；左右两鬓一样，翻过去）
    TP = [(632, 316), (658, 350), (680, 395), (700, 440), (716, 474)]; FL = lambda P: [('v', 'F', u, w) for u, w in P]; S1 = S1[2:]
    E = [('v', 'F', 512, 326), ('t', 'F', 566, 360, 1.2), ('v', 'F', 575, 328), ('t', 'F', 591, 341, .8), ('v', 'F', 602, 314)] + FL(TP) + L('+', S1) + BK + L('-', S1[::-1]) + FL([(1000 - u, w) for u, w in TP[::-1]]) + [('v', 'F', 432, 316), ('t', 'F', 499, 362, 1.4)]
    c.head(extra=[H.sideburn([(565, 362), (530, 410), (512, 470), (511, 512), (483, 505), (476, 460), (490, 420), (520, 370)])]); c.ears(k=1.16, fwd=7); H.tuck(150, 190, amt=10)
    H.mass(E, crown=(0, 1), rows=12, low=4, clear=(('face',), 1.8))
    strawhat(c, F)


def build():
    c = Cast('farmer', tex=int(os.environ.get('ECHO_TEX', 2048)), side=505); c.skin('#ecbd99', '#cf9572')
    c.body(chin=224.7, eye=150, hw=45, sh=(603, -22, 275), el=(652, -8, 428), wr=(671, 43, 540), tip=(670, 50, 624), hip=(561, 578), knee=(576, 748), ankle=(586, -24, 912), waist=462, crotch=606, nb=240, rarm=27, rleg=44)
    g = G(c); F, T_, R, cx, X, q = g.F, g.T, g.R, g.cx, g.X, g.q; side = lambda x, d, y: d; print('CX', cx, 'hd', c.hd)
    head(c, F, T_, X, q)
    # ---------- 格子衬衫：身子（领口 V 开到 285）、门襟、扣子 ----------
    T = [(226, 31, 30, 58, 2.0), (234, 48, 37, 66, 2.0), (242, 68, 42, 73, 2.0), (250, 86, 45, 78, 2.05), (258, 98, 47, 82, 2.1), (268, 103, 50, 85, 2.15), (282, 103, 55, 88, 2.2), (300, 102, 60, 89, 2.25), (320, 100, 66, 88, 2.3), (345, 98.5, 71, 87, 2.3), (370, 97, 75, 83, 2.3), (400, 95, 77, 79, 2.3), (430, 93.5, 77, 77, 2.3), (460, 93, 75, 74, 2.3), (480, 94, 74, 74, 2.3)]
    OP = [(226, 25), (238, 19), (252, 12), (264, 5.5), (272, 1.8), (278, .5), (300, .4), (480, .4)]
    tilt = lambda d, y: pch([(-80, -14), (-50, -11), (-20, -4), (10, 0), (80, 0)], d, 1) * smoothstep(262, 226, y)
    SM = c.flat(CR, plaid(c), shade=.25); F.coat('shirt', T, SM, 226, 478, rows=36, n=64, open=OP, lining='#c9c494', lip=4.0, tilt=tilt)
    c.neck(r=22.5, to=294, chest=46, up=40)
    PM = c.flat(CR, plaid(c), R.line('F', [(X(516.5), 280), (X(516.5), 330)], '#7f8660', .8, taper=.05, smooth=False), shade=.25)
    F.patch('placket', q([(507, 279), (511.5, 275), (516, 270), (518.5, 270), (518.5, 300), (518.5, 320), (505, 320), (505, 300)]), 1.4, ('shirt',), PM, 'coat', both=False, rnd=1.2, bev=.8, grid=6, line=.42, sink=1.0)
    F._bvh = {}; g.button('sb0', X(512), 289, ('placket',), r=3.5, t=1.7, col='#e9e3c4', dark='#8d8a6a', mode='coat')
    # 尖领：领角在 (±55, 273)，领面盖到肩上，后面立在脖子上
    p, _ = revers(g, [[(531, 40, 258), (531.5, 42, 253), (533.5, 43.5, 250.5), (549, 44, 261.5), (566, 43, 273.5)],
                      [(538, 31, 246), (539, 33, 237), (541, 34.5, 230), (557, 35, 243), (572, 35, 258)],
                      [(545, 9, 238), (546, 9, 221), (548, 9, 211), (557, 8, 224), (563, 6, 238)],
                      [(540, -28, 234), (540, -30, 214), (542, -33, 204), (550, -39, 214), (555, -44, 228)],
                      [(527, -40, 231), (527, -43, 208), (529, -46, 199), (534, -51, 209), (538, -55, 223)],
                      [(511.5, -43, 229), (511.5, -46, 207), (511.5, -49, 197), (511.5, -54, 206), (511.5, -57, 220)]], CR, '#b8b384', ink='#5b6146', name='collar')
    p.skin.layers.insert(0, plaid(c, step=15.0, w=6.0))
    # ---------- 袖子（卷到胳膊肘上）、卷起来那一圈、小臂、手 ----------
    ST = [((597, 250), (598, 298), -22, 22), ((613, 253), (599, 312), -23, 32), ((626, 262), (600, 325), -23, 38), ((636, 275), (601, 337), -23, 41.5), ((644, 293), (601, 349), -22, 43), ((650, 314), (601, 358), -21, 43), ((657, 340), (602, 369), -18, 43), ((663, 362), (603, 382), -14, 42.5), ((670, 382), (605, 394), -10, 42), ((676, 398), (606, 405), -8, 41)]
    F.tube('sleeve', g.S(ST), c.flat(CR, plaid(c, arm=True, y0=0.0), shade=.25), 'sleeve', n=34, rows=34, cap0=True)
    CS = [((672, 396), (607, 402), -8, 38), ((679, 397), (604, 403), -8, 42), ((684, 405), (603, 412), -8, 44), ((688, 420), (605, 428), -7, 44.5), ((690, 437), (608, 444), -6, 44), ((690, 450), (612, 454), -5, 42), ((686, 456), (618, 459), -4, 37), ((680, 452), (624, 456), -4, 32)]
    F.tube('roll', g.S(CS), c.flat(CR, plaid(c, arm=True, y0=4.0, step=17.0), shade=.28), 'arm', n=34, rows=22)
    # 小臂背面也用正面图（背面图那条亮带太硬）
    AM = F.pic(SKIN, '#d59c78', parts=('arm',), views='F', side=side, tol=.16, no=(CR, GR, DEN, '#c2a56c', '#ffffff', '#f2f2f0'), edge=3.6)
    AR = [((683, 448), (628, 454), 2, 26), ((685, 462), (634, 468), 8, 25.5), ((686, 480), (640, 486), 16, 24.5), ((687, 500), (646, 505), 25, 23.5), ((689, 520), (650, 523), 35, 22.5), ((690, 533), (653, 535), 41, 21), ((690, 543), (655, 544), 45, 19.5)]
    F.tube('arm', g.S(AR), AM, 'arm', n=26, rows=16)
    T_.hand((X(671), 44, 541), (X(670), 50, 624), s=.98, sk=SKIN, dark='#d09272')
    for p_ in c.P.parts:
        if p_.name.split('_')[0] in ('arm', 'hand'): y_ = R.art(np.asarray(p_.v))[2]; p_.line = p_.line * (smoothstep(537, 527, y_) if p_.name.startswith('arm') else smoothstep(545, 557, y_))
    # ---------- 背带裤：胯和裤腿、前胸片、背片、胸袋 ----------
    NO = (CR, GR, GD, SKIN, BR, '#8a6a4c', '#e7c48f')
    dn = F.pic(DEN, DD, DL, parts=('pelvis', 'leg', 'bib', 'back'), no=NO, tol=.3, side=side, edge=2.6)
    PL = [(458, 93.5, 76, 74, 2.35), (476, 96.5, 77, 75, 2.35), (496, 99.5, 77, 78, 2.35), (516, 102, 76.5, 82, 2.35), (536, 104, 76, 84, 2.35), (556, 105, 76, 82, 2.35), (576, 106, 77, 77, 2.35), (594, 106, 78, 71, 2.35)]
    LR = [(y, X(x), w, d, f, b) for y, x, w, d, f, b in [(612, 567, 52, 3, 63, 65), (630, 568.5, 51, 1.5, 61, 62), (650, 570, 49.5, 0, 59.5, 60), (675, 572, 47.5, 0, 57, 57), (700, 574.5, 45.5, 0, 54.5, 54.5), (725, 576.5, 45, 0, 53, 53), (748, 577, 43.5, -3, 53.5, 53.5), (775, 579, 43, -9, 51, 51), (800, 580.5, 43.5, -15, 50.5, 50.5), (825, 582, 42.5, -16.5, 49.5, 49.5), (850, 584, 41, -17, 47.5, 47.5), (875, 584.5, 41, -18.5, 47, 47), (895, 585.5, 41, -19.5, 47, 47), (912, 586, 41.5, -20, 47.5, 47.5)]]
    F.pants(dn, PL, LR, 606, end=4.0, sag=(870, 18))
    BP = q([(450, 322), (511.5, 321.5), (573, 322), (582, 323.5), (586, 335), (590, 362), (594, 390), (597, 420), (600, 445), (602, 468), (421, 468), (424, 445), (427, 420), (430, 390), (433, 362), (437, 335), (441, 323.5)]); F._bvh = {}
    F.patch('bib', BP, 3.0, ('shirt',), dn, 'torso', both=False, rnd=3.0, bev=1.5, grid=6.5, line=.6, sink=2.0)
    KP = q([(468, 346), (511.5, 314), (555, 346), (563, 366), (576, 390), (592, 414), (605, 434), (612, 452), (612, 470), (411, 470), (411, 452), (418, 434), (431, 414), (447, 390), (460, 366)])
    F.patch('back', KP, 3.0, ('shirt',), dn, 'torso', ang=180, both=False, rnd=2.5, bev=1.5, grid=6.5, line=.6, sink=2.0)
    F._bvh = {}; pk = F.pic(DEN, DD, DL, parts=('pocket',), no=NO, tol=.25, edge=2.2, side=side)
    F.patch('pocket', q([(455, 356), (511.5, 357), (568, 356), (567.5, 421), (560, 431), (463, 431), (455.5, 421)]), 2.0, ('bib',), pk, 'torso', both=False, rnd=2.4, line=.5)
    for x in (459.5, 563.5): g.button('rivet', X(x), 361, ('pocket',), r=2.4, t=1.4, col=BR, dark='#86683c')
    F.patch('hippocket', q([(543, 512), (610, 509), (607, 572), (580, 586), (549, 576)]), 1.8, ('pelvis', 'leg'), F.pic(DEN, DD, DL, parts=('hippocket',), no=NO, tol=.25, edge=2.2, side=side), 'pants', ang=180, both=True, rnd=2.0, line=.45)
    # ---------- 腰头、裤袢、两边铜扣 ----------
    OT = c.T; c.T = [(y, w + 2.2, f + 2.2, b + 2.2, e) for y, w, f, b, e in PL[:4]]
    BM = F.pic(DEN, DD, DL, parts=('waist',), no=NO, tol=.25, edge=2.4, side=side); T_.girdle('waist', BM, lambda x, d: 466.5 + 3.5 * smoothstep(-30, 60, d), 24, t=2.6)
    F._bvh = {}; lp = lambda: F.pic(DEN, DD, DL, parts=('loop',), tol=.25, edge=1.8)
    F.patch('loop', q([(561.5, 455), (569.5, 455), (569.5, 487), (561.5, 487)]), 2.2, ('waist', 'pelvis', 'bib'), lp(), 'hips', both=True, rnd=1.4, grid=5, line=.5, flat_=1.0)
    F.patch('loopb', q([(578, 450), (586, 450), (586, 478), (578, 478)]), 2.2, ('waist', 'pelvis', 'back'), c.flat('#566f88', shade=.2), 'hips', ang=180, both=True, rnd=1.4, grid=5, line=.5, flat_=1.0)
    F.patch('loopc', q([(507, 450), (516, 450), (516, 478), (507, 478)]), 2.2, ('waist', 'pelvis', 'back'), c.flat('#566f88', shade=.2), 'hips', ang=180, both=False, rnd=1.4, grid=5, line=.5, flat_=1.0)
    for y, a in ((466, 62), (497, 63)): g.button(f'side{y}', cx, y, ('waist', 'pelvis'), r=5.2, t=2.4, col=BR, dark='#86683c', ang=a, mode='hips', both=True)
    c.T = OT
    # ---------- 背带：从胸前的铜扣翻过肩膀到背后，在背后交叉；方扣、挂钩 ----------
    sn = ('shirt', 'sleeve'); PN = [g.seat('s', X(x), y, sn, 2.8) for x, y in ((577, 314), (578, 302), (579.5, 290), (581, 278), (583, 266), (585, 254))] + [g.above(sn, X(x), d, 3.2) for x, d in ((586, 34), (586.5, 20), (586.5, 6), (586, -8), (585, -22), (583.5, -36))] + [g.seat('s', X(1023 - x), y, sn, 3.4, 180) for x, y in ((580, 248), (572, 257), (562, 269), (550, 283), (538, 297), (526, 310), (517, 320), (512, 326))]
    P, O_ = smooth3(A0([p_ for p_, _ in PN]), 1), smooth3(A0([n_ for _, n_ in PN]), 4); O_ = [tuple(v / np.linalg.norm(v)) for v in O_]; P = [tuple(p_) for p_ in P]
    stc = rgb('#c9b88e'); SW = c.flat(DEN, lambda ctx, cur: (lambda v: cur * (1 - v) + stc * v)((((np.abs(ctx.uv[:, 1] - .2) < .02) | (np.abs(ctx.uv[:, 1] - .8) < .02)) & ((ctx.uv[:, 0] * 60) % 1 < .6)).astype(F32)[:, None] * .8), shade=.28)
    F.strip('strap', P, 20, 3.0, SW, 'chest', out=O_, n=40, both=True, sec=10, line=.5)
    F._bvh = {}; uu = np.arange(550, 612, .5); hp, _ = F.drop(('strap',), X(uu), np.full(len(uu), 281.0)); ok = uu[~np.isnan(hp[:, 0]) & (np.nan_to_num(hp[:, 1], nan=-99) > 0)]; o, n_ = g.seat('s', X((ok.min() + ok.max()) / 2), 281, ('strap',), 1.6); T_.frame('slide', tuple(o), (1, 0, 0), (0, .12, -1), 13.5, 8.2, 1.5, BR, 'chest', both=True)
    k = [g.seat('h', X(x), y, ('shirt', 'bib', 'strap'), 2.8)[0] for x, y in ((578, 304), (586, 309), (585, 316), (577, 322), (575, 329), (568, 334), (562, 329), (561, 322), (565, 315), (570, 308))]
    F.hoop('hookR', k, 1.3, c.flat(BR, shade=.3), 'chest', line=.3); F.hoop('hookL', [A0([2 * cx - p_[0], p_[1], p_[2]]) for p_ in k][::-1], 1.3, c.flat(BR, shade=.3), 'chest', line=.3)
    F._bvh = {}; g.button('stud', X(571), 334, ('bib',), r=5.4, t=4.6, col=BR, dark='#86683c', mode='chest', both=True)
    # ---------- 裤脚翻边、工装靴 ----------
    an = np.linspace(0, 2 * np.pi, 40, endpoint=False); sa, ca = np.sin(an), np.cos(an)
    cuf = lambda w, f, yc, dz: np.stack([X(586) + w * sa, -20 + f * ca, yc + 11 * -ca + dz], 1)
    CM = c.flat(CU, R.band('u', .45, .55, '#6f7f8c', soft=.6), shade=.26)
    F.add(R.loft('turnup', [cuf(40.5, 46.5, 890, 0), cuf(44, 50, 889, 0), cuf(44.5, 50.5, 902, 0), cuf(44, 50, 914, 0), cuf(41, 47, 915, 0)], CM, dense=1.0, line=.5), 'pants', both=True)
    T_.workboot((X(586), -24), turn=18, shift=10, col='#7a5a40', dark='#503a2a', sole='#3e2f27', lace='#5d4433', ink='#2a1c14', cuffs=False, ey=(906, 940), w=27.5, up=892)
    limp(c.P.body); clean(c, 'shirt', 'placket', 'collar', 'sleeve', 'roll')
    return g.done()
