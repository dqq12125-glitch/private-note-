# 烈焰犬：火苗狗长成四足，保留桃色脸、两层火芯和一颗露出的小牙
from kit import *
from mons._mon34 import thin_decals
from mons._mon35 import card, flame_core
from mons._mon35b import bent_leg, mane_ring, ride, soft_nrm, split_rim, zig, unfold
from mons._mon35c import ring_tips, sharpen

RED, DARK, PEACH, MANE = '#e34b2f', '#a62e23', '#ffbf81', '#ffb277'
GOLD, INK, NOSE = '#ffca45', '#401c16', '#762e23'
TAN = '#e4a370'
FIRE, FIRE_D, CORE = '#fb6a22', '#ea4a1c', '#fed04a'
MASK = [(0, .59), (.117, .611), (.218, .696, 1), (.152, .709, 1), (.179, .732),
        (.123, .744), (.119, .817), (.084, .846), (.041, .826), (0, .748, 1)]


def boots(ctx, cur):
    x, y, z = ctx.pos.T
    # 短靴背面低，外侧拱起。前足金黄，后腿深棕
    a = np.arctan2(abs(x)-.129, -.223-y)
    t = aa_mask(z-.125-.031*np.cos(2*a)-.025*np.cos(a), .004) * (y < 0)
    color = cur*(1-t[:, None])+rgb(GOLD)*t[:, None]
    t = smoothstep(.35, .206, z)*(y > .05)
    return color*(1-t[:, None])+rgb(DARK)*t[:, None]


def build():
    m = Mon('blazehound', gait='quad', energy=1.02, ear_soft=.52, tail_wag=.8, habit='tail_wag', plant=True)
    tail = [(0, .300, .420), (-.052, .450, .418), (-.114, .552, .500), (-.108, .540, .632)]
    quad_rig(m, hip=(0, .220, .398), chest=(0, -.174, .433),
             top=(0, -.311, .912), legs=(.140, -.19, .240, .336), tail=[tail[0], tail[2]])
    c = Clay(k=.037)
    c.tube([(0, .268, .395), (0, .050, .397), (0, -.155, .424)],
           r=[.140, .137, .157], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.186, .426), (.154, .165, .181), bone='spine2', name='chest')
    c.ell((.100, .232, .345), (.090, .122, .132), bone='leg.bl', name='hip.L', both=True)
    paw = (.064, .087, .054)
    pf = leg(c, (.122, -.181, .36), (.150, -.225, 0), r=(.079, .05), paw=paw, bone='leg.fl')
    pb = bent_leg(c, [(.112, .215, .325), (.140, .225, .235), (.152, .348, .150), (.152, .352, .055)], [.092, .074, .051, .054],
                  paw, 'leg.bl', 'leg.bl', k=.03, paw_at=(0, -.022))
    # 鬃毛只绕前胸与后颈，背中间给骑手留出
    c.ell((0, -.205, .56), (.172, .148, .172), bone='spine2', name='ruff')
    c.ell((0, -.314, .754), (.187, .159, .165), bone='head', name='head')
    c.ell((0, -.367, .698), (.18, .127, .096), bone='head', name='cheeks')
    c.ell((0, -.466, .688), (.101, .078, .074), bone='head', name='muzzle')
    head = ['head', 'cheeks', 'muzzle']
    for j, z in enumerate([.685, .723]):
        lock(c, [(.124, -.364, z), (.166, -.354, z), (.221, -.344, z+.015)], .045, tip=.005,
             bone='head', name=f'tuft{j}.L', both=True)
        head.extend([f'tuft{j}.L', f'tuft{j}.R'])
    trunk = [c.prim_id('torso'), c.prim_id('chest')]
    def back(ctx, cur):
        t = smoothstep(.45, .95, ctx.nrm[:, 2]) * np.isin(ctx.prim, trunk + [c.prim_id('hip.L'), c.prim_id('hip.R')]) * .75
        return cur + (rgb('#cd3219') - cur) * t[:, None]
    skin = Skin(RED, back, gradient(DARK, axis=(0, 0, -1), lo=-.384, hi=-.135),
                patch(TAN, c=(0, 0, .17), r=(.219, .313, .182), prim=trunk),
                patch(TAN, shape='front', c=(0, 0, 0), poly=smooth_poly([(0, .16), (.075, .17), (.108, .25), (.112, .34), (.085, .43),
                                                                        (0, .47)], sym=True), prim=trunk, depth=.5, back_cut=.0),
                # 肚子两边一道黄，两头收尖
                *[patch(GOLD, shape='front', c=(0, .035, .297), dir=(sx, 0, 0), prim=c.prim_id('torso'), depth=None, back_cut=.0,
                        poly=smooth_poly([(-.150, -.020, 1), (-.07, .010), (.02, .017), (.10, .008), (.165, -.022, 1), (.09, -.018),
                                          (.0, -.014), (-.08, -.018)])) for sx in (1, -1)],
                                patch(PEACH, shape='front', c=(0, -.26, 0), depth=.014, poly=smooth_poly(MASK, sym=True),
                      prim=[c.prim_id(n) for n in head]),
                prim_color([c.prim_id('ruff')], '#ee9a66'), boots, strokes(INK, paw_toes(pf, paw)+paw_toes(pb, paw), w=.006))
    body = m.add(c.build('body', skin, tris=1400, voxel=.009, face=False))
    face(m, body, style='bead', at=(0, -.478, .779), size=(.084, .084), gap=.077, pupil=INK,
         rim=INK, iris='#af5422', mouth=None, cheek=None, skin_col=PEACH)
    eyes_paint(m, pupil=INK, iris='#b75c1f', rim=INK, iris_r=.741, cut=.485, slope=.43, line=.166)
    m.add(face_draw(body, (0, -.557, .687), [
        ('fill', [(-.078, .003), (-.06, -.036), (-.041, -.01)], '#fff9ed'),
        ('line', [(-.078, .003), (-.06, -.036), (-.043, -.008)], .006, INK),
        ('line', [(-.09, .019), (-.075, .001), (-.047, -.009), (0, .005),
                  (.029, -.008), (.058, -.006), (.074, .019)], .009, INK),
        ('line', [(0, .005), (0, .025)], .007, INK),
        ('fill', [(-.036, .046), (0, .05), (.036, .046), (.029, .025), (0, .015), (-.03, .026)], INK),
        ('oval', (0, .036, .028, .01), NOSE), ('oval', (-.013, .04, .012, .004), '#ba6551')], n=6, offset=.003))
    # 围脖：根埋在脖子里（后颈有一块接到后脑勺，不像披上去的），两排细长的毛尖一层压一层，胸前正中收成一个尖；后排在骑的地方前面就收住
    r_ = Clay(k=.020)
    CR, RR = (0, -.205, .560), (.176, .150, .168)
    r_.ell(CR, RR, bone='spine2', name='core')
    r_.ell((0, -.228, .650), (.150, .136, .100), bone='spine2', name='nape')
    # (离正前方多少度, 根的高度, 尖的高度, 尖往外撇多少, 粗细)
    low_ = [(0, .520, .280, .062, .094), (36, .520, .338, .082, .076), (70, .535, .390, .088, .068),
            (103, .560, .432, .078, .064), (136, .595, .490, .046, .060), (164, .615, .526, .022, .056)]
    up_ = [(56, .640, .478, .106, .050), (88, .660, .520, .108, .048), (120, .675, .562, .074, .046), (152, .690, .596, .034, .044)]
    mane_ring(r_, CR, RR, low_, 'spine2', 'lo', k=.011, sharp=.50)
    mane_ring(r_, CR, (.182, .156, .174), up_, 'spine2', 'up', k=.009, sharp=.46)
    low = lambda ctx, cur: cur + (rgb('#dd8355') - cur) * (.40 * smoothstep(-.10, -.75, ctx.nrm[:, 2]))[:, None]
    # 下半圈的影子：一圈一边陡一边缓的尖角（原画里毛的画法）
    ruffs = r_.build('ruffs', Skin(MANE, zig('#f4a26e', (0, -.205), .545, .060, 9, phase=.2, amt=.55, sag=.030),
                                   zig('#e2855a', (0, -.205), .420, .085, 11, phase=.5, amt=.9, sag=.030), low,
                                   fold_ao(.20, col='#d9774b')), tris=710, voxel=.0080, face=False)
    sharpen(ruffs, ring_tips(CR, RR, low_) + ring_tips(CR, (.182, .156, .174), up_))
    m.add(soft_nrm(ruffs, [((0, -.200, .545), (.21, .19, .23))], .38))
    ear = Puff([(-.052, -.050), (-.070, -.006), (-.058, .022, 1), (-.076, .034), (-.050, .118), (-.012, .192), (.013, .240, 1), (.030, .184),
                (.062, .105), (.070, .028), (.044, -.046)],
               at=(.124, -.285, .808), dir=(.36, .068, 1), face=(.37, -1, .054), thick=.062, rim=.013, cup=.22, size=1.10)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(0, .184), both=True)
    sk = Skin(RED, ear.fill('#8e2d22', [(-.050, .030, 1), (-.036, .100), (.009, .188, 1), (.045, .085), (.046, .026), (.020, .020)],
                            sides='front'),
              ear.fill('#ff9d74', [(-.020, .026), (-.036, .046, 1), (-.018, .050), (-.030, .092), (.010, .164, 1), (.038, .075),
                                   (.036, .032, 1), (.014, .044), (.006, .024, 1)], sides='front'))
    m.add(ear.part('ear.L', sk, bone='ear.L', tris=160), both=True)
    m.add(limb(body, tail, [.069, .056, .04, .023], bone='tail1', name='tail',
               skin=Skin(RED, gradient(DARK, axis=(0, 0, -1), lo=-.59, hi=-.4)), tris=222))
    from kit.parts import _tube_mesh, _wrap_part

    def glowing(part, g=.85, dense=.6):
        part.glow, part.dense = g, dense
        return part
    # 尾巴尖的火：一团圆肚子往上分出五条火舌（三长两短，正中最高），转到哪边都是一团火、都看得到黄芯
    fx, fy = tail[-1][0], tail[-1][1] + .006
    f = Clay(k=.022)
    f.ell((fx, fy, .708), (.078, .078, .078), bone='tail1', name='b')

    def tongue(cl, nm, P, r, bone, k=.018, tip=.004):
        P = np.asarray(P, float)
        tips.append((P[-1], P[-2]))
        cl.tube([tuple(q) for q in P], r=[max(tip, r * (1 - i / (len(P) - 1)) ** .75) for i in range(len(P))], bone=bone, k=k, name=nm)
    A = math.radians(-33)                                    # 原画那个方向
    rt, fw = np.array([math.cos(A), math.sin(A)]), np.array([math.sin(A), -math.cos(A)])

    def fp(r_, f_, z):                                       # 原画里往右多少、往前多少、多高
        q = np.array([fx, fy]) + rt * r_ + fw * f_
        return (q[0], q[1], z)
    tips = []
    tongue(f, 'mid', [fp(0, 0, .72), fp(-.022, 0, .815), fp(.002, .0, .885), fp(.020, 0, .955)], .066, 'tail1')
    tongue(f, 'lf', [fp(-.045, .01, .71), fp(-.086, .014, .755), fp(-.076, .012, .805), fp(-.088, .01, .855)], .046, 'tail1')
    tongue(f, 'rg', [fp(.045, -.01, .71), fp(.084, -.014, .75), fp(.072, -.012, .795), fp(.092, -.01, .848)], .046, 'tail1')
    tongue(f, 'fr', [fp(.012, .045, .70), fp(.014, .084, .745), fp(.004, .072, .79), fp(.012, .082, .825)], .044, 'tail1')
    tongue(f, 'bk', [fp(-.012, -.045, .70), fp(-.014, -.084, .745), fp(-.004, -.072, .79), fp(-.012, -.082, .825)], .044, 'tail1')
    core = [(0, .634), (.028, .645), (.043, .685), (.040, .725), (.046, .768, 1), (.026, .738), (.012, .770), (.014, .850, 1),
            (-.012, .795), (-.020, .745), (-.040, .778, 1), (-.040, .725), (-.043, .685), (-.028, .645)]
    m.add(glowing(sharpen(f.build('flame', Skin(FIRE, gradient(FIRE_D, axis=(0, 0, 1), lo=.80, hi=.95),
                                        flame_core(CORE, (fx, fy, 0), core, yaws=(-33, 57, 147, 237), cut=.30), shade=0), tris=350,
                          voxel=.0065, face=False, sym=False), tips, ext=.012)))

    def spark(nm, P, r):
        V, F, UV = _tube_mesh(P, [.003, r, r * .72, .003], segs=5, samples=6, round_cap=0)
        q = _wrap_part(nm, V, F, UV, Skin(FIRE, shade=0), bone='tail1')
        q.loose = True
        m.add(glowing(q, dense=.35))
    # 两颗火星：在火苗尖的两边，离开火苗
    spark('spark0', [fp(-.066, 0, .905), fp(-.078, 0, .945), fp(-.062, 0, .975), fp(-.068, 0, 1.015)], .018)
    spark('spark1', [fp(.080, 0, .890), fp(.094, 0, .928), fp(.074, 0, .955), fp(.076, 0, .998)], .017)
    # 额头的火：从两眼中间一个黄尖开始，往上往后撩成四条火舌
    f = Clay(k=.018)
    f.ell((0, -.400, .872), (.056, .048, .042), bone='head', name='b')
    tips = []
    f.cone((0, -.420, .872), (0, -.452, .806), .036, .006, round=.004, bone='head', name='dip')
    tongue(f, 'a', [(-.034, -.400, .875), (-.064, -.386, .925), (-.050, -.352, .962), (-.074, -.318, 1.000)], .036, 'head')
    tongue(f, 'c', [(-.002, -.402, .880), (-.018, -.392, .948), (.004, -.352, .990), (-.010, -.305, 1.040)], .042, 'head')
    tongue(f, 'd', [(.034, -.400, .872), (.064, -.390, .915), (.056, -.355, .955), (.082, -.318, .996)], .036, 'head')
    tongue(f, 'e', [(.0, -.360, .895), (.006, -.320, .940), (.000, -.278, .955), (.004, -.236, .980)], .040, 'head')
    dip = smooth_poly([(0, .796, 1), (.026, .838), (.050, .866), (.050, .900), (.050, .930, 1), (.028, .902), (.016, .925), (.000, .990, 1),
                       (-.018, .925), (-.030, .902), (-.054, .945, 1), (-.054, .895), (-.048, .864), (-.026, .838)])
    side = [(-.030, .868), (.045, .880), (.090, .905), (.115, .955, 1), (.055, .930), (.025, .985, 1), (-.010, .930), (-.050, .900)]
    m.add(glowing(sharpen(f.build('forelock', Skin(FIRE, gradient(FIRE_D, axis=(0, 0, 1), lo=.97, hi=1.06),
                                           patch(CORE, shape='front', c=(0, 0, 0), poly=dip, depth=.43, back_cut=.05),
                                           *[patch(CORE, shape='front', c=(0, -.36, 0), dir=(sx, 0, 0), depth=None, back_cut=.25,
                                                   poly=smooth_poly([(sx * p[0],) + p[1:] for p in side])) for sx in (1, -1)],
                                           shade=0), tris=290, voxel=.0065, face=False, sym=False), tips, ext=.014)))
    # 脖子两边的火：贴着围脖往后往上撩的三条火舌，宽面朝外，根埋在毛里
    NF = [(-.030, -.045), (-.060, .000), (-.066, .045), (-.096, .098, 1), (-.044, .078), (-.030, .110), (-.040, .172, 1), (.004, .128),
          (.018, .150), (.024, .222, 1), (.056, .150), (.066, .085), (.056, .020), (.030, -.045)]
    NC = [(-.016, -.030), (-.038, .010), (-.040, .050, 1), (-.018, .050), (-.012, .105, 1), (.012, .078), (.024, .140, 1), (.038, .080),
          (.034, .020), (.018, -.030)]
    for sx, nm in ((1, 'L'), (-1, 'R')):
        fl = lambda Q: [(p[0] * -sx * .86, p[1] * .86) + p[2:] for p in (Q if sx < 0 else Q[::-1])]
        q = Puff(fl(NF), at=(sx * .167, -.152, .650), dir=(sx * .20, .58, .80), face=(sx, -.38, .12), thick=.060, rim=.012, bend=-14)
        p = card(m, q, f'ruffFire.{nm}', Skin(FIRE, q.fill(CORE, fl(NC)), shade=0), 'spine2', inner=.045, lip=0)
        glowing(split_rim(p, .0005))
    tex_dense(m, {'tail': .6})
    thin_decals(m)
    def glance(cw):
        if cw.name in ('idle', 'walk'):
            for f in range(1, cw.span+2):
                add_turn(cw, 'head', f, (0, 0, 1), -4)
    unfold(m, 'body', 'ruffs')
    return ride(m, .336, .215, front=80, front_dn=.03, fix=glance)
