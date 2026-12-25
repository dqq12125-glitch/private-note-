# 天响 / 天歌 自用（下划线开头，all.js 不当怪兽）：_oldb_dragon 里的飘带和背鳍各换一个小改版，共用的那份不动。
#   飘带梢头照原画斜着一刀剪平（原来每条都是燕尾，原画一条燕尾都没有）；背鳍只留看得见的那几片，矮一点、连成一排
import numpy as np
from kit import *
from kit.base import Part
import mons._oldb_dragon as ob
from mons._oldb_dragon import SEAT

_ribbon, _streamers = ob.ribbon, ob.streamers


def ribbon(name, pts, w, front, back, bone='body', n=22, slant=.72, **kw):
    """斜着剪平的梢头：一边长、一边短，中间那两点落在斜线上"""
    kw.pop('cut', None)
    p = _ribbon(name, pts, w, front, back, bone=bone, n=n, cut=.75, **kw)
    V = np.array(p.v, float); k0 = n * 4
    end, prev = V[k0 - 4:k0].mean(0), V[k0 - 8:k0 - 4].mean(0); T = unit(end - prev)
    a, b = V[k0 + 2], V[k0 + 3]
    a = a + T * (w * slant - (a - end) @ T); b = b + T * (w * .10 - (b - end) @ T)
    h = (V[k0] - V[k0 + 1]) / 2; mid = (a + b) / 2
    V[k0], V[k0 + 1], V[k0 + 2], V[k0 + 3] = mid + h, mid - h, a, b
    p.v = V
    # 豁口填平以后，梢头那截正反两面各缺一小片三角：补上（朝向跟着原来那圈面走）
    e = (n - 1) * 4; F = [list(f) for f in p.f]; tri = next(f for f in F if set(f) == {e, k0 + 2, k0}); i = tri.index(e)
    ok = tri[(i + 1) % 3] == k0 + 2
    for f in ([e, k0, e + 1], [k0 + 1, e + 3, e + 2]):
        F.append(f if ok else f[::-1])
    p.f = F
    return p


def streamers(m, pal, coil, drop=('rib_n3',)):
    """drop = 不要的那几条：胸前那条短的和底下身子同色，贴在上面看着像划痕"""
    ob.ribbon = ribbon
    try:
        _streamers(m, pal, coil)
    finally:
        ob.ribbon = _ribbon
    m.parts = [p for p in m.parts if p.name not in drop]


def crest(m, pal, coil, path, H=(.020, .029, .034, .033, .027, .019), step=.036):
    """座位后面背脊上一道小白鳍：一整条薄鳍，边上一片一片往后倒的圆齿；只长在身子还平着的那一段"""
    n = len(H); V, F, U = [], [], []
    for i in range(n + 1):                                         # 每片的前沿、齿尖；鳍底埋进皮里
        f = (SEAT - .035 + i * step) / path.L
        at, nn = (np.asarray(v, float) for v in path.surf(f, (0, 0, 1), .95)); t = np.asarray(path.tan(f), float); sd = unit(np.cross(t, nn))
        h = H[min(i, n - 1)]; g = 0. if i in (0, n) else H[i - 1] * .42      # 两片之间的缺口有多高
        V += [at + sd * .007 - nn * .012, at - sd * .007 - nn * .012, at + nn * g + sd * .0022, at + nn * g - sd * .0022]
        U += [f] * (8 if i < n else 4)
        if i < n:
            q = at + t * step * .30 + nn * h * .82; r_ = at + t * step * 1.06 + nn * h
            V += [q + sd * .0022, q - sd * .0022, r_, at + t * step * .62 + nn * h * 1.02]
    S = 8
    for i in range(n):
        a, b = i * S, (i + 1) * S
        F += [[a, b, b + 2, a + 7], [a, a + 7, a + 4, a + 2], [b + 2, a + 6, a + 7], [b + 1, a + 1, a + 7, b + 3], [a + 1, a + 3, a + 5, a + 7], [b + 3, a + 7, a + 6],
              [a + 2, a + 4, a + 5, a + 3], [a + 4, a + 7, a + 5], [b + 2, b + 3, a + 6]]
    F += [[0, 2, 3, 1], [n * S, n * S + 1, n * S + 3, n * S + 2]]
    V = np.array(V, float); c = V.mean(0); vol = sum(np.dot(V[q[0]] - c, np.cross(V[q[k]] - c, V[q[k + 1]] - c)) for q in F for k in range(1, len(q) - 1))
    if vol < 0: F = [q[::-1] for q in F]
    w = coil.blend(np.maximum(np.array(U), coil.f0))              # 一节一节跟着身子弯，不是整条硬的
    m.add(Part('crest', V, F, skin=Skin(pal['white'], shade=0), w={k: v for k, v in w.items() if v.max() > .002}, sharp=40, line=.45, keep=True))
