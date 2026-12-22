# 黑带王。肩背包进蓬松的火红领毛，黑耳尖、黑拳和黑尾尖呼应
from kit import *
from mons.punchy import frame, haunch, long_ears, long_tail, toes, jab
from mons.boxer import grin, glove, scarf_loop, focused, settle_eyes

FUR, CORAL, DARK, CREAM = '#ca3824', '#ff8063', '#aa283a', '#ffe6c6'
BLACK, INK = '#373432', '#1f1716'
TAIL = [(0, .126, .211), (-.101, .245, .205), (-.152, .379, .277),
        (-.168, .438, .43), (-.182, .46, .56), (-.221, .528, .639)]
MASK = [(0, .596), (.078, .609), (.091, .653), (.071, .674), (.046, .68), (0, .699)]
HOOD = [(0, .622), (.084, .628), (.108, .659), (.096, .706), (.097, .781, 1),
        (.058, .756), (0, .727)]


def mane(m):
    # 一整圈厚领毛向前合抱两颊，外沿翻起。内外色块顺着毛尖分叉
    outer = [(0, -.026), (.126, -.019), (.199, .025), (.185, .045, 1), (.245, .078, 1),
             (.218, .09, 1), (.263, .147), (.259, .214, 1), (.238, .198, 1), (.217, .268, 1),
             (.191, .255, 1), (.156, .32, 1), (.132, .3, 1), (.06, .361, 1), (.049, .34, 1), (0, .368)]
    ruff = Puff(outer, sym=True, at=(0, .057, .548), dir=(0, .12, 1),
                thick=.177, cup=.56, rim=.019, bend=6)
    inner = [(0, .008), (.189, .048), (.16, .076, 1), (.232, .133, 1), (.191, .136, 1),
             (.218, .201, 1), (.176, .185, 1), (.167, .263, 1), (.14, .233, 1),
             (.091, .314, 1), (.064, .28, 1), (0, .302)]
    coat = Skin(CORAL, ruff.fill('#b43b43', smooth_poly(inner, sym=True)),
                 ruff.edge('#de5345', .015))
    m.add(flat_decal(ruff.part('ruff', coat, bone='body', tris=424), ruff, res=132))


def belt(m):
    m.add(strip_decal(lathe_part('belt', Skin(BLACK, root(INK, end=.22)),
                      [(.284, 0), (.289, .154, 1), (.298, .159, 1), (.33, .159, 1),
                       (.337, .154, 1), (.342, 0)], slant=.012, segs=18, sy=1.12)))
    m.add(strip_decal(lathe_part('knot', Skin(BLACK), [(.269, 0), (.277, .026), (.314, .034),
                      (.333, .026), (.336, 0)], segs=8, c=(0, -.18))))
    end = Puff([(-.018, -.007), (.019, -.007), (.019, .106, 1), (-.019, .106, 1)],
               at=(.015, -.179, .304), dir=(.32, .09, -1), thick=.022, rim=.006, bend=8)
    m.add(flat_decal(end.part('end.L', Skin(BLACK, end.edge(INK, .006)), bone='body', tris=60), end), both=True)


def build():
    m = Mon('blackbelt', gait='biped', energy=.94, heaviness=1.27, habit='look',
            arms_wide=True, plant=True, ear_soft=.48, tail_wag=.53, attack_style='swipe')
    arm = [(.138, -.008, .512), (.204, -.019, .431), (.24, -.109, .34)]
    frame(m, .154, arm[0], (.232, -.168, .262), TAIL, .595, .8)
    c = Clay(k=.032)
    c.bean([(.146, 0, 0), (.237, .162, .163), (.278, .152, .167),
            (.326, .145, .152), (.459, .172, .137), (.517, .193, .133),
            (.644, 0, 0, -.022)], bones=['body', 'body', 'body', 'body', 'head'], name='torso')
    c.ell((.075, -.075, .451), (.094, .083, .087), bone='body', both=True, name='chest.L', crease=.38)
    c.ell((0, -.087, .699), (.125, .115, .113), bone='head', name='head')
    c.ell((0, -.151, .65), (.106, .09, .064), bone='head', name='chin')
    haunch(c, .139, .093)
    head = [c.prim_id('head'), c.prim_id('chin')]
    skin = Skin(FUR, patch(CREAM, c=(0, -.155, .362), r=(.137, .148, .221),
                           prim=[c.prim_id(n) for n in ('torso', 'chest.L', 'chest.R')]),
                patch(BLACK, shape='front', c=(0, 0, 0), poly=smooth_poly(HOOD, sym=True), prim=head),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), prim=head),
                *toes(c, .139, INK, BLACK),
                strokes('#c78157', [[(.021, -.15, .41), (.068, -.149, .391), (.118, -.14, .407)]],
                        depth=.038, w=.0045))
    body = m.add(c.build('body', skin, tris=1350, face=False, voxel=.009))
    long_ears(m, (.064, -.098, .766), .252, .047, FUR, INK, point=True, cap=BLACK, tris=188)
    long_tail(m, body, TAIL, [.101, .094, .066, .046, .032, .013], FUR, CREAM, end=BLACK, tris=359)
    m.add(limb(body, arm, r=[.078, .072, .047], skin=Skin(FUR), bone='arm.L', tris=146,
               more=lambda c: c.ell((.197, -.073, .446), (.059, .059, .072), bone='arm.L', crease=.48)), both=True)
    glove(m, arm[-1], (.245, -.174, .257), BLACK, '#19181a', True)
    mane(m)
    scarf_loop(m, .552, .191, DARK, CORAL, .055)
    flap = Puff([(-.039, -.016), (.042, -.016), (.043, .138, 1), (-.041, .138, 1)],
                at=(-.058, -.177, .511), dir=(-.11, .1, -1), thick=.033, rim=.009, bend=8)
    m.add(flat_decal(flap.part('sash', Skin(CORAL, flap.edge(DARK, .008),
                     band_layer(DARK, (0, 0, 1), [(.451, .489)])), bone='body', tris=78), flap))
    belt(m)
    face(m, body, style='bead', at=(0, -.197, .718), gap=.06, size=(.066, .066),
         iris=FUR, pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=BLACK)
    eyes_paint(m, painter=focused, ink=INK, iris=FUR)
    settle_eyes(m)
    grin(m, body, .645, -.245, INK, BLACK, True)
    tex_dense(m, {'tail': .81, 'scarf': .8, 'fist*': .78})
    return jab(m, 73, 4)

