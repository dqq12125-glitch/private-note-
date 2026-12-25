# 飞行员燕：额头上一整片往后往上掠的冠羽（前面几根里面是奶白的），奶白脸、扬起的白眉、压低的眼睛，蓝领巾打个圆结，
# 领巾下面露一小块锯齿边的奶白围兜，翅膀上深蓝羽片镶金边，尾羽尖是奶白的
from kit import *
from mons._mon29 import *

BROWN, DEEP, CREAM, INK = '#8c6a5c', '#6b4c41', '#fdeac2', '#3a2118'
BLUE, BLUE_D, BLUE_L, NAVY, SLATE, GOLD = '#3f93dd', '#2566ad', '#8cc6f2', '#2b3f78', '#566a96', '#e0a843'
BEAK, BEAK_L, FOOT = '#aba068', '#8a6f62', '#93745f'

# 正面奶白（右半边，从下往上）：领巾下面五个圆羽尖的围兜，到脖子收窄，脸上两瓣，外上角拖出一道白眉
MASK = [(0, .412), (.026, .428), (.040, .476, 1), (.070, .446), (.092, .468), (.100, .512, 1), (.126, .494), (.146, .53), (.140, .60), (.135, .64),
        (.162, .69), (.196, .748), (.194, .795), (.202, .835), (.228, .892, 1), (.165, .878), (.095, .868), (.045, .835), (0, .80, 1)]
TAIL = ((-.32, .78, .50), (-.64, -.42, .55))


def build():
    m = Mon('pilotswift', gait='bird', energy=1.0, habit='look', attack_style='lunge', level_feet=GROUND,
            ear_soft=.6, tail_wag=.7)
    m.bone('body', None, (0, .02, .22), (0, -.06, .62))
    m.bone('head', 'body', (0, -.07, .64), (0, -.11, .96))
    m.bone('leg.L', None, (.11, .01, .26), (.115, -.02, 0), both=True)
    m.bone('toe.L', 'leg.L', (.115, -.02, 0), (.115, -.14, 0), both=True)
    m.bone('tail1', 'body', (0, .215, .345), (-.12, .52, .54))

    c = Clay(k=.05)
    c.ell((0, .015, .40), (.252, .262, .225), rot=(16, 0, 0), bone='body', name='belly')
    c.ell((0, -.05, .535), (.226, .212, .19), bone='body', k=.07, name='chest')
    c.ell((0, -.09, .782), (.222, .214, .2), bone='head', k=.05, name='head')
    c.ell((0, -.14, .72), (.172, .14, .11), bone='head', k=.05, name='chin')
    # 冠羽的底：额头到头顶一道隆起，几根冠羽都从这里长出来
    c.tube([(0, -.245, .925), (0, -.165, .975), (0, -.05, .975)], r=[.022, .046, .030], ry=[.050, .075, .055], bone='head', k=.05, name='tuft')
    c.ell((.104, .0, .240), (.092, .106, .112), bone='leg.L', k=.03, crease=.25, both=True, name='thigh.L')
    front = [c.prim_id(n) for n in ('belly', 'chest', 'head', 'chin', 'tuft')]
    skin = Skin(BROWN,
                gradient(DEEP, axis=(0, 1, .35), lo=.14, hi=.46, alpha=.55),
                patch('#9c7a6b', shape='front', c=(0, 0, .335), r=(.150, .3, .105), prim=front, depth=.0, alpha=.7),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), prim=front, depth=.02, back_cut=.12),
                back_rows('#5a3f35', [(.545, 4, .072), (.49, 5, .072), (.435, 4, .072)], prim=front),
                prim_color([c.prim_id('thigh.L'), c.prim_id('thigh.R')], BROWN))
    body = m.add(soft_neck(c.build('body', skin, tris=1300, face=False), front=(.58, .68), back=(.50, .92)))

    face(m, body, style='bead', at=(0, -.29, .822), size=(.090, .078), gap=.092, iris='#8a5238', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=CREAM)
    eyes_paint(m, iris='#8a5238', pupil='#2c1812', rim=INK, iris_r=.62, look=(-.16, -.16), cut=.34, slope=.42, line=.20)
    m.add(bill((0, -.262, .755), dir=(0, -1, -.12), length=.118, w=.056, h=.060, hook=.34, low=.72, low_h=.72, gape=.12,
               col=BEAK, low_col=BEAK_L, ink=INK, slit=.12))

    # 冠羽：额头一条根线上长出来，全往后往上弯；正中一根最高，两边一层压一层，越靠边越低
    L = .36
    g = bow(L, .30)
    A = Blade([(-.046, .0), (-.084, .07), (-.082, .18), (-.044, .30), (.004, .39, 1), (.044, .30), (.082, .18), (.084, .07), (.046, .0)],
              at=(0, -.205, .925), dir=(0, .44, .90), face=(0, -.90, .44), thick=.070, rim=.011, bend=-26, size=1.08, cup=-.02, thin=(1., .5), ink=(1., .6), grid=.07)
    cream = [(0, .03, 1), (-.052, .10), (-.050, .17), (-.030, .250, 1), (-.016, .21), (.002, .30, 1), (.016, .21), (.030, .250, 1), (.050, .17), (.052, .10)]
    m.add(A.part('crest', Skin(BROWN, A.fill(CREAM, cream, sides='front'), A.line(DEEP, [(0, .03), (0, .22)], .006), A.edge(DEEP, .008, alpha=.7)), bone='head'))
    out = [(-.040, .0), (-.082, L * .20), (-.084, L * .46), (-.054, L * .74), (0, L, 1), (.030, L * .76), (.066, L * .46), (.072, L * .18), (.034, .0)]
    q1 = Quill(g(out), thick=.060, rim=.011, thin=(1., .5), ink=(1., .6), grid=.075, share=False)
    k1 = q1.paint(BROWN, q1.b.fill(CREAM, g([(-.01, .03, 1), (-.060, .08), (-.062, .17), (-.044, .245, 1), (-.024, .195), (-.006, .275, 1), (.014, .17), (.012, .06)]), sides='front'),
                  q1.b.line(DEEP, g([(-.022, .03), (-.022, .10), (-.018, .19)]), .0055), q1.b.edge(DEEP, .008, alpha=.7))
    pair2(m, q1.put('crestA.L', [dict(at=(.028, -.215, .925), dir=(.30, .62, .72), face=(.58, -.72, .38), size=1.02, bend=-14, bone='head'),
                                 dict(at=(.052, -.200, .912), dir=(.22, .84, .50), face=(.78, -.42, .48), size=1.12, bend=-6, bone='head')], k1))
    q2 = Quill(g(out), thick=.056, rim=.011, thin=(1., .5), ink=(1., .6), grid=.085)
    k2 = q2.paint(mix(BROWN, DEEP, .35), q2.b.line(DEEP, g([(0, .03), (0, L * .7)]), .0055), q2.b.edge(DEEP, .008))
    pair2(m, q2.put('crestB.L', [dict(at=(.086, -.195, .902), dir=(.17, .96, .30), face=(.88, -.26, .40), size=1.16, bend=2, bone='head'),
                                 dict(at=(.128, -.165, .872), dir=(.20, 1, .06), face=(.96, -.22, .20), size=1.05, bend=-3, bone='head')], k2))

    scarf(m, body, front=(.030, .575), back=.675, yc=-.07, col=BLUE, dark=BLUE_D, light=BLUE_L, r=(.050, .026), off=.010, knot=.044,
          tails=[dict(dir=(-.30, -.10, -1), face=(-.12, -1, .12), size=1.0, bend=-6), dict(dir=(.40, -.06, -1), face=(.22, -1, .10), size=.98, bend=-6)])

    # 翅膀：肩膀棕色，下面两排镶金边的深蓝羽片，再下面三根长长的棕飞羽
    S = 1.16
    sc = lambda P: [(q[0] * S, q[1] * S, *q[2:]) for q in P]
    w = Blade([(.04, -.045), (.102, .04), (.127, .155), (.116, .275), (.080, .375), (.034, .448), (.014, .432), (.010, .380, 1),
               (-.022, .418), (-.048, .400), (-.050, .345, 1), (-.086, .368), (-.106, .340), (-.102, .285, 1), (-.130, .285), (-.142, .215), (-.128, .11), (-.098, .03), (-.04, -.04)],
              at=(.242, -.085, .590), dir=(.16, .68, -.72), face=(1, -.22, .12), thick=.050, rim=.010, bend=-12, cup=-.05, size=S,
              thin=(1., .7), ink=(1., .75), grid=.066)
    r1 = [(.17, .10), (.122, .160), (.090, .188), (.056, .180), (.040, .140, 1), (.020, .190), (-.022, .188), (-.044, .138, 1), (-.062, .178), (-.100, .168), (-.14, .10), (-.19, .06)]
    r2 = [(.19, .22), (.112, .272), (.064, .312), (.026, .300), (.014, .262, 1), (-.014, .300), (-.052, .288), (-.066, .248, 1), (-.092, .272), (-.14, .235), (-.19, .20)]
    end = [(-.2, .6, 1), (.2, .6, 1)]
    fl = lambda col, row, dy, **kw: w.fill(col, sc(shift(row, 0, dy) + end), **kw)
    mid = lambda row, dy: sc(shift(row, 0, dy)[1:-1])
    ws = Skin(BROWN, fl(GOLD, r1, 0), fl(SLATE, r1, .030), fl(GOLD, r2, 0), fl(BROWN, r2, .026),
              *feather_row(w, NAVY, mid(r1, -.002), .0062), *feather_row(w, NAVY, mid(r1, .031), .0050), *feather_row(w, BLUE, mid(r1, .056), .0048),
              *feather_row(w, NAVY, mid(r2, -.001), .0055), *feather_row(w, DEEP, mid(r2, .027), .0050),
              *[w.line(INK, sc(q), .0055) for q in ([(.010, .385), (.024, .345), (.046, .30)], [(-.050, .35), (-.036, .32), (-.012, .29)],
                                                    [(-.102, .29), (-.090, .28), (-.070, .27)])],
              w.edge(DEEP, .009, alpha=.8))
    W = wing2(m, w, ws, wrist=.45)

    # 尾羽：五根，尖上一大截奶白，棕色从中间尖尖地插上去
    q = Quill([(.012, -.02), (.036, .10), (.060, .24), (.060, .35), (.034, .43), (0, .465, 1)], sym=True, thick=.044, rim=.011, thin=(1., .7), ink=(1., .8), grid=.08)
    m.add(q.put('tail', fan_spots((0, .205, .345), [(-52, .82), (-27, .96), (0, 1.0), (27, .96), (52, .80)], *TAIL, bend=10, twist=10),
                q.paint(BROWN, q.b.fill(CREAM, [(-.2, .225, 1), (-.034, .27), (0, .345, 1), (.034, .27), (.2, .225, 1), (.2, .6, 1), (-.2, .6, 1)]),
                        q.b.edge(DEEP, .008, alpha=.75), q.b.line(DEEP, [(0, .03), (0, .25)], .006))))
    m.add(two_flat(bird_foot((.115, -.025, 0), size=.12, r=.02, leg_r=.026, knee=(.102, .0, .22), toes=3, spread=32,
                             yaw=10, back=True, claw='#4a332a', claw_len=.3, col=FOOT, bone='leg.L', toe_bone='toe.L', tris=190,
                             name='foot.L')), both=True)
    tex_dense(m, {'foot*': .5})
    return small_bird_air(m, W, rest=TAIL, pitch=52, hover=.30, scale=1.4, centre=(0, 0, .48), head=.62)
