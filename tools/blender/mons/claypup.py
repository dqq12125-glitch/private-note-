# 陶土犬：小陶土色的狗崽，大脑袋、两片深褐色的宽耷拉耳贴着脸垂下来，头顶一撮三个尖的翘毛，眼睛周围和嘴筒是米色的、
# 中间一道褐色鼻梁，胸口米色的毛，背上和脑门几个深色泥点，外沿一圈米色长毛的卷尾巴，四只深色的小蹄子
import numpy as np
from kit import *
from kit.base import rgb, smoothstep
from mons._mon35 import eye_art, own_eyes
from mons._mon35b import lean, hoof_band, nrm_out, tail_tube
from mons._mon68 import belly_down, blob, tube_part, warm_under
from mons._mon68b import lens_flap, shut_eyes, tuck_rim
from kit.motion import add_turn

CLAY, CLAY_D, EAR, EAR_D, CREAM, TAN = '#9c7a70', '#7f625c', '#684f49', '#523d39', '#f1e4de', '#d8bcab'
SPOT, HOOF, INK = '#755449', '#5c423b', '#2c1b14'
HC = (0, -.246, .744)
# 尾巴卷在一个斜着的竖直面里（往后、偏右）：(沿这个面走多远, 高)
KX, KY, Y0 = -.80, .60, .305
_S = [(0, .452), (.105, .474), (.172, .540), (.182, .632), (.122, .702), (.040, .696), (.004, .634), (.036, .578)]
on = lambda u, z: np.array([KX * u, Y0 + KY * u, z])
TAIL = [tuple(on(u, z)) for u, z in _S]
TU = np.array([KX, KY, 0.])                              # 这个面里往后的方向
TC = (.095, .612)                                        # 卷的中心


def build():
    m = Mon('claypup', gait='quad', energy=1.1, plant=True, ear_soft=.7, tail_wag=1.1, habit='tail_wag')
    quad_rig(m, hip=(0, .20, .40), chest=(0, -.12, .43), neck=(0, -.18, .56), top=(0, -.23, .95),
             legs=(.128, -.145, .27, .33), tail=[TAIL[0], TAIL[2], TAIL[4], TAIL[6]])
    c = Clay(k=.042)
    c.tube([(0, .258, .395), (0, .06, .382), (0, -.10, .398)], r=[.182, .188, .198], ry=[.158, .158, .172],
           bones=['body', 'spine2'], name='torso')
    c.ell((0, -.172, .392), (.200, .156, .186), bone='spine2', name='chest')
    c.ell((.108, .245, .350), (.100, .124, .146), bone='leg.bl', both=True, k=.04, name='hip.L')
    c.tube([(0, -.155, .46), (0, -.225, .63)], r=[.146, .124], bones=['spine2', 'neck'], name='neck')
    paw = (.065, .080, .046)
    pf = leg(c, (.112, -.155, .35), (.140, -.155, 0), r=(.084, .056), paw=paw, bone='leg.fl')
    pb = leg(c, (.110, .268, .33), (.146, .355, 0), r=(.098, .055), paw=paw, bone='leg.bl', knee=(.144, .358, .160))
    parts = lambda *n: [c.prim_id(x) for x in n]
    trunk = parts('torso', 'chest', 'neck')
    paws = parts('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')
    legs_ = parts('leg.fl', 'leg.fr', 'leg.bl', 'leg.br')
    # 胸口的毛：两边和下沿一共七个尖
    bib = smooth_poly([(0, .200, 1), (.032, .262), (.066, .228, 1), (.090, .302), (.130, .290, 1), (.114, .352), (.144, .372, 1),
                       (.122, .430), (.118, .500), (.104, .600), (0, .625)], sym=True)
    spots = on_skin(c, [(-.075, .180, .54), (-.120, .245, .50), (-.140, .165, .47), (-.055, .085, .55), (-.125, .080, .49), (-.060, .280, .52),
                        (.075, .160, .54), (.125, .235, .49), (.120, .110, .49), (.050, .055, .55), (.045, .260, .53)], steps=8)
    rad = [.040, .028, .032, .034, .028, .024, .038, .030, .032, .030, .024]
    slit = [[(p[0], p[1] - .08, .054), (p[0], p[1] - .066, .004)] for p in (pf, pb)]
    skin = Skin(CLAY,
                gradient(CLAY_D, axis=(0, 0, -1), lo=-.17, hi=-.09),
                belly_down(TAN, trunk, .34, nz=-.60),
                patch(CREAM, shape='front', c=(0, -.20, 0), poly=bib, prim=trunk, depth=.14, back_cut=.0),
                blob(SPOT, [(*p, r) for p, r in zip(spots, rad)]),
                hoof_band(HOOF, .068, paws + legs_),
                strokes(INK, slit, w=.0075, depth=.10),
                warm_under(CREAM, '#efd3be', hi=.25))
    body = m.add(c.build('body', skin, tris=1300, face=False))

    h = Clay(k=.04)
    h.ell(HC, (.226, .212, .208), bone='head', name='skull')
    h.ell((.118, -.215, .818), (.074, .096, .062), bone='head', both=True, k=.06, name='temple.L')       # 头顶两角撑宽，耳朵根底下不留空
    h.ell((0, -.185, .765), (.190, .170, .172), bone='head', k=.07, name='occiput')                     # 后脑勺是圆的
    h.ell((.094, -.318, .648), (.132, .134, .112), bone='head', both=True, k=.05, name='cheek.L')
    h.ell((0, -.340, .605), (.150, .142, .086), bone='head', name='jaw')
    h.ell((0, -.430, .628), (.112, .100, .086), bone='head', k=.045, name='muzzle')             # 嘴筒短一截、圆一点
    h.ell((0, -.522, .668), (.036, .019, .0215), bone='head', k=.007, name='nose')             # 鼻头真的鼓出来，侧面也看得见
    # 眼睛外面一圈米色，鼻梁和脑门是褐色的
    mask = smooth_poly([(0, .440), (.108, .465), (.205, .530), (.246, .610), (.226, .680), (.204, .752), (.186, .826), (.138, .868),
                        (.090, .852), (.064, .790), (.046, .708), (0, .676)], sym=True)
    brow = on_skin(h, [(-.030, -.42, .905), (.045, -.42, .885), (.006, -.43, .850), (-.050, -.42, .860), (.062, -.42, .925), (.030, -.44, .832)], steps=8)
    hk = Skin(CLAY,
              patch(CREAM, shape='front', c=(0, 0, 0), poly=mask, depth=.60, back_cut=.05),
              blob(CREAM, [(.190, -.345, .655, .118), (-.190, -.345, .655, .118)]),          # 腮帮子侧面收成一道弧
              blob(SPOT, [(*p, r) for p, r in zip(brow, [.022, .019, .016, .013, .014, .011])]),
              prim_color([h.prim_id('nose')], '#614438'),
              warm_under(CREAM, '#efd3be', hi=.25))
    head = m.add(h.build('head', hk, tris=940, face=False))
    m.parts.remove(head); m.parts.insert(0, head)

    EY, GAP = (0, -.43, .748), .115
    face(m, head, style='bead', at=EY, size=(.094, .106), gap=GAP, iris='#7a5142', pupil=INK, rim=INK,
         mouth=None, cheek=None, brow=None, nose=None, skin_col=CREAM)
    # 深褐色的大眼珠，眼白只在外侧露一弯
    own_eyes(m, head, EY, GAP, (.128, .148), offset=.0050, draw=lambda cv, sd: eye_art(
        cv, sd, .044, .054, ink=INK, iris='#5d3b30', ir=(.0365, .0490), pupil='#241410', pr=(.025, .035), look=(-.005, -.001),
        low='#8f6656', rim=.0075, hl=((-.28, .40, .33, .28), (.42, -.40, .14, .12))))
    tuck_rim(m)
    shut_eyes(m, head, EY, GAP, (.062, .073), ink=INK, skin_col=CREAM)
    m.add(face_draw(head, (0, -.54, .627), [
        ('fill', [(-.040, .052), (-.019, .063), (.019, .063), (.040, .052), (.021, .027), (0, .018), (-.021, .027)], '#614438'),
        ('line', [(-.040, .052), (-.019, .064), (.019, .064), (.040, .052), (.020, .026), (0, .018), (-.020, .026), (-.040, .052)], .0050, INK),
        ('oval', (-.011, .052, .012, .0046), '#9a776a'),
        ('line', [(0, .017), (0, -.012)], .0060, INK),
        ('line', [(-.106, .024), (-.086, -.006), (-.044, -.027), (-.018, -.024), (0, -.011), (.018, -.024), (.044, -.027), (.086, -.006), (.106, .024)],
         .0082, INK, .3)],
        n=9, offset=.0035))

    # 头顶的一撮毛：底子宽宽的贴着头，一个大尖往上往后、左右各一个小尖，还有一小撮往前打个弯落到额头上
    t = Clay(k=.008)
    t.ell((0, -0.258, .938), (.088, .080, .034), bone='head', name='tuft0')
    lock(t, [(.020, -0.262, .945), (.012, -0.240, .990), (-.026, -0.205, 1.034)], .056, bone='head', tip=.004, k=.010, name='tuft1')
    lock(t, [(-.034, -0.268, .940), (-.066, -0.258, .976), (-.098, -0.235, .996)], .044, bone='head', tip=.004, k=.008, name='tuft2')
    lock(t, [(.040, -0.255, .940), (.066, -0.240, .984), (.082, -0.210, 1.012)], .042, bone='head', tip=.004, k=.008, name='tuft3')
    lock(t, [(.006, -0.285, .950), (.048, -0.330, .950), (.044, -0.378, .922), (.012, -0.398, .900)], .033, bone='head', tip=.004, k=.008, name='tuft4')
    m.add(t.build('tuft', Skin(CLAY), tris=260, voxel=.0075, face=False, sym=False))

    # 耷拉耳：从头顶立起来一点、往外折下来的三角片，尖往外撇
    ear = [(.082, -.180, .895), (.160, -.172, .936), (.240, -.162, .900), (.284, -.152, .826), (.308, -.146, .736), (.346, -.142, .652)]
    m.bone('ear.L', 'head', ear[1], ear[4], both=True)
    m.add(lens_flap('ear.L', ear, [.048, .072, .096, .102, .076, .022], [.022, .027, .025, .021, .018, .012],
                    [(0, -.30, 1), (.20, -.62, .76), (.42, -.84, .34), (.46, -.88, .08), (.42, -.90, .04), (.40, -.91, .04)],
                    Skin(EAR, patch(EAR_D, shape='front', c=(.278, -.160, .800), dir=(.45, -.89, 0), poly=smooth_poly(
                        [(-.075, .085), (.000, .095), (.050, .045), (.085, -.050), (.105, -.125), (.045, -.075), (.005, .000), (-.040, .050)]), depth=.6, back_cut=-1.)),
                    'ear.L', seg=11, n=11, power=1., tip=.22), both=True)

    # 卷尾巴：里圈是陶土色，外沿一圈米色长毛，几个大毛尖翘出来
    C = np.array(on(*TC))
    ct = rgb(CREAM)
    Z = np.array([-2.75, -1.95, -1.30, -.62, .02, .62, 1.30, 1.85, 2.45])       # 毛簇的分界角度（卷面里）
    L = np.array([.018, .036, .012, .040, .010, .034, .014, .032, .020])

    def plume(ctx, cur):
        P = ctx.pos
        du, dz = (P - C) @ TU, P[:, 2] - C[2]
        d = np.hypot(du, dz)
        a = np.arctan2(dz, du)
        lim = .090 + np.interp(a, Z, L, period=2 * np.pi)
        k = smoothstep(-.003, .003, d - lim)
        # 从后面看卷尾巴：朝后的那条脊是褐色的，米色毛分在两侧，不是一根白柱子
        sd = np.abs((P - C) @ np.array([KY, -KX, 0.]))
        k *= 1 - (1 - smoothstep(.026, .034, sd + .010 * np.abs(np.mod(P[:, 2] * 22., 1.) - .5))) * smoothstep(-1.0, -.6, a) * (1 - smoothstep(1.35, 1.75, a))
        # 根部那一段：下半边是毛，上半边还是身子的颜色
        root = smoothstep(-1.02, -.98, a + .30 * np.abs(np.mod(d * 26., 1.) - .5) * 2)
        return cur + (ct - cur) * (k * root)[:, None]
    nrm_out(tail_tube(m, body, TAIL, [.054, .060, .064, .062, .057, .047, .036, .022], ['tail1', 'tail2', 'tail3'],
                      Skin(CLAY, plume), segs=10, samples=24, dense=.75))
    # 毛尖：贴着外沿往后甩（尖朝根的方向），两面都看得到
    for i, (a, q, r, bone) in enumerate([(-.96, .066, .042, 'tail1'), (-.42, .080, .044, 'tail2'), (.25, .080, .044, 'tail2'),
                                         (.95, .070, .040, 'tail2'), (1.80, .062, .036, 'tail3')]):
        e = np.array([math.cos(a), math.sin(a)]); s = np.array([math.sin(a), -math.cos(a)])
        R0 = .118 if a > -.6 else .112
        p = [np.array(TC) + e * R0 + s * -.030, np.array(TC) + e * (R0 + q * .55) + s * .002, np.array(TC) + e * (R0 + q) + s * .038]
        off = np.array([KY, -KX, 0.]) * (.020, -.024, .022, -.020, .010)[i]                    # 左右错开一点，从后面看是蓬松的毛，不是一摞
        q = tube_part(f'plume{i}', [tuple(on(*x) + off * k) for x, k in zip(p, (.4, 1., 1.5))], [r * .78, r * .56, .004], Skin(CLAY if i in (1, 3) else CREAM), bone, seg=7, n=5, flat=.9)
        q.line = np.interp(q.uv[:, 0], [0, .55, 1], [0., .25, .7])                               # 根上不描边，后面看不到一道道黑折线
        m.add(q)
    clip_tweak(m, lean)                                        # 省动作通道，发布大小压在限内

    def look_at_me(cw):                                        # 待着的时候头朝看它的人偏一点，两只耳朵两只眼都看得见
        deg = {'idle': -10., 'happy': -8.}.get(cw.name)
        if deg:
            for f in range(1, int(cw.span) + 2):
                add_turn(cw, 'head', f, (0, 0, 1), deg)
    clip_tweak(m, look_at_me)
    tex_dense(m, {'head': 1.15, 'body': .95})
    return m
