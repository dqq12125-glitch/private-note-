# 山峰翼龙、巅峰龙王一家共用的东西（下划线开头，all.js 不当怪兽）：配色、尖角、翼膜、脸上的花纹、眼睛、开翅
# 尖角 / 翼膜的做法照 duskdragon.py
import math
import numpy as np
from kit import *
from kit.anim import _ClipWriter
from kit.face import VectorCanvas
from kit.base import catmull
from kit.parts import _tube_mesh, _wrap_part
from kit.puff import _polyline_d
from mons._mon30 import in_poly, ink_line, slim, trim_eyes

BODY, SHADE, DEEP = '#6b69b8', '#54529d', '#44428a'
LIGHT, LIGHT_D = '#cfe2fb', '#97b8e2'
SILVER, SILVER_D, INK = '#bcc3d6', '#848dab', '#1f1d4a'
MEMB, MEMB_D, BONE = '#a6f0ff', '#63c6ee', '#6967b4'
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
# 翅膀静止时的两个方向：膜往外往后、正面朝前外
MEM0, OUT0 = (.80, .60, 0), (.60, -.80, 0)


def clips(m, table, fix=None):
    """另外的动作：table = {名字: (帧数, 循环吗, fn(turn, u))}，关键帧抽稀放宽一点（动作多，不然超体积）"""
    def hook(cw):
        if fix and cw.name not in table:
            fix(cw)
        if cw.name != 'happy':
            return
        for name, (span, loop, fn) in table.items():
            a = _ClipWriter(cw.info, name, span, loop=loop)
            for f in range(1, span + 2):
                def turn(b, *rots, loc=None, scale=None):
                    a.set(f, b, rot=list(rots) or None, loc=loc, scale=scale)
                fn(turn, (f - 1) / span)
            slim(a, step=4)
            a.commit(tol_loc=.010, tol_rot=.028, tol_scl=.015)
    return clip_tweak(m, hook)


def cone(name, pts, radii, col, bone, bands=None, segs=6, samples=10):
    layers = []
    if bands:
        layers.append(gradient(bands[0], axis=(0, 0, -1), lo=-bands[2], hi=-bands[1]))
    mesh = _tube_mesh(pts, radii, segs=segs, samples=samples, round_cap=0)
    return strip_decal(_wrap_part(name, *mesh, Skin(col, *layers), bone=bone))


def stick(part, body, at):
    """让零件和它底下那块皮走得一模一样：照抄根部最近那个点的权重（颈后的尖、肩上的晶石不会再浮起来）"""
    i = int(np.argmin(((np.asarray(body.v) - np.asarray(at, float)) ** 2).sum(1)))
    part.w = {b: np.full(len(part.v), float(w[i]), np.float32) for b, w in body.w.items() if w[i] > .02}
    return part


def thin_out(P, tol):
    """闭合轮廓抽点：只留拐弯处的点"""
    P = np.asarray(P, float)
    keep = np.zeros(len(P), bool)

    def go(a, b):
        keep[a] = keep[b % len(P)] = True
        if b - a < 2:
            return
        A, B = P[a], P[b % len(P)]
        d = B - A
        L = max(float(np.hypot(*d)), 1e-9)
        q = P[a + 1:b] - A
        e = np.abs(q[:, 0] * d[1] - q[:, 1] * d[0]) / L if L > 1e-6 else np.hypot(q[:, 0], q[:, 1])
        k = int(np.argmax(e))
        if e[k] > tol:
            go(a, a + 1 + k); go(a + 1 + k, b)
    far = int(np.argmax(np.hypot(*(P - P[0]).T)))
    go(0, far); go(far, len(P))
    return P[keep]


def membrane(w, inner, arm, tol=.0062, thin=.0055, thick=.017):
    """蝙蝠翅膀直接铺网格（不走体素）：边是一条干净的弧线，里面只放几个点；arm 是前臂那条线，越靠近越厚"""
    from mathutils import Vector
    from mathutils.geometry import delaunay_2d_cdt
    E = thin_out(w.poly, tol)
    E = E[np.linalg.norm(E - np.roll(E, 1, 0), axis=1) > 1e-4]          # 重合的点会让法线算出空值
    if ((E[:, 0] * np.roll(E[:, 1], -1) - np.roll(E[:, 0], -1) * E[:, 1]).sum()) < 0:
        E = E[::-1]
    n = len(E)
    P = np.vstack([E, np.asarray(inner, float)])
    vs, _, tri, _, _, _ = delaunay_2d_cdt([Vector(p) for p in P], [(i, (i + 1) % n) for i in range(n)], [list(range(n))], 1, 1e-6)
    Q = [np.array(tuple(v)) for v in vs]
    T = []
    for f in tri:                                               # 三个角都在边上的三角形中间加一个点，正反两面才不会贴在一起
        if max(f) < n:
            Q.append((Q[f[0]] + Q[f[1]] + Q[f[2]]) / 3)
            c = len(Q) - 1
            T += [(f[0], f[1], c), (f[1], f[2], c), (f[2], f[0], c)]
        else:
            T.append(tuple(f))
    Q, tri = np.array(Q), T
    a = np.asarray(arm, float)
    d = np.full(len(Q), 9.)
    for A, B in zip(a[:-1], a[1:]):
        t = np.clip(((Q - A) @ (B - A)) / ((B - A) @ (B - A)), 0, 1)
        d = np.minimum(d, np.hypot(*(Q - A - t[:, None] * (B - A)).T))
    h = thin + (thick - thin) * np.exp(-(d / .05) ** 2)
    edge_d = np.full(len(Q), 9.)                                # 离膜边很近的点厚度跟着收，尖角上的细长三角才不会斜看翻面
    for A, B in zip(E, np.roll(E, -1, 0)):
        t = np.clip(((Q - A) @ (B - A)) / ((B - A) @ (B - A)), 0, 1)
        edge_d = np.minimum(edge_d, np.hypot(*(Q - A - t[:, None] * (B - A)).T))
    h = np.minimum(h, .55 * edge_d)
    e = np.roll(E, -1, 0) - E
    m_ = np.stack([e[:, 1], -e[:, 0]], 1); m_ /= np.linalg.norm(m_, axis=1)[:, None]
    m_ = m_ + np.roll(m_, 1, 0); m_ /= np.linalg.norm(m_, axis=1)[:, None]
    V, N, F = [], [], []
    for side in (1, -1):
        b = len(V)
        for i, (x, y) in enumerate(Q):
            edge = i < n
            V.append(w.at(x, y, 0 if edge else side * h[i]))
            N.append(w.M @ (np.array([m_[i][0] * .75, m_[i][1] * .75, side]) if edge else np.array([0, 0, side], float)))
        for f in tri:
            A, B, D = Q[list(f)]
            ccw = (B - A)[0] * (D - A)[1] - (B - A)[1] * (D - A)[0] > 0
            F.append([b + int(k) for k in (f if ccw == (side > 0) else f[::-1])])
    V, N = np.array(V), unit(np.array(N))
    f = F[0]
    if np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]) @ N[f].mean(0) < 0:
        F = [f[::-1] for f in F]
    k = len(F) // 2                                             # 正反两面的三角交错着排：膜边上深度一样的像素不会全让背面那层抢走
    F = [q for i in range(k) for q in ((F[i], F[i + k]) if i % 2 else (F[i + k], F[i]))]
    return V, F, N


def _child(parent_rot, axis, angle):
    """父骨头转过 parent_rot 以后，想让子骨头绕世界 axis 转 angle 度：换回静止姿势里的轴"""
    from mathutils import Quaternion, Vector
    ax, a = parent_rot
    v = Quaternion(Vector(ax), a).inverted() @ Vector(axis)
    return (tuple(v), float(math.radians(angle)))



def bone_line(w, pts, hw, rim, soft=.0042, shade=False):
    """翼膜上的一根骨头：hw 半宽，外面 rim 比例是墨边；shade 在下沿膜上再压一条影子"""
    C = catmull(np.asarray(pts, float), max(len(pts) * 6, 12))

    def f(ctx, cur):
        x, y, _ = w.local(ctx.pos)
        d = _polyline_d(x, y, C)[0]
        if shade:
            d2 = _polyline_d(x + .010, y + .006, C)[0]
            cur = mix(cur, MEMB_D, aa_mask((d2 - hw - .004).astype(np.float32), soft)[:, None])
        cur = mix(cur, INK, aa_mask((d - hw).astype(np.float32), soft)[:, None])
        return mix(cur, BONE, aa_mask((d - hw * (1 - rim)).astype(np.float32), soft)[:, None]).astype(np.float32)
    return f


def wing_pair(m, out, at, face, size, wrist, claw, tip, spars, inner, arm, split, bands, sw=.022, tol=.0062, hook=(.034, .029, .003)):
    """一对蝠翼。坐标是翼面里的 (往外, 往上)；wrist 腕、claw 爪尖、tip 外节指向、spars 三根指骨、
    split=(起, 止) 沿 x+.1y 把权重从内节过渡到外节、bands 前缘上的银纹中心点"""
    w = Puff(out, at=at, dir=(0, 0, 1), face=face, thick=.044, rim=.01, cup=.04, size=size)
    P = lambda *q: np.array(q, float) * size
    m.bone('wing.L', 'spine2', w.at(0, 0), w.at(*P(*wrist)), both=True)
    m.bone('wing.tipL', 'wing.L', w.at(*P(*wrist)), w.at(*P(*tip)))
    m.bone('wing.tipR', 'wing.R', mirror(w.at(*P(*wrist))), mirror(w.at(*P(*tip))))
    layers = [w.along(MEMB_D, .0, .2)]
    # 指骨和前臂：墨边、骨色一次画完，边放软一点（斜线在小贴图上不起锯齿）
    layers += [bone_line(w, P(*path), sw, .38, shade=True) for path in spars]
    layers += [bone_line(w, P(*path), wd + .010, .010 / (wd + .010)) for path, wd in arm]
    for a, b in bands:
        layers.append(w.line(SILVER, P(a, b), .0115))
    lead = []
    for path, _ in arm:
        lead += [p for p in path if not lead or p != lead[-1]]
    V, F, N = membrane(w, P(*inner), P(*lead), tol=tol)
    part = Part('wing.L', V, F, Skin(MEMB, *layers, shade=.08), bone='wing.L', n=N, line=.8)
    x, y, _ = w.local(part.v)
    f = smoothstep(split[0] * size, split[1] * size, x + .1 * y)
    part.w = {'wing.L': (1 - f).astype(np.float32), 'wing.tipL': f.astype(np.float32)}
    add_lr(m, part)
    a, b, c = claw
    a = ((a[0] + wrist[0]) / 2, (a[1] + wrist[1]) / 2)            # 爪根压进腕骨里，不然检查说悬空
    m.add(cone('hook.L', [w.at(*P(*a)), w.at(*P(*b)), w.at(*P(*c))], hook, SILVER, 'wing.L', segs=6, samples=6), both=True)
    return w


class HeadMap:
    """把头摊平来画：x = 从正前方往两边绕过多少（弧度，左右共用一份），y = 离头心多高（单位是头的半径 S）"""
    def __init__(self, o, S):
        self.o, self.S = np.asarray(o, float), S

    def local(self, P):
        q = np.asarray(P, float) - self.o
        return np.arctan2(np.abs(q[..., 0]), -q[..., 1]), q[..., 2] / self.S, 0.


def head_paint(hm, prims, mask, jaw, mouth, silver=(), silver_d=(), light=(), dots=()):
    """头上整套花纹：头和嘴筒是蓝紫的，只有眼睛周围一块和下颌是浅色；再画嘴线、银色卷纹、脑门水滴。
    线都是 [(x, y, 半宽), …]（HeadMap 的坐标），两边一样粗的地方一眼看不出断"""
    S = hm.S
    m_, j_ = in_poly(hm, smooth_poly(mask)), in_poly(hm, smooth_poly(jaw))

    def base(ctx, cur):
        on = np.isin(ctx.prim, prims)
        cur = mix(cur, LIGHT, (aa_mask(m_(ctx) * S, .0016) * on)[:, None])
        k = j_(ctx) * S
        on = on | (hm.local(ctx.pos)[1] > -1.05)                       # 下颌和脖子接着的地方不按零件切，边才不毛
        cur = mix(cur, LIGHT, (aa_mask(k, .0016) * on)[:, None])
        return mix(cur, LIGHT_D, (smoothstep(-.52, -.78, hm.local(ctx.pos)[1]) * (k < 0) * on * .55)[:, None]).astype(np.float32)
    ls = [base] + [ink_line(hm, SILVER, q, soft=.0014 / S) for q in silver] + [ink_line(hm, '#a3aac4', q, soft=.0014 / S) for q in silver_d]
    ls += [ink_line(hm, '#dcebfe', q, soft=.0014 / S) for q in light]
    ls += [ink_line(hm, c, [(x - .004, y, w), (x, y, w), (x + .004, y, w)], soft=.0014 / S) for x, y, w, c in dots]
    return ls + [ink_line(hm, INK, mouth, soft=.0012 / S)]


def drake_eye(side, size, narrow=False):
    """眼白 + 深蓝大眼珠，上眼皮一条粗墨线一直甩成外眼角的睫毛；narrow = 斜着眯起来的王者眼"""
    cv = VectorCanvas(size, size, aa=9)
    f = lambda P: smooth_poly([(q[0] * side, *q[1:]) for q in P])
    if narrow:
        rim = [(-.95, -.60, 1), (-.80, -.14), (-.44, .26), (.06, .46), (.50, .56), (.98, .88, 1), (.84, .36), (.68, -.08), (.38, -.50),
               (-.08, -.68), (-.54, -.70)]
        eye = [(-.74, -.54, 1), (-.60, -.18), (-.28, .08), (.10, .22), (.52, .28, 1), (.54, -.04), (.32, -.38), (-.06, -.53), (-.48, -.56)]
        iris, spark, r1 = (.02, -.10, .34, .42), (-.12, .02), (.115, .13)
        extra = None
    else:
        rim = [(-.84, -.34), (-.80, .18), (-.52, .62), (-.08, .82), (.34, .74), (.64, .60), (.98, .74, 1), (.84, .38), (.70, .10),
               (.66, -.28), (.46, -.66), (.0, -.86), (-.50, -.76)]
        eye = [(-.70, -.32), (-.64, .08), (-.40, .38), (-.04, .48), (.30, .43), (.54, .22), (.56, -.08), (.50, -.36), (.32, -.62), (-.02, -.75),
               (-.43, -.65)]
        extra = [(.60, .34), (.98, .26, 1), (.66, .02)]
        iris, spark, r1 = (-.06, -.04, .47, .62), (-.21, .18), (.15, .17)
    if extra:
        cv.fill(cv.sd_polygon(f(extra)), INK)
    cv.fill(cv.sd_polygon(f(rim)), INK)
    e = cv.sd_polygon(f(eye))
    cv.fill(e, '#f4f8ff')
    cv.push_clip(e)
    x, y, a, b = iris
    cv.fill(cv.sd_ellipse(x * side, y, a, b), '#23205a')
    cv.fill(cv.sd_ellipse(x * side, y - b * .52, a * .66, b * .38), '#7a74c4', soft=.05)
    cv.fill(cv.sd_ellipse(x * side, y + .02, a * .60, b * .56), '#17153f', soft=.03)
    cv.fill(cv.sd_ellipse(.0, eye[3][1] + .04, .80, .12), '#5a5796', alpha=.45, soft=.06)
    cv.fill(cv.sd_ellipse(x * side + spark[0], spark[1], *r1), '#ffffff')
    cv.fill(cv.sd_ellipse(x * side + .16, y - b * .50, r1[0] * .42, r1[1] * .42), '#ffffff')
    cv.pop_clip()
    return cv.render()


def drake_face(m, body, at, size, gap, narrow=False, tilt=0., sink=0.):
    """眼睛（睫毛和眼睛画在同一张贴图里，不会断开）；嘴、花纹都画在头皮上"""
    face(m, body, style='bead', at=at, size=size, gap=gap, tilt=tilt, iris='#6a5fb0', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=LIGHT)
    eyes_paint(m, painter=drake_eye, narrow=narrow)
    trim_eyes(m)
    for p in m.parts:                                           # 眼睛贴片往脸上贴近一点，从斜后方看不露背面
        if p.name in ('eye.L', 'eye.R'):
            p.v = np.asarray(p.v) - np.asarray(p.n) * sink


def spread(cw, turn_out, lean, tip):
    """施法时翅膀往外、往上张开：根部往外转正、往外倒一点（绝不往脖子那边合），外节再往上扬"""
    n = cw.span
    for f in range(1, n + 2):
        u = (f - 1) / n
        e = float(smoothstep(0, .38, u) * (1 - smoothstep(.66, 1., u)))
        b = e * (1 + .10 * math.sin(6 * math.pi * u))
        for s, k in ((1, 'L'), (-1, 'R')):
            cw.set(f, 'wing.' + k, rot=[(Z, math.radians(-s * turn_out * e)), (Y, math.radians(s * lean * b))])
            cw.set(f, 'wing.tip' + k, rot=[(Y, math.radians(-s * tip * b))])
