# 尺子蛇：前胸下接两层盘圈（下圈大、上圈小，中间露一个暗橙的窝），左边一圈绕到身后，
# 尾梢从左后方甩到最前面摊直成一把尺子：上沿一长一短的刻度，靠近梢头两片小圆鳞
from kit import *

TAN, SHADE, CREAM, BROWN, INK = '#ffba7b', '#e39a62', '#fff2cb', '#754a3b', '#562b1b'
# 脖子从头底下往下走：下巴底下收细，往下才慢慢变粗；末尾接进盘圈
NECK = [(.006, -.090, .70, .115), (.020, -.078, .60, .111), (.010, -.090, .50, .114), (-.026, -.135, .385, .122),
        (-.036, -.180, .265, .127), (.012, -.200, .172, .127), (.110, -.195, .150, .127)]
COIL = [(.085, -.200, .150, .126), (.235, -.172, .146, .132), (.380, -.070, .142, .138), (.436, .090, .142, .138),
        (.350, .262, .139, .133), (.140, .352, .136, .127), (-.080, .340, .135, .122), (-.242, .225, .142, .122),
        (-.292, .070, .158, .123), (-.260, -.045, .188, .120), (-.168, -.075, .232, .108), (-.040, -.022, .275, .092),
        (.090, .000, .300, .082), (.215, .010, .312, .078), (.322, .083, .326, .077), (.340, .200, .346, .077),
        (.245, .295, .360, .077), (.085, .328, .356, .080), (-.075, .318, .332, .083), (-.215, .312, .268, .085),
        (-.340, .290, .190, .084), (-.455, .238, .126, .081), (-.525, .140, .085, .075), (-.543, .000, .071, .070),
        (-.533, -.185, .066, .065), (-.490, -.375, .062, .061), (-.398, -.520, .058, .057), (-.245, -.602, .054, .053),
        (-.060, -.626, .052, .051), (.250, -.628, .051, .050), (.545, -.628, .049, .048)]
# 脸上的浅色：两只眼睛中间拱起来一点，眼睛底下凹下去，外边再翘一下
FACE = [(0, .55), (.10, .56), (.165, .605), (.180, .670), (.168, .728), (.128, .752), (.078, .735), (.040, .748), (0, .766)]


class Tube(Path):
    """粗细不一的盘圈挨在一起时，按「离哪一段的皮最近」认段，不按离中线多近（不然粗圈的顶会被认成细圈的底）"""
    def near(self, P):
        P = np.asarray(P, F32)
        key = (P.shape, hash(np.ascontiguousarray(P).tobytes()))
        if self._key == key:
            return self._val
        A, E = self.C[:-1].astype(F32), (self.C[1:] - self.C[:-1]).astype(F32)
        E2 = np.maximum((E * E).sum(1), 1e-12)
        # 先定是哪一圈，再在这一圈附近找离中线最近的点（花纹才顺，不会一节节错开）
        best, b0 = np.full(len(P), F32(1e9)), np.zeros(len(P), np.int32)
        for i in range(len(A)):
            d = np.sqrt(((P - self.C[i].astype(F32)) ** 2).sum(1)) - self.R[i]
            c = d < best
            best = np.where(c, d, best); b0 = np.where(c, i, b0)
        best, bi, bt = np.full(len(P), F32(1e9)), np.zeros(len(P), np.int32), np.zeros(len(P), F32)
        for o in range(-9, 10):
            i = np.clip(b0 + o, 0, len(A) - 1)
            w = P - A[i]
            t = np.clip((w * E[i]).sum(1) / E2[i], 0, 1)
            d = ((w - t[:, None] * E[i]) ** 2).sum(1)
            c = d < best
            best = np.where(c, d, best); bi = np.where(c, i, bi); bt = np.where(c, t, bt)
        f = (self.f[bi] * (1 - bt) + self.f[bi + 1] * bt).astype(F32)
        cen = (A[bi] + bt[:, None] * E[bi]).astype(F32)
        T = unit(self.T[bi] * (1 - bt[:, None]) + self.T[bi + 1] * bt[:, None]).astype(F32)
        self._key, self._val = key, (f, cen, T, np.linalg.norm(P - cen, axis=1).astype(F32))
        return self._val


def frame(path, ctx):
    """像素在管子上的位置：弧长（米）、绕着管子的角度（0 = 正上面，负 = 圈外那一侧）、管子多粗"""
    f, cen, T, dist = path.near(ctx.pos)
    r = ctx.pos - cen
    r = unit(r - T * (r * T).sum(1, keepdims=True))
    up = unit(np.array([0., 0., 1.]) - T * T[:, 2:3])
    out = np.cross(up, T)
    return f * path.L, np.arctan2((r * out).sum(1), (r * up).sum(1)), path.rad(f), f


def brush(path, items, prim, soft=.0042):
    """一笔一笔的花纹：items = [(弧长, 起角, 止角, 头上粗, 梢上粗, 弯多少)]；头上圆圆的，越往下越细"""
    def layer(ctx, cur):
        s, a, rad, _ = frame(path, ctx)
        best = np.full(len(s), 1e3)
        for s0, a0, a1, w0, w1, bend in items:
            near = np.abs(s - s0) < .13
            if not np.any(near):
                continue
            lo, hi = np.radians(min(a0, a1)), np.radians(max(a0, a1))
            aa = a[near]
            c = np.clip(aa, lo, hi)
            t = (c - np.radians(a0)) / np.radians(a1 - a0)
            over = (aa - c) * rad[near]
            side = s[near] - s0 - bend * t * t
            best[near] = np.minimum(best[near], np.hypot(side, over) - (w0 + (w1 - w0) * t ** 1.4) / 2)
        m = smoothstep(soft, -soft, best) * np.isin(ctx.prim, np.atleast_1d(prim))
        return mix(cur, BROWN, m[:, None]).astype(F32)
    return layer


def creases(p, q, prims):
    """两圈挨在一起的地方画一道深线、旁边压一层暗橙（按到两段管子的距离差来找，不靠模型的棱）"""
    C = np.concatenate([p.C[::-1], q.C]); R = np.concatenate([p.R[::-1], q.R])
    S = np.concatenate([(p.s - p.L)[::-1], q.s])

    def layer(ctx, cur):
        P = np.asarray(ctx.pos, float)
        gap = np.full(len(P), 1.)
        for i in range(0, len(P), 20000):
            d = np.linalg.norm(P[i:i + 20000, None] - C[None], axis=2) - R[None]
            j = d.argmin(1)
            d1 = d[np.arange(len(d)), j]
            d2 = np.where(np.abs(S[None] - S[j][:, None]) < .42, 9., d).min(1)
            gap[i:i + 20000] = d2 - d1
        on = np.isin(ctx.prim, prims)
        cur = mix(cur, SHADE, (smoothstep(.058, .030, gap) * .80 * on)[:, None])
        return mix(cur, INK, (smoothstep(.0175, .0090, gap) * on)[:, None]).astype(F32)
    return layer


def under(path, prim):
    """盘圈的下半边压一层暗橙，圈子里朝中间的那一面更暗"""
    def layer(ctx, cur):
        s, a, rad, f = frame(path, ctx)
        on = np.isin(ctx.prim, np.atleast_1d(prim))
        deg_ = np.degrees(np.abs(a))
        low = smoothstep(104, 110, deg_) * smoothstep(.06, .24, s)                 # 刚从前胸接出来那一段慢慢才暗下去
        cur = mix(cur, SHADE, (low * on)[:, None])
        inner = smoothstep(24, 34, np.degrees(a)) * smoothstep(.36, .30, np.hypot(ctx.pos[:, 0] - .09, ctx.pos[:, 1] - .15))
        return mix(cur, '#d98d58', (inner * on)[:, None]).astype(F32)
    return layer


def snake_eye(side=1, size=128, aa=4, **kw):
    """深褐的大圆眼，只在外下角露一弯眼白，一点高光"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa)
    s = 1. if side >= 0 else -1.
    r = .90
    eye = cv.sd_ellipse(0, 0, r * .92, r)
    cv.fill(eye, '#ffffff')
    cv.push_clip(eye)
    cv.fill(cv.sd_ellipse(0, .55, r * .92, r * .62), '#d9c9cf', alpha=.9, soft=.06)                 # 眼皮在眼白上压的影子
    iris = cv.sd_ellipse(-s * .22, .02, r * .64, r * .90)
    cv.fill(iris, '#5f3527')
    cv.fill(cv.sd_ellipse(-s * .22, .16, r * .52, r * .66), '#4a271c')
    cv.fill(cv.sd_ellipse(-s * .22 - .02, .32, .21, .21), '#ffffff')
    cv.pop_clip()
    # 上眼皮一道收尖的褐线，从内眼角绕到外眼角
    pts = [(s * .86 * math.cos(t) * .96, .90 * math.sin(t)) for t in np.linspace(math.radians(-8), math.radians(172), 14)]
    cv.stroke_curve(pts, INK, w0=.05, w1=.05, taper=.4, samples=20)
    return cv.render()


def build():
    m = Mon('rulersnake', gait='slither', energy=.85, tail_wag=.12)
    p, q = Path(NECK, n=48), Tube(COIL, n=200)
    m.bone('body', None, (-.03, -.19, .15), (-.030, -.135, .385))
    m.bone('spine2', 'body', (-.030, -.135, .385), (.004, -.090, .50))
    m.bone('neck', 'spine2', (.004, -.090, .50), (.012, -.078, .60))
    m.bone('head', 'neck', (.012, -.078, .60), (0, -.10, .88))
    tails, ts = q.pegs(m, 'tail', .054, 1., 4, h=.066)
    c = Clay(k=.012)
    p.tube(c, bones=p.split([(0, 'head'), (.16, 'neck'), (.34, 'spine2'), (.57, 'body')]),
           n=15, samples=16, name='neck', k=.012)
    q.tube(c, bones=q.split([(0, 'body')] + list(zip(ts, tails)), 100), n=70, samples=62, k=.011, name='coil')
    # 圈子中间垫一块，看进去是暗的窝，不是洞
    c.ell((.085, .150, .165), (.185, .150, .105), bone='body', k=.012, name='pit')
    c.ell((0, -.108, .730), (.171, .156, .151), bone='head', k=.030, name='skull')
    c.ell((0, -.182, .668), (.166, .124, .078), bone='head', k=.032, name='snout')
    # 尾巴靠近末端有两枚翘起的小圆鳞，一左一右分开
    KNOT = [(.256, -.640, .106, -14, .031, .038), (.334, -.620, .104, 16, .026, .032)]
    for j, (x, y, z, a, rx, rz) in enumerate(KNOT):
        c.ell((x, y, z), (rx, .022, rz), rot=(0, a, 0), bone=tails[-1], k=.003, name=f'scale{j}')
    nd = [(0, (-.50, -.87, 0)), (.42, (-.50, -.87, -.2)), (.76, (-.25, -.6, -1)), (1, (0, 0, -1))]
    down = [(0, (0, 0, -1)), (1, (0, 0, -1))]
    neck, coil = c.prim_id('neck'), c.prim_id('coil')
    scales = [c.prim_id('scale0'), c.prim_id('scale1')]
    # 花纹全部按弧长落笔：盘圈上是一头粗一头细的弯笔道，左边甩尾那段是月牙，最前面摊直那段是刻度
    bend_at = float(q.near(np.array([COIL[21][:3]]))[0][0]) * q.L
    rule_at = float(q.near(np.array([COIL[27][:3]]))[0][0]) * q.L
    marks = []
    for s in np.arange(.13, bend_at, .098):
        r = float(q.rad(s / q.L))
        lo = r > .100                                                            # 下圈、左圈粗：上面被压住一截，笔道往下伸长
        marks.append((s, np.degrees((.020 if lo else .072) / r), -np.degrees((.150 if lo else .088) / r), .032, .017, .040))
    for i, s in enumerate(np.arange(bend_at + .02, rule_at - .03, .058)):
        big = i % 2 == 0
        marks.append((s, 26 if big else 12, -(66 if big else 50), .023 if big else .016, .010, .020))
    for i, s in enumerate(np.arange(rule_at, q.L - .055, .052)):
        long = i % 2 == 0
        a = 74 if long else 50
        marks.append((s, a, -a, *((.0175, .0175) if long else (.0115, .0115)), 0.))
    side = [(s, 128, 232, .012, .034, .012) for s in (.075, .165, .262, .352, .440)]     # 脖子右后侧五道
    skin = Skin(TAN, under(q, coil), prim_color(c.prim_id('pit'), '#cf8551'),
                tube_belly(CREAM, p, nd, width=[(0, 50), (.5, 50), (.8, 62), (1, 58)], prim=neck),
                tube_belly('#f3cd8c', q, down, width=[(0, 58), (.07, 44), (.20, 34), (.27, 0), (1, 0)], prim=coil, f1=.27),
                neck_marks(p, neck, side), brush(q, marks, coil),
                warm(),
                patch(CREAM, shape='front', c=(0, -.108, 0), poly=smooth_poly(FACE, sym=True),
                      prim=[c.prim_id('skull'), c.prim_id('snout')], depth=None),
                creases(p, q, [neck, coil]),
                prim_color(scales, TAN),
                *[patch('#d98f5c', c=(x + .002, y - .02, z + .004), r=(rx * .52, .03, rz * .56), rot=(0, a, 0), prim=scales[j], soft=.003)
                  for j, (x, y, z, a, rx, rz) in enumerate(KNOT)], shade=.6)
    body = m.add(c.build('body', skin, tris=4240, face=False, voxel=.0115))
    neck_weights(body, p, q)
    face(m, body, style='bead', at=(0, -.25, .762), size=(.068, .088), gap=.094,
         iris=BROWN, pupil=INK, rim=INK, skin_col=TAN, mouth=None, cheek=None)
    eyes_paint(m, painter=snake_eye)
    m.add(face_draw(body, (0, -.30, .672), [
        ('line', [(-.044, .006), (-.02, -.01), (.007, -.014), (.03, -.009), (.047, .006)], .008, INK),
        ('line', [(.044, .01), (.055, .005)], .007, INK),
        ('line', [(-.030, .040), (-.023, .033)], .0075, BROWN),
        ('line', [(.030, .040), (.023, .033)], .0075, BROWN)], offset=.0045))
    m.opt['tex_size'] = 512
    return coil_anim(m, pegs=tails, side=1, drop=(70., 14., 0.), weights=(.36, .4, .24), ripple=.012, twist=.10)


def warm():
    """浅肚皮贴地那一窄条压成暖黄，免得背光的时候发灰"""
    def layer(ctx, cur):
        cr = np.array(rgb(CREAM), float)
        near = np.exp(-(np.linalg.norm(np.asarray(cur, float) - cr, axis=1) / .10) ** 2)
        z = ctx.pos[:, 2]
        low = np.maximum(smoothstep(.16, .05, z), smoothstep(.640, .610, z) * smoothstep(.575, .600, z))          # 贴地那一条、下巴底下
        return mix(cur, '#efca85', (near * low * .95)[:, None]).astype(F32)
    return layer


def neck_marks(p, prim, items):
    """脖子右侧往背后绕的五道：靠前的那头尖，越往背后越粗"""
    def layer(ctx, cur):
        f, cen, T, _ = p.near(ctx.pos)
        r = ctx.pos - cen
        r = unit(r - T * (r * T).sum(1, keepdims=True))
        fw = np.array([0., -1., 0.]); fw = unit(fw - T * (T @ fw)[:, None])
        rt = np.cross(T, fw)                                                     # 往蛇自己的左边（画面右边）
        a = np.degrees(np.arctan2((r * rt).sum(1), (r * fw).sum(1))) % 360
        if (rt[:, 0] < 0).mean() > .5:
            a = (360 - a) % 360
        s, best = f * p.L, np.full(len(f), 1e3)
        for s0, *_ in items:
            t = np.clip((a - 38) / 62, 0, 1)                                     # 38 度起笔，100 度以后是整粗的，绕过背后收在 285 度
            t2 = np.clip((285 - a) / 60, 0, 1)
            w = .036 * np.minimum(t, t2) ** .42
            d = np.abs(s - s0 - .018 * (1 - t) ** 2) - w / 2
            best = np.minimum(best, np.where((a > 38) & (a < 285), d, 1e3))
        m = smoothstep(.0042, -.0042, best) * np.isin(ctx.prim, np.atleast_1d(prim))
        return mix(cur, BROWN, m[:, None]).astype(F32)
    return layer


def neck_weights(part, p, q):
    """脖子的骨头分界拉宽：头 → 脖子 → 胸 → 盘圈一路慢慢过渡，低头出招时前胸不起台阶；盘圈那边照旧"""
    f, _, _, dp = p.near(part.v)
    fq, _, _, dq = q.near(part.v)
    on = smoothstep(.12, -.06, dp / p.rad(f) - dq / q.rad(fq)) * smoothstep(1.35, 1.12, dp / p.rad(f))
    on = np.where(part.v[:, 2] > .62, 0., on)                                    # 头不动
    a, b, c_ = smoothstep(.04, .24, f), smoothstep(.20, .52, f), smoothstep(.42, .80, f)
    want = {'head': 1 - a, 'neck': a * (1 - b), 'spine2': a * b * (1 - c_), 'body': a * b * c_}
    tot = sum(want.values())
    for k in set(part.w) | set(want):
        old = np.asarray(part.w.get(k, np.zeros(len(part.v))), float)
        part.w[k] = (old * (1 - on) + on * (want[k] / tot if k in want else 0.)).astype(F32)
