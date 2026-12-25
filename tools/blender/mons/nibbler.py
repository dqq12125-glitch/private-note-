# 啃啃鼠：鼓起的双颊，露出门牙的笑脸，胸前晶簇和系着齿轮的大卷尾
from kit import *

FUR, CREAM, INK, STRIPE = '#c9a495', '#fff0e7', '#412624', '#886054'
PINK, NOSE, GOLD = '#c6897b', '#a76a5f', '#d3a777'
JEWEL = dict(col='#f1d5b3', hi='#fff7df', lo='#b68c69', sides=4)
MASK = [(0, .34), (.174, .355), (.268, .407), (.289, .493), (.246, .562),
        (.178, .57), (.159, .618), (.128, .647), (.086, .644), (.052, .603), (0, .548, 1)]
BLAZE = [(0, .604, 1), (.073, .677), (.055, .684, 1), (.102, .72), (.062, .757),
         (.041, .715), (.022, .71, 1), (0, .662, 1)]
# 尾巴中段直立，往后回卷，最细的一绺在卷心收住
TAIL = [(0, .228, .283), (.062, .358, .299), (.108, .376, .411),
        (.114, .317, .593), (.125, .318, .729), (.193, .442, .788),
        (.271, .587, .792), (.331, .696, .746), (.351, .726, .622),
        (.322, .662, .578), (.272, .573, .571), (.25, .526, .624),
        (.28, .59, .681), (.318, .644, .627)]
RADII = [.078, .145, .18, .183, .187, .193, .184, .173, .159, .139, .13, .117, .09, .048]


def plumes(m, body):
    # 条纹沿着尾扇的斜面走，内卷处在朝外的一侧描出螺旋线
    stripe = band_layer(STRIPE, (1, -.55, 0), [(-.06, -.005), (.053, .102)])
    # 把卷心曲线放在尾扇的侧面投影平面上
    scroll = [(.435 + .482 * u, .584 + .876 * u, z) for u, z in
              [(-.064, .455), (-.123, .532), (-.126, .64), (-.065, .716),
               (.018, .72), (.056, .663), (.034, .609), (-.014, .605), (-.027, .641)]]
    sk = Skin(FUR, stripe,
              patch(FUR, c=(.321, .647, .585), r=(.265, .252, .222), soft=.024),
              strokes('#69463c', [scroll], w=.009, dir=(1, -.55, 0), depth=.165, both=False))
    tail = m.add(limb(body, TAIL, r=RADII, bones=['tail1', 'tail2'], skin=sk,
                      tris=960, voxel=.011, name='tail', reach=.042, until=.15))
    # 卷尾两侧交错嵌入浅色的碎晶
    for i, (j, axis, size) in enumerate([(3, (.7, -1, .1), .04), (4, (.55, -1, .5), .052),
                                         (5, (.6, -.52, 1), .046), (6, (1, -.5, .4), .05),
                                         (7, (.6, .3, 1), .034), (3, (-1, .2, .3), .042),
                                         (5, (-.8, .2, .65), .05)]):
        p, n = surface_at(tail, TAIL[j], axis)
        m.add(point_gem(p, n, size=size, r=.56, roll=i * 26, bone='tail1' if j <= 4 else 'tail2',
                        name=f'fleck{i}', **JEWEL))
    p, n = surface_at(tail, TAIL[1], (1, -.2, 0))
    m.add(gear(p, n, size=.144, teeth=9, col='#b9884b', side='#916138', dark='#72462a',
               spin=9, sink=.42, bone='tail1', name='wheel'))


def build():
    m = Mon('nibbler', gait='quad', tail_wag=.39, habit='ear_flick', energy=.9)
    quad_rig(m, hip=(0, .148, .254), chest=(0, -.135, .268), neck=(0, -.204, .383),
             top=(0, -.243, .724), legs=(.124, -.14, .149, .232),
             tail=[TAIL[0], TAIL[3], TAIL[6]])
    c = Clay(k=.046)
    c.ell((0, .065, .232), (.239, .269, .185), bone='body', name='rump')
    c.ell((0, -.123, .251), (.213, .211, .186), bone='spine2', name='chest')
    c.ell((.137, .143, .176), (.089, .121, .116), bone='leg.bl', both=True, name='hip.L')
    c.ell((0, -.235, .539), (.218, .211, .194), bone='head', name='head')
    c.ell((.146, -.32, .45), (.147, .145, .131), bone='head', both=True, k=.026, name='cheek.L')
    c.ell((0, -.367, .468), (.124, .111, .115), bone='head', k=.041, name='muzzle')
    pr = (.048, .062, .036)
    pf = leg(c, (.121, -.14, .24), (.123, -.161, 0), r=(.077, .043), paw=pr, bone='leg.fl')
    pb = leg(c, (.136, .151, .195), (.124, .167, 0), r=(.077, .043), paw=pr, bone='leg.bl')
    feet = [c.prim_id('paw.' + n) for n in ('fl', 'fr', 'bl', 'br')]
    head = [c.prim_id(n) for n in ('head', 'cheek.L', 'cheek.R', 'muzzle')]
    skin = Skin(FUR, patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), prim=head),
                patch('#ffe1ba', shape='front', c=(0, 0, 0), poly=smooth_poly(BLAZE, sym=True), prim=head),
                patch(CREAM, c=(0, -.244, .26), r=(.159, .16, .19), prim=c.prim_id('chest')),
                strokes(INK, paw_toes(pf, pr) + paw_toes(pb, pr), w=.005, prim=feet))
    body = m.add(c.build('body', skin, tris=1880, face=False))
    face(m, body, style='bead', at=(0, -.424, .575), size=(.057, .078), gap=.091,
         iris='#90674e', pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=CREAM)
    m.add(face_draw(body, (0, -.473, .476), [
        ('fill', [(-.055, .003), (0, .012), (.055, .003), (.03, -.043), (0, -.059), (-.03, -.043)], INK),
        ('oval', (0, -.039, .024, .013), '#ef9485'),
        ('oval', (0, -.002, .019, .017), '#fffbee'),
        ('line', [(-.073, .029), (-.067, .006), (-.033, -.002), (0, .016),
                  (.033, -.002), (.067, .006), (.073, .029)], .008, INK),
        ('line', [(0, .014), (0, .042)], .007, INK),
        ('oval', (0, .047, .027, .016), INK), ('oval', (0, .049, .022, .011), NOSE),
        ('oval', (-.005, .053, .011, .003), '#fac7b4')]))
    tuft = Puff([(-.017, -.029), (-.072, .011), (-.038, .018, 1), (-.046, .047),
                 (.008, .032), (.043, -.016)], at=(0, -.281, .711), dir=(0, -.45, 1),
                thick=.044, rim=.008)
    m.add(tuft.part('tuft', Skin(FUR), bone='head', tris=84))
    e = Puff([(0, -.024), (.042, .009), (.044, .068), (.021, .111), (-.009, .115),
              (-.042, .066), (-.04, .014)], at=(.135, -.23, .658), dir=(.22, .04, 1),
             face=(.65, -1, .05), thick=.056, rim=.012, cup=.23)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .108), both=True)
    m.add(e.part('ear.L', Skin(FUR, e.fill(PINK, [(-.031, .01), (.026, .015), (.036, .062),
                  (.011, .106), (-.016, .083)], sides='front')), bone='ear.L', tris=135), both=True)

    # 颊边的瓜子状碎晶和胸前一圈长短相间的晶瓣
    for i, (x, z, size) in enumerate([(.219, .515, .031), (.263, .493, .039),
                                       (.199, .45, .024), (.235, .407, .035)]):
        p, n = surface_at(body, (x, 0, z), (0, -1, 0))
        m.add(point_gem(p, n, size=size, r=.54, bone='head', name=f'seed{i}.L', **JEWEL), both=True)
    center = np.array([0, -.328, .235])
    for i, angle in enumerate(np.linspace(0, 2 * np.pi, 10, endpoint=False)):
        ray = np.array([np.sin(angle), 0, np.cos(angle)])
        m.add(point_gem(center + ray * .024, ray + (0, -.19, 0), size=.07 if i % 2 == 0 else .049,
                        r=.36, roll=45, bone='spine2', name=f'ray{i}', **JEWEL))
    m.add(point_gem(center, (0, -1, 0), size=.054, r=.78, sides=7, top=.35, col='#fff0cf',
                    hi='#fff7e8', lo=GOLD, bone='spine2', name='heart'))
    plumes(m, body)
    tex_dense(m, {'ear*': .8, 'tuft': .55, 'tail': .83, 'ray*': .65, 'fleck*': .65})
    return m
