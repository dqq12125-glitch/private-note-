# 宝石岩：小石子长大了——圆耳朵、冰蓝的脸和肚皮还在，肩膀、胳膊、腿都长成了一块块大石头，+X 肩膀后面冒出一簇冰蓝水晶，额头一颗竖着的六角宝石
from kit import *

GREY, GREY_D, GREY_L, ICE, ICE_D, CYAN, INK = '#8d9fa9', '#657c88', '#a9b9c1', '#dcf0fa', '#9fc6d9', '#62d8ea', '#173a48'
EAR_IN, NOSE, IRIS = '#c9e0ea', '#4d6674', '#3aa3b3'

# 正面冰蓝（一半，从下往上）：圆肚皮（0.25–0.55）→ 脖子收成一条窄带（±0.08）→ 脸颊 → 眼睛上面一道 → 中间灰色往下伸到鼻子
MASK = [(0, .245), (.11, .252), (.172, .290), (.198, .350), (.200, .420), (.180, .485), (.135, .532), (.082, .556, 1),
        (.074, .598, 1), (.130, .630), (.178, .660), (.204, .700), (.206, .745), (.190, .790), (.160, .815), (.126, .826), (.100, .820),
        (.080, .802), (.062, .774), (.040, .756), (0, .750)]


TONE = dict(hi=GREY_L, lo=GREY_D, up=.40, down=-.05, amt=(.65, .85), soft=.02)


def stone(name, at, size, rot=(0, 0, 0), bone='body', seed=1, n_dots=2, n=18, box=2.8, col=GREY, flat=False, grow=1.15):
    """一块凿出来的灰石头（十几个平面）：朝上的面亮、侧面中、朝下暗，再撒两三个冰蓝小石斑"""
    sk = Skin(col, facet_tone(**TONE), dots(CYAN, n=n_dots, r=(.012, .026), seed=seed + 50, toward=(0, -.2, 1), min_dot=-.5))
    size = tuple(np.asarray(size) * grow)                # 凸包在方框里面，放大一点才和原画一样敦实
    return hard_part(name, [rock_pts(at, size, rot, n=n, box=box, seed=seed, flat=flat)], sk, bone=bone)


def plate(c, name, x, z, size, seed, y0=0., dirn=(0, 1, 0), sink=.45, roll=0., **kw):
    """贴着圆身子的一块石板（size = 宽、高、厚的一半）：先在表面上找点，石板顺着表面放"""
    p, R = surf_frame(c, (x, y0, z), dirn, sink=size[2] * sink, roll=roll)
    return stone(name, p, size, R, seed=seed, n=16, box=3.0, grow=1.08, **kw)


def build():
    m = Mon('gemrock', gait='stomp', heaviness=1.45, energy=.95, ear_soft=.35, attack_style='stomp', plant=True, arms_wide=True)
    m.bone('body', None, (0, 0, .20), (0, 0, .58))
    m.bone('head', 'body', (0, 0, .58), (0, 0, .95))
    m.bone('arm.L', 'body', (.260, .00, .575), (.375, -.07, .17), both=True)
    m.bone('leg.L', None, (.130, .00, .255), (.140, -.03, 0), both=True)

    # 身子和头：一整块黏土（下面到 0.20，露出腿），前面冰蓝
    c = Clay(k=.05)
    c.bean([(.19, 0, 0), (.27, .250, .215, -.01), (.40, .272, .232, -.01), (.52, .245, .210, 0), (.62, .205, .185, 0)],
           bones=['body', 'head'], name='torso', w_blur=.02)
    c.ell((0, -.070, .395), (.205, .155, .160), bone='body', k=.06, name='belly', w_blur=.02)
    c.ell((0, -.010, .755), (.246, .212, .185), bone='head', k=.07, name='head')
    c.ell((0, -.080, .690), (.180, .140, .090), bone='head', k=.05, name='muzzle')
    c.ell((.160, -.118, .682), (.072, .070, .060), bone='head', k=.035, both=True, name='cheek.L')
    front = [c.prim_id(n) for n in ('torso', 'belly', 'head', 'muzzle', 'cheek.L', 'cheek.R')]
    poly = smooth_poly(MASK, sym=True)
    dots_head = spot_groups(c, [((.25, -.35, 1), 6, 22, (.013, .034)), ((.85, -.2, .55), 4, 14, (.012, .028)),
                                ((-.5, .4, .8), 4, 18, (.012, .030)), ((.1, 1, .35), 5, 22, (.014, .036))],
                            center=(0, .0, .70), seed=7, gap=.010, keep=lambda p, n: p[2] > .64 and off_patch(poly, .02)(p, n))
    skin = Skin(GREY,
                facet_tone(hi=GREY_L, lo=GREY_D, light=(-.40, -.55, .73), up=.62, down=-.10, amt=(.35, .80), soft=.18),  # 侧面、下面是深灰板岩色
                patch(ICE, shape='front', c=(0, 0, 0), poly=poly, depth=.02, prim=front),
                patch(ICE_D, shape='front', c=(0, 0, 0), depth=.02, prim=front,                   # 下巴底下一弯影子
                      poly=smooth_poly([(0, .552), (.06, .558), (.085, .575, 1), (0, .574)], sym=True)),
                patch(ICE_D, shape='front', c=(0, 0, 0), depth=.02, prim=front, alpha=.75,          # 肚皮下沿一弯深一点
                      poly=smooth_poly([(0, .245), (.11, .252), (.172, .290), (.190, .32, 1), (.08, .300), (0, .292)], sym=True)),
                spots(CYAN, pts=dots_head, both=False))
    body = m.add(c.build('body', skin, tris=1250, face=False))

    # 脖子两边的灰石块（把冰蓝的脖子框成一条）、身子侧面、背上顺着圆身子的石板
    m.add(plate(c, 'collar.L', .150, .600, (.070, .052, .040), 3, y0=-.02, dirn=(.25, -1, .1), roll=-15), both=True)
    m.add(plate(c, 'side.L', .205, .410, (.068, .100, .045), 4, dirn=(1, .25, 0), roll=6), both=True)
    for i, (x, z, w, h, rl) in enumerate([(.095, .545, .090, .068, 8), (-.090, .535, .088, .066, -6), (.115, .405, .095, .075, -4),
                                          (-.105, .395, .098, .074, 7), (.020, .275, .120, .060, 3)]):
        m.add(plate(c, f'back{i}', x, z, (w, h, .040), 6 + i, roll=rl, n_dots=1 + i % 2))

    # 胳膊：肩甲 → 上臂 → 大前臂 → 大拳头（一块块跟胳膊骨头）
    m.add(stone('pad.L', (.285, .010, .565), (.118, .118, .090), (0, -26, 10), bone='arm.L', seed=11, n_dots=3), both=True)
    m.add(stone('upper.L', (.330, -.005, .450), (.068, .070, .072), (0, -12, 0), bone='arm.L', seed=12, n_dots=1), both=True)
    m.add(stone('fore.L', (.365, -.035, .330), (.108, .102, .098), (0, -8, 15), bone='arm.L', seed=13, n_dots=3), both=True)
    m.add(stone('fist.L', (.375, -.065, .200), (.098, .098, .082), (0, 6, 8), bone='arm.L', seed=14, n_dots=1), both=True)
    kn = [rock_pts((x, -.150, z), (.026, .028, .032), n=10, box=2.4, seed=20 + i)
          for i, (x, z) in enumerate([(.318, .218), (.355, .228), (.392, .228), (.426, .216)])]
    kn.append(rock_pts((.320, -.124, .148), (.028, .030, .028), n=10, box=2.4, seed=29))
    m.add(hard_part('knuckle.L', kn, Skin(GREY, facet_tone(**TONE)), bone='arm.L'),
          both=True)

    # 腿：一块大腿、一块小腿连脚、三个脚趾（都露在肚子下面）
    m.add(stone('thigh.L', (.130, .005, .185), (.088, .088, .070), (0, 0, 6), bone='leg.L', seed=31, n_dots=1), both=True)
    m.add(stone('shin.L', (.138, -.020, .072), (.092, .108, .070), (0, 0, 4), bone='leg.L', seed=32, n_dots=1, flat=True), both=True)
    toes = [rock_pts((x, -.128, .032), (.027, .030, .032), n=10, box=2.4, seed=40 + i, flat=True) for i, x in enumerate((.090, .138, .186))]
    m.add(hard_part('toes.L', toes, Skin('#7d909b', facet_tone(**TONE)), bone='leg.L'),
          both=True)

    # +X 肩膀后面一簇粗粗的冰蓝水晶（往外斜），背上靠下再冒两根小的（会微微发光）
    cry = [prism_pts((.205, .105, .600), (.45, .22, 1), .265, .064, sides=6, tip=.30, seed=1),
           prism_pts((.255, .070, .585), (.95, .10, .85), .205, .052, sides=6, tip=.32, seed=2),
           prism_pts((.150, .150, .595), (.05, .45, 1), .215, .050, sides=6, tip=.33, seed=3),
           prism_pts((.230, .160, .555), (.80, .70, .60), .195, .050, sides=6, tip=.35, seed=4),
           prism_pts((.275, .010, .610), (.85, -.25, .80), .150, .046, sides=5, tip=.38, seed=5),
           prism_pts((.180, .060, .640), (.30, .0, 1), .175, .045, sides=5, tip=.36, seed=6),
           prism_pts((.227, .185, .447), (.90, .65, .25), .170, .042, sides=5, tip=.40, seed=7),
           prism_pts((.191, .210, .357), (.80, .85, .10), .145, .038, sides=5, tip=.42, seed=8)]
    m.add(hard_part('crystals', cry, Skin('#78e2f2', facet_tone(hi='#e8fdff', lo='#2fa8c2', up=.35, down=-.10, amt=(.75, .7), soft=.02)),
                    bone='body', glow=.22))

    # 脸：圆圆的豆豆眼 + 压低的眼皮（凶凶的），大咧嘴露一排上牙，灰鼻子
    face(m, body, style='bead', at=(0, -.2, .760), size=(.068, .084), gap=.094, iris=IRIS, pupil='#1d3442', rim=INK,
         mouth=None, cheek=None, skin_col=ICE)
    eyes_cut(m, iris=IRIS, pupil='#1d3442', rim=INK, cut=.42, slope=.50)
    m.add(face_draw(body, (0, -.3, .664), [
        ('fill', dense_poly([(-.108, .022), (-.05, .006), (0, .004), (.05, .006), (.108, .022), (.07, -.032), (0, -.048), (-.07, -.032)], .008), '#21414f'),
        ('fill', dense_poly([(-.100, .018), (-.05, .004), (0, .002), (.05, .004), (.100, .018), (.074, -.014), (0, -.024), (-.074, -.014)], .008), '#ffffff'),
        ('line', [(-.074, .008), (-.068, -.014)], .0032, '#9fc3d3'), ('line', [(.074, .008), (.068, -.014)], .0032, '#9fc3d3'),
        ('line', [(-.038, .004), (-.036, -.020)], .0032, '#9fc3d3'), ('line', [(.038, .004), (.036, -.020)], .0032, '#9fc3d3'),
        ('line', [(0, .003), (0, -.023)], .0032, '#9fc3d3'),
        ('line', [(-.116, .028), (-.05, .006), (0, .003), (.05, .006), (.116, .028)], .0085, INK, .25),
        ('line', [(-.108, .022), (-.07, -.032), (0, -.049), (.07, -.032), (.108, .022)], .0075, INK, .2)], name='mouth'))
    n = Clay(k=.016)
    y = c.surface((0, 0, .714), (0, -1, 0))[0][1] + .003
    n.ell((0, y, .720), (.030, .018, .017), bone='head'); n.ell((0, y - .002, .708), (.016, .016, .014), bone='head')
    nose = m.add(n.build('nose', Skin(NOSE, patch('#7f97a4', shape='front', c=(-.007, 0, .727), r=(.009, .02, .004), depth=.02)), tris=60, voxel=.0045, face=False))
    nose.line = 0

    # 额头一颗竖着的六角宝石（宽 0.08、高 0.12，切面分亮暗）
    p, nrm = c.surface((0, 0, .858), (0, -1, .12))
    p = np.asarray(p).reshape(3); nrm = np.asarray(nrm).reshape(3)
    g = prism_pts(tuple(p - .010 * nrm), tuple(nrm), .036, (.050, .064), sides=6, tip=.55, table=.55, taper=.05, jit=0, roll=0)
    m.add(hard_part('gem', [g], Skin('#5fd6ea', facet_tone(hi='#e6fdff', lo='#2a9db7', up=.45, down=-.2, amt=(.8, .6), soft=.02)),
                    bone='head', glow=.3, sharp=12))

    # 圆耳朵（和小石子一样，小一点、厚一点）
    for side in (1, -1):
        e = Puff([(0, -.004), (.050, .006), (.086, .040), (.098, .092), (.082, .142), (.044, .172), (0, .180), (-.044, .172),
                  (-.082, .142), (-.098, .092), (-.086, .040), (-.050, .006)],
                 at=(side * .182, .030, .850), dir=(side * .42, .10, 1), face=(side * .18, -1, .05), thick=.072, rim=.022, cup=.06, size=.98)
        inner = [(0, .028), (.040, .040), (.064, .080), (.066, .118), (.044, .146), (0, .154), (-.044, .146), (-.064, .118),
                 (-.066, .080), (-.040, .040)]
        lays = [e.fill(EAR_IN, inner, sides='front')]
        b = 'ear.L' if side > 0 else 'ear.R'
        m.bone(b, 'head', e.at(0, .02), e.at(0, .16))
        m.add(e.part(b, Skin(GREY, *lays), bone=b, tris=130))
        if side > 0:                                     # +X 耳根靠里一小撮卷毛（和小石子一样）
            t = Clay(k=.012)
            for i, (x, y, r) in enumerate([(-.080, .038, .026), (-.066, .074, .022), (-.084, .094, .017)]):
                t.ell(e.at(x, y, .028), (r, r * .8, r), bone=b, name=f'tuft{i}')
            m.add(t.build('tuft', Skin(GREY), tris=90, voxel=.006, face=False, sym=False))
            m.parts[-1].bone, m.parts[-1].w = b, None
    return m
