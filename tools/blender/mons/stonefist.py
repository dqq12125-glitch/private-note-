# 石拳侠：圆滚滚的灰石头小子，大扁脑袋像青蛙，头顶两簇褐色宽石晶压在眼睛上当眉毛，一对石头大拳头，咧嘴笑露一排白牙
from kit import *

GREY, GREY_D, GREY_L, LIGHT, BROWN, INK = '#9a9c9b', '#747776', '#b4b6b3', '#dcdbd8', '#5f4741', '#33241f'
SPOT, IRIS = '#7a5b51', '#80594a'
BR_HI, BR_LO = '#93766d', '#3f2c28'

# 下半张脸整块浅色（一半，从下巴往上）：下巴 → 腮帮子 → 眼睛底下
MASK = [(0, .528), (.10, .532), (.172, .550), (.218, .588), (.238, .630), (.230, .664), (.192, .680), (.150, .676, 1),
        (.100, .668), (.050, .672), (0, .676)]
BELLY = [(0, .228), (.10, .236), (.150, .270), (.168, .34), (.160, .42), (.130, .485), (.070, .518), (0, .524)]
TONE = dict(hi=GREY_L, lo=GREY_D, up=.40, down=-.05, amt=(.65, .85), soft=.02)


def stone(name, at, size, rot=(0, 0, 0), bone='body', seed=1, n_dots=1, n=18, box=2.8, grow=1.15, flat=False):
    """一块凿出来的灰石头（十几个平面）：朝上的面亮、侧面中、朝下暗，一两个褐色小斑"""
    sk = Skin(GREY, facet_tone(**TONE), dots(SPOT, n=n_dots, r=(.012, .022), seed=seed + 50, toward=(0, -.3, 1), min_dot=-.3))
    return hard_part(name, [rock_pts(at, tuple(np.asarray(size) * grow), rot, n=n, box=box, seed=seed, flat=flat)], sk, bone=bone)


def brown(name, solids, bone):
    """褐色石晶（切面分亮暗）"""
    return hard_part(name, solids, Skin(BROWN, facet_tone(hi=BR_HI, lo=BR_LO, up=.30, down=-.10, amt=(.75, .8), soft=.02)), bone=bone)


def build():
    m = Mon('stonefist', gait='biped', heaviness=1.3, energy=1.1, attack_style='swipe', plant=True, arms_wide=True, punch=True)
    m.bone('body', None, (0, 0, .22), (0, 0, .53))
    m.bone('head', 'body', (0, 0, .53), (0, 0, .88))
    m.bone('arm.L', 'body', (.185, -.010, .495), (.320, -.100, .270), both=True)
    m.bone('leg.L', None, (.115, .000, .250), (.125, -.030, 0), both=True)

    # 身子（下面到 0.20，露出腿；脖子收一点）+ 扁扁的大脑袋
    c = Clay(k=.05)
    c.bean([(.19, 0, 0), (.25, .205, .175, 0), (.36, .218, .182, -.005), (.48, .182, .160, 0), (.55, .172, .152, 0)],
           bones=['body', 'head'], name='torso', w_blur=.02)
    c.ell((0, -.062, .375), (.162, .125, .150), bone='body', k=.05, name='belly', w_blur=.02)
    c.ell((0, -.010, .705), (.255, .210, .172), bone='head', k=.07, name='head')
    c.ell((0, -.072, .605), (.218, .150, .085), bone='head', k=.05, name='jaw')
    c.ell((.180, -.092, .615), (.085, .072, .064), bone='head', k=.035, both=True, name='cheek.L')
    head = [c.prim_id(n) for n in ('head', 'jaw', 'cheek.L', 'cheek.R', 'torso')]
    belly = [c.prim_id('belly'), c.prim_id('torso')]
    mask, bel = smooth_poly(MASK, sym=True), smooth_poly(BELLY, sym=True)

    def no_spot(p, n):
        return off_patch(mask, .02)(p, n) and off_patch(bel, .02)(p, n) and p[2] > .20
    # 褐斑：正面也有（头顶、+X 脑袋侧面、肩膀、胸口两边），背上少一点
    pts = spot_groups(c, [((.10, -.45, 1), 4, 20, (.016, .036)), ((1, -.55, .55), 4, 16, (.016, .040)), ((-1, -.5, .30), 2, 14, (.014, .030)),
                          ((1, -.75, -.10), 4, 14, (.016, .044)), ((-1, -.8, -.15), 3, 14, (.014, .036)), ((.30, 1, .40), 4, 30, (.016, .040)),
                          ((-.4, 1, -.2), 3, 26, (.016, .036))],
                      center=(0, .0, .52), seed=11, gap=.012, keep=no_spot)
    skin = Skin(GREY,
                facet_tone(hi=GREY_L, lo=GREY_D, light=(-.40, -.55, .73), up=.62, down=-.10, amt=(.30, .55), soft=.18),
                patch(LIGHT, shape='front', c=(0, 0, 0), poly=mask, depth=.02, prim=head),
                patch(LIGHT, shape='front', c=(0, 0, 0), poly=bel, depth=.02, prim=belly),
                patch('#c4c2be', shape='front', c=(0, 0, 0), depth=.02, prim=head,               # 下巴底下一弯影子
                      poly=smooth_poly([(0, .528), (.10, .532), (.150, .545, 1), (0, .545)], sym=True)),
                spots(SPOT, pts=pts[0::2], both=False, stretch=(1, 1, .85)),
                spots(SPOT, pts=pts[1::2], both=False, stretch=(.9, .9, 1.2)))
    body = m.add(c.build('body', skin, tris=1900, face=False))

    # 腿：大腿到小腿一根圆管（膝盖一块浅色石片），脚掌，三个褐爪
    m.add(limb(body, [(.112, -.005, .255), (.118, -.018, .160), (.124, -.030, .070)], r=[.074, .068, .064], bone='leg.L',
               skin=Skin(GREY, facet_tone(hi=GREY_L, lo=GREY_D, light=(-.40, -.55, .73), up=.62, down=-.10, amt=(.30, .55), soft=.18),
                         dots(SPOT, n=2, r=(.014, .024), seed=5, toward=(0, -.5, .3), min_dot=-.2)), tris=170, until=.6), both=True)
    f = Clay(k=.02)
    f.ell((.126, -.052, .038), (.080, .100, .040), bone='leg.L', name='foot')
    m.add(f.build('foot.L', Skin(GREY_D), tris=110, voxel=.007, face=False, sym=False), both=True)
    m.add(stone('knee.L', (.122, -.082, .150), (.050, .026, .046), (8, 0, 6), bone='leg.L', seed=33, n_dots=0, n=14, box=3.2), both=True)
    claws = [prism_pts((x, -.128, .022), (dx, -1, -.15), .058, (.026, .019), sides=5, tip=.5, bury=.02, seed=30 + i)
             for i, (x, dx) in enumerate([(.082, -.30), (.126, 0), (.170, .30)])]
    m.add(brown('claws.L', claws, 'leg.L'), both=True)

    # 胳膊：上臂软的、前臂一块石头、大拳头 + 指关节，手背上一根褐色石晶
    m.add(limb(body, [(.175, -.010, .495), (.235, -.040, .435), (.280, -.065, .390)], r=[.055, .060, .062], bone='arm.L',
               skin=Skin(GREY, dots(SPOT, n=2, r=(.012, .02), seed=3)), tris=150), both=True)
    m.add(stone('fore.L', (.300, -.075, .360), (.090, .088, .080), (0, -20, 12), bone='arm.L', seed=13), both=True)
    m.add(stone('fist.L', (.330, -.110, .262), (.112, .106, .094), (0, 8, 10), bone='arm.L', seed=14, n_dots=1), both=True)
    kn = [rock_pts((x, -.218, z), (.028, .030, .036), n=10, box=2.4, seed=20 + i)
          for i, (x, z) in enumerate([(.262, .282), (.306, .296), (.350, .296), (.394, .282)])]
    kn.append(rock_pts((.248, -.192, .202), (.034, .034, .032), n=10, box=2.4, seed=29))
    m.add(hard_part('knuckle.L', kn, Skin(GREY, facet_tone(**TONE)), bone='arm.L'), both=True)
    m.add(brown('fistgem.L', [prism_pts((.330, -.100, .350), (.30, .05, 1), .150, (.056, .042), sides=5, tip=.42, lean=(.12, 0), seed=3),
                              prism_pts((.378, -.090, .330), (.85, 0, .6), .080, (.030, .024), sides=4, tip=.5, seed=4)], 'arm.L'), both=True)

    # 头顶两簇宽宽的褐色石晶（每簇三根，往外斜约 25°）；最下面一根横着压在眼睛上，就是眉毛
    crown = [prism_pts((.118, -.105, .770), (.42, -.12, 1), .235, (.074, .052), sides=5, tip=.36, taper=.16, seed=1),
             prism_pts((.160, -.085, .758), (.78, -.10, .80), .170, (.060, .046), sides=5, tip=.38, taper=.16, seed=2),
             prism_pts((.080, -.085, .785), (.12, -.05, 1), .165, (.058, .044), sides=5, tip=.38, taper=.16, seed=6),
             prism_pts((.064, -.186, .734), (.95, -.30, .36), .156, (.048, .032), sides=5, tip=.30, bury=.012, seed=5)]
    m.add(brown('crown.L', crown, 'head'), both=True)

    # 脸：白眼珠褐眼仁的大圆眼，上面一成被眉毛那根石晶盖住（神气、有点得意），咧嘴笑露一排白牙
    face(m, body, style='bead', at=(0, -.2, .700), size=(.100, .112), gap=.096, iris=IRIS, pupil='#2f1f1b', rim=INK,
         mouth=None, cheek=None, skin_col=GREY)
    eyes_paint(m, iris=IRIS, pupil='#2a1b18', rim=INK, iris_r=.60, look=(-.12, -.18), cut=.52, slope=.18)
    m.add(face_draw(body, (0, -.3, .598), [
        ('fill', dense_poly([(-.104, .024), (-.05, .004), (0, .000), (.05, .004), (.104, .024), (.07, -.026), (0, -.042), (-.07, -.026)], .008), '#3b2622'),
        ('fill', dense_poly([(-.098, .020), (-.05, .002), (0, -.001), (.05, .002), (.098, .020), (.075, -.014), (0, -.026), (-.075, -.014)], .008), '#ffffff'),
        ('line', [(-.072, .008), (-.066, -.016)], .003, '#b8b2ad'), ('line', [(.072, .008), (.066, -.016)], .003, '#b8b2ad'),
        ('line', [(-.036, .002), (-.034, -.022)], .003, '#b8b2ad'), ('line', [(.036, .002), (.034, -.022)], .003, '#b8b2ad'),
        ('line', [(0, .000), (0, -.025)], .003, '#b8b2ad'),
        ('line', [(-.114, .032), (-.05, .004), (0, .000), (.05, .004), (.114, .032)], .0085, INK, .25),
        ('line', [(-.104, .024), (-.07, -.026), (0, -.043), (.07, -.026), (.104, .024)], .0070, INK, .2)], name='mouth'))
    return m
