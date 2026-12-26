# 传说蛾：奶油色的直立大蛾，棕色小冠、叶片触角、胸口八角星，四片翅膀上画着老传说里的人和山
from kit import *
from mons.hailwing import Pose, Q, extra_clips, firm_head, hind_wing, flap_pair, rest_hind, cast_open

FUR, CREAM, TAN, BROWN, DARK = '#f2ddb9', '#fef7ec', '#c8a788', '#734e45', '#3d1d18'


# ---------------- 翅膀上的画：一整张先画好再贴，坐标就是翅膀剪影里的 (x 往外, y 往上) ----------------
MID, LIGHT, LINE = '#b99a7c', '#d9c1a2', '#8d6d55'


class Story:
    """画布：盖住 (x0, y0) 起边长 S 的一块正方形"""
    def __init__(self, x0, y0, S, res=320):
        from kit.face import VectorCanvas
        self.cv = VectorCanvas(res, res, aa=4)
        self.c, self.h = np.array((x0 + S / 2, y0 + S / 2)), S / 2

    def q(self, pts):
        return [tuple((np.asarray(p[:2], float) - self.c) / self.h) for p in pts]

    def poly(self, pts, col, alpha=1., soft=None, line=None, w=.0036):
        d = self.cv.sd_curved_poly(self.q(pts))
        self.cv.fill(d, col, alpha=alpha, soft=None if soft is None else soft / self.h)
        if line:
            self.cv.stroke(d, line, width=w / self.h)

    def flat(self, pts, col, alpha=1., line=None, w=.0036):
        """尖角的多边形"""
        d = self.cv.sd_polygon(np.array(self.q(pts)))
        self.cv.fill(d, col, alpha=alpha)
        if line:
            self.cv.stroke(d, line, width=w / self.h)

    def oval(self, x, y, rx, ry, col, alpha=1., line=None, w=.0036, soft=None):
        (a, b), = self.q([(x, y)])
        d = self.cv.sd_ellipse(a, b, rx / self.h, ry / self.h)
        self.cv.fill(d, col, alpha=alpha, soft=None if soft is None else soft / self.h)
        if line:
            self.cv.stroke(d, line, width=w / self.h)

    def pen(self, pts, col=LINE, w=.0036, alpha=1., taper=.25):
        self.cv.stroke_curve(self.q(pts), col, w0=w / self.h, w1=w / self.h, taper=taper, samples=28, alpha=alpha)

    def layer(self, puff, grow):
        img = self.cv.render().astype(np.float32); n = img.shape[0]
        rgb, a = img[..., :3] / 255., img[..., 3] / 255.

        def f(ctx, cur):
            x, y, _ = puff.local(ctx.pos)
            x, y = x / grow[0], y / grow[1]
            u = np.clip((x - self.c[0] + self.h) / (2 * self.h) * n - .5, 0, n - 1.001)
            v = np.clip((self.c[1] + self.h - y) / (2 * self.h) * n - .5, 0, n - 1.001)
            i, j = v.astype(int), u.astype(int); fv, fu = (v - i)[:, None], (u - j)[:, None]
            pm = np.concatenate([rgb * a[..., None], a[..., None]], 2)
            g = (pm[i, j] * (1 - fu) + pm[i, j + 1] * fu) * (1 - fv) + (pm[i + 1, j] * (1 - fu) + pm[i + 1, j + 1] * fu) * fv
            return (cur * (1 - g[:, 3:]) + g[:, :3]).astype(np.float32)
        return f


def _at(x, y, h, flip=1):
    """人物自己的坐标（身高 1，脚底 0）→ 翅膀上"""
    return lambda pts: [(x + flip * a * h, y + b * h) for a, b in pts]


def child(g, x, y, h, f=1):
    """短头发、束腰短袍的小孩，伸着一只手"""
    P = _at(x, y, h, f)
    for a in (-.085, .085):
        g.flat(P([(a - .045, .02), (a + .045, .02), (a + .05, .30), (a - .05, .30)]), LIGHT, line=LINE)
        g.poly(P([(a - .06, .0), (a + .07, .0), (a + .055, .12), (a - .055, .12)]), MID, line=LINE)
    g.poly(P([(-.13, .70), (-.23, .56), (-.27, .42), (-.21, .41), (-.15, .54), (-.09, .62)]), LIGHT, line=LINE)
    g.poly(P([(.12, .70), (.24, .55), (.34, .47), (.31, .42), (.19, .48), (.09, .62)]), LIGHT, line=LINE)
    g.flat(P([(-.12, .72), (.12, .72), (.11, .50), (.21, .24), (-.21, .24), (-.11, .50)]), MID, line=LINE)
    g.pen(P([(-.115, .49), (.115, .49)]), w=.006, taper=0)
    g.pen(P([(.0, .47), (.02, .36), (.04, .26)]))
    g.poly(P([(-.13, .80), (-.12, .96), (0, 1.02), (.12, .96), (.13, .80), (.10, .70), (.05, .74), (-.05, .74), (-.10, .70)]), LINE)
    g.oval(*P([(.005, .835)])[0], .072 * h, .092 * h, LIGHT)


def kneel(g, x, y, h, f=1):
    """跪着的人：弓着背，长袍拖在地上"""
    P = _at(x, y, h, f)
    g.poly(P([(-.42, .0), (.30, .0), (.36, .10), (.22, .30), (.20, .62), (.08, .74), (-.10, .70), (-.20, .46), (-.30, .22)]), MID, line=LINE)
    g.poly(P([(.10, .62), (.30, .46), (.42, .40), (.40, .33), (.24, .36), (.06, .46)]), LIGHT, line=LINE)
    g.pen(P([(-.06, .58), (-.10, .34), (-.24, .06)])); g.pen(P([(.12, .30), (.06, .16), (.08, .03)]))
    g.poly(P([(-.10, .76), (-.12, .94), (.02, 1.02), (.17, .95), (.17, .80), (.06, .70), (-.06, .66)]), LINE)
    g.oval(*P([(.075, .83)])[0], .075 * h, .095 * h, LIGHT)


def queen(g, x, y, h, f=1):
    """披长发、戴小冠、穿拖地长裙的女王，一只手往外伸"""
    P = _at(x, y, h, f)
    g.poly(P([(-.12, .80), (-.11, .94), (0, .99), (.12, .94), (.17, .76), (.24, .56), (.22, .40), (.10, .50), (-.12, .58), (-.16, .70)]), LINE, alpha=.85)
    g.flat(P([(-.10, .76), (.11, .76), (.10, .56), (.27, .02), (.10, -.01), (-.12, .01), (-.17, .06), (-.09, .56)]), MID, line=LINE)
    g.poly(P([(-.09, .75), (-.20, .62), (-.34, .60), (-.33, .55), (-.17, .54), (-.06, .60)]), LIGHT, line=LINE)
    g.poly(P([(.10, .75), (.20, .58), (.17, .40), (.11, .41), (.12, .56), (.05, .66)]), LIGHT, line=LINE)
    g.pen(P([(-.095, .56), (.0, .53), (.10, .56)]), w=.0055, taper=0)
    for a, b in ((-.03, -.07), (.04, .06), (.08, .17)):
        g.pen(P([(a, .50), ((a + b) / 2, .26), (b, .03)]))
    g.poly(P([(-.10, .76), (0, .70), (.11, .76), (.04, .78), (-.04, .78)]), LIGHT)
    g.oval(*P([(-.005, .865)])[0], .066 * h, .085 * h, LIGHT)
    g.flat(P([(-.085, .945), (-.10, 1.05), (-.045, .995), (0, 1.07), (.05, .995), (.10, 1.05), (.09, .945)]), LINE)


def sage(g, x, y, h, f=1):
    """披斗篷、两手往上摊开的人"""
    P = _at(x, y, h, f)
    for s in (1, -1):
        g.poly(P([(s * .08, .72), (s * .24, .60), (s * .29, .78), (s * .35, .77), (s * .30, .50), (s * .10, .52)]), LIGHT, line=LINE)
    g.flat(P([(-.12, .74), (.12, .74), (.10, .48), (.34, .02), (.0, -.03), (-.34, .02), (-.10, .48)]), MID, line=LINE)
    g.poly(P([(-.20, .66), (0, .80), (.20, .66), (.08, .56), (0, .46), (-.08, .56)]), LINE, alpha=.7)
    for a in (-.10, .02, .12):
        g.pen(P([(a * .4, .44), (a, .22), (a * 1.7, .03)]))
    g.oval(*P([(0, .88)])[0], .105 * h, .125 * h, LINE)
    g.oval(*P([(0, .865)])[0], .075 * h, .09 * h, LIGHT)


def lion(g, x, y, h, f=1):
    """侧身坐着的卷毛狮子：一圈一圈的卷鬃毛、弯尾巴；颜色压得很淡，远看不会像一张脸"""
    P = _at(x, y, h, f); M, L, D = '#cbb291', '#e6d3b8', '#a3846a'
    g.pen(P([(-.28, .10), (-.46, .14), (-.50, .34), (-.40, .42)]), D, w=.007, taper=0)
    g.oval(*P([(-.39, .45)])[0], .06 * h, .07 * h, M, line=D)
    g.poly(P([(-.34, .02), (-.36, .24), (-.22, .46), (-.02, .56), (.12, .48), (.14, .20), (.18, .02), (.04, .0), (.0, .14), (-.08, .02)]), L, line=D)
    g.pen(P([(-.20, .06), (-.10, .20), (-.20, .32)]), D)
    for a, b, r in ((-.16, .60, .10), (-.17, .76, .11), (-.07, .90, .11), (.08, .93, .10), (-.06, .50, .10), (.06, .56, .09), (-.02, .72, .15)):
        g.oval(*P([(a, b)])[0], r * h, r * h, M, line=D)
        g.pen(P([(a - r * .4, b), (a, b + r * .45), (a + r * .4, b), (a, b - r * .25)]), D, w=.003)
    g.poly(P([(.03, .62), (.02, .80), (.12, .88), (.23, .82), (.33, .72), (.31, .63), (.18, .60)]), L, line=D)
    g.pen(P([(.31, .665), (.24, .655), (.20, .68)]), D, w=.003)


def cloud(g, x, y, s):
    g.pen([(x - s, y), (x - s * .7, y + s * .42), (x - s * .2, y + s * .30), (x + s * .15, y + s * .72), (x + s * .6, y + s * .45), (x + s, y)], MID, w=.0034)


GROW = {False: (1.075, 1.03), True: (1.21, 1.11)}      # 翅膀在身子后面，镜头里会小一圈，前翅、后翅各再放大这么多
# 剪影（按原画百分比量出来的）：上宽下窄的三角，外上角最尖，外边几乎是直的往里收，根很细
UPPER = [(-.016, -.014), (-.008, .065), (.062, .172), (.162, .312), (.270, .412), (.362, .472), (.418, .488), (.452, .452), (.456, .370),
         (.430, .228), (.396, .086), (.340, .000), (.254, -.049), (.157, -.063), (.040, -.044)]
LOWER = [(-.020, .005), (.068, .036), (.133, .045), (.190, .030), (.240, -.028), (.264, -.093), (.255, -.160), (.219, -.222),
         (.171, -.252), (.122, -.246), (.079, -.200), (.036, -.114), (-.020, -.040)]
TOP, LOW = (.094, .140, .585), (.170, .118, .462)              # 前翅根、后翅根：都退到后脑勺和触角后面


def fore_story(right):
    """right = 观众右边：女王站在山和湖前面；左边：小孩和跪着的人"""
    g = Story(-.03, -.08, .60)
    if right:
        g.poly([(.03, .02), (.05, .20), (.16, .30), (.30, .36), (.42, .33), (.41, .16), (.34, .03), (.24, -.02), (.12, -.03)], '#e8cda4', alpha=.95, soft=.055)
        cloud(g, .395, .392, .045); cloud(g, .185, .268, .035)
        g.flat([(.055, .10), (.075, .165), (.10, .15), (.135, .235), (.165, .19), (.185, .205), (.235, .135), (.265, .10)], MID, line=LINE)
        for a, b in (((.135, .232), (.128, .18)), ((.10, .15), (.112, .115)), ((.185, .203), (.195, .15))):
            g.pen([a, ((a[0] + b[0]) / 2 + .008, (a[1] + b[1]) / 2), b])
        g.poly([(.06, .068), (.16, .086), (.27, .078), (.265, .052), (.16, .040), (.075, .045)], LIGHT, line=LINE)      # 湖
        g.pen([(.10, .062), (.16, .066), (.22, .060)], w=.003); g.pen([(.13, .052), (.18, .054), (.23, .050)], w=.003)
        g.poly([(.07, -.03), (.16, .015), (.30, .048), (.385, .070), (.35, .01), (.25, -.035), (.15, -.045)], MID, alpha=.9, soft=.006)
        g.pen([(.12, .0), (.22, .03), (.36, .062)])
        queen(g, .330, .035, .275)
    else:
        g.poly([(.04, .00), (.05, .18), (.16, .29), (.30, .37), (.42, .34), (.42, .17), (.34, .03), (.24, -.02), (.12, -.03)], '#e8cda4', alpha=.95, soft=.055)
        cloud(g, .385, .388, .045); cloud(g, .215, .335, .035)
        g.poly([(.10, -.03), (.16, .012), (.26, .035), (.37, .062), (.385, .03), (.32, -.01), (.22, -.04)], MID, alpha=.9, soft=.006)
        for x, y in ((.30, .032), (.345, .05), (.27, .015)):
            g.oval(x, y, .026, .014, LIGHT, line=LINE)
        child(g, .332, .062, .275, f=-1)
        kneel(g, .185, .005, .185, f=1)
    return g


def hind_story(right):
    g = Story(-.03, -.27, .34)
    g.poly([(.07, -.02), (.16, .01), (.215, -.05), (.225, -.13), (.18, -.20), (.12, -.19), (.06, -.10)], '#e6c99e', alpha=.9, soft=.045)
    if right:
        g.pen([(.08, -.185), (.15, -.20), (.22, -.18)], MID, w=.006)
        sage(g, .160, -.195, .205)
    else:
        g.pen([(.07, -.178), (.15, -.19), (.225, -.165)], '#cdb496', w=.006)
        lion(g, .165, -.185, .175, f=1)
    return g


def one_wing(side, lower):
    """side = +1 / -1：两边画的故事不一样，所以各做各的（先按 +X 做，-X 那边整块翻过去）"""
    from mons.cloudchick import Blade
    gx, gy = GROW[lower]
    big = lambda q: [(a * gx, b * gy) for a, b in q]
    p = Blade(big(LOWER if lower else UPPER), at=LOW if lower else TOP, dir=(0, .02, 1), face=(.20, -1., 0.), thick=.013, rim=.004,
              cup=.03, grid=.15 if not lower else .12, tol=.0016, puff_w=.05)
    if lower:
        vv = [[(-.01, -.01), (.10, .0), (.19, -.02), (.235, -.06)], [(.02, -.03), (.06, -.12), (.10, -.20), (.12, -.235)]]
    else:
        vv = [[(.0, .0), (.10, .16), (.21, .32), (.33, .42), (.44, .455)], [(.21, .32), (.23, .24), (.20, .12), (.12, .0)], [(.21, .32), (.32, .35), (.45, .36)]]
    g = (hind_story if lower else fore_story)(side > 0)
    skin = Skin('#faf4ec', g.layer(p, GROW[lower]), *[p.line('#fffdf9', big(v), .0042) for v in vv], p.edge('#fffaf3', .020, .012, alpha=.65),
                *([] if lower else [p.along(TAN, .14, -.1, alpha=.35)]), p.edge('#4a2a24', .0105, .002))
    part = p.part(('hind' if lower else 'wing') + '.L', skin, bone='wing.L')
    flat_decal(part, p, res=230 if not lower else 150)
    part.dense = 2.6 if not lower else 2.2
    return part, p


def wings(m):
    o = np.array((.105, .125, .575))
    wr = np.array((.320, .168, .795))
    tp = np.array((.545, .213, 1.045))
    m.bone('wing.L', 'body', o, wr, both=True)
    m.bone('wing.tipL', 'wing.L', wr, tp)
    m.bone('wing.tipR', 'wing.R', mirror(wr), mirror(tp))
    d = unit(tp - o)
    for lower in (False, True):
        for side in (1, -1):
            part, p = one_wing(side, lower)
            if lower:
                part.w = None
                part.bone = 'wing.hindL'
                if side > 0:
                    hind_wing(m, part, LOW, np.array(LOW) + (.17, .01, -.13))
            else:
                t = (np.asarray(part.v) - o) @ d
                f = smoothstep(.17, .36, t)
                part.w = {'wing.L': 1 - f, 'wing.tipL': f}; part.bone = None
            if side > 0:
                m.add(part)
            else:
                q = part.mirrored(name=part.name[:-2] + '.R')
                q.bone = 'wing.hindR' if lower else 'wing.R'
                if part.w:
                    q.w = {'wing.R': part.w['wing.L'].copy(), 'wing.tipR': part.w['wing.tipL'].copy()}; q.bone = None
                m.add(q)


def rings(col, cuts):
    """肚子后面的环：正后面最宽，绕到两侧慢慢收成尖，不会在大腿的接缝上齐刷刷断掉"""
    def f(ctx, cur):
        x, y, z = ctx.pos.T
        s = (y * .35 + z) / 1.0595
        k = np.clip((y - .005 - .10 * smoothstep(.20, .10, np.abs(x)) * (y < 0)) / .15, 0, 1) ** .6
        a = np.zeros(len(s), np.float32)
        for lo, hi in cuts:
            d = np.abs(s - (lo + hi) / 2) - (hi - lo) / 2 * k
            a = np.maximum(a, np.clip(.5 - d / .003, 0, 1) * (k > .02))
        return (cur * (1 - a[:, None]) + rgb(col) * a[:, None]).astype(np.float32)
    return f


def clips(info):
    pivot = (0, .03, .45)
    for name, span, beats, pitch, lift, amp in (('fly', 30, 2, 24, .24, 35), ('glide', 72, 1, 34, .26, 9)):
        P = Pose(info, name, span)
        for f in range(1, span + 2):
            t = (f - 1) / span * 2 * np.pi
            flap = np.sin(t * beats)
            P.root(f, pitch + 3 * np.sin(t), lift + .03 * np.cos(t * beats), pivot)
            P.turn(f, 'head', Q((1, 0, 0), -pitch * .85))
            # 前翅从水平下面一点扇到水平上面一大截；后翅平时朝下，飞的时候抬起来，慢半拍、幅度小一半
            flap_pair(P, f, 20 if name == 'fly' else 12, amp * flap - 44, amp * .5 * np.sin(t * beats - .3) - 9, amp * .9 * np.sin(t * beats - 1.0), lean=20)
            for s, k in ((1, 'L'), (-1, 'R')):
                P.turn(f, 'leg.' + k, Q((1, 0, 0), 22 + 6 * np.sin(t * beats - 1 + s * .5)))
                P.turn(f, 'arm.' + k, Q((1, 0, 0), -8 + 6 * np.sin(t - s)))
                P.turn(f, 'ear.' + k, Q((1, 0, 0), -18 - 6 * np.sin(t * beats - .8)))
        P.done()


def tidy(cw):
    rest_hind(cw)
    cast_open(cw, 14, 26)
    from kit.motion import add_turn
    n = cw.span
    for f in range(1, n + 2):
        u = (f - 1) / n
        for k, s in (('L', 1), ('R', -1)):
            b = 'arm.' + k
            if cw.name == 'attack':                                  # 挥出去的那只手往外让一点，不陷进肚皮
                e = float(np.interp(u, [.30, .45, .70, .95], [0, 1, 1, 0]))
                add_turn(cw, b, f, (0, 0, 1), s * (26 if k == 'R' else 6) * e)
                if k == 'R': add_turn(cw, b, f, (1, 0, 0), -12 * e)
            if cw.name in ('cast', 'happy'):                         # 两只手举到下巴前面：分开、往前，不互相穿
                e = float(np.sin(np.pi * u)) ** .7 if 0 < u < 1 else 0.
                add_turn(cw, b, f, (0, 0, 1), s * (20 if cw.name == 'cast' else 14) * e)
            if cw.name == 'run':                                     # 跑的时候下面那对胳膊抬离大腿
                add_turn(cw, b, f, (0, 1, 0), -s * 9); add_turn(cw, b, f, (1, 0, 0), -8)


def build():
    m = Mon('legendmoth', gait='biped', energy=.8, habit='look', wing_speed=.8, ear_soft=.9, plant=True,
            attack_style='swipe', idle_sec=3.0, heaviness=1.1)
    m.bone('body', None, (0, .02, .22), (0, -.005, .575))
    m.bone('head', 'body', (0, -.005, .575), (0, -.035, .915))
    m.bone('arm.L', 'body', (.19, -.05, .50), (.21, -.20, .37), both=True)
    m.bone('leg.L', None, (.120, -.005, .20), (.138, -.045, 0), both=True)
    m.bone('ear.L', 'head', (.072, -.035, .855), (.20, -.05, 1.06), both=True)
    c = Clay(k=.038)
    c.ell((0, -.01, .370), (.214, .185, .266), bone='body', name='belly')
    c.ell((0, -.012, .525), (.182, .155, .12), bone='body', name='chest')
    c.ell((0, .142, .272), (.292, .180, .192), bone='body', k=.045, name='abdomen')
    c.ell((.108, .125, .212), (.172, .155, .138), bone='body', both=True, k=.04, name='rump')
    c.ell((0, -.035, .722), (.200, .168, .172), bone='head', k=.022, name='head')
    c.ell((0, -.06, .662), (.180, .148, .10), bone='head', name='cheek')
    c.ell((.126, -.035, .188), (.080, .098, .104), bone='leg.L', both=True, k=.016, crease=.35, name='thigh.L')
    c.tube([(.132, -.035, .115), (.137, -.040, .040)], r=[.027, .026], bone='leg.L', both=True, k=.008, name='shin.L')
    c.ell((.141, -.068, .026), (.042, .070, .026), bone='leg.L', both=True, k=.012, name='foot.L')
    head = [c.prim_id(n) for n in ('head', 'cheek')]
    belly = [c.prim_id(n) for n in ('belly', 'chest')]
    abdomen = [c.prim_id(n) for n in ('abdomen', 'rump')]
    shins = [c.prim_id(n) for n in ('shin.L', 'shin.R', 'foot.L', 'foot.R')]
    mask = [(0, .575), (.11, .595), (.168, .650), (.172, .715), (.145, .785), (.095, .815), (.045, .795), (0, .750)]
    star = []
    for i in range(16):
        a = i * np.pi / 8
        r = (.142 if i == 8 else .096) if i % 2 == 0 else .058                    # 短而宽的角，只有朝下那个长
        star.append((r * np.sin(a), .450 + r * np.cos(a), 1))
    skin = Skin(FUR,
                gradient('#dfc29d', axis=(0, 0, -1), lo=-.20, hi=-.08),
                patch(CREAM, shape='front', c=(0, 0, 0), depth=-.02, prim=belly,
                      poly=smooth_poly([(0, .165), (.10, .20), (.158, .31), (.160, .44), (.125, .54), (.07, .59), (0, .60)], sym=True)),
                patch(BROWN, shape='front', c=(0, 0, 0), depth=-.05, prim=belly, poly=smooth_poly(star)),
                # 肚子后面一圈圈深棕环
                rings(TAN, [(.203, .230), (.305, .332)]),
                rings(BROWN, [(.224, .268), (.326, .370)]),
                # 最上面一圈搭在背上，往两边收成尖，藏到翅膀下面
                strokes(TAN, [[(-.185, .10, .455), (-.10, .20, .422), (0, .235, .408), (.10, .20, .422), (.185, .10, .455)]], w=.019, dir=(0, 1, 0), depth=.10, both=False),
                strokes(BROWN, [[(-.19, .10, .472), (-.10, .20, .442), (0, .235, .428), (.10, .20, .442), (.19, .10, .472)]], w=.020, dir=(0, 1, 0), depth=.10, both=False),
                patch(CREAM, shape='front', c=(0, 0, 0), depth=-.06, prim=head, poly=smooth_poly(mask, sym=True),
                      edge_col='#e7ceaa', edge_w=.014),
                patch('#d6bdb6', shape='front', c=(0, 0, 0), depth=-.05, prim=head,
                      poly=smooth_poly([(0, .585), (.09, .602), (.15, .64), (.135, .605), (.08, .572), (0, .558)], sym=True)),
                prim_color(tuple(shins), BROWN), shade=.08)
    body = m.add(c.build('body', skin, tris=1500, face=False))
    firm_head(body, .460, .580, back=.075)

    face(m, body, style='bead', at=(0, -.21, .730), size=(.070, .096), gap=.094, tilt=-5,
         iris='#8a5a48', pupil=DARK, rim=DARK, mouth=None, cheek=None, skin_col=CREAM)
    m.add(face_draw(body, (0, -.23, .655), [
        ('line', [(-.044, .006), (-.024, -.012), (0, -.018), (.024, -.012), (.044, .006)], .0068, DARK)], n=9, offset=.006))

    # 小皇冠
    cr = m.add(crown_spikes((0, -.045, .926), r=.060, band=.044, spike=.072, n=5, flare=1.24, th=.018, sink=0., low=.7, col=BROWN,
                       hi='#93685a', lo='#563832'))
    cr.sharp, cr.loose = 180, True                                                 # 描边是沿法线撑出去的一层壳：法线不断开，尖角上的线才不会裂
    # 叶片一样的长触角
    from mons.cloudchick import Blade
    a = Blade([(-.012, -.02), (-.018, .035), (-.036, .100), (-.045, .165), (-.034, .225), (-.006, .266), (.022, .235), (.040, .165), (.036, .095), (.018, .035), (.010, -.02)],
              at=(.084, -.040, .850), dir=(.56, -.03, .83), face=(.1, -1, 0), thick=.040, rim=.010, bend=8, puff_w=.036, grid=.06, thin=(.8, .8))
    q = a.part('ant.L', Skin('#6a463e', a.fill('#94705f', [(-.012, .060), (-.034, .115), (-.038, .165), (-.028, .215), (-.006, .245), (-.016, .19), (-.018, .12)]),
                             a.edge('#4a2a24', .006)), bone='ear.L')
    m.add(q, both=True)

    # 两对胖手臂，爪尖深棕
    for name, path, rr in [('arm', [(.160, -.025, .530), (.225, -.080, .468), (.216, -.172, .398), (.155, -.218, .388)],
                            [.048, .062, .054, .032]),
                           ('low', [(.168, -.020, .385), (.230, -.072, .335), (.216, -.162, .278), (.155, -.210, .278)],
                            [.046, .060, .052, .030])]:
        for s in (1, -1):
            k = 'L' if s > 0 else 'R'
            q = [(s * x, y, z) for x, y, z in path]
            tip = np.array(q[-1])
            def claw(cc, tip=tip, s=s, k=k):
                cc.tube([tip, tip + (-s * .038, -.018, -.020)], r=[.027, .007], bone='arm.' + k, k=.008, name='claw')
            m.add(limb(body, q, r=rr, bone='arm.' + k, name=name + '.' + k, more=claw, voxel=.007, tris=210,
                       skin=Skin(FUR, patch(BROWN, c=tuple(tip + (-s * .028, -.012, -.014)), r=(.036, .040, .032)))))
    m.slim = {'idle': 6, 'walk': 2, 'run': 2, 'fly': 3, 'glide': 6, 'tuck': 8, 'faint': 2, 'attack': 2, 'cast': 2, 'hit': 2,
              'happy': 2}
    wings(m)
    clip_tweak(m, tidy)
    tex_dense(m, {'body': 1.0, 'arm*': .6, 'low*': .6, 'crown': .4, 'ant*': .7})
    return extra_clips(m, clips)
