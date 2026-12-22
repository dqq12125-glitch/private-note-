# 小熔岩，圆鼓鼓的腮、短鳍状小手和一朵浮在头顶的火
from kit import *
from kit.parts import _tube_mesh, _wrap_part

ORANGE, PEACH, GOLD = '#fa7846', '#fac599', '#ffbd38'
INK, EYE = '#843320', '#672d21'
BIB = [(0, .108), (.12, .123), (.205, .191), (.23, .305), (.21, .405),
       (.178, .48), (.212, .531), (.232, .587), (.213, .633), (.155, .654),
       (.084, .64), (0, .659)]


def build():
    m = Mon('lavalet', gait='hop', habit='look', energy=1.02, ear_soft=.86, attack_style='lunge')
    m.bone('body', None, (0, 0, .12), (0, 0, .49))
    m.bone('head', 'body', (0, 0, .49), (0, 0, .86))
    m.bone('leg.L', None, (.135, 0, .167), (.14, -.03, 0), both=True)
    m.bone('arm.L', 'body', (.22, -.046, .45), (.316, -.098, .28), both=True)
    m.bone('ear.L', 'head', (0, 0, .883), (0, 0, 1.062))

    c = Clay(k=.05)
    c.bean([(.074, 0, 0), (.289, .318, .281), (.327, .314, .281), (.51, .268, .235),
            (.62, .263, .243), (.644, .262, .242), (.88, 0, 0)], bones=['body', 'head'], name='pear')
    c.ell((0, -.123, .569), (.228, .156, .112), k=.072, bone='head', name='muzzle')
    c.ell((.14, -.015, .109), (.095, .119, .11), rot=(0, 14, 0), bone='leg.L', both=True, name='leg.L')
    # 用曲面上的圆斑绕过头顶和两胁，背后留出橙色底
    marks = []
    for z, x, y, r in [(.64, .29, -.69, .044), (.62, .65, -.82, .017), (.62, .99, -.32, .033),
                       (.62, 1, -.38, .025), (.60, 1, -.57, .016), (.64, .96, .24, .027),
                       (.64, .5, .92, .039), (.65, .25, .91, .016), (.31, 1, .41, .029), (.393, .59, .87, .024),
                       (.43, .8, .79, .017),
                       (.32, .74, .86, .021), (.26, 1, -.41, .025), (.215, .96, -.55, .02)]:
        p, _ = c.surface((0, 0, z), (x, y, 1 if z > .61 else .42 if z > .5 else -.45))
        marks.append((*p, r))
    skin = Skin(ORANGE, gradient('#d75132', axis=(0, 0, -1), lo=-.4, hi=-.06, alpha=.72),
                spots(GOLD, marks), patch(PEACH, shape='front', c=(0, 0, 0), depth=.02,
                                          poly=smooth_poly(BIB, sym=True)),
                spots('#ff8951', [(.138, -.115, .066, .06)], stretch=(1, 1, .93)))
    body = m.add(c.build('body', skin, tris=2370, face=False))
    m.add(limb(body, [(.21, -.031, .45), (.273, -.061, .401), (.329, -.104, .298),
                      (.338, -.132, .268)], r=[.065, .084, .078, .061], bone='arm.L', tris=362,
               skin=Skin(ORANGE, spots(GOLD, [(.275, -.141, .423, .027), (.322, -.134, .388, .018),
                                               (.369, -.125, .352, .019), (.336, -.035, .364, .022)],
                                        both=False))), both=True)
    face(m, body, style='bead', at=(0, -.226, .67), size=(.076, .096), gap=.118,
         iris='#d89361', pupil=EYE, rim=EYE, mouth=None, cheek=None, skin_col=ORANGE)
    m.add(face_draw(body, (0, -.296, .591), [
        ('line', [(-.062, .009), (-.056, -.006), (-.03, -.016), (0, .005),
                  (.03, -.009), (.054, -.006), (.062, .013)], .009, INK),
        ('oval', (0, .039, .021, .014), INK), ('oval', (.001, .042, .013, .006), '#d88a67')]))
    for i, dz in enumerate((.014, -.012)):
        pts = [(.154, -.219, .591 + dz), (.203, -.269, .59 + 1.46 * dz),
               (.258, -.26, .567 + dz * 2.1)]
        m.add(strip_decal(_wrap_part(f'whisker{i}.L', *_tube_mesh(pts, [.002, .0041, .0007], segs=5, samples=6),
                                     Skin(INK), line=.16, bone='head'), bins=8), both=True)
    f = Puff([(0, 0), (-.058, .017), (-.068, .064), (-.041, .114), (-.04, .151, 1),
              (-.016, .119, 1), (-.018, .171), (.021, .217, 1), (.012, .174),
              (.051, .126), (.068, .064), (.05, .018)], at=(0, 0, .892),
             dir=(0, 0, 1), face=(.26, -1, 0), thick=.103, rim=.017)
    flame = m.add(f.part('spark', Skin('#ff8024', f.edge('#ed4819', .012),
                       f.fill('#ffdb57', [(0, .009), (-.035, .042), (.005, .117, 1),
                                          (.012, .053), (.03, .067, 1), (.033, .031)]), shade=0),
                       bone='ear.L', tris=498))
    flame.glow = .88
    flame.loose = True
    return m
