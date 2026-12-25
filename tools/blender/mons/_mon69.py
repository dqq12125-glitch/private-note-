# mon-69 这一批自己的小帮手（下划线开头，不当怪兽）：贴皮权重、角和尖刺、收在身子里的小翅膀、飞和滑翔的动作
import math
import numpy as np
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from kit.anim import _ClipWriter
from mons.crowlet import aim, deg, mir, X, Y, Z


def weld(part, body):
    """零件每个点照抄底下那块皮最近点的权重：身子怎么弯，它就怎么弯，不陷不飘"""
    B = np.asarray(body.v, float); V = np.asarray(part.v, float)
    idx = np.array([int(np.argmin(((B - p) ** 2).sum(1))) for p in V])
    part.w = {b: np.asarray(w, np.float32)[idx] for b, w in body.w.items() if np.asarray(w)[idx].max() > .01}
    return part


def cone(name, pts, radii, col, bone, bands=None, segs=6, samples=8, layers=()):
    """实心渐细管（角、尖刺、牙）；bands=(暗色, z0, z1) 让根部暗一点"""
    ls = list(layers)
    if bands:
        ls.append(gradient(bands[0], axis=(0, 0, -1), lo=-bands[2], hi=-bands[1]))
    mesh = _tube_mesh(pts, radii, segs=segs, samples=samples, round_cap=0)
    return strip_decal(_wrap_part(name, *mesh, Skin(col, *ls), bone=bone))


def wings(m, body, at, memb, bonecol, parent='spine2', span=.25, tris=130):
    """小翅膀：站着的时候整片收在身子里面（原画上没有翅膀），只有 fly / glide 里放大张开。
    at = +X 那只翅膀根（在身子里面），翅面竖着、顺着身子往后躺"""
    k = span / .25
    out = [(-.028, -.02), (-.036, .08), (-.028, .17), (-.006, .25, 1), (.020, .19), (.050, .205, 1), (.050, .140),
           (.078, .132, 1), (.060, .080), (.070, .040, 1), (.040, .000)]
    out = [(p[0] * k, p[1] * k) + tuple(p[2:]) for p in out]
    P = lambda q: [(x * k, y * k) for x, y in q]
    w = Puff(out, at=at, dir=(0, 1, 0), face=(1, 0, 0), thick=.016, rim=.005)
    m.bone('wing.L', parent, w.at(0, 0), w.at(0, .11 * k), both=True)
    m.bone('wing.tipL', 'wing.L', w.at(0, .11 * k), w.at(0, .25 * k))
    m.bone('wing.tipR', 'wing.R', mirror(w.at(0, .11 * k)), mirror(w.at(0, .25 * k)))
    skin = Skin(memb, w.line(bonecol, P([(-.022, -.01), (-.030, .10), (-.006, .245)]), .012 * k, taper=False),
                w.line(bonecol, P([(-.026, .11), (.046, .20)]), .0055 * k),
                w.line(bonecol, P([(-.026, .11), (.070, .130)]), .0055 * k))
    p = w.part('wing.L', skin, bone='wing.L', tris=tris, voxel=.004)
    _, y, _ = w.local(p.v)
    f = np.asarray(smoothstep(.08 * k, .14 * k, y), np.float32)
    p.w = {'wing.L': 1 - f, 'wing.tipL': f}
    p.loose = True              # 整片藏在肚子里（不挨着体表是故意的），飞的时候从胁上伸出来
    add_lr(m, p)
    tex_dense(m, {'wing*': .55})


FLAT = aim((0, 1, 0), (1, 0, 0), (.96, .22, .02), (0, 0, -1))      # 张开：翼展朝外，翼尾朝后


def _child(parent_rot, axis, angle):
    from mathutils import Quaternion, Vector
    ax, a = parent_rot
    v = Quaternion(Vector(ax), a).inverted() @ Vector(axis)
    return (tuple(v), float(math.radians(angle)))


def flyer(m, scale=2.3, legs=(48, 60), up=(.02, 0, .02), head=8, rise=.22, extra_fn=None):
    """地上的动作里翅膀不动（收在身子里）；另加 fly（扇翅、收腿）和 glide（张着微微起伏）"""
    def hook(cw):
        if cw.name not in ('fly', 'glide'):
            for b in [b for b in cw._data if b.startswith('wing')]:
                del cw._data[b]
        if cw.name in ('walk', 'run'):                # 看不出来的腿缩放通道拿掉，发布版贴图才留得住 512
            for b in [b for b in cw._data if b.startswith('leg.')]:
                for rec in cw._data[b].values():
                    rec['s'] = (1., 1., 1.)
        if cw.name in ('cast', 'happy', 'hit'):
            cw._data.pop('spine2', None)
        if cw.name != 'happy':
            return
        for name, n, flap in (('fly', 27, True), ('glide', 60, False)):
            a = _ClipWriter(cw.info, name, n, loop=True)
            for f in range(1, n + 2):
                t = 2 * math.pi * (f - 1) / n

                def turn(b, *rots, loc=None, scale=None):
                    a.set(f, b, rot=list(rots) or None, loc=loc, scale=scale)
                amp = 30 * math.sin(t) if flap else 2.0 * math.sin(t)
                turn('root', loc=(0, 0, rise + (.032 if flap else .012) * math.cos(t)))
                turn('head', deg(X, head - (2.5 * math.sin(t - .5) if flap else 0)))
                turn('tail1', deg(X, -5 + 7 * math.sin(t - 1.0)))
                turn('tail2', deg(X, 7 * math.sin(t - 1.9)))
                turn('tail3', deg(X, 7 * math.sin(t - 2.7)))
                for s, k in ((1, 'L'), (-1, 'R')):
                    r = FLAT if s > 0 else mir(FLAT)
                    turn('wing.' + k, r, deg(Y, -s * (amp + 12)), loc=(s * up[0], up[1], up[2]), scale=(scale, scale, scale))
                    w2 = 22 * math.sin(t - .9) if flap else 3
                    turn('wing.tip' + k, _child(r, Y, -s * w2))
                    turn('leg.f' + k.lower(), deg(X, legs[0] + (5 * math.sin(t - .6) if flap else 0)), deg(Y, -s * 7))
                    turn('leg.b' + k.lower(), deg(X, legs[1] + (6 * math.sin(t - 1.0) if flap else 0)), deg(Y, -s * 5))
                if extra_fn:
                    extra_fn(turn, t, flap)
            a.commit()
    return clip_tweak(m, hook)
