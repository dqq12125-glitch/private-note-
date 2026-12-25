# 第 49 批自用的小工具：按方位角往身上点斑点；颜料一家的配色
import math
import numpy as np
from kit import *

# 颜料一家：紫身、淡紫肚皮、柠檬黄斑点、藏青墨线
PUR, PUR_D, WHITE, SHADE = '#c369c2', '#9a4aa4', '#f6e6fc', '#d9bce6'
YEL, NAVY, EYE_LO, EYE_HI = '#fee837', '#242955', '#6f9cbc', '#384c72'


def around(c, ang, z, r, ax=(0, 0)):
    """在身上点一个斑：ang 是方位角（0 正面，90 = +X 侧，180 背后），从中轴往外找表面。返回 (x, y, z, r)"""
    a = math.radians(ang)
    d = (math.sin(a), -math.cos(a), 0)
    p, _ = c.surface((ax[0], ax[1], z), d)
    return (float(p[0]), float(p[1]), float(p[2]), r)


def above(c, x, y, z0, r):
    """头顶、背上的斑：从 (x, y, z0) 竖直往上找表面"""
    p, _ = c.surface((x, y, z0), (0, 0, 1))
    return (float(p[0]), float(p[1]), float(p[2]), r)


def front(c, x, z, r, y=0.):
    """正面看得见的斑：从 (x, y, z) 往前找表面"""
    p, _ = c.surface((x, y, z), (0, -1, 0))
    return (float(p[0]), float(p[1]), float(p[2]), r)
