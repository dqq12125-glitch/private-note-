# 第 32 批自用（下划线开头，all.js 不当怪兽）：把标准动作里翅膀的转动拆成「绕前后轴抬落 Y、绕竖轴前后扫 Z、翻面 X」，
# 改完再写回去——翅膀抬太高会切进后脑勺，压太低会插进肚子，一只一只按自己的身子收着点。
import math
from mathutils import Quaternion

Y, Z, X = (0, 1, 0), (0, 0, 1), (1, 0, 0)


def rework(cw, bones, fn):
    """fn(k, y, z, x, f) → (y, z, x)，k = 'L' / 'R'，角度都换算成左边那只的：
    y 正 = 往下压、负 = 往上抬；z 正 = 往后收、负 = 往前合；f 第几帧"""
    info = cw.info
    for b in bones:
        d = cw._data.get(b)
        if not d:
            continue
        s = 1. if b.lower().endswith('l') else -1.
        R = info._inv3[b].to_quaternion() if hasattr(info._inv3[b], 'to_quaternion') else info._inv3[b]
        for f in list(d):
            w = R.inverted() @ Quaternion(d[f]['q']) @ R
            e = w.to_euler('YZX')
            y, z, x = (math.degrees(v) for v in (e.y, e.z, e.x))
            y, z, x = fn('L' if s > 0 else 'R', y * s, z * s, x, f)
            cw.set(f, b, rot=[(Y, math.radians(y * s)), (Z, math.radians(z * s)), (X, math.radians(x))])


def clampd(v, lo, hi):
    return min(max(v, lo), hi)


def prune(cw, loc=.010, scl=.03, skip=()):
    """小到看不出来的通道不写：位移最大不到 loc、缩放最大差不到 scl 的归零，省文件"""
    for b, d in cw._data.items():
        if b.startswith(('lid.', 'prop.')) or b in skip:
            continue
        for k, rest, tol in (('l', 0., loc), ('s', 1., scl)):
            if max(abs(x - rest) for r in d.values() for x in r[k]) < tol:
                for r in d.values():
                    r[k] = (rest,) * 3


def calm(cw, bone, gain):
    """这根骨头的转动只留 gain 成"""
    for r in cw._data.get(bone, {}).values():
        r['q'] = tuple(Quaternion().slerp(Quaternion(r['q']), gain))
