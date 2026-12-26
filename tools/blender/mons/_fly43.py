# 第 43 批补动作自用的小工具（下划线开头，all.js 不会把它当怪兽）：
# 翅膀从收着的静止姿势对齐到指定方向、身子绕胯前倾、另外写几条动作。只改骨头姿势，不碰模型。
import math
import numpy as np
from kit import *
from kit.anim import _ClipWriter

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


def R(axis, d):
    return (axis, float(math.radians(d)))


def mirx(v):
    return np.asarray(v, float) * (-1, 1, 1)


def ss(t):
    t = min(max(t, 0.), 1.)
    return t * t * (3 - 2 * t)


def pitched(p, pivot, deg):
    """点 p 绕过 pivot 的横轴往前倾 deg 度以后在哪"""
    a = math.radians(deg)
    d = np.asarray(p, float) - pivot
    return np.asarray(pivot, float) + (d[0], d[1] * math.cos(a) - d[2] * math.sin(a), d[1] * math.sin(a) + d[2] * math.cos(a))


class Wing:
    """一对翅膀在静止姿势里的方向：d 根到尖，c 前缘到后缘（都写 +X 那只）"""

    def __init__(self, root, tip, chord):
        self.d = unit(np.asarray(tip, float) - root)
        c = np.asarray(chord, float)
        self.c = unit(c - self.d * (self.d @ c))

    def aim(self, s, d1=(1, 0, 0), c1=(0, 1, 0)):
        """把第 s 边（+1 左，-1 右）翅膀转到：长度朝 d1、后缘朝 c1（d1、c1 按 +X 那边写）"""
        from mathutils import Matrix
        f = (lambda v: unit(np.asarray(v, float))) if s > 0 else (lambda v: unit(mirx(v)))

        def frame(d, c):
            d = f(d)
            c = f(c)
            c = unit(c - d * (d @ c))
            return Matrix((tuple(d), tuple(c), tuple(np.cross(d, c)))).transposed()
        q = (frame(d1, c1) @ frame(self.d, self.c).transposed()).to_quaternion()
        ax, an = q.to_axis_angle()
        return (tuple(ax), float(an))

    def bend(self, s, deg):
        """外节相对内节往翼面上方（+）/下方（-）弯"""
        d, c = self.d, self.c
        up = unit(np.cross(d, c))
        if s < 0:
            d, up = mirx(d), mirx(up)
        return R(tuple(unit(np.cross(d, up))), deg)

    def fold(self, s, deg):
        """外节在翼面里往后缘方向折（收翅）"""
        d, c = (self.d, self.c) if s > 0 else (mirx(self.d), mirx(self.c))
        return R(tuple(unit(np.cross(d, c))), deg)


def raise_(s, deg):
    return R(Y, -s * deg)


def sweep(s, deg):
    return R(Z, s * deg)


class Pose:
    def __init__(self, cw, f):
        self.cw, self.f = cw, f

    def __call__(self, bone, *rots, loc=None, scale=None):
        self.cw.set(self.f, bone, rot=list(rots) if rots else None, loc=None if loc is None else tuple(float(v) for v in loc),
                    scale=scale)


def clips(m, table, fix=None, tol=None):
    """table = {名字: (帧数, 循环吗, fn(turn, u))}，u 是 0..1（循环动作首尾同一姿势）；fix(cw) 改原有的标准动作
    tol=(平移, 转动) 抽稀关键帧放宽一点（动作多、快超体积的那几只用）"""
    def hook(cw):
        if cw.name in table:
            return
        if fix:
            fix(cw)
        if cw.name != 'happy':
            return
        for name, (span, loop, fn) in table.items():
            a = _ClipWriter(cw.info, name, span, loop=loop)
            for f in range(1, span + 2):
                fn(Pose(a, f), (f - 1) / span)
            a.commit(**(dict(tol_loc=tol[0], tol_rot=tol[1]) if tol else {}))
    return clip_tweak(m, hook)


STD = ('idle', 'walk', 'run', 'attack', 'cast', 'hit', 'faint', 'happy')


def still(cw, bones):
    """新加的骨头在原有动作里不许自己动（跟着父骨头走，原来的动作一点不变）"""
    for b in bones:
        cw._data.pop(b, None)


def inverse(rots):
    """一串转动倒过来做（挂在翅膀上的护肩用它抵消翅膀，留在肩膀上不动）"""
    return [(a, -v) for a, v in reversed(rots)]


def bird_air(W, *, flap, hip, height, pitch, hover, amp=38, tip_amp=24, base=8, tail=0., tail_wave=8, head=.84,
             legs=58, toes=0., feet=('L', 'R'), pads=False, sweep_back=4, tail_loc=(0, 0, 0)):
    """鸟的扇翅 / 滑翔一帧：身子绕胯放平，两节翅膀张开，腿往后收
    hip 胯的高度、height 身子中心的高度、hover 离地多高"""
    P0 = np.array([0, 0, hip])

    def fn(P, u, B):
        t = 2 * math.pi * u
        th = pitch + (1.2 * math.sin(t - .5) if flap else 0)
        dy = (height - hip) * math.sin(math.radians(pitch))
        P('root', loc=(0, dy, hover + (.030 if flap else .012) * math.cos(t)))
        P('body', R(X, th), loc=pitched(B, P0, th) - B)
        P('head', R(X, -pitch * head + (2.5 * math.sin(t - .9) if flap else 0)))
        if tail is not None:
            # tail_loc：身子放平、头抬起来时后背会往里缩一点，尾根跟着挪进去才不脱开
            P('tail1', R(X, tail + (tail_wave if flap else 2.5) * math.sin(t - 1)), loc=tail_loc)
        up = base + amp * math.sin(t) if flap else base + 2 + 2.0 * math.sin(t)
        bend = tip_amp * math.sin(t - .9) if flap else 6 + 2 * math.sin(t - .9)
        for s, k in ((1, 'L'), (-1, 'R')):
            rots = [W.aim(s, (1, .03, 0), (0, 1, 0)), sweep(s, sweep_back + (6 * math.cos(t) if flap else 0)),
                    raise_(s, up), R(X, -th)]
            P('wing.' + k, *rots)
            P('wing.tip' + k, W.bend(s, bend))
            if pads:
                P('prop.pad' + k, *inverse(rots))
            P('leg.' + k, R(X, legs + (5 * math.sin(t - .8) if flap else 0)))
            if toes:
                P('toe.' + k, R(X, toes))
    return fn
