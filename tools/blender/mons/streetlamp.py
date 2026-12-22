# 路灯卫士：顶灯从盔顶的铜座升起，背甲沿脊线排开，尾端收成弯尖
from kit import *

ORANGE, COPPER, GOLD, INK = '#ff9c31', '#ce6229', '#ffcb59', '#743521'
RUST, MILK, EYE = '#95513e', '#fff0cb', '#552315'
VISOR = [(0, .546), (.035, .54, 1), (.061, .503, 1), (.118, .531, 1), (.136, .592, 1),
         (.156, .618, 1), (.131, .652), (.059, .623, 1), (.036, .589, 1), (0, .588)]
TAIL = [(0, .146, .28), (.062, .31, .215), (.187, .435, .171),
        (.27, .54, .172), (.328, .614, .217), (.36, .644, .267)]


def enamel():
    return metal_sheen(hi=GOLD, lo=COPPER, spec=(.71, .97), amt=.68, dark=.66)


def arm(m):
    # 肩甲压住上臂，拳套的拇指向内扣，护腕以肘到腕的方向分圈
    a = Clay(k=.012)
    axis = unit((.11, -.76, -.72))
    a.ell((.229, 0, .492), (.106, .125, .095), bone='arm.L', name='cap')
    a.tube([(.229, 0, .481), (.282, -.048, .389)], r=[.071, .066], bone='arm.L', name='upper')
    a.disc((.289, -.113, .341), .092, .092, round=.036, axis=axis, bone='arm.L', name='cuff')
    a.box((.292, -.206, .249), (.068, .064, .059), round=.042, bone='arm.L', name='glove')
    a.ell((.229, -.237, .266), (.031, .04, .038), bone='arm.L', name='thumb')
    skin = Skin(ORANGE, enamel(), prim_color(a.prim_id('upper'), COPPER),
                band_layer(COPPER, axis, [(.039, .048), (.071, .083)], origin=(.287, -.113, .341),
                           prim=[a.prim_id('cuff')]),
                band_layer(INK, (1, 0, .35), [(.343, .35), (.389, .396)], prim=[a.prim_id('glove')]),
                spots(RUST, [(.249, -.09, .536, .019), (.282, -.083, .512, .014),
                             (.221, -.11, .508, .011), (.303, .042, .532, .026),
                             (.339, -.158, .388, .023), (.377, -.109, .346, .016),
                             (.296, -.175, .406, .015)], both=False, stretch=(1.4, 1.3, 1.1)),
                seams(a, col=INK, w=.006, gap=.017))
    m.add(a.build('arm.L', skin, tris=379, voxel=.009, face=False, sym=False), both=True)


def build():
    m = Mon('streetlamp', gait='stomp', energy=.93, heaviness=1.18, plant=True, punch=True,
            arms_wide=True, attack_style='swipe', habit='look', tail_wag=.51, ear_soft=.42)
    m.bone('body', None, (0, .02, .184), (0, -.018, .505))
    m.bone('head', 'body', (0, -.087, .505), (0, -.172, .792))
    m.bone('arm.L', 'body', (.22, .003, .493), (.29, -.205, .244), both=True)
    m.bone('leg.L', None, (.132, .018, .24), (.157, -.04, 0), both=True)
    m.bone('tail1', 'body', TAIL[0], TAIL[2])
    m.bone('tail2', 'tail1', TAIL[2], TAIL[4])
    m.bone('ear.L', 'head', (0, -.17, .785), (0, -.17, .978))
    c = Clay(k=.017)
    c.ell((0, .036, .396), (.228, .243, .247), bone='body', name='shell')
    c.ell((.084, -.135, .43), (.108, .072, .095), rot=(0, -19, 0), both=True,
          bone='body', name='plate.L')
    c.ell((0, -.176, .623), (.198, .188, .177), bone='head', name='helmet')
    c.box((0, -.291, .589), (.153, .091, .103), round=.076, bone='head', name='jaw')
    c.ell((.134, .012, .213), (.102, .114, .098), bone='leg.L', both=True, name='hip.L')
    c.box((.153, -.018, .082), (.089, .109, .08), round=.043, bone='leg.L', both=True, name='boot.L')
    c.box((.155, -.093, .154), (.059, .045, .053), round=.025, bone='leg.L', both=True, name='knee.L')
    c.ell((.153, -.109, .047), (.078, .087, .047), bone='leg.L', both=True, name='toe.L')
    helmet = [c.prim_id('helmet'), c.prim_id('jaw')]
    shell = [c.prim_id('shell')]
    skin = Skin(ORANGE, enamel(),
                contour_lines(INK, lambda p: p[:, 2] - .5*abs(p[:, 0]) + .04*p[:, 1],
                              [.238, .316, .403, .477], w=.005, prim=shell),
                contour_lines(COPPER, lambda p: abs(p[:, 0])-.34*(p[:, 2]-.32),
                              [.115], w=.008, prim=shell),
                seams(c, [p.idx for p in c.prims if p.idx != c.prim_id('jaw')], col=INK, w=.006, gap=.016),
                band_layer(INK, (0, 0, 1), [(.021, .03)], prim=[c.prim_id(n+s)
                           for n in ('boot.', 'toe.') for s in 'LR']),
                patch(MILK, shape='front', c=(0, 0, 0), poly=smooth_poly(VISOR, sym=True),
                      edge_col=INK, edge_w=.009, prim=helmet, back_cut=.07),
                contour_lines(COPPER, lambda p: p[:, 1]+.49*(p[:, 2]-.702),
                              [-.259, -.074], w=.007, prim=helmet),
                spots(RUST, [(.027, -.342, .705, .014), (.067, -.321, .729, .013),
                             (.088, -.295, .748, .009), (.115, .212, .506, .018),
                             (.083, .254, .472, .012), (.168, .169, .456, .02)], stretch=(1, 1.52, 1.2)))
    body = m.add(c.build('body', skin, tris=1538, face=False))
    # 靴底和脚尖共用一片平坦的着地面，保留铜色底边的圆角
    body.v[:, 2] = np.maximum(body.v[:, 2], .011)
    face(m, body, style='bead', at=(0, -.374, .609), size=(.059, .059), gap=.089,
         iris='#95523a', pupil=EYE, rim=INK, skin_col=MILK, mouth=None, cheek=None)
    m.add(face_draw(body, (0, -.384, .569), [
          ('line', [(-.051, -.003), (-.023, -.012), (.018, -.01), (.06, .006)], .008, EYE),
          ('line', [(.052, .01), (.069, .002)], .006, EYE)], n=5))
    e = Puff([(-.059, -.015), (.058, -.005), (.062, .083), (.012, .183, 1), (-.043, .103)],
             at=(.16, -.228, .614), dir=(.38, .14, 1), face=(.85, -.86, -.11), thick=.066, rim=.011)
    m.add(e.part('ear.L', Skin(ORANGE, e.edge(COPPER, .018),
                 e.fill(INK, [(-.029, .023), (.029, .033), (.017, .12, 1), (-.024, .081)]),
                 e.fill(RUST, [(-.022, .031), (.021, .039), (.016, .101, 1), (-.01, .069)])),
                 bone='head', tris=82), both=True)
    arm(m)
    m.add(lathe_part('base', Skin(RUST, band_layer(INK, (0, 0, 1), [(.801, .809)])),
                     [(.766, 0), (.77, .091), (.789, .091), (.811, .067), (.811, 0)],
                     segs=13, c=(0, -.17), bone='head'))
    fire(m, (0, -.17, .795), size=.235, kind='tall', flip=True, face=(.5, -1, 0),
         bone='ear.L', outer='#ff7823', core='#ffdc55', tris=232, cross=0, thick=.074)
    # 背火随背甲绕弧，三个火舌依次向后翻
    for j, (y, z, dy, h) in enumerate([(.025, .576, .6, .286), (.178, .531, .87, .353),
                                       (.222, .424, 1.44, .281)]):
        fire(m, (0, y, z), dir=((.18, -.095, .22)[j], dy, 1), face=(1, -.72, 0), size=h, kind='tall', flip=True,
             outer='#ff8125', core='#ffdd57', bone='body', tris=153, cross=0, thick=.086, name=f'fire{j}')
    m.add(limb(body, TAIL, r=[.095, .105, .086, .062, .044, .009],
               skin=Skin(ORANGE, enamel(), stripes(INK, count=4, width=.075),
                         spots(RUST, [(.163, .335, .242, .018), (.229, .411, .224, .018),
                                      (.285, .479, .198, .016), (.344, .566, .211, .017),
                                      (.038, .413, .239, .018), (.106, .466, .222, .019),
                                      (.181, .531, .2, .017), (.242, .589, .207, .014)],
                               both=False, stretch=(1.25, 1.1, 1.6))),
               bones=['tail1', 'tail2'], tris=236, name='tail'))
    return tex_dense(m, {'arm*': .82, 'tail': .74, 'ear*': .75, 'base': .52})