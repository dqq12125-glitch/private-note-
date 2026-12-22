# 刺鳞龙，颈后到尾尖有一列逐渐收小的扁刺，金纹骑在背脊上
from kit import *

JADE, MINT, INK = '#198b83', '#b1e0d6', '#13373c'
GOLD, SPIKE, DARK = '#efbc5d', '#65c4b5', '#28746e'
TAIL = [(0, .096, .268, .144), (.088, .25, .244, .123), (.201, .377, .295, .097),
        (.271, .442, .401, .074), (.275, .446, .507, .053), (.256, .425, .625, .03),
        (.285, .465, .713, .011)]
UNDER = [(0, (0, 0, -1)), (.29, (.23, .33, -1)), (.49, (.73, .68, -.6)),
         (.7, (.69, .73, .15)), (1, (.58, .81, -.25))]
THROAT = [(0, .122), (.115, .17), (.15, .296), (.129, .47), (.095, .569),
          (.086, .71), (0, .741)]


def fin(a, v, w, thick):
    # 尖端后掠，左右两面各鼓起一条棱
    a, v = np.array(a), np.array(v)
    side = unit(np.cross(v, (1, -.65, 0)))
    cross = unit(np.cross(side, v))
    return [a + side * w, a - side * w, a + cross * thick, a - cross * thick,
            a + v * .43 + cross * thick * .82, a + v * .43 - cross * thick * .82,
            a + v * .95 + side * .007, a + v - side * .004]


def build():
    m = Mon('spikescale', gait='biped', energy=.94, heaviness=1.09, plant=True,
            tail_wag=.58, habit='look', attack_style='swipe', arms_wide=True)
    m.bone('body', None, (0, .045, .176), (0, -.033, .435))
    m.bone('spine2', 'body', (0, -.033, .435), (0, -.108, .668))
    m.bone('head', 'spine2', (0, -.108, .668), (0, -.16, .91))
    m.bone('leg.L', None, (.158, .045, .286), (.175, 0, 0), both=True)
    m.bone('arm.L', 'spine2', (.133, -.123, .485), (.181, -.229, .296), both=True)
    t = Path(TAIL)
    bones = t.chain(m, 'tail', .05, 1., 3)
    c = Clay(k=.049)
    c.bean([(.113, 0, 0, .036), (.298, .216, .232, .015), (.353, .205, .223, -.008),
            (.508, .149, .167, -.069), (.635, .118, .128, -.107),
            (.743, .115, .124, -.13), (.79, 0, 0, -.14)], bones=['body', 'spine2', 'head'], name='torso')
    c.ell((0, -.166, .781), (.164, .162, .151), bone='head', name='head')
    # 眉弓向外挑起，颧骨托住眼睛的外角
    c.ell((.099, -.253, .854), (.047, .038, .023), rot=(0, -26, 26),
          bone='head', k=.017, both=True, name='brow.L')
    c.ell((.099, -.248, .78), (.049, .057, .067), bone='head', k=.032, both=True, name='cheek.L')
    c.ell((0, -.277, .734), (.131, .119, .062), bone='head', name='nose')
    c.ell((0, -.251, .69), (.144, .139, .06), bone='head', name='jaw')
    c.ell((.154, .05, .245), (.105, .137, .15), bone='leg.L', both=True, name='haunch.L')
    c.tube([(.164, .07, .202), (.177, .055, .123), (.177, .002, .061)],
           r=[.089, .076, .072], both=True, bone='leg.L', name='shin.L')
    c.ell((.18, -.046, .048), (.086, .119, .049), bone='leg.L', both=True, name='foot.L')
    bands = []
    for z, y, r, dz in [(.606, -.106, .127, -.039), (.531, -.078, .151, -.075),
                        (.455, -.045, .186, -.089), (.372, .017, .212, -.065)]:
        bands.append(surf_line(c, (0, y, z), [(0, y+r, z, .016), (.43*r, y+.91*r, z+.19*dz, .015),
                      (.8*r, y+.6*r, z+.61*dz, .01), (.98*r, y+.16*r, z+dz, .001)]))
    skin = Skin(JADE, patch(MINT, shape='front', c=(0, 0, 0), depth=.01, poly=smooth_poly(THROAT, sym=True),
                            prim=c.prim_id('torso')),
                patch(MINT, c=(0, -.292, .675), r=(.164, .159, .043)),
                spots(MINT, [(.105, -.295, .712, .054)], stretch=(1, 1.45, .85)),
                tiger_stripes(GOLD, bands, prim=c.prim_id('torso')))
    body = m.add(c.build('body', skin, tris=2010, face=False))
    m.add(limb(body, [p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=bones, name='tail',
               skin=Skin(JADE, tube_belly(MINT, t, UNDER, width=[(0, 61), (.39, 53), (.67, 0), (1, 0)]),
                         tube_bands(GOLD, t, [.361, (.572, .85), (.733, .61)], UNDER, w=.015,
                                    reach=96, slant=.018)), tris=506, reach=.06, until=.27))
    fins = [('head', (0, -.239, .887), (0, .065, .096), .064),
            ('head', (0, -.143, .908), (0, .074, .075), .053),
            ('head', (0, -.037, .835), (0, .102, .037), .061),
            ('head', (0, -.017, .759), (0, .107, -.009), .056),
            ('spine2', (0, .002, .666), (0, .094, -.012), .05),
            ('spine2', (0, .033, .564), (0, .086, .035), .054),
            ('spine2', (0, .097, .477), (0, .113, .102), .074),
            ('body', (0, .171, .401), (.016, .106, .096), .062)]
    for j, f in enumerate((.3, .43, .56, .67, .777, .839)):
        up = -interp_keys(UNDER, f)[0]
        a, n = t.surf(f, up, .55)
        v = n * (.105 - .006*j) + t.tan(f) * .024
        fins.append((bones[min(2, int(f*3))], a, v, .051 - .004*j))
    for i, (bone, a, v, w) in enumerate(fins):
        m.add(flat_part(f'fin{i}', [fin(a, v, w, w*.49)], SPIKE, hi='#a5e8d8', lo=DARK, bone=bone))
    horn = Clay(k=.01)
    horn.tube([(.095, -.13, .861), (.122, -.101, .907), (.146, -.054, .955), (.172, .003, .998)],
              r=[.041, .038, .026, .006], bone='head')
    m.add(horn.build('horn.L', Skin(GOLD, gradient('#fee7a1', lo=.91, hi=.99)),
                     tris=117, voxel=.006, sym=False, face=False), both=True)
    m.add(limb(body, [(.122, -.119, .48), (.175, -.125, .418), (.197, -.15, .38),
                      (.183, -.215, .311), (.171, -.245, .289)], r=[.054, .06, .05, .051, .042],
               bone='arm.L', skin=Skin(JADE), tris=199), both=True)
    for bone, claws in [('leg.L', [prism_pts((.18 + .048*i, -.136 + abs(i)*.013, .032),
                                      (.27*i, -1, -.32), .066, (.029, .026), sides=7, tip=.72)
                                     for i in (-1, 0, 1)]),
                        ('arm.L', [prism_pts((.17 + .028*i, -.255, .272), (.41*i, -.47, -1),
                                             .046, .016, sides=5, tip=.79, bury=.01) for i in (-1, 0, 1)])]:
        m.add(flat_part('claw'+bone, claws, '#8fd1c5', hi=MINT, lo=DARK, bone=bone, sharp=52), both=True)
    face(m, body, style='bead', at=(0, -.31, .813), gap=.068, size=(.081, .087), tilt=5,
         iris=INK, pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=JADE)
    eyes_paint(m, iris='#24535a', pupil=INK, rim=INK, cut=.29, slope=.69,
               iris_r=.55, look=(-.13, -.09), line=.18)
    m.add(face_draw(body, (0, -.396, .711), [
        ('fill', [(.037, .001), (.044, .035), (.068, .012)], INK),
        ('fill', [(.043, .006), (.046, .027), (.061, .011)], '#ffffff'),
        ('line', [(-.092, .024), (-.059, .006), (-.019, .009), (.038, .001),
                  (.077, .014), (.091, .035)], .008, INK),
        ('line', [(-.041, .052), (-.037, .061), (-.031, .064)], .009, INK),
        ('line', [(.031, .052), (.038, .064), (.045, .061)], .009, INK)], offset=.0021))
    return m
