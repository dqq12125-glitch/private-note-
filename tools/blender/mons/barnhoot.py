# 谷仓鸮：两撮金里子的尖耳羽、奶白心形脸盘、大琥珀眼、钩喙，翅膀和胸口洒金点
from kit import *
from kit.anim import _ClipWriter

COAT, DEEP, DARK, CREAM, INK = '#aa8373', '#87594b', '#673c32', '#f3e9e4', '#47201b'
GOLD, BEAK, FOOT = '#f8b93a', '#d39b3c', '#b78675'
# 脸盘（正面一半，从下巴往上）：两边几撮尖毛，头顶中间凹下去
DISC = [(0, .545), (.09, .556), (.17, .59), (.225, .622, 1), (.215, .655), (.252, .678, 1), (.232, .70),
        (.242, .755), (.20, .822), (.14, .852), (.095, .842), (.075, .865, 1), (.055, .828), (.022, .807), (0, .748, 1)]
BELLY = [(0, .185), (.11, .205), (.19, .27), (.218, .37), (.196, .46), (.13, .525), (.06, .548), (0, .555)]


# ---------------- 飞行（另外两只会飞的也用） ----------------
def unfold(D, E, sweep=0., lift=0.):
    """把收着的 +X 翅膀摊平：D 是绑定姿势里翅根到翅尖的方向，E 是摊开后该朝后的那个方向。返回转轴和角度"""
    from mathutils import Matrix
    D = unit(np.asarray(D, float))
    E = np.asarray(E, float)
    E = unit(E - D * (D @ E))
    T = unit(np.array([1., sweep, lift]))
    B = np.array([0., 1., 0.])
    B = unit(B - T * (T @ B))
    R = np.column_stack((T, B, np.cross(T, B))) @ np.column_stack((D, E, np.cross(D, E))).T
    axis, angle = Matrix(R.tolist()).to_quaternion().to_axis_angle()
    return np.array(axis), angle, E


def wing_pose(a, f, D, E, phase, amp, tip_amp, scale, pitch=0., sweep=0., lift=0., dihedral=.12, wings='wing', open_tip=None):
    """第 f 帧两只翅膀：先摊平，再绕身体前后轴扇，翅尖晚半拍；pitch 是父骨头前倾的量，要扣掉；
    open_tip=(翅面法线, 弧度)：外节先在翅面里往外打开（收着时拱起来的翅膀用）"""
    for s, k in ((1, 'L'), (-1, 'R')):
        m = np.array([s, 1, 1])
        axis, angle, e = unfold(D, E, sweep=sweep, lift=lift)
        # 右边是左边的镜像：转轴的 y、z 取反
        axis = axis * np.array([1, s, s])
        e = e * m
        up = dihedral + amp * np.sin(phase)
        a.set(f, wings + '.' + k, rot=[(tuple(axis), angle), ((0, 1, 0), -s * up), ((1, 0, 0), -pitch)],
              scale=scale)
        turns = [(tuple(e), -s * tip_amp * np.sin(phase - .95))]
        if open_tip:
            turns.insert(0, (tuple(np.asarray(open_tip[0]) * m), s * open_tip[1]))
        a.set(f, wings + '.tip' + k, rot=turns)


def bird_air(D, E, pitch_deg=52., lift_z=.30, scale=1.3, amp=.62, tip_amp=.45, sweep=.05, tail_deg=-55., leg_deg=55., tail_yaw=0.,
             leg_in=(0, .08, .07), tail_in=(0, 0, 0), leaf=None):
    """鸟的 fly（扇翅）和 glide（张着滑）：身子放平、头抬正、腿往后收。
    leg_in / tail_in：腿根、尾根往身子里挪多少（免得露出来一截）；
    leaf=(方向, 正面, 往上翘)：尾巴是一片叶子时，直接摆成平平拖在正后方，不管收着时朝哪"""
    def lay(pitch, p, k):
        from mathutils import Matrix
        d, n = unit(np.asarray(leaf[0], float)), np.asarray(leaf[1], float)
        n = unit(n - d * (n @ d))
        e = unit(np.array([.10 * k * np.sin(p - 1.3), 1., leaf[2] + k * .16 * np.sin(p - .9)]))
        q = unit(np.array([0, 0, 1.]) - e * e[2])
        R = np.column_stack((e, q, np.cross(e, q))) @ np.column_stack((d, n, np.cross(d, n))).T
        c, s = np.cos(pitch), np.sin(pitch)
        axis, angle = Matrix((np.array([[1, 0, 0], [0, c, s], [0, -s, c]]) @ R).tolist()).to_quaternion().to_axis_angle()
        return [(tuple(axis), angle)]

    def fn(cw):
        if cw.name != 'happy':
            return
        for clip, span in (('fly', 24), ('glide', 36)):
            a = _ClipWriter(cw.info, clip, span, loop=True)
            flap = clip == 'fly'
            for f in range(1, span + 2):
                p = 2 * np.pi * (f - 1) / span
                pitch = np.radians(pitch_deg + (3 if flap else 1.2) * np.sin(p - .6))
                a.set(f, 'root', loc=(0, .12, lift_z - (.035 if flap else .014) * np.cos(p)))
                a.set(f, 'body', rot=[((1, 0, 0), pitch)])
                a.set(f, 'head', rot=[((1, 0, 0), -pitch * .9)])
                a.set(f, 'tail1', loc=tail_in, rot=lay(pitch, p, 1. if flap else .3) if leaf else
                      [((0, 0, 1), np.radians(tail_yaw)), ((1, 0, 0), np.radians(tail_deg) + (.10 if flap else .03) * np.sin(p - .9))])
                for k in 'LR':
                    a.set(f, 'leg.' + k, rot=[((1, 0, 0), np.radians(leg_deg))], loc=leg_in)
                wing_pose(a, f, D, E, p, amp if flap else .03, tip_amp if flap else .04, scale, pitch=pitch, sweep=sweep)
            a.commit()
    return fn


def wing_strike(D, E, sweep_deg=52., span=.80):
    """出招（attack）、放招（cast）、高兴（happy）的翅膀：先往外张开，再在身子外面扫 / 扑，全程不往收着的位置里面转，不会插进胸口。
    k 是张开了几成（0 = 收着，1 = 摊平）"""
    axis, angle, e = unfold(D, E, lift=.10)
    ss = lambda t: float(smoothstep(0, 1, t))

    def fn(cw):
        if cw.name not in ('attack', 'cast', 'happy'):
            return
        for f in range(1, cw.span + 2):
            if cw.name == 'attack':
                a, b, c = ss((f - 1) / 8), ss((f - 9) / 6), ss((f - 18) / 10)
                k = (.62 * a + (span - .62) * b) * (1 - c)
                up = (34 * a - 46 * b) * (1 - c)
                fwd = (-14 * a + (14 + sweep_deg) * b) * (1 - ss((f - 18) / 7))
                tip = (-16 * a + 30 * b) * (1 - c)
            elif cw.name == 'happy':
                a, p = max(0., float(np.sin(np.pi * (f - 1) / cw.span))) ** .7, 6 * np.pi * (f - 1) / cw.span
                k, up, fwd, tip = .55 * a, a * (14 + 26 * np.sin(p)), 0., 18 * a * np.sin(p - .9)
            else:
                a, b, c = ss((f - 1) / 9), ss((f - 10) / 6), ss((f - 20) / 8)
                k = (.34 * a + .62 * b) * (1 - c)
                up = (6 * a + 34 * b) * (1 - c)
                fwd = (16 * a - 12 * b) * (1 - c)
                tip = (-8 * a + 20 * b) * (1 - c)
            for s, n in ((1, 'L'), (-1, 'R')):
                m = np.array([1, s, s])
                cw.set(f, 'wing.' + n, rot=[(tuple(axis * m), angle * k), ((0, 1, 0), -s * np.radians(up)),
                                            ((0, 0, 1), -s * np.radians(fwd))])
                cw.set(f, 'wing.tip' + n, rot=[(tuple(e * np.array([s, 1, 1])), -s * np.radians(tip))])
    return fn


def scallops(xs, y0, dy, w):
    """一排覆羽的下沿：xs 是每片的中心，底边圆、片与片之间收成尖；返回描线要的点（从 xs 的头走到尾）"""
    out = []
    d = np.sign(xs[-1] - xs[0])
    for i, x in enumerate(xs):
        out += [(x - d * w, y0), (x - d * w * .55, y0 + dy * .8), (x, y0 + dy), (x + d * w * .55, y0 + dy * .8)]
    return out + [(xs[-1] + d * w, y0)]


def plumes(rows, half=.034, h=.020):
    """后脑和背上的羽毛纹：一排一排错开的小弧，rows = [(高, 这一排的 x…)]；铺匀了就不会像闭着的眼睛"""
    return [[(x - half, .2, z + h), (x - half * .5, .2, z + h * .3), (x, .2, z), (x + half * .5, .2, z + h * .3),
             (x + half, .2, z + h)] for z, xs in rows for x in xs]


def slim(drop=(), keep_scale=('idle',)):
    """给发布文件瘦身：看不出来的动作通道不写（动作说明比关键帧本身还占地方）。
    drop = {骨头名: 只在这些动作里留}；待机以外的挤压缩放去掉"""
    drop = dict(drop)

    def fn(cw):
        for bone, rec in list(cw._data.items()):
            if bone.startswith(('lid.', 'prop.hit', 'prop.faint')):
                continue
            if bone in drop and cw.name not in drop[bone]:
                del cw._data[bone]
                continue
            if cw.name not in keep_scale:
                for k in rec.values():
                    k['s'] = (1., 1., 1.)
    return fn


# ---------------- 谷仓鸮 ----------------
NO_HIT = ('idle', 'walk', 'run', 'attack', 'cast', 'happy')
UP = NO_HIT + ('hit', 'fly', 'glide')                       # 倒下时翅膀收好不动，免得拍进身子里


def build():
    m = Mon('barnhoot', gait='bird', habit='look', level_feet=True, energy=.92, attack_style='lunge', ear_soft=.55,
            tail_wag=.5)
    m.bone('body', None, (0, 0, .19), (0, -.02, .52))
    m.bone('head', 'body', (0, -.02, .52), (0, -.04, .90))
    m.bone('leg.L', None, (.105, 0, .20), (.11, -.02, 0), both=True)
    m.bone('toe.L', 'leg.L', (.11, -.02, 0), (.11, -.15, 0), both=True)
    m.bone('tail1', 'body', (0, .17, .30), (-.08, .48, .06))

    c = Clay(k=.045)
    c.bean([(.135, 0, 0), (.19, .17, .175), (.29, .25, .24), (.39, .262, .248), (.49, .232, .222, -.012),
            (.57, .202, .19, -.02), (.66, 0, 0, -.02)], bones=['body', 'head'], name='torso')
    c.ell((0, -.028, .718), (.262, .225, .203), bone='head', k=.04, name='head')
    c.ell((0, -.07, .655), (.245, .19, .105), bone='head', k=.04, name='jowl')
    for i, (x, y, z, x2, z2) in enumerate([(.215, -.04, .668, .305, .63), (.205, 0, .61, .272, .555)]):
        c.cone((x - .04, y, z + .015), (x2, y + .02, z2), .055, .006, bone='head', k=.02, both=True, name=f'ruff{i}.L')
    c.ell((.104, 0, .20), (.082, .094, .095), bone='leg.L', k=.025, both=True, name='thigh.L')
    face_ids = [c.prim_id(n) for n in ('torso', 'head', 'jowl')]

    def on(x, z, back=False):
        p, _ = c.surface((x, 0, z), (0, 1 if back else -1, 0))
        return (p[0], p[1], p[2])
    # 胸口和额头的金水滴
    drops = [(*on(x, z), r) for x, z, r in [(0, .455, .019), (-.075, .428, .018), (.078, .420, .02), (-.02, .385, .019),
                                             (.135, .385, .017), (-.13, .375, .015), (.052, .342, .021), (-.072, .325, .018),
                                             (.12, .315, .015), (.008, .285, .016)]]
    brow = [(*on(x, z), r) for x, z, r in [(0, .858, .016), (-.052, .878, .0135), (.052, .878, .0135)]]
    back = [(*on(x, z, True), r) for x, z, r in [(.055, .435, .018), (-.055, .435, .018), (.15, .435, .016), (-.15, .435, .016),
                                                  (0, .335, .017), (.105, .335, .015), (-.105, .335, .015)]]
    skin = Skin(COAT,
                gradient(DEEP, axis=(0, 0, -1), lo=-.34, hi=-.14),
                patch('#d8c0bc', shape='front', c=(0, 0, 0), poly=smooth_poly([(x * 1.035, (z - .70) * 1.075 + .692) + tuple(r) for x, z, *r in DISC], sym=True), depth=.02, prim=face_ids),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(DISC, sym=True), depth=.02, prim=face_ids),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(BELLY, sym=True), depth=.02,
                      prim=[c.prim_id('torso')]),
                spots(GOLD, drops, stretch=(.72, 1, 1.75), both=False),
                spots(GOLD, brow, stretch=(.8, 1, 1.7), both=False),
                spots(GOLD, back, stretch=(.78, 1.4, 1.6), both=False),
                # 后脑和背上一排排错开的羽毛纹
                strokes('#8a5f50', plumes([(.795, (-.045, .045)), (.735, (-.135, -.045, .045, .135)), (.675, (-.18, -.09, 0, .09, .18)),
                                         (.615, (-.135, -.045, .045, .135)), (.555, (-.09, 0, .09)), (.485, (-.10, 0, .10)),
                                         (.385, (-.10, 0, .10))]),
                        w=.0058, dir=(0, 1, 0), depth=.16, both=False))
    body = m.add(c.build('body', skin, tris=1480, face=False))
    eye = dict(at=(0, -.32, .712), size=(.126, .144), gap=.117)
    face(m, body, style='bead', **eye, iris='#a85d2c', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=CREAM)
    eyes_paint(m, iris='#a65a28', pupil='#3b1712', rim=INK, iris_r=.83, look=(-.06, -.02), sclera='#fffaf4')
    m.add(one_island(beak((0, -.243, .65), dir=(0, -1, -.50), length=.078, w=.056, h=.047, hook=.62, lower=.66, gape=.30,
                          col='#cf9736', lower_col='#6f3d24', tris=150), ang=50))

    # 两撮尖耳羽：外面棕，里面金黄带锯齿
    e = Puff([(-.085, -.04), (-.074, .06), (-.034, .135), (.046, .225, 1), (.058, .12), (.076, .045), (.075, -.04)],
             at=(.152, -.045, .852), dir=(.40, -.02, 1), face=(.12, -1, .12), thick=.052, rim=.009, cup=.030, bend=10)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(.02, .18), both=True)
    ear = e.part('ear.L', Skin(COAT, e.edge(DARK, .013),
                 e.fill('#8a5a24', [(-.046, -.002), (-.036, .076), (.026, .184, 1), (.038, .10), (.054, .048, 1), (.028, .006, 1),
                                    (-.006, -.014, 1)], sides='front'),
                 e.fill(GOLD, [(-.039, .004), (-.030, .074), (.022, .172, 1), (.030, .102), (.046, .054, 1), (.017, .062),
                               (.029, .014, 1), (-.004, .032), (-.011, -.004, 1)], sides='front'),
                 e.fill(DEEP, [(-.04, .02), (-.012, .11), (.030, .175), (.040, .07), (.03, .01)], sides='back')),
                 bone='ear.L', tris=176)
    # 从侧面看也要往尖上收：越往上越薄
    _, y, z = e.local(ear.v)
    ear.v = ear.v - (z * .80 * smoothstep(.03, .215, y))[:, None] * e.M[:, 2]
    m.add(ear, both=True)

    # 翅膀：上面浅色覆羽洒金点，下面深色飞羽分成几片尖
    D, N = unit((.17, .85, -.50)), (1, -.38, .14)
    # 前沿（+x）圆滑到底，后沿四根长飞羽一根比一根短；从这里往里薄下去
    out = [(-.075, -.035), (.015, -.064), (.088, -.018), (.120, .075), (.119, .19), (.102, .31), (.078, .42), (.040, .515, 1),
           (.022, .455), (.014, .385, 1), (-.004, .43), (-.030, .468, 1), (-.044, .41), (-.046, .335, 1), (-.064, .375),
           (-.090, .400, 1), (-.098, .34), (-.096, .270, 1), (-.112, .30), (-.136, .312, 1), (-.142, .24), (-.132, .12), (-.112, .03)]
    w = Puff(out, at=(.246, -.105, .505), dir=D, face=N, thick=.055, rim=.0095, bend=-16, cup=-.055)
    dots = []
    for x, y, rx, ry in [(.060, .040, .017, .030), (-.010, .046, .016, .030), (-.066, .080, .014, .026),
                         (.050, .118, .015, .028), (-.018, .122, .015, .028)]:
        dots.append(w.fill(GOLD, [(x, y - ry), (x + rx * .8, y), (x, y + ry), (x - rx * .8, y)]))
    XS, HW = (.098, .036, -.026, -.088, -.150), .031
    row = scallops(XS, .182, .050, HW)
    moons = [w.fill(GOLD, [(x + .024, .200, 1), (x + .013, .222), (x, .229), (x - .013, .222), (x - .024, .200, 1), (x, .211)])
             for x in XS[:4]]
    lay = [w.fill(DEEP, [(p[0], p[1], 1) if i % 4 == 0 else p for i, p in enumerate(row)] + [(-.3, .182, 1), (-.3, .6, 1), (.3, .6, 1), (.3, .182, 1)]),
           *moons, w.line(DARK, row, .0062, taper=False),
           w.line(DARK, [(.067, .20), (.046, .29), (.014, .39)], .0060),
           w.line(DARK, [(.005, .20), (-.018, .27), (-.046, .34)], .0060),
           w.line(DARK, [(-.057, .20), (-.076, .235), (-.096, .275)], .0055),
           *dots, w.edge(DARK, .010)]
    bird_wing(m, w, Skin(COAT, *lay), tris=356, wrist=.46)
    # 尾巴：一把深色的圆头尾羽，压得低、伸得长，从翅尖下面露出来
    m.add(feather_fan((-.01, .165, .30), n=3, spread=58, length=.43, width=.070, aim=(-.22, 1, -.80), face=(0, .8, 1),
                      shrink=.12, stagger=.013, twist=6, thick=.042, rim=.011, bend=8, name='tail', tris=96,
                      skin=lambda i, f, L: Skin(DEEP, f.edge(DARK, .012), f.line(DARK, [(0, .03), (0, L * .84)], .006),
                                                f.line(COAT, [(-.022, .06), (-.026, L * .7)], .006))))
    m.add(bird_foot((.11, -.02, 0), size=.12, r=.022, leg_r=.027, knee=(.108, -.005, .18), toes=3, spread=33, yaw=12,
                    back=True, claw='#e2a63c', col=FOOT, bone='leg.L', toe_bone='toe.L', tris=180, island=True,
                    name='foot.L'), both=True)
    tex_dense(m, {'foot*': .6, 'tail*': .55, 'ear*': 1.35})
    # 收着的翅膀下沿（剪影 -x）摊开以后朝后
    E = w.M @ np.array([-1., 0., 0.])
    clip_tweak(m, slim({'toe.L': ('walk', 'run'), 'toe.R': ('walk', 'run'), 'ear.L': ('idle', 'happy'),
                        'ear.R': ('idle', 'happy'), 'wing.tipL': NO_HIT, 'wing.tipR': NO_HIT, 'wing.L': UP, 'wing.R': UP}))
    clip_tweak(m, wing_strike(w.M @ np.array([0, 1., 0]), E))
    return clip_tweak(m, bird_air(tuple(w.M @ np.array([0, 1., 0])), tuple(E), scale=1.40, tail_yaw=-12.4, tail_deg=-56.))
