# 潮翼：像大蝠鲼的海中巨兽，白底青绿波纹、青绿翅缘，两根卷卷的长须顶着小蓝珠，尾巴末端一把青绿尾鳍
# 站着的时候和原画一样抬着胸、两扇大翅膀正面摊开；大地图上能骑着游和飞：那时身子放平，背又宽又平，座位在背脊正中
from kit import *
from kit.parts import _wrap_part, _sweep_rings
from kit.paint import _sd_poly2d
from kit.motion import add_turn
from mons._mon33 import *
from mons._mon33 import _settle
from mons._re28 import turns

WHITE, GREY, SHADE = '#f3f5f6', '#e6eaef', '#c2ccd6'
TEAL, DEEP, MINT, INK = '#2c8f8a', '#1c6468', '#4bbab2', '#0f3a42'
BOLD = '#25857f'        # 头顶和背上的大条纹：比翅缘深一点

narrow = lambda pts: [(x if x < .2 else round(.2 + (x - .2) * .94, 4), y) for x, y in pts]      # 整扇翅膀往里收一点
X0, X1 = 0., 1.10       # 翅膀从身子里面 .08 的地方开始，断口埋在肉里
LE = narrow([(0, -.53), (.17, -.515), (.27, -.455), (.42, -.362), (.62, -.306), (.82, -.322), (.96, -.338), (1.07, -.345), (1.157, -.372)])
TE = narrow([(0, .455), (.08, .420), (.17, .340), (.33, .305), (.50, .295), (.68, .235), (.86, .115), (.99, -.060), (1.08, -.230), (1.157, -.372)])


def curve(pts, x):
    P_ = np.asarray(pts, float)
    C = catmull(P_, 120)
    return np.interp(x, np.maximum.accumulate(C[:, 0]), C[:, 1])


def zmid(x):
    """翅面中线的高度：越往外越往上翘"""
    x = np.asarray(x, float)
    u = np.clip((x - .2) / (X1 - .2), 0, 1)
    return .385 + .53 * u ** 1.9 + .085 * np.clip((x - .90) / (X1 - .90), 0, 1) ** 2      # 翼尖再往上一翘


def outline():
    xs = np.r_[np.linspace(0, .95, 34), np.linspace(.96, X1, 16)]
    return np.vstack([np.stack([xs, curve(LE, xs)], 1), np.stack([xs[::-1], curve(TE, xs[::-1])], 1)[1:]])


# (弯弯的一道, 半宽, 颜色)；只写 +x 半边，从 x < 0 起笔的在背脊上左右连成一道
HEAD_W = [([(-.03, -.628), (.0, -.638), (.022, -.622), (.034, -.600)], .0095, BOLD),        # 额头正中三道 V：尖朝鼻子，两臂往后上方翘（原画从正面就看得到）
          ([(-.03, -.576), (.0, -.590), (.034, -.560), (.057, -.515), (.062, -.455)], .0135, BOLD),
          ([(-.03, -.512), (.0, -.528), (.028, -.492), (.034, -.430)], .0135, BOLD),
          ([(-.03, -.440), (.0, -.454), (.022, -.422), (.022, -.365)], .0115, BOLD),
          ([(.084, -.592), (.118, -.545), (.132, -.475), (.118, -.385)], .021, BOLD),       # 眼睛上面往后扫的宽带
          ([(.150, -.475), (.160, -.410), (.142, -.350)], .014, BOLD),
          ([(-.03, -.370), (.0, -.384), (.034, -.352), (.054, -.300)], .0135, BOLD),
          ([(-.03, -.300), (.0, -.314), (.040, -.285), (.070, -.230)], .013, BOLD)]
WING_W = [([(.735, -.350), (.700, -.255), (.620, -.170)], .028, TEAL),                      # 从前缘往后、往身子里收的一道道弧
          ([(.600, -.350), (.562, -.235), (.470, -.140), (.350, -.082)], .028, TEAL),
          ([(.485, -.350), (.450, -.255), (.355, -.168)], .027, TEAL),
          ([(.390, -.350), (.350, -.232), (.282, -.138), (.205, -.062), (.142, -.012)], .024, TEAL),       # 这几道从翅根一直画到胸口两边（原画肩膀上的斑马纹）
          ([(.310, -.360), (.278, -.270), (.212, -.196), (.138, -.142)], .021, TEAL),
          ([(.236, -.365), (.198, -.310), (.146, -.268), (.104, -.246)], .016, TEAL),
          ([(.330, -.440), (.262, -.385), (.200, -.352), (.140, -.345)], .019, TEAL),     # 脸颊后面的斑马纹
          ([(.268, -.488), (.232, -.452), (.190, -.438)], .014, TEAL),
          ([(.262, -.010), (.212, .036), (.150, .066)], .013, TEAL),
          ([(.290, .046), (.245, .092), (.185, .122)], .012, TEAL), ([(.322, .098), (.280, .146), (.225, .176)], .011, TEAL),
          # 座位后面：横跨背脊的两道弧，和尾巴上的环是一串
          ([(-.03, .150), (0, .147), (.055, .158), (.105, .195), (.140, .240)], .018, TEAL),
          ([(-.03, .245), (0, .242), (.045, .253), (.085, .285), (.110, .325)], .017, TEAL)]


def stripes(waves, rim=False, prim=None, under=(.135, .160)):
    """白底上的青绿波纹（按俯视图画，左右对称）；rim = 翅缘一圈青绿，越到翅尖越宽"""
    poly = outline()

    def layer(ctx, cur):
        P_ = ctx.pos
        x, y = np.abs(P_[:, 0]).astype(np.float32), P_[:, 1].astype(np.float32)
        up = smoothstep(-.1, .25, ctx.nrm[:, 2]).astype(np.float32)
        yl, yt = curve(LE, x), curve(TE, x)
        back = np.clip((y - yl) / np.maximum(yt - yl, 1e-3), 0, 1).astype(np.float32)
        # 翅膀底下的条纹只在靠前那一截（原画正面看到的就是这一面）
        top = np.maximum(up, smoothstep(under[0], under[1], x).astype(np.float32) * np.maximum(smoothstep(.60, .46, back), smoothstep(.37, .33, x)).astype(np.float32))
        if prim is not None and ctx.prim is not None:
            top = top * np.isin(ctx.prim, prim)
        out = cur
        for pts, w, col in waves:
            C = catmull(np.asarray(pts, float), 30)
            best = np.full(len(x), 9., np.float32)
            u = np.zeros(len(x), np.float32)
            for i in range(len(C) - 1):
                ax, ay = C[i]
                ex, ey = C[i + 1] - C[i]
                t = np.clip(((x - ax) * ex + (y - ay) * ey) / max(ex * ex + ey * ey, 1e-12), 0, 1)
                d = np.hypot(x - ax - ex * t, y - ay - ey * t)
                c = d < best
                best = np.where(c, d, best)
                u = np.where(c, (i + t) / (len(C) - 1), u)
            ww = w * np.sin(np.pi * np.clip(u * .80 + .16, 0, 1)) ** .8        # 起笔宽、收笔尖
            mm = aa_mask((best - ww).astype(np.float32), .003) * top
            out = out * (1 - mm[:, None]) + rgb(col)[None, :] * mm[:, None]
        if rim:
            s = _sd_poly2d(x, y, poly)
            tipw = np.clip((x - .45) / .60, 0, 1)
            w = (.016 + .060 * tipw ** 1.3 + .042 * back) * smoothstep(.16, .40, x) - .012 * smoothstep(.24, .16, x)      # 青边到翅根慢慢收窄，不是齐齐一刀
            edge = smoothstep(-.004, .004, s + w) * (x > .16)
            out = out * (1 - edge[:, None]) + rgb(TEAL)[None, :] * edge[:, None]
            lip = smoothstep(-.016, -.008, s) * (x > .27) * smoothstep(.45, .30, back)
            out = out * (1 - lip[:, None]) + rgb(MINT)[None, :] * lip[:, None]
            low = smoothstep(-.018, -.010, s) * (x > .30) * smoothstep(.55, .75, back)
            out = out * (1 - low[:, None]) + rgb(DEEP)[None, :] * low[:, None]
        return out
    return layer


def underside(ctx, cur):
    """肚皮那一面浅灰白，越往后越深一点（原画肚子下半截在阴影里）"""
    mm = smoothstep(.2, .65, -ctx.nrm[:, 2])
    far = smoothstep(.02, .42, ctx.pos[:, 1])[:, None]
    col = rgb(GREY) * (1 - far * .7) + rgb(SHADE) * far * .7
    return cur * (1 - mm[:, None] * .8) + col * mm[:, None] * .8


def wing(m):
    nc = 8
    xs = np.r_[0., .065, .13, .20, .27, .34, .42, .50, .59, .68, .77, .86, .94, 1.02, 1.055, 1.085, X1 - .006]
    cs = .5 - .5 * np.cos(np.linspace(0, math.pi, nc))
    rings = []
    for x in xs:
        yl, yt = float(curve(LE, x)), float(curve(TE, x))
        s = max(0., (x - .17) / (X1 - .17))
        th = .205 * max(0., 1 - (x / X1) ** 2) ** 2.3 + .014
        top, bot = [], []
        for c in cs:
            y = yl + (yt - yl) * c
            t = th * max(math.sin(math.pi * c), 0) ** .60 + .012 * min(1., (X1 - x) / .10)
            z = float(zmid(x)) + .16 * s * (y - (yl + yt) / 2)
            top.append((x, y, z + t / 2))
            bot.append((x, y, z - t / 2))
        rings.append(top + bot[::-1])
    V, F, UV = _sweep_rings(rings)
    V = np.asarray(V, float)
    # 面要朝外：算一下体积，反了就翻过来
    vol = 0.
    for q in F:
        for i in range(1, len(q) - 1):
            vol += float(np.dot(V[q[0]], np.cross(V[q[i]], V[q[i + 1]])))
    if vol < 0:
        F = [list(q)[::-1] for q in F]
    p = _wrap_part('wing.L', V, F, UV, Skin(WHITE, underside, stripes(WING_W, rim=True), shade=.06, glow=.16), bone='wing.L', sharp=55)
    x = V[:, 0]
    t = smoothstep(.54, .74, x).astype(np.float32)
    r = smoothstep(.22, .62, x).astype(np.float32)              # 翅根和身子接着
    p.w = {'body': 1 - r, 'wing.L': r * (1 - t), 'wing.tipL': r * t}
    p.bone = None
    mid, tipp = (.555, -.03, float(zmid(.555))), (X1, -.10, float(zmid(X1)))
    m.bone('wing.L', 'body', (.17, -.02, .39), mid, both=True)
    m.bone('wing.tipL', 'wing.L', mid, tipp)
    m.bone('wing.tipR', 'wing.R', mx(mid), mx(tipp))
    add_lr(m, p)


def fluke(m):
    """尾鳍：三片圆滑弯曲的大叶子加一个小勾，斜着半立起来，正面、侧面都看得到宽的那一面"""
    k = 1.20
    out = [(.030, -.02), (.085, .030), (.140, .062), (.152, .095), (.118, .112, 1), (.185, .132), (.232, .178), (.222, .212), (.182, .212, 1),
           (.236, .252), (.246, .304), (.206, .312), (.140, .266), (.075, .192), (.028, .122, 1), (.054, .196), (.078, .236), (.048, .254, 1),
           (.066, .312), (.050, .382), (.010, .398), (-.022, .386, 1), (-.052, .452), (-.118, .500), (-.180, .488), (-.176, .420, 1),
           (-.236, .420), (-.268, .374), (-.232, .334), (-.186, .318, 1), (-.248, .280), (-.256, .226), (-.208, .204), (-.158, .210, 1),
           (-.198, .150), (-.180, .102), (-.128, .090), (-.084, .056), (-.040, -.02)]
    w = Puff([(a * k, b * k, *c) for a, b, *c in out], at=(.0, .820, .322), dir=(0, 1, .12), face=(.62, -.10, .78), thick=.036, rim=.010, cup=.06)
    lines = [w.line(DEEP, [(x * a * k, y * a * k) for a in (.12, .5, .86)], .0075) for x, y in [(-.150, .456), (-.230, .372), (.022, .360), (.214, .282), (-.212, .236), (.196, .176)]]
    p = plate(w, 'fluke', Skin(TEAL, w.edge(DEEP, .014), w.along(MINT, .30, 1.0, alpha=.45), *lines, shade=.2), bone='tail2', eps=.0034, grid=.14, maxseg=.15)
    m.add(p)


def fin(m):
    """两片小腹鳍：短短的叶子，白心、青边，往外往后撇着，尖上轻轻点地"""
    w = Puff([(-.046, -.02), (-.068, .07), (-.068, .15), (-.040, .205), (.022, .262, 1), (.046, .180), (.054, .11), (.044, -.02)],
             at=(.108, .205, .318), dir=(.32, .72, -.62), face=(.42, .22, .88), thick=.044, rim=.012)
    p = plate(w, 'leg.L', Skin(TEAL, w.fill('#eef1f4', [(-.040, -.04), (-.052, .07), (-.050, .145), (-.024, .180), (.020, .125), (.034, .06), (.032, -.04)]),
                               w.edge(DEEP, .007), shade=.15), bone='leg.L', eps=.0018, grid=.075, maxseg=.10)
    add_lr(m, p)


def build():
    m = Mon('tidewing', gait='biped', energy=.8, heaviness=1.15, habit='look', tail_wag=.6, ear_soft=1.0, plant=True,
            attack_style='lunge', tex_size=512)
    m.bone('body', None, (0, .12, .38), (0, -.20, .42))
    m.bone('spine2', 'body', (0, -.22, .420), (0, -.34, .530))        # 胸口和头之间的脖子：站着抬胸的时候靠它把头放平
    m.bone('head', 'spine2', (0, -.34, .530), (0, -.47, .75))
    m.bone('tail1', 'body', (0, .34, .375), (0, .58, .315))
    m.bone('tail2', 'tail1', (0, .58, .315), (0, .84, .325))
    m.bone('leg.L', 'body', (.108, .205, .318), (.190, .390, .160), both=True)

    c = Clay(k=.060)
    # 宽身子的鳐鱼：头和身子连成一片，没有脖子
    c.tube([(0, -.345, .420), (0, -.25, .398), (0, -.08, .386), (0, .12, .382), (0, .27, .380), (0, .35, .378)], r=[.092, .100, .106, .100, .092, .082],
           ry=[.225, .262, .256, .190, .136, .098], bone='body', name='trunk')
    for s_ in (1, -1):                                                              # 坐人的地方：左右并排两块，中间是平的
        c.ell((s_ * .085, .035, .452), (.120, .27, .070), bone='body', k=.04, name='back' + 'LR'[s_ < 0])
    for s_ in (1, -1):
        c.ell((s_ * .185, -.14, .392), (.100, .165, .062), rot=(0, 0, s_ * 8), bone='body', k=.06, name='shoulder' + 'LR'[s_ < 0])
    for s_ in (1, -1):                                                              # 脸颊直接滑进翅根
        c.ell((s_ * .170, -.375, .420), (.092, .130, .060), rot=(0, 0, s_ * 28), bone='body', k=.07, name='yoke' + 'LR'[s_ < 0])
    c.tube([(0, -.20, .400), (0, -.31, .450), (0, -.39, .515), (0, -.43, .560)], r=[.100, .104, .112, .116], ry=[.245, .236, .226, .212], bone='spine2', k=.07, name='neck')
    c.ell((0, -.462, .590), (.228, .180, .138), bone='head', k=.050, name='head')
    c.ell((0, -.568, .563), (.176, .112, .086), bone='head', k=.050, name='snout')
    c.ell((0, -.498, .522), (.196, .145, .080), bone='head', k=.040, name='chin')
    head = [c.prim_id(n) for n in ('head', 'snout', 'chin')]
    trunk = [c.prim_id(n) for n in ('trunk', 'backL', 'backR', 'shoulderL', 'shoulderR', 'yokeL', 'yokeR', 'neck')]
    skin = Skin(WHITE, underside,
                patch('#d3dae2', c=(0, -.44, .448), r=(.19, .12, .046), soft=.02),       # 下巴底下的影子
                stripes(WING_W, prim=trunk[:-1]), stripes(HEAD_W, prim=head + trunk[-1:]),       # 肚皮面、下巴底下不画：侧壁陡，从上往下投影会断成碎点
                patch('#8fd0c8', c=(.198, -.520, .604), r=(.042, .072, .040), soft=.02),
                patch('#8fd0c8', c=(-.198, -.520, .604), r=(.042, .072, .040), soft=.02),
                shade=.18)
    body = m.add(even(c, 'body', skin, tris=940, face=False, voxel=.01))

    face(m, body, style='bead', at=(0, -.652, .612), size=(.076, .098), gap=.104, iris='#2f8f8a', pupil='#12343a', rim=INK, mouth=None, cheek=None, skin_col=WHITE)
    m.add(face_draw(body, (0, -.675, .545), [
        ('line', [(-.128, .026), (-.090, -.006), (-.044, -.008), (0, -.014), (.044, -.008), (.090, -.006), (.128, .026)], .0090, INK),
        ('line', [(.118, .022), (.138, .030)], .006, INK), ('line', [(-.138, .030), (-.118, .022)], .006, INK),
        ('line', [(-.036, .046), (-.026, .034)], .0062, INK), ('line', [(.026, .034), (.036, .046)], .0062, INK)]))
    for q in m.parts:
        if q.img is not None:
            q.skin = body.skin
    sink_rim([q for q in m.parts if q.img is not None], .002)

    wing(m)

    # 两根卷须：从脸颊两边出来，先往外、再往上弯，一个 S 形，顶上一颗小蓝珠
    ant = [(.195, -.490, .596), (.285, -.490, .592), (.345, -.450, .635), (.362, -.405, .720), (.335, -.375, .815), (.305, -.345, .885), (.330, -.285, .935)]
    m.bone('ear.L', 'head', ant[0], ant[-1], both=True)
    a = rod('antenna.L', ant, .0145, Skin(TEAL, gradient('#8fd0c8', axis=(1, 0, 0), lo=.26, hi=.15), shade=.2), 'ear.L', segs=5, samples=13)
    add_lr(m, strip_decal(a, bins=8))
    add_lr(m, glow_ball((.332, -.270, .948), .034, '#2f8fa6', 'ear.L', name='ball.L', hi='#bfeff4', glow=.25, tris=90))

    # 头两侧的小鳍：往后飘的两尖叶子
    f = Puff([(-.032, -.02), (-.046, .05), (-.044, .12), (-.012, .215, 1), (.010, .140), (.022, .110, 1), (.062, .160, 1), (.056, .075), (.036, -.02)],
             at=(.186, -.392, .648), dir=(.42, .90, .14), face=(.72, -.20, .62), thick=.032, rim=.010, cup=.05)
    add_lr(m, plate(f, 'crest.L', Skin(TEAL, f.along(MINT, .35, 1.0, alpha=.6), f.edge(DEEP, .008), shade=.2), bone='head', eps=.0018, grid=.08, maxseg=.10))

    fin(m)
    tail = [(0, .37, .385), (0, .50, .340), (0, .65, .312), (0, .77, .315), (0, .87, .328)]
    bands = band_layer(TEAL, (0, 1, 0), [(.50, .540), (.605, .645), (.705, .740), (.820, .95)])
    m.add(limb(body, tail, r=[.084, .072, .058, .044, .028], bones=['tail1', 'tail2'], name='tail', tris=200, until=.14,
               skin=Skin(WHITE, underside, bands, shade=.22)))
    fluke(m)
    tex_dense(m, {'wing*': 1.25, 'body': 1.0, 'antenna*': .4, 'ball*': .5, 'crest*': .7, 'leg*': .6, 'tail': .7, 'fluke': .8})
    return moves(m)


WINGS = ['wing.L', 'wing.R', 'wing.tipL', 'wing.tipR']
ANT = ['ear.L', 'ear.R']
TAIL1, FLUKE = (.66, .50, -.62), (.90, .42, .02)      # 站着时尾巴前半截、尾鳍各朝哪（世界坐标）
RISE = {'idle': 54, 'happy': 50, 'cast': 52, 'attack': 40, 'hit': 46, 'walk': 18, 'run': 14}
LEAN = 38          # 站着时身子在画面里斜多少度（翅膀反着拧回来，两个翅尖仍然差不多平）      # 站着的动作里胸口抬多高（度）


def moves(m):
    def wings(p, up, tip_up, sweep=0., flat=0.):
        for k, s in (('L', 1), ('R', -1)):
            p('wing.' + k, (X, -13 * flat), (Z, s * sweep), (Y, -s * up))
            p('wing.tip' + k, (X, -9 * flat), (Y, -s * tip_up))

    def ant(p, back, t):
        for k, s in (('L', 1), ('R', -1)):
            p('ear.' + k, (X, -back + 5 * math.sin(t - s * .6)), (Y, s * 4 * math.sin(t)))

    def tail(p, t, amp, yaw=4):
        p('tail1', (X, amp * math.sin(t - 1.6)), (Z, yaw * math.sin(t)))
        p('tail2', (X, amp * 1.3 * math.sin(t - 2.7)), (Z, yaw * 1.6 * math.sin(t - 1)))

    # 腹鳍往后贴着身子：绕翅根那条横轴抬起来，再往里收
    def fins(p, q, t=0., wag=5.):
        for k, s in (('L', 1), ('R', -1)):
            p('leg.' + k, (Z, s * 30 * q), (X, 36 * q + wag * math.sin(t - 1.2 + s * .4)))

    # 翅膀本来往上翘着；飞和游的时候先压平（根上 -12 度、翅尖 -20 度）再扇
    def air(amp, tipamp, lift, tail_amp):
        def fn(p, u):
            t = 2 * math.pi * u
            wings(p, -12 + lift + amp * math.sin(t), -20 + tipamp * math.sin(t - 1.15), sweep=2 * math.cos(t), flat=1)
            p('body', (X, 3 * math.cos(t)))
            p('head', (X, -4 * math.cos(t) - 2))
            fins(p, 1, t)
            tail(p, t, tail_amp)
            ant(p, 26, t)
        return fn

    def swim(p, u):
        t = 2 * math.pi * u
        wings(p, -12 + 19 * math.sin(t), -18 + 26 * math.sin(t - 1.5), sweep=6 * math.cos(t), flat=1)
        p('body', (X, 4 * math.sin(t - .6)))
        p('head', (X, -5 * math.sin(t - .6)))
        fins(p, 1, t * 2, 9)
        tail(p, t, 13, yaw=10)
        ant(p, 34, t)

    def kneel(p, u):
        q = ss(u / .92)
        fins(p, q, 0., 0.)
        wings(p, -7 * q, -20 * q)
        p('tail1', (X, 7 * q))

    def carry(p, u):
        # 背着人停着：身子放平，翅膀慢慢起伏
        t = 2 * math.pi * u
        wings(p, -6 + 4 * math.sin(t), -12 + 5 * math.sin(t - 1.1), flat=.5)
        p('tail1', (X, 4 * math.sin(t - 1.6)), (Z, 7 * math.sin(t)))

    def tuck(p, u):
        t = 2 * math.pi * u
        wings(p, 27 + 2 * math.sin(t), 40 + 2 * math.sin(t - 1), sweep=14)
        ant(p, -14, t)                                               # 须往前让，不插进竖起来的翅膀里

    def faint(p, u):
        # 倒下：肚子贴地趴下去，两扇翅膀平摊开（翻身会把大翅膀竖在天上）
        q = ss(u / .7)
        fins(p, q, 0., 0.)
        wings(p, -11 * q, -30 * q, flat=.6 * q)
        p('root', (Y, 4 * q))
        p('head', (X, 16 * q))
        p('tail1', (X, 8 * q))
        ant(p, 70 * q, 0.)

    def swing(a):
        """站着的时候尾巴往哪摆：尾巴从身子底下往左边（画面右边）平平甩出去，尾鳍宽的那一面朝着正前偏左"""
        from mathutils import Matrix, Vector
        k = min(1., a / 58)
        body = Matrix.Rotation(math.radians(-a), 3, 'X')

        def basis(d, n):
            d, n = Vector(d).normalized(), Vector(n)
            n = (n - d * n.dot(d)).normalized()
            return Matrix((d.cross(n), d, n)).transposed()

        def aa(M):
            v, g = M.to_quaternion().to_axis_angle()
            return tuple(v), math.degrees(g) / k
        T1 = body.transposed() @ basis(TAIL1, (0, .1, 1)) @ basis((0, .24, -.06), (0, 0, 1)).transposed()
        T2 = (body @ T1).transposed() @ basis(FLUKE, (.47, -.88, .10)) @ basis((0, 1, .12), (.62, -.10, .78)).transposed()
        return aa(T1), aa(T2)

    def rise(cw):
        """站着的动作：整个身子往后仰、胸口抬起来，头用脖子放平，尾巴翘上来往旁边一甩（和原画一样）"""
        a = RISE[cw.name]
        k = a / 58
        t1, t2 = swing(a)
        lean = LEAN * min(1., k) if cw.name not in ('walk', 'run') else 6
        for f in range(1, cw.span + 2):
            add_turn(cw, 'body', f, X, -a)
            add_turn(cw, 'body', f, Y, -lean)
            add_turn(cw, 'spine2', f, X, a * .20)
            add_turn(cw, 'head', f, X, a * .84)
            add_turn(cw, 'head', f, Y, lean * .80)
            add_turn(cw, 'head', f, Z, 22 * min(1., k))             # 脸转回正前方，两只眼都看得见
            for wb in ('wing.L', 'wing.R'):
                add_turn(cw, wb, f, Z, lean + 4 * min(1., k) + (9 * min(1., k) if wb == 'wing.L' else 0))
            add_turn(cw, 'tail1', f, t1[0], t1[1] * k)
            add_turn(cw, 'tail2', f, t2[0], t2[1] * k)

    def hop(cw):
        """整条往下放到第一帧刚好着地，跳起来的高度不变；中间哪一帧低过地面就只放到地面"""
        import bpy
        from kit import anim as A
        dg = bpy.context.evaluated_depsgraph_get()
        low = []
        for f in range(1, cw.span + 2):
            A._apply_frame_pose_live(cw.info, cw, f)
            low.append(A._eval_mesh_min_z(cw.info, dg))
        for f, z in enumerate(low, 1):
            rec = cw._slot('root', f)
            d = cw.info.local_vec('root', (0, 0, -min(low[0], z)))
            rec['l'] = tuple(a + b for a, b in zip(rec['l'], d))

    def fix(cw):
        if cw.name == 'faint':
            cw._data = {b: d for b, d in cw._data.items() if b.startswith(('lid.', 'prop.'))}
            keys = [1 + int(round(cw.span * i / 6)) for i in range(7)]
            for f in range(1, cw.span + 2):
                faint(P(cw, f), (f - 1) / cw.span)
            _settle(cw, keys, lambda u: 0.)
            for b, d in cw._data.items():
                if not b.startswith(('lid.', 'prop.')):
                    for f in list(d):
                        if f not in keys:
                            del d[f]
                    cw._exact_bones.add(b)
            return
        still(cw, WINGS)
        if cw.name in RISE:
            hz = {'idle': 1, 'walk': 2, 'run': 2, 'happy': 2, 'cast': 2, 'attack': 1, 'hit': 1}[cw.name]
            amp = {'idle': 4, 'walk': 6, 'run': 12, 'happy': 16, 'cast': 12, 'attack': 16, 'hit': 9}[cw.name]
            k = RISE[cw.name] / 58
            for f in range(1, cw.span + 2):
                u = (f - 1) / cw.span
                t = 2 * math.pi * hz * u
                wings(P(cw, f), -8 + 9 * k + amp * math.sin(t), -12 + 9 * k + amp * .9 * math.sin(t - 1.2), sweep=-22 * k, flat=.7 * k)
            rise(cw)
            if cw.name == 'hit':                                     # 往后一仰的时候尾巴翘起来，不扫地
                turns(cw, 'tail1', X, [(0, 0), (.15, 20), (.4, 20), (1, 0)])
            if cw.name == 'happy':
                hop(cw)
            else:
                _settle(cw, range(1, cw.span + 2), lambda u: 0.)

    return clips(m, {
        'fly': (32, True, 8, air(27, 30, 0, 9), lambda u: .24 - .045 * math.sin(2 * math.pi * u)),
        'glide': (60, True, 4, air(2.5, 4, 3, 3), lambda u: .24 + .02 * math.sin(2 * math.pi * u)),
        'swim': (42, True, 8, swim, lambda u: .07 + .02 * math.sin(2 * math.pi * u)),
        'kneel': (24, False, 4, kneel, 0.),
        'tuck': (36, True, 4, tuck, 0.),
        'carry': (60, True, 6, carry, 0.),
    }, fix=fix)
