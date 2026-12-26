# 摇篮灵：圆滚滚一大团厚软的卷羊毛云（背上一块平绒面，能坐人），羊毛一直堆到后脑勺，头就嵌在这一团里；月牙冠、垂耳、
# 半眯的琥珀色眼睛、一对虹彩小翅膀、打卷的扁缎带尾巴拴着一颗金星，肚子底下露出四只小粉蹄
import math

from kit import *
from kit.anim import _ClipWriter
from kit.face import VectorCanvas
from mons._fly43 import still
from mons._mon29 import TAU, FlatPart, Blade, bunch, smooth_normals, wing2
from mons.cloudchick import tube_mesh

PINK, PINK_L, LILAC, INK, FACE = '#ffbedd', '#ffdcec', '#bd9ce2', '#542c54', '#ffd3dd'
CURL, GOLD, HONEY, ICE = '#9a62b0', '#ffd77c', '#bf774d', '#e9f8ff'
HOVER = .135
RIBBON = [(0, .30, .470), (-.02, .475, .470), (-.13, .595, .385), (-.28, .605, .255), (-.395, .50, .135), (-.450, .34, .080), (-.455, .20, .105),
          (-.46, .17, .19), (-.48, .26, .215), (-.49, .30, .15), (-.50, .24, .09), (-.515, .14, .075)]


def wings(m):
    S = 1.26
    sc = lambda P: [(q[0] * S, q[1] * S, *q[2:]) for q in P]
    w = Blade([(-.04, -.026), (-.072, .062), (-.078, .17), (-.064, .255), (-.018, .34, 1), (.012, .272), (.016, .19, 1),
               (.064, .268), (.088, .205), (.066, .122, 1), (.11, .16), (.114, .10), (.078, .04), (.022, -.02)],
              at=(.315, .045, .665), dir=(.70, .38, .62), face=(.35, -1, .45), thick=.040, rim=.009, cup=.14, bend=-8,
              size=S, grid=.075, tol=.0035)
    sk = Skin(ICE,
              w.fill('#cbe4ff', sc(blob_(.0, .21, .042, .075))), w.fill('#ffd9f2', sc(blob_(.05, .16, .032, .06))),
              w.fill('#fff2c4', sc(blob_(-.04, .08, .03, .065))),
              w.edge('#9b86b8', .009),
              w.line('#8fa6dd', sc([(.008, .24), (.0, .16), (-.028, .09), (-.022, .025)]), .0085),
              w.line('#8fa6dd', sc([(.072, .17), (.04, .10), (-.012, .05)]), .008),
              w.line(GOLD, sc([(-.03, .01), (-.058, .11), (-.052, .21), (-.016, .30)]), .011))
    wing2(m, w, sk, wrist=.44, soft=.2)


def calm_eye(side=1, size=128, **_):
    """半眯着的安静眼睛：上眼皮一道缓缓的弧，外眼角比内眼角低一点（往上挑就像猫、像生气）；大半只眼睛都是琥珀色"""
    cv = VectorCanvas(size, size, aa=4)
    s = 1. if side >= 0 else -1.
    P = lambda q: [(s * x, y) for x, y in q]
    lid = [(-.76, .04), (-.40, .25), (.14, .27), (.78, -.06)]
    eye = cv.sd_curved_poly(P(lid + [(.62, -.28), (.22, -.52), (-.24, -.52), (-.62, -.24)]))
    cv.fill(eye, '#fff0ea')
    cv.push_clip(eye)
    ix, iy = s * -.02, -.08
    cv.fill(cv.sd_ellipse(ix, iy, .56, .56), '#8a4a26')
    ir = cv.sd_ellipse(ix, iy, .49, .49)
    cv.fill_gradient(ir, '#ffd268', '#d98a34', p0=(ix, iy - .40), p1=(ix, iy + .22))
    cv.fill(cv.sd_ellipse(ix, iy + .08, .19, .23), '#4c2436')
    cv.fill(cv.sub(eye, cv.sd_curved_poly(P([(-1., -.10), (-.40, .12), (.14, .14), (1., -.24), (1., -1.), (-1., -1.)]))), '#7a3a4c', alpha=.45)
    cv.fill(cv.sd_ellipse(ix - .17, iy + .17, .10, .09), '#ffffff')
    cv.fill(cv.sd_ellipse(ix + .16, iy - .22, .06, .05), '#fff3cf')
    cv.pop_clip()
    cv.stroke_curve(P([(-.68, -.14), (-.26, -.53), (.22, -.53), (.68, -.20)]), '#a85a78', w0=.055, w1=.055, taper=.3, samples=24)
    cv.stroke_curve(P([(-.84, -.04), (-.42, .25), (.14, .285), (.62, .10), (.94, -.17)]), INK, w0=.13, w1=.15, taper=.30, samples=30)
    cv.stroke_curve(P([(-.62, .46), (-.14, .60), (.36, .52), (.78, .24)]), '#d58ba6', w0=.05, w1=.05, taper=.5, samples=20)
    return cv.render()


def ribbon(rows=25):
    """扁扁的缎带尾巴：从屁股正中的羊毛里出来，越往后越窄，最后打一个卷；沿着走向两道淡紫的线"""
    C = catmull(np.array(RIBBON, float), rows)
    t = np.linspace(0, 1, len(C))
    T = unit(np.gradient(C, axis=0))
    q = smoothstep(.12, .55, t)[:, None]
    N = np.array([-.10, .45, .90]) * (1 - q) + np.array([-1., -.35, .10]) * q
    N = unit(N - T * (N * T).sum(1)[:, None]); W = np.cross(T, N)
    wd = np.interp(t, [0, .10, .30, .55, .75, .92, 1], [.060, .098, .096, .078, .052, .034, .018]) / 2
    V, F, fl, key, row = tube_mesh([np.array([C[i] + W[i] * wd[i], C[i] - N[i] * .010, C[i] - W[i] * wd[i], C[i] + N[i] * .010]) for i in range(len(C))])
    p = FlatPart('silk', V, F, skin=None, bone='tail1', n=smooth_normals(V, F, key), line=.8)
    p._flat = fl
    p.uv = np.stack([t[row], np.einsum('ij,ij->i', V - C[row], W[row]) / wd[row]], 1)

    def lines(ctx, cur):
        a = np.abs(np.abs(ctx.uv[:, 1]) - .46)
        cur = mix(cur, rgb(LILAC), ((1 - smoothstep(.10, .17, a)) * .9)[:, None])
        return mix(cur, rgb('#8d5fae'), (smoothstep(.84, .92, np.abs(ctx.uv[:, 1])) * .8)[:, None])
    p.skin = Skin('#ffc6de', gradient(LILAC, axis=(0, 0, -1), lo=-.20, hi=-.06, alpha=.7), lines)
    return p


def raised_curl(body, at, n, R0, a0, sgn=1., turns=1.45, k=15, w=.0205, h=.021):
    """羊毛团上真的鼓起来的一道卷：贴着表面一圈圈往里收，中间高、两边埋进毛里（只有朝外的两面）"""
    at, n = np.asarray(at, float), unit(n)
    U = unit(np.cross((0, 0, 1.), n)); Q = np.cross(n, U)
    P, N = [], []
    for i in range(k):
        t = i / (k - 1)
        th = a0 + sgn * TAU * turns * t ** .9
        r = R0 * (1 - .84 * t)
        o = at + (U * math.cos(th) + Q * math.sin(th)) * r
        p, nn = surface_at(body, o - n * .05, n)
        P.append(p); N.append(nn)
    P, N = np.array(P), np.array(N)
    P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4; N[1:-1] = N[:-2] + 2 * N[1:-1] + N[2:]; N = unit(N)
    T = unit(np.gradient(P, axis=0)); D = np.cross(N, T)
    t = np.linspace(0, 1, k)
    f = np.interp(t, [0, .14, .75, 1], [.10, 1., .85, .30])[:, None]
    V = np.stack([P - D * w * f - N * .006, P + N * h * f, P + D * w * f - N * .006], 1).reshape(-1, 3)
    Nn = unit(np.stack([N * .5 - D, N, N * .5 + D], 1).reshape(-1, 3))
    F = []
    for i in range(k - 1):
        for j in (0, 1):
            a, b, c, d = 3 * i + j, 3 * i + j + 1, 3 * i + 4 + j, 3 * i + 3 + j
            F += [(a, b, c), (a, c, d)]
    F = np.array(F)
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    bad = (fn * Nn[F].sum(1)).sum(1) < 0
    F[bad] = F[bad][:, ::-1]
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    p = FlatPart('curl', V, F, skin=None, bone='body', n=Nn, line=.0)
    p._flat = np.stack([np.repeat(L, 3), np.tile([-w * 1.4, 0, w * 1.4], k)], 1)
    p.uv = np.stack([np.repeat(t, 3), np.tile([0., .5, 1.] if sgn > 0 else [1., .5, 0.], k)], 1)
    return p


def blob_(cx, cy, rx, ry, n=10):
    return [(cx + rx * math.cos(2 * math.pi * i / n), cy + ry * math.sin(2 * math.pi * i / n)) for i in range(n)]


def motions(cw):
    if cw.name in ('idle', 'walk', 'run'):
        for f in range(1, cw.span + 2):
            add_turn(cw, 'head', f, (0, 0, 1), -10)
    if cw.name in ('idle', 'walk', 'run', 'faint', 'attack', 'cast', 'hit'):
        still(cw, ['wing.tipL', 'wing.tipR'])                  # 站着的几个动作翅尖不单独动，省体积
    if cw.name != 'happy':
        return

    def wingpose(c, f, up, tip, sweep=-.61):
        for side, s in [('L', 1), ('R', -1)]:
            c.set(f, 'wing.' + side, rot=[((0, 0, 1), sweep * s), ((0, 1, 0), s * up)])
            c.set(f, 'wing.tip' + side, rot=[((0, 1, 0), s * tip)])

    # 扑翼：腕骨滞后于肩，拍到下方再兜起翼尖（24 帧 = 0.8 秒，循环）
    air = _ClipWriter(cw.info, 'fly', 24, loop=True)
    for f in range(1, 26):
        t = (f - 1) * np.pi / 12
        air.set(f, 'root', loc=(0, 0, .22 + .042 * np.sin(t)))
        air.set(f, 'body', rot=[((1, 0, 0), .05 * np.cos(t))])
        air.set(f, 'head', rot=[((1, 0, 0), -.06 - .07 * np.cos(t - .4))])
        air.set(f, 'tail1', rot=[((1, 0, 0), .32 + .11 * np.cos(t - .8))])
        wingpose(air, f, .62 + .42 * np.sin(t), .16 + .26 * np.sin(t - .87))
    air.commit()

    # 滑翔：翅膀平摊着几乎不动，身子慢慢起伏（36 帧 = 1.2 秒，循环）
    gl = _ClipWriter(cw.info, 'glide', 36, loop=True)
    for f in range(1, 38):
        t = (f - 1) * np.pi / 18
        gl.set(f, 'root', loc=(0, 0, .22 + .018 * np.sin(t)))
        gl.set(f, 'head', rot=[((1, 0, 0), -.05 - .02 * np.cos(t))])
        gl.set(f, 'tail1', rot=[((1, 0, 0), .30 + .07 * np.cos(t - .8)), ((0, 0, 1), .08 * np.sin(t))])
        wingpose(gl, f, .66 + .06 * np.sin(t), .14 + .08 * np.sin(t - .9))
    gl.commit()

    # 蹲下让人上背：从悬空落到地上、停在最低，翅膀收低一点，不弹回（24 帧 = 0.8 秒，不循环）
    kn = _ClipWriter(cw.info, 'kneel', 24, loop=False)
    for f in range(1, 26):
        u = min(1., (f - 1) / 21.)
        q = u * u * (3 - 2 * u)
        kn.set(f, 'root', loc=(0, 0, HOVER * (1 - q)))
        kn.set(f, 'head', rot=[((1, 0, 0), .10 * q)])
        kn.set(f, 'tail1', rot=[((1, 0, 0), -.02 * q)])
        wingpose(kn, f, -.12 * q, -.10 * q, sweep=-.25 * q)
    kn.commit()


def build():
    m = Mon('lullaby', gait='float', hover=HOVER, energy=.72, tail_wag=.28, ear_soft=.72, habit='ear_flick')
    m.bone('body', None, (0, .191, .304), (0, -.166, .506))
    m.bone('head', 'body', (0, -.166, .506), (0, -.379, .844))
    m.bone('tail1', 'body', RIBBON[0], RIBBON[3])
    c = Clay(k=.020)
    C, R_ = np.array([0, .035, .440]), np.array([.325, .335, .280])
    c.ell(tuple(C), tuple(R_), bone='body', name='center')
    c.ell((0, .060, .640), (.235, .235, .086), bone='body', name='seat', k=.05)                 # 背顶压平的一块：座位
    curls, big, balls = [], [], []

    def ball(p, r, bone, k=None):
        i = len(balls)
        c.ell(tuple(p), (r, r, r * .94), bone=bone, name='b%d' % i, **({} if k is None else dict(k=k)))
        balls.append(('b%d' % i, np.asarray(p, float), r))
    # 四周三圈大小不一、上下错开的毛团；背顶上不放，留一块平绒面
    RAD = [(.128, .092, .112, .098, .134), (.140, .094, .120, .086, .132, .104), (.112, .082, .100, .088)]
    for row, (n, dz, ring, off) in enumerate([(10, -.164, .82, .0), (12, -.012, .985, .5), (11, .118, .86, .0)]):
        for j in range(n):
            a = 2 * np.pi * (j + off) / n
            u, v = np.sin(a), -np.cos(a)
            if v < -.80 and row == 2:
                continue                                                             # 正前面让给脸
            r = RAD[row][j % len(RAD[row])]
            z = dz + (.030 if j % 2 else -.016) * (1, 1, .6)[row]
            p = C + np.array([R_[0] * ring * u, R_[1] * ring * v, z])
            ball(p, r, 'body')
            normal = unit(np.array([u, v, (-.40, .08, .62)[row]]))
            it = (p, normal, r * .66, j * 67 + row * 31)
            (big if r > .118 and row < 2 else curls).append(it)
    curls = [(p + n * (r / .66) * .97, n, r * .92, a) for p, n, r, a in curls]
    # 后脑勺到背上的豁口用毛团填满，头和背连成一条弧
    for x, y, z, r in [(0, -.225, .775, .108), (.108, -.200, .735, .100), (.196, -.165, .655, .112), (.055, -.180, .790, .074)]:
        for s in (1, -1) if x else (1,):
            ball((s * x, y, z), r, 'body')
            normal = unit(np.array([s * x * 5, .55, (z - .52) * 3]))
            if r > .09:
                curls.append((np.array([s * x, y, z]) + normal * r * .96, normal, r * .60, 40 + x * 900 * s))
    for x, y in [(.10, .19), (-.12, .15), (.13, .0), (-.10, -.02), (0, .09)]:        # 背顶的卷纹（只画，不鼓）
        curls.append((np.array([x, y, .725]), np.array([0, 0, 1.]), .055, x * 900 + y * 500))
    # 头：脸比身子靠前，一圈卷毛围着，后脑勺也是一团团的
    c.ell((0, -.33, .655), (.195, .14, .172), bone='head', name='hood')
    c.ell((0, -.405, .625), (.156, .132, .162), bone='head', name='face', k=.012)
    c.ell((0, -.50, .555), (.092, .082, .072), bone='head', name='nose', k=.03)
    for j, (x, y, z, r) in enumerate([(0, -.440, .786, .084), (.104, -.414, .776, .076), (.178, -.358, .712, .084),
                                       (.172, -.33, .52, .098), (.085, -.385, .456, .080), (0, -.40, .446, .088),
                                       (.158, -.285, .806, .088), (0, -.300, .862, .098), (.098, -.225, .846, .088), (.206, -.268, .690, .092)]):
        for s in (1, -1) if x else (1,):
            ball((s * x, y, z), r, 'head', k=.013)
            ahead = j < 6
            normal = unit(np.array([s * x * 3.4, -1, (z - .63) * 2.2])) if ahead else unit(np.array([s * x, (y + .34) * 1.4 + (.0 if j < 9 else .03), (z - .66) * .9]))
            if j != 4:                                          # 下巴底下只留正中一个，免得几道卷叠在一起
                curls.append((np.array([s * x, y, z]) + normal * r * .96, normal, r * .62, 123 + j * 79 + s * 20))
    faces = [c.prim_id('face'), c.prim_id('nose')]

    ids = np.array([c.prim_id(n) for n, _, _ in balls]); pos = np.array([p for _, p, _ in balls]); rad = np.array([r for _, _, r in balls])

    def under(ctx, cur):
        """每个毛团自己的影子：下半截一弯淡紫，上半截留粉"""
        out = cur.copy()
        for i, p, r in zip(ids, pos, rad):
            k = np.where(ctx.prim == i)[0]
            if not len(k):
                continue
            q = (ctx.pos[k] - p) / r
            d = -q[:, 2] + .16 * np.sin(q[:, 0] * 4 + i) - .05
            out[k] = mix(out[k], rgb(LILAC), (smoothstep(.20, .36, d) * .82)[:, None])
        return out
    wool = [gradient(PINK_L, axis=(0, 0, 1), lo=.50, hi=.74, alpha=.8), gradient(LILAC, axis=(0, 0, -1), lo=-.42, hi=-.22, alpha=.85)]
    sk = Skin(PINK, *wool, under,
              fold_ao(.80, col='#8f5cae', lo=.20, hi=.74),
              curl_marks(CURL, curls, w=.0066, turns=1.2, face_min=.14),
              prim_color(faces, FACE))
    body = m.add(c.build('wool', sk, tris=2250, voxel=.011, face=False))

    # 胸前和两侧八道真的鼓起来的卷
    big.sort(key=lambda q: q[1][1])
    rolls = [raised_curl(body, p, n, r, math.radians(a), 1. if i % 2 else -1.) for i, (p, n, r, a) in enumerate(big[:8])]

    def ridge(ctx, cur):
        v = ctx.uv[:, 1]
        return mix(mix(cur, rgb(CURL), (1 - smoothstep(.10, .22, v))[:, None]), rgb(LILAC), (smoothstep(.72, .95, v) * .8)[:, None])
    soft = gradient(LILAC, axis=(0, 0, -1), lo=-.40, hi=-.16, alpha=.5)
    m.add(bunch('curl', rolls, Skin(PINK_L, soft, ridge)))

    face(m, body, style='bead', at=(0, -.54, .645), gap=.078, size=(.090, .078), pupil=INK, iris='#d99a48', rim=INK,
         mouth=None, cheek='#ff9fbc', skin_col=FACE)
    eyes_paint(m, calm_eye)
    m.add(face_draw(body, (0, -.58, .548), [
        ('line', [(-.054, .010), (-.040, -.010), (-.018, -.017), (0, -.008), (.018, -.017), (.040, -.010), (.054, .010)], .0058, INK),
        ('line', [(0, -.008), (0, .01)], .0062, INK),
        ('fill', [(-.022, .028), (0, .025), (.022, .028), (0, .008)], '#a9466f')]))
    ear = Puff([(-.026, -.02), (-.042, .05), (-.028, .11), (0, .138, 1), (.036, .095), (.042, .04), (.026, -.02)],
               at=(.142, -.418, .672), dir=(1, -.12, -.22), face=(.15, -1, .35), thick=.048, rim=.009, cup=.2)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(0, .11), both=True)
    m.add(ear.part('ear.L', Skin(FACE, ear.line('#d4799c', [(0, .02), (.004, .065), (0, .108)], .02, sides='front'),
                                 ear.edge('#b56a92', .006)), bone='ear.L', tris=90), both=True)
    for j, y in enumerate([-.19, .22]):
        m.add(limb(body, [(.16, y, .235), (.168, y - .005, .16), (.176, y - .03, .108)], [.072, .052, .043], bone='body',
                   skin=Skin(PINK, band_layer('#dd8393', (0, 0, 1), [(.06, .13)])), tris=68, name=f'hoof{j}.L'), both=True)
    moon = Puff([(.062, .128, 1), (-.038, .122), (-.108, .04), (-.10, -.058), (-.016, -.106), (.08, -.08),
                 (.126, .016, 1), (.066, -.032), (.0, -.014), (-.028, .056)],
                at=(0, -.40, .925), face=(.12, -1, .12), thick=.072, rim=.012)
    m.add(moon.part('moon', Skin(GOLD, moon.edge(HONEY, .009), moon.along('#fff3c5', .45, 1)), bone='head', tris=160))
    m.add(ribbon())
    star = Puff(star_poly(.064, .034, 5, rot=91), at=(-.522, .12, .078), face=(-.6, -1, .1), thick=.04, rim=.007)
    m.add(star.part('star', Skin(GOLD, star.edge(HONEY, .008)), bone='tail1', tris=91))
    wings(m)
    tex_dense(m, {'moon': .72, 'silk': .55, 'hoof*': .6})
    return clip_tweak(m, motions)
