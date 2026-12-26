# 火箭蛾：直着站的紫色大蛾，浅蓝的嘴脸、脖子绒毛和一节一节的肚皮，胸口一颗大金星、额头一颗小金星，
# 杏仁形的坏坏眼睛，两根带软齿的触角，四只带金爪的手，两对带金色叶脉和星星的大翅膀，
# 背两侧一串大块金水晶，长尾巴上紫下浅蓝，尾巴后面喷着一团火
from kit import *
from mons._fly31 import *

PUR, DEEP, DARK, INK = '#7d59ba', '#5d4197', '#3b2168', '#2c1650'
LIGHT, SEAM, GOLD, GOLDD, YEL = '#cdeaf8', '#86b4d6', '#fed959', '#d9962e', '#feec83'
WING, WING2, RIM, BROW, SOCKET = '#7a52b4', '#b274c2', '#3a1f6e', '#a268c4', '#361e5a'
TAIL = [(0, .09, .235), (-.05, .20, .165), (-.15, .275, .122), (-.27, .305, .115), (-.375, .305, .165)]


def star3d(name, c, n, R, thick, k=5, r=.46, col=GOLD, bone='body', up=(0, 0, 1), shine=True):
    """一颗鼓出来的 k 角星"""
    n = unit(n); v = unit(np.asarray(up, float) - n * (n @ np.asarray(up, float))); u = np.cross(v, n)
    c = np.asarray(c, float); m = 2 * k
    ring = [c + (u * math.sin(i * math.pi / k) + v * math.cos(i * math.pi / k)) * (R if i % 2 == 0 else R * r) for i in range(m)]
    V = np.array(ring + [c + n * thick, c - n * thick])
    F = []
    for i in range(m):
        a, b = i, (i + 1) % m
        F.append([a, b, m]); F.append([b, a, m + 1])
    a, b, d = F[0]
    if np.cross(V[b] - V[a], V[d] - V[a]) @ n < 0:
        F = [q[::-1] for q in F]
    return Part(name, V, F, Skin(col, spots(YEL, [tuple(c + n * thick + v * R * .12) + (R * .34,)], both=False), glow=.35, shade=0),
                bone=bone, sharp=30)


def star_pts(L, o, z, r, k=5, q=.45):
    return [L(o + math.sin(i * math.pi / k) * (r if i % 2 == 0 else r * q), z + math.cos(i * math.pi / k) * (r if i % 2 == 0 else r * q)) + (1,)
            for i in range(2 * k)]


def wings(m):
    # 上面的大翅：照原画写成（往外多远，往上多高），外上角是尖的；整片往后掠 24 度，侧面看也是一大片
    ps, th = math.radians(24), math.radians(34.8)
    ct, st = math.cos(th), math.sin(th)
    L = lambda o, z: (st * o - ct * z, ct * o + st * z)
    out = [L(-.020, .030), L(.045, .115), L(.125, .205), L(.225, .282), L(.330, .338), L(.430, .372), L(.545, .392) + (1,), L(.528, .310), L(.485, .205), L(.445, .095),
           L(.392, -.005), L(.312, -.070), L(.210, -.092), L(.110, -.078), L(.030, -.040)]
    w = Puff(out, at=(.085, .105, .555), dir=(ct * math.cos(ps), ct * math.sin(ps), st), face=(math.sin(ps), -math.cos(ps), 0), thick=.038, rim=.012, cup=.018)
    assert w.at(.1, .2)[2] < w.at(-.1, .2)[2]                           # x 正方向朝外下
    G = lambda pts, wd: w.line(GOLD, [L(*p) for p in pts], wd)
    layers = [w.fill(WING2, [L(*p) for p in ((.02, .0), (.10, .10), (.20, .19), (.31, .27), (.36, .20), (.40, .10), (.35, .0), (.27, -.05), (.15, -.06))]),
              w.fill('#8f5dbb', [L(*p) for p in ((.0, .0), (.07, .09), (.15, .155), (.17, .06), (.13, -.03), (.06, -.05))], alpha=.7),
              w.edge(RIM, .015),
              w.line(RIM, [L(*p) for p in ((.0, .04), (.08, .145), (.20, .250), (.34, .330), (.50, .375))], .021, taper=False),
              G([(.0, .005), (.09, .065), (.17, .140), (.24, .215), (.36, .318)], .0135),
              G([(.165, .135), (.245, .155), (.340, .145), (.468, .195)], .0085),
              G([(.05, .035), (.150, .030), (.265, .035), (.425, .085)], .0095),
              G([(.150, .030), (.205, .085), (.225, .150)], .006), G([(.265, .035), (.300, .085), (.300, .148)], .006),
              G([(.03, .015), (.120, -.025), (.225, -.030), (.330, -.040)], .0075), G([(.225, -.030), (.250, .0), (.265, .035)], .0055)]
    for o, z, r, k, q in ((.385, .235, .037, 5, .46), (.462, .292, .024, 4, .38), (.375, .108, .014, 4, .4), (.345, .0, .015, 5, .46)):
        layers.append(w.fill(YEL, star_pts(L, o, z, r, k, q)))
    part = plate(w, 'wing.L', Skin(WING, *layers, shade=.05), 'wing.L', tol=.0014, gap=.09, grid=.13)
    _, y, _ = w.local(part.v)
    f = smoothstep(.20, .40, y).astype(np.float32)
    part.w = {'wing.L': 1 - f, 'wing.tipL': f}
    mid, tip = L(.26, .13), L(.53, .37)
    m.bone('wing.L', 'body', w.at(0, 0), w.at(*mid), both=True)
    m.bone('wing.tipL', 'wing.L', w.at(*mid), w.at(*tip))
    m.bone('wing.tipR', 'wing.R', mirror(w.at(*mid)), mirror(w.at(*tip)))
    pair(m, part)

    # 下面的小翅：圆圆的一片，长在大翅后面、低一点。骨头名用 …tipL / …tipR，左右才换得过来
    ps = math.radians(32)
    M = lambda o, z: (-z, o)
    out2 = [M(-.02, .02), M(.08, .052), M(.19, .064), M(.285, .036), M(.325, -.022), M(.305, -.085), M(.250, -.128), M(.180, -.146), M(.105, -.122), M(.040, -.065),
            M(-.015, -.03)]
    h = Puff(out2, at=(.080, .140, .455), dir=(math.cos(ps), math.sin(ps), 0), face=(math.sin(ps), -math.cos(ps), 0), thick=.032, rim=.011)
    G = lambda pts, wd: h.line(GOLD, [M(*p) for p in pts], wd)
    part2 = plate(h, 'wing.hindtipL', Skin(WING, h.fill(WING2, [M(*p) for p in ((.02, .0), (.10, .03), (.20, .035), (.25, .0), (.24, -.06), (.17, -.10), (.09, -.08))]),
                                           h.edge(RIM, .014), G([(.0, -.005), (.09, -.012), (.17, .000), (.285, .012)], .0085),
                                           G([(.06, -.012), (.14, -.045), (.20, -.060), (.275, -.062)], .0065), G([(.05, -.012), (.10, -.060), (.135, -.115)], .0065),
                                           G([(.17, .0), (.19, -.030), (.20, -.060)], .0045),
                                           h.fill(YEL, star_pts(M, .245, -.030, .013, 4, .4)), h.fill(YEL, star_pts(M, .165, -.088, .012, 4, .4)), shade=.05),
                  'wing.hindtipL', tol=.0014, gap=.08, grid=.12)
    tip2 = M(.30, -.03)
    m.bone('wing.hindtipL', 'body', h.at(0, 0), h.at(*tip2))
    m.bone('wing.hindtipR', 'body', mirror(h.at(0, 0)), mirror(h.at(*tip2)))
    pair(m, part2)
    W = Wing(w.at(0, 0), w.at(*tip), np.asarray(w.at(.15, .3)) - w.at(-.1, .3))
    H = Wing(h.at(0, 0), h.at(*tip2), np.asarray(h.at(.1, .15)) - h.at(-.1, .15))
    return W, H


def sly_eye(size=128):
    """杏仁眼里的眼珠：深紫，下面一弯亮一点的紫，只有一点高光"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=4)
    e = cv.sd_ellipse(0., 0., .87, .87)
    cv.fill(e, '#24103f')
    cv.push_clip(e)
    cv.fill(cv.sd_ellipse(0., -.62, .62, .34), '#6a4bb0', soft=.06)
    cv.fill(cv.sd_ellipse(-.22, .24, .27, .25), '#ffffff')
    cv.pop_clip()
    return cv.render()


def flame(m):
    """尾巴后面的火：几条弯弯的火舌捏成一团，圆底、往上收成一个高尖；旁边飘着一小点火星"""
    f0 = unit((-.53, -.85, 0)); rt = np.cross((0, 0, 1), f0); at = np.array((-.365, .322, .092))
    B = lambda a, b, d=0.: tuple(at + rt * a + f0 * d + np.array((0, 0, b)))
    c = Clay(k=.022)
    for pts, r in (([(0, .020), (.002, .085), (.012, .165), (-.004, .245), (-.058, .345)], [.050, .098, .076, .043, .006]),
                   ([(.045, .060), (.088, .130), (.082, .195), (.056, .262)], [.050, .040, .025, .005]),
                   ([(-.045, .060), (-.090, .120), (-.098, .170), (-.122, .232)], [.050, .040, .024, .005]),
                   ([(0, .060, -.03), (-.018, .115, -.082), (.0, .170, -.104), (.020, .238, -.096)], [.050, .040, .025, .005]),
                   ([(0, .060, .03), (.030, .100, .076), (.020, .145, .096), (-.004, .200, .092)], [.050, .036, .024, .005])):
        c.tube([B(*p) for p in pts], r=r, bone='tail1', name='flame')
    core = [(0, .014), (-.056, .036), (-.082, .090), (-.078, .150, 1), (-.050, .132), (-.034, .190), (-.044, .262, 1), (.004, .200), (.022, .140), (.052, .178, 1),
            (.068, .110), (.048, .040)]
    P = [(x, z) for x, z in smooth_poly(core)]
    m.add(c.build('flame', Skin('#ffc93c', patch('#fff0a0', shape='front', c=tuple(at), dir=tuple(f0), poly=P, depth=.4, back_cut=.05, edge_col='#ffdf6e', edge_w=.010),
                                patch('#fff0a0', shape='front', c=tuple(at), dir=tuple(-f0), poly=[(-x, z) for x, z in P[::-1]], depth=.4, back_cut=.05,
                                      edge_col='#ffdf6e', edge_w=.010), shade=0), tris=230, face=False))
    p = Puff([(0, 0), (-.020, .012), (-.022, .036), (-.004, .078, 1), (.012, .044), (.018, .014)], at=at + rt * -.128 + (0, 0, .272), dir=(0, 0, 1), face=f0,
             thick=.034, rim=.012)
    m.add(plate(p, 'spark', Skin('#ffc93c', p.fill('#fff0a0', [(0, .010), (-.010, .024), (-.003, .046, 1), (.008, .024)]), shade=0), 'tail1', tol=.003, gap=.04, grid=.1))
    for q in m.parts[-2:]:
        q.glow, q.loose = .85, q.name == 'spark'
        d = np.abs((np.asarray(q.v, float) - at) @ f0)                       # 前后两条火舌上不描边：从侧面看火上不会划出几道黑线
        q.line = .55 if q.name == 'spark' else .6 * smoothstep(.034, .018, d)


def build():
    m = Mon('rocketmoth', gait='biped', habit='look', energy=1.0, heaviness=1.05, ear_soft=.7, tail_wag=.7,
            attack_style='lunge', wing_speed=1.25, plant=True, tex_size=416)
    m.bone('body', None, (0, 0, .22), (0, -.01, .52))
    m.bone('head', 'body', (0, -.02, .565), (0, -.04, .84))
    m.bone('leg.L', None, (.11, .02, .24), (.155, -.05, 0), both=True)
    m.bone('tail1', 'body', TAIL[0], TAIL[3])

    c = Clay(k=.04)
    c.ell((0, .01, .295), (.158, .138, .14), bone='body', name='hips')
    c.ell((0, -.02, .42), (.172, .142, .14), bone='body', k=.05, name='chest')
    c.ell((0, -.025, .525), (.138, .125, .075), bone='body', k=.03, name='neck')
    c.ell((0, -.04, .690), (.166, .142, .126), bone='head', k=.026, name='head')
    c.ell((0, -.112, .618), (.146, .098, .068), bone='head', k=.03, name='muzzle')
    c.ell((.11, .0, .21), (.080, .092, .098), bone='leg.L', both=True, k=.03, name='thigh.L', crease=.3)
    c.tube([(.125, .01, .175), (.14, .03, .10), (.152, -.035, .04)], r=[.054, .040, .037], bone='leg.L', both=True, k=.022,
           name='shin.L')
    c.ell((.155, -.070, .036), (.052, .078, .036), bone='leg.L', both=True, k=.022, name='foot.L')
    belly = [c.prim_id(n) for n in ('hips', 'chest', 'neck')]
    face_ids = [c.prim_id(n) for n in ('head', 'muzzle')]
    BELLY = [(0, .185), (.06, .215), (.105, .30), (.122, .42), (.11, .49), (.14, .545), (.10, .57), (0, .565)]
    MUZ = [(0, .535), (.080, .545), (.140, .580), (.172, .622), (.160, .655), (.110, .660), (.055, .672), (0, .670)]
    seams = [[(-.13, -.13, z + .02), (-.06, -.165, z), (0, -.17, z - .006), (.06, -.165, z), (.13, -.13, z + .02)]
             for z in (.335, .280, .228)]
    SOCK = smooth_poly([(.034, .690), (.048, .722), (.090, .742), (.124, .748), (.140, .735), (.132, .702), (.100, .678), (.056, .674)])
    skin = Skin(PUR,
                gradient(DEEP, axis=(0, 0, -1), lo=-.34, hi=-.12, alpha=.5),
                patch(BROW, shape='front', c=(0, 0, .762), r=(.120, .052), depth=.05, prim=face_ids, soft=.02),
                patch(SOCKET, shape='front', c=(0, 0, 0), poly=SOCK, depth=.04, prim=face_ids, soft=.004),
                patch(SOCKET, shape='front', c=(0, 0, 0), poly=[(-x, z) for x, z in SOCK[::-1]], depth=.04, prim=face_ids, soft=.004),
                patch(LIGHT, shape='front', c=(0, 0, 0), poly=smooth_poly(BELLY, sym=True), depth=.02, prim=belly, back_cut=.25),
                patch(LIGHT, shape='front', c=(0, 0, 0), poly=smooth_poly(MUZ, sym=True), depth=.02, prim=face_ids, back_cut=.2),
                strokes(SEAM, seams, w=.0075, depth=.06, both=False),
                strokes(SEAM, [[(-.105, -.15, .428), (-.070, -.16, .385)], [(-.070, -.16, .385), (-.042, -.165, .398)], [(-.042, -.165, .398), (0, -.165, .350)],
                               [(0, -.165, .350), (.042, -.165, .398)], [(.042, -.165, .398), (.070, -.16, .385)], [(.070, -.16, .385), (.105, -.15, .428)]],
                        w=.0065, depth=.07, both=False, taper=False),
                strokes(DARK, [[(-.10, .115, z + .02), (0, .15, z - .008), (.10, .115, z + .02)] for z in (.44, .37, .30, .24)],
                        w=.012, depth=.07, both=False),
                strokes(DEEP, [[(-.075, .09, .742), (0, .105, .700), (.075, .09, .742)]], w=.016, depth=.07, both=False),
                shade=.06)
    body = m.add(c.build('body', skin, tris=900, face=False))

    # 杏仁眼：深色眼窝外眼角高，眼珠横着长，一点高光
    face(m, body, style='bead', at=(0, -.19, .708), size=(.080, .052), gap=.088, tilt=16, iris='#41256e', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=PUR, lid_col=SOCKET)
    for p in m.parts:
        if p.name in ('eye.L', 'eye.R'):
            p.img = sly_eye()
    m.add(face_draw(body, (0, -.21, .612), [('line', [(-.072, .020), (-.040, -.006), (0, -.016), (.040, -.006), (.072, .020)], .0078, INK)]))
    zs = .758
    k = math.sqrt(max(1 - ((zs - .690) / .126) ** 2, 0))
    m.add(star3d('brow_star', (0, -.04 - .142 * k - .001, zs), (0, -k / .142, (zs - .690) / .126 ** 2), .037, .010, k=4, r=.40, bone='head'))
    m.add(star3d('chest_star', (0, -.180, .455), (0, -1, .08), .076, .030))

    # 触角：细细的弯杆往外甩，外侧三个圆圆的软齿
    e = Puff([(-.013, -.03), (-.010, .02), (.004, .075), (.032, .130), (.074, .178), (.122, .210), (.158, .222), (.164, .210), (.132, .186), (.104, .166, 1),
              (.134, .160), (.152, .146), (.142, .132), (.112, .132), (.080, .124, 1), (.106, .114), (.122, .098), (.110, .084), (.082, .086), (.053, .076, 1),
              (.074, .066), (.086, .050), (.074, .038), (.048, .036), (.024, .024), (.014, -.005), (.014, -.03)],
             at=(.056, -.055, .790), dir=(.02, .02, 1), face=(.12, -1, .02), thick=.040, rim=.012)
    pair(m, plate(e, 'ear.L', Skin('#8a5cba', e.fill(WING2, [(.012, .05), (.045, .125), (.10, .180), (.155, .216), (.15, .150), (.12, .098), (.085, .048)]),
                                   e.line(DEEP, [(0, -.02), (.003, .05), (.035, .115), (.085, .172), (.150, .214)], .0075),
                                   shade=.05), 'ear.L' if 'ear.L' in m.bones else 'head', tol=.0018, gap=.06, grid=.2), dense=.7)

    # 上面一对手和下面一对小手：手尖深一点，各两只金爪
    for name, pts, r in [('arm.L', [(.128, -.055, .49), (.215, -.095, .435), (.238, -.200, .425)], [.052, .040, .034]),
                         ('low.L', [(.125, -.055, .365), (.200, -.095, .312), (.216, -.182, .300)], [.046, .034, .029])]:
        hand = np.array(pts[-1])
        pair(m, limb(body, pts, r=r, bone='body', tris=80 if name == 'arm.L' else 64, name=name, skin=Skin(PUR, spots(DEEP, [tuple(hand) + (.052,)], both=False))), dense=.5)
        cl = [prism_pts(tuple(hand + (dx, -.018, -.004)), (dx * 4, -1, -.45), .056, .018, sides=4, tip=.7, bury=.01, seed=3)
              for dx in (-.022, .022)]
        pair(m, flat_part(f'claw{name[:3]}.L', cl, GOLD, hi=YEL, lo=GOLDD, bone='body', size=.04)[0])
    toes = [prism_pts((.155 + dx, -.130, .022), (dx * 5, -1, -.22), .060, .024, sides=4, tip=.7, bury=.012, seed=4)
            for dx in (-.026, .026)]
    pair(m, flat_part('toe.L', toes, GOLD, hi=YEL, lo=GOLDD, bone='leg.L', size=.04)[0])

    # 尾巴：上半紫色一节一节、每节镶金边，下半干净的浅蓝、几道缝
    cuts = (.26, .42, .57, .71, .84)
    sk = [around('#9a68c2', 0, 45, soft=30), around('#d2eaf6', 102, 180, soft=3)]
    for u in cuts:
        sk += [around(DEEP, 0, 98, soft=3, u0=u - .034, u1=u - .012, us=.012, alpha=.7), around(GOLD, 0, 100, soft=3, u0=u - .010, u1=u + .010, us=.004)]
    for u in (.18, .33, .47, .61, .74, .86):
        sk.append(around(SEAM, 106, 180, soft=3, u0=u - .007, u1=u + .007, us=.004))
    m.add(tube('tail', TAIL, [.094, .084, .066, .045, .012], Skin(PUR, *sk, shade=.1), 'tail1', segs=8, samples=12, cap=.4))
    flame(m)

    # 背两侧四块大水晶：六棱、头是钝的，从肩膀往下排到胯
    gems = [prism_pts(at, v, hh, rr, sides=6, roll=20 * i, tip=.44, table=.20, taper=-.06, bury=.03, seed=i + 2, jit=.12)
            for i, (at, v, hh, rr) in enumerate([((.142, .080, .572), (.32, .10, 1), .150, .044),
                                                 ((.168, .050, .515), (.90, .05, .72), .128, .050),
                                                 ((.170, .050, .430), (1, .05, .18), .108, .046),
                                                 ((.160, .058, .345), (1, .10, -.14), .092, .040)])]
    pair(m, flat_part('gems.L', gems, '#ffc93f', hi='#ffeb96', lo='#d98c24', light=(.30, -.55, .78), bone='body')[0])

    W, H = wings(m)
    tex_dense(m, {'wing*': .9, 'tail': .8, 'flame': .7, 'spark': .5, 'brow_star': .6})

    def extra(P, t, th, up):
        # 小翅跟着大翅扇，永远比大翅低一点、靠后一点
        for s, k in ((1, 'L'), (-1, 'R')):
            P('wing.hindtip' + k, H.aim(s, (.90, .44, 0), (-.2, 1, 0)), raise_(s, -4 + 25 * math.sin(t - .15)), R(X, -th), scale=1.12)
    def fix(cw):
        if cw.name == 'hit':                                             # 挨打往后仰的时候尾巴往上抬，不拍进地里
            for f in range(1, cw.span + 2):
                cw.set(f, 'tail1', rot=[R(X, 20 * max(math.sin(math.pi * (f - 1) / cw.span), 0) ** .6)])
    return clips(m, {'fly': (20, True, air(W, m=m, centre=(0, 0, .42), pitch=55, hover=.22, amp=34, tip=22, base=14,
                                           back=2, scale=1.16, legs=15, head=.95, tail=-48, tailwave=7, extra=extra,
                                           wing_loc=(.01, .02, 0)))},
                 fix=fix, tol=(.028, .06))
