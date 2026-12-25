# 砖墙怪：六角甲背驼着一排大背石，厚下巴往前兜着两颗牙，石头手脚一节一节
from mons._mon63c import *

RUST = dict(mid='#ad593d', hi='#c06a49', lo='#8c4631', shine='#dc8b66', edge=.42, crack='#5a281c', crack_a=.85)
MARK, BAND, TOOTH = '#735650', '#6f4b43', '#dac4ac'
SK, SR = V3(0, -.182, .756), V3(.203, .180, .164)                     # 上半张脸
LIP = lambda x: lip_z(x, .606, .092, .205, 2.3)


def skull_tone(s, P, col):
    x, y, z = P.T; ax = np.abs(x); q = (P - SK) / SR
    n = unit(q / SR); back = n * V3(1, 1, 1); back[:, 1] = -np.abs(back[:, 1])
    t = mix(rgb(RUST['mid'])[None], RUST['hi'], smoothstep(.80, .86, back @ SUN)[:, None])
    t = mix(t, RUST['lo'], smoothstep(.02, -.05, back @ SUN + .10)[:, None])
    # 太阳穴、后脑几道石头折线
    for l in ([(-.235, .800), (-.165, .835), (-.075, .905)], [(-.165, .835), (-.120, .760)]):
        t = mix(t, RUST['crack'], (line(dseg(y, z, l), .0030, .0014) * (ax > .10))[:, None])
    # 脸：眉毛往下、耳朵往前是浅色，边是利的
    top = .772 - .020 * np.exp(-(ax / .055) ** 2) - .30 * np.maximum(ax - .150, 0)
    m1 = rmin(top - z, -.200 - y + .25 * np.maximum(.70 - z, 0), .034)
    t = mix(t, CREAM, smoothstep(-.0016, .0016, m1)[:, None])
    t = brow_line(t, x, np.where(y < -.2, z, 9.), (.058, .768), (.152, .796), .0086)
    # 额头一道方角的 U
    s_ = np.arctan2((z - SK[2]) / SR[2], -(y - SK[1]) / SR[1]) * .172
    d = dseg(ax, s_, [(0, .098), (.052, .098), (.086, .160), (.086, .400)])
    return mix(t, MARK, smoothstep(.0145, .0118, d)[:, None])


def belly_tone(s, P, col):
    x, y, z = P.T
    t = flatc(RUST['mid'], len(P)); t = mix(t, RUST['lo'], smoothstep(.30, .22, z + .12 * np.maximum(y, 0))[:, None])
    g = ((np.abs(x) / .206) ** 2.4 + (np.abs(z - .315) / .200) ** 2.4) ** (1 / 2.4) + 9 * (y > .02)
    c = mix(rgb(CREAM)[None], CSHADE, smoothstep(.006, -.006, z - .205 - .55 * x * x)[:, None])
    t = mix(t, INK, smoothstep(1.046, 1.026, g)[:, None])
    return mix(t, c, smoothstep(1.006, .986, g)[:, None])


def bib_tone(s, P, col):
    x, y, z = P.T
    t = flatc(CREAM, len(P))
    return mix(t, CSHADE, smoothstep(.004, -.004, z - .408 - .030 * np.cos(x * 24) * np.exp(-(x / .16) ** 4))[:, None])


def band(P, c):
    x, y, z = P.T
    d = np.abs(z - .372 + .22 * (y - .02) + .55 * (x - .414) ** 2 - .10 * (x - .414)) - .026
    return mix(c, BAND, smoothstep(.0014, -.0014, d)[:, None])


def build():
    m = Mon('brickwall', gait='stomp', heaviness=1.56, energy=.84, habit='look', attack_style='swipe', arms_wide=True, tail_wag=.78)
    m.bone('body', None, (0, .025, .198), (0, -.026, .556))
    m.bone('head', 'body', (0, -.075, .60), (0, -.17, .86))
    m.bone('arm.L', 'body', (.286, .030, .604), (.418, -.010, .180), both=True)
    m.bone('leg.L', None, (.190, 0, .232), (.214, -.020, 0), both=True)
    m.bone('tail1', 'body', (0, .163, .284), (.110, .420, .195))
    m.bone('tail2', 'tail1', (.110, .420, .195), (.308, .597, .374))
    S = lambda at, size, rot=(0, 0, 0), seed=1, pal=RUST, **k: Stone(at, size, rot, seed, pal=pal, **k)
    # 身子：甲背 + 肚子 + 胸前一条
    shell = Shell((0, .056, .541), (.284, .270, .370), RUST, [(0, 0, (74, 40, 8, -26, -58)), (.62, 0, (58, 24, -9, -42)), (1.25, 0, (42, 4, -30))])
    belly = Smooth((0, -.045, .375), (.262, .212, .245), p=2.3, paint=belly_tone)
    bib = Smooth((0, -.156, .452), (.232, .108, .080), p=2.5, paint=bib_tone)
    hips = Smooth((0, .010, .260), (.215, .180, .120), p=2.4, paint=belly_tone)
    for s in (shell, belly, hips):
        s.seam = .05                                                       # 甲背和肚子是一整块皮，中间不画石缝
    body = group(m, 'body', [shell, belly, bib, hips], (), 'body', 836, (), INK, [], voxel=.0100, dense=1.12, seam_w=.0062)
    # 背石：第一块在后脑勺上跟头走，后面四块顺着脊背
    sp = [((.0, .082, .886), (0, .06, 1), .146, .146, .140), ((0, .246, .774), (0, .70, 1), .196, .156, .178),
          ((0, .308, .618), (0, 1, .46), .180, .166, .158), ((0, .320, .460), (0, 1, .04), .138, .140, .118)]
    spikes = [Spike(a, u, H, L, W, seed=11 + i) for i, (a, u, H, L, W) in enumerate(sp)]
    group(m, 'spines', spikes, (), 'body', 200, (), INK, voxel=.0085)
    # 脑袋：上半张脸、下巴、后腮一块石头、两颗牙
    skull = Smooth(SK, SR, p=2.55, paint=skull_tone)
    jaw = Lip((0, -.232, .590), (.228, .172, .116), LIP, p=2.6)
    teeth = Smooth((0, -.292, .606), (.094, .052, .030), p=2.6, paint=lambda s, P, c: flatc(TOOTH, len(P)))
    ear = S((.200, -.088, .672), (.040, .058, .070), (4, 0, 8), 31, rnd=.016, cracks=0)
    white = lambda s, P, c: mix(flatc('#fffaf0', len(P)), '#d9cdb8', smoothstep(.004, -.004, P[:, 2] - .652 + .5 * (np.abs(P[:, 0]) - .108))[:, None])
    fang = [Smooth((sg * .114, -.352, .630), (.0225, .021, .036), (0, sg * 6, 0), p=2., paint=white) for sg in (1, -1)]
    h = group(m, 'head', [skull, jaw, teeth, ear, ear.mirror(41)], (), 'head', 1010, (), INK, [dark((0, -.165, .585), (.180, .150, .075), '#34120f')], voxel=.0080, dense=1.55, seam_w=.0066)
    group(m, 'fangs', fang, (), 'head', 80, (), INK, voxel=.0055, dense=1.6)
    group(m, 'spineTop', [Spike((0, -.085, .905), (0, .02, 1), .092, .150, .104, seed=17)], (), 'head', 70, (), INK, voxel=.0085)
    face_eyes(m, h, skull, (0, -.36, .727), .107, (.050, .080))
    # 手：肩石、一小节上臂、桶一样的前臂、三根粗指头一个拇指
    arm = [S((.320, .032, .600), (.086, .106, .096), (0, 8, 0), 21, p=3.0, rnd=.026, cracks=1),
           S((.354, .024, .492), (.084, .094, .080), (0, 10, 0), 22, rnd=.020, cracks=0),
           Over(S((.414, .008, .354), (.112, .124, .148), (0, 4, 0), 23, p=3.3, rnd=.030, cracks=1, edges=6), band)]
    G = dict(pal=PEB, rnd=.016, cracks=0, p=2.8)
    arm += [S((.360, -.062, .192), (.036, .044, .052), (12, 0, 0), 24, **G), S((.426, -.076, .182), (.037, .045, .054), (12, 0, 0), 25, **G),
            S((.488, -.052, .202), (.034, .043, .050), (12, 0, 0), 26, **G), S((.324, -.090, .270), (.029, .036, .052), (6, 10, 0), 27, **G)]
    group(m, 'arm.L', arm, (), 'arm.L', 376, (), INK, both=True, voxel=.0085, dense=.98, seam_w=.0086)
    # 腿：大腿、方墩墩的小腿、膝石、一大块脚趾石
    leg = [S((.186, .005, .225), (.106, .114, .092), (0, 0, 0), 41, p=2.6, rnd=.030, cracks=0),
           S((.212, -.004, .078), (.108, .112, .080), (0, 0, 0), 42, p=3.4, rnd=.024, flat=True, cracks=1),
           S((.196, -.098, .138), (.054, .034, .044), (0, 0, 0), 43, rnd=.016, cracks=0),
           S((.208, -.100, .022), (.066, .054, .046), (0, 0, 0), 44, pal=PEB, p=2.1, rnd=.022, flat=True, cracks=0)]
    group(m, 'leg.L', leg, (), 'leg.L', 236, (), INK, both=True, voxel=.0085, dense=.92, seam_w=.0086)
    pts = [(0, .150, .270), (.046, .300, .196), (.120, .430, .186), (.244, .545, .254), (.312, .600, .378)]
    tail_limb(m, body, pts, [.135, .125, .102, .070, .016], RUST['mid'], RUST['lo'], CREAM, side=((0, -.1, -1), (.35, .8, -.5)), width=.95, tris=214)
    group(m, 'tailRocks', [Spike((.128, .420, .272), (-.1, -.10, 1), .056, .066, .050, seed=5, bury=.03), Spike((.226, .518, .316), (-.1, -.40, 1), .046, .054, .040, seed=6, bury=.03)],
          (), 'tail2', 60, (), INK, voxel=.0075)
    straight(m)
    return clip_tweak(m, footing(faint=.6, cast=.5, hit=.8, arms={'walk': .6, 'run': .5}, out={'walk': 8, 'run': 10}))
