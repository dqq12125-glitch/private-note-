# 骑士蟹：又宽又矮的蓝色小蟹，灰色护目面甲、额头一只圆头弯角、咧嘴露一颗小尖牙；背上斜扣着三叠大甲片的灰壳，一圈厚边正好压在壳和身子的交界上；细腿撑地，右手短剑、左手小盾
from kit import *
import math
from mons._swim44 import clips

BLUE, DEEP, DARK, INK = '#2e8ad6', '#2170b4', '#1c5488', '#163657'
PALE, PSHADE = '#d9f0fd', '#a9cde6'
GREY, GREY_HI, GREY_LO, GREY_LINE = '#c5ced6', '#e4eaef', '#93a7b8', '#5c7386'
STEEL = '#6f9cbe'                                                          # 甲片下半截的灰蓝
# 壳：扣在背上的大圆盖。TT = 从屁股往头顶的方向，NN = 盖子鼓起来的方向（往后往上），甲片沿 TT 一片压一片
SC, SR = np.array([0., .205, .580]), np.array([.474, .468, .360])
TT, NN = np.array([0., -.6, .8]), np.array([0., .8, .6])
CUTS = (.135, -.150)                                                        # 三片甲的两道分界（沿 TT 量）
# 壳口（银边走的线）：侧面看从后脑勺直直下来，到腰上往后甩到屁股；(高, 前后)
LIP = [(.200, .640), (.300, .505), (.330, .400), (.375, .245), (.450, .125), (.560, .055), (.700, .022), (.820, .000), (.900, -.020), (1.00, -.05)]
CY = -.03                                                                  # 脸和肚皮按绕身子的角度上色（圆柱展开），侧面才不会拖花
BELLY = [(0, -.10, 1), (1.30, -.10, 1), (1.30, .185), (.66, .215), (.475, .31), (.430, .42), (.408, .52), (.378, .60), (.325, .668),
         (.24, .662), (.12, .636), (0, .630)]
MASKG = [(0, .744), (.055, .744), (.115, .722), (.190, .694), (.275, .692), (.340, .732), (.364, .800), (.345, .868), (.288, .912),
         (.212, .920), (.138, .894), (.070, .850), (0, .832)]


def wrap(col, poly, prim=None, edge=None, w=.011, alpha=1.):
    """绕着身子贴的色块：poly 写 (绕过去的弧长, 高)，左右对称；edge = 封口的描线颜色"""
    from kit.paint import _sd_poly2d, _prim_ok
    Q = smooth_poly(poly, sym=True)

    def f(ctx, c0):
        x, y, z = ctx.pos.T
        s = np.arctan2(x, -(y - CY)) * .36
        d = _sd_poly2d(s.astype(F32), z.astype(F32), Q)
        ok = _prim_ok(ctx, prim) if prim is not None else np.ones(len(z), bool)
        t = (aa_mask(d, .003) * ok * alpha)[:, None]
        c0 = c0 * (1 - t) + rgb(col) * t
        if edge:
            t = (aa_mask(np.abs(d) - w * .5, .003) * ok)[:, None]
            c0 = c0 * (1 - t) + rgb(edge) * t
        return c0
    return f


def lip_y(z):
    return np.interp(z, [a for a, _ in LIP], [b for _, b in LIP])


def lip_ring(clays, n=30, lift=.018):
    """壳口一整圈：绕着壳转一圈，每个方向找身子和壳最外面那层，银边就骑在上面"""
    out = []
    rr = np.linspace(.05, .70, 260)
    for a in np.linspace(0, 2 * np.pi, n)[:-1]:
        z = .60 + rr * math.cos(a)
        P = np.stack([rr * math.sin(a), lip_y(z), z], 1)
        d = np.minimum.reduce([c.eval(P) for c in clays])
        i = np.where(d < 0)[0][-1]
        out.append(P[i] + np.array([math.sin(a), 0, math.cos(a)]) * lift)
    P = np.array(out)
    for j in range(12):                                                      # 来回抹平：只去疙瘩，不缩圈
        P = P + ((np.roll(P, 1, 0) + np.roll(P, -1, 0)) * .5 - P) * (.5 if j % 2 == 0 else -.53)
    P[:, 0] = (P[:, 0] - np.roll(P[::-1, 0], 1)) / 2                         # 左右对称
    P = np.roll(P, (n - 1) // 2, 0)                                          # 从屁股底下起头，接缝藏在下面
    return np.vstack([P, P[:2]])


def plate_t(q):
    """甲片方向上的位置；分界线在背脊正中往下兜出一个圆弧"""
    return q @ TT.astype(q.dtype) - .055 * (1 - np.minimum((q[..., 0] / .45) ** 2, 1)) + .02


def shell_sdf(P):
    """椭球 + 三级台阶：每片越往下越翘，压在下一片上"""
    q = P - SC.astype(F32)
    SRz = np.stack([np.full(q.shape[:-1], SR[0]), np.full(q.shape[:-1], SR[1]), np.where(q[..., 2] < 0, .41, SR[2])], -1).astype(F32)   # 下半截鼓一点
    r = np.linalg.norm(q / SRz, axis=-1)
    p = plate_t(q)
    lift = np.zeros_like(p)
    for lo, hi in ((CUTS[0], .40), (CUTS[1], CUTS[0]), (-.42, CUTS[1])):
        k = np.clip((hi - p) / (hi - lo), 0, 1)
        lift += k * smoothstep(lo - .016, lo + .016, p) * (1 - smoothstep(hi - .016, hi + .016, p)) * .024
    g = np.linalg.norm(q / (SRz * SRz), axis=-1) / np.maximum(r, 1e-6)
    return ((r - 1) / np.maximum(g, 1e-6) - lift).astype(F32) * F32(.8)


def plates(ctx, col):
    """三片互相压着的大甲片：每片中间一大块亮的圆角面，四周和压着的那条边是灰蓝；分界一道深线，从左绕到右是连着的"""
    q = ctx.pos - SC
    x, p = q[:, 0], plate_t(q)
    col = np.broadcast_to(rgb(STEEL), col.shape).copy()
    for lo, hi, c0, h, w in ((CUTS[0], .42, .36, .50, .43), (CUTS[1], CUTS[0], .36, .45, .45), (-.44, CUTS[1], .25, .32, .35)):
        k = (hi - p) / (hi - lo)                                           # 0 = 这片的上沿，1 = 下沿
        inside = ((p >= lo) & (p < hi))[:, None]
        e = (np.abs(x) / w) ** 3 + (np.abs(k - c0) / h) ** 3 - 1
        t = aa_mask(e * .10, .004)[:, None] * inside
        col = col * (1 - t) + rgb(GREY) * t
        t = aa_mask(((np.abs(x) / (w * .84)) ** 3 + (np.abs(k - c0 + .10) / (h * .55)) ** 3 - 1) * .10, .012)[:, None] * inside
        col = col * (1 - t) + rgb(GREY_HI) * t
    for b in CUTS:
        w = aa_mask(np.abs(p - b) - .0072, .003)[:, None]
        col = col * (1 - w) + rgb(GREY_LINE) * w
    return col


def rim_tone(ctx, col):
    """厚边：靠壳那半亮，贴着身子的那半暗"""
    d = (ctx.pos[:, 1] - lip_y(ctx.pos[:, 2])) + .25 * (ctx.pos[:, 2] - SC[2] - .1)
    t = aa_mask(d + .006, .004)[:, None]
    return col * (1 - t) + rgb(GREY_LO) * t


def round_normals(p):
    """每个点取周围几个面的平均方向（按面积），照光是圆的"""
    n = np.zeros_like(np.asarray(p.v, float))
    for q in p.f:
        a, b, c_ = p.v[q[0]], p.v[q[1]], p.v[q[2]]
        k = np.cross(b - a, c_ - a) if len(q) == 3 else np.cross(c_ - a, p.v[q[3]] - b)
        for i in q:
            n[i] += k
    return unit(n)


def turned(name, prof, at, ax, skin, bone, segs=9):
    """绕着 ax 转出来的圆零件（腿上的球、小腿的锥子）：圈圈匀，少少的面看着也是圆的。prof = [(沿 ax 走多远, 半径), …]"""
    p = lathe_part(name, skin, prof, segs=segs, bone=bone)
    u = unit(np.cross(ax, (0, 1., 0)))
    p.v = p.v @ np.column_stack([u, np.cross(ax, u), ax]).T + np.asarray(at)
    p.n = round_normals(p); p.uv = None
    return p


def swordplay(cw):
    # 让握剑的右手从身侧向前刺，持盾一侧留在胸外。横走时对角两腿同时抬起。
    if cw.name in ('faint', 'swim'):
        return
    for f in range(1, cw.span + 2):
        u = (f - 1) / cw.span
        t = u * 2 * math.pi
        if cw.name in ('walk', 'run', 'attack', 'happy'):
            cw._exact_bones.update(cw.info.legs)
            slot = cw._slot('root', f)
            slot['l'] = tuple(np.asarray(slot['l']) + np.asarray(cw.info.local_vec('root', (0, 0, .002))))
            cw._exact_bones.add('root')
        if cw.name in ('walk', 'run'):
            for leg, phase in [('fl', 0), ('br', 0), ('bl', math.pi), ('fr', math.pi)]:
                k = 1.25 if cw.name == 'run' else 1
                up = max(0., math.sin(t + phase))
                side = math.cos(t + phase)
                # 横步绕髋转动时，抵消支撑腿尖因旋转产生的高差。
                dx = (.105 if leg[0] == 'f' else .146) * (1 if leg[1] == 'l' else -1)
                a = .21 * side * k
                dz = dx*math.sin(a) + .30*(math.cos(a)-1)
                cw.set(f, 'leg.' + leg, rot=[((0, 1, 0), a)], scale=1.,
                       loc=(.015 * side, 0, dz + .051 * up * k))
        if cw.name == 'attack':
            # 扑出去时四条腿跟着腿根走，脚尖慢半拍拖在后面（不然球形的大腿会和身子脱开）
            from mathutils import Matrix, Quaternion, Vector
            info, rec = cw.info, cw._slot('body', f)
            inv = info._inv3['body']
            W = inv.inverted()
            R = W @ Quaternion(rec['q']).to_matrix() @ inv
            t0 = W @ Vector(rec['l'])
            h0 = Vector(info.bone_map['body'].head_local)
            for leg in info.legs:
                p = Vector(info.bone_map[leg].head_local)
                mv = h0 + R @ (p - h0) + t0 - p
                b = min(max(-mv.y * .9, -.35), .55)
                cw.set(f, leg, rot=[((1, 0, 0), b)], scale=1., loc=(mv.x, mv.y, max(mv.z, -.02) - .30 * (1 - math.cos(b))))
            a = float(np.interp(f, [1, 9, 15, 18, 28], [0, -.22, 1, .9, 0]))
            cw.set(f, 'arm.R', rot=[((1, 0, 0), -1.16*a), ((0, 0, 1), -.27*a)], loc=(-.02*a, -.064*a, .04*a))
            cw.set(f, 'arm.L', rot=[((1, 0, 0), -.26*a), ((0, 0, 1), .35*a)], loc=(0, 0, .016*max(a, 0)))        # 盾尖别扎进地里
            cw.set(f, 'head', rot=[((1, 0, 0), -.10*a), ((0, 0, 1), -.12*a)])
        elif cw.name in ('happy', 'cast', 'hit'):
            a = math.sin(math.pi * u)**2
            for side, sign in [('L', 1), ('R', -1)]:
                cw.set(f, 'arm.' + side, rot=[((1, 0, 0), -.78*a), ((0, 0, 1), sign*.61*a)])


def clearance(cw):
    # 先校正单脚，再给骨骼插值和坐标量化留出余量。按每秒 120 次采样的最低点确定。
    from kit.motion import _plant
    if cw.name == 'swim':
        return
    if cw.name != 'faint':
        _plant(cw)
    margin = {'walk': .0012, 'run': .0030, 'attack': .0026, 'happy': .0016, 'faint': .0006}
    dz = margin.get(cw.name, .0004)
    if dz:
        up = np.asarray(cw.info.local_vec('root', (0, 0, dz)))
        for f in range(1, cw.span + 2):
            rec = cw._slot('root', f)
            rec['l'] = tuple(np.asarray(rec['l']) + up)


def crab_moves(m):
    # 收起剑盾，四腿交替向外划水。
    X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
    legs = ('leg.fl', 'leg.fr', 'leg.bl', 'leg.br')

    def swim(p, u):
        t = 2 * math.pi * u
        p.lean(9, (0, 0, .45))
        p('body', (Y, 4 * math.sin(t)), (X, 2 * math.sin(2 * t)))
        p('head', (X, -8 - 2 * math.sin(t - .5)))
        for i, leg in enumerate(legs):
            sg = 1 if leg.endswith('l') else -1
            ph = t + (0 if leg in ('leg.fl', 'leg.br') else math.pi) + (.7 if 'b' in leg[4:] else 0)
            p(leg, (Y, -sg * (20 + 17 * math.sin(ph))), (X, 16 * math.cos(ph)))
        for k, sg in (('L', 1), ('R', -1)):
            p('arm.' + k, (X, -9 + 7 * math.sin(t + (0 if sg > 0 else 1.6))), (Z, sg * 6 * math.cos(t)))
        p('ear.L', (X, 4 * math.sin(t - 1)))

    m = clips(m, {'swim': (36, True, 8, swim, lambda u: .07 + .018 * math.sin(2 * math.pi * u))}, fix=swordplay)
    return clip_tweak(m, clearance)


def build():
    m = Mon('knightcrab', gait='crawl', energy=.83, plant=False, ear_soft=.25, habit='look', attack_style='swipe', heaviness=1.0)
    m.bone('body', None, (0, 0, .17), (0, 0, .50))
    m.bone('head', 'body', (0, 0, .50), (0, -.02, .90))
    m.bone('ear.L', 'head', (0, -.31, .90), (0, -.37, 1.12))          # 角跟着头
    # 每条腿：腿根、鼓球中心、球和小腿的接缝、脚尖
    hips = {'f': [(.27, -.09, .30), (.350, -.146, .238), (.366, -.160, .176), (.387, -.182, 0)],       # 前腿的球露出肚皮一半，不陷进去
            'b': [(.34, .17, .31), (.410, .220, .252), (.440, .243, .186), (.486, .278, 0)]}
    for k, pts in hips.items():
        m.bone(f'leg.{k}l', None, pts[0], (pts[3][0], pts[3][1], 0), both=True)
    arm = [(.446, -.095, .452), (.478, -.190, .350), (.456, -.274, .298)]
    m.bone('arm.L', 'body', arm[0], arm[2], both=True)

    c = Clay(k=.055)
    c.bean([(.122, 0, 0, -.02), (.170, .285, .250, -.02), (.245, .396, .345, -.02), (.36, .438, .370, -.03), (.52, .455, .372, -.04), (.67, .446, .335, -.060),
            (.78, .378, .270, -.100), (.934, 0, 0, -.10)], bones=['body', 'head'], name='torso')
    # 壳底下的身子：贴着壳口铺满，壳沿下面露出一截蓝
    c.ell((0, .130, .415), (.432, .330, .262), bone='body', name='hull')
    c.ell((0, -.225, .605), (.462, .275, .195), bone='head', k=.06, name='jaw')
    c.ell((.228, -.230, .808), (.176, .150, .148), bone='head', k=.05, both=True, name='brow.L')
    face_p = [c.prim_id(n) for n in ('torso', 'jaw', 'brow.L', 'brow.R')]
    skin = Skin(BLUE, gradient(DEEP, axis=(0, 1, 0), lo=.05, hi=.24, alpha=.75),
                wrap(PALE, BELLY),
                wrap(PSHADE, [(0, .448), (.09, .452), (.19, .476), (.262, .505, 1), (.20, .420), (.09, .398), (0, .394)], prim=face_p),
                wrap(GREY, MASKG, prim=face_p, edge=GREY_LINE, w=.012))
    body = m.add(c.build('body', skin, tris=1270, face=False))
    # 头和身子之间宽宽地过渡，倒下、点头时肚皮不折出一道黑缝
    body.n = unit(c.grad(body.v, eps=.014))                              # 法线取大一点的范围，肚皮底下不闪碎光斑
    z = body.v[:, 2]
    t = smoothstep(.34, .70, z)
    body.w = {'head': t, 'body': 1 - t}

    # 额头的角：根圆、顶圆，外形顺顺地收上去
    from kit.parts import _tube_mesh, _wrap_part
    horn = _wrap_part('horn', *_tube_mesh([(0, -.300, .880), (0, -.362, .955), (0, -.404, 1.036), (0, -.420, 1.096)], [.080, .069, .049, .030],
                                          segs=10, samples=7, round_cap=.9), Skin(BLUE, gradient('#62ade8', axis=(0, -1, .1), lo=.38, hi=.46)), bone='ear.L')
    horn.n = round_normals(horn)
    m.add(melt(horn, body, reach=.03, until=.22))

    # 细腿：上面一个圆球，下面一节单独的锥子，中间一道真的凹缝
    for k, pts in hips.items():
        h, ball, kn, ft = map(np.array, pts)
        bone = f'leg.{k}l'
        ax = unit(ft - kn)
        L = float(np.linalg.norm(ft - kn))
        sk = Skin(BLUE, patch('#5aaae9', c=tuple(ball + (.012, -.05, .032)), r=(.040, .030, .024)),
                  strokes('#5aaae9', [[tuple(kn + ax * .045 + (0, -.05, 0)), tuple(kn + ax * .110 + (0, -.045, 0))]], w=.010, depth=.05, both=False),
                  gradient(DEEP, axis=(0, 0, -1), lo=-.07, hi=-.005, alpha=.8))
        R0 = .078
        m.add(turned(f'leg{k}_ball.L', [(-R0 * np.cos(t), R0 * np.sin(t)) for t in np.linspace(0, np.pi, 6)], ball, ax, sk, bone), both=True)
        m.add(turned(f'leg{k}.L', [(.006, 0), (.016, .040), (.040, .057), (.078, .056), (.125, .041), (L - .016, .021), (L, 0)], kn, ax, sk, bone), both=True)

    # 手臂：肩膀、前臂两个圆球，接缝是凹进去的
    claw = Clay(k=.005)
    claw.ell(arm[0], (.058, .060, .072), rot=(20, 0, 0), bone='arm.L')
    claw.ell(arm[1], (.080, .092, .080), rot=(24, 0, 0), bone='arm.L')
    claw.ell(arm[2], (.050, .046, .048), bone='arm.L', k=.018)
    m.add(claw.build('arm.L', Skin(BLUE, patch('#5aaae9', c=(.508, -.204, .398), r=(.045, .040, .026)),
                                   gradient(DEEP, axis=(0, 0, -1), lo=-.36, hi=-.29, alpha=.8)),
                     tris=184, face=False, sym=False, voxel=.0085), both=True)

    # 短剑（右手 = -X）：一片光滑的椭圆护手盘、直边的剑身；手背后面什么都不露
    hand = np.array((-arm[2][0], arm[2][1], arm[2][2]))
    d = unit(np.array([.50, -.52, -.66]))
    u_ = unit(np.cross(d, (0, -1, 0)))
    v_ = np.cross(d, u_)
    g0 = hand + d * .050
    gc = Clay(k=.01)
    gc.disc(tuple(g0), (.096, .056), .017, round=.016, rot=np.column_stack([u_, v_, d]), bone='arm.R')
    m.add(one_island(gc.build('guard', Skin('#9fb4c6'), tris=110, face=False, sym=False, voxel=.0075)))
    blade = Puff([(-.050, -.01, 1), (.050, -.01, 1), (.056, .190, 1), (.0, .268, 1), (-.056, .190, 1)], at=tuple(g0), dir=tuple(d),
                 face=(.12, -1, .55), thick=.036, rim=.007, puff_w=.05)
    V = [blade.at(x, y, z) for x, y, z in [(-.050, -.01, 0), (-.056, .192, 0), (0, .268, 0), (.056, .192, 0), (.050, -.01, 0),
                                           (0, -.01, .019), (0, .205, .019), (0, -.01, -.019), (0, .205, -.019)]]
    F = [[0, 5, 6, 1], [1, 6, 2], [6, 3, 2], [5, 4, 3, 6], [0, 1, 8, 7], [1, 2, 8], [2, 3, 8], [3, 4, 7, 8]]
    m.add(flat_decal(Part('blade', V, F, skin=Skin(GREY_HI, blade.fill('#9db1c1', [(0, -.03, 1), (.08, -.03, 1), (.08, .20, 1), (0, .30, 1)]),
                                                   blade.line(GREY_LINE, [(0, .02), (0, .18)], .005)), bone='arm.R', sharp=20), blade, res=56))

    # 小盾（左手）：银边蓝心
    out = [(0, -.02, 1), (.085, .055), (.125, .165), (.122, .295, 1), (.06, .318), (0, .352, 1), (-.06, .318), (-.122, .295, 1),
           (-.125, .165), (-.085, .055)]
    n_ = unit(np.array([-.09, -1, .06]))
    at = np.array(arm[2]) + n_ * .060 + (.030, 0, -.232)
    sh = Puff(out, at=tuple(at), dir=(.03, 0, 1), face=tuple(n_), thick=.058, rim=.012, cup=-.09, size=1.05)
    inner = [(0, .045, 1), (.055, .095), (.083, .175), (.082, .262, 1), (0, .300, 1), (-.082, .262, 1), (-.083, .175), (-.055, .095)]
    m.add(sh.part('shield', Skin(GREY, sh.edge(GREY_HI, .014), sh.fill(GREY_LINE, [(x * 1.12, .172 + (y - .172) * 1.11) for x, y, *_ in inner], sides='front'),
                                 sh.fill(BLUE, inner, sides='front'),
                                 sh.fill('#63acea', [(.004, .065), (.05, .11), (.072, .18), (.072, .252), (.004, .286)], sides='front'),
                                 # 盾背：深一点，横着一道握带
                                 sh.fill(GREY_LO, inner, sides='back'), sh.line(DARK, [(-.075, .16), (0, .172), (.075, .16)], .016, sides='back')),
                  bone='arm.L', tris=180))

    # 壳：三片叠着的大甲片，盖口齐平地扣在身上；外面一圈厚边压住交界
    s = Clay(k=.006)
    s.sdf(shell_sdf, (SC - SR - .10, SC + SR + .05), bone='body', name='shell')

    def mouth_cut(P):
        z = P[..., 2]
        y = lip_y(z)
        slope = (lip_y(z + .01) - lip_y(z - .01)) / .02
        return ((y + .012 - P[..., 1]) / np.sqrt(1 + slope ** 2)).astype(F32)
    s.sdf(mouth_cut, ((-.7, -.4, 0), (.7, .9, 1.2)), op='int', k=.01, bone='body', name='lip')
    m.add(s.build('shell', Skin(GREY, plates), tris=496, face=False, voxel=.010))
    ring = lip_ring([c, s])
    mesh = _tube_mesh([tuple(p) for p in ring], [.055] * len(ring), segs=8, samples=27, round_cap=0)
    m.add(_wrap_part('rim', *mesh, Skin(GREY, rim_tone), bone='body'))

    # 脸：带眼白的大眼睛、两个小鼻孔、大咧嘴和一颗尖牙
    face(m, body, style='bead', at=(0, -.33, .808), gap=.214, size=(.176, .182), iris='#3a6f9e', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=GREY)
    sclera_eyes(m, '#3c739f', pupil='#12304f', rim=INK, sclera='#eef7fd', frac=.72, inward=.10, fill=(.77, .78), lift=.0002)
    m.add(face_draw(body, (0, -.46, .675), [
        ('line', [(-.322, .034), (-.278, -.004), (-.18, -.031), (-.06, -.044), (.06, -.044), (.18, -.031), (.278, -.004),
                  (.322, .034)], .0110, INK),
        ('line', [(-.338, .024), (-.323, .042), (-.313, .040)], .0088, INK),
        ('line', [(.338, .024), (.323, .042), (.313, .040)], .0088, INK),
        ('fill', [(-.176, -.031), (-.108, -.044), (-.122, -.082), (-.143, -.102), (-.163, -.076)], '#ffffff'),
        ('line', [(-.176, -.031), (-.163, -.076), (-.143, -.102), (-.122, -.082), (-.108, -.044)], .0056, INK),
        ('line', [(-.060, .046), (-.040, .034)], .0086, INK),
        ('line', [(.060, .046), (.040, .034)], .0086, INK)], offset=.0034, n=12))
    for part in m.parts:
        if part.name.startswith('arm'):
            part.dense = .7
    return tex_dense(crab_moves(m), {'rim': .6, 'leg*': .6, 'shell': .8, 'horn': .6})
