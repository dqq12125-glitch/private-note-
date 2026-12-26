# 第 39 批返工自用的小工具（下划线开头，all.js 不会把它当怪兽）：
#   dot_eye      原画那种眼睛：一整颗深色竖椭圆，左上一点白，没有褐色下半圈
#   lid_eye      半垂眼皮的眼睛：深褐眼仁、上面一道深眼皮线、外眼角一点米色
#   hind         后腿：大腿鼓包（前面压一道折痕）→ 往后突的飞节 → 收细的小腿 → 爪子
#   tufts_on     一串往下撇的小毛尖（胸毛、腮毛），返回名字好单独上色
#   puffball     一圈圆鼓包拼成的毛球（尾巴、云）
#   hug          贴着皮肤的小零件抄底下皮肤的权重
import numpy as np
from kit import *
from kit.face import VectorCanvas


def dot_eye(side=1, size=128, ink='#33252a', light='#ffffff', spot=(-.26, .40, .25, .29), aa=9):
    cv = VectorCanvas(size, size, aa=aa)
    cv.fill(cv.sd_ellipse(0., 0., .80, .87), ink)
    x, y, a, b = spot
    cv.fill(cv.sd_ellipse(x, y, a, b, rot=14.), light)
    return cv.render()


def lid_eye(side=1, size=128, ball='#4a2c20', pupil='#2a1712', ink='#33201b', cream='#f1e6cf', cut=.42, slope=.16, line=.15, aa=9,
            low='#6d4531', inner=.0):
    """cut 上眼皮压到多高（±1）；slope 正数 = 外眼角比内眼角低"""
    cv = VectorCanvas(size, size, aa=aa)
    s = 1. if side >= 0 else -1.
    base = cv.sd_ellipse(0., 0., .82, .82)
    eye = cv.sub(base, -cv.sd_halfplane(0., cut, s * slope, 1.), k=.03)
    cv.fill(eye, cream)
    cv.push_clip(eye)
    cv.fill(cv.sd_ellipse(-s * .10, 0., .74, .90), ball)
    cv.fill(cv.sd_ellipse(-s * .10, -.52, .46, .26), low, soft=.10)
    cv.fill(cv.sd_ellipse(-s * .08, .10, .42, .52), pupil, soft=.05)
    cv.fill(cv.sd_ellipse(-s * .10 - .24, .14, .17, .16), '#ffffff')
    cv.pop_clip()
    cv.stroke(eye, ink, width=.075)
    y = lambda x: cut - s * slope * x
    cv.stroke_curve([(-.86, y(-.86) - .05), (-.4, y(-.4) + .03), (0., y(0.) + .05), (.4, y(.4) + .03), (.86, y(.86) - .05)], ink, w0=line, w1=line,
                    taper=.3, samples=24)
    return cv.render()


def hind(c, *, x, hip, thigh, knee, hock, foot, r=(.062, .046, .034), paw=(.042, .054, .034), bone='leg.bl', k=.03, crease=1.1, rot=(0, 0, 0), splay=.0):
    """写 +X 那条；hip = 大腿鼓包的中心，thigh = 它的三个半径。返回爪子中心（给脚趾缝用）"""
    s = bone[bone.rfind('.'):]
    c.ell((x, hip[0], hip[1]), thigh, rot=rot, bone=bone, both=True, k=k, crease=crease, name='hip' + s)
    ank = (x + splay, foot, paw[2] * .95)
    c.tube([(x, knee[0], knee[1]), (x, hock[0], hock[1]), (x + splay * .7, foot * .62 + hock[0] * .38, hock[1] * .55 + ank[2] * .45), ank],
           r=[r[0], r[1], r[2] * 1.02, r[2]], bone=bone, both=True, k=k, name='shin' + s)
    pc = (x + splay, foot - paw[1] * .32, paw[2] * .95)
    c.ell(pc, paw, bone=bone, both=True, k=.022, name='paw' + s)
    return pc


def fore(c, *, x, top, elbow, foot, r=(.054, .042, .033), paw=(.042, .054, .034), bone='leg.fl', k=.03, crease=.2, splay=0.):
    s = bone[bone.rfind('.'):]
    c.tube([(x, top[0], top[1]), (x + splay * .5, elbow[0], elbow[1]), (x + splay, foot, paw[2] * .95)], r=list(r), bone=bone, both=True, k=k, crease=crease,
           name='leg' + s)
    pc = (x + splay, foot - paw[1] * .32, paw[2] * .95)
    c.ell(pc, paw, bone=bone, both=True, k=.022, name='paw' + s)
    return pc


def tufts_on(c, name, items, bone, r, k=.012, tip=.004):
    """items = [(根, 尖)] 或 [(根, 中, 尖)]，写 +X 那边，左右都加"""
    out = []
    for i, pts in enumerate(items):
        nm = '%s%d.L' % (name, i)
        lock(c, pts, r, bone=bone, both=True, k=k, tip=tip, name=nm)
        out += [nm, nm[:-1] + 'R']
    return out


def hug(part, body, k=5):
    """part 每个点抄 body 上最近几个点的权重"""
    P, V = np.asarray(part.v, float), np.asarray(body.v, float)
    D = np.linalg.norm(V[None] - P[:, None], axis=2)
    ix = np.argsort(D, 1)[:, :k]
    part.w = {b: np.asarray(a, float)[ix].mean(1) for b, a in body.w.items() if np.asarray(a)[ix].max() > 1e-3}
    part.bone = None
    return part
