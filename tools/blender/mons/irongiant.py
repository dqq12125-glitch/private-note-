# 钟楼巨人：一身铆钉铁甲、两脚站着的大铁人；圆头盔顶着一只尖角，黄亮的眼睛，胸口圆座子上挂一只大铁环，
# 肩甲是光溜溜的铁穹顶、箍着钉满铆钉的宽边；护臂、护腿是直筒，腰带、护腕、脚腕各一道铁箍
from mons._mon70c_golem import *
from kit.parts2 import _torus_mesh

INK = '#2b1a14'
C = dict(mid='#85736b', hi='#baa79a', lo='#534340', shine='#e2d0bf', spec='#f7ebdd')
PLATE = dict(mid='#8a7971', hi='#b8a598', lo='#574745', shine='#e2d0bf', edge=.90, edge_w=.0030, crack='#4a3630', crack_a=.92)


def tone3(n, base=C, k0=0.):
    """铁皮：朝光亮、背光暗，三段平色，交界处柔一点"""
    n = np.array(n, float); n[:, 1] = np.where(n[:, 1] > 0, -.80 * n[:, 1], n[:, 1])      # 背后和正面一样亮
    k = n @ SUN + k0
    t = mix(rgb(base['mid'])[None], base['hi'], smoothstep(.50, .66, k)[:, None])
    return mix(t, base['lo'], smoothstep(.06, -.14, k)[:, None])


def nrm_of(s, P):
    q = s.loc(P); a = np.sign(q) * np.abs(q / s.r) ** (s.p - 1) / s.r
    if s.bar:
        a[:, 2] = 0
    return unit(a) @ s.R.T


def steel(s, P, col):
    """光面铁甲；直筒上再竖着刷两道亮光"""
    n = nrm_of(s, P); t = tone3(n)
    q = s.loc(P)
    if s.bar:
        a = np.arctan2(q[:, 0] / s.r[0], -q[:, 1] / s.r[1]); z = q[:, 2] / s.r[2]
        run = line(np.abs(z), .72, .03)
        t = mix(t, '#d6c2ae', (line(np.abs(a + .50), .135, .02) * run * .85)[:, None])
        t = mix(t, C['shine'], (line(np.abs(a + .80), .036, .015) * run * .70)[:, None])
        t = mix(t, C['hi'], (line(np.abs(a - .95), .16, .03) * run * .55)[:, None])
        t = mix(t, C['shine'], (line(np.abs(np.abs(z) - .93), .035, .03) * .5)[:, None])
    else:
        h = q[:, 2] / s.r[2]; side = smoothstep(.05, .35, -n[:, 1] * .7 + np.abs(n[:, 0]) * .7)
        t = mix(t, C['spec'], (line(np.abs(h - .70), .060, .030) * side * .85)[:, None])
    return t


def dome(s, P, col):
    """肩甲的穹顶：左前方一团柔光、两小块白斑"""
    n = nrm_of(s, P); t = tone3(n, k0=-.05)
    sg = 1 if s.c[0] > 0 else -1
    for d, r, a, c_ in (((-.02, -.66, .72), .46, .80, '#b9a496'), ((-.10, -.72, .66), .150, 1., '#f3e6d6'), ((.17, -.66, .74), .080, 1., '#f3e6d6')):
        k = np.linalg.norm(n - unit(V3(*d)), axis=1)
        t = mix(t, c_, (line(k, r, .05 if r > .2 else .012) * a)[:, None])
    h = s.loc(P)[:, 2] / s.r[2]
    return mix(t, C['spec'], (line(np.abs(h - .80), .030, .020) * .7)[:, None])


BANDP = dict(ink=INK, shine=C['spec'], tone=lambda P, n: tone3(n, dict(mid='#87776f', hi='#a99a8f', lo='#564846')))


class Rivets:
    """铆钉：矮矮的六棱小圆顶，跟铁板一个色、朝光一点亮；底下的铁板上画一圈深色。w 给了就和那块铁甲一样分权重（不会飘起来）"""

    def __init__(self):
        self.at = {}

    def put(self, key, solids, p, d, r=.0112):
        """从 p 外面顺着 -d 往里找表面，钉一颗"""
        d = unit(V3(*d)); s = np.linspace(.12, -.12, 700); Q = V3(*p) + s[:, None] * d
        v = np.min([np.asarray(o.sdf(Q), float) for o in solids], 0); i = int(np.argmax(v < 0))
        if not (v < 0).any():
            return
        p = Q[i]; e = 2e-3
        g = V3([float(np.min([o.sdf((p + e * k)[None])[0] for o in solids]) - np.min([o.sdf((p - e * k)[None])[0] for o in solids])) for k in np.eye(3)])
        self.at.setdefault(key, []).append((p, unit(g), r))

    def halo(self, key):
        L = self.at.get(key, [])

        def f(ctx, col):
            P = np.asarray(ctx.pos, float); out = np.array(col, float)
            for p, n, r in L:
                d = np.linalg.norm(P - p, axis=1)
                out = mix(out, INK, (line(d, r + .0042, .0014) * .95)[:, None])
            return out
        return f

    def build(self, m, key, bone=None, w=None):
        V, N, F, S = [], [], [], []
        for p, n, r in self.at.get(key, []):
            x = unit(np.cross(n, (0, 0, 1.)) if abs(n[2]) < .9 else np.cross(n, (0, 1., 0))); y = np.cross(n, x); k = len(V)
            for i in range(6):
                a = i * math.pi / 3; d = x * math.cos(a) + y * math.sin(a)
                V.append(p + d * r - n * .0015); N.append(unit(d + n * .55))
            V.append(p + n * r * .62); N.append(n)
            F += [[k + i, k + (i + 1) % 6, k + 6] for i in range(6)]
        N = np.array(N); V = np.array(V); u = np.clip((N @ unit(V3(-.35, -.5, .8))) * .5 + .5, .02, .98)
        ramp = np.zeros((4, 32, 4), np.uint8); ramp[..., 3] = 255
        for i in range(32):
            c = mix(mix(rgb('#54433f'), '#a48e80', float(smoothstep(.15, .60, i / 31))), '#e2d0bd', float(smoothstep(.70, .98, i / 31)))
            ramp[:, i, :3] = np.round(np.asarray(c) * 255)
        j = np.arange(len(V))
        p = Part('rivet_' + key, V, F, skin=Skin('#a48e80', shade=0.), bone=bone, n=N, keep=True, line=.25, dense=.5, img=ramp,
                 img_uv=np.stack([u, .5 + .25 * np.sin(j * 2.4)], 1), uv=np.zeros((len(V), 2)))
        if w:
            p.w = {b: np.full(len(V), v, np.float32) for b, v in w.items()}; p.bone = None
        m.add(p)


def eye(cv, s):
    """黄亮亮的光，上沿被铁眉毛斜着压住"""
    sock = np.maximum(cv.sd_ellipse(0, -.001, .0300, .0200), cv.y - (.0060 + .34 * cv.x))
    cv.fill(sock, '#3a2310')
    cv.push_clip(sock)
    cv.fill(cv.sd_ellipse(-.001, -.0030, .0235, .0150), '#c9a01c')
    cv.fill(cv.sd_ellipse(-.001, -.0030, .0200, .0122), '#ffe52e')
    cv.fill(cv.sd_ellipse(-.001, -.0030, .0130, .0076), '#fff98a')
    cv.pop_clip()


def smooth_part(m, name, V, F, N, bone='body', dense=1., base=C, k0=0.):
    p = Part(name, V, F, Skin(C['mid'], lambda ctx, col: tone3(ctx.nrm, base, k0), shade=.2), bone=bone, n=N, dense=dense)
    m.add(p)
    return p


def ring(m, c, R, r, tilt):
    """门环：一整圈粗铁环"""
    V, F, _ = _torus_mesh(R=R, r=r, maj_segs=16, min_segs=5)
    V = np.asarray(V, float); a = np.arctan2(V[:, 1], V[:, 0]); o = np.stack([np.cos(a) * R, np.sin(a) * R, 0 * a], 1)
    N = unit(V - o); M = rot_mat((90 + tilt, 0, 0))
    return smooth_part(m, 'knocker', V @ M.T + V3(*c), F, N @ M.T, dense=1.3, base=dict(mid='#8d796d', hi='#d3bfad', lo='#54443f'), k0=.02)


def loop(m, name, c, R, r):
    """穿着大环的小扣环：竖着的圆圈"""
    V, F, _ = _torus_mesh(R=R, r=r, maj_segs=9, min_segs=4)
    V = np.asarray(V, float); a = np.arctan2(V[:, 1], V[:, 0]); o = np.stack([np.cos(a) * R, np.sin(a) * R, 0 * a], 1)
    M = rot_mat((0, 90, 0))
    return smooth_part(m, name, V @ M.T + V3(*c), F, unit(V - o) @ M.T, dense=1., base=dict(mid='#8d796d', hi='#d3bfad', lo='#54443f'), k0=.02)


def horn(m, dz):
    """头顶的尖角：底下一圈座子，往上收尖、往前弯一点"""
    ax = unit(V3(0, -.36, 1)); b = V3(0, -.122, .912 + dz)
    P = [b, b + ax * .017, b + ax * .019, b + ax * .050, b + ax * .080 + V3(0, -.003, 0), b + ax * .113 + V3(0, -.010, 0)]

    def tone(ctx, col):
        h = (np.asarray(ctx.pos, float) - b) @ ax
        t = tone3(ctx.nrm, dict(mid='#a48f81', hi='#dccbb9', lo='#67544f'), .12)
        t = mix(t, C['spec'], (line(np.abs(h - .0125), .0020, .0016) * .8)[:, None])
        return mix(t, INK, (line(np.abs(h - .0190), .0026, .0016) * .92)[:, None])
    m.add(lathe('horn', P, [.0440, .0440, .0370, .0290, .0170, .0008], ax, tone, 'head', n=9, dense=1.3))


def build():
    m = Mon('irongiant', gait='stomp', heaviness=1.85, energy=.8, attack_style='swipe', punch=True, plant=True, arms_wide=True, habit='look')
    rig(m)
    riv = Rivets(); BY = -.142
    S = lambda at, size, rot=(0, 0, 0), seed=1, **k: Stone(at, size, rot, seed, pal=PLATE, **dict(dict(jit=.03, chip=(.97, 1.), cracks=1), **k))
    two = lambda *a, **k: (lambda s: [s, s.mirror(a[3] + 100)])(S(*a, **k))
    B = lambda at, size, rot=(0, 0, 0), paint=steel, **k: Smooth(at, size, rot, paint=paint, pal=PLATE, **k)
    band = lambda *a, **k: Hoop(*a, pal=BANDP, **k)

    # ---- 身子 ----
    pec = [B((sg * .114, -.072, .642), (.114, .096, .102), (0, sg * 5, sg * 10), p=2.6) for sg in (1, -1)]
    back = two((.100, .070, .655), (.118, .104, .146), (0, 3, -6), 2, p=2.8, rnd=.034, edges=12, cracks=2)
    rib = [B((sg * .140, -.010, .528), (.060, .098, .062), (0, sg * 14, 0), p=2.6) for sg in (1, -1)]
    belly = B((0, -.090, .488), (.128, .076, .080), p=2.7)
    loin = B((0, .040, .490), (.162, .100, .076), p=2.8)
    hips = B((0, .000, .432), (.176, .120, .040), p=3.0, bar=True)
    crotch = S((0, -.126, .394), (.066, .054, .070), (0, 0, 0), 8, p=3.4, cracks=0)
    rump = B((0, .040, .378), (.150, .096, .076), p=2.6)
    neck = B((0, .064, .782), (.184, .122, .100), p=2.5)
    for s in (loin, rump, neck):
        s.seam = SEAM_BACK
    belt = band([hips, belly, rump], (0, 0, .428), (0, 0, 1), .068, t=.016, n=14)

    def boss_tone(ctx, col):
        P = np.asarray(ctx.pos, float); x, z = P[:, 0], P[:, 2] - .590; r = np.hypot(x, z) * 1.163
        t = mix(rgb('#9a8577')[None], '#6d5a53', smoothstep(-.02, .06, -z)[:, None])
        t = mix(t, '#b8a292', smoothstep(.0655, .0675, r)[:, None])
        t = mix(t, C['spec'], (smoothstep(.0675, .069, r) * smoothstep(.00, .05, z - x) * .8)[:, None])
        t = mix(t, INK, (line(np.abs(r - .0655), .0022, .0014) * .95)[:, None])
        t = mix(t, INK, (line(np.abs(np.asarray(ctx.nrm, float)[:, 1]), .35, .1) * smoothstep(-.170, -.160, P[:, 1]) * .8)[:, None])
        return riv.halo('boss')(ctx, t)

    def chest(ctx, col):
        P = np.asarray(ctx.pos, float); x, y, z = P[:, 0], P[:, 1], P[:, 2]; u = np.abs(x); front = smoothstep(-.070, -.095, y)
        low = z - (.558 + 2.2 * (u - .100) ** 2)
        t = np.array(col, float)
        t = mix(t, C['spec'], (line(np.abs(u - .0165), .0040, .0018) * front * smoothstep(.0, .012, low) * smoothstep(.745, .720, z) * .9)[:, None])
        t = mix(t, C['spec'], (line(np.abs(low - .0150), .0035, .0018) * front * smoothstep(.190, .170, u) * (u > .014) * .9)[:, None])
        t = mix(t, INK, (line(u, .0100, .0016) * front * smoothstep(.0, .012, low) * smoothstep(.750, .735, z))[:, None])
        return mix(t, INK, (line(np.abs(low), .0085, .0016) * front * smoothstep(.200, .185, u))[:, None])
    body = pec + back + rib + [belly, loin, hips, crotch, rump, neck]
    for sg in (1, -1):
        for x, z in ((.056, .716), (.150, .720), (.198, .640), (.105, .572)):
            riv.put('body', pec, (sg * x, -.15, z), (0, -1, .1))
        for x, z in ((.040, .740), (.165, .735), (.034, .570)):
            riv.put('body', back, (sg * x, .15, z), (0, 1, .1))
        for x, z in ((.038, .430), (.032, .362)):
            riv.put('body', [crotch], (sg * x, -.14, z), (0, -1, 0))
        for a in (322, 358, 40, 72):
            p, n = belt.at(a if sg > 0 else 180 - a); riv.at.setdefault('body', []).append((p, n, .0112))
    for a in (90, 140, 40, 196, 344):
        a = math.radians(a); riv.at.setdefault('boss', []).append((V3(math.cos(a) * .0447, BY - .0475, .590 + math.sin(a) * .0447), V3(0, -1, 0), .0095))
    dome_at = lambda sg: V3(sg * .306, .020, .672)

    def shoulder(sg):
        s = Smooth(dome_at(sg), (.128, .140, .172), p=2.15, paint=dome, pal=PLATE, cracks=0, seed=5 + sg, shell=lambda P: .632 - P[..., 2])
        rim = band([s], (sg * .306, .020, .662), (0, 0, 1), .064, t=.026, n=13)
        up = band([s], (sg * .226, .020, .690), (1, 0, 0), .044, t=.010, n=8, arc=(-4, 184))
        return s, rim, up
    shL, shR = shoulder(1), shoulder(-1)
    thigh = B((.138, .010, .312), (.098, .098, .118), (0, -9, 0), p=2.4)
    near = [shL[0], shR[0], thigh, flipx(thigh)]
    m.torso = group(m, 'torso', body, [], 'body', 520, near, INK, [dark((0, 0, .60), (.125, .07, .16), INK), dark((0, -.03, .75), (.09, .085, .08), INK)],
                    extra=(chest, belt.shadow, riv.halo('body')), voxel=.0088, seam_w=.0125)
    belt.build(m, 'belt', 'body', extra=(riv.halo('body'),))
    riv.build(m, 'body', 'body')
    m.add(lathe('boss', [(0, BY, .590), (0, BY - .042, .590), (0, BY - .050, .590), (0, BY - .0475, .590)], [.0680, .0680, .0615, .0550], (0, -1, 0), boss_tone, 'body', n=14, dense=1.3))
    riv.build(m, 'boss', 'body')
    loop(m, 'lug', (0, BY - .064, .580), .026, .0105)

    # ---- 肩甲 ----
    for sg, (s, rim, up), nm in ((1, shL, 'L'), (-1, shR, 'R')):
        key = 'sh' + nm; w = {'arm.' + nm: .30, 'body': .70}
        for a in (262, 292, 322, 352, 22, 52, 82):
            p, n = rim.at(a if sg > 0 else 180 - a); riv.at.setdefault(key, []).append((p, n, .0128))
        for y, z in ((-.115, .722), (-.080, .786), (.095, .800), (.140, .726)):
            riv.put(key, [Shell(s, .009)], (sg * .226, y, z), (0, (y - .02), (z - .66)), .0105)
        group(m, 'shoulder.' + nm, [s], [], 'arm.' + nm, 120, [], INK, w=w, extra=(rim.shadow, up.shadow), voxel=.0088)
        up.build(m, 'strap.' + nm, w=w, extra=(riv.halo(key),))
        rim.build(m, 'rim.' + nm, w=w, extra=(riv.halo(key),))
        riv.build(m, key, w=w)

    # ---- 胳膊 ----
    upper = B((.332, .018, .597), (.078, .084, .088), (0, -14, 0), p=2.3)
    elbow = B((.362, .050, .535), (.054, .056, .052), (0, -10, 0), p=2.2)
    fore = B((.406, -.002, .436), (.096, .102, .108), (4, -9, 0), p=2.2, bar=True, taper=.17, rnd=.030)
    palm = B((.430, -.018, .292), (.104, .102, .074), (0, -4, 0), p=2.8)
    arm = [upper, elbow, fore, palm, B((.336, -.084, .296), (.036, .044, .052), (10, 16, 0), p=2.3)]
    arm += [B((.368 + .042 * i, -.100 - .008 * (i in (1, 2)), .240 - .004 * (i in (1, 2))), (.0225, .048, .056), (14, -3, 0), p=2.6) for i in range(4)]
    ax = rot_mat((4, -9, 0))[:, 2]; cuff_c = V3(.402, 0, .438) + ax * .060
    mir = lambda s: s.mirror(1) if isinstance(s, Stone) else mirror_smooth(s)
    for sg, nm in ((1, 'L'), (-1, 'R')):
        A = arm if sg > 0 else [mir(s) for s in arm]
        f = V3(sg, 1, 1)
        cuff = band([A[2]], cuff_c * f, ax * f, .050, t=.017, n=12)
        low = band([A[2]], (cuff_c - ax * .137) * f, ax * f, .046, t=.016, n=12)
        key = 'arm' + nm
        for k in range(7):
            p, n = cuff.at(20 + 51.4 * k); riv.at.setdefault(key, []).append((p, n, .0122))
            p, n = low.at(20 + 51.4 * k); riv.at.setdefault(key, []).append((p, n, .0122))
        for x, y, z, d in ((.400, -.10, .318, (0, -1, .2)), (.468, -.10, .318, (0, -1, .2)), (.525, -.010, .310, (1, 0, 0))):
            riv.put(key, [A[3]], (sg * x, y, z), (sg * d[0], d[1], d[2]), .0122)
        group(m, 'arm.' + nm, A, [], 'arm.' + nm, 296, [(shL if sg > 0 else shR)[0]], INK, [dark((sg * .305, .022, .675), (.062, .070, .062), INK)],
              extra=(cuff.shadow, low.shadow, riv.halo(key)), voxel=.0082, seam_w=.0110)
        cuff.build(m, 'cuff.' + nm, 'arm.' + nm, extra=(riv.halo(key),))
        low.build(m, 'wrist.' + nm, 'arm.' + nm, extra=(riv.halo(key),))
        riv.build(m, key, 'arm.' + nm)

    # ---- 腿 ----
    knee = B((.162, -.072, .236), (.062, .050, .062), (0, -4, 0), p=2.4)
    shin = B((.192, .008, .146), (.092, .090, .086), (0, -1, 0), p=2.4, bar=True, taper=.16, rnd=.028)
    foot = B((.204, -.010, .046), (.116, .112, .048), (0, 0, 6), p=2.7)
    leg = [thigh, knee, shin, foot] + [B((.128 + .078 * i, -.124 - .012 * (i == 1), .037), (.041, .056, .038), (0, 0, -10 + 13 * i), p=2.5) for i in range(3)]
    for sg, nm in ((1, 'L'), (-1, 'R')):
        A = leg if sg > 0 else [mir(s) for s in leg]
        strap = band([A[2], A[3]], (sg * .194, -.004, .096), (0, 0, 1), .038, t=.011, n=12)
        key = 'leg' + nm
        for k in range(7):
            p, n = strap.at(-90 + 51.4 * k); riv.at.setdefault(key, []).append((p, n, .0105))
        for x, y, z, d, i in ((.138, -.12, .258, (0, -1, 0), 1), (.182, -.12, .258, (0, -1, 0), 1), (.128, -.09, .198, (0, -1, 0), 2), (.252, -.08, .198, (.3, -1, 0), 2)):
            riv.put(key, [A[i]], (sg * x, y, z), (sg * d[0], d[1], d[2]))
        group(m, 'leg.' + nm, A, [], 'leg.' + nm, 300, [crotch, rump, hips], INK, [dark((sg * .164, .010, .225), (.062, .066, .05), INK)],
              extra=(strap.shadow, riv.halo(key)), voxel=.0086, seam_w=.0120)
        strap.build(m, 'anklet.' + nm, 'leg.' + nm, extra=(riv.halo(key),))
        riv.build(m, key, 'leg.' + nm)

    # ---- 头盔 ----
    dz = -.044
    helm = B((0, -.050, .852), (.122, .128, .126), p=2.2, cracks=1, seed=4)
    helm = Fuse(helm, B((0, -.056, .782), (.112, .106, .080), p=2.7), k=.040)
    jaw = S((0, -.132, .786 + dz), (.114, .075, .064), (-3, 0, 0), 62, p=4.0, rnd=.024, cracks=2, edges=8)
    brow = two((.056, -.160, .893 + dz), (.046, .034, .0180), (0, -13, 20), 63, p=3.2, rnd=.012, cracks=0)
    nose = B((0, -.180, .884 + dz), (.021, .030, .050), (4, 0, 0), p=2.8)
    ears = [B((sg * .120, -.026, .866 + dz), (.040, .040, .022), (0, 90, 0), p=2., bar=True, rnd=.008, paint=lambda s, P, col: ear_paint(P, dz)) for sg in (1, -1)]

    def ear_paint(P, dz):
        r = np.hypot(P[:, 1] + .026, P[:, 2] - .866 - dz)
        t = mix(np.repeat(rgb('#8f7a6f')[None], len(P), 0), '#b8a190', (line(np.abs(r - .032), .0045, .002) * .8)[:, None])
        t = mix(t, '#5d4c48', smoothstep(.020, .0185, r)[:, None])
        return mix(t, INK, (line(np.abs(r - .0215), .0020, .0014) * .9)[:, None])

    def seams(ctx, col):
        P = np.asarray(ctx.pos, float)
        up = smoothstep(.915 + dz, .925 + dz, P[:, 2] + .35 * np.maximum(P[:, 1], 0))
        on = np.abs(np.asarray(helm.sdf(P), float)) < .010
        t = mix(np.asarray(col, float), INK, (line(np.abs(np.abs(P[:, 0]) - .040), .0020, .0014) * up * on)[:, None])
        return mix(t, C['spec'], (line(np.abs(np.abs(P[:, 0]) - .0355), .0011, .0012) * up * on * .5)[:, None])
    for sg in (1, -1):
        for y, z in ((-.140, .918), (-.085, .970), (.005, .975), (.075, .915)):
            riv.put('head', [helm], (sg * .058, y, z), (sg * .45, (y + .050) * 6, (z - .852) * 6), .0095)
    head = group(m, 'head', [helm, jaw, nose] + brow + ears, [], 'head', 505, [neck], INK, extra=(seams, riv.halo('head')), voxel=.0070, dense=1.7, seam_w=.0068)
    riv.build(m, 'head', 'head')
    glow_eyes(m, head, [helm], eye, '#4a3a36', z=.868 + dz, gap=.058, size=(.080, .055), glow=1.)
    horn(m, -.030)

    # ---- 门环 ----
    ring(m, (0, -.224, .520), .0560, .0140, 6)
    loop(m, 'clasp', (0, -.226, .466), .021, .0095)
    return m


class Shell(Solid):
    """外面鼓出来一层以后的表面（铆钉要钉在铁箍外面）"""
    def __init__(self, s, t):
        self.s, self.t, self.c, self.bbox = s, t, s.c, s.bbox

    def sdf(self, P):
        return self.s.sdf(P) - self.t


def mirror_smooth(s):
    import copy
    q = copy.copy(s); f = V3(-1, 1, 1); D = np.diag(f)
    q.c = s.c * f; q.R = D @ s.R @ D
    a, b = s.bbox[0] * f, s.bbox[1] * f; q.bbox = (np.minimum(a, b), np.maximum(a, b))
    q.cracks = crack_lines(q, np.random.default_rng(9), len(s.cracks), min(.05, s.r.max() * .5)) if s.cracks else []
    return q
