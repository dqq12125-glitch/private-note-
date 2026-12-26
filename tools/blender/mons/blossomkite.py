# 花瓣鸢：头顶一朵大粉花、奶白眼罩加凶凶的眉、土黄钩喙、层层粉翅膀，尾巴是一片大绿叶
from kit import *
from mons.barnhoot import NO_HIT, UP, bird_air, plumes, scallops, slim, wing_strike

PINK, DEEP, SHADE, CREAM, INK = '#f48ea8', '#d9617f', '#c4546f', '#fff2cf', '#4a2620'
BEAK, FOOT, LEAF, VEIN, GOLD = '#cfae5c', '#d8bd72', '#9cc56f', '#4f7a36', '#ffd450'
# 脸：两只眼睛各一团奶白，中间一道粉色往下尖
MASK = [(0, .528), (.085, .535), (.155, .575), (.198, .64), (.168, .675, 1), (.192, .715), (.172, .775), (.118, .805),
        (.062, .79), (.025, .745), (0, .70, 1)]
BELLY = [(0, .205), (.095, .216), (.165, .262), (.19, .34), (.17, .43), (.11, .49), (.045, .508), (0, .51)]


def build():
    m = Mon('blossomkite', gait='bird', habit='look', level_feet=True, energy=.96, attack_style='wing', ear_soft=.5,
            tail_wag=.55, tex_size=448)
    m.bone('body', None, (0, 0, .18), (0, -.03, .50))
    m.bone('head', 'body', (0, -.03, .50), (0, -.06, .83))
    m.bone('leg.L', None, (.130, 0, .19), (.142, -.025, 0), both=True)
    m.bone('toe.L', 'leg.L', (.142, -.025, 0), (.142, -.15, 0), both=True)
    m.bone('tail1', 'body', (0, .20, .325), (.05, .50, .56))

    c = Clay(k=.05)
    c.bean([(.13, 0, 0), (.185, .162, .19, .01), (.28, .232, .262, 0), (.39, .238, .26, 0), (.49, .207, .215, -.015),
            (.57, .185, .175, -.03), (.66, 0, 0, -.04)], bones=['body', 'head'], name='torso')
    c.ell((0, -.052, .675), (.225, .212, .192), bone='head', k=.045, name='head')
    c.ell((0, -.105, .62), (.20, .175, .10), bone='head', k=.04, name='chin')
    c.ell((.122, .008, .195), (.08, .084, .095), bone='leg.L', k=.055, both=True, name='thigh.L')
    face_ids = [c.prim_id(n) for n in ('torso', 'head', 'chin')]
    skin = Skin(PINK,
                gradient(DEEP, axis=(0, 0, -1), lo=-.30, hi=-.17),
                patch('#df7490', shape='front', c=(0, 0, 0), depth=.02, prim=face_ids,
                      poly=smooth_poly([(x * 1.07, (z - .665) * 1.11 + .653) + tuple(r) for x, z, *r in MASK], sym=True)),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.02, prim=face_ids),
                patch('#e9cda0', shape='front', c=(0, 0, 0), depth=.02, prim=[c.prim_id('torso')],
                      poly=smooth_poly([(x * 1.06, (z - .34) * 1.08 + .332) for x, z in BELLY], sym=True)),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(BELLY, sym=True), depth=.02, prim=[c.prim_id('torso')]),
                # 后脑和背上一排排错开的羽毛纹
                strokes(DEEP, plumes([(.755, (-.10, 0, .10)), (.695, (-.15, -.05, .05, .15)), (.635, (-.10, 0, .10)),
                                      (.565, (-.15, -.05, .05, .15)), (.495, (-.10, 0, .10)), (.425, (-.15, -.05, .05, .15))],
                                     half=.037, h=.022), w=.0068, dir=(0, 1, 0), depth=.2, both=False))
    body = m.add(c.build('body', skin, tris=1470, face=False))
    # 肚子底和大腿交界的法线抹匀：不然几个三角会单独亮起来
    tri = np.array([q for q in body.f if len(q) == 3] + [h for q in body.f if len(q) == 4 for h in (q[:3], [q[0], q[2], q[3]])])
    low = 1 - smoothstep(.22, .29, body.v[:, 2])
    for _ in range(4):
        acc = np.zeros_like(body.n)
        for a, b in ((0, 1), (1, 2), (2, 0)):
            np.add.at(acc, tri[:, a], body.n[tri[:, b]]); np.add.at(acc, tri[:, b], body.n[tri[:, a]])
        body.n = unit(body.n * (1 - .7 * low[:, None]) + unit(acc) * .7 * low[:, None])
    eye = dict(at=(0, -.30, .722), size=(.086, .102), gap=.126)
    face(m, body, style='bead', **eye, iris='#6b3a28', pupil='#3a1c14', rim=INK, mouth=None, cheek=None, skin_col=CREAM)
    # 压低的眉毛就画在眼睛贴图上：一道粗粗的斜线，不另外贴一片
    eyes_cut(m, iris='#7a4330', pupil='#32170f', rim=INK, cut=.40, slope=.92, line=.26)
    for q in m.parts:                                      # 斜线两头超出眼皮的部分擦掉，不然闭眼、挨打时旁边会剩一个黑点
        if q.name in ('eye.L', 'eye.R'):
            h, w = q.img.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]
            r = np.hypot((xx + .5) / w * 2 - 1, (yy + .5) / h * 2 - 1)
            q.img = q.img.copy(); q.img[..., 3] = (q.img[..., 3] * (1 - smoothstep(.93, .98, r))).astype(q.img.dtype)
    m.add(one_island(beak((0, -.248, .648), dir=(0, -1, -.06), length=.106, w=.073, h=.055, hook=.34, lower=.66, gape=.16,
                          col=BEAK, lower_col='#a88342', tris=210), ang=50))

    # 嘴外面一圈细的深色线（和别处描边一样粗）；不超过两眼里侧，不盖住眼睛
    m.add(face_draw(body, (0, -.30, .640), [
        ('line', [(-.020, .060), (-.050, .045), (-.076, .008), (-.049, -.027), (-.022, -.048), (0, -.062),
                  (.022, -.048), (.049, -.027), (.076, .008), (.050, .045), (.020, .060)], .0080, INK)], offset=.0030, name='beakline'))

    # 头顶大花：六片胖胖的椭圆瓣，瓣尖之间留空；后面两片往下弯，贴着后脑勺
    n = unit((-.04, -.80, 1))
    at = np.array((0., -.108, .890))
    fwd = unit(np.array((0, -1., 0)) - n * (-n[1]))
    right = np.cross(n, fwd)
    m.bone('ear.L', 'head', tuple(at - n * .04), tuple(at + n * .08))
    for i in range(6):
        a = np.radians(30 + 60 * i)
        d = fwd * np.cos(a) + right * np.sin(a)
        back = max(0., -np.cos(a))
        pf = Puff([(-.026, 0), (-.058, .055), (-.081, .115), (-.080, .170), (-.052, .213), (0, .230), (.052, .213),
                   (.080, .170), (.081, .115), (.058, .055), (.026, 0)], at=tuple(at + n * (.010 if i % 2 else -.004)),
                  dir=tuple(d + n * (.10 - .46 * back)), face=tuple(n), thick=.070, rim=.031, cup=-.014, bend=-7 - 27 * back, size=1.07)
        m.add(pf.part(f'petal{i}', Skin(PINK, pf.along('#e67a97', .40, .06), pf.edge('#d9688a', .009),
                                        pf.line(SHADE, [(0, .06), (0, .125)], .0065, sides='front')), bone='ear.L', tris=124))
    # 花心，底下托着一块粉色花托：从后面看不到黄的
    c2 = Clay(k=.012)
    c2.ell(tuple(at + n * .030), (.074, .074, .042), bone='ear.L', name='eye')
    c2.ell(tuple(at - n * .020), (.088, .088, .040), bone='ear.L', k=.004, name='cup')
    bud = c2.build('budc', Skin(GOLD, spots('#e9a72f', [(*(at + n * .068 + right * x + fwd * y), .011)
                                                        for x, y in ((0, 0), (.03, .022), (-.032, .018), (.012, -.034))],
                                            both=False), prim_color([c2.prim_id('cup')], DEEP)), tris=150, face=False, voxel=.006)
    bud.bone, bud.w = 'ear.L', None
    m.add(bud)

    # 翅膀：两排圆头覆羽，下面四根长飞羽，线都用深粉
    D, N = unit((.32, .82, -.50)), (1, -.52, .14)
    out = [(-.078, -.040), (.020, -.066), (.098, -.018), (.134, .08), (.134, .20), (.118, .32), (.094, .43), (.056, .535, 1),
           (.036, .475), (.028, .420, 1), (.010, .455), (-.016, .482, 1), (-.032, .425), (-.036, .365, 1), (-.056, .392),
           (-.082, .412, 1), (-.096, .35), (-.096, .290, 1), (-.114, .312), (-.136, .318, 1), (-.148, .24), (-.140, .12), (-.116, .025)]
    w = Puff(out, at=(.230, -.085, .475), dir=D, face=N, thick=.055, rim=.0095, bend=-15, cup=-.055, size=1.02)
    row1 = scallops((.092, .022, -.048, -.118), .120, .044, .035)
    row2 = scallops((.126, .060, -.006, -.072, -.138), .214, .050, .033)
    below = lambda r: [(q[0], q[1], 1) if i % 4 == 0 else q for i, q in enumerate(r)] + [(-.3, r[-1][1], 1), (-.3, .7, 1), (.3, .7, 1), (.3, r[0][1], 1)]
    lay = [w.fill('#ee7f9c', below(row1)), w.fill('#e46d8d', below(row2)),
           w.line(SHADE, row1, .0062, taper=False), w.line(SHADE, row2, .0068, taper=False),
           w.line(SHADE, [(.093, .235), (.066, .33), (.028, .425)], .0064),
           w.line(SHADE, [(.027, .235), (.002, .30), (-.036, .37)], .0064),
           w.line(SHADE, [(-.039, .235), (-.064, .265), (-.096, .295)], .0060),
           w.edge(SHADE, .011)]
    bird_wing(m, w, Skin(PINK, *lay), tris=330, wrist=.46)

    # 尾巴：身上长出来的粉色尾根收细成叶柄，叶子从正中间接上去
    stub = [(0, .17, .315), (.010, .27, .322), (.050, .345, .340), (.100, .395, .372), (.135, .420, .412)]   # 细叶柄往旁边后上方翘出去
    m.add(limb(body, stub, r=[.095, .052, .022, .016, .014], bone='tail1', until=.8, tris=170, name='stub',
               skin=Skin(PINK, lambda ctx, cur: mix(cur, VEIN, smoothstep(.335, .375, ctx.pos[:, 1])[:, None]))))
    lf = Puff([(-.014, 0), (-.080, .06), (-.128, .165), (-.116, .28), (-.065, .365), (.010, .44, 1), (.070, .36),
               (.122, .27), (.130, .155), (.082, .062), (.014, 0)],
              at=(.130, .418, .402), dir=(.50, .58, .64), face=(.62, -.76, .20), thick=.040, rim=.012, cup=.02, size=.95)
    veins = [lf.line(VEIN, [(0, -.01), (.004, .20), (.010, .40)], .0085)]
    for y, x, yy in ((.085, .09, .165), (.165, .105, .26), (.25, .082, .335), (.075, -.095, .16), (.16, -.105, .26),
                     (.255, -.07, .335)):
        veins.append(lf.line(VEIN, [(.004, y), (x * .5, y + (yy - y) * .45), (x, yy)], .0056))
    m.add(lf.part('leaf', Skin(LEAF, lf.fill('#86b35c', [(.0, -.02), (.3, -.02), (.3, .5), (.010, .45)]),
                                lf.edge(VEIN, .010), *veins), bone='tail1', tris=200))
    m.add(bird_foot((.142, -.025, 0), size=.112, r=.022, leg_r=.026, knee=(.133, -.005, .175), toes=3, spread=34, yaw=12,
                    back=True, claw='#8c6a34', col=FOOT, bone='leg.L', toe_bone='toe.L', tris=190, island=True,
                    name='foot.L'), both=True)
    tex_dense(m, {'foot*': .6, 'petal*': .65, 'stub': .6, 'budc': .6})
    E = w.M @ np.array([-1., 0., 0.])
    clip_tweak(m, slim({'toe.L': ('walk', 'run'), 'toe.R': ('walk', 'run'), 'ear.L': ('idle', 'happy', 'walk'),
                        'wing.tipL': NO_HIT, 'wing.tipR': NO_HIT, 'wing.L': UP, 'wing.R': UP}))
    span = w.M @ np.array([0, 1., 0])
    clip_tweak(m, wing_strike(span, E))
    return clip_tweak(m, bird_air(tuple(span), tuple(E), scale=1.36, amp=.55, leg_in=(0, .035, .030), tail_in=(0, -.070, -.02),
                                   leaf=((.50, .58, .64), (.62, -.76, .20), .16)))
