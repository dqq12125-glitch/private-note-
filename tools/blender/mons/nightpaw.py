# 夜爪狸：金边双弧眼罩，银灰胸毛，蓬松的大尾巴向上翻
from kit import *
from kit.parts import _wrap_part, _tube_mesh

FUR, BIB, DARK, INK, GOLD = '#53646e', '#bbc9d2', '#363d44', '#22242a', '#ffc54f'
MASK = [(0, .615), (.116, .585), (.186, .61), (.215, .677), (.23, .747, 1),
        (.177, .738), (.12, .759), (.07, .749), (0, .699)]
MUZZLE = [(0, .456), (.156, .493), (.236, .557), (.219, .613), (.133, .637), (0, .646)]
BLAZE = [(0, .667), (.054, .709), (.042, .775, 1), (.028, .756, 1), (0, .797)]
TAIL = [(-.045, -.037), (-.092, .039), (-.126, .106), (-.16, .204), (-.152, .277, 1),
        (-.114, .222, 1), (-.131, .321), (-.108, .407), (-.046, .477, 1),
        (-.047, .431, 1), (.032, .489), (.141, .485, 1), (.096, .428),
        (.123, .342), (.167, .365, 1), (.177, .293), (.163, .218), (.143, .185, 1),
        (.202, .211, 1), (.179, .138), (.139, .101, 1), (.164, .103, 1), (.12, .044), (.048, -.012)]


def plume(m):
    brush = Puff(TAIL, at=(.111, .326, .396), dir=(.62, .32, 1), face=(.71, -.87, .07),
                 thick=.268, rim=.027, bend=-9, cup=.025, size=1.21)
    tip_shape = [(-.23, .54), (-.23, .224), (-.132, .302), (-.076, .25, 1),
                 (-.058, .324), (.003, .278, 1), (.026, .338, 1), (.076, .24, 1),
                 (.11, .311), (.144, .267, 1), (.206, .353), (.206, .55)]
    skin = Skin(FUR, brush.fill(DARK, tip_shape),
                brush.line('#3a464f', [(.15, .225), (.118, .174), (.046, .132)], .012),
                brush.line('#74848b', [(-.079, .376), (-.042, .431), (-.011, .46)], .009))
    m.add(brush.part('tail', skin, bone='tail1', tris=930))


def build():
    m = Mon('nightpaw', gait='quad', habit='tail_wag', energy=1.04, ear_soft=.68, tail_wag=.79)
    quad_rig(m, hip=(0, .204, .369), chest=(0, -.15, .377), neck=(0, -.218, .502),
             top=(0, -.265, .855), legs=(.138, -.171, .205, .337),
             tail=[(.111, .326, .396), (.284, .505, .803)])
    c = Clay(k=.045)
    c.tube([(0, .214, .355), (0, .035, .334), (0, -.18, .37)],
           r=[.184, .186, .195], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.21, .405), (.181, .159, .191), bone='neck', name='chest')
    c.ell((.133, .208, .314), (.09, .139, .14), bone='leg.bl', both=True, name='hip.L')
    c.ell((0, -.266, .66), (.267, .219, .222), bone='head', name='head')
    c.ell((0, -.29, .568), (.269, .21, .131), bone='head', name='jowl')
    c.ell((0, -.424, .558), (.13, .1, .089), bone='head', k=.044, name='snout')
    for z in (.632, .57):
        lock(c, [(.215, -.319, z), (.276, -.344, z-.006), (.33, -.342, z+.028)],
             .055, bone='head', both=True, tip=.006)
    for x,z in [(0, .923), (-.063, .901)]:
        lock(c, [(x+.025, -.286, .827), (x, -.288, z-.018), (x-.029, -.294, z)],
             .045, bone='head', tip=.009)
    for i, (x, z) in enumerate([(.082, .225), (.123, .258)]):
        lock(c, [(x-.02, -.27, .367), (x-.008, -.314, .315), (x+.002, -.307, z)],
             .047, bone='neck', both=True, tip=.011, name=f'bib{i}.L')
    pr = (.082, .103, .056)
    front = leg(c, (.145, -.169, .347), (.141, -.204, 0), r=(.078, .059), paw=pr, bone='leg.fl')
    back = leg(c, (.136, .197, .314), (.149, .236, 0), r=(.079, .053), paw=pr,
               knee=(.148, .264, .154), bone='leg.bl')
    ear = Puff([(-.078, -.02), (-.077, .068), (-.037, .153), (.026, .215), (.049, .202),
                (.083, .111), (.092, .026), (.06, -.036)], at=(.18, -.255, .78),
               dir=(.24, .035, 1), face=(.54, -1, .02), thick=.126, rim=.018, cup=.15)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(.021, .185), both=True)
    mask = smooth_poly(MASK, sym=True)
    paws = [c.prim_id('paw.'+n) for n in ('fl','fr','bl','br')]
    # 胸斑沿胸口往下收，浅毛边和胸部用同一种颜色
    fringe = [c.prim_id(f'bib{i}.{side}') for i in range(2) for side in ('L', 'R')]
    face_parts = [c.prim_id(n) for n in ('head', 'jowl', 'snout')]
    skin = Skin(FUR, patch(BIB, c=(0, -.306, .355), r=(.15, .217, .181)),
                prim_color(fringe, BIB),
                patch(BIB, c=(0, .024, .19), r=(.168, .273, .124), prim=c.prim_id('torso')),
                patch(BIB, shape='front', c=(0, 0, 0), poly=smooth_poly(MUZZLE, sym=True), prim=face_parts),
                patch(BIB, shape='front', c=(0, 0, 0), poly=smooth_poly(BLAZE, sym=True), prim=face_parts),
                patch(DARK, shape='front', c=(0, 0, 0), poly=mask, edge_col=GOLD, edge_w=.021),
                strokes(INK, paw_toes(front, pr)+paw_toes(back, pr), w=.006, prim=paws))
    body = m.add(c.build('body', skin, tris=2340, voxel=.0085, face=False))
    face(m, body, style='bead', at=(0, -.466, .662), size=(.105, .11), gap=.107,
         iris='#795c46', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=DARK)
    eyes_paint(m, iris='#604d40', pupil=INK, rim=INK, iris_r=.735, look=(-.195, -.085))
    m.add(face_draw(body, (0, -.522, .554), [
        ('fill', [(-.101, .016), (0, -.001), (.101, .016), (.063, -.047), (0, -.073), (-.063, -.047)], INK),
        ('fill', [(-.089, .009), (0, -.002), (.089, .009), (.054, -.04), (0, -.064), (-.054, -.04)], '#ffffff'),
        ('line', [(-.098, .009), (-.061, -.017), (0, -.001), (.061, -.017), (.098, .009)], .007, INK),
        ('line', [(0, .038), (0, -.001)], .007, INK),
        ('fill', [(-.035, .055), (0, .065), (.035, .055), (0, .026)], INK),
        ('oval', (-.005, .053, .021, .008), '#67747b')]))
    for i,dz in enumerate([-.016, .016]):
        points = [(.174, -.438, .564+dz), (.243, -.451, .574+dz*1.45), (.317, -.422, .553+dz*2.65)]
        m.add(strip_decal(_wrap_part(f'whisker{i}.L', *_tube_mesh(points, [.003, .004, .001], segs=4, samples=4),
                         Skin(INK), line=.13, bone='head'), bins=8), both=True)
    m.add(ear.part('ear.L', Skin(FUR, ear.fill(DARK, [(-.056, .028), (-.018, .133), (.026, .183),
                   (.06, .101), (.052, .006)], sides='front'),
                   ear.line(INK, [(-.047, .052), (-.015, .126), (.016, .162)], .009, sides='front')),
                   bone='ear.L', tris=279), both=True)
    plume(m)
    tex_dense(m, {'ear*': .8, 'tail': .9})
    return m
