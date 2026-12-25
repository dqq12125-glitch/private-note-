# 朝阳鸡。脖子一口钟：头、羽领、领巾一圈接一圈；背后一面金太阳正对后面，绕尾根轻摆。
#   冠是前后走的一道四瓣脊；领巾两色、胸前收成尖、颈后打一个小结；白围兜跟着领巾的斜边绕到上背
from kit import *
from mons._mon57 import (ground, rim_normals, bill2, crown, plumage, wing_layer, collar, drops, follow, oval2,
                         Blade, loft, two_flat)
from mons._mon57b import shin_legs, limp_wings

RUBY, HONEY, TANGERINE, CREAM, GOLD = '#d7352e', '#ff9d3e', '#ff7a3c', '#ffedcb', '#ffbc39'
INK, COPPER = '#542015', '#a5471e'
TURN = 20.
NY = -.128                                                              # 脖子的中线


def sun(m, at, r, R, tilt=.10, turn=0.):
    """日轮：平平一面朝后，十道往一边弯的胖光芒；turn 把盘面往原画那一侧拧几度，斜着看才是圆圆一轮，不是一条边"""
    sn, cs = np.sin(np.radians(turn)), np.cos(np.radians(turn))
    ray = []
    n = 10
    for j in range(n):
        t = 2 * np.pi * j / n
        for dt, k, s in [(-np.pi / n, r * 1.05, 1), (-.17, r * 1.20, 0), (.02, R * .93, 0), (.13, R, 1), (.17, r * 1.24, 0)]:
            q = (k * np.sin(t + dt), k * np.cos(t + dt))
            ray.append((*q, 1) if s else q)
    f = Blade(ray, at=at, dir=(tilt * sn, -tilt * cs, 1), face=(-sn, -cs, -tilt), thick=.062, rim=.016, grid=.062, tol=.0032)
    disc = lambda q, dx=0, dy=0: oval2(dx, dy, q, q, n=36)
    skin = Skin('#f2a02c', f.edge('#c8661a', .010), f.fill('#8f3f18', disc(r + .006)), f.fill('#ef9f2b', disc(r - .004)), f.fill('#ffc136', disc(r - .012, .006, .010)),
                f.line('#ffe489', [(-.108, .040), (-.092, .072), (-.064, .098)], .010))
    p = f.part('sun', skin, bone='tail1', glow=.30, dense=1.3)
    m.add(p)
    return p


def build():
    m = Mon('sunrooster', gait='bird', habit='look', energy=.9, attack_style='lunge', fx=[ground], tail_wag=.5)
    m.bone('body', None, (0, 0, .242), (0, -.080, .56))
    m.bone('head', 'body', (0, -.080, .56), (0, -.140, .84))
    m.bone('tail1', 'body', (0, .150, .425), (0, .300, .500))
    c = Clay(k=.031)
    c.ell((0, -.038, .380), (.220, .262, .182), bone='body', name='chest')
    c.ell((0, -.112, .438), (.198, .196, .142), bone='body', name='breast')
    c.tube([(0, .06, .42), (0, .140, .425), (0, .200, .440), (0, .272, .458)], r=[.140, .092, .050, .034], bone='body', k=.05, name='rump')
    c.ell((0, NY, .735), (.121, .124, .116), bone='head', name='head')
    c.tube([(0, NY, .725), (0, NY, .625), (0, NY + .004, .545)], r=[.122, .137, .158], bones=['head', 'body'], k=.03, name='neck')
    c.ell((.083, -.006, .235), (.064, .080, .076), bone='leg.L', both=True, k=.018, crease=.4, name='thigh.L')
    P = c.prim_id

    def bib(ctx, col):
        x, y, z = ctx.pos.T
        a = np.abs(np.arctan2(x, -(y - NY)))
        # 下沿一圈朝下的尖羽：正中最低，绕到肩后收成窄窄一条
        lo = np.interp(a, [0, .45, .9, 1.35, 1.9, 2.5, 3.15], [.372, .388, .432, .486, .518, .530, .528])
        tooth = np.interp(a, [0, .25, .9, 1.6, 3.15], [.054, .046, .044, .030, .024]) * (1 - np.abs(np.sin(a * 8.2)) ** .8)
        ok = ~np.isin(ctx.prim, [P('thigh.L'), P('head')])
        return mix(col, CREAM, (smoothstep(-.0025, .0025, z - lo + tooth) * smoothstep(.66, .64, z) * ok)[:, None])
    fluff = lambda ctx, cur: mix(cur, '#d9502a', (smoothstep(.300, .215, ctx.pos[:, 2]) * .75)[:, None])
    honey = lambda ctx, cur: mix(cur, HONEY, smoothstep(.585, .600, ctx.pos[:, 2])[:, None])
    q, _ = c.surface((0, NY, .735), (np.sin(np.radians(41)), -np.cos(np.radians(41)), 0))
    body = m.add(c.build('body', Skin(TANGERINE, fluff, bib, honey, spots('#e2402c', [(*q, .066)], soft=.002)), tris=1240, face=(0, -.20, .74, .16)))
    # 眼睛就是两颗深色竖椭圆，不带大高光
    ez, gap = .735, .060
    face(m, body, style='bead', at=(0, -.245, ez), gap=gap, size=(.046, .066), iris=INK, pupil=INK, rim=INK, skin_col='#e2402c', mouth=None, cheek=None, blink=False)

    def bead(side, size):
        from kit.face import VectorCanvas
        cv = VectorCanvas(size, size, aa=4)
        cv.fill(cv.sd_ellipse(0, 0, .74, .80), INK)
        cv.fill(cv.sd_ellipse(-.22, .36, .15, .17), '#8a4a34')
        return cv.render()
    eyes_paint(m, painter=bead)
    m.add(face_lids(m, body, (0, -.245, ez), gap=gap, size=(.060, .082), line_col=INK, skin_col='#e2402c'))
    m.add(bill2((0, -.236, .698), dir=(0, -1, -.22), length=.080, w=.046, h=.046, low_h=.032, low=.80, gape=.03, hook=.25, col=GOLD, low_col='#eb842d', ink=INK))
    drops(m, .0295, -.281, .612, (.0315, .036, .052), (.015, -.258, .684), RUBY, '#a8231f')
    crown(m, [(-.208, .918, .078, .074, .047), (-.092, .926, .058, .064, .044, .010), (-.014, .886, .046, .050, .039, .016), (.000, .824, .041, .046, .034, .010),
              (-.110, .866, .120, .040, .040)], [],
          [(0, -.215, .895, .044), (0, -.250, .845, .030), (0, -.264, .790, .008)], RUBY, '#a8231f', (-.236, .945, .016, .028, '#ff8f80'), tris=420, k=.007)
    # 羽领：盖在肩上的一圈圆花边，上口埋进脖子里，权重和脖子一样
    a = np.arange(40) * 2 * np.pi / 40
    aa = np.abs(np.arctan2(np.sin(a), np.cos(a))); back = smoothstep(2.0, 2.5, aa)          # 颈后没有花边，压在领巾底下
    hem = np.interp(aa, [0, 1.57, 2.2, 3.15], [.492, .520, .556, .592]) + .046 * (1 - np.abs(np.cos(a * 5)) ** .7) * (1 - back)
    def lace(ctx, cur):
        x, y, z = ctx.pos.T
        t = np.arctan2(x, -(y - NY)) % (2 * np.pi)
        s = z - np.interp(t, a, hem, period=2 * np.pi)
        return mix(cur, '#d9702a', (smoothstep(.022, .010, s) * .9)[:, None])
    collar(m, c, body, 'hackle', a, [(.665, -.010), (.632, .003), (hem * .45 + .345, .013 - .006 * back), (hem, .024 - .019 * back), (hem + .012, .004 - .006 * back), (hem + .024, -.014)], NY, Skin(HONEY, lace),
           line=[0, 0, .6, 1, 1, 0])
    # 领巾：前面一个 V，两色；上沿藏在羽领下面
    a2 = np.arange(32) * 2 * np.pi / 32
    v = np.minimum(np.abs(np.arctan2(np.sin(a2), np.cos(a2))), 1.35)
    low = .402 + .142 * np.sin(np.minimum(v, 1.25)) / np.sin(1.25)
    v2 = np.abs(np.arctan2(np.sin(a2), np.cos(a2))); top = np.interp(v2, [0, 1.57, 2.1, 2.5, 3.15], [.522, .556, .588, .606, .610])
    def cloth(ctx, cur):
        x, y, z = ctx.pos.T
        t = np.arctan2(x, -(y - NY)) % (2 * np.pi)
        s = z - np.interp(t, a2, low, period=2 * np.pi)
        cur = mix(cur, '#ffb04a', (smoothstep(.018, .021, s) * smoothstep(.052, .049, s))[:, None])
        return mix(cur, '#9c4a1c', smoothstep(.005, .003, s)[:, None])
    collar(m, c, body, 'scarf', a2, [(top + .006, -.008), (top - .004, .010 + .004 * (v2 > 2.2)), (low * .6 + top * .4, .016), (low, .015), (low + .006, -.010)], NY, Skin('#e07c2c', cloth), line=[0, 0, .5, 1, 1])
    kp, kn = c.surface((0, NY, .580), (0, 1, 0))
    k = Clay(k=.006)
    k.ell(kp + (0, .012, .002), (.022, .020, .019), bone='body')
    knot = k.build('knot', Skin('#e07c2c'), tris=70, face=False, sym=False, voxel=.006)
    m.add(follow(knot, body))
    for s, d, fc in ((1, (.40, .55, .74), (.90, -.38, -.20)), (-1, (-.46, .88, -.02), (-.80, -.42, .42))):
        lf = Blade([(-.007, -.006), (.007, -.006), (.028, .036), (.020, .070), (0, .100, 1), (-.020, .070), (-.028, .036)], at=kp + (s * .006, .014, .004), dir=d, face=fc,
                   thick=.022, rim=.006, grid=.05, tol=.002)
        lp = lf.part('leaf' + 'RL'[s > 0], Skin('#e88a30', lf.edge('#b85a1e', .005), lf.line('#a5471e', [(0, .010), (0, .060)], .0035)), bone='body')
        m.add(follow(lp, body))
    # 尾根一撮圆羽，压在太阳前面
    tuft = Blade([(-.034, -.040), (.040, -.040), (.058, .020), (.092, .050), (.090, .080), (.058, .082), (.040, .070, 1), (.040, .118), (.012, .138), (-.010, .112),
                  (-.014, .082, 1), (-.044, .108), (-.068, .086), (-.056, .040)],
                 at=(0, .176, .462), dir=(0, .60, .80), face=(1, 0, 0), thick=.074, rim=.016, grid=.036, tol=.0025)
    m.add(tuft.part('tuft', Skin('#f2673a', tuft.edge('#b8421f', .008), tuft.line('#b8421f', [(.020, .040), (.034, .066)], .004), tuft.line('#b8421f', [(-.020, .046), (-.018, .078)], .004)), bone='tail1'))
    sun(m, (0, .342, .466), .144, .216, turn=TURN)
    legs = Skin('#ffa94c', gradient('#e58a35', axis=(0, 0, 1), lo=.10, hi=.17, alpha=.7))
    shin_legs(m, .082, -.012, .262, .128, .0150, .0180, legs, 212, more=lambda f: f.tube([(.082, .0, .098), (.082, .034, .104)], r=[.012, .005], bone='leg.L'))
    # 翅膀贴在身子两侧：上面橙红的肩羽三瓣，下面露出两根金色长羽
    D, Fc = (.03, .90, -.43), unit(np.array((1, .085, .245)))
    at = np.array((.228, -.112, .455))
    w = Blade([(-.045, .05), (.045, .035), (.080, .100), (.084, .165), (.068, .230), (.042, .288), (.014, .318), (-.004, .288, 1), (-.016, .302), (-.032, .290), (-.046, .24), (-.056, .15)],
              at=tuple(at - Fc * .006), dir=D, face=tuple(Fc), thick=.036, rim=.010, grid=.045, tol=.0028)
    gold = Skin('#ffb53c', w.edge('#c8661a', .007), w.line('#c8661a', [(.045, .165), (.030, .225), (.002, .284)], .0045), w.line('#c8661a', [(.074, .120), (.056, .190), (.030, .250)], .0035))
    m2 = plumage(m, w, gold, .42, 22, 1.30)
    s = Blade([(-.069, -.006), (-.030, -.030), (.020, -.022), (.058, .040), (.072, .090), (.070, .132), (.050, .158), (.032, .140, 1), (.030, .184), (.006, .204), (-.020, .176, 1),
               (-.030, .208), (-.054, .220), (-.080, .198), (-.092, .150), (-.099, .079)],
              at=tuple(at + Fc * .010), dir=D, face=tuple(Fc), thick=.046, rim=.012, grid=.045, tol=.0028)
    wing_layer(m, w, s, Skin(TANGERINE, s.edge('#c8481f', .007), s.line('#c8481f', [(.030, .100), (.032, .138)], .0045), s.line('#c8481f', [(-.022, .130), (-.020, .172)], .0045),
                             s.line('#ff9a62', [(-.070, .020), (-.040, -.006), (-.004, -.008)], .007)), name='shoulder')
    return rim_normals(limp_wings(m2, deg=10))
