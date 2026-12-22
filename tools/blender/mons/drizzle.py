# 雨滴精，水蓝圆身，垂耳与双臂末端都收成饱满的水珠
from kit import *

BLUE, ICE, INK = '#77d5f1', '#d5f4ff', '#386f90'
MASK = [(0, .117), (.13, .138), (.222, .213), (.247, .351), (.212, .473),
        (.18, .535), (.234, .598), (.245, .677), (.214, .727),
        (.209, .796), (.171, .848), (.11, .862), (.045, .837), (0, .821)]


def build():
    m = Mon('drizzle', gait='hop', energy=1.08, ear_soft=1.14, habit='ear_flick', arms_wide=True)
    m.bone('body', None, (0, 0, .15), (0, 0, .56))
    m.bone('head', 'body', (0, 0, .56), (0, 0, .975))
    m.bone('ear.L', 'head', (.213, 0, .832), (.322, -.019, .721), both=True)
    m.bone('leg.L', None, (.148, 0, .17), (.146, -.028, 0), both=True)
    m.bone('arm.L', 'body', (.262, -.03, .52), (.354, -.161, .324), both=True)

    c = Clay(k=.05)
    c.bean([(.084, 0, 0), (.3, .334, .309), (.361, .333, .313), (.55, .282, .269),
            (.7, .288, .275), (.728, .285, .27), (1, 0, 0)],
           bones=['body']*3 + ['head']*4, name='torso', w_blur=.014)
    c.ell((0, -.07, .649), (.284, .23, .138), bone='head', name='chin')
    c.ell((.15, -.025, .132), (.105, .126, .133), bone='leg.L', both=True, name='foot.L', k=.028)
    front = [c.prim_id(n) for n in ('torso', 'chin')]
    skin = Skin(BLUE, gradient('#5bb7df', axis=(0, 0, -1), lo=-.53, hi=-.04, alpha=.74),
                top_light(.59, col='#b5ecff', thresh=.945, soft=.037),
                spots('#dbf9ff', [(.012, -.151, .948, .037)], stretch=(1.33, 1, .7), both=False),
                patch(ICE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), prim=front, depth=.01),
                patch('#b2d7e9', shape='front', c=(0, 0, 0), depth=.01, prim=front,
                      poly=smooth_poly([(0, .463), (.056, .477), (.087, .523), (.045, .518), (0, .513)], sym=True)),
                spots('#90e4f3', [(.147, -.125, .072, .053)], stretch=(1.09, 1.22, .96)))
    body = m.add(c.build('body', skin, tris=2520, face=False))
    # 水面亮边随曲面绕向后脑和手背
    for name, pts, radii in [
        ('ear.L', [(.201, .0, .827), (.264, -.022, .782), (.311, -.048, .735)], [.06, .075, .084]),
        ('arm.L', [(.249, -.035, .522), (.337, -.096, .446), (.354, -.161, .324)], [.061, .079, .077])
    ]:
        glaze = Skin(BLUE, gradient('#59afdc', axis=(0, 0, -1), lo=-pts[-1][2], hi=.065-pts[-1][2]),
                     top_light(.8, col='#bef3ff', thresh=.56, soft=.12))
        m.add(limb(body, pts, r=radii, skin=glaze, name=name, bone=name, tris=306), both=True)
    face(m, body, style='bead', at=(0, -.267, .752), size=(.089, .112), gap=.135,
         iris='#93cde4', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=ICE, light=(.28, .28))
    m.add(face_draw(body, (0, -.3, .68), [
        ('line', [(-.058, 0), (-.028, -.017), (.008, -.023), (.045, -.018), (.072, .005)], .011, INK),
        ('line', [(-.072, -.006), (-.06, .001), (-.054, .01)], .009, INK)]))
    # 前扑时抬下巴，放招时略收下巴，让视线留在对手身上
    def aim(cw):
        if cw.name in ('attack', 'cast'):
            for f in range(1, cw.span + 2):
                phase = np.pi * (f - 1) / cw.span
                angle = -12 if cw.name == 'attack' else 15
                add_turn(cw, 'head', f, (1, 0, 0), angle * np.sin(phase) ** 6)

    return clip_tweak(m, aim)
