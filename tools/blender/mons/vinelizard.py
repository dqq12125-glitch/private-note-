# 藤蜥蜴。叶壁虎长大：吻部更长，额头一整片薄荷绿，三道深纹跨过背脊，背上两大两小四片叶子，长尾巴细细地收到尖。
from kit import *
from kit.face import VectorCanvas
from kit.parts import _tube_mesh, _wrap_part
from mons._re61 import *
from mons.leafgecko import GREEN, MINT, SHADE, DARK, INK

AQUA = '#9adfd6'
TAIL = [(0, .180, .335, .096), (0, .290, .296, .086), (0, .400, .232, .074), (0, .515, .166, .062), (0, .640, .108, .049), (0, .760, .070, .034),
        (0, .870, .050, .019), (0, .955, .058, .0035)]


HS, HY, HZ, UP = .93, -.205, .560, .020                                           # 头：按原画收小百分之七，再抬高一点，脖子才显得长


def hz(z):
    return HZ + (z - HZ) * HS + UP


def hd(x, y, z):
    return (x * HS, HY + (y - HY) * HS, hz(z))


def eye(side, size):
    """杏仁眼：上眼皮高高地拱着，下眼皮差不多平，尖角在鼻子那边的下面；外侧露一弯奶白，瞳孔是一道竖缝"""
    cv = VectorCanvas(size, size, aa=4)
    X = lambda q: [(side * x * .87, y * .87) for x, y in q]                       # x 负的是鼻子那边
    rim = cv.sd_curved_poly(X([(.05, 1), (-.45, .86), (-.80, .42), (-.95, -.20), (-1, -.80), (-.62, -.90), (-.10, -.97), (.45, -.88), (.90, -.58), (1, -.06), (.88, .50), (.52, .88)]))
    cv.fill(rim, '#f1f2c6')
    cv.push_clip(rim)
    iris = cv.sd_ellipse(side * -.14, .02, .80, .98)
    cv.fill(iris, '#a4c456')
    cv.push_clip(iris)
    cv.fill(cv.sd_ellipse(side * -.14, .72, .95, .62), '#7f9a35', soft=.12)
    cv.fill(cv.sd_ellipse(side * -.14, -.72, .70, .34), '#c0da70', soft=.10)
    cv.pop_clip()
    pu = cv.sd_ellipse(side * -.03, -.02, .255, .70)
    cv.fill(pu, '#123b2a')
    cv.fill(cv.sd_ellipse(-.24, .30, .165, .19), '#ffffff')
    cv.pop_clip()
    cv.stroke(rim, INK, width=.095)
    cv.push_clip(cv.sd_halfplane(0, -.10, 0, -1))
    cv.stroke(rim, INK, width=.175)
    cv.pop_clip()
    return cv.render()


def foot(m, k, ankle, turn, spread, r=.088):
    """四根趾，比叶壁虎的长，趾尖只略略鼓一点"""
    b = 'leg.' + k
    c = Clay(k=.012)
    ax = np.asarray(ankle, float)
    c.ell(ax + (0, -.006, -.010), (.046, .050, .028), bone=b)
    for i, ln in zip((-1.5, -.5, .5, 1.5), (.86, 1.06, 1.04, .82)):
        a = np.radians(turn + i * spread)
        v = np.array([np.sin(a), -np.cos(a), 0])
        p = np.array([ax[0], ax[1], .019]) + v * r * ln
        c.tube([ax + v * .016 - (0, 0, .008), p], r=[.024, .0165], bone=b, k=.010)
        c.ell(p, (.0205, .0205, .0185), bone=b, k=.006)
    m.add(c.build('paw.' + k, Skin(GREEN, gradient('#5fae66', axis=(0, 0, -1), lo=-.045, hi=-.004, alpha=.5)), face=False, sym=False,
                  voxel=.0055, tris=150), both=True)


def build():
    m = Mon('vinelizard', gait='quad', energy=.94, plant=True, habit='tail_wag', ear_soft=.7, tail_wag=.3)
    quad_rig(m, hip=(0, .15, .33), chest=(0, -.10, .35), neck=(0, -.200, .53), top=(0, -.235, .795), legs=(.12, -.115, .165, .30))
    c = Clay(k=.03)
    EYE, YAW = hd(.112, -.318, .712), 37
    c.tube([(0, .255, .310), (0, .175, .328), (0, .060, .335), (0, -.050, .336), (0, -.135, .325)], r=[.070, .112, .138, .140, .118],
           ry=[.074, .112, .124, .128, .110], bones=['body', 'spine2'], name='trunk', samples=24)
    c.tube([(0, -.095, .345), (0, -.150, .425), (0, -.194, .515), (0, -.205, .600)], r=[.140, .126, .112, .100], ry=[.130, .124, .108, .100],
           up=(0, -1, 0), bones=['spine2', 'neck', 'neck'], name='neck', samples=20)
    c.ell((.098, -.088, .372), (.062, .078, .088), bone='leg.fl', both=True, k=.035, name='pad.L')      # 肩：从脖子斜着宽到前腿
    H = [(-.105, .705, .565, .106), (-.155, .760, .530, .152), (-.215, .782, .512, .168), (-.280, .765, .512, .138), (-.340, .720, .522, .106),
         (-.390, .698, .526, .102), (-.424, .686, .538, .096), (-.446, .676, .553, .082)]
    H = [(hd(0, y, 0)[1], hz(a), hz(b), w * HS) for y, a, b, w in H]
    c.tube([(0, y, (a + b) / 2) for y, a, b, w in H], r=[(a - b) / 2 for y, a, b, w in H], ry=[w for *_, w in H], bone='head', name='skull', samples=26)
    J = [(-.140, .590, .054, .115), (-.200, .590, .070, .160), (-.262, .586, .068, .172), (-.325, .588, .060, .164), (-.382, .590, .057, .148),
         (-.422, .596, .051, .122)]
    J = [(hd(0, y, 0)[1], hz(z), h * HS, w * HS) for y, z, h, w in J]
    c.tube([(0, y, z) for y, z, h, w in J], r=[h for _, _, h, _ in J], ry=[w for *_, w in J], bone='head', name='jaw', k=.024, samples=22)
    eye_mound(c, EYE, YAW, r=(.090 * HS, .084 * HS), deep=.050 * HS)
    c.ell(hd(0, -.262, .545), (.116, .116, .047), bone='head', k=.03, name='throat')              # 下巴是圆底，不是平板
    c.ell(hd(.090, -.222, .744), (.054, .074, .052), bone='head', both=True, k=.020, name='lobe.L')
    c.tube([(.098, -.090, .330), (.150, -.108, .205), (.141, -.172, .045)], r=[.074, .056, .040], bone='leg.fl', both=True, k=.018, crease=.25, name='leg.fl')
    c.tube([(.086, .152, .300), (.168, .112, .212), (.183, .192, .108), (.184, .194, .040)], r=[.090, .070, .045, .038], bone='leg.bl', both=True, k=.018, crease=.3, name='leg.bl')
    foot(m, 'fl', (.140, -.180, .038), 14, 33)
    foot(m, 'bl', (.184, .180, .038), 26, 34)
    trunk = [c.prim_id(n) for n in ('trunk', 'neck')]
    back = trunk + [c.prim_id(n) for n in ('pad.L', 'pad.R')]
    head = [c.prim_id(n) for n in ('skull', 'jaw', 'brow.L', 'brow.R', 'lobe.L', 'lobe.R')]
    lip = RoundLine(hd(0, -.25, 0)[1], [(a, hz(z)) for a, z in [(0, .579), (18, .584), (36, .598), (52, .616), (66, .631), (82, .641), (100, .649)]])
    mint = underside_mint(c, lip, MINT, SHADE, ['skull', 'jaw', 'throat'], ['trunk', 'neck'], 102, hz(.592),
                          lambda a, y, z: np.maximum(a - .100 + .16 * np.clip(z - .33, 0, 1), y + .150 + .28 * np.clip(.34 - z, 0, 1) - .12 * np.clip(.42 - z, 0, .1)),
                          lambda a, y, z: np.maximum(z - .262 + 1.6 * (y - .035) ** 2, a - .125), .502)
    CAP = smooth_poly([(x * HS, hz(z), *k) for x, z, *k in [(0, .628), (.026, .633), (.045, .654), (.054, .688), (.066, .722), (.090, .748), (.128, .764), (.180, .768), (.24, .79), (.24, .90, 1), (0, .90, 1)]], sym=True)

    def aqua(ctx, col):                                                            # 额头和两个眼包：一整片，鼻孔上面圆圆地收住
        x, y, z = ctx.pos.T
        d = -smin([-_sd(x, z, CAP), -(y + .221 + .9 * x * x)], .016)
        return mix(col, AQUA, aa_mask(np.where(np.isin(ctx.prim, head), d, .1), .003)[:, None])

    def stripes3(ctx, col):                                                        # 三道深纹：背脊上最宽，两边一直垂到半腰，中间不断
        x, y, z = ctx.pos.T
        k = np.zeros(len(x))
        for y0, w, zb, lean in [(-.055, .027, .368, .010), (.030, .033, .318, .006), (.125, .027, .345, -.014)]:
            t = np.clip((z - zb) / (.470 - zb), 0, 1)
            d = np.abs(y - y0 - lean * (1 - t) ** 1.5) - w * t ** .62
            k = np.maximum(k, aa_mask(np.where(z > zb, d, .1), .002))
        return ink_on(col, DARK, k * np.isin(ctx.prim, back), ctx)
    skin = Skin(GREEN, gradient('#4b9c67', axis=(0, 0, -1), lo=-.44, hi=-.05, alpha=.33), mint, aqua, stripes3)
    body = m.add(c.build('body', skin, tris=1730, face=False, voxel=.008))
    pale_glow(body)
    side_spine(body, back)
    side_eyes(m, c, EYE, YAW, (.057, .0435), eye, GREEN, INK, lid=1.1)
    m.add(ribbon('mouth', c, lip.points(c, -98, 98, 27), .0110, INK, n=40, taper=(.05, .05)))
    for s in (1, -1):                                                              # 嘴角上面一小道勾
        q = [lip.points(c, a, a, 1)[0] + np.array([0, 0, dz]) for a, dz in ((s * 90, .011), (s * 98, .004), (s * 107, -.005))]
        m.add(ribbon('hook.' + ('L' if s > 0 else 'R'), c, q, .0095, INK, n=6, taper=(.4, .4)))
        m.add(ribbon('fold.' + ('L' if s > 0 else 'R'), c, [hd(s * .045, -.236, .790), hd(s * .043, -.264, .780), hd(s * .052, -.294, .756)], .0080, INK, n=7,
                     taper=(.0, .8)))
    m.add(face_draw(c, hd(0, -.475, .636), [('oval', (s * .032, .004, .0085, .0055), INK) for s in (1, -1)], n=4, name='nostrils'))
    # 头顶的叶子
    stem = [hd(0, -.222, .765), hd(-.003, -.216, .805), hd(-.018, -.196, .842)]
    m.bone('ear.L', 'head', stem[0], hd(-.130, -.030, .940))
    m.add(strip_decal(limb(body, stem, r=[.015, .0125, .010], skin=Skin(DARK), bone='ear.L', tris=56, name='stem', voxel=.006)))
    m.add(leafy('leaf', stem[-1], (-.78, 1, .44), (-1, -.70, .04), .335, .083, .036, 'ear.L', DARK, 20, veins=3)[1])
    # 背上四片叶子：前面两大片往两边张成 V，后面两小片在背脊正中
    for i, (base, tip, face, w, th, bone) in enumerate([
            ((-.014, -.040, .455), (-.120, .185, .705), (-1, -.40, .15), .080, .026, 'spine2'),
            ((.018, -.052, .455), (.118, .052, .685), (1, -.40, .15), .060, .024, 'spine2'),
            ((0, .085, .455), (-.030, .330, .560), (-.80, -.10, .62), .055, .024, 'body'),
            ((0, .175, .425), (.012, .350, .470), (-.62, .10, .80), .036, .020, 'body')]):
        v = np.subtract(tip, base)
        m.add(leafy(f'sprig{i}', base, v, face, float(np.linalg.norm(v)), w, th, bone, DARK, (18, 17, 16, 12)[i], veins=3 if i < 2 else 2, bend=-6)[1])
    # 尾巴
    B = ['tail1', 'tail2', 'tail3', 'tail4']
    P = Path(TAIL); at = [P.at(f) for f in (0.04, .27, .52, .74, 1.)]
    for i, b in enumerate(B):
        m.bone(b, B[i - 1] if i else 'body', at[i], at[i + 1])
    p = _wrap_part('tail', *_tube_mesh([q[:3] for q in TAIL], [q[3] for q in TAIL], segs=9, samples=16, round_cap=0),
                   Skin(GREEN, tube_belly(MINT, P, [(0, (0, 0, -1)), (1, (0, 0, -1))], width=62)), bone='tail1')
    u = P.near(p.v)[0]; k = np.clip((u - .04) / .96 * 4 - .5, -.75, 3); w = {}
    for j, b in enumerate(['body'] + B):
        w[b] = np.clip(1 - np.abs(k - (j - 1)), 0, 1) if j else np.clip(-k / .5, 0, 1)
    w['tail1'] = np.maximum(w['tail1'], 0) * (k >= 0) + (1 - w['body']) * (k < 0)
    p.w, p.bone = w, None
    m.add(p)

    def life(cw):
        if cw.name == 'faint':
            return
        A = {'idle': (20, 14, 62, 74), 'walk': (17, 12, 14, 16), 'run': (13, 12, 14, 15), 'cast': (18, 16, 18, 18), 'attack': (18, 16, 18, 18),
             'happy': (18, 14, 16, 16), 'hit': (12, 10, 10, 10)}[cw.name]
        lag = (0, .25, .5, .75) if cw.name == 'idle' else (0, .7, 1.4, 2.0)

        def yaw(u):
            e = 1 if cw.name in ('idle', 'walk', 'run') else np.sin(np.pi * u)
            q = [np.sin(2 * np.pi * u - l) for l in lag]
            if cw.name == 'idle':                                                  # 摆到两边都停一停，尾梢卷起来；过中线的一刻整条是直的
                t = 2 * np.pi * u
                q = [np.tanh(1.5 * np.sin(t - l * abs(np.sin(t)))) / np.tanh(1.5) for l in lag]
            return [-np.radians(a) * v * e for a, v in zip(A, q)]
        level_swing(cw, B, yaw)
        no_leg_scale(cw)
        for f in range(1, cw.span + 2):
            s = np.sin(2 * np.pi * (f - 1) / cw.span)
            if cw.name in ('run', 'hit'):                                          # 身子前后颠的时候尾尖抬一点，不擦进地里
                add_turn(cw, 'tail2', f, (1, 0, 0), 3 if cw.name == 'run' else 3 * np.sin(np.pi * (f - 1) / cw.span))
            if cw.name == 'idle':
                add_turn(cw, 'tail1', f, (1, 0, 0), -4 * s * s)
                add_turn(cw, 'head', f, (0, 0, 1), 32 * np.sign(s) * abs(s) ** 1.6)
    clip_tweak(m, life)
    return tex_dense(m, {'body': 1.2, 'paw*': .42, 'stem': .5, 'sprig*': .8, 'leaf': .85, 'tail': .7})


def _sd(x, z, poly):
    from kit.paint import _sd_poly2d
    return _sd_poly2d(x.astype(np.float32), z.astype(np.float32), poly)
