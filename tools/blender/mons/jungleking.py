# 丛林王：绿色的龙狮，一整团深绿大鬃毛（边上一圈浅浅的弯毛尖）、下巴垂一把尖胡子，又短又宽的嘴、正脸上一双细长的凶眼睛、压得低低的眉骨，
# 浅色下巴，一对粗粗的象牙色弯角、金冠上嵌三颗绿色的菱形石，身上深绿虎纹、浅色胸口，四只带黑爪的大脚，粗尾巴往下兜一个大弯再翘起来、尖上一大片叶子。
# 肩上立着一圈叶子，两边从肩到屁股各盖一片叶子披肩，披肩就是一对叶子翅膀（两节骨头，一片一片真的叶子）。
# 能骑着跑、游、飞：两片披肩中间、背脊正中留着一条平平的软叶坐垫
from kit import *
from mons._mon36 import *
from mons._fly43 import Pose
from mons._re36 import Mane, by_height, slashes, zig, LENS, soft_part

G, G_D, MANE, MANE_D, TEAL, TEAL_D, PALE, BELLY = '#4fa871', '#1e583d', '#4a854b', '#2f6743', '#5cb189', '#3f9070', '#d3f1e4', '#d3efe6'
LEAF, LEAF_D, LEAF_L, INK, HORN, GOLD = '#69a64a', '#2f6238', '#86ba56', '#133b2b', '#cbd394', '#f9bb58'
TAIL = [(0, .345, .385), (-.010, .528, .246), (-.055, .722, .186), (-.128, .888, .276), (-.142, .888, .462), (-.116, .842, .600), (-.082, .800, .715)]
WROOT, ELBOW, WTIP = (.0, 0.), (.02, .20), (.03, .50)


def leaf_wings(m, img):
    """叶子翅膀：三排小叶子，后面的压着前面的；收着时从肩一直盖到屁股，像一件披肩。
    上排往上翘、中排往后、下排往下外，每片都稍微侧一点身，张开以后从正面看也有厚度"""
    w = Puff([(-.1, 0), (0, .6), (.2, .2)], at=(.120, -.035, .580), dir=(.08, 1, -.12), face=(.80, -.02, .60), thick=.02, rim=.006)
    m.bone('wing.L', 'spine2', w.at(*WROOT), w.at(*ELBOW), both=True)
    m.bone('wing.tipL', 'wing.L', w.at(*ELBOW), w.at(*WTIP))
    m.bone('wing.tipR', 'wing.R', mirror(w.at(*ELBOW)), mirror(w.at(*WTIP)))
    it, it2 = [], []
    U, N, D = w.M[:, 0], w.M[:, 2], w.M[:, 1]                             # U 朝外朝下、N 朝外、D 朝后
    # 每排：(在翼面里多高, 往上翘几度, 长, 半宽, 垫多高, 尖抬多高, 从哪起)；一片压着后一片，上一排压着下一排，两排错开半片
    rows = [(-.084, -22, .150, .050, .000, .030, .014), (-.026, 1, .154, .051, .012, .042, -.022), (.034, 27, .144, .049, .024, .054, .012)]
    jit = [(0, 1.), (13, .90), (-9, 1.06), (6, .94), (-13, 1.02), (9, .88)]
    for r, (h, ang, ln, hw, l0, dl, y0) in enumerate(rows):
        for k in range(6):
            ja, jl = jit[(k + 2 * r) % 6]; y = y0 + k * .069; g = (1 - .032 * k) * jl; q = math.radians(ang + ja); lift = l0 + .009 * (k % 2)
            at_ = lambda t, up_: w.at(-(h + ln * g * math.sin(q) * t + .012 * math.sin(math.pi * t)), y + ln * g * math.cos(q) * t, lift + up_)
            roll = math.radians(12 * (-1) ** (k + r) - (16 if r == 2 else 0)); up = N * math.cos(roll) + U * math.sin(roll)
            (it if r == 2 else it2).append(dict(p=[at_(0, 0.), at_(.5, dl * .75), at_(1., dl)], w=hw * g, th=.010, up=up, v=(k + 2 * r) % 3))
    for name, items, rings, prof in (('wingsa', it, (0., .34, .70), (.40, 1., .74)), ('wingsb', it2, (0., .34, .72), (.40, 1., .70))):
        part = cards(name, items, img, 3, 'wing.L', prof=prof, rings=rings)
        x, y, _ = w.local(np.abs(part.v) * (1, 0, 0) + part.v * (0, 1, 1))
        f = smoothstep(.12, .30, y); left = part.v[:, 0] > 0
        part.bone = None
        part.w = {b + s: np.where(left == (s == 'L'), q, 0).astype(np.float32) for s in 'LR' for b, q in (('wing.', 1 - f), ('wing.tip', f))}
        m.add(part)
    return w


def dragon_eye(side=1, size=96, aa=4):
    """细长的凶眼睛：上沿斜着往鼻子那边压下去，黄绿眼仁、一条竖瞳孔、一点高光，深色边"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa)
    s = 1. if side >= 0 else -1.
    e = cv.sd_curved_poly([(-s * .90, -.42), (-s * .30, .10), (s * .35, .56), (s * .92, .60), (s * .74, -.02), (s * .25, -.52), (-s * .35, -.66)])
    cv.fill(e, '#e3f08a')
    cv.push_clip(e)
    ir = cv.sd_ellipse(-s * .02, -.02, .50, .66)
    cv.fill_gradient(ir, '#6d9a1c', '#c3dc4a', p0=(0, .5), p1=(0, -.4))
    cv.stroke(ir, '#4a6d14', width=.07)
    cv.fill(cv.sd_ellipse(-s * .02, -.02, .15, .56), '#142a0e')
    cv.fill(cv.sd_circle(-.16, .20, .13), '#ffffff')
    cv.pop_clip()
    cv.stroke(e, INK, width=.13)
    cv.stroke_curve([(-s * .92, -.40), (-s * .30, .14), (s * .35, .60), (s * .95, .62)], INK, w0=.20, w1=.20, taper=.2, samples=30)
    return cv.render()


def spike(a, b, w, h, up=(0, 0, 1)):
    """一根扁扁的尖角的角点：a 根、b 尖"""
    a, b = np.array(a, float), np.array(b, float)
    t = unit(b - a); u = np.array(up, float); u = unit(u - t * (u @ t)); s = np.cross(t, u)
    return np.array([a + s * w, a - s * w, a + u * h, a - u * h, b])


def crown(m, cen, rx, ry, tilt=6.):
    """金冠：一圈七个尖，前面正中那个最高；三颗绿色的菱形石"""
    R = rot_m((tilt, 0, 0)); cen = np.array(cen)

    def at(a, k, z):
        return cen + R @ np.array([rx * k * math.sin(a), -ry * k * math.cos(a), z])
    pk = ((-152, .105), (-98, .090), (-50, .118), (0, .158), (50, .118), (98, .090), (152, .105)); gems, col = [], []
    for i, (a, h) in enumerate(pk):                       # 一圈锯齿：尖、谷、尖、谷……每一列四个点：外下、外上、里上、里下
        b = pk[(i + 1) % 7][0] + (360 if i == 6 else 0)
        col += [(a, h, 1.16), ((a + b) / 2, .046, 1.07)]
        if h > .115:
            k = 1. if h > .15 else .66; r = math.radians(a)
            c = at(r, 1.075 if h > .15 else 1.06, .050 if h > .15 else .036)
            o = R @ np.array([math.sin(r) * rx, -math.cos(r) * ry, 0]); o = unit(o); s_ = unit(np.cross(o, (0, 0, 1))); z = np.cross(s_, o); z = z * np.sign(z[2])
            gems.append(np.array([c + s_ * .024 * k, c - s_ * .024 * k, c + z * .040 * k, c - z * .038 * k, c + o * .014, c - o * .02]))
    V, F, n = [], [], len(col)
    for a, h, fl in col:
        a = math.radians(a); V += [at(a, 1., -.004), at(a, fl, h), at(a, fl - .13, h - .003), at(a, .86, -.004)]
    for i in range(n):
        k = (i + 1) % n
        for p_, q in ((0, 1), (1, 2), (2, 3)):
            A, B_, C_, D = i * 4 + p_, k * 4 + p_, k * 4 + q, i * 4 + q; F += [[A, B_, C_], [A, C_, D]]
    from kit.base import Part
    loc = lambda ctx: (ctx.pos.astype(float) - cen) @ R
    band = lambda ctx, cur: cur + (rgb('#c67f35') - cur) * np.maximum(aa_mask(np.abs(loc(ctx)[:, 2] - .013) - .0035, .002), .75 * aa_mask(loc(ctx)[:, 2] - .008, .002))[:, None]
    side = lambda ctx, cur: cur + (rgb('#eaa548') - cur) * (aa_mask(-np.sin(np.arctan2(loc(ctx)[:, 0] / rx, -loc(ctx)[:, 1] / ry) * 7.2) * .02, .003) * (loc(ctx)[:, 2] > .02) * .55)[:, None]
    m.add(Part('crown', np.array(V), F, Skin('#ffc868', side, band, shade=.35), bone='head', sharp=48.))
    m.add(flat_part('gem', gems, '#2f9d68', hi='#a5efc6', lo='#1d6b4b', bone='head', up=.42, down=.10, size=.04, line=.6)[0])


def build():
    m = Mon('jungleking', gait='quad', energy=.82, heaviness=1.2, ear_soft=.3, tail_wag=.7, wing_speed=.6,
            habit='tail_wag', attack_style='lunge', plant=True, tex_size=512)
    quad_rig(m, hip=(0, .28, .385), chest=(0, -.14, .40), neck=(0, -.21, .55), top=(0, -.29, .95),
             legs=(.145, -.185, .305, .34), tail=[TAIL[0], TAIL[2], TAIL[5]])
    m.bone('tail3', 'tail2', TAIL[5], (-.05, .70, .92))

    # ---- 身子：腰收、胸深、屁股鼓 ----
    c = Clay(k=.045)
    c.tube([(0, .300, .385), (0, .08, .392), (0, -.15, .390)], r=[.146, .128, .165], ry=[.118, .100, .150],
           bones=['body', 'spine2'], name='torso')
    c.ell((0, -.195, .385), (.168, .140, .160), bone='spine2', name='chest')
    c.ell((.105, .305, .345), (.108, .148, .155), bone='leg.bl', both=True, k=.035, name='hip.L')
    c.ell((.118, -.170, .385), (.082, .110, .145), bone='leg.fl', both=True, k=.035, name='sho.L')
    c.tube([(0, -.19, .46), (0, -.26, .64)], r=[.13, .11], bone='neck', name='neck')
    PR = (.080, .096, .050)
    pf = leg(c, (.145, -.185, .35), (.158, -.225, 0), r=(.094, .064), paw=PR, bone='leg.fl', name='leg.fl')
    pb = leg(c, (.135, .300, .33), (.158, .320, 0), r=(.092, .058), paw=PR, bone='leg.bl', name='leg.bl', knee=(.160, .375, .165))
    flat_paws(m, c, (-.225, .320), .158)
    on = lambda o, d: c.surface(o, d)[0]
    marks = []
    for y0, a0, a1, lean, w in ((.055, 38, 84, .025, .017), (.125, 40, 92, .020, .017), (.195, 42, 80, .020, .015)):      # 肋上三道：从叶子底下伸出来
        marks.append(([on((0, y0 + lean * t, .39), (math.sin(math.radians(a0 + (a1 - a0) * t)), 0, math.cos(math.radians(a0 + (a1 - a0) * t)))) for t in np.linspace(0, 1, 5)], w))
    for z0, dz, a0, a1, w in ((.460, .105, 150, 42, .021), (.385, .085, 145, 50, .019), (.235, .050, 150, 48, .015), (.170, .035, 155, 55, .014)):   # 肩和前腿外侧四道，前头尖
        marks.append(([on((.140 if z0 > .3 else .152, -.180 if z0 > .3 else -.205, z0 - dz * t), (math.sin(math.radians(a0 + (a1 - a0) * t)), -math.cos(math.radians(a0 + (a1 - a0) * t)), 0)) for t in np.linspace(0, 1, 6)], w))
    for z0, dz, a0, a1, w in ((.430, .110, 128, 44, .020), (.355, .080, 130, 52, .018), (.285, .055, 135, 60, .014)):       # 大腿外侧三道
        marks.append(([on((.11, .305, z0 - dz * t), (math.sin(math.radians(a0 + (a1 - a0) * t)), -math.cos(math.radians(a0 + (a1 - a0) * t)), 0)) for t in np.linspace(0, 1, 6)], w))
    for z0 in (.165, .115):                                                                                          # 后腿小腿后面两小道
        marks.append(([on((.158, .345, z0 - .030 * t), (math.sin(math.radians(170 - 90 * t)), -math.cos(math.radians(170 - 90 * t)), 0)) for t in np.linspace(0, 1, 5)], .012))
    front = [c.prim_id(n) for n in ('chest', 'neck', 'torso')]
    skin = Skin(G,
                gradient(G_D, axis=(0, 0, -1), lo=-.20, hi=-.03, alpha=.45),
                patch('#94c4c0', shape='ell', c=(0, .05, .262), r=(.108, .30, .062), prim=front),
                patch(BELLY, shape='ell', c=(0, -.33, .39), r=(.140, .13, .17), prim=front),
                slashes(c, G_D, marks, depth=.036),
                strokes('#94c4c0', [[(-.10, -.33, .375), (0, -.36, .315), (.10, -.33, .375)]], w=.007, depth=.06, both=False, prim=front),
                strokes(INK, paw_toes(pf, PR, n=2) + paw_toes(pb, PR, n=2), w=.0055, prim=[c.prim_id(n) for n in
                        ('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')]), shade=.5)
    body = m.add(c.build('body', skin, tris=735, face=False))
    for j, pc, b in (('fl', pf, 'toe.fl'), ('bl', pb, 'leg.bl')):
        cl = []
        for t in (-1, 0, 1):
            x, y = pc[0] + t * .048, pc[1] - .070 + .020 * abs(t)
            cl.append(np.array([(x + i * .017, y, z) for i in (-1, 1) for z in (.010, .046)] + [(x + t * .006, y - .060, .004)]))
        for p in soft_part(f'claw.{j}', cl, '#1c4a38', hi='#4c8068', lo=INK, bone=b, both=True, size=.03, line=.7):
            m.add(p)

    # ---- 头：正脸宽宽的，两只眼睛都在前面；嘴筒又短又方，比眼睛只往前伸一点 ----
    h = Clay(k=.03)
    h.ell((0, -.300, .755), (.150, .120, .112), bone='head', name='head')
    h.box((0, -.345, .745), (.118, .080, .062), round=.055, bone='head', name='brow0')
    h.tube([(0, -.372, .800), (0, -.436, .765), (0, -.505, .722)], r=[.044, .036, .034], bone='head', name='ridge', k=.03)
    h.box((0, -.428, .688), (.106, .096, .044), round=.040, rot=(5, 0, 0), bone='head', name='snout', k=.022)
    h.ell((.050, -.518, .714), (.026, .022, .018), bone='head', both=True, k=.014, name='nose.L')
    h.tube([(.030, -.424, .792), (.082, -.420, .810), (.138, -.372, .838)], r=[.022, .026, .018], bone='head', both=True, k=.014, name='brow.L')
    h.box((0, -.404, .622), (.102, .096, .028), round=.026, rot=(3, 0, 0), bone='head', name='jaw', k=.010)
    h.ell((.112, -.325, .660), (.056, .068, .060), bone='head', both=True, k=.022, name='cheek.L')
    # 浅色下巴下沿一圈软软的毛尖，正中一把小山羊胡
    for n_, a, b_, r in (('jag0.L', (.128, -.330, .640), (.186, -.300, .612), .040), ('jag1.L', (.104, -.390, .618), (.128, -.372, .572), .034),
                         ('jag2.L', (.056, -.448, .610), (.066, -.436, .566), .032)):
        lock(h, [a, tuple((np.array(a) + b_) / 2), b_], r, bone='head', k=.012, name=n_, both=True, tip=.004)
    lock(h, [(0, -.462, .612), (0, -.470, .585), (0, -.448, .545)], .038, bone='head', k=.012, name='goat', tip=.004)
    pale = [h.prim_id(n) for n in ('jaw', 'cheek.L', 'cheek.R', 'jag0.L', 'jag0.R', 'jag1.L', 'jag1.R', 'jag2.L', 'jag2.R', 'goat')]
    side = lambda y, z: (float(h.surface((0, y, z), (1, 0, 0))[0][0]), y, z)
    front = lambda x, z: (x, float(h.surface((x, -.36, z), (0, -1, 0))[0][1]), z)
    lip = [front(0, .642), front(.050, .638), side(-.490, .644), side(-.450, .652), side(-.405, .668), side(-.360, .690), side(-.325, .708)]
    under = [front(.036, .780), front(.080, .790), front(.118, .806)]                                   # 眉骨底下的深色，压着眼睛
    hs = Skin(TEAL, prim_color(pale, PALE), gradient('#8fc0c2', axis=(0, 0, -1), lo=-.605, hi=-.560, alpha=.7),
              patch(TEAL, shape='ell', c=(0, -.33, .775), r=(.22, .22, .080)),
              slashes(h, TEAL_D, [([front(.030, .772), front(.075, .764), front(.128, .776)], .030, (.5, 1., 1., .8, .3))], depth=.06),
              slashes(h, TEAL_D, [([front(.018, .842), front(.032, .812), front(.022, .786)], .006, LENS)], depth=.05),
              strokes(INK, [lip], w=.0065, dir=(1, -1, 0), depth=.022, taper=False),
              strokes(INK, [[front(.050 + .017 * math.cos(a), .706 + .011 * math.sin(a)) for a in np.radians((-20, 30, 80, 130, 175))]], w=.0070, depth=.05),
              shade=.5)
    head = m.add(h.build('head', hs, tris=500, face=False))
    m.parts.insert(0, m.parts.pop())                      # 头排第一：脸上贴片的透明处抄第一个零件的皮色
    face(m, head, style='bead', at=(0, -.44, .764), size=(.082, .062), gap=.077, tilt=0, iris='#c8e04a', pupil='#1c3a12',
         rim=INK, mouth=None, cheek=None, nose=None, brow=None, skin_col=TEAL)
    eyes_paint(m, dragon_eye)
    lift_eyes(m, .004)
    # 脸颊往后的两根青色尖角；上下四颗白牙
    fin = [spike((.128, -.318, .782), (.232, -.300, .806), .030, .026, (0, -1, 0)), spike((.138, -.312, .728), (.236, -.292, .728), .030, .026, (0, -1, 0))]
    for p in soft_part('fin.L', fin, TEAL, hi='#7ccaa2', lo=TEAL_D, bone='head', both=True, size=.04):
        m.add(p)
    fang = [cone_pts((.050, -.510, .646), (.052, -.518, .606), .013, 0, sides=5), cone_pts((.094, -.470, .640), (.096, -.480, .672), .011, 0, sides=5)]
    for p in soft_part('fang.L', fang, '#ffffff', hi='#ffffff', lo='#d9e6dd', bone='head', both=True, size=.02, line=.7):
        m.add(p)
    # 角：象牙色，根粗，往外、往上、尖稍稍往里收
    m.add(tube('horn.L', [(.088, -.275, .820), (.150, -.262, .858), (.192, -.248, .915), (.188, -.238, .965), (.166, -.232, 1.005)],
               [.052, .046, .034, .020, .003], Skin(HORN, gradient('#959d6c', axis=(0, 0, -1), lo=-.92, hi=-.83),
                                                    strokes('#e9edc4', [[(.150, -.32, .88), (.180, -.29, .92), (.182, -.27, .97)]], w=.008, depth=.08)),
               bone='head', segs=6, samples=6), both=True)
    crown(m, (0, -.348, .838), .086, .070)

    # ---- 鬃毛：一整团，从冠后面一直垂到胸口，边上一圈浅浅的弯毛尖 ----
    F = Mane(k=.050)
    F.ball((0, -.215, .690), (.262, .170, .225), name='core')
    F.ball((.115, -.245, .560), (.135, .138, .150), name='jowl', both=True)
    F.ball((0, -.280, .500), (.196, .150, .155), bone='neck', name='bib')
    F.ball((0, -.205, .850), (.165, .125, .080), name='crown')
    HAIR = (.86, 1., .97, .84, .62, .33, 0.)
    kw = dict(prof=HAIR, line=.9)
    # 冠后面：一大撮往一边翻的卷，两边各跟一绺
    F.leaf([(.05, -.25, .885), (.020, -.215, .960), (-.070, -.165, .972), (-.135, -.130, .945)], .066, .040, hug=.25, shade=.30, tone=1, n=6, **kw)
    F.leaf([(-.02, -.20, .890), (.050, -.140, .945), (.115, -.095, .930), (.160, -.070, .945)], .064, .038, hug=.28, shade=.30, tone=1, n=6, **kw)
    F.leaf([(.105, -.24, .865), (.180, -.205, .890), (.240, -.170, .850), (.284, -.145, .846)], .074, .042, both=True, hug=.30, shade=.30, tone=1, n=6, **kw)
    F.leaf([(.165, -.21, .800), (.258, -.180, .772), (.296, -.140, .705), (.332, -.115, .690)], .080, .044, both=True, hug=.30, shade=.32, n=6, **kw)
    F.leaf([(.175, -.21, .690), (.270, -.185, .635), (.296, -.150, .565), (.330, -.120, .553)], .076, .042, both=True, hug=.30, shade=.32, n=6, **kw)
    F.leaf([(.165, -.23, .580), (.238, -.220, .510), (.246, -.195, .448), (.268, -.170, .428)], .070, .040, both=True, hug=.30, shade=.32, n=6, **kw)
    # 胡子：正中一大把最长的尖，两边一绺比一绺短
    F.leaf([(0, -.400, .52), (.004, -.430, .440), (.002, -.415, .375), (-.012, -.385, .325)], .078, .042, hug=.30, shade=.26, low=(1, 0, -.3), n=6, **kw)
    F.leaf([(.072, -.390, .53), (.098, -.405, .455), (.092, -.385, .400), (.080, -.360, .362)], .066, .038, both=True, hug=.30, shade=.28, n=6, **kw)
    F.leaf([(.125, -.340, .55), (.164, -.342, .475), (.166, -.315, .420), (.152, -.285, .388)], .062, .036, both=True, hug=.30, shade=.28, n=6, **kw)
    # 脸边往外撇的两绺，盖住脸和鬃毛的交界
    F.leaf([(.150, -.335, .690), (.205, -.340, .650), (.226, -.318, .605), (.250, -.290, .590)], .050, .028, both=True, hug=.30, shade=.30, line=0., prof=HAIR, n=5)
    # 后面一路往下披，下沿搭在肩头那圈叶子上
    F.leaf([(.01, -.11, .86), (.030, -.040, .800), (.030, -.012, .745), (.056, .008, .722)], .080, .036, hug=.40, shade=.30, n=5, **kw)
    F.leaf([(-.10, -.10, .80), (-.130, -.040, .730), (-.132, -.015, .670), (-.158, .000, .652)], .078, .036, hug=.40, shade=.30, n=5, **kw)
    F.leaf([(.12, -.10, .77), (.152, -.045, .700), (.152, -.020, .640), (.180, -.004, .622)], .078, .036, hug=.40, shade=.30, n=5, **kw)
    F.leaf([(-.01, -.08, .72), (-.012, -.034, .650), (-.010, -.016, .600), (-.028, -.004, .582)], .080, .034, hug=.40, shade=.30, n=5, **kw)
    F.leaf([(.17, -.13, .66), (.215, -.095, .590), (.216, -.070, .535), (.238, -.050, .518)], .070, .036, both=True, hug=.40, shade=.30, n=5, **kw)

    def tones(ctx, cur):
        # 外圈和下沿深一号，锯齿边；下巴底下一片倒三角的影子
        x, y, z = ctx.pos.T.astype(float); a = np.degrees(np.arctan2(np.abs(x), -(y + .235)))
        base = np.interp(a, [0, 25, 50, 75, 100, 130, 180], [.400, .425, .480, .560, .625, .640, .640])
        e = z - base + zig(a, .070, 1 / 24., .5)
        ch = (.530 + .55 * np.abs(x) - z) + zig(np.abs(x), .030, 10.) + np.maximum(y + .38, 0) * 3
        ot = (.052 - np.abs(np.hypot(x / .262, (z - .69) / .225) - 1.02)) * -1 + zig(np.degrees(np.arctan2(x, z - .69)), .05, 1 / 26.) + np.maximum(-(y + .30), 0) * 2   # 脸外面那一圈的暗边
        m_ = np.maximum(np.maximum(aa_mask(e, .004), aa_mask(ch, .004) * (z > .44)), aa_mask(ot, .004) * .8)
        return cur + (rgb(MANE_D) - cur) * m_[:, None]
    hair = [([a, b, c_], .0060, LENS) for a, b, c_ in (((.150, -.40, .560), (.172, -.40, .515), (.164, -.39, .470)), ((.040, -.42, .500), (.052, -.43, .450), (.044, -.42, .410)),
            ((.215, -.29, .740), (.245, -.26, .690), (.256, -.23, .640)), ((.200, -.27, .830), (.232, -.24, .800), (.250, -.21, .760)),
            ((.080, -.05, .790), (.092, -.03, .740), (.088, -.02, .690)), ((.190, -.06, .720), (.210, -.05, .670), (.212, -.04, .620)))]
    for p in F.parts('mane', Skin(MANE, tones, slashes(F.base, '#23553a', hair, depth=.05, soft=.0018), shade=.5), 440, [F.tones([MANE, '#458049'], MANE_D)]):
        m.add(by_height(p, 'neck', 'head', .42, .62))

    # ---- 背上的软叶坐垫：贴在背脊上的几片平叶子（画上去的） ----
    pad = []
    for x0, y0, x1, y1, col in ((0, .04, 0, .20, LEAF), (.012, .03, .070, .13, LEAF_L), (-.012, .03, -.070, .13, LEAF_L), (.012, .12, .072, .22, LEAF_L),
                                (-.012, .12, -.072, .22, LEAF_L), (0, .15, 0, .31, LEAF_L), (.012, .21, .070, .30, LEAF), (-.012, .21, -.070, .30, LEAF)):
        a, b = np.array((x0, y0)), np.array((x1, y1)); d = b - a; n = np.array((-d[1], d[0])) / np.linalg.norm(d)
        pts = [a, a + d * .3 + n * .042, a + d * .65 + n * .036, b, a + d * .65 - n * .036, a + d * .3 - n * .042, a]
        on = lambda p: (float(p[0]), float(p[1]), float(c.surface((float(p[0]), float(p[1]), .39), (0, 0, 1))[0][2]))
        ring, mid = [on(p) for p in pts], [on(p) for p in (a, a + d * .5, b)]
        pad += [strokes(col, [mid], w=.030, dir=(0, 0, 1), depth=.04, both=False),
                strokes(LEAF_D, [ring], w=.0065, dir=(0, 0, 1), depth=.04, both=False, taper=False),
                strokes(LEAF_D, [mid], w=.0045, dir=(0, 0, 1), depth=.04, both=False)]
    body.skin.layers.extend(pad)

    fi = leaf_img(((LEAF, LEAF_L), ('#5f9d46', '#7db351'), ('#74ad4f', '#93c45c')), LEAF_D)
    w = leaf_wings(m, fi)
    # 肩上立起来的一圈叶子：两层，在鬃毛后面、座位前面，把后背撑成一个小山包
    ruff = []
    for x, zt, v in ((0., .775, 0), (.070, .755, 1), (.128, .700, 2)):                # 高的一层，尖朝上
        ruff.append(dict(p=[(x * .80, -.020, zt - .180), (x * 1.10, .022, zt - .090), (x * 1.30, .052, zt)], w=.042, th=.012, up=(x * 2.2, 1, .30), v=v, both=x > 0))
    for x, zt, v in ((.040, .690, 2), (.112, .715, 0), (.172, .650, 1)):             # 矮的一层，往后搭
        ruff.append(dict(p=[(x * .85, .012, zt - .130), (x * 1.10, .058, zt - .060), (x * 1.28, .098, zt)], w=.040, th=.012, up=(x * 2.2, .9, .45), v=v, both=True))
    m.add(cards('ruff', ruff, fi, 3, 'spine2', prof=(.40, 1., .76), rings=(0., .40, .74)))
    # 屁股上、尾巴根上几片小的，一片比一片低
    rump = [dict(p=[(x * .7, y - .070, z + .016), (x, y, z + .026), (x * 1.15, y + .072, z - .004)], w=.044, th=.012, up=(x * 3, .35, 1), v=v, both=x > 0)
            for x, y, z, v in ((.052, .372, .488, 1), (0, .425, .470, 0), (.052, .452, .436, 2))]
    m.add(cards('leafb', rump, fi, 3, 'body', prof=(.34, 1.), rings=(0., .44)))

    # ---- 尾巴：根粗，往下兜一个大弯，再翘起来；上沿一排深色的尖纹，下面浅色；尖上一片大叶子 ----
    P_ = Path([(*p, r) for p, r in zip(TAIL, (.115, .080, .066, .054, .042, .034, .027))], n=90)
    m.add(tube('tail', TAIL, [.115, .080, .066, .054, .042, .034, .027],
               Skin(G, tail_marks(P_, G_D, '#94c4c0')), bones=['tail1', 'tail1', 'tail2', 'tail2'], bone=None, segs=7, samples=12))
    B = np.array(TAIL[-1]); X_, Y_ = np.array((.60, -.80, 0.)), np.array((.80, .60, 0.))       # X_ 叶面里横着的方向（照原画那个角度正好是正面），Y_ 叶面朝哪
    at = lambda x, z, o=0.: tuple(B + X_ * x + Y_ * o + (0, 0, z))
    tl = [dict(p=[at(0, -.09), at(.026, .030), at(.022, .125), at(-.012, .200), at(-.078, .262)], w=.086, th=.026, up=Y_, v=0, both=False),
          dict(p=[at(0, -.09, .012), at(.010, .030, .040), at(-.004, .100, .062), at(-.050, .165, .070)], w=.055, th=.018, up=X_, v=1, both=False),        # 横插的一片：从正前、正后看也有宽度
          dict(p=[at(-.004, -.145), at(-.062, -.085, -.030), at(-.125, -.030, -.050), at(-.110, .055, -.060)], w=.054, th=.018, up=Y_ * .64 - X_ * .77, v=1, both=False),
          dict(p=[at(.004, -.135), at(.070, -.080, .030), at(.118, -.020, .050), at(.104, .050, .060)], w=.052, th=.018, up=Y_ * .64 + X_ * .77 * .9, v=2, both=False),
          dict(p=[at(.004, -.165), at(.050, -.150, .010), at(.100, -.128, .012)], w=.026, th=.012, up=Y_, v=1, both=False),
          dict(p=[at(-.004, -.175), at(-.055, -.140, -.010), at(-.098, -.105, -.012)], w=.026, th=.012, up=Y_, v=0, both=False)]
    m.add(cards('leaft', tl, fi, 3, 'tail3', prof=(.30, .96, .94, .50), rings=(0., .30, .54, .79)))

    thin_decals(m, names=('eye',))
    from mons._hound34 import unfold_best
    unfold_best(m, big=('body', 'head', 'tail'), tries=((72., 14), (80., 14), (88., 14), (80., 24), (64., 24)))   # 接缝少，省下来的点给贴图
    finish(m, {'body': .85, 'head': 1.1, 'mane': .6, 'mane_tips': .5, 'tail': .6, 'horn*': .5, 'crown': .8})

    W = Wing(np.array(w.at(*WROOT)), w.at(*WTIP), np.asarray(w.at(.2, .2)) - w.at(0, .2))
    return moves(m, W)


def tail_marks(P, dark, belly):
    """尾巴的花纹：朝下（外侧）那一面浅，上沿一排深色的尖纹，一直排到叶子根"""
    C = P.C
    T = unit(np.gradient(C, axis=0)); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    side = np.cross(T, (1., 0, 0)); side = unit(side); side *= np.sign((side @ (0, 0, 1.))[:, None] + 1e-9)          # 弯里面那一侧（上、内）
    for i in range(1, len(side)):
        if side[i] @ side[i - 1] < 0: side[i] = -side[i]

    def f(ctx, cur):
        p = ctx.pos.astype(float); i = np.argmin(((p[:, None] - C[None]) ** 2).sum(2), 1)
        q = p - C[i]; u = unit(q); up = np.einsum('ij,ij->i', u, side[i]); s = L[i] + np.einsum('ij,ij->i', q, T[i])
        cur = cur + (rgb(belly) - cur) * (aa_mask(up + .62, .05) * (1 - smoothstep(.50, .62, s)))[:, None]
        for k in range(9):
            c0 = .095 + k * .072; w = (.017 - .0009 * k) * np.clip((up + .30) / 1.0, 0, 1) ** .8
            cur = cur + (rgb(dark) - cur) * (aa_mask(np.abs(s - c0 - .020 * (1 - up)) - w, .0025) * (up > -.30))[:, None]
        return cur
    return f


def moves(m, W):
    """原来的几条动作里翅膀不乱扇；另外做 fly / glide / tuck，再接上 kneel / swim"""
    def air(flap):
        def fn(P, u):
            t = 2 * math.pi * u
            P('root', loc=(0, 0, .26 + (.03 if flap else .012) * math.cos(t)))
            P('tail1', R(X, 14 + (7 if flap else 3) * math.sin(t - 1)))
            P('tail2', R(X, 6 * math.sin(t - 1.7)))
            up = 6 + 34 * math.sin(t) if flap else 12 + 2.5 * math.sin(t)
            bend = -4 + 22 * math.sin(t - .9) if flap else -14 + 2 * math.sin(t - .9)            # 尖往下搭一点
            for s, k in ((1, 'L'), (-1, 'R')):
                P('wing.' + k, W.aim(s, (1, .10, 0), (-.10, 1, 0)), R(X, 17), sweep(s, 5 * math.cos(t) if flap else 0), raise_(s, up),
                  scale=1.45)                                                                      # 翼面往前压一点：从正前面看得见叶子正面
                P('wing.tip' + k, W.bend(s, bend))
                P('leg.f' + k.lower(), R(X, -34), R(Y, -s * 6))
                P('leg.b' + k.lower(), R(X, 48), R(Y, -s * 5))
        return fn

    def tuck(P, u):
        q = ss(u / .85)
        for s, k in ((1, 'L'), (-1, 'R')):
            # 叶子收拢一点、长度也缩一点，别陷进屁股里
            P('wing.' + k, R(Z, s * 1.5 * q), R(X, 2 * q), scale=1 - .07 * q)
            P('wing.tip' + k, R(X, 1.5 * q))

    def quiet(cw):
        if cw.name in ('fly', 'glide', 'tuck'):
            return
        lean_tracks(cw)
        # 省字节：尾尖和胸的那点小转动、身子的压扁不单独记
        if cw.name != 'faint':
            cw._data.pop('tail3', None)
            cw._data.pop('spine2', None)
        if cw.name != 'faint' and 'body' in cw._data:
            for rec in cw._data['body'].values():
                rec['s'] = (1., 1., 1.)
        calm_tail(cw, up=18, yaw=22)
        limit(cw, 'tail3', total=14)
        if cw.name == 'hit' and 'tail1' in cw._data:                          # 挨打时身子往后一坐，兜得低低的尾巴跟着抬一点，不进地
            from mathutils import Quaternion, Vector
            ax = (cw.info._inv3['tail1'] @ Vector(X)).normalized()
            for f, rec in cw._data['tail1'].items():
                rec['q'] = tuple(Quaternion(ax, math.radians(7. * math.sin(math.pi * min(1., max(0., (f - 1) / cw.span)) ** .6))) @ Quaternion(rec['q']))
        # 原来的几条动作里翅膀就收着（省字节，也不会扇到骑手）；出招、放招、高兴时后腿会往外顶，
        # 所以两片叶子翅膀整个掀起来：威风，大腿也不会从叶子里穿出来
        for b in ('wing.tipL', 'wing.tipR', 'wing.L', 'wing.R'):
            cw._data.pop(b, None)
        if cw.name in ('attack', 'cast', 'happy'):
            for f in range(1, cw.span + 2):
                u = (f - 1) / cw.span
                q = ss(u / .30) * (1 - ss((u - .84) / .16))
                for s, k in ((1, 'L'), (-1, 'R')):
                    Pose(cw, f)('wing.' + k, R(X, 17 * q), raise_(s, 20 * q), sweep(s, -8 * q))

    def swim(P, u):
        """游：身子微微头朝下，翅膀半张开像两片桨上下划，前爪一左一右，后腿往后拖着，长尾巴左右摆"""
        t = 2 * math.pi * u
        hip, th = np.array((0, .28, .385)), 6 + 2 * math.sin(2 * t)
        go = lambda p: tuple(pitched(p, hip, th) - np.array(p))
        P('root', loc=(0, 0, .05 + .014 * math.sin(2 * t + .6)))
        P('body', R(X, th))
        P('head', R(X, -6 - 2 * math.sin(2 * t - .5)))
        for s, k in ((1, 'L'), (-1, 'R')):
            P('wing.' + k, sweep(s, -26 + 7 * math.cos(2 * t)), raise_(s, 9 + 15 * math.sin(2 * t)))
            P('leg.f' + k.lower(), R(X, 6 + 34 * math.sin(t + (0 if s > 0 else math.pi))), R(Y, -s * 6), loc=go((.145, -.185, .34)))
            P('leg.b' + k.lower(), R(X, 56 + 10 * math.sin(2 * t + (0 if s > 0 else math.pi))), R(Y, -s * 5), loc=go((.145, .305, .34)))
        P('tail1', R(Z, 11 * math.sin(t)), R(X, -6))
        P('tail2', R(Z, 13 * math.sin(t - .8)))
        P('tail3', R(Z, 14 * math.sin(t - 1.6)))

    ride_clips(m, {'fly': (26, True, steps(26, 6), air(True)), 'glide': (48, True, steps(48, 4), air(False)),
                   'tuck': (14, False, [1, 5, 9, 12, 15], tuck)})
    return ride36(m, swim=swim, fix=quiet)
