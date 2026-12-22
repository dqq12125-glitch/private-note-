# 挖洞鼹：圆耳、浅色颊毛和珊瑚色趾爪沿用尘土鼹的颜色
from kit import *
from kit.parts import _wrap_part, _tube_mesh

FUR, BIB, INK, CORAL = '#81584e', '#ddd0ca', '#46211a', '#fb846d'
MASK = [(0, .147), (.129, .184), (.189, .297), (.148, .46), (.141, .586),
        (.202, .692), (.176, .766), (.122, .763), (.081, .753), (0, .78)]
TAIL = [(0, .162, .255), (.07, .321, .222), (.173, .472, .241),
        (.261, .572, .302), (.32, .601, .374), (.343, .614, .46)]
RADII = [.144, .12, .095, .073, .051, .009]


def spikes(m):
    # 自颈后到腰间的背刺，再沿着尾巴的弯势排两列
    for i, (root, end, r) in enumerate([
            ((0, .025, .687), (0, .205, .816), .066),
            ((0, .124, .559), (0, .345, .735), .082),
            ((0, .197, .446), (0, .393, .552), .068),
            ((0, .249, .322), (0, .418, .399), .059),
            ((.242, .539, .307), (.222, .51, .405), .033),
            ((.304, .583, .371), (.285, .546, .477), .037),
            ((.277, .58, .305), (.376, .648, .321), .033),
            ((.323, .609, .376), (.403, .657, .402), .027)]):
        bone = 'head' if i == 0 else 'body' if i < 4 else 'tail2'
        spike = _tube_mesh([root, end], [r, .006], samples=3, segs=7, round_cap=0)
        m.add(_wrap_part(f'spike{i}', *spike, Skin(CORAL, top_light(.68, col='#ffb094', thresh=.56, soft=.09)),
                         bone=bone))


def build():
    m = Mon('tunneler', gait='biped', heaviness=1.13, energy=.96, attack_style='swipe',
            plant=True, arms_wide=True, tail_wag=.53, habit='look')
    m.bone('body', None, (0, 0, .158), (0, -.069, .597))
    m.bone('head', 'body', (0, -.069, .597), (0, -.159, .951))
    m.bone('leg.L', None, (.175, 0, .283), (.195, -.016, 0), both=True)
    m.bone('arm.L', 'body', (.174, -.084, .555), (.252, -.274, .36), both=True)
    m.bone('tail1', 'body', TAIL[0], TAIL[2])
    m.bone('tail2', 'tail1', TAIL[2], TAIL[4])
    c = Clay(k=.044)
    c.bean([(.121, 0, 0, .044), (.309, .249, .235, .022), (.367, .245, .237, .016),
            (.572, .197, .193, -.049), (.698, .173, .161, -.108), (.861, 0, 0, -.131)],
           bones=['body','head'], name='body')
    c.ell((0, -.152, .762), (.216, .206, .201), bone='head', name='head')
    c.ell((0, -.2, .689), (.22, .182, .127), bone='head', name='chin')
    c.ell((0, -.298, .712), (.113, .094, .076), bone='head', name='snout')
    c.ell((.19, .016, .21), (.126, .143, .151), bone='leg.L', both=True, name='thigh.L')
    leg(c, (.181, .013, .191), (.205, -.009, 0), r=(.094, .079), paw=(.093, .132, .053), bone='leg.L')
    hip = surf_line(c, (.18, .015, .21), [(.27, .11, .272), (.298, .027, .22),
                                          (.269, -.072, .193), (.215, -.135, .202)])
    skin = Skin(FUR, gradient('#5f3c34', axis=(0, 0, -1), lo=-.37, hi=-.036, alpha=.69),
                patch(BIB, shape='front', c=(0, -.046, 0), poly=smooth_poly(MASK, sym=True),
                      prim=[c.prim_id(n) for n in ('body','head','chin','snout')]),
                tiger_stripes(CORAL, [hip], width=.021),
                strokes(BIB, [[(.059, -.322, .852), (.079, -.315, .866), (.1, -.301, .885)]],
                        w=.016, depth=.078))
    body = m.add(c.build('body', skin, tris=1690, face=False))
    ear = Puff([(-.055, -.014), (-.058, .065), (-.022, .107), (.024, .111),
                (.059, .079), (.063, .032), (.042, -.012)], at=(.16, -.156, .874),
               dir=(.35, .01, 1), face=(.48, -1, .08), thick=.081, rim=.011, cup=.22)
    m.add(ear.part('ear.L', Skin(FUR, ear.fill(CORAL, [(-.032, .013), (-.027, .074),
                   (.004, .084), (.036, .065), (.036, .029), (.016, .013)], sides='front'),
                   ear.line(INK, [(-.04, .035), (-.029, .073), (0, .087)], .006,
                            sides='front')), bone='head', tris=159), both=True)
    face(m, body, style='bead', at=(0, -.347, .802), size=(.082, .081), gap=.099,
         iris='#855145', pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=FUR)
    eyes_paint(m, iris='#794434', pupil=INK, rim=INK, iris_r=.786, look=(-.12, -.085),
               cut=.704, slope=.86)
    m.add(face_draw(body, (0, -.398, .693), [
        ('fill', [(-.111, .008), (-.054, -.008), (0, .003), (.061, -.011),
                  (.119, .016), (.062, -.064), (0, -.084), (-.064, -.065)], INK),
        ('fill', [(-.087, -.014), (-.052, -.021), (0, -.011), (.057, -.022),
                  (.098, -.008), (.046, -.059), (0, -.074), (-.048, -.059)], '#fff7d9'),
        ('line', [(-.119, .012), (-.099, -.006), (-.042, -.013), (0, -.002),
                  (.05, -.016), (.103, -.004), (.12, .021)], .009, INK),
        ('line', [(0, -.013), (.002, -.042)], .004, '#bca79a'),
        ('line', [(0, .039), (0, -.003)], .007, INK),
        ('fill', [(-.053, .059), (0, .076), (.053, .059), (0, .015)], INK),
        ('fill', [(-.044, .057), (0, .068), (.044, .057), (0, .024)], '#a76655'),
        ('oval', (-.014, .056, .02, .006), '#c18d80')]))
    for j, dz in enumerate((-.013, .013)):
        pts = [(.105, -.354, .723+dz), (.174, -.36, .723+dz*1.44), (.254, -.332, .71+dz*2.65)]
        m.add(strip_decal(_wrap_part(f'whisker{j}.L', *_tube_mesh(pts, [.004, .004, .001], segs=4, samples=4),
                                     Skin(INK), bone='head', line=.12), bins=8), both=True)
    arm = [(.168, -.085, .556), (.251, -.126, .46), (.263, -.222, .393), (.246, -.286, .355)]
    track = Path([(*p, r) for p, r in zip(arm, [.071, .071, .073, .064])])
    fur = Skin(FUR, tube_crescents(CORAL, track, [.414, .643],
               [(0, (-.84, .71, 0)), (1, (-.84, .71, 0))], span=(-118, 118), w=.042, bend=.006, var=0))
    m.add(limb(body, arm, r=[.071, .071, .073, .064], skin=fur, name='arm.L', bone='arm.L', tris=184), both=True)
    for name, bone, at, axis, length in [('hand.L', 'arm.L', (.245, -.316, .334), (-.1, -.78, -1), .081),
                                         ('toes.L', 'leg.L', (.205, -.139, .045), (.11, -1, -.33), .08)]:
        # 三根趾爪分别鼓起，爪尖向外张，根部埋入掌心
        for i in range(-1, 2):
            a = np.array(at) + (.048*i, .008*abs(i), 0)
            d = unit(np.array(axis) + (.18*i, 0, 0))
            pts = [a, a+d*length*.43+(0, 0, .006), a+d*length]
            claw_mesh = _tube_mesh(pts, [.022, .026, .006], samples=5, segs=7, round_cap=0)
            m.add(strip_decal(_wrap_part(f'{i}{name}', *claw_mesh,
                  Skin(CORAL, tip('#ffae89', start=.67, soft=.29)), bone=bone), bins=8), both=True)
    path = Path([(*p, r) for p, r in zip(TAIL, RADII)])
    down = [(0, (0, 0, -1)), (.6, (.44, .35, -1)), (1, (1, .65, -.1))]
    sk = Skin(FUR, tube_belly(BIB, path, down, width=55, f1=.91),
              tube_crescents(CORAL, path, [.339, .535, .724], down, w=.044, span=(-99, 99), bend=.009, var=0))
    m.add(limb(body, TAIL, r=RADII, bones=['tail1','tail2'], skin=sk, name='tail', tris=318))
    spikes(m)
    tex_dense(m, {'spike*': .53, 'ear*': .78})
    return m
