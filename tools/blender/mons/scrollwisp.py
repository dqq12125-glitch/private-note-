# 卷轴灵：灰色的小幽灵，脸下半和肚皮奶白，头上一对大大的盘羊角、左边还露出一个小弯钩，
# 两只短手，下摆像波浪、往右后方甩出一片衣角，背后一条卷起来的尾巴。飘着飞。
import math
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._swim44 import clips, X, Y, Z

GREY, GSHADE, GLIGHT = '#d5ccca', '#bbadab', '#e6dfdc'
CREAM, CSHADE = '#fbf1dc', '#eeddbd'
HORN, HDARK, HLIGHT, HLINE = '#8d6b62', '#735148', '#b89187', '#573a35'
INK = '#54362f'


def horn_skin(path_pts, n, col=HORN):
    """盘羊角：沿着角一节一节的环纹，靠里圈深、外缘一道亮"""
    P = catmull(np.asarray(path_pts, float), 160)
    seg = np.linalg.norm(np.diff(P, axis=0), axis=1)
    s = np.concatenate([[0], np.cumsum(seg)])
    s /= s[-1]

    def layer(ctx, cur):
        q = ctx.pos.astype(np.float32)
        d = ((q[:, None, :] - P.astype(np.float32)[None]) ** 2).sum(2)
        f = s[d.argmin(1)]
        out = cur.copy()
        u = f * n
        fr = u - np.floor(u)
        out[fr > .55] = rgb(HDARK)
        out[(fr < .12) & (f > .06)] = rgb(HLINE)
        return out
    return Skin(col, layer)


def hem_edge(ctx, cur):
    """下摆一圈奶白的波浪边，背后、侧面也有"""
    x, y, z = ctx.pos[:, 0], ctx.pos[:, 1], ctx.pos[:, 2]
    a = np.arctan2(x, -y)
    line = .135 + .030 * np.sin(7 * a + .6) + .07 * np.clip((x - .24) / .2, 0, 1)
    out = cur.copy()
    under = 1 - smoothstep(-.004, .004, z - line)
    fold = 1 - smoothstep(-.004, .004, z - line + .055)
    out = out * (1 - under[:, None]) + rgb(CREAM) * under[:, None]
    out = out * (1 - fold[:, None]) + rgb(CSHADE) * fold[:, None]
    return out


def horn(m, name, pts, radii, n, segs=8, samples=24):
    mesh = _tube_mesh(pts, radii, segs=segs, samples=samples, round_cap=.5)
    p = _wrap_part(name, *mesh, horn_skin(pts, n), bone='head')
    m.add(p)
    return p


def spiral(centre, u, v, r0, r1, a0, a1, drift=(0, 0, 0), n=11):
    """在 u、v 张成的面上从角度 a0 盘到 a1、半径从 r0 收到 r1，drift 是盘着盘着往外偏多少"""
    out = []
    for i in range(n):
        t = i / (n - 1)
        a = math.radians(a0 + (a1 - a0) * t)
        r = r0 + (r1 - r0) * t
        out.append(np.asarray(centre, float) + np.asarray(u, float) * r * math.cos(a)
                   + np.asarray(v, float) * r * math.sin(a) + np.asarray(drift, float) * t)
    return out


def build():
    m = Mon('scrollwisp', gait='float', hover=.11, habit='look', energy=.85, tail_wag=.8, idle_sec=2.8)
    m.bone('body', None, (0, 0, .18), (0, 0, .52))
    m.bone('head', 'body', (0, 0, .52), (0, 0, .93))
    m.bone('arm.L', 'body', (.245, -.07, .47), (.385, -.17, .34), both=True)
    m.bone('tail1', 'body', (.10, .19, .27), (.37, .24, .31))
    m.bone('tail2', 'tail1', (.37, .24, .31), (.37, .24, .53))
    m.bone('fin.hem', 'body', (.17, .05, .22), (.47, .085, .22))

    c = Clay(k=.05)
    c.bean([(0, .045, .06, .06), (0, .02, .11, .255, .215), (0, .01, .25, .288, .235), (0, .0, .43, .294, .238),
            (0, -.005, .57, .314, .265), (0, -.012, .70, .325, .278), (0, -.008, .84, .292, .252),
            (0, 0, .94, .195, .18), (0, 0, 1.0, 0, 0)], bones=['body', 'head'], name='torso')
    c.ell((0, -.085, .655), (.255, .20, .115), bone='head', k=.06, name='cheek')
    # 下摆：正前两条尖尖的衣角，右边一大片往外后方甩出去
    c.cone((-.12, -.03, .21), (-.185, -.07, .025), .125, .030, bone='body', k=.05, name='hemL')
    c.cone((.055, -.06, .19), (.09, -.12, .005), .14, .032, bone='body', k=.05, name='hemM')
    c.tube([(.11, .03, .23), (.29, .065, .17), (.42, .08, .175), (.525, .085, .25)], r=[.15, .112, .065, .017],
           bones=['body', 'fin.hem', 'fin.hem'], name='flap', k=.055)
    c.cone((.02, .14, .20), (.03, .21, .045), .10, .028, bone='body', k=.05, name='hemB')
    c.cone((-.14, .10, .21), (-.23, .14, .075), .09, .025, bone='body', k=.05, name='hemBL')

    front = [c.prim_id(n) for n in ('torso', 'cheek', 'hemL', 'hemM', 'flap')]
    mask = smooth_poly([(0, -.06), (.50, -.06), (.50, .20), (.40, .285), (.31, .245), (.235, .275), (.19, .37),
                        (.17, .46), (.20, .545), (.265, .60), (.268, .675), (.225, .722), (.14, .735), (.06, .712),
                        (0, .70)], sym=True)
    chin = [[(-.20, -.25, .565), (-.11, -.29, .535), (0, -.29, .525), (.11, -.29, .535), (.20, -.25, .565)]]
    skin = Skin(GREY, gradient(GSHADE, axis=(0, 1, 0), lo=.11, hi=.25),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=mask, depth=-.03, prim=front, back_cut=.12),
                patch(CSHADE, c=(0, -.04, .0), r=(.34, .30, .125), prim=front),
                spots(GLIGHT, [(-.15, -.21, .905, .036), (-.205, -.19, .85, .018)], stretch=(1, 1, 1.5), both=False),
                strokes(CSHADE, chin, w=.022, depth=.10, both=False), hem_edge,
                shade=.08)
    body = m.add(c.build('body', skin, tris=1850, face=False))

    # 脸贴在身子上、跟着头骨走，所以嘴以上的身子要整个归头骨，不然头一低五官就陷进肉里
    h = smoothstep(.44, .57, body.v[:, 2]).astype(np.float32)
    body.w, body.bone = {'body': 1 - h, 'head': h}, None

    hand = [(.225, -.075, .485), (.315, -.12, .455), (.375, -.17, .385), (.352, -.20, .345)]
    m.add(limb(body, hand, r=[.072, .066, .050, .030], bone='arm.L',
               skin=Skin(GREY, gradient(GSHADE, axis=(0, 0, -1), lo=-.40, hi=-.35)), name='arm', tris=150), both=True)

    face(m, body, style='bead', at=(0, -.30, .765), size=(.084, .122), gap=.121, iris='#b4dde6', pupil='#6e9fb3',
         rim=INK, mouth=None, cheek=None, skin_col=GREY, light=(-.2, .34))
    m.add(face_draw(body, (0, -.31, .648), [
        ('fill', [(-.052, .020), (-.028, .028), (0, .014), (.028, .028), (.052, .020), (.042, -.012), (.02, -.032),
                  (-.02, -.032), (-.042, -.012)], '#8a5a50'),
        ('oval', (0, -.018, .026, .013), '#d99a90'),
        ('line', [(-.052, .020), (-.028, .029), (0, .015), (.028, .029), (.052, .020), (.042, -.012), (.02, -.033),
                  (-.02, -.033), (-.042, -.012), (-.052, .020)], .0075, INK)], n=10))

    # 一对大盘角：从头顶两侧出来，往外往后绕一大圈，尖头卷回来
    u, v = unit((1, .28, 0)), np.array((0, 0, 1.))
    for s, k in ((1, 'L'), (-1, 'R')):
        us = u * (s, 1, 1)
        C = np.array((s * .262, -.06, .895))
        pts = [np.array((s * .085, .0, .925))] + spiral(C, us, v, .152, .040, 126, -275, drift=(s * .02, -.045, -.01), n=13)
        horn(m, 'horn.' + k, pts, [.064] + list(np.linspace(.090, .012, 13)), 15)
    # 后脑左边露出来的小弯钩（照原画只有左边看得见，两边都做，从后面看才对称）
    for s, k in ((1, 'L'), (-1, 'R')):
        pts = [(s * .235, .03, .765), (s * .33, .04, .755), (s * .375, .045, .80), (s * .368, .045, .855)]
        horn(m, 'hook.' + k, pts, [.050, .040, .023, .004], 4, segs=7, samples=8)

    # 卷尾巴：从背后伸向右边再往上盘一个卷
    C = np.array((.43, .235, .44))
    tail = [(.06, .13, .28), (.23, .245, .265), (.37, .25, .29)] + \
        spiral(C, (1, .1, 0), (0, 0, 1), .140, .050, -68, 330, n=12)
    mesh = _tube_mesh(tail, [.080, .075, .071] + list(np.linspace(.064, .016, 12)), segs=8, samples=36, round_cap=.8)
    groove = [C + (0, -.05, 0)]

    def inner(ctx, cur):
        q = ctx.pos - C.astype(np.float32)
        r = np.hypot(q[:, 0], q[:, 2])
        out = cur.copy()
        out[(r < .076)] = rgb(GSHADE)
        return out
    t = _wrap_part('tail', *mesh, Skin(GLIGHT, gradient(GSHADE, axis=(0, 0, -1), lo=-.29, hi=-.22), inner), bone='tail1')
    w = smoothstep(.31, .41, t.v[:, 0]).astype(np.float32)
    t.w, t.bone = {'tail1': 1 - w, 'tail2': w}, None
    m.add(t)

    tex_dense(m, {'horn*': .85, 'hook*': .5, 'tail': .6, 'arm*': .5})
    return moves(m)


def moves(m):
    def fly(p, u):
        t = 2 * math.pi * u
        p('root', loc=(0, 0, .42 + .035 * math.sin(t)))
        p('body', (X, 24 + 3 * math.sin(t - .7)), (Y, 4 * math.sin(t)))
        p('head', (X, -19 - 2 * math.sin(t - 1.2)), (Y, -3 * math.sin(t - .6)))
        for k, s in (('L', 1), ('R', -1)):
            p('arm.' + k, (Y, -s * (26 + 17 * math.sin(2 * t))), (X, 14))
        p('tail1', (X, -10 + 10 * math.sin(t - 1.4)), (Z, 16 * math.sin(t - 1)))
        p('tail2', (Y, 15 * math.sin(2 * t - 2)))
        p('fin.hem', (Y, 16 * math.sin(2 * t - 1.6)), (Z, 8 * math.sin(2 * t)))

    return clips(m, {'fly': (36, True, 8, fly, None)})
