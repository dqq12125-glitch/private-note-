# 第 mon-68 批返工用的私有小工具（下划线开头，all.js 不会把它当怪兽；_mon68.py 不动，这里只补它没有的）：
#   cat_ear(m, 名, 根, 尖的方向, 正面朝向, …)   一只完整的三角耳：正面往里凹、涂粉，背面是一整个鼓出来的圆锥，尖是圆的，从哪边看都有宽度
#   shut_eyes(m, 头, 眼睛中心, 眼距, 半宽半高)   眨眼、挨打、晕倒的眼皮重做：比睁着的眼睛大一圈，边上不露黑白圈；brow= 眉毛照画在上面
#   cloth_ring(名, 圈…)                         一整块软布围脖：每个角度自己给上沿、下沿、半径，表面压出斜褶子
#   lens_flap(名, 剪影, …)                      一片软的厚耳朵（剪影自己画，能弯），两面圆鼓
import math
import numpy as np
from kit.base import F32, Part, Skin, catmull, rgb, smoothstep, unit


def grid_normals(V, F):
    """面积加权的顶点法线（F 可以是三角或四边）"""
    V = np.asarray(V, float)
    T = np.array([f[:3] for f in F] + [(f[0], f[2], f[3]) for f in F if len(f) == 4], int)
    cr = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    N = np.zeros_like(V)
    for c in range(3):
        np.add.at(N, T[:, c], cr)
    return unit(N + 1e-14)


def outward(V, F):
    """整块的朝向：体积算出来是负的就全翻过来"""
    T = np.array([f[:3] for f in F] + [(f[0], f[2], f[3]) for f in F if len(f) == 4], int)
    q = V - V.mean(0)
    vol = np.einsum('ij,ij->i', q[T[:, 0]], np.cross(q[T[:, 1]], q[T[:, 2]])).sum()
    return F if vol > 0 else [list(f)[::-1] for f in F]


def cat_ear(m, name, at, dir, face, L, w, depth, cup=.018, prof=((0, 1.), (.3, .97), (.55, .74), (.78, .44), (.93, .20), (1., .085)),
            skin_col='#f29e30', pink='#e8877a', pink_d='#c9645c', inner=(.10, .84, .66), lean=0., n=8, back=4, front=5, dense=.9, both=True,
            shade=None, foot=(0., .35), poly=None):
    """根在 at（埋进头里），沿 dir 长 L，半宽 w，背面鼓出 depth；prof = [(走到几成, 几成宽)]。inner = (粉色从几成起, 到几成止, 占几成宽)；
    foot = (耳根往脑袋中间收多少, 收到几成为止)：外侧的下角埋进头里，不会悬在外面；
    poly = 粉色自己画（横 -1..1 占半宽几成、+ 是外侧；竖 0..1 走到几成；第三个数 1 = 尖角）"""
    o = np.asarray(at, float); Y = unit(dir); Z = np.asarray(face, float); Z = unit(Z - Y * (Z @ Y)); X = np.cross(Y, Z)
    pt = np.array([p[0] for p in prof]); pw = np.array([p[1] for p in prof])
    ts = np.linspace(0, 1, n) ** .92
    C = catmull(np.c_[pt, pw], 200)
    wid = lambda t: np.interp(t, C[:, 0], C[:, 1])
    mid = lambda t: lean * t ** 1.5 - foot[0] * np.clip(1 - t / foot[1], 0, 1) ** 1.6
    V, UV = [], []
    ff = np.linspace(-1, 1, front + 2)[1:-1] * .97
    bb = np.linspace(0, math.pi, back + 2)[1:-1]
    for t in ts:
        k = float(wid(t)); ww = w * k; dd = depth * k ** .9; cc = cup * k * (1 - .5 * t)
        cx = float(mid(t))
        row = [(-ww, 0.)] + [(ww * q, -cc * (1 - (q / .97) ** 4) + .004 * k) for q in ff] + [(ww, 0.)] + [(ww * math.cos(a), -dd * math.sin(a)) for a in bb]
        for j, (x, z) in enumerate(row):
            V.append(o + X * (x + cx) + Y * (t * L) + Z * z); UV.append((t, j / len(row)))
    M = front + 2 + back
    V.append(o + X * lean + Y * (L + w * pw[-1] * .55) - Z * depth * pw[-1] * .4); UV.append((1., .5))
    F = [[i * M + j, i * M + (j + 1) % M, (i + 1) * M + (j + 1) % M, (i + 1) * M + j] for i in range(n - 1) for j in range(M)]
    top = len(V) - 1
    F += [[(n - 1) * M + j, (n - 1) * M + (j + 1) % M, top] for j in range(M)]
    F.append(list(range(M))[::-1])
    V = np.array(V)
    F = outward(V, F)
    N = grid_normals(V, F)
    p1, p0 = rgb(pink), rgb(pink_d)
    if poly is not None:
        from kit.paint import _sd_poly2d
        from kit.puff import smooth_poly
        Q = smooth_poly([(a[0], a[1] * L / w) + tuple(a[2:]) for a in poly])

    def paint(ctx, cur):
        q = ctx.pos - o; x, y, z = q @ X, (q @ Y) / L, q @ Z
        k = np.maximum(wid(np.clip(y, 0, 1)), 1e-3); u = (x - mid(np.clip(y, 0, 1))) / (w * k)
        ok = (z > -(cup + depth * .5) * k * .72)
        d = np.maximum(np.abs(u) - inner[2], np.maximum((inner[0] - y) * 2.2, (y - inner[1]) * 2.2)) * w * k
        if poly is not None:
            d = _sd_poly2d(u.astype(F32), (y * L / w).astype(F32), Q) * w * k
        a = smoothstep(.003, -.003, d) * ok
        d2 = np.maximum(d, (u + inner[2] * .38) * -1 * w * k)                 # 靠脑袋中线那条深一点，照原画
        b = smoothstep(.003, -.003, d2) * ok
        cur = cur + (p0 - cur) * a[:, None]
        return cur + (p1 - cur) * b[:, None]
    sk = Skin(skin_col, *([shade] if shade else []), paint)
    p = Part(name, V, F, sk, bone=name, n=N, uv=np.array(UV), dense=dense)
    m.bone(name, 'head', tuple(o + Y * L * .25), tuple(o + Y * L), both=both)
    m.add(p, both=both)
    return p


def shut_eyes(m, surface, at, gap, half, up=0., out=0., ink='#3a2520', extra=None, offset=.0092, w=None, skin_col='#f5f2e6', tex=112, dense=2.0,
              drop_face=True, slant=0.):
    """眨眼 lid.*、挨打 prop.hit、晕倒 prop.faint 三样重做。half = 盖得住的半宽、半高（米）；边上收下去那一圈另外往外放。
    extra(cv, 哪边)：眉毛之类，和睁眼时画得一样，画在眼皮上（单位米，原点 = 眼睛中心，x 正 = 往外眼角）"""
    from kit.face import VectorCanvas, _build_popout_patch, _safe_tuck_len, _tuck_into_bone
    gone = ('lid.', 'face_hit', 'face_faint')
    m.parts = [p for p in m.parts if not p.name.startswith(gone)]
    hw, hh = half[0] / .88, half[1] / .88
    lw = w or half[1] * .20
    at = np.asarray(at, float)

    def painter(kind, s):
        def fn(bg, avg, _light):
            cv = VectorCanvas(tex, tex, aa=9)
            arr = np.asarray(bg, F32)
            yi = np.clip(np.linspace(0, arr.shape[0] - 1, cv.sh).astype(int), 0, arr.shape[0] - 1)
            xi = np.clip(np.linspace(0, arr.shape[1] - 1, cv.sw).astype(int), 0, arr.shape[1] - 1)
            cv.rgb_pm[:] = arr[yi[:, None], xi[None, :]]; cv.a[:] = F32(1.)
            cv.x = cv.x * F32(s * hw) + F32(out); cv.y = cv.y * F32(hh) + F32(up); cv.px = F32(max(2 * hw / cv.sw, 2 * hh / cv.sh))
            a, b = half[0] * .74, half[1] * .62
            if kind == 'lid':
                P = [(-a, b * .02), (-a * .5, -b * .28), (0, -b * .38), (a * .5, -b * .28), (a, b * .02)]
                cv.stroke_curve([(x, y + slant * x) for x, y in P], ink, w0=lw, taper=.35)
            elif kind == 'hit':
                cv.stroke_curve([(a * .82, b * .80), (a * .05, b * .28), (-a * .78, 0), (a * .05, -b * .28), (a * .82, -b * .80)], ink, w0=lw * 1.05, taper=.30)
            else:
                ts = np.linspace(0, 3.4 * math.pi, 56); rs = .08 + .92 * ts / ts[-1]
                cv.stroke_curve([(a * .88 * r * math.cos(t), b * .98 * r * math.sin(t)) for t, r in zip(ts, rs)], ink, w0=lw * .72, smooth=False, samples=60)
            if extra:
                extra(cv, s)
            return cv.render()
        return fn

    def make(kind, s, name, bone):
        return _build_popout_patch(surface, at + (s * (gap + out), 0, up), (2 * hw, 2 * hh), unit((0., -1., 0.)), 0., offset, 0.,
                                   painter(kind, s), name=name, bone_name=bone, skin_col=skin_col, tex_size=tex)
    for s, k in ((1, 'L'), (-1, 'R')):
        p, P0, N0 = make('lid', s, 'lid.' + k, 'lid.' + k)
        Ln = _safe_tuck_len(surface, [p], P0, N0, min_len=.036)
        H = P0 - N0 * Ln
        m.bone('lid.' + k, 'head', H, P0); _tuck_into_bone([p], H, P0); p.dense = dense; m.add(p)
    for kind, nm, bone in (('hit', 'face_hit', 'prop.hit'), ('faint', 'face_faint', 'prop.faint')):
        got = [make(kind, s, f'{nm}.{k}', bone) for s, k in ((1, 'L'), (-1, 'R'))]
        ps = [g[0] for g in got]
        T = np.mean([g[1] for g in got], 0); Nn = unit(np.mean([g[2] for g in got], 0))
        Ln = _safe_tuck_len(surface, ps, T, Nn, min_len=.040)
        H = T - Nn * Ln
        m.bone(bone, 'head', H, T); _tuck_into_bone(ps, H, T)
        for p in ps:
            p.dense = dense; m.add(p)


def cloth_ring(name, ctr, top, bot, rad, skin, weight, nA=28, rows=5, thick=.018, fold=None, dense=.8):
    """围一整圈的软布（围巾、领巾）：a = 角度（弧度，0 正前方，正 = +X），top(a)、bot(a) 上下沿的高，rad(a, s) → (半径 x, 半径 y)，s 从上沿 0 到下沿 1；
    fold(a, s) 是褶子往外鼓多少。上下沿往里卷一圈，不露薄边"""
    cx, cy = ctr
    A = np.linspace(-math.pi, math.pi, nA, endpoint=False)
    S = np.linspace(0, 1, rows)
    G = []
    for a in A:
        out = np.array([math.sin(a), -math.cos(a), 0.])
        zt, zb = top(a), bot(a)
        col = []
        for s in S:
            rx, ry = rad(a, s); f = fold(a, s) if fold else 0.
            e = f - thick * .35 * (abs(2 * s - 1) ** 4)
            col.append(np.array([cx + (rx + e) * math.sin(a), cy - (ry + e) * math.cos(a), zt + (zb - zt) * s]))
        rx, ry = rad(a, 1.); q = np.array([cx + (rx - thick) * math.sin(a), cy - (ry - thick) * math.cos(a), zb + thick * .5])
        rx, ry = rad(a, 0.); r = np.array([cx + (rx - thick) * math.sin(a), cy - (ry - thick) * math.cos(a), zt - thick * .5])
        G.append(col + [q, r])
    M = rows + 2
    V = np.array(G).reshape(-1, 3)
    F = [[i * M + j, i * M + (j + 1) % M, ((i + 1) % nA) * M + (j + 1) % M, ((i + 1) % nA) * M + j] for i in range(nA) for j in range(M)]
    q = F[(nA // 2) * M + 1]
    if np.cross(V[q[1]] - V[q[0]], V[q[2]] - V[q[0]])[1] > 0:
        F = [f[::-1] for f in F]
    N = grid_normals(V, F)
    W = {}
    for i, z in enumerate(V[:, 2]):
        for b, w in weight(z).items():
            W.setdefault(b, np.zeros(len(V)))[i] = w
    uv = np.array([(j / M, i / nA) for i in range(nA) for j in range(M)])
    return Part(name, V, F, skin, bone=next(iter(W)), w=W, n=N, uv=uv, dense=dense)


def lens_flap(name, spine, half_w, half_t, faces, skin, bone, seg=10, n=9, power=.8, dense=.7, tip=.35):
    """一片软的厚耳朵：spine 是中线（根 → 尖），half_w / half_t 沿路的半宽、半厚，faces 沿路的正面朝向（可以慢慢转，折下来就靠它）。
    截面是两头圆的扁片；两头都收成圆弧，不留平顶"""
    k = np.linspace(0, 1, n)
    P = catmull(np.asarray(spine, float), n)
    W = np.interp(k, np.linspace(0, 1, 60), catmull(np.c_[np.linspace(0, 1, len(half_w)), half_w], 60)[:, 1])
    T_ = np.interp(k, np.linspace(0, 1, len(half_t)), half_t)
    Fc = catmull(np.asarray(faces, float), n)
    T = unit(np.gradient(P, axis=0))
    rings = [(P[0] - T[0] * W[0] * tip * .8, .55, 0)] + [(P[i], 1., i) for i in range(n)] + \
        [(P[-1] + T[-1] * W[-1] * tip * .75, .72, n - 1), (P[-1] + T[-1] * W[-1] * tip * 1.2, .34, n - 1)]
    V, UV = [], []
    for i_, (p, s_, i) in enumerate(rings):
        f = unit(Fc[i] - T[i] * (Fc[i] @ T[i])); s = np.cross(T[i], f)
        for j in range(seg):
            b = 2 * math.pi * j / seg; c, d = math.cos(b), math.sin(b)
            V.append(p + s * math.copysign(abs(c) ** power, c) * W[i] * s_ + f * d * T_[i] * s_ ** .6)
            UV.append((i_ / (len(rings) - 1), j / seg))
    K = len(rings)
    F = [[i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j] for i in range(K - 1) for j in range(seg)]
    F.append(list(range(seg))[::-1]); F.append(list(range((K - 1) * seg, K * seg)))
    V = np.array(V); F = outward(V, F)
    return Part(name, V, F, skin, bone=bone, n=grid_normals(V, F), uv=np.array(UV), dense=dense)


def tuck_rim(m, names=('eye.L', 'eye.R'), d=.0075):
    """贴片最外一圈收进皮里：从斜后方看脑袋的边，就看不到贴片悬着的背面"""
    for p in m.parts:
        if p.name not in names:
            continue
        cnt = {}
        for f in p.f:
            for a, b in zip(f, list(f[1:]) + [f[0]]):
                k = (min(a, b), max(a, b)); cnt[k] = cnt.get(k, 0) + 1
        rim = sorted({i for k, c in cnt.items() if c == 1 for i in k})
        V = np.array(p.v, float); V[rim] -= np.asarray(p.n, float)[rim] * d
        p.v = V


# ---------- 石头将军的硬零件：正面平平整整、边上斜切一刀（点少：每个角只要两三个点，自己带摊平的贴图坐标） ----------
def frame3(out, up=(0, 0, 1)):
    """贴一块板用的三根轴：(往右, 往上, 往外)，站在外面看"""
    o = unit(np.asarray(out, float)); u = np.asarray(up, float); u = unit(u - o * (o @ u))
    return np.cross(u, o), u, o


def _pt(at, fr, x, y, d=0.):
    return np.asarray(at, float) + fr[0] * x + fr[1] * y + fr[2] * d


def add_hard(m, p, both=False):
    """放进怪兽；both=True 时右边那块连摊平的贴图坐标一起翻过去"""
    m.add(p)
    if both:
        q = p.mirrored(); q._flat = p._flat; m.add(q)


def poly_plate(name, poly, at, out, up, depth, skin, bone, inset=.82, back=1., bend=(0., 0.), dome=0., dense=.62, lip=.35, deep=None):
    """一块多边形石板：poly 是正面的角（右, 上；逆时针），正面缩到 inset 是平的，边上斜切，再往里收 depth（deep = 往里插多深，边上悬空的板要插深一点，不然侧面看得见空心）。bend = 左右、上下往里弯多少"""
    fr = frame3(out, up); r, u, o = fr
    Q = np.asarray(poly, float); n = len(Q)
    if .5 * np.sum(Q[:, 0] * np.roll(Q[:, 1], -1) - Q[:, 1] * np.roll(Q[:, 0], -1)) < 0:
        Q = Q[::-1]
    c0 = Q.mean(0); rad = np.array([unit(q - c0) for q in Q])
    fall = lambda q: -(bend[0] * q[0] ** 2 + bend[1] * q[1] ** 2)
    V, N, UV, FL = [], [], [], []
    A = c0 + (Q - c0) * inset
    bev = np.linalg.norm(Q - A, axis=1)
    for k, (P, d, xt) in enumerate(((A, depth, 0.), (Q, depth * lip, 1.), (c0 + (Q - c0) * back, -(deep or depth), 2.))):
        for j in range(n):
            q = P[j]
            V.append(_pt(at, fr, q[0], q[1], d + fall(q)))
            rr = r * rad[j, 0] + u * rad[j, 1]
            N.append(unit(o + r * 2 * bend[0] * q[0] + u * 2 * bend[1] * q[1]) if k == 0 else unit(o * .35 + rr) if k == 1 else rr)
            UV.append((k / 2, j / n))
            FL.append(P[j] if k == 0 else A[j] + rad[j] * (math.hypot(bev[j], depth * (1 - lip)) + (0 if k == 1 else depth * lip + (deep or depth))))
    F = [[k * n + j, (k + 1) * n + j, (k + 1) * n + (j + 1) % n, k * n + (j + 1) % n] for k in range(2) for j in range(n)]
    if dome:
        V.append(_pt(at, fr, c0[0], c0[1], depth + dome)); N.append(o); UV.append((0., 0.)); FL.append(c0)
        F += [[len(V) - 1, j, (j + 1) % n] for j in range(n)]
    else:
        F += [[0, j, j + 1] for j in range(1, n - 1)]
    p = Part(name, np.array(V), F, skin, bone=bone, n=np.array(N), uv=np.array(UV), dense=dense)
    p._flat = np.array(FL, F32)
    return p


def block8(name, P, S, skin, bone, side=(1, 0, 0), ch=.34, cap=(.0, .0), dense=.6):
    """一截方石柱：沿 P 走，每一处的半宽半深 S，四条棱斜切（ch 占几成），两头 cap = 斜切多宽（0 = 不封，埋在别的零件里）。大面是平的"""
    P = np.asarray(P, float); S = np.asarray(S, float)
    T = np.gradient(P, axis=0); T = np.array([unit(t) for t in T])
    R = [(P[i], S[i], T[i], 0) for i in range(len(P))]
    if cap[0]: R = [(P[0] - T[0] * cap[0], S[0] - cap[0], T[0], -1)] + R
    if cap[1]: R = R + [(P[-1] + T[-1] * cap[1], S[-1] - cap[1], T[-1], 1)]
    V, N, UV, FL = [], [], [], []
    K = len(R); per = None; run = 0.
    for k, (p, (hx, hy), t, end) in enumerate(R):
        s = unit(np.asarray(side, float) - t * (t @ np.asarray(side, float))); f = np.cross(t, s)
        c = ch * min(hx, hy)
        co = [(hx, -(hy - c), 0), (hx, hy - c, 0), (hx - c, hy, 1), (-(hx - c), hy, 1), (-hx, hy - c, 2), (-hx, -(hy - c), 2),
              (-(hx - c), -hy, 3), (hx - c, -hy, 3), (hx, -(hy - c), 0)]
        if per is None:
            hh = S.max(0); cc = ch * hh.min(); seg = [2 * (hh[1] - cc), cc * 1.414, 2 * (hh[0] - cc), cc * 1.414] * 2
            per = np.r_[0, np.cumsum(seg)]
        if k: run += np.linalg.norm(p - R[k - 1][0]) + (cap[0] * .5 if R[k - 1][3] else 0) + (cap[1] * .5 if end else 0)
        # 粗细变化的地方，法线跟着歪一点
        a, b = R[max(k - 1, 0)], R[min(k + 1, K - 1)]
        dl = max(np.linalg.norm(b[0] - a[0]), 1e-6); g = (np.asarray(a[1]) - np.asarray(b[1])) / dl if not end else np.zeros(2)
        for j, (x, y, face) in enumerate(co):
            V.append(p + s * x + f * y)
            d = (s, f, -s, -f)[face]
            N.append(t * end if end else unit(d + t * np.clip(g[face % 2], -.6, .6)))
            UV.append((k / (K - 1), j / 8)); FL.append((per[j], run))
    F = [[k * 9 + j, k * 9 + j + 1, (k + 1) * 9 + j + 1, (k + 1) * 9 + j] for k in range(K - 1) for j in range(8)]
    off = per[-1] + .02
    for k, e in ((0, cap[0]), (K - 1, cap[1])):
        if not e: continue
        b = len(V); p, (hx, hy), t, end = R[k]
        c = ch * min(hx, hy)
        co = [(hx, -(hy - c)), (hx, hy - c), (hx - c, hy), (-(hx - c), hy), (-hx, hy - c), (-hx, -(hy - c)), (-(hx - c), -hy), (hx - c, -hy)]
        for j in range(8):
            V.append(V[k * 9 + j]); N.append(t * end); UV.append((k / (K - 1), j / 8)); FL.append((off + hx + co[j][0], hy + co[j][1]))
        off += 2 * hx + .02
        F += [[b, b + j, b + j + 1] if end > 0 else [b, b + j + 1, b + j] for j in range(1, 7)]
    q = Part(name, np.array(V), F, skin, bone=bone, n=np.array(N), uv=np.array(UV), dense=dense)
    q._flat = np.array(FL, F32)
    return q


def crown_band(name, ctr, rad, z0, tops, a0, thick, skin, bone, dense=1.2, flare=.0):
    """一整圈弯的王冠：tops = 从一边到另一边每个点的高（一高一低就是齿），a0 = 半张角（度），下沿 z0；有厚度、里外两面都有"""
    n = len(tops); A = np.radians(np.linspace(-a0, a0, n)); H = max(tops) - z0
    V, N, UV, FL = [], [], [], []
    for lay in (0, 1):
        for i, a in enumerate(A):
            for e, z in enumerate((z0, tops[i])):
                k = -thick * lay + flare * (z - z0) / H
                V.append((ctr[0] + (rad[0] + k) * math.sin(a), ctr[1] - (rad[1] + k) * math.cos(a), z))
                g = 1 if lay == 0 else -1; N.append(np.array([math.sin(a) * g, -math.cos(a) * g, .35 if e else -.25])); UV.append((e, i / n))
                FL.append((a * rad[0], z - z0 + lay * (H + .02)))
    ix = lambda lay, i, e: lay * 2 * n + i * 2 + e
    F = [[ix(0, i, 0), ix(0, i + 1, 0), ix(0, i + 1, 1), ix(0, i, 1)] for i in range(n - 1)]
    F += [[ix(1, i + 1, 0), ix(1, i, 0), ix(1, i, 1), ix(1, i + 1, 1)] for i in range(n - 1)]
    F += [[ix(0, i, 1), ix(0, i + 1, 1), ix(1, i + 1, 1), ix(1, i, 1)] for i in range(n - 1)]
    F += [[ix(1, i, 0), ix(1, i + 1, 0), ix(0, i + 1, 0), ix(0, i, 0)] for i in range(n - 1)]
    F += [[ix(1, 0, 0), ix(0, 0, 0), ix(0, 0, 1), ix(1, 0, 1)], [ix(0, n - 1, 0), ix(1, n - 1, 0), ix(1, n - 1, 1), ix(0, n - 1, 1)]]
    return Part(name, np.array(V), F, skin, bone=bone, n=unit(np.array(N)), uv=np.array(UV), dense=dense)


def seam_edge(col, u0=.42, u1=.62, amt=.8):
    """石板四周那一圈侧面压深（板和板之间的缝就清楚了）：poly_plate 用"""
    c0 = rgb(col)

    def layer(ctx, cur):
        a = smoothstep(u0, u1, ctx.uv[:, 0])[:, None] * amt
        return cur + (c0 - cur) * a
    return layer


def cracks(col, lines, w=.0034, dir=(0, -1, 0), depth=.045, soft=.0016):
    """石头上的裂纹：直直的折线（不圆），从边上往里越来越细；从 dir 那边看过去画"""
    c0 = rgb(col); D = unit(np.asarray(dir, float)); K = np.eye(3) - np.outer(D, D)
    Ls = [np.asarray(q, float) for q in lines]

    def layer(ctx, cur):
        P = np.asarray(ctx.pos, float); best = np.full(len(P), 9.)
        for C in Ls:
            near = np.where(np.all((P > C.min(0) - depth) & (P < C.max(0) + depth), 1))[0]
            if not len(near): continue
            q = P[near]; n = len(C) - 1; b = np.full(len(q), 9.)
            for i in range(n):
                e = (C[i + 1] - C[i]) @ K; v = (q - C[i])
                t = np.clip((v @ K @ e) / max(e @ e, 1e-12), 0, 1)
                b = np.minimum(b, np.linalg.norm(v @ K - t[:, None] * e, axis=1) - w * (1 - .75 * (i + t) / n))
            best[near] = np.minimum(best[near], b)
        a = smoothstep(soft, -soft, best) * smoothstep(-.05, .25, np.asarray(ctx.nrm, float) @ D)
        return cur + (c0 - cur) * a[:, None]
    return layer
