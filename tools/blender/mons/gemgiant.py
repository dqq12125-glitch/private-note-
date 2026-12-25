# 宝石巨人：圆耳朵、灰白鬼脸、露齿坏笑，额头一颗六角紫晶、头顶小皇冠；身子是一块块磨圆了棱的大石头，
# 每块石头外面一圈深缝、里面画几道细裂纹；肩上和前臂外侧长紫水晶，尾巴往旁边甩、梢头一块两头尖的石锤
from kit import *

ROCK, LIGHT, DARK, INK = '#5f504c', '#7d6a63', '#463a3a', '#2c1f1d'
PALE, STAR, VIOLET, AMBER = '#cfd8de', '#d95ff0', '#6e2899', '#a36836'
MASK = [(0, .612), (.075, .622), (.125, .656), (.148, .712), (.119, .745, 1),
        (.113, .800), (.079, .820), (.039, .795), (.025, .756), (0, .75)]
CHEST = [(0, .222), (.075, .232), (.130, .268), (.163, .325), (.172, .385), (.158, .452), (.153, .472, 1), (.172, .505), (.184, .555),
         (.172, .605), (.130, .645), (0, .672)]
TAIL = [(.10, .150, .225), (.225, .230, .200), (.345, .280, .222), (.436, .300, .295), (.482, .305, .392), (.492, .305, .480)]
SUN = unit(np.array([-.18, -.55, .80]))


class Rock:
    """一块磨圆了棱的大石头：十几刀切出来的凸块，棱角磨圆；哪一刀朝哪边记着，上色时按刀面分明暗、在棱上画细裂纹"""
    def __init__(self, at, size, seed=1, rot=(0, 0, 0), flat=False, point=0., rnd=.020, jit=.13):
        rng = np.random.default_rng(seed)
        r = np.asarray(size, float)
        a = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)] +
                     [(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float)
        keep = np.array([True] * 6 + [not (flat and n[2] < 0) for n in a[6:]])
        n = unit(a[keep] / r * r.min() + rng.normal(0, jit, (keep.sum(), 3)))
        h = np.sum(np.abs(n * r) ** 1.5, 1) ** (2 / 3) * rng.uniform(.93, 1.0, len(n))
        if flat:                                                          # 贴地那一面切平
            n[5], h[5] = (0, 0, -1), r[2]
        if point:                                                         # 两头削尖（尾巴梢的石锤）
            t = np.arange(5) * 2 * np.pi / 5 + .4
            up, lo = np.radians(38), np.radians(-30)
            n = np.vstack([n[:4], np.c_[np.cos(t) * np.cos(up), np.sin(t) * np.cos(up), np.full(5, np.sin(up))],
                           np.c_[np.cos(t + .5) * np.cos(lo), np.sin(t + .5) * np.cos(lo), np.full(5, np.sin(lo))]])
            h = np.r_[h[:4], np.full(5, r[2] * np.sin(up)), np.full(5, -r[2] * 1.15 * np.sin(lo))]
        R = rot_mat(rot)
        self.c, self.n, self.h, self.k = np.asarray(at, float), n @ R.T, h, rnd * .42
        e = (np.abs(R) @ r) * 1.12 + .01
        self.bbox = (self.c - e, self.c + e)
        lit = self.n @ SUN + rng.uniform(-.10, .10, len(n))
        k = min(1., r.min() / .07)                                        # 小石头（手指、脚趾）深浅别差太多，不然看着脏
        self.tone = np.stack([mix(mix(rgb(ROCK), rgb(LIGHT), k * float(smoothstep(.36, .50, v))), rgb(DARK), k * k * float(smoothstep(-.10, -.26, v))) for v in lit])
        self.pick = (rng.random((len(n), len(n))) < .62) & (r.min() > .042)                   # 哪几条棱上画裂纹

    def planes(self, P):
        return (np.asarray(P, float) - self.c) @ self.n.T - self.h

    def sdf(self, P):
        a = self.planes(P) / self.k
        m = a.max(-1, keepdims=True)
        return ((m[..., 0] + np.log(np.exp(a - m).sum(-1))) * self.k).astype(np.float32)


def rot_mat(rot):
    x, y, z = np.radians(np.asarray(rot, float))
    X = np.array([[1, 0, 0], [0, math.cos(x), -math.sin(x)], [0, math.sin(x), math.cos(x)]])
    Y = np.array([[math.cos(y), 0, math.sin(y)], [0, 1, 0], [-math.sin(y), 0, math.cos(y)]])
    Z = np.array([[math.cos(z), -math.sin(z), 0], [math.sin(z), math.cos(z), 0], [0, 0, 1]])
    return Z @ Y @ X


def rock_paint(items):
    """石头的颜色：每一刀的面整块亮 / 中 / 暗，棱上零星画细裂纹，两块石头挨着的缝画粗深线"""
    def layer(ctx, col):
        P = np.asarray(ctx.pos, float)
        A = [r.planes(P) for r in items]
        D = np.stack([r.sdf(P) for r in items], 1)
        near = D.argmin(1)
        far = np.full(len(P), 9.)                                     # 离旁边那块石头的交线大约多远
        nrm = np.zeros_like(P)
        out = np.array(col, float)
        for i, r in enumerate(items):
            on = near == i
            if not on.any():
                continue
            a = A[i][on]
            j = a.argmax(1)
            nrm[on] = r.n[j]
            top = a[np.arange(len(a)), j].copy()
            a[np.arange(len(a)), j] = -9
            j2 = a.argmax(1)
            gap = top - a[np.arange(len(a)), j2]
            w = smoothstep(-.010, .010, gap)[:, None] * .5 + .5         # 两面交界处柔一点点
            t = r.tone[j] * w + r.tone[j2] * (1 - w)
            line = smoothstep(.0085, .0045, gap) * r.pick[np.minimum(j, j2), np.maximum(j, j2)]
            out[on] = mix(t, INK, (line * .75)[:, None])
        d0 = D.min(1)
        for i, r in enumerate(items):
            q = r.n[A[i].argmax(1)]
            bend = np.sqrt(np.maximum(1 - np.sum(q * nrm, 1) ** 2, .06))    # 两块石头夹得越平，缝越要按角度收窄
            far = np.where(near == i, far, np.minimum(far, (D[:, i] - d0) / bend))
        out = mix(out, INK, smoothstep(.0125, .0075, far)[:, None])
        return out.astype(F32)
    return layer


def rocks(m, name, items, bone, tris, both=False, dense=1.):
    c = Clay(k=.004)
    for i, r in enumerate(items):
        c.sdf(r.sdf, r.bbox, bone=bone, k=.004 if i else 0., name='r%d' % i)
    p = c.build(name, Skin(ROCK, rock_paint(items), shade=.45), tris=tris, face=False, voxel=.0095)
    p.dense = dense
    m.add(p, both=both)
    return p


def plates(seeds, k=1.):
    """身子、后脑勺上的石板：按离哪颗种子近分块，每块一个深浅，中间一道细深缝"""
    S = np.asarray(seeds, float)
    rng = np.random.default_rng(5)
    c0 = S.mean(0)
    lit = unit(S - c0) @ SUN + rng.uniform(-.16, .16, len(S))
    tone = np.stack([mix(mix(rgb(ROCK), rgb(LIGHT), float(smoothstep(.25, .45, v)) * k), rgb(DARK), float(smoothstep(-.15, -.35, v)) * k) for v in lit])

    def layer(ctx, col):
        d = np.linalg.norm(np.asarray(ctx.pos, float)[:, None] - S[None], axis=2)
        o = np.argsort(d, 1)[:, :2]
        a, b = d[np.arange(len(d)), o[:, 0]], d[np.arange(len(d)), o[:, 1]]
        g = (b * b - a * a) / (2 * np.linalg.norm(S[o[:, 0]] - S[o[:, 1]], axis=1))       # 离两块石板分界线多远
        return mix(tone[o[:, 0]], INK, smoothstep(.0068, .0036, g)[:, None]).astype(F32)
    return layer


def only(fn, where):
    """只在 where(位置) 说行的地方上这一层"""
    def layer(ctx, col):
        w = np.asarray(where(ctx), float)[:, None]
        return (np.asarray(col, float) * (1 - w) + np.asarray(fn(ctx, col), float) * w).astype(F32)
    return layer


def shell_seeds(c, r, n, seed, jit=.12):
    """椭球面上均匀撒开的一圈种子"""
    rng = np.random.default_rng(seed)
    k = np.arange(n) + .5
    phi, th = np.arccos(1 - 2 * k / n), math.pi * (1 + 5 ** .5) * k
    D = unit(np.stack([np.cos(th) * np.sin(phi), np.sin(th) * np.sin(phi), np.cos(phi)], 1) + rng.normal(0, jit, (n, 3)))
    return np.asarray(c) + D * np.asarray(r)


def limbs(m):
    arm = [Rock((.272, .004, .612), (.112, .124, .092), 11, (0, 15, 0), rnd=.028),
           Rock((.318, .008, .500), (.070, .080, .080), 12),
           Rock((.328, -.030, .378), (.095, .112, .138), 23, (-14, -5, 6)),
           Rock((.330, -.085, .262), (.090, .094, .066), 14),
           Rock((.268, -.158, .292), (.035, .040, .050), 15, (-15, 14, 0), rnd=.014)]
    arm += [Rock((.298 + .044 * i, -.158, .236), (.028, .040, .038), 32 + i, rnd=.014) for i in range(3)]
    rocks(m, 'arm.L', arm, 'arm.L', 420, True)
    leg = [Rock((.158, .010, .232), (.104, .112, .088), 18),
           Rock((.186, -.082, .186), (.064, .052, .046), 20, (-12, 0, 0), rnd=.015),
           Rock((.188, .004, .118), (.086, .098, .076), 19),
           Rock((.188, -.026, .050), (.102, .114, .050), 21, flat=True)]
    leg += [Rock((.120 + .068 * i, -.128, .040), (.040, .056, .040), 37 + i, flat=True, rnd=.015) for i in range(3)]
    rocks(m, 'leg.L', leg, 'leg.L', 370, True)
    # 水晶：六棱、尖头，肩上一大丛，前臂外侧一小丛
    gems(m, 'quartz.L', [
        ((.304, -.062, .655), (.66, -.04, 1), .245, .045), ((.248, -.052, .676), (.04, -.02, 1), .165, .032),
        ((.274, -.078, .664), (.06, -.34, 1), .118, .029), ((.336, -.080, .638), (1, -.12, .80), .104, .029),
        ((.322, -.098, .636), (.66, -.60, .50), .088, .026),
        ((.376, -.096, .415), (.26, -.10, 1), .134, .033), ((.394, -.100, .384), (.74, -.26, .80), .072, .025),
        ((.362, -.128, .396), (.02, -.30, 1), .084, .024)], 'arm.L')


def gems(m, name, items, bone):
    solids = [prism_pts(p, d, h, r, sides=5, tip=.30, taper=-.04, roll=i * 21, jit=.05, seed=i + 5) for i, (p, d, h, r) in enumerate(items)]
    m.add(flat_part(name, solids, '#bf57e6', hi='#f3b6ff', lo='#7a2fa6', up=.55, down=-.02, amt=(.85, .85), glow=.17, bone=bone, both=True,
                    sharp=100))


def hexgem(at, d, rx, ry, h, table):
    """竖着的六角宝石：底边一圈、台面一圈"""
    d = unit(np.asarray(d, float))
    x = np.array([1., 0, 0])
    u = np.cross(d, x)
    a = np.radians(np.arange(6) * 60 + 90)
    ring = np.cos(a)[:, None] * rx * x + np.sin(a)[:, None] * ry * u
    return np.vstack([ring - d * .012, ring * .97 + d * h * .30, ring * table + d * h]) + np.asarray(at, float)


def crown(m):
    r, band, spike, n, low, at = .058, .042, .064, 5, .78, np.array([0, -.168, .900])

    def gold(ctx, col):
        x, y, z = (np.asarray(ctx.pos, float) - at).T
        k = (np.arctan2(y, x) + np.pi / 2) / (np.pi / n)
        i = np.floor(k)
        top = lambda q: band + np.where(np.round(q) % 2 == 0, spike * (low + (1 - low) * (np.cos(q * np.pi / n) * .5 + .5) ** 1.2), 0.)
        rim = top(i) + (top(i + 1) - top(i)) * (k - i)
        w = np.maximum(smoothstep(.0085, .0060, np.abs(z - rim + .0165)), smoothstep(.0080, .0055, np.abs(z - .0075)))
        t = mix(np.asarray(col, float), '#a24fd2', smoothstep(-.010, -.006, z - rim)[:, None])
        return mix(t, '#ffd459', w[:, None]).astype(F32)
    p = crown_spikes(tuple(at), r=r, band=band, spike=spike, n=n, flare=1.20, low=low, skin=Skin('#8a45bd', gold, shade=.3), th=.010)
    p.sharp = 100
    p.dense = 2.2
    m.add(p)
    jewels = [hexgem((0, -.283, .842), (0, -1, .46), .040, .049, .020, .56),
              hexgem((0, -.232, .944), (0, -1, -.10), .013, .021, .012, .4)]
    m.add(flat_part('gem', jewels, '#cf62ee', hi='#f6c4ff', lo='#7a2fa6', up=.86, down=.42, amt=(.75, .60), glow=.19, bone='head', sharp=100))


def build():
    m = Mon('gemgiant', gait='stomp', energy=.81, heaviness=1.56, plant=True,
            attack_style='swipe', punch=True, arms_wide=True, ear_soft=.32, tail_wag=.38)
    m.bone('body', None, (0, .019, .195), (0, -.069, .612))
    m.bone('head', 'body', (0, -.089, .613), (0, -.148, .892))
    m.bone('leg.L', None, (.165, .006, .252), (.190, -.032, 0), both=True)
    m.bone('arm.L', 'body', (.265, .006, .620), (.340, -.085, .24), both=True)
    m.bone('tail1', 'body', TAIL[0], TAIL[3])
    c = Clay(k=.04)
    c.ell((0, .034, .453), (.244, .218, .270), bone='body', name='torso')
    c.ell((0, .058, .262), (.165, .122, .098), bone='body', name='hip')
    # 胸和肚子是一整块板，腰上只有浅浅一道
    c.bean([(.205, 0, 0), (.235, .100, .085), (.290, .160, .135), (.375, .186, .158), (.465, .178, .150), (.550, .192, .150),
            (.610, .172, .132), (.660, .110, .090), (.690, 0, 0)], bone='body', name='belly', k=.030)
    for q in c.prims[-1:]:
        shift(q, (0, -.092, 0))
    c.ell((0, -.141, .764), (.173, .164, .15), bone='head', name='head')
    c.ell((0, -.194, .704), (.170, .144, .109), bone='head', name='jaw')
    star = []
    for j in range(10):
        a = np.pi * j / 5
        r = .089 if j % 2 == 0 else .0375
        star.append((r * np.sin(a), .470 + r * np.cos(a)))
    head = [c.prim_id('head'), c.prim_id('jaw')]
    trunk = [c.prim_id('torso'), c.prim_id('belly'), c.prim_id('hip')]
    isin = lambda ps: (lambda ctx: np.isin(ctx.prim, ps))
    sk = Skin(ROCK,
              only(plates(shell_seeds((0, .02, .45), (.25, .22, .26), 30, 3)), isin(trunk)),
              only(plates(shell_seeds((0, -.14, .75), (.17, .16, .15), 15, 8), .35),
                   lambda ctx: isin(head)(ctx) * smoothstep(-.235, -.215, ctx.pos[:, 1])),
              patch(PALE, c=(0, -.02, 0), shape='front', poly=smooth_poly(CHEST, sym=True), depth=None, prim=trunk, edge_col=INK, edge_w=.0075),
              strokes(INK, [[(-.150, -.24, .474), (-.105, -.26, .465), (-.055, -.27, .466)], [(.150, -.24, .474), (.105, -.26, .465), (.055, -.27, .466)]],
                      w=.0062, dir=(0, -1, 0), depth=.12, both=False),
              only(gradient('#9b9cad', axis=(0, 0, -1), lo=-.300, hi=-.235, alpha=.75), lambda ctx: front_plate(ctx) * isin(trunk)(ctx)),
              patch(PALE, c=(0, -.223, 0), shape='front', poly=smooth_poly(MASK, sym=True), depth=.02, prim=head, edge_col=INK, edge_w=.0045),
              shade=.45)
    body = m.add(c.build('body', sk, tris=1030, face=False))
    body.dense = 1.7
    face(m, body, style='bead', at=(0, -.297, .758), gap=.075, tilt=5, size=(.046, .058), iris=AMBER,
         pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=PALE)
    eyes_cut(m, iris=AMBER, pupil=INK, rim=INK, cut=.28, slope=.63, line=.19)
    upper = [(-.092, .014), (-.042, -.002), (0, -.005), (.057, .004), (.098, .030)]
    lower = [upper[-1], (.066, -.030), (.014, -.047), (-.050, -.038), upper[0]]
    m.add(face_draw(body, (0, -.34, .703), [
          ('fill', dense_poly(upper + lower[1:-1], .007), '#fffef5'),
          ('line', upper, .007, INK), ('line', lower, .006, INK),
          ('line', [(-.064, -.013), (0, -.023), (.064, -.008)], .003, '#ac9b8e'),
          ('line', [(0, -.002), (0, .029)], .004, INK)], n=8))
    # 胸口的星星单独贴一张：边利落，不糊
    at = np.array([0, -.30, .470])
    pts = [(x, z - .470) for x, z in star]
    dense = [tuple(np.array(a) + (np.array(b) - a) * t) for a, b in zip(pts, pts[1:] + pts[:1]) for t in (0, .02, .5, .98)]
    m.add(face_draw(body, tuple(at), [('fill', dense, STAR)] + [('line', [a, b], .0068, VIOLET, 0.) for a, b in zip(pts, pts[1:] + pts[:1])],
                    name='star', bone='body', n=6, offset=.0035))
    # 鼻子：一颗光滑的扁圆小石子
    n = Clay(k=.01)
    n.ell((0, -.331, .744), (.031, .018, .0155), bone='head')
    m.add(n.build('nose', Skin('#5d4744', gradient('#866b66', axis=(0, -.3, 1), lo=.848, hi=.858), shade=.2), tris=44, face=False, voxel=.004))
    ear = Puff([(-.044, -.021), (-.072, .046), (-.056, .11), (.006, .133), (.065, .103), (.069, .036), (.039, -.008)],
               at=(.125, -.134, .831), dir=(.47, .02, 1), face=(.23, -1, 0), thick=.082, rim=.014, cup=.19)
    m.add(ear.part('ear.L', Skin(ROCK, ear.fill('#b9c6d2', [(-.05, .012), (-.052, .075), (-.012, .107), (.036, .089),
          (.046, .033), (.018, .009)], sides='front'), ear.edge(LIGHT, .009)), bone='head', tris=112), both=True)
    crown(m)
    limbs(m)
    # 肩后左右各一块背甲、一大一小两根石刺，中央留空
    back = [Rock((.152, .098, .640), (.100, .100, .090), 41), Rock((.120, .168, .470), (.100, .070, .100), 44, rnd=.03)]
    rocks(m, 'back.L', back, 'body', 112, True, .8)
    m.add(flat_part('spike.L', [prism_pts((.165, .125, .690), (.30, .30, 1), .165, .050, sides=5, tip=.80, seed=3),
                                prism_pts((.215, .150, .500), (.95, .45, .52), .115, .042, sides=5, tip=.80, seed=4)],
                    ROCK, hi='#9a857a', lo=DARK, up=.35, down=-.15, bone='body', sharp=100, both=True))
    links = [Rock((.120, .175, .232), (.080, .074, .070), 46), Rock(TAIL[1], (.092, .086, .080), 47), Rock(TAIL[2], (.080, .074, .074), 48), Rock(TAIL[3], (.060, .058, .064), 49),
             Rock(TAIL[4], (.040, .038, .062), 50, rnd=.015), Rock((.492, .305, .478), (.031, .030, .050), 51, rnd=.012),
             Rock((.500, .305, .648), (.086, .078, .146), 56, (0, 5, 0), point=1)]
    c2 = Clay(k=.004)
    for i, r in enumerate(links):
        c2.sdf(r.sdf, r.bbox, bone='tail1', k=.004 if i else 0.)
    m.add(c2.build('tail', Skin(ROCK, rock_paint(links), shade=.45), tris=350, face=False, voxel=.0095))
    return m


def shift(prim, d):
    """把刚加的那块泥整个挪一下（bean 的圈心都在正中，往前推一点）"""
    d = np.asarray(d, np.float32)
    f, u = prim.eval_fn, prim.uv_fn
    prim.bbox = (np.asarray(prim.bbox[0], np.float32) + d, np.asarray(prim.bbox[1], np.float32) + d)
    prim.eval_fn = lambda P: f(np.asarray(P, np.float32) - d)
    prim.uv_fn = lambda P: u(np.asarray(P, np.float32) - d)


def front_plate(ctx):
    """肚皮那块浅色板的范围（下沿要压一层灰紫）"""
    from kit.paint import _sd_poly2d
    P = np.asarray(ctx.pos, np.float32)
    return (_sd_poly2d(P[:, 0], P[:, 2], smooth_poly(CHEST, sym=True)) < 0) & (P[:, 1] < -.02)
