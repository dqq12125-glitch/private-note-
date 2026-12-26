# 笑面王：瓷面下收出尖下巴挂在领巾前面，眼角高低错开，紫斗篷撕成五片盖着带金星的暗里子
from kit import *
from kit.anim import _ClipWriter
from kit.face import VectorCanvas
from kit.parts import _tube_mesh, _wrap_part
from mons._mon30 import Shell, ink_line, sheet, split_dense, trim_eyes

MILK, INK, GOLD = '#fff9e9', '#2e203c', '#ffcf65'
PURPLE, DEEP = '#8056b1', '#392550'
SHADOW = '#b7a5c8'
FLAPS = [0, 72, 143, -143, -72]                 # 斗篷五片布角朝哪（度，0 = 正前面）
GAPS = [36, 107, 180, -107, -36]                # 片和片之间露出里子的豁口


def px(*pts):
    """原画放大 4 倍那张裁图上的像素 → 脸平面里的 (x, z)（z 从 .553 算）；第三个数原样留着"""
    return [((p[0] / 4 - 155) / 472, (481 - p[1] / 4) / 472 - .553, *p[2:]) for p in pts]


def gaze(side, size):
    # 睁大的那只是杏仁眼：外眼角往上挑成尖，下眼皮斜着收到鼻子边；眯着的那只外眼角一样尖，下沿一道平线
    # 贴片比眼睛大一圈（闭眼、挨打的眼皮才盖得住两个尖角），画的时候整个缩小一点
    cv = VectorCanvas(192, 192, aa=4)
    cv.x, cv.y = cv.x/.80, cv.y/.80
    if side > 0:
        rim = [(-.91, -.50, 1), (-.85, -.12), (-.62, .30), (-.18, .66), (.28, .80), (.68, .73), (.98, .80, 1), (.90, .42),
               (.86, .02), (.66, -.40), (.24, -.70), (-.24, -.79), (-.62, -.68)]
        eye = [(-.70, -.42, 1), (-.66, -.14), (-.44, .20), (-.08, .44), (.30, .53), (.66, .46, 1), (.70, .10), (.54, -.28),
               (.18, -.54), (-.24, -.64), (-.54, -.57)]
        look, r, grad = (-.02, -.05), .175, ((0, .55), (0, -.10))
    else:
        rim = [(-.98, -.20, 1), (-.82, .16), (-.50, .46), (-.10, .58), (.32, .48), (.66, .18), (.84, -.12), (.97, -.46, 1),
               (.60, -.27), (.20, -.22), (-.40, -.17), (-.80, -.16)]
        eye = [(-.77, -.07, 1), (-.60, .15), (-.34, .33), (-.04, .40), (.28, .32), (.56, .06), (.74, -.20, 1), (.40, -.10),
               (-.10, -.05), (-.50, -.04)]
        look, r, grad = (.10, .10), .165, ((0, .42), (0, .0))
    cv.fill(cv.sd_polygon(smooth_poly(rim)), INK)
    e = cv.sd_polygon(smooth_poly(eye))
    cv.fill_gradient(e, '#f3ae3c', '#fff6a6', p0=grad[0], p1=grad[1])
    cv.push_clip(e)
    x, y = look
    for q, col in [(r, '#9a5b1c'), (r - .035, '#ffc84e'), (r * .50, '#8e5121')]:
        cv.fill(cv.sd_ellipse(x, y, q, q * 1.10), col)
    cv.fill(cv.sd_ellipse(x - .20, y + .16, .055, .055), '#fffef5')
    cv.pop_clip()
    return cv.render()


def grin(ctx, cur):
    # 面具表面弯出的双排牙：牙缝沿弧度斜着走，后槽牙越来越小；牙根外面露一条红牙龈，嘴角一道小弯
    x, y, z = ctx.pos.T
    u = abs(x)/.201
    mid = .375 + .133*u**2.7
    half = .066*np.maximum(0, 1-u**3.8)**.66
    v = (z-mid)/np.maximum(half, .002)
    def paint(d, color, soft=.0015):
        nonlocal cur
        t = (aa_mask(d, soft)*(y < -.065))[:, None]
        cur = cur*(1-t) + rgb(color)*t
    lip = np.maximum((u-1)*.2, abs(z-mid)-half)
    paint(lip-.0050, INK)
    gum = np.maximum(lip+.0030, (u-.80)*.2)
    paint(gum, '#a8463f')
    t = u*3.8+1.56*u**3-.185*u*v
    i = np.floor(t)
    dx = abs(t % 1 - .5)/.462
    upper = v > .02
    top = np.where(i < 5, .90, .80)
    lo, hi = np.where(upper, .045, -.93), np.where(upper, top, -.045)
    dz = (v-(lo+hi)/2)/((hi-lo)/2)
    # 靠牙龈那头圆，咬合的那头平
    out = np.where(upper, dz, -dz)
    p = np.where(out > 0, 2.3, 5.)
    tooth = ((dx**3.2+abs(dz)**p)**(1/3.) - 1)*.011
    d = np.maximum(tooth, (u-.955)*.2)
    paint(d-.0028, INK)
    paint(d, '#fffced')
    shade = np.maximum(d, (.55-u)*.05)                          # 往嘴角去的牙暗一点
    paint(shade, '#ddd2dc')
    return cur


def silk_of(ctx):
    """斗篷面料：从领口往下的褶子，领口底下暗一截；袍子和布角用同一套，接缝看不出来"""
    x, y, z = ctx.pos.T
    a = np.arctan2(x, -y)
    fold = (.5 + .5*np.cos(10*a + 5*z))[:, None]
    silk = rgb(PURPLE) * (1-.30*fold**2)
    return mix(silk, DEEP, (smoothstep(.20, .33, z)*.45)[:, None])


def fabric(ctx, cur):
    """上面紫、往下撕开露出暗里子；豁口里几颗金星"""
    x, y, z = ctx.pos.T
    a = np.arctan2(x, -y)
    silk = silk_of(ctx)
    wrap = lambda b: (b+np.pi) % (2*np.pi)-np.pi
    sd = np.full(len(z), 9.)
    for j, g in enumerate(GAPS):
        top = .150 if abs(g) < 60 else .132
        s = abs(wrap(a-np.radians(g)))*.225
        half = .050*np.clip((top-z)/.075, 0, 1)**.7 + .0045*np.sin(z*230+j)
        sd = np.minimum(sd, np.maximum(s-half, (z-top)))
    t = aa_mask(sd-.0045, .002)[:, None]
    silk = silk*(1-t)+rgb(INK)*t
    t = aa_mask(sd, .002)[:, None]
    silk = silk*(1-t)+rgb(DEEP)*t
    for j, g in enumerate(GAPS):
        for da, h, r in ((-3, .078, .0165), (5, .108, .0095), (8, .070, .0065)):
            da = da if g >= 0 else -da
            q = wrap(a-np.radians(g+da))*.235
            v = z-h
            b = np.hypot(q, v)-r*(.72+.28*np.cos(5*np.arctan2(q, v)))
            k = aa_mask(b, .0015)[:, None]
            silk = silk*(1-k)+rgb(GOLD)*k
    return silk


def cape(m, base, robe):
    """五片撕开的布角：顺着斗篷的坡面铺在下摆上，正前面那片最长；上沿埋进袍子里，看不出接缝"""
    outs = {0: [(-.080, .118), (-.083, .066), (-.075, .044, 1), (-.060, .058), (-.046, .036, 1), (-.034, .040), (-.012, .008),
                (.020, -.010, 1), (.024, .020), (.040, .016, 1), (.048, .044), (.064, .040, 1), (.080, .070), (.080, .118)],
            1: [(-.072, .112), (-.076, .064), (-.066, .046, 1), (-.052, .054), (-.036, .028, 1), (-.016, .034), (.016, .004, 1),
                (.026, .030), (.044, .022, 1), (.056, .048), (.074, .060, 1), (.072, .112)],
            2: [(-.074, .112), (-.076, .060), (-.058, .038, 1), (-.040, .048), (-.018, .012, 1), (.004, .032), (.026, .026, 1),
                (.042, .046), (.060, .036, 1), (.076, .064), (.074, .112)]}
    holes = {0: [(-.036, .078, .0075, .015), (.030, .068, .0085, .018), (.052, .104, .005, .010)], 1: [(.012, .066, .006, .013)], 2: [(-.02, .070, .006, .012)]}
    for i, deg_ in enumerate(FLAPS):
        kind = 0 if deg_ == 0 else (1 if abs(deg_) < 100 else 2)
        flip = -1. if deg_ < 0 else 1.
        c = np.radians(deg_)

        def at(u, v, h, c=c, side=kind):
            z = float(v)
            ang = c + u / .245
            P, n = base.at(ang, z)
            off = -.004 + .012*float(smoothstep(.112, .085, z)) + (.022 if side == 1 else .010)*float(smoothstep(.070, .0, z))
            return P + n*(off + h)

        poly = smooth_poly([(p[0]*flip, *p[1:]) for p in outs[kind]], step=2)

        def paint(ctx, cur, kind=kind, flip=flip):
            u, v = ctx.uv[:, 0]*flip, ctx.uv[:, 1]-.2
            cur = silk_of(ctx)
            for a, b, ra, rb in holes[kind]:
                e = (np.abs(u-a)/ra)**1.3+(np.abs(v-b+(u-a)*.35)/rb)**1.3
                cur = mix(cur, INK, aa_mask((e-1.25)*.006, .0014)[:, None])
                cur = mix(cur, DEEP, aa_mask((e-.80)*.006, .0014)[:, None])
            return cur.astype(np.float32)
        raw = lambda u, v: (u, v+.2)                              # 贴图走向的第二个数按一圈算，挪到正数里
        q = sheet('tatter%d' % i, poly, at, Skin(PURPLE, paint), 'body',
                  inner=[(-.045, .09), (0., .09), (.045, .09), (-.03, .062), (.02, .055)], thick=.008, line=.5, uv=raw)
        q._clay = robe                                              # 夹缝的明暗和袍子用同一份，接缝不跳
        m.add(q)


def build():
    m = Mon('midnight', gait='float', hover=.11, energy=.81, habit='look',
            attack_style='swipe', arms_wide=True, tex_size=640)
    m.bone('body', None, (0, 0, .074), (0, 0, .335))
    m.bone('head', 'body', (0, 0, .335), (0, -.045, .88))
    m.bone('arm.L', 'body', (.148, 0, .244), (.308, -.078, .302), both=True)
    c = Clay(k=.034)
    # 下巴收成 V 字、挂在领巾前面；往上才张开成脑壳
    c.bean([(.229, 0, 0, -.176), (.262, .066, .056, -.178), (.300, .108, .092, -.146), (.345, .150, .132, -.108),
            (.435, .217, .190, -.048), (.526, .262, .222, -.012), (.605, .264, .228, -.002), (.700, .264, .226),
            (.905, 0, 0)], bone='head', name='mask')
    c.ell((.117, -.151, .598), (.128, .088, .110), k=.041, both=True, bone='head', name='brow.L')
    c.ell((.192, -.110, .530), (.074, .078, .046), rot=(0, -24, 0), k=.036, both=True, bone='head', name='cheek.L')    # 颧骨
    c.ell((.128, -.188, .704), (.092, .038, .026), rot=(0, -17, 24), k=.040, both=True, bone='head', name='ridge.L')    # 眉骨
    c.ell((.150, -.080, .764), (.080, .080, .038), rot=(0, 34, 0), k=.040, both=True, bone='head', name='root.L')      # 角根一圈鼓起
    c.ell((0, -.236, .490), (.038, .044, .034), bone='head', name='nose', k=.017)
    c.ell((0, -.220, .548), (.024, .030, .062), bone='head', name='bridge', k=.022)
    dent = Clay(k=.02)
    dent.ell((.309, -.105, .632), (.056, .095, .040), both=True)
    c.sub(dent, k=.045)                                             # 太阳穴往里一点

    plane = Puff([(-.23, -.12), (.23, -.12), (.23, .32), (-.23, .32)], at=(0, -.16, .553))
    curl = px((533, 577, 5), (508, 572, 7), (496, 605, 10), (528, 640, 12), (585, 630, 13), (615, 575, 13), (612, 525, 13), (580, 482, 12),
              (530, 465, 12), (465, 467, 13), (395, 497, 16), (345, 560, 19), (328, 625, 21), (348, 690, 22), (405, 742, 21),
              (468, 795, 20), (500, 850, 18), (502, 905, 17), (478, 955, 16), (430, 990, 16), (375, 1002, 14), (315, 985, 12),
              (276, 945, 10), (272, 908, 7), (290, 893, 5), (308, 910, 3))
    curl = [(x, z, w * (1 + .42 * float(smoothstep(8, 17, w)))) for x, z, w in curl]         # 粗的地方再宽一点，才有原画那条绸带的分量
    stem = px((395, 680, 11), (420, 600, 11), (450, 520, 11), (490, 440, 9), (580, 335, 2))
    unitw = lambda P, add=0.: [(x, z, w / 1888 + add) for x, z, w in P]
    rays = [(x-.004, z*1.48+.022, 1) for x, z, *_ in star_poly(.050, .021, 8, rot=90)]

    def markings(ctx, cur):
        color = cur
        for P in (curl, stem):
            color = ink_line(plane, '#935324', unitw(P, .0030))(ctx, color)
        for P in (curl, stem):
            color = ink_line(plane, GOLD, unitw(P))(ctx, color)
        color = ink_line(plane, '#e0a03c', unitw([(x + .004, z - .004, w * .45) for x, z, w in curl[7:15]]))(ctx, color)
        thin = lambda *q, col=SHADOW: ink_line(plane, col, unitw(px(*q)))
        # 太阳穴、眉骨、眼下、下唇的细皱纹；嘴角两道小弯
        for q in ([(1062, 510, 1), (1068, 560, 5), (1104, 615, 1)], [(258, 590, 1), (252, 640, 5), (228, 695, 1)],
                  [(820, 575, 1), (755, 620, 6), (722, 690, 1)], [(782, 918, 1), (830, 945, 5), (905, 956, 1)],
                  [(590, 1390, 1), (670, 1398, 7), (752, 1388, 1)]):
            color = thin(*q)(ctx, color)
        for q in ([(1016, 962, 2), (1062, 938, 8), (1096, 940, 8), (1117, 962, 2)], [(264, 1026, 2), (276, 1006, 7), (298, 998, 7), (324, 1004, 2)]):
            color = thin(*q, col=INK)(ctx, color)
        # 鼻孔
        for s in (-1, 1):
            color = ink_line(plane, INK, [(s*.043, -.068, .003), (s*.031, -.072, .0062), (s*.016, -.083, .002)])(ctx, color)
        color = plane.fill(DEEP, [(-.150, -.003, 1), (-.141, .006), (-.129, .004), (-.127, -.009), (-.138, -.023), (-.150, -.038, 1),
                                  (-.162, -.023), (-.173, -.009), (-.171, .004), (-.159, .006)])(ctx, color)     # 眼下的小心形
        color = plane.fill('#503963', rays)(ctx, color)
        return np.where((ctx.pos[:, 1] < -.056)[:, None], color, cur)

    def backside(ctx, cur):
        # 后脑勺：面具的系带、系带正中一颗金边八尖星（背面没有脸）；系带绕过侧面、接到两只角的根上
        x, y, z = ctx.pos.T
        line = .615 + .9*x*x + .74*np.maximum(0, .045-y)**1.15*(y > -.2)
        half = .0155 * smoothstep(-.090, .030, y) ** .7                     # 往前越来越细，到角根收成一个尖，不会齐齐地断掉
        band = aa_mask(np.abs(z - line) - half, .002) * (y > -.088)
        cur = mix(cur, DEEP, band[:, None])
        a = np.arctan2(x, z - .625)
        ray = .036 + .042*np.abs(np.cos(4*a))**5
        star = aa_mask(np.hypot(x, z - .625) - ray, .002) * smoothstep(.08, .14, y)
        cur = mix(cur, '#503963', star[:, None])
        # 星外面一道细金边（不能再添成对的圆纹，背后会像一张脸）
        rim = aa_mask(np.abs(np.hypot(x, z - .625) - (ray + .013)) - .0050, .002) * smoothstep(.08, .14, y)
        cur = mix(cur, GOLD, rim[:, None])
        return cur.astype(np.float32)

    sk = Skin(MILK, gradient('#c6b8d3', axis=(0, 1, 0), lo=.025, hi=.213),
              gradient('#d1c3d8', axis=(0, 0, -1), lo=-.36, hi=-.20), grin, markings, backside)
    body = m.add(c.build('mask', sk, tris=1590, face=False))
    face(m, body, style='bead', at=(0, -.223, .597), gap=.134, size=(.210, .1875),
         pupil=INK, rim=INK, iris=GOLD, cheek=None, mouth=None, skin_col=MILK)
    eyes_paint(m, painter=gaze)
    trim_eyes(m)
    bent_horn(m, [(.153, -.078, .777), (.185, -.099, .848), (.202, -.105, .919),
                  (.195, -.103, .969), (.178, -.11, 1.006)], [.061, .055, .037, .02, .002],
              Skin('#362656', band_layer(GOLD, (0, .25, 1), [(.82, .862)]),
                   top_light(.33, col='#a492cd')), segs=10, samples=9)
    rings = [(-.05, .294, .246), (.049, .276, .214), (.179, .213, .167), (.303, .168, .138), (.368, 0, 0)]
    robe = Clay(k=.02)
    robe.bean(rings, bone='body')
    base = Clay(k=.02)
    base.bean([(-.16, .312, .270)] + rings, bone='body')            # 没剪过下摆的整片，给布角找坡面用
    robe.sdf(above_wave(z0=.050, amp=.020, n=9, phase=sym_phase(9, 'lobe'), hub=.153),
             ((-.36, -.36, -.1), (.36, .36, .132)), op='int', k=.025, name='hem')
    m.add(robe.build('robe', Skin(PURPLE, fabric), tris=560, voxel=.008, face=False))
    cape(m, Shell(base, -.06, .14), robe)
    # 领巾：前低后高斜着绕两道，前面压在下巴后头，只在脸两边露出来
    for i, (z0, rx, ry, tilt, r, col) in enumerate([(.312, .164, .134, .066, .030, PURPLE), (.264, .180, .144, .046, .027, '#694594')]):
        a = np.linspace(np.pi, 3*np.pi, 17)                         # 接头放在背后
        ring = [(rx*np.sin(t), .008 - ry*np.cos(t), z0 - tilt*np.cos(t) + .005*np.sin(3*t)) for t in a]
        q = _wrap_part('scarf%d' % i, *_tube_mesh(ring, [r]*len(ring), segs=6, samples=18, round_cap=0),
                       Skin(col, gradient(DEEP, axis=(0, 0, -1), lo=-z0-.03, hi=-z0+.05, alpha=.8)), bone='body')
        q.loose = True
        m.add(q)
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
                       tris=280, voxel=.005, face=False)
    glove.loose = True
    m.add(glove, both=True)
    tex_dense(m, {'robe': .72, 'hand*': .6, 'scarf*': .45, 'horn*': .6, 'tatter*': .7})
    split_dense(m, 'mask', lambda C, N: (C[:, 1] < -.03) & (N[:, 1] < -.05), hi=1.35, lo=.55)
    return clip_tweak(m, floating)


def floating(cw):
    # 倒下时压在身子底下的那只手往胸前收，不戳进地里
    if cw.name == 'faint':
        for f in range(1, cw.span+2):
            q = float(smoothstep(.15, .55, (f-1)/cw.span))
            add_turn(cw, 'arm.L', f, (0, 0, 1), -62*q)
        return
    # 低空飘：身子略往前倾，两只手套一前一后划
    if cw.name != 'happy':
        return
    a = _ClipWriter(cw.info, 'fly', 36, loop=True)
    for f in range(1, 38):
        t = 2*np.pi*(f-1)/36
        a.set(f, 'root', loc=(0, 0, .16 + .035*np.sin(t)))
        a.set(f, 'body', rot=[((1, 0, 0), .20 + .05*np.sin(t-.6))])
        a.set(f, 'head', rot=[((1, 0, 0), -.14 - .04*np.sin(t-1.1)), ((0, 1, 0), .07*np.sin(t))])
        for s, k in ((1, 'L'), (-1, 'R')):
            a.set(f, 'arm.'+k, rot=[((0, 1, 0), -s*(.30 + .22*np.sin(t + (0 if s > 0 else np.pi)))),
                                    ((1, 0, 0), .18*np.sin(t-.8))])
    a.commit()
