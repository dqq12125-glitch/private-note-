# 回声岛 · 虫、甲壳、花草、毛茸茸的边（试点五做的；别的虫、壳、花也能用）
#
#   fluff(c, center, …)              毛茸茸的边：表面埋一圈小黏土团（大半埋在里面），轮廓成一圈软毛边，不扎手
#   fur_part(c, center, n=…)         在黏土身上插一层毛簇（单独一块零件，颜色画在一张小图上，几百簇也只占一个小方块）
#   bug_wing(outline, at=…, …)       照剪影做一片薄翅，带边和翅脉
#   bug_leg(body, pts, r=…)          带关节的虫腿 / 甲虫的手：一节一节，关节处细一点
#   claws3(at, bone, col)            三个小爪（脚趾、手指）
#   glow_ball(at, r, col, bone)      发光的小球（触角尖）
#   band_layer(col, axis, cuts)      沿一个方向一圈一圈的色带（蜂的条纹、壳上的箍）；bands 是它的简写
#   ring_layer(col, [(u0, u1), …])   沿零件长度（uv.u）画几道环（虫腿的关节、触角的节）
#   plates_layer(center, rows, …)    圆壳上一块一块的甲片：深色箍带 + 铆钉 + 每块上亮下暗
#   shell_cap(c, center, …)          背上的甲壳：一块块鼓起来的甲片、片和片之间压出缝；配 shell_paint 涂箍带和铆钉
#   gear_puff(at, normal, size)      贴在身上的扁齿轮（立体的见 bird.gear）
#   leaf_part(at, dir, face, …)      一片带叶脉的小叶子（leaf_outline 是它的剪影）
#   rose(at, up, size)               照原画的卡通玫瑰：花心一圈一圈卷成螺旋，薄花瓣兜着、瓣边往外卷
# 贴图只占一个方块的办法（凹凸多的小零件导出时不会切出几百个贴图岛）：
#   wrap_decal(part, center, up)     从中心往外投到一张图上（玫瑰、花苞、小皇冠）
#   strip_decal(part)                细管子（藤、触角）的颜色只看长度方向：画成一条色带贴上去
#   flat_decal(part, puff)           扁片（翅、叶、齿轮）的颜色先画成一张图再贴
#   pair_parts(parts)                几块用同一张贴花图的零件（左右一对翅、一圈叶子）合成一块
#   face_normals_fix(part)           薄片零件（花瓣）里反了的顶点法线改用真的面朝向
#   fib_dirs(n)                      球面上均匀的 n 个方向
#   虫翅快振、慢半拍、甩尾巴出招：见 motion.py（Mon(fx=[fx_buzz(…), …])）
import math
import numpy as np
from .base import F32, Part, Skin, catmull, mix, rgb, smoothstep, unit, mirror
from .clay import Clay
from .puff import Puff, smooth_poly
from .paint import aa_mask, _apply

__all__ = ['fluff', 'fur_part', 'bug_wing', 'bug_leg', 'claws3', 'glow_ball', 'band_layer', 'bands', 'ring_layer',
           'plates_layer', 'shell_cap', 'shell_paint', 'gear_puff', 'leaf_part', 'leaf_outline', 'rose',
           'wrap_decal', 'strip_decal', 'flat_decal', 'pair_parts', 'face_normals_fix', 'fib_dirs']


def fib_dirs(n, seed=0):
    """球面上均匀的 n 个方向（斐波那契）"""
    i = np.arange(n) + .5
    phi = np.arccos(1 - 2 * i / n)
    th = math.pi * (1 + 5 ** .5) * i + seed
    return np.stack([np.cos(th) * np.sin(phi), np.sin(th) * np.sin(phi), np.cos(phi)], 1)


def bug_wing(outline, at, dir, face, veins=(), col='#f6f4ec', vein='#9a8670', edge=None, edge_w=.012,
             thick=.022, rim=.007, bend=0, cup=0, size=1., bone='wing.L', name='wing', tris=300, vein_w=.0045,
             tint=None, extra=None):
    """照剪影做一片薄翅（虫、蛾、叶子做的翅都行）：veins 是剪影里的线（每条一串点），edge 是沿边一圈的颜色；
    tint = (颜色, 从哪, 到哪) 从根到尖渐变；extra(puff) → 再加的几层（比如尾巴涂深色）。返回 (Part, Puff)"""
    p = Puff(outline, at=at, dir=dir, face=face, thick=thick, rim=rim, bend=bend, cup=cup, size=size)
    layers = []
    if tint is not None:
        layers.append(p.along(tint[0], tint[1], tint[2], alpha=tint[3] if len(tint) > 3 else 1.))
    if edge is not None:
        layers.append(p.edge(edge, edge_w))
    for v in veins:
        w = vein_w
        if isinstance(v, dict):
            w = v.get('w', vein_w); v = v['pts']
        layers.append(p.line(vein, [tuple(q) for q in np.asarray(v) * size], w))
    if extra is not None:
        layers += list(extra(p))
    part = flat_decal(p.part(name, Skin(col, *layers), bone=bone, tris=tris), p)
    return part, p


def bug_leg(body, pts, r, bone, skin, joint=.78, tris=200, name=None, foot=None, k=.018, reach=.04, until=.35, more=None):
    """带关节的虫腿（或甲虫的手）：沿 pts 的圆管，每个中间点是关节，关节处细到 r·joint，
    两节之间鼓一点。foot=(中心, (rx, ry, rz)) 加个脚掌；more(c) 再往同一块黏土里加东西（钳子、爪）。返回 Part"""
    from .limb import melt
    P = np.asarray(pts, float)
    R = np.asarray(r, float)
    c = Clay(k=k)
    for i in range(len(P) - 1):
        a, b = P[i], P[i + 1]
        ra, rb = R[i], R[i + 1]
        m = (a + b) / 2
        rm = max(ra, rb) * 1.12
        c.tube([tuple(a), tuple(a * .7 + b * .3), tuple(m), tuple(a * .3 + b * .7), tuple(b)],
               r=[ra * joint, rm * .95, rm, rm * .95, rb * joint], bone=bone, name=f'seg{i}')
    if foot is not None:
        c.ell(foot[0], foot[1], bone=bone, name='foot')
    if more is not None:
        more(c)
    p = c.build(name or bone, skin=skin, tris=tris, voxel=.009, face=False, sym=False)
    p.bone, p.w = bone, None
    if body is not None:
        p.uv = np.stack([np.clip(np.linalg.norm(p.v - P[0], axis=1) / max(np.linalg.norm(P[-1] - P[0]), 1e-6), 0, 1),
                         np.zeros(len(p.v))], 1)
        melt(p, body, reach, until)
    return p


def band_layer(col, axis, cuts, origin=(0, 0, 0), soft=.003, prim=None, alpha=1., wave=None):
    """沿 axis 方向的色带：cuts = [(从, 到), …]（到 origin 的距离），带里涂 col；
    wave = (振幅, 圈数) 让带子边缘像毛一样起伏"""
    ax = unit(np.asarray(axis, float)).astype(F32)
    o = np.asarray(origin, F32)
    # 和 axis 垂直的两个方向，算绕一圈的角度
    t1 = unit(np.cross(ax, (0, 0, 1) if abs(ax[2]) < .9 else (1, 0, 0))).astype(F32)
    t2 = np.cross(ax, t1).astype(F32)

    def layer(ctx, cur):
        P = ctx.pos.astype(F32) - o
        s = P @ ax
        if wave is not None:
            th = np.arctan2(P @ t2, P @ t1)
            s = s + F32(wave[0]) * np.abs(np.sin(th * F32(wave[1] / 2)))
        sd = np.full(len(P), F32(1e9))
        for a, b in cuts:
            sd = np.minimum(sd, np.maximum(F32(a) - s, s - F32(b)))
        m = aa_mask(sd, soft)
        return _apply(ctx, cur, col, m, prim=prim, alpha=alpha)
    return layer


bands = band_layer


def glow_ball(at, r, col, bone, name='ball', glow=.85, hi=None, tris=160):
    """会发光的小球（触角尖、灯）：hi 是高光颜色"""
    c = Clay(k=0)
    c.ell(at, r, bone=bone, name=name)
    lay = []
    if hi is not None:
        a = np.asarray(at, float)
        rr = np.asarray([r] * 3 if np.ndim(r) == 0 else r, float)
        lay.append(_spot(hi, a + np.array([-.35, -.55, .55]) * rr, rr[0] * .38))
    p = c.build(name, Skin(col, *lay, shade=0), tris=tris, voxel=max(.004, float(np.min(r)) / 6), face=False, sym=False)
    p.bone, p.w = bone, None
    p.glow = glow
    return p


def _spot(col, c, r, soft=.003):
    c = np.asarray(c, F32)

    def layer(ctx, cur):
        d = np.linalg.norm(ctx.pos.astype(F32) - c, axis=1) - F32(r)
        return mix(cur, col, aa_mask(d.astype(F32), soft)[:, None])
    return layer


def gear_puff(at, normal, size=.12, teeth=8, col='#cb9244', hole='#5a3a22', bone='head', thick=.042, name='gear',
              spin=0., tris=150, rim=None):
    """圆边厚片做的齿轮（比真齿轮省面）：中间一个深色的圆当孔，齿是方头的。
    at 贴在哪、normal 朝哪；返回 Part"""
    R = size / 2
    pts = []
    for i in range(teeth):
        a0 = 2 * math.pi * i / teeth + math.radians(spin)
        w = math.pi / teeth
        for a, r in ((a0 - w * .55, R * .78), (a0 - w * .38, R), (a0 + w * .38, R), (a0 + w * .55, R * .78)):
            pts.append((r * math.cos(a), r * math.sin(a), 1))
    n = unit(np.asarray(normal, float))
    up = np.array([0, 0, 1.]) if abs(n[2]) < .9 else np.array([0, 1., 0])
    y = unit(up - n * (up @ n))
    p = Puff(pts, at=at, dir=tuple(y), face=tuple(n), thick=thick, rim=rim or min(.009, thick * .25))
    p.poly = np.array([q[:2] for q in pts], float)        # 齿轮全是直边：不用细分，算得快
    hub = [(R * .30 * math.cos(t), R * .30 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 12, endpoint=False)]
    ring = [(R * .55 * math.cos(t), R * .55 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 16, endpoint=False)]
    sk = Skin(col, p.fill(mix(col, '#ffffff', .25), ring, alpha=.55), p.fill(hole, hub), shade=.6)
    return flat_decal(p.part(name, sk, bone=bone, tris=tris), p)


def leaf_outline(length=.12, width=.06, tip=.12, base=.08, bulge=.42, n=6):
    """一片叶子的剪影（给 Puff）：根在 (0, 0)，尖在 (0, length)；bulge 最宽处在长度的几成"""
    L, W = length, width / 2
    pts = [(0., 0., 1)]
    ys = np.linspace(0, 1, n + 2)[1:-1]
    right = []
    for t in ys:
        # 从根到尖：根部收一点，最宽在 bulge，尖细
        if t < bulge:
            w = W * (base + (1 - base) * math.sin(.5 * math.pi * t / bulge) ** .8)
        else:
            w = W * math.cos(.5 * math.pi * (t - bulge) / (1 - bulge)) ** (.75 + tip)
        right.append((w, t * L))
    pts += right + [(0., L, 1)] + [(-x, y) for x, y in reversed(right)]
    return pts


def leaf_part(at, dir, face, length=.12, width=.06, col='#85b858', vein='#4d7a3a', edge=None, veins=3,
              thick=.022, bend=-15, cup=.01, bone='body', name='leaf', tris=90, vein_w=.0042, dark=None, bulge=.42, relax=None):
    """一片带叶脉的小叶子（领子、袖口、尾巴尖、花托都能用）：中脉 + 每边 veins 条侧脉；
    dark 是半边深一点的颜色（原画的叶子常这样）。返回 Part"""
    out = leaf_outline(length, width, bulge=bulge)
    p = Puff(out, at=at, dir=dir, face=face, thick=thick, rim=min(.007, thick * .35), bend=bend, cup=cup)
    lay = []
    if dark is not None:
        lay.append(p.half_tint(dark, [(0, 0), (0, length)], sign=1, alpha=.8))
    if edge is not None:
        lay.append(p.edge(edge, .008, alpha=.8))
    lay.append(p.line(vein, [(0, length * .04), (0, length * .5), (0, length * .9)], vein_w))
    for i in range(veins):
        y0 = length * (.22 + .55 * i / max(veins - 1, 1))
        for sgn in (1, -1):
            lay.append(p.line(vein, [(0, y0), (sgn * width * .2, y0 + length * .1), (sgn * width * .34, y0 + length * .2)],
                              vein_w * .75))
    kw = {} if relax is None else {'relax': relax}                       # 小叶子 relax=1 快很多
    return flat_decal(p.part(name, Skin(col, *lay), bone=bone, tris=tris, **kw), p)


def plates_layer(center, rows=(.4, .6, .8), cols=4, col='#a7afb5', hi='#d3d8db', lo='#7d868d', band='#6a5a55',
                 band_w=.028, rivet='#4a4f55', rivet_r=.012, back=(0, 1, 0), soft=.003, prim=None):
    """圆壳上的分块甲片：rows 是横箍的高度（z），每两道箍中间按 cols 块竖着分开（上下两排错开半块）；
    每块上面亮、下面暗，像鼓起来的铁片；横箍上每块中间一颗铆钉"""
    o = np.asarray(center, F32)
    rows = sorted(float(r) for r in rows)
    bk = unit(np.asarray(back, float))
    side = unit(np.cross((0, 0, 1), bk))
    cH, cL, cB, cR, cM = rgb(hi), rgb(lo), rgb(band), rgb(rivet), rgb(col)

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        z = P[:, 2]
        d = P - o
        ang = np.arctan2(d @ side.astype(F32), d @ bk.astype(F32))           # 0 = 正后方
        rad = np.maximum(np.hypot(d[:, 0], d[:, 1]), F32(.05))
        edges = np.array([-9.] + rows + [9.], F32)
        k = np.clip(np.searchsorted(edges, z) - 1, 0, len(rows))                # 第几排
        lo_z, hi_z = edges[k], edges[k + 1]
        lo_z = np.where(k == 0, z.min() - .01, lo_z)
        hi_z = np.where(k == len(rows), z.max() + .01, hi_z)
        t = np.clip((z - lo_z) / np.maximum(hi_z - lo_z, F32(1e-3)), 0, 1)
        # 竖缝：每排错开半块
        step = F32(2 * math.pi / max(cols, 1))
        a2 = ang + np.where(k % 2 == 1, step / 2, F32(0))
        fa = (a2 / step) - np.round(a2 / step)                                  # -0.5..0.5，0 = 缝
        d_v = np.abs(fa) * step * rad
        d_h = np.min(np.abs(z[:, None] - np.array(rows, F32)[None, :]), 1)
        out = cur.copy()
        # 每块的明暗
        shade = np.clip((t - .55) / .45, 0, 1)[:, None]
        dark = np.clip((.22 - t) / .22, 0, 1)[:, None]
        mid = np.clip(1 - np.abs(fa) * 2.2, 0, 1)[:, None]
        base = cM[None, :] * (1 - shade * mid) + cH[None, :] * (shade * mid)
        base = base * (1 - dark * .8) + cL[None, :] * (dark * .8)
        # 靠近竖缝的两边也压暗一点，整块看着是鼓起来的
        edge = np.clip((np.abs(fa) - .34) / .16, 0, 1)[:, None] * (k > 0)[:, None]
        base = base * (1 - edge * .55) + cL[None, :] * (edge * .55)
        pm = _prim_ok_l(ctx, prim)
        out = np.where(pm[:, None], base, out)
        # 箍带
        mb = np.maximum(aa_mask(d_h - F32(band_w / 2), soft), aa_mask(d_v - F32(band_w * .45), soft) * (k > 0) * (k < len(rows) + 1))
        out = np.where(pm[:, None], out * (1 - mb[:, None]) + cB[None, :] * mb[:, None], out)
        # 铆钉：横箍上每块中间
        ri = np.argmin(np.abs(z[:, None] - np.array(rows, F32)[None, :]), 1)
        fr = (ang + np.where(ri % 2 == 1, F32(0), step / 2)) / step
        fr = (fr - np.round(fr)) * step * rad
        dr = np.hypot(fr, d_h)
        mr = aa_mask(dr - F32(rivet_r), soft)
        out = np.where(pm[:, None], out * (1 - mr[:, None]) + cR[None, :] * mr[:, None], out)
        mh = aa_mask(np.hypot(fr + rivet_r * .3, d_h - rivet_r * .35) - F32(rivet_r * .38), soft)
        out = np.where(pm[:, None], out * (1 - mh[:, None]) + cH[None, :] * mh[:, None], out)
        return out
    return layer


def _prim_ok_l(ctx, prim):
    """prim 过滤（None = 全部）"""
    if prim is None or ctx.prim is None:
        return np.ones(len(ctx.pos), bool)
    ids = np.atleast_1d(np.asarray(prim, int))
    return np.isin(ctx.prim, ids)


def claws3(at, bone, col='#c9d0d4', n=3, spread=.03, length=.05, r=.017, dir=(0, -1, -.35), name='claws', tris=120):
    """脚尖 / 手尖一排小爪（圆头的，不扎手）：at 是中间那个爪的根"""
    c = Clay(k=.012)
    at = np.asarray(at, float)
    dv = unit(np.asarray(dir, float))
    for i in range(n):
        dx = (i - (n - 1) / 2) * spread
        a = at + np.array([dx, 0, 0])
        b = a + dv * length + np.array([dx * .4, 0, 0])
        c.cone(tuple(a), tuple(b), r, r * .35, round=.006, bone=bone)
    return wrap_decal(c.build(name, Skin(col), tris=tris, voxel=.006, face=False, sym=False), at - dv * .01, dv)


def fur_part(c, center, n=120, length=.07, width=.05, flow=(0, 0, -1), keep=None, seed=3, sink=.55, lift=.45,
             cols=(('#cb9244', '#f8d256'),), pick=None, sides=4, name='fur', soft=.3, jitter=.25, bend=.35, line=.45):
    """毛簇零件：从 center 往外打一圈射线落到黏土 c 的表面，每个落点插一簇弯弯的小锥（根埋进身子）。
    flow = 毛往哪边倒（函数也行：flow(P, N) → (m,3)）；keep(P, N) → 哪些落点要毛；
    cols = [(根色, 尖色), …] 几种毛色，pick(P) → 每簇用第几种（比如条纹里用深色）；
    soft = 法线往身子表面的法线靠几成（越大越像一层软毛；超过 .4 底下的面会算成翻面）；line = 描边粗细（每簇都描会像松果，淡一点）。
    只在 +x 半边打点再左右翻（对称）；权重跟着落点处黏土的骨头走"""
    rng = np.random.default_rng(seed)
    D = fib_dirs(n * 2, seed)
    D = D[D[:, 0] > -.02]
    P, N, hit = c.surface(center, D)
    P, N = P[hit], N[hit]
    if keep is not None:
        k = keep(P, N); P, N = P[k], N[k]
    # 左右翻
    side = P[:, 0] > .02
    P = np.vstack([P, P[side] * [-1, 1, 1]]); N = np.vstack([N, N[side] * [-1, 1, 1]])
    m = len(P)
    if callable(flow):
        Fl = np.asarray(flow(P, N), float)
    else:
        Fl = np.tile(np.asarray(flow, float), (m, 1))
    Fl = Fl + rng.normal(0, jitter, (m, 3)) * [1, 1, 1]
    T = Fl - N * np.sum(Fl * N, 1, keepdims=True)
    T = T / np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-6)
    L = length * rng.uniform(.8, 1.15, m)
    W = width * rng.uniform(.85, 1.15, m)
    ci = np.zeros(m, int) if pick is None else np.clip(np.asarray(pick(P), int), 0, len(cols) - 1)
    V, F, UV, R = [], [], [], []
    ang = np.linspace(0, 2 * np.pi, sides, endpoint=False) + np.pi / 2       # 一个角朝下贴着身子，没有面正对着身子（不然算翻面）
    for i in range(m):
        p, nrm, t = P[i], N[i], T[i]
        a = p - nrm * W[i] * sink
        tipv = unit(t + nrm * lift)
        mid = p + unit(t * (1 - bend) + nrm) * L[i] * .45
        tip = p + tipv * L[i]
        b1 = unit(np.cross(nrm, t)); b2 = np.cross(t, b1)
        base = len(V)
        for ring, (o, r_) in enumerate(((a, W[i]), (mid, W[i] * .62))):
            ax = unit(tip - o)
            e1 = unit(np.cross(ax, b2)) if np.linalg.norm(np.cross(ax, b2)) > 1e-4 else b1
            e2 = np.cross(ax, e1)
            for j, g in enumerate(ang):
                q = o + (e1 * math.cos(g) + e2 * math.sin(g) * .75) * r_
                V.append(q)
                UV.append(((ci[i] + .5 + .28 * math.cos(g)) / len(cols), .02 + ring * .5))
                R.append(p)
        V.append(tip); UV.append(((ci[i] + .5) / len(cols), .98)); R.append(p)
        tp = base + 2 * sides
        for j in range(sides):
            j2 = (j + 1) % sides
            F.append([base + j, base + j2, base + sides + j2]); F.append([base + j, base + sides + j2, base + sides + j])
            F.append([base + sides + j, base + sides + j2, tp])
    V = np.asarray(V, float)
    # 法线：按真的面算（不然底下那一面会算成翻面），再往身子表面的法线靠 soft 成
    Fa = np.asarray(F, int)
    fn = np.cross(V[Fa[:, 1]] - V[Fa[:, 0]], V[Fa[:, 2]] - V[Fa[:, 0]])
    gn = np.zeros_like(V)
    for k in range(3):
        np.add.at(gn, Fa[:, k], fn)
    gn /= np.maximum(np.linalg.norm(gn, axis=1, keepdims=True), 1e-12)
    rn = np.asarray([N[i] for i in range(m) for _ in range(2 * sides + 1)], float)
    up = np.clip(np.sum(gn * rn, 1, keepdims=True), 0, 1)                   # 只把朝外的点往表面法线靠
    NN = gn + rn * (soft * up)
    NN /= np.maximum(np.linalg.norm(NN, axis=1, keepdims=True), 1e-12)
    # 色带小图：每种毛色一列，从下（根）到上（尖）渐变
    H, Wc = 32, 8
    img = np.zeros((H, Wc * len(cols), 4), np.uint8)
    for j, (c0, c1) in enumerate(cols):
        a0, a1 = np.asarray(rgb(c0), float), np.asarray(rgb(c1), float)
        for r_ in range(H):
            v = 1 - (r_ + .5) / H
            t_ = smoothstep(.05, .75, v)
            col = a0 * (1 - t_) + a1 * t_
            img[r_, j * Wc:(j + 1) * Wc, :3] = np.clip(np.round(col * 255), 0, 255)
    img[..., 3] = 255
    w = c.weights_at(np.asarray(R, F32))
    p = Part(name, V, np.asarray(F, int), skin=Skin(cols[0][1]), w={k: np.asarray(v, float) for k, v in w.items()},
             n=np.asarray(NN, float), img=img, img_uv=np.asarray(UV, float), line=line)
    return p


def flat_decal(part, puff, res=72):
    """把 Puff 做的扁片零件的皮先在剪影平面里画成一张小图（翅脉、叶脉、边都在图上），零件改成按图贴色。
    导出时这块只算一个 UV 岛（不然翅膀、齿轮的边会被切成几十个小岛，贴图装箱很慢）"""
    from .base import Ctx
    lo, hi = np.asarray(puff.lo, float), np.asarray(puff.hi, float)
    pad = (hi - lo) * .04 + .004
    lo, hi = lo - pad, hi + pad
    span = hi - lo
    nx = int(np.clip(res * span[0] / max(span), 12, res)); ny = int(np.clip(res * span[1] / max(span), 12, res))
    xs = lo[0] + (np.arange(nx) + .5) / nx * span[0]
    ys = lo[1] + (np.arange(ny) + .5) / ny * span[1]
    X, Y = np.meshgrid(xs, ys)                                    # 行 = y 从小到大
    P = np.array([puff.at(x, y) for x, y in zip(X.ravel(), Y.ravel())], float)
    nrm = np.tile(puff.M[:, 2], (len(P), 1))
    uv = np.stack([np.clip(Y.ravel() / max(puff.len, 1e-6), 0, 1),
                   .25 + .5 * (X.ravel() - puff.lo[0]) / max(puff.hi[0] - puff.lo[0], 1e-6)], 1)
    ctx = Ctx(P.astype(F32), nrm.astype(F32), uv=uv.astype(F32), ao=np.ones(len(P), F32), prim=None)
    col = part.skin.eval(ctx).reshape(ny, nx, 3)
    img = np.zeros((ny, nx, 4), np.uint8)
    img[..., :3] = np.clip(np.round(col[::-1] * 255), 0, 255)  # 图的第一行在上面（v 向上）
    img[..., 3] = 255
    x, y, _ = puff.local(part.v)
    part.img = img
    part.img_uv = np.stack([(x - lo[0]) / span[0], (y - lo[1]) / span[1]], 1)
    return part


def ring_layer(col, spans, soft=.02, alpha=1., prim=None):
    """沿零件自己的长度方向（ctx.uv 的 u，根 0 → 尖 1）画几道环：spans = [(u0, u1), …]。零件没有 uv 就不画"""
    c = rgb(col)

    def layer(ctx, cur):
        if ctx.uv is None:
            return cur
        u = np.asarray(ctx.uv, float)[:, 0]
        a = np.zeros(len(u))
        for u0, u1 in spans:
            a = np.maximum(a, smoothstep(u0 - soft, u0 + soft, u) * (1 - smoothstep(u1 - soft, u1 + soft, u)))
        if prim is not None and ctx.prim is not None:
            a = a * np.isin(ctx.prim, prim)
        a = (a * alpha)[:, None]
        return cur * (1 - a) + c[None, :] * a
    return layer


def _tris(f):
    """面 → 三角形 (m,3)"""
    out = []
    for q in f:
        q = list(q)
        for i in range(1, len(q) - 1):
            out.append((q[0], q[i], q[i + 1]))
    return np.asarray(out, int)


def _part_ctx(part, P, N, bary=None, tri=None):
    """给图上的点做上色用的 Ctx：uv、prim 从零件的顶点插值 / 取最近"""
    from .base import Ctx
    uv = prim = None
    if part.uv is not None and tri is not None:
        uv = np.einsum('ij,ijk->ik', bary, np.asarray(part.uv, float)[tri]).astype(F32)
    if part.prim is not None and tri is not None:
        pp = np.asarray(part.prim)[tri]
        prim = pp[np.arange(len(pp)), np.argmax(bary, 1)]
    return Ctx(P.astype(F32), N.astype(F32), uv=uv, ao=np.ones(len(P), F32), prim=prim)


def _shade_dilate(part, ctx, col, valid, H, W):
    try:
        from .export import _apply_builtin_shade, _dilate_borders
    except Exception:
        _apply_builtin_shade = _dilate_borders = None
    if _apply_builtin_shade is not None and part.skin.shade > 0:
        col = _apply_builtin_shade(np.asarray(col, F32), ctx, part.skin.shade)
    img = np.zeros((H, W, 3), F32)
    img.reshape(-1, 3)[valid.ravel()] = col
    if _dilate_borders is not None:
        img = _dilate_borders(img, valid, iters=8)
    return img


def wrap_decal(part, center, up=(0, 0, 1), res=112):
    """凹凸多的小零件（玫瑰、花苞、皇冠）：从 center 往四周看，把最外面一层的颜色画进一张方图
    （八面体展开：up 那一面在图中间，没有接缝；接缝都在背着 up 的那半边，放在看不见的地方），零件改成按图贴色。
    这样一整块只算一个 UV 岛。代价：同一方向上里外两层花瓣是同一个颜色"""
    c0 = np.asarray(center, float)
    upv = unit(np.asarray(up, float))
    e1 = unit(np.cross(upv, [0, -1, 0]) if abs(upv[1]) < .9 else np.cross(upv, [1, 0, 0]))
    e2 = np.cross(upv, e1)
    V = np.asarray(part.v, float)
    d = V - c0
    loc = np.stack([d @ e1, d @ e2, d @ upv], 1)
    dist = np.linalg.norm(loc, axis=1)
    p = loc / np.maximum(np.abs(loc).sum(1, keepdims=True), 1e-9)
    u, v = p[:, 0].copy(), p[:, 1].copy()
    low = p[:, 2] < 0
    u[low] = (1 - np.abs(p[low, 1])) * np.sign(p[low, 0])
    v[low] = (1 - np.abs(p[low, 0])) * np.sign(p[low, 1])
    UV = np.stack([(u + 1) / 2, (v + 1) / 2], 1)
    T = _tris(part.f)
    H = W = res
    depth = np.full((H, W), -1.0)
    tid = np.full((H, W), -1, int)
    bw = np.zeros((H, W, 3))
    Nv = np.asarray(part.n, float) if part.n is not None else None
    for k, (a, b, c) in enumerate(T):
        pa, pb, pc = UV[a] * [W, H], UV[b] * [W, H], UV[c] * [W, H]
        if max(np.ptp([pa[0], pb[0], pc[0]]), np.ptp([pa[1], pb[1], pc[1]])) > W * .45:
            continue                                                # 跨了背面的折缝，不画
        x0, x1 = int(max(0, np.floor(min(pa[0], pb[0], pc[0]) - .5))), int(min(W - 1, np.ceil(max(pa[0], pb[0], pc[0]))))
        y0, y1 = int(max(0, np.floor(min(pa[1], pb[1], pc[1]) - .5))), int(min(H - 1, np.ceil(max(pa[1], pb[1], pc[1]))))
        if x1 < x0 or y1 < y0:
            continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
        den = (pb[1] - pc[1]) * (pa[0] - pc[0]) + (pc[0] - pb[0]) * (pa[1] - pc[1])
        if abs(den) < 1e-12:
            continue
        l0 = ((pb[1] - pc[1]) * (X - pc[0]) + (pc[0] - pb[0]) * (Y - pc[1])) / den
        l1 = ((pc[1] - pa[1]) * (X - pc[0]) + (pa[0] - pc[0]) * (Y - pc[1])) / den
        l2 = 1 - l0 - l1
        inside = (l0 > -.02) & (l1 > -.02) & (l2 > -.02)
        if not inside.any():
            continue
        z = l0 * dist[a] + l1 * dist[b] + l2 * dist[c]
        ys, xs = np.nonzero(inside)
        zz = z[ys, xs]
        gy, gx = ys + y0, xs + x0
        better = zz > depth[gy, gx]
        gy, gx = gy[better], gx[better]
        depth[gy, gx] = zz[better]
        tid[gy, gx] = k
        bw[gy, gx] = np.stack([l0[ys, xs][better], l1[ys, xs][better], l2[ys, xs][better]], 1)
    valid = tid >= 0
    tri = T[tid[valid]]
    bary = np.clip(bw[valid], 0, 1)
    bary = bary / np.maximum(bary.sum(1, keepdims=True), 1e-9)
    P = np.einsum('ij,ijk->ik', bary, V[tri])
    if Nv is not None:
        N = np.einsum('ij,ijk->ik', bary, Nv[tri])
        N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    else:
        N = unit(P - c0)
    ctx = _part_ctx(part, P, N, bary, tri)
    col = part.skin.eval(ctx)
    img = _shade_dilate(part, ctx, col, valid, H, W)
    out = np.zeros((H, W, 4), np.uint8)
    out[..., :3] = np.clip(np.round(img[::-1] * 255), 0, 255)       # 第一行在上面（v 向上）
    out[..., 3] = 255
    part.img, part.img_uv = out, UV
    return part


def strip_decal(part, bins=48):
    """细管子（藤、触角、细腿）：颜色只随长度（uv.u）变，就把每一段的平均颜色画成一条色带贴上去（一个 UV 岛）。
    零件要有 uv（黏土、limb 做的都有）"""
    if part.uv is None:
        return part
    from .base import Ctx
    V = np.asarray(part.v, float)
    N = np.asarray(part.n, float) if part.n is not None else np.tile([0, 0, 1.], (len(V), 1))
    uv = np.asarray(part.uv, float)
    ctx = Ctx(V.astype(F32), N.astype(F32), uv=uv.astype(F32), ao=np.ones(len(V), F32),
              prim=None if part.prim is None else np.asarray(part.prim))
    col = np.asarray(part.skin.eval(ctx), float)
    b = np.clip((uv[:, 0] * bins).astype(int), 0, bins - 1)
    img = np.zeros((4, bins, 4), np.uint8)
    last = col.mean(0)
    for i in range(bins):
        m = b == i
        if m.any():
            last = col[m].mean(0)
        img[:, i, :3] = np.clip(np.round(last * 255), 0, 255)
    img[..., 3] = 255
    part.img = img
    part.img_uv = np.stack([(b + .5) / bins * 0 + np.clip(uv[:, 0], 0, 1) * (bins - 1) / bins + .5 / bins,
                            .25 + .5 * np.abs(2 * (uv[:, 1] % 1.) - 1)], 1)
    return part


def fluff(c, center, n=80, r=(.05, .07), sink=.6, keep=None, flow=None, k=.02, seed=5, stretch=1.35,
          name='fluff', crease=0., bones=None, flat=.8):
    """毛茸茸的边：从 center 往外打射线落到黏土 c 的表面，每个落点埋一个小椭球团（顺着毛倒的方向拉长 stretch 倍，
    sink = 中心埋进表面几成半径），一圈团子的轮廓就是一圈软软的毛边，不扎手、法线是圆的。
    keep(P, N) → 要哪些落点；flow 毛往哪边倒（向量或 flow(P, N)）；只打 +x 半边、左右对称加。
    返回 (新块的编号列表, 落点 P)"""
    rng = np.random.default_rng(seed)
    D = fib_dirs(n * 2, seed)
    D = D[D[:, 0] >= -.01]
    P, N, hit = c.surface(center, D)
    P, N = np.asarray(P, float)[hit], np.asarray(N, float)[hit]
    if keep is not None:
        kk = np.asarray(keep(P, N), bool)
        P, N = P[kk], N[kk]
    if flow is None:
        Fl = np.tile([0., 0., -1.], (len(P), 1))
    elif callable(flow):
        Fl = np.asarray(flow(P, N), float)
    else:
        Fl = np.tile(np.asarray(flow, float), (len(P), 1))
    W = c.weights_at(P.astype(F32)) if bones is None else None
    i0 = len(c.prims)
    for i, (p, nrm) in enumerate(zip(P, N)):
        rr = float(rng.uniform(r[0], r[1]))
        t = Fl[i] - nrm * float(Fl[i] @ nrm)
        if np.linalg.norm(t) < 1e-4:
            t = np.cross(nrm, [1., 0, 0])
        t = unit(t)
        b = np.cross(nrm, t)
        M = np.stack([t, b, nrm], 1)
        cen = p - nrm * rr * sink + t * rr * .3                  # 往毛倒的方向挪一点，像一撮毛
        bone = bones if bones is not None else max(W, key=lambda kk: W[kk][i])
        c.ell(tuple(cen), (rr * stretch, rr, rr * flat), rot=M, bone=bone, k=k, crease=crease,
              both=bool(p[0] > .02), name=f'{name}{i}')
    return list(range(i0, len(c.prims))), P


def _ell_d(Q, R):
    """椭球的近似距离（Q 相对中心，R 三个半径）"""
    k0 = np.linalg.norm(Q / R, axis=-1)
    k1 = np.linalg.norm(Q / (R * R), axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)


class _ShellInfo:
    def __init__(self, **kw):
        self.__dict__.update(kw)

    def edge(self, P):
        """表面上的点 → (离最近的缝多远, 第几片)"""
        Q = (np.asarray(P, float) - self.c) / self.R
        dn = Q / np.maximum(np.linalg.norm(Q, axis=-1, keepdims=True), 1e-9)
        cs = dn @ self.S.T
        i2 = np.argpartition(-cs, 1, axis=-1)[..., :2]                  # 只要最近的两片（比整排快）
        v2 = np.take_along_axis(cs, i2, -1)
        sw = v2[..., 1] > v2[..., 0]
        c1 = np.where(sw, v2[..., 1], v2[..., 0])
        c2 = np.where(sw, v2[..., 0], v2[..., 1])
        e = (np.arccos(np.clip(c2, -1, 1)) - np.arccos(np.clip(c1, -1, 1))) * .5 * self.ravg
        return e, np.where(sw, i2[..., 1], i2[..., 0])


def shell_cap(c, center, radii, seeds, cut=((0, -1, .3), .0), thick=.06, inner=(0, .02, -.02), bulge=.026, groove=.014,
              gw=.02, pw=.06, bone='body', bones=None, k=.02, crease=.3, name='shell', rivets=None, rivet_r=.016):
    """背上的甲壳（加进黏土 c）：外面一个椭球（center、radii），里面掏空 thick 厚（inner = 掏空的椭球往哪挪），
    前面按 cut = (朝前的方向, 偏移) 切掉（切口圆边；cut 也可以是函数 f(P) → >0 的地方切掉）；表面按 seeds（从中心看的方向）分成一块块甲片：
    每片鼓起 bulge（边上 pw 宽的斜坡），片和片之间压一道 groove 深、gw 宽的缝。
    rivets = 每道缝上放几颗铆钉（小圆包，None = 不放）。返回 _ShellInfo（给 shell_paint）"""
    C = np.asarray(center, float)
    R = np.asarray(radii, float)
    S = unit(np.asarray(seeds, float))
    Ri = R - thick
    Ci = C + np.asarray(inner, float)
    if callable(cut):
        cutf = cut
    else:
        cn = unit(np.asarray(cut[0], float))
        co = float(cut[1])
        cutf = lambda P: (np.asarray(P, float) - C) @ cn - co
    info = _ShellInfo(cut=cutf, c=C, R=R, S=S, ravg=float(np.mean(R)), Ci=Ci, Ri=Ri, gw=gw, prims=[])

    def fn(P):
        sh = P.shape
        Pf = P.reshape(-1, 3).astype(float)
        Q = Pf - C
        d_out = _ell_d(Q, R)
        e, _ = info.edge(Pf)
        dc = cutf(Pf)                                                # 前面切掉
        g_fade = smoothstep(0, .06, -dc)                             # 甲片和缝到切口边上慢慢变平，不在壳边上咬出缺口
        lift = (bulge * np.sqrt(smoothstep(0, pw, e)) - groove * (1 - smoothstep(0, gw, e))) * g_fade
        d_out = d_out - lift
        d_in = _ell_d(Pf - Ci, Ri)
        d = np.maximum(d_out, -d_in)
        kk = .012
        h = np.clip(.5 + .5 * (dc - d) / kk, 0, 1)
        d = dc * h + d * (1 - h) + kk * h * (1 - h)                   # 圆圆的切口
        return (d * .9).reshape(sh[:-1]).astype(F32)
    lo = C - R - .05
    hi = C + R + .05
    i0 = len(c.prims)
    c.sdf(fn, (lo, hi), bone=bone, bones=bones, k=k, crease=crease, name=name)
    # 铆钉：相邻两片的分界线上
    rv = []
    if rivets:
        for i in range(len(S)):
            for j in range(i + 1, len(S)):
                mdir = unit(S[i] + S[j])
                cs = S @ mdir
                top = np.argsort(-cs)[:2]
                if set(top) != {i, j} or cs[top[1]] < cs[top[0]] - 1e-6:
                    continue
                ax = unit(np.cross(S[i], S[j]))
                for t in np.linspace(-.5, .5, rivets + 2)[1:-1]:
                    dd = unit(mdir * math.cos(t * .5) + ax * math.sin(t * .5))
                    p = C + R * dd
                    if float(np.ravel(cutf(p[None]))[0]) > -.07:
                        continue
                    rv.append(p)
        for q, p in enumerate(rv):
            nrm = unit((p - C) / (R * R))
            c.ell(tuple(p + nrm * (-groove * .4)), rivet_r, bone=bone, bones=bones, k=.004, name=f'{name}_rivet{q}')
    info.rivets = np.asarray(rv).reshape(-1, 3)
    info.prims = list(range(i0, len(c.prims)))
    return info


def shell_paint(info, col, strap, rivet='#4a4f55', hi=None, lo=None, inner=None, strap_w=None, soft=.003, prim=None):
    """甲壳的颜色：缝里是箍带色 strap（宽 strap_w），每片中间亮 hi、靠边暗 lo；壳里面（掏空的那面）涂 inner；铆钉 rivet"""
    cM, cS, cR = rgb(col), rgb(strap), rgb(rivet)
    cH = rgb(hi) if hi else cM
    cL = rgb(lo) if lo else cM
    cI = rgb(inner) if inner else cL
    sw = info.gw if strap_w is None else strap_w

    def layer(ctx, cur):
        P = ctx.pos.astype(float)
        pm = np.ones(len(P), bool) if (prim is None or ctx.prim is None) else np.isin(ctx.prim, prim)
        if not pm.any():
            return cur
        e, _ = info.edge(P)
        out = cur.copy()
        t = np.clip(e / .09, 0, 1)[:, None]                            # 离缝越远越亮
        base = cL[None, :] * (1 - t) + cH[None, :] * t
        base = base * .5 + cM[None, :] * .5
        ins = (_ell_d(P - info.Ci, info.Ri) > -.004) & (_ell_d(P - info.c, info.R) < -.012)   # 壳里面那层
        base[ins] = cI
        out[pm] = base[pm]
        mb = aa_mask((e - sw * .5).astype(F32), soft) * ~ins
        out[pm] = out[pm] * (1 - mb[pm, None]) + cS[None, :] * mb[pm, None]
        if len(info.rivets):
            d = np.min(np.linalg.norm(P[:, None, :] - info.rivets[None, :, :], axis=-1), 1) if len(P) * len(info.rivets) < 4e7 else None
            if d is not None:
                mr = aa_mask((d - .017).astype(F32), soft)
                out[pm] = out[pm] * (1 - mr[pm, None]) + cR[None, :] * mr[pm, None]
        return out
    return layer


def _rose_sdf(o, u, x0, y0, R, spiral, petals, core):
    """玫瑰的距离场：中间一张卷成螺旋的花瓣 + 一片片弯成弧的薄花瓣 + 底下的花托"""
    def fn(P):
        sh = P.shape
        Q = P.reshape(-1, 3).astype(float) - o
        h = Q @ u
        px, py = Q @ x0, Q @ y0
        rho = np.hypot(px, py)
        phi = np.arctan2(py, px)
        d = _ell_d(Q - u * core[0], np.array([core[1], core[1], core[2]]))       # 花托（u 朝上时 z 半径就是第三个）
        if spiral:
            a, b, turns, th, h0, h1, h2 = spiral
            # 阿基米德螺旋：rho = a + b·θ，找最近的那一圈
            th_ = np.mod(phi, 2 * np.pi)
            kk = np.clip(np.round((rho - a - b * th_) / (2 * np.pi * b)), 0, turns - 1)
            q = rho - (a + b * (th_ + 2 * np.pi * kk))
            top = h1 + (h2 - h1) * np.clip((rho - a) / max(b * 2 * np.pi * turns, 1e-6), 0, 1)
            dz = np.maximum(h - top, h0 - h)
            ds = np.abs(q) - th
            # 螺旋外头的尾巴收住：超过最后一圈的地方不算
            out = rho - (a + b * 2 * np.pi * turns) - th
            ds = np.maximum(ds, out)
            dsp = np.minimum(np.maximum(ds, dz), 0) + np.hypot(np.maximum(ds, 0), np.maximum(dz, 0))
            d = np.minimum(d, dsp)
        for (ph0, half, r0, H, tilt, roll, th) in petals:
            hh = np.clip(h, 0, None)
            rc = r0 + math.tan(tilt) * hh + roll * np.maximum(0, hh - .55 * H) ** 2 / max(H, 1e-6)
            dphi = np.mod(phi - ph0 + np.pi, 2 * np.pi) - np.pi
            s = dphi * rc
            A = half * rc * (.55 + .45 * np.clip(h / (.6 * H), 0, 1))
            topz = H * (1 - .22 * np.clip(dphi / half, -1, 1) ** 2)
            d2 = np.maximum(np.maximum(np.abs(s) - A, h - topz), -h - .02)
            dq = np.abs(rho - rc) - th
            dp = np.minimum(np.maximum(d2, dq), 0) + np.hypot(np.maximum(d2, 0), np.maximum(dq, 0))
            d = np.minimum(d, dp)
        return (d * .85).reshape(sh[:-1]).astype(F32)
    return fn


def rose(at, up=(0, 0, 1), size=.3, col='#e2455a', dark='#a3233d', light='#f7889a', bone='head', name='rose',
             tris=1100, spiral=(.06, .50, 2.2), rings=((5, .40, 1.00, 50, 10, .25), (6, .56, .86, 44, 26, .55)),
             core=(.25, .42, .32), th=.032, voxel=None, spin=20., front=(0, -1, 0), line=.65):
    """更像原画的玫瑰（一整块）：中间一张花瓣卷成螺旋（从上面看是个漩涡，spiral = (起点半径, 外圈半径, 几圈)，都按半径 R = size/2），
    外面 rings 圈薄花瓣兜着往外张、瓣边往外卷：(几瓣, 离中心, 高, 半个瓣占几度, 往外张几度, 瓣边往外卷多少)。
    颜色：根上深 dark、瓣边亮 light。返回 Part（已贴成一个 UV 岛）"""
    R = float(size) / 2
    o = np.asarray(at, float)
    u = unit(np.asarray(up, float))
    f0 = np.asarray(front, float)
    x0 = unit(np.cross(f0, u)) if np.linalg.norm(np.cross(f0, u)) > 1e-4 else unit(np.cross((1, 0, 0), u))
    y0 = np.cross(u, x0)
    t = th * R
    sp = None
    if spiral:
        a, rmax, turns = spiral
        b = (rmax - a) * R / (2 * math.pi * turns)
        sp = (a * R, b, turns, t, .05 * R, .78 * R, .98 * R)
    pet = []
    ph = math.radians(spin)
    for ri, ring in enumerate(rings):
        n, r0, H, half, tilt, roll = ring[:6]
        for i in range(n):
            a_ = ph + 2 * math.pi * (i + .5 * ri) / n + .25 * ri
            pet.append((a_, math.radians(half), r0 * R, H * R, math.radians(tilt), roll * R, t))
    core_ = (core[0] * R, core[1] * R, core[2] * R)
    fn = _rose_sdf(o, u, x0, y0, R, sp, pet, core_)
    c = Clay(k=0)
    ext = R * 1.3                                                    # 花瓣最外到 ~1.15R，框小一点算得快
    c.sdf(fn, (o - ext, o + ext), bone=bone, k=0, name=name)
    Hmax = max([p[3] for p in pet] + [R]) if pet else R

    def lay(ctx, cur):
        Pp = ctx.pos.astype(float) - o
        hgt = Pp @ u
        out = cur.copy()
        cl, cd = rgb(light), rgb(dark)
        tl = np.clip((hgt / Hmax - .55) / .4, 0, 1)[:, None]
        out = out * (1 - tl * .45) + cl[None, :] * (tl * .45)
        td = np.clip((.35 - hgt / Hmax) / .35, 0, 1)[:, None]
        out = out * (1 - td * .7) + cd[None, :] * (td * .7)
        return out
    vox = voxel or max(.0032, t * .75)
    part = c.build(name, Skin(col, lay), tris=tris, voxel=vox, face=False, sym=False, relax=1, line=line)
    face_normals_fix(part)
    return wrap_decal(part, o + u * .35 * R, u)


def face_normals_fix(part, thr=.5):
    """薄片零件（花瓣）：距离场的法线在很薄的地方会反，和真的面朝向对不上的顶点改用面法线"""
    if part.n is None:
        return part
    T = _tris(part.f)
    V = np.asarray(part.v, float)
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    gn = np.zeros_like(V)
    for k in range(3):
        np.add.at(gn, T[:, k], fn)
    gn /= np.maximum(np.linalg.norm(gn, axis=1, keepdims=True), 1e-12)
    n = np.asarray(part.n, float).copy()
    bad = np.sum(n * gn, 1) < thr
    n[bad] = gn[bad]
    part.n = n.astype(np.asarray(part.n).dtype)
    return part


def pair_parts(parts, name=None):
    """几块用同一张贴花图的零件（左右一对翅、一圈一样的叶子）合成一块：贴图里只画一份，省贴图。
    每块原来跟哪根骨头，合起来以后照样跟（按点记权重）。图用第一块的"""
    parts = [p for p in parts if p is not None]
    p0 = parts[0]
    V, F, Nn, IU, UV = [], [], [], [], []
    W = {}
    off = 0
    total = sum(len(p.v) for p in parts)
    for p in parts:
        n = len(p.v)
        V.append(np.asarray(p.v, float))
        F += [[int(q) + off for q in f] for f in p.f]
        Nn.append(np.asarray(p.n, float) if p.n is not None else np.tile([0, 0, 1.], (n, 1)))
        IU.append(np.asarray(p.img_uv, float))
        UV.append(np.asarray(p.uv, float) if p.uv is not None else np.zeros((n, 2)))
        if p.w:
            for b, a in p.w.items():
                W.setdefault(b, np.zeros(total))[off:off + n] += np.asarray(a, float)
        else:
            W.setdefault(p.bone, np.zeros(total))[off:off + n] += 1
        off += n
    q = Part(name or p0.name, np.vstack(V), F, skin=p0.skin, bone=p0.bone, w=W, n=np.vstack(Nn), uv=np.vstack(UV),
             img=p0.img, img_uv=np.vstack(IU), glow=p0.glow, line=p0.line, dense=p0.dense, loose=p0.loose, keep=p0.keep)
    return q
