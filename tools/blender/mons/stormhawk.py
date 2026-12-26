# 风暴鹰：啾啾雀长大以后的样子——往前探着身子的鹰，额头上推着护目镜，-X 肩上一套金齿轮机关、+X 肩上一颗齿轮护肩，
# 斜挎邮包，背带上一簇黄水晶；长翅膀收在背上，翅尖停在小腿后面
from kit import *
from mons._fly43 import *
from mons._ride43 import ride_clips, steps, ride_skin, sink_rim

BROWN, MID, TAN, CREAM, INK = '#553b33', '#7a5a4c', '#b99d92', '#ece2d9', '#2e1d18'
WING, WING_L, WING_D = '#7a5a4c', '#9c7c69', '#4a332c'
DEEP, GOLD, GOLD_D, METAL, METAL_D = '#3f2b26', '#d8aa5c', '#8a6330', '#8d9096', '#5d6066'
BAG, BAG_F, STRAP, FOOT, CLAW = '#b58a56', '#9a7146', '#6b4c36', '#e0a946', '#2f2420'
BEAK, BEAK_D, CERE, LIGHT, STRIPE = '#7d7e84', '#56575c', '#e8c060', '#d8bba8', '#5e4036'
CRYS, CRYS_D, CRYS_L, GLASS, PLATE = '#f6d24e', '#c28a1c', '#fff6c0', '#9fd0e0', '#4a3a35'

# 胸口奶白（一半，从下往上）：肚子 → 胸 → 脖子 → 喉咙一直到喙下面
MASK = [(0, .30), (.10, .315), (.165, .37), (.195, .46), (.19, .56), (.165, .64), (.135, .71), (.12, .77), (.115, .815),
        (.075, .835), (0, .83)]


def build():
    m = Mon('stormhawk', gait='bird', energy=.9, heaviness=1.15, attack_style='wing', habit='look', wing_speed=.9,
            level_feet=('walk', 'run'))
    m.bone('body', None, (0, .03, .20), (0, -.05, .68))
    m.bone('head', 'body', (0, -.08, .72), (0, -.12, .98))
    m.bone('leg.L', None, (.10, .0, .26), (.10, -.02, 0), both=True)
    m.bone('toe.L', 'leg.L', (.10, -.02, 0), (.10, -.12, 0), both=True)
    m.bone('tail1', 'body', (0, .15, .32), (0, .30, .10))

    # 身体：往前探的高个子，胸口鼓、背直，头往前伸
    c = Clay(k=.04)
    c.bean([(.15, 0, 0, .05), (.21, .16, .16, .05), (.30, .205, .215, .03), (.42, .222, .255, -.01), (.54, .212, .262, -.05),
            (.63, .182, .228, -.08), (.70, .14, .16, -.10), (.76, .105, .115, -.115), (.81, .10, .105, -.125),
            (.93, 0, 0, -.13)], bones=['body', 'head'], name='torso')
    c.ell((0, -.14, .862), (.142, .15, .128), bone='head', k=.03, name='head')
    c.ell((0, -.20, .555), (.13, .085, .13), bone='body', k=.05, name='chest')                         # 胸口往前鼓一块
    c.ell((0, -.185, .892), (.10, .07, .03), rot=(-14, 0, 0), bone='head', k=.02, name='brow')         # 眉骨压低一点，看着凶
    c.ell((.10, -.01, .23), (.085, .095, .105), bone='leg.L', k=.03, crease=.25, both=True, name='thigh.L')
    front = [c.prim_id('torso'), c.prim_id('head'), c.prim_id('chest')]
    thighs = [c.prim_id('thigh.L'), c.prim_id('thigh.R')]
    skin = Skin(BROWN,
                gradient(MID, axis=(0, -1, .2), lo=-.05, hi=.22, alpha=.5),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.02, prim=front),
                patch(LIGHT, shape='ell', c=(.075, -.21, .875), r=(.07, .07, .06), prim=front, alpha=.95),       # 眼睛周围浅一圈
                patch(LIGHT, shape='ell', c=(-.075, -.21, .875), r=(.07, .07, .06), prim=front, alpha=.95),
                strokes(STRIPE, [[(.09, -.19, .85), (.12, -.14, .84), (.135, -.08, .825)]], w=.018, dir=(1, -.3, 0), depth=.08,
                        prim=front),                                                                          # 眼后一道深色
                *[diamond('#cfae80', at=(x, -.25, z), size=s, dir=(x * 2.5, -1, .2), prim=front)
                  for x, z, s in [(-.05, .70, .03), (0, .715, .034), (.05, .70, .03), (-.09, .665, .026), (.09, .665, .026)]],
                prim_color(thighs, MID),
                strokes(DEEP, [[(.06 + .03 * i, -.08, .19), (.065 + .03 * i, -.09, .155)] for i in range(3)], w=.006, prim=thighs))
    body = m.add(c.build('body', skin, tris=820, face=False))

    # 脸：凶凶的琥珀色眼睛，眉毛抬一点、里头往下压
    had = len(m.parts)
    face(m, body, style='fierce', at=(0, -.23, .875), size=(.07, .058), gap=.074, iris='#d0902e', pupil=INK, rim=INK,
         mouth=None, nose=None, cheek=None, brow='angry', brow_col=INK, brow_dz=.056, skin_col=LIGHT)
    sink_rim([p for p in m.parts[had:] if p.name.startswith('eye')])
    # 喙：短一点的灰色钩喙，根上一圈黄
    m.add(beak((0, -.248, .852), dir=(0, -1, -.22), length=.08, w=.04, h=.036, hook=1., lower=.5, col=BEAK,
                lower_col=BEAK_D, tris=80))
    ce = Clay(k=.008)
    ce.ell((0, -.242, .866), (.044, .026, .026), rot=(-20, 0, 0), bone='head')
    cerep = ce.build('cere', Skin(CERE), tris=36, voxel=.004, face=False)
    cerep.bone, cerep.w = 'head', None
    m.add(cerep)

    # 后脑勺往后翘的三根尖羽
    for k, (x, z, d, L) in enumerate([(0, .955, (0, .9, .6), .10), (.035, .935, (.25, .9, .45), .08), (-.035, .935, (-.25, .9, .45), .08)]):
        cr = Puff([(-.022, 0), (-.012, L * .6), (0, L, 1), (.016, L * .55), (.024, 0)], at=(x, -.01, z), dir=d,
                  face=(0, -.4, 1), thick=.03, rim=.009)
        m.add(cr.part(f'crest{k}', Skin(BROWN, cr.along(DEEP, .35, 1., alpha=.6)), bone='head', tris=36))

    # 护目镜：推在额头上、往前倾，两只镜筒露出头顶的轮廓，带子绕到后脑
    g = Clay(k=.005)
    for s in (1, -1):
        d = unit((s * .28, -.42, .86))
        cc = np.array([s * .056, -.165, 1.0])
        g.disc(tuple(cc), .045, .017, axis=tuple(d), bone='head', name=f'cup{s}')
        g.disc(tuple(cc + d * .016), .035, .006, axis=tuple(d), bone='head', name=f'lens{s}')
    g.tube([(-.02, -.19, 1.006), (0, -.196, 1.012), (.02, -.19, 1.006)], r=.008, bone='head', name='bridge')
    gp = g.build('goggles', Skin(GOLD, gradient_dark(GOLD_D), prim_color((g.prim_id('lens1'), g.prim_id('lens-1')), GLASS),
                                 prim_color(g.prim_id('bridge'), GOLD_D)), tris=80, voxel=.003, face=False, sym=False)
    gp.bone, gp.w = 'head', None
    m.add(one_island(gp, ang=50))                                     # 小零件整块展开，导出装箱快
    m.add(band_on(body, [(.098, -.15, .975), (.128, -.08, .955), (.12, 0, .935), (.07, .05, .92), (0, .065, .915),
                         (-.07, .05, .92), (-.12, 0, .935), (-.128, -.08, .955), (-.098, -.15, .975)], w=.022, t=.008, n=11,
                  segs=4, col=STRAP, bone='head', name='goggle_strap'))

    # 翅膀：收在背上贴着身子，两节骨头，长飞羽跟外节；翅尖停在小腿后面（离地 0.12 以上）
    out = [(.045, -.02), (.105, .05), (.125, .15), (.115, .27), (.085, .38), (.045, .48), (-.005, .58, 1)]
    out += scallop((-.005, .58), (-.10, .27), 4, .026, tip='point', lean=.1)
    out += [(-.10, .27, 1), (-.115, .17), (-.10, .07), (-.045, -.015)]
    wp, wn = surface_at(body, (0, .01, .645), (1, .18, 0))
    wf = unit(np.asarray(wn) + (0, .15, .15))
    w = Puff(out, at=wp + np.asarray(wn) * .01, dir=unit((-.12, .52, -.85)), face=wf, thick=.06, rim=.013, cup=-.06, bend=-6)
    wskin = Skin(WING, w.fill(WING_L, [(.11, -.02), (.12, .15), (.06, .24), (-.04, .25), (-.10, .16), (-.08, -.0)], alpha=.9),
                 *[w.line(INK, [(x0, .29), (x0 - .03, .49 - .05 * k)], .0042) for k, x0 in enumerate((.06, .02, -.025, -.065))],
                 w.edge(WING_D, .008, alpha=.6))
    wl = bird_wing(m, w, wskin, wrist=.42, soft=.14, tris=164)
    # 护肩和齿轮挂一根跟着翅膀的小骨头：原来的动作里照样跟翅膀走；飞起来时反向抵掉，留在肩膀上
    root = np.array(w.at(0, 0))
    m.bone('prop.padL', 'wing.L', root, root + (0, 0, .06))
    m.bone('prop.padR', 'wing.R', mirx(root), mirx(root) + (0, 0, .06))

    # -X 肩：皮护肩（金边）+ 一大一小两颗齿轮朝前外（大的中间是深色孔）+ 一根弯的灰连杆
    sp = np.array([-.205, -.06, .60]); sn = unit((-1, -.75, .2))         # 翅膀根外面（翅膀根在 x≈±.2）
    pc = Clay(k=.008)
    pc.disc(tuple(sp + sn * .008), (.095, .085), .014, axis=tuple(sn), bone='wing.R', name='plate')
    pc.torus(tuple(sp + sn * .012), .092, .009, axis=tuple(sn), bone='wing.R', name='rim')
    plate = pc.build('pauldron', Skin(PLATE, prim_color(pc.prim_id('rim'), GOLD), gradient_dark(DEEP)), tris=80, voxel=.004,
                     face=False, sym=False)
    plate.bone, plate.w = 'prop.padR', None
    m.add(one_island(plate, ang=50))
    gx = unit(np.cross((0, 0, 1), sn)); gy = np.cross(sn, gx)
    m.add(gear(sp + sn * .024 + gy * .01, sn, size=.17, teeth=10, hole=.5, dark=METAL_D, sink=.3, bone='prop.padR', name='gear_big'))
    m.add(gear(sp + sn * .03 - gy * .075 + gx * .05, sn, size=.075, teeth=7, hole=.45, dark=METAL_D, spin=10, sink=.3,
                back=True, bone='prop.padR', name='gear_small'))
    # 连杆：从大齿轮中心往后下，拐个弯再往前
    a0 = sp + sn * .05 + gy * .01
    j1 = sp + sn * .045 - gy * .06 - gx * .085
    j2 = sp + sn * .035 - gy * .16 - gx * .045
    lk = Clay(k=.004)
    lk.tube([a0, (a0 + j1) * .5 + sn * .008, j1], r=.0105, bone='wing.R', name='rod1')
    lk.tube([j1, (j1 + j2) * .5 + sn * .006, j2], r=.009, bone='wing.R', name='rod2')
    lk.ell(tuple(j1), .019, bone='wing.R', name='j1')
    lk.ell(tuple(j2), .015, bone='wing.R', name='j2')
    lkp = lk.build('linkage', Skin(METAL, gradient_dark(METAL_D), prim_color((lk.prim_id('j1'), lk.prim_id('j2')), '#6e7177')),
                   tris=64, voxel=.0035, face=False, sym=False)
    lkp.bone, lkp.w = 'prop.padR', None
    m.add(one_island(lkp, ang=50))
    # +X 肩：一颗齿轮护肩，朝外
    qp, qn = np.array([.205, -.05, .60]), unit((1, -.55, .25))
    m.add(gear(np.asarray(qp) + qn * .012, qn, size=.15, teeth=7, hole=.45, dark=PLATE, sink=.35, back=True, bone='prop.padL', name='gear_l'))

    # 尾巴：垂在两腿后面，尖尖的一排，尖离地 0.1
    t = Puff([(.035, -.01), (.065, .10), (.078, .19), (.074, .25, 1), (.056, .228, 1), (.044, .262, 1), (.022, .238, 1),
              (0, .27, 1)], sym=True, at=(0, .16, .34), dir=(0, .45, -1), face=(0, 1, .45), thick=.045, rim=.012, bend=-6)
    m.add(t.part('tail', Skin(BROWN, t.line(DEEP, [(0, .04), (0, .24)], .005), t.line(DEEP, [(.04, .06), (.05, .22)], .004),
                              t.line(DEEP, [(-.04, .06), (-.05, .22)], .004), t.edge(DEEP, .007, alpha=.5)),
                 bone='tail1', tris=64))

    # 脚：黄色带鳞的腿 + 黑爪；脚趾跟 toe 骨头走，走路时脚掌平贴地面
    scl = strokes('#b07a2a', [[(.085, -.06, z), (.115, -.06, z)] for z in (.06, .09, .12)], w=.0045, dir=(0, -1, 0), depth=.05)
    m.add(bird_foot((.10, -.04, 0), size=.095, r=.021, leg_r=.025, knee=(.10, -.02, .19), toes=3, spread=28, yaw=6,
                     back=True, claw=CLAW, claw_len=.42, skin=Skin(FOOT, scl), bone='leg.L', toe_bone='toe.L', tris=90,
                     island=True, name='foot.L'), both=True)

    # 邮包：挂在 -X 前下方，翻盖上一颗齿轮
    bp, bn = surface_at(body, (0, 0, .33), (-.5, -1, 0))
    hang = lambda p, at=bp: ride_skin(p, body, at)
    bn = unit(np.asarray(bn) * np.array([1, 1, 0]))
    # 包、包上的齿轮、水晶都跟着它贴着的那块肚皮走（一件一个权重，不变形）；只跟身子骨头的话，身子放平时会陷进肚子
    m.add(hang(bag(bp - bn * .012, bn, size=(.11, .085, .04), col=BAG, flap_col=BAG_F, buckle_col=GOLD, tris=150, crease=.2, island=True, name='bag')))
    fx = np.cross((0, 0, 1), bn); fx = unit(fx if fx[0] > 0 else -fx)
    fc = bp + bn * .082 + np.array([0, 0, .028])
    m.add(hang(gear(fc - fx * .03, bn, size=.075, teeth=7, hole=.42, dark=DEEP, sink=.5, name='gear_bag')))

    # 背带：包的右上角 → 胸前斜上 → +X 肩 → 背后绕回来
    strap_pts = [bp + fx * .095 + np.array([0, 0, .07]), (.02, -.285, .44), (.10, -.26, .55), (.155, -.17, .66),
                 (.15, -.02, .70), (.08, .14, .60), (-.06, .17, .47), (-.15, .10, .38)]
    st = band_on(body, strap_pts, w=.032, t=.011, n=14, segs=4, col=STRAP, name='strap')
    m.add(ride_skin(st, body))                                       # 背带每个点抄底下皮肤的权重：身子怎么弯都贴着，不埋进去也不飘起来

    # 背带上一簇黄水晶（五根，往上张开）
    sp2, sn2 = surface_at(body, (.08, 0, .42), (.5, -1, 0))
    sp2 = np.asarray(sp2); sn2 = unit(np.asarray(sn2))
    side = unit(np.cross((0, 0, 1), sn2))
    for k, (a, hh, rr, tw) in enumerate([(0, .13, .028, 0), (-.55, .10, .024, 25), (.55, .095, .023, 50), (-1.0, .065, .018, 70),
                                         (1.0, .06, .017, 10)]):
        d = unit(np.array([0, 0, 1.]) * math.cos(a * .6) + side * math.sin(a * .6) + sn2 * .35)
        m.add(hang(crystal(sp2 + sn2 * .012 + side * a * .025, d, h=hh, r=rr, sides=5, col=CRYS, dark=CRYS_D, light=CRYS_L, spin=tw,
                      name=f'crystal{k}'), sp2 + side * a * .025))
    # 颜色平的小零件在贴图上少占点地方（发布版贴图小一些）
    tex_dense(m, {'bag': .5, 'foot.L': .6, 'goggles': .7, 'pauldron': .7, 'linkage': .6, 'goggle_strap': .6, 'strap': .6,
                  'cere': .6, 'crest*': .7, 'beak': .8})
    moves(m, Wing(w.at(0, 0), w.at(0, w.len), np.asarray(w.at(-.1, .25)) - w.at(0, .25)))
    return m


def moves(m, W):
    """飞、滑翔、蹲下让人上背、收翅、背着人站"""
    HIP, B = np.array([0, 0, .26]), np.array([0, .03, .20])
    TAU, T0 = 2 * math.pi, .3          # T0 起步错开一点：正弦过零点前后几帧不落在一条直线上，各骨头的关键帧才一样多、共用一份时间

    def pads(P, k, rots):
        P('wing.' + k, *rots)
        P('prop.pad' + k, *inverse(rots))

    def air(flap):
        """飞 / 滑翔：身子绕胯放平不动（座位稳），两节翅膀张开，腿往后收；滑翔里节端平、翅尖轻轻颤、尾巴左右摆"""
        TH = 66

        def fn(P, u):
            t = TAU * u + T0
            P('root', loc=(0, .30 * math.sin(math.radians(TH)), .24 + (.030 if flap else .012) * math.cos(t - T0)))
            P('body', R(X, TH), loc=pitched(B, HIP, TH) - B)
            P('head', R(X, -TH * .66 + (2.5 * math.sin(t - .9) if flap else 0)))
            # 身子放平、头抬起来时后背会往里缩一点，尾根跟着挪进去才不脱开
            P('tail1', *([R(X, 4 + 8 * math.sin(t - 1))] if flap else [R(X, 4), R(Z, 7 * math.sin(t - 1))]), loc=(0, -.085, 0))
            for s, k in ((1, 'L'), (-1, 'R')):
                pads(P, k, [W.aim(s, (1, .03, 0), (0, 1, 0)), sweep(s, 4 + (6 * math.cos(t) if flap else 0)),
                            raise_(s, 8 + 38 * math.sin(t) if flap else 10), R(X, -TH)])
                P('wing.tip' + k, W.bend(s, 24 * math.sin(t - .9) if flap else 7 + 7 * math.sin(t - .9)))
                P('leg.' + k, R(X, 58 + (5 * math.sin(t - .5) if flap else 0)))
        return fn

    def lean(P, th, extra=(0, 0, 0)):
        P('body', R(X, th), loc=pitched(B, HIP, th) - B + extra)
        P('head', R(X, -th * .84))

    FD, FC = (.30, .95, -.06), (.62, -.20, -.76)          # 背人时翅膀顺着身侧朝后搭着，背上让出来

    def carry(P, u):
        t = TAU * u + T0
        th = 56
        lean(P, th, (0, .09, 0))
        P('head', R(X, -th * .84 + 2.5 * math.sin(t - .5)))
        P('tail1', R(X, -4), R(Z, 8 * math.sin(t - 1)))
        for s, k in ((1, 'L'), (-1, 'R')):
            pads(P, k, [W.aim(s, FD, FC), R(X, -th)])

    def kneel(P, u):
        q = ss(u / .9)
        sq = 1 - .36 * q                                             # 再低邮包就戳进地里、盖住脚了
        drop = .26 * (1 - sq)
        th = 36 * q
        lean(P, th, (0, .06 * q, -drop))
        P('tail1', R(X, -th + 14 * q))
        for s, k in ((1, 'L'), (-1, 'R')):
            P('leg.' + k, loc=(s * .02 * q, 0, -drop), scale=(1, sq, 1))
            a, v = W.aim(s, FD, FC)
            pads(P, k, [(a, v * q), R(X, -th * q)])

    def tuck(P, u):
        for s, k in ((1, 'L'), (-1, 'R')):
            P('wing.' + k, raise_(s, -7), sweep(s, -1))      # 收紧只转几度，护肩跟着走就行

    def fix(cw):
        still(cw, ('prop.padL', 'prop.padR'))

    # 关键帧：循环的匀着取（同一串时间几根骨头、几条动作共用），蹲下按快慢取八帧；脚趾最后才摆平，不归这里管
    K = steps(30, 10)
    return ride_clips(m, {'fly': (24, True, steps(24, 12), air(True)), 'glide': (30, True, K, air(False)), 'carry': (30, True, K, carry),
                          'kneel': (24, False, [1, 5, 9, 13, 17, 20, 23, 25], kneel), 'tuck': (30, True, [1, 31], tuck)}, fix=fix, skip=('toe.',))
