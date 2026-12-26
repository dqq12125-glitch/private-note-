# 天响 / 天歌 这一家的长飘带龙（下划线开头，all.js 不当怪兽）：同一副身子和姿势，配色和脑袋各做各的。
# 盘着的长身子、脖子后面风筝一样的领膜、一对白骨蝠翼、一身飘带。翅膀后面那段背是平的、干净的，给人骑。
import math
from mathutils import Quaternion, Vector
import numpy as np
from kit import *
from kit.base import Part
from kit.coil import _band_frame
from kit.paint import _sd_poly2d
from kit.parts import _tube_mesh, _wrap_part
from mons._swim44 import Coil, clips, X, Y, Z, ss, _settle, _key_at, _key_at_bones, P
from mons._ride43 import tidy
from mons._mon32_wing import rework, clampd, prune, calm

# 脖子：头 → 胸口（y 往后为正）
NECK = [(0, -.135, .765, .060), (0, -.085, .665, .060), (0, -.085, .555, .066), (0, -.135, .450, .078),
        (0, -.135, .370, .095), (0, -.075, .318, .112)]
# 身子：胸口 → 一段直直平平的背（座位）→ 往右后绕一圈 → 从底下穿回左前 → 左边再绕一圈 → 尾尖收在右后
COIL = [(0, -.085, .318, .112), (0, .045, .310, .118), (0, .175, .310, .116), (0, .285, .305, .104),
        (.095, .385, .298, .090), (.265, .385, .305, .080), (.385, .255, .285, .073), (.355, .075, .228, .068),
        (.175, -.015, .128, .058), (-.055, -.070, .114, .054), (-.265, -.085, .180, .057), (-.425, .025, .250, .052),
        (-.455, .195, .190, .047), (-.335, .305, .105, .042), (-.115, .335, .085, .036), (.115, .290, .085, .028),
        (.290, .215, .105, .012)]


def ribbon(name, pts, w, front, back, bone='body', n=22, face=(0, -1, .15), thick=.005, twist=.5, cut=.75):
    """一条飘带：沿 pts 顺顺地弯，宽 w；朝 face 的一面是 front 色、另一面 back 色；
    twist = 从头到梢慢慢拧过去多少弧度（两种颜色都露得出来）；梢头剪成燕尾，cut = 燕尾多深（几个宽）"""
    C = catmull(np.asarray(pts, float), n * 6)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
    C = np.stack([np.interp(np.linspace(0, s[-1], n), s, C[:, k]) for k in range(3)], 1)      # 每一截一样长，弯的地方不起硬角
    T = unit(np.gradient(C, axis=0))
    f0 = unit(np.asarray(face, float))
    N = [unit(f0 - T[0] * (T[0] @ f0))]
    for i in range(1, n):                                         # 顺着传下去，不会忽然翻个面
        v = N[-1] - T[i] * (T[i] @ N[-1])
        want = f0 - T[i] * (T[i] @ f0)
        N.append(unit(unit(v) + .10 * want))
    V, UV, NR, F = [], [], [], []

    def ring(c, sd, nr, half, u):
        h = nr * thick / 2
        for x, y, v in ((-1, 1, .07), (1, 1, .43), (1, -1, .57), (-1, -1, .93)):
            V.append(c + sd * half * x + h * y)
            UV.append((u, v))
            NR.append(unit(nr * y + sd * x * .35))
    for i in range(n):
        u = i / (n - 1)
        a = twist * (u - .15)
        sd, nr = np.cross(N[i], T[i]), N[i]
        sd, nr = sd * math.cos(a) + nr * math.sin(a), nr * math.cos(a) - sd * math.sin(a)
        half = w / 2 * (.50 + .50 * float(smoothstep(0, .30, u))) * (1 - .16 * float(smoothstep(.5, 1., u)))
        ring(C[i], sd, nr, half, u)
    for i in range(n - 1):
        a, b = i * 4, (i + 1) * 4
        for k in range(4):
            j = (k + 1) % 4
            F.append([a + k, b + k, b + j, a + j])
    F.append([0, 1, 2, 3])
    # 燕尾：中间缩在里面，两边各伸出去一个尖
    for k in range(4):
        NR[k] = unit(NR[k] - T[0] * .5)
    e = (n - 1) * 4
    h = nr * thick / 2
    k0 = len(V)
    for y, v in ((1, .25), (-1, .75)):                            # 豁口最里面的点
        V.append(C[-1] + h * y); UV.append((1, v)); NR.append(nr * y)
    for x, d in ((-1, cut), (1, cut * .72)):
        V.append(C[-1] + sd * half * x * 1.04 + T[-1] * w * d)
        UV.append((1, .25 if x < 0 else .43)); NR.append(unit(T[-1] + sd * x * .2))
    F += [[e, k0 + 2, k0], [k0, k0 + 3, e + 1], [k0 + 1, k0 + 2, e + 3], [e + 2, k0 + 3, k0 + 1],
          [e + 3, k0 + 2, e], [e + 1, k0 + 3, e + 2], [k0, k0 + 2, k0 + 1], [k0 + 1, k0 + 3, k0]]
    V = np.array(V)
    vol, c = 0., V.mean(0)
    for q in F[:(n - 1) * 4]:                                     # 面朝外：按体积的正负决定要不要翻
        for t in range(1, len(q) - 1):
            vol += np.dot(V[q[0]] - c, np.cross(V[q[t]] - c, V[q[t + 1]] - c))
    if vol < 0:
        F = [q[::-1] for q in F]
    p = Part(name, V, F, skin=Skin(front), bone=bone, uv=np.array(UV, float), n=np.array(NR, float), line=.75)
    # 贴图只要横过来的一条：正面色 | 反面色，靠边各压一道淡影
    img = np.zeros((4, 32, 4), np.uint8)
    for k in range(32):
        x = (k + .5) / 32
        col = rgb(front if x < .5 else back)
        g = abs((x % .5) / .5 - .5) * 2
        img[:, k, :3] = np.clip(np.round(col * (1 - .10 * max(0., g - .45)) * 255), 0, 255)
    img[..., 3] = 255
    p.img, p.img_uv = img, np.stack([p.uv[:, 1], .15 + .7 * p.uv[:, 0]], 1)
    return p


class Plane:
    """一片膜自己的平面坐标：x 横着往外、y 往上、z 朝正面；cup = 往外越走越往正面兜"""

    def __init__(self, at, dir, face, cup=0.):
        self.o = np.asarray(at, float)
        Y_ = unit(np.asarray(dir, float))
        Z_ = np.asarray(face, float)
        Z_ = unit(Z_ - Y_ * (Z_ @ Y_))
        self.M = np.stack([np.cross(Y_, Z_), Y_, Z_], 1)
        self.cup = cup

    def at(self, x, y, z=0.):
        q = np.stack([np.asarray(x, float), np.asarray(y, float), np.asarray(z, float) + self.cup * np.asarray(x, float) ** 2], -1)
        return self.o + q @ self.M.T

    def local(self, P):
        q = (np.asarray(P, float) - self.o) @ self.M
        return q[..., 0], q[..., 1], q[..., 2] - self.cup * q[..., 0] ** 2


def fill2(pl, col, poly, alpha=1., soft=.0025):
    """膜上的一块颜色（poly 是平面坐标）"""
    Q = np.asarray(poly, np.float32)

    def layer(ctx, cur):
        x, y, _ = pl.local(ctx.pos)
        d = _sd_poly2d(x.astype(np.float32), y.astype(np.float32), Q)
        k = (1 - smoothstep(-soft, soft, d)) * alpha
        return cur * (1 - k[:, None]) + rgb(col) * k[:, None]
    return layer


def line2(pl, col, pts, w0, w1, alpha=1., soft=.0016):
    """膜上贴着骨架的一道细线：从根到梢，半宽 w0 → w1"""
    C = catmull(np.asarray(pts, float), 24) if len(pts) > 2 else np.linspace(pts[0], pts[-1], 24)

    def layer(ctx, cur):
        x, y, _ = pl.local(ctx.pos)
        P_ = np.stack([x, y], 1)
        best, bu = np.full(len(P_), 9.), np.zeros(len(P_))
        for i in range(len(C) - 1):
            e = C[i + 1] - C[i]
            t = np.clip(((P_ - C[i]) @ e) / max(e @ e, 1e-12), 0, 1)
            d = np.linalg.norm(P_ - C[i] - t[:, None] * e, axis=1)
            m = d < best
            best[m], bu[m] = d[m], (i + t[m]) / (len(C) - 1)
        k = (1 - smoothstep(-soft, soft, best - (w0 + (w1 - w0) * bu))) * alpha
        return cur * (1 - k[:, None]) + rgb(col) * k[:, None]
    return layer


def membrane(name, pl, rays, skin, bone='body', w=None, ns=5, nt=4, scallop=.0, bulge=.0, thick=.007):
    """几根撑条之间绷着的膜：rays = [平面里的曲线（根 → 梢）, …]，相邻两根之间是一格，外沿往里兜 scallop（可以一格一个数），
    膜往背面鼓 bulge。直接织出来的网格，边是顺的。w = 每根撑条跟指尖骨头的份量，不给就整片跟 bone。返回 (零件, 每个点的份量)"""
    R = [np.asarray(catmull(np.asarray(r, float), 40) if len(r) > 2 else np.linspace(r[0], r[-1], 40)) for r in rays]
    sc = [scallop] * (len(R) - 1) if np.ndim(scallop) == 0 else list(scallop)
    w = [0.] * len(R) if w is None else list(w)
    keep, X_, Wt, F, key = [], [], [], [], {}

    def vid(x, y, z, a, edge):
        k = (round(x, 5), round(y, 5))
        if k not in key:
            key[k] = len(X_)
            X_.append((x, y, z)); Wt.append(a); keep.append(edge)
        return key[k]
    border = []
    for i in range(len(R) - 1):
        ids = []
        for j in range(ns + 1):
            row = []
            for t in np.linspace(0, 1, nt + 1):
                s = j / ns * (1 - sc[i] * 4 * t * (1 - t))
                q = [np.array([np.interp(s, np.linspace(0, 1, 40), r[:, k]) for k in range(2)]) for r in (R[i], R[i + 1])]
                p = q[0] * (1 - t) + q[1] * t
                row.append(vid(p[0], p[1], -bulge * 4 * t * (1 - t) * (j / ns) ** .7, w[i] * (1 - t) + w[i + 1] * t, j == ns))
            ids.append(row)
        for j in range(ns):
            for k in range(nt):
                q = [ids[j][k], ids[j][k + 1], ids[j + 1][k + 1], ids[j + 1][k]]
                q = [a for n_, a in enumerate(q) if a != q[n_ - 1]]
                if len(q) >= 3:
                    F.append(q)
    X_ = np.array(X_)
    P3 = pl.at(X_[:, 0], X_[:, 1], X_[:, 2])
    nrm = np.zeros_like(P3)
    fz = pl.M[:, 2]
    G = []
    for q in F:                                                    # 都朝正面
        a = np.cross(P3[q[1]] - P3[q[0]], P3[q[2]] - P3[q[0]])
        if len(q) == 4:
            a = a + np.cross(P3[q[2]] - P3[q[0]], P3[q[3]] - P3[q[0]])
        if a @ fz < 0:
            q, a = q[::-1], -a
        G.append(q)
        for v in q:
            nrm[v] += a
    nrm = unit(nrm)
    n = len(P3)
    th = np.full(n, thick / 2)
    V = np.concatenate([P3 + nrm * th[:, None], P3 - nrm * th[:, None]])
    faces = [list(q) for q in G] + [[v + n for v in q[::-1]] for q in G]
    cnt = {}
    for q in G:
        for a, b in zip(q, q[1:] + q[:1]):
            cnt[(a, b)] = 1
    out = np.zeros_like(P3)
    for (a, b) in cnt:
        if (b, a) not in cnt:                                      # 边上缝一圈，边上的法线往外撇一点
            faces.append([b, a, a + n, b + n])
            for v in (a, b):
                out[v] += unit(np.cross(P3[b] - P3[a], nrm[v]))
    edge = np.linalg.norm(out, axis=1) > 1e-6
    out[edge] = unit(out[edge]) * .6
    part = Part(name, V, faces, skin=skin, bone=bone, n=np.concatenate([unit(nrm + out), unit(out - nrm)]), line=.8)
    part._flat = np.concatenate([X_[:, :2]] * 2)
    return part, np.array(Wt * 2)


def cord(name, pts, r, col, bone='body', segs=5, samples=8, cap=.7):
    """一根圆溜溜的撑条 / 边条"""
    mesh = _tube_mesh(np.asarray(pts, float), list(r), segs=segs, samples=samples, round_cap=cap)
    return strip_decal(_wrap_part(name, *mesh, Skin(col), bone=bone))


# ---------- 翅膀：一根粗臂骨 + 四根指骨 + 中间绷的膜；从手腕像扇子一样收拢 ----------
S = 1.17
WRIST, ELBOW, ROOT = (.225, .235), (.105, .150), (-.045, -.030)
TIPS = [(.625, .350), (.578, .226), (.478, .118), (.322, .032), (.172, -.038)]
FOLD = [1., .80, .56, .28, 0.]                                      # 每根指骨跟着外半截转几成
WING_AT, WING_FACE = (.070, -.075, .385), (.42, -.91, 0)


def wings(m, pal):
    pl = Plane(WING_AT, (0, 0, 1), WING_FACE, cup=.030)
    q = lambda p: np.asarray(p, float) * S
    lead = [q(p) for p in (WRIST, (.330, .284), (.470, .294), TIPS[0])]
    rays = [lead, [q(WRIST), q((.40, .250)), q(TIPS[1])], [q(WRIST), q((.36, .190)), q(TIPS[2])],
            [q(WRIST), q((.285, .140)), q(TIPS[3])], [q(ELBOW), q((.155, .065)), q(TIPS[4])], [q(ROOT), q((.0, -.055)), q((.030, -.080))]]
    mid, end = pl.at(*q(WRIST)), pl.at(*q(TIPS[0]))
    m.bone('wing.L', 'body', pl.at(*q((-.01, -.01))), mid, both=True)
    m.bone('wing.tipL', 'wing.L', mid, end)
    m.bone('wing.tipR', 'wing.R', mirror(mid), mirror(end))
    layers = []
    for i in range(5):                                             # 每一格靠上那根骨头的一半换个深浅，像原画两层色
        A_, B_ = [np.asarray(catmull(np.asarray(r), 12)) for r in (rays[i], rays[i + 1])]
        layers.append(fill2(pl, pal['web2'], np.vstack([A_, [A_[-1] * .60 + B_[-1] * .40 + (A_[0] - A_[-1]) * .10],
                                                        [A_[6] * .72 + B_[6] * .28]])))
    rad = [(.0135, .0045)] * 4 + [(.0110, .0040)]
    for i in range(1, 5):
        layers.append(line2(pl, pal['wline'], rays[i], rad[i - 1][0] * .85 + .0058, rad[i - 1][1] + .0050, alpha=.85))
    arm = [q(ROOT), q((.030, .070)), q(ELBOW), q(WRIST)] + lead[1:]
    layers.append(line2(pl, pal['wline'], arm, .036, .009, alpha=.85))
    part, wt = membrane('wing.L', pl, rays, Skin(pal['web'], *layers, shade=.05), bone='wing.L', w=FOLD + [0.], ns=4, nt=4,
                        scallop=[.17, .20, .22, .20, .16], bulge=.016)
    part.w = {'wing.L': (1 - wt).astype(np.float32), 'wing.tipL': wt.astype(np.float32)}
    pair(m, part)

    def bone3(name, pts, r, share, segs, samples):
        """share(离手腕多远) → 跟着外半截几成"""
        p = cord(name, pl.at(*np.array(pts).T, np.full(len(pts), .001)), r, pal['bone'], bone='wing.L', segs=segs, samples=samples)
        x, y, _ = pl.local(p.v)
        t = np.clip(share(x, y), 0, 1).astype(np.float32)
        p.w = {'wing.L': 1 - t, 'wing.tipL': t}
        pair(m, p)
    d = unit(np.asarray(lead[1]) - lead[0])
    bone3('arm.L', arm, [.034, .032, .028, .0285, .0200, .0135, .0030],
          lambda x, y: smoothstep(-.022, .030, (x - lead[0][0]) * d[0] + (y - lead[0][1]) * d[1]), 6, 14)
    for i in range(1, 5):
        r0, r1 = rad[i - 1]
        bone3('finger%d.L' % i, rays[i], [r0, (r0 + r1) / 2, r1], lambda x, y, k=FOLD[i]: np.full(len(x), k), 5, 5)
    hook = pl.at(*q(((.212, .262), (.206, .305), (.232, .338), (.252, .345))).T, np.zeros(4))
    m.add(cord('hook.L', hook, [.021, .015, .008, .0015], pal['bone'], bone='wing.L', samples=6), both=True)


def pair(m, part):
    """左右一对，wing.tipL 也换到另一边，摊平的贴图坐标跟着抄"""
    add_lr(m, part)
    if getattr(part, '_flat', None) is not None:
        m.parts[-1]._flat = part._flat
    return part


def by_neck(p):
    """领膜这一片：下半截跟脖子、上半截跟头"""
    f = smoothstep(.64, .78, p.v[:, 2]).astype(np.float32)
    p.w, p.bone = {'neck': 1 - f, 'head': f}, None
    return p


def frill(m, pal, at, dir, rays, rim, ribs, fills, scallop=.0, knots=()):
    """脖子后面那片风筝一样的领膜。rays = 从中心到边上各点；rim = 白边条 [(点列, 粗), …]；ribs = 白撑条；fills = 另一种颜色的块"""
    pl = Plane(at, dir, (0, -1, .1), cup=.16)
    layers = [fill2(pl, pal['frill2'], f) for f in fills]
    for pts, r in ribs:
        layers.append(line2(pl, pal['wline'], [np.asarray(p, float) for p in pts], r + .0050, r + .0045, alpha=.8))
    part, _ = membrane('frill', pl, rays, Skin(pal['frill'], *layers, shade=.05), bone='neck', ns=3, nt=3, scallop=scallop, thick=.008)
    part.line = 0                                                  # 边上都有白条压着，自己不用描边（描了会从白条里漏出来）
    m.add(by_neck(part))
    for k, (pts, r) in enumerate(list(rim) + list(ribs)):
        P_ = np.array(pts, float)
        n = max(4, int(np.linalg.norm(np.diff(P_, axis=0), axis=1).sum() / .048))
        Q = catmull(P_, n) if len(P_) > 2 else np.linspace(P_[0], P_[-1], n)
        m.add(by_neck(cord('cord%d' % k, pl.at(Q[:, 0], Q[:, 1], np.zeros(n)), [r * .92] + [r] * (n - 2) + [r * .92], pal['bone'],
                           bone='neck', samples=n)))
    for k, (x, y, r) in enumerate(knots):                           # 角上打一个白结，飘带从结里出来
        c = pl.at(x, y)
        d = pl.M[:, 0] * .010
        m.add(by_neck(cord('fknot%d' % k, [c - d, c, c + d], [r * .8, r, r * .8], pal['bone'], bone='neck', segs=7, samples=3, cap=1.)))
    return pl


def streamers(m, pal, coil):
    """一身的飘带：领膜两角、脖子两侧、身子外圈、尾梢一大把"""
    A, B, W_ = pal['rib'], pal['rib2'], pal['white']
    side = pal['corner']
    for s, k in ((1, 'L'), (-1, 'R')):
        c = np.array((s * side[0], side[1], side[2]))
        m.bone('ear.' + k, 'head', c, c + (s * .06, .02, -.16))    # 跟头走：领膜上半截归头骨，挂在脖子上会脱开
    m.bone('fin.L', 'body', (.095, -.065, .370), (.30, -.02, .33))   # 身子右边那两条：飞起来往后甩
    m.bone('fin.back', coil.names[-1], (.300, .210, .105), (.52, .12, .11))        # 尾梢那一大把：慢半拍跟着飘
    x, y, z = side
    m.add(ribbon('rib_frl', [(-x + .015, y, z - .004), (-x - .006, -.026, .800), (-.236, -.050, .705), (-.246, -.064, .625), (-.318, -.070, .575),
                             (-.402, -.070, .545), (-.446, -.066, .475), (-.425, -.060, .385)], .046, A, B, bone='ear.R', n=26, twist=1.5))
    m.add(ribbon('rib_frr', [(x - .015, y, z - .004), (.302, .020, .900), (.352, .050, .897), (.412, .090, .862), (.480, .130, .872),
                             (.540, .165, .935), (.610, .190, .975), (.675, .205, .958)], .046, A, B, bone='ear.L', n=26, twist=-.9))
    for s, k in ((1, 'L'), (-1, 'R')):                             # 脖子两侧垂下来的白带
        m.add(ribbon('rib_nk.' + k, [(s * .052, -.062, .640), (s * .104, -.120, .555), (s * .112, -.178, .465), (s * .100, -.218, .380),
                                      (s * .140, -.232, .305), (s * .196, -.236, .262)], .038, W_, B, bone='neck', n=20, twist=s * .5))

    def rid(name, pts, wid, front, back, at=None, n=20, fin=None, **kw):
        p = ribbon(name, pts, wid, front, back, n=n, **kw)
        u = p.uv[:, 0]
        coil.rigid(p, pts[0] if at is None else at)
        if fin:                                                    # 根上跟身子，越往梢越跟着飘带自己的骨头
            t = smoothstep(.02, .45, u).astype(np.float32)
            p.w = {b: a * (1 - t) for b, a in p.w.items()}
            p.w[fin] = t
        m.add(p)
    rid('rib_r1', [(.080, -.070, .400), (.150, -.066, .345), (.240, -.040, .318), (.335, .000, .342), (.420, .050, .395), (.500, .100, .412),
                   (.568, .140, .362)], .046, A, B, at=(0, .0, .31), n=24, fin='fin.L', twist=.6)
    rid('rib_r2', [(.092, -.070, .330), (.170, -.085, .282), (.262, -.075, .272), (.350, -.045, .305), (.440, .005, .330), (.520, .050, .310),
                   (.580, .085, .330)], .034, W_, B, at=(0, .0, .31), n=22, fin='fin.L', twist=-.5)
    # 左边那一圈外面：一条往外、往下垂着，一条从前面底下绕出来
    rid('rib_l1', [(-.440, .040, .272), (-.505, .010, .262), (-.556, -.018, .205), (-.560, -.034, .135), (-.512, -.046, .082)], .044, A, B, n=20,
        twist=.7)
    rid('rib_l2', [(-.330, -.085, .190), (-.375, -.135, .150), (-.362, -.185, .108), (-.290, -.215, .098), (-.225, -.235, .080)], .034, W_, B,
        n=18, face=(-.3, -1, .4), twist=.8)
    tail = (.272, .223, .104)
    fan = [([(.350, .180, .128), (.440, .135, .158), (.530, .110, .118), (.620, .085, .112), (.710, .040, .162)], .046, A, B, 1.0),
           ([(.360, .195, .100), (.440, .195, .080), (.530, .165, .098), (.610, .150, .084), (.690, .130, .118)], .038, W_, B, -.8),
           ([(.335, .230, .110), (.400, .280, .096), (.480, .290, .128), (.560, .265, .142), (.625, .275, .108)], .040, A, B, .9),
           ([(.345, .160, .118), (.410, .085, .104), (.490, .030, .130), (.570, .010, .112), (.645, -.045, .130)], .038, W_, A, .9),
           ([(.330, .165, .095), (.375, .085, .078), (.445, .030, .074), (.520, -.030, .092), (.585, -.060, .078)], .042, A, B, -1.0),
           ([(.350, .205, .140), (.420, .190, .196), (.500, .160, .212), (.585, .150, .176)], .036, W_, B, 1.1),
           ([(.345, .220, .130), (.410, .235, .176), (.490, .230, .180), (.560, .240, .212)], .036, A, B, -.7),
           ([(.310, .250, .090), (.335, .325, .074), (.405, .375, .078), (.480, .395, .098)], .036, W_, A, .8)]
    for i, (pts, wid, fr, bk, tw) in enumerate(fan):
        rid('rib_t%d' % i, [tail] + pts, wid, fr, bk, at=tail, n=16, twist=tw, fin='fin.back')


def crest(m, pal, coil, path):
    """座位后面背脊上一排小白鳍（原画翅膀根后面那排，挪到座位后面，坐的地方空出来）"""
    seat = .45
    for i in range(5):
        s = seat + i * .078
        f = s / path.L
        at, n = path.surf(f, (0, 0, 1), .80)
        at, n = np.asarray(at, float), np.asarray(n, float)
        t = np.asarray(path.tan(f), float)
        h = .052 - .004 * i
        mesh = _tube_mesh([at - t * .006, at + n * h * .7 + t * .022, at + n * h + t * .055], [.026, .017, .003],
                          [.011, .008, .002], segs=4, samples=3, round_cap=0, up=tuple(n))
        p = strip_decal(_wrap_part('crest%d' % i, *mesh, Skin(pal['white']), bone='body'))
        coil.rigid(p, at)
        m.add(p)


class Whole(Path):
    """脖子 + 身子连成的一整条中线，专门给上色用：按「离中线多远 ÷ 那里有多粗」来找，而不是「离哪根中线最近」
    （身子底下还压着一圈细尾巴，按中线找会把肚皮认成尾巴的背，露出一块一块的蓝）"""

    def near(self, P):
        P = np.asarray(P, np.float32)
        key = (P.shape, hash(P.tobytes()))
        if self._key == key:
            return self._val
        A, E = self.C[:-1].astype(np.float32), (self.C[1:] - self.C[:-1]).astype(np.float32)
        E2 = np.maximum((E * E).sum(1), 1e-12)
        best = np.full(len(P), np.float32(1e9))
        bi, bt = np.zeros(len(P), np.int32), np.zeros(len(P), np.float32)
        for i in range(len(A)):
            q = P - A[i]
            t = np.clip((q @ E[i]) / E2[i], 0, 1)
            d = np.sqrt(((q - t[:, None] * E[i]) ** 2).sum(1))
            e = d / (self.R[i] * (1 - t) + self.R[i + 1] * t + .010)
            c = e < best
            best, bi, bt = np.where(c, e, best), np.where(c, i, bi), np.where(c, t, bt)
        # 中线是一段段折线，鼓着的那一侧会一格平一格跳；顺着连续的切线再挪几步，花纹才是圆的
        s_ = self.s[bi] * (1 - bt) + self.s[bi + 1] * bt
        for _ in range(7):
            cen = np.stack([np.interp(s_, self.s, self.C[:, k]) for k in range(3)], 1)
            T = unit(np.stack([np.interp(s_, self.s, self.T[:, k]) for k in range(3)], 1))
            s_ = np.clip(s_ + .7 * ((P - cen) * T).sum(1), 0, self.s[-1])
        f = s_ / self.s[-1]
        self._key, self._val = key, (f.astype(np.float32), cen.astype(np.float32), T.astype(np.float32),
                                     np.linalg.norm(P - cen, axis=1).astype(np.float32))
        return self._val


def body_paint(pal, w, fn, prims, belly_col):
    """整条身子的花纹：肚皮（belly_col(s, 横着离正中多远, s 米) 给颜色）、两侧白边带细线、一节一节的缝。
    w = Whole；fn = 脖子占到哪（弧长比例）"""
    dirs = [(0, (0, -1, -.25)), (fn * .6, (0, -1, 0)), (fn * .92, (0, -.78, -.62)), (fn * 1.12, (0, -.18, -1)), (1, (0, 0, -1))]
    wid = [(0, 56), (fn * .30, 60), (fn * .75, 70), (fn * 1.05, 66), (1, 66)]
    # 缝：脖子上几道（正面往下弯成浅浅的 V），身子上一圈一圈
    neck_s = [fn * w.L * k for k in (.30, .43, .56, .69, .82, .95)]
    coil_s = list(np.linspace(fn + .035, .95, 21) * w.L)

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
        # 一节一节的缝
        neck = s_ < fn * w.L * 1.0
        d = np.full(len(f), 9.)
        for sk in neck_s:
            d = np.minimum(d, np.where(neck, np.abs(s_ - sk - .026 * np.clip(1 - ang / half, 0, 1) ** 1.25), 9.))
        for sk in coil_s:
            d = np.minimum(d, np.abs(s_ - sk))
        k = aa(d - np.where(neck, .0013 if prims is None else .0019, .0019), .0011) * np.where(neck, .95, .8)
        out = out * (1 - k[:, None]) + seam * k[:, None]
        # 脖子正中一道竖线
        k = aa(np.abs(ang * rr) - .0013, .0011) * (neck & (s_ > fn * w.L * .16)) * .9
        out = out * (1 - k[:, None]) + seam * k[:, None]
        # 两侧的白边：一条鼓鼓的白带，两边各一道细线
        k = aa(np.abs(sd - .0075) - .0096, .0012) * .75
        out = out * (1 - k[:, None]) + rgb(pal['eline']) * k[:, None]
        k = aa(np.abs(sd - .0075) - .0072, .0014)
        return out * (1 - k[:, None]) + rgb(pal['edge']) * k[:, None]
    return layer


def body_part(m, pal, belly_fn):
    """脖子 + 盘着的身子（头是另外一块）。返回 (身子, 脖子中线, 身子中线, 盘身骨头, 整条中线, 花纹)"""
    p, q, w = Path(NECK, n=70), Path(COIL, n=220), Whole(NECK[:-1] + COIL, n=260)
    fn = float(w.f[np.argmin(((w.C - np.array(COIL[0][:3])) ** 2).sum(1))])
    coil = Coil(m, q, n=9)
    c = Clay(k=.028)
    p.tube(c, bones=p.split([(0, 'head'), (.22, 'neck'), (.55, 'spine2'), (.82, 'body')]), name='neck')
    q.tube(c, bone='body', n=68, name='coil')
    paint = belly_fn(w, fn)
    body = m.add(c.build('body', Skin(pal['main'], body_paint(pal, w, fn, [c.prim_id('coil'), c.prim_id('neck')], paint), shade=.10),
                         tris=1500, face=False, voxel=.0080))
    V = np.asarray(body.v, float)

    def near_d(path):
        C, R = path.C, path.R
        d = np.linalg.norm(V[:, None, :] - C[None], axis=2)
        k = d.argmin(1)
        return d[np.arange(len(V)), k] / R[k]
    coil.weigh(body, mask=smoothstep(-.25, .25, near_d(p) - near_d(q)) * (1 - smoothstep(.40, .47, V[:, 2])))
    bib(m, pal, body, w, fn, paint)
    shoulder(m, pal)
    return body, p, q, coil


def shoulder(m, pal, c=(.068, -.074, .376), r=(.062, .058, .072), n=14, k=8):
    """肩头：一颗圆圆的椭球盖住翅膀根，翅膀和身子交界的地方是一道圆弧，不是方块"""
    V, F, UV = [(0, 0, 1.)], [], [(.5, 1.)]
    for i in range(1, k):
        a = math.pi * i / k
        for j in range(n):
            b = 2 * math.pi * j / n
            V.append((math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a)))
            UV.append((j / n, 1 - i / k))
    V.append((0, 0, -1.)); UV.append((.5, 0.))
    at = lambda i, j: 1 + (i - 1) * n + j % n
    for j in range(n):
        F.append([0, at(1, j), at(1, j + 1)])
        F += [[at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)] for i in range(1, k - 1)]
        F.append([at(k - 1, j), len(V) - 1, at(k - 1, j + 1)])
    U = np.array(V, float)
    m.add(strip_decal(Part('shoulder.L', U * r + c, F, skin=Skin(pal['main']), bone='body', uv=np.array(UV, float),
                           n=unit(U / np.asarray(r)), line=.8)), both=True)


def bib(m, pal, body, w, fn, paint, rows=17, cols=10):
    """脖子正面单独贴一层：花纹跟身子是同一套，只是织得整整齐齐、贴图密得多，声波纹和甲片缝才清楚"""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    V = np.asarray(body.v, float)
    tree = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in f) for f in body.f])
    dirs = [(0, (0, -1, -.25)), (fn * .6, (0, -1, 0)), (fn * .92, (0, -.78, -.62)), (fn * 1.12, (0, -.18, -1)), (1, (0, 0, -1))]
    wid = [(0, 56), (fn * .30, 60), (fn * .75, 70), (fn * 1.05, 66), (1, 66)]
    P_, UV = [], []
    for f in np.linspace(fn * .13, fn * 1.06, rows):
        C = np.array([np.interp(f, w.f, w.C[:, k]) for k in range(3)])
        T = unit(np.array([np.interp(f, w.f, w.T[:, k]) for k in range(3)]))
        rr = float(w.rad(np.array([f]))[0])
        D = np.array(interp_keys(dirs, np.array([f]))[0], float)
        D = unit(D - T * (T @ D))
        side = np.cross(T, D)
        half = math.radians(float(interp_keys(wid, np.array([f]))[0, 0])) + .0175 / rr      # 连两侧的白边一起盖住
        for a in np.linspace(-half, half, cols + 1):
            d = D * math.cos(a) + side * math.sin(a)
            hit = tree.ray_cast(Vector(C), Vector(d), rr * 2.2)[0]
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
    q = F[len(F) // 2]
    if np.cross(P_[q[1]] - P_[q[0]], P_[q[2]] - P_[q[0]])[1] > 0:
        F = [k[::-1] for k in F]
    nrm = np.zeros_like(P_)
    for k in F:
        a = np.cross(P_[k[2]] - P_[k[0]], P_[k[3]] - P_[k[1]])
        for v in k:
            nrm[v] += a
    part = Part('bib', P_, F, skin=Skin(pal['main'], body_paint(pal, w, fn, None, paint), shade=.06), bone='neck', n=unit(nrm), line=0)
    part._flat = np.array(UV, float)
    # 骨头份量照抄身子上最近的几个点
    d2 = ((P_[:, None, :] - V[None]) ** 2).sum(2)
    k = np.argsort(d2, 1)[:, :5]
    g = 1 / (np.take_along_axis(d2, k, 1) + 1e-6)
    g /= g.sum(1, keepdims=True)
    part.w = {b: (np.asarray(a)[k] * g).sum(1).astype(np.float32) for b, a in body.w.items()}
    return m.add(part)


def hang(cw, bone, chain, gain):
    """让这根骨头把上面一串（从根到头）转掉的角度还回去 gain 成"""
    info = cw.info

    def world(b, f):
        d = cw._data.get(b)
        if not d:
            return Quaternion()
        ks = sorted(d)
        a = max([k for k in ks if k <= f] or [ks[0]])
        c = min([k for k in ks if k >= f] or [ks[-1]])
        q = Quaternion(d[a]['q']).slerp(Quaternion(d[c]['q']), (f - a) / (c - a) if c > a else 0.)
        R = info._inv3[b].to_quaternion() if hasattr(info._inv3[b], 'to_quaternion') else info._inv3[b]
        return R.inverted() @ q @ R
    cw._data.pop(bone, None)
    for f in sorted(cw._data.get(chain[-1], {})):
        t = Quaternion()
        for b in chain:
            t = t @ world(b, f)
        ax, ang = Quaternion().slerp(t.inverted(), gain).to_axis_angle()
        cw.set(f, bone, rot=[(tuple(ax), ang)])


def skeleton(m):
    m.bone('body', None, (0, -.085, .24), (0, -.11, .37))
    m.bone('spine2', 'body', (0, -.135, .385), (0, -.12, .49))
    m.bone('neck', 'spine2', (0, -.12, .49), (0, -.085, .64))
    m.bone('head', 'neck', (0, -.085, .66), (0, -.15, .86))


def moves(m, coil):
    """动作：游（贴地）、飞、滑翔、收翅、背人停着、趴下让人上。坐的那一段（从胸口往后 .42）不扭不起伏。"""
    coil_anim(m, pegs=(), side=-1, drop=(92, 44, 4), clips=('idle', 'walk', 'attack', 'cast', 'hit', 'happy'))
    total = float(coil.s[-1])
    z0 = float(np.atleast_2d(coil.p.at(coil.J[0]))[0][2])
    seat = .42
    soft = lambda s: ss((s - seat) / (total - seat) * 1.7)

    class Part_:
        """把身子拉直的姿势只做几成"""

        def __init__(self, p, q):
            self.p, self.q = p, q

        def rad(self, nm, rot):
            self.p.rad(nm, (rot[0], rot[1] * self.q))

    def body(p, ph, amp, vert=0., turns=1.0, q=1., base_h=None):
        k = 2 * math.pi * turns / total
        yaw = lambda s: math.radians(amp) * soft(s) * math.sin((ph or 0.) - s * k * 1.35)

        def z(s, r):
            base = max(r, .02) + (z0 - .13 if base_h is None else base_h)
            w = vert * soft(s) * math.sin((ph or 0.) - s * k * 1.35 + 1.4)
            return base + w + .10 * ss((s - total + .5) / .5)
        coil.pose(Part_(p, q) if q < 1 else p, yaw, z)

    def neck(p, q, nod=0.):
        L = 14 * q
        p('spine2', (X, L * .7 + nod))
        p('neck', (X, L * .5))
        p('head', (X, -L * 1.2 - nod))

    def wing(p, rise, sweep, bend, q=1., curl=0.):
        """翅膀放平张开：先转正、把翼面放平、再往后掠，最后抬起 rise 度；bend = 外半截再抬几度，curl = 指骨往回收几度"""
        for s, k in ((1, 'L'), (-1, 'R')):
            p('wing.' + k, (Z, -s * 30 * q), (X, 82 * q), (Z, s * sweep * q), (Y, -s * rise * q))
            p('wing.tip' + k, ((.42 * s, -.91, 0), -s * curl), (Z, s * bend))

    def side_rib(p, yaw, wave, t):
        """右边两条、尾梢一把飘带：往后甩 yaw 度，慢半拍晃"""
        p('fin.L', (Z, yaw + wave * math.sin(t - 1.4)), (X, .5 * wave * math.sin(t - .4)))
        p('fin.back', (Z, 1.5 * wave * math.sin(t - 2.4)), (X, wave * math.sin(t - 1.6)))

    def trail(p, deg, wave=0.):
        for s, k in ((1, 'L'), (-1, 'R')):
            p('ear.' + k, (X, deg + wave), (Y, s * 8))

    def run(p, u):
        t = 2 * math.pi * u
        body(p, t, 46)
        neck(p, 1., 2.5 * math.sin(2 * t))
        fold(p, 1., math.sin(t))
        side_rib(p, 34, 9, t)

    def fly(p, u):
        t = 2 * math.pi * u
        body(p, t, 28, vert=.085)                                 # 只有座位后面那一段摆
        neck(p, 1.15, 3 * math.sin(t))
        wing(p, 8 + 30 * math.sin(t), 22 + 5 * math.cos(t), 24 * math.sin(t - 1.), curl=6 + 6 * math.cos(t))
        trail(p, 40, 10 * math.sin(t - 1.2))
        side_rib(p, 50, 11, t)

    def glide(p, u):
        t = 2 * math.pi * u
        body(p, t, 18, vert=.040, turns=.8)
        neck(p, 1.1, 1.2 * math.sin(t))
        wing(p, 12 + 2.5 * math.sin(t), 20, 3 + 4 * math.sin(t - .9), curl=2)
        trail(p, 44, 5 * math.sin(2 * t))
        side_rib(p, 50, 7, t)

    def swim(p, u):
        t = 2 * math.pi * u
        body(p, t, 38)
        neck(p, .55, 2 * math.sin(t))
        fold(p, 1., math.sin(t))
        side_rib(p, 34, 9, t)

    def fold(p, q, wob=0.):
        """收翅：整片往后掠、贴在身侧，四根指骨绕手腕像扇子一样并起来（不缩小、不对折，所以轮廓还是顺的）"""
        for s, k in ((1, 'L'), (-1, 'R')):
            p('wing.' + k, ((.42 * s, -.91, 0), s * 16 * q), (Z, s * (47 + 1.5 * wob) * q), (Y, s * 13 * q))
            p('wing.tip' + k, ((.42 * s, -.91, 0), -s * 58 * q))

    def tuck(p, u):
        t = 2 * math.pi * u
        fold(p, 1., math.sin(t))
        p('head', (X, 2 * math.sin(t)))

    def carry(p, u):
        t = 2 * math.pi * u
        body(p, None, 22)
        neck(p, .8, 1.6 * math.sin(t))
        wing(p, 20 + 2 * math.sin(t), 40, 0, q=.55, curl=14)
        side_rib(p, 30, 4, t)

    def kneel(p, u):
        q = ss(u / .9)
        drop = .118                                            # 整只趴下去这么多，肚子快贴到地
        p('root', loc=(0, 0, -drop * q))
        body(p, None, 22, q=q, base_h=drop + .072)
        neck(p, .8 * q)
        wing(p, 34, 40, 0, q=.55 * q, curl=14 * q)
        p('fin.L', (Z, 30 * q), (X, -14 * q))

    bob = lambda h, a: (lambda u: h + a * math.sin(2 * math.pi * u))
    table = {'swim': (42, True, 8, swim, bob(.0, 0.)),
             'fly': (30, True, 10, fly, bob(.27, .03)),
             'glide': (60, True, 4, glide, bob(.27, .018)),
             'tuck': (36, True, 4, tuck, 0.),
             'carry': (60, True, 2, carry, 0.),
             'kneel': (24, False, 6, kneel, None)}

    def fix(cw):
        if cw.name != 'run':
            for b in coil.names:
                cw._data.pop(b, None)
            if cw.name == 'walk':
                # 走：一道小波浪从胸口往尾巴传，每一节朝向来回 6 度上下（相邻两节的差才写进关键帧）
                n = len(coil.names)
                yaw = lambda i, f: (0. if i < 0 else (4.5 + 2.5 * i / (n - 1)) * soft_in(i) *
                                    math.sin(2 * math.pi * (f - 1) / cw.span - .75 * i))
                soft_in = lambda i: min(1., i / 2.)
                for f in range(1, cw.span + 2):
                    for i in range(n):
                        cw.set(f, coil.names[i], rot=[(Z, math.radians(yaw(i, f) - yaw(i - 1, f)))])
            if cw.name != 'faint':
                calm(cw, 'fin.back', .5)                               # 尾梢那把飘带贴着地，晃小一点免得插进去
            wing = ('wing.L', 'wing.R')
            tips = ('wing.tipL', 'wing.tipR')
            if cw.name == 'attack':                                    # 往下扑别扫过盘着的身子
                rework(cw, wing, lambda k, y, z, x, f: (clampd(y, -30, 12), z, x))
                rework(cw, tips, lambda k, y, z, x, f: (clampd(y, -14, 8), z, x))
            elif cw.name == 'cast':                                    # 抬太高翅根会陷进脖子
                rework(cw, wing, lambda k, y, z, x, f: (clampd(y, -20, 14), z, x))
                rework(cw, tips, lambda k, y, z, x, f: (clampd(y, -16, 8), z, x))
            elif cw.name == 'happy':
                rework(cw, wing, lambda k, y, z, x, f: (clampd(y, -24, 14), z, x))
            elif cw.name == 'faint':
                cw._data.pop('fin.L', None)
                cw._data.pop('fin.back', None)
                # 盘着的身子不动了，标准动作为了不插地给的那点抬高就用不着，拿掉，不然整只浮在半空
                for b in ('root', 'body'):
                    R = cw.info._inv3[b]
                    for rec in cw._data.get(b, {}).values():
                        v = R.inverted() @ Vector(rec['l'])
                        v.z = min(v.z, 0.)
                        rec['l'] = tuple(R @ v)
                for b, k in (('ear.L', .85), ('ear.R', .25)):          # 头歪下去了，领膜角上的飘带别竖在天上（低的那边少放一点，免得插进地里）
                    hang(cw, b, ('root', 'body', 'spine2', 'neck', 'head'), k)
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
