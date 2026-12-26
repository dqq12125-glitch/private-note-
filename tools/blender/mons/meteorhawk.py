# 流星鹰：深褐色的胖小鹰。额头上一大把往后、往一边甩的叶子形冠羽，每片两道橙色人字纹；灰白的脸和肚皮，大圆眼睛；
# 脖子上一圈翻出来的尖羽毛领，翅膀上半截插着灰水晶（长在翅膀上，跟着翅膀走），中间两排橙色羽尖，下面四根深色长羽
import math

from kit import *
from mons._mon29 import *
from mons.cloudchick import tube_mesh

BROWN, DEEP, DARK, GREY, INK = '#6e4a3e', '#573930', '#43291f', '#d6c9c1', '#2a1712'
ORANGE, ORANGE_D, BEAK, BEAK_L, FOOT = '#ff8148', '#e0683a', '#a9a4a6', '#7d7780', '#a89186'
ROCK, ROCK_H, ROCK_D = '#a9abb5', '#eef1f8', '#6b6d7b'

# 灰白的脸（两瓣）和肚皮（右半边，从下往上）
FACE = [(0, .560), (.10, .567), (.190, .600), (.245, .66), (.236, .715), (.252, .765), (.232, .835), (.17, .868), (.10, .855), (.055, .80), (0, .745, 1)]
BELLY = [(0, .125), (.11, .150), (.185, .23), (.212, .33), (.205, .43), (.17, .50), (0, .52)]
TAIL = ((.34, .82, .40), (.62, -.42, .62))                      # 站着时尾巴：正中那根朝哪、扇面朝上的一面


def collar(at, r, z, flare, notch, n):
    """毛领：一圈往外翻的羽毛，下缘 n 个羽尖（正前方正好是一个尖），尖是圆弧收过去的"""
    a = np.arange(4 * n) * TAU / (4 * n) - np.pi / 2
    k = np.arange(4 * n) % 4
    ring = lambda q, zz: np.stack([at[0] + r[0] * q * np.cos(a), at[1] + r[1] * q * np.sin(a), np.broadcast_to(zz, a.shape)], 1)
    low = z[1] + notch * np.array([0, .34, 1., .34])[k]
    V, F, fl, key, row = tube_mesh([ring(flare * np.array([1., 1., .955, 1.])[k], low), ring(1., z[0])])
    F = F[(F < len(V) - 1).all(1)]; V, fl, key = V[:-1], fl[:-1], key[:-1]        # 上口藏在脖子里，不封
    p = FlatPart('collar', V, F, skin=None, bone='body', n=smooth_normals(V, F, key), line=.85)
    p._flat = fl
    return p


def build():
    m = Mon('meteorhawk', gait='bird', energy=.98, heaviness=1.1, habit='look', attack_style='lunge', level_feet=GROUND,
            ear_soft=.6, tail_wag=.7)
    m.bone('body', None, (0, 0, .2), (0, -.03, .54))
    m.bone('head', 'body', (0, -.03, .56), (0, -.06, .98))
    m.bone('leg.L', None, (.125, -.01, .22), (.130, -.03, 0), both=True)
    m.bone('toe.L', 'leg.L', (.130, -.03, 0), (.130, -.16, 0), both=True)
    m.bone('tail1', 'body', (0, .235, .34), (.16, .60, .52))

    c = Clay(k=.05)
    c.ell((0, .005, .372), (.302, .286, .238), bone='body', name='belly')
    c.ell((0, -.030, .500), (.248, .230, .16), bone='body', k=.05, name='chest')
    c.ell((0, -.055, .735), (.316, .272, .262), bone='head', k=.035, name='head')
    c.ell((.010, -.135, .960), (.095, .100, .060), bone='head', k=.05, name='tuft')
    c.ell((.142, -.014, .200), (.118, .132, .108), bone='leg.L', k=.022, crease=.4, both=True, name='thigh.L')
    front = [c.prim_id(n) for n in ('belly', 'chest', 'head')]
    cheek = [[(.262, -.17, .705), (.215, -.24, .682), (.172, -.28, .678)], [(.256, -.18, .662), (.210, -.24, .643), (.166, -.27, .642)],
             [(.236, -.19, .624), (.202, -.23, .610), (.170, -.25, .609)]]
    side = [[(.225, -.18, z + .026), (.180, -.23, z + .006), (x, -.26, z)] for z, x in ((.405, .110), (.350, .100), (.296, .118))] + \
           [[(.205, -.18, .262), (.180, -.21, .248), (.150, -.23, .244)]]
    skin = Skin(BROWN,
                gradient(DEEP, axis=(0, 1, .35), lo=.12, hi=.45, alpha=.6),
                patch(GREY, shape='front', c=(0, 0, 0), poly=smooth_poly(BELLY, sym=True), prim=front, depth=.02),
                patch('#b3a3a0', shape='front', c=(0, 0, 0), prim=front, depth=.02,
                      poly=smooth_poly([(0, .12), (.11, .145), (.185, .225), (.206, .30, 1), (.15, .235), (.08, .205), (0, .196)], sym=True)),
                patch(GREY, shape='front', c=(0, 0, 0), poly=smooth_poly(FACE, sym=True), prim=front, depth=.02),
                strokes(ORANGE, cheek, w=.0145, prim=front, depth=.14),
                strokes(ORANGE, side, w=.0140, prim=front, depth=.14),
                strokes(INK, [[(.050, -.3, .664), (.066, -.3, .668), (.078, -.3, .679)]], w=.005, prim=front, depth=.10),
                back_rows('#43291f', [(.40, 5, .084), (.335, 6, .084), (.27, 5, .084)], prim=front),
                prim_color([c.prim_id('thigh.L'), c.prim_id('thigh.R')], BROWN))
    body = m.add(soft_neck(c.build('body', skin, tris=1500, face=False), front=(.53, .62), back=(.48, .84)))

    face(m, body, style='bead', at=(0, -.318, .748), size=(.122, .146), gap=.132, iris='#80594a', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=GREY)
    eyes_paint(m, iris='#80594a', iris_r=.68, look=(-.10, -.08))
    m.add(bill((0, -.312, .694), dir=(0, -1, -.30), length=.078, w=.062, h=.066, hook=.22, low=.74, low_h=.74, gape=.12,
               col=BEAK, low_col=BEAK_L, ink=INK, slit=.12))

    # 毛领：脖子下面翻出来的一圈尖羽毛，正中一枚粗粗的橙色人字，两边各一道短的
    cl = collar((0, -.024), (.232, .212), (.590, .428), 1.32, .046, 11)
    cl.skin = Skin(DEEP, gradient(BROWN, axis=(0, 0, 1), lo=.50, hi=.58, alpha=.8),
                   strokes(ORANGE, [[(-.060, -.3, .528), (-.030, -.3, .506), (0, -.3, .482), (.030, -.3, .506), (.060, -.3, .528)]], w=.019, dir=(0, -1, 0), depth=.14, both=False),
                   strokes(ORANGE, [[(.105, -.28, .508), (.125, -.27, .528), (.138, -.26, .546)]], w=.0165, dir=(0, -1, 0), depth=.14),
                   gradient(DARK, axis=(0, 0, -1), lo=-.462, hi=-.422, alpha=.7))
    m.add(cl)

    # 冠羽：额头一个根，一片压一片，从直立一路倒向后面、偏一边；中间那片最大
    L = .40
    q = Quill([(-.034, -.03), (-.078, L * .22), (-.086, L * .48), (-.056, L * .78), (.0, L, 1), (.050, L * .80), (.080, L * .52), (.074, L * .24), (.034, -.03)],
              thick=.066, rim=.013, thin=(1., .5), ink=(1., .7), grid=.095, tol=.004)
    b = q.b
    band = lambda y, d, w: b.fill(ORANGE, [(-.11, y + d), (-.05, y + d * .55), (0, y, 1), (.05, y + d * .55), (.11, y + d), (.11, y + d + w), (.05, y + d * .55 + w * 1.05),
                                           (0, y + w * 1.15, 1), (-.05, y + d * .55 + w * 1.05), (-.11, y + d + w)])
    sk = q.paint(BROWN, band(L * .32, .040, .034), band(L * .56, .036, .030), b.line(DARK, [(0, .0), (0, L * .26)], .006), b.edge(DARK, .010, alpha=.8))
    A, U = unit((.90, .44, 0)), np.array([0, 0, 1.])               # 往后偏一边、往上
    N = unit((.44, -.90, .10))                                    # 冠羽正面朝哪
    top = lambda x, y: .735 + .262 * math.sqrt(1 - (x / .316) ** 2 - ((y + .055) / .272) ** 2)        # 头顶那一点多高
    fan = [(-19, .62, -.042, -.190, .012), (7, .84, -.022, -.170, -.012), (31, 1.02, .010, -.165, .012), (54, .94, .040, -.132, -.006),
           (74, .83, .074, -.094, .012), (90, .68, .110, -.050, -.002)]
    m.add(q.put('crest', [dict(at=np.array([x, y, top(x, y) + .004]) + N * o, dir=U * math.cos(math.radians(a)) + A * math.sin(math.radians(a)),
                               face=N + np.array([0, 0, .35]) * math.sin(math.radians(a)), size=k, bend=8, bone='head')
                          for a, k, x, y, o in fan] +
                         # 后面再叠三片往后倒的，朝另一边：从右边、后面看冠羽也是一大把，不会变窄成一根
                         [dict(at=(x, y, top(x, y) + .004), dir=d, face=fc, size=k, bend=12, bone='head') for x, y, d, fc, k in
                          ((-.026, -.120, (-.10, .34, .93), (-.28, -.92, .28), .92), (-.050, -.085, (-.26, .62, .74), (-.62, -.70, .36), .84),
                           (-.056, -.035, (-.32, .86, .40), (-.84, -.40, .36), .70))], sk))

    # 翅膀：上半截素的（留给水晶），中间两排橙色羽尖，下面四根深色长羽
    S = 1.40
    sc = lambda P: [(p[0] * S, p[1] * S, *p[2:]) for p in P]
    w = Blade([(.040, -.040), (.100, .040), (.122, .150), (.112, .255), (.088, .345), (.052, .392), (.022, .372), (.014, .298, 1),
               (-.008, .366), (-.042, .370), (-.060, .330), (-.044, .258, 1), (-.080, .312), (-.112, .298), (-.116, .250), (-.082, .195, 1),
               (-.118, .226), (-.144, .194), (-.134, .120), (-.096, .035), (-.04, -.035)],
              at=(.290, -.095, .545), dir=(.18, .64, -.74), face=(1, -.24, .12), thick=.050, rim=.012, bend=-12, cup=-.05, size=S,
              thin=(1., .75), ink=(1., .8), grid=.062)
    row = [(.17, .085), (.124, .140), (.098, .178), (.066, .190), (.040, .152, 1), (.022, .194), (-.016, .194), (-.036, .146, 1), (-.056, .172), (-.092, .158), (-.118, .108, 1), (-.17, .10)]
    end = [(-.22, .6, 1), (.22, .6, 1)]
    fl = lambda col, dy, **kw: w.fill(col, sc(shift(row, 0, dy) + end), **kw)
    ln = lambda dy, wd: feather_row(w, DARK, sc(shift(row, 0, dy)[1:-1]), wd)
    ws = Skin(BROWN, fl(ORANGE, -.004), fl(DEEP, .014), fl(ORANGE, .036), fl(DEEP, .056), *ln(.057, .0055), *ln(-.005, .0040),
              *[w.fill(BROWN, sc(blob(x, y, .011, .036)), alpha=.8) for x, y in ((.070, .318), (-.018, .322), (-.086, .270))],
              *[w.line(INK, sc(p), .0055) for p in ([(.014, .302), (.022, .275), (.032, .238)], [(-.044, .262), (-.034, .240), (-.026, .222)], [(-.082, .198), (-.074, .205), (-.062, .224)])],
              w.edge(DARK, .011, alpha=.8))
    W = wing2(m, w, ws, wrist=.56, soft=.12)
    # 水晶：长在翅膀上半截的外面，两根高的往上、往外斜，三颗小的贴着翅面。根离肩膀远一点，翅膀张平了才不会扎进身子
    out = unit(np.asarray(w.at(0, .1 * S, .1)) - np.asarray(w.at(0, .1 * S, 0)))
    P = lambda x, y, z=.012: np.asarray(w.at(x * S, y * S, z))
    solids = [prism_pts(P(-.052, .062, .0), (.52, .36, .78), .196, .049, sides=6, tip=.38, roll=20, seed=3, jit=.05, bury=.02),
              prism_pts(P(.024, .044, .0), (.44, -.22, .87), .142, .035, sides=6, tip=.42, roll=50, seed=5, jit=.05, bury=.02),
              prism_pts(P(-.108, .122, .0), out + (0, .30, .40), .070, .030, sides=5, tip=.45, roll=10, seed=6, bury=.02),
              prism_pts(P(-.012, .134, .0), out + (0, -.1, .10), .050, .036, sides=5, tip=.55, roll=30, seed=7, bury=.02),
              prism_pts(P(.070, .104, .0), out + (0, -.2, .20), .044, .027, sides=5, tip=.55, roll=70, seed=8, bury=.02)]
    m.add(flat_part('gems.L', solids, ROCK, hi=ROCK_H, lo=ROCK_D, light=(-.35, -.55, .76), up=.62, down=.10, bone='wing.L', size=.09), both=True)

    # 尾羽：五根圆头厚羽毛，甩在一边
    t = Quill([(.014, -.02), (.044, .11), (.066, .26), (.062, .38), (.036, .445), (0, .462)], sym=True, thick=.050, rim=.012, thin=(1., .8), ink=(1., .9), grid=.09, tol=.003)
    m.add(t.put('tail', fan_spots((0, .245, .34), [(-54, .86), (-27, 1.0), (0, 1.06), (27, 1.0), (54, .86)], *TAIL, bend=8, twist=11),
                t.paint(BROWN, t.b.fill('#80594b', blob(0, .33, .026, .085, 10), alpha=.7), t.b.edge(DARK, .012), t.b.line(DARK, [(0, .03), (0, .23)], .007)), dense=.8))
    scl = strokes('#7c675f', [[(.09, -.07, z), (.15, -.07, z)] for z in (.065, .095, .125)], w=.0045, dir=(0, -1, 0), depth=.06)
    m.add(two_flat(bird_foot((.130, -.035, 0), size=.128, r=.024, leg_r=.031, knee=(.124, -.01, .18), toes=3, spread=34,
                             yaw=10, back=True, claw='#4a3430', claw_len=.34, skin=Skin(FOOT, scl), bone='leg.L', toe_bone='toe.L',
                             tris=200, name='foot.L')), both=True)
    tex_dense(m, {'foot*': .5, 'collar': .8})
    return small_bird_air(m, W, rest=TAIL, pitch=52, hover=.30, scale=1.3, centre=(0, 0, .46), head=.65)
