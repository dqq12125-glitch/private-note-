# 月球车：圆脑袋的小机器兽——灰白金属身子、白色的脸和肚皮、两根金球天线、脸侧金色圆钮、
# 四条一节一节的粗铁腿（前腿金色肩拱、膝盖钮、脚尖帽）、背上一排矮矮的金色横条当座垫（座位在 body 上）
from kit import *
from kit.paint import _sd_poly2d, aa_mask
from kit.parts import _tube_mesh, _wrap_part
from mons._mon34 import limit, thin_decals, unfold
from mons._re37 import quad_kneel, ride_skin, toe_bones, trim
from mons._sea37 import cover_lids

GREY, SHADE, WHITE, INK = '#b7c1cc', '#8a95a3', '#f5f9fc', '#452a23'
GOLD, GOLD2, GOLDH = '#f4bc44', '#c98f34', '#ffe08a'
IRIS, NOSE = '#7a4a38', '#7d625c'
# 白脸（一半）：横坐标是绕着脑袋走的弧长（正前方 0，正侧面 .31）；两眼上面各一个圆拱，中间的灰往下伸到鼻子上头、底是平的
FACE = [(0, .458), (.09, .464), (.17, .487), (.240, .528), (.283, .580), (.272, .650), (.246, .712), (.205, .752), (.150, .770),
        (.094, .763), (.060, .738), (.047, .708), (.041, .665), (.037, .628, 1), (0, .626)]
BIB = [(0, .165), (.08, .18), (.122, .25), (.130, .34), (.114, .44), (.095, .50), (0, .52)]


def sheen(ctx, col):
    """金属：朝上的面亮一点、侧面一条斜高光、底下偏冷"""
    x, y, z = ctx.pos.T
    nx, ny, nz = ctx.nrm.T
    col = mix(col, '#e7eef5', (smoothstep(.55, .95, nz) * .45)[:, None])
    col = mix(col, SHADE, (smoothstep(-.15, -.75, nz) * .7)[:, None])
    return col


def flat_band(m, name, c, spots, half, high, skin, bone, both=True, body=None, tip=.35, lift=.006):
    """贴着身子走的扁金属箍：spots = 一串 (点, 朝外打的方向)；截面是圆角扁条，两头越来越窄、慢慢沉进身子里。
    给了 body 就抄底下那块皮的权重：走路抬腿时箍跟着皮肤一起动，不会被身子吞掉一截"""
    P, N = [], []
    for p, d in spots:
        q, n = body_surface(c, p, d)
        P.append(q); N.append(np.asarray(n, float))
    P, N = np.array(P), np.array(N)
    for _ in range(2):                                       # 腿和身子交界的地方朝向会跳，抹匀一点
        N[1:-1] = unit(N[:-2] + 2 * N[1:-1] + N[2:]); P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
    T = unit(np.gradient(P, axis=0)); W = unit(np.cross(T, N)); N = np.cross(W, T)
    n = len(P)
    end = np.minimum(np.arange(n), n - 1 - np.arange(n)).astype(float)
    k = smoothstep(0, 3.2, end)
    P = P + N * (lift * k)[:, None]
    h = high * k - .006 * (end == 0)
    wide = half * (tip + (1 - tip) * smoothstep(0, 4., end))
    prof = [(-1., None), (-.94, .62), (-.55, 1.), (.55, 1.), (.94, .62), (1., None)]
    V = np.concatenate([[P[i] + W[i] * wide[i] * a + N[i] * (-.014 if k is None else h[i] * k) for a, k in prof] for i in range(n)])
    K = len(prof)
    F = [[i * K + j, (i + 1) * K + j, (i + 1) * K + (j + 1) % K, i * K + (j + 1) % K] for i in range(n - 1) for j in range(K)]
    F += [list(range(K)), [(n - 1) * K + j for j in range(K)][::-1]]
    a, b, d = V[F[2][0]], V[F[2][1]], V[F[2][2]]
    if np.cross(b - a, d - b) @ N[0] < 0:
        F = [f[::-1] for f in F]
    uv = np.array([(i / (n - 1), j / (K - 1)) for i in range(n) for j in range(K)])
    part = Part(name, V, F, skin=skin, bone=bone, uv=uv)
    if body is not None:
        ride_skin(part, body)
    m.add(part, both=both)
    return part


def tube(m, name, pts, r, skin, bone, segs=6, samples=10, both=False, round_cap=.6):
    mesh = _tube_mesh(pts, r, segs=segs, samples=samples, round_cap=round_cap)
    m.add(strip_decal(_wrap_part(name, *mesh, skin, bone=bone), bins=8), both=both)


def build():
    m = Mon('moonrover', tex_size=576, gait='quad', energy=.8, heaviness=1.2, tail_wag=.5, ear_soft=.9, habit='look', plant=True)
    quad_rig(m, hip=(0, .17, .33), chest=(0, -.10, .34), neck=(0, -.16, .46), top=(0, -.20, .80),
             legs=(.142, -.13, .245, .25), tail=[(0, .315, .36), (0, .385, .39), (0, .405, .44)])
    toe_bones(m, (.152, -.150), (.152, .272), lift=.07)

    c = Clay(k=.035)
    # 身子：一节圆筒，背是平的
    c.tube([(0, .262, .33), (0, .10, .33), (0, -.04, .33), (0, -.10, .335)], r=[.176, .182, .183, .182],
           ry=[.14, .14, .14, .148], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.118, .325), (.180, .135, .168), bone='spine2', name='chest')
    c.tube([(0, -.15, .42), (0, -.20, .52)], r=[.110, .108], bone='neck', name='neck')
    c.ell((0, -.225, .645), (.246, .200, .212), bone='head', name='head')
    c.ell((0, -.288, .572), (.202, .150, .114), bone='head', k=.05, name='muzzle')
    # 四条腿：上节粗、膝盖一道缝、下节像靴筒
    for j, y, fy in (('fl', -.13, -.155), ('bl', .245, .272)):
        b = 'leg.' + j
        c.tube([(.134, y, .285), (.148, (y + fy) / 2, .165)], r=[.088, .075], bone=b, both=True, k=.018, crease=.5, name='thigh.' + j)
        c.tube([(.148, (y + fy) / 2, .158), (.152, fy, .055)], r=[.073, .064], bone=b, both=True, k=.006, name=b)
        c.ell((.153, fy - .018, .041), (.068, .079, .041), bone='toe.' + j, both=True, k=.012, name='paw.' + j)
    c.ell((.096, .222, .322), (.094, .104, .114), bone='leg.bl', both=True, k=.05, name='hip.L')          # 胯：把腿根和屁股之间的坑填圆
    c.ell((0, .392, .405), (.047, .050, .047), bone='tail1', k=.010, name='nub')                          # 尾巴：实心的小圆疙瘩，半截埋在屁股里

    def seams(ctx, col):
        x, y, z = ctx.pos.T
        ax = np.abs(x)
        line = lambda d, w=.0042: mix(col, INK, smoothstep(w, w * .5, np.abs(d))[:, None])
        col = line(np.where((ax > .07) & (z < .22), z - .158 - .012 * np.sin(y * 20), 1.))               # 膝盖缝
        return col

    foot = [c.prim_id(n) for n in ('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')]

    def toes(ctx, col):
        x, y, z = ctx.pos.T
        on = np.isin(ctx.prim, foot) | ((np.abs(x) > .06) & (z < .085))
        fy = np.where(y < .05, -.155, .272) - .018                                          # 这只脚的中心
        top = .066 - 2.0 * (np.abs(x) - .153) ** 2 - 14. * np.maximum(y - fy + .062, 0) ** 2   # 只包脚尖：往后弯下去落到地上
        cap = on & (z < top)
        col = mix(col, GOLD, cap[:, None].astype(np.float32))
        col = mix(col, GOLD2, (cap & (z < .022))[:, None].astype(np.float32))
        return mix(col, INK, (on & (np.abs(z - top) < .0046) & (y < fy + .02))[:, None].astype(np.float32))

    head_ids = [c.prim_id('head'), c.prim_id('muzzle')]
    face_poly = smooth_poly(FACE, sym=True)

    def mask(ctx, col):
        """白脸：按绕脑袋的角度投，不拉花；外面一圈细棕线"""
        x, y, z = ctx.pos.T
        u = (.205 * np.arctan2(x, -(y + .215))).astype(np.float32)
        sd = _sd_poly2d(u, z.astype(np.float32), face_poly)
        on = np.isin(ctx.prim, head_ids)
        col = mix(col, INK, (aa_mask(sd - .0052, .0025) * on)[:, None])
        return mix(col, WHITE, (aa_mask(sd, .0025) * on)[:, None])

    trunk = [c.prim_id(n) for n in ('chest', 'neck', 'torso')]
    # 后腿没有金拱：胯上一整块圆板，细棕线从膝盖缝起、翻过顶上、再回到膝盖缝；板子里面亮一点
    plate = [body_surface(c, (0, .250 + .080 * math.cos(a), max(.158, .262 + .098 * math.sin(a))), (1, 0, 0))[0]
             for a in np.linspace(math.radians(-66), math.radians(246), 25)]
    pp = np.array([(q[1], q[2]) for q in plate], np.float32)

    def shine(ctx, col):
        """圆板里面：前上半边一块亮的，和原画一样"""
        x, y, z = ctx.pos.T
        sd = _sd_poly2d(y.astype(np.float32), z.astype(np.float32), pp)
        lite = _sd_poly2d(y.astype(np.float32), z.astype(np.float32), smooth_poly([(.196, .20), (.232, .19), (.244, .27), (.262, .325), (.232, .342), (.200, .30)]))
        on = (np.abs(x) > .09) & (z > .155)
        col = mix(col, '#c2cbd5', (aa_mask(sd + .004, .003) * on)[:, None])
        return mix(col, '#dde4eb', (aa_mask(lite, .004) * on * (sd < -.006))[:, None])

    def plate_line(ctx, col):
        """圆板的棕边：线宽按「在皮上走多远」算。从侧面直着投，绕到屁股后面和胯前面的斜面会拉成又粗又断的一道"""
        x, y, z = ctx.pos.T.astype(np.float32)
        sd = _sd_poly2d(y, z, pp)
        e = np.float32(.002)
        g = np.stack([_sd_poly2d(y + e, z, pp) - _sd_poly2d(y - e, z, pp), _sd_poly2d(y, z + e, pp) - _sd_poly2d(y, z - e, pp)], 1) / (2 * e)
        gn = (g * ctx.nrm[:, 1:]).sum(1)
        w = .0048 * np.sqrt(np.clip(1 - gn * gn, .02, 1))
        on = (np.abs(x) > .085) & (z > .160)
        return mix(col, INK, (smoothstep(1., .55, np.abs(sd) / w) * on)[:, None])

    def bib(ctx, col):
        """胸口和肚皮的白：先画肚皮（朝下的面不描边，不然两块的棕线会在胸口底下叉成脏点），再画胸口"""
        x, y, z = ctx.pos.T
        nz = ctx.nrm[:, 2]
        on = np.isin(ctx.prim, trunk)
        d = np.sqrt((x / .150) ** 2 + ((y - .06) / .25) ** 2)
        belly = smoothstep(1.02, .98, d) * smoothstep(-.35, -.50, nz) * on * (y > -.20)
        col = mix(col, '#dfe3ee', belly[:, None])
        sd = _sd_poly2d(x.astype(np.float32), z.astype(np.float32), smooth_poly(BIB, sym=True))
        front = on & (y < -.03) & (ctx.nrm[:, 1] < .02)
        ink = aa_mask(sd - .0048, .0025) * front * smoothstep(-.62, -.42, nz)
        col = mix(col, INK, ink[:, None])
        col = mix(col, '#dfe3ee', (aa_mask(sd - .0048, .0025) * front * smoothstep(-.42, -.62, nz))[:, None])
        return mix(col, WHITE, (aa_mask(sd, .0025) * front)[:, None])

    skin = Skin(GREY, sheen, shine, bib,
                plate_line,
                seams, toes, mask)
    body = m.add(c.build('body', skin, tris=1900, face=False))

    # 金色肩拱：一整道圆弧扣在前腿根外侧，两头收窄、落到身子和腿的交界上（后腿原画没有）
    # （拱面朝斜前方转 32 度：原画从斜前面看是一整道拱跨在腿上，不是贴在外侧的一条窄边）
    cf, sf = math.cos(math.radians(32)), math.sin(math.radians(32))
    flat_band(m, 'arch.L', c, [((.112 + .066 * sf * math.cos(a), -.128 + .066 * cf * math.cos(a), .270 + .084 * math.sin(a)), (cf, -sf, 0))
                               for a in np.linspace(math.radians(-38), math.radians(214), 19)],
              .0190, .0125, Skin(GOLD, gradient(GOLDH, axis=(0, 0, 1), lo=.335, hi=.36)), 'leg.fl', body=body)
    for j, y, bone in (('fl', -.135, 'leg.fl'), ('bl', .250, 'leg.bl')):
        p, _ = body_surface(c, (0, y + (-.02 if j == 'fl' else .035), .128), (1, 0, 0))
        knee = Puff([(.030 * math.cos(a), .036 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 11)[:-1]],
                    at=(p[0] + .004, p[1], p[2]), dir=(0, 0, 1), face=(1, -.35 if j == 'fl' else .35, 0), thick=.026, rim=.008)
        m.add(knee.part('knee.' + j, Skin(GOLD, knee.line(GOLD2, [(0, -.02), (.008, 0), (0, .02)], .006)), bone=bone, tris=52), both=True)

    # 背上一排金色横条：矮矮的、顶是平的，像座垫
    for i, (y, w) in enumerate(((.028, .088), (.088, .104), (.148, .107), (.208, .100), (.265, .073))):
        pts = []
        for x in (-w, -w * .55, 0, w * .55, w):
            p, _ = body_surface(c, (x, y, .34), (0, 0, 1))
            pts.append((x, y, p[2] + .010))
        tube(m, f'bar{i}', pts, [.017, .025, .027, .025, .017],
             Skin(GOLD, gradient(GOLDH, axis=(0, 0, 1), lo=.50, hi=.53)), 'body', segs=6, samples=8)
        m.parts[-1].line = .3                               # 从正后方看几道描边叠在一起会糊成一块黑
    # 脸侧的金色圆钮
    p, _ = body_surface(c, (0, -.245, .570), (1, -.06, 0))
    n = unit(np.array((1, -.30, -.08)))
    ring = lambda r, k=15: [(r * math.cos(a), r * math.sin(a)) for a in np.linspace(0, 2 * math.pi, k)]
    d = Puff(ring(.048)[:-1], at=tuple(p + n * .004), dir=(0, 0, 1), face=tuple(n), thick=.028, rim=.010)
    m.add(d.part('disc', Skin(GOLD, d.edge('#dc9f35', .007), d.fill(GOLD2, ring(.0275)[:-1]), d.fill('#f3d796', ring(.0215)[:-1])),
                 bone='head', tris=110), both=True)

    # 天线：两根细金杆，顺顺地往后、往外弯，顶一个圆圆的小金球
    m.bone('ear.L', 'head', (.088, -.225, .835), (.118, -.165, .955), both=True)
    tube(m, 'ant.L', [(.084, -.228, .825), (.088, -.222, .880), (.100, -.202, .928), (.121, -.166, .965)], [.0112, .0104, .0098, .0098],
         Skin(GOLD), 'ear.L', segs=6, samples=10, both=True)
    b = Clay(k=0)
    b.ell((.127, -.156, .975), (.032, .032, .032), bone='ear.L', name='ball')
    bp = b.build('ball.L', Skin(GOLD, spots(GOLDH, [(.116, -.180, .990, .012)], both=False)), tris=150, voxel=.006, face=False, sym=False)
    m.add(bp, both=True)
    tube(m, 'ring.L', [(.066, -.226, .846), (.085, -.228, .838), (.105, -.228, .840)], [.009, .012, .009], Skin(GOLD2), 'head',
         segs=6, samples=4, both=True)

    face(m, body, style='bead', at=(0, -.42, .655), size=(.100, .120), gap=.101, tilt=2, iris=IRIS, pupil=INK, rim=INK,
         mouth=None, cheek=None, nose=None, skin_col=WHITE)
    sclera_eyes(m, IRIS, pupil='#2c140e', rim=INK, frac=.86, inward=.04, fill=(.80, .84), lift=.0005)
    m.add(face_draw(body, (0, -.45, .545), [
        ('oval', (0, .032, .030, .018), INK), ('oval', (0, .032, .025, .0135), NOSE),
        ('oval', (-.008, .038, .008, .004), '#b9a29c'),
        ('oval', (.002, -.030, .029, .034), INK), ('oval', (.002, -.030, .023, .028), '#8a3a34'),
        ('oval', (.006, -.044, .016, .012), '#e88a84')], offset=.0018, n=10))
    tex_dense(m, {'arch*': .5, 'knee*': .6, 'bar*': .6, 'ant*': .4, 'ball*': .5, 'ring*': .3, 'disc*': .9})
    thin_decals(m, names=('face_',))                   # 眼皮的格子不抽稀；挤眼、晕眼的片子抽稀了就把边抬起来盖严
    cover_lids(m, eye=0)
    unfold(m)

    def fix(cw):
        if cw.name == 'run':
            for k in 'LR':
                limit(cw, 'ear.' + k, total=14)
            for b in ('neck', 'head'):
                limit(cw, b, pitch=(-3, 22))
        trim(cw)
    return quad_kneel(m, zt=.25, drop=.156, sole=.041, fix=fix, out=8.)


def body_surface(c, p, d):
    q, n = c.surface(p, d)
    return np.asarray(q, float), n
