# 第 70 批三只巨人的第三版（只有 rockgiant / icegiant / irongiant 用）：_mon70b_golem 别的批次也在借，不改它，要改的都写在这里。
# 照原画重新量的：脸（眼、眉、下巴）整体低一截，脑壳大一圈、几乎盖到下巴前沿；前臂短一点、位置低一点；
# 前臂和拳背的雪 / 苔藓只到一半，露出石头；背面和正面一样亮。下划线开头，all.js 不当怪兽。
from mons._mon70b_golem import *
from mons._mon70b_golem import Stone as _Stone

SEAM_BACK = .62                                                            # 背后的石缝画细一点：背面现在亮了，粗黑缝会糊成一片黑
DZ = -.024                                                                 # 脸往下挪多少


def on_skin(s, cracks, k=1.7):
    """裂纹的折线拉回石头面上（原来是一段平的，面一弯就埋进去、看不见了）；太细的压到 512 的贴图上也没了，加粗。
    位置也重挑：身子前半的石头开在看得见的前面，后半的开在背后"""
    out = []; rng = np.random.default_rng(int(abs(s.c[0]) * 7919 + s.c[2] * 6007 + (s.c[0] > 0) * 31) + 3); L = min(.050, s.r.max() * .5)
    for i, (q, w) in enumerate(cracks):
        sg = 1 if s.c[1] > .045 or i == 2 else -1
        if sg > 0 and i % 2 == (s.c[0] > 0):                              # 背后少画几道，左右错开：成对的黑道道远看像一张脸
            continue
        d = unit(V3((-.55, .60, .1)[i % 3] + rng.uniform(-.25, .25), sg, (.35, -.40, .1)[i % 3] + rng.uniform(-.2, .2)))
        a = rng.uniform(-.9, .9); u = V3(math.sin(a), 0, math.cos(a)); v = V3(math.cos(a), 0, -math.sin(a)); l = L * rng.uniform(.6, 1.05)
        p0 = s.surface(d); b = rng.choice((-1, 1)) * rng.uniform(.10, .20)
        q = np.array([p0 - u * l * .5, p0 + v * l * b, p0 + u * l * .22 - v * l * b * .4, p0 + u * l * .5 + v * l * b * .8]); t = np.linspace(0, len(q) - 1, 8)
        q = np.stack([np.interp(t, np.arange(len(q)), q[:, i]) for i in range(3)], 1)
        out.append((np.array([s.surface(p - s.c) for p in q]), w * k))
    return out


class Stone(_Stone):
    """背着光的后面也按正面那样分明暗（原来的太阳在前面，背后整片都是暗色）"""

    def __init__(self, at, size, rot=(0, 0, 0), seed=1, **k):
        super().__init__(at, size, rot, seed, **k)
        n = self.n * V3(1, 1, 1); n[:, 1] = -np.abs(n[:, 1]) * np.where(n[:, 1] > 0, .85, 1)
        self.lit = n @ SUN + np.random.default_rng(seed + 9).uniform(-.12, .12, len(n))
        self.cracks = on_skin(self, self.cracks)
        self.seam = SEAM_BACK if self.c[1] > .040 else 1.

    def mirror(self, seed=1):
        q = super().mirror(seed)
        q.cracks = on_skin(q, q.cracks)
        return q


class Fuse(Solid):
    """两块石头融成一块（中间不画石缝）：脑壳 + 两腮，下巴两边才有肉"""

    def __init__(self, a, b, k=.045):
        self.a, self.b, self.k, self.c = a, b, k, a.c
        self.bbox = (np.minimum(a.bbox[0], b.bbox[0]) - .01, np.maximum(a.bbox[1], b.bbox[1]) + .01)

    def sdf(self, P):
        return (-smax(-np.asarray(self.a.sdf(P), float), -np.asarray(self.b.sdf(P), float), self.k)).astype(F32)

    def paint(self, P, col):
        w = smoothstep(-.014, .014, np.asarray(self.a.sdf(P), float) - np.asarray(self.b.sdf(P), float))[:, None]
        return self.a.paint(P, np.array(col, float)) * (1 - w) + self.b.paint(P, np.array(col, float)) * w


def golem(m, pal, cpal, ink, gem=(), gem_paint=(), head_extra=(), crackless=False, tris=(880, 200, 450, 440, 640), brow=None):
    """pal：石块的颜色；cpal：苔藓 / 积雪的颜色；gem：胸口跟身子融在一起的东西（石框）；返回 head 零件和 {名字: 石块}"""
    S = lambda at, size, rot=(0, 0, 0), seed=1, **k: Stone(at, size, rot, seed, pal=pal, **k)
    two = lambda *a, **k: (lambda s: [s, s.mirror(a[3] + 100)])(S(*a, **k))
    cap = lambda *a, **k: Cap(*a, pal=cpal, **k)
    dot = lambda *a, **k: Dot(*a, pal=cpal, **k)
    m1 = lambda s: flipx(s)
    # 身子
    pec = two((.107, -.066, .642), (.108, .092, .094), (6, 6, 10), 1, p=3.0, rnd=.026)
    back = two((.104, .076, .694), (.122, .102, .100), (0, 6, -6), 2, p=3.0, rnd=.026) + two((.094, .068, .588), (.110, .092, .078), (0, 16, -4), 12, p=3.0, rnd=.024)
    rib = two((.142, -.010, .530), (.056, .094, .060), (0, 16, 0), 3)
    rib2 = two((.126, -.012, .464), (.060, .094, .046), (0, 8, 0), 4)
    belly = S((0, -.088, .486), (.100, .068, .074), (0, 0, 0), 5, p=3.0, rnd=.024)
    loin = two((.068, .062, .506), (.080, .074, .070), (0, 0, -6), 6)
    hip = two((.120, -.002, .412), (.072, .112, .048), (0, -5, 4), 7)
    crotch = S((0, -.074, .364), (.066, .058, .080), (0, 0, 0), 8, p=3.4)
    rump = S((0, .046, .386), (.154, .090, .080), (0, 0, 0), 9, p=3.2, rnd=.024)
    hump = S((0, .066, .784), (.196, .116, .108), (0, 0, 0), 10, p=2.5, rnd=.03, cracks=0, edges=12)
    sh = S((.297, .020, .740), (.118, .126, .120), (0, 14, 0), 21, p=3.1, rnd=.030)
    legs_near = [S((.136, .012, .316), (.090, .090, .106), (0, -10, 0), 41)]
    body = pec + back + rib + rib2 + [belly] + loin + hip + [crotch, rump, hump] + list(gem)
    waist = lambda P: np.maximum(.040 - np.abs(P[..., 0]) * 1., np.abs(P[..., 1] + .0) - 9)         # 腰前后正中不长：左右各一片
    covers = [
        cap([hump] + back + pec, (0, .066, .784), (.194, .115, .10), -.050, amp=.040, n=12, tilt=(5, 0), seed=5, t=.014, bump=.010, flecks=9, under=0.,
            clip=lambda P: np.minimum(.118 - np.abs(P[..., 0]) + .10 * (P[..., 2] - .72) + .010 * np.sin(P[..., 2] * 70 + P[..., 0] * 20), -.02 - P[..., 1])),
        cap(hip, (0, -.010, .418), (.180, .115, .05), .010, amp=.026, n=12, seed=14, t=.007, bump=.003, flecks=4, clip=lambda P: .062 - np.abs(P[..., 0]) + .010 * np.sin(P[..., 2] * 90)),
        dot(pec[0], (.10, -1, .42), .0135), dot(pec[1], (-.22, -1, .52), .0120), dot(back[1], (-.10, 1, .02), .0150),
    ]
    near = [sh, m1(sh)] + legs_near + [m1(legs_near[0])]
    core = [dark((0, .0, .60), (.125, .070, .16), ink), dark((0, -.030, .760), (.095, .085, .080), ink), dark((0, .02, .42), (.120, .080, .07), ink)]
    m.torso = group(m, 'torso', body, covers, 'body', tris[0], near, ink, core, extra=gem_paint, dense=1.02, voxel=.0088)
    # 肩
    for b, s_, q, sd in (('arm.L', 'L', sh, 6), ('arm.R', 'R', sh.mirror(121), 9)):
        sg = 1 if s_ == 'L' else -1
        cv = [cap([q], (sg * .297, .020, .740), (.118, .126, .1), .022, amp=.050, n=9, tilt=(-4, sg * 8), seed=sd, t=.013, bump=.010, flecks=8),
              dot(q, (sg * .30, -1, -.10), .0110), dot(q, (sg * .60, -.9, -.17), .0090)]
        group(m, 'shoulder.' + s_, [q], cv, b, tris[1], [], ink, w={b: .30, 'body': .70}, voxel=.0088)
    # 胳膊
    arm = [S((.332, .022, .598), (.074, .080, .080), (0, -14, 0), 31, p=3.0),
           S((.356, .076, .532), (.046, .046, .052), (0, -10, 0), 32),
           S((.402, .000, .444), (.106, .110, .108), (4, -9, 0), 33, p=3.7, rnd=.024),
           S((.422, -.022, .286), (.095, .092, .080), (0, -4, 0), 34, p=3.4),
           S((.341, -.088, .292), (.031, .038, .050), (10, 16, 0), 38, rnd=.014)]
    arm += [S((.371 + .046 * i, -.098 - .006 * (i == 1), .231 - .004 * (i == 1)), (.0265, .042, .055), (14, -3, 0), 35 + i, rnd=.014, cracks=0) for i in range(3)]
    for s_, q, sd in (('L', arm, 51), ('R', [a.mirror(200 + i) for i, a in enumerate(arm)], 57)):
        sg = 1 if s_ == 'L' else -1
        cv = [cap([q[2]], (sg * .402, .000, .454), (.106, .110, .1), .050, amp=.046, n=9, tilt=(-4, sg * 17), seed=sd, t=.012, bump=.009, flecks=6),
              cap([q[3]], (sg * .420, -.022, .294), (.095, .092, .07), .038, amp=.032, n=8, tilt=(-4, sg * 24), seed=sd + 1, t=.010, bump=.005, flecks=4),
              dot(q[2], (sg * -.02, -1, .10), .0125)]
        group(m, 'arm.' + s_, q, cv, 'arm.' + s_, tris[2], [sh if sg > 0 else sh.mirror(121)], ink,
              [dark((sg * .305, .024, .675), (.062, .070, .062), ink)], voxel=.0085, dense=1.04)
    # 腿
    leg = [legs_near[0],
           S((.160, -.074, .234), (.050, .036, .055), (0, -4, 0), 42, rnd=.018, cracks=1),
           S((.190, .008, .140), (.099, .088, .092), (0, -2, 0), 43, p=3.6, rnd=.022),
           S((.200, -.012, .042), (.112, .106, .042), (0, 0, 6), 44, p=3.6, flat=True)]
    leg += [S((.135 + .067 * i, -.120 - .010 * (i == 1), .035), (.039, .046, .035), (0, 0, -8 + 12 * i), 45 + i, rnd=.014, flat=True, cracks=0) for i in range(3)]
    for s_, q, sd in (('L', leg, 71), ('R', [a.mirror(300 + i) for i, a in enumerate(leg)], 76)):
        sg = 1 if s_ == 'L' else -1
        cv = [Collar(q[2:], (sg * .195, -.010, .085), (.100, .110, .05), lambda P: .073 + .10 * np.maximum(P[..., 1] + .02, 0), lambda P: .107 + .10 * np.maximum(P[..., 1] + .02, 0) + .007 * np.sin(np.arctan2(P[..., 1], P[..., 0] - sg * .195) * 2 + sd),
                     amp=.020, n=10, seed=sd, t=.0035, bump=0., flecks=0, k=.012, pal=cpal),
              cap([q[0]], (sg * .136, .012, .316), (.090, .090, .1), .066, amp=.030, n=9, tilt=(0, sg * 26), seed=sd + 2, t=.004, bump=.002, flecks=2, under=0., clip=lambda P: .150 - np.abs(P[..., 0])),
              cap([q[1]], (sg * .160, -.074, .238), (.050, .036, .05), .026, amp=.018, n=5, seed=sd + 1, t=.004, bump=0., flecks=0)]
        group(m, 'leg.' + s_, q, cv, 'leg.' + s_, tris[3], [crotch, hip[0], hip[1], rump], ink, [dark((sg * .164, .010, .225), (.060, .066, .05), ink)], voxel=.0085)
    # 脑袋
    skull = S((0, -.056, .872), (.124, .126, .118), (0, 0, 0), 61, p=2.4, rnd=.034, jit=.05, cracks=2, chip=(.97, 1.), edges=12)
    skull = Fuse(skull, S((0, -.062, .786), (.112, .106, .078), (0, 0, 0), 65, p=2.8, rnd=.030, jit=.04, cracks=1, edges=10))
    jaw = Stone((0, -.130, .765), (.114, .074, .066), (-3, 0, 0), 62, p=4.0, rnd=.026, jit=.04, pal=pal, cracks=2, edges=10)
    hd = [skull, jaw] + (brow(skull) if brow else [])
    cv = [cap([skull], (0, -.054, .876), (.120, .122, .11), .056, amp=.026, n=11, tilt=(-7, 0), seed=64, t=.012, bump=.008, flecks=6),
          dot(skull, (.50, -1, .45), .0075)]
    head = group(m, 'head', hd, cv, 'head', tris[4], [hump], ink, voxel=.0070, dense=1.75, extra=head_extra)
    return head, dict(pec=pec, back=back, belly=belly, shoulder=sh, skull=skull, jaw=jaw)
