# 熔岩石，橘红皮肤，棕色钝岩刺和脚爪，咧嘴时只露一颗犬牙
from kit import *

RED, SUN, DEEP = '#dc4627', '#f86236', '#a22e1b'
ROCK, LIT, UMBER = '#794b39', '#a76e4a', '#502d25'
PEACH, INK = '#fbc394', '#502019'
TAIL = [(0, .115, .286, .131), (.061, .249, .235, .106),
        (.204, .355, .224, .086), (.337, .416, .274, .028)]


def build():
    m = Mon('lavarock', gait='biped', heaviness=1.23, energy=.94, plant=True,
            arms_wide=True, attack_style='swipe', punch=True, tail_wag=.56, habit='look')
    m.bone('body', None, (0, 0, .157), (0, -.041, .596))
    m.bone('head', 'body', (0, -.041, .596), (0, -.136, .886))
    m.bone('leg.L', None, (.156, .02, .249), (.173, -.006, 0), both=True)
    m.bone('arm.L', 'body', (.179, -.018, .571), (.283, -.173, .304), both=True)
    t = Path(TAIL)
    bones = t.chain(m, 'tail', 0, 1, 2)

    c = Clay(k=.035)
    c.bean([(.145, 0, 0), (.344, .239, .223), (.394, .234, .224), (.553, .206, .182),
            (.62, .168, .149, -.029), (.717, 0, 0, -.055)], bone='body', name='torso')
    c.ell((0, -.128, .721), (.186, .179, .176), bone='head', name='head')
    c.ell((0, -.224, .632), (.178, .152, .098), bone='head', k=.035, name='jaw')
    c.ell((0, -.281, .659), (.124, .092, .067), bone='head', name='nose')
    c.ell((.149, .013, .224), (.104, .126, .126), both=True, bone='leg.L', name='hip.L')
    c.tube([(.165, .021, .191), (.178, .008, .074)], r=[.085, .09], both=True, bone='leg.L', name='shin.L')
    c.ell((.18, -.042, .058), (.101, .138, .06), bone='leg.L', both=True, name='foot.L')
    skin = Skin(RED, gradient(DEEP, axis=(0, 0, -1), lo=-.46, hi=-.15, alpha=.46),
                patch(PEACH, c=(0, -.209, .355), r=(.157, .158, .204), prim=c.prim_id('torso')),
                patch(PEACH, c=(0, -.3, .626), r=(.197, .194, .101)),
                patch(SUN, c=(0, -.202, .883), r=(.088, .074, .052), edge_col=DEEP, edge_w=.007))
    body = m.add(c.build('body', skin, tris=1650, face=False))
    # 浅胸甲下缘中间收起
    bib = Puff([(0, .06), (.111, .043), (.145, -.022), (.121, -.072),
                (0, -.053), (-.121, -.072), (-.145, -.022), (-.111, .043)],
               at=(0, -.185, .485), dir=(0, .41, 1), thick=.087, rim=.018, cup=-.27)
    m.add(bib.part('plate', Skin(PEACH, bib.edge('#d98863', .012)), bone='body', tris=196))
    # 背甲从后颈包到腰部，三颗大背石有截平的石顶
    shell = Clay(k=.01)
    shell.ell((0, .114, .501), (.237, .184, .296), rot=(18, 0, 0), bone='body')
    m.add(shell.build('shell', Skin(DEEP, band_layer(RED, (0, .34, 1),
                      [(.36, .478), (.493, .622), (.638, .779)])), tris=262, face=False))
    rows = [((0, .131, .734), (0, .42, 1), .181, .096),
            ((0, .221, .63), (0, .8, .83), .215, .106),
            ((0, .262, .486), (0, 1, .45), .184, .096)]
    rocks = [prism_pts(a, v, h, r, sides=7, tip=.36, table=.49, taper=.2, seed=i+3)
             for i, (a, v, h, r) in enumerate(rows)]
    m.add(flat_part('ridge', rocks, ROCK, hi=LIT, lo=UMBER, sharp=38))
    m.add(limb(body, [p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=bones,
               skin=Skin(RED, tube_bands(DEEP, t, [.42, .69], [(0, (0, 0, -1)), (1, (.3, .25, -1))],
                                         reach=180, w=.006, power=4),
                         tube_belly(PEACH, t, [(0, (0, 0, -1)), (1, (.3, .25, -1))], width=68)),
               name='tail', tris=224))
    m.add(limb(body, [(.177, -.01, .557), (.256, -.05, .485), (.291, -.113, .393),
                      (.286, -.182, .319)], r=[.074, .076, .09, .08], bone='arm.L',
               skin=Skin('#b53720'), tris=157), both=True)
    upper = rock_pts((.224, -.028, .566), (.097, .12, .094), n=23, seed=2)
    m.add(hard_part('shoulder.L', [upper], Skin(ROCK, patch(RED, c=(.265, -.068, .637),
                    r=(.103, .104, .071))), bone='arm.L', sharp=42), both=True)
    fore = [rock_pts((.307, -.129, .39), (.105, .102, .144), (-22, -9, 0), n=26, seed=7),
            rock_pts((.283, -.194, .317), (.09, .091, .079), n=16, seed=8)]
    m.add(flat_part('cuff.L', fore, RED, hi=SUN, lo=DEEP, bone='arm.L', sharp=42), both=True)
    fingers = [prism_pts((.283 + .052*i, -.234, .285 + abs(i)*.012), (.2*i, -.54, -1),
                         .083, (.035, .035), sides=6, tip=.68, seed=i+3) for i in (-1, 0, 1)]
    fingers.append(prism_pts((.232, -.23, .342), (-.65, -.64, -.55), .069, .032, sides=6, tip=.62))
    m.add(flat_part('fingers.L', fingers, ROCK, hi=LIT, lo=UMBER, bone='arm.L', sharp=49), both=True)
    toes = [prism_pts((.182 + .056*i, -.134 + abs(i)*.014, .036), (.33*i, -1, -.29),
                      .103, (.038, .035), sides=6, tip=.72, seed=4+i) for i in (-1, 0, 1)]
    toes.append(rock_pts((.185, -.091, .167), (.067, .045, .052), n=16))
    m.add(flat_part('toes.L', toes, ROCK, hi=LIT, lo=UMBER, bone='leg.L', sharp=50), both=True)
    # 斜着压下的眉骨，外侧更厚
    brow = [(.047, -.31, .772), (.093, -.284, .798), (.132, -.248, .807)]
    m.add(limb(body, brow, r=[.024, .032, .03], skin=Skin(RED), bone='head', name='brow.L',
               tris=106, voxel=.006), both=True)
    face(m, body, style='bead', at=(0, -.294, .739), gap=.083, size=(.084, .098),
         iris=ROCK, pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=RED)
    eyes_paint(m, iris='#985536', pupil=INK, rim=INK, iris_r=.62, cut=.51, slope=.36)
    m.add(face_draw(body, (0, -.373, .624), [
        ('fill', [(.055, .001), (.098, .016), (.084, -.018)], INK),
        ('fill', [(.064, .001), (.093, .011), (.083, -.012)], '#fff5e9'),
        ('line', [(-.106, .025), (-.078, .002), (-.024, -.005), (.051, -.001),
                  (.093, .015), (.109, .043)], .008, INK),
        ('line', [(.101, .043), (.109, .046), (.116, .04)], .007, INK),
        ('line', [(-.038, .065), (-.029, .061), (-.024, .054)], .009, INK),
        ('line', [(.024, .054), (.03, .061), (.04, .064)], .009, INK)], offset=.0024))
    f = Puff([(0, 0), (-.05, .026), (-.046, .076), (.001, .122), (0, .161, 1),
              (.036, .135), (.039, .086), (.057, .056), (.036, .01)],
             at=(0, -.128, .908), dir=(0, 0, 1), face=(-.34, -1, 0), thick=.093, rim=.014)
    fireball = m.add(f.part('flame', Skin('#ff8024', f.edge('#eb4819', .009),
                         f.fill('#ffe368', [(0, .009), (-.025, .034), (.005, .093, 1),
                                            (.011, .044), (.026, .05, 1), (.024, .019)]), shade=0),
                         bone='head', tris=262))
    fireball.glow = .88
    fireball.loose = True
    return m
