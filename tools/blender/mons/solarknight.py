# 烈阳骑士。圆顶盔 + 单独一片往前顶出尖的面甲；左翅膀外侧挂着日纹盾，翅膀和盾一起动；
#   披风贴着背往下、下摆才散开；尾羽从披风外面的羽根长出来，一层一层往后弯，正中一根、两边成对
from kit import *
from mons.cloudchick import hem
from mons._mon57 import (ground, rim_normals, bill2, crown, plumage, wing_layer, collar, drops, sheet, plume, disc, oval2, Blade, loft)
from mons._mon57b import shin_legs, limp_wings

RUBY, HONEY, TANGERINE, GOLD = '#d7352e', '#ff9f3f', '#f8703a', '#ffbf3a'
INK, COPPER, STEEL, LIGHT, CAPE = '#542015', '#a5471e', '#e9bd9a', '#ffe6cc', '#d4532a'
HY = -.075                                                              # 头盔的中线


def dome(z):
    """头盔在高 z 处的半径：上面半球，下面往外敞一点"""
    z = np.asarray(z, float)
    return np.where(z > .748, .114 * np.sqrt(np.clip(1 - ((z - .748) / .122) ** 2, 0, 1)), .114 + .10 * np.clip(.735 - z, 0, 1) ** 1.05)


def helmet(m):
    n = 24
    a = np.arange(n) * 2 * np.pi / n; th = np.abs(np.arctan2(np.sin(a), np.cos(a)))
    low = np.interp(th, np.radians([0, 38, 45, 52, 75, 105, 180]), [.775, .775, .665, .632, .628, .655, .668])
    ring = lambda r, z: np.stack([r * np.sin(a), HY - r * .95 * np.cos(a), np.broadcast_to(z, a.shape)], 1)
    rows = [ring(dome(low) - .012, low + .006), ring(dome(low), low)]
    for k in (.45,):
        z = low + (.770 - low) * k; rows.append(ring(dome(z), z))
    for z in (.790, .834, .864):
        rows.append(ring(dome(z) + .002, z))

    def steel(ctx, cur):
        x, y, z = ctx.pos.T
        t = np.abs(np.arctan2(x, -(y - HY)))
        s = z - np.interp(t, th[:n // 2 + 1], low[:n // 2 + 1])
        cur = mix(cur, LIGHT, (smoothstep(.72, .84, z) * .75)[:, None])
        cur = mix(cur, '#c98f6b', (smoothstep(.022, .014, s) * (t > .7))[:, None])
        return mix(cur, '#8c4a30', (smoothstep(.006, .003, s))[:, None])
    m.add(loft('helm', rows, Skin(STEEL, steel), bone='head', dense=1.2))
    # 面甲：贴着盔再往外一层，正前方顶出一个尖；三对槽孔往里凹（涂深色加一道亮边）
    cols = np.radians(np.linspace(-92, 92, 17)); t = np.abs(cols)
    bot = np.interp(t, np.radians([0, 14, 32, 52, 72, 92]), [.732, .752, .764, .758, .738, .728])
    top = np.interp(t, np.radians([0, 25, 50, 72, 92]), [.858, .850, .822, .786, .752])
    end = smoothstep(np.radians(94), np.radians(80), t)

    def out(z, off):
        r = (dome(z) + .002 + off * end) * (1 + .17 * np.maximum(np.cos(cols), 0) ** 5 * np.clip((.875 - z) / .12, 0, 1))
        return np.stack([r * np.sin(cols), HY - r * .95 * np.cos(cols), z], 1)
    G = [out(bot + .004, -.006), out(bot, .013), out(bot * .66 + top * .34, .014), out(bot * .33 + top * .67, .014), out(top, .012), out(top + .001, -.004)]

    def slots(ctx, cur):
        x, y, z = ctx.pos.T; q = np.abs(np.arctan2(x, -(y - HY)))
        lo, hi = np.interp(q, t[8:], bot[8:]), np.interp(q, t[8:], top[8:])
        cur = mix(cur, LIGHT, (smoothstep(.76, .84, z) * .8)[:, None])
        cur = mix(cur, '#fff3e2', (smoothstep(.050, .030, q))[:, None])
        for c, w in ((.24, .062), (.53, .060), (.84, .056)):
            h = np.abs((z - lo) / (hi - lo) - .54) - .25
            d = np.maximum(np.abs(q - c - (z - .80) * .8) - w, h * .9)
            cur = mix(cur, '#fff3e2', smoothstep(.030, .018, d)[:, None]); cur = mix(cur, '#5e2415', smoothstep(.004, -.004, d)[:, None])
        return mix(cur, '#a8694a', smoothstep(.007, .004, np.minimum(z - lo, hi - z))[:, None])
    vis = sheet('visor', G, Skin(STEEL, slots), bone='head', out=(0, -1, .1), line=np.repeat([0, 1, .5, .5, 1, 0], len(cols)), dense=1.7)
    m.add(vis)
    # 盔顶一道凸脊，冠就长在脊上
    pts = catmull(np.array([(-.172, .856), (-.130, .876), (-.075, .886), (-.015, .872), (.024, .826), (.040, .760)]), 7)
    tn = np.gradient(pts, axis=0); tn /= np.linalg.norm(tn, axis=1)[:, None]; up = np.stack([-tn[:, 1], tn[:, 0]], 1)
    R = []
    for (y, z), (uy, uz) in zip(pts, up):
        R.append([(-.021, y - uy * .020, z - uz * .020), (-.021, y + uy * .004, z + uz * .004), (.021, y + uy * .004, z + uz * .004), (.021, y - uy * .020, z - uz * .020)])
    m.add(loft('ridge', R, Skin(LIGHT), bone='head', dense=.6))
    m.add(disc('stud.L', (.118, -.052, .742), .030, LIGHT, 'head', (1, -.12, 0), n=12, edge='#e2ab85'), both=True)
    crown(m, [(-.105, .930, .062, .064, .040), (-.016, .926, .050, .052, .038, .012), (.032, .890, .044, .042, .035, .022), (.044, .838, .037, .038, .031, .020), (-.040, .888, .085, .026, .030)], [],
          [(0, -.140, .905, .030), (0, -.158, .885, .012)], RUBY, '#a8231f', (-.130, .955, .014, .024, '#ff8f80'), tris=260, k=.007)


def cape(m):
    # 半圈布：E 是两边的前沿，B 是正背后；越往下离身子越远，下摆三四道软褶
    E = catmull(np.array([(.095, -.110, .590), (.160, -.040, .553), (.188, .018, .455), (.214, .064, .345), (.290, .132, .188)]), 6)
    B = catmull(np.array([(0, .060, .612), (0, .098, .560), (0, .146, .455), (0, .194, .345), (0, .284, .186)]), 6)
    u = np.linspace(-1, 1, 13); s = np.linspace(0, 1, len(E)); G = []
    for e, b, k in zip(E, B, s):
        x = e[0] * np.sin(u * np.pi / 2); y = e[1] + (b[1] - e[1]) * np.cos(u * np.pi / 2); z = e[2] + (b[2] - e[2]) * (1 - u * u)
        f = .021 * k ** 2 * np.cos(u * np.pi * 3)
        G.append(np.stack([x + f * np.sin(u * np.pi / 2), y + f * np.cos(u * np.pi / 2), z - .017 * k ** 3 * np.cos(u * np.pi * 3)], 1))

    def cloth(ctx, cur):
        x, y, z = ctx.pos.T
        k = np.interp(-z, -E[:, 2], s); w = np.interp(k, s, E[:, 0]); q = np.arcsin(np.clip(x / w, -1, 1)) / (np.pi / 2)
        for c in (-1., -.333, .333, 1.):
            cur = mix(cur, '#9c3416', (smoothstep(.060, .025, np.abs(q - c)) * smoothstep(.30, .70, k) * .9)[:, None])
        inner = (ctx.nrm[:, 1] < .05) & (z < .52) & (np.abs(x) < w * .985)
        cur = mix(cur, '#8a2f17', (inner * .85)[:, None])
        return mix(cur, '#8a2f17', smoothstep(.962, .975, k)[:, None])
    m.add(sheet('cape', G, Skin(CAPE, cloth), out=(0, 1, .2), thick=.011, dense=.8))


def shield(m):
    # 盾挂在左翅膀外侧，背后两道短皮带；骨头跟着翅膀走
    at, face = np.array((.240, -.090, .398)), unit(np.array((.84, -.54, .05)))
    m.bone('hand.guard', 'wing.L', tuple(at - face * .05), tuple(at + (0, 0, .10)))
    s = Blade([(0, -.142), (.066, -.104), (.110, -.042), (.125, .032), (.121, .100, 1), (.064, .122), (0, .134)], sym=True, at=tuple(at), dir=(0, 0, 1), face=tuple(face),
              thick=.040, rim=.011, grid=.05, cup=-.55)
    rays = []
    for i in range(8):
        t = i * np.pi / 4
        for r, col in [(1, INK), (.62, '#ffe07a')]:
            rays.append(s.fill(col, [(np.cos(t) * x * r + np.sin(t) * (.080 + y * r), -np.sin(t) * x * r + np.cos(t) * (.080 + y * r), 1) for x, y in [(-.019, -.012), (.019, -.012), (0, .020)]], sides='front'))
    skin = Skin('#f7b435', s.edge('#ffd65c', .024), s.edge(INK, .0200), s.edge('#ffcf52', .0155), s.edge('#a6521d', .005), *rays,
                s.fill(INK, oval2(0, 0, .053, .053, 24), sides='front'), s.fill('#ffc83c', oval2(0, 0, .047, .047, 24), sides='front'),
                s.fill('#ffe07a', oval2(-.004, .006, .036, .034, 20), sides='front'), s.line('#fff6c9', [(-.030, .014), (-.020, .030)], .007, sides='front'),
                s.fill('#a0683a', [(0, -.122), (.050, -.090), (.086, -.036), (.098, .030), (.094, .084, 1), (.050, .102), (0, .112), (-.050, .102), (-.094, .084, 1), (-.098, .030), (-.086, -.036), (-.050, -.090)], sides='back'))
    m.add(s.part('shield', skin, bone='hand.guard', dense=1.9))
    side = unit(np.cross((0, 0, 1), face))
    for i, z in enumerate((.046, -.030)):
        rows = []
        for t in (-1, 0, 1):
            o = at + side * .062 * t - face * (.016 + .018 * (1 - t * t)) + (0, 0, z)
            rows.append([o + face * f + (0, 0, h) for f, h in ((.005, -.013), (.005, .013), (-.005, .013), (-.005, -.013))])
        m.add(loft(f'strap{i}', rows, Skin('#7d3f22'), bone='hand.guard', dense=.5))


def train(m, body):
    # 正中两根、两边三对；每根只有一层薄羽片，根都收在一撮橙红小羽毛里，在披风外面
    O = np.array((0, .172, .440))
    P1 = [(0, -.01), (-.004, .09), (.004, .20), (.052, .285), (.130, .315), (.206, .290), (.258, .225)]
    P2 = [(0, -.01), (.010, .08), (.038, .168), (.104, .230), (.184, .228), (.246, .186), (.280, .124)]
    P3 = [(0, -.01), (.030, .06), (.080, .122), (.142, .145), (.200, .124), (.240, .078), (.256, .020)]
    P4 = [(0, -.01), (.038, .04), (.090, .068), (.142, .060), (.184, .022), (.206, -.038)]
    P5 = [(0, -.01), (.034, .02), (.080, .024), (.124, -.012), (.146, -.086)]
    for name, P, yaw, wd in [('plume0', P1, 0, .048), ('plume1.L', P2, 25, .046), ('plume1.R', P2, -25, .046), ('plume2.L', P3, 44, .042), ('plume2.R', P3, -44, .042),
                             ('plume3', P4, 0, .036), ('plume4.L', P5, 50, .031), ('plume4.R', P5, -50, .031)]:
        t = np.radians(yaw + 15)         # 整把尾羽往左边甩一点：原画斜着看，它整扇露在盾牌外面
        ol, mid = plume(P, [.010, wd * .72, wd, wd, wd * .85, wd * .55, .004])
        # 局部 x 要朝后：dir × face = 往后的方向
        back = np.array((np.sin(t), np.cos(t), 0)); fc = np.cross(back, (0, 0, 1)); th = .050 if name == 'plume0' else .034
        f = Blade(ol, at=tuple(O + back * .004), dir=(0, 0, 1), face=tuple(fc), thick=th, rim=.012, grid=.110, tol=.0046)
        k = len(mid)
        m.add(f.part(name, Skin(HONEY, f.edge('#c8661a', .007), f.line('#ffd65a', mid[k // 5:int(k * .9)].tolist(), .008), f.line('#d97b25', (mid[k // 6:int(k * .72)] + (.012, -.012)).tolist(), .003)), bone='tail1'))
    c = Clay(k=.012)
    c.ell(O + (0, -.010, -.004), (.040, .034, .036), bone='tail1')
    for x, y, z in [(.040, .042, .030), (-.040, .042, .030), (.044, .034, -.024), (-.044, .034, -.024), (0, .050, -.040)]:
        c.tube([O, O + (x, y, z)], r=[.024, .007], bone='tail1')
    p = c.build('tuft', Skin('#f2673a'), tris=84, face=False, sym=False, voxel=.007); p.bone, p.w = 'tail1', None
    m.add(p)


def build():
    m = Mon('solarknight', gait='bird', habit='look', energy=.9, attack_style='lunge', fx=[ground], tail_wag=.75)
    m.bone('body', None, (0, 0, .242), (0, -.055, .575))
    m.bone('head', 'body', (0, -.055, .575), (0, -.090, .850))
    m.bone('tail1', 'body', (0, .110, .440), (0, .290, .600))
    c = Clay(k=.030)
    c.ell((0, -.045, .405), (.162, .178, .185), bone='body', name='chest')
    c.ell((0, -.065, .500), (.140, .148, .110), bone='body', name='breast')
    c.tube([(0, -.070, .70), (0, -.065, .60)], r=[.092, .112], bones=['head', 'body'], name='neck')
    c.ell((0, -.088, .715), (.094, .104, .115), bone='head', name='face')
    c.ell((.086, -.002, .262), (.070, .086, .066), bone='leg.L', both=True, k=.018, crease=.4, name='thigh.L')

    def marks(ctx, cur):
        # 肚子上几个小勾，像羽毛尖
        x, y, z = ctx.pos.T
        d = np.full(len(x), 1.)
        for cx, cz in [(-.085, .375), (.085, .375), (-.040, .345), (.040, .345), (0, .320), (-.060, .405), (.060, .405)]:
            uu = (x - cx) / .011; d = np.minimum(d, np.where(np.abs(uu) < 1.2, np.abs(z - cz - .010 * np.abs(uu) ** 1.6), 1.))
        cur = mix(cur, '#d9502a', (smoothstep(.310, .220, z) * .8)[:, None])
        return mix(cur, '#c04a22', (smoothstep(.0042, .0022, d) * (y < 0) * .85)[:, None])
    honey = lambda ctx, cur: mix(cur, HONEY, smoothstep(.560, .575, ctx.pos[:, 2])[:, None])
    q, _ = c.surface((0, -.088, .735), (np.sin(np.radians(34)), -np.cos(np.radians(34)), 0))
    body = m.add(c.build('body', Skin(TANGERINE, marks, honey, spots('#ee4f30', [(*q, .056)], soft=.004)), tris=520, face=(0, -.19, .72, .11)))
    ez, gap = .726, .053
    face(m, body, style='bead', at=(0, -.190, ez), gap=gap, size=(.036, .054), iris=INK, pupil=INK, rim=INK, skin_col='#ee4f30', mouth=None, cheek=None, blink=False)

    def bead(side, size):
        from kit.face import VectorCanvas
        cv = VectorCanvas(size, size, aa=4)
        cv.fill(cv.sd_ellipse(0, 0, .74, .80), INK); cv.fill(cv.sd_ellipse(-.22, .36, .15, .17), '#8a4a34')
        return cv.render()
    eyes_paint(m, painter=bead)
    m.add(face_lids(m, body, (0, -.190, ez), gap=gap, size=(.050, .070), line_col=INK, skin_col='#ee4f30'))
    m.add(bill2((0, -.180, .692), dir=(0, -1, -.20), length=.080, w=.040, h=.042, low_h=.024, low=.80, gape=.03, hook=.3, col=GOLD, low_col='#eb842d', ink=INK))
    drops(m, .0255, -.206, .618, (.027, .030, .045), (.012, -.190, .672), RUBY, '#a8231f', tris=120)
    helmet(m)
    # 胸前一片尖尖的金羽：正中最长，两边一级一级短上去
    dg = np.array([0, 11, 22, 33, 44, 54, 64, 76, 92, 115, 145]); hz = np.array([.392, .458, .428, .474, .440, .494, .474, .520, .520, .530, .540])
    ga = np.radians(np.r_[dg, 180, 360 - dg[:0:-1]]); gl = np.r_[hz, .545, hz[:0:-1]]
    def gold(ctx, cur):
        x, y, z = ctx.pos.T
        s = z - np.interp(np.arctan2(x, -(y + .065)) % (2 * np.pi), np.r_[ga, 2 * np.pi], np.r_[gl, gl[0]])
        return mix(cur, '#d9702a', (smoothstep(.020, .006, s) * .85)[:, None])
    fr = (np.cos(ga) > -.1).astype(float)
    collar(m, c, body, 'hackle', ga, [(np.full(len(ga), .575), .004), (gl * .35 + .570 * .65, .006 + .004 * fr), (gl, .004 + .012 * fr), (gl + .008, -.008)], -.065, Skin('#ff9a3c', gold), line=[0, .4, 1, 1])
    cape(m)
    # 披风的领圈，前面一颗金扣
    a = np.arange(20) * 2 * np.pi / 20; f = (1 - np.cos(a)) / 2
    lo, hi = .530 + .040 * f, .578 + .046 * f
    def fold(ctx, cur):
        x, y, z = ctx.pos.T; t = np.arctan2(x, -(y + .065)); g = (1 - np.cos(t)) / 2; k = (z - .530 - .040 * g) / (.048 + .006 * g)
        cur = mix(cur, HONEY, smoothstep(.02, -.02, .80 + .16 * np.abs(np.sin(t * 7)) - k)[:, None])
        return mix(cur, '#8a2f17', (smoothstep(.09, .04, np.abs(k - .42 - .16 * np.sin(3 * t))) * .8)[:, None])
    collar(m, c, body, 'collar', a, [(hi, -.006), (hi - .004, .012), (lo * .5 + hi * .5, .030), (lo, .022), (lo + .003, -.004)], -.065, Skin('#e2622e', fold), line=[0, .8, .6, 1, 1])
    p, nn = c.surface((0, -.065, .540), (0, -1, 0))
    m.add(disc('buckle', p + nn * .028, .027, '#ffcf52', axis=(0, -1, .05), n=14, h=.6, edge='#e08f24'))
    m.add(hem((.086, -.002), r=(.060, .072), z=(.262, .192), notch=.030, flare=.96, n=6, col='#e8592f', low='#c9421f', bone='leg.L', name='hem.L'), both=True)
    legs = Skin('#e9a55c', band_layer('#b5612f', (0, 0, 1), [(z, z + .0085) for z in (.092, .122, .152)]), gradient('#c98542', axis=(0, 0, 1), lo=.15, hi=.20, alpha=.6))
    shin_legs(m, .088, -.012, .272, .146, .0215, .0300, legs, 226, yaw=20, claw='#fff0d6', more=lambda f: f.tube([(.086, .008, .118), (.086, .052, .130)], r=[.018, .005], bone='leg.L'))
    train(m, body)
    # 翅膀：尖羽两层。右边稍稍撑开，左边贴在盾后面
    D, Fc = np.array((.46, .18, -.87)), np.array((.75, -.605, .271))
    at = np.array((.158, -.045, .530))
    w = Blade([(-.035, -.025), (.030, -.030), (.062, .020), (.070, .100), (.060, .190), (.046, .245), (.028, .292, 1), (.010, .254, 1), (-.006, .282, 1), (-.024, .232, 1),
               (-.044, .250, 1), (-.054, .198, 1), (-.078, .204, 1), (-.080, .152, 1), (-.100, .148, 1), (-.094, .095), (-.072, .030)],
              at=tuple(at - Fc * .004), dir=tuple(D), face=tuple(Fc), thick=.032, rim=.010, grid=.052, tol=.003)
    m2 = plumage(m, w, Skin('#f2632f', w.edge(COPPER, .006), *[w.line('#b8421f', q, .0032) for q in ([(.038, .16), (.014, .245)], [(.004, .15), (-.020, .225)], [(-.030, .13), (-.052, .190)])]),
                 .35, 26, 1.30, guard='hand.guard')
    s = Blade([(-.034, -.028), (.030, -.033), (.064, .018), (.074, .085), (.062, .150), (.036, .186, 1), (.020, .150, 1), (-.006, .172, 1), (-.024, .132, 1), (-.052, .142, 1), (-.060, .100, 1), (-.086, .098, 1), (-.076, .040)],
              at=tuple(at + Fc * .010), dir=tuple(D), face=tuple(Fc), thick=.040, rim=.012, grid=.055, tol=.003)
    wing_layer(m, w, s, Skin('#ff7d45', s.edge('#c8481f', .006), s.line('#ffa070', [(.052, .030), (.058, .085)], .006)), name='shoulder')
    shield(m)

    def reach(cw):
        # 右翅膀平时往外撑开一点，再顺着自己的长轴拧过来，整片羽毛朝前：原画斜着看，它整片露在身子外面
        if cw.name in ('idle', 'walk', 'run', 'hit'):
            for f in range(1, cw.span + 2):
                add_turn(cw, 'wing.R', f, (.46, -.18, .87), 24)
                add_turn(cw, 'wing.R', f, (0, 0, 1), 14)
                add_turn(cw, 'wing.R', f, (0, 1, 0), 3)
    clip_tweak(m, reach)
    return rim_normals(limp_wings(m2, deg=-10))
