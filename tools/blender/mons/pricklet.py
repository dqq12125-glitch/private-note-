# 小仙刺，额头三簇肉叶，黄斑沿梨形身子绕到背后
from kit import *
from kit.parts import _tube_mesh, _wrap_part

GREEN, LEAF, LIGHT, MILK = '#76be70', '#579d5e', '#a9e18b', '#e5f7e6'
INK, GOLD, ROOT = '#365d38', '#ffdb5f', '#aba56b'
MASK = [(0, .092), (.132, .11), (.231, .164), (.255, .296), (.221, .425),
        (.181, .487), (.216, .548), (.217, .634), (.177, .695), (.113, .729),
        (.062, .715), (0, .682)]


def crown(m, at, ray, side):
    # 叶尖错开，向后微卷。浅绿叶缘和深色折痕绕过厚边
    shape = [(-.088, -.041), (-.109, .041), (-.08, .126, 1), (-.052, .055, 1),
             (-.022, .129), (.073, .19, 1), (.063, .134), (.026, .078, 1),
             (.09, .112), (.158, .124, 1), (.08, .043), (.004, -.018)]
    p = Puff(shape, at=at, dir=ray, face=(.58 if side else 0, -1, .12),
             thick=.088, rim=.014, bend=12, size=.91 if side else 1.14)
    bone = 'ear.L' if side else 'head'
    if side:
        m.bone(bone, 'head', p.at(0, 0), p.at(.034, .11), both=True)
    skin = Skin(GREEN, p.edge(LIGHT, .014), p.line(LEAF, [(-.05, .048), (-.06, .082), (-.08, .12)], .011),
                p.line(LEAF, [(.02, .066), (.053, .125), (.075, .185)], .013))
    m.add(flat_decal(p.part('sprig.L' if side else 'crown', skin, bone=bone,
                            tris=283 if side else 369), p, res=88), both=side)


def build():
    m = Mon('pricklet', gait='biped', energy=.94, heaviness=1.22, level_feet=True,
            habit='look', ear_soft=1.02, plant=True, attack_style='lunge')
    m.bone('body', None, (0, 0, .134), (0, 0, .485))
    m.bone('head', 'body', (0, 0, .485), (0, 0, .83))
    m.bone('leg.L', None, (.175, 0, .155), (.178, -.014, 0), both=True)
    m.bone('toe.L', 'leg.L', (.178, -.014, 0), (.178, -.155, 0), both=True)
    arm = [(.263, -.084, .485), (.313, -.149, .403), (.292, -.219, .336)]
    m.bone('arm.L', 'body', arm[0], arm[-1], both=True)
    c = Clay(k=.03)
    c.bean([(.086, 0, 0), (.353, .368, .338), (.416, .36, .337), (.56, .318, .298),
            (.592, .31, .289), (.842, 0, 0)], bones=['body', 'head'], name='pear')
    dots = surf_line(c, (0, 0, .464), [
        (-.059, -.19, .803, .024), (.052, -.226, .766, .026), (.115, -.111, .82, .041),
        (.298, -.1, .644, .054), (.309, -.151, .532, .03), (.358, .05, .438, .064),
        (.338, -.01, .245, .078), (.265, .144, .655, .029), (.226, .255, .365, .043),
        (.119, .299, .534, .071), (.013, .19, .772, .041), (-.154, .251, .65, .061),
        (-.078, .319, .385, .032), (-.183, .248, .248, .071), (-.319, .123, .497, .052),
        (-.299, -.133, .527, .039), (-.3, -.036, .267, .054), (-.223, -.094, .721, .041)])
    skin = Skin(GREEN, gradient(LEAF, axis=(0, 0, -1), lo=-.43, hi=-.09),
                spots(GOLD, dots, both=False, stretch=(1, 1, 1.14)),
                patch(MILK, shape='front', c=(0, 0, 0), depth=.02, poly=smooth_poly(MASK, sym=True)))
    body = m.add(c.build('body', skin, tris=1810, face=False))
    # 嘴以上随头转，圆肚用一整段渐变承接低头和受击
    tilt = smoothstep(.186, .52, body.v[:, 2])
    body.w = {'body': 1-tilt, 'head': tilt}
    m.add(limb(body, arm, r=[.054, .071, .069], skin=Skin(GREEN, gradient(LEAF, by='u', lo=.46, hi=1)),
               bone='arm.L', tris=230), both=True)
    for i in (-1, 0, 1):
        a = (.289+.032*i, -.234, .312)
        b = (.255+.05*i, -.266, .229+.019*abs(i))
        claw = _wrap_part(f'claw{i}.L', *_tube_mesh([a, b], [.026, .005], segs=6, samples=2, round_cap=0),
                          Skin(ROOT, tip('#e1d693', start=.67)), bone='arm.L')
        m.add(strip_decal(claw), both=True)
    m.add(bird_foot((.178, -.014, 0), size=.144, r=.025, leg_r=.049, knee=(.175, 0, .158),
                    toes=3, spread=43, yaw=11, back=True, col=ROOT, bone='leg.L',
                    toe_bone='toe.L', tris=323, island=True, name='foot.L'), both=True)
    face(m, body, style='bead', at=(0, -.289, .616), size=(.071, .098), gap=.111,
         iris='#a4d88c', pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=MILK)
    m.add(face_draw(body, (0, -.302, .558), [
        ('line', [(-.048, -.004), (-.029, -.02), (0, -.026), (.026, -.021), (.048, -.003)], .011, INK),
        ('oval', (0, .035, .021, .012), INK), ('oval', (0, .036, .015, .006), ROOT)], offset=.0042))
    crown(m, (0, -.142, .79), (.16, .32, 1), False)
    crown(m, (.176, -.036, .742), (.42, .27, .89), True)
    # 扑出去时叶子压低，下巴仍朝前
    def dive(cw):
        if cw.name == 'attack':
            for f in range(1, cw.span+2):
                add_turn(cw, 'head', f, (1, 0, 0), -18*np.sin((f-1)*np.pi/cw.span)**5)
    return clip_tweak(m, dive)

