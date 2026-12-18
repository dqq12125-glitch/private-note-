# 玫瑰女王：细长的红色小蜥蜴站着，头顶一朵大玫瑰 + 粉色小冠，头两边各一片叶子；肩上两根藤各开一朵小玫瑰；
# 奶白肚皮上一颗红色八角星；长尾巴尖一片大叶子；手脚尖是绿的
from kit import *

RED, DRED, INK, CREAM, GREEN, DGREEN, VEIN = '#e34759', '#ab2b43', '#671529', '#f8e5d6', '#98b956', '#779648', '#3c5928'
ROSE_SK = lambda: Skin('#e2455a', tip('#f7889a', start=.6, soft=.25), root('#a3233d', end=.3, soft=.2))
BELLY_P = [(0, .19), (.06, .20), (.095, .26), (.105, .36), (.10, .46), (.085, .53), (.06, .58), (0, .60)]


def star8(cx, cy, r_out, r_in, n=8):
    """八角星的剪影"""
    pts = []
    for i in range(2 * n):
        a = math.pi / 2 + i * math.pi / n
        rr = r_out if i % 2 == 0 else r_in
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a), 1))
    return pts


def little_crown(at):
    """额头上的粉色小冠：一条弯弯的箍 + 三个尖（尖上小圆珠）+ 中间一颗红宝石"""
    c = Clay(k=.008)
    x, y, z = at
    arc = [(x + .07 * math.sin(a), y + .03 - .055 * math.cos(a) * .55, z) for a in np.linspace(-1.1, 1.1, 7)]
    c.tube(arc, r=.011, bone='head', name='band')
    for dx, hgt in ((-.045, .028), (0, .045), (.045, .028)):
        bx = x + dx
        by = y + .03 - .055 * math.cos(math.asin(max(-1, min(1, dx / .07)))) * .55
        c.cone((bx, by, z + .005), (bx, by - .004, z + hgt), .016, .006, bone='head')
        c.ell((bx, by - .004, z + hgt + .006), .009, bone='head', name=f'pearl{dx}')
    c.ell((x, y - .028, z + .018), (.013, .008, .017), bone='head', name='gem')
    gem = c.prim_id('gem')
    p = c.build('crown', Skin('#f5d3e0', tip('#ffffff', start=.7, soft=.2, by='axis', lo=z, hi=z + .05),
                              prim_color([gem], '#d83a5c')), tris=150, voxel=.0045, face=False, sym=True)
    return wrap_decal(p, (x, y + .04, z + .015), up=(0, -1, 0))


def build():
    m = Mon('rosequeen', gait='biped', energy=1.1, tail_wag=1.1, ear_soft=1.4, attack_style='tail',
            fx=[fx_tail_attack(tails=['tail1', 'tail2'], body='body', turn=26, swing=55, lag=2)])        # 出招：拧身甩尾巴
    m.bone('body', None, (0, .02, .26), (0, 0, .55))
    m.bone('neck', 'body', (0, 0, .55), (0, -.02, .64))                                   # 脖子单独一根，头点得更软
    m.bone('head', 'neck', (0, -.02, .64), (0, -.04, .84))
    m.bone('arm.L', 'body', (.085, -.03, .53), (.13, -.08, .37), both=True)
    m.bone('leg.L', None, (.07, .01, .26), (.075, -.02, 0), both=True)
    m.bone('tail1', 'body', (0, .07, .28), (0, .24, .22))
    m.bone('tail2', 'tail1', (0, .24, .22), (0, .42, .50))
    # 肩上的藤：用 ear 骨头（软软地晃），根在肩膀后面
    vine = [(.07, .06, .55), (.13, .07, .60), (.185, .07, .66), (.215, .065, .715)]
    m.bone('ear.L', 'body', vine[0], vine[-1], both=True)

    c = Clay(k=.04)
    c.bean([(.20, 0, 0), (.26, .13, .112), (.33, .14, .115), (.43, .11, .093), (.53, .08, .072), (.61, .056, .055), (.66, 0, 0)],
           bones=['body'], name='torso')
    c.tube([(0, -.005, .55), (0, -.02, .62), (0, -.03, .66)], r=[.06, .052, .05], bones=['neck', 'head'], k=.04, name='neck')
    c.ell((0, -.03, .72), (.108, .10, .094), bone='head', k=.05, name='head')
    c.ell((0, -.10, .688), (.07, .068, .058), rot=(-8, 0, 0), bone='head', k=.05, name='snout')     # 圆一点的嘴筒
    c.tube([(.072, .0, .30), (.078, -.01, .17), (.078, -.015, .06)], r=[.085, .05, .038], bone='leg.L', k=.03, both=True, name='leg.L')
    c.ell((.075, -.04, .03), (.042, .07, .03), bone='leg.L', k=.02, both=True, name='foot.L')
    c.tube([(0, .06, .28), (0, .18, .22), (0, .29, .23), (0, .37, .30), (0, .41, .40), (0, .42, .48)],
           r=[.07, .055, .042, .032, .024, .016], bones=['tail1', 'tail2'], k=.04, name='tail')

    torso, head, feet = [c.prim_id('torso')], [c.prim_id('head'), c.prim_id('snout')], [c.prim_id('foot.L'), c.prim_id('foot.R')]
    skin = Skin(RED,
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(BELLY_P, sym=True), depth=.05,
                      prim=torso + [c.prim_id('neck')]),
                patch(CREAM, shape='front', c=(0, 0, 0), depth=.06, prim=head + [c.prim_id('neck')],     # 奶白盖到两腮
                      poly=smooth_poly([(0, .55), (.045, .56), (.065, .62), (.088, .665), (.098, .70), (.08, .712), (.045, .70),
                                        (0, .694)], sym=True)),
                patch(CREAM, shape='ell', c=(0, .26, .17), r=(.06, .14, .05), prim=[c.prim_id('tail')], alpha=.9),
                patch(RED, shape='front', c=(0, 0, 0), poly=star8(0, .45, .055, .022), depth=.08, prim=torso,
                      edge_col=DRED, edge_w=.004),
                patch(DRED, shape='ell', c=(0, .05, .62), r=(.09, .08, .08), prim=torso, alpha=.35),
                prim_color(feet, GREEN),
                tip(GREEN, start=.82, soft=.05, by='axis', axis=(0, 0, -1), lo=-.10, hi=0., prim=[c.prim_id('leg.L'), c.prim_id('leg.R')]))
    body = m.add(c.build('body', skin, tris=2250, voxel=.0075, face=False, relax=2))

    # 细胳膊，绿手
    m.add(limb(body, [(.08, -.03, .53), (.115, -.06, .45), (.13, -.085, .38)], r=[.032, .03, .028], bone='arm.L',
               skin=Skin(RED, patch(GREEN, shape='ell', c=(.133, -.095, .355), r=(.04, .04, .035))), tris=120,
               more=lambda cc: cc.ell((.133, -.095, .355), (.031, .028, .033), bone='arm.L')), both=True)

    # 脸：绿眼睛带睫毛，弯弯的笑
    face(m, body, style='lash', at=(0, -.11, .742), size=(.084, .11), gap=.066, iris='#7fa646', pupil='#2a3a12', rim=INK,
         mouth=None, cheek=None, brow=None, skin_col=RED, lash=True)
    m.add(face_draw(body, (0, -.17, .675), [
        ('line', [(-.05, .008), (-.025, -.01), (0, -.014), (.025, -.01), (.05, .008)], .006, INK)]))
    m.add(face_draw(body, (0, -.17, .703), [('oval', (-.012, 0, .004, .003), INK), ('oval', (.012, 0, .004, .003), INK)], name='nose'))

    # 头顶的大玫瑰 + 小冠
    # 玫瑰：中间卷成漩涡，三圈高高的花瓣往外张、瓣边往外卷
    m.add(rose((0, .06, .79), up=(0, -.42, 1), size=.30, bone='head', name='rose', tris=950, line=.35, th=.045,
                   spiral=(.06, .42, 2.0), core=(.25, .40, .30),
                   rings=((5, .40, 1.00, 48, 8, .22), (6, .58, .80, 44, 18, .45), (7, .76, .55, 40, 27, .6))))
    m.add(little_crown((0, -.115, .805)))
    # 头两边的叶子
    m.add(leaf_part((.08, -.01, .78), (.85, .1, .3), (0, -1, .2), length=.12, width=.07, col=GREEN, vein=VEIN, dark=DGREEN,
                    veins=2, bend=-20, bone='head', name='leaf_ear', tris=70, relax=1), both=True)

    # 肩上的藤：从肩膀后面长出来往外上弯，尖上一朵小玫瑰，藤上两片叶子；跟着 ear 骨头晃
    m.add(strip_decal(limb(body, vine, r=[.015, .013, .012, .011], bone='ear.L', name='vine', skin=Skin(DGREEN), tris=70, until=.2)), both=True)
    m.add(rose((.22, .062, .705), up=(.35, -.3, 1), size=.15, bone='ear.L', name='bud', tris=190, line=.35, th=.065,
                   spiral=(.08, .36, 1.3), core=(.30, .50, .36), rings=((5, .44, 1.15, 60, -6, .05),)), both=True)   # 花苞：瓣往里收
    for i, (t, d) in enumerate(((.35, (1, .2, -.2)), (.65, (-.3, .3, .2)))):
        a = np.asarray(vine[1]) * (1 - t) + np.asarray(vine[2]) * t
        m.add(leaf_part(tuple(a), d, (0, -1, .1), length=.075, width=.042, col=GREEN, vein=VEIN, dark=DGREEN, veins=1,
                        bend=-15, thick=.016, bone='ear.L', name=f'vleaf{i}', tris=48, relax=1), both=True)

    # 尾巴尖的大叶子
    m.add(leaf_part((0, .42, .47), (0, -.15, 1), (1, 0, 0), length=.26, width=.15, col=GREEN, vein=VEIN, dark=DGREEN,
                    veins=3, bend=-18, thick=.026, bone='tail2', name='tail_leaf', tris=110))
    return m
