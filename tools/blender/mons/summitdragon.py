# 巅峰龙王：站着的蓝紫大龙，银色小王冠和大角，天蓝翼膜的翅膀比头还高，分节的浅蓝腹甲，
# 胳膊、腿、尾巴上一道道银纹，尾巴尖是带刺的石锤。两翅之间到腰的背是空的，给人坐
import math
import numpy as np
from kit import *
from kit.base import swap
from kit.parts import _tube_mesh, _wrap_part
from mons.crowlet import aim, deg, mir
from mons._drake30 import *
from mons._drake30 import _child, clips
from mons._mon30 import split_dense

TAIL = [(0, .098, .290, .098), (.04, .27, .165, .079), (.13, .39, .095, .064), (.26, .45, .085, .049),
        (.37, .43, .12, .038), (.42, .37, .19, .029), (.42, .345, .275, .022)]
UNDER = [(0, (0, .1, -1)), (.4, (0, .5, -1)), (.7, (.5, .5, -.7)), (.85, (.9, .3, -.2)), (1, (1, 0, 0))]
DORSAL = [(k, tuple(-np.array(d, float))) for k, d in UNDER]
CUT = (.27, .56)                # 尾巴三节骨头在弧长多少处分开
PITCH = 62                      # 四脚着地时上身往前放平几度

# 头整个放大一点、嘴筒加长：老坐标 → 新坐标
HEAD0, HEAD1, HK = np.array((0, -.110, .915)), np.array((0, -.112, .926)), 1.13
H = lambda *q: tuple(HEAD1 + HK * (np.array(q, float) - HEAD0))

# 翅膀静止姿势：翼面里「往外」= XL，朝前外的法线 = NW
NW = np.array((.35, -.937, 0))
XL = np.array((.937, .35, 0))
WA = tuple(.80 * XL + .60 * np.array((0, 0, 1.)))       # 飞的时候这个方向朝外
FLAT = aim(WA, tuple(NW), (1, -.04, 0), (0, 0, -1))
FOLD = aim((0, 0, 1), tuple(NW), (.04, .80, .60), (1, -.05, 0))         # 收：前缘顺着背往后上，膜垂在身后两侧


def wings(m):
    wrist = (.165, .460)
    tips = [(.585, -.255), (.455, -.205), (.315, -.150), (.185, -.085)]
    out = [(-.035, -.055), (-.010, .12), (.030, .27), (.075, .39), (.125, .485, 1), (.20, .505), (.31, .475), (.42, .385),
           (.505, .255), (.565, .080), (.590, -.085), (*tips[0], 1), (.540, -.100), (.492, -.055), (*tips[1], 1),
           (.420, -.055), (.362, -.012), (*tips[2], 1), (.280, -.020), (.232, .005), (*tips[3], 1), (.140, -.005), (.085, .005), (.030, -.045)]
    wing_pair(m, out, at=(.112, .076, .590), face=tuple(NW), size=1.02, wrist=wrist,
              claw=((.155, .478), (.140, .556), (.055, .606)), tip=tips[0],
              spars=[[wrist, (.385, .245), tips[1]], [wrist, (.285, .215), tips[2]], [wrist, (.180, .205), tips[3]]],
              arm=[([(-.02, -.02), (.035, .18), (.090, .34), wrist], .042),
                   ([wrist, (.29, .458), (.42, .355), (.51, .20), (.56, .02), (.578, -.20)], .030)],
              inner=[(.07, .26), (.04, .08), (.14, .30), (.10, .06), (.20, .12), (.24, .36), (.25, .05), (.34, .30), (.35, .10),
                     (.36, .39), (.43, .24), (.44, .02), (.51, .08), (.52, -.08), (.22, .42)],
              split=(.12, .42), sw=.018, tol=.0066, hook=(.036, .029, .002), bands=[((.262, .50), (.275, .432)), ((.362, .455), (.350, .385)), ((.470, .335), (.425, .295)),
                                       ((.540, .185), (.490, .165)), ((-.020, .060), (.070, .045)), ((-.005, .130), (.088, .105))])


def crown(m, o, r0, h, hi, n=5, flare=.30, th=.014):
    """王冠：一整圈实心带子，五个尖，正前面那个最高；不叠片"""
    N = n * 4
    V, F = [], []
    for i in range(N):
        a = 2 * np.pi * i / N
        k = abs((i % 4) - 2) / 2                                    # 1 = 尖，0 = 谷
        top = h + (hi * (1.22 if i in (0, 1, N - 1) else 1.) - h) * k
        d = np.array((np.sin(a), -np.cos(a), 0))
        rr = lambda z: r0 * (1 + flare * z / hi)
        V += [d * rr(0), d * rr(top) + (0, 0, top), d * (rr(top) - th * (.45 + .55 * (1 - k))) + (0, 0, top), d * (rr(0) - th)]
    for i in range(N):
        a, b = i * 4, (i + 1) % N * 4
        for q in range(3):
            F += [[a + q, b + q, b + q + 1], [a + q, b + q + 1, a + q + 1]]
        F += [[a + 3, b + 3, b], [a + 3, b, a]]                     # 底下也封上
    V = np.array(V) @ np.array([[1, 0, 0], [0, np.cos(.10), -np.sin(.10)], [0, np.sin(.10), np.cos(.10)]]).T + np.asarray(o, float)

    def metal(ctx, cur):
        x = np.sin(np.arctan2(ctx.pos[:, 0], -(ctx.pos[:, 1] - o[1])) * 2.5 + .9)
        cur = mix(cur, '#eef2fb', (smoothstep(.35, .9, x) * .8)[:, None])
        inner = ((ctx.pos[:, :2] - np.asarray(o)[:2]) * ctx.nrm[:, :2]).sum(1) < 0
        cur = mix(cur, SILVER_D, (inner * .8)[:, None])
        return mix(cur, SILVER_D, (smoothstep(.012, .004, ctx.pos[:, 2] - o[2]) * .7)[:, None]).astype(np.float32)
    p = Part('crown', V, F, Skin('#cdd4e4', metal, shade=.2), bone='head', line=.35, sharp=40)
    m.add(p)


def crown_and_horns(m):
    m.add(cone('horn.L', [H(.055, -.080, .958), H(.098, -.052, 1.022), H(.120, -.010, 1.066), H(.116, .040, 1.108)],
               [.044, .034, .021, .002], SILVER, 'head', segs=7, samples=7), both=True)
    for i, (p, q, r) in enumerate([((.080, -.070, .915), (.170, -.012, .944), .030), ((.075, -.075, .866), (.155, -.010, .866), .027),
                                   ((.062, -.105, .826), (.122, -.050, .806), .022)]):
        p, q = H(*p), H(*q)
        m.add(cone(f'fin{i}.L', [p, tuple((np.array(p) + q) / 2 + (0, 0, .009)), q], [r, r * .68, .002], SILVER, 'head',
                   segs=5, samples=3), both=True)
    o = np.array((0, -.126, 1.002))
    crown(m, o, .050, .030, .074)
    front = o + (0, -.054, .034)
    m.add(point_gem(tuple(front), (0, -1, .12), .015, r=1.15, sides=4, col='#7a3fe0', lo='#5a24b4', hi='#d9b4ff',
                    bone='head', name='jewel', squash=.78))


def mace(m, t, bone):
    """尾巴尖的石锤：一个圆球带一圈短刺"""
    o = np.array(TAIL[-1][:3], float) + (0, -.004, .030)
    c = Clay(k=.01)
    c.ell(tuple(o), (.052, .052, .052), bone=bone, name='ball')
    m.add(c.build('mace', Skin(SILVER, gradient(SILVER_D, axis=(0, 0, -1), lo=-.33, hi=-.28)), tris=70, voxel=.006, face=False))
    for i, d in enumerate([(0, 0, 1), (1, 0, .15), (-1, 0, .15), (0, 1, .15), (0, -1, .15), (.6, .6, .6), (-.6, -.6, .6)]):
        d = unit(np.array(d, float))
        m.add(cone(f'barb{i}', [tuple(o + d * .030), tuple(o + d * .066), tuple(o + d * .098)], [.022, .013, .001], SILVER, bone,
                   segs=4, samples=2))


def build():
    m = Mon('summitdragon', gait='biped', habit='look', energy=.82, heaviness=1.3, wing_speed=.55, tail_wag=.35,
            attack_style='lunge', plant=True, arms_wide=True, tex_size=640)
    m.bone('body', None, (0, .04, .30), (0, -.01, .46))
    m.bone('spine2', 'body', (0, -.01, .46), (0, -.05, .62))
    m.bone('head', 'spine2', (0, -.08, .73), (0, -.11, 1.0))
    m.bone('leg.L', None, (.115, .04, .30), (.155, -.02, .0), both=True)
    SH, EL, HD = (.130, -.050, .560), (.212, -.085, .455), (.205, -.175, .345)
    m.bone('arm.L', 'spine2', SH, HD, both=True)
    t = Path(TAIL)
    # 尾巴根的转轴放在屁股上沿的皮上：上身放平、尾巴往下压的时候，背上的皮接着走，不会顶出一个包
    bones = ['tail1', 'tail2', 'tail3']
    m.bone('tail1', 'body', (0, .150, .355), tuple(t.at(CUT[0])))
    m.bone('tail2', 'tail1', tuple(t.at(CUT[0])), tuple(t.at(CUT[1])))
    m.bone('tail3', 'tail2', tuple(t.at(CUT[1])), tuple(t.at(1.)))

    c = Clay(k=.04)
    c.ell((0, .040, .315), (.142, .138, .132), bone='body', name='hips')
    c.tube([(0, .035, .33), (0, .005, .43), (0, -.025, .52)], r=[.138, .122, .118], bones=['body', 'spine2'], name='trunk')
    c.ell((0, -.035, .545), (.132, .115, .122), bone='spine2', name='chest')
    c.tube([(0, -.045, .585), (0, -.082, .70), (0, -.085, .78), (0, -.10, .86)], r=[.096, .072, .067, .070],
           bones=['spine2', 'spine2', 'head', 'head'], name='neck')
    c.ell(tuple(HEAD1), (.108, .114, .097), bone='head', name='head', k=.028)
    # 口鼻从脸往前收窄、上下都圆：正面看不是方的，斜着看侧面也不会整片反光
    c.tube([(0, -.150, .892), (0, -.225, .889), (0, -.300, .888)], r=[.046, .041, .034], ry=[.072, .058, .043], bone='head', name='snout', k=.030)
    c.ell((0, -.306, .891), (.046, .036, .034), bone='head', name='nose', k=.018)
    c.tube([(0, -.140, .846), (0, -.215, .843), (0, -.284, .846)], r=[.022, .021, .018], ry=[.066, .054, .038], bone='head', name='jaw', k=.008)
    c.ell(H(.050, -.165, .957), (.048, .034, .016), rot=(0, -22, 26), bone='head', both=True, k=.014, name='brow.L')
    c.ell((.128, .030, .245), (.078, .102, .112), bone='leg.L', both=True, k=.024, name='thigh.L', crease=.3)
    leg(c, (.135, .040, .22), (.158, -.028, 0), knee=(.160, .075, .105), r=(.056, .040), paw=(.062, .088, .040),
        bone='leg.L', name='leg.L')
    # 尾巴根和身子是同一块黏土，皮是连着的；权重后面按弧长重新分
    c.tube([p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=['body'] + bones, name='tail', k=.045, samples=44)
    tail = c.prim_id('tail')
    chest = [c.prim_id(k) for k in ('neck', 'chest', 'trunk', 'hips')]
    heads = [c.prim_id(k) for k in ('head', 'snout', 'nose', 'jaw', 'brow.L', 'brow.R')]

    def plates(ctx, cur):
        """腹甲：六大节，每节下沿一条深色的尖角线、线上面一窄条影子，中间一道细缝"""
        x, z = np.abs(ctx.pos[:, 0]), ctx.pos[:, 2]
        on = 1 - smoothstep(.02, .10, np.linalg.norm(cur - rgb(LIGHT)[None], axis=1))
        on = on * (z < .80) * (z > .23) * smoothstep(.05, .20, -ctx.nrm[:, 1]) * ~np.isin(ctx.prim, heads)
        s_ = z - .40 * x
        out = mix(cur, '#8fa9da', (aa_mask(x - .0022, .0012) * on * (z < .74) * .8)[:, None])
        for k in (.262, .345, .435, .530, .622, .705):
            out = mix(out, '#aac6ee', (smoothstep(k - .001, k, s_) * smoothstep(k + .026, k + .016, s_) * on)[:, None])
            out = mix(out, '#5a66ab', (aa_mask(np.abs(s_ - k) - .0036, .0014) * on)[:, None])
        return out.astype(np.float32)

    thigh = [[(.21, y - .045, z + .022), (.21, y + .005, z), (.21, y + .030, z - .040)]
             for y, z in ((.030, .320), (.045, .260), (.050, .200))]
    necks = [[(.09, -.085 - .02, z + .025), (.09, -.070, z), (.09, -.050, z - .022)] for z in (.760, .705, .650)]
    # 头上的花纹：HeadMap 坐标（往两边绕多少弧度，离头心多高 ÷ .108）
    hm = HeadMap(HEAD1, .108)
    drop = lambda x0, y0, x1, y1, w: [(x0, y0, .012), (x0 * .55 + x1 * .45, y0 * .55 + y1 * .45, w * .8), (x0 * .2 + x1 * .8, y0 * .2 + y1 * .8, w), (x1, y1, w * .45)]
    hp = head_paint(hm, heads,
                    mask=[(.10, -.40, 1), (.24, -.16), (.26, .06), (.36, .28), (.56, .42), (.80, .52), (1.02, .72), (1.20, .74), (1.22, .52), (1.14, .26), (1.03, .02),
                          (.84, -.14), (.56, -.21), (.32, -.28)],
                    jaw=[(-.2, -.63), (0, -.63), (.24, -.665), (.42, -.60), (.78, -.45), (1.06, -.27), (1.32, -.22), (1.52, -.36), (1.56, -.62),
                         (1.36, -.90), (1.0, -1.05), (-.2, -1.3)],
                    mouth=[(-.10, -.63, .030), (0, -.63, .032), (.14, -.665, .034), (.28, -.66, .036), (.46, -.585, .036), (.70, -.48, .036), (.90, -.36, .034),
                           (1.04, -.24, .028), (1.10, -.15, .010)],
                    silver=[[(1.12, .60, .030), (1.10, .80, .046), (.96, .88, .048), (.84, .82, .044), (.88, .73, .036), (.95, .76, .022)],         # 眼尾上面那个卷
                            [(.98, -.22, .012), (1.16, -.18, .040), (1.32, -.06, .048), (1.38, .10, .046), (1.30, .19, .040), (1.23, .12, .024)],     # 眼睛后下方那个卷
                            [(.28, .44, .012), (.38, .54, .038), (.52, .62, .040), (.62, .65, .016)], [(.15, .34, .010), (.17, .46, .036), (.24, .58, .036), (.30, .64, .014)],
                            [(.17, .10, .010), (.13, .18, .032), (.11, .26, .012)]],
                    light=[drop(0, .52, 0, .80, .062), drop(.16, .62, .25, .84, .046), drop(.36, .70, .50, .88, .040), [(0, .26, .010), (0, .34, .046), (0, .42, .010)]],
                    dots=[(.66, .84, .042, SILVER), (1.34, .36, .038, SILVER), (1.44, .28, .030, SILVER), (.62, -.34, .036, SILVER), (.80, -.27, .028, SILVER)])
    skin = Skin(BODY, gradient(SHADE, axis=(0, 0, -1), lo=-.22, hi=-.04),
                patch(LIGHT, shape='front', c=(0, 0, 0), prim=chest, depth=-.02,
                      poly=smooth_poly([(0, .20), (.070, .24), (.100, .34), (.082, .44), (.098, .545), (.066, .62), (.050, .70),
                                        (.056, .80), (.056, .86), (0, .86)], sym=True)),
                *hp,
                tube_belly(LIGHT, t, UNDER, width=58, edge=SHADE, edge_w=.005, f0=.26, fade=.07, prim=tail),
                tube_bands('#7f95cc', t, [.35, .43, .51, .60, .69, .78, .87], UNDER, w=.0030, reach=62, power=8, prim=tail),
                tube_bands(SILVER, t, [.20, .30, .40, .50, .60, .70, .80, .90], DORSAL, reach=74, w=.0095, prim=tail),
                plates,
                strokes(SILVER, necks, w=.014, dir=(-1, 0, 0), depth=.08, both=True),
                strokes(SILVER, thigh, w=.017, dir=(-1, 0, 0), depth=.09, both=True),
                # 大腿后面也有纹
                strokes(SILVER, [[(.11, .14, z), (.15, .14, z + .012), (.19, .13, z + .002)] for z in (.29, .22)],
                        w=.014, dir=(0, -1, 0), depth=.09, both=True),
                spots(INK, [(.023, -.332, .904, .0062)], stretch=(1.25, 1, .8)), shade=.10)
    body = m.add(c.build('body', skin, tris=1700, face=(0, -.23, .895, .13), face_w=.6, voxel=.008))
    # 头整块跟着 head；大腿上沿归身子，迈腿时后腰不扯
    z = body.v[:, 2]
    w = body.w['leg.L'], body.w['leg.R']
    hi = smoothstep(.20, .37, z)
    for k, v in zip(('leg.L', 'leg.R'), w):
        body.w['body'] = body.w['body'] + v * hi
        body.w[k] = v * (1 - hi)
    q = smoothstep(.77, .85, z)
    old = body.w['head'].copy()
    new = np.maximum(old, q)
    for k in body.w:
        body.w[k] = new if k == 'head' else body.w[k] * (1 - new) / np.maximum(1 - old, 1e-6)

    # 尾巴：离根越远越归尾巴骨头，前四分之一还跟着身子走，弯的地方摊开三节
    f = t.near(np.asarray(body.v))[0]
    T = sum(body.w.get(k, 0) for k in bones) * smoothstep(.0, .30, f)
    tot = sum(body.w.get(k, 0) for k in bones)
    a, b = smoothstep(CUT[0] - .10, CUT[0] + .14, f), smoothstep(CUT[1] - .12, CUT[1] + .12, f)
    body.w['body'] = body.w['body'] + tot - T
    for k, v in zip(bones, (T * (1 - a), T * a * (1 - b), T * a * b)):
        body.w[k] = v.astype(np.float32)

    drake_face(m, body, at=(0, -.235, .940), size=(.071, .058), gap=.0665, narrow=True, tilt=4)
    fang = cone('fang.L', [(.036, -.316, .862), (.038, -.318, .850), (.0375, -.316, .838)], [.0070, .0050, .0008], '#ffffff', 'head',
                segs=5, samples=3)
    fang.line = .2
    m.add(fang, both=True)
    crown_and_horns(m)

    # 胳膊和手
    arm = limb(body, [SH, EL, (.214, -.140, .385), HD], r=[.058, .044, .038, .040], bones=['arm.L'],
               skin=Skin(BODY, band_layer(SILVER, (.15, -.3, -.94), [(-.343, -.327), (-.300, -.286)], origin=(0, 0, 0))
                         if False else strokes(SILVER, [[(.15, -.085, .50), (.22, -.11, .49), (.27, -.075, .485)],
                                                        [(.17, -.12, .455), (.23, -.14, .435), (.26, -.10, .42)]],
                                               w=.013, dir=(0, 1, 0), depth=.09)), tris=130, reach=.035, until=.3, name='arm.L')
    m.add(arm, both=True)
    for i, (dx, dz) in enumerate([(-.026, -.006), (.002, -.016), (.030, -.004)]):
        p = np.array(HD) + (dx, -.012, dz)
        m.add(cone(f'finger{i}.L', [tuple(p + (-dx * .4, .018, .014)), tuple(p + (0, -.012, -.010)), tuple(p + (0, -.018, -.046))],
                   [.019, .013, .001], SILVER, 'arm.L', segs=4, samples=2), both=True)
    for i in (-1, 0, 1):
        p = np.array([.158 + i * .037, -.098 + .012 * abs(i), .028])
        m.add(cone(f'claw{i}.L', [tuple(p + (0, .02, .008)), tuple(p + (0, -.015, 0)), tuple(p + (.008 * i, -.038, -.020))],
                   [.020, .018, .002], SILVER, 'leg.L', segs=4, samples=3), both=True)

    # 颈后的尖只到肩为止（两翅之间到腰什么都不长），尾根往后再接着
    rows = [('head', H(0, -.018, .945), (0, .064, .028), .029), ('head', (0, -.026, .822), (0, .062, .018), .028),
            (None, (0, -.022, .735), (0, .060, .022), .027), (None, (0, .000, .660), (0, .052, .026), .025)]
    for j, f in enumerate((.27, .37, .47, .57, .67, .77)):
        a, n = t.surf(f, -interp_keys(UNDER, f)[0], .75)
        d = n * (.070 - .006 * j) + .020 * t.tan(f)
        rows.append((None, a, d, .034 - .003 * j))
    for i, (bone, p, d, r) in enumerate(rows):
        p, d = np.asarray(p, float), np.asarray(d, float)
        s = cone(f'spike{i}', [p - d * .4, p + d * .45, p + d * 1.0], [r, r * .66, .002], SILVER, bone or 'spine2',
                 segs=4, samples=3)
        m.add(s if bone == 'head' else stick(s, body, p))
    mace(m, t, bones[-1])
    wings(m)
    split_dense(m, 'body', lambda C, N: (C[:, 2] > .80), hi=1.75, lo=.80)
    tex_dense(m, {'wing*': .95, 'crown': .9, 'jewel': .8, 'horn*': .4, 'spike*': .3, 'claw*': .3, 'fin*': .3, 'hook*': .3, 'barb*': .25,
                  'finger*': .3, 'mace': .4})
    moves(m)
    return m


def moves(m):
    X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)

    t_ = Path(TAIL)
    F_ = (0., *CUT, 1.)
    P_ = [np.array((0, .150, .355)), *(t_.at(f) for f in F_[1:])]
    REST = [(unit(P_[i + 1] - P_[i]), interp_keys(DORSAL, (F_[i] + F_[i + 1]) / 2)[0]) for i in range(3)]

    def frame(d, up):
        d = unit(np.asarray(d, float)); u_ = unit(np.asarray(up, float) - d * (d @ np.asarray(up, float)))
        return np.stack([d, u_, np.cross(d, u_)], 1)

    def tail(turn, pitch, slope, yaw=(0, 0, 0), q=1.):
        """尾巴三节各自朝哪：slope = 三节往下斜多少度，yaw = 往旁边摆多少度；背鳍一直朝上。
        pitch = 身子已经往前倒了多少度。q 从 0 到 1 慢慢摆到位"""
        c_, s_ = np.cos(np.radians(pitch)), np.sin(np.radians(pitch))
        prev = np.array([[1, 0, 0], [0, c_, -s_], [0, s_, c_]])
        for i, (sl, yw) in enumerate(zip(slope, yaw)):
            sl, yw = np.radians(sl), np.radians(yw)
            R = frame((np.sin(yw) * np.cos(sl), np.cos(yw) * np.cos(sl), -np.sin(sl)), (0, 0, 1)) @ frame(*REST[i]).T
            L = prev.T @ R
            ang = np.arccos(np.clip((np.trace(L) - 1) / 2, -1, 1))
            ax = np.array((L[2, 1] - L[1, 2], L[0, 2] - L[2, 0], L[1, 0] - L[0, 1]))
            turn(f'tail{i + 1}', (tuple(unit(ax)), float(ang) * q))
            prev = R

    def four(turn, pitch, drop, arm=-35, q=1., slope=(20, 22, 2), yaw=(0, 0, 0)):
        """上身放平：身子往前倒、脖子和头抬回来、胳膊竖直撑地、尾巴低低拖在身后"""
        k = pitch / PITCH
        turn('body', deg(X, pitch), loc=(0, 0, drop))
        turn('head', deg(X, -52 * k))
        tail(turn, PITCH, slope, yaw, q)
        for s, n in ((1, 'L'), (-1, 'R')):
            turn('arm.' + n, deg(X, arm))
            turn('wing.' + n, deg(X, -pitch * .58), deg(Y, s * 38 * k))     # 翅膀往两边让开，背上坐人

    def run(turn, u):
        t = 2 * math.pi * u
        turn('root', loc=(0, 0, .045 + .030 * math.sin(2 * t)))
        turn('body', deg(X, PITCH + 6 * math.sin(t)), loc=(0, 0, -.045))
        turn('head', deg(X, -54 - 5 * math.sin(t)))
        tail(turn, PITCH + 6 * math.sin(t), (25 + 3 * math.sin(t - .6), 28 + 4 * math.sin(t - 1.2), 8 + 5 * math.sin(t - 1.8)),
             (3 * math.sin(t), 7 * math.sin(t - .7), 10 * math.sin(t - 1.4)))
        for s, n in ((1, 'L'), (-1, 'R')):
            ph = t + (0 if s > 0 else .5)
            turn('arm.' + n, deg(X, -35 + 40 * math.sin(ph)))
            turn('leg.' + n, deg(X, 36 * math.sin(ph + math.pi * .85)))
            turn('wing.' + n, deg(X, -PITCH * .58), deg(Y, s * (34 + 6 * math.sin(2 * t - 1))))

    def fix(cw):
        for f in range(1, cw.span + 2):
            for k in 'LR':
                cw.set(f, 'wing.tip' + k, rot=[])
                if cw.name not in ('attack', 'happy', 'faint', 'cast'):
                    cw.set(f, 'wing.' + k, rot=[])
        if cw.name in ('run', 'walk', 'happy', 'hit', 'cast', 'attack'):
            for f in range(1, cw.span + 2):
                cw.set(f, 'body', scale=1.)
        if cw.name == 'run':                                   # 跑是四脚着地：整个换掉标准的两脚跑
            cw._data.clear()
            for f in range(1, cw.span + 2):
                def turn(b, *rots, loc=None, scale=None):
                    cw.set(f, b, rot=list(rots) or None, loc=loc, scale=scale)
                run(turn, (f - 1) / cw.span)
        if cw.name == 'cast':
            spread(cw, 18, 13, 22)
        if cw.name == 'hit':                                   # 往后仰的时候尾巴抬一点，不戳进地里
            for f in range(1, cw.span + 2):
                e = math.sin(math.pi * min(1., (f - 1) / cw.span)) ** .5
                cw.set(f, 'tail1', rot=[(X, math.radians(27 * e))]); cw.set(f, 'tail2', rot=[])
        if cw.name in ('idle', 'walk', 'attack'):               # 站着、走着尾巴慢慢晃；往前扑之前往后坐，尾巴抬一点
            for f in range(1, cw.span + 2):
                p = 2 * math.pi * (f - 1) / cw.span
                rot = [(X, math.radians(9 * math.sin(p / 2) ** .7))] if cw.name == 'attack' else [(Z, math.radians(8 * math.sin(p)))]
                cw.set(f, 'tail1', rot=[]); cw.set(f, 'tail2', rot=[]); cw.set(f, 'tail3', rot=[])
                cw.set(f, 'tail1', rot=rot)
        slim(cw, {'run': 2, 'hit': 2, 'idle': 6}.get(cw.name, 3))

    def air(flap):
        def fn(turn, u):
            t = 2 * math.pi * u
            a = 30 * math.sin(t) if flap else 1.6 * math.sin(t)
            P = 69
            turn('root', loc=(0, .06, .30 + (.035 if flap else .012) * math.cos(t)))
            turn('body', deg(X, P + (2 * math.sin(t - .4) if flap else 0)))
            turn('head', deg(X, -60 - (2 * math.sin(t - .5) if flap else 0)))
            w_ = 5 if flap else 3
            tail(turn, P, (12 + w_ * math.sin(t - 1), 30 + w_ * 1.3 * math.sin(t - 1.8), 34 + w_ * 1.6 * math.sin(t - 2.6)),
                 (0, 3 * math.sin(t - 1), 6 * math.sin(t - 2)))
            for s, k in ((1, 'L'), (-1, 'R')):
                r = FLAT if s > 0 else mir(FLAT)
                turn('wing.' + k, r, deg(Y, -s * (a + 8)), deg(X, -P))
                w2 = 22 * math.sin(t - .9) if flap else -3
                turn('wing.tip' + k, _child(r, Z, -s * 36), _child(r, Y, -s * w2))
                turn('leg.' + k, deg(X, 58 + 4 * math.sin(t - .8)), deg(Y, -s * 6))
        return fn

    def fold(turn, s, k, sway=0.):
        turn('wing.' + k, FOLD if s > 0 else mir(FOLD), deg(Y, s * sway), loc=(s * .050, .03, -.06), scale=(.54, .66, .54))

    def tuck(turn, u):
        t = 2 * math.pi * u
        for s, k in ((1, 'L'), (-1, 'R')):
            fold(turn, s, k, 1.5 * math.sin(t))
        turn('head', deg(X, 2 * math.sin(t)))
        turn('tail1', deg(Z, 4 * math.sin(t)))

    def carry(turn, u):
        t = 2 * math.pi * u
        four(turn, PITCH, -.040 + .004 * math.sin(t), yaw=(2 * math.sin(t), 6 * math.sin(t - .8), 9 * math.sin(t - 1.6)))

    def kneel(turn, u):
        q = min(1., u / .92)
        q = q * q * (3 - 2 * q)
        four(turn, PITCH * q, 0., arm=-72 * q, q=q, slope=(24, 22, 4))
        turn('root', loc=(0, 0, -.104 * q))
        for s, k in ((1, 'L'), (-1, 'R')):
            turn('leg.' + k, deg(X, -50 * q), deg(Y, -s * 10 * q))

    def swim(turn, u):
        t = 2 * math.pi * u
        P = 66
        turn('root', loc=(0, .05, .05 + .012 * math.sin(2 * t)))
        turn('body', deg(X, P + 2 * math.sin(2 * t)))
        turn('head', deg(X, -58))
        tail(turn, P, (14, 20, 12), (12 * math.sin(t), 24 * math.sin(t - 1.), 34 * math.sin(t - 1.9)))
        for s, k in ((1, 'L'), (-1, 'R')):
            ph = t + (0 if s > 0 else math.pi)
            turn('arm.' + k, deg(X, -40 + 42 * math.sin(ph)), deg(Y, -s * 10))
            turn('leg.' + k, deg(X, 45 + 28 * math.sin(ph + math.pi)))
            turn('wing.' + k, deg(X, -P * .9), deg(Y, s * (16 + 3 * math.sin(2 * t))))

    return clips(m, {'fly': (28, True, air(True)), 'glide': (40, True, air(False)), 'tuck': (30, True, tuck),
                     'kneel': (24, False, kneel), 'carry': (60, True, carry), 'swim': (32, True, swim)}, fix=fix)
