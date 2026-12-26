# 泥巴饼。一圈擀得粗粗的面皮盘在饼口，粗细不匀；土堆得高高的，石子和五棵双叶苗各朝各的方向。
from kit import *
from kit.face import VectorCanvas
from mons.piratekit import seat, trim
from mons._swim44 import X, Y, Z, P, _settle

CLAY, SHADE, SUN = '#a86d55', '#834931', '#d2937a'
RIM, TOAST, BUTTER, INK = '#c38157', '#9a5936', '#e6ab7c', '#532015'
LEAF, MINT, MOSS, VEIN = '#a1d4a4', '#c4ead0', '#79b590', '#2f6b52'
SY = .95                                                             # 前后比左右扁一点点
WALL = [(.066, 0), (.074, .115), (.098, .205), (.142, .285), (.205, .352), (.295, .394), (.420, .404), (.590, .402)]
DOME = [(.655, .378), (.714, .348), (.778, .280), (.830, .182), (.861, .085), (.870, 0)]
# 面皮一截一截的接缝（度，0 是正前方，往左手边转），长短不匀
KNOT = [-78, -29, 2, 33, 67, 108, 152, 196, 240, 282]


def dome_z(r):
    h, q = np.array(DOME).T
    return np.interp(r, q[::-1], h[::-1])


def on_dome(x, zv, pitch=14):
    """原画上看到的位置（横、高）→ 土坡上的点：从前往后找第一个看过去正好在那里的地方"""
    k = pitch*np.pi/180
    y = np.linspace(-.35, .30, 800)
    r = np.hypot(x, y/SY)
    z = dome_z(r)
    seen = z*np.cos(k)+y*np.sin(k)+.012
    ok = np.where((r < .355) & (seen >= zv))[0]
    i = ok[0] if len(ok) else np.where(r < .355, seen, -9).argmax()
    return float(x), float(y[i]), float(z[i])


def crust(m):
    """面皮：一条粗面绳绕一圈，九个鼓包往下坠，中间缓缓收细；左右两侧胖起来，前面压低，露出更多泥土"""
    ts = np.array([0, .2, .4, .6, .8])
    A, lob = [], []
    for k, (p, q) in enumerate(zip(KNOT[:-1], KNOT[1:])):
        fat = [1.02, 1.06, .96, 1.0, 1.10, .98, 1.08, .97, 1.06][k]
        for t in ts:
            A.append(np.radians(p+(q-p)*t))
            lob.append(fat*np.sin(np.pi*t)**1.2)
    A, lob = np.array(A+[A[0]+2*np.pi]), np.array(lob+[lob[0]])
    n = len(A)
    side = np.abs(np.sin(A))**5                                      # 左右两侧鼓得最高
    wave = .006*np.cos(A*2+.4)+.006*np.sin(A*5)-.016*np.cos(A)
    thin = .30*np.maximum(0, np.cos(A))**1.5+.12*np.maximum(0, -np.cos(A))      # 正面那一段擀得细，上沿不动、下沿收上来
    R0 = .402+.012*lob-.012*side+.010*thin
    r = (.044+.015*lob)*(1+.36*side)*(1-thin)
    z0 = .640+wave-(.029-.012*thin)*lob+.052*side+.047*thin
    S = np.linspace(0, 2*np.pi, 11)
    V, U = [], []
    for s in S:                                                      # 从里侧往下、往外、再往上绕一圈
        o, h = -np.cos(s), -np.sin(s)
        q = R0+r*o*1.02
        V.append(np.stack([q*np.sin(A), -q*np.cos(A)*SY, z0+r*h*(1.12+.12*side)], 1))
        U.append(np.stack([np.full(n, s/(2*np.pi)), A/(2*np.pi)], 1))
    V, U = np.concatenate(V), np.concatenate(U)
    F = [[i*n+j, i*n+j+1, (i+1)*n+j+1, (i+1)*n+j] for i in range(10) for j in range(n-1)]
    # 法线自己算：接缝两边要连着
    N = np.zeros_like(V)
    for a, b_, c, d in F:
        k = np.cross(V[c]-V[a], V[d]-V[b_])
        for i in (a, b_, c, d):
            N[i] += k
    N = N.reshape(11, n, 3)
    N[0] = N[10] = N[0]+N[10]
    N[:, 0] = N[:, -1] = N[:, 0]+N[:, -1]
    N = N.reshape(-1, 3)
    if np.sum(N*(V-(0, 0, .63))) < 0:
        N, F = -N, [q[::-1] for q in F]
    ks = np.radians(np.array(KNOT))
    rng = np.random.default_rng(6)
    marks = [(rng.uniform(-np.pi, np.pi), rng.uniform(.33, .62), rng.uniform(-.6, .6)) for _ in range(15)]
    marks += [(np.radians(d), s, g) for d, s, g in [(-14, .42, .5), (17, .50, -.4), (48, .44, .5), (-50, .47, -.5), (24, .36, .2)]]

    def dough(ctx, col):
        s, w = ctx.uv.T                                              # s：.25 正下、.5 正外、.75 正上
        x, y, z = ctx.pos.T
        a = np.arctan2(x, -y/SY)
        wrap = lambda q: (q+np.pi) % (2*np.pi)-np.pi
        near = np.min(np.abs(wrap(a[:, None]-ks[None])), 1)*.42      # 离最近一道接缝多远
        t = s+.018*np.sin(a*11)+.012*np.sin(a*23+1)
        col = mix(col, TOAST, aa_mask(np.where(s < .5, t-.375, 1), .02)[:, None])
        col = mix(col, BUTTER, (.9*aa_mask(np.maximum(np.abs(s-.665-.03*np.sin(a*7))-.026, .036-near+.03*np.sin(a*13)), .010))[:, None])
        k = np.argmin(np.abs(wrap(a[:, None]-ks[None])), 1)
        off = np.take_along_axis(wrap(a[:, None]-ks[None]), k[:, None], 1)[:, 0]*.42
        slant = np.where(k % 2 == 0, 1, -1)*(s-.36)*.16              # 接缝只在下半截掐一道斜斜的弯褶，上面还是连着的
        cut = np.abs(off-slant)-.0066*np.clip(1.15-np.abs(s-.38)/.15, 0, 1)
        col = mix(col, INK, aa_mask(np.where(np.abs(s-.38) < .17, cut, 1), .002)[:, None])
        for g, q, lean in marks:                                     # 面上的小裂口
            u, v = wrap(a-g)*.45, (s-q)*.42
            u, v = u*np.cos(lean)+v*np.sin(lean), v*np.cos(lean)-u*np.sin(lean)
            col = mix(col, '#8a4d30', aa_mask((np.hypot(u/.017, v/.0052)-1)*.0052, .002)[:, None])
        return col
    return m.add(Part('crust', V, F, n=unit(N), uv=U, bone='head', skin=Skin(RIM, dough)))


# 石子（横、高、半径、灰还是棕），位置照原画
STONES = [(-.262, .682, .040, 1), (.252, .664, .030, 1), (.012, .648, .031, 0), (-.130, .802, .030, 0), (.128, .800, .040, 0),
          (-.040, .722, .017, 1), (.060, .742, .017, 0), (-.205, .748, .018, 0), (.215, .738, .020, 1), (-.095, .640, .016, 1), (.170, .690, .015, 1)]
HOLES = [(-.318, .706, .017), (.300, .712, .019), (-.030, .690, .011), (.090, .700, .010)]


def garden(m):
    """石子和小苗"""
    back = [(-.150, .130, .038, 0), (.158, .140, .040, 0), (.020, .245, .036, 1), (-.225, .180, .026, 1), (.150, .270, .028, 1)]
    spots_ = [(*on_dome(x, h), r, g) for x, h, r, g in STONES]+[(x, y, float(dome_z(np.hypot(x, y/SY))), r, g) for x, y, r, g in back]
    for k, (x, y, z, r, g) in enumerate(spots_):
        n = 7 if r > .022 else 6
        turn = k*1.7
        a = turn+np.arange(n)*2*np.pi/n
        wob = 1+.12*np.sin(a*2+k)
        q = np.hypot(x, y)+1e-6
        up = unit(np.array([[x/q*.55*min(1, q/.2), y/q*.55*min(1, q/.2), 1]]))[0]
        e1 = unit(np.cross([[0, 1, 0]], up[None]))[0]
        e2 = np.cross(up, e1)
        V = [np.array([x, y, z])+(e1*np.cos(t)*w+e2*np.sin(t)*w*.86)*r*f+up*r*h
             for f, h in ((1.0, -.42), (1.03, .10), (.62, .56)) for t, w in zip(a, wob)]
        V.append(np.array([x, y, z])+up*r*.66)
        F = [[i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j] for i in range(2) for j in range(n)]
        F += [[2*n+j, 2*n+(j+1) % n, 3*n] for j in range(n)]
        base, top = ('#a89a8b', '#cbbfae') if g else ('#a5705a', '#cf9880')
        def stone(ctx, col, c=np.array([x, y, z]), up=up, r=r, top=top):
            q = ctx.pos-c
            lit_ = q @ unit(np.array([[-.5, -.35, .9]]))[0]
            return mix(col, top, aa_mask(.52*r-lit_, .003)[:, None])
        m.add(Part('pebble%d' % k, np.array(V), F, bone='head', skin=Skin(base, stone)))
    # 苗：（横、前后、大小、转多少度、往外歪多少、左叶长、右叶长）
    D = np.pi/180
    fx = [on_dome(-.137, .650), on_dome(.137, .646)]
    crops = [(0, .012, .96, 32, 0, .92, 1.06), (.272, .050, .74, 34, 16, .92, 1.05), (-.272, .050, .74, -31, -16, 1.05, .92),
             (fx[1][0], fx[1][1], .60, -36, 4, 1, 1), (fx[0][0], fx[0][1], .60, 38, -4, 1, 1)]
    for j, (x, y, s, turn, lean, la, lb) in enumerate(crops):
        z = float(dome_z(np.hypot(x, y/SY)))
        bone = 'crest' if j == 0 else 'head'
        tilt = np.array([np.sin(lean*D), -.12 if j > 2 else 0, np.cos(lean*D)])
        fork = np.array([x, y, z])+unit(tilt[None])[0]*(.052 if j else .040)*(.8 if j else 1)
        if j == 0:
            m.bone('crest', 'head', (x, y, z), tuple(fork+(0, 0, .09)))
        root = np.array([x, y, z-.016])
        n, V = 6, []
        for c, q in ((root, .0125), (root*.45+fork*.55, .0095), (fork+(0, 0, .004), .0105)):
            for t in np.arange(n)*2*np.pi/n:
                V.append(c+np.array([np.cos(t), np.sin(t), 0])*q*(1.15 if j == 0 else 1))
        V += [root-(0, 0, .004), fork+(0, 0, .012)]
        F = [[i*n+k, i*n+(k+1) % n, (i+1)*n+(k+1) % n, (i+1)*n+k] for i in range(2) for k in range(n)]
        F += [[(k+1) % n, k, 3*n] for k in range(n)]+[[2*n+k, 2*n+(k+1) % n, 3*n+1] for k in range(n)]
        m.add(Part('stem%d' % j, np.array(V), F, bone=bone, skin=Skin(LEAF, gradient(MOSS, lo=float(z)+.012, hi=float(z)-.01))))
        w, v = np.cos(turn*D), np.sin(turn*D)
        for q, size in ((-1, la), (1, lb)):
            out = (52 if j == 0 else 50)+(8 if (j == 1 and q > 0) or (j == 2 and q < 0) else -10 if j in (1, 2) else 0)
            d = np.array([q*np.sin(out*D)*w, q*np.sin(out*D)*v, np.cos(out*D)])
            nrm = np.array([v*.9-q*.25*w, -w*.9-q*.25*v, .55])
            leaf = Puff([(-.008, -.010), (-.040, .042), (-.043, .090), (-.014, .150), (.012, .176, 1), (.030, .128), (.040, .080), (.034, .036), (.010, -.008)],
                        at=tuple(fork), dir=tuple(d), face=tuple(nrm), size=s*size, thick=.030, rim=.007, bend=10)
            m.add(leaf.part('sprout%d%s' % (j, 'L' if q > 0 else 'R'),
                            Skin(LEAF, leaf.fill(MINT, [(-.030, .050), (-.030, .092), (-.010, .132), (-.012, .080)], alpha=.9),
                                 leaf.fill(MOSS, [(.018, .014), (.036, .044), (.040, .082), (.028, .118), (.028, .080)], alpha=.5 if j < 3 else 0),
                                 leaf.line(VEIN, [(.001, .020), (.004, .062), (.002, .100)], .0042 if j < 3 else .0048)), bone=bone, tris=112 if j == 0 else 78, voxel=.0058 if j == 0 else .0048))


def bounce(cw):
    for f in range(1,cw.span+2):
        u=(f-1)/cw.span
        t=2*np.pi*u
        p=P(cw,f)
        n=cw.name
        p('crest',(Y,12*np.sin(t)),(X,9*np.sin(2*t)))
        if n=='faint':
            continue
        p('head',(X,3*np.sin(t)))
        for side,s in [('L',1),('R',-1)]:
            if n in ('walk','run','idle'):
                p('arm.'+side,(Y,-s*(9 if n=='idle' else 18)*np.sin(t*s)),(X,5*np.cos(t)))
            if n=='hit':
                # 挨打往后缩的时候手往外甩开，别插进饼壁里
                k=np.sin(np.pi*min(1,u*1.25))**.7 if u<.8 else 0
                p('arm.'+side,(Z,s*26*k),(Y,-s*9*k),loc=(s*.022*k,-.020*k,0))
            if n in ('attack','cast','happy'):
                k=np.sin(np.pi*u)**2
                p('arm.'+side,(Z,s*(-23 if n=='attack' else 23)*k),(Y,-s*(31 if n=='happy' else 12)*k))
    def hop(u):
        if cw.name in ('walk','run'):
            return .003+(.071 if cw.name=='walk' else .131)*np.sin(np.pi*u)**2
        if cw.name=='faint' and .08<u<.86:
            return .005
        return .002+({'happy':.196,'attack':.064}.get(cw.name,0))*max(0,1-((u-.53)/.31)**2)
    _settle(cw,range(1,cw.span+2),hop)
    cw._exact_bones.add('root')


def bean_eye(side=1, size=128):
    """扁平的深棕圆眼，左上一粒米白的亮点，别的什么都没有"""
    cv = VectorCanvas(size, size, aa=4)
    cv.fill(cv.sd_ellipse(0, 0, .90, .92), INK)
    cv.fill(cv.sd_ellipse(-.27, .27, .27, .26), '#ffe9cf')
    return cv.render()


def build():
    m = Mon('mudcake', gait='hop', energy=.87, habit='look', attack_style='lunge', ear_soft=.69)
    m.bone('body', None, (0, 0, .124), (0, 0, .289))
    m.bone('head', 'body', (0, 0, .289), (0, 0, .772))
    m.bone('arm.L', 'head', (.318, -.163, .270), (.420, -.320, .310), both=True)
    m.bone('leg.L', None, (.143, -.034, .145), (.143, -.062, 0), both=True)
    dots = []
    for i in range(23):
        a = i*2.4+.74
        z = .150+.320*((i*17) % 23)/23
        if np.cos(a) > .60 and z > .22:
            continue
        dots.append((.385*np.sin(a), -.385*SY*np.cos(a), z, .011+.012*(i % 3)/2))

    def glaze(ctx, col):
        x, y, z = ctx.pos.T
        a = np.arctan2(x, -y/SY)
        # 面皮下面一道深色的荷叶影；饼底一圈暗色
        t = .505+.034*np.maximum(0, np.cos(a))-.012*np.cos(a*9+.3)-z
        col = mix(col, SHADE, (.95*aa_mask(np.where(z < .62, t, 1), .004))[:, None])
        col = mix(col, SHADE, (.70*aa_mask(z-.128-.010*np.cos(a*2), .010))[:, None])
        soil = np.where(z > .62, 1., 0.)
        return mix(col, '#9f6550', (soil*.9)[:, None])
    grit = []
    for x, h, r in HOLES:
        grit.append((*on_dome(x, h), r))
    shade = [(*on_dome(x, h-.010), r*1.22) for x, h, r, g in STONES]+[(*on_dome(q, .640), .036) for q in (-.137, .137)]
    pale = [(*on_dome(x, h), r) for x, h, r in [(-.055, .826, .020), (-.195, .800, .017), (.008, .735, .014), (-.245, .735, .010), (.080, .845, .013)]]
    pale += [(x, y, float(dome_z(np.hypot(x, y/SY))), .016) for x, y in [(.07, .21), (-.19, .20), (.24, .17), (-.03, .30)]]
    skin = Skin(CLAY, glaze, spots(SHADE, dots, both=False, stretch=(1.24, 1.3, 1.16)),
                spots(SHADE, shade, both=False, stretch=(1.15, 1.0, .85), soft=.006), spots('#6a3525', grit, both=False, ring=INK, ring_w=.0045, stretch=(1.15, 1.2, 1)),
                spots(SUN, [(-.330, -.190, .430, .017), (.224, .311, .328, .019), (.345, .150, .440, .013)], both=False, stretch=(1, 1, 1.76)),
                spots(SUN, pale, both=False, stretch=(1.35, 1.2, 1)))
    main = lathe_part('body', skin, WALL+DOME, segs=32, sy=SY, bone='head')
    h = smoothstep(.092, .262, main.v[:, 2])
    main.w = {'body': 1-h, 'head': h}
    main.bone = None
    body = m.add(main)
    face(m, body, style='bead', at=(0, -.36, .449), size=(.092, .0945), gap=.140, pupil=INK, iris='#793828',
         rim=INK, mouth=None, cheek=None, skin_col=CLAY)
    eyes_paint(m, painter=bean_eye)
    lines = [('line', [(-.075, .016), (-.057, -.004), (-.030, -.016), (0, -.020), (.030, -.016), (.057, -.004), (.075, .016)], .0100, INK)]
    for j in [-2, -1, 0, 1, 2]:
        h = -.020+.0052*j*j
        if abs(j) == 2:                                              # 两头的线脚长一点，斜着
            lines.append(('line', [(.0375*j-.004*np.sign(j), h+.026), (.0375*j+.006*np.sign(j), h-.004)], .0085, INK))
        else:
            lines.append(('line', [(.027*j, h-.016), (.031*j, h+.016)], .0068, INK))
    m.add(trim(face_draw(body, (0, -.37, .379), lines, n=9, offset=.0026)))
    for s in [-1, 1]:
        foot = lathe_part('foot.'+('L' if s == 1 else 'R'), Skin('#f9bf87', gradient('#d98f58', lo=.090, hi=.112)),
                          [(0, 0), (.008, .040), (.034, .066), (.078, .083), (.130, .080), (.190, 0)],
                          c=(.143*s, -.062), segs=13, sy=1.15, bone='leg.'+('L' if s == 1 else 'R'))
        m.add(foot)
    # 手：胳膊短短的，手掌朝前摊开，五根圆头指头
    hand = Clay(k=.016)
    up = .052
    hand.tube([(.300, -.150, .275), (.352, -.250, .262+up), (.368, -.318, .278+up)], r=[.058, .062, .064], bone='arm.L')
    hand.ell((.372, -.335, .284+up), (.080, .046, .075), bone='arm.L')
    for a, b, x, z in [(.320, .292, .268, .318), (.338, .335, .330, .424), (.380, .345, .414, .430), (.420, .322, .486, .388), (.428, .284, .492, .310)]:
        hand.tube([(a, -.338, b+up), (x, -.350, z+up)], r=[.026, .0215], bone='arm.L', k=.010)
    m.add(hand.build('arm.L', Skin(CLAY, strokes('#7a4130', [[(.360, -.40, .292+up), (.372, -.40, .284+up), (.374, -.40, .266+up)]], w=.006, depth=.05, both=False),
                                   spots(SUN, [(.388, -.382, .322+up, .010), (.334, -.372, .394+up, .008), (.412, -.372, .412+up, .008), (.476, -.372, .382+up, .008)],
                                         stretch=(1.2, 1.4, 1), both=False)),
                     tris=390, voxel=.0062, face=False, sym=False), both=True)
    crust(m)
    garden(m)
    return clip_tweak(tex_dense(m, {'sprout*': .9, 'arm*': .84, 'pebble*': .7, 'stem*': .6}), bounce)
