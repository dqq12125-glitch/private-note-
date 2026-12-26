# 第 mon-35 批自用的小工具（下划线开头，all.js 不会把它当怪兽）：
#   barrel(色, [多边形…], zc, R)      绕着身子（横桶）铺开的色块：点写成（前后 y, 从背脊正中往两边走多远 s），s 正 = 它的左边
#   leaf(剪影点, 长, 宽)              把「长几成、宽几成」的剪影换成真尺寸
#   card(m, Puff, 名字, Skin, 骨头)   照 Puff 的剪影直接铺三角形：边沿正好走在剪影上，不经过体素，圆裂片、火舌、毛尖都是干净的；
#                                     two=True 正反两面各画各的（耳朵）；默认正反共用一份贴图，省一半
#   own_eyes(m, 头, …, draw=)         眼睛和压在眼睛上的眉毛画在同一块贴片上（分两块会互相穿来穿去）
#   flame_core(色, 中心, 剪影, 几面)   圆火苗上从四面八方看都有的黄芯
import math
import numpy as np
from kit.base import F32, Part, rgb, smoothstep, unit
from kit.paint import _sd_poly2d
from kit.puff import smooth_poly


def barrel(col, polys, zc, R, prim=None, soft=.0028, edge=None, x0=0.):
    """从背脊往两边绕下去的色块：贴着身子的弧面走，跨过背脊、绕到肚子边都不拉长。edge=(色, 宽) 描一道边"""
    Q = [np.asarray(smooth_poly(p), float) for p in polys]
    c0 = rgb(col); c1 = rgb(edge[0]) if edge else None

    def layer(ctx, cur):
        P = ctx.pos
        s = np.arctan2(P[:, 0] - x0, P[:, 2] - zc) * R
        d = np.full(len(P), 9., F32)
        for q in Q:
            d = np.minimum(d, _sd_poly2d(P[:, 1].astype(F32), s.astype(F32), q))
        ok = np.ones(len(P)) if prim is None else np.isin(ctx.prim, list(prim)).astype(float)
        out = cur
        if edge:
            a = smoothstep(soft, -soft, d - edge[1]) * ok
            out = out + (c1 - out) * a[:, None]
        a = smoothstep(soft, -soft, d) * ok
        return out + (c0 - out) * a[:, None]
    return layer


def leaf(pts, L, W):
    return [(p[1] * W, p[0] * L) + tuple(p[2:]) for p in pts]


def _thin(P, tol):
    """闭合折线抽稀：离原线不超过 tol"""
    keep = [0, int(np.argmax(np.linalg.norm(P - P[0], axis=1)))]
    todo = [(keep[0], keep[1]), (keep[1], len(P))]
    Q = np.vstack([P, P[:1]])
    while todo:
        a, b = todo.pop()
        if b - a < 2:
            continue
        e = Q[b] - Q[a]; w = Q[a + 1:b] - Q[a]
        L = np.hypot(*e)
        d = np.abs(e[0] * w[:, 1] - e[1] * w[:, 0]) / L if L > 1e-9 else np.hypot(w[:, 0], w[:, 1])
        i = int(np.argmax(d))
        if d[i] > tol:
            k = a + 1 + i
            keep.append(k); todo += [(a, k), (k, b)]
    return P[sorted(set(keep))]


def card(m, q, name, skin, bone, tol=.0016, inner=.035, both=False, two=False, dense=1., line=1., glow=None, loose=False,
         lip=.007, add=True):
    """q 是 Puff（剪影、厚度、弯、兜都听它的）。最外一圈在剪影上、法线朝外（描边撑得开）；往里 lip 再来一圈、法线朝正面，
    这样轮廓光只照在描边底下那一细条，叶子边不会白一圈。lip=0 省掉里圈（自己发光的火用）"""
    from mathutils import Vector
    from mathutils.geometry import delaunay_2d_cdt
    B = _thin(np.asarray(q.poly, float), tol)
    n = len(B)
    area = np.sum(B[:, 0] * np.roll(B[:, 1], -1) - np.roll(B[:, 0], -1) * B[:, 1])
    if area < 0:
        B = B[::-1]                                                     # 剪影一律逆时针
    e = np.roll(B, -1, 0) - B; e /= np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9)
    nin = np.stack([-e[:, 1], e[:, 0]], 1)                              # 每条边朝里的方向
    bis = nin + np.roll(nin, 1, 0); bl = np.maximum(np.linalg.norm(bis, axis=1, keepdims=True), 1e-6)
    bis /= bl
    I = B + bis * np.minimum(lip / np.maximum(bl / 2, .3), lip * 2.4) if lip else B
    lo, hi = B.min(0), B.max(0)
    G, j, y = [], 0, lo[1] + inner * .5
    while y < hi[1]:
        for x in np.arange(lo[0] + inner * (.25 if j % 2 else .75), hi[0], inner):
            G.append((x, y))
        y += inner * .87; j += 1
    G = np.array(G) if G else np.zeros((0, 2))
    if len(G):
        G = G[_sd_poly2d(G[:, 0].astype(F32), G[:, 1].astype(F32), q.poly) < -max(inner * .42, lip * 1.8)]
    vs, _, fs, _, _, _ = delaunay_2d_cdt([Vector(p) for p in np.vstack([I, G])], [(i, (i + 1) % n) for i in range(n)], [], 1, 1e-7)
    P = np.array([tuple(v) for v in vs]); T = np.array([list(f) for f in fs], int)
    ar = (P[T[:, 1], 0] - P[T[:, 0], 0]) * (P[T[:, 2], 1] - P[T[:, 0], 1]) - (P[T[:, 1], 1] - P[T[:, 0], 1]) * (P[T[:, 2], 0] - P[T[:, 0], 0])
    T = np.where((ar < 0)[:, None], T[:, ::-1], T)                      # 正面看逆时针
    N = len(P)
    d = np.maximum(-_sd_poly2d(P[:, 0].astype(F32), P[:, 1].astype(F32), q.poly), 0)
    t = np.clip(d / q.puff_w, 0, 1)
    h = np.where(d < 2e-4, 0., q.rim + (q.half - q.rim) * np.sqrt(1 - (1 - t) ** 2))
    X2 = np.vstack([P, P]); Z = np.r_[h, -h]
    F = [T, T[:, ::-1] + N]
    if lip and N == n + len(G):                                         # 外圈 + 两条细边
        k = 2 * N; i0 = np.arange(n); i1 = (i0 + 1) % n
        X2 = np.vstack([X2, B]); Z = np.r_[Z, np.zeros(n)]
        F += [np.stack([k + i0, k + i1, i1], 1), np.stack([k + i0, i1, i0], 1),
              np.stack([k + i1, k + i0, N + i0], 1), np.stack([k + i1, N + i0, N + i1], 1)]
        face_tris = 2 * len(T)
    else:
        k, face_tris = None, None
    F = np.vstack(F)
    V = np.array([q.at(x, y, z) for (x, y), z in zip(X2, Z)])
    cr = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    nr = np.zeros_like(V)
    if k is not None:
        for c in range(3):
            np.add.at(nr, F[:face_tris, c], cr[:face_tris])
        out = np.array([q.at(x, y, 0) for x, y in B - bis * .004]) - V[k:]
        nr = unit(nr + 1e-12); nr[k:] = unit(out)
        nr[:n] = unit(nr[:n] + .30 * nr[k:]); nr[N:N + n] = unit(nr[N:N + n] + .30 * nr[k:])
    else:
        for c in range(3):
            np.add.at(nr, F[:, c], cr)
        out = np.zeros_like(V); r_ = h < 1e-9
        o2 = unit(nr[:N] + nr[N:] + 1e-12); out[:N][r_] = o2[r_]; out[N:][r_] = o2[r_]
        nr = unit(unit(nr + 1e-12) + .45 * out)
    uv = np.stack([np.clip(X2[:, 1] / max(q.len, 1e-6), 0, 1), .25 + .5 * (X2[:, 0] - lo[0]) / (hi[0] - lo[0])], 1)
    p = Part(name, V, F, skin, bone=bone, n=nr, uv=uv, dense=dense, line=line, glow=glow, loose=loose)
    fl = X2.copy()
    if two:
        off = hi[0] + .008
        fl[N:2 * N, 0] = 2 * off - fl[N:2 * N, 0]
        if k is not None:                                               # 背面那条细边的贴图也跟着背面走：外圈的点再抄一份
            q_ = len(V)
            V2, n2, uv2 = V[k:], nr[k:], uv[k:]
            p.v = np.vstack([V, V2]); p.n = np.vstack([nr, n2]); p.uv = np.vstack([uv, uv2])
            f_ = F.copy(); tail = f_[-2 * n:]; tail[tail >= k] += n; p.f = f_
            ex = B.copy(); ex[:, 0] = 2 * off - ex[:, 0]
            fl = np.vstack([fl, ex])
    p._flat = fl
    if add:
        m.add(p)
        if both:
            r = p.mirrored(); r._flat = p._flat * np.array([-1., 1.]); m.add(r)
    return p


def flame_core(col, c, poly, yaws=(0, 90, 180, 270), prim=None, cut=.35, soft=.003):
    """黄芯：从几个方向各投一块火苗形状（dir 是水平的，写转角：0 = 正前方 -Y，90 = +X），每面只画朝着自己的那一片"""
    from kit.paint import patch
    lay = [patch(col, shape='front', c=c, dir=(math.sin(math.radians(a)), -math.cos(math.radians(a)), 0),
                 poly=smooth_poly(poly), depth=None, back_cut=cut, soft=soft, prim=prim) for a in yaws]

    def layer(ctx, cur):
        for f in lay:
            cur = f(ctx, cur)
        return cur
    return layer


def eye_art(cv, s, rx, ry, *, sclera='#ffffff', ink='#35221c', iris=None, ir=(.03, .033), pupil='#241410', pr=(.018, .02), look=(0, 0),
            low=None, hl=((-.35, .38, .34, .30), (.42, -.30, .14, .12)), rim=.0065, lid=None, lid_w=.0, lid_run=(-1.1, 1.1), lines=(), under=()):
    """画一只眼睛，单位是米，原点在眼睛中心，x 正 = 往外眼角；高光的左右不跟着翻（光从同一边来）。
    lid=(中线上多高, 斜多少)：这条线以上切掉；lines=[(点, 粗[, 收尖])]：眉毛、眼皮线，盖在最上面；under：眼白下面先画的（浅眼圈）"""
    for col, sd in ((c, cv.sd_ellipse(*e)) for c, e in under):
        cv.fill(sd, col)
    eye = cv.sd_ellipse(0, 0, rx, ry)
    if lid:
        eye = np.maximum(eye, cv.y - (lid[0] + lid[1] * cv.x))
    cv.fill(eye, sclera)
    cv.push_clip(eye)
    lx, ly = look
    if iris:
        cv.fill(cv.sd_ellipse(lx, ly, *ir), iris)
    if low:
        cv.fill(cv.sd_ellipse(lx, ly - ir[1] * .52, ir[0] * .72, ir[1] * .40), low, soft=.0025)
    if pupil:
        cv.fill(cv.sd_ellipse(lx, ly + pr[1] * .08, *pr), pupil)
    if ink and iris:
        cv.stroke(cv.sd_ellipse(lx, ly, *ir), ink, width=.003)
    for hx, hy, a, b in hl:
        cv.fill(cv.sd_ellipse(lx + s * hx * ir[0], ly + hy * ir[1], a * ir[0], b * ir[1]), '#ffffff')
    cv.pop_clip()
    if rim:
        cv.stroke(eye, ink, width=rim)
    if lid and lid_w:
        X = np.linspace(lid_run[0] * rx, lid_run[1] * rx, 5)
        cv.stroke_curve([(x, lid[0] + lid[1] * x) for x in X], ink, w0=lid_w, taper=.45)
    for ln in lines:
        cv.stroke_curve(ln[0], ink, w0=ln[1], taper=ln[2] if len(ln) > 2 else .45)


def own_eyes(m, surface, at, gap, size, draw, up=0., out=0., n=6, offset=.0058, dense=2.7, tex=144, glow=.35, bone='head', tilt=0.):
    """换掉 face() 做的两只眼睛：贴片放大到 size、往上挪 up、往外挪 out，剪成椭圆，draw(画布, 哪边) 用米画。眨眼、挨打的眼皮照旧"""
    from kit.face import VectorCanvas, project_patch
    m.parts = [p for p in m.parts if p.name not in ('eye.L', 'eye.R')]
    w, h = size
    for s, nm in ((1, 'eye.L'), (-1, 'eye.R')):
        cv = VectorCanvas(tex, int(round(tex * h / w)), aa=9)
        cv.x = cv.x * F32(s * w / 2) + F32(out); cv.y = cv.y * F32(h / 2) + F32(up); cv.px = F32(max(w / cv.sw, h / cv.sh))
        draw(cv, s)
        p = project_patch(surface, np.asarray(at, float) + (s * (gap + out), 0, up), size=size, nx=n, ny=n, offset=offset,
                          disc=True, img=cv.render(), name=nm, bone=bone, glow=glow, dense=dense, tilt=s * tilt)
        m.add(p)
