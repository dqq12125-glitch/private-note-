# 冬喙鸟：冰蓝色的水鸟——从额头往后掠的五根大冠羽、橘色的眼罩（绕到耳后收成一个尖）和打结的领巾、带钩的灰喙、
# 雪白的脸和肚子、收在身侧的两节翅膀（能全张开飞、滑翔俯冲；出招时半张着举起来）、长长的尾羽、细细的灰脚
import math
from kit import *
from mons.songlet import Wings, lean, X, Y, Z
from mons._ride43 import ride_clips, steps
from mons._fly43 import Pose, ss
from mons._mon34 import face_dense, hair_lock, lift_lids, limit, on_skin, thin_decals, unfold, wrap_patch

BLUE, BLUE2, DEEP, PALE = '#93c9f2', '#62a3dc', '#3f7fbe', '#cdeaff'
WHITE, ORANGE, ORANGE2, INK = '#f5fbff', '#fa7a4c', '#cf5232', '#4a1c14'
BEAK, BEAK2, FOOT = '#94a2b0', '#6b7988', '#8c9bab'
# 肚子从正面看；脸和眼罩绕着头写成（沿头围走多远, 高度）：眼罩往后往上掠，到耳朵后面收成一个尖
BIB = [(0, .19), (.10, .22), (.155, .32), (.155, .43), (.115, .55), (.085, .65), (0, .66)]
FACE = [(0, .60), (.10, .60), (.18, .64), (.236, .71), (.252, .775), (.21, .83), (.10, .85), (0, .83)]
MASK = [(0, .796), (.030, .832), (.078, .874), (.135, .884), (.205, .878), (.268, .892), (.345, .935, 1), (.312, .862),
        (.255, .802), (.190, .760), (.125, .740), (.068, .742), (.030, .758), (0, .762)]
# 收着时翅膀长轴、面法线；张开后朝哪
D0, N0 = (.02, .81, -.58), (1, -.02, .007)
WING = Wings(D0, N0)
OUT, UP = (1, .14, .12), (0, -.28, 1)
TAIL_IN = (0, -.03, -.02)


def fly(turn, u):
    t = 2 * math.pi * u
    b = 2 * t
    pitch = .86 + .04 * math.sin(b)
    lean(turn, pitch, .20 - .03 * math.sin(b - .5))
    turn('head', (X, -pitch * .84 - .03 * math.sin(b - .6)))
    turn('tail1', (X, -.52 + .14 * math.sin(b - 1.3)), loc=TAIL_IN)
    WING.pose(turn, OUT, UP, flap=.12 + .66 * math.sin(b), tip=.46 * math.sin(b - 1.15), pitch=pitch * .9, scale=1.5)
    for side in ('L', 'R'):                                  # 腿往后收在尾巴底下，脚掌也往后放平
        turn('leg.' + side, (X, 1.12 + .05 * math.sin(b - .9)), loc=(0, .02, .03))
        turn('toe.' + side, (X, .75))


def glide(turn, u):
    # 滑翔也当俯冲用：身子放平，翅膀微微后掠
    t = 2 * math.pi * u
    pitch = 1.02 + .02 * math.sin(t - .5)
    lean(turn, pitch, .20 + .016 * math.sin(t))
    turn('head', (X, -pitch * .82))
    turn('tail1', (X, -.62 + .03 * math.sin(t - 1.4)), loc=TAIL_IN)
    WING.pose(turn, (1, .28, .12), UP, flap=.18 + .045 * math.sin(t - .8), tip=.12 + .06 * math.sin(t - 1.6),
              pitch=pitch * .9, scale=1.55)
    for side in ('L', 'R'):
        turn('leg.' + side, (X, 1.16), loc=(0, .02, .03))
        turn('toe.' + side, (X, .75))


def open_wings(cw):
    """出招、放本事、高兴：翅膀离开身子半张着举起来，不会往身体里折、也不会在背后交叉"""
    if cw.name in ('run', 'walk', 'faint'):                  # 跑、走只轻轻张合；倒下时贴着身子，不会往肚子里折
        for b in ('wing.L', 'wing.R', 'wing.tipL', 'wing.tipR'):
            limit(cw, b, total={'run': 9, 'walk': 7, 'faint': 5}[cw.name])
    if cw.name not in ('attack', 'cast', 'happy'):
        return
    for b in ('wing.L', 'wing.R', 'wing.tipL', 'wing.tipR'):
        cw._data.pop(b, None)
    n = cw.span
    for f in range(1, n + 2):
        u = (f - 1) / n
        e = ss(u / .22) * (1 - ss((u - .74) / .26))
        if cw.name == 'attack':                              # 先举高，往前扑的时候往下一拍
            hit = ss((u - .38) / .14) * (1 - ss((u - .62) / .2))
            flap, tip, op = .80 - .75 * hit, .25 - .5 * hit, .66 + .16 * hit
        elif cw.name == 'cast':
            flap, tip, op = .62 + .16 * math.sin(4 * math.pi * u), .22 + .16 * math.sin(4 * math.pi * u - .9), .72
        else:
            flap, tip, op = .55 + .42 * math.sin(6 * math.pi * u), .30 * math.sin(6 * math.pi * u - .9), .66
        WING.pose(Pose(cw, f), OUT, UP, flap=flap * e, tip=tip * e, open_=op * e, scale=1 + .22 * e)


def hero_eye(side=1, size=128, aa=4):
    """英气的眼睛：上边被一道粗眼线压平，往喙那边斜下去；眼珠大、浅蓝绿，瞳孔小，一个白点"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa)
    s = 1. if side >= 0 else -1.
    slope, cut = -.02, .27
    lid = cv.sd_halfplane(0., cut, -s * slope, 1.)
    eye = cv.sub(cv.sd_ellipse(s * .02, -.10, .80, .74), -lid, k=.03)
    cv.fill(eye, '#f2fbff')
    cv.push_clip(eye)
    cx, cy, rx, ry = -s * .04, -.09, .61, .68
    ir = cv.sd_ellipse(cx, cy, rx, ry)
    cv.fill(ir, '#4aa2bf')
    cv.push_clip(ir)
    cv.fill(cv.sd_ellipse(cx, cy + ry * .75, rx * 1.1, ry * .72), '#2f7f9e', soft=.05)
    cv.fill(cv.sd_ellipse(cx, cy - ry * .66, rx * .72, ry * .34), '#a5e2ee', soft=.04)
    cv.pop_clip()
    cv.stroke(ir, '#1d5a74', width=.06)
    cv.fill(cv.sd_ellipse(cx, cy + .06, .22, .30), '#10394c')
    cv.fill(cv.sd_ellipse(cx + .19, .14, .165, .185), '#ffffff')
    cv.pop_clip()
    cv.stroke(eye, INK, width=.07)
    y = lambda x: cut + s * slope * x
    a, b = (-.80, .90) if s > 0 else (-.90, .80)
    cv.stroke_curve([(a, y(a)), (0., y(0.) + .03), (b, y(b))], '#32120d', w0=.27, w1=.27, taper=.35, samples=16)
    return cv.render()


def scarf(m):
    from kit.parts import _sweep_rings
    from kit.base import Part
    A = np.linspace(0, 2 * math.pi, 18, endpoint=False); B = np.linspace(0, 2 * math.pi, 6, endpoint=False) + .5
    rings = [[(math.sin(a) * (.132 + .034 * math.cos(b)), -.105 - math.cos(a) * (.128 + .034 * math.cos(b)),
               (.655 - .028 * math.cos(a)) + .046 * math.sin(b)) for b in B] for a in A]
    V, F, UV = _sweep_rings(rings, closed_u=True)
    fold = [[(sx * .055, -.262, .625), (sx * .10, -.225, .640), (sx * .145, -.150, .655)] for sx in (1, -1)]
    m.add(Part('scarf', V, F, Skin(ORANGE, gradient(ORANGE2, axis=(0, 0, -1), lo=-.625, hi=-.585),
                                   strokes(ORANGE2, fold, w=.006, both=False)), bone='body', uv=UV))
    k = Clay(k=0)
    k.ell((0, -.286, .604), (.044, .036, .042), bone='body', name='knot')
    m.add(k.build('knot', Skin(ORANGE, strokes(ORANGE2, [[(.004, -.322, .622), (-.006, -.326, .600), (.004, -.320, .575)]], w=.005, both=False)),
                  tris=70, voxel=.008, face=False))
    # 两片叶子一样的巾角：从结里长出来，往两边撇
    for nm, sx, ln, tw in (('flap.L', 1, .185, .62), ('flap.R', -1, .170, -.70)):
        f = Puff([(-.016, 0), (.016, 0), (.046, ln * .42), (.042, ln * .70), (.006 * sx, ln, 1), (-.042, ln * .70), (-.046, ln * .42)],
                 at=(sx * .020, -.290, .590), dir=(tw, .30, -1), face=(sx * .14, -1, -.27), thick=.030, rim=.009, bend=-6)
        m.add(f.part(nm, Skin(ORANGE, f.edge(ORANGE2, .008), f.line(ORANGE2, [(0, .02), (.004, ln * .62)], .005)), bone='body', tris=76))


def bill(m, body):
    """灰喙：上喙长、往下勾，颜色浅一点；中间一道深色嘴缝，嘴角往后翘；两个小鼻孔"""
    c = Clay(k=.004)
    c.tube([(0, -.255, .772), (0, -.325, .772), (0, -.372, .752), (0, -.392, .712)], r=[.040, .034, .024, .006], ry=[.066, .050, .028, .006],
           up=(0, 0, 1), bone='head', name='upper')
    c.tube([(0, -.255, .735), (0, -.315, .728), (0, -.358, .722)], r=[.030, .022, .008], ry=[.054, .038, .010], up=(0, 0, 1), bone='head',
           name='lower')
    gap = on_skin(c, [(x, y, z) for x, y, z in ((.062, -.262, .756), (.055, -.298, .747), (.040, -.335, .742), (.020, -.366, .734), (0, -.380, .728))])
    m.add(c.build('beak', Skin(BEAK, prim_color([c.prim_id('lower')], BEAK2), gradient('#b3c0cb', axis=(0, 0, 1), lo=.785, hi=.812),
                               strokes(INK, [gap], w=.0065), strokes(INK, [on_skin(c, [(.022, -.318, .800), (.026, -.306, .800)])], w=.007)),
                  tris=230, voxel=.006, face=False))


def build():
    m = Mon('winterbeak', tex_size=480, gait='bird', energy=1.0, habit='look', attack_style='lunge',
            level_feet=('idle', 'walk', 'run', 'attack', 'cast', 'hit', 'happy'), ear_soft=.6, tail_wag=.6)
    m.bone('body', None, (0, 0, .22), (0, -.07, .62))
    m.bone('head', 'body', (0, -.07, .62), (0, -.13, .98))
    m.bone('leg.L', None, (.10, -.01, .26), (.115, -.035, 0), both=True)
    m.bone('toe.L', 'leg.L', (.115, -.035, 0), (.115, -.16, 0), both=True)
    m.bone('tail1', 'body', (0, .15, .33), (0, .50, .21))
    c = Clay(k=.04)
    c.ell((0, .005, .39), (.185, .20, .205), bone='body', name='belly')
    c.ell((0, -.06, .50), (.16, .16, .16), bone='body', name='chest')
    c.tube([(0, -.07, .55), (0, -.11, .72)], r=[.12, .115], bones=['body', 'head'], name='neck')
    c.ell((0, -.125, .815), (.175, .17, .165), bone='head', name='head')
    c.ell((0, -.16, .755), (.155, .145, .105), bone='head', k=.04, name='chin')
    c.ell((.092, .0, .245), (.07, .08, .095), bone='leg.L', k=.026, both=True, name='thigh.L')
    front = [c.prim_id(n) for n in ('belly', 'chest', 'neck', 'head', 'chin')]
    hd = [c.prim_id(n) for n in ('head', 'chin', 'neck')]
    wide = lambda P: smooth_poly(P, sym=True)
    # 胸口正中三个尖的羽毛纹
    W = ((-.092, .425), (-.080, .372), (-.054, .340), (-.040, .385), (-.022, .338), (.004, .312), (.024, .362), (.044, .330), (.072, .340),
         (.092, .398))
    chest = [tuple(map(float, c.surface((x, -.02, z), (0, -1, 0))[0])) for x, z in W]
    skin = Skin(BLUE, gradient(BLUE2, axis=(0, 0, -1), lo=-.42, hi=-.18, alpha=.6),
                patch(WHITE, shape='front', c=(0, 0, 0), poly=smooth_poly(BIB, sym=True), depth=.02, prim=front),
                wrap_patch(WHITE, wide(FACE), (0, -.125), .172, prim=hd),
                wrap_patch(ORANGE, wide(MASK), (0, -.125), .172, prim=hd, edge_col=ORANGE2, edge_w=.007),
                strokes('#8fa9c4', [chest], w=.007, both=False),
                # 后脖子到背上三排浅色的羽毛弧
                strokes(DEEP, [[(0, .19, z + .0), (.05, .185, z + .012), (.095, .16, z + .04)] for z in (.36, .43, .50)],
                        w=.006, dir=(0, 1, 0), depth=.12))
    body = m.add(c.build('body', skin, tris=1250, face=False))
    face(m, body, style='bead', at=(0, -.29, .822), size=(.104, .096), gap=.094, iris='#63b4e2', pupil='#15354c',
         rim=INK, mouth=None, cheek=None, skin_col=ORANGE)
    eyes_paint(m, hero_eye)
    bill(m, body)
    # 冠羽：从额头沿头顶中线排下来，三根大的两根小的，一根根都往后掠
    m.bone('ear.L', 'head', (0, -.13, .95), (0, .02, 1.12))
    for i, (y, z, L, a0, a1, tw, w, fx) in enumerate(((-.215, .915, .25, 76, 40, -.95, .054, -.35), (-.165, .945, .31, 70, 34, .10, .062, .55),
                                                      (-.110, .955, .27, 56, 22, 1.05, .056, .60), (-.060, .945, .20, 44, 12, -.34, .044, -.45),
                                                      (-.015, .915, .17, 26, 0, .36, .040, .45))):
        P = [np.array([0., y, z - .035])]
        for t in np.linspace(0, 1, 6)[1:]:
            a = math.radians(a0 + (a1 - a0) * t)
            P.append(P[-1] + np.array([tw * .58 * t, math.cos(a), math.sin(a)]) * (L + .035) / 5)
        hair_lock(m, f'crest{i}', P, w, .036, (fx, -.75, .30), 'ear.L', BLUE, edge=(PALE, .010), root=BLUE2, n=7,
                  prof=(.60, .92, 1., .86, .52, 0.), dense=.8)
    scarf(m)
    # 翅膀：肩头圆，往后三层飞羽，尖上分叉
    wing = Puff([(-.05, -.05), (.045, -.055), (.11, .03), (.125, .13), (.11, .23), (.085, .29, 1), (.055, .27),
                 (.05, .385, 1), (.012, .34), (-.012, .465, 1), (-.052, .36, 1), (-.082, .41, 1), (-.112, .28),
                 (-.115, .15), (-.095, .04)],
                at=(.196, -.085, .525), dir=D0, face=N0, thick=.075, rim=.015, bend=-5, cup=-.10, size=1.08)
    bird_wing(m, wing, Skin(BLUE, wing.fill(BLUE2, [(-.13, .12), (-.105, .185), (-.075, .205), (-.045, .150), (-.020, .220), (.015, .235),
                                                      (.045, .170), (.070, .225), (.100, .225), (.135, .13), (.16, .52), (-.16, .52)]),
                            wing.edge(DEEP, .010, alpha=.8),
                            wing.line(PALE, [(-.075, .06), (-.050, .0), (.0, -.022), (.045, -.012)], .013),
                            *[wing.line(DEEP, p, .007) for p in ([(.045, .19), (.066, .25), (.066, .30)], [(-.045, .17), (-.030, .28), (-.036, .37)],
                                                                 [(-.010, .235), (.012, .30), (.016, .35)],
                                                                 [(-.128, .125), (-.105, .185), (-.075, .205), (-.045, .150)],
                                                                 [(-.045, .150), (-.020, .220), (.015, .235), (.045, .170)],
                                                                 [(.045, .170), (.070, .225), (.100, .225), (.130, .14)])],
                            ), wrist=.48, tris=320)
    m.add(feather_fan((0, .165, .345), n=3, spread=34, length=.40, width=.068, aim=(0, 1, -.33), face=(0, .25, 1),
                      stagger=.025, twist=6, thick=.038, rim=.011, shrink=.16, name='tail', tris=150,
                      skin=lambda i, f, length: Skin(BLUE, f.edge(DEEP, .01), f.along(PALE, .72, 1.0),
                                                     f.line(DEEP, [(0, .03), (0, .7 * length)], .005))))
    m.add(bird_foot((.115, -.035, 0), size=.12, r=.018, leg_r=.022, knee=(.098, -.012, .23), toes=3, spread=36, yaw=10,
                    back=True, col=FOOT, claw='#4b5662', bone='leg.L', toe_bone='toe.L', tris=190,
                    name='foot.L'), both=True)
    tex_dense(m, {'body': .9, 'wing*': .8, 'scarf': .7, 'knot': .7, 'flap*': .7, 'foot*': .6, 'beak': 1.2, 'tail*': .7})
    face_dense(m)
    lift_lids(m, 1.08, .002)
    thin_decals(m)
    unfold(m)
    return ride_clips(m, {'fly': (18, True, steps(18, 9), fly), 'glide': (36, True, steps(36, 6), glide)}, fix=open_wings)
