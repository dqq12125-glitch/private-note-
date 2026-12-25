# 第 37 批返工自用的小工具（下划线开头，all.js 不会把它当怪兽）
# 四脚兽：前腿 / 后腿（有大腿、有飞节、有细脚腕）、脚掌自己的骨头、趴下（胸口和前臂真的挨地）、待机时左右看一眼
# 大海蛇：S 形脖子的粗细、拉直时弯和扭匀着分
import math
import numpy as np
from kit import *
from mons._mon34 import R, X, Z, limit, ss
from mons._ride43 import ride_clips, ride_skin, steps
from mons._swim44 import Coil
from mons._sea37 import OneTube
from kit.paint import _sd_poly2d

__all__ = ['toe_bones', 'fore_leg', 'hind_leg', 'glance', 'quad_kneel', 'grow_v', 'trim', 'SeaCoil', 'SeaTube', 'sea_moves', 'SkinPath', 'strip_unfold', 'slab', 'kelp_leaf']


def toe_bones(m, fore, hind, lift=.055, length=.05):
    """四只脚掌各一根小骨头（趴下时把脚掌摆平）：fore / hind = (x, 脚腕 y)"""
    for j, (x, y) in (('fl', fore), ('bl', hind)):
        m.bone('toe.' + j, 'leg.' + j, (x, y, lift), (x, y - length, lift), both=True)


def fore_leg(c, top, elbow, wrist, foot, r, paw, k=.034, crease=.12, paw_k=.012, ahead=.34):
    """前腿：上臂粗、往下收到细脚腕，脚掌扁扁的一块、和脚腕分得开。top / elbow / wrist = (x, y, z)，foot = (x, y)；r = 四处的粗细"""
    fx, fy = foot
    c.tube([top, elbow, wrist, (fx, fy, paw[2] * 1.5)], r=list(r), bone='leg.fl', k=k, crease=crease, both=True, name='leg.fl')
    pc = (fx, fy - paw[1] * ahead, paw[2] * .97)
    c.ell(pc, paw, bone='toe.fl', k=paw_k, both=True, name='paw.fl')
    return pc


def hind_leg(c, hip, hip_r, pts, r, foot, paw, k=.032, crease=.10, paw_k=.012, ahead=.34, hip_rot=(0, 0, 0)):
    """后腿：大腿是一大块扁椭球，往下收到膝盖，飞节往后拐一下，再一根细的小腿直直落到脚腕"""
    c.ell(hip, hip_r, rot=hip_rot, bone='leg.bl', both=True, k=.042, name='hip.L')
    fx, fy = foot
    c.tube(list(pts) + [(fx, fy, paw[2] * 1.5)], r=list(r), bone='leg.bl', k=k, crease=crease, both=True, name='leg.bl')
    pc = (fx, fy - paw[1] * ahead, paw[2] * .97)
    c.ell(pc, paw, bone='toe.bl', k=paw_k, both=True, name='paw.bl')
    return pc


def glance(cw, side=1, deg=20., bone='head', pitch=0.):
    """待机时左右各看一眼：先往 side 那边（+1 = 往 +X）停一会儿，再往另一边"""
    if cw.name != 'idle':
        return
    for f in range(1, cw.span + 2):
        u = (f - 1) / cw.span
        a = ss((u - .06) / .10) * (1 - ss((u - .38) / .12)) - .8 * ss((u - .54) / .10) * (1 - ss((u - .82) / .12))
        add_turn(cw, bone, f, (0, 0, 1), side * deg * a)
        if pitch:
            add_turn(cw, bone, f, (1, 0, 0), pitch * abs(a))


def trim(cw):
    """看不出来的小动静不留关键帧（腿根挪不到 8 毫米、走路时身子一胀一缩不到 2%）：省下的字节给贴图"""
    for b, d in cw._data.items():
        if b in cw._exact_bones:
            continue
        for k, rest, tl in (('l', 0., .008), ('s', 1., .022)):
            if b.startswith('leg.') or (b == 'body' and k == 's' and cw.name == 'walk'):
                v = np.array([r[k] for r in d.values()], float)
                if 0 < np.abs(v - rest).max() < tl:
                    for r in d.values():
                        r[k] = (rest,) * 3


def quad_kneel(m, zt, drop, sole, fix=None, fore_z=0., head=-6., pitch=0., tail=0., hind_k=.94, out=6., extra=None, span=24):
    """趴下让人上来：身子落 drop，胸口贴地；前腿顺着地面往前滑出去、前臂挨地，后腿折到肚子两边，四只脚掌一直是平的。
    zt = 腿根高，sole = 脚掌中心离地多高；每一帧腿的角度都是按「脚不离地、也不进地」算出来的"""
    L = zt - sole
    hip, paw = np.array(m.bones['leg.bl'][1]), np.array(m.bones['toe.bl'][1])      # 后脚本来就踩在胯后面一点，折腿的角度要把这一段算进去
    LB, back = float(math.hypot(*(paw - hip)[1:])), math.degrees(math.atan2(paw[1] - hip[1], hip[2] - paw[2]))

    def kneel(P, u):
        q = ss(u / .92)
        d = drop * q
        h = zt - d - sole
        P('root', loc=(0, 0, -d))
        if pitch:
            P('body', R(X, pitch * q))
        P('head', R(X, head * q))
        tf = math.degrees(math.acos(min(max((h + fore_z * q) / L, 0.), 1.)))
        hb = max(hip[2] - d - paw[2], .004)
        tb = (back + hind_k * math.degrees(math.acos(min(hb / LB, 1.)))) * ss(q / .35)
        s = min(1., hb / (LB * math.cos(math.radians(tb - back))))
        for k, sg in (('l', 1), ('r', -1)):
            P('leg.f' + k, R(X, -tf), R(Z, sg * out * q))
            P('toe.f' + k, R(X, tf * .97))
            P('leg.b' + k, R(X, -tb), scale=(1 + .06 * q, s, 1 + .06 * q))
            P('toe.b' + k, R(X, tb * .97), scale=(1, 1 + (1 / s - 1) * .7, 1))
        if tail:
            P('tail1', R(X, tail * q))
        if extra:
            extra(P, u, q)

    table = {'kneel': (span, False, [1, 4, 7, 10, 13, 16, 19, 22, span + 1], kneel)}
    ride_clips(m, table, fix=fix)
    # 走、跑、趴下时把脚提回地面；出招那几条脚最多沉 5 毫米，不为它多存四根腿的位移
    return clip_tweak(m, lambda cw: cw.info.opt.update(plant=cw.name in ('walk', 'run', 'kneel')))


def grow_v(part, pivot, k):
    """把零件绕一点放大 k 倍（不改剪影）"""
    p = np.asarray(pivot, float)
    part.v = p + (part.v - p) * k
    return part


# ---------- 两条大海蛇：盘着的身子拉直时，弯和扭匀着分到好几节 ----------

def _frame(t, b):
    """切线 t + 肚皮方向 b → 3×3（列 = 切线、肚皮、侧面）"""
    t = np.asarray(t, float) / np.linalg.norm(t)
    b = np.asarray(b, float) - t * float(np.asarray(b, float) @ t)
    b = b / max(np.linalg.norm(b), 1e-9)
    return np.stack([t, b, np.cross(t, b)], 1)


def _axis_angle(W):
    c = min(max((np.trace(W) - 1) / 2, -1.), 1.)
    a = math.acos(c)
    if a < 1e-6:
        return (1., 0., 0.), 0.
    v = np.array([W[2, 1] - W[1, 2], W[0, 2] - W[2, 0], W[1, 0] - W[0, 1]])
    if np.linalg.norm(v) < 1e-6:                                           # 正好半圈：从对称阵里取轴
        S = (W + np.eye(3)) / 2
        v = S[np.argmax(np.diag(S))]
    v = v / np.linalg.norm(v)
    return tuple(float(x) for x in v), a


class SeaCoil(Coil):
    """盘圈的骨头。和 Coil 一样一节接一节，两处不同：
    1. 每节原来的朝向用「切线 + 肚皮」两根轴定死（尾巴竖起来的那几节，光看水平朝向会乱转）；
    2. roll = [(离颈根多远, 度), …]：拉直以后这一节绕身子再转多少度，匀着分到好几节上（尾巴尖那片叶子最后平平地摊开）"""

    def __init__(self, m, path, n=12, f0=0., c=.8, belly=None, roll=((0, 0), (1, 0)), reach=.8):
        super().__init__(m, path, n=n, f0=f0, c=c, belly=None)
        B = interp_keys(belly, self.mid)
        self.F0 = [_frame(self.T0[i], B[i]) for i in range(n)]
        k = np.array(sorted(roll), float)
        self.turn = np.radians(np.interp(self.s, k[:, 0], k[:, 1]))
        self.reach = reach

    def blend(self, f, root='body', root_soft=.035):
        return super().blend(f, root, root_soft)

    def nearest(self, V, lo=0., hi=1., n=900):
        """表面上的点属于中线哪一处：比的是「离管子表面多远」，不是离中线多远——细尾巴贴着粗胸口过去时，胸口的皮才不会分给尾巴"""
        fs = np.linspace(lo, hi, n)
        C, r = self.p.at(fs), np.atleast_1d(self.p.rad(fs))
        V, out = np.asarray(V, float), []
        for i in range(0, len(V), 2000):                                       # 一批两千个点，整块算
            v = V[i:i + 2000]
            d2 = (v ** 2).sum(1)[:, None] + (C ** 2).sum(1)[None] - 2 * v @ C.T
            out.append(np.argmin(np.sqrt(np.maximum(d2, 0)) - r[None], 1))
        return fs[np.concatenate(out)]

    def weigh(self, part, mask=None, lo=0., hi=1.):
        V = np.asarray(part.v, float)
        f = self.nearest(V, lo, hi)
        f = np.clip(f + np.where((f > .985) | (f < .015), ((V - self.p.at(f)) * self.p.tan(f)).sum(1) / self.p.L, 0), 0, 1)
        w = self.blend(f)
        old = part.w if part.w else {part.bone: np.ones(len(V), np.float32)}
        mk = np.ones(len(V)) if mask is None else np.asarray(mask, float)
        out = {}
        for k in list(w) + [k for k in old if k not in w]:
            x = np.asarray(old.get(k, np.zeros(len(V))), float)
            out[k] = (x + (np.asarray(w.get(k, np.zeros(len(V))), float) - x) * mk).astype(np.float32)
        part.w = {k: v for k, v in out.items() if v.max() > .002}
        part.bone = None
        return part

    def solve(self, yaw, z):
        """每节相对前一节的转动矩阵（世界轴、从原来的姿势算起）"""
        prev, h, out = np.eye(3), float(self.P[0][2]), []
        for i in range(self.n):
            L = float(self.len[i])
            dz = max(-self.reach * L, min(self.reach * L, float(z(self.s[i] + L / 2, self.rad[i])) - h))
            h += dz
            pit, a = math.asin(dz / L), float(yaw(self.s[i]))
            t = np.array((math.sin(a) * math.cos(pit), math.cos(a) * math.cos(pit), math.sin(pit)))
            G = _frame(t, (0, 0, -1.))
            c, s = math.cos(self.turn[i]), math.sin(self.turn[i])
            G = np.stack([G[:, 0], G[:, 1] * c + G[:, 2] * s, G[:, 2] * c - G[:, 1] * s], 1)
            W = G @ self.F0[i].T
            out.append(prev.T @ W)
            prev = W
        return out

    def pose(self, p, yaw, z, q=1.):
        for nm, D in zip(self.names, self.solve(yaw, z)):
            ax, an = _axis_angle(D)
            p.rad(nm, (ax, an * q))


class SeaTube(OneTube):
    """一根从头到尾尖的管子，盘圈用 SeaCoil"""

    def __init__(self, m, pts, root_s, n=12, belly=None, samples=700, c=.8, roll=((0, 0), (1, 0)), reach=.8):
        self.p = SkinPath(pts, n=samples)
        self.f0 = root_s / self.p.L
        self.coil = SeaCoil(m, self.p, n=n, f0=self.f0, c=c, belly=belly, roll=roll, reach=reach)

    def weigh(self, body, joints=((.10, 'neck'), (.24, 'spine2'), (.40, 'body')), h=.065, crook=(0., .02, .27)):
        """脖子几节骨头在关节前后匀着过渡，过颈根以后全交给盘圈的骨头；脖子背后和身子的夹角（crook 一带）顺着网格把权重抹匀"""
        V = np.asarray(body.v, float)
        f = self.coil.nearest(V)
        s = f * self.p.L
        old = {k: np.asarray(v, float) for k, v in body.w.items()}
        keep = smoothstep(.45, .95, old.get('head', np.zeros(len(V))))                # 头上（眼睛、嘴贴着的地方）还是整块跟着 head
        step = [np.ones(len(V))] + [smoothstep(j - h, j + h, s) for j, _ in joints] + [np.zeros(len(V))]
        for i, k in enumerate(['head'] + [b for _, b in joints]):
            old[k] = old.get(k, np.zeros(len(V))) * keep + (step[i] - step[i + 1]) * (1 - keep)
        body.w = {k: v.astype(np.float32) for k, v in old.items()}
        k = .10 / self.p.L
        self.coil.weigh(body, mask=smoothstep(self.f0 - k, self.f0 - k * .3, f))
        near = smoothstep(.34, .22, np.linalg.norm(V - np.array(crook), axis=1))
        E = np.unique(np.sort(np.array([(a, b) for q in body.f for a, b in zip(q, list(q[1:]) + [q[0]])]), axis=1), axis=0)
        deg = np.maximum(np.bincount(E.ravel(), minlength=len(V)), 1)
        names = list(body.w)
        W = np.stack([np.asarray(body.w[b], float) for b in names], 1)
        for _ in range(14):
            A = np.zeros_like(W)
            np.add.at(A, E[:, 0], W[E[:, 1]]); np.add.at(A, E[:, 1], W[E[:, 0]])
            W += (A / deg[:, None] - W) * (near * .6)[:, None]
        W /= np.maximum(W.sum(1, keepdims=True), 1e-6)
        body.w = {b: W[:, i].astype(np.float32) for i, b in enumerate(names) if W[:, i].max() > .002}
        return body


def sea_moves(m, coil, o, skip=(), idle=(), axis=(0, 0, 1), kneel_keys=12):
    """dragon_moves 的外壳：不要的动作去掉；趴下那条多量几帧（身子展开得快，隔 4 帧量一次中间会沉到地里）；
    idle = 待机、站着时尾巴尖也轻轻摆：[(第几节, 几度, 慢多少, 一条动作里几回), …]"""
    import mons._swim44 as S

    def tail(cw):
        if cw.name not in ('idle', 'happy', 'cast'):
            return
        for i, a, lag, n in idle:
            for f in range(1, cw.span + 2):
                u = (f - 1) / cw.span
                w = math.sin(2 * math.pi * n * u - lag) + math.sin(lag) if cw.loop else math.sin(2 * math.pi * n * u) * math.sin(math.pi * u)
                add_turn(cw, coil.names[i], f, axis, a * w)
    if idle:
        clip_tweak(m, tail)
    orig = S.clips

    def clips(mm, table, fix=None):
        t = {k: v for k, v in table.items() if k not in skip}
        if 'kneel' in t:
            n, loop, _, fn, _ = t['kneel']
            t['kneel'] = (n, loop, kneel_keys, fn, lambda u: .003 * math.sin(math.pi * u))
        return orig(mm, t, fix=fix)
    S.clips = clips
    try:
        return S.dragon_moves(m, coil, o)
    finally:
        S.clips = orig


class SkinPath(Path):
    """中线：问「这个点归哪一处」时比的是离管子表面多远。粗胸口前面横着一条细尾巴，胸口的花纹才不会画成尾巴的"""

    def near(self, P):
        import zlib
        P = np.asarray(P, np.float32)
        key = (P.shape, zlib.crc32(np.ascontiguousarray(P).tobytes()))
        if self._key == key:
            return self._val
        k = max(1, len(self.C) // 420)
        C, r, F0, T0 = self.C[::k], self.R[::k], self.f[::k], self.T[::k]
        c2, bi = (C ** 2).sum(1)[None], np.zeros(len(P), int)
        for i in range(0, len(P), 4000):
            v = P[i:i + 4000].astype(float)
            d = np.sqrt(np.maximum((v ** 2).sum(1)[:, None] + c2 - 2 * v @ C.T, 0))
            bi[i:i + 4000] = np.argmin(d - r[None], 1)
        q = P - C[bi]
        s = np.clip(F0[bi] + (q * T0[bi]).sum(1) / self.L, 0, 1)                    # 顺着切线再挪一小步，落在两个取样点中间
        cen, T = self.at(s).astype(np.float32), unit(self.tan(s)).astype(np.float32)
        self._key, self._val = key, (s.astype(np.float32), cen, T, np.linalg.norm(P - cen, axis=1).astype(np.float32))
        return self._val


def strip_unfold(m, part, path, dirs, prim, seg=.60, ang=72.):
    """蛇身子自己展开：沿肚皮剪一刀，一截一截摊成长方块（接缝全在肚皮底下，不会自己叠自己）；脑袋按朝向剪成几大片"""
    from kit.export import _corner_normals, _triangulate
    from mons._mon34 import _charts, _lscm, _overlap, _squeezed
    V = np.asarray(part.v, float); T = np.asarray(_triangulate(V, part.f), int)
    n = part.n
    if n is None:
        cn = _corner_normals(V, T); n = np.zeros_like(V); np.add.at(n, T.ravel(), cn.reshape(-1, 3)); n = unit(n)
    keys = sorted(dirs, key=lambda k: k[0])

    def polar(P):
        f, cen, t, _ = path.near(P)
        r = P - cen; r = r - t * (r * t).sum(1, keepdims=True); r = unit(r)
        b = interp_keys(keys, f); b = unit(b - t * (b * t).sum(1, keepdims=True))
        a = np.arctan2((np.cross(b, r) * t).sum(1), (r * b).sum(1))                  # 0 = 正肚皮
        a = np.where(a > 0, a - np.pi, a + np.pi)                                    # 0 = 正背上
        return f * path.L + np.where((f <= 0) | (f >= 1), ((P - cen) * t).sum(1), 0), a, np.atleast_1d(path.rad(f))
    s, a, r = polar(V)
    sc, ac, _ = polar(V[T].mean(1))
    snake = np.isin(np.asarray(part.prim)[T], np.atleast_1d(prim)).all(1)
    ch = np.where(snake, np.floor(sc / seg).astype(int), 0)
    d = a[T] - ac[:, None]
    A = ac[:, None] + (d + np.pi) % (2 * np.pi) - np.pi
    uv = np.stack([A * r[T], s[T]], 2)
    h = np.where(~snake)[0]
    if len(h):
        TH = T[h]; c2, _ = _charts(V, TH, ang, 14)
        for a2 in (55., 40., 28.):
            u2 = _lscm(V, TH, c2)
            bad = [c for c in np.unique(c2) if _overlap(u2[c2 == c]) or _squeezed(u2[c2 == c], V, TH[c2 == c])]
            if not bad:
                break
            for c in bad:
                sel = np.where(c2 == c)[0]
                sub, _ = _charts(V, TH[sel], a2, 3)
                c2[sel] = c2.max() + 1 + sub
        else:
            u2 = _lscm(V, TH, c2)
        uv[h] = u2; ch[h] = 100 + c2
    uv = uv + (ch * 10.)[:, None, None]                                              # 每一片挪开，别的片碰巧同一个坐标也不会粘在一起
    key, ids, flat, F = {}, [], [], np.zeros_like(T)
    for t in range(len(T)):
        for i in range(3):
            k = (int(T[t, i]), int(ch[t]), int(round(uv[t, i, 0] * 200)))
            if k not in key:
                key[k] = len(ids); ids.append(k[0]); flat.append(uv[t, i])
            F[t, i] = key[k]
    ids = np.array(ids); N0 = len(V)
    part.v = V[ids]; part.n = np.asarray(n, float)[ids]; part.f = F; part._flat = np.array(flat)
    for q in ('uv', 'prim', 'glow', 'line', '_ao'):
        x = getattr(part, q, None)
        if x is not None and np.ndim(x) > 0 and len(x) == N0:
            setattr(part, q, np.asarray(x)[ids])
    if part.w:
        part.w = {b: np.asarray(x)[ids] for b, x in part.w.items()}
    print(f'  strip {part.name} tris {len(T)} v {N0} -> {len(ids)}  charts {len(np.unique(ch))}')


def slab(f, name, skin, bone, rows=8, lanes=4):
    """把 Puff 的剪影直接铺成网格（不走体素）：左右两条边各排 rows 段、尖角一定落在点上，中间鼓起来。
    叶尖、花瓣尖是真的尖，边是顺的，面数还比体素减面少一半"""
    C = f.poly
    if (C[:, 0] * np.roll(C[:, 1], -1) - np.roll(C[:, 0], -1) * C[:, 1]).sum() < 0:
        C = C[::-1]                                                               # 统一成逆时针：左根 → 右根 → 尖 → 左根
    def turns(C):
        d = np.roll(C, -1, 0) - C
        a = np.arctan2(d[:, 1], d[:, 0])
        return np.abs((a - np.roll(a, 1) + np.pi) % (2 * np.pi) - np.pi)
    low = int(np.argmin(C[:, 1] + 1e-3 * C[:, 0]))
    round_root = turns(C)[low] < .75
    if round_root:                                                                # 根是圆底的：从圆底两边开始，底下切平（反正埋在身子里）
        near = np.where(C[:, 1] < C[:, 1].min() + .05 * np.ptp(C[:, 1]))[0]
        low = near[int(np.argmin(C[near, 0]))]
    C = np.roll(C, -low, 0)                                                       # 从左根开始
    n = len(C); tip = int(np.argmax(C[:, 1])); br = int(np.argmin(C[:, 1] - 1e-3 * C[:, 0]))
    if round_root:
        near = np.where(C[:, 1] < C[:, 1].min() + .05 * np.ptp(C[:, 1]))[0]
        br = int(near[int(np.argmax(C[near, 0]))])
    if br > tip:
        br = 0
    turn = turns(C)

    def side(idx):
        """一条边（从根到尖的点号）→ rows + 1 个点；拐角大的点必须留住"""
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C[idx], axis=0), axis=1))]
        keep = [0] + [j for j in range(1, len(idx) - 1) if turn[idx[j]] > .75] + [len(idx) - 1]
        while len(keep) - 1 > rows:
            keep.pop(1 + int(np.argmin([turn[idx[j]] for j in keep[1:-1]])))
        seg = [1] * (len(keep) - 1)
        while sum(seg) < rows:
            seg[int(np.argmax([(L[b] - L[a_]) / q for a_, b, q in zip(keep, keep[1:], seg)]))] += 1
        t = np.concatenate([np.linspace(L[a_], L[b], q, endpoint=False) for a_, b, q in zip(keep, keep[1:], seg)] + [[L[-1]]])
        return np.stack([np.interp(t, L, C[idx][:, k]) for k in (0, 1)], 1)
    Rt = side(list(range(br, tip + 1)))
    Lt = side([0] + list(range(n - 1, tip - 1, -1)))
    W = {2: (0., .5, 1.), 4: (0., .15, .5, .85, 1.)}[lanes]
    V, uv, key = [], [], {}

    def vert(i, j, up):
        P = Lt[i] * (1 - W[j]) + Rt[i] * W[j]
        rim = j in (0, lanes) or i in (0, rows)
        point = i in (0, rows) and np.linalg.norm(Lt[i] - Rt[i]) < 1e-6
        k = (i, 0 if point else j, 0 if rim else up)
        if k not in key:
            s = float(_sd_poly2d(np.float32([P[0]]), np.float32([P[1]]), C)[0])
            t = min(max(-s / f.puff_w, 0.), 1.)
            z = 0. if rim else up * (f.rim * .6 + (f.half - f.rim * .6) * math.sqrt(1 - (1 - t) ** 2))
            key[k] = len(V); V.append(f.at(P[0], P[1], z))
            uv.append((min(max(P[1] / f.len, 0), 1), .25 + .5 * (P[0] - f.lo[0]) / (f.hi[0] - f.lo[0])))
        return key[k]
    F = []
    for i in range(rows):
        for j in range(lanes):
            for up in (1, -1):
                q = [vert(i, j, up), vert(i, j + 1, up), vert(i + 1, j + 1, up), vert(i + 1, j, up)]
                if j >= lanes // 2:                                               # 对角线从边上往中间斜：根部那一排才不会剩一片平贴的双面三角
                    q = q[1:] + q[:1]
                q = q if up > 0 else [q[0], q[3], q[2], q[1]]
                g = [x for k, x in enumerate(q) if x != q[k - 1]]
                if len(set(g)) >= 3:
                    F += [g] if len(g) == 3 else [[g[0], g[1], g[2]], [g[0], g[2], g[3]]]
    return Part(name, np.array(V), F, skin=skin, bone=bone, uv=np.array(uv))


def kelp_leaf(m, name, at, axis, face, length, width, bone, stalk=.03, sw=.009, col='#4c9f46', dark='#2f7436', edge='#74c05a',
              vein='#24592b', rows=8, lanes=4, bend=-9., cup=.05, thick=.028, lean=.10, notch=False, vein_w=.0055, tint=1):
    """带细柄的叶子（同 _sea37.stalk_leaf 的画法），网格直接铺：尖是尖的、柄是细的。notch = 两边各豁一个口（尾巴尖那片）"""
    L, w, s = float(length), float(width) / 2, float(stalk)
    q = lambda x, y, *k: (x * w + lean * L * max(y, 0) ** 2 * .5, s + y * L, *k)
    if notch:
        body = [q(.42, .03), q(.90, .16), q(1.04, .32), q(1.20, .465, 1), q(.94, .50, 1), q(.80, .66), q(.44, .86), q(.0, 1.06, 1),
                q(-.46, .84), q(-.84, .62), q(-.96, .45, 1), q(-1.22, .415, 1), q(-1.02, .27), q(-.84, .14), q(-.36, .03)]
    else:
        body = [q(.36, .03), q(.84, .19), q(.96, .38), q(.74, .62), q(.34, .85), q(0, 1.06, 1),
                q(-.40, .83), q(-.82, .58), q(-1.0, .34), q(-.80, .15), q(-.32, .03)]
    out = [(-sw, -.012, 1), (sw, -.012, 1), (sw, s * .75)] + body + [(-sw, s * .75)]
    f = Puff(out, at=tuple(at), dir=tuple(axis), face=tuple(face), thick=thick, rim=min(.0085, thick * .32), puff_w=w * .55, bend=bend, cup=cup)
    mid = [q(0, y)[:2] for y in (.0, .3, .6, .92)]
    lays = [f.half_tint(dark, [(0, -.02), (0, s)] + mid[1:], sign=tint, alpha=.75), f.edge(edge, .0075, alpha=.85),
            f.line(vein, [(0, -.01), (0, s * .6)] + mid, vein_w, taper=False)]
    return m.add(slab(f, name, Skin(col, *lays), bone, rows=rows, lanes=lanes))
