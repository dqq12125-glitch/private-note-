# 草帽人。圆圆的麻布头、背带裤、连指手套；袖口、裤脚和帽子上是一根根细稻草。衣服上的线都按布面的弧长画，侧面也不糊。
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from kit.face import VectorCanvas
from mons._mon34 import thin_decals, unfold
from mons._ride43 import sink_rim, tidy, ride_skin
from mons.springdeer import feet

CLOTH, LINEN, INK, GOLD, PATCH = '#9cbe58', '#fff1be', '#4f2a1b', '#f7b937', '#8f9c4a'
HAT = np.array([0, -.015])                                                 # 帽子的轴
WRIST, HAND = np.array([.236, -.029, .298]), np.array([.283, -.050, .224])
ALONG = (HAND - WRIST) / np.linalg.norm(HAND - WRIST)                       # 手套朝哪边伸


def button(side, size):
    cv = VectorCanvas(size, size, aa=4)
    for r, col in [(.87, INK), (.74, '#be8250'), (.62, '#a56940')]:
        cv.fill(cv.sd_ellipse(0, 0, r, r), col)
    for x in [-.205, .205]:
        for z in [-.205, .205]:
            cv.fill(cv.sd_ellipse(x, z, .155, .155), INK)
            cv.fill(cv.sd_ellipse(x - .021, z + .059, .066, .044), '#815333')
    cv.stroke_curve([(-.64, .22), (-.47, .49), (-.18, .64)], '#e7b176', w0=.069, w1=.06, taper=.6)
    return cv.render()


def seg(px, pz, pts):
    """点到一条折线的距离（画线、画补丁边用）"""
    d2 = np.full(px.shape, 1e9)
    for (x0, z0), (x1, z1) in zip(pts[:-1], pts[1:]):
        ex, ez = x1 - x0, z1 - z0
        t = np.clip(((px - x0) * ex + (pz - z0) * ez) / (ex * ex + ez * ez + 1e-12), 0, 1)
        d2 = np.minimum(d2, (px - x0 - t * ex) ** 2 + (pz - z0 - t * ez) ** 2)
    return np.sqrt(d2)


def straw(m, name, a, d, bone, r=.0072, bend=(0, 0, 0), both=True, base='#f0b244'):
    """一根细稻草：根上深一点，往尖上变成浅黄，三棱的管子，中间稍微弯一下"""
    a, d = np.array(a, float), np.array(d, float)
    mesh = _tube_mesh([a, a + .55 * d + np.array(bend), a + d], [r * .9, r, r * .35], segs=3, samples=3, round_cap=0)
    m.add(strip_decal(_wrap_part(name, *mesh, Skin(base, tip('#ffda76', start=.12, soft=.45)), bone=bone, line=.45), bins=5), both=both)


def hat(m):
    def weave(ctx, col):
        x, y, z = ctx.pos.T
        a = np.arctan2(x, HAT[1] - y)
        h = z + .29 * (y - HAT[1]) + .105 * x
        def tint(color, k):
            nonlocal col
            col = mix(col, color, k[:, None])
        tint('#e09a2a', smoothstep(.722, .715, h))                          # 帽檐底下：朝下的面本来就暗，底色要亮一档才像原画
        tint('#e39c2c', aa_mask((np.abs(h - .816) - .024).astype(np.float32), .002))         # 帽箍
        tint('#6b3a1c', aa_mask((np.abs(np.abs(h - .816) - .0245) - .0028).astype(np.float32), .0016))
        for a0 in (-.62, .62, 2.52, -2.52):                                 # 帽顶四处缝线：一竖三横
            s = (a - a0 + np.pi) % (2 * np.pi) - np.pi; s = s * np.hypot(x, y - HAT[1]) - .10 * (h - .885)
            line = np.maximum(np.abs(s) - .0028, np.abs(h - .885) - .030)
            for k in (-1, 0, 1):
                line = np.minimum(line, np.maximum(np.abs(h - .885 - k * .015 - .12 * s) - .0025, np.abs(s) - .0135))
            tint('#6b3a1c', aa_mask(line.astype(np.float32), .0016))
        return col
    prof = [(.713, 0), (.707, .158), (.697, .258), (.7, .303), (.715, .311), (.733, .303), (.752, .278),
            (.779, .192), (.81, .182), (.86, .168), (.912, .138), (.946, .089), (.960, .052), (.966, 0)]
    p = lathe_part('hat', Skin(GOLD, weave), prof, segs=26, c=(0, HAT[1]), bone='head')
    drop = lambda x, y: (y - HAT[1]) * .29 + x * .105
    prof_h = p.v[:, 2].copy()
    p.v[:, 2] -= drop(p.v[:, 0], p.v[:, 1])
    # 帽檐底下的法线往外、往上拨一些：不然整片朝下，灯照不到，变成土灰色
    q = p.v[:, [0, 1]] - HAT; r = np.hypot(*q.T); low = (np.arange(len(r)) < 1 + 26 * 3)
    n = np.zeros_like(p.v)
    for face_ in p.f:
        t = p.v[list(face_)]; e = np.cross(t[2] - t[0], t[-1] - t[1])
        n[list(face_)] += e if len(face_) == 4 else np.cross(t[1] - t[0], t[2] - t[0])
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    n[low] += np.c_[q[low] / (r[low, None] + 1e-6) * .9, np.full(low.sum(), .62)]
    p.n = n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
    p.v[:, 0] += .034 * smoothstep(.75, .84, prof_h)
    m.add(p)
    # 一撮三根，长短不一，张开五十来度
    for s in (1, -1):
        for i, (x, y, z, up, ln, back) in enumerate([(.108, -.050, .926, 58, 1., .1), (.236, -.170, .744, 40, .95, -.15), (.262, .045, .700, -66, .86, .0)]):
            for j, (da, l) in enumerate([(-27, .060), (2, .092), (26, .070)]):
                t = np.radians(up + da + (6 if s > 0 else -5)); a = np.array([s * x, y, z - drop(s * x, y)]) + (.030 if i == 0 else 0, 0, 0)
                d = np.array([s * np.cos(t), back, np.sin(t)]) * l * ln
                a = a - d * .12 + np.array([0, (j - 1) * .004, 0])
                straw(m, f'tuft{i}_{j}.' + 'RL'[s > 0], a, d, 'head', .0090, bend=(-s * np.sin(t) * .006 * (j - 1), 0, np.cos(t) * .006 * (j - 1)), both=False)


def stitches(ctx, col):
    x, y, z = ctx.pos.T
    u = np.abs(x)
    def layer(color, d, mask=True, soft=.0016):
        nonlocal col
        col = mix(col, color, (aa_mask(np.asarray(d, np.float32), soft) * mask)[:, None])
    # 麻布头：前后左右四条缝，横着几针；下巴一圈收口的短褶
    az = np.arctan2(x, -y - .014)
    def thread(d, h, gate, step=.041, w=.0125, off=0.):
        layer('#704126', np.minimum(np.abs(d) - .0026, np.maximum(np.abs(d) - w, np.abs(((h - off) / step) % 1 - .5) * step - .0024)), gate)
    head = z > .49
    layer('#ffd58c', z - .560, head, soft=.07)      # 下巴往里收的那圈暖一点，不发灰
    thread(x, z, head & (y < 0) & (z > .716), step=.022, off=.7165)
    thread(x, z, head & (y < 0) & (z < .535), step=.041)
    thread(x, z, head & (y > 0), step=.050, w=.014)
    thread((np.abs(az) - 1.16 + .52 * smoothstep(.62, .49, z)) * np.hypot(x, y + .014), z, head & (y < .1), step=.046, off=.012)
    for a0, top in ((.33, .530), (1.02, .528), (1.75, .540)):
        layer('#8a5a36', np.maximum(np.abs((np.abs(az) - a0 - (z - .5) * 1.5)) * .13 - .0022, np.abs(z - .505) - (top - .505)), head & (y < .06))
    f = y < 0
    body = z < .492
    thread(x, z, body & f & (((z > .352) & (z < .392)) | ((z > .160) & (z < .262))), step=.046)
    # 背带：从领子下面到扣子，两边深色边，下端圆的；后背也有
    cx, end = np.where(f, .077, .066), np.where(f, .386, .424)
    st = np.hypot(np.maximum(np.abs(u - cx) - .0045, 0), np.minimum(z - end, 0)) - .0185
    layer(INK, st - .0036, body & (z < .49)); layer('#93b551', st, body & (z < .49))
    layer(INK, np.hypot(u - .077, z - .384) - .0135, f); layer('#fbe39a', np.hypot(u - .077, z - .384) - .0102, f)
    # 围兜：上沿一道，两侧顺着袖窿弯下去到胯边
    arc = np.arctan2(x / .125, -y / .110) * .118; ua = np.abs(arc)
    layer(INK, np.maximum(np.abs(z - .397) - .0024, u - .050), f & (np.abs(u) < .056))
    layer(INK, seg(ua, z, [(.104, .397), (.116, .372), (.128, .345), (.146, .322), (.172, .308), (.200, .303)]) - .0025, f)
    layer(INK, np.maximum(np.abs(z - .428) - .0024, u - .098), ~f & body)
    layer(INK, seg(ua, z, [(.272, .428), (.262, .392), (.244, .352), (.222, .322), (.200, .303)]) - .0025, ~f)
    layer(INK, np.maximum(np.abs(z - .417) - .0020, np.abs((x / .020) % 1 - .5) * .020 - .0062), ~f & (u < .090))
    # 口袋
    pocket = np.maximum(np.hypot(x, np.minimum(z - .318, 0)) - .061, z - .348)
    layer(INK, pocket, f); layer('#a5c65f', pocket + .0045, f)
    # 三块补丁：右胯、左裤腿、后腰。边线压着短针脚
    def patch_(s, h, w, t, rot, gate):
        c_, s_ = np.cos(rot), np.sin(rot); a, b = s * c_ + h * s_, h * c_ - s * s_
        d = np.maximum(np.abs(a) - w, np.abs(b) - t)
        layer(PATCH, d, gate); layer(INK, np.abs(d) - .0020, gate)
        tick = np.where(np.abs(a) - w > np.abs(b) - t, np.abs((b / .021) % 1 - .5) * .021, np.abs((a / .021) % 1 - .5) * .021)
        layer(INK, np.maximum(np.abs(d) - .0082, tick - .0017), gate)
    ring = np.arctan2(x / .152, -y / .118) * .136
    patch_(ring + .150, z - .218, .036, .040, .06, z > .155)
    leg = np.arctan2((u - .091) / .072, -y / .09) * .080
    patch_(leg - .080, z - .160, .032, .034, -.16, (x > 0) & (z < .205))
    patch_(np.arctan2(x / .152, y / .118) * .136 - .082, z - .292, .036, .034, .05, (y > 0) & (z > .2))
    layer(INK, np.maximum(np.abs(z - .120) - .0022, np.abs((leg / .026) % 1 - .5) * .026 - .0082), z < .135)
    return col


def arm(m, body, s):
    """一条袖子，袖口里伸出一只连指手套。s=1 是它的左手，-1 是右手；两边补丁不一样，所以各做各的。
    手套单独一块、只跟手掌那根骨头走：招手时手掌要翻过来，和袖子连成一张皮会拧成麻花"""
    S = np.array([s, 1, 1]); sd = 'L' if s > 0 else 'R'; hand = 'hand.' + sd
    inn = np.cross(ALONG, np.array([0, -1, 0])); inn = unit(inn * np.sign(-inn[0]))                         # 朝身体那一侧（大拇指在这边）
    at = lambda h, i, y=0: (HAND + ALONG * h + inn * i + np.array([0, y, 0])) * S
    c = Clay(k=.012)
    c.tube([at(-.105, 0), at(-.075, 0), at(-.016, -.002), at(.004, -.004)], r=[.034, .037, .050, .049], ry=[.034, .037, .046, .044], bone=hand, name='mitt')
    c.tube([at(-.040, .030, -.004), at(-.020, .058, -.008), at(-.002, .072, -.008)], r=[.0205, .0200, .0178], bone=hand, k=.005, crease=.5, name='thumb')
    def notch(ctx, col):
        q = ctx.pos * S - HAND; a, b = q @ ALONG, q @ inn
        return mix(col, INK, aa_mask((seg(b, a, [(.047, .016), (.039, -.004), (.029, -.022), (.017, -.030)]) - .0024).astype(np.float32), .0016)[:, None])
    p = c.build('mitt.' + sd, Skin(CLOTH, notch), tris=200, voxel=.006, face=False, sym=False); p.bone, p.w = hand, None; m.add(p)

    ax = unit(WRIST - np.array([.105, 0, .413])); out = unit(np.array([-ax[2], 0, ax[0]]) * np.sign(-ax[2]))      # 往手的方向 / 袖子上沿的方向
    side = np.cross(ax, out)
    def sleeve(ctx, col):
        p = ctx.pos * S - np.array([.105, 0, .413])
        u, d, f = p @ ax, p @ out, p @ side
        if side[1] > 0: f = -f                                                                             # f 朝前
        th = np.arctan2(d, f)                                                                              # 绕着袖子：0 正前，正的往上
        def layer(color, dist, mask=True):
            nonlocal col
            col = mix(col, color, (aa_mask(np.asarray(dist, np.float32), .0016) * mask)[:, None])
        layer(INK, np.maximum(np.abs(u - .146) - .0024, np.abs((th * .06 / .026) % 1 - .5) * .026 - .0085))
        layer(INK, np.minimum(np.abs(u - .038) - .0022, np.maximum(np.abs(u - .038) - .010, np.abs((th * .058 / .032) % 1 - .5) * .032 - .0020)), (th > -.7) & (th < 1.5))
        t0, u0, w, h, rot = (.62, .094, .026, .031, .35) if s > 0 else (-.62, .100, .025, .024, .16)
        a, b = u - u0, (th - t0) * .060
        a, b = a * np.cos(rot) + b * np.sin(rot), b * np.cos(rot) - a * np.sin(rot)
        q = np.maximum(np.abs(a) - w, np.abs(b) - h)
        layer(PATCH, q); layer(INK, np.abs(q) - .0021)
        tick = np.where(np.abs(a) - w > np.abs(b) - h, np.abs((b / .017) % 1 - .5) * .017, np.abs((a / .017) % 1 - .5) * .017)
        layer(INK, np.maximum(np.abs(q) - .0076, tick - .0018))
        return col
    m.add(limb(body, [np.array(q) * S for q in [(.105, 0, .413), (.176, -.011, .361), WRIST - ax * .034]], r=[.055, .061, .061], bone='arm.' + sd,
               skin=Skin(CLOTH, sleeve), name='arm.' + sd, tris=230, voxel=.0075))
    # 袖口一圈细稻草：从袖口边上长出来，往手的方向撇开
    rng = np.random.default_rng(3 if s > 0 else 8)
    for i in range(11):
        a = (i + .5) * 2 * np.pi / 11 + rng.uniform(-.14, .14); r = out * np.sin(a) + side * np.cos(a)
        root = WRIST - ax * .014 + r * .053; ln = (.046, .058, .042, .054, .049)[i % 5]
        straw(m, f'cuff{i}.' + sd, root * S, (ax * ln + r * .023 + np.cross(ax, r) * rng.uniform(-.011, .011)) * S, 'arm.' + sd, .0078, both=False)


def build():
    m = Mon('strawhat', gait='biped', habit='look', attack_style='swipe', energy=.9, arms_wide=True)
    m.bone('body', None, (0, 0, .183), (0, 0, .47))
    m.bone('head', 'body', (0, 0, .47), (0, -.014, .844))
    m.bone('arm.L', 'body', (.11, 0, .419), tuple(WRIST), both=True)
    m.bone('hand.L', 'arm.L', tuple(WRIST), tuple(HAND), both=True)
    m.bone('leg.L', None, (.091, 0, .205), (.093, 0, 0), both=True)
    c = Clay(k=.036)
    c.bean([(.157, 0, 0), (.216, .156, .118), (.303, .146, .122), (.409, .122, .108), (.452, .118, .093), (.497, 0, 0)], bone='body', name='suit')
    c.ell((0, -.014, .653), (.19, .165, .179), bone='head', name='head')
    for i, (z, rx, ry) in enumerate([(.17, .073, .096), (.126, .072, .088)]):
        c.ell((.091, 0, z), (rx, ry, .067 if i == 0 else .043), bone='leg.L', name=f'leg{i}.L', both=True, k=.022)
    c.ell((.111, -.028, .04), (.08, .098, .041), bone='leg.L', name='shoe.L', both=True, k=.016)
    c.tube([(.096, 0, .042), (.091, 0, .115)], r=[.049, .054], bone='leg.L', both=True, name='ankle.L', k=.009)
    skin = Skin(CLOTH, prim_color(c.prim_id('head'), LINEN), gradient('#729444', axis=(0, 0, -1), lo=-.15, hi=-.03, alpha=.4), stitches)
    body = m.add(c.build('body', skin, tris=1600, voxel=.008, face=False))
    body.dense = 1.35
    face(m, body, at=(0, -.165, .661), style='bead', size=(.079, .082), gap=.088, pupil=INK, iris=INK, rim=INK, mouth=None, cheek=None, skin_col=LINEN)
    eyes_paint(m, painter=button)
    seams = [('line', [(-.074, .023), (-.054, .004), (-.018, -.006), (.028, -.005), (.058, .006), (.074, .022)], .008, INK)]
    for s in [-1, 1]:
        seams += [('line', [(s * .079, .017), (s * .074, .025), (s * .066, .027)], .008, INK)]
    for x, z in [(-.042, 0), (-.005, -.007), (.035, -.002)]:
        seams += [('line', [(x + .003, z - .01), (x - .003, z + .011)], .0048, INK)]
    m.add(face_draw(body, (0, -.177, .576), seams, n=8))
    # 褶边蓬领沿颈口取权重
    collar = lathe_part('ruff', Skin('#f8e0ac'), [(.454, 0), (.436, .138), (.459, .150), (.494, .110), (.505, 0)], segs=42, sy=.94)
    # 七道软褶：往外鼓的那段往下垂，凹进去的那段往上收
    a = np.arctan2(collar.v[:, 0], -collar.v[:, 1]); r = np.hypot(collar.v[:, 0], collar.v[:, 1]); q = np.cos(7 * a) * smoothstep(.08, .14, r)
    collar.v[:, 2] -= .012 * q; collar.v[:, :2] *= (1 + .045 * q)[:, None]
    m.add(ride_skin(collar, body))
    for s in (1, -1):
        arm(m, body, s)
    # 裤脚下面垂一圈短稻草
    rng = np.random.default_rng(5)
    for j in range(9):
        a = (j + .5) * 2 * np.pi / 9 + rng.uniform(-.1, .1); r = np.array([np.sin(a), -np.cos(a), 0])
        ln = (.046, .038, .050)[j % 3]
        straw(m, f'hem{j}.L', np.array([.091, 0, .098]) + r * (.058, .072, 0), r * (.022, .034, 0) + np.array([rng.uniform(-.008, .008), 0, -ln * .86]), 'leg.L', .0078)
    hat(m)
    thin_decals(m, names=("lid", "face_"))
    sink_rim([p for p in m.parts if p.name.startswith(('eye.', 'mouth'))], .004)
    unfold(m)

    def wave(cw):
        for f in range(1, cw.span + 2):
            t = (f - 1) / cw.span
            if cw.name == 'idle':
                # 右手招手：上臂抬平，手掌再往上翻，来回摆
                a = np.sin(np.pi * t) ** 4; q = .16 * np.sin(8 * np.pi * t)
                cw.set(f, 'arm.R', rot=[((0, 1, 0), a * (.98 + q * .25))])
                cw.set(f, 'hand.R', rot=[(ALONG * (-1, 1, 1), 2.5 * a), ((0, 1, 0), a * (.80 + q))])
            if cw.name in ('happy', 'cast', 'attack'):
                a = np.sin(np.pi * t) ** 3
                if cw.name == 'attack':
                    cw.set(f, 'head', rot=[((1, 0, 0), -.24 * a)])
                for s, j in [(1, 'L'), (-1, 'R')]:
                    if cw.name == 'attack':
                        cw.set(f, 'arm.' + j, rot=[((1, 0, 0), (-1.41 if s > 0 else .46) * a), ((0, 0, 1), -.53 * a)])
                    else:
                        cw.set(f, 'arm.' + j, rot=[((0, 1, 0), -s * .94 * a), ((1, 0, 0), -.38 * a)])
                        cw.set(f, 'hand.' + j, rot=[(ALONG * (s, 1, 1), -s * 2.3 * a), ((0, 1, 0), -s * .55 * a)])
        tidy(cw)
        feet(cw)
        # 翻身半途帽檐先碰地，给两帧之间的圆弧留一点余量
        if cw.name == 'faint':
            for f in range(1, cw.span + 2):
                rec = cw._slot('root', f)
                rec['l'] = tuple(np.add(rec['l'], cw.info.local_vec('root', (0, 0, .0016 * np.sin(np.pi * (f - 1) / cw.span) ** 2))))
            cw._exact_bones.add('root')
    return clip_tweak(m, wave)
