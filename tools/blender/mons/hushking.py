# 寂静之王：黑灰的幽灵身子拖一条卷尾，紫色蝶形面具，头上长着一圈厚厚的尖角冠，冠顶浮着光环，一对紫膜大蝠翼
from kit import *
from kit.paint import _sd_poly2d
from kit.parts import _wrap_part
from mons.cloudchick import Blade
from mons.hailwing import Pose, Q, extra_clips, span_dir, firm_head
from mathutils import Quaternion, Vector

DARK, SLATE, SHEEN = '#3f4c54', '#4d5b64', '#72838d'
TAUPE, TAUPE_D, PURPLE, DEEP, INK = '#837068', '#6a5a54', '#bf9af2', '#8f6cc4', '#22252b'
Z = lambda p: .023 + p * .0105                                    # 原画里离地百分之几 → 高度
TAIL = [(0, .02, .27, .17), (.050, .03, .150, .125), (.112, .03, .118, .094), (.186, .028, .138, .064), (.240, .024, .200, .058), (.302, .018, .236, .062),
        (.350, .010, .180, .054), (.390, .0, .118, .046), (.440, -.006, .134, .037), (.470, -.012, .196, .028), (.508, -.018, .232, .019), (.548, -.022, .222, .008)]
# 翅膀剪影：x 往外、y 往上（翅根是 0,0）。胳膊从翅根弯着往上到腕子，腕子往上一路收成弯钩尖，长指头从腕子往下撑开
WRIST, FINGER, EDGE, SPIKE, TIP = (.135, .225), (.158, -.168), (.232, -.157), (.392, -.215), (.290, -.350)
RAYS = [-125, -121, -116, -111, -106, -102, -98, -94, -90.5, -86.6, -83, -79.5, -77, -75.75, -75.4, -75.0,
        -72.5, -69, -65, -61.5, -59.6, -55, -48, -40, -30, -16, 4, 28, 54, 78, 92, 100, 108.5]


def mix1(a, b, t): return a + (b - a) * t


def fan_mesh(w, name, skin, radial=(.22, .50, .78, 1.)):
    """以腕子为中心的扇形网格（正反两面 + 一圈边）。每条射线整根跟同一组权重，张翅时伞骨还是直的，花纹不会拧成锯齿。
    返回 (零件, x, y, 离开胳膊的程度, 离开中指的程度)"""
    C = np.vstack([w.poly, w.poly[:1]]); o = np.array(WRIST)
    P, T = [], []
    for th in RAYS:
        d = np.array([np.cos(np.radians(th)), np.sin(np.radians(th))]); best = 0.
        for p0, p1 in zip(C[:-1], C[1:]):
            e = p1 - p0; det = d[0] * -e[1] + d[1] * e[0]
            if abs(det) < 1e-12:
                continue
            q = p0 - o
            r = (q[0] * -e[1] + q[1] * e[0]) / det; u = (d[0] * q[1] - d[1] * q[0]) / det
            if -1e-9 <= u <= 1 + 1e-9 and r > best:
                best = r
        for f in radial:
            P.append(o + d * max(best, .02) * f); T.append(th)
    P = np.array([o] + P); T = np.array([-90.] + T); nr, nf = len(RAYS), len(radial)
    s = _sd_poly2d(P[:, 0].astype(np.float32), P[:, 1].astype(np.float32), w.poly)
    t = np.clip(-s / w.puff_w, 0, 1)
    h = w.rim * .75 + (w.half - w.rim * .75) * np.sqrt(1 - (1 - t) ** 2)
    h *= mix1(1., .55, smoothstep(.02, .15, P[:, 1] - WRIST[1]))      # 弯钩往尖上越来越薄
    # 胳膊那一条不是直的：往外弯一点，从肩到钩尖连成一把镰刀；外板最下面往里收
    f = np.clip((WRIST[1] - P[:, 1]) / .24, 0, 1); k = smoothstep(-100, -122, T) * 4 * f * (1 - f)
    P = P + np.stack([.026 * k - .055 * smoothstep(-.16, -.36, P[:, 1]) * smoothstep(-79, -75.6, T), -.018 * k], 1)
    V = np.array([w.at(px, py, z) for sg in (1, -1) for (px, py), z in zip(P, h * sg)]); n = len(P)
    F = []
    I = lambda i, k: 0 if k < 0 else 1 + i * nf + k
    for i in range(nr - 1):
        for k in range(nf):
            q = [I(i, k - 1), I(i, k), I(i + 1, k), I(i + 1, k - 1)]
            q = q[:3] if k == 0 else q
            F += [q, [v + n for v in q[::-1]]]
        F.append([I(i, nf - 1), I(i, nf - 1) + n, I(i + 1, nf - 1) + n, I(i + 1, nf - 1)])
    for i, rev in ((0, False), (nr - 1, True)):                    # 两头的边
        for k in range(nf):
            q = [I(i, k - 1), I(i, k - 1) + n, I(i, k) + n, I(i, k)]
            F.append(q[::-1] if rev else q)
    v = V; vol = sum(np.dot(v[f[0]], np.cross(v[f[a]], v[f[a + 1]])) for f in F for a in range(1, len(f) - 1))
    if vol < 0:
        F = [f[::-1] for f in F]
    part = Part(name, V, F, skin=skin, bone='wing.L')
    x, y, T = np.tile(P[:, 0], 2), np.tile(P[:, 1], 2), np.tile(T, 2)
    up = smoothstep(78, -25, T)                                    # 腕子以上的弯钩跟胳膊走
    return part, x, y, smoothstep(-102, -87, T) * up, smoothstep(-84, -75.8, T)


def wings(m):
    outline = [(-.016, .010), (.050, .092), (.098, .160), (.117, .226), (.106, .290), (.086, .342), (.054, .374), (.060, .386), (.094, .382), (.140, .358), (.200, .306),
               (.268, .222), (.332, .108), (.376, .0), (.396, -.110), (*SPIKE, 1), (.364, -.166), (.350, -.236), (.326, -.300), (*TIP, 1), (.254, -.262),
               (*EDGE, 1), (.208, -.128), (*FINGER, 1), (.122, -.122), (.076, -.098), (.022, -.050), (-.012, -.030)]
    w = Puff(outline, at=(.150, .128, .600), dir=(0, 0, 1), face=(.20, -.98, 0), thick=.040, rim=.011, cup=.50, puff_w=.05)
    m.bone('wing.L', 'body', w.at(0, 0), w.at(*WRIST), both=True)
    for k, tip in (('mid', FINGER), ('tip', SPIKE)):
        m.bone('wing.%sL' % k, 'wing.L', w.at(*WRIST), w.at(*tip))
        m.bone('wing.%sR' % k, 'wing.R', mirror(w.at(*WRIST)), mirror(w.at(*tip)))
    layers = [w.along(DEEP, .10, -.24),
              # 紫膜上不画别的色块：张翅时这两片会撑宽好几倍，斜着的色边会被扯成锯齿。外面半扇是一整块深色的翅板，从腕子往上一直连到弯钩尖
              w.fill(SLATE, [(.150, .195, 1), (.185, .09), (.212, -.03), (.226, -.150, 1), (.220, -.25), (.226, -.37, 1), (.45, -.37, 1), (.45, .45, 1), (.03, .45, 1), (.10, .23, 1)]),
              w.fill(DARK, [(.128, .235, 1), (.185, .10), (.214, -.03), (.228, -.150, 1), (.214, -.24), (.230, -.37, 1), (.275, -.31), (.262, -.16), (.244, -.02), (.212, .11), (.165, .22)]),
              w.line(DARK, [(.352, -.180), (.350, -.09), (.330, .02)], .010),
              w.line(SHEEN, [(.100, .360), (.160, .325), (.245, .225), (.320, .090), (.360, -.02)], .009),
              w.line(SHEEN, [(.374, -.05), (.382, -.11), (.378, -.165)], .006),
              # 胳膊：从翅根弯上来，过了腕子接着往上收成弯钩
              w.fill(DARK, [(-.04, -.06, 1), (-.04, .03, 1), (.04, .11), (.085, .18), (.095, .25), (.08, .33), (.05, .40, 1), (.075, .385), (.110, .335), (.136, .27), (.138, .222, 1), (.108, .125), (.062, .03), (.028, -.06, 1)]),
              w.line(SHEEN, [(.030, .045), (.080, .120), (.108, .200)], .006),
              # 指骨画成从腕子射出去的细长三角，边和伞骨同向，张翅时不会裂成锯齿
              w.fill(DARK, [(WRIST[0] + r * np.cos(np.radians(-86.6 + a)), WRIST[1] + r * np.sin(np.radians(-86.6 + a)), 1)
                            for r, a in ((.004, 0), (.20, -2.0), (.45, -1.5), (.45, 1.5), (.20, 2.0))]),
              w.edge(DARK, .009)]
    part, x, y, a, b = fan_mesh(w, 'wing.L', Skin(PURPLE, *layers))
    flat_decal(part, w, res=230)
    root = smoothstep(.040, .0, x + .30 * y) * smoothstep(.10, .04, y)      # 翅根那一小截跟身子走，张翅时不会从背上戳出来
    part.w = {'body': root, 'wing.L': (1 - a) * (1 - root), 'wing.midL': a * (1 - b) * (1 - root), 'wing.tipL': a * b * (1 - root)}

    def both(p):
        q = p.mirrored(name=p.name[:-2] + '.R')
        sw = {'wing.L': 'wing.R', 'wing.midL': 'wing.midR', 'wing.tipL': 'wing.tipR', 'body': 'body'}
        q.bone = sw[p.bone]
        if p.w:
            q.w = {sw[k]: np.asarray(v).copy() for k, v in p.w.items()}
        m.parts += [p, q]
    both(part)
    O = lambda x, y: Vector(w.at(x, y))
    wr, sp = O(*WRIST), O(*SPIKE)
    d = np.subtract(SPIKE, WRIST); n = np.array([d[1], -d[0]]) / np.hypot(*d) * .3        # 外节的后缘：朝胳膊那一边
    return (tuple(wr - O(0, 0)), tuple(O(.3, 0) - O(0, 0)), tuple(sp - wr), tuple(O(WRIST[0] + n[0], WRIST[1] + n[1]) - wr))


def clips(spec):
    def make(info):
        pivot = (0, 0, .47)

        def open_wing(P, f, q, inner, outer):
            """P.wing 摆好胳膊和外板以后，中间那根指头正好摆在两者的半路上（伞骨）"""
            P.wing(f, spec, q, inner, outer)
            for k in 'LR':
                r = Quaternion(P.a._data['wing.tip' + k][f]['q'])
                # 三根骨头的绑定朝向不一样：换成世界轴再分一半，换回去
                R = lambda b: info.bone_map[b].matrix_local.to_quaternion()
                world = R('wing.tip' + k) @ r @ R('wing.tip' + k).inverted()
                half = Quaternion((1, 0, 0, 0)).slerp(world, .5)
                P.a._slot('wing.mid' + k, f)['q'] = tuple(R('wing.mid' + k).inverted() @ half @ R('wing.mid' + k))
        P = Pose(info, 'fly', 34)
        for f in range(1, 36):
            t = (f - 1) / 34 * 2 * np.pi
            q = P.root(f, 18, .14 + .04 * np.cos(t), pivot)
            open_wing(P, f, q, (span_dir(14 + 30 * np.sin(t), 8), (0, 1, -.25)), (span_dir(0 + 42 * np.sin(t - .9), 24), (0, 1, -.15)))
            P.turn(f, 'head', Q((1, 0, 0), -15 - 2 * np.sin(t)))
            for i in range(4):
                P.turn(f, 'tail%d' % (i + 1), Q((1, 0, 0), (2 if i == 0 else -2) + 4 * np.sin(t - .8 - i * .8)),
                       Q((0, 0, 1), 9 * np.sin(t - i * .9)))
            for s, k in ((1, 'L'), (-1, 'R')):
                P.turn(f, 'arm.' + k, Q((1, 0, 0), 18 + 5 * np.sin(t - 1)))
        P.done()
        P = Pose(info, 'glide', 72)
        for f in range(1, 74):
            t = (f - 1) / 72 * 2 * np.pi
            q = P.root(f, 26, .16 + .026 * np.sin(t), pivot)
            open_wing(P, f, q, (span_dir(18 + 2 * np.sin(t), 6), (0, 1, -.3)), (span_dir(4 + 4 * np.sin(t - 1), 24), (0, 1, -.2)))
            P.turn(f, 'head', Q((1, 0, 0), -22))
            for i in range(4):
                P.turn(f, 'tail%d' % (i + 1), Q((1, 0, 0), 4 if i == 0 else 0), Q((0, 0, 1), 7 * np.sin(t - i * .9)))
        P.done()
        # 收翅：整只翅膀往背后合过去，外板再折紧一点
        P = Pose(info, 'tuck', 60)
        for f in range(1, 62):
            t = (f - 1) / 60 * 2 * np.pi
            P.root(f, 0, .012 * np.sin(t), pivot)
            for s, k in ((1, 'L'), (-1, 'R')):
                P.turn(f, 'wing.' + k, Q((0, 0, 1), s * (60 + 2 * np.sin(t))))
            P.turn(f, 'head', Q((0, 0, 1), 3 * np.sin(t)))
        P.done()
    return make


def calm_wings(cw):
    """地面动作里翼梢不另外乱甩；出招、高兴、挨打时翅膀只往外往后张，不往前合：不穿头、两只不互相穿"""
    n = cw.span
    KEY = {'attack': ([1, .30 * n, .45 * n, .62 * n, n + 1], [0, .55, 1, .45, 0], 8, 30), 'hit': ([1, .3 * n, n + 1], [0, 1, 0], 6, 14),
           'cast': ([1, 10, 13, 16, 21, n + 1], [0, .15, .8, 1, .8, 0], 12, 30), 'faint': ([1, .5 * n, n + 1], [0, 1, 1], 4, 12)}
    for k, s in (('L', 1), ('R', -1)):
        if cw.name in ('fly', 'glide'): continue
        cw._data.pop('wing.mid' + k, None); cw._data.pop('wing.tip' + k, None)
        for f in range(1, n + 2):
            a = np.sin(2 * np.pi * (f - 1) / n)
            if cw.name in ('idle', 'walk', 'run'):
                cw.set(f, 'wing.' + k, rot=[((0, 0, 1), s * np.radians((5 if cw.name == 'idle' else 9) * a + (3 if cw.name == 'idle' else 8)))])
            elif cw.name == 'happy':
                cw._data.pop('prop.halo', None)                            # 光环老实跟着头，不甩到翅膀尖上
                e = np.sin(np.pi * (f - 1) / n) * (1 - np.cos(6 * np.pi * (f - 1) / n)) / 2
                cw.set(f, 'wing.' + k, rot=[((0, 1, 0), s * np.radians(26 * e)), ((0, 0, 1), s * np.radians(30 * e))])
            elif cw.name in KEY:
                t, v, out, back = KEY[cw.name]; e = float(np.interp(f, t, v))
                cw.set(f, 'wing.' + k, rot=[((0, 1, 0), s * np.radians(out * e)), ((0, 0, 1), s * np.radians(back * e))])


def king_eye(side=1, size=128, aa=4):
    """面具孔里的眼睛：细长的一只，上眼皮从鼻梁往外斜着挑；灰眼珠、一条竖着的窄瞳孔"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa)
    s = 1. if side >= 0 else -1.
    P = lambda q: [(s * x, y * 1.16) for x, y in q]
    top = [(-.90, -.16), (-.50, .16), (-.05, .40), (.42, .50), (.84, .46)]
    eye = cv.sd_curved_poly(P(top + [(.88, .08), (.66, -.34), (.20, -.58), (-.34, -.52), (-.72, -.34)]))
    cv.fill(eye, '#ece6d6')
    cv.push_clip(eye)
    ix, iy = s * .04, -.02
    cv.fill(cv.sd_ellipse(ix, iy, .66, .72), '#4c4a54')
    cv.fill(cv.sd_ellipse(ix, iy, .58, .64), '#7d7a86')
    cv.fill(cv.sd_ellipse(ix, iy - .36, .38, .24), '#a9a6b2', alpha=.9, soft=.06)
    cv.fill(cv.sd_ellipse(ix, iy + .02, .16, .46), '#1a181d')
    cv.fill(cv.sd_ellipse(ix + .02, iy + .30, .17, .17), '#ffffff')
    cv.fill(cv.sd_ellipse(ix + .24, iy - .28, .06, .06), '#ffffff', alpha=.85)
    cv.pop_clip()
    cv.stroke(eye, INK, width=.085)
    cv.stroke_curve(P([(-.96, -.20), (-.50, .19), (-.05, .43), (.42, .53), (.90, .50)]), INK, w0=.17, w1=.17, taper=.3, samples=24)
    return cv.render()


def ring(name, r, tube, y, z, tilt, col, glow, bone, n=28, segs=8):
    """首尾真的接上的圆环（一圈管子，没有接缝）"""
    u = np.arange(n) / n * 2 * np.pi; a = np.arange(segs) / segs * 2 * np.pi
    V = []
    for t in u:
        e = np.array([np.cos(t), np.sin(t) * .92, 0.]); o = np.array([r * np.cos(t), y + r * .92 * np.sin(t), z + tilt * np.sin(t)])
        V += [o + e * tube * np.cos(q) + np.array([0, 0, tube * np.sin(q)]) for q in a]
    F = [[i * segs + j, ((i + 1) % n) * segs + j, ((i + 1) % n) * segs + (j + 1) % segs, i * segs + (j + 1) % segs]
         for i in range(n) for j in range(segs)]
    UV = np.array([[(i + .5) / n, (j + .5) / segs] for i in range(n) for j in range(segs)])
    p = strip_decal(_wrap_part(name, np.array(V), F, UV, Skin(col, glow=glow), bone=bone))
    p.loose = True
    return p


def build():
    m = Mon('hushking', gait='float', hover=.045, habit='look', energy=.72, arms_wide=True, tail_wag=.6, wing_speed=.5,
            attack_style='lunge', idle_sec=3.0, heaviness=1.1, tex_size=512)
    m.bone('body', None, (0, .01, .22), (0, 0, .54))
    m.bone('head', 'body', (0, 0, .54), (0, -.03, .92))
    m.bone('arm.L', 'body', (.150, -.055, .49), (.135, -.20, .40))
    m.bone('arm.R', 'body', (-.150, -.055, .49), (-.245, -.12, .40))
    t = Path(TAIL)
    bones = t.chain(m, 'tail', .10, 1., 4, parent='body')
    c = Clay(k=.055)
    c.ell((0, .0, .350), (.213, .188, .198), bone='body', name='belly')
    c.ell((0, -.005, .485), (.188, .172, .150), bone='body', name='chest')
    c.ell((0, -.028, .688), (.186, .172, .150), bone='head', name='head')
    c.ell((0, -.060, .632), (.184, .154, .092), bone='head', name='cheek')
    c.ell((0, .01, .235), (.16, .15, .12), bone='body', name='root')
    c.ell((.140, .096, .605), (.056, .054, .066), bone='body', both=True, k=.04, name='shoulder')      # 翅根埋在这个肩包里
    torso = [c.prim_id(n) for n in ('belly', 'chest', 'head', 'cheek', 'root')]
    # 蝶形面具是镂空的花边：一根根细紫条，鼻梁上一个 V，绕着眼睛一圈，外上角往上挑，外下角、眉心各甩一个小卷；条子之间露出皮肤
    def F(x, p):
        z = Z(p); k = 1 - (x / .190) ** 2 - ((z - .688) / .160) ** 2
        return (x, -.030 - .176 * max(k, .02) ** .5, z)
    B = lambda pts: [F(x, p) for x, p in pts]
    band = [(B([(.0, 61.6), (.030, 64.6), (.062, 68.2), (.104, 70.9), (.150, 72.8)]), .0088), (B([(.0, 63.2), (.022, 63.8), (.044, 62.4), (.080, 60.2), (.112, 59.7), (.142, 61.4)]), .0084),
            (B([(.140, 60.8), (.158, 64.4), (.164, 68.6), (.166, 74.8)]), .0088), (B([(.120, 60.0), (.144, 59.2), (.144, 56.8), (.118, 55.2)]), .0070),
            (B([(.148, 62.4), (.158, 59.8), (.156, 58.2)]), .0055), (B([(.010, 65.0), (.036, 67.8), (.054, 70.8), (.040, 73.6)]), .0072)]
    skin = Skin(DARK,
                patch(TAUPE, shape='front', c=(0, 0, 0), depth=-.02, prim=torso,
                      poly=smooth_poly([(0, .175, 1), (.062, .225), (.128, .305), (.145, .40), (.118, .49),
                                        (.138, .548), (.176, .592), (.186, .640), (.172, .664), (.120, .672), (0, .672)], sym=True)),
                patch('#6a5a55', shape='front', c=(0, 0, 0), depth=-.02, prim=torso,
                      poly=smooth_poly([(0, .548), (.09, .566), (.145, .590), (.128, .562), (.08, .528), (0, .512)], sym=True)),
                *[patch(TAUPE_D, shape='front', c=(0, 0, 0), depth=-.03, prim=torso, poly=smooth_poly([(x * sd, Z(q)) for x, q in
                        [(.018, 63.6), (.060, 67.8), (.104, 70.6), (.156, 72.2), (.160, 66), (.142, 61.6), (.110, 60.0), (.050, 61.8)]], sym=False)) for sd in (1, -1)],
                *[strokes('#33203f', [q], w=wd + .0040, depth=.10, prim=torso, taper=wd < .008) for q, wd in band],
                *[strokes(PURPLE, [q], w=wd, depth=.10, prim=torso, taper=wd < .008) for q, wd in band],
                patch(PURPLE, shape='front', c=(0, 0, 0), depth=-.03, prim=torso, poly=smooth_poly([(0, Z(59.8), 1), (.014, Z(62.0)), (.026, Z(64.0)), (.012, Z(64.2)), (0, Z(65.0), 1)], sym=True)),
                # 肚子侧面和背上的几道反光
                strokes(SLATE, [[(.20, -.02, .37), (.18, -.10, .25), (.10, -.14, .19)]], w=.008, depth=.09),
                strokes(SLATE, [[(.055, .19, .62), (.105, .17, .52), (.150, .16, .40), (.150, .16, .29)]], w=.017, depth=.10, dir=(0, 1, 0)),
                strokes(SHEEN, [[(.075, .17, .60), (.122, .15, .50), (.160, .14, .41)]], w=.007, depth=.10, dir=(0, 1, 0)),
                shade=.12)
    body = m.add(c.build('body', skin, tris=1310, face=False))
    firm_head(body, .47, .55, back=.07)

    face(m, body, style='bead', at=(0, -.21, Z(65.4)), size=(.112, .097), gap=.083, tilt=0,
         iris='#8b8790', pupil='#1d1b20', rim=INK, mouth=None, cheek=None, skin_col=PURPLE)
    eyes_paint(m, painter=king_eye)
    for p in m.parts:                                         # 脸已经是一整块硬的，眼睛可以贴得更紧，侧面看不到贴片翘起来的背面
        if p.name.startswith('eye'):
            p.v = np.asarray(p.v) + (0, .0013, 0)
    m.add(face_draw(body, (0, -.23, Z(55.6)), [
        ('oval', (-.006, 0, .0205, .0275), INK), ('oval', (-.006, -.0005, .0155, .0220), '#6b2f38'), ('oval', (-.006, -.0085, .0135, .0135), '#d98a8c')], n=8, offset=.0028))

    # 冠：一圈光滑的厚帽箍，上面长一圈又厚又圆的大瓣，微微往外撇；正中一瓣最大，一直压到眉心
    h = Clay(k=.030)
    h.ell((0, -.014, Z(75.6)), (.178, .166, .060), bone='head', name='band')
    h.ell((0, .010, Z(78.6)), (.150, .140, .052), bone='head', name='top')
    band_p = h.build('crown', Skin(DARK, gradient(SLATE, axis=(0, 0, 1), lo=Z(75), hi=Z(80))), tris=230, face=False, voxel=.009, sym=True)
    band_p.bone, band_p.w = 'head', None
    m.add(band_p)
    X = lambda q: [(x * .0105, y * .0105, *k) for x, y, *k in q]
    PETAL = [(-4.4, -1.5), (-6.0, 2), (-5.8, 6), (-4.0, 10), (-1.2, 13.2), (.4, 13.6), (2.6, 11), (4.8, 6.6), (5.6, 2), (4.4, -1.5)]

    def petal(name, at, d, fc, sc=1., bend=0., paint=None, out=PETAL, thick=.056):
        f = Blade([(x * sc, y * sc, *k) for x, y, *k in X(out)], at=at, dir=d, face=fc, thick=thick, rim=.011, bend=bend, cup=-.9, thin=(1.15, .55), grid=.045, puff_w=.040)
        lay = [f.half_tint(SLATE, [(0, 0), (0, f.len)], alpha=.7)]
        if paint: lay += [f.fill('#33203f', X([(x * 1.0, y, *k) for x, y, *k in paint[0]])), f.fill(PURPLE, X(paint[1]))]
        m.add(f.part('petal_' + name, Skin(DARK, *lay, *(paint[2](f) if paint and len(paint) > 2 else [])), bone='head'))
    big = [(0, -5.0, 1), (-3.6, -2.4), (-6.2, 2.4), (-6.6, 7), (-5.0, 12), (-2.6, 17), (0, 19.6, 1), (2.6, 17), (5.0, 12), (6.6, 7), (6.2, 2.4), (3.6, -2.4)]
    gem = [(0, -4.0, 1), (-2.5, 1.2), (-2.2, 5.0), (-1.2, 9.6), (0, 14.4, 1), (1.2, 9.6), (2.2, 5.0), (2.5, 1.2)]
    grow = lambda q, e: [(x + e * np.sign(x), y + (e * 1.4 if y > 14 else -e * 1.2 if y < -3 else 0), *k) for x, y, *k in q]
    facet = lambda f: [f.fill(DEEP, X([(0, -4.0, 1), (2.5, 1.2), (2.4, 3.2, 1), (0, 5.4, 1)]), alpha=.75), f.line('#5d3f92', X([(-2.3, 3.0), (0, 5.4), (2.3, 3.0)]), .0032), f.line('#5d3f92', X([(0, 5.4), (0, 13.0)]), .0028)]
    petal('mid', (0, -.205, Z(75.2)), (0, .34, 1), (0, -1, .34), bend=-16, paint=(grow(gem, .55), gem, facet), out=big, thick=.066)
    fang = lambda s: [(-1.6 * s, -.5, 1), (.2 * s, 2.2), (.8 * s, 6.0), (.2 * s, 10.2, 1), (2.2 * s, 6.4), (2.4 * s, 2.6), (1.6 * s, 0, 1)]
    for s, k in ((1, 'L'), (-1, 'R')):
        petal('in' + k, (.106 * s, -.128, Z(74.2)), (.18 * s, .12, 1), (.55 * s, -.82, .10), 1.16, -12, (grow(fang(-s), .5), fang(-s)))
        petal('out' + k, (.158 * s, .000, Z(74.0)), (.40 * s, .06, 1), (1. * s, -.10, -.40), 1.0, -40)
        petal('rear' + k, (.092 * s, .116, Z(74.4)), (.18 * s, .24, 1), (.55 * s, .84, -.24), 1.06, -20)

    # 光环：外紫内白，浮在冠顶
    m.bone('prop.halo', 'head', (0, .085, Z(95.6)), (0, .085, Z(104)))
    m.add(ring('halo', .168, .0115, .085, Z(95.6), .040, PURPLE, .7, 'prop.halo', n=30, segs=6))
    m.add(ring('halo2', .153, .0065, .085, Z(95.6), .037, '#ffffff', 1., 'prop.halo', n=30, segs=4))

    # 两只小鳍手：光光的一片，没有指头；一只搭在肚子前，一只垂在身侧
    for k, pts in (('L', [(.140, -.040, .510), (.182, -.130, .462), (.146, -.206, .408), (.074, -.232, .362)]), ('R', [(-.140, -.040, .510), (-.214, -.082, .462), (-.254, -.112, .408), (-.262, -.138, .356)])):
        m.add(limb(body, pts, r=[.052, .054, .046, .026], ry=[.050, .046, .036, .020], bone='arm.' + k, name='arm.' + k, skin=Skin(DARK, gradient(SLATE, lo=.40, hi=.50)), tris=170, voxel=.007))

    m.add(limb(body, [p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=bones, name='tail',
               skin=Skin(DARK, strokes(SHEEN, [[(.040, -.09, .19), (.075, -.07, .125), (.130, -.06, .100), (.175, -.04, .125)],
                                               [(.225, -.03, .215), (.265, -.04, .255), (.310, -.04, .262), (.350, -.04, .215)], [(.385, -.04, .098), (.425, -.04, .104), (.450, -.04, .140)]],
                                       w=.008, depth=.09, both=False),
                         strokes(SLATE, [[(.06, .13, .16), (.14, .11, .13), (.23, .09, .19), (.30, .08, .24), (.35, .06, .19)]], w=.013, depth=.09, both=False, dir=(0, 1, 0))),
               tris=460, reach=.05, until=.25, voxel=.008))
    def spread(cw):
        """举手的动作里胳膊再往外撇开一点，不陷进身子两侧"""
        for f in range(1, cw.span + 2):
            e = np.sin(np.pi * (f - 1) / cw.span)
            for k, s in (('L', 1), ('R', -1)):
                if cw.name == 'cast': add_turn(cw, 'arm.' + k, f, (0, 1, 0), s * 26 * e); add_turn(cw, 'arm.' + k, f, (1, 0, 0), 16 * e)
                if cw.name == 'attack': add_turn(cw, 'arm.' + k, f, (1, 0, 0), -34 * max(0., 1 - abs((f - 1) / cw.span - .27) / .20))
    def upright(cw):
        """高兴时头少歪一点：光环不碰到翅膀尖"""
        if cw.name != 'happy': return
        for rec in cw._data.get('head', {}).values():
            q = Quaternion().slerp(Quaternion(rec['q']), .45); rec['q'] = (float(q.w), float(q.x), float(q.y), float(q.z))
    clip_tweak(m, spread)
    clip_tweak(m, upright)
    m.slim = {'idle': 6, 'walk': 2, 'run': 2, 'fly': 2, 'glide': 6, 'tuck': 10, 'faint': 2, 'attack': 2, 'cast': 2, 'hit': 2,
              'happy': 2}
    spec = wings(m)
    tex_dense(m, {'wing*': 1., 'halo*': .4, 'arm*': .6, 'tail': .7, 'crown': .6, 'petal*': .8})
    clip_tweak(m, calm_wings)
    return extra_clips(m, clips(spec))
