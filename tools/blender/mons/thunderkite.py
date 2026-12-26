# 雷暴鸢：戴飞行镜、皱着眉的黄色小鸢，套着一只蓝骨架的方风筝身子，两扇风筝翅膀上挂着黄云蓝云，身后拖着打蝴蝶结的彩带
# 和前一阶段的小电风筝一家：同样的明黄配天蓝骨架、橙嘴、蝴蝶结尾带
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mon33 import *
from mons import _mon_oldb as ob

YEL, LIT, DEEP = '#ffcf30', '#ffe058', '#e29e1c'
BLUE, BLUEHI, BLUELO = '#3b97dc', '#6bbcf4', '#2368a8'
INK, LEG, BROWN = '#3b2718', '#f7ae1c', '#8a6640'
STEEL, STEELHI, GLASS = '#6f7a88', '#9aa8b8', '#9fd3ea'

TOP = [(.215, -.165, .67), (.215, .17, .67), (-.215, .17, .67), (-.215, -.165, .67)]
BOT = [(.176, -.085, .240), (.176, .165, .240), (-.176, .165, .240), (-.176, -.085, .240)]

ROOT = np.array((.236, .03, .585))
DW = unit((1, .10, .02))
FW = unit((.10, -1, 0))
# 翅膀在自己平面里：(往外, 往上)。照原画：上角比头顶还高，外边和下边往里凹（布绷在两根杆子之间）
A0, A1, A2, A3, A4 = (.012, .045), (.130, .376), (.458, .226), (.335, -.045), (.012, -.080)



def tail_pts(L):
    """照原画量的飘带：(画上的横坐标, 高, 离身后多远) → 身上的点"""
    return [((u - .595 - .5 * y) / .866, y, (z - .02) * 1.02 - .087 * y) for u, z, y in L]


TAILS = [('#ffd23a', tail_pts([(.800, .330, .125), (.860, .285, .175), (.920, .215, .205), (.985, .197, .225), (1.025, .245, .235), (1.045, .330, .24), (1.073, .398, .24), (1.115, .415, .24),
                               (1.150, .385, .238), (1.170, .335, .235), (1.180, .290, .235)])),
         ('#fbc832', tail_pts([(.795, .280, .115), (.822, .190, .165), (.878, .128, .215), (.945, .115, .240), (.988, .148, .245), (1.004, .205, .236)])),
         ('#ffd23a', tail_pts([(1.106, .215, .262), (1.138, .290, .262), (1.166, .362, .262), (1.206, .400, .262), (1.246, .384, .262), (1.268, .335, .262), (1.282, .280, .262)])),
         (BLUE, tail_pts([(.800, .310, .115), (.860, .220, .175), (.920, .138, .230), (1.000, .098, .270), (1.065, .122, .288), (1.105, .190, .290), (1.145, .250, .288), (1.200, .270, .284), (1.244, .236, .280),
                          (1.234, .180, .276), (1.180, .134, .272), (1.112, .132, .268)]))]


def wpt(u, v, y=0.):
    """翅膀平面里的点 → 身上的位置（+X 那扇）"""
    return ROOT + DW * u + np.array((0, 0, v)) + FW * y


def weigh_wing(p):
    u = (np.asarray(p.v) - ROOT) @ DW
    t = smoothstep(.13, .28, u).astype(np.float32)
    p.w, p.bone = {'wing.L': 1 - t, 'wing.tipL': t}, None
    return p


def blue_rod(name, a, b, r, bone, n=4):
    return rod(name, seg(a, b, n), r, Skin(BLUE, gradient(BLUEHI, axis=(0, 0, 1), lo=.75, hi=1.0), shade=.3), bone,
               segs=4, samples=n, line=.8, round_cap=0)


def box(m):
    # 每一面被交叉撑分成四块布：上下两块亮，左右两块深一档
    V = np.array(TOP + BOT, float); ctr = [(V[[i, (i + 1) % 4, i + 4, (i + 1) % 4 + 4]]).mean(0) for i in range(4)]
    V = np.vstack([V, ctr, [(0, -.02, .67)]]); T0, T1 = [], [[7, 6, 5, 4]]          # 顶上那块布中间多一个点，头坐在上面
    for i in range(4):
        j = (i + 1) % 4; c = 8 + i
        for a, b, L in ((i, j, T0), (j + 4, i + 4, T0), (j, j + 4, T1), (i + 4, i, T1)):
            f = [a, b, c]; n = np.cross(V[b] - V[a], V[c] - V[a]); L.append(f if n @ (V[c] - (0, 0, V[c][2])) > 0 else f[::-1])
    f = T1[0]
    if np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]])[2] > 0: f.reverse()
    for i in range(4):
        f = [i, (i + 1) % 4, 12]; T1.append(f if np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]])[2] > 0 else f[::-1])
    for k, (L, c, hi, lo) in enumerate(((T0, '#f3b933', '#ffe254', '#e6a92c'), (T1, '#eaae2c', '#fccb32', '#db9d24'))):
        for q in flat_mesh(f'box{k}', V, L, c, hi=hi, lo=lo, light=(-.25, -.75, .6), up=.55, down=.10, bone='body', sharp=10, line=0.):
            m.add(q)
    edges = [(TOP[i], TOP[(i + 1) % 4]) for i in range(4)] + [(BOT[i], BOT[(i + 1) % 4]) for i in range(4)]
    for i, (a, b) in enumerate(edges):
        m.add(blue_rod(f'edge{i}', a, b, .025, 'body', 2))
    for i in range(4):
        m.add(blue_rod(f'post{i}', TOP[i], BOT[i], .025, 'body', 2))
    # 前后左右四面各一个交叉撑
    for i in range(4):
        j = (i + 1) % 4
        for k, (a, b) in enumerate([(TOP[i], BOT[j]), (TOP[j], BOT[i])]):
            o = np.array([(1, 0, 0), (0, 1, 0), (-1, 0, 0), (0, -1, 0)][i], float) * .005
            m.add(rod(f'x{i}{k}', seg(np.array(a, float) + o, np.array(b, float) + o, 2), .020, Skin(BLUE, shade=.2), 'body', segs=4, samples=2, line=1.15, round_cap=0))


LOBES = [(-.70, -.10, .29), (-.36, .13, .31), (.04, .30, .36), (.44, .10, .31), (.74, -.12, .27)]      # 顶上五个鼓包，高低大小都不一样


def cloud(name, at, size, col, hi, lo, tris, deep=1.0, flip=1):
    """一朵圆鼓鼓的小云：五个圆球挤在一起，底下削平；骑在翅膀面上，前后两面都看得见。两个球中间的沟画一道短线"""
    c = Clay(k=.065 * size)                                    # 沟留得深一点，圆球一颗一颗看得清
    at = np.asarray(at, float); B = []
    for dx, dz, r in LOBES:
        q = at + DW * dx * size * flip + np.array((0, 0, dz * size)); B.append((*q, r * size))
        c.ell(tuple(q), (r * size, r * size * .74 * deep, r * size), bone='wing.L', name=f'c{dx}')
    c.ell(tuple(at - (0, 0, .06 * size)), (.72 * size, .24 * size * deep, .26 * size), bone='wing.L', name='mid')
    z0 = at[2] - size * .32
    under = Clay(k=0)
    under.box((at[0], at[1], z0 - .1), (size * 1.3, .4, .1), round=.004, bone='wing.L')
    c.sub(under, k=.10 * size)
    B = np.array(B)

    def tone(ctx, base):
        P = np.asarray(ctx.pos, float); u = (P - at) @ DW * flip / size; z = (P[:, 2] - at[2]) / size
        k = smoothstep(-.10, -.13, z - .05 * np.cos(u * 7.5)); g = smoothstep(.16, .20, z + .10 * np.cos(u * 8.) - .10 * (1 - u * u))
        c1 = mix(mix(base, hi, (g * .8)[:, None]), lo, k[:, None])
        return c1
    p = c.build(name, Skin(col, tone, shade=.15), tris=int(tris * 1.45), face=False, voxel=max(.0038, size * .042), sym=False)
    d = np.sort(np.linalg.norm((p.v[:, None] - B[None, :, :3]), axis=2) - B[None, :, 3], 1)
    p.line = .25 + .75 * smoothstep(.02 * size, .16 * size, d[:, 1] - d[:, 0])
    return p


def wing(m):
    mid = wpt(.205, .055)
    m.bone('wing.L', 'body', ROOT, mid, both=True)
    m.bone('wing.tipL', 'wing.L', mid, wpt(*A2))
    m.bone('wing.tipR', 'wing.R', mx(mid), mx(wpt(*A2)))
    outline = [(A0[1], A0[0], 1), (.205, .086), (A1[1], A1[0], 1), (.322, .305), (A2[1], A2[0], 1), (.106, .376), (A3[1], A3[0], 1), (-.022, .225), (-.028, .080), (A4[1], A4[0], 1)]
    s = Puff([(-q[0],) + tuple(q[1:]) for q in outline], at=ROOT, dir=tuple(DW), face=tuple(FW), thick=.022, rim=.006)
    c = (-.106, .215, 1)                                        # 两根杆子交叉的地方
    q = lambda a: (-a[1], a[0], 1)
    sk = Skin('#fcc428', s.fill('#ffdd4c', [q(A0), q(A1), c]), s.fill('#ffd239', [q(A1), q(A2), c]),
              s.fill('#eeae22', [q(A0), c, q(A3), (.022, .225), (.028, .080), q(A4)]), s.fill('#f6bb28', [c, q(A2), (-.106, .376), q(A3)]), shade=.2)
    parts = [weigh_wing(plate(s, 'wing.L', sk, bone='wing.L', eps=.0016, grid=.11, maxseg=.13))]
    # 蓝杆子只有上边、里面那根斜撑和交叉的一根；外边和下边是布，没有杆子
    top = [wpt(*A1), wpt(.305, .322), wpt(*A2)]
    parts.append(weigh_wing(blue_rod('wframe0.L', wpt(*A0), wpt(*A1), .022, 'wing.L', 2)))
    parts.append(weigh_wing(rod('wframe1.L', top, .022, Skin(BLUE, gradient(BLUEHI, axis=(0, 0, 1), lo=.75, hi=1.0), shade=.3), 'wing.L', segs=4,
                                samples=4, line=.8, round_cap=0)))
    parts.append(weigh_wing(blue_rod('wx0.L', wpt(*A1), wpt(*A3), .016, 'wing.L', 3)))
    parts.append(weigh_wing(blue_rod('wx1.L', wpt(*A0), wpt(*A2), .016, 'wing.L', 4)))
    for p in parts:
        add_lr(m, p)

    Y_ = ('#ffdb4a', '#fff0a0', '#eeb02a')
    B_ = ('#469fe2', '#83c8f8', '#2f7cc4')
    # +X 那扇（原画右边）云多一点，另一扇少一点
    for name, u, v, size, c3, y, n in [('cy_big.L', .402, .182, .152, Y_, .012, 300), ('cy_small.L', .125, .108, .070, Y_, .024, 150),
                                       ('cb_top.L', .066, .268, .064, B_, .010, 150), ('cb_low.L', .140, -.072, .100, B_, .018, 220),
                                       ('cb_tip.L', .390, .010, .070, B_, -.012, 140)]:
        m.add(weigh_wing(cloud(name, wpt(u, v, y), size, *c3, n)))
    for name, u, v, size, c3, y, n in [('cy_big.R', .405, .170, .160, Y_, .012, 300), ('cb_low.R', .170, -.066, .108, B_, .015, 220)]:
        p = weigh_wing(cloud(name, wpt(u, v, y), size, *c3, n, flip=-1)).mirrored(name=name)
        p.w = {b.replace('.L', '.R').replace('tipL', 'tipR'): a for b, a in p.w.items()}
        m.add(p)
    # 身子左后方探出来的一朵小黄云
    p = cloud('cloud_back', (-.298, .11, .335), .102, *Y_, 150, deep=1.3)
    p.w, p.bone = None, 'body'
    m.add(p)


HC, HR = np.array((0, -.036, .840)), np.array((.142, .136, .139))       # 头：圆滚滚一颗球，比箱子窄，下巴埋进箱子里


def on_head(a, z, out=0.):
    """头皮上的一点：绕着头转 a（0 = 正前），高度 z"""
    k = math.sqrt(max(0., 1 - ((z - HC[2]) / HR[2]) ** 2))
    return np.array((HC[0] + (HR[0] * k + out) * math.sin(a), HC[1] - (HR[1] * k + out) * math.cos(a), z))


def goggles(m, head):
    # 皮带：贴着头皮绕一整圈，前头高、后脑勺低一点，那撮毛在它上面，不断开
    m.add(rod('strap', [on_head(a, .882 + .034 * math.cos(a), .004) for a in np.linspace(0, 2 * math.pi, 25)],
              .016, Skin(BROWN, shade=.3), 'head', segs=4, samples=14, round_cap=0, ry=.0080, up=(0, 0, 1)))
    for s in (1, -1):
        o = on_head(s * .53, .922, .012)
        n = unit((s * .42, -1, .50))
        a = unit(np.cross(n, (0, 0, 1)))
        b = np.cross(a, n)
        ring = [o + (a * math.cos(t) * .048 + b * math.sin(t) * .038) for t in np.linspace(0, 2 * math.pi, 13)]
        t_ = 'L' if s > 0 else 'R'
        m.add(rod('rim.' + t_, ring, .0100, Skin(STEEL, gradient(STEELHI, axis=tuple(b), lo=float(o @ b) + .010, hi=float(o @ b) + .034), shade=.2), 'head', segs=4,
                  samples=13, round_cap=0))
        # 镜片：淡蓝，斜斜一道白反光（照原画，两片都是左上到右下）
        k = 12; T = np.linspace(0, 2 * math.pi, k + 1)[:-1]
        V = np.array([o + a * math.cos(t) * .046 + b * math.sin(t) * .036 + n * .002 for t in T] + [o + a * math.cos(t) * .026 + b * math.sin(t) * .020 + n * .011 for t in T] + [o + n * .013])
        F = [[i, (i + 1) % k, k + (i + 1) % k, k + i] for i in range(k)] + [[k + i, k + (i + 1) % k, 2 * k] for i in range(k)]
        f = V[F[0]]
        if np.cross(f[1] - f[0], f[2] - f[0]) @ n < 0: F = [x[::-1] for x in F]
        X1 = unit(np.array((1., 0, 0)) - n * n[0]); Z1 = np.cross(n, X1) * (1 if np.cross(n, X1)[2] > 0 else -1)

        def gloss(ctx, col, o=o, X1=X1, Z1=Z1):
            q = np.asarray(ctx.pos, float) - o; w = q @ X1 * .80 + q @ Z1 * .60
            k1 = aa_mask(np.abs(w + .004) - .0075, .0012); k2 = aa_mask(np.abs(w - .017) - .0028, .0012)
            return mix(mix(col, '#7fbfe0', smoothstep(-.004, -.034, q @ Z1)[:, None]), '#ffffff', (np.maximum(k1, k2) * .92)[:, None])
        m.add(Part('glass.' + t_, V, F, skin=Skin(GLASS, gloss, shade=0.), bone='head', keep=True, line=0., glow=.35, dense=1.6, n=np.array([unit(n * 1. + (v - o) * 12) for v in V]), uv=np.full((len(V), 2), .5)))
    m.add(rod('bridge', [on_head(.13, .927, .010), on_head(0, .929, .014), on_head(-.13, .927, .010)], .0095, Skin(BROWN), 'head', segs=4, samples=3, round_cap=0))


def bow(name, at, side, along, col, dark, bone, w=.042):
    """一只蝴蝶结：左右两个圆鼓鼓的结耳、中间一个疙瘩、底下两条短尾巴，合成一个零件"""
    fr = unit(np.cross(side, along))
    fr = fr if fr[1] < 0 else -fr
    q = lambda x, y, z=0.: at + side * x * w + along * y * w + fr * z
    P = []
    for s in (-1, 1):                                   # 结耳：从疙瘩里出来细细的，到外头圆起来
        P.append(([q(s * .10, 0, .006), q(s * .48, .02, .010), q(s * .84, .02, .008), q(s * 1.02, .0, .004)], [.006, .011, .010, .005], [.007, .019, .023, .012], 5, 4))
        P.append(([q(s * .12, .08, .002), q(s * .46, 1.02, .001)], [.004, .003], [.006, .010], 4, 2))
    P.append(([q(-.24, 0, .010), q(.24, 0, .010)], [.012, .012], [.013, .013], 5, 2))
    V, F, U, n = [], [], [], 0
    for i, (pts, a, b, k, sm) in enumerate(P):
        v, f, uv = _tube_mesh(pts, a, b, segs=k, samples=sm, up=tuple(fr), round_cap=0)
        V.append(v); F += [[int(j) + n for j in t] for t in f]; n += len(v); u = np.array(uv, float)
        u[:, 0] = (.02 + .30 * u[:, 0]) if i % 2 == 0 and i < 4 else (.45 if i < 4 else .8); U.append(u)

    def tone(ctx, c0):
        u = np.asarray(ctx.uv[:, 0], float); return mix(c0, dark, (np.maximum(smoothstep(.16, .04, u), ((u > .4) & (u < .6)) * .55) * (u < .7))[:, None])
    p = _wrap_part(name, np.vstack(V), F, np.vstack(U), Skin(col, tone, shade=.2), bone=bone, line=.75)
    return strip_decal(p, bins=16)


def ribbons(m):
    m.bone('tail1', 'body', (.04, .12, .29), (.30, .27, .12))
    m.bone('tail2', 'tail1', (.30, .27, .12), (.55, .25, .36))
    for i, (col, pts) in enumerate(TAILS):
        L = float(np.linalg.norm(np.diff(np.array(pts), axis=0), axis=1).sum())
        p = tape(f'ribbon{i}', pts, .031, .010, Skin(col, shade=.3), 'tail1', samples=max(9, int(round(L / .042))))
        t = smoothstep(.22, .42, p.v[:, 0]).astype(np.float32)
        p.w, p.bone = {'tail1': 1 - t, 'tail2': t}, None
        m.add(strip_decal(p, bins=8))
    # 六只蝴蝶结：(哪条飘带, 走到百分之几, 颜色)
    for i, (k, u, col) in enumerate([(0, .50, '#ffd23a'), (0, .93, BLUE), (2, .84, '#ffd23a'), (3, .53, '#ffd23a'), (3, .815, BLUE), (0, .285, BLUE)]):
        q = catmull(np.array(TAILS[k][1], float), 101); j = int(round(u * 100)); at = q[j] + (0, -.007, 0)
        t = unit(q[min(j + 1, 100)] - q[max(j - 1, 0)]); side = unit(np.cross(t, (0, -1, 0)))
        if t[2] > 0: t = -t                             # 两条短尾巴朝下
        if i == 5: at = at + (0, 0, .040); side, t = unit(np.array((.8, 0, .6))), unit(np.array((.6, 0, -.8)))
        m.add(bow(f'bow{i}', at, side, t, col, '#dc9a16' if col != BLUE else BLUELO, 'tail2' if at[0] > .32 else 'tail1'))


def kite_eye(side=1, size=128):
    """原画的眼睛：深棕大眼珠，上面让皱着的眼皮斜斜压掉一截，靠嘴那边一大颗白亮点，底下一弯浅棕"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=4)
    s = 1. if side >= 0 else -1.
    cut, slope = .30, .42
    eye = cv.sub(cv.sd_ellipse(0, 0, .84, .87), -cv.sd_halfplane(0., cut, -s * slope, 1.), k=.03)
    cv.fill(eye, '#321a0f')
    cv.push_clip(eye)
    cv.fill(cv.sd_ellipse(s * .04, -.54, .54, .27), '#8a5836', soft=.03)
    cv.fill(cv.sd_ellipse(-s * .27, -.10, .25, .29), '#ffffff')
    cv.fill(cv.sd_ellipse(s * .36, -.22, .10, .09), '#ffffff')
    cv.pop_clip()
    y = lambda x: cut + s * slope * x
    cv.stroke_curve([(-.92, y(-.92)), (0., y(0.)), (.92, y(.92))], INK, w0=.17, w1=.17, taper=.25, samples=16)
    return cv.render()


def build():
    m = Mon('thunderkite', gait='bird', attack_style='wing', energy=.9, heaviness=1.05, habit='look', wing_speed=.8,
            tail_wag=.6, plant=True, level_feet=True, tex_size=512)
    m.bone('body', None, (0, 0, .25), (0, 0, .66))
    m.bone('head', 'body', (0, -.02, .67), (0, -.03, .98))
    m.bone('leg.L', None, (.100, .070, .26), (.114, .062, 0), both=True)

    box(m)

    c = Clay(k=.045)
    c.ell(tuple(HC), tuple(HR), bone='head', name='head')
    c.ell((0, -.036, .790), (.144, .138, .126), bone='head', k=.03, name='chin')
    skin = Skin('#ffd232', patch('#ffe25a', c=(0, -.14, .81), r=(.115, .10, .085), soft=.03),
                gradient('#f4b424', axis=(0, 0, -1), lo=-.72, hi=-.67), shade=.3)
    head = m.add(c.build('body', skin, tris=440, face=False, voxel=.007))
    # 后脑勺三撮短毛，都往后倒；根部埋在头里、不描边
    t = Clay(k=.012)
    for at, to, rr in [((0, .020, .945), (0, .172, .966), .040), ((.048, .035, .925), (.084, .158, .930), .036), ((-.048, .035, .925), (-.084, .158, .930), .036)]:
        t.tube([at, np.array(at) * .45 + np.array(to) * .55 + (0, 0, .010), to], r=[rr, rr * .66, .004], bone='head', name=f'tuft{at[0]}')
    t = t.build('tuft', Skin('#ffd232', shade=.1), tris=130, face=False, voxel=.006)
    t.bone, t.w = 'head', None
    e = np.linalg.norm((t.v - HC) / HR, axis=1); t.line = smoothstep(1.02, 1.16, e) * smoothstep(-.35, .05, t.n[:, 2]) * .95 + .02      # 朝下的一面不描，从背后看不会像一道弯弯的线
    m.add(t)
    face(m, head, style='bead', at=(0, -.17, .829), size=(.050, .060), gap=.066, iris='#8a5a36', pupil='#3a1e10', rim=INK,
         mouth=None, cheek=None, skin_col='#ffd232')
    eyes_paint(m, kite_eye)
    for s in (1, -1):
        m.add(face_draw(head, (s * .066, -.17, .864), [('line', [(-s * .034, -.007), (s * .031, .012)], .0105, INK)],
                        name='brow' + ('L' if s > 0 else 'R')))
    for q in m.parts:                       # 脸上贴片透明的地方按头的皮来烤（不然会烤成骨架的蓝色）
        if q.img is not None:
            q.skin = head.skin
    sink_rim([q for q in m.parts if q.img is not None], .002)
    # 小小的橙嘴：上喙圆圆往下勾一点，下喙短；嘴缝和鼻孔是画上去的深色细线
    b = Clay(k=.006)
    b.ell((0, -.169, .806), (.038, .036, .027), bone='head', k=.006)
    b.tube([(0, -.184, .805), (0, -.208, .797), (0, -.213, .781)], r=[.026, .017, .004], bone='head', k=.010, name='hook')
    b.ell((0, -.164, .780), (.027, .030, .015), bone='head', k=.004, name='jaw')

    def seam(ctx, col):
        P = np.asarray(ctx.pos, float); ax = np.abs(P[:, 0]); zl = .7860 + .30 * np.maximum(ax - .006, 0); on = P[:, 1] < -.14
        col = mix(col, '#e8860f', (aa_mask(P[:, 2] - zl, .001) * on)[:, None])
        col = mix(col, INK, (aa_mask(np.abs(P[:, 2] - zl) - .0026, .0012) * on)[:, None])
        return mix(col, '#8a4a10', (aa_mask(np.hypot((ax - .013) / 1.5, .001 + P[:, 2] - .817) - .0030, .0010) * (P[:, 1] < -.18))[:, None])
    q = b.build('bill', Skin('#ffa31f', gradient('#ffc043', axis=(0, 0, 1), lo=.809, hi=.827), seam, shade=.2), tris=220, face=False, voxel=.0045, sym=True)
    q.bone, q.w = 'head', None; m.add(q)
    goggles(m, head)
    wing(m)

    # 毛茸茸的大腿和鸟爪
    for s, t_ in ((1, 'L'), (-1, 'R')):
        d = Clay(k=.02)
        d.tube([(s * .094, .070, .27), (s * .104, .067, .180), (s * .108, .066, .145)], r=[.076, .056, .03], bone='leg.' + t_, name='thigh')
        m.add(d.build('thigh.' + t_, Skin('#fcc62a', gradient('#eaa41c', axis=(0, 0, -1), lo=-.19, hi=-.14), shade=.3), tris=80,
                      face=False, voxel=.009, sym=False))
    m.add(bird_foot((.118, .062, 0), size=.125, r=.024, leg=.11, leg_r=.025, knee=(.106, .066, .17), toes=3, spread=34,
                    back=True, yaw=10, claw='#fff0c4', col=LEG, claw_col='#fff0c4', bone='leg.L', tris=128, island=True,
                    name='foot.L'), both=True)
    ribbons(m)
    tex_dense(m, {'body': 1.2, 'thigh*': .5, 'foot*': .6, 'wing*': .8, 'c*': .7, 'edge*': .3, 'post*': .3, 'x*': .3, 'wx*': .3,
                  'wframe*': .3, 'strap': .35, 'rim*': .35, 'bill': 1.7, 'bridge': .3, 'box*': .5})
    moves(m)
    return ob.thin(m, deg=4, loc=.006, sc=.056)


WINGS = ['wing.L', 'wing.R', 'wing.tipL', 'wing.tipR']


def moves(m):
    def flyer(lean, lift0, amp, beats, sweep):
        def fn(p, u):
            t = 2 * math.pi * u
            b = beats * t
            ln = lean + 3 * math.sin(t)
            p.lean(ln, (0, 0, .5))
            p('head', (X, -ln * .85 - 2 * math.sin(t - .7)))
            fore = level(Y, ln)                                # 世界里的前后轴（身子已经趴下去了）
            for k, s in (('L', 1), ('R', -1)):
                d0, n0 = (DW, FW) if s > 0 else (mx(DW), mx(FW))
                # 翅膀真的摊平：正面朝天，上角往后掠，不挡头；前缘微微抬起
                ax, an = aim(d0, n0, level((s, sweep, .03), ln), level((0, .20, .98), ln))
                p.rad('wing.' + k, (ax, an), (fore, -s * math.radians(lift0 + amp * math.sin(b))))
                p('wing.tip' + k, (fore, -s * (amp * .55 * math.sin(b - 1.1) if amp else 2 * math.sin(t))))
                p('leg.' + k, (X, 58 + 8 * math.sin(t - 1 + s * .5)))
            # 彩带抵掉身子的前倾，平平地拖在后面，左右轻轻摆
            p('tail1', (level(Z, ln), 58 + 7 * math.sin(t)), (X, -ln + 42 + 4 * math.sin(t - .8)))
            p('tail2', (unit((.55, -.83, 0)), -30 + 6 * math.sin(t - 2)))
        return fn

    def tuck(p, u):
        t = 2 * math.pi * u
        for k, s in (('L', 1), ('R', -1)):
            p('wing.' + k, (Y, s * 9), (Z, s * (60 + 2 * math.sin(t))))
            p('wing.tip' + k, (Z, s * 12))
        p('tail1', (Z, 40), (X, 2 * math.sin(t)))

    def fix(cw):
        still(cw, WINGS)
        if cw.name == 'faint':                          # 往左边倒：压在底下的翅膀贴着箱子收平，飘带也转过来平铺在地上
            def down():
                for f in range(1, cw.span + 2):
                    u = (f - 1) / cw.span; k = ss((u - .05) / .45); p = P(cw, f)
                    p('wing.L', (Z, 78 * k)); p('wing.tipL', (Z, 10 * k)); p('wing.R', (Z, -50 * k), (Y, 8 * k)); p('wing.tipR', (Z, -14 * k))
                    p('tail1', (Z, 62 * k)); p('tail2', (Z, 4 * k))
            ob.keep_low(cw, down)
        if cw.name == 'hit':                            # 挨打往后仰，飘带跟着抬起来，不压进地里
            ob.bump(cw, 'tail1', X, [(0, 0), (.16, 16), (.42, 13), (.75, 4), (1, 0)])
        if cw.name in ('idle', 'walk', 'run', 'happy', 'cast', 'attack', 'hit'):
            hz = {'idle': 1, 'walk': 2, 'run': 2, 'happy': 3, 'cast': 2, 'attack': 1, 'hit': 1}[cw.name]
            amp = {'idle': 6, 'walk': 9, 'run': 18, 'happy': 30, 'cast': 26, 'attack': 30, 'hit': 16}[cw.name]
            for f in range(1, cw.span + 2):
                u = (f - 1) / cw.span
                t = 2 * math.pi * hz * u
                p = P(cw, f)
                for k, s in (('L', 1), ('R', -1)):
                    p('wing.' + k, (Y, -s * amp * math.sin(t)), (Z, -s * (amp * math.sin(math.pi * u) if cw.name in ('attack', 'cast') else 0)))
                    if cw.name not in ('idle', 'walk', 'hit'): p('wing.tip' + k, (Y, -s * amp * .6 * math.sin(t - 1)))

    return clips(m, {
        'fly': (24, True, 8, flyer(44, 3, 31, 1, .30), lambda u: .20 + .035 * math.sin(2 * math.pi * u + 2)),
        'glide': (48, True, 4, flyer(36, 8, 0, 1, .28), lambda u: .20 + .02 * math.sin(2 * math.pi * u)),
        'tuck': (30, True, 4, tuck, 0.),
    }, fix=fix)
