# 深潜鱼：圆滚滚的青绿铠甲武士——圆头盔上三道金条、宽宽的面窗四边有框、里面一只大眼睛、下面一块像船头的护嘴（四道缝、两边金条），
# 头两边各一只蓝色大圆环，圆顶肩甲外下角一块金片，蛋形的前臂甲、三根往里弯的长爪，护膝、短腿、四个趾头的大圆脚，
# 背上一个比头还高、比肩还宽的大壳：一圈圈鼓起来的甲片、前沿一道金边，身后一条先往后再拐到一边的尾巴、一把上下两瓣的蓝鱼尾。
# 能骑着游：游的时候身子前倾四十度，人坐在壳顶那块平座上。甲片全是圆边的，颜色按面朝哪取（_re36.Armor）
from kit import *
from mons._mon36 import *
from mons._re36 import Armor, matcap

TEAL, DEEP, INK, AQUA = '#18a5aa', '#127381', '#0a3b44', '#5ad6cc'
PALE, BLUE, BLUE_D, BLUE_L, GOLD, GOLD_D = '#d9f4fb', '#399acd', '#24609a', '#6cc6ee', '#fcc849', '#c98c2b'
SC, SR = np.array((0, .150, .560)), np.array((.392, .300, .420))          # 壳的中心和半径
LIPY = -.46                                                                # 壳的前沿切在哪（单位球里的 y）
HIP = np.array((0, .04, .26))
LEAN = 40                                                                  # 载人游的时候身子前倾多少度
A = math.radians(LEAN)
SN = np.array((0, math.sin(A), math.cos(A)))                               # 座面朝哪：前倾以后正好朝上
SU = np.array((0, math.cos(A), -math.sin(A)))                              # 座面里朝后的方向
SEAT = np.array((0, .308, .932))                                           # 坐的那一点（静止姿势）


def shell_at(t, f, h=0.):
    """壳面上的一点和朝向：pole 是座的方向，t 离它多远（弧度），f 绕着它的角度（度，0 = 正后面）；前沿以前的都收到前沿上"""
    pole = unit((SEAT - SC) / SR); ex = np.array((1., 0, 0)); ey = np.cross(pole, ex); ey = ey * np.sign(ey[1])
    f = math.radians(f); q = pole * math.cos(t) + (ey * math.cos(f) + ex * math.sin(f)) * math.sin(t)
    if q[1] < LIPY:
        k = math.sqrt((1 - LIPY ** 2) / max(q[0] ** 2 + q[2] ** 2, 1e-6)); q = np.array((q[0] * k, LIPY, q[2] * k))
    n = unit(q / SR)
    return SC + q * SR + n * h, n


def shell_plate(t0, t1, f0, f1, gap=.018, cut=.20):
    """壳上一块甲片的六个角：上边平、下边收成钝尖，像龟壳"""
    g = lambda t: math.degrees(gap / max(math.sin(t), .3)); a0, a1, b0, b1 = f0 + g(t0), f1 - g(t0), f0 + g(t1), f1 - g(t1); dt = (t1 - t0) * cut
    q = [(t0 + gap, a0), (t0 + gap, a1), (t1 - dt, b1), (t1 - gap, b1 - (b1 - b0) * .26), (t1 - gap, b0 + (b1 - b0) * .26), (t1 - dt, b0)]
    P = [shell_at(*k) for k in q]
    return np.array([p for p, _ in P]), np.array([n for _, n in P])


def stripes(ctx, col):
    """头盔顶上从额头往后脑的三道金条：中间一道宽、两边各一道窄，都有深色边"""
    x, y, z = ctx.pos.T
    ax = np.abs(x)
    top = aa_mask((.735 - z).astype(np.float32), .003)
    for lo, hi in ((-.034, .034), (.060, .086)):
        d = np.abs(ax - (lo + hi) / 2) - (hi - lo) / 2
        for grow, c in ((.007, '#8a5a1c'), (0., GOLD)):
            t = (aa_mask((d - grow).astype(np.float32), .002) * top)[:, None]
            col = col * (1 - t) + rgb(c) * t
        t = (aa_mask((d + .016).astype(np.float32), .002) * top)[:, None] * (.0 if lo < 0 else 0.)
        col = col * (1 - t) + rgb('#ffe28a') * t
    # 盔的接缝：两边各一道从额角往后
    t = (aa_mask((np.abs(ax - .122) - .004).astype(np.float32), .002) * top)[:, None]
    return col * (1 - t) + rgb(INK) * t


def squeeze(v, h, half=.136):
    """面窗的贴片收到框里：改 x、z，重新贴回头盔的面上"""
    v = np.asarray(v, float).copy()
    k = half / max(np.abs(v[:, 0]).max(), 1e-6); zc = (v[:, 2].max() + v[:, 2].min()) / 2; kz = .066 / max(np.ptp(v[:, 2]) / 2, 1e-6)
    for i, q in enumerate(v):
        x, z = q[0] * k, .640 + (q[2] - zc) * kz              # 上下沿都压在框后面
        v[i] = (x, float(h.surface((x, -.15, z), (0, -1, 0))[0][1]) - .0095, z)
    return v


def visor_eye(size=192, aa=4):
    """面窗里的整张画：满满的眼白、一只大眼仁（外圈深蓝、里面浅蓝、灰蓝瞳孔、一点高光），上沿有头盔的影子"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa)
    cv.fill_all('#eefaff')
    cv.fill(cv.sd_round_box(0, .98, 1.1, .20, .05), '#a9d3e2')
    cv.fill(cv.sd_round_box(.98, 0, .10, 1.1, .02), '#c4e4ee')
    ix, iy, rx, ry = -.13, .0, .47, 1.02
    e = cv.sd_ellipse(ix, iy, rx, ry)
    cv.fill(e, '#1d5f8d')
    cv.push_clip(e)
    cv.fill(cv.sd_ellipse(ix, iy, rx * .90, ry * .90), '#3d8fc4')
    cv.fill(cv.sd_ellipse(ix + .01, iy - .02, rx * .72, ry * .74), '#9fe2f1')
    cv.fill(cv.sd_ellipse(ix - .03, iy + .04, rx * .42, ry * .44), '#2f6f8f')
    cv.fill(cv.sd_ellipse(ix + .10, iy + .34, rx * .22, ry * .22), '#ffffff')
    cv.fill(cv.sd_ellipse(ix - .15, iy - .40, rx * .09, ry * .09), '#ffffff')
    cv.pop_clip()
    return cv.render()


def pad_skin(c, r):
    """肩甲：上沿一道亮、右下一片暗、外面偏下一块折线边的金片（上半亮、下半暗）"""
    def f(ctx, col):
        q = unit((ctx.pos.astype(float) - c) / r); x, y, z = q.T; mix = lambda c0, c1, t: c0 + (rgb(c1) - c0) * t[:, None]; R_ = float(np.mean(r))
        lit = z * .93 - x * .20 - y * .30
        col = mix(col, DEEP, aa_mask((lit + .12 - .16 * np.abs(((x - y) * 1.1) % 1. - .5)) * R_, .003)); col = mix(col, AQUA, aa_mask((np.maximum(.86 - lit, lit - .95)) * R_, .003) * .9)
        a = np.degrees(np.arctan2(-y, x)); e = np.degrees(np.arcsin(np.clip(z, -1, 1)))
        d = np.maximum(np.maximum(np.maximum(-30 - a, a - 84 - .55 * e), e - 14 + .30 * np.abs(a - 26)), -62 - e) * .0175 * R_
        col = mix(col, '#7a4d18', aa_mask(d - .006, .0016)); g = np.repeat(rgb(GOLD)[None], len(q), 0) + (rgb(GOLD_D) - rgb(GOLD)) * aa_mask((e + 16 + .15 * a) * .0175 * R_, .002)[:, None]
        return col + (g - col) * aa_mask(d, .0016)[:, None]
    return f


def guard_skin(ctx, col):
    """护嘴：正中一道棱线，左右各两道缝，两边各一条金带，下半截暗"""
    x, y, z = ctx.pos.T.astype(float); ax = np.abs(x); mix = lambda c0, c, t: c0 + (rgb(c) - c0) * t[:, None]
    col = mix(col, DEEP, aa_mask(z - .498 + .10 * ax, .003)); col = mix(col, AQUA, aa_mask(.592 - z, .003) * (ax < .150))
    for x0, w, z0, z1 in ((.041, .0100, .574, .492), (.103, .0076, .572, .520)):
        d = np.hypot(np.maximum(np.abs(ax - x0) - w * .45, 0), np.maximum(np.abs(z - (z0 + z1) / 2) - (z0 - z1) / 2 + w * .55, 0)) - w * .55
        col = mix(col, '#0d5662', aa_mask(d - .0042, .0016)); col = mix(col, '#07303a', aa_mask(d, .0016))
    for x0, w in ((0., .0030), (.074, .0026)):
        col = mix(col, INK, aa_mask(np.abs(ax - x0) - w, .0015))
    a = np.degrees(np.arctan2(ax / .176, -(y + .205) / .190)); d = (np.abs(a - 49.5) - 4.6) * .0036
    col = mix(col, DEEP, aa_mask(-d - .02, .003) * (a > 54))
    col = mix(col, '#8a5a1c', aa_mask(d - .0045, .0016)); return mix(mix(col, GOLD, aa_mask(d, .0016)), GOLD_D, aa_mask(d, .0016) * (z < .525))


def build():
    m = Mon('deepdiver', gait='biped', energy=.75, heaviness=1.3, plant=True, habit='look', attack_style='swipe',
            arms_wide=True, punch=True, tex_size=512)
    m.bone('body', None, tuple(HIP), (0, -.01, .50))
    m.bone('head', 'body', (0, -.11, .50), (0, -.17, .90))
    m.bone('arm.L', 'body', (.250, -.03, .585), (.350, -.065, .40), both=True)
    m.bone('hand.L', 'arm.L', (.350, -.065, .40), (.375, -.16, .13))
    m.bone('hand.R', 'arm.R', (-.350, -.065, .40), (-.375, -.16, .13))
    m.bone('leg.L', None, (.14, .02, .27), (.17, -.06, 0), both=True)
    m.bone('tail1', 'body', (0, .24, .27), (-.30, .41, .26))
    m.bone('tail2', 'tail1', (-.54, .10, .35), (-.74, -.02, .41))

    # ---- 头盔：圆顶、前面平一点好放宽面窗 ----
    h = Clay(k=.03)
    h.ell((0, -.15, .690), (.188, .172, .180), bone='head', name='head')
    h.box((0, -.175, .640), (.172, .152, .100), round=.075, bone='head', name='front')
    head = m.add(h.build('head', Skin(TEAL, gradient(DEEP, axis=(0, 1, 0), lo=-.16, hi=.02, alpha=.6), stripes, shade=.6), tris=250,
                         face=False))
    face(m, head, style='single', at=(0, -.34, .640), size=(.266, .150), gap=0, iris='#6fc3e0', pupil='#1d4f66',
         rim=INK, sclera='#eefbff', mouth=None, cheek=None, nose=None, brow=None, skin_col=TEAL)
    for p in m.parts:
        if p.name == 'eye':
            p.img = visor_eye(p.img.shape[1])
            p.v = squeeze(p.v, h)
        elif p.name.startswith(('lid', 'face_hit', 'face_faint')):    # 眨眼、挨打、晕倒的贴片往前挪，别让鼓出来的大眼睛从中间露出来
            p.v = np.asarray(p.v, float) + (0, -.012, 0)
            side = np.clip((np.abs(p.v[:, 0]) - .045) / .040, 0, 1)            # 两边那一列收到面窗边上、再往前包：闭眼、挨打时不露眼白
            p.v[:, 0] = np.clip(p.v[:, 0], -.082, .082); p.v[:, 1] -= .026 * side
            p.v[:, 1] += .42 * np.maximum(p.v[:, 2] - .655, 0)        # 藏着的时候上沿跟着头盔往后斜，不在眼睛上露出一道黑线
    fy = lambda x, z: float(h.surface((x, -.15, z), (0, -1, 0))[0][1])

    W = Armor(['teal', 'deep', 'dark', 'gold'])
    img = matcap([(TEAL, AQUA, DEEP, .36), (DEEP, '#1c9aa0', '#0d5662', .30), ('#0f5764', '#157481', '#0a3f4a', .2), (GOLD, '#ffe79c', GOLD_D, .16)])
    B = lambda *a, **k: W.ball(*a, **k)
    # 面窗的框：上面厚厚一道眉梁，两边和下沿细一圈，四边都压着面窗的边
    Q = lambda x, z, o: (x, fy(min(abs(x), .158) * np.sign(x), z) - o + max(abs(x) - .158, 0) * 1.0, z)
    top = [Q(-.166, .690, .004), Q(-.146, .722, .010), Q(-.085, .716, .012), Q(0, .708, .012), Q(.085, .716, .012), Q(.146, .722, .010), Q(.166, .690, .004)]
    W.tube('head', 'teal', top, [.022, .027, .026, .025, .026, .027, .022], segs=6, samples=8, both=False)
    W.tube('head', 'teal', [Q(.156, .702, .006), Q(.160, .640, .008), Q(.148, .584, .012)], [.022, .021, .018], segs=5, samples=4)
    W.tube('head', 'teal', [Q(-.150, .588, .012), Q(-.070, .574, .012), Q(0, .584, .016), Q(.070, .574, .012), Q(.150, .588, .012)], [.016, .015, .016, .015, .016], segs=5, samples=7, both=False)
    # 护嘴：船头一样圆圆地往前鼓，中间一道棱
    gd = blob('guard', (0, -.205, .530), (.176, .190, .078), Skin(TEAL, guard_skin), bone='head', e=.62, nu=16, nv=6)
    v = gd.v; lo = np.clip((.530 - v[:, 2]) / .078, 0, 1); fr = np.clip(1 - np.abs(v[:, 0]) / .15, 0, 1) * (v[:, 1] < -.2)
    v[:, 0] *= 1 - .24 * lo ** 1.5; v[:, 1] = -.205 + (v[:, 1] + .205) * (1 - .10 * lo ** 1.5) - .030 * fr; v[:, 2] += .014 * (np.abs(v[:, 0]) < .08) * (v[:, 1] < -.25) * (v[:, 2] > .56) - .016 * fr * lo
    gd.n = Armor._nrm(v, np.array([t for f in gd.f for t in ([f] if len(f) == 3 else [[f[0], f[1], f[2]], [f[0], f[2], f[3]]])]))
    m.add(gd)
    # 头盔侧面伸出来的粗销子、耳扣
    cen = np.array((.236, -.185, .860))
    W.tube('head', 'teal', [(.120, -.165, .785), (.176, -.196, .820), tuple(cen + (-.012, -.040, -.006))], [.046, .040, .034], segs=6, samples=3)
    B('head', 'deep', (.150, -.172, .795), (.052, .052, .052), e=.9, nu=7, nv=4)
    B('head', 'teal', (.190, -.145, .645), (.030, .052, .064), e=.75, nu=8, nv=4)
    B('head', 'deep', (.212, -.148, .645), (.014, .022, .034), e=.8, nu=6, nv=3)
    for s, k in ((1, 'L'), (-1, 'R')):
        # 蓝色大圆环：外上角横着箍两道短短的金带，洞里两圈深蓝
        cc = cen * (s, 1, 1)
        ring = [tuple(cc + (.080 * math.sin(a), 0, .080 * math.cos(a))) for a in np.linspace(0, 2 * np.pi, 15)]

        def gold(ctx, c0, cen=cc, s=s):
            a = np.degrees(np.arctan2((ctx.pos[:, 0] - cen[0]) * s, ctx.pos[:, 2] - cen[2]))
            for a0, w0 in ((29., 6.), (47., 7.), (65., 6.)):
                d = np.abs(a - a0) - w0
                for grow, c in ((3.0, '#8a5a1c'), (0., GOLD if a0 != 47. or s < 0 else '#6d9c8a')):
                    t = aa_mask(((d - grow) * .0015).astype(np.float32), .0016)[:, None]
                    c0 = c0 * (1 - t) + rgb(c) * t
            return c0

        def lit(ctx, c0, cen=cc):
            q = ctx.pos - cen; r = np.hypot(q[:, 0], q[:, 2]); d = (q[:, 2] * .92 - q[:, 0] * .38) / np.maximum(r, 1e-6)
            c0 = c0 + (rgb(BLUE_L) - c0) * (aa_mask((.42 - d) * .05, .003) * aa_mask(.086 - r, .003))[:, None]
            return c0 + (rgb('#2b75ad') - c0) * np.maximum(aa_mask((d + .35) * .05, .003), aa_mask(r - .062, .003) * .9)[:, None]
        m.add(tube(f'ring.{k}', ring, [.031] * len(ring), Skin(BLUE, lit, gold), bone='head', segs=5, samples=14, up=(0, 1, 0)))
        rim_ = lambda ctx, c0, cen=cc: c0 + (rgb('#123d66') - c0) * aa_mask(np.abs(np.hypot(ctx.pos[:, 0] - cen[0], ctx.pos[:, 2] - cen[2]) - .036) - .003, .0015)[:, None]
        m.add(blob(f'hole.{k}', tuple(cc + (0, .006, 0)), (.060, .012, .060), Skin('#245f94', patch('#2f7db0', shape='front', c=tuple(cc + (.004, 0, -.004)), r=(.034, .034), depth=.1), rim_),
                   bone='head', nu=9, nv=3, line=0))

    # ---- 身子：两块鼓胸甲、白肚板、腰带扣、两边的胯甲 ----
    B('body', 'dark', (0, .02, .385), (.205, .165, .185), e=.85, nu=8, nv=5, both=False)
    B('body', 'teal', (.114, -.128, .462), (.132, .118, .100), rot=(-8, 4, -14), e=.72, nu=8, nv=6)
    B('body', 'deep', (.186, -.065, .375), (.058, .100, .072), rot=(0, 10, -20), e=.75, nu=7, nv=4)
    m.add(blob('belly', (0, -.120, .345), (.138, .118, .082), Skin(PALE, patch('#a9d6e3', shape='ell', c=(.05, -.20, .285), r=(.20, .2, .045)), patch('#a9d6e3', shape='ell', c=(0, -.20, .430), r=(.20, .2, .038))),
               bone='body', e=.75, nu=10, nv=5))
    B('body', 'teal', (0, -.165, .245), (.056, .062, .046), e=.6, nu=8, nv=4, both=False)
    B('body', 'teal', (.112, -.095, .262), (.092, .108, .054), rot=(6, 24, -16), e=.72, nu=8, nv=5)
    m.add(blob('skirt', (0, .010, .182), (.205, .150, .058), Skin('#5fb4c4', patch('#3d95a6', shape='ell', c=(.10, -.1, .150), r=(.15, .2, .035))), bone='body', e=.8, nu=8, nv=4))

    # ---- 大壳：里面一个深色的芯，外面一圈一圈鼓起来的甲片，前沿平平地切掉 ----
    sh = blob('shell', tuple(SC), tuple(SR * .985), Skin('#0d4b56'), nu=11, nv=6)
    sh.v[:, 1] = np.maximum(sh.v[:, 1], SC[1] + (LIPY - .02) * SR[1])
    sh.n = unit(np.asarray(sh.n, float) * (1, 1, .35)) if sh.n is not None else unit((sh.v - SC) / SR ** 2 * (1, 1, .35))      # 甲片缝里的芯不接顶上的高光，免得发灰
    m.add(sh)
    for t0, t1, fs in ((.36, .94, [i * 60. for i in range(6)]), (.95, 1.50, [i * 45. + 22.5 for i in range(8)]), (1.51, 2.12, [-112.5, -67.5, -22.5, 22.5, 67.5, 112.5])):
        w = 30. if t0 < .5 else 22.5
        for f_ in fs:
            P, N = shell_plate(t0, t1, f_ - w, f_ + w)
            if (P[:, 1] < SC[1] + (LIPY + .03) * SR[1]).sum() >= 4: continue                     # 全挤在前沿上的不要
            W.plate('body', 'teal', P, N, lift=.024, inset=.20)
    # 壳前沿的金边：从头盔后面绕过来，压在两边肩甲外面，往下收到腰边
    q = math.sqrt(1 - LIPY ** 2) * 1.015; rim = [(SR[0] * q * math.sin(a), SC[1] + LIPY * SR[1] - .004, SC[2] + SR[2] * q * math.cos(a)) for a in np.radians([-150, -128, -104, -80, -56, -28, 0, 28, 56, 80, 104, 128, 150])]
    W.tube('body', 'gold', rim, [.020] + [.030] * 11 + [.020], segs=5, samples=13, both=False, up=(0, 1, 0))
    # 壳顶的平座：八角的一块平板，四周一圈窄窄的金边，前后都没有突起
    for rx, ry, h1, cell in ((.170, .142, -.004, 'gold'), (.144, .118, .006, 'teal')):
        P = np.array([SEAT + SN * h1 + np.array((1., 0, 0)) * rx * math.sin(t) + SU * ry * math.cos(t) for t in np.radians(np.arange(8) * 45 + 22.5)])
        W.plate('body', cell, P, np.broadcast_to(SN, P.shape), lift=.004, inset=.10, sink=.05, crown=0.)

    # ---- 肩甲（圆顶）、上臂、蛋形前臂甲、手掌、三根往里弯的爪 ----
    pc, pr = np.array((.272, -.040, .592)), np.array((.106, .114, .104))
    pad = blob('pad.L', tuple(pc), tuple(pr), Skin(TEAL, pad_skin(pc, pr)), bone='arm.L', e=.82, nu=9, nv=6)
    m.add(pad, both=True)
    B('arm.L', 'deep', (.322, -.055, .465), (.062, .070, .075), rot=(0, -18, 0), e=.8, nu=7, nv=4)
    B('hand.L', 'teal', (.332, -.090, .345), (.056, .074, .078), rot=(10, -8, 0), e=.8, nu=7, nv=4)
    B('hand.L', 'teal', (.404, -.055, .368), (.066, .088, .116), rot=(8, -8, 0), e=.78, nu=9, nv=6)
    B('hand.L', 'teal', (.372, -.120, .238), (.078, .080, .056), rot=(10, 0, 0), e=.75, nu=8, nv=4)
    for (x, y), tip in (((.316, -.150), (.018, -.012)), ((.374, -.176), (-.012, -.004)), ((.426, -.146), (-.034, .006))):
        W.tube('hand.L', 'teal', [(x, y + .02, .225), (x + (x - .372) * .16, y - .018, .178), (x + tip[0] * .6, y - .020, .135), (x + tip[0], y + tip[1], .098)], [.031, .034, .026, .003], segs=5, samples=3)

    # ---- 腿脚：大腿、护膝、往下微微张开的小腿、圆圆的大脚四个趾 ----
    B('leg.L', 'teal', (.152, -.050, .240), (.098, .106, .088), rot=(-10, 0, 0), e=.85, nu=8, nv=5)
    B('leg.L', 'teal', (.168, -.158, .168), (.049, .040, .046), rot=(-8, 0, -8), e=.62, nu=8, nv=4)
    W.tube('leg.L', 'deep', [(.158, -.040, .205), (.166, -.050, .130), (.172, -.060, .060)], [.066, .064, .086], segs=8, samples=4)
    B('leg.L', 'teal', (.175, -.078, .036), (.100, .118, .044), e=.8, nu=9, nv=5, bend=lambda P: np.c_[P[:, 0], P[:, 1], np.maximum(P[:, 2], -.80)])
    for x, y in ((-.076, -.138), (-.027, -.166), (.026, -.166), (.076, -.138)):
        B('leg.L', 'teal', (.175 + x, y - .012, .032), (.029, .040, .031), rot=(0, 0, x * 260), e=.8, nu=6, nv=4)

    # ---- 尾巴：从正后面伸出来，先往后、再拐到一边；前半截一节一节青色的鳞甲，后半截蓝的 ----
    STEM = [(0, .235, .265), (-.060, .370, .245), (-.210, .430, .245), (-.390, .345, .285), (-.550, .110, .366)]
    m.add(tube('stem', STEM, [.085, .076, .062, .048, .036], Skin(BLUE_D, gradient(BLUE, axis=(0, 0, 1), lo=.25, hi=.31)), bone='tail1', segs=5, samples=6))
    SP = Path([(*p, r) for p, r in zip(STEM, (.090, .084, .070, .056, .042))], n=60)
    for k, u in enumerate((.24, .40, .55)):
        T = SP.tan(u); T = np.asarray(T).reshape(3); c_ = np.asarray(SP.at(u)).reshape(3); r_ = float(SP.rad(u)) * 1.16
        az = math.degrees(math.atan2(T[1], T[0]))
        B('tail1', 'teal' if k % 2 == 0 else 'deep', tuple(c_), (.074, r_, r_ * .96), rot=(0, 0, az), e=.8, nu=7, nv=4, both=False)

    ax_ = dict(at=(-.545, .102, .378), dir=(0, 0, 1), face=(.50, -.86, .0), thick=.054, rim=.012, cup=.02, size=1.0)
    f0 = Puff([(-.1, 0), (0, .1), (.1, 0)], **ax_)
    o = np.array(f0.at(0, 0)); sx = 1 if (np.array(f0.at(.1, 0)) - o)[0] > 0 else -1
    L = lambda pts: [(sx * p[0] * .00275, p[1] * .00275) + tuple(p[2:]) for p in pts]
    out = L([(8, -28), (10, 14), (4, 42), (-10, 66), (-34, 80), (-60, 88, 1), (-57, 72), (-53, 56, 1), (-62, 52, 1), (-61, 40), (-56, 28, 1), (-63, 23, 1),
             (-56, 10), (-46, 0, 1), (-66, -6, 1), (-70, -20, 1), (-84, -30), (-94, -36, 1), (-90, -46, 1), (-103, -54, 1), (-101, -62, 1), (-116, -76, 1), (-84, -83),
             (-46, -80), (-20, -62), (-2, -44)])
    f = Puff(out, **ax_)
    lay = [f.fill('#2f86bd', L([(8, -28), (10, 14), (4, 42), (-6, 60), (-12, 30), (-18, 2), (-34, -20), (-60, -60), (-40, -78), (-20, -62), (-2, -44)])),
           f.along(BLUE_D, .30, .0) if False else f.line(BLUE_L, L([(-57, 78), (-40, 60), (-26, 34)]), .010),
           f.line(BLUE_L, L([(-108, -70), (-80, -68), (-56, -56)]), .010), f.line(BLUE_L, L([(-90, -42), (-70, -38), (-48, -28)]), .008),
           f.line(BLUE_L, L([(-60, 46), (-46, 32), (-34, 16)]), .008)]
    for q in ([(-53, 56), (-36, 34), (-14, 0)], [(-56, 28), (-40, 14), (-16, -6)], [(-22, 74), (-14, 46), (-8, 10)],
              [(-90, -46), (-62, -42), (-18, -16)], [(-101, -62), (-70, -58), (-16, -24)], [(-70, -20), (-48, -20), (-18, -10)], [(-46, 0), (-30, -2), (-12, -6)]):
        lay.append(f.line(INK, L(q), .0085))
    m.add(f.part('fan', Skin(BLUE, *lay, shade=.35), bone='tail2', tris=165))

    core = lambda P: np.linalg.norm((P - SC) / (SR * .97), axis=1) + (P[:, 1] < SC[1] + LIPY * SR[1] + .012) * 9.
    skull = lambda P: np.linalg.norm((P - (0, -.15, .690)) / (.180, .164, .172), axis=1)
    m.add(W.part('armor', img, extra=[('body', core), ('head', skull)]))
    for p in m.parts:                                     # 大独眼的贴片格子减一半
        if p.name == 'eye':
            p.name = 'face_eye'
    finish(m, {'head': 1.7, 'guard': 1.7, 'fan': .85, 'shell': .1, 'belly': .6, 'skirt': .3, 'ring*': 1.5, 'hole*': .8, 'pad*': 1.1, 'stem': .3}, skip=('head', 'guard', 'armor'))
    return moves(m)


def moves(m):
    def lean(P, deg, lift=(0, 0, 0)):
        """身子绕胯往前倾 deg 度"""
        P('body', R(X, deg), loc=tuple(np.array(lift, float)))

    def swim(P, u):
        t = 2 * math.pi * u
        P('root', loc=(0, 0, .18 + .016 * math.sin(2 * t)))
        lean(P, LEAN + 1.5 * math.sin(2 * t))
        P('head', R(X, -25 - 2 * math.sin(2 * t - .4)))
        P('tail1', R(Z, -98 + 12 * math.sin(t)), R(X, -30))           # 尾巴转到正后面，像鱼一样左右拍
        P('tail2', R(Z, -34 + 28 * math.sin(t - .9)))
        for s, k in ((1, 'L'), (-1, 'R')):
            a = t + (0 if s > 0 else math.pi)
            P('arm.' + k, R(X, -62 + 28 * math.sin(a)), R(Y, -s * (12 + 8 * math.cos(a))))
            P('hand.' + k, R(X, -12 - 14 * math.sin(a - .8)))
            # 腿往后伸平、脚底朝后，上下打水
            P('leg.' + k, R(X, 92 + 14 * math.sin(2 * t + (0 if s > 0 else math.pi))))

    def carry(P, u):
        t = 2 * math.pi * u
        lean(P, LEAN + .8 * math.sin(t))                  # 壳顶的平座放平
        P('head', R(X, -25 - .8 * math.sin(t)))
        P('tail1', R(Z, 6 * math.sin(t)), R(X, -38))
        for k in 'LR':
            P('arm.' + k, R(X, -66))
            P('hand.' + k, R(X, -10))

    def kneel(P, u):
        q = ss(u / .9)
        d = .098 * q
        P('body', R(X, 22 * q), loc=(0, 0, -d))
        P('head', R(X, -18 * q))
        P('tail1', R(X, -14 * q), R(Y, 15 * q))              # 身子落下去，尾巴往上抬，不碰地
        for s, k in ((1, 'L'), (-1, 'R')):
            P('arm.' + k, R(X, -48 * q), R(Y, -s * 12 * q))
            P('hand.' + k, R(X, -16 * q))
            # 腿往两边压短，脚踩在原地
            sq = 1 - .348 * q
            P('leg.' + k, loc=(s * .012 * q, 0, -d * .96), scale=(1 + .1 * q, sq, 1 + .1 * q))

    def quiet(cw):
        lean_tracks(cw)
        if cw.name == 'run':                              # 它跑不起来：胳膊别甩到地里
            for b in ('arm.L', 'arm.R', 'hand.L', 'hand.R'):
                limit(cw, b, total=12)
            for b in ('body',):
                limit(cw, b, pitch=(-4, 6))
    ride_clips(m, {'swim': (32, True, steps(32, 8), swim), 'carry': (60, True, steps(60, 4), carry),
                   'kneel': (24, False, [1, 6, 11, 16, 21, 25], kneel)}, fix=quiet)
    return m
