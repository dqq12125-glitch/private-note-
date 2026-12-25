# 心情孔雀：纯白的大鸟，长脖子小脑袋，头顶三根橙红小杆顶着一团白云，背后竖着一大扇彩色圆头尾羽，
# 尾羽外头一道淡淡的彩虹；翅膀收在身侧（三层扇贝羽 + 长飞羽），两条细腿。能骑：背是平的，尾扇当靠背
from kit import *
from mons._fly31 import *

WHITE, SHADE, LINE, INK = '#f8fbfd', '#c9d8e8', '#8aa0bb', '#233350'
BEAK, FOOT, CLAW, RED, ORANGE = '#aebdcd', '#e3eaf2', '#55667d', '#e8574d', '#f59a3c'
C_PUR, C_VIO, C_BLUE, C_RED = '#9a55bd', '#7a55b8', '#3f96d6', '#ee5549'
C_ORG, C_YEL, C_GRN, C_TEAL = '#f8953a', '#ffd94a', '#83c655', '#3fb08c'
TAIL0 = (0, .285, .40)          # 尾扇的圆心：靠后放，座位长一点，收着的翅膀也不和尾羽打架
NECK = [(0, -.115, .43), (0, -.172, .56), (0, -.182, .685), (0, -.192, .755)]


def paddle(name, ang, length, width, col, depth, r0=.08, thick=.019, lean=.16, bone='tail1', segs=6, long=True):
    """一根圆头尾羽（像一把厚厚的圆头桨）：ang 是从正前方看的角度（0 = +X 水平，90 = 正上），depth 前后错开免得叠在一起打架。
    往下的几根一律往后靠一点，给收着的翅膀让位置"""
    a = math.radians(ang)
    sn = math.sin(a)
    back = .10 + (lean - .10) * sn if sn > 0 else .10 + .13 * min(1., -sn / .3)
    d = unit((math.cos(a), back, sn))
    n = unit(np.array((0., -1., 0.)) - d * -d[1])
    side = unit(np.cross(d, n))
    base = np.array(TAIL0, float) + (0, depth, 0)
    us = [0, .45, .86, .94, .985, 1.0] if long else [0, .55, .82, .95, 1.0]
    ws = [.42, .74, 1.0, .82, .42, 0] if long else [.5, .9, 1.0, .62, 0]
    rings = len(us)
    V, UV, F, FL = [], [], [], []
    for i in range(rings - 1):
        p = base + d * (r0 + (length - r0) * us[i])
        for j in range(segs):
            t = 2 * math.pi * j / segs
            V.append(p + side * math.cos(t) * width * ws[i] + n * math.sin(t) * thick * (.5 + .5 * ws[i]))
            FL.append((length * us[i], math.cos(t) * width * ws[i]))
    for i in range(rings - 2):
        for j in range(segs):
            a0, b0 = i * segs + j, i * segs + (j + 1) % segs
            F.append([a0, b0, b0 + segs, a0 + segs])
    top, bot = len(V), len(V) + 1
    V += [base + d * length, base + d * (r0 - .02)]
    FL += [(length, 0), (-.02, 0)]
    for j in range(segs):
        F.append([(rings - 2) * segs + j, (rings - 2) * segs + (j + 1) % segs, top])
        F.append([(j + 1) % segs, j, bot])
    V = np.array(V)
    # 保证法线朝外
    f0 = F[0]
    nn = np.cross(V[f0[1]] - V[f0[0]], V[f0[2]] - V[f0[0]])
    if nn @ (V[f0].mean(0) - (base + d * (r0 + (length - r0) * .14))) < 0:
        F = [q[::-1] for q in F]
    tone = rgb(col)
    c0 = length - width * (1.02 if long else 1.0)               # 圆头上那块圆的中心

    def paint(ctx, col0):
        q = ctx.pos - base
        u = q @ d
        s = np.abs(q @ side)
        col0 = mix(tone * .74, tone, smoothstep(r0, r0 + (length - r0) * (.62 if long else .5), u)[:, None])      # 根上深、越往外越亮
        m = smoothstep(.0052, .0030, s) * smoothstep(c0 - width * .9, c0 - width * 1.15, u)
        col0 = mix(col0, tone * .58, (m * (1. if long else .0))[:, None])                          # 中间一道细羽轴
        r = np.hypot((u - c0) / 1.06, s)
        col0 = mix(col0, tone * .62, (smoothstep(width * .90, width * .86, r) * (u < c0 + width * .2))[:, None] * .9)      # 圆头的边：朝根那边一弯深线
        return mix(col0, mix(tone, '#ffffff', .22), smoothstep(width * .83, width * .78, r)[:, None])       # 圆头：干净的浅一档
    p = Part(name, V, F, Skin(col, paint, shade=.05), bone=bone, sharp=None)
    p._flat = np.array(FL)
    return p


def fan(m):
    # 左边（原画看得见的那一大扇）和上面
    rows = [(212, .45, .057, C_PUR), (196, .50, .060, C_VIO), (180, .51, .061, C_BLUE), (165, .51, .061, C_RED),
            (150, .51, .062, C_YEL), (135, .51, .062, C_GRN), (120, .52, .062, C_TEAL), (105, .52, .062, C_BLUE),
            (90, .51, .062, C_PUR),
            (75, .52, .062, C_RED), (60, .52, .062, C_ORG), (45, .51, .062, C_YEL), (30, .51, .062, C_GRN),
            (15, .51, .061, C_TEAL), (0, .51, .061, C_BLUE), (-16, .50, .060, C_VIO), (-32, .45, .057, C_PUR)]
    for i, (a, L, w, col) in enumerate(rows):
        m.add(paddle(f'plume{i}', a, L, w, col, depth=.022 * (i % 2)))
    # 里面一圈短羽，颜色错开
    inner = [(187, C_PUR), (158, C_ORG), (128, C_GRN), (113, C_TEAL), (98, C_VIO), (67, C_RED), (37, C_YEL), (7, C_TEAL)]
    for i, (a, col) in enumerate(inner):
        m.add(paddle(f'short{i}', a, .275, .040, col, depth=-.030, lean=.14, thick=.016, long=False))


def rainbow(m):
    cols = ['#f7a3a8', '#fac795', '#fbeea0', '#bfe8ab', '#aed9f7', '#cdb9ee']
    n, R0, R1, th = 17, .548, .645, .009
    V, F = [], []
    ang = np.linspace(math.radians(18), math.radians(162), n)
    for i, a in enumerate(ang):
        k = .35 + .65 * min(1, min(i, n - 1 - i) / 4)            # 两头收细
        mid = (R0 + R1) / 2
        for r, y in ((mid - (R1 - R0) / 2 * k, -th), (mid + (R1 - R0) / 2 * k, -th),
                     (mid + (R1 - R0) / 2 * k, th), (mid - (R1 - R0) / 2 * k, th)):
            V.append((r * math.cos(a), TAIL0[1] + .115 + y, TAIL0[2] - .045 + r * math.sin(a)))
    for i in range(n - 1):
        for j in range(4):
            a0, b0 = i * 4 + j, i * 4 + (j + 1) % 4
            F.append([a0, a0 + 4, b0 + 4, b0])
    F += [[0, 1, 2, 3], [(n - 1) * 4 + q for q in (3, 2, 1, 0)]]
    V = np.array(V)
    f0 = F[0]
    nn = np.cross(V[f0[1]] - V[f0[0]], V[f0[2]] - V[f0[0]])
    if nn @ (V[f0].mean(0) - V[:8].mean(0)) < 0:
        F = [q[::-1] for q in F]

    def bands(ctx, col0):
        r = np.hypot(ctx.pos[:, 0], ctx.pos[:, 2] - (TAIL0[2] - .045))
        for i, c in enumerate(cols):
            hi = R1 - (R1 - R0) * i / len(cols)
            col0 = mix(col0, c, smoothstep(hi + .003, hi - .003, r)[:, None])
        return col0
    p = Part('rainbow', V, F, Skin(cols[0], bands, glow=.55, shade=0), bone='tail1', sharp=40, line=0.)
    p.loose = True
    m.add(p)


def wings(m):
    # 收着的大翅膀：肩头圆，上面几排扇贝小羽，下面五根长飞羽，羽尖一根一根分开、圆头
    tip = (0., .53)
    out = [(-.030, -.040), (-.082, .008), (-.106, .090), (-.104, .190), (-.086, .310), (-.052, .430), (-.018, .515), (.002, .533), (.020, .512), (.018, .452, 1),
           (.040, .482), (.057, .492), (.071, .468), (.062, .402, 1), (.082, .428), (.099, .432), (.110, .405), (.094, .342, 1),
           (.111, .364), (.127, .362), (.134, .332), (.112, .276, 1), (.128, .290), (.141, .280), (.142, .245), (.120, .205, 1),
           (.134, .150), (.122, .070), (.086, .005), (.030, -.040)]
    w = Puff(out, at=(.196, -.135, .475), dir=(.07, .70, -.70), face=(1, -.04, .06), thick=.046, rim=.014, cup=-.034)
    SOFT = '#d7e1ec'

    def cups(y0, xs, h, wd=.0050):
        """一排 U 形小羽：xs 是两两相邻的分界"""
        return [w.line(LINE, [(a, y0 + sl * a), (a * .82 + b * .18, y0 + sl * a + h * .75), ((a + b) / 2, y0 + sl * (a + b) / 2 + h),
                              (a * .18 + b * .82, y0 + sl * b + h * .75), (b, y0 + sl * b)], wd, taper=False) for a, b in zip(xs[:-1], xs[1:])]
    sl = -.25
    rows = cups(.080, [-.066, -.022, .022, .066, .108], .026) + cups(.140, [-.092, -.048, -.004, .040, .084, .126], .030) \
        + cups(.205, [-.100, -.052, -.004, .044, .092, .130], .036)
    longs = [w.line(LINE, p, .0046, taper=False) for p in ([(.018, .455), (-.006, .37), (-.040, .262)], [(.062, .405), (.040, .33), (.004, .250)],
                                                            [(.094, .345), (.076, .29), (.050, .232)], [(.112, .280), (.105, .25), (.094, .212)])]
    shade_low = lambda ctx, cur: mix(cur, SOFT, (smoothstep(.235, .30, w.local(ctx.pos)[1] - sl * w.local(ctx.pos)[0]) * .55)[:, None])
    part = plate(w, 'wing.L', Skin(WHITE, shade_low, *rows, *longs, w.edge(SOFT, .0125), shade=.06), bone='wing.L', tol=.0012, gap=.07, grid=.085)
    _, y, _ = w.local(part.v)
    f = smoothstep(.16, .32, y).astype(np.float32)
    part.w = {'wing.L': 1 - f, 'wing.tipL': f}
    elbow = (.01, .23)
    m.bone('wing.L', 'body', w.at(0, 0), w.at(*elbow), both=True)
    m.bone('wing.tipL', 'wing.L', w.at(*elbow), w.at(*tip))
    m.bone('wing.tipR', 'wing.R', mirror(w.at(*elbow)), mirror(w.at(*tip)))
    pair(m, part)
    return Wing(w.at(0, 0), w.at(*tip), np.asarray(w.at(.08, .25)) - w.at(-.08, .25))


def bib_layers():
    """脖子和胸口交界的一圈羽绒围脖：三排扇贝，中间低两边高"""
    out = []
    for z0, xs, h in ((.475, [-.115, -.069, -.023, .023, .069, .115], .024), (.425, [-.138, -.092, -.046, 0, .046, .092, .138], .026),
                      (.372, [-.092, -.046, 0, .046, .092], .026)):
        cv = []
        for a, b in zip(xs[:-1], xs[1:]):
            za, zb = z0 + 2.2 * a * a, z0 + 2.2 * b * b
            cv.append([(a, -.25, za), (a * .8 + b * .2, -.25, za * .8 + zb * .2 - h * .8), ((a + b) / 2, -.25, (za + zb) / 2 - h),
                       (a * .2 + b * .8, -.25, za * .2 + zb * .8 - h * .8), (b, -.25, zb)])
        out.append(strokes('#dbe4ee', [[(x, y, z - .007) for x, y, z in c] for c in cv], w=.010, depth=.12, both=False, taper=False))
        out.append(strokes('#9fb2c7', cv, w=.0044, depth=.12, both=False, taper=False))
    return out


def build():
    m = Mon('rainbowing', gait='bird', habit='look', energy=.72, heaviness=1.2, tail_wag=.25, wing_speed=.7,
            attack_style='wing', idle_sec=2.8, plant=True, tex_size=448)
    m.bone('body', None, (0, .1, .36), (0, -.11, .42))
    m.bone('head', 'body', NECK[0], NECK[3])
    m.bone('leg.L', None, (.095, -.02, .245), (.105, -.05, 0), both=True)
    m.bone('tail1', 'body', (0, .27, .40), (0, .32, .78))

    c = Clay(k=.05)
    c.ell((0, .015, .37), (.222, .272, .158), bone='body', name='belly')
    c.ell((0, -.115, .39), (.178, .158, .158), bone='body', k=.06, name='chest')
    c.ell((0, .085, .43), (.19, .215, .092), bone='body', k=.05, name='back')          # 平平的背：坐人的地方
    c.ell((0, .205, .392), (.115, .115, .090), bone='body', k=.05, name='rump')
    c.ell((0, .300, .398), (.128, .072, .118), bone='tail1', k=.035, name='fluff')        # 尾羽的根都埋在这团白绒里，从背后看是干干净净的一团
    c.tube(NECK, r=[.145, .092, .066, .064], bones=['body', 'head'], name='neck')
    c.ell((0, -.20, .765), (.102, .108, .098), bone='head', k=.028, name='head')
    c.ell((.092, -.01, .275), (.07, .085, .082), bone='body', both=True, k=.03, name='thigh.L')
    skin = Skin(WHITE,
                gradient(SHADE, axis=(0, 0, -1), lo=-.34, hi=-.22, alpha=.55),
                *bib_layers(),
                strokes('#b7c7d6', [[(a, .37, z), (a * .86 + b * .14, .37, z - .016), ((a + b) / 2, .37, z - .024), (a * .14 + b * .86, .37, z - .016), (b, .37, z)]
                                    for z, xs in ((.452, (-.066, -.022, .022, .066)), (.415, (-.088, -.044, 0, .044, .088)),
                                                  (.378, (-.066, -.022, .022, .066)), (.341, (-.044, 0, .044)))
                                    for a, b in zip(xs[:-1], xs[1:])], w=.0042, depth=.06, both=False, taper=False),
                shade=.18)
    body = m.add(c.build('body', skin, tris=900, face=False))

    face(m, body, style='bead', at=(0, -.30, .7795), size=(.052, .066), gap=.057, iris='#3f7fa6', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=WHITE, lid_col=WHITE)
    for p in m.parts:
        if p.name in ('eye.L', 'eye.R'):
            p.v[:, 1] += .0012                                            # 贴紧一点，从斜后面看不见眼睛贴片翘起来的边
    m.add(face_draw(body, (0, -.31, .8315), [('line', [(-.078, -.007), (-.056, .006), (-.030, .000)], .0050, INK),
                                            ('line', [(.030, .000), (.056, .006), (.078, -.007)], .0050, INK)], offset=.0065))
    # 小小的浅色弯喙，嘴角往上翘一条笑线
    m.add(face_draw(body, (0, -.30, .722), [('line', [(-.047, .012), (-.036, -.002), (-.018, -.009), (0, -.010)], .0042, INK),
                                            ('line', [(0, -.010), (.018, -.009), (.036, -.002), (.047, .012)], .0042, INK)], name='smile'))
    m.add(tube('bill', [(0, -.272, .752), (0, -.306, .750), (0, -.328, .735), (0, -.333, .712)], [.031, .027, .016, .003],
               Skin(BEAK, around('#dbe4ec', 0, 42, soft=22), around('#93a5b9', 130, 180, soft=12)), 'head', segs=8, samples=6, cap=0, up=(0, -.3, 1)))
    jaw = m.add(tube('jaw', [(0, -.270, .728), (0, -.300, .722), (0, -.312, .717)], [.022, .016, .004], Skin('#a5b4c5'), 'head', segs=6, samples=4, cap=0))
    jaw.line = 0.                                                        # 下喙缩在上喙里面，不另外描边，免得嘴尖上一团黑

    # 头冠：贴着头顶一圈红橙相间的羽杆，上面顶着一弯白云（前后两排云团）
    HC = np.array((0, -.195, .765))
    n, R0, R1, th = 11, .085, .132, .042
    V, F = [], []
    for a in np.linspace(math.radians(38), math.radians(142), n):
        for r, y in ((R0, -th), (R1, -th * 1.1), (R1, th * 1.1), (R0, th)):
            V.append(HC + (r * math.cos(a), y, r * math.sin(a)))
    for i in range(n - 1):
        for j in range(4):
            a0, b0 = i * 4 + j, i * 4 + (j + 1) % 4
            F.append([a0, b0, b0 + 4, a0 + 4])
    F += [[3, 2, 1, 0], [(n - 1) * 4 + q for q in (0, 1, 2, 3)]]
    V = np.array(V)
    f0 = F[0]
    if np.cross(V[f0[1]] - V[f0[0]], V[f0[2]] - V[f0[0]]) @ (V[f0].mean(0) - V[:8].mean(0)) < 0:
        F = [q[::-1] for q in F]

    def quills(ctx, cur):
        q = ctx.pos - HC
        a = np.degrees(np.arctan2(q[:, 2], q[:, 0]))
        k = np.floor((a - 38) / 104 * 11).astype(int)
        cur = np.where((k % 2 == 0)[:, None], rgb(RED), np.where((k % 4 == 1)[:, None], rgb(ORANGE), rgb('#fff3ea')))
        e = np.abs((a - 38) / 104 * 11 - np.round((a - 38) / 104 * 11))
        return mix(cur, '#a8433f', (smoothstep(.10, .05, e) * .8)[:, None])
    m.add(Part('stem', V, F, Skin(RED, quills, shade=0), bone='head', sharp=40))
    # 云：前后两片鼓鼓的云边，后面一片错开半格、高一点点
    def puffs(name, y, angs, rs, R0c, R1c):
        cs = [((R1c + (.007 if abs(90 - a) < 20 else 0)) * math.cos(math.radians(a)), (R1c + (.007 if abs(90 - a) < 20 else 0)) * math.sin(math.radians(a)), r)
              for a, r in zip(angs, rs)]
        out, prev, cusp = [], None, []
        lo_a = angs[0] - math.degrees(math.asin(rs[0] / R1c)) * .97
        for ph in np.arange(lo_a, 180 - lo_a + .01, 2.):
            e = np.array((math.cos(math.radians(ph)), math.sin(math.radians(ph))))
            best, who = R0c + .004, -1
            for k, (cx, cz, r) in enumerate(cs):
                t = e @ (cx, cz); q = r * r - (cx * cx + cz * cz - t * t)
                if q > 0 and t + math.sqrt(q) > best:
                    best, who = t + math.sqrt(q), k
            if prev is not None and who != prev:
                cusp.append(e * best)
            prev = who
            out.append((e[0] * best, e[1] * best, 1))
        out += [(R0c * math.cos(math.radians(p)), R0c * math.sin(math.radians(p)), 1) for p in np.arange(180 - lo_a - 3, lo_a + 2, -8.)]
        w = Puff(out, at=HC + (0, y, 0), dir=(0, 0, 1), face=(0, -1, 0), thick=.078, rim=.020, puff_w=.034)
        lines = [w.line('#a9bccf', [tuple(c), tuple(c * .955 + (.004 * np.sign(c[0]), 0)), tuple(c * .90 + (.012 * np.sign(c[0]), 0))], .0036) for c in cusp]
        low = lambda ctx, cur: mix(cur, SHADE, (smoothstep(R1c + .006, R0c + .004, np.hypot(ctx.pos[:, 0], ctx.pos[:, 2] - HC[2])) * .8)[:, None])
        m.add(plate(w, name, Skin(WHITE, low, *lines, shade=.05), 'head', tol=.0021, gap=.05, grid=.2, every=2, ball=True))
    puffs('cloud', -.032, (40, 57, 73.5, 90, 106.5, 123, 140), (.025, .029, .030, .034, .030, .029, .025), .124, .143)
    puffs('cloudb', .032, (47, 64, 82, 98, 116, 133), (.027, .030, .032, .032, .030, .027), .124, .147)

    foot = bird_foot((.105, -.055, 0), size=.125, r=.017, leg_r=.020, knee=(.092, -.005, .245), leg=.27, toes=3, spread=32, claw=CLAW,
                     claw_len=.26, yaw=10, back=True, col=FOOT, bone='leg.L', tris=150, name='foot.L')
    pair(m, foot, dense=.6, prims=True)

    fan(m)
    rainbow(m)
    W = wings(m)
    tex_dense(m, {'plume*': .5, 'short*': .42, 'rainbow': .5, 'cloud*': .8, 'wing*': 1., 'stem*': .6, 'bill': .9})

    kw = dict(m=m, centre=(0, 0, .42), pitch=5, hover=.20, scale=1.6, legs=60, head=1.0, back=-4, tail=-5,
              tailwave=3, wing_loc=(.015, 0, -.01))

    def kneel(P, u):
        q = ss(u / .9)
        drop = .19 * q          # 肚皮正好贴地，背顶降到约 0.36
        P('body', loc=(0, 0, -drop))
        for s, k in ((1, 'L'), (-1, 'R')):
            P('leg.' + k, loc=(s * .03 * q, -.015 * q, -drop * .2), scale=(1, 1 - .66 * q, 1))
            P('wing.' + k, R(X, 16 * q), raise_(s, 7 * q), sweep(s, 4 * q))   # 翼尖往上收平，不扎进地里
        P('head', R(X, 7 * q))
        P('tail1', R(X, -6 * q), scale=1 - .14 * q)   # 尾扇收一点，下沿不扎进地里

    def tuck(P, u):
        t = 2 * math.pi * u
        for s, k in ((1, 'L'), (-1, 'R')):
            P('wing.' + k, sweep(s, -5), raise_(s, -3 + .6 * math.sin(t)), loc=(-s * .018, 0, 0), scale=.96)
        P('tail1', R(X, -16 + 1.5 * math.sin(t)), scale=(.62, .96, 1))

    def fix(cw):
        wings_up(cw, up=52, tip=20, fwd=8)
        if cw.name == 'faint':           # 倒下时尾扇收起来，免得扎进地里
            for f in range(1, cw.span + 2):
                q = ss((f - 1) / (cw.span * .55))
                cw.set(f, 'tail1', rot=[R(X, -38 * q)], scale=1 - .52 * q)
                for s, b, up in ((1, 'L', 2), (-1, 'R', 9)):              # 翅膀平平收在身侧，羽尖不扎进肚皮
                    cw.set(f, 'wing.' + b, rot=[raise_(s, up * q)])
                    cw.set(f, 'wing.tip' + b, rot=[raise_(s, 0)])

    return clips(m, {'fly': (32, True, air(W, amp=30, tip=24, base=10, **kw)),
                     'glide': (48, True, air(W, flap=False, **kw)),
                     'kneel': (24, False, kneel),
                     'tuck': (30, True, tuck)}, fix=fix, tol=(.025, .055))
