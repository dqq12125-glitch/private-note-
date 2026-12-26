# 彩带龙宝：细细的红色小龙宝宝，身子在地上盘一圈、尾尖翘起来，脖子立着；奶黄的嘴脸和肚皮（一道道黄腹纹），背上黄月牙纹，
# 一对棕色小角，脸两边三叉的红鳍（两节骨头，飞的时候张开扇）；会游、会飞、会滑翔。没有腿
import math
from types import SimpleNamespace
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mon35 import eye_art, own_eyes
from mons._mon34 import thin_decals
from mons._mon38 import trim_decals
from mons._mon40 import field, head_first
from mons._mon70b_plate import plate
from mons._mon70b_uv import flatten
from mons._swim44 import Coil, clips, ss, X, Y, Z, P as Pose

RED, DEEP, LIT = '#ee534e', '#c2343a', '#f97a68'
CREAM, CREAM2, YEL = '#fff1c6', '#ecc890', '#fbc62e'
LINE, HORN, HORNHI, HORNLO = '#52101a', '#bd7c4e', '#e0a878', '#8a5434'

def V_(u, d, z, r):
    """原画那个角度（转 32 度）里量的位置：u 往右、d 往里（按身高 1 量的，这只连角高 1.09），换成身上的坐标"""
    u, d, z, r = [q * 1.09 for q in (u, d, z, r)]
    return (.848 * u + .530 * d, -.530 * u + .848 * d, z, r)


# 脖子 S 形立着 → 前面着地 → 往左绕一圈（中间看得见洞）→ 从脖子后面穿到右边露一截 → 掉头贴着最后面回到左边 → 尾巴翘起来
BODY = [(0, -.110, .690, .084), (0, -.050, .590, .094), (0, -.042, .480, .102), (0, -.108, .356, .110), (0, -.185, .240, .115),
        V_(.060, -.215, .135, .112), V_(-.080, -.205, .102, .106), V_(-.250, -.140, .100, .102), V_(-.375, .010, .106, .098), V_(-.315, .165, .170, .091),
        V_(-.130, .225, .216, .089), V_(.085, .130, .185, .092), V_(.240, .066, .122, .096), V_(.365, .100, .098, .095), V_(.415, .210, .092, .092), V_(.360, .325, .089, .089),
        V_(.150, .385, .086, .086), V_(-.180, .335, .080, .080), V_(-.430, .190, .076, .076), V_(-.620, .070, .078, .072), V_(-.715, .030, .160, .062), V_(-.712, .020, .285, .052),
        V_(-.660, .020, .410, .042), V_(-.600, .020, .525, .031), V_(-.595, .020, .595, .021), V_(-.615, .020, .648, .007)]


class Own(Path):
    """身子叠着的地方，「最近的中线」会认成隔壁那一圈，花纹就画串了；
    表面上的点离自己那圈中线正好一个半径，照这个挑，再在那一小段里取最近"""

    def __init__(self, pts, n=220, tight=.74):
        super().__init__(pts, n=n)
        # 弯得比身子还急的地方里侧会打褶（拉直了露出黑缝）：把那几处的中线磨圆
        for _ in range(500):
            seg = np.linalg.norm(np.diff(self.C, axis=0), axis=1); self.s = np.concatenate([[0.], np.cumsum(seg)])
            T = unit(np.gradient(self.C, self.s, axis=0)); k = np.linalg.norm(np.gradient(T, self.s, axis=0), axis=1) * self.R
            if k.max() <= tight:
                break
            w = np.convolve((k > tight).astype(float), np.ones(9) / 9, 'same')[1:-1, None]
            self.C[1:-1] += .5 * w * ((self.C[:-2] + self.C[2:]) / 2 - self.C[1:-1])
        self.L = float(self.s[-1]); self.f = self.s / self.L; self.T = T

    def near(self, P):
        P = np.asarray(P, np.float32); n = len(self.C)
        r = np.atleast_1d(self.rad(self.f)).astype(np.float32); C = self.C.astype(np.float32)
        f, cen, T, dist = [np.zeros((len(P),) + k, np.float32) for k in ((), (3,), (3,), ())]
        for a in range(0, len(P), 20000):
            q = P[a:a + 20000]
            D = np.sqrt(np.maximum((q * q).sum(1)[:, None] - 2 * q @ C.T + (C * C).sum(1), 0))
            low = np.ones(D.shape, bool); low[:, 1:] &= D[:, 1:] <= D[:, :-1]; low[:, :-1] &= D[:, :-1] <= D[:, 1:]
            i = np.argmin(np.where(low, np.maximum(np.abs(D - r) - .014, 0) + .04 * D, 9.), 1)
            best = np.full(len(q), 9., np.float32); w = np.arange(len(q))
            for j in (np.clip(i - 1, 0, n - 2), np.clip(i, 0, n - 2)):
                E = C[j + 1] - C[j]; t = np.clip(((q - C[j]) * E).sum(1) / np.maximum((E * E).sum(1), 1e-12), 0, 1)
                c = C[j] + t[:, None] * E; d = np.linalg.norm(q - c, axis=1); k = d < best
                best[k] = d[k]; b = a + w[k]; tk = t[k][:, None]
                f[b] = self.f[j[k]] * (1 - t[k]) + self.f[j[k] + 1] * t[k]; cen[b] = c[k]; dist[b] = d[k]
                T[b] = unit(self.T[j[k]] * (1 - tk) + self.T[j[k] + 1] * tk)
        return f, cen, T, dist


def strip(part, segs, cuts, col0=0):
    """整根管子竖着剪开、摊成几条长布（part._flat）：自动展开会把叠着的几圈压到一起，花纹就碎了。
    segs = 一圈几个点；cuts = 在第几圈剪断；col0 = 沿哪一列剪开"""
    V = np.asarray(part.v, float); n = len(V) - 2; rows = n // segs
    if part.n is None:                                          # 先算好法线再剪，剪口才看不出来
        N = np.zeros_like(V)
        for f in part.f:
            for i in range(1, len(f) - 1):
                t = [int(f[0]), int(f[i]), int(f[i + 1])]; N[t] += np.cross(V[t[1]] - V[t[0]], V[t[2]] - V[t[0]])
        part.n = unit(N + 1e-12)
    C = V[:n].reshape(rows, segs, 3); mid = C.mean(1); rad = np.linalg.norm(C - mid[:, None], axis=2).mean(1)
    y = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(mid, axis=0), axis=1))])
    cuts = [0] + list(cuts) + [rows - 1]; key, src, flat, F = {}, [], [], []
    for f in part.f:
        f = [int(i) for i in f]; body = [i for i in f if i < n]; r0 = min(i // segs for i in body)
        k = max(j for j in range(len(cuts) - 1) if cuts[j] <= min(r0, rows - 2)); cs = [(i % segs - col0) % segs for i in body]; wrap = max(cs) - min(cs) > segs / 2
        g = []
        for i in f:
            r, c = (i // segs, (i % segs - col0) % segs) if i < n else ((0 if i == n else rows - 1), -1)
            if c == 0 and wrap:
                c = segs
            if (i, c, k) not in key:
                key[i, c, k] = len(src); src.append(i)
                x = 0. if c < 0 else (c - segs / 2) * 2 * math.pi * rad[r] / segs
                flat.append((x + 3. * k, y[r] - y[cuts[k]] + (0 if c >= 0 else (-.5 if r == 0 else .5) * rad[r])))
            g.append(key[i, c, k])
        F.append(g)
    src = np.array(src); part.v = V[src]; part.f = F
    for a in ('n', 'uv', 'prim', '_ao', 'line', 'glow'):
        x = getattr(part, a, None)
        if x is not None and np.ndim(x) and len(x) == len(V):
            setattr(part, a, np.asarray(x)[src])
    part.w = {b: np.asarray(x)[src] for b, x in part.w.items()}
    part._flat = np.array(flat)


class Ring(Coil):
    """和 Coil 一样，只是按转了多少度分节（弯得急的地方分得密），拉直时每个接头只转几十度"""

    def __init__(self, m, path, n, f0, c, belly=None):
        super().__init__(SimpleNamespace(bone=lambda *a, **k: None), path, n=n, f0=f0, belly=None)
        g = np.linspace(f0, 1, 800); T = path.tan(g)
        A = np.concatenate([[0], np.cumsum(np.arccos(np.clip((T[1:] * T[:-1]).sum(1), -1, 1)) + c * path.L * np.diff(g))])
        self.J = np.interp(A[-1] * np.arange(n + 1) / n, A, g); self.mid = (self.J[:-1] + self.J[1:]) / 2; self.P = np.atleast_2d(path.at(self.J))
        D = np.diff(self.P, axis=0); self.len = np.linalg.norm(D, axis=1); T = self.T0 = unit(D)
        self.yaw0, self.pit0 = np.arctan2(T[:, 0], T[:, 1]), np.arcsin(np.clip(T[:, 2], -1, 1))
        self.s, self.rad = (self.mid - self.f0) * path.L, np.atleast_1d(path.rad(self.mid))
        B = interp_keys(belly, self.mid)
        for i in range(self.n):
            t = T[i]; a, d = B[i] - t * (B[i] @ t), np.array((0, 0, -1.)) + t * t[2]
            a, d = unit(a), unit(d); self.roll[i] = math.atan2(float(np.cross(a, d) @ t), float(a @ d))
        self.roll[-2:] = self.roll[-3]                          # 尾巴梢没有肚皮，别拧
        for i, nm in enumerate(self.names):
            m.bone(nm, self.names[i - 1] if i else 'body', self.P[i], self.P[i + 1])


def build():
    m = Mon('ribbonlet', gait='slither', energy=1.05, ear_soft=.5, tail_wag=.5, habit='look', attack_style='lunge')
    p = Own(BODY)
    fz = lambda q: float(Path.near(p, np.array([q[:3]], np.float32))[0][0])
    fi = [fz(q) for q in BODY]                                             # 每个控制点在整根身子的几成
    out = lambda u, d, dn: tuple(np.array(V_(u, d, 0, 0))[:3] + (0, 0, -dn))
    dirs = [(0, (0, -1, 0)), (fi[2], (0, -1, -.05)), (fi[4], (0, -1, -.40)), (fi[5], out(.05, -.75, .75)), (fi[6], out(-.10, -.55, 1)), (fi[7], out(-.35, -.40, 1)),
            (fi[8], out(-.5, 0, 1)), (fi[9], out(-.3, .2, 1)), (fi[10], out(0, .2, 1)), (fi[11], out(.1, -.2, 1)), (fi[12], out(.1, -.4, 1)), (fi[13], out(.4, -.3, 1)), (fi[14], out(.5, .1, 1)), (fi[15], out(.3, .4, 1)),
            (fi[17], out(0, .4, 1)), (fi[19], out(-.2, -.35, 1)), (fi[20], out(-.9, .2, .6)), (fi[21], out(-.8, .6, 0)), (1, out(-.8, .6, 0))]
    # 肚皮朝向磨顺：去掉顺着身子的那一份，前后几点匀一匀，红白交界才不起小疙瘩
    q = np.linspace(0, 1, 90); D = np.array([np.array([np.interp(f, [k for k, _ in dirs], [v[j] for _, v in dirs]) for j in range(3)]) for f in q]); T = p.tan(q)
    for _ in range(4):
        D = unit(D - T * (D * T).sum(1)[:, None]); D[1:-1] = (D[:-2] + D[1:-1] + D[2:]) / 3
    dirs = [(float(f), tuple(d)) for f, d in zip(q, D)]
    m.bone('body', None, (0, -.170, .130), (0, -.175, .235))
    m.bone('spine2', 'body', (0, -.175, .235), (0, -.095, .355))
    m.bone('neck', 'spine2', (0, -.095, .355), (0, -.055, .480))
    m.bone('head', 'neck', (0, -.055, .480), (0, -.120, .880))
    f0 = fi[5] + .012
    coil = Ring(m, p, 10, f0, .5, belly=dirs)
    # 一整根管子：脖子和盘圈没有接缝；弯得急的地方圈密一点
    g = np.linspace(0, 1, 500); T = p.tan(g); k = np.concatenate([[0], np.cumsum(np.arccos(np.clip((T[1:] * T[:-1]).sum(1), -1, 1)) + 1.6 * p.L * np.diff(g))])
    SEG, RINGS = 12, 70
    fs = np.interp(np.linspace(0, k[-1], RINGS), k, g)
    V, F, UV = _tube_mesh(p.at(fs), list(p.rad(fs)), segs=SEG, samples=RINGS, round_cap=.5)
    bellies = [fz(q) for q in ((0, -.055, .505), (0, -.075, .400), (0, -.140, .290), (0, -.190, .195), V_(.040, -.205, .115, 0))] + \
              [(fz(V_(*q, 0)), .8, .8) for q in ((-.170, -.180, .100), (-.340, -.040, .105), (.385, .200, .095), (.05, .405, .086), (-.250, .335, .08), (-.540, .215, .08))]
    opp = [(f, tuple(-np.asarray(d, float))) for f, d in dirs]
    mz = lambda u, d, z, *a: (fz(V_(u, d, z, 0)),) + a
    moons = [mz(-.130, -.195, .100, -20, 66, 1.), mz(-.270, -.125, .100, -30, 74, 1.25), mz(-.372, -.010, .106, -46, 62, 1.35), mz(-.360, .100, .138, -56, 54, 1.25), mz(-.265, .195, .190, -50, 46, 1.),
             mz(-.140, .230, .216, -46, 46, .9), mz(.215, .072, .128, -50, 46, 1.), mz(.350, .092, .098, -50, 46, 1.), mz(.415, .210, .093, -56, 50, 1.1), mz(.280, .360, .088, -56, 50, 1.1),
             mz(.000, .390, .083, -56, 50, 1.05), mz(-.180, .365, .080, -56, 50, 1.), mz(-.350, .300, .078, -60, 60, .95), mz(-.520, .225, .080, -60, 60, .95), mz(-.665, .162, .096, -66, 66, .85), mz(-.750, .134, .160, -70, 70, .8), mz(-.770, .122, .255, -70, 70, .7), mz(-.745, .118, .345, -66, 66, .6)]
    side = [(fz((0, -.056, .520)), .62), (fz((0, -.075, .400)), .70)]        # 脖子两侧红边上的小黄尖
    skin = Skin(RED,
                tube_belly(CREAM2, p, dirs, width=[(0, 62), (fi[4], 66), (fi[6], 50), (fi[18], 46), (fi[19], 40), (fi[20], 0), (1, 0)], edge=LINE, edge_w=.0055, f1=fi[19] + .02, fade=.018),
                tube_belly(CREAM, p, dirs, width=[(0, 55), (fi[4], 58), (fi[6], 32), (fi[18], 30), (fi[19], 24), (fi[20], 0), (1, 0)], f1=fi[19] + .02, fade=.018),
                tube_bands(YEL, p, bellies, opp, w=.0105, reach=56, power=.9, bend=-.030),
                tube_crescents(YEL, p, [q if len(q) == 4 else q for q in moons], dirs, w=.062, span=(-56., 56.), power=1.0, var=.14, seed=5, bend=.024),
                tube_crescents(YEL, p, [(f, a, b, w) for f, w in side for a, b in ((-104, -62), (62, 104))], dirs, w=.042, power=.8, var=.05, seed=2, bend=.0),
                shade=.16)
    body = _wrap_part('body', V, F, UV, skin, bone='body')
    # 骨头按弧长分：上头是脑袋、脖子、胸，下面盘着的一圈一节接一节；交接的地方分得宽，弯了不撕口子
    # 身子叠在一起的地方，按「最近的中线」会认成隔壁那一圈；所以按管子的第几圈算，只在自己那一小段里找最近
    V = np.asarray(V, float); n0 = (len(V) - 2 - SEG * RINGS) / 2                 # 最后两个点是两头的顶
    gs = np.linspace(0, 1, 800); G = p.at(gs)
    own = np.interp(np.arange(len(V)), n0 + SEG * np.arange(RINGS) + (SEG - 1) / 2, fs); own[-2:] = 0, 1
    vf = np.array([gs[np.argmin(((G - v) ** 2).sum(1) + 9. * (np.abs(gs - o) > .03))] for v, o in zip(V, own)])
    bv = np.asarray(body.v, float)
    ix = np.array([np.argmin(((V - q) ** 2).sum(1)) for q in bv])
    pf = vf[ix]
    a, b, d = [smoothstep(k - w, k + w, pf) for k, w in ((fz((0, -.058, .540)), .022), (fz((0, -.070, .415)), .026), (fz((0, -.150, .270)), .045))]
    w = coil.blend(pf, root_soft=.050)
    W = {'head': 1 - a, 'neck': a - b, 'spine2': b - d, 'body': w['body'] * d, **{k: w[k] * d for k in coil.names}}
    body.w = {k: v.astype(np.float32) for k, v in W.items() if v.max() > .002}
    body.bone = None
    strip(body, SEG, (18, 33, 46, 59))

    # 头
    h = Clay(k=.040)
    h.ell((0, -.118, .752), (.142, .124, .132), bone='head', name='skull')
    h.ell((0, -.156, .672), (.156, .100, .082), bone='head', name='cheek', k=.050)
    h.ell((0, -.266, .668), (.084, .086, .056), bone='head', k=.036, name='muzzle')
    h.ell((0, -.212, .620), (.096, .085, .046), bone='head', k=.036, name='jaw')

    def cream(x, y, z, n):
        edge = .712 + .030 * np.exp(-((np.abs(x) - .115) / .045) ** 2) + .042 * np.exp(-(x / .062) ** 2)
        return np.maximum(z - edge, y + .070)
    head = h.build('head', Skin(RED,
                   field(CREAM2, lambda x, y, z, n: cream(x, y, z, n) - .007),
                   field(CREAM, cream),
                   field(CREAM, lambda x, y, z, n: (np.sqrt(((np.abs(x) - .092) / .068) ** 2 + ((y + .215) / .125) ** 2 + ((z - .780) / .082) ** 2) - 1) * .060),
                   field(RED, lambda x, y, z, n: np.maximum(np.maximum(np.abs(x) - .036 - .30 * np.maximum(z - .752, 0), .752 + 6. * x * x - z), y + .05)),
                   strokes(DEEP, [[(.052, -.222, .866), (.084, -.212, .880), (.116, -.190, .874)]], w=.011, depth=.06),
                   shade=.14), tris=760, voxel=.0066, face=False)
    flatten(head)
    m.add(head)
    m.add(body)
    head_first(m, head)

    EYE = (0, -.250, .755)
    face(m, head, style='bead', at=EYE, size=(.044, .061), gap=.087, iris=LINE, pupil=LINE, rim=LINE, mouth=None, cheek=None, brow=None, nose=None, skin_col=CREAM)
    own_eyes(m, head, EYE, .087, (.062, .086), offset=.0030, draw=lambda cv, sd: eye_art(
        cv, sd, .0262, .0375, sclera='#3f0d16', ink='#3f0d16', iris='#54161f', ir=(.0205, .0300), pupil='#3a0a12', pr=(.0185, .0245), look=(0, -.0015),
        hl=((-.28, .42, .34, .28), (.34, -.34, .14, .10)), rim=.0038))
    m.add(face_draw(head, (0, -.36, .630), [
        ('fill', [(-.064, .020), (-.030, .006), (0, .002), (.030, .006), (.064, .020), (.046, -.022), (.022, -.040), (0, -.044), (-.022, -.040), (-.046, -.022)], '#7a1a24'),
        ('fill', [(-.034, -.026), (0, -.014), (.034, -.026), (.018, -.040), (0, -.042), (-.018, -.040)], '#f07c7c'),
        ('line', [(-.092, .040), (-.066, .020), (-.030, .006), (0, .002), (.030, .006), (.066, .020), (.092, .040)], .0060, LINE, .25),
        ('oval', (-.030, .062, .0090, .0055), LINE), ('oval', (.030, .062, .0090, .0055), LINE)], n=9, offset=.0040))

    # 小角：棕色，往外弯再往上挑
    hp = [(.066, -.110, .850), (.110, -.070, .900), (.150, -.022, .926), (.150, -.012, .982)]
    m.add(strip_decal(_wrap_part('horn.L', *_tube_mesh(hp, [.038, .032, .024, .004], segs=7, samples=8, round_cap=.3),
                                 Skin(HORN, gradient(HORNLO, axis=(0, 0, -1), lo=-.90, hi=-.85),
                                      strokes(HORNHI, [[(.098, -.106, .895), (.132, -.062, .921), (.150, -.038, .960)]], w=.010, depth=.05, both=True), shade=.2),
                                 bone='head'), bins=8), both=True)
    C0, K = np.array([0, -.085, .615]), 1.25
    for q in m.parts:
        if q is not body:
            q.v = C0 + (np.asarray(q.v) - C0) * K + np.array([0, .004, .014])
    for b, (par, h0, h1) in list(m.bones.items()):               # 眼皮、挤眼、晕眼的骨头跟着一起放大，弹出来才盖得住眼睛
        if b.startswith(('lid.', 'prop.')):
            m.bones[b] = (par,) + tuple(tuple(C0 + (np.asarray(h) - C0) * K + np.array([0, .004, .014])) for h in (h0, h1))
    # 脸两边的鳍：三片光溜溜的尖叶子，上面两片长、底下一片短，往后上方撩；两节骨头，飞的时候张开扇
    o = [(x * 1.12, y * 1.12) + tuple(c) for x, y, *c in ((-.050, -.050), (-.072, .018), (-.110, .070), (-.142, .112, 1), (-.090, .120), (-.050, .098), (-.036, .070, 1),
         (-.044, .114), (-.046, .160, 1), (-.004, .132), (.014, .094), (.018, .058, 1), (.040, .084), (.054, .116, 1), (.074, .064), (.062, .004), (.044, -.050))]
    e = Puff(o, at=(.166, -.080, .728), dir=(.82, .55, .16), face=(.52, -.85, 0), thick=.024, rim=.008, puff_w=.034, cup=.012)
    m.bone('wing.L', 'head', e.at(0, 0), e.at(0, .055), both=True)
    m.bone('fin.L', 'wing.L', e.at(0, .055), e.at(0, .14), both=True)
    leaf = [e.fill(LIT, [(x * 1.12, y * 1.12) + tuple(c) for x, y, *c in q]) for q in ([(-.052, .024), (-.096, .080), (-.122, .098, 1), (-.086, .098), (-.048, .066)], [(-.020, .060), (-.030, .110), (-.040, .132, 1), (-.012, .108), (.004, .070)], [(.034, .044), (.042, .086, 1), (.054, .050)])]
    q = plate(m, e, 'wing.L', Skin(RED, *leaf, shade=.10), 'wing.L', tol=.0022, inner=.040, dense=.9, fill=True, extra=[(-.080, .066), (-.110, .094), (-.034, .080), (-.036, .112), (.036, .052), (.044, .076), (-.030, .010), (.024, .010)])
    t = smoothstep(.015, .080, np.asarray(e.local(q.v)[1], float)).astype(np.float32)
    q.w = {'wing.L': 1 - t, 'fin.L': t}; q.bone = None
    r = q.mirrored(); r._flat = q._flat; m.add(r)
    tex_dense(m, {'body': 1.15, 'head': 1.8, 'horn*': .7, 'wing*': .8}); thin_decals(m, ('lid',)); trim_decals(m, ('eye',))

    # ---- 动作 ----
    total = float(coil.s[-1])
    soft = lambda s: ss(s / total * 1.7)

    def shape(p, ph, amp, q=1., vert=0., turns=1.0, lift=0.):
        k = 2 * math.pi * turns / total
        yaw = lambda s: math.radians(amp) * soft(s) * math.sin(ph - s * k * 1.3)
        z = lambda s, r: max(r, .02) + vert * soft(s) * math.sin(ph - s * k * 1.3 + 1.4) + .10 * ss((s - total + .30) / .30) + lift * soft(s)
        coil.pose(p, yaw, z, q)

    def neck(p, lean, nod):
        p('spine2', (X, lean * .75 + nod))
        p('neck', (X, lean * .55))
        p('head', (X, -lean * 1.28 - nod))

    def wings(p, up, spread):
        for k, sg in (('L', 1), ('R', -1)):
            p('wing.' + k, (Z, -sg * spread), (Y, -sg * up))
            p('fin.' + k, (Z, -sg * spread * .4), (Y, -sg * up * .8))

    def swim(p, u):
        t = 2 * math.pi * u
        shape(p, t, 42)
        neck(p, 16, 3 * math.sin(2 * t))
        wings(p, 8 * math.sin(2 * t), -16)

    def fly(p, u):
        t = 2 * math.pi * u
        shape(p, t, 30, vert=.15)
        neck(p, 26, 3 * math.sin(t))
        wings(p, 8 + 40 * math.sin(2 * t), 18)

    def glide(p, u):
        t = 2 * math.pi * u
        shape(p, t, 18, vert=.075, turns=.8)
        neck(p, 24, 1.5 * math.sin(t))
        wings(p, 14 + 7 * math.sin(2 * t), 20)

    coil_anim(m, pegs=coil.names[-2:], side=1, drop=(62., 30., 6.), weights=(.36, .40, .24), ripple=.024, twist=.30)
    def still(cw):
        """盘着的时候，出招、挨打只有脖子和尾巴梢动，盘圈本来就不动，那几节不存"""
        keep = {'idle': 3, 'walk': 0, 'run': 0}.get(cw.name, 2)
        for b in coil.names[:len(coil.names) - keep]:
            cw._data.pop(b, None)
        if keep == 0:
            # 走、跑：贴着地左右扭，一节接一节往后传；只绕竖轴转，哪一节都不会扎进地里
            amp, ks = (6., np.linspace(0, 1, 7)) if cw.name == 'walk' else (9., np.linspace(0, 1, 7))
            for i, b in enumerate(coil.names):
                val = amp * (.6 + .08 * i) * np.sin(2 * math.pi * ks - i * 1.15)
                for f in range(1, cw.span + 2):
                    Pose(cw, f)(b, (Z, float(np.interp((f - 1) / cw.span, ks, val))))
    return clips(m, {'swim': (36, True, 6, swim, lambda u: .0),
                     'fly': (30, True, 6, fly, lambda u: .26 + .03 * math.sin(2 * math.pi * u)),
                     'glide': (48, True, 4, glide, lambda u: .26 + .018 * math.sin(2 * math.pi * u))}, fix=still)
