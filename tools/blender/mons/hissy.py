# 嘶嘶蛇，尾梢绕到胸前，耳心与下巴同色
from kit import *
from kit.parts import _tube_mesh, _wrap_part

LILAC, MILK, LIME, INK = '#a77ed0', '#ddf1ff', '#d3e25a', '#53325e'
BODY = [(0, -.116, .675, .142), (0, -.095, .538, .142), (-.028, -.119, .396, .148),
        (-.043, -.182, .245, .154), (.008, -.212, .167, .163), (.138, -.201, .159, .151),
        (.293, -.132, .227, .115), (.347, .031, .36, .112), (.222, .146, .389, .109),
        (.061, .15, .343, .117), (-.117, .123, .247, .118), (-.34, -.04, .132, .131),
        (-.331, .168, .13, .129), (-.095, .301, .123, .122), (.111, .33, .114, .113),
        (.327, .269, .106, .105), (.47, .105, .098, .097), (.523, -.115, .087, .086),
        (.38, -.29, .072, .071), (.196, -.403, .054, .053), (.151, -.505, .019, .016)]
MASK = [(0, .492), (.145, .537), (.218, .593), (.21, .677), (.161, .705),
        (.099, .681), (.052, .719), (0, .725)]


def build():
    m = Mon('hissy', gait='slither', ear_soft=.74, tail_wag=.42, energy=.86)
    p = Path(BODY, n=166)
    m.bone('body', None, (.008, -.212, .165), (-.043, -.182, .292))
    m.bone('spine2', 'body', (-.043, -.182, .292), (-.028, -.119, .396))
    m.bone('neck', 'spine2', (-.028, -.119, .396), (0, -.095, .539))
    m.bone('head', 'neck', (0, -.095, .539), (0, -.123, .926))
    tails, starts = p.pegs(m, 'tail', .21, 1, 5, h=.068)
    c = Clay(k=.027)
    p.tube(c, bones=p.split([(0, 'head'), (.036, 'neck'), (.08, 'spine2'), (.114, 'body')]
                           + list(zip(starts, tails)), 100), n=58, samples=62, name='coil')
    # 腹带随盘绕方向翻到下方，浅绿斑点交错排在脊线与两侧
    dirs = [(0, (0, -1, 0)), (.11, (0, -1, -.06)), (.151, (0, -1, -.52)), (.217, (0, 0, -1)), (1, (0, 0, -1))]
    dots = []
    for j, f in enumerate(np.linspace(.055, .965, 24)):
        t = p.tan(f)
        up = -interp_keys(dirs, f)[0]
        up = unit(up - t * (up @ t))
        side = np.cross(t, up)
        for a, r in [((-.24, .24, 0)[j % 3], .392), (1.33, .274), (-1.33, .274)]:
            u = f + (.015 if a > .9 else -.014 if a < -.9 else 0)
            pt, _ = p.surf(u, up*np.cos(a) + side*np.sin(a))
            dots.append((*pt, p.rad(f)*r*(.59 if j % 2 else .97)))

    def apron(ctx, cur):
        # 颈根急弯处用胸前的连续弧线衔接腹带，避免最近点跳到另一侧
        x, y, z = ctx.pos.T
        f, centre, t, _ = p.near(ctx.pos)
        radial = unit(ctx.pos-centre)
        down = interp_keys(dirs, f)
        down = unit(down - t*(down*t).sum(1, keepdims=True))
        angle = np.cos(np.radians(np.interp(f, [0, .205, .35, .94, 1], [43, 53, 60, 64, 7])))
        belt = (angle - (down*radial).sum(1))*p.rad(f)
        middle = np.interp(z, [0, .23, .39, .55], [.01, -.043, -.03, 0])
        chest = np.maximum(abs(x-middle)-.101 - .021*smoothstep(.164, .03, z), y+.166)
        v = smoothstep(.075, .148, f)
        under = .068 + .19*(.19-x) - z
        chest = np.minimum(chest, -under)
        d = belt + (chest-belt)*v*(1-smoothstep(.153, .211, f))
        return mix(cur, MILK, smoothstep(.005, -.005, d)[:, None])

    skin = Skin(LILAC, apron, spots(LIME, dots, both=False))
    coil = c.build('coil', skin, tris=2330, face=False, voxel=.012)
    c = Clay(k=.055)
    c.ell((0, -.124, .741), (.245, .216, .222), bone='head', name='head')
    c.ell((0, -.203, .625), (.232, .18, .116), bone='head', name='chin')
    freckles = []
    for x, y, r in [(0, -.253, .039), (.101, -.222, .021), (.057, -.295, .017),
                    (.158, .009, .032), (.077, .066, .023), (.194, -.024, .017)]:
        pt, _ = c.surface((x, y, .75), (0, 0, 1))
        freckles.append((*pt, r))
    skin = Skin(LILAC, patch(MILK, shape='front', c=(0, -.11, 0), poly=smooth_poly(MASK, sym=True), depth=None),
                spots(LIME, freckles))
    head = m.add(c.build('head', skin, tris=1010, face=False))
    m.add(coil)
    face(m, head, style='bead', at=(0, -.316, .73), size=(.059, .091), gap=.107,
         iris='#a278b0', pupil=INK, rim=INK, skin_col=LILAC, cheek=None, mouth=None)
    m.add(face_draw(head, (0, -.38, .631), [
        ('oval', (0, -.007, .02, .026), INK), ('oval', (0, -.007, .013, .018), '#e0bedc'),
        ('fill', [(-.024, .059), (0, .066), (.024, .059), (0, .038)], INK),
        ('oval', (0, .056, .014, .005), '#b787bf')]))
    ear = Puff([(-.061, -.038), (-.083, .04), (-.064, .113), (0, .144), (.061, .119),
                (.082, .056), (.059, -.022), (0, -.042)], at=(.187, -.096, .862),
               dir=(.43, .04, 1), face=(.27, -1, .03), thick=.095, rim=.018, cup=.23)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(0, .12), both=True)
    m.add(ear.part('ear.L', Skin(LILAC, ear.edge('#875fa8', .013),
                   ear.fill(MILK, [(-.042, .016), (-.04, .081), (0, .101), (.038, .073),
                                   (.043, .025), (0, .006)], sides='front')), bone='ear.L', tris=209), both=True)
    for i, h in enumerate((.646, .67)):
        pt, _ = c.surface((.157, -.21, h), (0, -1, 0))
        curve = [pt + (0, .008, 0), (.218, -.365, h + (.009 if i else -.012)),
                 (.287, -.328, h + (.003 if i else -.046))]
        m.add(strip_decal(_wrap_part(f'feel{i}.L', *_tube_mesh(curve, [.005, .004, .001], samples=5, segs=5),
                                     Skin(INK), bone='head', line=.18), bins=8), both=True)
    return coil_anim(m, pegs=tails, side=-1, drop=(89., 24., 0.), weights=(.37, .39, .24), ripple=.017, twist=.3)
