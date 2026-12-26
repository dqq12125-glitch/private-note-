# 第 70 批三只站着的巨人（苔藓 / 冰窖 / 钟楼）共用的身架：一样的两条腿站法，只换石料、盖的东西和胸前的牌子
# 下划线开头，all.js 不当怪兽。坐标：脸朝 -Y，+X 是它自己的左边，脚底 0，头顶约 1
import math
import numpy as np
from kit import *
from kit.base import Part, Skin, rgb, unit
from kit.parts2 import _torus_mesh
from kit.rock import hull
from mons._mon35 import own_eyes

V3 = lambda *a: np.array(a, float)


def flat_mesh(name, V, F, cols, cls, bone='body', sharp=40., line=1., glow=None, size=.05, w=None):
    """随便一张三角网格，每个面按 cls（0 暗 1 中 2 亮）涂一种平色（色板贴图，省地方）"""
    V = np.asarray(V, float)
    F = [list(map(int, f)) for f in F]
    N = np.zeros_like(V)
    for f in F:
        n = np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]])
        N[f] += n
    N = unit(N)
    V2, N2, UV, F2, remap, src = [], [], [], [], {}, []
    K = 3
    for f, k in zip(F, cls):
        q = []
        for i in f:
            if (i, k) not in remap:
                remap[(i, k)] = len(V2)
                a = len(V2) * 2.39996
                V2.append(V[i]); N2.append(N[i]); src.append(i)
                rr = size * (.5 + .5 * ((len(V2) * .618) % 1))
                UV.append(((k + .5 + rr * math.cos(a)) / K, .5 + rr * math.sin(a)))
            q.append(remap[(i, k)])
        F2.append(q)
    img = np.zeros((8, 8 * K, 4), np.uint8)
    for i in range(K):
        img[:, 8 * i:8 * i + 8, :3] = np.round(rgb(cols[i]) * 255).astype(np.uint8)
    img[..., 3] = 255
    p = Part(name, np.array(V2), F2, skin=Skin(cols[1]), bone=bone, sharp=sharp, keep=True, line=line, glow=glow,
             img=img, img_uv=np.array(UV))
    p.uv = np.zeros((len(V2), 2))
    if w:
        p.w = {b: np.full(len(V2), v, np.float32) for b, v in w.items()}
        p.bone = None
    return p


def rot_y(deg):
    a = math.radians(deg)
    return np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])


def rot_x(deg):
    a = math.radians(deg)
    return np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])


def cap(name, c, r, cols, ang=95., drip=22., seg=16, rows=3, seed=1, tilt=(0, 0), bone='body', w=None, lip=.80, thin=.82):
    """盖在石头顶上的一层软帽（苔藓、积雪）：从顶上往下铺，下沿一滴一滴地垂，边往里收、底下封住。
    ang = 铺到离顶多少度；drip = 下沿起伏多少度；tilt=(往外歪, 往前歪)"""
    rng = np.random.default_rng(seed)
    seg = max(7, int(round(seg * thin)))
    r = V3(*r)
    R = rot_y(tilt[0]) @ rot_x(tilt[1])
    ph = rng.uniform(0, 6.28, 3)
    th = 2 * np.pi * np.arange(seg) / seg
    edge = np.radians(ang + drip * (np.where(np.arange(seg) % 2 == 0, .55, -.55) * rng.uniform(.3, 1.2, seg)
                                    + .45 * np.sin(2 * th + ph[0])))
    bump = 1 + .055 * np.sin(3 * th + ph[1])
    def pt(t, p, k):
        d = V3(math.cos(t) * math.sin(p), math.sin(t) * math.sin(p), math.cos(p))
        return c + R @ (r * k * 1.07 * d * np.sum(np.abs(d) ** 2.9) ** (-1 / 2.9))
    c = V3(*c)
    V = [pt(0, 0, 1.0)]
    for j in range(1, rows + 1):
        for i, t in enumerate(th):
            f = j / rows
            V.append(pt(t, edge[i] * f, (bump[i] if j < rows else 1.02) * (1 + .03 * ((i + j) % 2) * (j < rows))))
    for i, t in enumerate(th):                       # 往里收的边
        V.append(pt(t, edge[i] * .93, lip))
    V.append(c + R @ V3(0, 0, r[2] * .25))
    F = [[0, 1 + i, 1 + (i + 1) % seg] for i in range(seg)]
    for j in range(rows):
        a, b = 1 + j * seg, 1 + (j + 1) * seg
        for i in range(seg):
            i2 = (i + 1) % seg
            F += [[a + i, b + i, b + i2], [a + i, b + i2, a + i2]]
    last = 1 + rows * seg
    end = len(V) - 1
    F += [[last + i, end, last + (i + 1) % seg] for i in range(seg)]
    V = np.array(V)
    cls = []
    for fi, f in enumerate(F):
        n = unit(np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]))
        low = max(f) >= 1 + (rows - 1) * seg
        t = float(n @ unit(V3(-.3, -.35, .9)))
        cls.append(0 if (low and t < .45) or t < -.1 else 2 if t > .80 else 1)
    return flat_mesh(name, V, F, cols, cls, bone=bone, sharp=75., w=w)


def ring(name, c, R, r, cols, axis=(0, -1, 0), seg=16, mseg=6, bone='body', sy=1.):
    """一个圆环（门环、护耳圈）"""
    V, F, _ = _torus_mesh(R=R, r=r, maj_segs=seg, min_segs=mseg, sy=sy)
    V = np.asarray(V, float)
    z = unit(V3(*axis))
    x = unit(np.cross((0, 0, 1), z) if abs(z[2]) < .9 else np.cross((0, 1, 0), z))
    y = np.cross(z, x)
    V = V @ np.stack([x, y, z]) + V3(*c)
    T = []
    for f in F:
        f = list(map(int, f))
        T += [[f[0], f[i], f[i + 1]] for i in range(1, len(f) - 1)]
    cen = V3(*c)
    cls = []
    vol = sum(np.dot(V[a] - cen, np.cross(V[b] - cen, V[d] - cen)) for a, b, d in T)
    if vol < 0:
        T = [f[::-1] for f in T]
    for f in T:
        n = unit(np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]))
        t = float(n @ unit(V3(-.4, -.55, .73)))
        cls.append(2 if t > .55 else 0 if t < -.05 else 1)
    return flat_mesh(name, V, T, cols, cls, bone=bone, sharp=50.)


# ---------- 身架 ----------

def rig(m):
    m.bone('body', None, (0, .02, .36), (0, .01, .70))
    m.bone('head', 'body', (0, -.03, .75), (0, -.07, .98))
    m.bone('arm.L', 'body', (.255, .015, .72), (.445, -.04, .29), both=True)
    m.bone('leg.L', None, (.125, .01, .375), (.215, -.02, .02), both=True)


def core(m, col, line_col, tris=320):
    """石块之间露出来的深色芯子"""
    c = Clay(k=.03)
    c.tube([(0, .01, .36), (0, .01, .50), (0, .01, .66), (0, .0, .74)], r=[.105, .115, .17, .10],
           ry=[.085, .09, .115, .085], bones=['body', 'body'], name='torso')
    c.tube([(0, -.01, .72), (0, -.05, .80)], r=[.085, .075], bone='head', name='neck')
    c.tube([(.18, .02, .72), (.32, .015, .66), (.368, .0, .53), (.415, -.02, .42), (.430, -.04, .30)],
           r=[.08, .062, .056, .068, .06], bone='arm.L', both=True, name='arm.L', k=.02)
    c.tube([(.08, .01, .37), (.15, .01, .25), (.195, .005, .14), (.21, -.01, .05)], r=[.066, .058, .066, .06],
           bone='leg.L', both=True, name='leg.L', k=.02)
    return m.add(c.build('core', Skin(col), tris=tris, voxel=.011, face=False))


# 左边（+X）一侧的石块：(骨头, 中心, 半长宽高, 转角, 点数, 方圆, 种子)
LIMBS = [
    ('arm.L', (.328, .010, .608), (.078, .080, .090), (0, -22, 0), 18, 2.8, 31),      # 上臂
    ('arm.L', (.368, .012, .522), (.060, .065, .052), (0, -12, 10), 13, 2.6, 32),     # 肘
    ('arm.L', (.424, -.020, .428), (.108, .112, .122), (0, -16, 6), 24, 2.9, 33),     # 前臂
    ('arm.L', (.438, -.040, .282), (.100, .100, .074), (0, -8, 0), 18, 2.9, 34),      # 手掌
    ('arm.L', (.386, -.118, .250), (.037, .042, .058), (15, 0, 0), 10, 2.6, 35),      # 指节
    ('arm.L', (.444, -.130, .236), (.037, .042, .060), (15, 0, 0), 10, 2.6, 36),
    ('arm.L', (.500, -.110, .240), (.035, .040, .058), (15, 0, 0), 10, 2.6, 37),
    ('arm.L', (.358, -.072, .300), (.040, .048, .040), (0, 30, 0), 10, 2.4, 38),      # 拇指
    ('leg.L', (.126, .008, .322), (.087, .092, .102), (0, -24, 0), 18, 2.8, 61),      # 大腿
    ('leg.L', (.174, -.072, .230), (.060, .046, .058), (0, -10, 0), 14, 2.6, 62),     # 膝盖
    ('leg.L', (.192, .006, .150), (.090, .095, .092), (0, -12, 0), 20, 3.0, 63),      # 小腿
    ('leg.L', (.215, -.012, .060), (.112, .120, .064), (0, 0, 8), 20, 3.0, 64),       # 脚背
    ('leg.L', (.152, -.128, .034), (.040, .058, .035), (0, 0, -6), 11, 2.6, 65),      # 脚趾
    ('leg.L', (.218, -.140, .036), (.040, .058, .036), (0, 0, 6), 11, 2.6, 66),
    ('leg.L', (.284, -.118, .034), (.038, .054, .034), (0, 0, 22), 11, 2.6, 67),
]
# 身子：左右各一块的
TORSO_LR = [
    ((.108, -.062, .652), (.118, .098, .105), (0, 10, 8), 26, 2.7, 1),        # 胸
    ((.108, .062, .668), (.124, .100, .128), (0, 8, -8), 26, 2.6, 2),         # 背
    ((.158, -.004, .564), (.072, .095, .078), (0, 20, 0), 16, 2.6, 3),        # 肋
    ((.072, -.048, .510), (.082, .074, .064), (0, -14, 8), 16, 2.9, 4),       # 腹
    ((.076, .050, .515), (.086, .068, .066), (0, 14, -8), 16, 2.9, 5),        # 腰后
    ((.104, -.020, .435), (.076, .090, .040), (0, -6, 6), 14, 3.0, 6),        # 腰带石
    ((.056, .048, .385), (.072, .064, .062), (0, 0, 0), 14, 2.8, 7),          # 臀
]
TORSO_MID = [
    ((0, -.070, .440), (.072, .052, .038), (0, 0, 0), 14, 3.2, 11),
    ((0, -.040, .365), (.062, .078, .064), (8, 0, 0), 18, 3.0, 12),           # 裆
    ((0, .062, .440), (.080, .050, .040), (0, 0, 0), 14, 3.0, 13),
    ((0, -.092, .570), (.050, .046, .060), (0, 0, 0), 12, 2.8, 14),           # 胸牌后面
    ((0, .062, .770), (.135, .090, .075), (0, 0, 0), 22, 2.5, 15),            # 颈后的大包
    ((0, .112, .635), (.092, .068, .105), (0, 0, 0), 16, 3.0, 16),            # 背脊中缝的两块
    ((0, .080, .522), (.074, .060, .056), (0, 0, 0), 12, 2.9, 17),
]
SHOULDER = ((.304, .022, .748), (.130, .125, .118), (0, -20, 8), 28, 2.6, 21)


def boulder(at, r, rot=(0, 0, 0), seed=1, sides=6, jit=.05):
    """一块面大而整齐的石头：顶面小、腰上宽、底面中等三圈点（原画里一块块凿出来的样子，不要揉皱的纸团）"""
    rng = np.random.default_rng(int(seed))
    rx, ry, rz = map(float, r)
    pts = []
    rings = ((1.0, .62, .0), (.36, 1.04, .0), (-.45, 1.02, .0), (-1.0, .66, .0)) if min(rx, ry, rz) >= .084 else ((1.0, .62, .0), (.22, 1.05, .0), (-1.0, .70, .0))
    for z, k, turn in rings:
        for i in range(sides):
            a = 2 * math.pi * i / sides + turn
            c, s_ = math.cos(a), math.sin(a)
            n = (abs(c) ** 3.0 + abs(s_) ** 3.0) ** (-1 / 3.0)
            j = 1 + rng.uniform(-jit, jit)
            pts.append((rx * k * c * n * j, ry * k * s_ * n * j, rz * z * (1 + rng.uniform(-jit, jit) * .8)))
    pts = np.array(pts)
    a, b, c = np.radians(rot)
    Rx = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    Rz = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    return pts @ (Rz @ rot_y(math.degrees(b)) @ Rx).T + np.asarray(at, float)


def stones(name, sols, cols, bone='body', light=(-.38, -.42, .82), up=.45, down=-.28, sharp=75., w=None):
    """几块石头并成一个零件：每个面整块涂亮 / 中 / 暗；法线连着（顶点共用，发布的文件小一半多）"""
    V, F, cls = [], [], []
    L = unit(V3(*light))
    for P in sols:
        v, f = hull(np.asarray(P, float))
        F += [[i + len(V) for i in q] for q in f]
        V += list(v)
        for q in f:
            n = unit(np.cross(v[q[1]] - v[q[0]], v[q[2]] - v[q[0]]))
            t = float(n @ L)
            cls.append(2 if t > up else 0 if t < down else 1)
    mid, hi, lo = cols
    pal = (tuple(rgb(mid) * .12 + rgb(lo) * .88), mid, tuple(rgb(mid) * .15 + rgb(hi) * .85))
    return flat_mesh(name, V, F, pal, cls, bone=bone, sharp=sharp, w=w)


def mirx(P):
    return np.asarray(P, float) * V3(-1, 1, 1)


def rocks(m, cols, jit=.065, grow=1.0, n_more=0, box_add=0., shape=None, **kw):
    """身子、胳膊、腿的石块；cols = (中, 亮, 暗)"""
    mid, hi, lo = cols
    def P(at, sz, rot, n, box, sd, g=1.):
        # 大石头用倒了角的方块（面大而整齐，像原画一块块凿出来的），小的指节、脚趾用少几个面的鼓石
        r = np.array(sz) * 1.09 * grow * g
        return (shape or boulder)(at, r, rot, seed=sd, sides=6 if min(sz) >= .046 else 5)
    sols = []
    for it in TORSO_LR:
        q = P(*it); sols += [q, mirx(q)]
    sols += [P(*it) for it in TORSO_MID]
    m.add(stones('torso', sols, cols, **kw))
    for side, sgn, b in (('L', 1, 'arm.L'), ('R', -1, 'arm.R')):
        q = P(*SHOULDER)
        m.add(stones('shoulder.' + side, [q if sgn > 0 else mirx(q)], cols, bone=b, w={b: .2, 'body': .8}, **kw))
    for bone in ('arm.L', 'leg.L'):
        sols = [P(*it[1:], g=1.20 if bone == 'leg.L' else 1.0) for it in LIMBS if it[0] == bone]
        m.add(stones(bone.split('.')[0] + '_rock.L', sols, cols, bone=bone, **kw))
        m.add(stones(bone.split('.')[0] + '_rock.R', [mirx(q) for q in sols], cols, bone=bone[:-1] + 'R', **kw))


def head_clay(m, base, hi, lo, extra=(), tris=360):
    """脑袋：方一点的颅、往前凸的下巴；面是一块一块分明暗的"""
    c = Clay(k=.012)
    c.box((0, -.062, .882), (.090, .086, .088), round=.050, bone='head', name='skull')
    c.box((0, -.128, .785), (.090, .062, .046), round=.030, bone='head', k=.006, name='jaw')
    c.box((0, -.140, .822), (.060, .040, .022), round=.016, bone='head', k=.012, name='lip')
    skin = Skin(base, facet_tone(hi=hi, lo=lo, up=.55, down=-.02, amt=(.7, .7), soft=.04), *extra)
    h = c.build('head', skin, tris=tris, voxel=.0062, face=False)
    h.dense = 2.2
    return m.add(h)


def mouth(col, col2=None):
    """原画：下巴上一道两头往下撇的嘴缝（直接画在脑袋的贴图上）"""
    z = .800
    out = [strokes(col, [[(x, -.19, z + dz) for x, dz in ((-.066, -.024), (-.047, .001), (-.022, .008), (0, .006), (.022, .008), (.047, .001), (.066, -.024))]],
                   w=.0062, dir=(0, -1, 0), depth=.10, both=False)]
    if col2:
        out.append(strokes(col2, [[(.028, -.19, z - .030), (.040, -.19, z - .018), (.050, -.19, z - .028)]], w=.0026, dir=(0, -1, 0), depth=.10, both=False))
    return tuple(out)


def eyes(m, head, draw, skin_col, glow=.9, z=.868, gap=.043):
    at = (0, -.22, z)
    face(m, head, style='bead', at=at, size=(.040, .028), gap=gap, iris=skin_col, pupil=skin_col, rim=skin_col,
         mouth=None, cheek=None, brow=None, nose=None, skin_col=skin_col)
    own_eyes(m, head, at, gap, (.062, .044), draw, offset=.0045, glow=glow, dense=3.0, tex=128)


def brows(m, cols, z=.904, y=-.150, size=(.052, .026, .018), tilt=17):
    """压在眼睛上面的两道眉骨：里头低外头高"""
    mid, hi, lo = cols
    sols = [rock_pts((.045, y, z), size, (0, -tilt, 0), n=12, box=3.6, seed=81, jit=.06)]
    m.add(flat_part('brow.L', sols, mid, hi=hi, lo=lo, bone='head', both=True, sharp=14.))


def finish(m, extra=None):
    """动作上的小修：倒下、走路时别插地"""
    def tweak(cw):
        if extra:
            extra(cw)
    if extra:
        return clip_tweak(m, tweak)
    return m
