# 萤火虫，蜜色分节尾沿右后方挑起，末梢嵌入带白焰心的灯火。
from kit import *
from kit.parts import _tube_mesh, _wrap_part

GOLD, AMBER, CREAM, INK, RED = '#ffba49', '#d97829', '#fff0c9', '#78371c', '#fa5939'
MASK = [(0, .454), (.103, .469), (.172, .51), (.184, .563), (.161, .583, 1),
        (.161, .657), (.133, .724), (.086, .746), (.041, .732), (0, .709)]
TAIL = [(0, .085, .215), (.04, .169, .187), (.087, .242, .165), (.142, .302, .153),
        (.194, .355, .16), (.242, .402, .183), (.279, .444, .218), (.306, .473, .258)]


def wings(m):
    # 两组翅脉的分叉落在翅沿，正反面共用一张图。
    for bn, pos, outline, veins in [
            ('wing.L', (.09, .069, .438),
             [(-.035, -.012), (.012, .067), (.18, .189), (.338, .251),
              (.405, .235), (.382, .133), (.29, .053), (.167, .003)],
             [[(0, 0), (.138, .071), (.23, .141), (.259, .188), (.165, .18)],
              [(.251, .187), (.311, .226), (.36, .248)], [(.238, .152), (.317, .169), (.41, .179)],
              [(.18, .094), (.245, .099), (.349, .103)], [(.079, .04), (.165, .048), (.277, .03)],
              [(.069, .034), (.126, .102), (.161, .188)]]),
            ('wing.bl', (.096, .081, .411),
             [(-.012, .002), (.087, .033), (.222, .018), (.276, -.02),
              (.231, -.069), (.139, -.079), (.046, -.047)],
             [[(0, .006), (.119, -.005), (.195, -.013), (.254, .011)],
              [(.089, -.004), (.151, -.085)], [(.165, -.012), (.232, -.073)],
              [(.218, -.006), (.288, -.04)]])]:
        wing, w = bug_wing(outline, at=pos, dir=(0, 0, 1), face=(.17, -1, 0),
                           veins=veins, col='#fffaf0', edge='#ad6429', edge_w=.011,
                           vein='#cb803c', vein_w=.0065, thick=.026, rim=.007,
                           bend=-7 if bn == 'wing.L' else 0, bone='wing.L', name=bn, tris=180 if bn == 'wing.L' else 112)
        if bn == 'wing.L':
            m.bone(bn, 'body', pos, w.at(.23, .155), both=True)
        m.add(pair_parts([wing, wing.mirrored()]))


def lantern(m):
    m.bone('tail1', 'body', TAIL[0], TAIL[3])
    m.bone('tail2', 'tail1', TAIL[3], TAIL[-1])
    # 两圈之间收腰，深琥珀色沿着整圈延伸。
    pts, radii = [], []
    for i, (p, r) in enumerate(zip(TAIL, [.102, .118, .099, .075, .059, .045, .031, .008])):
        if i:
            pts.append(tuple((np.array(p)+TAIL[i-1])*.5))
            radii.append(r*1.2)
        pts.append(p)
        radii.append(r*.94)
    skin = Skin(GOLD, gradient(AMBER, axis=(0, 0, -1), lo=-.208, hi=-.094),
                band_layer('#99441d', (.72, .77, 0), [(.225, .235), (.311, .321), (.386, .396), (.45, .459)]))
    m.add(_wrap_part('tail', *_tube_mesh(pts, radii, segs=9, samples=19), skin, bones=['tail1', 'tail2']))
    blaze = Puff([(0, 0), (-.085, .035), (-.104, .129), (-.062, .212, 1), (-.045, .185),
                  (.007, .258), (.047, .348, 1), (.045, .264), (.111, .193), (.082, .128, 1),
                  (.111, .162, 1), (.105, .073), (.064, .018)],
                 at=(.287, .458, .171), dir=(.18, .14, 1), face=(.8, -.7, 0), thick=.145, rim=.018)
    inner = [(0, .01), (-.067, .043), (-.067, .112), (-.013, .16), (.015, .221, 1),
             (.048, .161), (.042, .092, 1), (.075, .119, 1), (.063, .052)]
    flame = blaze.part('flame', Skin('#ff9125', blaze.edge('#f55816', .011),
                      blaze.fill('#fff16e', inner), blaze.fill('#fffad7', [(x*.7, y*.69) for x, y, *_ in inner])),
                       bone='tail2', tris=271)
    flame.glow = .93
    m.add(flame)


def build():
    m = Mon('firefly', gait='biped', ear_soft=1.04, tail_wag=.39, energy=.94, attack_style='tail',
            fx=[fx_buzz(['wing.L', 'wing.R'], hz=5, deg=14, clips=('idle', 'happy'))])
    m.bone('body', None, (0, 0, .12), (0, -.071, .485))
    m.bone('head', 'body', (0, -.071, .485), (0, -.101, .8))
    m.bone('leg.L', None, (.112, -.004, .157), (.112, -.026, 0), both=True)
    c = Clay(k=.03)
    c.bean([(.094, 0, 0, .024), (.206, .18, .17, .021), (.264, .172, .163),
            (.417, .134, .126, -.048), (.518, .136, .125, -.071), (.639, 0, 0, -.09)],
           bones=['body', 'head'], name='torso')
    c.ell((0, -.105, .636), (.213, .189, .188), bone='head', name='head')
    c.ell((0, -.166, .559), (.201, .161, .112), bone='head', name='chin')
    c.tube([(.111, -.011, .153), (.122, 0, .093), (.121, -.009, .033)],
           r=[.041, .037, .029], k=.012, bone='leg.L', name='leg.L', both=True)
    c.ell((.121, -.041, .023), (.034, .058, .023), bone='leg.L', name='foot.L', both=True, k=.016)
    legs = [c.prim_id(n) for n in ('leg.L', 'leg.R', 'foot.L', 'foot.R')]
    skin = Skin(GOLD, gradient(AMBER, axis=(0, 0, -1), lo=-.4, hi=-.11, alpha=.67),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True),
                      prim=[c.prim_id('head'), c.prim_id('chin')], depth=.02),
                patch(CREAM, c=(0, -.196, .48), r=(.098, .079, .09), prim=c.prim_id('torso')),
                prim_color(legs, '#d53f2d'))
    body = m.add(c.build('body', skin, tris=1460, face=False))
    face(m, body, style='bead', at=(0, -.301, .637), size=(.091, .108), gap=.096,
         iris=GOLD, pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=CREAM)
    sclera_eyes(m, '#bc6b28', pupil=INK, rim=INK, frac=.8, inward=.19,
                fill=(.805, .858), glow='#ffb748', lift=.0006)
    m.add(face_draw(body, (0, -.33, .554), [
        ('line', [(-.05, .007), (-.03, -.009), (0, -.012), (.028, -.006), (.047, .009)], .007, INK),
        ('line', [(.041, .012), (.055, .006)], .006, INK)]))

    for bn, pts in [
            ('arm.L', [(.113, -.098, .423), (.142, -.156, .379), (.117, -.218, .354),
                       (.074, -.24, .334), (.052, -.247, .303)]),
            ('arm.bl', [(.151, -.045, .329), (.172, -.103, .27), (.157, -.145, .245),
                        (.111, -.193, .23), (.082, -.202, .224)])]:
        m.bone(bn, 'body', pts[0], pts[-1], both=True)
        m.add(strip_decal(limb(body, pts, r=[.027, .025, .031, .033, .022], bone=bn,
                   skin=Skin(RED, tip('#d83f29', start=.72, soft=.24)), voxel=.006, tris=124), bins=16), both=True)
    ant = [(.077, -.19, .785), (.091, -.223, .873), (.115, -.274, .934), (.129, -.33, .968),
           (.132, -.368, .965)]
    m.bone('ear.L', 'head', ant[0], ant[-1], both=True)
    m.add(strip_decal(_wrap_part('antenna.L', *_tube_mesh(ant, [.011, .011, .01, .019, .023],
                segs=6, samples=8), Skin('#c96a2d', tip('#ffce62', start=.78, soft=.14)), bone='ear.L')), both=True)
    wings(m)
    lantern(m)
    tex_dense(m, {'flame': .72, 'tail': .71})
    return m
