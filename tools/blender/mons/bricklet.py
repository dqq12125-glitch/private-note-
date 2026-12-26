# 小砖块：圆墩墩的红棕小肉团，头身连成一个，奶黄的脸和肚皮，头顶和后背几道深色条纹，短手短脚，屁股上一个小尾巴头
from kit import *
from mons._mon47 import BRICK, BRICK_HI, BRICK_LO, STRIPE, CREAM, SHADE, INK, lift

# 正面奶黄（一半，从下往上）：肚皮 → 脖子那儿收一下 → 腮帮子鼓出去 → 眼睛下面 → 嘴上面中间凹下来
MASK = [(0, .075), (.15, .09), (.24, .18), (.268, .32), (.245, .45), (.215, .545, 1), (.272, .60), (.302, .67),
        (.296, .735), (.262, .772), (.212, .768), (.172, .738), (.140, .712), (.105, .704), (.078, .708), (.045, .690), (0, .678)]


def back_stripes(ctx, col):
    """后背三道横纹：从一侧腰上翻过背脊到另一侧，整条不断；两头收尖"""
    x, y, z = ctx.pos.T
    r = np.hypot(y + .03, z - .24)
    a = np.arctan2(y + .03, z - .24)                      # 绕左右轴的角：0 = 正上，正 = 往后
    for a0, w in ((.27, .046), (.67, .056), (1.08, .054)):
        d = np.abs(a - a0 - .06 * np.abs(x)) * r
        taper = smoothstep(.54, .27, np.abs(x)) * smoothstep(.19, .40, r) * smoothstep(.30, .44, z + .25 * (a > .9))   # 两头往前伸到腰侧，越靠前越尖
        t = (aa_mask(d - w * (.04 + .96 * taper), .004) * smoothstep(.0, .05, y + .13) * smoothstep(.19, .22, r))[:, None]
        col = col * (1 - t) + rgb(STRIPE) * t
    # 头顶一道：从额头顺着中线往后脑勺
    d = np.abs(x + .010 * np.sin(y * 20))
    w = y - .8 * np.clip(.955 - z, 0, .3) * (y < -.1)               # 额头那面是竖着的：往下走也算长度
    u = (w + .085) / np.where(w < -.085, .325, .20)
    half = .056 * np.clip(1 - np.abs(u) ** 2.6, 0, 1) ** .7     # 靠脸那头圆钝，后脑勺那头慢慢收
    t = (aa_mask(d - half, .004) * smoothstep(.76, .80, z) * (half > .004))[:, None]
    return col * (1 - t) + rgb(STRIPE) * t


def dome_eye(side=1, size=128, **kw):
    """小拱门一样的黑眼睛：上圆下平（下眼皮微微拱起来），一颗大白点（照原画）"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=4)
    eye = cv.sub(cv.sd_ellipse(0, -.04, .80, .92), cv.sd_ellipse(0, -1.62, 1.75, .92), k=.05)
    cv.fill(eye, INK)
    cv.push_clip(eye)
    cv.fill(cv.sd_ellipse(.02, -.52, .52, .20), '#7a4030', alpha=.85, soft=.06)
    cv.fill(cv.sd_ellipse(-.20, .34, .26, .29), '#ffffff')
    cv.fill(cv.sd_ellipse(.34, -.12, .10, .10), '#ffffff', alpha=.85)
    cv.pop_clip()
    return cv.render()


def under(ctx, col):
    """肚子底下收回石皮色（正面投下来的奶黄别在底上留一块方的）"""
    t = (smoothstep(.135, .085, ctx.pos[:, 2]) * smoothstep(-.20, -.12, ctx.pos[:, 1]))[:, None]
    return col * (1 - t) + rgb('#9d5038') * t


def build():
    m = Mon('bricklet', gait='hop', energy=.95, heaviness=1.2, ear_soft=.6, tail_wag=.8, plant=True, habit='look')
    m.bone('body', None, (0, .03, .14), (0, 0, .52))
    m.bone('head', 'body', (0, 0, .52), (0, -.05, .94))
    m.bone('arm.L', 'body', (.335, -.055, .475), (.430, -.125, .255), both=True)
    m.bone('leg.L', None, (.190, -.16, .16), (.207, -.20, 0), both=True)
    m.bone('tail1', 'body', (0, .46, .240), (0, .60, .245))

    c = Clay(k=.05)
    c.bean([(.062, 0, 0, .03), (.082, .180, .200, .042), (.15, .312, .345, .060), (.32, .418, .455, .085), (.49, .398, .420, .065), (.65, .338, .325, -.005),
            (.80, .308, .288, -.055), (.88, .264, .256, -.060), (.945, .188, .186, -.060), (.988, .100, .098, -.058), (1.006, 0, 0, -.058)],
           bones=['body', 'head'], name='torso', w_blur=.02)
    c.ell((0, -.058, .800), (.262, .256, .203), bone='head', k=.04, name='dome')                      # 头顶盖一个圆的，收口的地方不起棱
    c.ell((0, -.215, .690), (.285, .165, .115), bone='head', k=.085, name='muzzle')
    c.ell((.208, -.190, .665), (.118, .100, .092), bone='head', k=.075, both=True, name='cheek.L')
    c.ell((.128, -.228, .806), (.118, .102, .106), bone='head', k=.08, both=True, name='brow.L')      # 眼睛底下垫平一点，斜着看眼睛不歪
    c.ell((0, -.145, .300), (.275, .210, .200), bone='body', k=.07, name='belly')
    # 四只短脚
    c.tube([(.178, -.140, .200), (.202, -.180, .065)], r=[.105, .082], bone='leg.L', name='leg.L', both=True, k=.03, crease=.35)
    c.ell((.206, -.205, .048), (.086, .100, .050), bone='leg.L', k=.02, both=True, name='foot.L')
    c.tube([(.226, .255, .200), (.250, .275, .060)], r=[.100, .072], bone='body', name='hind.L', both=True, k=.03, crease=.35)
    c.ell((.252, .265, .045), (.075, .085, .047), bone='body', k=.02, both=True, name='hfoot.L')
    c.ell((0, .535, .245), (.070, .095, .064), bone='tail1', k=.035, crease=.25, name='tail')
    front = [c.prim_id(n) for n in ('torso', 'dome', 'muzzle', 'cheek.L', 'cheek.R', 'belly', 'brow.L', 'brow.R')]
    limbs = [c.prim_id(n) for n in ('leg.L', 'leg.R', 'foot.L', 'foot.R', 'hind.L', 'hind.R', 'hfoot.L', 'hfoot.R')]
    mask = smooth_poly(MASK, sym=True)
    skin = Skin(BRICK,
                gradient(BRICK_HI, lo=.70, hi=1.0),
                prim_color(limbs, '#9d5038'),
                back_stripes,
                patch(CREAM, shape='front', c=(0, 0, 0), poly=mask, depth=.02, prim=front, back_cut=-.14),
                under,
                patch(SHADE, shape='front', c=(0, 0, 0), depth=.02, prim=front,                       # 下巴底下一弯影子
                      poly=smooth_poly([(0, .505), (.10, .515), (.212, .548, 1), (.11, .535), (0, .533)], sym=True)),
                patch(SHADE, shape='front', c=(0, 0, 0), depth=.02, prim=front, back_cut=-.3,
                      poly=smooth_poly([(0, .082), (.15, .097), (.235, .175, 1), (.13, .145), (0, .135)], sym=True)))
    body = m.add(c.build('body', skin, tris=3300, face=False))

    # 小短手：像两片小鳍垂在身子两边
    m.add(limb(body, [(.320, -.055, .490), (.398, -.090, .410), (.433, -.118, .320), (.426, -.135, .262)], r=[.050, .068, .062, .046],
               bone='arm.L', skin=Skin(BRICK, gradient(BRICK, '#a2533a', lo=.28, hi=.40)), tris=260), both=True)

    face(m, body, style='bead', at=(0, -.29, .814), size=(.098, .130), gap=.142, tilt=0, iris='#6a3124', pupil='#2a120e', rim=INK,
         mouth=None, cheek=None, skin_col=BRICK)
    eyes_paint(m, dome_eye)
    lip = [(-.166, .046), (-.158, .022), (-.130, .008), (-.104, .007), (-.082, .016), (-.045, -.008), (0, -.020)]
    m.add(face_draw(body, (0, -.4, .698), [
        ('line', [(-.050, .056), (-.036, .042)], .0105, INK, .2), ('line', [(.050, .056), (.036, .042)], .0105, INK, .2),
        ('line', lip + [(-x, z) for x, z in lip[-2::-1]], .0110, INK, .2)]))
    clip_tweak(m, lambda cw: lift(cw) if cw.name in ('walk', 'attack', 'hit', 'idle', 'happy') else None)
    return m
