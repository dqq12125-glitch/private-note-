# 雪铃花：圆顶大脑袋连着矮下去的屁股，四条短腿带青色爪尖，心形白脸连白肚皮，背上一簇冰晶，头顶一朵铃花
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from kit.paint import _sd_poly2d
from mons._mon34 import thin_decals, limit
from mons._ride43 import tidy
from mons._mon66 import clean_uv, seat_face, rigid_face, snap_w
from mons.springdeer import feet

FUR, LOW, WHITE, SHADE = '#d0effd', '#86c9ee', '#f2faf8', '#d9e8e8'
LINE, INK, CLAW = '#86adbf', '#24495c', '#72bdc0'
PETAL, LEAF, CUP, LEAFD = '#f4faf9', '#a6dff5', '#86d3f3', '#4f98bc'
# 心形白脸连白肚皮：照正面图量的半边（离中线多远, 多高）
FACE = [(0, .105), (.110, .125), (.160, .205), (.180, .290), (.178, .372), (.190, .422), (.236, .487), (.262, .570),
        (.246, .655), (.204, .710), (.140, .734), (.076, .720), (.030, .686), (0, .652, 1)]


def move(m):
    def fix(cw):
        # 脑袋和身子是一整团：转得太大会扯变形
        limit(cw, 'head', total=8)
        limit(cw, 'neck', total=7)
        for f in range(1, cw.span + 2):
            t = 2 * math.pi * (f - 1) / cw.span
            if cw.name != 'faint':
                n = 1 if cw.name == 'idle' else 2
                add_turn(cw, 'prop.flower', f, (0, 1, 0), 9 * math.sin(n * t + .4))
                add_turn(cw, 'prop.flower', f, (1, 0, 0), 5 * math.sin(n * t + 2.))
        tidy(cw, tol=(.002, .004, .006))
        feet(cw)
    return clip_tweak(m, fix)


def build():
    m = Mon('snowbell', gait='quad', energy=.86, heaviness=1.1, habit='look', stride_scale=.7, attack_style='lunge')
    quad_rig(m, hip=(0, .28, .34), chest=(0, -.06, .37), neck=(0, -.12, .50), top=(0, -.13, .86),
             legs=(.245, -.215, .315, .30))
    m.bone('prop.flower', 'head', (0, -.12, .855), (.04, -.10, 1.05))

    c = Clay(k=.075)
    c.bean([(.106, 0, 0, -.12), (.138, .170, .165, -.135), (.195, .252, .240, -.150), (.31, .328, .302, -.155),
            (.47, .350, .322, -.15), (.63, .328, .298, -.14), (.745, .264, .241, -.13), (.815, .186, .174, -.127),
            (.856, .098, .094, -.122), (.876, 0, 0, -.12)],
           bones=['spine2', 'neck', 'head'], name='dome')
    c.ell((0, .215, .362), (.332, .32, .245), bones=['body', 'spine2'], name='rump')
    pr = (.088, .096, .052)
    paws = []
    for j, y, x in (('fl', -.215, .236), ('bl', .315, .262)):
        paws.append(leg(c, (x - .045, y, .33), (x, y - .012, 0), r=(.116, .074), paw=pr, bone='leg.' + j, k=.035,
                        crease=.3))
    legs = [c.prim_id(a + b) for a in ('leg.', 'paw.') for b in ('fl', 'fr', 'bl', 'br')]
    poly = smooth_poly(FACE, sym=True)

    trunk = [c.prim_id('dome'), c.prim_id('rump')]

    def heart(ctx, cur):
        # 正面一颗白心，往下直接连到肚皮底下的白；灰蓝边只描到两条前腿中间，不绕到肚子底下
        x, y, z = ctx.pos.T
        d = _sd_poly2d(x.astype(np.float32), z.astype(np.float32), poly)
        on = np.isin(ctx.prim, trunk) * 1.
        face = smoothstep(.02, -.04, y) * smoothstep(.12, .34, -ctx.nrm[:, 1]) * on
        belly = smoothstep(.006, -.006, z - (.232 - .75 * x * x)) * (y < .39) * smoothstep(.36, .10, ctx.nrm[:, 2]) * on
        white = np.maximum(smoothstep(.0035, -.0035, d) * face, belly)
        low = smoothstep(.012, -.012, z - (.196 + .55 * x * x))
        cur = mix(cur, mix(np.repeat(rgb(WHITE)[None, :], len(x), 0), SHADE, low[:, None]), white[:, None])
        q = np.clip(-ctx.nrm[:, 1], .35, 1)                                          # 斜着的地方照样一样细
        rim = smoothstep(.0066, .0036, np.abs(d) / q) * face * smoothstep(.205, .235, z)
        return mix(cur, LINE, rim[:, None])

    def socks(ctx, cur):
        x, y, z = ctx.pos.T
        k = smoothstep(.31, .10, z) * np.isin(ctx.prim, legs)
        return mix(cur, LOW, k[:, None])

    def shine(ctx, cur):
        x, y, z = ctx.pos.T
        out = 0
        for (cx, cy, cz), (rx, ry, rz) in (((-.165, -.34, .768), (.070, .09, .024)),
                                          ((.232, -.31, .215), (.028, .08, .062)),
                                          ((-.232, -.31, .215), (.028, .08, .062))):
            d = np.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2)
            out = np.maximum(out, smoothstep(1.12, .9, d))
        return mix(cur, '#f4fdff', out[:, None])
    skin = Skin(FUR, socks, heart, shine)
    body = m.add(c.build('body', skin, tris=2500, voxel=.0105, face=False))
    # 整张脸跟着头走，眼睛嘴巴底下的皮不会自己扭
    snap_w(rigid_face(body, 'head', .36, .455, y=(.02, .15)))

    # 青色爪尖：每只脚三个
    for j, y in (('fl', -.215), ('bl', .315)):
        pc = paws[0 if j == 'fl' else 1]
        claws = []
        for dx, dy, ang in ((-.058, -.058, -34), (.006, -.083, 0), (.068, -.050, 40)):
            a = math.radians(ang)
            d = (math.sin(a), -math.cos(a), -.22)
            claws.append(prism_pts((pc[0] + dx, pc[1] + dy, .034), d, .064, .030, sides=6, tip=.6, bury=.022,
                                   seed=4, jit=.05))
        m.add(flat_part('claw%s.L' % j, claws, CLAW, hi='#a9dfda', lo='#4c969f', bone='leg.' + j, both=True))

    # 背上的冰晶：中间一大根，两边斜出去，再散几颗小的
    ice = dict(col='#9adcf0', hi='#ecfdff', lo='#6cb8e2')

    def gem(at, d, h, r, seed, tip=.34, bury=.034):
        return prism_pts(at, d, h, r, sides=6, tip=tip, bury=bury, seed=seed, jit=.08, taper=-.10)
    m.add(flat_part('ice_mid', [gem((0, .280, .588), (0, .68, .73), .282, .086, 2, bury=.044),
                                gem((0, .430, .530), (0, .90, .44), .165, .060, 5, bury=.042)], bone='body', **ice))
    for i, s in enumerate((1, -1)):
        m.add(flat_part('ice_side%d' % i, [gem((s * .148, .205, .572), (s * .56, .26, .79), .200, .060, 7, bury=.022),
                                           gem((s * .188, .315, .542), (s * .62, .52, .58), .155, .055, 9),
                                           gem((s * .262, .185, .498), (s * .93, .10, .36), .084, .042, 13, .5),
                                           gem((s * .108, .448, .500), (s * .30, .86, .42), .090, .044, 11, .5),
                                           gem((s * .245, .335, .482), (s * .80, .46, .38), .074, .038, 15, .5)],
                        bone='body', **ice))

    # 铃花：梗、两片叶、三片花萼、五瓣
    stem = [(0, -.12, .84), (-.006, -.12, .925), (.014, -.11, .975), (.036, -.101, 1.014)]
    m.add(_wrap_part('stem', *_tube_mesh(stem, [.021, .016, .015, .017], segs=7, samples=8, round_cap=0),
                     Skin(LEAF), bone='prop.flower'))
    for i, (tip, w, z0) in enumerate([((-.145, -.135, 1.02), .044, .925), ((.150, -.105, .978), .046, .922)]):
        a = np.array((-.004, -.118, z0))
        d = np.array(tip) - a
        m.add(leaf_part(tuple(a), tuple(d), (0, -1, .35), length=float(np.linalg.norm(d)), width=w * 2, col=LEAF,
                        vein=LEAFD, edge=None, veins=0, thick=.028, bend=-8, bone='prop.flower', name='leaf%d' % i,
                        tris=120, vein_w=.0048))
    # 张开的铃花：绕着歪向右边的花轴排三瓣（左前、右前、背后），瓣和瓣之间留空；外面托一圈尖尖的蓝花萼
    base, ax = np.array((.040, -.10, 1.030)), unit(np.array((.26, -.06, .96)))
    e1 = unit(np.array((1., 0, 0)) - ax * ax[0])
    e2 = np.cross(ax, e1)                                                            # 朝后
    petal = [(-.018, -.012), (-.043, .026), (-.057, .068), (-.050, .112), (-.025, .152), (0, .176, 1), (.025, .152),
             (.050, .112), (.057, .068), (.043, .026), (.018, -.012)]
    sepal = [(-.018, -.016), (-.033, .018), (-.030, .048), (-.014, .072), (0, .086, 1), (.014, .072), (.030, .048),
             (.033, .018), (.018, -.016)]

    def around(az, open_, r):
        # 花轴一圈上的一片：根在哪、往哪儿长、朝里那一面
        q, o = math.radians(az), math.radians(open_)
        e = e1 * math.cos(q) + e2 * math.sin(q)
        d = ax * math.cos(o) + e * math.sin(o)
        return dict(at=tuple(base + e * r), dir=tuple(d), face=tuple(ax * math.sin(o) - e * math.cos(o)))
    for i, (az, op, sz, col) in enumerate([(200, 27, 1.06, PETAL), (-20, 33, 1.02, PETAL), (90, 20, 1.10, '#e6f1f3')]):
        p = Puff(petal, thick=.030, rim=.010, cup=.40, bend=8, size=sz, **around(az, op, .018))
        m.add(p.part('petal%d' % i, Skin(col, p.along('#cfe3ea', .40, .02), p.edge('#a9c8d6', .005)), bone='prop.flower',
                     tris=196, voxel=.005))
    for i, (az, op) in enumerate(((270, 38), (200, 36), (-20, 42), (90, 30))):
        p = Puff(sepal, thick=.020, rim=.008, cup=.34, bend=10, size=.98, **around(az, op, .036))
        m.add(p.part('sepal%d' % i, Skin(CUP, p.edge('#5fb2d8', .005)), bone='prop.flower', tris=72, voxel=.005))
    m.add(_wrap_part('calyx', *_tube_mesh([tuple(base + ax * k) for k in (-.030, -.012, .008, .024)], [.015, .032, .040, .024],
                                          segs=8, samples=5, round_cap=.5), Skin(CUP), bone='prop.flower'))

    face(m, body, style='bead', at=(0, -.45, .588), size=(.084, .112), gap=.132, iris='#5e8ea0', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=WHITE)
    m.add(face_draw(body, (0, -.46, .505), [('oval', (0, 0, .030, .031), INK), ('oval', (0, -.001, .0205, .0215), '#a9d6de'),
                                           ('oval', (-.006, .007, .008, .006), '#e4f6f6')]))
    thin_decals(m)
    seat_face(m, body)
    clean_uv(body)
    tex_dense(m, {'petal*': .6, 'sepal*': .5, 'leaf*': .6, 'stem': .5})
    return move(m)
