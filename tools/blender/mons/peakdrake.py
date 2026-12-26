# 山峰翼龙：蓝紫色的小龙，四条壮腿像小马，浅蓝的脸和胸腹，两只银角、颈后和尾巴上一排银刺，
# 天蓝色翼膜的小翅膀。两翅后面到尾根之间的背是平的，给人坐
import math
import numpy as np
from kit import *
from kit.base import swap
from mons.crowlet import aim, deg, mir
from mons._drake30 import *
from mons._drake30 import _child, clips
from mons._mon30 import split_dense

TAIL = [(0, .22, .36, .115), (.01, .38, .31, .089), (.06, .53, .285, .067), (.13, .65, .295, .049),
        (.19, .71, .36, .034), (.215, .72, .45, .021), (.21, .70, .53, .006)]
UNDER = [(0, (0, 0, -1)), (.45, (0, .2, -1)), (.75, (0, .7, -.7)), (1, (0, 1, -.2))]
FLAT = aim(MEM0, OUT0, (.54, .84, 0), (0, 0, -1))
FOLD = aim(MEM0, OUT0, (.1455, -.1275, -.97), (1, 0, .15))


def wings(m):
    wrist = (.150, .425)
    tips = [(.650, .400), (.500, .175), (.330, .055), (.200, .035)]
    out = [(-.045, -.05), (-.02, .12), (.025, .25), (.060, .37), (.105, .455, 1), (.21, .495), (.35, .505), (.50, .475),
           (*tips[0], 1), (.555, .355), (.515, .275), (*tips[1], 1), (.425, .200), (.350, .150), (*tips[2], 1),
           (.290, .095), (.245, .085), (*tips[3], 1), (.150, .005), (.055, -.045)]
    wing_pair(m, out, at=(.125, -.115, .485), face=(.60, -.80, 0), size=1.07, wrist=wrist,
              claw=((.128, .438), (.080, .470), (.012, .448)), tip=tips[0],
              spars=[[wrist, (.35, .36), tips[1]], [wrist, (.25, .27), tips[2]]],
              arm=[([(-.02, -.02), (.04, .17), (.085, .31), wrist], .046), ([wrist, (.33, .488), (.50, .462), tips[0]], .036)],
              inner=[(.0, .0), (.02, .08), (.035, -.015), (.14, .44), (.085, .27), (.05, .10), (.17, .36), (.18, .18), (.26, .40), (.27, .26), (.25, .14), (.33, .42), (.34, .29),
                     (.36, .20), (.44, .40), (.45, .26), (.55, .40)],
              split=(.12, .42), bands=[((.255, .520), (.272, .455)), ((.345, .520), (.362, .450)),        # 前缘两道、靠肩膀的胳膊上两道
                                       ((-.035, .100), (.075, .062)), ((-.010, .175), (.095, .137))],
              hook=(.031, .026, .002))


def build():
    m = Mon('peakdrake', gait='quad', habit='look', energy=.9, heaviness=1.1, wing_speed=.7, tail_wag=.55,
            attack_style='lunge', level_feet=('walk', 'run'), tex_size=640)
    quad_rig(m, hip=(0, .18, .34), chest=(0, -.20, .41), top=(0, -.31, .86), legs=(.17, -.19, .22, .31))
    FEET = {'fl': (-.20, -.245, -.19), 'bl': (.22, .215, .30)}       # 腿根 y、脚 y、膝 y
    for k, (_, fy, _) in FEET.items():
        m.bone('toe.' + k, 'leg.' + k, (.18, fy, .045), (.18, fy - .11, .02), both=True)
    t = Path(TAIL)
    bones = t.chain(m, 'tail', .07, 1., 2, parent='body')
    c = Clay(k=.04)
    c.tube([(0, .21, .345), (0, .04, .350), (0, -.16, .360)], r=[.165, .158, .172], ry=[.150, .140, .172],
           bones=['body', 'spine2'], name='trunk')
    c.ell((0, -.20, .385), (.172, .180, .180), bone='spine2', name='chest')
    c.tube([(0, -.225, .44), (0, -.27, .57), (0, -.280, .70), (0, -.29, .78)], r=[.138, .108, .100, .106],
           bones=['spine2', 'spine2', 'head'], name='neck')
    # 头：比身子显大的圆脑袋，短而圆的嘴筒
    c.ell((0, -.300, .868), (.178, .163, .146), bone='head', name='head', k=.03)
    c.box((0, -.446, .808), (.098, .082, .058), round=.056, bone='head', name='snout', k=.040)
    c.ell((0, -.498, .812), (.096, .074, .060), bone='head', name='nose', k=.022)
    c.box((0, -.436, .743), (.088, .098, .031), round=.030, bone='head', name='jaw', k=.014)
    c.ell((.165, -.180, .335), (.082, .115, .125), bone='leg.fl', k=.025, both=True, name='arm.L')
    c.ell((.150, .19, .27), (.095, .12, .14), bone='leg.bl', k=.025, both=True, name='hip.L')
    for k, (y, fy, ky) in FEET.items():
        leg(c, (.16, y, .30), (.18, fy, 0), knee=(.175, ky, .145), r=(.076, .052), paw=(.074, .098, .046), bone='leg.' + k)
        for q in (k, swap('.' + k)[1:]):
            c.prims[c.prim_id('paw.' + q)].bones = ['toe.' + q]
    chest = [c.prim_id(k) for k in ('neck', 'chest', 'trunk')]
    heads = [c.prim_id(k) for k in ('head', 'snout', 'nose', 'jaw')]

    # 身子、大腿、尾巴原画里是素的，银纹只在脸上和翅膀上
    # 头上的花纹：HeadMap 坐标（往两边绕多少弧度，离头心多高 ÷ .17）
    hm = HeadMap((0, -.300, .868), .17)
    hp = head_paint(hm, heads,
                    mask=[(0, .04), (.16, -.01), (.30, -.12), (.46, -.20), (.70, -.24), (.94, -.17), (1.12, .0), (1.20, .22), (1.14, .46), (.94, .61),
                          (.66, .64), (.42, .55), (.24, .36), (.12, .20), (0, .15), (-.12, .20), (-.12, -.01)],
                    jaw=[(-.2, -.56), (0, -.56), (.36, -.615), (.56, -.575), (.88, -.47), (1.14, -.35), (1.36, -.31), (1.54, -.42), (1.58, -.62),
                         (1.44, -.88), (1.1, -1.05), (-.2, -1.2)],
                    mouth=[(-.10, -.555, .026), (0, -.555, .028), (.20, -.60, .030), (.40, -.615, .031), (.58, -.57, .031), (.80, -.495, .031), (.98, -.40, .031),
                           (1.09, -.30, .026), (1.14, -.22, .008)],
                    silver=[[(1.02, -.36, .012), (1.18, -.33, .034), (1.34, -.22, .042), (1.43, -.07, .042), (1.38, .05, .040), (1.28, .03, .036), (1.29, -.06, .020)]],
                    silver_d=[[(.46, .40, .010), (.58, .515, .032), (.78, .555, .040), (.98, .50, .040), (1.07, .40, .036)]],
                    light=[[(0, .42, .010), (0, .53, .052), (0, .61, .060), (0, .67, .030)], [(-.02, .42, .010), (-.0, .53, .052), (0, .61, .060), (.0, .67, .030)],
                           [(.10, .47, .010), (.17, .55, .040), (.23, .605, .040), (.26, .635, .020)]],
                    dots=[(.20, .25, .034, BODY), (1.38, .20, .036, SILVER), (1.47, .30, .028, SILVER), (1.38, .36, .022, SILVER)])
    skin = Skin(BODY, gradient(SHADE, axis=(0, 0, -1), lo=-.27, hi=-.05),
                patch(LIGHT, shape='front', c=(0, 0, 0), prim=chest, depth=-.12, soft=.004,
                      poly=smooth_poly([(0, .19), (.092, .24), (.132, .36), (.122, .46), (.096, .58), (.092, .70),
                                        (.100, .76), (0, .77)], sym=True)),
                patch(LIGHT, c=(0, .02, .17), r=(.11, .30, .09), prim=chest),
                *hp,
                spots(INK, [(.040, -.558, .834, .0110)], stretch=(1.2, 1, .9)), shade=.10)
    body = m.add(c.build('body', skin, tris=1900, face=False, voxel=.0095))
    # 腿根往上全归身子：腿一迈，坐的地方不跟着扯
    z, y = body.v[:, 2], body.v[:, 1]
    for k, to in (('leg.bl', 'body'), ('leg.br', 'body'), ('leg.fl', 'spine2'), ('leg.fr', 'spine2')):
        w = body.w[k]
        hi = smoothstep(.355, .425, z) if k[4] == 'b' else smoothstep(.31, .47, z)
        body.w[to] = body.w[to] + w * hi
        body.w[k] = w * (1 - hi)
    q = smoothstep(.655, .775, z + .5 * np.maximum(0, -y - .29))     # 头整块跟着 head
    old = body.w['head'].copy()
    new = np.maximum(old, q)
    for k in body.w:
        body.w[k] = new if k == 'head' else body.w[k] * (1 - new) / np.maximum(1 - old, 1e-6)

    drake_face(m, body, at=(0, -.45, .892), size=(.103, .103), gap=.107, sink=.0010)
    fang = cone('fang.L', [(.058, -.546, .776), (.061, -.552, .756), (.060, -.548, .739)], [.0110, .0078, .001], '#ffffff', 'head',
                segs=5, samples=3)
    fang.line = .3
    m.add(fang, both=True)
    # 银角、脸后的两根小角
    m.add(cone('horn.L', [(.078, -.275, .970), (.112, -.250, 1.045), (.134, -.215, 1.092), (.140, -.172, 1.134)],
               [.050, .038, .024, .003], SILVER, 'head', segs=7, samples=8), both=True)
    for i, (p, q_) in enumerate([((.150, -.255, .840), (.252, -.192, .868)), ((.130, -.245, .765), (.215, -.178, .755))]):
        m.add(cone(f'fin{i}.L', [p, tuple((np.array(p) + q_) / 2 + (0, 0, .010)), q_], [.032, .022, .002], SILVER, 'head',
                   segs=5, samples=4), both=True)
    # 颈后一排到肩为止；背中间不放；尾根往后再接着
    rows = [('head', (0, -.165, .900), (0, .085, .030), .036), (None, (0, -.195, .740), (0, .080, .020), .034),
            (None, (0, -.180, .655), (0, .080, .024), .034), (None, (0, -.168, .575), (0, .075, .040), .032)]
    for j, f in enumerate((.20, .34, .48, .62, .76)):
        a, n = t.surf(f, -interp_keys(UNDER, f)[0], .75)
        d = n * (.080 - .008 * j) + .025 * t.tan(f)
        rows.append((bones[0] if f < .5 else bones[1], a, d, .040 - .004 * j))
    for i, (bone, p, d, r) in enumerate(rows):
        p, d = np.asarray(p, float), np.asarray(d, float)
        s = cone(f'spike{i}', [p - d * .4, p + d * .45, p + d * 1.0 + (0, .012, 0)], [r, r * .66, .002], SILVER, bone or 'spine2',
                 segs=5, samples=4)
        m.add(s if bone else stick(s, body, p))
    m.add(limb(body, [p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=bones, name='tail',
               skin=Skin(BODY, tube_belly(LIGHT_D, t, UNDER, width=62, edge=SHADE, edge_w=.006)),
               tris=230, reach=.05, until=.28))
    for k, y in [('fl', -.345), ('bl', .115)]:
        for i in (-1, 0, 1):
            p = np.array([.18 + i * .042, y + .014 * abs(i), .030])
            m.add(cone('claw' + str(i) + 'toe.' + k, [p + (0, .02, .008), p + (0, -.016, 0), p + (.010 * i, -.040, -.022)],
                       [.022, .021, .002], SILVER, 'toe.' + k, segs=4, samples=3), both=True)
    wings(m)
    split_dense(m, 'body', lambda C, N: (C[:, 2] > .72) & (C[:, 1] < -.22), hi=1.5, lo=.72)
    tex_dense(m, {'wing*': .92, 'tail': .6, 'horn*': .4, 'spike*': .35, 'claw*': .35, 'fin*': .35, 'hook*': .35})
    moves(m)
    return m


def moves(m):
    def fix(cw):
        for b in [b for b in cw._data if b.startswith('toe.')]:
            del cw._data[b]
        for f in range(1, cw.span + 2):
            for k in 'LR':
                cw.set(f, 'wing.tip' + k, rot=[])
                if cw.name not in ('attack', 'happy', 'faint', 'cast'):
                    cw.set(f, 'wing.' + k, rot=[])
        if cw.name in ('run', 'walk', 'happy', 'hit', 'cast', 'attack'):
            for f in range(1, cw.span + 2):
                cw.set(f, 'body', scale=1.)
        if cw.name == 'cast':
            spread(cw, 34, 14, 20)
        slim(cw, {'run': 2, 'hit': 2, 'idle': 6}.get(cw.name, 3))

    def air(flap):
        def fn(turn, u):
            t = 2 * math.pi * u
            a = 30 * math.sin(t) if flap else 1.6 * math.sin(t)
            turn('root', loc=(0, 0, .30 + (.035 if flap else .012) * math.cos(t)))
            turn('spine2', deg(X, 2 * math.sin(t - .4) if flap else 0))
            turn('head', deg(X, 10 - (2 * math.sin(t - .5) if flap else 0)))
            turn('tail1', deg(X, -6 + 6 * math.sin(t - 1)))
            turn('tail2', deg(X, 7 * math.sin(t - 2)))
            for s, k in ((1, 'L'), (-1, 'R')):
                r = FLAT if s > 0 else mir(FLAT)
                turn('wing.' + k, r, deg(Y, -s * (a + 8)), scale=1.12)
                w2 = 22 * math.sin(t - .9) if flap else -3
                turn('wing.tip' + k, _child(r, Z, -s * 26), _child(r, Y, -s * w2))
                turn('leg.f' + k.lower(), deg(X, 52), deg(Y, -s * 8))
                turn('leg.b' + k.lower(), deg(X, 62), deg(Y, -s * 6))
        return fn

    def tuck(turn, u):
        t = 2 * math.pi * u
        for s, k in ((1, 'L'), (-1, 'R')):
            turn('wing.' + k, FOLD if s > 0 else mir(FOLD), deg(Y, s * 1.5 * math.sin(t)), loc=(s * .095, .0, .055),
                 scale=(.46, .70, .46))
        turn('head', deg(X, 2 * math.sin(t)))
        turn('tail1', deg(Z, 4 * math.sin(t)))

    def kneel(turn, u):
        q = min(1., u / .92)
        q = q * q * (3 - 2 * q)
        turn('root', loc=(0, 0, -.112 * q + .020 * math.sin(math.pi * q)))
        turn('head', deg(X, 7 * q))
        turn('tail1', deg(X, 15 * q))
        for s, k in ((1, 'l'), (-1, 'r')):                             # 像小马卧下：前腿往前伸、后腿收在肚子边，脚掌一直平
            for leg_, a, b in (('f', -46, -5), ('b', -55, -12)):
                turn(f'leg.{leg_}{k}', deg(X, a * q), deg(Y, s * b * q))
                turn(f'toe.{leg_}{k}', deg(Y, -s * b * q), deg(X, -a * q))
        for s, k in ((1, 'L'), (-1, 'R')):
            turn('wing.' + k, deg(Y, s * 16 * q))

    def swim(turn, u):
        t = 2 * math.pi * u
        turn('root', loc=(0, 0, .055 + .012 * math.sin(2 * t)))
        turn('head', deg(X, 6 + 1.5 * math.sin(2 * t)))
        turn('tail1', deg(Z, 15 * math.sin(t)), deg(X, -5))
        turn('tail2', deg(Z, 22 * math.sin(t - 1.2)))
        for s, k in ((1, 'l'), (-1, 'r')):
            turn('leg.f' + k, deg(X, 34 * math.sin(t + (0 if s > 0 else math.pi)) + 8), deg(Y, -s * 6))
            turn('leg.b' + k, deg(X, 32 * math.sin(t + (math.pi if s > 0 else 0)) + 14), deg(Y, -s * 6))
        for s, k in ((1, 'L'), (-1, 'R')):
            turn('wing.' + k, deg(Y, s * 11), deg(X, -8))

    return clips(m, {'fly': (28, True, air(True)), 'glide': (40, True, air(False)), 'tuck': (30, True, tuck),
                     'kneel': (24, False, kneel), 'swim': (32, True, swim)}, fix=fix)
