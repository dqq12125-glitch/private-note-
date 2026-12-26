# 纸鸢灵：淡紫色的风筝小灵。圆钟形身子，心形浅蓝脸一直连到肚皮，红五角星，两片小鳍手，
# 后腰往下散成一圈波浪裙边，盖着身下的云朵团；背后一个线环，拖着一条带红蓝小旗的扁飘带
from kit import *
from kit.anim import _ClipWriter
from kit.base import catmull
from kit.limb import melt
from kit.paint import _sd_poly2d
from kit.parts import _tube_mesh, _wrap_part
from mons._mon30 import Shell, sheet, split_dense
import numpy as np

LIL, DEEP, PUFF, FACE, FACE_D, RED, INK = '#b79fdd', '#9880c5', '#a98fd3', '#def1fa', '#b4c7e0', '#e85458', '#4a2e66'
BLUE = '#bfe2f4'
# 心形脸 + 脖子收一下 + 肚皮（右半边，正面看）
MASK = [(0, .828), (.035, .862), (.092, .884), (.150, .866), (.183, .815), (.192, .745), (.176, .678), (.138, .626),
        (.104, .590, 1), (.128, .535), (.148, .455), (.146, .365), (.118, .292), (.065, .248), (0, .236)]
RIB = [(.20, .20, .345), (.33, .20, .415), (.45, .15, .405), (.545, .08, .32), (.555, .03, .215), (.475, -.02, .130),
       (.350, -.085, .078), (.215, -.165, .066), (.090, -.225, .058), (.0, -.245, .012), (-.040, -.240, -.040)]
RIB_W = [.013, .023, .027, .027, .026, .026, .026, .027, .029, .035, .041]        # 半宽


def star(cx, cz, r):
    return [(cx + np.sin(i * np.pi / 5) * (r if i % 2 == 0 else r * .47),
             cz + np.cos(i * np.pi / 5) * (r if i % 2 == 0 else r * .47), 1) for i in range(10)]


def rib_frame():
    """飘带的中线、宽的方向、正面朝向：带子是扁的，正面大致朝前"""
    C = catmull(np.column_stack([np.array(RIB, float), RIB_W]), 120)
    s_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C[:, :3], axis=0), axis=1))])
    g = np.linspace(0, s_[-1], 34)
    C = np.array([np.interp(g, s_, C[:, i]) for i in range(4)]).T
    T = unit(np.gradient(C[:, :3], axis=0))
    n = np.array((-.10, -1., .25))
    n = unit(n[None] - T * (T @ n)[:, None])
    return C[:, :3], C[:, 3], T, n, unit(np.cross(T, n))


def ribbon(m):
    """扁飘带：每一截四个点（两条边 + 正反中线），末端剪成燕尾"""
    C, w, T, n, W = rib_frame()
    V, N, U, F = [], [], [], []
    k = len(C)
    for i in range(k):
        out = T[i] * (.042 if i == k - 1 else 0)
        for q, nn in ((C[i] + W[i] * w[i] + out, W[i] + n[i] * .0), (C[i] + n[i] * .004, n[i]), (C[i] - W[i] * w[i] + out, -W[i]), (C[i] - n[i] * .004, -n[i])):
            V.append(q); N.append(unit(nn))
        U += [(i / (k - 1), .25), (i / (k - 1), .5), (i / (k - 1), .75), (i / (k - 1), .5)]
    for i in range(k - 1):
        for j in range(4):
            a, b = i * 4 + j, i * 4 + (j + 1) % 4
            F += [[a, b, b + 4], [a, b + 4, a + 4]]
    e = (k - 1) * 4
    F += [[e, e + 1, e + 3], [e + 1, e + 2, e + 3], [2, 1, 0], [3, 2, 0]]
    V, N = np.array(V), np.array(N)
    f = F[2]
    if np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]) @ N[f].sum(0) < 0:
        F = [q[::-1] for q in F]

    def sheen(ctx, cur):
        # 顺着带子斜着的丝光，边上一道深色
        u, v = ctx.uv.T
        h = np.abs(v - .5) * 4
        t = np.sin(u * 95 + (v - .5) * 9)
        cur = mix(cur, '#d3c2f2', (smoothstep(.55, .95, t) * .55)[:, None])
        cur = mix(cur, DEEP, (smoothstep(-.35, -.95, t) * .5)[:, None])
        return mix(cur, '#7e64ae', (smoothstep(.80, .93, h) * .8)[:, None]).astype(np.float32)
    part = Part('ribbon', V, F, Skin(LIL, sheen, shade=.3), bone='tail1', n=N, uv=np.array(U), line=.7)
    u = np.repeat(np.linspace(0, 1, k), 4)
    a, b = smoothstep(.20, .42, u), smoothstep(.52, .74, u)
    part.w = {'tail1': (1 - a).astype(np.float32), 'tail2': (a * (1 - b)).astype(np.float32), 'tail3': (a * b).astype(np.float32)}
    m.add(part)


def flag(m, name, at_, sgn, col):
    """一面小旗：薄薄一片梯形，窄边缝在飘带边上，和飘带一个平面；正反两面一样的颜色"""
    C, w, T, n, W = rib_frame()
    i = int(round(at_ * (len(C) - 1)))
    o, d, t = C[i] + W[i] * sgn * w[i] * .55, W[i] * sgn, T[i]
    d = unit(d + t * .22)
    at = lambda u, v, h: o + t * u + d * v + n[i] * h
    poly = [(-.018, 0), (.018, 0), (.023, .036), (.031, .080), (0., .077), (-.029, .074), (-.021, .034)]

    def rim(ctx, cur):
        u, v = ctx.uv[:, 0], ctx.uv[:, 1] - .2
        d_ = _sd_poly2d(u.astype(np.float32), v.astype(np.float32), np.array(poly))
        return mix(cur, INK, aa_mask(-d_ - .0050, .0014)[:, None]).astype(np.float32)
    q = sheet(name, poly, at, Skin(col, rim, shade=0.), 'tail2' if at_ < .55 else 'tail3', inner=[(0, .035)], thick=.010, line=.5,
              uv=lambda u, v: (u, v + .2))
    m.add(q)


def skirt(m, c, body):
    """波浪裙边：从右胯绕过后背到左边，六个浪，右后方翘得最高；往外张开，边底下往里收、颜色深"""
    S = Shell(c, .20, .78, nz=40)
    A = np.radians(np.linspace(SK[0], SK[1], 49))
    P = np.column_stack([np.radians([52, 90, 130, 180, 225, 262]), [.290, .335, .425, .375, .315, .290]])
    lobe = np.abs(np.sin((A - A[0]) / (A[-1] - A[0]) * np.pi * 6)) ** .62
    env = smoothstep(0, .20, A - A[0]) * smoothstep(0, .20, A[-1] - A)
    hem = np.interp(A, P[:, 0], P[:, 1]) + .018 - .046 * lobe
    rows = [(0., -.006), (.30, .002), (.58, .014), (.82, .030), (1., .044)]
    V, U = [], []
    for j, (t, off) in enumerate(rows + [(1.02, .012), (.90, -.012)]):
        for i, a in enumerate(A):
            top = .640
            z = top + (hem[i] - top) * t
            p, nn = S.at(a, float(np.clip(z, .205, .775)))
            p = p.copy(); p[2] = z
            g = unit(np.array((nn[0], nn[1], 0.)))
            o = off if off <= 0 else off * (.50 + .50 * lobe[i] * min(1., t * 1.1))
            o = o * env[i] - .010 * (1 - env[i])
            V.append(p + g * o)
            U.append((min(j, 5) / 5., i / (len(A) - 1) * .9 + .05))
    V = np.array(V); k = len(A); F = []
    for j in range(len(rows) + 1):
        for i in range(k - 1):
            a, b = j * k + i, j * k + i + 1
            F += [[a, b, b + k], [a, b + k, a + k]]
    N = np.zeros_like(V)
    for f in F:
        q = np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]])
        for a in f: N[a] += q
    mid = (len(rows) - 2) * k + k // 2
    if N[mid] @ (V[mid] * (1, 1, 0)) < 0:
        N, F = -N, [f[::-1] for f in F]
    p = Part('skirt', V, F, None, bone='body', n=unit(N), uv=np.array(U), line=1.)
    part_u = p.uv.copy()
    p.uv = np.column_stack([np.repeat([r_[0] for r_ in rows] + [1., 1.], k), part_u[:, 1]])
    melt(p, body, reach=.022, until=1.)
    p.uv = part_u

    def under(ctx, cur):
        # 裙边底下、往里收的那一截是深的
        u = ctx.uv[:, 0]
        return mix(cur, '#6f549f', smoothstep(.845, .875, u)[:, None]).astype(np.float32)
    p.skin = Skin(LIL, back_tint, folds(c), under)
    p._clay = c
    m.add(p)


SK = (52., 262., 6)                              # 裙边从多少度到多少度、几个浪


def folds(c):
    """从浪谷往上收的长褶：身子和裙边用同一个，一路接上去"""
    a0, a1, n = np.radians(SK[0]), np.radians(SK[1]), SK[2]

    def f(ctx, cur):
        x, y, z = ctx.pos.T
        a = np.arctan2(x, -y) % (2 * np.pi)
        k = (a - a0) / (a1 - a0) * n
        i = np.clip(np.round(k), 1, n - 1)
        top = np.array([0, .60, .66, .60, .69, .58, 0])[i.astype(int)]
        d = np.abs(k - i) * (a1 - a0) / n * .24
        t = np.clip((top - z) / (top - .34), 0, 1.3)
        w = .0105 * t ** .8
        m_ = aa_mask(d - w, .0045) * (z < top) * (z > .24)
        cur = mix(cur, '#8067b1', (m_ * .75)[:, None])
        lit = smoothstep(.30, .5, np.abs(k - np.floor(k) - .5) * -1 + .5) * smoothstep(.62, .46, z) * ((k > 0) & (k < n)) * (z > .30)
        return mix(cur, '#cdb9ef', (lit * .30)[:, None]).astype(np.float32)
    return f


def back_tint(ctx, cur):
    """后背比正面深一点（身子和裙边用同一个，接缝看不出来）"""
    return mix(cur, DEEP, (smoothstep(.02, .21, ctx.pos[:, 1]) * .55)[:, None]).astype(np.float32)


def build():
    m = Mon('paperkite', gait='float', hover=.20, energy=1.1, habit='look', tail_wag=1.0, tex_size=576)
    m.bone('body', None, (0, 0, .18), (0, 0, .55))
    m.bone('head', 'body', (0, 0, .55), (0, 0, 1.0))
    m.bone('arm.L', 'body', (.190, -.055, .550), (.323, -.120, .420), both=True)
    for i, (a, b) in enumerate([(0, 3), (3, 5), (5, 8)]):
        m.bone('tail%d' % (i + 1), 'body' if i == 0 else 'tail%d' % i, RIB[a], RIB[b])

    c = Clay(k=.045)
    c.bean([(.19, 0, 0), (.245, .200, .172), (.36, .268, .216), (.48, .262, .212), (.62, .250, .210), (.735, .272, .224),
            (.825, .262, .218), (.905, .216, .186), (.962, .143, .130), (.991, .075, .072), (1.0, 0, 0)], bones=['body', 'head'], name='torso')
    # 后背往下鼓出来，顺进身后的云团（侧面不是一根直筒）
    c.ell((.02, .150, .385), (.185, .125, .150), bone='body', k=.08, name='rear')
    face_poly = smooth_poly(MASK, sym=True)
    back_star = np.array([p[:2] for p in star(0, .735, .062)])

    def outline_and_back(ctx, cur):
        # 脸和肚皮那块浅色外面一圈细墨线；后背正中一颗小小的淡色星
        x, y, z = ctx.pos.T
        sd = _sd_poly2d(x.astype(np.float32), z.astype(np.float32), face_poly)
        cur = mix(cur, INK, (aa_mask(np.abs(sd) - .0046, .0018) * (y < .0))[:, None])
        sb = _sd_poly2d(x.astype(np.float32), z.astype(np.float32), back_star)
        cur = mix(cur, '#e3d6fb', (aa_mask(sb, .002) * (y > .05))[:, None])
        return cur.astype(np.float32)

    def gloss(ctx, cur):
        # 头顶左上两点亮光
        x, y, z = ctx.pos.T
        for cx, cz, rx, rz, tilt in ((-.118, .918, .036, .019, .55), (-.050, .952, .013, .009, .3)):
            a, b = (x - cx), (z - cz) * 1.25
            p, q = a * np.cos(tilt) + b * np.sin(tilt), -a * np.sin(tilt) + b * np.cos(tilt)
            k = aa_mask((np.hypot(p / rx, q / rz) - 1) * rz, .003) * (y < .02)
            cur = mix(cur, '#ece2ff', (k * .9)[:, None])
        return cur.astype(np.float32)

    skin = Skin(LIL,
                back_tint,
                patch(FACE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=-.02),
                patch(FACE_D, shape='front', c=(0, 0, 0), poly=smooth_poly([(0, .295), (.05, .305), (.10, .34), (.128, .34), (.105, .285), (.06, .252), (0, .238)], sym=True), depth=-.02),
                patch(RED, shape='front', c=(0, 0, 0), poly=smooth_poly(star(0, .452, .090)), depth=-.02),
                folds(c), outline_and_back,
                top_light(.5, col='#d9c6f7', thresh=.6, soft=.18), gloss)
    body = m.add(c.build('body', skin, tris=1560, face=False, voxel=.009))
    # 脸那一截整块跟着 head：不然身子前倾、头回正时脸皮会把眼睛盖住
    q = smoothstep(.44, .58, body.v[:, 2])
    body.w = {'head': q.astype(np.float32), 'body': (1 - q).astype(np.float32)}

    # 身下的云朵团：一圈鼓鼓的小球，右后方多堆几个（飘带从那儿出来）
    k = Clay(k=.012)
    for p, r in (((-.115, -.085, .215), .092), ((.040, -.105, .178), .105), ((.200, -.060, .192), .112), ((.300, .055, .268), .104),
                 ((.250, .150, .372), .088), ((.11, .160, .210), .100), ((-.07, .15, .212), .095), ((-.19, .05, .245), .090),
                 ((.355, .130, .300), .078)):
        k.ell(p, (r, r * .92, r * .82), bone='body', name='puff')
    lights = [(np.array(p), rr) for p, rr in (((.05, -.21, .205), .062), ((.205, -.165, .215), .056), ((-.115, -.170, .235), .046), ((.375, .06, .325), .050),
                                             ((-.255, .03, .265), .046), ((.12, .255, .235), .058), ((-.09, .235, .235), .052))]

    def glow(ctx, cur):
        # 每个团中间一片化开的亮光，没有硬边
        for p, rr in lights:
            d = np.linalg.norm((ctx.pos - p) * (.8, .8, 1.15), axis=1) / rr
            cur = mix(cur, '#dccaf8', (smoothstep(1.15, .15, d) * .80)[:, None])
        return cur.astype(np.float32)
    m.add(k.build('puffs', Skin(PUFF, glow, gradient(DEEP, axis=(0, 0, -1), lo=-.21, hi=-.12)), tris=680, voxel=.008, face=False))
    skirt(m, c, body)

    # 两片小鳍手（往下耷拉的袖子样）
    # 左手（画面右边那只）尖上带一个小卷
    fin = dict(r=[.054, .058, .044, .026], ry=[.044, .038, .030, .020], skin=Skin(LIL, top_light(.5, col='#d9c6f7', thresh=.6)), tris=200)
    FIN = [(.182, -.045, .568), (.280, -.085, .515), (.323, -.120, .448), (.314, -.128, .402)]
    m.add(limb(body, FIN, bone='arm.L', more=lambda q: q.tube([(.325, -.118, .445), (.362, -.122, .428), (.384, -.124, .452), (.374, -.122, .474)],
                                                              r=[.026, .020, .013, .005], bone='arm.L', k=.014), **fin))
    m.add(limb(body, [mirror(p) for p in FIN], bone='arm.R', **fin))
    # 头右上的小尖角（风筝的角）
    m.add(limb(body, [(.21, .03, .815), (.292, .035, .785), (.338, .04, .745)], r=[.070, .040, .006], ry=[.048, .028, .005],
               bone='head', skin=Skin(LIL), tris=110, name='flap'), both=True)
    # 背后的线环
    ang = np.linspace(0, 2 * np.pi, 17)
    ring = [(.262 + .045 * np.cos(a), .12 + .020 * np.cos(a), .565 + .055 * np.sin(a)) for a in ang]
    q = _wrap_part('loop', *_tube_mesh(ring, [.017] * len(ring), segs=6, samples=20), Skin(PUFF), bone='body')
    q.loose = True
    m.add(q)
    ribbon(m)
    flag(m, 'f0', .385, -1, RED)
    flag(m, 'f1', .385, 1, BLUE)
    flag(m, 'f2', .600, 1, RED)
    flag(m, 'f3', .600, -1, BLUE)

    face(m, body, style='bead', at=(0, -.25, .740), size=(.068, .096), gap=.104, iris='#4a2e66', pupil='#3a2154', rim=INK,
         mouth=None, cheek=None, skin_col=FACE)
    t = np.linspace(.35, 2 * np.pi - .35, 18)
    m.add(face_draw(body, (0, -.25, .662), [
        ('line', [(-.004 + .033 * np.cos(a), .037 * np.sin(a)) for a in t[2:-2]], .007, INK),
        ('oval', (.002, 0, .015, .019), INK), ('oval', (.002, -.003, .008, .010), '#6c4668')], offset=.0016))
    tex_dense(m, {'ribbon': .8, 'loop': .4, 'f*': .7, 'skirt': .7, 'puffs': .7, 'arm*': .6})
    split_dense(m, 'body', lambda C, N: (C[:, 1] < -.05) & (N[:, 1] < -.1), hi=1.15, lo=.65)
    return clip_tweak(m, flight)


def lay_ribbon():
    """倒下时飘带怎么转：身子右边（+X）朝下，把飘带那个面转成贴地，整条甩到身后、朝脚那头"""
    P = rib_frame()[0]; Q = P - P[0]
    n = np.linalg.svd(Q - Q.mean(0))[2][2]
    d = Q.mean(0); d = unit(d - n * (d @ n))
    d1 = unit(np.array((.20, .62, -.78)))                      # 末端往地上落一点
    down = unit(X_ - d1 * d1[0])
    best = None
    for sg in (1, -1):
        A = np.stack([d, n, np.cross(d, n)], 1); B = np.stack([d1, sg * down, np.cross(d1, sg * down)], 1)
        R = B @ A.T
        y = (Q @ R.T)[:, 1].min()
        if best is None or y > best[0]: best = (y, R)
    R = best[1]
    ang = np.arccos(np.clip((np.trace(R) - 1) / 2, -1, 1))
    ax = np.array((R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]))
    return tuple(unit(ax)), float(np.degrees(ang))


X_ = np.array((1., 0, 0))


def flight(cw):
    X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)

    def turn(a, f, bone, *rots):
        a.set(f, bone, rot=[(ax, np.radians(d)) for ax, d in rots])
    # 飘带是扁的：平着甩（绕前后轴），不侧过来变成一条线；根上那截几乎不动，扫不进身子
    n = cw.span
    if cw.name in ('idle', 'walk', 'run'):
        for f in range(1, n + 2):
            p = 2 * np.pi * (f - 1) / n * (2 if cw.name == 'idle' else 1)
            up = {'idle': 0, 'walk': 2, 'run': 4}[cw.name]           # 往前飘时身子前倾，飘带跟着抬一点，不拖到地里
            turn(cw, f, 'tail1', (X, -2 * up), (Y, 3 * np.sin(p)), (Z, 3 * np.sin(p - .5)))
            turn(cw, f, 'tail2', (X, -1.5 * up), (Y, 6 * np.sin(p - 1)), (Z, 4 * np.sin(p - 1.4)))
            turn(cw, f, 'tail3', (X, -1.5 * up), (Y, 10 * np.sin(p - 2.2)), (Z, 6 * np.sin(p - 2.4)))
    if cw.name in ('attack', 'hit', 'cast'):
        for f in range(1, n + 2):
            u = (f - 1) / n
            e = np.sin(np.pi * u) ** 1.2
            w = np.sin(2 * np.pi * u * 1.5)
            k = {'attack': 1., 'hit': .5, 'cast': .2}[cw.name]
            turn(cw, f, 'tail1', (X, -11 * e * k), (Y, -4 * e))
            turn(cw, f, 'tail2', (X, -14 * e * k), (Y, -4 * e + 10 * e * w), (Z, 5 * e))
            turn(cw, f, 'tail3', (X, -16 * e * k), (Y, 4 * e + 18 * e * np.sin(2 * np.pi * u * 1.5 - 1)), (Z, 7 * e))
    if cw.name == 'faint':                      # 侧着倒下：飘带转回来，平摊在身子前面的地上；头少歪一点，脖子上的脸皮不裂
        from mathutils import Quaternion
        LAY = lay_ribbon()
        for f in range(1, n + 2):
            q = float(smoothstep(.2, .6, (f - 1) / n))
            turn(cw, f, 'tail1', (LAY[0], LAY[1] * q)); turn(cw, f, 'tail2'); turn(cw, f, 'tail3')
            turn(cw, f, 'arm.L', (Z, -80 * q), (X, -20 * q))        # 压在下面的那只手往前收，不把身子顶起来
            rec = cw._slot('head', f)
            k = Quaternion((1, 0, 0, 0)).slerp(Quaternion(rec['q']), .35)
            rec['q'] = (k.w, k.x, k.y, k.z)
    if cw.name != 'happy':
        return
    a = _ClipWriter(cw.info, 'fly', 24, loop=True)
    for f in range(1, 26):
        p = 2 * np.pi * (f - 1) / 24
        a.set(f, 'root', loc=(0, 0, .30 + .05 * np.sin(p) + .012 * np.sin(2 * p)))
        turn(a, f, 'body', (X, 20 + 4 * np.sin(p - .7)), (Y, 6 * np.sin(p)))
        turn(a, f, 'head', (X, -14 - 3 * np.sin(p - 1.2)))
        turn(a, f, 'tail1', (X, -12), (Y, -6 + 5 * np.sin(p - 1)), (Z, 4 * np.sin(2 * p)))
        turn(a, f, 'tail2', (Y, -5 + 14 * np.sin(2 * p - 1.2)), (Z, 7 * np.sin(2 * p - 1.7)))
        turn(a, f, 'tail3', (Y, -4 + 22 * np.sin(2 * p - 2.4)), (Z, 10 * np.sin(2 * p - 2.9)))
        for s, k in ((1, 'L'), (-1, 'R')):
            turn(a, f, 'arm.' + k, (Y, -s * (34 + 38 * np.sin(2 * p))), (X, 12))
    a.commit()
