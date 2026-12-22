# 噗噗菇，圆耳朵和张成小圆圈的嘴。紫斑沿身子绕到背后。
from kit import *

FUR, SPOT, PALE, INK = '#d998e2', '#8731a4', '#fae8fe', '#512059'
MASK = [(0, .079), (.145, .104), (.226, .18), (.249, .304), (.229, .405),
        (.174, .482, 1), (.22, .57), (.211, .659), (.17, .737), (.092, .757),
        (.033, .727), (0, .714)]


def build():
    m = Mon('puffball', gait='hop', energy=.93, ear_soft=1.15, habit='ear_flick', attack_style='stomp')
    m.bone('body', None, (0, 0, .11), (0, 0, .48))
    m.bone('head', 'body', (0, 0, .48), (0, 0, .89))
    m.bone('leg.L', None, (.17, -.018, .15), (.17, -.035, 0), both=True)
    m.bone('arm.L', 'body', (.315, -.15, .457), (.31, -.28, .31), both=True)
    m.bone('ear.L', 'head', (.2, 0, .788), (.252, 0, .964), both=True)
    c = Clay(k=.032)
    c.bean([(.062, 0, 0), (.17, .321, .29), (.347, .401, .361), (.439, .395, .353),
            (.677, .334, .31), (.689, .33, .307), (.914, 0, 0)], bones=['body', 'head'], name='pear')
    c.ell((.17, -.027, .105), (.085, .104, .105), bone='leg.L', both=True, name='leg.L')
    # 按每一颗斑的高度和方位找表面，背脊避开左右镜像的接线。
    marks = []
    for a, z, r in [(0, .8, .025), (20, .856, .054),
                     (72, .655, .067), (68, .523, .033), (84, .465, .078), (73, .237, .088),
                     (107, .747, .046), (114, .59, .084), (108, .35, .044), (126, .218, .064),
                     (148, .403, .087), (149, .68, .055), (180, .777, .068), (180, .536, .039),
                     (180, .204, .079)]:
        t = np.deg2rad(a)
        p, _ = c.surface((0, 0, z), (np.sin(t), -np.cos(t), 0))
        marks.append((*p, r))
    skin = Skin(FUR, gradient('#b979c6', axis=(0, 0, -1), lo=-.43, hi=-.05, alpha=.56),
                spots(SPOT, marks, prim=c.prim_id('pear')),
                patch(PALE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True),
                      depth=.02, prim=c.prim_id('pear')))
    body = m.add(c.build('body', skin, tris=2350, face=False))
    arm = limb(body, [(.292, -.145, .456), (.329, -.19, .4), (.326, -.242, .338),
                      (.308, -.27, .308)], r=[.061, .065, .067, .059], bone='arm.L',
               skin=Skin(FUR, tip('#c488cc', start=.65, soft=.22)), tris=335)
    m.add(arm, both=True)

    # 粉色耳窝嵌在厚耳轮内，外侧和后脑保持同色。
    e = Puff([(0, -.058), (.09, -.032), (.122, .05), (.097, .137), (.023, .18),
              (-.059, .166), (-.114, .103), (-.115, .016), (-.067, -.04)],
             at=(.214, -.002, .815), dir=(.21, 0, 1), face=(.31, -1, 0), thick=.12, rim=.024, cup=.12)
    inside = [(0, -.013), (.061, .024), (.058, .086), (.012, .119),
              (-.042, .104), (-.063, .04), (-.035, -.002)]
    m.add(e.part('ear.L', Skin(FUR, e.fill('#713577', inside, sides='front'),
                 e.fill('#b97bc4', [(x*.84, y*.84+.006) for x, y in inside], sides='front'),
                 e.edge('#f1bef5', .014, alpha=.65)), bone='ear.L', tris=445), both=True)
    face(m, body, style='bead', at=(0, -.32, .651), size=(.076, .105), gap=.119,
         iris='#bf81c3', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=PALE)
    m.add(face_draw(body, (0, -.357, .58), [
        ('oval', (0, -.035, .028, .028), INK), ('oval', (0, -.035, .0205, .0205), '#bb7abc'),
        ('oval', (0, .038, .022, .012), INK), ('oval', (0, .039, .016, .007), '#c388c5')], offset=.0016))
    return m
