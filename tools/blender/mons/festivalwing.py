# 节庆飞龙：朱红四脚龙，金鬃从头后一路烧到颈根，银粉小王冠嵌红宝石，两只棕角，奶黄肚甲带金色人字纹，
# 红膜大翅膀（金色指骨、腕上金爪），尾巴卷起来带一簇金火；两翅和鬃毛后面的背是平的，给人骑
import math
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from kit.base import swap
from mons.crowlet import aim, extra, deg, mir, X, Y, Z

RED, DARK, DEEP, CREAM, CSHADE = '#ab2333', '#7a1a2d', '#4d0d19', '#fdeebf', '#e0a23a'
GOLD, GSHADE, INK = '#f7b92c', '#d4861f', '#3f0b16'
HORN, HDARK, SILVER, PINK = '#a5653c', '#6e3a26', '#eadfea', '#c98fb0'
TAIL = [(0, .21, .36, .135), (.08, .37, .275, .120), (.23, .48, .180, .102), (.375, .495, .135, .082),
        (.480, .45, .155, .061), (.525, .395, .218, .045), (.510, .365, .292, .032), (.484, .355, .350, .014)]
UNDER = [(0, (0, 0, -1)), (.4, (.15, .3, -1)), (.6, (.55, .4, -.75)), (.78, (1, .3, -.05)), (1, (1, .3, .2))]


def cone(name, pts, radii, col, bone, bands=None, segs=5, samples=7):
    layers = []
    if bands:
        layers.append(gradient(bands[0], axis=(0, 0, 1), lo=bands[1], hi=bands[2]))
    mesh = _tube_mesh(pts, radii, segs=segs, samples=samples, round_cap=0)
    return strip_decal(_wrap_part(name, *mesh, Skin(col, *layers), bone=bone))


def wings(m):
    # 尺寸照着原画上右边那只量的（再放大 S）：腕上金爪的尖只到头顶那么高，比角矮
    S = 1.05
    P = lambda pts: [(x * S, y * S) for x, y in pts]
    wrist = (.052, .450)
    tips = [(.527, -.006), (.366, .053), (.231, .033)]
    out = [(-.064, .023), (-.040, .066), (.020, .127), (.050, .199), (.054, .297), (.040, .393), (.018, .455, 1),
           (.068, .480), (.177, .452), (.299, .382), (.406, .277), (.484, .150), (.522, .055), (*tips[0], 1), (.484, .063),
           (.445, .101), (.404, .115), (.377, .097), (*tips[1], 1), (.330, .101), (.284, .115), (.245, .088), (*tips[2], 1),
           (.196, .060), (.141, .060), (.092, .034), (.047, -.016), (-.009, -.010)]
    w = Puff(out, at=(.172, -.10, .448), dir=(.265, 0, 1), face=(.26, -.966, 0), thick=.038, rim=.01, cup=.035, size=S)
    m.bone('wing.L', 'spine2', w.at(0, 0), w.at(*P([wrist])[0]), both=True)
    m.bone('wing.tipL', 'wing.L', w.at(*P([wrist])[0]), w.at(.47 * S, .15 * S))
    m.bone('wing.tipR', 'wing.R', mirror(w.at(*P([wrist])[0])), mirror(w.at(.47 * S, .15 * S)))
    layers = [w.fill(DARK, P([(.095, .42), (.20, .37), (.30, .28), (.37, .14), (.36, .075), (.30, .15), (.24, .25), (.16, .35)])),
              w.fill(DARK, P([(.075, .39), (.120, .30), (.165, .20), (.20, .08), (.17, .075), (.11, .20), (.085, .30)])),
              w.fill(DARK, P([(-.02, .02), (.03, .085), (.075, .175), (.085, .10), (.05, .02)]))]
    for pts in ([(.080, .425), (.150, .305), (.201, .161), (.230, .044)], [(.086, .428), (.226, .308), (.315, .183), (.364, .064)]):
        layers += [w.line(DEEP, P(pts), .0145), w.line(GOLD, P(pts), .0090)]                 # 只有两根金指骨，细，往尖上收
    lead = [(.055, .450), (.171, .433), (.286, .368), (.390, .268), (.470, .142), (.517, .022)]
    arm = [(-.052, .012), (.020, .080), (.070, .175), (.076, .290), (.062, .390), wrist]
    for pts, r in ((lead, .020), (arm, .026)):
        layers += [w.line(DEEP, P(pts), r + .008, taper=False), w.line(RED, P(pts), r, taper=False)]
    layers.append(w.line('#d8566a', P([(-.015, .082), (.040, .150), (.058, .268), (.046, .396)]), .008))
    layers.append(w.line('#d8566a', P([(.075, .466), (.180, .440), (.296, .374), (.398, .274), (.476, .148)]), .006))
    part = w.part('wing.L', Skin('#94203a', *layers, shade=.08), bone='wing.L', tris=224)
    x, y, _ = w.local(part.v)
    f = smoothstep(.13, .27, x + .05 * y)
    part.w = {'wing.L': (1 - f).astype(np.float32), 'wing.tipL': f.astype(np.float32)}
    add_lr(m, part)
    for panel in m.parts[-2:]:
        panel._flat = np.column_stack((x, y))
    m.add(cone('hook.L', [w.at(x * S, y * S) for x, y in ((.050, .440), (.030, .470), (-.002, .482), (-.036, .476))],
               [.030, .026, .015, .003], GOLD, 'wing.L', samples=5), both=True)
    return aim((.954, .30, 0), (.30, -.954, 0), (1, .14, .05), (0, 0, -1))


def mane(m):
    """一整块鬃毛：从两角中间翻过后脑勺、绕到耳朵后面，顺着脖子两边垂到肩上，外沿是一绺绺往后垂的软毛尖"""
    c = Clay(k=.030)
    c.tube([(0, -.300, .915), (0, -.235, .955), (0, -.150, .930), (0, -.088, .840), (0, -.080, .700), (0, -.105, .560)],
           r=[.030, .066, .098, .118, .108, .060], ry=[.024, .050, .070, .078, .074, .046], bone='head', name='top')
    c.tube([(.050, -.215, .955), (.096, -.145, .868), (.106, -.128, .760), (.092, -.134, .640), (.070, -.150, .530)],
           r=[.036, .052, .058, .050, .016], bone='head', both=True, name='side', k=.035)
    for a, b, d, r in LOCKS:
        c.tube([a, b, d], r=[r, r * .78, .004], bone='head', both=True, k=.013)
    for a, b, d, r in (((0, -.250, .965), (0, -.275, .995), (0, -.315, 1.005), .034), ((0, -.09, .73), (0, -.026, .665), (0, .008, .570), .050),
                       ((0, -.10, .88), (0, -.022, .835), (0, .016, .745), .050)):
        c.tube([a, b, d], r=[r, r * .82, .004], bone='head', k=.010)
    for a, b, d, r in (((.050, -.10, .930), (.082, -.034, .875), (.094, .006, .780), .043), ((.046, -.09, .800), (.076, -.026, .735), (.086, .006, .640), .043),
                       ((.036, -.10, .660), (.058, -.050, .605), (.058, -.028, .525), .036)):
        c.tube([a, b, d], r=[r, r * .82, .004], bone='head', both=True, k=.009)                       # 后面也是一绺压着一绺
    flow = [[(.10, -.12, .930), (.150, -.10, .880), (.168, -.09, .815)], [(.10, -.11, .850), (.150, -.10, .790), (.165, -.09, .725)],
            [(.10, -.12, .770), (.142, -.11, .700), (.152, -.10, .635)], [(.09, -.13, .690), (.122, -.12, .620), (.118, -.11, .555)]]
    lite = [[(.120, -.12, .895), (.150, -.11, .865), (.160, -.10, .835)], [(.125, -.12, .815), (.150, -.11, .780), (.158, -.10, .750)]]
    back = [[(.030, 0, .90), (.040, 0, .83), (.040, 0, .76)], [(.026, 0, .76), (.036, 0, .69), (.034, 0, .62)], [(.105, 0, .86), (.112, 0, .79), (.108, 0, .72)]]
    p = c.build('mane', Skin(GOLD, gradient(GSHADE, axis=(0, 0, -1), lo=-.74, hi=-.55, alpha=.85),
                             *[patch(GSHADE, shape='front', c=(0, 0, 0), depth=-.115,                    # 贴着脖子那一片暗，边上是锯齿
                                     poly=[(k * x, z) for x, z in ((.04, .48), (.10, .50), (.108, .545), (.132, .555), (.120, .600),
                                                                  (.146, .620), (.128, .665), (.152, .690), (.130, .725), (.146, .775), (.112, .80), (.04, .80))]) for k in (1, -1)],
                             strokes(GSHADE, flow, w=.013, dir=(1, 0, 0), depth=.10), strokes(GSHADE, back, w=.011, dir=(0, 1, 0), depth=.16),
                             strokes('#ffe071', lite, w=.013, dir=(1, 0, 0), depth=.10), shade=.06),
                tris=540, voxel=.0095, face=False, sym=True)
    f = smoothstep(.60, .74, p.v[:, 2]).astype(np.float32)
    p.w = {'spine2': 1 - f, 'head': f}
    m.add(p)


# 鬃毛两边的毛尖：根、中间、尖、根粗（只写左边）
LOCKS = [((.080, -.19, .930), (.136, -.146, .932), (.192, -.105, .880), .036),
         ((.110, -.13, .865), (.164, -.096, .846), (.213, -.064, .770), .038),
         ((.112, -.12, .765), (.162, -.092, .738), (.204, -.062, .655), .038),
         ((.100, -.13, .660), (.140, -.112, .625), (.170, -.090, .545), .033)]


def fringe(m, t, tail):
    """尾背上一条连着的金穗：从胯后面一直到尾梢，锯齿往后倒；骨头照着尾巴皮上最近的那一点抄"""
    n = 23
    fs = np.linspace(.10, .985, n)
    V = []
    for i, f in enumerate(fs):
        a, nn = t.surf(f, -interp_keys(UNDER, f)[0], .80)
        a, nn, tg = np.asarray(a, float), unit(np.asarray(nn, float)), unit(np.asarray(t.tan(f), float).reshape(-1)[:3])
        side = np.cross(tg, nn)
        r = float(np.atleast_1d(t.rad(f))[0])
        wide = min(.022, r * .5)
        h = (.028 if i % 2 == 0 else .066) * (1 - .45 * f) * (.35 if i == 0 else 1) + r * .2
        V += [a - side * wide, a + side * wide, a + nn * h + tg * (.012 if i % 2 == 0 else .040)]
    F = [(0, 1, 2)]
    for i in range(n - 1):
        a, b, c_, d, e, g = (3 * i + k for k in range(6))
        F += [(a, d, e), (a, e, b), (b, e, g), (b, g, c_), (c_, g, d), (c_, d, a)]
    q = 3 * (n - 1)
    F.append((q, q + 2, q + 1))
    V, F = np.array(V), np.array(F)
    if np.einsum('ij,ij->i', V[F[:, 0]], np.cross(V[F[:, 1]], V[F[:, 2]])).sum() < 0:
        F = F[:, ::-1]
    uv = np.column_stack((np.repeat(fs, 3), np.tile([0, .5, 1], n)))
    p = strip_decal(_wrap_part('fringe', V, F, uv, Skin(GOLD), bone='tail1'))
    near = np.argmin(((np.asarray(p.v)[:, None] - np.asarray(tail.v)[None]) ** 2).sum(-1), 1)
    p.bone, p.w = None, {b: np.asarray(w, np.float32)[near] for b, w in tail.w.items()}
    m.add(p)


def paws(m, body):
    """每条腿的脚掌单独一根骨头：蹲下的时候小腿放平，脚掌还能平平地踩着地"""
    for leg_, y in (('leg.fl', -.25), ('leg.bl', .28)):
        toe = 'toe' + leg_[-3:]
        m.bone(toe, leg_, (FX[leg_], y, .062), (FX[leg_], y - .09, .025), both=True)
        for b, t in ((leg_, toe), (swap(leg_), swap(toe))):
            z = body.v[:, 2]
            w = np.asarray(body.w[b], float)
            s = smoothstep(.095, .055, z)
            body.w[b], body.w[t] = (w * (1 - s)).astype(np.float32), (w * s).astype(np.float32)


def regalia(m, body):
    m.add(cone('horn.L', [(.066, -.275, .885), (.106, -.255, .945), (.128, -.215, 1.005), (.120, -.170, 1.060)],
               [.044, .036, .024, .003], HORN, 'head', segs=6, samples=5), both=True)
    ear = cone('ear.L', [(.095, -.29, .800), (.150, -.262, .835), (.190, -.225, .880)], [.036, .030, .003], RED, 'head',
               samples=5)
    m.add(ear, both=True)
    m.add(cone('earin.L', [(.118, -.302, .815), (.152, -.284, .838), (.176, -.255, .862)], [.015, .012, .002], DEEP,
               'head', segs=4, samples=3), both=True)
    # 耳朵下面两片往后翘的红颊刺，压在鬃毛前面
    m.add(cone('frill.L', [(.090, -.285, .765), (.135, -.250, .768), (.172, -.215, .785)], [.030, .022, .002], RED, 'head',
               segs=4, samples=3), both=True)
    m.add(cone('frill2.L', [(.085, -.285, .715), (.122, -.250, .710), (.150, -.220, .715)], [.026, .019, .002], RED, 'head',
               segs=4, samples=3), both=True)
    m.add(crown_spikes((0, -.340, .895), dir=(0, -.12, 1), r=.053, band=.030, spike=.056, n=5, flare=1.22, th=.010,
                       col=SILVER, lo=PINK, hi='#ffffff', bone='head'))
    m.add(point_gem((0, -.400, .918), (0, -1, .1), .017, r=.9, sides=6, col='#c92842', lo='#7a1022', hi='#ff9aa8',
                    bone='head', name='jewel'))


def proud_eye(side=1, size=128, aa=4):
    """得意的白眼睛：上眼皮往鼻子那边斜着压下来，一颗大黑眼珠带一点白光"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa)
    s = 1. if side >= 0 else -1.
    r = .87
    eye = cv.sub(cv.sd_ellipse(0., 0., r, r * .94), -cv.sd_halfplane(0., .30, -s * .45, 1.), k=.03)
    cv.fill(eye, '#ffffff')
    cv.push_clip(eye)
    cv.fill(cv.sd_ellipse(-s * .10, -.06, .40, .58), INK)
    cv.fill(cv.sd_ellipse(s * .10, .14, .15, .19), '#ffffff')
    cv.pop_clip()
    cv.stroke(eye, INK, width=.09)
    y = lambda x: .30 + s * .45 * x
    cv.stroke_curve([(-.92, y(-.92)), (0., y(0.)), (.92, y(.92))], INK, w0=.17, w1=.17, taper=.2, samples=16)
    return cv.render()


# 眉毛：里低外高的一道粗金毛，外头两个尖（只写左边，脸的正面投影）
BROW = [(.026, .804), (.016, .820), (.026, .842), (.038, .840), (.046, .856), (.056, .849), (.068, .862), (.078, .854), (.100, .862), (.116, .853),
        (.092, .836), (.062, .831), (.042, .818)]
FX = {'leg.fl': .150, 'leg.bl': .200}


def build():
    m = Mon('festivalwing', gait='quad', habit='look', energy=.86, heaviness=1.18, wing_speed=.55, tail_wag=.45,
            attack_style='lunge')
    quad_rig(m, hip=(0, .22, .34), chest=(0, -.20, .41), top=(0, -.31, .86), legs=(.17, -.19, .28, .31))
    t = Path(TAIL)
    bones = t.chain(m, 'tail', .07, 1., 2, parent='body')
    c = Clay(k=.04)
    c.tube([(0, .245, .354), (0, .05, .370), (0, -.17, .372)], r=[.155, .138, .156], ry=[.141, .120, .168],
           bones=['body', 'spine2'], name='trunk')
    c.ell((0, -.225, .385), (.148, .188, .20), bone='spine2', name='chest')
    c.tube([(0, -.245, .43), (0, -.265, .57), (0, -.265, .68), (0, -.30, .745)], r=[.118, .088, .081, .087],
           bones=['spine2', 'spine2', 'head'], name='neck', k=.055)
    c.ell((0, -.315, .798), (.132, .132, .114), bone='head', name='head', k=.03)
    c.ell((0, -.44, .734), (.092, .11, .054), bone='head', name='snout', k=.022)
    c.ell((.074, -.375, .702), (.050, .078, .060), bone='head', both=True, name='cheek', k=.035)      # 腮帮子：嘴一路咧到这儿
    c.ell((0, -.415, .692), (.096, .105, .046), bone='head', name='jaw', k=.055)
    c.ell((.070, -.402, .840), (.056, .036, .021), rot=(0, -14, 28), bone='head', both=True, k=.014, name='brow.L')
    c.ell((.146, -.175, .345), (.082, .12, .135), bone='leg.fl', k=.025, both=True, name='arm.L')
    c.ell((.155, .25, .27), (.092, .132, .145), bone='leg.bl', k=.025, both=True, name='hip.L')
    for bone, y, fy, ky in [('leg.fl', -.20, -.25, -.19), ('leg.bl', .28, .28, .36)]:
        fx = FX[bone]
        leg(c, (fx - .01 if bone == 'leg.fl' else fx - .03, y, .30), (fx, fy, 0), knee=(fx, ky, .145), r=(.070, .050), paw=(.068, .092, .042), bone=bone)
        for i in (-1, 0, 1):                                                   # 三个圆脚趾，没有爪子
            c.ell((fx + i * .043, fy - .098 + .016 * abs(i), .034), (.027, .036, .032), bone=bone, both=True, k=.010, name='toes')
    chest = [c.prim_id(k) for k in ('neck', 'chest', 'trunk')]
    jaw = c.prim_id('jaw')
    # 肚甲上的人字纹
    chev = []
    for z, w in ((.25, .115), (.355, .125), (.465, .105), (.575, .080)):
        chev.append([(-w, -.34, z + .052), (-w * .5, -.40, z + .018), (0, -.42, z - .014), (w * .5, -.40, z + .018),
                     (w, -.34, z + .052)])
    legs = []
    for z in (.115, .165):
        legs.append([(.118, -.30, z + .012), (.165, -.31, z + .004), (.215, -.27, z + .016)])
    toes = []
    for bone, fy in (('leg.fl', -.25), ('leg.bl', .28)):
        for i in (-.5, .5):
            x = FX[bone] + i * .043
            toes.append([(x, fy - .135, .010), (x, fy - .125, .040), (x - i * .006, fy - .085, .072)])
    neckside = [[(.11, y, z - .012), (.11, -.200, z - .002), (.095, -.110, z + .016)] for y, z in ((-.212, .545), (-.240, .600), (-.252, .655))]
    skin = Skin(RED, 
                patch(CREAM, shape='front', c=(0, 0, 0), prim=chest, depth=-.10, edge_col=CSHADE, edge_w=.008,
                      poly=smooth_poly([(0, .165), (.082, .215), (.120, .34), (.110, .46), (.080, .57), (.072, .65),
                                        (.088, .725), (0, .735)], sym=True)),
                patch(CREAM, c=(0, .02, .19), r=(.105, .34, .090), prim=chest),
                patch(CREAM, c=(0, -.43, .675), r=(.135, .175, .048)),
                patch(CREAM, shape='front', c=(0, 0, 0), depth=-.25, poly=smooth_poly(                    # 嘴线底下全是奶黄，一直鼓到腮后面
                    [(0, .716), (.030, .713), (.066, .724), (.106, .750), (.126, .778), (.142, .790), (.162, .772), (.165, .70),
                     (.12, .64), (0, .62)], sym=True)),
                prim_color([jaw], CREAM),
                patch(CREAM, c=(0, -.375, .655), r=(.088, .13, .062)),
                *[patch(GOLD, shape='front', c=(0, 0, 0), depth=-.350, edge_col=INK, edge_w=.005,
                        poly=[(k * x, z) for x, z in BROW]) for k in (1, -1)],
                strokes(CSHADE, chev, w=.0065, depth=.13, both=False, prim=chest),
                strokes(GOLD, legs, w=.013, depth=.09, both=True),
                strokes(DEEP, toes, w=.008, depth=.07, both=True),
                strokes(GOLD, neckside, w=.022, dir=(-1, 0, 0), depth=.09, both=True),
                spots(DEEP, [(.036, -.545, .757, .013)]), shade=.10)
    body = m.add(c.build('body', skin, tris=930, face=False, voxel=.01))
    fold = np.exp(-((body.v[:, 2] - .655) / .045) ** 2) * smoothstep(-.28, -.33, body.v[:, 1])
    side = np.abs(body.v) * (1, 1, 1) - np.array([.105, .330, .880])
    fold = np.maximum(fold, np.exp(-(side ** 2).sum(1) / .045 ** 2))                      # 角根前面那道缝也一样
    body.line = np.clip(1 - 1.6 * fold, 0, 1)                 # 下巴底下那道褶里不描边，免得翻出黑刺
    paws(m, body)
    face(m, body, style='bead', at=(0, -.425, .810), size=(.063, .063), gap=.069, iris='#ffffff', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=RED)
    eyes_paint(m, painter=proud_eye)
    # 得意的大笑：一排白牙从鼻子底下一直咧到脸颊，下面就是奶黄下巴；一颗尖牙压在下唇上
    up = [(-.128, .072), (-.106, .042), (-.066, .016), (-.030, .005), (0, .008), (.030, .005), (.066, .016), (.106, .042),
          (.128, .072)]
    low = [(.112, .024), (.070, -.010), (.030, -.024), (-.030, -.024), (-.070, -.010), (-.112, .024)]
    m.add(face_draw(body, (0, -.56, .711), [
        ('fill', up + low, '#fffaf0'),
        ('line', [(.044, .010), (.058, -.022), (.074, .019)], .0045, INK),
        ('line', [(-.044, .010), (-.058, -.022), (-.074, .019)], .0045, INK),
        ('line', low, .0055, INK, .3), ('line', up, .0085, INK, .2)], n=13, offset=.0052))
    regalia(m, body)
    mane(m)
    tail = m.add(limb(body, [p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=bones, name='tail',
               skin=Skin(RED, tube_belly(CREAM, t, UNDER, width=56, edge=CSHADE, edge_w=.007),
                         tube_bands(GOLD, t, [.24, .36, .47, .58, .69],
                                    [(k, tuple(-np.array(d))) for k, d in UNDER], reach=62, w=.013)),
               tris=205, reach=.05, until=.28))
    fringe(m, t, tail)
    flame = Puff([(-.02, -.03), (.03, -.02), (.080, .030, 1), (.052, .05), (.098, .110, 1), (.050, .105), (.030, .185, 1),
                  (-.004, .115), (-.056, .145, 1), (-.046, .070), (-.090, .058, 1), (-.042, .015)],
                 at=(.490, .352, .322), dir=(-.12, -.05, 1), face=(.35, -.94, 0), thick=.056, rim=.011, size=.90)
    m.add(flame.part('flame', Skin(GOLD, flame.along(GSHADE, .35, -.05),
                                   flame.line('#ffe071', [(.0, .02), (.015, .08), (.025, .14)], .013)),
                     bone=bones[1], tris=100))
    R = wings(m)
    tex_dense(m, {'wing*': 1.7, 'tail': .7, 'horn*': .25, 'mane': .45, 'flame': .5, 'ear*': .4, 'hook*': .4})
    m.opt['tex_size'] = 512
    moves(m, R)
    return m


def slim(cw):
    """动作多，压一压发布体积：关键帧统一落在同一组帧上，几乎不动的通道归零"""
    step = getattr(cw.info.mon, 'slim27', None)
    if not step:
        return
    n = step.get(cw.name, 2)
    last = cw.span + 1
    grid = sorted(set(range(1, last + 1, n)) | {last})
    for bone, d in cw._data.items():
        if bone.startswith('lid.') or bone in ('prop.hit', 'prop.faint') or not d:
            continue
        have = np.array(sorted(d))
        out = {f: dict(d[int(have[np.argmin(np.abs(have - f))])]) for f in grid}
        q = np.array([r['q'] for r in out.values()])
        l = np.array([r['l'] for r in out.values()])
        sc = np.array([r['s'] for r in out.values()])
        for i, r in enumerate(out.values()):
            e = .0004 if i % 2 else -.0004
            if np.abs(q[:, 1:]).max() < .012:
                r['q'] = (1., 0., 0., 0.)
            else:
                v = np.array(r['q']) + (0, e, e, e)
                r['q'] = tuple(v / np.linalg.norm(v))
            r['l'] = (0., 0., 0.) if np.abs(l).max() < .006 else tuple(np.array(r['l']) + e)
            if np.abs(sc - 1).max() < .04:
                r['s'] = (1., 1., 1.)
        d.clear()
        d.update(out)
        # 整条丢掉几类远看分不出来的通道
        if (bone == 'spine2' and cw.name != 'idle') or (bone == 'tail2' and cw.name in
                ('attack', 'cast', 'happy', 'hit', 'walk', 'run', 'tuck')):
            d.clear()
        for r in d.values():
            if bone.startswith('leg.') or (bone.startswith('wing.') and cw.name in ('fly', 'glide')) or bone == 'body':
                r['s'] = (1., 1., 1.)
            if bone.startswith('wing.') and cw.name in ('fly', 'glide'):
                r['l'] = (0., 0., 0.)


def use_slim(m, steps):
    """这一批（mon-27）的怪兽共用：登记一次压帧补丁"""
    from kit import anim as _anim
    if not any(getattr(f, '__name__', '') == 'slim' and f.__module__ == __name__ for f in _anim.PRE_COMMIT):
        _anim.PRE_COMMIT.append(slim)
    m.slim27 = steps


def neck_split(part, lo, hi, low='body', high='head', keep=()):
    """这一批共用：身子和头的分界只留在 lo..hi 这一小段高度里，hi 以上整块跟着头走（脸上的眼睛、嘴才不会被身子的皮盖住）。
    别的骨头（尾巴、腿）分到的那几成不动；keep 里的骨头也照旧"""
    z = part.v[:, 2]
    s = smoothstep(lo, hi, z)
    both = sum(np.asarray(part.w[b], float) for b in (low, high) if b in part.w)
    part.w[low] = (both * (1 - s)).astype(np.float32)
    part.w[high] = (both * s).astype(np.float32)
    for b in list(part.w):
        if b not in (low, high) and b not in keep:
            part.w[b] = np.asarray(part.w[b], np.float32)
    return part


def lift_root(cw, bones, keep=0.):
    """这一批共用：某一帧脚（或尾巴）踩到地面以下，就把整只抬起来那么多（只改 root 的高低，不多加通道）"""
    import bpy
    info = cw.info
    ob = info.mesh_obj
    if ob is None or 'root' not in info.bone_map:
        return
    cache = getattr(info, '_sole27', None)
    if cache is None:
        cache = info._sole27 = {}
        n = len(ob.data.vertices)
        co = np.empty(n * 3); ob.data.vertices.foreach_get('co', co); co = co.reshape(n, 3)
        names = {g.index: g.name for g in ob.vertex_groups}
        for v in ob.data.vertices:
            for g in v.groups:
                if g.weight > .55 and names[g.group] in bones:
                    cache.setdefault(names[g.group], []).append(co[v.index])
        for b in cache:
            cache[b] = np.array(cache[b])
    from mathutils import Quaternion
    root = info.bone_map['root']
    chain = {b: [] for b in cache}
    for b in chain:
        q = info.bone_map[b]
        while q is not None and q.name != 'root':
            chain[b].append(q); q = q.parent
    for f in range(1, cw.span + 2):
        rr = cw._slot('root', f)
        dz = (np.array(root.matrix_local.to_3x3()) @ np.array(rr['l']))[2]
        low = 1e9
        for b, pts in cache.items():
            P = pts
            for q in chain[b]:
                rec = cw._data.get(q.name, {}).get(f)
                if rec is None:
                    continue
                M = np.array(q.matrix_local.to_3x3()); H = np.array(q.head_local)
                L = (P - H) @ M
                L = (L * np.array(rec['s'])) @ np.array(Quaternion(rec['q']).to_matrix()).T + np.array(rec['l'])
                P = L @ M.T + H
            low = min(low, P[:, 2].min() + dz)
        if low < keep:
            v = info.local_vec('root', (0, 0, keep - low))
            rr['l'] = tuple(a + b for a, b in zip(rr['l'], (v.x, v.y, v.z)))


def soften(cw, bone, k):
    """某根骨头这个动作里的转动只留 k 成"""
    for r in cw._data.get(bone, {}).values():
        w, *v = r['q']
        s = -1 if w < 0 else 1
        q = np.array([1 + (s * w - 1) * k] + [s * k * a for a in v])
        r['q'] = tuple(q / np.linalg.norm(q))


def moves(m, R):
    """地上翅膀收在身侧；飞、滑翔把翅膀放平张开；另有收翅、蹲下让人上背、划水"""
    def fix(cw):
        for f in range(1, cw.span + 2):
            for k in 'LR':
                cw.set(f, 'wing.tip' + k, rot=[])
                if cw.name not in ('attack', 'happy', 'faint', 'cast'):
                    cw.set(f, 'wing.' + k, rot=[])
        if cw.name == 'hit':
            soften(cw, 'tail1', .20)                                                  # 尾巴又粗又低，挨打时别甩到地底下
        if cw.name in ('run', 'walk', 'happy', 'hit', 'cast', 'attack'):
            for f in range(1, cw.span + 2):
                cw.set(f, 'body', scale=1.)
        if cw.name in ('walk', 'run', 'attack'):
            lift_root(cw, ('toe.fl', 'toe.fr', 'toe.bl', 'toe.br'), .018)

    def air(flap):
        def fn(turn, u):
            t = 2 * math.pi * u
            a = 30 * math.sin(t) if flap else 1.6 * math.sin(t)
            turn('root', loc=(0, 0, .30 + (.035 if flap else .012) * math.cos(t)))
            turn('spine2', deg(X, 2 * math.sin(t - .4) if flap else 0))
            turn('head', deg(X, 14 - 2 * math.sin(t - .5)))
            turn('tail1', deg(X, -6 + 6 * math.sin(t - 1)))
            turn('tail2', deg(X, 7 * math.sin(t - 2)))
            for s, k in ((1, 'L'), (-1, 'R')):
                r = R if s > 0 else mir(R)
                turn('wing.' + k, r, deg(Y, -s * (a + 9)), )
                w2 = 22 * math.sin(t - .9) if flap else 2.5 * math.sin(t - .9)
                turn('wing.tip' + k, _child(r, Y, -s * w2))
                turn('leg.f' + k.lower(), deg(X, 52), deg(Y, -s * 8))
                turn('leg.b' + k.lower(), deg(X, 30), deg(Y, -s * 9))
        return fn

    # 收翅：翅根往后让一点，腕子在肩前，指骨往后往下顺着身侧铺开，膜贴在肚边、低过背；外节再往里收一把
    al = math.radians(-20)
    down, fwd = (.30, -math.sin(al), -math.cos(al)), (.04, -math.cos(al), math.sin(al))
    fold = aim((.954, .30, 0), (.30, -.954, 0), down, np.cross(down, fwd))

    def tuck(turn, u):
        t = 2 * math.pi * u
        for s, k in ((1, 'L'), (-1, 'R')):
            turn('wing.' + k, fold if s > 0 else mir(fold), deg(Y, s * 1.5 * math.sin(t)), loc=(s * .075, .24, -.01), scale=.82)
            q = ((.30, -.954, 0), math.radians(-19))
            turn('wing.tip' + k, q if s > 0 else mir(q))
        turn('head', deg(X, 2 * math.sin(t)))
        turn('tail1', deg(Z, 4 * math.sin(t)))

    def kneel(turn, u):
        q = min(1., u / .92)
        q = q * q * (3 - 2 * q)
        turn('root', loc=(0, 0, -.141 * (1 - math.cos(math.radians(74 * q))) / (1 - math.cos(math.radians(74)))))
        turn('head', deg(X, 5 * q))
        turn('tail1', deg(X, 17 * q))
        for s, k in ((1, 'l'), (-1, 'r')):
            for leg_, a, b in (('f', -74, 8), ('b', -62, 32)):                # 小腿往前放平，脚掌反着转回来，平平地贴着地
                turn(f'leg.{leg_}{k}', deg(X, a * q), deg(Y, -s * b * q))
                turn(f'toe.{leg_}{k}', deg(Y, s * b * q), deg(X, -a * q))

    def swim(turn, u):
        t = 2 * math.pi * u
        turn('root', loc=(0, 0, .055 + .012 * math.sin(2 * t)))
        turn('head', deg(X, 9 + 1.5 * math.sin(2 * t)))
        turn('tail1', deg(Z, 15 * math.sin(t)), deg(X, -5))
        turn('tail2', deg(Z, 22 * math.sin(t - 1.2)))
        for s, k in ((1, 'l'), (-1, 'r')):
            turn('leg.f' + k, deg(X, 34 * math.sin(t + (0 if s > 0 else math.pi)) + 8), deg(Y, -s * 6))
            turn('leg.b' + k, deg(X, 32 * math.sin(t + (math.pi if s > 0 else 0)) + 14), deg(Y, -s * 6))
        for s, k in ((1, 'L'), (-1, 'R')):
            turn('wing.' + k, deg(Y, s * (10 + 4 * math.sin(2 * t))), deg(X, -8))

    use_slim(m, {'idle': 6, 'glide': 5, 'tuck': 9, 'kneel': 4, 'swim': 4, 'walk': 3, 'run': 2, 'fly': 3, 'attack': 3, 'cast': 4, 'happy': 4, 'hit': 3, 'faint': 4})
    return extra(m, {'fly': (28, True, air(True)), 'glide': (40, True, air(False)), 'tuck': (30, True, tuck),
                     'kneel': (24, False, kneel), 'swim': (32, True, swim)}, fix=fix)


def _child(parent_rot, axis, angle):
    """父骨头转过 parent_rot 以后，想让子骨头绕世界 axis 转 angle 度：换回静止姿势里的轴"""
    from mathutils import Quaternion, Vector
    ax, a = parent_rot
    v = Quaternion(Vector(ax), a).inverted() @ Vector(axis)
    return (tuple(v), float(math.radians(angle)))
