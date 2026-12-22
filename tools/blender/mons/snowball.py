# 雪球球，雪白的八字脸斑连到肚皮，耳背和尾巴是整块浅蓝
from kit import *

ICE, SNOW, BLUE, INK = '#c4e9fc', '#fcfaff', '#59c3ee', '#18455b'
MASK = [(0, .09), (.173, .117), (.239, .225), (.219, .393), (.16, .483),
        (.102, .531, 1), (.19, .565), (.23, .641), (.22, .702), (.189, .722),
        (.174, .788), (.128, .83), (.078, .826), (.046, .787), (.039, .728, 1), (0, .74)]


def build():
    m = Mon('snowball', gait='hop', energy=1.04, habit='ear_flick', ear_soft=.87, tail_wag=1.24)
    m.bone('body', None, (0, 0, .13), (0, 0, .51))
    m.bone('head', 'body', (0, 0, .51), (0, 0, .94))
    m.bone('leg.L', None, (.167, 0, .169), (.172, -.018, 0), both=True)
    m.bone('arm.L', 'body', (.267, -.007, .556), (.382, -.114, .37), both=True)
    m.bone('ear.L', 'head', (.182, 0, .87), (.226, 0, .98), both=True)
    m.bone('tail1', 'body', (0, .24, .197), (.317, .249, .21))

    c = Clay(k=.075)
    c.bean([(.062, 0, 0), (.314, .373, .336), (.385, .366, .33),
            (.556, .321, .292), (.673, .313, .29), (.719, .308, .286), (.978, 0, 0)],
           bones=['body', 'head'], name='snow')
    c.ell((0, -.153, .645), (.278, .162, .128), bone='head', name='cheek')
    c.ell((.169, -.015, .11), (.092, .109, .11), bone='leg.L', both=True, k=.029, name='foot.L')
    skin = Skin(ICE, gradient('#98cde7', axis=(0, 0, -1), lo=-.37, hi=0, alpha=.47),
                patch(SNOW, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.01),
                spots('#f0fbff', [(-.082, -.183, .916, .031)], stretch=(1.13, 1, .58), both=False))
    body = m.add(c.build('body', skin, tris=2380, face=False))
    face(m, body, at=(0, -.293, .739), style='bead', size=(.056, .087), gap=.116,
         pupil=INK, rim=INK, iris='#32647a', mouth=None, cheek=None, skin_col=SNOW)
    m.add(face_draw(body, (0, -.328, .673), [
        ('line', [(-.065, .006), (-.044, -.009), (0, -.017), (.041, -.009), (.065, .007)], .012, INK)]))

    m.add(limb(body, [(.244, .003, .564), (.326, -.036, .482), (.388, -.138, .39),
                      (.389, -.168, .365)], r=[.081, .092, .092, .077],
               skin=Skin(ICE, gradient('#a4d6f0', axis=(0, 0, -1), lo=-.415, hi=-.292)), tris=358), both=True)
    m.add(limb(body, [(0, .243, .195), (.185, .275, .178), (.323, .249, .2)],
               r=[.083, .078, .058], bone='tail1', skin=Skin(ICE), name='tail', tris=266))
    e = Clay(k=.02)
    e.ell((.217, -.021, .932), (.076, .057, .076), rot=(0, 0, 15), bone='ear.L')
    ear = e.build('ear.L', Skin(ICE, patch(BLUE, c=(.222, -.074, .921), r=(.062, .054, .061))),
                  tris=250, voxel=.005, face=False)
    m.add(ear, both=True)
    return m
