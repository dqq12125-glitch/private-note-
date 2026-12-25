# 砖石巨人：头顶一圈厚石冠、上面再浮一顶小的；红甲背驼着大石头，石肩、石护臂，尾巴尖是一团石锤
from mons._mon63c import *

RED = dict(mid='#b04647', hi='#c45957', lo='#8a3638', shine='#dc7e78', edge=.42, crack='#4f191b', crack_a=.85)
IRON, IRON2, WHITE = '#59626a', '#484a50', '#fffaf0'
SK, SR = V3(0, -.188, .648), V3(.170, .154, .130)
LIP = lambda x: lip_z(x, .543, .086, .172, 2.4)
BROW = lambda ax: .650 - .010 * smoothstep(.020, .046, ax) + .46 * np.clip(ax - .050, 0, .096)      # 红眉毛的下沿：中间压低，往外挑


def skull_tone(s, P, col):
    x, y, z = P.T; ax = np.abs(x); n = unit((P - SK) / SR ** 2); n = n * V3(1, 1, 1); n[:, 1] = -np.abs(n[:, 1])
    t = mix(rgb(RED['mid'])[None], RED['hi'], smoothstep(.72, .78, n @ SUN)[:, None])
    t = mix(t, RED['lo'], smoothstep(.02, -.05, n @ SUN + .10)[:, None])
    m1 = rmin(BROW(ax) - z, -.165 - y, .030)
    t = mix(t, CREAM, smoothstep(-.0016, .0016, m1)[:, None])
    d = np.abs(z - BROW(ax)) - .0060 * smoothstep(.036, .050, ax) * smoothstep(.142, .128, ax) + 9 * (y > -.12) + .02 * ((ax < .034) | (ax > .144))
    t = mix(t, INK, smoothstep(.0012, -.0012, d)[:, None])
    return mix(t, '#5b443c', smoothstep(.735, .739, z)[:, None])                                 # 冠子里头


def teeth_tone(s, P, c):
    x, y, z = P.T
    t = mix(flatc(WHITE, len(P)), '#d9cdb8', smoothstep(.004, -.004, z - LIP(x) - .008)[:, None])
    for k in (-.060, .012, .076):
        t = mix(t, '#8d6d60', (line(np.abs(x - k), .0018, .0014) * .9)[:, None])
    return t


def belly_tone(s, P, col):
    x, y, z = P.T
    t = flatc(RED['mid'], len(P)); t = mix(t, RED['lo'], smoothstep(.28, .20, z + .12 * np.maximum(y, 0))[:, None])
    g = ((np.abs(x) / .172) ** 2.4 + (np.abs(z - .305) / .172) ** 2.4) ** (1 / 2.4) + 9 * (y > .02)
    c = mix(rgb(CREAM)[None], CSHADE, smoothstep(.006, -.006, z - .205 - .75 * x * x)[:, None])
    t = mix(t, INK, smoothstep(1.052, 1.028, g)[:, None])
    return mix(t, c, smoothstep(1.006, .984, g)[:, None])


def pec_tone(s, P, col):
    x, y, z = P.T
    return mix(flatc(CREAM, len(P)), CSHADE, smoothstep(.004, -.004, z - .372 - .9 * (np.abs(x) - .106) ** 2 * 3.)[:, None])


def band(c0, x0=.369):
    def f(P, c):
        x, y, z = P.T
        d = np.abs(z - .312 + .24 * (y - .02) + .60 * (x - x0) ** 2 - .12 * (x - x0)) - .024
        return mix(c, c0, smoothstep(.0014, -.0014, d)[:, None])
    return f


def build():
    m = Mon('brickgiant', gait='stomp', heaviness=1.75, energy=.92, attack_style='swipe', arms_wide=True, habit='look', tail_wag=.69)
    m.bone('body', None, (0, .012, .200), (0, -.040, .500))
    m.bone('head', 'body', (0, -.075, .510), (0, -.165, .756))
    m.bone('arm.L', 'body', (.264, .030, .535), (.368, -.005, .160), both=True)
    m.bone('leg.L', None, (.168, 0, .215), (.190, -.020, 0), both=True)
    m.bone('tail1', 'body', (0, .150, .268), (.140, .365, .128))
    m.bone('tail2', 'tail1', (.140, .365, .128), (.360, .496, .294))
    S = lambda at, size, rot=(0, 0, 0), seed=1, pal=RED, **k: Stone(at, size, rot, seed, pal=pal, **k)
    shell = Shell((0, .046, .476), (.268, .244, .322), RED, [(0, 0, (74, 40, 8, -26, -58)), (.62, 0, (58, 24, -9, -42)), (1.25, 0, (42, 4, -30))], y0=-.045, groove=.009, seed=5)
    belly = Smooth((0, -.038, .345), (.228, .184, .206), p=2.3, paint=belly_tone)
    hips = Smooth((0, .010, .235), (.192, .162, .102), p=2.4, paint=belly_tone)
    pecs = [Smooth((sg * .098, -.124, .436), (.112, .096, .074), (0, sg * 14, sg * 8), p=3.2, paint=pec_tone) for sg in (1, -1)]
    for s in (shell, belly, hips):
        s.seam = .05
    sp = [((0, .046, .776), (0, .06, 1), .166, .146, .158), ((0, .202, .690), (0, .78, 1), .236, .164, .196),
          ((0, .268, .558), (0, 1, .55), .212, .180, .176), ((0, .274, .420), (0, 1, .16), .150, .142, .122)]
    spikes = [Spike(a, u, H, L, W, seed=21 + i) for i, (a, u, H, L, W) in enumerate(sp)]
    body = group(m, 'body', [shell, belly, hips] + pecs + spikes, (), 'body', 840, (), INK, [], voxel=.0095, dense=1.12, seam_w=.0058)
    # 脑袋
    skull = Smooth(SK, SR, p=2.4, paint=skull_tone)
    jaw = Jaw((0, -.224, .528), (.200, .156, .098), LIP, p=2.6)
    teeth = Smooth((0, -.262, .556), (.118, .068, .032), p=3.0, paint=teeth_tone)
    ear = S((.176, -.094, .598), (.036, .050, .062), (4, 0, 6), 31, GREY, rnd=.014, cracks=0)
    h = group(m, 'head', [skull, jaw, teeth, ear, ear.mirror(41)], (), 'head', 730, (), INK, [dark((0, -.165, .530), (.156, .130, .062), '#34120f')], voxel=.0072, dense=1.6, seam_w=.0060)
    face_eyes(m, h, skull, (0, -.33, .628), .088, (.070, .062), dot=(-.10, .10, .19, .24), glow=('#6d3a2c', .55), fill=(.84, .90), cut=.40, slope=.42)
    group(m, 'crown', [Ring((0, -.190, .716), (.150, .142), .146, .025, n=7, flare=.15, band=.42, top=.13, seed=4, tilt=-3)], (), 'head', 336, (), INK, voxel=.0070, dense=1.15)
    p = group(m, 'smallCrown', [Ring((0, -.236, .902), (.060, .056), .098, .0112, n=6, flare=.22, band=.42, top=.06, seed=7, cracks=False)], (), 'head', 140, (), INK, voxel=.0042, dense=1.2)
    p.loose = True
    # 手：石肩、一小节上臂、前臂外侧一片石护臂、三根指头一个拇指
    G = dict(pal=PEB, rnd=.014, cracks=0, p=2.8)
    arm = [S((.292, .030, .534), (.090, .104, .094), (0, 12, 0), 21, GREY, p=4.2, rnd=.016, cracks=0),
           S((.316, .026, .426), (.077, .088, .074), (0, 8, 0), 22, rnd=.020, cracks=0),
           Over(S((.360, .010, .302), (.098, .116, .136), (0, 4, 0), 23, p=3.3, rnd=.028, cracks=0, edges=6), band(IRON, .363)),
           Over(S((.426, .016, .334), (.054, .112, .104), (0, 6, 0), 24, GREY, p=3.0, rnd=.020, cracks=0), band(IRON2, .363)),
           S((.314, -.058, .160), (.032, .042, .048), (12, 0, 0), 25, **G), S((.374, -.070, .152), (.033, .043, .050), (12, 0, 0), 26, **G),
           S((.430, -.048, .170), (.031, .041, .046), (12, 0, 0), 27, **G), S((.282, -.086, .236), (.027, .034, .047), (6, 10, 0), 28, **G)]
    group(m, 'arm.L', arm, (), 'arm.L', 326, (), INK, both=True, voxel=.0080, dense=1.0, seam_w=.0066)
    # 腿：大腿、小腿、膝石、三个脚趾
    leg = [S((.172, .004, .202), (.098, .106, .084), (0, 0, 0), 41, p=2.6, rnd=.028, cracks=0),
           S((.188, .000, .070), (.098, .100, .072), (0, 0, 0), 42, p=3.4, rnd=.022, flat=True, cracks=0),
           S((.182, -.096, .134), (.046, .030, .040), (0, 0, 0), 43, GREY, rnd=.014, cracks=0)]
    leg += [S((.188 + k * .064, -.106 + .020 * abs(k), .028), (.033, .044, .034), (0, 0, k * 12), 45 + k, PEB, rnd=.014, flat=True, cracks=0) for k in (-1, 0, 1)]
    group(m, 'leg.L', leg, (), 'leg.L', 210, (), INK, both=True, voxel=.0080, dense=.95, seam_w=.0066)
    pts = [(0, .140, .262), (.045, .255, .186), (.140, .365, .130), (.252, .448, .156), (.330, .486, .232), (.360, .496, .298)]
    tail_limb(m, body, pts, [.116, .102, .080, .060, .047, .040], RED['mid'], RED['lo'], CREAM, side=((0, -.1, -1), (.35, .5, -.8)), width=.95, tris=162, lines=(.30, .46, .62, .78, .92))
    mallet = [S((.378, .502, .358), (.082, .078, .084), (6, 10, 0), 51, GREY, p=2.9, rnd=.022, cracks=0), S((.318, .508, .396), (.040, .040, .042), (0, -14, 0), 52, GREY, rnd=.016, cracks=0),
              S((.450, .488, .336), (.042, .040, .034), (0, 16, 0), 53, GREY, rnd=.016, cracks=0)]
    group(m, 'mallet', mallet, (), 'tail2', 100, (), INK, voxel=.0080)
    straight(m)
    return clip_tweak(m, footing(faint=.6, cast=.5, hit=.8, arms={'walk': .6, 'run': .5}, out={'walk': 8, 'run': 10}))
