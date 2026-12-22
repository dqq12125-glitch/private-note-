# 月光兔：蜜黄耳心，短手捧在星星两旁，后腰的金点一直撒到绒尾根
from kit import *

FUR, CREAM, INK, GOLD = '#f8f4ec', '#ffeab7', '#492f18', '#ffd253'
MASK = [(0, .433), (.113, .45), (.157, .495), (.153, .539), (.117, .586),
        (.076, .651), (.014, .608), (0, .568)]


def build():
    m = Mon('moonbunny', gait='hop', habit='ear_flick', ear_soft=.76, tail_wag=.5, energy=1.04)
    m.bone('body', None, (0, 0, .139), (0, -.028, .437))
    m.bone('head', 'body', (0, -.028, .437), (0, -.056, .735))
    m.bone('leg.L', None, (.124, 0, .194), (.121, -.041, 0), both=True)
    m.bone('arm.L', 'body', (.124, -.068, .39), (.078, -.2, .32), both=True)
    m.bone('tail1', 'body', (0, .152, .229), (.16, .325, .258))
    c = Clay(k=.037)
    c.ell((0, .017, .259), (.192, .183, .175), bone='body', name='tummy')
    c.ell((0, -.026, .378), (.149, .136, .149), bone='body', name='chest')
    c.ell((0, -.058, .601), (.175, .159, .157), bone='head', name='head')
    c.ell((0, -.086, .542), (.194, .158, .112), bone='head', name='cheeks')
    c.ell((.128, .006, .174), (.094, .134, .114), bone='leg.L', name='thigh.L', k=.018, both=True, crease=.4)
    c.ell((.125, -.014, .093), (.054, .062, .073), bone='leg.L', name='heel.L', both=True, k=.02)
    c.ell((.126, -.069, .038), (.065, .098, .039), bone='leg.L', name='foot.L', both=True, k=.023)
    face_ids = [c.prim_id('head'), c.prim_id('cheeks')]
    chest = [c.prim_id('tummy'), c.prim_id('chest')]
    spots_g = spot_groups(c, [((1, .04, .36), 7, 22, (.01, .026)), ((-1, .14, .39), 6, 23, (.008, .023)),
                        ((.43, 1, .38), 5, 27, (.009, .022)), ((-.76, 1, -.16), 4, 21, (.008, .02))],
                        center=(0, .014, .273), gap=.008, seed=24)
    skin = Skin(FUR, patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), prim=face_ids),
                patch(CREAM, shape='front', c=(0, 0, .254), r=(.129, .13), prim=chest),
                star(GOLD, (0, -.166, .242), size=.069, prim=chest),
                spots(GOLD, spots_g, both=False),
                strokes('#775439', [[(x, -.15, .059), (x - .002, -.164, .043), (x, -.169, .016)]
                                    for x in (.106, .145)], w=.004, prim=[c.prim_id('foot.L'), c.prim_id('foot.R')]))
    body = m.add(c.build('body', skin, tris=2040, face=False))
    face(m, body, style='bead', at=(0, -.215, .6), size=(.071, .089), gap=.083,
         iris='#86532b', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=CREAM)
    sclera_eyes(m, '#815733', pupil=INK, rim=INK, frac=.69, inward=.19, fill=(.73, .74))
    m.add(face_draw(body, (0, -.242, .535), [
        ('line', [(0, .011), (0, -.019)], .0058, INK),
        ('line', [(-.042, -.016), (-.033, -.026), (-.017, -.028), (0, -.018),
                  (.017, -.028), (.033, -.026), (.042, -.016)], .0064, INK),
        ('fill', [(-.024, .021), (0, .021), (.024, .021), (0, -.006)], INK),
        ('fill', [(-.019, .017), (0, .016), (.019, .017), (0, -.001)], '#ed9c86'),
        ('oval', (-.006, .014, .008, .003), '#fff1db')]))
    # 每只手腕两道趾缝，从手背延伸到指尖
    m.add(limb(body, [(.119, -.069, .393), (.136, -.138, .347), (.109, -.18, .338), (.079, -.199, .321)],
               r=[.043, .048, .044, .038], bone='arm.L', tris=252,
               skin=Skin(FUR, spots(GOLD, [(.126, -.221, .34, .009), (.146, -.206, .332, .006), (.135, -.214, .32, .008)]),
                         strokes('#704b30', [[(.074, -.231, .338), (.058, -.229, .328), (.054, -.216, .314)],
                               [(.083, -.233, .317), (.073, -.225, .307), (.074, -.214, .296)]], w=.0036))), both=True)
    e = Puff([(0, -.041), (.066, .024), (.077, .157), (.067, .241), (.025, .299), (0, .31)],
             sym=True, at=(.093, -.052, .695), dir=(.349, .095, 1), face=(.19, -1, .13),
             thick=.087, rim=.014, bend=-11, cup=.24)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .267), both=True)
    inner = [(0, .018), (.039, .069), (.048, .158), (.032, .222), (0, .25)]
    m.add(e.part('ear.L', Skin(FUR, e.fill(GOLD, inner, sym=True, sides='front'),
                 e.line('#986731', [(-.023, .04), (-.045, .123), (-.036, .212), (0, .251)], .005, sides='front'),
                 e.line('#ffe690', [(.009, .066), (.021, .17), (.007, .229)], .014, sides='front')),
                 bone='ear.L', tris=396), both=True)
    tuft = Puff([(-.022, -.011), (-.027, .044), (-.015, .071), (0, .055), (0, .033, 1),
                 (.018, .045), (.024, .033), (.005, -.012)], at=e.at(-.009, .013, .041),
                dir=(.41, 0, 1), thick=.028, rim=.006)
    m.add(tuft.part('tuft.L', Skin(CREAM), bone='ear.L', tris=92), both=True)
    t = Clay(k=.01)
    t.ell((.118, .272, .239), (.114, .129, .116), bone='tail1')
    for j, r in enumerate([.054, .061, .047, .061, .048, .061, .05, .058, .044]):
        a = j * np.pi * 2 / 9
        t.ell((.139 + .094*np.sin(a), .281 + .073*np.sin(a), .243 + .109*np.cos(a)), (r, r, r), bone='tail1')
    m.add(t.build('tail', Skin(CREAM, gradient('#edc583', axis=(0, 0, -1), lo=-.234, hi=-.11)),
                  face=False, sym=False, tris=556, voxel=.008))
    return m
