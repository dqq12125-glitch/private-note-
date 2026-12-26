# 车轮虫：立着的半个蛋壳往前倾，肩上扣一片带厚边的前甲、下面两片鞘翅收到后轮中间；四只轮子各绕自己的轴转，两对短手分开挥动。
from kit import *
from mons.rollbug import head_part, eye, lift, straighten, INK, ICE, GOLD
from mons._ride43 import tidy
from mons._mon70b_uv import flatten

IRON, SHADE, LITE, FLANK = '#7b8a92', '#5c6b74', '#a3b4bc', '#74787a'
AXLES = [('fl', -.136), ('bl', .136)]
HUB, TYRE = .2170, .0965


def rod(m, name, p, r, b, sk, segs=8, both=True, dense=1., line=1., ref=(0, 0, 1)):
    """手臂、腿、爪子：一圈一圈直接连起来；头尾半径写 0 就收成一个点（省面，断口不露平头）"""
    P = np.asarray(p, float); n = len(P)
    T = unit(np.gradient(P, axis=0)); V, F, U, rows = [], [], [], []
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; L /= L[-1]
    for i in range(n):
        if r[i] < 1e-5:
            rows.append([len(V)]); V.append(P[i]); U.append((L[i], 0)); continue
        x = unit(np.cross(T[i], ref)); y = np.cross(T[i], x)
        a = np.arange(segs)*2*np.pi/segs
        rows.append(list(range(len(V), len(V)+segs)))
        V += list(P[i]+r[i]*(np.cos(a)[:, None]*x+np.sin(a)[:, None]*y)); U += [(L[i], q/segs) for q in range(segs)]
    for A, B in zip(rows[:-1], rows[1:]):
        for k in range(segs):
            k1 = (k+1) % segs
            if len(A) == 1: F.append([A[0], B[k1], B[k]])
            elif len(B) == 1: F.append([A[k], A[k1], B[0]])
            else: F.append([A[k], A[k1], B[k1], B[k]])
    for A, q in ((rows[0], P[0]), (rows[-1], P[-1])):
        if len(A) > 1:
            V.append(q); U.append((float(A is rows[-1]), 0)); c = len(V)-1
            F += [[c, A[(k+1) % segs], A[k]] if A is rows[0] else [c, A[k], A[(k+1) % segs]] for k in range(segs)]
    V = np.array(V); o = V-V.mean(0)                                                      # 按体积正负判断里外，翻了就整个掉头
    if sum(o[t[0]]@np.cross(o[t[i]], o[t[i+1]]) for t in F for i in range(1, len(t)-1)) < 0:
        F = [t[::-1] for t in F]
    part = Part(name, V, F, sk, bone=b, uv=np.array(U, float), dense=dense, line=line)
    m.add(part, both=both)
    return part


def seg_leaf(pos, a, b, w):
    """a→b 一片两头尖的叶子：负数在里面"""
    a, b = np.asarray(a, float), np.asarray(b, float); e = b-a
    t = np.clip((pos-a)@e/(e@e), 0, 1)
    return np.linalg.norm(pos-a-t[:, None]*e, axis=1)-w*np.sin(np.pi*np.clip(t, .04, .96))**.65


def face_open(m):
    k, y, z = .885, -.146, .684
    head, at = head_part(m, y, z, k, 700, .006)
    head.skin.base = rgb('#7d929d')                                   # 原画这一阶的头比滚轮虫深一档
    face(m, head, style='bead', at=at(0, -.20, .028), size=(.108*k, .134*k), gap=.112*k, tilt=15,
         iris=INK, pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=IRON)
    eyes_paint(m, painter=eye)
    for p in m.parts:
        if p.name.startswith('eye.'):
            p.v -= .0023*p.n
    up = [(-.093, .022), (-.052, .003), (0, -.003), (.055, .006), (.092, .026)]
    lo = [up[-1], (.064, -.020), (.022, -.046), (-.018, -.051), (-.062, -.027), up[0]]
    shapes = [('fill', dense_poly(up+lo[1:-1], .005), '#6d2c2e'),
              ('fill', dense_poly([(-.040, -.038), (-.020, -.025), (.012, -.018), (.046, -.021), (.014, -.043), (-.018, -.047)], .006), '#f08a80'),
              ('line', up, .0062, INK), ('line', lo, .0062, INK)]
    for s in (-1, 1):
        shapes.append(('line', [(s*.082, .029), (s*.094, .028), (s*.102, .018)], .0052, INK))
    m.add(face_draw(head, at(0, -.234, -.091), shapes, n=9, offset=.0017))
    # 触角：下半截细而直，到胳膊肘一样的节再往外折，上半截是深色的扁棒
    p = [(.062, -.176, .824), (.081, -.194, .862), (.101, -.211, .898), (.107, -.217, .908), (.130, -.239, .928), (.155, -.263, .946), (.177, -.284, .958), (.190, -.297, .964), (.195, -.302, .966)]
    m.bone('ear.L', 'head', p[0], p[-1], both=True)

    def tone(ctx, col):
        u = ctx.uv[:, 0]
        col = mix(col, '#6a7880', aa_mask(.50-u, .01)[:, None])
        return mix(col, INK, aa_mask(abs(u-.50)-.008, .008)[:, None])
    q = rod(m, 'feel.L', p, [.0105, .0090, .0088, .0118, .0170, .0202, .0186, .0100, 0], 'ear.L', Skin(LITE, tone), segs=8, both=False)
    m.parts.remove(q); m.add(strip_decal(q, bins=32), both=True)
    return head


def wheels(m):
    for j, y0 in AXLES:
        b = 'leg.'+j
        hub = (HUB, y0, TYRE)
        m.bone(b, None, hub, (HUB+.03, y0, TYRE), both=True)

        def tread(ctx, col, y0=y0):
            x, y, z = ctx.pos.T
            a = np.arctan2(z-TYRE, y-y0)
            r = np.hypot(z-TYRE, y-y0)
            w = x-HUB
            side = r < TYRE*.905
            # 轮面：外圈一道亮环，里面是黑洞，六根辐条，中间轴帽
            hole = np.maximum(.020-r, r-.064)
            c1 = mix(col*0+rgb('#a9b4b8'), '#3a3230', aa_mask(hole, .002)[:, None])
            sp = np.abs(((a+np.pi/6) % (np.pi/3))-np.pi/6)*r
            c1 = mix(c1, '#97a4a9', aa_mask(np.maximum(sp-.0085, hole), .0018)[:, None])
            c1 = mix(c1, '#7d8a90', aa_mask(np.maximum(r-.020, 0*r-1), .0018)[:, None])
            ink = np.minimum.reduce([abs(r-.020)-.0024, abs(r-.064)-.0026, np.maximum(abs(sp-.0085)-.0016, hole)])
            c1 = mix(c1, INK, aa_mask(ink, .0014)[:, None])
            # 胎面：一块一块的人字纹，亮暗相间
            n = 11
            t = a*n/(2*np.pi)+.32*np.abs(w)/.040
            f = np.abs(t-np.round(t))*2*np.pi*r/n
            c2 = mix(col*0+rgb('#6a767c'), '#8d9aa0', smoothstep(.10, .30, t-np.floor(t))[:, None]*.7)
            c2 = mix(c2, INK, aa_mask(f-.0032, .0016)[:, None])
            out = np.where(side[:, None], c1, c2)
            return mix(out, INK, aa_mask(abs(r-TYRE*.905)-.0022, .0014)[:, None])
        p = lathe_part('wheel.'+j, Skin('#a9b4b8', tread), [(-.041, TYRE*.86), (-.034, TYRE), (.034, TYRE), (.041, TYRE*.86)],
                       segs=18, bone=b)
        p.v = p.v[:, [2, 0, 1]]+hub
        m.add(p, both=True)
        # 圆胯 + 一根支架，伸到轮子里侧的轴上
        s = 1 if y0 > 0 else -1
        hip = Skin(IRON, lambda ctx, col, s=s: mix(col, LITE, (aa_mask(np.hypot((ctx.pos[:, 1]-s*.050+.012)/.022, (ctx.pos[:, 2]-.262)/.030)-1, .12)*.8)[:, None]))
        rod(m, 'hip.'+j, [(.130, s*.046, .300), (.141, s*.052, .280), (.152, s*.059, .240), (.1550, s*.066, .210), (.1555, s*.070, .190)], [0, .036, .043, .032, 0], 'body', hip, segs=8)
        rod(m, 'fork.'+j, [(.1530, s*.066, .232), (.1545, s*.106, .150), (.1555, y0*1.01, TYRE-.002), (.1555, y0*1.05, TYRE-.022)], [.026, .025, .0225, 0], 'body', Skin(IRON, root(SHADE, end=.35)), segs=7)


def motion(cw):
    if cw.name == 'faint':
        return
    for f in range(1, cw.span+2):
        u = (f-1)/cw.span
        t = u*2*np.pi
        fast = cw.name == 'run'
        a = 0
        if cw.name in ('walk', 'run'):
            a = t*(2 if fast else 1)
            cw.set(f, 'root', loc=(0, 0, .0016), rot=[])                     # 轮子是十八边形，滚起来棱角会低一点点
            cw.set(f, 'body', rot=[((1, 0, 0), (.120 if fast else .032)+.026*np.sin(2*t))],
                   loc=(.005*np.sin(t), 0, .005*np.sin(2*t)), scale=1)
        elif cw.name == 'attack':
            a = np.interp(u, [0, .3, .52, .63, 1], [0, -1, 3.82, 3.55, 0])
            cw.set(f, 'body', rot=[((1, 0, 0), a*.04)], scale=1)
            cw.set(f, 'head', rot=[((1, 0, 0), -.02*a)])
        elif cw.name in ('happy', 'cast', 'hit'):
            cw.set(f, 'body', rot=[((1, 0, 0), -.085*np.sin(np.pi*u))], scale=1)
        for j, y in AXLES:
            for side in 'lr':
                cw.set(f, 'leg.'+j[0]+side, loc=(0, 0, 0), rot=[((1, 0, 0), a)], scale=1)
        for s, side in [(1, 'L'), (-1, 'R')]:
            for i, key in enumerate(['arm.', 'hand.']):
                b = key+side
                v = np.sin(t+i*np.pi)*s
                # 下面那对手正好在前轮上方：只许往上抬，不许往下压
                low = i == 1
                swing = {'idle': .075*v, 'walk': (.13*v-.10 if low else .23*v), 'run': (.20*v-.24 if low else .36*v+.10),
                         'attack': -abs(a)*.13 if low else -a*.16,
                         'happy': -.86*np.sin(np.pi*u), 'cast': -.68*np.sin(np.pi*u), 'hit': (-.25 if low else .39)*np.sin(np.pi*u)}[cw.name]
                cw.set(f, b, rot=[((1, 0, 0), swing), ((0, 1, 0), -s*abs(swing)*.29)])
    tidy(cw, tol=(.001, .004, .003))


# ---------- 背壳：横着一道一道的弧，从前沿排到壳尖。mid = 弧顶（正中）(y, z)，rim = 弧脚（边上）(x, y, z) ----------
PLATE_MID = [(-.020, .774), (.044, .780), (.112, .750), (.170, .706), (.217, .652), (.253, .592)]
PLATE_RIM = [(.170, -.014, .612), (.184, .010, .590), (.196, .034, .567), (.206, .058, .545), (.213, .079, .527), (.217, .098, .510)]
WING_MID = [(.200, .650), (.247, .590), (.281, .520), (.298, .440), (.291, .360), (.265, .287), (.224, .228), (.160, .176)]
WING_RIM = [(.206, .084, .530), (.215, .100, .490), (.219, .118, .435), (.214, .130, .380), (.197, .138, .325), (.166, .142, .272), (.116, .142, .222), (.048, .130, .184)]
COLS = np.radians([-90, -78, -72, -55, -37, -18, 0, 18, 37, 55, 72, 78, 90])


def arcs(mid, rim, n, full=1.):
    """两组控制点插成 n 行，每行 13 个点"""
    M, R = catmull(np.array(mid, float), n), catmull(np.array(rim, float), n)
    R = R*(1.045, 1, 1); M = M+(.008, 0)
    s, c = np.sin(COLS), np.abs(np.cos(COLS))**.94
    out = np.zeros((n, len(COLS), 3))
    out[..., 0] = R[:, :1]*np.sign(s)*np.abs(s)**.96
    out[..., 1] = R[:, 1:2]+(M[:, :1]-R[:, 1:2])*c
    out[..., 2] = R[:, 2:3]+(M[:, 1:2]-R[:, 2:3])*c
    return out


def smooth_n(p):
    n = np.zeros_like(p.v)
    for t in p.f:
        q = p.v[t]
        c = np.cross(q[1]-q[0], q[2]-q[0])+(np.cross(q[2]-q[0], q[3]-q[0]) if len(t) > 3 else 0)
        n[t] += c
    return unit(n+1e-12)


def sheet(name, G, lift, skin, core, tuck=.024, dense=1.2):
    """一片弧面加厚度：四周翻进去一圈，再收到里面一点（藏在身子里）"""
    H, W = G.shape[:2]
    du, dv = np.gradient(G, axis=1), np.gradient(G, axis=0)
    N = unit(np.cross(du, dv))
    if (N[H//2, W//2]@(0, 1, .3)) < 0:
        N = -N
    P = G+N*lift[..., None]
    ids = np.arange(H*W).reshape(H, W)
    F = []
    for i in range(H-1):
        for j in range(W-1):
            F.append([ids[i, j], ids[i, j+1], ids[i+1, j+1], ids[i+1, j]])
    loop = list(ids[0, ::-1])+list(ids[1:, 0])+list(ids[-1, 1:])+list(ids[-2:0:-1, -1])
    A = P.reshape(-1, 3); core = np.asarray(core, float)
    L = A[loop]; nn = N.reshape(-1, 3)[loop]; k = len(loop)
    tk = np.minimum(tuck, .30*np.repeat(abs(G[..., 0]).max(1), W)[loop])[:, None]            # 壳尖那儿窄，翻边也跟着收
    I = L-nn*tk+unit(core-L)*tk*.6
    V = np.vstack([A, I, core[None]])
    b, c = len(A), len(V)-1
    for i in range(k):
        i1 = (i+1) % k
        F.append([loop[i], loop[i1], b+i1, b+i]); F.append([b+i, b+i1, c])
    # 绕向统一朝外
    f0 = F[(H//2)*(W-1)+W//2]; q = V[f0]
    if np.cross(q[1]-q[0], q[2]-q[0])@N[H//2, W//2] < 0:
        F = [t[::-1] for t in F]
    uv = np.zeros((len(V), 2))
    uv[:H*W, 0] = np.tile(np.degrees(COLS)/180+.5, H); uv[:H*W, 1] = np.repeat(np.linspace(0, 1, H), W)
    uv[b:b+k] = uv[loop]; uv[b:b+k, 0] += 10; uv[-1] = 20                 # 翻进去的那一圈涂深色，就是片与片之间的描线
    p = Part(name, V, F, skin, bone='body', uv=uv, dense=dense)
    p.n = smooth_n(p)
    flatten(p)
    return p


def edge_tone(col, u):
    """壳边的厚度：外面一道描线、中间一条亮边、里面一道描线，再往里是深灰"""
    col = mix(col, INK, smoothstep(1.2, 1.8, u)[:, None])
    col = mix(col, '#8f9fa9', smoothstep(2.6, 3.2, u)[:, None])
    col = mix(col, INK, smoothstep(8.6, 9.3, u)[:, None])
    return mix(col, '#4a555d', smoothstep(11.2, 11.8, u)[:, None])


def shell(m):
    def base_tone(ctx, col):
        n = ctx.nrm
        col = mix(col, '#687b85', .8)
        col = mix(col, LITE, (smoothstep(.55, .95, n@unit(np.array([.35, .10, .92])))*.55)[:, None])
        return mix(col, SHADE, (smoothstep(.05, -.45, n[:, 2]-.10)*.7)[:, None])

    def mark(G, a, b, w, size):
        # 片上从背后看过去正好在 a、b 两点 (x, z) 的地方，换成片自己的 (u, v) 坐标来画，垫多厚都不会偏
        k = np.linspace(0, 1, 90)
        g = np.stack([[np.interp(k, np.degrees(COLS)/180+.5, G[i, :, c]) for c in (0, 2)] for i in range(len(G))])
        g = np.stack([[np.interp(k, np.linspace(0, 1, len(G)), g[:, c, q]) for q in range(90)] for c in (0, 1)])

        def spot(p):
            q, r = np.unravel_index(np.argmin((g[0]-p[0])**2+(g[1]-p[1])**2), g[0].shape)
            return np.array([k[q]*size[0], k[r]*size[1]])
        A, B = spot(a), spot(b)

        def f(ctx, col):
            u, v = ctx.uv.T
            p = np.stack([(.5+abs(u-.5))*size[0], v*size[1]], 1)
            return mix(col, GOLD, np.where(u < 1.01, aa_mask(seg_leaf(p, A, B, w), .002), 0)[:, None])
        return f
    W = len(COLS)
    G1 = arcs(WING_MID, WING_RIM, 10)
    G2 = arcs(PLATE_MID, PLATE_RIM, 8)
    G2[1] = G2[0]*.35+G2[1]*.65
    up, low = mark(G2, (.139, .700), (.191, .597), .0290, (.62, .290)), mark(G1, (.164, .547), (.209, .472), .0225, (.60, .42))

    def plate_skin(ctx, col):
        col = base_tone(ctx, col)
        u, v = ctx.uv.T
        side = (.5-abs(u-.5))*.62                                     # 离左右边多远（弧长）
        front = v*.290
        rim = np.minimum(side-.052, front-.040)
        col = mix(col, '#8c9ca6', (aa_mask(rim, .003)*.95)[:, None])
        col = up(ctx, col)
        # 前边和侧边拐角那道短缝
        cut = np.where((front < .040) & (side < .052), abs(front*1.3-side)-.0030, 1)
        col = mix(col, INK, aa_mask(np.minimum(abs(rim)-.0034, cut), .0016)[:, None])
        return edge_tone(col, u)

    def wing_skin(ctx, col):
        col = base_tone(ctx, col)
        u, v = ctx.uv.T
        x, y, z = ctx.pos.T
        L = np.interp(v, [0, .3, .6, .8, 1], [.62, .60, .50, .34, .10])
        side = (.5-abs(u-.5))*L
        col = mix(col, '#8797a1', (aa_mask(side-.034, .003)*.95)[:, None])
        col = low(ctx, col)
        seams = np.minimum.reduce([abs(x), abs(z+1.35*x*x-.474), abs(z+2.0*x*x-.302)])-.0034
        d = np.minimum(np.where(side > .034, seams, 1), abs(side-.034)-.0034)
        col = mix(col, INK, aa_mask(d, .0016)[:, None])
        return edge_tone(col, u)
    G = G1
    lift = np.zeros(G.shape[:2]); lift[:, [0, 1, -2, -1]] = .008
    m.add(sheet('elytra', G, lift, Skin(IRON, wing_skin), (0, .10, .42), dense=1.35))
    G = G2
    lift = np.full(G.shape[:2], .012); lift[1] += .012; lift[0] = .010; lift[:, [1, -2]] = .024; lift[:, [0, -1]] = .014
    # 后沿正中往下的小尖（V 形缺口）
    G[-1, W//2] += (0, .012, -.040)
    m.add(sheet('mantle', G, lift, Skin(IRON, plate_skin), (0, .08, .62), tuck=.026, dense=1.35))


def build():
    m = Mon('wheelbug', gait='quad', energy=.78, habit='look', ear_soft=.42, attack_style='lunge')
    m.bone('body', None, (0, 0, .116), (0, 0, .55))
    m.bone('head', 'body', (0, -.09, .59), (0, -.15, .78))
    head = face_open(m)

    c = Clay(k=.03)
    c.ell((0, -.034, .420), (.180, .172, .260), rot=(7, 0, 0), bone='body')
    c.ell((0, .062, .440), (.200, .124, .264), rot=(10, 0, 0), bone='body')
    c.ell((0, .058, .605), (.170, .080, .116), bone='body')

    def trunk(ctx, col):
        x, y, z = ctx.pos.T
        col = col*0+rgb(FLANK)
        col = mix(col, '#8a8d8c', (aa_mask(np.hypot((y+.005)/.035, (z-.43)/.055)-1, .2)*.6)[:, None])
        e = y+.076-.10*(z-.42)                                        # 白肚皮和侧甲的分界
        # 侧甲的缝：一道竖的、三道横的
        q = np.minimum.reduce([abs(y-.020-.30*(z-.42)), abs(z-.500+.55*(y+.09)), abs(z-.385+.55*(y+.09)), abs(z-.290+.55*(y+.09))])-.0034
        col = mix(col, INK, aa_mask(np.where(e > 0, q, 1), .0016)[:, None])
        col = mix(col, ICE, aa_mask(e, .002)[:, None])
        g = head._clay.eval(ctx.pos.astype(np.float32))
        col = mix(col, '#b7ccd4', (np.where(e < 0, smoothstep(.052, .040, g), 0)*.9)[:, None])
        col = mix(col, '#b9ced6', (np.where(e < 0, smoothstep(.262, .250, z), 0)*.8)[:, None])
        w = .412+.036*np.exp(-(x/.034)**2)-.018*np.exp(-((abs(x)-.062)/.022)**2)+.9*x*x
        s = np.minimum.reduce([abs(z-w), abs(z-.330-.8*x*x), abs(z-.248-.8*x*x), abs(z-.196-.8*x*x)])-.0034
        col = mix(col, INK, aa_mask(np.where(e < 0, s, 1), .0016)[:, None])
        return mix(col, INK, aa_mask(abs(e)-.0030, .0016)[:, None])
    q = m.add(c.build('chest', Skin(IRON, trunk, shade=.6), tris=520, face=False)); flatten(q)
    shell(m)

    # 两对短手：肩球 + 上臂，胖橄榄形前臂（上沿一道橘），两只深色小爪
    ARMS = [('arm.L', (.174, -.044, .508), (.268, -.040, .448), (.308, -.194, .378)),
            ('hand.L', (.174, .004, .390), (.250, -.004, .338), (.284, -.154, .279))]
    for i, (b, p, e, w) in enumerate(ARMS):
        p, e, w = np.array(p), np.array(e), np.array(w)
        m.bone(b, 'body', p, w, both=True)
        lit = lambda ctx, col, p=p, e=e: mix(col, LITE, (aa_mask(np.linalg.norm((ctx.pos-(p*.45+e*.55)-(.030, -.004, .012))/(1, 1, 1.5), axis=1)-.016, .020)*.6)[:, None])
        o = unit(e-p)
        rod(m, f'upper{i}.L', [p-o*.022, p, p*.4+e*.6+(0, .003, .006), e+o*.010, e+o*.030], [.030, .038, .041, .034, 0], b, Skin(IRON, lit), segs=8)
        d = unit(w-e); up = unit(np.array([.40, 0, 1.])-d*(np.array([.40, 0, 1.])@d))

        def streak(ctx, col, e=e, w=w, up=up):
            a, bb = e*.80+w*.20+up*.043, e*.12+w*.88+up*.033
            col = mix(col, LITE, (smoothstep(.2, .9, ctx.nrm@up)*.4)[:, None])
            return mix(col, GOLD, aa_mask(seg_leaf(ctx.pos, a, bb, .0175), .002)[:, None])
        k = 1. if i == 0 else .95
        at = lambda t: e+(w-e)*t
        rod(m, f'fore{i}.L', [at(-.17), at(-.06), at(.20), at(.52), at(.84), at(1.02), at(1.10)], [0, .029*k, .0470*k, .0510*k, .0420*k, .024*k, 0], b, Skin(IRON, streak), segs=9, dense=1.25)
        for s in (-1, 1):
            o = np.cross(d, up)*s
            v = w-d*.006+o*.019-up*.010
            rod(m, f'claw{i}{"ab"[s > 0]}.L', [v-d*.004, v+d*.014-up*.004, v+d*.027-up*.021, v+d*.024-up*.052], [.0120, .0185, .0160, 0], b, Skin('#66625f', tip('#8b8783', start=.0, soft=.5)), segs=6, line=.7)
    wheels(m)
    clip_tweak(m, motion)
    clip_tweak(m, lift('attack', .0016, .02, .98))
    return tex_dense(straighten(m), {'head': 1.35, 'wheel*': 1.35, 'chest': 1.7, 'elytra': 1.5, 'mantle': 1.5, 'fore*': 1.0, 'upper*': .7, 'hip*': .7, 'fork*': .6, 'claw*': .5})
