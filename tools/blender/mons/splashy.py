# 水花鱼：圆滚滚的小鱼，大眼睛，张嘴笑，下半张脸白色，头顶一片背鳍，两边胸鳍，底下两片小鳍当脚，身后分叉的尾鳍
import math
from kit import *

BODY, WHITE, SHADE, INK, LINE = '#68ccf4', '#def7fe', '#b2d4e9', '#123247', '#1c5776'
SPOT, SPOT2, FIN, RAY, HI = '#068dc9', '#3984aa', '#5bbbe8', '#2f86b8', '#a9e6fb'

# 正面的白色（一半，从下往上）：下巴 → 腮 → 鼓上去碰到眼睛下沿 → 鼻梁上往下凹（鼻子那块留蓝）
MASK = [(0, .1), (.14, .12), (.24, .18), (.29, .28), (.3, .38), (.285, .45), (.25, .5), (.2, .535), (.15, .545), (.1, .53), (.06, .505), (0, .49)]


def build():
    m = Mon('splashy', gait='swim', energy=1.1, ear_soft=1.0, tail_wag=1.2)
    m.bone('body', None, (0, .05, .2), (0, .05, .62))
    m.bone('head', 'body', (0, -.05, .5), (0, -.12, .82))
    m.bone('tail1', 'body', (0, .3, .43), (0, .48, .45))
    m.bone('tail2', 'tail1', (0, .48, .45), (0, .63, .46))

    # 身子：一个圆球，前面脸鼓一点，后面收成尾柄
    c = Clay(k=.06)
    c.ell((0, .045, .47), (.30, .375, .335), bone='body', name='ball')
    c.ell((0, -.115, .49), (.272, .235, .3), bone='head', k=.07, name='cheek')     # 整张脸跟着头骨，眼睛嘴巴不会陷进去
    c.tube([(0, .24, .46), (0, .43, .455), (0, .58, .46)], r=[.21, .115, .062], bones=['body', 'tail1', 'tail2'], k=.07, name='stalk')
    front = [c.prim_id('ball'), c.prim_id('cheek')]
    skin = Skin(BODY,
                patch(WHITE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), back_cut=.3, depth=None),   # 身子两边留蓝                                                     # 嘴巴一圈 + 两腮白色，身子两边留蓝
                patch(SHADE, shape='ell', c=(0, .02, .04), r=(.3, .5, .2), alpha=.9),                               # 肚子底下浅灰蓝
                spots(SPOT, pts=[(.0, -.2, .76, .036), (.1, -.22, .72, .03), (-.09, -.2, .74, .028), (-.17, -.17, .68, .024),
                                 (.0, -.12, .8, .036), (.12, -.1, .78, .032), (-.11, -.06, .81, .03), (.2, .02, .74, .028),
                                 (-.2, .05, .74, .034), (.06, .06, .815, .03), (-.04, .16, .78, .028), (.16, .16, .7, .026),
                                 (.26, .1, .6, .03), (-.27, .12, .58, .028), (.1, .32, .5, .026), (-.12, .3, .52, .03)],
                      stretch=(1.2, 1, .75), both=False),
                spots(SPOT2, pts=[(.15, -.17, .71, .022), (-.17, -.15, .7, .024), (.08, .2, .72, .02)], stretch=(1.2, 1, .8), both=False),
                spots(HI, pts=[(.1, -.2, .74, .03)], stretch=(1.3, 1, .7), both=False, alpha=.7),     # 头顶的水光
                shade=.55)
    body = m.add(c.build('body', skin, tris=2900, face=False))

    # 脸：亮亮的大眼睛，张嘴笑露舌头
    face(m, body, style='shiny', eye='round', at=(0, -.3, .6), size=(.141, .167), gap=.112, iris='#2b6f99', pupil=INK, rim=LINE,
         mouth='laugh', mouth_size=(.23, .14), mouth_dz=-.12, cheek=None, skin_col=BODY)
    sclera_eyes(m, '#2b6f99', pupil=INK, rim=LINE, frac=.68, inward=.1, up=.02, fill=(.74, .78))   # 白眼白 + 大黑眼珠

    fin_skin = lambda p, *rays: Skin(FIN, p.edge(LINE, .012, alpha=.85), *[p.line(RAY, r, .008) for r in rays])

    # 背鳍：从头顶往后扫的一片
    d = Puff([(-.11, 0), (-.1, .06), (-.05, .13), (.06, .2, 1), (.06, .15), (.08, .09), (.11, .04), (.15, 0)],
             at=(0, -.02, .81), dir=(0, .3, 1), face=(1, 0, 0), thick=.045, rim=.013, size=1.47)
    m.add(d.part('dorsal', fin_skin(d, [(-.04, .02), (.03, .16)], [(.02, .02), (.06, .11)]), bone='body', tris=260))

    # 胸鳍：两边往外往上张开
    p = Puff([(-.05, 0), (-.08, .07), (-.075, .16), (-.06, .25, 1), (-.0, .18), (.04, .17, 1), (.06, .1), (.05, 0)],
             at=(.27, .0, .5), dir=(.7, .3, .8), face=(.85, -.35, .2), thick=.035, rim=.01, cup=.025, size=1.3)
    m.bone('fin.L', 'body', p.at(0, 0), p.at(0, .2), both=True)
    m.add(p.part('pec', fin_skin(p, [(-.03, .03), (-.05, .2)], [(0, .03), (.01, .15)]), bone='fin.L', tris=240), both=True)

    # 腹鳍当脚：两片往下，尖点在地上
    q = Puff([(-.06, 0), (-.1, .07), (-.095, .15, 1), (-.03, .125), (.0, .16, 1), (.04, .13), (.085, .155, 1), (.1, .07), (.06, 0)],
             at=(.13, -.08, .17), dir=(.45, -.2, -1), face=(.35, -1, .15), thick=.034, rim=.01, cup=-.02, size=1.08)
    m.bone('leg.L', 'body', q.at(0, 0), q.at(0, .14), both=True)
    m.add(q.part('pelvic', fin_skin(q, [(0, .02), (-.07, .13)], [(0, .02), (.0, .14)], [(0, .02), (.07, .13)]), bone='leg.L', tris=200), both=True)

    # 臀鳍：后面底下一小片
    a = Puff([(-.04, 0), (-.03, .06), (.02, .1, 1), (.05, .04), (.05, 0)],
             at=(0, .31, .21), dir=(0, .6, -1), face=(1, 0, 0), thick=.028, rim=.009, size=1.)
    m.add(a.part('anal', fin_skin(a, [(0, .01), (.01, .07)]), bone='tail1', tris=120))

    # 尾鳍：竖着的一片，分两叉
    f = Puff([(-.05, 0), (-.12, .07), (-.2, .19, 1), (-.09, .165), (0, .11, 1), (.09, .165), (.2, .2, 1), (.12, .07), (.05, 0)],
             at=(0, .575, .46), dir=(0, 1, .08), face=(1, 0, 0), thick=.05, rim=.013, size=1.54)
    m.add(f.part('tailfin', fin_skin(f, [(0, .01), (-.13, .15)], [(0, .01), (.13, .16)], [(0, .01), (0, .09)]), bone='tail2', tris=300))
    clip_tweak(m, _flop)                                           # 倒下时鳍软软地垂下来
    return m


def _flop(cw):
    """倒下：胸鳍往后收、贴着身子，腹鳍往尾巴那边折，落地时晃一下（不再直挺挺地戳着）"""
    if cw.name != 'faint':
        return
    for f in range(1, cw.span + 2):
        u = (f - 1) / cw.span
        k = min(1., max(0., (u - .2) / .45))
        k = k * k * (3 - 2 * k) + .18 * math.sin(min(1., max(0., (u - .55) / .45)) * math.pi * 2) * (u > .55)
        for b, sd in (('fin.L', 1), ('fin.R', -1)):
            add_turn(cw, b, f, (0, 0, 1), sd * 60 * k)                 # 往后收，贴着身子
            add_turn(cw, b, f, (0, 1, 0), sd * 12 * k)
        for b in ('leg.L', 'leg.R'):
            add_turn(cw, b, f, (1, 0, 0), 55 * k)                      # 腹鳍往尾巴那边折
