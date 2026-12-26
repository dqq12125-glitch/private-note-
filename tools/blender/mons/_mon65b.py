# 第 65 批复查时自用的小工具（下划线开头，all.js 不当怪兽）：外沿顺滑的厚片（耳朵、尾鳍）、照原画自己画的眼睛、按大小摊匀的点
# 为什么不用 Puff.part：它先做成体素再减面，面数少的时候耳朵边一扎一扎的；这里照着剪影一圈一圈排点，同样的面数边是圆的
import numpy as np
from kit import *
from kit.puff import _sd_poly2d


def _even(poly, n, keep=()):
    """闭合折线按长度摊成 n 个点；弯得急的地方密一点，keep 里的尖角一定留住"""
    P = np.asarray(poly, float)
    if np.allclose(P[0], P[-1]):
        P = P[:-1]
    a, b = P - np.roll(P, 1, 0), np.roll(P, -1, 0) - P
    turn = np.abs(np.arctan2(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0], (a * b).sum(1)))
    seg = np.hypot(*b.T)
    k = 5
    tt = sum(np.roll(turn, s) for s in range(-k, k + 1)) / (2 * k + 1)
    w = seg * (1 + .5 * tt / max(tt.mean(), 1e-9))
    s0 = int(np.argmin([np.hypot(*(p - keep[0])) for p in P])) if len(keep) else int(np.argmax(P[:, 1]))
    P, w = np.roll(P, -s0, 0), np.roll(w, -s0)
    c = np.concatenate([[0], np.cumsum(w)])
    Q = np.vstack([P, P[:1]])
    t = np.linspace(0, c[-1], n + 1)[:-1]
    out = np.column_stack([np.interp(t, c, Q[:, i]) for i in (0, 1)])
    for q in keep[1:]:
        out[int(np.argmin(np.hypot(*(out - q).T)))] = q
    return out


def _nearest(e, x, y):
    """离剪影边多远（里面为正）"""
    return -_sd_poly2d(np.asarray(x, np.float32), np.asarray(y, np.float32), e.poly).astype(float)


def disc(e, name, skin, bone, n=18, inner=(.90, .52), keep=()):
    """e = Puff（只借它的剪影和厚薄）。一圈外沿 + 正反两面各几圈往中线收的点，中间拉链一样缝上。
    inner = 每一圈收到几成；keep = 剪影里要留住的尖角 [(x, y)…]"""
    E = _even(e.poly, n, keep)
    lo, hi = E[:, 1].min(), E[:, 1].max()
    ya, yb = lo + (hi - lo) * .38, hi - (hi - lo) * .38                     # 中线留中间一段，长条的也收得匀
    wide = [E[np.argsort(np.abs(E[:, 1] - y))[:4], 0].mean() for y in np.linspace(ya, yb, 5)]
    core = lambda p: np.column_stack([np.interp(np.clip(p[:, 1], ya, yb), np.linspace(ya, yb, 5), wide), np.clip(p[:, 1], ya, yb)])
    C = core(E)
    V, N, UV, FL, F = [], [], [], [], []
    span = np.ptp(e.poly[:, 0]) + .02

    def put(q, side, z, row):
        i0 = len(V)
        for j, (x, y) in enumerate(q):
            V.append(e.at(x, y, z[j] * side))
            UV.append((np.clip(y / max(e.len, 1e-6), 0, 1), .25 + .5 * (x - e.lo[0]) / max(e.hi[0] - e.lo[0], 1e-6)))
            FL.append((x + (0 if side > 0 else span), y))
        return list(range(i0, i0 + len(q)))
    rings = {}
    for side in (1, -1):
        R = [put(E, side, np.zeros(n), 0)]
        for s in inner:
            q = C + (E - C) * s
            t = np.clip(_nearest(e, q[:, 0], q[:, 1]) / e.puff_w, 0, 1)
            h = e.rim + (e.half - e.rim) * np.sqrt(1 - (1 - t) ** 2)
            R.append(put(q, side, h, 1))
        rings[side] = R
        flip = lambda f: f if side > 0 else f[::-1]
        ccw = ((E[:, 0] * np.roll(E[:, 1], -1)) - (np.roll(E[:, 0], -1) * E[:, 1])).sum() > 0
        g = (lambda f: flip(f)) if ccw else (lambda f: flip(f)[::-1])
        for a, b in zip(R[:-1], R[1:]):
            for j in range(n):
                k = (j + 1) % n
                # 短的那条对角线
                if np.linalg.norm(np.subtract(V[a[j]], V[b[k]])) < np.linalg.norm(np.subtract(V[a[k]], V[b[j]])):
                    F += [g([a[j], a[k], b[k]]), g([a[j], b[k], b[j]])]
                else:
                    F += [g([a[j], a[k], b[j]]), g([a[k], b[k], b[j]])]
        L, i, j = R[-1], 0, n - 1                                          # 最里圈：左右交替缝拉链
        while j - i > 1:
            if (i + n - 1 - j) % 2 == 0:
                F.append(g([L[i], L[i + 1], L[j]])); i += 1
            else:
                F.append(g([L[i], L[j - 1], L[j]])); j -= 1
    V = np.asarray(V, float)
    nr = np.zeros_like(V)                                                    # 法线：面积加权，外沿正反两份合在一起算
    key = {}
    idx = np.array([key.setdefault(tuple(np.round(v, 6)), len(key)) for v in V])
    acc = np.zeros((len(key), 3))
    for f in F:
        c = np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]])
        for q in f:
            acc[idx[q]] += c
    nr = unit(acc[idx])
    p = Part(name, V, F, skin=skin, bone=bone, n=nr, uv=np.asarray(UV, np.float32))
    p._flat = np.asarray(FL, float)
    return p


def eye_art(px, py, rim, white, top, low, line=.075, ring=.80, look=(.06, -.01), big=(-.16, .30, .24, .25), small=(.24, -.40, .10)):
    """照原画画的眼睛：深色圈 → 一圈眼白 → 上深下浅的眼珠 → 左上一大点、右下一小点高光。px, py = 眼睛占小图的半宽半高"""
    from kit.face import VectorCanvas

    def draw(size, side):
        cv = VectorCanvas(size, size, aa=4)
        eye = cv.sd_ellipse(0., 0., px, py)
        cv.fill(eye, white)
        cv.push_clip(eye)
        ix, iy = -side * look[0], look[1]
        a, b = px * ring, py * ring
        iris = cv.sd_ellipse(ix, iy, a, b)
        cv.fill(iris, top)
        cv.push_clip(iris)
        cv.fill(cv.sd_ellipse(ix, iy - b * .72, a * 1.02, b * .66), low, soft=.03)
        cv.fill(cv.sd_ellipse(ix, iy + b * .02, a * .52, b * .50), top, soft=.03)
        cv.pop_clip()
        cv.stroke(iris, top, width=.03)
        cv.fill(cv.sd_ellipse(ix + big[0] * a / .5, iy + big[1] * b / .6, big[2] * a / .55, big[3] * b / .62), '#ffffff')
        cv.fill(cv.sd_ellipse(ix + small[0] * a / .5, iy + small[1] * b / .6, small[2] * a / .55, small[2] * b / .62), '#ffffff', alpha=.9)
        cv.pop_clip()
        cv.stroke(eye, rim, width=line)
        return cv.render()
    return draw


def swap_eyes(m, draw):
    """换掉 face() 画好的两只眼睛的小图；大小、位置、眨眼都不变"""
    for p in m.parts:
        if p.name in ('eye.L', 'eye.R') and p.img is not None:
            p.img = draw(p.img.shape[0], 1 if p.name.endswith('L') else -1)
    return m
