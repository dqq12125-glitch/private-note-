# 回声岛 · 衣服的分层：一件压着另一件的地方，底下那件贴着边画一道线、往下落一道影子（烤贴图的最后一步，人物用）
# 每个贴图像素打两条光线：沿法线看有没有被别的零件盖住（盖住的边上描一道线），朝「前上方」看有没有东西挡着光（挡着的画影子）
import math
import numpy as np
from .art import gauss, sst

F32 = np.float32
LIGHT = (.10, -.52, .85)                              # 朝光的方向（建模坐标：x 右、-y 前、z 上）
HAIR = ('hair', 'side', 'lock', 'pony', 'tail', 'braid', 'fringe', 'scalp', 'bang', 'bun', 'back', 'tip')
NOINK = ('face', 'jaw', 'brow', 'neckhole', 'eye', 'glasses', 'temple', 'bridge')


def _mx(a, r):
    """半径 r 里最大的"""
    o = a.copy(); n = int(np.ceil(r))
    for dy in range(-n, n + 1):
        for dx in range(-n, n + 1):
            if (dx or dy) and dx * dx + dy * dy <= r * r + .5: o = np.maximum(o, np.roll(np.roll(a, dy, 0), dx, 1))
    return o


def _kind(n):
    n = n.lower()
    if n.startswith(NOINK) or n == 'ear' or n.startswith('ear_'): return 2
    return 1 if n.startswith(HAIR) else 0


def layers(px, dens, ink=2.0, band=4.5, cover=15.0, cast=32.0, skin=None, zarm=None, dark=(.68, .68, .77), warm=(.90, .75, .69)):
    """px：1 个原画像素在建模坐标里多长；dens：1 个原画像素 = 几个贴图像素；skin：皮肤色（影子用暖一点的颜色）"""
    def post(buf, parts_prep, ys, xs, pi, P, N):
        from mathutils.bvhtree import BVHTree
        from mathutils import Vector
        S = buf.shape[0]; V, F, own, b = [], [], [], 0
        for i, q in enumerate(parts_prep): V.append(q['v']); F.append(q['tris'] + b); own.append(np.full(len(q['tris']), i)); b += len(q['v'])
        own = np.concatenate(own); T = BVHTree.FromPolygons(np.concatenate(V).tolist(), np.concatenate(F).tolist(), all_triangles=True); kind = np.array([_kind(q['part'].name) for q in parts_prep])
        arm = np.array([getattr(q['part'], 'wmode', '') in ('arm', 'hand', 'sleeve') for q in parts_prep]); name = [q['part'].name.lower() for q in parts_prep]; neck = np.array([n.startswith('neck') and 'band' not in n for n in name]); shirt = np.array([n.startswith('shirt') and 'collar' not in n for n in name])
        bare = np.array([n.rsplit('_r', 1)[0] in ('arm', 'hand') for n in name])     # 露出来的小臂接着手：同一块皮肤，接缝那儿不画线、不压影子
        tip = np.array([n.startswith('tip') for n in name]); under = np.array([n.startswith(('hair_back', 'scalp')) for n in name])
        leg = np.array([getattr(q['part'], 'wmode', '') in ('pants', 'foot') for q in parts_prep]); nm = np.array([q['part'].name.rsplit('_r', 1)[0] for q in parts_prep])
        s = np.where((ys % 2 == 0) & (xs % 2 == 0))[0]; s = s[kind[pi[s]] != 2] if False else s
        Pn, Nn, me = P[s].astype(float), N[s].astype(float), pi[s]; L = np.asarray(LIGHT, float); L /= np.linalg.norm(L); Lv = Vector(L)
        cov, sh = np.zeros(len(s), F32), np.zeros(len(s), F32); O1, O2 = Pn + Nn * px * .5, Pn + Nn * px * 1.4 + L * px * .4; dc, ds = cover * px, cast * px; rc = T.ray_cast
        fw = np.clip((Nn @ L + .02) / .30, 0, 1); facing = fw > 0
        for j in range(len(s)):
            m = me[j]
            if kind[m] != 2:
                h = rc(O1[j], Nn[j], dc)
                if h[2] is not None:
                    o = own[h[2]]                                                  # 胳膊和身子会动、头发和头发、脖子和里面那件（那件领口的皮肤是画上去的）：不画线
                    if o != m and not (bare[o] and bare[m]) and (arm[o] == arm[m] or (zarm is not None and Pn[j, 2] > zarm)) and not (kind[m] == 1 and kind[o] == 1) and not (neck[m] and shirt[o]) and not (shirt[m] and neck[o]) and not (leg[m] and leg[o] and nm[m] == nm[o]): cov[j] = min(1.0, (dc - h[3]) / (dc * .5))          # 贴着的 = 1，慢慢离开的地方一点点变 0（不画线）
            if facing[j]:
                h = rc(O2[j], Lv, ds)
                if h[2] is not None and not (tip[own[h[2]]] and h[3] > 9 * px):
                    o = own[h[2]]
                    if arm[o] == arm[m] and not (bare[o] and bare[m]) and not (kind[m] == 1 and kind[o] == 1 and not under[m] and not (tip[o] and not tip[m])) and not (neck[m] and kind[o] == 2) and not (leg[m] and leg[o] and nm[m] == nm[o]):
                        if o != m: sh[j] = fw[j]
        H = S // 2; a = np.zeros((H, H), F32); w = np.zeros((H, H), F32); c = np.zeros((H, H), F32); y, x = ys[s] // 2, xs[s] // 2; a[y, x] = sh; c[y, x] = cov; w[y, x] = 1
        up = lambda m: np.repeat(np.repeat(m, 2, 0), 2, 1)
        nb = lambda m, r: gauss(m, r) / np.maximum(gauss(w, r), 1e-3)
        A = up(sst(.38, .62, nb(a, 1.5)) * sst(.16, .34, nb(a, 5))); r = ink * dens; c1 = np.minimum(nb(c, .6), 1); C0 = up(sst(.4, .6, c1)); C = np.clip(up(sst(.30, .62, _mx(c1, r * .62) - c1)), 0, 1)
        rb = band * dens; B_ = up(sst(.09, .20, gauss(c, rb * .7))) * (1 - C0); A = np.maximum(A, B_)                    # 上面那件的边外面再压一条影子（一件压着一件才看得出来）
        A, C = gauss(A, .8), gauss(C, .7); A, C = A[ys, xs], C[ys, xs]; col = buf[ys, xs]; k = kind[pi]; cl = np.array([bool(getattr(q['part'], 'clean', False)) for q in parts_prep])[pi]      # clean：影子和线已经自己画好的零件
        face = (k == 2) | cl; A = np.where(face, A * 0, A); C = np.where(face, 0, C)
        isk = np.zeros(len(ys), F32) if skin is None else np.exp(-(np.linalg.norm(col / np.maximum(col.mean(-1, keepdims=True), .05) - np.asarray(skin) / np.mean(skin), axis=-1) / .10) ** 2) * (col.mean(-1) > .55) * np.array([n.startswith(('neck', 'hand', 'arm', 'ear', 'scalp', 'skull', 'face', 'shirt', 'leg', 'foot', 'bare')) and 'band' not in n and 'collar' not in n for n in name], F32)[pi]
        li = np.clip((col.mean(-1) - .42) / .25, 0, 1)[:, None]; M = (np.asarray(dark, F32) * (1 - li) + np.asarray((.80, .765, .73), F32) * li) * (1 - isk[:, None]) + np.asarray(warm, F32) * isk[:, None]
        col = col * (1 - A[:, None] * (1 - M)); line = np.clip(col * .34 + np.asarray([.05, .025, .03]), 0, 1); buf[ys, xs] = col * (1 - C[:, None] * .92) + line * C[:, None] * .92
        return {'cover': float(cov.mean()), 'shadow': float(sh.mean())}
    return post
