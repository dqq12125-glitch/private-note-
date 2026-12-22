# 电线狼：金黄短毛，烟灰色蓬鬃和回绕一圈的双脚插头尾
from kit import *
from kit.parts import _tube_mesh, _wrap_part

GOLD, CREAM, INK = '#ffdf46', '#fff5d2', '#292832'
FUR, DARK, ASH = '#565352', '#3d3e43', '#686360'
MASK = [(0, .573), (.107, .591), (.179, .653), (.187, .7), (.154, .711, 1),
        (.165, .723, 1), (.132, .747), (.111, .757), (.078, .746), (0, .707)]
# 线圈斜放，两段交错而过；插脚向上、略朝头部倾斜
CABLE = [(0, .398, .422), (-.073, .513, .338), (-.17, .627, .311),
         (-.26, .734, .382), (-.275, .753, .518), (-.224, .681, .591),
         (-.138, .62, .579), (-.095, .633, .458), (-.153, .731, .36),
         (-.251, .846, .352), (-.34, .891, .438), (-.352, .853, .561), (-.327, .807, .669)]


def plug(m):
    m.add(strip_decal(_wrap_part('cord', *_tube_mesh(CABLE, .024, segs=6, samples=32),
                     Skin(DARK), bones=['tail1', 'tail2'], line=.75), bins=16))
    axis = unit((.47, -.215, .858))
    origin = np.asarray(CABLE[-1])
    side = unit((.855, .501, -.342))
    def pt(h, dx=0):
        return origin + axis*h + side*dx

    socket = Clay(k=.004)
    socket.disc(pt(.021), .043, .039, axis=axis, bone='tail2', name='joint')
    socket.disc(pt(.084), .074, .053, axis=axis, bone='tail2', name='case')
    socket.disc(pt(.114), .084, .013, axis=axis, bone='tail2', name='lip')
    m.add(socket.build('socket', Skin(FUR,
          band_layer(INK, axis, [(.001, .008), (.021, .029), (.066, .073), (.094, .102)], origin=origin),
          band_layer(ASH, axis, [(.117, .13)], origin=origin)), tris=164, voxel=.008, face=False))
    for j, dx in enumerate((-.036, .036)):
        pin = _wrap_part('pin'+str(j), *_tube_mesh([pt(.112, dx), pt(.208, dx)], .016,
                         segs=6, samples=3), Skin('#bcbfbe', band_layer('#818180', axis,
                         [(.166, .174)], origin=origin)), bone='tail2')
        m.add(strip_decal(pin, bins=12))


def build():
    m = Mon('wirewolf', gait='quad', attack_style='lunge', energy=1.06, habit='tail_wag',
            ear_soft=.77, tail_wag=.43)
    quad_rig(m, hip=(0, .303, .414), chest=(0, -.21, .444), neck=(0, -.27, .592),
             top=(0, -.306, .924), legs=(.134, -.216, .303, .351), tail=[CABLE[0], CABLE[2], CABLE[3]])
    c = Clay(k=.036)
    c.tube([(0, .32, .409), (0, .036, .397), (0, -.21, .418)], r=[.151, .159, .19],
           bones=['body', 'spine2'], name='torso')
    c.ell((.119, .32, .341), (.098, .139, .128), bone='leg.bl', both=True, name='hip.L')
    c.ell((0, -.204, .546), (.238, .22, .228), bone='neck', name='ruff')
    c.ell((0, -.312, .748), (.221, .195, .187), bone='head', name='head')
    c.ell((0, -.433, .677), (.158, .136, .104), bone='head', name='muzzle')
    for i, z in enumerate((.674, .723)):
        lock(c, [(.126, -.326, z+.026), (.192, -.319, z), (.25, -.291, z-.012)],
             .058, both=True, bone='head', name=f'cheek{i}.L')
    pr = (.078, .105, .058)
    pf = leg(c, (.133, -.216, .369), (.141, -.24, 0), r=(.09, .055), paw=pr, bone='leg.fl')
    pb = leg(c, (.136, .308, .304), (.132, .39, 0), r=(.084, .055), paw=pr, bone='leg.bl',
             knee=(.127, .41, .174))
    # 虎斑穿过脊线，在腰侧收尖，两道护腕绕满前腿
    def tiger(ctx, col):
        x, y, z = ctx.pos.T
        stripe = np.minimum(abs(y-.078+.32*(z-.527)), abs(y-.241+.29*(z-.527)))
        back = (stripe < .036*np.clip((z-.414)/.118, 0, 1)**.5) & (z > .414)
        brow = (abs(x) < .06*np.clip((z-.799)/.114, 0, 1)**.65) & ((y+.35)**2 + (x*1.48)**2 < .138**2)
        col[back | brow] = rgb(FUR)
        return col

    skin = Skin(GOLD, gradient('#dfac36', axis=(0, 0, -1), lo=-.445, hi=-.226, alpha=.64),
                patch(CREAM, c=(0, -.041, .17), r=(.166, .32, .165), prim=c.prim_id('torso')),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True),
                      prim=[c.prim_id('head'), c.prim_id('muzzle')]),
                spots(CREAM, [(.087, -.459, .831, .027)], stretch=(1, 2, .59)),
                tiger, prim_color(c.prim_id('ruff'), FUR),
                band_layer(FUR, (0, -.11, 1), [(.126, .153), (.184, .212)],
                           prim=[c.prim_id('leg.fl'), c.prim_id('leg.fr')]),
                strokes(INK, paw_toes(pf, pr)+paw_toes(pb, pr), w=.0055))
    body = m.add(c.build('body', skin, tris=1810, face=False))
    face(m, body, style='bead', at=(0, -.514, .775), gap=.09, size=(.083, .086),
         iris='#43c9f8', pupil='#294582', rim=INK, mouth=None, cheek=None, skin_col=CREAM)
    eyes_paint(m, iris='#398edd', pupil='#273777', rim=INK, iris_r=.79, look=(-.125, -.06))
    m.add(face_draw(body, (0, -.561, .686), [
        ('line', [(-.073, -.02), (-.047, -.045), (0, -.04), (.051, -.05), (.086, -.027), (.104, .009)], .009, INK),
        ('line', [(.097, .012), (.114, .006)], .007, INK),
        ('fill', [(.058, -.049), (.074, -.066), (.084, -.031)], '#fffef8'),
        ('line', [(.058, -.049), (.074, -.066), (.084, -.031)], .006, INK),
        ('fill', [(-.038, .024), (0, .034), (.038, .024), (0, -.012)], INK),
        ('oval', (-.004, .022, .023, .006), '#858688')], n=9, offset=.005))
    e = Puff([(-.045, -.012), (-.075, .077), (-.055, .17), (.003, .189), (.071, .108),
              (.078, .054), (.011, -.026)], at=(.139, -.311, .921), dir=(.49, -.84, -.56),
             face=(.36, -1, .51), thick=.086, rim=.021, bend=-29)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .168), both=True)
    m.add(e.part('ear.L', Skin(FUR, e.edge(DARK, .013),
                 e.line(INK, [(.052, .122), (.05, .066), (.018, .024), (-.01, .05)], .009)),
                 bone='ear.L', tris=125), both=True)
    # 一圈交叠的尖毛，前胸两层，后颈沿脊线分开
    for i, (x, y, z, dx, dy, dz, h) in enumerate([
            (.049, -.359, .537, .25, -.32, -1, .211), (.059, -.405, .603, .31, -.23, -1, .152),
            (.151, -.298, .571, .69, -.18, -.83, .207), (.153, -.216, .607, 1, .12, -.53, .146),
            (.126, -.122, .58, .74, .72, -.55, .169), (.055, -.085, .61, .38, 1, -.22, .152)]):
        f = Puff([(-.081, .002), (.071, -.027), (.085, h*.45), (.002, h, 1), (-.072, h*.53)],
                 at=(x, y, z), dir=(dx, dy, dz), face=(x*6, (y+.226)*6, .52), thick=.107, rim=.018)
        m.add(f.part(f'lock{i}.L', Skin(FUR if i % 2 == 0 else ASH, f.edge(DARK, .019),
                     f.along(DARK, .54, .97)), bone='neck', tris=60), both=True)
    tex_dense(m, {'lock*': .56, 'ear*': .73, 'socket': .75})
    plug(m)

    def sniff(cw):
        if cw.name == 'idle':
            for i in range(cw.span + 1):
                phase = i / cw.span * 2 * np.pi
                add_turn(cw, 'head', i + 1, (1, 0, 0), 4 + 1.6 * np.cos(phase))

    return clip_tweak(m, sniff)