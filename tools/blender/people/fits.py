# 换装：每套衣服一个没有头的身子（脖子往下），游戏里和人的头拼起来（people3d.js 的 dress）。照 art/people/cut/fitXxx.png 搭，数字是原画里的像素
# blender … person.py -- fitFarm fitTrack …       一个函数一套，名字和 wardrobe.js 的 LIST 一样
import math
import numpy as np
from kit.cast import *
from kit import outfit

SK, SKD = '#ffe1c8', '#e6ab90'
th = np.linspace(0, 2 * math.pi, 8, endpoint=False)


def F(id_, tex=512, **j):
    """十二张原画都是同一个身子；j：个别关节不一样的"""
    c = Cast('fit' + id_, tex=tex, keepTop=True); c.skin(SK, SKD); J = dict(chin=226, eye=158.5, hw=46, sh=(586, 288), el=(626, 404), wr=(656, 522), tip=(672, 600), hip=(553, 575), knee=(571, 745), ankle=(573, -14, 905), waist=440, crotch=578, nb=246, rarm=25, rleg=42, hd=2)
    J.update(j); c.body(**J); return c


def tor(c, y1, w, f=None, b=None, neck=(32, 23, 36)):
    """上衣的面：肩膀往上收到脖子根"""
    c.auto_torso(242, y1, w, shy=288, f=f or [(288, 52), (340, 57), (440, 59), (y1, 62)], b=b or [(288, 51), (340, 56), (430, 52), (y1, 62)]); 
    k = [q for q in c.T if q[0] >= 287]; w0, f0, b0 = k[0][1:4]; c.T = [(238, neck[0], neck[1], -neck[2], 2.0), (248, w0 * .52, f0 * .50, b0 * .78, 2.0), (256, w0 * .70, f0 * .64, b0 * .86, 2.05), (266, w0 * .87, f0 * .79, b0 * .92, 2.15)] + k; return c


def stripes(c, y0, step, w, col, axis='y', alpha=1.0):
    """横条纹：axis 'y' 按高度，'a' 沿着胳膊（从肩到手腕的像素）"""
    C = rgb(col); S, E, W = (A0(c.J[k], float) for k in ('shoulder', 'elbow', 'wrist')); L1 = np.linalg.norm(E - S); u1, u2 = (E - S) / L1, (W - E) / np.linalg.norm(W - E)

    def layer(ctx, cur):
        x, d, y = c.R.art(ctx.pos); q = y
        if axis == 'a': P = np.stack([c.cx + np.abs(x - c.cx), d, y], 1); a = (P - S) @ u1; q = np.where(a < L1, a, L1 + (P - E) @ u2)
        v = np.abs(((q - y0) / step + .5) % 1 - .5) * step; m = ((1 - smoothstep(w / 2 - .7, w / 2 + .7, v)) * alpha)[:, None]
        return cur * (1 - m) + C * m
    return layer


def neckband(c, mat, y0, dip, h=9, off=1.0, name='neckband'):
    """圆领口的一圈边（上衣 top(y0, dip) 的上沿）"""
    q = lambda y, o, k=0: c.ring(y, o, 24, dip=dip + k); return c.add(c.R.loft(name, [q(y0 + h, off, 1), q(y0 + h - 1, off + 1.6, 1), q(y0 + 1, off, 0), q(y0 - 1, off - 3), q(y0 + 5, off - 7)], mat, line=.45), 'torso')


def wide(c, y0, y1, n=6, pad=0.0, cap=None):
    """从原画量裤腿；没有侧面图，前后照正面的宽度估；cap (y, 半宽)：这个高度往下最多这么宽（塞进靴子里）"""
    o = [(y, cx, w, d, w * float(np.interp(y, [600, 900], [1.18, 1.10])), w * float(np.interp(y, [600, 760, 900], [1.28, 1.22, 1.12]))) for y, cx, w, d, f, b in c.leg_rows(y0, y1, n, pad=pad)]
    if cap: o = [(y, cx, min(w, cap[1]), d, min(f, cap[1] * 1.1), min(b, cap[1] * 1.1)) if y >= cap[0] else (y, cx, w, d, f, b) for y, cx, w, d, f, b in o]
    return o


def pants(c, mat, w, rows, f=None, b=None, end=5, mat2=None, name='leg'):
    """裤子：w [(y, 半宽)…] 从裤腰到裆；rows 裤腿"""
    n = len(w); c.pelvis(mat, w, f=f or list(np.linspace(57, 64, n)), b=b or list(np.linspace(55, 69, n))); return c.legs(mat2 or mat, rows, end=end, name=name)


def knees(c, col, ankle=True, hip=True, alpha=.85):
    """裤子上的几道褶：膝盖两边、裤脚、胯（照原画那几笔）"""
    A = lambda p: c.R.area('F', p, col, both=True, alpha=alpha); L = [A([(533, 736), (549, 750), (566, 767), (552, 762), (534, 768)]), A([(608, 728), (592, 748), (580, 768), (594, 760), (607, 764)]), A([(562, 782), (573, 776), (586, 781), (574, 788)])]
    if ankle: L += [A([(545, 862), (560, 874), (580, 870), (602, 852), (592, 874), (568, 884), (546, 878)]), A([(566, 838), (584, 832), (600, 820), (592, 838), (578, 844)])]
    if hip: L += [A([(518, 590), (532, 600), (556, 606), (540, 612), (524, 626)]), A([(516, 600), (522, 660), (530, 730), (518, 700)])]
    return L


def bare(c, t0):
    """短袖下面露出来的胳膊，到手腕细下去"""
    c.bare_arm(t0=t0, r=[(.3, 20, 20), (.45, 19.5, 19), (.6, 18, 18), (.75, 16, 16.5), (.9, 12.8, 13.2), (1.0, 10.6, 11)])


def disc(c, name, x, y, d, r, t, mat, mode='torso', n=8, both=False, back=False):
    """扣子"""
    s = -1 if back else 1; q = lambda k, o: np.stack([x + (e := ell(0, 0, 0, r * k, r * k, n))[:, 0], np.full(n, d + s * o), y - e[:, 1]], 1)
    return c.add(c.R.loft(name, [q(1, 0), q(1, t * .6), q(.6, t)], mat, cap1=True, line=.35), mode, both=both)


# ---------- 背带裤 ----------
def farm():
    c = F('Farm'); R, cx = c.R, c.cx
    tor(c, 470, [(288, 79), (350, 81), (420, 83), (470, 86)], b=[(288, 50), (340, 55), (430, 50), (470, 54)])
    CR, RD = '#f5ead4', '#cb5f50'
    c.yoke(290); nk = lambda x, d, y: np.minimum(((x - cx) / 40) ** 2, 1) * 14 + (1 - np.clip((d + 12) / 40, 0, 1)) * 14; c.top(c.flat(CR, stripes(c, 249, 23, 8.5, RD), R.band('y', 0, 275, '#f1e4c8', soft=.5, wave=nk), R.band('y', 273.6, 275.4, '#a98f66', soft=.4, wave=nk)), 246, 470, dip=14, name='shirt')
    SL = lambda: c.flat(CR, stripes(c, 14, 23, 8.5, RD, 'a')); c.sleeves(SL(), t1=.58, cuff=(SL(), 22, 3)); bare(c, .45); c.hands()
    DN, DD, DL, ST = '#5c7fa8', '#476690', '#7d9cc0', '#e3cfa2'; lin = lambda v, p, w=1.5, col=ST, **k: R.line(v, p, col, w, taper=.1, **k)
    den = lambda *L: c.mat((470, 640), show=DN, sh=(.86, .94), clip=(320, 560), extra=list(L), lw=(.2, .3))
    fly = [lin('F', [(512, 462), (512, 520), (505, 545)], 1.2), R.line('F', [(516, 462), (516, 550), (500, 556)], DD, 1.5, taper=.1), lin('F', [(424, 492), (431, 505), (424, 530)], 1.3, both=True), lin('F', [(415, 470), (470, 470), (cx, 470)], 1.2, both=True)]
    rows = wide(c, 606, 846, 6); q = rows[-1]; CU = '#9db1c6'
    pants(c, den(*fly, *knees(c, '#4f7099'), lin('B', [(430, 500), (430, 552), (452, 566), (474, 552), (474, 500), (430, 500)], 1.3, both=True, smooth=False)), [(452, 85), (470, 88), (505, 93), (540, 97), (566, 98)], rows, f=[61, 62, 63, 64, 64], b=[58, 61, 68, 71, 70], end=0)
    c.legs(c.flat(CU, R.band('y', 886, 900, '#7f95ad', soft=1.2), R.line('F', [(540, 852), (572, 856), (606, 852)], '#6c829b', 1.2, both=True, taper=.1)), [(846, q[1], q[2] - 3, q[3], q[4] - 3, q[5] - 3), (849, q[1], q[2] + 4, q[3], q[4] + 4, q[5] + 4), (886, q[1] + 2, q[2] + 5, q[3], q[4] + 5, q[5] + 5), (890, q[1] + 2, q[2] + 1, q[3], q[4] + 1, q[5] + 1)], join=False, end=12, name='cuff')
    pk = [(464, 366), (560, 366), (560, 418), (551, 430), (473, 430), (464, 418)]
    bib = c.flat(DN, R.area('F', pk, DL, alpha=.4, smooth=False), R.line('F', pk + pk[:1], '#34506f', 1.8, taper=.1, smooth=False), *[lin('F', p, w, smooth=False) for p, w in (([(468, 373), (556, 373)], 1.3), ([(487, 378), (487, 423)], 1.2), ([(537, 378), (537, 423)], 1.2), ([(450, 333), (574, 333)], 1.3), ([(cx, 336), (cx, 362)], 1.1))], R.band('y', 452, 480, DD, soft=1.5, alpha=.5), shade=.35)
    c.panel(bib, [(324, 60), (340, 61), (370, 64), (410, 73), (440, 82), (462, 85)], off=4.5, n=13)
    c.panel(c.flat(DN, lin('B', [(470, 352), (554, 352)], 1.2), R.band('y', 452, 480, DD, soft=1.5, alpha=.5)), [(342, 44), (370, 52), (410, 68), (440, 79), (462, 84)], off=4.5, n=11, back=True, name='backpanel')
    c.belt(c.flat(DN, *[R.line(v, [(424, y), (cx, y + 1), (600, y)], ST, 1.2, taper=0, alpha=.9) for v in 'FB' for y in (459, 475)], *[R.area('F', [(x - 4, 450), (x + 4, 450), (x + 4, 484), (x - 4, 484)], DL, both=True, smooth=False) for x in (556,)]), 454, 480, (86, 90), (62.5, 64), (60, 65), t=2.5)
    ys = c.shoulder_y(51); s1 = [(560, c.at(560, 330) + 7, 330), (564, c.at(564, 298) + 6, 298), (564, 34, ys + 14), (562, 8, ys - 4), (557, -22, ys + 2), (550, c.at(550, 292, back=True) - 5, 292), (540, c.at(540, 352, back=True) - 7, 352)]
    c.add(R.ribbon('strap', s1, 26, 5, c.flat(DN, R.band('v', .30, .335, ST, soft=.8, alpha=.8), R.band('v', .665, .70, ST, soft=.8, alpha=.8)), out=[(0, 1, 0), (0, 1, -.15), (.1, .7, -.7), (.15, 0, -1), (.1, -.7, -.7), (0, -1, -.1), (0, -1, 0)], n=14, sec=6, round_=.2, line=.5), 'chest', both=True)
    d1 = float(c.at(563, 290)); c.box('slide', 563, 290, d1 + 6, 16, 8.5, 5, c.flat('#c9a66b', R.area('F', [(552, 286), (574, 286), (574, 294), (552, 294)], DD, smooth=False, both=True)), mode='chest', n=8, line=.4); c.box('slide', 2 * cx - 563, 290, d1 + 6, 16, 8.5, 5, c.flat('#c9a66b', R.area('F', [(552, 286), (574, 286), (574, 294), (552, 294)], DD, smooth=False, both=True)), mode='chest', n=8, line=.4)
    disc(c, 'btn', 561, 332, float(c.at(561, 332)) + 8, 7.5, 4, c.flat('#a9743f', R.area('F', [(559, 330), (563, 330), (563, 334), (559, 334)], '#e2b878', both=True)), both=True)
    c.box('pouch', 594, 506, 42, 17, 31, 20, c.flat('#8f5f3c', R.line('F', [(578, 508), (594, 516), (612, 508)], '#54341f', 1.8), R.area('F', [(591, 510), (597, 510), (597, 518), (591, 518)], '#d9b070')), yaw=30, sq=4.5)
    c.shoes(c.flat('#95623e'), c.flat('#5a3a26'), h=112, w=29, turn=22, cx=575, cd=-14, L=136, leg=.95, laces='#5c3b26', seam='#6d4429', low='#7d5032')
    return c.done()


# ---------- 运动服 ----------
def track():
    c = F('Track'); R, cx = c.R, c.cx; MT, WH, K, MD = '#82c8ae', '#f3f8f4', '#33594f', '#66a892'
    tor(c, 504, [(288, 79), (340, 81), (400, 81), (450, 86), (504, 88)], f=[(288, 54), (340, 60), (440, 63), (504, 62)], b=[(288, 52), (340, 58), (430, 54), (504, 62)])
    zip_ = [R.line('F', [(cx, 280), (cx, 400), (cx, 520)], '#c9d6cf', 4.6, taper=0), R.line('F', [(cx - 3, 280), (cx - 3, 520)], K, 1.2, taper=0), R.line('F', [(cx + 3, 280), (cx + 3, 520)], K, 1.2, taper=0)]
    v = [(cx - 100, 316), (cx - 66, 338), (cx, 366), (cx + 66, 338), (cx + 100, 316), (cx + 100, 200), (cx - 100, 200)]; ch = lambda view: [R.area(view, v, WH, smooth=False, nmin=-.3), R.line(view, v[:5], K, 1.8, taper=.1, smooth=False)]
    pk = [(565, 415), (573, 418), (590, 466), (582, 468)]
    M = c.flat(MT, R.area('F', [(429, 360), (440, 380), (438, 420), (431, 450), (427, 400)], MD, both=True, alpha=.7), *ch('F'), *ch('B'), R.area('F', pk, WH, both=True, smooth=False), R.line('F', pk + pk[:1], K, 1.3, both=True, taper=.1, smooth=False), *zip_)
    c.yoke(300); c.top(M, 246, 506, dip=34, name='jacket', hem=0)
    hb = lambda y, o: c.ring(y, o, 24); RB = lambda *L: c.flat(MT, R.ribs('#62a58d', 60, 0, 999, alpha=.55), *L); c.add(R.loft('hem', [hb(499, -4), hb(500, 3), hb(504, 4.5), hb(519, 4), hb(523, 1), hb(522, -9)], RB(*zip_[1:]), line=.55), 'torso')
    c.stand(c.flat(MT, R.line('F', [(cx - 10, 238), (cx - 7, 262), (cx - 4, 284)], K, 1.3, taper=0), R.line('F', [(cx + 10, 238), (cx + 7, 262), (cx + 4, 284)], K, 1.3, taper=0)), [(266, 42, 45), (252, 37, 40), (240, 34, 37), (228, 35, 38)], inner='#a7dbc6', gap=13, tilt=15, d0=-4)
    cv = [(586, 342), (612, 326), (650, 300), (650, 326), (614, 348), (586, 370)]; sv = [R.area(v_, cv, WH, both=True, smooth=False, nmin=-.2) for v_ in 'FB'] + [R.line(v_, p, K, 1.4, both=True, taper=.1, smooth=False) for v_ in 'FB' for p in (cv[:3], cv[3:])] + [R.band('v', .42, .58, WH, soft=.5), R.band('v', .41, .421, K, soft=.4), R.band('v', .579, .59, K, soft=.4)]
    c.sleeves(c.flat(MT, R.area('F', [(604, 400), (622, 396), (632, 416), (618, 420)], MD, both=True, alpha=.8), R.area('F', [(632, 478), (648, 470), (664, 480), (650, 494)], MD, both=True, alpha=.8), *sv), t1=.91, cuff=(RB(), 21, 1)); c.hands()
    lv = [R.band('v', .31, .41, WH, soft=.5), R.band('v', .303, .313, K, soft=.4), R.band('v', .407, .417, K, soft=.4)]; cr = [R.line(v_, [(cx, 520), (cx, 574)], K, 1.3, taper=.1) for v_ in 'FB']
    pants(c, c.flat(MT, *knees(c, MD), *cr), [(512, 88), (530, 92), (566, 94)], wide(c, 606, 905, 7), f=[58, 60, 62], b=[60, 67, 68], end=7, mat2=c.flat(MT, *knees(c, MD), *lv))
    c.shoes(c.flat('#f4f2ee'), c.flat('#ee8d8a', R.band('y', 960, 973, '#fbf7f2', soft=1)), h=76, w=29, turn=24, kind='low', cx=576, cd=-14, L=136, laces='#b9bcc4', seam='#b9bcc4')
    return c.done()


# ---------- 雨衣 ----------
def rain():
    c = F('Rain'); R, cx = c.R, c.cx; YE, K = '#f6cb3f', '#6b4a17'
    tor(c, 642, [(288, 83), (350, 86), (420, 90), (500, 100), (580, 110), (642, 117)], f=[(288, 58), (340, 64), (440, 67), (540, 74), (642, 82)], b=[(288, 56), (340, 62), (440, 62), (540, 74), (642, 84)])
    M = lambda *L, **k: c.mat((470, 420), show=YE, sh=(.85, .93), lines=False, extra=list(L), clip=k.get('clip', (300, 640)))
    lin = lambda v, p, w=1.5, **k: R.line(v, p, K, w, taper=.1, **k)
    ed = [lin('F', [(497, 275), (498, 450), (500, 640)], 1.8), lin('F', [(528, 275), (529, 450), (532, 636)], 1.4), lin('F', [(395, 627), (cx, 634), (630, 627)], 1.2), lin('B', [(395, 627), (cx, 634), (630, 627)], 1.2), lin('B', [(cx, 540), (cx, 640)], 1.6)]
    c.yoke(270); c.add(R.loft('tee', [ell(cx, -6, 244, 32, 36, 16), ell(cx, -2, 254, 36, 44, 16), ell(cx, 0, 300, 60, 46, 16)], c.flat('#44577a'), line=.4), 'chest')
    c.top(M(*ed), 250, 642, dip=34, mode='coat', name='coat', hem=3)
    cs = [lin('F', [(640, 498), (668, 494), (690, 500)], 1.4, both=True), lin('F', [(645, 514), (668, 511), (686, 516)], 1.4, both=True), *c.dots('F', [(660, 505)], 4, '#a8733a', both=True)]
    c.sleeves(M(*cs, clip=(280, 560)), t1=1.02, rmax=44, end=8); c.hands()
    ST = [[(522, 47, 290), (521, 50, 276), (524, 56, 272), (534, 60, 278), (538, 60, 290), (530, 56, 302), (522, 52, 302)],
          [(540, 38, 268), (541, 44, 250), (552, 54, 246), (566, 58, 256), (576, 56, 270), (578, 53, 284), (556, 46, 286)],
          [(546, 26, 258), (549, 28, 228), (564, 36, 222), (580, 38, 230), (594, 34, 246), (600, 28, 268), (574, 22, 272)],
          [(545, 0, 250), (547, 0, 218), (560, 2, 211), (577, 0, 219), (594, -4, 238), (604, -8, 268), (576, -8, 272)],
          [(540, -24, 248), (542, -28, 212), (554, -36, 208), (573, -45, 219), (591, -54, 244), (594, -60, 276), (572, -50, 280)],
          [(528, -36, 246), (530, -42, 212), (537, -54, 212), (548, -70, 228), (561, -88, 256), (558, -95, 296), (546, -74, 300)],
          [(cx, -39, 246), (cx, -45, 212), (cx, -58, 214), (cx, -76, 234), (cx, -97, 262), (cx, -104, 304), (cx, -74, 308)]]
    lnr = lambda ctx, cur: cur * (1 - (m := (1 - smoothstep(.35, .365, ctx.uv[:, 1]))[:, None])) + rgb('#d3a02f') * m
    c.sweep('hood', ST, M(lnr, R.line('B', [(440, 250), (474, 272), (cx, 282), (550, 272), (584, 250)], K, 1.5), R.line('B', [(cx, 240), (cx, 300)], K, 1.3, taper=.1), R.line('F', [(590, 250), (584, 260), (580, 268)], K, 1.5, both=True), clip=(0, 1)), n=21, line=.55)
    for s in (1, -1):                                                              # 帽绳
        x = cx + s * 36; c.add(R.ribbon('cord', [(x, 61, 268), (x + s * 2, 68, 298), (x + s * 1, 68, 326)], 4, 3.4, c.flat('#f2ead6'), n=4, sec=4, line=.3), 'chest')
        c.add(R.loft('cordend', [ell(x + s, 69, 324, 3, 3, 6), ell(x + s, 69, 328, 4.4, 4.4, 6), ell(x + s, 69.5, 338, 3.6, 3.6, 6)], c.flat('#f2ead6', R.band('y', 320, 330, '#b79a68', soft=.4)), cap1=True, line=.3), 'chest')
    for y in (300, 378, 456, 534):                                                  # 牛角扣
        d = float(c.at(cx, y)) + 4; W, CD = '#8a5730', '#efe3c6'; c.box('tab', cx, y, d - 5, 40, 4.5, 6, c.flat(CD, R.band('x', cx - 41, cx - 24, W, soft=.6), R.band('x', cx + 24, cx + 41, W, soft=.6)), mode='coat', sq=3, n=8, line=.4)
        c.add(R.loft('toggle', [np.stack([cx + t * 15 + 0 * th, d + 4 + r * np.cos(th), y - t * 7 + r * np.sin(th)], 1) for t, r in ((-1, 3), (-.5, 5.6), (.5, 5.6), (1, 3))], c.flat('#9c6639', R.band('x', cx - 3, cx + 3, '#6b4322', soft=.6)), cap0=True, cap1=True, line=.4), 'coat')
    for s in (1, -1):                                                               # 大口袋
        a, b = sorted((cx + s * 43, cx + s * 98)); c.panel(c.flat(YE, lin('F', [(555, 515), (583, 520), (611, 514)], 1.6, both=True), *c.dots('F', [(591, 503)], 4, '#a8733a', both=True)), [(482, a, b), (500, a, b), (540, a, b), (572, a + 1, b - 1), (580, a + 5, b - 5)], off=5.5, n=6, mode='coat', name='pocket')
    NV = c.mat((470, 720), show='#4b5b7e', sh=(.85, .93), clip=(660, 800)); pants(c, NV, [(500, 80), (540, 88), (566, 92)], [(620, 567, 45, 0, 50, 52)] + wide(c, 660, 800, 4, cap=(778, 23)) + [(830, 572, 22, -10, 23, 24)], end=0)
    GR = c.flat('#4d8a5e', R.band('y', 800, 807, '#6aa87a', soft=1), lin('F', [(540, 812), (572, 815), (604, 812)], 1.2, both=True, alpha=.6), R.line('F', [(548, 905), (560, 895), (578, 893), (592, 905), (600, 930)], '#2c5c39', 1.8, both=True), R.area('F', [(588, 825), (595, 825), (592, 880), (586, 880)], '#82bd90', both=True, alpha=.7))
    c.shoes(GR, c.flat('#356645'), h=184, w=29, turn=20, cx=574, cd=-10, L=136, leg=1.32, sole_h=15)
    return c.done()


# ---------- 登山服 ----------
def trek():
    c = F('Trek'); R, cx = c.R, c.cx; SA, SD, K = '#dcc08f', '#c0a06e', '#6a5230'
    tor(c, 470, [(288, 80), (350, 82), (420, 84), (470, 86)]); lin = lambda v, p, w=1.4, **k: R.line(v, p, K, w, taper=.1, **k)
    sh = [lin('F', [(cx, 270), (cx, 360), (cx, 465)], 1.4), lin('F', [(cx + 7, 280), (cx + 7, 465)], 1.0, alpha=.5), *c.dots('F', [(cx + 3, y) for y in (350, 396, 438)], 3.6, '#9a7b4e', rim=K), R.area('F', [(430, 452), (452, 438), (480, 446), (cx, 440), (548, 448), (574, 436), (594, 452), (594, 470), (430, 470)], SD, alpha=.8), lin('B', [(436, 306), (cx, 314), (588, 306)], 1.4)]
    c.yoke(290); c.top(c.flat(SA, *sh), 246, 470, dip=20, name='shirt')
    for s in (1, -1):
        a, b = sorted((cx + s * 22, cx + s * 74)); m = (a + b) / 2; c.panel(c.flat(SA, lin('F', [(a, 340), (m, 347), (b, 340)], 1.6), lin('F', [(m - 5, 347), (m - 5, 382)], 1.1), lin('F', [(m + 5, 347), (m + 5, 382)], 1.1), *c.dots('F', [(m, 339)], 3.4, '#9a7b4e', rim=K)), [(320, a, b), (340, a - 1, b + 1), (370, a, b), (384, a + 4, b - 4)], off=3.5, n=5, th=4, name='pocket')
    SL = lambda *L: c.flat(SA, *L); c.sleeves(SL(R.area('F', [(596, 350), (612, 362), (628, 360), (612, 374)], SD, both=True, alpha=.8)), t1=.46, cuff=(SL(), 26, 3.5)); bare(c, .36); c.hands()
    c.add(R.ribbon('epaulette', [(554, -2, c.shoulder_y(43) - 2), (572, -3, c.shoulder_y(61) - 3), (594, -4, c.shoulder_y(78) - 8)], [17, 19, 18], 5, c.flat(SA, *c.dots('F', [(560, 254)], 3, '#9a7b4e', both=True)), out=[(0, .2, -1), (.3, .2, -1), (.6, .2, -.8)], n=4, sec=4, line=.4), 'chest', both=True)
    c.flatcollar('collar', c.flat(SA, R.band('v', .555, .575, K, soft=.5, alpha=.6)), [((519, None, 268), (549, None, 290)), ((532, None, 252), (566, None, 276)), ((541, 8, 238), (572, 10, 258)), ((537, -24, 232), (562, -46, 258)), ((cx, -37, 230), (cx, -60, 262))], n=15)
    outfit.kerchief(c, '#7fa15c', '#587a3e', dy=6, dd=5, tail=1.35, wide=1.1)
    OL, OD = '#858a57', '#6a6f42'; ol = c.mat((470, 600), show=OL, sh=(.86, .94), clip=(490, 560), extra=[*[R.area('F', p, OD, both=True, alpha=.85) for p in ([(518, 590), (532, 600), (556, 606), (540, 612), (524, 626)], [(594, 590), (588, 620), (592, 640), (602, 640), (604, 600)])], *[R.line(v, p, '#3f4326', 1.4, both=True, taper=.1) for v, p in (('F', [(585, 486), (596, 500), (606, 530)]), ('F', [(516, 486), (516, 545), (cx, 556)]), ('B', [(540, 500), (570, 502), (598, 498)]))]])
    rw = wide(c, 606, 642, 2); rw = rw + [(643, 568, 52, 0, 60, 62), (645, 568, 56, 0, 64, 66), (678, 568, 56.5, 0, 65, 66), (682, 568, 53, 0, 61, 63)]
    pants(c, ol, [(456, 85), (480, 88), (510, 92), (566, 97)], rw, f=[61, 62, 63, 64], b=[58, 63, 68, 70], end=10)
    c.belt(c.flat('#8c5a38', *[R.line('F', [(420, y), (cx, y + 1), (604, y)], '#b98a5c', 1.0, taper=0) for y in (462, 484)], *c.dots('F', [(566, 473), (580, 473), (594, 473)], 2, '#4c2e1a')), 458, 488, (87, 90), (64, 66), (64, 68))
    c.box('buckle', 510, 473, 66, 16, 15, 5, c.flat('#d8b671', R.area('F', [(502, 465), (518, 465), (518, 481), (502, 481)], '#7a4c2e', smooth=False), R.line('F', [(510, 473), (526, 473)], '#d8b671', 3, taper=0)), sq=6)
    kn = [(650, 570, 30, 2, 33, 33), (700, 572, 27, 2, 30, 30), (735, 572, 26, 4, 30, 28), (770, 571, 25, 0, 27, 29), (790, 571, 26, -2, 26, 30)]
    c.legs(Skin(c.SK, R.area('F', [(562, 742), (574, 734), (588, 742), (582, 756), (566, 756)], '#f3b89c', both=True, alpha=.4, soft=3), R.line('F', [(560, 750), (574, 760), (588, 750)], c.SKD, 1.5, both=True), shade=.35), kn, join=False, name='knee')
    SO = c.flat('#a49c92', R.ribs('#867e74', 34, 766, 792, alpha=.6), R.line('F', [(540, 794), (571, 797), (602, 794)], '#6d665d', 1.2, both=True, taper=.1)); c.legs(SO, [(768, 571, 24, -1, 26, 28), (768, 571, 29, -1, 31, 33), (792, 571, 29, -3, 30, 33), (820, 570, 27, -8, 27, 31), (860, 571, 22, -14, 23, 25), (890, 572, 21, -14, 22, 24)], join=False, name='sock')
    c.shoes(c.flat('#93603a'), c.flat('#4a3226'), h=122, w=29, turn=22, cx=574, cd=-14, L=138, leg=1.0, laces='#4c2f1c', seam='#6d4429', low='#7d5032')
    return c.done()


# ---------- 水手服 ----------
def sailor():
    c = F('Sailor'); R, cx = c.R, c.cx; WH, WD, NV, ND, K = '#f7f7f4', '#cfd5e4', '#3a4f7d', '#2c3c62', '#26304c'
    tor(c, 522, [(288, 80), (350, 82), (420, 84), (480, 91), (522, 94)], f=[(288, 53), (340, 59), (440, 62), (522, 68)], b=[(288, 52), (340, 57), (430, 55), (522, 68)])
    A = lambda p, v='F', **k: R.area(v, p, WD, both=True, **k); ln = lambda p, v='F', w=1.4: R.line(v, p, '#7d88a6', w, both=True)
    W = c.flat(WH, A([(594, 330), (586, 350), (582, 400), (588, 470), (597, 515), (606, 515), (606, 330)]), R.line('F', [(528, 426), (540, 458), (552, 486)], '#b4bdd2', 2.2), A([(578, 352), (566, 362), (558, 374), (572, 370)], alpha=.7), R.line('F', [(418, 510), (cx, 516), (606, 510)], '#9aa3bb', 1.2, taper=.1), R.line('B', [(418, 510), (cx, 516), (606, 510)], '#9aa3bb', 1.2, taper=.1))
    c.yoke(290); c.top(W, 246, 522, dip=14, name='shirt')
    cf = lambda: c.flat(NV, R.band('u', .48, .54, WH, soft=.6), R.band('u', .66, .72, WH, soft=.6)); c.sleeves(c.flat(WH, A([(600, 384), (618, 402), (640, 404), (622, 418), (604, 420)]), A([(628, 486), (640, 462), (646, 486)]), A([(650, 490), (660, 468), (664, 490)])), t1=.90, cuff=(cf(), 24, 1)); c.hands()
    ws = [R.band('v', .505, .53, WH, soft=.5), R.band('v', .455, .48, WH, soft=.5)]
    c.flatcollar('collar', c.flat(NV, *ws), [((515, None, 302), (522, None, 308)), ((526, None, 278), (560, None, 290)), ((538, 24, 256), (592, None, 272)), ((545, 0, 240), (600, 2, 260)), ((540, -30, 236), (602, -54, 296)), ((530, -44, 235), (590, -66, 336)), ((cx, -48, 234), (cx, -70, 338))], n=23, t=5)
    RD, RK = '#c14a48', '#7c2730'; d0 = float(c.at(cx, 318)) + 4
    for s in (1, -1):
        p = [(cx + s * 4, d0 + 3, 318), (cx + s * 13, d0 + 8, 342), (cx + s * 16, d0 + 8, 366), (cx + s * 20, d0 + 6, 394)]; c.add(R.ribbon('tail', p, [10, 24, 28, 25, 14, .8], 5, c.flat(RD, R.line('F', [(cx + 5, 322), (cx + 10, 340), (cx + 12, 362)], RK, 2, both=True)), n=7, sec=6, round_=1, line=.5), 'chest')
        c.add(R.ribbon('scarf', [(cx + s * 8, d0 + 3, 306), (cx + s * 26, d0 - 2, 296), (cx + s * 46, float(c.at(cx + 46, 283)) + 4, 283)], [16, 18, 8], 6, c.flat(RD, R.line('F', [(cx + 12, 306), (cx + 28, 299), (cx + 40, 290)], RK, 1.6, both=True)), n=5, sec=6, line=.45), 'chest')
    c.box('knot', cx, 312, d0 + 2, 11, 9, 10, c.flat(NV), mode='chest', sq=4, n=8)
    cr = [R.line('F', [(cx, 520), (cx, 574)], K, 1.3, taper=.1), R.line('B', [(cx, 520), (cx, 574)], K, 1.3, taper=.1), R.line('F', [(566, 620), (568, 740), (572, 890)], K, 1.1, both=True, taper=.1, alpha=.6)]
    pants(c, c.flat(NV, *knees(c, ND), *cr), [(505, 86), (530, 92), (566, 95)], wide(c, 606, 905, 7), f=[58, 60, 62], b=[60, 67, 68], end=7)
    c.shoes(c.flat('#f5f4f0'), c.flat('#fdfcf9', R.band('y', 966, 970, '#3a4f7d', soft=.5)), h=76, w=28, turn=26, kind='low', cx=576, cd=-14, L=134, laces='#a9adb8', seam='#b9bcc4')
    return c.done()


# ---------- 睡衣 ----------
def stars_():
    s = [(math.cos(a) * r, math.sin(a) * r) for k in range(10) for a, r in (((k * 36 - 90) * math.pi / 180, 1.0 if k % 2 == 0 else .45),)]
    m = [(math.cos(a), math.sin(a)) for a in np.linspace(.94, 5.34, 13)] + [(.38 + .84 * math.cos(a), .84 * math.sin(a)) for a in np.linspace(4.96, 1.32, 11)]; d = [(math.cos(a) * .22, math.sin(a) * .22) for a in np.linspace(0, 6.28, 7)[:-1]]
    return s, m, d


def pj():
    c = F('Pj'); R, cx = c.R, c.cx; NV, CR, K = '#4a5c8c', '#f0e6cc', '#26304f'
    tor(c, 556, [(288, 80), (350, 82), (420, 85), (490, 94), (556, 99)], f=[(288, 53), (340, 59), (440, 62), (556, 72)], b=[(288, 52), (340, 57), (430, 56), (556, 73)])
    s, m, d = stars_(); SH = [(s, CR), (s, CR), (d, CR), (m, CR, 0), (d, CR)]; sc = lambda box, seed, v='FB', **k: c.scatter(SH, box, 31, v, seed, (7.5, 11), **k)
    pip = R.line('F', [(cx, 298), (cx, 420), (cx, 554)], CR, 4, taper=0); sk = [R.line('F', [(cx - 2.6, 298), (cx - 2.6, 554)], K, 1, taper=0), *c.dots('F', [(cx + 9, y) for y in (318, 362, 406, 450, 494)], 3.8, CR, rim=K)]
    pk = [(540, 316), (586, 316), (586, 352), (578, 362), (548, 362), (540, 352)]
    c.yoke(312); c.top(c.flat(NV, *sc((415, 262, 608, 550), 3, avoid=[(cx - 14, 0, cx + 20, 999), (536, 310, 590, 366)]), *sc((0, 300, 999, 540), 5, 'S'), R.band('y', 546, 549, CR, soft=.5, alpha=0), R.line('F', pk + pk[:1], K, 1.5, taper=.1, smooth=False), R.line('F', [(541, 326), (585, 326)], CR, 2.6, taper=0), pip, *sk), 246, 556, open=[(246, 27), (270, 18), (300, .4), (560, .4)], lining=NV, name='shirt', hem=3)
    cf = lambda: c.flat(NV, R.band('u', .32, .42, CR, soft=.6)); c.sleeves(c.flat(NV, *sc((586, 268, 690, 500), 11, 'F'), *sc((334, 268, 438, 500), 12, 'F'), *sc((586, 268, 690, 500), 13, 'B'), *sc((0, 290, 999, 500), 14, 'S')), t1=.86, cuff=(cf(), 27, 2.5)); c.hands()
    c.flatcollar('collar', c.flat(NV, R.band('v', .545, .60, CR, soft=.5)), [((513, None, 302), (518, None, 306)), ((523, None, 280), (556, None, 284)), ((531, None, 260), (556, None, 264)), ((541, 12, 240), (574, 14, 258)), ((537, -24, 233), (564, -48, 262)), ((cx, -38, 231), (cx, -62, 266))], n=19)
    leg = [*sc((415, 600, 610, 860), 21), *sc((0, 600, 999, 860), 22, 'S')]; pants(c, c.flat(NV, R.line('F', [(cx, 556), (cx, 574)], K, 1.3, taper=.1), R.line('B', [(cx, 520), (cx, 574)], K, 1.3, taper=.1)), [(530, 90), (548, 94), (566, 96)], wide(c, 606, 880, 6), f=[60, 61, 62], b=[62, 67, 68], end=0, mat2=c.flat(NV, *leg))
    q = wide(c, 882, 900, 2)[0]; c.legs(c.flat(NV, R.band('y', 880, 885, CR, soft=.5)), [(878, q[1], q[2] - 3, q[3], q[4] - 3, q[5] - 3), (880, q[1], q[2] + 3, q[3], q[4] + 3, q[5] + 3), (908, q[1], q[2] + 3, q[3], q[4] + 3, q[5] + 3), (911, q[1], q[2], q[3], q[4], q[5])], join=False, end=10, name='hem')
    c.legs(Skin(c.SK, shade=.35), [(890, 573, 17, -14, 18, 19), (935, 573, 17, -14, 19, 20), (960, 574, 17, -10, 22, 20)], join=False, name='ankle')
    FU = c.flat('#f3ead8', *[R.line('F', p, '#cdbf9f', 1.5, both=True) for p in ([(560, 945), (568, 952), (578, 948)], [(588, 950), (596, 960), (606, 956)], [(574, 966), (586, 972), (596, 968)])])
    pt = None; c.shoes(c.flat('#f3ead8'), c.flat('#d8c8a6'), h=30, w=32, turn=24, kind='low', cx=576, cd=-12, L=134, sole_h=14, name='slip'); pt = c.foot_pt
    g = []                                                                          # 毛绒绒的鞋面：一圈圈起伏
    for f, w, z in ((34, 31, 22), (36, 33, 34), (44, 33, 46), (58, 31, 51), (76, 28, 47), (94, 22, 36), (106, 12, 24)):
        a = np.linspace(0, 2 * math.pi, 14, endpoint=False); g.append(A0([pt(f + (3 if k % 2 else -2), math.sin(t) * w * (1.05 if k % 2 else .95), max(8 + (z - 8) * (math.cos(t) * .5 + .5) * (1.05 if k % 2 else .96), 8)) for k, t in enumerate(a)]))
    c.add(R.loft('fluff', g, FU, cap0=True, cap1=True, line=.5), 'foot', both=True)
    return c.done()


# ---------- 连衣裙 ----------
def dress():
    c = F('Dress', hip=(548, 575), knee=(560, 745), ankle=(560, -14, 905)); R, cx = c.R, c.cx; CR, CD, K, BL, BD = '#f7ecd3', '#ddcaa4', '#7a6038', '#8dbce4', '#6f9ccb'
    tor(c, 452, [(288, 78), (350, 80), (420, 80), (452, 83)], f=[(288, 52), (340, 59), (400, 58), (452, 60)], b=[(288, 50), (340, 54), (430, 50), (452, 54)])
    fl = [(math.cos(a) * r, math.sin(a) * r) for a in np.linspace(0, 2 * math.pi, 21)[:-1] for r in (.70 + .30 * math.cos(5 * a),)]; dot = [(math.cos(a) * .28, math.sin(a) * .28) for a in np.linspace(0, 6.28, 7)[:-1]]; lf = [(.9, .9), (1.5, 1.0), (1.75, 1.6), (1.2, 1.4)]
    FL = [([(lf, '#5f9a63'), (fl, '#ffffff'), (dot, '#f2c04e')],), ([(fl, '#ffffff'), (dot, '#f2c04e')],), ([(lf, '#5f9a63')],)]
    c.yoke(310); BO = c.flat(BL, *c.scatter(FL, (470, 300, 556, 405), 26, 'F', 4, (6, 8)), R.line('F', [(470, 408), (cx, 410), (554, 408)], '#47719f', 1.6, taper=.1), R.line('F', [(476, 294), (cx, 296), (548, 294)], '#47719f', 1.6, taper=.1))
    c.inner(BO, 290, 415, gap=9, dip=5, arc=64, name='bodice')
    rb = R.ribs(CD, 64, 430, 470, alpha=.75); CA = c.flat(CR, rb, R.band('y', 429, 431, CD, soft=.5), R.area('F', [(592, 340), (584, 360), (580, 420), (590, 420), (600, 360)], CD, both=True, alpha=.8), *c.dots('F', [(552, y) for y in (305, 345, 385, 425)], 3.6, '#c79a5e', rim=K), *[R.line('F', [(474, y - 4), (474, y + 4)], K, 1.5, taper=0) for y in (305, 345, 385, 425)])
    c.top(CA, 246, 452, open=[(246, 33), (270, 33), (292, 37), (330, 37), (452, 38)], lining='#e6d5b0', name='cardigan', hem=5)
    c.flatcollar('band', c.flat(CR, R.ribs(CD, 40, 0, 1, axis='u', alpha=0)), [((544, None, 290), (554, None, 296)), ((544, None, 272), (556, None, 275)), ((542, None, 256), (554, None, 260)), ((541, -2, 246), (553, -3, 250)), ((533, -30, 243), (541, -39, 249)), ((cx, -38, 243), (cx, -48, 250))], n=17, t=2.5)
    c.sleeves(c.flat(CR, R.area('F', [(602, 386), (620, 402), (640, 400), (622, 418), (606, 424)], CD, both=True, alpha=.8), R.area('F', [(626, 484), (640, 466), (650, 486)], CD, both=True, alpha=.8)), t1=.88, cuff=(c.flat(CR, R.ribs(CD, 30, 0, 1, axis='u', alpha=.8)), 28, 0)); c.hands()
    SKT = lambda: c.flat(BL, *[R.area(v, p, BD, both=True, alpha=.8) for v in 'FB' for p in ([(524, 420), (534, 520), (548, 686), (530, 686), (524, 560)], [(552, 440), (580, 540), (606, 676), (590, 682), (566, 560)])], *c.scatter(FL, (380, 462, 644, 678), 33, 'FB', 8, (7, 10)), *c.scatter(FL, (0, 470, 999, 670), 33, 'S', 9, (7, 10)))
    c.skirt(SKT(), [(405, 62, 47, 42), (450, 82, 58, 57), (520, 100, 70, 72), (600, 119, 82, 86), (660, 130, 90, 95), (684, 133, 92, 97)], folds=9, amp=6, n=36, wave=2.5)
    bl = Skin(c.SK, R.area('F', [(550, 740), (562, 732), (574, 740), (570, 754), (554, 754)], '#f3b89c', both=True, alpha=.4, soft=3), R.line('F', [(549, 750), (562, 759), (574, 750)], c.SKD, 1.4, both=True), R.band('y', 660, 704, c.SKD, soft=3, alpha=.8), shade=.35)
    c.legs(bl, [(600, 552, 34, 0, 36, 40), (680, 558, 27, 2, 30, 31), (740, 561, 25.5, 4, 29, 27), (790, 561, 24, -2, 25, 29), (830, 560, 20, -8, 21, 26), (870, 560, 16, -13, 17, 20)], join=False, name='leg')
    c.legs(c.flat('#fbf8f2', R.band('y', 857, 861, '#d9d2c4', soft=.5), R.line('F', [(544, 900), (560, 904), (576, 900)], '#c9c1b2', 1.2, both=True)), [(857, 560, 15, -12, 16, 18), (857, 560, 18.5, -12, 19, 22), (900, 560, 16.5, -14, 18, 20), (945, 562, 18, -10, 24, 21)], join=False, name='sock')
    LE = '#c98a4e'; c.shoes(c.flat(LE), c.flat('#8a5a30'), h=34, w=28, turn=10, kind='low', cx=563, cd=-12, L=124, sole_h=10, vamp=('#fbf8f2', -10, 64, 17)); pt = c.foot_pt
    c.add(R.ribbon('mj', [pt(8, -25, 22), pt(14, -20, 38), pt(17, 0, 45), pt(14, 20, 38), pt(8, 25, 22)], 8, 4, c.flat(LE), out=[(-1, .2, -.2), (-.6, .5, -.8), (0, .6, -.8), (.6, .5, -.8), (1, .2, -.2)], n=8, sec=4, line=.4), 'foot', both=True)
    return c.done()


# ---------- 棉衣 ----------
def snow():
    c = F('Snow', sh=(588, 290), el=(634, 408), wr=(664, 520), tip=(676, 600)); R, cx = c.R, c.cx; LA, LD, K, WH, WD = '#d3c3ea', '#b5a0d4', '#5d4a7c', '#f6f2f0', '#dcd3da'
    seam = [300, 345, 390, 434, 478, 522, 560]; w0 = lambda y: float(np.interp(y, [288, 350, 420, 500, 560], [82, 89, 95, 104, 106]))
    tor(c, 562, [(288, 82), (562, 104)], f=[(288, 60), (562, 84)], b=[(288, 60), (562, 84)]); T = c.T[:3]
    for a, b in zip(seam[:-1], seam[1:]):
        for y, k in ((a, -4.5), ((a + b) / 2, 3)): w = w0(y); T.append((y, w + k, float(np.interp(y, [288, 350, 560], [56, 72, 84])) + k, -float(np.interp(y, [288, 350, 560], [56, 70, 84])) - k, 2.3))
    T.append((562, 103, 80, -80, 2.3)); c.T = T
    ln = lambda v, p, w=1.5, col=K, **k: R.line(v, p, col, w, taper=.1, **k); wh = [R.band('y', 200, 324, WH, soft=.6), R.band('y', 322, 325, K, soft=.4)]
    JK = c.flat(LA, *[R.band('y', y - 1, y + 5, LD, soft=1.6) for y in seam[1:-1]], *wh, *[R.area('F', [(cx - 17, 270), (cx + 17, 270), (cx + 17, 566), (cx - 17, 566)], LA, smooth=False)], ln('F', [(cx - 17, 270), (cx - 17, 566)], 1.6), ln('F', [(cx + 17, 270), (cx + 17, 566)], 1.6), R.area('F', [(580, 440), (589, 444), (606, 500), (597, 504)], WH, both=True, smooth=False), ln('F', [(580, 440), (589, 444), (606, 500), (597, 504), (580, 440)], 1.4, both=True, smooth=False))
    c.yoke(290); c.top(JK, 250, 562, dip=14, name='jacket', hem=4)
    r = [(.06, 31, 32), (.14, 32, 33), (.22, 30, 30), (.31, 34, 34), (.40, 31, 31), (.49, 35, 35), (.58, 32, 32), (.67, 35, 35), (.76, 32, 32), (.85, 34, 34), (.92, 27, 27)]
    c.sleeves(c.flat(LA, *[c.arm_band(t * 236 - 2, t * 236 + 4, LD, soft=1.5) for t in (.22, .40, .58, .76)], c.arm_band(-40, 46, WH), c.arm_band(44.5, 47, K, soft=.4)), t1=.92, r=r, ts=[q[0] for q in r[1:-1]], cuff=(c.flat(WH, *[R.band('u', a, a + .07, WD, soft=3) for a in (.35, .55, .75)]), 27, 4), deep=.95)
    MI = '#f0e3cb'; Wr, Tp = A0(c.J['wrist'], float), A0(c.J['tip'], float); A = (Tp - Wr) / np.linalg.norm(Tp - Wr); Th = A0([-.42, .88, .13]); Th -= A * (Th @ A); Th /= np.linalg.norm(Th); Nn = np.cross(A, Th); a8 = np.linspace(0, 2 * math.pi, 10, endpoint=False)
    sec = lambda u, off, r1, r2: Wr + A * u + Th * off + np.outer(np.cos(a8) * r1, Th) + np.outer(np.sin(a8) * r2, Nn); mt = c.flat(MI)
    c.add(R.loft('mitten', [sec(4, 0, 14, 13), sec(16, 0, 17, 14), sec(36, 0, 20, 14.5), sec(58, -1, 19.5, 13.5), sec(74, -3, 15, 11), sec(84, -4, 8, 6)], mt, cap1=True, line=.5), 'hand', both=True)
    c.add(R.loft('mthumb', [sec(20, 12, 9, 9), sec(36, 21, 9, 9), sec(50, 25, 8, 8), sec(59, 26, 4.5, 4.5)], mt, cap1=True, line=.45), 'hand', both=True)
    RD, RK = '#d0474d', '#8c2833'; kn = lambda n, w: R.ribs('#ab323d', n, 0, 1, axis='u', alpha=.6, duty=w)
    rg = lambda y, a, b, d0=-4, tl=0.0: ell(cx, d0, y, a, b, 20) + np.stack([np.zeros(20), np.zeros(20), tl * (np.cos(np.linspace(0, 2 * math.pi, 20, endpoint=False)) * .5 + .5)], 1)
    c.add(R.loft('scarf', [rg(246, 34, 36), rg(264, 50, 52, tl=14), rg(258, 60, 58, tl=16), rg(242, 58, 56, tl=14), rg(230, 46, 48, tl=12), rg(234, 34, 37, tl=12)], c.flat(RD, kn(46, .34), R.band('y', 250, 254, RK, soft=1.2, wave=lambda x, d, y: -d * .16, alpha=.7)), line=.55), 'chest')
    c.add(R.loft('scarf2', [rg(230, 32, 35, tl=8), rg(238, 44, 46, tl=12), rg(228, 50, 50, tl=12), rg(217, 46, 47, tl=10), rg(211, 36, 39, tl=8), rg(216, 28, 33, tl=8)], c.flat(RD, kn(44, .34)), line=.55), 'chest')
    d = lambda y: float(c.at(556, y)) + 7; c.add(R.ribbon('scarftail', [(545, 58, 256), (552, d(290) + 2, 290), (556, d(330), 330), (558, d(384), 384)], [26, 40, 46, 47], 8, c.flat(RD, *[R.line('F', [(x, 270), (x + 2, 330), (x + 3, 384)], '#ab323d', 2, taper=0) for x in (543, 552, 561, 570)]), n=7, sec=6, round_=.3, line=.5), 'chest')
    for k in range(5): x = 541 + k * 9; c.add(R.ribbon('fringe', [(x, d(384), 382), (x, d(404) + 1, 408)], [8, 6], 5, c.flat(RD), n=2, sec=4, line=.35), 'chest')
    PU = '#6b4868'; pants(c, c.flat(PU, *knees(c, '#553852', ankle=False), R.line('F', [(cx, 560), (cx, 574)], '#341f36', 1.3)), [(540, 88), (552, 92), (566, 95)], wide(c, 606, 800, 5) + [(822, 574, 33, -8, 37, 38), (838, 574, 27, -10, 30, 31)], f=[60, 61, 63], b=[63, 67, 68], end=0)
    BT = c.flat('#eadcc0', R.band('y', 905, 909, '#b29c77', soft=.8, wave=lambda x, d, y: d * .12)); c.shoes(BT, c.flat('#b39c78'), h=150, w=31, turn=20, cx=575, cd=-12, L=138, leg=1.20, sole_h=18, seam='#b29c77')
    a = np.linspace(0, 2 * math.pi, 18, endpoint=False); zz = np.where(np.arange(18) % 2, 1, -1); fu = lambda y, q, j: np.stack([574 + np.sin(a) * (q + zz * j), -14 + np.cos(a) * (q + zz * j) * 1.08, y + zz * j * 1.2], 1)
    c.add(R.loft('fur', [fu(826, 28, 0), fu(822, 37, 1), fu(832, 42, 2), fu(845, 42, 2), fu(855, 38, 1.5), fu(853, 28, 0)], c.flat(WH, R.band('y', 846, 860, WD, soft=4)), line=.5), 'foot', both=True)
    return c.done()


# ---------- 披风 ----------
def cape():
    c = F('Cape'); R, cx = c.R, c.cx; MA, MD, K, TR, BL, BD = '#a85f6a', '#8a4854', '#5a2a36', '#d79aa0', '#3f63a8', '#304d88'
    tor(c, 588, [(288, 80), (350, 82), (420, 83), (470, 88), (588, 103)], f=[(288, 53), (340, 59), (440, 62), (588, 76)], b=[(288, 52), (340, 57), (430, 55), (588, 78)])
    lv = lambda n: (lambda ctx, cur: (lambda x, d, y: cur * (1 - (m := ((1 - smoothstep(.8, 1.8, np.abs(y - 566 - 6 * np.sin(np.arctan2(x - cx, d) * n)))) * .9)[:, None])) + rgb(TR) * m)(*R.art(ctx.pos)))
    hem = [R.band('y', 549, 551, TR, soft=.5), R.band('y', 581, 583, TR, soft=.5), lv(16)]
    vt = [(cx - 22, 250), (cx + 22, 250), (cx + 20, 300), (cx, 344), (cx - 20, 300)]; vi = [(cx - 11, 250), (cx + 11, 250), (cx + 9, 288), (cx, 312), (cx - 9, 288)]
    TU = c.flat(MA, R.area('F', [(592, 300), (584, 330), (580, 400), (574, 430), (600, 430), (604, 330)], MD, both=True, alpha=.7), R.area('F', [(530, 500), (545, 540), (548, 588), (536, 588)], MD, both=True, alpha=.7), R.area('F', vt, '#8c4b58', smooth=False), R.line('F', [vt[1], vt[2], vt[3], vt[4], vt[0]], TR, 1.8, taper=0, smooth=False), R.area('F', vi, '#cdbf9c', smooth=False), R.line('F', [vi[1], vi[2], vi[3], vi[4], vi[0]], TR, 1.8, taper=0, smooth=False), *hem)
    c.yoke(290); c.top(TU, 250, 588, dip=18, mode='coat', name='tunic', hem=3)
    UN = c.flat('#cbbd99', R.area('F', [(610, 400), (626, 408), (646, 404), (632, 420), (612, 424)], '#a89a76', both=True, alpha=.8)); c.sleeves(UN, t1=.74, t0=.22, cap=False, r=[(.2, 21, 21), (.5, 22, 22), (.66, 24, 23), (.74, 18, 18)], name='under')
    c.sleeves(c.flat(MA, c.arm_band(50, 52, TR, soft=.5), c.arm_band(74, 76, TR, soft=.5), c.arm_band(61, 64, TR, soft=.6)), t1=.36, r=[(.12, 26, 24), (.28, 29, 27), (.36, 31, 29)], ts=[.12, .22], end=6)
    LE, LD = '#8c5c3b', '#573620'; c.add(R.loft('bracer', [c.arm_ring(.72, 16, 16, 17, 17), c.arm_ring(.72, 21, 20.5, 21, 21), c.arm_ring(.75, 20, 20, 20, 20), c.arm_ring(.97, 15.5, 15.5, 16, 16), c.arm_ring(1.0, 16, 16, 16.5, 16.5), c.arm_ring(1.0, 10, 10, 11, 11)], c.flat(LE, R.band('u', .36, .40, LD, soft=1), R.band('u', .80, .84, LD, soft=1), *[R.line('F', [(636 + k * 5, 452 + k * 17), (650 + k * 4, 456 + k * 17)], '#d9bd8a', 2, both=True, taper=0) for k in range(4)]), line=.5), 'arm', both=True); c.hands()
    # 披风：搭在肩上的一圈 + 后面垂下来的
    ST = [((514, 30, 252), (516, 60, 280)), ((530, 26, 242), (560, 72, 306)), ((542, 14, 234), (612, 58, 336)), ((546, -4, 229), (646, 4, 346)), ((541, -24, 226), (628, -58, 350)), ((528, -36, 225), (572, -92, 352)), ((cx, -40, 224), (cx, -98, 352))]; q = []
    for a, b in ST:
        a, b = A0(a, float), A0(b, float); u = (b - a) * A0([1, 1, 0]); u /= max(np.linalg.norm(u), 1e-6); p = lambda t, k, j=0: a + (b - a) * t + A0([0, 0, -1]) * k + u * (k * .75 - j)
        q.append([a + A0([0, 0, 12]), a, p(.30, 11), p(.62, 15), p(.86, 9), b, b - u * 5 + A0([0, 0, -1]), p(.55, 4, 4)])
    CL = lambda *L: c.flat(BL, *L); c.sweep('mantle', q, CL(*[R.line(v, p_, BD, 3, both=True) for v, p_ in (('F', [(520, 256), (548, 264), (590, 290)]), ('F', [(522, 264), (560, 284), (606, 322)]), ('B', [(530, 240), (560, 280), (580, 340)]), ('B', [(516, 240), (524, 290), (526, 345)]))], R.band('v', .60, .70, BD, soft=3, alpha=.5)), n=23, line=.55)
    disc(c, 'brooch', cx - 8, 268, 58, 9.5, 7, c.flat('#d9b878', *c.dots('F', [(cx - 8, 268)], 4.5, '#b48a4c')), mode='chest', n=10)
    AN = np.linspace(86, 274, 21); fo = lambda k: 1 + .045 * k * np.cos(np.radians(AN) * 11); rr = []
    for y, w, b, k in ((326, 98, 50, 0), (352, 110, 76, .3), (420, 126, 98, .8), (520, 146, 106, 1), (620, 162, 110, 1.1), (700, 172, 114, 1.2)):
        e = lambda o: ell(cx, -34, y, (w - o), 1, 0, 2.0, rdb=b - o, angs=AN); f = fo(k)[:, None]; o = e(0); i = e(7); o = A0([cx, -34, y]) + (o - A0([cx, -34, y])) * f; i = A0([cx, -34, y]) + (i - A0([cx, -34, y])) * f
        if y == 700: w_ = 10 * np.cos(np.radians(AN) * 5.5)[:, None] * A0([0, 0, 1.]); o = o + w_; i = i + w_
        rr.append(np.vstack([o, i[::-1]]))
    c.add(R.loft('cape', rr, c.flat(BL, R.band('v', .51, 1.0, '#2f4a80', soft=.5), *[R.line('B', [(x, 360), (x * 1.2 - cx * .2, 500), (x * 1.45 - cx * .45, 695)], BD, 4, taper=.3) for x in (430, 466, 500, 532, 566, 596)]), cap0=True, cap1=True, line=.55, dense=.8), 'coat')
    # 皮带、小包
    c.belt(c.flat(LE, R.line('F', [(424, 430), (cx, 431), (600, 430)], LD, 1.2, taper=0), R.line('F', [(424, 450), (cx, 451), (600, 450)], LD, 1.2, taper=0), *c.dots('F', [(552, 440), (566, 440)], 2, LD)), 425, 456, (85, 88), (63, 65), (57, 59), mode='torso')
    c.box('buckle', 496, 441, 65, 15, 17, 5, c.flat('#cfc4b2', R.area('F', [(488, 432), (504, 432), (504, 450), (488, 450)], LE, smooth=False), R.line('F', [(496, 441), (512, 441)], '#cfc4b2', 3, taper=0)), sq=6, mode='torso')
    c.add(R.ribbon('belt2', [(468, 58, 478), (500, 70, 474), (540, 70, 462), (572, 56, 450)], 13, 5, c.flat(LE, R.band('v', .30, .34, LD, soft=.6), R.band('v', .66, .70, LD, soft=.6)), out=[(-.3, 1, 0), (0, 1, 0), (.2, 1, 0), (.6, .8, 0)], n=9, sec=4, line=.45), 'hips')
    c.add(R.ribbon('beltend', [(552, 69, 456), (556, 74, 490), (556, 76, 522)], [17, 17, 18, 14, 2], 5, c.flat(LE, R.band('u', .80, 1.2, '#cfc4b2', soft=1)), n=6, sec=4, line=.45), 'hips')
    c.box('pouch', 450, 488, 54, 26, 30, 22, c.flat('#935f3c', R.line('F', [(425, 484), (450, 498), (476, 484)], LD, 1.8), *c.dots('F', [(449, 497)], 4, '#d9b878', rim=LD)), yaw=-18, sq=4.5)
    GR = '#6a6760'; pants(c, c.flat(GR, *knees(c, '#524f4a', ankle=False)), [(540, 84), (566, 90)], [(606, 558, 44, 0, 52, 56), (650, 564, 41, 0, 47, 52), (700, 567, 38, 1, 43, 47), (745, 569, 36.5, 2, 42, 43), (772, 570, 35, -2, 39, 41), (795, 572, 27, -6, 29, 30), (820, 572, 24, -10, 26, 27)], f=[58, 60], b=[60, 64], end=0)
    BO, BK = '#8b5837', '#573521'; c.shoes(c.flat(BO, R.band('y', 905, 909, BK, soft=1, wave=lambda x, d, y: d * .10, alpha=.7), R.area('F', [(586, 830), (594, 830), (590, 890), (584, 890)], '#a9724b', both=True, alpha=.7)), c.flat('#4c3022'), h=184, w=29, turn=20, cx=574, cd=-10, L=136, leg=1.16, sole_h=13)
    k = np.linspace(0, 2 * math.pi, 16, endpoint=False); cu = lambda y, q, j=0: np.stack([573 + np.sin(k) * q, -12 + np.cos(k) * q * 1.08, y + j * np.cos(k * 2)], 1)
    c.add(R.loft('bootcuff', [cu(786, 28), cu(780, 34), cu(784, 38), cu(800, 39), cu(822, 41, 6), cu(821, 35, 6)], c.flat('#9a6441', R.line('F', [(566, 786), (568, 806), (566, 824)], BK, 1.8, both=True)), line=.55), 'foot', both=True)
    return c.done()


# ---------- 唐装 ----------
def cloud(R, v, x, y, s, col, w=1.7, flip=1):
    """一朵祥云：几笔金线"""
    P = lambda p: [(x + a * s * flip, y + b * s) for a, b in p]
    return [R.line(v, P(p), col, w, taper=.25) for p in ([(-30, 8), (-24, 0), (-16, 0), (-12, -8), (-2, -12), (8, -8), (12, 0), (22, -2), (30, 6), (40, 8)], [(-38, 12), (-20, 13), (0, 10), (14, 13), (32, 12)], [(-8, 4), (-10, -2), (-4, -5), (1, -1), (-3, 3)], [(12, 8), (12, 3), (18, 2), (20, 7)], [(-22, 8), (-20, 4), (-15, 5), (-16, 9)])]


def fest():
    c = F('Fest'); R, cx = c.R, c.cx; RD, RK, K, GO, GD = '#c94246', '#9c2d35', '#5c161f', '#e2b04e', '#8f6424'
    tor(c, 562, [(288, 80), (350, 82), (420, 85), (490, 94), (562, 100)], f=[(288, 53), (340, 59), (440, 62), (562, 72)], b=[(288, 52), (340, 57), (430, 56), (562, 73)])
    CL = [q for a in ((460, 290, .95, 1), (566, 276, .8, -1), (560, 330, .9, -1), (452, 372, .8, 1), (566, 404, .8, -1), (468, 440, .85, 1), (456, 506, .9, 1), (570, 508, .9, -1)) for q in cloud(R, 'F', *a[:3], GO, flip=a[3])] + [q for a in ((cx, 350, 1.5, 1), (455, 440, .9, 1), (566, 452, .9, -1), (470, 510, .9, 1), (560, 285, .8, -1), (462, 290, .8, 1)) for q in cloud(R, 'B', *a[:3], GO, flip=a[3])]
    mid = [R.area('F', [(cx - 4.5, 240), (cx + 4.5, 240), (cx + 4.5, 566), (cx - 4.5, 566)], GO, smooth=False), R.line('F', [(cx - 4.5, 250), (cx - 4.5, 566)], GD, 1.1, taper=0), R.line('F', [(cx + 4.5, 250), (cx + 4.5, 566)], GD, 1.1, taper=0), R.line('F', [(cx, 250), (cx, 566)], GD, .9, taper=0)]
    c.yoke(280); c.top(c.flat(RD, R.area('F', [(594, 330), (584, 360), (580, 430), (590, 520), (600, 560), (612, 560), (612, 330)], RK, both=True, alpha=.7), *CL, *mid), 248, 562, dip=12, name='jacket', hem=3)
    c.stand(c.flat(RD, R.band('y', 0, 0, GO)), [(264, 41, 44), (252, 36, 39), (240, 32, 36), (231, 32, 36)], inner=RK, gap=4, tilt=11, d0=-5); c.stand(c.flat(GO), [(234, 33.5, 37.5), (230, 33.5, 37.5)], gap=4, tilt=11, d0=-5, name='piping', th=4, line=.35)
    for y in (262, 310, 358, 408, 458):                                             # 盘扣
        d = float(c.at(cx, y)) + 1; c.box('frog', cx, y, d, 27, 3.6, 5, c.flat(GO, R.line('F', [(cx - 24, y), (cx + 24, y)], GD, 1.1, taper=0)), mode='torso', sq=2.6, n=10, line=.4); disc(c, 'frogb', cx, y, d + 3, 6, 5, c.flat('#eec46a'), n=8); disc(c, 'froge', cx + 25, y, d - 1, 5.5, 5, c.flat(GO), n=6, both=True)
    sc = [q for a in ((628, 320, .6, -1), (640, 452, .7, -1)) for v in 'FB' for q in cloud(R, v, a[0], a[1], a[2], GO, flip=-1)] + [q for a in ((396, 320, .6, 1), (384, 452, .7, 1)) for v in 'FB' for q in cloud(R, v, a[0], a[1], a[2], GO, flip=1)]
    c.sleeves(c.flat(RD, R.area('F', [(602, 386), (620, 402), (642, 400), (624, 416), (606, 420)], RK, both=True, alpha=.8), *sc), t1=.86, cuff=(c.flat('#d24c4e', R.band('u', .84, .90, RK, soft=1)), 30, 3)); c.hands()
    BK, BD = '#3d3b40', '#2b292f'; r = wide(c, 606, 856, 6); pants(c, c.flat(BK, *knees(c, BD), R.line('F', [(cx, 560), (cx, 574)], '#17151a', 1.3)), [(530, 90), (548, 95), (566, 97)], r + [(874, 573, 36, -12, 40, 40), (882, 573, 25, -14, 27, 28), (900, 573, 24.5, -14, 26, 27)], f=[60, 61, 62], b=[62, 67, 68], end=5)
    c.legs(c.flat('#fbf9f5', R.line('F', [(556, 925), (572, 932), (586, 926)], '#cfcac0', 1.2, both=True)), [(890, 573, 20, -14, 21, 22), (930, 573, 19, -14, 22, 22), (955, 575, 20, -8, 30, 24)], join=False, name='sock')
    c.shoes(c.flat('#34323a'), c.flat('#f7f4ec'), h=34, w=30, turn=24, kind='low', cx=577, cd=-12, L=134, sole_h=11, vamp=('#fbf9f5', -10, 62, 17))
    return c.done()


# ---------- 太空服 ----------
def star():
    c = F('Star', sh=(587, 290), el=(628, 404), wr=(656, 514), tip=(670, 590)); R, cx = c.R, c.cx; WH, WD, K, GY, GD, OR = '#f5f3f1', '#d6d2d6', '#6d6a75', '#a9abb3', '#82848f', '#ef8443'
    tor(c, 470, [(288, 82), (350, 84), (400, 80), (440, 78), (470, 80)], f=[(288, 56), (340, 64), (400, 62), (470, 60)], b=[(288, 55), (340, 60), (430, 54), (470, 58)]); ln = lambda v, p, w=1.5, col=K, **k: R.line(v, p, col, w, taper=.1, **k)
    fr = [ln('F', [(cx - 10, 280), (cx - 10, 440)], 1.2), ln('F', [(cx + 10, 280), (cx + 10, 440)], 1.2), ln('F', [(436, 372), (462, 352), (cx, 348), (562, 352), (588, 372)], 2.0), R.area('F', [(436, 378), (462, 358), (cx, 354), (562, 358), (588, 378), (584, 390), (cx, 366), (440, 390)], WD, alpha=.8), ln('F', [(470, 360), (466, 400), (470, 440)], 1.2, both=True),
          *[ln(v, p, 7.5, K, both=True) for v, p in (('F', [(562, 262), (596, 286)]), ('F', [(612, 256), (604, 290), (592, 326)]), ('B', [(612, 256), (604, 290), (592, 326)]))], *[ln(v, p, 5, OR, both=True) for v, p in (('F', [(562, 262), (596, 286)]), ('F', [(612, 256), (604, 290), (592, 326)]), ('B', [(612, 256), (604, 290), (592, 326)]))],
          R.area('F', [(538, 306), (570, 306), (570, 317), (538, 317)], GY, smooth=False), ln('F', [(538, 306), (570, 306), (570, 317), (538, 317), (538, 306)], 1.3, smooth=False)]
    c.yoke(270); c.top(c.flat(WH, *fr), 250, 470, dip=10, name='suit')
    c.stand(c.flat('#4b5266', R.line('F', [(cx, 226), (cx, 262)], '#2c3242', 1.3, taper=0)), [(272, 42, 44), (250, 30, 34), (236, 25.5, 30), (224, 24.5, 29)], d0=-7, tilt=5, name='undersuit')
    c.stand(c.flat(GY, R.band('y', 250, 275, WH, soft=.8, wave=lambda x, d, y: -d * .14), *[q for q in c.dots('F', [(540, 256)], 4, GD, rim=K, both=True)], R.line('F', [(490, 262), (498, 268), (cx, 269), (526, 268), (534, 262)], K, 1.5)), [(274, 52, 51), (266, 60, 57), (250, 62, 59), (236, 60, 57), (231, 57, 54)], inner='#7f828d', d0=-4, tilt=14, th=12, name='collar', n=22, line=.55)
    sl = [c.arm_band(58, 72, K, soft=.5), c.arm_band(60, 70, OR, soft=.5), c.arm_band(108, 110, K, soft=.4), c.arm_band(140, 142, K, soft=.4), R.area('F', [(606, 384), (616, 404), (634, 400), (622, 416)], WD, both=True), *[R.area(v, [(600, 290), (618, 288), (624, 318), (608, 322)], GY, both=True, alpha=.9) for v in 'FB'], *[ln(v, [(588, 258), (596, 290), (591, 326)], w, col, both=True, nmin=-.1) for v in 'FB' for w, col in ((7.5, K), (5, OR))]]
    c.sleeves(c.flat(WH, *sl), t1=.74); c.add(R.loft('gaunt', [c.arm_ring(.72, 17, 17, 18, 18), c.arm_ring(.725, 23.5, 22.5, 24, 24), c.arm_ring(.78, 23, 22, 23, 23), c.arm_ring(.94, 19.5, 19, 20, 20), c.arm_ring(.945, 21, 20.5, 21, 21), c.arm_ring(1.0, 20, 19.5, 20, 20), c.arm_ring(1.0, 11, 11, 12, 12)], c.flat(WH, R.band('u', .66, 1.1, GY, soft=.8), R.band('u', .76, .79, K, soft=.6), R.band('u', .20, .24, K, soft=.6)), line=.5), 'arm', both=True); c.hands(c.flat(GY, R.area('F', [(656, 536), (668, 540), (674, 560), (662, 558)], '#c5c7ce', both=True)), glove=True)
    # 背后的小背箱
    c.box('pack', cx, 352, -46, 50, 66, 38, c.flat(WH, *[R.area('B', [(a, b), (a + e, b), (a + e, b + g), (a, b + g)], col, smooth=False) for a, b, e, g, col in ((484, 306, 56, 18, GY), (486, 340, 22, 22, OR), (516, 340, 22, 22, '#6fb3c9'), (484, 380, 56, 22, WD))], ln('B', [(470, 332), (554, 332)], 1.3), ln('B', [(470, 371), (554, 371)], 1.3)), mode='chest', back=True, sq=6, n=16, rnd=6, line=.55)
    pl = [ln('F', [(470, 480), (462, 520), (466, 620)], 1.2, both=True, alpha=0), ln('F', [(555, 480), (562, 560), (560, 640)], 1.2, both=True), ln('F', [(cx - 9, 478), (cx - 8, 535), (cx, 541), (cx + 8, 535), (cx + 9, 478)], 1.4), *[ln(v, [(520, y), (565, y + 4), (612, y - 4)], 1.5, both=True) for v in 'FB' for y in (632, 646)], *[ln('F', [(590, y), (604, y + 4)], 1.3, both=True) for y in (510, 530, 552, 576)], *knees(c, WD)]
    pants(c, c.flat(WH, *pl), [(460, 79), (480, 83), (510, 90), (540, 94), (566, 95)], wide(c, 606, 826, 6) + [(842, 575, 33, -12, 36, 36), (852, 575, 28, -13, 30, 31)], f=[58, 60, 62, 63, 63], b=[56, 62, 68, 70, 69], end=0)
    for s in (1, -1):
        x = cx + s * 65; c.box('knee', x, 716, 30, 30, 41, 24, c.flat(WH, *[ln('F', [(555, y), (577, y + 2), (600, y)], 1.3, both=True) for y in (706, 722, 737)], R.line('F', [(557, 683), (597, 683), (601, 700), (600, 735), (593, 749), (561, 749), (553, 735), (553, 700), (557, 683)], OR, 7, both=True, taper=0, smooth=False)), mode='pants', sq=4, n=12, rnd=5, line=.5)
    c.belt(c.flat(GY, R.line('F', [(430, 458), (cx, 459), (594, 458)], GD, 1.2, taper=0), R.line('F', [(430, 470), (cx, 471), (594, 470)], GD, 1.2, taper=0)), 452, 478, (81, 84), (61, 62), (58, 61), t=6); c.box('buckle', cx, 465, 65, 15, 14, 7, c.flat('#c3c5cc', ln('F', [(cx - 6, 457), (cx - 6, 473)], 1.3), ln('F', [(cx + 6, 457), (cx + 6, 473)], 1.3)), sq=5)
    for s in (1, -1): c.box('pouch', cx + s * 74, 466, 38, 17, 28, 24, c.flat('#b4b6bd', ln('F', [(568, 456), (586, 460), (604, 456)], 1.6, both=True), *c.dots('F', [(586, 452)], 3.4, GD, rim=K, both=True)), yaw=s * 28, sq=5)
    BT = c.flat('#e9e7e8', R.band('y', 845, 866, GY, soft=.8), R.band('y', 864, 867, K, soft=.5), R.band('y', 905, 925, '#ffffff', soft=.8, wave=lambda x, d, y: d * .16), R.band('y', 903, 905.5, K, soft=.5, wave=lambda x, d, y: d * .16), R.band('y', 925, 927.5, K, soft=.5, wave=lambda x, d, y: d * .16), R.band('y', 950, 990, GY, soft=1)); c.shoes(BT, c.flat(GD), h=138, w=30, turn=22, cx=576, cd=-12, L=140, leg=1.16, sole_h=17)
    return c.done()


# ---------- 礼服 ----------
def champ():
    c = F('Champ'); R, cx = c.R, c.cx; WH, WD, K, GO, GD, TE, TD = '#fbf5ea', '#dccfbd', '#7a6248', '#dcb35c', '#97702c', '#3d8f93', '#2b6d74'
    tor(c, 642, [(288, 80), (350, 82), (420, 84), (480, 93), (560, 108), (642, 120)], f=[(288, 54), (340, 60), (440, 64), (540, 74), (642, 84)], b=[(288, 52), (340, 57), (430, 54), (540, 72), (642, 88)]); ln = lambda v, p, w=1.5, col=K, **k: R.line(v, p, col, w, taper=.1, **k)
    sw = lambda v, p, w=1.5, **k: R.line(v, p, GO, w, taper=.3, **k); trim = [R.band('v', .092, .112, GO, soft=.4), R.band('v', .888, .908, GO, soft=.4), R.band('v', .112, .1155, GD, soft=.2), R.band('v', .8845, .888, GD, soft=.2), R.band('y', 632, 650, GO, soft=.5), R.band('y', 630, 632, GD, soft=.4)]
    cu = [sw(v, p, 1.7, both=True) for v in 'FB' for p in ([(590, 618), (604, 606), (616, 612), (612, 622), (602, 618)], [(584, 600), (592, 586), (604, 584), (606, 594), (598, 596)], [(576, 622), (580, 604), (588, 596)])]
    flap = [(570, 466), (598, 462), (604, 480), (576, 485)]; CO = c.flat(WH, *[R.area('F', p, WD, both=True, alpha=.85) for p in ([(594, 330), (584, 360), (580, 430), (588, 440), (600, 360)], [(578, 500), (586, 560), (584, 628), (594, 628), (598, 560)])], ln('B', [(cx, 450), (cx, 540), (cx, 640)], 1.8), ln('B', [(430, 452), (cx, 458), (594, 452)], 1.4), *c.dots('F', [(474, 412), (470, 450)], 4.4, GO, rim=GD), *c.dots('B', [(490, 456), (534, 456)], 4.4, GO, rim=GD), ln('F', flap + flap[:1], 1.4, both=True, smooth=False), sw('F', [(574, 481), (603, 477)], 2.6, both=True), ln('F', [(564, 322), (582, 318)], 1.6), *cu, *trim)
    vv = [(cx - 40, 240), (cx + 40, 240), (cx + 26, 300), (cx, 342), (cx - 26, 300)]
    c.yoke(280); c.inner(c.flat(TE, R.area('F', vv, '#ffffff', smooth=False), ln('F', [vv[1], vv[2], vv[3], vv[4], vv[0]], 1.8, '#1f4f57', smooth=False), ln('F', [(cx, 342), (cx - 2, 400), (cx - 2, 495)], 1.6, '#1f4f57'), *c.dots('F', [(cx + 7, y) for y in (358, 392, 426, 458)], 3.8, GO, rim='#1f4f57'), R.area('F', [(534, 360), (545, 400), (545, 480), (536, 480)], TD, both=True, alpha=.7)), 250, 496, gap=9, dip=8, arc=64, name='vest')
    c.top(CO, 246, 642, open=[(246, 33), (290, 33), (340, 29), (400, 30), (470, 34), (560, 50), (642, 66)], lining='#e9dcc6', mode='coat', name='coat', hem=4, arc=6)
    c.flatcollar('lapel', c.flat(WH, R.band('v', .53, .60, GO, soft=.5), R.band('v', .52, .53, GD, soft=.4), *[sw('F', p, 1.5, both=True) for p in ([(548, 330), (556, 314), (552, 300), (560, 290)], [(552, 346), (560, 336), (564, 322)], [(560, 284), (566, 276), (562, 268)])]), [((541, None, 396), (545, None, 398)), ((541, None, 340), (564, None, 338)), ((543, None, 300), (577, None, 292)), ((544, None, 276), (570, None, 278)), ((546, 20, 252), (578, 26, 270)), ((545, -6, 239), (576, -12, 260)), ((538, -28, 234), (562, -50, 262)), ((cx, -39, 232), (cx, -63, 266))], n=23, t=5)
    c.flatcollar('shirtcollar', c.flat('#ffffff', R.band('v', .575, .60, '#b9bccb', soft=.5)), [((517, 36, 250), (532, 48, 272)), ((530, 27, 240), (546, 36, 262)), ((537, 6, 231), (546, 8, 248)), ((534, -22, 227), (543, -34, 246)), ((cx, -34, 226), (cx, -46, 246))], n=15, t=4)
    for s in (1, -1):                                                               # 领结
        c.add(R.ribbon('bow', [(cx + s * 4, 52, 258), (cx + s * 16, 57, 258), (cx + s * 27, 55, 264)], [9, 20, 23], 8, c.flat(TE, ln('F', [(cx + 6, 258), (cx + 16, 260)], 1.8, TD, both=True)), n=4, sec=6, line=.45), 'chest'); c.add(R.ribbon('bowtail', [(cx + s * 3, 53, 264), (cx + s * 11, 57, 280), (cx + s * 18, 60, 302)], [8, 15, 17, 3], 5, c.flat(TE), n=5, sec=6, line=.45), 'chest')
    c.box('bowknot', cx, 259, 53, 7, 8, 9, c.flat('#4ba0a3'), mode='chest', sq=3.5, n=8)
    c.sleeves(c.flat(WH, R.area('F', [(602, 386), (620, 402), (642, 400), (624, 416), (606, 420)], WD, both=True, alpha=.85)), t1=.80, cuff=(c.flat(WH, R.band('u', .28, .42, GO, soft=.5), R.band('u', .42, .435, GD, soft=.3), *[sw('F', p, 1.4, both=True) for p in ([(640, 492), (648, 484), (656, 492), (648, 498)], [(660, 490), (668, 482), (674, 490)])]), 32, 3)); c.sleeves(c.flat('#ffffff', R.band('u', .8, 1.1, '#c9cad6', soft=2)), t0=.90, t1=.99, cap=False, r=[(.9, 17, 17), (.99, 17, 17)], ts=[.95], name='shirtcuff', end=5); c.hands()
    TP, TQ = '#356a74', '#27525c'; pants(c, c.flat(TP, *knees(c, TQ), ln('F', [(cx, 500), (cx, 574)], 1.3, '#163840'), ln('F', [(567, 600), (568, 740), (572, 890)], 1.1, '#1d444d', both=True, alpha=.7)), [(480, 72), (510, 80), (566, 88)], [(606, 561, 43, 0, 50, 54)] + wide(c, 660, 905, 6) + [(922, 574, 27, -14, 30, 31)], f=[54, 56, 60], b=[52, 60, 64], end=6)
    c.shoes(c.flat('#6a4433'), c.flat('#3c261d'), h=68, w=26, turn=22, kind='low', cx=576, cd=-14, L=134, laces='#3a241b', seam='#4a2d21', sole_h=11)
    return c.done()
