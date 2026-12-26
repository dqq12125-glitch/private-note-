# 帆鳐：浮着的青蓝色小海兽，圆脑袋、浅色的脸和肚皮，头顶一面带青条纹的白帆鳍，脸两边两片腮鳍，
# 两扇带条纹的大白翼鳍（会张开滑翔），两只小脚鳍，长尾巴往旁边一卷，尾梢分两叉
from kit import *
from mons._fly31 import *

AQUA, MID, DEEP, INK = '#63cfe2', '#4aa9cd', '#3a93b4', '#1c5870'
LIGHT, SHADE, WHITE, FOLD = '#e3f8fc', '#a9d6e4', '#f6fcfe', '#a9cbdc'
TAIL = [(0, .04, .225), (.004, .130, .160), (.045, .210, .092), (.160, .252, .055), (.285, .252, .044), (.392, .240, .055), (.478, .225, .094), (.530, .212, .152)]


def pic(sx, h):
    """原画上量的一点（横 sx、高 h，都按身高算）→ 近处那扇翼鳍自己的（往外多远，往上多高）"""
    return ((sx - .465) * 1.045 - .134) / .975 * 1.09, h * 1.04 - .338


def wings(m):
    # 一扇翼鳍：点是从原画近处那扇上一个个量下来的（pic），上缘一条顺的弧线收到尖尖的上角，外缘往里收到圆圆的下角；
    # 白底，三道细墨线从根上散开，每道线下面一窄条青，越往外越宽；最下面一条深一点的蓝
    ps, th = math.radians(12), math.radians(27)
    ct, st = math.cos(th), math.sin(th)
    T = lambda o, z: (st * o - ct * z, ct * o + st * z)
    L = lambda sx, h, *c: T(*pic(sx, h)) + c
    Q = lambda pts: [L(*q) for q in pts]
    out = Q([(.555, .392), (.64, .433), (.73, .475), (.82, .533), (.895, .600), (.930, .640, 1), (.946, .55), (.938, .46), (.912, .375), (.870, .295),
             (.835, .252), (.785, .226), (.715, .236), (.650, .272), (.595, .312), (.555, .325)])
    w = Puff(out, at=(.150, -.005, .345), dir=(ct * math.cos(ps), ct * math.sin(ps), st), face=(math.sin(ps), -math.cos(ps), 0), thick=.040, rim=.012,
             cup=.018)
    a1 = [(.57, .372), (.64, .410), (.72, .455), (.84, .548), (.925, .632)]
    a2 = [(.57, .345), (.61, .357), (.71, .402), (.82, .482), (.895, .560), (.945, .612)]
    b2 = [(.57, .343), (.61, .350), (.71, .376), (.82, .436), (.895, .496), (.96, .556)]
    a3 = [(.57, .337), (.62, .332), (.71, .325), (.80, .331), (.87, .354), (.93, .395)]
    b3 = [(.57, .335), (.62, .326), (.71, .306), (.80, .306), (.87, .322), (.93, .352)]
    a4 = [(.57, .326), (.61, .312), (.66, .284), (.74, .259), (.80, .254), (.86, .260)]
    part = plate(w, 'wing.L', Skin(WHITE, w.fill('#c9deea', Q([(.55, .40), (.66, .42), (.672, .38), (.655, .34), (.675, .29), (.655, .25), (.55, .30)])),
                                   w.fill(AQUA, Q([(.53, .42), (.64, .46), (.82, .58), (.935, .66)] + a1[::-1])),
                                   w.fill(AQUA, Q(a2 + b2[::-1])), w.fill(AQUA, Q(a3 + b3[::-1])),
                                   w.fill(MID, Q(a4 + [(.86, .20), (.70, .18), (.53, .28)])),
                                   *[w.line(DEEP, Q(q), .0060) for q in (a1, a2, a3, a4)],
                                   w.edge(DEEP, .009), shade=.06), 'wing.L', tol=.0010, gap=.060, grid=.085)
    _, y, _ = w.local(part.v)
    f = smoothstep(.12, .28, y).astype(np.float32)
    part.w = {'wing.L': 1 - f, 'wing.tipL': f}
    mid, tip = T(.15, .02), T(.345, .14)
    m.bone('wing.L', 'body', w.at(0, 0), w.at(*mid), both=True)
    m.bone('wing.tipL', 'wing.L', w.at(*mid), w.at(*tip))
    m.bone('wing.tipR', 'wing.R', mirror(w.at(*mid)), mirror(w.at(*tip)))
    pair(m, part)
    return Wing(w.at(0, 0), w.at(*tip), np.asarray(w.at(.1, .17)) - w.at(-.1, .17))


def build():
    m = Mon('sailray', gait='float', hover=.06, habit='look', energy=.95, ear_soft=.8, tail_wag=1.0, wing_speed=.85,
            attack_style='lunge', idle_sec=2.4, tex_size=512)
    m.bone('body', None, (0, .01, .18), (0, 0, .48))
    m.bone('head', 'body', (0, 0, .50), (0, -.01, .83))
    m.bone('leg.L', 'body', (.090, -.01, .18), (.098, -.05, .02), both=True)
    m.bone('ear.L', 'head', (.215, -.035, .645), (.33, .0, .715), both=True)
    m.bone('tail1', 'body', (0, .09, .19), TAIL[3])
    m.bone('tail2', 'tail1', TAIL[3], TAIL[6])

    c = Clay(k=.055)
    c.bean([(.092, 0, 0), (.125, .108, .104, .03), (.21, .172, .154, .015), (.32, .210, .180, -.008), (.42, .196, .168, 0),
            (.52, .172, .152, 0), (.60, 0, 0)], bones=['body', 'head'], name='torso')
    c.ell((0, -.02, .654), (.262, .222, .204), bone='head', k=.045, name='head')
    c.ell((0, -.112, .572), (.196, .124, .094), bone='head', k=.045, name='muzzle')
    head = [c.prim_id('head'), c.prim_id('muzzle')]
    front = [c.prim_id('torso')] + head
    MASK = [(0, .150), (.070, .165), (.130, .25), (.142, .35), (.118, .432), (.130, .478, 1), (.195, .508), (.240, .572),
            (.218, .628), (.205, .700), (.160, .738), (.095, .733), (.046, .682), (0, .632, 1)]
    skin = Skin(AQUA,
                patch(LIGHT, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.02, prim=front, back_cut=.2),
                strokes(SHADE, [[(-.14, -.165, .488), (-.08, -.185, .450), (0, -.19, .437), (.08, -.185, .450), (.14, -.165, .488)]],
                        w=.016, depth=.09, both=False),
                # 背上：一道深色脊线和两排往外斜的浅纹
                strokes(DEEP, [[(0, .16, .60), (0, .15, .50), (0, .165, .34), (0, .14, .20)]], w=.022, depth=.11, both=False),
                strokes('#a5e6f1', [[(.04, .165, z + .03), (.095, .145, z), (.14, .10, z - .025)] for z in (.43, .34, .25)],
                        w=.011, depth=.09),
                spots('#c4f1f9', [(-.130, -.150, .782, .026), (-.108, -.155, .803, .018)], both=False),      # 头顶前面一点高光，照原画只在一边
                shade=.2)
    body = m.add(c.build('body', skin, tris=1180, face=False))

    face(m, body, style='bead', at=(0, -.23, .660), size=(.084, .108), gap=.117, iris='#2f93ab', pupil='#0e3b4d', rim=INK,
         mouth=None, cheek=None, skin_col=LIGHT, lid_col=LIGHT)
    m.add(face_draw(body, (0, -.25, .570), [
        ('fill', [(-.060, .016), (-.029, .007), (0, .005), (.029, .007), (.060, .016), (.038, -.032), (0, -.049),
                  (-.038, -.032)], '#7a2b3c'),
        ('oval', (0, -.030, .030, .014), '#f2868f'),
        ('line', [(-.071, .023), (-.060, .016), (-.029, .006), (0, .004), (.029, .006), (.060, .016), (.071, .023)], .0068, INK)]))

    # 头顶帆鳍：立在正中间，前后长长的一片，往后弯；白的，中间两道浅褶，只有后边一条青
    sail = Puff([(-.180, -.055), (-.166, .035), (-.122, .126), (-.050, .203), (.036, .247), (.090, .250), (.096, .222), (.074, .164), (.084, .104),
                 (.134, .038), (.190, -.075)], at=(0, -.035, .815), dir=(0, .02, 1), face=(1, 0, 0), thick=.104, rim=.017, puff_w=.062)
    assert sail.at(.1, .1)[1] > sail.at(-.1, .1)[1]                       # x 正方向朝后
    sp = m.add(plate(sail, 'sail', Skin(WHITE, sail.fill('#c3dae7', [(-.02, -.06), (.000, .040), (.040, .075), (.072, .028), (.100, .060), (.17, -.06)]),
                                   sail.fill('#d3e8f1', [(-.120, -.06), (-.106, .040), (-.060, .110), (-.052, .050), (-.055, -.06)]),
                                   sail.fill(AQUA, [(.166, -.08), (.122, .036), (.070, .102), (.062, .166), (.084, .226), (.13, .27), (.16, .1), (.24, -.08)]),
                                   sail.line(FOLD, [(-.118, -.03), (-.104, .052), (-.056, .136), (.022, .214)], .0085),
                                   sail.line(FOLD, [(-.004, -.03), (.006, .046), (.044, .112)], .0080), shade=.06),
                'head', tol=.0014, gap=.06, grid=.10, ball=True, every=2))

    up = smoothstep(.84, 1.06, sp.v[:, 2])
    # 前头是一道薄刃，越往后越厚：正面斜着看也看得见两侧带褶的帆面，是帆不是角
    sp.v[:, 0] *= (.40 + 1.15 * smoothstep(-.215, .02, sp.v[:, 1])) * (1.05 - .45 * up) + .55 * (1 - up) * smoothstep(-.02, .13, sp.v[:, 1])

    # 腮鳍：竖着长，三个尖，中间是圆圆凹进去的弧；里面白、外圈青
    ps = math.radians(16)
    E = lambda o, z: (-z * 1.10, o * 1.12)
    ear = Puff([E(-.03, .055), E(.020, .105), E(.080, .148), E(.155, .172) + (1,), E(.128, .105), E(.128, .055), E(.150, .010) + (1,), E(.108, -.018), E(.092, -.062),
                E(.100, -.120) + (1,), E(.050, -.098), E(-.03, -.070)], at=(.214, -.040, .648), dir=(math.cos(ps), math.sin(ps), 0),
               face=(math.sin(ps), -math.cos(ps), 0), thick=.040, rim=.012)
    pair(m, plate(ear, 'ear.L', Skin(WHITE, ear.edge(AQUA, .020), ear.fill(AQUA, [E(-.04, .07), E(.02, .115), E(.08, .155), E(.155, .180), E(.09, .125), E(.04, .070), E(.015, .0),
                                                                                E(.012, -.07), E(-.04, -.08)]),
                                     ear.line(DEEP, [E(.0, .02), E(.06, .020), E(.142, .011)], .0065), ear.line(DEEP, [E(.0, -.02), (E(.045, -.045)), E(.096, -.112)], .0065),
                                     ear.line(DEEP, [E(.0, .05), E(.055, .095), E(.145, .163)], .0065), ear.edge(DEEP, .007), shade=.06),
                  'ear.L', tol=.0013, gap=.06, grid=.10))

    # 小脚鳍：上面鼓、往下收成一片圆尖的小桨
    c2 = Clay(k=.03)
    c2.ell((.090, -.012, .150), (.071, .076, .073), bone='leg.L', name='thigh')
    c2.tube([(.094, -.022, .105), (.096, -.040, .068), (.098, -.058, .043)], r=[.048, .042, .036], bone='leg.L', name='flip')
    foot = c2.build('foot.L', Skin(AQUA, gradient(MID, axis=(0, 0, -1), lo=-.095, hi=-.050, alpha=.85), spots('#b4ecf6', [(.090, -.077, .170, .015), (.090, -.079, .153, .014)],
                                                                                                          both=False)), tris=180, face=False, sym=False)
    foot.bone, foot.w = 'leg.L', None
    pair(m, melt(foot, body, .04, .4))

    # 尾巴：从头到尾上面青、底下白，根上几节先跟身子一个颜色再慢慢露出白
    tp = tube('tail', TAIL, [.080, .088, .072, .055, .046, .040, .034, .022],
              Skin(AQUA, around(WHITE, 62, 180, soft=5, u0=.26, u1=2, us=.07), around('#b9d3e2', 138, 180, soft=9, u0=.26, u1=2, us=.07), shade=.1), 'tail1',
              segs=10, samples=18, cap=.5)
    V = np.asarray(tp.v)
    f = smoothstep(.09, .19, V[:, 0]).astype(np.float32)
    tp.w = {'tail1': 1 - f, 'tail2': f}
    m.add(tp)
    F = lambda sx, h, *c: ((((sx - .465) * 1.04 - .092) / .906 - .490), h * 1.04 - .110 - .012) + c              # 也是从原画上量的
    fl = Puff([F(.905, .100), F(.905, .132), F(.930, .185), F(.965, .248), F(1.008, .305), F(1.054, .343), F(1.074, .338), F(1.068, .308), F(1.040, .250),
               F(1.018, .206), F(1.000, .182, 1), F(1.035, .175), F(1.075, .160), F(1.088, .145), F(1.070, .124), F(1.018, .100), F(.96, .088)],
              at=(.524, .212, .130), dir=(.0, -.03, 1), face=(.05, -1, 0), thick=.040, rim=.012)
    m.add(plate(fl, 'fluke', Skin(AQUA, fl.fill(MID, [F(.97, .07), F(.975, .16), F(1.005, .22), F(1.03, .28), F(1.055, .345), F(1.12, .33), F(1.12, .08)], alpha=.75),
                                  fl.fill(WHITE, [F(.88, .06), F(.90, .128), F(.945, .150), F(.976, .180, 1), F(.972, .148), F(.945, .105)]),
                                  fl.line('#a8e8f3', [F(.925, .160), F(.952, .215), F(.998, .280), F(1.045, .322)], .010), shade=.1), 'tail2', tol=.0014, gap=.07, grid=.12))

    W = wings(m)
    tex_dense(m, {'wing*': .9, 'tail': .6, 'foot*': .6, 'sail': .8, 'ear*': .9, 'fluke': .6})

    def extra(P, t, th, up):
        # 趴平滑翔：往旁边卷的尾巴顺到身后（不碰翼鳍），像小船舵一样左右摆
        P('tail1', R(X, -34 + 5 * math.sin(t - 1)), R(Z, 44 + 4 * math.sin(t - .6)))
        P('tail2', R(Z, 26 + 12 * math.sin(t - 1.4)))
        for s, k in ((1, 'L'), (-1, 'R')):
            P('ear.' + k, sweep(s, 16 + 5 * math.sin(t - 1.2)))
            P('leg.' + k, R(X, 25 + 4 * math.sin(t - .8)), loc=(0, 0, 0))      # 腿是身子的下一级，身子放平时已经带着转了，这里只往后再伸一点

    kw = dict(m=m, centre=(0, 0, .42), pitch=52, hover=.16, scale=1.18, legs=25, head=.95, tail=-34, tailwave=8, back=8,
              wing_loc=(.01, .02, 0), extra=extra)

    def swim(P, u):
        t = 2 * math.pi * u
        air(W, flap=False, **dict(kw, pitch=68, hover=.12, tail=-52))(P, u)
        for s, k in ((1, 'L'), (-1, 'R')):
            P('wing.' + k, W.aim(s, (1, .25, 0), (0, 1, 0)), sweep(s, 14), raise_(s, 6 + 20 * math.sin(t)), R(X, -68), scale=1.1)
            P('wing.tip' + k, W.bend(s, 26 * math.sin(t - 1.1)))
            P('leg.' + k, R(X, 20 + 12 * math.sin(t * 2 + (0 if s > 0 else math.pi))), loc=(0, 0, 0))
        P('tail1', R(X, -52), R(Z, 46 + 14 * math.sin(t)))
        P('tail2', R(Z, 28 + 20 * math.sin(t - 1.2)))

    def fix(cw):
        if cw.name == 'cast':
            wings_up(cw, up=24, tip=12, fwd=-16)                         # 放招时翼鳍往上往后张，从腮鳍后面过，不和腮鳍、尾梢穿在一起
        # 出招、走、跑的时候尾巴往身后让一点，翼鳍压下来碰不到尾梢
        back = {'attack': 18, 'walk': 11, 'run': 11}.get(cw.name)
        for f in range(1, cw.span + 2) if back else ():
            u = (f - 1) / cw.span
            add_turn(cw, 'tail1', f, (0, 0, 1), back * (1. if cw.name != 'attack' else max(0., min(1., u * 4, (1 - u) * 4))))
        if cw.name == 'hit':                                             # 挨打往后仰的时候尾巴往上抬，不拍进地里
            for f in range(1, cw.span + 2):
                cw.set(f, 'tail1', rot=[R(X, 12 * max(math.sin(math.pi * (f - 1) / cw.span), 0) ** .6)])

    return clips(m, {'fly': (30, True, air(W, amp=30, tip=28, base=8, **kw)),
                     'glide': (45, True, air(W, flap=False, **kw)),
                     'swim': (30, True, swim)}, fix=fix, tol=(.02, .045))
