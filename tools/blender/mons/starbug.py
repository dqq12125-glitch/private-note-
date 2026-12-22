# 星星虫，短触角、心形脸斑和胸前金星随进化保留。背甲两边各有一颗大星。
from kit import *

BLUE, SHADOW, PALE, INK, GOLD = '#6b74bb', '#4b5394', '#c9cee6', '#332952', '#ffe371'
MASK = [(0, .438), (.102, .454), (.186, .51), (.193, .562), (.17, .594, 1),
        (.175, .652), (.153, .71), (.11, .742), (.05, .738), (0, .702, 1)]
BIB = [(0, .096), (.096, .116), (.146, .19), (.148, .303), (.117, .44), (.106, .5), (0, .51)]


def build():
    m = Mon('starbug', gait='quad', energy=.92, ear_soft=1.22, habit='ear_flick', attack_style='lunge')
    quad_rig(m, hip=(0, .122, .25), chest=(0, -.13, .356), top=(0, -.154, .79),
             legs=(.119, -.119, .126, .179))
    m.bone('arm.L', 'spine2', (.154, -.149, .409), (.102, -.302, .301), both=True)
    m.bone('arm.bl', 'spine2', (.18, -.078, .315), (.196, -.208, .206), both=True)
    c = Clay(k=.04)
    c.ell((0, .044, .264), (.218, .281, .182), bone='body', name='rump')
    c.ell((0, -.091, .325), (.202, .201, .227), bone='spine2', name='bib')
    c.ell((0, -.163, .628), (.221, .202, .199), bone='head', name='head')
    c.ell((0, -.22, .552), (.213, .173, .122), bone='head', name='chin')
    for bn, y in [('leg.fl', -.119), ('leg.bl', .126)]:
        c.ell((.119, y, .112), (.061, .069, .112), bone=bn, both=True, name=bn, k=.026)
    front = [c.prim_id('rump'), c.prim_id('bib')]
    skin = Skin(BLUE, gradient(SHADOW, axis=(0, 0, -1), lo=-.325, hi=0, alpha=.6),
                patch(PALE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True),
                      prim=[c.prim_id('head'), c.prim_id('chin')], depth=.02),
                patch(PALE, shape='front', c=(0, 0, 0), poly=smooth_poly(BIB, sym=True), prim=front),
                star(GOLD, (0, -.292, .34), size=.063, inner=.54, prim=front))
    body = m.add(c.build('body', skin, tris=1780, face=False))
    face(m, body, style='bead', at=(0, -.369, .62), size=(.096, .103), gap=.099,
         iris=SHADOW, pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=PALE)
    sclera_eyes(m, '#4b426d', pupil=INK, rim=INK, frac=.79, inward=.2, fill=(.82, .861), glow='#665586', lift=.0006)
    m.add(face_draw(body, (0, -.394, .534), [
        ('line', [(-.043, .006), (-.028, -.007), (0, -.012), (.027, -.006), (.043, .009)], .008, INK),
        ('line', [(.039, .011), (.052, .005)], .007, INK)]))

    # 两对胳膊，上面一对往胸前勾，下面一对靠在肚子两侧。
    for bn, pts, radii in [
            ('arm.L', [(.147, -.154, .417), (.196, -.207, .364), (.158, -.275, .317),
                       (.103, -.3, .301)], [.051, .053, .044, .033]),
            ('arm.bl', [(.17, -.079, .315), (.212, -.128, .246), (.196, -.208, .206)], [.046, .045, .038])]:
        m.add(limb(body, pts, r=radii, bone=bn, skin=Skin(BLUE, tip(SHADOW, start=.77, soft=.27, alpha=.55)),
                   tris=176), both=True)
    ant = Puff([(-.015, -.024), (.013, -.016), (.029, .07), (.022, .151), (.012, .207),
                (-.044, .218), (-.065, .172), (-.046, .13), (-.011, .103, 1), (-.009, .04)],
               at=(.084, -.238, .788), dir=(.565, -.39, 1), face=(.29, -1, 0),
               thick=.075, rim=.012, size=1.12)
    m.bone('ear.L', 'head', ant.at(0, 0), ant.at(0, .18), both=True)
    m.add(ant.part('ear.L', Skin(BLUE, ant.edge(SHADOW, .012),
                   ant.line('#393672', [(-.059, .162), (-.033, .132), (.002, .121)], .009)),
                   bone='ear.L', tris=269), both=True)

    # 背甲是向尾端倾斜的圆盖。星星按各自切平面投影，亮点绕过侧边。
    shell = Clay()
    shell.ell((0, .125, .353), (.265, .283, .218), rot=(-27, 0, 0), bone='body', name='shell')
    p, n = shell.surface((0, .125, .353), (1, -.018, .58))
    q, _ = shell.surface((0, .125, .353), (1, .46, -.16))
    shell_skin = Skin(BLUE, gradient(SHADOW, axis=(0, .34, -1), lo=-.28, hi=-.072),
                      band_layer('#3e447f', (0, -1, -.83), [(-.209, .6)]),
                      star(GOLD, p, dir=n, size=.095, inner=.54, rot=2, both=True, depth=.1),
                      spots(GOLD, [(*q, .045)]))
    m.add(shell.build('shell', shell_skin, tris=780, face=False))
    return m
