# 灯泡仔：大大的黄玻璃灯泡当脑袋，脸在玻璃上；身子是一截带螺纹的深灰灯头，两只短手两只短脚，
# 身后拖一根电线，在脚边立着绕一个小圈，再翘起来，线头是插头
from kit import *
import numpy as np

GLASS, GLASS_L, GLASS_D, METAL, METAL_D, METAL_L = '#fee66e', '#fef5ab', '#fdb64f', '#736d73', '#4b464d', '#d7caa9'
INK, CHEEK, IRIS = '#3d1d16', '#ffae6e', '#a06a4c'
TH0, TH1, PITCH, SLANT = .15, .43, .07, .03                     # 螺纹：从哪到哪、一圈多高、斜多少


def thread_phase(P):
    """螺纹在这一点转到第几圈的哪儿（0..1，0.5 是螺纹的棱顶）：按灯头的转法反算回去"""
    a = np.arctan2(P[:, 1], P[:, 0])
    z = P[:, 2] - SLANT * np.sin(a - np.pi * .5)
    return (z - TH0) / PITCH, z


def thread_lines(ctx, cur):
    """螺纹的沟画深；棱顶朝上的那一点点画一道奶油色的亮线"""
    P = ctx.pos
    ph, z = thread_phase(P)
    f = ph - np.floor(ph)
    on = ((z > TH0 - .005) & (z < TH1 + .005) & (np.hypot(P[:, 0], P[:, 1]) > .12)).astype(float)
    groove = np.clip(1 - np.abs(f) / .16, 0, 1) + np.clip(1 - np.abs(1 - f) / .16, 0, 1)
    hi = np.clip(1 - np.abs(f - .62) / .07, 0, 1) * (ctx.nrm[:, 2] > -.2)
    d = rgb(METAL_D); l = rgb(METAL_L)
    g = (.85 * groove * on)[:, None]; h = (.9 * hi * on)[:, None]
    out = cur * (1 - g) + d * g
    return out * (1 - h) + l * h


def collar_line(ctx, cur):
    """领口上沿一道奶油色"""
    z = ctx.pos[:, 2]
    m = (smoothstep(.488, .494, z) * (1 - smoothstep(.508, .512, z)))[:, None]
    return cur * (1 - m) + rgb(METAL_L) * m


def build():
    m = Mon('bulbling', gait='biped', ear_soft=.6, tail_wag=1.2, habit='look')
    m.bone('body', None, (0, 0, .10), (0, 0, .44))
    m.bone('head', 'body', (0, 0, .44), (0, 0, 1.0))
    m.bone('arm.L', 'body', (.16, -.01, .37), (.25, -.06, .22), both=True)
    m.bone('leg.L', None, (.07, -.01, .12), (.075, -.03, 0), both=True)
    m.bone('tail1', 'body', (-.05, .10, .12), (-.20, .035, .07))
    m.bone('tail2', 'tail1', (-.20, .035, .07), (-.30, -.035, .10))
    m.bone('tail3', 'tail2', (-.30, -.035, .10), (-.36, .0, .40))

    # 灯头：直接转出来的网格，螺纹是平顶、窄沟（不是一圈圈胖轮胎），斜着绕；上面一圈直直的领口，下面圆底
    prof = [(.088, 0), (.090, .03), (.094, .062), (.102, .09), (.114, .113), (.128, .13), (.14, .142)]
    for t in np.linspace(0, 1, 27):
        z = TH0 + (TH1 - TH0) * t
        ph = (z - TH0) / PITCH
        s = np.clip(1.7 * (.5 - .5 * np.cos(2 * np.pi * ph)) - .35, 0, 1)        # 平顶的棱、尖一点的沟
        r = .146 + .008 * t + .019 * s
        prof.append((z, r, min(1, t / .08, (1 - t) / .08)))
    prof += [(.44, .168), (.444, .186), (.452, .19), (.498, .19), (.505, .186), (.51, .17), (.513, .12), (.515, 0)]
    msk = Skin(METAL,
               top_light(.35, col='#9b959b', thresh=.45, soft=.2),
               thread_lines, collar_line,
               gradient(METAL_D, axis=(0, 0, -1), lo=-.15, hi=-.1, alpha=.5))
    base = lathe_part('body', msk, prof, segs=28, slant=SLANT, slant_dir=np.pi * .5, bone='body')
    hb = Clay(k=.02)                                            # 只拿来让手和电线的根部顺着灯头的法线
    hb.cone((0, 0, .10), (0, 0, .47), .145, .17, round=.02, name='hidden')

    # 两只短脚：圆一点、面多一点（倒下的时候看得到脚底）
    c = Clay(k=.02)
    c.tube([(.068, -.01, .12), (.07, -.02, .05)], r=[.05, .058], bone='leg.L', k=.02, crease=.3, both=True, name='leg.L')
    c.ell((.07, -.03, .04), (.056, .066, .042), bone='leg.L', k=.02, both=True, name='foot.L')
    feet = c.build('feet', Skin(METAL, top_light(.4, col='#9b959b', thresh=.4), fold_ao(.5, col=METAL_D)), tris=430, voxel=.005, face=False)

    # 玻璃灯泡：自己会亮；中间浅黄，下面三分之一和两边一圈橙，领口上面一圈亮边
    g = Clay(k=.03)
    g.bean([(.43, 0, 0), (.465, .128, .128), (.52, .19, .19), (.585, .258, .254), (.66, .296, .29), (.745, .304, .297),
            (.84, .276, .27), (.93, .202, .198), (.985, .10, .10), (1.005, 0, 0)], bone='head', name='glass')

    def side_orange(ctx, cur):
        m_ = (smoothstep(.7, .15, -ctx.nrm[:, 1]) * .75)[:, None]   # 不朝前的那一圈偏橙（正面看是边上一圈）
        return cur * (1 - m_) + rgb(GLASS_D) * m_

    def low_rim(ctx, cur):
        z = ctx.pos[:, 2]
        m_ = (smoothstep(.458, .47, z) * (1 - smoothstep(.485, .505, z)))[:, None]
        return cur * (1 - m_) + rgb('#fff7c8') * m_
    gsk = Skin(GLASS,
               side_orange,
               gradient(GLASS_D, axis=(0, 0, -1), lo=-.74, hi=-.5, alpha=.9),
               soft_glow(GLASS_L, (-.03, -.2, .84), (.2, .2, .17), power=1.0, alpha=.8),
               low_rim,
               spots(CHEEK, pts=[(.148, -.24, .628, .042)], stretch=(1, 1, .55), alpha=.75),
               spots('#ffffff', pts=[(.085, -.205, .905, .03), (-.05, -.19, .935, .013), (.175, -.17, .86, .013)],
                     stretch=(1.9, 1, 1), both=False, alpha=.92),
               shade=0)                                         # 不要烤进去的明暗：贴脸的片子会因此变成一块暗框
    bulb = m.add(g.build('glass', gsk, tris=1260, voxel=.008, face=(0, -1, 0)))       # 玻璃先放：脸贴片的底色按第一块的皮算
    bulb.glow = .22                                              # 别太亮：留一点明暗才像个圆玻璃球
    m.add(base); m.add(feet)

    # 手：短短的灰色小棒
    m.add(limb(hb, [(.15, -.005, .37), (.215, -.03, .31), (.245, -.055, .235)], r=[.038, .042, .038], bone='arm.L',
               skin=Skin(METAL, top_light(.4, col='#9b959b', thresh=.4)), tris=180), both=True)

    # 脸：大眼睛、小笑嘴
    fp = face(m, bulb, style='bead', at=(0, -.27, .712), size=(.094, .116), gap=.108, iris=IRIS, pupil='#3a1a12', rim=INK,
              mouth=None, cheek=None, skin_col=GLASS)
    fp.append(m.add(face_draw(bulb, (0, -.3, .632), [('line', [(-.036, .012), (-.018, -.004), (0, -.008), (.018, -.004), (.036, .012)], .0095, INK),
                                                     ('line', [(.036, .012), (.044, .02)], .008, INK)])))
    for p in fp:
        p.glow = np.full(len(p.v), bulb.glow, np.float32)       # 逐点给：整片和玻璃一样亮（给一个数的话透明的边不亮，会露出方框）

    # 电线：从屁股后面出来，在脚边立着绕一个圈（正面看得到圈），从圈的左边出去再翘起来，线头是插头
    cord = [(-.04, .10, .13), (-.10, .07, .085), (-.16, .045, .068), (-.22, .038, .068), (-.262, .03, .09), (-.274, .018, .125),
            (-.252, .004, .158), (-.212, -.008, .166), (-.176, -.02, .142), (-.17, -.032, .106), (-.19, -.042, .078),
            (-.236, -.046, .07), (-.29, -.04, .094), (-.318, -.03, .15), (-.338, -.016, .23), (-.352, -.006, .31), (-.36, 0, .385)]
    m.add(limb(hb, cord, r=[.023] * len(cord), bones=['tail1', 'tail2', 'tail3'], skin=Skin(METAL, top_light(.4, col='#9b959b', thresh=.4)),
               tris=420, name='cord', reach=.03, until=.06, voxel=.0065))
    a = unit(np.array([-.12, 0, 1.0])); p0 = np.array([-.362, 0, .385])
    pl = Clay(k=.012)
    pl.tube([tuple(p0), tuple(p0 + .03 * a)], r=[.024, .03], bone='tail3', name='neck')
    pl.box(tuple(p0 + .075 * a), (.05, .036, .05), round=.02, rot=(0, -7, 0), bone='tail3', name='plug')
    for dx in (-.021, .021):
        side = np.array([1, 0, .12]) * dx
        pl.tube([tuple(p0 + .11 * a + side), tuple(p0 + .175 * a + side)], r=[.011, .010], bone='tail3', k=.004, name='pin')
    psk = Skin(METAL, top_light(.45, col=METAL_L, thresh=.45), fold_ao(.5, col=METAL_D))
    m.add(pl.build('plug', psk, tris=360, voxel=.0045, face=False, sym=False))
    return m
