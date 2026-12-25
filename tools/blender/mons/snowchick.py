# 雪绒雏：浅蓝的小绒鸟，圆头顶两只小熊耳，白色心形脸，橙色围脖，两层羽毛的短翅，三片尾羽，细腿大脚
import math

from kit import *
from kit.base import F32
from mons._fly43 import Wing, bird_air, clips, ss, still

BLUE, WHITE, SHADE, DEEP = '#c3eafa', '#f6fcff', '#96c8df', '#5f9dbd'
ORANGE, INK, FOOT, BILL = '#ffa93c', '#4a241c', '#7f9aab', '#74828f'
FACE = [(0, .50), (.12, .525), (.205, .60), (.242, .69), (.232, .80), (.186, .872), (.118, .887),
        (.058, .862), (.022, .83), (0, .81, 1)]
BIB = [(0, .468, 1), (.026, .492), (.052, .488, 1), (.066, .508), (.15, .556), (.216, .625), (.252, .705, 1), (.186, .652),
       (.108, .610), (.045, .592), (0, .588)]
# 胸口那簇绒毛：上边平顺，下边五个圆弧，下沿颜色深一点
TUFT = [(0, .432), (.05, .440), (.086, .462), (.102, .480, 1), (.106, .445), (.084, .425), (.071, .438, 1),
        (.066, .402), (.046, .392), (.034, .408, 1), (.024, .366), (0, .354)]


def beak2(m):
    """小钩喙：上喙中间一道脊、尖往下勾，下喙是一小片深灰的 V；两个小鼻孔"""
    c = Clay(k=.010)
    c.tube([(0, -.205, .730), (0, -.262, .734), (0, -.304, .716), (0, -.325, .690), (0, -.328, .667)],
           r=[.036, .033, .025, .0155, .005], ry=[.060, .055, .037, .018, .005], up=(0, 0, 1), bone='head', name='upper')
    c.tube([(0, -.225, .762), (0, -.27, .762), (0, -.309, .735)], r=[.012, .013, .008], bone='head', k=.016, name='ridge')
    up = m.add(one_island(c.build('beak', Skin(ORANGE, gradient('#e58a26', axis=(0, 0, -1), lo=-.70, hi=-.668, alpha=.75),
                                               spots(INK, pts=[(.021, -.282, .752)], r=.0068, both=True)),
                                  tris=200, voxel=.0055, face=False), ang=50))
    up.bone, up.w = 'head', None
    d = Clay(k=.006)
    d.tube([(0, -.20, .688), (0, -.262, .677), (0, -.300, .662), (0, -.311, .656)], r=[.030, .027, .017, .008], ry=[.069, .056, .029, .010],
           up=(0, 0, 1), bone='head', name='lower')
    lo = m.add(one_island(d.build('bill', Skin(BILL), tris=70, voxel=.006, face=False), ang=60))
    lo.bone, lo.w = 'head', None


def build():
    m = Mon('snowchick', gait='bird', energy=1.1, habit='look', attack_style='lunge',
            level_feet=True, ear_soft=.7, tail_wag=.9)
    m.bone('body', None, (0, 0, .19), (0, -.02, .55))
    m.bone('head', 'body', (0, -.02, .55), (0, -.05, .99))
    m.bone('leg.L', None, (.112, .025, .22), (.116, .010, 0), both=True)
    m.bone('toe.L', 'leg.L', (.116, .010, 0), (.116, -.14, 0), both=True)
    m.bone('tail1', 'body', (0, .19, .38), (-.07, .43, .585))

    # 头：脸颊最宽、压得低，往上收得慢（圆角方的头）；脖子收一下；身子往后斜着坐
    c = Clay(k=.038)
    c.bean([(.180, 0, 0, .04), (.235, .180, .182, .042), (.325, .240, .256, .045), (.43, .230, .250, .022),
            (.52, .196, .214, .006), (.60, .186, .184, -.013), (.72, 0, 0, -.03)],
           bones=['body', 'head'], name='torso')
    c.bean([(0, -.045, .575, 0, 0), (0, -.052, .612, .208, .176, 2.1), (0, -.05, .670, .256, .206, 2.12),
            (0, -.042, .75, .252, .214, 2.12), (0, -.034, .83, .234, .204, 2.08), (0, -.03, .912, .180, .166, 2.0),
            (0, -.03, 1.006, 0, 0)], bone='head', k=.03, name='head')
    c.ell((.114, .027, .220), (.072, .086, .094), bone='leg.L', k=.028, both=True, name='thigh.L')
    front = [c.prim_id(n) for n in ('torso', 'head')]
    legs = [c.prim_id('thigh.L'), c.prim_id('thigh.R')]

    def up(poly, d):
        return [(p[0], p[1] + d) + tuple(p[2:]) for p in poly]
    skin = Skin(BLUE,
                patch(WHITE, shape='front', c=(0, 0, 0), poly=smooth_poly(FACE, sym=True), prim=front, depth=.02),
                patch(WHITE, shape='front', c=(0, 0, 0), prim=front, depth=.02, poly=smooth_poly(
                    [(0, .222), (.10, .238), (.165, .31), (.175, .40), (.135, .49), (.06, .54), (0, .545)], sym=True)),
                patch('#cbdcf0', shape='front', c=(0, 0, 0), prim=front, depth=.02, poly=smooth_poly(
                    [(0, .214), (.10, .23), (.162, .30, 1), (.09, .268), (0, .256)], sym=True)),
                patch('#93a9c0', shape='front', c=(0, 0, 0), prim=front, depth=.02, poly=smooth_poly(TUFT, sym=True)),
                patch('#dde8f4', shape='front', c=(0, 0, 0), prim=front, depth=.02, poly=smooth_poly(
                    [(x * .97, z + .0135) + tuple(q) for x, z, *q in TUFT], sym=True)),
                patch(ORANGE, shape='front', c=(0, 0, 0), poly=smooth_poly(BIB, sym=True), prim=front, depth=.05),
                patch('#e08e2c', shape='front', c=(0, 0, 0), prim=front, depth=.05, alpha=.8, poly=smooth_poly(
                    [(0, .575), (.05, .580), (.11, .598), (.18, .640), (.215, .672, 1), (.19, .650), (.108, .610), (.045, .592), (0, .588)], sym=True)),

                gradient(SHADE, axis=(0, 1, -.9), lo=-.17, hi=.12, alpha=.55, prim=[c.prim_id('torso')] + legs))
    body = m.add(c.build('body', skin, tris=1440, face=False))
    face(m, body, style='bead', at=(0, -.3, .772), size=(.100, .108), gap=.132,
         iris='#8fd0e0', pupil='#336f8c', rim='#3a2a2c', mouth=None, cheek=None, skin_col=WHITE)
    beak2(m)

    # 头顶两只小圆耳：外圈蓝、里面橙，耳根外侧一撮翘起来的绒毛
    ear = Puff([(-.040, -.05), (.020, -.05), (.062, -.020), (.108, -.012, 1), (.078, .030), (.080, .068), (.056, .120), (.010, .138),
                (-.040, .116), (-.070, .05)],
               at=(.174, .005, .905), dir=(.46, .04, .87), face=(.50, -1, -.05), thick=.078, rim=.018, cup=-.4)
    m.add(ear.part('ear.L', Skin(BLUE, ear.fill('#c87a35', [(-.030, .012), (.034, .004), (.054, .052), (.032, .096),
                                                           (-.004, .102), (-.034, .062)], sides='front'),
                                 ear.fill(ORANGE, [(-.008, .010), (.034, .004), (.054, .052), (.032, .096), (.008, .098),
                                                   (-.008, .056)], sides='front')),
                   bone='head', tris=130), both=True)

    # 翅膀两层：里面一层三根长飞羽，外面肩头一层四个圆弧
    wing = Puff([(-.055, -.03), (.045, -.035), (.112, .05), (.128, .17), (.108, .30), (.088, .405), (.062, .438), (.036, .408),
                 (.026, .345, 1), (.012, .425), (-.016, .452), (-.040, .42), (-.046, .335, 1),
                 (-.066, .385), (-.094, .388), (-.112, .345), (-.116, .22), (-.092, .07)],
                at=(.212, -.080, .552), dir=(.50, .70, -.68), face=(1, -.62, .20), thick=.058, rim=.013, bend=-34, cup=-.35)
    cover = [(-.062, -.045), (.045, -.05), (.122, .03), (.142, .13), (.134, .215), (.098, .262), (.064, .238),
             (.054, .198, 1), (.034, .240), (-.002, .238), (-.022, .184, 1), (-.044, .210), (-.078, .196), (-.088, .142, 1),
             (-.112, .152), (-.130, .112), (-.112, .03)]
    top = Puff(cover, at=wing.at(0, 0, .036), dir=(.50, .70, -.68), face=(1, -.62, .20), thick=.056, rim=.014, bend=-34, cup=-.35)
    bird_wing(m, wing, Skin(BLUE, wing.fill(DEEP, [(p[0], p[1] + .016) + tuple(p[2:]) for p in cover], sides='front', alpha=.85),
                            wing.line(DEEP, [(.026, .35), (.030, .27), (.036, .20)], .0075, taper=True),
                            wing.line(DEEP, [(-.046, .34), (-.034, .26), (-.022, .19)], .0075, taper=True),
                            wing.line(WHITE, [(.098, .29), (.082, .392), (.062, .420)], .010),
                            wing.line(WHITE, [(.006, .395), (-.014, .434), (-.032, .41)], .010),
                            wing.line(WHITE, [(-.074, .368), (-.094, .370), (-.104, .33)], .009)), tris=250)
    t = top.part('wingtop.L', Skin(BLUE, top.line(WHITE, [(-.088, .02), (-.03, -.022), (.04, -.026), (.098, .03)], .010),
                                   top.line(SHADE, [(.120, .10), (.122, .19), (.096, .240)], .010),
                                   top.line(DEEP, [(.054, .204), (.060, .155), (.054, .10)], .0075, taper=True),
                                   top.line(DEEP, [(-.022, .190), (-.010, .145), (-.010, .09)], .0075, taper=True),
                                   top.line(DEEP, [(-.088, .148), (-.070, .112), (-.060, .07)], .0070, taper=True),
                                   top.line(WHITE, [(.036, .224), (.016, .232), (.0, .222)], .007),
                                   top.line(WHITE, [(-.042, .196), (-.06, .200), (-.076, .182)], .007),
                                   top.line(WHITE, [(-.106, .14), (-.120, .112), (-.114, .08)], .007)), bone='wing.L', tris=220)
    _, y, _ = wing.local(t.v)
    f = smoothstep(.5 - .16, .5 + .16, np.asarray(y) / wing.len)
    t.w = {'wing.L': (1 - f).astype(F32), 'wing.tipL': f.astype(F32)}
    add_lr(m, t)

    m.add(feather_fan((-.010, .180, .375), n=3, spread=60, length=.440, width=.066,
                      aim=(-.21, .75, .63), face=(0, -.64, .77), stagger=.012, twist=10, thick=.046, rim=.012,
                      bend=10, shrink=.16, name='tail', tris=110,
                      outline=lambda L: [(.024, 0), (.050, L * .30), (.064, L * .66), (.048, L * .89), (.020, L * .985), (0, L)],
                      skin=lambda i, f, length: Skin(BLUE, f.along(WHITE, .58, .92),
                                                     f.fill(SHADE, [(-.045, .02), (.045, .02), (.040, .42 * length), (0, .66 * length, 1), (-.040, .42 * length)], alpha=.8))))
    m.add(bird_foot((.118, .006, 0), size=.158, r=.0255, leg_r=.029, knee=(.113, .027, .185),
                    toes=3, spread=36, yaw=10, back=True, col=FOOT, bone='leg.L', toe_bone='toe.L',
                    tris=190, island=True, name='foot.L'), both=True)
    tex_dense(m, {'tail*': .5, 'foot*': .45, 'ear*': .6, 'wing*': .7, 'beak*': .7, 'bill*': .5})

    # 飞：身子绕胯放平，翅膀转平张开（B 要给 body 骨头的头，给成脖子身子就会和腿脱开）
    W = Wing(wing.at(0, 0), wing.at(0, wing.len), np.asarray(wing.at(-.1, .2)) - wing.at(0, .2))
    B = np.array([0, 0, .19])
    hw = dict(hip=.22, height=.42, pitch=44, hover=.16, tail=-78, toes=18, tail_loc=(0, -.03, 0))
    fa = bird_air(W, flap=True, amp=46, tip_amp=30, base=12, legs=34, **hw)
    fg = bird_air(W, flap=False, base=14, legs=48, **dict(hw, pitch=50))

    def bump(u, a, b, c, d):
        return ss((u - a) / (b - a)) * ss((d - u) / (d - c))

    def open_wings(cw):
        # 出招、放招、高兴时翅膀真的张开（原来往里收，尖会陷进身侧）：从收着的姿势转到指定方向，k 是张开几成
        T = {'attack': ((.80, .50, .34), (0, .55, -.83), lambda u: bump(u, .12, .46, .60, .96)),
             'cast': ((.90, .26, -.10), (0, .75, -.66), lambda u: bump(u, .04, .32, .55, .98)),
             'happy': ((.92, .16, .30), (0, .75, -.66), lambda u: .5 - .5 * math.cos(4 * math.pi * u))}.get(cw.name)
        if not T:
            return
        still(cw, ['wing.L', 'wing.R', 'wing.tipL', 'wing.tipR'])
        for fr in range(1, cw.span + 2):
            k = T[2]((fr - 1) / cw.span)
            for s, b in ((1, 'L'), (-1, 'R')):
                ax, an = W.aim(s, T[0], T[1])
                cw.set(fr, 'wing.' + b, rot=[(ax, an * k)])
    return clips(m, {'fly': (18, True, lambda P, u: fa(P, u, B)), 'glide': (36, True, lambda P, u: fg(P, u, B))},
                 fix=open_wings, tol=(.011, .03))
