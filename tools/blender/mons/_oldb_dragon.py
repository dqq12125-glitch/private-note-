# 天响 / 天歌 重做时用的身子（下划线开头，all.js 不当怪兽）：同一副身子，姿势照原画重新量过。
# 胸口抬高，脖子细了、弯成 S；身子从胸口往后是一段平的背（座位），右边落下来，从胸前横着爬到左边，
# 立起一个看得穿的大圈，再从底下穿回右边，尾梢散成八九条长飘带。没改的零件（飘带、膜、领膜）还用 _mon32_dragon 里的。
import math
from mathutils import Quaternion, Vector
import numpy as np
from kit import *
from kit.base import Part
from kit.coil import _band_frame
from kit.parts import _tube_mesh, _wrap_part
from mons._swim44 import Coil, clips, X, Y, Z, ss, _settle, _key_at_bones, P
from mons._ride43 import tidy
from mons._mon32_wing import rework, clampd, prune, calm
from mons._mon32_dragon import (ribbon, Plane, fill2, line2, membrane, cord, pair, by_neck, frill, Whole, hang)
import mons._mon32_dragon as old
from mons._mon_oldb import low_z, lift

TH = math.radians(34)                                             # 原画是从左前方看的，转 34 度、俯 5 度
CS, SN, UP = math.cos(TH), math.sin(TH), math.sin(math.radians(5))


def D(xd, zd, y):
    """原画上的一点（横竖都按全高 = 1 量）+ 它在前后哪儿（y）→ 模型坐标"""
    x, d = 0., 0.
    for _ in range(12):                                          # d = 离得比中间远多少；相机在 4 米外，远的看着小一点，先放大回来
        k = 1 + d / 4.
        a, v = .17 + ((xd - .47) * 1.06 - .17) * k, .53 + (zd * 1.06 - .53) * k
        x = (a - SN * y) / CS
        d = CS * y - SN * x
    return (x, y, v - UP * d)


# 脖子：头 → 胸口。下巴往前探、喉咙往后收
NECK = [(0, -.142, .785, .054), (0, -.092, .715, .051), (0, -.058, .640, .053), (0, -.058, .565, .059),
        (0, -.066, .505, .071), (0, -.045, .452, .083)]
# 身子：胸口 → 平平的背（座位）→ 右边落下来 → 胸前横着往左爬 → 左边立起来的大圈 → 底下穿回右边。每行最后是肚皮朝哪
_C = [((0, -.045, .452), .083, (0, -.45, -.9)), ((0, .050, .415), .092, (0, 0, -1)), ((0, .175, .402), .099, (0, 0, -1)),
      ((0, .300, .404), .096, (0, 0, -1)), ((.020, .395, .462), .086, (.2, .1, -.95)),
      (D(.765, .540, .405), .077, (.50, .45, -.75)), (D(.800, .468, .320), .071, (.83, .50, -.30)),
      (D(.795, .398, .195), .067, (.83, .30, -.45)), (D(.752, .345, .055), .062, (.50, .10, -.85)),
      (D(.660, .330, -.080), .057, (.00, .35, -.93)), (D(.530, .365, -.180), .056, (-.25, .60, -.75)),
      (D(.420, .420, -.225), .055, (-.30, .70, -.65)), (D(.330, .475, -.210), .053, (-.35, .80, -.50)),
      (D(.250, .492, -.140), .050, (-.40, .85, -.35)), (D(.178, .448, -.070), .048, (-.45, .85, -.10)),
      (D(.150, .355, -.020), .047, (-.55, .83, .00)), (D(.178, .262, .010), .044, (-.50, .85, -.05)),
      (D(.255, .198, .030), .039, (-.45, .85, -.20)), (D(.365, .174, .045), .033, (-.40, .85, -.35)),
      (D(.480, .172, .055), .028, (-.30, .80, -.50)), (D(.555, .167, .060), .023, (-.20, .60, -.75)), (D(.605, .163, .065), .017, (0, .3, -1))]
COIL = [tuple(c) + (r,) for c, r, _ in _C]
SEAT = .46                                                        # 从胸口往后这么长一段是座位：不扭、不起伏


# ---------- 翅膀 ----------
WING_AT, WING_FACE = (.054, .030, .530), (.94, -.34, 0)
AX = WING_FACE


def on_wing(xd, zd):
    """原画上翅膀的一点落在翼面的哪儿（横、竖）"""
    u = np.linspace(0, .9, 901)
    best = None
    o, d = np.array(WING_AT), unit(np.array((-WING_FACE[1], WING_FACE[0], 0.)))
    for a in u:
        c = o + d * a
        g = D(xd, zd, c[1])
        e = abs(g[0] - c[0])
        if best is None or e < best[0]:
            best = (e, a, g[2] - o[2])
    return best[1], best[2]


ROOT, ELBOW, WRIST = (-.030, -.045), on_wing(.625, .690), on_wing(.700, .805)
TIPS = [on_wing(*q) for q in ((.992, .866), (.940, .766), (.872, .698), (.757, .642), (.650, .612))]
LEAD = [on_wing(*q) for q in ((.775, .822), (.880, .836))]
MIDS = [on_wing(*q) for q in ((.820, .782), (.790, .755), (.722, .720), (.655, .655))]
SHAPE = (ELBOW, WRIST, TIPS, LEAD, MIDS)
FOLD = [1., .80, .56, .28, 0.]                                      # 每根指骨跟着外半截转几成


def two_sided(part):
    """膜的两面各占一块贴图（平常是共用一块）：背面另起一份点，边上那圈小条还跟着正面"""
    n = len(part.v) // 2
    F = [list(f) for f in part.f]
    kind = [0 if max(f) < n else (1 if min(f) >= n else 2) for f in F]
    rim = sorted({i for f, k in zip(F, kind) if k == 2 for i in f if i >= n})
    new = {i: 2 * n + j for j, i in enumerate(rim)}
    part.f = [[new.get(i, i) for i in f] if k == 2 else f for f, k in zip(F, kind)]
    take = np.array(list(range(2 * n)) + rim)
    part.v, part.n = np.asarray(part.v)[take], np.asarray(part.n)[take]
    if part.uv is not None and len(part.uv) == 2 * n:
        part.uv = np.asarray(part.uv)[take]
    fl = np.array(part._flat, float)[take]
    fl[n:2 * n, 0] = 3. - fl[n:2 * n, 0]
    part._flat = fl
    if part.w:
        part.w = {b: np.asarray(a)[take] for b, a in part.w.items()}
    return part


def inner_side(pl, pal):
    def layer(ctx, cur):
        side = np.asarray(ctx.nrm, float) @ pl.M[:, 2]
        k = (1 - smoothstep(-.25, .05, side))[:, None]
        g = cur.mean(1, keepdims=True) / max(float(np.mean(rgb(pal['web']))), 1e-3)      # 膜上的明暗和描线留着，只换颜色
        return cur * (1 - k) + np.clip(rgb(pal['inner']) * np.clip(g, .3, 1.06), 0, 1) * k
    return layer


def wings(m, pal, bones=1., shape=None):
    """原画那样往后斜着立起来的一对：胳膊、四根指骨、中间绷的膜。bones = 骨头粗细几倍；
    shape = (肘, 腕, 五个指尖, 前沿两点, 指骨中间四点)，不给就是天响那对"""
    ELBOW, WRIST, TIPS, LEAD, MIDS = shape or SHAPE
    pl = Plane(WING_AT, (0, 0, 1), WING_FACE, cup=.05)
    q = lambda p: np.asarray(p, float)
    lead = [q(p) for p in (WRIST, LEAD[0], LEAD[1], TIPS[0])]
    rays = [lead, [q(WRIST), q(MIDS[0]), q(TIPS[1])], [q(WRIST), q(MIDS[1]), q(TIPS[2])],
            [q(WRIST), q(MIDS[2]), q(TIPS[3])], [q(ELBOW), q(MIDS[3]), q(TIPS[4])], [q(ROOT), q((-.005, -.030)), q((.022, -.018))]]
    mid, end = pl.at(*q(WRIST)), pl.at(*q(TIPS[0]))
    m.bone('wing.L', 'body', pl.at(*q((-.01, -.01))), mid, both=True)
    m.bone('wing.tipL', 'wing.L', mid, end)
    m.bone('wing.tipR', 'wing.R', mirror(mid), mirror(end))
    layers = []
    for i in range(5):                                             # 每一格靠上那根骨头的一半换个深浅，像原画两层色
        A_, B_ = [np.asarray(catmull(np.asarray(r), 12)) for r in (rays[i], rays[i + 1])]
        layers.append(fill2(pl, pal['web2'], np.vstack([A_, [A_[-1] * .60 + B_[-1] * .40 + (A_[0] - A_[-1]) * .10],
                                                        [A_[6] * .72 + B_[6] * .28]])))
    k_ = bones
    rad = [(.0095 * k_, .0034 * k_)] * 4
    for i in range(1, 5):
        layers.append(line2(pl, pal['wline'], rays[i], rad[i - 1][0] * .85 + .0050, rad[i - 1][1] + .0042, alpha=.85))
    arm = [q(ROOT), q((.030, .065)), q(ELBOW), q(WRIST)] + lead[1:]
    layers.append(line2(pl, pal['wline'], arm, .028 * k_, .0075, alpha=.85))
    if 'inner' in pal:                                             # 朝着身子那一面另一种颜色（天歌：外面珊瑚粉，里面灰白）
        layers.append(inner_side(pl, pal))
    part, wt = membrane('wing.L', pl, rays, Skin(pal['web'], *layers, shade=.05), bone='wing.L', w=FOLD + [0.], ns=5, nt=4,
                        scallop=[.17, .20, .24, .22, .10], bulge=.014)
    part.w = {'wing.L': (1 - wt).astype(np.float32), 'wing.tipL': wt.astype(np.float32)}
    pair(m, two_sided(part) if 'inner' in pal else part)

    def bone3(name, pts, r, share, segs, samples):
        """share(离手腕多远) → 跟着外半截几成"""
        p = cord(name, pl.at(*np.array(pts).T, np.full(len(pts), .001)), r, pal['bone'], bone='wing.L', segs=segs, samples=samples)
        x, y, _ = pl.local(p.v)
        t = np.clip(share(x, y), 0, 1).astype(np.float32)
        p.w = {'wing.L': 1 - t, 'wing.tipL': t}
        pair(m, p)
    d = unit(np.asarray(lead[1]) - lead[0])
    bone3('arm.L', arm, [r * k_ for r in (.027, .024, .0195, .0190, .0140, .0095)] + [.0025],
          lambda x, y: smoothstep(-.022, .030, (x - lead[0][0]) * d[0] + (y - lead[0][1]) * d[1]), 6, 14)
    for i in range(1, 5):
        r0, r1 = rad[i - 1]
        bone3('finger%d.L' % i, rays[i], [r0, (r0 + r1) / 2, r1], lambda x, y, k=FOLD[i]: np.full(len(x), k), 5, 5)


# ---------- 飘带 ----------

FRR = [(.590, .865, .030), (.640, .895, .070), (.725, .845, .110), (.800, .862, .150), (.880, .950, .190), (.995, .955, .220)]


def streamers(m, pal, coil):
    """一身的飘带，一条一条照原画描：领膜两角、胸口两侧、左边的大圈、尾梢一大把"""
    A, B, W_ = pal['rib'], pal['rib2'], pal['white']
    x, y, z = pal['corner']
    for s, k in ((1, 'L'), (-1, 'R')):
        c = np.array((s * x, y, z))
        m.bone('ear.' + k, 'head', c, c + (s * .06, .02, -.16))    # 跟头走：领膜上半截归头骨，挂在脖子上会脱开
    m.bone('fin.L', 'body', (.070, -.030, .480), (.300, .020, .47))  # 胸口右边那两条：飞起来往后甩
    tail = D(.575, .164, .060)
    m.bone('fin.back', coil.names[-1], tail, D(.80, .12, .07))       # 尾梢那一大把：慢半拍跟着飘
    dd = lambda pts: [D(*p) for p in pts]
    m.add(ribbon('rib_frl', [(-x + .012, y, z - .004)] + dd([(.232, .770, y - .010), (.255, .690, y - .020), (.258, .620, y - .030), (.205, .560, y - .035),
                             (.110, .540, y - .035), (.045, .480, y - .035), (.045, .385, y - .035)]), .046, A, B, bone='ear.R', n=22, twist=1.5))
    m.add(ribbon('rib_frr', [(x - .012, y, z - .004)] + dd([(a, b, y + c) for a, b, c in pal.get('frr', FRR)]), .046, A, B, bone='ear.L', n=22, twist=-.9))
    # 从领膜右角一直垂到胸前的白带，左边脖子旁一条白的、一条短的蓝的
    nk = [('rib_n1', [(.588, .812, y - .012), (.562, .710, y - .040), (.528, .600, -.160), (.512, .510, -.215), (.535, .430, -.262), (.580, .365, -.285)], .034, W_, B, .5),
          ('rib_n2', [(.384, .600, -.085), (.345, .530, -.170), (.324, .470, -.262), (.322, .410, -.290), (.355, .355, -.290)], .034, W_, B, -.5),
          ('rib_n3', [(.392, .560, -.090), (.384, .505, -.190), (.394, .455, -.275), (.440, .420, -.300)], .032, A, B, .4)]
    for name, pts, wid, f, b, tw in nk:
        p = ribbon(name, dd(pts), wid, f, b, bone='neck', n=13, twist=tw, face=(.4, -1, .1))
        if name == 'rib_n1':
            by_neck(p)
        m.add(p)

    def rid(name, pts, wid, front, back, at=None, n=18, fin=None, **kw):
        pts = [q if len(q) == 4 else D(*q) for q in pts]
        pts = [tuple(q[:3]) for q in pts]
        p = ribbon(name, pts, wid, front, back, n=n, **kw)
        u = p.uv[:, 0]
        if at == 'body':
            p.w = {'body': np.ones(len(p.v), np.float32)}
        else:
            coil.rigid(p, pts[0] if at is None else at)
        if fin == 'fin.tail':                                      # 这根骨头接在离它最近的那一节
            nm = max(p.w, key=lambda b: float(np.sum(p.w[b])))
            if not hasattr(coil, 'loop'):
                coil.loop = nm
                m.bone(fin, nm, pts[0], pts[2])
        if fin:                                                    # 根上跟身子，越往梢越跟着飘带自己的骨头
            t = smoothstep(.02, .22 if fin == 'fin.tail' else .45, u).astype(np.float32)
            p.w = {b: a * (1 - t) for b, a in p.w.items()}
            p.w[fin] = t
        m.add(p)
    rid('rib_r1', [(.515, .555, -.060), (.560, .490, -.090), (.650, .455, -.070), (.745, .468, -.020), (.830, .535, .040), (.920, .560, .100), (1.005, .490, .150)],
        .038, A, B, at='body', n=22, fin='fin.L', twist=.6)
    rid('rib_r2', [(.515, .510, -.070), (.560, .440, -.110), (.640, .398, -.100), (.725, .415, -.050), (.810, .478, .000), (.920, .478, .060)],
        .028, W_, B, at='body', n=20, fin='fin.L', twist=-.5)
    # 左边大圈外面：一条蓝的往下垂，两条白的从底下甩出来
    rid('rib_l1', [(.140, .410, -.085), (.075, .345, -.100), (.043, .250, -.110), (.055, .165, -.115), (.110, .118, -.120)], .044, A, B, n=14, twist=.6)
    rid('rib_l2', [(.140, .290, -.060), (.155, .200, -.090), (.210, .125, -.110), (.300, .072, -.120)], .032, W_, B, n=12, twist=.5)
    rid('rib_l3', [(.250, .168, .005), (.325, .125, -.070), (.390, .118, -.100), (.445, .088, -.110)], .032, W_, B, n=10, twist=-.6)
    fan = [([(.420, .158, .035), (.470, .062, .010), (.560, .020, -.010), (.660, .062, -.020), (.750, .035, -.030)], .042, A, B, .8),
           ([(.460, .155, .050), (.520, .085, .060), (.565, .058, .060), (.605, .072, .060)], .032, W_, B, .8),
           ([(.540, .172, .045), (.640, .132, .090), (.720, .145, .130), (.800, .195, .160), (.900, .190, .190)], .038, A, B, -.7),
           ([(.560, .150, .030), (.665, .165, .050), (.740, .218, .070), (.810, .205, .080)], .036, W_, B, .9),
           ([(.520, .180, .040), (.610, .158, .035), (.700, .130, .025), (.790, .152, .010), (.880, .122, -.010), (.950, .165, -.020), (1.055, .215, -.030)], .036, W_, B, -.8),
           ([(.572, .163, .058), (.660, .130, .030), (.740, .122, .010), (.840, .070, -.040), (.930, .065, -.080), (1.035, .135, -.110)], .042, A, B, .7),
           ([(.580, .150, .070), (.660, .118, .060), (.740, .080, .050), (.820, .050, .040), (.915, .098, .030)], .034, W_, A, -.9),
           ([(.560, .160, .080), (.620, .160, .160), (.680, .130, .230), (.760, .140, .290)], .036, A, B, .8),
           ([(.560, .150, .090), (.600, .120, .170), (.650, .090, .250), (.700, .100, .320)], .032, W_, A, -.7)]
    for i, (pts, wid, fr, bk, tw) in enumerate(fan):
        rid('rib_t%d' % i, pts, wid, fr, bk, at=tail, n=max(9, min(16, len(pts) * 2 + 3)), twist=tw, fin='fin.back')
    # 身子底下斜着露出来的两小片
    rid('rib_u1', [(.700, .290, .010), (.655, .262, .000), (.600, .248, -.005), (.545, .206, -.010)], .030, W_, B, at=D(.70, .33, -.03), n=10, twist=.6, fin='fin.tail')
    rid('rib_u2', [(.660, .290, .030), (.600, .265, .030), (.545, .256, .030), (.490, .246, .030)], .034, A, B, at=D(.70, .33, -.03), n=10, twist=-.5, fin='fin.tail')


def crest(m, pal, coil, path, n=8):
    """座位后面背脊上一排小白鳍（原画翅膀根后面那排，挪到座位后面，坐的地方空出来）"""
    for i in range(n):
        s = SEAT - .02 + i * .044
        f = s / path.L
        at, nn = path.surf(f, (0, 0, 1), .80)
        at, nn = np.asarray(at, float), np.asarray(nn, float)
        t = np.asarray(path.tan(f), float)
        h = (.022, .030, .035, .037, .035, .030, .024, .017)[i]
        sd = unit(np.cross(t, nn))
        top = at + nn * h + t * .046                               # 往后倒的小尖片：前面圆圆地起来，一片压着一片
        V = np.array([at - t * .024 - nn * .010, at + sd * .011 - nn * .008, at + t * .030 - nn * .010, at - sd * .011 - nn * .008,
                      at + nn * h * .72 + t * .004, top])
        F = [[0, 1, 4], [1, 5, 4], [1, 2, 5], [2, 3, 5], [3, 4, 5], [3, 0, 4]]
        p = Part('crest%d' % i, V, F, skin=Skin(pal['white'], shade=0), bone='body', sharp=30, line=.7)
        coil.rigid(p, at)
        m.add(p)


# ---------- 身子 ----------

def _marks(q):
    """每个控制点在中线上的位置（弧长比例）和那里肚皮的朝向"""
    fs = np.linspace(0, 1, 1200)
    C = q.at(fs)
    return [(float(fs[np.argmin(((C - np.array(c)) ** 2).sum(1))]), d) for c, _, d in _C]


def _dirs(q, fn):
    neck = [(0, (0, -1, -.25)), (fn * .6, (0, -1, 0)), (fn * .92, (0, -.85, -.50))]
    return neck + [(fn + (1 - fn) * f, d) for f, d in _marks(q)[1:]]


WID = lambda fn: [(0, 56), (fn * .30, 60), (fn * .75, 70), (fn * 1.05, 66), (fn + (1 - fn) * .30, 66), (fn + (1 - fn) * .44, 100), (fn + (1 - fn) * .56, 108), (1, 104)]


def body_paint(pal, w, fn, dirs, prims, belly_col):
    """整条身子的花纹：肚皮（belly_col(s, 横着离正中多远, s 米) 给颜色）、两侧白边带细线、一节一节的缝。
    w = Whole；fn = 脖子占到哪（弧长比例）"""
    wid = WID(fn)
    # 缝：脖子上几道（正面往下弯成浅浅的 V），身子上一圈一圈
    neck_s = [fn * w.L * k for k in (.30, .46, .62, .78, .94)]
    coil_s = list(np.linspace(fn + .03, .95, 22) * w.L)

    def layer(ctx, cur):
        f, ang, side, dist = _band_frame(ctx, w, dirs)
        half = np.radians(interp_keys(wid, f)[:, 0])
        rr = w.rad(f)
        s_ = f * w.L
        sd = (ang - half) * rr
        on = np.ones(len(f)) if ctx.prim is None else np.isin(ctx.prim, prims).astype(float)
        on = on * (dist < rr * 1.9)
        aa = lambda d, soft=.0022: (1 - smoothstep(-soft, soft, d)) * on
        out = cur
        seam = rgb(pal['seam'])
        belly = belly_col(s_, ang * rr * side, half * rr)
        k = aa(sd)
        out = out * (1 - k[:, None]) + belly * k[:, None]
        neck = s_ < fn * w.L
        d = np.full(len(f), 9.)
        for sk in neck_s:
            d = np.minimum(d, np.where(neck, np.abs(s_ - sk - .026 * np.clip(1 - ang / half, 0, 1) ** 1.25), 9.))
        for sk in coil_s:
            d = np.minimum(d, np.abs(s_ - sk))
        k = aa(d - np.where(neck, .0013 if prims is None else .0019, .0019), .0011) * np.where(neck, .6, .8)
        out = out * (1 - k[:, None]) + seam * k[:, None]
        k = aa(np.abs(ang * rr) - .0013, .0011) * (neck & (s_ > fn * w.L * .16)) * .9          # 脖子正中一道竖线
        out = out * (1 - k[:, None]) + seam * k[:, None]
        # 两侧的白边：一条鼓鼓的白带，两边各一道细线（身子细的地方跟着窄）
        t = np.clip(rr / .060, .62, 1.)
        k = aa(np.abs(sd - .0075 * t) - .0096 * t, .0012) * .75
        out = out * (1 - k[:, None]) + rgb(pal['eline']) * k[:, None]
        k = aa(np.abs(sd - .0075 * t) - .0072 * t, .0014)
        return out * (1 - k[:, None]) + rgb(pal['edge']) * k[:, None]
    return layer


def body_part(m, pal, belly_fn, tris=1610):
    """脖子 + 盘着的身子（头是另外一块）。返回 (身子, 脖子中线, 身子中线, 盘身骨头)"""
    p, q, w = Path(NECK, n=70), Path(COIL, n=300), Whole(NECK[:-1] + COIL, n=340)
    fn = float(w.f[np.argmin(((w.C - np.array(COIL[0][:3])) ** 2).sum(1))])
    dirs = _dirs(q, fn)
    coil = Coil(m, q, n=11, f0=(SEAT - .05) / q.L, c=2.2, belly=_marks(q))      # 座位那段整块跟身子，骨头从座位后面才开始
    c = Clay(k=.022)
    p.tube(c, bones=p.split([(0, 'head'), (.22, 'neck'), (.55, 'spine2'), (.82, 'body')]), name='neck')
    q.tube(c, bone='body', n=84, name='coil')
    paint = belly_fn(w, fn)
    body = m.add(c.build('body', Skin(pal['main'], body_paint(pal, w, fn, dirs, [c.prim_id('coil'), c.prim_id('neck')], paint), shade=.10),
                         tris=tris, face=False, voxel=.0078))
    V = np.asarray(body.v, float)

    def near_d(path):
        C, R = path.C, path.R
        d = np.linalg.norm(V[:, None, :] - C[None], axis=2)
        k = d.argmin(1)
        return d[np.arange(len(V)), k] / R[k]
    coil.weigh(body, mask=smoothstep(-.25, .25, near_d(p) - near_d(q)))
    bib(m, pal, body, w, fn, dirs, paint)
    old.shoulder(m, pal, c=(.050, .022, .490), r=(.050, .062, .060), n=11, k=7)
    return body, p, q, coil


def bib(m, pal, body, w, fn, dirs, paint, rows=16, cols=8):
    """脖子正面单独贴一层：花纹跟身子是同一套，只是织得整整齐齐、贴图密得多，声波纹和甲片缝才清楚"""
    from mathutils.bvhtree import BVHTree
    V = np.asarray(body.v, float)
    tree = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in f) for f in body.f])
    P_, UV = [], []
    for f in np.linspace(fn * .13, fn * 1.02, rows):
        C = np.array([np.interp(f, w.f, w.C[:, k]) for k in range(3)])
        T = unit(np.array([np.interp(f, w.f, w.T[:, k]) for k in range(3)]))
        rr = float(w.rad(np.array([f]))[0])
        D_ = np.array(interp_keys(dirs, np.array([f]))[0], float)
        D_ = unit(D_ - T * (T @ D_))
        side = np.cross(T, D_)
        half = math.radians(float(interp_keys(WID(fn), np.array([f]))[0, 0])) + .0175 / rr      # 连两侧的白边一起盖住
        for a in np.linspace(-half, half, cols + 1):
            d = D_ * math.cos(a) + side * math.sin(a)
            hit = tree.ray_cast(Vector(C), Vector(d), rr * 1.6)[0]
            q = np.array(hit) if hit is not None else C + d * rr
            rim = abs(a) > half * .98
            P_.append(q + d * (-.0010 if rim else .0028))
            UV.append((a * rr, -f * w.L))
    P_ = np.array(P_)
    F = []
    for i in range(rows - 1):
        for j in range(cols):
            a, b = i * (cols + 1) + j, (i + 1) * (cols + 1) + j
            F.append([a, b, b + 1, a + 1])
    G_ = np.array(F)
    if np.cross(P_[G_[:, 2]] - P_[G_[:, 0]], P_[G_[:, 3]] - P_[G_[:, 1]])[:, 1].sum() > 0:      # 看整片朝哪，不只看一格
        F = [k[::-1] for k in F]
    nrm = np.zeros_like(P_)
    for k in F:
        a = np.cross(P_[k[2]] - P_[k[0]], P_[k[3]] - P_[k[1]])
        for v in k:
            nrm[v] += a
    part = Part('bib', P_, F, skin=Skin(pal['main'], body_paint(pal, w, fn, dirs, None, paint), shade=.06), bone='neck', n=unit(nrm), line=0)
    part._flat = np.array(UV, float)
    # 骨头份量照抄身子上最近的几个点
    d2 = ((P_[:, None, :] - V[None]) ** 2).sum(2)
    k = np.argsort(d2, 1)[:, :5]
    g = 1 / (np.take_along_axis(d2, k, 1) + 1e-6)
    g /= g.sum(1, keepdims=True)
    part.w = {b: (np.asarray(a)[k] * g).sum(1).astype(np.float32) for b, a in body.w.items()}
    return m.add(part)


def skeleton(m):
    m.bone('body', None, (0, -.045, .36), (0, -.055, .47))
    m.bone('spine2', 'body', (0, -.066, .495), (0, -.058, .58))
    m.bone('neck', 'spine2', (0, -.058, .58), (0, -.088, .71))
    m.bone('head', 'neck', (0, -.095, .72), (0, -.150, .88))


# ---------- 动作 ----------

def uncoil(p, coil, q, yaw1, z1, h0=None):
    """盘着 → 拉长走了 q 成：每一节的朝向和高度各自从盘着慢慢挪过去，一路贴着地展开，不会半路竖起来。
    yaw1(s) = 拉长以后朝哪，z1(s, 半径) = 拉长以后中心多高"""
    y0 = np.unwrap(coil.yaw0)
    prev, done = Quaternion(), {}
    h = float(coil.P[0][2]) if h0 is None else h0
    for i, nm in enumerate(coil.names):
        L = float(coil.len[i])
        end = coil.s[i] + L / 2
        want = float(coil.P[i + 1][2]) * (1 - q) + float(z1(end, coil.rad[i])) * q
        lim = .995 - .195 * q
        dz = max(-lim * L, min(lim * L, want - h))
        h += dz
        R1 = Quaternion((0, 0, 1), -float(y0[i] * (1 - q) + yaw1(coil.s[i]) * q)) @ Quaternion((1, 0, 0), math.asin(dz / L))
        R0 = Quaternion((0, 0, 1), -float(y0[i])) @ Quaternion((1, 0, 0), float(coil.pit0[i]))
        W = R1 @ R0.inverted() @ Quaternion(tuple(float(x) for x in coil.T0[i]), float(coil.roll[i]) * q)
        ax, an = (prev.inverted() @ W).to_axis_angle()
        p.rad(nm, (tuple(ax), an))
        prev = done[nm] = W
    return done


def swing(cw, bone, chain, rot, u0, u1):
    """不管上面一串骨头转到哪，这根骨头到 u1 的时候在世界里转成 rot = (轴, 度)"""
    info = cw.info
    R = lambda b: info._inv3[b].to_quaternion() if hasattr(info._inv3[b], 'to_quaternion') else info._inv3[b]
    goal = Quaternion(rot[0], math.radians(rot[1]))
    cw._data.pop(bone, None)
    for f in range(1, cw.span + 2):
        t = Quaternion()
        for b in chain:
            d = cw._data.get(b, {})
            if f in d:
                t = t @ (R(b).inverted() @ Quaternion(d[f]['q']) @ R(b))
        want = t.slerp(goal, ss(((f - 1) / cw.span - u0) / (u1 - u0)))
        ax, ang = (t.inverted() @ want).to_axis_angle()
        cw.set(f, bone, rot=[(tuple(ax), ang)])


def moves(m, coil):
    """动作：游（贴地）、飞、滑翔、收翅、背人停着、趴下让人上。坐的那一段（从胸口往后 SEAT）不扭不起伏。"""
    coil_anim(m, pegs=(), side=-1, drop=(92, 44, 4), clips=('idle', 'walk', 'attack', 'cast', 'hit', 'happy'))
    total, z0 = float(coil.s[-1]), float(coil.P[0][2])
    soft = lambda s: ss((s + .06) / .42)
    lam = total / 2.                                                  # 座位后面正好两个波

    def body(p, ph, yaw=46., vert=.0, low=None, q=1., waves=1., tip=None):
        """yaw = 左右摆多少度；vert = 上下起伏多少米；low = 尾巴放到多高（不给就和胸口一样高）；ph = 波走到哪了"""
        k = 2 * math.pi * waves / lam
        ph = 0. if ph is None else ph
        tip = (.06 if low is None else .035) if tip is None else tip
        ya = lambda s: math.radians(yaw) * soft(s) * (1 + .22 * s / total) * math.sin(ph - s * k)

        def z(s, r):
            base = z0 if low is None else z0 + (low + r - z0) * ss((s + .05) / .70)
            return base + vert * soft(s) * math.sin(ph - s * k + 1.9) + tip * ss((s - total + .45) / .45)
        done = uncoil(p, coil, q, ya, z)
        if low is None:
            return None
        # 贴着地的时候，尾梢那把飘带在世界里往后拖、翻平一点，再微微翘起来：不管尾巴怎么弯都不插进地里
        dg = math.radians
        flat = Quaternion((0, 0, 1), -float(ya(total))) @ Quaternion((1, 0, 0), dg(14)) @ Quaternion((0, 0, 1), dg(90)) @ Quaternion((1, 0, 0), dg(100))
        i = coil.names.index(coil.loop)                            # 肚子底下那两小片也是：贴着身子往后拖，不垂到地里
        side = Quaternion((0, 0, 1), -float(ya(coil.s[i]))) @ Quaternion((1, 0, 0), dg(34)) @ Quaternion((0, 0, 1), dg(-90))
        ax, an = (done[coil.loop].inverted() @ Quaternion().slerp(side, q)).to_axis_angle()
        p.rad('fin.tail', (tuple(ax), an))
        return done[coil.names[-1]].inverted() @ Quaternion().slerp(flat, ss(q / .84))

    def neck(p, q, nod=0.):
        L = 14 * q
        p('spine2', (X, L * .7 + nod))
        p('neck', (X, L * .5))
        p('head', (X, -L * 1.2 - nod))

    def wing(p, rise, sweep, bend, q=1., curl=0.):
        """翅膀放平张开：先转正、把翼面放平、再往后掠，最后抬起 rise 度；bend = 外半截再抬几度，curl = 指骨往回收几度"""
        for s, k in ((1, 'L'), (-1, 'R')):
            p('wing.' + k, (Z, -s * 70 * q), (X, 78 * q), (Z, s * sweep * q), (Y, -s * rise * q))
            p('wing.tip' + k, ((AX[0] * s, AX[1], 0), -s * curl), (Z, s * bend))

    def tuft(p, lie, a=0., b=0.):
        """尾梢那把飘带：先转成 lie，再左右晃 a 度、上下晃 b 度"""
        w = Quaternion((0, 0, 1), math.radians(a)) @ Quaternion((1, 0, 0), math.radians(b))
        ax, an = ((lie @ w) if lie is not None else w).to_axis_angle()
        p.rad('fin.back', (tuple(ax), an))

    def side_rib(p, yaw, wave, t, lie=None):
        """右边两条、尾梢一把飘带：往后甩 yaw 度，慢半拍晃"""
        p('fin.L', (Z, yaw + wave * math.sin(t - 1.4)), (X, .5 * wave * math.sin(t - .4)))
        tuft(p, lie, 1.5 * wave * math.sin(t - 2.4), wave * math.sin(t - 1.6))

    def trail(p, deg, wave=0.):
        for s, k in ((1, 'L'), (-1, 'R')):
            p('ear.' + k, (X, deg + wave), (Y, s * 8))

    def fold(p, q, wob=0.):
        """收翅：整片贴到身侧，四根指骨绕手腕像扇子一样并起来（不缩小、不对折，所以轮廓还是顺的）"""
        for s, k in ((1, 'L'), (-1, 'R')):
            a = (AX[0] * s, AX[1], 0)
            p('wing.' + k, (a, s * 26 * q), (Z, s * (10 + 1.5 * wob) * q), (Y, s * 8 * q))
            p('wing.tip' + k, (a, -s * 58 * q))

    def run(p, u):
        t = 2 * math.pi * u
        lie = body(p, t, 54, low=.05)
        neck(p, 1., 2.5 * math.sin(2 * t))
        fold(p, 1., math.sin(t))
        side_rib(p, 34, 9, t, lie)

    def fly(p, u):
        t = 2 * math.pi * u
        body(p, t, 62, vert=.16)                                  # 只有座位后面那一段摆，上下左右各两个波
        neck(p, 1.15, 3 * math.sin(t))
        wing(p, 8 + 30 * math.sin(t), 22 + 5 * math.cos(t), 24 * math.sin(t - 1.), curl=6 + 6 * math.cos(t))
        trail(p, 40, 10 * math.sin(t - 1.2))
        side_rib(p, 50, 11, t)

    def glide(p, u):
        t = 2 * math.pi * u
        body(p, t, 63, vert=.15)
        neck(p, 1.1, 1.2 * math.sin(t))
        wing(p, 12 + 2.5 * math.sin(t), 20, 3 + 4 * math.sin(t - .9), curl=2)
        trail(p, 44, 5 * math.sin(2 * t))
        side_rib(p, 50, 7, t)

    def swim(p, u):
        t = 2 * math.pi * u
        body(p, t, 73, vert=.06)
        neck(p, .55, 2 * math.sin(t))
        fold(p, 1., math.sin(t))
        side_rib(p, 34, 9, t)

    def tuck(p, u):
        t = 2 * math.pi * u
        fold(p, 1., math.sin(t))
        p('head', (X, 2 * math.sin(t)))

    def carry(p, u):
        t = 2 * math.pi * u
        lie = body(p, .35 * math.sin(t), 44, low=.03)
        neck(p, .8, 1.6 * math.sin(t))
        wing(p, 20 + 2 * math.sin(t), 40, 0, q=.55, curl=14)
        side_rib(p, 30, 4, t, lie)

    DROP = .270                                                    # 趴下去这么多，肚子快贴到地，背只有膝盖高

    def kneel(p, u):
        q = ss(u / .9)
        p('root', loc=(0, 0, -DROP * q))
        lie = body(p, None, 44, low=DROP + .03, q=q)
        neck(p, .8 * q)
        wing(p, 34, 40, 0, q=.55 * q, curl=14 * q)
        p('fin.L', (Z, 30 * q), (X, -14 * q))
        tuft(p, lie)

    bob = lambda h, a: (lambda u: h + a * math.sin(2 * math.pi * u))
    table = {'swim': (42, True, 8, swim, bob(.0, 0.)),
             'fly': (30, True, 10, fly, bob(.27, .03)),
             'glide': (60, True, 6, glide, bob(.27, .018)),
             'tuck': (36, True, 4, tuck, 0.),
             'carry': (60, True, 4, carry, 0.),
             'kneel': (24, False, 8, kneel, 0.)}

    def ripple(cw, deg, turns=1):
        """站着、走着：一道小波浪从胸口往尾巴传（相邻两节的差才写进关键帧）"""
        n = len(coil.names)
        use = [i for i in range(n) if i % 3 == 1 and i > 1]                  # 隔两节动一节就够顺了，省下来的字节给贴图
        yaw = lambda i, f: 0. if i is None else (deg + .6 * deg * i / (n - 1)) * min(1., i / 2.) * math.sin(2 * math.pi * turns * (f - 1) / cw.span - .75 * i)
        for f in range(1, cw.span + 2):
            for h, i in zip([None] + use, use):
                cw.set(f, coil.names[i], rot=[(Z, math.radians(yaw(i, f) - yaw(h, f)))])

    def fix(cw):
        if cw.name != 'run':
            for b in coil.names:
                cw._data.pop(b, None)
            cw._data.pop('fin.tail', None)
            if cw.name in ('walk', 'idle'):
                ripple(cw, 4.5 if cw.name == 'walk' else 1.6)
            if cw.name != 'faint':
                calm(cw, 'fin.back', .5)                               # 尾梢那把飘带贴着地，晃小一点免得插进去
            wing_, tips = ('wing.L', 'wing.R'), ('wing.tipL', 'wing.tipR')
            if cw.name == 'attack':                                    # 往下扑别扫过盘着的身子
                rework(cw, wing_, lambda k, y, z, x, f: (clampd(y, -30, 12), z, x))
                rework(cw, tips, lambda k, y, z, x, f: (clampd(y, -14, 8), z, x))
            elif cw.name == 'cast':                                    # 抬太高翅根会陷进脖子
                rework(cw, wing_, lambda k, y, z, x, f: (clampd(y, -20, 14), z, x))
                rework(cw, tips, lambda k, y, z, x, f: (clampd(y, -16, 8), z, x))
            elif cw.name == 'happy':
                rework(cw, wing_, lambda k, y, z, x, f: (clampd(y, -24, 14), z, x))
            elif cw.name == 'faint':
                cw._data.pop('fin.L', None)
                cw._data.pop('fin.back', None)
                # 身子松开、一圈圈落到地上：胸口贴地，盘着的那圈往后摊开
                for b in ('root', 'body'):
                    R = cw.info._inv3[b]
                    for f, rec in cw._data.get(b, {}).items():
                        v = R.inverted() @ Vector(rec['l'])
                        v.z = min(v.z, 0.)
                        if b == 'root':
                            v.z -= .310 * ss((f - 1) / cw.span / .62)
                        rec['l'] = tuple(R @ v)
                for f in range(1, cw.span + 2):
                    q = ss((f - 1) / cw.span / .70)
                    lie = body(P(cw, f), None, 66, low=.310 + .012, q=.86 * q, tip=.05)
                    tuft(P(cw, f), lie)
                # 头歪下去了，领膜角上的飘带别竖在天上；低的那边整条往外甩平，不插进地里
                up = ('root', 'body', 'spine2', 'neck', 'head')
                hang(cw, 'ear.L', up, .85)
                swing(cw, 'ear.R', up, (Y, 78), .15, .70)
                dz = low_z(cw)
                for f in dz or {}:
                    if dz[f] < .001:
                        lift(cw, f, .001 - dz[f])
            for d in [cw._data.get('spine2', {})]:                    # 一节脖子的压扁远看分不出来，省掉
                for r in d.values():
                    r['s'] = (1., 1., 1.)
            prune(cw)
            tidy(cw, **({'tol': (.0025, .0040, .0080)} if cw.name == 'faint' else {'tol': (.006, .014, .014)}))
            return
        cw._data = {b: d for b, d in cw._data.items() if b.startswith(('lid.', 'prop.'))}
        keys = sorted({1 + int(round(cw.span * i / 6)) for i in range(7)})
        for f in range(1, cw.span + 2):
            run(P(cw, f), (f - 1) / cw.span)
        _settle(cw, keys, lambda u: 0.)
        _key_at_bones(cw, keys)
    return clips(m, table, fix=fix)
