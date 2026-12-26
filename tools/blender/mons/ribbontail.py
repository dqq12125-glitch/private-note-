# 彩带舞龙：红身子、奶黄大肚皮挺在最前面一直到地上，长吻咧嘴一排白牙；一大把往后往下披的金鬃毛（头顶、胡子奶黄），两只往后弯的棕角；
# 身子在旁边盘一个立着的圈，中间看得见洞，尾巴再从后面绕出来翘成一个 C，尾尖一撮火苗。
# 跑和游用「身子拉长」的姿势；鬃毛后面那段背（骨头 body）是平的，人坐那里
import math
from kit import *
from kit.base import Part, swap
from kit.parts import _tube_mesh, _wrap_part
from mons.crowlet import extra
from mons.cloudchick import Blade
from mons._rw1_locks import Locks

RED, RDEEP, CREAM, GOLD, YEL, ORANGE = '#e8413a', '#b3262f', '#fff0c8', '#f4b234', '#ffd23a', '#f7a62a'
LGOLD, GDEEP = '#ffeec4', '#cf8420'
HORN, HDARK, INK, NOSE = '#a86f47', '#6b412b', '#4a1520', '#7d1822'

# 中线：从脖子顶一路到尾尖（x, y, z, 粗）。坐垫后面往 -x 那边绕一个立着的圈（上面一段高、下面一段贴地，中间空出一个洞），
# 从坐垫底下钻过去绕到后面，再往 -x 伸出去、翘成一个 C
LINE = [(0, -.28, .74, 0.100), (0, -.275, .58, 0.106), (0, -.245, .45, 0.114), (0, -.150, .400, 0.106), (0, .000, .392, 0.099),
        (0, .120, .392, 0.092), (-.085, .215, .392, 0.086), (-.225, .220, .392, 0.082), (-.350, .155, .325, 0.079),
        (-.428, .060, .208, 0.077), (-.385, -.055, .108, 0.077), (-.270, -.145, .090, 0.077), (-.130, -.215, .088, 0.076),
        (.020, -.215, .087, 0.075), (.140, -.120, .087, 0.072), (.185, .050, .086, 0.070), (.140, .208, .084, 0.069),
        (.040, .345, .084, 0.069), (-.095, .430, .086, 0.069), (-.225, .485, .088, 0.068), (-.340, .520, .104, 0.065),
        (-.425, .540, .185, 0.055), (-.405, .530, .295, 0.045), (-.330, .505, .405, 0.035), (-.250, .482, .495, 0.028),
        (-.214, .472, .575, 0.019)]
SEAT = (0, .08, .445)
NT = 9                                                          # 尾巴几节
TAILS = [f'tail{i}' for i in range(1, NT + 1)]


class ArcPath(Path):
    """盘着的身子一段压着一段，光按「最近」去认会认到隔壁那一段（肚皮上冒出一块红）；
    上色时改用管子自己的长度坐标 hint，只在那附近找"""
    hint = None

    def near(self, P):
        if self.hint is None or len(self.hint) != len(P):
            return super().near(P)
        P = np.asarray(P, np.float32)
        f = np.clip(np.asarray(self.hint, float), 0, 1)
        # 每一圈本来就垂直于中线，长度坐标直接用；再往回投一次的话，弯得急的地方会跳到隔壁一圈，花纹就碎了
        c = self.at(f)
        return f.astype(np.float32), c.astype(np.float32), self.tan(f).astype(np.float32), np.linalg.norm(P - c, axis=1).astype(np.float32)


def by_arc(layer):
    def go(ctx, cur):
        PATH.hint = ctx.uv[:, 0]
        try:
            return layer(ctx, cur)
        finally:
            PATH.hint = None
    return go


def even_turn(path, f0, n, c=1.5):
    """关节放哪：弯得急的地方密、直的地方疏，每节分到一样多的弯，拉直以后才没有鼓包"""
    f = np.linspace(f0, 1, 400)
    T = path.tan(f)
    turn = np.arccos(np.clip((T[1:] * T[:-1]).sum(1), -1, 1))
    A = np.concatenate([[0], np.cumsum(turn + c * path.L * np.diff(f))])
    return [float(np.interp(A[-1] * i / n, A, f)) for i in range(n + 1)]


PATH = ArcPath(LINE, n=260)
F0 = float(PATH.near(np.array([(0, .130, .392)], float))[0][0])     # 坐垫后面第一个关节在中线上的位置
JF = even_turn(PATH, F0, NT)
JS = [(f - F0) * PATH.L for f in JF]
J = [np.asarray(PATH.at(f), float).reshape(-1)[:3] for f in JF]


def heading(d):
    d = np.asarray(d, float)
    return math.atan2(d[0], d[1]), math.asin(float(d[2] / np.linalg.norm(d)))


def frame(yaw, pitch):
    from mathutils import Quaternion
    return Quaternion((0, 0, 1), -yaw) @ Quaternion((1, 0, 0), pitch)


def pose_tail(put, angles):
    """angles = 每节尾巴要指的（偏角, 仰角）；None = 保持原样。put(骨头, (轴, 弧度))"""
    from mathutils import Quaternion
    prev = Quaternion()
    for i, b in enumerate(TAILS):
        y0, p0 = heading(J[i + 1] - J[i])
        y1, p1 = angles[i] if angles[i] else (y0, p0)
        W = frame(y1, p1) @ frame(y0, p0).inverted()
        ax, ang = (prev.inverted() @ W).to_axis_angle()
        put(b, (tuple(ax), float(ang)))
        prev = W


def stretched(t, amp, lift=0.):
    """拉长的身子：从后座往后下去，贴着走一条蛇形波，尾尖翘起"""
    out = []
    z = J[0][2]
    for i in range(NT):
        a, b = JS[i], JS[i + 1]
        k = min(1., a / .7)
        ph = t - (a + b) / 2 * 3.1
        w = .10 if b < 1.6 else .10 + (b - 1.6) * .33                 # 想让这一节的末端离地多高
        p = math.asin(max(-.45, min(.7, (max(w, z - (b - a) * .42) - z) / (b - a))))
        z += (b - a) * math.sin(p)
        yaw = math.radians(amp * k) * math.sin(ph)
        pit = p + math.radians(lift * k) * math.sin(ph + 1.5)
        out.append((yaw, pit))
    return out


def weights(part):
    """按管子自己的长度方向分骨头：相邻两节在 ±hw 里慢慢过渡，弯起来是一条顺的弧，不起褶、不捏成一截一截"""
    f = np.asarray(part.uv, float)[:, 0]
    marks = [float(PATH.near(np.array([p], float))[0][0]) for p in [(0, -.285, .53), (0, -.18, .345)]] + JF[:-1]
    names = ['neck', 'spine2', 'body'] + TAILS
    steps = [np.ones_like(f)]
    for x, h in zip(marks[:2], (.12, .14)):
        steps.append(np.minimum(steps[-1], smoothstep(x - h / PATH.L, x + h / PATH.L, f)))
    # 尾巴那串：每个点匀匀地跟着相邻三根骨头（B 样条），盘着变直着要转五十来度，也不会在关节那儿凹进去一块
    g = np.interp(f, [JF[0] - .125 / PATH.L] + JF, [-1.] + list(range(NT + 1)))
    for i in range(NT):
        u = np.clip(g - i, -1, 1)
        steps.append(np.minimum(steps[-1], np.where(u < 0, (1 + u) ** 2 / 2, 1 - (1 - u) ** 2 / 2)))
    steps.append(np.zeros_like(f))
    part.w = {n: (steps[i] - steps[i + 1]).astype(np.float32) for i, n in enumerate(names)}


# ---------- 鬃毛 ----------

# 每绺：中线（根 → 尖）、半宽、半厚、朝外的一面、种类（g 金 / c 奶黄 / t 奶黄金尖）。名字末尾是 L 的左右各一绺
LOCKS = {
    'f0': ([(0, -.150, .985), (0, -.235, 1.022), (0, -.335, 1.010), (0, -.405, .975), (.004, -.458, .910)], [.066, .098, .084, .048, .002], [.030, .034, .032, .024, .002], (0, -.4, 1), 't'),
    't0': ([(0, -.300, .995), (0, -.205, 1.020), (0, -.110, 1.012), (0, -.050, 1.012), (0, .000, 1.050)], [.060, .080, .066, .036, .002], [.028, .034, .028, .019, .002], (0, 0, 1), 'c'),
    'a1L': ([(.050, -.285, .970), (.112, -.200, .980), (.160, -.110, .962), (.184, -.045, .962), (.200, .005, 1.000)], [.055, .078, .066, .036, .002], [.030, .036, .030, .020, .002], (.5, 0, 1), 'c'),
    'a2L': ([(.100, -.235, .925), (.160, -.160, .905), (.196, -.075, .866), (.214, -.015, .848), (.236, .040, .860)], [.062, .092, .078, .042, .002], [.032, .038, .032, .020, .002], (1, .1, .6), 't'),
    'a3L': ([(.124, -.235, .840), (.182, -.165, .796), (.208, -.095, .730), (.224, -.046, .694), (.250, .000, .684)], [.064, .094, .078, .042, .002], [.032, .038, .032, .020, .002], (1, .15, .3), 'g'),
    'a4L': ([(.126, -.265, .752), (.172, -.205, .690), (.192, -.150, .616), (.204, -.112, .572), (.226, -.080, .546)], [.062, .090, .074, .040, .002], [.030, .036, .031, .019, .002], (1, .1, .2), 'g'),
    'j1L': ([(.108, -.330, .740), (.140, -.310, .665), (.154, -.285, .590), (.158, -.268, .536), (.172, -.256, .478)], [.056, .084, .070, .038, .002], [.028, .034, .029, .018, .002], (.9, -.4, .1), 'g'),
    'b0': ([(0, -.375, .690), (0, -.416, .630), (0, -.438, .560), (0, -.446, .508), (0, -.458, .448)], [.084, .104, .080, .042, .002], [.030, .038, .034, .022, .002], (0, -1, 0), 't'),
    'b1L': ([(.066, -.365, .700), (.088, -.392, .640), (.098, -.400, .575), (.102, -.400, .532), (.112, -.404, .482)], [.056, .082, .066, .036, .002], [.028, .034, .029, .018, .002], (.6, -1, 0), 't'),
    'k0': ([(0, -.120, .940), (0, -.050, .880), (0, -.028, .800), (0, -.022, .742), (0, .000, .684)], [.084, .112, .090, .048, .002], [.032, .038, .032, .020, .002], (0, 1, .2), 't'),
    'k1L': ([(.064, -.135, .820), (.098, -.080, .740), (.110, -.068, .652), (.114, -.064, .596), (.128, -.046, .544)], [.066, .098, .080, .044, .002], [.032, .038, .032, .020, .002], (.4, 1, .1), 'g'),
    'k2': ([(0, -.130, .720), (0, -.096, .640), (0, -.098, .560), (0, -.100, .512), (0, -.086, .462)], [.074, .098, .080, .044, .002], [.032, .036, .031, .019, .002], (0, 1, .1), 'g')}


def mane(m):
    """一缕一缕往后、往下披的长毛，尖朝外翘；缕子之间错开压着，外沿再插一圈小尖。颜色按地方从奶黄慢慢过渡到金"""
    L = Locks((0, -.205, .795), (.178, .142, .188))
    L.fat = 1.10
    for name, (pts, r, ry, up, kind) in LOCKS.items():
        two = name.endswith('L')
        P = np.array(pts, float)[[0, 1, 2, 3, 4]]
        d = unit(P[-1] - P[-2])
        P[-1] = P[-1] + d * .006                                       # 尖拉长一点
        w = [r[0] * .86, r[1] * .84, r[2] * .76, r[3] * .66, .002]
        side = (1, 0, 0) if not two else None
        L.lock(name, P, w, both=two, thick=.50, rings=6, sides=5, n=up, side=side)
    # 外沿的小尖：贴着大缕往外、往下挑
    for i, (a_, b_, c_, w_) in enumerate((
            ((.130, -.200, .960), (.205, -.135, .985), (.262, -.085, 1.040), .040), ((.160, -.190, .870), (.255, -.120, .850), (.320, -.040, .880), .042),
            ((.170, -.195, .770), (.248, -.135, .715), (.320, -.070, .715), .042), ((.150, -.225, .670), (.222, -.190, .605), (.278, -.140, .590), .040),
            ((.110, -.300, .620), (.160, -.310, .540), (.200, -.270, .495), .036), ((.040, -.385, .560), (.052, -.428, .480), (.050, -.430, .405), .036),
            ((.040, -.230, 1.000), (.070, -.150, 1.060), (.085, -.070, 1.095), .034))):
        if i < 3: continue
        L.lock('z%d' % i, (a_, b_, c_), [w_, w_ * .85, .002], both=True, thick=.42, rings=4, sides=4)
    L.ball(A=9, B=7)
    cream_, gold_, lg, deep = rgb(LGOLD), rgb(GOLD), rgb('#ffd45a'), rgb(GDEEP)

    def paint(ctx, cur):
        P = np.asarray(ctx.pos, float); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        u = ctx.uv[:, 0]
        c = np.maximum(smoothstep(-.085, .075, z - .880 + .30 * (y + .18) - .35 * x), smoothstep(-.050, .040, -.325 - y - .5 * x) * (1 - smoothstep(.66, .82, z)))
        col = mix(gold_[None], lg, smoothstep(.0, .5, c)[:, None])
        col = mix(col, cream_, smoothstep(.45, 1.0, c)[:, None])
        col = mix(col, lg, (smoothstep(.66, .92, u) * (1 - c) * .85)[:, None])                  # 金的缕子尖上亮
        col = mix(col, gold_, (smoothstep(.70, .95, u) * c * .7)[:, None])                      # 奶黄的缕子尖上带金
        col = mix(col, deep, ((1 - smoothstep(.12, .34, u)) * (1 - c) * .55)[:, None])
        a = (ctx.uv[:, 1] * 2 * np.pi + np.pi) % (2 * np.pi) - np.pi
        g = (1 - smoothstep(.06, .14, np.abs(a - .50))) * smoothstep(.22, .42, u) * (1 - smoothstep(.72, .88, u))
        col = mix(col, mix(deep, rgb('#dcae5c'), 0.) if False else deep, (g * .55 * (1 - c))[:, None])
        return mix(col, '#e2b566', (g * .65 * c)[:, None])
    fleck = [(.236, -.150, .800, .011), (.232, -.125, .770, .009), (.222, -.200, .735, .012), (.226, -.180, .700, .009)]
    q = L.k.part('mane', Skin(GOLD, paint, spots('#fff0b4', fleck, stretch=(1, .75, 1.7)), L.k.contact('#c98a2c', '#e9b45a', w=.0026, far=.016, amt=.30), shade=.20), margin=.03)
    q.line = np.asarray(q.line, float) * .9
    f = smoothstep(.50, .76, q.v[:, 2]).astype(np.float32)           # 上半跟头，下半跟脖子：低头出招胡子也不扎进胸口
    q.w = {'head': f, 'neck': 1 - f}; q.bone = None
    m.add(q)


def dragon_eye(side=1, size=128, aa=4):
    """自信的眼睛：斜斜的杏仁，眼珠顶着上眼皮，外眼角收成一个尖；上眼皮一道粗线"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa)
    s = 1. if side >= 0 else -1.
    P = lambda q: [(s * x, y * 1.16) for x, y in q]
    top = [(-.80, -.30), (-.62, .20), (-.18, .52), (.30, .48), (.70, .16), (.94, -.22)]
    eye = cv.sd_curved_poly(P(top + [(.50, -.42), (.0, -.54), (-.50, -.52)]))
    cv.fill(eye, '#ffffff')
    cv.push_clip(eye)
    ix = s * .02
    cv.fill(cv.sd_ellipse(ix, .02, .46, .66), INK)
    cv.fill(cv.sd_ellipse(ix, -.30, .32, .28), '#8a3f24', soft=.05)
    cv.fill(cv.sd_ellipse(ix, .02, .24, .36), '#2c0c14')
    cv.fill(cv.sd_ellipse(ix - .15, .22, .17, .19), '#ffffff')
    cv.fill(cv.sd_ellipse(ix + .18, -.26, .07, .08), '#ffffff')
    cv.pop_clip()
    cv.stroke(eye, INK, width=.075)
    cv.stroke_curve(P([(-.84, -.34), (-.64, .22), (-.18, .56), (.30, .52), (.72, .19), (1.0, -.26)]), INK, w0=.18, w1=.18, taper=.25, samples=24)
    return cv.render()


# 咧开的嘴：沿着长吻从正中绕到两边，嘴角翘上去；up = 上唇那条线，lo = 下唇那条线（按 y 查高度）
GY = [-.66, -.59, -.53, -.48, -.435, -.400]
GUP = [.748, .744, .742, .748, .766, .796]
GLO = [.714, .712, .712, .720, .742, .791]


def grin(ctx, cur):
    x, y, z = np.abs(ctx.pos[:, 0]), ctx.pos[:, 1], ctx.pos[:, 2]
    u, l = np.interp(y, GY, GUP), np.interp(y, GY, GLO)
    a = lambda d, w=.0012: np.clip(.5 - d / (2 * w), 0, 1)
    fr = a(y + .401)                                                     # 嘴只到嘴角为止
    cheek = a(np.hypot((y + .372) / 1.10, (z - .762) / .92) - .066)      # 嘴角后面一大片奶黄的腮
    jaw = np.maximum(a(z - u) * fr, a(z - .752 + .10 * np.maximum(0, y + .40)) * a(y + .300) * (1 - fr))
    out = mix(cur, CREAM, np.maximum(cheek, jaw)[:, None])
    out = mix(out, '#e6c48c', (a(z - .694, .012) * np.maximum(cheek, jaw) * .75)[:, None])
    out = mix(out, '#ffffff', (a(z - u) * a(l - z) * fr)[:, None])       # 牙就是一整条白，不画缝
    out = mix(out, INK, (a(np.abs(z - l) - .0030) * fr)[:, None])
    out = mix(out, INK, (a(np.abs(z - u) - .0044) * fr)[:, None])
    return out.astype(np.float32)


def chest(m):
    """胸和肚子：从脖子往下越来越鼓，最前面一直落到地上，前面再没有别的东西挡着；奶黄的一面有三道往下弯的褶"""
    c = Clay(k=.03)
    c.bean([(.004, 0, 0, -.355), (.045, .108, .118, -.360), (.125, .140, .160, -.384), (.225, .150, .170, -.389), (.335, .136, .156, -.358), (.450, .114, .132, -.308),
            (.560, .098, .112, -.280), (.640, 0, 0, -.275)], bones=['body'], name='chest')
    q = [(0, .0), (.075, .02), (.112, .10), (.120, .22), (.108, .34), (.088, .46), (.074, .62), (0, .66)]
    rings = [[(-.17 * u, -.60 + .10 * u * u, z - .030 * (1 - u * u)) for u in np.linspace(-1, 1, 9)] for z in (.405, .275, .140)]
    p = c.build('chest', Skin(RED, gradient(RDEEP, axis=(0, .2, -1), lo=-.14, hi=-.02, alpha=.7),
                              patch(CREAM, shape='front', c=(0, 0, 0), depth=.0, back_cut=.25, poly=smooth_poly(q, sym=True), edge_col=GOLD, edge_w=.008),
                              patch('#e8cb98', shape='front', c=(0, 0, 0), depth=.0, back_cut=.25, poly=smooth_poly([(0, .0), (.070, .02), (.100, .085), (.060, .062), (0, .055)], sym=True)),
                              *[strokes('#dc9a34', [q_], w=.0052, depth=.16, both=False) for q_ in rings]), tris=270, voxel=.012, face=False)
    z = p.v[:, 2]; f = smoothstep(.34, .56, z).astype(np.float32)
    p.w = {'crest': 1 - f, 'spine2': f}; p.bone = None
    m.add(p)


def build():
    m = Mon('ribbontail', gait='slither', energy=.82, tail_wag=.22, habit='look', attack_style='lunge', heaviness=1.05)
    m.bone('body', None, tuple(J[0]), (0, -.18, .345))
    m.bone('spine2', 'body', (0, -.18, .345), (0, -.285, .53))
    m.bone('neck', 'spine2', (0, -.285, .53), (0, -.30, .71))
    m.bone('head', 'neck', (0, -.30, .71), (0, -.32, 1.02))
    for i, b in enumerate(TAILS):
        m.bone(b, TAILS[i - 1] if i else 'body', tuple(J[i]), tuple(J[i + 1]))
    m.bone('crest', 'body', (0, -.36, .30), (0, -.40, .06))

    p = PATH
    at = lambda q: float(p.near(np.array([q], float))[0][0])
    fb, ft = at((0, -.245, .45)), at((0, .000, .392))
    under = [(0, (0, -1, 0)), (fb * .6, (0, -1, -.1)), (fb, (0, -.75, -.7)), (ft * .9, (0, 0, -1)),
             (at((-.428, .060, .208)), (.4, -.5, -.8)), (at((-.270, -.145, .090)), (0, -.8, -.6)), (at((.140, -.120, .087)), (.5, -.6, -.6)), (at((.040, .345, .084)), (0, 0, -1)), (.90, (0, 0, -1)),
             (1, (.9, 0, -.5))]
    stripes = [F0 - .030] + list(np.linspace(F0 + .045, .85, 11))      # 一道一道两头尖的胖月牙，只在背脊附近
    skin = Skin(RED, by_arc(tube_bands(YEL, p, [(f, 1., 1.) for f in stripes], under, w=.026, reach=56, slant=.10, power=1.0)),
                by_arc(tube_belly(CREAM, p, under, width=[(0, 44), (fb, 42), (ft, 50), (.80, 48), (.87, 24), (.93, 4), (1, 4)], edge=GOLD, edge_w=.008)),
                by_arc(tube_bands('#e3a63c', p, list(np.linspace(.055, .95, 27))[:22], under_flip(under), w=.005, reach=56, power=6)),
                shade=.14)
    # 身子直接扫一根管子，不进黏土：盘着的几段挨在一起也不会粘成一块，拉直时才扯得开
    mesh = _tube_mesh([l[:3] for l in LINE], [l[3] for l in LINE], segs=10, samples=48, round_cap=.55)
    trunk = _wrap_part('trunk', *mesh, skin, bone='body')
    weights(trunk)

    h = Clay(k=.03)
    h.ell((0, -.325, .862), (.134, .130, .112), bone='head', name='skull')
    h.ell((0, -.465, .796), (.084, .128, .062), rot=(7, 0, 0), bone='head', name='snout', k=.045)
    h.ell((0, -.568, .798), (.060, .046, .046), bone='head', name='nose', k=.03)
    h.ell((0, -.446, .714), (.070, .122, .038), bone='head', k=.034, name='chin')
    h.ell((.080, -.390, .762), (.056, .070, .060), bone='head', both=True, k=.025, name='cheek.L')
    h.ell((.072, -.418, .904), (.050, .038, .020), rot=(0, 10, 14), bone='head', both=True, k=.02, name='brow.L')
    h.ell((.034, -.584, .832), (.022, .024, .017), bone='head', both=True, k=.012, name='nos.L')
    hsk = Skin(RED, gradient(RDEEP, axis=(0, 1, 0), lo=-.36, hi=-.24), gradient('#f2635a', axis=(0, -.25, 1), lo=1.03, hi=1.08, alpha=.45),
               grin,
               tiger_stripes(ORANGE, [[(.034, -.465, .884, .007), (.062, -.462, .899, .0115), (.094, -.448, .911, .0115), (.124, -.415, .912, .003)]], taper=False),
               spots(NOSE, [(.038, -.606, .828, .0105)], stretch=(1.2, 1, .8)), shade=.12)
    head = h.build('head', hsk, tris=410, face=False, voxel=.009)
    head.dense = 1.5
    hv = head.v; head.line = .6 - .6 * smoothstep(-.39, -.43, hv[:, 1]) * smoothstep(.73, .76, hv[:, 2])      # 长吻上面几乎不描边：正面看不会有黑线横过鼻梁
    #                                              # 描边细一点：正面看长吻两侧不再划出几根黑丝
    m.add(head)
    m.add(trunk)
    chest(m)
    face(m, head, style='bead', at=(0, -.46, .846), size=(.088, .072), gap=.076, iris='#8a4a26', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=RED)
    eyes_paint(m, painter=dragon_eye)

    # 两颗小尖牙：真的零件，从上唇伸下来，刚好盖住半条白牙
    q = np.array(surface_at(head, (.046, -.5, .738), (0, -1, 0), lift=-.004)[0])
    mesh = _tube_mesh([q + (0, 0, .008), q + (.001, -.006, -.006), q + (0, -.004, -.022)], [.0110, .0090, .001], segs=5, samples=4, round_cap=0)
    m.add(strip_decal(_wrap_part('fang.L', *mesh, Skin('#ffffff'), bone='head', line=.6)), both=True)

    mane(m)
    # 两只角：先往后往外，再往上翘，像个 S；两只小耳朵半埋在鬃毛里；腮边几根红刺
    mesh = _tube_mesh([(.066, -.320, .925), (.098, -.278, .992), (.136, -.214, 1.044), (.154, -.160, 1.092), (.150, -.134, 1.158)],
                      [.040, .035, .026, .016, .003], segs=6, samples=8, round_cap=.4)
    m.add(_wrap_part('horn', *mesh, Skin(HORN, gradient(HDARK, axis=(0, 0, -1), lo=-1.00, hi=-.94), gradient('#c98d5e', axis=(0, 0, 1), lo=1.03, hi=1.10, alpha=.7)), bone='head'), both=True)
    e = Blade([(-.026, -.03), (-.038, .025), (-.030, .070), (0, .112, 1), (.026, .066), (.034, .025), (.026, -.03)], at=(.116, -.330, .872), dir=(.66, .52, .56), face=(.55, -1, .20),
              thick=.036, rim=.009, bend=10, cup=.6, thin=(1, .6), grid=.06)
    m.add(e.part('ear.L', Skin(RED, e.fill('#a3202b', [(-.018, .0), (-.018, .050), (0, .098, 1), (.014, .050), (.014, .0)]), e.edge(RDEEP, .004)), bone='head'), both=True)
    for i, (a, b) in enumerate([((.112, -.352, .800), (.196, -.292, .792)), ((.112, -.356, .760), (.182, -.306, .728))]):
        a, b = np.array(a), np.array(b)
        mesh = _tube_mesh([a, (a + b) / 2 + (0, -.006, .006), b], [.026, .018, .002], segs=5, samples=4, round_cap=0)
        m.add(strip_decal(_wrap_part(f'fin{i}.L', *mesh, Skin(RED), bone='head')), both=True)

    # 尾尖的火苗：一大绺往一边卷，旁边两绺小的
    b = np.array((-.214, .472, .564)); C = np.array((-.50, -.866, 0.))
    for i, (out, dy, fc) in enumerate([([(.020, -.04), (.040, .02), (.034, .078), (.006, .128), (-.040, .162), (-.095, .168), (-.165, .142, 1), (-.115, .128), (-.078, .100), (-.054, .062), (-.046, .02), (-.020, -.04)], 0, C),
                                       ([(.0, -.03), (.052, .0), (.074, .045), (.060, .092), (.034, .126, 1), (.030, .085), (.012, .05), (-.02, .0)], .012, C * .8 + (.3, 0, 0)),
                                       ([(.02, -.02), (-.02, -.03), (-.062, .0), (-.092, .045), (-.105, .075, 1), (-.070, .060), (-.030, .050), (.02, .03)], -.014, C)]):
        f = Blade(out, at=b + C * dy, dir=(0, 0, 1), face=fc, thick=.050, rim=.010, thin=(1, .8), grid=.055, puff_w=.036)
        m.add(f.part(f'tuft{i}', Skin(GOLD, f.along(GDEEP, .28, .0, alpha=.7), f.fill('#ffd86c', [(q[0] * .55 - .012, q[1] * .92 + .004) for q in out], alpha=.75), f.edge('#8d4a1c', .0035)), bone=TAILS[-1]))
    tex_dense(m, {'horn*': .5, 'ear*': .6, 'fin*': .4, 'tuft*': .6, 'mane': .75, 'trunk': .8, 'chest': .8})
    moves(m)
    return m


def under_flip(under):
    """肚皮上的金色横纹：tube_bands 画在「背」上，所以把朝向整个反过来给它"""
    return [(f, tuple(-np.array(d, float))) for f, d in under]


def damp(cw, bone, k):
    """把一根骨头的转动收小到几成"""
    from mathutils import Quaternion
    for rec in cw._data.get(bone, {}).values():
        q = Quaternion().slerp(Quaternion(rec['q']), k)
        rec['q'] = (float(q.w), float(q.x), float(q.y), float(q.z))


def moves(m):
    def fix(cw):
        # 盘着的身子只留尾巴尖那两节动：中间几节本来只动一两度，看不出来，白占地方
        if cw.name in ('hit', 'faint', 'happy', 'idle', 'cast', 'attack'):
            for b in TAILS[:-2]:
                cw._data.pop(b, None)
        for b, q in {'hit': (('body', .45), ('spine2', .8)), 'cast': (('body', .7), ('neck', .75), ('head', .65)),
                     'happy': (('neck', .75), ('head', .65)), 'attack': (('body', .7),)}.get(cw.name, ()):
            damp(cw, b, q)                                            # 身子歪少一点，尾巴才不会扎进地里；仰头也收一点，看得见脸
        if cw.name in ('hit', 'happy', 'idle', 'cast', 'attack'):       # 前半身俯仰时盘着的圈留在原地：尾巴第一节把身子的转动抵掉
            from mathutils import Quaternion
            for f, rec in list(cw._data.get('body', {}).items()):
                B, T = (cw.info.bone_map[b].matrix_local.to_quaternion() for b in ('body', TAILS[0]))
                w = T.inverted() @ (B @ Quaternion(rec['q']) @ B.inverted()).inverted() @ T
                slot = cw._slot(TAILS[0], f)
                if slot is not None: slot['q'] = (float(w.w), float(w.x), float(w.y), float(w.z))
        if cw.name == 'faint':                                        # 晕倒：身子还盘着，脖子一软，头歪倒在旁边的地上
            for f in range(1, cw.span + 2):
                u = (f - 1) / cw.span
                q = float(smoothstep(.10, .52, u)) + .05 * math.sin(math.pi * float(np.clip((u - .52) / .2, 0, 1)))
                cw.set(f, 'root', rot=[], loc=(0, 0, 0), scale=1.)
                for b, a in (('spine2', 74), ('neck', 36), ('head', 12)):
                    cw.set(f, b, rot=[((0, 1, 0), math.radians(a * q))])
        if cw.name in ('idle', 'happy'):
            for f in range(1, cw.span + 2):
                t = 2 * math.pi * (f - 1) / cw.span
                n = 1 if cw.name == 'idle' else 2
                cw.set(f, TAILS[-2], rot=[((0, 1, 0), math.radians(5 * math.sin(n * t)))])
                cw.set(f, TAILS[-1], rot=[((0, 1, 0), math.radians(10 * math.sin(n * t - .9)))])
        if cw.name in ('walk', 'run'):   # 人骑在上面：整条身子不许左右晃
            for f in range(1, cw.span + 2):
                cw.set(f, 'root', rot=[], loc=(0, 0, 0), scale=1.)
                if cw.name == 'walk':
                    cw.set(f, 'body', rot=[], loc=(0, 0, 0), scale=1.)
                    t = 2 * math.pi * (f - 1) / cw.span
                    ang = []
                    for i in range(NT):   # 盘着的身子只左右轻轻扭，高低不动，尾巴不会扎进地里
                        y0, p0 = heading(J[i + 1] - J[i])
                        ang.append((y0 + math.radians(1.5 + 1.0 * i) * math.sin(t - i * .85), p0))
                    pose_tail(lambda b, r: cw.set(f, b, rot=[r], scale=1.), ang)
        if cw.name != 'run':
            return
        for f in range(1, cw.span + 2):
            t = 2 * math.pi * (f - 1) / cw.span
            cw.set(f, 'body', rot=[], loc=(0, 0, .006 * math.sin(2 * t)), scale=1.)
            cw.set(f, 'crest', loc=(0, .02, .045))                       # 往前滑的时候胸口收一点、离开地面
            cw.set(f, 'spine2', rot=[((1, 0, 0), math.radians(9 + 1.5 * math.sin(2 * t)))], scale=1.)
            cw.set(f, 'neck', rot=[((1, 0, 0), math.radians(7)), ((0, 0, 1), math.radians(4 * math.sin(t + 1)))])
            cw.set(f, 'head', rot=[((1, 0, 0), math.radians(-15 - 2 * math.sin(2 * t)))])
            pose_tail(lambda b, r: cw.set(f, b, rot=[r], scale=1.), stretched(t, 34))

    def swim(turn, u):
        t = 2 * math.pi * u
        turn('body', loc=(0, 0, .012 * math.sin(t)))
        turn('crest', loc=(0, .02, .045))
        turn('spine2', ((1, 0, 0), math.radians(12)))
        turn('neck', ((1, 0, 0), math.radians(4)), ((0, 0, 1), math.radians(5 * math.sin(t + 1))))
        turn('head', ((1, 0, 0), math.radians(-17)))
        pose_tail(turn, stretched(t, 34, lift=9))

    def kneel(turn, u):
        q = min(1., u / .92)
        q = q * q * (3 - 2 * q)
        turn('body', loc=(0, 0, -.125 * q))
        turn('crest', loc=(0, 0, .125 * q))                          # 胸口贴着地不动，身子往下坐进去
        turn('spine2', ((1, 0, 0), math.radians(5 * q)))
        turn('head', ((1, 0, 0), math.radians(5 * q)))
        ang = [None] * NT
        L = [float(np.linalg.norm(J[i + 1] - J[i])) for i in range(NT)]
        drop = .125 * q
        for i in (0, 1, 2, 3):                                       # 前四节一起把高度找回来，后面的圈不动
            y0, p0 = heading(J[i + 1] - J[i])
            ang[i] = (y0, math.asin(max(-.9, min(.9, math.sin(p0) + drop / 4 / L[i]))))
        pose_tail(turn, ang)

    def chest_up(cw):
        """身子往前俯的时候胸口不扎进地里：一帧一帧量，低了就把胸口往上提一点"""
        import bpy
        from kit import anim as A
        info = cw.info; ob = info.mesh_obj; g = {v.index: v.name for v in ob.vertex_groups}
        idx = np.array([v.index for v in ob.data.vertices if v.groups and g[max(v.groups, key=lambda q: q.weight).group] == 'crest'])
        dg = bpy.context.evaluated_depsgraph_get(); M = np.array(ob.matrix_world, float)
        for f in range(1, cw.span + 2):
            A._apply_frame_pose_live(info, cw, f); dg.update(); ev = ob.evaluated_get(dg); me = ev.to_mesh()
            co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); ev.to_mesh_clear()
            low = float((co.reshape(-1, 3)[idx] @ M[:3, :3].T + M[:3, 3])[:, 2].min())
            if low < -.001: cw.set(f, 'crest', loc=(0, 0, .003 - low))
    extra(m, {'swim': (36, True, swim), 'kneel': (24, False, kneel)}, fix=fix)
    clip_tweak(m, chest_up)
