# 风暴雕：云鹰长大了——灰蓝的大雕，从额头往后掠的黄尖冠羽、扬起的黄眉和窄窄的狠眼睛，胸前黄 V 领和尖尖的围兜，
# 肩上两大团白云、翅膀上贴着黄闪电，长而厚的翅膀，大爪子；肩背宽平，是骑着飞的那一只（云在两肩外侧，背脊正中什么都不长）
from kit import *
from mons.cloudchick import Blade, bill, fan, two_flat, feather_row, oval, bow, hem, seam, flight, press, smooth_normals

GREY, DEEP, CREAM, YEL, GOLD_D = '#8497b4', '#54678a', '#f3f6fd', '#ffd052', '#dc9d30'
INK, TAN, TAN_D, CLAW = '#202d42', '#c9a470', '#94744c', '#52505c'
CLOUD, CLOUD_D, SHADE = '#f7f9ff', '#b4c4e2', '#c6d0e6'
# 眼睛下面到腮帮的一小块白（左右各一片，中间是灰的鼻梁）
FACE = [(.026, .748, 1), (.062, .736), (.098, .742), (.130, .762, 1), (.108, .770), (.134, .796, 1), (.098, .814), (.052, .804)]

BOLT = [(-.020, -.02), (.030, -.02), (.018, .044), (.044, .044), (-.030, .150), (-.008, .078), (-.034, .078)]


def belly(dz=0.):
    """肚皮：上沿是灰围兜垂下来的五个尖"""
    return [(0, .192), (.078, .206), (.134, .250), (.166, .325), (.174, .405), (.160, .512, 1), (.144, .464 - dz, 1), (.126, .478 - dz),
            (.112, .500 - dz, 1), (.088, .430 - dz, 1), (.062, .446 - dz), (.048, .470 - dz, 1), (.022, .412 - dz), (0, .378 - dz, 1)]


def storm_eye(side=1, size=128, iris='#5f78a0', pupil=INK, rim=INK, **_):
    """又窄又狠的眼睛：上眼皮一道粗墨线，从外眼角一路斜着压向喙根；小眼珠、大瞳孔顶在眼皮下面"""
    cv = VectorCanvas(size, size, aa=4)
    s = 1. if side >= 0 else -1.
    P = lambda q: [(s * x, y) for x, y in q]
    lid = [(-.80, -.34), (-.30, .02), (.28, .30), (.82, .52)]
    eye = cv.sd_curved_poly(P(lid + [(.80, .10), (.52, -.34), (.06, -.58), (-.42, -.60), (-.74, -.50)]))
    cv.fill(eye, '#ffffff')
    cv.push_clip(eye)
    ix, iy = s * -.04, -.14
    cv.fill(cv.sd_ellipse(ix, iy, .40, .42), rim)
    cv.fill(cv.sd_ellipse(ix, iy, .30, .32), iris)
    cv.fill(cv.sd_ellipse(ix, iy + .03, .215, .235), pupil)
    cv.fill(cv.sd_ellipse(ix - .12, iy + .14, .10, .09), '#ffffff')
    cv.pop_clip()
    cv.stroke(eye, rim, width=.06)
    cv.stroke_curve(P([(-.92, -.42), (-.30, .06), (.28, .34), (.94, .58)]), rim, w0=.27, w1=.25, taper=.18, samples=30)
    return cv.render()



def cloud(m, name, at, s, bone='body', tris=190):
    """一团云：一圈大小不一的圆球，前后也鼓，从哪边看都是胖的"""
    x, y, z = at
    c = Clay(k=s * .10)
    for dx, dy, dz, r in [(-.02, 0, .24, .44), (-.52, .02, -.04, .33), (.50, .02, -.02, .36), (-.24, -.34, -.08, .33),
                          (.22, .34, -.08, .34), (.26, -.30, -.02, .30), (-.26, .30, .02, .32)]:
        c.ell((x + dx * s, y + dy * s, z + dz * s), (r * s, r * s, r * s * .96), bone=bone)
    p = c.build(name, Skin(CLOUD, gradient(CLOUD_D, axis=(0, 0, -1), lo=-z + .06 * s, hi=-z + .36 * s)),
                tris=tris, voxel=max(.006, s * .055), face=False, sym=False)
    p.bone, p.w = bone, None
    p = two_flat(p, axis=(.55 if x > 0 else -.55, -.83, 0)); p.line = .55     # 横着压平：叠在一起的地方一样高，颜色不会打架
    m.add(p)


def build():
    m = Mon('stormeagle', gait='bird', energy=.86, heaviness=1.28, habit='look', attack_style='wing',
            level_feet=('walk', 'run'), ear_soft=.45, tail_wag=.4, wing_speed=.8, tex_size=512)
    m.bone('body', None, (0, .03, .21), (0, -.03, .58))
    m.bone('head', 'body', (0, -.06, .64), (0, -.10, .92))
    m.bone('leg.L', None, (.132, .0, .28), (.14, -.03, 0), both=True)
    m.bone('toe.L', 'leg.L', (.14, -.03, 0), (.14, -.17, 0), both=True)
    m.bone('tail1', 'body', (0, .18, .33), (-.28, .46, .18))

    c = Clay(k=.040)
    c.bean([(.180, 0, 0, .035), (.235, .156, .178, .035), (.34, .236, .246, .015), (.45, .268, .268, -.004),
            (.55, .248, .250, -.012), (.63, .190, .200, -.035), (.71, .135, .150, -.060), (.83, 0, 0, -.075)],
           bones=['body', 'head'], name='torso')
    c.ell((0, .035, .515), (.215, .190, .150), bone='body', k=.05, name='shoulders')     # 宽而平的肩背：座位
    c.ell((0, -.092, .778), (.160, .166, .145), bone='head', k=.042, name='head')
    c.ell((0, -.125, .712), (.135, .135, .090), bone='head', k=.035, name='chin')
    # 冠羽的底：额头往后一片隆起的灰羽毛，几绺冠羽都从这里长出来
    c.tube([(0, -.195, .848), (0, -.115, .876), (0, -.010, .872), (0, .060, .822)], r=[.020, .042, .044, .020],
           ry=[.032, .066, .070, .034], bone='head', k=.055, name='tuft')
    c.ell((.166, -.054, .294), (.104, .130, .150), bone='leg.L', both=True, k=.028, crease=.3, name='thigh.L')
    front = [c.prim_id(n) for n in ('torso', 'head', 'chin', 'tuft')]
    thighs = [c.prim_id('thigh.L'), c.prim_id('thigh.R')]
    leaf = [(0, .912, 1), (.013, .874), (.046, .888, 1), (.038, .854), (.014, .832), (0, .814, 1)]
    neck = [[(s * .162, -.02, .755), (s * .150, -.12, .715), (s * .128, -.20, .655), (s * .096, -.25, .585)] for s in (1, -1)]
    vee_l = [[(s * .098, -.262, .592), (s * .055, -.275, .535), (0, -.29, .462)] for s in (1, -1)]
    side_v = [[(s * .168, -.18, .632), (s * .160, -.20, .585), (s * .150, -.22, .545)] for s in (1, -1)]
    flames = [[(s * .182, -.20, .440), (s * .138, -.25, .375), (s * .108, -.265, .290)] for s in (1, -1)]
    nape = [[(-.20, .16, .50), (-.10, .24, .43), (0, .26, .39), (.10, .24, .43), (.20, .16, .50)],
            [(-.17, .08, .70), (-.08, .12, .635), (0, .15, .59), (.08, .12, .635), (.17, .08, .70)]]
    thy = [[(s * .118, -.17, .268), (s * .164, -.18, .230), (s * .216, -.15, .262)] for s in (1, -1)]
    P = lambda col, poly, **kw: patch(col, shape='front', c=(0, 0, 0), poly=poly, prim=front, depth=.02, **kw)
    skin = Skin(GREY,
                gradient(DEEP, axis=(0, 0, -1), lo=-.34, hi=-.19, alpha=.65),
                *[P(col, smooth_poly(belly(dz), sym=True), back_cut=.2) for col, dz in ((INK, 0.), (SHADE, .006), (CREAM, .024))],
                *[P(CREAM, smooth_poly([(s * p[0], *p[1:]) for p in FACE]), back_cut=.4) for s in (1, -1)],
                P(DEEP, smooth_poly([(0, .628), (.052, .668), (.086, .700, 1), (.062, .640), (0, .590, 1)], sym=True),
                  alpha=.9, back_cut=.2),
                P(YEL, smooth_poly(leaf, sym=True), back_cut=.4),
                strokes(YEL, neck, w=.017, prim=front, depth=.14),
                strokes(YEL, vee_l, w=.026, prim=front, depth=.16),
                strokes(YEL, side_v, w=.012, prim=front, depth=.15),
                *[P(YEL, oval(s * x, z, .0095, .0135, s * -14), back_cut=.1) for s in (1, -1) for x, z in ((.108, .716), (.086, .682))],
                strokes(YEL, flames, w=.021, prim=front, depth=.15),
                strokes(YEL, nape, w=.018, dir=(0, 1, 0), prim=front, depth=.14),
                prim_color(thighs, DEEP, alpha=.55),
                gradient(DEEP, axis=(0, 0, -1), lo=-.26, hi=-.18, alpha=.8),
                strokes(YEL, thy, w=.016, prim=thighs, depth=.10),
                spots(YEL, [(.142, -.176, .316, .016), (.192, -.160, .324, .015)]),
                seam(c, ('thigh.L', 'thigh.R'), ('torso',), INK, w=.0045, zmax=.39, xmax=.18))
    b = c.build('body', skin, tris=960, face=False)
    low = (np.abs(b.v[:, 0]) < .10) & (b.v[:, 1] < -.03) & (b.v[:, 2] < .30)       # 两腿中间那一小块法线算歪了会发亮，按网格重算
    if b.n is not None:
        b.n = np.array(b.n); b.n[low] = smooth_normals(b.v, np.array([(f[0], f[i], f[i + 1]) for f in b.f for i in range(1, len(f) - 1)]),
                                                             np.arange(len(b.v)))[low]
    body = m.add(b)
    face(m, body, style='bead', at=(0, -.247, .783), size=(.080, .069), gap=.070,
         pupil=INK, iris='#8ea6c8', rim=INK, mouth=None, cheek=None, skin_col=GREY)
    eyes_paint(m, painter=storm_eye)
    for p in m.parts:
        if p.name in ('eye.L', 'eye.R'):
            press(p, body)
    m.add(bill((0, -.226, .738), dir=(0, -1, -.24), length=.124, w=.050, h=.062, hook=.62, low=.72, low_h=.95, gape=.20,
               col=TAN, low_col=TAN_D, ink=INK, slit=.07))

    # 扬起的黄眉毛：薄薄一片贴着额头，下沿压住眼皮，外端一个尖往上挑、中间再分一个小尖
    for s, side in [(1, 'L'), (-1, 'R')]:
        q, qn = surface_at(body, (s * .012, -.20, .784), (0, -1, 0))
        b = Blade([(.018, -.004), (.017, .050), (.014, .100), (.022, .176, 1), (-.012, .118), (-.019, .098, 1), (-.022, .078),
                   (-.034, .072, 1), (-.026, .034), (-.016, -.004)] if s > 0 else
                  [(-.018, -.004), (-.017, .050), (-.014, .100), (-.022, .176, 1), (.012, .118), (.019, .098, 1), (.022, .078),
                   (.034, .072, 1), (.026, .034), (.016, -.004)],
                  at=q + qn * .010, dir=(s * .84, .22, .44), face=(s * .30, -1, .12), thick=.034, rim=.007, bend=-44,
                  thin=(1, .5), ink=(.7, .5), grid=.05)
        m.add(b.part('brow.' + side, Skin(YEL, b.edge(GOLD_D, .004)), bone='head'))

    # 冠羽：额头正中一绺立着，两侧各两绺往外往后弯，头顶后面一短绺；最低的两绺顺着脖子朝后躺
    m.bone('ear.L', 'head', (0, -.08, .87), (0, .0, 1.03))
    for name, at, d, fc, L, wd, bend, thk, a in [
            ('crest0', (0, -.140, .868), (-.06, .46, 1), (-.45, -.89, .2), .300, .066, 10, .058, -.10),
            ('crest1', (0, -.030, .872), (0, 1, .34), (-.4, -.35, .85), .165, .056, -14, .046, 0),
            ('crest2L', (.058, -.105, .850), (.46, .60, .76), (.40, -.88, .25), .290, .062, 10, .054, .11),
            ('crest2R', (-.058, -.105, .850), (-.46, .60, .76), (-.40, -.88, .25), .290, .062, 10, .054, -.11),
            ('crest3L', (.102, -.060, .806), (.48, .82, .34), (.90, -.42, .16), .255, .054, -6, .030, .12),
            ('crest3R', (-.102, -.060, .806), (-.48, .82, .34), (-.90, -.42, .16), .255, .054, -6, .030, -.12),
            ('crest4L', (.098, -.030, .735), (.26, .95, -.06), (1, -.26, .12), .180, .048, -8, .038, 0),
            ('crest4R', (-.098, -.030, .735), (-.26, .95, -.06), (-1, -.26, .12), .180, .048, -8, .038, 0)]:
        g = bow(L, a)                                               # 中段往外鼓、尖往上收
        f = Blade(g([(-wd * .80, -.05), (-wd, L * .24), (-wd * .74, L * .60), (-wd * .10, L, 1), (wd * .56, L * .62),
                     (wd * .96, L * .24), (wd * .80, -.05)]), at=at, dir=d, face=fc, thick=thk, rim=.010, bend=bend,
                  thin=(1, .55), ink=(1, .6), grid=.078)
        m.add(f.part(name, Skin(GREY,
                                f.fill(YEL, g([(-wd * 3, L * .34, 1), (-wd * .52, L * .56, 1), (-wd * .34, L * .46, 1), (0, L * .74, 1),
                                               (wd * .30, L * .50, 1), (wd * 3, L * .36, 1), (wd * 3, L * 1.3, 1), (-wd * 3, L * 1.3, 1)])),
                                f.line(DEEP, g([(0, -.02), (0, L * .40)]), .008)), bone='ear.L'))

    # 翅膀：肩上贴着云下面伸出来的闪电和两颗黄点，三排圆羽尖，下面五根黄边长飞羽
    wp, wn = surface_at(body, (0, -.01, .535), (1, -.03, 0))
    w = Blade([(-.065, -.055), (.050, -.062), (.138, .03), (.162, .125), (.140, .178), (.092, .186, 1), (.150, .232),
               (.142, .286), (.082, .292, 1), (.128, .340), (.108, .420), (.052, .414, 1), (.084, .485), (.042, .550, 1),
               (.018, .490, 1), (.010, .610, 1), (-.026, .530, 1), (-.052, .605, 1), (-.106, .47), (-.138, .30), (-.140, .15),
               (-.118, .03)],
              at=wp + wn * .034, dir=(.28, .61, -.75), face=(.92, -.42, .12), thick=.094, rim=.015, bend=-8, cup=-.035,
              thin=(1, .42), ink=(1, .5), grid=.078)
    row1 = [(.092, .186, 1), (.070, .224), (.030, .216), (.018, .182, 1), (-.004, .220), (-.044, .210), (-.054, .176, 1),
            (-.076, .206), (-.108, .194), (-.14, .165)]
    row2 = [(.082, .292, 1), (.056, .336), (.014, .326), (.004, .288, 1), (-.020, .330), (-.060, .316), (-.070, .278, 1),
            (-.094, .310), (-.14, .285)]
    row3 = [(.052, .414, 1), (.034, .436), (.004, .420), (-.004, .388, 1), (-.026, .416), (-.056, .398), (-.066, .368, 1),
            (-.090, .392), (-.13, .375)]
    wskin = Skin(GREY,
                 w.fill(DEEP, [(.082, .292, 1), (.056, .336), (.014, .326), (.004, .288, 1), (-.020, .330), (-.060, .316),
                               (-.070, .278, 1), (-.094, .310), (-.17, .285, 1), (-.17, .68, 1), (.17, .68, 1), (.17, .28, 1)],
                        alpha=.55),
                 # 每根长飞羽的尖和一条边是黄的
                 *[w.fill(YEL, q) for q in ([(.13, .345, 1), (.080, .440), (.052, .414, 1), (.040, .440), (.052, .560, 1), (.16, .50, 1)],
                                            [(.050, .478), (.018, .490, 1), (.004, .500), (.002, .640, 1), (.050, .600, 1)],
                                            [(.010, .555), (-.012, .528), (-.022, .56), (.000, .640, 1), (.03, .62, 1)],
                                            [(-.030, .535), (-.050, .545), (-.080, .475), (-.120, .400, 1), (-.14, .56, 1), (-.05, .66, 1),
                                             (-.024, .58, 1)])],
                 *feather_row(w, INK, row1, .0070), *feather_row(w, INK, row2, .0070), *feather_row(w, INK, row3, .0065),
                 *[w.line(INK, q, .0065) for q in ([(.018, .490), (.004, .450), (-.006, .410)],
                                                   [(-.026, .530), (-.040, .470), (-.044, .420)],
                                                   [(-.070, .560), (-.088, .480), (-.090, .410)])],
                 w.edge(DEEP, .007),
                 *[w.fill(YEL, oval(x, y, .014, .021, 10)) for x, y in [(.092, .120), (.046, .150)]],
                 # 闪电在翅膀上也画一份：飞起来翅膀翻过去，从上面往下看也有
                 w.fill(YEL, [(-.030 + x * 1.05, .020 + y * 1.05, 1) for x, y in BOLT]))
    bird_wing(m, w, wskin, wrist=.45, soft=.16)
    # 闪电：一片贴在翅膀外面，跟着翅膀走；上半截藏在云里
    for s in (1, -1):
        o = np.array(w.at(-.030, .020, .050)) * (s, 1, 1)
        f = Blade([(s * x, y, 1) for x, y in BOLT],
                  at=o, dir=np.array(w.M[:, 1]) * (s, 1, 1), face=np.array(w.M[:, 2]) * (s, 1, 1), thick=.030, rim=.007,
                  ink=(.6, .6), grid=.06, size=1.05)
        m.add(f.part('bolt.' + 'LR'[s < 0], Skin(YEL, f.edge(GOLD_D, .005)), bone='wing.' + 'LR'[s < 0]))

    TAIL = ((-.92, .92, -.50), (-.36, .22, 1))      # 站着时尾巴甩向一边，从正面斜着看也露得出来
    m.add(fan((-.02, .205, .335), [(-30, .39), (-15, .46), (0, .50), (15, .46), (30, .39)], *TAIL, width=.062, thick=.046, bend=8,
              stagger=.013, tip=1,
              skin=lambda f, L: Skin(GREY, f.half_tint(DEEP, [(0, 0), (0, L)], alpha=.45),
                                     f.fill(YEL, [(-.2, L * .50, 1), (-.030, L * .60), (0, L * .80, 1), (.030, L * .60),
                                                  (.2, L * .50, 1), (.2, L * 1.3, 1), (-.2, L * 1.3, 1)]),
                                     f.line(INK, [(0, .03), (0, L * .70)], .006))))
    scl = strokes(TAN_D, [[(.11, -.08, z), (.17, -.08, z)] for z in (.055, .085, .115)], w=.005, dir=(0, -1, 0), depth=.07)
    m.add(hem((.156, -.048), r=(.066, .077), z=(.202, .104), flare=1.2, notch=.030, col=mix(rgb(GREY), rgb(DEEP), .5), low=DEEP), both=True)
    m.add(two_flat(bird_foot((.150, -.044, 0), size=.150, r=.031, leg_r=.040, knee=(.148, -.018, .22), toes=3, spread=32,
                             yaw=12, back=True, claw=CLAW, claw_len=.34, skin=Skin(TAN, scl), bone='leg.L', toe_bone='toe.L',
                             tris=160, name='foot.L')), both=True)

    # 两肩外侧各一大团云、右翅膀上一小团、尾巴上一团（都让开背脊正中）
    cloud(m, 'cloud0', (.238, -.085, .668), .120)
    cloud(m, 'cloud1', (-.238, -.085, .668), .124)
    cloud(m, 'cloud2', np.array(w.at(-.075, .120, .060)) * (-1, 1, 1), .066, bone='wing.R', tris=100)
    cloud(m, 'cloud3', (-.392, .350, .272), .105, bone='tail1', tris=130)
    tex_dense(m, {'foot*': .5, 'crest*': .7, 'tail*': .7, 'cloud*': .45, 'bolt*': .5, 'brow*': .7, 'wing*': .9})
    return clip_tweak(m, flight(w, pitch=72, hover=.34, scale=1.34, zc=.47, tail_elev=-4, amp=27, leg=14,
                                sweep=.08, head_k=.86, sec=30, tail_rest=TAIL, rise=.028))
