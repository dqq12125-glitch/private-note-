# 大厨鼠：两脚站着的灰老鼠厨师。矮帽筒上三团鼓鼓的厨帽、搭在肩上的白布巾（前面打结、后面垂一个三角）、
# 大圆耳橙内耳、橙色手和大脚掌，一手扶着耳边一手摊开，长尾带橙圈
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mon46 import follow_tri, calm
from mons._mon65 import Girth, cloth_ring, bump, lobe_shade, whisk
from mons.spoonmouse import FUR, SHADE, WHITE, INK, ORANGE, DEEP, NOSE, mouse_ear

CLOTH, CSHADE, CLINE = '#fbfcff', '#cddae8', '#6d7488'
# 白脸：两瓣绕眼，中间灰毛尖下到鼻梁
MASK = [(0, .672), (.12, .686), (.205, .745), (.214, .81), (.196, .87), (.158, .932), (.106, .948),
        (.062, .918), (.036, .872), (0, .838, 1)]
BELLY = [(0, .155), (.115, .175), (.176, .25), (.180, .36), (.155, .46), (.125, .55), (.12, .64), (0, .66)]
TAIL = [(.0, .085, .255), (.13, .285, .175), (.305, .41, .20), (.41, .445, .325), (.43, .415, .46), (.395, .345, .58),
        (.385, .285, .695), (.44, .25, .795), (.55, .245, .865)]


def scarf(m, body):
    """布巾：绕脖子一圈接上的软布，两边搭在肩上，后面垂下来一个三角，前面往下收到结上；压几道褶"""
    G = Girth(body._clay, (0, -.055), .50, .74)
    A = np.linspace(-np.pi, np.pi, 21)[:-1]
    def at(a, dz=0., off=.0):
        d = np.array((np.sin(a), -np.cos(a), 0))
        k = np.clip(1 - (np.pi - abs(a)) / .95, 0, 1)                      # 后面的三角
        s = np.exp(-((abs(a) - np.pi / 2) / .55) ** 2)                     # 两肩
        top = .652 + .046 * (1 - np.cos(a)) / 2 + .004 * s
        h = .044 + .018 * s + .032 * k - .014 * np.exp(-(a / .4) ** 2)
        z = top - h
        r = max(G.r(a, z + dz * h), G.r(a, top) - .01)
        return np.array((*(G.O + d[:2] * (r + off)), z + dz * h)), h, d, k
    ring, hz, tilt = [], [], []
    for a in A:
        p, h, d, k = at(a, 0, .024)
        up, dn = at(a, .8)[0], at(a, -.8)[0]                              # 上沿、下沿处身子的宽窄 → 往外撇多少
        t = np.degrees(np.arctan2((dn - up)[:2] @ d[:2], max(up[2] - dn[2], .01)))
        ring.append(tuple(p)); hz.append(h); tilt.append(float(np.clip(t, 6, 38)))
    folds = []
    for pts in ([(.30, .1), (.75, .35), (1.3, .15), (1.75, .3)], [(.40, -.45), (.9, -.25), (1.45, -.5)],
                [(2.05, .45), (2.6, .2), (3.05, .15)], [(2.2, -.2), (2.65, -.4)]):
        for s in (1, -1):
            L = [at(s * a, dz, .046)[0] for a, dz in pts]
            folds.append(L)
    lay = [gradient(CSHADE, axis=(0, 0, -1), lo=-.64, hi=-.575, alpha=.75)]
    for L in folds:
        c0 = L[len(L) // 2]
        lay.append(strokes(CLINE, [[tuple(p) for p in L]], w=.0042, dir=tuple(unit(np.array((c0[0], c0[1] - G.O[1], 0)))),
                           depth=.045, both=False, alpha=.75))
    m.add(follow_tri(cloth_ring('scarf', ring, .026, hz, tilt, Skin(CLOTH, *lay), n=22, segs=6), body))
    front = min(G.at(0., .60)[0][1], -.18)
    k = Clay(k=.010)
    k.ell((-.014, front - .042, .605), (.046, .032, .040), bone='body')
    k.ell((-.050, front - .036, .612), (.024, .024, .032), bone='body')
    k.ell((.022, front - .036, .612), (.024, .024, .032), bone='body')
    m.add(follow_tri(k.build('knot', Skin(CLOTH, gradient(CSHADE, axis=(0, 0, -1), lo=-.605, hi=-.57, alpha=.8),
                                          strokes(CLINE, [[(-.034, front - .08, .632), (-.030, front - .08, .605), (-.036, front - .08, .580)],
                                                          [(.006, front - .08, .632), (.002, front - .08, .605), (.008, front - .08, .580)]],
                                                  w=.0045, depth=.06, both=False)),
                             tris=78, voxel=.006, face=False, sym=False), body))
    for i, (tip_, mid) in enumerate([((-.155, .42), (-.100, .535)), ((.085, .385), (.045, .515))]):
        a = np.array((-.014, front - .038, .585))
        b = np.array((tip_[0], front - .052, tip_[1]))
        c = np.array((mid[0], front - .055, mid[1]))
        mesh = _tube_mesh([a, c, b], [.03, .064, .006], [.016, .014, .005], segs=6, samples=5, up=(1, 0, 0),
                          round_cap=.3)
        m.add(follow_tri(_wrap_part(f'flap{i}', *mesh, Skin(CLOTH, gradient(CSHADE, axis=(1, 0, 0), lo=c[0] - .01, hi=c[0] + .05, alpha=.7),
                                                          strokes(CLINE, [[tuple(a), tuple(c), tuple((b + c) / 2)]],
                                                                  w=.0045, depth=.08, both=False))), body))


def hat(m):
    """厨帽：露出来矮矮一截帽筒，上面前面三团、后面三团鼓包，团和团之间一道灰蓝的沟"""
    band = lathe_part('hat.band', Skin(CLOTH, gradient(CSHADE, axis=(.6, 1, 0), lo=.0, hi=.10, alpha=.6),
                                       gradient(CSHADE, axis=(0, 0, 1), lo=1.035, hi=1.09, alpha=.8)),
                      [(.985, .110), (1.05, .117), (1.115, .127)],
                      c=(0, -.075), segs=14, bone='head')
    m.add(band)
    lobes = [((0, -.105, 1.195), (.130, .115, .126)), ((.136, -.095, 1.135), (.103, .098, .090)),
             ((-.136, -.095, 1.135), (.103, .098, .090)), ((0, .050, 1.165), (.112, .10, .110)),
             ((.122, .03, 1.140), (.095, .09, .085)), ((-.122, .03, 1.140), (.095, .09, .085))]
    c = Clay(k=.007)
    c.ell((0, -.05, 1.125), (.150, .125, .062), bone='head', name='core')
    for p, r in lobes:
        c.ell(p, r, bone='head', name='puff', crease=.35)
    m.add(c.build('hat.top', Skin(CLOTH, lobe_shade(lobes, CSHADE, '#8f9bb0', w=.0048)), tris=265, face=False, voxel=.008))


def build():
    m = Mon('chefrat', gait='biped', energy=1.0, tail_wag=.45, ear_soft=.5, habit='look', attack_style='swipe',
            plant=True)
    m.bone('body', None, (0, 0, .20), (0, -.04, .62))
    m.bone('head', 'body', (0, -.04, .62), (0, -.08, 1.04))
    m.bone('leg.L', None, (.13, .0, .22), (.17, -.05, 0), both=True)
    m.bone('arm.L', 'body', (.15, -.05, .54), (.36, -.19, .54))
    m.bone('arm.R', 'body', (-.15, -.05, .54), (-.285, -.16, .78))
    m.bone('tail1', 'body', TAIL[0], TAIL[3])
    m.bone('tail2', 'tail1', TAIL[3], TAIL[6])
    m.bone('tail3', 'tail2', TAIL[6], TAIL[8])

    c = Clay(k=.045)
    c.bean([(.11, 0, 0), (.15, .165, .135), (.24, .232, .19), (.34, .220, .178), (.45, .200, .158),
            (.55, .178, .138, -.02), (.63, .128, .115, -.04), (.72, 0, 0, -.06)], bones=['body', 'head'], name='torso')
    c.ell((0, -.075, .858), (.218, .190, .176), bone='head', name='head')
    c.ell((0, -.12, .785), (.212, .165, .118), bone='head', k=.035, name='cheeks')
    c.tube([(0, -.20, .815), (0, -.272, .805)], r=[.092, .048], bone='head', k=.04, name='muzzle')
    c.ell((.198, .0, .222), (.132, .150, .142), bone='leg.L', both=True, k=.02, crease=.5, name='haunch.L')
    parts = lambda *n: [c.prim_id(x) for x in n]
    skin = Skin(FUR,
                gradient(SHADE, axis=(0, 0, -1), lo=-.22, hi=-.11, prim=parts('torso', 'haunch.L', 'haunch.R')),
                patch(WHITE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), back_cut=.12,
                      prim=parts('head', 'cheeks', 'muzzle')),
                patch(WHITE, shape='front', c=(0, 0, 0), poly=smooth_poly(BELLY, sym=True), back_cut=.1, depth=.02,
                      prim=parts('torso')))
    body = m.add(c.build('body', skin, tris=930, face=False))
    body._clay = c

    # 腿脚：小腿短短一截，脚掌长、朝外撇，三个脚趾
    k = Clay(k=.022)
    k.tube([(.145, -.0, .17), (.155, .0, .09), (.165, -.015, .048)], r=[.072, .054, .046], bone='leg.L', name='shin')
    k.tube([(.175, .0, .042), (.232, -.095, .038), (.268, -.16, .034)], r=[.06, .056, .044], bone='leg.L', name='foot')
    for dx, dy in ((-.05, -.22), (.012, -.238), (.068, -.208)):
        k.tube([(.248, -.13, .036), (.268 + dx * .8, dy - .012, .025)], r=[.037, .033], bone='leg.L', name='toe', k=.010)
    foot_skin = Skin(ORANGE, gradient(FUR, axis=(0, 0, 1), lo=.075, hi=.082))
    m.add(k.build('foot.L', foot_skin, tris=166, voxel=.007, face=False, sym=False), both=True)

    # 两只手：+X 摊开手心朝上，-X 抬到耳边；手掌 + 四根分开的指头
    def hand(name, pts, r, bone, at, aim, spread, wrist):
        """aim = 指头朝哪，spread = 指头排开的方向；三根圆滚滚的指头，拇指岔开（细了减面以后是方头叉子）"""
        q = np.array(at, float)
        u, v = unit(aim), np.asarray(spread, float)
        v = unit(v - u * (u @ v))
        fing = [(np.radians(a), L, rr) for a, L, rr in ((-42, .088, .0175), (-5, .104, .0185), (32, .094, .0175), (82, .078, .0180))]

        def more(k):
            k.ell(tuple(q), (.040, .033, .038), bone=bone, k=.012, name='palm')
            for a, L, rr in fing:
                d = u * np.cos(a) + v * np.sin(a)
                k.tube([tuple(q + d * .018), tuple(q + d * (L * .6)), tuple(q + d * L)], r=[rr * 1.05, rr, rr * .92], bone=bone,
                       k=.006, name='finger')
        w = np.asarray(wrist, float)

        def glove(ctx, col):
            k_ = np.clip((( ctx.pos - w) @ unit(q - w) + .004 * np.sin(ctx.pos[:, 0] * 320)) / .004 + .5, 0, 1)
            return col * (1 - k_[:, None]) + rgb(ORANGE) * k_[:, None]
        m.add(limb(body, pts, r=r, bone=bone, more=more, tris=280, name=name, k=.012, voxel=.0055,
                   skin=Skin(FUR, glove)))
    hand('arm.L', [(.115, -.035, .555), (.225, -.09, .462), (.30, -.15, .478), (.342, -.182, .525)],
         [.070, .054, .041, .033], 'arm.L', (.358, -.194, .552), (.62, -.16, .60), (-.70, .02, .72), (.325, -.170, .505))
    hand('arm.R', [(-.115, -.035, .555), (-.258, -.055, .515), (-.342, -.105, .605), (-.312, -.155, .745)],
         [.070, .058, .046, .034], 'arm.R', (-.300, -.166, .785), (.16, -.12, 1.), (1., -.1, -.1), (-.316, -.143, .725))

    scarf(m, body)

    face(m, body, style='bead', at=(0, -.25, .888), size=(.066, .094), gap=.102, iris='#8c5a4a', pupil='#42231c',
         rim=INK, mouth=None, cheek=None, nose=None, brow=None, skin_col=WHITE)
    n = Clay(k=.012)
    n.ell((0, -.318, .822), (.037, .028, .023), bone='head')
    m.add(n.build('nose', Skin(NOSE, patch('#fbd48d', shape='front', c=(-.006, 0, .830), r=(.016, .008), depth=.05)),
                  tris=60, voxel=.004, face=False, line=0.))
    m.add(face_draw(body, (0, -.30, .755), [
        ('fill', [(-.090, .026), (-.045, .003), (0, .016), (.045, .003), (.090, .026), (.066, -.020), (.026, -.040), (0, -.043),
                  (-.026, -.040), (-.066, -.020)], INK),
        ('fill', [(-.074, .012), (-.045, -.006), (0, .005), (.045, -.006), (.074, .012), (.054, -.013), (.022, -.029), (0, -.031),
                  (-.022, -.029), (-.054, -.013)], '#ffffff'),
        ('line', [(-.106, .034), (-.090, .024), (-.066, .008)], .0085, INK), ('line', [(.106, .034), (.090, .024), (.066, .008)], .0085, INK),
        ('line', [(0, .014), (0, .044)], .007, INK)]))
    for i, (z, dz) in enumerate(((.815, .020), (.785, -.018), (.755, -.058))):
        whisk(m, f'wsk{i}.L', [(.135, -.245, z), (.25, -.245, z + dz * .6), (.345, -.205, z + dz)], .0058, INK)
    mouse_ear(m, (.150, -.035, .930), (.72, .03, .69), (.50, -.86, .06), .146, n=16, inner=(.86, .45))
    hat(m)

    def rings(ctx, col):
        u = ctx.uv[:, 0]
        for a, b in ((.10, .19), (.27, .34), (.68, .76)):
            t = np.clip(np.minimum(u - a, b - u) / .004 + .5, 0, 1)[:, None]
            col = col * (1 - t) + rgb(ORANGE) * t
        return col
    mesh = _tube_mesh(TAIL, [.066, .057, .049, .044, .039, .035, .031, .025, .015], segs=6, samples=20)
    m.add(_wrap_part('tail', *mesh, Skin(FUR, rings), bones=['tail1', 'tail2', 'tail3']))
    # 扶着耳边的那只手本来就举着：别的动作里只小幅动，不往脸和脖子里拐
    calm(m, {'walk': {'arm.R': .25}, 'run': {'arm.R': .2}, 'happy': {'arm.R': .2}, 'cast': {'arm.R': .2}, 'hit': {'arm.R': .2},
             'attack': {'arm.R': .35}})

    def out(cw):
        # 开心时头往举着的那只手歪，手往外让一让
        if cw.name == 'happy':
            bump(cw, 'arm.R', (0, 1, 0), [(0, 0), (.22, -14), (.75, -12), (1, 0)])
    clip_tweak(m, out)
    return tex_dense(m, {'ear*': .75, 'tail': .62, 'nose': .6, 'hat*': .6, 'foot*': .6, 'arm*': .7})
