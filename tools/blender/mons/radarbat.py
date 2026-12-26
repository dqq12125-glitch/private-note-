# 雷达蝠：靛蓝色的小狗蝙蝠，四脚站着，浅色的脸和胸毛，头顶两根带圆球的天线，背上一对张开的大蝠翼，
# 尾巴打一个圈翘起来，尾梢是个两孔插头
from kit import *
from kit.bird import add_lr
from mons._fly31 import *

BLUE, DEEP, WING, BONE, INK = '#6b79ca', '#4d57a6', '#6370c2', '#343c7a', '#222a58'
LIGHT, SHADE, PLUG = '#e0e7fa', '#aac4e2', '#777b9e'

# 尾巴：屁股往后翘起，朝斜前方打一个敞开的圈，再从圈的外侧绕上去接插头。圈的平面正对原画那个角度
RING_C, RING_A, RING_N = np.array((-.235, .375, .555)), np.array((.77, -.64, 0.)), np.array((.64, .77, 0.))


def ring(x, z, s=0.):
    """圈平面里的一点：x 往画面右边、z 往上、s 离镜头远一点"""
    return tuple(RING_C + RING_A * x + np.array((0, 0, z)) + RING_N * s)


def _loop():
    P = [(0, .25, .35), (-.055, .345, .385), (-.115, .40, .425)]
    R0 = .092
    for k, a in enumerate((-95, -140, -190, -240, -290, -340, -390, -432)):
        t = math.radians(a)
        P.append(ring(R0 * math.cos(t), R0 * math.sin(t), .034 - .010 * k))
    return P + [ring(-.055, -.112, -.040), ring(-.150, -.055, -.036), ring(-.186, .045, -.030), ring(-.168, .135, -.026), ring(-.128, .185, -.030)]


TAIL = _loop()


def wings(m):
    # 半收的蝠翼：手腕举高、顶上一根尖尖的拇指爪，手指往下张，翼膜下缘两弯。写成（往外多远，多高）
    P = lambda o, z, *c: (.43 - z, o, *c)
    wrist, tip, low = (.190, .620), (.425, .195), (.185, .262)
    out = [P(-.02, .485), P(.060, .515), P(.125, .575), P(.160, .655), P(.186, .742, 1), P(.216, .668), P(.280, .620), P(.355, .545), P(.408, .435),
           P(.430, .310), P(*tip, 1), P(.395, .262), P(.345, .310), P(.285, .322), P(.225, .300), P(*low, 1), P(.150, .325), P(.095, .352), P(-.02, .350)]
    w = Puff(out, at=(.118, -.100, .43), dir=(1, .30, 0), face=(.30, -1, 0), thick=.040, rim=.012, cup=.022, bend=5)
    assert w.at(.1, .1)[2] < w.at(-.1, .1)[2]                            # 剪影的 x 正方向朝下
    arm = [P(-.01, .455), P(.085, .515), P(*wrist)]
    f0 = [P(*wrist), P(.300, .570), P(.392, .400), P(.418, .205)]
    f1 = [P(*wrist), P(.265, .500), P(.315, .400), P(.322, .325)]
    f2 = [P(*wrist), P(.198, .500), P(.200, .380), P(*low)]
    f3 = [P(*wrist), P(.135, .510), P(.085, .425), P(.060, .360)]
    HI, LO = '#8f9ce2', '#5863b4'
    layers = [w.fill(LO, [P(.195, .60), P(.262, .50), P(.314, .40), P(.320, .33), P(.285, .318), P(.225, .298), P(.188, .27, 1), P(.202, .40)], alpha=.75),
              w.fill(LO, [P(.18, .60), P(.13, .50), P(.08, .42), P(.06, .36), P(.0, .345), P(.0, .43)], alpha=.75),
              w.edge(BONE, .014),
              w.line(BONE, arm, .023, taper=False), w.line(BONE, [P(*wrist), P(.180, .67), P(.186, .735)], .020, taper=False),
              w.line(BONE, f0, .011, taper=False), w.line(BONE, f1, .009, taper=False), w.line(BONE, f2, .010, taper=False),
              w.line(BONE, f3, .008, taper=False),
              w.line(HI, [P(.02, .470), P(.090, .522), P(.168, .612)], .0065),
              w.line(HI, [P(.250, .612), P(.345, .515), P(.398, .390)], .0055)]
    part = plate(w, 'wing.L', Skin(WING, *layers, shade=.08), bone='wing.L', tol=.0011, gap=.055, grid=.07)
    _, o, _ = w.local(part.v)
    f = smoothstep(.13, .29, o).astype(np.float32)
    part.w = {'wing.L': 1 - f, 'wing.tipL': f}
    el = P(.20, .44)
    m.bone('wing.L', 'body', w.at(0, 0), w.at(*el), both=True)
    m.bone('wing.tipL', 'wing.L', w.at(*el), w.at(*P(.42, .40)))
    m.bone('wing.tipR', 'wing.R', mirror(w.at(*el)), mirror(w.at(*P(.42, .40))))
    pair(m, part)
    return Wing(w.at(0, 0), w.at(*P(.42, .47)), np.asarray(w.at(*P(.2, .30))) - w.at(*P(.2, .60)))


def build():
    m = Mon('radarbat', gait='quad', habit='look', energy=1.08, tail_wag=.7, attack_style='lunge', wing_speed=1.1, tex_size=448)
    quad_rig(m, hip=(0, .2, .33), chest=(0, -.12, .39), top=(0, -.23, .87),
             legs=(.125, -.14, .20, .28), tail=[TAIL[0], TAIL[2], TAIL[-1]])

    c = Clay(k=.045)
    c.tube([(0, .20, .33), (0, .04, .345), (0, -.11, .37)], r=[.145, .14, .168], bones=['body', 'spine2'], name='trunk')
    c.ell((0, -.145, .40), (.172, .14, .158), bone='spine2', name='chest')
    c.ell((0, -.225, .665), (.238, .19, .187), bone='head', k=.05, name='head')
    c.ell((0, -.360, .590), (.165, .128, .096), bone='head', k=.05, name='muzzle')
    c.ell((.125, -.29, .610), (.10, .080, .076), bone='head', both=True, k=.04, name='cheek.L')
    PR = (.072, .088, .05)
    pf = leg(c, (.12, -.15, .31), (.128, -.19, 0), r=(.077, .054), paw=PR, bone='leg.fl', name='leg.fl')
    c.ell((.128, .19, .265), (.088, .125, .125), bone='leg.bl', k=.028, both=True, name='hip.L')
    pb = leg(c, (.12, .19, .27), (.128, .20, 0), knee=(.13, .235, .12), r=(.082, .05), paw=PR, bone='leg.bl', name='leg.bl')
    head = [c.prim_id(n) for n in ('head', 'muzzle', 'cheek.L', 'cheek.R')]
    chest = [c.prim_id(n) for n in ('chest', 'trunk')]
    paws = [c.prim_id('paw.' + n) for n in ('fl', 'fr', 'bl', 'br')]
    face_mask = [(0, .522), (.09, .53), (.185, .57), (.19, .635), (.172, .70), (.135, .752), (.082, .752), (.038, .715),
                 (0, .66, 1)]
    bib = [(0, .235, 1), (.030, .275), (.052, .292, 1), (.075, .262), (.098, .345, 1), (.132, .33), (.138, .43), (.14, .52), (0, .545)]
    skin = Skin(BLUE,
                gradient(DEEP, axis=(0, 0, -1), lo=-.22, hi=-.08, alpha=.5),
                patch(LIGHT, shape='front', c=(0, 0, 0), poly=smooth_poly(face_mask, sym=True), depth=.02, prim=head),
                patch(SHADE, c=(0, -.06, .235), r=(.135, .26, .085), prim=chest),
                patch(LIGHT, shape='front', c=(0, 0, 0), poly=smooth_poly(bib, sym=True), depth=.02, prim=chest, back_cut=.2),
                
                prim_color(paws, '#5a66b6'),
                strokes(INK, paw_toes(pf, PR) + paw_toes(pb, PR), w=.0055, prim=paws),
                # 背上：两胯上的两圈“雷达波”
                strokes(DEEP, [[(.215, .14, .33), (.213, .19, .37), (.205, .25, .34)]], w=.012, depth=.08),
                strokes(DEEP, [[(.218, .115, .35), (.214, .185, .405), (.20, .28, .36)]], w=.010, depth=.08),
                shade=.06)
    body = m.add(c.build('body', skin, tris=1300, face=False))

    face(m, body, style='bead', at=(0, -.40, .675), size=(.064, .092), gap=.102, iris='#4a56a0', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=LIGHT, lid_col=LIGHT)
    m.add(face_draw(body, (0, -.48, .580), [
        ('oval', (0, .036, .042, .026), '#40478a'),
        ('oval', (-.010, .046, .016, .007), '#9aa4e0'),
        ('line', [(-.092, .002), (-.070, -.026), (-.032, -.030), (0, -.004), (.032, -.030), (.070, -.026), (.092, .002)], .0078, INK),
        ('fill', [(-.060, -.031), (-.028, -.032), (-.045, -.068)], '#ffffff'),
        ('line', [(-.028, -.032), (-.045, -.068), (-.060, -.031)], .0042, INK, .0)]))

    # 耳朵：大尖耳往两边张开，里面深一点
    ear = Puff([(-.088, -.03), (-.094, .05), (-.068, .135), (-.014, .212), (.014, .232, 1), (.050, .175), (.080, .095), (.090, .02), (.084, -.03)],
               at=(.158, -.19, .772), dir=(.66, .08, 1), face=(.26, -1, .05), thick=.062, rim=.015, cup=.03)
    e = plate(ear, 'ear.L', Skin(BLUE, ear.fill(DEEP, [(-.052, .01), (-.050, .08), (-.018, .160), (.010, .198, 1), (.040, .13), (.052, .06), (.048, .0)],
                                                sides='front'),
                                 ear.fill(BONE, [(-.052, .01), (-.050, .08), (-.018, .160), (.010, .198, 1), (.000, .12), (-.014, .05)], sides='front', alpha=.35),
                                 shade=.1), bone='head', tol=.0011, gap=.05, grid=.085, same=False)
    pair(m, e)
    # 天线：细杆往外斜，顶上一颗圆球
    a = tube('stalk.L', [(.046, -.215, .82), (.062, -.218, .905), (.092, -.218, .975)], [.019, .014, .013], Skin(DEEP), 'head', segs=6, samples=4, cap=0)
    pair(m, a, dense=.4)
    B, nr = np.array((.098, -.218, .992)), .037
    V, F, uv = [], [], []
    for i in range(1, 6):
        for j in range(9):
            t, q = math.pi * i / 6, 2 * math.pi * j / 9
            V.append(B + nr * np.array((math.sin(t) * math.cos(q), math.sin(t) * math.sin(q), math.cos(t))))
    V += [B + (0, 0, nr), B - (0, 0, nr)]
    for i in range(4):
        for j in range(9):
            k = (j + 1) % 9
            F.append([i * 9 + j, i * 9 + 9 + j, i * 9 + 9 + k, i * 9 + k])
    for j in range(9):
        F += [[j, (j + 1) % 9, 45], [36 + (j + 1) % 9, 36 + j, 46]]
    pair(m, Part('ball.L', np.array(V), F, Skin('#5661b0', spots('#98a4e6', [tuple(B + (-.012, -.032, .014)) + (.013,)], both=False), shade=.2),
                 bone='head', n=unit(np.array(V) - B)), dense=.6)
    # 头顶三绺软毛，都往同一边倒
    for i, (pts, r) in enumerate([([(-.045, -.265, .815), (-.035, -.285, .862), (.004, -.295, .884)], [.036, .026, .003]),
                                  ([(.002, -.265, .82), (.014, -.285, .880), (.062, -.292, .912)], [.042, .030, .003]),
                                  ([(.045, -.262, .81), (.066, -.280, .856), (.108, -.285, .872)], [.034, .024, .003])]):
        m.add(tube(f'tuft{i}', pts, r, Skin(BLUE, around('#8391dc', 0, 45, soft=20, u0=.25, u1=.85, us=.12)), 'head', segs=6, samples=5, cap=.3))

    # 尾巴：打圈
    tail = tube('tail', TAIL, [.056, .046, .037] + [.031] * 9 + [.030, .030, .029, .029], Skin(BLUE, around('#8a96de', 0, 40, soft=16, u0=.2), around(DEEP, 128, 180, soft=14)),
                'tail1', segs=7, samples=33, cap=0)
    f2 = smoothstep(.10, .24, tail.uv[:, 0]).astype(np.float32)
    tail.w = {'tail1': 1 - f2, 'tail2': f2}
    m.add(tail)
    # 插头：领口 + 圆筒，两孔的端面斜着朝前上方
    P0 = np.array(ring(-.140, .172, -.028))
    d = unit(RING_A * .58 + np.array((0, 0, .62)) - RING_N * .50)
    u1 = unit(np.cross(d, RING_N)); u2 = np.cross(d, u1)
    K, rows = 12, [(-.006, .036), (.030, .048), (.036, .062), (.066, .064), (.074, .077), (.080, .080), (.142, .080), (.151, .076), (.155, .066)]
    V, F, FL = [], [], []
    for i, (h, r) in enumerate(rows):
        for j in range(K):
            q = 2 * math.pi * j / K
            V.append(P0 + d * h + (u1 * math.cos(q) + u2 * math.sin(q)) * r)
    for i in range(len(rows) - 1):
        for j in range(K):
            k = (j + 1) % K
            F.append([i * K + j, i * K + k, i * K + K + k, i * K + K + j])
    F += [list(range((len(rows) - 1) * K, len(rows) * K)), list(range(K))[::-1]]
    V = np.array(V)
    if np.cross(V[F[0][1]] - V[F[0][0]], V[F[0][2]] - V[F[0][0]]) @ (V[F[0]].mean(0) - P0 - d * .01) < 0:
        F = [q[::-1] for q in F]
    C = P0 + d * rows[-1][0]

    def plug_paint(ctx, cur):
        q = ctx.pos - P0; h = q @ d; r = np.linalg.norm(q - h[:, None] * d, axis=1)
        cur = mix(cur, '#5b5f86', (smoothstep(.070, .066, h) * .9)[:, None])                 # 领口深一点
        for z in (.044, .056):
            cur = mix(cur, INK, (smoothstep(.0045, .0025, np.abs(h - z)) * smoothstep(.052, .058, r))[:, None])
        top = smoothstep(rows[-1][0] - .007, rows[-1][0] - .004, h)
        cur = mix(cur, '#a3a7c4', (top * smoothstep(.071, .067, r))[:, None])
        for k in (-1, 1):
            e = np.hypot((q - k * .031 * u1) @ u1, (q @ u2) * .8)
            cur = mix(cur, INK, (top * smoothstep(.0170, .0142, e))[:, None])
        return cur
    m.add(Part('plug', V, F, Skin('#858aad', plug_paint, shade=.15), bone='tail2'))

    W = wings(m)
    def extra(P, t, th, up):                                             # 飞的时候手指往外撑开，翼展更大
        bend = 30 * math.sin(t - 1.0)
        for s, k in ((1, 'L'), (-1, 'R')):
            P('wing.tip' + k, W.bend(s, bend), W.fold(s, -30))
    kw = dict(m=m, centre=(0, -.02, .36), pitch=12, hover=.20, scale=1.42, legs=42, tail=10, head=.9, back=2, tailwave=8, extra=extra)
    tex_dense(m, {'wing*': .8, 'tail': .55, 'ear*': .7, 'plug': .9, 'tuft*': .5})
    return clips(m, {'fly': (20, True, air(W, amp=38, tip=30, base=10, **kw))},
                 fix=lambda cw: wings_up(cw, up=26, tip=18, fwd=18), tol=(.016, .035))
