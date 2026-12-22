# 校铃铛：鼓起的钟腹、双道滚边和顶上的小摇柄
from kit import *

GOLD, HONEY, PALE, INK = '#ffc438', '#ca812b', '#fff2d5', '#704024'
MASK = [(0, .51), (.139, .523), (.218, .577), (.224, .686), (.176, .767),
        (.103, .795), (.042, .775), (0, .738)]
RINGS = [(.082, 0, 0), (.152, .285, .25), (.235, .375, .333), (.343, .39, .35),
         (.445, .359, .328), (.482, .356, .327), (.52, .361, .335), (.562, .354, .331),
         (.685, .316, .301), (.795, .252, .246), (.869, .143, .145), (.887, 0, 0)]


def crown(ctx, cur):
    x, y, z = ctx.pos.T
    radius = np.hypot(x, y+.066)
    for color, lo, hi in [(HONEY, .138, .148), ('#945025', 0, .077), ('#683c21', 0, .066)]:
        t = ((z > .8) * smoothstep(lo-.002, lo+.002, radius) * smoothstep(hi+.002, hi-.002, radius))[:, None]
        cur = cur * (1-t) + rgb(color) * t
    return cur


def build():
    m = Mon('schoolbell', gait='biped', plant=True, heaviness=1.26, habit='look',
            attack_style='stomp', ear_soft=.82, energy=.86)
    m.bone('body', None, (0, 0, .125), (0, 0, .495))
    m.bone('head', 'body', (0, 0, .495), (0, 0, .885))
    m.bone('leg.L', None, (.177, 0, .163), (.177, -.026, 0), both=True)
    m.bone('arm.L', 'body', (.302, -.13, .432), (.345, -.202, .286), both=True)
    m.bone('ear.L', 'head', (0, -.066, .881), (.042, -.096, .991))
    c = Clay(k=.03)
    c.bean(RINGS, bones=['body', 'body', 'head', 'head'], name='bell', samples=72)
    c.ell((.238, -.064, .808), (.077, .059, .076), bone='head', k=.02,
          crease=.28, name='lug.L', both=True)
    c.tube([(.184, .003, .151), (.18, -.02, .119), (.176, -.044, .085)],
           r=[.114, .099, .088], bone='leg.L', both=True, name='leg.L', k=.027)
    bell = c.prim_id('bell')
    skin = Skin(GOLD, gradient('#e5a030', axis=(0, 0, -1), lo=-.41, hi=-.047, alpha=.65),
                patch(PALE, shape='front', poly=smooth_poly(MASK, sym=True), c=(0, 0, 0), prim=bell),
                patch(PALE, c=(0, -.333, .226), r=(.22, .196, .196)),
                band_layer(HONEY, (0, 0, 1), [(.452, .463), (.476, .488)]),
                spots('#874629', [(.267, -.205, .618, .017), (.245, -.24, .576, .018),
                                   (.281, -.204, .579, .013), (.358, .086, .428, .019),
                                   (.341, .129, .391, .014), (.373, .063, .381, .012)],
                      stretch=(1.4, 1.5, 1)),
                crown, shade=.2)
    body = m.add(c.build('body', skin, tris=3030, face=False, voxel=.0075, relax=2))
    m.add(limb(body, [(.29, -.118, .412), (.337, -.185, .364), (.331, -.221, .286)],
               r=[.049, .063, .066], bone='arm.L', skin=Skin(GOLD, gradient(HONEY, axis=(0, 0, -1),
               lo=-.31, hi=-.226, alpha=.55)), tris=270, reach=.032), both=True)
    # 摇柄底部是一颗坐在深色凹座上的小圆珠
    m.add(limb(body, [(0, -.066, .859), (0, -.081, .897), (.018, -.089, .927), (.051, -.102, .985)],
               r=[.031, .036, .016, .015], bone='ear.L', skin=Skin('#eeb044',
               spots('#ffdf83', [(-.01, -.114, .91, .014)], both=False)),
               tris=312, voxel=.004, reach=.008))
    face(m, body, style='bead', at=(0, -.306, .669), size=(.09, .096), gap=.125,
         iris='#97562e', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=PALE)
    m.add(face_draw(body, (0, -.329, .607), [
        ('oval', (0, .027, .023, .013), INK), ('oval', (-.002, .031, .012, .004), '#c88b59'),
        ('oval', (0, -.027, .022, .023), INK), ('oval', (0, -.027, .014, .015), '#f1a27e')], offset=.0018))
    return m
