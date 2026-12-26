# 黄昏蝠：圆滚滚的灰色小蝙蝠，浅色的脸连着肚皮，一对尖耳朵，两只张开的大翅膀，咧嘴笑露一颗小尖牙，身上几点橙色斑
from kit import *
from mons.buzzbee import X, Y, Z, air_hooks, follow, spread

WING = {}


def fly_bat(turn, t):
    """身子往前趴着飞：翼膜翻平、指骨那条边朝前，大幅扇，翼尖慢半拍"""
    pitch = .80 + .06 * math.sin(t - .8)
    turn('root', loc=(0, .18, .25 - .05 * math.cos(t)))
    turn('body', (X, pitch))
    turn('head', (X, -pitch * .88))
    turn('tail1', (X, -.45 + .16 * math.sin(t - 1.2)))
    off = follow((.12, -.02, .14), (0, 0, .10), pitch)
    for side, s in (('L', 1), ('R', -1)):
        d0, n0 = WING['d'], WING['n']
        axis, ang = spread((s * d0[0], d0[1], d0[2]), (s * n0[0], n0[1], n0[2]), (s, .14, .06), (0, .16, -1))
        up = .14 + .55 * math.sin(t)
        # 身子趴下去以后肩膀正好顶在脸颊上，翅根往背后挪 .10、往上 .02（按趴下去的角度折回身子的方向）
        back = (0, .10 * math.cos(pitch) + .02 * math.sin(pitch), -.10 * math.sin(pitch) + .02 * math.cos(pitch))
        turn('wing.' + side, (axis, ang), (Z, s * .12 * math.cos(t)), (Y, -s * up), (X, -pitch), loc=back, scale=(1.30, 1.30, 1.30))
        from mathutils import Vector
        d = Vector((s * d0[0], d0[1], d0[2])).normalized()
        cross = tuple(Vector((s * n0[0], n0[1], n0[2])).cross(d).normalized())
        # 这只翻过来以后羽面朝下，正角度是往背后＝往上弯
        turn('wing.tip' + side, (cross, .48 * math.sin(t - 1.05)))
        turn('arm.' + side, (X, .55 + .07 * math.sin(t - 1)))
        turn('leg.' + side, (X, pitch + .45 + .07 * math.sin(t - 1.3)), loc=off)
        turn('ear.' + side, (X, -.20 + .10 * math.sin(t - 1.5)))

GRAY, DARK, DEEP, LIGHT, INK = '#56676f', '#3b4854', '#2a343d', '#cdd4da', '#1a2b36'
LILAC, MEMB, MEMB_L, EAR_IN, SPOT = '#a1a3b4', '#53646c', '#7a8c96', '#a08d9b', '#cb7566'

# 浅色的脸和肚皮连成一片（一半，从下往上）：肚皮 → 脖子 → 腮帮子 → 两眼周围 → 额头中间灰色往下一个尖
MASK = [(0, .07), (.12, .085), (.19, .15), (.218, .28), (.208, .42), (.175, .525), (.152, .575, 1), (.19, .61), (.212, .675),
        (.196, .75), (.148, .792), (.095, .788), (.052, .758), (0, .728, 1)]


def build():
    m = Mon('duskbat', gait='fly', energy=1.1, wing_speed=1.15, ear_soft=.5, attack_style='wing', habit='ear_flick')
    m.bone('body', None, (0, 0, .10), (0, 0, .56))
    m.bone('head', 'body', (0, 0, .56), (0, 0, .93))
    m.bone('arm.L', 'body', (.24, -.04, .52), (.31, -.07, .27), both=True)
    m.bone('leg.L', None, (.12, -.02, .14), (.12, -.04, 0), both=True)
    m.bone('ear.L', 'head', (.13, .0, .85), (.21, .0, 1.06), both=True)
    m.bone('tail1', 'body', (0, .22, .16), (.07, .34, .13))

    # 身体：胖胖的梨形 + 圆脑袋 + 两只小圆脚
    c = Clay(k=.045)
    c.bean([(.03, 0, 0), (.08, .19, .18, 0), (.20, .262, .246, -.005), (.35, .276, .258, -.01), (.48, .258, .245, -.01),
            (.555, .222, .212, -.01), (.605, .20, .19, -.01), (.68, 0, 0)], bones=['body', 'head'], name='torso')
    c.ell((0, -.01, .76), (.26, .22, .19), bone='head', k=.04, name='head')                 # 头比脖子宽出一圈
    c.ell((.13, -.075, .05), (.08, .10, .055), bone='leg.L', k=.03, both=True, name='foot.L')
    front = [c.prim_id('torso'), c.prim_id('head')]
    feet = [c.prim_id('foot.L'), c.prim_id('foot.R')]
    skin = Skin(GRAY,
                gradient(DARK, axis=(0, 0, 1), lo=.30, hi=.05, alpha=.4),
                patch(LIGHT, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.02, prim=front),
                patch(LILAC, shape='front', c=(0, 0, 0), depth=.02, prim=front, alpha=.9,                         # 肚皮下面一道紫灰
                      poly=smooth_poly([(0, .07), (.12, .085), (.19, .15), (.205, .21), (.12, .19), (0, .185)], sym=True)),
                patch(LILAC, shape='front', c=(0, 0, 0), depth=.02, prim=front, alpha=.45,                        # 下巴底下一道月牙形的影子
                      poly=smooth_poly([(0, .542), (.07, .548), (.12, .572, 1), (.07, .566), (0, .562)], sym=True)),
                prim_color(feet, DARK),
                spots(SPOT, pts=[(-.12, -.12, .875, .022), (-.035, -.15, .895, .016), (.18, -.12, .67, .02), (.195, -.09, .635, .015),
                                 (.262, -.05, .33, .02), (.268, .0, .375, .017), (.252, .05, .42, .015)], both=False))   # +X 身侧三点
    body = m.add(c.build('body', skin, tris=1800, face=False))

    # 脸：圆眼睛、小鼻子、咧嘴笑带一颗尖牙
    face(m, body, style='round', eye='shiny', at=(0, -.215, .73), size=(.083, .097), gap=.098, iris='#1a2b36', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=LIGHT, lid_col=GRAY)
    m.add(face_draw(body, (0, -.245, .665), [
        ('fill', [(-.014, .026), (.014, .026), (0, .012)], INK),
        ('line', [(-.058, .012), (-.032, -.012), (-.008, -.004), (0, .0), (.008, -.004), (.032, -.012), (.058, .012)], .0085, INK),
        ('fill', [(.016, -.008), (.034, -.012), (.027, -.036)], '#ffffff'),
        ('line', [(.016, -.008), (.027, -.036), (.034, -.012)], .0035, INK, .0)]))

    # 耳朵：又高又尖，里面粉灰
    ear = Puff([(.075, 0), (.075, .07), (.055, .14), (.025, .19), (0, .205)], sym=True, at=(.13, .0, .835), dir=(.36, 0, 1),
               face=(0, -1, .05), thick=.042, rim=.011, cup=.024, bend=-6, size=1.18)
    m.add(ear.part('ear.L', Skin(GRAY, ear.fill(EAR_IN, [(.045, .02), (.04, .09), (.02, .15), (0, .17), (-.02, .15), (-.04, .09),
                                                         (-.045, .02)], sides='front'),
                                 ear.edge(DARK, .008, alpha=.5)), bone='ear.L', tris=130), both=True)

    # 翅膀（两节：wing.L 肩 → 腕，wing.tipL 腕 → 翼尖）：从肩膀往两边张开、往后掠 26°、兜起来，上沿是骨头、下沿一弯一弯，中间几根指骨
    wrist, tipp = (-.165, .18), (.12, .40)
    p2, p3, join = (.18, .255), (.16, .16), (.12, .065)
    out = [(-.05, -.01), (-.11, .06), (-.15, .12), (wrist[0], wrist[1], 1), (-.13, .27), (-.04, .35)]
    out += scallop(tipp, p2, 1, .045) + scallop(p2, p3, 1, .04) + scallop(p3, join, 1, .03)
    out += [(join[0], join[1], 1), (.06, .02), (.0, -.015)]
    sw = math.radians(26)
    d = unit((math.cos(sw), math.sin(sw), .34))
    w = Puff(out, at=(.20, .045, .62), dir=d, face=(math.sin(sw), -math.cos(sw), 0), thick=.024, rim=.008, cup=-.032, bend=4,
             size=1.4)
    m.bone('wing.L', 'body', w.at(-.05, 0), w.at(*wrist), both=True)
    m.bone('wing.tipL', 'wing.L', w.at(*wrist), w.at(*tipp))
    m.bone('wing.tipR', 'wing.R', mirror(w.at(*wrist)), mirror(w.at(*tipp)))
    ws = Skin(MEMB, w.fill(MEMB_L, [(-.12, .07), (-.13, .17), (.0, .30), (.10, .36), (.14, .26), (.13, .15), (.1, .07)], alpha=.55),
              *[w.line(DARK, [wrist, ((wrist[0] + q[0]) * .5 - .01, (wrist[1] + q[1]) * .5), q], .006) for q in (tipp, p2, p3)],
              w.edge(DEEP, .007, alpha=.7))
    add_lr(m, w.part('wing.L', ws, bones=['wing.L', 'wing.tipL'], tris=300))
    # 上沿的骨头：肩 → 腕 → 翼尖；根从肩膀里面长出来（细一点、埋进去，不露一截断头）
    a = Clay(k=.01)
    a.tube([w.at(-.02, -.035), w.at(-.07, .0), w.at(-.12, .07), w.at(*wrist), w.at(-.12, .28), w.at(-.03, .355), w.at(*tipp)],
           r=[.014, .022, .024, .022, .016, .012, .006], bones=['wing.L', 'wing.tipL'], name='arm')
    a.ell(tuple(w.at(wrist[0] - .012, wrist[1])), .022, bones=['wing.L', 'wing.tipL'], name='claw')
    ap = a.build('wingbone.L', Skin(DARK, prim_color(a.prim_id('claw'), DEEP)), tris=140, voxel=.005, face=False, sym=False)
    WING['d'], WING['n'] = tuple(w.M[:, 1]), tuple(w.M[:, 2])
    add_lr(m, one_island(ap, ang=50))                                  # 细骨头整块展开，导出装箱快

    # 小手：垂在身体两边
    m.add(limb(body, [(.225, -.04, .53), (.29, -.07, .43), (.32, -.095, .34), (.32, -.10, .28)], r=[.05, .056, .056, .052],
               bone='arm.L', skin=Skin(GRAY, gradient(DARK, axis=(0, 0, 1), lo=.36, hi=.26, alpha=.5)), tris=200), both=True)
    # 小尾巴
    m.add(limb(body, [(0, .21, .17), (.05, .30, .14), (.09, .36, .16)], r=[.05, .036, .02], bone='tail1', skin=Skin(GRAY),
               tris=100, name='tail'))
    return air_hooks(m, {'fly': (24, fly_bat)})
