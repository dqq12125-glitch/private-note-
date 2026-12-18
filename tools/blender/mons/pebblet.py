# 小石子：灰色的圆石头小团子，奶白的脸和肚皮，两只圆耳朵，身上撒着浅蓝的小石斑（宝石岩一家的第一阶）
from kit import *

GREY, CREAM, SHADE, CYAN, INK = '#a6a5ab', '#eceaf0', '#c6c4cf', '#6fdcef', '#2f4555'
EAR_IN, NOSE, IRIS = '#e4e2ea', '#33475a', '#3f97a3'

# 正面奶白（一半，从下往上）：肚皮 → 下巴收一下 → 腮帮子鼓出去 → 眼睛上面一道白 → 中间灰色往下伸到鼻子
MASK = [(0, .070), (.14, .085), (.212, .16), (.236, .28), (.226, .40), (.192, .50), (.150, .556, 1),
        (.206, .585), (.244, .630), (.258, .690), (.246, .738), (.215, .775), (.175, .796), (.135, .792), (.102, .772),
        (.080, .740), (.062, .702), (.040, .677), (0, .668)]


def front_white(p, n):
    """脸和肚皮上不撒石斑"""
    return not (n[1] < -.35 and p[2] < .83 and abs(p[0]) < .25) and p[2] > .12


def build():
    m = Mon('pebblet', gait='biped', ear_soft=.6, energy=1.05, heaviness=1.15, plant=True)
    m.bone('body', None, (0, 0, .12), (0, 0, .55))
    m.bone('head', 'body', (0, 0, .55), (0, 0, .95))
    m.bone('arm.L', 'body', (.255, -.03, .50), (.310, -.085, .29), both=True)
    m.bone('leg.L', None, (.150, -.01, .18), (.155, -.04, 0), both=True)
    m.bone('tail1', 'body', (0, .24, .17), (0, .33, .13))

    # 身体：下面胖、头和身子连成一块，腮帮子往两边鼓
    c = Clay(k=.045)
    c.bean([(.045, 0, 0), (.27, .306, .280, -.006), (.32, .306, .280, -.006), (.555, .264, .248, 0), (.70, .272, .252, -.004),
            (.735, .272, .252, -.004), (.95, 0, 0)], bones=['body', 'head'], name='torso', w_blur=.014)   # 身子的权重别伸到脚上（脚会打滑）
    c.ell((0, -.050, .672), (.300, .250, .122), bone='head', k=.05, name='muzzle')
    c.ell((.205, -.11, .655), (.092, .090, .074), bone='head', k=.04, both=True, name='cheek.L')
    c.ell((0, -.075, .255), (.235, .215, .190), bone='body', k=.06, name='belly', w_blur=.014)               # 肚子下半往前鼓，侧面是梨形
    c.ell((.150, -.020, .120), (.092, .100, .080), bone='leg.L', k=.035, crease=.3, both=True, name='leg.L')
    c.ell((.153, -.042, .046), (.094, .118, .048), bone='leg.L', k=.02, both=True, name='foot.L')
    c.ell((0, .268, .150), (.072, .066, .064), bone='tail1', k=.03, crease=.2, name='tail')
    front = [c.prim_id('torso'), c.prim_id('muzzle'), c.prim_id('cheek.L'), c.prim_id('cheek.R'), c.prim_id('belly')]
    feet = [c.prim_id('foot.L'), c.prim_id('foot.R')]
    # 石斑一堆一堆的（原画：头顶一堆、+X 那侧身上一串、背上两小堆），有大有小，不左右对称
    keep = off_patch(smooth_poly(MASK, sym=True), .03)
    dots = spot_groups(c, [((.22, -.42, 1), 6, 17, (.014, .044)), ((1, -.34, .25), 5, 14, (.016, .060)), ((1, -.26, -.30), 5, 15, (.014, .062)),
                           ((-.55, 1, .65), 5, 20, (.014, .042)), ((.40, 1, -.45), 4, 17, (.013, .036))],
                       center=(0, .0, .48), seed=5, gap=.012, keep=keep)
    skin = Skin(GREY,
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.02, prim=front),
                patch(SHADE, shape='front', c=(0, 0, 0), depth=.02, prim=front,                       # 下巴底下一弯影子
                      poly=smooth_poly([(0, .508), (.06, .520), (.120, .548, 1), (0, .540)], sym=True)),
                spots(CYAN, pts=dots[0::2], both=False, stretch=(1, 1, .85)),
                spots(CYAN, pts=dots[1::2], both=False, stretch=(.85, .85, 1.25)),             # 有些是竖着的长圆
                prim_color(feet, '#9a99a1'),
                strokes(INK, [[(.125, -.145, .07), (.122, -.158, .035)], [(.178, -.145, .07), (.181, -.158, .035)]], w=.0048, prim=feet))
    body = m.add(c.build('body', skin, tris=2500, face=False))

    # 手：贴着身子垂下来，手头圆一点；两只手上的斑不一样
    arm_pts, arm_r = [(.250, -.025, .50), (.300, -.050, .430), (.318, -.072, .350), (.314, -.088, .292)], [.050, .064, .070, .066]
    arm_l = limb(body, arm_pts, r=arm_r, bone='arm.L', tris=240,
                 skin=Skin(GREY, spots(CYAN, pts=[(.345, -.03, .42, .020), (.35, -.05, .37, .013)], both=False)))
    arm_r_ = arm_l.mirrored()
    arm_r_.skin = Skin(GREY, spots(CYAN, pts=[(-.335, -.06, .33, .026), (-.345, -.02, .385, .016), (-.33, -.10, .30, .012)], both=False),
                       spots(CYAN, pts=[(-.35, -.04, .345, .010)], both=False))
    m.add(arm_l); m.add(arm_r_)

    # 脸
    face(m, body, style='bead', at=(0, -.26, .725), size=(.076, .100), gap=.120, iris=IRIS, pupil='#26394a', rim=INK,
         mouth=None, cheek=None, skin_col=CREAM)
    n = Clay(k=.018)                                     # 小鼻头：扁扁的倒三角
    y = c.surface((0, 0, .675), (0, -1, 0))[0][1] + .003
    n.ell((0, y, .680), (.034, .020, .019), bone='head'); n.ell((0, y - .002, .668), (.018, .018, .016), bone='head')
    nose = m.add(n.build('nose', Skin(NOSE, patch('#6c8396', shape='front', c=(-.008, 0, .688), r=(.010, .02, .005), depth=.02)), tris=110, voxel=.005, face=False))
    nose.line = 0                                        # 鼻头本来就是深色，不描边（描了会在鼻子上面浮一道墨线）
    m.add(face_draw(body, (0, -.31, .630), [
        ('line', [(-.066, .010), (-.048, -.010), (-.022, -.012), (0, .004)], .0085, INK),
        ('line', [(.066, .010), (.048, -.010), (.022, -.012), (0, .004)], .0085, INK)]))

    # 圆耳朵：厚厚的圆片，里面一圈浅色；+X 那只耳根有一撮小毛（原画上有）
    for side in (1, -1):
        e = Puff([(0, -.004), (.050, .006), (.086, .040), (.098, .092), (.082, .142), (.044, .172), (0, .180), (-.044, .172),
                  (-.082, .142), (-.098, .092), (-.086, .040), (-.050, .006)],
                 at=(side * .205, .012, .805), dir=(side * .46, .06, 1), face=(side * .14, -1, .05), thick=.066, rim=.021, cup=.07, size=1.12)
        inner = [(0, .028), (.040, .040), (.064, .080), (.066, .118), (.044, .146), (0, .154), (-.044, .146), (-.064, .118),
                 (-.066, .080), (-.040, .040)]
        lays = [e.fill(EAR_IN, [(x * 1.12, y * 1.12) for x, y in inner], sides='front')]
        b = 'ear.L' if side > 0 else 'ear.R'
        m.bone(b, 'head', e.at(0, .02), e.at(0, .18))
        m.add(e.part(b, Skin(GREY, *lays, spots(CYAN, pts=[e.at(-.03, .14, -.033) + (.016,)], both=False)), bone=b, tris=260))
        if side > 0:                                     # +X 耳根靠里一小撮卷毛（原画上有）
            t = Clay(k=.012)
            for i, (x, y, r) in enumerate([(-.086, .040, .030), (-.070, .080, .026), (-.090, .102, .020)]):
                q = np.asarray(e.at(x, y, .026))
                t.ell(tuple(q), (r, r * .8, r), bone=b, name=f'tuft{i}')
            m.add(t.build('tuft', Skin(GREY, strokes(INK, [[e.at(-.060, .062, .058), e.at(-.072, .090, .056), e.at(-.094, .088, .050)]], w=.004)),
                          tris=120, voxel=.006, face=False, sym=False))
            m.parts[-1].bone, m.parts[-1].w = b, None
    return m
