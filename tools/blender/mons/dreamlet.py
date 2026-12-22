# 梦梦团：梨形软身，额前一对白角，后面两枚向内盘起的卷角
from kit import *

FUR, MILK, STAR, INK = '#d598d8', '#f8e6f9', '#9063b8', '#402831'
BIB = [(0, .157), (.168, .181), (.245, .239), (.288, .347), (.248, .439),
       (.221, .471, 1), (.252, .54), (.234, .64), (.165, .698), (.089, .691), (0, .652)]


def build():
    m = Mon('dreamlet', gait='hop', plant=True, energy=.87, ear_soft=.86, habit='ear_flick', tail_wag=.85)
    m.bone('body', None, (0, 0, .127), (0, 0, .48))
    m.bone('head', 'body', (0, 0, .48), (0, 0, .89))
    m.bone('leg.fl', None, (.168, -.17, .172), (.17, -.17, 0), both=True)
    m.bone('leg.bl', None, (.211, .18, .171), (.217, .211, 0), both=True)
    m.bone('arm.L', 'body', (.32, -.142, .47), (.361, -.243, .333), both=True)
    m.bone('tail1', 'body', (0, .278, .246), (0, .46, .326))
    m.bone('ear.L', 'head', (.165, -.025, .808), (.24, -.035, .965), both=True)
    c = Clay(k=.036)
    c.bean([(.082, 0, 0), (.335, .431, .393), (.394, .424, .392), (.614, .379, .351),
            (.638, .375, .346), (.917, 0, 0)], bones=['body', 'head'], name='bean')
    c.ell((.189, -.18, .118), (.101, .109, .12), bone='leg.fl', both=True, k=.027, name='foot.L')
    c.ell((.217, .211, .106), (.091, .096, .108), bone='leg.bl', both=True, k=.027, name='heel.L')
    skin = Skin(FUR, gradient('#ba77b5', axis=(0, 0, -1), lo=-.48, hi=0, alpha=.51),
                patch(MILK, shape='front', c=(0, 0, 0), poly=smooth_poly(BIB, sym=True),
                      prim=c.prim_id('bean'), depth=.02),
                star(STAR, (0, -.39, .301), size=.123, inner=.56))
    body = m.add(c.build('body', skin, tris=1880, face=False))
    # 整张脸连同嘴下的表面都跟头骨走，点头时不会被腹部盖住。
    x, y, z = body.v.T
    front = smoothstep(.278, .424, z) * smoothstep(.14, .29, -y)
    body.w['head'] += body.w['body'] * front
    body.w['body'] *= 1 - front
    m.add(limb(body, [(.31, -.148, .463), (.355, -.214, .413), (.361, -.243, .337)],
               r=[.067, .08, .072], skin=Skin(FUR), tris=225), both=True)
    m.add(limb(body, [(0, .288, .239), (0, .396, .255), (0, .512, .311), (0, .586, .35)],
               r=[.106, .091, .068, .035], bone='tail1', skin=Skin(FUR), tris=223))
    face(m, body, style='bead', at=(0, -.327, .581), size=(.105, .143), gap=.145,
         iris='#997a73', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=MILK)
    m.add(face_draw(body, (0, -.366, .499), [
        ('fill', [(-.025, .051), (0, .058), (.025, .051), (0, .029)], '#f3cfe8'),
        ('line', [(-.065, .008), (-.058, -.012), (-.034, -.017), (0, -.003),
                  (.033, -.017), (.058, -.012), (.065, .008)], .012, INK)]))
    horn = Clay(k=.015)
    horn.tube([(.129, -.204, .763), (.142, -.238, .814), (.154, -.247, .872)],
              r=[.055, .049, .015], samples=9, bone='head')
    pearl = Skin('#fff1ff', gradient('#bf95bf', by='radial', center=(.15, -.25, .87), r0=.04, r1=.117))
    m.add(horn.build('bud.L', pearl, voxel=.005, tris=155, face=False), both=True)

    # 内卷轮廓按角的局部坐标投到两面，避免被凹处的法线截断
    arc = [(.154, .016, .828), (.187, .009, .912), (.257, -.004, .937),
           (.321, -.022, .901), (.318, -.044, .834), (.251, -.059, .81),
           (.216, -.078, .852), (.247, -.101, .887), (.277, -.116, .861)]
    seam = [(.272, .85), (.28, .877), (.249, .894), (.212, .879), (.204, .839),
            (.23, .802), (.287, .795), (.332, .824), (.352, .879)]
    plane = Puff([(.14, .78), (.34, .78), (.34, .96), (.14, .96)])
    curl = Skin(FUR, gradient('#9466aa', axis=(0, 0, -1), lo=-.935, hi=-.784),
                plane.line('#4f2f51', seam, .0076))
    m.add(limb(body, arc, r=[.076, .073, .065, .06, .056, .053, .046, .04, .03],
               skin=curl, bone='ear.L', k=.022, voxel=.006, tris=564), both=True)
    tex_dense(m, {'ear*': 1.35, 'bud*': .68})

    # 团子的脖子短，起跳时稍仰头，冲撞时只轻轻低头
    def nod(cw):
        if cw.name != 'attack':
            return
        for f in range(1, cw.span + 2):
            t = (f - 1) / cw.span
            pitch = -7 * np.sin(np.pi * min(t/.5, 1))**2 + 4 * np.sin(np.pi * np.clip((t-.4)/.42, 0, 1))**2
            cw.set(f, 'head', rot=[((1, 0, 0), np.radians(pitch))])
    return clip_tweak(m, nod)
