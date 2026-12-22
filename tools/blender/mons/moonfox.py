# 月光狐：冰蓝脸颊与胸毛，层叠的紫鬃，金格围巾和弯月形尾梢
from kit import *

FUR, MILK, STAR, INK = '#bca4dc', '#e1f3ff', '#8b60b4', '#3e2a35'
GOLD, DARK = '#ffdc65', '#795493'
MASK = [(0, .509), (.096, .536), (.183, .59), (.198, .621, 1), (.158, .637, 1),
        (.172, .702), (.139, .748), (.067, .733), (0, .655)]
TAIL = [(-.047, -.044), (-.071, .04), (-.047, .126), (-.101, .199), (-.172, .276),
        (-.189, .401), (-.117, .504), (-.067, .57, 1), (-.076, .512, 1), (.038, .58),
        (.117, .589), (.179, .554, 1), (.083, .521), (.062, .436), (.093, .357),
        (.18, .277), (.23, .17), (.132, .089, 1), (.211, .077, 1), (.124, .021), (.04, -.011)]


def tartan(ctx, col):
    # 以围巾中线为准交替金紫格，转到后颈时格宽与前颈相同
    x, y, z = ctx.pos.T
    a = np.arctan2(x, -.219-y)
    h = z - .52 + .067 * np.cos(a) + .005 * np.cos(a*2)
    t = aa_mask(np.cos(a * 8) * np.cos(h * 67), .085)[:, None]
    return col * (1-t) + rgb(GOLD) * t


def collar(m):
    band = Clay(k=.012)
    band.tube([(.202*np.sin(a), -.219-.196*np.cos(a), .52-.067*np.cos(a)-.005*np.cos(a*2))
               for a in np.linspace(0, 2*np.pi, 19)], r=.05, samples=27, bone='spine2')
    m.add(band.build('scarf', Skin(DARK, tartan), tris=326, face=False))
    flap = Puff([(-.047, -.025), (.047, -.025), (.05, .14, 1), (-.048, .164, 1)],
                at=(.119, -.396, .467), dir=(.267, .066, -1), face=(.41, -1, 0),
                thick=.036, rim=.008, bend=-14)
    def squares(ctx, col):
        x, y, _ = flap.local(ctx.pos)
        t = aa_mask(np.sin(x*31)*np.cos(y*65), .1)[:, None]
        return col * (1-t) + rgb(GOLD) * t
    m.add(flap.part('end', Skin(DARK, squares), bone='spine2', tris=95))


def build():
    m = Mon('moonfox', gait='quad', habit='tail_wag', energy=.92, ear_soft=.66, tail_wag=.64)
    quad_rig(m, hip=(0, .224, .375), chest=(0, -.15, .389),
             top=(0, -.294, .832), legs=(.14, -.158, .23, .327),
             tail=[(.082, .322, .421), (.278, .513, .949)])
    c = Clay(k=.044)
    c.tube([(0, .245, .354), (0, .029, .34), (0, -.166, .373)],
           r=[.166, .156, .189], samples=10, bones=['body', 'spine2'], name='torso')
    c.ell((0, -.2, .382), (.175, .181, .184), bone='spine2', name='chest')
    c.tube([(0, -.204, .394), (0, -.25, .554)], r=[.157, .151], samples=6, bone='spine2', name='neck')
    c.ell((.113, .24, .311), (.088, .136, .13), bone='leg.bl', both=True, name='hip.L')
    pr = (.074, .094, .059)
    pf = leg(c, (.138, -.161, .359), (.147, -.195, 0), r=(.08, .057), paw=pr, bone='leg.fl')
    pb = leg(c, (.132, .238, .305), (.145, .271, 0), r=(.094, .054), paw=pr,
             knee=(.142, .311, .162), bone='leg.bl')
    # 鬃毛从后脑一直延到肩胛，外层毛向后掠，脸前的短毛向两侧分开
    c.ell((0, -.216, .693), (.236, .182, .2), bone='head', name='mane')
    for i, (z, x, y, dz) in enumerate([(.616, .292, -.146, .047), (.694, .327, -.155, .05),
                                        (.766, .274, -.125, .063), (.826, .159, -.051, .069),
                                        (.442, .218, .062, .083)]):
        lock(c, [(x*.59, -.19 if i < 4 else -.135, z), (x*.81, y-.033, z+.006), (x, y, z+dz)],
             [.075, .09, .085, .084, .064][i], bone='head' if i < 4 else 'spine2', both=True,
             tip=.007, k=.017, name=f'ruff{i}.L')
    c.ell((0, -.352, .684), (.189, .184, .162), bone='head', name='head')
    c.ell((0, -.419, .616), (.164, .109, .107), bone='head', name='cheek')
    c.ell((0, -.496, .606), (.098, .07, .079), bone='head', name='snout')
    lock(c, [(.122, -.42, .624), (.163, -.407, .619), (.201, -.406, .645)],
         .054, bone='head', both=True, tip=.006, name='fur.L')
    for i, x in enumerate((0, .091)):
        lock(c, [(x, -.315, .351), (x, -.34, .289), (x+.004, -.31, .228+i*.017)],
             .06, bone='spine2', both=i>0, name=f'bib{i}.L')
    skin = Skin(FUR, gradient('#9374b2', axis=(0, 0, -1), lo=-.88, hi=-.548,
                              prim=[c.prim_id('mane')]+[c.prim_id(f'ruff{i}.{s}') for i in range(4) for s in 'LR']),
                patch(MILK, shape='front', c=(0, -.377, 0), depth=.02, poly=smooth_poly(MASK, sym=True)),
                patch(MILK, c=(0, -.329, .391), r=(.171, .185, .197)),
                star(STAR, (0, -.389, .335), size=.062, inner=.55),
                strokes(INK, paw_toes(pf, pr)+paw_toes(pb, pr), w=.006))
    body = m.add(c.build('body', skin, tris=2000, voxel=.011, face=False))
    face(m, body, style='bead', at=(0, -.49, .688), size=(.091, .074), gap=.081,
         iris='#745354', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=MILK)
    eyes_paint(m, iris='#644947', pupil=INK, rim=INK, iris_r=.695, look=(-.1, -.088),
               cut=.245, slope=.109, line=.128)
    m.add(face_draw(body, (0, -.579, .614), [
        ('fill', [(-.027, .027), (0, .035), (.027, .027), (0, .003)], INK),
        ('oval', (0, .023, .02, .007), '#9873a6'),
        ('line', [(-.054, -.016), (-.041, -.03), (-.023, -.028), (0, -.019),
                  (.032, -.027), (.072, -.019), (.095, .004)], .0073, INK),
        ('line', [(.085, .007), (.095, .007), (.105, .001)], .006, INK)]))
    ear = Puff([(-.068, -.03), (-.063, .045), (-.011, .145), (.024, .176, 1),
                (.06, .103), (.068, .031), (.049, -.045)],
               at=(.114, -.371, .734), dir=(.26, .028, 1), face=(.368, -1, .05),
               thick=.092, rim=.014, cup=.16)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(.019, .146), both=True)
    m.add(ear.part('ear.L', Skin(FUR, ear.fill(GOLD, [(-.042, .018), (.022, .144, 1),
                 (.044, .087), (.038, .012)], sides='front'),
                 ear.line(INK, [(-.041, .02), (-.012, .089), (.022, .145), (.045, .08), (.039, .011)],
                          .0058, sides='front')), bone='ear.L', tris=147), both=True)
    crest = Puff([(-.046, -.067, 1), (-.117, .043), (-.089, .143, 1), (-.078, .096, 1),
                  (-.04, .135), (.045, .166, 1), (.063, .122, 1), (.142, .151, 1),
                  (.115, .066), (.001, -.029, 1), (.004, -.006, 1)],
                 at=(0, -.437, .787), dir=(0, .72, 1), face=(0, -1, .56), thick=.109, rim=.014)
    m.add(strip_decal(crest.part('crest', Skin('#9472b2', crest.along(FUR, 0, .56)),
                                  bone='head', tris=173), bins=16))
    collar(m)
    brush = Puff(TAIL, at=(.082, .322, .421), dir=(.281, .37, 1), face=(.703, -.993, .1),
                 thick=.303, rim=.017, puff_w=.177, bend=-2, size=1.066)
    gold = [(-.25, .678, 1), (-.258, .34), (-.118, .24, 1), (-.094, .347, 1),
            (-.012, .258, 1), (-.029, .369, 1), (.083, .276, 1), (.068, .32, 1),
            (.187, .228, 1), (.317, .46), (.306, .694, 1)]
    m.add(brush.part('tail', Skin(FUR, brush.along('#e8b99c', .14, .56), brush.fill(GOLD, gold)),
                     bone='tail1', tris=666))
    tex_dense(m, {'ear*': .76, 'tail': .64, 'scarf': .95, 'end': .83})
    return m
