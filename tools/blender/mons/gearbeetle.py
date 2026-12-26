# 齿轮甲虫：灰蓝的大头甲虫龙崽，背上扣着一个又宽又低的圆壳（顶上一排往后倒的细尖刺，两侧各一组带真孔的橙色厚齿轮，壳下沿一圈薄边、
# 边上开着橙色小窗），淡蓝的下脸和胸口、眼睛上面一道橙、两眼之间一根弯角和一颗橙宝石，两根细触须顶着小齿轮，
# 两对细长的薄翅从脸后面往后斜斜搭着，四条短腿：上节圆、下节像护腕、四个圆脚趾
import math
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from kit.eyes import *
from mons.crowlet import extra, deg, X, Y, Z
from mons.cloudchick import Blade
from mons.festivalwing import use_slim, lift_root, soften

STEEL, DARK, LINE, PALE, PSHADE = '#8a9ca9', '#5f717c', '#372b27', '#ddecf3', '#b4cbd8'
AMBER, ADARK, WING, VEIN, EDGE = '#f9ad34', '#c4761c', '#e9eef6', '#4f4a52', '#8f9aa8'
DOME, DR = (0, .19, .38), (.304, .360, .392)         # 圆壳：中心、三个半径
RIM_Y, RIM_Z = [-.20, -.05, .08, .25, .56], [.415, .315, .250, .200, .178]      # 壳下沿：脸后面高，往后低


def rim_z(y):
    return np.interp(y, RIM_Y, RIM_Z)


def dome(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    r = np.sqrt((x / DR[0]) ** 2 + ((y - DOME[1]) / DR[1]) ** 2 + ((z - DOME[2]) / DR[2]) ** 2)
    return np.maximum((r - 1) * .29, (rim_z(y) - z) * .95).astype(np.float32)


def cone(name, pts, radii, col, bone, segs=6, samples=8, layers=(), cap=0, ry=None):
    return strip_decal(_wrap_part(name, *_tube_mesh(pts, radii, ry, segs=segs, samples=samples, round_cap=cap),
                                  Skin(col, *layers), bone=bone))


def ring_gear(name, at, d, size, thick, teeth, bone, spin=0., sink=.3, up=(0, 0, 1), hole=.36, lift=.010):
    """厚齿轮：中间是真的孔，孔边一圈凸起的深橙色内环，齿有厚度。颜色只跟「沿截面走了多远」有关，贴图上只占一小条"""
    R = size / 2
    z = unit(np.array(d, float)); x = unit(np.cross(np.array(up, float), z)); y = np.cross(z, x)
    o = np.array(at, float) - z * thick * sink
    n = 2 * teeth
    step = 2 * math.pi / teeth
    ang, rad = [], []
    for i in range(teeth):
        a = i * step + math.radians(spin)
        ang += [a - .34 * step, a - .19 * step, a + .19 * step, a + .34 * step]
        rad += [R * .77, R, R, R * .77]
    ang, rad = np.array(ang), np.array(rad)
    ca = np.array([(ang[2 * j] + ang[2 * j - 1]) / 2 - (math.pi if j == 0 else 0) for j in range(n)])
    # 截面从外往里：外圈底 → 外圈顶 → 内环脚 → 内环顶外缘 → 内环顶里缘 → 孔底
    rings = [(ang, rad, 0.), (ang, rad, thick), (ca, np.full(n, R * .60), thick), (ca, np.full(n, R * .56), thick + lift),
             (ca, np.full(n, R * hole), thick + lift), (ca, np.full(n, R * hole), thick * .06)]
    s = np.cumsum([0, thick, R * .3, lift * 1.4, R * (.56 - hole), thick])
    s = s / s[-1]
    V, UV, row = [], [], []
    for (a, r, h), u in zip(rings, s):
        row.append(len(V))
        for j in range(len(a)):
            V.append(o + x * math.cos(a[j]) * r[j] + y * math.sin(a[j]) * r[j] + z * h)
            UV.append((u, (j % 2) if len(a) > n else (j % 2)))
    F = []
    K = len(ang)
    for j in range(K):
        F.append([row[0] + j, row[0] + (j + 1) % K, row[1] + (j + 1) % K, row[1] + j])
    for j in range(n):                                      # 齿那一圈（一圈点数是内环的两倍）和内环缝起来
        q = [row[1] + (2 * j - 1) % K, row[1] + 2 * j, row[1] + (2 * j + 1) % K]
        c0, c1 = row[2] + j, row[2] + (j + 1) % n
        F += [[q[0], q[1], c0], [q[1], q[2], c0], [q[2], c1, c0]]
    for k in (2, 3, 4):
        for j in range(n):
            F.append([row[k] + j, row[k] + (j + 1) % n, row[k + 1] + (j + 1) % n, row[k + 1] + j])
    # 背面封一个底、孔底也封上（都埋在壳里看不见），整个齿轮是封闭的，从哪边都看不穿
    b0 = len(V)
    for j in range(K):
        V.append(V[row[0] + j]); UV.append((.05, .5))
    V.append(o); UV.append((.05, .5))                       # 从中心扇形封（齿轮轮廓是凹的，整块封会把齿缝也糊上）
    for j in range(K):
        F.append([b0 + K, b0 + (j + 1) % K, b0 + j])
    b1 = len(V)
    for j in range(n):
        V.append(V[row[5] + j]); UV.append((.98, .5))
    F.append([b1 + j for j in range(n)])
    p = Part(name, np.array(V), F, skin=Skin(AMBER), bone=bone, sharp=38., keep=True, line=.8)
    W = 64
    img = np.zeros((4, W, 4), np.uint8); img[..., 3] = 255
    for i in range(W):
        u = (i + .5) / W
        c = '#d98a26' if u < s[1] else AMBER if u < s[2] else '#ffd37a' if u < s[3] else ADARK if u < s[4] else '#8a5216'
        img[:, i, :3] = np.round(rgb(c) * 255)
    p.img = img
    p.uv = np.zeros((len(V), 2))
    p.img_uv = np.array(UV) * (1, .16) + (0, .4)
    return p


def open_gear(name, at, d, size, thick, teeth, bone, hole=.40, up=(0, 0, 1)):
    """触须顶上的小齿轮：两面都一样，中间的孔是真的通的"""
    R = size / 2; z = unit(np.array(d, float)); x = unit(np.cross(np.array(up, float), z)); y = np.cross(z, x)
    st = 2 * math.pi / teeth
    ang = np.concatenate([[i * st - .33 * st, i * st - .20 * st, i * st + .20 * st, i * st + .33 * st] for i in range(teeth)])
    rad = np.tile([R * .74, R, R, R * .74], teeth); K, n = len(ang), 2 * teeth
    ca = np.array([(ang[2 * j] + ang[2 * j - 1]) / 2 - (math.pi if j == 0 else 0) for j in range(n)])
    o = np.array(at, float)
    ring = lambda a, r, h: [o + x * math.cos(q) * w + y * math.sin(q) * w + z * h for q, w in zip(a, r)]
    h = thick / 2; ri = np.full(n, R * hole)
    V = ring(ang, rad, h) + ring(ang, rad, -h) + ring(ca, ri, h) + ring(ca, ri, -h) + ring(ca, ri, h) + ring(ca, ri, -h)
    A, B, C, D, C2, D2 = 0, K, 2 * K, 2 * K + n, 2 * K + 2 * n, 2 * K + 3 * n
    F = []
    for j in range(K):
        k = (j + 1) % K; F.append([B + j, B + k, A + k, A + j])
    for j in range(n):
        q0, q1, q2, k = (2 * j - 1) % K, 2 * j, (2 * j + 1) % K, (j + 1) % n
        F += [[A + q0, A + q1, C + j], [A + q1, A + q2, C + j], [A + q2, C + k, C + j]]
        F += [[B + q1, B + q0, D + j], [B + q2, B + q1, D + j], [D + k, B + q2, D + j]]
        F.append([C2 + j, C2 + k, D2 + k, D2 + j])
    p = Part(name, np.array(V), F, skin=Skin(AMBER), bone=bone, sharp=38., keep=True, line=.8)
    img = np.zeros((4, 32, 4), np.uint8); img[..., 3] = 255
    for i in range(32):
        img[:, i, :3] = np.round(rgb('#9a5c14' if i < 10 else AMBER) * 255)
    p.img = img; p.uv = np.zeros((len(V), 2))
    p.img_uv = np.array([(u, .35 + .3 * (j % 2)) for u, cnt in ((.62, K), (.92, K), (.42, n), (.42, n), (.05, n), (.22, n)) for j in range(cnt)])
    return p


def wing(m, bone, tipbone, at, tip, face, W, tris=None):
    """一片细长的薄翅：根很尖、中间偏外最宽；脉是细细的小格子；前后两节骨头（根节 + 梢节）"""
    at, tip = np.array(at, float), np.array(tip, float)
    L = float(np.linalg.norm(tip - at)); d = (tip - at) / L; H = W / 2
    out = [(-.009, -.02), (-H * .50, L * .20), (-H * .94, L * .48), (-H * 1.0, L * .72), (-H * .62, L * .93), (H * .12, L),
           (H * .70, L * .93), (H * 1.0, L * .73), (H * .90, L * .47), (H * .42, L * .19), (.009, -.02)]
    f = Blade(out, at=at, dir=d, face=face, thick=.014, rim=.004, grid=.19, tol=.0016, puff_w=.04)
    mid = f.at(0, L * .45)
    m.bone(bone + '.L', 'spine2', tuple(at), mid, both=True)
    m.bone(tipbone + 'L', bone + '.L', mid, tuple(tip))
    m.bone(tipbone + 'R', bone + '.R', mirror(mid), mirror(tip))
    q = lambda *pts: [(a * H, b * L) for a, b in pts]
    net = [q((0, 0), (-.34, .30), (-.40, .55), (-.30, .90)), q((0, 0), (.30, .28), (.42, .55), (.36, .92)),
           q((-.92, .40), (-.40, .50)), q((-.40, .50), (.38, .42)), q((.38, .42), (.94, .53)), q((-.40, .64), (-1.0, .76)),
           q((-.40, .64), (.42, .60)), q((.42, .60), (1.0, .72)), q((-.36, .78), (.02, .80), (.42, .75)), q((-.36, .78), (-.86, .88)),
           q((.42, .75), (.86, .87)), q((.02, .80), (.06, .97))]
    bar = [(-H * .30, L * .14), (-H * .80, L * .48), (-H * .88, L * .72), (-H * .56, L * .90), (H * .05, L * .975)]            # 前缘一道厚厚的灰蓝硬边
    skin = Skin(WING, f.along('#8d9aa8', .40, -.05, alpha=.85),
                f.fill('#f4f6fa', q((-.30, .54), (.30, .50), (.34, .58), (-.32, .62)), alpha=.75),
                f.fill('#f4f6fa', q((.50, .60), (.88, .66), (.82, .80), (.50, .74)), alpha=.7),
                f.fill('#f4f6fa', q((-.88, .60), (-.50, .62), (-.52, .72), (-.86, .70)), alpha=.7),
                f.fill('#f4f6fa', q((-.24, .84), (-.04, .84), (0, .95), (-.20, .93)), alpha=.7),
                f.line('#7f919f', bar, .0150, taper=False), *[f.line(VEIN, v, .0036, taper=False) for v in net], f.edge(VEIN, .0078, .002), shade=0)
    p = f.part(bone + '.L', skin, bone=bone + '.L')
    flat_decal(p, f, res=150)
    _, y, _ = f.local(p.v)
    s = smoothstep(.35 * L, .58 * L, y)
    p.w = {bone + '.L': (1 - s).astype(np.float32), tipbone + 'L': s.astype(np.float32)}; p.bone = None
    p.line = .7
    add_lr(m, p)


def shell_paint(ids):
    """圆壳：贴着下沿一圈橙色大窗（每边三扇，黑框，里面露出一点深色的小齿轮），壳面几道浅浅的弧光"""
    def f(ctx, col):
        p = ctx.pos
        a = np.degrees(np.arctan2(np.abs(p[:, 0]), -(p[:, 1] - DOME[1])))          # 0 = 正前，180 = 正后，左右一样
        z = p[:, 2] - rim_z(p[:, 1])
        on_ = np.isin(ctx.prim, ids) & (np.hypot(p[:, 0] / DR[0], (p[:, 1] - DOME[1]) / DR[1]) > .5)
        for a0, a1, z1 in ((40, 66, .115), (78, 114, .135), (126, 162, .130)):
            top = z1 + .012 * np.sin((a - a0) / (a1 - a0) * math.pi)
            r = .29 * math.radians(1)                                              # 一度大约多宽
            d = np.maximum(np.maximum((a0 - a) * r, (a - a1) * r), np.maximum(.030 - z, z - top))
            col = mix(col, LINE, (smoothstep(.0085, .0065, d) * on_)[:, None])
            amb = mix(rgb(AMBER)[None], '#dd8a22', smoothstep(.075, .050, z)[:, None])
            am = (a0 + a1) / 2 + 5
            amb = mix(amb, '#7d8f9a', smoothstep(.004, .0, np.hypot((a - am) * r, (z - .040) * 1.1) - .030)[:, None])
            col = np.where((on_ & (d < 0))[:, None], amb, col)
        # 背后的甲缝：正中一道、两边各一道弧、腰上一道横的；缝旁边一道亮棱，缝边几颗铆钉
        x, y = np.abs(p[:, 0]), p[:, 1]
        rear = np.isin(ctx.prim, ids) & (y > .16)
        zz = p[:, 2]
        arc = x - (.150 - .55 * np.maximum(zz - .50, 0) ** 2 * 3)
        belt = zz - (.385 + .06 * np.maximum(y - .30, 0))
        for d, lim in ((x, rear & (zz > .40)), (arc, rear & (zz > .39) & (y > .24)), (belt, rear)):
            col = mix(col, '#b9cad4', (aa_mask(np.abs(d - .017) - .0070, .003) * lim)[:, None])
            col = mix(col, '#5f717c', (aa_mask(np.abs(d + .014) - .0080, .003) * lim)[:, None])
            col = mix(col, LINE, (aa_mask(np.abs(d) - .0062, .002) * lim)[:, None])
        for rx, rz in ((.045, .430), (.108, .430), (.195, .430), (.045, .660), (.112, .575), (.195, .520), (.255, .335)):
            q = np.hypot(x - rx, zz - rz)
            col = mix(col, LINE, (aa_mask(q - .0155, .002) * (rear & (y > .30)))[:, None])
            col = mix(col, '#c9d6de', (aa_mask(q - .0095, .002) * (rear & (y > .30)))[:, None])
        for k in range(3):                                                  # 屁股正中下面三道散热缝
            d = np.maximum(x - .052 + .008 * k, np.abs(zz - (.340 - .040 * k)) - .0085)
            col = mix(col, LINE, (aa_mask(d, .002) * (rear & (y > .36)))[:, None])
        return col
    return f


def knee(y0):
    """上节和护腕之间那道线：绕腿一整圈，前面低一点、后面高一点"""
    def f(ctx, col):
        p = ctx.pos
        d = np.abs(p[:, 2] - .160 - .16 * (p[:, 1] - y0))
        t = p[:, 2] - .160 - .16 * (p[:, 1] - y0)                        # 护腕：上口一圈亮边，下面深一号
        col = mix(col, '#c3d1da', (smoothstep(.020, .017, np.abs(t + .022)) * .9)[:, None])
        col = mix(col, '#6f828f', (smoothstep(-.040, -.048, t) * smoothstep(.050, .062, p[:, 2]) * .65)[:, None])
        return mix(col, LINE, smoothstep(.0080, .0056, d)[:, None])
    return f


def beetle_eye(side=1, size=128, aa=4):
    """眼睛：深边框、一圈白眼白、大大的棕眼珠，上深下浅，左上一个大高光"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa)
    s = 1. if side >= 0 else -1.
    eye = cv.sd_ellipse(0, 0, .80, .90)
    cv.fill(eye, '#ffffff'); cv.push_clip(eye)
    ix = -s * .07
    cv.fill(cv.sd_ellipse(ix, .06, .60, .72), '#3c2116')
    cv.fill(cv.sd_ellipse(ix, -.02, .53, .63), '#6d432b')
    cv.fill(cv.sd_ellipse(ix, -.38, .36, .26), '#a5744f', soft=.08)
    cv.fill(cv.sd_ellipse(ix, .10, .34, .42), '#2a140d')
    cv.pop_clip()
    cv.fill(cv.sd_ellipse(ix - .22, .38, .20, .22), '#ffffff')
    cv.fill(cv.sd_ellipse(ix + .26, -.26, .09, .10), '#ffffff')
    cv.stroke(eye, LINE, width=.11)
    return cv.render()


def build():
    m = Mon('gearbeetle', gait='quad', habit='look', energy=.95, ear_soft=.8, wing_speed=1.6, attack_style='lunge')
    quad_rig(m, hip=(0, .22, .33), chest=(0, -.08, .38), top=(0, -.30, .66), legs=(.168, -.280, .125, .26))
    tip_at = (.232, -.452, .790)
    m.bone('ear.L', 'head', (.100, -.340, .590), tip_at, both=True)
    c = Clay(k=.012)
    # 身子：又宽又低，胸口在脑袋下面鼓出来
    c.ell((0, -.05, .345), (.205, .20, .165), bone='spine2', name='thorax', k=.03)
    c.ell((0, .200, .300), (.245, .315, .180), bone='body', name='rump', k=.05)
    c.ell((0, .02, .228), (.195, .345, .118), bone='body', name='belly', k=.05)
    c.ell((0, -.215, .245), (.190, .243, .140), bone='spine2', name='chest', k=.05)
    c.sdf(dome, ((-.34, -.21, .17), (.34, .60, .83)), bone='spine2', k=.010, name='dome')
    c.ell((0, -.325, .455), (.257, .210, .185), bone='head', name='head', k=.030)
    c.ell((0, -.358, .365), (.255, .196, .124), bone='head', name='muzzle', k=.05)
    ids = {n: c.prim_id(n) for n in ('head', 'muzzle', 'belly', 'rump', 'thorax', 'dome', 'chest')}
    face_ids = [ids['head'], ids['muzzle']]
    under = [ids['belly'], ids['rump'], ids['thorax'], ids['chest']]
    skin = Skin(STEEL,
                gradient('#a4b5c0', axis=(0, -.2, 1), lo=.50, hi=.80, alpha=.8, prim=ids['dome']),
                prim_color([ids['rump'], ids['thorax']], '#70828e'),
                patch(PALE, c=(0, -.26, .19), r=(.158, .52, .22), prim=under, edge_col=AMBER, edge_w=.017),
                strokes('#7f97a5', [[(-.13, -.38, .222), (-.07, -.43, .204), (0, -.45, .198), (.07, -.43, .204), (.13, -.38, .222)],
                                    [(-.10, -.36, .166), (-.05, -.40, .154), (0, -.41, .150), (.05, -.40, .154), (.10, -.36, .166)]], w=.0042, depth=.07,
                        both=False, prim=under),
                shell_paint([ids['dome']]),
                strokes('#c3d0d8', [[(.085, .06, .785), (.160, .02, .700), (.205, .01, .62)]], w=.009, dir=(-.6, .4, -.7), depth=.08, both=True, prim=ids['dome']),
                *[patch(AMBER, shape='front', c=(0, 0, 0), prim=face_ids, depth=-.25,
                        poly=smooth_poly([(sg * x, z) for x, z in [(.094, .400), (.086, .480), (.125, 0.542), (.185, 0.536),
                                                                  (.232, 0.490), (.244, 0.430), (.200, 0.400), (.120, 0.400)]])) for sg in (1, -1)],
                patch(PALE, shape='front', c=(0, 0, 0), prim=face_ids, depth=-.22, edge_col=PSHADE, edge_w=.006,
                      poly=smooth_poly([(0, 0.200), (.14, 0.220), (.250, 0.290), (.272, 0.380), (.242, 0.435), (.190, 0.420),
                                        (.105, 0.408), (.060, 0.435), (0, 0.430)], sym=True)),
                patch(PSHADE, shape='front', c=(0, 0, 0), prim=face_ids, depth=-.22, alpha=.45,
                      poly=smooth_poly([(0, 0.130), (.15, 0.160), (.27, 0.300), (.17, 0.268), (0, 0.255)], sym=True)),
                shade=.12)
    body = m.add(c.build('body', skin, tris=650, face=((-.30, -.58, .30), (.30, -.40, .66)), voxel=.0088))
    # 腿单独做：上节一颗长圆、下节像护腕、脚掌前面四个圆脚趾，外侧两颗小圆钉（只有前腿有）
    for bone, x, y in [('leg.fl', .160, -.280), ('leg.bl', .188, .125)]:
        g = Clay(k=.003)
        g.ell((x + .006, y, .240), (.074, .082, .086), bone=bone, name='plate', k=.003)
        g.tube([(x + .006, y - .010, .172), (x + .008, y - .024, .120), (x + .010, y - .034, .066)], r=[.062, .047, .054], bone=bone, k=.003, name='cuff')
        g.ell((x + .006, y - .066, .040), (.054, .074, .040), bone=bone, k=.008, name='paw')
        for i, (dx, dy) in enumerate([(-.0405, .012), (-.0143, -.004), (.0143, -.004), (.0405, .012)]):
            g.ell((x + .006 + dx, y - .122 + dy, .024), (.0165, .036, .024), bone=bone, k=.002, name=f'toe{i}')
        if bone == 'leg.fl':
            for i, (dy, z) in enumerate([(.006, .212), (-.018, .118)]):
                g.ell((x + .066, y + dy - .006, z - .004), (.025, .027, .027), bone=bone, k=.001, name=f'stud{i}')
        cl = [[(x + .006 + d, y - .154, .040), (x + .006 + d, y - .158, .024), (x + .006 + d, y - .158, .004)] for d in (-.0275, 0, .0275)]
        m.add(g.build('foot' + bone[-3:], Skin(STEEL, gradient(DARK, axis=(0, .3, -1), lo=-.20, hi=-.02, alpha=.45),
                                             gradient('#a6b7c1', axis=(.25, -.75, .5), lo=.26, hi=.40, alpha=.8),
                                             prim_color([g.prim_id(f'toe{i}') for i in range(4)], '#b3c1ca'),
                                             knee(y), strokes(LINE, cl, w=.0036, depth=.026, both=False), shade=.12),
                      tris=176, voxel=.0066, sym=False, face=((x - .08, y - .20, .0), (x + .09, y - .10, .06)), face_w=.6), both=True)
    # 头那块皮（脸上五官贴着的地方）整块跟头走
    face(m, body, style='bead', at=(0, -.50, .442), size=(.110, .132), gap=.146, iris='#c07a35', pupil='#3a2318',
         rim=LINE, skin_col=AMBER, mouth=None, cheek=None)
    eyes_paint(m, painter=beetle_eye)
    m.add(face_draw(body, (0, -.55, .324), [
        ('line', [(-.096, .020), (-.084, .002), (-.052, -.012), (-.021, -.008), (0, .008), (.021, -.008), (.052, -.012), (.084, .002), (.096, .020)], .0075, LINE),
        ('line', [(.082, .024), (.096, .022), (.107, .014)], .0060, LINE), ('line', [(-.082, .024), (-.096, .022), (-.107, .014)], .0060, LINE),
        ('fill', [(.048, -.010), (.074, -.003), (.067, -.036)], '#ffffff'),
        ('line', [(.046, -.010), (.067, -.039), (.076, -.003)], .0036, LINE),
        ('oval', (-.028, .056, .009, .006), LINE), ('oval', (.028, .056, .009, .006), LINE)], n=8, offset=.003))
    # 胡须：两边各两根细细的弯毛
    for i, (z, dz) in enumerate([(.366, .010), (.322, -.026)]):
        q, _ = on_surface(body, (0, -.36, z), (.93, -.36, 0))
        q = np.array(q)
        w = cone(f'whisk{i}.L', [q + (-.012, .004, 0), q + (.022, -.006, dz * .4), q + (.050, .000, dz * .9), q + (.074, .016, dz * 1.3)],
                 [.004, .0085, .0070, .0015], '#7f919c', 'head', segs=3, samples=3)
        w.line = .5
        m.add(w, both=True)
    # 两眼之间往上弯的角、角旁边一颗橙宝石
    m.add(cone('horn', [(0, -.470, .420), (0, -.530, .500), (0, -.572, .560), (0, -.586, .615), (0, -.580, .660)], [.050, .050, .037, .023, .009],
               '#97a9b5', 'head', segs=8, samples=7, cap=.4, layers=[gradient(DARK, axis=(0, 0, -1), lo=-.55, hi=-.45, alpha=.6)]))
    q, n = on_surface(body, (.0, -.32, .485), (.070, -.200, .105))
    m.add(point_gem(tuple(np.array(q) + np.array(n) * .004), tuple(n), .046, r=.78, sides=4, col=AMBER, lo=ADARK, hi='#ffe39a', bone='head', name='stud'))
    # 细触须：一节一节，往上往外弯；顶上小齿轮中间是通的
    m.add(cone('antenna.L', [(.100, -.340, .590), (.108, -.342, .668), (.128, -.362, .728), (.168, -.400, .770), (.220, -.444, .789)],
               [.0125, .0115, .0105, .010, .009], STEEL, 'ear.L', segs=5, samples=8,
               layers=[strokes(LINE, [[(x - .03, y, z), (x + .03, y, z)] for x, y, z in [(.105, -.341, .642), (.115, -.350, .697), (.137, -.372, .742), (.176, -.406, .774)]],
                               w=.0035, depth=.05, both=False)]), both=True)
    m.add(open_gear('tip.L', tip_at, (.18, -.95, .10), .076, .022, 6, 'ear.L'), both=True)
    # 壳顶正中一排五根往后倒的细尖刺
    for i, (y, h, r) in enumerate([(-.050, .108, .036), (.070, .118, .041), (.195, .118, .041), (.325, .110, .039), (.440, .094, .034)]):
        q, n = on_surface(body, (0, y, .50), (0, 0, 1))
        q = np.array(q); d = unit(np.array((0, .30 + .5 * i * .22, 1.)))
        sd = np.array((0, 1, 0))
        m.add(cone(f'spike{i}', [q - d * .030, q + d * h * .40, q + d * h * .78 + sd * .010, q + d * h + sd * .020, q + d * (h + .006) + sd * .021], [r * 1.1, r * .82, r * .52, r * .27, r * .05], '#8094a1',
                   'spine2', segs=5, samples=4, cap=0, layers=[tip('#a9bac4', start=.55, soft=.3), root(DARK, end=.22, soft=.18)]))
    # 壳两侧各一组厚齿轮（从哪边看都有），一大一小咬在一起
    for name, at, d, size, t, spin, th in [('gearbig', (.206, .010, .628), (.93, -.33, .12), .245, 8, 4, .056),
                                           ('gearsmall', (.196, -.106, .532), (.86, -.48, .06), .138, 6, 12, .052)]:
        aim = unit(np.array(d, float))
        m.add(ring_gear(name + '.L', np.array(at) + aim * .010, aim, size, th, t, 'spine2', spin=spin, sink=.32, hole=.34), both=True)
    # 壳的薄边：从脸颊后面一直绕过屁股
    a = np.radians(np.linspace(26, 334, 17))
    s = np.ones(len(a))
    for _ in range(4):                                       # 壳在下沿那个高度有多宽，薄边就贴多宽（不再直挺挺伸出屁股）
        ly = DOME[1] - (DR[1] * s + .004) * np.cos(a)
        s = np.sqrt(np.clip(1 - ((rim_z(ly) - DOME[2]) / DR[2]) ** 2, .2, 1))
    lip = np.stack([-(DR[0] * s + .004) * np.sin(a), ly, rim_z(ly) + .004], 1)
    m.add(cone('lip', lip, .0165, '#7c909d', 'spine2', segs=4, samples=12, cap=0))
    q, n = on_surface(body, (0, .30, .45), (0, .82, .57))               # 屁股上一只平贴着的小齿轮
    m.add(open_gear('backgear', tuple(np.array(q) + np.array(n) * .010), tuple(n), .112, .024, 6, 'spine2', hole=.36))
    wing(m, 'wing', 'wing.tip', (.262, -.165, .405), (.420, .465, .815), (.90, -.34, .26), .250)
    wing(m, 'fin', 'fin.tip', (.264, -.150, .380), (.420, .405, .450), (.80, -.30, .50), .178)
    tex_dense(m, {'body': 1.0, 'wing*': 1.1, 'fin*': 1.0, 'whisk*': .3, 'spike*': .4, 'gear*': .6, 'tip*': .5, 'antenna*': .5, 'horn': .5, 'lip': .4, 'foot*': .8})
    moves(m)
    return m


def moves(m):
    """地上翅膀轻轻颤；飞：四片翅快扇、腿收起来；梢节比根节晚半拍"""
    def fix(cw):
        n = cw.span
        for f in range(1, n + 2):
            u = (f - 1) / n
            for s, k in ((1, 'L'), (-1, 'R')):
                a = 0.
                if cw.name in ('walk', 'run', 'idle'):
                    a = 4 * math.sin(2 * math.pi * u * (4 if cw.name == 'idle' else 2))
                o = 0.                                                 # 往外张开多少度（平时是收着斜搭在背上的）
                if cw.name in ('cast', 'happy', 'attack'):
                    e = math.sin(math.pi * u)
                    a, o = 14 * e * math.sin(2 * math.pi * u * 4) - 6 * e, 42 * e
                elif cw.name == 'faint':
                    e = min(1, u * 2)                                  # 往左边倒：压在底下那对翅膀收拢贴着壳，不顶着地
                    a, o = (3 * e, -8 * e) if s > 0 else (-20 * e, 16 * e)
                cw.set(f, 'wing.' + k, rot=[deg(Z, -s * o), deg(Y, -s * a)])
                cw.set(f, 'fin.' + k, rot=[deg(Z, -s * o * .8), deg(Y, -s * a * .7)] if cw.name not in ('idle', 'walk', 'run') else [])
                cw.set(f, 'wing.tip' + k, rot=[])
                cw.set(f, 'fin.tip' + k, rot=[])
        if cw.name in ('cast', 'happy'):
            soften(cw, 'head', .36)                                     # 仰头少一点，后脑勺不顶进齿轮
        if cw.name in ('walk', 'run', 'attack'):
            lift_root(cw, ('leg.fl', 'leg.fr', 'leg.bl', 'leg.br'), {'walk': .016, 'run': .026}.get(cw.name, 0.))

    def air(flap):
        def fn(turn, u):
            t = 2 * math.pi * u
            turn('root', loc=(0, 0, .24 + (.022 if flap else .012) * math.cos(t)))
            turn('body', deg(X, 6 + 2 * math.sin(t)))
            turn('head', deg(X, -5))
            for s, k in ((1, 'L'), (-1, 'R')):
                a = 34 * math.sin(3 * t) if flap else 3 * math.sin(t)
                b = 34 * math.sin(3 * t - .55) if flap else 3 * math.sin(t - 1)
                turn('wing.' + k, deg(Z, -s * 58), deg(Y, -s * (a - 12)))
                turn('wing.tip' + k, deg(Y, -s * (18 * math.sin(3 * t - .9) if flap else 0)))
                turn('fin.' + k, deg(Z, -s * 40), deg(Y, -s * (b * .75 - 14)))
                turn('fin.tip' + k, deg(Y, -s * (12 * math.sin(3 * t - 2) if flap else 0)))
                turn('leg.f' + k.lower(), deg(X, 40), deg(Y, -s * 8))
                turn('leg.b' + k.lower(), deg(X, 46), deg(Y, -s * 6))
        return fn

    use_slim(m, {'idle': 6, 'walk': 4, 'run': 2, 'fly': 2, 'glide': 6, 'attack': 3, 'cast': 3, 'happy': 3, 'hit': 3,
                 'faint': 3})
    return extra(m, {'fly': (24, True, air(True)), 'glide': (36, True, air(False))}, fix=fix)
