# 暮岩龙：黑灰色四脚飞龙，紫眼罩、棕色大角、灰腹甲、胁上三道紫纹，一对比身子还高的棕膜翅膀；两翅后面的背是平的
import math
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons.crowlet import aim, extra, deg, mir, X, Y, Z
from kit.base import swap

HIDE, SHADE, BELLY, PLATE = '#434245', '#29282c', '#8b8b90', '#4a494e'
PURPLE, INK, HORN, HDARK = '#8450ff', '#141217', '#7d6350', '#4c3a30'
MEMB, MDARK, BONE = '#a08270', '#7b6354', '#3b3a3f'
TAIL = [(0, .25, .335, .125), (-.02, .41, .280, .106), (-.08, .53, .248, .094), (-.17, .60, .260, .078),
        (-.248, .612, .340, .056), (-.275, .588, .440, .038), (-.250, .558, .575, .009)]
UNDER = [(0, (0, 0, -1)), (.4, (-.25, .3, -1)), (.7, (-.7, .4, -.6)), (.86, (-1, .2, .1)), (1, (-1, .2, .4))]


def cone(name, pts, radii, col, bone, bands=None, segs=6, samples=10, hi=None):
    layers = []
    if bands:
        layers.append(gradient(bands[0], axis=(0, 0, -1), lo=-bands[2], hi=-bands[1]))
    mesh = _tube_mesh(pts, radii, segs=segs, samples=samples, round_cap=0)
    return strip_decal(_wrap_part(name, *mesh, Skin(col, *layers), bone=bone))


def stick(part, body, at):
    """让零件和它底下那块皮走得一模一样：照抄根部最近那个点的权重（颈后的尖、肩上的晶石不会再浮起来）"""
    i = int(np.argmin(((np.asarray(body.v) - np.asarray(at, float)) ** 2).sum(1)))
    part.w = {b: np.full(len(part.v), float(w[i]), np.float32) for b, w in body.w.items() if w[i] > .02}
    return part


def slit_eye(side=1, size=128, aa=4, rim=INK):
    """清楚的白眼睛：眼白占满，靠前一道竖着的细瞳孔，上眼皮斜着压下来"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa)
    s = 1. if side >= 0 else -1.
    r = .87
    lid = -cv.sd_halfplane(0., .34, -s * .55, 1.)
    eye = cv.sub(cv.sd_ellipse(0., 0., r, r * .92), lid, k=.03)
    cv.fill(eye, '#ffffff')
    cv.push_clip(eye)
    cv.fill(cv.sd_ellipse(s * .55, -.35, r * .42, r * .80), '#d3cfe0', alpha=.8, soft=.05)
    cv.fill(cv.sd_ellipse(-s * .20, -.12, .185, .60), INK)
    cv.fill(cv.sd_ellipse(-s * .20 - .10, .10, .075, .11), '#ffffff')
    cv.pop_clip()
    cv.stroke(eye, rim, width=.10)
    y = lambda x: .34 + s * .55 * x
    cv.stroke_curve([(-.92, y(-.92)), (0., y(0.)), (.92, y(.92))], rim, w0=.20, w1=.20, taper=.2, samples=16)
    return cv.render()


SKULL, SKR = np.array([0, -.300, .826]), np.array([.142, .150, .145])       # 脑袋这颗球：中心、半径
# 紫眼罩（绕着脑袋量：离正前方几度、高低几度）：前头窄、包住眼睛，往后上方收成一个尖
MASK = [(17, 13), (22, 2), (32, -8), (45, -8), (57, 2), (68, 19), (84, 41, 1), (63, 29), (47, 20), (31, 16)]


def sides(fn, x0=.052):
    """只画在两侧，不横跨脊背（坐人的地方干干净净）"""
    def layer(ctx, cur):
        w = smoothstep(x0, x0 + .004, np.abs(ctx.pos[:, 0]))[:, None]
        return (np.asarray(cur, float) * (1 - w) + np.asarray(fn(ctx, cur), float) * w).astype(np.float32)
    return layer


def eye_mask(prims):
    from kit.paint import _sd_poly2d
    poly = smooth_poly(MASK)

    def layer(ctx, cur):
        d = (np.asarray(ctx.pos, float) - SKULL) / SKR
        d /= np.maximum(np.linalg.norm(d, axis=1), 1e-6)[:, None]
        az, el = np.degrees(np.arctan2(np.abs(d[:, 0]), -d[:, 1])), np.degrees(np.arcsin(np.clip(d[:, 2], -1, 1)))
        q = _sd_poly2d(az.astype(np.float32), el.astype(np.float32), poly)
        on = np.isin(ctx.prim, prims)
        out = mix(np.asarray(cur, float), INK, (smoothstep(3.4, 2.4, q) * on)[:, None])
        out = mix(out, PURPLE, (smoothstep(.6, -.4, q) * on)[:, None])
        return mix(out, '#6a3fd6', (smoothstep(8, 0, el + 9 - .10 * az) * smoothstep(.6, -.4, q) * on * .7)[:, None]).astype(np.float32)
    return layer


def thin_out(P, tol):
    """闭合轮廓抽点：只留拐弯处的点"""
    P = np.asarray(P, float)
    keep = np.zeros(len(P), bool)

    def go(a, b):
        keep[a] = keep[b % len(P)] = True
        if b - a < 2:
            return
        A, B = P[a], P[b % len(P)]
        d = B - A
        L = max(float(np.hypot(*d)), 1e-9)
        q = P[a + 1:b] - A
        e = np.abs(q[:, 0] * d[1] - q[:, 1] * d[0]) / L if L > 1e-6 else np.hypot(q[:, 0], q[:, 1])
        k = int(np.argmax(e))
        if e[k] > tol:
            go(a, a + 1 + k); go(a + 1 + k, b)
    far = int(np.argmax(np.hypot(*(P - P[0]).T)))
    go(0, far); go(far, len(P))
    return P[keep]


def membrane(w, inner, arm, tol=.0062, thin=.0055, thick=.017):
    """蝙蝠翅膀直接铺网格（不走体素）：边是一条干净的弧线，里面只放几个点；arm 是前臂那条线，越靠近越厚"""
    from mathutils import Vector
    from mathutils.geometry import delaunay_2d_cdt
    E = thin_out(w.poly, tol)
    if ((E[:, 0] * np.roll(E[:, 1], -1) - np.roll(E[:, 0], -1) * E[:, 1]).sum()) < 0:
        E = E[::-1]
    n = len(E)
    P = np.vstack([E, np.asarray(inner, float)])
    vs, _, tri, _, _, _ = delaunay_2d_cdt([Vector(p) for p in P], [(i, (i + 1) % n) for i in range(n)], [list(range(n))], 1, 1e-6)
    Q = [np.array(tuple(v)) for v in vs]
    T = []
    for f in tri:                                               # 三个角都在边上的三角形中间加一个点，正反两面才不会贴在一起
        if max(f) < n:
            Q.append((Q[f[0]] + Q[f[1]] + Q[f[2]]) / 3)
            c = len(Q) - 1
            T += [(f[0], f[1], c), (f[1], f[2], c), (f[2], f[0], c)]
        else:
            T.append(tuple(f))
    Q, tri = np.array(Q), T
    a = np.asarray(arm, float)
    d = np.full(len(Q), 9.)
    for A, B in zip(a[:-1], a[1:]):
        t = np.clip(((Q - A) @ (B - A)) / ((B - A) @ (B - A)), 0, 1)
        d = np.minimum(d, np.hypot(*(Q - A - t[:, None] * (B - A)).T))
    h = thin + (thick - thin) * np.exp(-(d / .05) ** 2)
    e = np.roll(E, -1, 0) - E
    m_ = np.stack([e[:, 1], -e[:, 0]], 1); m_ /= np.linalg.norm(m_, axis=1)[:, None]
    m_ = m_ + np.roll(m_, 1, 0); m_ /= np.linalg.norm(m_, axis=1)[:, None]
    V, N, F = [], [], []
    for side in (1, -1):
        b = len(V)
        for i, (x, y) in enumerate(Q):
            edge = i < n
            V.append(w.at(x, y, 0 if edge else side * h[i]))
            N.append(w.M @ (np.array([m_[i][0] * .75, m_[i][1] * .75, side]) if edge else np.array([0, 0, side], float)))
        for f in tri:
            A, B, D = Q[list(f)]
            ccw = (B - A)[0] * (D - A)[1] - (B - A)[1] * (D - A)[0] > 0
            F.append([b + int(k) for k in (f if ccw == (side > 0) else f[::-1])])
    V, N = np.array(V), unit(np.array(N))
    f = F[0]
    if np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]) @ N[f].mean(0) < 0:
        F = [f[::-1] for f in F]
    return V, F, N


def wings(m, body):
    """翅膀照原画：前臂斜着往后上方再笔直向上，腕上一只往前勾的爪；只有两根长指（前缘一根、中间一根），外梢垂到半身高"""
    wrist = (.122, .478)
    tips = [(.580, .092), (.312, .058)]
    lead = [wrist, (.250, .452), (.368, .378), (.476, .262), tips[0]]
    out = [(-.050, -.045), (-.020, .070), (.040, .185), (.092, .290), (.098, .400), (.090, .485), (.128, .512), (.258, .482), (.382, .404),
           (.492, .284), (.552, .180), (*tips[0], 1), (.512, .140), (.455, .166), (.400, .164), (.350, .130), (*tips[1], 1),
           (.268, .086), (.215, .100), (.150, .080), (.090, .020), (.040, -.045)]
    w = Puff(out, at=(.125, -.100, .50), dir=(0, 0, 1), face=OUT0, thick=.044, rim=.01, cup=.04)
    m.bone('wing.L', 'spine2', w.at(0, 0), w.at(*wrist), both=True)
    m.bone('wing.tipL', 'wing.L', w.at(*wrist), w.at(*tips[0]))
    m.bone('wing.tipR', 'wing.R', mirror(w.at(*wrist)), mirror(w.at(*tips[0])))
    arm = [(-.02, -.02), (.035, .110), (.118, .275), wrist]
    layers = [w.along(MDARK, -.02, .20),
              w.line(BONE, [wrist, (.215, .30), (.262, .18), tips[1]], .020, taper=False),
              w.line(BONE, arm, .046, taper=False),
              w.line(BONE, lead, .034, taper=False),
              w.line('#5d5b62', [(.012, .07), (.075, .205), (.106, .30), (.108, .43)], .008)]
    inner = np.array([(.085, .10), (.150, .20), (.165, .33), (.185, .43), (.21, .18), (.235, .33), (.27, .24), (.285, .39), (.30, .15),
                      (.34, .30), (.365, .21), (.42, .27), (.465, .21), (.17, .11)], float)
    V, F, N = membrane(w, inner, arm + lead[1:])
    part = Part('wing.L', V, F, Skin(MEMB, *layers, shade=.12), bone='wing.L', n=N, line=.8)
    x, y, _ = w.local(part.v)
    f = smoothstep(.13, .27, x + .12 * (y - .30))
    part.w = {'wing.L': (1 - f).astype(np.float32), 'wing.tipL': f.astype(np.float32)}
    add_lr(m, part)
    m.add(cone('hook.L', [w.at(.125, .480), w.at(.092, .528), w.at(.025, .548)], [.036, .028, .003], HORN, 'wing.L', segs=5, samples=5),
          both=True)


# 静止时翅膀的两个方向：膜往外往后，外面朝前外侧
MEM0, OUT0 = (.70, .7141, 0), (.7141, -.70, 0)
FLAT = aim(MEM0, OUT0, (.54, .84, 0), (0, 0, -1))               # 飞：前臂往外略往前，膜往后拖，翼面朝上放平
FOLD = aim(MEM0, OUT0, (.1455, -.1275, -.97), (1, 0, .15))      # 收：前臂顺着胁往后，膜贴着身侧垂下来


def build():
    m = Mon('duskdragon', gait='quad', habit='look', energy=.82, heaviness=1.22, wing_speed=.55, tail_wag=.45,
            attack_style='lunge', level_feet=('walk', 'run'))
    quad_rig(m, hip=(0, .23, .34), chest=(0, -.20, .41), top=(0, -.31, .86), legs=(.18, -.19, .28, .31))
    FEET = {'fl': (-.20, -.25, -.19), 'bl': (.285, .325, .370)}       # 腿根 y、脚 y、膝 y
    for k, (_, fy, _) in FEET.items():
        m.bone('toe.' + k, 'leg.' + k, (.19, fy, .045), (.19, fy - .11, .02), both=True)
    t = Path(TAIL)
    bones = t.chain(m, 'tail', .07, 1., 2, parent='body')
    c = Clay(k=.04)
    c.tube([(0, .265, .340), (0, .05, .368), (0, -.17, .378)], r=[.158, .142, .165], ry=[.134, .124, .155],
           bones=['body', 'spine2'], name='trunk')
    c.ell((0, -.238, .392), (.168, .203, .178), bone='spine2', name='chest')
    # 脖子是个 S：胸往前挺，颈根收回去，再往前把头送出去
    c.tube([(0, -.238, .44), (0, -.254, .55), (0, -.254, .65), (0, -.280, .76)], r=[.142, .106, .094, .098],
           bones=['spine2', 'spine2', 'head'], name='neck')
    # 头：圆脑门 + 有棱有角的长吻（圆角方块），眉骨压着眼睛，鼻尖鼓一点
    c.ell(SKULL, SKR, bone='head', name='head', k=.03)
    c.box((0, -.430, .795), (.060, .092, .050), round=.042, rot=(-18, 0, 0), bone='head', name='snout', k=.045)
    c.ell((0, -.514, .772), (.057, .050, .046), bone='head', name='nose', k=.03)
    c.box((0, -.425, .722), (.060, .100, .030), round=.028, rot=(-8, 0, 0), bone='head', name='jaw', k=.012)
    c.ell((.070, -.400, .893), (.054, .034, .018), rot=(0, -22, 30), bone='head', both=True, k=.014, name='brow.L')
    c.ell((.165, -.175, .335), (.085, .12, .13), bone='leg.fl', k=.025, both=True, name='arm.L')
    c.ell((.150, .262, .285), (.094, .128, .150), bone='leg.bl', k=.025, both=True, name='hip.L')
    for k, (y, fy, ky) in FEET.items():
        leg(c, (.17, y, .30), (.19, fy, 0), knee=(.185, ky, .145), r=(.066, .046), paw=(.074, .098, .044), bone='leg.' + k)
        for q in (k, swap('.' + k)[1:]):
            c.prims[c.prim_id('paw.' + q)].bones = ['toe.' + q]
    chest = [c.prim_id(k) for k in ('neck', 'chest', 'trunk', 'jaw')]
    heads = [c.prim_id(k) for k in ('head', 'snout', 'nose', 'jaw', 'brow.L', 'brow.R', 'neck')]

    def plates(ctx, cur):
        """腹甲：一片压一片，每片下沿一道利落的深线，线下面一窄条影子"""
        x, z = np.abs(ctx.pos[:, 0]), ctx.pos[:, 2]
        on = 1 - smoothstep(.02, .10, np.linalg.norm(cur - rgb(BELLY)[None], axis=1))
        on = on * smoothstep(.10, .25, -ctx.nrm[:, 1] - .12 * (z < .3))
        s_ = z + .010 - .42 * x
        out = cur
        for k in (.235, .320, .410, .500, .585, .665):
            out = mix(out, '#77777d', (smoothstep(-.022, -.018, s_ - k) * (s_ < k) * on * .75)[:, None])
            out = mix(out, PLATE, ((1 - smoothstep(.0030, .0052, np.abs(s_ - k))) * on)[:, None])
        return out.astype(np.float32)

    # 胁上三道紫爪纹：上头宽、往下弯着收成尖
    flank = [[(y - .020, z + .035), (y + .020, z + .035), (y + .016, z - .010), (y - .008, z - .062, 1), (y - .010, z - .020)]
             for y, z in ((-.040, .488), (.036, .486), (.108, .478))]
    # 脖子根两边各两块往前下方尖过去的紫斑（照原画：上面小、下面大，中间隔开）
    neck = [[(-.196, .715, 1), (-.240, .655, 1), (-.196, .650)], [(-.196, .628, 1), (-.246, .578), (-.284, .505, 1), (-.216, .535), (-.186, .580)]]
    skin = Skin(HIDE, gradient(SHADE, axis=(0, 0, -1), lo=-.26, hi=-.04, alpha=.6),
                patch(BELLY, shape='front', c=(0, 0, 0), prim=chest, depth=-.12,
                      poly=smooth_poly([(0, .19), (.092, .245), (.113, .345), (.085, .46), (.068, .58), (.064, .70),
                                        (.074, .745), (0, .755)], sym=True)),
                patch(BELLY, c=(0, .02, .195), r=(.105, .34, .085), prim=chest), plates,
                # 下巴和腮帮子是灰的：从侧面看，嘴线以下，往后升到腮
                patch(BELLY, shape='front', dir=(1, 0, 0), c=(0, 0, 0), back_cut=None, depth=None, prim=heads, edge_col=INK, edge_w=.0050,
                      poly=smooth_poly([(-.66, .728, 1), (-.54, .727), (-.475, .738), (-.410, .768), (-.362, .800), (-.310, .806),
                                        (-.268, .784), (-.262, .738), (-.292, .690), (-.66, .64, 1)])),
                *[sides(patch(PURPLE, shape='front', dir=(1, 0, 0), c=(0, 0, 0), back_cut=None, depth=None, prim=[c.prim_id('trunk')],
                              poly=smooth_poly(q), edge_col=INK, edge_w=.004)) for q in flank],
                *[patch(PURPLE, shape='front', dir=(1, 0, 0), c=(0, 0, 0), back_cut=None, depth=None, prim=chest[:3], poly=smooth_poly(q)) for q in neck],
                eye_mask([c.prim_id(k) for k in ('head', 'snout', 'brow.L', 'brow.R')]),
                spots(INK, [(.036, -.546, .797, .0110)], stretch=(1.3, 1, .8)), shade=.12)
    body = m.add(c.build('body', skin, tris=1300, face=False, voxel=.01))
    # 腿根往上（坐垫、胁上的紫纹）全归身子：腿一迈，花纹和坐的地方都不跟着扯
    z, y = body.v[:, 2], body.v[:, 1]
    for k, to in (('leg.bl', 'body'), ('leg.br', 'body'), ('leg.fl', 'spine2'), ('leg.fr', 'spine2')):
        w = body.w[k]
        hi = smoothstep(.355, .425, z) if k[4] == 'b' else smoothstep(.31, .47, z)     # 肩那边放宽，腿收起来不挤出一道缝
        body.w[to] = body.w[to] + w * hi
        body.w[k] = w * (1 - hi)
    # 头整块硬邦邦地跟着 head：低头仰头时眉骨和脸皮不会滑到眼睛前面；只有脖子那截软
    q = smoothstep(.655, .775, z + .5 * np.maximum(0, -y - .29))
    old = body.w['head'].copy()
    new = np.maximum(old, q)
    for k in body.w:
        body.w[k] = new if k == 'head' else body.w[k] * (1 - new) / np.maximum(1 - old, 1e-6)
    face(m, body, style='bead', at=(0, -.43, .842), size=(.066, .049), gap=.070, iris='#ffffff', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=PURPLE)
    eyes_paint(m, painter=slit_eye)
    # 左右各一颗小白牙，从嘴线上伸下来
    m.add(cone('fang.L', [(.050, -.508, .736), (.052, -.510, .726), (.052, -.508, .713)], [.0075, .006, .001], '#ffffff', 'head',
               segs=4, samples=3), both=True)
    # 大角、耳鳍、额头和脸颊的小尖
    m.add(cone('horn.L', [(.060, -.300, .915), (.092, -.240, .968), (.114, -.180, 1.012), (.112, -.150, 1.098)],
               [.040, .032, .021, .002], HORN, 'head', bands=(HDARK, .93, 1.06), segs=6, samples=8), both=True)
    ear = Puff([(-.012, -.02), (-.032, .036), (-.028, .080), (.004, .140, 1), (.036, .080), (.038, .032), (.014, -.02)],
               at=(.120, -.232, .828), dir=(.66, .68, .32), face=(.45, -.86, .1), thick=.026, rim=.009)
    m.add(ear.part('ear.L', Skin(HIDE, ear.fill(PURPLE, [(-.018, .010), (-.018, .070), (.006, .116, 1), (.025, .070), (.024, .018)])),
                   bone='head', tris=42), both=True)
    m.add(cone('nub', [(0, -.410, .908), (0, -.424, .938), (0, -.418, .968)], [.026, .016, .002], HORN, 'head', segs=5, samples=3))
    m.add(cone('nub2', [(0, -.320, .955), (0, -.312, .985), (0, -.292, 1.010)], [.026, .016, .002], HORN, 'head', segs=5, samples=3))
    for i, (p, q) in enumerate([((.112, -.235, .800), (.178, -.170, .806)), ((.090, -.215, .745), (.150, -.150, .748))]):
        m.add(cone(f'cheek{i}.L', [p, tuple((np.array(p) + q) / 2 + (0, 0, .006)), q], [.027, .018, .002], HORN, 'head',
                   segs=5, samples=3), both=True)
    # 颈后的尖、腰后和尾巴上的尖（两翅和尾根之间那段背不放东西）
    rows = [('head', (0, -.182, .855), (0, .076, .035), .037), (None, (0, -.150, .715), (0, .08, .025), .034),
            (None, (0, -.136, .60), (0, .075, .03), .032)]
    for j, f in enumerate((.20, .34, .47, .60, .72, .84)):
        a, n = t.surf(f, -interp_keys(UNDER, f)[0], .72)
        d = n * (.085 - .006 * j) + .03 * t.tan(f)
        rows.append((bones[0] if f < .5 else bones[1], a, d, .036 - .003 * j))
    for i, (bone, p, d, r) in enumerate(rows):
        p, d = np.asarray(p, float), np.asarray(d, float)
        s = cone(f'spike{i}', [p - d * .4, p + d * .5, p + d * 1.05 + (0, .01, 0)], [r, r * .64, .002], HORN, bone or 'spine2',
                 segs=5, samples=3)
        m.add(s if bone else stick(s, body, p))
    # 肩上的暗色晶石（脖子两边、翅根前面），腰后一小簇
    on = lambda a, d: tuple(surface_at(body, a, d, lift=-.006)[0])          # 根落在皮面上
    gems = [prism_pts(on(a, (1, .25, .45)), v, h, r, sides=5, tip=.30, taper=-.05, bury=.035, seed=i + 1) for i, (a, v, h, r) in enumerate([
        ((.02, -.150, .545), (.34, .42, 1), .165, .036), ((.02, -.205, .535), (.42, .02, 1), .105, .026)])]
    for g in flat_part('gems.L', gems, '#5b4a44', hi='#8f7c74', lo='#3d3130', bone='spine2', sharp=20, both=True):
        m.add(g)
    hip = [prism_pts(on((.075, .245, .40), (.25, .1, 1)), (.4, .5, .9), .085, .034, sides=5, tip=.45, bury=.02, seed=7)]
    m.add(flat_part('hipgem.L', hip, '#5b4a44', hi='#8f7c74', lo='#3d3130', bone='body', sharp=20), both=True)
    m.add(limb(body, [p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=bones, name='tail',
               skin=Skin(HIDE, tube_belly(BELLY, t, UNDER, width=56, edge=SHADE, edge_w=.006),
                         tube_bands(PLATE, t, [.16, .29, .42, .55, .68, .80],
                                    [(k, tuple(-np.array(d))) for k, d in UNDER], reach=60, w=.006)),
               tris=236, reach=.05, until=.28))
    for k, y in [('fl', -.355), ('bl', .220)]:
        for i in (-1, 0, 1):
            p = np.array([.19 + i * .042, y + .014 * abs(i), .028])
            m.add(cone('claw' + str(i) + 'toe.' + k, [p + (0, .02, .006), p + (0, -.014, 0), p + (.012 * i, -.045, -.022)],
                       [.019, .02, .002], HORN, 'toe.' + k, segs=4, samples=3), both=True)
    wings(m, body)
    tex_dense(m, {'wing*': .6, 'tail': .6, 'horn*': .6, 'spike*': .4, 'claw*': .4, 'cheek*': .4, 'gems*': .5,
                  'hipgem*': .5, 'ear*': .6})
    moves(m)
    return m


def damp(cw, bone, k):
    """把一根骨头的转动收小到几成"""
    from mathutils import Quaternion
    for rec in cw._data.get(bone, {}).values():
        q = Quaternion().slerp(Quaternion(rec['q']), k)
        rec['q'] = (float(q.w), float(q.x), float(q.y), float(q.z))


def lift(cw, bone, u, z):
    """某几个时刻把一条腿抬高一点点（脚趾别扎进地里），只动已经有的关键帧"""
    for f, rec in cw._data.get(bone, {}).items():
        v = cw.info.local_vec(bone, (0, 0, float(np.interp((f - 1) / cw.span, u, z))))
        rec['l'] = tuple(float(a + b) for a, b in zip(rec['l'], v))


STEP = {'fl': ([0, .17, .25, .33, .42, 1], [0, .004, .015, .013, 0, 0]), 'fr': ([0, .58, .67, .75, .83, .92, 1], [0, 0, .006, .016, .013, 0, 0]),
        'bl': ([0, .08, .17, .25, .33, .92, 1], [.008, .010, .010, .006, 0, 0, .008]), 'br': ([0, .5, .58, .67, .75, 1], [0, 0, .012, .010, .002, 0])}


def moves(m):
    """地上翅膀收在身侧原样；飞、滑翔把翅膀放平张开；收翅和蹲下让人上背"""
    def fix(cw):
        for b in [b for b in cw._data if b.startswith('toe.')]:      # 脚趾骨只给蹲下用
            del cw._data[b]
        for f in range(1, cw.span + 2):
            for k in 'LR':
                cw.set(f, 'wing.tip' + k, rot=[])
                if cw.name not in ('attack', 'happy', 'faint', 'cast'):
                    cw.set(f, 'wing.' + k, rot=[])
        if cw.name in ('run', 'walk', 'happy', 'hit', 'cast', 'attack'):
            for f in range(1, cw.span + 2):
                cw.set(f, 'body', scale=1.)
        if cw.name == 'walk':
            for k, (u, z) in STEP.items():
                lift(cw, 'leg.' + k, u, z)
        if cw.name == 'attack':
            lift(cw, 'root', [0, .08, .17, .25, .30, .36, 1], [0, 0, .009, .023, .024, 0, 0])
        # 看不出来的小通道拿掉，发布时贴图才留得住 512
        if cw.name in ('walk', 'run'):
            for b in [b for b in cw._data if b.startswith('leg.')]:
                for rec in cw._data[b].values():
                    rec['s'] = (1., 1., 1.)
        if cw.name in ('cast', 'happy', 'hit'):
            cw._data.pop('spine2', None)
        if cw.name in ('attack', 'cast'):                             # 翅膀别甩到后脑勺后面叠在一起
            for k in 'LR':
                damp(cw, 'wing.' + k, .55)
        if cw.name in ('cast', 'happy'):                              # 仰头别仰到眼睛被长嘴挡住
            damp(cw, 'head', .55)

    def air(flap):
        def fn(turn, u):
            t = 2 * math.pi * u
            a = 30 * math.sin(t) if flap else 1.6 * math.sin(t)
            turn('root', loc=(0, 0, .30 + (.035 if flap else .012) * math.cos(t)))
            turn('spine2', deg(X, 2 * math.sin(t - .4) if flap else 0))
            turn('head', deg(X, 16 - (2 * math.sin(t - .5) if flap else 0)))
            turn('tail1', deg(X, -6 + 6 * math.sin(t - 1)))
            turn('tail2', deg(X, 7 * math.sin(t - 2)))
            for s, k in ((1, 'L'), (-1, 'R')):
                r = FLAT if s > 0 else mir(FLAT)
                turn('wing.' + k, r, deg(Y, -s * (a + 8)),)
                w2 = 22 * math.sin(t - .9) if flap else -3
                turn('wing.tip' + k, _child(r, Z, -s * 30), _child(r, Y, -s * w2))     # 外节往前展开，翼展更宽
                turn('leg.f' + k.lower(), deg(X, 52), deg(Y, -s * 8))
                turn('leg.b' + k.lower(), deg(X, 66), deg(Y, -s * 6))
        return fn

    def tuck(turn, u):
        t = 2 * math.pi * u
        for s, k in ((1, 'L'), (-1, 'R')):
            # 顺着胁往后收，搭在肩和胯外面；横着压窄，膜像收起的伞
            turn('wing.' + k, FOLD if s > 0 else mir(FOLD), deg(Y, s * 1.5 * math.sin(t)), loc=(s * .11, .01, -.03),
                 scale=(.40, .62, .40))
        turn('head', deg(X, 2 * math.sin(t)))
        turn('tail1', deg(Z, 4 * math.sin(t)))

    FL = [0, .4, .55, .67, .83, 1]                                  # 蹲下时前脚离地多少，整只跟着找平

    def kneel(turn, u):
        q = min(1., u / .92)
        q = q * q * (3 - 2 * q)
        turn('root', loc=(0, 0, -.114 * q + float(np.interp(u, FL, [0, .008, 0, -.004, -.012, -.014]))))
        turn('head', deg(X, 7 * q))
        turn('tail1', deg(X, 15 * q))
        for s, k in ((1, 'l'), (-1, 'r')):                             # 像狮子那样趴：前腿往前伸、后腿收在肚子边，脚掌一直平贴着地
            for leg_, a, b, z in (('f', -46, -5, 0),
                                  ('b', -55, -12, np.interp(u, [0, .08, .17, .25, .33, .42, .5, .58, .67, .75, .83, .92, 1],
                                                            [0, .002, .010, .018, .029, .036, .039, .038, .034, .031, .025, .022, .023]) - np.interp(u, FL, [0, .008, 0, -.004, -.012, -.014]))):
                turn(f'leg.{leg_}{k}', deg(X, a * q), deg(Y, s * b * q), loc=(0, 0, float(z)) if leg_ == 'b' else None)
                turn(f'toe.{leg_}{k}', deg(Y, -s * b * q), deg(X, -a * q))
        for s, k in ((1, 'L'), (-1, 'R')):
            turn('wing.' + k, deg(Y, s * 16 * q))

    def swim(turn, u):
        t = 2 * math.pi * u
        turn('root', loc=(0, 0, .012 * math.sin(2 * t)))
        turn('head', deg(X, 9 + 1.5 * math.sin(2 * t)))
        turn('tail1', deg(Z, 15 * math.sin(t)), deg(X, -5))
        turn('tail2', deg(Z, 22 * math.sin(t - 1.2)))
        for s, k in ((1, 'l'), (-1, 'r')):
            turn('leg.f' + k, deg(X, 34 * math.sin(t + (0 if s > 0 else math.pi)) + 8), deg(Y, -s * 6))
            turn('leg.b' + k, deg(X, 32 * math.sin(t + (math.pi if s > 0 else 0)) + 14), deg(Y, -s * 6))
        for s, k in ((1, 'L'), (-1, 'R')):
            turn('wing.' + k, deg(Y, s * 11), deg(X, -8))

    return extra(m, {'fly': (28, True, air(True)), 'glide': (40, True, air(False)), 'tuck': (30, True, tuck),
                     'kneel': (24, False, kneel), 'swim': (32, True, swim)}, fix=fix)


def _child(parent_rot, axis, angle):
    """父骨头转过 parent_rot 以后，想让子骨头绕世界 axis 转 angle 度：换回静止姿势里的轴"""
    from mathutils import Quaternion, Vector
    ax, a = parent_rot
    v = Quaternion(Vector(ax), a).inverted() @ Vector(axis)
    return (tuple(v), float(math.radians(angle)))
