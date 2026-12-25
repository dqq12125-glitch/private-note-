# 幽灵船：一只碗形的小木船。船头就是脸：两只大眼睛、下面一张张开的嘴，一条扁扁的船头木条从船舷一直往下压到龙骨，
# 船舷上一截船首斜桅；船身一道道木板缝，船舷一圈浅色，船尾高起来，后甲板前面那堵墙上有扇小门（从前面斜着看得到）；
# 一根桅杆、顶上一个瞭望台、一根横杆挂着鼓起来、下边破了的白帆，帆上一个卷起来的青色浪头；船底下贴着一层雾
from kit import *
import numpy as np
from mons._swim44 import *

WOOD, WOOD_D, WOOD_L, DARK, SAIL, SAIL_D = '#7e524c', '#5d3c3a', '#a2776b', '#411c17', '#ddd0cd', '#b1a1a2'
CYAN, CYAN_D, INK, FOG, FOG_D, TONGUE = '#8ddae9', '#5bb6cc', '#411c17', '#dcd4da', '#b9adb6', '#b4615a'

HC, HR = np.array([0, .02, .45]), np.array([.30, .37, .43])   # 船身：一个椭球的下半截
DECK, QDECK, STEP = .33, .47, (.10, .135)                      # 主甲板、后甲板多高，台阶在哪（y）
BAND_W, BAND_H = .026, .015                                    # 船头木条：半宽、凸出多少


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def rim_z(y):
    """船舷有多高：船尾高起来，船头也略翘"""
    return .45 + .095 * ss(.08, .33, y) + .035 * ss(.12, .34, -y)


def floor_z(y):
    """甲板：船尾那一截高一层（后甲板），台阶前面那堵墙上开门"""
    return DECK + (QDECK - DECK) * ss(STEP[0], STEP[1], y)


def ell_d(P, c, r):
    c = np.asarray(c, F32); r = np.asarray(r, F32)
    q = (P - c) / r
    k0 = np.sqrt((q * q).sum(-1)); k1 = np.sqrt(((P - c) ** 2 / r ** 4).sum(-1))
    return (k0 * (k0 - 1) / np.maximum(k1, 1e-9)).astype(F32)


def hull_w(y):
    """船身横向收窄：船头只收一点（钝钝的碗，斜着看两只眼睛和嘴都在），船尾略收"""
    return 1 - .12 * ss(-.02, -.37, y) - .1 * ss(.2, .4, y)


def band(P):
    """船头木条在哪（0..1）：中线两边 BAND_W 宽，从船舷压到嘴上面；嘴下面接一条窄一点的龙骨条，一直到底"""
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    ax = np.abs(x)
    up = (1 - ss(BAND_W - .006, BAND_W + .006, ax)) * ss(.205, .228, z)
    lo = (1 - ss(.016, .026, ax)) * ss(.03, .07, z) * (1 - ss(.13, .15, z))
    return (np.maximum(up, lo) * ss(-.02, -.12, y)).astype(F32)


def hull_fn(P):
    """船身：椭球切掉上面，再挖出甲板那一层凹下去；船头中线一条扁木条凸出来"""
    y, z = P[..., 1], P[..., 2]
    W = hull_w(y).astype(F32)
    yq = y + (y - .02) * .156 * ss(0, -.15, y)                  # 船头那半截短一点、圆一点（脸更朝前）
    Q = np.stack([P[..., 0] / W, yq, z], -1)
    outer = smax(ell_d(Q, HC, HR) * np.minimum(W, 1), (-.262 - y).astype(F32), .05)   # 船头再压平一点：斜着看两只眼睛都在
    outer = outer - F32(BAND_H) * band(P)
    outer = smax(outer, (z - rim_z(y)).astype(F32), .014)
    well = np.maximum(ell_d(Q, HC, HR - .05) * np.minimum(W, 1), (floor_z(y) - z).astype(F32))
    return smax(outer, -well, .012)


def mix_layer(fn):
    """现写一层：fn(P, N) → (颜色, 0..1 的遮罩)"""
    def layer(ctx, cur):
        col, m = fn(ctx.pos.astype(F32), ctx.nrm.astype(F32))
        c = np.array([int(col[i:i + 2], 16) / 255 for i in (1, 3, 5)], F32)
        m = np.clip(m, 0, 1)[:, None].astype(F32)
        return cur * (1 - m) + c * m
    return layer


def gunwale(P, N):
    """船舷一圈浅色木头"""
    return WOOD_L, ss(-.045, -.03, P[:, 2] - rim_z(P[:, 1]))


def deck(P, N):
    """甲板：朝上、比船舷低的地方，一条条木板"""
    up = (N[:, 2] > .6) & (P[:, 2] < rim_z(P[:, 1]) - .02)
    x = P[:, 0] / .05
    seam = np.abs(x - np.round(x)) * .05 < .003
    return WOOD_D, up * (.35 + .65 * seam)


def inner_wall(P, N):
    """船舷里面那一圈：暗一点（台阶那堵墙除外）"""
    inside = (N[:, 0] * P[:, 0] / HR[0] ** 2 + N[:, 1] * (P[:, 1] - HC[1]) / HR[1] ** 2) < 0
    step = (N[:, 1] < -.6) & (P[:, 1] > .05) & (P[:, 1] < .2) & (P[:, 2] < QDECK + .01)
    return WOOD_D, inside * (N[:, 2] < .6) * (P[:, 2] > DECK - .01) * (1 - step) * .8


def _arch(P, hw, z0, z1):
    x, z = P[:, 0], P[:, 2]
    return (np.abs(x) < hw) & (z > z0) & ((z < z1) | (x * x + (z - z1) ** 2 < hw * hw))


def door_frame(P, N):
    """后甲板前面那堵墙（朝船头）：浅色门框"""
    on = (N[:, 1] < -.55) & (P[:, 1] > .05) & (P[:, 1] < .2)
    return WOOD_L, on & _arch(P, .058, DECK + .005, QDECK - .07)


def door(P, N):
    """门：上面是圆的"""
    on = (N[:, 1] < -.55) & (P[:, 1] > .05) & (P[:, 1] < .2)
    return DARK, on & _arch(P, .042, DECK + .012, QDECK - .07)


def planks(P):
    """船身外面的木板缝（避开脸和船头木条）"""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    face = (np.abs(x) < .17) & (y < -.18) & (z > .12) & (z < .37)
    return (1 - face) * (z < rim_z(y) - .05) * (1 - band(P))


def band_lines(P, N):
    """船头木条两边一道深色缝"""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    up = (np.abs(np.abs(x) - BAND_W - .002) < .0035) & (z > .225) & (z < rim_z(y) - .01)
    lo = (np.abs(np.abs(x) - .023) < .003) & (z > .05) & (z < .14)
    on = (up | lo) & (y < -.15)
    return DARK, on * .85


SAIL_OUT = [(0, 0), (.20, 0), (.205, .1), (.20, .2), (.195, .28, 1), (.165, .25, 1), (.145, .30, 1), (.105, .275, 1),
            (.07, .315, 1), (.035, .285, 1), (0, .305, 1)]
# 帆上的浪头（帆自己的坐标：横（+ 是从正面看的左边）、从上往下）：左边一条低低的浪尾，右边高高的浪峰往左卷下来
WAVE = [(.17, .222), (.11, .212), (.06, .195), (.02, .17), (-.01, .135), (-.04, .10), (-.075, .078), (-.115, .072), (-.15, .088),
        (-.17, .118), (-.168, .152), (-.15, .178), (-.125, .186), (-.10, .175), (-.092, .155), (-.105, .14), (-.122, .145),
        (-.12, .16), (-.135, .205), (-.16, .228), (.0, .232)]
CURL = [(-.04, .105), (-.085, .092), (-.135, .105), (-.152, .135), (-.14, .163), (-.115, .17)]                   # 浪峰里卷的一道
FOAM = [[(.085, .21), (.065, .182), (.075, .16), (.095, .168)], [(.035, .19), (.022, .16), (.035, .138), (.055, .147)]]   # 两根浪花手指


def moves(m):
    # swim：船身平着起伏（前后左右不过两度，里面坐得稳），帆鼓动、桅杆微晃；kneel：沉到贴地，让人翻过船舷
    def swim(p, u):
        t = 2 * math.pi * u
        p('body', (X, 1.6 * math.sin(t)), (Y, 1.2 * math.cos(t)))
        p('prop.mast', (X, -1.5 * math.sin(t - .6)))
        p('ear.L', (X, -9 - 6 * math.sin(2 * t)), (Z, 3 * math.sin(t)))

    def kneel(p, u):
        q = ss(0, .9, u)
        p('ear.L', (X, 5 * q))
    return clips(m, {'swim': (48, True, 8, swim, lambda u: .02 + .022 * (1 + math.sin(2 * math.pi * u))),
                     'kneel': (24, False, 6, kneel, lambda u: .051 * (1 - ss(0, .9, u)))})


def build():
    m = Mon('ghostship', gait='float', ear_soft=1.4, hover=.112)
    m.bone('body', None, (0, 0, .04), (0, 0, .28))
    m.bone('head', 'body', (0, 0, .28), (0, 0, .58))
    m.bone('prop.mast', 'head', (0, .03, .45), (0, .03, .97))
    m.bone('ear.L', 'prop.mast', (0, -.035, .80), (0, -.06, .52))

    # 船身
    c = Clay(k=.02)
    c.sdf(hull_fn, ((-.33, -.42, -.02), (.33, .42, .6)), bone='head', name='hull')
    skin = Skin(WOOD,
                gradient(WOOD_D, axis=(0, 0, -1), lo=-.3, hi=-.1, alpha=.5),
                mix_layer(lambda P, N: (WOOD_L, band(P) * .35)),
                contour_lines(DARK, lambda P: P[:, 2], [.12, .22, .315, .40], w=.0042, keep=planks, alpha=.75),
                mix_layer(band_lines),
                mix_layer(inner_wall), mix_layer(deck), mix_layer(gunwale), mix_layer(door_frame), mix_layer(door),
                top_light(.45, col=WOOD_L, thresh=.6, soft=.2),
                fold_ao(.5, col=DARK, lo=.25, hi=.9),
                gradient(FOG_D, axis=(0, 0, -1), lo=-.08, hi=-.03, alpha=.5))
    hull = m.add(c.build('hull', skin, tris=3000, face=(0, -1, 0), voxel=.0065, sym=True))

    # 船首斜桅：从船头的船舷上翘出去，头上一个圆疙瘩
    s = Clay(k=.015)
    s.tube([(0, -.272, .43), (0, -.305, .49), (0, -.34, .545)], r=[.03, .029, .026], bone='head', name='stem')
    s.ell((0, -.348, .56), (.032, .032, .032), bone='head', name='knob')
    m.add(s.build('stem', Skin(WOOD, top_light(.5, col=WOOD_L, thresh=.4), fold_ao(.4, col=WOOD_D)), tris=240, voxel=.005, face=False))

    # 脸：两只大眼睛分在木条两边，下面张着嘴
    face(m, hull, style='bead', at=(0, -.26, .30), size=(.082, .102), gap=.086, iris='#5a2f26', pupil='#2a1210', rim=INK,
         mouth=None, cheek=None, skin_col=WOOD)
    m.add(face_draw(hull, (0, -.29, .184), [('fill', [(-.058, .014), (.058, .014), (.046, -.013), (.02, -.034), (-.02, -.034), (-.046, -.013)], DARK),
                                           ('oval', (0, -.021, .021, .009), TONGUE),
                                           ('line', [(-.053, .014), (.053, .014)], .007, INK)]))

    # 桅杆、横杆
    t = Clay(k=.012)
    t.tube([(0, .03, .30), (0, .03, .96)], r=[.022, .016], bone='prop.mast', name='mast')
    t.ell((0, .03, .962), (.022, .022, .03), bone='prop.mast', name='top')
    t.tube([(-.215, .0, .815), (.215, .0, .815)], r=[.016, .016], bone='prop.mast', name='yard')
    t.ell((.222, 0, .815), (.022, .022, .022), bone='prop.mast', both=True, name='yardend.L')
    tsk = Skin(WOOD, top_light(.5, col=WOOD_L, thresh=.4), fold_ao(.4, col=WOOD_D))
    m.add(t.build('mast', tsk, tris=480, voxel=.005, face=False))
    # 瞭望台：转出来的小木桶，上沿一圈浅色、中间一道箍
    nest_prof = [(.858, 0), (.86, .045), (.872, .064), (.905, .072), (.91, .078), (.922, .08), (.928, .074), (.93, .05), (.932, 0)]
    nsk = Skin(WOOD, mix_layer(lambda P, N: (WOOD_L, (P[:, 2] > .905) * 1.0)),
               mix_layer(lambda P, N: (WOOD_D, (np.abs(P[:, 2] - .885) < .005) * 1.0)),
               mix_layer(lambda P, N: (DARK, (N[:, 2] > .8) * (np.hypot(P[:, 0], P[:, 1] - .03) < .062))),
               top_light(.4, col=WOOD_L, thresh=.5))
    m.add(lathe_part('nest', nsk, nest_prof, segs=20, c=(0, .03), bone='prop.mast'))

    # 帆：挂在横杆上，被风鼓得往前兜，下边破成几个尖；帆上一个卷起来的浪头
    sp = Puff(SAIL_OUT, sym=True, at=(0, -.03, .80), dir=(0, 0, -1), face=(0, -1, 0), thick=.026, rim=.008, cup=-.08, bend=16)
    ssk = Skin(SAIL, sp.edge(SAIL_D, .02, alpha=.55),
               gradient(SAIL_D, axis=(0, 0, -1), lo=-.70, hi=-.52, alpha=.5),
               sp.fill(CYAN, WAVE),
               sp.line(CYAN_D, CURL, .012),
               sp.line('#e9fbff', FOAM[0], .011), sp.line('#e9fbff', FOAM[1], .011),
               sp.line(INK, WAVE + WAVE[:1], .006))
    m.add(sp.part('sail', ssk, bone='ear.L', tris=520))

    # 船底下贴着一层薄雾：扁扁的、不描边，跟着船身走（倒下时贴在船底，不会立起来变成一堵墙）
    f = Clay(k=.035)
    # 只铺在船底那一小块里（横着不超出船身）：倒下时不会戳进地里
    for p, r in (((0, .03, .04), (.10, .2, .026)), ((.05, -.09, .045), (.06, .07, .024)), ((-.055, .08, .045), (.06, .07, .024)),
                 ((.045, .16, .05), (.05, .06, .022)), ((-.04, -.15, .055), (.05, .05, .022))):
        f.ell(p, r, bone='head', name='fog')
    fog = f.build('fog', Skin(FOG, gradient(FOG_D, axis=(0, 0, 1), lo=.02, hi=.09, alpha=.6), shade=.25), tris=360, voxel=.007, face=False)
    fog.line = 0.0
    fog.loose = True
    m.add(fog)
    return moves(m)
