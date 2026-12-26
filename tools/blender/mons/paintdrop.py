# 颜料滴：胖胖的紫色颜料宝宝，两只小圆耳朵，淡紫的心形脸连到大肚皮，额头和两肋撒着柠檬黄的颜料点，两条短腿站着
from kit import *
import math

PUR, PUR_D, WHITE, SHADE = '#c665c1', '#92449b', '#f7e6fc', '#d9bce6'
YEL, NAVY, EYE_LO, EYE_HI = '#ffe637', '#262951', '#689bbb', '#30456a'


def paint_spots(c, top, sides, front=()):
    # 一起投到真实表面，沿背脊和两肋跨过贴图分界。
    rays = [((x, y, .8), (0, 0, 1), r) for x, y, r in top]
    for ang, y, z, r in sides:
        a = math.radians(ang)
        rays.append(((0, y, z), (math.sin(a), -math.cos(a), 0), r))
    rays += [((x, 0, z), (0, -1, 0), r) for x, z, r in front]
    p, _, hit = c.surface(np.array([v for v, d, r in rays]), np.array([d for v, d, r in rays]))
    return [(*q, ray[2]) for q, ray, ok in zip(p, rays, hit) if ok]


def splash_motion(cw):
    if cw.name == 'idle':
        for k in ('lid.L', 'lid.R'):
            for rec in cw._data.get(k, {}).values():
                if rec['s'][0] > 1.5:
                    rec['s'] = (2.15, 2.15, 2.15)
    if cw.name in ('walk', 'run', 'attack', 'happy'):
        cw._exact_bones.update(('leg.L', 'leg.R', 'root'))
    # 两掌跟随冲势往前泼开，收招时再往里兜。
    if cw.name in ('attack', 'happy', 'cast'):
        for i in range(cw.span + 1):
            u = i / cw.span
            a = np.interp(u, [0, .28, .52, .69, 1], [0, -.4, 1, .68, 0])
            for s, k in ((1, 'L'), (-1, 'R')):
                if cw.name == 'attack':
                    cw.set(i+1, 'arm.'+k, rot=[((1, 0, 0), -1.27*a), ((0, 0, 1), .26*s*a)])
                else:
                    b = np.sin(np.pi*u)**2
                    cw.set(i+1, 'arm.'+k, rot=[((0, 1, 0), -s*b*1.55), ((1, 0, 0), -.42*b)])


BODY_MASK = [(0, .088), (.15, .115), (.243, .22), (.262, .37), (.236, .485), (.204, .517, 1), (.283, .562),
             (.297, .645), (.232, .692, 1), (.228, .775), (.198, .838), (.14, .860), (.084, .830), (.051, .715, 1), (0, .727)]
# 白的那层比浅紫那层小一圈，肚皮底下多让出一道弯弯的影子
WHITE_MASK = [(0, .150), (.13, .166), (.222, .245), (.252, .37), (.227, .488), (.196, .520, 1), (.272, .572),
              (.285, .645), (.221, .690, 1), (.217, .772), (.190, .826), (.14, .846), (.093, .820), (.056, .698, 1), (0, .712)]


def settle(body, at=.64, low=.42):
    # 眼睛整个跟着头，眼睛底下的皮也要整个跟着头，不然一鼓一缩皮就盖过眼睛
    z = body.v[:, 2]
    t = smoothstep(low, at - .02, z)
    mov = body.w.get('body', np.zeros(len(z))) + body.w.get('head', np.zeros(len(z)))
    body.w['head'], body.w['body'] = mov * t, mov * (1 - t)


def build():
    m = Mon('paintdrop', gait='biped', energy=.95, heaviness=.9, plant=True, ear_soft=.9, habit='look',
            attack_style='lunge')
    m.bone('body', None, (0, 0, .16), (0, 0, .52))
    m.bone('head', 'body', (0, 0, .52), (0, 0, .95))
    m.bone('arm.L', 'body', (.285, -.09, .491), (.346, -.236, .350), both=True)
    m.bone('leg.L', None, (.16, 0, .20), (.17, -.03, 0), both=True)

    c = Clay(k=.045)
    c.bean([(.075, 0, 0), (.098, .200, .182), (.155, .300, .274), (.23, .348, .320), (.35, .371, .339),
            (.45, .354, .324), (.53, .327, .300), (.64, .322, .292), (.76, .312, .278), (.86, .276, .248),
            (.925, .222, .200), (.972, .148, .134), (.997, .066, .060), (1.004, 0, 0)],
           bones=['body', 'head'], name='torso')
    c.ell((0, -.157, .616), (.283, .159, .13), k=.061, bone='head', name='cheeks')
    c.ell((.205, -.128, .642), (.152, .168, .118), k=.035, bone='head', both=True, name='puff.L')
    c.tube([(.14, 0, .24), (.165, -.012, .11), (.168, -.025, .06)], r=[.095, .083, .070], bone='leg.L', both=True,
           name='leg.L')
    c.ell((.170, -.021, .053), (.081, .085, .053), bone='leg.L', both=True, k=.03, name='foot.L')
    torso = [c.prim_id(n) for n in ('torso', 'cheeks', 'puff.L', 'puff.R')]

    dots = []
    top = ((.012, -.13, .032), (-.082, -.155, .025), (.098, -.14, .019),
                                                  (.118, -.174, .018), (.038, -.20, .016), (-.04, .02, .026),
                                                  (.09, .07, .018))
    for ang, z, r in ((80, .755, .040), (92, .665, .022), (72, .625, .019), (84, .555, .031), (108, .60, .018),
                      (78, .455, .019), (88, .395, .027), (74, .315, .044), (96, .255, .022), (112, .34, .019),
                      (116, .72, .022)):
        dots.append((ang, 0, z, r))
        dots.append((-ang - 4, 0, z + .012, r * .92))
    # 背后也撒满：大小错开
    for ang, z, r in ((180, .66, .052), (148, .79, .031), (207, .53, .040), (162, .42, .045), (196, .84, .024),
                      (140, .50, .022), (216, .70, .027), (188, .28, .034), (142, .26, .026), (178, .50, .016)):
        dots.append((ang, 0, z, r))
    skin = Skin(PUR,
                patch(SHADE, shape='front', c=(0, 0, 0), poly=smooth_poly(BODY_MASK, sym=True), prim=torso, back_cut=.0),
                patch(WHITE, shape='front', c=(0, 0, 0),
                      poly=smooth_poly(WHITE_MASK, sym=True), prim=torso, back_cut=.02),
                strokes(SHADE, [[(-.094, -.32, .519), (-.05, -.33, .507), (.02, -.33, .499), (.12, -.31, .505),
                                 (.158, -.27, .522)]], w=.012, depth=.12, both=False),
                spots(YEL, paint_spots(c, top, dots), both=False, stretch=(1, 1, 1.09)))
    body = m.add(c.build('body', skin, tris=2960, voxel=.014, face=False))
    settle(body)

    m.add(limb(body, [(.278, -.084, .492), (.325, -.150, .430), (.346, -.205, .383), (.346, -.236, .350)],
               r=[.060, .056, .047, .034], bone='arm.L', skin=Skin(PUR, gradient(PUR_D, axis=(0, 0, -1), lo=-.369, hi=-.30)),
               tris=298, until=.21), both=True)

    face(m, body, style='bead', at=(0, -.31, .734), size=(.090, .138), gap=.136, iris=EYE_LO, pupil=EYE_HI, rim=NAVY,
         mouth=None, cheek=None, skin_col=WHITE)
    m.add(face_draw(body, (0, -.33, .658), [('line', [(-.052, .012), (-.025, -.005), (0, -.011), (.026, -.005),
                                                      (.052, .012)], .013, NAVY)]))

    # 小圆耳朵：厚厚的，里面一团深紫
    e = Puff([(-.055, -.03), (-.093, .045), (-.078, .11), (-.03, .143), (.03, .143), (.078, .11), (.093, .045),
              (.055, -.03)], at=(.217, -.048, .858), dir=(.55, 0, .84), face=(.25, -1, -.1), thick=.085, rim=.026,
             cup=.22)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .11), both=True)
    m.add(e.part('ear.L', Skin(PUR, e.fill('#743687', [(-.05, .015), (-.06, .07), (-.025, .105), (.025, .105),
                                                       (.058, .07), (.048, .018), (0, .002)], sides='front'),
                               e.fill(PUR_D, [(-.052, .03), (-.02, .082), (.035, .088), (.055, .045), (.02, .06),
                                              (-.02, .05)], sides='front')),
                 bone='ear.L', tris=220), both=True)
    tex_dense(m, {'ear*': .7, 'arm*': .5})
    return clip_tweak(m, splash_motion)
