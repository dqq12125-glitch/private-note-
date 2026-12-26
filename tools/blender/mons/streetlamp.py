# 路灯卫士：一身有棱有阶的橙甲，头盔比脸高出一层、眉甲在两眼中间压成一个尖；头顶火山口点着灯火，背上四条火舌往两边散开
from kit import *
from mons._mon35 import eye_art
from mons._mon38 import trim_decals
from mons._mon70b_golem import Smooth, Tube, dark, flipx, group, smax
from mons._oldc import face_on, flame, lift, line_sd, panel, poly_sd, shell_plate

ORANGE, HI, LO, INK = '#f78d28', '#ffa63a', '#d0601f', '#54210f'
MID, RUST, MILK, SHADE = '#e67726', '#94503c', '#fff0d2', '#eccfae'
# 脸上露出来的浅色（正面看，右半边）、眉甲、下巴甲
FACE = [(0, .480), (.046, .482), (.062, .462), (.108, .488), (.124, .535), (.160, .572), (.166, .640), (.140, .672), (0, .672)]
BROW = [(0, .556), (.014, .558), (.030, .624), (.072, .656), (.190, .700), (.225, .742), (.150, .800), (0, .800)]
CHIN = [(0, .420), (.050, .428), (.056, .462), (.040, .484), (0, .484)]
TAIL = [(0, .195, .230), (.062, .295, .180), (.148, .378, .156), (.232, .432, .172), (.292, .462, .220), (.322, .478, .288)]


def sym(P):
    return [(-x, z) for x, z in P[::-1]] + list(P)


def plate(frame=.0085, spots=(), regs=(), **k):
    """一片橙甲：四周一圈倒角（上沿亮、下沿暗），中间平"""
    return panel(ORANGE, HI, LO, '#b04e18', frame=(frame, MID) if frame else None, spots=spots, spot=RUST, regs=regs, line_w=k.pop('line_w', .0014), **k)


def rimlit(fn, at=.66):
    """大甲片靠上沿一道亮边：只在朝前、朝外的那一面，不绕成一圈"""
    def f(s, P, cur):
        t = fn(s, P, cur); q = s.loc(P)/s.r
        side = smoothstep(.10, .45, -q[:, 1] + .45*np.abs(q[:, 0]))
        t = t + (rgb('#ffc056') - t)*(aa_mask(np.abs(q[:, 2] - at) - .045, .02)*side)[:, None]*.9
        low = q[:, 2] + .50
        t = t + (rgb('#c65a18') - t)*aa_mask(low, .02)[:, None]                                      # 甲片下沿一条厚边
        return t + (rgb(INK) - t)*aa_mask(np.abs(low) - .040, .012)[:, None]
    return f


class Facet(Smooth):
    """有折面的甲片：正面一个平面，上下左右各斜切一刀，颜色一面一个色（不是圆球）。
    r=三个半长；top=上边比中间宽几成；ch=斜切多深；spots=[((x,y,z 用半长作单位), 半径)]"""

    def __init__(self, at, r, rot=(0, 0, 0), ch=.34, top=0., spots=(), rnd=.010, front=ORANGE, soft=False):
        super().__init__(at, r, rot, p=4., rnd=rnd)
        self.top, self.spots, self.front = top, spots, front
        h = self.r; m = h.min()
        N, D, C = [], [], []

        def add(n, col, cut=0.):
            n = np.asarray(n, float); n = n/np.linalg.norm(n)
            N.append(n); D.append(float(np.abs(n)@h) - cut); C.append(col)
        add((0, -1, 0), front); add((0, 1, 0), '#e87c28')
        add((1, 0, 0), '#dc6e26'); add((-1, 0, 0), '#dc6e26'); add((0, 0, 1), '#ff9e32'); add((0, 0, -1), '#bc541c')
        c = ch*m
        add((0, -1, 1), '#ffab40', c*1.25); add((0, -1, -1), '#cc601f', c)
        for sx in (1, -1):
            add((sx, -1, 0), '#ee8227', c*1.15); add((sx, 1, 0), '#d66824', c); add((sx, 0, 1), '#fc962d', c)
        add((0, 1, 1), '#fc962d', c)
        self.N, self.D, self.C = np.array(N), np.array(D), np.array([rgb(x) for x in C])
        self.k = .5 if soft else 1.
        if soft:
            self.C = rgb(front) + (self.C - rgb(front))*.5                      # 颜色对比减半
        e = np.abs(self.R)@(h*(1 + abs(top))) + .012
        self.bbox = (self.c - e, self.c + e)

    def planes(self, P):
        q = self.loc(P).copy()
        q[..., 0] = q[..., 0]/(1 + self.top*np.clip(q[..., 2]/self.r[2], -1, 1))
        return q@self.N.T - self.D, q

    def sdf(self, P):
        v, _ = self.planes(P)
        d = v[..., 0]
        for i in range(1, v.shape[-1]):
            d = smax(d, v[..., i], self.rnd)
        return np.clip(d, -.3, .6).astype(np.float32)

    def paint(self, P, cur):
        v, q = self.planes(P); o = np.argsort(v, -1); i0, i1 = o[:, -1], o[:, -2]; j = np.arange(len(v))
        t = self.C[i0].astype(float); gap = v[j, i0] - v[j, i1]
        lit = np.isin(i0, (0, 6)) & np.isin(i1, (0, 6))
        t = t + (rgb('#ffc560') - t)*(aa_mask(gap - .0050, .0016)*lit*self.k)[:, None]                                   # 正面和上斜面之间一道亮棱
        low = np.isin(i0, (0, 7)) & np.isin(i1, (0, 7))
        t = t + (rgb('#b4521c') - t)*(aa_mask(gap - .0050, .0016)*low*self.k)[:, None]
        for d, rad in self.spots:
            a = np.asarray(d, float)*self.r
            k = self.N@a; a = a*min(1., float(np.min(self.D[k > 1e-6]/k[k > 1e-6])))                       # 斑点落在切过的表面上
            t = t + (rgb(RUST) - t)*aa_mask(np.linalg.norm(q - a, axis=1) - rad, .0018)[:, None]
        return t


def under(col=LO, **k):
    return panel(col, MID, '#b04e18', INK, **k)


def tongue(m, i, at, tip, w, curl=1.):
    """背上一条火舌：根宽，中段往外鼓，尖往上卷；旁边带一条小的。面朝斜前方，正面、侧面、背面都看得见一团火"""
    at, tip = np.asarray(at, float), np.asarray(tip, float); d = tip - at; L = np.linalg.norm(d); s = np.sign(d[0]) or 1.
    c = curl*s; J = lambda P: [(x*c*L, y*L) for x, y in P]
    flame(m, f'fire{i}', at, d, (.60*s, -.80, .10), [(J([(0, -.10), (.13, .22), (.10, .52), (-.06, .78), (0, 1.0)]), [w*.86, w, w*.72, w*.36, .002]),
                                                      (J([(.10, .02), (.34, .26), (.36, .48), (.28, .66)]), [w*.5, w*.56, w*.34, .002])], thick=.62, n=5, ring=5, res=48)


def build():
    m = Mon('streetlamp', gait='stomp', energy=.93, heaviness=1.18, plant=True, punch=True,
            arms_wide=True, attack_style='swipe', habit='look', tail_wag=.51, ear_soft=.42)
    m.bone('body', None, (0, .02, .200), (0, -.018, .505))
    m.bone('head', 'body', (0, -.120, .470), (0, -.200, .792))
    m.bone('arm.L', 'body', (.245, -.050, .510), (.296, -.207, .260), both=True)
    m.bone('leg.L', None, (.152, .005, .245), (.194, -.04, 0), both=True)
    m.bone('tail1', 'body', TAIL[0], TAIL[3])
    m.bone('tail2', 'tail1', TAIL[3], TAIL[5])
    m.bone('ear.L', 'head', (0, -.235, .798), (0, -.235, 1.008))
    two = lambda at, r, rot=(0, 0, 0), **k: [Smooth(at, r, rot, **k), Smooth((-at[0], at[1], at[2]), r, (rot[0], -rot[1], -rot[2]), **k)]
    # ---- 身子：胸前两块斜切的大甲、三层肚甲、背上一层压一层 ----

    chest = [Facet((0, -.128, .412), (.170, .104, .078), top=.24, ch=.40)]
    belly = [Facet((0, -.126, .312), (.138, .096, .038), ch=.50, top=.10, soft=True), Facet((0, -.110, .252), (.126, .094, .036), ch=.50, top=.10, soft=True),
             Facet((0, -.090, .196), (.108, .090, .032), ch=.50, top=.10, soft=True)]
    bk = [Facet((0, .050, .560), (.138, .130, .070), (14, 0, 0), ch=.55, top=-.20, spots=(((.55, .5, 1), .020), ((-.6, .1, 1), .017), ((-.2, .8, 1), .013))),
          Facet((0, .085, .442), (.170, .150, .066), (8, 0, 0), ch=.55, spots=(((1, .2, .3), .020), ((-1, -.3, .1), .018), ((.6, 1, .2), .015))),
          Facet((0, .065, .318), (.156, .156, .060), ch=.55)]
    core = [dark((0, -.02, .38), (.11, .11, .19), INK), dark((0, -.10, .490), (.09, .08, .045), INK)]
    sh = Facet((.262, -.078, .522), (.096, .112, .076), (0, 24, -6), ch=.60,
               spots=(((.1, -1, .45), .022), ((.65, -1, -.1), .015), ((-.45, -1, .1), .011), ((.9, -.3, .7), .020), ((1, .5, 0), .015), ((.2, .3, 1), .016)))
    group(m, 'body', chest + belly + bk, bone='body', tris=708, near=[sh, flipx(sh)], ink='#b04c1a', core=core, seam_w=.0060, shade=.15)
    # ---- 胳膊：肩甲、上臂、前臂甲（腕口一圈）、拳头 ----
    upper = Smooth((.282, -.040, .440), (.044, .050, .058), p=2.4, paint=under('#a8481a'))
    fore = Facet((.306, -.084, .340), (.078, .112, .078), (34, 0, 6), ch=.52,
                 spots=(((.3, -.3, 1), .019), ((1, .2, .5), .016), ((1, -.5, -.1), .011), ((-.1, .4, 1), .012), ((1, .7, 0), .010)))
    fist = Facet((.296, -.198, .260), (.060, .054, .060), (18, 0, 0), ch=.50)
    fing = [Facet((.260 + .036*i, -.236 + .006*abs(i - 1), .250), (.0192, .027, .040), (14, 0, 0), ch=.50, rnd=.005) for i in range(3)]
    thumb = Facet((.240, -.202, .294), (.024, .032, .022), (0, 20, 0), ch=.50, rnd=.005)
    group(m, 'arm.L', [sh, upper, fore, fist] + fing + [thumb], bone='arm.L', tris=335, near=chest[:1], ink='#9c4218', both=True, seam_w=.0068, shade=.15, voxel=.0085)
    # ---- 腿：大腿、护膝、小腿、鞋头四截，中间都收一下 ----
    thigh = Facet((.152, .004, .230), (.076, .082, .054), (0, -10, 0), ch=.48)
    knee = Facet((.194, -.088, .166), (.044, .030, .040), (0, 0, 8), ch=.55, front='#fb952c')
    shin = Facet((.196, .010, .090), (.082, .084, .058), top=-.12, ch=.46)
    toe = Facet((.196, -.054, .036), (.078, .090, .036), ch=.55, top=-.14)
    gapf = Smooth((.178, .008, .160), (.044, .050, .050), p=2.2, paint=under('#6a3218'))
    group(m, 'leg.L', [thigh, knee, shin, toe, gapf], bone='leg.L', tris=270, near=belly + bk[6:], ink='#9c4218', both=True, seam_w=.0068, shade=.15, voxel=.0085)
    # ---- 尾巴：四节，一节比一节细，前一节的边盖住后一节的根 ----
    T = catmull(np.asarray(TAIL, float), 41)
    seg = lambda i, j, r0, r1, sp=(): Tube([tuple(T[k]) for k in np.linspace(i, j, 4).astype(int)], [r0, (r0 + r1)/2, r1], None)
    ringp = lambda sp: panel(ORANGE, HI, LO, INK, spots=sp, spot=RUST, up=(.35, -.25), line_w=.0014)
    ts = [seg(0, 12, .086, .080), seg(13, 22, .064, .062), seg(23, 31, .048, .046), seg(32, 40, .034, .010)]
    for t, sp in zip(ts, ([((.6, -.2, 1), .019), ((.9, .3, .3), .016), ((-.5, .2, 1), .018), ((.1, .5, 1), .014)], [((.5, -.3, 1), .017), ((.9, .3, .4), .013), ((-.4, .4, 1), .015)], [((.6, 0, 1), .014), ((-.3, .4, 1), .011)], [((.5, 0, 1), .008)])):
        t.r = (t.bbox[1] - t.bbox[0])/2; t.R = np.eye(3); t.p = 2.2; t.loc = lambda P, t=t: np.asarray(P, float) - t.c; t._paint = ringp(sp)
        t.surface = lambda d, c=None, t=t: Tube.surface(t, d, t.P[18])
    group(m, 'tail', ts, bones={0: 'tail1', 1: 'tail1', 2: 'tail2', 3: 'tail2'}, tris=220, ink=INK, near=bk[6:], seam_w=.0095, shade=.15, voxel=.0080)

    # ---- 头：里面一颗浅色的脸，外面扣一层头盔；眉甲、下巴甲再高一层 ----
    skull = Smooth((0, -.256, .642), (.156, .162, .136), p=2.15); jaw = Smooth((0, -.272, .522), (.132, .130, .086), p=2.3)
    base = lambda P: smax(np.minimum(np.asarray(skull.sdf(P), float), np.asarray(jaw.sdf(P), float)), -.402 - np.asarray(P, float)[..., 1], .040)
    box = ((-.20, -.45, .41), (.20, -.05, .80)); hc = (0, -.25, .61)
    FS, BS, CS = sym([(x*1.10, .575 + (z - .575)*1.06) for x, z in FACE]), sym(BROW), sym(CHIN)
    arc = lambda P: .200*np.arctan2(P[..., 0], -(P[..., 1] + .205))                                          # 从正中往旁边走了多远（贴着头）
    hole = lambda P: poly_sd(arc(P), P[..., 2], FS)                                  # 脸露出来的洞
    def crater(P):
        # 火山口外面一圈焦褐色，正前方往眉心淌下来一道
        a = np.arctan2(P[:, 0], -(P[:, 1] + .235))
        return np.maximum(np.hypot(P[:, 0], P[:, 1] + .235) - .122 - .010*np.cos(a*5 + .6) - .050*np.exp(-((a + .12)/.26)**2), .690 - P[:, 2])


    def helmet(s, P, cur):
        t = np.repeat(rgb(ORANGE)[None].astype(float), len(P), 0)
        k = P[:, 2]
        t = t + (rgb(HI) - t)*aa_mask(.700 - k, .02)[:, None]*.7
        low = np.maximum(k - .500 - .30*(P[:, 1] + .25), -1)
        t = t + (rgb(LO) - t)*aa_mask(low, .0016)[:, None]
        rim = np.abs(poly_sd(arc(P), P[:, 2], FS))
        t = t + (rgb(HI) - t)*aa_mask(rim - .0120, .0014)[:, None]                                            # 盔沿一圈亮边，最里面一道深线
        t = t + (rgb(INK) - t)*aa_mask(np.minimum(rim - .0046, np.minimum(np.abs(poly_sd(arc(P), P[:, 2], BS)), np.abs(poly_sd(arc(P), P[:, 2], CS))) - .0050), .0014)[:, None]
        ridge = np.where(P[:, 1] > -.14, np.abs(P[:, 1] + .100 + .35*(k - .62)) - .0016, 1.)
        t = t + (rgb('#b04e18') - t)*aa_mask(ridge, .0014)[:, None]
        for c, w in (((.060, .11, .690), .014), ((.105, .06, .640), .011), ((-.070, .10, .670), .013), ((-.030, .12, .735), .010), ((.020, .12, .620), .012)):
            q = P - np.array([c[0], -.248 + c[1] + .04, c[2]])
            t = t + (rgb(RUST) - t)*(aa_mask(np.hypot(q[:, 0], q[:, 2]) - w, .002)*(P[:, 1] > -.16))[:, None]
        d = crater(P); t = t + (rgb('#7a4334') - t)*aa_mask(d, .0016)[:, None]
        return t + (rgb(INK) - t)*aa_mask(np.abs(d) - .0022, .0014)[:, None]

    def brow(s, P, cur):
        t = np.repeat(rgb(ORANGE)[None].astype(float), len(P), 0); x, z = arc(P), P[:, 2]
        low = np.interp(np.abs(x), [b[0] for b in BROW[:5]], [b[1] for b in BROW[:5]])
        t = t + (rgb(LO) - t)*aa_mask(z - low - .015, .0014)[:, None]                                          # 眉甲下沿的厚度
        t = t + (rgb(HI) - t)*aa_mask(np.abs(z - low - .019) - .0030, .0014)[:, None]
        for (a, b, w, e) in ((-.020, .640, .0095, 1.25), (.044, .665, .0105, 1.4), (-.052, .682, .0100, 1.3), (.080, .700, .0085, 1.2), (.012, .612, .0060, 1.), (-.075, .720, .0070, 1.2)):
            t = t + (rgb(RUST) - t)*aa_mask(np.hypot(x - a, (z - b)/e) - w, .0016)[:, None]
        d = crater(P); t = t + (rgb('#7a4334') - t)*aa_mask(d, .0016)[:, None]
        return t + (rgb(INK) - t)*aa_mask(np.minimum(np.abs(d) - .0022, -poly_sd(x, z, BS) - .0040), .0014)[:, None]            # 眉甲四周一道深线

    def skin(s, P, cur):
        y, z = P[:, 1], P[:, 2]; x = arc(P); t = np.repeat(rgb(MILK)[None].astype(float), len(P), 0); ring = aa_mask(-hole(P) - .0065, .0014)
        low = np.interp(np.abs(x), [b[0] for b in BROW[:5]], [b[1] for b in BROW[:5]])
        t = t + (rgb(SHADE) - t)*aa_mask(low - .016 - z, .002)[:, None]                                         # 眉甲投在脸上的影子
        t = t + (rgb(SHADE) - t)*aa_mask(.146 - np.abs(x), .002)[:, None]
        m1 = aa_mask(line_sd(x, z, [(-.050, .527), (-.026, .518), (.006, .515), (.038, .523), (.062, .539)], .0036), .0014)
        m1 = np.maximum(m1, aa_mask(line_sd(x, z, [(.055, .545), (.064, .540), (.070, .532)], .0030), .0014))*(y < -.25)
        return t + (rgb(INK) - t)*np.maximum(m1, ring)[:, None]
    face0 = shell_plate(base, 0., lambda P: np.full(np.shape(P)[:-1], -1.), hc, box, skin)
    hel = shell_plate(base, .013, lambda P: -hole(P), hc, box, helmet)
    brw = shell_plate(base, .019, lambda P: poly_sd(arc(P), P[..., 2], BS), hc, box, brow)
    chn = shell_plate(base, .023, lambda P: poly_sd(arc(P), P[..., 2], CS), hc, box,
                      lambda s, P, cur: mix(plate(0, up=(-.55, -.86))(s, P, cur), INK, aa_mask(-poly_sd(arc(P), P[:, 2], CS) - .0040, .0014)[:, None]))
    group(m, 'head', [face0, hel, brw, chn], bone='head', tris=1080, ink=INK, voxel=.0062, dense=1.25, seam_w=.0062, shade=.15)
    eye = lambda cv, s: eye_art(cv, s, .0265, .0345, sclera='#4a1d10', ink='#4a1d10', iris='#4a1d10', ir=(.0255, .0335), pupil='#2f100a', pr=(.018, .024), low='#a35a3c', rim=.0,
                                hl=((-.34, .40, .42, .34),))
    face_on(m, [face0], eye, MILK, INK, z=.592, gap=.068, size=(.060, .076), y=-.41)
    # 耳朵：竖着的圆头硬壳，里面凹下去、深色
    e = Puff([(-.052, -.010), (-.070, .070), (-.064, .140), (-.034, .192), (.012, .204), (.052, .172), (.068, .100), (.050, -.006)],
             at=(.164, -.228, .545), dir=(.20, .03, 1), face=(.74, -.67, -.05), thick=.058, rim=.016, cup=.22, size=1.)
    m.add(e.part('shell.L', Skin(ORANGE, e.edge(HI, .010), e.fill(INK, [(-.028, .030), (-.034, .090), (-.026, .148), (.000, .176), (.022, .150), (.030, .090), (.024, .030)], sides='front'),
                                 e.fill(LO, [(-.022, .036), (-.028, .090), (-.021, .142), (.000, .167), (.017, .145), (.024, .090), (.018, .036)], sides='front'),
                                 e.fill(INK, [(-.008, .040), (-.014, .090), (-.006, .128), (.008, .120), (.014, .080), (.010, .040)], sides='front'), shade=.2), bone='head', tris=100), both=True)
    # 头顶火山口 + 灯火
    m.add(lathe_part('base', Skin('#8a4c3b', band_layer(INK, (0, 0, 1), [(.8075, .8150)])),
                     [(.758, 0), (.764, .112), (.794, .104), (.822, .084), (.826, .068), (.806, .056), (.803, 0)], segs=10, c=(0, -.235), bone='head'))
    H = [([(0, -.02), (-.004, .05), (-.012, .11), (.010, .165), (.016, .222)], [.052, .066, .050, .024, .002]), ([(-.030, .03), (-.060, .07), (-.056, .115), (-.066, .158)], [.034, .034, .020, .002]),
         ([(.034, .03), (.064, .06), (.066, .09), (.080, .122)], [.034, .032, .018, .002])]
    flame(m, 'flame', (-.022, -.250, .798), (0, 0, 1), (.30, -1, 0), H, bone='ear.L', thick=.80, n=6, ring=5, core_w=.62, core_l=.80, res=80, dense=.8)
    # 背上的火舌：左右各往外散，越往下越往后躺
    tongue(m, 0, (-.030, .085, .655), (-.056, .135, .835), .040, -1)
    tongue(m, 1, (.040, .130, .640), (.092, .205, .915), .064, 1)
    tongue(m, 2, (.050, .200, .590), (.225, .350, .885), .074, 1)
    tongue(m, 3, (-.050, .200, .570), (-.160, .335, .800), .062, 1)
    tongue(m, 4, (.070, .235, .485), (.240, .450, .690), .066, 1)
    tongue(m, 5, (-.045, .235, .455), (-.120, .425, .575), .050, 1)
    trim_decals(m)

    def glance(cw):
        # 原画的脸比身子多朝外转一点：待机开头往那边看一眼
        if cw.name == 'hit': lift(cw, 'tail1', [((1, 0, 0), 1)], group=('tail1', 'tail2'), pad=.012, most=44)      # 往后仰的时候尾巴跟着翘起来，不钻地
        if cw.name != 'idle': return
        for f in range(1, cw.span + 2):
            k = float(smoothstep(4, 13, f)*(1 - smoothstep(34, 46, f)))
            if k > 0: add_turn(cw, 'head', f, (0, 0, 1), 6*k)
    return clip_tweak(m, glance)
