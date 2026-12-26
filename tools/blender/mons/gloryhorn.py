# 荣耀角：大白狮子，一整团蓬松的白鬃毛（边上一圈浅浅的弯毛尖），额头一支弯弯的金角、角后一顶小金冠，圆耳朵，
# 背和腿上几道斜斜的金纹，金爪子，细长尾巴从屁股甩到身侧、绕一个大弧，尖上一撮金毛拖在地上。
# 能骑着跑：鬃毛后面的背又宽又平
from kit import *
from mons._mon36 import *
from mons._re36 import Mane, by_height, slashes, zig, LENS

WHITE, SHADE, GOLD, GOLD_D, INK, NOSE, PINK = '#fbfaf4', '#d9cfc8', '#fecb54', '#e5a643', '#45241b', '#644b45', '#d8cac1'
WHITE2 = '#efeae3'

# 尾巴：从屁股往右后方甩出去，弧顶抬到三成高，再落到身侧，尾巴尖贴地
TAIL = [(0, .325, .335), (-.200, .415, .345), (-.415, .365, .330), (-.585, .215, .260), (-.645, .030, .160), (-.575, -.095, .085)]


def build():
    m = Mon('gloryhorn', gait='quad', energy=.82, heaviness=1.15, ear_soft=.5, tail_wag=.9, habit='tail_wag',
            attack_style='lunge', plant=True, tex_size=512)
    quad_rig(m, hip=(0, .23, .29), chest=(0, -.11, .31), neck=(0, -.17, .43), top=(0, -.24, .92),
             legs=(.138, -.165, .265, .27), tail=[TAIL[0], TAIL[2], TAIL[4]])
    m.bone('tail3', 'tail2', TAIL[4], (-.42, -.17, .07))
    m.bone('ear.L', 'head', (.170, -.33, .745), (.235, -.35, .82), both=True)

    # ---- 身子：屁股比胸还宽一点，背平 ----
    c = Clay(k=.045)
    c.tube([(0, .245, .275), (0, .06, .268), (0, -.13, .280)], r=[.190, .170, .172], ry=[.150, .142, .150],
           bones=['body', 'spine2'], name='torso')
    c.ell((0, -.17, .30), (.175, .14, .17), bone='spine2', name='chest')
    c.tube([(0, -.15, .34), (0, -.22, .49)], r=[.14, .13], bone='neck', name='neck')
    PR = (.076, .09, .05)
    pf = leg(c, (.138, -.165, .28), (.148, -.205, 0), r=(.092, .068), paw=PR, bone='leg.fl', name='leg.fl')
    pb = leg(c, (.140, .265, .275), (.160, .275, 0), r=(.112, .076), paw=PR, bone='leg.bl', name='leg.bl', knee=(.166, .295, .14))
    flat_paws(m, c, (-.205, .275), .148)
    paws = [c.prim_id(n) for n in ('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')]

    def ribs(y, a0, a1, lean, w):                                       # 背脊往肋下的一道：上头宽、下头尖
        P = []
        for t in np.linspace(0, 1, 6):
            a = math.radians(a0 + (a1 - a0) * t)
            P.append(c.surface((0, y + lean * t, .27), (math.sin(a), 0, math.cos(a)))[0])
        return (P, w)
    marks = [ribs(.105, 20, 78, .055, .018), ribs(.175, 14, 96, .060, .021), ribs(.250, 16, 88, .055, .020)]
    for z0, a0, a1, w in ((.360, 14, 58, .015), (.290, 22, 70, .016)):  # 屁股后面两道
        P = []
        for t in np.linspace(0, 1, 6):
            a = math.radians(a0 + (a1 - a0) * t)
            P.append(c.surface((.04, .23, z0 - .045 * t), (math.sin(a), math.cos(a), .10))[0])
        marks.append((P, w))
    for x, y, z in ((.150, -.190, .245), (.150, -.190, .180), (.168, .290, .235), (.168, .290, .175)):   # 每条腿外侧两道，从后上往前下斜
        P = []
        for t in np.linspace(0, 1, 6):
            a = math.radians(135 - 95 * t)
            P.append(c.surface((x, y, z - .062 * t), (math.sin(a), -math.cos(a), 0))[0])
        marks.append((P, .0155))
    toe = lambda y, s: patch(GOLD, shape='ell', c=(s * .150, y, .010), r=(.12, .125, .060), prim=paws)
    skin = Skin(WHITE,
                gradient(SHADE, axis=(0, 0, -1), lo=-.20, hi=-.08, alpha=.75),
                slashes(c, GOLD, marks),
                toe(-.255, 1), toe(-.255, -1), toe(.225, 1), toe(.225, -1),
                strokes(INK, paw_toes(pf, PR, n=2) + paw_toes(pb, PR, n=2), w=.0055, prim=paws), shade=.55)
    m.add(c.build('body', skin, tris=820, face=False))

    # ---- 头：圆脸，脸外面一圈都收进鬃毛里 ----
    h = Clay(k=.04)
    h.ell((0, -.300, .600), (.198, .17, .172), bone='head', name='head')
    h.ell((0, -.425, .528), (.112, .085, .070), bone='head', name='muzzle', k=.035)
    h.ell((.095, -.385, .55), (.09, .085, .08), bone='head', both=True, k=.04, name='cheek.L')
    hs = Skin(WHITE, gradient(SHADE, axis=(0, 0, -1), lo=-.51, hi=-.44, alpha=.8), shade=.45)
    head = m.add(h.build('head', hs, tris=470, face=False))
    m.parts.insert(0, m.parts.pop())                      # 头排第一：脸上贴片的透明处抄第一个零件的皮色
    face(m, head, style='bead', at=(0, -.465, .605), size=(.096, .098), gap=.104, iris='#8a5236', pupil='#2a120c',
         rim=INK, mouth=None, cheek=None, nose=None, brow=None, skin_col=WHITE)
    eyes_paint(m, lion_eye)
    lift_eyes(m, .0060)                                    # 压在嘴巴那张贴片上面
    for p in m.parts:                                      # 眯眼、转圈那两张跟着往前挪，眼睛边不从底下露出来
        if p.name.startswith(('lid', 'face_hit', 'face_faint')): p.v = np.asarray(p.v, float) + (0, -.0035, 0)
    m.add(face_draw(head, (0, -.595, .510), [
        ('fill', [(-.050, .046), (-.018, .053), (0, .050), (.018, .053), (.050, .046), (.044, .030), (.018, .016), (0, .010), (-.018, .016), (-.044, .030)], NOSE),
        ('line', [(-.030, .044), (-.010, .046)], .005, '#8d746c'),
        ('line', [(-.050, .046), (-.018, .053), (0, .050), (.018, .053), (.050, .046), (.044, .030), (.018, .016), (0, .010), (-.018, .016), (-.044, .030), (-.050, .046)], .0055, INK),
        ('line', [(0, .012), (0, -.012)], .0065, INK),
        ('line', [(-.085, .004), (-.062, -.020), (-.030, -.026), (0, -.012), (.030, -.026), (.062, -.020), (.088, .006)],
         .0075, INK)], offset=.0050))                     # 贴高一点：鼻子中间不露出底下的白毛
    # 金角：从发际线长出来往上弯，尖差不多和头顶一样高
    m.add(tube('horn', [(.006, -.415, .712), (-.004, -.486, .772), (-.034, -.505, .850), (-.060, -.482, .925), (-.066, -.440, .985)],
               [.058, .053, .037, .018, .003],
               Skin(GOLD, strokes('#fff3c4', [[(-.020, -.53, .76), (-.045, -.55, .84), (-.070, -.52, .92)]], w=.010,
                                  depth=.08, both=False), gradient(GOLD_D, axis=(0, 1, 0), lo=-.485, hi=-.40)),
               bone='head', segs=7, samples=6))
    # 圆耳朵：耳窝灰粉色，下沿两撮小白毛，下半截埋进鬃毛
    e = Clay(k=.010)
    e.ell((.205, -.345, .752), (.072, .032, .072), bone='ear.L', name='ear')
    e.ell((.205, -.380, .752), (.046, .018, .046), bone='ear.L', op='sub', k=.010, name='dish')
    m.add(e.build('ear.L', Skin(WHITE, patch(PINK, shape='front', c=(.205, 0, .754), r=(.046, .047), back_cut=.2, depth=.06),
                                patch('#b9a79d', shape='front', c=(.205, 0, .780), r=(.040, .018), back_cut=.2, depth=.06)), tris=104, voxel=.007, face=False, sym=False), both=True)

    for i, (a, b, d) in enumerate((((.158, -.366, .700), (.184, -.386, .726), (.198, -.384, .758)), ((.196, -.358, .688), (.226, -.380, .708), (.246, -.378, .734)))):
        q = tube(f'eartuft{i}.L', [a, b, d], [.024, .019, .002], Skin(WHITE, shade=.2), bone='ear.L', segs=4, samples=3); q.line = 0.
        m.add(q, both=True)

    # ---- 鬃毛：一整团，从头顶一直垂到胸口；边上一圈短短的弯毛尖 ----
    F = Mane(k=.060)
    F.ball((0, -.160, .650), (.338, .222, .300), name='core')
    F.ball((.165, -.185, .500), (.165, .160, .165), name='jowl', both=True)
    F.ball((0, -.230, .420), (.236, .172, .180), bone='spine2', name='bib')
    F.ball((0, -.305, .815), (.185, .125, .085), name='brow')                       # 额头上压下来的一撮，角和小冠都插在这上面
    F.ball((0, -.150, .850), (.235, .190, .130), name='crown')
    HAIR = (.86, 1., .97, .84, .62, .33, 0.)                                         # 毛尖瘦一点、弯一点，不是三角纸片
    up = dict(hug=.28, shade=.26, line=.9, prof=HAIR)
    sd = dict(both=True, hug=.30, shade=.26, line=.9, prof=HAIR)
    # 头顶：一撮大的从额头往后翻，尖甩到一边，两边各跟一绺
    F.leaf([(.01, -.30, .92), (.060, -.225, 1.010), (.150, -.150, 1.030), (.235, -.110, .995)], .098, .052, low=(0, 0, -1), **up)
    F.leaf([(-.06, -.30, .90), (-.110, -.235, .990), (-.125, -.150, 1.012), (-.080, -.085, 1.035)], .086, .046, low=(-1, 0, -.4), **up)
    F.leaf([(.12, -.26, .89), (.205, -.200, .945), (.290, -.145, .940), (.350, -.105, .895)], .086, .048, **up)
    F.leaf([(-.13, -.24, .88), (-.215, -.190, .930), (-.290, -.130, .925), (-.335, -.090, .955)], .080, .046, **up)
    # 两边，从上往下：先顺着毛团往下，尖往外挑
    F.leaf([(.18, -.20, .84), (.300, -.170, .835), (.368, -.120, .780), (.418, -.080, .785)], .082, .046, **sd)
    F.leaf([(.21, -.19, .74), (.330, -.160, .715), (.388, -.110, .650), (.440, -.070, .650)], .086, .048, **sd)
    F.leaf([(.22, -.20, .62), (.330, -.175, .580), (.378, -.130, .515), (.424, -.090, .508)], .084, .046, **sd)
    F.leaf([(.20, -.22, .52), (.300, -.205, .465), (.334, -.165, .400), (.370, -.130, .385)], .080, .044, **sd)
    F.leaf([(.17, -.27, .44), (.240, -.255, .370), (.256, -.220, .305), (.282, -.185, .285)], .072, .042, **sd)
    # 胸前：正中一把最长的尖，两边一绺比一绺短
    ch = dict(hug=.30, line=.9, prof=HAIR)
    F.leaf([(0, -.38, .44), (.004, -.410, .345), (.002, -.392, .260), (-.022, -.352, .205)], .084, .044, shade=.24, low=(1, 0, -.3), **ch)
    F.leaf([(.080, -.37, .45), (.118, -.382, .350), (.122, -.350, .275), (.105, -.315, .232)], .074, .040, both=True, shade=.26, **ch)
    F.leaf([(.150, -.32, .46), (.192, -.318, .362), (.200, -.276, .292), (.190, -.240, .258)], .068, .038, both=True, shade=.26, **ch)
    # 脸边：从太阳穴、腮帮子往外撇的几绺，盖住脸和鬃毛的交界
    F.leaf([(.110, -.37, .52), (.172, -.400, .460), (.198, -.376, .395), (.232, -.345, .368)], .060, .034, both=True, shade=.28, hug=.30, line=0., prof=HAIR)
    F.leaf([(.165, -.34, .66), (.226, -.356, .600), (.256, -.325, .540), (.296, -.290, .528)], .058, .032, both=True, shade=.28, hug=.30, line=0., prof=HAIR)
    # 额前：角根两边两小撮
    F.leaf([(.045, -.36, .82), (.078, -.436, .782), (.092, -.452, .738), (.118, -.452, .712)], .044, .026, both=True, shade=0., hug=.30, line=0., prof=HAIR)
    # 后面：一路往下披，下沿一排往外翘的尖，座位让开
    bk = dict(hug=.40, shade=.26, line=.9, prof=HAIR); bs = dict(bk, line=.15, shade=.10)      # 上面几绺的描边很淡，化在一整团里
    F.leaf([(.02, -.10, .93), (.045, -.005, .885), (.055, .050, .820), (.090, .085, .800)], .092, .042, **bs)
    F.leaf([(-.10, -.08, .85), (-.140, .010, .780), (-.145, .055, .710), (-.185, .082, .690)], .088, .042, **bs)
    F.leaf([(.13, -.07, .80), (.170, .005, .725), (.172, .048, .655), (.212, .072, .630)], .088, .042, **bs)
    F.leaf([(-.02, -.02, .73), (-.018, .045, .645), (-.010, .076, .575), (-.034, .100, .540)], .090, .040, **bk)
    F.leaf([(.18, -.06, .66), (.228, .000, .585), (.232, .036, .520), (.262, .060, .492)], .080, .040, both=True, **bk)
    F.leaf([(.080, -.03, .62), (.096, .032, .545), (.092, .058, .485), (.112, .080, .450)], .078, .036, both=True, **bk)

    def tones(ctx, cur):
        # 白毛里几道弯弯的影子：下沿一圈锯齿，正面从腮帮子往下几笔，都很淡
        x, y, z = ctx.pos.T.astype(float); a = np.degrees(np.arctan2(np.abs(x), -(y + .19)))
        base = np.interp(a, [0, 25, 50, 75, 100, 130, 180], [.330, .375, .440, .500, .545, .575, .590])
        e = z - base + zig(a, .070, 1 / 23., .5)
        cur = cur + (rgb(SHADE) - cur) * aa_mask(e, .004)[:, None] * .62
        ch = (.415 + .75 * np.abs(x) - z) + zig(np.abs(x), .026, 10.) + np.maximum(y + .36, 0) * 3           # 下巴底下一片倒三角的影子
        return cur + (rgb(SHADE) - cur) * (aa_mask(ch, .004) * (z < .60))[:, None] * .8       # 只在下巴底下：以前连额头那团也涂灰了
    hair = []
    for a, b, c_ in (((.150, -.40, .455), (.176, -.41, .415), (.172, -.40, .372)), ((.062, -.42, .400), (.078, -.42, .345), (.066, -.41, .300)),
                     ((.245, -.30, .700), (.285, -.27, .655), (.305, -.24, .600)), ((.240, -.29, .840), (.285, -.24, .815), (.318, -.20, .775)),
                     ((.265, -.25, .540), (.292, -.22, .490), (.296, -.19, .440)), ((.090, .03, .800), (.106, .06, .740), (.100, .07, .690)),
                     ((.200, .00, .770), (.228, .02, .710), (.232, .03, .660)), ((.075, -.40, .800), (.082, -.41, .840), (.070, -.40, .880)), ((.150, -.35, .820), (.160, -.33, .860), (.140, -.32, .900)), ((.060, .06, .660), (.066, .07, .610), (.056, .07, .570)),
                     ((.026, -.01, .910), (.052, .035, .850), (.046, .055, .780)), ((.138, -.02, .880), (.176, .020, .820), (.178, .035, .760)),
                     ((.255, -.06, .800), (.290, -.04, .745), (.296, -.03, .690)), ((.146, .05, .660), (.164, .05, .610), (.156, .05, .565)), ((.020, .06, .760), (.010, .065, .705), (.018, .065, .655))):
        hair.append(([a, b, c_], .0052, LENS))
    for p in F.parts('mane', Skin(WHITE, tones, slashes(F.base, '#a8968b', hair, depth=.05, soft=.0018), shade=.42), 560, [F.tones([WHITE, WHITE2], SHADE)]):
        m.add(by_height(p, 'spine2', 'head', .34, .56))

    # 小金冠：一圈带子 + 五个尖，每个尖上一颗珠子，下沿埋在头发里
    crown(m, np.array((.012, -.330, .838)))

    # ---- 尾巴：一条顺顺的大弧，根上几小道金纹；尖上一撮金毛，四绺，都有厚度 ----
    TR = [.044, .034, .030, .028, .026, .024]
    ts = Skin(WHITE, gradient(SHADE, axis=(0, 0, -1), lo=-.30, hi=-.10, alpha=.4),
              stripes_on(TAIL, GOLD, ((.10, .012), (.17, .012), (.24, .010), (.44, .008), (.50, .007))))
    m.add(tube('tail', TAIL, TR, ts, bones=['tail1', 'tail2', 'tail3'], bone=None, segs=6, samples=12))
    A = np.array(TAIL[-1])
    gold = Skin(GOLD, gradient(GOLD_D, axis=(0, 0, -1), lo=-.075, hi=-.030, alpha=.9))
    # 照原画：一撮拖在地上往身子那边甩的火苗形长毛，正中一绺最长，上面两绺短的往上翘，下面一绺贴地
    for i, (pts, r) in enumerate(((((-.012, .000, .022), (.050, -.018, -.012), (.140, -.020, -.036), (.215, .000, -.040), (.300, .035, -.018)), (.028, .056, .050, .032, .002)),
                                  (((-.004, .010, .016), (.050, .012, .022), (.110, .020, .024), (.185, .040, .068)), (.026, .046, .036, .002)),
                                  (((-.010, .000, .024), (.020, -.004, .042), (.062, .004, .058), (.118, .018, .098)), (.024, .036, .027, .002)),
                                  (((-.006, -.010, .010), (.022, -.062, -.030), (.080, -.104, -.050), (.165, -.118, -.046)), (.026, .044, .034, .002)))):
        q = tube(f'tuft{i}', [tuple(A + np.array(p)) for p in pts], r, gold, bone='tail3', segs=6, samples=5)
        q.v[:, 2] = np.maximum(q.v[:, 2], .004)
        m.add(q)

    thin_decals(m, names=('eye',))
    finish(m, {'mane': .75, 'mane_tips': .6, 'body': .85, 'head': 1.0, 'tail': .6, 'tuft*': .4, 'pearl*': .35, 'ear.*': .6, 'eartuft*': .2, 'crown': .6,
               'horn': .6}, skip=('head',))

    def fix(cw):
        lean_tracks(cw)
        for b in ('tail1', 'tail2', 'tail3'):
            limit(cw, b, pitch=(-5, 1) if cw.name != 'faint' else (-4, 4), yaw=5, roll=4)
        lift = {'idle': 1.2, 'walk': 2.6, 'run': 3.0}.get(cw.name)            # 身子颠下去的时候，拖在地上的尾巴毛球跟着抬一点，不进地
        if lift and 'tail1' in cw._data:
            from mathutils import Quaternion, Vector
            up = Quaternion((cw.info._inv3['tail1'] @ Vector(Y)).normalized(), math.radians(lift))
            for rec in cw._data['tail1'].values():
                rec['q'] = tuple(up @ Quaternion(rec['q']))

    def extra(P, clip, u):                                                     # 蹲下时身子往下落，尾巴反着抬回去，贴地不进地
        P('tail1', R(Y, 10.5 * ss(u / .92)))
        P('tail3', R(Y, -10.5 * ss(u / .92)))
    return ride36(m, fix=fix, extra=extra)


def lion_eye(side=1, size=128, aa=4):
    """照原画：竖着的大眼睛，深棕眼仁顶天立地、两边露眼白，上眼皮一道粗线往外眼角挑，下边细细一道"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa); s = 1. if side >= 0 else -1.
    e = cv.sd_curved_poly([(-s * .74, -.14), (-s * .66, .44), (-s * .22, .82), (s * .32, .82), (s * .74, .44), (s * .80, -.14), (s * .58, -.70), (0, -.80), (-s * .52, -.70)])
    cv.fill(e, '#fffdf8')
    cv.push_clip(e)
    ix, iy, rx, ry = -s * .05, .0, .54, .86
    ir = cv.sd_ellipse(ix, iy, rx, ry)
    cv.fill_gradient(ir, '#2a0f09', '#63301f', p0=(0, .25), p1=(0, -.55))
    cv.fill(cv.sd_ellipse(ix, iy + .06, rx * .74, ry * .74), '#200b06')
    cv.fill(cv.sd_ellipse(ix - .17, iy + .36, .185, .21), '#ffffff')
    cv.fill(cv.sd_ellipse(ix + .17, iy - .40, .10, .11), '#a58474')
    cv.pop_clip()
    cv.stroke(e, INK, width=.075)
    cv.stroke_curve([(-s * .76, .20), (-s * .60, .56), (-s * .20, .84), (s * .32, .84), (s * .74, .48), (s * .92, .16)], INK, w0=.17, w1=.13, taper=.35, samples=40)
    return cv.render()


def stripes_on(path, col, items):
    """沿尾巴的几道半圈细纹：items = [(走到几成, 半宽)]"""
    C = catmull(np.asarray(path, float), 80); T = unit(np.gradient(C, axis=0))

    def f(ctx, cur):
        P = ctx.pos.astype(float)
        i = np.argmin(((P[:, None] - C[None]) ** 2).sum(2), 1)
        s = np.einsum('ij,ij->i', P - C[i], T[i]) + i / 79. * np.linalg.norm(np.diff(C, axis=0), axis=1).sum()
        L = np.linalg.norm(np.diff(C, axis=0), axis=1).sum()
        up = (P - C[i])[:, 2] / .032
        for u, w in items:
            d = np.abs(s - u * L) - w * np.clip(.55 + .8 * up, 0, 1)
            cur = cur + (rgb(col) - cur) * aa_mask(d, .002)[:, None]
        return cur
    return f


def crown(m, cen, r=.074, tilt=10.):
    """小金冠：一条带子围成圈，上沿五个尖，尖上一颗珠子，正面一颗菱形石"""
    Q = rot_m((-tilt, 4, 0)); V, F, N = [], [], []
    at = lambda a, k, z: cen + Q @ np.array([r * k * math.sin(a), -r * k * math.cos(a), z])
    deg = [-126, -108, -90, -68, -46, -23, 0, 23, 46, 68, 90, 108, 126, 153, 180, 207]      # 正面、两边一共五个尖，后面埋在头发里
    pk = {-90: .086, -46: .094, 0: .118, 46: .094, 90: .086}
    n = len(deg)
    for j, d in enumerate(deg):
        a = math.radians(d); h = pk.get(d, .044 if abs(d) < 120 else .03); fl = 1 + h * 1.7
        V += [at(a, 1., -.030), at(a, fl, h), at(a, fl - .16, h - .002), at(a, .84, -.030)]
    for j in range(n):
        k = (j + 1) % n
        for p, q in ((0, 1), (1, 2), (2, 3)):
            A, B, C_, D = j * 4 + p, k * 4 + p, k * 4 + q, j * 4 + q
            F += [[A, B, C_], [A, C_, D]]
    from kit.base import Part
    V = np.array(V)
    band = lambda ctx, cur: cur + (rgb(GOLD_D) - cur) * aa_mask(np.abs(((ctx.pos - cen) @ Q)[:, 2] - .016) - .0045, .002)[:, None]
    gem = lambda ctx, cur: _gem(ctx, cur, (ctx.pos - cen) @ Q)

    def _gem(ctx, cur, L):
        for k, c in ((1., '#9a5a1a'), (.62, '#fff3c8')):
            d = (np.abs(L[:, 0]) / .020 + np.abs(L[:, 2] - .050) / .030 - k) * .016
            cur = cur + (rgb(c) - cur) * (aa_mask(d, .002) * (L[:, 1] < -.03))[:, None]
        return cur
    p = Part('crown', V, F, Skin(GOLD, band, gem, shade=.4), bone='head', sharp=50.)
    m.add(p)
    for i, (d, h) in enumerate(pk.items()):
        a = math.radians(d)
        m.add(blob(f'pearl{i}', at(a, 1 + h * 1.7 - .08, h + .012), (.0175, .0175, .0175), Skin(GOLD, gradient('#fff0b4', axis=(0, 0, 1), lo=cen[2] + h + .010, hi=cen[2] + h + .03, alpha=.6)), bone='head', nu=6, nv=4))
