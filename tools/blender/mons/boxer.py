# 拳击手，围巾沿整圈换色，两拳一高一低护在胸前
from kit import *
from kit.face import VectorCanvas
from mons.punchy import frame, haunch, long_ears, long_tail, toes, jab

FUR, RED, CREAM, INK = '#ff8162', '#d63130', '#ffebcc', '#6b251d'
TAIL = [(0, .113, .222), (-.086, .256, .214), (-.14, .338, .269),
        (-.161, .417, .4), (-.19, .458, .506), (-.226, .49, .568)]
RADII = [.096, .082, .061, .043, .028, .011]
MASK = [(0, .549), (.082, .57), (.104, .607), (.089, .644), (.046, .655), (0, .675)]
BROW = [(0, .664), (.058, .634), (.098, .653), (.115, .713), (.097, .745),
        (.056, .738), (0, .708)]


def focused(side, size, ink=INK, iris='#b64b34'):
    # 靠近鼻子的一端稍压低，圆弧形下眼睑保留眼白和两点反光
    cv = VectorCanvas(size, size, aa=4)
    s = side
    outline = [(-.73, .04), (-.42, .112), (.206, .382), (.63, .585),
               (.716, .142), (.563, -.41), (.145, -.714), (-.435, -.616)]
    eye = cv.sd_curved_poly([(s*x, z) for x, z in outline], samples_per_seg=8)
    cv.fill(eye, '#fffdf8')
    cv.push_clip(eye)
    cv.fill(cv.sd_ellipse(-s*.09, -.071, .45, .546), iris)
    cv.fill(cv.sd_ellipse(-s*.13, -.021, .266, .36), ink)
    cv.fill(cv.sd_ellipse(-.16, .079, .126, .143), '#ffffff')
    cv.fill(cv.sd_ellipse(.106, -.207, .064, .068), '#fff2bf')
    cv.pop_clip()
    cv.stroke(eye, ink, width=.076)
    cv.stroke_curve([(s*x, z) for x, z in [(-.84, .026), (-.42, .112), (.203, .382), (.727, .632)]],
                    ink, w0=.113, w1=.143, taper=.26, samples=22)
    return cv.render()


def settle_eyes(m):
    # 四角埋回皮下，避免从斜后方看到贴片的背面
    for p in m.parts:
        if p.name in ('eye.L', 'eye.R'):
            r = np.linalg.norm(2*p.img_uv-1, axis=1)
            p.v -= p.n * (.005*smoothstep(.81, 1.08, r))[:, None]


def grin(m, body, z, y, ink, nose, fierce=False):
    # 口角上提，鼻头压住中缝，齿面内沿留一条淡灰弧线
    shapes = [
        ('fill', [(-.071, .012), (0, -.002), (.071, .012), (.043, -.033),
                  (0, -.043), (-.045, -.031)], ink),
        ('fill', [(-.062, .006), (0, -.007), (.062, .006), (.04, -.028),
                  (0, -.036), (-.039, -.025)], '#fffcf6'),
        ('line', [(-.061, .004), (-.026, -.014), (.016, -.019), (.044, -.014)], .004, '#c1b8b1'),
        ('line', [(-.079, .012), (-.069, .016), (-.044, .006), (0, .001),
                  (.044, .006), (.069, .016), (.078, .012)], .006, ink),
        ('line', [(0, .003), (0, .026)], .005, ink),
        ('oval', (0, .033, .024, .014), ink),
        ('oval', (0, .034, .02, .01), nose),
        ('oval', (-.004, .038, .012, .003), '#756d5d' if fierce else '#f49169')]
    if fierce:
        shapes.append(('line', [(-.05, .002), (-.034, -.017), (-.024, -.008)], .004, ink))
    m.add(face_draw(body, (0, y, z), shapes, offset=.0039, n=7))


def scarf_loop(m, z, radius, dark, light, thick):
    # 上下两道褶边在背后也连续，前兜下垂
    profile = [(-1, 0), (-.96, .83), (-.7, .985), (-.29, 1), (0, .945),
               (.36, 1.02), (.78, .983), (.99, .86), (1, 0)]
    def fold(ctx, cur):
        y = ctx.pos[:, 1]
        height = ctx.pos[:, 2]-z-.034*(y+.03)/(radius*1.07)
        return mix(cur, '#732329', (.52*smoothstep(.009, .001, abs(height)))[:, None])

    skin = Skin(dark, angle_bands(light, n=6, c=(0, -.03), phase=.14), fold)
    m.add(lathe_part('scarf', skin, [(z+h*thick, radius*r, r) for h, r in profile],
                     c=(0, -.03), segs=18, slant=.034, sy=1.07))


def glove(m, wrist, center, color, shade, large=False):
    # 腕口沿前臂倾斜，拇指扣在拳心内侧
    axis = np.subtract(center, wrist)
    cuff = lathe_part('cuff.L', Skin(color, root(shade, end=.24)), [(-.04, 0), (-.036, .053),
                      (-.025, .059), (.019, .059), (.03, .051), (.031, 0)], segs=10, bone='arm.L')
    cuff.v = cuff.v @ frame_of(axis).T + wrist
    m.add(strip_decal(cuff), both=True)
    x, y, z = center
    c = Clay(k=.01)
    c.ell(center, (.078, .079, .082), bone='arm.L', name='fist')
    c.ell((x-.061, y-.019, z+.011), (.039, .04, .047), bone='arm.L', name='thumb', crease=.51)
    skin = Skin(color, gradient(shade, axis=(0, 0, -1), lo=-z, hi=.065-z),
                spots('#65615c' if large else '#ff7c69', [(x+.017, y-.053, z+.059, .016)],
                      stretch=(1, 1, .65), both=False),
                strokes(shade, [[(x-.04, y-.07, z+.041), (x-.034, y-.071, z-.003),
                                  (x-.057, y-.07, z-.021), (x-.081, y-.058, z-.018)]],
                        depth=.049, w=.006, both=False))
    m.add(c.build('fist.L', skin, tris=264, face=False, voxel=.006, sym=False), both=True)


def build():
    m = Mon('boxer', gait='biped', habit='look', plant=True, tail_wag=.64, ear_soft=.64,
            arms_wide=True, energy=1.08, attack_style='swipe')
    arm = [(.102, -.021, .485), (.181, -.046, .385), (.192, -.15, .382)]
    frame(m, .151, arm[0], (.192, -.235, .398), TAIL, .537, .794)
    c = Clay(k=.029)
    c.bean([(.136, 0, 0), (.272, .161, .166), (.323, .155, .152),
            (.455, .133, .122, -.018), (.505, .121, .108, -.023), (.599, 0, 0, -.035)],
           bones=['body', 'body', 'body', 'head'], name='torso')
    c.ell((0, -.063, .68), (.131, .128, .125), bone='head', name='head')
    c.ell((0, -.118, .618), (.124, .11, .071), bone='head', name='chin')
    haunch(c, .132, .082)
    head = [c.prim_id('head'), c.prim_id('chin')]
    skin = Skin(FUR, patch(CREAM, c=(0, -.135, .347), r=(.117, .132, .209), prim=c.prim_id('torso')),
                patch('#f05c48', shape='front', c=(0, 0, 0), poly=smooth_poly(BROW, sym=True), prim=head),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), prim=head),
                strokes(RED, [[(.182, .075, z+.02), (.213, -.039, z), (.19, -.098, z-.016),
                               (.151, -.118, z-.025)] for z in (.211, .26)], w=.016, dir=(1, -.32, .04),
                        depth=.065, prim=[c.prim_id('thigh.L'), c.prim_id('thigh.R')]),
                strokes('#ad5441', [[(-.1, -.115, .329), (0, -.152, .312), (.1, -.115, .329)]],
                        w=.005, both=False), *toes(c, .13, INK, RED))
    body = m.add(c.build('body', skin, tris=1630, face=False, voxel=.009))
    long_ears(m, (.069, -.065, .761), .291, .055, FUR, INK, point=True, tris=267)
    long_tail(m, body, TAIL, RADII, FUR, CREAM, stripes=RED, tris=428)
    m.add(limb(body, arm, r=[.052, .05, .042], bone='arm.L', skin=Skin(FUR), tris=144), both=True)
    glove(m, arm[-1], (.192, -.235, .398), RED, '#951c28')
    scarf_loop(m, .547, .131, RED, FUR, .044)
    flap = Puff([(-.032, -.018), (-.032, .07), (-.045, .194, 1), (.043, .192, 1),
                 (.035, .076), (.03, -.017)], at=(-.064, .058, .559), dir=(-.72, .66, -.29),
                face=(-.51, -1, 0), thick=.039, rim=.009, bend=16)
    m.add(flat_decal(flap.part('sash', Skin(FUR, band_layer(RED, (-.72, .66, -.29),
                     [(.082, .132)], origin=flap.at(0, 0))), bone='body', tris=115), flap))
    face(m, body, style='bead', at=(0, -.185, .7), gap=.058, size=(.071, .071),
         iris='#ac4331', pupil=INK, rim=INK, cheek=None, mouth=None, skin_col='#f05c48')
    eyes_paint(m, painter=focused)
    settle_eyes(m)
    grin(m, body, .614, -.228, INK, '#b84c33')
    tex_dense(m, {'tail': .81, 'scarf': .75, 'fist*': .76})
    return jab(m, 35, 20)

