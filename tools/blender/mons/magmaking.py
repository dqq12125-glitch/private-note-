# 岩浆王，红岩重甲、黄晶王冠和燃烧的节尾
from kit import *

RED, SUN, DEEP = '#bc3342', '#e34a48', '#861e2b'
GOLD, INK, PEACH = '#ffbf17', '#56161c', '#fac395'
TAIL = [(0, .118, .265, .109), (.093, .26, .207, .094),
        (.231, .337, .218, .081), (.38, .391, .305, .061), (.423, .404, .48, .032)]


def flame(m, pos, bone, size, name, face_dir, tris):
    # 尖端向两侧翻卷，火舌和亮黄色的焰心在背面也看得见
    f = Puff([(0, -.025), (-.085, .017), (-.093, .088), (-.071, .159, 1),
              (-.048, .115, 1), (-.041, .175), (-.014, .228), (-.021, .282, 1),
              (.036, .219), (.042, .131, 1), (.076, .179, 1), (.076, .122), (.097, .067),
              (.083, .018)], at=pos, dir=(0, 0, 1), face=face_dir, thick=.144,
             rim=.019, size=size)
    p = m.add(f.part(name, Skin('#ff7a24', f.edge('#ce3432', .019),
                      f.fill('#ffdf56', [(0, -.01), (-.052, .024), (-.057, .087, 1),
                                         (-.03, .05, 1), (-.027, .105), (.008, .182, 1),
                                         (.02, .087), (.038, .056, 1), (.055, .092, 1), (.058, .028)]),
                      shade=0), bone=bone, tris=tris))
    p.glow = .87


def build():
    m = Mon('magmaking', gait='biped', plant=True, energy=.93, heaviness=1.46,
            attack_style='swipe', punch=True, arms_wide=True, tail_wag=.49)
    m.bone('body', None, (0, -.148, .197), (0, -.038, .599))
    m.bone('head', 'body', (0, -.038, .599), (0, -.191, .848))
    m.bone('leg.L', None, (.154, .012, .245), (.205, -.014, 0), both=True)
    m.bone('arm.L', 'body', (.207, -.033, .528), (.296, -.202, .261), both=True)
    t = Path(TAIL)
    bones = t.chain(m, 'tail', .06, .61, 1)
    c = Clay(k=.031)
    c.bean([(.129, 0, 0), (.318, .236, .225), (.368, .234, .22), (.512, .254, .203, -.026),
            (.564, .226, .19, -.04), (.666, 0, 0, -.07)], bone='body', name='torso')
    c.ell((0, -.144, .68), (.156, .155, .144), bone='head', name='skull')
    c.ell((0, -.228, .607), (.145, .129, .081), bone='head', k=.019, name='jaw')
    c.ell((0, -.271, .629), (.11, .091, .047), bone='head', name='nose')
    c.ell((.158, .004, .24), (.12, .135, .137), bone='leg.L', both=True, name='thigh.L')
    c.tube([(.185, .016, .195), (.204, .001, .069)], r=[.088, .08], both=True, bone='leg.L', name='shin.L')
    c.ell((.206, -.052, .052), (.099, .127, .054), bone='leg.L', both=True, name='foot.L')
    body = m.add(c.build('body', Skin(DEEP, prim_color([c.prim_id(i) for i in ('skull', 'foot.L', 'foot.R',
                  'thigh.L', 'thigh.R', 'shin.L', 'shin.R')], RED),
                  band_layer('#b6303a', (0, .1, 1), [(.276, .36), (.376, .449)], prim=c.prim_id('torso')),
                  patch(PEACH, c=(0, -.301, .606), r=(.165, .186, .086))), tris=1170, face=False))

    # 甲片之间露深红石缝，背部中线外侧再错开半层
    def armor(name, solids, bone='body', pair=True, spots_n=0, sharp=39):
        if spots_n:
            sk = Skin(RED,
                      dots(GOLD, n=spots_n, r=(.014, .025), toward=(0, -1, .05), min_dot=-.61, seed=13), shade=.14)
            m.add(hard_part(name, solids, sk, bone=bone, sharp=58), both=pair)
        else:
            m.add(flat_part(name, solids, RED, hi=SUN, lo=DEEP, bone=bone, sharp=sharp), both=pair)

    armor('breast.L', [rock_pts((.096, -.19, .48), (.115, .08, .079), (6, -8, 0), n=14, seed=5)], spots_n=4)
    armor('belly', [rock_pts((0, -.18, .364), (.158, .071, .112), n=12, seed=9)], pair=False)
    m.add(point_gem((0, -.24, .411), (0, -1, 0), .037, r=.88, sides=5, top=.41,
                    col=GOLD, hi='#ffde58', lo='#ed881d', bone='body', name='heart'))
    armor('back', [rock_pts((0, .131, z), (.213, .109, .105), n=12, seed=i)
                   for i, z in enumerate((.343, .469, .565))], pair=False)
    armor('ridge.L', [prism_pts((.111, .125, z), (.27, 1, tilt), h, .057, sides=4, tip=.79, seed=3+i)
                      for i, (z, tilt, h) in enumerate(((.584, 1.3, .195), (.492, .78, .184),
                                                       (.39, .51, .137)))], sharp=23)
    armor('knee.L', [rock_pts((.185, -.088, .181), (.066, .049, .06), n=9, seed=7)], 'leg.L')
    armor('toes.L', [prism_pts((.207 + .054*i, -.147 + abs(i)*.019, .033), (.31*i, -1, -.3),
                                .088, (.035, .033), sides=4, tip=.69, seed=4+i) for i in (-1, 0, 1)], 'leg.L')
    m.add(limb(body, [(.173, -.018, .551), (.27, -.046, .437), (.304, -.121, .347), (.29, -.187, .272)],
               r=[.081, .076, .079, .07], bone='arm.L', skin=Skin(DEEP), tris=77), both=True)
    armor('cap.L', [rock_pts((.227, -.036, .554), (.127, .127, .111), n=15, seed=4)], 'arm.L', spots_n=11)
    armor('thorn.L', [prism_pts((.256, -.058, .614), (.58, .16, 1), .184, .065,
                                 sides=5, tip=.83, seed=8)], 'arm.L', sharp=22)
    armor('gauntlet.L', [rock_pts((.31, -.128, .362), (.104, .104, .127), (-27, 5, 0),
                                   n=15, seed=6)], 'arm.L', spots_n=8)
    armor('fist.L', [rock_pts((.295, -.2, .263), (.093, .081, .076), n=11, seed=7, box=3.3)], 'arm.L', spots_n=5)
    armor('knuckles.L', [rock_pts((.286 + i*.047, -.245, .233), (.034, .047, .04), n=8, seed=i+5)
                          for i in (-1, 0, 1)] + [rock_pts((.238, -.244, .287), (.046, .045, .045), n=9)], 'arm.L')
    m.add(limb(body, [p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=bones, name='tail',
               skin=Skin(RED, tube_bands(DEEP, t, [.24, .44, .63, .8, .91],
                         [(0, (0, 0, -1)), (.64, (.5, 1, -.6)), (1, (0, 1, 0))], w=.006, reach=192, power=6)),
               tris=165))
    for i, f in enumerate((.4, .66, .87)):
        v = (-.24, .11, 1) if i < 2 else (-.7, 0, 1)
        armor(f'barb{i}', [prism_pts(t.at(f), v, .107-i*.012, .044-i*.005, tip=.8, sides=4)],
              bones[0], pair=False)
    flame(m, TAIL[-1][:3], 'tail1', 1.06, 'tailfire', (.19, -1, 0), 211)
    flame(m, (0, -.115, .762), 'head', 1.085, 'blaze', (-.28, -1, 0), 258)
    for i, side in enumerate((-1, 1)):
        flame(m, (.095*side, -.092, .773), 'head', .68, f'flare{i}', (side * .44, -1, 0), 71)
    # 两颗飞散的小火星跟着火冠起伏
    for i, (x, z) in enumerate(((-.119, .978), (.088, 1.01))):
        spark = Puff([(0, 0), (-.015, .025), (.008, .069, 1), (.017, .031)],
                     at=(x, -.102, z), dir=(x, 0, 1), thick=.026, rim=.005)
        coal = m.add(spark.part(f'ember{i}', Skin('#ef5232'), bone='head', tris=30))
        coal.glow = .75
        coal.loose = True
    m.add(crown_spikes((0, -.139, .757), r=.144, band=.038, spike=.097, n=6,
                       th=.029, flare=1.054, col=RED, lo=DEEP, hi=SUN))
    m.add(point_gem((0, -.292, .808), (0, -1, 0), .026, r=1.04, sides=4, roll=0,
                    top=.51, col=GOLD, lo='#df7119', hi='#ffe449', bone='head', name='gem'))
    armor('temple.L', [rock_pts((.136, -.201, .661), (.047, .053, .06), n=8)], 'head')
    armor('brow.L', [rock_pts((.078, -.282, .741), (.076, .038, .023), (0, -23, 24),
                               n=10, seed=14)], 'head')
    face(m, body, style='bead', at=(0, -.293, .697), size=(.086, .089), gap=.078,
         iris=GOLD, rim=INK, pupil=INK, skin_col=RED, mouth=None, cheek=None)
    eyes_paint(m, iris='#ee9a21', pupil=INK, rim=INK, sclera='#ffce56', iris_r=.68, cut=.42, slope=.47)
    m.add(face_draw(body, (0, -.36, .598), [
        ('fill', [(.024, .0), (.037, .044), (.069, .01)], INK),
        ('fill', [(.032, .002), (.039, .035), (.062, .009)], '#fff5e9'),
        ('line', [(-.093, .022), (-.072, .003), (-.014, -.002), (.053, .004),
                  (.085, .02), (.099, .039)], .008, INK),
        ('line', [(.087, .04), (.1, .042), (.11, .038)], .007, INK),
        ('line', [(-.033, .054), (-.027, .05), (-.021, .042)], .008, INK),
        ('line', [(.021, .042), (.027, .05), (.033, .054)], .008, INK)]))
    tex_dense(m, {'cap*': .68, 'breast*': .78, 'fist*': .68, 'gauntlet*': .78, 'flare*': .55, 'ember*': .47, 'tail': .74,
                  'arm*': .42, 'crown': .55, 'blaze': .81, 'tailfire': .81})
    return m
