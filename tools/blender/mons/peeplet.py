# 啾啾雀：圆滚滚的小麻雀邮差，戴歪的蓝邮差帽、头上和翅膀上几颗小齿轮、斜挎一个邮包
from kit import *
from kit.bird import _extrude

# 颜色比原画略亮、略饱和一点：小尺寸（96px）下不发灰
BROWN, SHADE, DARK, CREAM, INK = '#bf9684', '#9a6d5e', '#66493a', '#fff3da', '#38251b'
WING, WING_D, BEAK, BEAK_D, FOOT = '#a07462', '#6e5044', '#f47a4e', '#d45c3c', '#ee8a66'
CAP, CAP_D, VISOR, GOLD = '#56719c', '#3a4a66', '#2b3244', '#e0ac4a'
BAG, BAG_F, STRAP = '#9a8264', '#85694f', '#7a6650'

# 肚皮的奶白（一半，从下往上），上沿中间凹一下、两边两团
MASK = [(0, .15), (.12, .162), (.195, .205), (.232, .28), (.234, .37), (.212, .455), (.165, .515),
        (.108, .548), (.056, .542), (0, .515, 1)]
# 背上深色的一块（从背后看，一半）：下沿一排羽尖
BACK = [(0, .40), (.035, .43), (.07, .405, 1), (.11, .44), (.15, .42, 1), (.19, .46), (.235, .45, 1), (.27, .52), (.27, .62),
        (.22, .73), (.12, .79), (0, .81)]


def build():
    m = Mon('peeplet', gait='bird', energy=1.15, wing_speed=1.1, attack_style='lunge', habit='look', level_feet=True)
    m.bone('body', None, (0, 0, .16), (0, 0, .55))
    m.bone('head', 'body', (0, 0, .55), (0, 0, .90))
    m.bone('leg.L', None, (.09, -.01, .20), (.09, -.03, 0), both=True)
    m.bone('toe.L', 'leg.L', (.09, -.03, 0), (.09, -.13, 0), both=True)
    m.bone('tail1', 'body', (0, .22, .24), (0, .40, .34))

    # 身体：圆滚滚的蛋形，头和身子连在一起；肚子底下抬高，露出细细的橙色腿
    c = Clay(k=.04)
    c.bean([(.135, 0, 0), (.18, .205, .195, 0), (.25, .29, .27, -.005), (.36, .318, .292, -.01), (.48, .298, .278, -.01),
            (.56, .262, .250, -.012), (.62, .240, .232, -.012), (.70, .200, .196, -.01), (.80, 0, 0)],
           bones=['body', 'head'], name='torso')
    c.ell((0, -.012, .705), (.255, .225, .175), bone='head', k=.035, name='head')     # 圆圆的大脑袋（比身子窄不了多少）
    front = [c.prim_id('torso'), c.prim_id('head')]
    skin = Skin(BROWN,
                gradient(SHADE, axis=(0, 0, 1), lo=.34, hi=.08, alpha=.5),                                   # 下半身深一点
                patch(SHADE, shape='front', c=(0, 0, 0), depth=.02, prim=front, alpha=.75,                     # 脑袋下面一圈影子
                      poly=smooth_poly([(0, .50), (.20, .47), (.29, .53), (.25, .585), (.17, .60), (.09, .592), (0, .587)], sym=True)),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.02, prim=front),
                patch(SHADE, shape='front', dir=(0, 1, 0), c=(0, 0, 0), depth=.02, prim=front, alpha=.7,          # 背上深一块，下沿是羽尖
                      poly=smooth_poly(BACK, sym=True)))
    body = m.add(c.build('body', skin, tris=1250, face=False))

    # 脸：小豆眼 + 短短的橙色三角喙
    face(m, body, style='bead', at=(0, -.25, .705), size=(.056, .074), gap=.112, iris='#7a4a30', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=BROWN)
    m.add(one_island(beak((0, -.212, .642), dir=(0, -1, -.4), length=.082, w=.08, h=.038, lower=.62, col=BEAK, lower_col=BEAK_D,
                           tris=150), ang=50))                         # 小零件整块展开，导出装箱快

    # 翅膀（两节）：根在身子两侧偏后，尖往后下收，下面四根羽尖
    out = [(.03, -.01), (.08, .04), (.098, .12), (.09, .20, 1)]
    out += scallop((.09, .20), (-.09, .31), 4, .03, lean=.15)
    out += [(-.09, .31, 1), (-.095, .22), (-.08, .11), (-.045, .02)]
    wp, wn = surface_at(body, (0, 0, .555), (1, -.07, 0))
    wf = unit(np.asarray(wn) + (0, -.25, .15))
    wd = unit((wn[0] * .3, .42, -1))
    w = Puff(out, at=wp + wn * .014, dir=wd, face=wf, thick=.06, rim=.013, cup=-.045, bend=-18, size=1.2)
    wskin = Skin(WING, w.fill(BROWN, [(.075, .0), (.085, .09), (.03, .135), (-.06, .125), (-.065, .02)], alpha=.85),
                 w.line(WING_D, [(.06, .145), (0, .175), (-.06, .165)], .0055),
                 w.line(WING_D, [(.045, .215), (.025, .27)], .005), w.line(WING_D, [(0, .23), (-.015, .285)], .005),
                 w.line(WING_D, [(-.045, .24), (-.06, .30)], .005), w.edge(WING_D, .007, alpha=.55))
    wing = bird_wing(m, w, wskin, wrist=.5, soft=.16, tris=200)

    # 尾巴：背后往上翘起三根兜着的尾羽，捏成一把小扇子
    m.add(feather_fan((0, .225, .27), n=3, spread=46, length=.19, width=.05, aim=(0, 1, .8), face=(0, -.62, .78), shrink=.18,
                       stagger=.01, twist=16, cup=-.016, bend=12, thick=.03, rim=.01,
                       skin=lambda i, pf, L: Skin(WING, pf.line(WING_D, [(0, .02), (0, L * .82)], .0045),
                                                  pf.edge(WING_D, .007, alpha=.5)), tris=56, name='tail'))

    # 脚：露出来的细橙腿 + 三个长一点的前趾；脚趾跟 toe 骨头走，走路时脚掌平贴地面
    m.add(bird_foot((.09, -.03, 0), size=.10, r=.017, leg_r=.016, knee=(.09, -.01, .20), toes=3, spread=30, yaw=8, back=True,
                     col=FOOT, bone='leg.L', toe_bone='toe.L', tris=150, island=True, name='foot.L'), both=True)

    # 帽子（邮差的大檐帽）：深色帽圈箍在头顶 + 一圈帽墙 + 往外撑一点的帽顶，前面一块黑帽檐往前伸、往下压一点
    cap = Clay(k=.008)
    cap.disc((.015, -.03, .872), (.152, .138), .036, axis=(0, -.08, 1), bone='head', name='band')
    cap.disc((.015, -.035, .915), (.165, .152), .06, axis=(.06, -.1, 1), bone='head', name='wall')
    cap.ell((.02, -.04, .952), (.182, .168, .04), rot=(-8, 5, 0), bone='head', name='crown')

    def visor(P):
        x, y, z = P[..., 0] - .015, P[..., 1] + .03, P[..., 2]
        e = (np.sqrt((x / .15) ** 2 + (y / .215) ** 2) - 1) * .15
        d2 = np.maximum(e, y + .11)                            # 只要前面那块
        return _extrude(d2, z - (.866 - .3 * np.maximum(-.11 - y, 0)), -.006, .006, .005)
    cap.sdf(visor, ((-.2, -.3, .78), (.2, -.05, .92)), bone='head', crease=.6, name='visor')
    cap.ell((.155, -.06, .872), (.016, .016, .016), bone='head', name='button')
    cap_skin = Skin(CAP, gradient_dark(CAP_D), prim_color(cap.prim_id('band'), CAP_D), prim_color(cap.prim_id('visor'), VISOR),
                    prim_color(cap.prim_id('button'), GOLD))
    capp = cap.build('cap', cap_skin, tris=260, voxel=.0045, face=False, sym=False)
    capp.bone, capp.w = 'head', None
    m.add(one_island(capp, ang=50))
    # 帽徽：一颗竖着朝前的小齿轮，贴在帽墙正前面
    m.add(gear((.015, -.19, .928), unit((0, -1, .15)), size=.056, teeth=7, sink=.4, bone='head', name='gear_cap'))

    # 头上的两颗齿轮（+X 那边，挨着帽子）
    for i, (x, z, s, sp) in enumerate([(.12, .80, .10, 0), (.19, .725, .075, 14)]):
        p, n = surface_at(body, (0, 0, z), (x * 4.5, -1 + abs(x) * 2.4, 0))
        m.add(gear(p, n, size=s, teeth=8 if i == 0 else 7, spin=sp, bone='head', name=f'gear_h{i}'))

    # 翅膀上的两颗（-X 那只）：在 +X 的翅膀上算好位置，再翻过去
    for i, (xx, yy, s) in enumerate([(.02, .085, .08), (.055, .15, .052)]):
        p, n = surface_at(wing, w.at(xx, yy, 0), wf)
        p = np.array([-p[0], p[1], p[2]]); n = np.array([-n[0], n[1], n[2]])
        m.add(gear(p, n, size=s, teeth=8 if i == 0 else 7, spin=10 * i, bone='wing.R', name=f'gear_w{i}'))

    # 邮包：挂在 -X 前下方，翻盖上一颗大齿轮（中间是奶白的）
    bp, bn = surface_at(body, (0, 0, .26), (-.45, -1, 0))
    bn = unit(np.asarray(bn) * np.array([1, 1, 0]))
    m.add(bag(bp - bn * .012, bn, size=(.11, .088, .036), col=BAG, flap_col=BAG_F, buckle_col=GOLD, tris=220, name='bag', island=True))
    fx = np.cross((0, 0, 1), bn); fx = unit(fx if fx[0] > 0 else -fx)
    fc = bp + bn * .074 + np.array([0, 0, .036])
    m.add(gear(fc + fx * -.02, bn, size=.08, teeth=9, hole=.52, dark=CREAM, sink=.5, name='gear_bag'))
    m.add(gear(fc + fx * .052 + np.array([0, 0, .028]), bn, size=.04, teeth=6, sink=.5, name='gear_bag2'))
    m.add(gear(fc + fx * .046 + np.array([0, 0, -.05]), bn, size=.044, teeth=6, spin=12, sink=.5, name='gear_bag3'))

    # 背带：从包的右上角斜着上到 +X 的肩膀，绕到背后再回来
    m.add(band_on(body, [bp + fx * .095 + np.array([0, 0, .07]), (.10, -.245, .42), (.20, -.18, .52), (.255, -.06, .60),
                         (.235, .10, .60), (.13, .225, .50), (0, .27, .38), (-.14, .25, .29), (-.21, .14, .26)],
                  w=.03, t=.01, n=22, segs=6, col=STRAP, name='strap'))
    return m
