# 野餐鼠：两条腿站着的灰褐老鼠（碎屑鼠长大了）——大圆耳粉内耳、张嘴笑、脖子上一条珊瑚红领巾打着结、
# 一只手挎着藤编野餐篮（红白格子布）、粉脚丫、带珊瑚色圆点和尾尖的长尾巴
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mon46 import on, damp, calm, lift_tail

FUR, DARK, CREAM, INK = '#a8857a', '#896358', '#fbefe2', '#472318'
PINK, CORAL, CORAL2, SEAM = '#ee937a', '#f5806a', '#d25d4c', '#8f3a2f'
WICK, WICK2, WICK3 = '#e0a158', '#a96b32', '#f2c27d'
# 脸上的浅色：两瓣眼圈，中间一道褐色鼻梁（腮帮子和下巴另有一块圆的，一直盖到领巾）
MASK = [(0, .70), (.12, .70), (.180, .735), (.188, .80), (.170, .855), (.135, .888), (.096, .892), (.062, .865),
        (.042, .82), (.018, .79), (0, .785)]
H, YAW = 1.065, np.radians(25)
RT, DP = np.array([np.cos(YAW), -np.sin(YAW), 0]), np.array([np.sin(YAW), np.cos(YAW), 0])     # 原画的横向、往画里的方向


def _q(s, z, d):
    """原画里的点（横 s、高 z，按身高算）→ 身上的点；d 是往后多深"""
    p = RT * (s - .49) * H + DP * d
    return (float(p[0]), float(p[1]), z * H)


TAIL = [(0, .13, .180), _q(.170, .160, .25), _q(.070, .225, .27), _q(.034, .355, .27), _q(.064, .485, .27),
        _q(.112, .590, .27), _q(.095, .680, .27), _q(.040, .735, .27), _q(-.018, .752, .27)]
RAD = [.076, .072, .064, .050, .042, .035, .028, .018, .009]
HAND = (-.214, -.268, .392)                     # 伸进提手里的那只手（怪兽自己的右手）
# 篮子：长方的，挂在右胯旁边；BA 长边方向（原画里往右）、BN 正面朝向
BC, BANG = np.array([-.212, -.272, 0]), np.radians(44)
BA, BN = np.array([np.cos(BANG), -np.sin(BANG), 0]), np.array([-np.sin(BANG), -np.cos(BANG), 0])


def round_ear2(m, at, dir, face, r, fur, inner, fold, line, rim, tris=200):
    """薄薄的圆耳朵（自用）：和同批的圆耳朵一样的画法，厚度和兜起来的弧度都减半，从侧面看是一片圆耳朵"""
    q = lambda pts: [(x * r, y * r) for x, y in pts]
    arc = [(.62, 1.22), (.36, 1.52), (-.06, 1.60), (-.44, 1.40), (-.60, 1.02), (-.52, .66), (-.30, .34)]
    e = Puff(q([(-.42, -.10), (-.90, .45), (-1, 1.02), (-.72, 1.70), (0, 2.0), (.72, 1.70), (1, 1.02), (.90, .45),
                (.42, -.10)]), at=at, dir=dir, face=face, thick=r * .30, rim=r * .12, cup=.24)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, r * 1.7), both=True)
    lay = [e.edge(rim, r * .09), e.fill(inner, q(arc + [(-.02, .26), (.40, .40), (.66, .80)]), sides='front'),
           e.fill(fold, q(arc + [(-.22, .64), (-.24, .98), (-.02, 1.26), (.30, 1.34)]), sides='front'),
           e.line(line, q(arc), r * .075, sides='front')]
    m.add(e.part('ear.L', Skin(fur, *lay), bone='ear.L', tris=tris), both=True)
    return e


def whisk(m, name, pts, r):
    """一对细胡须：三条棱的细管子，省面数"""
    m.add(strip_decal(_wrap_part(name, *_tube_mesh(pts, [r, r * .85, r * .2], segs=3, samples=5, round_cap=0), Skin(INK), line=.1,
                                 bone='head'), bins=4), both=True)


def _bk(P):
    """身上的点 → 篮子自己的坐标（沿长边、往正面、高）"""
    q = np.asarray(P, float) - BC
    return q @ BA, q @ BN, q[..., 2]


def gingham(s=.030):
    """红白格子：两个方向的条各深一档，交叉处最深"""
    def f(ctx, col):
        a, b, z = _bk(ctx.pos)
        i = (np.floor(a / s + .3) % 2).astype(int)
        j = (np.floor((b * .8 - z) / s) % 2).astype(int)
        C = np.array([rgb('#fff8f0'), rgb('#f3938a'), rgb('#dc3b41')], np.float32)
        return C[i + j]
    return f


def weave(ctx, col):
    """藤编：四面平平的，一行行错开的深色短针脚（横一针、竖一针）"""
    a, b, z = _bk(ctx.pos)
    side = np.abs(ctx.nrm @ BA) > np.abs(ctx.nrm @ BN)
    u = np.where(side, b, a)
    row = z / .034
    i = np.floor(row)
    f = row - i
    cell = u / .044 + .5 * (i % 2)
    g = cell - np.floor(cell)
    dash = (np.abs(f - .5) < .075) & (np.abs(g - .5) < .34)                 # 横针
    vert = (np.abs(g - .5) < .052) & (np.abs(f - .5) < .42) & (i % 2 == 0)   # 竖针
    out = np.where(side[:, None], np.array(rgb('#cc8a49'), np.float32), np.array(rgb(WICK), np.float32))
    out = np.where((dash | vert)[:, None], np.array(rgb('#6b3b1d'), np.float32), out)
    return out.astype(np.float32)


def hug(part, body, prims):
    """领巾只抄身子（不抄腮帮子）上最近几点的权重：低头、倒下时脑袋在领巾里转，领巾留在脖子根，不会被带进胸口"""
    k = np.isin(body.prim, prims)
    B = np.asarray(body.v, float)[k]
    W = {b: np.asarray(a, np.float32)[k] for b, a in body.w.items()}
    D = ((np.asarray(part.v, float)[:, None] - B[None]) ** 2).sum(2)
    i = np.argsort(D, 1)[:, :6]
    w = {b: a[i].mean(1) for b, a in W.items()}
    h = w.pop('head', None)
    if h is not None: w['spine2'] = w.get('spine2', 0) + h * .7; w['head'] = h * .3
    part.w = {b: a.astype(np.float32) for b, a in w.items() if a.max() > .002}
    part.bone = None
    return part


def stiff(part, body, at):
    """整块只抄身子上 at 旁边那一点的权重：结和两个角一起动，低头、挨打时结不会被扯进领巾里"""
    d = ((np.asarray(body.v, float) - np.asarray(at, float)) ** 2).sum(1)
    j = int(d.argmin())
    part.w = {k: np.full(len(part.v), float(a[j]), np.float32) for k, a in body.w.items() if a[j] > .002}
    part.bone = None
    return part


def box_rings(levels, r=.016, n=2):
    """圆角长方的一圈圈：levels = [(高, 半长, 半宽), …]，两头封口"""
    R = []
    for z, ha, hb in levels:
        ring = []
        for sa, sb, t0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
            for k in range(n):
                t = np.radians(t0 + 90 * k / (n - 1))
                ring.append(BC + BA * (sa * (ha - r) + r * np.cos(t)) + BN * (sb * (hb - r) + r * np.sin(t)) + [0, 0, z])
        R.append(ring)
    K = 4 * n
    V = np.array(R).reshape(-1, 3)
    F = [[i * K + j, i * K + (j + 1) % K, (i + 1) * K + (j + 1) % K, (i + 1) * K + j] for i in range(len(R) - 1) for j in range(K)]
    F += [list(range(K))[::-1], [(len(R) - 1) * K + j for j in range(K)]]
    if np.cross(BA, BN)[2] < 0: F = [f[::-1] for f in F]
    return V, F


def basket(m):
    V, F = box_rings([(.178, .090, .060), (.184, .098, .068), (.300, .119, .084)])
    m.add(Part('basket', V, F, Skin(WICK, weave), bone='arm.R', sharp=52))
    V, F = box_rings([(.296, .121, .086), (.302, .129, .094), (.328, .129, .094), (.334, .121, .086)])
    m.add(Part('rim', V, F, Skin(WICK3), bone='arm.R', sharp=52))
    # 布：盖在篮口上，正面垂下一大一小两个角
    V, F = box_rings([(.326, .117, .082), (.339, .113, .078), (.345, .08, .046)])
    m.add(Part('cloth', V, F, Skin('#fff8f0', gingham()), bone='arm.R', line=.4))
    P = lambda a, b, z: tuple(BC + BA * a + BN * b + [0, 0, z])
    for i, (a, w, ln, sk) in enumerate(((-.055, .060, .102, .012), (.072, .046, .080, .006))):
        flap = Puff([(-w, 0, 1), (w, 0, 1), (sk, ln, 1)], at=P(a, .098, .341), dir=tuple(BN * .04 + [0, 0, -1]),
                    face=tuple(BN), thick=.016, rim=.006)
        m.add(flap.part(f'flap{i}', Skin('#fff8f0', gingham()), bone='arm.R', tris=40))
    # 提手：从篮口两头拱到手上面
    arch = [P(-.074, .0, .315), P(-.072, .0, .41), P(-.044, .0, .460), P(0, .0, .476), P(.044, .0, .460), P(.072, .0, .41),
            P(.074, .0, .315)]
    h = m.add(strip_decal(_wrap_part('handle', *_tube_mesh(arch, .0155, segs=5, samples=11), Skin(WICK),
                                     bone='arm.R', line=.8), bins=60))
    u = np.arange(60) % 6                                     # 缠在提手上的藤：一圈深缝、一圈亮边
    h.img[:, u == 0, :3] = np.round(np.array(rgb('#7c4a24')) * 255)
    h.img[:, (u == 2) | (u == 3), :3] = np.round(np.array(rgb(WICK3)) * 255)


def build():
    m = Mon('picnicmouse', gait='biped', energy=1.0, tail_wag=.5, ear_soft=.5, habit='look', plant=True)
    m.bone('body', None, (0, .01, .16), (0, 0, .40))
    m.bone('spine2', 'body', (0, 0, .40), (0, -.02, .62))
    m.bone('head', 'spine2', (0, -.02, .62), (0, -.04, .97))
    m.bone('arm.L', 'spine2', (.175, -.03, .53), (.296, -.09, .34))
    m.bone('arm.R', 'spine2', (-.170, -.03, .53), HAND)
    m.bone('leg.L', None, (.150, .01, .18), (.190, -.04, 0), both=True)
    for i in (0, 1, 2):
        m.bone(f'tail{i+1}', 'body' if i == 0 else f'tail{i}', TAIL[(0, 2, 5)[i]], TAIL[(2, 5, 8)[i]])
    c = Clay(k=.048)
    # 梨形的身子：胯最宽，肩也不细
    c.bean([(.105, 0, 0), (.135, .16, .14), (.225, .236, .196), (.33, .228, .194), (.43, .208, .174),
            (.525, .180, .145), (.62, .140, .120), (.69, 0, 0)], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.04, .802), (.217, .195, .178), bone='head', name='head')
    c.ell((0, -.09, .740), (.218, .160, .118), bone='head', k=.045, name='cheeks')
    c.ell((0, -.192, .750), (.085, .084, .062), bone='head', k=.042, name='muzzle')
    c.ell((.168, -.012, .180), (.122, .134, .134), bone='leg.L', both=True, k=.03, crease=.3, name='thigh.L')
    c.tube([(.155, -.01, .16), (.194, -.03, .05)], r=[.074, .058], bone='leg.L', both=True, name='shin.L')
    FT, FA = (.080, .114, .043), np.radians(24)                 # 脚尖往外撇
    foot = lambda x, y, z: (.202 + x * np.cos(FA) - y * np.sin(FA), -.082 + x * np.sin(FA) + y * np.cos(FA), z)
    c.ell(foot(0, 0, .038), FT, rot=(0, 0, 24), bone='leg.L', both=True, k=.022, name='foot.L')
    parts = lambda *n: [c.prim_id(x) for x in n]
    fp = parts('head', 'cheeks', 'muzzle')
    feet = parts('foot.L', 'foot.R')
    toes = [[foot(d, -.086, .065), foot(d, -.106, .037), foot(d, -.096, .008)] for d in (-.023, .023)]
    skin = Skin(FUR,
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), back_cut=.1, prim=fp),
                patch(CREAM, shape='ell', c=(0, -.205, .712), r=(.262, .176, .108), prim=fp),
                patch(CREAM, shape='front', c=(0, 0, 0),
                      poly=smooth_poly([(0, .115), (.10, .135), (.152, .23), (.150, .36), (.118, .50), (.10, .62),
                                        (0, .66)], sym=True), back_cut=.04, prim=parts('torso')),
                patch('#f6e9e2', shape='front', c=(.085, 0, .932), r=(.026, .011), rot=(0, -20, 0), back_cut=.1, prim=fp),
                prim_color(feet, PINK), strokes(INK, toes, w=.0065, prim=feet))
    body = m.add(c.build('body', skin, tris=1300, face=False))
    face(m, body, style='bead', at=(0, -.225, .816), size=(.062, .084), gap=.101, iris='#8a5338', pupil='#36180f',
         rim=INK, mouth=None, cheek=None, nose=None, brow=None, skin_col=CREAM)
    nose, _ = c.surface((0, -.195, .770), (0, -1, .15))
    n = Clay(k=.02)
    n.ell((0, nose[1] + .008, nose[2]), (.031, .022, .019), bone='head')
    m.add(n.build('nose', Skin(PINK, patch('#ffc2ae', shape='front', c=(-.008, 0, nose[2] + .008), r=(.01, .005),
                                           depth=.05)), tris=84, voxel=.005, face=False)).line = 0
    m.add(face_draw(body, (0, -.27, nose[2]), [('oval', (0, 0, .0365, .0255), INK)], name='nosering'))      # 鼻子底下垫一圈墨线
    m.add(face_draw(body, (0, -.28, .708), [
        ('fill', [(-.052, .012), (-.02, .004), (0, .01), (.02, .004), (.052, .012), (.034, -.026), (0, -.042),
                  (-.034, -.026)], '#8c3b30'),
        ('oval', (0, -.027, .027, .012), '#f08c7c'),
        ('line', [(-.07, .026), (-.052, .01), (-.022, .003), (0, .012), (.022, .003), (.052, .01), (.07, .026)],
         .0068, INK),
        ('line', [(.052, .011), (.034, -.027), (0, -.043), (-.034, -.027), (-.052, .011)], .0058, INK),
        ('line', [(0, .012), (0, .032)], .005, INK)]))
    for i, (z0, z1, dy) in enumerate(((.752, .764, .0), (.728, .700, .004))):                        # 细细的两根，尖上往后弯一点
        P = [on(c, (0, -.10, z), (dx, dy2, 0)) for z, dx, dy2 in ((z0, .62, -1), ((z0 + z1) / 2 + .004, 1., -.62))]
        whisk(m, f'wsk{i}.L', [tuple(np.array(P[0]) + [0, -.001, 0]), (P[1][0] + .006, P[1][1] - .010, P[1][2]),
                                 (P[1][0] + .066, P[1][1] + .030 + dy, z1)], .0030)
    round_ear2(m, (.158, -.022, .862), (.84, .02, .54), (.26, -1, .04), .118, FUR, PINK, CORAL2, '#6b3426', '#c4a197', tris=180)
    # 手臂：右手（-X）弯到身前拎篮子，左手垂在身侧
    arm = Skin(FUR, gradient(PINK, axis=(0, 0, -1), lo=-.415, hi=-.398))
    armR = m.add(limb(body, [(-.150, -.02, .525), (-.232, -.085, .455), (-.232, -.185, .418), (HAND[0], HAND[1] + .03, .402)],
                      r=[.066, .056, .046, .042], bone='arm.R', skin=Skin(FUR), name='armR', tris=130))
    paw = Clay(k=.012)
    H0 = np.array(HAND)
    paw.ell(tuple(H0), (.042, .040, .042), bone='arm.R')
    for i in range(3):
        paw.ell(tuple(H0 + BA * (-.026 + .026 * i) + BN * .024 + [0, 0, -.034]), (.0150, .0150, .024), bone='arm.R', k=.006)
    m.add(paw.build('handR', Skin(PINK), tris=92, voxel=.0055, face=False, sym=False))
    m.add(limb(body, [(.150, -.02, .53), (.244, -.045, .455), (.292, -.075, .375)], r=[.066, .054, .043],
               bone='arm.L', skin=arm, name='armL', tris=120))
    fing = Clay(k=.012)
    fing.ell((.299, -.085, .360), (.040, .040, .044), bone='arm.L')
    for i in range(3):
        fing.ell((.277 + .024 * i, -.105, .324), (.0140, .017, .023), bone='arm.L', k=.007)
    m.add(fing.build('handL', Skin(PINK), tris=96, voxel=.0055, face=False, sym=False))
    # 领巾：绕脖子一圈，前面一个结、两条垂下来的角；权重照身子抄
    # 厚厚的两层：下面一圈往前垂到结里，上面一圈是翻出来的边
    sc = Clay(k=.012)
    CY = -.022
    # 从颈侧斜着往下收到正前的结里（照原画是个 V 字，不是平平一圈），越靠近结越窄
    TT = np.linspace(0, 2 * np.pi, 17)
    vee = lambda t: np.maximum(0, np.cos(t)) ** 3
    ring = lambda rx, ry, z0, dz, dv: [(rx * np.sin(t), CY - ry * np.cos(t), z0 - dz * np.cos(t) - dv * vee(t)) for t in TT]
    sc.tube(ring(.186, .158, .614, .046, .016), r=[.045 - .012 * float(vee(t)) for t in TT], bone='spine2', name='ring')
    sc.tube(ring(.180, .154, .656, .042, .022), r=[.035 - .008 * float(vee(t)) for t in TT], bone='spine2', crease=.35, name='ring2')
    front = on(c, (0, -.02, .565), (.1, -1, 0))
    kx, ky = .040, min(front[1], CY - .158 - .030) - .010
    K, KR = np.array([kx, ky, .560]), np.array([.036, .031, .033])

    def turn(P):
        """绕脖子转到哪（正前是 0）"""
        return np.arctan2(P[:, 0] - kx * .6, -(P[:, 1] - CY))

    def fold(P):
        """布的褶：从颈侧斜着收进结里"""
        a = np.abs(turn(P))
        return P[:, 2] - (.614 - .046 * np.cos(a) - .016 * vee(a)) - .016 * np.sin(1.5 * a)

    scarf = m.add(sc.build('scarf', Skin(CORAL, contour_lines(SEAM, fold, [-.020], w=.0030,
                                                              keep=lambda P: (np.abs(turn(P)) < 1.25) & (np.abs(turn(P)) > .3)),
                                         contour_lines(SEAM, fold, [.008], w=.0030, keep=lambda P: np.abs(turn(P)) < 2.3)),
                           tris=280, voxel=.008, face=False, sym=False))
    hug(scarf, body, parts('torso'))
    # 结单独一块，和领巾的明暗不混
    kn = Clay(k=.01)
    kn.ell(tuple(K), tuple(KR), bone='spine2', name='knot')
    knot = m.add(kn.build('knot', Skin(CORAL, strokes(
        SEAM, [[(kx - .012, ky - .03, .589), (kx - .006, ky - .032, .574), (kx - .008, ky - .032, .560)],
               [(kx + .012, ky - .03, .587), (kx + .013, ky - .032, .575)]], w=.0028, both=False)),
        tris=72, voxel=.006, face=False, sym=False))
    stiff(knot, body, K)
    # 两条垂下来的角：各是一片尖叶子，中间分开露出肚皮
    leaf = [(-.018, -.012), (.018, -.012), (.037, .040), (.033, .078), (.002, .122, 1), (-.031, .078), (-.036, .040)]
    for i, (dx, ang) in enumerate(((-.016, -.46), (.018, .52))):
        t = Puff(leaf, at=(kx + dx, ky + .004, .538), dir=(np.sin(ang), -.12, -np.cos(ang)), face=(.05, -1, .2),
                 thick=.024, rim=.008, size=1.06)
        p = m.add(t.part(f'end{i}', Skin(CORAL, t.edge(CORAL2, .007), t.line(SEAM, [(.0, .0), (.006, .03), (.003, .062)],
                                                                            .0036, sides='front')),
                         bone='spine2', tris=64))
        stiff(p, body, K)
    basket(m)
    path = Path(TAIL)
    rng = [(.09, -.5), (.15, 1), (.23, -.3), (.31, .7), (.39, -.6), (.46, .3), (.53, -.2)]
    dots = []
    for f, side in rng:
        p = np.array(path.at(f)[:3])
        r = float(np.interp(f, np.linspace(0, 1, 9), RAD))
        for d in ((side * .6, 1, .2), (-side * .7, -1, .1)):
            u = unit(np.array(d))
            dots.append(tuple(p + u * r) + (r * .52,))
    m.add(limb(body, TAIL, r=RAD, bones=['tail1', 'tail2', 'tail3'], tris=300, name='tail', voxel=.0075,
               skin=Skin(FUR, spots(PINK, dots, both=False),
                         tip('#f0806a', start=.582, soft=.004, by='axis', axis=(0, 0, 1), lo=0, hi=1.0),
                         tip(PINK, start=.628, soft=.004, by='axis', axis=(0, 0, 1), lo=0, hi=1.0),
                         contour_lines(INK, lambda p: p[:, 2], [.582, .628], w=.0060))))
    tex_dense(m, {'ear*': .8, 'tail': .72, 'nose': .6, 'flap*': .8, 'hand*': .5, 'arm*': .6, 'end*': .6})

    def gentle(cw):
        # 拎着篮子的手只轻轻晃，篮子不会甩进肚子里
        keep = {'idle': .3, 'walk': .3, 'run': .3, 'attack': .3, 'happy': .10}.get(cw.name, .12)
        damp(cw, 'arm.R', keep)
        out = {'walk': -9, 'run': -14, 'happy': 12, 'attack': -16, 'idle': -3}.get(cw.name, 0)
        side = {'walk': -12, 'run': -12, 'happy': -8, 'idle': -5}.get(cw.name, 0)
        for f in range(1, cw.span + 2):
            u = (f - 1) / cw.span
            k = 1. if cw.name in ('walk', 'run', 'idle') else max(0., min(1., u * 8, (1 - u) * 4))
            add_turn(cw, 'arm.R', f, (1, 0, 0), out * k)
            add_turn(cw, 'arm.L', f, (0, 1, 0), side * k)
    calm(m, {'cast': {'head': .5}, 'faint': {'head': .45, 'spine2': .5}, 'attack': {'head': .6, 'spine2': .75}})
    lift_tail(m, {'hit': 8})
    return clip_tweak(m, gentle)
