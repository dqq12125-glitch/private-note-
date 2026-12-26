# 风暴獭，岸上两脚站。下水时以腰为轴向前趴，头和鱼尾各自转回水平。
# 头冠是一片前后走向的薄鳍（正面看窄、侧面看是一整道浪）；尾巴绕到身子右后方翘起来，尾鳍两瓣张开
import math
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons.springdeer import feet
from mons._mon34 import thin_decals, limit, unfold
from mons._re39b import lift_decal
from mons._ride43 import tidy, sink_rim
from mons._swim44 import X, Y, Z, ss, clips, _settle
from mons.cloudchick import Blade

BLUE, DARK, INK = '#1e6cb6', '#174f8c', '#35201f'
ICE, ICE2, GOLD = '#d3f1fc', '#a3cfe2', '#ffe04a'
CLOUD, MIST, TEAL, FOAM = '#f7faff', '#b7cddc', '#368cbc', '#68b8da'

# 尾巴中线：贴着地面往后、往右绕，尾根翘起来（点 = x, y, z, 粗）
TAIL = [(0, .085, .185, .090), (-.040, .190, .110, .084), (-.122, .290, .094, .068), (-.206, .366, .140, .053), (-.268, .408, .232, .040)]
FLUKE = dict(at=(-.264, .405, .222), dir=(-.26, .08, 1.), face=(-.42, -.90, .02))


def clouds(m, body, at, balls, name, w):
    """五个圆鼓包拼一朵云，沿前后方向摆：balls = [(往外 x, 往后 y, 高 z, 半径)…]；只在每个鼓包的下面抹一点蓝灰"""
    c = Clay(k=.007)
    at = np.asarray(at, float)
    for j, (x, y, z, r) in enumerate(balls):
        c.ell(at+(x, y, z), (r, r, r*.92), bone='body', name='curl%d' % j)
    B = np.array([(at[0]+x, at[1]+y, at[2]+z, r) for x, y, z, r in balls])
    def under(ctx, col):
        # 每个鼓包自己的下面三分之一抹蓝灰：看这个点落在哪个球面上
        P = ctx.pos
        d = np.stack([np.abs(np.linalg.norm(P-q[:3], axis=1)-q[3]) for q in B], 1)
        j = d.argmin(1)
        h = (P[:, 2]-B[j, 2])/B[j, 3]
        return mix(col, MIST, smoothstep(-.04, -.16, h)[:, None])
    p = c.build(name+'.L', Skin(CLOUD, under), tris=300, voxel=.0065, face=False, sym=False)
    p.bone, p.w = None, {b: np.full(len(p.v), a) for b, a in w.items()}
    m.add(p, both=True)


def turn_to(frm, to):
    """把一组方向（两根互相垂直的轴）转到另一组：返回 3×3"""
    def basis(a, b):
        a = unit(np.asarray(a, float)); b = np.asarray(b, float); b = unit(b - a*(a@b))
        return np.stack([a, b, np.cross(a, b)], 1)
    return basis(*to) @ basis(*frm).T


def axis_turn(R):
    from mathutils import Matrix
    ax, an = Matrix(R.tolist()).to_quaternion().to_axis_angle()
    return tuple(ax), math.degrees(an if an <= math.pi else an-2*math.pi)


def rx(d):
    a = math.radians(d)
    return np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])


def rz(d):
    a = math.radians(d)
    return np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])


def water(m):
    lean = 87
    p0, p1, p2 = (np.array(v[:3]) for v in (TAIL[0], TAIL[2], TAIL[-1]))
    # 趴平以后尾巴两节各自拉直到正后方，尾鳍躺平
    W1 = turn_to((p1-p0, (0, 0, 1)), ((0, 1, -.10), (0, 0, 1)))
    W2 = turn_to((FLUKE['dir'], FLUKE['face']), ((0, 1, -.02), (0, 0, 1)))
    R1 = rx(lean).T @ W1
    a1, d1 = axis_turn(R1)
    a2, d2 = axis_turn(W1.T @ W2)

    def flat(p, q, t=0, swim=False):
        p.lean(lean*q, (0, 0, .402))
        p('head', (X, (-86+2*np.sin(t))*q), loc=(0, .050*q, .082*q))
        s = np.sin(t) if swim else .25*np.sin(t)
        p('tail1', (a1, d1*q), (X, q*11*s))
        p('tail2', (a2, d2*q), (X, q*18*(np.sin(t-1.2) if swim else .25*np.sin(t-1.2))))
        for k, s in [('L', 1), ('R', -1)]:
            w = s*np.sin(t) if swim else 0
            p('leg.'+k, (X, q*(7+13*w)), (Y, -s*10*q))
            p('arm.'+k, (X, q*(4+12*w)), (Y, -s*q*(40+9*np.cos(t)*swim)))

    def swim(p, u):
        flat(p, 1, 2*np.pi*u, True)

    def kneel(p, u):
        q = ss(u/.94)
        flat(p, q)
        p('body', scale=(1+.035*q, 1, 1-.11*q))

    def carry(p, u):
        flat(p, 1, 2*np.pi*u)

    def fix(cw):
        # 手只在云外面摆：往里、往后的幅度都收住，掌心不会插进大腿的云
        if cw.name in ('attack', 'happy', 'cast', 'run', 'walk', 'hit'):
            for k in 'LR':
                limit(cw, 'arm.'+k, pitch=(-46, 9), total=46)
        if cw.name in ('walk', 'run'):
            for k in 'LR':
                limit(cw, 'leg.'+k, total=22 if cw.name == 'run' else 18)
        if cw.name == 'hit':
            limit(cw, 'body', pitch=(-9, 10))
            limit(cw, 'tail1', pitch=(-4, 16))
            _settle(cw, range(1, cw.span+2), lambda u: .003)
        tidy(cw, tol=(.002, .004, .006))
        feet(cw)
    return clips(m, {'kneel': (24, False, 12, kneel, .001), 'carry': (60, True, 8, carry, .002),
                     'swim': (30, True, 10, swim, lambda u: .016+.008*np.sin(2*np.pi*u))}, fix=fix)


def build():
    m = Mon('stormotter', gait='biped',
            attack_style='swipe', arms_wide=True, energy=.86, heaviness=1.1, habit='look', tail_wag=.70)
    m.bone('body', None, (0, 0, .200), (0, .010, .660))
    m.bone('head', 'body', (0, .010, .660), (0, -.030, .900))
    m.bone('leg.L', None, (.125, .010, .225), (.146, .004, .008), both=True)
    m.bone('arm.L', 'body', (.135, .012, .555), (.212, -.105, .325), both=True)
    m.bone('tail1', 'body', TAIL[0][:3], TAIL[2][:3])
    m.bone('tail2', 'tail1', TAIL[2][:3], TAIL[-1][:3])
    c = Clay(k=.040)
    c.bean([(.088, 0, 0), (.165, .150, .128, .004), (.265, .182, .160, .002), (.360, .186, .163, -.002), (.470, .164, .148, .003),
            (.580, .139, .127, .010), (.670, .126, .112, .012), (.750, .128, .112, .004), (.800, 0, 0, 0)], bone='body', name='trunk')
    c.ell((0, -.028, .803), (.152, .148, .143), bone='head', name='head')
    c.ell((0, -.080, .722), (.146, .116, .078), bone='head', name='chin')
    c.ell((.052, -.164, .742), (.083, .062, .046), bone='head', name='muzzle.L', both=True, k=.020)
    c.ell((.132, .014, .884), (.038, .030, .040), bone='head', name='ear.L', both=True, k=.012)
    c.ell((.118, .020, .195), (.085, .112, .112), bone='leg.L', both=True, name='hip.L', k=.034, crease=.35)
    pr = (.070, .096, .043)
    foot = leg(c, (.136, .008, .15), (.146, .014, 0), r=(.070, .050), paw=pr, bone='leg.L')
    mask = [(0, .56), (.100, .60), (.131, .665), (.133, .735), (.108, .787), (.060, .806), (.022, .800), (0, .796)]
    bib = [(0, .118), (.062, .128), (.106, .172), (.136, .250), (.137, .330), (.122, .430), (.104, .530), (.097, .620), (0, .64)]
    low = [(0, .119), (.061, .129), (.104, .173), (.131, .240), (.096, .204), (.050, .178), (0, .170)]
    on = lambda pts: [tuple(q)+(w[3],) for q, w in zip(on_skin(c, [p[:3] for p in pts]), pts)]
    mir = lambda P: P
    # 头顶两道从额角弯到后脑的黄纹；脸颊一道月牙接着往下的闪电；大腿云底下一道月牙
    marks = [on([(.046, -.150, .895, .006), (.066, -.105, .935, .013), (.080, -.030, .955, .014), (.078, .045, .925, .013), (.062, .098, .860, .004)]),
             on([(.112, -.105, .815, .003), (.150, -.050, .822, .012), (.158, .015, .800, .016), (.150, .060, .752, .012), (.138, .075, .690, .003)]),
             on([(.14, .054, .722, .006), (.14, .018, .690, .007), (.14, .032, .660, .007), (.14, -.020, .628, .007), (.14, -.006, .600, .006),
                 (.14, -.040, .560, .002)]),
             on([(.21, .075, .150, .005), (.22, .020, .122, .015), (.21, -.050, .104, .014), (.17, -.105, .104, .003)])]
    zig = [marks[2]]
    muz = [c.prim_id('muzzle.L'), c.prim_id('muzzle.R')]
    sk = Skin(BLUE, gradient(DARK, axis=(0, 0, -1), lo=-.20, hi=-.05, alpha=.30),
              tiger_stripes(GOLD, [marks[0], marks[1], marks[3]], taper=False, soft=.0025, samples=26),
              tiger_stripes(GOLD, [[a, b] for z in zig for a, b in zip(z[:-1], z[1:])], taper=False, soft=.002, samples=4),
              patch(ICE, shape='front', c=(0, -.10, 0), poly=smooth_poly(mask, sym=True), depth=.030), prim_color(muz, ICE),
              patch(ICE, shape='front', c=(0, -.02, 0), poly=smooth_poly(bib, sym=True), depth=.045, prim=[c.prim_id('trunk'), c.prim_id('chin')]),
              patch(ICE2, shape='front', c=(0, -.02, 0), poly=smooth_poly(low, sym=True), depth=.045, prim=c.prim_id('trunk')),
              patch(TEAL, shape='front', c=(0, -.09, 0), poly=smooth_poly([(.026, .843, 1), (.046, .870), (.088, .891), (.114, .884), (.106, .866), (.068, .853)]),
                    depth=.09),
              patch(TEAL, shape='front', c=(0, -.09, 0), poly=smooth_poly([(-.026, .843, 1), (-.046, .870), (-.088, .891), (-.114, .884), (-.106, .866), (-.068, .853)][::-1]),
                    depth=.09),
              spots('#123f72', [(.142, -.018, .886, .024)]),
              strokes(INK, paw_toes(foot, pr), w=.0062))
    body = m.add(c.build('body', sk, tris=1960, voxel=.008, face=False))
    face(m, body, style='bead', at=(0, -.2, .833), gap=.0765, size=(.056, .068),
         iris='#3a1f18', rim=INK, pupil=INK, mouth=None, cheek=None, skin_col=BLUE)
    eyes_cut(m, cut=.36, slope=.56, line=.17, pupil='#2c1712', iris='#3a1f18', rim=INK)
    for p in m.parts:
        if p.name in ('eye.L', 'eye.R'):                       # 眼珠是整颗深棕，只留左上一点白
            p.img = dark_eye(1 if p.name == 'eye.L' else -1, p.img.shape[1])
    m.add(face_draw(body, (0, -.24, .742), [
        ('fill', [(-.082, -.010), (-.052, -.014), (-.069, -.044)], INK),
        ('fill', [(-.076, -.013), (-.058, -.016), (-.068, -.036)], '#fff6df'),
        ('line', [(-.106, .018), (-.088, -.004), (-.050, -.012), (0, .010), (.052, -.011), (.085, -.006), (.104, .017)], .0075, INK),
        ('line', [(0, 0), (0, .034)], .006, INK),
        ('fill', [(-.040, .063), (0, .072), (.040, .063), (.026, .035), (0, .026), (-.026, .035)], INK),
        ('oval', (0, .052, .029, .013), '#475969'), ('oval', (-.006, .059, .017, .005), '#a0bfdb')], n=10))
    for j in range(2):
        path = [(.094, -.196, .766-j*.024), (.155, -.212, .774-j*.034), (.212, -.196, .757-j*.060)]
        m.add(strip_decal(_wrap_part('whisker%d.L' % j, *_tube_mesh(path, [.003, .0031, .0014],
              segs=5, samples=5, round_cap=0), Skin(INK), bone='head', line=.23), bins=6), both=True)
    # 头冠：前后走向的一道浪，尖朝后，后面一小撮；只有前沿一条细亮边
    crest = Blade([(-.115, -.010), (-.072, .058), (-.022, .112), (.030, .146), (.090, .156, 1), (.066, .116), (.060, .082), (.088, .070),
                  (.134, .040, 1), (.110, -.012), (.0, -.030)],
                 at=(0, -.022, .905), dir=(0, 0, 1), face=(1, 0, 0), thick=.060, rim=.012, puff_w=.05, grid=.055)
    m.add(crest.part('crest', Skin(BLUE, crest.line(FOAM, [(-.086, .006), (-.050, .052), (-.006, .092), (.036, .117), (.070, .130)], .0055),
          crest.line(DARK, [(.058, .082), (.040, .046), (.034, .008)], .007)), bone='head'))
    shoulder = Clay(k=.028)
    shoulder.tube([(.132, .012, .555), (.196, .004, .470), (.216, -.040, .392), (.214, -.100, .336)],
                  r=[.051, .054, .053, .046], bone='arm.L', name='paw')
    n = unit(np.array([0, -.64, -.76]))
    out = lambda P: [tuple(p)+(w,) for p, w in P]
    # 上臂一道大闪电；两道环的上沿各冒一个小尖
    zz = [[(.27, .034, .500, .0035), (.27, .000, .470, .0062), (.27, -.004, .494, .0062), (.27, -.050, .456, .0030)],
          [(.27, -.034, .392, .0085), (.27, -.036, .424, .0020)],
          [(.27, -.080, .360, .0080), (.27, -.082, .388, .0020)]]
    spur = []
    for path in zz:
        q = [tuple(v)+(w[3],) for v, w in zip(on_skin(shoulder, [p[:3] for p in path]), path)]
        spur += [[u, v] for u, v in zip(q[:-1], q[1:])]
    arm = shoulder.build('arm.L', tris=262, voxel=.010, face=False, sym=False,
               skin=Skin(BLUE, band_layer(GOLD, tuple(n), [(-.283, -.258), (-.232, -.207)]), tiger_stripes(GOLD, spur, taper=False, both=False, soft=.002, samples=5),
               strokes(INK, [[(.210, -.156, .345), (.212, -.166, .324), (.212, -.156, .296)],
                             [(.236, -.150, .345), (.240, -.160, .327), (.242, -.150, .302)]], w=.005, both=False)))
    m.add(arm, both=True)
    # 肩上的云从前胸绕过肩膀到背后；大腿的云挂在胯的外侧偏后，让开手
    clouds(m, body, (.172, .056, .594), [(-.036, -.108, -.034, .032), (.016, -.074, -.012, .048), (.004, -.010, .030, .060),
                                         (.004, .066, .006, .054), (.046, .004, -.020, .052)], 'mist', {'body': .6, 'arm.L': .4})
    clouds(m, body, (.192, .052, .196), [(-.020, -.108, -.026, .027), (.010, -.066, -.004, .041), (.006, -.006, .024, .049),
                                         (.000, .056, .002, .042), (.034, .008, -.016, .042)], 'foam', {'leg.L': 1.})
    tail = Clay(k=.022)
    tail.tube([p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=['tail1', 'tail2'], name='base')
    def keel(ctx, col):
        P = ctx.pos; T = np.array([p[:3] for p in TAIL]); D = catmull(T, 400)
        k = np.argmin(((P[:, None]-D[None])**2).sum(2), 1); d = unit(P-D[k])
        u = k/399.
        low = d[:, 2] + .30*(1-u)*0 - d[:, 0]*.45*u
        return mix(col, ICE, (smoothstep(-.52, -.60, low)*smoothstep(.93, .80, u))[:, None])
    m.add(tail.build('tail', Skin(BLUE, keel), tris=250, face=False, voxel=.009, sym=False))
    fin = Blade([(-.036, -.040), (-.080, .004), (-.146, .050), (-.212, .122, 1), (-.142, .130), (-.066, .098), (.002, .046, 1),
                 (.022, .106), (.050, .166), (.104, .222, 1), (.126, .134), (.104, .046), (.036, -.040)],
                thick=.052, rim=.013, puff_w=.05, cup=.02, grid=.055, size=.93, **FLUKE)
    m.add(fin.part('fluke', Skin(BLUE, fin.edge(FOAM, .008), fin.line(DARK, [(0, -.01), (-.055, .046), (-.130, .092)], .006),
                                 fin.line(DARK, [(0, -.01), (.044, .056), (.084, .134)], .006)), bone='tail2'))
    thin_decals(m)
    sink_rim([p for p in m.parts if p.name.startswith(('eye.', 'mouth'))], .005)
    lift_decal([p for p in m.parts if p.name == 'mouth'][0], body)
    tex_dense(m, {'arm*': 1.45, 'tail': 1.15})
    unfold(m, skip=[p.name for p in m.parts if p.name not in ('body', 'arm.L', 'arm.R', 'tail', 'foam.L', 'foam.R', 'mist.L', 'mist.R')])
    return water(m)


def dark_eye(side, size, cut=.36, slope=.56):
    """整颗深棕的眼睛，内眼角压低，左上一大点白"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=9)
    s = 1. if side >= 0 else -1.
    eye = cv.sub(cv.sd_ellipse(0., 0., .84, .87), -cv.sd_halfplane(0., cut, -s*slope, 1.), k=.03)
    cv.fill(eye, '#341a14')
    cv.push_clip(eye)
    cv.fill(cv.sd_ellipse(0., -.55, .46, .24), '#4a261c', soft=.10)
    cv.fill(cv.sd_ellipse(-.10, .10, .25, .30, rot=10.), '#ffffff')
    cv.pop_clip()
    y = lambda x: cut + s*slope*x
    cv.stroke_curve([(-.92, y(-.92)), (0., y(0.)), (.92, y(.92))], INK, w0=.17, w1=.17, taper=.25, samples=16)
    return cv.render()
