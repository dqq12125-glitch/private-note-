# 第 65 批自用的小工具（下划线开头，all.js 不当怪兽）：从侧面看是一整圈的卷角、首尾真接上的布圈、
# 每帧量一次最低点再把整只提回地面、打拳时手臂的高度
import math
import numpy as np
from kit import *
from kit.base import catmull, frames
from kit.parts import _tube_mesh, _wrap_part


# ---------------- 卷角 ----------------
def ring_axes(turn):
    """卷角所在的竖直平面：先对着正面，再绕竖轴往后转 turn 度。返回（往后往外的方向 s，平面朝外的方向 n）"""
    a = math.radians(turn)
    return np.array((math.cos(a), math.sin(a), 0)), np.array((math.sin(a), -math.cos(a), 0))


def ring_horn(C, turn, coil, root):
    """卷角的中线：root = 头里到角根的几个点 [(x, y, z, 粗)]；
    coil = [(角度, 离圈心多远, 往外顶多少, 粗)]，角度从正上方 90 往后（0）、往下（-90）、往前（-180）走"""
    s, n = ring_axes(turn)
    C = np.asarray(C, float)
    k = np.array(coil, float)
    m = max(2, int(abs(k[-1, 0] - k[0, 0]) / 26))                 # 角度上摊匀，圈才圆
    th = np.linspace(k[0, 0], k[-1, 0], m)
    o = np.argsort(k[:, 0])
    R, L, r = (np.interp(th, k[o, 0], k[o, j]) for j in (1, 2, 3))
    a = np.radians(th)
    P = C + (R * np.cos(a))[:, None] * s + (R * np.sin(a))[:, None] * (0, 0, 1.) + L[:, None] * n
    root = np.array(root, float)
    return np.vstack([root[:, :3], P]), np.concatenate([root[:, 3], r])


def horn_part(name, pts, r, skin, segs=9, samples=34, round_cap=.7):
    return _wrap_part(name, *_tube_mesh(pts, r, segs=segs, samples=samples, round_cap=round_cap), skin, bone='head')


def u_bands(col, ranges, soft=.005):
    """沿角长的整圈色带"""
    def layer(ctx, cur):
        u = ctx.uv[:, 0]
        for a, b in ranges:
            k = np.clip(np.minimum(u - a, b - u) / soft + .5, 0, 1)[:, None]
            cur = cur * (1 - k) + rgb(col) * k
        return cur
    return layer


def u_lines(col, at, w=.0055, soft=.003, alpha=1.):
    """沿角长的细环纹"""
    def layer(ctx, cur):
        u = ctx.uv[:, 0]
        for v in at:
            k = (np.clip((w - np.abs(u - v)) / soft, 0, 1) * alpha)[:, None]
            cur = cur * (1 - k) + rgb(col) * k
        return cur
    return layer


def rim_crescent(col, C, turn, outer, mid, span, width, u_max=.75):
    """卷角外圈下沿的一弯色：从侧面看贴着外缘，中间最宽、两头收尖"""
    s, n = ring_axes(turn)
    C = np.asarray(C, float)

    def layer(ctx, cur):
        q = ctx.pos - C
        a, b = q @ s, q[:, 2]
        th = np.degrees(np.arctan2(b, a))
        t = (th - mid + 180) % 360 - 180
        w = width * np.clip(np.cos(np.clip(t / span, -1, 1) * np.pi / 2), 0, 1) ** .75
        k = np.clip((np.hypot(a, b) - (outer - w)) / .005 + .5, 0, 1) * (ctx.uv[:, 0] < u_max) * (w > .003)
        return cur * (1 - k[:, None]) + rgb(col) * k[:, None]
    return layer


# ---------------- 布圈 ----------------
def cloth_ring(name, center, rx, rz, tilt, skin, n=28, segs=8):
    """绕脖子一圈的布：center = [(x, y, z)…] 绕一圈的中线（不重复首点）；rx / rz = 每点的厚和高（数或同长的列表）；
    tilt = 下沿往外撇多少度。首尾用同一圈截面，法线也一样，后面看不出接缝"""
    P = np.asarray(center, float)
    m = len(P)
    f = lambda v: np.full(m, float(v)) if np.ndim(v) == 0 else np.asarray(v, float)
    K = np.column_stack([P, f(rx), f(rz), f(tilt)])
    K = np.vstack([K[-2:], K, K[:3]])
    D = catmull(K, (len(K) - 1) * 8 + 1)[16:16 + m * 8 + 1]
    D = D[np.round(np.linspace(0, m * 8, n + 1)).astype(int)]
    D[-1] = D[0]
    c, a, b, t = D[:, :3], D[:, 3], D[:, 4], np.radians(D[:, 5])
    T = np.roll(c[:-1], -1, 0) - np.roll(c[:-1], 1, 0)
    T = np.vstack([T, T[:1]])
    T[:, 2] = 0
    T = unit(T)
    out = np.cross(T, (0, 0, 1.))
    mid = c[:-1].mean(0)
    if ((c - mid) * out).sum() < 0:
        out = -out
    up = np.array((0, 0, 1.))
    V, N = [], []
    ang = np.linspace(0, 2 * np.pi, segs, endpoint=False)
    for i in range(n + 1):
        e = out[i] * math.cos(t[i]) + up * math.sin(t[i])            # 厚的方向
        g = up * math.cos(t[i]) - out[i] * math.sin(t[i])            # 高的方向
        for q in ang:
            co, si = math.cos(q), math.sin(q)
            V.append(c[i] + e * a[i] * co + g * b[i] * si)
            N.append(unit(e * co / a[i] + g * si / b[i]))
    V, N = np.array(V), np.array(N)
    F = [[i * segs + j, i * segs + (j + 1) % segs, (i + 1) * segs + (j + 1) % segs, (i + 1) * segs + j]
         for i in range(n) for j in range(segs)]
    p, q, r = V[F[0][0]], V[F[0][1]], V[F[0][2]]
    if np.cross(q - p, r - p) @ N[F[0][0]] < 0:
        F = [f_[::-1] for f_ in F]
    UV = np.array([[i / n, j / segs] for i in range(n + 1) for j in range(segs)], np.float32)
    return Part(name, V, F, skin=skin, bone='body', n=N, uv=UV)


# ---------------- 动作 ----------------
def ground(m, clips=('attack', 'hit', 'run', 'cast', 'happy', 'idle', 'walk'), lo=-.003):
    """每帧量一次真的最低点，扎进地里多少就整只提多少（脚是硬的一圈，身子一歪就会扎下去）"""
    def fn(cw):
        if cw.name not in clips:
            return
        import bpy
        from kit import anim as A
        info = cw.info
        if info.mesh_obj is None:
            return
        dg = bpy.context.evaluated_depsgraph_get()
        up = {}
        for f in range(1, cw.span + 2):
            A._apply_frame_pose_live(info, cw, f)
            z = A._eval_mesh_min_z(info, dg)
            up[f] = max(0., lo - z)
        n = cw.span
        for f, d in up.items():                                      # 前后两帧也带一点，抽稀关键帧以后不会又扎下去
            g = lambda k: up[1 + (k - 1) % n] if cw.loop else up.get(k, 0.)
            d = max(d, .85 * g(f - 1), .85 * g(f + 1))
            if d > 1e-4:
                rec = cw._slot('root', f)
                lv = info.local_vec('root', (0., 0., d))
                rec['l'] = (rec['l'][0] + lv.x, rec['l'][1] + lv.y, rec['l'][2] + lv.z)
    return clip_tweak(m, fn)


def lean(m, table):
    """table = {动作名: [(骨头, 轴, 度)]}：这个动作里骨头一直多转这么多（胳膊往外撑开一点）；一次性的动作两头淡入淡出"""
    def fn(cw):
        for b, ax, deg in table.get(cw.name, ()):
            for f in range(1, cw.span + 2):
                u = (f - 1) / cw.span
                k = 1. if cw.loop else max(0., min(1., u * 6, (1 - u) * 5))
                add_turn(cw, b, f, ax, deg * k)
    return clip_tweak(m, fn)


def bump(cw, bone, axis, keys):
    """keys = [(进度, 度)]：在原来的转动上叠一条平滑的曲线"""
    ku, kd = [k[0] for k in keys], [k[1] for k in keys]
    for f in range(1, cw.span + 2):
        u = (f - 1) / cw.span
        i = max(0, min(len(ku) - 2, int(np.searchsorted(ku, u, 'right')) - 1))
        t = min(1., max(0., (u - ku[i]) / max(1e-6, ku[i + 1] - ku[i])))
        t = t * t * (3 - 2 * t)
        add_turn(cw, bone, f, axis, kd[i] * (1 - t) + kd[i + 1] * t)


def low_punch(m, up=.62, out=0.):
    """平着往前的一拳（kit 的出拳），手臂抬起来的角度只留 up 成：拳头在胸口高度，不打进自己的角里"""
    def fn(cw):
        if cw.name != 'attack':
            return
        from kit import motion as M
        M._punch(cw)
        damp_arm = [b for b in cw.info.arms if cw.info.side(b) > 0]
        from mathutils import Quaternion
        for b in damp_arm:
            for f, rec in cw._data.get(b, {}).items():
                rec['q'] = tuple(Quaternion((1, 0, 0, 0)).slerp(Quaternion(rec['q']), up))
                if out:
                    add_turn(cw, b, f, (0, 1, 0), out)
    return clip_tweak(m, fn)


def lobe_shade(lobes, shade, line, w=.0055, low=.30):
    """一团团鼓包的上色：团和团交界处一道细沟线，沟边和每团的下半边灰一点。lobes = [(中心, 半径)…]"""
    C = np.array([l[0] for l in lobes], float)
    R = np.array([l[1] for l in lobes], float)

    def layer(ctx, cur):
        q = ctx.pos[:, None, :] - C[None]
        k0 = np.sqrt(((q / R[None]) ** 2).sum(-1))
        k1 = np.sqrt(((q / R[None] ** 2) ** 2).sum(-1))
        d = k0 * (k0 - 1) / np.maximum(k1, 1e-9)
        o = np.argsort(d, 1)
        i = np.arange(len(d))
        gap = d[i, o[:, 1]] - d[i, o[:, 0]]
        a = o[:, 0]
        h = (ctx.pos[:, 2] - C[a, 2]) / R[a, 2]
        s = np.clip((-h - low) / .35, 0, 1) * .85
        s = np.maximum(s, np.clip(1 - gap / .045, 0, 1) * .55)[:, None]
        cur = cur * (1 - s) + rgb(shade) * s
        k = (np.clip((w * 2 - gap) / .004, 0, 1) * .8)[:, None]
        return cur * (1 - k) + rgb(line) * k
    return layer


class Girth:
    """一次量好脖子、肩膀一圈的粗细，之后随便问：r(角度, 高) = 从竖轴 O 朝那个方向到表面多远（一条条打射线太慢）。角度 0 = 正前方"""
    def __init__(self, clay, O, z0, z1, nz=13, na=48, reach=.42):
        self.O = np.asarray(O, float)
        self.z = np.linspace(z0, z1, nz)
        self.a = np.linspace(-np.pi, np.pi, na + 1)
        rr = np.linspace(.02, reach, 90)
        A, Z, Rr = np.meshgrid(self.a, self.z, rr, indexing='ij')
        P = np.stack([self.O[0] + np.sin(A) * Rr, self.O[1] - np.cos(A) * Rr, Z], -1).reshape(-1, 3)
        d = np.asarray(clay.eval(P.astype(np.float32)), float).reshape(A.shape)
        self.R = np.zeros(d.shape[:2])
        for i in range(d.shape[0]):
            for j in range(d.shape[1]):
                s = np.where(d[i, j] < 0)[0]
                k = s[-1] if len(s) else 0
                if k + 1 < len(rr):
                    a, b = d[i, j, k], d[i, j, k + 1]
                    self.R[i, j] = rr[k] + (rr[k + 1] - rr[k]) * (a / (a - b) if b > a else 0)
                else:
                    self.R[i, j] = rr[-1]

    def r(self, a, z):
        a = (a + np.pi) % (2 * np.pi) - np.pi
        i = np.clip(np.searchsorted(self.a, a) - 1, 0, len(self.a) - 2)
        j = np.clip(np.searchsorted(self.z, z) - 1, 0, len(self.z) - 2)
        u = np.clip((a - self.a[i]) / (self.a[i + 1] - self.a[i]), 0, 1)
        v = np.clip((z - self.z[j]) / (self.z[j + 1] - self.z[j]), 0, 1)
        R = self.R
        return float((R[i, j] * (1 - u) + R[i + 1, j] * u) * (1 - v) + (R[i, j + 1] * (1 - u) + R[i + 1, j + 1] * u) * v)

    def at(self, a, z, off=0.):
        d = np.array((np.sin(a), -np.cos(a), 0.))
        return np.array((self.O[0], self.O[1], z)) + d * (self.r(a, z) + off), d


def whisk(m, name, pts, r, col, bone='head'):
    """一对细胡须，段数少一些（写 +X 那根，另一根自动翻）"""
    from mons._mon46 import strip_decal
    rr = [r, r * .85, r * .25][:len(pts)]
    m.add(strip_decal(_wrap_part(name, *_tube_mesh(pts, rr, segs=3, samples=4), Skin(col), line=.1, bone=bone),
                      bins=6), both=True)


def rigid_face(body, z0, z1, y0=-.06, y1=-.15, bone='head'):
    """脸那一片皮完全跟着头走：身子和头连成一团的，头一仰，眼睛和嘴会陷进软皮里。从 z0 到 z1、从 y0 到 y1 渐变"""
    V = np.asarray(body.v, float)
    f = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
    s = (f((V[:, 2] - z0) / (z1 - z0)) * f((V[:, 1] - y0) / (y1 - y0))).astype(np.float32)
    w = {k: np.asarray(a, np.float32) * (1 - s) for k, a in body.w.items()}
    w[bone] = w.get(bone, np.zeros(len(V), np.float32)) + s
    body.w = w
    return body
