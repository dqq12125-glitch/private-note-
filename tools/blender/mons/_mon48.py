# 第 48 批自用小工具（下划线开头，all.js 不会把它当怪兽）：只加动作，不碰模型的样子。
# frog_moves：枫叶蛙的 swim（身子放平蛙泳）和蹦着走时腿的收放；crab_moves：骑士蟹的横行步和 swim
import math
from kit import *
from mons._swim44 import clips, ss

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


def _drop(cw, bones):
    for b in bones:
        cw._data.pop(b, None)


def frog_moves(m):
    """蛙：走 / 跑时空中后腿往后蹬开、前腿往前伸，落地收回（一蹦一蹦）；swim 蛙泳"""
    legs = ('leg.fl', 'leg.fr', 'leg.bl', 'leg.br')

    def fix(cw):
        if cw.name not in ('walk', 'run'):
            return
        _drop(cw, legs)
        k = 1.0 if cw.name == 'walk' else 1.35
        for f in range(1, cw.span + 2):
            u = (f - 1) / cw.span
            # 标准 hop：0.30 前接地压扁，0.30..0.86 腾空
            air = math.sin(math.pi * min(max((u - .30) / .56, 0.), 1.))
            s = min(max((u - .30) / .56, 0.), 1.)
            for side in ('l', 'r'):
                cw.set(f, 'leg.b' + side, rot=[(X, math.radians(k * 30 * air * (1 - .9 * s)))],
                       loc=(0, k * .045 * air, k * .010 * air))
                cw.set(f, 'leg.f' + side, rot=[(X, math.radians(-k * 22 * air))], loc=(0, -k * .02 * air, k * .012 * air))

    def swim(p, u):
        t = 2 * math.pi * u
        kick = ss(math.sin(t) * .5 + .5)
        p.lean(20, (0, 0, .40))
        p('body', (X, 2.5 * math.sin(t)))
        p('head', (X, -19 - 2 * math.sin(t)))
        for k, sg in (('l', 1), ('r', -1)):
            p('leg.b' + k, (X, 14 + 48 * kick), (Y, -sg * (24 - 16 * kick)))
            p('leg.f' + k, (X, 22 + 26 * math.sin(t + 2.1)), (Y, -sg * (20 + 10 * math.cos(t + 2.1))))
        p('ear.L', (X, -10 - 7 * math.sin(t - .9)), (Y, 6 * math.sin(t)))

    return clips(m, {'swim': (36, True, 8, swim, lambda u: .05 + .016 * math.sin(2 * math.pi * u))}, fix=fix)


def crab_moves(m):
    """蟹：细腿横着倒腾（两组对角交替，抬起来往外迈）；swim 身子浮起来、腿像划桨、两手前伸"""
    legs = ('leg.fl', 'leg.fr', 'leg.bl', 'leg.br')
    group = {'leg.fl': 0., 'leg.br': 0., 'leg.fr': .5, 'leg.bl': .5}

    def fix(cw):
        if cw.name not in ('walk', 'run'):
            return
        _drop(cw, legs)
        k = 1.0 if cw.name == 'walk' else 1.3
        cyc = 1 if cw.name == 'walk' else 1
        for f in range(1, cw.span + 2):
            u = (f - 1) / cw.span
            for leg in legs:
                t = 2 * math.pi * (u * cyc + group[leg])
                sg = 1 if leg.endswith('l') else -1
                up = max(0., math.sin(t))
                out = math.cos(t)
                cw.set(f, leg, rot=[(Y, math.radians(-sg * k * (9 * up + 5 * out))), (X, math.radians(k * 11 * out))],
                       loc=(0, 0, k * .035 * up))

    def swim(p, u):
        t = 2 * math.pi * u
        p.lean(9, (0, 0, .45))
        p('body', (Y, 4 * math.sin(t)), (X, 2 * math.sin(2 * t)))
        p('head', (X, -8 - 2 * math.sin(t - .5)))
        for i, leg in enumerate(legs):
            sg = 1 if leg.endswith('l') else -1
            ph = t + (0 if leg in ('leg.fl', 'leg.br') else math.pi) + (.7 if 'b' in leg[4:] else 0)
            p(leg, (Y, -sg * (20 + 17 * math.sin(ph))), (X, 16 * math.cos(ph)))
        for k, sg in (('L', 1), ('R', -1)):
            p('arm.' + k, (X, -9 + 7 * math.sin(t + (0 if sg > 0 else 1.6))), (Z, sg * 6 * math.cos(t)))
        p('ear.L', (X, 4 * math.sin(t - 1)))

    return clips(m, {'swim': (36, True, 8, swim, lambda u: .07 + .018 * math.sin(2 * math.pi * u))}, fix=fix)
