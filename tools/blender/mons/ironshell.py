# 铁壳兽：站着的灰色圆滚滚，圆耳朵、浅蓝白肚皮和脸、身上深色斑点，背着一个扣在背上的分块铁壳（顶比头高、前沿包住两肩，
# 一块块鼓起的甲片，缝里棕色箍带 + 铆钉），尾巴尖一个棕色疙瘩锤
from kit import *

GREY, DARK, INK, BELLY, BROWN, PALE, SPOT = '#93a2a9', '#727b86', '#372a29', '#e0ebf1', '#6a5a55', '#abc6d1', '#5d7380'
IRON, IRON_HI, IRON_LO, RIVET, CLAW = '#a7afb5', '#d6dbde', '#7a838a', '#4a4f55', '#c9d0d4'

# 脸上的白（一半）：眼睛一圈 + 嘴巴一圈，头顶留灰
MASK = [(0, .595), (.07, .60), (.125, .625), (.155, .665), (.16, .715), (.14, .755), (.10, .772), (.06, .758),
        (.03, .735, 1), (0, .728)]
BELLY_P = [(0, .07), (.11, .085), (.19, .14), (.225, .25), (.215, .38), (.18, .48), (.13, .56), (0, .59)]
SHELL_C, SHELL_R = (0, .18, .62), (.40, .33, .43)


def shell_cut(P):
    """壳前面切掉的地方：头后面切到 y≈.01，往两边越往前（包住肩膀），往下越往后；底边在屁股上 z≈.28（尾巴根上面）"""
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    y0 = .01 - 1.1 * x * x + .55 * np.maximum(.46 - z, 0)
    d1 = y0 - y
    d2 = .28 - z
    k = .03
    h = np.clip(.5 + .5 * (d2 - d1) / k, 0, 1)
    return d2 * h + d1 * (1 - h) + k * h * (1 - h)


def shell_seeds():
    """甲片中心（从壳中心看的方向）：一圈圈排，带一点随机，所以一块块大小不一"""
    rng = np.random.default_rng(5)
    out = []
    for phi, ths in ((80, (0,)), (47, (-140, -88, -34, 20, 72, 125)), (12, (-118, -62, -8, 48, 102)),
                     (-26, (-95, -38, 22, 80))):
        for th in ths:
            p = math.radians(phi + rng.uniform(-5, 5))
            t = math.radians(th + rng.uniform(-8, 8))
            out.append((math.cos(p) * math.sin(t), math.cos(p) * math.cos(t), math.sin(p)))
    return out


def build():
    m = Mon('ironshell', gait='stomp', heaviness=1.5, energy=.85, tail_wag=.6, attack_style='tail', ear_soft=.7,
            fx=[fx_tail_attack(tails=['tail1', 'tail2'], body='body', turn=34, swing=70, lag=2)])   # 出招：转身甩尾巴锤
    m.bone('body', None, (0, .02, .12), (0, .0, .60))
    m.bone('head', 'body', (0, -.02, .60), (0, -.06, .88))
    m.bone('arm.L', 'body', (.25, -.04, .52), (.29, -.15, .34), both=True)
    m.bone('leg.L', None, (.14, .0, .18), (.15, -.03, 0), both=True)
    m.bone('tail1', 'body', (.06, .24, .22), (.22, .42, .22))
    m.bone('tail2', 'tail1', (.22, .42, .22), (.36, .50, .34))
    m.bone('ear.L', 'head', (.12, -.02, .82), (.16, -.02, .92), both=True)

    c = Clay(k=.05)
    # 更敦实：肚子宽 .30，肩膀也宽
    c.bean([(.05, 0, 0), (.13, .245, .21), (.27, .30, .245), (.41, .295, .24), (.52, .26, .215), (.60, .20, .17), (.67, 0, 0)],
           bones=['body'], name='torso')
    c.ell((0, .16, .62), (.335, .29, .38), bone='body', k=.05, name='back')                 # 背：把壳里面填满，前面看不到壳里头
    c.ell((0, -.05, .72), (.18, .158, .148), bone='head', k=.07, name='head')
    # 圆鼻头：往前伸，鼻子在最前面
    c.ell((0, -.21, .665), (.075, .08, .06), bone='head', k=.045, name='snout')
    c.ell((.135, -.02, .86), (.064, .03, .074), rot=(0, -18, 0), bone='ear.L', k=.03, both=True, name='ear.L')
    # 尾巴 + 尾巴尖的疙瘩锤
    c.tube([(.05, .22, .22), (.15, .36, .20), (.25, .45, .23), (.33, .49, .30)], r=[.08, .065, .053, .046],
           bones=['tail1', 'tail2'], k=.03, name='tail')
    c.ell((.37, .51, .35), (.088, .078, .082), bone='tail2', k=.03, name='club')
    for i, (dx, dy, dz) in enumerate(((.05, .0, .06), (-.03, .02, .07), (.07, -.02, -.01), (.0, .05, .0), (.05, .04, .05))):
        c.ell((.37 + dx, .51 + dy, .35 + dz), .044, bone='tail2', k=.02, name=f'bump{i}')
    # 腿：粗
    c.tube([(.14, .0, .21), (.15, -.01, .10), (.15, -.02, .05)], r=[.11, .10, .092], bone='leg.L', k=.04, both=True, name='leg.L')
    c.ell((.15, -.05, .042), (.098, .118, .05), bone='leg.L', k=.03, both=True, name='foot.L')

    head = [c.prim_id('head'), c.prim_id('snout')]
    torso = [c.prim_id('torso'), c.prim_id('back')]
    club = [c.prim_id('club')] + [c.prim_id(f'bump{i}') for i in range(5)]
    ears = [c.prim_id('ear.L'), c.prim_id('ear.R')]
    legs = [c.prim_id('leg.L'), c.prim_id('leg.R')]
    # 蓝灰的斑：从身子、头、尾巴、腿里面往外打到表面上，躲开白肚皮和白脸
    rng = np.random.default_rng(11)
    sp = []
    for cen, n_, lo, hi in (((0, .02, .40), 70, .018, .032), ((0, -.05, .72), 30, .012, .02), ((.20, .38, .24), 16, .014, .022),
                            ((.15, -.01, .12), 14, .015, .024), ((-.15, -.01, .12), 14, .015, .024)):
        D = fib_dirs(n_, seed=int(cen[2] * 100) + n_)
        P, N, hit = c.surface(cen, D)
        for p, h in zip(P, hit):
            if not h or p[2] > .99 or p[2] < .03:
                continue
            front = p[1] < -.06 and abs(p[0]) < (.18 if p[2] < .62 else .11)
            if front:
                continue
            sp.append((float(p[0]), float(p[1]), float(p[2]), float(rng.uniform(lo, hi))))
    skin = Skin(GREY,
                patch(BELLY, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.04, prim=head),
                patch(BELLY, shape='front', c=(0, 0, 0), poly=smooth_poly(BELLY_P, sym=True), depth=.05, prim=torso),
                patch(PALE, shape='ell', c=(0, -.22, .10), r=(.22, .10, .10), prim=torso, alpha=.6),
                patch('#4f5f6a', shape='front', c=(0, 0, 0), poly=smooth_poly([(.12, .835), (.15, .85), (.155, .89), (.135, .91), (.115, .88)]),
                      dir=(0, -1, 0), depth=.12, prim=ears),
                patch('#4f5f6a', shape='front', c=(0, 0, 0), poly=smooth_poly([(-.12, .835), (-.15, .85), (-.155, .89), (-.135, .91), (-.115, .88)]),
                      dir=(0, -1, 0), depth=.12, prim=ears),
                spots(SPOT, pts=sp, both=False, prim=torso + head + [c.prim_id('tail')] + legs),
                spots(BROWN, pts=[(.22, -.12, .32, .016), (-.21, -.12, .40, .018), (.15, -.14, .62, .012)], both=False, prim=torso + head),
                prim_color(club, BROWN),
                patch('#857169', shape='ell', c=(.36, .47, .42), r=(.06, .05, .04), prim=club, alpha=.8))
    body = m.add(c.build('body', skin, tris=2900, voxel=.009, face=False, relax=1))

    # 铁壳：单独一块黏土（不拖慢身子），扣在背上；一块块鼓起来的甲片，缝里压出槽，槽里棕色箍带和铆钉；整块贴成一个 UV 岛
    sc = Clay(k=.02)
    sh = shell_cap(sc, SHELL_C, SHELL_R, shell_seeds(), cut=shell_cut, thick=.07, inner=(0, .03, -.06), bulge=.026,
                   groove=.014, gw=.02, pw=.06, bone='body', k=.02, crease=.3, name='shell', rivets=1, rivet_r=.016)
    shp = sc.build('shell', Skin(IRON, shell_paint(sh, IRON, BROWN, RIVET, hi=IRON_HI, lo=IRON_LO, inner='#5f676e', strap_w=.03)),
                   tris=1400, voxel=.0105, face=False, relax=1)
    shp.bone, shp.w = 'body', None
    print('RIVETS', len(sh.rivets))
    m.add(wrap_decal(shp, (0, .14, .58), up=(0, .8, .6), res=256))                 # 展开的折缝放到前下方（壳开口那边）

    # 手：短粗，垂在肚子两边，手掌在肚子前；爪子和脚爪一样大
    for nm, pts in (('arm.L', [(.25, -.04, .52), (.30, -.09, .43), (.285, -.15, .345)]),):
        m.add(limb(body, pts, r=[.075, .072, .068], bone=nm, skin=Skin(GREY, spots(SPOT, pts=[(.30, -.14, .45, .018)], both=False)),
                   tris=240, name=nm), both=True)
    m.add(claws3((.285, -.205, .315), 'arm.L', CLAW, spread=.034, length=.05, r=.019, dir=(0, -.55, -.8), name='hclaws', tris=96), both=True)
    # 脚趾的爪
    m.add(claws3((.15, -.155, .04), 'leg.L', CLAW, spread=.036, length=.05, r=.019, tris=96), both=True)

    face(m, body, style='bead', at=(0, -.20, .752), size=(.058, .072), gap=.08, iris='#6a4a3a', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=BELLY)
    m.add(face_draw(body, (0, -.30, .668), [
        ('oval', (0, .022, .022, .014), '#4a3d3c'),
        ('line', [(-.045, -.016), (-.024, -.028), (0, -.016), (.024, -.028), (.045, -.016)], .0075, INK)]))
    return m
