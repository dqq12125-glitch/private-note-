# 跳跳电虫：黄黑相间的圆胖蜂虫，奶白脸盘、青绿大眼、咧嘴笑，屁股又大又圆往后撅，三对带电纹的淡黄翅
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons.hailwing import Pose, Q, extra_clips, firm_head, hind_wing, flap_pair, rest_hind, cast_open
from mons._re28 import plate, turns, low_lift

YEL, ORANGE, CREAM, BLACK, INK = '#fbc746', '#e3a038', '#fdf4d0', '#38383c', '#4a2316'
WING, HONEY, VEIN = '#fffaea', '#f5c94e', '#fffef6'
# 前翅根、后翅根、最上面那对窄翅根：都长在头后面的背上
TOP, LOW, HIGH = (.092, .158, .528), (.104, .172, .505), (.062, .168, .532)


def zigzag(w, pts, wid):
    """一道有棱有角的电纹：两头细中间粗，拐弯是尖的"""
    C = np.asarray(pts, float)

    def f(ctx, col0):
        x, y, _ = w.local(ctx.pos)
        best = np.full(x.shape, 9., F32)
        for i in range(len(C) - 1):
            (ax, ay), (ex, ey) = C[i], C[i + 1] - C[i]
            t = np.clip(((x - ax) * ex + (y - ay) * ey) / max(ex * ex + ey * ey, 1e-12), 0, 1)
            u = (i + t) / (len(C) - 1)
            best = np.minimum(best, np.hypot(x - ax - ex * t, y - ay - ey * t) - wid * (1 - .75 * u))
        return mix(col0, VEIN, aa_mask(best.astype(F32), .0014)[:, None])
    return f


def wings(m):
    up = [(-.012, -.010), (.05, .030), (.14, .070), (.245, .094), (.325, .082), (.372, .032), (.362, -.030),
          (.300, -.074), (.20, -.082), (.10, -.058), (.04, -.032)]
    low = [(-.012, -.010), (.06, .024), (.14, .046), (.215, .040), (.252, .004), (.238, -.040), (.17, -.062), (.08, -.044)]
    high = [(-.012, -.008), (.06, .022), (.16, .046), (.26, .052), (.335, .030), (.352, -.012), (.310, -.048), (.20, -.056), (.08, -.034)]

    # 剪影 x = 从翅根往外，y = 往上；face 朝前
    def make(name, outline, at, up_deg, size, L, bolts, back=.30, face_n=(.28, -1., .10)):
        a = np.radians(up_deg)
        out = np.array([np.cos(a) * .97, back, np.sin(a)])
        face_n = np.asarray(face_n, float)                   # 往后仰一点，内缘就不会蹭到后脑勺
        y = unit(np.cross(unit(face_n), unit(out)))          # 剪影的 x 轴要沿 out：Puff 里横向 = dir × face
        if y[2] < 0 or (abs(y[2]) < .3 and y[0] > 0):
            y = -y
        flip = -1. if np.cross(y, unit(face_n)) @ out < 0 else 1.
        k = lambda pts: [(flip * px * size, py * size) for px, py in pts]
        w = Puff([(flip * px, py) for px, py in outline], at=at, dir=y, face=face_n, thick=.022, rim=.007, cup=.015 * flip, size=size)

        def honey(ctx, cur):                                  # 翅根蜜黄，往翅尖一路淡成奶白，没有台阶
            x, y_, _ = w.local(ctx.pos)
            u = np.hypot(x, y_ * .8) / (L * size) - .30 * y_ / (.09 * size) * .35
            return mix(cur, HONEY, (smoothstep(1.02, .05, u) * .95)[:, None]).astype(F32)
        part = plate(w, name, Skin(WING, honey, w.edge('#fffdf4', .009, soft=.003), *[zigzag(w, k(p), q * size) for p, q in bolts]),
                     bone='wing.L', eps=.0024, grid=.085, maxseg=.075, inset=.010)
        flat_decal(part, w, res=150)
        part.dense = 1.4
        return part, unit(out)

    big = [([(.02, 0), (.10, .022), (.115, .000), (.20, .030), (.212, .006), (.325, .052)], .0062),
           ([(.115, .000), (.165, -.030), (.215, -.026), (.262, -.052)], .0046), ([(.20, .030), (.225, .062), (.262, .060)], .0040)]
    small = [([(.02, 0), (.085, .014), (.100, -.008), (.160, .010), (.215, -.002)], .0050), ([(.100, -.008), (.135, -.034), (.18, -.036)], .0038)]
    tall = [([(.03, 0), (.12, .012), (.128, -.012), (.21, .010), (.222, -.014), (.31, .006)], .0050)]
    w1, d1 = make('wing.L', up, TOP, 36, 1.30, .37, big)
    w2, d2 = make('hind.L', low, LOW, 2, 1.34, .25, small)
    w3, _ = make('high.L', high, HIGH, 58, 1.20, .35, tall, back=.42)
    o = np.array(TOP)
    m.bone('wing.L', 'body', o, o + d1 * .22, both=True)
    m.bone('wing.tipL', 'wing.L', o + d1 * .22, o + d1 * .46)
    m.bone('wing.tipR', 'wing.R', mirror(o + d1 * .22), mirror(o + d1 * .46))
    f = smoothstep(.15, .30, (np.asarray(w1.v) - o) @ d1)
    w1.w = {'wing.L': 1 - f, 'wing.tipL': f}
    add_lr(m, w1)
    add_lr(m, w3)
    hind_wing(m, w2, np.array(LOW), np.array(LOW) + d2 * .26)
    r = w2.mirrored(name='hind.R'); r.bone = 'wing.hindR'
    m.add(w2); m.add(r)


def clips(info):
    pivot = (0, .06, .36)
    for name, span, beats, pitch, lift, amp in (('fly', 24, 3, 30, .26, 33), ('glide', 48, 6, 38, .28, 14)):
        P = Pose(info, name, span)
        for f in range(1, span + 2):
            t = (f - 1) / span * 2 * np.pi
            flap = np.sin(t * beats)
            P.root(f, pitch + 4 * np.sin(t), lift + .03 * np.sin(t * 2), pivot)
            P.turn(f, 'head', Q((1, 0, 0), -pitch * .72))
            P.turn(f, 'tail1', Q((1, 0, 0), -pitch * .75 + 3 * np.sin(t * 2 - .8)))     # 大屁股往下垂着，不撅到天上
            # 前翅从水平下面一点扇到水平上面一大截，后翅慢半拍、幅度小一半
            flap_pair(P, f, 14, amp * flap - 27, amp * .55 * np.sin(t * beats - .3) - 14, amp * .8 * np.sin(t * beats - 1.1), lean=-14)
            for s, k in ((1, 'L'), (-1, 'R')):
                P.turn(f, 'leg.' + k, Q((1, 0, 0), 24 + 9 * np.sin(t * 2 + s)))
                P.turn(f, 'arm.' + k, Q((1, 0, 0), -14 + 8 * np.sin(t * 2 - s)))
                P.turn(f, 'ear.' + k, Q((1, 0, 0), -22 - 6 * np.sin(t * 2 - .6)))
        P.done()


def tidy(cw):
    rest_hind(cw)
    cast_open(cw, 12, 26)
    if cw.name == 'cast':                                     # 放招：手往两边让，不埋进腮帮子
        for k, s in (('L', 1), ('R', -1)):
            a = 58 if s > 0 else 30                            # 左手本来就弯在身前，要多让一些
            turns(cw, 'arm.' + k, (0, 1, 0), [(0, 0), (.3, s * 6), (.45, s * a), (.8, s * a), (1, 0)])
            turns(cw, 'arm.' + k, (0, 0, 1), [(0, 0), (.3, s * a * .5), (.8, s * a * .5), (1, 0)])
        turns(cw, 'head', (1, 0, 0), [(0, 0), (.2, 13), (.85, 13), (1, 0)])      # 头少仰一点：下巴底下那圈皮不会被拉开、露出一道道亮刺
    if cw.name in ('happy', 'attack'):                        # 举手的时候也往外让一点
        for k, s in (('L', 1), ('R', -1)):
            a = 22 if s > 0 else 12
            turns(cw, 'arm.' + k, (0, 1, 0), [(0, 0), (.25, s * a), (.7, s * a), (1, 0)])
    if cw.name == 'hit':                                      # 往后仰的时候大屁股翘起来，不蹭到地
        turns(cw, 'tail1', (1, 0, 0), [(0, 0), (.2, 13), (.5, 9), (1, 0)])
        low_lift(cw)
    if cw.name == 'idle':                                     # 站着的时候大屁股往一边歪着（和原画一样，从侧前方看得全）
        turns(cw, 'tail1', (0, 0, 1), [(0, -13), (1, -13)])
    if cw.name in ('run', 'walk'):                            # 跑：胳膊往外张一点，不扫到大腿
        a = 9 if cw.name == 'run' else 4
        for k, s in (('L', 1), ('R', -1)):
            turns(cw, 'arm.' + k, (0, 1, 0), [(0, -s * a), (1, -s * a)])


def bug_eye(side=1, size=128, aa=4):
    """青绿大眼：眼珠都往怪兽左边看一点（白眼白露在另一边），底下一道平平的眼线"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa)
    r = .87
    base = cv.sub(cv.sd_ellipse(0., 0., r * .92, r), cv.sd_halfplane(0., -.70, 0., 1.), k=.04)
    cv.fill(base, '#ffffff')
    cv.push_clip(base)
    ix, iy, ir = .13, -.02, .76
    cv.fill(cv.sd_ellipse(ix, iy, ir * .92, ir * 1.06), '#1f6f72')
    cv.fill(cv.sd_ellipse(ix, iy - ir * .52, ir * .74, ir * .46), '#5fc0ab', alpha=.95, soft=.05)
    cv.fill(cv.sd_ellipse(ix, iy + ir * .04, ir * .50, ir * .64), '#0e2f38')
    cv.fill(cv.sd_ellipse(ix - .27, iy + .33, .20, .20), '#ffffff')
    cv.fill(cv.sd_ellipse(ix + .30, iy - .30, .095, .090), '#ffffff', alpha=.95)
    cv.pop_clip()
    cv.stroke(base, INK, width=.075)
    cv.stroke_curve([(-.70, .52), (-.38, .79), (0, .87), (.38, .79), (.70, .52)], INK, w0=.12, w1=.12, taper=.5, samples=24)
    cv.stroke_curve([(-.80, -.66), (-.3, -.72), (.3, -.72), (.80, -.66)], INK, w0=.075, w1=.075, taper=.4, samples=16)
    return cv.render()


def antenna(m, k, pts):
    """触角：细细一根杆，两道黑环，顶上一个椭圆的头"""
    ring = lambda u: smoothstep(.27, .29, u) * smoothstep(.40, .38, u) + smoothstep(.47, .49, u) * smoothstep(.60, .58, u)

    def paint(ctx, cur):
        return mix(cur, BLACK, ring(ctx.uv[:, 0])[:, None]).astype(F32)
    d = unit(np.asarray(pts[-1]) - np.asarray(pts[-2]))
    end = np.asarray(pts[-1])
    P = [*pts, tuple(end + d * .020), tuple(end + d * .042), tuple(end + d * .064)]
    R = [.016, .0122, .0125, .026, .034, .026]
    V, F, UV = _tube_mesh(P, R, samples=11, segs=6, round_cap=.8)
    m.bone('ear.' + k, 'head', pts[0], P[-1])
    m.add(_wrap_part('ant.' + k, V, F, UV, Skin(YEL, paint), bone='ear.' + k))


def build():
    m = Mon('jitterbug', gait='biped', energy=1.3, habit='look', wing_speed=2.2, ear_soft=1.2, plant=True,
            attack_style='swipe', idle_sec=2.0, tail_wag=.35,
            fx=[fx_buzz(['wing.L', 'wing.R'], hz=6, deg=10, clips=('idle', 'walk', 'happy', 'run'))])
    m.bone('body', None, (0, .06, .17), (0, .0, .47))
    m.bone('head', 'body', (0, .0, .47), (0, -.05, .86))
    m.bone('tail1', 'body', (0, .10, .33), (0, .50, .29))
    m.bone('arm.L', 'body', (.190, -.05, .395), (.245, -.13, .27), both=True)
    m.bone('leg.L', None, (.126, .090, .19), (.150, .055, 0), both=True)
    c = Clay(k=.038)
    c.ell((0, .000, .292), (.218, .195, .205), bone='body', name='belly')
    c.ell((0, .300, .316), (.288, .262, .212), bone='tail1', k=.05, name='abdomen')      # 大圆屁股：最认得出来的一样
    c.ell((0, .130, .455), (.150, .130, .092), bone='body', k=.05, name='nape')           # 头后面到屁股的背
    c.ell((0, -.045, .660), (.246, .205, .208), bone='head', k=.022, name='head')
    c.ell((0, -.075, .568), (.256, .186, .122), bone='head', name='cheek')               # 最宽在嘴的高度：梨形脑袋
    c.ell((.128, .090, .155), (.084, .094, .098), bone='leg.L', both=True, k=.025, name='thigh.L')
    c.tube([(.138, .085, .13), (.147, .075, .085), (.150, .071, .040)], r=[.056, .038, .036], bone='leg.L', both=True, name='shin.L')
    c.ell((.152, .045, .029), (.062, .086, .030), bone='leg.L', both=True, k=.014, name='foot.L')
    head = [c.prim_id(n) for n in ('head', 'cheek')]
    torso = [c.prim_id(n) for n in ('belly', 'abdomen', 'nape')]
    legs_ = [c.prim_id(n) for n in ('thigh.L', 'thigh.R', 'shin.L', 'shin.R')]
    feet = [c.prim_id(n) for n in ('foot.L', 'foot.R')]
    mask = [(0, .385), (.13, .400), (.208, .490), (.222, .580), (.200, .680), (.150, .762), (.088, .784), (.036, .752), (0, .708)]
    stripe_axis = tuple(unit(np.array([0, -.90, 1.])))
    mark = '#ffe88c'
    skin = Skin(YEL,
                gradient(ORANGE, axis=(0, 0, -1), lo=-.20, hi=-.06),
                # 背上和身侧的黑道先画，再盖上整块奶白肚皮，最后只有一道黑带绕过肚皮上沿
                band_layer(BLACK, stripe_axis, [(-.140, -.090), (.020, .070), (.172, .220)], soft=.004),
                patch(CREAM, shape='front', c=(0, 0, 0), depth=-.03, prim=torso,
                      poly=smooth_poly([(0, .070), (.10, .095), (.158, .17), (.172, .27), (.160, .37), (.10, .36), (0, .345)], sym=True)),
                patch('#f0dcae', shape='front', c=(0, 0, 0), depth=-.03, prim=torso,
                      poly=smooth_poly([(0, .070), (.10, .095), (.156, .17), (.12, .145), (.06, .125), (0, .120)], sym=True)),
                patch(YEL, shape='front', c=(0, 0, 0), depth=-.03, prim=torso, poly=[(-.3, .352), (.3, .352), (.3, .5), (-.3, .5)]),
                patch(BLACK, shape='front', c=(0, 0, 0), depth=.02, prim=torso,
                      poly=smooth_poly([(0, .318), (.10, .326), (.200, .352), (.260, .378), (.260, .420), (.200, .394), (.10, .366), (0, .358)], sym=True)),
                patch(ORANGE, c=(0, -.09, .452), r=(.26, .20, .042), prim=(c.prim_id('belly'), c.prim_id('nape')), soft=.006),
                bolt(mark, (.250, .225, .400), size=.080, dir=(1, .22, .35), both=True, depth=.16, edge_col='#e9b23c', edge_w=.003),
                bolt(mark, (.268, .395, .325), size=.072, dir=(1, .55, .10), both=True, depth=.16, edge_col='#e9b23c', edge_w=.003),
                prim_color(tuple(head), YEL),
                gradient(ORANGE, axis=(0, 1, -.25), lo=-.10, hi=.06, prim=tuple(head), alpha=.7),
                patch(CREAM, shape='front', c=(0, 0, 0), depth=-.05, prim=head, poly=smooth_poly(mask, sym=True),
                      edge_col=ORANGE, edge_w=.008),
                patch('#f3dfb4', shape='front', c=(0, 0, 0), depth=-.05, prim=head,
                      poly=smooth_poly([(0, .385), (.13, .400), (.208, .490), (.219, .560), (.175, .500), (.09, .468), (0, .460)], sym=True)),
                prim_color(tuple(legs_), YEL), prim_color(tuple(feet), '#f6bb44'),
                gradient(ORANGE, axis=(0, 0, -1), lo=-.022, hi=-.008, prim=tuple(feet)),
                band_layer(BLACK, (0, 0, 1), [(.090, .122)], prim=legs_, soft=.004),
                bolt('#ffe98f', (0, -.19, .806), size=.088, dir=(0, -1, .5)),
                shade=.1)
    body = m.add(c.build('body', skin, tris=1850, face=False))
    firm_head(body, .425, .475, back=.10)

    face(m, body, style='bead', at=(0, -.24, .662), size=(.112, .124), gap=.112,
         iris='#2f8f8a', pupil='#10313a', rim=INK, mouth=None, cheek=None, skin_col=CREAM)
    eyes_paint(m, painter=bug_eye)
    m.add(face_draw(body, (0, -.26, .553), [
        ('fill', [(-.090, .016), (-.045, .008), (0, .004), (.045, .008), (.090, .016), (.064, -.036), (.030, -.060),
                  (0, -.065), (-.030, -.060), (-.064, -.036)], '#83342c'),
        ('fill', [(-.070, .006), (0, -.005), (.070, .006), (.056, -.016), (0, -.024), (-.056, -.016)], '#ffffff'),
        ('oval', (0, -.046, .038, .015), '#f4837a'),
        ('line', [(-.090, .016), (-.045, .008), (0, .004), (.045, .008), (.090, .016)], .0062, INK),
        ('line', [(-.090, .016), (-.064, -.036), (-.030, -.060), (0, -.065), (.030, -.060), (.064, -.036), (.090, .016)], .0062, INK),
        ('line', [(-.106, .006), (-.098, .020), (-.084, .024)], .0055, INK), ('line', [(.084, .024), (.098, .020), (.106, .006)], .0055, INK)], n=12, offset=.0020))

    # 尾刺：单独一根光滑的小锥子，根部张开贴着屁股（和大黏土揉在一起会缺棱掉角）
    V, F, UV = _tube_mesh([(0, .505, .270), (0, .560, .262), (0, .602, .255), (0, .678, .242)], [.080, .058, .040, .010],
                          samples=5, segs=8, cap0=False, round_cap=.8)
    m.add(_wrap_part('sting', V, F, UV, Skin('#f6bb44', gradient(ORANGE, axis=(0, 1, 0), lo=.60, hi=.70)), bone='tail1'))
    # 触角：两根歪得不一样（原画：一根往旁边倒，一根先竖着再歪回来）
    antenna(m, 'R', [(-.104, -.045, .815), (-.142, -.055, .872), (-.190, -.066, .910)])
    antenna(m, 'L', [(.084, -.045, .830), (.094, -.052, .885), (.070, -.062, .932)])
    # 两只短手：从脸底下的肩膀垂下来，贴着身子
    for k, path in [('L', [(.178, -.045, .392), (.236, -.115, .345), (.214, -.195, .290), (.172, -.225, .270)]),
                    ('R', [(-.180, -.035, .392), (-.244, -.060, .345), (-.262, -.095, .285), (-.246, -.120, .250)])]:
        m.add(limb(body, path, r=[.042, .043, .041, .037], bone='arm.' + k, name='arm.' + k, voxel=.007, tris=180,
                   skin=Skin(YEL, band_layer(BLACK, (0, 0, 1), [(.288, .318), (.346, .374)], soft=.004))))
    m.slim = {'idle': 6, 'walk': 2, 'run': 2, 'fly': 2, 'glide': 2, 'tuck': 8, 'faint': 2, 'attack': 2, 'cast': 2, 'hit': 2,
              'happy': 2}
    wings(m)
    tex_dense(m, {'ant*': .7, 'arm*': 1.0})
    clip_tweak(m, tidy)
    return extra_clips(m, clips)
