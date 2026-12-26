# 云鹰：云朵雏长大了——从额头连着往后卷的黄边冠羽、黄眼罩和额上三点、胸前一道黄 V 领和蓝围兜、长翅膀和一大把黄尖尾羽
from kit import *
from mons.cloudchick import Blade, bill, fan, two_flat, feather_row, oval, bow, hem, seam, flight, SKY, DEEP, CREAM, YEL, INK, TAN, TAN_D, PALE

SHADE, GOLD_D = '#c9d5ec', '#e0a332'
FACE = [(0, .548, 1), (.062, .588), (.136, .622), (.178, .664), (.176, .706), (.110, .702), (.048, .716), (0, .692)]
MASKY = [(.036, .716), (.050, .764), (.096, .796), (.146, .800), (.190, .812, 1), (.180, .776), (.178, .748),
         (.194, .712, 1), (.150, .712), (.104, .692), (.060, .694)]
# 肚皮的上沿是蓝围兜垂下来的五片圆羽边
def belly(dz=0.):
    return [(0, .160), (.070, .172), (.120, .210), (.153, .280), (.165, .360), (.160, .430), (.146, .484, 1), (.134, .452 - dz),
            (.118, .450 - dz), (.107, .474 - dz, 1), (.094, .412 - dz), (.064, .404 - dz), (.050, .438 - dz, 1),
            (.034, .380 - dz), (0, .362 - dz)]


def vee(x, z0, z1, y=-.27):
    """从一侧上方绕到胸口中间的 V 形线"""
    return [[(s * (x - .02), y + .26, z0 + .035), (s * x, y + .13, z0 - .01), (s * x * .72, y + .03, z1 + (z0 - z1) * .55), (s * x * .36, y - .03, z1 + (z0 - z1) * .2),
             (0, y - .05, z1)] for s in (1, -1)]


def plume_skin(f, L, wd, g):
    """冠羽的颜色：黄边一直包到尖，里面是一片蓝；g 是这片羽毛的弯法"""
    return Skin(YEL, f.fill(SKY, g([(-wd * .62, -.08), (-wd * .66, L * .30), (-wd * .06, L * .72, 1), (wd * .72, L * .36),
                                    (wd * 1.6, L * .16, 1), (wd * 1.6, -.08)])),
                f.line(DEEP, g([(-wd * .05, -.02), (-wd * .02, L * .28), (-wd * .06, L * .50)]), .008))


def build():
    m = Mon('cloudhawk', gait='bird', energy=1.0, heaviness=1.05, habit='look', attack_style='lunge',
            level_feet=('walk', 'run'), ear_soft=.7, tail_wag=.7, tex_size=512)
    m.bone('body', None, (0, .02, .19), (0, -.04, .56))
    m.bone('head', 'body', (0, -.05, .58), (0, -.08, .90))
    m.bone('leg.L', None, (.115, .0, .25), (.118, -.02, 0), both=True)
    m.bone('toe.L', 'leg.L', (.118, -.02, 0), (.118, -.14, 0), both=True)
    m.bone('tail1', 'body', (0, .19, .36), (-.08, .40, .57))

    c = Clay(k=.038)
    c.bean([(.158, 0, 0, .03), (.21, .152, .172, .03), (.32, .228, .248, .010), (.43, .250, .264, -.018),
            (.53, .206, .234, -.044), (.62, .160, .180, -.048), (.74, 0, 0, -.05)],
           bones=['body', 'head'], name='torso')
    c.ell((0, -.062, .722), (.196, .192, .180), bone='head', k=.042, name='head')
    c.ell((0, -.105, .655), (.165, .15, .10), bone='head', k=.035, name='chin')
    # 额头往后隆起的一片底羽：几绺冠羽都从这里长出来
    c.tube([(0, -.165, .815), (0, -.085, .853), (0, .030, .855), (0, .115, .800)], r=[.022, .046, .050, .020],
           ry=[.034, .066, .074, .036], bone='head', k=.062, name='tuft')
    c.ell((.150, -.052, .262), (.096, .120, .136), bone='leg.L', both=True, k=.026, crease=.3, name='thigh.L')
    front = [c.prim_id(n) for n in ('torso', 'head', 'chin', 'tuft')]
    thighs = [c.prim_id('thigh.L'), c.prim_id('thigh.R')]
    flames = [[(s * .172, -.18, .432), (s * .130, -.235, .375), (s * .100, -.25, .300), (s * .094, -.24, .245)]
              for s in (1, -1)]
    nape = [[(-.17, .10, .66), (-.09, .15, .575), (0, .18, .525), (.09, .15, .575), (.17, .10, .66)],
            [(-.21, .12, .55), (-.11, .20, .465), (0, .24, .415), (.11, .20, .465), (.21, .12, .55)]]
    skin = Skin(SKY,
                gradient(DEEP, axis=(0, 0, -1), lo=-.36, hi=-.17, alpha=.65),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(FACE, sym=True), prim=front, depth=.02,
                      back_cut=.3),
                *[patch(YEL, shape='front', c=(0, 0, 0), prim=front, depth=.02, back_cut=.05,
                        poly=smooth_poly([(s * q[0], *q[1:]) for q in MASKY])) for s in (1, -1)],
                *[patch(col, shape='front', c=(0, 0, 0), poly=smooth_poly(belly(dz), sym=True), prim=front, depth=.02,
                        back_cut=.2) for col, dz in ((DEEP, 0.), (SHADE, .0065), (CREAM, .022))],
                strokes(YEL, vee(.215, .665, .446), w=.030, prim=front, depth=.16),
                *[patch(YEL, shape='front', c=(0, 0, 0), prim=front, depth=.02, poly=oval(x, z, rx, rz, dg))
                  for x, z, rx, rz, dg in [(0, .838, .013, .029, 0), (.054, .824, .010, .019, -22), (-.054, .824, .010, .019, 22)]],
                strokes(YEL, flames, w=.020, prim=front, depth=.14),
                strokes(YEL, nape, w=.016, dir=(0, 1, 0), prim=front, depth=.14),
                prim_color(thighs, SKY),
                *[patch(PALE, c=(s * .176, -.150, .286), r=(.044, .06, .060), rot=(0, s * 14, 0), prim=thighs, alpha=.55) for s in (1, -1)],
                gradient(DEEP, axis=(0, 0, -1), lo=-.22, hi=-.15, alpha=.8),
                seam(c, ('thigh.L', 'thigh.R'), ('torso',), DEEP, w=.0055, zmax=.36, xmax=.165))
    body = m.add(c.build('body', skin, tris=1500, face=False))
    face(m, body, style='bead', at=(0, -.262, .734), size=(.072, .084), gap=.092,
         pupil=INK, iris='#7ba3c9', rim=INK, mouth=None, cheek=None, skin_col=SKY)
    eyes_paint(m, iris='#5d84ad', pupil=INK, rim=INK, iris_r=.80, look=(-.12, 0), cut=.34, slope=.42, line=.18)
    m.add(bill((0, -.226, .684), dir=(0, -1, -.24), length=.112, w=.052, h=.056, hook=.55, low=.74, low_h=1.0, gape=.22,
               slit=.07))

    # 冠羽：根都埋在额头的底羽里，往后倒、尖往后卷；中间一绺最高，两侧各两绺，最低的两绺贴着头侧朝后
    m.bone('ear.L', 'head', (0, -.08, .86), (0, .04, 1.03))
    for name, at, d, fc, L, wd, bend, thk, a in [
            ('crest0', (0, -.110, .862), (-.10, .62, 1), (-.50, -.86, .3), .325, .066, 12, .060, -.12),
            ('crest1', (0, .010, .862), (0, .95, .62), (-.55, -.45, .7), .255, .056, 10, .056, -.08),
            ('crest2L', (.050, -.072, .842), (.46, .66, .74), (.40, -.86, .3), .315, .064, 10, .056, .11),
            ('crest2R', (-.050, -.072, .842), (-.46, .66, .74), (-.40, -.86, .3), .315, .064, 10, .056, -.11),
            ('crest3L', (.112, -.055, .772), (.40, .84, .40), (1, -.40, .06), .270, .052, -6, .028, .12),
            ('crest3R', (-.112, -.055, .772), (-.40, .84, .40), (-1, -.40, .06), .270, .052, -6, .028, -.12)]:
        g = bow(L, a)                                               # 中段往外鼓、尖往上收：一绺一绺像火苗
        f = Blade(g([(-wd * .80, -.05), (-wd, L * .26), (-wd * .86, L * .60), (-wd * .10, L, 1), (wd * .62, L * .66),
                     (wd * .96, L * .28), (wd * .80, -.05)]), at=at, dir=d, face=fc, thick=thk, rim=.011, bend=bend,
                  thin=(1, .55), ink=(1, .6), grid=.075)
        # 贴着头侧的那一对只有尖和下沿是黄的、中间不画线，从后面看才不会像一只眼睛
        side = Skin(SKY, f.fill(YEL, [(-wd * 3, L * .50, 1), (a * L, L * .72, 1), (wd * 3, L * .50, 1), (wd * 3, L * 1.3, 1),
                                      (-wd * 3, L * 1.3, 1)]))
        m.add(f.part(name, side if 'crest3' in name else plume_skin(f, L, wd, g), bone='ear.L'))

    # 翅膀：肩上三颗黄点，两排圆羽尖，下面四根黄边长飞羽
    wp, wn = surface_at(body, (0, -.035, .510), (1, -.03, 0))
    w = Blade([(-.058, -.050), (.045, -.055), (.118, .03), (.138, .115), (.118, .166), (.074, .172, 1), (.122, .215),
               (.112, .268), (.056, .274, 1), (.098, .320), (.078, .398), (.024, .390, 1), (.052, .455), (.012, .510, 1),
               (-.012, .455, 1), (-.022, .560, 1), (-.074, .47), (-.112, .31), (-.120, .155), (-.105, .04)],
              at=wp + wn * .030, dir=(.29, .60, -.76), face=(.92, -.42, .12), thick=.090, rim=.014, bend=-10, cup=-.035,
              thin=(1, .45), ink=(1, .5), grid=.072)
    row1 = [(.074, .172, 1), (.050, .205), (.016, .196), (.006, .168, 1), (-.016, .200), (-.050, .190), (-.060, .160, 1),
            (-.085, .180), (-.118, .165)]
    row2 = [(.056, .274, 1), (.030, .306), (-.004, .292), (-.012, .262, 1), (-.036, .292), (-.070, .278), (-.078, .246, 1),
            (-.098, .262), (-.118, .250)]
    wskin = Skin(SKY,
                 w.fill(YEL, [(.10, .33), (.052, .362), (.030, .420), (-.010, .400), (-.030, .455), (-.062, .390),
                              (-.090, .300), (-.16, .27), (-.16, .62), (.12, .62), (.16, .36)]),
                 *feather_row(w, DEEP, row1, .0085), *feather_row(w, DEEP, row2, .0085),
                 *[w.line(DEEP, q, .007) for q in ([(.024, .388), (-.002, .345), (-.022, .300)],
                                                   [(-.012, .455), (-.036, .390), (-.052, .310)],
                                                   [(-.050, .490), (-.080, .400), (-.088, .310)])],
                 w.edge(DEEP, .006),
                 *[w.fill(YEL, oval(x, y, .013, .025, 12)) for x, y in [(-.062, .066), (-.008, .086), (.050, .092)]])
    bird_wing(m, w, wskin, wrist=.46, soft=.16)

    TAIL = ((-.46, .74, .82), (-.8, -.6, .42))
    m.add(fan((0, .205, .360), [(-46, .34), (-23, .43), (0, .49), (23, .43), (45, .33)], *TAIL, width=.068, thick=.046,
              bend=10, stagger=.013,
              skin=lambda f, L: Skin(YEL, f.fill(SKY, [(0, L * .86, 1), (.034, L * .66), (.055, L * .46), (.085, L * .36, 1),
                                                       (.085, -.05, 1), (-.085, -.05, 1), (-.085, L * .36, 1),
                                                       (-.055, L * .46), (-.034, L * .66)]),
                                     f.fill(DEEP, [(.004, L * .62, 1), (.016, L * .30), (.020, -.05, 1), (-.004, -.05, 1)],
                                            alpha=.65),
                                     f.edge(GOLD_D, .005, alpha=.7))))
    m.add(hem((.138, -.044), r=(.060, .069), z=(.182, .096), flare=1.22, col=SKY, low=DEEP), both=True)
    m.add(two_flat(bird_foot((.128, -.032, 0), size=.125, r=.023, leg_r=.029, knee=(.128, -.015, .20), toes=3, spread=32,
                             yaw=12, back=True, col=TAN, claw='#6b5139', claw_len=.28, bone='leg.L', toe_bone='toe.L',
                             tris=165, name='foot.L')), both=True)
    tex_dense(m, {'foot*': .5, 'crest*': .85, 'tail*': .8})
    return clip_tweak(m, flight(w, pitch=55, hover=.30, scale=1.27, zc=.46, tail_elev=8, amp=30, sec=27, tail_rest=TAIL))
