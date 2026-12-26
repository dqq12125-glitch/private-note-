# 太空神龙：深蓝的小神龙，浅蓝的吻部和肚皮、胸口一颗金星，头顶光环和小金冠，蝙蝠小翅膀，卷成圈的长尾巴
# 紫水晶原画长在背上；按大地图要骑的要求搬到后颈和尾巴上，背脊中段留平地给人坐
from kit import *
from mons._mon33 import *

NAVY, DEEP, LIT = '#343f8a', '#242c66', '#47559f'
PALE, SHADE, INK, EYEINK = '#e3e8fb', '#b4c0e8', '#161a44', '#2b1a2e'
GOLD, GOLDHI, GOLDLO = '#fcc92c', '#fff0a0', '#c8861c'
CRY, CRYHI, CRYLO = '#c3b4f4', '#f6f0ff', '#8a74cc'
HORN = '#8f9bdc'

# 尾巴往外撇、翘得高：从斜前方看，那个圈要露在翅膀外面（原画最好认的地方之一）
TAIL = [(0, .13, .220, .140), (.14, .29, .180, .112), (.330, .34, .255, .090), (.465, .31, .430, .068),
        (.540, .30, .580, .052), (.575, .33, .715, .042), (.515, .285, .815, .034), (.420, .21, .785, .028),
        (.420, .21, .695, .023), (.490, .265, .680, .018), (.505, .275, .735, .012)]
UNDER = [(0, (0, 0, -1)), (.25, (0, .45, -1)), (.45, (0, 1, -.4)), (.62, (0, 1, .3)), (.8, (0, 0, 1)), (1, (0, -1, 0))]

HS = np.array((0, .165, .015))     # 头整套往后往上挪：两条后腿站着，身子竖起来
HK = 1.15                           # 头整套放大
NECK = np.array((0, -.045, .60))


def hs(q):
    return tuple(NECK + (np.asarray(q, float) + HS - NECK) * HK)


def hr(*r):
    return tuple(x * HK for x in r)


ROOT = np.array((.175, .075, .52))
DW = unit((1., .0, .40))          # 翅膀从根到尖
FW = unit((.10, -1., .10))         # 翅面朝前
MEM = '#222c6b'


def wings(m):
    out = [(-.035, -.005), (-.085, .12), (-.10, .235, 1), (-.055, .30), (-.012, .415, 1), (.04, .355), (.098, .34, 1),
           (.085, .275), (.082, .22), (.155, .185, 1), (.11, .135), (.098, .09), (.14, .03, 1), (.05, -.02)]
    w = Puff(out, at=ROOT, dir=tuple(DW), face=tuple(FW), thick=.030, rim=.005, cup=.02, size=1.40)
    elbow, tip_ = np.array(w.at(-.082, .235)), np.array(w.at(-.012, .42))
    m.bone('wing.L', 'body', ROOT, elbow, both=True)
    m.bone('wing.tipL', 'wing.L', elbow, tip_)
    m.bone('wing.tipR', 'wing.R', mx(elbow), mx(tip_))
    bones = [w.line('#4a59ac', [(-.018, .0), (-.076, .13), (-.095, .24)], .020, taper=False),
             w.line('#4a59ac', [(-.095, .24), (-.055, .325), (-.013, .455)], .013, taper=False),
             w.line('#4a59ac', [(-.09, .245), (.0, .31), (.10, .365)], .009, taper=False),
             w.line('#4a59ac', [(-.09, .235), (.03, .222), (.165, .20)], .009, taper=False),
             w.line('#4a59ac', [(-.078, .17), (.035, .10), (.145, .035)], .009, taper=False)]
    part = plate(w, 'wing.L', Skin(MEM, *bones, w.edge(INK, .007, soft=.002), shade=.15), bone='wing.L', eps=.002, grid=.10, inset=.013)
    y = w.local(part.v)[1]
    t = smoothstep(.17, .29, y).astype(np.float32)
    part.w = {'wing.L': 1 - t, 'wing.tipL': t}
    add_lr(m, part)
    claw = rod('wclaw.L', [w.at(-.095, .24), w.at(-.135, .255), w.at(-.152, .29)], [.018, .012, .003], Skin(HORN), 'wing.L', segs=4, samples=3, round_cap=0)
    claw.w = {'wing.L': np.ones(len(claw.v), np.float32) * .2, 'wing.tipL': np.ones(len(claw.v), np.float32) * .8}
    add_lr(m, claw)


def crystals(m, tail, tbones):
    def cry(name, at, d, h, r, bone, roll=0, loose=False, both=False):
        m.add(flat_part(name, [prism_pts(at, d, h, r, sides=4 if h < .1 else 5, roll=roll, tip=.34, taper=.0, bury=.025, jit=.06)],
                        CRY, hi=CRYHI, lo=CRYLO, light=(-.3, -.6, .75), up=.3, down=-.15, bone=bone, glow=.5, sharp=15,
                        loose=loose), both=both)
    # 背上一丛大水晶（照原画），从后颈下面一路到尾巴根
    cry('cry_n1', (0, .135, .565), (0, .62, .80), .235, .062, 'body', 20)
    cry('cry_n2.L', (.085, .125, .515), (.48, .66, .58), .180, .048, 'body', 45, both=True)
    cry('cry_n3', (0, .185, .435), (0, .90, .44), .175, .048, 'body', 10)
    cry('cry_n4.L', (.075, .170, .365), (.45, .85, .28), .115, .034, 'body', 30, both=True)
    # 尾巴背上一路往后变小
    for i, (f, h, r) in enumerate([(.10, .165, .048), (.21, .135, .042), (.32, .105, .034), (.43, .085, .028), (.55, .065, .022)]):
        up = -interp_keys(UNDER, f)[0]
        at, n = tail.surf(f, up, .75)
        cry(f'cry_t{i}', at, n + tail.tan(f) * .25, h, r, tbones[min(int(f * 2), 1)], 17 * i, loose=True)
    # 飘在尾巴旁边的小碎晶
    for i, (at, d, h, bone) in enumerate([((.33, .22, .58), (-.2, .1, 1), .085, 'tail2'), ((.30, .26, .74), (-.3, .1, 1), .070, 'tail2'),
                                          ((.60, .26, .46), (.4, .1, 1), .066, 'tail2')]):
        cry(f'cry_f{i}', at, d, h, h * .34, bone, 30 * i, loose=True)


def halo(m):
    """光环：斜斜地浮在王冠后面，前半圈藏在头顶里（原画也是从角后面绕过去）"""
    a = np.linspace(0, 2 * math.pi, 29)
    pts = [hs((.330 * math.sin(t) - .010, -.185 + .135 * math.cos(t), .970 + .060 * math.cos(t))) for t in a]
    r = rod('halo', pts, .021, Skin(GOLD, gradient(GOLDHI, axis=(0, 0, 1), lo=.96, hi=1.05), glow=.55), 'head', segs=4, samples=20,
            round_cap=0)
    r.loose = True
    m.add(r)


def dragon_eye(side=1, size=128):
    """原画的眼睛：深棕大眼珠，下面一大弯蓝，外侧和下沿露一弯眼白，左上一大颗亮点"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=4)
    s = 1. if side >= 0 else -1.
    eye = cv.sd_ellipse(0, 0, .84, .87)
    cv.fill(eye, '#ffffff')
    cv.push_clip(eye)
    ix, iy, rx, ry = -s * .10, .06, .70, .78
    ir = cv.sd_ellipse(ix, iy, rx, ry)
    cv.fill(ir, '#3a1f20')
    cv.push_clip(ir)
    cv.fill(cv.sd_ellipse(ix, iy - .62 * ry, rx * 1.05, ry * .60), '#39698f')
    cv.fill(cv.sd_ellipse(ix, iy - .86 * ry, rx * .72, ry * .36), '#86bade', soft=.04)
    cv.fill(cv.sd_ellipse(ix, iy + .02, rx * .50, ry * .42), '#3a1f20')
    cv.pop_clip()
    cv.fill(cv.sd_ellipse(ix - .24, iy + .30, .25, .24), '#ffffff')
    cv.fill(cv.sd_ellipse(ix + .30, iy - .30, .11, .11), '#ffffff')
    cv.pop_clip()
    cv.stroke(eye, '#14163a', width=.10)
    return cv.render()


def build():
    m = Mon('spacedragon', gait='biped', habit='look', energy=.85, heaviness=1.2, tail_wag=.55, wing_speed=.6,
            attack_style='lunge', plant=True, tex_size=320)
    pass
    m.bone('body', None, (0, .03, .24), (0, -.01, .54))
    m.bone('head', 'body', (0, 0, .55), hs((0, -.21, .93)))
    m.bone('leg.L', None, (.19, .03, .25), (.262, -.02, 0), both=True)
    m.bone('arm.L', 'body', (.200, -.035, .505), (.345, -.12, .27), both=True)
    t = Path(TAIL)
    tbones = t.chain(m, 'tail', 0., 1., 2, parent='body')

    c = Clay(k=.045)
    c.ell((0, .035, .285), (.292, .218, .176), bone='body', name='trunk')          # 胯
    c.ell((0, -.02, .41), (.236, .184, .178), bone='body', name='chest')
    c.ell((0, -.055, .305), (.240, .196, .170), bone='body', name='tummy')          # 小肚子往前鼓
    c.tube([(0, -.015, .46), (0, -.025, .55), (0, -.045, .65)], r=[.188, .164, .152], bones=['body', 'head'], name='neck')
    c.ell(hs((0, -.235, .735)), hr(.242, .20, .205), bone='head', name='head')
    c.ell(hs((0, -.388, .632)), hr(.196, .138, .098), bone='head', k=.026, name='snout')
    c.ell(hs((0, -.30, .606)), hr(.212, .15, .096), bone='head', k=.034, name='jaw')
    c.ell((.195, .030, .215), (.140, .164, .156), bone='leg.L', k=.022, both=True, name='hip.L', crease=.45)   # 大腿
    prb = (.126, .162, .068)
    pb = leg(c, (.190, .03, .22), (.268, -.055, 0), r=(.140, .112), paw=prb, bone='leg.L', knee=(.262, -.005, .11))
    # 每只脚三个圆圆的爪包
    for i, dx in enumerate((-.058, 0, .058)):
        y = pb[1] - prb[1] * (.92 - abs(dx) * 3.2)
        c.ell((pb[0] + dx, y, .038), (.032, .048, .038), bone='leg.L', k=.007, both=True, name=f'claw{i}.L')
    ids = lambda *n: [c.prim_id(k) for k in n]
    head = ids('head', 'snout', 'jaw')
    claws = ids(*[f'claw{i}.{s}' for i in range(3) for s in 'LR'])
    belly = ids('neck', 'chest', 'trunk', 'tummy')

    def under(ctx, cur):
        # 身子底下（朝下的面）也是浅色的
        mm = smoothstep(.75, .9, -ctx.nrm[:, 2]) * np.isin(ctx.prim, ids('trunk', 'tummy'))
        return cur * (1 - mm[:, None]) + rgb(SHADE) * mm[:, None]

    def fore(lay, y=-.13, n0=.12, n1=.0):
        """只画在朝前的胸口上：不会从脖子后面透出来（后面就是座位）"""
        def f(ctx, cur):
            k_ = (aa_mask((ctx.pos[:, 1] - y).astype(np.float32), .004) * smoothstep(n0, n1, ctx.nrm[:, 1]))[:, None]
            return cur * (1 - k_) + lay(ctx, cur) * k_
        return f
    def cheek(lay, y):
        """吻部浅色的后沿：从侧面看是一条往前收的圆弧，边要清楚"""
        def f(ctx, cur):
            z = ctx.pos[:, 2] - hs((0, 0, .628))[2]
            k_ = aa_mask((ctx.pos[:, 1] - y + 9. * z * z).astype(np.float32), .004)[:, None]
            return cur * (1 - k_) + lay(ctx, cur) * k_
        return f
    MUZ = [(x * HK, hs((0, 0, z))[2]) for x, z in [(0, .545), (.146, .558), (.206, .61), (.196, .668), (.13, .70), (.05, .706), (0, .695)]]
    CHEST = [(0, .135), (.095, .165), (.150, .245), (.162, .34), (.145, .43), (.125, .50), (.122, .57), (0, .585)]
    skin = Skin(NAVY,
                gradient(DEEP, axis=(0, 0, -1), lo=-.30, hi=-.08),
                under,
                fore(patch(SHADE, shape='front', c=(0, 0, 0), poly=smooth_poly(CHEST, sym=True), depth=.04, prim=belly), y=.03),
                fore(patch(PALE, shape='front', c=(0, 0, .024), poly=smooth_poly([(x * .97, min(z, .49)) for x, z in CHEST], sym=True), depth=.04, prim=belly), y=.03),
                patch(GOLD, shape='front', c=(0, -.18, .37), depth=.16, prim=belly, poly=star_poly(.092, .046)),
                cheek(patch(SHADE, shape='front', c=(0, 0, -.018), poly=smooth_poly(MUZ, sym=True), depth=.24, prim=head), hs((0, -.285, 0))[1]),
                cheek(patch(PALE, shape='front', c=(0, 0, .006), poly=smooth_poly(MUZ, sym=True), depth=.24, prim=head), hs((0, -.297, 0))[1]),
                prim_color(claws, LIT),
                shade=.3)
    body = m.add(c.build('body', skin, tris=1680, face=False, voxel=.009))
    body.half33 = True

    hand = lambda cc: [cc.tube([(.350 + dx, -.125 - .01 * (1 - abs(dx) * 18), .262), (.356 + dx * 1.35, -.162, .198)], r=[.029, .012], bone='arm.L', k=.010,
                               name=f'nail{i}') for i, dx in enumerate((-.045, .003, .050))]
    arm_pts = [(.200, -.030, .510), (.300, -.050, .440), (.350, -.090, .350), (.350, -.118, .278)]

    def nails(ctx, cur):
        k_ = smoothstep(.248, .232, ctx.pos[:, 2])[:, None]
        return cur * (1 - k_) + rgb(LIT) * k_
    m.add(limb(body, arm_pts, r=[.096, .088, .078, .078],
               bone='arm.L', skin=Skin(NAVY, gradient(DEEP, axis=(0, 0, -1), lo=-.34, hi=-.27), nails, shade=.3), name='arm.L',
               tris=250, more=hand, voxel=.007), both=True)

    face(m, body, style='bead', at=hs((0, -.445, .762)), size=hr(.112, .136), gap=.122 * HK, iris='#6fa6d8', pupil='#512b20', rim=INK,
         mouth=None, cheek=None, skin_col=NAVY)
    eyes_paint(m, dragon_eye)
    K = lambda *pt: [(x * HK, z * HK) for x, z in pt]
    top = [(-.128, .030), (-.100, .006), (-.062, -.008), (-.020, -.010), (.020, -.010), (.062, -.008), (.100, .006), (.128, .030)]
    low = [(.108, -.012), (.078, -.048), (.036, -.068), (0, -.072), (-.036, -.068), (-.078, -.048), (-.108, -.012)]
    m.add(face_draw(body, hs((0, -.52, .61)), [
        ('fill', K(*top, *low), '#4a1c34'),
        ('fill', K((-.050, -.052), (-.022, -.040), (.006, -.036), (.034, -.042), (.054, -.052), (.030, -.064), (0, -.068), (-.028, -.064)), '#ef7f95'),
        ('fill', K((.040, -.010), (.084, -.004), (.064, -.046)), '#ffffff'),
        ('line', K(*top, *low, top[0]), .0095, INK),
        ('line', K((.040, -.011), (.064, -.047), (.084, -.005)), .0055, INK),
        ('oval', (-.040 * HK, .062 * HK, .016, .010), INK), ('oval', (.040 * HK, .062 * HK, .016, .010), INK)]))
    for q in m.parts:                       # 贴片透明的地方按头的皮来烤
        if q.img is not None:
            q.skin = body.skin
    sink_rim([q for q in m.parts if q.img is not None], .003)
    horn = [hs(q) for q in [(.150, -.215, .865), (.196, -.200, .940), (.210, -.18, .998), (.202, -.165, 1.045)]]
    m.add(rod('horn.L', horn, hr(.070, .054, .032, .004), Skin(HORN, gradient('#c4ccf6', axis=(0, 0, 1), lo=.95, hi=1.14), shade=.4), 'head',
              segs=7, samples=6, round_cap=0), both=True)
    m.add(crown_spikes(hs((0, -.305, .915)), dir=(0, -.18, 1), r=.090, band=.044, spike=.086, n=5, flare=1.24, th=.013))
    m.add(point_gem(hs((0, -.402, .945)), (0, -1, .15), .020, r=1.0, sides=4, col='#ffe27a', lo=GOLDLO, hi='#ffffff', bone='head',
                    name='jewel'))
    halo(m)

    m.add(limb(body, [p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=tbones, name='tail', tris=420, reach=.05, until=.22,
               voxel=.008, skin=Skin(NAVY, tube_belly(PALE, t, UNDER, width=56, edge=SHADE, edge_w=.012, f1=.66),
                                     shade=.25)))
    wings(m)
    crystals(m, t, tbones)
    tex_dense(m, {'body': 1.0, 'tail': .7, 'arm*': .6, 'wing*': .9, 'halo': .35, 'horn*': .4, 'wclaw*': .3})
    m.loose33 = 1.5
    return moves(m, tbones)


def star_poly(R, r):
    pts = []
    for i in range(10):
        a = math.pi * i / 5
        k = R if i % 2 == 0 else r
        pts.append((k * math.sin(a), k * math.cos(a)))
    return np.array(pts)


LEGS = ['leg.L', 'leg.R']
WINGS = ['wing.L', 'wing.R', 'wing.tipL', 'wing.tipR']


def moves(m, tb):
    def wingpose(p, lift, lag, size, back=.42):
        for k, s in (('L', 1), ('R', -1)):
            d0, n0 = (DW, FW) if s > 0 else (mx(DW), mx(FW))
            ax, an = aim(d0, n0, (s, back, .06), (0, -.34, 1))
            p.rad('wing.' + k, (ax, an), (Y, -s * math.radians(lift)), scale=(size, size, size))
            p('wing.tip' + k, (Y, -s * lag))

    def tail_wave(p, ph, yaw, pitch, base=0.):
        for i, b in enumerate(tb):
            p(b, (Z, yaw * math.sin(ph - i * 1.0)), (X, (base if i == 0 else 0) + pitch * math.sin(ph - i * 1.0 + 1.2)))

    def paddle_legs(p, ph, amp, tuck):
        for k, s in (('L', 1), ('R', -1)):
            p('leg.' + k, (X, tuck + amp * math.sin(ph + (0 if s > 0 else math.pi))))

    def air(amp, lag_amp, size, h_wave):
        def fn(p, u):
            t = 2 * math.pi * u
            wingpose(p, 6 + amp * math.sin(t), lag_amp * math.sin(t - 1.1), size)
            paddle_legs(p, t, 6, 30)
            for k, s in (('L', 1), ('R', -1)):
                p('arm.' + k, (X, 26 + 5 * math.sin(t - 1)), (Y, -s * 6))
            p('head', (X, -4 - h_wave * math.sin(t - .9)))
            tail_wave(p, t, 16, 6, base=-6)
        return fn

    def swim(p, u):
        # 整只往前趴下去游，头抬回来看前面；胳膊划水、两条腿打水，尾巴跟着摆
        t = 2 * math.pi * u
        p.lean(52 + 3 * math.sin(t), (0, 0, .36))
        for k, s in (('L', 1), ('R', -1)):
            p('wing.' + k, (Z, s * 26 + s * 4 * math.sin(t)), (Y, s * 8))
            p('wing.tip' + k, (Y, s * 18))
            p('arm.' + k, (X, -30 + 34 * math.sin(t + (0 if s > 0 else math.pi))), (Y, -s * 16))
            p('leg.' + k, (X, 34 + 16 * math.sin(2 * t + (0 if s > 0 else math.pi))))
        p('head', (X, -38 - 2 * math.sin(t - .6)))
        tail_wave(p, t, 30, 5, base=-18)

    def kneel(p, u):
        # 腿缩短蹲下去，身子往前倾，两只手往前撑
        q = ss(u / .92)
        for k, s in (('L', 1), ('R', -1)):
            p('leg.' + k, (X, -8 * q), scale=(1, 1, 1 - .42 * q))
            p('arm.' + k, (X, -42 * q), (Y, -s * 6 * q))
            p('wing.' + k, (Y, s * 10 * q))
        p('body', (X, 20 * q), loc=(0, 0, -.085 * q))
        p('head', (X, -14 * q))
        p(tb[0], (X, -10 * q))

    def fix(cw):
        still(cw, WINGS, keep=('faint',))
        if cw.name in ('idle', 'walk', 'run', 'happy', 'cast'):
            hz = {'idle': 1, 'walk': 1, 'run': 2, 'happy': 2, 'cast': 2}[cw.name]
            amp = {'idle': 7, 'walk': 9, 'run': 18, 'happy': 30, 'cast': 34}[cw.name]
            for f in range(1, cw.span + 2):
                t = 2 * math.pi * hz * (f - 1) / cw.span
                p = P(cw, f)
                for k, s in (('L', 1), ('R', -1)):
                    p('wing.' + k, (Y, -s * amp * math.sin(t)))
                    if cw.name in ('run', 'happy', 'cast'):
                        p('wing.tip' + k, (Y, -s * amp * .6 * math.sin(t - 1)))

    H = lambda u: .30 + .035 * math.sin(2 * math.pi * u)
    low = -.0
    return clips(m, {
        'fly': (36, True, 9, air(30, 22, 1.75, 3), H),
        'glide': (60, True, 4, air(3, 4, 1.75, 1.5), H),
        'swim': (36, True, 8, swim, lambda u: .04 + .02 * math.sin(2 * math.pi * u)),
        'kneel': (24, False, 6, kneel, low),
    }, fix=fix)
