# 钢甲兵：圆滚滚的铁皮机器人——大圆桶身子、头顶在前上方，头盔一道蓝条、两根带蓝球的天线，浅色面板上咧嘴一排方牙，
# 背上一排圆锥刺，胳膊弯着、前臂是粗护腕、连指手套；身后一根粗电线绕一圈，插头翘在身子左边
import math
from kit import *
from kit.base import Part, catmull

GREY, GREY_L, GREY_D, LIGHT, BLUE, INK = '#879aa4', '#9fb0b8', '#627585', '#d6e9f1', '#38b3e9', '#1b2a46'
SHADE, HI = '#a8c9da', '#f2fbff'

# 面板（一半，(x, z)）：上沿在眼睛上面被头盔压住，两边往下收到下巴
FACE = [(0, .846), (.063, .842), (.126, .829), (.172, .802), (.202, .760), (.212, .710), (.198, .660), (.161, .622), (.103, .598), (0, .590)]
# 肚子上的圆角六边形面板
PANEL = [(0, .468), (.130, .468), (.184, .436), (.200, .364), (.186, .286), (.134, .228), (0, .208)]


def grow(poly, k, c=(0, .335)):
    """多边形从 c 往外放大 k 倍（墨线外圈用）"""
    return [(x * k, (z - c[1]) * k + c[1]) for x, z in poly]


def ring(name, c, axis, R, r, skin, bone, nu=22, nv=6):
    """一圈光滑的圆环（直接算点，不走体素：边是圆的、不起毛刺）"""
    F0 = frame_of(axis)
    V, Fc = [], []
    for i in range(nu):
        a = 2 * math.pi * i / nu
        e = F0[:, 0] * math.cos(a) + F0[:, 1] * math.sin(a)
        for j in range(nv):
            b = 2 * math.pi * j / nv
            V.append(np.asarray(c, float) + e * (R + r * math.cos(b)) + F0[:, 2] * (r * math.sin(b)))
    for i in range(nu):
        for j in range(nv):
            a0, a1 = i * nv + j, ((i + 1) % nu) * nv + j
            b0, b1 = i * nv + (j + 1) % nv, ((i + 1) % nu) * nv + (j + 1) % nv
            Fc += [[a0, a1, b1], [a0, b1, b0]]
    p = Part(name, np.array(V), Fc, skin=skin, bone=bone, keep=True)
    return p


def cable(name, pts, r, skin, bone, sides=6, n=29):
    """顺着点扫出一根光滑的圆管（电线：圈是圆的，不像体素那样一节一节）"""
    P = catmull(np.asarray(pts, float), n)
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    a = np.cross(T[0], (0, 0, 1.)); a = a / np.linalg.norm(a)
    V, Fc = [], []
    for i in range(len(P)):
        if i:
            a = a - T[i] * (a @ T[i]); a /= np.linalg.norm(a)     # 平行移过去，不拧麻花
        b = np.cross(T[i], a)
        for j in range(sides):
            t = 2 * math.pi * j / sides
            V.append(P[i] + r * (math.cos(t) * a + math.sin(t) * b))
    for i in range(len(P) - 1):
        for j in range(sides):
            a0, a1 = i * sides + j, i * sides + (j + 1) % sides
            b0, b1 = a0 + sides, a1 + sides
            Fc += [[a0, b1, b0], [a0, a1, b1]]          # 法线朝外
    # 两头封口（埋在身子、插头里也封上，免得从缝里看见管子里面）
    k = len(P) - 1
    V += [P[0], P[k]]
    c0, c1 = len(V) - 2, len(V) - 1
    for j in range(sides):
        j1 = (j + 1) % sides
        Fc += [[c0, j1, j], [c1, k * sides + j, k * sides + j1]]
    return Part(name, np.array(V), Fc, skin=skin, bone=bone, keep=True)


def shine(col=GREY, *lays, prim=None, amt=.60):
    """铁皮：底色 + 朝光的一小块反光、背光压暗"""
    return Skin(col, *lays, metal_sheen(hi=HI, lo=GREY_D if col != BLUE else '#2479a8', spec=(.80, .94), amt=amt, dark=.40, prim=prim))


def build():
    m = Mon('steelbot', gait='stomp', heaviness=1.4, energy=1.0, ear_soft=.8, attack_style='swipe', plant=True, arms_wide=True)
    m.bone('body', None, (0, .04, .18), (0, .04, .62))
    m.bone('head', 'body', (0, -.08, .62), (0, -.12, .94))
    m.bone('arm.L', 'body', (.345, .010, .585), (.405, -.060, .115), both=True)
    m.bone('leg.L', None, (.168, .020, .200), (.172, -.020, 0), both=True)

    # 身子：大圆桶（背后鼓起来一直到头后面），头压在前上方
    c = Clay(k=.04)
    c.bean([(.17, 0, 0, .06), (.25, .272, .292, .07), (.36, .330, .352, .085), (.49, .342, .366, .10), (.61, .314, .346, .125),
            (.72, .250, .290, .155), (.82, .135, .165, .175)], bone='body', name='torso', w_blur=.014)
    c.ell((0, -.128, .772), (.228, .198, .186), bone='head', k=.03, name='head')
    c.ell((.168, .020, .190), (.088, .086, .074), bone='leg.L', k=.03, both=True, name='hip.L', w_blur=.014)
    hid, tid = c.prim_id('head'), c.prim_id('torso')
    # 胸口竖缝、背上的板缝（按表面上的点画）
    def sp(d, o=(0, .06, .45)):
        p, _ = c.surface(o, d)
        return tuple(np.asarray(p, float).reshape(3))
    seam_f = [sp((0, -1, s)) for s in (.10, .22, .34)]
    backs = [[sp((math.sin(a), math.cos(a), 0), (0, .06, z)) for a in np.radians(np.linspace(-58, 58, 7))] for z in (.36, .56)]
    backs += [[sp((sx * .45, 1, t)) for t in (-.30, -.05, .20, .42)] for sx in (-1, 1)]
    skin = Skin(GREY,
                strokes(INK, [seam_f], w=.0035, taper=False, both=False, prim=[tid]),
                strokes(INK, backs, w=.0035, dir=(0, 1, 0), taper=False, both=False, prim=[tid]),
                patch(INK, shape='front', c=(0, 0, 0), poly=smooth_poly(grow(PANEL, 1.035), sym=True), depth=.05, prim=[tid]),
                patch(LIGHT, shape='front', c=(0, 0, 0), poly=smooth_poly(PANEL, sym=True), depth=.05, prim=[tid]),
                patch(SHADE, shape='front', c=(0, 0, 0), depth=.05, prim=[tid],
                      poly=smooth_poly([(0, .208), (.134, .228), (.182, .280), (.170, .298, 1), (.07, .260), (0, .256)], sym=True)),
                band_layer(INK, (1, 0, 0), [(-.044, .044)], prim=[hid]),
                band_layer(BLUE, (1, 0, 0), [(-.037, .037)], prim=[hid]),
                band_layer('#86d6f6', (1, 0, 0), [(-.037, -.020)], prim=[hid], alpha=.6),
                metal_sheen(hi=HI, lo=GREY_D, spec=(.82, .95), amt=.60, dark=.40, prim=[tid, hid]),
                patch(INK, shape='front', c=(0, 0, 0), poly=smooth_poly(grow(FACE, 1.03, (0, .72)), sym=True), depth=.03, prim=[hid]),
                patch(LIGHT, shape='front', c=(0, 0, 0), poly=smooth_poly(FACE, sym=True), depth=.03, prim=[hid]),
                patch(SHADE, shape='front', c=(0, 0, 0), depth=.03, prim=[hid],
                      poly=smooth_poly([(0, .590), (.103, .598), (.161, .622), (.172, .636, 1), (.08, .622), (0, .620)], sym=True)))
    body = m.add(c.build('body', skin, tris=990, face=False))

    # 下巴下面的蓝领圈、两耳的蓝螺栓
    m.add(ring('collar', (0, -.096, .604), (0, -.30, 1), .198, .035, shine(BLUE), 'head'))
    b = Clay(k=.006)
    b.disc((.224, -.120, .772), .054, .024, axis=(1, 0, 0), bone='head', name='bolt')
    b.disc((.249, -.120, .772), .032, .010, axis=(1, 0, 0), bone='head', name='cap')
    m.add(rigid(b.build('bolt.L', shine(BLUE, seams(b, col=INK, w=.0028)), tris=70, voxel=.006, face=False, sym=False), 'head'), both=True)

    # 天线：灰色细杆 + 蓝球
    m.bone('ear.L', 'head', (.090, -.105, .938), (.158, -.085, 1.085), both=True)
    a = Clay(k=.01)
    a.cone((.086, -.107, .920), (.158, -.085, 1.075), .025, .011, round=.006, bone='ear.L', name='rod')
    a.disc((.091, -.106, .938), .034, .012, axis=(.4, .1, 1), bone='ear.L', name='foot')
    m.add(rigid(a.build('rod.L', shine(GREY_L), tris=56, voxel=.006, face=False, sym=False), 'ear.L'), both=True)
    g = Clay(k=0)
    g.ell((.162, -.083, 1.095), (.039, .039, .039), bone='ear.L', name='ball')
    m.add(rigid(g.build('ball.L', shine(BLUE), tris=60, voxel=.006, face=False, sym=False), 'ear.L'), both=True)

    # 背上一排真的圆锥刺：从头后面开始，顺着背往下
    spikes = []
    for z, y, r, h in [(.82, .29, .078, .150), (.76, .37, .086, .170), (.67, .44, .088, .172),
                       (.57, .48, .086, .165), (.47, .49, .080, .150), (.37, .47, .070, .128), (.28, .43, .058, .100)]:
        p, n = c.surface((0, .06, .45), (0, y - .06, z - .45))
        p = np.asarray(p, float).reshape(3); n = unit(np.asarray(n, float).reshape(3))
        t = unit(n + np.array([0, 0, .42]))
        spikes.append(cone_pts(p - t * .030, p + t * h, r, .006, sides=8, cap=.6))
    m.add(flat_part('spikes', spikes, GREY_L, hi=HI, lo=GREY_D, up=.70, down=-.15, amt=(.70, .75), bone='body', sharp=40))

    # 胳膊：圆肩甲、弯下来的上臂（一道蓝箍）、粗护腕（两道蓝箍）、连指手套（三道指缝 + 大拇指）
    sh = Clay(k=0)
    sh.ell((.345, .012, .586), (.128, .124, .120), bone='arm.L', name='ball')
    m.add(rigid(sh.build('shoulder.L', shine(GREY_L), tris=90, voxel=.008, face=False, sym=False), 'arm.L'), both=True)
    up = Clay(k=0)
    up.cone((.398, .010, .515), (.420, .000, .396), .062, .060, round=.012, bone='arm.L', name='upper')
    ax = unit(np.array([.17, -.08, -1.]))
    m.add(rigid(up.build('upper.L', shine(GREY, band_layer(BLUE, ax, [(.045, .072)], origin=(.398, .010, .515))),
                         tris=80, voxel=.008, face=False, sym=False), 'arm.L'), both=True)
    fo = Clay(k=0)
    fo.cone((.420, -.012, .400), (.408, -.058, .188), .100, .110, round=.032, bone='arm.L', name='fore')
    ax2 = unit(np.array([-.012, -.046, -.220]))
    m.add(rigid(fo.build('fore.L', shine(GREY, band_layer(INK, ax2, [(.026, .060), (.168, .202)], origin=(.420, -.012, .400)),
                                          band_layer(BLUE, ax2, [(.030, .056), (.172, .198)], origin=(.420, -.012, .400))),
                         tris=120, voxel=.008, face=False, sym=False), 'arm.L'), both=True)
    hd = Clay(k=.012)
    hd.ell((.408, -.084, .140), (.094, .084, .088), bone='arm.L', name='mitt')
    hd.ell((.328, -.120, .170), (.038, .034, .050), rot=(0, 28, 0), bone='arm.L', name='thumb')
    fing = [[(x, -.160, .190), (x + .002, -.166, .140), (x + .004, -.150, .090)] for x in (.378, .409, .440)]
    m.add(rigid(hd.build('hand.L', shine(GREY, seams(hd, col=INK, w=.003), strokes(INK, fing, w=.0032, both=False)),
                         tris=96, voxel=.007, face=False, sym=False), 'arm.L'), both=True)

    # 腿：膝球 + 大靴子（一道蓝箍、外侧一颗螺栓、前面分两趾）
    kn = Clay(k=.02)
    kn.ell((.172, -.010, .160), (.068, .066, .062), bone='leg.L', name='knee')
    kn.cone((.170, .010, .225), (.172, -.006, .160), .064, .058, round=.015, bone='leg.L', name='thigh')
    m.add(rigid(kn.build('knee.L', shine(GREY_L, prim_color([kn.prim_id('thigh')], GREY_D)), tris=96, voxel=.008, face=False, sym=False), 'leg.L'), both=True)
    bt = Clay(k=.02)
    bt.ell((.175, -.032, .062), (.112, .132, .066), bone='leg.L', name='boot')
    bt.ell((.140, -.128, .040), (.054, .062, .042), bone='leg.L', name='toe1')
    bt.ell((.212, -.124, .040), (.054, .060, .042), bone='leg.L', name='toe2')
    bt.disc((.284, -.032, .064), .022, .010, axis=(1, 0, 0), bone='leg.L', name='nut')
    bk = Skin(GREY,
              band_layer(INK, (0, 0, 1), [(.084, .116)], prim=[bt.prim_id('boot')]),
              band_layer(BLUE, (0, 0, 1), [(.088, .112)], prim=[bt.prim_id('boot')]),
              prim_color([bt.prim_id('nut')], BLUE), seams(bt, names=['toe1', 'toe2'], col=INK, w=.003),
              metal_sheen(hi=HI, lo=GREY_D, spec=(.80, .94), amt=.75, dark=.30))
    m.add(rigid(bt.build('boot.L', bk, tris=124, voxel=.008, face=False, sym=False), 'leg.L'), both=True)

    # 电线：从身后右边（-X）出来，往外绕整整一圈，再往上翘到身子左边，插头朝上，两根插脚
    n = unit(np.array([-.57, -.82, 0.]))                     # 这一圈朝着原画的镜头
    u = unit(np.array([-.82, .57, 0.])); v = np.array([0, 0, 1.])
    C = np.array([-.540, .250, .410]); R = .088
    pts = [(-.140, .250, .310), (-.300, .315, .258), (-.430, .295, .250)]
    for i, th in enumerate(np.radians(np.arange(-120, 300, 30))):
        off = -n * (.024 * (i / 13 - .5))                        # 绕一圈错开一点，不穿过自己
        pts.append(tuple(C + R * (math.cos(th) * u + math.sin(th) * v) + off))
    pts += [tuple(C + .066 * u + .165 * v), tuple(C + .034 * u + .225 * v)]
    end = np.array(pts[-1]); d = unit(np.array([.25, -.10, 1.]))
    F = frame_of(d)
    m.add(cable('cord', pts, .032, shine(GREY_D), 'body'))
    cb = Clay(k=.0)
    cb.box(tuple(end + d * .058), (.054, .042, .060), round=.020, rot=F, bone='body', name='plug')
    cb.box(tuple(end + d * .008), (.026, .022, .016), round=.008, rot=F, bone='body', name='neck')
    for sx in (-1, 1):
        q = end + d * .140 + F[:, 0] * (sx * .024)
        cb.box(tuple(q), (.010, .006, .028), round=.003, rot=F, bone='body', name=f'prong{sx}')
    m.add(cb.build('plug', shine(GREY_L, seams(cb, names=['plug', 'neck'], col=INK, w=.003)),
                   tris=84, voxel=.005, face=False, sym=False))

    # 脸：白眼珠、大黑眼仁，上沿被头盔压平；宽宽的 D 字嘴，一排七颗方牙
    face(m, body, style='bead', at=(0, -.3, .790), size=(.084, .102), gap=.120, iris=INK, pupil='#0b1322', rim=INK,
         mouth=None, cheek=None, skin_col=LIGHT)
    eyes_paint(m, iris='#1b2a46', pupil='#070d18', rim=INK, iris_r=.64, look=(-.03, -.02), cut=.64, slope=.0, line=.10)
    teeth = [('line', [(x, .012 - abs(x) * .05), (x, -.012 + abs(x) * .05)], .0028, '#9fb3c4') for x in (-.0949, -.0569, -.0190, .0190, .0569, .0949)]
    m.add(face_draw(body, (0, -.35, .700), [
        ('fill', dense_poly([(-0.1472, .024), (-0.0690, .016), (0, .014), (0.0690, .016), (0.1472, .024), (0.1207, -.020), (0.0633, -.048), (0, -.056),
                             (-0.0633, -.048), (-0.1207, -.020)], .008), '#22345a'),
        ('fill', dense_poly([(-0.1357, .020), (-0.0690, .013), (0, .011), (0.0690, .013), (0.1357, .020), (0.1288, -.004), (0, -.014), (-0.1288, -.004)], .008), '#ffffff'),
        *teeth,
        ('line', [(-0.1587, .030), (-0.0690, .016), (0, .014), (0.0690, .016), (0.1587, .030)], .0080, INK, .25),
        ('line', [(-0.1472, .024), (-0.1207, -.020), (-0.0633, -.049), (0, -.057), (0.0633, -.049), (0.1207, -.020), (0.1472, .024)], .0068, INK, .2)],
        name='mouth'))
    return m
