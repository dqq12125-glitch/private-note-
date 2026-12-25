# 羽球鸟：朱红羽尖、白色羽轴，头冠和尾扇从同一形状展开
from kit import *
from mons._fly43 import *

RED, WINE, INK = '#df4538', '#9d302a', '#521c1c'
IVORY, SNOW, ROSE = '#f4f1eb', '#fffefd', '#e0c7c5'
MASK = [(0, .464), (.142, .491), (.185, .56), (.168, .661), (.102, .715),
        (.052, .708), (0, .661, 1)]


def plume(i, f, h):
    # 正反两面都画羽轴和朱色斜切面，尾根的红白箍跟随扇面
    layers = [f.half_tint(ROSE, [(0, 0), (0, h)], alpha=.58),
              f.along(RED, .636, .655), f.line(INK, [(0, .01), (0, h*.88)], .006),
              f.edge('#943936', .005, soft=.002)]
    if h > .32:
        def radius(p):
            return np.linalg.norm(p - (0, .172, .288), axis=1)
        layers += [contour_lines(WINE, radius, [.199], w=.017),
                   contour_lines(IVORY, radius, [.199], w=.009),
                   contour_lines(RED, radius, [.067], w=.05)]
    return Skin(SNOW, *layers)


def build():
    m = Mon('shuttlebird', gait='bird', habit='look', level_feet=True,
            attack_style='lunge', energy=1.08, tail_wag=.59, ear_soft=.64)
    m.bone('body', None, (0, 0, .17), (0, -.066, .506))
    m.bone('head', 'body', (0, -.066, .506), (0, -.104, .79))
    m.bone('leg.L', None, (.122, -.01, .205), (.128, -.028, 0), both=True)
    m.bone('toe.L', 'leg.L', (.128, -.028, 0), (.128, -.16, 0), both=True)
    m.bone('tail1', 'body', (0, .161, .295), (.222, .48, .501))
    m.bone('ear.L', 'head', (0, -.145, .765), (.038, .036, .958))
    c = Clay(k=.034)
    c.ell((0, 0, .339), (.204, .234, .205), bone='body', name='belly')
    c.ell((0, -.074, .445), (.158, .172, .164), bones=['body', 'head'], name='bib')
    c.ell((0, -.104, .622), (.218, .206, .189), bone='head', name='head')
    c.ell((0, -.165, .567), (.199, .18, .111), bone='head', name='chin')
    c.ell((.131, .003, .203), (.088, .111, .11), bone='leg.L', both=True, name='thigh.L')
    skin = Skin(IVORY, gradient(ROSE, axis=(0, 0, -1), lo=-.45, hi=-.115),
                patch(SNOW, c=(0, -.168, .389), r=(.14, .167, .2)),
                patch(SNOW, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True),
                      prim=[c.prim_id('chin'), c.prim_id('head')]),
                prim_color([c.prim_id('thigh.L'), c.prim_id('thigh.R')], IVORY),
                spots(RED, [(.154, -.094, .2, .013), (.18, -.067, .222, .014),
                            (.172, -.068, .169, .01), (.054, -.251, .73, .012)], stretch=(1, 1.74, 1.38)),
                strokes('#8e4947', [[(0, -.244, .372), (.019, -.246, .383), (.04, -.246, .404),
                         (.052, -.246, .39), (.069, -.246, .423)]], w=.006))
    body = m.add(c.build('body', skin, tris=1290, face=False))
    face(m, body, style='bead', at=(0, -.309, .617), gap=.094, size=(.069, .084),
         iris='#a4594b', pupil=INK, rim=INK, skin_col=SNOW, mouth=None, cheek=None)
    m.add(one_island(beak((0, -.329, .573), dir=(0, -1, -.35), length=.075, w=.058,
                          h=.05, hook=.1, lower=.74, col=RED, lower_col=WINE, tris=141)))
    m.add(bird_foot((.128, -.028, 0), size=.136, r=.029, leg_r=.046, knee=(.122, -.01, .175),
                    toes=3, spread=33, yaw=12, back=True, col=RED, bone='leg.L', toe_bone='toe.L',
                    tris=152, island=True, name='foot.L'), both=True)
    w = Puff([(-.056, -.018), (.044, -.021), (.101, .063), (.11, .151), (.066, .259, 1),
              (.039, .212, 1), (.008, .298, 1), (-.029, .236, 1), (-.084, .289, 1),
              (-.113, .168), (-.096, .063)], at=(.186, -.081, .423), dir=(.58, .84, -.63),
             face=(1, -.16, .21), thick=.088, rim=.013, bend=-13)
    tips = [(-.12, .14), (-.088, .19), (-.044, .186), (-.032, .132, 1), (.008, .172),
            (.047, .151), (.044, .103, 1), (.08, .132), (.112, .097)]
    wing = Skin(RED, w.edge(WINE, .012), w.fill(IVORY, [(-.14, -.05)] + tips + [(.123, -.044)]),
                w.line(WINE, [t[:2] for t in tips], .008), w.line(WINE, [(-.032, .135), (-.026, .233)], .009),
                w.line(WINE, [(.045, .112), (.038, .214)], .009),
                *[w.line(RED, [(x, .074), (x+.003, .091)], .013) for x in (-.074, -.04, -.006, .024)])
    bird_wing(m, w, wing, tris=248)
    m.add(feather_fan((0, .172, .288), n=7, spread=59, length=.526, width=.058,
                      aim=(.88, 1, .592), face=(1, -.61, -.18), shrink=.143, stagger=.012,
                      twist=11, thick=.036, rim=.008, bend=5, skin=plume, tris=84))
    m.add(feather_fan((0, -.172, .733), n=5, spread=85, length=.317, width=.052,
                      aim=(.63, .7, .87), face=(.73, -.78, .64), shrink=.21, stagger=.012,
                      twist=13, thick=.043, rim=.008, bend=-7, skin=plume, tris=73, name='crest', bone='ear.L'))
    m.add(feather_fan((0, -.249, .728), n=3, spread=79, length=.119, width=.029,
                      aim=(0, .32, 1), face=(0, -1, -.12), stagger=.005, spread_root=.004,
                      thick=.037, rim=.006, skin=Skin(RED), tris=48, name='brow', bone='head'))

    def sweep(cw):
        if cw.name == 'idle':
            for i in range(cw.span + 1):
                add_turn(cw, 'head', i + 1, (1, 0, 0), 6 * np.sin(np.pi * i / cw.span)**2)
        if cw.name == 'attack':
            for i in range(cw.span + 1):
                a = 54 * np.sin(np.pi * i / cw.span) ** 4
                add_turn(cw, 'wing.L', i + 1, (0, 0, 1), -a)
                add_turn(cw, 'wing.R', i + 1, (0, 0, 1), a)

    tex_dense(m, {'fan*': .75, 'crest*': .63, 'brow*': .45, 'wing*': .81})
    clip_tweak(m, sweep)
    # 短翅膀从身侧张开，扇得快一点
    W = Wing(w.at(0, 0), w.at(0, w.len), np.asarray(w.at(-.1, .12)) - w.at(0, .12))
    fn = bird_air(W, flap=True, hip=.205, height=.46, pitch=38, hover=.24, amp=46, tip_amp=30, base=6, tail=-22, head=.92,
                  legs=46)
    B = np.array([0, 0, .17])
    return clips(m, {'fly': (18, True, lambda P, u: fn(P, u, B))})