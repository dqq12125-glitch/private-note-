# 冰糖石：灰粉色石块拼成的小石人，奶白的脸和肚皮，几块大平板拼成的石头盔（额前嵌一颗蓝水晶），背上一块石壳、插着一簇短胖的蓝水晶，两只大石拳头
from kit import *
from mons._mon47 import block, boulder, plates, nod, on_drum, seam_part

ROCK, CREAM, INK, IRIS = '#cdb6bc', '#ffead2', '#46222a', '#5a2a2c'
FLANK = '#b0959d'
SEAM = '#5f3f49'                                          # 石板之间的深色接缝（石板底下的芯子就是这个色）
TONE = dict(hi='#e8d8db', lo='#a3838d', up=.42, down=-.05, amt=(.85, .85))
GEM = '#72d2ea'
HC, HR = (0, -.034, .722), (.258, .218, .256)             # 石头盔的鼓面
BC, BR = (0, .122, .468), (.282, .208, .262)              # 背上石壳的鼓面


def gems(m, name, items, bone):
    solids = [prism_pts(p, d, h, r, sides=6, tip=.36, taper=.04, seed=i + 3, jit=.06, bury=.04) for i, (p, d, h, r) in enumerate(items)]
    m.add(flat_part(name, solids, GEM, hi='#e2fbff', lo='#3791b4', up=.45, down=.0, amt=(.85, .85), glow=.14, bone=bone, sharp=10))


def brow_gem(at, d, w, h, t):
    """额头那颗正着放的长六角宝石：上下两个尖角，正面一块平台"""
    R = frame_of(d)
    x = np.array([1., 0, 0])
    n = unit(np.asarray(d, float))
    up = unit(np.array([0, 0, 1.]) - n * n[2])
    ring = [(0, 1), (1, .46), (1, -.46), (0, -1), (-1, -.46), (-1, .46)]
    at = np.asarray(at, float)
    P = [at + x * w * a + up * h * b - n * .03 for a, b in ring]
    P += [at + x * w * a + up * h * b + n * t * .35 for a, b in ring]
    P += [at + x * w * a * .52 + up * h * b * .56 + n * t for a, b in ring]
    return np.array(P)


def side_eye(side=1, size=128, **kw):
    """黑眼珠靠鼻子那边、顶天立地，外侧留一弯眼白（照原画）"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=4)
    s = 1. if side >= 0 else -1.
    eye = cv.sd_ellipse(0, 0, .82, .88)
    cv.fill(eye, '#fffaf2')
    cv.push_clip(eye)
    ix = -s * .20
    cv.fill(cv.sd_ellipse(ix, -.02, .66, .86), INK)
    cv.fill(cv.sd_ellipse(ix, -.50, .42, .26), '#8a4d48', alpha=.9, soft=.05)
    cv.fill(cv.sd_ellipse(ix - .16, .36, .25, .24), '#ffffff')
    cv.fill(cv.sd_ellipse(ix + .30, -.10, .10, .09), '#ffffff', alpha=.9)
    cv.pop_clip()
    cv.stroke(eye, INK, width=.10)
    return cv.render()


def build():
    m = Mon('rockcandy', gait='stomp', heaviness=1.25, energy=.85, plant=True, attack_style='swipe', punch=True, arms_wide=True)
    m.bone('body', None, (0, 0, .20), (0, 0, .50))
    m.bone('head', 'body', (0, -.02, .50), (0, -.04, .88))
    m.bone('arm.L', 'body', (.250, 0, .545), (.410, -.07, .20), both=True)
    m.bone('leg.L', None, (.135, 0, .235), (.155, -.035, 0), both=True)

    # 芯子：头、下巴、身子、背（脸和肚皮是奶白，别处是接缝的深色，外面盖石板）
    c = Clay(k=.035)
    c.bean([(.17, 0, 0, .01), (.215, .17, .150, .005), (.31, .225, .185, 0), (.43, .222, .180, .0), (.52, .175, .150, 0), (.57, 0, 0, 0)],
           bones=['body', 'body'], name='torso', w_blur=.012)
    c.ell((0, .110, .458), (.244, .182, .226), bone='body', k=.03, name='back')
    c.ell((0, -.040, .710), (.224, .188, .215), bone='head', k=.02, name='head')
    c.ell((0, -.082, .600), (.236, .182, .110), bone='head', k=.04, name='jaw')
    face_ids = [c.prim_id('head'), c.prim_id('jaw')]
    torso = [c.prim_id('torso')]
    FACE = [(0, .470), (.13, .480), (.200, .520), (.232, .585), (.224, .700), (.205, .800), (.150, .840), (0, .840)]
    BELLY = [(0, .215), (.095, .225), (.170, .290), (.212, .420), (.205, .500), (.12, .540), (0, .55)]
    skin = Skin(SEAM,
                prim_color(torso, FLANK),                                  # 腰两侧露出来的石皮
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(FACE, sym=True), depth=.02, prim=face_ids),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(BELLY, sym=True), depth=.02, prim=torso),
                patch('#eab9b8', shape='front', c=(0, 0, 0), depth=.02, prim=face_ids,     # 下巴底下一弯粉影子
                      poly=smooth_poly([(0, .47), (.13, .48), (.205, .530, 1), (.13, .528), (0, .522)], sym=True)),
                patch('#eab9b8', shape='front', c=(0, 0, 0), depth=.02, prim=torso,        # 下巴落在胸口的影子
                      poly=smooth_poly([(0, .468), (.11, .472), (.205, .492, 1), (.15, .56), (0, .56)], sym=True)),
                patch('#eab9b8', shape='front', c=(0, 0, 0), depth=.02, prim=torso,        # 肚皮底下的影子
                      poly=smooth_poly([(0, .215), (.095, .225), (.165, .285, 1), (.09, .255), (0, .248)], sym=True)),
                strokes('#7a4a50', [[(0, -.3, .402), (.060, -.28, .398), (.125, -.25, .374), (.170, -.22, .376), (.212, -.18, .398)]],
                        w=.0058, depth=.2, prim=torso))
    body = m.add(c.build('body', skin, tris=1100, face=False))

    # 石头盔：两眼中间垂下来一块梯形，两边眉板在正中碰头，鬓板、腮板，头顶和后脑几块大平板
    D = [(0, -1, .02),
         (.52, -1, .60), (-.52, -1, .60), (1, -.40, .30), (-1, -.40, .30), (1, -.05, -.46), (-1, -.05, -.46),
         (0, -.62, 1.25), (.78, -.10, .92), (-.78, -.10, .92), (0, .42, 1.15),
         (.72, .78, .62), (-.72, .78, .62), (0, 1, .16), (.95, .62, -.12), (-.95, .62, -.12), (.50, .90, -.66), (-.50, .90, -.66)]
    L = {0: [((0, -.2, -1), (0, -.25, .704)), ((0, 0, 1), (0, 0, .794)), ((1, 0, -.42), (.050, -.25, .705)), ((-1, 0, -.42), (-.050, -.25, .705)),
             ((0, -1, .02), (0, -.241, .75))]}                                   # 鼻梁窄、贴脸：斜着看不挡远处那只眼睛
    for s, i, j, k in ((1, 1, 3, 5), (-1, 2, 4, 6)):
        L[i] = [((-s * .10, 0, -1), (s * .10, -.25, .802))]                     # 眉板的下沿：眼睛上面
        L[j] = [((-s * .35, -1, -.70), (s * .212, -.146, .72))]                 # 鬓板的前沿：上面顶到眉板，往下斜着让开眼睛
        L[k] = [((-s * .25, -1, -.05), (s * .226, -.098, .60)), ((0, 0, -1), (0, 0, .512))]
    for i in (13, 14, 15, 16, 17):
        L[i] = [((0, .25, -1), (0, .15, .545))]
    pl = plates(HC, HR, D, depth=.055, gap=.013, jit=.012, seed=5, limits=L, box=2.35, free=(0,))
    block(m, 'helmet', pl, ROCK, TONE, 'head')

    # 额头的蓝水晶
    at, n = on_drum(HC, HR, (0, -1, .64), box=2.35)
    m.add(flat_part('gem', [brow_gem(at, n, .050, .072, .034)], GEM, hi='#d8f8ff', lo='#3a9cc0', up=.62, down=.30, amt=(.9, .85), glow=.2,
                    bone='head', sharp=8))

    # 背上的石壳
    B = [(0, .30, 1), (.72, .22, .80), (-.72, .22, .80), (0, 1, .52), (.60, .98, .30), (-.60, .98, .30), (1, .48, .18), (-1, .48, .18),
         (0, 1, -.26), (.62, .90, -.42), (-.62, .90, -.42), (1, .42, -.42), (-1, .42, -.42), (0, .85, -.95)]
    lim = {}
    for i, d in enumerate(B):
        sg = np.sign(d[0])
        lim[i] = [((0, -1, 0), (0, .010, 0)), ((sg * .45, -1, 0), (sg * .262, .070, 0)), ((0, 0, -1), (0, 0, .225))]
    # 腰两侧各贴一块
    block(m, 'side.L', [boulder((.196, .010, .350), (.062, .105, .108), 21, 11, (0, -10, 0))], ROCK, TONE, 'body', both=True)
    block(m, 'shell', plates(BC, BR, B, depth=.036, gap=.013, jit=.02, seed=3, limits=lim), ROCK, TONE, 'body')

    # 胳膊：肩石、肘石、大前臂、握起来的几根手指
    block(m, 'arm.L', [boulder((.322, .000, .545), (.112, .118, .106), 31, 12, (0, -28, 0)),
                       boulder((.362, -.012, .430), (.074, .078, .074), 32, 9),
                       boulder((.404, -.045, .305), (.122, .126, .142), 33, 15, (0, -14, 8), box=2.5),
                       boulder((.352, -.142, .172), (.044, .056, .056), 34, 9, box=2.8),
                       boulder((.412, -.150, .160), (.046, .058, .060), 35, 9, box=2.8),
                       boulder((.468, -.128, .176), (.040, .054, .054), 36, 9, box=2.8),
                       boulder((.318, -.110, .238), (.040, .054, .052), 37, 9, (0, 30, 0), box=2.8)], ROCK, TONE, 'arm.L', both=True)

    # 腿：大腿、膝盖上一块、方方的靴子、脚尖一块（膝盖和脚尖背后垫一圈深色，当接缝）
    knee = boulder((.150, -.090, .172), (.054, .046, .044), 45, 9, box=3.)
    toe = boulder((.152, -.116, .040), (.066, .056, .046), 43, 10, box=3.2, floor=0.)
    block(m, 'leg.L', [boulder((.135, .000, .212), (.098, .100, .078), 41, 11),
                       boulder((.156, -.016, .078), (.106, .106, .102), 42, 13, box=3.6, floor=0.), knee, toe], ROCK, TONE, 'leg.L', both=True)
    seam_part(m, 'knee.seam.L', [knee], SEAM, 'leg.L', both=True)
    seam_part(m, 'toe.seam.L', [toe], SEAM, 'leg.L', both=True, d=(0, -1, .35), grow=.006, back=.024)

    # 背上的蓝水晶簇（从石壳顶往左肩斜着排下来，短、胖、六棱）
    def q(d, dirn, h, r):
        p, nn = on_drum(BC, BR, d, sink=.03)
        return p, (np.asarray(nn) * .55 + unit(np.asarray(dirn, float)) * .45), h, r
    gems(m, 'quartz', [
        q((.84, .48, .82), (.95, .28, 1), .340, .088), q((.36, .70, .82), (.34, .66, 1), .235, .064),
        q((.98, .54, .44), (1.1, .25, .62), .270, .072), q((.62, .86, .46), (.6, 1, .7), .175, .062),
        q((.96, .70, .02), (1.1, .5, .25), .185, .054), q((-.36, .72, .76), (-.6, .7, 1), .150, .052),
        q((.70, .92, -.20), (.6, 1, .1), .120, .044)], 'body')

    face(m, body, style='bead', at=(0, -.25, .705), size=(.082, .108), gap=.112, iris=IRIS, pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=CREAM)
    eyes_paint(m, side_eye)
    m.add(face_draw(body, (0, -.3, .615), [
        ('oval', (-.036, .022, .0115, .015), INK), ('oval', (.036, .022, .0115, .015), INK),
        ('line', [(-.126, -.010), (-.07, -.042), (0, -.051), (.07, -.042), (.126, -.010)], .0095, INK, .2),
        ('line', [(-.142, -.018), (-.126, -.010), (-.120, .006)], .0075, INK),
        ('line', [(.142, -.018), (.126, -.010), (.120, .006)], .0075, INK)]))

    nod(m, .45)
    return m
