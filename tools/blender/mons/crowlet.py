# 小黑鸦：大圆脑袋配灰色心形脸，翻向脑后的冠羽，收着的两节翅膀（能全张开），左翅扣着一只小金锁
# 这个文件里的 aim / extra / bird_flight 是这一批（夜幕鸦、露仙子、暮岩龙、彩带舞龙）共用的
import math
from kit import *
from kit.anim import _ClipWriter
from kit.paint import _sd_poly2d
from kit.parts import _tube_mesh, _wrap_part

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


def aim(y0, z0, y1, z1):
    """把（沿长度 y0、朝向 z0）这个静止姿势转到（y1、z1）要绕哪根轴转多少弧度"""
    from mathutils import Matrix, Vector

    def frame(y, z):
        y = Vector(y).normalized(); z = Vector(z)
        z = (z - y * z.dot(y)).normalized()
        return Matrix((y.cross(z), y, z)).transposed()
    ax, ang = (frame(y1, z1) @ frame(y0, z0).transposed()).to_quaternion().to_axis_angle()
    return (tuple(ax), float(ang))


def mir(rot):
    """左边的转动镜像到右边"""
    (x, y, z), a = rot
    return ((x, -y, -z), a)


def extra(m, table, fix=None):
    """另外的动作：table = {名字: (帧数, 循环吗, fn(turn, u))}，u 是 0..1；fix(cw) 改标准动作"""
    def hook(cw):
        if fix and cw.name not in table:
            fix(cw)
        if cw.name != 'happy':
            return
        for name, (span, loop, fn) in table.items():
            a = _ClipWriter(cw.info, name, span, loop=loop)
            for f in range(1, span + 2):
                def turn(b, *rots, loc=None, scale=None):
                    rr = [r if isinstance(r[1], float) and len(r) == 2 else r for r in rots]
                    a.set(f, b, rot=rr or None, loc=loc, scale=scale)
                fn(turn, (f - 1) / span)
            a.commit()
    return clip_tweak(m, hook)


def deg(axis, d):
    return (axis, float(math.radians(d)))


def calm_wings(cw, open_rot=None):
    """地上的动作：翅膀外节不单独甩，内节只留一点点起伏（收好的翅膀不许扇进身子里）；
    出招、放招、高兴的时候照飞的那条路把翅膀张开（kit 自带的摆法会把收着的翅膀整片甩进身子里，看着像没有翅膀）"""
    if open_rot is not None and cw.name in ('attack', 'cast', 'happy'):
        up = lambda a, b, u: float(smoothstep(a, b, u))
        for f in range(1, cw.span + 2):
            u = (f - 1) / cw.span
            if cw.name == 'attack':                       # 先张开往上提，扑出去的时候往下一拍，再收
                k, flap = up(0, .28, u) * (1 - up(.70, .97, u)), 26 * up(.05, .30, u) - 48 * up(.36, .50, u) + 22 * up(.60, .9, u)
            elif cw.name == 'cast':                       # 蓄力半张，放出去时全张开
                k, flap = (.55 * up(0, .25, u) + .45 * up(.36, .50, u)) * (1 - up(.74, .98, u)), 24 * up(.34, .50, u) * (1 - up(.70, .95, u))
            else:                                         # 高兴：张开扑腾几下
                k, flap = .9 * up(0, .16, u) * (1 - up(.82, .99, u)), 24 * math.sin(2 * math.pi * 4 * u) * up(0, .12, u) * (1 - up(.8, .98, u))
            for s, b in ((1, 'L'), (-1, 'R')):
                ax, ang = open_rot if s > 0 else mir(open_rot)
                cw.set(f, 'wing.' + b, rot=[(ax, ang * k), deg(Y, -s * flap)], scale=1 + .22 * k if cw.name == 'attack' else None)
                cw.set(f, 'wing.tip' + b, rot=[])
        return
    for f in range(1, cw.span + 2):
        for k in 'LR':
            cw.set(f, 'wing.tip' + k, rot=[])
            if cw.name in ('idle', 'walk', 'run', 'hit', 'faint'):
                s = 1 if k == 'L' else -1
                lift = 5 * math.sin(2 * math.pi * (f - 1) / cw.span * (2 if cw.name == 'run' else 1)) if cw.name != 'faint' else 0
                cw.set(f, 'wing.' + k, rot=[deg(Y, -s * abs(lift))])


def bird_flight(m, open_rot, *, span=24, pitch=34, scale=1.35, legs=('leg.L', 'leg.R'), tail='tail1', tail_deg=28,
                amp=34, hover=.22, more=None, fix=calm_wings):
    """飞和滑翔：open_rot 是左翅从收着转到全张开的那一下"""
    def clip(flap):
        def fn(turn, u):
            t = 2 * math.pi * u
            a = amp * math.sin(t) if flap else 2.0 * math.sin(t)
            turn('root', loc=(0, 0, hover + (.035 if flap else .012) * math.cos(t)))
            turn('body', deg(X, pitch + (3 * math.cos(t) if flap else 0)))
            turn('head', deg(X, -pitch * .82))
            turn(tail, deg(X, -tail_deg + (6 if flap else 2) * math.sin(t - 1)))
            for s, k in ((1, 'L'), (-1, 'R')):
                r = open_rot if s > 0 else mir(open_rot)
                # 翅膀挂在身子上，先把身子的前倾抵掉一部分，翼面才是平的
                turn('wing.' + k, r, deg(X, -pitch * .7), deg(Y, -s * (a + (4 if flap else 7))), scale=scale)
                w2 = (amp * .55 * math.sin(t - .9)) if flap else 3 * math.sin(t - .9)
                rm = r
                axis = _unrot(rm, Y)
                turn('wing.tip' + k, (axis, float(math.radians(-s * w2))))
            for leg in legs:
                turn(leg, deg(X, pitch + 26))
            if more:
                more(turn, t, flap)
        return fn
    return extra(m, {'fly': (span, True, clip(True)), 'glide': (36, True, clip(False))},
                 fix=(lambda cw: calm_wings(cw, open_rot)) if fix is calm_wings else fix)


def _unrot(rot, v):
    """世界方向 v 在父骨头转过 rot 以后，对应静止姿势里的哪个方向"""
    from mathutils import Quaternion, Vector
    ax, a = rot
    q = Quaternion(Vector(ax), a)
    return tuple(q.inverted() @ Vector(v))


class Wing:
    """贴着身子的羽翼：先按剪影做一片，再整片往身上贴（s 是翅面中线离剪影平面多远），越往羽尖越薄"""
    def __init__(self, body, root, tip, face, width, thick, sink=.35):
        root, tip = np.asarray(root, float), np.asarray(tip, float)
        d = tip - root
        self.L = L = float(np.linalg.norm(d))
        self.W = W = width
        # x 正的一侧是翅膀的后缘（飞羽的缺口在这一侧和翅尖）；肩头圆
        pts = [(-W * .10, -.062), (-W * .62, -.022), (-W * .93, L * .13), (-W * .98, L * .32), (-W * .74, L * .62),
               (-W * .40, L * .86), (-W * .06, L * 1.02, 1), (W * .15, L * .84, 1), (W * .50, L * .93, 1), (W * .56, L * .71, 1),
               (W * .90, L * .76, 1), (W * .86, L * .52, 1), (W * 1.12, L * .52, 1), (W * .98, L * .24), (W * .62, -.012),
               (W * .25, -.058)]
        self.p = Puff(pts, at=tuple(root), dir=tuple(d), face=face, thick=thick, rim=.012)
        self.fit(body, sink)

    def fit(self, body, sink):
        """在翅面上撒一片点，量身子表面离剪影平面多远；s() 在这些点之间圆滑地走（近处的点说了算）"""
        L, W = self.L, self.W
        clay = body._clay
        n = self.p.M[:, 2]
        A, b = [], []
        for y in np.linspace(-.075, L * 1.02, 16):
            for x in np.linspace(-W * 1.15, W * 1.25, 12):
                o = np.asarray(self.p.at(x, y))
                q, _ = clay.ray(o + n * .4, -n, max_dist=.56)
                h = -.085 if q is None else max(float((np.asarray(q) - o) @ n), -.085)
                A.append((x, y)); b.append(h)
        self.A, self.b = np.array(A), np.array(b)
        self.off = self.p.half * (1 - sink)

    def s(self, x, y):
        X = np.stack(np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)), -1)
        shape = X.shape[:-1]
        X = X.reshape(-1, 2)
        d2 = ((X[:, None] - self.A[None]) ** 2).sum(-1)
        w = np.exp(-d2 / (2 * .034 ** 2)) + 1e-9
        r = (w * self.b).sum(1) / w.sum(1) + self.off
        return r.reshape(shape) if shape else float(r[0])

    def thin(self, y):
        """越往羽尖越薄；肩头那一圈也收薄，好埋进身子"""
        u = np.asarray(y, float) / self.L
        return (1 - .56 * smoothstep(.35, .95, u)) * (.6 + .4 * smoothstep(-.12, .12, u))

    def at(self, x, y, z=0.):
        return self.p.at(x, y, float(self.s(x, y)) + z)

    def half(self, x, y):
        """这一点翅膀的半厚"""
        s = float(_sd_poly2d(np.array([x], np.float32), np.array([y], np.float32), self.p.poly)[0])
        t = min(max(-s / self.p.puff_w, 0), 1)
        return (self.p.rim + (self.p.half - self.p.rim) * math.sqrt(1 - (1 - t) ** 2)) * float(self.thin(y))

    def normal(self, x, y):
        e = .004
        a = np.subtract(self.at(x + e, y), self.at(x - e, y)); b = np.subtract(self.at(x, y + e), self.at(x, y - e))
        n = unit(np.cross(a, b))
        return n if n @ self.p.M[:, 2] > 0 else -n

    def part(self, name, skin, bone, tris):
        p = self.p.part(name, skin, bone=bone, tris=tris)
        x, y, z = (np.asarray(q, float) for q in self.p.local(p.v))
        e = 1e-3
        k = self.thin(y)
        sx = (self.s(x + e, y) - self.s(x - e, y)) / (2 * e)
        sy = (self.s(x, y + e) - self.s(x, y - e)) / (2 * e) + z * (self.thin(y + e) - self.thin(y - e)) / (2 * e)
        nl = np.asarray(p.n, float) @ self.p.M
        nz = nl[:, 2] / k
        p.n = unit(np.stack([nl[:, 0] - sx * nz, nl[:, 1] - sy * nz, nz], 1)) @ self.p.M.T
        p.v = p.v + (self.s(x, y) + z * (k - 1))[:, None] * self.p.M[:, 2]
        return p

    def weigh(self, p, wrist, soft=.14):
        """按沿翅膀的位置分给内节、外节"""
        y = np.asarray(self.p.local(p.v)[1], float)
        f = smoothstep(wrist - soft, wrist + soft, y / self.L)
        p.w = {'wing.L': (1 - f).astype(np.float32), 'wing.tipL': f.astype(np.float32)}
        return p


def feathered_wing(m, body, root, tip, face, *, width=.135, thick=.046, col, edge, line, tipcol=None, wrist=.42, tris=330):
    """两节羽翼：从肩 root 到翅尖 tip，face 是外面朝哪；贴着身子，翅尖是一排分开的飞羽。返回 Wing"""
    w = Wing(body, root, tip, face, width, thick)
    q, L, W = w.p, w.L, w.W
    layers = [q.edge(edge, .010)]
    if tipcol:
        for poly in ([(-W * .56, L * .88), (-W * .02, L * 1.1), (W * .14, L * .8), (-W * .10, L * .76)],
                     [(W * .16, L * .74), (W * .56, L * 1.0), (W * .56, L * .66), (W * .34, L * .62)],
                     [(W * .56, L * .6), (W * .98, L * .84), (W * .92, L * .47), (W * .68, L * .46)],
                     [(W * .84, L * .4), (W * 1.24, L * .58), (W * 1.1, L * .24), (W * .86, L * .28)]):
            layers.append(q.fill(tipcol, poly))
    # 飞羽之间的缝，和一道扇贝边（肩上的短羽盖住长羽的地方）
    layers += [q.line(line, [(W * .15, L * .84), (W * .02, L * .70), (-W * .06, L * .60)], .007),
               q.line(line, [(W * .56, L * .71), (W * .44, L * .60), (W * .36, L * .53)], .007),
               q.line(line, [(W * .86, L * .52), (W * .80, L * .46), (W * .76, L * .43)], .006)]
    for a, b, c in (((-W * .93, L * .40), (-W * .60, L * .535), (-W * .27, L * .455)),
                    ((-W * .27, L * .455), (W * .05, L * .56), (W * .36, L * .42)),
                    ((W * .36, L * .42), (W * .70, L * .47), (W * .98, L * .29))):
        layers.append(q.line(line, [a, b, c], .006, taper=False))
    m.bone('wing.L', 'body', w.at(0, 0), w.at(0, L * wrist), both=True)
    m.bone('wing.tipL', 'wing.L', w.at(0, L * wrist), w.at(0, L))
    m.bone('wing.tipR', 'wing.R', mirror(w.at(0, L * wrist)), mirror(w.at(0, L)))
    p = w.part('wing.L', Skin(col, *layers), 'wing.L', tris)
    w.weigh(p, wrist)
    melt(p, body, reach=.05, until=.22)
    add_lr(m, p)
    w.wrist = wrist
    return w


def bird_base(m):
    m.bone('body', None, (0, .05, .22), (0, -.035, .57))
    m.bone('head', 'body', (0, -.035, .57), (0, -.09, .95))
    m.bone('leg.L', None, (.115, .01, .23), (.13, -.03, 0), both=True)
    m.bone('toe.L', 'leg.L', (.13, -.03, 0), (.135, -.16, 0), both=True)


def plump(c, w=.275, d=.285, h=.245, head=(.245, .225, .232), hz=.745, hy=-.075, k=.09):
    """胖胖的小鸟身子：胸往前挺、屁股往后上方翘（身子前倾），脖子几乎不收腰"""
    c.ell((0, .005, .405), (w, d, h), rot=(9, 0, 0), bone='body', name='torso')
    c.ell((0, .155, .385), (w * .76, d * .80, h * .74), rot=(16, 0, 0), bone='body', name='rump')
    c.ell((0, hy, hz), head, bone='head', k=k, name='head')
    c.ell((.118, .02, .22), (.092, .105, .10), bone='leg.L', both=True, k=.03, name='thigh.L')


def bird_beak(at, dir, length, w, h, hook, up_col, low_col, line, nostril=True, tris=170):
    """尖嘴：上喙有一道往下弯的脊、真的收成尖，下喙短一点，两半之间一道深色的嘴缝，两个小鼻孔"""
    at = np.asarray(at, float)
    d = unit(dir)
    side = unit(np.cross(d, (0, 0, 1)))
    up = unit(np.cross(side, d))
    c = Clay(k=.004)
    drop = h * hook
    P = [at + up * h * .10, at + d * length * .42 + up * h * .20, at + d * length * .78 - up * drop * .35,
         at + d * length * 1.0 - up * (drop + h * .10)]
    c.tube(P, r=[h * .86, h * .66, h * .34, .004], ry=[w, w * .74, w * .36, .0035], up=up, bone='head', name='upper')
    a2 = at - up * h * .52
    c.tube([a2, a2 + d * length * .36 - up * h * .02, a2 + d * length * .70 + up * h * .10], r=[h * .44, h * .34, .005],
           ry=[w * .84, w * .60, .005], up=up, bone='head', k=.002, name='lower')
    iu, il = c.prim_id('upper'), c.prim_id('lower')

    def seam(ctx, cur):
        P_ = ctx.pos.astype(np.float32)
        du, dl = c.prims[iu].eval_fn(P_), c.prims[il].eval_fn(P_)
        m_ = aa_line(np.abs(du - dl), .0034) * (du < .012) * (dl < .012)
        return mix(cur, line, m_[:, None]).astype(np.float32)
    layers = [prim_color((il,), low_col), seam]
    if nostril:
        q = at + d * length * .30 + up * h * .72
        layers.append(spots(line, [tuple(q + side * w * .42) + (.0065,), tuple(q - side * w * .42) + (.0065,)],
                            stretch=(1., 1.7, 1.3), both=False))
    p = c.build('beak', Skin(up_col, *layers), tris=tris, voxel=.0045, face=False)
    p.bone, p.w = 'head', None
    p.line = .55
    return one_island(p, ang=50)


def aa_line(d, w, soft=.0016):
    return 1 - smoothstep(w - soft, w + soft, d)


def tuft(m, at, h, lean, wide, thick, roll, skin, bone, name, tris, base=.05, hooks=(), blunt=False,
         yaw=0., fat=1.):
    """一绺冠羽：根在 at，往上 h、往后倒 lean；roll 往旁边歪几度（正 = 往 +X）；hooks 是后缘多出来的小尖；
    yaw 让这一绺绕自己的杆转一点（尖往外掠，从正面看也有宽度）；fat 根部多厚几成"""
    a = math.radians(roll)
    d = (math.sin(a), 0, math.cos(a))
    f = np.array((-math.cos(a), 0, math.sin(a)))
    b = math.radians(yaw)
    f = tuple(f * math.cos(b) + np.array((0, 1, 0)) * math.sin(b))
    pts = [(-wide, -base), (-wide * .86, h * .30), (-wide * .10 + lean * .18, h * .72)] + \
          ([(lean * .80, h * .98), (lean, h * .93), (lean * .86, h * .80)] if blunt else [(lean, h, 1)]) + list(hooks) + \
          [(wide * .95 + lean * .10, h * .30), (wide, -base)]
    q = Puff(pts, at=at, dir=d, face=f, thick=thick, rim=min(.011, thick * .24))
    if np.asarray(q.at(.1, 0))[1] < q.at(0, 0)[1]:            # 剪影的 x 正方向要朝背后
        q = Puff(pts, at=at, dir=d, face=tuple(-np.array(f)), thick=thick, rim=min(.011, thick * .24))
    p = q.part(name, skin(q) if callable(skin) else skin, bone=bone, tris=tris)
    # 越往尖越薄
    x, y, z = q.local(p.v)
    k = fat - (fat - .38) * smoothstep(.05, 1., np.asarray(y) / h)
    p.v = p.v + (z * (k - 1))[:, None] * q.M[:, 2]
    p.n = None
    m.add(p)
    return q


def lock_band(m, w, at, gold, dark):
    """贴着羽毛绕翅膀一圈的细金链，朝外那面挂一只小锁；整套跟着翅膀外节走"""
    L, W = w.L, w.W
    slant = -.30                                                # 链子斜着搭在翅膀上
    yy = lambda x: L * at + x * slant
    sd = lambda x: float(_sd_poly2d(np.array([x], np.float32), np.array([yy(x)], np.float32), w.p.poly)[0])
    xs = np.linspace(-W * 1.3, W * 1.3, 261)
    ins = [x for x in xs if sd(x) < -.004]
    x0, x1 = min(ins), max(ins)
    ring = []
    n = 9
    for i in range(n):                                           # 外面一道：垂成两个小弯
        x = x0 + (x1 - x0) * i / (n - 1)
        y = yy(x) + .010 * math.sin(math.pi * 2 * i / (n - 1)) ** 2
        ring.append(w.at(x, y, w.half(x, y) + .006))
    ring.append(w.at(x1 + .010, yy(x1), 0))
    for i in range(4):                                           # 里面一道
        x = x1 + (x0 - x1) * i / 3
        ring.append(w.at(x, yy(x), -(w.half(x, yy(x)) + .005)))
    ring.append(w.at(x0 - .010, yy(x0), 0))
    ring.append(ring[0])
    band = _wrap_part('band', *_tube_mesh(ring, [.0125] * len(ring), segs=5, samples=26, round_cap=0), Skin(gold),
                      bone='wing.tipL', line=.7)
    m.add(strip_decal(band))
    xc = x0 + (x1 - x0) * .50
    yc = yy(xc)
    n_ = w.normal(xc, yc)
    u = unit(np.cross((0, 0, 1), n_)); v = np.cross(n_, u)
    c = np.asarray(w.at(xc, yc, w.half(xc, yc))) + n_ * .012 - v * .022
    box = [c + u * sx * .031 + v * sz * .025 + n_ * sn * .013 for sx in (-1, 1) for sz in (-1, 1) for sn in (-1, 1)]
    hole = [c + n_ * .0135 + u * sx * .005 + v * sz * .013 + n_ * sn * .003 for sx in (-1, 1) for sz in (-1, 1) for sn in (-1, 1)]
    m.add(flat_part('padlock', [box], gold, hi='#ffe68a', lo='#b9802c', bone='wing.tipL', sharp=30, line=.8))
    m.add(flat_part('keyhole', [hole], dark, bone='wing.tipL', line=0))
    loop = [c + v * .021 + u * .018 * math.cos(a) + v * .023 * math.sin(a) for a in np.linspace(0, math.pi, 7)]
    m.add(strip_decal(_wrap_part('shackle', *_tube_mesh(loop, [.0065] * 7, segs=5, samples=8, round_cap=0),
                                 Skin(gold), bone='wing.tipL', line=.6)))


def dome(name, at, n, outline, h, skin, bone, up=(0, 0, 1), sink=.01, mid=.80):
    """圆头的小钉、坠子：outline 是贴着身子那一圈（x 横、y 上），鼓起来 h；法线是圆的，不描边"""
    n = unit(n); x = unit(np.cross(up, n)); y = np.cross(n, x)
    o = np.asarray(at, float)
    P = np.asarray(outline, float)
    K = len(P)
    ring = lambda k, z: o + (P[:, :1] * x + P[:, 1:] * y) * k + n * z
    V = np.vstack([ring(1., -sink), ring(mid, h * .72), [o + n * h]])
    rad = unit(P[:, :1] * x + P[:, 1:] * y)
    N = np.vstack([unit(rad + n * .15), unit(rad * .75 + n), [n]])
    F = []
    for i in range(K):
        j = (i + 1) % K
        F += [[i, j, K + j, K + i], [K + i, K + j, 2 * K]]
    p = Part(name, V, F, skin=skin, bone=bone, n=N, keep=True, line=0.)
    p.uv = np.stack([np.r_[np.zeros(K), np.full(K, .6), [1.]], np.r_[np.arange(K) / K, np.arange(K) / K, [0.]]], 1)
    return p


def tail_feather(m, i, at, aim_, L, w, face, thick, skin, tris, pointed=False):
    """一根尾羽，越往尖越薄"""
    tip = [(w * .62, L * .90), (0, L, 1), (-w * .62, L * .90)] if pointed else [(w * .60, L * .93), (0, L), (-w * .60, L * .93)]
    f = Puff([(.014, 0), (w * .88, L * .3), (w, L * .68)] + tip + [(-w, L * .68), (-w * .88, L * .3), (-.014, 0)],
             at=at, dir=aim_, face=face, thick=thick, rim=.011)
    p = f.part(f'tail{i}', skin(f), bone='tail1', tris=tris)
    m.add(p)
    return p


DARK, DEEP, FACE, LINE, INK = '#414d56', '#2b343c', '#7c8d99', '#1d242b', '#141c22'
FOOT, BEAK, BEAK2 = '#8a949c', '#68666a', '#4c494d'
MASK = [(0, .575), (.11, .59), (.175, .655), (.192, .76), (.162, .855), (.10, .90), (.04, .885), (0, .845, 1)]


def build():
    m = Mon('crowlet', gait='bird', energy=1.05, habit='look', attack_style='lunge', level_feet=True, tail_wag=.6)
    bird_base(m)
    m.bone('tail1', 'body', (0, .27, .40), (0, .52, .60))
    c = Clay(k=.05)
    plump(c)
    front = [c.prim_id(n) for n in ('torso', 'head')]
    tick = lambda x, z, r: [(x - r, -.27, z + r * .75), (x - r * .55, -.27, z - r * .55), (x + r * .15, -.27, z - r * .9),
                            (x + r * .8, -.27, z + r * .1)]
    skin = Skin(DARK, gradient(DEEP, axis=(0, 0, -1), lo=-.34, hi=-.16),
                patch(FACE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), prim=front, depth=-.02),
                patch(FACE, shape='front', c=(0, 0, 0), prim=front, depth=-.04,
                      poly=smooth_poly([(0, .195), (.12, .235), (.19, .35), (.185, .47), (.12, .565), (0, .58)], sym=True)),
                patch('#66777f', shape='front', c=(0, 0, 0), prim=front, depth=-.04,
                      poly=smooth_poly([(0, .535), (.08, .548), (.15, .582), (.09, .588), (0, .582)], sym=True)),
                strokes('#4f606c', [tick(-.055, .462, .032), tick(.005, .415, .036), tick(.055, .470, .022)], w=.0062, depth=.09,
                        both=False),
                spots('#76848f', [(.07, -.22, .935, .02), (.135, -.19, .91, .011)], stretch=(1.5, 1.2, .8), both=False))
    body = m.add(c.build('body', skin, tris=1750, face=False))
    face(m, body, style='bead', at=(0, -.30, .765), size=(.062, .098), gap=.098, iris='#3a4a57', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=FACE)
    m.add(bird_beak((0, -.262, .680), (0, -1, -.17), .110, .056, .049, .22, BEAK, BEAK2, INK))
    # 冠羽：中间一大绺往后卷，两边各一小绺
    m.bone('ear.L', 'head', (0, -.055, .945), (0, .07, 1.05))
    sk = lambda q: Skin(DARK, q.line(LINE, [(-.01, .03), (.03, .085), (.095, .125)], .006),
                        q.line(LINE, [(.03, .0), (.07, .035), (.12, .05)], .005))
    tuft(m, (0, -.05, .940), .175, .150, .098, .086, 0, sk, 'ear.L', 'crest', 190, base=.055,
         hooks=[(.112, .118, 1), (.165, .098), (.172, .078), (.108, .040)], blunt=True, fat=1.2)
    sk2 = lambda q: Skin(DARK, q.line(LINE, [(0, .01), (.03, .05), (.07, .075)], .005))
    for s, n in ((1, 'a'), (-1, 'b')):
        tuft(m, (s * .046, .010, .930), .112, .090, .056, .058, s * 15, sk2, 'ear.L', 'crest' + n, 76, base=.045, blunt=True, yaw=s * 34, fat=1.2)
    root, tip = (.262, -.112, .520), (.290, .290, .285)
    w = feathered_wing(m, body, root, tip, (1, -.05, .12), col=DARK, edge='#56646e', line=LINE, width=.142)
    lock_band(m, w, .64, '#f4bd3c', INK)
    for i, (dx, a, L) in enumerate([(-.06, (-.24, .78, .72), .33), (0, (0, .90, .62), .39), (.06, (.24, 1.0, .34), .34)]):
        tail_feather(m, i, (dx * .7, .275, .40), a, L, .062, (.45, -.6, .66), .046, lambda f, L=L:
                     Skin(DARK, f.edge('#56646e', .009), f.line(LINE, [(0, .02), (0, L * .82)], .007)), 104)
    m.add(bird_foot((.13, -.035, 0), size=.125, r=.021, leg_r=.022, knee=(.115, -.005, .2), toes=3, spread=36, yaw=10,
                    back=True, col=FOOT, claw=True, claw_col='#4a5259', bone='leg.L', toe_bone='toe.L', tris=220,
                    island=True, name='foot.L'), both=True)
    tex_dense(m, {'foot*': .7, 'tail*': .7, 'crest*': .8})
    open_rot = aim(np.subtract(tip, root), (1, -.05, .12), (1, .12, .04), (0, -.05, 1))
    return bird_flight(m, open_rot, span=20, amp=38)
