# 小枝虫，柔软的嫩芽色身子，后背三道树皮色尖纹
from kit import *

GREEN, MILK, INK, BROWN = '#9ec547', '#eff6dc', '#452319', '#70433a'
MASK = [(0, .097), (.109, .121), (.146, .205), (.127, .413),
        (.19, .512), (.185, .564), (.163, .582, 1), (.155, .671),
        (.115, .705), (.063, .686), (.032, .636), (0, .621)]


def stripes(ctx, cur):
    x, y, z = ctx.pos.T
    # 条纹顺着背面向两侧抱拢，在腿根上方收尖
    for y0, end, w in [(.076, .345, .036), (.211, .275, .041), (.346, .214, .035)]:
        t = np.clip((z-end)/.141, 0, 1)
        d = abs(y-y0+.059*(1-t)**1.65) - w*t**.64
        a = smoothstep(.004, -.004, d)*smoothstep(end, end+.009, z)*smoothstep(.555, .51, z)
        cur = mix(cur, BROWN, a[:, None])
    return cur


def build():
    m = Mon('twigling', gait='quad', habit='ear_flick', ear_soft=1.24, energy=1.06, tail_wag=.72, plant=True)
    horn = [(.078, -.273, .757), (.092, -.305, .856), (.131, -.336, .931), (.182, -.358, .974)]
    quad_rig(m, hip=(0, .157, .263), chest=(0, -.13, .372), neck=(0, -.172, .462),
             top=(0, -.191, .802), legs=(.134, -.116, .177, .195),
             ears=(horn[0], horn[-1]), tail=[(0, .235, .245), (-.145, .487, .178)])
    m.bone('arm.L', 'spine2', (.165, -.176, .391), (.187, -.283, .266), both=True)
    c = Clay(k=.059)
    c.ell((0, .084, .264), (.208, .271, .184), bone='body', name='rump')
    c.tube([(0, .199, .246), (-.077, .357, .214), (-.145, .487, .178)],
           r=[.146, .101, .037], bones=['body', 'tail1'], name='tail')
    c.ell((0, -.105, .339), (.211, .217, .25), bone='spine2', name='chest')
    c.ell((0, -.183, .608), (.222, .208, .202), bone='head', name='head')
    c.ell((0, -.249, .536), (.224, .18, .115), bone='head', name='cheeks', k=.044)
    for y, b in [(-.116, 'leg.fl'), (.177, 'leg.bl')]:
        c.tube([(.134, y, .188), (.139, y, .113), (.139, y-.008, .056)],
               r=[.076, .071, .055], bone=b, both=True, name=b, k=.026, crease=.27)
    skin = Skin(GREEN, gradient('#86a23e', axis=(0, 0, -1), lo=-.29, hi=-.025, alpha=.72),
                stripes, patch(MILK, shape='front', c=(0, -.121, 0), depth=None,
                               poly=smooth_poly(MASK, sym=True), prim=[c.prim_id(n) for n in ('head', 'cheeks', 'chest')]),
                spots('#d4e981', [(0, -.303, .765, .032)], stretch=(1, 1, .6), both=False))
    body = m.add(c.build('body', skin, tris=2710, face=False, voxel=.009))
    m.add(limb(body, [(.162, -.17, .39), (.216, -.217, .335), (.207, -.263, .279),
                      (.186, -.281, .264)], r=[.054, .059, .055, .04], skin=Skin(GREEN),
               bone='arm.L', tris=252, reach=.021), both=True)
    m.add(limb(body, horn, r=[.014, .014, .025, .022], bone='ear.L', name='antenna.L', voxel=.004,
               skin=Skin(BROWN, gradient('#966252', axis=(0, 0, 1), lo=.87, hi=1, alpha=.61)),
               tris=291, reach=.009), both=True)
    face(m, body, style='bead', at=(0, -.361, .627), size=(.057, .087), gap=.106,
         iris='#80402a', pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=MILK)
    m.add(face_draw(body, (0, -.43, .562), [
        ('line', [(-.048, .008), (-.026, -.008), (.002, -.016), (.03, -.008), (.046, .009)], .011, INK)]))
    return m
