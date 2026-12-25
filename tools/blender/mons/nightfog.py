# 夜雾灵：雾团团长大了——同样的圆顶身子和头顶卷云，颜色转成灰蓝，戴紫色火纹面具、白眼睛、露齿坏笑，
# 胸前斜搭两条云围巾，手腕套云环，尾巴卷上去顶着一团云和一缕雾尖
from kit import *
from kit.anim import _ClipWriter
from kit.paint import _sd_poly2d as sd2
from mons._mon_oldb import *

GREY, SHADE, PALE, LINE = '#8d9ca8', '#6b7a8b', '#d8dfe7', '#3a2955'
CLOUD, CLOUD_B, CURL, HEMC = '#e0e8f0', '#a6acc6', '#66628c', '#abb1c6'
PURPLE, DEEP = '#6650ad', '#40307c'
BELLY = [(0, .075), (.11, .09), (.19, .15), (.228, .27), (.222, .37), (.196, .43), (.205, .49), (.206, .545), (.17, .575), (0, .585)]
# 面具（右半边，横着按贴着脸走的长度量）：鼻梁上面两个往外卷的角，外上角一个往里勾的卷，外下角一个往里勾的卷
MASK = [(0, .606), (.017, .632), (.012, .662), (.024, .688), (.053, .694), (.080, .682), (.083, .664), (.068, .666),
        (.053, .656), (.055, .638), (.070, .634), (.092, .652), (.120, .670), (.162, .678), (.196, .672), (.204, .684),
        (.188, .701), (.216, .704), (.240, .686), (.246, .658), (.232, .640), (.216, .630), (.219, .604), (.212, .580),
        (.198, .564), (.212, .552), (.216, .524), (.200, .500), (.172, .491), (.152, .503), (.166, .511), (.170, .526),
        (.156, .536), (.122, .533), (.082, .527), (.042, .533), (.015, .550), (0, .560)]


X0, C26, S26 = .412, .899, .438
# 身侧两道紫火（横坐标 = 从正侧面往前转几度 × 半径）：前头翘、中间鼓、尾巴往背后拖尖
FLAMES = [[(36, .330, 1), (31, .306), (24, .286), (10, .290), (-6, .312), (-24, .350, 1), (-10, .285), (6, .254), (20, .244), (31, .226), (41, .196, 1), (36, .236), (35, .285)],
          [(26, .234), (12, .228), (-2, .240), (-20, .276, 1), (-8, .216), (8, .184), (24, .174), (38, .152), (47, .150, 1), (43, .168), (36, .184), (31, .212)]]
# 头顶卷云：上面三朵、两边各一朵、底下一排刘海（正中偏左那朵最大，带一个大卷），后面一圈
CAP = [(0, -.040, .894, .106), (-.158, -.020, .892, .072), (-.182, -.085, .806, .073), (.128, 0, .890, .072), (.196, .060, .822, .067), (0, -.212, .792, .079), (.115, -.172, .806, .058),
       (.190, -.115, .798, .060), (-.100, -.180, .804, .062), (.212, .020, .776, .054), (.152, .135, .802, .076), (.0, .195, .796, .088), (-.150, .130, .802, .079), (-.232, .030, .804, .067),
       (0, .090, .880, .100), (-.066, -.112, .858, .090), (.070, -.105, .862, .088), (.105, .060, .864, .086), (-.112, .060, .862, .086)]


def view(P):
    """从原画那个角度（往左转 26 度）看过来，这一点落在画上哪里"""
    return (X0 + .98 * (P[:, 0] * C26 + P[:, 1] * S26)).astype(np.float32), (P[:, 2] * .98 + .01).astype(np.float32)


facing = lambda P, n: (n[:, 0] * S26 - n[:, 1] * C26) > .10
fview = lambda P: (P[:, 0].astype(np.float32), P[:, 2].astype(np.float32))
behind = lambda P, n: (n[:, 1] > .25) & (P[:, 1] > .05)


def fierce_eye(side=1, size=128, aa=4):
    """面具上的眼窝：深紫斜眼窝、压得很低的硬眼皮、中间一道竖着的白眼珠（没有眼仁）。side 是哪一边，内眼角在鼻子那边"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa)
    s = 1. if side >= 0 else -1.
    q = lambda pts: [(s * x, y) for x, y in pts]
    pit = cv.sd_curved_poly(q([(-.86, -.10), (-.40, .16), (.20, .50), (.84, .86), (.86, .30), (.66, -.34), (.22, -.76),
                               (-.28, -.76), (-.64, -.46)]))
    cv.fill(pit, DEEP)
    cv.stroke(pit, LINE, width=.10)
    cv.push_clip(cv.sd_halfplane(s * -.12, .24, -s * .52, 1.0))
    slit = cv.sd_ellipse(s * -.12, -.06, .30, .60)
    cv.fill(slit, '#ffffff')
    cv.pop_clip()
    cv.stroke_curve(q([(-.96, -.20), (-.70, -.06), (-.12, .27), (.40, .58), (.92, .90)]), LINE, w0=.15, w1=.15, taper=.3)
    return cv.render()


def tidy(cw):
    """头和身子是一整块：点头的一部分交给身子；手先往外张，最多抬到四十几度，手掌始终在云围巾下面"""
    from mathutils import Quaternion, Vector
    info = cw.info
    one = Quaternion((1, 0, 0, 0))
    for rec in cw._data.get('head', {}).values():
        rec['q'] = tuple(one.slerp(Quaternion(rec['q']), .45))
    if cw.name == 'hit':                            # 挨打往后仰，尾巴上的云团别压进地里
        for b in ('tail1', 'tail2'):
            for rec in cw._data.get(b, {}).values(): rec['q'] = tuple(one.slerp(Quaternion(rec['q']), .3))
        for f in range(1, cw.span + 2): add_turn(cw, 'tail1', f, (1, 0, 0), 14 * math.sin(math.pi * (f - 1) / cw.span))
    for an, s in (('arm.L', 1), ('arm.R', -1)):
        b = info.bone_map[an]
        R = b.matrix_local.to_3x3()
        d0 = (b.tail_local - b.head_local).normalized()
        for f, rec in cw._data.get(an, {}).items():
            d = R @ (Quaternion(rec['q']) @ (R.inverted() @ d0))
            k = float(smoothstep(.05, .9, np.array(d0.angle(d))))
            out = max(s * d.x, .42 + .34 * k)
            t = Vector((s * out, max(d.y, -.62 - .1 * (1 - k)), min(d.z, -.42 - .1 * (1 - k)))).normalized()
            if cw.name == 'faint':
                t = Vector((s * (.42 if s > 0 else .30), .25 * k - .56 * (1 - k), -.73)).normalized()
            w = d0.rotation_difference(t)
            q = Quaternion(R.inverted() @ w.axis, w.angle)
            rec['q'] = (q.w, q.x, q.y, q.z)


def head_skin(body, lo, hi):
    """脸那一段的皮全部跟着头走（眼睛、嘴是跟头的贴片，皮不跟就会被身子埋掉）"""
    t = smoothstep(lo, hi, body.v[:, 2]).astype(F32) * (body.w['body'] + body.w['head'] > .5)
    for b, w in body.w.items():
        body.w[b] = w * (1 - t)
    body.w['head'] = body.w['head'] + t


def flight(cw):
    # 低空飘：往前探身，两手往后张，尾巴像烟一样拖着摆
    if cw.name != 'happy':
        return
    a = _ClipWriter(cw.info, 'fly', 32, loop=True)
    lean = math.radians(18)
    for f in range(1, 34):
        t = (f - 1) * 2 * np.pi / 32
        def turn(b, x=0, y=0, z=0):
            a.set(f, b, rot=[((1, 0, 0), np.radians(x)), ((0, 1, 0), np.radians(y)), ((0, 0, 1), np.radians(z))])
        a.set(f, 'root', loc=(0, .5 * math.sin(lean), .12 + .5 * (1 - math.cos(lean)) + .033 * np.sin(t)))
        turn('root', 18 + 2 * np.cos(t))
        turn('head', -12 - 2 * np.cos(t - .5))
        turn('tail1', -10 + 6 * np.sin(t - .8), 0, 9 * np.sin(t))
        turn('tail2', 8 * np.sin(t - 1.6), 0, 12 * np.sin(t - 1.2))
        for s, k in [(1, 'L'), (-1, 'R')]:
            turn('arm.' + k, 26 + 7 * np.sin(t - .6), -s * (20 + 8 * np.sin(t)), 0)
    a.commit()


def build():
    m = Mon('nightfog', gait='float', hover=.12, tail_wag=.8, energy=.92, habit='look', ear_soft=.6)
    m.bone('body', None, (0, 0, .08), (0, 0, .24))
    m.bone('head', 'body', (0, 0, .24), (0, 0, .86))
    m.bone('arm.L', 'head', (.27, -.05, .40), (.350, -.085, .215), both=True)
    m.bone('tail1', 'body', (0, .18, .19), (.235, .410, .162))
    m.bone('tail2', 'tail1', (.235, .410, .162), (.366, .456, .345))

    c = Clay(k=.045)
    c.bean([(0, 0, 0), (.03, .168, .164), (.11, .242, .240), (.25, .285, .274), (.40, .288, .268),
            (.55, .272, .244), (.68, .232, .21), (.765, .172, .158), (.84, 0, 0)], bones=['body', 'head'], name='body')
    c.sdf(above_wave(z0=.050, amp=.018, n=5, phase=sym_phase(5, 'lobe'), hub=.10), ((-.45, -.45, -.1), (.45, .45, .2)),
          op='int', k=.055, name='hem')
    c.tube([(0, .15, .205), (.105, .310, .142), (.220, .400, .148), (.308, .440, .195), (.354, .456, .272), (.370, .458, .345)],
           r=[.145, .108, .078, .060, .038, .010], bones=['tail1', 'tail2'], k=.075, name='tail')
    torso = c.prim_id('body')
    skin = Skin(GREY,
                gradient(SHADE, GREY, axis=(0, 0, -1), lo=-.34, hi=-.14),
                patch(PALE, shape='front', c=(0, 0, 0), poly=smooth_poly(BELLY, sym=True), depth=.02, prim=torso,
                      edge_col=LINE, edge_w=.0085, soft=.0018),
                patch(PURPLE, shape='front', c=(0, 0, 0), poly=smooth_poly([(.25 * math.sin(x / .25), z) for x, z in MASK], sym=True),
                      depth=.02, prim=torso, edge_col=LINE, edge_w=.0125, soft=.002))
    flames = [smooth_poly([(d * .0052, z, *k) for d, z, *k in q]) for q in FLAMES]

    def band(ctx, col):                             # 最底下一圈淡紫灰，上沿一道干净的波浪，肚皮上也接着
        P = ctx.pos; a = np.arctan2(P[:, 0], -P[:, 1]); top = .112 + .034 * (1 - np.cos(a)) * .5 + .013 * np.cos(5 * a) * smoothstep(.5, 1., np.abs(a))
        return mix(col, HEMC, (aa_mask(P[:, 2] - top, .0025) * (P[:, 2] > -.1))[:, None])

    def fire(ctx, col):
        P = ctx.pos; q = (np.degrees(np.arctan2(-P[:, 1] * 1.13, np.abs(P[:, 0]))) * .0052).astype(np.float32); z = P[:, 2].astype(np.float32); on = ctx.prim == torso
        for g in flames:
            d = sd2(q, z, g); col = mix(col, LINE, (aa_mask(d - .0066, .0018) * on)[:, None]); col = mix(col, PURPLE, (aa_mask(d, .0018) * on)[:, None])
        return col
    skin.layers += [band, fire]
    body = m.add(c.build('body', skin, tris=1250, face=False))
    head_skin(body, .17, .335)
    lit(body, lambda P, N: .55 * smoothstep(.17, .10, P[:, 2]) * smoothstep(.45, -.1, N[:, 2]))

    # 手：连指手套一样的圆手，里侧一个小拇指
    def thumb(c2):
        c2.tube([(.338, -.075, .240), (.303, -.112, .214)], r=[.034, .024], bone='arm.L', k=.014)
    m.add(limb(body, [(.265, -.03, .40), (.332, -.055, .325), (.350, -.088, .212)], r=[.066, .060, .055],
               bone='arm.L', skin=Skin(GREY, gradient(SHADE, GREY, axis=(0, 0, -1), lo=-.27, hi=-.17)), tris=160,
               more=thumb), both=True)

    face(m, body, style='bead', at=(0, -.27, .597), size=(.124, .104), gap=.110, iris='#ffffff', pupil=LINE,
         rim=LINE, mouth=None, cheek=None, skin_col=PURPLE)
    eyes_paint(m, fierce_eye)
    # 嘴比眼睛那一排窄一点，嘴角留在浅色脸里
    S = lambda q: [(x * .86, z * .92 + .002) for x, z in q]
    top = S([(-.140, .030), (-.085, .006), (-.03, -.004), (.035, -.004), (.095, .010), (.142, .036)])
    bot = S([(.142, .036), (.116, -.026), (.060, -.066), (0, -.076), (-.065, -.062), (-.116, -.024), (-.140, .030)])
    m.add(lit(face_draw(body, (0, -.33, .472), [
        ('fill', top + bot[1:-1], '#fdfcff'), ('line', top, .0095, LINE), ('line', bot, .0095, LINE),
        ('line', S([(-.112, -.012), (-.095, -.017), (-.074, -.017)]), .0046, LINE),
        ('line', S([(.112, -.008), (.095, -.014), (.072, -.015)]), .0046, LINE),
        ('line', S([(-.030, -.102), (.0, -.110), (.032, -.102)]), .0085, '#a3abc6'),
        ('line', S([(.122, .046), (.146, .040), (.156, .018)]), .0075, LINE),
        ('line', S([(-.120, .040), (-.144, .034), (-.154, .012)]), .0075, LINE)], n=10, offset=.0028), .25))

    def lock_(c2):                                  # 头顶的底 + 左边（它自己的左手边）甩出去的一绺
        c2.ell((0, -.008, .826), (.226, .212, .088), bone='head', k=.022)
        c2.tube([(.196, .010, .765), (.238, .0, .715), (.274, -.006, .694), (.304, -.010, .704), (.316, -.010, .738)], r=[.055, .050, .038, .021, .006], bone='head', k=.02)
    C = lambda pts, w=.0066: (pts, w)
    m.add(fog('hair', CAP, 'head', 1330, cols=(CLOUD, CLOUD_B), extra=lock_, k=.013, up=.42, eye=(-.04, -.20, 1), core=(0, 0, .795), ink_col=CURL,
              layers=(ink(view, facing, [C([(.398, .772), (.396, .806), (.380, .836), (.350, .848), (.322, .834), (.312, .808), (.328, .790), (.348, .797)], .0072)], CURL),
                      ink(fview, behind, [C([(-.060, .752), (-.064, .790), (-.040, .826), (-.004, .830), (.014, .806), (-.002, .788)])], CURL)),
              folds=[(5, 8, .735, .850, .0058), (5, 6, .745, .790, .0055), (6, 7, .738, .795, .0055), (7, 9, .725, .770, .005), (0, 1, .955, .905, .005), (0, 3, .960, .895, .0058), (3, 4, .895, .850, .005),
                     (10, 11, .735, .785, .005), (11, 12, .735, .785, .005), (12, 13, .745, .790, .005)],
              rim=lambda P: smoothstep(.235, .262, P[:, 0]) * smoothstep(.775, .755, P[:, 2]), hide=lambda P: smoothstep(.02, -.02, np.hypot(P[:, 0], P[:, 1]) - .19) * (P[:, 2] < .77)))
    # 云围巾：肩头一大团，绕到胸前往下斜、越来越小；背后几朵大小不一样，中间厚、往下坠一点。跟着头走，和身子那段皮一起动
    m.add(fog('scarf.L', [(.262, -.074, .500, .070), (.286, .030, .508, .079), (.290, -.034, .440, .066), (.256, -.150, .444, .053), (.230, -.200, .390, .045), (.190, -.238, .357, .046), (.148, -.254, .324, .033), (.212, -.224, .322, .033)],
              'head', 560, cols=(CLOUD, CLOUD_B), k=.011, up=.40, gap=.024, folds=[(0, 3, .405, .470, .0052), (3, 4, .375, .425, .0050), (4, 5, .330, .385, .0048), (1, 2, .40, .455, .0048), (0, 1, .575, .520, .0050)],
              extra=lambda c2: c2.tube([(.280, .06, .490), (.275, -.06, .470), (.236, -.165, .415), (.185, -.220, .355)], r=[.050, .052, .034, .026], bone='head', k=.014), eye=(.10, -.20, 1), ink_col=CURL,
              layers=(ink(view, facing, [C([(.562, .490), (.590, .482), (.618, .492), (.622, .510), (.608, .520), (.598, .510)], .0058), C([(.690, .428), (.684, .458), (.662, .472), (.645, .458), (.652, .444), (.664, .450)], .0054),
                                         C([(.436, .336), (.430, .358), (.444, .376), (.462, .368), (.462, .352), (.450, .350)], .0052)], CURL),)))
    m.add(fog('scarf.R', [(-.286, -.044, .505, .066), (-.300, .044, .510, .070), (-.284, -.098, .440, .054), (-.236, -.186, .395, .044), (-.188, -.236, .362, .046), (-.150, -.254, .328, .033), (-.212, -.224, .326, .032)],
              'head', 460, cols=(CLOUD, CLOUD_B), k=.011, up=.40, gap=.024, folds=[(0, 2, .420, .480, .0050), (2, 3, .375, .430, .0050), (3, 4, .335, .385, .0048)], extra=lambda c2: c2.tube([(-.280, .06, .495), (-.275, -.06, .470), (-.230, -.17, .410), (-.180, -.225, .355)], r=[.048, .046, .032, .025], bone='head', k=.014), eye=(-.10, -.20, 1), ink_col=CURL,
              layers=(ink(lambda P: view(P * (-1, 1, 1)), lambda P, n: facing(P, n * (-1, 1, 1)), [C([(.436, .342), (.428, .362), (.444, .382), (.462, .374), (.462, .358), (.450, .355)], .0054)], CURL),)))
    m.add(fog('back', [(.258, .128, .500, .072), (.156, .216, .472, .092), (.0, .250, .440, .116), (-.146, .220, .474, .086), (-.254, .132, .505, .068)],
              'head', 350, cols=(CLOUD, CLOUD_B), k=.030, up=.36, gap=.070, extra=lambda c2: c2.tube([(.262, .10, .500), (.165, .212, .480), (0, .255, .462), (-.165, .212, .480), (-.262, .10, .500)], r=[.055, .070, .082, .066, .052], bone='head', k=.03), eye=(0, .22, 1), ink_col=CURL,
              layers=(ink(fview, behind, [C([(.060, .388), (.066, .440), (.036, .486), (-.012, .488), (-.034, .456), (-.012, .430), (.010, .446)], .0066)], CURL),)))
    # 手腕的云环：绕着手腕五朵，朝前那朵带卷
    for s, k in ((1, 'L'), (-1, 'R')):
        o = np.array((.341, -.074, .285)); ax = unit(np.array((.20, -.30, -.93))); e1 = unit(np.array((-.2, -1., 0)) - ax * (np.array((-.2, -1., 0)) @ ax)); e2 = np.cross(ax, e1)
        ps = []
        for i, (g, rr) in enumerate([(-18, .050), (62, .042), (134, .044), (206, .045), (285, .040)]):
            q = o + .043 * (math.cos(math.radians(g)) * e1 + math.sin(math.radians(g)) * e2); ps.append((q[0] * s, q[1], q[2], rr))
        ctr = np.array([[ps[0][0] * s, ps[0][1], ps[0][2]]]); cx, cz = [float(v[0]) for v in view(ctr)]
        sp = [(cx + a, cz + b) for a, b in ((-.026, .026), (-.034, .0), (-.018, -.024), (.010, -.022), (.018, -.002), (.004, .008), (-.004, -.002))]
        m.add(fog('cuff.' + k, ps, 'arm.' + k, 200, cols=(CLOUD, CLOUD_B), k=.010, eye=(.1 * s, -.20, 1), ink_col=CURL,
                  layers=(ink(lambda P, s=s: view(P * (s, 1, 1)), lambda P, n, s=s: facing(P, n * (s, 1, 1)), [C(sp, .0056)], CURL),)))
    # 尾巴尖后面顶着的云团和雾尖
    b0 = np.array([.372 - .438 * .056, .458 + .899 * .056]); Rv, Bk = np.array([C26, S26]), np.array([-S26, C26])
    at = lambda a, b, z: (*(b0 + Rv * a + Bk * b), (z - .030) / .98)

    def wisp(c2):
        c2.tube([at(.066, .0, .420), at(.050, .0, .462), at(.024, .0, .498), at(.034, .0, .530), at(.060, .0, .548)], r=[.046, .038, .025, .014, .005], bone='tail2', k=.015)
    m.add(fog('puff', [(*at(.0, .0, .368), .057), (*at(.082, .0, .340), .056), (*at(.040, .0, .272), .052), (*at(.066, .0, .415), .044), (*at(.040, .060, .345), .070)],
              'tail2', 460, cols=(CLOUD, CLOUD_B), k=.012, extra=wisp, eye=(.05, -.20, 1), ink_col=CURL, core=(*(b0 + Rv * .04), .32), rim=lambda P: smoothstep(.43, .46, P[:, 2]),
              layers=(ink(view, facing, [C([(.982, .262), (.976, .286), (.988, .308), (1.010, .306), (1.014, .288), (1.002, .282)], .0056)], CURL),)))
    tex_dense(m, {'body': 1.45, 'hair': .8, 'back': .7, 'arm*': .7, 'puff': .8})
    clip_tweak(m, tidy)
    return clip_tweak(m, flight)
