# 矿工鼹鼠。圆墩墩的四足身架，肩部多一对挖土的长臂；头往上收窄，矿帽一整块、帽沿连着帽舌，灰铁圈的矿灯贴着帽子。
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mon34 import thin_decals, unfold, limit
from mons._mon35 import eye_art, own_eyes
from mons._ride43 import sink_rim, tidy
from mons.springdeer import feet
from mons.teabud import short_steps, poly_sd

FUR, MILK, INK, GOLD = '#a27262', '#d5cbc8', '#46261e', '#ffcb52'
HC = np.array([0, -.262, .862])                                          # 帽子底圈的中心
TILT = np.radians(6.5)                                                   # 前高后低


def _seat(V):
    """帽子整块往后仰一点"""
    V = np.asarray(V, float); c, s = np.cos(TILT), np.sin(TILT)
    y, z = V[:, 1], V[:, 2]
    return np.stack([V[:, 0], c * y + s * z, -s * y + c * z], 1) + HC


def helmet(m):
    n = 20
    a = np.arange(n) * 2 * np.pi / n                                     # 0 = 正前方
    front = np.clip(np.cos(a), 0, 1) ** 1.3
    dirs = np.stack([np.sin(a), -np.cos(a)], 1)
    sx, sy, H = .145, .152, .140
    def ring(k, z, out=0.):
        return np.concatenate([dirs * np.array([sx, sy]) * k + dirs * np.reshape(out, (-1, 1)), np.broadcast_to(np.reshape(z, (-1, 1)), (n, 1))], 1)
    brim = .009 + .054 * front                                           # 一圈短沿，到前面长成帽舌
    rows = [ring(.45, .010 + 0 * a), ring(1., -.004 - .010 * front, brim), ring(1., .010 - .008 * front, brim + .001), ring(.985, .018 + .004 * front, .004)]
    for t in (.30, .56, .78, .93):
        rows.append(ring(np.sqrt(1 - t ** 2) * .985 if t < .9 else .36, H * t + .004))
    V = np.vstack(rows + [[[0, 0, H + .004]]])
    F = []
    for r in range(len(rows) - 1):
        for i in range(n):
            j = (i + 1) % n
            F.append((r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i))
    top = len(rows) * n
    F += [((len(rows) - 1) * n + i, (len(rows) - 1) * n + (i + 1) % n, top) for i in range(n)]
    uv = [(r / len(rows), i / n) for r in range(len(rows)) for i in range(n)] + [(1, 0)]
    # 法线自己算：壳是椭球面的，帽沿上面朝上、下面朝下
    N = np.zeros_like(V); up = np.array([0, 0, 1.])
    for r in range(len(rows)):
        p = V[r * n:(r + 1) * n]
        o = np.c_[dirs, np.zeros(n)]
        N[r * n:(r + 1) * n] = {0: -up + 0 * o, 1: o * .7 - up * .7, 2: o * .6 + up * .8, 3: up * .8 + o * .6}.get(r, unit(p / np.array([sx, sy, H]) ** 2) if r > 3 else o)
    N[-1] = up

    def paint(ctx, col):
        # 两道深色的分缝，沿着中间那条棱的两边从前往后
        q = ctx.pos - HC; c, s = np.cos(TILT), np.sin(TILT)
        x, y, z = q[:, 0], c * q[:, 1] - s * q[:, 2], s * q[:, 1] + c * q[:, 2]
        side = np.abs(np.abs(x) - .046 - .030 * np.clip(1 - z / H, 0, 1)) - .0042
        col = mix(col, '#7a4a22', (aa_mask(side.astype(np.float32), .002) * (z > .026) * (z < .130))[:, None])
        col = mix(col, '#ffe08a', (smoothstep(.030, .012, np.abs(x)) * smoothstep(.05, .10, z) * .45)[:, None])
        e = (np.hypot(x / sx, y / sy) - 1.0) * .15
        return mix(col, '#d99a35', (smoothstep(.012, .002, np.abs(z - .018)) * smoothstep(.02, .0, np.abs(e)) * .7)[:, None])
    m.add(Part('cap', _seat(V), F, Skin(GOLD, paint), bone='head', n=unit(_seat(N) - HC), uv=np.array(uv, float), sharp=None, dense=1.7))
    # 中间鼓起来的棱
    ts = np.radians(np.linspace(34, 171, 8)); w = .034
    P = []
    for t in ts:
        yy, zz = -sy * np.cos(t), H * np.sin(t); nn = unit(np.array([0, yy / sy ** 2, zz / H ** 2])); p = np.array([0, yy, zz + .004])
        P += [p + (-w, 0, 0) - nn * .014, p + (-w * .8, 0, 0) + nn * .0085, p + (w * .8, 0, 0) + nn * .0085, p + (w, 0, 0) - nn * .014]
    R = []
    for i in range(len(ts) - 1):
        R += [(4 * i + k, 4 * i + k + 1, 4 * i + k + 5, 4 * i + k + 4) for k in range(3)]
    R += [(0, 3, 2, 1), (4 * len(ts) - 4, 4 * len(ts) - 3, 4 * len(ts) - 2, 4 * len(ts) - 1)]
    V = np.array(P); f0 = np.cross(V[1] - V[0], V[5] - V[0])
    if f0 @ (V[0] - np.array([0, V[0][1], V[0][2]]) + np.array([0, 0, 1e-3])) < 0:
        R = [f[::-1] for f in R]
    m.add(Part('ridge', _seat(V), R, Skin('#ffd566'), bone='head', uv=np.array([(i // 4 / 8, i % 4 / 4) for i in range(len(V))], float), sharp=40, line=.55))
    # 矿灯：扁扁的灰铁圈，中间一片奶黄玻璃
    prof = [(-.372, .040), (-.386, .0600), (-.424, .0620), (-.432, .0555), (-.428, .0440), (-.434, .0360), (-.4405, .0190)]
    k = 14; b = np.arange(k) * 2 * np.pi / k; zc = .940
    V = np.array([(r * np.cos(t), y, zc + r * np.sin(t)) for y, r in prof for t in b])
    F = [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(len(prof) - 1) for j in range(k)]
    F.append(tuple(range(k))[::-1]); F.append(tuple((len(prof) - 1) * k + j for j in range(k)))
    if np.cross(V[1] - V[0], V[k] - V[0]) @ (V[0] - np.array([0, V[0][1], zc])) < 0:
        F = [f[::-1] for f in F]

    def glass(ctx, col):
        x, y, z = ctx.pos.T; r = np.hypot(x, z - zc); face_ = y < -.4275
        col = mix(col, '#b9b1aa', (smoothstep(.060, .052, r) * face_)[:, None])
        col = mix(col, INK, (aa_mask((np.abs(r - .0425) - .0030).astype(np.float32), .0016) * (y < -.420))[:, None])
        col = mix(col, '#fff0b0', (smoothstep(.0408, .0388, r) * face_)[:, None])
        col = mix(col, '#ffdf7d', (smoothstep(.0388, .030, r) * smoothstep(-.004, -.022, (z - zc) - .4 * x) * face_ * .8)[:, None])
        return mix(col, '#ffffff', (smoothstep(.0105, .0085, np.hypot(x + .013, (z - zc - .014) * 1.15)) * face_)[:, None])
    m.add(Part('lamp', V, F, Skin('#98908a', glass), bone='head', uv=np.array([(i / len(prof), j / k) for i in range(len(prof)) for j in range(k)], float), sharp=50, dense=2.6))


def claw(m, name, b, p, vec, r, both=True):
    """圆头的爪子：中间鼓、尖上收圆，根部埋进爪子里"""
    a, d = np.array(p, float), np.array(vec, float)
    mesh = _tube_mesh([a, a + .40 * d, a + .78 * d, a + d], [r * .78, r, .80 * r, .36 * r], segs=6, samples=4, round_cap=0)
    m.add(strip_decal(_wrap_part(name, *mesh, Skin(GOLD, tip('#ffe184', start=.41, soft=.57)), bone=b, line=.8), bins=7), both=both)


def build():
    m = Mon('minermole', gait='quad', stride_scale=.46, habit='look', energy=.78, heaviness=1.16, tail_wag=.79, attack_style='swipe', arms_wide=True)
    quad_rig(m, hip=(0, .230, .332), chest=(0, -.14, .397), neck=(0, -.218, .526), top=(0, -.255, .867),
             legs=(.180, -.150, .264, .257), tail=[(0, .415, .390), (.092, .590, .485)])
    m.bone('arm.L', 'spine2', (.173, -.221, .53), (.308, -.321, .262), both=True)
    c = Clay(k=.057)
    c.tube([(0, .262, .340), (0, .050, .350), (0, -.14, .366)], r=[.240, .250, .246], ry=[.206, .218, .226], bones=['body', 'spine2'], name='back')
    c.ell((0, -.182, .410), (.230, .196, .250), bone='spine2', name='chest')
    # 帽檐后沿到屁股一道斜坡：脖子后面垫厚
    c.ell((0, -.120, .560), (.172, .172, .150), bone='neck', name='neck', k=.070)
    c.ell((0, -.262, .690), (.198, .184, .165), bone='head', name='head')
    c.ell((0, -.262, .800), (.142, .146, .082), bone='head', name='crown', k=.060)
    c.ell((0, -.318, .622), (.228, .156, .118), bone='head', name='chin')
    c.ell((0, -.456, .648), (.116, .070, .062), bone='head', name='muzzle', k=.050)
    for j, y in [('fl', -.150), ('bl', .266)]:
        b = 'leg.' + j
        c.ell((.187, y, .189), (.124, .136, .128), bone=b, name='haunch.' + j, both=True, k=.03 if j == 'fl' else .05, crease=.44 if j == 'fl' else .22)
        leg(c, (.180, y, .214), (.202, y - .012, 0), r=(.108, .084), paw=(.103, .110, .048), bone=b, knee=(.196, y + .022, .116))
        for i in [-1, 0, 1]:
            claw(m, f'nail{i}.' + j, b, (.202 + i * .056, y - .124 + .018 * abs(i), .064), (.012 * i, -.070, -.038), .0275 if i else .031)
    c.box((0, 0, -.10), (.6, .7, .10), round=0, op='sub', k=.003, bone='body', name='floor')               # 脚底是平的
    R = .215
    # 脸罩：绕着头量的弧长；中间盖到鼻梁，眼睛下面收一下，再从脸颊鼓出去包到侧面
    mask = smooth_poly([(-.06, .42), (.16, .44), (.30, .500), (.352, .560), (.350, .620), (.310, .664), (.245, .690), (.190, .690), (.150, .700), (.100, .728), (.050, .744), (0, .748), (-.06, .748)], sym=False)

    def muzzle(ctx, col):
        x, y, z = ctx.pos.T
        arc = np.arctan2(np.abs(x), -(y + .262)) * R
        k = smoothstep(.004, -.004, poly_sd(arc, z, mask)) * np.isin(ctx.prim, [c.prim_id(q) for q in ('head', 'chin', 'muzzle', 'crown')])
        return mix(col, MILK, k[:, None])
    belly = [(0, .10), (.110, .115), (.165, .180), (.182, .270), (.172, .360), (.140, .440), (.122, .500), (.130, .56), (0, .60)]
    sk = Skin(FUR, gradient('#775047', axis=(0, 0, -1), lo=-.472, hi=-.042, alpha=.68),
              patch(MILK, shape='front', poly=smooth_poly(belly, sym=True), c=(0, -.18, 0), depth=.02, prim=[c.prim_id(j) for j in ('chest', 'back', 'neck')]), muzzle)
    body = m.add(c.build('body', sk, tris=1860, voxel=.01, face=False))
    tail = limb(body, [(0, .415, .385), (.026, .500, .396), (.064, .562, .430), (.092, .592, .488)], r=[.058, .057, .046, .014], bone='tail1', skin=Skin(FUR), tris=182, name='tail', reach=.012, until=.105)
    tail.n = unit(tail.n + 1.4 * tail._clay.grad(tail.v))
    m.add(tail)
    arm = limb(body, [(.155, -.19, .497), (.252, -.236, .443), (.304, -.274, .370), (.316, -.316, .298)],
               r=[.08, .087, .089, .088], bone='arm.L', skin=Skin(FUR, gradient('#895349', axis=(0, 0, -1), lo=-.397, hi=-.255)), reach=.014, until=.12, tris=250, name='arm.L')
    arm.n = unit(arm.n + 1.4 * arm._clay.grad(arm.v))                   # 腋下朝内的部分保留手臂自身的曲面法线
    m.add(arm, both=True)
    for i in range(4):
        j = i - 1
        claw(m, f'dig{i}.L', 'arm.L', (.267 + .042 * j, -.353 + .013 * j * j, .264 + .034 * (i == 0)), (-.017, -.034, -.092 + .012 * (i == 3)), .0255)
    face(m, body, style='bead', at=(0, -.455, .748), gap=.110, size=(.088, .098), pupil=INK, iris='#83533e', rim=INK, mouth=None, cheek=None, skin_col=FUR)

    def eye(cv, s):
        # 深色的高瞳仁靠一边，另一边露一弯眼白
        eye_art(cv, s, .0440, .0500, sclera='#ffffff', ink=INK, iris='#6b3a2b', ir=(.0325, .0465), pupil='#2a130e', pr=(.0205, .0300), look=(s * .0075, -.0015), low='#b07a62',
                hl=((-.30, .42, .36, .24), (.40, -.42, .14, .09)), rim=.0050, lines=[([(-.043, .014), (-.028, .0405), (.000, .0515), (.029, .0405), (.0445, .012)], .0110, .5)])
    own_eyes(m, body, (0, -.455, .748), .110, (.108, .120), eye, n=6, offset=.0045, tex=160, dense=2.8, glow=.25)
    # 嘴：一道长长的笑，正中挂着两颗门牙；鼻头棕色带墨边
    m.add(face_draw(body, (0, -.510, .636), [
        ('fill', [(-.043, -.004), (0, .001), (.043, -.004), (.034, -.044), (.014, -.056), (-.014, -.056), (-.034, -.044)], INK),
        ('fill', [(-.036, -.007), (-.003, -.004), (-.003, -.050), (-.013, -.050), (-.028, -.040)], '#fffdfb'),
        ('fill', [(.036, -.007), (.003, -.004), (.003, -.050), (.013, -.050), (.028, -.040)], '#fffdfb'),
        ('line', [(-.120, .034), (-.108, .009), (-.078, -.008), (-.036, -.009), (0, .005), (.036, -.009), (.078, -.008), (.108, .009), (.120, .034)], .0085, INK),
        ('line', [(0, .003), (0, .030)], .0075, INK),
        ], n=10))
    # 鼻头：单独一颗横的圆角小鼓包，自带墨边
    def shine(ctx, col):
        x, y, z = ctx.pos.T
        return mix(col, '#d3a294', (smoothstep(1., .72, np.hypot((x + .004) / .017, (z - .6955) / .0045)) * (y < -.52))[:, None])
    m.add(_wrap_part('nosetip', *_tube_mesh([(-.031, -.516, .6855), (-.017, -.524, .6815), (0, -.527, .680), (.017, -.524, .6815), (.031, -.516, .6855)], [.0065, .0165, .0200, .0165, .0065], segs=8, samples=6, round_cap=0),
                     Skin('#865448', gradient('#6b4034', axis=(0, 0, -1), lo=-.684, hi=-.664), shine), bone='head', line=.8, dense=2.))
    for i in range(2):                                                    # 胡子从嘴边一路弯出去，没有折角
        h = .668 - i * .022
        p, _ = surface_at(body, (.108, 0, h), (0, -1, 0)); dz = (.012, -.042)[i]
        pts = [p + (0, .006, 0), p + (.040, .004, .002 + dz * .20), p + (.088, .022, .002 + dz * .58), p + (.132, .052, dz)]
        m.add(strip_decal(_wrap_part(f'whisker{i}.L', *_tube_mesh(pts, [.0032, .0030, .0024, .001], segs=4, samples=6, round_cap=0), Skin(INK), bone='head', line=.11), bins=6), both=True)
    p, n = surface_at(body, (0, 0, .806), (0, -1, 0))
    gem = m.add(point_gem(p, n, size=.024, r=1.68, sides=4, roll=0, bone='head', col=GOLD, hi='#fff3ce', lo='#b67731', squash=.70)); gem.line = .55
    helmet(m)
    thin_decals(m, names=('lid', 'face_'))
    sink_rim([p for p in m.parts if p.name.startswith(('eye.', 'mouth'))], .0032)
    unfold(m)

    def dig(cw):
        short_steps(cw)
        if cw.name in ('walk', 'run'):
            # 摆臂时手爪向两侧让开前腿
            for f in range(1, cw.span + 2):
                for s, k in [(1, 'L'), (-1, 'R')]:
                    a = .14 * s * np.sin(2 * np.pi * (f - 1) / cw.span)
                    cw.set(f, 'arm.' + k, rot=[((1, 0, 0), a - .13), ((0, 1, 0), -.11 * s)])
        if cw.name == 'attack':
            # 先生成挥爪，再把另一边的手臂外展，给腾起的前脚和胸口让路
            from kit.motion import _punch
            _punch(cw)
            for f in range(1, cw.span + 2):
                spread = np.sin(np.pi * (f - 1) / cw.span) ** 2
                cw.set(f, 'arm.R', rot=[((0, 1, 0), .87 * spread), ((1, 0, 0), .26 * spread)])
        if cw.name == 'happy':
            # 身子往下蹲的那几帧把两臂往外张开，爪子不插进前腿
            for f in range(1, cw.span + 2):
                t = (f - 1) / cw.span
                for s, k in [(1, 'L'), (-1, 'R')]:
                    add_turn(cw, 'arm.' + k, f, (0, 1, 0), -s * 25 * np.interp(t, (0, .06, .24, .36, .80, .90, 1.), (0, 1, 1, .4, .4, .3, 0)))
        for j in 'LR':
            limit(cw, 'arm.' + j, roll=54 if cw.name == 'attack' else 48 if cw.name == 'happy' else 39, pitch=(-91, 36))
        if cw.name == 'idle':
            for f in range(1, cw.span + 2):
                q = np.sin(np.pi * (f - 1) / cw.span) ** 4
                cw.set(f, 'tail1', rot=[((0, 0, 1), .43 * np.cos(2 * np.pi * (f - 1) / cw.span))])
                cw.set(f, 'head', rot=[((0, 0, 1), .33 * q), ((1, 0, 0), .060 * q)])
        tidy(cw)
        feet(cw)
    return clip_tweak(m, dig)
