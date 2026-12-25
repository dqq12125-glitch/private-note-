# 城堡领主：城墙兽长成的石头大汉——头戴一顶宽齿铁王冠，脖子上系灰围巾，胸口褐色石甲，前臂外侧一片灰铁护臂、下面一只灰铁大拳头，
# 肩后一排灰铁尖刺，尾巴翘到身后一侧、尾尖是一颗石拳锤
from kit import *
from mons._ride43 import tidy
from mons._mon47 import (BRICK, BRICK_HI, BRICK_LO, STRIPE, CREAM, SHADE, INK, block, boulder, horn, nod, on_drum, seam_part)

ROCK, PLATE = '#9a523a', '#8f4a34'
TONE = dict(hi='#b96e4c', lo='#643025', up=.40, down=-.08, amt=(.8, .8))
LINE = '#4b261e'
IRON, IRON_HI, IRON_LO, SCARF = '#8996a0', '#b4c0c9', '#5a656f', '#7f8c96'
ITONE = dict(hi=IRON_HI, lo=IRON_LO, up=.46, down=-.04, amt=(.85, .85))
MASK = [(0, .555), (.09, .560), (.150, .588), (.166, .642), (.160, .705), (.142, .752), (.085, .772), (.030, .752), (0, .745)]
BELLY = [(0, .262), (.085, .268), (.112, .300), (.128, .350), (.136, .400), (.13, .440), (0, .440)]
TAIL = [(0, .150, .300), (-.190, .300, .300), (-.425, .310, .430), (-.565, .245, .650)]
HC, HR = (0, .100, .555), (.240, .160, .165)             # 驼着的后背（和城墙兽一样）


def crown(m):
    """铁王冠：一圈厚箍，往外张一点，上面五个宽齿（正中最高），齿顶是平的"""
    cx, cy, r0, r1 = 0., -.066, .145, .180
    z0, z1 = .824, .912
    H = .47                                               # 一个齿根占多宽（弧度）；箍也按这个分节，齿面和箍面接得上
    mid = [2 * math.pi * i / 5 - math.pi / 2 for i in range(5)]
    ang = [t + e for t in mid for e in (-H, H)]
    ang.append(ang[0] + 2 * math.pi)
    at = lambda r, t, z: (cx + r * math.cos(t), cy + r * math.sin(t) * .94, z)
    sol = [np.array([at(r, t, z) for t in (a, b) for r, z in ((r0, z0), (r1, z1), (r0 - .03, z0), (r1 - .03, z1))]) for a, b in zip(ang[:-1], ang[1:])]
    for i, t in enumerate(mid):
        h = .112 if i == 0 else .092
        k = r1 * (.985 + .5 * h)
        sol.append(np.array([at(r, t + dt, z1) for dt in (-H, H) for r in (r1, r1 - .03)]
                            + [at(r, t + dt, z1 + h) for dt in (-.17, .17) for r in (k, k - .028)]))
    p = flat_part('crown', sol, IRON, hi=IRON_HI, lo=IRON_LO, up=ITONE['up'], down=ITONE['down'], amt=ITONE['amt'], bone='head')[0]
    # 一节一节之间贴着的面、齿底下的面都看不见，去掉
    V, F = p.v, np.asarray(p.f, int)
    th = np.arctan2((V[:, 1] - cy) / .94, V[:, 0] - cx)
    D = np.abs((th[:, None] - np.array(ang[:-1])[None, :] + math.pi) % (2 * math.pi) - math.pi) < 1e-4
    band = V[F][:, :, 2].max(1) < z1 + 1e-6
    same = D[F].all(1).any(1) & band
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    base = (np.abs(V[F][:, :, 2] - z1).max(1) < 1e-6) & (n[:, 2] < 0)
    keep = F[~(same | base)]
    use = np.unique(keep)
    remap = np.full(len(V), -1)
    remap[use] = np.arange(len(use))
    p.v, p.f, p.uv, p.img_uv = V[use], remap[keep].tolist(), p.uv[use], np.asarray(p.img_uv)[use]
    m.add(p)


def tail_aside(cw):
    """举双手的时候尾巴往后让开，石拳锤不撞到右手的护臂"""
    if cw.name not in ('cast', 'happy'):
        return
    for f in range(1, cw.span + 2):
        u = (f - 1) / cw.span
        w = float(smoothstep(0., .28, u) * (1 - smoothstep(.72, 1., u)))
        if w > 0:
            add_turn(cw, 'tail1', f, (0, 0, 1), -AWAY * w)


AWAY = 32


def build():
    m = Mon('castlelord', gait='stomp', heaviness=1.6, energy=.86, plant=True, attack_style='swipe', punch=True,
            arms_wide=True, tail_wag=.45)
    nod(m, .5)
    clip_tweak(m, tail_aside)
    clip_tweak(m, lambda cw: tidy(cw, tol=(.009, .017, .014)))                     # 关键帧时间合着用，发布以后小一截
    m.bone('body', None, (0, .01, .22), (0, 0, .52))
    m.bone('head', 'body', (0, -.03, .55), (0, -.07, .83))
    m.bone('arm.L', 'body', (.245, 0, .550), (.400, -.090, .190), both=True)
    m.bone('leg.L', None, (.135, .0, .245), (.165, -.040, 0), both=True)
    m.bone('tail1', 'body', TAIL[0], TAIL[1])
    m.bone('tail2', 'tail1', TAIL[1], TAIL[3])

    c = Clay(k=.042)
    c.bean([(.155, 0, 0, .01), (.205, .190, .160, .005), (.32, .236, .194, .0), (.45, .240, .196, .012), (.57, .212, .172, .030), (.65, 0, 0, .03)],
           bones=['body', 'body'], name='torso', w_blur=.012)
    c.ell(HC, HR, bone='body', k=.05, name='hump')
    c.ell((0, -.080, .480), (.212, .146, .080), bone='body', k=.020, crease=.4, name='chest')        # 胸甲压着肚皮
    c.ell((0, -.065, .735), (.168, .154, .138), bone='head', k=.035, name='head')
    c.ell((0, -.128, .645), (.182, .142, .096), bone='head', k=.045, name='jaw')
    face_ids = [c.prim_id('head'), c.prim_id('jaw')]
    torso, chest = c.prim_id('torso'), c.prim_id('chest')
    back = [torso, chest, c.prim_id('hump')]

    def stripes(ctx, col):                                # 灰横纹：背上三道，下面两道绕到腰前面
        x, y, z = ctx.pos.T
        ok = np.isin(ctx.prim, back)
        for z0, front in ((.300, 1), (.385, 1), (.560, 0)):
            f = smoothstep(.04, -.18, y)
            d = np.abs(z - z0 - .24 * np.abs(x) * (1 - f) - .040 * f) - .019
            t = (aa_mask(d, .004) * (1. if front else smoothstep(.02, .08, y)) * ok)[:, None]
            col = col * (1 - t) + rgb(IRON) * t
        return col

    skin = Skin(ROCK,
                stripes,
                prim_color(chest, PLATE),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.02, prim=face_ids),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(BELLY, sym=True), depth=.02, prim=torso),
                patch(SHADE, shape='front', c=(0, 0, 0), depth=.02, prim=torso,
                      poly=smooth_poly([(0, .396), (.07, .392), (.14, .400), (.14, .46), (0, .46)], sym=True)),
                strokes(LINE, [[(0, -.3, .408), (.06, -.28, .400), (.13, -.25, .414), (.20, -.19, .452)],         # 胸甲下沿、中缝
                               [(0, -.3, .258), (.09, -.27, .262), (.16, -.22, .285), (.215, -.12, .315)]], w=.0058, depth=.25, prim=[torso, chest]),
                strokes(LINE, [[(0, -.3, .505), (0, -.29, .410)], [(0, -.3, .226), (0, -.29, .180)]], w=.0042, depth=.25, prim=[torso, chest]))
    body = m.add(c.build('body', skin, tris=880, face=False))

    crown(m)
    # 鬓角两块灰铁耳罩、压住眼睛的粗眉骨、大鼻梁
    block(m, 'ear.L', [disc_pts((.172, -.048, .715), (1, -.15, 0), .054, .040, sides=7)], IRON, ITONE, 'head', both=True)
    block(m, 'brow.L', [boulder((.075, -.178, .795), (.064, .034, .030), 3, 10, (0, -22, 32), box=2.6)], PLATE, TONE, 'head', both=True)
    block(m, 'nose', [np.array([(-.022, -.196, .790), (.022, -.196, .790), (-.036, -.215, .706), (.036, -.215, .706),
                                (-.016, -.244, .776), (.016, -.244, .776), (-.030, -.268, .716), (.030, -.268, .716), (0, -.258, .698)])],
          ROCK, TONE, 'head')

    # 围巾：脖子上一圈厚的（画两道褶），胸前垂下一条，越往下越宽、下摆豁开
    def folds(ctx, col):
        x, y, z = ctx.pos.T
        a = np.arctan2(x, -(y + .05))
        for z0, k in ((.543, .022), (.580, -.026)):
            t = (aa_mask(np.abs(z - z0 - k * np.sin(a * 1.5 + .6)) - .0045, .002))[:, None]
            col = col * (1 - t) + rgb(IRON_LO) * t
        return col
    band = lathe_part('scarf', Skin(SCARF, folds, root(IRON_LO, end=.20, soft=.08), tip('#a4b0b9', start=.74, soft=.10)),
                      [(.500, 0), (.516, .196), (.552, .236), (.592, .222), (.614, .166), (.622, 0)],
                      segs=12, c=(0, -.050), sy=.93, bone='body')
    band.v[:, 2] += .20 * (band.v[:, 1] + .05)
    m.add(band)
    # 搭过来的一股从左肩斜着压到右前方，再从底下垂出一条，越往下越宽（和那一圈一样是软布，不是硬块）
    sc = Clay(k=.018)
    sc.tube([(.196, -.150, .588), (.120, -.240, .568), (.020, -.284, .538), (-.062, -.276, .508)], r=[.014, .021, .023, .014],
            ry=[.020, .034, .038, .024], up=(0, -1, .3), bone='body', name='wrap')
    sc.tube([(-.030, -.262, .530), (-.030, -.262, .478), (-.018, -.236, .420), (-.004, -.214, .345)], r=[.018, .019, .015, .013],
            ry=[.034, .043, .048, .060], up=(0, -1, 0), bone='body', k=.012, crease=.3, name='end')

    def cloth(ctx, col):                                  # 布上的褶：垂下来那条两道竖的，斜的那股一道顺着走的
        x, y, z = ctx.pos.T
        end = ctx.prim == sc.prim_id('end')
        u = np.clip((.500 - z) / .16, 0, 1)
        t = np.zeros(len(x))
        for x0, k in ((-.044, .012), (-.018, .040)):
            t = np.maximum(t, aa_mask(np.abs(x - x0 - k * u) - .0042, .002) * end * smoothstep(.500, .480, z))
        t = np.maximum(t, aa_mask(np.abs(z - .543 - .26 * x) - .0040, .002) * ~end * smoothstep(-.05, -.02, x) * smoothstep(.17, .13, x))
        return col * (1 - t[:, None]) + rgb('#56616b') * t[:, None]
    m.add(sc.build('tie', Skin(SCARF, gradient('#98a5af', lo=.50, hi=.60), cloth), tris=280, voxel=.008, face=False, sym=False))

    # 肩甲：一大块褐石；上臂；前臂褐石带两道灰纹，外侧扣一片灰铁护臂，手腕一道箍，灰铁大拳头
    block(m, 'shoulder.L', [boulder((.300, -.014, .580), (.124, .138, .116), 11, 14, (0, 24, 0))], PLATE, TONE, 'arm.L', both=True)
    m.add(limb(body, [(.225, 0, .545), (.305, -.012, .455), (.350, -.034, .400)], r=[.066, .078, .080], bone='arm.L',
               skin=Skin(ROCK), tris=70), both=True)
    for side, b, n in ((1, 'arm.L', 'fore.L'), (-1, 'arm.R', 'fore.R')):
        def band2(ctx, col):
            x, y, z = ctx.pos.T
            for z0 in (.338, .392):
                t = aa_mask(np.abs(z + .25 * y - z0) - .015, .003)[:, None]
                col = col * (1 - t) + rgb(IRON) * t
            return col
        P = boulder((.374, -.050, .375), (.104, .112, .118), 21, 13, (0, -14, 0), box=2.5)
        P[:, 0] *= side
        m.add(hard_part(n, [P], Skin(ROCK, facet_tone(hi=TONE['hi'], lo=TONE['lo'], up=.40, down=-.08, amt=(.6, .8), soft=.04), band2), bone=b, sharp=30))
    a0 = np.array((.396, -.070, .285))
    d = unit(np.array((.13, -.10, -.36)))
    block(m, 'guard.L', [boulder((.420, -.030, .385), (.082, .112, .138), 24, 13, (0, -16, 0), box=3.0,
                                 limits=[((-1, -.35, 0), (.392, -.05, .385))]),
                         disc_pts(a0, d, .110, .036, sides=8)], IRON, ITONE, 'arm.L', both=True)
    fing = [boulder((x, y, z), (.031, .044, .048), 23 + i, 8, (0, 0, r), box=3.2) for i, (x, y, z, r) in
            enumerate([(.366, -.176, .170, -6), (.420, -.186, .160, 0), (.472, -.168, .170, 10)])]
    thumb = boulder((.334, -.146, .228), (.038, .054, .042), 27, 8, (0, 30, 0), box=2.8)
    block(m, 'fist.L', [boulder((.420, -.102, .206), (.104, .104, .086), 22, 12, (0, -8, 6), box=2.8), thumb] + fing, IRON, ITONE, 'arm.L', both=True)
    seam_part(m, 'gap.L', fing + [thumb], '#333b43', 'arm.L', both=True, d=(0, -1, -.2), grow=.007, rear=True)

    # 腿：粗大腿、护膝、膝下一道灰箍、方靴子、三个灰铁脚趾
    knee = boulder((.154, -.090, .180), (.060, .046, .050), 31, 9, box=2.8)
    m.add(limb(body, [(.120, .005, .285), (.142, -.005, .185), (.155, -.018, .120)], r=[.092, .094, .084], bone='leg.L',
               skin=Skin(ROCK), tris=80, until=.6), both=True)
    block(m, 'leg.L', [knee, boulder((.160, -.020, .070), (.104, .104, .080), 32, 13, box=3.2, floor=0.)], ROCK, TONE, 'leg.L', both=True)
    block(m, 'toes.L', [boulder((.104 + .058 * i, -.128 - .008 * (i == 1), .036), (.032, .052, .038), 33 + i, 8, box=2.4, floor=0.) for i in range(3)]
          + [disc_pts((.154, -.018, .143), (0, 0, 1), .102, .022, sides=6)], IRON, ITONE, 'leg.L', both=True)
    seam_part(m, 'seam.L', [knee], LINE, 'leg.L', both=True, rear=True)

    # 肩后一排灰铁尖刺：中间一列、两边各一列，从肩膀往下一根比一根小
    def on(d, dirn, h, r, seed):
        p, n = on_drum(HC, HR, d, sink=.012)
        return horn(p, np.asarray(n) * .4 + unit(np.asarray(dirn, float)) * .6, h, (r, r * .92), seed, sides=5)
    block(m, 'spine', [on((0, .88, .66), (0, .55, 1), .185, .074, 45), on((0, 1, -.02), (0, .75, 1), .160, .068, 46)], IRON, ITONE, 'body')
    block(m, 'sp.L', [on((.70, .50, .80), (.50, .30, 1), .200, .074, 40), on((.84, .80, -.02), (.65, .65, 1), .165, .066, 41),
                      horn((.150, .148, .400), (.6, .9, .7), .125, (.052, .050), 42, sides=5)], IRON, ITONE, 'body', both=True)

    # 尾巴：从后腰翘到右后方，一路灰环，尾尖一颗石拳
    def tail_rings(ctx, col):
        u = ctx.uv[:, 0]
        for u0 in (.34, .58, .82):
            t = aa_mask(np.abs(u - u0) - .045, .004)[:, None]
            col = col * (1 - t) + rgb(IRON) * t
        return col
    m.add(limb(body, TAIL, r=[.082, .068, .058, .052], bones=['tail1', 'tail2'],
               skin=Skin(ROCK, tail_rings), tris=150, name='tail', until=.25))
    block(m, 'club', [boulder((-.592, .228, .748), (.114, .108, .118), 71, 14, (0, -20, 0)),
                      boulder((-.679, .193, .748), (.042, .044, .050), 72, 8), boulder((-.565, .136, .773), (.046, .042, .050), 73, 8)], PLATE, TONE, 'tail2')

    # 脸：眼白、凶眉、咧嘴露牙
    face(m, body, style='bead', at=(0, -.23, .748), size=(.068, .062), gap=.078, iris='#5a2a1c', pupil='#24100c', rim=INK,
         mouth=None, cheek=None, skin_col=CREAM)
    eyes_paint(m, iris='#5a2a1c', pupil='#24100c', rim=INK, iris_r=.78, look=(-.10, -.05), cut=.30, slope=.55)
    top = [(-.128, .030), (-.09, .012), (-.04, .002), (0, .000), (.05, .004), (.095, .018), (.130, .040)]
    low = [(.104, -.016), (.05, -.036), (0, -.040), (-.05, -.036), (-.102, -.018)]
    m.add(face_draw(body, (0, -.35, .640), [
        ('fill', dense_poly(top + low, .008), '#fffdf6'),
        ('line', [(-.080, -.006), (0, -.016), (.050, -.012), (.072, .002), (.088, -.012)], .0034, '#b39c8b', .2),
        ('line', top, .0092, INK, .2), ('line', [top[0]] + low[::-1] + [top[-1]], .0078, INK, .1),
        ('line', [(.124, .034), (.142, .054)], .0076, INK)], name='mouth'))
    return tex_dense(m, {'arm*': .5, 'leg*': .5, 'fore*': .65, 'tail': .65, 'scarf': .8, 'tie': .8, 'shoulder*': .6, 'fist*': .6, 'guard*': .5, 'crown': .6, 'club': .5,
                         'toes*': .5, 'spine': .6, 'sp.*': .6, 'ear*': .6, 'brow*': .7})
