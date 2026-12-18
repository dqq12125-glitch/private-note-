# 回声岛 · 单独的手脚：不和身子融成一块，转起来不会把肚皮扯变形；接头的地方法线跟着身子走，站着的时候看不出缝
#
#   m.add(limb(body, [(.27, -.1, .5), (.36, -.17, .42), (.38, -.2, .33)], r=[.055, .072, .066], bone='arm.L', skin=...), both=True)
#   limb(..., more=lambda c: c.ell(...))     再往上加形状（手指头、爪子）；c 是这只手自己的黏土
import numpy as np
from .base import smoothstep, unit
from .clay import Clay

__all__ = ['limb', 'melt']


def melt(part, body, reach=.045, until=.5):
    """让零件在靠近身子的地方借用身子的法线（看起来像长在一起）；只管根部（uv.u < until）"""
    clay = getattr(body, '_clay', body)
    d = clay.eval(part.v); n = clay.grad(part.v)
    t = smoothstep(0, reach, d)
    if part.uv is not None: t = np.maximum(t, smoothstep(until * .6, until, part.uv[:, 0]))
    face = np.sum(n * part.n, 1) > -.2                            # 朝里的那一面不动
    t = np.where(face, t, 1)[:, None]
    part.n = unit(n * (1 - t) + part.n * t)
    return part


def limb(body, pts, r, ry=None, bone='arm.L', bones=None, skin=None, tris=260, name=None, more=None, k=.03, voxel=.010,
         reach=.045, until=.5, up=(0, 0, 1)):
    """一只手（脚、垂耳朵）：沿曲线的圆管，根部埋进身子里。bones 给一串骨头就是软的"""
    c = Clay(k=k)
    c.tube(pts, r=r, ry=ry, bone=bone, bones=bones, up=up, name='limb')
    if more: more(c)
    p = c.build(name or bone, skin=skin, tris=tris, voxel=voxel, face=False, sym=False)
    if not bones: p.bone, p.w = bone, None
    return melt(p, body, reach, until)
