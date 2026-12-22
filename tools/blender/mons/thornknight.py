# 荆棘骑士：宽肩长臂，额叶有缺刻，棕刺从后脑排到颈根
from kit import *
from mons.seedlet import frame, front
from mons.petalpal import foliage

GREEN, DEEP, INK, PALE = '#608c40', '#375e31', '#213e2d', '#d7d7c9'
BARK, LIGHT = '#70463d', '#8dc261'
TAIL = [(0, .14, .226), (-.107, .297, .199), (-.212, .401, .199),
        (-.31, .477, .29), (-.321, .5, .427)]
MASK = [(0, .107), (.103, .152), (.145, .235), (.121, .384), (.098, .553),
        (.154, .598), (.174, .691), (.138, .748), (.056, .739), (0, .741)]


def thorns(m, name, group, bone, pair=True):
    # 宽根嵌进皮下，刺尖向外弯，沿长度分出浅棕和深褐
    for i, (p, q, r) in enumerate(group):
        axis = np.subtract(q, p)
        h = np.linalg.norm(axis)
        spike = lathe_part(f'{i}_{name}', Skin(BARK, root('#482c27', end=.22, soft=.055),
                           tip('#a37458', start=.78, soft=.18)), [(0, 0), (.055*h, .82*r),
                           (.31*h, r), (.68*h, r*.59), (h, 0)], segs=6, bone=bone)
        spike.v[:, 0] += .13*r*np.sin(spike.v[:, 2]*np.pi/h)
        spike.v = spike.v @ frame_of(axis).T + np.array(p)
        m.add(strip_decal(spike, bins=12), both=pair)


def build():
    m = Mon('thornknight', gait='biped', heaviness=1.2, tail_wag=.58, ear_soft=.71, plant=True,
            habit='look', attack_style='swipe', arms_wide=True, punch=True)
    arm = [(.144, -.028, .537), (.248, -.071, .439), (.294, -.114, .334), (.299, -.158, .258)]
    frame(m, (.161, 0, .244), arm[0], arm[-1], TAIL, .568, .846)
    c = Clay(k=.042)
    c.bean([(.105, 0, 0), (.293, .211, .207), (.327, .202, .194),
            (.51, .182, .165), (.667, .171, .144, -.025), (.75, 0, 0, -.055)],
           bones=['body', 'head'], name='torso')
    c.ell((0, -.041, .699), (.181, .171, .166), bone='head', name='head')
    c.ell((0, -.149, .661), (.172, .154, .103), bone='head', name='snout', k=.044)
    c.ell((.101, -.126, .807), (.068, .054, .039), rot=(0, -28, 0), bone='head',
          name='brow.L', both=True, k=.026)
    c.tube([(.156, .008, .232), (.187, -.012, .185), (.178, -.021, .054)],
           r=[.084, .095, .058], bone='leg.L', both=True, k=.024, name='leg.L')
    c.ell((.179, -.054, .037), (.079, .105, .037), bone='leg.L', k=.02, both=True, name='foot.L')
    skin = Skin(GREEN, gradient(DEEP, axis=(0, 0, -1), lo=-.535, hi=-.035, alpha=.71),
                front(PALE, MASK, [c.prim_id(n) for n in ('torso', 'head', 'snout')]),
                front(BARK, [(0, .772, 1), (.073, .841), (.089, .899), (0, .902)]),
                spots('#658f40', [(.216, -.081, .19, .064)], stretch=(1, 1, 1.21)))
    body = m.add(c.build('body', skin, tris=1680, voxel=.009, face=False))
    m.add(limb(body, arm, r=[.065, .071, .066, .065], skin=Skin(GREEN, gradient(DEEP, by='u', lo=.48, hi=1)),
               tris=216), both=True)
    thorns(m, 'armour.L', [
        ((.191, -.017, .515), (.26, -.017, .596), .032),
        ((.289, -.089, .404), (.413, -.117, .46), .04),
        ((.32, -.138, .323), (.42, -.152, .339), .032),
        ((.269, -.172, .265), (.22, -.225, .22), .024),
        ((.304, -.173, .239), (.299, -.229, .156), .031),
        ((.338, -.152, .239), (.352, -.196, .167), .026)], 'arm.L')
    thorns(m, 'nails.L', [((.179+i*.042, -.108, .034), (.179+i*.075, -.19+abs(i)*.02, .011),
                          .029) for i in (-1, 0, 1)], 'leg.L')
    thorns(m, 'ridge', [((0, .049, .795), (0, .183, .882), .046),
                         ((0, .096, .733), (0, .234, .799), .05),
                         ((0, .11, .665), (0, .255, .699), .048)], 'head', False)
    tail_r = [.129, .11, .098, .069, .04]
    path = Path([(*p, r) for p, r in zip(TAIL, tail_r)], n=64)
    underside = [(0, (0, 0, -1)), (.52, (-.4, .36, -1)), (1, (-1, .63, 0))]
    tail_sk = Skin(GREEN, tube_belly(PALE, path, underside, width=57),
                   tube_crescents(BARK, path, [.371, .565, .746], underside, span=(-111, 111),
                                  var=.05, bend=.016, w=.063))
    m.add(limb(body, TAIL, r=tail_r, bones=['tail1', 'tail2'], skin=tail_sk, name='tail', tris=354))
    m.bone('ear.L', 'head', (0, -.124, .829), (-.103, -.131, 1.077))
    foliage(m, (0, -.124, .823), (-.436, .092, 1), 'ear.L', 'crest', .993, LIGHT, GREEN, INK, 265, True)
    foliage(m, TAIL[-1], (-.107, .038, 1), 'tail2', 'leaf', .948, LIGHT, GREEN, INK, 207)
    fan = Puff([(0, -.054), (.058, .028), (.078, .114, 1), (.054, .104, 1),
                (.062, .167), (.03, .211, 1), (.014, .182, 1), (0, .269, 1)],
               sym=True, at=(.069, .131, .493), dir=(1.12, .84, 1.12),
               face=(-.19, -.98, .39), thick=.056, rim=.01, cup=.09, bend=-11, size=1.24)
    m.add(fan.part('fan.L', Skin(GREEN, fan.along(LIGHT, .3, .94), fan.edge('#9fc763', .01),
                                fan.line(INK, [(0, .006), (.005, .155), (0, .299)], .006)),
                   bone='body', tris=164), both=True)
    face(m, body, style='bead', at=(0, -.211, .763), gap=.091, size=(.088, .094),
         iris=BARK, pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=GREEN)
    eyes_paint(m, iris=BARK, pupil='#362420', rim=INK, cut=.32, slope=.53, iris_r=.689, look=(-.11, -.15))
    m.add(face_draw(body, (0, -.302, .67), [
        ('fill', [(-.111, .03), (-.052, .011), (0, .006), (.065, .01), (.111, .03),
                  (.071, -.028), (0, -.041), (-.07, -.026)], INK),
        ('fill', [(-.097, .017), (0, -.001), (.097, .017), (.058, -.025),
                  (0, -.033), (-.059, -.022)], '#ffffff'),
        ('line', [(-.119, .025), (-.11, .032), (-.096, .025)], .0095, INK),
        ('line', [(.119, .025), (.11, .032), (.096, .025)], .0095, INK),
        ('line', [(-.035, .055), (-.023, .044)], .007, INK),
        ('line', [(.035, .055), (.023, .044)], .007, INK)], offset=.002))
    return tex_dense(m, {'fan*': .8, 'tail': .87})
