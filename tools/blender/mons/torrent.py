# 激流精：水滴耳变成圆耳，水光沿两层翼瓣流向鱼尾
from kit import *
from kit.bird import add_lr
from mons._fly43 import *

JADE, ICE, INK = '#39a9a1', '#b7e7de', '#164e56'
SEA, SKY, FOAM = '#247f86', '#8cdaef', '#d6faff'
MASK = [(0, .15), (.117, .174), (.203, .274), (.191, .436), (.162, .576),
        (.191, .654), (.196, .722), (.185, .782), (.139, .885), (.074, .898), (0, .851)]
TAIL = [(0, .157, .252), (.095, .341, .207), (.249, .442, .212), (.368, .491, .276), (.43, .483, .359)]


def fins(m, body):
    wing = Puff([(-.066, -.028), (-.119, .127), (-.092, .319), (-.04, .471),
                 (.006, .513), (.051, .48), (.076, .371), (.146, .255), (.147, .154),
                 (.069, .042, 1), (.161, .063), (.205, .032), (.18, -.024), (.056, -.056)],
                at=(.183, .075, .546), dir=(.843, .12, 1), face=(.27, -1, .01),
                thick=.078, rim=.013, cup=.09, bend=6, size=1.14)
    # 两面的水纹都在翼片坐标中画，亮边包住整圈
    skin = Skin(SKY, wing.edge('#5a9bc0', .012), wing.along('#5aafd4', .08, .32, alpha=.09),
                *[wing.line('#509bbc', pts, .005) for pts in [
                    [(-.01, .003), (-.067, .214), (-.047, .328), (-.013, .313), (.002, .196), (-.01, .003)],
                    [(-.009, .011), (.041, .182), (.106, .234), (.122, .19), (.073, .09), (.003, .01)],
                    [(0, .003), (.082, .044), (.153, .062)]]],
                *[wing.line(FOAM, pts, w) for pts, w in [
                    ([(-.014, .468), (.002, .443), (.012, .407)], .013),
                    ([(.025, .39), (.036, .375)], .007),
                    ([(-.085, .28), (-.072, .347), (-.047, .389)], .007),
                    ([(.072, .196), (.101, .205)], .009),
                    ([(.098, .131), (.112, .157)], .006),
                    ([(.132, .028), (.172, .022)], .008)]])
    m.bone('wing.L', 'body', wing.at(0, 0), wing.at(0, .452), both=True)
    # 翅瓣分两节（外节只在飞的时候单独动，静止姿势和原来一样）
    m.bone('wing.tipL', 'wing.L', wing.at(0, .27), wing.at(0, .54))
    m.bone('wing.tipR', 'wing.R', mirx(wing.at(0, .27)), mirx(wing.at(0, .54)))
    p = wing.part('wing.L', skin, bone='wing.L', tris=408)
    _, y, _ = wing.local(p.v)
    f = smoothstep(.17, .37, np.asarray(y))
    p.w = {'wing.L': (1 - f).astype(np.float32), 'wing.tipL': f.astype(np.float32)}
    add_lr(m, p)
    path = Path([(*p, r) for p, r in zip(TAIL, [.13, .122, .099, .074, .044])])
    sk = Skin(JADE, tube_belly(ICE, path, [(0, (0, 0, -1)), (1, (1, .15, -.4))], width=62),
              top_light(.51, col='#89dace', thresh=.89, soft=.06))
    m.add(limb(body, TAIL, r=[.13, .122, .099, .074, .044], skin=sk, name='tail',
               bones=['tail1', 'tail2'], tris=380))
    for j, d in enumerate([(-.366, .14, 1), (.82, .25, .79)]):
        fin = Puff([(-.026, -.02), (-.071, .09), (-.032, .202), (.012, .276, 1),
                    (.055, .184), (.066, .083), (.032, .003)],
                   at=(.416, .48, .328), dir=d, face=(.39, -1, .01),
                   thick=.071, rim=.012, size=1.08 if j == 0 else 1.21)
        m.add(fin.part(f'fluke{j}', Skin(JADE, fin.edge(SEA, .012),
                   fin.line(SEA, [(0, 0), (.016, .106), (-.009, .175), (.01, .262)], .006),
                   fin.along('#65c9b5', .74, .98, alpha=.66)), bone='tail2', tris=175))
    return wing


def moves(m, wing):
    """飞和滑翔：两片水翅放平张开，身子前倾，鱼尾上下摆"""
    W = Wing(wing.at(0, 0), wing.at(0, .45), np.asarray(wing.at(.15, .15)) - wing.at(0, .15))
    B, HIP = np.array([0, 0, .172]), np.array([0, 0, .26])
    TAU = 2 * math.pi

    def air(flap):
        def fn(P, u):
            t = TAU * u
            th = 36 if flap else 44
            P('root', loc=(0, (.5 - .26) * math.sin(math.radians(th)), .24 + (.032 if flap else .012) * math.cos(t)))
            P('body', R(X, th), loc=pitched(B, HIP, th) - B)
            P('head', R(X, -th * .72 + (2.5 * math.sin(t - .8) if flap else 0)))
            P('tail1', R(X, -th * .75 + (13 if flap else 4) * math.sin(t - 1)))
            P('tail2', R(X, (16 if flap else 5) * math.sin(t - 2)))
            up = 8 + 36 * math.sin(t) if flap else 12 + 2 * math.sin(t)
            for s, k in ((1, 'L'), (-1, 'R')):
                P('wing.' + k, W.aim(s, (1, .12, .02), (0, 1, 0)), sweep(s, 4 * math.cos(t) if flap else 0), raise_(s, up),
                  R(X, -th))
                P('wing.tip' + k, W.bend(s, 24 * math.sin(t - .9) if flap else 6 + 2 * math.sin(t - .9)))
                P('arm.' + k, R(X, th * .45 + (5 * math.sin(t - .5) if flap else 0)))
                P('leg.' + k, R(X, 42 + (6 * math.sin(t - .8) if flap else 0)))
        return fn

    return clips(m, {'fly': (26, True, air(True)), 'glide': (40, True, air(False))},
                 fix=lambda cw: still(cw, ('wing.tipL', 'wing.tipR')))


def build():
    m = Mon('torrent', gait='biped', plant=True, arms_wide=True, energy=.94, wing_speed=.58,
            tail_wag=.47, habit='look', attack_style='swipe')
    m.bone('body', None, (0, 0, .172), (0, -.047, .593))
    m.bone('head', 'body', (0, -.047, .593), (0, -.084, .962))
    m.bone('arm.L', 'body', (.18, -.055, .548), (.293, -.152, .366), both=True)
    m.bone('leg.L', None, (.173, 0, .261), (.185, -.042, 0), both=True)
    m.bone('tail1', 'body', TAIL[0], TAIL[2])
    m.bone('tail2', 'tail1', TAIL[2], TAIL[4])
    c = Clay(k=.046)
    c.bean([(.117, 0, 0), (.334, .257, .25), (.376, .255, .253), (.565, .203, .196, -.031),
            (.716, .219, .212, -.073), (.789, .216, .213, -.081), (.968, 0, 0, -.08)],
           bones=['body']*3+['head']*4, name='torso')
    c.ell((0, -.141, .688), (.22, .168, .119), bone='head', name='chin')
    c.ell((0, -.24, .703), (.121, .081, .069), bone='head', name='snout')
    c.ell((.166, -.059, .911), (.083, .068, .088), bone='head', both=True, k=.018, name='ear.L')
    c.ell((.175, .007, .194), (.112, .138, .152), bone='leg.L', both=True, name='thigh.L')
    pr = (.093, .122, .047)
    pc = leg(c, (.176, 0, .17), (.187, -.044, 0), r=(.092, .07), paw=pr, bone='leg.L')
    skin = Skin(JADE, gradient(SEA, axis=(0, 0, -1), lo=-.4, hi=-.042, alpha=.59),
                top_light(.5, col='#84d3c7', thresh=.91, soft=.061),
                patch(ICE, shape='front', c=(0, -.01, 0), poly=smooth_poly(MASK, sym=True),
                      prim=[c.prim_id(n) for n in ('torso', 'chin', 'snout')]),
                spots(SEA, [(.174, -.113, .92, .045)], stretch=(.92, 1, 1.17)),
                strokes(INK, paw_toes(pc, pr), w=.007))
    body = m.add(c.build('body', skin, tris=1810, face=False))
    face(m, body, style='bead', at=(0, -.274, .795), size=(.093, .099), gap=.103,
         iris='#83d6cf', pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=ICE)
    eyes_paint(m, iris='#369b9e', pupil=INK, rim=INK, iris_r=.829, look=(-.217, -.17), light=(-.3, .29))
    m.add(face_draw(body, (0, -.326, .703), [
        ('line', [(-.087, .003), (-.06, -.018), (-.008, -.027), (.058, -.018), (.1, .008)], .009, INK),
        ('line', [(.085, .012), (.098, .01), (.106, .002)], .008, INK),
        ('line', [(-.042, .042), (-.033, .038), (-.026, .029)], .008, INK),
        ('line', [(.026, .029), (.033, .038), (.042, .042)], .008, INK)]))
    pts = [(.18, -.048, .533), (.276, -.096, .461), (.312, -.155, .377), (.306, -.184, .34)]
    sk = Skin(JADE, gradient(SEA, axis=(0, 0, -1), lo=-.435, hi=-.29),
              strokes(INK, [[(x, -.21, .276), (x+.005, -.244, .322), (x, -.242, .341)]
                            for x in (.282, .324)], w=.006, both=False))
    def fingers(hand):
        for i in range(3):
            hand.ell((.306+.037*(i-1), -.199, .296 if i == 1 else .312), (.029, .036, .033),
                     k=.009, bone='arm.L')

    m.add(limb(body, pts, r=[.067, .075, .071, .056], skin=sk, name='arm.L',
               bone='arm.L', more=fingers, tris=305), both=True)
    wing = fins(m, body)
    tex_dense(m, {'tail': .72, 'wing*': .86, 'arm*': .81})
    def dive(cw):
        if cw.name == 'attack':
            for f in range(1, cw.span+2):
                k = np.sin(np.pi*(f-1)/cw.span)**4
                add_turn(cw, 'head', f, (1, 0, 0), -19*k)

    clip_tweak(m, dive)
    return moves(m, wing)
