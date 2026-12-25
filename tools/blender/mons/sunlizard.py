# 太阳蜥，五片琥珀色冠鳞，宽嘴笑。尾巴按弧长排金纹，浅色腹线从下颌延续到尾梢
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mon46 import calm

RED, CREAM, GOLD, INK = '#fa7844', '#ffda9c', '#ffcb40', '#53241a'
SHADE = '#dba970'
YAW, TILT, S0 = np.radians(22), np.radians(10), .72
RT, DP = np.array([np.cos(YAW), -np.sin(YAW), 0]), np.array([np.sin(YAW), np.cos(YAW), 0])     # 原画的横向、往画里的方向


def _q(s, zz, d):
    """原画里的点（横 s、高 zz，按画里的身高算；画是从上面 10 度往下看的）→ 身上的点；d 是往后多深"""
    p = RT * (s - S0) + DP * d
    return (float(p[0]), float(p[1]), float(((zz - .085) - (d - .13) * np.sin(TILT)) / np.cos(TILT)))


# 脸上的浅色：两瓣圆眼圈，中间是橙红的鼻梁
FACE = [(0, .455), (.14, .475), (.205, .545), (.212, .620), (.190, .672), (.192, .745), (.170, .806), (.128, .828), (.084, .812),
        (.058, .765), (.036, .738), (0, .744)]
# 尾巴照原画：低低往后拖，绕个大弯，尾尖回到前面来
TAIL = [(0, .20, .262), _q(.36, .252, .29), _q(.26, .238, .33), _q(.155, .236, .32), _q(.068, .194, .25), _q(.056, .142, .12),
        _q(.108, .108, -.02), _q(.20, .092, -.13), _q(.29, .070, -.22), _q(.355, .044, -.30), _q(.392, .020, -.35)]
R = [.132, .114, .088, .070, .060, .055, .049, .039, .028, .017, .006]


def crest(m):
    """头顶五片水滴形的厚鳞：尖头朝上往后倒，从脑门到后颈一片压一片"""
    for i, (a, b, r) in enumerate([((0, -.360, .800), (0, -.300, .944), .036), ((0, -.275, .842), (0, -.140, .990), .053),
                                   ((0, -.165, .852), (0, .010, .962), .055), ((0, -.065, .820), (0, .128, .888), .050),
                                   ((0, -.005, .742), (0, .150, .762), .044)]):
        a, b = np.array(a, float), np.array(b, float)
        h = np.linalg.norm(b - a)
        sk = Skin('#f6b838', gradient('#cf8427', axis=tuple((a - b) / h), lo=float(-(a + b) @ (b - a) / 2 / h) - h * .1,
                                      hi=float(-a @ (b - a) / h) + .02, alpha=.8),
                  gradient('#ffe07a', axis=tuple((b - a) / h), lo=float((a + b) @ (b - a) / 2 / h) - .01, hi=float(b @ (b - a) / h), alpha=.9))
        t = lathe_part(f'crest{i}', sk, [(-.16 * h, 0), (-.10 * h, r * .55), (.18 * h, r), (.45 * h, r * .92), (.75 * h, r * .52), (h, 0)], segs=8,
                       sy=1.25, bone='head')
        t.v = np.asarray(t.v, float) @ frame_of(b - a).T + a
        t.n = None
        m.add(t)


def suneye(side=1, size=128, aa=4, **_):
    """原画的眼睛：大黑眼珠、下面一弯橙色、外侧露一点眼白，上眼皮一道粗墨线"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa)
    s, r = (1. if side >= 0 else -1.), .87
    eye = cv.sd_ellipse(0, 0, r * .94, r)
    cv.fill(eye, '#ffffff')
    cv.push_clip(eye)
    ix = 0.
    cv.fill(cv.sd_ellipse(ix, .02, r * .78, r * .93), INK)
    cv.push_clip(cv.sd_ellipse(ix, .02, r * .66, r * .84))
    cv.fill(cv.sd_ellipse(ix, -.70, r * .58, r * .40), '#f58232')
    cv.fill(cv.sd_ellipse(ix, -.84, r * .38, r * .20), '#ffb066', alpha=.8, soft=.05)
    cv.pop_clip()
    cv.fill(cv.sd_ellipse(ix - .20, .34, r * .27, r * .27), '#ffffff')
    cv.fill(cv.sd_ellipse(ix + .26, -.36, r * .12, r * .12), '#ffffff', alpha=.95)
    cv.pop_clip()
    cv.stroke(eye, INK, width=.075)
    cv.stroke_curve([(-.80, .36), (-.42, .80), (0, .90), (.42, .80), (.80, .36)], INK, w0=.12, w1=.12, taper=.3, samples=24)
    return cv.render()


def tuck(parts, d):
    """脸上贴片最外一圈往皮里按一点：从侧后方看不到贴片翘出来的边"""
    for p in parts:
        cnt = {}
        for q in p.f:
            for a, b in zip(q, list(q[1:]) + [q[0]]):
                e = (min(int(a), int(b)), max(int(a), int(b)))
                cnt[e] = cnt.get(e, 0) + 1
        rim = sorted({i for e, c in cnt.items() if c == 1 for i in e})
        V = np.array(p.v, float)
        V[rim] -= np.asarray(p.n, float)[rim] * d
        p.v = V.astype(np.asarray(p.v).dtype)


def build():
    m = Mon('sunlizard', gait='quad', idle_sec=2.18, habit='tail_wag', tail_wag=.35, energy=.9, attack_style='swipe', plant=True)
    m.bone('body', None, (0, .154, .293), (0, -.16, .425))
    m.bone('head', 'body', (0, -.16, .425), (0, -.23, .850))
    FL, BL = (.282, .045), (.160, .270)                     # 前后脚站在哪：前脚让到肚子两边，浅色的肚子整个露在前面
    for b, (x, y) in (('fl', FL), ('bl', BL)):
        m.bone('leg.' + b, None, (x - .02, y, .235), (x, y, 0), both=True)
    m.bone('tail1', 'body', TAIL[0], TAIL[3])
    m.bone('tail2', 'tail1', TAIL[3], TAIL[6])
    m.bone('tail3', 'tail2', TAIL[6], TAIL[9])
    arm = [(.148, -.115, .468), (.240, -.160, .385), (.206, -.284, .300)]
    m.bone('arm.L', 'body', (.158, -.125, .462), (.194, -.304, .285), both=True)
    c = Clay(k=.050)
    c.ell((0, .150, .285), (.178, .235, .165), bone='body', name='rump')
    c.ell((0, -.085, .322), (.210, .196, .212), bone='body', name='chest')
    c.ell((0, -.060, .480), (.152, .170, .132), bone='body', name='neck')
    c.ell((0, -.200, .696), (.232, .214, .186), bone='head', name='head')
    c.ell((0, -.250, .600), (.234, .192, .128), bone='head', name='jaw')
    c.ell((0, -.372, .640), (.150, .090, .068), bone='head', name='snout')
    c.ell((.150, .245, .185), (.088, .115, .115), bone='leg.bl', both=True, k=.026, name='hip.L')
    c.ell((.226, .058, .212), (.096, .108, .118), bone='leg.fl', both=True, k=.024, crease=.25, name='haunch.L')
    for l, (x, y), top, r, pr in (('fl', FL, .215, (.080, .064), (.077, .098, .036)), ('bl', BL, .205, (.074, .058), (.072, .090, .035))):
        leg(c, (x - (.045 if l == 'fl' else .018), y, top), (x, y, 0), r=r, paw=pr, bone='leg.' + l)
        for j in (-1, 0, 1):
            fx, fy = x + .043 * j, y - pr[1] * 1.02
            mesh = _tube_mesh([(fx, fy, .034), (fx + .004 * j, fy - .026, .028), (fx + .010 * j, fy - .050 + .010 * abs(j), .008)], [.0155, .014, .002],
                              segs=5, samples=3, round_cap=0)
            m.add(strip_decal(_wrap_part(f'claw{j}.' + l, *mesh, Skin(CREAM), bone='leg.' + l), bins=6), both=True)
    head = [c.prim_id(n) for n in ('head', 'jaw', 'snout')]
    back = [c.prim_id(n) for n in ('rump', 'chest', 'neck')]
    mouthy = lambda pts: [c.surface((x, -.20, z), (0, -1, 0))[0] for x, z in pts]
    nose = [mouthy([(s * .042, .716), (s * .034, .712), (s * .028, .704)]) for s in (-1, 1)]
    # 脑袋上的金点：鼻梁上两颗、眉毛上面一颗、两边脸侧和后脑各几颗（都落在皮上）
    dots = [tuple(c.surface((0, -.205, .690), d)[0]) + (r,) for d, r in (
        ((.028, -.21, .088), .0175), ((.088, -.150, .165), .021), ((.150, .0, .100), .019), ((.205, -.030, .055), .017),
        ((.115, .010, .165), .023), ((.170, .085, .085), .021), ((.075, .150, .130), .018))]
    skin = Skin(RED, gradient('#c6442a', axis=(0, 0, -1), lo=-.34, hi=0, alpha=.68),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(FACE, sym=True), depth=.02, prim=head, back_cut=.18),
                patch(CREAM, c=(0, -.220, .325), r=(.194, .156, .262), prim=back),
                patch(CREAM, c=(0, .06, .100), r=(.150, .330, .100), prim=back),
                patch(SHADE, c=(0, -.12, .110), r=(.21, .30, .075), prim=back, soft=.05, alpha=.55),
                patch(SHADE, c=(0, -.235, .468), r=(.150, .150, .050), prim=back, soft=.004, alpha=.8),
                spots(GOLD, dots, stretch=(1, 1.15, 1.25), prim=head),
                spots(GOLD, [(.312, .030, .255, .021), (.324, .085, .220, .017), (.314, .000, .185, .013), (.252, .200, .215, .022), (.246, .150, .165, .018), (.225, .290, .165, .014), (.250, -.02, .185, .018),
                             (.244, .02, .135, .013), (.184, -.03, .420, .015)], stretch=(1.2, 1, 1.35)),
                tube_bands(GOLD, Path([(0, -.10, .47, .16), (0, .06, .36, .19), (0, .22, .29, .16), (0, .36, .25, .11)]),
                           [.10, .30, .52, .74, .93], [(0, (0, 0, -1)), (1, (0, 0, -1))], reach=66, w=.034, prim=back),
                strokes(INK, nose, w=.0058))
    body = m.add(c.build('body', skin, tris=1660, face=False))
    face(m, body, at=(0, -.40, .765), gap=.108, size=(.104, .122), style='bead',
         iris='#f88935', pupil=INK, rim=INK, skin_col=CREAM, mouth=None, cheek=None)
    for q in m.parts:
        if q.name in ('eye.L', 'eye.R'):
            q.img = suneye(1 if q.name == 'eye.L' else -1, q.img.shape[1])
    # 嘴单独一张贴片，最高处在眼睛下面；鼻孔画在皮上
    m.add(face_draw(body, (0, -.45, .628), [
        ('fill', [(-.118, .030), (-.060, .008), (.0, .018), (.060, .008), (.118, .030),
                  (.076, -.036), (.0, -.058), (-.076, -.036)], INK),
        ('fill', [(-.102, .019), (-.056, .000), (0, .009), (.056, .000), (.102, .019),
                  (.066, -.032), (0, -.049), (-.066, -.032)], '#813536'),
        ('fill', [(-.066, -.022), (-.030, -.006), (.030, -.006), (.066, -.022), (.036, -.041), (0, -.048), (-.036, -.041)], '#ff8775'),
        ('line', [(-.140, .022), (-.128, .036), (-.110, .034)], .009, INK),
        ('line', [(.140, .022), (.128, .036), (.110, .034)], .009, INK)], offset=.0045))
    tuck([q for q in m.parts if q.name.split('.')[0] in ('eye', 'lid', 'face_hit', 'face_faint', 'mouth')], .0060)
    for j in (-1, 1):
        a = c.surface((.10, -.22, .650 + j * .014), (1, -.42, 0))[0]
        whisk = _tube_mesh([tuple(a), tuple(a + [.030, -.010, .004 + j * .003]), tuple(a + [.066, -.016, .012 + j * .009])],
                           [.0042, .0034, .001], segs=4, samples=3, round_cap=0)
        m.add(strip_decal(_wrap_part(f'whisker{j}.L', *whisk, Skin(INK), bone='head', line=.14), bins=4), both=True)

    def fingers(c):
        for j in (-1, 0, 1):
            c.tube([(.204 + .021 * j, -.289, .288), (.200 + .030 * j, -.317, .242 + .010 * abs(j))],
                   r=[.021, .010], bone='arm.L', k=.005)
    # 手臂上是小小的金色楔子和点，不是一圈一圈的
    armsk = Skin(RED, patch(GOLD, c=(.276, -.150, .418), r=(.030, .050, .011), rot=(0, 12, 0)), patch(GOLD, c=(.280, -.175, .370), r=(.034, .044, .011), rot=(0, 22, 0)),
                 spots(GOLD, [(.224, -.150, .470, .013)], stretch=(1, 1.4, 1)))
    m.add(limb(body, arm, r=[.056, .056, .038], skin=armsk, more=fingers, tris=205), both=True)
    tail = Path([(*p, r) for p, r in zip(TAIL, R)])
    down = [(0, (0, 0, -1)), (1, (0, 0, -1))]
    sk = Skin(RED, tube_belly(SHADE, tail, down, width=46),
              tube_bands(GOLD, tail, [.20, .33, .46, .58, .69], down, reach=74, w=.030))
    mesh = _tube_mesh(TAIL, R, segs=9, samples=26, round_cap=0)
    m.add(_wrap_part('tail', *mesh, sk, bones=['tail1', 'tail2', 'tail3'], dense=.82))
    crest(m)
    tex_dense(m, {'crest*': .5, 'arm*': .82})

    def tweak(cw):
        out = {'cast': 40, 'happy': 36, 'attack': -16}.get(cw.name, 0)                       # 举手时往外张开，从脑袋旁边过，不插进脸里
        up = {'run': (18, 6, 9), 'walk': (4, 2, 6), 'hit': (19, 3, 3), 'cast': (3, 0, 0)}.get(cw.name)                      # 跑、走、挨打：尾巴中段和尾尖抬一点，不进地里
        for f in range(1, cw.span + 2):
            t = (f - 1) / cw.span
            if cw.name == 'hit':
                t = .5 + .5 * t if t > .3 else t
            k = 1. if cw.name in ('walk', 'run', 'idle') else max(0., min(1., t * 8, (1 - t) * 5))
            if out:
                o = out * k
                if cw.name in ('cast', 'happy'):                    # 手还垂着的时候往外是反方向：先往外一点，举过肩再往外张
                    o = float(np.interp(t, [0, .10, .20, .34, .85, 1], [0, -12, -8, out, out, 0]))
                add_turn(cw, 'arm.L', f, (0, 1, 0), o)
                add_turn(cw, 'arm.R', f, (0, 1, 0), -o)
            if up:
                add_turn(cw, 'tail1', f, (1, 0, 0), up[0] * k)
                add_turn(cw, 'tail2', f, tuple(-RT), up[1] * k)
                add_turn(cw, 'tail3', f, tuple(-RT), up[2] * k)
    calm(m, {'cast': {'arm.L': .62, 'arm.R': .62}, 'happy': {'arm.L': .75, 'arm.R': .75, 'tail1': .3},
             'walk': {'tail1': .5, 'tail2': .5}, 'run': {'tail1': .3, 'tail2': .3, 'tail3': .5}})      # 举手收一点；尾尖别扫到脚
    clip_tweak(m, tweak)
    return m
