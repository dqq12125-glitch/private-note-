# 第 62 批自用的小工具（下划线开头，all.js 不当怪兽）：竖直的白肚兜、尾巴不扎地、逐帧贴地、一圈圈的斑点
from kit import *
from kit.base import F32
from kit.paint import _apply


def bib(col, half, prim=None, dirn=(0, -.5, -.85), top=9., cut=.06, soft=.004, wave=None):
    """肚兜：身子正下方和正前方、离中线 half 以内涂浅色，两边是直的；half 可以是数，也可以是 fn(y, z)；
    dirn 是「肚子那一面」的朝向，背上和屁股不会沾到"""
    D = unit(np.asarray(dirn, float)).astype(F32)

    def layer(ctx, cur):
        x, y, z = ctx.pos.T
        w = half(y, z) if callable(half) else half
        if wave is not None:
            w = w + wave[0]*np.sin(z*wave[1])
        m = aa_mask((np.abs(x)-w).astype(F32), soft)*smoothstep(cut-.05, cut+.05, ctx.nrm @ D)*aa_mask((z-top).astype(F32), soft)
        return _apply(ctx, cur, col, m.astype(F32), prim=prim)
    return layer


def ovals(col, pts, ring=None, ring_w=.009, soft=.0028, prim=None, both=True):
    """贴着皮的椭圆斑，每个自己定大小和斜度：pts = [(点, 法线, 长半径, 短半径, 斜多少度), …]，长轴默认顺着身子（Y）"""
    items = []
    for p, n, a, b, ang in pts:
        p, n = np.asarray(p, float), unit(n)
        u = np.array([0., 1., 0.]) if abs(n[1]) < .8 else np.array([1., 0., 0.])
        u = unit(u-n*(u @ n)); v = np.cross(n, u)
        t = np.radians(ang)
        u, v = u*np.cos(t)+v*np.sin(t), v*np.cos(t)-u*np.sin(t)
        for s in ([1, -1] if both and abs(p[0]) > 1e-3 else [1]):
            f = np.array([s, 1., 1.])
            items.append((p*f, u*f, v*f, n*f, a, b))

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        sd = np.full(len(P), 1e3, F32)
        for p, u, v, n, a, b in items:
            q = P-p.astype(F32)
            near = np.where((np.abs(q).max(1) < a+.05))[0]
            if not len(near):
                continue
            q = q[near]
            x, y, z = q @ u.astype(F32), q @ v.astype(F32), q @ n.astype(F32)
            k = np.sqrt((x/a)**2+(y/b)**2+(z/.06)**2)
            g = np.sqrt((x/a**2)**2+(y/b**2)**2)+1e-6
            sd[near] = np.minimum(sd[near], np.where(k > 1e-4, k*(k-1)/np.maximum(g, .2), -b))
        return _apply(ctx, cur, col, aa_mask(sd, soft), prim=prim, edge_col=ring, sd=sd, edge_w=ring_w, soft=soft)
    return layer


def claws(col, curves, ring=None, ring_w=.007, soft=.0025, prim=None, both=True):
    """爪痕一样的条纹：curves = [(皮上的点列, 宽度列), …]，宽度沿线变化（半宽，尖上写 0），外圈描一道 ring。
    按空间距离画，不管接缝和正反面，翻过背也不会断"""
    from kit.base import catmull
    items = []
    for pts, ws in curves:
        C = catmull(np.asarray(pts, float), max(len(pts)*4, 14))
        W = np.interp(np.linspace(0, 1, len(C)), np.linspace(0, 1, len(ws)), ws)
        for s in ([1, -1] if both else [1]):
            items.append((C*np.array([s, 1., 1.]), W))

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        sd = np.full(len(P), 1e3, F32)
        for C, W in items:
            pad = W.max()+.03
            near = np.where(np.all((P > C.min(0)-pad) & (P < C.max(0)+pad), 1))[0]
            if not len(near):
                continue
            q = P[near]
            best = np.full(len(q), 1e3, F32)
            for i in range(len(C)-1):
                e = C[i+1]-C[i]
                t = np.clip(((q-C[i]) @ e)/max(e @ e, 1e-12), 0, 1)
                d = np.linalg.norm(q-C[i]-t[:, None]*e, axis=1)-(W[i]+(W[i+1]-W[i])*t)
                best = np.minimum(best, d)
            sd[near] = np.minimum(sd[near], best)
        return _apply(ctx, cur, col, aa_mask(sd, soft), prim=prim, edge_col=ring, sd=sd, edge_w=ring_w, soft=soft)
    return layer


def whisker(m, name, pts, r, col, bone='head', n=6):
    """一对胡须（写 +X 那根，另一根自动翻）：根粗、梢细"""
    from kit.parts import _tube_mesh, _wrap_part
    rr = list(np.interp(np.linspace(0, 1, len(pts)), [0, .55, 1], [r, r*.85, r*.18]))
    m.add(strip_decal(_wrap_part(name, *_tube_mesh(pts, rr, segs=4, samples=n), Skin(col), line=.35, bone=bone), bins=6), both=True)


def shards(m, name, items, pal, bone, both=False, sides=5, tip=.42, up=.5, line=.8, amt=(.75, .8)):
    """一簇尖晶：items = [(根, 朝向, 长, 粗), …]，pal = (本色, 亮面, 暗面)。
    埋在皮里的底面不要；同一个角上的法线并到一起，黑边才不会在棱上断开"""
    from kit.rock import flat_part, prism_pts
    col, hi, lo = pal
    sol = [prism_pts(at, d, h, r, sides=sides, tip=tip, taper=.04, bury=.03, roll=i*31+8, jit=.05, seed=i+3) for i, (at, d, h, r) in enumerate(items)]
    for p, s in zip(flat_part(name, sol, col, hi=hi, lo=lo, amt=amt, up=up, down=-.12, bone=bone, sharp=None, both=both, line=line), (1, -1)):
        D = [unit(np.asarray(d, float)*np.array([s, 1., 1.])) for _, d, _, _ in items]
        A = [np.asarray(a, float)*np.array([s, 1., 1.]) for a, _, _, _ in items]
        tri = [t for q in p.f for t in ([q] if len(q) == 3 else [[q[0], q[1], q[2]], [q[0], q[2], q[3]]])]
        keep = []
        for t in tri:
            a, b, c = p.v[t]
            n = unit(np.cross(b-a, c-a)); k = int(np.argmin([np.linalg.norm(a-q) for q in A]))
            if n @ D[k] < -.8:
                continue
            keep.append((t, n))
        # 同一个角、同一种明暗的点并成一个（颜色只看落在色板哪一格），法线按面积摊匀：点少一大半，描边也不断
        key = np.c_[np.round(p.v*2e4), np.floor(p.img_uv[:, 0]*3)].astype(np.int64)
        _, first, g = np.unique(key, axis=0, return_index=True, return_inverse=True); g = np.asarray(g).reshape(-1)
        _, at_g = np.unique(key[first][:, :3], axis=0, return_inverse=True); at_g = np.asarray(at_g).reshape(-1)
        F = [[int(g[v]) for v in t] for t, _ in keep]
        acc = np.zeros((at_g.max()+1, 3))
        for t, (_, n) in zip(F, keep):
            for v in t:
                acc[at_g[v]] += n
        V, uvi = p.v[first], p.img_uv[first]
        used = np.unique(np.array(F)); new = -np.ones(len(V), int); new[used] = np.arange(len(used))
        p.f = [[int(new[v]) for v in t] for t in F]
        p.v = V[used]; p.n = np.array([unit(x) for x in acc[at_g][used]]); p.uv = np.zeros((len(used), 2)); p.img_uv = uvi[used]
        m.add(p)


def bean(name, a, b, r, skin, bone, segs=8, rows=6, flat=1., nrm=None, fat=.0, tip=1., line=1.):
    """一颗豆子 / 圆头锥：从 a 到 b，中间最粗 r，两头圆的；flat 沿 nrm 方向压扁，fat 0 是椭球、1 接近胶囊，tip < 1 时 b 那头收细。
    封口是真的闭合的，不会有破边"""
    from kit.base import Part
    a, b = np.asarray(a, float), np.asarray(b, float)
    Z = unit(b-a); L = np.linalg.norm(b-a)/2; M = (a+b)/2
    N = np.asarray(nrm if nrm is not None else ((0, 0, 1) if abs(Z[2]) < .9 else (0, -1, 0)), float)
    N = unit(N-Z*(N @ Z)); X = np.cross(N, Z)
    V, uv = [M-Z*L], [[0., .5]]
    th = 2*np.pi*(np.arange(segs)+.5)/segs
    for i in range(1, rows):
        u = -np.cos(np.pi*i/rows)
        k = (np.sqrt(max(1-u*u, 0))*(1-fat)+fat*(1-abs(u)**5)**.5)*(1+(tip-1)*max(0, (u+1)/2)**1.6)
        for t in th:
            V.append(M+Z*L*u+X*np.cos(t)*r*k+N*np.sin(t)*r*k*flat); uv.append([(u+1)/2, t/(2*np.pi)])
    V.append(M+Z*L); uv.append([1., .5])
    F = [[0, 1+(j+1) % segs, 1+j] for j in range(segs)]
    for i in range(rows-2):
        p, q = 1+i*segs, 1+(i+1)*segs
        F += [[p+j, p+(j+1) % segs, q+(j+1) % segs, q+j] for j in range(segs)]
    p, e = 1+(rows-2)*segs, len(V)-1
    F += [[p+j, p+(j+1) % segs, e] for j in range(segs)]
    return Part(name, V, F, skin=skin, bone=bone, uv=np.array(uv), line=line)


def lids(m, body, at, size, gap, grow=(1.18, 1.05), hit=True, **kw):
    """闭眼片和挨打片单独做、比眼睛大一圈：眼睛长在斜坡上时，默认的片和眼睛歪的角度不一样，会从边上露出眼圈的黑线。
    先 face(..., blink=False, hit=False)，再调这个"""
    from kit.face import face_lids, face_hit_patch
    sz = (size[0]*1.15*grow[0], size[1]*1.15*grow[1])
    kw = dict(size=sz, gap=gap, **kw)
    m.add(face_lids(m, body, at, offset=.0092, **kw))
    if hit:
        m.add(face_hit_patch(m, body, at, offset=.0094, **kw))


def zigzag(t):
    """毛茬那样的锯齿：0..1 之间慢慢上去、一下子下来，每个高低不一样"""
    t = np.asarray(t, float); i = np.floor(t); f = t-i
    return np.where(f < .72, f/.72, (1-f)/.28)*(.55+.45*np.abs(np.sin(i*2.4+1.3)))


def around(col, blobs, cy=0., soft=.004, prim=None, teeth=None):
    """绕着脑袋量的椭圆（一整片白面罩）：blobs = [(方位角°, 高, 半宽°, 半高, 方不方), …]，侧面和正面是同一片，不会在侧面断掉；
    cy 是绕着量的那根竖轴的 y；teeth = (高, 每圈几个) 给边上加一圈毛茬"""
    def layer(ctx, cur):
        x, y, z = ctx.pos.T
        th = np.degrees(np.arctan2(np.abs(x), -(y-cy)))
        sd = np.full(len(x), 9., F32)
        for a, h, w, r, p in blobs:
            k = (np.abs((th-a)/w)**p+np.abs((z-h)/r)**p)**(1/p)
            sd = np.minimum(sd, (k-1)*r)
        if teeth is not None:
            sd = sd+teeth[0]*zigzag(np.arctan2(x, -(y-cy))*teeth[1]/(2*np.pi))
        m = aa_mask(sd.astype(F32), soft)*(np.isin(ctx.prim, prim) if prim is not None else 1)
        return cur*(1-m[:, None])+rgb(col)*m[:, None]
    return layer


def wrap(col, poly, cy=0., R=.24, ring=None, ring_w=.006, soft=.0028, prim=None, grow=0.):
    """绕着头画的一块：poly 是 smooth_poly 那样的点，横坐标是绕 (0, cy) 那根竖轴转了多少度（正前方 0，侧面 90），纵坐标是高。
    左右对称；从正面和从侧面看都不断、不拉花"""
    from kit.paint import _sd_poly2d
    C = smooth_poly([(np.radians(a)*R, *r) for a, *r in poly], sym=True)

    def layer(ctx, cur):
        x, y, z = ctx.pos.T
        sd = _sd_poly2d((np.arctan2(x, -(y-cy))*R).astype(F32), z.astype(F32), C)-F32(grow)
        return _apply(ctx, cur, col, aa_mask(sd, soft), prim=prim, edge_col=ring, sd=sd, edge_w=ring_w, soft=soft)
    return layer


def thin(part, puff, tip=.35):
    """一片耳朵越往尖上越薄"""
    x, y, z = puff.local(part.v)
    f = np.interp(y, [0, puff.len], [1, tip])
    part.v = part.v-np.outer(z*(1-f), puff.M[:, 2])
    return part


def spikes(c, spots, r=.030, tip=.003, k=.012):
    """一撮撮尖毛和身子一起塑：spots = [(从里面哪一点, 朝哪个方向找皮, 尖往哪边指, 长, 骨头, 翘), …]；左右各一份。
    返回没有毛的那坨黏土，calm() 要用"""
    import copy
    base = copy.copy(c); base.prims = list(c.prims); cones = []
    for p0, d, to, L, bone, lift in spots:
        p, n = base.surface(p0, d)
        t = np.asarray(to, float); t = unit(t-n*(t @ n))
        cones.append((p-n*r*.72-t*L*.45, p+n*L*lift+t*L*.72, bone))
    for a, b, bone in cones:
        c.cone(a, b, r, tip, round=tip, bone=bone, both=True, k=k, name='fur')
    return base


def calm(body, base, line=.4, own=.08):
    """毛茬上的点改用底下那层皮的法线：光影和身子连成一片，描边也只在轮廓上收成细尖，正面看不到一块块黑印"""
    out = np.asarray(base.eval(body.v.astype(F32)), float)
    k = smoothstep(.0005, .006, out)
    g = np.asarray(base.grad(body.v.astype(F32), eps=.004), float)
    n = np.asarray(body.n, float); own = np.full(len(n), float(own))
    T = np.array([[f[0], f[i], f[i+1]] for f in body.f for i in range(1, len(f)-1)])
    fn = np.cross(body.v[T[:, 1]]-body.v[T[:, 0]], body.v[T[:, 2]]-body.v[T[:, 0]])
    for _ in range(12):                              # 毛茬背面的点多用一点自己的法线，不能和面反着
        m = n*(1-k[:, None])+(g*(1-own[:, None])+n*own[:, None])*k[:, None]
        m = m/np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
        bad = np.unique(T[np.sum(m[T].sum(1)*fn, 1) <= 0])
        if not len(bad):
            break
        own[bad] = np.minimum(own[bad]+.1, 1)
    body.n = m
    body.line = 1-(1-line)*k
    return body


def touch_line(col, beans, w=.005, soft=.002, both=True):
    """豆子挨着皮的地方描一圈线（描边壳埋在皮里看不见的那半圈补上）：beans = [(a, b, r), …]，和 bean() 用一样的数"""
    items = []
    for a, b, r in beans:
        a, b = np.asarray(a, float), np.asarray(b, float)
        for s in ([1, -1] if both else [1]):
            f = np.array([s, 1., 1.]); items.append(((a+b)/2*f, unit(b-a)*f, np.linalg.norm(b-a)/2, r))

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        sd = np.full(len(P), 9., F32)
        for M, Z, L, r in items:
            q = P-M.astype(F32); t = q @ Z.astype(F32)
            h = np.sqrt(np.maximum(np.sum(q*q, 1)-t*t, 0))
            k = np.sqrt((t/L)**2+(h/r)**2)
            sd = np.minimum(sd, (k-1)*k/np.maximum(np.sqrt((t/L**2)**2+(h/r**2)**2), 1e-6))
        m = aa_mask((np.abs(sd-w*.4)-w*.6).astype(F32), soft)[:, None]
        return cur*(1-m)+rgb(col)*m
    return layer


def tuck(m, d=.003, names=('eye.L', 'eye.R')):
    """眼睛贴片最外一圈往皮里收 d：眼睛长在脑袋侧面时，从斜后方就不会看到贴片翘起来的背面"""
    for p in m.parts:
        if p.name in names and p.img_uv is not None:
            e = np.asarray(p.img_uv, float)
            rim = (e.min(1) < 1e-3) | (e.max(1) > 1-1e-3)
            n = p.n if p.n is not None else np.tile((0., -1., 0.), (len(p.v), 1))
            p.v = p.v-np.asarray(n, float)*(rim*d)[:, None]


def low_z(cw, f, bones=None):
    """第 f 帧真的蒙皮以后，整只（或者主要跟着 bones 这几根骨头的点）最低有多低"""
    import bpy
    from kit.anim import _apply_frame_pose_live
    info = cw.info
    obj = info.mesh_obj
    if not hasattr(info, '_dom62'):
        nm = {g.index: g.name for g in obj.vertex_groups}
        info._dom62 = np.array([nm.get(max(v.groups, key=lambda g: g.weight).group, '') if len(v.groups) else '' for v in obj.data.vertices])
    dom = info._dom62
    pick = np.isin(dom, list(bones)) if bones else ~np.char.startswith(dom.astype(str), 'prop.')
    _apply_frame_pose_live(info, cw, f)
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    ev = obj.evaluated_get(dg)
    me = ev.to_mesh()
    co = np.empty(len(me.vertices)*3)
    me.vertices.foreach_get('co', co)
    ev.to_mesh_clear()
    M = np.array(obj.matrix_world, float)
    z = (co.reshape(-1, 3) @ M[:3, :3].T+M[:3, 3])[:, 2]
    return float(z[pick].min())


def keep_up(cw, bones=('tail1',), watch=('tail1', 'tail2'), floor=.006, most=60., axis=(1, 0, 0)):
    """尾巴会扎地的帧，把尾根往上抬到不碰地为止；相邻帧抹平，不会一跳一跳的。写在别的改动后面"""
    n = cw.span+1
    need = np.zeros(n)
    for f in range(1, n+1):
        done = 0.
        while low_z(cw, f, watch) < floor and done < most:
            for b in bones:
                add_turn(cw, b, f, axis, 4./len(bones))
            done += 4.
        need[f-1] = done
    if need.max() <= 0:
        return 0.
    wide = np.array([max(need[max(0, i-1):i+2].max(), .6*need[max(0, i-3):i+4].max()) for i in range(n)])
    if cw.loop:
        wide[-1] = wide[0] = max(wide[0], wide[-1])
    else:
        wide[0] = need[0]
    for f in range(1, n+1):
        for b in bones:
            add_turn(cw, b, f, axis, (wide[f-1]-need[f-1])/len(bones))
            cw._exact_bones.add(b)
    print('DBG 抬尾巴', cw.name, need.max())
    return float(need.max())


def damp(cw, table):
    """table = {骨头: 留几成}：这几根骨头的转动压小，脖子不会被拉成长颈鹿"""
    from mathutils import Quaternion
    for b, keep in table.items():
        for rec in cw._data.get(b, {}).values():
            rec['q'] = tuple(Quaternion((1, 0, 0, 0)).slerp(Quaternion(rec['q']), keep))


def beat(cw, steps=None):
    """一个动作里所有骨头用同一组时间点（每 step 帧一个），中间的按原来的帧插出来。时间点不各算各的，文件小好几 KB。
    眼皮、表情片照旧一帧切换。放在别的改动最后面"""
    from mathutils import Quaternion
    step = (steps or {}).get(cw.name, 2)
    last = cw.span+1
    want = sorted(set(range(1, last+1, step)) | {last})
    for b, tr in cw._data.items():
        if b.startswith(('prop.', 'lid.')) or not tr:
            continue
        have = sorted(tr)
        new = {}
        for f in want:
            if f in tr:
                new[f] = tr[f]
                continue
            i = int(np.searchsorted(have, f))
            a, c = tr[have[max(i-1, 0)]], tr[have[min(i, len(have)-1)]]
            u = (f-have[max(i-1, 0)])/max(have[min(i, len(have)-1)]-have[max(i-1, 0)], 1)
            mix = lambda k: tuple(np.asarray(a[k])*(1-u)+np.asarray(c[k])*u)
            new[f] = {'q': tuple(Quaternion(a['q']).slerp(Quaternion(c['q']), u)), 'l': mix('l'), 's': mix('s')}
        cw._data[b] = new
        cw._exact_bones.add(b)


def ground(cw, floor=.003, stick=False):
    """逐帧量最低点：低于 floor 就整只抬上来；stick=True 时悬着也放下去（站着、坐着不动的动作用）"""
    cw._exact_bones.add('root')
    for f in range(1, cw.span+2):
        dz = floor-low_z(cw, f)
        if dz > 0 or stick:
            r = cw._slot('root', f)
            r['l'] = tuple(np.asarray(r['l'])+cw.info.local_vec('root', (0, 0, dz)))


__all__ = ['wrap', 'thin', 'zigzag', 'around', 'spikes', 'calm', 'touch_line', 'tuck', 'bean', 'beat', 'shards', 'whisker', 'claws', 'lids', 'bib', 'ovals', 'low_z', 'keep_up', 'damp', 'ground', 'F32', 'np', 'aa_mask', 'smoothstep']
