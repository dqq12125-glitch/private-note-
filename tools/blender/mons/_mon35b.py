# 第 mon-35 批返工用的私有小工具（下划线开头，all.js 不会把它当怪兽；_mon35.py 不动，这里只补它没有的）：
#   ride(m, zt, belly, …)            四脚坐骑的蹲下：前腿往前趴平、后腿收短，脚一直踩在地上，肚子落到贴地；顺手把几条动作收一收
#   soft_nrm(零件, [(中心, 半径)…], k)  毛的法线借里面那团圆球的：一绺一绺的外形还在，表面不再是一块一块的平面
#   zig(色, 中心, z0, 齿高, 几齿, …)      绕着身子一圈锯齿边的深色（画出来的毛尖影子）
#   fur_lock(m, 点列, 宽, 厚, …)        一绺单独的大毛：根粗、往尖收成一个真的尖，截面扁扁的，边是圆滑的
#   swing(m, 骨头, 倍数)                走和跑的摆腿收小（步幅跟着改，脚不打滑）
import math
import numpy as np
from kit.base import F32, Part, catmull, rgb, smoothstep, unit
from mons._fly43 import R, X, Y, Z, ss
from mons._ride43 import ride_clips


def soft_nrm(part, balls, k=.65):
    """balls 可以有好几个球，每个点用离它最近的那个（按归一化距离）"""
    V = np.asarray(part.v, float)
    best = np.full(len(V), 1e9); N = np.zeros_like(V)
    for c, r in balls:
        q = (V - np.asarray(c, float)) / np.asarray(r, float)
        d = np.linalg.norm(q, axis=1)
        n = unit(q / np.asarray(r, float) + 1e-12)
        s = d < best
        best = np.where(s, d, best); N[s] = n[s]
    part.n = unit((1 - k) * np.asarray(part.n, float) + k * N)
    return part


def nrm_out(part, least=.12):
    """修顺了的法线不许和旁边任何一个面反着：反了的点一点点退回这块网格自己的法线"""
    V = np.asarray(part.v, float); F = np.array([f[:3] for f in part.f] + [(f[0], f[2], f[3]) for f in part.f if len(f) == 4], int)
    cr = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    g = np.zeros_like(V)
    for c in range(3):
        np.add.at(g, F[:, c], cr)
    g = unit(g + 1e-12); fn = unit(cr + 1e-14); N = np.asarray(part.n, float).copy(); n0 = N.copy()
    for u in (.25, .5, .75, 1.):
        low = np.full(len(V), 9.)
        for c in range(3):
            np.minimum.at(low, F[:, c], np.einsum('ij,ij->i', fn, N[F[:, c]]))
        bad = low < least
        N[bad] = unit((1 - u) * n0[bad] + u * g[bad])
    part.n = N
    return part


def split_rim(part, gap=.0012):
    """没有里圈的双面卡片，火舌尖上正反两层压在同一个平面上：各往自己那边挪一点点，谁在前面就分得清了"""
    n = len(part.v) // 2
    V = np.asarray(part.v, float); d = V[:n] - V[n:2 * n]
    flat = np.linalg.norm(d, axis=1) < 1e-6
    F = np.asarray(part.f, int); F = F[(F < n).all(1)]
    cr = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); g = np.zeros((n, 3))
    for c in range(3):
        np.add.at(g, F[:, c], cr)
    g = unit(g + 1e-12) * gap
    V[:n][flat] += g[flat]; V[n:2 * n][flat] -= g[flat]
    part.v = V
    return part


def zig(col, c, z0, amp, n, phase=0., soft=.004, amt=1., prim=None, arc=None, sag=0.):
    """z 低于一条锯齿线的地方涂深：齿尖朝上（像原画里毛的阴影）；sag 正前方再低多少；arc=(a0, a1) 只画这段角度（0 = 正前方，正 = +X）"""
    c0 = rgb(col); cx, cy = c

    def layer(ctx, cur):
        P = ctx.pos
        a = np.arctan2(P[:, 0] - cx, -(P[:, 1] - cy))
        t = np.mod(a / (2 * math.pi) * n + phase, 1.)
        # 一边陡一边缓的尖，像风吹过的毛
        h = np.where(t < .68, t / .68, (1 - t) / .32) ** 1.35
        lim = z0 - sag * np.clip(np.cos(a), 0, 1) ** 2 + amp * h
        m = smoothstep(soft, -soft, P[:, 2] - lim) * amt
        if arc is not None:
            m = m * (a > math.radians(arc[0])) * (a < math.radians(arc[1]))
        if prim is not None:
            m = m * np.isin(ctx.prim, list(prim))
        return cur + (c0 - cur) * m[:, None]
    return layer


def swing(cw, bones, k):
    """这几根骨头在这条动作里的转动按比例收小"""
    from mathutils import Quaternion
    for b in bones:
        if b not in cw._data:
            continue
        for rec in cw._data[b].values():
            q = Quaternion(rec['q'])
            if q.w < 0:
                q.negate()
            ax, an = q.to_axis_angle()
            rec['q'] = tuple(Quaternion(ax, an * k)) if abs(an) > 1e-7 else (1., 0., 0., 0.)


def ride(m, zt, low, front=78., front_dn=0., hind_dn=None, kneel_span=24, fix=None, extra=None, tail_up=0., head_up=4.):
    """四脚坐骑的 kneel：身子落 low。后腿骨头从 zt 往下压 hind_dn（默认跟身子走七成），再按「脚还踩在地上」缩短；
    前腿整条往前放平，比身子多落 front_dn，正好趴在地上"""
    hd = low * .72 if hind_dn is None else hind_dn

    def kneel(P, u):
        q = ss(u / .92)
        d = low * q
        P('body', R(X, 4 * q), loc=(0, 0, -d))
        P('head', R(X, -head_up * q))
        for k in 'lr':
            P('leg.f' + k, R(X, -front * q), loc=(0, -.015 * q, -d - front_dn * q))
            h = hd * q
            sq = (zt - h) / zt                                             # 脚底一直在 0
            P('leg.b' + k, loc=(0, 0, -h), scale=(1 + .10 * q, sq, 1 + .10 * q))
        P('tail1', R(X, -tail_up * q))
        if extra:
            extra(P, 'kneel', u)

    def tweak(cw):
        lean(cw)
        if fix:
            fix(cw)
    return ride_clips(m, {'kneel': (kneel_span, False, [1, 5, 9, 13, 17, 20, 23, kneel_span + 1], kneel)}, fix=tweak)


def fur_lock(m, name, pts, w, t, up, skin, bone, seg=8, n=9, prof=None, both=False, dense=.8, twist=0.):
    """一绺单独的毛：沿 pts 扫一个扁椭圆截面，w、t = 最宽处的半宽、半厚；up = 宽面朝哪；尖收成一个点。边圆滑、法线算出来的"""
    P = catmull(np.asarray(pts, float), n)
    prof = prof or (.75, 1., .98, .80, .45, 0.)
    pr = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(prof)), prof)
    T = unit(np.gradient(P, axis=0)); U = np.asarray(up, float)
    A = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    V, N, UV = [], [], []
    for i in range(n - 1):
        f = unit(U - T[i] * (U @ T[i])); s = np.cross(T[i], f)
        a = max(pr[i], .02)
        for j, b in enumerate(A):
            V.append(P[i] + s * math.cos(b) * w * a + f * math.sin(b) * t * a)
            N.append(unit(s * math.cos(b) / w + f * math.sin(b) / t))
            UV.append((i / (n - 1), j / seg))
    V.append(P[-1]); N.append(T[-1]); UV.append((1., .5))
    tip = len(V) - 1
    F = [[i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j] for i in range(n - 2) for j in range(seg)]
    F += [[(n - 2) * seg + j, (n - 2) * seg + (j + 1) % seg, tip] for j in range(seg)]
    F.append(list(range(seg))[::-1])
    V, N = np.array(V), np.array(N)
    # 朝向统一往外
    q = F[0]; nn = np.cross(V[q[1]] - V[q[0]], V[q[2]] - V[q[0]])
    if nn @ N[q[0]] < 0:
        F = [f[::-1] for f in F]
    p = Part(name, V, F, skin, bone=bone, n=N, uv=np.array(UV), dense=dense)
    m.add(p, both=both)
    return p


def tail_tube(m, body, pts, r, bones, skin, segs=8, samples=17, name='tail', dense=.55, reach=.05, until=.22, cap=.5):
    """干净的长尾巴：沿曲线扫一根管子（不走体素，不会一节一节地歪），根部埋进屁股、法线借身子的，看不出接缝"""
    from kit.limb import melt
    from kit.parts import _tube_mesh, _wrap_part
    V, F, UV = _tube_mesh(pts, r, segs=segs, samples=samples, round_cap=cap)
    p = _wrap_part(name, V, F, UV, skin, bones=list(bones), dense=dense)
    if p.n is None:
        # 法线：绕着中线往外
        C = catmull(np.asarray(pts, float), 80)
        i = np.argmin(((p.v[:, None] - C[None]) ** 2).sum(2), 1)
        p.n = unit(p.v - C[i] + 1e-9)
    melt(p, body, reach, until)
    m.add(p)
    return p


def bent_leg(c, pts, r, paw, bone, name, k=.05, crease=.0, paw_k=.022, paw_at=(0, 0)):
    """一条有膝盖、有脚踝的腿：点从腿根写到脚踝（最后一点在脚掌正上方），粗细一节一节给；脚掌单独一块。返回脚掌中心"""
    P = [tuple(map(float, p)) for p in pts]
    c.tube(P, r=list(r), bone=bone, k=k, crease=crease, both=True, name=name)
    pc = (P[-1][0] + paw_at[0], P[-1][1] + paw_at[1], paw[2] * .95)
    c.ell(pc, paw, bone=bone, k=paw_k, both=True, name='paw' + name[name.rfind('.'):])
    return pc


def mane_ring(c, ctr, rad, rows, bone, name, k=.012, sharp=.55, seg=None):
    """围脖 / 鬃毛的一圈毛尖：贴着一颗椭球往下长，到尖上微微往外撇。rows = [(离正前方几度, 根的高度, 尖的高度, 撇出多少, 粗细), …]，
    0 度和 180 度是单独一绺，别的左右各一绺。sharp 越小尖越细长"""
    cx, cy, cz = ctr; rx, ry, rz = rad
    names = []

    def surf(a, z, out=0.):
        s = math.sqrt(max(1 - ((z - cz) / rz) ** 2, .0))
        return np.array([cx + math.sin(a) * (rx * s + out), cy - math.cos(a) * (ry * s + out), z])
    for i, (deg, z0, z1, out, r) in enumerate(rows):
        a = math.radians(deg)
        mid = abs(math.sin(a)) < 1e-6
        zm = max(z1 + (z0 - z1) * .45, cz - rz * .55)
        base = surf(a, z0, -r * .55); m1 = surf(a, z0 + (z1 - z0) * .38, -r * .25)
        lowz = max(z1, cz - rz * .72)
        m2 = surf(a, max(z0 + (z1 - z0) * .72, cz - rz * .72), out * .55); m2[2] = z0 + (z1 - z0) * .72
        tipp = surf(a, lowz, out); tipp[2] = z1
        rr = [r * .92, r, r * sharp, .004]
        nm = f'{name}{i}' + ('' if mid else '.L')
        c.tube([tuple(base), tuple(m1), tuple(m2), tuple(tipp)], r=rr, bone=bone, k=k, both=not mid, name=nm)
        names.append(nm)
    return names


def swept(c, pts, w, t, bone, name, up=(0, 0, 1), k=.028, both=False, prof=(.80, 1., .92, .62, .30, .02)):
    """一大绺往后撩的鬃毛：中间最宽、到尖上收成一个尖，截面扁扁的（w 沿 up 的半宽、t 另一边的半厚），是黏土，能和里头那团融在一起"""
    n = 7
    P = catmull(np.asarray(pts, float), n)
    pr = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(prof)), prof)
    c.tube([tuple(p) for p in P], r=[max(.004, t * a) for a in pr], ry=[max(.004, w * a) for a in pr], bone=bone, up=up, k=k,
           both=both, name=name)
    return name


def drape(name, rad, top, bot, a0, skin, weight, nA=21, nS=7, thick=.020, fold=None, dense=.7):
    """披在脖子上的布：绕着脖子从 -a0 到 a0 度（0 = 正前方），上沿 top(a)、下沿 bot(a)，每个高度的半径 rad(z) → (rx, ry, 中心 y)；
    fold(a, z) 是褶子往外鼓多少；有厚度、里外两面都有，闭合。weight(z) → {骨头: 权重}"""
    A = np.radians(np.linspace(-a0, a0, nA))
    G = np.zeros((2, nS, nA, 3)); uv = np.zeros((2, nS, nA, 2))
    for i, a in enumerate(A):
        zt, zb = top(a), bot(a)
        for j in range(nS):
            s = j / (nS - 1); z = zt + (zb - zt) * s
            rx, ry, cy = rad(z)
            f = fold(a, z) if fold else 0.
            for q in (0, 1):
                e = f - q * thick
                G[q, j, i] = ((rx + e) * math.sin(a), cy - (ry + e) * math.cos(a), z + (q * .004 if j in (0, nS - 1) else 0))
                uv[q, j, i] = (s, .5 + .5 * a / math.radians(a0))
    V = G.reshape(-1, 3); I = lambda q, j, i: (q * nS + j) * nA + i
    F = []
    for j in range(nS - 1):
        for i in range(nA - 1):
            F.append([I(0, j, i), I(0, j + 1, i), I(0, j + 1, i + 1), I(0, j, i + 1)])
            F.append([I(1, j, i), I(1, j, i + 1), I(1, j + 1, i + 1), I(1, j + 1, i)])
    for i in range(nA - 1):
        F.append([I(0, 0, i), I(0, 0, i + 1), I(1, 0, i + 1), I(1, 0, i)])
        F.append([I(0, nS - 1, i + 1), I(0, nS - 1, i), I(1, nS - 1, i), I(1, nS - 1, i + 1)])
    for j in range(nS - 1):
        F.append([I(0, j + 1, 0), I(0, j, 0), I(1, j, 0), I(1, j + 1, 0)])
        F.append([I(0, j, nA - 1), I(0, j + 1, nA - 1), I(1, j + 1, nA - 1), I(1, j, nA - 1)])
    # 朝外：正前方那一格的法线应该朝 -Y
    q = F[(nA // 2) * 2]; nn = np.cross(V[q[1]] - V[q[0]], V[q[2]] - V[q[0]])
    if nn[1] > 0:
        F = [f[::-1] for f in F]
    N = np.zeros_like(G)
    du = np.gradient(G, axis=2); dv = np.gradient(G, axis=1)
    n0 = unit(np.cross(du, dv))
    for q in (0, 1):
        out = np.stack([np.sin(A), -np.cos(A), 0 * A], 1)[None]
        s = np.sign(np.sum(n0[q] * out, -1, keepdims=True)); s[s == 0] = 1
        N[q] = n0[q] * s * (1 if q == 0 else -1)
    # 布边那一圈的法线朝外撇一点：里外两层在边上正好相反，不撇的话那条边一会儿亮一会儿黑
    tan = np.stack([np.cos(A), np.sin(A), 0 * A], 1)
    N[:, 0] += np.array([0, 0, .8]); N[:, -1] -= np.array([0, 0, .8])
    N[:, :, 0] -= .8 * tan[0]; N[:, :, -1] += .8 * tan[-1]
    N = unit(N)
    W = {}
    for i, z in enumerate(V[:, 2]):
        for b, w in weight(z).items():
            W.setdefault(b, np.zeros(len(V)))[i] = w
    return Part(name, V, F, skin, bone=next(iter(W)), w=W, n=N.reshape(-1, 3), uv=uv.reshape(-1, 2), dense=dense)


def hoof_band(col, z0, prim, dip=.012, soft=.003):
    """蹄子：脚踝那么高一条干净的线，下面全是蹄子的颜色；正前方稍微低一点（dip），不按零件分界，边就不会一块一块的"""
    c0 = rgb(col)

    def layer(ctx, cur):
        z = ctx.pos[:, 2] + dip * np.clip(ctx.nrm[:, 1], -1, 1) * -1.
        t = smoothstep(z0 + soft, z0 - soft, z) * np.isin(ctx.prim, list(prim))
        return cur + (c0 - cur) * t[:, None]
    return layer


def lean(cw):
    """省通道（一条通道约三百字节）：脖子只动三五度的几条动作，把脖子那份并到头上；挨打、施法、倒下时耳朵不单独动，
    胸口三五度的扭动也去掉。看不出差别，省下来的地方留给贴图"""
    d = cw._data
    ear = [b for b in d if b.startswith('ear.')]
    if 'neck' in d and cw.name in ('attack', 'idle', 'walk', 'hit'):
        swing(cw, ['neck'], 0.)
        swing(cw, ['head'], 1.75)
    if cw.name in ('attack', 'idle', 'happy', 'hit'):
        swing(cw, ['spine2'], 0.)
    if cw.name in ('cast', 'hit', 'faint'):
        swing(cw, ear, 0.)
    if 'neck' in d and cw.name == 'run':
        swing(cw, ['neck'], 0.)
        swing(cw, ['head'], 1.7)
    if cw.name in ('hit', 'faint'):
        swing(cw, ['tail2'], 0.)
        swing(cw, ['tail1'], 1.5)
    if cw.name in ('walk', 'faint'):                                       # 走路、倒下时身子那百分之四五的压扁也去掉
        for rec in d.get('body', {}).values():
            rec['s'] = (1., 1., 1.)


# ---------- 贴图展开叠住了的皮拆开 ----------
_SPLIT = set()


def _unfold(uv, tris, res=420):
    """自动展开有时把腿的里侧和胸口摊在同一块格子上（肚子上冒出蹄子的黑、蹄子上冒出白划痕）：
    一块皮里从大三角往外长，压到别人（不挨着的）格子的三角先放一边，剩下的另成一块，挪远一点就不连了"""
    from kit.export import _split_uv_islands
    uv = np.array(uv, float)
    out, moved = uv.copy(), 0
    side = {}
    for t, q in enumerate(tris):
        for a, b in ((0, 1), (1, 2), (2, 0)):
            side.setdefault((min(q[a], q[b]), max(q[a], q[b])), []).append(t)
    near = [set() for _ in tris]
    for ts in side.values():
        for a in ts:
            near[a].update(b for b in ts if b != a)

    def cells(p):
        lo, hi = np.floor(p.min(0)).astype(int), np.ceil(p.max(0)).astype(int)
        X, Y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1))
        X, Y = X.ravel(), Y.ravel()
        d = lambda s, e: (e[0] - s[0]) * (Y + .5 - s[1]) - (e[1] - s[1]) * (X + .5 - s[0])
        w = np.stack([d(p[0], p[1]), d(p[1], p[2]), d(p[2], p[0])], 1)
        s = np.all(w > 1e-6, 1) | np.all(w < -1e-6, 1)
        return list(zip(X[s].tolist(), Y[s].tolist()))
    far = 0
    for isl in _split_uv_islands(uv.astype(np.float32)):
        if len(isl) < 6:
            continue
        P = uv[isl]; lo = P.reshape(-1, 2).min(0); k = res / max(np.ptp(P.reshape(-1, 2), axis=0).max(), 1e-9)
        C = {int(t): cells((uv[t] - lo) * k) for t in isl}
        rest, layer = set(C), 0
        while rest:
            own = {}
            seed = max(rest, key=lambda t: len(C[t])); todo, got, no = [seed], set(), set()
            while todo:
                t = todo.pop(0)
                if t in got or t in no:
                    continue
                if sum((c in own) for c in C[t]) > max(1, .03 * len(C[t])):
                    no.add(t)
                    continue
                got.add(t)
                for c in C[t]:
                    own[c] = t
                todo += [n for n in near[t] if n in rest and n not in got and n not in no]
            if layer:
                far += 1; moved += len(got)
                out[list(got)] += (3. * far, 0.)
            rest -= got; layer += 1
    return out.astype(np.float32), moved


def unfold(m, *names):
    """这几个零件展开以后查一遍，叠住的拆开（只在运行时接一层，不改公用的代码，也只管登记过的零件）"""
    import kit.export as ex
    for p in m.parts:
        if p.name in names:
            _SPLIT.add(len(p.v))
    old = ex._smart_project_part
    if getattr(old, 'mon35', None):
        return

    def run(v, tris, *a, **k):
        uv = old(v, tris, *a, **k)
        if len(v) in _SPLIT:
            uv, n = _unfold(uv, np.asarray(tris))
            print('  展开拆开', len(v), '点：', n, '个三角')
        return uv
    run.mon35 = True
    ex._smart_project_part = run
