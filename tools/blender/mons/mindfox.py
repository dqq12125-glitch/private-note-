# 心灵狐：双层尖颊、紫靴、向上卷的白尾梢
from kit import *

FUR, MILK, STAR, INK = '#d699d8', '#faeafd', '#8d61b9', '#392635'
MASK = [(0, .469), (.13, .501), (.234, .551), (.309, .605, 1), (.232, .619, 1),
        (.303, .657, 1), (.18, .661), (.159, .731), (.113, .761), (.06, .747), (0, .641)]
TAIL = [(-.042, -.045), (-.099, .031), (-.116, .113), (-.054, .219), (-.081, .319),
        (-.048, .414), (.022, .484, 1), (.02, .437, 1), (.134, .468), (.209, .434, 1),
        (.146, .393), (.138, .324), (.168, .252, 1), (.202, .303, 1), (.234, .209),
        (.196, .132), (.135, .084, 1), (.219, .084, 1), (.14, .011), (.053, -.022)]


def boots(ctx, col):
    # 每只脚的分色线沿脚踝绕一圈，正前方抬一个尖
    x, y, z = ctx.pos.T
    a = np.arctan2(abs(x) - .14, np.where(y < 0, -.183, .243) - y)
    edge = .153 + .044 * (1 - abs(np.sin(a * 1.5))) ** 2
    t = aa_mask(z - edge, .003)[:, None]
    return col * (1 - t) + rgb(STAR) * t


def build():
    m = Mon('mindfox', gait='quad', habit='ear_flick', energy=1.06, ear_soft=.76, tail_wag=.83)
    quad_rig(m, hip=(0, .182, .346), chest=(0, -.16, .361), neck=(0, -.232, .497),
             top=(0, -.274, .858), legs=(.13, -.175, .206, .318),
             tail=[(.071, .313, .399), (.237, .515, .837)])
    c = Clay(k=.044)
    c.tube([(0, .22, .344), (0, .025, .325), (0, -.164, .355)],
           r=[.151, .148, .162], samples=10, bones=['body', 'spine2'], name='torso')
    c.ell((0, -.21, .382), (.168, .154, .182), bone='spine2', name='chest')
    c.tube([(0, -.205, .387), (0, -.24, .519)], r=[.148, .142], samples=5, bone='neck', name='neck')
    c.ell((.106, .204, .305), (.083, .119, .123), bone='leg.bl', both=True, name='hip.L')
    c.ell((0, -.27, .668), (.242, .202, .191), bone='head', name='head')
    c.ell((0, -.328, .598), (.257, .176, .115), bone='head', name='cheek')
    c.ell((0, -.444, .6), (.111, .068, .084), bone='head', name='snout')
    for i, z in enumerate((.591, .64)):
        lock(c, [(.171, -.352, z-.016), (.228, -.345, z-.011), (.306, -.336, z+.012)],
             .061, bone='head', both=True, tip=.007, name=f'fur{i}.L')
    pr = (.073, .087, .058)
    pf = leg(c, (.131, -.17, .345), (.14, -.188, 0), r=(.082, .052), paw=pr, bone='leg.fl')
    pb = leg(c, (.124, .208, .296), (.141, .24, 0), r=(.083, .05), paw=pr,
             knee=(.131, .267, .152), bone='leg.bl')
    skin = Skin(FUR, patch(MILK, shape='front', c=(0, -.3, 0), depth=.02,
                           poly=smooth_poly(MASK, sym=True)),
                patch(MILK, c=(0, -.297, .385), r=(.155, .162, .192)),
                star(STAR, (0, -.36, .353), size=.067, inner=.56), boots,
                strokes(INK, paw_toes(pf, pr) + paw_toes(pb, pr), w=.0058))
    body = m.add(c.build('body', skin, tris=2360, voxel=.011, face=False))
    face(m, body, style='bead', at=(0, -.463, .675), size=(.097, .12), gap=.114,
         iris='#775853', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=MILK)
    eyes_paint(m, iris='#624747', pupil=INK, rim=INK, iris_r=.81, look=(-.08, -.094))
    m.add(face_draw(body, (0, -.525, .606), [
        ('fill', [(-.031, .026), (0, .034), (.031, .026), (0, .002)], INK),
        ('oval', (0, .021, .021, .007), '#966298'),
        ('line', [(-.069, -.01), (-.053, -.027), (-.026, -.028), (0, -.019),
                  (.033, -.028), (.065, -.022), (.09, -.003)], .0085, INK),
        ('line', [(.08, -.003), (.09, -.001), (.099, -.006)], .007, INK)]))
    ear = Puff([(-.077, -.039), (-.096, .044), (-.054, .153), (.026, .278),
                (.054, .264), (.098, .127), (.094, .029), (.058, -.047)],
               at=(.152, -.248, .758), dir=(.314, .048, 1), face=(.46, -1, .048),
               thick=.115, rim=.018, cup=.19)
    m.bone('ear.L', 'head', ear.at(0, .02), ear.at(.015, .233), both=True)
    m.add(ear.part('ear.L', Skin(FUR,
          ear.fill(STAR, [(-.047, .046), (.027, .227, 1), (.067, .121), (.062, .033)], sides='front'),
          ear.fill('#6b448d', [(-.058, .052), (.027, .227, 1), (-.007, .128), (-.009, .043)], sides='front'),
          ear.line(INK, [(-.054, .039), (-.029, .135), (.026, .227)], .007, sides='front')),
          bone='ear.L', tris=268), both=True)
    brush = Puff(TAIL, at=(.084, .322, .406), dir=(.236, .337, 1), face=(.665, -.95, .1),
                 thick=.288, rim=.015, puff_w=.173, bend=2, size=1.119)
    snow = [(-.24, .657, 1), (-.15, .352), (-.052, .269, 1), (.001, .35, 1),
            (.077, .251, 1), (.083, .323, 1), (.183, .246, 1), (.289, .355), (.33, .659, 1)]
    m.add(brush.part('tail', Skin(FUR, brush.fill(MILK, snow),
                     brush.line('#aa6aa6', [(.174, .084), (.133, .064), (.081, .059)], .009)),
                     bone='tail1', tris=952))
    tex_dense(m, {'ear*': .85, 'tail': .94})
    return m
