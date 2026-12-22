# 大灯仓鼠：沿用亮亮仓鼠的圆耳、双圈电线，胸前是一整圈蓬松的白毛
from kit import *
from kit.parts import _tube_mesh, _wrap_part

MINT, CREAM, INK, PINK = '#43ae9f', '#ffeac1', '#193f42', '#efa98c'
CORD, EAR, METAL = '#3e918c', '#f1ac94', '#455f64'
MASK = [(0, .493), (.12, .509), (.198, .562), (.212, .618), (.182, .664),
        (.105, .653), (.066, .695), (0, .68)]
COIL = [(0, .295, .218), (.113, .469, .225), (.239, .569, .257), (.302, .579, .341),
        (.297, .533, .402), (.225, .496, .435), (.15, .56, .416), (.22, .598, .341),
        (.308, .621, .382), (.342, .556, .454), (.296, .501, .521), (.211, .495, .538),
        (.144, .554, .508), (.219, .608, .454), (.306, .6, .512), (.329, .543, .593),
        (.288, .539, .647)]


def lamp(m):
    m.add(strip_decal(_wrap_part('cord', *_tube_mesh(COIL, .023, segs=5, samples=36), Skin(CORD),
                     bones=['tail1', 'tail2'], line=.68), bins=16))
    center = (.288, .539)
    m.add(lathe_part('socket', Skin(METAL, band_layer('#98b6b5', (0, 0, 1),
                     [(.619, .63), (.64, .652), (.665, .678)])),
                     [(.591, 0), (.6, .038), (.625, .056), (.676, .063), (.688, .059), (.69, 0)],
                     c=center, segs=10, bone='tail2'))
    # 灯丝弯成三瓣，前后都能透见
    wire = [(.24, .684), (.228, .78), (.208, .82), (.223, .815), (.254, .79), (.268, .818),
            (.255, .84), (.25, .809), (.271, .791), (.306, .816), (.291, .82), (.279, .779), (.272, .684)]
    skin = Skin('#fff7ce', gradient('#ffce90', axis=(0, 0, -1), lo=-.832, hi=-.68),
                strokes('#dd9254', [[(x+.032, .539, z) for x,z in wire]], w=.007, depth=.25, both=False),
                spots('#ffffff', [(.236, .458, .89, .031), (.282, .474, .913, .011),
                                  (.237, .627, .88, .021)], both=False))
    glass = lathe_part('bulb', skin, [(.666, 0), (.671, .046), (.711, .057), (.757, .103),
                      (.809, .124), (.858, .117), (.901, .091), (.929, .052), (.94, 0)],
                      c=center, segs=14, bone='tail2')
    glass.glow = .69
    m.add(glass)


def build():
    m = Mon('voltmouse', gait='quad', ear_soft=.74, tail_wag=.42, energy=.94, habit='tail_wag')
    quad_rig(m, hip=(0, .171, .328), chest=(0, -.15, .372), neck=(0, -.202, .485),
             top=(0, -.256, .851), legs=(.176, -.156, .174, .296),
             tail=[(.058, .405, .221), COIL[2], COIL[3]])
    c = Clay(k=.05)
    c.ell((0, .082, .323), (.316, .344, .277), bone='body', name='rump')
    c.ell((0, -.106, .327), (.291, .291, .264), bone='spine2', name='chest')
    c.ell((0, -.254, .687), (.228, .216, .195), bone='head', name='head')
    c.ell((0, -.286, .618), (.26, .224, .147), bone='head', name='cheeks')
    c.ell((.201, .164, .212), (.126, .161, .16), bone='leg.bl', both=True, name='hip.L')
    pr = (.056, .083, .032)
    front = leg(c, (.195, -.157, .29), (.173, -.221, 0), r=(.101, .038), paw=pr, bone='leg.fl')
    back = leg(c, (.207, .188, .201), (.19, .19, 0), r=(.098, .036), paw=pr, bone='leg.bl')
    feet = [c.prim_id('paw.' + n) for n in ('fl','fr','bl','br')]
    head = [c.prim_id('head'), c.prim_id('cheeks')]
    skin = Skin(MINT, patch(CREAM, c=(0, -.135, .2), r=(.21, .48, .32),
                            prim=[c.prim_id('chest'), c.prim_id('rump')]),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), prim=head),
                spots('#96e0c7', [(.092, -.43, .788, .024)], stretch=(1, 2, .6), prim=head),
                prim_color(feet, PINK), strokes(INK, paw_toes(front, pr)+paw_toes(back, pr), w=.006, prim=feet))
    body = m.add(c.build('body', skin, tris=1720, face=False))
    face(m, body, style='bead', at=(0, -.46, .733), size=(.068, .091), gap=.098,
         iris='#80685a', pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=MINT)
    eyes_cut(m, cut=.69, slope=.39, iris='#806b5e', pupil=INK, rim=INK)
    m.add(face_draw(body, (0, -.506, .639), [
        ('fill', [(-.043, -.014), (0, -.007), (.043, -.014), (.023, -.048), (0, -.055), (-.024, -.047)], INK),
        ('oval', (0, -.026, .032, .021), '#ffffff'),
        ('line', [(0, -.008), (0, -.038)], .003, '#87a7ac'),
        ('line', [(-.082, .013), (-.064, -.013), (-.032, -.019), (0, -.005),
                  (.036, -.02), (.071, -.013), (.089, .009)], .009, INK),
        ('line', [(0, -.005), (0, .028)], .008, INK),
        ('fill', [(-.034, .049), (0, .044), (.034, .049), (0, .015)], PINK),
        ('line', [(0, .044), (.028, .049), (.03, .035), (0, .016), (-.03, .035),
                  (-.028, .049), (0, .044)], .006, '#925f50')]))
    for i, dz in enumerate((-.022, 0, .022)):
        pts = [(.105, -.491, .66+dz*.55), (.177, -.476, .667+dz*1.6), (.261, -.44, .652+dz*2.6)]
        m.add(strip_decal(_wrap_part(f'whisker{i}.L', *_tube_mesh(pts, [.003, .004, .001], segs=4, samples=4),
                         Skin(INK), line=.12, bone='head'), bins=8), both=True)
    ear = Puff([(0, -.029), (.072, .006), (.084, .088), (.041, .147), (-.019, .156),
                (-.068, .098), (-.066, .018)], at=(.155, -.231, .794), dir=(.515, 0, 1),
               face=(.43, -1, .11), thick=.087, rim=.014, cup=.21, size=.92)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(0, .142), both=True)
    m.add(ear.part('ear.L', Skin(MINT, ear.fill(EAR, [(-.047, .008), (.029, .009), (.062, .072),
                   (.042, .122), (-.008, .135), (-.039, .092)], sides='front'),
                   ear.line(INK, [(.038, .119), (-.014, .119), (-.026, .081), (-.046, .052)], .008, sides='front')),
                   bone='ear.L', tris=148), both=True)
    tuft = Puff([(-.043, -.023), (-.103, .031), (-.099, .046), (-.047, .042, 1),
                 (-.058, .068), (-.037, .075), (.036, .027), (.071, -.021)],
                at=(0, -.301, .856), dir=(0, -.28, 1), thick=.055, rim=.009, size=.78)
    m.add(tuft.part('tuft', Skin(MINT), bone='head', tris=96))
    # 毛领从胸前下垂的毛团沿两肩升到后颈
    fur = Clay(k=.014)
    for i in range(8):
        a = np.pi*i/7
        r = .098 if i%2 == 0 else .082
        fur.ell((.267*np.sin(a), -.221-.224*np.cos(a), .54-.129*np.cos(a)),
                (r, r, r*1.07), both=0<i<7, bone='neck', crease=.42)
    m.add(fur.build('ruff', Skin('#ebf4ff', top_light(.55, col='#ffffff', thresh=.38),
               fold_ao(.66, col='#8299b1'), shade=.55), tris=706, face=False))
    lamp(m)
    tex_dense(m, {'ear*': .78, 'tuft': .55, 'socket': .75, 'ruff': .45})
    return m
