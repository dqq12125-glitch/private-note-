# 聪聪枭：四只脚的小猫头鹰学者——矮墩墩的圆桶身子，大圆脑袋，金框圆眼镜，额头三颗金菱形，
# 胸口一块浅色羽毛围兜上七颗宝石，-X 肩后斜插一支铅笔，头边飘着几片碎水晶
from kit import *

BROWN, DARK, DEEP, CREAM, INK = '#a78272', '#7c574c', '#553c34', '#ede3d9', '#37251b'
LENS, GOLD, GOLD_D, TOE, COVERT = '#fed568', '#d9a43c', '#8a6330', '#d3a795', '#b8937f'
GEM, GEM_D, GEM_L, SHARD, BIB = '#ecd3a6', '#a8804f', '#fff6e2', '#e2c49c', '#d9c3b2'
PINK, WOOD = '#e8a3a8', '#e9a84e'

# 脸盘（奶白，一半，从下巴往上）：上沿两团、中间凹下去，像一颗心
DISC = [(0, .53), (.09, .545), (.16, .58), (.205, .635), (.224, .70), (.212, .77), (.168, .815), (.108, .828), (.052, .808),
        (0, .785, 1)]
# 胸口围兜（一半）：下沿一排圆羽毛尖
BIB_P = [(0, .55), (.12, .54), (.19, .49), (.215, .40), (.20, .30), (.16, .22)] + \
        [(.16 - .32 * i / 7 + (.023 if i % 2 else 0) * 0, .20 - (.022 if i % 2 else 0)) for i in range(1, 4)] + [(0, .185)]


def build():
    m = Mon('owlet', gait='quad', energy=.95, ear_soft=.6, attack_style='lunge', habit='look', faint_props='shrink')
    m.bone('body', None, (0, .14, .28), (0, .0, .32))
    m.bone('spine2', 'body', (0, .0, .32), (0, -.04, .48))
    m.bone('head', 'spine2', (0, -.04, .48), (0, -.03, .90))
    m.bone('leg.fl', None, (.13, -.11, .22), (.13, -.12, .04), both=True)
    m.bone('leg.bl', None, (.15, .14, .22), (.15, .15, .04), both=True)
    m.bone('tail1', 'body', (0, .27, .30), (0, .40, .22))
    m.bone('prop.a', None, (.30, .0, .92), (.30, .0, .97))     # 碎水晶自己飘（不跟头）；倒下时先缩没，不会转到地底下

    # 身体：矮墩墩的圆桶 + 脖子一圈蓬毛 + 大圆脑袋；腿是粗粗的毛裤
    c = Clay(k=.05)
    c.bean([(.12, 0, 0, .03), (.16, .21, .23, .03), (.23, .29, .28, .03), (.32, .31, .285, .02), (.41, .29, .26, 0),
            (.48, .24, .21, -.02), (.54, 0, 0, -.03)], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.02, .70), (.29, .225, .232), bone='head', k=.035, name='head')        # 大圆脑袋，比身子还宽一点，脖子那里收一道
    c.ell((0, .17, .44), (.17, .10, .08), bone='spine2', k=.05, name='back')                       # 背上一块鼓起
    for t, (x, y) in (('fl', (.13, -.12)), ('bl', (.15, .15))):
        c.tube([(x * .9, y, .26), (x, y - .005, .14), (x, y - .012, .055)], r=[.055, .052, .046], bone=f'leg.{t}', k=.03,
               both=True, name=f'leg.{t}')
        c.ell((x, y - .02, .085), (.06, .062, .05), bone=f'leg.{t}', k=.02, both=True, name=f'fluff.{t}')   # 脚踝上的毛蓬
    torso, head = c.prim_id('torso'), c.prim_id('head')
    legs = tuple(c.prim_id(n) for n in ('leg.fl', 'leg.fr', 'leg.bl', 'leg.br', 'fluff.fl', 'fluff.fr', 'fluff.bl', 'fluff.br'))
    # 镜片：脸的一部分，眼睛就画在镜片上
    lc, ln, lens = lens_in(c, (.115, -.2, .70), r=.09, h=.012, dir=(.2, -1, 0), crease=.15)
    skin = Skin(BROWN,
                gradient(DARK, axis=(0, 0, 1), lo=.42, hi=.12, alpha=.45),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(DISC, sym=True), depth=.02, prim=[head]),
                diamond(GOLD, at=(0, -.17, .87), size=.042, dir=(0, -1, .5), prim=[head], edge_col=GOLD_D, edge_w=.004),
                diamond(GOLD, at=(-.05, -.17, .855), size=.026, dir=(-.2, -1, .5), prim=[head], edge_col=GOLD_D, edge_w=.004),
                diamond(GOLD, at=(.05, -.17, .855), size=.026, dir=(.2, -1, .5), prim=[head], edge_col=GOLD_D, edge_w=.004),
                patch(BIB, shape='front', c=(0, 0, 0), poly=smooth_poly(BIB_P, sym=True), depth=.06, prim=[torso],
                      tuft=(.012, 22)),
                fur_strokes(DEEP, n=14, seed=5, size=.04, c=(0, .2, .38), spread=(.2, .08, .13), dir=(0, 1, .3), up=(0, 0, 1),
                            style='v', prim=[torso, c.prim_id('back')], alpha=.85),                      # 背上几道羽毛
                prim_color(legs, DARK),
                strokes(DEEP, [[(x + .02 * s, -.17, .12 + .05 * k), (x, -.18, .1 + .05 * k), (x - .02 * s, -.17, .12 + .05 * k)]
                               for x, s in ((.13, 1), (-.13, -1)) for k in range(2)], w=.004, prim=legs, alpha=.6),
                prim_color(lens, LENS))
    body = m.add(c.build('body', skin, tris=1050, face=False))

    # 脸：大圆眼睛在镜片里
    face(m, body, style='round', at=(0, -.24, .70), size=(.085, .095), gap=.115, iris='#6b4a3c', pupil=INK, rim=INK,
         sclera=LENS, mouth=None, cheek=None, skin_col=LENS, lid_col=LENS)
    m.add(one_island(beak((0, -.222, .632), dir=(0, -1, -.75), length=.055, w=.033, h=.03, hook=.8, lower=.35, col='#8d8781',
                           lower_col='#6a645f', tris=80), ang=50))
    # 眼镜：金框正好箍在镜片边上，鼻梁拱过去，镜腿贴到头侧
    m.add(one_island(glasses(body, lc, ln, .09, tube=.013, h=.012, col=GOLD, dark=GOLD_D, temple_to=(.28, .03, .71), tris=200), ang=50))

    # 耳朵上的两撮毛：低一点、粗一点
    ear = Puff([(-.06, 0), (-.068, .045), (-.05, .095, 1), (-.025, .07, 1), (-.006, .12, 1), (.03, .07), (.06, 0)],
               at=(.215, -.03, .815), dir=(.55, 0, 1), face=(0, -1, .1), thick=.075, rim=.018, size=1.3)
    m.add(ear.part('ear.L', Skin(BROWN, ear.along(DEEP, .45, 1., alpha=.7)), bone='head', tris=56), both=True)

    # 翅膀：一节（翅膀短、收着，两节换不来什么，省下的给身子和宝石），贴着身子往后收，上面浅色的覆羽、下面一排羽尖
    out = [(.05, -.01), (.10, .05), (.115, .14), (.10, .23), (.07, .30, 1)]
    out += scallop((.07, .30), (-.08, .37), 4, .03, lean=.12)
    out += [(-.08, .37, 1), (-.095, .26), (-.085, .14), (-.05, .03)]
    wp, wn = surface_at(body, (0, -.02, .45), (1, -.2, 0))
    wf = unit(np.asarray(wn) + (0, 0, .2))
    w = Puff(out, at=wp + np.asarray(wn) * .01, dir=unit((.25, .6, -.75)), face=wf, thick=.06, rim=.013, cup=-.05, bend=-14,
             size=1.2)
    wskin = Skin(DARK, w.fill(COVERT, [(.10, -.01), (.11, .13), (.06, .19), (-.03, .2), (-.085, .14), (-.07, .0)]),
                 *[w.line(DEEP, [(.10 - .01 * k, .07 + .06 * k), (.03, .10 + .06 * k), (-.06, .08 + .06 * k)], .005) for k in range(2)],
                 *[w.line(DEEP, [(x0, .22), (x0 - .03, .33)], .0045) for x0 in (.05, .01, -.035)],
                 w.edge(DEEP, .007, alpha=.55))
    m.bone('wing.L', 'spine2', w.at(0, 0), w.at(0, w.len), both=True)
    m.add(w.part('wing.L', wskin, bone='wing.L', tris=136), both=True)

    # 尾巴：屁股后面一把往下垂的短尾羽（四根，捏成扇子）
    fan = feather_fan((0, .27, .30), n=4, spread=50, length=.15, width=.034, aim=(0, .75, -.55), face=(0, .55, .8), shrink=.2,
                       stagger=.008, twist=10, cup=-.008, bend=-8, thick=.025, rim=.008,
                       skin=lambda i, pf, L: Skin(DARK if i % 2 else BROWN, pf.line(DEEP, [(0, .01), (0, L * .85)], .0035),
                                                  pf.edge(DEEP, .005, alpha=.5)), tris=28, name='tail')
    m.add(fan)

    # 脚：只在毛裤底下露出粉色的三个短脚趾
    for t, (x, y) in (('fl', (.13, -.12)), ('bl', (.15, .15))):
        m.add(bird_foot((x, y - .02, 0), size=.06, r=.017, leg=.02, knee=(x, y - .012, .05), toes=3, spread=28, yaw=4,
                         back=False, col=TOE, bone=f'leg.{t}', tris=48, island=True, name=f'foot.{t}'), both=True)

    # -X 肩后斜插一支铅笔：从翅膀后面伸出来，45° 往上往外，尾巴上一块粉色橡皮，底下一颗齿轮
    pa, pn = surface_at(body, (0, .06, .47), (-1, .25, .25))
    pa = np.asarray(pa); pn = np.asarray(pn)
    pd = unit((-.62, -.2, .76))
    p0 = pa + pn * .005 - pd * .05
    pb = p0 + pd * .22
    pc = Clay(k=.002)
    pc.tube([p0, pb], r=.019, bone='spine2', name='wood')
    pc.tube([p0 - pd * .035, p0 - pd * .004], r=.0195, bone='spine2', name='eraser')
    pc.tube([p0 - pd * .004, p0 + pd * .02], r=.021, bone='spine2', name='band')
    pc.cone(tuple(pb), tuple(pb + pd * .05), .019, .004, bone='spine2', name='tip')
    pc.cone(tuple(pb + pd * .034), tuple(pb + pd * .052), .007, .001, bone='spine2', name='lead')
    pencil = pc.build('pencil', Skin(WOOD, prim_color(pc.prim_id('tip'), '#f1d3a4'), prim_color(pc.prim_id('lead'), '#3a2a24'),
                                     prim_color(pc.prim_id('eraser'), PINK), prim_color(pc.prim_id('band'), GOLD)),
                      tris=64, voxel=.0035, face=False, sym=False)
    pencil.bone, pencil.w = 'spine2', None
    m.add(one_island(pencil, ang=50))                                 # 小零件整块展开，导出装箱快
    m.add(gear(pa + pn * .004 + (0, -.03, -.01), pn, size=.075, teeth=6, bone='spine2', name='gear_pencil'))
    ga, gn2 = surface_at(body, (0, .0, .45), (1, .1, .15))
    m.add(gear(ga, gn2, size=.075, teeth=6, spin=12, bone='spine2', name='gear_shoulder'))

    # 围兜上的七颗宝石：中间一大块，上面两颗、下面两颗、两边两颗
    for k, (x, z, s) in enumerate([(0, .34, 1.25), (-.085, .44, .42), (.085, .44, .42), (-.10, .27, .5), (.10, .27, .5),
                                   (-.17, .35, .36), (.17, .35, .36)]):
        gp, gnn = surface_at(body, (x * .6, 0, z), (x * 2.4, -1, -.05))
        hx = .045 * s
        if k == 0:      # 中间的大块六条边，小的是菱形（四条边，点少一半）
            ol = [(0, -.078 * s), (hx * .9, -.032 * s), (hx, .02 * s), (0, .076 * s), (-hx, .02 * s), (-hx * .9, -.032 * s)]
        else:
            ol = [(0, -.08 * s), (hx, 0), (0, .08 * s), (-hx, 0)]
        m.add(gem_plate(gp, gnn, ol, height=.022 * (.6 + .4 * s), table=.45, col=GEM, dark=GEM_D, light=GEM_L,
                        bone='spine2', island=True, name=f'gem{k}'))

    # 头边飘着的三片碎水晶（离耳朵毛远一点）
    for k, (p, d, hh) in enumerate([((.20, -.04, 1.02), (.2, -.1, 1), .06), ((.32, -.02, .98), (-.3, 0, 1), .085),
                                    ((.43, .0, .79), (.5, -.2, 1), .075)]):
        sh = crystal(p, d, h=hh, r=hh * .34, sides=3, tip=.45, col=SHARD, dark='#b89466', light='#fff4de',
                     bone='prop.a', island=True, name=f'shard{k}')
        sh.loose = True
        m.add(sh)
    # 颜色平的小零件在贴图上少占点地方（发布版贴图小一些）
    tex_dense(m, {'pencil': .6, 'foot.fl': .6, 'foot.bl': .6, 'ear.L': .8, 'beak': .7, 'tail*': .7})
    return m
