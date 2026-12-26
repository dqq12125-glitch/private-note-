# 冰晶鸟：圆滚滚的冰蓝猫头鹰，奶白心形脸，头顶一排冰晶冠，后脑和背上往后斜着冒冰晶，身后往 -X 那边竖起一把带紫斑的长尾羽扇
from kit import *
from mons.buzzbee import X, Y, Z, air_hooks, follow, spread, split_wing, tip_bone

WING = {}           # 建模时记下收着的翅膀朝哪（长轴、羽面法线），飞的时候按它张开


def airborne(turn, t, flap):
    """身子放平往前飞：翅膀从身侧翻出来张开（放大到 1.3 倍），翅尖慢半拍；尾羽扇往后放平"""
    pitch = .80 + (.05 if flap else .015) * math.sin(t - .6)
    turn('root', loc=(0, .22, .30 - (.04 * math.cos(t) if flap else -.016 * math.sin(t))))
    turn('body', (X, pitch))
    turn('head', (X, -pitch * .55), loc=(0, -.036, .008))     # 脖子那圈一半跟身子，头转太多眼睛会陷进脸里
    turn('tail1', (X, -1.78 + (.11 if flap else .03) * math.sin(t - .9)))
    hip = (.085, -.01, .14)
    off = follow(hip, (0, 0, .12), pitch)
    for side, s in (('L', 1), ('R', -1)):
        d0, n0 = WING['d'], WING['n']
        axis, ang = spread((s * d0[0], d0[1], d0[2]), (s * n0[0], n0[1], n0[2]), (s, .16, .06), (s * .05, -.22, 1))
        up = .14 + .55 * math.sin(t) if flap else .16 + .025 * math.sin(t)
        turn('wing.' + side, (axis, ang), (Z, s * (.10 * math.cos(t) if flap else .06)), (Y, -s * up), (X, -pitch),
             scale=(1.3, 1.3, 1.3))
        # 外节绕翅膀自己的横轴弯：正角度是往羽面背后（下面）弯
        from mathutils import Vector
        d = Vector((s * d0[0], d0[1], d0[2])).normalized()
        cross = tuple(Vector((s * n0[0], n0[1], n0[2])).cross(d).normalized())
        turn('wing.tip' + side, (cross, -.42 * math.sin(t - 1.05) if flap else -.10 - .02 * math.sin(t - .8)))
        turn('leg.' + side, (X, pitch + .55 + .06 * math.sin(t - 1)), loc=off)
        turn('toe.' + side, (X, .5))

BLUE, BLUE_D, INK, CREAM, GRAY = '#aae2f6', '#84b7d7', '#1c4a64', '#f2f3e3', '#ced2d6'
PURPLE, GRAY_B, ICE, ICE_D, ICE_L = '#8576cb', '#a3abbd', '#9fd6f2', '#4f8fc4', '#f0fbff'

# 脸（一半，从下往上）：下巴 → 脸颊 → 上面两团，中间蓝色往下一个尖
FACE = [(0, .545), (.08, .55), (.15, .57), (.198, .61), (.215, .665), (.20, .735), (.16, .79), (.105, .805), (.06, .79),
        (.028, .75), (0, .712, 1)]
# 肚皮（一半）
BELLY = [(0, .15), (.10, .155), (.17, .19), (.205, .26), (.21, .34), (.19, .41), (.14, .455), (.07, .474), (0, .478)]


def build():
    m = Mon('crystalowl', gait='bird', energy=.85, wing_speed=.9, tail_wag=.6, attack_style='wing', habit='look',
            level_feet=('walk', 'run'))
    m.bone('body', None, (0, 0, .12), (0, 0, .52))
    m.bone('head', 'body', (0, 0, .52), (0, 0, .86))
    m.bone('wing.L', 'body', (.21, -.01, .53), (.30, .30, .22), both=True)
    m.bone('leg.L', None, (.085, -.01, .14), (.09, -.03, 0), both=True)
    m.bone('toe.L', 'leg.L', (.09, -.03, 0), (.09, -.12, 0), both=True)
    m.bone('tail1', 'body', (0, .19, .34), (-.1, .32, .66))

    # 身体：一个圆蛋，头和身子连着，脖子那里稍微收一点
    c = Clay(k=.045)
    c.bean([(.115, 0, 0), (.16, .18, .17, 0), (.25, .245, .235, -.005), (.36, .26, .25, -.01), (.46, .245, .235, -.01),
            (.545, .215, .205, -.012), (.635, .232, .22, -.014), (.72, .22, .205, -.014), (.80, .168, .155, -.01), (.87, 0, 0)],
           bones=['body', 'head'], name='torso')
    c.ell((.09, -.0, .13), (.055, .055, .065), bone='leg.L', k=.03, both=True, name='thigh')
    front = [c.prim_id('torso')]
    skin = Skin(BLUE,
                gradient(BLUE_D, axis=(0, .4, -1), lo=-.25, hi=.05, alpha=.55),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(FACE, sym=True), depth=.02, prim=front),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(BELLY, sym=True), depth=.02, prim=front),
                patch(GRAY, shape='front', c=(0, 0, 0), depth=.02, prim=front, alpha=.8,                            # 肚皮下面一道灰
                      poly=smooth_poly([(0, .15), (.10, .155), (.17, .19), (.20, .24), (.12, .225), (0, .22)], sym=True)),
                spots(PURPLE, pts=[(.15, -.10, .79, .028), (.20, -.02, .725, .022), (.21, .07, .79, .02), (.09, .16, .74, .024),
                                   (.17, .15, .56, .028), (.07, .21, .50, .022)], stretch=(1, 1, 1.35), prim=front))
    body = m.add(c.build('body', skin, tris=1350, face=False))

    # 脸：深蓝的圆眼睛 + 小小的蓝喙
    face(m, body, style='bead', at=(0, -.22, .675), size=(.078, .088), gap=.10, iris=INK, pupil='#0e2533', rim=INK,
         mouth=None, cheek=None, skin_col=CREAM)
    m.add(one_island(beak((0, -.228, .61), dir=(0, -1, -.7), length=.058, w=.04, h=.034, hook=.6, lower=.3, col=BLUE_D,
                lower_col='#5f8fb0', tris=100), ang=50))

    # 头顶一排冰晶冠（中间最高，往两边低下去、往外歪）
    for k, (x, hh, tilt) in enumerate([(0, .19, 0), (.08, .14, .35), (-.08, .13, -.35), (.15, .095, .8), (-.15, .09, -.8),
                                       (.03, .10, .1)]):
        p, n = surface_at(body, (x * .6, .03 if k == 5 else .0, .7), (x * 2.2, .5 if k == 5 else 0, 1))
        d = unit((tilt, .35 if k == 5 else .1, 1))
        m.add(crystal(np.asarray(p) - np.asarray(n) * .014, d, h=hh, r=hh * .33, sides=5, tip=.3, col=ICE, dark=ICE_D,
                      light=ICE_L, spin=13 * k, bone='head', island=True, name=f'crown{k}'))

    # 后脑和背上往后斜着冒出来的冰晶（往后倒 45° 左右）
    for k, (x, z, hh, d, bn) in enumerate([(0, .70, .20, (0, 1, 1), 'head'), (.07, .64, .16, (.4, 1, .9), 'head'),
                                           (-.07, .64, .155, (-.4, 1, .9), 'head'), (0, .82, .14, (0, .85, 1), 'head'),
                                           (.045, .60, .14, (.25, 1, .75), 'body')]):
        p, n = surface_at(body, (0, 0, z), (x * 4, 1, 0))
        m.add(crystal(np.asarray(p) - np.asarray(n) * .012, unit(d), h=hh, r=hh * .3, sides=5, tip=.32, col=ICE, dark=ICE_D,
                      light=ICE_L, spin=21 * k, bone=bn, island=True, name=f'spike{k}'))

    # 翅膀：收在两边，一层层的羽毛
    out = [(.045, -.01), (.09, .05), (.105, .14), (.09, .23), (.06, .30, 1)]
    out += scallop((.06, .30), (-.085, .36), 4, .03, tip='point', lean=.12)
    out += [(-.085, .36, 1), (-.10, .25), (-.085, .13), (-.045, .02)]
    wp, wn = surface_at(body, (0, 0, .55), (1, -.1, 0))
    wf = unit(np.asarray(wn) + (0, .05, .2))
    w = Puff(out, at=wp + np.asarray(wn) * .012, dir=unit((.18, 1, -.62)), face=wf, thick=.06, rim=.013, cup=-.075, bend=-20,
             size=1.3)                                                        # 往后包着身子、兜起来
    wskin = Skin(BLUE_D, w.fill(BLUE, [(.09, -.01), (.10, .14), (.04, .2), (-.05, .19), (-.09, .12), (-.06, .0)]),
                 w.fill(ICE_L, [(.07, .0), (.08, .07), (.02, .09), (-.05, .07), (-.05, .0)], alpha=.5),
                 *[w.line(INK, [(.095 - .01 * k, .06 + .055 * k), (.05, .085 + .055 * k), (.01, .07 + .055 * k), (-.035, .09 + .055 * k),
                                (-.075, .075 + .055 * k)], .004) for k in range(3)],           # 三排尖羽
                 *[w.line(INK, [(x0, .22), (x0 - .03, .34)], .004) for x0 in (.04, 0, -.04)],
                 w.fill(PURPLE, [(-.02, .11), (.0, .125), (-.01, .145), (-.035, .13)], alpha=.9),
                 w.edge(INK, .006, alpha=.5))
    wing = w.part('wing.L', wskin, bone='wing.L', tris=240)
    # 两节：过了中段归 wing.tipL（收着的样子一点没动）
    WING['d'], WING['n'] = tuple(w.M[:, 1]), tuple(w.M[:, 2])
    split_wing(wing, w.local(wing.v)[1] / w.len, 'wing.tipL', wrist=.52, soft=.2)
    tip_bone(m, 'wing.tipL', w.at(0, w.len * .52), w.at(0, w.len * .95))
    add_lr(m, wing)

    # 尾羽扇：从屁股后面竖起来、往 -X 那边歪（扇面朝左前方，原画那个角度看是整把张开的），张开 ±32°，一前一后错开、各自转一点，蓝灰两色相间，尖上一颗紫斑
    def fskin(k, f, L):
        col = BLUE if k % 2 == 0 else GRAY
        return Skin(col, f.fill(GRAY_B if k % 2 else BLUE_D, [(.012, .02), (.03, L * .5), (0, L * .7), (-.03, L * .5), (-.012, .02)],
                                alpha=.55),
                    f.line(INK, [(0, .03), (0, L * .9)], .0035),
                    f.fill(PURPLE, [(0, L * .62), (.022, L * .70), (0, L * .80), (-.022, L * .70)]),
                    f.edge(INK, .005, alpha=.6))
    m.add(feather_fan((-.03, .2, .37), n=7, spread=66, length=.54, width=.062, aim=(-.4, .5, 1), face=(.7, .7, -.15), shrink=.15,
                       stagger=.016, twist=16, cup=-.016, bend=-10, thick=.03, rim=.01, bone='tail1', skin=fskin, tris=72,
                       name='fan'))

    # 脚：蓝色的三个脚趾
    m.add(bird_foot((.09, -.03, 0), size=.08, r=.022, knee=(.09, -.01, .15), toes=3, spread=30, yaw=8, back=True,
                     col=BLUE_D, skin=Skin(BLUE_D, tip('#6f9fc2', start=.7, by='axis', axis=(0, -1, 0), lo=-.04, hi=.06)),
                     bone='leg.L', toe_bone='toe.L', tris=130, island=True, name='foot.L'), both=True)
    return air_hooks(m, {'fly': (24, lambda turn, t: airborne(turn, t, True)),
                         'glide': (36, lambda turn, t: airborne(turn, t, False))}, new=('wing.tipL',))
