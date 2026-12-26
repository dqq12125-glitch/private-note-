# 臭臭虫，乳白色的额纹分出两道弯眉，背上两对紫翅
from kit import *
from kit.face import VectorCanvas
from kit.bird import add_lr
from mons._fly43 import *

GREEN, MILK, INK, DEEP = '#a4c866', '#eff8dd', '#364022', '#698840'
WING, RIM, PURPLE = '#d79cd3', '#74326f', '#ac49a6'
MASK = [(0, .45), (.134, .472), (.207, .548), (.186, .607), (.196, .657),
        (.16, .728), (.094, .751), (.05, .733), (.045, .737), (.057, .772),
        (.123, .81), (.115, .858), (0, .905)]
BIG = [(0, -.035), (.063, .044), (.091, .161), (.085, .277), (.052, .342),
       (0, .358), (-.064, .315), (-.089, .206), (-.064, .077)]
SMALL = [(0, -.027), (.061, .037), (.068, .153), (.025, .204), (-.03, .201),
         (-.068, .161), (-.065, .062)]
VEINS = [[(0, -.02), (.007, .126), (.011, .216), (-.015, .345)],
         [(.01, .197), (.062, .234), (.088, .277)],
         [(.008, .114), (-.05, .168), (-.09, .221)],
         [(.006, .155), (.048, .158), (.092, .164)]]


def iris(side, size):
    # 大眼珠偏向鼻尖，外侧留一弯金色
    cv = VectorCanvas(size, size, aa=4)
    edge = cv.sd_ellipse(0, 0, .758, .756)
    cv.fill(edge, '#f7df77')
    cv.push_clip(edge)
    cv.fill(cv.sd_ellipse(-side*.211, .057, .753, .788), INK)
    cv.fill(cv.sd_ellipse(-.21, .263, .195, .185), '#ffffff')
    cv.fill(cv.sd_ellipse(.15, -.31, .091, .095), '#ffed79')
    cv.pop_clip()
    cv.stroke(edge, INK, width=.083)
    return cv.render()


def markings(ctx, cur):
    # 斜向色带围着圆肚延伸，侧腰的短分叉在脊背汇合
    x, y, z = ctx.pos.T
    u = y + .55*(z-.35)
    d = np.minimum(abs(u-.055), abs(u-.15))
    fork = abs(u-.055-1.1*(z-.412))
    d = np.where(z > .412, np.minimum(d, fork), d)
    return mix(cur, PURPLE, smoothstep(.02, .013, d)[:, None])


def build():
    m = Mon('stinkbug', gait='biped', plant=True, habit='ear_flick', ear_soft=.92,
            energy=1.03, wing_speed=1.4, attack_style='wing',
            fx=[fx_buzz(['wing.L', 'wing.R'], hz=5, deg=11, clips=('idle', 'happy', 'walk'))])
    m.bone('body', None, (0, 0, .145), (0, -.035, .496))
    m.bone('head', 'body', (0, -.035, .496), (0, -.069, .883))
    m.bone('leg.L', None, (.136, -.008, .186), (.146, -.023, 0), both=True)
    m.bone('arm.L', 'body', (.144, -.113, .451), (.086, -.237, .309), both=True)
    m.bone('wing.L', 'body', (.122, .148, .451), (.387, .218, .703), both=True)
    horn = [(.089, -.157, .815), (.096, -.199, .905), (.095, -.226, .95), (.079, -.255, .96)]
    m.bone('ear.L', 'head', horn[0], horn[-1], both=True)
    c = Clay(k=.017)
    c.ell((0, .018, .339), (.249, .25, .221), name='belly', bone='body')
    c.ell((0, -.064, .691), (.248, .218, .214), name='head', bone='head')
    c.ell((0, -.131, .586), (.224, .196, .128), k=.062, name='cheeks', bone='head')
    c.ell((.152, -.118, .19), (.058, .085, .091), rot=(0, 17, 0), bone='leg.L',
          both=True, crease=.52, name='hip.L')
    c.tube([(.147, -.078, .148), (.148, -.009, .075), (.145, -.02, .042)],
           r=[.036, .043, .045], bone='leg.L', both=True, name='leg.L')
    c.ell((.151, -.057, .032), (.055, .09, .033), bone='leg.L', both=True, name='foot.L')
    def stripes(ctx, cur):
        return np.where((ctx.prim == c.prim_id('belly'))[:, None], markings(ctx, cur), cur)
    skin = Skin(GREEN, stripes, patch(MILK, c=(0, -.179, .277), r=(.164, .157, .172), prim=c.prim_id('belly')),
                prim_color([c.prim_id('hip.L'), c.prim_id('hip.R')], '#94b354'),
                patch(MILK, shape='front', c=(0, 0, 0), depth=.032, poly=smooth_poly(MASK, sym=True),
                      prim=[c.prim_id('head'), c.prim_id('cheeks')]))
    body = m.add(c.build('body', skin, tris=1900, face=False, voxel=.009))
    m.add(limb(body, [(.143, -.106, .446), (.156, -.174, .373), (.118, -.218, .33), (.089, -.242, .315)],
               r=[.056, .063, .051, .035], skin=Skin(GREEN, strokes(DEEP, [
                   [(.061, -.263, .336), (.084, -.273, .328), (.097, -.277, .341)],
                   [(.068, -.264, .307), (.099, -.274, .311), (.117, -.269, .328)]], w=.007, both=False)),
               tris=169), both=True)
    face(m, body, style='bead', at=(0, -.297, .645), size=(.124, .145), gap=.116,
         pupil=INK, iris='#ffed79', rim=INK, mouth=None, cheek=None, skin_col=MILK)
    eyes_paint(m, painter=iris)
    m.add(face_draw(body, (0, -.325, .567), [
        ('oval', (0, .033, .021, .014), DEEP), ('oval', (-.002, .037, .016, .007), '#92af5f'),
        ('line', [(-.045, -.007), (-.033, -.022), (0, -.029), (.027, -.023), (.042, -.009)], .009, '#41592a'),
        ('line', [(.038, -.004), (.05, -.015)], .009, '#41592a')]))
    e = Puff([(0, -.026), (.072, .026), (.071, .118), (.026, .177), (-.032, .176),
              (-.081, .104), (-.066, .027)], at=(.166, -.052, .744), dir=(.822, .072, 1),
             face=(.56, -1, .06), thick=.077, rim=.014, cup=.18)
    m.add(e.part('ear.L', Skin(GREEN, e.fill(MILK, [(-.047, .023), (.044, .021), (.05, .1),
                  (.013, .154), (-.029, .13), (-.052, .076)], sides='front'),
                 e.line('#b8b38a', [(-.043, .019), (-.046, .083), (-.022, .143), (.004, .153)], .013, sides='front')),
                 bone='head', tris=198), both=True)
    m.add(limb(body, horn, r=[.019, .018, .025, .038], name='horn.L', bone='ear.L', voxel=.005,
               skin=Skin(PURPLE, gradient(RIM, axis=(0, 0, -1), lo=-.978, hi=-.881),
                         spots('#e997d8', [(.08, -.285, .975, .013)], both=False)),
               tris=193, reach=.015), both=True)
    # 上翅分两节、下翅自己一根小骨头（只在飞的时候单独动，静止姿势和原来一样）
    a0, d0 = np.array([.156, .143, .473]), unit((.89, .23, .733))
    m.bone('wing.tipL', 'wing.L', a0 + d0 * .21, a0 + d0 * .43)
    m.bone('wing.tipR', 'wing.R', mirx(a0 + d0 * .21), mirx(a0 + d0 * .43))
    low, low_d = np.array([.15, .148, .441]), unit((.97, .24, -.29))
    m.bone('wing.lowL', 'wing.L', low, low + low_d * .25)
    m.bone('wing.lowR', 'wing.R', mirx(low), mirx(low + low_d * .25))
    for name, outline, base, axis, veins, tris in [
            ('upper.L', BIG, (.156, .143, .473), (.89, .23, .733), VEINS, 286),
            ('lower.L', SMALL, (.15, .148, .441), (.97, .24, -.29),
             [[(0, 0), (.004, .119), (.005, .207)], [(0, .076), (.043, .116), (.068, .135)],
              [(.004, .111), (-.044, .153), (-.065, .155)]], 189)]:
        wing, _ = bug_wing(outline, at=base, dir=axis, face=(.24, -1, .07), col=WING, vein=RIM,
                           edge=PURPLE, edge_w=.016, veins=veins, vein_w=.007, thick=.035, cup=.08,
                           bend=5, size=1.19 if name == 'upper.L' else 1.08, bone='wing.L', name=name, tris=tris)
        if name == 'upper.L':
            f = smoothstep(.13, .29, (np.asarray(wing.v, float) - a0) @ d0).astype(np.float32)
            wing.w = {'wing.L': 1 - f, 'wing.tipL': f}
            add_lr(m, wing)
        else:
            wing.bone, wing.w = 'wing.lowL', None
            q = wing.mirrored(name='lower.R')
            q.bone = 'wing.lowR'
            m.parts += [wing, q]
    # 扇翅发力时让视线留在前方
    def fan(cw):
        if cw.name == 'attack':
            for f in range(1, cw.span+2):
                add_turn(cw, 'head', f, (1, 0, 0), -24*np.sin((f-1)*np.pi/cw.span)**5)
    clip_tweak(m, fan)
    # 虫翅：放平往两边张开，拍得快，下翅慢半拍
    W = Wing(a0, a0 + d0 * .43, (0, 0, -1))
    B, HIP = np.array([0, 0, .145]), np.array([0, 0, .19])
    TAU = 2 * math.pi

    def fly(P, u):
        t = TAU * u
        th = 28
        P('root', loc=(0, .15, .26 + .028 * math.sin(t)))
        P('body', R(X, th), loc=pitched(B, HIP, th) - B)
        P('head', R(X, -th * .8 + 2 * math.sin(t - .8)))
        for s, k in ((1, 'L'), (-1, 'R')):
            a = 2 * t                                       # 身子起伏一下，翅膀扇两下
            P('wing.' + k, W.aim(s, (1, .12, .12), (0, .84, -.54)), sweep(s, 7 * math.cos(a)), raise_(s, 6 + 34 * math.sin(a)),
              R(X, -th))
            P('wing.tip' + k, W.bend(s, 22 * math.sin(a - 1.1)))
            P('wing.low' + k, raise_(s, 14 * math.sin(a - 1.6)))
            P('arm.' + k, R(X, th * .5 + 5 * math.sin(t - .6)))
            P('leg.' + k, R(X, 38 + 7 * math.sin(t - 1)))

    return clips(m, {'fly': (20, True, fly)},
                 fix=lambda cw: still(cw, ('wing.tipL', 'wing.tipR', 'wing.lowL', 'wing.lowR')))

