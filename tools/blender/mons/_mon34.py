# 第 mon-34 批自用的小工具（下划线开头，all.js 不会把它当怪兽）：
# 四脚坐骑的蹲下 / 游泳动作，锚链犬和海狼船长一家共用的锚纹领巾
import math
import numpy as np
from kit import *
from mons._fly43 import R, X, Y, Z, Pose, ss
from kit.base import Part
from mons._ride43 import ride_clips, ride_skin, steps

ANCHOR_Y = '#ffc93c'


def _anchor(q, mid, s, ink, sides='both'):
    """一只锚：深色粗线打底、黄色细线压在上面，画在 Puff 的平面坐标里"""
    lines = ([(0, .033), (0, -.044)], [(-.028, .016), (.028, .016)],
             [(-.046, -.008), (-.033, -.035), (0, -.047), (.033, -.035), (.046, -.008)],
             [(0, .056), (.013, .045), (0, .034), (-.013, .045), (0, .056)])
    return [q.line(col, [(x * s, mid - y * s) for x, y in pts], width * s, taper=False, sides=sides)
            for width, col in ((.0145, ink), (.0085, ANCHOR_Y)) for pts in lines]


def bandana(m, body, near, *, zt, tip, wrap, rise, axis, col, shade, ink, ring=None, bone='neck', knot=None, anchor=.055,
            anchor_at=.42, lift=.012, rows=6, cols=9, drop=(), sag=.0):
    """领巾：一块贴着胸口包过去的布，上边沿着脖子转、从领圈上长出来，往下收成一个尖。
    near 是只有脖子和胸的黏土（贴着它的表面走，不会贴到下巴上）；zt 上边正中的高度，tip 尖的高度，
    wrap 上边往两边各绕多少度，rise 绕到两头抬高多少，axis=((z, y), …) 脖子中轴在哪；
    ring=(中心 y, 中心 z, x 半径, y 半径, 粗, 前低后高多少) 领圈；knot=(y, z) 脖子后面的结和两条小尾巴"""
    az, ay = np.array(sorted(axis)).T
    if ring:
        # 领圈直接扫一圈干净的管子（黏土融出来的边是毛的）
        from kit.parts import _sweep_rings
        cy, cz, rx, ry, rr, tilt = ring
        A = np.linspace(0, 2 * math.pi, 18, endpoint=False); B = np.linspace(0, 2 * math.pi, 5, endpoint=False) + .5
        rings = [[(math.sin(a) * (rx + rr * math.cos(b)), cy - math.cos(a) * (ry + rr * math.cos(b)),
                   cz - tilt * math.cos(a) + rr * 1.05 * math.sin(b)) for b in B] for a in A]
        V, F, UV = _sweep_rings(rings, closed_u=True)
        m.add(Part('scarf', V, F, Skin(col, gradient(shade, axis=(0, 0, -1), lo=-cz + .01, hi=-cz + .05)), bone=bone, uv=UV))
    if knot:
        kc = Clay(k=0)
        kc.ell((0, knot[0], knot[1]), (.036, .030, .034), bone=bone, name='knot')
        m.add(kc.build('knotball', Skin(col), tris=56, voxel=.008, face=False))
        for i, (dx, ln) in enumerate(((1, .125), (-1, .11))):
            t = Puff([(-.012, 0), (.012, 0), (.034, ln * .6), (.004, ln, 1), (-.028, ln * .62)],
                     at=(dx * .018, knot[0] + .008, knot[1]), dir=(dx * .95, .30, .10 - .22 * (dx < 0)), face=(-dx * .3, 1, .1),
                     thick=.026, rim=.008)
            m.add(t.part(f'knot{i}', Skin(col, t.line(shade, [(0, .012), (.003, ln * .7)], .005)), bone=bone, tris=36))
    us, vs = np.linspace(-1, 1, cols), np.linspace(0, .965, rows)
    G = np.zeros((rows, cols, 3)); N = np.zeros_like(G)
    for i, v in enumerate(vs):
        for j, u in enumerate(us):
            a = math.radians(wrap) * u * (1 - v)
            z = (zt + rise * u * u) * (1 - v) + tip * v
            o = np.array([0, np.interp(z, az, ay), z])
            d = np.array([math.sin(a), -math.cos(a), 0.])
            p, n = near.surface(o, d)
            n = unit(np.asarray(n, float))
            # 布不会陷进沟里：中间一段往外撑一点
            G[i, j] = np.asarray(p, float) + n * lift + d * sag * math.sin(math.pi * v) * (1 - u * u)
            N[i, j] = n
    # 一圈边往肉里收：布看着有厚度，背面藏在身子里
    loop = [(0, j) for j in range(cols)] + [(i, cols - 1) for i in range(1, rows)] + \
           [(rows - 1, j) for j in range(cols - 2, -1, -1)] + [(i, 0) for i in range(rows - 2, 0, -1)]
    V = [G.reshape(-1, 3)]; NN = [N.reshape(-1, 3)]; F = []
    k = lambda i, j: i * cols + j
    for i in range(rows - 1):
        for j in range(cols - 1):
            F.append([k(i, j), k(i + 1, j), k(i + 1, j + 1), k(i, j + 1)])
    n0 = rows * cols; L = len(loop)
    rim = np.array([G[i, j] for i, j in loop]); rn = np.array([N[i, j] for i, j in loop])
    c0 = G.mean((0, 1)); side = unit(rim - c0)
    V += [rim, rim - rn * (lift + .016)]; NN += [unit(rn + side), unit(side + rn * .2)]
    for q in range(L):
        r = (q + 1) % L
        F.append([n0 + q, n0 + r, n0 + L + r, n0 + L + q])
    V, NN = np.concatenate(V), np.concatenate(NN)
    f0 = F[0]; g = np.cross(V[f0[1]] - V[f0[0]], V[f0[2]] - V[f0[0]])
    if g @ NN[f0[0]] < 0:
        F[:(rows - 1) * (cols - 1)] = [q[::-1] for q in F[:(rows - 1) * (cols - 1)]]
    q = F[-L]; g = np.cross(V[q[1]] - V[q[0]], V[q[2]] - V[q[0]])
    if g @ side[0] < 0:
        F[-L:] = [q[::-1] for q in F[-L:]]
    # 花样按正面投影画：底下一道深边、两道软褶、一只锚
    y0 = float(G[0, cols // 2, 1])
    h = zt - tip
    pl = Puff([(-.3, -.1), (.3, -.1), (.3, h + .1), (-.3, h + .1)], at=(0, y0, zt), dir=(0, 0, -1), face=(0, -1, 0))
    wx = float(abs(G[0, 0, 0]))
    hem = [pl.line(shade, [(s * wx * 1.02, -rise), (s * wx * .55, h * .45), (0, h * .985)], .016, taper=False, alpha=.75) for s in (1, -1)]
    folds = [pl.line(shade, [(s * wx * .98, .012), (s * wx * .62, h * .13 + .012), (s * wx * .22, h * .16)], .0065) for s in (1, -1)] + \
            [pl.line(shade, [(s * wx * .93, .052), (s * wx * .66, h * .28)], .0055) for s in (1, -1)]
    uv = np.stack([V[:, 0] * 2 + .5, (zt + rise - V[:, 2]) * 2], 1)
    part = Part('bib', V, F, Skin(col, *hem, *folds, *_anchor(pl, h * anchor_at, anchor / .055, ink)), bone=bone, n=NN, uv=uv)
    ride_skin(part, body)
    for b in drop:                                   # 不跟腿走（蹲下时前腿往前伸，领巾别被扯过去）
        part.w.pop(b, None)
    m.add(part)
    return part


def limit(cw, bone, pitch=None, yaw=None, roll=None, total=None):
    """把一根骨头在这条动作里的转动夹住：pitch=(最小, 最大) 绕横轴（正数 = 往前倒），yaw、roll 是 ± 多少度，
    total 是不分方向最多转多少度。尾巴、耳朵甩得太开会打到骑手，用它收一收"""
    if bone not in cw._data:
        return
    from mathutils import Matrix, Quaternion, Vector
    inv = cw.info._inv3[bone]
    out = inv.inverted()
    for rec in cw._data[bone].values():
        ax, an = Quaternion(rec['q']).to_axis_angle()
        if an > math.pi:
            an -= 2 * math.pi
        w = out @ Vector(ax) * math.degrees(an)
        w = [w.x, w.y, w.z]
        if pitch is not None:
            w[0] = min(max(w[0], pitch[0]), pitch[1])
        if roll is not None:
            w[1] = min(max(w[1], -roll), roll)
        if yaw is not None:
            w[2] = min(max(w[2], -yaw), yaw)
        n = math.sqrt(sum(v * v for v in w))
        if total is not None and n > total:
            w = [v * total / n for v in w]
            n = total
        q = Quaternion((inv @ Vector(w)).normalized(), math.radians(n)) if n > 1e-6 else Quaternion((1., 0., 0., 0.))
        rec['q'] = tuple(q)


def lean_tracks(cw, neck=('idle', 'walk', 'run', 'attack', 'hit')):
    """动作省地方：脖子那一点点转动并到头上（脖子不单独开轨道）；走路、待机里几毫米的起伏和压扁去掉。
    省下来的字节给贴图"""
    from mathutils import Quaternion
    from kit.motion import _qmul_world
    if cw.name in neck and 'neck' in cw._data:
        for f, rec in cw._data.pop('neck').items():
            h = cw._slot('head', f)
            h['q'] = tuple(_qmul_world(cw.info, 'head', rec['q'], 'neck') @ Quaternion(h['q']))
    if cw.name in ('idle', 'walk') and 'body' in cw._data:
        for rec in cw._data['body'].values():
            rec['s'] = (1., 1., 1.)
            if cw.name == 'idle':
                rec['l'] = (0., 0., 0.)


def quad_ride(m, zt, low, swim_up=0., swim_z=.02, tail_up=0., extra=None, swim=True, front=78., hind=.55,
              kneel_span=24, fix=None):
    """四脚坐骑：kneel（前腿往前趴下、后腿缩起来，身子落 low，停在最低处）和 swim（身子放平、四条腿划水、尾巴摆）。
    zt 是腿根高。extra(P, 动作, u) 可以再给个别骨头加姿势；fix(cw) 改原有的标准动作"""
    def kneel(P, u):
        q = ss(u / .92)
        d = low * q
        P('body', R(X, 4 * q), loc=(0, 0, -d))
        P('head', R(X, -4 * q))
        for k in 'LR':
            f, b = 'leg.f' + k.lower(), 'leg.b' + k.lower()
            # 前腿整条往前放平；后腿原地压短，脚还踩在地上
            P(f, R(X, -front * q), loc=(0, -.015 * q, -d))
            sq = 1 - (1 - hind) * q
            P(b, loc=(0, 0, -d * .72), scale=(1 + .12 * q, sq, 1 + .12 * q))
        P('tail1', R(X, -(tail_up) * q))
        if extra:
            extra(P, 'kneel', u)

    def paddle(P, u):
        t = 2 * math.pi * u + .3
        P('root', loc=(0, 0, swim_z + .012 * math.sin(2 * t)))
        P('body', R(X, -swim_up + 2 * math.sin(2 * t)))
        P('head', R(X, swim_up * .6 - 3 * math.sin(2 * t - .5)))
        for s, k in ((1, 'l'), (-1, 'r')):
            P('leg.f' + k, R(X, -18 + 36 * math.sin(t + (0 if s > 0 else math.pi))))
            P('leg.b' + k, R(X, 30 + 28 * math.sin(t + (math.pi if s > 0 else 0))))
        P('tail1', R(Z, 16 * math.sin(t)), R(X, -10))
        P('tail2', R(Z, 16 * math.sin(t - .9)))
        if extra:
            extra(P, 'swim', u)

    table = {'kneel': (kneel_span, False, [1, 5, 9, 13, 17, 20, 23, kneel_span + 1], kneel)}
    if swim:
        table['swim'] = (30, True, steps(30, 10), paddle)
    return ride_clips(m, table, fix=fix)


def navy_eye(side=1, size=128, ball='#123354', low='#4d86a6', rim='#0f2d50', edge='#e9f6ff', cut=.50, slope=.26, line=.27,
             fill=(.87, .92), dot=(.18, .10, .20), corner=None, aa=4):
    """又大又黑的眼睛：深蓝眼珠几乎占满，只露一线白边，一个白点、底下一弯浅蓝；上面压一道斜斜的粗眉线。
    corner 给颜色就在外眼角画一块（海狼船长的黄眼角）"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa)
    s = 1. if side >= 0 else -1.
    r = .80
    base = cv.sd_ellipse(0., 0., r * .95, r)
    lid = cv.sd_halfplane(0., cut, -s * slope, 1.)
    eye = cv.sub(base, -lid, k=.03)
    if corner is not None:
        cv.fill(cv.sub(cv.sd_curved_poly([(s * .30, .72), (s * .99, .62), (s * .93, -.10), (s * .52, -.62)]), -lid, k=.02), corner)
    cv.fill(eye, edge)
    cv.push_clip(eye)
    cx, rx, ry = -s * .02, r * .95 * fill[0], r * fill[1]
    cv.fill(cv.sd_ellipse(cx, -.02, rx, ry), ball)
    cv.push_clip(cv.sd_ellipse(cx, -.02, rx * .92, ry * .92))
    cv.fill(cv.sd_ellipse(cx, -.60 * r, rx * .60, ry * .30), low)
    cv.pop_clip()
    cv.fill(cv.sd_ellipse(cx + dot[0], dot[1], dot[2], dot[2] * 1.12), '#ffffff')
    cv.pop_clip()
    cv.stroke(eye, rim, width=.075)
    y = lambda x: cut + s * slope * x
    a, b = (-.90, .76) if s > 0 else (-.76, .90)            # 外眼角那头短一点，眨眼的眼皮才盖得住
    cv.stroke_curve([(a, y(a)), ((a + b) / 2, y((a + b) / 2)), (b, y(b))], rim, w0=line, w1=line, taper=.35, samples=16)
    return cv.render()


def ring_marks(c, x, y, r, zs, w, a0=-180., a1=180., tilt=.02, n=13, taper=False):
    """腿上绕一圈的黄纹：zs 每道的高度，a 从正前方量（0 前、90 外侧、180 后）；整圈画满，前后左右都有"""
    out = []
    for z in zs:
        A = np.radians(np.linspace(a0, a1, n))
        P = on_skin(c, [(x + r * math.sin(a), y - r * math.cos(a), z + tilt * math.sin(a * .5) ** 2) for a in A], steps=6)
        k = np.sin(np.linspace(0, math.pi, n)) ** .5 if taper else .55 + .45 * np.cos(A * .5 - .35) ** 2
        out.append([p + (float(w * q),) for p, q in zip(P, k)])
    return out


def side_marks(c, ys, axis_z, a0=5., a1=92., lean=.06, bow=.018, w=.026, n=8):
    """身侧一排平行的弯纹：从背脊正中往两边绕下来，每道都朝同一边斜（上头靠前、下头靠后）。
    ys 是每道在背脊上的前后位置（可写 (y, 粗细倍数, 绕到多少度)）"""
    out = []
    for it in ys:
        y, k, end = it if np.ndim(it) else (it, 1., a1)
        P = []
        for t in np.linspace(0, 1, n):
            a = math.radians(a0 + (end - a0) * t)
            yy = y + lean * t + bow * math.sin(math.pi * t)
            p, _ = c.surface((0, yy, axis_z), (math.sin(a), 0, math.cos(a)))
            P.append(tuple(float(v) for v in p) + (float(w * k * np.interp(t, [0, .12, .45, 1], [.55, .85, 1., .12])),))
        out.append(P)
    return out


def face_dense(m, eye=2.3, lids=1.8, other=2.2):
    """脸上贴花的贴图密度收一收：眼皮、挨打、晕倒的图只有几根线，用不着和眼睛一样细"""
    for p in m.parts:
        if p.img is None:
            continue
        k = eye if p.name.startswith('eye') else lids if p.name.startswith(('lid', 'face_')) else other
        p.dense = min(float(p.dense), k)


def thin_decals(m, names=('eye', 'lid', 'face_')):
    """脸上贴片的格子隔一行留一行（8×8 → 4×4、6×6 → 3×3）：脸就是个缓缓的圆面，用不着那么密，
    每只能省五百来个三角形，给鬃毛和齿轮用"""
    cut = 0
    for p in m.parts:
        if p.img is None or not p.name.startswith(names):
            continue
        n = int(round(math.sqrt(len(p.v))))
        if n * n != len(p.v) or n % 2 == 0 or len(p.f) != (n - 1) ** 2:
            continue
        keep = np.arange(n * n).reshape(n, n)[::2, ::2]
        k = keep.shape[0]
        ids = keep.ravel()
        cut += 2 * (len(p.f) - (k - 1) ** 2)
        for a in ('v', 'n', 'img_uv', 'uv', 'prim'):
            x = getattr(p, a, None)
            if x is not None:
                setattr(p, a, np.asarray(x)[ids])
        if p.glow is not None and np.ndim(p.glow) > 0:
            p.glow = np.asarray(p.glow)[ids]
        if p.w:
            p.w = {b: np.asarray(a)[ids] for b, a in p.w.items()}
        p.f = [[j * k + i, j * k + i + 1, (j + 1) * k + i + 1, (j + 1) * k + i] for j in range(k - 1) for i in range(k - 1)]
    return cut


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


def hair_lock(m, name, pts, w, th, up, bone, col, streak=None, streak_col='#ffc93c', n=6, both=False, prof=(.66, 1., .98, .74, .42, 0.),
              dense=.6, root=None, line=1., tail=None, edge=None):
    """一绺厚厚的毛：从根到尖一整条干净的面（正面中间鼓、两边薄、尖上收成一个点），接缝只有背后一条。
    w 半宽，th 中间多厚，up 正面朝哪；streak=(从哪到哪, 粗, 偏哪边) 顺着毛画一道黄；root 根上暗一点的颜色；tail=(颜色, 从哪开始) 尖上换色"""
    C = catmull(np.asarray(pts, float), 48)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); L /= L[-1]
    C = np.stack([np.interp(np.linspace(0, 1, n), L, C[:, i]) for i in range(3)], 1)
    T = np.gradient(C, axis=0); T = unit(T)
    U = np.asarray(up, float)
    U = np.broadcast_to(U, C.shape) if U.ndim == 1 else U
    U = unit(U - (U * T).sum(1, keepdims=True) * T); S = np.cross(T, U)
    k = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(prof)), prof)
    V, F, fl, uv = [], [], [], []
    ln = float(np.linalg.norm(np.diff(C, axis=0), axis=1).sum())
    for i in range(n - 1):
        a, b, u = S[i] * w * k[i], U[i] * th * (.35 + .65 * k[i]), i / (n - 1)
        ring = [C[i] - a - b * .30, C[i] + b, C[i] + a - b * .30, C[i] - b * .62]
        V += ring + ring[:1]
        q = np.linalg.norm(np.diff(np.array(ring + ring[:1]), axis=0), axis=1)
        xs = np.concatenate([[0], np.cumsum(q)]) - q[0]
        fl += [(x, u * ln) for x in xs]; uv += [(u, v) for v in (0., .25, .5, .75, 1.)]
    m5 = lambda i, j: i * 5 + j
    for i in range(n - 2):
        for j in range(4):
            F += [[m5(i, j), m5(i, j + 1), m5(i + 1, j + 1)], [m5(i, j), m5(i + 1, j + 1), m5(i + 1, j)]]
    tip = len(V); V.append(C[-1]); fl.append((0., ln)); uv.append((1., .25))
    F += [[m5(n - 2, j), m5(n - 2, j + 1), tip] for j in range(4)]
    F += [[m5(0, 0), m5(0, 2), m5(0, 1)], [m5(0, 0), m5(0, 3), m5(0, 2)]]
    V = np.array(V); F = np.array(F)
    weld = np.arange(len(V)); weld[4:tip:5] = weld[0:tip:5]
    cr = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    if float(np.sum((V[F].mean(1) - V.mean(0)) * cr)) < 0:
        F = F[:, ::-1]; cr = -cr
    acc = np.zeros_like(V)
    for c in range(3):
        np.add.at(acc, weld[F[:, c]], cr)
    lay = []
    if root is not None:
        rc = rgb(root)
        lay.append(lambda ctx, cur: cur + (rc - cur) * (.8 * (1 - smoothstep(.10, .52, ctx.uv[:, 0])))[:, None])
    if tail is not None:
        tc = rgb(tail[0])
        lay.append(lambda ctx, cur: cur + (tc - cur) * smoothstep(tail[1] - .03, tail[1] + .03, ctx.uv[:, 0])[:, None])
    if edge is not None:                                          # 两边一道浅边：(颜色, 多宽)
        ec, ew = rgb(edge[0]), float(edge[1])

        def rim_(ctx, cur):
            v = np.mod(ctx.uv[:, 1], 1.)
            kk = np.interp(ctx.uv[:, 0], np.linspace(0, 1, len(prof)), prof)
            d = np.minimum(np.minimum(np.abs(v), np.abs(v - .5)), np.abs(1 - v)) * 4 * w * np.maximum(kk, .05)
            return cur + (ec - cur) * (smoothstep(ew + .003, ew - .003, d) * smoothstep(.10, .30, ctx.uv[:, 0]))[:, None]
        lay.append(rim_)
    if streak:
        a, b, sw, off = (tuple(streak) + (0.,))[:4]; sc = rgb(streak_col)

        def paint(ctx, cur):
            t = (ctx.uv[:, 0] - a) / (b - a)
            h = np.clip(np.sin(np.clip(t, 0, 1) * math.pi), 0, 1) ** .75 * sw
            d = np.abs(ctx.uv[:, 1] - .25 - off - .10 * (t - .5) ** 2) * 2 * w / .5
            k_ = smoothstep(.0025, -.0025, d - h) * (h > .0012)
            return cur + (sc - cur) * k_[:, None]
        lay.append(paint)
    p = Part(name, V, F, Skin(col, *lay), bone=bone, n=unit(acc[weld]), uv=np.array(uv), dense=dense, line=line)
    p._flat = np.array(fl)
    m.add(p)
    if both:
        q = p.mirrored(); q._flat = p._flat * np.array([-1., 1.]); m.add(q)
    return p


def wrap_patch(col, poly, axis, R, prim=None, edge_col=None, edge_w=.006, soft=.003):
    """绕着头转过去的一块颜色：poly 写成（沿头围走的弧长, 高度），axis=(x, y) 是头的中轴。
    从正面投影的 patch 到了侧面会拉成一条糊边，这个贴着表面走，到后脑勺都是清楚的"""
    from kit.paint import _sd_poly2d
    P = np.asarray(poly, float); c0 = rgb(col); c1 = None if edge_col is None else rgb(edge_col)

    def layer(ctx, cur):
        q = ctx.pos
        s = np.arctan2(q[:, 0] - axis[0], -(q[:, 1] - axis[1])) * R
        sd = np.asarray(_sd_poly2d(s, q[:, 2], P), float)
        ok = np.ones(len(sd)) if prim is None else np.isin(ctx.prim, list(prim)).astype(float)
        a = smoothstep(soft, -soft, sd) * ok
        out = cur + (c0 - cur) * a[:, None]
        if c1 is not None:
            b = smoothstep(soft, -soft, np.abs(sd + edge_w * .5) - edge_w * .5) * ok
            out = out + (c1 - out) * b[:, None]
        return out
    return layer


def hug_eyes(m, rx=.90, ry=.90, cy=0., names=('eye.',)):
    """眼睛贴片收成一个椭圆，正好包住眼睛的轮廓：四个角上空着的那块皮不要了，和周围颜色差一点也看不出方块"""
    for p in m.parts:
        if p.img is None or not p.name.startswith(names):
            continue
        n = int(round(math.sqrt(len(p.v))))
        if n * n != len(p.v):
            continue
        g = np.linspace(-1, 1, n)
        X_, Y_ = np.meshgrid(g, g)
        dx = X_ * np.sqrt(np.maximum(1 - .5 * Y_ ** 2, 0)) * rx
        dy = Y_ * np.sqrt(np.maximum(1 - .5 * X_ ** 2, 0)) * ry + cy
        fi, fj = np.clip((dy + 1) / 2 * (n - 1), 0, n - 1 - 1e-6), np.clip((dx + 1) / 2 * (n - 1), 0, n - 1 - 1e-6)
        i0, j0 = fi.astype(int), fj.astype(int); a, b = (fi - i0)[..., None], (fj - j0)[..., None]

        def bil(A):
            G = np.asarray(A, float).reshape(n, n, -1)
            return (G[i0, j0] * (1 - a) * (1 - b) + G[i0, j0 + 1] * (1 - a) * b + G[i0 + 1, j0] * a * (1 - b) + G[i0 + 1, j0 + 1] * a * b
                    ).reshape(n * n, -1)
        nv, nn, nu = bil(p.v), unit(bil(p.n)), bil(p.img_uv)
        p.v, p.n, p.img_uv = nv, nn, nu.astype(np.float32)


def gear_poly(r, teeth=8, depth=.24, spin=0.):
    """齿轮的轮廓（平面上一圈点）"""
    P = []
    for i in range(teeth):
        a0, w = 2 * math.pi * i / teeth + math.radians(spin), math.pi / teeth
        P += [(q * math.cos(a), q * math.sin(a)) for a, q in ((a0 - w * .62, r * (1 - depth)), (a0 - w * .42, r), (a0 + w * .42, r),
                                                              (a0 + w * .62, r * (1 - depth)))]
    return P


def gear_marks(col, items, prim=None, soft=.002):
    """画在两边侧面上的齿轮：items = [(y, z, 半径, 齿数, 转多少度)…]，中间留一圈亮、一个小轴"""
    from kit.paint import _sd_poly2d
    c0 = rgb(col); L = [(y, z, r, gear_poly(r, t, spin=sp)) for y, z, r, t, sp in items]

    def layer(ctx, cur):
        q = ctx.pos
        sd = np.full(len(q), 1e3)
        for y, z, r, P in L:
            a, b = (q[:, 1] - y).astype(np.float32), (q[:, 2] - z).astype(np.float32)
            d = np.hypot(a, b)
            g = np.maximum(np.asarray(_sd_poly2d(a, b, P), float), r * .46 - d)
            sd = np.minimum(sd, np.minimum(g, d - r * .24))
        k = smoothstep(soft, -soft, sd) * smoothstep(.10, .30, np.abs(ctx.nrm[:, 0]))
        if prim is not None:
            k = k * np.isin(ctx.prim, list(prim))
        return cur + (c0 - cur) * k[:, None]
    return layer


SHARD = ('#f8fbff', '#d6e7fb', '#fbe4ef', '#e9f3ff', '#dcd3f3', '#cfe9f4', '#ffffff', '#f3dcec')


def shards(name, items, bone, glow=.2, tints=SHARD, edge='#a9b6dc', seed=0, line=1.):
    """一把水晶片：每片两头尖、中间一段直，六个面各是一块平平的颜色（白、浅粉、浅蓝、浅紫轮着来）。
    items = [(根, 尖, 半宽, 正面朝哪)…]；厚是宽的四成多"""
    V, F, uv, N = [], [], [], []
    for i, (a, b, w, up) in enumerate(items):
        a, b = np.asarray(a, float), np.asarray(b, float)
        T = b - a; ln = np.linalg.norm(T); T = T / ln
        U = np.asarray(up, float); U = unit(U - T * (U @ T)); S = np.cross(T, U)
        # 大片：四条棱，正面的棱偏一边，两个面一宽一窄；小片只有两头的尖
        ring = lambda t, k: [a + T * ln * t + (S * math.cos(q) + U * math.sin(q) * .46) * w * k for q in (0, 1.25, math.pi, -1.57)]
        if w < .043:
            r0 = ring(.45, 1.)
            fs = [[a, r0[(j + 1) % 4], r0[j]] for j in range(4)] + [[r0[j], r0[(j + 1) % 4], b] for j in range(4)]
        else:
            r0, r1 = ring(.27, .86), ring(.60, 1.)
            fs = [[a, r0[(j + 1) % 4], r0[j]] for j in range(4)] + [[r1[j], r1[(j + 1) % 4], b] for j in range(4)]
            fs += [[r0[j], r0[(j + 1) % 4], r1[(j + 1) % 4], r1[j]] for j in range(4)]
        for j, f in enumerate(fs):
            k = len(V); f = [np.asarray(v, float) for v in f]
            n = np.cross(f[1] - f[0], f[2] - f[0]); mid = sum(f) / len(f)
            if n @ (mid - (a + T * ((mid - a) @ T))) < 0:
                f = f[::-1]; n = -n
            V += f; N += [unit(n)] * len(f)
            c = ((j % 4) * 3 + (j // 4) * 2 + i * 5 + seed) % len(tints)
            uv += [((c + .5) / len(tints), .5)] * len(f)
            F += [[k, k + 1, k + 2]] + ([[k, k + 2, k + 3]] if len(f) == 4 else [])
    C = np.array([rgb(t) for t in tints])
    paint = lambda ctx, cur: C[np.clip((ctx.uv[:, 0] * len(tints)).astype(int), 0, len(tints) - 1)]
    p = Part(name, np.array(V), np.array(F), Skin('#eef3ff', paint, shade=0, glow=glow), bone=bone, n=np.array(N), uv=np.array(uv), line=line,
             dense=.3)
    return p


def lift_lids(m, k=1.12, up=.005, names=('lid.', 'face_')):
    """闭眼、挨打、晕倒的贴片放大一点、抬高一点：眼珠鼓的那几只，格子一稀，底下的眼睛会从边上露出来"""
    for p in m.parts:
        if p.img is not None and p.name.startswith(names):
            v = np.asarray(p.v, float); o = v.mean(0)
            p.v = o + (v - o) * k + np.asarray(p.n, float) * up
