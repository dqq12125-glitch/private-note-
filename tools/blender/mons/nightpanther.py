# 夜影豹：金色眼罩和斑点，围巾向左垂，长尾末端回弯
from kit import *
from kit.face import VectorCanvas
from kit.parts import _wrap_part, _tube_mesh

FUR, SLATE, GOLD, INK = '#404c55', '#84939e', '#ffd251', '#161d24'
TAIL = [(0, .287, .514), (.076, .455, .452), (.184, .593, .437),
        (.216, .671, .512), (.206, .641, .627), (.156, .547, .781),
        (.164, .562, .893), (.223, .666, .958)]
MASK = [(0, .778), (.062, .816), (.13, .827), (.161, .812, 1), (.144, .735),
        (.101, .706), (.034, .723), (0, .706)]
MUZZLE = [(0, .585), (.087, .614), (.092, .677), (.046, .695), (0, .693)]


def gaze(side, size):
    v = VectorCanvas(size, size, aa=4)
    shape = v.sd_curved_poly([(side*x, y) for x, y in [
        (-.806, -.416), (-.62, .274), (-.114, .666), (.431, .714),
        (.799, .42), (.689, -.307), (.18, -.682), (-.344, -.677)]])
    v.fill_gradient(shape, '#d58b32', GOLD, p0=(0, .69), p1=(0, 0))
    v.push_clip(shape)
    x = -.106*side
    v.fill(v.sd_ellipse(x, .074, .362, .57, rot=-6*side), INK)
    v.fill(v.sd_circle(x-.124, .296, .169), '#ffffff')
    v.fill(v.sd_circle(x+.114, -.19, .064), '#fff2ce')
    v.pop_clip()
    v.stroke(shape, INK, width=.17)
    return v.render()


def build():
    m = Mon('nightpanther', gait='quad', habit='tail_wag', energy=1.09, tail_wag=.56, ear_soft=.6)
    quad_rig(m, hip=(0, .241, .512), chest=(0, -.218, .524), neck=(0, -.292, .608),
             top=(0, -.354, .92), legs=(.122, -.228, .251, .448), tail=[TAIL[i] for i in (0, 3, 7)])
    c = Clay(k=.039)
    c.tube([(0, .242, .506), (0, .086, .486), (0, -.071, .485), (0, -.215, .512)],
           r=[.161, .153, .16, .171], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.215, .484), (.176, .182, .203), bone='spine2', name='bib')
    c.ell((.106, .251, .425), (.089, .115, .15), bone='leg.bl', both=True)
    c.tube([(0, -.214, .501), (0, -.295, .65)], r=[.139, .133], bone='neck')
    c.ell((0, -.351, .758), (.187, .169, .174), bone='head', name='head')
    c.ell((0, -.372, .679), (.182, .149, .106), bone='head', name='jaw')
    c.ell((0, -.461, .679), (.101, .086, .068), bone='head', name='nose')
    pr = (.071, .099, .05)
    pf = leg(c, (.117, -.22, .453), (.121, -.249, 0), r=(.086, .055), paw=pr, bone='leg.fl')
    pb = leg(c, (.117, .237, .414), (.123, .325, 0), r=(.082, .048),
             knee=(.129, .336, .195), paw=pr, bone='leg.bl')
    # 沿背脊两侧错开布点，一直延伸到后腿外缘
    dots = []
    for j, (y, count) in enumerate([(-.171, 3), (-.123, 4), (-.071, 3), (-.023, 4),
                                     (.046, 2), (.099, 3), (.16, 3), (.213, 4), (.267, 4), (.321, 3)]):
        for i in range(count):
            a = .137 + i*.372 + .135*(j%2) + .084*np.sin(4.4*i + j)
            x, z = .19*np.sin(a), .496+.19*np.cos(a)
            dots += surf_line(c, (0, min(y, .221), .496), [(x, y+.011*np.sin(2*i+j), z, [.0115, .0155, .01][(j+i)%3])])
    face_ids = [c.prim_id(n) for n in ('head','jaw','nose')]
    skin = Skin(FUR, patch(SLATE, c=(0, -.117, .321), r=(.144, .411, .235),
                           prim=[c.prim_id('torso'), c.prim_id('bib')]),
                spots(GOLD, [p for p in dots if p[2] < .697], soft=.0013),
                patch(GOLD, shape='front', c=(0, -.32, 0), poly=smooth_poly(MASK, sym=True), prim=face_ids),
                patch(SLATE, shape='front', c=(0, -.32, 0), poly=smooth_poly(MUZZLE, sym=True), prim=face_ids),
                strokes(INK, paw_toes(pf, pr)+paw_toes(pb, pr), w=.007))
    body = m.add(c.build('body', skin, tris=1950, face=False))
    # 等距圆环扫出长尾，保留尾尖圆帽和两个反弯
    rings = _tube_mesh(TAIL, [.049, .036, .032, .031, .033, .034, .037, .039],
                       samples=26, segs=8, round_cap=.95, up=(1, 0, 0))
    tail = _wrap_part('tail', *rings, Skin(FUR), bones=['tail1', 'tail2'])
    m.add(strip_decal(tail, bins=12))
    e = Puff([(-.071, -.023), (.049, -.022), (.068, .064), (.042, .174, 1), (-.013, .118), (-.062, .057)],
             at=(.126, -.341, .838), dir=(.164, .17, 1), face=(.43, -1, .04), thick=.089, rim=.011, cup=.19)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(.02, .14), both=True)
    inner = [(-.04, .044), (.031, .016), (.052, .072), (.04, .138, 1), (.009, .076), (-.025, .058, 1)]
    m.add(e.part('ear.L', Skin(FUR, e.fill(SLATE, inner, sides='front'),
                 e.line(INK, [p[:2] for p in inner[3:]], .007, sides='front')), bone='ear.L', tris=162), both=True)
    face(m, body, style='bead', at=(0, -.502, .756), size=(.089, .08), gap=.078,
         iris=GOLD, pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=GOLD)
    eyes_paint(m, painter=gaze)
    m.add(face_draw(body, (0, -.547, .673), [
        ('fill', [(.033, -.041), (.066, -.039), (.052, -.071)], INK),
        ('fill', [(.04, -.043), (.06, -.043), (.052, -.061)], '#fffefa'),
        ('line', [(-.071, -.026), (-.054, -.04), (-.02, -.036), (0, -.027),
                  (.042, -.041), (.067, -.039), (.073, -.021)], .008, INK),
        ('line', [(0, .005), (0, -.027)], .006, INK),
        ('fill', [(-.045, .034), (0, .03), (.045, .034), (0, -.009)], INK),
        ('oval', (0, .021, .029, .007), '#37444d')]))
    for i, dz in enumerate((-.021, 0, .021)):
        pts = [(.079, -.51, .676+dz), (.142, -.516, .671+dz*1.32), (.207, -.484, .652+dz*1.84)]
        m.add(strip_decal(_wrap_part(f'whisker{i}.L', *_tube_mesh(pts, [.0026, .003, .0014], segs=5, samples=4, round_cap=0),
                                     Skin(GOLD), bone='head', line=.09), bins=8), both=True)
    wrap = Clay(k=.016)
    for z in (.549, .591):
        wrap.torus((0, -.287, z), .153, .041, axis=(0, -.43, 1), bone='neck')
    m.add(wrap.build('scarf', Skin(GOLD, band_layer('#df9b32', (0, -.43, 1), [(-.008, .005)],
                     origin=(0, -.287, .57))), tris=312, face=False, voxel=.007))
    tab = Puff([(-.044, -.015), (.027, -.036), (.046, .047), (.049, .19, 1), (-.041, .214, 1), (-.039, .09)],
               at=(.102, -.438, .537), dir=(.16, -.255, -1), face=(.54, -1, .12), thick=.049, rim=.01, bend=-9)
    m.add(tab.part('fold', Skin(GOLD, tab.edge('#e6ab39', .009),
                   tab.line('#c78626', [(.017, -.02), (.022, .03), (.018, .081)], .005)),
                   bone='neck', tris=105))
    tex_dense(m, {'scarf': .55, 'ear*': .68, 'fold': .6})
    return m
