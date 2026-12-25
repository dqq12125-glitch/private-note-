# 荆棘骑士：宽肩长臂，额叶有缺刻，棕刺从后脑排到颈根
from kit import *
from mons.seedlet import frame, front

GREEN, DEEP, INK, PALE = '#608c40', '#375e31', '#213e2d', '#d7d7c9'
BARK, SHADE = '#70463d', '#a9a7a2'
LEAF, LEAFHI, VEIN = '#58a04f', '#74b85c', '#2c6238'
H, YAW = 1.10, np.radians(25)
RT, DP = np.array([np.cos(YAW), -np.sin(YAW), 0]), np.array([np.sin(YAW), np.cos(YAW), 0])     # 原画的横向、往画里的方向
CAM = tuple(-DP)


def _q(s, z, d):
    """原画里的点（横 s、高 z，按身高算）→ 身上的点；d 是往后多深"""
    p = RT * (s - .47) * H + DP * d
    return (float(p[0]), float(p[1]), z * H)


# 尾巴照原画的样子在画面里弯：贴着脚跟低低扫出去，再翘起来
TAIL = [(0, .12, .195), _q(.265, .138, .20), _q(.128, .140, .27), _q(.050, .258, .28), _q(.082, .383, .28)]
MASK = [(0, .125), (.085, .148), (.122, .235), (.110, .384), (.092, .50), (.100, .545), (.140, .595), (.158, .665),
        (.128, .716), (.055, .724), (0, .718)]


def leaf(m, name, bone, base, pts, at, ribs, tris, k=1., face=CAM, thick=.032, both=False, flip=1, cup=.05, dense=1.):
    """照原画描的叶子：pts / ribs 是原画里量的 (横, 高)，base 是叶柄根；flip=-1 左右翻（背后那对朝外长的）"""
    q = lambda P: [((p[0] - base[0]) * H * k * flip, (p[1] - base[1]) * H, *p[2:]) for p in P]
    f = Puff(q(pts), at=at, dir=(0, 0, 1), face=face, thick=thick, rim=.007, cup=cup)
    sk = Skin(LEAF, f.along(LEAFHI, .25, .95), *[f.line(VEIN, q(r), .0085 if i == 0 else .0052) for i, r in enumerate(ribs)],
              f.edge('#8ccb6c', .006, alpha=.7))
    m.add(f.part(name, sk, bone=bone, tris=tris), both=both)


def thorns(m, name, group, bone, pair=True):
    # 宽根嵌进皮下，刺尖向外弯，沿长度分出浅棕和深褐
    for i, (p, q, r) in enumerate(group):
        axis = np.subtract(q, p)
        h = np.linalg.norm(axis)
        spike = lathe_part(f'{i}_{name}', Skin(BARK, root('#482c27', end=.22, soft=.055),
                           tip('#a37458', start=.78, soft=.18)), [(0, 0), (.055*h, .82*r),
                           (.31*h, r), (.68*h, r*.59), (h, 0)], segs=6, bone=bone)
        spike.v[:, 0] += .13*r*np.sin(spike.v[:, 2]*np.pi/h)
        spike.v = spike.v @ frame_of(axis).T + np.array(p)
        m.add(strip_decal(spike, bins=12), both=pair)


def own_normals(part, body):
    """手臂根埋在身子里的那一截改回自己的法线（limb 会借用身子的，抬手露出来时就亮一块暗一块）"""
    V, F = np.asarray(part.v, float), part.f
    T = np.array([[f[0], f[i], f[i + 1]] for f in F for i in range(1, len(f) - 1)])
    fn, g = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), np.zeros_like(V)
    for i in range(3):
        np.add.at(g, T[:, i], fn)
    k = smoothstep(-.012, .004, getattr(body, '_clay', body).eval(part.v))[:, None]
    part.n = unit(unit(g) * (1 - k) + part.n * k).astype(np.asarray(part.n).dtype)
    return part


def tuck(parts, d):
    """脸上贴片最外一圈往皮里按一点：从侧后方看不到贴片翘出来的边"""
    for p in parts:
        cnt = {}
        for q in p.f:
            for a, b in zip(q, list(q[1:]) + [q[0]]):
                e = (min(int(a), int(b)), max(int(a), int(b)))
                cnt[e] = cnt.get(e, 0) + 1
        rim = sorted({i for e, c in cnt.items() if c == 1 for i in e})
        V = np.array(p.v, float)
        V[rim] -= np.asarray(p.n, float)[rim] * d
        p.v = V.astype(np.asarray(p.v).dtype)


def build():
    m = Mon('thornknight', gait='biped', heaviness=1.2, tail_wag=.58, ear_soft=.71, plant=True,
            habit='look', attack_style='swipe', arms_wide=True)
    arm = [(.128, -.022, .530), (.214, -.055, .432), (.246, -.095, .334), (.249, -.140, .264)]
    frame(m, (.145, 0, .235), arm[0], arm[-1], TAIL, .568, .826)
    c = Clay(k=.042)
    # 腰身收窄，肚子不鼓成桶
    c.bean([(.112, 0, 0), (.150, .105, .115), (.245, .168, .180), (.33, .163, .170), (.45, .152, .152),
            (.56, .146, .142, -.004), (.667, .146, .136, -.025), (.75, 0, 0, -.045)],
           bones=['body', 'head'], name='torso')
    # 一整个低低圆圆的脑壳，不是两个鼓包
    c.ell((0, -.040, .700), (.156, .160, .132), bone='head', name='head')
    c.ell((0, -.150, .660), (.150, .160, .100), bone='head', name='snout', k=.044)
    c.ell((.078, -.128, .782), (.054, .046, .024), rot=(0, 10, 0), bone='head',
          name='brow.L', both=True, k=.030)
    c.tube([(.134, .006, .235), (.162, -.010, .180), (.168, -.018, .054)],
           r=[.080, .094, .062], bone='leg.L', both=True, k=.024, name='leg.L')
    c.ell((.178, -.048, .035), (.073, .094, .035), rot=(0, 0, 20), bone='leg.L', k=.02, both=True, name='foot.L')
    fp = [c.prim_id(n) for n in ('torso', 'head', 'snout')]
    brow = [q for q in (c.surface((x, -.06, z), (0, -1, 0))[0] for x, z in ((.128, .776), (.105, .774), (.075, .757), (.046, .740))) if q is not None]
    nose = [c.surface((x, -.06, z), (0, -1, 0))[0] for x, z in ((.032, .715), (.026, .710), (.021, .703))]
    brow = [brow, [q * np.array([-1, 1, 1]) for q in brow], nose, [q * np.array([-1, 1, 1]) for q in nose]]
    skin = Skin(GREEN, gradient(DEEP, axis=(0, 0, -1), lo=-.40, hi=-.02, alpha=.62),
                front(PALE, MASK[:5] + [(.098, .56), (.108, .62), (0, .64)], [fp[0]]),
                # 脸上的浅色：正面照轮廓来，两边用一瓣椭圆收住，侧面看腮帮子后沿是一条圆滑的弧
                patch(PALE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), back_cut=.42, depth=.09, prim=fp[1:]),
                patch(PALE, shape='ell', c=(0, -.165, .640), r=(.215, .152, .085), prim=fp),
                front(SHADE, [(0, .10), (.09, .12), (.125, .235), (.112, .262), (.06, .228), (0, .220)], [fp[0]]),
                front(SHADE, [(0, .528), (.05, .535), (.098, .570), (.112, .604), (.055, .572), (0, .562)], fp),
                front(BARK, [(0, .742, 1), (.030, .785), (.046, .835), (.05, .90), (0, .902)]),
                strokes(INK, brow[:2], w=.0085), strokes(INK, brow[2:], w=.0066),
                spots('#6c9a48', [(.196, -.07, .19, .05)], stretch=(1, 1, 1.4)))
    body = m.add(c.build('body', skin, tris=1560, voxel=.009, face=False))
    # 手臂根埋深一点、根上和身子同色，抬手时肩膀上不会露出一块深色
    m.add(own_normals(limb(body, [(.092, -.010, .545)] + arm[1:], r=[.060, .062, .054, .047],
                           skin=Skin(GREEN, gradient(DEEP, by='u', lo=.45, hi=1, alpha=.7)), bone='arm.L', name='armL', tris=200), body), both=True)
    thorns(m, 'armour.L', [
        ((.158, .005, .520), (.222, .020, .590), .024),
        ((.244, -.062, .410), (.338, -.078, .458), .030),
        ((.272, -.098, .325), (.355, -.108, .340), .024),
        ((.226, -.160, .262), (.198, -.198, .212), .018),
        ((.252, -.165, .246), (.252, -.208, .176), .022),
        ((.280, -.142, .250), (.296, -.172, .188), .019)], 'arm.L')
    thorns(m, 'nails.L', [((.206 + i * .038, -.102 + i * .015 + abs(i) * .012, .032), (.226 + i * .060, -.162 + i * .024 + abs(i) * .022, .008),
                          .022) for i in (-1, 0, 1)], 'leg.L')
    thorns(m, 'ridge', [((0, .070, .770), (0, .196, .832), .034),
                        ((0, .098, .706), (0, .244, .742), .038),
                        ((0, .108, .632), (0, .240, .652), .036)], 'head', False)
    tail_r = [.112, .092, .082, .060, .032]
    path = Path([(*p, r) for p, r in zip(TAIL, tail_r)], n=64)
    underside = [(0, (0, 0, -1)), (.52, (-.4, .36, -1)), (1, (-1, .63, 0))]
    tail_sk = Skin(GREEN, tube_belly(PALE, path, underside, width=57),
                   tube_crescents(BARK, path, [.371, .565, .746], underside, span=(-111, 111),
                                  var=.05, bend=.016, w=.063))
    m.add(limb(body, TAIL, r=tail_r, bones=['tail1', 'tail2'], skin=tail_sk, name='tail', tris=354))
    top = np.array((0, -.128, .796))
    m.bone('ear.L', 'head', tuple(top), tuple(top + RT * (.40 - .545) * H + [0, 0, .25 * H]))
    leaf(m, 'crest', 'ear.L', (.528, .735),
         [(.532, .72), (.560, .72), (.560, .765), (.563, .82), (.557, .865), (.527, .907, 1), (.512, .878, 1), (.500, .925), (.455, .945),
          (.410, .962), (.380, .992, 1), (.356, .935), (.352, .885), (.372, .845, 1), (.425, .842, 1), (.385, .820, 1), (.430, .787), (.485, .772), (.525, .762)],
         top, [[(.546, .72), (.533, .80), (.485, .875), (.395, .945)], [(.528, .815), (.480, .828), (.440, .825)], [(.500, .855), (.440, .880), (.400, .890)],
               [(.530, .81), (.545, .845), (.538, .875)], [(.470, .888), (.478, .915)]], 200)
    leaf(m, 'leaf', 'tail2', (.108, .374),
         [(.092, .350), (.066, .385), (.035, .425), (.030, .47), (.045, .51), (.044, .555), (.010, .610, 1), (.065, .598), (.118, .578), (.150, .543),
          (.163, .498, 1), (.172, .516, 1), (.182, .455), (.168, .405), (.140, .368), (.124, .350)],
         TAIL[-1], [[(.110, .355), (.127, .43), (.122, .49), (.088, .555)], [(.120, .40), (.088, .425), (.062, .455)], [(.126, .45), (.095, .475), (.068, .515)],
                    [(.126, .43), (.147, .455), (.158, .482)]], 170)
    # 背后一对：宽宽的三瓣叶，从肩膀后面摊开，往两边翘起来
    leaf(m, 'fan.L', 'body', (.36, .50),
         [(.375, .455), (.31, .425), (.25, .436), (.203, .463, 1), (.250, .494, 1), (.213, .530, 1), (.248, .545, 1), (.214, .568), (.188, .624, 1),
          (.236, .613), (.272, .588, 1), (.281, .608, 1), (.322, .586), (.350, .548), (.375, .51)],
         (.062, .108, .558), [[(.375, .485), (.31, .515), (.25, .565), (.205, .605)], [(.32, .508), (.27, .480), (.225, .467)], [(.29, .530), (.290, .565), (.281, .59)]],
         150, k=1.26, face=(0, -1, .10), thick=.028, both=True, flip=-1, cup=.04)
    face(m, body, style='bead', at=(0, -.211, .742), gap=.080, size=(.084, .080),
         iris=BARK, pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=GREEN)
    eyes_paint(m, iris=BARK, pupil='#362420', rim=INK, cut=.40, slope=.52, iris_r=.72, look=(-.15, -.13), line=.17)
    for q in m.parts:                                         # 眼睛这几片浮到嘴的贴片上面，嘴的边不会蒙住眼角
        if q.name.split('.')[0] in ('eye', 'lid', 'face_hit', 'face_faint') and q.n is not None:
            q.v = q.v + q.n * .0016
    m.add(face_draw(body, (0, -.302, .672), [
        ('fill', [(-.108, .034), (-.052, .010), (0, .004), (.052, .010), (.108, .034),
                  (.074, -.026), (0, -.042), (-.074, -.026)], INK),
        ('fill', [(-.094, .020), (-.05, .001), (0, -.004), (.05, .001), (.094, .020), (.064, -.022),
                  (0, -.034), (-.064, -.022)], '#ffffff'),
        ('line', [(-.118, .026), (-.108, .036), (-.094, .030)], .0085, INK),
        ('line', [(.118, .026), (.108, .036), (.094, .030)], .0085, INK)], offset=.0032))
    tuck([q for q in m.parts if q.name.split('.')[0] in ('eye', 'lid', 'face_hit', 'face_faint', 'mouth')], .0065)
    tex_dense(m, {'fan*': .8, 'tail': .87, 'body': 1.1})

    def tweak(cw):
        if cw.name == 'attack':                                     # 平着往前打的一拳：自己先调，下面才能接着改手（开 punch 开关的话会把改动盖掉）
            from kit.motion import _punch
            _punch(cw)
        out = {'walk': 11, 'run': 14, 'hit': 6, 'happy': 9}.get(cw.name, 0)      # 手往外张一点，爪子不碰大腿
        for f in range(1, cw.span + 2):
            if out:
                add_turn(cw, 'arm.L', f, (0, 1, 0), -out)
                add_turn(cw, 'arm.R', f, (0, 1, 0), out)
            if cw.name == 'attack':                                 # 出拳时身子一扭，垂着的那只手再往外让一让，爪子不插进大腿
                t = (f - 1) / cw.span
                add_turn(cw, 'arm.R', f, (0, 1, 0), 26 * float(np.interp(t, [0, .2, .4, .75, 1], [0, .3, 1, 1, 0])))
            if cw.name == 'hit':                                    # 挨打往后仰：尾巴抬起来，不插进地里
                t = (f - 1) / cw.span
                k = float(np.interp(t, [0, .12, .5, 1], [0, 1, .8, 0]))
                add_turn(cw, 'tail1', f, (1, 0, 0), 20 * k)
                add_turn(cw, 'tail2', f, (1, 0, 0), 8 * k)
    return clip_tweak(m, tweak)
