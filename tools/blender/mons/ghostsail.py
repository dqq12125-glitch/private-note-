# 幽灵帆：蓝灰色的小幽灵，圆脑袋、心形浅脸、小圆眼、撅着的圆嘴，头顶一张青色帆鳍（前缘一道脊、三道白条、后下角一片小叶），
# 身边三朵带小卷和飘尾的云，两只小水滴手垂在肚子前面，圆肚子一路收成往上卷的尾巴，下半身一道道水波纹
import math
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons.crowlet import extra, deg, X, Y, Z
from mons.festivalwing import use_slim, neck_split

BODY, PALE, GREY, WATER, DEEP, INK = '#abbdcf', '#dcedfa', '#90a5bb', '#bfd6e9', '#6a8aa6', '#2c4954'
TEAL, TDARK, TLIGHT, FOAM = '#5bb4ae', '#3a868d', '#8fd6cd', '#f4fcff'
CLOUD, CSH = '#eef6fd', '#8fb0cf'
TAIL = [(.03, .03, .165, .145), (.165, .052, .150, .115), (.262, .060, .148, .088), (.342, .064, .164, .076),
        (.386, .062, .232, .055), (.418, .058, .298, .041), (.466, .055, .322, .031), (.512, .052, .288, .015)]


def sail(m):
    # 轮廓、条纹的点都是从原画上一个个量的：pic(横, 高)，按身高算
    P1 = lambda sx, h, *c: ((sx - .33) * 1.088 / .856, h * 1.088 - .738) + c
    P = lambda *a: [P1(*q) for q in a]
    f = Puff(P((.243, .690), (.250, .765), (.290, .843), (.350, .908), (.42, .957), (.502, .994, 1), (.478, .93), (.474, .875),
               (.490, .825), (.520, .786), (.556, .769, 1), (.527, .735), (.512, .700), (.505, .640), (.42, .655), (.31, .665)),
             at=(-.005, .015, .738), dir=(0, 0, 1), face=(.80, -.60, 0), thick=.060, rim=.012)
    m.bone('ear.L', 'head', f.at(0, 0), f.at(.12, .25))
    m.add(f.part('sail', Skin(
        TEAL,
        # 后面的帆面从根往上由深变浅
        f.fill(TDARK, P((.29, .66), (.325, .80), (.372, .87), (.42, .905), (.385, .84), (.37, .78), (.39, .66))),
        f.line(FOAM, P((.362, .69), (.372, .775), (.405, .835), (.440, .878), (.486, .915)), .025),
        f.line(FOAM, P((.390, .70), (.402, .765), (.428, .812), (.480, .860)), .013),
        f.line(FOAM, P((.418, .70), (.426, .755), (.448, .795), (.484, .832)), .011),
        f.line(FOAM, P((.440, .70), (.458, .742), (.492, .765), (.530, .779)), .016),
        # 后下角那片小叶
        f.fill(TDARK, P((.430, .60), (.452, .712), (.482, .742), (.512, .759), (.560, .770), (.53, .73), (.52, .60))),
        f.line(TLIGHT, P((.482, .685), (.496, .722), (.532, .752)), .009),
        f.line(INK, P((.430, .64), (.452, .714), (.482, .744), (.512, .760), (.55, .768)), .0065),
        # 前缘的脊：亮一条，后面压一道深线
        f.fill('#4ea39f', P((.22, .66), (.235, .78), (.28, .86), (.35, .925), (.42, .975), (.51, 1.01), (.440, .938),
                            (.380, .885), (.330, .815), (.295, .740), (.285, .66))),
        f.line(TLIGHT, P((.262, .735), (.272, .785), (.312, .853), (.368, .908), (.44, .957)), .0125),
        f.line(INK, P((.283, .66), (.293, .735), (.329, .815), (.380, .885), (.440, .938), (.495, .985)), .0075),
        f.edge('#3f8f95', .007)), bone='ear.L', tris=400, voxel=.0075))


def cloud(m, name, bone, balls, wisp, curl, tris):
    """一朵云：几颗清清楚楚的圆泡，从里面长出一条扁扁短短、收尖的飘尾，正反面各画一个小卷，肚子底下发蓝"""
    c = Clay(k=.010)
    for x, y, z, r in balls:
        c.ell((x, y, z), (r, r * .95, r * .97), bone=bone)
    w = np.array(wisp, float)
    c.tube([tuple(q[:3]) for q in w], r=[float(q[3]) for q in w], ry=[float(q[3]) * .8 for q in w], bone=bone, k=.022, name='wisp')
    c.ell(tuple(w[-1][:3]), (w[-1][3] * 1.05,) * 3, bone=bone, k=.006)            # 尖上收圆，不留切口
    lo = min(b[2] - b[3] for b in balls)
    hi = max(b[2] + b[3] for b in balls)
    layers = [gradient(CSH, axis=(0, 0, -1), lo=-(lo + (hi - lo) * .52), hi=-(lo + (hi - lo) * .02), alpha=.85)]
    x, y, z, s, side = curl
    a = np.linspace(-.6, 4.4, 18)
    rr = s * (1 - .68 * np.linspace(0, 1, 18))
    pts = np.stack([x + side * rr * np.cos(a), np.full(18, y), z + rr * np.sin(a)], 1)
    for d in ((0, -1, 0), (0, 1, 0)):
        layers.append(strokes(DEEP, [pts], w=.0058, dir=d, depth=.12, both=False))
    p = c.build(name, Skin(CLOUD, *layers, shade=.35), tris=tris, face=False, voxel=.0065)
    p.line = .75
    p.loose = name != 'cloud1'                    # 两边的小云本来就飘在身子旁边，不挨着
    m.add(p)


def build():
    m = Mon('ghostsail', gait='float', hover=.07, habit='look', energy=.85, ear_soft=.9, tail_wag=.6,
            attack_style='lunge')
    m.bone('body', None, (0, 0, .12), (0, 0, .38))
    m.bone('head', 'body', (0, 0, .38), (0, 0, .76))
    m.bone('arm.L', 'body', (.165, -.125, .44), (.165, -.215, .30), both=True)
    m.bone('tail1', 'body', (.13, .045, .150), (.30, .062, .155))
    m.bone('tail2', 'tail1', (.30, .062, .155), (.42, .058, .29))
    C1, C2, C3 = (.362, -.075, .612), (.318, -.180, .402), (-.335, .09, .404)
    for n, p in (('prop.c1', C1), ('prop.c2', C2), ('prop.c3', C3)):
        m.bone(n, 'body', p, (p[0], p[1], p[2] + .1))
    c = Clay(k=.07)
    # 梨形：上面圆、下面鼓
    c.bean([(.002, 0, 0), (.022, .078, .072), (.060, .138, .126), (.12, .194, .176), (.20, .229, .210), (.29, .239, .220),
            (.38, .225, .204), (.45, .203, .186), (.53, .200, .185), (.60, .150, .14), (.66, 0, 0)],
           bones=['body', 'head'], name='torso')
    c.ell((0, -.022, .562), (.247, .224, .224), bone='head', name='skull', k=.022)
    c.tube([p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=['body', 'tail1', 'tail1', 'tail2'], name='tail', k=.07)
    torso, tail = [c.prim_id('torso'), c.prim_id('skull')], c.prim_id('tail')
    skin = Skin(BODY,
                gradient(WATER, axis=(.25, .1, -1), lo=-.33, hi=-.10),                     # 往下、往尾巴渐渐变成水色
                gradient(GREY, axis=(1, .7, .2), lo=.10, hi=.36, alpha=.45, prim=torso),
                patch(PALE, shape='front', c=(0, 0, 0), prim=torso, depth=-.07, edge_col=GREY, edge_w=.008,
                      poly=smooth_poly([(0, .436), (.11, .442), (.190, .478), (.222, .550), (.208, .640), (.152, .700),
                                        (.080, .706), (0, .655, 1)], sym=True)),
                patch(PALE, shape='front', c=(0, 0, 0), prim=torso, depth=-.10,
                      poly=smooth_poly([(0, .130), (.05, .108), (.10, .132), (.145, .150), (.170, .225), (.160, .315),
                                        (.10, .385), (0, .400)], sym=True)),
                waves(),
                strokes('#eaf5fd', [[(.300, .0, .125), (.340, .0, .165), (.352, .0, .215)], [(.400, .0, .315), (.430, .0, .338), (.462, .0, .335)]],
                        w=.0095, depth=.12, both=False),
                strokes('#eaf5fd', [[(.300, .14, .125), (.340, .14, .165), (.352, .13, .215)]], w=.0095, dir=(0, 1, 0),
                        depth=.12, both=False),
                patch('#d3e0ec', c=(-.105, -.15, .735), r=(.030, .03, .013), rot=(0, 25, 0), soft=.004), shade=.12)
    body = m.add(c.build('body', skin, tris=1720, face=False))
    neck_split(body, .335, .440)
    face(m, body, style='bead', at=(0, -.24, .584), size=(.052, .080), gap=.092, iris='#7ba3b3', pupil=INK, rim=INK,
         skin_col=PALE, mouth=None, cheek=None)
    # 撅着的圆嘴：外面一圈灰蓝、中间浅、最里面深
    o = [(.031 * math.cos(a), .033 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 17)]
    m.add(face_draw(body, (0, -.25, .515), [
        ('fill', o[:-1], '#a9c1d1'), ('line', o, .0075, INK, 0.), ('oval', (0, 0, .0135, .0175), '#56788a'),
        ('line', [(.0135 * math.cos(a), .0175 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 13)], .0055, INK, 0.)],
        n=10, offset=.0016))
    # 头顶左前一块亮光
    # 手：窄肩膀、圆圆大大的手掌，垂在肚子前侧
    q = []
    for z, dx, out in ((.440, .80, -.014), (.392, .76, .012), (.340, .68, .024), (.322, .60, .020)):
        d = unit(np.array((dx, -math.sqrt(1 - dx * dx), 0)))
        p, _ = on_surface(body, (0, 0, z), d)
        q.append(tuple(np.array(p) + d * out))
    arm = Skin(BODY, gradient(PALE, axis=(.35, -.6, -.2), lo=.13, hi=.20, alpha=.55))
    m.add(limb(body, q, r=[.030, .044, .054, .050], bone='arm.L', skin=arm, tris=190, reach=.03, until=.4), both=True)
    sail(m)
    k = 1.0
    x, y, z = C1
    cloud(m, 'cloud1', 'prop.c1', [(x, y, z, .074), (x - .060, y - .030, z - .030, .054), (x - .034, y + .022, z + .056, .056),
                                   (x + .040, y - .010, z + .050, .066), (x + .082, y + .024, z - .012, .060),
                                   (x + .020, y - .030, z - .050, .054), (x - .01, y + .050, z - .01, .054)],
          [(x - .060, y - .045, z - .054, .038), (x - .098, y - .088, z - .068, .031), (x - .128, y - .124, z - .073, .021),
           (x - .158, y - .154, z - .064, .011)], (x + .005, y - .08, z - .008, .036, 1), 700)
    x, y, z = C2
    cloud(m, 'cloud2', 'prop.c2', [(x, y, z, .056), (x - .056, y - .012, z - .012, .043), (x - .022, y + .018, z + .046, .044),
                                   (x + .034, y - .014, z + .036, .046), (x + .050, y + .012, z - .016, .040),
                                   (x + .0, y - .022, z - .040, .040), (x, y + .034, z, .042)],
          [(x + .050, y, z + .000, .030), (x + .084, y + .005, z + .010, .021), (x + .108, y + .01, z + .036, .014),
           (x + .110, y + .012, z + .062, .009)], (x + .004, y - .055, z - .010, .029, -1), 490)
    x, y, z = C3
    cloud(m, 'cloud3', 'prop.c3', [(x, y, z, .055), (x + .036, y + .01, z - .034, .042), (x + .014, y - .016, z + .048, .046),
                                   (x - .038, y + .018, z + .024, .044), (x - .030, y - .018, z - .036, .044)],
          [(x - .035, y + .01, z - .030, .030), (x - .072, y + .02, z - .030, .021), (x - .098, y + .03, z - .008, .014),
           (x - .102, y + .035, z + .018, .009)], (x + .0, y - .052, z - .002, .030, 1), 410)
    tex_dense(m, {'body': 1.1, 'sail': 1.0, 'cloud*': .85, 'arm*': .5})
    m.opt['tex_size'] = 512
    moves(m)
    return m


def waves():
    """下半身的水波：一条起伏的浅色宽带绕身一整圈（上沿一道白、下沿一道深），下面再断断续续一条细的；到尾巴根上收尖"""
    def f(ctx, col):
        p = ctx.pos
        a = np.arctan2(p[:, 0], -p[:, 1])
        fade = smoothstep(.36, .20, p[:, 0])
        gap = smoothstep(-.35, .15, np.sin(2 * a + .9))
        for z0, amp, ph, w, vis in ((.150, .027, .4, .0165, fade), (.072, .016, 2.2, .011, fade * gap)):
            z = z0 + amp * np.sin(4 * a + ph) + .008 * np.sin(7 * a - ph)
            ww = np.maximum(w * vis, 1e-4)
            d = p[:, 2] - z
            on_ = smoothstep(.05, .30, vis)
            col = mix(col, '#d8e9f6', (smoothstep(.002, -.002, np.abs(d) - ww) * on_)[:, None])
            col = mix(col, '#ffffff', (smoothstep(.0068, .0044, np.abs(d - ww)) * on_)[:, None])
            col = mix(col, DEEP, (smoothstep(.0062, .0040, np.abs(d + ww)) * on_ * .85)[:, None])
        return col
    return f


def moves(m):
    """手只在肚子两边小小地摆，放招时最多抬到脸颊旁边；飞、滑翔：身子前倾三十来度，尾巴甩直拖在后面，帆鼓着风"""
    def fix(cw):
        n = cw.span
        for f in range(1, n + 2):
            u = (f - 1) / n
            t = 2 * math.pi * u
            env = math.sin(math.pi * min(1., max(0., (u - .08) / .84))) ** 1.5
            for s, k in ((1, 'L'), (-1, 'R')):
                if cw.name in ('idle', 'walk', 'run'):
                    a, b = 9 + 6 * math.sin(t * (2 if cw.name == 'idle' else 1) + (0 if s > 0 else 1.2)), 0
                elif cw.name == 'cast':
                    a, b = 72 * env, -6 * env                       # 往两边摊开，手停在脸颊旁边
                elif cw.name == 'happy':
                    a, b = 64 * env, 0
                elif cw.name == 'attack':
                    a, b = 40 * env, 14 * env
                elif cw.name == 'hit':
                    a, b = 30 * env, 0
                else:
                    a, b = 24 * min(1., u * 2), 0
                cw.set(f, 'arm.' + k, rot=[deg(Y, -s * a * (.8 if s > 0 and cw.name in ('cast', 'happy') else 1.)), deg(X, b)], loc=(0, 0, 0), scale=1.)
            away = {'cast': 1., 'happy': 1., 'attack': .45, 'hit': .4}.get(cw.name, 0.) * env      # 手抬起来、头往后仰的时候，身边的云往外让开
            if away:
                for n_, d in (('prop.c2', (.085, .0, -.035)), ('prop.c1', (.060, -.015, .010)), ('prop.c3', (-.05, .02, 0))):
                    rec = cw._slot(n_, f)
                    lv = cw.info.local_vec(n_, tuple(v * away for v in d))
                    rec['l'] = tuple(float(q) + float(w_) for q, w_ in zip(rec['l'], lv))
            if cw.name in ('attack', 'cast', 'happy', 'hit', 'faint'):
                cw.set(f, 'body', scale=1.)
            r = cw._data.get('head', {}).get(f)
            if r is not None and cw.name in ('attack', 'cast', 'faint', 'happy'):      # 头少折一点，脸不缩进脖子
                w, *v = r['q']
                q = np.array([1 + (w - 1) * .6] + [.6 * a_ for a_ in v])
                r['q'] = tuple(q / np.linalg.norm(q))

    def air(flap):
        def fn(turn, u):
            t = 2 * math.pi * u
            lean = 30 if flap else 34
            turn('root', loc=(0, 0, .24 + (.04 if flap else .016) * math.cos(t)))
            turn('body', deg(X, lean + (4 if flap else 1.5) * math.sin(t)))
            turn('head', deg(X, -12 - (3 if flap else 1) * math.sin(t - .4)))
            turn('ear.L', deg(Z, (7 if flap else 3) * math.sin(2 * t)), deg(X, -10))
            # 尾巴原来往旁边长，甩到正后方拉直
            turn('tail1', deg(Z, 52 + (12 if flap else 4) * math.sin(t - .8)), deg(X, -34))
            turn('tail2', deg(X, -46), deg(Z, 20 + (18 if flap else 6) * math.sin(t - 1.8)))
            for s, k in ((1, 'L'), (-1, 'R')):
                turn('arm.' + k, deg(Y, -s * (52 + (16 if flap else 3) * math.sin(t))), deg(X, 22))
            for i, n in enumerate(('prop.c1', 'prop.c2', 'prop.c3')):
                turn(n, loc=((.065, .085, -.05)[i], .012 * math.sin(t - i), (0, -.03, 0)[i] + .018 * math.sin(t - 1.5 - i * 2)))
        return fn

    use_slim(m, {'idle': 4, 'walk': 3, 'run': 2, 'fly': 3, 'glide': 5, 'attack': 3, 'cast': 3, 'happy': 3, 'hit': 3,
                 'faint': 3})
    return extra(m, {'fly': (32, True, air(True)), 'glide': (48, True, air(False))}, fix=fix)
