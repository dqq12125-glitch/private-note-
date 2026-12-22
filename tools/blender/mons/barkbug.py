# 树皮虫，叶脉与枝杈连成一体，背甲两侧留一圈深棕色壳缘
from kit import *
from kit.parts import _tube_mesh, _wrap_part

GREEN, MILK, INK, BROWN = '#82ad46', '#d5d9d0', '#432119', '#70433a'
MASK = [(0, .094), (.148, .156), (.148, .299), (.124, .434),
        (.185, .508), (.168, .584), (.102, .602), (.04, .58), (0, .563)]


def bark(ctx, cur):
    x, y, z = ctx.pos.T
    # 条纹起于脊顶，绕向两边，在壳缘前收尖
    edge = .392 - .48*y + 1.07*x*x
    d = z-edge
    for y0 in (.018, .171, .324):
        t = np.clip((d-.039)/.117, 0, 1)
        a = smoothstep(.004, -.004, abs(y-y0-.034*(1-t))-.04*t**.56)*smoothstep(.039, .05, d)
        cur = mix(cur, BROWN, a[:, None])
    cur = mix(cur, '#527e38', smoothstep(.062, .014, d)[:, None])
    return mix(cur, INK, smoothstep(.016, .004, abs(d))[:, None])


def shoots(m):
    root = (.012, .159, .537)
    fork = (.069, .252, .595)
    m.bone('tail1', 'body', root, (.107, .321, .644))
    m.add(strip_decal(_wrap_part('stem', *_tube_mesh([root, (.032, .212, .574), fork],
                     [.022, .018, .013], samples=3, segs=6, round_cap=0), Skin(INK), bone='tail1')))
    for j, (base, ray, length, width) in enumerate([
            ((.036, .285, .641), (-.38, .19, .95), .181, .081),
            ((.09, .328, .677), (.35, .49, .92), .227, .094),
            ((.14, .357, .624), (.79, .62, .31), .211, .088),
            ((.116, .392, .55), (.68, .7, -.03), .174, .06)]):
        m.add(strip_decal(_wrap_part(f'sprig{j}', *_tube_mesh([fork, base], [.012, .008],
                         samples=2, segs=5, round_cap=0), Skin(INK), bone='tail1')))
        leaf = Puff([(0, -.011, 1), (-width*.59, length*.22), (-width*.68, length*.52),
                     (0, length, 1), (width*.66, length*.54), (width*.56, length*.22)],
                    at=base, dir=ray, face=(.85, -.79, .18), thick=.031, rim=.007, bend=9, cup=.08)
        m.add(flat_decal(leaf.part(f'leaf{j}', Skin('#96c359', leaf.edge('#547d35', .012),
                       leaf.line(INK, [(0, -.009), (.002, length*.36), (0, length*.79)], .009)),
                       bone='tail1', tris=104), leaf, res=56))


def build():
    m = Mon('barkbug', gait='quad', habit='ear_flick', ear_soft=.83, energy=.85, tail_wag=.55, plant=True)
    horn = [(.078, -.343, .738), (.094, -.37, .856), (.144, -.397, .933), (.203, -.414, .973)]
    quad_rig(m, hip=(0, .168, .301), chest=(0, -.181, .384), neck=(0, -.23, .477),
             top=(0, -.25, .79), legs=(.176, -.15, .222, .218), ears=(horn[0], horn[-1]))
    m.bone('arm.L', 'spine2', (.182, -.234, .404), (.227, -.359, .269), both=True)
    c = Clay(k=.05)
    c.ell((0, .092, .311), (.247, .356, .205), bone='body', name='rump')
    c.ell((0, -.164, .354), (.223, .214, .232), bone='spine2', name='chest')
    c.ell((0, -.246, .598), (.219, .201, .197), bone='head', name='head')
    c.ell((0, -.308, .523), (.217, .167, .115), bone='head', name='cheeks')
    for y, b in [(-.15, 'leg.fl'), (.222, 'leg.bl')]:
        leg(c, (.176, y, .214), (.176, y-.019, 0), r=(.088, .049), paw=(.061, .097, .032),
            bone=b, knee=(.195, y+.012, .113), k=.023)
    skin = Skin(GREEN, gradient('#598935', axis=(0, 0, -1), lo=-.32, hi=-.082, alpha=.75),
                patch(MILK, shape='front', c=(0, -.172, 0), depth=None,
                      poly=smooth_poly(MASK, sym=True), prim=[c.prim_id(n) for n in ('head', 'cheeks', 'chest')]),
                spots('#a8d663', [(0, -.366, .753, .034)], stretch=(1, 1, .66), both=False))
    body = m.add(c.build('body', skin, tris=1690, face=False, voxel=.009))
    face(m, body, style='bead', at=(0, -.43, .625), size=(.056, .087), gap=.109,
         iris='#783c28', pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=GREEN)
    # 小圆吻独立鼓起，口沿和口腔绕中心画圆
    snout = Clay()
    snout.ell((0, -.458, .544), (.058, .058, .055), bone='head')
    m.add(snout.build('mouth', Skin(GREEN, spots(INK, [(0, -.516, .544, .027)], both=False),
                spots(BROWN, [(0, -.516, .544, .016)], both=False)), tris=128, face=False, voxel=.006))
    cap = Clay()
    cap.ell((0, .145, .406), (.265, .36, .183), rot=(-26, 0, 0), bone='body')
    m.add(cap.build('shell', Skin(GREEN, bark), tris=442, face=False))
    m.add(limb(body, [(.177, -.222, .389), (.245, -.275, .333), (.226, -.354, .279)],
               r=[.063, .066, .052], skin=Skin(GREEN), bone='arm.L', tris=167, reach=.023), both=True)
    for j, x in enumerate((.197, .23)):
        pts = [(x, -.368, .276), (x-.023, -.422, .237+j*.038)]
        m.add(strip_decal(_wrap_part(f'claw{j}.L', *_tube_mesh(pts, [.02, .005], samples=2, segs=6,
                         round_cap=0), Skin(BROWN), bone='arm.L')), both=True)
    m.add(limb(body, horn, r=[.015, .015, .025, .021], bone='ear.L', name='antenna.L', voxel=.004,
               skin=Skin(BROWN, gradient('#976454', axis=(0, 0, 1), lo=.87, hi=1, alpha=.6)),
               tris=150, reach=.009), both=True)
    shoots(m)
    tex_dense(m, {'antenna*': .66, 'arm*': .76, 'shell': .84})
    return m
