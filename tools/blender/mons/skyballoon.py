# 热气球怪：橙蓝条纹的大气球（脸就在气球上），下面四面挂绳吊着藤编大篮子，火苗在气球口，
# 篮子两侧两只小手、底下两只橙色小脚。人站在篮子里（脚底高 0.078，朝正前方），火苗在头顶上方。
import math
from kit import *
from kit.base import Part
from kit.paint import _sd_poly2d
from kit.parts import _tube_mesh, _wrap_part
from mons._swim44 import clips, X, Y, Z, ss
from mons._mon32_wing import calm

ORANGE, ODARK, OLIGHT = '#fb7343', '#d9552f', '#ffa477'
BLUE, BDARK = '#4ba2e6', '#3783bd'
INK = '#4a2018'
CANE, CLIGHT, CDARK, CGAP = '#b98150', '#d7a56d', '#8d5c38', '#5e3a24'
ROPE, ROPED = '#d9b487', '#9a7048'

# 气球整个抬高 DZ：篮底到火苗要比主角高（游戏里按 3.2 格缩放，主角 1.2 格约合 0.47）
DZ = .125
# 气球外形（高, 半径），从下面的口往上
BALL = [(.612, 0.0), (.598, .090), (.628, .146), (.678, .218), (.758, .284), (.858, .312), (.955, .298),
        (1.045, .244), (1.108, .160), (1.140, .078), (1.148, 0.0)]
# 气球是篮子的两倍宽（原画 1.96 倍）：横着放大 BX、口往上放大 BZ（原画的气球差不多是圆的，别压扁）
BX, BZ = 1.16, 1.17
up = lambda h: .612 + (h - .612) * BZ + DZ                     # 原画量的高 → 模型里的高
BALL = [(up(h), r * BX) for h, r in BALL]
# 竖条纹的分界（离正前方几度）：正中一条宽橙，往两边蓝橙相间
EDGES = [23, 48, 71, 97, 122, 148]


def stripes(ctx, col):
    x, y, z = ctx.pos[:, 0].astype(float), ctx.pos[:, 1].astype(float), ctx.pos[:, 2].astype(float)
    a = np.degrees(np.abs(np.arctan2(x, -y)))
    r = np.hypot(x, y)
    k = np.searchsorted(EDGES, a)
    x, z = x / BX, (z - DZ - .612) / BZ + .612                 # 花纹还按原来量的尺寸画
    out = col.copy()
    out[k % 2 == 1] = rgb(BLUE)
    # 下半截暗一档（照原画的二分阴影）
    low = 1 - smoothstep(.675, .70, z - .10 * x)
    dark = np.where((k % 2 == 1)[:, None], rgb(BDARK), rgb(ODARK))
    out = out * (1 - low[:, None]) + dark * low[:, None]
    # 条与条之间的深色缝线（按实际长度量，上下一样粗）
    d = np.min(np.abs(a[:, None] - np.array(EDGES)[None, :]), 1)
    line = 1 - smoothstep(.0036, .0058, np.radians(d) * r)
    out = out * (1 - line[:, None]) + rgb('#6e2c20') * line[:, None]
    # 左上的两点高光
    for (hx, hz, rx, rz, tilt) in ((-.098, 1.025, .029, .058, -28), (-.147, .948, .016, .021, 0)):
        t = math.radians(tilt)
        u = (x - hx) * math.cos(t) + (z - hz) * math.sin(t)
        v = -(x - hx) * math.sin(t) + (z - hz) * math.cos(t)
        h = (1 - smoothstep(.85, 1.1, np.hypot(u / rx, v / rz))) * (y < 0)
        out = out * (1 - h[:, None]) + rgb(OLIGHT) * h[:, None]
    return out


def weave(ctx, col):
    """藤编：一圈一圈的横条压着竖条，错开一格"""
    x, y, z = ctx.pos[:, 0].astype(float), ctx.pos[:, 1].astype(float), ctx.pos[:, 2].astype(float)
    a = np.arctan2(x, -y) / (2 * math.pi) * 22
    row = (z - .068) / .043
    i = np.floor(row)
    fr = row - i
    u = a + .5 * (i % 2)
    fu = u - np.floor(u)
    out = col.copy()
    strand = (fu > .22)
    out[strand] = rgb(CANE)
    top = strand & (fr > .55) & (fr < .86)
    out[top] = rgb(CLIGHT)
    out[~strand] = rgb(CDARK)
    post = (~strand) & (fu < .07) | (~strand) & (fu > .17) & (fu <= .22)
    out[post] = rgb(CGAP)
    gap = (fr < .13)
    out[gap] = rgb(CGAP)
    # 篮子里面暗一点
    r = np.hypot(x, y)
    inner = (r < .166) & (z > .073)
    out[inner] = out[inner] * .72
    floor = (r < .158) & (z < .093) & (z > .073)
    out[floor] = rgb('#8a5c3a')
    return out


def twist(n, col):
    """绳子拧的斜纹"""
    def f(ctx, c):
        x, y, z = ctx.pos[:, 0], ctx.pos[:, 1], ctx.pos[:, 2]
        u = np.arctan2(x, -y) / (2 * math.pi) * n + z * 14
        m = (u - np.floor(u)) < .2
        c = c.copy()
        c[m] = rgb(col)
        return c
    return f


def torus(name, skin, z, r, t, segs, n=6, bone='body'):
    """一个圆环（首尾接上，中间是空的）"""
    V, F = [], []
    for i in range(n):
        v = -math.pi / 2 + 2 * math.pi * i / n
        for j in range(segs):
            u = 2 * math.pi * j / segs
            rr = r + t * math.cos(v)
            V.append((rr * math.cos(u), rr * math.sin(u), z + t * math.sin(v)))
    for i in range(n):
        a, b = i * segs, (i + 1) % n * segs
        for j in range(segs):
            k = (j + 1) % segs
            F.append([a + j, a + k, b + k, b + j])
    return Part(name, np.array(V), F, skin=skin, bone=bone)


def rim_loop(name, a, c, R, n=8, w=.0215, t=.0085):
    """绕着篮口粗边的一道绳箍：a = 在哪个方向，c = 粗边的（半径, 高），R = 箍的半径，w / t = 半宽 / 半厚"""
    out, tan = np.array([math.sin(a), -math.cos(a), 0.]), np.array([math.cos(a), math.sin(a), 0.])
    cen = out * c[0] + np.array([0, 0, c[1]])
    V, U, F = [], [], []
    sec = [(-w, -.7 * t), (-w * .62, t), (0, -.2 * t), (w * .62, t), (w, -.7 * t)]      # 绳子两边各一道、中间一条沟
    for i in range(n):
        g = 2 * math.pi * i / n
        d = out * math.cos(g) + np.array([0, 0, 1.]) * math.sin(g)
        for x, h in sec:
            V.append(cen + d * (R + h) + tan * x)
            U.append((i / n, .5 + .5 * x / w))
    k = len(sec)
    for i in range(n):
        for j in range(k - 1):
            p, q = i * k, (i + 1) % n * k
            F.append([p + j, p + j + 1, q + j + 1, q + j])

    p = Part(name, np.array(V), F, skin=Skin('#ecd3a8'), bone='body', uv=np.array(U))
    # 贴图只有一条：横过绳箍的颜色，中间深、两边浅
    k = np.abs(np.linspace(-1, 1, 24))
    g = np.clip(1 - k / .22, 0, 1)[:, None] ** .5
    col = rgb('#ecd3a8') * (1 - g) + rgb(ROPED) * g
    e = np.clip((k - .80) / .2, 0, 1)[:, None]
    col = col * (1 - e) + rgb('#b98f5e') * e
    img = np.zeros((4, 24, 4), np.uint8)
    img[..., :3] = np.clip(np.round(col * 255), 0, 255)[None]
    img[..., 3] = 255
    p.img, p.img_uv = img, np.stack([p.uv[:, 1] * 23 / 24 + .5 / 24, 1 / 8 + 3 / 4 * np.abs(2 * p.uv[:, 0] - 1)], 1)
    v = p.v
    f = p.f[1]                                                   # 面朝外
    nr = np.cross(v[f[1]] - v[f[0]], v[f[2]] - v[f[0]])
    if nr @ (v[list(f)].mean(0) - cen) < 0:
        p.f = [q[::-1] for q in p.f]
    return p


def flame_part(m, z0, H=.097):
    """气球口下面飘着的一朵火：一颗厚厚的水滴、尖尖的头，左右各一条小火舌，里面一滴黄芯。四面看都是它"""
    c = Clay(k=.010)
    c.tube([(0, 0, z0 + .034), (.003, 0, z0 + .058), (-.003, 0, z0 + .078), (.004, 0, z0 + H)],
           r=[.0355, .0270, .0125, .0012], bone='prop.flame', name='drop')
    for s, h in ((1, .060), (-1, .068)):
        c.tube([(s * .026, 0, z0 + .026), (s * .044, 0, z0 + .040), (s * .044, 0, z0 + h)], r=[.018, .0100, .001],
               bone='prop.flame', name='tongue%d' % (s > 0), k=.006)
    core = smooth_poly([(-.001, .009), (.018, .014), (.022, .028), (.012, .044), (.004, .064, 1), (-.006, .048), (-.013, .040),
                        (-.021, .028), (-.018, .014)])

    def yellow(ctx, cur):
        x, y, v = ctx.pos[:, 0], ctx.pos[:, 1], ctx.pos[:, 2] - z0
        side = np.abs(x) > np.abs(y)
        u = np.where(side, y * np.sign(x) * 2.2, -x * np.sign(y) * 1.12).astype(np.float32)   # 侧面那滴窄一点，正面看不到它
        d = _sd_poly2d(u, v.astype(np.float32), core)
        k = (1 - smoothstep(-.0012, .0012, d))
        return cur * (1 - k[:, None]) + rgb('#fecf43') * k[:, None]
    p = c.build('flame', Skin('#fb6f22', yellow, shade=0), tris=210, face=False, voxel=.0038)
    p.glow, p.loose = .85, True
    m.add(p)


def build():
    m = Mon('skyballoon', gait='float', hover=.07, habit='look', energy=.7, idle_sec=3.2, attack_style='lunge')
    m.bone('body', None, (0, 0, .22), (0, 0, .60 + DZ))
    m.bone('head', 'body', (0, 0, .60 + DZ), (0, 0, .90 + DZ))
    m.bone('arm.L', 'body', (.175, -.02, .19), (.24, -.03, .12), both=True)
    m.bone('leg.L', 'body', (.082, -.05, .085), (.082, -.07, .01), both=True)
    m.bone('prop.flame', 'head', (0, 0, .47 + DZ), (0, 0, .58 + DZ))

    ball = m.add(lathe_part('balloon', Skin(ORANGE, stripes, shade=.12), BALL, segs=28, bone='head', n_rows=19))
    ball.dense = 1.15
    # 气球口的一圈布边
    m.add(torus('mouth_ring', Skin(ODARK), .599 + DZ, .103, .018, 20, bone='head'))

    face(m, ball, style='bead', at=(0, -.38, up(.862)), size=(.060, .066), gap=.094, iris=INK, pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=ORANGE)
    smile = m.add(face_draw(ball, (0, -.38, up(.806)), [('line', [(-.043, .011), (-.021, -.009), (0, -.015), (.021, -.009),
                                                                  (.043, .011)], .0100, INK)], n=9))
    # 嘴的贴片用气球真正的圆法线：照着一格一格的面取，明暗交界的地方会露出贴片的方角
    prof = catmull(np.array(BALL[2:]), 160)
    slope = np.interp(smile.v[:, 2], prof[:, 0], np.gradient(prof[:, 1]) / np.gradient(prof[:, 0]))
    ra = np.hypot(smile.v[:, 0], smile.v[:, 1])
    smile.n = unit(np.stack([smile.v[:, 0] / ra, smile.v[:, 1] / ra, -slope], 1))

    basket = m.add(lathe_part('basket', Skin(CANE, weave, shade=.12),
                              [(.062, 0.0), (.064, .135), (.085, .160), (.155, .176), (.245, .186), (.262, .172),
                               (.245, .160), (.083, .150), (.078, 0.0)], segs=28, bone='body'))
    basket.dense = 1.35
    m.add(torus('rim', Skin(CLIGHT, twist(26, CDARK)), .256, .180, .022, 30, n=7))
    m.add(torus('base', Skin(CANE, twist(26, CDARK)), .074, .150, .014, 26, n=5))

    # 六根挂绳（正前方留空，人看得出去），下头一个绳结
    for i, deg in enumerate((34, 90, 146)):
        a = math.radians(deg)
        lo = np.array([.180 * math.sin(a), -.180 * math.cos(a), .262])
        hi = np.array([.236 * math.sin(a), -.236 * math.cos(a), .681 + DZ])
        mesh = _tube_mesh([lo, (lo + hi) / 2, hi], [.0115, .0115, .0115], segs=5, samples=8, round_cap=.7, cap0=False)
        rope = strip_decal(_wrap_part('rope%d.L' % i, *mesh, Skin(ROPE), bone='body'))
        # 篮子和气球各走各的：绳子从下到上匀着过渡，弯成一道顺的弧，不会在半截折一下
        t = np.clip((rope.v[:, 2] - .28) / (.66 + DZ - .28), 0, 1).astype(np.float32)
        rope.w, rope.bone = {'body': 1 - t, 'head': t}, None
        m.add(rope, both=True)
        # 绳结：浅色的绳子在篮口的粗边上绕两道，中间一条深沟
        m.add(rim_loop('knot%d.L' % i, a, (.180, .256), .0305), both=True)

    # 两只小手（篮子两侧的藤色小团）和两只橙色小脚
    hand = _tube_mesh([(.188, -.027, .206), (.205, -.03, .175), (.214, -.035, .128), (.208, -.04, .108)],
                      [.018, .032, .038, .024], segs=8, samples=6, round_cap=.7)
    m.add(_wrap_part('hand.L', *hand, Skin('#c58c58', gradient('#a56f42', axis=(0, 0, -1), lo=-.16, hi=-.11)),
                     bone='arm.L'), both=True)
    c = Clay(k=.02)
    c.ell((.080, -.066, .0325), (.050, .062, .0325), bone='leg.L', name='foot')
    c.ell((.080, -.035, .044), (.034, .036, .022), bone='leg.L', name='shin')
    m.add(c.build('foot.L', Skin(ORANGE, gradient(ODARK, axis=(0, 0, -1), lo=-.045, hi=-.01)), tris=130, face=False),
          both=True)

    flame_part(m, .470 + DZ)

    tex_dense(m, {'rope*': .5, 'knot*': .5, 'hand*': .6, 'foot*': .5, 'rim': .9, 'base': .6, 'mouth_ring': .4,
                  'flame*': 1.1})
    return moves(m)


def moves(m):
    def flame(p, t, k=1.):
        p('prop.flame', scale=(1 + .08 * k * math.sin(3 * t), 1 + .08 * k * math.sin(3 * t), 1 + .10 * k * math.sin(2 * t + 1)))

    def air(hover, sway, pitch):
        def fn(p, u):
            t = 2 * math.pi * u
            p('root', loc=(0, 0, hover + .028 * math.sin(t)))
            p('body', (X, pitch * .4 + 1.2 * math.sin(t - .9)), (Y, sway * math.sin(t)))
            p('head', (Y, -.55 * sway * math.sin(t - .5)), (X, -pitch * .2))
            for k, s in (('L', 1), ('R', -1)):
                p('arm.' + k, (Y, -s * (12 + 8 * math.sin(t - 1.2))))
                p('leg.' + k, (X, 14 + 9 * math.sin(t - 1.4 + .5 * s)))
            flame(p, t, 1.4 if hover > .2 else 1.)
        return fn

    def kneel(p, u):
        q = ss(u / .92)
        # 降到篮子底坐在地上：小脚往前一收，藏到篮子前面；篮子保持水平
        p('root', loc=(0, 0, .07 * (1 - q) - .046 * q))
        for k, s in (('L', 1), ('R', -1)):
            p('leg.' + k, (X, -82 * q), loc=(0, -.085 * min(1., 1.9 * q), .030 * q))   # 先往前伸、再翘起来，脚尖不穿篮底
            p('arm.' + k, (Y, -s * 22 * q))
        p('head', scale=(1 + .012 * q, 1 + .012 * q, 1.0))

    def fix(cw):
        if cw.name in ('walk', 'run', 'attack', 'happy'):     # 气球和篮子别拧得太厉害，绳子才像绷着的
            calm(cw, 'head', .5)

    return clips(m, {'fly': (36, True, 8, air(.30, 3.2, 8), None),
                     'glide': (72, True, 8, air(.30, 1.4, 4), None),
                     'kneel': (24, False, 6, kneel, None)}, fix=fix)
