# 夜光蛾，上翼的三角星群和下翼的星链都用同一套局部坐标，正反面完全对齐。
from kit import *
from kit.anim import _ClipWriter
import numpy as np

BLUE, SHADOW, PALE, INK, GOLD = '#6b74bb', '#4b5394', '#c9cee6', '#332952', '#ffe371'
MASK = [(0, .56), (.069, .571), (.113, .6), (.125, .638), (.108, .66, 1),
        (.11, .701), (.088, .737), (.052, .745), (0, .719)]

# 从翅根起量，相邻星点之间留出暗色的间隙。
UPPER = [(-.025, -.032), (.002, .102), (.108, .245), (.257, .37), (.386, .429),
         (.452, .415), (.462, .341), (.393, .195), (.352, .062), (.301, -.003), (.178, -.04)]
LOWER = [(-.03, .006), (.092, .025), (.228, -.015), (.302, -.08), (.292, -.164),
         (.203, -.254), (.13, -.272), (.07, -.232), (.016, -.158)]


def sky(w, upper):
    if upper:
        groups = [[(.072, .119), (.165, .19), (.116, .204)],
                  [(.082, .048), (.186, .068), (.159, .012), (.082, .048)],
                  [(.23, .151), (.295, .147), (.348, .223)],
                  [(.231, .243), (.225, .292), (.322, .327), (.362, .279)]]
        stars = [(.365, .376, .022, 4), (.26, .081, .021, 4), (.165, .19, .016, 5), (.348, .223, .018, 5)]
        dots = [(.036, .09), (.089, .228), (.146, .232), (.225, .19), (.313, .358),
                (.406, .332), (.303, .255), (.181, .129), (.281, .023), (.304, .105),
                (.098, -.001), (.228, -.004), (.279, .216), (.148, .289)]
    else:
        groups = [[(.107, -.058), (.17, -.085), (.241, -.132), (.182, -.025)],
                  [(.188, -.159), (.144, -.183), (.169, -.222)]]
        stars = [(.107, -.058, .017, 4), (.241, -.132, .018, 5)]
        dots = [(.08, -.114), (.251, -.061), (.223, -.178), (.095, -.203),
                (.144, -.14), (.232, -.092), (.068, -.009), (.128, -.021)]

    def paint(ctx, cur):
        x, y, _ = w.local(ctx.pos)
        dist = np.full(len(x), 1.)
        for path in groups:
            for (a, b), (u, v) in zip(path, path[1:]):
                dx, dy = u-a, v-b
                r = .012 / np.hypot(dx, dy)
                t = np.clip(((x-a)*dx + (y-b)*dy) / (dx*dx + dy*dy), r, 1-r)
                dist = np.minimum(dist, np.hypot(x-a-t*dx, y-b-t*dy) - .0017)
        for i, (a, b) in enumerate(dots + [p for path in groups for p in path]):
            radius = (.004, .006, .008)[i % 3] if i < len(dots) else (.006, .008)[i % 2]
            dist = np.minimum(dist, np.hypot(x-a, y-b) - radius)
        f = (1 - smoothstep(-.0014, .0014, dist))[:, None]
        return cur*(1-f) + rgb(GOLD)*f

    layers = [w.edge('#302956', .009), paint]
    for x, y, r, n in stars:
        poly = [(x + np.sin(a)*r*k, y + np.cos(a)*r*k, 1)
                for i, a in enumerate(np.arange(2*n)*np.pi/n) for k in [1 if i % 2 == 0 else .44]]
        layers.append(w.fill(GOLD, poly))
    return Skin('#534488', *layers)


def two_joint(m, part, puff, a, b, lo, hi, axis=None):
    """一整片翅膀分成两节：内节骨头不动，外节 wing.tip 从 a 到 b（剪影里的点），权重沿翅长平滑过渡。返回左右两块"""
    r, t = np.array(puff.at(*a)), np.array(puff.at(*b))
    m.bone('wing.tipL', 'wing.L', r, t)
    m.bone('wing.tipR', 'wing.R', r * (-1, 1, 1), t * (-1, 1, 1))
    x, y, _ = puff.local(part.v)
    d = np.array(axis or (0., 1.)); d = d / np.linalg.norm(d)
    f = smoothstep(lo, hi, x * d[0] + y * d[1]).astype(F32)
    part.w = {'wing.L': 1 - f, 'wing.tipL': f}
    other = part.mirrored()
    other.w = {'wing.R': (1 - f).copy(), 'wing.tipR': f.copy()}
    return part, other


def build():
    m = Mon('nightmoth', gait='biped', habit='look', ear_soft=1.14, wing_speed=1.35,
            attack_style='wing', fx=[fx_lag(['wing.bl', 'wing.br'], frames=2, gain=.8)])
    m.bone('body', None, (0, 0, .18), (0, -.055, .565))
    m.bone('head', 'body', (0, -.055, .565), (0, -.099, .771))
    m.bone('leg.L', None, (.117, 0, .229), (.147, -.039, 0), both=True)
    c = Clay(k=.034)
    c.bean([(.165, 0, 0), (.316, .189, .166), (.392, .18, .16),
            (.514, .139, .13, -.026), (.644, 0, 0, -.063)], bones=['body'], name='torso')
    c.ell((0, -.098, .676), (.143, .135, .122), bone='head', name='head')
    c.ell((0, -.142, .628), (.139, .104, .083), bone='head', name='chin')
    c.ell((0, .147, .235), (.13, .174, .088), rot=(-31, 0, 0), bone='body', name='tail')
    c.ell((.117, -.018, .209), (.065, .075, .102), bone='leg.L', name='hip.L', both=True, k=.018)
    c.tube([(.124, -.012, .166), (.142, .004, .091), (.152, -.035, .036)],
           r=[.043, .033, .035], bone='leg.L', both=True, name='leg.L')
    c.ell((.154, -.067, .027), (.044, .066, .028), bone='leg.L', k=.017, both=True, name='foot.L')
    skin = Skin(BLUE, gradient(SHADOW, axis=(0, .5, -1), lo=-.24, hi=.08, alpha=.74),
                patch(PALE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True),
                      prim=[c.prim_id('head'), c.prim_id('chin')], depth=.02),
                patch(PALE, c=(0, -.151, .286), r=(.124, .184, .115), prim=c.prim_id('torso')),
                star(GOLD, (0, -.161, .467), size=.073, inner=.53, prim=c.prim_id('torso')))
    body = m.add(c.build('body', skin, tris=1650, face=False))
    face(m, body, style='bead', at=(0, -.23, .677), size=(.068, .074), gap=.064,
         iris=SHADOW, pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=PALE)
    sclera_eyes(m, '#4b426d', pupil=INK, rim=INK, frac=.79, inward=.2, fill=(.82, .861), glow='#665586', lift=.0006)
    m.add(face_draw(body, (0, -.247, .62), [
        ('line', [(-.032, .005), (-.018, -.004), (0, -.006), (.016, -.003), (.031, .006)], .006, INK),
        ('line', [(.028, .008), (.038, .004)], .005, INK)]))
    ant = Puff([(-.01, -.019), (.012, -.01), (.045, .067), (.081, .133), (.074, .165, 1),
                (.069, .202), (.044, .235), (.038, .184), (.01, .137), (-.014, .08)],
               at=(.054, -.151, .77), dir=(.26, -.18, 1), face=(.2, -1, 0), thick=.044, rim=.009, size=1.095)
    m.bone('ear.L', 'head', ant.at(0, 0), ant.at(.048, .212), both=True)
    m.add(ant.part('ear.L', Skin(BLUE, ant.edge(SHADOW, .01),
               ant.line('#393672', [(0, 0), (.015, .086), (.046, .157), (.049, .21)], .006)),
               bone='ear.L', tris=172), both=True)
    for bn, pts, radii in [
            ('arm.L', [(.112, -.04, .507), (.172, -.065, .469), (.244, -.066, .427),
                       (.275, -.105, .37)], [.032, .032, .029, .025]),
            ('arm.bl', [(.135, -.036, .414), (.196, -.047, .357), (.223, -.09, .282),
                        (.216, -.123, .243)], [.029, .036, .039, .03])]:
        m.bone(bn, 'body', pts[0], pts[-1], both=True)
        m.add(limb(body, pts, r=radii, bone=bn, skin=Skin(BLUE, tip(SHADOW, start=.85, soft=.15)),
                   tris=135, voxel=.007), both=True)
    for upper, bn, outline, pos, count in [
            (True, 'wing.L', UPPER, (.097, .05, .531), 345),
            (False, 'wing.bl', LOWER, (.125, .07, .492), 244)]:
        w = Puff(outline, at=pos, dir=(0, 0, 1), face=(.225 if upper else .245, -1, 0),
                 thick=.039, rim=.009, bend=-9 if upper else 0, cup=.045)
        m.bone(bn, 'body', pos, w.at(.304, .261) if upper else w.at(.218, -.133), both=True)
        wing = flat_decal(w.part(bn, sky(w, upper), bone=bn, tris=count), w, res=166 if upper else 112)
        wing.glow = .23
        if upper:      # 上翅分两节：沿翅根到翅尖的斜线分
            pair = two_joint(m, wing, w, (.19, .165), (.43, .39), .22, .40, axis=(.76, .65))
        else:
            pair = wing, wing.mirrored()
        m.add(pair_parts(list(pair)))
    return clip_tweak(m, flight)


X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


def turn(a, f, bone, *rots, **kw):
    """第 f 帧把 bone 按几个（世界轴, 角度）依次转"""
    a.set(f, bone, rot=[(ax, np.radians(d)) for ax, d in rots], **kw)

def flight(cw):
    # 走路、出招这些动作里外节不许自己转：样子跟原来一整片翅膀完全一样
    if cw.name not in ('fly', 'glide'):
        for f in range(1, cw.span+2):
            for k in ('L', 'R'):
                cw.set(f, 'wing.tip'+k, rot=[])
    if cw.name != 'happy':
        return
    a = _ClipWriter(cw.info, 'fly', 24, loop=True)
    for f in range(1, 26):
        p = (f-1) * np.pi / 12
        a.set(f, 'root', loc=(0, 0, .22 - .032*np.cos(p-.3)))
        turn(a, f, 'body', (X, 36 + 3*np.sin(p-.8)))
        turn(a, f, 'head', (X, -29 - 3*np.sin(p-1.1)))
        for s, k in [(1, 'L'), (-1, 'R')]:
            turn(a, f, 'wing.'+k, (Y, s*(16 + 32*np.sin(p))), (Z, s*(6 + 10*np.cos(p))), (X, -20))
            turn(a, f, 'wing.tip'+k, (Y, s*(4 + 24*np.sin(p-1.05))), (Z, s*6*np.cos(p-1.05)))
            turn(a, f, 'wing.b'+k.lower(), (Y, s*(-6 + 24*np.sin(p))), (Z, s*(10 + 8*np.cos(p))), (X, -8))
            turn(a, f, 'leg.'+k, (X, 34 + 5*np.sin(p-1.2)))
            turn(a, f, 'arm.'+k, (X, 12 + 5*np.sin(p-.7)), (Y, -s*8))
            turn(a, f, 'arm.b'+k.lower(), (X, 18 + 5*np.sin(p-1.1)), (Y, -s*5))
            turn(a, f, 'ear.'+k, (X, -20 + 7*np.sin(p-1.4)))
    a.commit()
