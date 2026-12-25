# 泡泡狮（第一座神兽岛的主角）：青蓝色大狮子，一绺一绺往后梳、末尾打卷的浪花鬃毛，额头一颗水晶，头顶斜着浮一圈光环，
# 背和腿上淡紫虎纹，S 形的圆尾巴，尖上卷着一团浪。玩家要站在他面前听他说话：下巴能张，耳朵、鬃毛、光环各自会动
from kit import *
from kit.parts import _wrap_part
from kit.parts2 import _torus_mesh
from mons._springlion import *
from mons._springlion import V3

BODY, SHADE, BELLY, BELLY_D = '#57cbe2', '#449fcb', '#d9f5f9', '#a6d3dd'
LINE, INK, IRIS = '#2a5a78', '#1d4560', '#3f93b8'
LILAC, LILAC_D, NOSE = '#c9b4f3', '#a98fd9', '#8a73b6'
HAIR = dict(pale='#d4f1fb', light='#a6def0', mid='#6cc2e6', deep='#4499cf', line='#2b6489')
FOAM = '#eefbfd'

HC = V3(0, -.300, .660)                                             # 脸心：往外打格子的地方
CORNER = .098                                                        # 嘴角在哪
MASK = [(0, .48), (.08, .48), (.17, .50), (.23, .56), (.215, .625), (.165, .650), (.120, .662), (.082, .655), (.050, .648), (.030, .634), (0, .628)]


def mouth_z(x):
    """嘴线：中间微微往上拱，两边先低后平平地翘一点"""
    x = np.abs(x)
    return .5985 - .0085 * np.sin(np.clip(x / .046, 0, 1) * np.pi / 2) ** 2 + .013 * smoothstep(.050, .105, x)


def rig(m):
    m.bone('body', None, (0, .235, .385), (0, .04, .385))
    m.bone('spine2', 'body', (0, .04, .385), (0, -.135, .40))
    m.bone('neck', 'spine2', (0, -.135, .42), (0, -.215, .545))
    m.bone('head', 'neck', (0, -.215, .545), (0, -.30, .84))
    m.bone('jaw', 'head', (0, -.335, .600), (0, -.455, .560))
    m.bone('ear.L', 'head', (.130, -.315, .765), (.205, -.335, .845), both=True)
    m.bone('crest1', 'head', (0, -.27, .86), (0, -.16, .97))
    m.bone('crest2', 'head', (.17, -.22, .70), (.29, -.20, .66))
    m.bone('crest3', 'head', (-.17, -.22, .70), (-.29, -.20, .66))
    m.bone('crest4', 'head', (0, -.10, .70), (0, .00, .60))
    m.bone('prop.halo', 'head', HALO, HALO + (0, 0, .10))
    m.bone('prop.shine', 'head', SPARK, SPARK + (0, 0, .10))
    for a, x, y, h in (('fl', .128, -.170, .335), ('bl', .122, .245, .335)):
        m.bone('leg.' + a, 'root' if False else None, (x, y, h), (x + .012, y - .012 if a == 'fl' else y + .010, .075), both=True)
        m.bone('toe.' + a, 'leg.' + a, (x + .012, y - .012 if a == 'fl' else y + .010, .075), (x + .014, y - .080, .035), both=True)


def body_part(m):
    c = Clay(k=.045)
    c.tube([(0, .245, .383), (0, .12, .374), (0, -.02, .372), (0, -.135, .382)], r=[.124, .126, .132, .146],
           ry=[.140, .150, .156, .162], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.185, .364), (.146, .124, .152), bone='spine2', name='chest')
    c.tube([(0, -.16, .45), (0, -.215, .555)], r=[.115, .105], bones=['neck', 'head'], name='neck')
    c.ell((.092, .235, .355), (.094, .136, .145), bone='leg.bl', both=True, k=.035, name='hip.L')
    c.ell((.104, -.170, .365), (.078, .095, .110), bone='leg.fl', both=True, k=.035, name='sho.L')
    c.tube([(.122, -.172, .335), (.136, -.182, .200), (.142, -.188, .062)], r=[.086, .073, .065], bone='leg.fl', both=True, k=.03, name='leg.fl')
    c.tube([(.122, .215, .320), (.134, .285, .190), (.140, .258, .062)], r=[.093, .067, .059], bone='leg.bl', both=True, k=.03, name='leg.bl')
    toes = []
    for a, x, y, w in (('fl', .144, -.215, 1.), ('bl', .142, .228, .94)):
        c.ell((x, y, .046), (.074 * w, .082 * w, .046), bone='toe.' + a, both=True, k=.022, name='paw.' + a)
        for j in (-1, 0, 1):
            q = (x + j * .046 * w, y - (.066 - .012 * abs(j)) * w, .036)
            c.ell(q, (.027 * w, .036 * w, .034), bone='toe.' + a, both=True, k=.010, name='toe%d.%s' % (j, a))
        toes.append((a, x, y, w))
    torso = [c.prim_id(n) for n in ('torso', 'chest', 'hip.L', 'hip.R', 'sho.L', 'sho.R', 'neck')]
    PAWS = [c.prim_id(n + s) for n in ('paw.', 'toe-1.', 'toe0.', 'toe1.') for s in ('fl', 'fr', 'bl', 'br')]
    legs = [c.prim_id(n) for n in ('leg.fl', 'leg.fr', 'leg.bl', 'leg.br')]
    up = lambda P: on_skin(c, P)
    skin = Skin(BODY,
                gradient(SHADE, BODY, axis=(0, 0, -1), lo=-.17, hi=-.02, prim=legs + PAWS),
                patch(BELLY, shape='front', c=(0, 0, 0), poly=smooth_poly([(0, .20), (.07, .225), (.098, .30), (.094, .40), (.075, .52), (0, .56)], sym=True), back_cut=.45,
                      prim=torso),
                patch(BELLY_D, c=(0, .06, .235), r=(.088, .30, .060), prim=torso[:4]),
                )
    # 虎纹：背上四道从脊梁往两边垂，屁股、腿上的从后沿往前斜着收尖；全部拉到皮上
    # 脖子埋在鬃毛里，缝里露出来要是头发的颜色
    skin.layers.append(lambda ctx, cur: mix(cur, HAIR['deep'], (smoothstep(.462, .478, ctx.pos[:, 2]) * smoothstep(.625, .610, ctx.pos[:, 2]) * smoothstep(-.115, -.135, ctx.pos[:, 1]))[:, None]))
    st = []
    for y, z1, lean, w in ((-.005, .425, -.030, .030), (.075, .355, -.040, .029), (.145, .410, -.020, .020), (.215, .370, -.020, .029)):
        k = np.linspace(0, 1, 6)
        P = up([(.30 * t ** .8, y + lean * t, .56 - (.56 - z1) * t ** 1.5) for t in k])
        st.append([tuple(p) + (w * (1 - t) ** .75 + .0008,) for p, t in zip(P, k)])
    for y0, z0, y1, z1, w in ((.36, .365, .205, .270, .026), (.36, .285, .225, .215, .021), (.345, .175, .235, .140, .017), (.330, .115, .235, .092, .014)):
        k = np.linspace(0, 1, 5)
        P = up([(.09 + .16 * min(1, t * 1.6), y0 + (y1 - y0) * t, z0 + (z1 - z0) * t ** 1.3) for t in k])
        st.append([tuple(p) + (w * (1 - t) ** .8 + .0008,) for p, t in zip(P, k)])
    # 前腿外侧三道：原画是两头尖的弯刀，后沿上面先挑一个尖，靠后最宽，往前下方收尖（一头圆的看着像药片）
    for z0, z1, w, tip in ((.335, .245, .027, .046), (.240, .170, .021, .036), (.165, .112, .017, .026)):
        k = np.linspace(0, 1, 9)
        P = up([(.155 + .105 * min(1, t * 2.), -.086 - .156 * t, z0 + (z1 - z0) * t ** 1.2 + tip * (1 - t) ** 4) for t in k])
        st.append([tuple(p) + (w * min(1., t / .30) ** .75 * min(1., (1 - t) / .70) ** .85 + .0008,) for p, t in zip(P, k)])
    skin.layers.append(tiger_stripes(LILAC, st, taper=False, edge_col=LINE, edge_w=.0040, soft=.0016, samples=16))
    # 趾缝
    tl = []
    for a, x, y, w in toes:
        for sx in (-1, 1):
            q = x + sx * .0235 * w
            tl.append([(q - sx * .003, y - .052 * w, .084), (q, y - .086 * w, .060), (q, y - .100 * w, .030)])
    skin.layers.append(strokes(LINE, tl, w=.0042, dir=(0, -1, .5), depth=.07, prim=PAWS))
    b = unfold(c.build('body', skin, tris=1130, voxel=.0110, face=False))
    # 脖子顶上那一截整个埋在脑袋里，跟着头走，永远看不见：不要了，省下的给白沫和卷
    q = np.asarray(b.v, float); ell = lambda o, r: np.linalg.norm((q - o) / r, axis=1)
    deep = np.minimum(ell((0, -.175, .705), (.205, .140, .222)), ell((0, -.300, .700), (.140, .130, .118))) < 1
    b.f = np.array([(f[0], f[i], f[i + 1]) for f in map(list, b.f) for i in range(1, len(f) - 1)])
    m.add(keep_faces(b, ~deep[b.f].all(1)))
    # 爪尖：弯弯的小锥子，从趾头里伸出来
    for a, x, y, w in toes:
        for sd in (1, -1):
            V, F = [], []
            for j in (-1, 0, 1):
                o = V3(x + j * .047 * w, y - (.066 - .012 * abs(j)) * w - .024, .030)
                k = len(V); rr = .0165 * w
                for i in range(5):
                    q = 2 * np.pi * i / 5 + np.pi / 2
                    V.append(o + V3(np.cos(q) * rr, .004, np.sin(q) * rr * 1.25))
                V.append(o + V3(j * .004, -.036 * w, -.024))
                F += [[k + i, k + (i + 1) % 5, k + 5] for i in range(5)]
            V = np.array(V) * (sd, 1, 1); V[:, 2] = np.maximum(V[:, 2], .001)
            F = [q if sd > 0 else q[::-1] for q in F]
            nm = a if sd > 0 else a.replace('l', 'r')
            m.add(_wrap_part('claws.' + nm, V, F, np.zeros((len(V), 2)),
                             Skin(LILAC, gradient(LILAC_D, LILAC, axis=(0, 0, -1), lo=-.030, hi=-.012)), bone='toe.' + nm, sharp=180., dense=.35))
    return c


def eye_img(side=1, size=256, **kw):
    """照原画：外眼角上挑的杏眼，上眼皮一道粗线，眼白外角带一点淡紫，青蓝眼仁，左上大白点"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=4)
    s = 1. if side > 0 else -1.
    q = lambda pts: [(s * p[0], p[1]) + tuple(p[2:]) for p in pts]
    eye = cv.sd_curved_poly(q([(-.76, .20), (-.36, .42), (.12, .54), (.66, .58), (.80, .22), (.62, -.38), (.16, -.76), (-.36, -.70), (-.70, -.30)]), samples_per_seg=10)
    cv.fill(eye, '#f6fdff')
    cv.push_clip(eye)
    cv.fill(cv.sd_ellipse(s * .92, .30, .42, .62), '#dccdf2', soft=.10)
    ix = s * -.02
    ir = cv.sd_ellipse(ix, -.10, .50, .60)
    cv.fill(ir, '#17384c')
    cv.push_clip(ir)
    cv.fill(cv.sd_ellipse(ix, -.10, .435, .535), '#3c93bb')
    cv.fill(cv.sd_ellipse(ix, -.50, .36, .24), '#7fd0ea', soft=.05)
    cv.fill(cv.sd_ellipse(ix, .30, .50, .26), '#1d4e6b', soft=.12)
    cv.fill(cv.sd_ellipse(ix, -.06, .245, .335), '#0f2a3a')
    cv.pop_clip()
    cv.fill(cv.sd_ellipse(ix - .19, .14, .165, .185), '#ffffff')
    cv.fill(cv.sd_ellipse(ix + .17, -.36, .080, .085), '#ffffff')
    cv.fill(cv.sd_ellipse(s * .05, .66, .90, .24, rot=s * 12), '#a9c9e0', alpha=.55, soft=.08)     # 上眼皮投下来的影子
    cv.pop_clip()
    cv.stroke(eye, INK, width=.065)
    cv.stroke_curve(q([(-.88, .10), (-.40, .43), (.12, .57), (.70, .63), (.96, .78)]), INK, w0=.22, taper=.42, samples=30)
    return cv.render()


def head_part(m):
    c = Clay(k=.030)
    c.ell((0, -.300, .700), (.150, .140, .128), bone='head', name='skull')
    c.ell((.074, -.372, .622), (.088, .080, .072), bone='head', both=True, name='cheek.L')
    c.ell((0, -.424, .622), (.094, .078, .050), bone='head', k=.024, name='muzzle')
    c.ell((0, -.402, .566), (.086, .078, .042), bone='head', k=.026, name='chin')
    c.tube([(0, -.405, .748), (0, -.450, .702), (0, -.482, .660)], r=[.046, .036, .032], bone='head', k=.026, name='bridge')
    c.ell((.064, -.402, .738), (.056, .034, .020), rot=(0, -14, 0), bone='head', both=True, k=.022, name='brow.L')
    face_p = [c.prim_id(n) for n in ('skull', 'cheek.L', 'cheek.R', 'muzzle', 'chin', 'bridge', 'brow.L', 'brow.R')]
    mask_poly = smooth_poly(MASK, sym=True)
    skin = Skin(BODY, patch(BELLY, shape='front', c=(0, 0, 0), poly=mask_poly, back_cut=.0, depth=.02, prim=face_p),
                gradient(BELLY_D, None, axis=(0, 0, -1), lo=-.555, hi=-.515, prim=[c.prim_id('chin'), c.prim_id('cheek.L'), c.prim_id('cheek.R')]) if False else (lambda ctx, cur: cur))
    # 眉心上面两点淡色、鼻梁上一道皱
    skin.layers.append(strokes(FOAM, [[(.046, -.44, .752), (.053, -.44, .766), (.058, -.44, .778)]], w=.0135, dir=(0, -1, 0), depth=.10))
    skin.layers.append(strokes(LINE, [[(-.052, -.47, .688), (-.034, -.47, .696), (-.012, -.47, .693)]], w=.0030, dir=(0, -1, 0), depth=.10, both=False))
    # 嘴线：上下唇各沾一半；他左边（+X）嘴角多翘一点，得意地笑
    xs = np.linspace(-CORNER, CORNER, 25)
    skin.layers.append(strokes(INK, [[(x, -.45, float(mouth_z(x))) for x in xs]], w=.0046, dir=(0, -1, 0), depth=.11, both=False, taper=False))
    ce = float(mouth_z(CORNER))
    skin.layers.append(strokes(INK, [[(CORNER - .004, -.42, ce - .001), (CORNER + .010, -.41, ce + .008), (CORNER + .019, -.40, ce + .021)],
                                     [(CORNER + .009, -.41, ce + .0235), (CORNER + .019, -.40, ce + .021), (CORNER + .028, -.39, ce + .015)]],
                               w=.0038, dir=(.25, -1, 0), depth=.10, both=False))
    skin.layers.append(strokes(INK, [[(-CORNER + .004, -.42, ce - .001), (-CORNER - .008, -.41, ce + .004), (-CORNER - .013, -.40, ce + .010)]],
                               w=.0038, dir=(-.25, -1, 0), depth=.10, both=False))
    az = [0, 7, 14, 21, 28, 36, 45, 56, 70, 86, 102]
    az = [-a for a in az[:0:-1]] + az
    h, up, low = head_grid(c, HC, az, [-80, -64, -50, -39, -30, -23], [-10, -3, 4, 11, 19, 28, 38, 50, 66], mouth_z, CORNER, 'head', skin)
    V = h.v
    jw = np.where(h._below, 1., 0.) * smoothstep(CORNER + .022, .050, np.abs(V[:, 0])) * smoothstep(-.330, -.405, V[:, 1])
    lips = np.isin(np.arange(len(V)), low) & h._below
    jw = np.where(lips, smoothstep(CORNER, .045, np.abs(V[:, 0])), jw)
    h.w = {'head': 1 - jw, 'jaw': jw}
    h.dense = 1.8
    m.add(h)
    # 嘴里面和舌头
    bag = mouth_bag(h, up, low, jw, CORNER, skin=Skin('#7b3a63', gradient('#4c2347', '#7b3a63', axis=(0, 1, 0), lo=-.44, hi=-.40), shade=0.))
    m.add(bag)
    t = Clay(k=.02)
    t.ell((0, -.432, .574), (.050, .044, .0095), rot=(6, 0, 0), bone='jaw', name='t')
    tg = t.build('tongue', Skin('#ef9fb4', strokes('#d47d98', [[(0, -.47, .580), (0, -.42, .585)]], w=.004, dir=(0, 0, 1), depth=.03, both=False), shade=.3), tris=44, voxel=.006, face=False)
    tg.bone, tg.w, tg.line = 'jaw', None, 0.
    facing(tg, (0, 0, 1), -.35, (1, 0, 0), (0, 1, 0))
    m.add(tg)
    # 鼻子：上宽下窄，单独一块，侧面看也翘着
    n = Clay(k=.012)
    n.ell((0, -.500, .6555), (.0440, .0200, .0145), bone='head', name='a')
    n.ell((0, -.501, .6440), (.0250, .0180, .0160), bone='head', name='b')
    ns = Skin(NOSE, strokes('#b7a5dc', [[(-.026, -.52, .6605), (0, -.52, .6635), (.024, -.52, .6605)]], w=.0042, dir=(0, -1, .3), depth=.04, both=False),
              strokes('#5d4a86', [[(.026, -.52, .6495), (.031, -.52, .6535)]], w=.0040, dir=(0, -1, 0), depth=.04), shade=.5)
    p = n.build('nose', ns, tris=84, voxel=.0045, face=False)
    p.bone, p.w, p.line = 'head', None, .55
    facing(p, (0, -1, 0), -.40, (1, 0, 0), (0, 0, 1))
    m.add(p)
    face(m, h, style='bead', at=(0, -.43, .7035), size=(.090, .074), gap=.075, iris=IRIS, pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=BODY, tex_size=128)
    for q in m.parts:
        if q.name in ('eye.L', 'eye.R'):
            q.img = eye_img(1 if q.name == 'eye.L' else -1); q.dense = 3.6
    # 耳朵：厚厚的尖耳，里面淡紫，耳根一小撮毛
    e = Puff([(-.04, -.024), (-.0448, .024), (-.024, .072), (.0144, .1056, 1), (.0384, .06), (.0448, .012), (.032, -.024)],
             at=(.128, -.338, .758), dir=(.95, -.16, .80), face=(.58, -1, .10), thick=.050, rim=.012, cup=.035)
    m.add(e.part('ear.L', Skin(BODY, e.fill(LILAC, [(-.024, .0048), (-.016, .048), (.0112, .0832, 1), (.024, .044), (.0224, .0032)], sides='front'),
                               e.fill(BODY, [(-.0272, -.008), (-.016, .024, 1), (-.0064, .0096), (.0016, .0272, 1), (.0096, .008), (.016, -.008)], sides='front')), bone='ear.L', tris=78), both=True)
    return h


def mane_part(m):
    k = Weave()
    core = (V3(0, -.175, .705), V3(.215, .150, .232))
    k.solid.append(lambda P: (np.linalg.norm((P - core[0]) / core[1], axis=1) - 1) * .16)
    k.solid.append(lambda P: (np.linalg.norm((P - V3(0, -.305, .680)) / V3(.150, .150, .145), axis=1) - 1) * .15)
    sp = {}

    def curl(nm, *a, **kw):
        paint = kw.pop('paint', {})
        c = k.curl(nm, *a, **kw)
        sp[k.names[nm]] = {'c': c, 'sd': len(sp) * .37, **paint}

    def flick(nm, *a, **kw):
        paint = kw.pop('paint', {})
        k.flick(nm, *a, **kw)
        sp[k.names[nm]] = {'sd': len(sp) * .37, **paint}
    # 四种上色：A 淡卷 + 蓝根；B 外圈蓝、里圈淡；C 几乎全淡；D 偏蓝，只有几条淡火苗
    PA = dict(b=.54, L=.38, n=3., ridge=.72); PB = dict(b=.62, L=.46, n=3., ridge=.55, ring='mid', r=.14)
    PC = dict(b=.42, L=.32, n=3., ridge=.6, r=.08); PD = dict(b=.80, L=.62, n=3., ridge=.62, ring='mid', r=.20)
    # 头顶：额头正中一大绺拱起来翻过去，卷朝着人；另一边几片叠着的圆绺
    curl('top', (-.020, -.330, .835), (.078, -.285, .925), (.30, -.90, .32), .056, w=(.050, .080, .036, .018), s=-1, ap=150, k=8, per=12, sides=8, bone='crest1', soft=.7, lay=.03, paint=dict(b=.50, L=.42, n=3.4, ridge=.5, sd=.1))
    flick('p1', [(-.030, -.345, .840), (-.066, -.300, .925), (-.090, -.215, .968), (-.110, -.110, .930)], [.046, .066, .066, .016], (-.10, -.55, .84), (-.9, 0, .3), rings=8, sides=8, bone='crest1', paint=dict(b=.52, L=.40, n=3.4, ridge=.55, sd=.2))
    flick('p2', [(-.060, -.330, .825), (-.128, -.280, .885), (-.168, -.205, .905), (-.185, -.120, .860)], [.040, .058, .058, .014], (-.45, -.55, .70), (-.7, 0, .6), rings=8, sides=7, bone='crest1', paint=dict(b=.60, L=.46, n=3.4, ridge=.55, sd=.6))
    # 根都要埋进脸后面，露出来就是一截平切的方头
    curl('f1', (.050, -.300, .845), (.190, -.242, .876), (.55, -.68, .48), .050, w=(.030, .056, .029, .013), bone='crest1', both=True, s=1, per=11, paint=PB)
    curl('f2', (.150, -.285, .752), (.262, -.215, .720), (.72, -.68, .12), .054, w=(.036, .060, .031, .014), bone='crest2', both=True, s=-1, per=11, paint=PA)
    curl('f3', (.135, -.268, .682), (.243, -.255, .573), (.66, -.74, .0), .054, w=(.038, .062, .031, .014), bone='crest2', both=True, s=-1, per=11, paint=PB)
    curl('f4', (.078, -.310, .592), (.140, -.325, .466), (.42, -.90, .05), .047, w=(.028, .052, .031, .019), bone='crest2', both=True, s=-1, ap=130, paint=PC)
    # 侧后面一圈
    curl('s1', (.100, -.205, .895), (.208, -.090, .820), (.80, .32, .50), .053, w=(.042, .068, .031, .014), bone='crest2', both=True, s=1, paint=PA)
    curl('s2', (.180, -.215, .750), (.253, -.095, .657), (.92, .34, .0), .054, w=(.042, .068, .031, .014), bone='crest2', both=True, s=1, paint=PD)
    curl('s3', (.165, -.215, .620), (.205, -.120, .515), (.86, .34, -.15), .047, w=(.040, .062, .028, .012), bone='crest2', both=True, s=1, paint=PB)
    # 后脑勺：错开的几大绺从头顶往下梳，末尾往两边卷；最下面几绺是尖的
    # b1 放低一点：跟旁边的 s1 一样高时，两个卷并排看着像一对眼睛
    curl('b1', (.030, -.165, .930), (-.106, -.014, .776), (-.36, .86, .30), .058, w=(.060, .094, .036, .015), bone='crest4', s=1, k=5, sides=7, paint=PB)
    curl('b2', (.010, -.110, .915), (.122, -.004, .712), (.40, .91, .12), .058, w=(.060, .096, .036, .015), bone='crest4', s=-1, k=5, sides=7, paint=PA)
    curl('b3', (.000, -.045, .800), (-.124, -.008, .600), (-.42, .90, .0), .055, w=(.060, .094, .034, .014), bone='crest4', s=1, k=5, sides=7, paint=PD)
    flick('b4', [(.03, -.04, .70), (.026, .014, .60), (.050, .022, .51), (.026, .030, .420)], [.076, .086, .060, .006], (0, 1, .05), (1, 0, 0), bone='crest4', paint=dict(b=1.02, L=.62, n=4., ridge=.8, r=.24))
    flick('b5', [(.12, -.06, .60), (.155, -.030, .53), (.160, -.020, .470), (.188, -.004, .420)], [.060, .064, .042, .005], (.5, .85, 0), (1, 0, 0), bone='crest4', paint=dict(b=.70, L=.55, n=4., ridge=.6), both=True)
    flick('c0', [(.012, -.290, .885), (.010, -.215, .955), (.004, -.120, .945), (-.006, -.035, .868)], [.050, .066, .064, .012], (0, .35, .94), (1, 0, 0), rings=6, sides=6, bone='crest1', paint=PB)
    # 往后上方挑出去的尖：原画里从根到尖都是蓝的（淡了从后面看是两块白石头）；w2 的尖往上翘，不正对着后面的镜头
    flick('w1', [(.035, -.185, .905), (.120, -.085, .945), (.165, -.040, .915), (.205, -.010, .950)], [.055, .052, .030, .004], (.3, .4, .9), (.5, .6, -.2), bone='crest1', both=True, sides=6, paint=dict(b=1.30, L=.62, n=3., ridge=.86, r=.34))
    flick('w2', [(.135, -.085, .735), (.215, -.025, .728), (.283, .010, .752), (.314, .026, .832)], [.040, .044, .029, .004], (.55, .82, .1), (0, 0, 1), bone='crest2', both=True, sides=6, paint=dict(b=1.00, L=.55, n=3., ridge=.70, r=.34))
    # 胸前那把胡子：中间一大片尖的，压着两边两绺
    flick('bib', [(0, -.360, .550), (0, -.390, .475), (.004, -.372, .400), (.024, -.350, .322)], [.084, .092, .066, .006], (0, -1, .15), (1, 0, 0), rings=9, thick=.52, sides=8, bone='head',
          paint=dict(b=-.4, L=.0, r=-.1, ridge=9., lo=-.90, n=3., hair=[(-.35, .62, -.42, .30, 'mid'), (-.30, .42, .18, .16, 'mid'), (-.25, .80, .78, .30, 'mid'), (.34, .98, .24, .17, 'mid'), (.28, .80, -.95, .16, 'mid')]))
    flick('bibs', [(.050, -.320, .592), (.076, -.345, .500), (.070, -.336, .410), (.050, -.325, .345)], [.026, .050, .038, .005], (.35, -1, .1), (1, 0, 0), bone='head', both=True, sides=6, paint=PB)
    # 胡子旁边那个卷的背后垫一绺，卷心里不漏肩膀的颜色
    flick('f4b', [(.100, -.285, .540), (.138, -.290, .480), (.150, -.285, .425)], [.030, .036, .006], (.42, -.90, .05), (1, 0, 0), rings=5, sides=5, bone='crest2', both=True, paint=PD)
    # 里面一团底子，补缝
    A, B = 15, 10
    th = np.linspace(-np.pi, np.pi, A); ph = np.linspace(-1.35, np.pi / 2, B)
    V = np.array([[np.sin(t) * np.cos(q), -np.cos(t) * np.cos(q), np.sin(q)] for q in ph for t in th])
    F = np.array([q for i in range(B - 1) for j in range(A - 1) for q in ((i * A + j, i * A + j + 1, i * A + A + j + 1), (i * A + j, i * A + A + j + 1, i * A + A + j))])
    k.names['core'] = len(k.names)
    k._put(core[0] + V * core[1] * .97, unit(V / core[1]), np.stack([np.full(len(V), .5), np.full(len(V), .5)], 1),
           np.stack([V[:, 0] * 0 + np.tile(th, B) * .15 * np.cos(np.repeat(ph, A)), np.repeat(ph, A) * .2], 1), F, k.names['core'], {'head': np.ones(len(V))})
    k.ink.append(np.ones(len(V)))
    sk = Skin(HAIR['deep'], locks_on(k.names['core'], core[0], HAIR), comb(HAIR, sp), k.contact('#3a80ab', '#55a6d2', soft=(k.names['bibs'],)), shade=.55)
    p = k.part('mane', sk, margin=.040, ink_at=dict(bib=(.004, .022), bibs=(.006, .024), f4b=(.006, .024)))                               # 埋得很深的才先去掉，剩下看不见的最后由 drop_unseen 一张张查
    p.dense = .72
    m.add(p)
    return k


def crystal(m):
    """额头水晶：长六边形，外圈一道斜面、中间一块平的，棱上白细线"""
    n, u = unit(V3(0, -1, .40)), unit(V3(0, .40, 1))
    o = V3(0, -.426, .846)
    R = np.array([(0, .084), (.049, .046), (.049, -.040), (0, -.086), (-.049, -.040), (-.049, .046)]) * (1.10, 1.18)
    q = R * (.56, .60)
    P = lambda a, d: o + np.outer(a[:, 0], V3(1, 0, 0)) + np.outer(a[:, 1], u) + n * d
    V = np.vstack([P(R, 0.), P(q, .030), P(R * .82, -.030), P(R * .82, -.030)])          # 最后六个点给背面单用，不跟正面抢贴图
    F = [[i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i] for i in range(6)] + [[6, 7, 8, 9, 10, 11]] + [[12 + i, 12 + (i + 1) % 6, (i + 1) % 6, i] for i in range(6)] + [[18, 19, 20, 21, 22, 23]]
    cen = o
    G = []
    for f in F:
        c = V[f].mean(0); nn = np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]])
        G.append(f if nn @ (c - cen + n * .004) > 0 else f[::-1])
    tone = ['#a4d8f2', '#5e9ddb', '#3f7fc8', '#69aee8', '#a9dcf5', '#dff4fc']          # 从右上顺着数

    def tint(ctx, cur):
        d = ctx.pos - o; x, z = d[:, 0], d @ u
        ang = np.degrees(np.arctan2(z, x)) % 360.
        ed = [math.degrees(math.atan2(a[1], a[0])) % 360. for a in R]                  # 90, 43, 321, 270, 219, 137
        col = np.zeros((len(x), 3))
        order = [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 0)]
        for i, (a, b) in enumerate(order):
            lo, hi = ed[b], ed[a]
            on = ((ang - lo) % 360.) <= ((hi - lo) % 360.)
            col[on] = rgb(tone[i])
        ins = np.ones(len(x), bool)
        for i in range(6):
            a, b = q[i], q[(i + 1) % 6]
            ins &= (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) <= 0
        t = z * .75 + x * .66
        bar = (np.abs(t - .012) < .0085) | (np.abs(t + .012) < .0035) | (np.abs(t - .036) < .003)
        col[ins] = rgb('#78bcec'); col[ins & bar] = rgb('#c4e6fa')
        def seg(a, b):
            e = b - a; p = np.stack([x, z], 1) - a; s = np.clip(p @ e / (e @ e), 0, 1)
            return np.linalg.norm(p - s[:, None] * e, axis=1)
        d = np.min([seg(q[i], q[(i + 1) % 6]) for i in range(6)] + [seg(q[i], R[i]) for i in range(6)], axis=0)
        return mix(col, '#ffffff', (1 - smoothstep(.0016, .0032, d))[:, None])
    p = Part('crystal', V, G, skin=Skin('#93cff4', tint, shade=0.), bone='head')
    fl = np.stack([(V - o)[:, 0], (V - o) @ u], 1); fl[12:18] *= 1.5; fl[18:] *= .2            # 背面以前盖在正面的贴图上，六个切面全被它糊掉了
    p._flat = fl; p.dense = 1.5; p.glow = .06                          # 只留一点点亮，亮了切面就糊成白的
    m.add(p)


HALO, TILT, SPARK = V3(0, -.080, 1.048), unit(V3(.09, .30, 1)), V3(0, -.270, .720)       # 光环中心、朝向；光芒平时藏在脑袋里的位置


def halo(m):
    """光环：一圈扁带子，两边青蓝、中间近白；前高后低斜着浮在头顶后面。带子里藏着一圈小亮片，得意、放招时放大冒出来"""
    hc, hd = HALO, TILT
    R, W, S = .280, .037, 30
    V, F, UV = _torus_mesh(R=R, r=W, maj_segs=S, min_segs=4, rz_scale=.24)

    def band(ctx, cur):
        q = ctx.pos - hc
        r = np.linalg.norm(q - (q @ hd)[:, None] * hd, axis=1)
        return mix(cur, '#7fcdee', smoothstep(.018, .024, np.abs(r - R))[:, None])
    p = _wrap_part('halo', V, F, UV, Skin('#ecfcff', band, glow=.85, shade=0.), at=tuple(hc), dir=tuple(hd), bone='prop.halo', glow=.85, loose=True)
    p.line = .35                                                      # 发光的东西描边要细，露出外面那道青边
    q = np.asarray(p.v) - hc; h = q @ hd; r = np.linalg.norm(q - h[:, None] * hd, axis=1)         # 一圈颜色都一样，每一段共用同一小条贴图
    e = unit(np.cross(hd, V3(0, 1, 0))); a = np.arctan2(q @ np.cross(hd, e), q @ e)
    p._flat = np.stack([r - R, (np.round((a - a[0]) / (2 * np.pi) * S) % 2) * .042], 1)
    m.add(p)
    V, F = rays(HALO, TILT, SPARK)
    p = Part('prop_shine', V, F, skin=Skin('#fbffff', shade=0.), bone='prop.shine', loose=True, glow=.95, line=0.)
    p._flat = np.tile([[0, 0], [.004, .002], [0, .004], [.004, .001]], (len(V) // 4, 1)); p.n = np.repeat(TILT[None], len(V), 0)
    m.add(p)


PARTS = dict(body=1, head=1, mane=1, crystal=1, halo=1, tail=1)


def tail_part(m):
    P = V3((0, .275, .425), (.012, .375, .388), (.060, .470, .335), (.135, .545, .345), (.185, .575, .430), (.165, .580, .520), (.125, .575, .590), (.135, .560, .665)) if False else \
        np.array([(0, .275, .425), (.012, .372, .392), (.066, .466, .336), (.156, .540, .340), (.222, .572, .420), (.216, .582, .512), (.176, .576, .590), (.190, .558, .670)])
    m.bone('tail1', 'body', P[0], P[2]); m.bone('tail2', 'tail1', P[2], P[4]); m.bone('tail3', 'tail2', P[4], P[6])
    k = Weave()
    C = catmull(np.column_stack([P, [.064, .055, .049, .046, .043, .040, .036, .020]]), 17)
    T, N, B = frames(C[:, :3], up=(0, 0, 1))
    t = np.linspace(0, 1, 17)
    w = {'body': 1 - smoothstep(.0, .14, t)}
    w['tail1'] = smoothstep(.0, .14, t) * (1 - smoothstep(.26, .40, t))
    w['tail2'] = smoothstep(.26, .40, t) * (1 - smoothstep(.58, .72, t))
    w['tail3'] = smoothstep(.58, .72, t)
    k.sweep('tail', C[:, :3], N, C[:, 3], C[:, 3], B, sides=8, w=w, seam=0.)

    def under(ctx, cur):
        a = ctx.uv[:, 1] * 2 * np.pi
        q = np.cos(a)
        cur = mix(cur, BELLY_D, (1 - smoothstep(-.62, -.54, q))[:, None])
        return cur
    p = k.part('tail', Skin(BODY, under, shade=.6))
    # 埋在屁股里的那一截不描边：尾巴一抬（游水、跑），描边壳会从屁股上面扎出一道小黑线
    p.line = smoothstep(.335, .385, np.asarray(p.v, float)[:, 1]); p._ao = np.ones(len(p.v))
    m.add(p)
    wave(m)


def wave(m):
    """尾巴尖上一团翻卷的浪：一条宽带子从左下绕上去、翻过顶、往里越卷越深；白沫只在浪沿上一小撮一小撮，外面飞几滴水"""
    o = V3(.212, .570, .780)
    A = unit(V3(.80, -.60, .06)); U = unit(V3(0, 0, 1) - A * A[2]); R = np.cross(U, A)
    KW = 1.22                                                          # 整团浪放大多少：原画里约占身高的四分之一
    n = 25
    t = np.linspace(0, 1, n); th = np.radians(236 - 610 * t)
    rho = lerp_at(t, [(0, .100), (.22, .108), (.45, .098), (.72, .055), (1, .010)]) * KW
    at = lambda i_th, r, a=0.: o + (np.cos(i_th) * R + np.sin(i_th) * U) * r + A * a
    C = np.array([at(q, r, a_) for q, r, a_ in zip(th, rho, lerp_at(t, [(0, -.044), (.25, -.020), (.6, .020), (1, .046)]))])
    side = np.array([np.cos(q) * R + np.sin(q) * U for q in th])
    rb = lerp_at(t, [(0, .007), (.20, .045), (.42, .049), (.70, .042), (1, .026)]) * KW
    fat = lambda q: .80 + .38 * np.abs(np.cos(q)) ** 1.5                 # 两边鼓、上下收，从窄边看是只圆桶，不是一截直筒
    rn = lerp_at(t, [(0, .012), (.24, .056), (.42, .062), (.66, .048), (1, .030)]) * KW * fat(th)
    k = Weave()
    k.sweep('wave', C, A, rn, rb, side, sides=8, w={'tail3': np.ones(n)}, seam=-90., tip=1.7)
    # 卷心里塞一颗深蓝的，不透天
    k.sweep('plug', [o - A * .014, o + A * .012, o + A * .034], R, [.056, .058, .050], [.056, .058, .050], U, sides=8, w={'tail3': np.ones(3)}, tip=.1, ink=0.)

    def paint(ctx, cur):
        u, a = ctx.uv[:, 0], ctx.uv[:, 1] * 2 * np.pi
        sa, ca = np.sin(a), np.cos(a)
        col = mix('#6bbfe6', '#2f7cb8', smoothstep(.36, .92, u)[:, None])
        # 顺着水走的亮纹、暗纹：两头细中间粗
        for c0, w, k0, k1, cc in ((84, 11, .04, .50, '#c3ecf8'), (124, 8, .12, .56, '#a9e0f4'), (104, 6, .16, .60, '#3f93c8'), (62, 5, .16, .50, '#a9e0f4'), (142, 5, .02, .34, '#c3ecf8'), (52, 6, .02, .40, '#3f93c8'), (152, 6, .06, .44, '#3f93c8'),
                                  (22, 14, .08, .66, '#a9e0f4'), (190, 9, .12, .66, '#9bd9f1'), (-2, 8, .40, .92, '#7cc8ec'), (170, 5, .36, .86, '#5fb0de'), (-14, 7, .50, .97, '#74c2e8'), (196, 7, .52, .97, '#74c2e8')):
            e = np.clip((u - k0) / (k1 - k0), 0, 1)
            hw = np.radians(w) * np.clip(np.sin(np.pi * e), 0, 1) ** .7
            d = np.abs((a - np.radians(c0) + np.pi) % (2 * np.pi) - np.pi)
            col = mix(col, cc, ((1 - smoothstep(-.03, .03, d - hw)) * (hw > .01))[:, None])
        # 卷进去的缝里一道深线
        g = 1 - smoothstep(-.90, -.70, sa)
        col = mix(col, '#24608f', (g * smoothstep(.02, .10, u))[:, None])
        return np.where((ctx.prim == k.names['plug'])[:, None], rgb('#2f7cb8'), col)
    p = k.part('wave', Skin('#6bbfe6', paint, shade=.5), margin=.012)
    p.line = 1.; p.dense = .75
    m.add(p)
    # 浪沿上的白沫：朝人这一侧从左下一路包过顶、往里勾回来；背面一小条；顶上一条把两侧连起来。（角度, 离心多远, 靠哪一侧）
    FR = np.array([(-62, .072, .064), (-40, .084, .067), (-24, .097, .070), (-4, .111, .067), (18, .121, .063), (40, .128, .060), (62, .132, .061), (84, .134, .058), (106, .135, .051), (128, .135, .037), (148, .134, .018), (182, .130, .008), (206, .121, -.008)])          # 左边这一段浪是从背面绕过来的，白沫要贴着它往后退，不然悬空
    BK = np.array([(30, .130, -.055), (70, .139, -.061), (92, .139, -.059), (130, .134, -.050)])

    def edge(tb):
        def g(q):
            r, s_ = np.interp(q, tb[:, 0], tb[:, 1]), np.interp(q, tb[:, 0], tb[:, 2]); a = math.radians(q)
            return at(a, r * KW + .003, s_ * .84 * KW * float(fat(a))), A, np.cos(a) * R + np.sin(a) * U
        return g

    def over(k):
        a = math.radians(112 - 22 * k); d = np.cos(a) * R + np.sin(a) * U
        return at(a, .143 * KW, (.052 - .104 * k) * KW), np.sin(a) * R - np.cos(a) * U, d
    z = KW
    V, F = [], []
    # 朝人这一侧分三堆，中间露出蓝色的浪沿；连成一整圈就成了糖霜圈
    for g, bumps in ((edge(FR), [(208, 182, .016), (182, 150, .026)]), (edge(FR), [(116, 92, .021), (92, 50, .031), (50, 30, .020)]), (edge(FR), [(4, -22, .028), (-22, -60, .019)]),
                     (edge(BK), [(128, 100, .019), (100, 62, .024), (62, 32, .018)]), (over, [(0, .42, .026), (.42, 1., .024)])):
        v, ff = cloud_band(g, [(a, b_, r * z) for a, b_, r in bumps])
        F += [tuple(int(i) + sum(map(len, V)) for i in h) for h in ff]; V.append(v)
    fm = Part('foam', np.vstack(V), F, skin=Skin(FOAM, lambda ctx, cur: mix(cur, '#a9dcf0', (1 - smoothstep(-.42, -.30, ctx.nrm[:, 2] * .8))[:, None]), shade=.4), bone='tail3')
    fm.line = .45                                                       # 一包包挨着，描边粗了夹缝里会扎出黑刺
    m.add(by_normal(fm))
    V, F = [], []
    for q, r, s_, z in ((146, .196, .03, .044), (54, .205, .05, .040), (-22, .190, .05, .046), (84, .212, -.06, .036), (196, .178, -.05, .034)):
        g = math.radians(q); d = np.cos(g) * R + np.sin(g) * U
        v, ff = teardrop(at(g, r * 1.16, s_), d * .6 + V3(0, 0, .55) + R * .3, z, sides=5)
        F += [tuple(i + len(V) for i in h) for h in ff]; V += list(v)
    m.add(by_normal(Part('drops', np.array(V), F, skin=Skin('#c4ecf9', lambda ctx, cur: mix(cur, '#ffffff', smoothstep(.10, .25, ctx.nrm[:, 2])[:, None]), shade=0.), bone='tail3', loose=True, dense=.5, glow=.25, line=.4), .015))


def build(only=None):
    m = Mon('springlion', gait='quad', energy=.8, heaviness=1.0, tail_wag=.7, ear_soft=.5, habit='tail_wag', tex_size=1024, idle_sec=3.4)
    rig(m)
    body_part(m)
    head_part(m)
    mane_part(m)
    crystal(m)
    halo(m)
    tail_part(m)
    drop_unseen(m.parts, ('mane', 'head'), cover=('crystal',)); drop_unseen(m.parts, ('wave', 'foam', 'tail'))
    round_weights(m.parts)
    for p in m.parts: print('  ', p.name, len(p.f))
    return clip_tweak(m, acts(HALO, SPARK))
