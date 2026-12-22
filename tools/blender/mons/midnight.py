# 笑面王：瓷面下收出尖下巴，眼角高低错开，紫袍下摆围一圈金星
from kit import *
from kit.face import VectorCanvas

MILK, INK, GOLD = '#fff9e9', '#2e203c', '#ffcf65'
PURPLE, DEEP = '#8056b1', '#392550'


def gaze(side, size):
    # 眼眶等宽，右眼睑压低。瞳仁都是两重金环
    cv = VectorCanvas(size, size, aa=4)
    s = side
    lid = cv.sd_halfplane(0, -.47 if s > 0 else -.11, -.27 if s > 0 else .04, 1)
    eye = cv.sub(cv.sd_ellipse(0, .04 if s > 0 else -.224, .86, .83), lid, k=.15)
    cv.fill_gradient(eye, '#ffba51', '#fffbab', p0=(0, .72), p1=(0, -.29))
    cv.stroke(eye, INK, width=.142)
    for r, color in [(.21, '#8e5121'), (.18, GOLD), (.093, '#945120')]:
        cv.fill(cv.sd_ellipse(-.045*s, .19, r, r), color)
    cv.fill(cv.sd_ellipse(-.139, .294, .04, .04), '#fffef5')
    return cv.render()


def grin(ctx, cur):
    # 在面具表面弯出双排牙；分缝沿弧度倾斜，后槽牙随嘴角渐小
    x, y, z = ctx.pos.T
    u = abs(x)/.201
    mid = .375 + .133*u**2.7
    half = .064*np.maximum(0, 1-u**3.8)**.68
    v = (z-mid)/np.maximum(half, .002)
    def paint(d, color):
        nonlocal cur
        t = (aa_mask(d, .0021)*(y < -.065))[:, None]
        cur = cur*(1-t) + rgb(color)*t
    paint(np.maximum((u-1)*.2, abs(z-mid)-half-.006), INK)
    t = u*3.8+1.56*u**3-.185*u*v
    dx = abs(t % 1 - .5)/.45
    dz = (abs(v)-.445)/.40
    tooth = (dx**3+abs(dz)**3-1)*.008
    paint(np.maximum(tooth, (u-.926)*.2), '#fffced')
    return cur


def fabric(ctx, cur):
    x, y, z = ctx.pos.T
    a = np.arctan2(x, -y)
    fold = (.5 + .5*np.cos(9*a + 4*z))[:, None]
    silk = rgb(PURPLE) * (1-.36*fold**2)
    edge = .106-.044*np.cos(4*a)+.012*np.cos(20*a)
    t = aa_mask(z-edge, .003)[:, None]
    silk = silk*(1-t)+rgb(DEEP)*t
    for j in range(12):
        u = ((a-(j+.5)*np.pi/6+np.pi)%(2*np.pi)-np.pi)*.24
        v = z-(.068 if j%3 else .056)
        r = .017 if j%2 else .011
        sd = np.hypot(u, v)-r*(.76+.24*np.cos(5*np.arctan2(u, v)))
        k = aa_mask(sd, .002)[:, None]
        silk = silk*(1-k)+rgb(GOLD)*k
    return silk


def build():
    m = Mon('midnight', gait='float', hover=.11, energy=.81, habit='look',
            attack_style='swipe', arms_wide=True)
    m.bone('body', None, (0, 0, .074), (0, 0, .335))
    m.bone('head', 'body', (0, 0, .335), (0, -.045, .88))
    m.bone('arm.L', 'body', (.148, 0, .244), (.308, -.078, .302), both=True)
    c = Clay(k=.034)
    c.bean([(.229, 0, 0, -.096), (.307, .151, .148, -.065), (.435, .218, .196, -.039),
            (.526, .271, .224, -.012), (.665, .26, .226),
            (.902, 0, 0)], bone='head', name='mask')
    c.ell((.117, -.151, .602), (.139, .09, .13), k=.041, both=True, bone='head', name='brow.L')
    c.ell((0, -.237, .505), (.042, .038, .033), bone='head', name='nose', k=.017)
    # 金色卷纹绕右眼，鼻梁上是八尖暗星
    curl = [(-.169, -.015), (-.19, -.009), (-.179, -.045), (-.123, -.046),
            (-.066, .006), (-.081, .074), (-.165, .134), (-.15, .198),
            (-.094, .224), (-.05, .192), (-.063, .157), (-.089, .16), (-.079, .179)]
    stem = [(-.126, .112), (-.112, .184), (-.085, .242), (-.05, .269)]
    plane = Puff([(-.23, -.12), (.23, -.12), (.23, .32), (-.23, .32)], at=(0, -.16, .553))
    def markings(ctx, cur):
        color = cur
        for path, w in [(curl, .012), (stem, .006)]:
            color = plane.line('#935324', path, w+.003)(ctx, color)
            color = plane.line(GOLD, path, w)(ctx, color)
        for s in (-1, 1):
            color = plane.line(INK, [(s*.043, -.054), (s*.023, -.061), (s*.015, -.07)], .007)(ctx, color)
        color = plane.fill(DEEP, [(-.17, .009), (-.149, .008), (-.134, .009), (-.151, -.014)])(ctx, color)
        rays = [(x, z*1.36+.016, 1) for x, z, *_ in star_poly(.06, .027, 8, rot=90)]
        color = plane.fill('#503963', rays)(ctx, color)
        return np.where((ctx.pos[:, 1] < -.056)[:, None], color, cur)
    sk = Skin(MILK, gradient('#c6b8d3', axis=(0, 1, 0), lo=.025, hi=.213),
              gradient('#d1c3d8', axis=(0, 0, -1), lo=-.38, hi=-.21), grin, markings)
    body = m.add(c.build('mask', sk, tris=2020, face=False))
    face(m, body, style='bead', at=(0, -.223, .599), gap=.125, size=(.153, .148),
         pupil=INK, rim=INK, iris=GOLD, cheek=None, mouth=None, skin_col=MILK)
    eyes_paint(m, painter=gaze)
    bent_horn(m, [(.153, -.078, .777), (.185, -.099, .848), (.202, -.105, .919),
                  (.195, -.103, .969), (.178, -.11, 1.006)], [.061, .055, .037, .02, .002],
              Skin('#362656', band_layer(GOLD, (0, .25, 1), [(.82, .862)]),
                   top_light(.33, col='#a492cd')), segs=10, samples=9)
    robe = Clay(k=.02)
    robe.bean([(-.05, .294, .246), (.049, .276, .214), (.179, .209, .165),
               (.303, .166, .154), (.375, 0, 0)], bone='body')
    robe.sdf(above_wave(z0=.034, amp=.034, n=9, phase=sym_phase(9, 'lobe'), hub=.153),
             ((-.36, -.36, -.1), (.36, .36, .132)), op='int', k=.025, name='hem')
    m.add(robe.build('robe', Skin(PURPLE, fabric), tris=860, voxel=.008, face=False))
    # 悬空的手腕用紫色袖口收住，掌心朝上
    hand = Clay(k=.015)
    hand.ell((.273, -.066, .272), (.027, .055, .048), bone='arm.L', name='cuff')
    hand.ell((.322, -.077, .282), (.065, .055, .045), bone='arm.L', name='palm')
    for i, y in enumerate([-.109, -.072, -.037]):
        hand.tube([(.329, y, .279), (.369, y, .307), (.379-.012*i, y, .34-.01*i)],
                  r=[.027, .027, .018], bone='arm.L')
    hand.tube([(.304, -.102, .284), (.323, -.127, .335), (.31, -.128, .371)],
              r=[.024, .02, .014], bone='arm.L')
    glove = hand.build('hand.L', Skin(PURPLE, prim_color(hand.prim_id('cuff'), DEEP)),
                       tris=332, voxel=.005, face=False)
    glove.loose = True
    m.add(glove, both=True)
    return m
