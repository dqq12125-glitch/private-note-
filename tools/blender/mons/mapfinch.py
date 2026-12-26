# 地图雀：圆圆的小耳朵、心形奶白脸、灰绿小喙，翅膀上四颗蓝点、一排圆羽尖、下面四根圆头长飞羽，屁股后面一把圆头尾羽
from kit import *
from mons._mon29 import *

BROWN, DEEP, LIGHT_B, CREAM, INK = '#8d716b', '#6d534f', '#9d827a', '#fdefc9', '#3a2320'
PINK, BLUE, BEAK, BEAK_L, FOOT, TAN = '#e89a98', '#3f9ce0', '#a3a57c', '#8a7470', '#94796d', '#d9ae78'

# 正面的奶白脸和肚子（右半边，从下往上）：两瓣脸盘在额头中间收成一个尖
MASK = [(0, .135), (.14, .165), (.240, .27), (.268, .40), (.232, .52), (.19, .585), (.215, .655), (.245, .73),
        (.222, .815), (.165, .868), (.09, .875), (.038, .838), (0, .785, 1)]
TAIL = ((-.42, .76, .48), (-.60, -.52, .58))                    # 站着时尾巴：正中那根朝哪、扇面朝上的一面


def build():
    m = Mon('mapfinch', gait='bird', energy=1.12, habit='look', attack_style='lunge', level_feet=GROUND,
            ear_soft=.6, tail_wag=.85)
    m.bone('body', None, (0, 0, .19), (0, -.03, .55))
    m.bone('head', 'body', (0, -.03, .55), (0, -.06, .96))
    m.bone('leg.L', None, (.12, -.01, .21), (.125, -.03, 0), both=True)
    m.bone('toe.L', 'leg.L', (.125, -.03, 0), (.125, -.15, 0), both=True)
    m.bone('tail1', 'body', (0, .24, .33), (-.14, .62, .48))
    m.bone('ear.L', 'head', (.19, -.03, .90), (.27, -.03, 1.02), both=True)

    c = Clay(k=.05)
    c.ell((0, .005, .385), (.337, .300, .268), bone='body', name='belly')
    c.ell((0, -.045, .52), (.266, .228, .19), bone='body', k=.055, name='chest')
    c.ell((0, -.055, .725), (.298, .268, .262), bone='head', k=.06, name='head')
    c.ell((.108, -.01, .2), (.084, .098, .1), bone='leg.L', k=.03, both=True, name='thigh.L')
    c.ell((.232, -.025, .945), (.098, .05, .098), rot=(0, 38, 0), bone='ear.L', k=.022, both=True, name='ear.L')
    front = [c.prim_id(n) for n in ('belly', 'chest', 'head')]
    ears = [c.prim_id('ear.L'), c.prim_id('ear.R')]
    # 胸口偏一边的三个小羽尖：上面两个、下面一个
    u = lambda x, z, w, h: [(x - w, -.28, z + h), (x - w * .55, -.29, z - h * .55), (x, -.29, z - h), (x + w * .55, -.29, z - h * .55), (x + w, -.28, z + h)]
    chest = [u(.006, .458, .025, .013), u(.056, .432, .029, .015), u(.110, .462, .026, .013)]
    skin = Skin(BROWN,
                gradient(DEEP, axis=(0, 1, .35), lo=.14, hi=.46, alpha=.55),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), prim=front, depth=.0),
                *[patch(PINK, shape='front', c=(s * .242, 0, .95), r=(.057, .08, .057), prim=ears, depth=.0) for s in (1, -1)],
                back_rows('#5b433e', [(.60, 4, .078), (.545, 5, .078), (.49, 6, .078), (.435, 5, .078)], prim=front),
                strokes(TAN, chest, w=.0095, prim=front, depth=.12, both=False),
                patch('#efd5a8', shape='front', c=(0, 0, 0), prim=front, depth=.0,
                      poly=smooth_poly([(0, .135), (.14, .165), (.240, .27), (.262, .345, 1), (.19, .285), (.10, .245), (0, .232)], sym=True)),
                prim_color([c.prim_id('thigh.L'), c.prim_id('thigh.R')], '#f0d9ad'))
    body = m.add(soft_neck(c.build('body', skin, tris=1750, face=False), front=(.50, .60), back=(.44, .84)))

    face(m, body, style='bead', at=(0, -.318, .73), size=(.074, .094), gap=.11, iris='#8a4c3c', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=CREAM)
    m.add(bill((0, -.292, .664), dir=(0, -1, -.10), length=.112, w=.056, h=.066, hook=.18, low=.80, low_h=.86, gape=.20,
               col=BEAK, low_col=BEAK_L, ink=INK, slit=.09, nostril=False))

    # 翅膀：肩上四颗蓝点，一排三个圆羽尖，下面四根分开的圆头长飞羽
    w = Blade([(.040, -.040), (.098, .040), (.118, .150), (.106, .255), (.080, .335), (.046, .375), (.018, .352), (.014, .285, 1),
               (-.010, .345), (-.044, .350), (-.060, .312), (-.044, .245, 1), (-.082, .292), (-.112, .278), (-.114, .236), (-.080, .185, 1),
               (-.118, .212), (-.142, .182), (-.132, .118), (-.096, .035), (-.04, -.035)],
              at=(.302, -.085, .540), dir=(.2, .68, -.70), face=(1, -.22, .12), thick=.050, rim=.010, bend=-12, cup=-.05, size=1.24,
              thin=(1., .75), ink=(1., .8), grid=.060)
    S = 1.24
    sc = lambda P: [(q[0] * S, q[1] * S, *q[2:]) for q in P]
    row = sc([(.112, .165), (.098, .205), (.066, .218), (.040, .180, 1), (.022, .222), (-.016, .222), (-.036, .172, 1), (-.056, .196), (-.092, .178), (-.118, .120)])
    ws = Skin(BROWN,
              w.fill(DEEP, row + sc([(-.17, .12, 1), (-.17, .45, 1), (.17, .45, 1), (.17, .165, 1)]), alpha=.62),
              *[w.fill(LIGHT_B, sc(blob(x, y, .010, .036)), alpha=.7) for x, y in ((.066, .295), (-.020, .300), (-.086, .250))],
              *feather_row(w, INK, row, .0062),
              *[w.line(INK, sc(q), .0055) for q in ([(.014, .290), (.024, .262), (.036, .225)], [(-.044, .25), (-.030, .235), (-.014, .222)],
                                                    [(-.080, .188), (-.072, .19), (-.060, .192)])],
              w.edge(DEEP, .010, alpha=.8),
              *[w.fill(BLUE, sc(oval(x, y, a, b, 12))) for x, y, a, b in ((.066, .078, .0155, .024), (.012, .112, .0165, .025),
                                                                         (-.052, .066, .0165, .027), (.076, .140, .010, .015))])
    W = wing2(m, w, ws, wrist=.45)

    # 尾羽：四根圆头厚羽毛，一把扇子
    q = Quill([(.014, -.02), (.050, .11), (.074, .27), (.072, .39), (.044, .462), (0, .480)], sym=True, thick=.052, rim=.012, thin=(1., .8),
              ink=(1., .9), grid=.075, tol=.002)
    m.add(q.put('tail', fan_spots((0, .235, .33), [(-42, .92), (-15, 1.04), (13, 1.04), (40, .92)], *TAIL, bend=10, twist=10),
                q.paint(BROWN, q.b.fill(LIGHT_B, blob(0, .335, .034, .095, 10), alpha=.75), q.b.edge(DEEP, .012),
                        q.b.line(DEEP, [(0, .03), (0, .22)], .007)), dense=.9))
    m.add(two_flat(bird_foot((.125, -.035, 0), size=.118, r=.021, leg_r=.027, knee=(.118, -.012, .17), toes=3, spread=34,
                             yaw=10, back=True, col=FOOT, bone='leg.L', toe_bone='toe.L', tris=190, name='foot.L')), both=True)
    tex_dense(m, {'foot*': .5})
    return small_bird_air(m, W, rest=TAIL, pitch=48, hover=.30, scale=1.45, head=.65)
