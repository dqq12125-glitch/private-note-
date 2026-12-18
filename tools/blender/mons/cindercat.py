# 火花猫：大脑袋的小橘猫，奶油色的下半张脸和胸口，红色的爪尖，尾巴尖上一团火
from kit import *

BODY, CREAM, SHADE, PAW, INNER, INK = '#feb255', '#feeecd', '#e8bb94', '#f2774a', '#f47c55', '#863514'
NOSE, IRIS, FIRE, CORE = '#f0806a', '#8a4a22', '#fe6628', '#fec43d'

# 头：原画的头和身子差不多一样宽，整个头（连腮帮子、脸上的线）按 HS 放大
HC, HS = np.array([0, -.29, .665]), 1.12
H = lambda p: tuple(map(float, HC + (np.asarray(p, float) - HC) * HS))
# 正面的奶油色（一半，从下往上）：下巴 → 腮帮子（往两边包得多一点）→ 绕过眼睛 → 两眼中间的橘色往下尖到鼻子
MASK = [(0, .497), (.115, .506), (.20, .535), (.262, .590), (.282, .657), (.250, .722), (.185, .757), (.119, .757),
        (.073, .735), (.043, .694), (.019, .652, 1), (0, .642)]
MASK = [(x * HS, HC[2] + (z - HC[2]) * HS) + tuple(r) for x, z, *r in MASK]
CHEST = [(0, .17), (.06, .19), (.10, .28), (.12, .37), (.115, .45), (0, .48)]


def build():
    m = Mon('cindercat', gait='quad', ear_soft=.6, tail_wag=1.2, habit='tail_wag')
    tail = [(0, .26, .40), (-.02, .39, .43), (-.09, .49, .50), (-.13, .52, .60)]
    quad_rig(m, hip=(0, .19, .36), chest=(0, -.15, .40), neck=(0, -.24, .50), top=(0, -.29, .93),
             legs=(.11, -.15, .17, .30), tail=tail)

    c = Clay(k=.05)
    # 身子：短短胖胖的一根横管子，屁股和胸口各鼓一下
    c.tube([(0, .23, .34), (0, .09, .325), (0, -.05, .335), (0, -.16, .355)], r=[.155, .165, .17, .172], ry=[.15, .16, .16, .162],
           bones=['body', 'spine2'], name='torso')
    c.ell((0, -.17, .35), (.17, .155, .19), bone='spine2', name='chest')
    c.ell((.10, .175, .31), (.092, .13, .13), bone='leg.bl', both=True, k=.05, name='hip.L')
    c.tube([(0, -.19, .44), (0, -.24, .52)], r=[.13, .135], bone='neck', name='neck')
    # 大脑袋：宽一点、扁一点，腮帮子往两边鼓；嘴巴往前鼓出来一点，侧面看得到
    c.ell(H((0, -.29, .665)), (.282 * HS, .228 * HS, .222 * HS), bone='head', name='head')
    c.ell(H((.135, -.385, .595)), (.137 * HS, .115 * HS, .098 * HS), bone='head', both=True, k=.045, name='cheek.L')
    c.ell((0, -.505, .588), (.085, .072, .056), bone='head', k=.03, name='muzzle')
    # 腿和爪子：脚踝细、爪子圆鼓鼓的比脚踝宽
    PR = (.08, .092, .056)
    pf = leg(c, (.11, -.16, .30), (.11, -.17, 0), r=(.085, .056), paw=PR, bone='leg.fl', name='leg.fl')
    pb = leg(c, (.11, .17, .30), (.11, .18, 0), r=(.088, .056), paw=PR, bone='leg.bl', name='leg.bl')
    # 腮帮子两边的毛尖，头顶三小撮（软软的圆头毛，不是刺）
    lock(c, [H((.23, -.37, .63)), H((.30, -.37, .615)), H((.355, -.36, .58))], .066, bone='head', both=True, tip=.012)
    lock(c, [H((.23, -.35, .565)), H((.285, -.36, .54)), H((.325, -.345, .505))], .056, bone='head', both=True, tip=.012)
    lock(c, [H((0, -.30, .86)), H((0, -.34, .905)), H((-.012, -.385, .92))], .068, bone='head', tip=.018)
    lock(c, [H((.065, -.30, .855)), H((.082, -.335, .895)), H((.10, -.365, .905))], .056, bone='head', both=True, tip=.016)

    # 耳朵：大三角（Puff），后面垫一个尖锥，侧面看是三角不是一片
    e = Puff([(0, 0), (.075, .015), (.10, .06), (.06, .16), (.012, .215, 1), (-.025, .15), (-.055, .07), (-.06, .02)],
             at=H((.18, -.265, .805)), dir=(.30, .06, 1), face=(.38, -1, .05), thick=.05, rim=.014, cup=.04, size=1.3)
    m.bone('ear.L', 'head', e.at(0, .02), e.at(.015, .25), both=True)
    c.cone(e.at(.005, -.01, -.035), e.at(.014, .225, -.012), .064, .008, bone='ear.L', both=True, k=.02, name='earback.L')

    face_prims = [c.prim_id(n) for n in ('head', 'cheek.L', 'cheek.R', 'muzzle')]
    paws = [c.prim_id(n) for n in ('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')]
    toe = paw_toes(pf, PR) + paw_toes(pb, PR)
    skin = Skin(BODY,
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), back_cut=.0, prim=face_prims),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(CHEST, sym=True), back_cut=.3, depth=.0,
                      prim=[c.prim_id('chest'), c.prim_id('neck'), c.prim_id('torso')]),
                prim_color(paws, PAW),
                strokes(INK, toe, w=.0055, prim=paws))
    body = m.add(c.build('body', skin, tris=2100, face=False))

    # 尾巴：往后往上，尖上一团火（十字两片，转到哪边都是火）
    m.add(limb(body, [(0, .22, .40)] + tail[1:] + [(-.135, .525, .66)], r=[.068, .055, .046, .04, .033],
               bones=['tail1', 'tail2', 'tail3'], skin=Skin(BODY), tris=200, name='tail', reach=.05, until=.3))
    fire(m, (-.135, .525, .64), dir=(0, 0, 1), face=(.5, -.85, 0), size=.31, kind='small', bone='tail3', outer=FIRE, core=CORE,
         tris=420, cross=.8)
    fire(m, (-.10, .525, .985), dir=(.1, 0, 1), face=(.5, -.85, 0), size=.075, kind='wisp', bone='tail3', outer=FIRE, core=CORE,
         loose=True, name='spark', tris=80, cross=0)

    # 脸
    face(m, body, style='bead', at=H((0, -.30, .688)), size=(.093, .115), gap=.132, iris=IRIS, pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=CREAM)
    s = HS
    m.add(face_draw(body, (0, -.5, .596), [
        ('fill', [(-.028, .017), (.028, .017), (0, -.012)], NOSE),
        ('line', [(-.028, .017), (.028, .017), (0, -.012), (-.028, .017)], .0042, INK),
        ('line', [(0, -.012), (0, -.026)], .0055, INK),
        ('line', [(-.060, -.020), (-.041, -.040), (-.019, -.038), (0, -.026)], .0085, INK),
        ('line', [(.060, -.020), (.041, -.040), (.019, -.038), (0, -.026)], .0085, INK),
        ('line', [(-.12 * s, -.002), (-.18 * s, .008), (-.235 * s, .02)], .0045, INK),
        ('line', [(-.12 * s, -.024), (-.18 * s, -.028), (-.235 * s, -.028)], .0045, INK),
        ('line', [(.12 * s, -.002), (.18 * s, .008), (.235 * s, .02)], .0045, INK),
        ('line', [(.12 * s, -.024), (.18 * s, -.028), (.235 * s, -.028)], .0045, INK)]))

    # 耳朵正面粉红、根上一撮奶油色的毛
    m.add(e.part('ear', Skin(BODY, e.fill(INNER, [(-.010, .040), (.06, .045), (.08, .08), (.045, .175), (.015, .22, 1), (-.025, .15),
                                                  (-.042, .07)], sides='front'),
                             e.fill(CREAM, [(-.005, .035), (.05, .04), (.045, .085), (.012, .11, 1), (-.025, .075)], sides='front')),
                 bone='ear.L', tris=200), both=True)
    return m
