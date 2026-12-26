# 灰烬蟾 / 火山蟾王 / 余烬雏 / 朝阳鸡 / 烈阳骑士 共用的几样东西
#   rim_normals    尖羽、火舌的窄边法线朝外
#   ground         先放平趾骨再提脚，最后逐帧量整张网格的最低点
#   wrap_patch     绕着头一圈的色块：横坐标是绕竖轴的角度，正面和侧面是同一条边，不会到侧面突然断掉
#   toad_eye       照原画画的眼睛：上沿一道粗墨线，眼珠几乎占满，白的只在外侧露一弯
#   lift           贴片整片往外抬一点，不让减过面的脸从里面戳出来
#   cone / horn    圆锥（真的有尖），立在曲面上
#   flame          一团圆滚滚的火：主舌 S 形、旁边两个矮舌，黄芯绕一圈，哪边看都是火
from kit import *
from kit.face import VectorCanvas
from kit.paint import _sd_poly2d, aa_mask
from mons.cloudchick import Blade, loft, two_flat, FlatPart, tube_mesh, smooth_normals
from mons.songlet import moves, Wings, lean, X


def rim_normals(m):
    # 尖羽和火舌的窄边两侧共用圆滑法线。过陡处向外调整，羽尖转角过大时分开处理内外两侧。
    for part in m.parts:
        if part.n is None or part.img is not None:
            continue
        f = np.asarray(part.f, int)
        if f.shape[1] != 3:
            continue
        a, b, c = part.v[f].transpose(1, 0, 2)
        face_n = unit(np.cross(b - a, c - a))
        for step in range(12):
            d = np.sum(part.n[f].mean(1) * face_n, axis=1)
            steep = np.flatnonzero(d < .012)
            if not len(steep):
                break
            for j in steep:
                idx = f[j]
                if step < 2:
                    idx = np.flatnonzero(np.min(np.linalg.norm(part.v[:, None] - part.v[idx], axis=2), axis=1) < 1e-7)
                part.n[idx] = unit(part.n[idx] + (.045 - d[j]) * face_n[j])
    return count(m)


def ground(cw):
    # 先放平趾骨再提脚，最后逐帧复测包括蛋壳在内的整张网格。
    if cw.name in ('fly', 'glide', 'faint'):
        return
    import bpy
    from kit.anim import _apply_frame_pose_live, _eval_mesh_min_z
    from kit.motion import _level_feet, _plant
    info = cw.info
    if info.gait == 'bird' and cw.name in ('walk', 'run'):
        _level_feet(cw)
    if info.legs:
        _plant(cw)
    dg = bpy.context.evaluated_depsgraph_get()
    for f in range(1, cw.span + 2):
        _apply_frame_pose_live(info, cw, f)
        bottom = _eval_mesh_min_z(info, dg)
        pad = .0015 if cw.name == 'idle' else (.0052 if info.gait == 'quad' else .0042)
        dz = pad - bottom
        if info.gait == 'hop' or (cw.name != 'walk' and not (info.gait == 'bird' and cw.name == 'run')):
            dz = max(0, dz)
        rec = cw._slot('root', f)
        rec['l'] = tuple(np.array(rec['l']) + np.array(info.local_vec('root', (0, 0, dz))))
    cw._exact_bones.add('root')


def wrap_patch(col, prim, y0, pts, k=.27, edge=None, edge_w=.005, soft=.003, under=None):
    """pts = [(离正前方多少度, 高), …]：只写一边（从正中下沿走到正中上沿），另一边自动翻。k 是每弧度折合多长"""
    Q = np.array([(np.radians(a) * k, z) for a, z in pts], float)
    Q = np.vstack([Q, Q[::-1] * (-1, 1)])

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        t = np.arctan2(P[:, 0], -(P[:, 1] - y0)) * k
        sd = _sd_poly2d(t.astype(F32), P[:, 2], Q)
        ok = np.isin(ctx.prim, np.atleast_1d(prim)).astype(F32)
        if edge is not None:
            cur = mix(cur, edge, (aa_mask(sd - edge_w, soft) * ok)[:, None])
        c = np.broadcast_to(rgb(col), cur.shape)
        if under is not None:          # 朝下的那面会被冷光照得发灰，先垫一层暖色
            c = mix(c, under, np.clip(-ctx.nrm[:, 2] * 1.5 + .12, 0, 1)[:, None] * .85)
        return mix(cur, c, (aa_mask(sd, soft) * ok)[:, None])
    return layer


def toad_eye(side, size, iris='#a5653f', dark='#431c15', ink='#4d211b', cut=None, slope=.5, look=(-.16, -.05), rad=(.52, .68), lash=.24,
             white='#ffffff', shade='#cbbfc4'):
    """look 往鼻子那边是负的；cut 压低的眼皮（中线处的高度），slope 内低外高"""
    cv = VectorCanvas(size, size, aa=4)
    s = 1. if side >= 0 else -1.
    rx, ry = .80, .86
    eye = cv.sd_ellipse(0, 0, rx, ry)
    if cut is not None:
        eye = cv.sub(eye, -cv.sd_halfplane(0., cut, -s * slope, 1.), k=.03)
    cv.fill(eye, white)
    cv.push_clip(eye)
    cv.fill(cv.sd_ellipse(s * .30, 1.02, .95, .62), shade, soft=.05)
    ix, iy = s * look[0], look[1]
    a, b = rad
    cv.fill(cv.sd_ellipse(ix, iy, a, b), dark)
    cv.push_clip(cv.sd_ellipse(ix, iy, a * .90, b * .92))
    cv.fill(cv.sd_ellipse(ix, iy - b * .70, a * .86, b * .52), iris, soft=.03)
    cv.fill(cv.sd_ellipse(ix, iy - b * .30, a * .46, b * .40), dark, soft=.03)
    cv.fill(cv.sd_ellipse(ix + .10, iy - b * .80, a * .40, b * .16), '#d39a70', alpha=.9, soft=.04)
    cv.pop_clip()
    cv.fill(cv.sd_ellipse(ix - a * .30, iy + b * .40, a * .37, b * .28), '#ffffff')
    cv.fill(cv.sd_ellipse(ix + a * .46, iy - b * .40, a * .15, b * .12), '#ffffff', alpha=.95)
    cv.pop_clip()
    cv.stroke(eye, ink, width=.12)
    if cut is None:
        t = np.radians(np.linspace(168, 12, 9))
        cv.stroke_curve([(rx * np.cos(q), ry * np.sin(q)) for q in t], ink, w0=lash, w1=lash, taper=.55, samples=40)
    else:
        y = lambda x: cut + s * slope * x
        cv.stroke_curve([(-.88, y(-.88)), (0., y(0.) + .015), (.88, y(.88))], ink, w0=lash, w1=lash, taper=.35, samples=20)
    return cv.render()


def lift(m, names, d):
    for p in m.parts:
        if p.name in names:
            p.v = np.asarray(p.v, float) + unit(np.asarray(p.n, float)) * d
        elif p.name.startswith(('face_hit', 'face_faint', 'faint')):      # 挨打、晕倒的眼睛藏着时只有一半大，弹出来要盖得住抬高的眼睛
            p.v = np.asarray(p.v, float) + unit(np.asarray(p.n, float)) * d * .5
    return m


def horn(name, at, n, r, h, skin, bone='body', seg=10, sink=.03, lean=(0, 0, 0), dense=.6):
    """圆锥：at 表面上一点，n 朝外；底埋进去 sink"""
    d = unit(np.asarray(n, float) + np.asarray(lean, float)); at = np.asarray(at, float)
    x = unit(np.cross((0, 1, 0) if abs(d[1]) < .8 else (1, 0, 0), d)); y = np.cross(d, x)
    a = np.arange(seg) * 2 * np.pi / seg
    rows = [at + d * z + u * r * (np.cos(a)[:, None] * x + np.sin(a)[:, None] * y)
            for z, u in [(-sink, 1.05), (h * .40, .68), (h * .82, .26), (h, .03)]]
    p = loft(name, rows, skin, bone=bone, dense=dense)
    return p


def flame(m, name, at, w, h, bone='body', turn=0., lean=(0, 0), tris=170, glow=.72, col=('#f4561d', '#ffb02c', '#cf3417')):
    """一团圆滚滚的火：主舌先往外鼓、尖往回勾（S 形），旁边贴一个矮舌；黄芯在肚子上，哪边看都有。w、h 是外形宽高，turn 主舌往哪边甩（度）"""
    at = np.asarray(at, float); t = np.radians(turn); X = np.array((np.cos(t), np.sin(t), 0.)); L = np.array((*lean, 0.))
    P = lambda x, z: tuple(at + X * x * w + L * z * h + np.array((0, 0, z * h)))
    c = Clay(k=.10 * w)
    c.tube([P(-.02, .10), P(.13, .34), (P(.08, .58)), P(-.10, .78), P(.06, 1.)], r=[.33 * w, .36 * w, .22 * w, .12 * w, .003], bone=bone)
    c.tube([P(-.10, .08), P(-.32, .28), P(-.42, .50), P(-.30, .72)], r=[.28 * w, .20 * w, .12 * w, .003], bone=bone)
    c.tube([P(.16, .12), P(.38, .30), P(.48, .46), P(.45, .64)], r=[.24 * w, .16 * w, .09 * w, .003], bone=bone)

    def core(ctx, cur):
        q = ctx.pos - at; u = q[:, 2] / h; x = (q - L * q[:, 2:]) @ X / w - .06
        cur = mix(cur, col[2], (smoothstep(.80, 1.0, u) * .5)[:, None])
        for tint, lo, up, r in [(col[1], .02, .72, .40), ('#ffd457', .05, .46, .25)]:      # 黄芯是一滴水的形状，四周留一圈橙
            t = np.clip((u - lo) / (up - lo), 0, 1); half = r * 2 * np.sqrt(t) * (1 - t) / .77
            cur = mix(cur, tint, (smoothstep(.02, -.02, np.abs(x - .06 * t) - half) * (t > 0) * (t < 1))[:, None])
        return cur
    p = c.build(name, Skin(col[0], core), tris=tris, face=False, sym=False, voxel=.0065, glow=glow)
    p = two_flat(p, axis=(np.sin(t), -np.cos(t), .15))
    m.add(p)
    return p


def count(m):
    import os
    if os.environ.get('MON57_DBG'):
        print('PARTS', sum(sum(len(q) - 2 for q in p.f) for p in m.parts), ' '.join(f'{p.name}:{sum(len(q) - 2 for q in p.f)}' for p in m.parts))
    return m


def tuck(m, names, d=.012):
    """贴在脸上的薄片（眼睛、嘴线）边沿往皮里压一点，从背后侧着看就不会露出反面"""
    for p in m.parts:
        if p.name in names:
            V = np.asarray(p.v, float); key = [tuple(q) for q in np.round(V, 5)]; edges = {}
            for q in p.f:
                for a, b in zip(q, [*q[1:], q[0]]):
                    e = frozenset((key[a], key[b])); edges[e] = edges.get(e, 0) + 1
            rim = set().union(*[e for e, k in edges.items() if k == 1])
            p.v = V - unit(np.asarray(p.n, float)) * d * np.array([k in rim for k in key])[:, None]
    return m


def ridge(m, c, path, name='ridge.L', w=.030, h=.017, skin=None, bone='head', both=True):
    """压在眼睛上沿的一道真眉棱：path = [(x, z), …] 沿下沿从内到外，贴着黏土走；w 往上铺多宽，h 下沿探出去多高"""
    P = catmull(np.asarray(path, float), 8)
    rings = []
    for i, (x, z) in enumerate(P):
        u = i / (len(P) - 1); k = max(np.sin(np.pi * np.clip(u * .90 + .05, 0, 1)) ** .6, .12)
        a, na = c.surface((x, 0, z), (0, -1, 0))
        b, nb = c.surface((x, a[1] + .06, z + w * (.35 + .65 * k) - .03), (0, -.86, .5))
        mid, nm = c.surface((x, a[1] + .06, z + w * .45 * k - .02), (0, -.94, .34))
        rings.append(np.stack([a - na * .012, a + na * h * k, mid + nm * h * 1.05 * k, b + nb * .001, b - nb * .014]))
    p = loft(name, rings, skin, bone=bone, line=.2, dense=1.0)
    m.add(p, both=both)
    return p


def bill2(at, dir=(0, -1, -.1), length=.085, w=.050, h=.048, low_h=.032, low=.86, gape=.02, hook=.0, col='#ffbc39', low_col='#ea8a2e',
          ink='#542015', seam=.0065, name='beak'):
    """圆润的鸟喙：上喙从正面看是一颗圆菱形、侧面收成尖；下喙约半高；中间一条细墨线。hook 尖往下勾多少"""
    at = np.asarray(at, float); d = unit(dir); X = unit(np.cross((0, 0, 1), d)); U = np.cross(d, X)
    u = np.array([0, .16, .36, .58, .78, .92, 1.])
    wid = w * np.maximum(1 - u ** 1.7, 0) ** .80 + .0022
    top = h * np.maximum(1 - u ** 1.9, 0) ** .74 + .0022
    A = np.radians([-90, -20, 10, 38, 64, 90, 116, 142, 170, 200])
    rows = []
    for k, t in enumerate(u):
        s = np.sin(A); co = np.cos(A)
        z = np.where(s > 0, top[k] * np.abs(s) ** 1.18, -.05 * h * (1 - t))
        x = wid[k] * np.sign(co) * np.abs(co) ** 1.22
        rows.append(at + d * length * t + X * x[:, None] + U * (z - h * hook * t ** 2.2)[:, None])

    def slot(ctx, cur):
        q = np.asarray(ctx.pos, float) - at; t = np.clip(q @ d / length, 0, 1)
        z = q @ U + h * hook * t ** 2.2
        cur = mix(cur, '#ffe08a', (smoothstep(.10, 0, np.hypot((t - .30) / 1.6, (q @ X) / w * .55 - .06)) * .8)[:, None])
        return mix(cur, ink, (smoothstep(seam * .62, seam * .42, z) * smoothstep(1., .93, t))[:, None])
    up = loft(name, rows, Skin(col, slot), bone='head', line=[0, 0, .6, .9, 1, 1, 1], dense=1.5)
    dl = unit(d * np.cos(gape) - U * np.sin(gape)); Ul = np.cross(dl, X); at2 = at - U * h * .02
    B = np.radians([90, 180, 205, 235, 270, 305, 335, 360])
    v = np.array([0, .30, .62, .86, 1.]); rows = []
    for t in v:
        ww = (w * .88) * np.maximum(1 - t ** 2., 0) ** .75 + .002; hh = low_h * np.maximum(1 - t ** 2.2, 0) ** .75 + .002
        rows.append(at2 + dl * length * low * t + X * (ww * np.cos(B))[:, None] + Ul * np.where(np.sin(B) > .5, .004, hh * np.minimum(np.sin(B), 0))[:, None])

    def lip(ctx, cur):
        return mix(cur, ink, smoothstep(-seam * .7, -seam * .35, (np.asarray(ctx.pos, float) - at2) @ Ul)[:, None])
    return [up, loft(name + '.low', rows, Skin(low_col, lip), bone='head', line=[0, .5, .8, .8, .8], dense=1.2)]


def plumage(m, w, skin, pitch, span, scale, sweep=.17, guard=None):
    # 沿歌歌鸟的肩腕两段摆翼，飞起来时翼尖滞后，滑翔时只轻轻起伏；张开的翅膀略往后掠，侧面看不挡眼睛。
    # guard = 挂在左翅膀外面的盾的骨头名：出招时左翅膀带着盾一起往前顶，不张开；飞的时候盾不跟着翅膀放大。
    bird_wing(m, w, skin, wrist=.49, soft=.22)
    wing = Wings(w.M[:, 1], w.M[:, 2])

    def air(turn, u, glide):
        t = np.pi * 2 * u
        p = pitch + .024 * np.sin(t)
        lean(turn, p, .195 + .024 * np.cos(t))
        turn('head', (X, -p * .77))
        wing.pose(turn, (1, sweep, .08), (0, -.22, 1), pitch=p, scale=scale,
                  flap=.14 + (.047 if glide else .66) * np.sin(t), tip=(.06 if glide else .36) * np.sin(t - 1.08))
        if guard:
            turn(guard, scale=(1 / scale,) * 3)
        if pitch > .3:
            turn('tail1', (X, -p * .8 + .064 * np.sin(t - 1.2)))
            for s in 'LR':
                turn('leg.' + s, (X, .39 + .065 * np.sin(t)))

    def gesture(cw):
        if cw.name in ('fly', 'glide', 'faint'):
            return
        for f in range(1, cw.span + 2):
            u = (f - 1) / cw.span
            wave = np.sin(np.pi * u) ** 2
            opening = {'attack': .75, 'cast': .64, 'happy': .72, 'hit': .11}.get(cw.name, 0) * wave
            beat = wave * .33 * np.sin(6 * np.pi * u) if cw.name == 'happy' else 0.

            def turn(b, *rot, **kw):
                cw.set(f, b, rot=rot, **kw)
            if not guard:
                wing.pose(turn, (1, sweep, .1), (0, -.25, 1), flap=beat, tip=.16 * opening, open_=opening)
                continue
            still = cw.name in ('idle', 'walk', 'run', 'hit')      # 右翅膀只是撑着不动的动作，不另开位移轨道；左手腕顶着盾，一直不动
            right = lambda b, *r, loc=None: turn(b, *r, loc=None if still else loc) if b[-1] == 'R' else None
            turn('wing.tipL', (X, 0.))
            turn(guard, (X, 0.))
            ready = max(opening, {'idle': .24, 'cast': .24, 'hit': .24}.get(cw.name, .16))     # 右翅膀平时也微微撑开
            wing.pose(lambda b, *r, loc=None, scale=None: right(b, *r, loc=loc), (1, sweep, .1), (0, -.25, 1), flap=beat, tip=None if still else .16 * opening, open_=ready)
            push = {'attack': 1., 'cast': .8, 'happy': .35, 'hit': .3}.get(cw.name, 0) * np.sin(np.pi * u) ** 3
            turn('wing.L', ((0, 0, 1), -.55 * push), (X, .16 * push), loc=(.010 * push, -.075 * push, .030 * push))
    clip_tweak(m, gesture)
    return moves(m, {'fly': (span, True, lambda t, u: air(t, u, False)),
                     'glide': (36, True, lambda t, u: air(t, u, True))}, step={'fly': 2, 'glide': 6})


def around(c, spec, y0=0.):
    """斑点按「绕竖轴多少度、多高、半径」落到曲面上，0 度是正前，正数往它自己的左边"""
    out = []
    for deg, z, r in spec:
        a = np.radians(deg)
        p, _ = c.surface((0, y0, z), (np.sin(a), -np.cos(a), 0))
        out.append((*p, r))
    return out


def crown(m, lobes, side, tip, col, dark, hi, bone='head', tris=360, k=.010):
    """前后走的鸡冠（黏土）：lobes = 一串 (前后, 高, 半径前后, 半径高, 半厚)，side = 两边小瓣，tip = 正面往下滴的那一条"""
    c = Clay(k=k)
    for i, (y, z, ry, rz, t, *x) in enumerate(lobes):
        c.ell((x[0] if x else 0, y, z), (t, ry, rz), bone=bone, crease=.55, name=f'lobe{i}')
    for x, y, z, rx, ry, rz in side:
        c.ell((x, y, z), (rx, ry, rz), bone=bone, crease=.6)
    c.tube([t[:3] for t in tip], r=[t[3] for t in tip], bone=bone, k=k * 1.6)

    def paint(ctx, cur):
        cur = mix(cur, dark, (smoothstep(.1, -.75, ctx.nrm[:, 2]) * .85)[:, None])
        q = np.hypot((ctx.pos[:, 1] - hi[0]) / hi[2], (ctx.pos[:, 2] - hi[1]) / hi[3])
        return mix(cur, hi[4], (smoothstep(1.05, .85, q) * (np.abs(ctx.pos[:, 0]) > .010))[:, None])
    p = c.build('comb', Skin(col, paint), tris=tris, face=False, sym=False, voxel=.006)
    p.bone, p.w = bone, None
    m.add(two_flat(p, axis=(1, 0, 0)))
    return p


def oval2(x, y, rx, ry, n=14):
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    return np.stack([x + rx * np.cos(a), y + ry * np.sin(a)], 1).tolist()


def wing_layer(m, w, w2, skin, wrist=.49, soft=.22, tris=None, name='quill'):
    """翅膀上再叠一层羽毛：骨头权重照 bird_wing 那块（w）的长度算，左右都加"""
    from kit.bird import add_lr
    p = w2.part(f'{name}.L', skin, bone='wing.L')
    _, y, _ = w.local(p.v)
    f = smoothstep(wrist - soft, wrist + soft, np.asarray(y) / max(w.len, 1e-6))
    p.w = {'wing.L': (1 - f).astype(F32), 'wing.tipL': f.astype(F32)}
    add_lr(m, p)
    return p


def follow(p, body, k=4):
    """零件的骨头权重照身上最近的皮肤算：脖子一动，领巾、羽领和它一起动，不会错开一道缝"""
    from mathutils import Vector, kdtree
    tree = kdtree.KDTree(len(body.v))
    for i, q in enumerate(body.v):
        tree.insert(Vector(q), i)
    tree.balance()
    out = {b: np.zeros(len(p.v), F32) for b in body.w}
    for i, q in enumerate(p.v):
        near = tree.find_n(Vector(q), k)
        g = np.array([1 / (d + 1e-3) for _, _, d in near]); g /= g.sum()
        for (_, j, _), gg in zip(near, g):
            for b in out:
                out[b][i] += gg * body.w[b][j]
    p.w = {b: a for b, a in out.items() if a.max() > 1e-3}; p.bone = None
    return p


def collar(m, c, body, name, a, rows, y0, skin, line=1., sink=True, dense=1.):
    """绕身子一圈的羽领 / 领巾：a 一圈角度（0 = 正前），rows = [(每个角度的高, 离皮肤多远), …] 从上往下；不封口，权重跟着皮肤"""
    R = []
    for z, off in rows:
        z = np.broadcast_to(z, a.shape); off = np.broadcast_to(off, a.shape); ring = []
        for t, zz, o in zip(a, z, off):
            p, n = c.surface((0, y0, zz), (np.sin(t), -np.cos(t), 0))
            nh = unit(np.array((n[0], n[1], n[2] * .35)))
            ring.append(p + nh * o)
        R.append(ring)
    V, F, fl, key, row = tube_mesh(R)
    F = F[(F < len(V) - 2).all(1)]
    # 两头的盖子去掉以后，盖子中心那两个点不在最后，按有没有用到重新排
    used = np.unique(F); at = -np.ones(len(V), int); at[used] = np.arange(len(used))
    V, F, fl, key, row = V[used], at[F], fl[used], key[used], row[used]
    lw = np.asarray(line, float)[row] if np.ndim(line) else line
    p = FlatPart(name, V, F, skin=skin, bone='body', n=smooth_normals(V, F, key), line=lw, dense=dense)
    p._flat = fl
    skin.ao = 0.                                                         # 贴着皮肤走，夹缝影子会把整圈烤成脏斑
    m.add(p)
    return follow(p, body)


def sheet(name, G, skin, bone='body', out=None, line=1., dense=1., thick=None):
    """一张网格面 G[行][列]：out 是朝外的方向（判断正反）；thick 给了就做成有厚度的布，四边封口"""
    G = np.asarray(G, float); r, k = G.shape[:2]
    ix = np.arange(r * k).reshape(r, k)
    q = np.stack([ix[:-1, :-1], ix[:-1, 1:], ix[1:, 1:], ix[1:, :-1]], -1).reshape(-1, 4)
    F = np.vstack([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); V = G.reshape(-1, 3)
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    if (fn @ np.asarray(out, float)).sum() < 0:
        F = F[:, ::-1]
    lu = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2).mean(1))]
    lv = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G, axis=1), axis=2).mean(0))]
    fl = np.stack(np.meshgrid(lv, lu), -1).reshape(-1, 2)
    N = smooth_normals(V, F, np.arange(len(V)))
    if thick:
        n = len(V); E = np.vstack([V, V - N * thick]); F2 = np.vstack([F, F[:, ::-1] + n])
        rim = np.r_[ix[0], ix[1:, -1], ix[-1, -2::-1], ix[-2:0:-1, 0]]
        fw = {(a, b) for t in F for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0]))}
        # 封边另起一条贴图，不然展开时一条细边会把两大片拉成一长条
        loop = np.r_[rim, rim[0]]; k0 = len(E); w = len(loop); flip = (loop[0], loop[1]) not in fw; side = []
        for i in range(w - 1):
            a, b = (i + 1, i) if flip else (i, i + 1)
            side += [(k0 + b, k0 + a, k0 + a + w), (k0 + b, k0 + a + w, k0 + b + w)]
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(V[loop], axis=0), axis=1))]
        fl = np.vstack([fl, fl * (-1, 1) + (10, 0), np.stack([s, 0 * s - 5], 1), np.stack([s, 0 * s - 5 + thick], 1)])
        V = np.vstack([E, E[loop], E[loop + n]]); F = np.vstack([F2, side]); N = np.vstack([N, -N, N[loop], -N[loop]])
    p = FlatPart(name, V, F, skin=skin, bone=bone, n=N, line=line, dense=dense)
    p._flat = fl
    return p


def plume(path, wid):
    """弯羽毛的剪影：沿中线 path 两边各放 wid，尖收成一个尖角。给 Blade 用"""
    P = catmull(np.asarray(path, float), 11); u = np.linspace(0, 1, len(P))
    W = np.interp(u, np.linspace(0, 1, len(wid)), wid)
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; Nn = np.stack([-T[:, 1], T[:, 0]], 1)
    a, b = P + Nn * W[:, None], P - Nn * W[:, None]
    return [(*q,) for q in a[:-1]] + [(*P[-1], 1)] + [(*q,) for q in b[-2::-1]], P


def disc(name, at, r, col, bone='body', axis=(0, -1, 0), n=14, h=.5, edge=None):
    """圆钉：鼓起来的一颗小圆盖"""
    a = np.arange(n) * 2 * np.pi / n; d = unit(axis); x = unit(np.cross((0, 0, 1), d)); y = np.cross(d, x)
    rows = [np.asarray(at) + r * (d * z * h + u * (np.cos(a)[:, None] * x + np.sin(a)[:, None] * y)) for z, u in [(-.5, .96), (.45, 1.), (1.0, .66)]]
    ring = lambda ctx, cur: mix(cur, edge or col, smoothstep(.72 * r, .80 * r, np.linalg.norm((ctx.pos - at) - ((ctx.pos - at) @ d)[:, None] * d, axis=1))[:, None])
    return loft(name, rows, Skin(col, ring), bone=bone)


def two_legs(m, x, y, z, size, r, leg_r, skin, tris, spread=36, yaw=13, claw=None, more=None):
    """一对鸟脚：膝骨 leg.L、脚趾骨 toe.L"""
    m.bone('leg.L', None, (x, y + .014, z), (x, y, .012), both=True)
    m.bone('toe.L', 'leg.L', (x, y, .012), (x, y - .118, .012), both=True)
    foot = bird_foot((x, y, 0), size=size, r=r, leg_r=leg_r, knee=(x, y + .014, z - .016), toes=3, spread=spread, yaw=yaw, back=True,
                     claw=claw, claw_len=.29, skin=skin, bone='leg.L', toe_bone='toe.L', tris=tris, name='foot.L', more=more)
    m.add(two_flat(foot, axis=(0, -.24, 1)), both=True)


def drops(m, x, y, z, r, top, col, dark, bone='head', tris=170):
    """喙下面两颗圆水滴（肉垂）：(x, y, z) 是 +X 那颗的中心，r 三个半径，top 是挂的地方"""
    c = Clay(k=.012)
    c.ell((x, y, z), r, bone=bone, both=True, crease=.8)
    c.tube([(x * .95, y + .006, z + r[2] * .4), top], r=[r[0] * .72, r[0] * .42], bone=bone, both=True, crease=.8)
    p = c.build('wattle', Skin(col, lambda ctx, cur: mix(cur, dark, (smoothstep(.2, -.8, ctx.nrm[:, 2]) * .8)[:, None]),
                               strokes(dark, [[(0, y - .05, z - r[2]), (0, y - .05, z + r[2])]], w=.004, dir=(0, -1, 0), both=False, depth=.12)),
                tris=tris, face=False, sym=False, voxel=.006)
    p.bone, p.w = bone, None
    m.add(two_flat(p, axis=(0, -1, 0)))
