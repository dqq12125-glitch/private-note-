# 第 47 批自用小工具：石头块、城墙一家的配色和共用零件
from kit import *
from kit.clay import _rot_mat

# 小砖块一家：红棕石皮、深色条纹、奶黄脸和肚皮
BRICK, BRICK_HI, BRICK_LO = '#b4633f', '#cf8157', '#80402d'
STRIPE, CREAM, SHADE, INK = '#66433a', '#ffdcaa', '#e2ab78', '#3a1d17'
FAM = dict(hi=BRICK_HI, lo=BRICK_LO, up=.34, down=-.12, amt=(.75, .8))


def stone(at, r, seed=1, n=20, rot=(0, 0, 0), box=2.8, grow=1.13, flat=False):
    return rock_pts(at, tuple(np.asarray(r) * grow), rot, n=n, box=box, seed=seed, flat=flat, jit=.07)


def cull(p, solids, eps=5e-4):
    """同一个零件里，整个埋进别的石块肚子里的小面去掉（反正看不见，发布的文件小一截）"""
    V, F = np.asarray(p.v, float), np.asarray(p.f, int)
    drop = np.zeros(len(F), bool)
    for P in solids:
        v, f = hull(P)
        T = v[np.asarray(f, int)]
        n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
        n = n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
        n[((v.mean(0) - T[:, 0]) * n).sum(1) > 0] *= -1
        inside = ((V @ n.T - (T[:, 0] * n).sum(1)).max(1) < -eps)
        drop |= inside[F].all(1)
    if drop.any():
        F = F[~drop]
        use = np.unique(F)
        remap = np.full(len(V), -1)
        remap[use] = np.arange(len(use))
        p.v, p.f, p.uv, p.img_uv = V[use], remap[F].tolist(), p.uv[use], np.asarray(p.img_uv)[use]
    return p


def block(m, name, items, col, tone, bone='body', both=False, **kw):
    ps = flat_part(name, items, col, hi=tone['hi'], lo=tone['lo'], up=tone.get('up', .4), down=tone.get('down', -.08),
                   amt=tone.get('amt', (.65, .85)), bone=bone, both=both, **kw)
    for k, p in enumerate(ps):
        cull(p, items if k == 0 else [np.asarray(P, float) * np.array([-1., 1., 1.]) for P in items])
    m.add(ps)


def banded(name, solids, col, tone, zs, bcol, bone, w=.022, slope=0.):
    """带深色横条的石块（按高度画，一圈接得上）"""
    def band(ctx, c):
        x, y, z = ctx.pos.T
        for z0 in zs:
            t = aa_mask(np.abs(z + slope * y - z0) - w, .003)[:, None]
            c = c * (1 - t) + rgb(bcol) * t
        return c
    return hard_part(name, solids, Skin(col, facet_tone(hi=tone['hi'], lo=tone['lo'], up=.34, down=-.12, amt=(.7, .8), soft=.03), band), bone=bone)


def soft(name, solids, col=BRICK, bone='body', tone=None, sharp=44, extra=()):
    """圆鼓鼓的石块：棱是软的，明暗分块但过渡柔一点（城墙一家的肩甲、拳头）"""
    t = tone or FAM
    return hard_part(name, solids, Skin(col, facet_tone(hi=t['hi'], lo=t['lo'], up=.42, down=-.08, amt=(.55, .8), soft=.16), *extra),
                     bone=bone, sharp=sharp)


def round_rock(at, r, seed=1, rot=(0, 0, 0), n=34, box=2.5):
    return rock_pts(at, tuple(np.asarray(r) * 1.07), rot, n=n, box=box, seed=seed, jit=.035)


def spike(at, d, h, r, seed=1, sides=5, lean=(0, 0)):
    return prism_pts(at, d, h, r, sides=sides, tip=.8, taper=.18, seed=seed, bury=.035, lean=lean)


def lift(cw):
    """这条动作里哪一帧网格扎到地下，就把整只抬回地面（只往上抬，不往下压）"""
    import bpy
    from mathutils import Vector
    from kit import anim as A
    info = cw.info
    if info.mesh_obj is None:
        return
    ad = info.arm.animation_data
    prev = ad.use_nla if ad else True
    if ad:
        ad.action = None
        ad.use_nla = False
    dg = bpy.context.evaluated_depsgraph_get()
    up = {}
    for f in range(1, cw.span + 2):
        for pb in info.arm.pose.bones:
            pb.rotation_mode = 'QUATERNION'
            pb.rotation_quaternion = (1, 0, 0, 0)
            pb.location = (0, 0, 0)
            pb.scale = (1, 1, 1)
        A._apply_frame_pose_live(info, cw, f)
        mz = A._eval_mesh_min_z(info, dg)
        if mz < -.002:
            up[f] = -mz
    if up:
        R = info._inv3['root']
        for f in range(1, cw.span + 2):
            # 前后两帧也跟着抬一点，不会一下子跳起来
            h = max(up.get(f, 0.), .6 * up.get(f - 1, 0.), .6 * up.get(f + 1, 0.))
            rec = cw._slot('root', f)
            l = Vector(rec['l']) + R @ Vector((0, 0, h))
            rec['l'] = (l.x, l.y, l.z)
    if ad:
        ad.use_nla = prev


# ---------- 第二轮：大平面的石块、石壳（原画里石头是几块大平板拼的，不是一堆小三角） ----------
def cut_pts(planes, tol=1e-9):
    """一组平面 [(朝外的方向, 面上一点)] 围出来的凸块的角点"""
    from itertools import combinations
    N = np.array([unit(np.asarray(n, float)) for n, _ in planes])
    D = np.array([a @ np.asarray(p, float) for a, (_, p) in zip(N, planes)])
    I = np.array(list(combinations(range(len(N)), 3)))
    A, b = N[I], D[I]
    ok = np.abs(np.linalg.det(A)) > 1e-5
    X = np.linalg.solve(A[ok], b[ok][..., None])[..., 0]
    X = X[(X @ N.T - D <= tol).all(1)]
    out = []
    for x in X:                                          # 几个面交在同一点的只留一份
        if not any(np.abs(x - y).max() < 1e-7 for y in out):
            out.append(x)
    return np.array(out)


def _drum(D, r, box):
    """方向 D 上「方圆之间」鼓面的点和朝外方向"""
    r = np.asarray(r, float)
    p = D * (np.sum(np.abs(D / r) ** box, 1) ** (-1 / box))[:, None]
    n = np.sign(D) * np.abs(D / r) ** (box - 1) / r
    return p, n / np.linalg.norm(n, axis=1, keepdims=True)


def boulder(at, r, seed=1, n=13, rot=(0, 0, 0), box=2.3, jit=.08, k=.94, floor=None, limits=(), trim=4, reach=1.17):
    """凿出来的大石块：鼓面上均匀挑 n 处各切一刀，每一面都是大块的平面；floor=z 底面切平贴地；limits 再多切几刀（世界坐标）；
    比鼓面冒出 reach 倍的尖角再削 trim 刀"""
    rng = np.random.default_rng(int(seed))
    i = np.arange(n) + .5
    phi, th = np.arccos(1 - 2 * i / n), math.pi * (1 + 5 ** .5) * i + rng.uniform(0, 2 * math.pi)
    D = np.stack([np.cos(th) * np.sin(phi), np.sin(th) * np.sin(phi), np.cos(phi)], 1) + rng.normal(0, .10, (n, 3))
    D /= np.linalg.norm(D, axis=1, keepdims=True)
    p, nn = _drum(D, np.asarray(r, float) * k, box)
    p = p * rng.uniform(1 - jit, 1, n)[:, None]
    R = _rot_mat(rot)
    at = np.asarray(at, float)
    pl = [(R @ b, at + R @ a) for a, b in zip(p, nn)] + list(limits)
    if floor is not None:
        pl.append(((0, 0, -1), (0, 0, floor)))
    P = cut_pts(pl)
    for _ in range(trim if n > 9 else min(trim, 2)):                                # 冒出去太多的尖角削平，别长成爪子
        Q = (P - at) @ R
        d = np.sum(np.abs(Q / np.asarray(r, float)) ** box, 1) ** (1 / box)
        j = int(np.argmax(d))
        if d[j] < reach:
            break
        a, b = _drum((Q[j] / np.linalg.norm(Q[j]))[None], np.asarray(r, float), box)
        pl.append((R @ b[0], at + R @ a[0] * .98))
        P = cut_pts(pl)
    return P


def plates(c, r, dirs, depth=.05, gap=.014, box=2., jit=.0, seed=1, limits=None, free=()):
    """一整片石壳分成几大块平板：dirs = 每块正中朝哪边，相邻两块在中线切开、留 gap 宽的缝（底下的深色芯子从缝里露出来，就是原画的深色接缝）。
    limits = {第几块: [(朝外方向, 点), …]} 再切几刀（让出脸、让出脖子）；free = 哪几块不和邻居对切，形状全由 limits 定"""
    rng = np.random.default_rng(int(seed))
    c, D = np.asarray(c, float), np.array([unit(np.asarray(d, float)) for d in dirs])
    p, n = _drum(D, r, box)
    p = p * (1 + rng.uniform(-jit, jit, len(p)))[:, None]
    out = []
    for i in range(len(p)):
        pl = [(n[i], c + p[i]), (-n[i], c + p[i] - n[i] * depth)]
        for j in range(len(p)):
            if j != i and i not in free and j not in free:
                u = unit(p[j] - p[i])
                pl.append((u, c + (p[i] + p[j]) / 2 - u * gap / 2))
        pl += (limits or {}).get(i, [])
        out.append(cut_pts(pl))
    return out


def on_drum(c, r, d, sink=0., box=2.):
    """石壳表面上朝 d 那一点（往里埋 sink）和朝外方向"""
    p, n = _drum(np.array([unit(np.asarray(d, float))]), r, box)
    return tuple(np.asarray(c, float) + p[0] - n[0] * sink), tuple(n[0])


def seam_part(m, name, stones, col, bone, both=False, d=(0, -1, 0), grow=.008, back=.020, sides=8, rear=False):
    """石块背后垫一片深色的底：从 d 那边看过去四周露出一圈细边，等于给它描了线（膝盖、指节、脚尖）。每块只多几个点"""
    d = unit(np.asarray(d, float))
    R = frame_of(d)
    V, F, UV = [], [], []
    a = 2 * math.pi * (np.arange(sides) + .5) / sides
    dirs = np.c_[np.cos(a), np.sin(a)]
    for P in stones:
        P = np.asarray(P, float)
        c = P.mean(0)
        q = (P - c) @ R[:, :2]
        h = (q @ dirs.T).max(0) + grow                       # 各个方向伸出去多远，相邻两条边的交点就是角
        pts = np.array([np.linalg.solve(np.array([dirs[i], dirs[(i + 1) % sides]]), [h[i], h[(i + 1) % sides]]) for i in range(sides)])
        k = len(V)
        V += [c + R[:, 0] * u + R[:, 1] * v - d * back for u, v in pts]
        UV += [(.5 + .4 * math.cos(t), .5 + .4 * math.sin(t)) for t in a + math.pi / sides]
        F += [[k, k + i, k + i + 1] for i in range(1, sides - 1)]
        if rear:                                                 # 悬在外面的（手指）从后面看得见，再贴一层朝后的
            k = len(V)
            V += [p - d * .0005 for p in V[k - sides:k]]
            UV += UV[-sides:]
            F += [[k, k + i + 1, k + i] for i in range(1, sides - 1)]
    V, F = np.array(V), np.array(F)
    V[:, 2] = np.maximum(V[:, 2], .006)                      # 脚尖后面那片别伸到地底下
    n = np.cross(V[F[0][1]] - V[F[0][0]], V[F[0][2]] - V[F[0][0]])
    if n @ d < 0:
        F = F[:, ::-1]
    img = np.zeros((8, 8, 4), np.uint8)
    img[..., :3] = np.clip(np.round(rgb(col) * 255), 0, 255).astype(np.uint8)
    img[..., 3] = 255
    p = Part(name, V, F.tolist(), skin=Skin(col), bone=bone, keep=True, img=img, img_uv=np.array(UV))
    p.uv = np.zeros((len(V), 2))
    m.add(p, both=both)


def horn(at, d, h, r, seed=1, sides=6, blunt=.14, bury=.045, lean=(0, 0)):
    """宽宽的石刺：肚子鼓、尖头是钝的（城墙一家头顶、背上的刺）；lean 尖往旁边勾一点"""
    return prism_pts(at, d, h, r, sides=sides, tip=.54, taper=.22, seed=seed, bury=bury, jit=.05, table=blunt, lean=lean)


def nod(m, keep=.5, clips=('cast', 'happy')):
    """举手的动作里头少往后仰（只留 keep），后脑勺不压到背上的刺和水晶"""
    def f(cw):
        if cw.name in clips:
            from mathutils import Quaternion
            for r in cw._data.get('head', {}).values():
                r['q'] = tuple(Quaternion((1, 0, 0, 0)).slerp(Quaternion(r['q']), keep))
    clip_tweak(m, f)
