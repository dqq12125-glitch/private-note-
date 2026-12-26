# 符文巨像：背上一座石头拼的圆壳，一块挨一块，缝里是黑的；石头盔的眉檐往两眼中间压下来；白下巴单独一块往前顶；右后方长着一丛冰晶
from kit import *
from mons._mon38 import facets, gait, halves, round_nrm
from mons._rw2plate import Plates, Flat

INK, GREY, PALE, SHADOW = '#14343c', '#7f919c', '#eaf2f8', '#a5cbdd'
HI, LO = '#a2b2bc', '#58707e'
ICE, LIGHT, DEEP, GLOW = '#62e2f4', '#dffcff', '#35bdd6', '#8edbe8'

# 字：每一笔的点（往右、往上），一格约 1 厘米。左右两边都照正的写，不翻过来
HOOK = [[(-4, 3.2), (3.2, -4.4)], [(-.2, -.6), (1.4, 4.8), (4, 3.4)]]
E_ = [[(2.6, 4), (-2, 4), (-2, -4), (2.6, -4)], [(-2, 0), (2, 0)]]
PI = [[(-2.6, -4), (-2.6, 3.6)], [(2.6, -4), (2.6, 3.6)], [(-3.8, 3.9), (3.8, 3.9)]]
F_ = [[(-2, -4.4), (-2, 4.4), (3, 1.8)], [(-2, .2), (2.8, -2.4)]]
LEG = [[(-3.2, 3.6), (2.8, 1.6), (-1.6, -3.8)], [(.7, -.9), (3.4, -3.4)]]


class Dome:
    """石壳的总形状（前后半径可以不一样）。每块石头给一圈角，角是几块共用的点，缝自然拼得严"""
    def __init__(self, c, r, front):
        self.c = np.asarray(c, float); self.r = np.asarray(r, float); self.f = front

    def rad(self, y):
        return np.array([self.r[0], self.f if y < 0 else self.r[1], self.r[2]])

    def dir(self, p):
        q = np.asarray(p, float) - self.c
        return unit(q / self.rad(q[1]))

    def pt(self, u, s=1.):
        return self.c + s * u * self.rad(u[1])

    @staticmethod
    def inset(poly, g):
        """一圈角往里收 g（米）：每条边平移，再求交点"""
        n = len(poly); L = []
        for i in range(n):
            a, b = poly[i], poly[(i + 1) % n]; e = unit(b - a); L.append((a + np.array([-e[1], e[0]]) * g, e))
        out = []
        for i in range(n):
            (p, d), (q, e) = L[i - 1], L[i]; k = d[0] * e[1] - d[1] * e[0]
            if abs(k) < .06: out.append(q); continue                              # 差不多一条直线上的点，直接往里挪
            t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / (k if abs(k) > 1e-6 else 1e-6)
            out.append(p + d * t)
        return out

    def stone(self, pts, gap=.0055, bev=.030, up=.050, root=.84, flat=.45, slab=None):
        """pts 一圈角（大概的位置，贴到壳面上）→ (石头的角点, 正面中心, 朝外)"""
        Q = np.array([self.pt(self.dir(p)) for p in pts]); u = self.dir(Q.mean(0)); o = self.pt(u); n = unit(u / self.rad(u[1]))
        e1 = unit(np.cross([0, 0, 1.], n)) if abs(n[2]) < .97 else np.array([1., 0, 0]); e2 = np.cross(n, e1)
        # 在球面上收边：两块石头共用的那条边对得上，缝到处一样宽
        W = np.array([self.dir(p) for p in pts]); x = unit(np.cross([0, 0, 1.], u)) if abs(u[2]) < .97 else np.array([1., 0, 0]); y = np.cross(u, x); k = W @ u
        P2 = np.stack([(W @ x) / k, (W @ y) / k], 1); P2 = P2[np.argsort(np.arctan2(P2[:, 1], P2[:, 0]))]
        ring = lambda g: [unit(u + x * a + y * b) for a, b in self.inset(list(P2), g / .39)]
        top = self.pt(u, 1 + up * 1.5); a = ring(gap); b = ring(gap + bev); P = [self.pt(q, root) for q in a] + [self.pt(q, 1.) for q in a]
        if slab is not None: return np.array(P + [self.pt(q, 1.045) for q in ring(gap + .030)] + [np.asarray(q, float) for q in slab]), top, n      # 顶上削出一块平的
        for q in b:
            p = self.pt(q, 1 + up); P.append(p + n * ((top - p) @ n) * flat)
        return np.array(P), top, n


def runes(items, w=.0056):
    """石头上刻的字：items = [(中心, 朝外的方向, 往右, 往上, 笔画, 大小)]，外面一圈蓝光，里面发亮"""
    def f(ctx, col):
        P = ctx.pos.astype(float); best = np.full(len(P), 1.)
        for c, n, e1, e2, paths, s in items:
            q = P - c; z = q @ n; a, b = q @ e1, q @ e2
            near = np.where((abs(z) < .05) & (abs(a) < .13) & (abs(b) < .13))[0]
            if len(near) == 0: continue
            d = np.full(len(near), 1.); a, b = a[near], b[near]
            for path in paths:
                pts = np.asarray(path, float) * s
                for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
                    t = np.clip(((a - x0) * (x1 - x0) + (b - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1)
                    d = np.minimum(d, np.hypot(a - x0 - t * (x1 - x0), b - y0 - t * (y1 - y0)))
            best[near] = np.minimum(best[near], d)
        for tint, r, soft, al in ((GLOW, .024, .022, .75), ('#2f7685', w + .0045, .0025, 1.), ('#a9f6ff', w, .002, 1.)):
            col = col + (rgb(tint) - col) * (aa_mask(best - r, soft) * al)[:, None]
        return col
    return f


def halo(pts, r=.10):
    """冰晶根部的石头映着一圈蓝光"""
    def f(ctx, col):
        P = ctx.pos.astype(float); d = np.min([np.linalg.norm(P - np.asarray(p, float), axis=1) for p in pts], 0)
        a = np.clip(1 - d / r, 0, 1) ** 1.4 * .75
        return col + (rgb('#7fd3e2') - col) * a[:, None]
    return f


def tone(solids, hi=HI, lo=LO, **k):
    return facets(solids, hi, lo, ridge=('#b4c6d0', .0030, 24), **k)


def seams(D, polys, w=.0195):
    """两块石头之间的缝：离边不到 w 的一圈涂黑，粗细一样，不会断"""
    E = []
    for pts in polys:
        U = np.array([D.dir(p) for p in pts]); c = unit(U.mean(0)); x = unit(np.cross(c, [.3, .5, .81])); y = np.cross(c, x)
        U = U[np.argsort(np.arctan2(U @ y, U @ x))]; n = unit(np.cross(U, np.roll(U, -1, 0))); E.append((n * np.sign(n @ c)[:, None], c))

    def f(ctx, cur):
        q = ctx.pos.astype(float) - D.c; q = q / np.where(q[:, 1:2] < 0, np.array([[D.r[0], D.f, D.r[2]]]), D.r[None]); s = np.linalg.norm(q, axis=1); u = q / s[:, None]
        best = np.max([np.where(u @ c > 0, (u @ n.T).min(1), -1.) for n, c in E], 0)
        ink = np.maximum(aa_mask(best - w, .007), aa_mask(s - .95, .01)) * .92
        return cur + (rgb(INK) - cur) * ink[:, None]
    return f


def build():
    m = Mon('runegolem', gait='quad', heaviness=1.65, energy=.72, attack_style='lunge', plant=True)
    quad_rig(m, hip=(0, .230, .560), chest=(0, -.150, .560), top=(0, -.300, .796), legs=(.250, -.130, .285, .319))

    # 里面的身子：石壳底下是黑的（就是石缝），前面和肚子是白的
    D = Dome((0, .150, .385), (.356, .345, .430), .390)
    c = Clay(k=.03)
    c.ell((0, .150, .450), (.305, .285, .300), bone='body', name='core')
    c.ell((0, .060, .320), (.235, .300, .182), bone='body', name='belly')
    c.ell((0, -.165, .390), (.190, .110, .170), bone='body', name='chest')
    want = np.array([(0, -.33, .278), (0, -.33, .366), (0, -.33, .192), (.092, -.33, .278)]); chest = want.copy()
    for _ in range(14):                                 # 从正前方看过去打在胸口上的点
        q = c.project(chest)[0]; chest = np.stack([want[:, 0], q[:, 1], want[:, 2]], 1)
    belly = [c.prim_id(n) for n in ('belly', 'chest')]

    def hide(ctx, cur):
        x, y, z = ctx.pos.T; ax = abs(x)
        d = np.maximum(z - np.interp(y, [-.20, -.06, .02, .45], [.60, .45, .300, .262]), -1.)
        cur = cur + (rgb(PALE) - cur) * aa_mask(d, .003)[:, None]
        w = aa_mask(d, .003)
        s = z - .205 - .9 * ax ** 2                                                                              # 底下一片影子
        s = np.where(y > .02, -1., s)
        cur = cur + (rgb(SHADOW) - cur) * (aa_mask(s, .003) * w)[:, None]
        ln = np.where((ax < .03) & (z < .20), ax - .005, 1.)
        ln = np.minimum(ln, np.where(y < -.05, np.abs(z - .172 - .7 * ax ** 2) - .004, 1.))
        ln = np.minimum(ln, np.where(z < .30, np.abs(y - .115) - .003, 1.))
        ln = np.where(y < .30, ln, 1.)
        return cur + (rgb(INK) - cur) * (aa_mask(ln, .005) * w)[:, None]
    torso = c.build('body', Skin(INK, hide), tris=520, face=False)

    # 石壳：正中一溜 T1（前）T2（顶上平的，坐人）T3（后，长冰晶）BC、BL（屁股），两边各四块；角是照着四面图量的
    V = dict(a=(.165, -.085, .700), b=(.185, .045, .715), c=(.300, .115, .600), d=(.335, .050, .490), e=(.300, -.120, .500), f=(.230, -.120, .610),
             g=(.215, .240, .655), h=(.232, .325, .618), i=(.290, .330, .425), j=(.285, .285, .305), u=(.325, .195, .262), k=(.330, .060, .330), l=(.335, .035, .420),
             m=(.090, .420, .565), n=(.145, .430, .455), o=(.090, .440, .330), p=(.140, .380, .225), q=(.100, .350, .170), r=(.255, .300, .235), t=(.075, -.130, .745),
             w=(0, .020, .790), v=(0, .282, .782))
    X = lambda ks: [np.array(V[k.lower()]) * ((-1, 1, 1) if k.isupper() else (1, 1, 1)) for k in ks]
    mid = [X('abwBATt'), X('bcgvGCBw'), X('ghmMHGv'), X('mnoONM'), X('opqQPO')]
    side = [X('afedcb'), X('cdlkujihg'), X('hinm'), X('ijrpon')]

    rim = seams(D, mid + side + [[p * (-1, 1, 1) for p in q] for q in side])
    roots = [(.035, .305, .762), (-.125, .262, .765), (.150, .345, .705), (.212, .215, .700), (.225, .315, .630), (.03, .435, .600)]
    S = []
    for i in range(5):
        S.append(D.stone(mid[i], slab=[(x * sx, y, .812) for sx in (1, -1) for x, y in ((.110, .062), (.132, .090), (.130, .195), (.100, .226))] if i == 1 else None)[0])
    pair = [[], []]; info = [[], []]
    for k in range(4):
        for s in (0, 1):
            P, top, n = D.stone([p * ((-1, 1, 1) if s else (1, 1, 1)) for p in side[k]]); pair[s].append(P); info[s].append((top, n))
    S += [pair[0][3], pair[1][3]]
    m.add(hard_part('shell', S, Skin(GREY, tone(S), halo(roots[:1] + roots[2:3] + roots[5:]), rim), sharp=None, line=.75))
    letters = [[(HOOK, 0, .0098)], [(PI, .056, .0098), (F_, -.050, .0098)], [(LEG, 0, .0088)]]
    for s, nm in ((0, 'L'), (1, 'R')):
        it = []
        for k in range(3):
            top, n = info[s][k]
            e1 = unit(np.cross([0, 0, 1.], n)); e2 = np.cross(n, e1)      # 从外面看：往右、往上
            for g, off, sc in letters[k]:
                it.append((top + e2 * off, n, e1, e2, g, sc))
        m.add(hard_part('side.' + nm, pair[s][:3], Skin(GREY, tone(pair[s][:3]), halo([roots[3], roots[4]] if s == 0 else [roots[1]]), rim, runes(it)), sharp=None, line=.75, glow=.10))
        x = 1 if s == 0 else -1
        # 肩上单独一块，刻着 E
        ring = [(-.150, .498), (-.030, .520), (.040, .480), (.055, .405), (.020, .340), (-.140, .335), (-.185, .405)]
        P = np.array([(x * (bx - bt * max(z - .40, 0)), -.065 + (y + .065) * q, .425 + (z - .425) * q) for bx, bt, q in ((.352, .42, .66), (.330, .42, .97), (.205, 0, .90)) for y, z in ring])
        n = unit([x, -.10, .14]); hit, hn = hull_hit(P, (x * .285, -.062, .430), n)
        e1 = unit(np.cross([0, 0, 1.], hn)); e2 = np.cross(hn, e1)
        m.add(hard_part('shoulder.' + nm, [P], Skin(GREY, tone([P]), runes([(hit, hn, e1, e2, E_, .0105)])), sharp=None, line=.9, glow=.10))

    # 腿：上腿一块、（前腿）一圈蓝光、靴子一块、三个脚趾
    def boots(b, x, y, up, boot, toe_y):
        solids = [up, boot]
        toes = [stone_pts((x + s * .078, toe_y + .012 * abs(s), .039), (.046, .050, .039), chip=.55, jit=.02, seed=5 + s) for s in (-1, 0, 1)]
        for q in (solids, toes):
            m.add(round_nrm(*flat_part(b.replace('leg', 'boot' if q is solids else 'toe'), q, GREY if q is solids else '#9fafb7', hi=HI, lo=LO, amt=(.75, .85),
                                       light=(-.35, -.50, .79), up=.55, down=.05, bone=b, both=True, sharp=16)))
    boots('leg.fl', .262, -.130, stone_pts((.268, -.120, .287), (.096, .100, .080), rot=(0, -4, 3), chip=.62, seed=8, jit=.03),
          stone_pts((.262, -.122, .084), (.103, .102, .084), chip=.42, seed=4, jit=.02), -.212)
    boots('leg.bl', .206, .295, stone_pts((.212, .297, .245), (.096, .102, .094), rot=(0, -4, 0), chip=.64, seed=11, jit=.03),
          stone_pts((.206, .312, .080), (.105, .102, .080), chip=.42, seed=6, jit=.02), .222)
    m.add(lathe_part('joint.fl', Skin(ICE, band_layer('#2aa7c2', (0, 0, 1), [(.150, .170)])), [(.150, .080), (.165, .085), (.200, .085), (.212, .080)],
                     c=(.264, -.122), segs=10, bone='leg.fl'), both=True)

    # 脸：白的一整块，嘴缝以下的下巴单独往前顶一点
    f = Clay(k=.018)
    f.box((0, -.376, .566), (.184, .106, .096), round=.092, bone='head', name='head')

    def seam(x, y):                                       # 下巴那条缝的高低：正中平的，嘴角外面先低一下再往后上方爬
        ax = abs(x); return np.where(ax < .142, np.interp(ax, [0, .095, .112, .142], [.498, .498, .486, .514]), np.interp(y, [-.49, -.42, -.27], [.516, .538, .525]))

    def crack(ctx, col):
        x, y, z = ctx.pos.T; d = np.where(y < -.27, abs(z - seam(x, y) - .003) - .0045, 1.)
        return col + (rgb(INK) - col) * aa_mask(d, .002)[:, None]
    head = m.add(f.build('head', Skin(PALE, gradient(SHADOW, axis=(0, 0, 1), lo=.625, hi=.655), crack), tris=430, face=False))
    m.parts.remove(head); m.parts.insert(0, head)
    m.add(torso)
    jaw = [np.array([(s * x, y, z) for s in (1, -1) for x, y, z in ((.110, -.502, .509), (.110, -.482, .432), (.100, -.440, .402), (.112, -.260, .509), (.110, -.250, .402))])]
    for s in (1, -1):
        jaw.append(np.array([(s * x, y, z) for x, y, z in ((.095, -.502, .500), (.090, -.482, .432), (.085, -.440, .402), (.140, -.490, .526), (.186, -.420, .548),
                                                          (.172, -.420, .440), (.150, -.400, .405), (.196, -.270, .535), (.178, -.260, .425), (.090, -.250, .402), (.090, -.250, .500))]))

    def jaw_paint(ctx, col):
        x, y, z = ctx.pos.T; ax = abs(x)
        w = np.clip((np.where((ax > .100) & (ax < .124), .0, 1)), 0, 1)
        fold = np.where((ax > .098) & (ax < .128) & (z < .492), 0., 1.)
        col = col + (rgb('#c3deea') - col) * (1 - fold)[:, None] * .9
        edge = seam(x, y)
        return col + (rgb(INK) - col) * aa_mask(edge - z, .002)[:, None]
    m.add(hard_part('jaw', jaw, Skin(PALE, facets(jaw, '#ffffff', '#9fc4d6', light=(-.2, -.75, .63), up=.70, down=.12, amt=(.8, .8), soft=.12), jaw_paint), 'head', sharp=None, line=.8))
    o = Clay(k=.01); o.ell((0, -.500, .506), (.030, .016, .031), bone='head', name='mouth')

    def lips(ctx, col):
        x, y, z = ctx.pos.T; q = np.hypot(x / .0245, (z - .506) / .0255)
        col = col + (rgb('#c65a4e') - col) * aa_mask(q - 1, .05)[:, None]
        q = np.hypot((x - .004) / .0165, (z - .499) / .0150)
        return col + (rgb('#f59585') - col) * aa_mask(q - 1, .06)[:, None]
    m.add(o.build('mouth', Skin(INK, lips), tris=90, voxel=.006, face=False, line=.3))
    face(m, head, style='bead', at=(0, -.482, .594), gap=.146, size=(.064, .080), iris='#4d7f90', rim=INK, pupil=INK, mouth=None, cheek=None, brow=None, nose=None, skin_col=PALE)

    # 头盔：一整块圆顶 + 后下角 + 眉檐三块（中间一块平平地压到两眼中间）
    sx = lambda pts: np.array([(s * x, y, z) for x, y, z in pts for s in ((1, -1) if x else (1,))])
    dome = sx([(0, -.255, .848), (.080, -.300, .840), (.085, -.190, .838), (.145, -.370, .792), (.158, -.165, .792), (.100, -.395, .792), (.110, -.470, .690),
               (.186, -.400, .705), (.206, -.250, .715), (.186, -.105, .705), (.095, -.095, .770), (.110, -.462, .655), (.192, -.385, .660), (.210, -.250, .650), (.190, -.095, .630)])
    back = sx([(.120, -.310, .70), (.206, -.285, .660), (.206, -.100, .660), (.196, -.255, .600), (.192, -.105, .520), (.120, -.090, .520), (.120, -.090, .70), (.120, -.255, .600)])
    # 眉檐左右各一块，正中接成一整条：两眼中间最低，往两边挑上去，伸出来压住眼睛上边
    brow = [np.array([(x, y + dy, z + dz) for x, y, z in ((0, -.508, .588), (.045, -.508, .590), (.156, -.470, .653), (.196, -.412, .672), (.182, -.408, .702), (.045, -.466, .698), (0, -.466, .698))
                      for dy, dz in ((0, 0), (.090, .012))])]
    m.add(hard_part('helmet', [dome, back], Skin(GREY, tone([dome, back])), 'head', sharp=None))
    m.add(halves('brow', brow, Skin(GREY, tone(brow + [q * (-1, 1, 1) for q in brow])), 'head', line=.55))
    # 脸颊：前面一小块白的，后面一大块灰的，都贴着下巴
    white = [np.array([(s * x, y, z) for x, y, z in ((.186, -.372, .560), (.212, -.300, .607), (.216, -.258, .585), (.208, -.262, .520), (.194, -.330, .502), (.150, -.372, .560), (.150, -.290, .605),
                                                    (.150, -.258, .540), (.150, -.330, .500))]) for s in (1, -1)]
    m.add(round_nrm(*flat_part('jowl', white, PALE, hi='#ffffff', lo='#9fc4d6', amt=(.8, .8), light=(-.2, -.75, .63), up=.70, down=.12, bone='head', sharp=8)))
    cheeks = [np.array([(s * x, y, z) for x, y, z in ((.200, -.262, .590), (.214, -.215, .600), (.206, -.105, .560), (.190, -.255, .445), (.202, -.200, .430), (.186, -.120, .455),
                                                     (.120, -.250, .590), (.120, -.110, .560), (.120, -.250, .440), (.120, -.120, .450))]) for s in (1, -1)]
    m.add(round_nrm(*flat_part('cheek', cheeks, '#8494a0', hi=HI, lo='#5f7683', amt=(.6, .85), light=(-.35, -.60, .70), up=.5, down=.12, bone='head', sharp=16)))
    # 额头的宝石：六边，一半埋在头盔里
    gc, gn = hull_hit(dome, (0, -.300, .735), unit([0, -1, .42])); gu = unit(np.array([0, 0, 1.]) - gn * gn[2]); gx = np.array([1., 0, 0])
    at = lambda a, b, h: gc + gx * a + gu * b + gn * h
    gem = [at(a, b, h) for h, k in ((-.020, 1.), (.010, 1.)) for a, b in ((0, .076 * k), (.052 * k, .030 * k), (.056 * k, -.012 * k), (0, -.078 * k), (-.056 * k, -.012 * k), (-.052 * k, .030 * k))]
    gem += [at(0, .034, .030), at(.026, .002, .032), at(0, -.036, .028), at(-.026, .002, .032)]
    m.add(round_nrm(*flat_part('gem', [np.array(gem)], ICE, hi=LIGHT, lo='#2ea6d8', light=(-.55, -.40, .73), up=.62, down=.40, amt=(.8, .9), glow=.28, bone='head', sharp=8)))

    # 嘴角接到侧面来（原来侧面是一块白板）；眼睛靠脸的圆角弯到侧面，不另画第二只
    E = Plates(dict(ink=dict(face=('#14343c',) * 3, edge=('#14343c',) * 3, dark='#14343c'),
                    iris=dict(face=('#3f6f80', '#4d7f90', '#5f95a6'), edge=('#4d7f90',) * 3, dark='#14343c'),
                    white=dict(face=('#ffffff',) * 3, edge=('#ffffff',) * 3, dark='#dceaf0')))
    for s in (1, -1):
        along = unit([.026 * s, .072, 0])
        # 嘴角：从正面的嘴缝接过来，往后上方挑一下
        for (y0, z0), (y1, z1) in (((-.425, .5125), (-.370, .510)), ((-.372, .510), (-.318, .522)), ((-.320, .5215), (-.296, .545))):
            x0 = np.interp(y0, [-.425, -.372, -.30, -.25], [.178, .1885, .214, .218]); x1 = np.interp(y1, [-.425, -.372, -.30, -.25], [.178, .1885, .214, .218])
            a, b = np.array([s * (x0 + .004), y0, z0]), np.array([s * (x1 + .004), y1, z1])
            d = unit(b - a); h_ = Flat((a + b) / 2, x=d * s); L = np.linalg.norm(b - a) / 2 + .004
            E.plate(h_, [(-L, -.0055), (L, -.0055), (L, .0055), (-L, .0055)], 'head', pal='ink', h=.003, bev=.001, seg=9, lift=.000, seam=.0)
    E.emit(m, line=.15, dense=2.2)

    # 冰晶六根：左后一根高的、中间一根特别粗的、前面两根矮的、右边一根往外斜的、最后面一根小的
    J = []
    for (x, y, z), d, h, r, tip, seed in ((roots[0], (.05, .34, 1), .272, .084, .36, 4), (roots[1], (-.26, -.10, 1), .195, .046, .34, 6), (roots[2], (.34, .52, 1), .195, .046, .36, 9),
                                           (roots[3], (.10, -.05, 1), .125, .036, .42, 3), (roots[4], (.22, .10, 1), .135, .038, .42, 12), (roots[5], (.10, .75, .80), .115, .032, .42, 7)):
        J.append(prism_pts((x, y, z), d, h, r, tip=tip, sides=6, seed=seed, jit=.10, bury=.06, taper=-.06))
    m.add(round_nrm(*flat_part('crystal', J, ICE, hi=LIGHT, lo=DEEP, light=(-.45, -.45, .77), up=.55, down=.05, amt=(.75, .9), glow=.32, sharp=8, size=.10)))
    # 胸口的四角星，贴着胸口
    ctr = chest[0].astype(float); ends = [chest[1], chest[3], chest[2], chest[3] * (-1, 1, 1)]
    rays = []
    for e in ends:
        d = (np.asarray(e, float) - ctr) * 1.02; s = np.cross(unit(d), [0, -1., 0]) * .036
        fwd = np.array([0, -.018, 0])
        rays.append(np.array([ctr + d * .20 + s, ctr + d * .20 - s, ctr + d + fwd * .8, ctr + fwd * 2, ctr - fwd * 2, ctr + d * .9 - fwd]))
    m.add(round_nrm(*flat_part('star', rays, ICE, hi=LIGHT, lo='#2ea6d8', light=(-.70, -.30, .65), up=.45, down=.10, amt=(.75, .9), glow=.24, sharp=8)))

    # 石甲整体只作小幅倾斜，防止蓄力时胸甲掀离前腿
    def brace(cw):
        if cw.name in ('cast', 'hit', 'happy', 'attack'):
            from mathutils import Quaternion
            for rec in cw._data.get('body', {}).values():
                rec['q'] = tuple(Quaternion().slerp(Quaternion(rec['q']), .32)); rec['s'] = (1., 1., 1.)
    clip_tweak(m, brace)
    pivot = np.array([0, -.300, .600])                                        # 头整个小一点点
    for p in m.parts:
        if p.name.split('.')[0] in ('head', 'jaw', 'mouth', 'eye', 'lid', 'face_hit', 'face_faint', 'helmet', 'brow', 'jowl', 'cheek', 'gem'):
            p.v = pivot + (np.asarray(p.v, float) - pivot) * .945
    gait(tex_dense(m, {'side*': 1.25, 'shoulder*': 1.25, 'head': 1.3, 'mouth': 1.4, 'jaw': 1., 'joint*': .5, 'body': 1.1}), .319, .089, wag=0)

    # 石靴不卷脚尖；前扑时脚掌跟着整体位移
    def flat(cw):
        if cw.name in ('attack', 'walk', 'run', 'happy'):
            for b in cw.info.legs:
                for fr, rec in cw._data.get(b, {}).items():
                    if cw.name in ('walk', 'run'): rec['q'] = (1., 0., 0., 0.)
                    elif cw.name == 'attack': cw.set(fr, b, loc=(0, 0, 0), rot=[], scale=1)
    return clip_tweak(m, flat)
