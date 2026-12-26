# 镜子幽灵：浅蓝的脸斑一直连到一大一小两瓣下摆，下摆一口气甩成尾巴，紫色涡纹从两侧爬到背后
from kit import *
from kit.anim import _ClipWriter
from mons._oldc import wrap_marks, arms_out, floor
import numpy as np

GREY, ICE, PURPLE, INK, SHADE = '#b3c0c9', '#e6f3fc', '#8558b5', '#51345a', '#8fa0b0'
# 脸斑和肚皮连成一片：下面左小右大两瓣（从原画的角度换算回正面）
MASK = [(-.012, .196, 1), (.028, .132), (.092, .084), (.165, .092), (.212, .165), (.206, .29), (.158, .425),
        (.216, .52), (.212, .60), (.181, .648, 1), (.181, .72), (.129, .775), (.076, .784), (0, .75),
        (-.076, .784), (-.129, .775), (-.181, .72), (-.181, .648, 1), (-.212, .60), (-.216, .52), (-.155, .425),
        (-.186, .30), (-.170, .205), (-.125, .152), (-.080, .150), (-.042, .172)]
FIN = [(-.072, -.041), (-.066, .063), (-.025, .147), (.054, .214),
       (.09, .231), (.092, .164), (.112, .121), (.162, .107),
       (.143, .069), (.155, .034), (.183, .02), (.155, -.012), (.065, -.044)]
SHINE = [(-.023, .018), (.006, .112), (.058, .163), (.05, .102),
         (.101, .088), (.075, .069), (.124, .015), (.039, .024), (.009, .003)]
# 尾巴：从大瓣里头就开始，越走越细，尖往上翘
TAIL = [(.100, .030, .160), (.190, .100, .164), (.275, .140, .174), (.345, .160, .208), (.392, .168, .244), (.428, .172, .252)]


def hem_shade(ctx, cur):
    """下摆一圈深一点的边，上沿跟着两瓣起伏（尾巴底下也有）"""
    x, y, z = [np.asarray(v, float) for v in ctx.pos.T]
    top = .118 + .030*np.sin((x + .35*y)*17 + 1.1) + .035*smoothstep(.17, .36, x)
    t = smoothstep(.004, -.004, z - top)[:, None]
    return cur*(1 - t) + rgb(SHADE)*t


def marks():
    side = [(.020, [(57, .496), (70, .530), (79, .572), (93, .600), (103, .650), (98, .700), (108, .748)]),      # 肩后那一道，弯着往上爬到耳朵后面
            (.017, [(92, .474), (80, .455), (82, .424), (97, .428)]),            # 半圈钩
            (.020, [(104, .404), (94, .354), (74, .314), (73, .273), (88, .268), (108, .300)])]        # 大弯
    dots = [(68, .668, .012, 1.2), (66, .612, .016, 1.3), (84, .705, .015, 1.2), (110, .600, .013), (87, .512, .016), (64, .428, .013), (84, .372, .013), (60, .228, .018, 1.2)]
    lines = side + [(w, [(-a, z) for a, z in p]) for w, p in side]
    dots = dots + [(-a, *r) for a, *r in dots]
    # 背上：一条从头顶弯弯曲曲流到下摆的主干，两边轮着分岔（横着摆的弯线两两一对，远看会像一张脸）
    lines += [(.021, [(176, .850), (190, .795), (171, .735), (189, .672), (175, .610)]), (.021, [(175, .610), (170, .575), (188, .525), (173, .462), (187, .400)]),
              (.020, [(187, .400), (190, .370), (170, .322), (178, .262), (194, .236)]),
              (.017, [(171, .735), (152, .752), (140, .795)]), (.017, [(189, .672), (208, .690), (219, .735)]),
              (.017, [(172, .580), (150, .598), (138, .650)]), (.018, [(187, .525), (206, .545), (221, .600)]),
              (.018, [(173, .462), (152, .474), (134, .520)]), (.018, [(188, .385), (208, .405), (224, .458)]),
              (.018, [(171, .322), (150, .338), (132, .392)]), (.016, [(194, .236), (212, .252), (224, .300)])]
    dots += [(152, .688, .014), (207, .630, .013), (149, .536, .012), (209, .478, .014), (146, .418, .012), (206, .340, .013), (150, .270, .015), (119, .636, .014), (242, .560, .014), (118, .465, .013), (238, .372, .013), (124, .250, .013)]
    return wrap_marks(PURPLE, lines, dots, R=.24)


def laughing_eye(side, size):
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=4)
    eye = cv.sd_ellipse(0, 0, .812, .86)
    lid = cv.sd_ellipse(side*.19, -1.27, 1.38, .784)
    cv.fill(cv.sub(eye, lid), INK)
    cv.push_clip(cv.sub(eye, lid))
    cv.fill(cv.sd_ellipse(.04, -.44, .48, .22), '#76537e')
    cv.fill(cv.sd_ellipse(-.204, .346, .257, .256), '#ffffff')
    cv.fill(cv.sd_ellipse(.36, -.17, .094, .076), '#ffffff')
    cv.pop_clip()
    cv.push_clip(eye)
    cv.stroke(lid, INK, width=.074)
    cv.pop_clip()
    return cv.render()


def build():
    m = Mon('mirrorghost', gait='float', hover=.105, habit='look', energy=.93,
            ear_soft=1.18, tail_wag=.92)
    m.bone('body', None, (0, 0, .127), (0, 0, .465))
    m.bone('head', 'body', (0, 0, .465), (0, 0, .886))
    m.bone('arm.L', 'body', (.176, -.040, .445), (.200, -.215, .292), both=True)
    m.bone('tail1', 'body', TAIL[1], TAIL[3])
    m.bone('tail2', 'tail1', TAIL[3], TAIL[5])
    c = Clay(k=.06)
    c.ell((0, 0, .643), (.266, .229, .247), bone='head', name='head')
    c.ell((0, -.062, .579), (.273, .211, .159), bone='head', name='chin')
    c.bean([(.105, 0, 0), (.19, .247, .205), (.26, .268, .220),
            (.441, .220, .180), (.604, 0, 0)], bone='body', name='torso')
    c.ell((-.150, -.050, .195), (.108, .150, .115), bone='body', name='lobe.s', k=.040)      # 小瓣：短一截
    c.ell((.062, -.040, .148), (.168, .170, .148), bone='body', name='lobe.b', k=.040)      # 大瓣：垂到地
    c.ell((-.02, .085, .185), (.215, .120, .120), bone='body', name='lobe.h', k=.055)       # 背后把缺口补平，只剩一条顺着走的下摆
    c.tube(TAIL, r=[.105, .100, .078, .050, .030, .012], bones=['body', 'tail1', 'tail2'], name='tail', k=.060)
    front = [c.prim_id(n) for n in ('head', 'chin', 'torso', 'lobe.s', 'lobe.b')]
    skin = Skin(GREY, hem_shade, marks(),
                strokes(PURPLE, [[(-.052, -.130, .826), (-.020, -.128, .812), (.010, -.106, .838), (.052, -.070, .852), (.088, -.032, .888), (.074, .043, .905)],
                                 [(-.020, -.128, .812), (-.030, -.150, .782)], [(.010, -.106, .838), (-.012, -.060, .872), (-.050, -.02, .885)]],
                        w=.018, dir=(0, -1, 1), depth=.13, both=False),
                spots(PURPLE, [(-.095, -.140, .795, .017), (-.090, -.080, .858, .016), (.046, -.146, .800, .016), (.128, -.090, .824, .025)], stretch=(1.2, 2, 1), both=False),
                strokes(PURPLE, [[(.352, .10, .262), (.346, .08, .232), (.334, .08, .205)]], w=.012, dir=(0, -1, 0), depth=.12, both=False),
                strokes(PURPLE, [[(.352, .22, .262), (.346, .24, .232), (.334, .24, .205)]], w=.012, dir=(0, 1, 0), depth=.12, both=False),
                patch(ICE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK), prim=front),
                strokes('#b9d6df', [[(-.052, -.2, .455), (0, -.21, .434), (.052, -.2, .455)]], w=.010, depth=.09, both=False))
    body = c.build('body', skin, tris=2700, voxel=.008, face=False)
    # 脸那一片整块跟着头：俯身飞、低头放招时嘴巴里的舌头不会裂
    pin_bone(body, 'head', lambda P: smoothstep(.478, .522, P[:, 2])*smoothstep(-.10, -.16, P[:, 1]))
    m.add(body)
    face(m, body, style='bead', at=(0, -.235, .672), size=(.073, .096), gap=.106,
         iris='#866386', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=ICE)
    # 下眼睑向上弯，笑起来时两端稍微伸出眼角
    eyes_paint(m, painter=laughing_eye)
    m.add(face_draw(body, (0, -.269, .563), [
        ('fill', [(-.1, .043), (-.076, .05), (0, .035), (.081, .051), (.099, .033),
                  (.085, -.013), (.046, -.049), (-.012, -.06), (-.073, -.023)], INK),
        ('fill', [(-.019, -.042), (.009, -.018), (.066, -.012),
                  (.072, -.02), (.041, -.043), (.006, -.05)], '#b7deee')], offset=.0042))
    fin = Puff(FIN, at=(.16, .000, .801), dir=(.231, .03, 1), face=(.43, -1, .04),
               thick=.056, rim=.013, cup=.065, bend=-13)
    m.bone('ear.L', 'head', fin.at(0, 0), fin.at(.064, .196), both=True)
    m.add(fin.part('ear.L', Skin(GREY, fin.fill('#d5edf7', SHINE), fin.edge('#90a3bb', .013)),
                   bone='ear.L', tris=370, relax=2), both=True)
    # 手是尖尖的鳍，不是拳头套
    m.add(limb(body, [(.172, -.036, .437), (.238, -.088, .385), (.246, -.156, .322), (.214, -.214, .282)],
               r=[.046, .056, .048, .024], bone='arm.L', tris=267, skin=Skin(GREY,
               strokes(PURPLE, [[(.178, -.160, .372), (.215, -.180, .388), (.250, -.165, .366), (.290, -.120, .374)],
                                [(.205, -.222, .336), (.226, -.214, .322), (.236, -.200, .296)]], w=.013, both=False, depth=.13),
               spots(PURPLE, [(.270, -.045, .416, .014)], both=False))), both=True)
    clip_tweak(m, arms_out(goal=(.88, -.36, .30), full=55))
    clip_tweak(m, lie_down)
    return clip_tweak(m, flight)


def lie_down(cw):
    """倒下时尾巴往身后翘开，别拿尾巴尖把身子撑在半空"""
    if cw.name != 'faint': return
    for f in range(8, cw.span + 2):
        k = float(smoothstep(8, 23, f))
        add_turn(cw, 'tail1', f, (0, 0, 1), 62*k); add_turn(cw, 'tail1', f, (0, 1, 0), -38*k)
        add_turn(cw, 'tail2', f, (0, 0, 1), 30*k); add_turn(cw, 'tail2', f, (0, 1, 0), -14*k)
    floor(cw, range(20, cw.span + 2), exact=[23] + list(range(29, cw.span + 2)))


X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


def turn(a, f, bone, *rots, **kw):
    """第 f 帧把 bone 按几个（世界轴, 角度）依次转"""
    a.set(f, bone, rot=[(ax, np.radians(d)) for ax, d in rots], **kw)


def flight(cw):
    if cw.name != 'happy':
        return
    a = _ClipWriter(cw.info, 'fly', 30, loop=True)
    for f in range(1, 32):
        p = (f-1) * np.pi / 15                                       # 一圈 1 秒
        a.set(f, 'root', loc=(0, 0, .2 + .045*np.sin(p)))
        turn(a, f, 'body', (X, 42 + 6*np.sin(p-.9)))
        turn(a, f, 'head', (X, -30 - 5*np.sin(p-1.3)))
        # 尾巴原来甩在一边：飞起来转到身后拖着，再一节慢一节地摆
        turn(a, f, 'tail1', (Z, 40 + 14*np.sin(p-1.2)), (X, -26 + 8*np.sin(p-1.0)))
        turn(a, f, 'tail2', (Z, 12 + 22*np.sin(p-2.2)), (X, -10 + 9*np.sin(p-2.0)))
        for s, k in [(1, 'L'), (-1, 'R')]:
            turn(a, f, 'arm.'+k, (X, 30 + 14*np.sin(p-.8)), (Y, -s*(36 + 18*np.sin(p-.4))))
            turn(a, f, 'ear.'+k, (Y, s*(20 + 34*np.sin(p))), (Z, s*(18 + 10*np.cos(p))), (X, -14))
    a.commit()
