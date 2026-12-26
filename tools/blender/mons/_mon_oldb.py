# 老图重量那一批（天响、天歌、雷暴鸢、夜雾、啃啃鼠、小蝌蚪、歌歌鸟、小雾仔）自用的小工具（下划线开头，不当怪兽）：
#   lit(part, 值函数)         浅色肚皮朝下的一面在战斗灯光里会翻成深蓝：逐点给一点自发光，把颜色拉回原画
#   art_eye / paint_eyes      原画那种眼睛：白眼珠、又大又深的眼仁、左上一颗大高光、下面一弯浅色
#   donut                     一圈真的鼓出来、中间陷下去的嘟嘴 / 鼻圈
import math
import numpy as np
from kit import *
from kit.anim import _ClipWriter


def lit(part, fn):
    """fn(点, 法线) → 0..1 的自发光，写进 COLOR_0 的 R（和零件原来的取大的）"""
    if not callable(fn): k = float(fn); fn = lambda P, N: np.full(len(P), k)      # 也可以直接给一个数
    g = np.clip(np.asarray(fn(np.asarray(part.v, float), np.asarray(part.n, float)), float), 0, 1)
    old = part.glow if part.glow is not None else 0.
    part.glow = np.maximum(g, old)
    return part


def in_poly(P, poly, soft=.02):
    """点（只看 x、z）在折线圈里多深：里面 1、外面 0，边上 soft 那么宽"""
    from kit.paint import _sd_poly2d
    d = _sd_poly2d(np.asarray(P[:, 0], np.float32), np.asarray(P[:, 2], np.float32), poly)
    return 1 - smoothstep(-soft, soft, d)


def art_eye(side=1, size=128, aa=4, rim='#292951', pupil='#2e2058', crescent='#6f8fc0', dot='#9cc4e4', sclera='#ffffff',
            shade='#d5d8ee', rx=.80, ry=.86, p=(.16, .02), pr=(.60, .74), hi=(-.24, .30, .20), low=(.02, -.46, .40, .26),
            low_dot=(.22, -.36, .10), line=.085, top=.115, lash=0.):
    """p = 眼仁往鼻子那边、往上偏多少；pr = 眼仁半宽半高；hi = 高光（两只眼睛都在同一边）；low = 下面那弯浅色"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa)
    s = 1. if side >= 0 else -1.
    eye = cv.sd_ellipse(0, 0, rx, ry)
    cv.fill(eye, sclera)
    cv.push_clip(eye)
    if shade: cv.fill(cv.sub(eye, cv.sd_ellipse(0, -.17, rx * 1.02, ry), k=.02), shade)
    ix, iy = -s * p[0], p[1]
    pu = cv.sd_ellipse(ix, iy, pr[0], pr[1])
    cv.fill(pu, pupil)
    cv.push_clip(pu)
    if crescent: cv.fill(cv.sd_ellipse(ix + low[0], iy + low[1], low[2], low[3]), crescent)
    if dot: cv.fill(cv.sd_ellipse(ix + low_dot[0], iy + low_dot[1], low_dot[2], low_dot[2]), dot)
    cv.pop_clip()
    cv.fill(cv.sd_ellipse(ix + hi[0], iy + hi[1], hi[2] * .94, hi[2]), '#ffffff')
    cv.pop_clip()
    cv.stroke(eye, rim, width=line)
    T = [(rx * math.cos(a), ry * math.sin(a)) for a in np.radians([18, 45, 72, 90, 108, 135, 162])]
    cv.stroke_curve(T, rim, w0=top, w1=top, taper=.35, samples=30)
    if lash:
        cv.stroke_curve([(s * rx * .72, ry * .70), (s * rx * .98, ry * .62), (s * (rx + lash), ry * .74)], rim, w0=top, w1=.03, taper=.2, samples=14)
    return cv.render()


def paint_eyes(m, **kw):
    return eyes_paint(m, art_eye, **kw)


def donut(m, at, R, r, col, inner, hi, face=(0, -1, .06), bone='head', name='nose', tris=200, hole=.40, deep=.5):
    """嘟起来的一圈：R = (半宽, 半高)，r = 鼓出来多高；中间一个陷下去的深色小洞"""
    f = unit(np.asarray(face, float)); u = unit(np.cross(np.cross(f, (0, 0, 1.)), f)); x = np.cross(u, f)
    A = np.stack([x, f, u], 1); o = np.asarray(at, float)

    def sd(P):
        q = (np.asarray(P, float) - o) @ A
        rho = np.sqrt((q[..., 0] / R[0]) ** 2 + (q[..., 2] / R[1]) ** 2 + 1e-9); m0 = (R[0] + R[1]) / 2
        mid = (1 + hole) / 2; half = (1 - hole) / 2
        ring = (np.sqrt(((rho - mid) / half) ** 2 + (q[..., 1] / r) ** 2) - 1) * min(half * m0, r)      # 一圈鼓的
        plug = np.maximum((rho - mid) * m0, np.abs(q[..., 1] + r * .45) - r * .55 * (1 - deep) - .002)      # 洞底
        k = .006; h = np.clip(.5 + .5 * (plug - ring) / k, 0, 1)
        return ((plug * (1 - h) + ring * h - k * h * (1 - h)) * .8).astype(np.float32)
    pad = max(R) + .02
    c = Clay(k=0); c.sdf(sd, (o - pad, o + pad), bone=bone, k=0, name=name)

    def tint(ctx, c0):
        q = (np.asarray(ctx.pos, float) - o) @ A
        rho = np.sqrt((q[:, 0] / R[0]) ** 2 + (q[:, 2] / R[1]) ** 2)
        c1 = mix(c0, inner[0], (1 - smoothstep(hole * .98, hole * 1.10, rho))[:, None])
        c1 = mix(c1, inner[1], (1 - smoothstep(hole * .52, hole * .62, np.hypot(q[:, 0] / R[0], q[:, 2] / R[1] + hole * .16)))[:, None])
        g = np.hypot((q[:, 0] + R[0] * .18) / (R[0] * .40), (q[:, 2] - R[1] * .68) / (R[1] * .15))
        return mix(c1, hi, (1 - smoothstep(.85, 1.1, g))[:, None])
    p = c.build(name, Skin(col, tint, shade=.6), tris=tris, voxel=.0055, face=False, sym=False, dense=2.2)
    p.bone, p.w = bone, None
    m.add(p)
    return p


class Spine:
    """一条弯管子的中线：任何一点在管子的百分之几、绕到哪个角度（条纹沿着尾巴走一整圈，不断、不留白）。
    side = 弯的那个平面的法线（角度从这里量起，不会打转）"""
    def __init__(self, pts, r, side, n=220):
        q = catmull(np.c_[np.asarray(pts, float), np.asarray(r, float)], n)
        self.C, self.r = q[:, :3], q[:, 3]
        self.T = unit(np.gradient(self.C, axis=0)); W = np.asarray(side, float)
        self.W = unit(W - self.T * (self.T @ W)[:, None]); self.N = np.cross(self.W, self.T)
        a = np.r_[0, np.cumsum(np.linalg.norm(np.diff(self.C, axis=0), axis=1))]; self.u = a / a[-1]; self.len = a[-1]

    def locate(self, P, chunk=20000):
        """→ (走到百分之几, 绕到几度（弧度，0 = 外侧 N，π/2 = side 那面）, 离中线多远 / 半径)"""
        P = np.asarray(P, float); U = np.zeros(len(P)); A = np.zeros(len(P)); R = np.zeros(len(P))
        for i in range(0, len(P), chunk):
            q = P[i:i + chunk]; d = np.linalg.norm(q[:, None] - self.C[None], axis=2); k = (d - self.r[None]).argmin(1); v = q - self.C[k]
            A[i:i + chunk] = np.arctan2((v * self.W[k]).sum(1), (v * self.N[k]).sum(1)); R[i:i + chunk] = np.linalg.norm(v, axis=1) / self.r[k]
            U[i:i + chunk] = self.u[k] + (v * self.T[k]).sum(1) / self.len
        return U, A, R

    def at(self, u, ang, k=1.):
        """管子面上的一点、朝外的方向、顺着管子的方向"""
        i = int(np.clip(np.searchsorted(self.u, u), 0, len(self.u) - 1)); n = self.N[i] * math.cos(ang) + self.W[i] * math.sin(ang)
        return self.C[i] + n * self.r[i] * k, n, self.T[i]


def shard(name, at, normal, along, L, W, T, bone, cols=('#fff2d6', '#e9c99a', '#b98f63'), off=.12, sink=.25, line=.8):
    """贴着皮肤的长菱形晶片：along = 长的方向；cols = 亮面、中间、暗面"""
    n = unit(np.asarray(normal, float)); x = np.asarray(along, float); x = unit(x - n * (x @ n)); y = np.cross(n, x)
    A = np.stack([x, y, n], 1)
    q = np.array([(L / 2, 0, 0), (-L / 2, 0, 0), (off * L, W / 2, 0), (off * L, -W / 2, 0), (off * L * .5, W * .04, T)], float)
    V = q @ A.T + np.asarray(at, float) - n * T * sink
    F = [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [0, 3, 1, 2]]
    ref = A @ np.array([.30, .62, .72])

    def face(ctx, c0):
        k = np.asarray(ctx.nrm, float) @ ref
        return np.where((k > .88)[:, None], rgb(cols[0]), np.where((k > .52)[:, None], rgb(cols[1]), rgb(cols[2])))
    return Part(name, V, F, skin=Skin(cols[1], face, shade=0.), bone=bone, sharp=14, keep=True, line=line,
                uv=np.c_[q[:, 0] / L + .5, np.full(5, .5)])


def plate(name, outline, at, normal, up, T, bone, inset=.62, cols=('#fff6de', '#f3dcae', '#c79a68'), dense=1., line=1., sink=.3):
    """磨出斜边的宝石片：outline 平面轮廓，中间一块平的台面，四周斜面"""
    n = unit(np.asarray(normal, float)); u = np.asarray(up, float); u = unit(u - n * (u @ n)); x = np.cross(u, n)
    O = np.asarray(outline, float); c = O.mean(0); k = len(O); A = np.stack([x, u, n], 1)
    loc = np.vstack([np.c_[O, np.zeros(k)], np.c_[(O - c) * inset + c, np.full(k, T)], np.c_[(O - c) * .8 + c, np.full(k, -T)]])
    V = loc @ A.T + np.asarray(at, float) - n * T * sink; F = []
    for i in range(k):
        j = (i + 1) % k; F += [[i, j, k + j, k + i], [2 * k + i, 2 * k + j, j, i]]
    F += [[k + i for i in range(k)], [2 * k + i for i in reversed(range(k))]]
    q = V[F[-2]]; m = sum(np.cross(q[i] - q[0], q[i + 1] - q[0]) for i in range(1, k - 1))
    if m @ n < 0: F = [list(reversed(f)) for f in F]
    ref = A @ np.array([-.35, .55, .76])

    def face(ctx, c0):
        d = np.asarray(ctx.nrm, float); t = d @ ref
        return np.where((d @ n > .97)[:, None], rgb(cols[0]), np.where((t > .72)[:, None], rgb(cols[0]) * .5 + rgb(cols[1]) * .5, np.where((t > .42)[:, None], rgb(cols[1]), rgb(cols[2]))))
    return Part(name, V, F, skin=Skin(cols[1], face, shade=0.), bone=bone, sharp=14, keep=True, dense=dense,
                line=np.r_[np.full(2 * k, line), np.zeros(k)], uv=np.full((3 * k, 2), .5))


def low_z(cw):
    """每一帧网格最低点有多高（1..span+1）"""
    import bpy
    from kit import anim as A
    info = cw.info
    if info.mesh_obj is None: return None
    ad = info.arm.animation_data; prev = ad.use_nla if ad else True
    if ad: ad.action = None; ad.use_nla = False
    dg = bpy.context.evaluated_depsgraph_get(); z = {}
    for f in range(1, cw.span + 2):
        A._apply_frame_pose_live(info, cw, f); z[f] = A._eval_mesh_min_z(info, dg)
    if ad: ad.use_nla = prev
    return z


def lift(cw, f, dz):
    rec = cw._slot('root', f); lv = cw.info.local_vec('root', (0., 0., dz)); rec['l'] = tuple(float(a + b) for a, b in zip(rec['l'], lv))


def keep_low(cw, change, only_up=False, lo=.0015):
    """change() 改姿势；改完以后每一帧的最低点还和改之前一样高（only_up：只在低于 lo 时抬），倒下的真躺在地上"""
    a = low_z(cw); change(); b = low_z(cw)
    if a is None: return
    for f in b:
        d = max(0., lo - b[f]) if only_up else max(a[f], lo) - b[f]
        if abs(d) > 1e-5: lift(cw, f, d)


def bump(cw, bone, axis, keys):
    """keys = [(进度, 度)]：在原来的转动上叠一条平滑的曲线"""
    ku, kd = [k[0] for k in keys], [k[1] for k in keys]
    for f in range(1, cw.span + 2):
        u = (f - 1) / cw.span; i = max(0, min(len(ku) - 2, int(np.searchsorted(ku, u, 'right')) - 1))
        t = min(1., max(0., (u - ku[i]) / max(1e-6, ku[i + 1] - ku[i]))); t = t * t * (3 - 2 * t)
        add_turn(cw, bone, f, axis, kd[i] * (1 - t) + kd[i + 1] * t)


def thin(m, deg=3.2, loc=.004, sc=.045, keep=()):
    """小到看不出来的动作通道整条拿掉（一条通道在成品里要占三百来个字节）；keep 里写 (动作, 骨头) 的不动"""
    def fn(cw):
        for b, d in cw._data.items():
            if b.startswith(('lid', 'prop')) or (cw.name, b) in keep or not d: continue
            q = np.array([v['q'] for v in d.values()], float); w = np.degrees(2 * np.arccos(np.clip(np.abs(q[:, 0]), 0, 1))).max()
            l = np.abs([v['l'] for v in d.values()]).max(); s = np.abs(np.array([v['s'] for v in d.values()]) - 1).max()
            for v in d.values():
                if w < deg: v['q'] = (1., 0., 0., 0.)
                if l < loc: v['l'] = (0., 0., 0.)
                if s < sc: v['s'] = (1., 1., 1.)
    return clip_tweak(m, fn)


def balls_d(P, balls):
    """每个点离每颗球面多远 → (n, 球数)"""
    b = np.asarray(balls, float); P = np.asarray(P, float)
    return np.linalg.norm(P[:, None] - b[None, :, :3], axis=2) - b[None, :, 3]


def fog(name, balls, bone, tris, cols=('#f0f7fc', '#b9d2e3'), up=.30, k=.006, voxel=.007, extra=None, layers=(), glow=.62, hide=None, eye=(0, 0, 1), over=1., dense=1., core=None, folds=(), ink_col='#5f7394', rim=None, gap=.020):
    """一团卷云：几颗圆球挨在一起。每颗的影子是一道干净的弯边（把亮的那块圆往 eye 那边挪一点，剩下的就是影子）；
    两朵挤在一起的沟里不描边；浅色朝下的地方自己发一点光，不会翻成深蓝。hide(P) → 0..1：陷进别的零件里的地方也不描边。
    core = 整团的中心：只有朝外的边和朝下的边描线，前面一朵盖在后面一大团上的地方不描（不然像一串珠子）；rim(P) → 0..1：另外甩出去的小绺照常描边。
    gap = 两朵之间多宽的一条沟不描；folds = [(哪一朵, 哪一朵, 从多高, 到多高, 半宽)]：两朵之间的沟里画一笔，从边上起、往里收尖"""
    c = Clay(k=k); balls = [tuple(map(float, b)) for b in balls]
    for x, y, z, r in balls: c.ell((x, y, z), (r, r, r * .96), bone=bone)
    if extra: extra(c)
    e = unit(np.asarray(eye, float)); lit_balls = np.array([(*(np.array(b[:3]) + e * b[3] * up), b[3] * over) for b in balls])

    def shade(ctx, col):
        d = balls_d(ctx.pos, lit_balls).min(1)
        c1 = mix(col, cols[1], (smoothstep(-.004, .012, d) * (1 - .8 * smoothstep(.40, .85, np.asarray(ctx.nrm[:, 2], float))))[:, None]); D = balls_d(ctx.pos, balls); z = np.asarray(ctx.pos[:, 2], float)
        for i, j, za, zb, w in folds:
            t = np.clip((z - za) / (zb - za), -1, 2); on = (t > -.6) & (t < 1) & (np.maximum(D[:, i], D[:, j]) < .022) & (np.delete(D, [i, j], 1).min(1) > -.004 if len(balls) > 2 else True)
            ww = w * np.clip(1 - np.clip(t, 0, 1), 0, 1) ** .55
            c1 = mix(c1, ink_col, (aa_mask(np.abs(D[:, i] - D[:, j]) * .62 - ww, .0016) * on)[:, None])
        return c1
    p = c.build(name, Skin(cols[0], shade, *layers, shade=.45), tris=tris, voxel=voxel, sym=False, face=False, dense=dense)
    p.bone, p.w = bone, None
    q = np.sort(balls_d(p.v, balls), 1); w = smoothstep(.1 * gap, gap, q[:, 1] - q[:, 0]) if len(balls) > 1 else np.ones(len(p.v))
    if core is not None:
        N = np.asarray(p.n, float); o = unit(np.asarray(p.v, float) - np.asarray(core, float)); w = w * np.maximum(smoothstep(.18, .55, (N * o).sum(1)), smoothstep(-.15, -.55, N[:, 2]))
    if rim is not None: w = np.maximum(w, np.clip(rim(np.asarray(p.v, float)), 0, 1))
    if hide is not None: w = w * (1 - np.clip(hide(np.asarray(p.v, float)), 0, 1))
    p.line = np.asarray(w, float) * .95 + .02
    lit(p, lambda P, N: glow * (.35 + .65 * smoothstep(.35, -.25, N[:, 2])))
    return p


def ink(view, side, lines, col, soft=.0018):
    """照着某个角度画线：view(P) → (横, 高)；side(P, N) → 这一点朝不朝那个角度；lines = [([(横, 高), …], 半宽), …]，两头收尖"""
    L = [(catmull(np.asarray(q, float), 40), w) for q, w in lines]

    def f(ctx, c0):
        x, z = view(ctx.pos); on = side(ctx.pos, ctx.nrm); m = np.zeros(len(x))
        for q, w in L:
            lo, hi = q.min(0) - .03, q.max(0) + .03; s = on & (x > lo[0]) & (x < hi[0]) & (z > lo[1]) & (z < hi[1])
            if not s.any(): continue
            d = np.hypot(x[s, None] - q[None, :, 0], z[s, None] - q[None, :, 1]); i = d.argmin(1); u = i / (len(q) - 1)
            ww = w * np.sin(np.pi * np.clip(u * .80 + .10, 0, 1)) ** .7
            m[s] = np.maximum(m[s], aa_mask(d[np.arange(len(i)), i] - ww, soft))
        return mix(c0, col, m[:, None])
    return f
