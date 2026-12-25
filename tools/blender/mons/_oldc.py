# 老图重量的第三批（回声龙、星辰龙、月光狐、小种子、石头花园、镜子幽灵、路灯卫士、碎屑鼠）自用的小工具（下划线开头，不当怪兽）：
#   wrap_marks                 花纹：在「绕身子的角度 × 高」这张展开图上画粗细会变的软线和圆点，正面侧面背面一口气画全
#   arms_out(…)                放招、高兴时手往两边张：不戳进腮帮子
#   floor(cw, 名字…)           动作写盘前逐帧量网格：哪一帧有东西钻地就整只抬起来；exact=True 连悬空也压回地面
#   lift(cw, 骨头, …)          只抬某几根骨头（尾巴、爪子）到地面以上
import math
import numpy as np
from kit import *
from kit.base import Part


def _seg(px, py, C, W):
    """点到折线的距离减去那一处的半宽（折线每点各有半宽）"""
    best = np.full(px.shape, 9., np.float32)
    for i in range(len(C) - 1):
        ax, ay = C[i]; ex, ey = C[i + 1] - C[i]
        t = np.clip(((px - ax)*ex + (py - ay)*ey)/max(ex*ex + ey*ey, 1e-12), 0, 1)
        best = np.minimum(best, np.hypot(px - ax - ex*t, py - ay - ey*t) - (W[i]*(1 - t) + W[i + 1]*t))
    return best


def wrap_marks(col, lines, dots, R=.23, c=(0, 0), prim=None, soft=.003, wob=0.):
    """lines = [(半宽, [(角度°, 高)…])…]，dots = [(角度°, 高, 半径[, 竖着拉长])…]；角度 0 = 正前方，90 = 自己的左边，180 = 背后"""
    L = []
    for w, pts in lines:
        C = catmull(np.asarray(pts, float), len(pts)*7); u = np.linspace(0, 1, len(C))
        W = w*(.42 + .58*np.sin(np.pi*np.clip(u, 0, 1))**.55)*(1 + wob*np.sin(u*9 + w*400)); L.append((C, W))

    def layer(ctx, cur):
        x, y, z = [np.asarray(v, np.float32) for v in ctx.pos.T]
        a = np.degrees(np.arctan2(x - c[0], -(y - c[1]))); k = math.radians(1)*R
        d = np.full(len(z), 9., np.float32)
        for off in (0, 360, -360):
            q = a + off
            for C, W in L:
                if off and (C[:, 0].max() < 180 and C[:, 0].min() > -180): continue
                d = np.minimum(d, _seg(q*k, z, C*np.array([k, 1.]), W))
            for t in dots:
                s = t[3] if len(t) > 3 else 1.
                d = np.minimum(d, np.hypot((q - t[0])*k, (z - t[1])/s) - t[2])
        m = smoothstep(soft, -soft, d)
        if prim is not None and ctx.prim is not None: m = m*np.isin(ctx.prim, np.atleast_1d(prim))
        return cur*(1 - m[:, None]) + rgb(col)*m[:, None]
    return layer


def arms_out(goal=(.93, -.34, .04), full=38., clips=('cast', 'happy')):
    """举起来的手改成往两边斜着张开（头比肩膀宽的，照直举会戳进腮帮子）"""
    def fx(cw):
        if cw.name not in clips: return
        from mathutils import Quaternion, Vector
        info = cw.info
        for an in info.arms:
            b = info.bone_map[an]; Rl = b.matrix_local.to_3x3(); sd = info.side(an)
            d0 = (b.tail_local - b.head_local).normalized(); g = Vector((sd*goal[0], goal[1], goal[2])).normalized()
            for rec in cw._data.get(an, {}).values():
                d = Rl @ (Quaternion(rec['q']) @ (Rl.inverted() @ d0)); ang = math.degrees(d0.angle(d))
                if d.z <= d0.z + .02: continue
                k = min(1., ang/full); t = (d0*(1 - k) + g*k).normalized(); qw = d0.rotation_difference(t)
                q = Quaternion(Rl.inverted() @ qw.axis, qw.angle); rec['q'] = (q.w, q.x, q.y, q.z)
    return fx


def _world(info, dg):
    obj = info.mesh_obj; dg.update(); ev = obj.evaluated_get(dg); me = ev.to_mesh()
    co = np.empty(len(me.vertices)*3); me.vertices.foreach_get('co', co); ev.to_mesh_clear()
    M = np.array(obj.matrix_world, float); V = co.reshape(-1, 3)
    return V @ M[:3, :3].T + M[:3, 3]


def owners(info):
    """每个顶点主要归哪根骨头（看不见的眼皮那些去掉）"""
    if not hasattr(info, '_oldc_own'):
        obj = info.mesh_obj; g = {k.index: k.name for k in obj.vertex_groups}; own = []
        for v in obj.data.vertices:
            w, n = 0., ''
            for q in v.groups:
                if q.weight > w: w, n = q.weight, g.get(q.group, '')
            own.append(n)
        ok = np.zeros(len(own), bool); ok[info.solid_idx if info.solid_idx is not None else slice(None)] = True
        info._oldc_own = np.array(own); info._oldc_ok = ok
    return info._oldc_own, info._oldc_ok


def floor(cw, frames=None, exact=(), pad=.002):
    """逐帧量：最低点低于地面就把整只抬上来；exact 里的帧悬空也往下放"""
    import bpy
    from kit import anim as A
    info = cw.info
    if info.mesh_obj is None: return
    own, ok = owners(info); dg = bpy.context.evaluated_depsgraph_get(); ad = info.arm.animation_data; prev = None
    if ad: prev = ad.use_nla; ad.action = None; ad.use_nla = False
    for f in (frames or range(1, cw.span + 2)):
        A._apply_frame_pose_live(info, cw, f); lo = _world(info, dg)[ok, 2].min(); add = pad - lo
        if add > 0 or f in exact:
            rec = cw._slot('root', f); v = info.local_vec('root', (0, 0, add)); rec['l'] = tuple(a + b for a, b in zip(rec['l'], v))
    if ad: ad.use_nla = prev


def lift(cw, bone, moves, group=None, pad=.004, most=60, step=2.):
    """某一根骨头带着的东西（group：连它下面的骨头）钻地了，就把 bone 绕 moves 的轴一点点转上来，直到离地 pad"""
    import bpy
    from kit import anim as A
    info = cw.info
    own, ok = owners(info); g = np.isin(own, list(group or [bone])) & ok; dg = bpy.context.evaluated_depsgraph_get()
    ad = info.arm.animation_data; prev = None
    if ad: prev = ad.use_nla; ad.action = None; ad.use_nla = False
    worst = 0.
    for f in range(1, cw.span + 2):
        n = 0
        while n*step < most:
            A._apply_frame_pose_live(info, cw, f); lo = _world(info, dg)[g, 2].min(); worst = min(worst, lo)
            if lo >= pad - .002: break
            for ax, s in moves: add_turn(cw, bone, f, ax, s*step)
            n += 1
    if ad: ad.use_nla = prev
    print(f'抬 {cw.name} {bone}: 最深 {worst:.3f}')


# ---------- 甲片、石板的上色（配 _mon70b_golem 的 Smooth / group 用） ----------

def panel(col, hi, lo, ink, frame=None, regs=(), spots=(), spot=None, up=(.42, -.45), line_w=.0032, axis='y', amt=(.8, .8), inner=None):
    """一块甲片自己的颜色：上沿亮一阶、下沿暗一阶；frame=(宽, 颜色)：四周一圈石框，框和里面之间一条深线；
    regs=[(fn(q, P) → 有向距离（米，里面为负）, 颜色)]：另外的色块，也描边；spots=[(朝哪个方向, 半径)]：露出来的斑；
    axis 是正面朝哪根轴（框按另外两根轴量）；inner：框里面的颜色比外面低一点的那圈影子"""
    pts = {}

    def paint(s, P, cur):
        P = np.asarray(P, float); q = s.loc(P); r = s.r; k = (P[:, 2] - s.c[2])/r[2]
        t = np.repeat(rgb(col)[None].astype(float), len(P), 0)
        t = t + (rgb(hi) - t)*(smoothstep(up[0] - .05, up[0] + .05, k)*amt[0])[:, None]
        t = t + (rgb(lo) - t)*(smoothstep(up[1] + .05, up[1] - .05, k)*amt[1])[:, None]
        if spots:
            if id(s) not in pts: pts[id(s)] = [(s.surface(s.R @ (np.asarray(d, float)*r)), w) for d, w in spots]
            d = np.full(len(P), 9.)
            for i, (c, w) in enumerate(pts[id(s)]):
                v = P - c; a = np.arctan2(v[:, 2], v[:, 0] + v[:, 1]*.7)
                d = np.minimum(d, np.linalg.norm(v, axis=1) - w*(1 + .16*np.sin(a*3 + i*2.1) + .08*np.sin(a*5 + i)))
            g = rgb(spot); t = t + (g*(1 - .12*(k < up[1])[:, None]) - t)*aa_mask(d, .0020)[:, None]
        R = []
        if frame:
            i, j = {'y': (0, 2), 'x': (1, 2), 'z': (0, 1)}[axis]; p = max(s.p, 2.4)
            g = (np.abs(q[:, i]/r[i])**p + np.abs(q[:, j]/r[j])**p)**(1/p)
            R.append(((1 - g)*min(r[i], r[j]) - frame[0], frame[1]))
        R += [(np.asarray(f(q, P), float), c) for f, c in regs]
        for d, c in R:
            g = np.repeat(rgb(c)[None].astype(float), len(P), 0)
            g = g*(1 + .10*smoothstep(up[0] - .05, up[0] + .05, k) - .20*smoothstep(up[1] + .05, up[1] - .05, k))[:, None]
            m = aa_mask(d, .0014)[:, None]; t = t*(1 - m) + np.clip(g, 0, 1)*m
            t = t + (rgb(ink) - t)*aa_mask(np.abs(d) - line_w, .0014)[:, None]
        return t
    return paint


def poly_sd(px, py, poly):
    """点到多边形的有向距离（里面为负）"""
    Q = np.asarray(poly, float); n = len(Q); d = np.full(px.shape, 9.); ins = np.zeros(px.shape, bool)
    for i in range(n):
        ax, ay = Q[i]; bx, by = Q[(i + 1) % n]; ex, ey = bx - ax, by - ay
        t = np.clip(((px - ax)*ex + (py - ay)*ey)/max(ex*ex + ey*ey, 1e-12), 0, 1)
        d = np.minimum(d, np.hypot(px - ax - ex*t, py - ay - ey*t))
        c = (ay > py) != (by > py)
        ins ^= c & (px < ax + (py - ay)/(ey if abs(ey) > 1e-12 else 1e-12)*ex)
    return np.where(ins, -d, d)


def line_sd(px, py, pts, w):
    """点到折线的距离减半宽"""
    C = np.asarray(pts, float); return _seg(np.asarray(px, float), np.asarray(py, float), C, np.full(len(C), w))


def face_on(m, base, draw, skin_col, ink, z, gap, size, y=-.30, off=.0040, glow=.45, tex=144, flat=None):
    """眼睛贴在 base（几块实心）上，不管整个脑袋：眉甲、下巴鼓出来也不会把贴片带歪。闭眼、挨打、晕倒的线用 ink 画"""
    from mons._mon35 import own_eyes
    c = Clay(k=.004)
    for b in base: c.sdf(b.sdf, b.bbox, bone='head', k=.004)
    f = c.build('eyebase', Skin(skin_col), tris=900, face=False, voxel=.0075); f.bone, f.w = 'head', None
    face(m, f, style='bead', at=(0, y, z), size=(size[0]*.8, size[1]*.8), gap=gap, iris=ink, pupil=ink, rim=ink,
         mouth=None, cheek=None, brow=None, nose=None, skin_col=skin_col)
    own_eyes(m, f, (0, y, z), gap, size, draw, offset=off, glow=glow, dense=3., tex=tex, n=5)


def shell_plate(base, off, region, c, bbox, paint, rnd=.005):
    """贴着 base（距离场函数）鼓出来 off 厚的一片甲：region(P) < 0 的地方才有。给 group 当一块 Solid 用"""
    from mons._mon70b_golem import Solid, smax

    class _Shell(Solid):
        def sdf(self, P):
            P = np.asarray(P, float)
            return smax(np.asarray(base(P), float) - off, np.asarray(region(P), float), rnd).astype(np.float32)

        def paint(self, P, cur):
            return paint(self, np.asarray(P, float), cur)
    s = _Shell(); s.c = np.asarray(c, float); s.bbox = (np.asarray(bbox[0], float), np.asarray(bbox[1], float))
    s.r = (s.bbox[1] - s.bbox[0])/2; s.R = np.eye(3); s.loc = lambda P: np.asarray(P, float) - s.c; s.p = 3.
    return s


def flame(m, name, at, dir, face, tongues, bone='body', outer='#ff7a22', core='#ffd75a', edge='#e4520f', thick=.7, n=7, ring=6,
          core_w=.50, core_l=.74, res=64, dense=.6, glow=.8, loose=True, sway=0.):
    """一团火：几条舌头，每条是一根收成尖的扁管子（尖是真尖，不过体素）。tongues=[(中线 [(x, y)…], 半宽 […])]，在「face 朝着你、dir 朝上」的平面里，单位米。
    黄芯、深色的边按离中线多远画在一张小图上"""
    X = [p for t, w in tongues for p in t]; W = max(max(w) for _, w in tongues) + .012
    lo = np.min(X, 0) - W; hi = np.max(X, 0) + W
    pl = Puff([(lo[0], lo[1], 1), (hi[0], lo[1], 1), (hi[0], hi[1], 1), (lo[0], hi[1], 1)], at=tuple(at), dir=tuple(dir), face=tuple(face), size=1.)
    V, F, L = [], [], []
    for k, (t, w) in enumerate(tongues):
        C = catmull(np.asarray(t, float), n); ww = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(w)), w)
        T = np.gradient(C, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); N = np.stack([-T[:, 1], T[:, 0]], 1)
        L.append((catmull(np.asarray(t, float), 25), np.interp(np.linspace(0, 1, 25), np.linspace(0, 1, len(w)), w)))
        o = len(V)
        V.append(pl.at(*C[0], 0.))
        for i in range(n - 1):
            for j in range(ring):
                a = 2*math.pi*j/ring; q = C[i] + N[i]*ww[i]*math.cos(a); V.append(pl.at(q[0], q[1], ww[i]*thick*math.sin(a)))
        V.append(pl.at(*C[-1], 0.)); e = len(V) - 1; r = lambda i, j: o + 1 + i*ring + j % ring
        F += [[o, r(0, j + 1), r(0, j)] for j in range(ring)] + [[r(i, j), r(i, j + 1), r(i + 1, j + 1), r(i + 1, j)] for i in range(n - 2) for j in range(ring)] + [[r(n - 2, j), r(n - 2, j + 1), e] for j in range(ring)]
    V = np.array([np.asarray(v, float) for v in V])
    q = V[np.array([f[:3] for f in F])]; vol = np.einsum('ij,ij->i', q[:, 0] - V.mean(0), np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])).sum()
    if vol < 0: F = [f[::-1] for f in F]

    def tone(ctx, cur):
        x, y, _ = pl.local(np.asarray(ctx.pos, float)); best = np.full(len(x), 9.); s = np.zeros(len(x)); sd = np.full(len(x), 9.)
        for C, w in L:
            d = np.hypot(x[:, None] - C[None, :, 0], y[:, None] - C[None, :, 1]); r = d/np.maximum(w, .004)[None]
            j = r.argmin(1); i = np.arange(len(x)); b = r[i, j] < best
            s = np.where(b, j/24, s); best = np.minimum(best, r[i, j]); sd = np.minimum(sd, (d - w).min(1))
        cur = cur + (rgb(edge) - cur)*aa_mask(-sd - .0055, .003)[:, None]*.75
        lim = core_w*(1 - smoothstep(core_l*.55, core_l, s))
        return cur + (rgb(core) - cur)*smoothstep(.06, -.06, best - lim)[:, None]
    p = Part(name, V, F, skin=Skin(outer, tone, shade=0), bone=bone); p.glow, p.loose = glow, loose
    flat_decal(p, pl, res=res); p.dense = dense; m.add(p)
    return p


# ---------- 龙：一层压一层的肚甲、王冠、水晶、尖角 ----------

def spike(name, pts, r, col, bone, segs=5, samples=4, layers=(), line=None):
    """一根收成尖的弯锥：爪、角、耳后的尖、背鳍都用它"""
    from kit.parts import _tube_mesh, _wrap_part
    p = strip_decal(_wrap_part(name, *_tube_mesh([tuple(q) for q in pts], list(r), segs=segs, samples=samples, round_cap=0), Skin(col, *layers), bone=bone))
    if line is not None: p.line = line
    return p


def on_skin(body, p, d, sink=.007):
    """从外面顺着 -d 往里摸，碰到皮就停：返回刚好埋进皮里 sink 深的那一点（刺的根埋太深会被当成悬空的零件）"""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    t = BVHTree.FromPolygons([tuple(v) for v in np.asarray(body.v, float)], [tuple(int(i) for i in f) for f in body.f]); n = unit(np.asarray(d, float))
    h = t.ray_cast(Vector(np.asarray(p, float) + n*.16), Vector(-n), .32)[0]
    return (np.array(h) if h is not None else np.asarray(p, float)) - n*sink


def like(part, body, at=None):
    """骨头份量照抄皮上最近的点（at 给了就整块一样），长在皮上的东西不会浮起来、陷进去"""
    V = np.asarray(body.v, float); P = np.asarray(part.v, float) if at is None else np.asarray(at, float)[None]
    d = ((P[:, None] - V[None])**2).sum(2); k = np.argsort(d, 1)[:, :4]; g = 1/(np.take_along_axis(d, k, 1) + 1e-6); g /= g.sum(1, keepdims=True)
    w = {b: (np.asarray(a, float)[k]*g).sum(1) for b, a in body.w.items()}
    part.w = {b: (a if at is None else np.full(len(part.v), a[0])).astype(np.float32) for b, a in w.items() if a.max() > .02}
    return part


def scutes(m, body, line, count, cols, name='scutes', vee=.045, step=.012, cells=6, low=.0095, cut=None, edge=.20, dense=1.4):
    """从下巴一直铺到肚子的甲片：一片压着一片，每片下沿真的翘起来一层，中间往下弯成 V。
    line = [(里面的中线点, 朝外的方向, 半张开几度)…]；cols = (甲片, 亮边, 暗处, 墨线)；cut = 每片的上沿在第几成（不给就匀着分）"""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    V = np.asarray(body.v, float); tree = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in f) for f in body.f])
    C = np.array([l[0] for l in line], float); D = np.array([unit(np.asarray(l[1], float)) for l in line]); A = np.array([l[2] for l in line], float)
    q = catmull(np.c_[C, D, A], 160); C, D, A = q[:, :3], q[:, 3:6], np.radians(q[:, 6]); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C + D*.1, axis=0), axis=1))]
    T = unit(np.gradient(C, axis=0)); E = np.asarray(cut if cut is not None else np.linspace(0, 1, count + 1))*(L[-1] - vee)
    P, UV, F = [], [], []; us = np.linspace(-1, 1, cells + 1)

    def at(s, u, h):
        s = float(np.clip(s + vee*(1 - abs(u))**1.15, 0, L[-1])); f = lambda X: np.array([np.interp(s, L, X[:, k]) for k in range(X.shape[1])])
        c, d, t, a = f(C), f(D), f(T), float(np.interp(s, L, A)); d = unit(d - t*(d @ t)); sd = np.cross(t, d); sd = sd if sd[0] > 0 else -sd
        r = d*math.cos(a*u) + sd*math.sin(a*u); far = lambda q: (lambda t: t[3] if t[0] is not None else .1)(tree.ray_cast(Vector(c), Vector(q), .6))      # 从里往外量到皮有多远；不许跨到腿上去
        return c + r*(min(far(r), far(d)*1.12) + h), s
    for i in range(len(E) - 1):
        for v, h in ((0., low), (.5, low + step*.55), (1., low + step)):
            for u in us:
                rim = abs(u) > .99; X, s = at(E[i] + (E[i + 1] - E[i])*v, u, -.004 if rim else h*(1 if abs(u) < .75 else .8)); P.append(X); UV.append((u, i + v*.998))
    n = cells + 1; rows = len(P)//n
    for r in range(rows - 1):
        for c in range(cells):
            a, b = r*n + c, (r + 1)*n + c; F.append([a, b, b + 1, a + 1])
    P = np.array(P); UV = np.array(UV); G = np.array(F); Q = np.cross(P[G[:, 2]] - P[G[:, 0]], P[G[:, 3]] - P[G[:, 1]]); mid = P[G].mean(1)
    if (Q*(mid - np.array([0, mid[:, 1].mean() + .15, mid[:, 2].mean() + .1]))).sum() < 0: F = [f[::-1] for f in F]
    scale = np.array([.115, (L[-1])/(len(E) - 1)])

    def paint(ctx, cur):
        u, v = ctx.fuv[:, 0], ctx.fuv[:, 1]; k = v - np.floor(v + 1e-6); x = np.abs(u)
        t = np.repeat(rgb(cols[0])[None].astype(float), len(u), 0)
        t = t + (rgb(cols[2]) - t)*(smoothstep(.30, 0, k)*.75)[:, None]
        t = t + (rgb(cols[1]) - t)*(smoothstep(.62, .74, k)*(1 - smoothstep(.84, .90, k)))[:, None]*.8
        t = t + (rgb(cols[2]) - t)*(smoothstep(.55, 1., x)*.45)[:, None]
        t = t + (rgb(cols[3]) - t)*np.maximum(smoothstep(.885, .915, k), np.maximum(smoothstep(.035, .010, k), smoothstep(1 - edge, 1 - edge*.7, x)))[:, None]
        return t.astype(np.float32)
    p = Part(name, P, F, skin=Skin(cols[0], shade=0), bone='body', line=0, sharp=40, uv=UV)
    p.skin = Skin(cols[0], _by_uv(p, UV, scale, paint), shade=0); p._flat = UV*scale; p.dense = dense; like(p, body); m.add(p)
    return p


def _by_uv(part, UV, scale, fn):
    """上色按这片自己的 (u, v) 来：先找最近的三角形，再按重心插回去"""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    from mathutils.interpolate import poly_3d_calc
    V = np.asarray(part.v, float); F = [tuple(int(i) for i in f) for f in part.f]; tree = BVHTree.FromPolygons([tuple(v) for v in V], F); vs = [Vector(v) for v in V]

    def layer(ctx, cur):
        P = np.asarray(ctx.pos, float); out = np.zeros((len(P), 2))
        for i, p in enumerate(P):
            h = tree.find_nearest(Vector(p)); f = F[h[2]]; w = np.array(poly_3d_calc([vs[j] for j in f], h[0])); out[i] = w @ UV[list(f)]
        ctx.fuv = out
        return fn(ctx, cur)
    return layer


def crown(m, o, r0, h, hi, cols, n=5, flare=.32, th=.012, lean=.10, front=1.25, bone='head', name='crown'):
    """王冠：一整圈实心带子，n 个尖，正前面那个最高。cols = (面, 亮, 暗)"""
    N = n*2; V, F = [], []
    for i in range(N):
        a = 2*np.pi*i/N; k = 1. - i % 2; top = h + (hi*(front if i == 0 else 1.) - h)*k
        d = np.array((np.sin(a), -np.cos(a), 0)); rr = lambda z: r0*(1 + flare*z/hi)
        V += [d*rr(0), d*rr(top) + (0, 0, top), d*(rr(top) - th*(.45 + .55*(1 - k))) + (0, 0, top), d*(rr(0) - th)]
    for i in range(N):
        a, b = i*4, (i + 1) % N*4
        for q in range(3): F += [[a + q, b + q, b + q + 1], [a + q, b + q + 1, a + q + 1]]
    c, s = math.cos(lean), math.sin(lean); V = np.array(V) @ np.array([[1, 0, 0], [0, c, -s], [0, s, c]]).T + np.asarray(o, float)

    def metal(ctx, cur):
        q = np.asarray(ctx.pos, float) - np.asarray(o); x = np.sin(np.arctan2(q[:, 0], -q[:, 1])*2.5 + .9)
        cur = mix(cur, cols[1], (smoothstep(.35, .9, x)*.85)[:, None]); inner = (q[:, :2]*np.asarray(ctx.nrm)[:, :2]).sum(1) < 0
        cur = mix(cur, cols[2], (inner*.85)[:, None])
        return mix(cur, cols[2], (smoothstep(.014, .006, q[:, 2])*.8)[:, None]).astype(np.float32)
    p = Part(name, V, F, Skin(cols[0], metal, shade=.15), bone=bone, line=.5, sharp=40); m.add(p)
    return p


def crystal(name, at, tip, r, cols, bone='body', sides=6, roll=0., split=(.44, .62), belly=.40, flat=.72, face=None, dense=1.):
    """一颗长水晶：上半截收成尖、是金的，下半截是紫的，两种颜色的交界一高一低（跟着棱走）。
    cols = (上亮, 上中, 上暗, 下亮, 下中, 下暗)；face = 扁的那一面朝哪"""
    at, tip = np.asarray(at, float), np.asarray(tip, float); T = tip - at; L = np.linalg.norm(T); T /= L
    f = np.asarray(face if face is not None else (0, -1, .1), float); f = unit(f - T*(f @ T)); s = np.cross(T, f); V = []; a = [2*np.pi*(i + roll)/sides for i in range(sides)]
    ring = lambda k, j: (s*math.cos(a[j]) + f*math.sin(a[j])*flat)*r*k
    V += [at + ring(.62, j) for j in range(sides)] + [at + T*L*split[j % 2] + ring(1. if j % 2 else .94, j) for j in range(sides)] + [tip]
    F = [[j, (j + 1) % sides, sides + (j + 1) % sides, sides + j] for j in range(sides)] + [[sides + j, sides + (j + 1) % sides, 2*sides] for j in range(sides)]
    V = np.array(V); G = V[F[0]]
    if np.cross(G[1] - G[0], G[2] - G[0]) @ (G.mean(0) - at - T*L*.25) < 0: F = [q[::-1] for q in F]
    lt = unit(np.array([-.35, -.55, .75]))

    def tone(ctx, cur):
        P = np.asarray(ctx.pos, float) - at; k = np.asarray(ctx.nrm, float) @ lt; h = P @ T/L; x = P @ s; y = P @ f/flat; g = np.arctan2(y, x)*sides/(2*np.pi) - roll
        e = np.abs((g/2 - np.floor(g/2)) - .5)*2; line = split[0]*e + split[1]*(1 - e) if True else 0
        up = (h > line - .02)[:, None]; pick = lambda c: np.where((k > .62)[:, None], rgb(c[0]), np.where((k > .20)[:, None], rgb(c[1]), rgb(c[2])))
        out = np.where(up, pick(cols[:3]), pick(cols[3:])); rim = np.abs(g - np.round(g))*2*np.pi/sides*r*np.clip((1 - h)/.45, .1, 1)
        return mix(out, '#fff6dc', (smoothstep(.0042, .0018, rim)*(k > -.1)*.65)[:, None]).astype(np.float32)          # 棱上一道细亮线
    p = Part(name, V, F, skin=Skin(cols[1], tone, shade=0), bone=bone, sharp=8, keep=True, line=.8); p.dense = dense
    return p


def feathers(name, pl, rows, paint, tiles, bones, both=False, line=.75, dense=1., glow=None, cuts=(0, .27, .51, .73, .90), tilt=.0022):
    """一把真的一根根叠着的羽毛。pl = 平面（_mon32_dragon.Plane），rows = [(第几种, 根 (x, y), 尖 (x, y), 半宽, 弯多少, 离平面多高, 跟第二根骨头几成)…]；
    每根是正反两张几乎贴在一起的薄片（侧着看也不露里子；tilt = 横着歪多少，正的压住里面那根、负的压住外面那根；一层比一层高，层层压着不打架；cuts = 切几刀，可以每种羽毛各给一份），同一种的羽毛共用贴图上的一格：tiles = [(半宽, 长)…]，paint(第几种, 根到尖 0..1, 横着 -1..1) → 颜色"""
    P, N, F, UV, FL, W = [], [], [], [], [], []; Z = np.array([0, 0, 1.])
    prof = lambda s: np.interp(s, [0, .30, .70, .90, 1], [.60, .92, 1., .68, 0])
    off = np.r_[0, np.cumsum([2.3*t[0] + .004 for t in tiles])]
    for kind, a, b, w, bend, z, share in rows:
        a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; L = np.linalg.norm(d); t = d/L; r = np.array([t[1], -t[0]]); tw, tl = tiles[kind]
        c = lambda s: a + d*s + r*bend*L*4*s*(1 - s); tan = lambda s: unit(d + r*bend*L*4*(1 - 2*s))
        cs = cuts[kind] if np.ndim(cuts[0]) else cuts
        for up in (1, -1):
            i0 = len(P)
            for s in cs:
                q = tan(s); side = np.array([q[1], -q[0]])
                for k in (-1, 1):
                    xy = c(s) + side*k*w*prof(s); P.append(pl.at(xy[0], xy[1], z - k*tilt + up*.00003)); n = np.array([side[0]*k*.55, side[1]*k*.55, up])
                    N.append(pl.M @ unit(n)); UV.append((kind + .98*s, .5 + .2*k)); FL.append((off[kind] + tw*(1 + k*prof(s)), tl*s)); W.append(share)
            xy = c(1.); q = tan(1.); P.append(pl.at(xy[0], xy[1], z + up*.00003)); N.append(pl.M @ unit(np.array([q[0]*.6, q[1]*.6, up]))); UV.append((kind + .98, .5)); FL.append((off[kind] + tw, tl)); W.append(share)
            m = len(cs); g = [[i0 + 2*i + q for q in tri] for i in range(m - 1) for tri in ((0, 1, 3), (0, 3, 2))] + [[i0 + 2*m - 2, i0 + 2*m - 1, i0 + 2*m]]
            A, B, C = (np.asarray(P[j]) for j in g[0][:3]); F += [f if np.cross(B - A, C - A) @ (pl.M[:, 2]*up) > 0 else f[::-1] for f in g]
    P, N, UV, FL, W = (np.asarray(x, float) for x in (P, N, UV, FL, W)); n = len(P)
    w = {bones[0]: 1 - W}
    if len(bones) > 1: w[bones[1]] = W
    if both:
        from kit.bird import swap_lr
        P, N, UV, FL = np.r_[P, mirror(P)], np.r_[N, mirror(N)], np.r_[UV, UV], np.r_[FL, FL]; F = F + [[i + n for i in f[::-1]] for f in F]
        w = {**{b: np.r_[v, 0*v] for b, v in w.items()}, **{swap_lr(b): np.r_[0*v, v] for b, v in w.items()}}

    def layer(ctx, cur):
        u, v = np.asarray(ctx.uv, float).T; k = np.floor(u + 1e-4).astype(int); return paint(k, np.clip((u - k)/.98, 0, 1), np.clip(np.tan((v - .5)*2*np.pi)/math.tan(.4*np.pi), -1, 1)).astype(np.float32)
    p = Part(name, P, F, skin=Skin('#ffffff', layer, shade=0), bone=bones[0], w={b: v.astype(np.float32) for b, v in w.items()}, n=N, uv=UV, line=line, dense=dense, glow=glow)
    p._flat = FL; return p


def saw(name, P, D, H, W, cols, body, line=.7, dense=1.):
    """一排挨着的三角刺：P = 刺根一个接一个的点（n + 1 个，在皮上），D = 每个点朝外的方向，H / W = 每个刺多高、多厚；尖往后倒。cols = (面, 亮, 暗)"""
    P, D = np.asarray(P, float), np.asarray(D, float); V, F, UV, FL = [], [], [], []; n = len(P) - 1; H, W = np.broadcast_to(H, n), np.broadcast_to(W, n)
    for i in range(n):
        a, b = P[i], P[i + 1]; d = unit(D[i] + D[i + 1]); t = b - a; s = unit(np.cross(t, d)); m = (a + b)/2; k = len(V); g = d*.006
        V += [a - g, m + s*W[i] - g, b + t*.10 - g, m - s*W[i] - g, a + t*.80 + d*H[i]]; UV += [(0, .5), (0, .6), (0, .5), (0, .4), (1, .5)]; h = .034; l = .034
        FL += [(0, 0), (l*.5, 0), (l, 0), (l*.5, 0), (l*.72, h)]
        for q in ([0, 1], [1, 2], [2, 3], [3, 0]):
            f = [k + q[0], k + q[1], k + 4]; A, B, C = (V[j] for j in f); c0 = (V[k] + V[k + 1] + V[k + 2] + V[k + 3])/4
            F.append(f if np.cross(B - A, C - A) @ ((A + B)/2 - c0) > 0 else f[::-1])

    def layer(ctx, cur):
        u = np.asarray(ctx.uv, float)[:, 0]; return mix(mix(rgb(cols[0])[None].repeat(len(u), 0), cols[2], (smoothstep(.34, .10, u)*.85)[:, None]), cols[1], (smoothstep(.55, .85, u)*.7)[:, None]).astype(np.float32)
    p = Part(name, V, F, skin=Skin(cols[0], layer, shade=0), bone='body', uv=np.array(UV), line=line, dense=dense); p._flat = np.array(FL); return like(p, body)
