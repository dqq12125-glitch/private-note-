# 微风雀：天蓝色的大头小雀，橙色的翻卷冠羽，白色的两瓣脸和肚皮，圆黑眼、小橙喙，
# 翅膀肩上一块黄、下缘一排羽尖，身后往上翘的蓝橙扇尾，橙脚
from kit import *

BLUE, SHADE, DEEP, WHITE, GREYW = '#8acbee', '#66a6cf', '#3f7fae', '#f4faff', '#bcd2e2'
ORANGE, AMBER, YEL, BROWN, INK = '#ffb52e', '#e58526', '#ffd54a', '#5a2f20', '#48261b'
AIM, NORMAL = (.26, .83, -.56), (1, -.22, .22)
# 脸（右半边）：眼睛外面两个高高的白瓣，中间的蓝色一直垂到喙上
FACE = [(0, .432), (.085, .438), (.165, .470), (.222, .530), (.228, .600), (.210, .690), (.172, .742), (.120, .744),
        (.078, .700), (.048, .634), (.022, .598), (0, .590)]
CHEST = [(0, .168), (.075, .182), (.138, .245), (.158, .330), (.135, .400), (.08, .428), (0, .432)]


def flight(cw):
    from kit.anim import _ClipWriter
    if cw.name == 'attack':
        for i in range(1, cw.span + 2):
            beat = np.sin(np.pi * (i - 1) / cw.span) ** 4
            for side, k in [('L', 1), ('R', -1)]:
                add_turn(cw, 'wing.' + side, i, (0, 0, 1), -70 * k * beat)
    if cw.name != 'faint':                          # 右翅多往外张几度，扇尾就不会从翅膀里穿出来
        for i in range(1, cw.span + 2):
            up = math.sin(math.pi * (i - 1) / cw.span)
            hold = {'happy': 16 + 12 * up, 'cast': 8 + 26 * max(0., 1 - abs(i - 9) / 7), 'run': 18}.get(cw.name, 8)
            add_turn(cw, 'wing.R', i, (0, 1, 0), hold)
            if cw.name in ('walk', 'run', 'happy'):
                add_turn(cw, 'tail1', i, (0, 0, 1), -18 if cw.name == 'happy' else -14)
            if cw.name == 'cast':
                add_turn(cw, 'wing.L', i, (0, 1, 0), 8 - hold)
                add_turn(cw, 'tail1', i, (1, 0, 0), -44 * max(0., 1 - abs((i - 1) / cw.span - .60) / .34))      # 头往后仰，尾巴让一让
    if cw.name == 'faint':
        for i in range(1, cw.span + 2):
            t = min(1., (i - 1) / 9)
            add_turn(cw, 'wing.R', i, (0, 1, 0), 14)
            add_turn(cw, 'wing.R', i, (0, 0, 1), 64 * t)              # 上面那只翅膀搭在身侧，不许埋进身子里
            add_turn(cw, 'wing.L', i, (0, 0, 1), -16 * t)
            add_turn(cw, 'tail1', i, (0, 0, 1), -22 * t)
    if cw.name != 'happy':
        return
    # 扑棱着飞：一圈动作里扇两下，翅膀从收拢的姿势转成横着张开
    from mathutils import Matrix, Vector
    fly = _ClipWriter(cw.info, 'fly', 24, loop=True)
    x, y, z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
    for side, k in [('L', 1), ('R', -1)]:
        d = Vector((k * AIM[0], *AIM[1:])).normalized()
        n = Vector((k * NORMAL[0], *NORMAL[1:]))
        cross = n.cross(d).normalized()
        axis, angle = Matrix((k * d, -k * cross, -d.cross(cross))).to_quaternion().to_axis_angle()
        for i in range(fly.span + 1):
            p = 4 * np.pi * i / fly.span
            f = i + 1
            pitch = np.radians(30 + 3 * np.sin(p - .6))
            fly.set(f, 'root', loc=(0, .15, .22 - .045 * np.cos(p)))
            fly.set(f, 'body', rot=[(x, pitch)])
            fly.set(f, 'head', rot=[(x, -pitch * .85)])
            fly.set(f, 'tail1', rot=[(x, -.50 + .14 * np.sin(p - 1.0))])
            fly.set(f, 'leg.' + side, rot=[(x, .7)])
            fly.set(f, 'wing.' + side, rot=[(axis, angle), (z, k * .05), (y, -k * (.08 + .82 * np.sin(p))), (x, -pitch * .4)])
            fly.set(f, 'wing.tip' + side, rot=[(y, -k * .5 * np.sin(p - 1.0))])
    fly.commit()


def crest(m):
    # 冠羽是从头顶长出来的几大绺：正中一大绺鼓起来往前翻、尖搭在两眼中间上方；额前一小绺立着；
    # 后面上下两绺圆头的往后撇；右鬓一小绺贴着头
    c = Clay(k=.010)

    def lock_(name, pts, r, w, up=(0, 0, 1)):
        c.tube(pts, r=r, ry=w, up=up, bone='head', name=name)
    c.ell((0, -.045, .862), (.126, .160, .076), bone='head', name='root')          # 贴着头顶的一团发根，几绺都从它身上鼓出来
    lock_('main', [(-.016, .040, .985), (-.008, -.045, .992), (.004, -.140, .938), (.012, -.212, .858), (.018, -.256, .782)],
          [.054, .070, .070, .056, .036], [.076, .110, .110, .088, .050])
    lock_('front', [(.070, -.140, .868), (.096, -.194, .912), (.100, -.214, .968)], [.046, .045, .038], [.048, .048, .040], up=(0, -1, 0))
    lock_('back', [(-.004, .020, .895), (-.030, .110, .925), (-.058, .196, .918)], [.060, .058, .046], [.098, .078, .056])
    lock_('low', [(-.010, .070, .832), (-.036, .150, .838), (-.060, .206, .802)], [.046, .046, .037], [.078, .064, .046])
    lock_('side', [(-.070, -.040, .886), (-.108, -.110, .860), (-.108, -.172, .818)], [.036, .034, .024], [.050, .044, .026])
    lock_('side2', [(-.085, .010, .872), (-.138, -.035, .838), (-.158, -.080, .800)], [.034, .032, .022], [.044, .038, .024])
    skin = Skin(ORANGE,
                prim_color(c.prim_id('low'), AMBER),
                gradient(AMBER, axis=(0, 0, -1), lo=-.840, hi=-.785),
                fold_ao(.7, AMBER, lo=.2, hi=.75),
                strokes('#ffd873', [[(-.030, -.030, 1.066), (-.022, -.105, 1.030), (.0, -.175, .960)]], w=.013, dir=(0, -.5, 1), depth=.10,
                        both=False),
                spots('#ffd873', pts=[(.080, -.262, .958, .010)], both=False, stretch=(.8, 1.4, 1.5)))
    m.add(c.build('crest', skin, tris=700, voxel=.0072, face=False, sym=False))


def build():
    m = Mon('breezelet', gait='bird', energy=1.15, habit='look', attack_style='lunge', ear_soft=.7, tail_wag=.8,
            wing_speed=1.4)
    m.bone('body', None, (0, 0, .18), (0, -.05, .45))
    m.bone('head', 'body', (0, -.05, .45), (0, -.09, .85))
    m.bone('leg.L', None, (.115, -.01, .20), (.12, -.035, 0), both=True)
    m.bone('tail1', 'body', (0, .19, .28), (-.15, .40, .42))

    c = Clay(k=.04)
    c.bean([(.11, 0, 0), (.14, .125, .125), (.21, .198, .198), (.31, .212, .215), (.40, .188, .192, -.02),
            (.50, .165, .165, -.04), (.60, 0, 0, -.05)], bones=['body', 'head'], name='torso')
    c.ell((0, -.065, .645), (.245, .218, .225), bone='head', k=.028, name='head')
    c.ell((0, -.11, .570), (.228, .185, .128), bone='head', k=.04, name='cheek')
    # 腮边两撮翘出来的尖毛
    c.tube([(.17, -.08, .585), (.245, -.075, .558), (.285, -.065, .545)], r=[.062, .030, .008], bone='head', k=.03,
           both=True, name='tuft.L')
    c.tube([(.17, -.06, .535), (.222, -.045, .498), (.252, -.035, .478)], r=[.052, .024, .007], bone='head', k=.03,
           both=True, name='tuft2.L')
    c.ell((.112, -.0, .175), (.070, .085, .085), bone='leg.L', k=.022, both=True, name='thigh.L')
    torso = c.prim_id('torso')
    fp = [torso, c.prim_id('head'), c.prim_id('cheek')]
    skin = Skin(BLUE,
                gradient(SHADE, BLUE, axis=(0, 0, -1), lo=-.27, hi=-.14),
                prim_color([c.prim_id('thigh.L'), c.prim_id('thigh.R')], SHADE),
                patch(WHITE, shape='front', c=(0, 0, 0), poly=smooth_poly(CHEST, sym=True), depth=.02, prim=torso),
                patch(GREYW, c=(0, -.215, .436), r=(.175, .10, .030)),
                patch(WHITE, shape='front', c=(0, 0, 0), poly=smooth_poly(FACE, sym=True), depth=.02, prim=fp))
    skin.layers.append(strokes(GREYW, [[(.028, -.23, .352), (.052, -.23, .318), (.072, -.23, .344), (.088, -.23, .318),
                                        (.108, -.22, .358)]], w=.0075, depth=.12, both=False, prim=torso))
    # 背上几道羽毛
    rows = [[(x0 - .034, .2, z0 + .018), (x0, .21, z0 - .02), (x0 + .034, .2, z0 + .018)]
            for z0, xs in ((.42, (-.065, .065)), (.345, (-.11, 0, .11))) for x0 in xs]
    skin.layers.append(strokes(DEEP, rows, w=.007, dir=(0, 1, 0), depth=.14, both=False, prim=torso, alpha=.8))
    body = m.add(c.build('body', skin, tris=1290, face=False))

    face(m, body, style='bead', at=(0, -.27, .652), size=(.074, .108), gap=.122, iris='#8a4a2a', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=WHITE)
    # 喙：上喙圆鼓鼓往下收一个尖，下喙短一点、颜色深；两片之间一道嘴线
    b = Clay(k=.006)
    b.tube([(0, -.255, .604), (0, -.305, .600), (0, -.340, .580), (0, -.352, .556)], r=[.044, .043, .028, .009],
           ry=[.078, .066, .036, .010], bone='head', name='upper')
    b.tube([(0, -.258, .562), (0, -.300, .546), (0, -.326, .540)], r=[.030, .025, .012], ry=[.060, .044, .018], bone='head',
           k=.003, crease=.6, name='lower')
    bk = b.build('beak', Skin(ORANGE, prim_color((b.prim_id('lower'),), AMBER),
                              strokes(BROWN, [[(.080, -.255, .574), (.052, -.310, .570), (.022, -.342, .560), (.0, -.352, .553)]], w=.0042,
                                      dir=(.35, -1, 0), depth=.05),
                              spots('#ffd873', pts=[(-.024, -.322, .622, .011)], both=False, stretch=(1, 1.3, 1.1))),
                 tris=200, voxel=.005, face=False)
    bk.bone, bk.w = 'head', None
    bk = m.add(one_island(bk, ang=50))
    # 喙小、褶子多：描边细一点，两片喙中间那道缝里不描（不然正面看嘴边飘着几截黑线）
    bk.line = .55 * (1 - np.exp(-((bk.v[:, 2] - .566) / .016) ** 2)) * smoothstep(-.262, -.285, bk.v[:, 1])
    crest(m)

    # 翅膀：肩上一块黄，下缘三道圆羽尖，翼尖深一点
    out = [(-.06, -.052), (.040, -.058), (.100, -.005), (.122, .085), (.110, .175)]
    out += [(.092, .235), (.050, .262, 1), (.030, .228, 1), (.012, .312), (-.022, .335, 1), (-.040, .278, 1),
            (-.068, .328), (-.104, .322, 1), (-.108, .252, 1), (-.142, .220), (-.135, .110), (-.110, .010)]
    w = Puff(out, at=(.200, -.075, .405), dir=AIM, face=NORMAL, thick=.092, rim=.015, bend=-12, size=1.17)
    # 肩上一块黄（下缘三个圆瓣），下面两排半圆羽片，再往下是羽尖之间的短缝
    yel = [(-.105, -.09), (.15, -.09), (.15, .050), (.120, .098), (.086, .100), (.066, .066, 1), (.046, .114), (.008, .118),
           (-.012, .078, 1), (-.032, .108), (-.068, .098), (-.092, .040)]

    def cup(x0, x1, y0, y1, d):
        xm, ym = (x0 + x1) / 2, (y0 + y1) / 2
        return [(x0, y0), (x0 + (xm - x0) * .45, y0 + d * .78), (xm, ym + d), (x1 + (xm - x1) * .45, y1 + d * .78), (x1, y1)]
    wsk = Skin(BLUE, w.along(SHADE, .55, .85),
               w.fill(YEL, yel),
               *[w.line(DEEP, cup(*q), .0075) for q in ((.118, .044, .135, .150, .046), (.044, -.034, .150, .152, .046),
                                                       (-.034, -.112, .152, .135, .046), (.084, .004, .212, .226, .036),
                                                       (.004, -.078, .226, .222, .036))],
               w.line(DEEP, [(.028, .240), (.032, .262)], .006), w.line(DEEP, [(-.042, .300), (-.036, .262)], .006),
               w.line(DEEP, [(-.108, .272), (-.090, .235)], .006),
               w.edge(SHADE, .006))
    bird_wing(m, w, wsk, tris=330, wrist=.45)

    # 扇尾：四根圆头长羽往后上方翘：根上深蓝，中间一颗浅蓝椭圆，外半截和边是橙色
    def quill(i, f, L):
        return Skin(ORANGE if i % 3 else AMBER,
                    f.fill(SHADE, [(-.09, -.03), (.09, -.03), (.075, .30 * L), (.030, .47 * L), (0, .50 * L), (-.030, .47 * L), (-.075, .30 * L)]),
                    f.fill(BLUE, [(0, .30 * L), (.030, .37 * L), (.036, .48 * L), (.022, .59 * L), (0, .63 * L), (-.022, .59 * L),
                                  (-.036, .48 * L), (-.030, .37 * L)]),
                    f.edge(AMBER, .006), f.line(DEEP, [(0, .02), (0, .30 * L)], .006))
    m.add(feather_fan((-.005, .195, .290), n=4, spread=66, length=.52, width=.075, aim=(-.70, .86, .68),
                      face=(-.62, -.77, .15), stagger=.014, shrink=.24, thick=.050, rim=.014, name='tail', tris=130, skin=quill,
                      outline=lambda L: [(.012, 0), (.040, L * .22), (.066, L * .52), (.070, L * .76), (.046, L * .945), (0, L)]))
    m.add(bird_foot((.12, -.035, 0), size=.125, r=.022, leg_r=.022, knee=(.115, -.01, .175), toes=3, spread=34,
                    yaw=10, back=True, col=ORANGE, bone='leg.L', tris=200, island=True, name='foot.L'), both=True)
    tex_dense(m, {'foot*': .35, 'tail*': .5, 'wing*': .80, 'crest': .4})
    return clip_tweak(m, flight)
