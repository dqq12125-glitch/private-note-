# 第 mon-38 批（极地卫士、雪原虎、雪牦牛、铁轨蛇、符文巨像）自己用的小工具（下划线开头，all.js 不会把它当怪兽）：
#   Fur                    一大团毛：几颗球当底子，一绺一绺叶子形的毛从球面上长出来，收成弯弯的尖。
#                          同一绺既是黏土（鼓起来的边），又是贴图上的一片颜色加它底下的一道影子，所以少少几个三角形也看得出一层压一层
#   flecks / jag           毛里的小冰片、锯齿边的肚皮
#   gait                   四脚坐骑的走、跑、蹲下（kneel）、尾巴两边摆
import math
import numpy as np
from kit.base import F32, Part, catmull, mirror, rgb, smoothstep, unit
from kit.clay import Clay
from kit.paint import aa_mask

LEAF = (.62, .92, 1., .92, .70, .38, .03)


class Fur:
    def __init__(self, k=.022, drop=(0, 0, -.020)):
        self.c = Clay(k=k); self.base = Clay(k=.06); self.balls = []; self.locks = []; self.drop = np.asarray(drop, float)

    def ball(self, c, r, bone='head', rot=(0, 0, 0), k=.06, name=None, both=False):
        for q in (self.c, self.base):
            q.ell(c, r, rot=rot, bone=bone, k=k, both=both, name=name)
        self.balls.append((c, r))
        if both: self.balls.append((tuple(mirror(c)), r))

    def snap(self, P):
        return self.base.project(np.asarray(P, float), steps=9)

    def lock(self, a, b, w, t, hug=.45, curl=0., bow=0., col=None, shade=None, line=None, geo=True, both=False, bone='head', k=None,
             prof=LEAF, sink=.5, fade=(.10, .42), paint=True, drop=1., ext=.024, sa=1.):
        """a 根（大概在哪就行，会贴到球面上），b 尖（就在这个点上）；w 半宽、t 半厚；hug 前几成贴着球面走；
        curl 往旁边弯多少（长度的几成），bow 中段往外鼓多少；ext 黏土那份的尖多伸出去一点（细尖会被体素和减面吃掉）；sa 影子多浓；col 这一绺的颜色，shade 它底下那道影子"""
        a, b = np.asarray(a, float), np.asarray(b, float)
        u = np.linspace(0, 1, 7)[:, None]
        L = np.linalg.norm(b - a)
        line0 = a + (b - a) * u
        S, N = self.snap(line0)
        g = smoothstep(hug, 1., u)
        P = (S + N * t * .30) * (1 - g) + line0 * g
        side = unit(np.cross(unit(b - a), N))
        P = P + side * curl * L * np.sin(np.pi * u ** .8) + N * bow * L * np.sin(np.pi * u)
        P[0] = P[0] - N[0] * t * (sink + .3)
        T = unit(np.gradient(P, axis=0)); B = unit(np.cross(T, N)); Nn = unit(np.cross(B, T))
        pr = np.interp(u[:, 0], np.linspace(0, 1, len(prof)), prof)
        if geo:
            G = P + unit(b - P[-3]) * ext * smoothstep(.45, 1., u)
            self.c.tube([tuple(p) for p in G], r=[max(.007, t * q ** .7) for q in pr], ry=[max(.008, w * q) for q in pr], bone=bone,
                        up=tuple(N[0]), k=k, both=both, samples=12)
        if paint:
            for s in ((1, -1) if both else (1,)):
                m = np.array([s, 1., 1.])
                Q = catmull(P * m, 15); E = np.diff(Q, axis=0)
                self.locks.append(dict(P=Q, N=unit(catmull(Nn * m, 15)), B=unit(catmull(B * m, 15)), T=unit(np.gradient(Q, axis=0)), E=E,
                                       E2=np.maximum((E * E).sum(1), 1e-12),
                                       W=np.interp(np.linspace(0, 1, 15), np.linspace(0, 1, len(prof)), prof) * w, t=t, col=col, shade=shade, sa=sa,
                                       line=line, fade=fade, drop=drop))
        return self

    @staticmethod
    def _leaf(q, k):
        """点 q 在这一绺的叶子形里吗：(有向距离, 走到几成, 离这一片多厚)"""
        # 先找最近的那个取样点，再在它前后那一小段上量：几十绺毛、几万个像素也只要几秒
        P, N, B, W, T, E, E2 = (k[x] for x in ('P', 'N', 'B', 'W', 'T', 'E', 'E2'))
        n = len(P) - 1
        j = np.argmin((P * P).sum(1)[None] - 2 * (q @ P.T), 1)
        d = q - P[j]
        i = np.clip(np.where(np.einsum('ij,ij->i', d, T[j]) < 0, j - 1, j), 0, n - 1)
        d = q - P[i]
        t = np.clip(np.einsum('ij,ij->i', d, E[i]) / E2[i], 0, 1)
        d -= t[:, None] * E[i]
        uu = (i + t) / n
        rd = np.einsum('ij,ij->i', d, N[i])
        d -= rd[:, None] * N[i]
        return np.linalg.norm(d, axis=1) - (W[i] * (1 - t) + W[i + 1] * t), uu, rd

    def layer(self, soft=.0028, prim=None):
        locks, dr = self.locks, self.drop

        def f(ctx, cur):
            P = ctx.pos.astype(float); out = cur
            for k in locks:
                pad = k['W'].max() + abs(dr[2]) + .012
                near = np.where(np.all((P > k['P'].min(0) - pad) & (P < k['P'].max(0) + pad), 1))[0]
                if len(near) == 0: continue
                q = P[near]
                sd, u, rd = self._leaf(q, k)
                lim = k['t'] + .045
                ok = (np.abs(rd) < lim)
                f0, f1 = k['fade']
                if k['shade'] is not None:
                    s2, u2, r2 = self._leaf(q - dr * k['drop'], k)
                    a = aa_mask(s2 - .002, soft) * (np.abs(r2) < lim + .01) * smoothstep(f0 + .1, f1 + .12, u2) * k['sa']
                    out[near] = out[near] + (rgb(k['shade']) - out[near]) * a[:, None]
                if k['col'] is not None:
                    a = aa_mask(sd, soft) * ok * smoothstep(f0, f1, u)
                    out[near] = out[near] + (rgb(k['col']) - out[near]) * a[:, None]
                if k['line'] is not None:
                    c, w = k['line']
                    a = aa_mask(np.abs(sd) - w, soft * .8) * ok * smoothstep(f1, f1 + .25, u)
                    out[near] = out[near] + (rgb(c) - out[near]) * a[:, None]
            return out
        return f

    def part(self, name, skin, tris, voxel=.009, soft=.55, **kw):
        p = self.c.build(name, skin, tris=tris, voxel=voxel, face=False, **kw)
        return soft_nrm(p, self.balls, soft)


def soft_nrm(part, balls, k=.6):
    """毛的法线借里面那几颗球的：形状还在，光影不再是一块一块的平面"""
    V = np.asarray(part.v, float); acc = np.zeros_like(V); tot = np.zeros(len(V))
    for c, r in balls:
        q = (V - np.asarray(c, float)) / np.asarray(r, float)
        d = np.linalg.norm(q, axis=1)
        w = np.exp(-6. * np.maximum(d - 1, -.6))
        acc += unit(q / np.asarray(r, float) + 1e-12) * w[:, None]; tot += w
    part.n = unit((1 - k) * np.asarray(part.n, float) + k * unit(acc + 1e-12))
    return part


def flecks(col, items, soft=.0022, core=(0, -.20, .65)):
    """毛里闪的小冰片：items = [(中心, 尖的方向, 半长, 半宽)]，两头尖的小叶子；core 毛团中心，顺着它往外的方向高低差几厘米也画得到"""
    def f(ctx, cur):
        P = ctx.pos.astype(float); best = np.full(len(P), 1.)
        for c, d, L, W in items:
            q = P - np.asarray(c, float); near = np.einsum('ij,ij->i', q, q) < (L * 1.5) ** 2
            if not near.any(): continue
            n = unit(np.asarray(c, float) - np.asarray(core, float)); d = unit(np.asarray(d, float) - n * (np.asarray(d, float) @ n)); q = q[near]; q = q - (q @ n)[:, None] * n
            s = q @ d; r = np.linalg.norm(q - s[:, None] * d, axis=1)
            best[near] = np.minimum(best[near], np.where(np.abs(s) < L, r - W * np.clip(1 - (np.abs(s) / L) ** 1.5, 0, 1), 1.))
        return cur + (rgb(col) - cur) * aa_mask(best, soft)[:, None]
    return f


WEDGE = (1., .97, .86, .66, .38, .03)
LENS = (.05, .62, .95, 1., .80, .45, .04)


def slashes(clay, col, items, both=True, soft=.0026, depth=.030, prim=None):
    """贴着皮肤画的斑纹：items = [(点列, 半宽[, 粗细变化])]，点先贴到黏土面上；粗细默认从头到尾收成一个尖（WEDGE）"""
    ks = []
    for it in items:
        pts, w = it[0], it[1]; prof = it[2] if len(it) > 2 else WEDGE
        P = catmull(np.asarray(pts, float), 17)
        P, N = clay.project(P, steps=9); P = P.astype(float); N = unit(N)
        for s in ((1, -1) if both else (1,)):
            m = np.array([s, 1., 1.]); Q = P * m; M = N * m
            E = np.diff(Q, axis=0); T = unit(np.gradient(Q, axis=0))
            ks.append(dict(P=Q, N=M, B=unit(np.cross(T, M)), T=T, E=E, E2=np.maximum((E * E).sum(1), 1e-12),
                           W=np.interp(np.linspace(0, 1, 17), np.linspace(0, 1, len(prof)), prof) * w))

    def f(ctx, cur):
        P = ctx.pos.astype(float); best = np.full(len(P), 1.)
        for k in ks:
            pad = k['W'].max() + .012
            near = np.where(np.all((P > k['P'].min(0) - pad) & (P < k['P'].max(0) + pad), 1))[0]
            if len(near) == 0: continue
            sd, u, rd = Fur._leaf(P[near], k)
            best[near] = np.minimum(best[near], np.where(np.abs(rd) < depth, sd, 1.))
        a = aa_mask(best, soft)
        if prim is not None: a = a * np.isin(ctx.prim, list(prim))
        return cur + (rgb(col) - cur) * a[:, None]
    return f


def gait(m, hip, drop, wag=.10, tails=('tail1', 'tail2'), head_down=.135, stride=1., lean=1.):
    """四脚坐骑：走和跑按脚掌高度平移、收腿，不拖脚；尾巴绕着正中两边一样多地摆；加一条 kneel（蹲下，停在最低处）"""
    from kit.anim import _ClipWriter
    from kit.motion import clip_tweak

    def pose(cw):
        if cw.name in ('walk', 'run'):
            run = cw.name == 'run'
            for f in range(1, cw.span + 2):
                t = 2 * np.pi * (f - 1) / cw.span
                for side, phase in enumerate((0, .11, .48, .59) if run else (.25, .75, 0, .5)):
                    b = 'leg.' + ('fl', 'fr', 'bl', 'br')[side]
                    u = ((f - 1) / cw.span + phase) % 1
                    duty = .48 if run else .63
                    q = np.clip((u - duty) / (1 - duty), 0, 1)
                    lift = (.072 if run else .051) * np.sin(q * np.pi) ** 2
                    reach = stride * (.093 if run else .068) * (2 * min(u / duty, 1) - 1 - 2 * q * q * (3 - 2 * q))
                    cw.set(f, b, loc=(0, reach * .84, lift * .32 + .0021), rot=[((1, 0, 0), .16 * reach / hip)],
                           scale=(1, 1 - lift * .68 / hip, 1))
                    cw._exact_bones.add(b)
                cw.set(f, 'body', loc=(.007 * np.sin(t), 0, .013 * np.sin(t if run else 2 * t)),
                       rot=[((1, 0, 0), lean * (.075 if run else .030) * np.sin(t)), ((0, 1, 0), lean * .034 * np.sin(t))], scale=1)
                cw.set(f, 'spine2', rot=[((1, 0, 0), -.05 * lean * np.sin(t - .35)), ((0, 0, 1), .03 * lean * np.cos(t))])
        if cw.name in ('attack', 'happy'):
            for b in cw.info.legs:
                cw._exact_bones.add(b)
        if wag and cw.name in ('idle', 'walk', 'run', 'happy'):
            for f in range(1, cw.span + 2):
                t = 2 * np.pi * (f - 1) / cw.span
                for i, b in enumerate(tails):
                    cw.set(f, b, rot=[((0, 0, 1), wag * np.sin(t - .96 - .68 * i)), ((1, 0, 0), .06 * np.sin(t * 2 - (i + 1) * .57))])
        if cw.name != 'happy':
            return
        a = _ClipWriter(cw.info, 'kneel', 24, loop=False)
        for f in range(1, 26):
            s = .5 - .5 * np.cos(np.pi * min((f - 1) / 22, 1)); d = s * drop
            a.set(f, 'body', loc=(0, 0, -d))
            a.set(f, 'head', rot=[((1, 0, 0), head_down * s)])
            for j in ('fl', 'fr', 'bl', 'br'):
                a.set(f, 'leg.' + j, loc=(0, (-.031 if j[0] == 'f' else .026) * s, -d + .002 * s), scale=(1, 1 - d / hip, 1))
        a.commit(tol_loc=.00018, tol_rot=.001, tol_scl=.0005)
    return clip_tweak(m, pose)


# ---------- 贴图自己展开（照 _mon34.py 抄一份，别的批次改那边不影响这五只） ----------

def _charts(V, T, ang, small):
    """把三角形按朝向长成几大片；太小的片并给挨得最多的邻居"""
    m = len(T)
    cr = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    ar = .5 * np.linalg.norm(cr, axis=1)
    N = cr / np.maximum(2 * ar, 1e-12)[:, None]
    em = {}
    for t in range(m):
        for i in range(3):
            a, b = int(T[t, i]), int(T[t, (i + 1) % 3])
            em.setdefault((min(a, b), max(a, b)), []).append(t)
    adj = [[] for _ in range(m)]
    for (a, b), ts in em.items():
        if len(ts) == 2:
            L = float(np.linalg.norm(V[a] - V[b]))
            adj[ts[0]].append((ts[1], L)); adj[ts[1]].append((ts[0], L))
    import heapq
    cos_t = math.cos(math.radians(ang))
    ch = np.full(m, -1)
    # 种子先挑周围最平、最大的面；从种子往外，越像平均朝向的越先收
    k = 0
    for s0 in np.argsort(-ar):
        if ch[s0] >= 0:
            continue
        acc = np.zeros(3); hq = [(0., int(s0))]
        while hq:
            _, t = heapq.heappop(hq)
            if ch[t] >= 0:
                continue
            n0 = acc / max(np.linalg.norm(acc), 1e-12)
            if acc.any() and N[t] @ n0 < cos_t:
                continue
            ch[t] = k; acc = acc + cr[t]
            n0 = acc / max(np.linalg.norm(acc), 1e-12)
            for nb, _ in adj[t]:
                if ch[nb] < 0 and N[nb] @ n0 > cos_t:
                    heapq.heappush(hq, (1 - float(N[nb] @ n0), nb))
        k += 1
    while True:                                                    # 小碎片并掉
        cnt = np.bincount(ch[ch >= 0], minlength=k)
        order = [c for c in np.argsort(cnt) if 0 < cnt[c] < small]
        done = True
        for c in order:
            share = {}
            for t in np.where(ch == c)[0]:
                for nb, L in adj[t]:
                    if ch[nb] != c:
                        share[ch[nb]] = share.get(ch[nb], 0) + L
            if share:
                ch[ch == c] = max(share, key=share.get); done = False
                break
        if done:
            return ch, N


def _lscm(V, T, ch):
    """沿片和片的边剪开，用 Blender 摊平（保角），返回每个角的 (m,3,2)"""
    import bpy
    me = bpy.data.meshes.new('_unf'); me.from_pydata(V.tolist(), [], T.tolist()); me.update()
    ob = bpy.data.objects.new('_unf', me); bpy.context.scene.collection.objects.link(ob)
    try:
        em = {}
        for t in range(len(T)):
            for i in range(3):
                a, b = int(T[t, i]), int(T[t, (i + 1) % 3])
                em.setdefault((min(a, b), max(a, b)), []).append(ch[t])
        me.edges.foreach_set('use_seam', [len(set(em.get(tuple(sorted(e.vertices)), [0]))) > 1 for e in me.edges])
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=.004)
        bpy.ops.object.mode_set(mode='OBJECT')
        buf = np.empty(len(T) * 6, np.float32); me.uv_layers.active.data.foreach_get('uv', buf)
        return buf.reshape(-1, 3, 2).astype(float)
    finally:
        bpy.data.objects.remove(ob, do_unlink=True); bpy.data.meshes.remove(me, do_unlink=True)


def _overlap(uv):
    """一片摊平以后有没有自己叠自己：画到格子里数重复的，顺便看有没有翻面"""
    a = (uv[:, 1, 0] - uv[:, 0, 0]) * (uv[:, 2, 1] - uv[:, 0, 1]) - (uv[:, 2, 0] - uv[:, 0, 0]) * (uv[:, 1, 1] - uv[:, 0, 1])
    if (a < 0).any() and (a > 0).any() and np.abs(a[a * np.sign(a.sum()) < 0]).sum() > .002 * np.abs(a).sum():
        return True
    lo, hi = uv.reshape(-1, 2).min(0), uv.reshape(-1, 2).max(0)
    G = 96
    q = (uv - lo) / max(float((hi - lo).max()), 1e-9) * G
    cnt = np.zeros((G + 1, G + 1), int)
    for t in q:
        l, h = np.floor(t.min(0)).astype(int), np.ceil(t.max(0)).astype(int)
        gx, gy = np.meshgrid(np.arange(l[0], h[0] + 1) + .5, np.arange(l[1], h[1] + 1) + .5)
        d = (t[1, 0] - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (t[1, 1] - t[0, 1])
        if abs(d) < 1e-9:
            continue
        w1 = ((gx - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (gy - t[0, 1])) / d
        w2 = ((t[1, 0] - t[0, 0]) * (gy - t[0, 1]) - (gx - t[0, 0]) * (t[1, 1] - t[0, 1])) / d
        ok = (w1 > .01) & (w2 > .01) & (w1 + w2 < .99) & (gx < G) & (gy < G)
        np.add.at(cnt, (gy[ok].astype(int), gx[ok].astype(int)), 1)
    return int((cnt > 1).sum()) > 1                     # 压住一小块也不行：肚皮的颜色会印到腿上去


def _squeezed(uv, V, T):
    """摊平以后有的地方被挤得太小（贴图会糊）：每个面放大多少差得太远就算"""
    a3 = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1)
    e, f = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]
    a2 = np.abs(e[:, 0] * f[:, 1] - e[:, 1] * f[:, 0])
    if a2.sum() < 1e-12:
        return True
    k = a2 / np.maximum(a3, 1e-12) / (a2.sum() / max(a3.sum(), 1e-12))
    o = np.argsort(k); c = np.cumsum(a3[o]) / a3.sum()
    return float(np.interp(.12, c, k[o])) < .30


def unfold(m, ang=72., small=14, skip=()):
    """贴图自己展开：每个零件只剪成几大片。导出默认的展开会剪成几十上百块碎片，每条缝上的点都要存两份——
    同样的面数能多出一倍的点（十几 KB），贴图也装不满。这里剪得少，省下来的给条纹和鬃毛"""
    from kit.export import _triangulate, _corner_normals
    v0 = v1 = 0
    for p in m.parts:
        if p.img is not None or getattr(p, '_flat', None) is not None or p.sharp is not None or p.name in skip:
            continue
        V = np.asarray(p.v, float); T = np.asarray(_triangulate(V, p.f), int)
        if len(T) < 8:
            continue
        n = p.n
        if n is None:
            cn = _corner_normals(V, T); n = np.zeros_like(V); np.add.at(n, T.ravel(), cn.reshape(-1, 3)); n = unit(n)
        ch, _ = _charts(V, T, ang, min(small, max(4, len(T) // 6)))
        for a2 in (55., 40., 28.):                                       # 摊平以后叠住的片，单独再剪细一点
            uv = _lscm(V, T, ch)
            bad = [c for c in np.unique(ch) if _overlap(uv[ch == c]) or _squeezed(uv[ch == c], V, T[ch == c])]
            if not bad:
                break
            for c in bad:
                sel = np.where(ch == c)[0]
                sub, _ = _charts(V, T[sel], a2, 3)
                ch[sel] = ch.max() + 1 + sub
        else:
            uv = _lscm(V, T, ch)
        key, ids, flat, F = {}, [], [], np.zeros_like(T)
        for t in range(len(T)):
            for i in range(3):
                k = (int(T[t, i]), int(ch[t]))
                if k not in key:
                    key[k] = len(ids); ids.append(k[0]); flat.append(uv[t, i])
                F[t, i] = key[k]
        ids = np.array(ids); N0 = len(V)
        p.v = V[ids]; p.n = np.asarray(n, float)[ids]; p.f = F; p._flat = np.array(flat)
        for a in ('uv', 'prim', 'glow', 'line', '_ao'):
            x = getattr(p, a, None)
            if x is not None and np.ndim(x) > 0 and len(x) == N0:
                setattr(p, a, np.asarray(x)[ids])
        if p.w:
            p.w = {b: np.asarray(x)[ids] for b, x in p.w.items()}
        v0 += N0; v1 += len(ids)
        print(f'  unfold {p.name:10s} tris {len(T):5d} v {N0:5d} -> {len(ids):5d}  charts {len(np.unique(ch))}')
    print('unfold', v0, '->', v1)


# ---------- 石头：法线揉圆（描边才不会在棱上断开），一面一面的亮暗画进贴图里 ----------

def _planes(P):
    """一块凸石头的几个面：朝外的方向、离原点多远（共面的并成一个）"""
    from kit.rock import hull
    V, F = hull(np.asarray(P, float)); F = np.asarray(F, int); mid = V.mean(0)
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); ln = np.linalg.norm(n, axis=1); ok = ln > 1e-10
    n = n[ok] / ln[ok, None]; d = (n * V[F[ok, 0]]).sum(1); f = n @ mid > d; n[f] *= -1; d[f] *= -1
    _, i = np.unique(np.c_[np.round(n * 60), np.round(d * 400)], axis=0, return_index=True)
    i = i[~((np.abs(n[i, 0]) > .98) & (np.abs(d[i]) < .004))]                 # 贴着正中剖开的那一面不算（两半接成一块的时候）
    return n[i], d[i], V.min(0) - .02, V.max(0) + .02


def facets(solids, hi, lo, light=(-.30, -.38, .87), up=.52, down=.02, amt=(.8, .85), soft=.10, ridge=None):
    """每一面按它真正的朝向分亮、中、暗；ridge = (颜色, 半宽, 折几度以上)，沿着棱描一道细线"""
    H = [_planes(P) for P in solids]; L = unit(np.asarray(light, float))

    def layer(ctx, col):
        P = ctx.pos.astype(float); near = np.full(len(P), 9.); t = np.zeros(len(P)); rd = np.full(len(P), 1.)
        for n, d, a, b in H:
            i = np.where(((P > a) & (P < b)).all(1))[0]
            if len(i) == 0: continue
            v = P[i] @ n.T - d; k = v.argmax(1); top = v[np.arange(len(i)), k]
            w = np.abs(top) < near[i]; j = i[w]
            if len(j) == 0: continue
            near[j] = np.abs(top[w]); t[j] = (n @ L)[k[w]]
            if ridge is not None:
                c = n[k[w]] @ n.T; sn = np.sqrt(np.maximum(1 - c * c, 1e-6))
                rd[j] = np.where(c < math.cos(math.radians(ridge[2])), (top[w][:, None] - v[w]) / sn, 1.).min(1)
        a = np.clip((t - up) / soft + .5, 0, 1) * amt[0]; b = np.clip((down - t) / soft + .5, 0, 1) * amt[1]
        out = col + (rgb(hi) - col) * a[:, None]; out = out + (rgb(lo) - out) * b[:, None]
        if ridge is not None: out = out + (rgb(ridge[0]) - out) * aa_mask(rd - ridge[1], .0022)[:, None]
        return out
    return layer


def round_nrm(*parts):
    """同一个位置的点共用一条法线"""
    for p in parts:
        V = np.asarray(p.v, float); F = np.array([f[:3] for f in p.f] + [[f[0], f[2], f[3]] for f in p.f if len(f) == 4], int)
        _, g = np.unique(np.round(V * 2e4), axis=0, return_inverse=True); g = np.asarray(g).reshape(-1)
        c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); acc = np.zeros((g.max() + 1, 3))
        for i in range(3): np.add.at(acc, g[F[:, i]], c)
        p.n = unit(acc)[g]; p.sharp = None
    return parts[0] if len(parts) == 1 else list(parts)


def halves(name, P, skin, bone, **k):
    """右半边一块凸石头（从 x=0 开始）和左半边接成一整块，正中不留缝；可以给好几块"""
    from kit.rock import hull
    VV, FF, o = [], [], 0
    for q in P:
        V, F = hull(np.asarray(q, float)); V = np.asarray(V, float); F = [list(f) for f in F if not (np.abs(V[list(f), 0]) < 1e-6).all()]
        n = len(V); mid = np.abs(V[:, 0]) < 1e-6; back = {i: (i if mid[i] else n + i) for i in range(n)}
        W = np.vstack([V, V * (-1, 1, 1)]); G = F + [[back[i] for i in f][::-1] for f in F]
        used = np.unique([i for f in G for i in f]); m = {u: j for j, u in enumerate(used)}
        VV.append(W[used]); FF += [[m[i] + o for i in f] for f in G]; o += len(used)
    return Part(name, np.vstack(VV), FF, skin=skin, bone=bone, sharp=None, keep=True, **k)


def mend(m):
    """毛尖上很薄的地方，点的法线会朝到面的背后去（一小块发黑）：这几个三角单独分点，法线扶到面朝外的这一边"""
    k = 0
    for p in m.parts:
        if p.img is not None or p.n is None:
            continue
        V, N = np.asarray(p.v, float), np.asarray(p.n, float); F = [list(map(int, f)) for f in p.f]; ids = list(range(len(V))); add = []
        for t, f in enumerate(F):
            if len(f) != 3: continue
            c = np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]); ln = np.linalg.norm(c)
            if ln < 1e-10 or (N[f] @ c).sum() / ln > .35: continue
            c = c / ln; new = []
            for i in f:
                q = N[i] - c * min(0., N[i] @ c - .55); new.append(len(ids)); ids.append(i); add.append(unit(q))
            F[t] = new; k += 1
        if not add: continue
        n0 = len(V); ids = np.array(ids); p.v = V[ids]; p.n = np.vstack([N, add]); p.f = F
        for a in ('uv', 'prim', 'glow', 'line', '_ao', '_flat'):
            x = getattr(p, a, None)
            if x is not None and np.ndim(x) > 0 and len(x) == n0: setattr(p, a, np.asarray(x)[ids])
        if p.w: p.w = {b: np.asarray(x)[ids] for b, x in p.w.items()}
    print('mend', k)


def trim_decals(m, names=('eye',), sink=.0008):
    """脸上贴片四周全透明的格子去掉，再贴紧一点点：贴片横跨鼻梁边那道凹沟时，空的角会悬着，从侧面看得到背面"""
    from kit.export import _sample_rgba_bilinear
    cut = 0
    for p in m.parts:
        if p.img is None or not p.name.startswith(names): continue
        uv = np.asarray(p.img_uv, np.float32); F = [list(map(int, f)) for f in p.f]; keep = []
        g = np.linspace(0, 1, 7)
        for f in F:
            a, b, c, d = (uv[f] if len(f) == 4 else uv[[f[0], f[1], f[2], f[2]]])
            q = np.array([(a * (1 - s) + b * s) * (1 - t) + (d * (1 - s) + c * s) * t for s in g for t in g], np.float32)
            keep.append(_sample_rgba_bilinear(p.img, q[:, 0], q[:, 1])[:, 3].max() > .02)
        F = [f for f, k in zip(F, keep) if k]; cut += len(keep) - len(F); n0 = len(p.v)
        ids = np.unique([i for f in F for i in f]); to = {int(u): j for j, u in enumerate(ids)}; p.f = [[to[i] for i in f] for f in F]
        for a in ('v', 'n', 'img_uv', 'uv', 'prim', 'glow', 'line', '_ao'):
            x = getattr(p, a, None)
            if x is not None and np.ndim(x) > 0 and len(x) == n0: setattr(p, a, np.asarray(x)[ids])
        if p.n is not None: p.v = np.asarray(p.v, float) - np.asarray(p.n, float) * sink
        if p.w: p.w = {b: np.asarray(x)[ids] for b, x in p.w.items()}
    print('trim', cut)
