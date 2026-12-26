# 害羞贝：背着粉色大圆壳（螺旋纹和深粉圆点）的浅蓝小蜗牛，两根圆头触角，猫嘴蓝腮红
from kit import *
from mons._swim44 import clips
from mons._mon47 import lift
from kit.motion import add_turn

BLUE, BLUE_L, BLUE_D, PALE, INK = '#94ddf0', '#c4eef6', '#7cc6de', '#dbf5fb', '#3d1c1e'
PINK, PINK_D, PINK_L, RIM, CHEEK = '#f596b4', '#cf5c87', '#ffbccf', '#5c1f38', '#8fd6ee'
SC = np.array((0., .254, .620))                      # 壳心
SR = (.212, .402, .402)                              # 半厚、半长、半高


# 原画的螺旋缝：转过的角度（0 = 朝后，顺着往上、往前、往下转）→ 离螺心多远
TURN = np.array([-20, 0, 90, 180, 270, 360, 450, 540, 610, 655.])
WIDE = np.array([.036, .044, .066, .068, .098, .140, .182, .206, .262, .330])
SWIRL = (SC[1] + .108, SC[2] - .062)                 # 螺心：偏后偏下


def shell_paint(ctx, col):
    """两个侧面各一条螺旋缝，外圈深一圈；两面照原画的方向转，背脊上颜色接得上"""
    x, y, z = ctx.pos.T
    u, v = y - SWIRL[0], z - SWIRL[1]
    r = np.hypot(u, v)
    th = np.degrees(np.arctan2(v, u)) % 360
    side = smoothstep(.030, .070, np.abs(x - SC[0]))
    line, into, out = np.zeros_like(r), np.zeros_like(r), np.zeros_like(r)
    for n in (-1, 0, 1):
        f = th + 360 * n
        ok = (f > TURN[0]) & (f < TURN[-1])
        d = r - np.interp(f, TURN, WIDE)                 # 正的在缝外面
        d = np.where(ok, d, 9.)
        end = smoothstep(TURN[0], TURN[0] + 12, f)
        w = .0045 + .0060 * end
        line = np.maximum(line, aa_mask(np.abs(d) * .95 - w, .003) * ok)
        into = np.maximum(into, smoothstep(-.050, -.006, d) * (d < 0) * smoothstep(60, -60, (f % 360) - 230) * ok)
        out = np.maximum(out, smoothstep(.034, .010, d) * (d > 0) * ok * end)
    # 缝往里那一侧下面压深一点、往外那一侧亮一条，有卷起来的厚度
    s = (into * side * .75)[:, None]
    col = col * (1 - s) + rgb('#dd6c97') * s
    h = (out * side * smoothstep(-.02, .06, v) * .55)[:, None]
    col = col * (1 - h) + rgb(PINK_L) * h
    t = (line * side)[:, None]
    return col * (1 - t) + rgb(RIM) * t


def build():
    m = Mon('shyshell', gait='crawl', energy=.62, heaviness=1.1, ear_soft=1.35, habit='look', faint_dir='side')
    m.bone('body', None, (0, .02, .06), (0, -.18, .16))
    m.bone('spine2', 'body', (0, -.22, .14), (0, -.30, .42))
    m.bone('head', 'spine2', (0, -.30, .42), (0, -.33, .76))
    m.bone('tail1', 'body', (0, .16, .08), (0, .35, .07))
    m.bone('tail2', 'tail1', (0, .35, .07), (0, .52, .06))
    m.bone('prop.shell', 'body', (0, .14, .22), (0, .175, .62))
    m.bone('ear.L', 'head', (.086, -.374, .738), (.144, -.406, .894), both=True)

    c = Clay(k=.06)
    c.tube([(0, .545, .044), (0, .455, .056), (0, .28, .086), (0, .08, .112), (0, -.14, .112), (0, -.325, .105)],         # up 朝旁边：r 是半宽、ry 是半高
           r=[.058, .104, .156, .194, .206, .184], ry=[.040, .066, .112, .142, .138, .130], up=(1, 0, 0), bone='body', name='foot')
    c.ell((0, -.092, .216), (.168, .182, .119), bone='body', k=.055, name='saddle')                    # 脖子后面垫起来，贴住壳口，不留空当
    c.bean([(0, .10, 0, 0, 0), (0, -.268, .10, .208, .178), (0, -.324, .27, .198, .184), (0, -.338, .43, .194, .174),
            (0, -.33, .54, .150, .130), (0, -.33, .60, 0, 0)], bones=['spine2', 'head'], name='neck')
    c.ell((0, -.350, .598), (.250, .220, .214), bone='head', k=.05, name='head')
    c.ell((0, -.410, .538), (.222, .166, .122), bone='head', k=.04, name='muzzle')
    sole = Clay(k=.01)                                    # 脚底切平：整片腹足贴着地，正面看底边是平的不是尖的
    sole.box((0, 0, -.20), (.60, .90, .20), round=.002, name='sole')
    c.sub(sole, k=.030)
    face_ids = [c.prim_id(n) for n in ('head', 'muzzle', 'neck', 'foot', 'saddle')]
    FRONT = [(0, .020), (.105, .030), (.158, .10), (.154, .25), (.140, .37), (.150, .46), (.214, .53), (.206, .665), (.165, .742),
             (.085, .752), (.035, .722), (0, .690)]

    def foot_shade(ctx, col):                             # 正面底下一弯灰蓝影子，往两边慢慢淡进深蓝
        x, y, z = ctx.pos.T
        t = (smoothstep(.078, .066, z + .25 * x * x) * smoothstep(-.27, -.36, y))[:, None]
        return col * (1 - t) + rgb('#b6d2ec') * t
    def shade(ctx, col):                                  # 壳口下面身子上的一条影子
        x, y, z = ctx.pos.T
        d = np.hypot(y - SC[1] - .02, z - SC[2] - .02) - .425
        t = (smoothstep(.045, .020, d) * smoothstep(-.22, -.12, y) * .8)[:, None]
        return col * (1 - t) + rgb('#79c3de') * t
    skin = Skin(BLUE,
                shade,
                patch(BLUE_D, shape='ell', c=(0, .15, -.02), r=(.6, .9, .095), depth=.02),
                patch(PALE, shape='front', c=(0, -.3, 0), poly=smooth_poly(FRONT, sym=True), depth=.02, back_cut=.08, prim=face_ids),
                foot_shade,
                patch('#b9d3ee', shape='front', c=(0, -.3, 0), depth=.02, back_cut=.30, prim=face_ids,
                      poly=smooth_poly([(0, .405), (.07, .418), (.125, .452, 1), (.07, .444), (0, .440)], sym=True)),
                # 腮红画在皮上（贴片在脸边上会翘出来，从背后看得见）
                *[patch(CHEEK, shape='ell', c=(sg * .146, -.45, .524), r=(.037, .14, .0225), depth=.02, prim=face_ids) for sg in (1, -1)])
    body = m.add(c.build('body', skin, tris=1850, face=False))
    # 尾巴那一段的权重按前后分，蠕动和摆尾才顺
    V = np.asarray(body.v, float)
    y = V[:, 1]
    w = dict(body.w) if body.w else {body.bone: np.ones(len(V), np.float32)}
    low = smoothstep(.40, .24, V[:, 2])
    t1 = smoothstep(.10, .28, y) * low
    t2 = smoothstep(.30, .43, y) * low
    for k in list(w):
        w[k] = (w[k] * (1 - t1)).astype(np.float32)
    w['tail1'] = (t1 - t2).astype(np.float32)
    w['tail2'] = t2.astype(np.float32)
    body.w = {k: v for k, v in w.items() if v.max() > .002}

    # 大圆壳：扁扁的圆鼓，两面中间再鼓一小层
    s = Clay(k=.03)
    s.ell(tuple(SC), SR, bone='prop.shell', name='disc')
    s.ell((0, SC[1] + .045, SC[2] - .025), (.240, .206, .206), bone='prop.shell', k=.02, crease=.35, name='whorl')
    s.tube([(.066, -.122, .522), (.126, -.140, .408), (.146, -.050, .300), (.132, .090, .240), (.100, .215, .236), (.058, .295, .252)],
           r=[.030, .050, .056, .050, .036, .020], bone='prop.shell', both=True, k=.036, name='lip.L')
    lip = [s.prim_id('lip.L'), s.prim_id('lip.R')]
    # 圆点：照原画量的（从侧面看：往后、往上、长短半径、斜几度），两面一样
    DOTS = [(0.105, 0.3, 0.052, 0.037, -25), (-0.028, 0.309, 0.023, 0.017, 0), (-0.174, 0.279, 0.069, 0.044, 20), (-0.005, 0.201, 0.048, 0.034, 0), (0.182, 0.184, 0.025, 0.018, -30), (-0.135, 0.182, 0.019, 0.016, 20), (0.298, 0.14, 0.045, 0.032, -55), (-0.224, 0.128, 0.038, 0.03, 60), (-0.303, 0.203, 0.021, 0.016, 50), (-0.161, 0.002, 0.025, 0.019, 75), (0.136, 0.053, 0.018, 0.015, -20), (0.037, 0.014, 0.027, 0.022, 30), (0.212, -0.029, 0.019, 0.014, -60), (0.327, -0.1, 0.025, 0.018, 80), (0.001, -0.114, 0.019, 0.016, -50), (0.316, -0.216, 0.044, 0.03, 60), (0.037, -0.221, 0.028, 0.024, -40), (0.177, -0.296, 0.049, 0.035, 0)]

    def dots(ctx, col):
        x, y, z = ctx.pos.T
        t = np.zeros_like(x)
        for u0, v0, a, b, deg in DOTS:
            u, v = y - SC[1] - u0, z - SC[2] - v0
            x0 = SR[0] * math.sqrt(max(.03, 1 - (u0 ** 2 + v0 ** 2) / SR[1] ** 2))      # 壳面在这里有多鼓：点不会一路糊到背脊上去
            w = (np.abs(x) - x0) / (a * 1.5)
            c_, s_ = math.cos(math.radians(deg)), math.sin(math.radians(deg))
            p, q = u * c_ + v * s_, -u * s_ + v * c_
            t = np.maximum(t, aa_mask(np.sqrt((p / a) ** 2 + (q / b) ** 2 + w ** 2) - 1, .06))
        t = (t * ~np.isin(ctx.prim, lip) * .85)[:, None]
        return col * (1 - t) + rgb(PINK_D) * t

    edge = seams(s, ['disc', 'lip.L', 'lip.R'], col=RIM, w=.0060, soft=.0022, gap=.06)

    def lip_line(ctx, col):                               # 壳口上沿一条缝；朝里那一面看不见，不画
        t = smoothstep(-.10, .15, np.sign(ctx.pos[:, 0]) * ctx.nrm[:, 0])[:, None]
        return col * (1 - t) + edge(ctx, col) * t

    def touch(ctx, col):                                  # 壳贴着身子那一圈描一道深线（原画壳口下面那条）
        d = np.full(len(ctx.pos), 9.)
        near = ctx.pos[:, 2] < .42
        d[near] = c.eval(ctx.pos[near])
        t = (aa_mask(np.abs(d - .005) - .0085, .003) * smoothstep(.41, .33, ctx.pos[:, 2]) * smoothstep(.15, -.15, ctx.nrm[:, 2]))
        out = smoothstep(-.10, .15, np.sign(ctx.pos[:, 0]) * ctx.nrm[:, 0])
        t = (t * np.where(np.isin(ctx.prim, lip), out, 1.))[:, None]
        return col * (1 - t) + rgb(RIM) * t
    pts = []
    for a, x_, size in [(66, .0, .036), (104, .012, .030), (24, -.008, .040), (-16, .010, .034), (140, -.006, .026)]:      # 背脊上的几个
        a = math.radians(a)
        k = math.sqrt(max(.05, 1 - (x_ / SR[0]) ** 2))
        pts.append((x_, SC[1] + SR[1] * k * math.cos(a), SC[2] + SR[2] * k * math.sin(a), size))

    def under(ctx, col):                                  # 壳底下一弯深粉，跟着圆边走
        x, y, z = ctx.pos.T
        d = np.hypot(y - SC[1] - .035, z - SC[2] - .115)
        t = aa_mask(.424 - d, .004)[:, None] * .75
        return col * (1 - t) + rgb(PINK_D) * t

    def lip_paint(ctx, col):                              # 壳口：朝上的一半亮，朝下的一半深
        t = (smoothstep(.05, -.25, ctx.nrm[:, 2]) * np.isin(ctx.prim, lip))[:, None]
        h = (smoothstep(.45, .75, ctx.nrm[:, 2]) * smoothstep(.10, -.04, ctx.pos[:, 1]) * np.isin(ctx.prim, lip))[:, None]
        col = col * (1 - t) + rgb('#d3638d') * t
        return col * (1 - h * .9) + rgb(PINK_L) * h * .9
    sk = Skin(PINK,
              gradient(PINK_L, lo=.78, hi=1.02),
              under,
              spots(PINK_D, pts=pts, both=False),
              dots,
              shell_paint,
              prim_color(lip, '#ee7ea3'),
              lip_paint,
              lip_line,
              touch)
    shell = m.add(s.build('shell', sk, tris=1652, face=False, sym=False))
    shell.bone, shell.w = 'prop.shell', None
    pl = Clay(k=.01)                                      # 壳口里面单独塞一小块，从后面看不穿
    pl.ell((0, .000, .405), (.122, .130, .125), bone='prop.shell', name='plug')
    plug = m.add(pl.build('plug', Skin(PINK_D), tris=72, voxel=.02, face=False, sym=False))
    plug.bone, plug.w = 'prop.shell', None

    # 触角：细柄圆头
    m.add(limb(body, [(.084, -.374, .744), (.112, -.386, .810), (.138, -.402, .870)], r=[.031, .023, .024], bone='ear.L',
               skin=Skin(BLUE), tris=130, voxel=.007, name='stalk'), both=True)
    b = Clay(k=.01)
    b.ell((.144, -.406, .897), (.046, .044, .046), bone='ear.L', name='ball')
    ball = b.build('ball.L', Skin(BLUE, spots('#e2f8fc', pts=[(.131, -.448, .915, .015)], both=False)), tris=110, voxel=.006, face=False, sym=False)
    ball.bone, ball.w = 'ear.L', None
    other = ball.mirrored()
    other.skin = Skin(BLUE, spots('#e2f8fc', pts=[(-.157, -.448, .915, .015)], both=False))
    m.add(ball); m.add(other)

    face(m, body, style='bead', at=(0, -.57, .610), size=(.064, .090), gap=.090, iris='#54282a', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=PALE)
    m.add(face_draw(body, (0, -.59, .540), [
        ('line', [(-.044, .010), (-.037, -.008), (-.018, -.011), (-.001, .005)], .0090, INK, .2),
        ('line', [(.044, .010), (.037, -.008), (.018, -.011), (.001, .005)], .0090, INK, .2)]))

    # ---------- 动作：贴地蠕动（拉长、缩短），壳坐不稳，晚半拍左右晃 ----------
    X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)

    def move(p, u, amp, n=1):
        t = 2 * math.pi * u * n
        s = math.sin(t)
        p('body', loc=(0, -.030 * amp * s, 0), scale=(1 - .05 * amp * s, 1 + .10 * amp * s, 1 - .05 * amp * s))
        p('tail1', (Z, 6 * amp * math.sin(t - 1.1)), loc=(0, .030 * amp * math.sin(t - 1.6), 0))
        p('tail2', (Z, 9 * amp * math.sin(t - 2.0)))
        p('spine2', (X, 7 * amp * math.sin(t + 1.2)))
        p('head', (X, -5 * amp * math.sin(t + 1.0)))
        p('prop.shell', (Y, 9 * amp * math.sin(t - 1.0)), (X, -7 * amp * math.sin(t - 1.9)))
        for k, sg in (('L', 1), ('R', -1)):
            p('ear.' + k, (X, -12 * amp * math.sin(t - 1.4)), (Y, sg * 6 * amp * math.cos(t - .6)))

    def walk(cw):
        if cw.name not in ('walk', 'run'):
            return
        run = cw.name == 'run'
        cw._data = {b: d for b, d in cw._data.items() if b.startswith(('lid.', 'prop.hit', 'prop.faint'))}
        from mons._swim44 import P, _key_at
        keys = sorted({1 + int(round(cw.span * i / 8)) for i in range(9)})
        for f in range(1, cw.span + 2):
            u = (f - 1) / cw.span
            move(P(cw, f), u, 1.35 if run else 1.0)
        keep = {b: d for b, d in cw._data.items() if b.startswith(('lid.', 'prop.hit', 'prop.faint'))}
        for b in keep:
            del cw._data[b]
        _key_at(cw, keys)
        cw._data.update(keep)

    def swim(p, u):
        t = 2 * math.pi * u
        p('body', (X, 7 + 3 * math.sin(t)), (Y, 4 * math.sin(t)))
        p('spine2', (X, 8 + 3 * math.sin(t - .8)))
        p('head', (X, -13 - 4 * math.sin(t - .8)))
        p('tail1', (Z, 20 * math.sin(t)), (X, 7 * math.sin(t - .4)))
        p('tail2', (Z, 30 * math.sin(t - 1.2)))
        p('prop.shell', (Y, 9 * math.sin(t - 1.0)), (X, -1 + 3 * math.sin(2 * t)))
        for k, sg in (('L', 1), ('R', -1)):
            p('ear.' + k, (X, -26 + 8 * math.sin(t - 1.5)), (Y, sg * 9 * math.sin(t - .5)))

    def hit(cw):
        # 挨打：脖子往后一缩、眯眼，壳晃两下；尾巴留在地上（通用的挨打是整只后仰，长尾巴会扎进地里）
        from mons._swim44 import P
        keep = ('lid.', 'prop.hit', 'prop.faint')
        cw._data = {b: d for b, d in cw._data.items() if b.startswith(keep)}
        for f in range(1, cw.span + 2):
            u = (f - 1) / cw.span
            e = math.sin(math.pi * min(1., u * 1.6) * .5) if u < .3 else max(0., 1 - (u - .3) / .7) * math.sin(math.pi * .24)
            e = min(1., e / .69)
            w = math.sin(u * 4 * math.pi) * (1 - u)
            p = P(cw, f)
            p('body', loc=(0, .050 * e, 0), scale=(1 + .08 * e, 1 - .09 * e, 1 - .04 * e))
            p('spine2', (X, -13 * e))
            p('head', (X, 9 * e), (Y, 6 * w))
            p('prop.shell', (Y, 13 * w), (X, -12 * e))
            p('tail1', (Z, 8 * w))
            p('tail2', (Z, 12 * w))
            for k, sg in (('L', 1), ('R', -1)):
                p('ear.' + k, (X, -30 * e), (Y, sg * 14 * e))

    def cast(cw):
        from mons._swim44 import P
        cw._data = {b: d for b, d in cw._data.items() if b.startswith(('lid.', 'prop.hit', 'prop.faint'))}
        for f in range(1, cw.span + 2):
            u = (f - 1) / cw.span
            a = math.sin(math.pi * min(1., u / .5)); b = math.sin(math.pi * max(0., min(1., (u - .5) / .5)))
            p = P(cw, f)
            p('body', loc=(0, .030 * a - .050 * b, 0), scale=(1 + .06 * a - .03 * b, 1 - .06 * a + .07 * b, 1 - .06 * a))
            p('spine2', (X, -3 * a + 16 * b))
            p('head', (X, -4 * a + 5 * b))
            p('prop.shell', (X, -7 * a - 4 * b))
            for k, sg in (('L', 1), ('R', -1)):
                p('ear.' + k, (X, -8 * a + 16 * b), (Y, sg * 8 * a))

    def idle(cw):
        """待机：身子朝前，头扭向自己右边（原画的样子），过一会儿转回正面、再往左边瞟一眼"""
        for f in range(1, cw.span + 2):
            u = (f - 1) / cw.span
            q = smoothstep(.14, .36, u) - smoothstep(.72, .96, u)                  # 0 = 原画的样子，1 = 朝正面
            a = -46 + 46 * q + 8 * math.sin(math.pi * float(np.clip((u - .36) / .36, 0, 1))) ** 2
            add_turn(cw, 'spine2', f, Z, a * .40)
            add_turn(cw, 'head', f, Z, a * .60)

    def fix(cw):
        if cw.name == 'idle':
            idle(cw)
        if cw.name in ('walk', 'run'):
            walk(cw)
        if cw.name == 'hit':
            hit(cw)
        if cw.name == 'cast':
            cast(cw)
        if cw.name == 'happy':                                # 头往后仰的时候壳也跟着往后倒，不插在一起
            for f in range(1, cw.span + 2):
                add_turn(cw, 'prop.shell', f, X, -11 * math.sin(math.pi * (f - 1) / cw.span))
        if cw.name in ('idle', 'walk', 'run', 'attack', 'hit', 'cast', 'happy'):
            lift(cw)

    return clips(m, {'swim': (42, True, 8, swim, lambda u: .09 + .022 * math.sin(2 * math.pi * u))}, fix=fix)
