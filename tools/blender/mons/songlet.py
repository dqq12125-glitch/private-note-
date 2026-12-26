# 歌歌鸟：头顶三片分开的冠羽，浅黄从脸连到肚皮，翅膀两排圆羽尖，尾巴三片圆头长羽
import math

from kit import *
from kit.anim import _ClipWriter
from kit.paint import _sd_poly2d as sd2
from mons._mon_oldb import *

GOLD, HONEY, CREAM, INK = '#ffd049', '#e4a13f', '#fff1be', '#643419'
SAND, BEAK, FOOT = '#e0c096', ('#dba768', '#b87e50'), '#d19a62'
# 照原画转 34 度那一面描的边（横坐标 = 画上的位置，近的那半边；远的那半边自动翻过去）
MASK = [(.98, .655, 1), (.612, .650, 1), (.590, .660), (.575, .690), (.553, .718), (.522, .738), (.487, .742), (.450, .728), (.420, .698),
        (.403, .655), (.400, .615), (.411, .578), (.436, .545), (.463, .505), (.479, .460), (.480, .420), (.470, .370), (.447, .315), (.438, .280),
        (.442, .235), (.460, .140), (.480, .05, 1), (.98, .05, 1)]
CHIN = [(.530, .490), (.590, .493), (.640, .502), (.700, .522), (.98, .55, 1), (.98, .50, 1), (.700, .492), (.655, .470), (.610, .462), (.565, .470)]
HEM = [(.30, .290, 1), (.438, .262), (.470, .230), (.520, .215), (.570, .217), (.620, .238), (.665, .278), (.720, .330), (.98, .40, 1), (.98, .02, 1), (.30, .02, 1)]


def N(x, z):
    """原画格子上的一点 → 模型里那个斜面上的 (横, 高)：脚底 0、冠羽顶 1"""
    return (x - .50) / .965, (z - .025) / .965


def leaf(a, b, bow, w, fat=.42, tip=.30):
    """一片叶子形的羽毛：a 根 → b 尖，bow 往旁边弯多少，w 半宽，fat 最宽的地方在几成，tip 尖端多圆"""
    a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; L = np.linalg.norm(d); d /= L; q = np.array([d[1], -d[0]])
    P = lambda u, s: tuple(a + d * L * u + q * (s * w + bow * L * 4 * u * (1 - u)))
    return [P(0, .55), P(fat * .5, .90), P(fat, 1.), P((1 + fat) / 2, .80), P(.95, tip), P(1., 0), P(.95, -tip), P((1 + fat) / 2, -.80), P(fat, -1.), P(fat * .5, -.90), P(0, -.55)]


X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
OLD = ('idle', 'walk', 'run', 'attack', 'cast', 'hit', 'faint', 'happy')


def moves(m, table, new=(), step=2):
    """加新动作。table = {动作名: (帧数, 是否循环, fn(turn, u))}，u 是走到第几成（0..1）。
    new 是这次新添的骨头：老动作里删掉它们的轨道，让它们跟着父骨头走，原来八个动作一丝不变"""
    def hook(cw):
        if cw.name in OLD:
            for b in new:
                cw._data.pop(b, None)
        if cw.name != 'happy':
            return
        for name, (span, loop, fn) in table.items():
            a = _ClipWriter(cw.info, name, span, loop=loop)
            # 隔 step 帧打一个键、不抽稀：整条动作的通道共用一条时间轴，发布版小得多
            every = step[name] if isinstance(step, dict) else step
            for f in sorted(set(range(1, span + 2, every)) | {span + 1}):
                def turn(bone, *rots, loc=None, scale=None, f=f):
                    a.set(f, bone, rot=[(ax, float(v)) for ax, v in rots], loc=loc, scale=scale)
                    a._exact_bones.add(bone)
                fn(turn, (f - 1) / span)
            a.commit()
    return clip_tweak(m, hook)


def ss(t):
    t = min(max(float(t), 0.), 1.)
    return t * t * (3 - 2 * t)


def quat(axis, ang):
    from mathutils import Quaternion, Vector
    return Quaternion(Vector(axis), float(ang))


def rot(q):
    """四元数换成 turn 认的 (轴, 角度)"""
    ax, ang = q.to_axis_angle()
    return (tuple(ax), float(ang))


def swing(d0, n0, d1, n1):
    """把收着的翅膀（长轴 d0、羽面法线 n0）转到目标朝向（d1、n1）的四元数"""
    from mathutils import Matrix, Vector

    def basis(d, n):
        d = Vector(d).normalized()
        n = Vector(n)
        n = (n - d * n.dot(d)).normalized()
        return Matrix((d, n, d.cross(n))).transposed()
    return (basis(d1, n1) @ basis(d0, n0).transposed()).to_quaternion()


class Wings:
    """两节翅膀：按“世界里要朝哪”摆，身子前倾多少都自动扣掉"""

    def __init__(self, d0, n0):
        self.d0, self.n0 = np.asarray(d0, float), np.asarray(n0, float)

    def pose(self, turn, d1, n1, flap=0., tip=0., open_=1., pitch=0., scale=None, axis=Y):
        """d1/n1 = 右手边（+X）翅膀张开后的长轴和面法线；flap 整只翅膀往上抬（弧度），tip 外节再抬；
        open_ 0 收着 → 1 全张；pitch 是身子往前倾了多少（翅膀不跟着歪）"""
        for side, s in (('L', 1), ('R', -1)):
            m = np.array((s, 1, 1.))
            full = swing(self.d0 * m, self.n0 * m, np.asarray(d1) * m, np.asarray(n1) * m)
            q = quat(Z, 0).slerp(full, open_)
            world = quat(axis, -s * flap) @ q
            body = quat(X, pitch)
            turn('wing.' + side, rot(body.inverted() @ world), loc=(s * .035 * open_, .060 * open_, .035 * open_),
                 scale=None if scale is None else (scale, scale, scale))
            if tip is None:      # 外节不动的动作不开这条轨道，省体积
                continue
            # 外节的转轴要换回翅根静止时的坐标
            from mathutils import Vector
            ax = world.inverted() @ Vector(axis)
            turn('wing.tip' + side, (tuple(ax), -s * tip))


# 歌歌鸟的翅膀：收着时的长轴、面法线，和张开后要朝的方向
WING = Wings((.335, .703, -.628), (.903, -.430, .06))
OUT, UP = (1, .16, .14), (0, -.30, 1)


def lean(turn, pitch, z, tail=0.):
    """整只绕胸口（高 0.45 处）往前倾 pitch：腿跟着一起转，不用另外挪"""
    c, sn = math.cos(pitch), math.sin(pitch)
    turn('root', (X, pitch), loc=(0, .45 * sn, z + .45 * (1 - c)))


# 尾扇往后放平时根部会从身子里翘出来，往里、往下塞回去一点
TAIL_IN = (0, -.040, -.040)


def fly(turn, u):
    # 一圈扑两下（每下 0.3 秒），翅尖慢半拍；下扑把身子托起来
    t = 2 * math.pi * u
    b = 2 * t
    pitch = .46 + .04 * math.sin(b)
    lean(turn, pitch, .22 - .03 * math.sin(b - .5))
    turn('head', (X, -pitch * .86 - .03 * math.sin(b - .6)))
    turn('tail1', (X, -.40 + .14 * math.sin(b - 1.3)), loc=TAIL_IN)
    # 翅根随整只前倾，先扣掉再按世界朝向摆
    WING.pose(turn, OUT, UP, flap=.14 + .66 * math.sin(b), tip=.46 * math.sin(b - 1.15),
              pitch=pitch * .9, scale=1.34)
    # 脚跟着整只往后斜着收，不另开轨道


def glide(turn, u):
    t = 2 * math.pi * u
    pitch = .56 + .02 * math.sin(t - .5)
    lean(turn, pitch, .23 + .016 * math.sin(t))
    turn('head', (X, -pitch * .84))
    # 身子前倾以后尾扇会竖起来，往后放平
    turn('tail1', (X, -.68 + .03 * math.sin(t - 1.4)), loc=TAIL_IN)
    WING.pose(turn, OUT, UP, flap=.20 + .045 * math.sin(t - .8), tip=.14 + .06 * math.sin(t - 1.6),
              pitch=pitch * .9, scale=1.36)


def land(turn, u):
    # 1 秒：张着翅膀从上面落下来 → 脚先着地蹲一下 → 收翅站好（最后一帧就是站姿）
    TOUCH = .60
    k = min(u / TOUCH, 1.)
    high = .62 * (1 - k) ** 1.7
    squat = math.sin(math.pi * min(max((u - TOUCH) / .26, 0), 1)) if TOUCH < u < TOUCH + .26 else 0.
    pitch = -.20 * math.sin(math.pi * min(u / TOUCH, 1))
    fold = ss((u - .68) / .28)
    beat = math.sin(2 * math.pi * u * 3.2) * (1 - ss((u - .5) / .18))
    lean(turn, pitch, high)
    # 腿挂在根上、脚要踩稳：蹲下只压身子
    turn('body', (X, .16 * squat))
    turn('head', (X, -pitch * .7 + .10 * squat))
    turn('tail1', (X, .34 * math.sin(math.pi * min(u / .8, 1)) - .16 * squat))
    w = 1 - fold
    WING.pose(turn, OUT, UP, flap=w * (.36 + .46 * beat), tip=w * (.10 + .30 * beat),
              open_=w, pitch=pitch * w, scale=1 + .34 * w)
    for side in ('L', 'R'):
        turn('leg.' + side, (X, -.30 * math.sin(math.pi * k) - pitch * (u >= TOUCH)))


def build():
    m = Mon('songlet', gait='bird', energy=1.08, habit='look', attack_style='lunge',
            # 只在老动作里压平脚掌：新动作隔几帧才打一个键，逐帧压平会让脚趾一帧一跳
            level_feet=('idle', 'walk', 'run', 'attack', 'cast', 'hit', 'happy'),
            ear_soft=.74, tail_wag=.72)
    m.bone('body', None, (0, .04, .17), (0, 0, .505))
    m.bone('head', 'body', (0, 0, .505), (0, -.04, .84))
    m.bone('leg.L', None, (.112, .055, .205), (.100, .060, 0), both=True)
    m.bone('toe.L', 'leg.L', (.100, .060, 0), (.100, -.07, 0), both=True)
    m.bone('tail1', 'body', (0, .25, .33), (-.16, .54, .52))

    # 梨形的身子、鼓出来的两团脸颊：脖子在 0.50 高的地方只从外面收一道
    c = Clay(k=.04)
    c.bean([(.118, 0, 0, .05), (.215, .192, .232, .088), (.33, .228, .262, .066), (.43, .216, .235, .035), (.53, .180, .180, 0),
            (.66, 0, 0, -.02)], bones=['body', 'head'], name='torso')
    c.ell((0, -.048, .655), (.203, .172, .172), bone='head', k=.030, name='head')
    c.ell((.106, -.094, .588), (.112, .110, .090), bone='head', k=.030, both=True, name='cheek.L')
    c.ell((.128, .030, .166), (.078, .096, .079), bone='leg.L', k=.007, both=True, name='thigh.L')
    C34, S34 = .829, .559
    poly, chin, hem = smooth_poly(MASK), smooth_poly(CHIN), smooth_poly(HEM)
    top = [c.prim_id(n) for n in ('head', 'cheek.L', 'cheek.R')]; torso = c.prim_id('torso')

    def view(P):                                    # 从斜 34 度看过来，这一点落在画上哪里（近的那一边）
        return (.50 + .965 * (-np.sqrt(P[:, 0] ** 2 + .0006) * C34 - P[:, 1] * S34)).astype(np.float32), (P[:, 2] * .965 + .025).astype(np.float32)

    def inside(P, q, w=.0025): return aa_mask(sd2(*view(P), q), w) * (P[:, 1] < .06)

    def paint(ctx, col):                            # 浅色从脸一直连到肚皮；下巴底下和肚皮最下面各一弯暖沙色
        P = ctx.pos; k = inside(P, poly) * (np.isin(ctx.prim, top) | (ctx.prim == torso))
        c1 = mix(col, CREAM, k[:, None])
        sh = np.maximum(inside(P, chin) * (ctx.prim == torso), inside(P, hem) * (ctx.prim == torso)) * k
        return mix(c1, SAND, sh[:, None])

    def dusk(ctx, col):                             # 脑后、后背、屁股下面那一片橙色
        P = ctx.pos; x, z = view(P); t = ctx.prim == torso
        low = (1 - smoothstep(.215, .345, P[:, 2] - .05 * smoothstep(.0, .25, P[:, 1]))) * t
        return mix(col, HONEY, low[:, None])
    def oval(ctx, col):                             # 大腿上一块亮的圆
        x, z = view(ctx.pos); t = np.isin(ctx.prim, [c.prim_id('thigh.L'), c.prim_id('thigh.R')])
        return mix(col, '#ffd451', (aa_mask((np.hypot((x - .385) / .047, (z - .190) / .056) - 1) * .05, .003) * t)[:, None])
    skin = Skin(GOLD, dusk, paint, oval)
    skin.layers.insert(1, prim_color([c.prim_id('thigh.L'), c.prim_id('thigh.R')], HONEY))
    skin.shade = .75
    body = m.add(c.build('body', skin, tris=1500, face=False))
    lit(body, lambda P, N_: .55 * inside(P, poly, .01) * (P[:, 1] < .0))
    lit(body, lambda P, N_: .34 * smoothstep(.45, -.35, N_[:, 2]))      # 朝下的金黄也别翻成灰绿
    face(m, body, style='bead', at=(0, -.20, .624), size=(.057, .080), gap=.102,
         iris=INK, pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=CREAM)
    paint_eyes(m, rim=INK, pupil=INK, crescent=None, dot=None, sclera=INK, shade=None, p=(0, 0), pr=(.7, .8), hi=(.24, .34, .27))
    q, n = surface_at(body, (0, -.1, .588), (0, -1, 0)); q = np.asarray(q)
    bk = beak(q + (0, .014, .008), dir=(0, -1, -.30), length=.074, w=.053, h=.044, hook=.12, lower=.80, col=BEAK[0], lower_col=BEAK[1], tris=300)
    side = [(.0, -.004), (.03, -.014), (.055, -.024), (.08, -.034)]

    def lip(ctx, col):                              # 嘴缝一条深线、近嘴根一个鼻孔
        P = ctx.pos; f = q[1] - P[:, 1]; z = P[:, 2] - q[2]
        d = np.abs(z - np.interp(f, [a for a, _ in side], [b for _, b in side])); e = np.hypot(np.abs(P[:, 0]) - .018, (z - .026) * 1.1)
        return mix(mix(col, INK, aa_mask(d - .0042, .0015)[:, None]), INK, (aa_mask(e - .0055, .0015) * (P[:, 1] < q[1] - .01))[:, None])
    bk.skin.layers.append(lip)
    bk = m.add(one_island(bk, ang=50)); bk.line = np.clip(.2 + smoothstep(-.8, .0, np.asarray(bk.n)[:, 2]), 0, .8); lit(bk, .22)

    # 冠羽是三片分开的叶子：正中最高的往后翻，前面一片矮的，后脑勺一片最小的
    def crest(name, at, pts, tris, thick, fc, inner):
        o = np.array(N(*at[1])); P = Puff([tuple(np.array(N(x, z)) - o) + tuple(k) for x, z, *k in pts], at=(at[0][0], at[0][1], o[1]), dir=(0, 0, 1), face=fc, thick=thick, rim=.013, puff_w=.05)
        L = [P.fill(GOLD, [tuple(np.array(N(x, z)) - o) for x, z in inner[0]], soft=.003), P.line(HONEY, [tuple(np.array(N(x, z)) - o) for x, z in inner[1]], .010)]
        return P, P.part(name, Skin(CREAM, *L), bone='ear.L', tris=tris)
    A, pa = crest('crest0', ((0, .005), (.488, .81)), [(.585, .770), (.578, .812), (.556, .852), (.515, .884), (.468, .912), (.440, .945), (.420, .988), (.394, .972), (.378, .925), (.386, .876), (.418, .840), (.452, .815), (.470, .770)],
                  230, .072, (-.62, -.78, .10), ([(.60, .76), (.585, .80), (.55, .852), (.50, .880), (.45, .905), (.428, .910), (.424, .880), (.445, .842), (.47, .80), (.47, .76)], [(.43, .858), (.47, .838), (.52, .826), (.56, .800)]))
    m.bone('ear.L', 'head', (0, -.02, .80), A.at(-.08, .17))
    m.add(pa)
    _, pb = crest('crest1', ((0, -.105), (.592, .828)), [(.606, .760), (.610, .815), (.592, .862), (.562, .898), (.524, .921), (.513, .900), (.530, .868), (.548, .835), (.560, .790), (.570, .750)],
                  130, .056, (-.40, -.90, .16), ([(.62, .75), (.605, .81), (.582, .850), (.556, .872), (.547, .866), (.556, .830), (.565, .75)], [(.585, .862), (.594, .82), (.590, .775)]))
    m.add(pb)
    _, pc = crest('crest2', ((0, .095), (.44, .80)), [(.505, .775), (.480, .822), (.430, .850), (.385, .868), (.345, .880), (.334, .852), (.352, .820), (.390, .800), (.430, .785), (.470, .750)],
                  110, .052, (-.80, -.60, .0), ([(.52, .76), (.47, .828), (.41, .850), (.372, .842), (.385, .812), (.44, .77)], [(.375, .835), (.41, .820), (.45, .800)]))
    m.add(pc)

    # 翅膀：前沿一条圆肩，下面两排错开的圆羽尖
    F0, HX = np.array([.182, -.118]), np.array([.430, .903])
    def wp(x, z, *k):                               # 画上近的那只翅膀 → 翅膀平面里的点
        s_, z_ = -(x - .374) / .965 / .861, N(0, z)[1] - .445
        return (-.628 * (s_ - .05) - .778 * z_, .778 * (s_ - .05) - .628 * z_, *k)
    base = F0 + HX * .05
    wing = Puff([wp(*p) for p in [(.395, .492), (.436, .455), (.445, .405), (.430, .350), (.398, .300), (.350, .268), (.302, .264), (.284, .284, 1),
                                 (.240, .262), (.196, .262), (.166, .284), (.186, .312, 1), (.180, .318), (.200, .352), (.232, .392), (.262, .430), (.300, .468), (.345, .494)]],
                at=(base[0], base[1], .445), dir=(.430 * .778, .903 * .778, -.628), face=(.903, -.430, .06), thick=.080, rim=.014, cup=-.05)
    ln = lambda pts, w=.0095, col='#7a431c': wing.line(col, [wp(*p) for p in pts], w)
    bird_wing(m, wing, Skin(GOLD, wing.fill(HONEY, [wp(*p) for p in [(.447, .47), (.452, .40), (.436, .34), (.40, .29), (.35, .26), (.29, .255), (.296, .285), (.345, .296), (.388, .330), (.414, .380), (.424, .430)]]),
                            wing.fill(HONEY, [wp(*p) for p in [(.28, .29), (.23, .258), (.16, .26), (.155, .285), (.20, .284), (.25, .300)]]),
                            wing.line('#ffe389', [wp(*p) for p in [(.255, .405), (.300, .458), (.350, .484), (.392, .484)]], .009),
                            ln([(.268, .418), (.246, .384), (.236, .360), (.262, .356), (.296, .378)]), ln([(.262, .356), (.250, .330), (.262, .312), (.300, .318), (.345, .352)]),
                            ln([(.300, .318), (.286, .290), (.292, .268)]), ln([(.186, .312), (.225, .325), (.252, .334)])), tris=330, wrist=.52)

    # 尾巴：三片圆头的羽毛从正中长出来，扇面斜着，斜前方和背后都看得见
    R0 = np.array([0., .262, N(0, .298)[1]]); H = np.array([-.450, .893, 0.]); fc = np.array([-.893, -.450, .0])
    tail = Clay(k=.02)
    for i, (dx, dz, L, w, off, tw) in enumerate([(-.390, .222, .470, .064, 0., 0), (-.235, .262, .350, .046, -.032, -10), (-.420, .052, .462, .062, .032, 10)]):
        d = unit(H * -dx + np.array([0, 0, dz])); f = unit(fc + .25 * math.sin(math.radians(tw)) * np.array([0, 0, 1.]))
        P = Puff(leaf((0, -.03), (0, L), .03 * (1 if i != 1 else -1), w, fat=.56, tip=.40), at=R0 + fc * off, dir=d, face=f, thick=.056, rim=.013)
        lx = lambda pts: [(x * w, y * L) for x, y in pts]
        m.add(P.part(f'tail{i}', Skin(CREAM, P.fill(GOLD, lx([(-1.4, -.1), (-1.4, .58), (-.50, .60), (-.12, .86), (.15, .70), (.55, .78), (1.4, .52), (1.4, -.1)]), soft=.003),
                                    P.fill(HONEY, lx([(-1.5, -.2), (-1.5, .30), (0, .42), (1.5, .24), (1.5, -.2)]), soft=.003), P.line('#8a4f22', [(0, .02), (.05 * w, .56 * L)], .0062)), bone='tail1', tris=150))

    m.add(bird_foot((.100, .060, 0), size=.100, r=.0205, leg_r=.0225, knee=(.110, .055, .15), toes=3, spread=40, yaw=16, back=True, col=FOOT, bone='leg.L', toe_bone='toe.L',
                    tris=216, island=True, name='foot.L'), both=True)
    for q_ in m.parts:                              # 脚是暖的浅棕，战斗灯光里别压成深褐
        if q_.name.startswith('foot'): lit(q_, .22)

    # 前扑：翅膀从肩头往两边抬开，整片都在身子外面，不往肚子里转
    def sweep(cw):
        if cw.name != 'attack': return
        for f in range(1, cw.span + 2):
            u = (f - 1) / cw.span; k = math.sin(math.pi * min(1., u / .92)) ** 1.3 if u < .92 else 0.
            for side, g in (('L', 1), ('R', -1)):
                cw.set(f, 'wing.' + side, rot=[(Z, -g * .42 * k), (Y, -g * (.62 * k + .22 * math.sin(math.pi * 2 * min(1., u / .92)) * k))], loc=(g * .035 * k, .02 * k, .01 * k))
                cw.set(f, 'wing.tip' + side, rot=[(Y, -g * .25 * k)])

    # 挨打往下一蹲的时候尾巴抬一点，最低那片羽毛别戳进地里
    def tail_up(cw):
        if cw.name == 'hit': bump(cw, 'tail1', X, [(0, 0), (.22, 9), (.5, 5), (1, 0)])

    clip_tweak(m, sweep)
    clip_tweak(m, tail_up)
    thin(m)
    return moves(m, {'fly': (18, True, fly), 'glide': (36, True, glide), 'land': (30, False, land)},
                 step={'fly': 1, 'glide': 4, 'land': 2})
