# 亮亮仓鼠：薄荷色圆身，捧在胸前的一双小手，尾端电线盘两圈接一盏小灯
from kit import *
from kit.parts import _tube_mesh, _wrap_part

MINT, CREAM, INK, PINK = '#93debd', '#fff4d6', '#214548', '#eab59e'
EAR, CORD, METAL, LIGHT = '#70ac9e', '#64bdaa', '#546e73', '#fff8dd'
MASK = [(0, .425), (.13, .448), (.256, .494), (.289, .581), (.261, .646), (.195, .67),
        (.121, .633), (.061, .651), (0, .638)]
# 线圈在前后方向也有错位，侧面和背面都能看见两个孔
COIL = [(0, .33, .273), (.11, .486, .26), (.192, .51, .302),
        (.193, .466, .382), (.125, .444, .402), (.096, .518, .352),
        (.174, .58, .324), (.247, .581, .398), (.242, .515, .473),
        (.175, .502, .51), (.146, .568, .455), (.218, .629, .435),
        (.294, .627, .482), (.297, .596, .552), (.278, .576, .613)]


def lamp(m):
    # 灯头有两道银灰螺纹，灯丝顺着玻璃球面向上分叉
    m.add(strip_decal(_wrap_part('cord', *_tube_mesh(COIL, .019, segs=6, samples=37), Skin(CORD),
                     bones=['tail1', 'tail2'], line=.68), bins=16))
    base = (.278, .576)
    m.add(lathe_part('socket', Skin(METAL, band_layer('#a2b7b9', (0, 0, 1),
                      [(.591, .599), (.612, .621)])),
                     [(.56, 0), (.566, .028), (.581, .037), (.623, .046), (.636, .046), (.638, 0)],
                     c=base, segs=10, bone='tail2'))
    glass = Skin(LIGHT, gradient('#ffd79c', axis=(0, 0, -1), lo=-.73, hi=-.63),
                 strokes('#df9257', [[(.267, .52, .63), (.26, .51, .68), (.248, .50, .716),
                                      (.27, .50, .703), (.278, .50, .724), (.286, .50, .703),
                                      (.308, .50, .716), (.296, .51, .68), (.289, .52, .63)]],
                         w=.007, both=False, depth=.24),
                 spots('#ffffff', [(.244, .517, .761, .026), (.231, .511, .735, .009)], both=False))
    bulb = lathe_part('bulb', glass, [(.618, 0), (.622, .034), (.647, .041), (.686, .075),
                                      (.725, .087), (.759, .081), (.791, .056), (.806, .031), (.811, 0)],
                       c=base, segs=16, bone='tail2')
    bulb.glow = .74
    m.add(bulb)


def build():
    m = Mon('zappy', gait='quad', ear_soft=.8, tail_wag=.57, habit='tail_wag', arms_wide=True, energy=.85)
    quad_rig(m, hip=(0, .176, .338), chest=(0, -.151, .375), neck=(0, -.23, .49),
             top=(0, -.271, .9), legs=(.161, -.161, .18, .302), tail=[(.066, .418, .264), COIL[2], COIL[3]])
    m.bone('arm.L', 'spine2', (.202, -.199, .431), (.08, -.401, .274), both=True)

    c = Clay(k=.057)
    c.ell((0, .096, .34), (.299, .337, .297), bone='body', name='rump')
    c.ell((0, -.122, .351), (.265, .268, .284), bone='spine2', name='chest')
    c.ell((.19, .169, .206), (.111, .14, .143), bone='leg.bl', both=True, k=.035, name='hip.L')
    c.ell((0, -.254, .692), (.31, .252, .237), bone='head', name='head')
    c.ell((0, -.314, .603), (.323, .232, .16), bone='head', k=.06, name='cheeks')
    pr = (.057, .079, .034)
    pf = leg(c, (.166, -.154, .293), (.157, -.2, 0), r=(.106, .046), paw=pr, bone='leg.fl')
    pb = leg(c, (.183, .165, .22), (.172, .189, 0), r=(.093, .046), paw=pr, bone='leg.bl')
    feet = [c.prim_id('paw.' + n) for n in ('fl', 'fr', 'bl', 'br')]
    head = [c.prim_id('head'), c.prim_id('cheeks')]
    skin = Skin(MINT, patch(CREAM, c=(0, -.179, .208), r=(.193, .476, .346),
                            prim=[c.prim_id('chest'), c.prim_id('rump')]),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), prim=head),
                spots(CREAM, [(.109, -.438, .807, .026)], stretch=(1, 2, .54), prim=head),
                prim_color(feet, PINK), strokes(INK, paw_toes(pf, pr) + paw_toes(pb, pr), w=.006, prim=feet))
    body = m.add(c.build('body', skin, tris=2020, face=False))

    arm = limb(body, [(.198, -.212, .422), (.203, -.324, .334), (.146, -.393, .294), (.086, -.411, .283)],
               r=[.071, .073, .055, .04], skin=Skin(MINT, patch(PINK, c=(.081, -.426, .272), r=(.053, .065, .049)),
               strokes(INK, [[(.067, -.449, .291), (.055, -.445, .254)],
                             [(.085, -.45, .285), (.073, -.445, .239)]], w=.006, both=False)), tris=175)
    m.add(arm, both=True)
    face(m, body, style='bead', at=(0, -.482, .713), size=(.074, .095), gap=.12,
         iris='#63827b', pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=MINT)
    m.add(face_draw(body, (0, -.548, .603), [
        ('line', [(0, .022), (0, -.012)], .01, INK),
        ('line', [(-.063, -.004), (-.054, -.021), (-.026, -.029), (0, -.012),
                  (.027, -.029), (.064, -.026), (.084, -.005)], .011, INK),
        ('line', [(.076, .001), (.095, -.007)], .009, INK),
        ('fill', [(-.034, .038), (0, .035), (.034, .038), (0, .009)], PINK),
        ('line', [(0, .035), (.029, .04), (.026, .026), (0, .01), (-.026, .026), (-.029, .04), (0, .035)], .008, '#615852')]))
    for i, dz in enumerate((-.014, .014)):
        points = [(.148, -.507, .612 + dz), (.236, -.509, .615 + dz * 1.65),
                  (.331, -.484, .599 + dz * 2.7)]
        m.add(strip_decal(_wrap_part(f'whisker{i}.L', *_tube_mesh(points, [.004, .0045, .0015], segs=5, samples=5),
                         Skin(INK), line=.14, bone='head'), bins=8), both=True)

    ear = Puff([(0, -.029), (.072, .006), (.084, .088), (.047, .147), (-.019, .156),
                (-.068, .098), (-.066, .018)], at=(.222, -.238, .818), dir=(.515, 0, 1),
               face=(.43, -1, .11), thick=.092, rim=.014, cup=.23, size=1.09)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(0, .142), both=True)
    m.add(ear.part('ear.L', Skin(MINT, ear.fill(EAR, [(-.047, .008), (.029, .009), (.062, .072),
                        (.042, .122), (-.008, .135), (-.039, .092)], sides='front'),
                   ear.line(INK, [(.023, .131), (-.014, .119), (-.026, .081), (-.046, .052)], .008, sides='front')),
                   bone='ear.L', tris=194), both=True)
    tuft = Puff([(-.043, -.023), (-.103, .031), (-.099, .046), (-.047, .042, 1),
                 (-.058, .068), (-.037, .075), (.036, .027), (.071, -.021)],
                at=(0, -.312, .886), dir=(0, -.28, 1), thick=.067, rim=.009)
    m.add(tuft.part('tuft', Skin(MINT), bone='head', tris=112))
    lamp(m)
    tex_dense(m, {'ear*': .78, 'tuft': .55, 'socket': .72})
    return m
