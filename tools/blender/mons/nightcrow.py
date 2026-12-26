# 夜幕鸦：小黑鸦长大的样子——整个头往后上方掠成四个尖的高冠羽、两头上挑的金眼罩、短钩金喙、钉着圆钉的宽项圈，
# 收拢的翅膀三层羽、翅尖镀金；身后斜斜竖着一把大尾扇，尖也是金的
from kit import *
from mons.cloudchick import (Blade, FlatPart, bill, hem, seam, flight, press, smooth_normals, tube_mesh, two_flat)
from mons.crowlet import dome

DARK, DEEP, SHEEN, LINE = '#2f3a42', '#1d262c', '#4d5f6a', '#0f1519'
BROWN, BIB, BROWN_D = '#7d665b', '#66504a', '#4a3832'
GOLD, AMBER, HI, INK, LEG = '#f7c443', '#c4862a', '#ffe693', '#14181b', '#77726f'
H = .0105                                                        # 原画里 1% 身高 = 多少
HY = -.150                                                       # 头的正中在前面多少
# 眼罩：一整片金的，中间在喙上面连着，外角尖尖地往上挑
MASK = [(0, .742), (.030, .757), (.062, .786), (.104, .800), (.140, .812), (.172, .842, 1), (.176, .780), (.160, .712),
        (.124, .672), (.080, .664), (.044, .680), (0, .690)]


def keen_eye(side=1, size=128, **_):
    """锐利的眼睛：上眼皮压成一条往外上方斜的直线，金黄的眼珠、深棕瞳孔，只在边上留一圈墨线"""
    cv = VectorCanvas(size, size, aa=4)
    s = 1. if side >= 0 else -1.
    P = lambda q: [(s * x, y * 1.36) for x, y in q]
    eye = cv.sd_curved_poly(P([(-.86, -.02), (-.40, .22), (.10, .40), (.60, .47), (.86, .46), (.84, .10), (.62, -.24), (.20, -.46), (-.26, -.44), (-.64, -.26)]))
    cv.fill(eye, '#f3b83c')
    cv.push_clip(eye)
    ix, iy = s * .04, .04
    cv.fill(cv.sd_ellipse(ix, iy - .52, .62, .42), '#ffe08a', soft=.10)
    cv.fill(cv.sd_ellipse(ix, iy, .37, .52), '#4a2c12')
    cv.fill(cv.sd_ellipse(ix + .02, iy - .22, .24, .22), '#7a4a1c', soft=.08)
    cv.fill(cv.sd_ellipse(ix - .22, iy + .12, .15, .19), '#ffffff')
    cv.pop_clip()
    cv.stroke(eye, INK, width=.13)
    cv.stroke_curve(P([(-.92, -.06), (-.40, .24), (.10, .42), (.56, .49), (.82, .48)]), INK, w0=.24, w1=.22, taper=.15, samples=40)
    return cv.render()


def skin_weights(p, body, k=4):
    """零件的权重照抄身子上最近几个点的：脖子怎么动它就怎么动，仰头、俯冲时不会被脖子吞进去"""
    d = np.linalg.norm(p.v[:, None] - body.v[None], axis=2)
    i = np.argsort(d, 1)[:, :k]; q = 1 / (np.take_along_axis(d, i, 1) + 1e-3) ** 2; q /= q.sum(1, keepdims=True)
    tot = sum(np.asarray(a, float) for a in body.w.values())
    w = {b: (np.asarray(a, float)[i] / tot[i] * q).sum(1) for b, a in body.w.items()}
    p.w = {b: a for b, a in w.items() if a.max() > .02}
    p.bone = None


def collar(m, body):
    """宽项圈：一整圈扁金带，前低后高地绕着脖子，带子从外面套着、哪儿都不陷进去；一圈圆钉、正前方一颗坠子"""
    N, ZC, TILT = 24, .588, .058
    PROF = [(-.020, .026), (.012, .030), (.022, .022), (.024, -.022), (.014, -.031), (-.020, -.027)]
    rows, mid = [], []
    for i in range(N + 1):
        a = 2 * np.pi * i / N
        out = np.array((np.sin(a), -np.cos(a), 0.))
        z = ZC - TILT * np.cos(a)
        r = max((surface_at(body, (0, HY + .035, z + dz), out)[0] - (0, HY + .035, 0)) @ out for dz in (-.026, 0, .026))
        rows.append((r, out, z))
    R = np.array([q[0] for q in rows[:-1]]); R = np.minimum(R, .172)
    R = (R + np.roll(R, 1) + np.roll(R, -1)) / 3                       # 半径抹匀，圈是圆的
    ring = []
    for i in range(N + 1):
        _, out, z = rows[i]
        ring.append([np.array((0, HY + .035, z + dz)) + out * (R[i % N] + du) for du, dz in PROF])
        mid.append((np.array((0, HY + .035, z)) + out * (R[i % N] + .022), out))
    V, F, fl, key, row = tube_mesh(ring)
    k = len(PROF); n = (N + 1) * (k + 1)
    F = F[(F < n).all(1)]; V, fl, key = V[:n], fl[:n], key[:n].copy()
    key[row[:n] == N] -= N * k
    p = FlatPart('collar', V, F, skin=Skin(GOLD, gradient(AMBER, axis=(0, 1, .1), lo=.02, hi=.09, alpha=1.), gradient(AMBER, axis=(0, -.32, -1), lo=-.515, hi=-.478, alpha=.9),
                                           gradient(HI, axis=(0, .32, 1), lo=.560, hi=.590, alpha=.55)), bone='body', n=smooth_normals(V, F, key))
    p._flat = fl
    skin_weights(p, body)
    m.add(p)

    def on_band(part, at):
        """钉子、坠子整颗跟着项圈上最近的那一点走"""
        i = np.argsort(np.linalg.norm(p.v - at, axis=1))[:4]
        part.w = {b: np.full(len(part.v), float(a[i].mean())) for b, a in p.w.items()}; part.bone = None
        m.add(part)
    hexa = [(.0150 * np.cos(a), .0150 * np.sin(a)) for a in np.arange(6) * np.pi / 3]
    for i, j in enumerate((-9, -6, -4, -2, 2, 4, 6, 9)):
        q, out = mid[j % N]
        on_band(dome(f'stud{i}', q, out, hexa, .013, Skin(HI, gradient(AMBER, axis=(0, 0, -1), lo=-q[2] - .004, hi=-q[2] + .016), shade=.3), 'body'), q)
    q, out = mid[0]
    q = q + (0, -.002, -.014)
    drop = [(0, -.056), (.028, -.018), (.030, .014), (.020, .034), (-.020, .034), (-.030, .014), (-.028, -.018)]
    on_band(dome('pendant', q, unit((0, -1, .02)), drop, .022, Skin(HI, gradient(AMBER, axis=(0, 0, -1), lo=-q[2] - .010, hi=-q[2] + .045), shade=.3), 'body', mid=.78), q)


# 冠羽：每一股从额头 / 头顶掠出去的中线（埋在头里的根 → 尖）、每个点的半宽、半厚
LOCKS = {
    'crest_top': ([(0, HY - .085, .815), (0, HY - .010, .900), (0, -.072, .978), (0, -.022, 1.046), (0, .016, 1.128)], [.095, .097, .069, .040, .002], [.070, .068, .050, .031, .002]),
    'crest_upR': ([(-.050, HY - .085, .820), (-.068, HY - .040, .885), (-.080, -.128, .955), (-.090, -.100, 1.008), (-.098, -.080, 1.075)], [.062, .064, .049, .030, .002], [.050, .050, .035, .022, .002]),
    'crest_upL': ([(.055, HY - .040, .815), (.076, HY + .045, .876), (.090, -.036, .932), (.101, .012, .975), (.111, .046, 1.040)], [.070, .070, .055, .034, .002], [.054, .052, .037, .024, .002]),
    'crest_sdL': ([(.080, HY + .010, .790), (.116, -.070, .806), (.136, -.010, .830), (.152, .034, .856), (.166, .066, .905)], [.050, .052, .038, .024, .002], [.044, .042, .030, .019, .002]),
    'crest_sdR': ([(-.080, HY + .010, .790), (-.116, -.070, .806), (-.136, -.010, .830), (-.152, .034, .856), (-.166, .066, .905)], [.050, .052, .038, .024, .002], [.044, .042, .030, .019, .002]),
    'crest_bkR': ([(-.040, HY + .030, .820), (-.064, -.036, .862), (-.080, .020, .890), (-.092, .058, .922), (-.100, .084, .988)], [.066, .060, .042, .026, .002], [.050, .046, .033, .021, .002]),
    'crest_bk': ([(0, HY + .040, .770), (0, -.020, .790), (0, .042, .806), (0, .084, .836), (0, .110, .898)], [.080, .072, .050, .030, .002], [.050, .046, .034, .022, .002])}


def crest(c):
    """冠羽和头是一整块黏土：从额头往后上方掠成一股，分成几个弯尖，中间没有接缝"""
    for name, (pts, r, ry) in LOCKS.items():
        # 朝上的一面：离开头中心的方向
        up = unit(np.array(pts[2]) - np.array(pts[0]) * .2 - (0, HY, .60)); up = tuple(up)
        c.tube(pts, r=r, ry=ry, up=up, bones=['head', 'ear.L'], k=.018, name=name)


def sharpen(p):
    """减面以后羽尖是钝的：最末一小截往中线上收，收成尖"""
    v = np.array(p.v, float)
    for pts, _, _ in LOCKS.values():
        T, D = np.array(pts[-1], float), unit(np.array(pts[-1], float) - np.array(pts[-2], float))
        q = v - T; h = q @ D; lat = q - h[:, None] * D
        near = (h > -.050) & (np.linalg.norm(lat, axis=1) < .032) & (h < .02)
        k = np.clip((h + .050) / .035, 0, 1) * near
        v -= lat * (k * .78)[:, None]
    p.v = v


def crest_paint(c):
    """两股冠羽分开的地方描一道深线，每股朝上的那条边提一道亮"""
    P0 = [c.prims[c.prim_id(n)] for n in LOCKS]

    def layer(ctx, cur):
        P = np.asarray(ctx.pos, F32)
        d = np.sort(np.stack([q.eval_fn(P) for q in P0]), 0)
        on = smoothstep(.885, .925, P[:, 2] + np.maximum(P[:, 1] + .06, 0) * .9)            # 额头、脸上不画
        side = 1 - .85 * smoothstep(.02, .08, P[:, 1] - HY - .6 * np.abs(P[:, 0]))         # 侧面的线清楚，正后面的淡：背后不出现一块块黑斑
        k = (1 - smoothstep(.0045, .0105, d[1] - d[0])) * on * (d[0] < .014) * side
        return mix(cur, LINE, k[:, None] * .9)
    hi = [[tuple(np.array(q) + (0, -r * .30, r * .80)) for q, r in zip(pts[1:4], ry[1:4])] for n, (pts, _, ry) in LOCKS.items() if n in ('crest_top', 'crest_upR', 'crest_upL')]
    return [layer, strokes(SHEEN, hi, w=.009, both=False, depth=.05, alpha=.8)]


def build():
    m = Mon('nightcrow', gait='bird', energy=.95, habit='look', attack_style='wing', level_feet=('walk', 'run', 'attack'), plant=True,
            ear_soft=.05, tail_wag=.4, heaviness=1.08, tex_size=512)
    # 尾扇那条线：从屁股往侧后上方斜斜竖起来，扇面朝前
    AIM, FACE_T = (.40, .56, .74), (.52, -.80, .36)
    A = unit(AIM); Fc = unit(np.array(FACE_T) - A * (A @ np.array(FACE_T))); S = np.cross(A, Fc)
    ROOT = np.array((.02, .235, .360))
    m.bone('body', None, (0, .03, .22), (0, -.06, .55))
    m.bone('head', 'body', (0, -.085, .595), (0, HY, .875))
    m.bone('leg.L', None, (.100, .01, .27), (.104, .01, 0), both=True)
    m.bone('toe.L', 'leg.L', (.104, .01, 0), (.104, -.12, 0), both=True)
    m.bone('tail1', 'body', ROOT - A * .03, ROOT + A * .36)
    m.bone('ear.L', 'head', (0, HY - .02, .84), (0, HY + .08, .98))

    c = Clay(k=.036)
    c.bean([(.195, 0, 0, .010), (.245, .104, .126, -.004), (.320, .166, .194, -.044), (.420, .204, .230, -.080), (.500, .192, .208, -.088),
            (.575, .152, .162, -.108), (.660, .140, .146, -.135), (.740, 0, 0, HY)], bones=['body', 'head'], name='torso')
    c.ell((0, .105, .350), (.112, .170, .108), rot=(14, 0, 0), bone='body', k=.05, name='rump')
    c.ell((0, HY, .738), (.174, .172, .160), bone='head', k=.036, name='head')
    c.ell((0, HY + .012, .845), (.140, .150, .088), rot=(24, 0, 0), bone='head', k=.050, name='cap')
    c.ell((0, HY - .030, .660), (.146, .142, .086), bone='head', k=.032, name='chin')
    c.ell((.104, .004, .252), (.062, .084, .098), bone='leg.L', both=True, k=.022, crease=.3, name='thigh.L')
    # 脸颊两边各三个软尖，从脸上长出来
    for i, (z, dy, dz, L) in enumerate([(.712, .30, .22, .058), (.678, .34, -.10, .074), (.646, .28, -.42, .060)]):
        c.tube([(.130, HY + .010, z), (.166, HY + .030, z + dz * .02), (.166 + L * .92, HY + .030 + L * dy, z + dz * L)], r=[.030, .022, .002], ry=[.030, .020, .002],
               bone='head', both=True, k=.014, name=f'cheek{i}.L')
    crest(c)
    tufts = [c.prim_id(f'cheek{i}.{s}') for i in range(3) for s in 'LR']
    front = [c.prim_id(n) for n in ('torso', 'head', 'chin', 'cap')]
    thighs = [c.prim_id('thigh.L'), c.prim_id('thigh.R')]
    # 胸口一排羽毛尖：一个一个往下的尖，两片之间往上收得深，不能连成一道弯（会像在笑）
    tk = lambda *q: [(x, -.3, z) for x, z in q]
    ticks = [tk((-.112, .452), (-.106, .408), (-.086, .372)), tk((-.086, .372), (-.078, .418)), tk((-.078, .418), (-.062, .362), (-.030, .328)), tk((-.030, .328), (-.020, .392)),
             tk((-.020, .392), (0, .352), (.034, .336)), tk((.034, .336), (.044, .404)), tk((.044, .404), (.058, .384), (.082, .378)), tk((.082, .378), (.094, .410), (.098, .446))]
    skin = Skin(DARK, gradient(DEEP, axis=(0, 0, -1), lo=-.36, hi=-.18, alpha=.8),
                patch(BIB, shape='front', c=(0, 0, 0), prim=front, depth=.0, back_cut=.25,
                      poly=smooth_poly([(0, .180), (.080, .205), (.132, .285), (.150, .380), (.144, .470), (.118, .560), (0, .60)], sym=True)),
                patch(BROWN, shape='front', c=(0, 0, 0), prim=front, depth=.0, back_cut=.25,
                      poly=smooth_poly([(0, .262), (.070, .282), (.112, .345), (.126, .430), (.112, .520), (.090, .580), (0, .60)], sym=True)),
                strokes(BROWN_D, ticks, w=.0062, prim=front, depth=.14, both=False, taper=False),
                patch(BROWN, shape='front', c=(0, 0, 0), prim=front, depth=-.02, back_cut=.25,
                      poly=smooth_poly([(0, .560), (.090, .572), (.122, .610), (.134, .655), (.128, .700), (.090, .72), (0, .74)], sym=True)),
                patch(GOLD, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), prim=front, depth=-.02, back_cut=.25, edge_col=LINE, edge_w=.011),
                patch(AMBER, shape='front', c=(0, 0, 0), prim=front, depth=-.02, back_cut=.25,
                      poly=smooth_poly([(0, .738), (.030, .752), (.056, .774), (.040, .730), (.026, .700), (0, .695)], sym=True)),
                *crest_paint(c), prim_color(tufts, DARK), prim_color(thighs, DARK), gradient(DEEP, axis=(0, 0, -1), lo=-.245, hi=-.175, alpha=.7),
                seam(c, ('thigh.L', 'thigh.R'), ('torso',), LINE, w=.005, zmax=.36, xmax=.14))
    body = m.add(c.build('body', skin, tris=1500, face=False))
    sharpen(body)
    face(m, body, style='bead', at=(0, HY - .17, .737), size=(.118, .100), gap=.102, pupil=INK, iris=AMBER, rim=INK, mouth=None, cheek=None, skin_col=GOLD, tilt=0)
    eyes_paint(m, painter=keen_eye)
    for p in m.parts:
        if p.name in ('eye.L', 'eye.R'): press(p, body, .0036)
    m.add(bill((0, HY - .142, .682), dir=(0, -1, -.30), length=.100, w=.056, h=.056, hook=.80, low=.66, low_h=.9, gape=.16, col=GOLD, low_col=AMBER, ink=INK, slit=.07))
    collar(m, body)

    # 翅膀：在原画里量好的点（1% 身高一格，x 朝前下、y 朝翅尖）
    YK = 1.12
    G = lambda pts: [(q[0] * H, q[1] * H * YK, *q[2:]) for q in pts]
    wp, wn = surface_at(body, (0, -.092, .465), (1, 0, 0))
    w = Blade(G([(5.2, -5.2), (0, -6.8), (-5.2, -4.4), (-8.8, 2.6), (-9.2, 11.5), (-8.6, 17), (-8.6, 22.6, 1), (-6.4, 24.6), (-3.4, 31.2, 1), (-1.6, 30.0), (-.4, 37.6, 1), (1.9, 32.2),
                 (3.0, 36.2, 1), (5.2, 31.2), (8.0, 25.4), (10.2, 20.0), (11.0, 12), (11.2, 4.8), (9.6, -1.4)]),
              at=wp + (.016, 0, 0), dir=(.40, .70, -.54), face=(.90, -.44, .10), thick=.070, rim=.012, bend=-10, cup=-.012, thin=(1, .40), ink=(1, .6), grid=.064, puff_w=.048)
    L = lambda q, wd=.0050: w.line(LINE, G(q), wd, taper=False)
    lay = [w.fill(DEEP, G([(14, 9, 1), (4, 16), (-4, 17), (-12, 13, 1), (-12, 45, 1), (14, 45, 1)]), alpha=.75)]
    # 长飞羽：三根金尖，尖的根部是一个往回收的尖角
    lay += [w.fill(GOLD, G([(-12, 24.5, 1), (-4.6, 22.6, 1), (-3.0, 26.6), (-1.6, 23.4, 1), (.6, 27.6), (2.4, 22.6, 1), (5.2, 25.4), (8.6, 19.8, 1), (14, 21, 1), (14, 46, 1), (-12, 46, 1)])),
            w.fill(AMBER, G([(-2.2, 29.5, 1), (-1.0, 33), (-.4, 40, 1), (-1.9, 37, 1), (-2.8, 32, 1)])), w.fill(AMBER, G([(2.2, 29.0, 1), (3.4, 33), (3.0, 38, 1), (1.6, 36, 1), (1.4, 32, 1)])),
            w.fill(GOLD, G([(-10, 18.8, 1), (-7.2, 17.8, 1), (-7.6, 21), (-8.2, 24, 1), (-10, 24, 1)]))]
    lay += [L([(-6.6, 24.4), (-5.0, 17), (-3.4, 12)]), L([(-1.6, 30.2), (-1.8, 24), (-1.0, 16)]), L([(1.9, 32.4), (2.4, 25), (3.0, 18)]), L([(5.2, 31.2), (6.2, 24), (6.6, 17)])]
    # 中间两排大羽毛：一片压一片，尖朝翅尖
    def tile(x, y, hw, n):
        fe = [(x - hw, y - n, 1), (x - hw * 1.02, y - n * .45), (x - hw * .70, y - n * .16), (x, y, 1), (x + hw * .70, y - n * .16), (x + hw * 1.02, y - n * .45), (x + hw, y - n, 1)]
        return [w.fill(DARK, G(fe)), L([q[:2] for q in fe[1:4]], .0048), L([q[:2] for q in fe[3:6]], .0048)]
    for t in ((-6.9, 17.0), (9.2, 17.6), (3.6, 20.6), (-1.8, 20.0)): lay += tile(*t, 3.1, 10)
    for t in ((-7.0, 8.6), (9.0, 9.2), (4.0, 12.0), (-1.6, 11.4)): lay += tile(*t, 3.2, 9)
    lay += [w.fill(DARK, G([(-12, -9, 1), (14, -9, 1), (14, 2.5, 1), (-12, 2.0, 1)]))]
    lay += [w.line(SHEEN, G([(5.8, -3.2), (0, -4.8), (-4.8, -2.8), (-7.6, 3.2), (-7.8, 10)]), .016, taper=True), w.edge(LINE, .0035)]
    bird_wing(m, w, Skin(DARK, *lay), wrist=.46, soft=.16)

    # 大尾扇：四宽一窄，后面的压在前面的上面；只有尖上三分之一是金的
    for i, (deg, Lk, wd, dz) in enumerate([(-19, .270, .62, -.020), (-7, .390, .90, -.008), (24, .490, 1.10, -.014), (42, .420, 1.00, -.024), (8, .540, 1.20, .004)]):
        a = np.radians(deg); d = A * np.cos(a) + S * np.sin(a); W = .046 * wd
        f = Blade([(-.018, -.05), (-W * .60, Lk * .20), (-W * .96, Lk * .52), (-W * .98, Lk * .72), (-W * .62, Lk * .90), (0, Lk, 1), (W * .62, Lk * .90), (W * .98, Lk * .72), (W * .96, Lk * .52), (W * .60, Lk * .20), (.018, -.05)],
                  at=ROOT + Fc * dz + S * np.sin(a) * .03, dir=d, face=Fc, thick=.032, rim=.008, bend=10, thin=(1, .5), ink=(1, .75), grid=.085)
        m.add(f.part(f'tail{i}', Skin(DARK, f.along(DEEP, .45, .05, alpha=.7), f.half_tint(DEEP, [(0, 0), (0, Lk)], alpha=.22),
                                      f.fill(GOLD, [(-.2, Lk * .60, 1), (-W * .9, Lk * .62, 1), (-W * .42, Lk * .76), (0, Lk * .66, 1), (W * .42, Lk * .76), (W * .9, Lk * .62, 1), (.2, Lk * .60, 1), (.2, Lk * 1.3, 1), (-.2, Lk * 1.3, 1)]),
                                      f.fill(AMBER, [(0, Lk * .68, 1), (W * .42, Lk * .77), (W, Lk * .64, 1), (W, Lk * .9, 1), (0, Lk * 1.02, 1)], alpha=.75),
                                      f.line(LINE, [(0, .02), (0, Lk * .60)], .0032), f.edge(LINE, .0040)), bone='tail1'))

    m.add(hem((.104, .006), r=(.038, .046), z=(.226, .162), flare=1.16, notch=.022, n=6, col=DARK, low=DEEP), both=True)
    m.add(two_flat(bird_foot((.104, .010, 0), size=.122, r=.0180, leg_r=.0185, knee=(.102, .014, .225), toes=3, spread=36, yaw=8, back=True, col=LEG, claw='#4a4a4c',
                             claw_len=.30, bone='leg.L', toe_bone='toe.L', tris=200, name='foot.L')), both=True)
    tex_dense(m, {'foot*': .5, 'collar': .7, 'stud*': .4, 'pendant': .6, 'crest*': .6, 'tail*': .75, 'wing*': 1.2})
    return clip_tweak(m, flight(w, pitch=48, hover=.32, scale=1.42, zc=.45, tail_elev=6, amp=31, tails=('tail1',), sec=26, tail_rest=(A * np.cos(np.radians(11)) + S * np.sin(np.radians(11)), FACE_T)))
