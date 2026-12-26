# 田野鼹：栗棕色的小鼹鼠，身子又圆又厚、和脑袋一样粗，贴着地站；大圆耳朵里是珊瑚色，灰白的脸一直连到眉毛上，
# 腮边各一簇珊瑚色的蓬毛、胡须、小圆鼻子，四只带趾头的珊瑚色爪子，短尾巴往上翘着（长大就是尘土鼹）
from kit import *
from kit.paint import _sd_poly2d
import math

FUR, FUR_D, FUR_HI, BIB, BIB_D = '#77554a', '#5b3f38', '#8d6a5d', '#d6c8c5', '#b39c9a'
INK, CORAL, CORAL_D, NOSE = '#45221a', '#fea88a', '#e78369', '#6b463e'
# 脸：下半张是灰白的宽腮帮，眼睛上面两个圆瓣；鼻梁上留一道棕色。下巴边上一圈影子（LIGHT 比 MASK 高一截）
MASK = [(0, .402), (.13, .414), (.240, .466), (.302, .550), (.276, .622), (.257, .700), (.216, .778),
        (.154, .812), (.094, .778), (.057, .705), (.030, .664), (0, .657, 1)]
LIGHT = [(0, .440), (.13, .452), (.236, .498), (.298, .568)] + MASK[4:]
# 胸口到肚皮一整块：深的打底，亮的那块下沿收在肚皮前面
CHEST = [(0, .120), (.12, .140), (.182, .250), (.214, .360), (.222, .450), (.205, .560), (0, .570)]
CHEST_L = [(0, .236), (.088, .250), (.156, .312), (.199, .396), (.212, .462), (.196, .560), (0, .570)]
BELLY_C, BELLY_R = np.array((0, .10, .150)), np.array((.355, .36, .150))


def build():
    m = Mon('fieldmole', gait='quad', energy=.88, idle_sec=2.35, habit='ear_flick', ear_soft=.8, tail_wag=1.06, plant=True)
    quad_rig(m, hip=(0, .33, .42), chest=(0, -.10, .42), neck=(0, -.16, .50), top=(0, -.20, .93),
             legs=(.22, -.13, .40, .29), tail=[(0, .64, .375), (.020, .85, .292), (.082, 1.06, .42)])
    c = Clay(k=.05)
    # 身子：一个厚厚的胖桶，屁股那头最高，往脖子慢慢收
    c.tube([(0, .410, .450), (0, .14, .432), (0, -.115, .422)], r=[.328, .346, .326], ry=[.306, .304, .284],
           bones=['body', 'spine2'], name='torso')
    c.ell((.200, .405, .300), (.150, .186, .194), bone='leg.bl', both=True, k=.04, name='hip.L', crease=.22)
    c.ell((0, -.21, .678), (.318, .264, .256), bone='head', name='head')
    c.ell((0, -.255, .555), (.324, .246, .172), bone='head', name='chin')
    pr = (.088, .104, .054)
    fp, bp = (.240, -.185, 0), (.266, .400, 0)
    leg(c, (.212, -.125, .34), fp, r=(.138, .096), paw=pr, knee=(.232, -.150, .19), bone='leg.fl')
    leg(c, (.216, .400, .30), bp, r=(.130, .090), paw=pr, knee=(.262, .444, .15), bone='leg.bl')
    head_p = [c.prim_id('head'), c.prim_id('chin')]
    trunk = [c.prim_id('torso')]
    paws = [c.prim_id('paw.' + n) for n in ('fl', 'fr', 'bl', 'br')]
    legs_p = [c.prim_id(n) for n in ('leg.fl', 'leg.fr', 'leg.bl', 'leg.br')]
    hips = [c.prim_id('hip.L'), c.prim_id('hip.R')]

    # 每只爪子三道趾缝（四个趾头）：绕着爪尖排开，微微朝外，每道从自己那个方向看过去画，斜看也数得出来
    toes = []
    for sgn in (1, -1):
        for a in (-30, 8, 46):
            sa, ca, ls = math.sin(math.radians(a)), math.cos(math.radians(a)), []
            for px, py, _ in (fp, bp):
                q = []
                for z in (.016, .044, .074):
                    h = math.sqrt(1 - ((z - pr[2] * .95) / pr[2]) ** 2 * .9)
                    q.append((sgn * (px + pr[0] * sa * h), py - pr[1] * .32 - pr[1] * ca * h, z))
                ls.append(q)
            toes.append(strokes(INK, ls, w=.0062, dir=(sgn * sa, -ca, 0), both=False, depth=.05, prim=paws + legs_p))
    # 胸口两边各两小撮珊瑚色毛尖，从灰白和棕毛的交界往外上方挑
    chest_tuft = []
    for s in (1, -1):
        for (x0, z0), (x1, z1) in (((.176, .372), (.246, .428)), ((.170, .344), (.232, .374))):
            chest_tuft.append([np.asarray(c.surface((s * (x0 + (x1 - x0) * u), -.10, z0 + (z1 - z0) * u), (0, -1, 0))[0], float)
                               for u in (0, .5, 1)])
    # 背上、屁股上的几道毛尖（背面不是一块光板）
    ticks = [[(x - .035, y - .03, .7), (x, y, .7), (x + .035, y - .03, .7)]
             for x, y in ((0, .12), (-.10, .23), (.10, .26), (0, .39), (-.09, .49), (.09, .52))]
    # 大腿前沿一道弯弯的软折痕：照着皮走
    crease = []
    for s in (1, -1):
        crease.append([np.asarray(c.surface((0, y, z), (s, 0, 0))[0], float)
                       for y, z in ((.326, .440), (.296, .388), (.266, .326), (.258, .262), (.274, .208))])

    def under(ctx, cur):
        # 胸口和肚皮连成一整块：正面的围兜加上肚皮底下的椭圆，一条边走到底，没有台阶
        P, N = ctx.pos, ctx.nrm
        front = _sd_poly2d(P[:, 0], P[:, 2], smooth_poly(CHEST, sym=True))
        front = np.where((P[:, 1] < -.06) & (N[:, 1] < .15), front, 1.)
        k = np.linalg.norm((P - BELLY_C) / BELLY_R, axis=1)
        belly = (k - 1) * .13
        t = aa_mask(np.minimum(front, belly), .004) * np.isin(ctx.prim, trunk)
        cur = cur * (1 - t[:, None]) + rgb(BIB_D) * t[:, None]
        li = _sd_poly2d(P[:, 0], P[:, 2], smooth_poly(CHEST_L, sym=True))
        t = aa_mask(np.where((P[:, 1] < -.06) & (N[:, 1] < .10), li, 1.), .004) * np.isin(ctx.prim, trunk)
        # 下巴底下压着一道影子
        t = t * smoothstep(-.012, .012, (.425 + .9 * P[:, 0] ** 2) - P[:, 2] - .0)
        return cur * (1 - t[:, None]) + rgb(BIB) * t[:, None]

    skin = Skin(FUR,
                spots(FUR_HI, [(.112, -.337, .858, .02)], both=False),
                gradient(FUR_D, axis=(0, 0, -1), lo=-.40, hi=-.24, prim=trunk),
                gradient(FUR_D, axis=(0, 0, -1), lo=-.27, hi=-.15, prim=legs_p + hips + paws),
                under,
                strokes(FUR_D, crease, w=.011, dir=(1, 0, 0), depth=.05, both=False, soft=.006, prim=trunk + hips),
                patch(BIB_D, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), prim=head_p, back_cut=.05),
                patch(BIB, shape='front', c=(0, 0, 0), poly=smooth_poly(LIGHT, sym=True), prim=head_p, back_cut=.06),
                patch('#8d6d62', shape='front', c=(0, 0, .682), r=(.058, .034), prim=head_p, back_cut=.05),
                strokes(FUR_HI, ticks, w=.010, dir=(0, 0, 1), depth=.35, both=False, prim=trunk),
                patch(CORAL_D, c=(.240, -.205, .03), r=(.14, .16, .118), prim=legs_p + paws),
                patch(CORAL_D, c=(-.240, -.205, .03), r=(.14, .16, .118), prim=legs_p + paws),
                patch(CORAL_D, c=(.266, .370, .025), r=(.14, .16, .112), prim=legs_p + paws + hips),
                patch(CORAL_D, c=(-.266, .370, .025), r=(.14, .16, .112), prim=legs_p + paws + hips),
                patch(CORAL, c=(.240, -.232, .046), r=(.122, .145, .100), prim=legs_p + paws),
                patch(CORAL, c=(-.240, -.232, .046), r=(.122, .145, .100), prim=legs_p + paws),
                patch(CORAL, c=(.266, .347, .040), r=(.122, .145, .094), prim=legs_p + paws + hips),
                patch(CORAL, c=(-.266, .347, .040), r=(.122, .145, .094), prim=legs_p + paws + hips),
                strokes(CORAL, chest_tuft, w=.0165, both=False, depth=.06, prim=trunk + legs_p),
                *toes)
    body = m.add(c.build('body', skin, tris=2230, voxel=.014, face=False))

    # 尾巴：根粗，往后伸一段再翘起来，尖上一截珊瑚色；底下有一小撮岔出来的毛
    tail = [(0, .55, .395), (.008, .745, .314), (.024, .872, .286), (.056, .990, .326), (.086, 1.070, .442)]
    m.add(limb(body, tail, r=[.104, .088, .074, .060, .028], bones=['tail1', 'tail2'], name='tail', tris=250,
               more=lambda cc: cc.cone((.020, .830, .272), (.042, .955, .226), .054, .019, bone='tail1', k=.014),
               skin=Skin(FUR, patch(CORAL, c=(.082, 1.060, .428), r=(.100, .092, .094)))))

    e = Puff([(-.072, -.035), (-.128, .055), (-.11, .148), (-.045, .192), (.04, .192), (.108, .148), (.128, .055),
              (.072, -.035)], at=(.250, -.185, .796), dir=(.70, .04, .74), face=(.10, -1, .02), thick=.082, rim=.026,
             cup=.22, size=.936)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .15), both=True)
    m.add(e.part('ear.L', Skin(FUR, e.fill(CORAL, [(-.075, .022), (-.085, .09), (-.045, .148), (.035, .148),
                                                    (.082, .09), (.066, .022), (0, -.005)], sides='front'),
                               e.fill(CORAL_D, [(-.066, .034), (-.04, .106), (.025, .122), (.055, .08), (.015, .09),
                                                (-.03, .07)], sides='front'),
                               e.edge(FUR_HI, .012)), bone='ear.L', tris=205), both=True)

    # 腮边一簇蓬毛：一整片，贴着腮帮往后长，三个毛尖从腮边探出去一点点
    t = Puff([(-.040, -.055), (-.078, -.018), (-.112, .034), (-.112, .064), (-.082, .070, 1), (-.082, .124), (-.056, .142),
              (-.034, .104, 1), (-.008, .158), (.022, .160), (.034, .112, 1), (.066, .136), (.092, .118), (.082, .066, 1),
              (.110, .062), (.108, .028), (.074, -.020), (.022, -.060)], at=(.284, -.318, .584),
             dir=(.58, .81, -.05), face=(.81, -.57, .08), thick=.056, rim=.014, bend=-6)
    m.add(t.part('tuft.L', Skin(CORAL, t.line(CORAL_D, [(-.034, .106), (-.034, .076), (-.040, .050)], .0055, sides='front'),
                                t.line(CORAL_D, [(.034, .114), (.028, .078), (.016, .050)], .0055, sides='front'),
                                t.line(CORAL_D, [(-.082, .072), (-.068, .056), (-.060, .036)], .005, sides='front'),
                                t.line(CORAL_D, [(.082, .068), (.066, .052), (.052, .034)], .005, sides='front'),
                                gradient(CORAL_D, axis=(0, 0, -1), lo=-.535, hi=-.495)), bone='head', tris=230), both=True)

    face(m, body, style='bead', at=(0, -.44, .694), size=(.080, .106), gap=.154, iris='#7a4a3c', pupil=INK, rim=INK,
         cheek=None, mouth=None, skin_col=BIB, light=(-.25, .3))
    # 小圆鼻头、猫嘴、下巴一点影子
    nose, _ = body._clay.surface((0, -.3, .626), (0, -1, 0))
    n = Clay(k=.012)
    n.ell((0, nose[1] + .004, .626), (.050, .033, .030), bone='head')
    nb = n.build('nose', Skin(NOSE, gradient(INK, axis=(0, 1, 0), lo=nose[1] - .012, hi=nose[1] - .004), patch('#b08a80', c=(-.016, nose[1] - .026, .642), r=(.02, .016, .009))),
                 tris=90, voxel=.005, face=False)
    nb.line = 0                                         # 鼻头小，描边会飘在外面：不描，边上直接画深
    m.add(nb)
    m.add(face_draw(body, (0, -.47, .552), [
        ('line', [(0, .046), (0, .008)], .0085, INK),
        ('line', [(-.088, .020), (-.054, -.008), (-.024, -.012), (0, .010), (.024, -.012), (.054, -.008),
                  (.088, .020)], .010, INK),
        ('oval', (0, -.040, .026, .007), BIB_D)]))
    # 胡须：画在一张贴着腮帮的小贴片上，不会像刺一样翘出去
    for s, nm in ((1, 'whisker.L'), (-1, 'whisker.R')):
        L = [((-.050, .034), (.002, .040), (.049, .034)), ((-.048, .010), (.002, .001), (.048, -.018)),
             ((-.050, -.012), (-.010, -.034), (.026, -.062))]
        m.add(face_draw(body, (s * .176, -.40, .590), [('line', [(s * x, z) for x, z in l], .0072, INK, .9) for l in L],
                        name=nm, direction=(s * .52, -.85, 0), n=9, offset=.0040))
    tex_dense(m, {'ear*': .7, 'tail': .6, 'nose': .8, 'tuft*': .6})

    def dig(cw):
        if cw.name in ('idle', 'walk', 'run'):          # 尾巴左右两边都甩到，第一帧在画里那一侧
            for i in range(cw.span + 1):
                t = 2 * np.pi * i / cw.span
                for k, ph, amp in (('tail1', 0, .30), ('tail2', .6, .24)):
                    cw.set(i + 1, k, rot=[((0, 0, 1), -amp * np.cos(t - ph)), ((1, 0, 0), .05 * np.sin(2 * t - ph))])
        if cw.name in ('walk', 'run', 'attack', 'happy'):
            cw._exact_bones.update(list(cw.info.legs) + ['root'])
        if cw.name == 'attack':
            for i in range(cw.span+1):
                cw.set(i+1, 'head', rot=[((1,0,0), .14*np.sin(np.pi*i/cw.span)**3)])
    return clip_tweak(m, dig)
