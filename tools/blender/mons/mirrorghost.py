# 镜子幽灵：浅蓝的脸斑一直连到双瓣下摆，紫色涡纹从两侧延伸到背后
from kit import *

GREY, ICE, PURPLE, INK = '#b1bfca', '#e6f3fc', '#8a5fb4', '#51345a'
MASK = [(0, .176), (.072, .103), (.133, .078), (.193, .142), (.185, .298),
        (.158, .432), (.218, .524), (.211, .604), (.181, .648, 1), (.181, .72),
        (.129, .777), (.076, .786), (0, .751)]
FIN = [(-.072, -.041), (-.066, .063), (-.025, .147), (.054, .214),
       (.09, .231), (.092, .164), (.112, .121), (.162, .107),
       (.143, .069), (.155, .034), (.183, .02), (.155, -.012), (.065, -.044)]
SHINE = [(-.023, .018), (.006, .112), (.058, .163), (.05, .102),
         (.101, .088), (.075, .069), (.124, .015), (.039, .024), (.009, .003)]
TAIL = [(0, .117, .168), (.109, .106, .142), (.218, .113, .126), (.304, .141, .151),
        (.351, .154, .22), (.401, .152, .252), (.441, .147, .235)]


def ripples(ctx, cur):
    x, y, z = ctx.pos.T
    # 将两侧波纹沿圆周展开，绕开手臂根部
    a = np.arctan2(abs(x), -y)
    dist = np.full(len(z), 1.)
    for angle, level, length, amp in [(1.61, .514, .46, .065), (1.57, .308, .47, -.058)]:
        u = (a-angle)/length
        v = z-level-amp*np.sin(u*3.6)
        dist = np.minimum(dist, np.hypot(v, .115*np.maximum(abs(u)-.84, 0))-.015)
    for angle, level, radius in [(1.26, .668, .012), (1.36, .609, .021), (1.69, .703, .022),
                                 (1.27, .42, .016), (1.53, .373, .013), (1.16, .241, .019),
                                 (1.09, .36, .012), (1.09, .717, .019)]:
        dist = np.minimum(dist, np.hypot((a-angle)*.225, z-level)-radius)
    # 背面用错开的斜涡和散点，避开中线对称
    for cx, cz, sign in [(-.097, .649, 1), (.096, .309, -1)]:
        u = (x-cx)/.119
        v = (z-cz) - sign*(.057*u - .044*np.sin(3.8*u))
        swirl = np.hypot(v, .16*np.maximum(abs(u)-.87, 0)) - .015
        dist = np.where(y > .06, np.minimum(dist, swirl), dist)
    t = smoothstep(.003, -.003, dist)[:, None]
    return cur*(1-t) + rgb(PURPLE)*t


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
            ear_soft=1.18, tail_wag=.92, arms_wide=True)
    m.bone('body', None, (0, 0, .127), (0, 0, .465))
    m.bone('head', 'body', (0, 0, .465), (0, 0, .886))
    m.bone('arm.L', 'body', (.183, -.049, .455), (.212, -.223, .304), both=True)
    m.bone('tail1', 'body', TAIL[0], TAIL[2])
    m.bone('tail2', 'tail1', TAIL[2], TAIL[5])
    c = Clay(k=.06)
    c.ell((0, 0, .643), (.268, .229, .249), bone='head', name='head')
    c.ell((0, -.058, .579), (.271, .211, .159), bone='head', name='chin')
    c.bean([(.089, 0, 0), (.174, .261, .218), (.254, .28, .227),
            (.441, .213, .177), (.604, 0, 0)], bone='body', name='torso')
    c.ell((.128, -.047, .14), (.135, .177, .14), bone='body', both=True, name='lobe.L', k=.044)
    skin = Skin(GREY, gradient('#919fba', axis=(0, 0, -1), lo=-.23, hi=-.01, alpha=.62),
                ripples, spots(PURPLE, [(.095, .20, .718, .023), (.137, .19, .666, .013),
                (-.116, .198, .352, .02), (-.154, .17, .31, .011), (.044, .209, .219, .015)],
                stretch=(1, 2, 1), both=False), strokes(PURPLE, [[(0, -.135, .798), (-.006, -.111, .839),
                           (.054, -.069, .841), (.093, -.032, .894), (.078, .043, .914)]],
                           w=.022, dir=(0, -1, 1), depth=.154, both=False),
                spots(PURPLE, [(.058, -.144, .816, .017), (.117, -.065, .85, .021)], stretch=(1, 2, 1)),
                patch(ICE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True)))
    body = m.add(c.build('body', skin, tris=2210, voxel=.008, face=False))
    face(m, body, style='bead', at=(0, -.235, .675), size=(.073, .096), gap=.106,
         iris='#866386', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=ICE)
    # 下眼睑向上弯，笑起来时两端稍微伸出眼角
    eyes_paint(m, painter=laughing_eye)
    m.add(face_draw(body, (0, -.269, .563), [
        ('fill', [(-.1, .043), (-.076, .05), (0, .035), (.081, .051), (.099, .033),
                  (.085, -.013), (.046, -.049), (-.012, -.06), (-.073, -.023)], INK),
        ('fill', [(-.019, -.042), (.009, -.018), (.066, -.012),
                  (.072, -.02), (.041, -.043), (.006, -.05)], '#b7deee')]))
    fin = Puff(FIN, at=(.16, -.027, .801), dir=(.231, .03, 1), face=(.43, -1, .04),
               thick=.098, rim=.018, cup=.065, bend=-13)
    m.bone('ear.L', 'head', fin.at(0, 0), fin.at(.064, .196), both=True)
    m.add(fin.part('ear.L', Skin(GREY, fin.fill('#d5edf7', SHINE), fin.edge('#90a3bb', .013)),
                   bone='ear.L', tris=390, relax=2), both=True)
    m.add(limb(body, [(.18, -.044, .445), (.246, -.111, .397), (.248, -.179, .326), (.208, -.229, .292)],
               r=[.053, .064, .06, .043], bone='arm.L', tris=267, skin=Skin(GREY,
               strokes(PURPLE, [[(.16, -.18, .366), (.215, -.205, .382), (.26, -.198, .361),
                                  (.31, -.167, .373)], [(.21, -.244, .333), (.237, -.238, .316),
                                  (.259, -.225, .295)]], w=.011, both=False, depth=.13))), both=True)
    tail = limb(body, TAIL, r=[.098, .092, .075, .061, .047, .032, .012],
                bones=['tail1','tail2'], skin=Skin(GREY, gradient(ICE, axis=(1, 0, 0), lo=.313, hi=.445),
                band_layer(PURPLE, (1, 0, .32), [(.357, .375), (.411, .429)])),
                tris=575, voxel=.006, reach=.032, until=.245, name='tail')
    m.add(tail)
    return m
