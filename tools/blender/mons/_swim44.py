# 第 44 批补动作自用的小工具（下划线开头，all.js 不会把它当怪兽）：只加动作，不碰模型的样子。
# 1. 另外几条动作只在几个约定的时刻打关键帧，中间走圆弧插值（省地方）；
# 2. 贴地：按做好的网格量最低点，把整只放到指定高度；
# 3. 盘着的身子：沿中线分成一串骨头，拉直 / 游动时按弧长重新摆（接着不断开）。
import math
import numpy as np
from kit import *
from kit.anim import _ClipWriter
from mons._ride43 import tidy

__all__ = ['X', 'Y', 'Z', 'clips', 'upright', 'paddle', 'Coil', 'ss', 'dragon_moves']

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


def ss(t):
    t = min(max(float(t), 0.), 1.)
    return t * t * (3 - 2 * t)


def _slerp(a, b, t):
    c = float(a @ b)
    if c < 0:
        b, c = -b, -c
    if 1 - c < 1e-6:
        q = a * (1 - t) + b * t
        return q / np.linalg.norm(q)
    o = np.arccos(min(c, 1.))
    return (np.sin((1 - t) * o) * a + np.sin(t * o) * b) / np.sin(o)


def _key_at(cw, frames):
    """所有骨头只在 frames 这几帧打关键帧，中间插值"""
    for b, d in list(cw._data.items()):
        for k in 'qls':
            v = {f: np.array(d[f][k], float) for f in frames}
            for a, c in zip(frames[:-1], frames[1:]):
                for i in range(a, c + 1):
                    t = (i - a) / (c - a)
                    w = _slerp(v[a], v[c], t) if k == 'q' else v[a] * (1 - t) + v[c] * t
                    cw._slot(b, i)[k] = tuple(float(x) for x in w)
        cw._exact_bones.add(b)


class P:
    """一帧的姿势：P(骨头, (轴, 度), …, loc=世界位移, scale=局部缩放)"""

    def __init__(self, cw, f):
        self.cw, self.f = cw, f

    def __call__(self, bone, *rots, loc=None, scale=None):
        self.cw.set(self.f, bone, rot=[(a, math.radians(d)) for a, d in rots] if rots else None, loc=loc, scale=scale)

    def rad(self, bone, *rots, loc=None, scale=None):
        self.cw.set(self.f, bone, rot=[(a, float(d)) for a, d in rots] if rots else None, loc=loc, scale=scale)

    def lean(self, deg, pivot, move=(0, 0, 0), roll=0.):
        """整只绕 pivot 往前趴 deg 度（根骨头在脚底原点，位移补回来）"""
        a = math.radians(deg)
        v = np.asarray(pivot, float)
        r = np.array([v[0], v[1] * math.cos(a) - v[2] * math.sin(a), v[1] * math.sin(a) + v[2] * math.cos(a)])
        self('root', (X, deg), loc=tuple(float(x) for x in v - r + np.asarray(move, float)))


def _settle(cw, frames, floor):
    """这几帧量一量网格最低点，把根骨头抬 / 压到离地 floor(u) 米"""
    import bpy
    from kit import anim as A
    info = cw.info
    if info.mesh_obj is None:
        return
    ad = info.arm.animation_data
    prev = ad.use_nla if ad else True
    if ad:
        ad.action = None
        ad.use_nla = False
    dg = bpy.context.evaluated_depsgraph_get()
    for f in frames:
        for pb in info.arm.pose.bones:
            pb.rotation_mode = 'QUATERNION'
            pb.rotation_quaternion = (1, 0, 0, 0)
            pb.location = (0, 0, 0)
            pb.scale = (1, 1, 1)
        A._apply_frame_pose_live(info, cw, f)
        mz = A._eval_mesh_min_z(info, dg)
        rec = cw._slot('root', f)
        R = info._inv3['root']
        from mathutils import Vector
        l = Vector(rec['l']) + R @ Vector((0, 0, floor((f - 1) / cw.span) - mz))
        rec['l'] = (l.x, l.y, l.z)
    if ad:
        ad.use_nla = prev


def clips(m, table, fix=None):
    """table = {名字: (帧数, 循环吗, 关键段数, fn(p, u), 离地)}；离地 = None 不量，数 / 函数(u) = 最低点放到多高。
    fix(cw) 改原有的标准动作"""
    def hook(cw):
        if cw.name in table:
            return
        if fix:
            fix(cw)
        if cw.name != 'happy':
            return
        for name, (span, loop, n, fn, floor) in table.items():
            a = _ClipWriter(cw.info, name, span, loop=loop)
            keys = sorted({1 + int(round(span * i / n)) for i in range(n + 1)})
            for f in range(1, span + 2):
                fn(P(a, f), (f - 1) / span)
            if floor is not None:
                _settle(a, keys, floor if callable(floor) else (lambda u, v=floor: v))
            _key_at(a, keys)
            a.commit()
    return clip_tweak(m, hook)


# ---------- 盘着的身子拉长 ----------

class Coil:
    """path 上 f0..1 这一段分成 n 节，骨头 coil1…coiln 都挂在 body 上（每节自己摆位置，原来的动作不动它）"""

    def __init__(self, m, path, n=10, f0=0., c=1.2, prefix='tail', belly=None):
        self.p, self.n, self.f0 = path, n, f0
        f = np.linspace(f0, 1, 400)
        T = path.tan(f)
        turn = np.arccos(np.clip((T[1:] * T[:-1]).sum(1), -1, 1))
        A = np.concatenate([[0], np.cumsum(turn + c * path.L * np.diff(f))])
        self.J = np.array([np.interp(A[-1] * i / n, A, f) for i in range(n + 1)])
        self.mid = (self.J[:-1] + self.J[1:]) / 2
        self.P = np.atleast_2d(path.at(self.J))                # 关节点
        D = np.diff(self.P, axis=0)
        self.len = np.linalg.norm(D, axis=1)
        T = unit(D)                                            # 每节的弦向
        self.yaw0 = np.arctan2(T[:, 0], T[:, 1])
        self.pit0 = np.arcsin(np.clip(T[:, 2], -1, 1))
        self.s = (self.mid - f0) * path.L                      # 每节离颈根多远
        self.rad = np.atleast_1d(path.rad(self.mid))
        # 肚皮原来朝哪边的（belly = [(f, 方向), …]），拉直时绕身子转回正下方
        self.roll = np.zeros(n)
        if belly is not None:
            B = interp_keys(belly, self.mid)
            for i in range(n):
                t = T[i]
                a = B[i] - t * (B[i] @ t)
                d = np.array((0, 0, -1.)) - t * -t[2]
                if np.linalg.norm(d) > .2 and np.linalg.norm(a) > 1e-3:
                    a, d = unit(a), unit(d)
                    self.roll[i] = math.atan2(float(np.cross(a, d) @ t), float(a @ d))
        self.T0 = T
        # 一节接一节：拉直只要转动、不要位移，接缝永远对得上，文件也小
        self.names = [f'{prefix}{i + 1}' for i in range(n)]
        for i, nm in enumerate(self.names):
            m.bone(nm, self.names[i - 1] if i else 'body', self.P[i], self.P[i + 1])

    def blend(self, f, root='body', root_soft=.04):
        """弧长位置 f（数组）→ 权重表：相邻三节匀着分（B 样条），颈根那头过渡给 body"""
        f = np.asarray(f, float)
        g = np.interp(f, self.J, np.arange(self.n + 1.))
        steps = [np.ones_like(f)]
        steps.append(smoothstep(self.f0 - root_soft, self.f0 + root_soft * 1.5, f))
        for i in range(1, self.n):
            u = np.clip(g - i, -1, 1)                           # 二次 B 样条：弯的几节拉直以后不起一节节的鼓包
            step = np.where(u < 0, (1 + u) ** 2 / 2, 1 - (1 - u) ** 2 / 2)
            steps.append(np.minimum(steps[-1], step))
        steps.append(np.zeros_like(f))
        names = [root] + self.names
        return {n: (steps[i] - steps[i + 1]).astype(np.float32) for i, n in enumerate(names)}

    def weigh(self, part, mask=None, lo=0., hi=1.):
        """零件上（mask 那些点）按离中线哪一处最近分给各节；lo..hi 限定只在中线这一段里找"""
        V = np.asarray(part.v, float)
        fs = np.linspace(lo, hi, 600)
        C = self.p.at(fs)
        f = np.array([fs[np.argmin(((C - v) ** 2).sum(1))] for v in V])
        # 管子两头的圆帽超出中线末端：顺着切线往外推，和接着的那一块权重一致，拉直时才不会戳出来
        f = np.clip(f + ((V - self.p.at(f)) * self.p.tan(f)).sum(1) / self.p.L, 0, 1)
        w = self.blend(f)
        if mask is not None:
            old = part.w if part.w else {part.bone: np.ones(len(V), np.float32)}
            out = {}
            for k in set(w) | set(old):
                a = np.asarray(old.get(k, np.zeros(len(V))), float)
                b = np.asarray(w.get(k, np.zeros(len(V))), float)
                mk = np.asarray(mask, float)                     # 0..1，软过渡
                out[k] = (a + (b - a) * mk).astype(np.float32)
            w = out
        part.w = {k: v for k, v in w.items() if v.max() > .002}
        part.bone = None
        return part

    def rigid(self, part, at):
        """小挂件整块跟着它根部那一处走（不变形）"""
        fs = np.linspace(self.f0, 1, 600)
        f = fs[np.argmin(((self.p.at(fs) - np.asarray(at, float)) ** 2).sum(1))]
        w = self.blend(np.full(len(part.v), f))
        part.w = {k: v for k, v in w.items() if v.max() > .002}
        part.bone = None
        return part

    def pose(self, p, yaw, z, q=1.):
        """摆成拉长的身子：yaw(s) = 这一节朝哪（弧度，0 = 正后），z(s, 半径) = 中心多高；q = 舒展了几成（0 = 照样盘着）"""
        from mathutils import Quaternion
        prev = Quaternion()
        h = float(self.P[0][2])
        for i, nm in enumerate(self.names):
            L = float(self.len[i])
            end = self.s[i] + L / 2
            dz = max(-.8 * L, min(.8 * L, float(z(end, self.rad[i])) - h))
            h += dz
            pit = math.asin(dz / L)
            R1 = Quaternion((0, 0, 1), -float(yaw(self.s[i]))) @ Quaternion((1, 0, 0), pit)
            R0 = Quaternion((0, 0, 1), -float(self.yaw0[i])) @ Quaternion((1, 0, 0), float(self.pit0[i]))
            W = R1 @ R0.inverted() @ Quaternion(tuple(float(x) for x in self.T0[i]), float(self.roll[i]))
            ax, an = (prev.inverted() @ W).to_axis_angle()
            p.rad(nm, (tuple(ax), an * q))
            prev = W


# ---------- 身子直立的鱼和鲨：趴平了游 / 驮人 / 蹲下让人上 ----------

def upright(m, deg, pivot, tails=('tail1', 'tail2'), tail_keep=.1, extra=None, wag=(11, 24), tail_lift=0., bend=(0., 0.)):
    """deg = 往前趴多少度；bend = 站着时尾巴本来就偏一边，趴下时每节往回转多少度（拨到正后方，摆起来才左右一样多）；extra(p, q, wave) = 这只自己的鳍、胳膊（q 趴了几成，wave 游动相位，None = 停着）"""
    def pose(p, q, ph):
        th = deg * q
        p.lean(th, pivot)
        p('head', (X, -(th - 6 * q) + (2 * math.sin(2 * ph) if ph is not None else 0)))
        for i, b in enumerate(tails):
            yaw = wag[i] * math.sin(ph - i * 1.3) if ph is not None else 0.
            back = th * (1 - tail_keep) if i == 0 else 0.
            p(b, (Z, yaw + bend[i] * q), (X, -back + (tail_lift * q if i == 0 else 0)))
        for k, sg in (('L', 1), ('R', -1)):
            p('ear.' + k, (Z, sg * (-10 * q + (5 * math.sin(ph - .8) if ph is not None else 0))))
        if extra:
            extra(p, q, ph)

    def swim(p, u):
        pose(p, 1., 2 * math.pi * u)

    def carry(p, u):
        pose(p, 1., None)
        p('head', (X, -(deg - 6) + 2.5 * math.sin(2 * math.pi * u)))

    def kneel(p, u):
        pose(p, ss(u / .9), None)

    def table(h0):
        return {'swim': (36, True, 8, swim, lambda u: .08 + .018 * math.sin(2 * math.pi * u)),
                'carry': (60, True, 4, carry, 0.),
                'kneel': (24, False, 6, kneel, lambda u: h0 * (1 - ss(u / .9)))}
    return table


def paddle(bone, amp, hold=0., axis=X, phase=0.):
    """一对鳍 / 胳膊划水：左右交替的幅度 amp，趴下时固定偏 hold 度"""
    def fn(p, q, ph):
        for k, sg in (('L', 1), ('R', -1)):
            w = amp * math.sin(ph + phase) if ph is not None else 0.
            p(f'{bone}.{k}', (axis, hold * q + w), (Y, -sg * (.5 * abs(w) if ph is not None else 6 * q)))
    return fn


# ---------- 盘着的龙：拉长了贴地滑、在空中像游水一样飞 ----------

def dragon_moves(m, coil, o):
    """lean = 脖子往前探多少度；H = 飞起来抬多高；wave = 尾巴摆多大（度）；
    seat = 从颈根往后这么长一段不许扭不许起伏（人坐那里）；tip = 尾尖翘多高"""
    total = float(coil.s[-1])
    z0 = o['base'] if 'base' in o else float(np.atleast_2d(coil.p.at(coil.J[0]))[0][2])   # 身子根部离地多高
    soft = lambda s: ss((s - o['seat']) / (total - o['seat']) * 1.6)          # 座位那段是 0，往尾巴越来越大

    def neck(p, q, nod=0.):
        L = o['lean'] * q
        p('spine2', (X, L * .7 + nod))
        p('neck', (X, L * .5))
        p('head', (X, -L * 1.2 - nod))

    def body(p, ph, amp, vert=0., turns=1.0, lift=0., sway=0., q=1.):
        k = 2 * math.pi * turns / total
        yaw = lambda s: math.radians(amp) * soft(s) * math.sin((ph or 0.) - s * k * 1.35) + math.radians(sway) * soft(s) ** 2
        def z(s, r):
            base = max(r, .02) + (z0 - .13)
            w = vert * soft(s) * math.sin((ph or 0.) - s * k * 1.35 + 1.4)
            return base + w + o['tip'] * ss((s - total + .45) / .45) + lift * soft(s)
        coil.pose(p, yaw, z, q)
        if o.get('extra'):
            o['extra'](p, q)                               # 这只自己的：座位上的小东西收起来

    def run(p, u):
        t = 2 * math.pi * u
        body(p, t, o['wave'] * 1.15)
        neck(p, 1., 2.5 * math.sin(2 * t))

    def fly(p, u):
        t = 2 * math.pi * u
        body(p, t, o['wave'] * .45, vert=.15)
        neck(p, 1.15, 3 * math.sin(t))

    def glide(p, u):
        t = 2 * math.pi * u
        body(p, t, o['wave'] * .22, vert=.055, turns=.8)
        neck(p, 1.1, 1.2 * math.sin(t))

    def swim(p, u):
        t = 2 * math.pi * u
        body(p, t, o['wave'])
        neck(p, .55, 2 * math.sin(t))

    def carry(p, u):
        # 停着也是活的：尾巴慢慢拨来拨去，头跟着轻轻点
        t = 2 * math.pi * u
        body(p, None, o['wave'] * .55, sway=o.get('sway', 5.) * math.sin(t))
        neck(p, .8, 1.6 * math.sin(t + .6))

    def kneel(p, u):
        # 低头，同时盘着的身子舒展开，停在和 carry 一样的身子上，人坐着不会忽然挪位置
        q = ss(u / .9)
        if o.get('uncoil'):
            body(p, None, o['wave'] * .55, q=q)
        p('spine2', (X, 26 * q))
        p('neck', (X, 22 * q))
        p('head', (X, -38 * q))

    bob = lambda h, a: (lambda u: h + a * math.sin(2 * math.pi * u))
    table = {'swim': (42, True, 8, swim, bob(.0, 0.)),
             'fly': (36, True, 8, fly, bob(o['H'], .03)),
             'glide': (60, True, 4, glide, bob(o['H'], .018)),
             'carry': (60, True, 4, carry, 0.),
             'kneel': (24, False, 6, kneel, 0.)}

    def fix(cw):
        for b in o.get('drop', ()):                          # 自带的小件骨头：标准动作里不许自己晃
            cw._data.pop(b, None)
        # 跑换成贴地滑：整套重写（眼皮、表情那几根照旧）
        if cw.name != 'run':
            for b in coil.names:
                cw._data.pop(b, None)
            # 盘着的时候尾巴也要活：still = {动作: [(第几节, 绕竖轴几度, 摆几回, 慢多少), …]}
            for i, a, n, lag in o.get('still', {'walk': [(-1, 7, 1, 0)]}).get(cw.name, ()):
                for f in range(1, cw.span + 2):
                    cw.set(f, coil.names[i], rot=[(Z, math.radians(a * math.sin(2 * math.pi * n * (f - 1) / cw.span - lag)))])
            tidy(cw, **({'tol': (.0018, .0022, .0065)} if cw.name == 'faint' else {}))   # 关键帧时间合着用省地方
            return
        cw._data = {b: d for b, d in cw._data.items() if b.startswith(('lid.', 'prop.'))}
        keys = sorted({1 + int(round(cw.span * i / 6)) for i in range(7)})
        for f in range(1, cw.span + 2):
            run(P(cw, f), (f - 1) / cw.span)
        _settle(cw, keys, lambda u: 0.)
        _key_at_bones(cw, keys)
    return clips(m, table, fix=fix)


def _key_at_bones(cw, frames):
    keep = {b: d for b, d in cw._data.items() if b.startswith(('lid.', 'prop.'))}
    for b in keep:
        del cw._data[b]
    _key_at(cw, frames)
    cw._data.update(keep)
