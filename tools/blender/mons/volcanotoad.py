# 火山蟾王：扁宽的蟾头、嘴往前伸过眼睛，两个眉包最高；背正中一座灰褐火山，前后各一团火，烟往后飘。
from kit import *
from mons._mon57 import rim_normals, ground, wrap_patch, toad_eye, lift, tuck, two_flat, horn, flame, ridge, Blade, loft
from mons.ashtoad import chin_up, dots, INK, ASH, PEACH
from kit.motion import add_turn

RED, DEEP = '#cb3d23', '#94241b'
VY = .138                                                       # 火山口中线在前后哪儿


def volcano(m):
    n = 16
    a = np.arange(n) * 2 * np.pi / n
    rows = []
    for z, r, w, bump in [(.47, .206, 0, .10), (.585, .182, 0, .10), (.690, .137, .006, .10), (.762, .101, .010, .07), (.815, .083, .010, .04), (.811, .060, .008, .03), (.775, .046, 0, 0)]:
        rr = r * (1 + bump * np.sin(5 * a + .7) + bump * .35 * np.sin(9 * a + 2.))
        rows.append(np.stack([rr * np.cos(a), VY + rr * np.sin(a) * (1 + .30 * np.maximum(-np.sin(a), 0) * (z < .8)), z + w * np.sin(4 * a + .3)], 1))

    def lava(ctx, cur):
        x, y, z = ctx.pos.T
        t = np.arctan2(y - VY, x)
        lip = .775 - .085 * (.5 + .5 * np.cos(t * 6 + .45)) ** 4 - .050 * (.5 + .5 * np.cos(3 * t + 1.9)) ** 4
        d = z - lip
        side = np.sin(5 * t + .7) * .5 + .25 * np.sin(9 * t + 2.)
        rock = mix(cur, '#6b524d', (smoothstep(-.10, -.22, side))[:, None])
        rock = mix(rock, '#a98a80', (smoothstep(.34, .48, side))[:, None])
        crack = np.abs(np.sin(2.5 * t + .3 + 3 * (z - .6)))
        rock = mix(rock, '#4a332f', (smoothstep(.10, .045, crack) * smoothstep(.72, .66, z))[:, None])
        rock = mix(rock, '#4a1d18', smoothstep(-.012, -.006, d)[:, None])
        rock = mix(rock, '#f0491c', smoothstep(-.003, .002, d)[:, None])
        rock = mix(rock, '#ff8a4c', (smoothstep(.782, .800, z) * (np.hypot(x, y - VY) > .058))[:, None])
        return mix(rock, '#a82a14', (np.hypot(x, y - VY) < .058)[:, None] * 1.)
    m.add(loft('crater', rows, Skin('#8d7069', lava), dense=1.4))


def smoke(m):
    c = Clay(k=.012)
    for x, y, z, r in [(.002, .190, .884, .041), (.050, .240, .906, .057), (.092, .290, .891, .047), (.046, .237, .871, .046), (-.002, .177, .842, .016)]:
        c.ell((x, y, z), (r, r * .85, r), bone='prop.smoke')
    m.bone('prop.smoke', 'body', (.01, .19, .82), (.03, .22, .93))
    p = two_flat(c.build('smoke', Skin('#c3bab8', gradient('#8f8583', axis=(0, 0, -1), lo=-.881, hi=-.838)), tris=140, face=False, voxel=.007), axis=(0, -1, .1))
    p.loose = True
    m.add(p)

    def drift(cw):
        if cw.name in ('idle', 'cast'):
            for f in range(1, cw.span + 2):
                t = (f - 1) * 2 * np.pi / cw.span
                cw.set(f, 'prop.smoke', rot=[((0, 1, 0), .21 * np.sin(t))], loc=(0, .012 * np.sin(t), .01 * (1 - np.cos(t))))
    clip_tweak(m, drift)


def hands(m, spec, col, line):
    """蟾蜍的手：宽掌 + 从掌心长出来的长趾，趾根连着一点蹼，趾尖圆。spec = [(骨头, x, y, 朝外几度, 掌 (宽, 长, 高), 趾长, 几根, 张开, 面数)]"""
    for bone, a, y, yaw, (rx, ry, rz), tl, n, fan, tris in spec:
        t0 = np.radians(yaw)
        f = Clay(k=.020)
        f.ell((a, y, rz), (rx, ry, rz), rot=(0, 0, yaw), bone=bone)
        for j in range(n):
            t = t0 + (j - (n - 1) / 2) * fan
            u = np.array((np.sin(t), -np.cos(t), 0.)); q = np.array((a, y, 0.)); l = tl * (1.04 if abs(j - (n - 1) / 2) < 1 else .94)
            f.tube([q + u * l * .20 + (0, 0, rz * .95), q + u * l * .62 + (0, 0, .031), q + u * l + (0, 0, .025)], r=[.034, .025, .025], bone=bone, k=.016)

        def web(ctx, cur, a=a, y=y, t0=t0, tl=tl, fan=fan, n=n):
            dx, dy = np.abs(ctx.pos[:, 0]) - a, y - ctx.pos[:, 1]
            ang = (np.arctan2(dx, dy) - t0) / fan + n / 2
            gap = np.abs(ang - np.round(ang)) * (np.round(ang) > 0) * (np.round(ang) < n) + 1. * ((np.round(ang) <= 0) | (np.round(ang) >= n))
            r = np.hypot(dx, dy) / tl
            return mix(cur, line, (smoothstep(.16, .06, gap) * smoothstep(.42, .56, r) * .9)[:, None])
        p = f.build('hand.' + bone[4:], Skin(col, gradient(line, axis=(0, 0, -1), lo=-.022, hi=0, alpha=.6), web), tris=tris, face=False, sym=False, voxel=.007)
        p.v[:, 2] = np.maximum(0, p.v[:, 2])
        m.add(two_flat(p), both=True)


def build():
    m = Mon('volcanotoad', gait='quad', energy=.84, habit='look', attack_style='stomp', heaviness=1.25, fx=[ground], tail_wag=.68)
    quad_rig(m, hip=(0, .16, .40), chest=(0, -.12, .45), top=(0, -.27, .72), legs=(.235, -.13, .27, .34), tail=[(0, .30, .33), (0, .50, .43)])
    c = Clay(k=.05)
    c.ell((0, .125, .392), (.278, .290, .286), bone='body', name='rump')
    c.ell((0, -.095, .390), (.272, .225, .300), bone='spine2', name='chest')
    c.ell((0, -.245, .592), (.196, .188, .140), bone='head', k=.04, name='head')                 # 头收窄、加高
    c.ell((0, -.355, .540), (.188, .166, .096), bone='head', k=.035, name='snout')
    c.ell((0, -.290, .456), (.238, .214, .114), bone='head', k=.03, name='jaw')
    c.ell((.124, -.305, .672), (.090, .104, .096), bone='head', both=True, k=.022, name='brow.L')   # 两个眼包鼓在头顶上
    c.tube([(.162, -.10, .385), (.268, -.155, .24), (.312, -.228, .09)], r=[.098, .112, .102], bone='leg.fl', both=True, k=.032, crease=.3, name='leg.fl')
    c.ell((.292, .232, .282), (.118, .172, .172), bone='leg.bl', both=True, k=.018, crease=.85, name='leg.bl')   # 蹲着的大腿是单独鼓出来的一团
    c.tube([(.326, .300, .20), (.336, .356, .12), (.326, .320, .06)], r=[.100, .092, .082], bone='leg.bl', both=True, k=.018, crease=.6, name='heel.bl')
    P = c.prim_id
    marks = dots(c, side=[(.045, .520, .057), (.190, .478, .042), (.105, .430, .027), (.282, .462, .020), (-.115, .660, .024),
                          (-.085, .350, .031), (-.040, .290, .015), (-.075, .205, .020), (-.140, .165, .028),
                          (.235, .315, .034), (.300, .345, .019), (.255, .245, .018)],
                 front=[(.262, .340, .027), (.245, .170, .026)])
    # 背后也有：屁股两边各两颗，后腿后面一颗
    for deg, z, r in [(38, .468, .030), (27, .385, .019)]:
        marks.append((*c.surface((0, .125, z), (np.sin(np.radians(deg)), np.cos(np.radians(deg)), 0))[0], r))
    marks.append((*c.surface((.300, .285, .235), (.25, 1, .1))[0], .026))
    fore = dots(c, front=[(0, .588, .024), (.044, .633, .019)])
    face_c = wrap_patch(PEACH, [P('head'), P('snout'), P('jaw')], -.22,
                        [(0, .25), (70, .25), (88, .345), (100, .385), (106, .44), (100, .496), (84, .523), (69, .522), (56, .503), (40, .489), (20, .492), (0, .497)],
                        edge=INK, edge_w=.0055, under='#ff9a63')
    bib = patch(PEACH, shape='front', poly=smooth_poly([(0, .12), (.12, .13), (.175, .20), (.155, .28), (.170, .35), (.20, .43), (0, .47)], sym=True), c=(0, 0, 0),
                depth=.03, prim=[P('chest'), P('rump')], edge_col='#8f2a1c', edge_w=.004)
    tum = patch(PEACH, c=(0, .05, .10), r=(.170, .36, .135), prim=[P('chest'), P('rump')])
    def thigh(ctx, cur):                                       # 大腿外沿一道深色的弧线，远看也看得出是蹲着的一团
        x, y, z = ctx.pos.T
        d = np.sqrt(((y - .232) / .172) ** 2 + ((z - .282) / .172) ** 2)
        k = smoothstep(.13, .05, np.abs(d - 1.0)) * (np.abs(x) > .255) * ((z > .20) | (y < .20))
        return mix(cur, '#7f1a14', (k * .9)[:, None])
    sk = Skin(RED, gradient(DEEP, axis=(0, 0, -1), lo=-.40, hi=0, alpha=.55), thigh, spots(ASH, marks, stretch=(1.1, 1.22, .92)), spots(ASH, fore, both=False, stretch=(1.15, 1, .80)),
              face_c, bib, tum, lambda ctx, cur: mix(cur, '#ff9a63', (np.clip(-ctx.nrm[:, 2] * 1.5 + .10, 0, 1) * .8 * (cur[:, 1] > .6))[:, None]),
              lambda ctx, cur: mix(cur, '#b93522', ((np.abs(ctx.pos[:, 0]) > .205) & (ctx.pos[:, 2] < .34) & (cur[:, 1] > .32))[:, None] * 1.))      # 腿上不许沾到肚子的颜色
    body = m.add(c.build('body', sk, tris=1490, face=(0, -.40, .58, .26), face_w=1.0))
    hands(m, [('leg.fl', .306, -.232, 10, (.090, .100, .050), .192, 4, .52, 236), ('leg.bl', .338, .292, 34, (.098, .112, .052), .196, 3, .54, 160)], '#c43a23', '#7f1f16')
    # 眼睛比灰烬蟾小四分之一，眼皮压下来；上面再盖一道真的眉棱
    at = (0, -.45, .640)
    face(m, body, style='bead', at=at, gap=.132, size=(.128, .126), pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=RED, blink=False)
    m.add(face_lids(m, body, at, gap=.132, size=(.156, .158), line_col=INK, skin_col=RED, offset=.0125))
    eyes_paint(m, painter=toad_eye, cut=.52, slope=.52, look=(-.13, -.08), rad=(.55, .66), lash=.20)
    lift(m, ('eye.L', 'eye.R'), .0055)
    ridge(m, c, [(.046, .648), (.084, .668), (.138, .696), (.198, .706)], skin=Skin('#c53a21', lambda ctx, cur: mix(cur, '#8e2316', smoothstep(-.05, -.45, ctx.nrm[:, 2])[:, None])))
    # 鼻孔和一颗小獠牙（在怪兽自己的左边）
    m.add(face_draw(body, (0, -.5, .497), [('line', [(-.232, .018), (-.210, .025), (-.174, .010), (-.10, -.011), (0, -.002), (.10, -.011), (.174, .010), (.210, .025), (.232, .018)], .013, INK, .2),
                                           *[('line', [(s * .046, .056), (s * .034, .051), (s * .030, .036)], .010, INK) for s in (-1, 1)]], offset=.0042, name='lips'))
    p, nn = c.surface((.132, 0, .486), (0, -1, 0))
    m.add(horn('fang', p + nn * .002 + np.array((0, 0, .012)), (0, -.12, -1), .015, .038, Skin('#fff6e6'), bone='head', seg=6, sink=.004, dense=.7))
    # 腮边一簇尖刺，朝外、朝后
    f = Blade([(-.05, -.098), (.030, -.084), (.105, -.108, 1), (.082, -.056, 1), (.160, -.040, 1), (.104, .002, 1), (.166, .046, 1), (.084, .054, 1), (.096, .116, 1), (.022, .088), (-.05, .082)],
              at=(.186, -.228, .518), dir=(0, 0, 1), face=(.68, -.74, 0), thick=.066, rim=.010, tol=.004, grid=.05)
    m.add(f.part('ruff.L', Skin(RED, f.edge('#a52c1c', .007)), bone='head'), both=True)
    # 额冠：六绺一根根往后翘，根都埋在头里
    t = Clay(k=.012)
    for x, y, z, dx, dy, L, r in [(-.006, -.365, .655, -.04, .26, .105, .033), (.012, -.290, .685, .06, .42, .158, .038), (-.044, -.315, .680, -.24, .40, .112, .032),
                                  (.056, -.310, .680, .34, .40, .112, .032), (-.070, -.260, .675, -.60, .50, .085, .028), (.078, -.250, .675, .62, .52, .085, .028), (0, -.205, .685, -.05, .70, .125, .035)]:
        d = unit((dx, dy, 1.)); b = np.array((x, y, z + .024)); e = b + d * L
        t.tube([b - d * .02, b + d * L * .5 + (0, -.006, .004), e + (0, .010, 0)], r=[r, r * .70, .005], bone='head')
    m.add(t.build('crest', Skin('#d2442a', gradient('#e8683f', axis=(0, 0, 1), lo=.74, hi=.81, alpha=.6)), tris=216, face=False, sym=False, voxel=.0065))
    tail = limb(body, [(0, .28, .325), (0, .39, .345), (0, .475, .390), (0, .520, .470)], r=[.128, .100, .060, .010], bone='tail1', name='tail', tris=124,
                skin=Skin(RED, gradient(DEEP, axis=(0, 0, -1), lo=-.36, hi=-.22, alpha=.5)))
    m.add(tail)
    volcano(m)
    for i, (x, y, r, h) in enumerate([(.150, -.045, .040, .092), (.182, .075, .042, .095), (.176, .195, .040, .088), (.136, .300, .034, .072)]):
        p, nn = c.surface((x * .55, y, .45), (x, .10 * (y > .15), .26))
        m.add(horn('spike%d.L' % i, p, nn, r, h, Skin('#3b3638', gradient('#6f6668', axis=tuple(nn), lo=float(p @ nn), hi=float(p @ nn) + h, alpha=.6)), seg=6, lean=(0, .06, .40)), both=True)
    flame(m, 'flare', (-.106, -.006, .662), .150, .215, turn=20, lean=(-.06, 0), tris=146)
    flame(m, 'rear', (.040, .395, .490), .175, .268, turn=-160, lean=(.06, .16), tris=146)
    smoke(m)
    chin_up(m, 7)

    def look_at_me(cw):                                        # 待着的时候头朝看它的人偏一点，两只眼都看得见
        deg = {'idle': 12., 'happy': 8.}.get(cw.name)
        if deg:
            for f in range(1, int(cw.span) + 2):
                add_turn(cw, 'head', f, (0, 0, 1), deg)
    clip_tweak(m, look_at_me)
    tuck(m, ('eye.L', 'eye.R'))
    tuck(m, ('lips',), .006)
    return rim_normals(m)
