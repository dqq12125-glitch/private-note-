# 勺子鼠：三只脚着地的小灰鼠，右前爪抱着大银勺。大圆耳橙内耳（朝外前方开口）、白脸尖鼻、细长胡须、橙色爪子、细长的弯尾巴
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mon46 import whisker, calm
from mons._mon65 import bump, ground
from mons._mon65b import disc

FUR, SHADE, WHITE, INK = '#c0c0c8', '#a3a3ae', '#fdfcfd', '#4a2e2d'
ORANGE, DEEP, NOSE = '#fdc566', '#e3a04c', '#f4b257'
SILVER, DULL = '#e9edf3', '#a9b2c2'
# 白脸：两瓣绕着眼睛，中间一道灰毛尖下到鼻梁
MASK = [(0, .47), (.14, .485), (.25, .55), (.288, .65), (.265, .735), (.225, .80), (.21, .865), (.165, .925),
        (.105, .915), (.066, .85), (.036, .785), (0, .755, 1)]


def mouse_ear(m, at, dir, face, r, n=20, inner=(.89, .5), tuft=SHADE):
    """圆耳朵：厚圆片（外沿一圈排匀的点，边是圆的），正面一大块橙色内耳、里面一道深一点的弯，耳根一小撮灰毛（三个尖，朝耳朵外面）"""
    o = [(-.32 * r, -.12 * r), (-.88 * r, .45 * r), (-1.02 * r, 1.05 * r), (-.74 * r, 1.72 * r), (0, 2.02 * r),
         (.74 * r, 1.72 * r), (1.02 * r, 1.05 * r), (.88 * r, .45 * r), (.32 * r, -.12 * r)]
    e = Puff(o, at=at, dir=dir, face=face, thick=r * .50, rim=r * .15, cup=.34)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, r * 1.7), both=True)
    q = lambda pts: [(p[0] * r, p[1] * r, *p[2:]) for p in pts]
    hair = [(-.16, .10, 1), (-.10, .86, 1), (.08, .60, 1), (.24, .92, 1), (.34, .60, 1), (.56, .68, 1), (.62, .12, 1)]
    m.add(disc(e, 'ear.L', Skin(FUR,
                               e.fill(ORANGE, q([(-.60, .42), (-.77, 1.02), (-.56, 1.55), (0, 1.76), (.56, 1.55),
                                                 (.77, 1.02), (.60, .42), (0, .20)]), sides='front'),
                               e.fill(DEEP, q([(-.52, .44), (-.70, 1.02), (-.46, 1.46), (-.16, 1.40), (-.34, 1.02),
                                               (-.02, .62), (.30, .36), (0, .24)]), sides='front'),
                               e.line(INK, q([(-.58, .42), (-.76, 1.03), (-.54, 1.55), (0, 1.77), (.54, 1.55), (.76, 1.03),
                                              (.58, .42)]), r * .032, sides='front'),
                               e.fill(tuft, q(hair), sides='front'),
                               e.line(INK, q([(-.15, .30), (-.10, .86), (.08, .60), (.24, .92), (.34, .60), (.56, .68), (.61, .35)]),
                                      r * .024, sides='front', taper=False)),
                 bone='ear.L', n=n, inner=inner), both=True)
    return e


def spoon(m, hand, aim, up, tail, neck, size, bone):
    """银勺：一整件。细柄从爪子里穿过去，前头慢慢变宽成长椭圆的勺头，长的一头顺着柄，朝上那面凹进去。
    aim = 柄往勺头的方向，up = 凹面朝哪；tail / neck = 柄尾、勺头中心离手多远；size = 勺头半长、半宽"""
    h = np.asarray(hand, float)
    d = unit(aim)
    n = unit(np.asarray(up, float) - d * float(np.dot(up, d)))
    w = np.cross(d, n)
    M = np.stack([w, d, n], 1)
    L, W = size
    bowl = h + d * neck

    def ell(q, r):
        k0 = np.sqrt(((q / r) ** 2).sum(-1))
        k1 = np.sqrt(((q / (r * r)) ** 2).sum(-1))
        return k0 * (k0 - 1) / np.maximum(k1, 1e-9)

    def sdf(P):
        q = (np.asarray(P, float) - bowl) @ M
        y = q[..., 1]
        out = ell(q, np.array((W, L, .036)))
        inn = ell(q - (0, 0, .034), np.array((W * .84, L * .87, .044)))
        cup = np.maximum(out, -inn)
        a, b = -(neck + tail), -L * .86
        yy = np.clip(y, a, b)
        t = (yy - a) / (b - a)
        r = np.interp(t, (0, .06, .20, .85, 1), (.021, .029, .021, .0175, .021))
        bar = np.sqrt(q[..., 0] ** 2 + (y - yy) ** 2 + q[..., 2] ** 2) - r
        k = .022
        e = np.maximum(k - np.abs(cup - bar), 0) / k
        return (np.minimum(cup, bar) - e * e * k / 4).astype(np.float32)
    ends = np.array([h - d * tail, bowl + d * L, bowl + w * W, bowl - w * W])
    c = Clay(k=0)
    c.sdf(sdf, (ends.min(0) - .06, ends.max(0) + .06), bone=bone, k=0, name='spoon')

    def paint(ctx, col):
        q = (ctx.pos - bowl) @ M
        nn = ctx.nrm @ n
        e = np.hypot(q[:, 0] / (W * .84), q[:, 1] / (L * .87))
        k = (np.clip((.97 - e) / .05 + .5, 0, 1) * (nn > .05) * (q[:, 2] > -.02))[:, None]
        col = col * (1 - k) + rgb(DULL) * k
        g = (np.clip((1 - np.hypot((q[:, 0] - .012) / (W * .46), (q[:, 1] - .02) / (L * .52))) / .12 + .5, 0, 1) * k[:, 0])[:, None]
        return col * (1 - g) + rgb('#d3dae5') * g
    m.add(c.build('spoon', Skin(SILVER, paint), tris=430, voxel=.0065, face=False, sym=False))


def build():
    m = Mon('spoonmouse', gait='quad', energy=1.15, tail_wag=.5, ear_soft=.55, habit='ear_flick',
            attack_style='lunge', plant=True)
    TAIL = [(0, .50, .295), (-.04, .74, .220), (-.13, .985, .285), (-.19, 1.075, .455), (-.19, .97, .66),
            (-.165, .83, .85), (-.175, .86, 1.02), (-.225, 1.03, 1.125)]
    quad_rig(m, hip=(0, .28, .35), chest=(0, -.03, .37), neck=(0, -.09, .47), top=(0, -.14, 1.05),
             legs=(.155, -.09, .33, .30), tail=[TAIL[0], TAIL[2], TAIL[4], TAIL[7]])
    c = Clay(k=.045)
    c.ell((0, .285, .350), (.292, .315, .250), bone='body', name='rump')
    c.ell((0, .04, .355), (.228, .24, .215), bone='spine2', name='chest')
    c.tube([(0, .0, .40), (0, -.13, .56)], r=[.175, .165], bone='neck', name='neck')
    c.ell((0, -.195, .785), (.345, .275, .300), bone='head', name='head')
    c.ell((0, -.265, .665), (.350, .220, .172), bone='head', k=.05, name='cheeks')
    c.tube([(0, -.37, .69), (0, -.488, .682)], r=[.115, .05], bone='head', k=.05, name='muzzle')
    c.ell((.212, .345, .245), (.122, .170, .165), bone='leg.bl', both=True, k=.055, crease=.08, name='haunch.L')
    PRf, PRb = (.074, .10, .048), (.078, .14, .048)
    pf = leg(c, (.150, -.08, .30), (.172, -.155, 0), r=(.092, .064), paw=PRf, bone='leg.fl', name='leg.fl', both=False)
    leg(c, (.215, .38, .21), (.250, .345, 0), r=(.106, .074), paw=PRb, bone='leg.bl', name='leg.bl')
    parts = lambda *n: [c.prim_id(x) for x in n]
    fp = parts('head', 'cheeks', 'muzzle')
    paws = parts('paw.fl', 'paw.bl', 'paw.br')
    low = paws + parts('leg.fl', 'leg.bl', 'leg.br', 'haunch.L', 'haunch.R')

    def boots(ctx, col):
        """脚腕以下一整圈都是橙色（脚背、脚跟、两侧都画到）"""
        y = ctx.pos[:, 1]
        k = np.clip((.098 + .012 * np.sin(y * 40) - ctx.pos[:, 2]) / .004 + .5, 0, 1) * np.isin(ctx.prim, low)
        return col * (1 - k[:, None]) + rgb(ORANGE) * k[:, None]
    y0 = .345 - PRb[1] * .32 - PRb[1]
    toes = [[(s_ * .250 + s * .022, y0 - .004, .055), (s_ * .250 + s * .025, y0 - .012, .03), (s_ * .250 + s * .025, y0, .012)]
            for s_ in (1, -1) for s in (-1, 1)]
    skin = Skin(FUR,
                gradient(SHADE, axis=(0, 0, -1), lo=-.26, hi=-.12, prim=parts('rump', 'chest', 'haunch.L', 'haunch.R')),
                patch(WHITE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), back_cut=.10, prim=fp),
                patch(WHITE, c=(0, -.17, .37), r=(.165, .17, .24), prim=parts('chest', 'neck', 'rump')),
                patch(WHITE, c=(0, .06, .15), r=(.15, .30, .10), prim=parts('chest', 'rump')),
                boots,
                strokes(INK, paw_toes(pf, PRf, n=2), w=.0055, prim=paws, both=False),
                strokes(INK, toes, w=.0055, depth=.06, prim=paws, both=False))
    body = m.add(c.build('body', skin, tris=1740, face=False))

    # 右前爪（-X）抬起来抱着勺子：肩膀就长在胸侧，没有第四条腿
    hand = np.array((-.225, -.335, .295))
    mitt = [(-.250, -.395, .332), (-.262, -.395, .296), (-.250, -.392, .262)]          # 三根指头搭在柄上

    def paw(k):
        k.ell(tuple(hand), (.058, .062, .058), bone='leg.fr', k=.02, name='mitt')
        for x, y, z in mitt:
            k.ell((x, y + .012, z), (.034, .026, .019), bone='leg.fr', k=.006, name='finger')
    m.add(limb(body, [(-.115, -.045, .40), (-.222, -.17, .315), (-.232, -.30, .285)], r=[.090, .062, .050],
               bone='leg.fr', more=paw, tris=270, name='arm.fr', k=.02,
               skin=Skin(FUR, patch(ORANGE, c=tuple(hand + (0, -.012, 0)), r=(.080, .084, .080), soft=.003),
                         strokes(INK, [[(-.315, -.375, z_), (-.290, -.42, z_), (-.245, -.43, z_)] for z_ in (.314, .279)],
                                 w=.0048, dir=(-.6, -.8, 0), depth=.06, both=False))))
    spoon(m, hand + (-.004, -.052, .004), (.20, -.78, .53), (-.92, -.10, .40), .20, .40, (.130, .080), 'leg.fr')

    face(m, body, style='bead', at=(0, -.45, .800), size=(.098, .132), gap=.146, iris='#8c5a4a', pupil='#42231c',
         rim=INK, mouth=None, cheek=None, nose=None, brow=None, skin_col=WHITE)
    n = Clay(k=.018)
    n.ell((0, -.528, .700), (.047, .034, .030), bone='head')
    m.add(n.build('nose', Skin(NOSE, patch('#fbd48d', shape='front', c=(-.008, 0, .711), r=(.02, .01), depth=.06)),
                  tris=90, voxel=.005, face=False, line=0.))
    m.add(face_draw(body, (0, -.51, .618), [
        ('line', [(-.108, .028), (-.080, -.009), (-.038, -.016), (0, .012), (.038, -.016), (.080, -.009),
                  (.108, .028)], .0150, INK, .2),
        ('line', [(0, .010), (0, .038)], .0085, INK)]))
    for i, (z, dz, dy) in enumerate(((.690, .030, .0), (.655, -.016, .01), (.625, -.070, .02))):
        whisker(m, f'wsk{i}.L', [(.19, -.435, z), (.325, -.435 + dy, z + dz * .75), (.455, -.375 + dy, z + dz)], .0075, '#7d7880')
    mouse_ear(m, (.225, -.125, .890), (.66, .03, .75), (.60, -.80, .08), .205)

    def rings(ctx, col):
        u = ctx.uv[:, 0]
        k = np.clip(np.minimum(u - .09, .175 - u) / .004 + .5, 0, 1)[:, None]
        return col * (1 - k) + rgb(ORANGE) * k
    mesh = _tube_mesh(TAIL, [.078, .066, .060, .056, .051, .046, .039, .026], segs=8, samples=26)
    m.add(_wrap_part('tail', *mesh, Skin(FUR, rings), bones=['tail1', 'tail2', 'tail3']))

    calm(m, {'walk': {'leg.fr': .12}, 'run': {'leg.fr': .15}, 'cast': {'leg.fr': .4}, 'happy': {'leg.fr': .4},
             'attack': {'leg.fr': .25}, 'hit': {'leg.fr': .5}})

    def swing(cw):
        # 打：抱勺子的爪先往外抡、再往前敲下去，勺头一直在脸的外侧
        if cw.name == 'attack':
            bump(cw, 'leg.fr', (0, 0, 1), [(0, 0), (.3, -50), (.55, -18), (.75, -8), (1, 0)])
            bump(cw, 'leg.fr', (1, 0, 0), [(0, 0), (.3, -18), (.52, 24), (.7, 10), (1, 0)])
        elif cw.name == 'cast':                                                   # 低头蓄力时勺子先让到外侧
            bump(cw, 'leg.fr', (0, 0, 1), [(0, 0), (.22, -42), (.4, -34), (.6, 0), (1, 0)])
        elif cw.name == 'faint':
            bump(cw, 'leg.fr', (0, 0, 1), [(0, 0), (.5, -45), (1, -45)])
        elif cw.name in ('walk', 'run'):                                          # 走跑时勺头压低一点，不挡嘴
            bump(cw, 'leg.fr', (1, 0, 0), [(0, 9), (1, 9)])
    clip_tweak(m, swing)
    ground(m, ('hit',))
    return tex_dense(m, {'ear*': .8, 'tail': .7, 'nose': .6, 'spoon*': .8})
