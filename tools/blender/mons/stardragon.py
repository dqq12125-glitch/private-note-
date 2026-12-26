# 星辰龙：头戴金冠的紫龙。胸前一颗紫金星，肚甲一片压一片，肩膀后面竖着半金半紫的水晶；翅膀是紫骨金膜，肩后到胯前的背是平的，给人坐
from kit import *
from kit.anim import _ClipWriter
from mons._mon35 import own_eyes
from mons._mon32_dragon import Plane, cord, fill2, line2, membrane, pair
from mons._mon32_wing import prune
from mons._ride43 import tidy
from mons._oldc import crown, crystal, floor, lift, like, on_skin, line_sd, poly_sd, scutes, spike

VIOLET, HI, LO, DEEP, INK = '#6d6dc6', '#8f8fe0', '#5a59b0', '#454390', '#231f4e'
LIGHT, LHI, LSH = '#b9bcd8', '#e4e7f6', '#8f92ba'
GOLD, GHI, GLO = '#f5b84c', '#ffe493', '#c47b34'
TAIL = [(0, .250, .345, .100), (-.020, .360, .285, .080), (-.075, .468, .200, .063), (-.150, .545, .158, .053),
        (-.228, .578, .190, .045), (-.262, .588, .265, .035), (-.248, .580, .340, .026), (-.210, .570, .388, .019)]
UNDER = [(0, (0, 0, -1)), (.36, (-.25, .4, -1)), (.60, (-.55, .5, -.8)), (.80, (-1, .4, -.1)), (1, (-1, .3, .3))]
WING_AT, FACE = (.100, -.010, .482), (.17, -.9854, 0)


def wings(m):
    """紫色的胳膊和三根指骨是真的圆棍，中间绷着金膜；腕上一只金爪"""
    pl = Plane(WING_AT, (0, 0, 1), FACE, cup=.05); q = lambda *p: np.asarray(p, float)*(1.10, 1.01)
    root, elbow, wrist = q(-.010, .004), q(.082, .165), q(.078, .405)
    tips = [q(.602, .000), q(.424, .022), q(.302, -.008), q(.030, -.014)]
    rays = [[wrist, q(.235, .398), q(.384, .340), q(.514, .190), tips[0]], [wrist, q(.215, .320), q(.328, .190), tips[1]], [wrist, q(.170, .292), q(.247, .155), tips[2]],
            [elbow, q(.100, .090), tips[3]], [root, q(.004, -.002), q(.016, -.012)]]
    mid, end = pl.at(*wrist), pl.at(*tips[0])
    m.bone('wing.L', 'spine2', pl.at(*root), mid, both=True); m.bone('wing.tipL', 'wing.L', mid, end); m.bone('wing.tipR', 'wing.R', mirror(mid), mirror(end))
    C = [np.asarray(catmull(np.asarray(r), 14)) for r in rays]; lay = []
    for i in range(3):                                            # 每一格：靠上那根骨头底下暗一条，正中一道亮光往下沿散开
        a, b = C[i], C[i + 1]
        lay.append(fill2(pl, '#a3673a', np.vstack([a, (a*.72 + b*.28)[::-1]]), alpha=.85, soft=.020))
        c = a*.46 + b*.54; d = a*.24 + b*.76
        lay.append(fill2(pl, '#fff3b0', np.vstack([c[5:13], d[12:8:-1]]), alpha=.9, soft=.012))
    lay.append(fill2(pl, '#b77a40', [root, elbow, q(.135, .16), q(.10, .06), q(.05, -.02)], alpha=.8, soft=.02))
    for r, w in zip(rays[:3], (.0245, .0165, .0165)): lay.append(line2(pl, INK, r, w, .0075))
    arm = [root, q(.052, .072), elbow, q(.074, .285), wrist] + rays[0][1:]; lay.append(line2(pl, INK, arm, .034, .010))
    fold = [1., .75, .50, .0, 0.]
    part, wt = membrane('wing.L', pl, rays, Skin('#eeb04a', *lay, shade=.04), bone='wing.L', w=fold, ns=4, nt=3, scallop=[.19, .19, .16, .05], bulge=.014)
    part.w = {'wing.L': (1 - wt).astype(np.float32), 'wing.tipL': wt.astype(np.float32)}; part.dense = .62; pair(m, part)

    def bone3(name, pts, r, share, segs, samples):
        p = cord(name, pl.at(*np.array(pts).T, np.full(len(pts), .001)), r, VIOLET, bone='wing.L', segs=segs, samples=samples); x, y, _ = pl.local(p.v)
        t = np.clip(share(x, y), 0, 1).astype(np.float32); p.w = {'wing.L': 1 - t, 'wing.tipL': t}; p.dense = .35; pair(m, p)
    bone3('arm.L', arm, [.032, .029, .026, .024, .027, .021, .017, .012, .003], lambda x, y: smoothstep(.070, .130, x)*(y > .2), 5, 11)
    for i in (1, 2): bone3(f'finger{i}.L', rays[i], [.0145, .0115, .0085, .003], lambda x, y, k=fold[i]: np.full(len(x), k), 4, 4)
    h = spike('hook.L', [pl.at(*p) for p in ((.092, .400), (.075, .440), (.035, .462), (-.018, .458))], [.031, .029, .018, .002], GOLD, 'wing.L', segs=5, samples=4,
              layers=[gradient(GLO, axis=(0, 0, -1), lo=-.93, hi=-.89, alpha=.8)]); h.dense = .4; m.add(h, both=True)


def flight(cw):
    motions(cw)
    if cw.name in ('fly', 'glide'): return
    if cw.name in ('run', 'walk'):
        for b in ('leg.fl', 'leg.fr', 'leg.bl', 'leg.br'):
            for f in range(1, cw.span + 2): cw.set(f, b, scale=1.)
    prune(cw, scl=.20); tidy(cw, tol=(.0060, .0150, .0150))                 # 小到看不出来的通道不写，整条动作共用一串关键帧：省下来的给贴图


def motions(cw):
    X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1); al = np.degrees(np.arctan2(FACE[0], -FACE[1]))
    if cw.name not in ('fly', 'glide'):
        for k, s in (('L', 1), ('R', -1)):
            for f in range(1, cw.span + 2):
                cw.set(f, 'wing.tip' + k, rot=[])
                if cw.name in ('attack', 'happy', 'faint'): continue
                p = 2*np.pi*(f - 1)/cw.span                        # 站着、走着翅膀轻轻一张一合，不扇
                a = {'idle': -1.5*np.sin(p), 'walk': 2.5*np.sin(2*p), 'run': 4*np.sin(2*p)}.get(cw.name, 9*np.sin(np.pi*(f - 1)/cw.span)**2)
                cw.set(f, 'wing.' + k, rot=[(Y, np.radians(-s*a)), (Z, np.radians(-s*a*.6))])
    if cw.name in ('run', 'walk', 'happy', 'hit', 'cast', 'attack'):
        for f in range(1, cw.span + 2):
            cw.set(f, 'body', scale=1.)
            if cw.name in ('hit', 'cast'): cw.set(f, 'spine2', rot=[])
    if cw.name == 'idle':                                          # 原画的头比身子更朝着看画的人、下巴收一点：待机开头往那边看一眼
        for f in range(1, cw.span + 2):
            k = float(smoothstep(4, 13, f)*(1 - smoothstep(34, 46, f)))
            if k > 0:
                add_turn(cw, 'head', f, (0, 0, 1), -12*k); add_turn(cw, 'head', f, (1, 0, 0), 2*k)
                add_turn(cw, 'wing.L', f, (0, 0, 1), -10*k); add_turn(cw, 'wing.L', f, (FACE[0], FACE[1], 0), 4*k)      # 那边的翅膀跟着松一松，往外张开一点
    if cw.name in ('hit', 'walk', 'run', 'attack', 'cast'): lift(cw, 'tail1', [(X, 1)], group=('tail1', 'tail2'), pad=.012, most=36)
    if cw.name == 'faint': floor(cw, range(16, 30))
    if cw.name != 'happy': return
    for name, amp, span in (('fly', 29, 24), ('glide', 1.6, 32)):
        a = _ClipWriter(cw.info, name, span, loop=True)
        for f in range(1, span + 2):
            p = (f - 1)*np.pi*2/span; turn = lambda b, *r: a.set(f, b, rot=[(v, np.radians(g)) for v, g in r])
            a.set(f, 'root', loc=(0, 0, .32 + (.029 if amp > 9 else .010)*np.cos(p)))
            turn('tail1', (X, 10 + (6 if amp > 9 else 3)*np.sin(p))); turn('tail2', (Z, 6*np.sin(p - .8))); turn('head', (X, 9 + 2*np.sin(p - .5)))
            for s, k in ((1, 'L'), (-1, 'R')):
                turn('wing.' + k, (Z, -s*al), (X, 90), (Z, s*30), (Y, -s*(7 + amp*np.sin(p))))
                turn('wing.tip' + k, ((FACE[0]*s, FACE[1], 0), s*(30 + amp*.22*np.cos(p))), ((-FACE[1]*s, FACE[0], 0), s*amp*.53*np.sin(p - .87)))
                turn('leg.f' + k.lower(), (X, 46), (Y, -s*8)); turn('leg.b' + k.lower(), (X, 61), (Y, -s*6))
        prune(a); tidy(a, tol=(.0060, .0120, .0100)); a.commit()


def star(m):
    """胸前的星：底下八个角的金座，上面一颗四角长的紫晶，四道棱真的鼓起来"""
    o = np.array([0, -.392, .375]); up = unit(np.array([0, .10, 1.]))
    f = unit(np.array([0, -1, .10])); x = np.array([1., 0, 0]); at = lambda a, r, d: o + (x*math.sin(a) + up*math.cos(a))*r + f*d
    for name, n, R, r, h, d, cols in (('gold', 8, (.156, .096, .134, .096), .058, .016, 0, (GOLD, GHI, GLO)), ('gem', 4, (.122, .096, .122, .096), .029, .040, .012, ('#a662bd', '#eebfe8', '#66398f'))):
        V = [at(0, 0, h + d)]; F = []
        for i in range(n):
            a = 2*np.pi*i/n; V += [at(a, R[i % len(R)], d*.4), at(a + np.pi/n, r, d + h*.30)]
        V += [at(0, 0, -.07)]; k = 2*n
        for i in range(k): F += [[0, 1 + i, 1 + (i + 1) % k], [k + 1, 1 + (i + 1) % k, 1 + i]]
        lt = unit(np.array([-.55, -.62, .56]))

        def tone(ctx, cur, cols=cols, lt=lt):
            g = np.asarray(ctx.nrm, float) @ lt
            return np.where((g > .84)[:, None], rgb(cols[1]), np.where((g > .50)[:, None], rgb(cols[0]), rgb(cols[2]))).astype(np.float32)
        V = np.array(V); q = V[F[0]]
        if np.cross(q[1] - q[0], q[2] - q[0]) @ f < 0: F = [g[::-1] for g in F]
        p = Part(name, V, F, skin=Skin(cols[0], tone, shade=0), bone='spine2', sharp=8, keep=True, line=.9); p.dense = .8; m.add(p)


def eye(cv, s, k=1.):
    """横着的一条凶眼：上眼皮往鼻子那边压下来，黄眼珠里一道竖瞳孔。单位米；x 正 = 往外眼角（画布自己会翻），只有高光跟着 s 走"""
    f = lambda P: smooth_poly([(p[0]*k, p[1]*k) + tuple(p[2:]) for p in P])
    rim = cv.sd_polygon(f([(-.0290, -.0130, 1), (-.0190, .0010), (.0010, .0110), (.0230, .0185), (.0330, .0195, 1), (.0290, .0020), (.0170, -.0110), (-.0050, -.0165)]))
    ball = cv.sd_polygon(f([(-.0215, -.0110, 1), (-.0120, -.0020), (.0030, .0055), (.0240, .0120, 1), (.0215, .0000), (.0120, -.0080), (-.0040, -.0120)]))
    cv.fill(rim, INK); cv.fill(ball, '#ffcf4a'); cv.push_clip(ball)
    cv.fill(cv.sd_ellipse(.002*k, .009*k, .030*k, .008*k), '#e2852e'); cv.fill(cv.sd_ellipse(.0025*k, -.002*k, .0046*k, .0130*k), INK); cv.fill(cv.sd_ellipse(-.004*s*k, .0025*k, .0030*k, .0034*k), '#ffffff'); cv.pop_clip()


def build():
    m = Mon('stardragon', gait='quad', habit='look', energy=.83, heaviness=1.24, wing_speed=.56, tail_wag=.46, attack_style='lunge', plant=True)
    quad_rig(m, hip=(0, .185, .345), chest=(0, -.215, .430), top=(0, -.335, .870), legs=(.146, -.200, .215, .335))
    t = Path(TAIL); bones = t.chain(m, 'tail', .07, 1., 2, parent='body')
    c = Clay(k=.040)
    c.tube([(0, .215, .350), (0, .050, .368), (0, -.150, .372)], r=[.114, .106, .122], ry=[.114, .098, .121], bones=['body', 'spine2'], name='trunk')
    c.ell((0, -.205, .372), (.138, .165, .168), bone='spine2', name='chest')
    c.tube([(0, -.222, .450), (0, -.234, .560), (0, -.232, .660), (0, -.275, .750)], r=[.108, .078, .070, .074], bones=['spine2', 'spine2', 'head'], name='neck', k=.05)
    # 头：扁一点的脑壳、压得很低的眉骨、往前伸的方嘴、单独一块下巴
    c.ell((0, -.330, .805), (.092, .112, .078), bone='head', name='head', k=.028)
    c.tube([(0, -.375, .778), (0, -.440, .760), (0, -.486, .750)], r=[.070, .064, .066], ry=[.054, .047, .043], bone='head', name='snout', k=.022)
    c.tube([(0, -.320, .720), (0, -.410, .709), (0, -.466, .704)], r=[.079, .069, .063], ry=[.040, .030, .026], bone='head', name='jaw', k=.014)
    c.ell((0, -.474, .704), (.057, .044, .024), bone='head', name='chin', k=.012)
    c.tube([(.088, -.340, .858), (.073, -.400, .846), (.032, -.446, .812)], r=[.022, .025, .013], bone='head', both=True, k=.010, crease=.25, name='brow.L')
    c.ell((.034, -.490, .780), (.022, .026, .015), bone='head', both=True, k=.012, name='nose.L')
    # 肩和胯是两大块鼓出来的肌肉，往下收成细腿
    c.ell((.140, -.188, .362), (.069, .096, .112), bone='leg.fl', k=.010, crease=.5, both=True, name='arm.L')
    c.ell((.134, .200, .305), (.076, .116, .132), rot=(-10, 0, 0), bone='leg.bl', k=.008, crease=.5, both=True, name='hip.L')
    c.tube([(.148, -.205, .280), (.150, -.232, .180), (.150, -.258, .085), (.150, -.268, .045)], r=[.058, .047, .042, .046], bone='leg.fl', both=True, k=.022, name='leg.fl')
    c.tube([(.138, .215, .230), (.140, .305, .165), (.140, .298, .090), (.140, .285, .045)], r=[.070, .047, .040, .043], bone='leg.bl', both=True, k=.022, name='leg.bl')
    for b, y in (('leg.fl', -.295), ('leg.bl', .262)):
        x = .150 if b == 'leg.fl' else .140
        c.ell((x, y, .036), (.054, .066, .037), bone=b, both=True, k=.018, name='paw' + b[-3:])
        for i in (-1, 0, 1): c.ell((x + i*.035, y - .052 + .012*abs(i), .030), (.021, .030, .028), bone=b, both=True, k=.006, crease=.4, name='toe')
    heads = [c.prim_id(k) for k in ('head', 'snout', 'jaw', 'chin', 'brow.L', 'brow.R', 'nose.L', 'nose.R')]; big = [c.prim_id(k) for k in ('arm.L', 'arm.R', 'hip.L', 'hip.R')]
    LIP = [(-.60, .716), (-.520, .716), (-.488, .716), (-.450, .710), (-.410, .720), (-.374, .746), (-.342, .772), (-.302, .776), (-.270, .752), (-.250, .690)]
    LOW = [(-.60, .620), (-.45, .636), (-.36, .656), (-.30, .682), (-.25, .714)]

    def jaw(ctx, cur):
        """嘴线以下全是浅灰：从嘴角翻上去包住腮，再收到脖子；嘴线一笔到底"""
        x, y, z = np.asarray(ctx.pos, float).T; on = np.isin(ctx.prim, heads + [c.prim_id('neck')]) & (y < -.24)
        top = np.interp(y, [p[0] for p in LIP], [p[1] for p in LIP]); ax = np.abs(x); side = smoothstep(.02, .05, ax)
        low = np.interp(y, [p[0] for p in LOW], [p[1] for p in LOW]); d = z - top; k = aa_mask(np.maximum(d, low - z), .0016)*on; on = on*(z > low - .004)
        cur = mix(cur, LIGHT, k[:, None]); cur = mix(cur, LHI, (aa_mask(np.abs(d + .020) - .008, .006)*on*(ax > .03)*.8)[:, None]); cur = mix(cur, LSH, (smoothstep(.692, .672, z)*k*.8)[:, None])
        cur = mix(cur, INK, (aa_mask(np.minimum(np.abs(d), np.abs(z - low) + .0008) - .0030, .0014)*on)[:, None])
        return cur.astype(np.float32)

    def shine(ctx, cur):
        """肩膀和大腿鼓起来的地方一块亮"""
        P = np.asarray(ctx.pos, float); q = P*(1, 1, 1); q[:, 0] = np.abs(q[:, 0]); on = np.isin(ctx.prim, big)
        for o, r in (((.21, -.215, .400), (.05, .055, .050)), ((.205, .165, .355), (.05, .055, .065))):
            cur = mix(cur, HI, (smoothstep(1.15, .35, np.linalg.norm((q - o)/r, axis=1))*on*.75)[:, None])
        return cur.astype(np.float32)
    TR = [c.prim_id(k) for k in ('trunk', 'chest', 'neck')]

    def crease(ctx, cur):
        """肩膀和大腿的上沿勾一道深线：原画里这两大块肌肉是分开勾出来的"""
        P = np.asarray(ctx.pos, float).copy(); P[:, 0] = np.abs(P[:, 0]); on = np.isin(ctx.prim, TR)
        for o, r in (((.140, -.188, .362), (.069, .096, .112)), ((.134, .200, .305), (.076, .116, .132))):
            d = (np.linalg.norm((P - o)/r, axis=1) - 1)*min(r); cur = mix(cur, INK, (smoothstep(.0105, .0065, d)*on*smoothstep(o[2] - .030, o[2] + .040, P[:, 2])*.85)[:, None])
        return cur.astype(np.float32)
    under = gradient(LO, axis=(0, 0, -1), lo=-.20, hi=-.05, alpha=.45)
    toes = [[(x + i*.0175, y - .088, .012), (x + i*.0175, y - .080, .044), (x + i*.016, y - .050, .066)] for x, y in ((.150, -.295), (.140, .262)) for i in (-1, 1)]
    skin = Skin(VIOLET, under, shine, crease, jaw, strokes(DEEP, toes, w=.007, depth=.06, both=True),
                patch(HI, c=(0, -.445, .806), r=(.022, .070, .020)), spots(INK, [(.043, -.510, .782, .0125)], stretch=(1, 1, .75)),
                strokes(DEEP, [[(.020, -.470, .812), (0, -.478, .806), (-.020, -.470, .812)], [(.024, -.440, .828), (0, -.448, .822), (-.024, -.440, .828)]], w=.0045, depth=.05), shade=.12)
    body = m.add(c.build('body', skin, tris=1320, face=(0, -.42, .78, .13), face_w=.55, voxel=.0088))
    scutes(m, body, [((0, -.275, .690), (0, -1, -.30), 64), ((0, -.252, .620), (0, -1, 0), 62), ((0, -.245, .540), (0, -1, .05), 58), ((0, -.215, .450), (0, -1, .05), 56), ((0, -.200, .370), (0, -1, -.25), 52),
                     ((0, -.175, .345), (0, -.7, -1), 48), ((0, -.080, .350), (0, -.12, -1), 46), ((0, .060, .355), (0, 0, -1), 44), ((0, .200, .345), (0, .1, -1), 40)], 9, (LIGHT, LHI, LSH, DEEP), vee=.045, step=.010, low=.0075).line = .55
    face(m, body, style='bead', at=(0, -.40, .806), size=(.0605, .0385), gap=.0735, iris=GOLD, pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=VIOLET)
    own_eyes(m, body, (0, -.40, .804), .074, (.094, .060), lambda cv, s: eye(cv, s, 1.27), offset=.0045, glow=.35, dense=2.6, tex=144, n=5)
    m.add(spike('fang.L', [(.055, -.462, .723), (.061, -.470, .708), (.066, -.475, .687)], [.0095, .0082, .001], '#ffffff', 'head', segs=4, samples=2, line=.55), both=True)
    # 角：贴着头往后，再翻上去，三道环
    band = lambda P: [gradient('#e09a3c', axis=(0, 0, -1), lo=-.93, hi=-.86, alpha=.7), ring_layer('#a8622a', [(.24, .285), (.45, .49), (.66, .695)], soft=.012)]
    m.add(spike('horn.L', [(.056, -.286, .846), (.096, -.226, .878), (.134, -.196, .922), (.138, -.206, .990)], [.038, .033, .023, .002], GOLD, 'head', segs=6, samples=5, layers=band(0)), both=True)
    crown(m, (0, -.325, .868), .060, .030, .104, (GOLD, GHI, GLO), flare=.40)
    m.add(point_gem((0, -.397, .912), (0, -1, .10), .019, r=1.35, sides=4, col='#8a3fc4', lo='#5a2490', hi='#e3b0ff', bone='head', name='jewel'))
    for n, pts, r in (('ear.L', [(.070, -.300, .808), (.105, -.250, .832), (.138, -.200, .842)], [.036, .025, .002]), ('frill.L', [(.070, -.300, .765), (.100, -.258, .772), (.122, -.218, .782)], [.030, .020, .002])):
        m.add(spike(n, pts, r, VIOLET, 'head', samples=3), both=True)
    m.add(spike('cheek.L', [(.066, -.305, .735), (.092, -.280, .728), (.118, -.262, .712)], [.024, .018, .002], GOLD, 'head', samples=3), both=True)
    # 金爪、前腿后面的金刺、颈背和尾背上一排
    for b, x, y in (('leg.fl', .150, -.295), ('leg.bl', .140, .262)):
        for i in (-1, 0, 1):
            p = np.array([x + i*.036, y - .076 + .012*abs(i), .033]); m.add(spike(f'claw{i}{b[-3:]}', [p + (0, .012, .006), p + (0, -.016, 0), p + (.010*i, -.042, -.026)], [.0165, .0175, .002], GOLD, b, segs=4, samples=2, line=.8), both=True)
    for i, (y, z) in enumerate(((-.150, .215), (-.172, .160), (-.196, .112))):
        m.add(spike(f'thorn{i}.L', [(.150, y, z), (.153, y + .034, z + .018), (.156, y + .060, z + .046)], [.021, .015, .002], GOLD, 'leg.fl', segs=4, samples=2, line=.8), both=True)
    rows = [((0, -.232, .785), (0, .070, .030), .028), ((0, -.170, .705), (0, .074, .022), .030), ((0, -.158, .620), (0, .074, .020), .030), ((0, -.146, .540), (0, .066, .028), .027)]
    for j, f in enumerate((.10, .24, .38, .52, .65, .78, .89)):
        a, n = t.surf(f, -interp_keys(UNDER, f)[0], .72); rows.append((a, n*(.070 - .0055*j) + .022*t.tan(f), .034 - .0028*j))
    tail = m.add(limb(body, [p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=bones, name='tail', tris=280, reach=.047, until=.26,
                      skin=Skin(VIOLET, tube_belly(LIGHT, t, UNDER, width=54, edge=DEEP, edge_w=.006), tube_bands(DEEP, t, [.30, .41, .52, .63, .74, .85], UNDER, w=.0032, reach=52))))
    for i, (p, d, r) in enumerate(rows):
        d = np.asarray(d, float); p = on_skin(tail if i > 4 else body, p, d); s = spike(f'fin{i}', [p, p + d*.42, p + d], [r, r*.72, .002], GOLD, 'body', segs=4, samples=2, line=.8); m.add(like(s, tail if i > 4 else body, p))
    # 尾巴尖：一簇金叶子
    e = np.array(TAIL[-1][:3]); d0 = unit(e - np.array(TAIL[-2][:3]))
    for i, (d, L, w) in enumerate((((-.55, 0, 1), .118, .027), ((.10, 0, 1.1), .128, .029), ((.80, .1, .95), .122, .028), ((1.1, .1, .15), .092, .024), ((.55, -.5, .9), .085, .025))):
        d = unit(np.array(d, float)); m.add(spike(f'leaf{i}', [e - d*.010, e + d*L*.42, e + d*L], [.013, w, .002], GOLD, bones[-1], segs=4, samples=3, layers=[gradient(GLO, axis=tuple(-d), lo=float(-(e @ d) - .050), hi=float(-(e @ d)), alpha=.85)], line=.8))
    # 水晶：最大的一颗竖在脖子后面靠边，肩上两颗、翅膀根后面两颗；背正中空着
    six = ('#ffe79a', '#f3b850', '#d08a3c', '#b98be6', '#8f5cc4', '#6a3f9e')
    for i, (a, b, r) in enumerate((((.098, -.135, .490), (.148, -.052, .772), .056), ((.150, -.200, .440), (.205, -.120, .588), .036), ((.150, -.100, .455), (.205, -.035, .545), .032),
                                   ((.104, .054, .410), (.203, .172, .517), .030), ((.110, .108, .388), (.208, .186, .420), .021))):
        m.add(like(crystal(f'gem{i}.L', a, b, r, six, face=(.8, -.6, 0), roll=.25, sides=(6, 5, 4, 4, 4)[i], split=(.44, .62) if i % 5 in (0, 2, 3, 4) else (.52, .52)), body, a), both=True)
    star(m); wings(m)
    tex_dense(m, {'tail': .6, 'horn*': .85, 'claw*': .3, 'thorn*': .3, 'fin*': .35, 'leaf*': .35, 'ear*': .35, 'frill*': .35, 'cheek*': .35, 'crown': .8})
    return clip_tweak(m, flight)
