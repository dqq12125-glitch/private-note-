# 勇爪狮：半大的猫，腿细背短；眼角往上挑、嘴角露一颗尖牙，脖子上一条打了结的红领巾，长尾巴弯成 S 形；额头一撮红、背上两道红纹
import math

import numpy as np
from kit import *
from mons._mon35 import barrel, own_eyes
from mons._mon35b import bent_leg, lean, tail_tube
from mons._mon68 import belly_down, warm_under
from mons._mon68b import cat_ear, cloth_ring, shut_eyes, tuck_rim

GOLD, GOLD_D, CREAM, RED, INK = '#f19d2f', '#d87c2a', '#feeec6', '#ad2f29', '#48180f'
BIB, BIB_D, BIB_L = '#bb362e', '#7f211f', '#d4584a'
PINK, PINK_D, NOSE = '#e8877a', '#b9605a', '#bf4a46'
# S 形长尾巴：从屁股顶上往后出去，往上拐两道弯，尖往外勾
TAIL = [(0, .235, .405), (-.125, .350, .388), (-.202, .418, .428), (-.236, .425, .512), (-.222, .388, .608), (-.182, .362, .700),
        (-.182, .388, .784), (-.232, .452, .826)]
HC = (0, -.235, .738)


def neck_w(z):
    t = float(smoothstep(.42, .60, np.float64(z)))
    return {'neck': t, 'spine2': 1 - t}


def build():
    m = Mon('bravepaw', gait='quad', energy=1.1, plant=True, ear_soft=.55, tail_wag=1.0, habit='tail_wag')
    quad_rig(m, hip=(0, .18, .37), chest=(0, -.13, .42), neck=(0, -.19, .54), top=(0, -.24, .92),
             legs=(.114, -.170, .250, .34), tail=[TAIL[0], TAIL[2], TAIL[5], TAIL[7]])
    c = Clay(k=.040)
    c.tube([(0, .215, .360), (0, .05, .370), (0, -.12, .394)], r=[.146, .152, .166], ry=[.128, .140, .160],
           bones=['body', 'spine2'], name='torso')
    c.ell((0, -.186, .364), (.170, .142, .162), bone='spine2', name='chest')
    c.ell((.090, .215, .335), (.086, .110, .126), bone='leg.bl', both=True, k=.04, name='hip.L')
    c.tube([(0, -.150, .455), (0, -.200, .590)], r=[.150, .130], bones=['spine2', 'neck'], name='neck')
    paw = (.066, .084, .048)
    pf = leg(c, (.096, -.165, .33), (.128, -.188, 0), r=(.087, .0615), paw=paw, bone='leg.fl', knee=(.112, -.166, .17))
    # 后腿：大腿、膝盖往前、飞节往后，下面一截细
    pb = bent_leg(c, [(.096, .226, .33), (.126, .232, .220), (.144, .314, .138), (.148, .306, .048)], (.107, .092, .0630, .0595), paw,
                  'leg.bl', 'leg.bl', k=.03, crease=.15, paw_k=.025, paw_at=(0, -.028))
    parts = lambda *n: [c.prim_id(x) for x in n]
    trunk = parts('torso', 'chest', 'neck')
    # 胸口的奶油色：两边各有一处毛尖的小豁口
    bib = smooth_poly([(0, .222), (.045, .236), (.076, .286), (.100, .322, 1), (.086, .344), (.112, .386, 1), (.100, .420), (.112, .50),
                       (.108, .57), (0, .60)], sym=True)
    band = lambda y0, L: [(y0 + .002, -L), (y0 - .034, -L * .50), (y0 - .047, 0), (y0 - .034, L * .50), (y0 + .002, L),
                          (y0 + .038, L * .48), (y0 + .047, 0), (y0 + .038, -L * .48)]
    skin = Skin(GOLD,
                gradient(GOLD_D, axis=(0, 0, -1), lo=-.07, hi=-.0),
                patch(CREAM, shape='front', c=(0, -.20, 0), poly=bib, prim=trunk, depth=.11, back_cut=.25),
                belly_down(CREAM, trunk, .29, nz=-.62),
                barrel(RED, [band(.055, .200), band(.180, .185)], .365, .140, prim=parts('torso', 'hip.L', 'hip.R')),
                strokes(INK, paw_toes(pf, paw) + paw_toes(pb, paw), w=.0055),
                warm_under(CREAM, '#f6d596', hi=.15))
    body = m.add(c.build('body', skin, tris=1240, face=False))

    # 头：扁一点、下巴收尖，两边腮帮子各翘两撮短毛（毛是橙的，奶油色到毛根就停）
    h = Clay(k=.034)
    h.ell(HC, (.220, .200, .182), bone='head', name='skull')
    h.ell((.142, -.215, .806), (.064, .076, .066), bone='head', both=True, k=.045, name='temple.L')   # 头顶两角撑宽，耳朵稳稳坐在上面
    h.ell((.094, -.285, .676), (.108, .108, .080), bone='head', both=True, k=.045, name='cheek.L')
    h.ell((0, -.312, .650), (.142, .116, .088), bone='head', name='jaw')
    h.ell((0, -.410, .662), (.092, .066, .056), bone='head', k=.03, name='muzzle')
    lock(h, [(.150, -.255, .700), (.205, -.256, .682), (.256, -.246, .668)], .052, bone='head', both=True, tip=.007, name='tuftA.L')
    lock(h, [(.135, -.255, .660), (.182, -.256, .636), (.234, -.246, .620)], .046, bone='head', both=True, tip=.007, name='tuftB.L')
    h.ell((0, -.466, .679), (.031, .016, .016), bone='head', k=.006, name='nose')             # 小鼻头真的鼓出来，侧面也看得见
    mask = smooth_poly([(0, .545), (.090, .560), (.150, .592), (.184, .640), (.190, .676), (.166, .697), (.110, .698),
                        (.055, .692), (0, .694)], sym=True)
    hk = Skin(GOLD,
              patch(CREAM, shape='front', c=(0, 0, 0), poly=mask, depth=.60, back_cut=.05),
              patch(RED, shape='front', c=HC, dir=(0, -.62, .78), depth=.40, back_cut=.2,
                    poly=smooth_poly([(-.060, .105, 1), (0, .122), (.060, .105, 1), (.040, .020), (.004, -.056, 1), (-.034, .016)])),
              prim_color([h.prim_id('nose')], NOSE),
              warm_under(CREAM, '#f6d596', hi=.15))
    head = m.add(h.build('head', hk, tris=860, face=False))
    m.parts.remove(head); m.parts.insert(0, head)

    EY, GAP = (0, -.41, .738), .103
    face(m, head, style='bead', at=EY, size=(.094, .090), gap=GAP, iris='#702c14', pupil=INK, rim=INK,
         mouth=None, cheek=None, brow=None, nose=None, skin_col=GOLD)
    # 眼睛照原画自己描：上眼皮从外眼角高高地斜下来压到内眼角，眉头各一小撇
    OUT = [(.047, .040), (.020, .044), (-.016, .031), (-.036, .006), (-.047, -.026), (-.032, -.039), (.000, -.045), (.032, -.029), (.049, .006)]
    BROW = [(-.038, .060), (-.049, .046), (-.054, .026)]

    def brow(cv, sd):
        cv.stroke_curve(BROW, INK, w0=.0092, taper=.35)

    def eye(cv, sd):
        e = cv.sd_curved_poly(OUT)
        cv.fill(e, '#ffffff'); cv.push_clip(e)
        cv.fill(cv.sd_ellipse(-.004, -.002, .030, .041), '#6a3220')
        cv.fill(cv.sd_ellipse(-.004, -.022, .021, .017), '#a5613f', soft=.004)
        cv.fill(cv.sd_ellipse(-.004, .008, .021, .027), '#2a0f0a')
        cv.stroke(cv.sd_ellipse(-.004, -.002, .030, .041), INK, width=.0036)
        cv.fill(cv.sd_ellipse(-.004 - sd * .010, .013, .0105, .0110), '#ffffff')
        cv.pop_clip()
        cv.stroke(e, INK, width=.0056)
        cv.stroke_curve([(.061, .051), (.047, .044), (.020, .046), (-.016, .033), (-.037, .007), (-.048, -.026)], INK, w0=.0135, taper=.45)
        brow(cv, sd)
    own_eyes(m, head, EY, GAP, (.152, .168), up=.010, draw=eye)
    tuck_rim(m)
    shut_eyes(m, head, EY, GAP, (.080, .077), up=.004, ink=INK, skin_col=GOLD, extra=brow, w=.0125)
    m.add(face_draw(head, (0, -.48, .640), [
        ('fill', [(-.036, .048), (-.014, .056), (.014, .056), (.036, .048), (.022, .028), (0, .022), (-.022, .028)], NOSE),
        ('oval', (-.010, .048, .012, .0045), '#d9807a'),
        ('line', [(-.036, .048), (-.014, .057), (.014, .057), (.036, .048), (.022, .027), (0, .021), (-.022, .027), (-.036, .048)], .0052, INK),
        ('fill', [(-.080, -.008), (-.048, -.015), (-.062, -.038)], '#fff8ee'),
        ('line', [(-.080, -.008), (-.063, -.040), (-.047, -.015)], .0055, '#a3242a'),
        ('line', [(-.092, .010), (-.080, -.004), (-.050, -.016), (-.022, -.012), (0, .000), (.022, -.014), (.050, -.016), (.080, -.004), (.090, .012)],
         .0088, INK, .3)],
        n=9, offset=.0035))

    cat_ear(m, 'ear.L', (.130, -.205, .768), (.18, .03, .98), (.58, -.80, .05), .232, .092, .092, cup=.020, foot=(.010, .35),
            prof=((0, .74), (.28, .94), (.52, .98), (.68, .80), (.83, .48), (.94, .21), (1., .085)),
            skin_col=GOLD, pink=PINK, pink_d=PINK_D, lean=.018,
            poly=[(.02, .88, 1), (.38, .70), (.60, .54), (.58, .42), (.40, .32, 1), (.14, .42), (-.04, .46, 1), (-.02, .50), (-.58, .52, 1), (-.36, .68)])

    # 红领巾：一整块软布绕脖子一圈，后面高、前面兜下来落到结上，几道斜褶子
    ang = lambda a: abs((a + math.pi) % (2 * math.pi) - math.pi)
    TD, BD = ([0, 40, 90, 140, 180], [.548, .574, .606, .624, .628]), ([0, 14, 40, 70, 110, 180], [.462, .470, .498, .526, .546, .552])
    top = lambda a: float(np.interp(math.degrees(ang(a)), *TD))
    bot = lambda a: float(np.interp(math.degrees(ang(a)), *BD))
    rad = lambda a, s: (.158 + .026 * s, .148 + .018 * s)
    fold = lambda a, s: .0075 * math.cos(2 * math.pi * (s * 1.15 + .34 * ang(a)))
    at = lambda a, s: (rad(a, s)[0] * math.sin(a), -.178 - rad(a, s)[1] * math.cos(a), top(a) + (bot(a) - top(a)) * s)
    cr = [[at(sg * .28, .30), at(sg * .62, .40), at(sg * 1.05, .36)] for sg in (1, -1)] + [[at(sg * .26, .72), at(sg * .50, .74), at(sg * .80, .66)] for sg in (1, -1)]
    bk = [[at(math.pi - .9, .35), at(math.pi - .2, .48), at(math.pi + .7, .42)], [at(math.pi - .5, .74), at(math.pi + .3, .72), at(math.pi + 1., .66)]]

    def under(ctx, cur):                                       # 下沿一圈深红
        a = np.arctan2(ctx.pos[:, 0], -(ctx.pos[:, 1] + .178))
        d = np.degrees(np.abs(a)); t, b = np.interp(d, *TD), np.interp(d, *BD)
        s = (t - ctx.pos[:, 2]) / (t - b)
        k = smoothstep(.80, .92, s)
        return cur + (rgb(BIB_D) - cur) * k[:, None] * .75
    m.add(cloth_ring('scarf', (0, -.178), top, bot, rad, Skin(BIB, under, strokes(BIB_D, cr, w=.0050, both=False, depth=.05),
                                                              strokes(BIB_D, bk, w=.0050, dir=(0, 1, 0), both=False, depth=.05)),
                     neck_w, nA=26, rows=6, thick=.022, fold=fold))
    kw = neck_w(.49)
    kc = Clay(k=.012)
    kc.ell((0, -.350, .492), (.034, .030, .042), bone='neck', name='knot')
    knot = kc.build('knot', Skin(BIB, gradient(BIB_D, axis=(0, 0, -1), lo=-.475, hi=-.460)), tris=80, face=False, voxel=.007)
    knot.w = {b: np.full(len(knot.v), w) for b, w in kw.items()}
    m.add(knot)
    for i, (sx, L) in enumerate(((1, .92), (-1, .98))):
        f = Puff([(-.018, -.010), (.022, -.008), (.050, .045), (.054, .095), (.030, .160, 1), (-.008, .112), (-.034, .058)],
                 at=(sx * .014, -.352, .480), dir=(sx * .55, .16, -.82), face=(sx * .22, -1, .10), thick=.030, rim=.008, size=L)
        p = f.part(f'tie{i}', Skin(BIB, f.edge(BIB_D, .005), f.line(BIB_D, [(0, .005), (.014, .060), (.026, .118)], .005)),
                   bone='neck', tris=80)
        p.w = {b: np.full(len(p.v), w) for b, w in kw.items()}
        m.add(p)

    tail_tube(m, body, TAIL, [.050, .046, .044, .044, .045, .046, .046, .039], ['tail1', 'tail2', 'tail3'],
              Skin(GOLD), segs=9, samples=26, dense=.6, cap=.95)
    clip_tweak(m, lean)                                        # 省动作通道，发布大小压在限内
    tex_dense(m, {'head': 1.15, 'body': .95})
    return m
