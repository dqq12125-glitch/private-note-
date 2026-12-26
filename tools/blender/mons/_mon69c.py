# mon-69 第二轮验收时补的小帮手（不当怪兽）：照着皮的朝向贴的圆三角鼻子
import numpy as np
from kit import *


def nose_on(m, body, at, w, h, col, hi, ink, thick=.030, lift=.20, edge=.0060, name='nose', bone='head'):
    """扁扁的圆三角鼻子：朝着那块皮的方向贴，下半截不会陷进去；外面一圈细墨边画在鼻子自己身上，不另垫一片"""
    p, n = surface_at(body, at, (0, -1, .10))
    p, n = np.asarray(p, float), unit(np.asarray(n, float) * np.array([0, 1, 1]))
    up = unit(np.array([0, 0, 1.]) - n * n[2])
    e = Puff([(-w * .50, h * .16), (-w * .36, h * .50), (0, h * .56), (w * .36, h * .50), (w * .50, h * .16), (w * .20, -h * .40), (0, -h * .50),
              (-w * .20, -h * .40)], at=tuple(p + n * thick * lift), dir=tuple(up), face=tuple(n), thick=thick, rim=thick * .34)
    k = 1 - 2 * edge / h
    q = e.part(name, Skin(ink, e.fill(col, [(-w * .50 * k, h * .16), (-w * .36 * k, h * .50 * k), (0, h * .56 * k), (w * .36 * k, h * .50 * k), (w * .50 * k, h * .16),
                                            (w * .20 * k, -h * .40 * k), (0, -h * .50 * k), (-w * .20 * k, -h * .40 * k)], sides='front'),
                          e.fill(hi, [(-w * .30, h * .24), (-w * .20, h * .37), (w * .06, h * .39), (w * .02, h * .24)], sides='front')),
               bone=bone, tris=110, voxel=.004)
    q.line = 0                       # 墨边已经画在自己身上，不再加外描边（不然鼻子四周会露出几截断线）
    m.add(q)
    return q


def toe_lines(c, xs, zs, y=.10):
    """脚趾缝：在脚的正前面、每个 x 上从低到高一条线（点都落在黏土表面上）"""
    return [[tuple(np.asarray(c.surface((x, y, z), (0, -1, 0))[0], float)) for z in zs] for x in xs]


def shade_under(body, z0, z1, hw, bone='body'):
    """肚皮最底下和脚相接的那圈小圆角，法线会朝上，亮成一块块碎斑：把这一带的法线压成朝下（z0 处最朝下，到 z1 恢复原样），阴影就是干净的一片"""
    if body.n is None:
        return body
    n = np.asarray(body.n, float).copy(); v = np.asarray(body.v, float)
    w = np.asarray(body.w.get(bone, np.ones(len(v))), float) if body.w else np.ones(len(v))
    t = np.clip((v[:, 2] - z0) / (z1 - z0), 0, 1)
    cap = -.80 + 1.0 * t                                  # 法线的 z 最多到这儿
    on = (v[:, 2] < z1) & (v[:, 1] < 0) & (np.abs(v[:, 0]) < hw) & (w > .35)
    n[on, 2] = np.minimum(n[on, 2], cap[on])
    n[on] /= np.linalg.norm(n[on], axis=1)[:, None]
    body.n = n.astype(np.asarray(body.n).dtype)
    return body
