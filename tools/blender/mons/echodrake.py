# 回声龙：青绿长颈龙，头顶金光环，脸上金纹，颈根两侧一丛浅金水晶，一对带金边的大羽翅；两翅后面的背留空给人坐
from kit import *
from kit.anim import _ClipWriter
from kit.base import Ctx, Part
from kit.bird import swap_lr
from kit.parts import _tube_mesh, _wrap_part
from mons.barnhoot import wing_pose, slim

TEAL, DEEP, DARK, ICE, INK = '#38a89a', '#2b7c78', '#1f5d5e', '#d2f2f1', '#173f42'
GOLD, AMBER, PALE = '#ffd866', '#c98a34', '#fff0b0'
# 尾巴绕到 +X 那一侧的外面再往前搁在地上，全程离腿远远的（x 都在 .30 以外），迈大步也碰不到
TAIL = [(0, .25, .335, .125), (.05, .405, .25, .098), (.20, .515, .148, .078), (.37, .475, .092, .063),
        (.465, .32, .080, .052), (.488, .13, .088, .043), (.492, -.05, .112, .034), (.468, -.19, .132, .022)]
UNDER = [(0, (0, 0, -1)), (1, (0, 0, -1))]
NT = 5                                                         # 尾巴几节骨头（飞的时候要全部拉直）
# 翅膀剪影（+X）：x 往外、y 往上，根在肩。里侧前缘往外往上到高高的翅腕尖，外缘垂下来，最长的飞羽在最外面
S = 1.05
WING = [(-.045, -.03), (-.03, .06), (.04, .125), (.125, .205), (.185, .305), (.205, .41), (.192, .51), (.160, .600, 1),
        (.255, .572), (.365, .495), (.46, .375), (.525, .22), (.562, .05), (.582, -.12), (.572, -.31, 1),
        (.522, -.12, 1), (.497, -.27, 1), (.452, -.095, 1), (.418, -.22, 1), (.382, -.07, 1), (.342, -.17, 1),
        (.308, -.045, 1), (.265, -.125, 1), (.235, -.025, 1), (.190, -.09, 1), (.165, -.015, 1), (.120, -.065, 1),
        (.095, -.015, 1), (.050, -.05, 1), (.02, -.04)]
TIPS = [(.572, -.31), (.497, -.27), (.418, -.22), (.342, -.17), (.265, -.125), (.190, -.09), (.120, -.065)]
NOTCH = [(.522, -.12), (.452, -.095), (.382, -.07), (.308, -.045), (.235, -.025), (.165, -.015), (.095, -.015)]
LEAD = [(-.03, .06), (.04, .125), (.125, .205), (.185, .305), (.205, .41), (.192, .51), (.160, .600)]
ROW1 = [(.015, .015), (.115, .085), (.215, .185), (.280, .310), (.300, .430), (.275, .535)]     # 小覆羽的下沿
ROW2 = [(.045, -.015), (.165, .040), (.285, .120), (.375, .235), (.415, .355), (.395, .465)]     # 中覆羽的下沿
WRIST = (.212, .43)


def scallop_row(row, n, bulge):
    """一排羽毛的下沿：沿 row 分 n 瓣，每瓣往外鼓一点。返回 [(起, 鼓出来的顶, 止), …]"""
    C = catmull(np.asarray(row, float), 60)
    u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    q = np.linspace(0, u[-1], n + 1)
    P = np.stack([np.interp(q, u, C[:, k]) for k in (0, 1)], 1)
    out = []
    for a, b in zip(P[:-1], P[1:]):
        t = unit(b - a); o = np.array([t[1], -t[0]])
        out.append((a, (a + b) / 2 + o * bulge, b))
    return out


def two_sheets(p, puff, flat=.65, pair=False, dense=1.):
    """薄片（翅膀、羽毛、耳鳍）的明暗和贴图：正反两面各用各的法线（只在自己那一面里抹平，再往片的朝向靠），边上不再发灰；
    正反两面（pair=True 时连左右两只）共用贴图上的同一块，省出来的地方让花纹更清楚。pair=True 返回左右并好的一个零件"""
    N = puff.M[:, 2]; v = np.asarray(p.v, float); tri = []
    for q in p.f:
        q = list(q); tri += [q[:3]] if len(q) == 3 else [q[:3], [q[0], q[2], q[3]]]
    tri = np.array(tri); fn = np.cross(v[tri[:, 1]] - v[tri[:, 0]], v[tri[:, 2]] - v[tri[:, 0]])
    side = fn @ N > 0
    keep, faces, nrm = [], [], []
    for s, on in ((1, side), (-1, ~side)):
        used = np.unique(tri[on]); idx = np.full(len(v), -1); idx[used] = np.arange(len(used)) + sum(map(len, keep))
        faces.append(idx[tri[on]]); acc = np.zeros_like(v)
        for k in range(3):
            np.add.at(acc, tri[on][:, k], fn[on])
        nrm.append(unit(unit(acc[used]) * (1 - flat) + N * s * flat)); keep.append(used)
    keep = np.concatenate(keep); V, Fc, Nm = v[keep], np.concatenate(faces), np.concatenate(nrm)
    W = {b: np.asarray(a)[keep] for b, a in (p.w or {p.bone: np.ones(len(v), F32)}).items()}
    x, y, _ = puff.local(V); xy = np.stack([x, y], 1); inner = p.skin
    if pair:
        n = len(V)
        W2 = {b: np.concatenate([a, np.zeros(n, F32)]) for b, a in W.items()}
        for b, a in W.items():
            o = swap_lr(b); W2[o] = W2.get(o, np.zeros(2 * n, F32)) + np.concatenate([np.zeros(n, F32), a])
        V, Nm, W = np.concatenate([V, mirror(V)]), np.concatenate([Nm, mirror(Nm)]), W2
        Fc = np.concatenate([Fc, Fc[:, ::-1] + n]); xy = np.concatenate([xy, xy])

    def paint(ctx):
        P = np.array(ctx.pos, F32)
        if pair: P[:, 0] = np.abs(P[:, 0])
        return inner.eval(Ctx(P, ctx.nrm, uv=ctx.uv))         # 不吃身体的夹缝暗影：翅根不会黑一块
    q = Part(p.name, V, [tuple(int(i) for i in t) for t in Fc], Skin(paint, shade=0), bone=p.bone, w=W, n=Nm,
             uv=np.zeros((len(V), 2)), line=p.line, dense=dense)
    q._flat = xy
    return q


def wings(m):
    w = Puff(WING, at=(.108, -.05, .475), dir=(0, 0, 1), face=(.33, -.944, 0), thick=.050, rim=.011, cup=.028, size=S)
    wr = (WRIST[0] * S, WRIST[1] * S); tip = (.54 * S, -.10 * S)
    m.bone('wing.L', 'spine2', w.at(0, 0), w.at(*wr), both=True)
    m.bone('wing.tipL', 'wing.L', w.at(*wr), w.at(*tip))
    m.bone('wing.tipR', 'wing.R', mirror(w.at(*wr)), mirror(w.at(*tip)))
    k = lambda pts: [tuple(np.asarray(q, float) * S) for q in pts]
    lay = []
    # 最外一层：长飞羽，每根之间一道深缝，羽尖一长条金
    r2 = catmull(np.asarray(ROW2, float), 40)
    for i, (x, y) in enumerate(NOTCH):
        top = r2[int(round(37 - 6 * i))]
        lay.append(w.line(DARK, k([(x, y - .01), ((x + top[0]) / 2 + .030 - .004 * i, (y + top[1]) / 2 + .01), top]), .0058, taper=False))
    for i, (x, y) in enumerate(TIPS):
        L = .27 - .028 * i
        lay.append(w.line(GOLD, k([(x + .002, y - .01), (x + .004, y + L * .38), (x - .004 + .010 * (i == 0), y + L)]), .0165 - .0011 * i))
    # 中间一层、最里一层：两排圆羽毛盖在上面，羽尖描金
    for row, n, bul, col, gw in ((ROW2, 7, .026, TEAL, .0085), (ROW1, 8, .020, '#46b9a8', .0075)):
        sc = scallop_row(row, n, bul)
        poly = [q for q in LEAD[::-1]] + [(-.10, -.04)]
        edge = []
        for a, b, c in sc:
            edge += [(a[0], a[1], 1), tuple(b)]
        edge.append((sc[-1][2][0], sc[-1][2][1], 1))
        ring = [(q[0] - .06, q[1] + .03) for q in LEAD[::-1]] + [(-.09, -.03)] + edge
        ring = [tuple(np.array(q[:2]) * S) + tuple(q[2:]) for q in ring]
        lay.append(w.fill(col, ring))
        for a, b, c in sc:
            mid = (a + c) / 2; inn = lambda q: q + (mid - b) * .55
            lay.append(w.line(GOLD, k([inn(a) * .9 + b * .1, inn(b), inn(c) * .9 + b * .1]), gw))
            lay.append(w.line(DARK, k([a, b, c]), .0052, taper=False))
    lay.append(w.line(DARK, k(LEAD), .012, taper=False))
    part = w.part('wings', Skin('#22837e', *lay), bone='wing.L', tris=300)
    x, y, _ = w.local(part.v)
    f = smoothstep(.09 * S, .42 * S, x + .15 * (y - .1 * S))
    part.w = {'wing.L': (1 - f).astype(F32), 'wing.tipL': f.astype(F32)}
    N = w.M @ np.array([0., 0., 1])
    m.add(two_sheets(part, w, pair=True))
    m.parts[-1].glow = .52                                    # 整片都是平的，斜着看时轮廓光会把它冲成灰的：自己亮一点就压住了
    # 摊平时朝外的方向（翅面里偏上 24°）和朝后的方向；外节还要在翅面里打开
    th = np.radians(24)
    return tuple(w.M @ np.array([np.cos(th), np.sin(th), 0])), tuple(w.M @ np.array([np.sin(th), -np.cos(th), 0])), tuple(N)


def tail_air(t):
    """飞的时候把盘在身边的尾巴一节一节拉直，拖在身后。返回 fn(相位, 摆多少) → 每节的转动"""
    from mathutils import Matrix
    P = t.at(np.linspace(.06, 1., NT + 1)); d = np.diff(P, axis=0)
    slope = np.radians([-10, -9, -5, 2, 9])

    def R(axis, a):
        c, s = np.cos(a), np.sin(a)
        return np.array([[1, 0, 0], [0, c, -s], [0, s, c]]) if axis == 'x' else np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])

    def pose(p, amp):
        last, out = np.eye(3), []
        for i, q in enumerate(d):
            yaw = np.arctan2(q[0], q[1]); pit = slope[i] - np.arctan2(q[2], np.hypot(q[0], q[1]))
            Q = R('z', amp * (.4 + .5 * i) * np.sin(p - .7 * i)) @ R('x', pit + amp * .5 * np.sin(p - 1 - .7 * i)) @ R('z', yaw)
            ax, an = Matrix((last.T @ Q).tolist()).to_quaternion().to_axis_angle()
            out.append([(tuple(ax), an)]); last = Q
        return out
    return pose


def flyer(D, E, N, t):
    pose = tail_air(t)

    def fn(cw):
        if cw.name != 'happy':
            return
        for clip, span in (('fly', 30), ('glide', 36)):
            a = _ClipWriter(cw.info, clip, span, loop=True)
            flap = clip == 'fly'
            for f in range(1, span + 2):
                p = 2 * np.pi * (f - 1) / span
                lean = np.radians(18 + (2 if flap else .8) * np.sin(p - .6))
                a.set(f, 'root', loc=(0, 0, .30 - (.04 if flap else .016) * np.cos(p)))
                # 坐人的背放平，只有胸和脖子往前探
                a.set(f, 'spine2', rot=[((1, 0, 0), lean)])
                a.set(f, 'head', rot=[((1, 0, 0), -lean * .55)])
                for i, r in enumerate(pose(p, .10 if flap else .05)):
                    a.set(f, f'tail{i + 1}', rot=r)
                for s, k in ((1, 'l'), (-1, 'r')):
                    a.set(f, 'leg.f' + k, rot=[((1, 0, 0), np.radians(78)), ((0, 1, 0), -s * np.radians(5))])
                    a.set(f, 'leg.b' + k, rot=[((1, 0, 0), np.radians(98)), ((0, 1, 0), -s * np.radians(8))])
                wing_pose(a, f, D, E, p, .42 if flap else .03, .30 if flap else .05, 1.15, pitch=lean, sweep=.17, dihedral=.13,
                          open_tip=(N, 1.0))
            a.commit()
    return fn


def strike(N):
    """出招、放招、高兴时翅膀怎么动：外节像扇子一样打开，整只往后仰着抬，不碰头上的光环和脖子，也不往后腿里落"""
    ss = lambda t: float(smoothstep(0, 1, t))

    def fn(cw):
        if cw.name not in ('attack', 'cast', 'happy'):
            return
        for f in range(1, cw.span + 2):
            if cw.name == 'attack':
                a, b, c = ss((f - 1) / 8), ss((f - 9) / 6), 1 - ss((f - 18) / 10)
                fan, lean, out, sweep = (22 * a + 26 * b) * c, (-20 * a + 12 * b) * c, -2 * b * c, (12 * a - 44 * b) * c
            elif cw.name == 'cast':
                a, b, c = ss((f - 1) / 9), ss((f - 10) / 6), 1 - ss((f - 20) / 8)
                fan, lean, out, sweep = (6 * a + 58 * b) * c, (-6 * a - 20 * b) * c, 5 * b * c, (-10 * a + 16 * b) * c
            else:
                a = max(0., float(np.sin(np.pi * (f - 1) / cw.span))) ** .7
                w = np.sin(6 * np.pi * (f - 1) / cw.span)
                fan, lean, out, sweep = a * (26 + 16 * w), -12 * a, a * 5 * w, 4 * a
            fan, lean, out, sweep = np.radians((fan, lean, out, sweep))
            for s, n in ((1, 'L'), (-1, 'R')):
                cw.set(f, 'wing.' + n, rot=[((0, 1, 0), s * out), ((1, 0, 0), lean), ((0, 0, 1), s * sweep)])
                cw.set(f, 'wing.tip' + n, rot=[(tuple(np.asarray(N) * np.array([s, 1, 1])), s * fan)])
    return fn


def calm(cw):
    # 地面动作里翅膀只跟着肩走，翅尖不乱甩；甩尾只用一点
    if cw.name in ('walk', 'run', 'idle', 'hit', 'faint'):
        for f in range(1, cw.span + 2):
            for k in 'LR':
                cw.set(f, 'wing.tip' + k, rot=[])
                if cw.name in ('walk', 'run', 'hit', 'faint'):
                    cw.set(f, 'wing.' + k, rot=[])


def steady_tail(cw):
    """地面动作：身子前后颠的时候尾巴根反着转回来，尾羽一直贴着地拖，不扎进地里、也不扫到前爪；只左右轻轻摆"""
    wag = dict(idle=3.5, walk=3.5, run=3., attack=2., cast=2., happy=4.).get(cw.name)
    if wag is None:
        return
    from mathutils import Quaternion
    rest, body = cw.info._inv3['body'].inverted(), cw._data.get('body', {})
    for f in range(1, cw.span + 2):
        axis, ang = Quaternion(body[f]['q'] if f in body else (1, 0, 0, 0)).to_axis_angle()
        sway = np.radians(wag) * np.sin(2 * np.pi * (f - 1) / cw.span)
        cw.set(f, 'tail1', rot=[((0, 0, 1), sway), (tuple(rest @ axis), -ang)])


def halo(m):
    at = np.array((0, -.215, .985))
    pts = [at + (.135 * np.cos(a), .112 * np.sin(a), .042 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 23)]    # 后高前低：从正面看是个扁圆环
    mesh = _tube_mesh(pts, [.0145] * len(pts), segs=4, samples=16, round_cap=0)
    p = _wrap_part('halo', *mesh, Skin(GOLD, gradient(PALE, axis=(0, 0, 1), lo=.99, hi=1.0)), bone='head')
    p.loose = True
    p.glow = .75
    m.add(strip_decal(p, bins=8))


def crystals(m):
    # 细长的六棱水晶，一半透白一半金，立在脖子根后面和肩头；全在两翅前面，不往后面坐人的地方长
    P = lambda rows: [prism_pts(at, v, h, r, sides=6, tip=.24, bury=.03, roll=ro, taper=.04, jit=.08) for at, v, h, r, ro in rows]
    gold = P([((.030, -.100, .535), (.12, .16, 1), .275, .034, 10), ((.110, -.118, .540), (.42, .02, 1), .185, .029, 40)])
    white = P([((.072, -.108, .540), (.26, .10, 1), .245, .033, 20), ((.158, -.140, .475), (.50, -.10, 1), .125, .026, 0)])
    for nm, rows, col, hi, lo in (('gem.L', gold, '#f7cd62', '#ffeeb2', '#e2ab48'), ('gemb.L', white, '#fbf3d6', '#ffffff', '#d9cda6')):
        for g in flat_part(nm, rows, col, hi=hi, lo=lo, light=(.35, -.30, .89), bone='spine2', amt=(1, .9), both=True):
            V, Fc = np.asarray(g.v), [list(q) for q in g.f]
            up = [unit(np.cross(V[q[1]] - V[q[0]], V[q[2]] - V[q[0]]))[2] for q in Fc]
            Fc = [q for q, u in zip(Fc, up) if u > -.75]                 # 埋在身子里的底面不要
            used = np.unique(np.concatenate(Fc)); idx = np.zeros(len(V), int); idx[used] = np.arange(len(used))
            for k in ('v', 'n', 'uv', 'img_uv', 'prim', '_flat'):
                a = getattr(g, k, None)
                if a is not None and len(a) == len(V): setattr(g, k, np.asarray(a)[used])
            g.f = [[int(idx[i]) for i in q] for q in Fc]
            m.add(g)


def spike(m, name, p, v, h, r, bone):
    p, v = np.asarray(p, float), unit(v)
    mesh = _tube_mesh([p - v * .012, p + v * h * .5 + (0, h * .10, 0), p + v * h + (0, h * .34, 0)], [r, r * .62, .004],
                      segs=3, samples=3, round_cap=0)
    m.add(strip_decal(_wrap_part(name, *mesh, Skin(GOLD), bone=bone), bins=4))


def build():
    m = Mon('echodrake', gait='quad', habit='look', energy=.8, heaviness=1.25, wing_speed=.5, tail_wag=.24,
            attack_style='lunge', idle_sec=2.8, plant=True, tex_size=480)
    quad_rig(m, hip=(0, .19, .34), chest=(0, -.13, .40), top=(0, -.23, .90),
             legs=(.15, -.155, .19, .31))
    t = Path(TAIL, n=110)
    bones = t.chain(m, 'tail', .06, 1., NT, parent='body')
    c = Clay(k=.045)
    c.tube([(0, .21, .325), (0, .03, .33), (0, -.13, .355)], r=[.152, .140, .165], bones=['body', 'spine2'], name='trunk')
    c.ell((0, -.165, .385), (.17, .175, .185), bone='spine2', name='chest')
    c.tube([(0, -.19, .43), (0, -.212, .55), (0, -.192, .65), (0, -.215, .73)], r=[.122, .082, .068, .072],
           bones=['spine2', 'head'], name='neck')
    c.ell((0, -.228, .778), (.112, .116, .10), bone='head', k=.03, name='head')
    c.ell((0, -.343, .742), (.078, .105, .057), bone='head', k=.035, name='snout')
    c.ell((0, -.303, .704), (.086, .118, .04), bone='head', k=.026, name='jaw')
    c.ell((.072, -.298, .824), (.053, .048, .023), rot=(0, -26, 28), bone='head', both=True, k=.014, name='brow.L')
    c.ell((.075, -.215, .735), (.047, .07, .05), bone='head', both=True, k=.022, name='cheek.L')
    c.ell((.135, -.155, .34), (.088, .11, .135), bone='leg.fl', k=.025, both=True, crease=.32, name='arm.L')
    c.ell((.142, .185, .29), (.092, .125, .14), bone='leg.bl', k=.025, both=True, crease=.32, name='hip.L')
    PR = (.075, .10, .048)
    pf = leg(c, (.152, -.165, .29), (.165, -.185, 0), knee=(.158, -.145, .14), r=(.082, .053), paw=PR, bone='leg.fl', name='leg.fl')
    pb = leg(c, (.155, .185, .27), (.17, .185, 0), knee=(.175, .25, .135), r=(.082, .05), paw=PR, bone='leg.bl', name='leg.bl')
    paws = [c.prim_id(n) for n in ('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')]
    front = [c.prim_id(n) for n in ('neck', 'chest', 'trunk')]
    jaw = [c.prim_id('jaw'), c.prim_id('snout'), c.prim_id('cheek.L'), c.prim_id('cheek.R'), c.prim_id('head')]
    belly = [(0, .185), (.085, .23), (.115, .34), (.085, .45), (.062, .56), (.052, .66), (.048, .72), (0, .73)]

    def side(y, z):
        p, _ = c.surface((0, y, z), (1, 0, 0))
        return (p[0], p[1], p[2])
    # 身侧鳞片小弧、后腿的金纹
    arcs = []
    for y, z in ((-.02, .40), (.05, .36), (.02, .31), (.11, .41), (-.215, .60), (-.175, .645), (-.19, .545)):
        arcs.append([side(y - .02, z + .012), side(y, z - .006), side(y + .02, z + .012)])
    swirl = [[side(.14, .325), side(.20, .355), side(.255, .315), side(.245, .255), side(.20, .235)],
             [side(.185, .30), side(.215, .285), side(.205, .26)],
             [side(-.19, .34), side(-.145, .365), side(-.115, .32), side(-.14, .28)]]
    gline = [side(-.245, .72), side(-.215, .66), side(-.215, .575), side(-.24, .50), side(-.235, .42), side(-.19, .34)]
    skin = Skin(TEAL,
                gradient(DEEP, axis=(0, 0, -1), lo=-.20, hi=-.04),
                patch(ICE, shape='front', c=(0, 0, 0), poly=smooth_poly(belly, sym=True), depth=-.10, prim=front),
                patch(ICE, c=(0, -.33, .690), r=(.12, .16, .050), prim=jaw),
                strokes('#8ab9bd', [[(-.11, -.33, z + .03), (0, -.37, z), (.11, -.33, z + .03)]
                                    for z in (.29, .375, .455)] +
                        [[(-.065, -.29, z + .02), (0, -.31, z), (.065, -.29, z + .02)] for z in (.535, .615)],
                        w=.0055, prim=front, depth=.20, both=False),
                # 眼睛上下两道描金
                strokes(GOLD, [[(.016, -.36, .848), (.050, -.36, .866), (.090, -.34, .860), (.112, -.31, .830)],
                               [(.062, -.36, .742), (.090, -.34, .746), (.108, -.30, .772)]],
                        w=.0085, depth=.11, taper=True),
                strokes(DARK, arcs, w=.0058, dir=(1, 0, 0), depth=.09),
                strokes(GOLD, swirl, w=.0095, dir=(1, 0, 0), depth=.10),
                strokes(GOLD, [gline], w=.010, dir=(1, 0, 0), depth=.09),
                prim_color(paws, '#319186'), strokes(INK, paw_toes(pf, PR) + paw_toes(pb, PR), w=.005, prim=paws),
                shade=.12)
    body = m.add(c.build('body', skin, tris=808, face=False, voxel=.009))

    # 脸：细长的冰青眼睛配上压低的眼皮，眼周和额头描金
    eye = dict(at=(0, -.355, .793), size=(.072, .072), gap=.063)
    face(m, body, style='bead', **eye, iris='#5fc7cf', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=TEAL)
    eyes_paint(m, iris='#53bcc4', pupil='#10282c', rim=INK, sclera='#effffc', cut=.34, slope=.45, iris_r=.80,
               look=(-.08, -.05), line=.19)
    # 额头的菱形金纹
    lines = [('line', [(-.026, .060), (0, .036), (.026, .060), (0, .096), (-.026, .060)], .0075, GOLD),
             ('line', [(.022, .060), (.046, .072), (.056, .090)], .006, GOLD),
             ('line', [(-.022, .060), (-.046, .072), (-.056, .090)], .006, GOLD)]
    m.add(lit(face_draw(body, (0, -.37, .793), lines, n=6, offset=.0022), .25))
    m.add(face_draw(body, (0, -.445, .722), [
        ('line', [(-.066, .012), (-.04, -.004), (0, -.010), (.04, -.004), (.066, .012)], .0065, INK),
        ('fill', [(-.047, -.004), (-.030, -.007), (-.038, -.026)], '#ffffff'),
        ('fill', [(.047, -.004), (.030, -.007), (.038, -.026)], '#ffffff'),
        ('oval', (-.022, .040, .0075, .0065), INK), ('oval', (.022, .040, .0075, .0065), INK)], n=8, offset=.0022))

    # 角、耳鳍、下巴小刺
    horn = _tube_mesh([(.052, -.215, .838), (.092, -.17, .878), (.125, -.125, .898), (.14, -.082, .945)],
                      [.031, .026, .016, .003], segs=5, samples=4, round_cap=0)
    m.add(_wrap_part('horn.L', *horn, Skin(GOLD, band_layer(AMBER, (0, 0, 1), [(.866, .873), (.892, .898)])),
                     bone='head'), both=True)
    fr = fin = Puff([(-.035, -.02), (-.045, .05), (-.015, .07, 1), (-.01, .135, 1), (.02, .075, 1), (.055, .105, 1),
               (.052, .045), (.035, -.02)], at=(.088, -.185, .755), dir=(.80, .55, .14), face=(.55, -.80, .1),
              thick=.035, rim=.01)
    m.add(two_sheets(fr.part('frill.L', Skin(TEAL, fr.along(GOLD, .55, .66), fr.line(DARK, [(0, 0), (.0, .07)], .006)),
                  bone='head', tris=60), fin, pair=True, dense=.8))
    for i, (y, z, h) in enumerate([(-.19, .862, .062), (-.138, .835, .058)]):
        spike(m, f'crest{i}', (0, y, z), (0, .35, 1), h, .022, 'head')
    for i, (y, z, h, b) in enumerate([(-.128, .775, .058, 'head'), (-.125, .715, .058, 'head'), (-.128, .655, .055, 'head'),
                                      (-.140, .60, .05, 'spine2')]):
        p, _ = c.surface((0, 0, z), (0, 1, 0))
        spike(m, f'mane{i}', p, (0, 1, .45), h, .025, b)
    # 尾巴：淡色腹面 + 外侧一排金刺 + 末端一把羽毛
    m.add(limb(body, [p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=bones, name='tail', reach=.045, until=.25,
               skin=Skin(TEAL, tube_belly(ICE, t, UNDER, width=52, edge=GOLD, edge_w=.007, f1=.88),
                         tube_bands(DEEP, t, [.33, .45, .57, .69, .81], [(0, (0, 0, 1)), (1, (0, 0, 1))], reach=48, w=.007)),
               tris=250))
    for j, fr_ in enumerate((.17, .28, .39, .50, .60, .70, .79)):
        a, n = t.surf(fr_, (0, 0, 1), .8)
        bn = bones[min(int((fr_ - .06) / .94 * NT), NT - 1)]
        spike(m, f'ts{j}', a, unit(n), .070 - .005 * j, .027 - .002 * j, bn)
    end = np.array(TAIL[-1][:3])
    # 尾羽：一整把铺开的羽扇，根抬起来、尖搭在地上，从前面就看得见正面；往外偏，不碰前爪
    TUFT = [(-.018, -.03), (-.050, .055), (-.118, .125), (-.180, .205, 1), (-.112, .205, 1), (-.142, .310, 1), (-.066, .275, 1),
            (-.052, .395, 1), (.004, .300, 1), (.048, .410, 1), (.074, .280, 1), (.140, .335, 1), (.124, .215, 1), (.205, .240, 1),
            (.140, .130), (.052, .055), (.018, -.03)]
    pf = Puff(TUFT, at=tuple(end + (0, .045, .002)), dir=(.24, -1, -.28), face=(-.02, -.28, 1), thick=.034, rim=.010, cup=-.03)
    vane = [pf.line(GOLD, [(x * .10, .03), (x * .52, y * .52), (x * .93, y * .93)], .0085) for x, y in
            ((-.180, .205), (-.142, .310), (-.052, .395), (.048, .410), (.140, .335), (.205, .240))]
    gaps = [pf.line(DARK, [(x * .30, y * .30), (x, y)], .0055, taper=False) for x, y in
            ((-.112, .205), (-.066, .275), (.004, .300), (.074, .280), (.124, .215))]
    m.add(two_sheets(pf.part('tuft', Skin(TEAL, pf.along('#4fbcaa', .30, .42), *gaps, *vane, pf.edge(DARK, .009)), bone=bones[-1], tris=170),
                     pf, dense=.75))
    m.parts[-1].glow = .5                                     # 面少，太靠受光会一块明一块暗
    crystals(m)
    halo(m)
    D, E, N = wings(m)
    tex_dense(m, {'ts*': .45, 'mane*': .45, 'crest*': .45, 'claw*': .4, 'gem*': .25, 'halo': .25,
                  'tail': .45, 'wings': 1.35, 'body': .85, 'horn*': .6})
    clip_tweak(m, calm)
    clip_tweak(m, steady_tail)
    clip_tweak(m, strike(N))
    air = ('fly', 'glide')
    clip_tweak(m, slim({'tail1': ('idle', 'walk', 'run', 'attack', 'cast', 'faint', 'happy') + air,      # 挨打时尾巴不甩，免得扫过前腿
                        'tail2': ('idle', 'walk') + air, 'tail3': ('idle',) + air, 'tail4': air, 'tail5': air,
                        'spine2': ('idle', 'attack') + air,
                        **{'leg.' + k: ('idle', 'walk', 'run', 'attack', 'faint', 'happy') + air for k in ('fl', 'fr', 'bl', 'br')}}))
    return clip_tweak(m, flyer(D, E, N, t))
