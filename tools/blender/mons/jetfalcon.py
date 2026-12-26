# 喷气隼：额头正中一大片往后甩的厚冠羽，奶白面盘和胸脯上的红道道，一根根分开的圆头飞羽、带红扇贝边的覆羽，胖胖的羽毛腿
from kit import *
from mons.hailwing import Pose, Q, extra_clips, span_dir, cast_open, firm_head
from kit.parts import _tube_mesh, _wrap_part
from mons._re28 import plate, turns, low_lift, lift_eyes
from mathutils import Quaternion, Vector

GREY, DARK, PALE, BLUE = '#728c9b', '#566f7e', '#dbeaf3', '#a9c8d8'
RED, INK = '#e85b56', '#1f3a4a'
WRIST, TIP = (.104, .205), (.300, .385)
# 飞羽：[(靠上那条边…), 尖, (靠下那条边…)]，最上面一根最长，往下一根比一根短，羽尖都往上挑
FEATHERS = [([(.225, .312), (.300, .352), (.362, .405)], (.414, .440), [(.424, .392), (.398, .330), (.348, .296)]),
            ([(.334, .262), (.386, .292)], (.436, .288), [(.420, .238), (.372, .186), (.325, .162)]),
            ([(.318, .148), (.364, .144)], (.404, .130), [(.392, .078), (.340, .032), (.290, .014)]),
            ([(.274, -.004), (.304, .002)], (.332, -.002), [(.316, -.036), (.268, -.056), (.226, -.052)]),
            ([(.206, -.074), (.226, -.076)], (.240, -.084), [(.224, -.108), (.182, -.120), (.140, -.108)])]
NOTCH = [(.284, .264), (.276, .158), (.232, .010), (.180, -.052)]
# 覆羽：里边顺着胳膊走，外边五个圆尖（红边照着它画）
LOOP = [(.050, -.006), (.108, .066), (.130, .152), (.172, .232), (.262, .264), (.262, .222), (.222, .180, 1), (.262, .160), (.246, .108), (.196, .088, 1),
        (.222, .058), (.206, .018), (.160, .014, 1), (.176, -.022), (.152, -.054), (.112, -.040, 1), (.106, -.070), (.066, -.062)]


def wing_outline():
    pts = [(-.060, -.060), (-.060, .040), (.004, .092), (.058, .142), (.098, .232), (.142, .282)]
    for i, (up, tip, lo) in enumerate(FEATHERS):
        pts += [*up, tip, *lo]
        if i < len(NOTCH):
            pts.append((*NOTCH[i], 1))
    return pts + [(.060, -.098), (-.010, -.088)]


def loop_layer(w):
    """覆羽：外面一圈细黑边，里面一圈红，再里面是灰的羽毛"""
    from kit.paint import _sd_poly2d
    P = smooth_poly(LOOP)

    def f(ctx, cur):
        x, y, _ = w.local(ctx.pos)
        s = _sd_poly2d(x.astype(F32), y.astype(F32), P)
        for col, d in ((INK, -.0055), (RED, 0.), ('#6d8796', .0165)):
            cur = mix(cur, col, aa_mask((s + d).astype(F32), .0016)[:, None])
        return cur
    return f


def wings(m):
    w = Puff(wing_outline(), at=(.205, .085, .512), dir=(0, .02, 1), face=(.30, -.955, 0), thick=.044, rim=.011, cup=.035, puff_w=.060)
    m.bone('wing.L', 'body', w.at(0, 0), w.at(*WRIST), both=True)
    m.bone('wing.tipL', 'wing.L', w.at(*WRIST), w.at(*TIP))
    m.bone('wing.tipR', 'wing.R', mirror(w.at(*WRIST)), mirror(w.at(*TIP)))
    layers = []
    C = []
    for up, tip, lo in FEATHERS:                              # 每根飞羽的中线：根 → 中 → 尖
        U, Lw = [np.array(q) for q in up], [np.array(q) for q in lo]
        base, mid = (U[0] + Lw[-1]) / 2, (U[-1] + Lw[0]) / 2
        C.append(np.array([base - (mid - base) * .6, base, mid, np.array(tip)]))

    def quill(ctx, cur):                                      # 靠上那半边亮，靠下那半边暗，上沿到羽尖一道浅蓝
        x, y, _ = w.local(ctx.pos)
        x, y = x.astype(float), y.astype(float)
        best, side, run = np.full(x.shape, 9.), np.zeros(x.shape), np.zeros(x.shape)
        for c in C:
            for i in range(3):
                a, e = c[i], c[i + 1] - c[i]
                k = np.clip(((x - a[0]) * e[0] + (y - a[1]) * e[1]) / (e @ e), 0, 1)
                d = np.hypot(x - a[0] - e[0] * k, y - a[1] - e[1] * k)
                hit = d < best
                best = np.where(hit, d, best)
                side = np.where(hit, (e[0] * (y - a[1]) - e[1] * (x - a[0])) / np.hypot(*e), side)
                run = np.where(hit, (i + k) / 3, run)
        from kit.paint import _sd_poly2d
        s = _sd_poly2d(x.astype(F32), y.astype(F32), w.poly)
        cur = mix(cur, '#718c9b', smoothstep(.002, -.002, side)[:, None].astype(F32))
        rim_ = smoothstep(-.017, -.013, s) * smoothstep(-.004, .002, side) * smoothstep(.66, .78, run)
        return mix(cur, BLUE, rim_[:, None].astype(F32))
    layers.append(quill)
    for (x, y) in NOTCH:                                      # 羽毛之间的深线：从缺口往里到红边
        layers.append(w.line(INK, [(x + .004, y), (x - .020, y - .002), (x - .045, y - .006)], .0045, taper=False))
    layers += [w.fill(GREY, [(-.07, -.10), (-.07, .06), (.002, .105), (.05, .150), (.09, .240), (.140, .295), (.228, .325), (.262, .262),
                             (.20, .225), (.16, .15), (.13, .06), (.06, -.02), (.06, -.10)]),
               w.line('#9ab3c0', [(.004, .080), (.050, .132), (.090, .220), (.140, .268), (.216, .300)], .0085),       # 胳膊上沿一条亮的
               w.line(RED, [(.262, .336), (.236, .300), (.228, .268)], .0135), loop_layer(w),
               w.line(DARK, [(.222, .180), (.190, .165), (.172, .130)], .0042), w.line(DARK, [(.196, .088), (.165, .078), (.140, .050)], .0042),
               w.line(DARK, [(.160, .014), (.130, .008), (.105, -.012)], .0042),
               w.edge('#4b6675', .0055)]                      # 边用深灰蓝：侧面看翅膀的厚边才不会黑一块花一块
    part = plate(w, 'wing.L', Skin('#8fabba', *layers), bone='wing.L', eps=.0034, maxseg=.085, grid=.090, inset=.011, fill=True)
    x, y, _ = w.local(part.v)
    f = smoothstep(.15, .31, y + .55 * x)
    root = smoothstep(.0, -.04, x) * smoothstep(.12, .05, y)
    part.w = {'body': root, 'wing.L': (1 - f) * (1 - root), 'wing.tipL': f * (1 - root)}
    flat_decal(part, w, res=190)
    part.dense = 1.5
    add_lr(m, part)
    O = lambda x, y: Vector(w.at(x, y))
    return (tuple(O(*WRIST) - O(0, 0)), tuple(O(.3, 0) - O(0, 0)),
            tuple(O(*TIP) - O(*WRIST)), tuple(O(WRIST[0] + .28, WRIST[1] - .23) - O(*WRIST)))


def clips(spec):
    def make(info):
        pivot = (0, 0, .45)

        def body(P, f, pitch, lift, tail, feet):
            q = P.root(f, pitch, lift, pivot)
            P.turn(f, 'head', Q((1, 0, 0), -pitch * .9))
            P.turn(f, 'tail1', Q((1, 0, 0), tail))
            for k in ('L', 'R'):
                P.turn(f, 'leg.' + k, Q((1, 0, 0), feet))
            return q
        P = Pose(info, 'fly', 22)
        for f in range(1, 24):
            t = (f - 1) / 22 * 2 * np.pi
            q = body(P, f, 58, .20 + .032 * np.cos(t), -40 + 5 * np.sin(t - 1), 26)
            P.wing(f, spec, q, (span_dir(10 + 38 * np.sin(t), 6), (0, 1, 0)), (span_dir(4 + 48 * np.sin(t - .9), 14), (0, 1, 0)))
        P.done()
        P = Pose(info, 'glide', 60)
        for f in range(1, 62):
            t = (f - 1) / 60 * 2 * np.pi
            q = body(P, f, 66, .22 + .02 * np.sin(t), -48, 34)
            P.wing(f, spec, q, (span_dir(8 + 2 * np.sin(t), 8), (0, 1, 0)), (span_dir(5 + 3 * np.sin(t - 1), 14), (0, 1, 0)))
        P.done()
        # 收翅：整片翅膀转到身子两侧、羽毛朝后下方，再缩小一圈，翅尖停在尾巴根旁边
        P = Pose(info, 'tuck', 60)
        for f in range(1, 62):
            t = (f - 1) / 60 * 2 * np.pi
            a = np.radians(-60 + 2 * np.sin(t))
            u = lambda k: (.12, float(np.cos(a + k)), float(np.sin(a + k)))
            P.wing(f, spec, Quaternion((1, 0, 0, 0)), (u(0), u(1.57)), (u(.14), u(1.71)))
            for k in 'LR':
                P.a.set(f, 'wing.' + k, scale=(.68, .68, .68))
            P.turn(f, 'head', Q((0, 0, 1), 4 * np.sin(t)))
        P.done()
    return make


def calm_wings(cw):
    cast_open(cw, 10, 22)
    if cw.name == 'idle':                                     # 站着的时候尾巴往右后方偏一点，侧前方看得见（和原画一样）
        for f in range(1, cw.span + 2):
            add_turn(cw, 'tail1', f, (0, 1, 0), -26)
            add_turn(cw, 'tail1', f, (0, 0, 1), 62)
    if cw.name == 'hit':                                      # 往后一仰，尾巴跟着翘起来，不扫进地里
        turns(cw, 'tail1', (1, 0, 0), [(0, 0), (.12, 24), (.35, 24), (.7, 8), (1, 0)])
        low_lift(cw)
    if cw.name in ('attack', 'happy'):
        turns(cw, 'tail1', (1, 0, 0), [(0, 0), (.15, 8), (.9, 8), (1, 0)])
    if cw.name in ('idle', 'walk', 'run'):
        for k, s in (('L', 1), ('R', -1)):
            for f in range(1, cw.span + 2):
                a = np.sin(2 * np.pi * (f - 1) / cw.span)
                cw.set(f, 'wing.' + k, rot=[((0, 1, 0), -s * np.radians((5 if cw.name == 'idle' else 9) * a))])
                cw.set(f, 'wing.tip' + k, rot=[((0, 1, 0), -s * np.radians((3 if cw.name == 'idle' else 7) * a))])


def falcon_eye(side=1, size=128, aa=4):
    """眼睛：眼珠几乎占满，只在边上露一线白；上眼皮粗，底下一条短短的眼线，亮点在左上"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa)
    r = .86
    base = cv.sub(cv.sd_ellipse(0., 0., r * .92, r), cv.sd_halfplane(0., -.72, 0., 1.), k=.04)
    cv.fill(base, '#ffffff')
    cv.push_clip(base)
    ix, iy, ir = 0., .03, .75
    cv.fill(cv.sd_ellipse(ix, iy, ir * .93, ir), '#152c3a')
    cv.fill(cv.sd_ellipse(ix, iy - ir * .50, ir * .60, ir * .42), '#6f8d9c')
    cv.fill(cv.sd_ellipse(ix, iy - ir * .02, ir * .56, ir * .52), '#152c3a')
    cv.fill(cv.sd_ellipse(ix - .26, iy + .30, .215, .215), '#ffffff')
    cv.fill(cv.sd_ellipse(ix + .30, iy - .26, .085, .085), '#ffffff', alpha=.9)
    cv.pop_clip()
    cv.stroke(base, INK, width=.085)
    cv.stroke_curve([(-.78, .38), (-.44, .76), (0, .87), (.44, .76), (.78, .38)], INK, w0=.17, w1=.17, taper=.5, samples=24)
    return cv.render()


def bill(m):
    """喙：圆润的灰色小弯嘴，上半片大、盖住下半片，尖朝前略往下；边上一圈深色描边"""
    ys, zc, rz = [-.296, -.290, -.264, -.222, -.165], [.622, .642, .664, .674, .669], [.006, .018, .033, .043, .046]

    def lip(ctx, cur):                                          # 上喙的下沿、两侧嘴角和嘴尖描深
        x, y, z = ctx.pos.T
        k = (z - np.interp(y, ys, zc)) / np.interp(y, ys, rz)
        cur = mix(cur, INK, smoothstep(-.70, -.84, k)[:, None])
        return mix(cur, INK, smoothstep(-.212, -.203, y)[:, None])          # 嘴根一圈
    V, F, UV = _tube_mesh([(0, -.165, .669), (0, -.222, .674), (0, -.264, .664), (0, -.290, .642), (0, -.296, .622)],
                          [.046, .043, .033, .018, .006], [.076, .066, .046, .023, .007], samples=6, segs=10, up=(0, -.3, 1), cap0=False, round_cap=.8)
    m.add(_wrap_part('beak', V, F, UV, Skin('#6e8999', gradient('#58727f', axis=(0, 0, -1), lo=-.668, hi=-.642),
                                           strokes('#b7cfda', [[(.014, -.205, .712), (.014, -.248, .704), (.008, -.278, .678)]], w=.012, dir=(0, -.4, 1), depth=.05),
                                           spots(INK, [(.030, -.252, .686, .0062)], stretch=(1.3, 1.6, .8)), lip), bone='head'))
    V, F, UV = _tube_mesh([(0, -.168, .627), (0, -.222, .620), (0, -.254, .624)], [.023, .019, .007], [.052, .038, .010], samples=5, segs=10,
                          up=(0, -.1, 1), cap0=False, round_cap=.8)

    def rim_low(ctx, cur):
        x, y, z = ctx.pos.T
        cur = mix(cur, INK, smoothstep(.603, .598, z)[:, None])
        return mix(cur, INK, smoothstep(-.214, -.205, y)[:, None])
    m.add(_wrap_part('beak_low', V, F, UV, Skin('#819baa', rim_low), bone='head'))


def claw_foot(at, knee, yaw):
    """鸟脚：三根粗脚趾加一根后趾，每根头上一个圆钝的浅色爪"""
    c = Clay(k=.016)
    at = np.asarray(at, float); heel = at + (0, 0, .032)
    c.tube([knee, tuple((np.asarray(knee) + heel) / 2), tuple(heel)], r=[.030, .029, .031], bone='leg.L', name='leg')
    c.ell(tuple(heel), (.036, .038, .028), bone='toe.L', name='heel')
    claws = []
    for i, (a, L) in enumerate(((-40, .094), (0, .108), (40, .094), (180, .046))):
        q = np.radians(a + yaw); d = np.array([np.sin(q), -np.cos(q), 0])
        e = at + d * L + (0, 0, .024)
        c.tube([tuple(heel), tuple(heel + d * L * .55 + (0, 0, .006)), tuple(e)], r=[.027, .027, .024], bone='toe.L', name=f'toe{i}')
        c.tube([tuple(e + d * .004 + (0, 0, .002)), tuple(e + d * .026 - (0, 0, .002)), tuple(e + d * .044 - (0, 0, .013))], r=[.022, .019, .010], bone='toe.L', k=.004,
               name=f'claw{i}')
        claws.append(c.prim_id(f'claw{i}'))
    p = c.build('foot.L', Skin('#8aa3b0', gradient('#728d9c', axis=(0, 0, -1), lo=-.045, hi=-.012), prim_color(tuple(claws), '#cfe0e9')), tris=236, voxel=.0075, face=False, sym=False)
    p.bone = 'leg.L'
    return one_island(p, ang=55.)


def build():
    m = Mon('jetfalcon', gait='bird', attack_style='wing', energy=.9, habit='look', tail_wag=.6,
            plant=True, level_feet=True, idle_sec=2.6)
    m.bone('body', None, (0, .01, .25), (0, -.02, .57))
    m.bone('head', 'body', (0, -.02, .57), (0, -.05, .88))
    m.bone('leg.L', None, (.122, -.01, .26), (.134, -.03, 0), both=True)
    m.bone('toe.L', 'leg.L', (.134, -.03, .035), (.134, -.13, .02), both=True)
    m.bone('tail1', 'body', (0, .14, .315), (0, .46, .21))
    c = Clay(k=.05)
    # 圆胸脯、看得出的脖子、又大又圆的脑袋，上下是一根直柱子
    c.bean([(.158, 0, 0, .01), (.212, .174, .164, .012), (.310, .208, .200, .002), (.44, .212, .192, -.01),
            (.545, .190, .170, -.02), (.61, .182, .160, -.024), (.72, .212, .186, -.022), (.815, .176, .154, -.012),
            (.888, 0, 0, -.005)], bones=['body', 'head'], name='torso')
    c.ell((0, -.05, .672), (.198, .150, .115), bone='head', name='cheeks')
    c.ell((.130, -.012, .228), (.098, .112, .108), bone='leg.L', both=True, name='thigh.L', k=.026, crease=.5)
    torso = [c.prim_id(n) for n in ('torso', 'cheeks')]
    thighs = [c.prim_id(n) for n in ('thigh.L', 'thigh.R')]
    face_poly = [(0, .545), (.095, .565), (.168, .62), (.188, .70), (.160, .780), (.104, .812), (.045, .785), (0, .73)]
    bib = [(0, .146), (.09, .172), (.170, .25), (.196, .38), (.152, .51), (.122, .585), (0, .60)]
    # 胸口的红道：从身侧高的地方往中间斜下来，左右合起来像个 V（和原画一个方向）
    red = [[(.070, -.22, z - .062), (.118, -.20, z - .036), (.180, -.155, z + .006)] for z in (.462, .386)]
    skin = Skin(GREY,
                gradient(DARK, axis=(0, 0, -1), lo=-.30, hi=-.15),
                patch(PALE, shape='front', c=(0, 0, 0), depth=-.01, prim=torso, poly=smooth_poly(bib, sym=True)),
                patch(BLUE, shape='front', c=(0, 0, 0), depth=-.01, prim=torso,
                      poly=smooth_poly([(0, .146), (.09, .172), (.162, .252), (.10, .238), (0, .226)], sym=True)),
                patch(BLUE, shape='front', c=(0, 0, 0), depth=-.04, prim=torso,
                      poly=smooth_poly([(0, .528), (.12, .556), (.172, .612), (.112, .590), (.060, .566), (0, .560)], sym=True)),
                patch(PALE, shape='front', c=(0, 0, 0), depth=-.03, prim=torso, poly=smooth_poly(face_poly, sym=True),
                      edge_col=BLUE, edge_w=.008),
                strokes(RED, red, w=.0125, depth=.08, prim=torso),
                strokes(BLUE, [[(-.028, -.205, .375), (0, -.205, .345), (.028, -.205, .375)]], w=.007, depth=.09, both=False),
                # 大腿：羽毛一团，下面暗一点
                prim_color(tuple(thighs), GREY),
                strokes(DARK, [[(.205, -.07, .290), (.185, -.095, .225), (.150, -.105, .175)]],
                        w=.006, depth=.09, prim=thighs),
                # 背上的羽毛道道
                strokes(DARK, [[(0, .18, .52), (.05, .175, .48), (.10, .14, .46)], [(0, .205, .42), (.06, .195, .375), (.125, .15, .36)],
                               [(.0, .20, .32), (.06, .185, .275), (.12, .14, .26)],
                               [(.0, .16, .60), (.06, .15, .57), (.11, .11, .56)]], w=.008, depth=.09, dir=(0, 1, 0)),
                shade=.1)
    body = m.add(c.build('body', skin, tris=990, face=False))
    firm_head(body, .50, .60)                                 # 眼睛贴片才不会在飞的时候陷进皮里

    face(m, body, style='bead', at=(0, -.22, .706), size=(.104, .112), gap=.104, tilt=2,
         iris='#5d7f90', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=PALE)
    eyes_paint(m, painter=falcon_eye)
    lift_eyes(m, .002, .003)
    bill(m)
    for sx, nm in ((1, 'smileL'), (-1, 'smileR')):
        m.add(face_draw(body, (sx * .068, -.218, .627), [('line', [(-sx * .012, -.005), (sx * .002, -.003), (sx * .012, .010)], .0080, INK)], name=nm, n=6))

    # 冠羽：从额头往后梳的一大片，根部宽、贴着头，后面分成三股翘起来
    def lock(name, path, rz, rx, grooves, segs, samples):
        P_ = np.asarray(path, float)
        V, F, UV = _tube_mesh([tuple(q) for q in P_], rz, rx, segs=segs, samples=samples, up=(0, -.35, 1), round_cap=.5)

        def paint_(ctx, cur, P_=P_):
            x, y, z = ctx.pos.T
            mid = np.interp(y, P_[:, 1], P_[:, 2])
            top = smoothstep(-.004, .010, z - mid)                 # 上面浅蓝、底下深灰
            cur = mix(cur, '#a9cddd', top[:, None])
            for x0, w, col in grooves:                             # 顺着羽毛的几道分缝和一道高光
                x0_ = x0 * np.interp(y, P_[:, 1], np.asarray(rx) / max(rx))
                cur = mix(cur, col, (smoothstep(w, w * .5, abs(x - x0_)) * top)[:, None])
            return cur
        return m.add(_wrap_part(name, V, F, UV, Skin('#617d8d', paint_), bone='head'))
    lock('crest', [(0, -.192, .808), (0, -.150, .868), (0, -.092, .932), (0, .000, .966), (0, .098, .978), (0, .185, 1.010), (0, .252, 1.072)],
         [.010, .030, .042, .043, .032, .020, .004], [.008, .086, .116, .098, .062, .034, .005],
         [(.0, .010, '#e4f3fa'), (.046, .0060, INK), (-.046, .0060, INK)], 10, 8)
    for sx, nm in ((1, 'tuft.L'), (-1, 'tuft.R')):
        lock(nm, [(sx * .068, -.108, .862), (sx * .112, -.040, .915), (sx * .134, .056, .938), (sx * .130, .146, .958), (sx * .122, .212, 1.012)],
             [.010, .030, .028, .016, .003], [.020, .050, .042, .026, .004], [(sx * .124, .007, '#e4f3fa')], 7, 5)

    m.slim = {'idle': 6, 'walk': 2, 'run': 2, 'fly': 2, 'glide': 6, 'tuck': 10, 'faint': 2, 'attack': 2, 'cast': 2, 'hit': 2,
              'happy': 2}
    spec = wings(m)
    # 收在身侧的肩羽：宽宽一片平贴着，后沿和下沿三个圆尖带红边，底下露出三根往后甩的浅色长羽（剪影 x = 往前，y = 往下）
    pose = dict(at=(.222, -.055, .575), dir=(.06, .12, -.99), face=(.86, -.51, 0))
    edge = [(-.060, .000), (.020, -.012), (.082, .020), (.112, .080), (.108, .160), (.076, .228), (.014, .272), (-.066, .290), (-.146, .286), (-.110, .222, 1),
            (-.150, .226), (-.190, .206), (-.154, .150, 1), (-.176, .150), (-.194, .126), (-.140, .092, 1), (-.112, .040)]
    under = Puff([(-.06, .06), (-.150, .090), (-.225, .150), (-.290, .196), (-.244, .206), (-.190, .200, 1), (-.255, .236), (-.330, .264), (-.262, .272), (-.198, .254, 1),
                  (-.250, .292), (-.318, .322), (-.235, .334), (-.130, .318), (-.040, .270), (-.01, .15)], thick=.020, rim=.008, cup=-.060,
                 **dict(pose, at=(.205, -.047, .575)))
    pale = [under.fill(BLUE, [(-.12, y0), (-.20, y0 + .042), (x1, y1), (-.21, y0 + .068), (-.12, y0 + .04)]) for y0, x1, y1 in ((.135, -.285, .203), (.195, -.325, .264), (.262, -.310, .320))]
    ul = plate(under, 'under.L', Skin(PALE, *pale, under.line(INK, [(-.200, .200), (-.150, .172), (-.10, .135)], .0045, taper=False),
                                      under.line(INK, [(-.208, .254), (-.150, .232), (-.10, .200)], .0045, taper=False), under.edge(DARK, .006)),
               bone='body', eps=.004, maxseg=.12, grid=.13, inset=.010, fill=True)
    m.add(ul, both=True)
    cov = Puff(edge, thick=.044, rim=.012, cup=-.050, puff_w=.07, **pose)

    def red_rim(ctx, cur):                                    # 红边只沿着后沿和下沿的圆尖走
        from kit.paint import _sd_poly2d
        x, y, _ = cov.local(ctx.pos)
        x, y = x.astype(F32), y.astype(F32)
        s = _sd_poly2d(x, y, cov.poly)
        zone = _sd_poly2d(x, y, smooth_poly([(-.26, .085), (-.26, .34), (.03, .34), (.066, .235), (-.02, .235), (-.09, .16), (-.115, .085)]))
        k = aa_mask(np.maximum(-s - .0235, zone).astype(F32), .0016)
        return mix(cur, RED, k[:, None])
    cv_ = plate(cov, 'cover.L', Skin(GREY, cov.fill('#647e8d', [(.05, .02), (.075, .10), (.060, .19), (.0, .262), (.03, .29), (.12, .24), (.15, .10), (.10, -.01)]), red_rim,
                                     cov.line(DARK, [(-.110, .222), (-.060, .190), (-.020, .140)], .0055), cov.line(DARK, [(-.154, .150), (-.110, .122), (-.070, .080)], .0055),
                                     cov.line('#98b2c0', [(.070, .025), (.015, .006), (-.055, .018), (-.100, .052)], .008), cov.edge('#4b6675', .0055)),
                bone='body', eps=.004, maxseg=.10, grid=.085, inset=.013)
    m.add(cv_, both=True)

    # 尾羽扇：正后方，五根一样匀
    def tail_skin(i, pf, L):
        return Skin(GREY, pf.along(BLUE, .66, .70), pf.line(RED, [(-.036, L * .50), (0, L * .61), (.036, L * .50)], .0165),
                    pf.edge(DARK, .005))
    m.add(feather_fan((0, .150, .325), n=5, spread=60, length=.60, width=.052, aim=(0, 1, -.08), face=(0, .20, 1),
                      outline=lambda L: [(.010, 0), (.034, L * .20), (.048, L * .52), (.046, L * .76), (.027, L * .94), (0, L)],      # 羽尖是圆的，和翅膀上的一样
                      thick=.028, skin=tail_skin, bone='tail1', tris=80, shrink=.16, stagger=.012, twist=8))
    m.add(claw_foot((.134, -.03, 0), (.122, -.012, .20), 12), both=True)
    tex_dense(m, {'tuft*': .45, 'fan*': .6, 'cover*': .8, 'under*': .5, 'foot*': .65, 'crest': .9, 'crest2': .5})
    clip_tweak(m, calm_wings)
    return extra_clips(m, clips(spec))
