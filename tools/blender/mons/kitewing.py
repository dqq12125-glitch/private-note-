# 风筝翼：蓝身子奶白胸，额头正中起一大片橙色火焰冠羽往后掠，系一条打结的蓝领巾；翅膀上橙色锯齿纹和橙羽尖，
# 身后拖一把扁扁的长尾羽，挨着地往后伸、尖往上翘，尖是橙的
from kit import *
from mons.cloudchick import (Blade, FlatPart, bill, loft, two_flat, scales, feather_row, hem, seam, flight, press, smooth_normals,
                             tube_mesh)

BLUE, DEEP, LIGHT, CREAM, ORANGE = '#68b4ea', '#3a7fbb', '#a9d8f8', '#f1f8ff', '#ff7450'
FLAME, FLAME_D, GOLD, INK = '#ff9b2e', '#cf5f1a', '#ffae35', '#4a271c'
SCARF, SCARF_D = '#4a98d3', '#2f6ca6'
MASK = [(0, .185), (.095, .215), (.158, .310), (.162, .420), (.128, .505), (.118, .560, 1), (.150, .590),
        (.192, .645), (.198, .712), (.176, .742), (.112, .752), (.056, .705), (0, .672, 1)]


def calm_eye(side=1, size=128, iris='#6b3220', pupil='#38170d', rim=INK, **_):
    """沉着的眼睛：上眼皮一道又粗又弯的墨线，外眼角往上一挑；眼白露在两角，大眼珠贴着上眼皮"""
    cv = VectorCanvas(size, size, aa=4)
    s = 1. if side >= 0 else -1.
    P = lambda q: [(s * x, y) for x, y in q]
    top = [(-.82, .00), (-.44, .20), (.02, .29), (.42, .27), (.80, .14)]
    eye = cv.sd_curved_poly(P(top + [(.60, -.22), (.24, -.48), (-.20, -.52), (-.58, -.34)]))
    cv.fill(eye, '#ffffff')
    cv.push_clip(eye)
    ix, iy = s * -.02, -.10
    cv.fill(cv.sd_ellipse(ix, iy, .45, .50), pupil)
    cv.fill(cv.sd_ellipse(ix, iy - .24, .33, .22), iris, soft=.05)
    cv.fill(cv.sd_ellipse(ix - .15, iy + .17, .145, .145), '#ffffff')
    cv.fill(cv.sd_ellipse(ix + .19, iy - .19, .055, .050), '#ffffff', alpha=.9)
    cv.pop_clip()
    cv.stroke(eye, rim, width=.055)
    lash = P([(-.90, -.04), (-.44, .23), (.02, .33), (.42, .32), (.74, .26), (.97, .42)])
    cv.stroke_curve(lash, rim, w0=.23, w1=.23, taper=.22, samples=40)
    return cv.render()


def skin_weights(p, body, k=4):
    """零件的权重照抄身子上最近几个点的：脖子怎么动它就怎么动，仰头时不会被脖子吞进去"""
    d = np.linalg.norm(p.v[:, None] - body.v[None], axis=2)
    i = np.argsort(d, 1)[:, :k]; q = 1 / (np.take_along_axis(d, i, 1) + 1e-3) ** 2; q /= q.sum(1, keepdims=True)
    tot = sum(np.asarray(a, float) for a in body.w.values())
    w = {b: (np.asarray(a, float)[i] / tot[i] * q).sum(1) for b, a in body.w.items()}
    p.w = {b: a for b, a in w.items() if a.max() > .02}
    p.bone = None


def scarf(m, body):
    """领巾：绕脖子一圈的软布圈，前低后高，两道折痕；前面一个结、两片垂下来的布角"""
    N = 20
    rows = []
    for i in range(N + 1):
        a = 2 * np.pi * i / N
        out = np.array((np.sin(a), -np.cos(a), 0.))
        z = .553 - .030 * np.cos(a)                                 # 前面低、后面高
        ring = []
        for du, dz in [(-.020, .044), (.016, .050), (.036, .030), (.030, .008), (.042, -.014), (.030, -.042), (-.020, -.046)]:
            q, _ = surface_at(body, (0, -.045, z + dz * .8), out)
            r = (q - (0, -.045, 0)) @ out
            ring.append(np.array((0, -.045, z + dz)) + out * (min(r, .20) + du + .004 * np.sin(5 * a + dz * 60)))
        rows.append(ring)
    fold = []
    for s in (1, -1):
        fold += [[(s * .035, -.27, .520), (s * .11, -.21, .524), (s * .17, -.10, .548)],
                 [(s * .045, -.27, .498), (s * .10, -.23, .490)]]
    fold += [[(-.13, .10, .592), (-.04, .15, .586), (.06, .15, .596)], [(-.05, .15, .560), (.05, .15, .556), (.13, .10, .566)]]
    lay = [strokes(SCARF_D, fold[:4], w=.007, both=False, depth=.10),
           strokes(SCARF_D, fold[4:], w=.007, dir=(0, 1, 0), both=False, depth=.10)]
    V, F, fl, key, row = tube_mesh(rows)
    k = len(rows[0]); n = (N + 1) * (k + 1)
    F = F[(F < n).all(1)]; V, fl, key = V[:n], fl[:n], key[:n].copy()
    key[row[:n] == N] -= N * k                                       # 头尾接成一整圈：法线连着算，正前方不留缝
    ring = FlatPart('scarf', V, F, skin=Skin(SCARF, *lay), bone='body', n=smooth_normals(V, F, key))
    ring._flat = fl
    skin_weights(ring, body)
    m.add(ring)
    # 结和布角跟着领巾正前方那一点走，低头仰头、飞起来都不和领巾分家
    i = np.argsort(np.linalg.norm(ring.v - (0, -.27, .507), axis=1))[:6]
    hold = {b: float(a[i].mean()) for b, a in ring.w.items()}

    def tie(p):
        p.w = {b: np.full(len(p.v), a) for b, a in hold.items()}; p.bone = None
        m.add(p)
    # 结：一颗横着的小圆疙瘩
    kn = []
    for u in np.linspace(-1, 1, 6):
        r = np.sqrt(max(1 - (u * .96) ** 2, 0)) * .044
        kn.append([(u * .050 - .004, -.270 + r * .85 * np.cos(t), .507 + r * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 7, endpoint=False)])
    kp = loft('knot', kn, Skin(mix(rgb(SCARF), rgb(LIGHT), .18), strokes(SCARF_D, [[(-.004, -.30, .540), (.002, -.30, .508), (-.006, -.30, .478)]],
                                                                         w=.005, both=False, depth=.10)))
    tie(kp)
    for name, x, dx, L in [('tabA', -.024, -.42, .150), ('tabB', .018, .52, .172)]:
        t = Blade([(-.014, -.03), (.014, -.03), (.040, L * .42), (.034, L * .74), (.004, L, 1), (-.032, L * .74), (-.038, L * .42)],
                  at=(x, -.268, .495), dir=(dx, -.16, -1), face=(dx * .2, -1, .10), thick=.036, rim=.009, bend=-10, grid=.06)
        tie(t.part(name, Skin(SCARF, t.line(SCARF_D, [(0, -.01), (.006, L * .72)], .007), t.edge(SCARF_D, .005)), bone='body'))


def crown(m):
    """火焰冠：七绺连在一起的火苗，都从额头正中那一点起，盖住头顶往后掠，尖往上卷，尖是橙红的"""
    c = Clay(k=.026)
    LOCK = [('c0', [(0, -.246, .786), (0, -.205, .858), (.004, -.095, .938), (.010, .050, .985), (.012, .165, 1.075)],
             [.014, .040, .058, .044, .005]),
            ('l0', [(.012, -.226, .822), (.052, -.170, .880), (.094, -.050, .925), (.122, .080, .950), (.138, .185, 1.035)],
             [.012, .034, .050, .040, .005]),
            ('r0', [(-.012, -.226, .822), (-.052, -.170, .880), (-.092, -.050, .930), (-.112, .075, .968), (-.120, .170, 1.065)],
             [.012, .034, .050, .040, .005]),
            ('l1', [(.034, -.190, .862), (.098, -.095, .885), (.150, .040, .868), (.184, .195, .925)], [.016, .036, .040, .005]),
            ('r1', [(-.034, -.190, .862), (-.098, -.095, .885), (-.150, .040, .868), (-.184, .195, .925)], [.016, .036, .040, .005]),
            ('l2', [(.100, -.040, .850), (.132, .070, .806), (.128, .175, .772), (.136, .262, .800)], [.028, .044, .036, .005]),
            ('r2', [(-.100, -.040, .850), (-.132, .070, .806), (-.128, .175, .772), (-.136, .262, .800)], [.028, .044, .036, .005]),
            ('b0', [(0, .000, .900), (0, .110, .868), (.006, .200, .850), (.012, .292, .895)], [.056, .062, .044, .005])]
    for name, pts, r in LOCK:
        c.tube(pts, r=[q * .86 for q in r], ry=[q * 1.12 for q in r], bone='ear.L', name=name, crease=.25)

    def parting(ctx, cur):
        """两绺之间的分界线：离两绺差不多近的地方涂深，越往后越清楚"""
        P = np.asarray(ctx.pos, F32)
        d = np.sort(np.stack([q.eval_fn(P) for q in c.prims]), 0)
        m = (1 - smoothstep(.0055, .0105, d[1] - d[0])) * smoothstep(-.205, -.14, P[:, 1])
        return mix(cur, FLAME_D, m[:, None])
    p = c.build('crest', Skin(FLAME, tip(ORANGE, start=.80, soft=.05),
                              parting, gradient(FLAME_D, axis=(0, 0, -1), lo=-.86, hi=-.76, alpha=.55)),
                tris=440, voxel=.0085, face=False, sym=False)
    p.bone, p.w = 'ear.L', None
    m.add(p)


def build():
    m = Mon('kitewing', gait='bird', energy=1.04, habit='look', attack_style='lunge',
            level_feet=('walk', 'run'), ear_soft=.15, tail_wag=.55, tex_size=440)
    m.bone('body', None, (0, .03, .22), (0, -.04, .53))
    m.bone('head', 'body', (0, -.05, .56), (0, -.09, .84))
    m.bone('leg.L', None, (.102, .0, .27), (.11, -.03, 0), both=True)
    m.bone('toe.L', 'leg.L', (.11, -.03, 0), (.11, -.16, 0), both=True)
    m.bone('tail1', 'body', (0, .17, .29), (-.23, .41, .14))
    m.bone('tail2', 'tail1', (-.23, .41, .14), (-.52, .68, .12))
    m.bone('ear.L', 'head', (0, -.14, .82), (0, .04, .96))

    c = Clay(k=.038)
    c.bean([(.188, 0, 0, .035), (.245, .136, .163, .03), (.34, .196, .220, .006), (.43, .205, .214, -.012),
            (.51, .165, .170, -.030), (.58, .140, .145, -.048), (.68, 0, 0, -.06)],
           bones=['body', 'head'], name='torso')
    c.ell((0, -.080, .688), (.180, .172, .170), bone='head', k=.042, name='head')
    c.ell((0, -.118, .630), (.152, .140, .098), bone='head', k=.035, name='chin')
    c.ell((.124, -.044, .278), (.082, .108, .124), bone='leg.L', both=True, k=.024, crease=.3, name='thigh.L')
    front = [c.prim_id(n) for n in ('torso', 'head', 'chin')]
    thighs = [c.prim_id('thigh.L'), c.prim_id('thigh.R')]
    skin = Skin(BLUE,
                gradient(DEEP, axis=(0, 0, -1), lo=-.34, hi=-.20, alpha=.75),
                patch(LIGHT, shape='front', c=(0, 0, 0), prim=front, depth=.02, back_cut=.25,
                      poly=smooth_poly([(.050, .690), (.066, .752), (.112, .786), (.172, .776), (.200, .730), (.190, .690)], sym=False)),
                patch(LIGHT, shape='front', c=(0, 0, 0), prim=front, depth=.02, back_cut=.25,
                      poly=smooth_poly([(-.050, .690), (-.066, .752), (-.112, .786), (-.172, .776), (-.200, .730), (-.190, .690)], sym=False)),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), prim=front, depth=.02,
                      back_cut=.25),
                patch('#c9dcec', shape='front', c=(0, 0, 0), prim=front, depth=.02, back_cut=.25,
                      poly=smooth_poly([(0, .185), (.095, .215), (.156, .300, 1), (.085, .262), (0, .246)], sym=True)),
                strokes('#a9c4de', [[(-.058, -.25, .412), (-.040, -.26, .368), (-.014, -.26, .392), (.008, -.26, .362),
                                     (.030, -.26, .398)]], w=.007, prim=front, depth=.12, both=False),
                scales(DEEP, [(.470, 4, .062, .20), (.420, 5, .062, .22), (.370, 4, .062, .22)], w=.0065, prim=front, alpha=.75),
                prim_color(thighs, BLUE),
                gradient(DEEP, axis=(0, 0, -1), lo=-.235, hi=-.165, alpha=.7),
                seam(c, ('thigh.L', 'thigh.R'), ('torso',), DEEP, w=.005, zmax=.36, xmax=.14))
    body = m.add(c.build('body', skin, tris=850, face=False))
    face(m, body, style='bead', at=(0, -.242, .712), size=(.104, .096), gap=.090,
         pupil=INK, iris='#7a3b22', rim=INK, mouth=None, cheek=None, skin_col=BLUE, tilt=-9)
    eyes_paint(m, painter=calm_eye)
    for p in m.parts:
        if p.name in ('eye.L', 'eye.R'):
            press(p, body)
    m.add(bill((0, -.218, .664), dir=(0, -1, -.24), length=.120, w=.056, h=.058, hook=.55, low=.74, low_h=1.0, gape=.24,
               col=GOLD, low_col='#c96a22', ink=INK, slit=.07))
    scarf(m, body)
    crown(m)

    wp, wn = surface_at(body, (0, -.015, .470), (1, -.02, 0))
    w = Blade([(-.055, -.050), (.040, -.058), (.112, .02), (.134, .110), (.112, .160), (.066, .164, 1), (.116, .210),
               (.104, .262), (.050, .266, 1), (.090, .314), (.070, .392), (.020, .384, 1), (.044, .455), (.008, .505, 1),
               (-.014, .450, 1), (-.030, .555, 1), (-.078, .460), (-.112, .30), (-.120, .15), (-.104, .035)],
              at=wp + wn * .028, dir=(.31, .64, -.70), face=(.92, -.42, .12), thick=.082, rim=.013, bend=-9, cup=-.012,
              thin=(1, .38), ink=(1, .5), grid=.072)
    row1 = [(.066, .164, 1), (.044, .200), (.010, .194), (.000, .160, 1), (-.020, .198), (-.052, .190), (-.062, .158, 1),
            (-.086, .182), (-.120, .170)]
    row2 = [(.050, .266, 1), (.028, .304), (-.006, .294), (-.014, .258, 1), (-.038, .296), (-.070, .282), (-.078, .246, 1),
            (-.098, .266), (-.120, .256)]
    up = lambda row, d: [(x, y - d) for x, y, *_ in row]
    zig = [(-.112, .098), (-.084, .128), (-.060, .092), (-.032, .126), (-.004, .086), (.026, .120), (.054, .082), (.082, .112)]
    wskin = Skin(BLUE,
                 # 第二排圆羽尖是橙的，下面长飞羽的边和尖也是橙的
                 w.fill(ORANGE, [(.066, .150, 1), (.13, .165), (.13, .262), (.050, .266, 1), (.028, .304), (-.006, .294),
                                 (-.014, .258, 1), (-.038, .296), (-.070, .282), (-.078, .246, 1), (-.098, .266),
                                 (-.14, .260, 1), (-.14, .222, 1), (-.100, .216), (-.078, .198, 1), (-.044, .238),
                                 (-.014, .210, 1), (.022, .240), (.052, .212, 1)]),
                 w.fill(ORANGE, [(.12, .310, 1), (.062, .330), (.030, .385), (-.006, .372), (-.030, .440), (-.066, .365),
                                 (-.088, .300), (-.15, .290, 1), (-.15, .62, 1), (.12, .62, 1)]),
                 *[w.line(ORANGE, [zig[i], zig[i + 1]], .014, taper=False) for i in range(len(zig) - 1)],
                 *feather_row(w, DEEP, row2, .0085),
                 *[w.line(DEEP, q, .0075) for q in ([(.020, .382), (-.002, .345), (-.020, .300)],
                                                    [(-.014, .448), (-.038, .390), (-.052, .306)],
                                                    [(-.054, .490), (-.082, .400), (-.090, .300)])],
                 w.edge(DEEP, .005))
    bird_wing(m, w, wskin, wrist=.46, soft=.16)

    # 长尾：五根扁平的宽羽毛，前半截叠在一起，往后往下伸、稍微偏向一侧（原画那样从身旁拖出来，飞起来转回正中），快到地面再往上翘；蓝羽、橙尖、尖下一道橙色人字纹
    AIM, FACE_T = (-.86, .90, -.70), (-.56, .20, 1)
    A = unit(AIM); Fc = unit(np.array(FACE_T) - A * (A @ np.array(FACE_T))); S = np.cross(A, Fc)
    for i, (deg, L, dz) in enumerate([(-19, .62, -.020), (19, .60, -.012), (-9, .72, -.004), (10, .74, .004), (0, .82, .016)]):
        a = np.radians(deg); d = A * np.cos(a) + S * np.sin(a)
        f = Blade([(-.030, -.05), (-.039, .055, 1), (-.050, L * .22), (-.066, L * .60), (-.056, L * .88), (-.006, L), (.044, L * .93),
                   (.066, L * .70), (.052, L * .30), (.039, .055, 1), (.030, -.05)],     # .055 处就是贴着身子表面的地方，留一对点
                  at=np.array((0, .150, .300)) + Fc * dz + S * np.sin(a) * .06, dir=d, face=Fc, thick=.050, rim=.010,
                  bend=52, thin=(1, .5), ink=(1, .7), grid=.120)
        sk = Skin(BLUE, f.half_tint(DEEP, [(0, 0), (0, L)], alpha=.42),
                  f.fill(ORANGE, [(-.2, L * .80, 1), (0, L * .74, 1), (.2, L * .80, 1), (.2, L * 1.3, 1), (-.2, L * 1.3, 1)]),
                  f.fill(ORANGE, [(-.2, L * .64, 1), (0, L * .58, 1), (.2, L * .64, 1), (.2, L * .715, 1), (0, L * .655, 1),
                                  (-.2, L * .715, 1)]),
                  f.line(DEEP, [(0, .02), (0, L * .72)], .006),
                  f.edge(DEEP, .005, alpha=.8))
        m.add(f.part(f'tail{i}', sk, bones=['tail1', 'tail2']))

    m.add(hem((.118, -.042), r=(.050, .057), z=(.192, .114), flare=1.2, notch=.024, n=6, col=mix(rgb(BLUE), rgb(DEEP), .35), low=DEEP), both=True)
    m.add(two_flat(bird_foot((.112, -.035, 0), size=.138, r=.024, leg_r=.027, knee=(.102, -.005, .21), toes=3, spread=32,
                             yaw=12, back=True, col=GOLD, claw='#a5562a', claw_len=.30, bone='leg.L', toe_bone='toe.L',
                             tris=160, name='foot.L')), both=True)
    tex_dense(m, {'foot*': .5, 'tab*': .7, 'scarf': .75, 'crest': .75, 'tail*': .85})
    return clip_tweak(m, flight(w, pitch=48, hover=.32, scale=1.30, zc=.45, tail_elev=-27, amp=30,
                                tails=('tail1', 'tail2'), sec=26, tail_rest=(AIM, FACE_T)))
