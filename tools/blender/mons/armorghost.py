# 盔甲幽灵：空盔甲。大头盔带一道高冠，里面一张浅色小脸戴紫眼罩；胸甲、裙甲、护臂；下面没有腿，是一团甩着尖的紫烟
# 两条胳膊就是它「张得开的翅膀」：骨头叫 wing.L（肩、上臂）→ wing.tipL（护手），飞和滑的时候整条张开
# 铠甲全部是放样的硬零件（_loft67）：头盔开口、护颊、高冠、裙甲片的棱都在该在的那一圈上
import math

import numpy as np

from kit import *
from mons._loft67 import add, flat_ring, loft, oval, path_rings, sheets, snap
from mons._swim44 import clips

STEEL, DARK, LIGHT, BELLY = '#7f94a0', '#5d7080', '#b3c4cc', '#c8d4dd'
FACEC, PURPLE, PURPLE_D, SMOKE, SMOKE_L = '#cbd5de', '#8466eb', '#5f45b8', '#977ff6', '#c8b6ff'
INK = '#1c2942'
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
UP = np.array([0., 0., 1.])
# 头盔每个高度的半宽、半深（照三面图量的：下沿往外撇一点，上面是圆顶）
HZ = [.500, .545, .575, .605, .640, .700, .760, .800, .840, .885, .915, .932]
HX = [.280, .297, .291, .276, .263, .260, .254, .239, .214, .160, .096, .004]
HY = [.254, .271, .267, .257, .250, .250, .246, .233, .211, .160, .098, .004]
# 开口的边（正前是 0 度，往左右张开）：眉心低、两只眼睛上面拱起来、侧面弯下来再往前收到护颊
EDGE = [(0, .722), (7, .724), (13, .745), (22, .778), (35, .800), (50, .800), (64, .782), (74, .755), (79, .720),
        (80, .675), (76, .638), (67, .612), (60, .594), (58, .560), (58, .484)]


def hs(a, z, out=0.):
    """头盔表面上的一点：a 度（0 正前，90 它的左边），z 高；out 往外再抬多少。两侧的护颊（58–92 度）直直往下，不跟着下沿撇开"""
    t = math.radians(a); rx, ry = np.interp(z, HZ, HX), np.interp(z, HZ, HY)
    if z < .64:
        k = min(1., max(0., (abs(a) - 92) / 11.)); rx, ry = .264 + (rx - .264) * k, .252 + (ry - .252) * k
    return np.array([(rx + out) * math.sin(t), -.004 - (ry + out) * math.cos(t), z])


def helmet():
    """圆顶一张 + 两侧和后脑一张 + 盔沿翻进去的一圈；开口是真的空的，不是挖出来的"""
    fr = [a for a, _ in EDGE[:9]]
    bk = [92, 103, 114, 132, 148, 164, 180]
    A = [-a for a in bk[::-1][1:]][::-1]
    cols = bk[::-1] + fr[::-1] + [-a for a in fr[1:]] + A                       # 从后脑往左、过正面、再到后脑
    cols = [180] + cols[1:] + [-180]
    z0 = {abs(a): z for a, z in EDGE[:9]}
    row0 = [z0.get(abs(a), .720) for a in cols]
    dome = [[hs(a, z) for a, z in zip(cols, row0)], [hs(a, z + (.843 - z) * .55) for a, z in zip(cols, row0)]]
    dome += [[hs(a, z) for a in cols] for z in (.846, .886, .915, .932)]
    low = []
    rim = lambda a: .484 if abs(a) < 92.5 else .528 + .022 * min(1., (abs(a) - 92.5) / 60.)     # 下沿：护颊方方地垂下来，后脑高一截
    side = [(79, .720), (80, .675), (76, .638), (67, .612), (58, .575)]
    for ae, z in side + [(58, None)]:
        c = [180, 164, 148, 132, 114, 103, 93, 92, ae]
        c = c + [-a for a in c[::-1]]
        low.append([hs(a, rim(a) if z is None else z) for a in c])
    n = len(low[0]) // 2
    L, R = [r[:n] for r in low], [r[n:] for r in low]

    def lip(P):
        """下沿翻进去：护颊是有厚度的一块（底、内壁都封上），后面从下沿往里封到脖子，从背后、底下都看不穿"""
        k = [abs(p[2] - .484) < 1e-6 for p in P]
        a = [p * np.array([.89, .89, 1]) + (0, 0, 0. if q else .012) for p, q in zip(P, k)]
        return [P, a, [p * np.array([.88, .88, 0]) + (0, 0, .562) if q else p * np.array([.50, .50, 0]) + (0, 0, .575) for p, q in zip(P, k)]]
    return [np.array(dome), np.array(L)[::-1], np.array(R)[::-1], np.array(lip(L[-1]))[::-1], np.array(lip(R[-1]))[::-1]]


def edge_band():
    """开口一圈盔沿：等宽、平的、有硬棱，外面高出盔面一点，里面往盔里收"""
    E = EDGE[::-1] + [(-a, z) for a, z in EDGE[1:]]
    C = np.array([hs(a, z) for a, z in E]); T = np.gradient(C, axis=0)
    rows = []
    for (a, z), p, t in zip(E, C, T):
        n = unit((math.sin(math.radians(a)), -math.cos(math.radians(a)), .10 if z < .77 else .35))
        q = unit(np.cross(unit(t), n))
        if float(q @ (p - np.array([0, -.2, .665]))) < 0: q = -q
        rows.append([p + q * .024 - n * .014, p + q * .022 + n * .011, p - q * .001 + n * .011, p + q * .002 - n * .050,
                     p * np.array([.30, .30, 1]) + (0, 0, .03 if z < .6 else 0)])
    R = np.array(rows)
    return [R[:, i:i + 2] for i in range(4)]


def tilt(x, z, rx, rz, deg, n=16):
    """正面看斜着的椭圆（高光用）"""
    a, d = np.arange(n) * 2 * math.pi / n, math.radians(deg)
    u, v = rx * np.cos(a), rz * np.sin(a)
    return np.stack([x + u * math.cos(d) - v * math.sin(d), z + u * math.sin(d) + v * math.cos(d)], 1)


def plate_y(x, z):
    """肚皮甲的面：上半贴着胸口，下半往里收，垂在紫烟前面"""
    ry = np.interp(z, [.14, .18, .24, .32, .40, .46], [.176, .196, .212, .214, .198, .168])
    return -.012 - ry * math.sqrt(max(0., 1 - (x / .30) ** 2))


def eye_img(side=1, size=128):
    """大圆眼：深边、白眼白、占三分之二的黑眼珠，只有下面一弯是灰的"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=4); s = 1. if side > 0 else -1.
    cv.fill(cv.sd_ellipse(0, 0, .86, .88), INK)
    white = cv.sd_ellipse(0, 0, .765, .790); cv.fill(white, '#ffffff'); cv.push_clip(white)
    x, y = -s * .05, .02
    ir = cv.sd_ellipse(x, y, .575, .640); cv.fill(ir, '#18222f'); cv.push_clip(ir)
    cv.fill(cv.sd_ellipse(x, y - .56, .50, .40), '#8d9aa4', soft=.10); cv.fill(cv.sd_ellipse(x, y + .02, .42, .44), '#18222f', soft=.05)
    cv.pop_clip()
    cv.fill(cv.sd_ellipse(x - .20, y + .27, .165, .175), '#ffffff'); cv.fill(cv.sd_ellipse(x + .27, y - .26, .085, .085), '#ffffff')
    cv.pop_clip()
    return cv.render()


def build():
    m = Mon('armorghost', gait='float', hover=.09, energy=.9, habit='look', attack_style='lunge', tail_wag=1.0)
    m.bone('body', None, (0, 0, .22), (0, 0, .47))
    m.bone('head', 'body', (0, 0, .47), (0, 0, .95))
    m.bone('wing.L', 'body', (.200, .0, .455), (.272, -.012, .375), both=True)
    # 「wing.tipL」不是「.L」结尾，另一边要自己写
    m.bone('wing.tipL', 'wing.L', (.272, -.012, .375), (.326, -.045, .22))
    m.bone('wing.tipR', 'wing.R', (-.272, -.012, .375), (-.326, -.045, .22))
    m.bone('tail1', 'body', (0, 0, .23), (.02, .02, .09))
    m.bone('tail2', 'tail1', (.02, .02, .09), (.168, .148, .075))
    m.bone('tail3', 'tail2', (.168, .148, .075), (.30, .29, .125))
    metal = lambda amt=.45, dark=.25: metal_sheen(hi='#c3d3db', lo='#4c5f70', spec=(.80, .98), amt=amt, dark=dark)

    # ---- 盔里的小脸（第一个零件：贴片的底色照它） ----
    f = Clay(k=.03)
    f.ell((0, -.044, .652), (.216, .204, .190), bone='head', name='face')
    f.ell((0, -.180, .575), (.135, .092, .080), bone='head', k=.035, name='muzzle')
    low = [(0, .30), (.30, .30), (.30, .655), (.215, .630), (.170, .600), (.115, .586), (.060, .612), (0, .640)]
    fsk = Skin(PURPLE,
               patch('#46566a', shape='box', c=(0, .30, .60), r=(.40, .29, .40), round=.01),      # 后脑勺、脖子在头盔里，涂暗
               patch('#46566a', shape='box', c=(0, .25, .46), r=(.40, .31, .09), round=.01),
               patch(FACEC, shape='front', c=(0, 0, 0), poly=smooth_poly(low, sym=True), depth=.02, edge_col='#5a43a8', edge_w=.004),
               patch('#a6aeca', shape='front', c=(0, 0, 0), depth=.02, poly=smooth_poly(
                   [(0, .40, 1), (.25, .40, 1), (.22, .56), (.14, .520), (0, .500)], sym=True)))
    face_p = m.add(f.build('face', fsk, tris=520, face=False))
    face(m, face_p, style='bead', at=(0, -.3, .676), size=(.119, .127), gap=.115,
         iris='#8d9aa3', pupil='#18222f', rim=INK, mouth=None, cheek=None, skin_col=PURPLE)
    eyes_paint(m, eye_img)
    m.add(face_draw(face_p, (0, -.3, .563), [
        ('oval', (0, .010, .0225, .0255), INK), ('oval', (0, .009, .0170, .0200), '#7c3448'), ('oval', (.002, .000, .0125, .0095), '#e58598'),
        ('line', [(-.026, -.022), (-.012, -.031), (.004, -.032), (.020, -.026)], .0040, '#3a4660')], n=8, offset=.0020))

    # ---- 头盔、盔沿、护颊 ----
    hsk = Skin(STEEL, metal(.30, .35),
               patch('#c3d0d7', shape='front', c=(0, 0, 0), poly=tilt(-.120, .872, .032, .0185, 38), depth=.2, soft=.004),
               patch('#c3d0d7', shape='front', c=(-.162, 0, .838), r=(.010, .009), depth=.2, soft=.003),
               patch('#c3d0d7', shape='front', dir=(0, 1, 0), c=(0, 0, 0), poly=tilt(-.120, .855, .032, .0185, 38), depth=.2, soft=.004))
    m.add(sheets('helm', helmet(), hsk, bone='head', group=[0, 0, 0, 1, 2]))
    eb = edge_band()
    li = eb[3]; k = 6                                                    # 护颊那几行两面都要有（从背后的缝里也看得到）
    m.add(sheets('lining', [li, li[:k, ::-1] + (0, .007, 0), li[-k:, ::-1] + (0, .007, 0), eb[2][:k, ::-1] + (0, .007, 0), eb[2][-k:, ::-1] + (0, .007, 0)], Skin('#3f4e61'), bone='head', line=0., dense=.4))                 # 盔沿里面到脸之间封住，看不穿
    m.add(sheets('rim', eb[1:3], Skin('#90a4ae', metal(.2, .3)), bone='head'))
    m.add(sheets('rimline', eb[:1], Skin(INK), bone='head', line=0., dense=.4))                     # 盔沿和盔面之间一道干净的墨线

    # ---- 高冠：一整块有棱的板，正面是一块平的梯形，沿着头顶弯到后脑 ----
    ridge = [((-.285, .985), (-.214, .812)), ((-.180, 1.032), (-.150, .845)), ((-.070, 1.050), (-.070, .880)), ((.045, 1.036), (.030, .885)),
             ((.155, .985), (.120, .850)), ((.235, .890), (.190, .790)), ((.272, .745), (.225, .715))]
    T, B = [], []
    for i, (o, q) in enumerate(ridge):
        ht, hb = (.061, .048) if i == 0 else (.061, .068) if i == 1 else (.058, .076)
        T.append([(ht, *o), (-ht, *o)]); B.append([(hb, *q), (-hb, *q)])
    T, B = np.array(T), np.array(B)
    g = [T, np.stack([B[:, 0], T[:, 0]], 1), np.stack([T[:, 1], B[:, 1]], 1),
         np.array([B[0][::1], T[0][::1]]), np.array([T[-1][::1], B[-1][::1]])]
    def tone(ctx, col):
        n = ctx.nrm
        top = np.clip((n[:, 2] - .25) / .6, 0, 1)[:, None]; fr = np.clip((-n[:, 1] - .6) / .1, 0, 1)[:, None]
        col = col * (1 - top) + rgb('#b2c2ca') * top                                      # 顶上最亮、正面中、两侧暗：棱才看得清
        return (col * (1 - fr) + rgb('#93a7b1') * fr).astype(np.float32)
    m.add(sheets('crest', g, Skin('#647786', tone), bone='head'))

    # ---- 胸甲、领巾、肚皮甲、裙甲片 ----
    rg = lambda z, rx, ry, cy=.0: flat_ring(z, rx, ry, cy=cy, n=20, a0=90)
    m.add(loft('torso', [rg(.215, .150, .135), rg(.262, .205, .178, .004), rg(.290, .203, .178, .004), rg(.355, .212, .186, .004),
                         rg(.415, .206, .180, .004), rg(.462, .165, .150), rg(.505, .11, .11)],
               Skin(STEEL, metal(.35, .30),
                    strokes(INK, [[(-.19, .06, .286), (-.11, .16, .282), (0, .185, .280), (.11, .16, .282), (.19, .06, .286)]],
                            dir=(0, 1, 0), w=.0046, depth=.10, both=False, taper=False)), bone='body'))
    O = np.array([[.118 * math.cos(t), .300 + .156 * math.sin(t)] for t in np.radians(90 + np.arange(20) * 18)])
    rb = lambda k, off: np.array([(x * k, plate_y(x * k, .300 + (z - .300) * k) + off, .300 + (z - .300) * k) for x, z in O])
    m.add(loft('belly', [rb(1.0, .075), rb(1.0, .010), rb(.95, -.002), rb(.55, -.010)], Skin(BELLY, gradient('#a9b6c6', axis=(0, 0, -1), lo=-.20, hi=-.145, alpha=.7)),
               cap1=(0, plate_y(0, .300) - .012, .300), crease=(1,), bone='body'))
    nk = loft('neck', [flat_ring(.455, .115, .110, n=10), flat_ring(.507, .112, .112, n=10), flat_ring(.580, .110, .100, n=10)], Skin('#46566a'), bone=None,
              line=0., dense=.4)
    kz = np.clip((nk.v[:, 2] - .47) / .09, 0, 1); nk.w = {'body': 1 - kz, 'head': kz}; m.add(nk)
    dip = lambda k: (lambda t: np.array([0, 0, -k * max(0., -math.sin(t)) ** 2]))
    scarf = [flat_ring(.500, .110, .115, cy=-.020, n=16, a0=90), flat_ring(.476, .150, .160, cy=-.050, n=16, a0=90, bump=dip(.030)),
             flat_ring(.448, .168, .172, cy=-.058, n=16, a0=90, bump=dip(.050)), flat_ring(.438, .158, .158, cy=-.052, n=16, a0=90, bump=dip(.044))]
    m.add(loft('scarf', scarf, Skin('#536676', metal(.15, .2)), crease=(2,), bone='body'))
    SZ = [(.296, .216, .194), (.235, .232, .210), (.172, .250, .226)]
    skirt = Skin(STEEL, metal(.35, .30), strokes(INK, [[(.10, .24, .238), (.0, .26, .236), (-.10, .24, .238)], [(.13, .22, .240), (.20, .16, .243), (.25, .06, .246)],
                                                     [(-.13, .22, .240), (-.20, .16, .243), (-.25, .06, .246)]],
                                                 dir=(0, 1, 0), w=.0040, depth=.12, both=False, taper=False))
    k = 0
    for a0, a1, n, both in ((33, 80, 4, True), (84, 144, 4, True), (149, 211, 4, False)):
        out = []; inn = []
        for z, rx, ry in SZ:
            aa = np.radians(np.linspace(a1, a0, n))
            out.append([(rx * math.sin(t), .004 - ry * math.cos(t), z) for t in aa])
            inn.append([((rx - .030) * math.sin(t), .004 - (ry - .030) * math.cos(t), z + .004) for t in aa])
        out, inn = np.array(out), np.array(inn)
        g = [out[::-1], np.array([inn[2], out[2]]), np.array([out[0], inn[0]]), np.stack([inn[:, 0], out[:, 0]], 1)[::-1], np.stack([out[:, -1], inn[:, -1]], 1)[::-1]]
        add(m, sheets(f'skirt{k}.L' if both else 'skirtb', g, skirt, bone='body'), both=both); k += 1

    # ---- 胳膊：护肩 + 紫色袖子 + 护手（一块指头 + 一根拇指，手腕一道线） ----
    sn = unit((.55, 0, .84)); su = unit(np.cross((0, 1, 0), sn)); sv = np.array([0, 1., 0]); sh = np.array([.212, 0, .455])
    pr = lambda h, r: oval(sh + sn * h, su, sv, r, r * 1.06, 12, 2., 180)
    pad = loft('pad.L', [pr(-.040, .045), pr(-.040, .068), pr(-.022, .073), pr(.010, .070), pr(.036, .052)],
               Skin(STEEL, metal(.45, .35), band_layer(DARK, sn, [(-.05, -.024)], origin=sh)), cap0=True, cap1=sh + sn * .056, crease=(1,), bone='wing.L')
    add(m, pad, both=True)
    add(m, loft('sleeve.L', path_rings([(.205, 0, .440), (.243, -.006, .405), (.278, -.014, .360)], [.044, .047, .046], n=8),
                Skin(PURPLE, band_layer(PURPLE_D, unit((.7, -.1, -.68)), [(-.004, .008)], origin=(.258, -.008, .388))), bone='wing.L'), both=True)
    A = [(.258, -.010, .392), (.267, -.014, .378), (.288, -.022, .335), (.306, -.032, .286), (.317, -.040, .252), (.322, -.043, .238)]
    hz = lambda q: tuple(q[:2]) + (.392 - (.392 - q[2]) * .87,)          # 护手整条短一点：手底停在裙甲中间，不垂到裙边下面
    R = [(.034, .040), (.058, .066), (.068, .080), (.064, .076), (.053, .064), (.046, .056)]
    ax = unit(np.array(A[-1]) - np.array(A[2]))
    gl = Skin(STEEL, metal(.45, .35))
    for sd, kk in ((1, 'L'), (-1, 'R')):
        M = lambda q: np.asarray(q, float) * np.array([sd, 1., 1.])
        fl = (lambda q: q) if sd > 0 else (lambda q: q[::-1])
        ring = lambda q: [M(r) for r in q]
        for nm, r_, cap, cr, d_ in (
                ('fore', path_rings([hz(q) for q in A], R, n=12), True, (1, 4), 1.),
                ('mitt', path_rings([hz(q) for q in [(.319, -.042, .246), (.327, -.048, .220), (.328, -.056, .194), (.322, -.060, .180)]],
                                    [(.044, .054), (.047, .060), (.043, .054), (.028, .036)], n=8, sq=2.4), M(hz((.320, -.061, .173))), (), .7),
                ('thumb', path_rings([hz(q) for q in [(.288, -.084, .268), (.271, -.106, .248), (.269, -.114, .222), (.275, -.112, .206)]], [.022, .025, .024, .015], n=6),
                 M(hz((.278, -.111, .200))), (), .6)):
            m.add(loft(f'{nm}{kk}', ring(r_), gl, cap0=nm == 'fore', cap1=cap, crease=cr, bone='wing.tip' + kk, dense=d_))

    # ---- 紫烟：裙甲底下一个大圆兜，往左后方甩出去，尖上再翘一下 ----
    t = Clay(k=.03)
    t.tube([(0, 0, .245), (0, 0, .17), (.030, .020, .098), (.100, .078, .080), (.168, .145, .070), (.220, .200, .092),
            (.262, .252, .136), (.310, .308, .122)], r=[.146, .160, .096, .068, .049, .035, .023, .007],
           bones=['tail1', 'tail2', 'tail3'], name='smoke')
    t.ell((-.004, 0, .158), (.170, .156, .152), bone='tail1', k=.04)
    ssk = Skin(SMOKE, gradient('#7a5ee0', axis=(0, 0, 1), lo=.14, hi=.24),
               strokes(SMOKE_L, [[(-.150, -.05, .10), (-.115, -.09, .055), (-.05, -.10, .026), (.03, -.08, .020), (.10, -.02, .018)]],
                       w=.0085, depth=.1, both=False, taper=False),
               strokes('#7a5ee0', [[(-.02, -.15, .115), (.06, -.13, .100), (.13, -.05, .118), (.20, .06, .112)]], w=.008, depth=.1, both=False),
               strokes(SMOKE_L, [[(-.13, .08, .085), (-.04, .13, .045), (.06, .13, .035)]], dir=(0, 1, 0), w=.0085, depth=.12, both=False),
               patch(SMOKE_L, shape='front', c=(0, 0, 0), poly=tilt(-.088, .128, .013, .026, 35), depth=.03),
               patch(SMOKE_L, shape='front', c=(-.052, 0, .088), r=(.009, .009), depth=.03), glow=.42)
    m.add(t.build('smoke', ssk, tris=640, face=False, sym=False))

    def arms(p, out=0., fwd=0., bend=0., bf=0., each=None, lift=0.):
        """两条胳膊一起摆：out 往两边张（度），fwd 往前伸；bend / bf 是护手相对上臂的；
        lift = 肩膀往外、往下让开几成（空盔甲，本来就没连着），护手才不会刮到护颊"""
        for s, k in ((1, 'L'), (-1, 'R')):
            o, fw = (out, fwd) if each is None else each(s)
            p('wing.' + k, (X, -fw), (Y, -s * o), loc=(s * .024 * lift, 0, -.026 * lift))
            p('wing.tip' + k, (X, -bf), (Y, -s * bend))

    def fix(cw):
        for b in ('wing.L', 'wing.R', 'wing.tipL', 'wing.tipR'):
            cw._data.pop(b, None)
        n, name = cw.span, cw.name
        for fr in range(1, n + 2):
            u = (fr - 1) / n
            t = 2 * math.pi * u
            p = P(cw, fr)
            bump = math.sin(math.pi * u)
            if name == 'idle':
                arms(p, out=5 + 5 * math.sin(t), fwd=3 * math.sin(t - 1), bend=4 * math.sin(t - 1.2))
            elif name in ('walk', 'run'):
                a = 24 if name == 'run' else 14
                arms(p, each=lambda s: (8 + 4 * math.sin(t * 2), -(14 if name == 'run' else 4) + a * math.sin(t) * s),
                     bend=6 * math.sin(t - 1))
            elif name == 'attack':
                wind = math.sin(math.pi * min(u / .35, 1)) if u < .35 else 0
                hit = math.sin(math.pi * min(max((u - .3) / .6, 0), 1))
                arms(p, out=14 * hit + 16 * wind, fwd=56 * hit - 30 * wind, bend=-4 * hit, bf=20 * hit, lift=1.5 * hit)
            elif name == 'cast':
                arms(p, out=52 * bump, fwd=22 * bump, bend=26 * bump, bf=10 * bump * math.sin(t * 3), lift=bump)
            elif name == 'happy':
                arms(p, out=(47 + 7 * math.sin(t * 3)) * bump, fwd=18 * bump, bend=(26 + 10 * math.sin(t * 3)) * bump, lift=1.9 * bump ** .6)
            elif name == 'hit':
                arms(p, out=40 * bump, fwd=-30 * bump, bend=20 * bump)
            else:                                    # 倒下：胳膊软软地摊开
                a = min(u * 1.6, 1)
                arms(p, out=22 * a, fwd=6 * a, bend=8 * a)

    from mons._swim44 import P

    def fly(p, u):
        t = 2 * math.pi * u
        pitch = 30 + 3 * math.sin(t)
        p.lean(pitch, (0, 0, .42), move=(0, 0, .16 + .035 * math.cos(t)))
        p('head', (X, -pitch * .8))
        arms(p, out=44 + 20 * math.sin(t), fwd=-10, bend=16 + 16 * math.sin(t - 1.1), lift=1.)
        p('tail1', (X, 30 + 8 * math.sin(t * 2 - .5)))
        p('tail2', (Z, 12 * math.sin(t * 2 - 1.3)), (X, 8 * math.sin(t * 2 - 1)))
        p('tail3', (Z, 18 * math.sin(t * 2 - 2.2)))

    def glide(p, u):
        t = 2 * math.pi * u
        pitch = 42 + 1.5 * math.sin(t)
        p.lean(pitch, (0, 0, .42), move=(0, 0, .18 + .015 * math.sin(t)))
        p('head', (X, -pitch * .82))
        arms(p, out=58 + 3 * math.sin(t - .7), fwd=-14, bend=16 + 4 * math.sin(t - 1.5), lift=1.)
        p('tail1', (X, 38 + 4 * math.sin(t - .5)))
        p('tail2', (Z, 8 * math.sin(t - 1.2)))
        p('tail3', (Z, 14 * math.sin(t - 2.2)))
    return clips(m, {'fly': (24, True, 12, fly, None), 'glide': (40, True, 8, glide, None)}, fix=fix)
