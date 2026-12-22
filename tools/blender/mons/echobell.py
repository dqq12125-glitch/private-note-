# 回声铃：宝石小冠、两绺耳羽、圆口和星光雾尾
from kit import *
from kit.parts import _tube_mesh, _wrap_part

VIOLET, PALE, INK, IRIS = '#ba9ee7', '#deefff', '#533e78', '#a98ad9'
MASK = [(0, .154), (.131, .198), (.173, .323), (.147, .437),
        (.193, .504), (.192, .597), (.153, .714), (.093, .728), (.031, .68), (0, .62)]


def diadem(m):
    m.add(crown_spikes((0, -.108, .787), r=.142, band=.078, spike=.129, n=6, low=.51,
                       th=.021, flare=1.11, col='#ffd052', hi='#fff294', lo='#d98932', sink=.023))
    for j in range(6):
        if j in (1, 2):
            a = np.pi*j/3
            z = .865 + .129*(.51+.49*(.5+.5*np.cos(a))**1.2)
            bead = lathe_part(f'bead{j}.L', Skin('#ffcd57'), [(z-.019, 0), (z-.009, .015),
                               (z+.009, .015), (z+.019, 0)], segs=7,
                               c=(.163*np.sin(a), -.108-.163*np.cos(a)), bone='head')
            m.add(strip_decal(bead, bins=7), both=True)
        a = np.pi*j/3
        n = (np.sin(a), -np.cos(a), 0)
        p = (.147*n[0], -.108+.147*n[1], .842)
        m.add(point_gem(p, n, size=.027, r=1.62 if not j else 1.21, sides=4,
                        squash=.69, col='#86c5f4', hi='#efffff', lo='#57559f', roll=0,
                        name=f'jewel{j}', bone='head'))


def comet(m):
    c = Clay(k=.008)
    c.tube([(0, .181, .226, .061), (-.152, .33, .208, .049), (-.272, .391, .252, .054),
            (-.348, .377, .347, .059), (-.292, .358, .444, .049)],
           bones=['tail1', 'tail2'], name='stream')
    for x, y, z, r in [(-.25, .374, .403, .073), (-.203, .365, .47, .073),
                       (-.262, .372, .493, .075), (-.144, .373, .511, .067), (-.178, .372, .558, .071)]:
        c.ell((x-.06, y, z), (r, r, r), bone='tail2')
    c.tube([(-.269, .371, .524, .044), (-.384, .38, .597, .024), (-.338, .37, .651, .017),
            (-.361, .363, .701, .008)], bone='tail2')
    sk = Skin('#ae99df', gradient('#dac3f6', axis=(0, 0, 1), lo=.23, hi=.451),
              gradient('#ffea98', axis=(0, 0, 1), lo=.42, hi=.597))
    for x, z, size in [(-.251, .47, .031), (-.162, .552, .023)]:
        for s in [-1, 1]:
            sk.layers.append(patch('#fffef8', shape='front', c=(x-.06, .37, z), dir=(0, s, 0),
                                   poly=star_poly(size, size*.32, 4)))
    sk.layers.append(spots('#fffaff', [(-.353, .37, .38, .009), (-.32, .37, .307, .009),
                          (-.247, .37, .464, .011), (-.27, .37, .521, .008)], both=False, stretch=(1, 16, 1)))
    tail = c.build('tail', sk, tris=977, voxel=.0075, face=False, sym=False)
    tail.glow = .37
    m.add(tail)


def build():
    m = Mon('echobell', gait='float', hover=.12, habit='look', tail_wag=.73, energy=.92, ear_soft=.74)
    m.bone('body', None, (0, 0, .109), (0, -.04, .445))
    m.bone('head', 'body', (0, -.04, .445), (0, -.081, .809))
    m.bone('arm.L', 'body', (.195, -.079, .395), (.223, -.237, .288), both=True)
    m.bone('tail1', 'body', (0, .181, .226), (-.333, .376, .334))
    m.bone('tail2', 'tail1', (-.333, .376, .334), (-.261, .372, .553))
    c = Clay(k=.049)
    c.bean([(.047, 0, 0), (.196, .265, .244, .026), (.296, .289, .275),
            (.452, .221, .207, -.044), (.568, .219, .203, -.07), (.75, 0, 0, -.07)],
           bones=['body', 'head'], name='torso')
    c.ell((0, -.088, .612), (.252, .221, .219), bone='head', name='head')
    c.ell((0, -.156, .537), (.254, .205, .11), bone='head', name='jowl')
    # 钟摆下缘分成七道圆褶，绕背面也保留起伏
    for a in np.arange(7)*2*np.pi/7:
        sn, cs = np.sin(a), -np.cos(a)
        c.tube([(.167*sn, .166*cs, .184, .093), (.211*sn, .209*cs, .08+.034*(1+cs), .083)],
               bone='body', name='hem')
    body = m.add(c.build('body', Skin(VIOLET,
                 gradient('#dfd4fb', axis=(0, 0, -1), lo=-.303, hi=-.112),
                 patch(PALE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.03),
                 top_light(.2, col='#f6edff', thresh=.48)), tris=1764, face=False))
    face(m, body, style='bead', at=(0, -.311, .634), gap=.104, size=(.101, .114),
         iris=IRIS, pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=PALE)
    sclera_eyes(m, '#b19be1', pupil=INK, rim=INK, frac=.84, inward=.036, fill=(.864, .877), lift=.00042)
    m.add(face_draw(body, (0, -.359, .557), [
        ('oval', (0, .043, .019, .011), INK), ('oval', (-.003, .045, .012, .006), IRIS),
        ('oval', (0, -.011, .017, .021), INK), ('oval', (0, -.01, .01, .014), IRIS)]))
    m.add(limb(body, [(.191, -.089, .403), (.231, -.165, .336), (.213, -.245, .293)],
               r=[.056, .059, .046], skin=Skin(VIOLET), bone='arm.L', tris=191), both=True)
    ear = Puff([(-.063, -.033), (-.081, .045), (-.046, .15), (-.017, .119),
                (.005, .063, 1), (.035, .154), (.073, .117), (.065, .021)],
               at=(.179, -.085, .706), dir=(.92, 0, .56), face=(.46, -1, .12), thick=.081, rim=.014)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(0, .133), both=True)
    m.add(ear.part('ear.L', Skin(VIOLET, ear.edge('#997ac7', .013),
                     ear.line('#785fa2', [(.006, .088), (.003, .04), (-.012, -.002)], .008)),
                   bone='ear.L', tris=212), both=True)
    for j, dz in enumerate([.027, -.021]):
        pts = [(.185, -.266, .562+dz*.37), (.243, -.259, .568+dz*.58), (.278, -.232, .565+dz)]
        m.add(strip_decal(_wrap_part(f'whisker{j}.L', *_tube_mesh(pts, [.0043, .004, .0014], segs=5, samples=5),
                         Skin(INK), line=.16, bone='head'), bins=8), both=True)
    diadem(m)
    comet(m)
    return m