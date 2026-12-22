# 泥饼饼：心形脸连着浅陶色的大肚子，杏色碎斑从额头绕向后背
from kit import *

CLAY, LIGHT, INK, APRICOT = '#926b5e', '#c8afa2', '#34211e', '#ffb381'
MASK = [(0, .078), (.144, .094), (.241, .167), (.277, .282), (.256, .445),
        (.18, .535, 1), (.234, .608), (.252, .714), (.206, .797), (.117, .834),
        (0, .79)]


def build():
    m = Mon('mudpie', gait='hop', heaviness=1.15, energy=.95, habit='look', attack_style='stomp')
    m.bone('body', None, (0, 0, .12), (0, 0, .54))
    m.bone('head', 'body', (0, 0, .54), (0, 0, .96))
    m.bone('leg.L', None, (.194, 0, .164), (.196, -.01, 0), both=True)
    m.bone('arm.L', 'body', (.326, -.092, .48), (.359, -.225, .333), both=True)

    c = Clay(k=.043)
    c.bean([(.067, 0, 0), (.333, .401, .36), (.388, .399, .363),
            (.56, .371, .331), (.687, .343, .313, -.016), (.70, .34, .31, -.016),
            (1, 0, 0, -.018)], bones=['body', 'head'], name='torso', w_blur=.018)
    c.ell((0, -.072, .64), (.35, .279, .149), bone='head', k=.064, name='cheeks')
    c.ell((.19, -.015, .117), (.111, .128, .118), bone='leg.L', both=True, name='leg.L', crease=.23)
    # 斑点按经度和高度贴到曲面上，越靠近头顶越扁
    flecks = []
    for deg, z, r in [(-44, .875, .012), (-22, .931, .026), (-10, .888, .011),
                      (15, .881, .017), (41, .946, .011), (45, .907, .028), (42, .848, .013),
                      (64, .81, .032), (58, .693, .021), (79, .741, .012), (83, .66, .011),
                      (90, .582, .032), (73, .55, .012), (81, .49, .013), (89, .426, .023),
                      (96, .3, .014), (120, .74, .02), (130, .703, .012), (124, .63, .03),
                      (148, .866, .019), (166, .846, .011), (162, .92, .026), (195, .883, .015),
                      (210, .752, .028), (220, .8, .013), (228, .67, .017), (209, .628, .013),
                      (242, .46, .029), (239, .382, .014), (268, .594, .018), (274, .704, .026),
                      (287, .78, .012), (268, .84, .019), (274, .4, .014), (259, .321, .024)]:
        a = np.radians(deg)
        pos, _ = c.surface((0, 0, z), (np.sin(a), -np.cos(a), 0))
        flecks.append((*pos, r))
    skin = Skin(CLAY, gradient('#785147', axis=(0, 0, -1), lo=-.48, hi=-.03, alpha=.66),
                spots(APRICOT, flecks, both=False, stretch=(1, 1, 1.12)),
                patch(LIGHT, shape='front', c=(0, 0, 0), depth=.01, poly=smooth_poly(MASK, sym=True),
                      prim=[c.prim_id('torso'), c.prim_id('cheeks')]),
                patch('#ad887c', shape='front', c=(0, 0, 0), depth=.01,
                      poly=smooth_poly([(0, .493), (.046, .501), (.071, .524, 1), (0, .514)], sym=True)))
    body = m.add(c.build('body', skin, tris=3310, face=False))
    m.add(limb(body, [(.309, -.082, .49), (.354, -.176, .42), (.359, -.225, .333)],
               r=[.06, .072, .076], skin=Skin(CLAY), tris=310, reach=.035, until=.29), both=True)
    face(m, body, style='bead', at=(0, -.34, .718), gap=.132, size=(.105, .109),
         pupil=INK, rim=INK, iris='#59392e', mouth=None, cheek=None, skin_col=LIGHT)
    m.add(face_draw(body, (0, -.35, .651), [
        ('line', [(-.052, .012), (-.033, -.004), (0, -.01), (.031, -.004), (.052, .014)], .0115, INK)], offset=.0023))
    return m
