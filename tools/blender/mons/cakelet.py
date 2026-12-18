# 蛋糕宝：粉色奶油转三圈、顶上一颗草莓，奶油上是脸，下面奶黄色带褶的纸托，两只小手两只小脚
from kit import *
import numpy as np

PINK, PINK_D, PINK_L = '#fea7bb', '#e9849c', '#ffd0dc'
CREAM, TAN, CAKE, CAKE_D = '#fdeec4', '#e9c18e', '#e8574a', '#c94540'
BERRY, BERRY_D, SEED, LEAF, LEAF_D, INK = '#e23c3c', '#b8282f', '#fde7a0', '#79b44f', '#4d8a37', '#3f1d16'


def build():
    m = Mon('cakelet', gait='hop', ear_soft=1.2)
    m.bone('body', None, (0, 0, .08), (0, 0, .46))
    m.bone('head', 'body', (0, 0, .46), (0, 0, .80))
    m.bone('arm.L', 'body', (.29, -.02, .34), (.315, -.06, .19), both=True)
    m.bone('leg.L', None, (.088, -.03, .12), (.088, -.05, 0), both=True)

    # 奶油 + 蛋糕 + 小脚：一整块黏土
    c = Clay(k=.03)
    c.ell((0, 0, .472), (.318, .318, .046), bone='body', k=.012, name='cake')     # 比纸托口宽一圈：纸托的褶插进蛋糕底下，交界是一条平的线（不是锯齿）
    c.ell((.096, -.105, .046), (.07, .085, .047), bone='leg.L', k=.01, both=True, name='foot.L')
    # 奶油：底下一大圈（脸在这，矮一点、肩在 .64–.66）→ 往里收到半径 .21 → 螺旋往上收 → 尖
    c.bean([(.482, 0, 0), (.505, .27, .263), (.545, .312, .304), (.595, .316, .308), (.635, .296, .288), (.66, .256, .249),
            (.675, .21, .205), (.69, .12, .115), (.70, 0, 0)],
           bone='head', k=.022, name='frost')
    sw = helix_pts((0, 0, 0), r=(.205, .08), z=(.66, .78), turns=1.5, phase=215, n=30, tube=(.08, .046))
    sw = [p[:3] + (p[3] * (.45 + .55 * min(1, i / 5)),) for i, p in enumerate(sw)]   # 头几个点细一点：从奶油里慢慢长出来，不是一截钝头
    c.tube(sw, bone='head', k=.03, crease=.15, name='swirl')
    c.tube([(.045, .01, .772), (.0, .0, .806), (-.045, .01, .81), (-.072, .02, .797)], r=[.05, .042, .03, .018], bone='head', k=.02, name='tip')

    cake, feet = c.prim_id('cake'), [c.prim_id('foot.L'), c.prim_id('foot.R')]

    def cake_band(ctx, cur):
        """蛋糕那一圈按高度上色（不按零件混，免得和奶油的交界一条条花）：奶油下沿往下是红的，再往下一点深"""
        z = ctx.pos[:, 2]
        side = np.hypot(ctx.pos[:, 0], ctx.pos[:, 1]) > .2
        red = (smoothstep(.502, .494, z) * side)[:, None]
        dk = (smoothstep(.468, .452, z) * side * .7)[:, None]
        out = cur * (1 - red) + rgb(CAKE) * red
        return out * (1 - dk) + rgb(CAKE_D) * dk
    frost = [c.prim_id('frost'), c.prim_id('swirl'), c.prim_id('tip')]
    skin = Skin(PINK,
                top_light(.45, col=PINK_L, thresh=.6, soft=.22, prim=frost),
                fold_ao(.2, col=PINK_D, lo=.4, hi=.92, prim=frost),            # 奶油下沿那一圈别压出一道道深色
                spots('#f47e8a', pts=[(.162, -.27, .578, .040)], stretch=(1, 1, .55), alpha=.9, prim=frost),
                cake_band,
                prim_color(feet, CREAM))
    body = m.add(c.build('body', skin, tris=2600, face=(0, -1, .1), voxel=.0075))

    # 纸托：折纸褶，一面亮一面暗，折进去的地方一道细线
    cup = Skin(CREAM, angle_bands(TAN, n=14, duty=.5, phase=.5, line=INK, line_w=.0026),
               gradient('#d9ab78', axis=(0, 0, -1), lo=-.2, hi=-.05, alpha=.5))
    m.add(pleat_cup('cup', cup, z=(.072, .462), r=(.216, .298), n=14, depth=.010, rows=3, bevel=.014))

    # 小手：贴着纸托两边
    m.add(limb(body, [(.276, -.02, .335), (.31, -.04, .27), (.306, -.06, .195)], r=[.034, .043, .039], bone='arm.L',
               skin=Skin(CREAM), tris=200), both=True)

    # 脸
    face(m, body, style='bead', at=(0, -.30, .62), size=(.072, .084), gap=.108, iris='#6a3a30', pupil='#3a1d18', rim=INK,
         mouth=None, cheek=None, skin_col=PINK)
    m.add(face_draw(body, (0, -.32, .57), [
        ('line', [(-.036, .010), (-.019, -.007), (0, -.011), (.019, -.007), (.036, .010)], .009, INK)]))

    # 草莓：歪着放在尖上，上面一圈绿叶
    a = unit(np.array([.30, -.05, 1.0])); base = np.array([.025, 0, .79])
    s = Clay(k=.03)
    SB = 1.15                                                   # 草莓整体放大（原画里草莓挺显眼）
    s.bean([tuple(base + SB * q * a) + (SB * r, SB * r * .96) for q, r in ((0, 0), (.035, .036), (.095, .073), (.145, .079), (.178, .062), (.192, 0))],
           axis=tuple(a), bone='ear.L', name='berry')
    mid = base + SB * .11 * a
    seeds = []
    for p, n in ell_pts((0, 0, 0), (1, 1, 1), 40, seed=3):
        pos, nrm = s.surface(mid, n)
        if pos is None: continue
        h = (np.asarray(pos) - base) @ a
        if SB * .03 < h < SB * .165: seeds.append((pos[0], pos[1], pos[2], .0088))
    m.bone('ear.L', 'head', (.02, 0, .80), tuple(base + SB * .2 * a))
    sk = Skin(BERRY, top_light(.12, col='#ff7a6e', thresh=.35),
              gradient(BERRY_D, axis=tuple(-a), lo=-(base @ a) - .07, hi=-(base @ a) - .01, alpha=.8),
              spots(SEED, pts=seeds, both=False, ring=BERRY_D, ring_w=.0035, stretch=(1, 1, 1.35)))
    m.add(s.build('berry', sk, tris=480, voxel=.006, face=False, sym=False))
    top = base + SB * .183 * a
    lf = Puff(star_poly(.096, .033, 5, rot=90), at=tuple(top), dir=(0, -1, 0), face=tuple(a), thick=.02, rim=.007, cup=.035)
    m.add(lf.part('calyx', Skin(LEAF, lf.edge('#93c968', .008, alpha=.7)), bone='ear.L', tris=260))
    st = Clay(k=.01); st.tube([tuple(top), tuple(top + .03 * a + (.004, 0, 0)), tuple(top + .05 * a + (.018, 0, 0))], r=[.011, .009, .007], bone='ear.L')
    m.add(st.build('stem', Skin(LEAF_D), tris=70, voxel=.004, face=False, sym=False))
    return m
