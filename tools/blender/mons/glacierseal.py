# 冰川海豹：雪海豹长大了。穿着冰甲站着：一圈胸甲、球形护肩、大护臂、六角护膝、平底靴，头上、背上、手臂上是尖冰，身后竖着一片大尾鳍
import math

import numpy as np

from kit import *
from kit.base import F32
from mons._loft67 import add, borrow, flat_ring, loft, oval, path_rings, snap
from mons._swim44 import clips

BODY, SHADE, ARM, WHITE, SPOT = '#7fccee', '#4f9fcc', '#72c3ea', '#eef9ff', '#1781b8'
INK, TEAL, PALE = '#14324a', '#2c6c94', '#a9e2f7'
ICE, ICE_HI, ICE_LO = '#addaf2', '#e9f7ff', '#5e9dca'
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
UPZ = np.array([0., 0., 1.])
FACE = [(0, .60), (.12, .62), (.20, .675), (.226, .742), (.19, .772), (.13, .772), (.082, .778),
        (.042, .796), (0, .804)]


def gem(at, dir, h, r, n=4, roll=0., flat=.85, low=0., wide=.52):
    """一颗尖冰：根细、中间鼓、上面收成长尖；at 是根（埋进身子）。low > 0 时下面也是一个尖（整颗看得见的才用，面多）"""
    at = np.asarray(at, float)
    d = unit(dir)
    u = unit(np.cross(d, (0, 1, 0) if abs(d[1]) < .9 else (1, 0, 0)))
    v = np.cross(d, u)
    P = [at] if low > 0 else []
    for i in range(n):
        a = 2 * math.pi * i / n + math.radians(roll)
        o = u * math.cos(a) + v * math.sin(a) * flat
        P += [at + d * h * low + o * r * (.86 if low > 0 else .55), at + d * h * wide + o * r]
    P.append(at + d * h)
    return np.array(P)


def ice(m, name, items, bone, both=False, col=ICE):
    for i, (at, d, h, r, *kw) in enumerate(items):
        for p in flat_part(f'{name}{i}' + ('.L' if both else ''), [gem(at, d, h, r, **(kw[0] if kw else {}))], col, hi=ICE_HI,
                           lo=ICE_LO, bone=bone, both=both, up=.55, down=.05, amt=(.95, .95), size=.036, line=1.):
            m.add(p)


def build():
    m = Mon('glacierseal', gait='biped', energy=.92, heaviness=1.25, habit='look', attack_style='swipe',
            arms_wide=True, punch=True, plant=True, tail_wag=.7, ear_soft=.3)
    m.bone('body', None, (0, 0, .24), (0, -.01, .60))
    m.bone('head', 'body', (0, -.01, .60), (0, -.03, .99))
    m.bone('leg.L', None, (.15, 0, .29), (.186, -.02, 0), both=True)
    m.bone('arm.L', 'body', (.258, .0, .62), (.382, -.05, .20), both=True)
    m.bone('tail1', 'body', (0, .12, .28), (.13, .385, .30))
    m.bone('tail2', 'tail1', (.13, .385, .30), (.368, .50, .52))
    m.bone('tail3', 'tail2', (.368, .50, .52), (.45, .58, .74))

    # ---- 身子、头、大腿 ----
    c = Clay(k=.036)
    c.bean([(.165, 0, 0, .01), (.222, .182, .166, .01), (.32, .252, .232, .002), (.43, .250, .226, .003),
            (.54, .212, .198, .012), (.64, .180, .168, .006), (.74, 0, 0, 0)], bones=['body', 'head'], name='torso')
    c.ell((0, -.036, .800), (.228, .190, .194), bone='head', k=.03, name='head')
    c.ell((0, -.084, .722), (.237, .168, .104), bone='head', k=.04, name='cheek')
    c.ell((0, -.228, .736), (.104, .072, .066), bone='head', k=.034, name='muzzle')
    c.tube([(.135, .0, .30), (.165, -.004, .22), (.180, -.006, .14)], r=[.106, .097, .084], bone='leg.L', both=True,
           k=.022, name='leg.L')

    def on(*d, at=(0, -.02, .80)):
        return tuple(float(v) for v in c.surface(at, d)[0])

    def onf(x, z):
        return tuple(float(v) for v in c.surface((x, -.02, z), (0, -1, 0))[0])
    face_ = [c.prim_id(n) for n in ('head', 'cheek', 'muzzle')]
    back = lambda x, z: tuple(float(v) for v in c.surface((x, 0, z), (0, 1, 0))[0])
    skin = Skin(BODY,
                patch(WHITE, shape='front', c=(0, 0, 0), poly=smooth_poly(FACE, sym=True), prim=face_, depth=.04),
                patch(WHITE, shape='front', c=(0, 0, 0), prim=c.prim_id('torso'), depth=.03, edge_col='#3f7ea6', edge_w=.0045,
                      poly=smooth_poly([(0, .222), (.085, .240), (.138, .305), (.160, .40), (.152, .55), (0, .56)], sym=True)),
                patch('#c5daee', shape='front', c=(0, 0, 0), prim=c.prim_id('torso'), depth=.03, poly=smooth_poly(
                    [(0, .229), (.080, .247), (.130, .305, 1), (.07, .272), (0, .264)], sym=True)),
                # 大腿和肚子之间的甲缝
                strokes(INK, [[(.230, -.10, .278), (.175, -.16, .218), (.112, -.17, .178)]], w=.0055, depth=.10),
                spots(SPOT, pts=[onf(-.058, .932) + (.0165,), onf(.058, .932) + (.0165,), on(.93, -.42, .10) + (.017,),
                                 on(.98, -.30, -.10) + (.019,), on(-.93, -.42, .10) + (.017,), on(-.98, -.30, -.10) + (.019,),
                                 back(.115, .40) + (.025,), back(-.115, .40) + (.025,), back(.165, .33) + (.017,),
                                 back(-.165, .33) + (.017,)], both=False),
                # 眉毛上方两点白
                patch(WHITE, shape='front', c=(.062, 0, .884), r=(.0185, .0125), prim=face_, depth=.40),
                patch(WHITE, shape='front', c=(-.062, 0, .884), r=(.0185, .0125), prim=face_, depth=.40),
                # 额头正中是一颗小菱形
                patch(SPOT, shape='front', c=(0, 0, 0), prim=face_, depth=.03,
                      poly=np.array([(0, .878), (.0155, .901), (0, .926), (-.0155, .901)])))
    body = m.add(c.build('body', skin, tris=800, face=False))

    # ---- 胸甲：绕身子一圈的一整块，前面白、后面蓝，下沿中间拱起来两边垂下去，压在肚子上 ----
    def plate(z, rx, ry, cy=0., k=0.):
        """k = 这一圈跟着下沿的波浪走多少"""
        w = lambda t: k * (.020 * math.cos(4 * (t + math.pi / 2)) + .016 * math.cos(t) ** 2)
        return flat_ring(z, rx, ry, cy=cy, n=20, a0=90, bump=lambda t: np.array([0, 0, w(t)]))
    rings = [plate(.476, .218, .202, .006, 1), plate(.462, .243, .228, .006, 1), plate(.472, .257, .241, .006, 1),
             plate(.515, .264, .248, .008, .6), plate(.575, .255, .242, .010, .1), plate(.632, .222, .204, .010), plate(.690, .156, .142, .004)]
    hs = Skin(BODY,
              patch(WHITE, shape='front', c=(0, 0, 0), depth=.06, poly=np.array(
                  [(-.236, .40), (.236, .40), (.232, .56), (.17, .70), (-.17, .70), (-.232, .56)])),
              spots(SPOT, pts=[(x, y, z, r) for x, y, z, r in
                               [(.125, .20, .60, .030), (.175, .165, .535, .021), (.085, .232, .525, .017)]], both=True),
              patch('#c3d8ec', shape='front', c=(0, 0, 0), depth=.06, poly=smooth_poly(
                  [(0, .606), (.10, .616), (.20, .655, 1), (.19, .72, 1), (0, .72)], sym=True)))
    add(m, borrow(loft('chest', rings, hs, crease=(1,)), body))

    # ---- 护膝：六角的厚板；靴子：平底、鞋口一道箍、鞋头两道缝 ----
    kn, ku = unit((.30, -1, .02)), np.array([0, 0, 1.])
    ks = unit(np.cross(ku, kn))
    kc = np.array([.196, -.078, .176])
    K = []
    for i in range(6):
        a = math.radians(60 * i + 30)
        o = ks * math.cos(a) * .050 + ku * math.sin(a) * .053
        K += [kc + o, kc + kn * .030 + o, kc + kn * .046 + o * .72]
    for p in flat_part('knee.L', [np.array(K)], '#8dd5f2', hi='#bdeafb', lo=SHADE, bone='leg.L', both=True, up=.62, down=.12,
                       amt=(.8, .9), size=.05, line=1.3):
        m.add(p)
    bx = .188
    boot = [flat_ring(0, .097, .130, bx, -.044, 12, 2.7, 90), flat_ring(.012, .103, .138, bx, -.044, 12, 2.7, 90),
            flat_ring(.052, .101, .133, bx, -.042, 12, 2.6, 90), flat_ring(.084, .092, .113, bx, -.024, 12, 2.4, 90),
            flat_ring(.100, .080, .084, bx - .003, -.006, 12, 2.2, 90), flat_ring(.122, .079, .080, bx - .004, -.004, 12, 2.1, 90),
            flat_ring(.124, .090, .091, bx - .004, -.004, 12, 2.1, 90), flat_ring(.152, .089, .090, bx - .005, -.004, 12, 2.1, 90),
            flat_ring(.156, .070, .070, bx - .006, -.004, 12, 2.1, 90)]
    toe = [[(bx - .101, -.068, .066), (bx - .072, -.123, .078), (bx, -.150, .080), (bx + .072, -.123, .078), (bx + .101, -.068, .066)]]
    toe += [[(bx + d, -.14, .080), (bx + d * 1.12, -.175, .050), (bx + d * 1.15, -.182, .014)] for d in (-.032, .032)]
    add(m, loft('boot.L', boot, Skin(BODY, band_layer(PALE, (0, 0, 1), [(.1225, .160)]),
                                     strokes(INK, toe, w=.0046, depth=.05, both=False, taper=False, soft=.0014)),
                cap0=True, crease=(0, 5, 7), bone='leg.L'), both=True)

    # ---- 手臂：球形护肩（下沿一道箍）+ 一截上臂 + 肘宽腕窄的护臂 + 三指一拇 ----
    sh, sn = np.array([.284, 0, .616]), unit((.42, 0, 1))
    su = unit(np.cross((0, 1, 0), sn)); sv = np.array([0, 1., 0])
    pr = lambda h, r, dx=0.: oval(sh + sn * h, su, sv, r * 1.01, r * 1.04, 12, 2., 180)
    pad = loft('pad.L', [pr(-.066, .050), pr(-.066, .092), pr(-.040, .099), pr(-.034, .096), pr(.006, .0985), pr(.045, .086), pr(.076, .052)],
               None, cap0=True, cap1=sh + sn * .092, crease=(1, 3), bone='arm.L')
    PP = snap(pad, [(.335, -.085, .655, .029), (.385, -.026, .660, .021), (.325, -.105, .600, .018), (.385, -.060, .604, .021),
                    (.350, .085, .655, .027), (.390, .040, .604, .018)])
    pad.skin = Skin(ARM, band_layer('#4f9cc8', sn, [(-.075, -.037)], origin=sh), spots(SPOT, pts=PP, both=False))
    add(m, pad, both=True)
    add(m, loft('arm.L', path_rings([(.294, 0, .58), (.330, -.004, .51), (.354, -.010, .43)], [.052, .057, .058], n=8), Skin(BODY),
                bone='arm.L', dense=.6), both=True)
    A = [(.358, .004, .492), (.363, -.004, .462), (.372, -.018, .400), (.379, -.034, .325), (.382, -.046, .262), (.382, -.050, .232)]
    R = [(.054, .068), (.079, .103), (.094, .119), (.091, .112), (.075, .092), (.064, .079)]
    cuff = path_rings(A, R, n=12)
    for i, k in ((0, 1.), (1, .8)):                                                           # 肘那一头斜着：外侧、后侧高
        cuff[i] = cuff[i] + np.outer(np.clip((cuff[i] @ np.array([.55, .55, 0]) - .18) * k, -.03, .055), UPZ)
    cuff = loft('cuff.L', cuff, None, cap0=True, cap1=True, crease=(1, 5), bone='arm.L')
    AP = snap(cuff, [(.430, -.095, .410, .017), (.410, -.140, .345, .026), (.462, -.045, .350, .027), (.440, -.105, .285, .030),
                     (.455, .020, .285, .020)])
    cuff.skin = Skin(ARM, spots(SPOT, pts=AP, both=False),
                     band_layer(TEAL, unit((.03, -.11, -1)), [(-.004, .004)], origin=(.382, -.045, .270)))
    add(m, cuff, both=True)
    add(m, loft('palm.L', path_rings([(.382, -.052, .238), (.386, -.056, .205), (.392, -.058, .180)], [(.044, .066), (.050, .076), (.036, .062)],
                                     n=8, sq=2.4), Skin(BODY), cap1=True, bone='arm.L', dense=.5), both=True)
    for i, dy in enumerate((-.052, -.002, .046)):
        y = -.058 + dy
        add(m, loft(f'fing{i}.L', path_rings([(.398, y, .222), (.418, y, .196), (.418, y - .004, .156), (.398, y - .006, .132)],
                                             [.024, .0285, .028, .020], n=6), Skin(BODY), cap1=(.390, y - .006, .124), bone='arm.L', dense=.45),
            both=True)
    add(m, loft('thumb.L', path_rings([(.358, -.092, .236), (.330, -.122, .212), (.322, -.132, .178), (.332, -.130, .156)], [.024, .027, .025, .017],
                                      n=6), Skin(BODY), cap1=(.337, -.129, .149), bone='arm.L', dense=.45), both=True)

    # ---- 尾巴：先往后走，再往左上翘；尾鳍的面绕竖轴转 40°，正、侧、背三面都看得见 ----
    tc = Clay(k=.03)
    tc.tube([(0, .06, .305), (.030, .235, .270), (.125, .385, .292), (.275, .475, .392), (.368, .500, .525)],
            r=[.140, .114, .082, .058, .038], bones=['tail1', 'tail2'], name='tail')

    def ton(x, y, z, r):
        p = np.asarray(tc.project(np.array([[x, y, z]], float), steps=8)).reshape(-1, 3)[0]
        return (float(p[0]), float(p[1]), float(p[2]), r)
    m.add(tc.build('tail', Skin(BODY, spots(SPOT, pts=[
        ton(.16, .27, .40, .028), ton(.29, .36, .44, .019), ton(.31, .42, .50, .017), ton(-.01, .34, .43, .024),
        ton(.12, .46, .40, .021), ton(-.06, .29, .38, .017)], both=False)), tris=210, face=False, sym=False))
    # 尾鳍：上下两叶，每叶三片磨过棱的薄冰，像原画那样一片一片亮暗分明
    H, FN = np.array([.692, .722, 0]), unit((.722, -.692, .02))
    lobe = [[(-.014, -.03), (-.040, .055), (-.034, .110), (-.012, .180), (.052, .335), (.026, .170), (.008, .02)],
            [(-.002, -.03), (.024, .165), (.050, .322), (.090, .235), (.046, .110), (.012, .01)],
            [(.004, -.03), (.044, .110), (.087, .222), (.098, .140), (.062, .045)]]
    for nm, d, s, size in (('fluke.a', H * .50 + (0, 0, .87), -1, 1.20), ('fluke.b', H * .62 - (0, 0, .78), 1, 1.06)):
        d = unit(d); d = unit(d - FN * float(d @ FN)); e = np.cross(d, FN) * s
        o = np.array([.368, .500, .528])
        solids = []
        for k, q in enumerate(lobe):
            q = np.array(q, float) * size * (1.28, 1.)
            mid = q[1:-1].mean(0) * .80
            solids.append(np.array([o + e * a + d * b_ for a, b_ in q] +
                                   [o + e * mid[0] + d * mid[1] + FN * t * (.020 - .003 * k) for t in (-1, 1)]))
        for p in flat_part(nm, solids, '#b4e1f5', hi='#eefaff', lo='#6fb4d9', bone='tail3', up=.42, down=.10, amt=(.9, .9), size=.05):
            m.add(p)

    # ---- 尖冰：头顶正中一大颗（下尖搭在额头上），两边小的，耳朵外侧一上一下 ----
    ice(m, 'crown', [((0, -.186, .945), (0, .22, 1), .182, .061, dict(n=6, roll=30, low=.28, wide=.55))], 'head')
    ice(m, 'side', [((.086, -.116, .958), (.12, .10, 1), .105, .029, dict(roll=45)), ((.202, -.028, .985), (.74, -.12, .62), .120, .044, dict(wide=.5)),
                    ((.206, -.036, .880), (1, -.16, .08), .108, .033, dict(wide=.5))], 'head', both=True)
    # 背脊三颗，越往下越小
    ice(m, 'nape', [((0, .180, .650), (0, .76, .65), .235, .084, dict(n=6, flat=1., wide=.55))], 'body')
    ice(m, 'spine', [((0, .205, .535), (0, .92, .40), .165, .060, dict(flat=1., wide=.55, roll=45)),
                     ((0, .185, .430), (0, .95, .30), .130, .048, dict(flat=1., wide=.55, roll=45))], 'body')
    # 护臂外侧两片尖冰，贴着小臂朝上长
    ice(m, 'blade', [((.440, .026, .335), (.30, .14, 1), .225, .048, dict(wide=.45, flat=.6)),
                     ((.448, .016, .262), (.40, .14, 1), .155, .040, dict(wide=.45, flat=.6))], 'arm.L', both=True)

    # ---- 脸：眉毛粗、往鼻子压下去，压着眼皮 ----
    face(m, body, style='bead', at=(0, -.3, .822), size=(.100, .102), gap=.096,
         iris='#3f8fb8', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=WHITE)
    eyes_paint(m, iris='#3585ad', pupil='#0d2233', rim=INK, iris_r=.70, look=(-.06, -.10), cut=.60, slope=.52, line=.16)
    # 眉毛是贴在额头上的两小条实的：不用贴片（贴片的透明角会把眼睛盖住）
    bp = [np.asarray(c.surface((x, -.02, z), (0, -1, 0))[0], float) + (0, -.0045, 0)
          for x, z in [(.030, .824), (.064, .850), (.104, .872), (.148, .888)]]
    m.add(bent_horn(Mon('tmp'), [tuple(q) for q in bp], [.0075, .0110, .0095, .0028], Skin(INK), bone='head', segs=5, samples=6,
                    name='brow.L', both=False), both=True)

    m.add(face_draw(body, (0, -.3, .72), [
        ('fill', [(.030, -.006), (.066, -.010), (.049, -.048)], '#ffffff'),
        ('line', [(.030, -.006), (.049, -.047), (.066, -.010)], .0056, INK),
        ('line', [(-.082, .010), (-.058, -.009), (-.028, -.005), (0, .008), (.030, -.006), (.058, -.010), (.084, .006)],
         .0078, INK)], n=8))
    nc = Clay(k=.012)
    ny = float(c.surface((0, -.1, .768), (0, -1, 0))[0][1])
    nc.ell((0, ny - .001, .770), (.037, .017, .0205), bone='head', name='nose')
    nc.ell((0, ny - .002, .757), (.021, .015, .017), bone='head', name='tipn')
    ns = m.add(one_island(nc.build('nose', Skin('#175070', patch('#6fb8da', shape='front', c=(-.006, 0, .7795), r=(.0165, .0060),
                                                                  depth=None)), tris=56, voxel=.007, face=False), ang=60))
    ns.bone, ns.w = 'head', None
    for k, (z0, z1) in enumerate([(.738, .756), (.706, .690)]):
        root = np.asarray(c.surface((.15, 0, z0), (0, -1, 0))[0], float) + (0, .007, 0)   # 根埋进腮帮子
        m.add(bent_horn(Mon('tmp'), [tuple(root), (.216, float(root[1]) + .016, (z0 + z1) / 2 + .004),
                                     (.288, float(root[1]) + .055, z1)],
                        [.0042, .0034, .001], Skin(INK), bone='head', segs=3, samples=4, name=f'whisk{k}.L',
                        both=False), both=True)
    for p in m.parts:
        if p.name.startswith(('whisk', 'brow')):
            p.line = 0.

    ear = Puff([(-.056, -.04), (.056, -.04), (.072, .030), (.054, .080), (0, .100), (-.054, .080), (-.072, .030)],
               at=(.160, -.021, .930), dir=(.55, 0, .84), face=(.35, -1, 0), thick=.07, rim=.018, cup=-.5)
    m.add(ear.part('ear.L', Skin(BODY, ear.fill(TEAL, [(-.040, -.01), (.040, -.01), (.045, .040), (.025, .067),
                                                       (-.018, .069), (-.045, .040)], sides='front'),
                                 ear.fill('#4f9cc4', [(-.025, -.01), (.027, -.01), (.025, .027), (.004, .046),
                                                      (-.023, .031)], sides='front')),
                   bone='head', tris=96), both=True)
    tex_dense(m, {'whisk*': .35, 'ear*': .6, 'tail': .6, 'arm*': .5, 'hand*': .45,  'pad*': .7,
                  'cuff*': .8, 'chest': .75, 'cuff*': .85, 'pad*': .85, 'boot*': .85})

    def swim(p, u):
        t = 2 * math.pi * u
        pitch = 64 + 3 * math.sin(t)
        p.lean(pitch, (0, 0, .44), move=(0, 0, .12 + .02 * math.sin(t - .6)))
        p('head', (X, -pitch * .80 + 3 * math.sin(t - .8)))
        for s, k in ((1, 'L'), (-1, 'R')):
            ph = t + (0 if s > 0 else math.pi)
            p('arm.' + k, (X, -30 - 46 * math.sin(ph)), (Y, -s * (16 + 20 * math.cos(ph))))
            p('leg.' + k, (X, 24 + 16 * math.sin(t * 2 + s * 1.5)))
        # 身子放平以后尾巴拖在后面：先把站着时翘起、歪向一边的弯拉直，再上下拍
        p('tail1', (X, -85 + 13 * math.sin(t * 2 - .6)), (Z, 22))
        p('tail2', (X, -30 + 18 * math.sin(t * 2 - 1.6)))
        p('tail3', (X, -8 + 20 * math.sin(t * 2 - 2.6)))

    # 挨打往后仰：尾鳍尖会扎进地里，这一段尾巴跟着往上翘
    def fix(cw):
        if cw.name != 'hit':
            return
        cw._data.pop('tail1', None)
        for i in range(1, cw.span + 2):
            u = (i - 1) / cw.span
            cw.set(i, 'tail1', rot=[(X, math.radians(26 * min(1., math.sin(math.pi * u) * 2.2)))])
    return clips(m, {'swim': (40, True, 8, swim, None)}, fix=fix)
