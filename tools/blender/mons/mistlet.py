# 雾灵灵：雾气聚成的小熊幽灵。灰色大圆脑袋，耳朵里面是紫的，嘴巴一圈浅色，鼻子小椭圆，嘴是个小「o」；
# 身子比头窄，浅蓝的肚子往下收成一缕雾，像逗号一样甩到一边变成尾巴，尾巴尖是一朵小云；一只手举起来，手心紫色肉垫朝前
from kit import *
from kit.anim import _ClipWriter
import numpy as np

GREY, GREY_D, PALE, PALE_B, PURPLE, PURPLE_D = '#aeb8c9', '#8a93ae', '#d2e6f3', '#9fb7d1', '#8768bb', '#6a4f9e'
NOSE, INK = '#7b879a', '#4c5568'
MUZ = [(0, .548), (.11, .556), (.185, .59), (.205, .632), (.17, .668), (.105, .69), (.05, .712), (0, .716)]   # 嘴巴一圈浅色（正面看的轮廓，右半边）
PAW_L, PAW_R = (.272, -.15, .285), (-.318, -.175, .565)          # 两只手掌心的位置：左手垂着，右手举起来


def build():
    m = Mon('mistlet', gait='float', ear_soft=1.0, tail_wag=1.2, hover=.14, energy=1.15)
    m.bone('body', None, (0, 0, .06), (0, 0, .48))
    m.bone('head', 'body', (0, 0, .48), (0, 0, .95))
    m.bone('ear.L', 'head', (.17, .02, .86), (.23, .03, .99), both=True)
    m.bone('arm.L', 'body', (.17, -.06, .43), PAW_L)
    m.bone('arm.R', 'body', (-.17, -.06, .43), PAW_R)
    m.bone('tail1', 'body', (.05, .05, .13), (.20, .12, .10))
    m.bone('tail2', 'tail1', (.20, .12, .10), (.33, .17, .13))
    m.bone('tail3', 'tail2', (.33, .17, .13), (.43, .17, .29))

    c = Clay(k=.04)
    # 脑袋：大圆，下面两腮鼓一点
    c.ell((0, 0, .728), (.272, .236, .222), bone='head', name='head')
    c.ell((0, -.03, .64), (.258, .20, .13), bone='head', k=.06, name='jowl')
    c.ell((0, -.148, .632), (.178, .112, .098), bone='head', k=.05, name='muzzle')
    # 耳朵：扁扁的圆片，斜着往外
    c.ell((.205, .015, .912), (.092, .05, .086), rot=(0, -30, 0), bone='ear.L', k=.03, both=True, name='ear.L')
    # 身子：比头窄一圈（半宽 .20），肚子圆，底下是圆的（不切平）
    c.bean([(.02, .085, .075), (.06, .16, .148), (.14, .198, .18, -.01), (.24, .204, .186, -.01), (.33, .19, .172), (.42, .168, .152),
            (.50, .15, .135), (.56, 0, 0)], bone='body', name='body')
    # 雾尾巴：从身子下半截往一边、往后扫出去，和身子融成一个逗号，再翘起来，尖上一朵小云
    c.tube([(.0, .03, .14, .135), (.13, .08, .11, .118), (.25, .14, .105, .09), (.35, .175, .15, .066), (.42, .17, .25, .05)],
           bones=['tail1', 'tail2', 'tail3'], k=.075, name='tail')
    for p, r in (((.445, .17, .315), .072), ((.395, .17, .365), .052), ((.50, .16, .36), .056), ((.45, .17, .41), .05),
                 ((.515, .17, .30), .048), ((.385, .16, .295), .045)):
        c.ell(p, (r, r * .9, r), bone='tail3', k=.012, name='cloud')
    hd, jw, mz, tl, cl = (c.prim_id(n) for n in ('head', 'jowl', 'muzzle', 'tail', 'cloud'))
    ears = [c.prim_id('ear.L'), c.prim_id('ear.R')]
    skin = Skin(GREY,
                patch(PALE, shape='ell', c=(0, -.22, .21), r=(.19, .22, .2)),                         # 浅蓝的肚子
                gradient(PALE, axis=(1, 0, 0), lo=.12, hi=.32, prim=tl),                               # 尾巴越往外越淡
                patch(PALE, shape='front', c=(0, 0, 0), poly=smooth_poly(MUZ, sym=True), depth=.02, prim=[hd, jw, mz]),
                prim_color(cl, PALE),
                gradient(PALE, axis=(0, 0, -1), lo=-.32, hi=-.16, alpha=.9),                         # 身子下半截化成浅蓝的雾
                gradient(PALE_B, axis=(0, 0, -1), lo=-.15, hi=-.03, alpha=.85),                      # 最底下蓝灰
                spots(PURPLE, pts=[(.218, -.05, .918, .07)], stretch=(1, .5, 1.05), prim=ears, alpha=.95, ring=PURPLE_D, ring_w=.006),   # 耳朵里面
                top_light(.4, col='#d8e0e8', thresh=.55, soft=.2),
                fold_ao(.45, col=GREY_D, lo=.25, hi=.9))
    body = m.add(c.build('body', skin, tris=2900, face=(0, -1, .1), voxel=.0075))

    # 手：根细、手掌圆；左手垂在肚子边，右手举起来、手心朝前，紫色肉垫
    def arm(sh, paw, bone, up):
        sh, paw = np.array(sh), np.array(paw)
        mid = sh + (paw - sh) * .55 + np.array([0, -.02, .0 if not up else .01])
        pal = paw + np.array([0, -.052, 0])                           # 手心
        side = 1 if paw[0] > 0 else -1
        pads = [tuple(pal) + (.026,)] + [tuple(pal + np.array([side * dx, 0, dz])) + (.011,) for dx, dz in ((-.032, .03), (-.008, .042), (.018, .034))]
        sk = Skin(GREY, spots(PURPLE, pts=[tuple(pal + np.array([0, .01, -.006])) + (.05,)], stretch=(1, .45, 1), alpha=.45, both=False),
                  spots(PURPLE, pts=pads, stretch=(1, .5, 1), both=False), top_light(.4, col='#d8e0e8', thresh=.55))
        return limb(body, [tuple(sh), tuple(mid), tuple(paw)], r=[.048, .056, .066], bone=bone, skin=sk, tris=280)
    m.add(arm((.17, -.06, .43), PAW_L, 'arm.L', False))
    m.add(arm((-.17, -.06, .43), PAW_R, 'arm.R', True))

    # 鼻子：单独一小块，埋深一点；不描边（小零件的描边会在外面浮一圈），边上画一圈深色当轮廓
    n = Clay(k=.01)
    n.ell((0, -.245, .673), (.043, .026, .028), bone='head', name='nose')
    def nose_rim(ctx, cur):
        m_ = smoothstep(.5, .3, -ctx.nrm[:, 1]).astype(F32)[:, None]
        return cur * (1 - m_) + rgb(INK)[None, :] * m_
    m.add(n.build('nose', Skin(NOSE, spots('#d3dae6', pts=[(-.013, -.27, .686, .012)], stretch=(1.6, 1, .8), both=False),
                                nose_rim), tris=140, voxel=.004, face=False, line=0.0))

    # 脸：小眼睛（下半截淡蓝）、小「o」嘴
    face(m, body, style='bead', at=(0, -.23, .738), size=(.064, .084), gap=.124, iris='#a8d4ec', pupil='#4c5872', rim=INK,
         mouth=None, cheek=None, skin_col=GREY)
    m.add(face_draw(body, (0, -.262, .598), [('oval', (0, 0, .017, .021), INK), ('oval', (0, -.002, .009, .012), '#8d97ab')]))
    return clip_tweak(m, flight)


X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


def turn(a, f, bone, *rots, **kw):
    """第 f 帧把 bone 按几个（世界轴, 角度）依次转"""
    a.set(f, bone, rot=[(ax, np.radians(d)) for ax, d in rots], **kw)


def flight(cw):
    if cw.name != 'happy':
        return
    a = _ClipWriter(cw.info, 'fly', 30, loop=True)
    for f in range(1, 32):
        p = (f-1) * np.pi / 15
        a.set(f, 'root', loc=(0, 0, .2 + .045*np.sin(p)))
        turn(a, f, 'body', (X, 40 + 5*np.sin(p-.9)))
        turn(a, f, 'head', (X, -29 - 5*np.sin(p-1.3)))
        # 雾尾巴转到身后，像游一样一节节摆
        turn(a, f, 'tail1', (Z, 34 + 13*np.sin(p-1.0)), (X, -24 + 9*np.sin(p-.8)))
        turn(a, f, 'tail2', (Z, 8 + 19*np.sin(p-1.9)), (X, -8))
        turn(a, f, 'tail3', (Z, 4 + 24*np.sin(p-2.8)))
        # 两只手一上一下划雾
        turn(a, f, 'arm.L', (X, 8 + 14*np.sin(p)), (Y, -(34 + 22*np.sin(p))))
        turn(a, f, 'arm.R', (X, 10 + 14*np.sin(p-.5)), (Y, -10 + 20*np.sin(p-.5)))
        for s, k in [(1, 'L'), (-1, 'R')]:
            turn(a, f, 'ear.'+k, (X, -18 + 8*np.sin(p-1.5)), (Y, s*(6 + 6*np.sin(p-1.2))))
    a.commit()
