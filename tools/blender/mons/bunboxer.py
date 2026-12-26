# 包子拳手：拳包子长大了，两脚站的小公羊拳击手。从侧面看是一整圈的大卷角（红根红尖，尖往外翘）、星星红领巾、
# 两只大红拳套、红色花纹的缠脚、背后正中一大朵红尖的火苗尾巴，白脸和白肚皮，挑眉咧嘴笑
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from kit.paint import _sd_star2d
from mons._mon46 import follow_tri, calm, lift_tail
from mons._mon65 import Girth, ring_horn, horn_part, u_bands, u_lines, cloth_ring, lean, low_punch

TAN, SHADE, WHITE = '#fdd29b', '#dfa874', '#fffdfb'
RED, DARK, GLINT, INK = '#d63d36', '#a92a2b', '#f07a6c', '#55211a'
MASK = [(0, .628), (.115, .642), (.20, .688), (.226, .765), (.198, .83), (.198, .895), (.165, .95),
        (.112, .958), (.062, .92), (.038, .85), (0, .832, 1)]

# 转 44 度：原画那个角度（偏 22 度）看过去就是一整圈，内侧贴着头，不再是一个大弯钩
TURN, HC = 44, (.322, .06, .93)
HORN, HORN_R = ring_horn(HC, TURN, [(92, .124, .0, .084), (0, .122, .0, .084), (-90, .122, .020, .078),
                                    (-115, .120, .058, .072), (-135, .118, .108, .062), (-150, .117, .150, .050),
                                    (-164, .115, .188, .036), (-190, .112, .206, .018), (-210, .106, .214, .004)],
                         [(.13, -.03, .985, .072), (.205, -.02, 1.02, .084)])


def starred(pts, col=WHITE, size=.033):
    """在领巾上按给定的几个表面点画白五角星；pts = [(中心, 朝外方向, 转多少)]"""
    def layer(ctx, cur):
        for c, n, roll in pts:
            n = unit(np.asarray(n, float))
            t = unit(np.cross((0, 0, 1), n))
            b = np.cross(n, t)
            q = ctx.pos - np.asarray(c, float)
            x, y, z = q @ t, q @ b, q @ n
            co, si = np.cos(roll), np.sin(roll)
            sd = _sd_star2d(x * co - y * si, x * si + y * co, size, 5, .46)
            k = (np.clip(.5 - sd / .004, 0, 1) * (np.abs(z) < .045))[:, None]
            cur = cur * (1 - k) + rgb(col) * k
        return cur
    return layer


def scarf(m, body, clay):
    """领巾：绕一整圈接上的布，前低后高，厚薄有变化，压两三道褶"""
    A = np.linspace(-np.pi, np.pi, 17)[:-1]
    G = Girth(clay, (0, -.035), .50, .74)
    ring, hz, stars = [], [], []
    for a in A:
        d = np.array((np.sin(a), -np.cos(a), 0))
        z = .600 + .048 * (1 - np.cos(a)) / 2
        p = G.at(a, z)[0]
        ring.append(tuple(p + d * .027))
        hz.append(.062 + .008 * np.sin(3 * a + .6) - .010 * np.exp(-(a / .45) ** 2))
    R = np.array(ring)
    for a, roll, dz in ((-2.75, -.3, .012), (-2.05, .25, -.014), (-1.35, -.2, .016), (-.72, .3, -.010), (.72, -.25, -.012),
                        (1.35, .35, .014), (2.05, -.15, -.014), (2.75, .2, .012)):
        i = int(np.argmin(np.abs(A - a)))
        d = np.array((np.sin(a), -np.cos(a), 0))
        p = G.at(a, R[i][2])[0]
        stars.append((p + d * .068 + np.array((0, 0, dz)), d + np.array((0, 0, .1)), roll))
    folds = []
    for a0, a1, z0, z1 in ((.35, 1.05, .03, -.012), (-.35, -1.1, .026, -.018), (1.7, 2.5, -.022, .018), (-1.8, -2.6, .022, -.016),
                           (-.30, -.85, -.02, -.036), (.30, .8, -.024, -.034)):
        L = []
        for t in np.linspace(0, 1, 5):
            a = a0 + (a1 - a0) * t
            d = np.array((np.sin(a), -np.cos(a), 0))
            z = .600 + .048 * (1 - np.cos(a)) / 2 + z0 + (z1 - z0) * t
            p = G.at(a, z)[0]
            L.append(tuple(p + d * .045))
        folds.append(L)
    lay = [gradient(DARK, axis=(0, 0, -1), lo=-.60, hi=-.555), starred(stars)]
    for L in folds:
        d = unit(np.array(L[2]) - (0, -.035, L[2][2]))
        lay.append(strokes(DARK, [L], w=.0062, dir=tuple(d), depth=.05, both=False))
    m.add(follow_tri(cloth_ring('scarf', ring, .038, hz, 22, Skin(RED, *lay), n=24, segs=7), body))
    front = G.at(0., .575)[0][1]
    k = Clay(k=.012)
    k.ell((-.012, front - .055, .575), (.050, .036, .050), bone='body')
    k.ell((-.012, front - .058, .597), (.040, .032, .026), bone='body')
    m.add(follow_tri(k.build('knot', Skin(RED, top_light(.4, col=GLINT),
                                          strokes(DARK, [[(-.040, front - .1, .604), (-.030, front - .1, .575), (-.034, front - .1, .543)],
                                                         [(-.004, front - .1, .610), (.008, front - .1, .578), (.004, front - .1, .545)]],
                                                  w=.005, depth=.06, both=False)),
                             tris=110, voxel=.006, face=False, sym=False), body))
    for i, (tip_, mid) in enumerate([((-.12, .41), (-.095, .515)), ((.065, .385), (.045, .50))]):
        a = np.array((-.012, front - .05, .562))
        b = np.array((tip_[0], front - .066, tip_[1]))
        c = np.array((mid[0], front - .07, mid[1]))
        mesh = _tube_mesh([a, c, b], [.026, .056, .006], [.017, .015, .005], segs=6, samples=5, up=(1, 0, 0),
                          round_cap=.3)
        m.add(follow_tri(_wrap_part(f'flap{i}', *mesh, Skin(RED, strokes(INK, [[tuple(a), tuple(c), tuple((b + c) / 2)]],
                                                                        w=.005, depth=.09, both=False))), body))


def wraps(ctx, col):
    """缠脚：小腿一段红，中间用奶黄的缝分成几块（像小公羊的花纹）"""
    x, y, z = ctx.pos.T
    ang = np.arctan2(np.abs(x) - .182, -(y + .01))
    wob = .018 * np.sin(ang * 2 + .6)
    red = np.clip((z - .084) / .004 + .5, 0, 1) * np.clip((.205 + wob - z) / .004 + .5, 0, 1)
    gap = np.clip((.011 - np.abs(z - .132 - wob)) / .003, 0, 1)
    seam = np.abs(np.angle(np.exp(3j * (ang - np.where(z > .132 + wob, .25, .8))))) / 3 * .085
    gap = np.maximum(gap, np.clip((.008 - seam) / .003, 0, 1))
    k = (red * (1 - gap))[:, None]
    return col * (1 - k) + rgb(RED) * k


def flame_tail(m):
    """火苗尾巴：从屁股正中长出来，先往后往下兜一点再翘起来，一大朵贴在背后，奶黄的底、锯齿边、红尖；外沿下面一小撮"""
    T = [(0, .06, .305, .070), (.060, .225, .240, .080), (.145, .335, .240, .102), (.220, .405, .318, .118),
         (.262, .412, .420, .104), (.284, .380, .522, .064), (.316, .345, .612, .006)]
    P = np.array(T)
    ax = unit(P[5, :3] - P[2, :3])

    def flame(ctx, col):
        q = ctx.pos - P[3, :3]
        h = q @ ax
        e = q - h[:, None] * ax
        a = np.arctan2(e @ unit(np.cross(ax, (0, 1, 0))), e[:, 1])
        saw = np.abs(((a / (2 * np.pi) * 5 + .15) % 1) - .5) * 2                 # 五个尖的锯齿边
        k = np.clip((h - (-.030 + .115 * saw)) / .006 + .5, 0, 1)
        return col * (1 - k[:, None]) + rgb(RED) * k[:, None]
    skin = Skin(TAN, gradient(SHADE, axis=(0, 0, -1), lo=-.25, hi=-.15, alpha=.8), flame)
    m.add(_wrap_part('tail', *_tube_mesh([t[:3] for t in T], [t[3] for t in T], segs=8, samples=11, round_cap=.4), skin, bone='tail1'))
    m.add(_wrap_part('tail.tuft', *_tube_mesh([(.245, .405, .285), (.345, .425, .262), (.425, .415, .335)], [.064, .050, .004],
                                              segs=5, samples=4, round_cap=0), Skin(TAN), bone='tail1'))


def build():
    m = Mon('bunboxer', gait='biped', energy=1.05, habit='look', attack_style='swipe', arms_wide=True,
            plant=True, tail_wag=.55, ear_soft=.4)
    m.bone('body', None, (0, 0, .22), (0, -.02, .60))
    m.bone('head', 'body', (0, -.02, .60), (0, -.06, 1.0))
    m.bone('leg.L', None, (.14, 0, .25), (.175, -.04, 0), both=True)
    m.bone('arm.L', 'body', (.20, -.02, .53), (.385, -.12, .28), both=True)
    m.bone('tail1', 'body', (0, .15, .27), (.17, .40, .40))

    c = Clay(k=.045)
    c.bean([(.165, 0, 0), (.20, .15, .12), (.27, .254, .195), (.37, .274, .210), (.47, .254, .194, -.01),
            (.56, .222, .165, -.02), (.64, .165, .135, -.03), (.72, 0, 0, -.04)], bones=['body', 'head'], name='torso')
    c.ell((0, -.05, .832), (.262, .224, .238), bone='head', name='head')
    c.ell((0, -.125, .732), (.258, .165, .118), bone='head', k=.035, name='muzzle')
    skin = Skin(TAN,
                gradient(SHADE, axis=(0, 0, -1), lo=-.27, hi=-.17, alpha=.8),
                patch(WHITE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), back_cut=.12,
                      prim=[c.prim_id('head'), c.prim_id('muzzle')]),
                patch(WHITE, c=(0, -.21, .385), r=(.176, .17, .182), prim=c.prim_id('torso')))
    body = m.add(c.build('body', skin, tris=740, face=False))

    k = Clay(k=.028)
    k.tube([(.132, .0, .27), (.175, -.005, .15), (.184, -.015, .075)], r=[.115, .085, .08], bone='leg.L', name='shin')
    k.ell((.195, -.055, .052), (.1, .128, .055), bone='leg.L', name='paw')
    toe = [[(.19 + s * .032, -.18, .06), (.19 + s * .035, -.174, .016)] for s in (-1, 1)]
    m.add(k.build('leg.L', Skin(TAN, wraps, strokes(INK, toe, w=.0065, depth=.07, both=False)), tris=230,
                  voxel=.007, face=False, sym=False), both=True)

    m.add(limb(body, [(.195, -.012, .562), (.310, -.022, .482), (.360, -.07, .385)], r=[.075, .065, .056],
               bone='arm.L', skin=Skin(TAN), tris=110, name='arm.L'), both=True)
    g = Clay(k=.02)
    g.ell((.385, -.115, .278), (.108, .118, .112), bone='arm.L', name='fist')
    g.ell((.317, -.185, .29), (.05, .062, .066), bone='arm.L', k=.008, name='thumb')
    g.tube([(.360, -.072, .395), (.374, -.092, .352)], r=[.078, .08], bone='arm.L', k=.006, name='cuff')
    lace = [[(.285, -.26, .318), (.302, -.262, .272), (.335, -.262, .262)]]
    m.add(g.build('glove.L', Skin(RED, gradient(DARK, axis=(0, 0, -1), lo=-.27, hi=-.19),
                                  spots(GLINT, [(.369, -.222, .345, .028)], both=False),
                                  contour_lines(INK, lambda p: p[:, 2] - .35 + .55 * (p[:, 1] + .09), [0.], w=.007),
                                  strokes(INK, lace, w=.007, depth=.1, both=False)),
                  tris=240, voxel=.007, face=False, sym=False), both=True)

    scarf(m, body, c)

    face(m, body, style='bead', at=(0, -.26, .826), size=(.090, .108), gap=.108, iris='#d9875a', pupil='#5c2a1c',
         rim=INK, mouth=None, cheek=None, nose=None, brow=None, skin_col=WHITE)
    for s, nm in ((1, 'brow.L'), (-1, 'brow.R')):
        m.add(face_draw(body, (s * .108, -.27, .905), [
            ('line', [(s * -.046, -.017), (s * -.006, .003), (s * .062, .028)], .017, INK, .5)], name=nm, n=4))
    m.add(face_draw(body, (0, -.29, .720), [
        ('line', [(-.030, .052), (0, .035), (.030, .052)], .0085, INK),
        ('line', [(0, .035), (0, .020)], .0075, INK, 0)], name='nose', offset=.0066))      # 比嘴那张再高一点，竖线才不会被压掉
    # 嘴单独一张、垫高一点：腮和下巴的折边会从牙中间顶出来；跟鼻子分开画，免得这张高的盖住眼睛下半边
    m.add(face_draw(body, (0, -.29, .720), [
        ('fill', [(-.100, .018), (-.05, .002), (0, .004), (.05, .002), (.102, .024), (.073, -.032), (.022, -.056),
                  (-.022, -.056), (-.073, -.032)], INK),
        ('fill', [(-.081, .005), (-.045, -.009), (0, -.007), (.045, -.009), (.083, .009), (.058, -.029),
                  (.020, -.044), (-.020, -.044), (-.058, -.029)], '#ffffff'),
        ('line', [(-.074, -.017), (0, -.025), (.074, -.014)], .005, '#b98a80')], offset=.0050))

    m.add(horn_part('horn.L', HORN, HORN_R, Skin(TAN, top_light(.25, col='#ffe7c0'),
                                                 u_bands(RED, [(-.1, .21), (.82, 1.1)]),
                                                 u_lines(INK, (.21, .32, .43, .54, .68, .82))),
                    segs=9, samples=27), both=True)
    flame_tail(m)
    # 走跑时胳膊撑开一点，拳套不蹭大腿；拳头打在胸口的高度，不往角里抬
    lean(m, {k_: [('arm.L', (0, 1, 0), -7), ('arm.R', (0, 1, 0), 7)] for k_ in ('walk', 'run')})
    calm(m, {'happy': {'arm.L': .45, 'arm.R': .45}, 'cast': {'arm.L': .5, 'arm.R': .5}})
    low_punch(m, up=.62)
    lift_tail(m, {'hit': 14})
    return tex_dense(m, {'horn*': .8, 'glove*': .75, 'leg*': .8, 'arm*': .6, 'tail*': .7, 'scarf': 1.3})
