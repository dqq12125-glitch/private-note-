# 回声龙：头顶一圈金光环，额头菱形金纹，脖子两侧金边；一对大羽翅，羽毛一根根叠三层、只有尖是金的；脖子根后面一丛往后歪的水晶，两翅后面的背留空给人坐
from kit import *
from kit.anim import _ClipWriter
from kit.parts import _tube_mesh, _wrap_part
from mons._mon35 import own_eyes
from mons._mon32_dragon import Plane, pair
from mons._mon32_wing import prune
from mons._ride43 import tidy
from mons._oldc import crystal, feathers, floor, lift, like, line_sd, on_skin, saw, spike

TEAL, HI, LO, DARK, DEEP, INK = '#37a197', '#4fbcae', '#2e8d86', '#2b7a77', '#1f5f60', '#153c40'
ICE, ICELO, WHITE = '#cdeff0', '#94c9cb', '#eefcf8'
GOLD, GHI, GLO = '#fbcb55', '#ffe794', '#d1963c'
TAIL = [(0, .290, .405, .092), (.052, .396, .382, .076), (.136, .462, .324, .065), (.246, .484, .244, .059), (.356, .444, .164, .057), (.430, .332, .100, .054),
        (.450, .185, .070, .048), (.438, .035, .056, .040), (.408, -.115, .047, .031), (.360, -.258, .043, .021), (.308, -.372, .040, .008)]
UNDER, UP, NT = (-.2, 0, -1), np.array([.2, 0, 1.]), 3
WING_AT, FACE = (.100, -.020, 0.), (.25, -.968, 0)
WRIST = (.152, .880)


def plume(kind, t, s):
    """一根羽毛的颜色。0 长飞羽：青，尖上一大截金，中间留一条青色的舌头；1 里面的次飞羽：深青，没有金；2 小覆羽：深青，尖上一小扇金；3 顶上的大覆羽：亮青，金尖"""
    a = np.abs(s); base = np.array([rgb(c) for c in (TEAL, DARK, '#2d837f', '#3aa79b')])[np.clip(kind, 0, 3)].astype(float)
    base = mix(base, DEEP, (smoothstep(.20, .34, s)*smoothstep(.02, .18, t)*np.where(kind == 3, .28, .42))[:, None])               # 半边压暗，像原画的两层色
    base = mix(base, HI, (smoothstep(-.42, -.52, s)*smoothstep(-.86, -.74, s)*smoothstep(.95, .5, t)*np.where((kind == 0) | (kind == 3), .55, .22))[:, None])
    base = mix(base, DEEP, (smoothstep(.35, 0, t)*.55)[:, None])
    g0, g1 = np.array([.70, 9., .78, .68])[np.clip(kind, 0, 3)], np.array([.17, 0, .11, .20])[np.clip(kind, 0, 3)]; d = t - g0 - g1*(1 - np.clip(a*1.25, 0, 1))**.8
    base = mix(base, GOLD, smoothstep(-.008, .008, d)[:, None]); base = mix(base, GLO, (smoothstep(0, .02, d)*smoothstep(.25, .5, s)*.75)[:, None])
    return mix(base, INK, (smoothstep(.86, .93, a)*(t < .93)*.80)[:, None])


def wings(m):
    """一条拱起来的胳膊，下面挂三层羽毛；外半截的骨头绕手腕打开，羽毛像折扇一样铺平"""
    pl = Plane(WING_AT, (0, 0, 1), FACE, cup=.10); root = (.0, .500)
    m.bone('wing.L', 'spine2', pl.at(*root), pl.at(*WRIST), both=True); tip = (.42, .24)
    m.bone('wing.tipL', 'wing.L', pl.at(*WRIST), pl.at(*tip)); m.bone('wing.tipR', 'wing.R', mirror(pl.at(*WRIST)), mirror(pl.at(*tip)))
    long = [((.222, .872), (.522, .458), .038, -.120, .92), ((.222, .864), (.526, .372), .040, -.105, .84), ((.214, .852), (.518, .280), .042, -.085, .76), ((.202, .836), (.476, .196), .044, -.065, .68), ((.190, .815), (.412, .330), .038, -.050, .60)]
    inner = [((.182, .775), (.358, .405), .034, -.040, .48), ((.170, .745), (.308, .438), .032, -.03, .36), ((.156, .715), (.260, .463), .030, -.02, .25), ((.138, .685), (.214, .470), .029, -.01, .15),
             ((.116, .655), (.168, .468), .028, .0, .07), ((.090, .620), (.122, .472), .027, .02, 0), ((.056, .580), (.076, .478), .026, .03, 0)]
    small = [((.170, .800), (.276, .738), .0235, -.05, .34), ((.168, .765), (.270, .684), .0240, -.04, .26), ((.160, .728), (.252, .632), .0240, -.03, .18), ((.146, .692), (.220, .590), .0240, -.02, .11),
             ((.124, .656), (.182, .555), .0240, .0, .05), ((.096, .620), (.141, .527), .0240, .0, 0), ((.062, .582), (.098, .505), .0235, .0, 0)]
    top = [((.150, .948), (.458, .722), .039, -.055, 1.), ((.168, .916), (.450, .668), .039, -.052, .96), ((.178, .892), (.436, .640), .038, -.070, .90), ((.184, .856), (.402, .606), .035, -.045, .80)]
    out = lambda a: (a[0] + .016*min(1, max(0, (a[1] - .50)/.16)), a[1] - .006)     # 羽根都藏在胳膊里
    rows = [(0, a, b, w, k, 0., s) for a, b, w, k, s in long] + [(1, a, b, w, k, .0030, s) for a, b, w, k, s in inner] + [(2, a, b, w, k, .0070, s) for a, b, w, k, s in small] + [(3, a, b, w, k, z, s) for (a, b, w, k, s), z in zip(top, (.0030, .0046, .0062, .0078))]
    rows = [(k, out(a), *q) for k, a, *q in rows]
    m.add(feathers('wings', pl, rows, plume, [(.044, .46), (.034, .30), (.030, .14), (.040, .30)], ('wing.L', 'wing.tipL'), both=True, dense=1.05, glow=.30, tilt=-.0022, line=.55, cuts=((0, .27, .51, .73, .90), (0, .45, .86), (0, .40, .82), (0, .27, .51, .73, .90))))
    arm = [(-.050, .440), (.012, .505), (.090, .582), (.160, .674), (.196, .776), (.196, .868), (.180, .938), (.160, .972)]
    mesh = _tube_mesh([pl.at(*p) for p in arm], [.040, .036, .028, .025, .023, .021, .017, .006], [.041, .038, .032, .028, .026, .026, .023, .010], segs=6, samples=9, up=FACE, round_cap=0)

    def shade(ctx, cur):
        x, y, _ = pl.local(ctx.pos); C = catmull(np.array(arm), 40); i = np.argmin((x[:, None] - C[None, :, 0])**2 + (y[:, None] - C[None, :, 1])**2, 1); T = unit(np.gradient(C, axis=0))[i]
        d = (x - C[i, 0])*T[:, 1] - (y - C[i, 1])*T[:, 0]                          # 往羽毛那边为正：里半条暗、外沿亮一线
        return mix(mix(np.asarray(cur, float), DARK, (smoothstep(.004, .012, d)*.75)[:, None]), HI, (smoothstep(-.018, -.026, d)*.7)[:, None]).astype(np.float32)
    p = _wrap_part('arm.L', *mesh, Skin(TEAL, shade), bone='wing.L'); y = pl.local(p.v)[1]; k = (smoothstep(.86, .95, y)*.55).astype(np.float32); p.w = {'wing.L': 1 - k, 'wing.tipL': k}; p.dense = .55; pair(m, p)


def tail_air(t):
    """把盘在身边的尾巴一节一节拉直，拖在身后。返回 fn(相位, 摆多少, 往哪边偏) → 每节的转动"""
    from mathutils import Matrix
    P = t.at(np.linspace(.06, 1., NT + 1)); d = np.diff(P, axis=0); slope = np.radians([-13, -6, 4])

    def R(axis, a):
        c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]]) if axis == 'x' else np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])

    def pose(p=0., amp=0., side=(0, 0, 0), flat=1.):
        last, out = np.eye(3), []
        for i, q in enumerate(d):
            yaw = np.arctan2(q[0], q[1]); pit = slope[i]*flat - np.arctan2(q[2], np.hypot(q[0], q[1]))
            Q = R('z', -np.radians(side[i]) + amp*(.4 + .5*i)*np.sin(p - .7*i)) @ R('x', pit + amp*.5*np.sin(p - 1 - .7*i)) @ R('z', yaw)
            ax, an = Matrix((last.T @ Q).tolist()).to_quaternion().to_axis_angle(); out.append((tuple(ax), an)); last = Q
        return out
    return pose


def flight(t):
    pose = tail_air(t); al = np.degrees(np.arctan2(FACE[0], -FACE[1])); X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1); tails = tuple(f'tail{i + 1}' for i in range(NT))

    def ground(cw):
        for k, s in (('L', 1), ('R', -1)):
            for f in range(1, cw.span + 2):
                cw.set(f, 'wing.tip' + k, rot=[])
                if cw.name in ('attack', 'happy', 'cast'):                         # 出招：翅膀张开一把；外半截像折扇一样往外打开一点
                    q = float(np.sin(np.pi*np.clip((f - 1)/cw.span, 0, 1))**2); fan = {'attack': 20, 'cast': 34, 'happy': 26}[cw.name]*q
                    cw.set(f, 'wing.' + k, rot=[(Z, np.radians(s*{'attack': 16, 'cast': -10, 'happy': 6}[cw.name]*q)), (Y, np.radians(s*4*q))]); cw.set(f, 'wing.tip' + k, rot=[((FACE[0]*s, FACE[1], 0), np.radians(s*fan))]); continue
                p = 2*np.pi*(f - 1)/cw.span                                        # 站着、走着轻轻一张一合，不扇
                a = {'idle': -1.5*np.sin(p), 'walk': 0, 'run': 4*np.sin(2*p), 'faint': 0}.get(cw.name, 9*np.sin(np.pi*(f - 1)/cw.span)**2)
                cw.set(f, 'wing.' + k, rot=[(Y, np.radians(-s*a)), (Z, np.radians(-s*a*.6))])
        if cw.name in ('idle', 'attack', 'happy'):                                 # 只动两三度的胸口：不写，省几条通道
            for f in range(1, cw.span + 2): cw.set(f, 'spine2', rot=[])
        wag = dict(idle=3.5, walk=4., run=3., attack=3., cast=3., happy=5., hit=2.).get(cw.name)
        if wag:                                                                    # 尾巴贴着地绕在身边：只左右轻轻摆，一节比一节晚
            for f in range(1, cw.span + 2):
                p = 2*np.pi*(f - 1)/cw.span*(2 if cw.name == 'happy' else 1)
                for i, b in enumerate(tails): cw.set(f, b, rot=[(Z, np.radians(wag*(.7 + .5*i)*np.sin(p - .8*i)))] if i != 1 else [])      # 中间那节跟着走，不另写
        if cw.name in ('run', 'walk', 'happy', 'hit', 'cast', 'attack'):
            for f in range(1, cw.span + 2): cw.set(f, 'body', scale=1.)
        if cw.name in ('run', 'walk'):
            for b in ('leg.fl', 'leg.fr', 'leg.bl', 'leg.br'):
                for f in range(1, cw.span + 2): cw.set(f, b, scale=1.)
        if cw.name == 'faint':                                                     # 倒下：两只翅膀往后收到身子边上，尾巴松开拖在身后，整个身子才躺得到地上
            for f in range(1, cw.span + 2):
                k = float(smoothstep(5, 21, f))
                for n, s in (('L', 1), ('R', -1)): cw.set(f, 'wing.' + n, rot=[(Z, np.radians(s*(78 if s > 0 else 46)*k)), (Y, np.radians(s*(6 if s > 0 else 0)*k))])
                for b, (ax, an) in zip(tails, pose(side=(5, 5, 1), flat=.4)): cw.set(f, b, rot=[(ax, an*k)])
            floor(cw, range(16, 30), exact=range(21, 30))
        else: lift(cw, 'tail1', [(Y, -1)], group=tails, pad=.004, most=24)
        prune(cw, scl=.20); tidy(cw, tol=(.0060, .0150, .0150))                    # 小到看不出来的通道不写，整条动作共用一串关键帧

    def fn(cw):
        if cw.name in ('fly', 'glide'): return
        ground(cw)
        if cw.name != 'happy': return
        for name, amp, span in (('fly', 27, 24), ('glide', 1.6, 32)):
            a = _ClipWriter(cw.info, name, span, loop=True)
            for f in range(1, span + 2):
                p = (f - 1)*np.pi*2/span; turn = lambda b, *r: a.set(f, b, rot=[(v, np.radians(g)) for v, g in r])
                a.set(f, 'root', loc=(0, 0, .30 + (.030 if amp > 9 else .010)*np.cos(p))); turn('head', (X, 10 + 2*np.sin(p - .5)))
                for b, r in zip(tails, pose(p, .10 if amp > 9 else .05)): a.set(f, b, rot=[r])
                for s, k in ((1, 'L'), (-1, 'R')):
                    turn('wing.' + k, (Z, -s*al), (X, 90), (Z, s*47), (Y, -s*(7 + amp*np.sin(p))))
                    turn('wing.tip' + k, ((FACE[0]*s, FACE[1], 0), s*(74 + amp*.22*np.cos(p))), ((-FACE[1]*s, FACE[0], 0), s*amp*.45*np.sin(p - .87)))
                    turn('leg.f' + k.lower(), (X, 62), (Y, -s*6)); turn('leg.b' + k.lower(), (X, 74), (Y, -s*6))
            prune(a); tidy(a, tol=(.0060, .0120, .0100)); a.commit()
    return fn


def eye(cv, s, k=1.):
    """冰白的一只眼，上眼皮厚厚一笔往鼻子那边压；竖瞳孔。眼睛底下、外眼角绕一道金纹。单位米；x 正 = 往外眼角（画布自己会翻），只有高光跟着 s 走"""
    f = lambda P: smooth_poly([(p[0]*k, p[1]*k) + tuple(p[2:]) for p in P])
    cv.fill(line_sd(cv.x, cv.y, catmull(np.array([(p[0]*k, p[1]*k) for p in ((-.024, -.0245), (-.008, -.0285), (.016, -.0265), (.034, -.014), (.041, .004), (.040, .022))]), 24), .0062*k/2), GOLD)
    cv.fill(line_sd(cv.x, cv.y, catmull(np.array([(p[0]*k, p[1]*k) for p in ((.036, -.010), (.046, -.014), (.051, -.006), (.046, .003))]), 24), .0046*k/2), GOLD)
    rim = cv.sd_polygon(f([(-.0360, -.0110, 1), (-.0230, .0060), (.0010, .0170), (.0240, .0210), (.0345, .0200, 1), (.0310, -.0020), (.0190, -.0165), (-.0040, -.0205), (-.0230, -.0180)]))
    ball = cv.sd_polygon(f([(-.0275, -.0115, 1), (-.0150, -.0010), (.0040, .0070), (.0270, .0115, 1), (.0245, -.0020), (.0150, -.0125), (-.0040, -.0160), (-.0190, -.0150)]))
    cv.fill(rim, INK); cv.fill(ball, WHITE); cv.push_clip(ball); cv.fill(cv.sd_ellipse(.0045*k, -.0030*k, .0150*k, .0165*k), '#5fc3bd'); cv.fill(cv.sd_ellipse(.0045*k, -.0080*k, .0120*k, .0105*k), '#a5e6dd')
    cv.fill(cv.sd_ellipse(.0045*k, -.0030*k, .0052*k, .0125*k), '#10282c'); cv.fill(cv.sd_ellipse(.0045*k - .0055*s*k, .0030*k, .0036*k, .0040*k), '#ffffff'); cv.pop_clip()


def build():
    m = Mon('echodrake', gait='quad', habit='look', energy=.8, heaviness=1.25, wing_speed=.5, tail_wag=.24, attack_style='lunge', plant=True, tex_size=1024)
    quad_rig(m, hip=(0, .220, .385), chest=(0, -.170, .430), top=(0, -.285, .865), legs=(.120, -.175, .240, .330))
    t = Path(TAIL, n=110); bones = t.chain(m, 'tail', .06, 1., NT, parent='body')
    c = Clay(k=.040)
    c.tube([(0, .265, .395), (0, .070, .405), (0, -.140, .410)], r=[.106, .104, .122], ry=[.108, .100, .118], bones=['body', 'spine2'], name='trunk')
    c.ell((0, -.178, .425), (.139, .144, .172), bone='spine2', name='chest')
    c.tube([(0, -.178, .500), (0, -.187, .585), (0, -.206, .668), (0, -.250, .745)], r=[.112, .078, .071, .073], bones=['spine2', 'spine2', 'head'], name='neck', k=.05)
    # 头：高一点的脑壳、粗粗两道眉骨、往前伸的方嘴、单独一块下巴
    c.ell((0, -.288, .792), (.090, .104, .080), bone='head', name='head', k=.028)
    c.tube([(0, -.325, .748), (0, -.388, .724), (0, -.430, .712)], r=[.062, .056, .057], ry=[.048, .042, .037], bone='head', name='snout', k=.022)
    c.tube([(0, -.285, .694), (0, -.372, .676), (0, -.418, .670)], r=[.080, .069, .062], ry=[.042, .034, .029], bone='head', name='jaw', k=.014)
    c.tube([(.090, -.285, .824), (.083, -.345, .818), (.044, -.392, .786)], r=[.014, .025, .014], bone='head', both=True, k=.009, crease=.3, name='brow.L')
    c.ell((.031, -.458, .734), (.023, .025, .018), bone='head', both=True, k=.012, name='nose.L')
    c.tube([(0, -.352, .838), (0, -.300, .872)], r=[.017, .026], bone='head', k=.018, name='ridge')
    c.ell((.053, -.342, .764), (.036, .036, .034), bone='head', both=True, k=.024, name='orbit.L')
    # 肩和胯是鼓出来的肌肉，往下收成细腿，再到爪子
    c.ell((.106, -.158, .418), (.066, .096, .118), bone='leg.fl', k=.012, crease=.5, both=True, name='arm.L')
    c.ell((.112, .232, .352), (.068, .110, .138), rot=(-8, 0, 0), bone='leg.bl', k=.010, crease=.5, both=True, name='hip.L')
    c.ell((.090, -.020, .470), (.045, .062, .048), bone='spine2', k=.03, both=True, name='root.L')
    c.tube([(.117, -.150, .330), (.119, -.140, .262), (.120, -.165, .150), (.121, -.180, .055)], r=[.056, .049, .038, .042], bone='leg.fl', both=True, k=.022, name='leg.fl')
    c.tube([(.116, .250, .275), (.120, .336, .205), (.121, .332, .120), (.121, .320, .050)], r=[.068, .046, .038, .042], bone='leg.bl', both=True, k=.022, name='leg.bl')
    for b, x, y in (('leg.fl', .121, -.212), ('leg.bl', .121, .292)):
        c.ell((x, y, .036), (.053, .064, .037), bone=b, both=True, k=.018, name='paw' + b[-2:])
        for i in (-1, 0, 1): c.ell((x + i*.034, y - .050 + .012*abs(i), .028), (.0205, .032, .027), bone=b, both=True, k=.006, crease=.4, name='toe')
    toe = [p.idx for p in c.prims if p.name and p.name.startswith(('toe', 'paw'))]
    pid = lambda *n: [c.prim_id(k) for k in n]
    heads = pid('head', 'snout', 'jaw', 'nose.L', 'nose.R', 'brow.L', 'brow.R', 'ridge', 'orbit.L', 'orbit.R'); legs = pid('arm.L', 'arm.R', 'hip.L', 'hip.R', 'leg.fl', 'leg.fr', 'leg.bl', 'leg.br', 'root.L', 'root.R') + toe; big = pid('arm.L', 'arm.R', 'hip.L', 'hip.R')
    LIP = [(-.54, .688), (-.470, .686), (-.440, .690), (-.410, .684), (-.375, .692), (-.340, .714), (-.305, .722), (-.272, .710), (-.250, .684)]
    LOW = [(-.54, .590), (-.42, .600), (-.34, .618), (-.29, .642), (-.25, .684)]
    HW = [(.26, .100), (.32, .108), (.38, .098), (.44, .076), (.50, .056), (.56, .047), (.62, .046), (.70, .050), (.80, .05)]
    VEE = [(.520, .036), (.405, .040), (.328, .042)]

    def front(ctx, cur):
        """喉咙、胸口、肚子一整片冰青：脖子两侧和肚子边上一道金边，胸口三道 V 形的线，下巴底下一片影子"""
        x, y, z = np.asarray(ctx.pos, float).T; a = np.abs(x); on = ~np.isin(ctx.prim, heads + legs); q = smoothstep(-.145, -.075, y)
        d = (a - np.interp(z, *np.array(HW).T))*(1 - q) + (z - .352)*q; d = np.where((y > -.12) & (z > .40), .05, d); d = np.where((y > np.interp(z, [.46, .50, .585, .668, .745], [-.20, -.178, -.187, -.206, -.250]) + .010) & (z > .46), np.maximum(d, .02), d)
        k = (aa_mask(d, .0016)*on)[:, None]; tone = np.repeat(rgb(ICE)[None].astype(float), len(x), 0); tone = mix(tone, ICELO, (np.maximum(smoothstep(.605, .640, z + a*.5), smoothstep(.315, .275, z)*.8)*smoothstep(-.10, -.12, y))[:, None])
        tone = mix(tone, ICELO, (q*.55)[:, None])
        for z0, vh in VEE: tone = mix(tone, INK, (aa_mask(np.abs(z - z0 - a/np.interp(z0, *np.array(HW).T)*vh) - .0022, .0012)*(y < -.12)*.85)[:, None])
        for y0 in (-.02, .06, .14): tone = mix(tone, DEEP, (aa_mask(np.abs(y - y0 - a*.25) - .0020, .0012)*(q > .9)*.8)[:, None])
        cur = mix(cur, tone, k); edge = np.where((z > .425) | (q > .5), .0115, .0)
        cur = mix(cur, GOLD, (aa_mask(np.maximum(-d - .0005, d - edge), .0014)*on*(edge > 0))[:, None])
        return mix(cur, INK, (np.maximum(aa_mask(np.abs(d) - .0014, .0012)*np.where(edge > 0, .55, 1), aa_mask(np.abs(d - edge) - .0014, .0012)*(edge > 0)*.55)*on*.9)[:, None]).astype(np.float32)

    def jaw(ctx, cur):
        """嘴线以下是冰青：从嘴角翻上去包住腮，收成一个圆头；嘴线一笔到底"""
        x, y, z = np.asarray(ctx.pos, float).T; on = np.isin(ctx.prim, heads + pid('neck')) & (y < -.246); top, low = (np.interp(y, *np.array(l).T) for l in (LIP, LOW)); d = z - top
        k = aa_mask(np.maximum(d, low - z), .0016)*on; on = on*(z > low - .004); cur = mix(cur, ICE, k[:, None]); cur = mix(cur, ICELO, (smoothstep(.672, .650, z)*k*.7)[:, None])
        return mix(cur, INK, (aa_mask(np.minimum(np.abs(d), np.abs(z - low) + .0008) - .0030, .0014)*on)[:, None]).astype(np.float32)

    def shine(ctx, cur):
        """肩膀、大腿鼓起来的地方一块亮；腿往下稍微暗一点"""
        P = np.asarray(ctx.pos, float).copy(); P[:, 0] = np.abs(P[:, 0]); on = np.isin(ctx.prim, big)
        for o, r in (((.165, -.185, .470), (.05, .050, .036)), ((.175, .210, .420), (.05, .060, .045))): cur = mix(cur, HI, (smoothstep(1.15, .35, np.linalg.norm((P - o)/r, axis=1))*on*.8)[:, None])
        return mix(cur, DARK, (smoothstep(.20, .02, P[:, 2])*.45)[:, None]).astype(np.float32)
    TR = pid('trunk', 'chest', 'neck', 'root.L', 'root.R')

    def crease(ctx, cur):
        """肩膀和大腿的上沿勾一道深线，两大块肌肉才分得开"""
        P = np.asarray(ctx.pos, float).copy(); P[:, 0] = np.abs(P[:, 0]); on = np.isin(ctx.prim, TR)
        for o, r in (((.106, -.158, .418), (.066, .096, .118)), ((.112, .232, .352), (.068, .110, .138))):
            d = (np.linalg.norm((P - o)/r, axis=1) - 1)*min(r); cur = mix(cur, INK, (smoothstep(.0140, .0105, d)*on*smoothstep(o[2] - .005, o[2] + .060, P[:, 2])*.8)[:, None])
        return cur.astype(np.float32)
    toes = [[(x + i*.0170, y - .086, .010), (x + i*.0170, y - .078, .042), (x + i*.016, y - .046, .064)] for x, y in ((.121, -.212), (.121, .292)) for i in (-1, 1)]
    side = lambda y, z: tuple(c.surface((0, y, z), (1, 0, 0))[0])
    arcs = [[side(y - .015, z + .012), side(y - .004, z - .006), side(y + .014, z + .006)] for y, z in ((-.185, .700), (-.165, .665), (-.200, .640), (-.170, .615), (-.150, .575), (-.180, .560))]
    hit = lambda p, d: tuple(c.surface(p, d)[0]); fr = lambda x, z: hit((x, -.28, z), (0, -1, 0))
    browcuts = [[hit(p, d) for d in ((.2, .0, 1), (.8, -.45, .7), (1, -.8, -.1))] for p in ((.0885, -.312, .822), (.0820, -.346, .818), (.0640, -.374, .803))]
    # 额头的金纹直接画在皮上：菱形往下接到鼻梁两边、再绕到眼角，往上甩到眉骨
    rune = [[fr(x, z) for x, z in q] for q in ([(0, .850), (.016, .834), (.031, .815), (.015, .792), (.020, .774), (.030, .757), (.036, .744)], [(.015, .792), (0, .808)], [(.031, .815), (.047, .818), (.056, .842)], [(.013, .858), (.026, .848), (.033, .833)])]
    skin = Skin(TEAL, shine, crease, front, jaw, strokes(DEEP, toes, w=.0065, depth=.06, both=True), strokes(INK, arcs, w=.0048, dir=(1, 0, 0), depth=.05),
                strokes(GOLD, [[side(-.228, .497), side(-.246, .484), side(-.264, .468), side(-.280, .450)]], w=.0060, dir=(1, 0, 0), depth=.06),       # 肩前面汇过来的第二道金边
                spots(INK, [(.034, -.480, .735, .0105)], stretch=(1, 1, .7)), strokes(DEEP, browcuts, w=.0022, depth=.03, both=True), strokes(GOLD, rune, w=.0036, depth=.03, both=True, taper=False),
                strokes(DEEP, [[fr(x, z + .004*(1 - abs(x)/.028)) for x in (.028, 0, -.028)] for z in (.752, .764)], w=.0020, depth=.03),
                shade=.12)
    body = m.add(c.build('body', skin, tris=1500, face=(0, -.38, .76, .15), face_w=.80, voxel=.0088))
    face(m, body, style='bead', at=(0, -.360, .760), size=(.070, .046), gap=.0600, iris='#5fc7cf', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=TEAL)
    own_eyes(m, body, (0, -.360, .760), .0630, (.120, .070), lambda cv, s: eye(cv, s, 1.14), offset=.0066, glow=.32, dense=3.2, tex=192, n=5)
    m.add(spike('fang.L', [(.042, -.430, .698), (.044, -.438, .689), (.045, -.440, .673)], [.0076, .0064, .001], '#ffffff', 'head', segs=4, samples=2, line=.55), both=True)
    # 头上：两只金角、正中一片青色的冠、耳后两片青鳍、腮上一颗金刺、脖子背后一排金刺
    band = [gradient(GLO, axis=(0, 0, -1), lo=-.875, hi=-.835, alpha=.8)]
    m.add(spike('horn.L', [(.056, -.262, .834), (.090, -.236, .852), (.113, -.226, .876), (.112, -.234, .912)], [.031, .026, .017, .002], GOLD, 'head', segs=6, samples=5, layers=band), both=True)
    for n, pts, r in (('ear.L', [(.046, -.274, .790), (.104, -.216, .806), (.148, -.172, .838)], [.040, .027, .002]), ('fin.L', [(.048, -.266, .744), (.096, -.222, .748), (.126, -.194, .760)], [.031, .021, .002])):
        m.add(spike(n, pts, r, TEAL, 'head', samples=3), both=True)
    m.add(spike('cheek.L', [(.060, -.272, .704), (.086, -.258, .703), (.110, -.244, .706)], [.022, .017, .002], GOLD, 'head', samples=3), both=True)
    c0 = spike('crest', [(0, -.335, .846), (0, -.288, .872), (0, -.232, .904)], [.022, .025, .002], TEAL, 'head', segs=5, samples=4, layers=[gradient(DARK, axis=(0, 1, 0), lo=-.27, hi=-.23, alpha=.7)]); m.add(c0)
    rows = [((0, -.205, .866), (0, .040, .046), .021), ((0, -.170, .815), (0, .066, .030), .026), ((0, -.165, .752), (0, .070, .020), .028), ((0, -.135, .690), (0, .064, .014), .027), ((0, -.115, .632), (0, .056, .012), .025), ((0, -.095, .580), (0, .046, .014), .022)]
    for i, (p, d, r) in enumerate(rows):
        d = np.asarray(d, float); p = on_skin(body, p, d); m.add(like(spike(f'mane{i}', [p, p + d*.42, p + d], [r, r*.72, .002], GOLD, 'body', segs=4, samples=2, line=.8), body, p))
    # 尾巴：从胯上一路到尾梢一排挨着的金三角；腹面冰青、金边
    f = lambda q: tube_belly(ICELO, t, [(0, UNDER), (1, UNDER)], width=[(0, 52), (.5, 58), (1, 40)], edge=GOLD, edge_w=.0085, f1=q)
    scale = [[tuple(t.surf(q + dq, (np.cos(a + da), .0, np.sin(a + da)), 1.)[0]) for dq, da in ((-.012, .16), (0, 0), (.004, -.2))] for q, a in ((.26, .4), (.30, .75), (.33, .35), (.50, .9), (.53, .5), (.70, 1.1), (.73, .7))]
    tail = m.add(limb(body, [p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=bones, name='tail', tris=290, reach=.047, until=.20, skin=Skin(TEAL, f(.62), strokes(INK, scale, w=.0042, depth=.04, both=False), shade=.12)))
    fr = np.linspace(.03, .80, 13); S = [t.surf(q, UP, .86) for q in fr]; hip = [on_skin(body, (0, y, z), (0, .15, 1), sink=.008) for y, z in ((.215, .500), (.265, .496))]
    P = [*hip, *[a for a, _ in S]]; D = [np.array([0, .2, 1.])]*2 + [n for _, n in S]; H = np.interp(np.arange(len(P) - 1), [0, 2, 6, 9, 13], [.030, .044, .042, .026, .015])
    m.add(saw('teeth', P, D, H, H*.34 + .002, (GOLD, GHI, GLO), tail)); [p for p in m.parts if p.name == 'teeth'][0].w = {**[p for p in m.parts if p.name == 'teeth'][0].w}
    for s in (1, -1):                                                              # 前腿肘后面四颗小的
        m.add(saw(f'elbow.{"L" if s > 0 else "R"}', [(s*.121 + .016, y, z) for y, z in ((-.100, .310), (-.100, .274), (-.108, .238), (-.118, .204), (-.126, .172))], [(.55, .8, .25)]*5, [.056, .058, .052, .040], .0110, (GOLD, GHI, GLO), body))
    # 尾羽：九根软软的长羽毛，从尾梢两边散开，没有金纹
    pl = Plane((.362, -.236, .046), (-.32, -.947, 0), (.80, -.2243, .55)); fan = [((.004, .000), (.062, .090), .015, .06), ((.004, .035), (.094, .160), .020, .08), ((.003, .075), (.104, .240), .023, .08), ((.002, .110), (.074, .315), .025, .05), ((0, .130), (.018, .372), .026, 0),
           ((-.002, .100), (-.032, .345), .025, -.03), ((-.003, .070), (-.050, .270), .023, -.05), ((-.003, .035), (-.052, .185), .020, -.05), ((-.003, .005), (-.046, .110), .016, -.05)]

    def soft(kind, u, s):
        a = np.abs(s); base = mix(np.repeat(rgb('#3aa59a')[None].astype(float), len(u), 0), DARK, (smoothstep(.10, .30, s)*.65)[:, None]); base = mix(base, HI, (smoothstep(-.40, -.52, s)*smoothstep(-.86, -.72, s)*.6)[:, None])
        base = mix(base, DEEP, (smoothstep(.30, 0, u)*.5)[:, None]); return mix(base, INK, (np.maximum(smoothstep(.86, .93, a)*(u < .93), aa_mask(np.abs(s) - .05, .05)*(u < .8)*.6)*.8)[:, None])
    m.add(feathers('tuft', pl, [(0, a, b, w, k, .002 + .0016*(i % 3), 0) for i, (a, b, w, k) in enumerate(fan)], soft, [(.028, .26)], (bones[-1],), dense=.9, glow=.25, cuts=(0, .30, .62, .87)))
    # 水晶：脖子根后面一丛，高矮、方向都不一样，往后往两边歪；翅膀根底下再贴几颗小的
    six, ice = ('#fff6d2', '#fbd77c', '#e0a94c', '#ffe9a8', '#eebb58', '#c98f3c'), ('#ffffff', '#e2f5f0', '#b4d8d4', '#fbf0c8', '#d8efe9', '#a9c9c4')
    for i, (a, b, r, col, n) in enumerate((((.055, -.050, .465), (.098, .034, .735), .045, six, 6), ((.012, -.056, .490), (.020, -.004, .700), .026, ice, 5), ((.040, -.086, .480), (.064, -.060, .640), .026, ice, 5), ((-.046, -.060, .470), (-.106, .006, .650), .029, six, 5),
                                           ((.068, -.090, .470), (.092, -.070, .590), .021, six, 4), ((.086, -.040, .470), (.146, .010, .650), .027, ice, 5), ((.094, -.020, .462), (.166, .050, .590), .023, six, 5), ((-.064, -.092, .470), (-.108, -.080, .580), .018, ice, 4))):
        m.add(like(crystal(f'gem{i}', a, b, r, col, face=(.5, -.8, 0), roll=.2*i, sides=n, split=(.60, .72)), body, a))
    for i, (a, b, r, col) in enumerate((((.106, .030, .418), (.140, .098, .470), .019, six), ((.106, -.004, .418), (.134, .022, .468), .0115, ice), ((.100, .082, .406), (.130, .128, .440), .0125, ice))):
        m.add(like(crystal(f'chip{i}.L', a, b, r, col, face=(.8, -.6, 0), roll=.3, sides=4, split=(.58, .66)), body, a), both=True)
    ring = [np.array((0, -.230, .948)) + (.099*np.cos(a), .096*np.sin(a), .034*np.sin(a)) for a in np.linspace(0, 2*np.pi, 21)]
    h = _wrap_part('halo', *_tube_mesh(ring, [.0085]*21, segs=4, samples=16, round_cap=0), Skin(GOLD, gradient('#fff3a0', axis=(0, 0, 1), lo=.929, hi=.964)), bone='head'); h.loose = True; h.glow = .75; m.add(strip_decal(h, bins=8))
    wings(m)
    tex_dense(m, {'tail': .6, 'horn*': .4, 'mane*': .35, 'ear*': .35, 'fin*': .35, 'cheek*': .35, 'crest': .4, 'gem*': .6, 'chip*': .5, 'halo': .25, 'teeth': .5, 'elbow*': .4})
    return clip_tweak(m, flight(t))
