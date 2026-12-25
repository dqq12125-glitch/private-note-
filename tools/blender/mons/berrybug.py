# 莓果虫：莓果大小的小圆虫，背上一个带黑籽点的红圆壳（两瓣，前下角圆圆地兜到肚子两边），红脑袋、奶油色的脸和肚皮，
# 两根往前弯的触角、顶端是圆叶瓣，胸前两对小手，底下三对短短的分节小腿（长大就是莓果甲虫）
from kit import *
from kit.parts import _sweep_rings, _wrap_part
import math

RED, RED_D, RED_HI, CREAM, PINK, DOT = '#ce413a', '#a8272f', '#ed6b66', '#ffe4c6', '#eeab9b', '#3a1414'
INK, LEG, LEG_D, SEAM = '#4c1217', '#cf473c', '#9c2b2e', '#7d2029'
MASK = [(0, .372), (.14, .386), (.232, .432), (.252, .494), (.212, .540, 1), (.226, .600), (.200, .672), (.138, .700),
        (.084, .668), (.052, .553, 1), (0, .569)]
# 三对短腿：根、膝、脚（写 +X 那边）
LEGS = {'f': [(.150, -.122, .185), (.196, -.150, .100), (.200, -.158, .023)],
        'm': [(.160, .038, .165), (.210, .046, .092), (.212, .052, .023)],
        'b': [(.150, .196, .170), (.196, .230, .096), (.206, .262, .024)]}
# 原画的机位：脸转向画面右边这么多度。量出来的点按这个角度放回身上
YAW = math.radians(32)
TO_CAM, RIGHT = np.array((-math.sin(YAW), -math.cos(YAW), 0)), np.array((math.cos(YAW), -math.sin(YAW), 0))


def from_art(c, x, z):
    """原画上 (x, z) 这一点落在身上哪里（靠近镜头的那一面）"""
    p, _ = c.surface(RIGHT * (x - .015) + np.array((0, 0, z)), TO_CAM)
    return np.asarray(p, float)


def stick(pts, r, segs=7, flat=1., wide=None, end=.8, head=False):
    """一节一节的小圆棍：pts 是中线，r 是每一点的粗细，尖端收成圆头；wide 给叶瓣宽的那个方向"""
    P = np.asarray(pts, float)
    T, N, B = frames(P, up=(0, 0, 1) if wide is None else wide)
    a = np.arange(segs) * 2 * np.pi / segs
    fl = np.broadcast_to(np.asarray(flat, float), (len(P),))
    ring = lambda q, n, b, ra, f: [q + ra * (np.cos(x) * n + f * np.sin(x) * b) for x in a]
    R = [ring(P[i], N[i], B[i], r[i], fl[i]) for i in range(len(P))]
    if head: R.insert(0, ring(P[0] - T[0] * r[0] * .62, N[0], B[0], r[0] * .62, fl[0]))
    for dz, dr in ((.55, .80), (.88, .42)):
        R.append(ring(P[-1] + T[-1] * r[-1] * end * dz, N[-1], B[-1], r[-1] * dr, fl[-1]))
    return _sweep_rings(R)


def build():
    m = Mon('berrybug', gait='crawl', plant=True, energy=.85, ear_soft=.85, habit='look', attack_style='lunge')
    m.bone('body', None, (0, .08, .26), (0, -.02, .46))
    m.bone('head', 'body', (0, -.06, .42), (0, -.22, .62))
    for k, P in LEGS.items():
        m.bone(f'leg.{k}l', None, P[0], P[2], both=True)

    # 肚子：奶油色，下面和靠壳的两边粉一点，下巴底下一道粉影子
    c = Clay(k=.035)
    def chin_shade(ctx, cur):
        t = aa_mask(.322 + .9 * ctx.pos[:, 0] ** 2 - ctx.pos[:, 2], .003)[:, None]
        return cur * (1 - t) + rgb(PINK) * t
    c.ell((0, -.036, .352), (.276, .358, .284), bone='body', name='belly')
    body = c.build('body', Skin(CREAM, gradient(PINK, axis=(0, 0, -1), lo=-.225, hi=-.180),
                                gradient(PINK, axis=(0, 1, 0), lo=-.17, hi=-.09),
                                chin_shade),
                   tris=420, face=False, voxel=.014)

    # 大圆壳：下半截鼓、上面收，像颗莓果；前沿贴着身子两边竖着下来，再圆圆地往后兜到底
    s = Clay(k=.02)
    # 每圈：(0, 前后偏多少, 高, 半宽, 半深, 方圆度)；下半截方一点，前角才兜得住肚子
    s.bean([(0, 0.12, 0.072, 0, 0, 2), (0, 0.12, 0.094, 0.2, 0.212, 2.1), (0, 0.12, 0.152, 0.316, 0.336, 2.2),
            (0, 0.12, 0.24, 0.382, 0.404, 2.3), (0, 0.12, 0.36, 0.404, 0.424, 2.3), (0, 0.118, 0.48, 0.394, 0.414, 2.2),
            (0, 0.112, 0.6, 0.35, 0.37, 2.1), (0, 0.104, 0.705, 0.284, 0.300, 2), (0, 0.097, 0.782, 0.220, 0.232, 2),
            (0, 0.093, 0.818, 0.168, 0.177, 2), (0, 0.090, 0.838, 0.116, 0.122, 2), (0, 0.088, 0.849, 0.060, 0.063, 2),
            (0, 0.088, 0.8525, 0, 0, 2)], bone='body', name='shell')
    rim = lambda y: .134 + .22 * np.clip((.03 - y) / .27, 0, 1) ** 2.2 + 1.9 * np.clip(-.235 - y, 0, 1)
    s.sdf(lambda P: (rim(P[..., 1]) - P[..., 2]) * .62, ((-.45, -.36, .04), (.45, .56, .9)), op='int', k=.035, name='cut')

    # 籽点照原画的位置点在靠镜头的那一瓣，另一瓣高低错开；后背再撒几颗
    dots = []
    for x, z, r in ((-.055, .797, .019), (-.150, .728, .023), (-.272, .660, .020), (-.338, .592, .014), (-.208, .570, .023),
                    (-.312, .500, .024), (-.168, .420, .022), (-.378, .398, .020), (-.268, .345, .023), (-.325, .232, .019)):
        p = from_art(s, x, z)
        dots.append((*p, r))
        q, _ = s.surface((0, .12 + (p[1] - .12) * .35, np.clip(p[2] + (.03 if z < .6 else -.03), .2, .77)), (-p[0], p[1] - .12 + .05, 0))
        dots.append((*np.asarray(q, float), r * .96))
    # 两胁靠后那一截：正侧面看也要有籽点，左右错开
    flank = ((112, .655, .021), (124, .530, .024), (107, .455, .018), (133, .680, .017), (117, .345, .023), (133, .385, .019),
             (108, .245, .017), (127, .250, .021), (116, .775, .018))
    for a, z, r in flank + tuple((-a - 5, z + (.022 if i % 2 else -.020), r) for i, (a, z, r) in enumerate(flank)) + (
                    (160, .70, .020), (146, .55, .023), (163, .42, .022), (147, .29, .021), (168, .235, .016),
                    (-164, .60, .022), (-148, .45, .023), (-166, .33, .022), (-142, .245, .018), (-150, .745, .019), (165, .795, .015)):
        t = math.radians(a)
        q, _ = s.surface((0, .12, z), (math.sin(t), -math.cos(t), 0))
        q = np.asarray(q, float)
        if min(np.linalg.norm(q - np.asarray(d[:3])) for d in dots) > .088:      # 离得太近就不撒，免得三颗凑成一张脸
            dots.append((*q, r))

    def seam(ctx, cur):
        # 两瓣中间一道缝，缝两边各有一点点暗
        x, y, z = ctx.pos.T
        back = z > .15
        t = aa_mask(np.abs(x) - .0052, .002) * back
        cur = cur * (1 - t[:, None]) + rgb(SEAM) * t[:, None]
        return cur
    hi = from_art(s, -.160, .740)
    sk = Skin(RED, gradient(RED_D, axis=(0, 0, -1), lo=-.262, hi=-.232),
              spots(RED_HI, [(*hi, .072)], both=True, stretch=(1.15, 1.15, .72)),
              spots(DOT, dots, both=False), seam)
    shell = s.build('shell', sk, tris=1050, face=False, voxel=.014)
    # 壳顶的法线按一个圆顶重算：一圈一圈的接头处有几个点歪了，边光里会多出一小块暗斑
    dome = unit((shell.v - np.array((0, .090, .55))) / np.array((.35, .37, .30)) ** 2)
    t = smoothstep(.795, .830, shell.v[:, 2])[:, None]
    shell.n = unit(np.asarray(shell.n, float) * (1 - t) + dome * t)
    # 壳的前沿贴着肚皮，那一段描边收细，免得线离开壳边飘在肚皮上
    vy, vz = shell.v[:, 1], shell.v[:, 2]
    shell.line = np.maximum(.15, np.maximum(smoothstep(.015, .08, vz - rim(vy)), smoothstep(-.04, .14, vy)))

    # 头：原画里占身高四成、比身子窄一点；下半张脸往前鼓
    h = Clay(k=.04)
    h.ell((0, -.215, .588), (.276, .205, .213), bone='head', name='skull')
    h.ell((0, -.268, .512), (.264, .182, .130), bone='head', name='chin')
    hk = Skin(RED,
              gradient(RED_D, axis=(0, 1, 0), lo=-.13, hi=-.04),
              gradient(RED_D, axis=(0, 0, -1), lo=-.50, hi=-.45),
              patch(PINK, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.20, back_cut=.0),
              patch(CREAM, shape='front', c=(0, 0, .044), poly=smooth_poly([(x * .97, z - max(0, (z - .5) * .20)) for x, z, *a in MASK],
                                                                           sym=True), depth=.20, back_cut=.02))
    head = m.add(h.build('head', hk, tris=840, face=False))      # 头排第一：脸上贴花透明处借它的皮色
    m.add(body)
    m.add(shell)
    face(m, head, style='bead', at=(0, -.42, .586), size=(.080, .104), gap=.129, iris='#7c2b2e', pupil='#3a0d12',
         rim=INK, mouth=None, cheek=None, brow=None, nose=None, skin_col=CREAM)
    m.add(face_draw(head, (0, -.45, .492), [
        ('line', [(-.092, .010), (-.056, -.014), (0, -.025), (.056, -.012), (.092, .018)], .0110, INK, .2),
        ('line', [(-.106, -.002), (-.084, .022)], .0095, INK, .2)], n=9))

    # 触角：细杆往上，叶瓣往前往外弯，宽宽的圆头
    pts = catmull([(.098, -.262, .752), (.101, -.264, .795), (.110, -.272, .832), (.128, -.294, .864),
                   (.153, -.330, .893), (.178, -.368, .913), (.193, -.394, .922)], 11)
    rr = np.interp(np.linspace(0, 6, 11), [0, 1, 2, 2.6, 3.4, 4.3, 5.2, 6], [.013, .0135, .015, .020, .032, .038, .034, .022])
    fl = np.interp(np.linspace(0, 6, 11), [0, 2.2, 3.4, 6], [1, 1, .62, .66])
    m.bone('ear.L', 'head', tuple(pts[0]), tuple(pts[-1]), both=True)
    m.add(_wrap_part('stem.L', *stick(pts, rr, segs=8, flat=fl, wide=(1, .35, 0)),
                     Skin(RED_D, gradient(RED, by='u', lo=.42, hi=.52)), bone='ear.L'), both=True)

    def foot(points, r, name, bone, n=5, knee=.5):
        P = catmull(np.asarray(points, float), n)
        rad = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(r)), r)
        V, F, uv = stick(P, rad, segs=7)
        def paint(ctx, cur):
            # 中间一道细环，脚尖深一点
            t = aa_mask(np.abs(ctx.uv[:, 0] - knee) - .034, .014)[:, None]
            cur = cur * (1 - t) + rgb('#7c1f26') * t
            t = (smoothstep(.80, .95, ctx.uv[:, 0]) * .7)[:, None]
            return cur * (1 - t) + rgb(LEG_D) * t
        m.add(_wrap_part(name, V, F, uv, Skin(LEG, paint), bone=bone), both=True)

    for k, P in LEGS.items():
        foot(P, [.021, .0275, .0235, .0265, .0205], f'leg.{k}l', f'leg.{k}l')
    # 两对小手：贴着肚皮，上臂往下、小臂往前往里折，胳膊肘看得出来
    flip = np.array((-1, 1, 1))
    def hand(a, name, bone, out):
        P = [(from_art(c, x, z) + TO_CAM * o) * flip for (x, z), o in zip(a, out)]
        if bone != 'body':
            m.bone(bone, 'body', tuple(P[0]), tuple(P[-1]), both=True)
        Q = np.concatenate([catmull([P[0], P[1]], 3), catmull([P[1], P[2]], 4)[1:]])
        foot_r = [.021, .0262, .0215, .0262, .0262, .0200]
        V, F, uv = stick(Q, foot_r, segs=7, head=True)
        def paint(ctx, cur):
            t = aa_mask(np.abs(ctx.uv[:, 0] - .44) - .034, .014)[:, None]
            return cur * (1 - t) + rgb('#7c1f26') * t
        m.add(_wrap_part(name, V, F, uv, Skin(LEG, paint), bone=bone), both=True)
    hand([(.000, .322), (.026, .262), (.092, .226)], 'arm.L', 'arm.L', (-.008, .016, .022))
    hand([(-.042, .240), (-.022, .184), (.032, .134)], 'low.L', 'body', (-.008, .014, .020))
    tex_dense(m, {'leg*': .5, 'arm*': .5, 'low*': .5, 'stem*': .6})

    def scuttle(cw):
        if cw.name in ('walk', 'run', 'attack', 'happy'):
            cw._exact_bones.update(list(cw.info.legs) + ['root'])
        if cw.name in ('attack', 'cast', 'happy'):
            for i in range(cw.span+1):
                a = np.sin(np.pi*i/cw.span)**2
                for s,k in ((1,'L'),(-1,'R')):
                    if cw.name != 'happy':               # 低头冲出去时触角被带得往后仰，不会正对着镜头缩成一个圈
                        cw.set(i+1, 'ear.'+k, rot=[((1,0,0), -.62*a), ((0,0,1), s*.12*a)])
                    cw.set(i+1, 'arm.'+k, rot=[((1,0,0), -.84*a), ((0,0,1), s*.55*a)])
        if cw.name == 'faint':
            # 躺下以后两只手往下往外摊开，别盖在脸上
            for i in range(cw.span+1):
                a = smoothstep(.55, .85, i/cw.span)
                for s,k in ((1,'L'),(-1,'R')):
                    cw.set(i+1, 'arm.'+k, rot=[((1,0,0), .45*a), ((0,0,1), s*.5*a)])
    return clip_tweak(m, scuttle)
