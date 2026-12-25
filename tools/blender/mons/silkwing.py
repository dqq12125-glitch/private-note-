# 丝翼蛾：两脚站着的奶白蛾子，白脸大棕眼，一对紫色羽状触角，紫围巾打着结，胸前淡紫毛兜上一颗小星，
# 四只小手，身后圆鼓鼓的带紫纹紫点的肚子，背上两对蝴蝶一样的翅膀（下翅尖拖着圆头尾突）。扑着飞。
import math
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._swim44 import clips, X, Y, Z, ss
from mons._ride43 import tidy
from mons._mon32_wing import rework, clampd, prune, calm

CREAM, CSHADE, WHITE = '#fdf0cb', '#efdcae', '#fbfaf8'
LILAC, PURPLE, PDARK = '#cf9fd4', '#a87dbb', '#815b96'
PALE, WING, FRAME, INK = '#e2d0ea', '#f8efea', '#6c4048', '#47241e'
BIB = [(0, .415), (.022, .39, 1), (.052, .435), (.072, .415, 1), (.098, .47), (.122, .47, 1), (.128, .53), (.15, .545, 1),
       (.135, .60), (.11, .66), (0, .675)]


def oval(cx, cy, rx, ry, tilt=0., n=14, a0=0., a1=360.):
    t = math.radians(tilt)
    out = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        x, y = rx * math.cos(a), ry * math.sin(a)
        out.append((cx + x * math.cos(t) - y * math.sin(t), cy + x * math.sin(t) + y * math.cos(t)))
    return out


def upper_wing(m):
    out = [(-.015, .06), (.085, .215), (.205, .355), (.335, .44), (.432, .462, 1), (.478, .42), (.468, .31),
           (.415, .195), (.345, .075), (.235, -.005), (.09, -.048), (-.02, -.03)]
    # 翅膀面往后斜着插：离开后脑勺，侧面看也不是一条直线
    w = Puff(out, at=(.070, .115, .615), dir=(0, .32, 1), face=(.28, -1, .30), thick=.022, rim=.009, cup=.012)
    layers = [w.fill('#ffffff', oval(.17, .14, .085, .034, 38), alpha=.8),
              w.fill('#e9dcef', oval(.14, .05, .10, .045, 14), alpha=.9),
              w.edge(LILAC, .052, soft=.003)]
    # 前缘那条宽一点的紫边
    layers.append(w.fill(LILAC, [(.07, .22), (.20, .37), (.33, .455), (.45, .47), (.49, .42), (.47, .33), (.425, .37),
                                 (.37, .385), (.28, .34), (.17, .24), (.09, .15)]))
    # 大眼斑：深线圈、里面紫椭圆
    layers += [w.fill(WHITE, oval(.268, .262, .078, .112, -42)),
               w.line(FRAME, oval(.268, .262, .078, .112, -42), .0048, taper=False),
               w.fill(LILAC, oval(.278, .272, .036, .056, -42))]
    for x, y, rx, ry, a, col in ((.395, .412, .030, .022, 35, CREAM), (.45, .355, .015, .016, 0, CREAM),
                                 (.437, .29, .024, .030, -20, CREAM), (.392, .19, .020, .028, -35, CREAM),
                                 (.318, .09, .030, .022, 40, CREAM), (.21, .025, .026, .017, 20, CREAM),
                                 (.175, .10, .036, .022, 15, LILAC), (.34, .165, .017, .02, -30, LILAC),
                                 (.215, .33, .012, .012, 0, CREAM)):
        layers.append(w.fill(col, oval(x, y, rx, ry, a)))
    for pts in ([(0, .02), (.08, .16), (.20, .31), (.33, .42)], [(0, .015), (.13, .13), (.20, .19)],
                [(0, .005), (.14, .07), (.28, .095), (.355, .13)], [(0, -.005), (.10, .01), (.215, .005)]):
        layers.append(w.line(FRAME, pts, .0046))
    layers.append(w.edge(FRAME, .0095, soft=.002))
    part = w.part('wing.L', Skin(WING, *layers, shade=.05), bone='wing.L', tris=230)
    x, y, _ = w.local(part.v)
    mid = w.at(.20, .20)
    m.bone('wing.L', 'body', w.at(0, .01), mid, both=True)
    m.bone('wing.tipL', 'wing.L', mid, w.at(.43, .42))
    m.bone('wing.tipR', 'wing.R', mirror(mid), mirror(w.at(.43, .42)))
    f = smoothstep(.17, .36, x * .72 + y * .70).astype(np.float32)
    part.w = {'wing.L': 1 - f, 'wing.tipL': f}
    part._flat = np.column_stack((x, y))
    add_lr(m, part)
    m.parts[-1]._flat = part._flat


def lower_wing(m):
    out = [(-.01, .035), (.12, .04), (.235, .012), (.322, -.045), (.342, -.115), (.305, -.20), (.258, -.238),
           (.295, -.272), (.355, -.305), (.372, -.352), (.335, -.368), (.262, -.332), (.20, -.255), (.138, -.205),
           (.058, -.105), (-.01, -.04)]   # 里边往外收：原来那一角插在肚子里
    w = Puff(out, at=(.062, .110, .525), dir=(0, .06, 1), face=(.28, -1, .06), thick=.022, rim=.009, cup=.008)
    layers = [w.fill('#ffffff', oval(.13, -.06, .09, .03, -30), alpha=.8), w.edge(LILAC, .046, soft=.003),
              w.fill(LILAC, [(.34, -.10), (.31, -.20), (.262, -.238), (.30, -.275), (.36, -.31), (.375, -.355),
                             (.33, -.372), (.255, -.33), (.195, -.255), (.235, -.215), (.29, -.17)]),
              w.fill(WHITE, oval(.165, -.095, .052, .098, 52)),
              w.line(FRAME, oval(.165, -.095, .052, .098, 52), .0046, taper=False),
              w.fill(LILAC, oval(.175, -.103, .024, .048, 52))]
    for x, y, rx, ry, a, col in ((.327, -.335, .022, .020, 0, CREAM), (.285, -.04, .022, .016, -40, CREAM),
                                 (.30, -.11, .018, .024, 0, CREAM), (.262, -.185, .018, .022, 30, CREAM),
                                 (.122, -.168, .024, .015, -35, CREAM), (.075, -.085, .020, .030, 25, LILAC),
                                 (.165, -.205, .012, .012, 0, LILAC)):
        layers.append(w.fill(col, oval(x, y, rx, ry, a)))
    for pts in ([(0, .005), (.13, -.005), (.27, -.04)], [(0, -.005), (.11, -.06), (.25, -.17), (.30, -.28)],
                [(0, -.015), (.06, -.09), (.12, -.20)]):
        layers.append(w.line(FRAME, pts, .0045))
    layers.append(w.edge(FRAME, .0095, soft=.002))
    part = w.part('wing.bl', Skin(WING, *layers, shade=.05), bone='wing.bl', tris=210)
    x, y, _ = w.local(part.v)
    mid = w.at(.17, -.11)
    m.bone('wing.bl', 'body', w.at(0, 0), mid, both=True)
    q = part.mirrored(name='wing.br')
    q.bone = 'wing.br'
    part._flat = q._flat = np.column_stack((x, y))
    m.parts += [part, q]


def antennae(m):
    out = [(-.010, -.01), (-.030, .05), (-.060, .11), (-.062, .175), (-.040, .235), (.000, .262, 1), (.030, .21),
           (.042, .14), (.030, .06), (.012, -.01)]
    a = Puff(out, at=(.066, -.075, .915), dir=(.34, .02, 1), face=(.15, -1, 0), thick=.036, rim=.010, cup=.010, size=.93)
    veins = [a.line(PDARK, [(0, .0), (-.008, .09), (-.008, .17), (0, .248)], .0085)]
    for y in (.06, .115, .17):
        veins += [a.line(PDARK, [(-.006, y - .01), (-.05, y + .045)], .0055),
                  a.line(PDARK, [(-.006, y - .005), (.035, y + .045)], .0055)]
    m.bone('ear.L', 'head', a.at(0, 0), a.at(0, .20), both=True)
    m.add(a.part('ear.L', Skin(LILAC, *veins, a.edge(PDARK, .007), shade=.05), bone='ear.L', tris=104), both=True)


def scarf(m, body):
    # 一圈围巾、前面一个结、两片尖尖的巾角
    ring = []
    for i in range(13):
        a = 2 * math.pi * i / 12
        ring.append((.112 * math.sin(a), -.018 - .112 * math.cos(a), .655 - .022 * math.cos(a)))
    mesh = _tube_mesh(ring, [.033] * 13, ry=[.040] * 13, segs=6, samples=19, round_cap=0, cap0=False, cap1=False)
    m.add(strip_decal(_wrap_part('scarf', *mesh, Skin(PURPLE, gradient(PDARK, axis=(0, 0, -1), lo=-.645, hi=-.615)),
                                 bone='body')))
    c = Clay(k=.012)
    c.ell((.012, -.152, .622), (.038, .030, .034), bone='body', name='knot')
    m.add(c.build('knot', Skin('#b48fca'), tris=90, face=False))
    for k, (at, d, sz) in enumerate(((( -.004, -.158, .622), (-.72, -.16, -1), .74), ((.028, -.160, .622), (.74, -.12, -1), .70))):
        t = Puff([(-.022, -.008), (-.046, .05), (-.044, .095), (-.004, .135, 1), (.036, .082), (.040, .04), (.018, -.008)],
                 at=at, dir=d, face=(0, -1, .16), thick=.024, rim=.008, size=sz)
        m.add(t.part('tie%d' % k, Skin(PURPLE, t.edge(PDARK, .008), t.line(PDARK, [(0, 0), (-.003, .09)], .006)),
                     bone='body', tris=60))


def leg_part(m):
    c = Clay(k=.022)
    c.tube([(.078, -.005, .345), (.122, -.035, .255), (.128, -.030, .185)], r=[.060, .056, .033], bone='leg.L', name='thigh')
    c.tube([(.128, -.030, .185), (.142, -.015, .10), (.150, -.042, .030)], r=[.030, .022, .025], bone='leg.L', name='shin', k=.012)
    thigh = c.prim_id('thigh')
    skin = Skin(CREAM, spots(LILAC, [(.170, -.075, .275, .016), (.155, -.090, .238, .012), (.182, -.052, .232, .009),
                                     (.135, -.095, .29, .009)]),
                gradient(CSHADE, axis=(0, 1, 0), lo=-.01, hi=.04))
    m.add(c.build('leg.L', skin, tris=150, face=False), both=True)
    for k, dx in enumerate((-.028, .026)):
        toe = _tube_mesh([(.150 + dx * .3, -.042, .033), (.150 + dx, -.082, .020), (.150 + dx * 1.35, -.105, .014)],
                         [.022, .021, .010], segs=5, samples=3, round_cap=.6)
        m.add(strip_decal(_wrap_part('toe%d.L' % k, *toe, Skin(LILAC), bone='leg.L')), both=True)


def arm_part(m, name, bone, pts, rad):
    mesh = _tube_mesh(pts, rad, segs=6, samples=7, round_cap=.6)
    m.add(strip_decal(_wrap_part(name, *mesh, Skin(CREAM, gradient(CSHADE, axis=(0, 0, -1), lo=-pts[1][2] + .01, hi=-pts[1][2] + .04)),
                                 bone=bone)), both=True)
    end = np.array(pts[-1], float)
    d = unit(end - np.array(pts[-2], float))
    claw = _tube_mesh([end - d * .012, end + d * .022, end + d * .048 + (0, 0, -.012)], [.026, .021, .006], segs=5,
                      samples=3, round_cap=.6)
    m.add(strip_decal(_wrap_part('claw_' + name, *claw, Skin(LILAC), bone=bone)), both=True)


def build():
    m = Mon('silkwing', gait='biped', habit='look', ear_soft=1.0, energy=.85, wing_speed=1.2, idle_sec=2.6,
            attack_style='wing', plant=True, fx=[fx_lag(['wing.bl', 'wing.br'], frames=2, gain=.9)])
    m.bone('body', None, (0, 0, .34), (0, 0, .64))
    m.bone('head', 'body', (0, -.01, .66), (0, -.01, .93))
    m.bone('tail1', 'body', (0, .04, .36), (0, .30, .22))
    m.bone('leg.L', None, (.08, 0, .34), (.14, -.03, .02), both=True)
    m.bone('arm.L', 'body', (.105, -.055, .565), (.15, -.14, .48), both=True)

    c = Clay(k=.035)
    c.tube([(0, .0, .355), (0, -.012, .46), (0, -.012, .58), (0, -.015, .66)], r=[.122, .130, .100, .075], bone='body', name='thorax')
    c.ell((0, -.018, .80), (.168, .140, .140), bone='head', k=.022, name='head')
    c.ell((0, -.055, .755), (.135, .112, .085), bone='head', k=.03, name='cheek')
    head = [c.prim_id('head'), c.prim_id('cheek')]
    th = c.prim_id('thorax')
    mask = smooth_poly([(0, .662), (.090, .674), (.150, .722), (.164, .785), (.150, .850), (.105, .880), (.052, .862),
                        (.02, .806), (0, .798)], sym=True)
    star = []
    for i in range(10):
        a = math.pi / 2 + i * math.pi / 5
        r = .036 if i % 2 == 0 else .0155
        star.append((r * math.cos(a), .492 + r * math.sin(a), 1))
    skin = Skin(CREAM,
                patch(WHITE, shape='front', c=(0, -.05, 0), poly=mask, depth=-.01, prim=head, back_cut=.1),
                band_layer(LILAC, (0, -.35, 1), [(.355, .385), (.318, .332)], origin=(0, 0, 0)),
                patch(PALE, shape='front', c=(0, -.05, 0), poly=smooth_poly(BIB, sym=True), depth=-.02, prim=th,
                      edge_col=PURPLE, edge_w=.005),
                patch('#9166ad', shape='front', c=(0, -.05, 0), poly=smooth_poly(star, step=2), depth=-.02, prim=th),
                patch(PALE, c=(0, .09, .56), r=(.12, .08, .095), prim=th),
                shade=.08)
    body = m.add(c.build('body', skin, tris=800, face=False))

    c = Clay(k=.03)
    c.tube([(0, .03, .345), (0, .14, .29), (0, .245, .232), (0, .33, .175)], r=[.110, .162, .132, .032], bone='tail1', name='abd')
    axis = unit((0, .86, -.50))
    dots = []
    for f, ang, r in ((.08, 62, .028), (.14, 100, .020), (.20, 72, .015), (.23, 118, .025), (.11, 135, .015),
                      (.25, 40, .022), (.05, 160, .022), (.16, 175, .019)):
        cen = np.array((0, .04, .338)) + axis * f
        up = unit(np.array((0, 0, 1.)) - axis * axis[2])
        rr = np.interp(f, [0, .115, .23, .33], [.115, .16, .135, .055])
        for s in (1, -1):
            a = math.radians(ang)
            p = cen + (up * math.cos(a) + np.array((s, 0, 0.)) * math.sin(a)) * rr
            dots.append((p[0], p[1], p[2], r))
    m.add(c.build('abdomen', Skin(CREAM, band_layer(LILAC, axis, [(.070, .100), (.178, .212), (.280, .302)],
                                                    origin=(0, .04, .338)),
                                  spots(LILAC, dots, both=False), gradient(CSHADE, axis=(0, 0, -1), lo=-.22, hi=-.15), shade=.08),
                  tris=300, face=False))

    face(m, body, style='bead', at=(0, -.165, .808), size=(.078, .104), gap=.076, iris='#80462c', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=WHITE, light=(-.24, .32))
    m.add(face_draw(body, (0, -.18, .722), [('line', [(-.040, .012), (-.02, -.006), (0, -.011), (.02, -.006), (.040, .012)],
                                             .0085, INK)], n=8))
    scarf(m, body)
    antennae(m)
    leg_part(m)
    arm_part(m, 'armA.L', 'arm.L', [(.095, -.055, .565), (.168, -.095, .515), (.162, -.142, .478), (.118, -.175, .488)],
             [.038, .034, .028, .024])
    arm_part(m, 'armB.L', 'body', [(.105, -.050, .450), (.166, -.085, .395), (.162, -.130, .355), (.150, -.150, .318)],
             [.040, .036, .028, .023])
    upper_wing(m)
    lower_wing(m)
    tex_dense(m, {'wing*': 1.15, 'ear*': .9, 'toe*': .35, 'claw*': .35, 'arm*': .45, 'scarf': .5, 'knot': .4, 'tie*': .6,
                  'leg*': .7})
    return moves(m)


def moves(m):
    def fly(p, u):
        t = 2 * math.pi * u
        w = 2 * t                                             # 一轮扑两下
        p('root', loc=(0, 0, .30 + .030 * math.sin(t) - .022 * math.sin(w + .6)))
        p('body', (X, 17 + 3 * math.sin(w - .4)))
        p('head', (X, -14 - 3 * math.sin(w - 1.0)))
        p('tail1', (X, -10 + 9 * math.sin(w - 1.3)))
        for k, s in (('L', 1), ('R', -1)):
            # 翅膀绕身子前后扇：往后 46 度收到背后，往前只到 22 度（再往前内边会切进后脑勺）
            p('wing.' + k, (Z, -s * (-12 + 34 * math.sin(w))), (Y, -s * (6 + 10 * math.cos(w))), (X, -14))
            p('wing.tip' + k, (Z, -s * 30 * math.sin(w - .9)))
            p('arm.' + k, (X, 8 * math.sin(w - 1.2)))
            p('leg.' + k, (X, 34 + 7 * math.sin(w - 1.5 + .4 * s)))
            p('ear.' + k, (X, -12 - 8 * math.sin(w - 1.4)))
        for k, s in (('l', 1), ('r', -1)):
            p('wing.b' + k, (Z, -s * (2 + 38 * math.sin(w - .55))), (X, -10))

    UP, LOW, TIP = ('wing.L', 'wing.R'), ('wing.bl', 'wing.br'), ('wing.tipL', 'wing.tipR')

    def fix(cw):
        if cw.name == 'cast':
            # 蓄力：四片翅一起往后收；放出去：往前一扇，不往上抬（抬起来两片会在头顶上交叉、切进后脑勺）
            def beat(f):
                if f <= 10:
                    return 28 * ss((f - 1) / 9)
                if f <= 16:
                    return 28 - 40 * ss((f - 10) / 5)
                return -12 * (1 - ss((f - 17) / 10))
            calm(cw, 'tail1', .4)                             # 肚子别翘起来顶到下翅
            rework(cw, UP, lambda k, y, z, x, f: (4 * math.sin(math.radians(beat(f) * 4)), beat(f), x))
            rework(cw, LOW, lambda k, y, z, x, f: (0., .7 * beat(f), x))
            rework(cw, TIP, lambda k, y, z, x, f: (0., clampd(.9 * (beat(f) - beat(max(1, f - 2))), -12, 12), x))
        elif cw.name == 'attack':
            # 往前扑时下面那对别往下压进肚子，朝外让开
            rework(cw, LOW, lambda k, y, z, x, f: (clampd(y, -8, 8), z - 17 * clampd(y / 30, 0, 1), x))
        elif cw.name == 'happy':
            rework(cw, UP, lambda k, y, z, x, f: (max(y, -10), z, x))
            rework(cw, LOW, lambda k, y, z, x, f: (clampd(y, -10, 8), z, x))
            calm(cw, 'tail1', .45)
        prune(cw, skip=('body',) if cw.name in ('attack', 'cast', 'hit', 'happy') else ())
        tidy(cw, **({'tol': (.0025, .0040, .0080)} if cw.name == 'faint' else
                   {'tol': (.010, .030, .026)} if cw.name == 'happy' else {'tol': (.007, .020, .018)}))

    return clips(m, {'fly': (36, True, 12, fly, None)}, fix=fix)
