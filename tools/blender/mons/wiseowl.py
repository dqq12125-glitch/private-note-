# 智慧枭，四足着地，肩上黄铜齿轮护甲，金色机爪夹着硬封皮书。
from kit import *
from kit.parts import _wrap_part, _tube_mesh

FUR, DARK, COCOA, BIB = '#74574a', '#49332e', '#5b4038', '#d2c5bc'
BRASS, BRONZE, SHINE, INK = '#d6a458', '#966333', '#ffe095', '#3e271d'
NAVY, SLATE = '#354560', '#597291'


def block(c, r):
    return np.array(c) + np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1)
                                  for z in (-1, 1)]) * r


def scholar(m, body, center, normal):
    face(m, body, style='bead', at=(0, -.458, .715), size=(.098, .104), gap=.085,
         iris=SHINE, pupil=INK, rim=INK, mouth=None, cheek=None, skin_col='#f5e6cb')
    sclera_eyes(m, '#ffc959', pupil='#624333', rim=INK, frac=.8, inward=.07,
                fill=(.85, .86), glow='#ffd972', lift=.0003)
    m.add(strip_decal(glasses(body, center, normal, .061, tube=.009, h=.013,
                     col=SHINE, dark=BRONZE, tris=278), bins=12))
    m.add(strip_decal(beak((0, -.454, .667), dir=(0, -1, -.63), length=.074,
                     w=.036, h=.034, hook=.94, lower=.68, col=BRASS, lower_col=BRONZE, tris=95), bins=10))
    brow = Puff([(-.016, -.008), (.032, .029), (.11, .052), (.174, .085), (.201, .136, 1),
                 (.169, .123, 1), (.197, .181, 1), (.13, .125), (.048, .066)],
                at=(.022, -.444, .758), dir=(0, .12, 1), face=(.54, -1, 0), thick=.048, rim=.009)
    m.add(flat_decal(brow.part('brow.L', Skin(FUR, brow.edge(DARK, .01),
          brow.line(COCOA, [(.012, .019), (.087, .069), (.181, .142)], .009)), bone='head', tris=116), brow), both=True)
    # 方帽的前沿向下微倾，金穗垂在右侧帽角外。
    m.add(strip_decal(lathe_part('cap', Skin(NAVY, band_layer(SLATE, (0, 0, 1), [(.896, .93)])),
          [(.859, 0), (.865, .111), (.886, .107), (.932, .099), (.934, 0)],
          c=(0, -.261), segs=12, bone='head'), bins=16))
    board = np.array([(x, y-.263, .943 + .195*y + z)
                      for x, y in [(0, -.16), (.172, 0), (0, .16), (-.172, 0)] for z in (-.009, .009)])
    m.add(flat_part('board', [board], NAVY, hi=SLATE, lo='#1d253b', bone='head'))
    cord = [(0, -.263, .958), (.119, -.263, .959), (.166, -.266, .951), (.169, -.268, .885)]
    m.add(strip_decal(_wrap_part('cord', *_tube_mesh(cord, .006, segs=5, samples=5, round_cap=0),
                                 Skin(BRASS), bone='head'), bins=8))
    m.add(flat_part('tassel', [cone_pts(cord[-1], (.169, -.268, .837), .009, .021, sides=7)],
                    BRASS, hi=SHINE, lo=BRONZE, bone='head'))


def armor(m):
    # 齿轮封住内侧，晶柱底部埋入轮毂。手掌下面的三节金指抱住书脊。
    for i, (pos, axis, diameter, bone) in enumerate([
            ((.268, -.2, .55), (.796, -.61, .098), .266, 'spine2'),
            ((.334, -.345, .279), (.56, -.83, .04), .172, 'arm.L')]):
        n = unit(axis)
        p = np.array(pos)
        m.add(gear(p, n, size=diameter, teeth=9 if not i else 7, depth=.16, hole=.65,
                   col=BRASS, dark='#695549', side=BRONZE, bone=bone,
                   thick=.048, back=True, name=f'wheel{i}.L'), both=True)
        rays = []
        for k, (dx, dy, dz, scale) in enumerate([(.235, -.36, 1, .57), (.934, -.61, .81, .74),
                                                 (.87, -.62, .21, .56)]):
            d = unit((dx, dy, dz))
            h = diameter * scale
            rays.append(prism_pts(p + n*.034 + d*.016, d, h, diameter*.127,
                                   sides=4, tip=.49, bury=.024, roll=k*27, jit=.035))
        m.add(flat_part(f'crystals{i}.L', rays, '#ffdf92', hi='#fffbe2', lo='#bb8147', bone=bone), both=True)
    m.bone('arm.L', 'spine2', (.22, -.184, .489), (.308, -.323, .286), both=True)
    palm = Clay()
    palm.tube([(.234, -.167, .485), (.311, -.217, .388), (.31, -.326, .27)],
              r=[.081, .073, .078], bone='arm.L')
    m.add(palm.build('arm.L', Skin(COCOA, band_layer(BRONZE, (0, 0, 1), [(.331, .362)])),
                      tris=105, face=False, sym=False), both=True)
    digits = [cone_pts((.3 + j*.032, -.33, .27), (.252 + j*.032, -.391, .219 + j*.013),
                       .022, .018, sides=5) for j in range(3)]
    m.add(strip_decal(hard_part('digits.L', digits, Skin(BRASS), bone='arm.L', sharp=78), bins=8), both=True)
    m.add(flat_part('cover', [block((x, -.365, .298), (.008, .074, .094)) for x in (.211, .266)],
                    '#704731', hi='#89603e', lo=DARK, bone='arm.L'))
    m.add(flat_part('pages', [block((.238, -.365, .298), (.026, .072, .085))],
                    '#edce9c', hi='#ffedc8', lo='#b88d62', bone='arm.L'))
    m.add(flat_part('binding', [block((.238, -.435, z), (.036, .011, .012)) for z in (.217, .38)],
                    BRASS, hi=SHINE, lo=BRONZE, bone='arm.L'))


def build():
    m = Mon('wiseowl', gait='quad', energy=.75, heaviness=1.22, habit='look',
            attack_style='lunge', tail_wag=.43, plant=True)
    quad_rig(m, hip=(0, .21, .356), chest=(0, -.221, .54), top=(0, -.291, .876),
             legs=(.176, -.177, .23, .297), tail=[(0, .309, .361), (0, .581, .18)])
    c = Clay(k=.047)
    c.ell((0, .072, .376), (.251, .371, .222), bone='body', name='torso')
    c.ell((0, -.144, .46), (.26, .25, .257), bone='spine2', name='chest')
    c.ell((0, -.262, .704), (.233, .205, .19), bone='head', name='head', k=.021)
    for tag, x, y in [('fl', .176, -.177), ('bl', .17, .23)]:
        bn = 'leg.' + tag
        c.ell((x, y, .264), (.105, .124, .175), bone=bn, name='haunch.'+tag, both=True)
        c.tube([(x, y, .23), (x, y+.014, .15), (x, y-.01, .071)],
               r=[.092, .074, .073], bone=bn, name=bn, both=True, k=.026)
        c.ell((x, y-.038, .038), (.083, .099, .038), bone=bn, name='paw.'+tag, both=True, k=.016)
    lc, ln, lens = lens_in(c, (.084, -.455, .715), r=.061, h=.013, dir=(.15, -1, 0), k=.009)
    breast = [(0, .29, 1), (.043, .342, 1), (.054, .319, 1), (.098, .371, 1),
              (.112, .354, 1), (.165, .47), (.14, .57), (0, .57)]
    head = c.prim_id('head')
    skin = Skin(FUR, gradient(COCOA, axis=(0, .4, -1), lo=-.62, hi=-.13),
                patch('#b39a8f', c=(0, -.158, .22), r=(.25, .432, .28),
                      prim=[c.prim_id('torso'), c.prim_id('chest')]),
                patch(BIB, shape='front', c=(0, 0, 0), poly=smooth_poly(breast, sym=True), prim=c.prim_id('chest')),
                patch(BIB, c=(0, -.422, .588), r=(.116, .092, .076), prim=head),
                ring(BRASS, (.083, -.45, .712), size=.113, both=True, prim=head, edge_col=BRONZE, edge_w=.005),
                diamond('#ffedbb', (0, -.45, .805), size=.035, aspect=.53, prim=head, edge_col=INK, edge_w=.003),
                diamond('#ffedbb', (.046, -.45, .816), size=.019, aspect=.52, both=True, rot=31, prim=head),
                fur_strokes(DARK, n=17, seed=7, size=.047, c=(0, .36, .447), spread=(.21, .1, .18),
                            dir=(0, 1, .56), up=(0, 0, 1), style='v', prim=c.prim_id('torso'), alpha=.78),
                prim_color(lens, '#f5e6cb'), prim_color([c.prim_id('paw.fl'), c.prim_id('paw.fr')], BRASS))
    body = m.add(c.build('body', skin, tris=1380, face=False))
    scholar(m, body, lc, ln)
    armor(m)

    # 围巾向前垂下，棕色折纹绕过整个后领。
    m.add(lathe_part('scarf', Skin('#73513b', band_layer('#49332b', (0, -.27, 1),
                      [(.554, .567), (.608, .621), (.641, .659)])),
                     [(.459, 0), (.491, .229), (.523, .245), (.548, .242),
                      (.57, .25), (.598, .242), (.606, 0)], slant=.062,
                     slant_dir=0, c=(0, -.235), segs=15, bone='spine2'))
    for tag, x, y in [('fl', .176, -.177), ('bl', .17, .23)]:
        talons = [cone_pts((x+j*.045, y-.098, .045), (x+j*.062, y-.165+abs(j)*.014, .006),
                           .025, 0, sides=6) for j in (-1, 0, 1)]
        m.add(strip_decal(hard_part('claws.'+tag, talons, Skin(DARK), sharp=70,
                        bone='leg.'+tag), bins=8), both=True)
    m.add(feather_fan((0, .331, .371), n=3, length=.335, width=.069, spread=44,
                      aim=(0, .94, -.62), face=(0, .68, 1), shrink=.17, stagger=.01,
                      thick=.059, rim=.011, bend=-14, tris=58, bone='tail1',
                      skin=lambda i, p, l: Skin(COCOA, p.edge(DARK, .013),
                                                 p.line('#39241e', [(0, .015), (0, l*.89)], .008))))
    tex_dense(m, {'arm*': .62, 'scarf': .65, 'cap': .55, 'fan*': .57, 'beak': .7})
    return m
