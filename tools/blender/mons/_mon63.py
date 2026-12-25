# 第 63 批自用（酸莓球 / 酸藤怪 / 砖块仔 / 砖墙怪 / 砖石巨人）。下划线开头，all.js 不当怪兽。
#   footing(…)      每个动作写盘前调：抬回地面、倒下和施法时头少弯一点、跑和打的时候手不往身子里甩
#   blade(…)        一片叶子 / 花瓣：沿中线扫一条扁梭形截面，正反两面共用一张小图，边是一圈一样宽的线
#   claw(…)         一根带环纹的根爪：根部跟身子、尖跟脚，抬脚时不会从身子里拔出来
#   lids_over(…)    闭眼、挨打、晕倒的眼皮放大一点，盖住眼睛贴片边上的眉毛
#   trim_brow(…)    眼睛贴片四角裁掉（眉线太长，闭眼时会剩几粒黑点）
#   oval_eye(…)     原画那种实心深色眼珠：一整块深色，最多一个小白点
import math
import numpy as np
from kit import *
from kit.base import F32, Part, rgb, catmull, unit
from kit.parts import _tube_mesh


# ---------- 动作 ----------

def _soften(cw, bone, k):
    """这根骨头每一帧转的角度只留 k 那么多（k 可以是「帧 → 倍数」）"""
    from mathutils import Quaternion
    for f, rec in cw._data.get(bone, {}).items():
        q = Quaternion(rec['q']); kk = k(f) if callable(k) else k
        rec['q'] = tuple(Quaternion((1, 0, 0, 0)).slerp(q, kk))


def footing(faint=1., cast=1., hit=1., arms=(), out=None, legs=(), tail_up=True):
    """faint / cast / hit：头转的角度留几成；arms = {动作: 手臂转动留几成}；out = {动作: 手往外再张几度}"""
    arms, out, legs = dict(arms or {}), dict(out or {}), dict(legs or {})

    def fn(cw):
        import bpy
        from kit.anim import _apply_frame_pose_live, _eval_mesh_min_z
        from kit.motion import _plant, _punch, _wide_arms
        info = cw.info
        if cw.name == 'hit' and info.tails and tail_up:
            # 受击先翘尾根抵消后仰
            for f in range(1, cw.span + 2):
                add_turn(cw, 'tail1', f, (1, 0, 0), 30 * np.interp(f, [1, 2, 4, 7, 10, 16], [0, .73, 1, .71, .35, 0]))
        if cw.name == 'attack' and info.opt.get('attack_style') == 'swipe':
            _punch(cw)
        k = dict(faint=faint, cast=cast, hit=hit).get(cw.name, 1.)
        if k != 1.:
            _soften(cw, 'head', k)
        if cw.name in arms:
            for a in info.arms:
                _soften(cw, a, arms[cw.name])
        if cw.name in legs:                                     # 短腿、长爪：腿转得小一点，爪尖才不用提那么高
            for a in info.legs:
                _soften(cw, a, legs[cw.name])
                for f, rec in cw._data.get(a, {}).items():
                    rec['l'] = tuple(np.asarray(rec['l']) * min(1., legs[cw.name] * 1.6))
        if cw.name in out:
            for a in info.arms:
                sd = 1 if a.endswith('.L') else -1
                for f in range(1, cw.span + 2):
                    e = 1. if cw.name in ('walk', 'run', 'idle') else math.sin(math.pi * (f - 1) / cw.span) ** .5
                    add_turn(cw, a, f, (0, 1, 0), -sd * out[cw.name] * e)
        if cw.name != 'faint':
            _plant(cw)
        if cw.name in ('walk', 'run', 'attack', 'happy'):
            cw._exact_bones.update(info.legs)
        cw._exact_bones.add('root')
        dg = bpy.context.evaluated_depsgraph_get()
        for f in range(1, cw.span + 2):
            _apply_frame_pose_live(info, cw, f)
            low = _eval_mesh_min_z(info, dg)
            # 倒下时触地前旋转最快，给插值留余量
            margin = .0045 if cw.name == 'faint' and 20 <= f <= 24 else .0032 if cw.name == 'run' else .001
            if low < margin:
                rec = cw._slot('root', f); dz = info.local_vec('root', (0, 0, margin - low))
                rec['l'] = tuple(np.asarray(rec['l']) + dz)
    return fn


# ---------- 叶子、花瓣 ----------

def _prof(xs, ys, u):
    return np.interp(u, xs, ys)


def blade(name, pts, face, w, t, paint, bone=None, M=7, K=8, cup=0., res=(72, 40), wt=None, line=1., dense=1., u=None, both_w=None, root=True):
    """pts 中线；face 正面朝哪（可以给每个控制点一个）；w = [(u, 半宽)…]，t = [(u, 半厚)…]（u 从根 0 到尖 1，尖自动收成一点）；
    paint(U, X, E, S)：U 沿长 0..1，X 横着 -1..1，E 离边多少米，S 离根多少米 → 颜色；cup>0 两边往正面翘"""
    P = np.asarray(pts, float)
    uu = np.linspace(0, 1, M) if u is None else np.asarray(u, float); M = len(uu)
    D = catmull(P, 120); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(D, axis=0), axis=1))]; ln = L[-1]; L = L / ln
    C = np.stack([np.interp(uu, L, D[:, i]) for i in range(3)], 1)
    T = np.stack([np.interp(uu, L, np.gradient(D, axis=0)[:, i]) for i in range(3)], 1); T = unit(T)
    Fc = np.asarray(face, float)
    if Fc.ndim == 2:
        Fc = np.stack([np.interp(uu, np.linspace(0, 1, len(Fc)), Fc[:, i]) for i in range(3)], 1)
    else:
        Fc = np.tile(Fc, (M, 1))
    w0, t0 = np.asarray(w, float), np.asarray(t, float)
    W, H = _prof(w0[:, 0], w0[:, 1], uu), _prof(t0[:, 0], t0[:, 1], uu)
    prof = {8: [(-1, 0), (-.58, .80), (0, 1), (.58, .80), (1, 0), (.58, -.80), (0, -1), (-.58, -.80)],
            6: [(-1, 0), (-.42, .9), (.42, .9), (1, 0), (.42, -.9), (-.42, -.9)], 4: [(-1, 0), (0, 1), (1, 0), (0, -1)]}[K]
    V, X, U, F = [], [], [], []
    for i in range(M - 1):
        f = unit(Fc[i] - T[i] * (Fc[i] @ T[i])); s = np.cross(f, T[i])
        for x, y in prof:
            V.append(C[i] + s * x * W[i] + f * (y * H[i] + cup * W[i] * (x * x - .35))); X.append(x); U.append(uu[i])
    V.append(C[-1]); X.append(0.); U.append(1.)
    for i in range(M - 2):
        for j in range(K):
            F.append([i * K + j, i * K + (j + 1) % K, (i + 1) * K + (j + 1) % K, (i + 1) * K + j])
    a = (M - 2) * K
    F += [[a + j, a + (j + 1) % K, len(V) - 1] for j in range(K)]
    if root:
        V.append(C[0]); X.append(0.); U.append(0.)
        F += [[(j + 1) % K, j, len(V) - 1] for j in range(K)]
    V, X, U = np.array(V), np.array(X), np.array(U)
    q = F[0]; f0 = unit(Fc[0] - T[0] * (Fc[0] @ T[0]))
    o = V[q].mean(0) - C[:2].mean(0)
    if np.cross(V[q[1]] - V[q[0]], V[q[2]] - V[q[1]]) @ o < 0:
        F = [g[::-1] for g in F]
    nx, ny = res
    gu, gx = np.meshgrid((np.arange(nx) + .5) / nx, -1 + 2 * (np.arange(ny) + .5) / ny)      # 行 = 横着从 -1 到 1
    gw = _prof(w0[:, 0], w0[:, 1], gu); du = .02
    sl = (_prof(w0[:, 0], w0[:, 1], np.clip(gu + du, 0, 1)) - _prof(w0[:, 0], w0[:, 1], np.clip(gu - du, 0, 1))) / (2 * du * ln)
    E = gw * (1 - np.abs(gx)) / np.sqrt(1 + sl * sl)
    col = np.asarray(paint(gu.ravel(), gx.ravel(), E.ravel(), gu.ravel() * ln), float).reshape(ny, nx, 3)
    img = np.zeros((ny, nx, 4), np.uint8); img[..., 3] = 255
    img[..., :3] = np.clip(np.round(col[::-1] * 255), 0, 255)
    p = Part(name, V, F, Skin('#888888'), bone=bone, img=img, img_uv=np.stack([.5 / nx + U * (1 - 1 / nx), .5 + X * (.5 - .5 / ny)], 1), keep=True, line=line, dense=dense)
    p.uv = np.stack([U, .5 + .5 * X], 1)
    if wt:
        p.w = {b: np.full(len(V), v, F32) for b, v in wt.items()}; p.bone = None
    return p


def flat(c, n):
    return np.repeat(rgb(c)[None].astype(float), n, 0)


def ink(col, c, d, w, soft=.0012, amt=1.):
    """离线 d、半宽 w 以内涂 c"""
    t = np.clip((w + soft - d) / (2 * soft), 0, 1) * amt
    return col + (rgb(c) - col) * t[:, None]


def leaf_paint(col, edge=None, vein=None, dark=None, edge_w=.006, vein_w=.0035, end=.86, side=1, ribs=0, w=.05, tip=None, len_=.15):
    """叶子：一边深一点、一圈边、一道中脉（ribs 对侧脉）"""
    def f(U, X, E, S):
        c = flat(col, len(U))
        if dark is not None:
            c = c + (rgb(dark) - c) * (np.clip(X * side * 9, 0, 1) * .85)[:, None]
        if tip is not None:
            c = c + (rgb(tip[0]) - c) * np.clip((U - tip[1]) / .06 + .5, 0, 1)[:, None]
        if edge is not None:
            c = ink(c, edge, E, edge_w)
        if vein is not None:
            d = np.where(U < end, np.abs(X) * w, 1.)
            for k in range(ribs):
                u0 = .24 + .44 * k / max(ribs, 1)
                q = np.abs((U - u0) * len_ - np.abs(X) * w * .9) * .74
                d = np.minimum(d, np.where((np.abs(X) < .72) & (U >= u0 - .02), q + vein_w * .35, 1.))
            c = ink(c, vein, d, vein_w)
        return c
    return f


# ---------- 根爪 ----------

def claw(name, pts, r, col, tip, ring, bones=('body', 'leg.L'), split=(.05, .42), rings=(.50, .74), segs=6, samples=8, bins=30, tip_at=.62, ring_w=.030, dense=.9):
    """一根根爪：pts 从身子里到爪尖；bones=(根跟谁, 尖跟谁)；rings 是几道深色环纹在哪（0..1）"""
    V, F, UV = _tube_mesh(pts, np.asarray(r, float), segs=segs, samples=samples, round_cap=.7, cap0=False)
    V = np.vstack([V, np.asarray(V, float)[:segs].mean(0)]); UV = np.vstack([UV, [[0, 0]]]); F = [list(f) for f in F]       # 根部埋在身子里，封一片就够
    e = {(f[i], f[(i + 1) % len(f)]) for f in F for i in range(len(f))}
    F += [[(j + 1) % segs, j, len(V) - 1] if (j, (j + 1) % segs) in e else [j, (j + 1) % segs, len(V) - 1] for j in range(segs)]
    p = Part(name, V, F, Skin(col), bone=None, keep=True, uv=UV, dense=dense)
    u = np.asarray(UV, float)[:, 0]
    k = np.clip((u - split[0]) / (split[1] - split[0]), 0, 1); k = k * k * (3 - 2 * k)
    if bones[0] == bones[1]:
        p.bone = bones[0]
    else:
        p.w = {bones[0]: (1 - k).astype(F32), bones[1]: k.astype(F32)}
    x = (np.arange(bins) + .5) / bins
    c = flat(col, bins); a = np.clip((x - tip_at + .12) / .24, 0, 1)
    c = c + (rgb(tip) - c) * a[:, None]
    for q in rings:
        c = c + (rgb(ring) - c) * (np.clip((ring_w - np.abs(x - q)) / .016 + .5, 0, 1) * .9)[:, None]
    img = np.zeros((4, bins, 4), np.uint8); img[..., 3] = 255; img[..., :3] = np.clip(np.round(c[None] * 255), 0, 255)
    p.img = img; p.img_uv = np.stack([.5 / bins + np.clip(u, 0, 1) * (1 - 1 / bins), .25 + .5 * np.abs(2 * (np.asarray(UV, float)[:, 1] % 1.) - 1)], 1)
    return p


# ---------- 眼睛 ----------

def lids_over(m, k=1.15, up=.004, names=('lid.', 'face_')):
    for p in m.parts:
        if p.img is not None and p.name.startswith(names):
            v = np.asarray(p.v, float); o = v.mean(0)
            p.v = o + (v - o) * k + np.asarray(p.n, float) * up


def trim_brow(m, rx=.93, ry=.97, soft=.05):
    """眼睛贴片四角裁掉：压眼的眉线伸得太长，闭眼时会在眼皮外面剩下几粒黑点"""
    for p in m.parts:
        if p.name in ('eye.L', 'eye.R') and p.img is not None:
            h, w = p.img.shape[:2]; y, x = np.mgrid[0:h, 0:w]
            r = np.hypot((2 * (x + .5) / w - 1) / rx, (2 * (y + .5) / h - 1) / ry)
            p.img = p.img.copy(); p.img[..., 3] = (p.img[..., 3] * np.clip((1 - r) / soft + .5, 0, 1)).astype(np.uint8)


def oval_eye(side=1, size=128, ink='#4b231d', glow=None, dot=None, fill=(.80, .87), brow=None, cut=None, slope=.3, aa=4):
    """dot = (x, y, 半宽, 半高) 白点；glow = (颜色, 多大) 下面一弯很淡的亮；cut 压低上沿（内眼角低）"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa); s = 1. if side >= 0 else -1.
    e = cv.sd_ellipse(0., 0., fill[0], fill[1])
    if cut is not None:
        e = cv.sub(e, -cv.sd_halfplane(0., cut, -s * slope, 1.), k=.05)
    cv.fill(e, ink)
    if glow:
        cv.push_clip(e); cv.fill(cv.sd_ellipse(0., -.42, fill[0] * .72, fill[1] * .42), glow[0], alpha=glow[1], soft=.10); cv.pop_clip()
    if dot:
        cv.fill(cv.sd_ellipse(dot[0], dot[1], dot[2], dot[3]), '#ffffff')
    return cv.render()
