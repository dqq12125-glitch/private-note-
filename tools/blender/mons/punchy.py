# 出拳仔。三阶段共用长耳、粗尾和蹬地的后腿，分别画脸和手掌
from kit import *

FUR, CREAM, INK, PINK = '#ffa783', '#ffe9e4', '#672c26', '#f59691'
TAIL = [(0, .112, .186), (-.072, .23, .192), (-.128, .343, .256),
        (-.155, .402, .38), (-.174, .444, .486), (-.225, .493, .537)]
RADII = [.094, .087, .066, .043, .028, .012]


def frame(m, ankle, shoulder, hand, tail, neck, top):
    m.bone('body', None, (0, 0, .15), (0, -.026, neck))
    m.bone('head', 'body', (0, -.026, neck), (0, -.063, top))
    m.bone('leg.L', None, (ankle, 0, .201), (ankle, -.012, 0), both=True)
    m.bone('arm.L', 'body', shoulder, hand, both=True)
    m.bone('tail1', 'body', tail[0], tail[2])
    m.bone('tail2', 'tail1', tail[2], tail[4])


def long_ears(m, base, length, width, fur, rim, point=False, cap=None, tris=290):
    # 外耳是前凹后鼓的柳叶，幼年耳尖更圆，耳廓内嵌粉色
    w, h = width, length
    outer = [(0, -.032), (.6*w, .05*h), (w, .51*h), (.77*w, .82*h),
             (0, h, int(point))]
    ear = Puff(outer, sym=True, at=base, dir=(.45, .135, 1), face=(.28, -1, 0),
               bend=-9, cup=.19, thick=.061, rim=.011)
    inner = [(0, .062*h), (.45*w, .194*h), (.6*w, .462*h), (.47*w, .647*h),
             (0, .824*h, int(point)), (-.47*w, .647*h), (-.6*w, .462*h), (-.45*w, .194*h)]
    skin = Skin(fur, ear.edge(rim, .008, alpha=.52),
                *([ear.along(cap, .68, .706)] if cap else []),
                ear.fill(rim, inner, sides='front'),
                ear.fill(PINK, [(.83*x, .92*z+.009) for x, z, *_ in inner], sides='front'))
    m.bone('ear.L', 'head', base, ear.at(0, h*.94), both=True)
    m.add(ear.part('ear.L', skin, bone='ear.L', tris=tris), both=True)


def haunch(c, x, r):
    c.ell((x, -.01, .204), (r, .113, .135), rot=(0, 13, 0), bone='leg.L',
          name='thigh.L', k=.022, crease=.46, both=True)
    c.tube([(x, .005, .151), (x+.016, .024, .095), (x+.021, -.011, .046)],
           r=[.052, .043, .046], bone='leg.L', name='shin.L', k=.019, both=True)
    c.ell((x+.05, -.066, .038), (.062, .115, .039), rot=(0, 0, 24),
          bone='leg.L', name='foot.L', both=True, k=.018)


def toes(c, x, ink, col):
    return [patch(col, c=(x+.092, -.166, .032), r=(.099, .076, .08),
                  prim=c.prim_id('foot.L')),
            patch(col, c=(-x-.092, -.166, .032), r=(.099, .076, .08),
                  prim=c.prim_id('foot.R')),
            strokes(ink, [[(x+j, -.145, .073), (x+j+.007, -.158, .049), (x+j+.008, -.166, .01)]
                          for j in (.059, .095)], w=.005, depth=.05)]


def long_tail(m, body, pts, radii, fur, cream, stripes=None, end=None, tris=528):
    # 从尾腹转到翘起的尾尖，随中线旋转腹纹，两侧共用同一条边界
    path = Path([(*p, r) for p, r in zip(pts, radii)], n=78)
    down = [(0, (0, .1, -1)), (.45, (-.24, .59, -1)), (.74, (-.46, .97, -.3)), (1, (-.45, .68, -.76))]
    layers = [tube_belly(cream, path, down, width=[(0, 72), (.48, 59), (.76, 38), (.918, 0)])]
    if stripes:
        layers.append(tube_crescents(stripes, path, [.308, .485, .651], down, span=(-119, 119),
                                     bend=.011, w=.062, var=.08))
    if end:
        layers.append(tip(end, start=.765, soft=.012))
    m.add(limb(body, pts, r=radii, bones=['tail1', 'tail2'], skin=Skin(fur, *layers), name='tail',
               tris=tris, voxel=.008, reach=.053, until=.17))


def jab(m, lift, guard=0):
    # 长臂本来就向前弯，按肩到拳心的仰角补足出拳幅度。另一拳在下颌旁护住
    def move(cw):
        for f in range(1, cw.span+2):
            if cw.name == 'attack':
                hit = np.interp(f, [1, 9, 11, 15, 18, 24, 28], [0, 0, .58, 1, .87, .26, 0])
                pull = np.interp(f, [1, 9, 15, 28], [0, 1, 0, 0])
                cw.set(f, 'arm.L', rot=[((1, 0, 0), np.radians(31*pull-lift*hit-guard*(1-hit-pull))),
                                         ((0, 0, 1), np.radians(14*pull-9*hit))])
                cw.set(f, 'arm.R', rot=[((1, 0, 0), np.radians(-14*pull+14*hit))])
                add_turn(cw, 'body', f, (0, 0, 1), 26*pull-46*hit)
                add_turn(cw, 'body', f, (1, 0, 0), -10*hit)
                add_turn(cw, 'head', f, (1, 0, 0), -20*hit)
                add_turn(cw, 'head', f, (0, 0, 1), 30*hit-18*pull)
            elif guard and cw.name in ('walk', 'idle', 'run'):
                add_turn(cw, 'arm.L', f, (1, 0, 0), -guard)
    return clip_tweak(m, move)


def build():
    m = Mon('punchy', gait='biped', habit='ear_flick', plant=True, ear_soft=.88, tail_wag=.82,
            energy=1.14, attack_style='swipe', arms_wide=True)
    arm = [(.103, -.039, .393), (.165, -.085, .342), (.159, -.156, .323), (.137, -.197, .299)]
    frame(m, .142, arm[0], arm[-1], TAIL, .445, .71)
    c = Clay(k=.026)
    c.bean([(.091, 0, 0), (.222, .155, .164), (.283, .147, .147), (.43, .097, .104, -.03),
            (.545, 0, 0, -.046)], bones=['body', 'body', 'head'], name='torso')
    c.ell((0, -.068, .574), (.161, .148, .15), bone='head', name='head')
    c.ell((0, -.108, .519), (.158, .136, .092), bone='head', name='chin', k=.041)
    haunch(c, .124, .081)
    mask = [(0, .426), (.095, .448), (.138, .489), (.117, .541), (.079, .538), (.043, .551), (0, .558)]
    skin = Skin(FUR, patch(CREAM, shape='front', c=(0, 0, 0), depth=.01, poly=smooth_poly(mask, sym=True),
                           prim=[c.prim_id('head'), c.prim_id('chin')]),
                patch(CREAM, c=(0, -.128, .313), r=(.12, .129, .212), prim=c.prim_id('torso')),
                strokes('#b95845', [[(.059, -.18, .645), (.071, -.178, .653), (.089, -.163, .654)]], w=.009),
                *toes(c, .121, '#ae503d', FUR))
    body = m.add(c.build('body', skin, tris=2230, face=False, voxel=.008))
    long_ears(m, (.084, -.053, .658), .379, .085, FUR, '#b6534d', tris=354)
    long_tail(m, body, TAIL, RADII, FUR, '#ffd1c4', tris=582)
    palm = Skin(FUR, spots('#ce3933', [(.113, -.214, .281, .021), (.112, -.23, .307, .011),
                (.096, -.21, .304, .01), (.097, -.185, .302, .01)], both=False),
                strokes('#ac513c', [[(.143, -.232, .319), (.148, -.238, .293), (.143, -.231, .275)],
                                    [(.164, -.222, .324), (.17, -.224, .303), (.164, -.219, .282)]],
                        w=.005, both=False, depth=.021))
    m.add(limb(body, arm, r=[.048, .047, .042, .044], skin=palm, tris=264), both=True)
    face(m, body, style='bead', at=(0, -.214, .588), gap=.072, size=(.046, .064),
         iris='#da7760', pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=FUR)
    m.add(face_draw(body, (0, -.244, .515), [
        ('fill', [(-.061, .014), (0, -.001), (.061, .014), (.036, -.041),
                  (0, -.05), (-.035, -.037)], INK),
        ('oval', (-.005, -.033, .029, .014), '#ff9583'),
        ('line', [(-.066, .017), (-.039, .002), (0, .005), (.036, .001), (.063, .02)], .008, INK),
        ('line', [(0, .004), (0, .032)], .006, INK),
        ('oval', (0, .035, .024, .015), INK), ('oval', (0, .036, .019, .011), '#b65242'),
        ('oval', (-.004, .04, .011, .004), '#ffae93')]))
    return jab(m, 44)

