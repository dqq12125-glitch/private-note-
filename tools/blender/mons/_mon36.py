# 第 mon-36 批（五只坐骑）自用的小工具（下划线开头，all.js 不会把它当怪兽）
import math
import numpy as np
from kit import *
from kit.base import Part
from kit.parts import _tube_mesh, _wrap_part
from mons._mon34 import face_dense, thin_decals, lift_lids, unfold, lean_tracks, limit, quad_ride, side_marks, ring_marks
from mons._fly43 import R, X, Y, Z, ss, Wing, raise_, sweep, pitched
from mons._ride43 import ride_clips, steps


def rot_m(rot):
    """绕 X、Y、Z（度）依次转"""
    a, b, c = np.radians(rot)
    Rx = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    Ry = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    Rz = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    return Rz @ Ry @ Rx


def blob(name, c, r, skin, bone='body', rot=(0, 0, 0), e=1.0, nu=12, nv=8, M=None, line=1.):
    """超椭球：e=1 是椭球，e 越小越方（铠甲片、爪子、扣子用），面数直接由 nu、nv 定"""
    M = rot_m(rot) if M is None else np.asarray(M, float)
    sp = lambda v: np.sign(v) * np.abs(v) ** e
    r = np.asarray(r, float)
    V, N, UV = [], [], []

    def put(a, b):
        p = np.array([sp(math.cos(b)) * sp(math.cos(a)), sp(math.cos(b)) * sp(math.sin(a)), sp(math.sin(b))]) * r
        n = np.sign(p) * np.abs(p / r) ** (2 / e - 1) / r if e < 2 else p / r
        V.append(M @ p + c); N.append(M @ unit(n))
        UV.append((b / math.pi + .5, a / (2 * math.pi)))
    put(0, -math.pi / 2)
    for j in range(1, nv):
        b = -math.pi / 2 + math.pi * j / nv
        for i in range(nu):
            put(2 * math.pi * (i + .5) / nu, b)
    put(0, math.pi / 2)
    top = len(V) - 1
    k = lambda i, j: 1 + (j - 1) * nu + i % nu
    F = [[0, k(i + 1, 1), k(i, 1)] for i in range(nu)]
    for j in range(1, nv - 1):
        F += [[k(i, j), k(i + 1, j), k(i + 1, j + 1), k(i, j + 1)] for i in range(nu)]
    F += [[k(i, nv - 1), k(i + 1, nv - 1), top] for i in range(nu)]
    return Part(name, np.array(V), F, skin, bone=bone, n=np.array(N), uv=np.array(UV), line=line)


def tube(name, pts, r, skin, bone='body', segs=6, samples=4, bones=None, up=(0, 0, 1), cap=.4):
    mesh = _tube_mesh(pts, r, segs=segs, samples=samples, round_cap=cap, up=up)
    return _wrap_part(name, *mesh, skin, bone=bone, bones=bones)


def spiral(cen, n, r, turns=1.6, a0=0., hand=1, m=20):
    """cen 处、法线 n 的小圆盘上画一个卷（卷毛用），返回点列"""
    cen = np.asarray(cen, float); n = unit(n)
    u = unit(np.cross(n, (0, 0, 1) if abs(n[2]) < .9 else (1, 0, 0))); v = np.cross(n, u)
    out = []
    for t in np.linspace(0, 1, m):
        a = a0 + hand * t * turns * 2 * math.pi
        rr = r * (.82 - .68 * t)
        out.append(tuple(cen + u * math.cos(a) * rr + v * math.sin(a) * rr))
    return out


def art_eye(side=1, size=128, iris='#2fa57f', top='#0f5b52', low=None, pupil='#0c2e2b', rim='#562516', sclera='#ffffff', fill=(.86, .90),
            ir=(.70, .84), look=(-.10, 0.), pr=(.34, .42), lid=.13, edge=.075, hl=(.30, .13), light=(-.28, .28), aa=4):
    """照原画画的大眼睛：外圈细边、露一条白眼白、上深下亮的大眼仁、竖瞳孔、两点高光、上眼皮粗一道。
    fill 眼睛占贴片多大，ir 眼仁占眼睛多大，look 眼仁往哪偏（负的往鼻子那边）"""
    from kit.face import VectorCanvas, _brighten, _draw_highlights
    cv = VectorCanvas(size, size, aa=aa)
    s = 1. if side >= 0 else -1.
    rx, ry = fill
    eye = cv.sd_ellipse(0., 0., rx, ry)
    cv.fill(eye, sclera)
    cv.push_clip(eye)
    ix, iy = s * look[0] * rx, look[1] * ry
    irx, iry = ir[0] * rx, ir[1] * ry
    sd = cv.sd_ellipse(ix, iy, irx, iry)
    cv.fill_gradient(sd, rgb(top), rgb(iris), p0=(ix, iy + iry * .45), p1=(ix, iy - iry * .25))
    cv.push_clip(sd)
    cv.fill(cv.sd_ellipse(ix, iy - iry * .62, irx * .72, iry * .34), rgb(low) if low else _brighten(rgb(iris), .30), alpha=.9, soft=.05)
    cv.pop_clip()
    cv.fill(cv.sd_ellipse(ix, iy + iry * .04, irx * pr[0] / .7, iry * pr[1] / .7), pupil)
    cv.stroke(sd, rim, width=.035)
    _draw_highlights(cv, ix, iy + iry * .08, irx, iry, light, '#ffffff', big_r=hl[0], small_r=hl[1])
    cv.pop_clip()
    cv.stroke(eye, rim, width=edge)
    if lid:
        t = np.linspace(.12, .88, 11) * math.pi
        cv.stroke_curve([(rx * math.cos(a), ry * math.sin(a)) for a in t], rim, w0=lid, w1=lid, taper=.4, samples=40)
    return cv.render()


def lift_eyes(m, up=.0035):
    """眼睛贴片往外抬一点，压住嘴巴贴片的透明角"""
    for p in m.parts:
        if p.name in ('eye.L', 'eye.R'):
            p.v = np.asarray(p.v, float) + unit(np.asarray(p.n, float)) * up


def fix_normals(m):
    """减面以后，凹缝里有些小三角的法线和面朝向反了（会黑一块）：那几个点的法线往面的真实朝向掰回来"""
    k = 0
    for p in m.parts:
        if p.n is None or p.sharp is not None or p.name.startswith(('eye', 'lid', 'face_', 'mouth')):
            continue
        V, N = np.asarray(p.v, float), np.array(p.n, float)
        T = np.array([t for f in p.f for t in ([f] if len(f) == 3 else [[f[0], f[1], f[2]], [f[0], f[2], f[3]]])], int)
        cr = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
        _, w = np.unique(np.round(V, 5), axis=0, return_inverse=True); w = np.asarray(w).reshape(-1)
        G = np.zeros((w.max() + 1, 3))
        for i in range(3):
            np.add.at(G, w[T[:, i]], cr)
        G = unit(G)[w]
        for _ in range(4):
            bad = np.sum(unit(cr) * N[T].mean(1), 1) < .06
            if not bad.any():
                break
            q = np.isin(w, np.unique(w[T[bad]]))
            f = np.zeros_like(G); np.add.at(f, w[T[bad]].reshape(-1), np.repeat(unit(cr[bad]), 3, 0))
            N[q] = unit(N[q] + .5 * G[q] + .5 * f[w[q]]); k += int(bad.sum())
        p.n = N
    print('normals', k)


def finish(m, dense=None, lids=True, skip=()):
    """收尾：脸上贴片减面、身上贴图自己展开"""
    if dense:
        tex_dense(m, dense)
    face_dense(m, eye=2.0, lids=1.5, other=2.0)
    if lids:
        lift_lids(m, 1.14, .003)
    thin_decals(m, names=('lid', 'face_'))
    n = {}
    for p in m.parts:
        k = p.name.split('.')[0].rstrip('0123456789')
        n[k] = n.get(k, 0) + sum(len(f) - 2 for f in p.f)
    print('PARTS', sum(n.values()), ' '.join(f'{a}:{b}' for a, b in sorted(n.items(), key=lambda q: -q[1])))
    unfold(m, skip=skip)
    fix_normals(m)
    return m


def flat_paws(m, c, foot_y, x, front=True, back=False, z=.05):
    """给爪子单独一根骨头 toe.*：蹲下时腿往前倒，爪子反着转回来，脚掌一直平贴着地"""
    for k, on, y in (('fl', front, foot_y[0]), ('bl', back, foot_y[1])):
        if not on:
            continue
        m.bone('toe.' + k, 'leg.' + k, (x, y, z), (x, y - .09, .02), both=True)
        for q in (k, k[0] + 'r'):
            c.prims[c.prim_id('paw.' + q)].bones = ['toe.' + q]


def ride36(m, front=50., tilt=2., swim=None, extra=None, fix=None, span=24):
    """四脚坐骑：kneel = 前腿往前伸 front 度、爪子反转同样的度数保持平放，后腿原地压短，身子跟着落下去，停在最低处；
    swim(P, u) 给了就做游泳循环。落多低按骨头位置算，爪子不离地也不进地"""
    B = m.bones
    hf, tf, hb = (np.array(B[b][1]) for b in ('leg.fl', 'toe.fl', 'leg.bl'))

    def drop(deg):
        a, v = math.radians(-deg), tf - hf
        return hf[2] + v[1] * math.sin(a) + v[2] * math.cos(a) - tf[2]

    def kneel(P, u):
        q = ss(u / .92)
        d = drop(front * q)
        P('body', R(X, tilt * q), loc=(0, 0, -d))
        P('head', R(X, -tilt * q))
        sq = 1 - d / hb[2]
        for k in 'lr':
            P('leg.f' + k, R(X, -front * q), loc=(0, 0, -d))
            P('toe.f' + k, R(X, front * q))
            P('leg.b' + k, loc=(0, 0, -d), scale=(1 + .16 * q, sq, 1 + .16 * q))
        if extra:
            extra(P, 'kneel', u)

    def fixed(cw):
        for b in [b for b in cw._data if b.startswith('toe.')]:
            cw._data.pop(b)
        if fix:
            fix(cw)
    print('KNEEL 身子落下', round(drop(front), 3))
    table = {'kneel': (span, False, [1, 5, 9, 13, 17, 20, 23, span + 1], kneel)}
    if swim:
        table['swim'] = (32, True, steps(32, 10), swim)
    return ride_clips(m, table, fix=fixed)


def calm_tail(cw, up=24, yaw=26, bones=('tail1', 'tail2')):
    """尾巴别甩到骑手背上"""
    for b in bones:
        limit(cw, b, pitch=(-up, 4), yaw=yaw)


# ---- 成片的叶子、成绺的长毛：每片只有十几个三角形，所有的共用一小张画，正反两面都有颜色 ----
def cards(name, items, img, K, bone, rings=(0., .35, .70), prof=(.62, 1., .70), line=1.):
    """items = [dict(p=[中线上的点], w=半宽, th=厚, up=正面朝哪, v=用第几格的颜色, both=左右都要吗), …]，并成一个零件。
    截面是个扁菱形，最后收成一个尖；img 横着 K 格，每格从下（根）到上（尖）画着一片"""
    from kit.base import catmull
    V, F, UV = [], [], []
    n = len(rings)
    for it in items:
        C = catmull(np.asarray(it['p'], float), 40)
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); L /= L[-1]
        t = np.array(list(rings) + [1.])
        P = np.stack([np.interp(t, L, C[:, i]) for i in range(3)], 1)
        T = unit(np.stack([np.interp(np.clip(t + .06, 0, 1), L, C[:, i]) - np.interp(np.clip(t - .06, 0, 1), L, C[:, i]) for i in range(3)], 1))
        U = np.broadcast_to(np.asarray(it.get('up', (0, 0, 1)), float), P.shape)
        U = unit(U - (U * T).sum(1, keepdims=True) * T); S = np.cross(T, U)
        w, th, k0 = it['w'], it.get('th', .012), len(V)
        v, u = [], []
        for i in range(n):
            a, b = S[i] * w * prof[i], U[i] * th * (.4 + .6 * prof[i])
            v += [P[i] - a, P[i] + b, P[i] + a, P[i] - b * .6]
            c = it.get('v', 0) + .5
            u += [((c - .46 * prof[i]) / K, .02 + .96 * t[i]), (c / K, .02 + .96 * t[i]), ((c + .46 * prof[i]) / K, .02 + .96 * t[i]), (c / K, .02 + .96 * t[i])]
        v.append(P[n]); u.append(((it.get('v', 0) + .5) / K, .98))
        f = []
        for i in range(n - 1):
            for j in range(4):
                a, b, c_, d = i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j
                f += [[a, b, c_], [a, c_, d]]
        f += [[(n - 1) * 4 + j, (n - 1) * 4 + (j + 1) % 4, n * 4] for j in range(4)]
        v = np.array(v); f = np.array(f)
        cr = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
        if float(np.sum((v[f].mean(1) - v.mean(0)) * cr)) < 0:
            f = f[:, ::-1]
        V += list(v); UV += u; F += (f + k0).tolist()
        if it.get('both', True):
            k1 = len(V)
            V += list(v * (-1, 1, 1)); UV += u; F += (f[:, ::-1] + k1).tolist()
    p = Part(name, np.array(V), F, skin=Skin('#4f8f4a'), bone=bone, keep=True, line=line, img=img, img_uv=np.array(UV))
    p.uv = np.zeros((len(V), 2))
    v, f = p.v, np.asarray(F, int); cr = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); N = np.zeros_like(v)
    for i in range(3):
        np.add.at(N, f[:, i], cr)
    p.n = unit(N)
    return p


def leaf_img(cols, dark, w=48, h=96, vein=.05):
    """叶子的画：每格一片 (暗的半边, 亮的半边)，中间一条主脉、几条斜的侧脉"""
    from kit.face import VectorCanvas
    out = []
    for a, b in cols:
        cv = VectorCanvas(w, h, aa=4)
        cv.fill_all(a)
        cv.fill(cv.sd_polygon([(-1.1, -1.1), (0, -1.1), (0, 1.1), (-1.1, 1.1)]), b)
        cv.stroke_curve([(0, -1), (0, 0), (0, .95)], dark, w0=vein * 2, w1=vein, taper=0, samples=20)
        for y in (-.55, -.12, .28):
            for s in (1, -1):
                cv.stroke_curve([(0, y), (s * .34, y + .13), (s * .66, y + .34)], dark, w0=vein * .9, w1=vein * .5, taper=.3, samples=14)
        out.append(cv.render())
    return np.concatenate(out, 1)


def lock_img(cols, root, w=40, h=80):
    """一绺毛的画：每格 (底色, 一道亮的)，根上暗"""
    from kit.face import VectorCanvas
    out = []
    for i, (a, b) in enumerate(cols):
        cv = VectorCanvas(w, h, aa=4)
        cv.fill_gradient(cv.sd_polygon([(-1.2, -1.2), (1.2, -1.2), (1.2, 1.2), (-1.2, 1.2)]), root, a, p0=(0, -.95), p1=(0, -.15))
        s = 1 if i % 2 else -1
        if b:
            cv.stroke_curve([(s * .10, -.5), (s * .34, 0), (s * .12, .62)], b, w0=.20, w1=.10, taper=.5, samples=24)
        out.append(cv.render())
    return np.concatenate(out, 1)
