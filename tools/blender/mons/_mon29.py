# mon-29 这一批几只共用的小东西（下划线开头，all.js 不当怪兽）：
#   Quill     羽毛样板：一片羽毛的剪影和花纹，照着放很多根，全部共用贴图上同一小块（正反面也共用）
#   wing2     收着贴在身侧的两节翅膀，左右、正反共用一块贴图
#   scarf     绕脖子一圈的领巾：圈贴着脖子量出来，跟着脖子的皮一起动，抬头的时候不会陷进后颈；胸前打结、垂两条角
#   soft_neck 后颈的骨头权重拉长一点，抬头的时候不折出一道黑缝
#   small_bird_air / quiet_wings   小鸟的飞行、滑翔（尾巴转回正中、摊平）；地面动作里翅膀只往外抬，不压进肚子
import math
import numpy as np
from kit import *
from kit.base import Ctx
from mons._fly43 import X, Y, Z, R, Wing, Pose, clips, still, raise_, sweep, pitched, ss, mirx
from mons._fly31 import air, pair, wings_up
from mons.cloudchick import Blade, FlatPart, bill, two_flat, feather_row, oval, bow, hem, press, loft, smooth_normals, scales

TAU = 2 * math.pi
GROUND = ('idle', 'walk', 'run', 'attack', 'cast', 'hit', 'happy')      # 这些动作里脚掌压平
WINGS = ('wing.L', 'wing.R', 'wing.tipL', 'wing.tipR')


def blob(cx, cy, rx, ry=None, n=8):
    ry = ry or rx
    return [(cx + rx * math.cos(TAU * i / n), cy + ry * math.sin(TAU * i / n)) for i in range(n)]


# ---------- 羽毛 ----------
def one_face(p):
    """Blade 做的羽毛片：正反两面共用一块贴图，边上一圈的点也并成一份（文件小）"""
    n = len(p.v) // 2
    p._flat = np.vstack([p._flat[:n]] * 2)
    F = np.asarray(p.f)
    front = F.max(1) < n
    p.f = np.vstack([F[~front], F[front]])                       # 正面最后画，以正面的颜色为准
    return p


def pair2(m, part, dense=None):
    """左右各一份、共用贴图；描边粗细是一个个点给的也行"""
    ln = part.line
    r = pair(m, part, dense=dense)
    r.line = np.r_[ln, ln] if np.ndim(ln) else ln
    return r


def bunch(name, parts, skin=None):
    """几块零件并成一块（骨头照旧各管各的）；共用同一套贴图坐标的就叠在一起"""
    V, F, N, U, FL, LN, W, off = [], [], [], [], [], [], {}, 0
    tot = sum(len(p.v) for p in parts)
    for p in parts:
        n = len(p.v)
        V.append(p.v); F.append(np.asarray(p.f) + off); N.append(p.n); U.append(p.uv); FL.append(p._flat)
        LN.append(np.broadcast_to(np.asarray(p.line, float), (n,)))
        for b, a in (p.w or {p.bone: np.ones(n)}).items():
            W.setdefault(b, np.zeros(tot))[off:off + n] += np.asarray(a, float)
        off += n
    q = FlatPart(name, np.vstack(V), np.vstack(F), skin=skin or parts[0].skin, bone=parts[0].bone, n=np.vstack(N), uv=np.vstack(U),
                 line=np.concatenate(LN), dense=parts[0].dense)
    q.w = W
    q._flat = np.vstack(FL)
    return q


class Quill:
    """羽毛样板。outline 等参数和 Blade 一样（根在 y=0，尖朝 +y）；paint(底色, 层…) 的层用 q.b.fill / line / edge 写；
    put(名字, [dict(at=, dir=, face=, size=, bend=, cup=, bone=, flip=)…], 皮) 照样板放很多根，返回合成的一块"""
    def __init__(self, outline, thick=.04, rim=.009, grid=.07, tol=.0022, thin=(1., .6), ink=(1., .6), sym=False, share=True):
        self.outline, self.sym, self.thick, self.rim = outline, sym, thick, rim
        self.b = Blade(outline, sym=sym, at=(0, 0, 0), dir=(0, 1, 0), face=(0, 0, 1), thick=thick, rim=rim, grid=grid, tol=tol,
                       thin=thin, ink=ink)
        self.p = self.b.part('q', Skin('#ffffff'))
        if share:                                                # share=False：正反面各画各的（层里写 sides='front' 才有用）
            one_face(self.p)
        self.len = self.b.len
        n = len(self.p.v) // 2
        self.key = np.r_[np.arange(n), np.where(np.abs(self.p.v[:n, 2]) < 1e-6, np.arange(n), np.arange(n) + n)]
        self.p.uv = self.p.v[:, :2] + (0 if share else np.r_[np.zeros((n, 2)), np.tile((10., 0.), (n, 1))])   # 走向就记样板里的平面坐标：每一根都照样板上色

    def paint(self, base, *layers, **kw):
        def wrap(L):
            def f(ctx, cur):
                bk = ctx.uv[:, 0] > 5                            # 反面的走向坐标往旁边挪了 10
                P = np.c_[ctx.uv[:, 0] - 10 * bk, ctx.uv[:, 1], np.where(bk, -1e-4, 1e-4)].astype(np.float32)
                return L(Ctx(P, ctx.nrm, ctx.uv, ctx.ao, ctx.prim), cur)
            return f
        return Skin(base, *[wrap(L) for L in layers], **kw)

    def put(self, name, spots, skin, dense=1., back_first=False):
        # back_first：隔一根把反面的小面排在前面。羽毛边是零厚度的，贴在一起时后画的那面赢，全排一个方向从背后会看到零星反面
        out = []
        for i, s in enumerate(spots):
            k = s.get('size', 1.)
            fl = -1. if s.get('flip') else 1.                    # 左右翻过来放（花纹跟着翻）
            f = Blade(self.outline, sym=self.sym, at=s['at'], dir=s['dir'], face=s['face'], bend=s.get('bend', 0.), cup=s.get('cup', 0.),
                      size=k, thick=self.thick, rim=self.rim)
            q = self.p.v * (k * fl, k, k * s.get('fat', 1.))
            V = f.warp(q[:, :2], q[:, 2])
            F = self.p.f if fl > 0 else self.p.f[:, ::-1]
            if back_first and i % 2:
                F = np.vstack([F[len(F) // 2:], F[:len(F) // 2]])
            p = FlatPart(name, V, F, skin=skin, bone=s['bone'] if isinstance(s['bone'], str) else None, n=smooth_normals(V, F, self.key),
                         uv=self.p.uv, line=self.p.line, dense=dense)
            if not isinstance(s['bone'], str):
                p.w = {b: np.full(len(V), float(a)) for b, a in s['bone'].items()}; p.bone = next(iter(s['bone']))
            p._flat = self.p._flat
            out.append(p)
        return bunch(name, out, skin)


def fan_spots(root, spec, aim, face, bend=8., stagger=.012, spread_root=.02, twist=0., bone='tail1', cup=0.):
    """尾羽扇每一根放在哪：spec = [(偏多少度, 大小)…]；aim 正中那根的方向，face 扇面朝上的那面"""
    A = unit(aim); Fc = np.asarray(face, float); Fc = unit(Fc - A * (A @ Fc)); S = np.cross(A, Fc)
    out = []
    for i, (deg, k) in enumerate(spec):
        a = math.radians(deg); d = A * math.cos(a) + S * math.sin(a); side = np.cross(d, Fc)
        t = math.radians(twist * deg / 45)
        out.append(dict(at=np.asarray(root, float) + Fc * stagger * (1 if i % 2 else -1) + d * spread_root, dir=d,
                        face=Fc * math.cos(t) + side * math.sin(t), size=k, bend=bend, cup=cup, bone=bone))
    return out


# ---------- 翅膀 ----------
def wing2(m, w, skin, wrist=.45, soft=.16, dense=1., parent='body', root_xy=(0., 0.)):
    """w 是 Blade（+X 那只，根在肩、尖往后下）。建两节骨头，左右共用贴图；返回展开时要用的方向"""
    L = w.len
    r0, wr, tp = (np.array(w.at(*q)) for q in (root_xy, (0., L * wrist), (0., L)))
    m.bone('wing.L', parent, r0, wr, both=True)
    m.bone('wing.tipL', 'wing.L', wr, tp)
    m.bone('wing.tipR', 'wing.R', mirx(wr), mirx(tp))
    p = one_face(w.part('wing.L', skin, bone='wing.L'))
    y = np.r_[p._flat[:, 1]]
    f = smoothstep(wrist - soft, wrist + soft, y / max(L, 1e-6))
    p.w = {'wing.L': 1 - f, 'wing.tipL': f}
    pair2(m, p, dense=dense)
    return Wing(w.at(0, 0), w.at(0, L), np.asarray(w.at(-.1, L * .5)) - w.at(0, L * .5))


def quiet_wings(up=45, tip=20, fwd=14, out=(3, 6, 12), more=None):
    """改标准动作里的翅膀：出招、放招、高兴往外掀；待机、走、跑只往外抬一点；倒下的时候收着不动"""
    def fix(cw):
        wings_up(cw, up=up, tip=tip, fwd=fwd)
        if cw.name in ('idle', 'walk', 'run'):
            still(cw, WINGS)
            a = dict(zip(('idle', 'walk', 'run'), out))[cw.name]
            for f in range(1, cw.span + 2):
                k = .5 - .5 * math.cos(2 * TAU * (f - 1) / cw.span)
                for s, b in ((1, 'L'), (-1, 'R')):
                    cw.set(f, 'wing.' + b, rot=[raise_(s, a * k)])
        elif cw.name == 'faint':
            still(cw, WINGS)
        if more:
            more(cw)
    return fix


def level_tail(rest, elev=2.):
    """站着时尾巴甩在一边的扇面，飞起来要转多少才回到正中、摊平（往上翘 elev 度）。rest = (正中那根朝哪, 扇面朝上的一面)"""
    from mathutils import Matrix

    def frame(a, f):
        a = unit(a); f = np.asarray(f, float); f = unit(f - a * (a @ f))
        return np.stack([np.cross(a, f), a, f], 1)
    e = math.radians(elev)
    M = frame((0, math.cos(e), math.sin(e)), (0, -math.sin(e), math.cos(e))) @ frame(*rest).T
    ax, an = Matrix(M.tolist()).to_quaternion().to_axis_angle()
    return tuple(ax), float(an)


def small_bird_air(m, W, *, rest, pitch=50, hover=.30, centre=(0, 0, .45), scale=1.35, amp=44, head=.65, elev=2, legs=14,
                   fix=None, tol=(.012, .035), wing_loc=(0, 0, 0)):
    """小鸟的 fly（扇翅）和 glide（张开不动，微微起伏）；rest 给尾巴扇面站着时的朝向，飞起来转正"""
    turn = level_tail(rest, elev)

    def tail(wave):
        def f(P, t, th, up):
            P('tail1', turn, R(X, wave * math.sin(t - 1)), R(X, -th))
        return f
    kw = dict(m=m, pitch=pitch, hover=hover, centre=centre, scale=scale, head=head, tail=None, legs=legs, wing_loc=wing_loc)
    return clips(m, {'fly': (20, True, air(W, amp=amp, tip=30, base=8, extra=tail(7), **kw)),
                     'glide': (30, True, air(W, flap=False, base=6, tip=20, extra=tail(2), **kw))},
                 fix=fix or quiet_wings(), tol=tol)


def back_rows(col, rows, w=.008, **kw):
    """背上几排错开的小羽片：rows = [(高, 几片, 一片多宽)…]；从背后投过去画，不用管表面在哪"""
    cs = []
    for z, n, g in rows:
        for i in range(n):
            x = (i - (n - 1) / 2) * g
            cs.append([(x - g * .40, .2, z + g * .20), (x - g * .22, .2, z - g * .10), (x, .2, z - g * .22), (x + g * .22, .2, z - g * .10), (x + g * .40, .2, z + g * .20)])
    return strokes(col, cs, w=w, dir=(0, 1, 0), both=False, depth=.16, **kw)


def shift(row, dx=0., dy=0.):
    return [(q[0] + dx, q[1] + dy, *q[2:]) for q in row]


# ---------- 脖子、领巾 ----------
def soft_neck(p, front=(.46, .60), back=(.42, .84), y=(-.2, .2), bones=('body', 'head')):
    """身子和头之间的权重重新分：前面过渡短（脸不变形），后颈过渡长。front / back 是开始、结束的高度"""
    b, h = bones
    s = np.asarray(p.w.get(b, 0.), float) + np.asarray(p.w.get(h, 0.), float)
    V = np.asarray(p.v, float)
    t = np.clip((V[:, 1] - y[0]) / (y[1] - y[0]), 0, 1)
    lo, hi = front[0] + (back[0] - front[0]) * t, front[1] + (back[1] - front[1]) * t
    k = np.clip((V[:, 2] - lo) / (hi - lo), 0, 1)
    k = k * k * (3 - 2 * k)
    p.w[b], p.w[h] = s * (1 - k), s * k
    return p


def near_w(body, P, k=6):
    """P 上每一点照抄身上最近几个点的骨头权重"""
    D = np.linalg.norm(np.asarray(body.v, float)[None] - np.asarray(P, float)[:, None], axis=2)
    ix = np.argsort(D, 1)[:, :k]
    return {b: np.asarray(a, float)[ix].mean(1) for b, a in body.w.items() if np.asarray(a)[ix].max() > 1e-3}


def scarf(m, body, *, front, back, yc, col, dark, light, r=(.046, .024), off=.012, fat_back=1.25, knot=.040, drop=.0, tails, tail_skin=None,
          n=22, tail_out=None, name='scarf', dense=.7):
    """领巾。front=(x, 高)：结在哪；back 后颈那边多高；yc 脖子中线的 y；r=(半高, 半厚)；off 离皮肤多远；
    tails=[dict(dir=, face=, size=)…] 两条角"""
    xk, zf = front
    a0 = math.asin(np.clip(xk / .2, -1, 1))
    A = np.linspace(a0, a0 + TAU, n + 1)
    C, O = [], []
    for a in A:
        g = .5 - .5 * math.cos(a - a0)
        z = zf + (back - zf) * g
        d = np.array([math.sin(a), -math.cos(a), 0.])
        p, nn = surface_at(body, (0, yc, z), d)
        C.append(p); O.append(unit(d * .8 + unit(nn) * .4))
    C, O = np.array(C), np.array(O)
    for _ in range(3):                                           # 顺一顺，别跟着减过面的棱角走
        C[1:-1] = (C[:-2] + 2 * C[1:-1] + C[2:]) / 4
    g = .5 - .5 * np.cos(A - a0)
    ph = np.radians([90, 35, -20, -90, -150, 150])
    T = unit(np.gradient(C, axis=0)); U = unit(np.cross(O, T)); U *= np.sign(U[:, 2:3])
    rows = []
    for i in range(n + 1):
        h, t = r[0] * (1 + (fat_back - 1) * g[i]), r[1] * (1 + .25 * g[i])
        e = min(i, n - i)
        h *= min(1., .55 + .16 * e)                              # 到结那里收窄
        rows.append(C[i] + O[i] * (off + t * .45) + U[i] * (h * np.sin(ph))[:, None] + O[i] * (t * np.cos(ph))[:, None])
    p = loft(name, rows, None, bone='body', dense=dense)
    k = len(ph) + 1
    row = np.r_[np.repeat(np.arange(n + 1), k), 0, n]
    lon = p._flat[:, 1].copy(); L = lon.max()
    p._flat = np.stack([np.minimum(lon, L - lon), p._flat[:, 0]], 1)      # 左右两半共用
    p.uv = np.stack([p._flat[:, 0] / (L / 2), p._flat[:, 1] / max(p._flat[:, 1].max(), 1e-6)], 1)

    def folds(ctx, cur):
        u, v = ctx.uv[:, 0], ctx.uv[:, 1]
        d1 = np.abs(v - (.20 + .10 * np.sin(u * 5.))); d2 = np.abs(v - (.36 - .16 * u))
        a = (1 - smoothstep(.018, .034, d1)) * smoothstep(.02, .16, u) * smoothstep(.95, .6, u)
        b = (1 - smoothstep(.014, .030, d2)) * smoothstep(.0, .1, u) * smoothstep(.7, .35, u)
        c = mix(cur, dark, (np.maximum(a, b) * .85)[:, None])
        return mix(c, light, ((1 - smoothstep(.02, .045, np.abs(v - .10))) * smoothstep(.05, .3, u) * .55)[:, None])
    p.skin = Skin(col, folds)
    p.w = near_w(body, C[row] - O[row] * .0)
    m.add(p)
    # 结：圆鼓鼓一团，站在圈的外面，两边各一道褶
    q = C[0] + O[0] * (off + r[1] * 1.7) + np.array([0, 0, drop])
    kn = Clay(k=.008)
    kn.ell(tuple(q), (knot * 1.12, knot * .86, knot), bone='body', name='knot')
    kp = kn.build(name + '.knot', Skin(col, strokes(dark, [[(q[0] - knot * .62, q[1] - knot, q[2] + knot * .55), (q[0] - knot * .35, q[1] - knot, q[2]),
                                                            (q[0] - knot * .55, q[1] - knot, q[2] - knot * .6)],
                                                           [(q[0] + knot * .55, q[1] - knot, q[2] + knot * .5), (q[0] + knot * .30, q[1] - knot, q[2] - knot * .1)]],
                                                    w=.0055, depth=.05, both=False),
                                       gradient(light, axis=(0, 0, 1), lo=q[2] + knot * .3, hi=q[2] + knot * 1.1, alpha=.5)),
                  tris=90, voxel=.007, face=False, sym=False)
    kp.w = {b: np.full(len(kp.v), float(a[0])) for b, a in near_w(body, q[None]).items()}
    kp = two_flat(kp, axis=(0, -1, .1)); kp.dense = dense
    m.add(kp)
    fl = Quill([(-.012, -.01), (-.030, .035), (-.054, .095), (-.060, .145), (-.036, .190), (.004, .232, 1), (.036, .170), (.044, .115),
                (.034, .055), (.014, -.01)], thick=.034, rim=.008, grid=.075, tol=.003, thin=(1., .55), ink=(1., .7))
    b = fl.b
    sk = fl.paint(col, *(tail_skin(b) if tail_skin else [b.edge(dark, .007), b.line(light, [(-.040, .10), (-.038, .145), (-.012, .195)], .0055)]),
                  b.line(dark, [(-.004, .0), (-.012, .05), (-.020, .10)], .0055), b.line(dark, [(.010, .01), (.014, .055)], .0045))
    w0 = {bb: float(a[0]) for bb, a in near_w(body, q[None]).items() if a[0] > .02}
    spots = [dict(at=q + np.array([sx * knot * .35, knot * .25, -knot * .55]), bone=w0, flip=fp, **kw) for kw, sx, fp in zip(tails, (-1, 1), (False, True))]
    m.add(fl.put(name + '.ends', spots, sk, dense=dense * 1.1))
    return q
