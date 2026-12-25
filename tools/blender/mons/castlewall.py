# 城墙兽：小砖块长大以后用两条腿站着的红棕石汉子，头顶一把石冠，后背一排宽石刺，奶黄大下巴咧嘴露白牙，腰上和前臂两道深纹，两只大石拳头
from kit import *
from mons._mon47 import (BRICK, BRICK_HI, BRICK_LO, STRIPE, CREAM, SHADE, INK, block, boulder, horn, nod, on_drum, seam_part)

PLATE = '#b05f3f'
TONE = dict(hi='#cf8259', lo='#7d3f2d', up=.40, down=-.08, amt=(.8, .8))
LINE = '#5b3126'                                          # 身上画的墨线（胸口波浪、石块接缝）
MASK = [(0, .505), (.10, .512), (.180, .545), (.236, .590), (.236, .655), (.188, .690), (.158, .682), (.125, .652), (.07, .637), (0, .634)]
BELLY = [(0, .186), (.110, .200), (.176, .275), (.204, .375), (.196, .455), (.150, .520), (0, .540)]
HC, HR = (0, .100, .550), (.245, .165, .175)              # 驼着的后背


def build():
    m = Mon('castlewall', gait='biped', heaviness=1.45, energy=.92, plant=True, attack_style='swipe', punch=True, arms_wide=True)
    m.bone('body', None, (0, .01, .22), (0, 0, .52))
    m.bone('head', 'body', (0, -.03, .52), (0, -.07, .84))
    m.bone('arm.L', 'body', (.255, 0, .565), (.400, -.085, .195), both=True)
    m.bone('leg.L', None, (.135, .0, .245), (.160, -.040, 0), both=True)

    c = Clay(k=.042)
    c.bean([(.15, 0, 0, .01), (.20, .195, .165, .005), (.32, .254, .208, .0), (.46, .246, .200, .010), (.56, .210, .175, .030), (.64, 0, 0, .03)],
           bones=['body', 'body'], name='torso', w_blur=.012)
    c.ell(HC, HR, bone='body', k=.05, name='hump')
    c.ell((0, -.078, .476), (.198, .140, .092), bone='body', k=.030, crease=.3, name='chest')       # 胸口鼓出来一截，压着下面的肚皮
    c.ell((0, -.070, .725), (.186, .166, .146), bone='head', k=.035, name='head')
    c.ell((0, -.135, .612), (.208, .160, .104), bone='head', k=.035, name='jaw')
    face_ids = [c.prim_id('head'), c.prim_id('jaw')]
    torso = [c.prim_id('torso'), c.prim_id('chest')]
    back = torso + [c.prim_id('hump')]

    def stripes(ctx, col):
        x, y, z = ctx.pos.T
        ok = np.isin(ctx.prim, back)
        for z0, front in ((.330, 1), (.440, 1), (.565, 0)):                 # 后背三道横纹，下面两道绕到腰前面、在肚皮边上收尖
            f = smoothstep(.02, -.20, y)
            d = np.abs(z - z0 - .26 * np.abs(x) * (1 - f) - .055 * f) - .021 * (1 - .45 * f)
            t = (aa_mask(d, .004) * (smoothstep(-.205, -.19, y) if front else smoothstep(.02, .08, y)) * ok)[:, None]
            col = col * (1 - t) + rgb(STRIPE) * t
        # 额头一个深色的钩（照原画的 V 形）
        a = np.abs(x)
        up = np.clip((z - .775) / .070, 0, 1)
        t = (aa_mask(np.abs(a - .046 * up) - .012 - .008 * up, .003) * (z > .768) * (z < .858) * (y < -.05) * np.isin(ctx.prim, face_ids))[:, None]
        return col * (1 - t) + rgb(STRIPE) * t

    skin = Skin(BRICK,
                gradient(BRICK_HI, lo=.74, hi=.95, prim=face_ids),
                stripes,
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.02, prim=face_ids),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(BELLY, sym=True), depth=.02, prim=torso),
                patch(SHADE, shape='front', c=(0, 0, 0), depth=.02, prim=face_ids,                    # 下巴底下的影子
                      poly=smooth_poly([(0, .505), (.10, .512), (.172, .545, 1), (.10, .552), (0, .548)], sym=True)),
                patch(SHADE, shape='front', c=(0, 0, 0), depth=.02, prim=torso,                       # 下巴落在胸口的影子
                      poly=smooth_poly([(0, .458), (.10, .462), (.195, .482, 1), (.17, .56), (0, .56)], sym=True)),
                patch(SHADE, shape='front', c=(0, 0, 0), depth=.02, prim=torso,                       # 肚皮底下的影子
                      poly=smooth_poly([(0, .186), (.11, .200), (.170, .268, 1), (.10, .234), (0, .226)], sym=True)),
                strokes(LINE, [[(0, -.3, .408), (.060, -.28, .404), (.120, -.25, .388), (.165, -.22, .396), (.205, -.17, .424)]],
                        w=.0062, depth=.25, prim=torso))
    body = m.add(c.build('body', skin, tris=2060, face=False))

    # 粗眉骨：贴着额头弯过去，压住眼睛上沿，外头挑起来
    block(m, 'brow.L', [boulder((.084, -.186, .797), (.064, .034, .031), 3, 10, (0, -22, 33), box=2.6)], PLATE, TONE, 'head', both=True)
    # 石冠：正中最高，两边各一根往外张，后面跟一根
    block(m, 'crest', [horn((0, -.070, .842), (0, .02, 1), .185, (.074, .082), 5, bury=.036),
                       horn((.094, -.066, .820), (.50, -.05, 1), .135, (.056, .064), 6, bury=.036),
                       horn((-.094, -.066, .820), (-.50, -.05, 1), .135, (.056, .064), 7, bury=.036),
                       horn((0, .030, .824), (0, .42, 1), .125, (.062, .062), 8, bury=.036)], PLATE, TONE, 'head')

    # 肩膀：一块大圆石
    block(m, 'shoulder.L', [boulder((.296, -.022, .572), (.124, .140, .118), 11, 14, (0, 24, 0))], PLATE, TONE, 'arm.L', both=True)
    m.add(limb(body, [(.230, 0, .555), (.306, -.012, .460), (.352, -.034, .400)], r=[.066, .080, .080], bone='arm.L',
               skin=Skin(BRICK_LO), tris=80), both=True)
    # 前臂：一大块石筒，两道深纹；下面方方的大拳头，四根短粗指头扣着
    for side, b, n in ((1, 'arm.L', 'fore.L'), (-1, 'arm.R', 'fore.R')):
        def band(ctx, col):
            x, y, z = ctx.pos.T
            for z0, w in ((.352, .019), (.408, .014)):
                t = aa_mask(np.abs(z + .25 * y - z0) - w, .003)[:, None]
                col = col * (1 - t) + rgb(STRIPE) * t
            return col
        P = boulder((.396, -.044, .365), (.120, .122, .138), 21, 15, (0, -12, 0), box=2.5)
        P[:, 0] *= side
        m.add(hard_part(n, [P], Skin(BRICK, facet_tone(hi=BRICK_HI, lo=BRICK_LO, up=.40, down=-.08, amt=(.6, .8), soft=.04), band), bone=b, sharp=30))
    fing = [boulder((x, y, z), (.032, .044, .050), 23 + i, 9, (0, 0, r), box=3.2) for i, (x, y, z, r) in
            enumerate([(.362, -.146, .176, -6), (.418, -.156, .166, 0), (.472, -.138, .176, 10)])]
    thumb = boulder((.330, -.120, .240), (.040, .056, .044), 27, 9, (0, 30, 0), box=2.8)
    block(m, 'fist.L', [boulder((.418, -.072, .214), (.110, .108, .094), 22, 13, (0, -8, 6), box=2.8), thumb] + fing, BRICK, TONE, 'arm.L', both=True)
    seam_part(m, 'gap.L', fing + [thumb], LINE, 'arm.L', both=True, d=(0, -1, -.2), grow=.007, rear=True)

    # 腿：粗大腿、护膝、方靴子，三个圆脚趾
    knee = boulder((.152, -.086, .176), (.056, .046, .050), 31, 9, box=2.8)
    toes = [boulder((.104 + .056 * i, -.128 - .008 * (i == 1), .036), (.031, .050, .038), 33 + i, 10, box=2.4, floor=0.) for i in range(3)]
    m.add(limb(body, [(.122, .005, .275), (.140, -.005, .180), (.152, -.018, .120)], r=[.088, .090, .080], bone='leg.L',
               skin=Skin(BRICK), tris=90, until=.6), both=True)
    block(m, 'leg.L', [knee, boulder((.158, -.022, .078), (.100, .102, .086), 32, 13, box=3.2, floor=0.)] + toes, BRICK, TONE, 'leg.L', both=True)
    seam_part(m, 'seam.L', [knee], LINE, 'leg.L', both=True, rear=True)

    # 背上的大石刺：中间一列、两边各一列，从肩膀往下一根比一根小
    def on(d, dirn, h, r, seed):
        p, n = on_drum(HC, HR, d, sink=.012)
        return horn(p, np.asarray(n) * .4 + unit(np.asarray(dirn, float)) * .6, h, (r, r * .92), seed)
    block(m, 'spine', [on((0, .88, .66), (0, .55, 1), .190, .084, 45), on((0, 1, .02), (0, .75, 1), .175, .080, 46),
                       horn((0, .190, .400), (0, .9, .8), .135, (.066, .062), 47)], PLATE, TONE, 'body')
    block(m, 'back.L', [on((.74, .50, .80), (.66, .26, 1), .235, .090, 40), on((.94, .70, .10), (1.15, .42, .95), .245, .088, 41),
                        horn((.146, .150, .395), (.55, .9, .75), .130, (.060, .056), 42)], PLATE, TONE, 'body', both=True)

    face(m, body, style='bead', at=(0, -.25, .738), size=(.064, .086), gap=.084, iris='#4a1f16', pupil='#24100c', rim=INK,
         mouth=None, cheek=None, skin_col=BRICK)
    top = [(-.158, .034), (-.120, .012), (-.06, .000), (0, -.003), (.06, .000), (.120, .012), (.158, .034)]
    low = [(.120, -.026), (.06, -.044), (0, -.048), (-.06, -.044), (-.120, -.026)]
    m.add(face_draw(body, (0, -.35, .640), [
        ('line', [(-.036, .054), (-.024, .040)], .0092, INK, .2), ('line', [(.036, .054), (.024, .040)], .0092, INK, .2),
        ('fill', dense_poly(top + low, .008), '#fffdf6'),
        ('line', [(-.100, -.010), (0, -.024), (.100, -.010)], .0030, '#c2ac9a', .3),
        ('line', top, .0098, INK, .2), ('line', [top[0]] + low[::-1] + [top[-1]], .0084, INK, .1)], name='mouth'))
    nod(m, .5)
    return tex_dense(m, {'fore*': .8, 'arm*': .7, 'leg*': .7})
