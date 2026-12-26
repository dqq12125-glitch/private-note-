# 茶林王。茶芽宝长大：颈子立起来、长吻、收腰、四条细高的腿和分瓣的蹄子；背上一块真的茶田，鹿角绕着青藤长叶。
# 身子照四面图的正面和侧面量（以前正面胖了三成、侧面胖了四成），颜色、脸和花纹照原画。
from kit import *
from kit.parts import _tube_mesh, _wrap_part
import math
from kit.motion import add_turn
from mons.teabud import short_steps, poly_sd
from mons._mon34 import thin_decals, unfold, limit
from mons._mon35 import eye_art, own_eyes, card
from mons._mon35b import bent_leg
from mons._ride43 import sink_rim, tidy, ride_skin
from mons._mon68b import grid_normals, outward
from mons.springdeer import feet

GREEN, DEEP, PALE, TAN, INK, TILT = '#468753', '#2c5d40', '#cfd5c9', '#a97a5f', '#33231f', 32
SOCK, HOOF, WOOD, HORN = '#6f4a42', '#4c312c', '#7d5142', '#b07d60'
SOIL, PATH, MOSS, LEAF = '#5f4137', '#a88a62', '#86a34a', '#5c9643'
TAIL = [(0, .237, .425), (.020, .300, .386), (.058, .354, .384), (.084, .376, .426), (.084, .360, .490)]
HY = -.306                                                                  # 头的中心在多前


def shoot(name, a, b, w, bone, col, tipcol='#8dbb54', face=(.63, -1, .35), sag=.16, small=False):
    """一片圆叶子：八个点的叶形，中脉折起来，正反两面都有"""
    a, b = np.array(a, float), np.array(b, float)
    d = b - a; L = np.linalg.norm(d); d = d / L
    u = unit(np.cross(d, face)); v = unit(np.cross(u, d))
    if small:                                                                                    # 茶苗的叶子小：六个点，沿中脉对折
        prof = [(0, 0), (.32, .94), (.68, .66), (1., 0), (.68, -.66), (.32, -.94)]
        F = [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 5)]
    else:
        prof = [(0, 0), (.20, .66), (.46, .82), (.76, .44), (1.14, 0), (.76, -.44), (.46, -.82), (.20, -.66)]
        F = [(i, (i + 1) % 8, 8) for i in range(8)]
    n = len(prof)
    rim = [a + d * L * t + u * w * s - v * w * sag * (2 * s * s) for t, s in prof]
    mid = a + d * L * .5
    V = np.array(rim + ([] if small else [mid + v * w * .22]))
    if np.cross(V[F[0][1]] - V[F[0][0]], V[F[0][2]] - V[F[0][0]]) @ v < 0:
        F = [f[::-1] for f in F]
    k = len(V)
    V2 = np.vstack([V, V if small else rim + [mid - v * w * .22]])                                # 背面自己一层，法线朝后
    # 小叶子：正面沿中脉折成屋脊，背面是一块平底，合起来是个封口的薄片，不会两层打架
    B = [(0, 1, 5), (1, 2, 5), (2, 4, 5), (2, 3, 4)] if small else F
    if small and np.cross(V[1] - V[0], V[5] - V[0]) @ v < 0:
        B = [f[::-1] for f in B]
    F = F + [tuple(i + k for i in f[::-1]) for f in B]
    out = [unit((p - mid) * .8 + 1e-6) for p in V]
    N = np.vstack([[unit(o + v * .9) for o in out], [unit(o - v * .9) for o in out]])
    uv = [(t, .25 + .2 * s) for t, s in prof] + ([] if small else [(.5, .25)])
    p = Part(name, V2, F, Skin(col, tip(tipcol, start=.45, soft=.5)), bone=bone, n=N, uv=np.array(uv + uv), line=.45 if small else .75)
    return strip_decal(p, bins=5)


def rod(name, pts, r, col, b='head', n=5, k=4, tone=None, line=1.):
    p = _wrap_part(name, *_tube_mesh(pts, r, segs=n, samples=k, round_cap=0), Skin(col, *(tone or [])), bone=b, line=line)
    return strip_decal(p, bins=8)


BEAM = [(.073, HY + .024, .700), (.131, HY + .044, .728), (.193, HY + .060, .742), (.239, HY + .074, .776), (.271, HY + .092, .842),
        (.282, HY + .118, .920), (.247, HY + .146, .998)]


def tall(p):
    """鹿角按原画再撑开一点：离额头越远挪得越多"""
    x, y, z = p
    return (.073 + (x - .073) * .90, y, .700 + (z - .700) * .93)


BEAM = [tall(p) for p in BEAM]


def antlers(m):
    bark = [gradient('#8b5e4c', axis=(0, 0, 1), lo=.80, hi=1.0)]
    m.add(rod('ant0.L', BEAM, [.033, .029, .026, .025, .022, .017, .006], WOOD, n=6, k=10, tone=bark, line=.8), both=True)
    for i, (pts, r) in enumerate([
            ([(.140, HY + .046, .732), (.166, HY + .034, .786), (.150, HY + .024, .866)], [.0195, .0155, .005]),        # 靠里往上的小叉
            ([(.224, HY + .070, .762), (.290, HY + .066, .764), (.344, HY + .070, .808)], [.0195, .0155, .005]),        # 往外的低叉
            ([(.266, HY + .088, .826), (.222, HY + .080, .884), (.196, HY + .084, .978)], [.0195, .0155, .005])]):      # 往里的高叉
        m.add(rod(f'ant{i + 1}.L', [tall(p) for p in pts], r, WOOD, k=5, tone=bark, line=.8), both=True)
    # 额头上那一对短角：光滑、往里弯，尖是浅褐色
    m.add(rod('horn.L', [(.052, HY - .012, .688), (.066, HY - .024, .728), (.064, HY - .030, .768), (.048, HY - .026, .806)],
              [.025, .021, .014, .003], '#7d4f3f', n=6, k=6, tone=[gradient('#d3a27c', axis=(0, 0, 1), lo=.70, hi=.79)]), both=True)
    # 青藤：贴着主干绕两圈半
    C = catmull(np.array(BEAM), 90); T = unit(np.gradient(C, axis=0)); R0 = np.interp(np.linspace(0, 1, 90), np.linspace(0, 1, 7), [.027, .023, .021, .021, .019, .014, .004])
    pts = []
    for q in np.linspace(.06, .70, 11):
        i = int(q * 89); A = unit(np.cross(T[i], (0, -1, .2))); B = np.cross(T[i], A); a = 2 * np.pi * 2.6 * (q - .06) / .64 + .6
        pts.append(C[i] + (A * np.cos(a) + B * np.sin(a)) * (R0[i] * 1.32 + .0060))
    m.add(rod('vine.L', pts, [.0075] * 10 + [.002], '#6aa84c', n=3, k=19, line=.6), both=True)
    for i, (a, b, w) in enumerate([((.133, HY + .034, .746), (.096, HY + .020, .820), .025), ((.162, HY + .022, .800), (.232, HY + .010, .842), .024),
                                   ((.217, HY + .074, .754), (.236, HY + .050, .672), .026), ((.275, HY + .094, .842), (.350, HY + .090, .888), .026),
                                   ((.210, HY + .074, .918), (.158, HY + .060, .956), .025), ((.281, HY + .110, .906), (.342, HY + .098, .968), .024),
                                   ((.205, HY + .074, .936), (.175, HY + .060, 1.004), .024), ((.336, HY + .070, .802), (.392, HY + .058, .766), .023),
                                   ((.196, HY + .084, .972), (.230, HY + .074, 1.046), .022), ((.247, HY + .146, .996), (.226, HY + .140, 1.070), .023)]):
        m.add(shoot(f'sprig{i}.L', tall(a), tall(b), w, 'head', LEAF, face=(.2, -1, .15)), both=True)


def plot(m, body, zt):
    """背上那块田：一块有厚度的土台（圆角长方形），侧面深褐、顶上一垄一垄，四周一圈浅色田埂"""
    N = 20
    ang = np.linspace(0, 2 * np.pi, N, endpoint=False)
    se = lambda t, p: math.copysign(abs(t) ** p, t)
    rim = [(.142 * se(np.sin(a), .55), .084 + .184 * se(np.cos(a), .55)) for a in ang]
    top = max(zt(0, .02), zt(0, .10)) + .026
    lv = [(1.02, lambda x, y: zt(x, y) - .022), (1.06, lambda x, y: min(zt(x, y) + .020, top - .016)), (1.00, lambda x, y: min(zt(x, y) + .030, top - .008)),
          (.88, lambda x, y: min(zt(x, y) + .024, top - .014))]
    V = []
    for k, zf in lv:
        for x, y in rim:
            X, Y = x * k, .084 + (y - .084) * k
            V.append((X, Y, zf(x * .72, .084 + (y - .084) * .80)))
    V.append((0, .084, top - .010))
    F = [[l * N + i, l * N + (i + 1) % N, (l + 1) * N + (i + 1) % N, (l + 1) * N + i] for l in range(3) for i in range(N)]
    F += [[3 * N + i, 3 * N + (i + 1) % N, 4 * N] for i in range(N)]
    V = np.array(V); F = outward(V, F)

    def coat(ctx, cl):
        P_ = ctx.pos
        edge = (np.abs(P_[:, 0] / .142) ** 3.6 + np.abs((P_[:, 1] - .084) / .184) ** 3.6) ** (1 / 3.6)
        up = smoothstep(.45, .75, ctx.nrm[:, 2])
        furrow = smoothstep(.30, .55, np.abs(np.mod(P_[:, 1] / .060, 1.) - .5) * 2) * up * smoothstep(.86, .80, edge)
        cl = mix(cl, rgb('#4a3028'), furrow[:, None])
        return mix(cl, rgb('#b08a58'), (smoothstep(.88, .93, edge) * up)[:, None])
    p = Part('plot', V, F, Skin('#775040', coat), bone='body', n=grid_normals(V, F), uv=np.array([(x * 3 + .5, y * 2) for x, y, z in V]), dense=1.6, line=.8)
    m.add(ride_skin(p, body, (0, .084, zt(0, .084) - .02)))


def garden(m, body):
    """茶田里站着的东西：一个小竹架、八棵茶苗、三只圆小鸟；整株跟着脚下那块皮动"""
    zt = lambda x, y: float(body._clay.surface((x, y, .40), (0, 0, 1))[0][2])
    def put(p, at):
        m.add(ride_skin(p, body, at))
    bamboo = '#c9a866'
    plot(m, body, zt)
    # 小竹架：三根竖的、两根横的（前低后高错开）
    for i, (x, y, h) in enumerate([(-.012, -.022, .150), (-.030, .032, .140), (.004, .086, .128)]):
        z = zt(x, y); at = (x, y, z - .02)
        put(rod(f'post{i}', [(x, y, z - .012), (x, y, z + h)], [.0062, .0062], bamboo, 'body', 4, 2), at)
    z0, z1, z2 = zt(-.012, -.022), zt(-.03, .032), zt(.004, .086)
    put(rod('rail0', [(-.008, -.040, z0 + .137), (-.034, .050, z1 + .128)], [.0062, .0062], bamboo, 'body', 4, 2), (-.02, .01, z0 - .02))
    put(rod('rail1', [(-.034, .016, z1 + .108), (.008, .104, z2 + .112)], [.0062, .0062], bamboo, 'body', 4, 2), (-.01, .06, z0 - .02))
    rng = np.random.default_rng(4)
    for i, (x, y, h, s) in enumerate([(.082, -.020, .078, 1.18), (.086, .062, .074, 1.18), (.082, .150, .082, 1.18),
                                      (-.082, -.020, .092, 1.22), (-.086, .062, .076, 1.18), (-.082, .150, .082, 1.18),
                                      (.014, .160, .090, 1.15), (.020, .030, .064, 1.0)]):
        z = zt(x, y) + .016; at = (x, y, z - .036); lean = np.array([x * .10, .004, 0])
        top = np.array([x, y, z + h]) + lean
        put(rod(f'stalk{i}', [(x, y, z - .008), tuple(top)], [.0042, .0030], '#4f7a38', 'body', 3, 2, line=.3), at)
        sx = 1 if x > 0 else -1
        for j, (th, f, ln) in enumerate([(28, .30, .060), (150, .44, .060), (56, .80, .057), (116, .96, .053)]):   # 叶子朝着侧面摊开，从旁边看是一丛圆叶
            th = np.radians(th + rng.uniform(-9, 9)); ln *= s
            root = np.array([x, y, z]) + (top - np.array([x, y, z])) * f
            end = root + unit([sx * (.42 if j % 2 else .16), np.cos(th), np.sin(th)]) * ln * .86
            put(shoot(f'crop{i}_{j}', root, end, ln * .34, 'body', ('#4f8a3b', '#659f45')[j % 2], face=(sx, -.35, .55), small=True), at)
    # 三只鸟：圆身子一整颗，嘴、翅膀、尾巴分得出来，高低不一样
    z3 = zt(-.088, -.034)
    for i, (x, y, z, yaw, col, wing, belly_) in enumerate([
            (-.074, -.030, z3 + .100, 150, '#e6c6a0', '#a97b72', '#f2dfc2'), (.000, .092, z2 + .120, 25, '#8f84a4', '#6d6284', '#c3a9b4'),
            (.090, .150, zt(.08, .16) + .082, 10, '#8fa3cc', '#6880b4', '#e8b0b0')]):
        c, s = np.cos(np.radians(yaw)), np.sin(np.radians(yaw)); at = (x, y, zt(x, min(y, .16)) - .02)
        K = 1.22
        Q = lambda f, u, l=0.: (x + K * (f * s + l * c), y + K * (l * s - f * c), z + K * u)                       # f 往鸟的前面，u 往上
        def coat(ctx, cl, x=x, y=y, z=z, s=s, c=c, wing=wing, belly_=belly_):
            f = ((ctx.pos[:, 0] - x) * s - (ctx.pos[:, 1] - y) * c) / 1.22; u = (ctx.pos[:, 2] - z) / 1.22; l = ((ctx.pos[:, 0] - x) * c + (ctx.pos[:, 1] - y) * s) / 1.22
            cl = mix(cl, belly_, (smoothstep(.010, .002, u - f * .35))[:, None])
            cl = mix(cl, wing, (smoothstep(.0025, -.0005, np.hypot((f + .010) / 1.5, u - .012 - f * .15) - .0095) * (np.abs(l) > .008))[:, None])
            return mix(cl, INK, (smoothstep(.0008, -.0008, np.hypot(f - .021, u - .0335) - .0034) * (np.abs(l) > .005))[:, None])
        pts = [Q(-.026, .012), Q(-.012, .008), Q(.004, .013), Q(.015, .025), Q(.022, .040)]
        p = _wrap_part(f'bird{i}', *_tube_mesh(pts, [.0075, .022, .025, .020, .005], segs=6, samples=5, round_cap=.5), Skin(col, coat), bone='body', dense=1.5, line=.7)
        put(p, at)
        put(rod(f'bill{i}', [Q(.030, .031), Q(.047, .028)], [.0062, .0014], '#e9a93f', 'body', 4, 2, line=.6), at)
        put(rod(f'plume{i}', [Q(-.018, .013), Q(-.054, .026)], [.008, .0125], wing, 'body', 4, 2, line=.7), at)


def build():
    m = Mon('teagrove', gait='quad', stride_scale=.80, energy=.78, heaviness=1.27, habit='look', attack_style='lunge', ear_soft=.42, tail_wag=.73)
    quad_rig(m, hip=(0, .178, .352), chest=(0, -.158, .378), neck=(0, -.246, .530), top=(0, HY, .715), legs=(.160, -.184, .194, .315),
             tail=[TAIL[0], TAIL[2], TAIL[-1]])
    c = Clay(k=.036)
    c.tube([(0, .194, .356), (0, .108, .350), (0, .0, .352), (0, -.150, .362)], r=[.140, .134, .136, .154], ry=[.126, .120, .124, .144],
           bones=['body', 'spine2'], name='back')
    c.ell((0, -.200, .368), (.160, .134, .166), bone='spine2', name='chest')
    c.tube([(0, -.172, .430), (0, -.236, .515), (0, -.272, .588)], r=[.140, .112, .092], bone='neck', name='neck')
    c.ell((0, HY + .010, .636), (.110, .118, .100), bone='head', name='head')
    c.ell((0, HY - .062, .573), (.092, .080, .066), bone='head', name='chin', k=.03)
    c.ell((0, HY - .125, .574), (.058, .074, .046), bone='head', name='nose', k=.032)
    c.ell((0, HY - .186, .597), (.0205, .015, .0105), bone='head', name='nosepad', k=.006)
    c.ell((0, HY - .190, .589), (.012, .012, .011), bone='head', name='nosepad2', k=.006)
    c.ell((.072, HY - .040, .556), (.047, .064, .054), bone='head', both=True, name='cheek.L', k=.03)
    # 茶田：背上贴着一块矮矮的土台，边上圆下来
    c.ell((0, .090, .452), (.136, .178, .046), bone='body', name='bed', k=.030)
    feet_c = []
    for nm, y, pts, r in [('fl', -.168, [(.100, -.176, .330), (.132, -.176, .215), (.154, -.184, .130), (.164, -.190, .060)], [.074, .058, .044, .045]),
                          ('bl', .167, [(.096, .174, .320), (.122, .159, .225), (.150, .254, .148), (.166, .252, .060)], [.072, .068, .042, .044])]:
        b = 'leg.' + nm
        if nm == 'bl':
            c.ell((.102, .184, .325), (.068, .104, .124), bone=b, both=True, name='hip.' + nm, k=.03, crease=.35)
        else:
            c.ell((.114, -.176, .337), (.064, .090, .112), bone=b, both=True, name='hip.' + nm, k=.03, crease=.30)
        c.tube(pts, r=r, bone=b, k=.026, both=True, name=b)
        fy = pts[-1][1] - .012
        x_ = pts[-1][0]
        c.ell((x_, fy + .010, .075), (.049, .050, .028), bone=b, both=True, name='cuff.' + nm, k=.012)                         # 蹄子上面一圈撇出来的毛
        c.ell((x_ + .0225, fy, .022), (.0265, .054, .040), bone=b, both=True, name='hoof.' + nm, k=.008)                       # 两瓣蹄子，中间真的有一道缝
        c.ell((x_ - .0225, fy, .022), (.0265, .054, .040), bone=b, both=True, name='toe.' + nm, k=.008, crease=.75)
        feet_c.append(fy)
    c.box((0, 0, -.10), (.6, .6, .10), round=0, op='sub', k=.003, bone='body', name='floor')
    P = lambda *n: [c.prim_id(x) for x in n]
    legp = P('leg.fl', 'leg.fr', 'cuff.fl', 'cuff.fr', 'hoof.fl', 'hoof.fr', 'toe.fl', 'toe.fr', 'hip.fl', 'hip.fr')
    hind = P('leg.bl', 'leg.br', 'cuff.bl', 'cuff.br', 'hoof.bl', 'hoof.br', 'toe.bl', 'toe.br', 'hip.bl', 'hip.br')
    # 脸罩：眼睛四周一圈都是灰白，眉心一条绿的一直到鼻梁
    mask = [(0, .466), (.060, .478), (.104, .528), (.119, .562), (.106, .592, 1), (.093, .606), (.091, .632), (.080, .658), (.056, .668), (.034, .648), (.026, .612), (0, .588)]
    # 胸口的白毛：从喉咙一直连到肚子，边上一绺一绺
    bib = [(0, .168), (.016, .216), (.040, .204, 1), (.038, .258), (.084, .252, 1), (.062, .312), (.090, .318, 1), (.082, .350), (.126, .352, 1), (.088, .404),
           (.100, .428, 1), (.078, .442), (.114, .482, 1), (.070, .496), (.072, .545), (0, .56)]

    def coat(ctx, col):
        x, y, z = ctx.pos.T; ax = np.abs(x)
        put = lambda c0, k: mix(col, c0, k[:, None])
        front = np.isin(ctx.prim, legp); back = np.isin(ctx.prim, hind)
        # 褐色长袜（前短后高，上沿毛边），蹄子更深，交界是一圈锯齿
        ang = np.arctan2(ax - np.interp(z, (.06, .13, .22), (.146, .138, .122)), -(y - np.where(front, -.195, .199)))
        h = z - np.where(front, .132, .172) - .012 * np.sin(ang * 5) - .006 * np.sin(ang * 9 + 1)
        col = put(SOCK, smoothstep(.014, -.014, h) * (front | back))
        t = np.mod(ang / (2 * np.pi) * 9, 1.); saw = np.minimum(t / .6, (1 - t) / .4)
        col = put(HOOF, smoothstep(.003, -.003, z - .056 - .020 * saw) * (front | back))
        # 褐色弯纹：腿上两道、肩膀、脖子、腰上各一道，都是两头尖的
        def swoosh(p0, p1, w, bow=.0, keep=None):
            nonlocal col
            (y0, z0), (y1, z1) = p0, p1
            e = np.array([y1 - y0, z1 - z0]); L = np.hypot(*e); e = e / L
            s = ((y - y0) * e[0] + (z - z0) * e[1]) / L; d = (y - y0) * -e[1] + (z - z0) * e[0] - bow * np.sin(np.pi * np.clip(s, 0, 1))
            wd = w * np.sin(np.pi * np.clip(s, 0, 1) ** .8) ** .8
            k = aa_mask((np.abs(d) - wd).astype(np.float32), .0025) * (s > 0) * (s < 1) * (keep if keep is not None else True)
            col = put(TAN, k)
        # 颈侧到肩膀一片深绿的鬃毛，后沿一绺一绺
        mane = [(-.340, .560), (-.250, .668), (-.196, .650), (-.170, .604), (-.186, .588), (-.146, .548), (-.168, .528), (-.128, .478), (-.158, .462), (-.128, .404), (-.166, .404), (-.158, .345), (-.196, .372), (-.222, .318), (-.246, .390), (-.290, .470)]
        col = put('#2f6848', smoothstep(.0045, -.0045, poly_sd(y, z, mane)) * np.isin(ctx.prim, P('neck', 'chest', 'back', 'hip.fl', 'hip.fr')) * .62)
        out = ax > .085
        for z0, rise, w in ((.176, .046, .0115), (.142, .042, .0100)):
            t = (ang + .30) / 2.2
            k = aa_mask((np.abs(z - z0 - rise * t - .010 * np.sin(np.pi * np.clip(t, 0, 1))) - w * np.sin(np.pi * np.clip(t, 0, 1)) ** .7).astype(np.float32), .0025)
            col = put(TAN, k * (t > 0) * (t < 1) * front)
        swoosh((-.232, .300), (-.158, .402), .0110, .016, out)
        swoosh((-.268, .425), (-.208, .560), .0110, -.018, ax > .05)
        swoosh((.108, .318), (.086, .418), .0110, -.010, out)
        # 脸颊两道短纹，画在白脸靠后的地方
        for zz in (.548, .578):
            k = aa_mask((np.abs(z - zz - .30 * (y - HY + .05)) - .0066 * np.sqrt(np.clip(1 - ((y - HY + .058) / .042) ** 2, 0, 1))).astype(np.float32), .002) * (np.abs(y - HY + .058) < .042) * (ax > .07)
            col = put(TAN, k * (z > .50))
        # 茶田从上往下画：苔藓边、两条深土、中间一条小石子路，外面几团苔
        e = np.hypot(x / .132, (y - .098) / .170)
        rag = .035 * np.sin(np.arctan2(x / .132, (y - .098) / .170) * 11) + .02 * np.sin(np.arctan2(x, y - .08) * 23)
        on = (z > .436 + .005 * np.sin(y * 70) + .004 * np.sin(y * 131 + 1))
        col = put(MOSS, smoothstep(1.06, 1.03, e + rag) * on)
        col = put(SOIL, smoothstep(.93, .90, e + rag * .35) * on)
        col = put(PATH, smoothstep(.026, .021, np.abs(x + .012 * np.sin(y * 26))) * smoothstep(.93, .89, e) * on)
        for px, py in [(.004, -.05), (-.010, .0), (.012, .03), (-.004, .075), (.010, .125), (-.012, .16), (.004, .205)]:
            col = put('#7d6446', smoothstep(.0065, .0045, np.hypot(x - px, (y - py) * .8)) * on)
        for my, mz, mr in [(-.012, .420, .012), (.020, .408, .009), (.118, .418, .014), (.150, .400, .009), (.178, .420, .011)]:
            col = put(MOSS, smoothstep(mr + .002, mr - .001, np.hypot((y - my) * .8, z - mz + .004 * np.sin(y * 160))) * (ax > .07) * (z < .47))
        return col
    def snout(ctx, col):
        # 鼻头：褐色，外面一圈墨线，上面一点亮
        x, y, z = ctx.pos.T
        d = np.minimum(np.sqrt((x / .0210) ** 2 + ((z - .597) / .0112) ** 2), np.sqrt((x / .0108) ** 2 + ((z - .588) / .0112) ** 2)) + 9. * (y > HY - .150)
        on = np.isin(ctx.prim, P('nosepad', 'nosepad2', 'nose', 'head'))
        col = mix(col, INK, (smoothstep(1.30, 1.18, d) * on)[:, None])
        col = mix(col, '#73503f', (smoothstep(1.02, .94, d) * on)[:, None])
        return mix(col, '#a98470', (smoothstep(.0035, .001, np.abs(z - .602) + .12 * np.abs(x)) * (d < 1.0) * on * .8)[:, None])
    skin = Skin(GREEN, gradient(DEEP, axis=(0, 0, -1), lo=-.40, hi=-.20, alpha=.55),
                patch(PALE, c=(0, .01, .205), r=(.105, .23, .058), prim=P('back', 'chest')),
                patch(PALE, shape='front', dir=(0, 1, 0), poly=smooth_poly([(0, .205), (.050, .225), (.064, .275), (.052, .325), (.060, .350, 1), (.036, .365), (0, .385)], sym=True), c=(0, .202, 0), depth=.06, back_cut=.1),
                patch(PALE, shape='front', poly=smooth_poly(bib, sym=True), c=(0, -.215, 0), depth=.02),
                patch(PALE, shape='front', poly=smooth_poly(mask, sym=True), c=(0, HY - .02, 0), depth=.03, prim=P('head', 'chin', 'nose', 'cheek.L', 'cheek.R')), coat,
                patch('#7fae7a', c=(0, HY - .125, .625), r=(.022, .055, .030), soft=.016, alpha=.55, prim=P('head', 'nose')), snout)
    body = m.add(c.build('body', skin, tris=1560, voxel=.0085, face=False))
    body._clay = c
    face(m, body, style='bead', at=(0, HY - .105, .622), gap=.056, size=(.050, .048), iris=TAN, pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=PALE)

    def eye(cv, s):
        cv.fill(cv.sd_ellipse(-.004, .0415, .0175, .0082, 20), TAN)                                      # 眼睛上面一小块褐色圆眉
        eye_art(cv, s, .0255, .0235, sclera='#ddd488', ink=INK, iris='#ddd488', ir=(.0285, .0268), pupil='#33241a', pr=(.0145, .0170), look=(-.0010, .0012), low='#f3edae',
                hl=((-.30, .40, .30, .27), (.36, -.34, .13, .12)), rim=None,
                lines=[([(-.0255, -.002), (-.020, -.0145), (0, -.0232), (.020, -.0145), (.0255, .000)], .0032, .4),
                       ([(-.0265, .002), (-.0165, .0180), (.003, .0240), (.0200, .0170), (.0300, .0065)], .0092, .5)])
    own_eyes(m, body, (0, HY - .105, .622), .056, (.082, .092), eye, up=.014, n=5, offset=.0042, tex=128, dense=2.6, glow=.25, tilt=TILT)
    m.add(face_draw(body, (0, HY - .180, .557), [
        ('fill', [(-.043, .003), (-.020, -.002), (0, .004), (.020, -.002), (.047, .004), (.038, -.030), (.014, -.048), (-.014, -.048), (-.036, -.029)], '#5a2320'),
        ('oval', (.001, -.033, .024, .0125), '#d9716a'),
        ('fill', [(-.034, .000), (-.022, -.002), (-.027, -.016)], '#fffdf0'), ('fill', [(.022, -.002), (.035, .001), (.028, -.016)], '#fffdf0'),
        ('line', [(-.062, .022), (-.050, .006), (-.026, -.004), (0, .005), (.026, -.004), (.052, .006), (.066, .024)], .0062, INK),
        ('line', [(0, .003), (0, .022)], .0055, INK)], n=7))
    e = Puff([(-.026, -.020), (.028, -.018), (.041, .036), (.031, .092), (0, .142, 1), (-.030, .100), (-.038, .042)], at=(.076, HY + .008, .668), dir=(.84, .50, -.17),
             face=(.40, -.82, -.36), thick=.034, rim=.009, cup=.14, bend=10)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .10), both=True)
    m.add(e.part('ear.L', Skin(GREEN, e.fill('#8d5b50', [(-.016, .012), (.012, .010), (.022, .040), (.014, .084), (0, .108), (-.018, .080), (-.024, .042)], sides='front')),
                 bone='ear.L', tris=110), both=True)
    m.add(limb(body, TAIL, r=[.036, .025, .019, .015, .012], bones=['tail1', 'tail2'], name='tail', skin=Skin(GREEN, gradient('#6fa84a', axis=(0, 0, 1), lo=.44, hi=.49)), tris=134))
    # 尾叶：就是一片大叶子，边上四对往上翘的裂片，浅色中脉和侧脉
    L, W = .335, .100
    half = [(0, .0), (.34, .03), (.66, .09), (.98, .235, 1), (.66, .235), (.84, .32), (1.0, .465, 1), (.64, .455), (.74, .54), (.82, .675, 1), (.46, .665), (.50, .745), (.48, .845, 1), (.22, .85), (0, 1., 1)]
    pts = [(x * W, y * L) + tuple(q) for x, y, *q in half]; pts += [(-x, y, *q) for x, y, *q in pts[-2:0:-1]]
    q = Puff(pts, at=(.084, .362, .478), dir=(0, .12, 1), face=(.87, -.50, 0), thick=.030, rim=.006, bend=-12, cup=-.10)
    vein = '#4c8038'; veins = [q.line('#c3dd84', [(0, 0), (0, .5 * L), (0, .97 * L)], .0050)]
    for s in (1, -1):
        veins += [q.line(vein, [(0, L * a), (s * W * b * .5, L * (a + .06)), (s * W * b, L * (a + .15))], .0030) for a, b in [(.05, .80), (.27, .80), (.48, .64), (.67, .36)]]
    card(m, q, 'fan', Skin('#54913f', q.along('#7fb54d', .2, 1.), q.half_tint('#5f9b43', [(0, 0), (0, L)], 1, alpha=.6), *veins), 'tail2', tol=.0022, inner=.060, two=False)
    antlers(m)
    garden(m, body)
    thin_decals(m, names=('lid', 'face_'))
    sink_rim([p for p in m.parts if p.name.startswith(('eye.', 'mouth'))], .003)
    unfold(m)

    def stride(cw):
        short_steps(cw)
        if cw.name == 'idle':
            for f in range(1, cw.span + 2):
                q = np.sin(np.pi * (f - 1) / cw.span) ** 4
                cw.set(f, 'neck', rot=[((0, 0, 1), .16 * q)])
                cw.set(f, 'tail1', rot=[((0, 0, 1), .29 * np.sin(2 * np.pi * (f - 1) / cw.span + .16))])
                cw.set(f, 'head', rot=[((0, 0, 1), .38 * q), ((1, 0, 0), .04 * q)])
        limit(cw, 'head', pitch=(-9, 20))
        limit(cw, 'neck', pitch=(-6, 13))
        limit(cw, 'tail1', pitch=(-14, 14), yaw=20)
        tidy(cw)
        feet(cw)
    clip_tweak(m, stride)

    def look_at_me(cw):                                        # 待着的时候头朝看它的人偏一点，远处那只眼看得见
        deg = {'idle': 14., 'happy': 8.}.get(cw.name)
        if deg:
            for f in range(1, int(cw.span) + 2):
                add_turn(cw, 'head', f, (0, 0, 1), deg)
    return clip_tweak(m, look_at_me)
