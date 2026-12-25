# 天空机长：站得笔直的大鹰，小头、看得见的长脖子、挺着的胸，一对比身子还大的翅膀张在两边——一排尖尖的长飞羽、一层尖上一弯细蓝的短羽、一条浅色的前缘；
# 背在两翅中间，干净平整，能坐人。冠羽是紧紧靠在一起的一把扇子（全身最高），银蓝小王冠、往后上方挑的奶白长眉、金色钩喙，
# 蓝领巾围在脖子根，打个结垂两条角，两条分开的毛边大腿，长长的尾羽低低地拖出去、尖尖往上卷，带蓝色水滴眼斑
import math

from kit import *
from mons._mon29 import *

BROWN, DEEP, DARK, CREAM, INK = '#905f57', '#6b4640', '#472d27', '#fdeac4', '#2e1a14'
BLUE, BLUE_D, BLUE_L, GOLD, SILVER = '#3c93e0', '#2367ae', '#9fd0f6', '#dda53c', '#b4ddf6'
BEAK, BEAK_L, FOOT, TAN, LIGHT_B = '#d0a850', '#9a7638', '#b08d68', '#cfa58b', '#a2736a'

# 原画是从右前方 45° 看的：s 往右、z 往上（都按身高 1 算），H 是模型里的身高
H, S0, C45 = 1.24, .535, math.sqrt(.5)
# 正面奶白（右半边，从下往上）：领巾下面锯齿边的围兜、脖子、脸
MASK = [(0, .420), (.030, .438), (.052, .505, 1), (.092, .478), (.114, .540, 1), (.146, .530), (.158, .610), (.150, .680), (.126, .740),
        (.120, .800), (.118, .850), (.106, .892), (.072, .922), (.034, .905), (0, .878, 1)]
TAIL = ((-.19, .28, -.94), (-.52, .77, .33))                    # 站着时尾巴：正中那根从根上朝哪、扇面朝上的一面


class Quills(Quill):
    """照样板放羽毛，每一根还能单独给宽窄（wide）"""
    def put(self, name, spots, skin, dense=1., back_first=False):
        keep = self.p.v
        out = []
        for i, q in enumerate(spots):
            self.p.v = keep * (q.get('wide', 1.), 1, 1)
            p = super().put(name, [q], skin, dense=dense)
            if back_first and i % 2:
                k = len(p.f) // 2
                p.f = np.vstack([p.f[k:], p.f[:k]])
            out.append(p)
        self.p.v = keep
        return bunch(name, out, skin)


def crown():
    """小王冠：一圈实心的箍（顶上是封住的），六个尖，尖上各一颗小珠子"""
    at, ax = np.array([0, -.196, .972]), unit((0, -.34, 1))
    X_ = np.array([1., 0, 0]); Y_ = np.cross(ax, X_)            # Y_ 朝后
    P = lambda a, r, h: at + (X_ * math.sin(a) - Y_ * math.cos(a)) * r + ax * h
    ring = lambda r, h, n=8: [P(TAU * i / n, r, h) for i in range(n)]
    out = [np.array(ring(.055, -.03) + ring(.063, .022) + [P(0, 0, .026)])]
    beads = []
    for i, h in ((0, .106), (1, .080), (-1, .080), (2, .060), (-2, .060), (3, .060)):     # 六个实心的三角尖，底边挨着底边
        a = TAU * i / 6
        w = .52
        out.append(np.array([P(a - w, .064, .012), P(a + w, .064, .012), P(a - w, .046, .012), P(a + w, .046, .012), P(a, .066, h), P(a, .056, h)]))
        beads.append((P(a, .061, h + .005), .0115))
    O = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)], float)          # 小珠子：前面三颗二十面体，后面三颗八面体，法线抹圆
    g = (1 + 5 ** .5) / 2
    I = np.array([(0, i, j * g) for i in (1, -1) for j in (1, -1)] + [(i, j * g, 0) for i in (1, -1) for j in (1, -1)] + [(j * g, 0, i) for i in (1, -1) for j in (1, -1)], float)
    I /= np.linalg.norm(I[0])
    V, F, N = [], [], []
    for n_, (c, r) in enumerate(beads):
        B = I if n_ < 3 else O
        e = 1.1 if n_ < 3 else 1.5
        T = [q for q in ((i, j, k) for i in range(len(B)) for j in range(i + 1, len(B)) for k in range(j + 1, len(B)))
             if max(np.linalg.norm(B[q[0]] - B[q[1]]), np.linalg.norm(B[q[1]] - B[q[2]]), np.linalg.norm(B[q[0]] - B[q[2]])) < e]
        T = [q if np.dot(np.cross(B[q[1]] - B[q[0]], B[q[2]] - B[q[0]]), B[q[0]]) > 0 else (q[0], q[2], q[1]) for q in T]
        F.append(np.array(T) + sum(map(len, V))); V.append(c + B * r); N.append(B)
    V, F, N = map(np.vstack, (V, F, N))
    return out, FlatPart('crown.beads', V, F, skin=Skin(SILVER, gradient('#f4fbff', axis=(0, 0, 1), lo=.96, hi=1.06, alpha=.8)), bone='head',
                         n=N)


def build():
    m = Mon('skycaptain', gait='bird', energy=.85, heaviness=1.2, habit='look', attack_style='lunge', level_feet=GROUND,
            wing_speed=.6, tail_wag=.45, ear_soft=.5)
    m.bone('body', None, (0, .03, .27), (0, -.05, .62))
    m.bone('head', 'body', (0, -.085, .70), (0, -.125, 1.0))
    m.bone('leg.L', None, (.134, .005, .33), (.160, .030, 0), both=True)
    m.bone('toe.L', 'leg.L', (.160, .030, 0), (.160, -.105, 0), both=True)

    c = Clay(k=.045)
    c.ell((0, -.062, .455), (.160, .182, .165), rot=(16, 0, 0), bone='body', name='belly')
    c.ell((0, .038, .335), (.092, .112, .088), rot=(-28, 0, 0), bone='body', k=.05, name='rump')       # 屁股：尾巴根埋在里面
    c.ell((0, -.080, .565), (.186, .172, .150), bone='body', k=.06, name='chest')
    c.tube([(0, -.080, .62), (0, -.088, .73), (0, -.108, .84)], r=[.142, .112, .104], bones=['body', 'head'], k=.05, name='neck')
    c.ell((0, -.128, .880), (.130, .140, .124), bone='head', k=.035, name='head')
    c.ell((0, -.165, .832), (.106, .100, .070), bone='head', k=.03, name='chin')
    c.ell((.133, .002, .305), (.079, .090, .128), bone='leg.L', k=.012, crease=.4, both=True, name='thigh.L')
    front = [c.prim_id(n) for n in ('belly', 'chest', 'neck', 'head', 'chin')]
    skin = Skin(BROWN,
                gradient(DEEP, axis=(0, 1, .35), lo=.16, hi=.48, alpha=.5),
                patch('#946960', shape='front', c=(0, 0, .40), r=(.11, .3, .075), prim=front, depth=.0, alpha=.6),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), prim=front, depth=.02, back_cut=.12),
                back_rows('#5c3b35', [(.50, 3, .070), (.445, 4, .070), (.39, 3, .070)], prim=front))
    body = m.add(soft_neck(c.build('body', skin, tris=660, face=False), front=(.70, .80), back=(.62, .96)))

    face(m, body, style='bead', at=(0, -.258, .884), size=(.068, .058), gap=.062, iris='#8a5238', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=CREAM)
    eyes_paint(m, iris='#8a5238', pupil='#2c1812', rim=INK, iris_r=.62, look=(-.16, -.18), cut=.26, slope=.48, line=.22)
    m.add(bill((0, -.236, .828), dir=(0, -1, -.16), length=.114, w=.045, h=.061, hook=.56, low=.66, low_h=.72, gape=.10,
               col=BEAK, low_col=BEAK_L, ink=INK, slit=.10))

    # 长眉：从眉心往外上方挑出去的奶白羽毛，尾巴上再分一个小尖
    b = Blade([(-.012, -.012), (-.036, .06), (-.034, .14), (.002, .285, 1), (.012, .190, 1), (.046, .180, 1), (.032, .07), (.016, -.008)],
              at=(.014, -.262, .884), dir=(.70, .26, .64), face=(.42, -.88, .16), thick=.034, rim=.009, bend=-80, grid=.09, tol=.004, thin=(1, .6), ink=(.8, .6))
    pair2(m, one_face(b.part('brow.L', Skin(CREAM, b.edge(TAN, .006)), bone='head')))

    # 冠羽：一把紧紧靠着的扇子——正中一根最高，两边三根带浅褐边，再往外往下几根深褐的，根部互相压着
    tip_ = [(-.034, -.05), (-.058, .07), (-.068, .18), (-.054, .265), (-.024, .312), (0, .322), (.024, .312), (.054, .265), (.068, .18), (.058, .07), (.034, -.05)]

    def leaf(root, tip, wide=1.):
        r_, t_ = np.array(root, float), np.array(tip, float)
        v = t_ - r_
        return dict(at=tuple(r_), dir=tuple(v), face=(r_[0] * 1.5, -1, .30), size=float(np.linalg.norm(v)) / .322, wide=wide, bend=6, bone='head')
    q1 = Quills(tip_, thick=.046, rim=.010, grid=.12, tol=.006, thin=(1., .6), ink=(1., .7))
    k1 = q1.paint(TAN, q1.b.fill(BROWN, [(-.09, -.07), (-.064, .08), (-.040, .16), (0, .225), (.040, .16), (.064, .08), (.09, -.07)]),
                  q1.b.line(DEEP, [(0, .02), (0, .15)], .006), q1.b.edge(DEEP, .006, alpha=.8))
    lr = lambda r_, t_, w_: [leaf(r_, t_, w_), leaf((-r_[0], *r_[1:]), (-t_[0], *t_[1:]), w_)]
    m.add(q1.put('crest', [leaf((0, -.112, .965), (0, -.022, 1.240), 1.02), *lr((.045, -.096, .965), (.120, -.026, 1.172), 1.06)], k1, dense=.8))
    q2 = Quills(tip_, thick=.044, rim=.010, grid=.17, tol=.014, thin=(1., .6), ink=(1., .7))
    k2 = q2.paint(BROWN, q2.b.line(DEEP, [(0, .02), (0, .20)], .006), q2.b.edge(DEEP, .008, alpha=.9))
    m.add(q2.put('crestB', [*lr((.074, -.080, .945), (.160, -.020, 1.085), 1.12), *lr((.088, -.062, .915), (.168, .014, 1.012), 1.14),
                            *lr((.092, -.046, .878), (.156, .034, .935), 1.15), *lr((.090, -.036, .835), (.128, .044, .850), 1.25)], k2, dense=.7))

    solids, beads = crown()
    m.add(beads)
    m.add(flat_part('crown', solids, SILVER, hi='#eefaff', lo='#6ea6d2', light=(-.3, -.6, .7), bone='head', size=.07))
    m.add(point_gem((0, -.257, 1.000), (0, -1, .30), .022, r=1.0, sides=4, col=BLUE, lo=BLUE_D, hi=BLUE_L, bone='head', name='jewel'))

    # 领巾：两条长角，边上一道浅色花边和小圆点
    def trim(b):
        dots = [b.fill('#e6e2d2', blob(x, y, .0042, n=6)) for x, y in ((-.034, .118), (-.036, .140), (-.028, .160), (.018, .124), (.020, .144), (.012, .163))]
        return [b.edge(BLUE_D, .006), b.line('#cfd6d8', [(-.046, .125), (-.042, .155), (-.014, .195), (.006, .206), (.022, .178), (.030, .15)], .0045), *dots]
    scarf(m, body, front=(.024, .640), back=.735, yc=-.082, col=BLUE, dark=BLUE_D, light=BLUE_L, r=(.044, .024), off=.012, fat_back=1.40, knot=.038, n=18,
          tail_skin=trim, tails=[dict(dir=(-.44, .12, -1), face=(-.20, -1, -.04), size=.98, bend=-8), dict(dir=(.50, .15, -1), face=(.28, -1, -.04), size=.95, bend=-8)])     # 两条角像倒过来的 V，中间露出胸口的白毛

    W = wings(m)

    # 尾羽：五根，从屁股正中往后拖，尖尖往上卷；尖上一个水滴眼斑，下面两道蓝羽纹
    q = Quill([(.014, -.03), (.040, .10), (.066, .27), (.074, .40), (.052, .50), (0, .575, 1)], sym=True, thick=.040, rim=.010, thin=(1., .6), ink=(1., .8), grid=.11, tol=.004)
    drop = lambda k, y0, y1: [(0, y1, 1), (.030 * k, y0 + (y1 - y0) * .42), (.022 * k, y0 + .006), (0, y0), (-.022 * k, y0 + .006), (-.030 * k, y0 + (y1 - y0) * .42)]
    qb = q.b
    spots_ = fan_spots((0, .078, .284), [(-38, 1.04), (-19, 1.32), (0, 1.44), (19, 1.38), (38, 1.20)], *TAIL, bend=146, twist=8, stagger=.011)
    mid = Blade(q.outline, sym=True, **{k: spots_[2][k] for k in ('at', 'dir', 'face', 'bend', 'size')})
    cut = [mid.at(0, y * 1.35) for y in (0, .26, .56)]
    for i in range(2):
        m.bone(f'tail{i + 1}', f'tail{i}' if i else 'body', cut[i], cut[i + 1])
    tp = (q.put('tail', spots_,
                q.paint(BROWN, qb.fill(TAN, drop(1.45, .385, .530)), qb.fill('#6f4840', drop(1.12, .396, .505)), qb.fill(BLUE, drop(.80, .404, .478)),
                        *[qb.line(BLUE, [(s * .072, y + .040), (s * .030, y), (0, y - .026)], .0085) for y in (.350, .305) for s in (1, -1)],
                        qb.line(DARK, [(0, .03), (0, .37)], .0055), qb.edge(DEEP, .008)), dense=.95))
    ty = smoothstep(.14, .38, tp._flat[:, 1])                    # 尾巴两节：飞的时候外面那节放平，不翘那么高
    tp.w = {'tail1': 1 - ty, 'tail2': ty}
    m.add(tp)

    # 大腿下沿一圈尖尖的毛边，下面是带环纹的脚
    m.add(hem((.142, .008), r=(.060, .068), z=(.270, .178), flare=1.22, notch=.036, n=7, col=mix(rgb(BROWN), rgb(DEEP), .25), low=DEEP), both=True)
    scl = strokes('#8a6c48', [[(.10, -.03, z), (.21, -.03, z)] for z in (.075, .105, .135)], w=.0045, dir=(0, -1, 0), depth=.07)
    m.add(two_flat(bird_foot((.160, .022, 0), size=.146, r=.025, leg_r=.031, knee=(.144, .008, .24), toes=3, spread=32,
                             yaw=12, back=True, claw='#5a4234', claw_len=.36, skin=Skin(FOOT, scl), bone='leg.L', toe_bone='toe.L',
                             tris=145, name='foot.L')), both=True)
    tex_dense(m, {'foot*': .5, 'hem*': .6})
    return moves(m, W)


def wings(m):
    """大翅膀：静止时就张着往两边上举，轮廓从原画近处那只翅膀描下来（翼面从肩往外稍稍往后掠）。
    肩 → 腕 → 尖三段的前缘（最外一根飞羽就是前缘的尖）、九根尖尖的长飞羽、八根短羽，短羽尖上一弯细蓝"""
    E_ = unit((1, -.02, 0)); FC = tuple(unit((-.02, -1, 0)))
    w = lambda s, z: (1.59 * (S0 - s) - .13 * (S0 - s) ** 2 + .030 * float(smoothstep(.54, .70, z)), z * H)                 # 原画里的点 → 翼面里的 (横, 高)；近处的翅膀离镜头近，往外收一点
    P = lambda s, z, d=0.: np.array((0, .020, 0)) + E_ * w(s, z)[0] + np.array((0, 0, w(s, z)[1])) + np.array(FC) * d
    edge = [(.52, .530), (.475, .550), (.430, .582), (.396, .630), (.374, .690), (.345, .738), (.285, .785), (.205, .840), (.135, .905)]
    low = [(.110, .885), (.150, .838), (.200, .790), (.250, .745), (.292, .705), (.318, .660), (.338, .615), (.366, .572), (.402, .532), (.445, .500), (.52, .475)]
    arm = Blade([w(*q) for q in edge] + [(*w(.080, .962), 1)] + [w(*q) for q in low], at=(0, .020, 0), dir=(0, 0, 1), face=FC, thick=.062, rim=.013,
                thin=(1.15, .60), ink=(1., .8), grid=.09, tol=.004, puff_w=.040)
    rib = [(.52, .490), (.480, .512), (.440, .545), (.415, .590), (.396, .650), (.372, .700), (.325, .738), (.265, .772), (.185, .828), (.120, .895), (.085, .950)]
    band = lambda a, b: [w(a - .010, .880 - a * .0), w(b - .010, .880), w(b + .030, .700), w(a + .030, .700)]
    p = one_face(arm.part('arm.L', Skin(mix(rgb(BROWN), rgb(DEEP), .35),
                                        arm.fill(LIGHT_B, [w(s, z) for s, z in rib] + [w(.06, 1.02), w(.30, .86), w(.42, .70), w(.52, .60)]),
                                        arm.line(DARK, [w(*q) for q in rib], .006),
                                        arm.fill(GOLD, band(.200, .228)), arm.fill(BLUE, band(.228, .262)),
                                        arm.edge(DARK, .006, alpha=.7)), bone='wing.L'))
    wrist, root, end = (.340, .720), (.440, .545), (.085, .950)
    m.bone('wing.L', 'body', P(*root), P(*wrist), both=True)
    m.bone('wing.tipL', 'wing.L', P(*wrist), P(*end))
    m.bone('wing.tipR', 'wing.R', mirx(P(*wrist)), mirx(P(*end)))
    xw = w(*wrist)[0]
    f_tip = lambda x: smoothstep(xw - .075, xw + .055, np.asarray(x, float))
    k = f_tip(p._flat[:, 0])
    p.w = {'wing.L': 1 - k, 'wing.tipL': k}
    pair2(m, p)

    def row(specs, z0, dz, L0, bend=0.):
        out = []
        for i, (a, b, wd) in enumerate(specs):
            r_, t_ = P(*a), P(*b)
            t = float(f_tip(w(*a)[0]))
            out.append(dict(at=r_ + np.array(FC) * (z0 + dz * i), dir=t_ - r_, face=FC, size=float(np.linalg.norm(t_ - r_)) / L0, bend=bend, wide=wd,
                            bone={'wing.L': 1 - t, 'wing.tipL': t} if .02 < t < .98 else ('wing.tipL' if t > .5 else 'wing.L')))
        return out
    # 长飞羽：细长的一片，尖是尖的，薄；短羽：盖住飞羽的上半截，尖上一弯细蓝
    q = Quills([(.060, -.02), (.122, .30), (.132, .62), (.092, .86), (.034, .975), (0, 1.0)], sym=True, thick=.034, rim=.012,
               thin=(1., .5), ink=(1., .75), grid=1.2, tol=.022)
    long_ = [((.225, .765), (.030, .918), 1.), ((.250, .728), (.006, .802), 1.05), ((.275, .690), (.014, .682), 1.05), ((.298, .650), (.066, .556), 1.08),
             ((.318, .610), (.132, .464), 1.12), ((.345, .570), (.196, .403), 1.2), ((.375, .540), (.262, .362), 1.3), ((.408, .515), (.322, .346), 1.4),
             ((.445, .490), (.386, .340), 1.5)]
    pair2(m, q.put('long.L', row(long_, .004, -.0020, 1., bend=-8), q.paint(BROWN, q.b.half_tint(DEEP, [(0, 0), (0, 1.)], alpha=.42), q.b.line(DARK, [(0, .10), (0, .86)], .010), q.b.edge(DARK, .014, alpha=.85)), dense=.95, back_first=True))
    s = Quills([(.10, -.02), (.225, .36), (.215, .74), (.115, .94), (0, 1.0)], sym=True, thick=.085, rim=.028, thin=(1., .5), ink=(1., .75), grid=1.4, tol=.042)
    short_ = [((.285, .715), (.168, .748), 1.), ((.305, .682), (.176, .684), 1.05), ((.325, .645), (.188, .618), 1.05), ((.342, .605), (.220, .552), 1.05),
              ((.362, .572), (.258, .496), 1.08), ((.388, .545), (.302, .452), 1.15), ((.418, .520), (.346, .420), 1.25), ((.452, .500), (.392, .404), 1.35)]
    moon_ = [(-.30, .70), (-.16, .815), (-.03, .885), (.09, .875), (.17, .80), (.30, .72), (.30, 1.1, 1), (-.30, 1.1, 1)]
    pair2(m, s.put('short.L', row(short_, .012, -.0008, 1., bend=-6), s.paint(mix(rgb(BROWN), rgb(DEEP), .30), s.b.fill(BLUE, moon_), s.b.edge(DARK, .016)), dense=.9))
    return Wing(P(*root), P(*end), P(.30, .60) - P(.37, .69))


def moves(m, W):
    """飞、滑翔、收翅、蹲下让人上背、背着人停着；尾巴都转回正中、摊平，不高过座位"""
    HIP, B = np.array([0, 0, .30]), np.array(m.bones['body'][1], float)
    FD, FC = (.34, .92, -.16), (.30, -.10, -.95)        # 收翅：翅尖朝后，羽毛顺着身侧垂下来
    WD, WC = (.46, .86, .08), (.46, -.10, -.88)         # 走路：一样收在身侧，松一点
    CD, CC = (.54, .84, -.04), (.70, -.30, -.64)        # 背人时：翅膀半收搭在身侧，背上让出来
    ax, an = level_tail(TAIL, -26)                      # 尾羽自己往上卷，根放低一点，整把才平
    A = unit(TAIL[0]); hinge = tuple(unit(np.cross(A, unit(np.asarray(TAIL[1]) - A * (A @ np.asarray(TAIL[1]))))))
    LEG = [n for n in m.bones if n.startswith('leg.')]

    def fold(P, s, k, d, c, q=1., extra=()):
        a, v = W.aim(s, d, c)
        P('wing.' + k, (a, v * q), *extra)

    def lean(P, th, extra=(0, 0, 0)):
        P('body', R(X, th), loc=pitched(B, HIP, th) - B + extra)
        P('head', R(X, -th * .82))

    def flat_tail(P, q=1., extra=(), wave=0.):
        """尾巴转回正中（q 转几成），外面那节放平"""
        P('tail1', (ax, an * q), *extra)
        P('tail2', R(hinge, (-66 + wave) * q))

    def tail(wave):
        def f(P, t, th, up):
            flat_tail(P, 1., [R(X, wave * math.sin(t - 1)), R(X, -th)], wave * 2.2 * math.sin(t - 2))
        return f

    kw = dict(m=m, pitch=71, centre=(0, 0, .52), head=.72, tail=None, legs=8)
    fly = air(W, amp=34, tip=26, base=8, hover=.34, scale=1., extra=tail(5), **kw)
    glide = air(W, flap=False, base=4, tip=16, hover=.34, scale=1., extra=tail(1.5), **kw)

    def tuck(P, u):
        t = TAU * u
        for s, k in ((1, 'L'), (-1, 'R')):
            fold(P, s, k, FD, FC, extra=[raise_(s, 1.2 * math.sin(t))])
        P('head', R(X, 1.5 * math.sin(t)))

    def carry(P, u):
        t = TAU * u
        th = 73 + .8 * math.sin(t)
        lean(P, th, (0, .08, 0))
        flat_tail(P, 1., [R(Z, 4 * math.sin(t)), R(X, -th)])
        for s, k in ((1, 'L'), (-1, 'R')):
            fold(P, s, k, CD, CC, extra=[raise_(s, 1.4 * math.sin(t)), R(X, -th)])

    def kneel(P, u):
        q = ss(u / .9)
        sq = 1 - .34 * q
        drop = .30 * (1 - sq)
        th = 73 * q
        lean(P, th, (0, .08 * q, -drop))
        flat_tail(P, q, [R(X, -th)])
        for s, k in ((1, 'L'), (-1, 'R')):
            P('leg.' + k, loc=(s * .02 * q, 0, -drop), scale=(1, sq, 1))
            fold(P, s, k, CD, CC, q=q, extra=[R(X, -th * q)])

    def faint(P, u):
        """晃两下，往前趴倒：肚子贴地，两只翅膀都平摊在地上，头歪着搁下，脚往后伸"""
        q = ss((u - .16) / .46)
        sway = 7 * math.sin(min(u / .30, 1.) * TAU) * (1 - q)
        th = 80 * q + 3 * math.sin(min(max((u - .62) / .16, 0), 1) * math.pi)
        drop = .135 * q
        P('body', R(X, th), R(Y, sway), loc=pitched(B, HIP, th) - B + (0, .10 * q, -drop))
        P('head', R(X, -th * .52), R(Y, 16 * q + sway))
        for n in LEG:
            hip = np.array(m.bones[n][1], float)
            P(n, R(X, 86 * q), loc=pitched(hip, HIP, th) - hip + (0, .10 * q, -drop + .02 * q))
            P('toe' + n[3:], R(X, 62 * q))
        flat_tail(P, q, [R(X, -th - 12 * q)])
        for s, k in ((1, 'L'), (-1, 'R')):
            w_ = 26 * math.sin(min(u / .40, 1.) * math.pi) * (1 - q)
            fold(P, s, k, (.93, .24, -.24), (-.10, .96, .06), q=q, extra=[raise_(s, w_), R(X, -th)])

    def fix(cw):
        n = cw.span + 1
        if cw.name == 'faint':                          # 倒下：整个自己写（标准的那个会有一只翅膀竖着）
            for b in [b for b in cw._data if b == 'root' or b.split('.')[0].rstrip('123') in ('body', 'head', 'leg', 'toe', 'tail', 'wing')]:
                cw._data.pop(b)
            for f in range(1, n + 1):
                faint(Pose(cw, f), (f - 1) / cw.span)
        if cw.name in ('walk', 'run'):                  # 走路、跑步：翅膀收在身侧，跟着步子轻轻一张一合
            amp = 3. if cw.name == 'walk' else 8.
            for f in range(1, n + 1):
                t = TAU * (f - 1) / cw.span
                for s, k in ((1, 'L'), (-1, 'R')):
                    cw._data.get('wing.' + k, {}).pop(f, None)
                    fold(Pose(cw, f), s, k, WD, WC, extra=[raise_(s, amp * (1 + math.sin(2 * t)))])
        if cw.name == 'hit':                            # 往后仰的时候尾巴往上收，不戳进地里
            for f in range(1, n + 1):
                add_turn(cw, 'tail1', f, hinge, 16 * math.sin(math.pi * min(1, (f - 1) / cw.span * 1.3)))
        still(cw, ['wing.tipL', 'wing.tipR'])           # 原有的几个动作里翅尖和外面那节尾巴不单独动，省体积
        if cw.name != 'faint':
            still(cw, ['tail2'])

    return clips(m, {'fly': (24, True, fly), 'glide': (32, True, glide), 'tuck': (30, True, tuck),
                     'carry': (30, True, carry), 'kneel': (24, False, kneel)}, fix=fix, tol=(.022, .05))
