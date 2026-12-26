# 大鬃毛（极地卫士、雪原虎、雪牦牛用；下划线开头，all.js 不会把它当怪兽）：
#   一大团圆润的毛当底子，边上十几个胖胖的弯毛尖从里面顺着长出来：根和底子平平地接上（看不出缝），尖翘出去、收成真的一个尖。
#   尖是直接算出来的面，不过体素、不减面，所以少少几个三角形边也是顺的；描边只描翘出去的那一截，毛团中间没有乱线。
import numpy as np
from kit.base import F32, Part, Skin, catmull, mirror, rgb, smoothstep, unit
from kit.paint import aa_mask
from mons._mon38 import Fur, soft_nrm

FAT = (.80, 1., 1., .92, .74, .42, 0.)                      # 一个毛尖从根到尖的宽窄


class Mane(Fur):
    def __init__(self, k=.05, drop=(0, 0, -.020)):
        super().__init__(k=k, drop=drop)
        self.V, self.F, self.N, self.L, self.P_, self.UV, self.info, self.flat = [], [], [], [], [], [], [], []
        self.nv = 0

    def leaf(self, pts, w, t=.036, hug=.45, both=False, prof=FAT, n=7, low=None, shade=.0, cup=.18, face=None, line=1., tone=0, sink=.55, only=0):
        """pts 根 → 尖（两三个点，前 hug 成贴着毛团走）；w 半宽、t 半厚；low 哪一边是背光面（方向，默认朝下）；shade 背光那一弯多宽（0 没有）；
        face 尖上那一段的正面朝哪（不写就顺着毛团）；tone 这一绺用第几个颜色；only 1 / -1 只要那一边"""
        P0 = np.asarray(pts, float); u = np.linspace(0, 1, n)[:, None]
        line0 = catmull(P0, n)
        S, N = self.snap(line0); N = unit(np.asarray(N, float)); S = np.asarray(S, float)
        g = smoothstep(hug, 1., u)
        pr = np.interp(u[:, 0], np.linspace(0, 1, len(prof)), prof)
        P = S * (1 - g) + line0 * g
        P = P + N * t * (-sink + (sink + .12) * smoothstep(.0, hug + .1, u))     # 根沉在毛团里，走出来的时候刚好浮到面上
        T = unit(np.gradient(P, axis=0))
        if face is not None: N = unit(N * (1 - g) + unit(np.asarray(face, float)) * g)
        N = unit(N - T * np.einsum('ij,ij->i', N, T)[:, None]); B = np.cross(T, N)
        W = (w * pr)[:, None]; H = (t * np.maximum(pr, .0) ** .8)[:, None]
        d = np.array([0, 0, -1.]) if low is None else unit(np.asarray(low, float))
        sg = np.sign(np.einsum('ij,j->i', B, d).mean()) or 1.
        L_ = P - B * W - N * W * cup; R_ = P + B * W - N * W * cup; Tp = P + N * H
        own = smoothstep(.15, .60, u)                                              # 根上的法线用毛团的，走到尖才是自己的
        S0N = np.asarray(self.snap(P)[1], float)
        nl = unit(S0N * (1 - own) + (N * .50 - B * .87) * own); nr = unit(S0N * (1 - own) + (N * .50 + B * .87) * own)
        nt = unit(S0N * (1 - own * .7) + N * own * .7)
        bl, br = unit(-N * .55 - B * .85), unit(-N * .55 + B * .85)
        ln = (line * smoothstep(.20, .55, u))[:, 0]
        arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        V, Nn, Ln, F, UV, FL = [], [], [], [], [], []
        # 上面三条线、底下两条线，各摊平成一条：贴图不用再剪
        for i in range(n - 1):
            V += [L_[i], Tp[i], R_[i]]; Nn += [nl[i], nt[i], nr[i]]; Ln += [ln[i]] * 3; UV += [(u[i, 0], -sg), (u[i, 0], 0.), (u[i, 0], sg)]
            FL += [(arc[i], -W[i, 0] * 1.05), (arc[i], 0.), (arc[i], W[i, 0] * 1.05)]
        t0 = len(V); V.append(P[-1]); Nn.append(unit(T[-1] + N[-1] * .6)); Ln.append(ln[-1]); UV.append((1., 0.)); FL.append((arc[-1], 0.))
        for i in range(n - 2):
            q = i * 3
            for j in (0, 1): F += [[q + j, q + j + 1, q + j + 4], [q + j, q + j + 4, q + j + 3]]
        q = (n - 2) * 3; F += [[q, q + 1, t0], [q + 1, q + 2, t0]]
        k0 = len(V); wm = .5 + W.max()
        for i in range(n - 1):
            V += [L_[i], R_[i]]; Nn += [bl[i], br[i]]; Ln += [ln[i]] * 2; UV += [(u[i, 0], 2.)] * 2
            FL += [(arc[i], wm - W[i, 0]), (arc[i], wm + W[i, 0])]
        t1 = len(V); V.append(P[-1]); Nn.append(unit(T[-1] - N[-1] * .6)); Ln.append(ln[-1]); UV.append((1., 2.)); FL.append((arc[-1], wm))
        for i in range(n - 2):
            q = k0 + i * 2; F += [[q, q + 3, q + 1], [q, q + 2, q + 3]]
        q = k0 + (n - 2) * 2; F += [[q, t1, q + 1]]
        F += [[0, 2, 1]]                                                                                    # 根上那个口子（埋在毛团里）
        V, Nn, F, FL = np.array(V), np.array(Nn), np.array(F), np.array(FL)
        q = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        if np.einsum('ij,ij->i', q[:-1], Nn[F[:-1]].mean(1)).sum() < 0: F = F[:, ::-1]
        sides = ((1, -1) if both else ((only,) if only else (1,)))
        for s in sides:
            m = np.array([s, 1., 1.]); f = F if s > 0 else F[:, ::-1]
            self.V.append(V * m); self.N.append(Nn * m); self.L.append(np.array(Ln)); self.F.append(f + self.nv); self.UV.append(np.array(UV)); self.flat.append(FL + (len(self.info) * 1., 0))
            self.P_.append(np.full(len(V), len(self.info))); self.nv += len(V)
            self.info.append(dict(P=P * m, B=B * m * sg, N=N * m, W=W[:, 0], shade=shade, tone=tone, tip=P[-1] * m))
        return self

    def tones(self, cols, shade, soft=.0030, lift=None):
        """毛尖自己的颜色：第几个调子，背光的那一弯，靠根慢慢化进毛团的颜色里（ctx.prim = 第几绺）"""
        info = self.info

        def f(ctx, cur):
            P = ctx.pos.astype(float); out = cur
            for i, k in enumerate(info):
                j = np.where(ctx.prim == i)[0]
                if len(j) == 0: continue
                q = P[j]; Q = catmull(np.column_stack([k['P'], k['B'], k['W']]), 25); C, B, W = Q[:, :3], unit(Q[:, 3:6]), np.maximum(Q[:, 6], 1e-4)
                D = ((q[:, None] - C[None]) ** 2).sum(2); a = D.argmin(1); u = a / 24.
                s = np.einsum('ij,ij->i', q - C[a], B[a])                       # 往背光那一边走了多少（米）
                g = smoothstep(.22, .50, u)
                col = out[j]
                if cols[k['tone']] is not None: col = col + (rgb(cols[k['tone']]) - col) * g[:, None]
                if k['shade'] > 0:
                    e = W[a] * (1 - 2 * k['shade'] * np.sin(np.pi * np.clip((u - .15) / .85, 0, 1)) ** .7)   # 一弯：根和尖细，中间宽
                    col = col + (rgb(shade) - col) * (aa_mask(e - s, soft) * smoothstep(.30, .52, u))[:, None]
                out = out.copy() if out is cur else out
                out[j] = col
            return out
        return f

    def parts(self, name, skin, tris, leaf_layers=(), voxel=.012, soft=.35, bone='head', lines=.9):
        """→ [毛团, 毛尖]。毛团只有几颗球揉成的大形；毛尖合成一块"""
        core = self.base.build(name, skin, tris=tris, voxel=voxel, face=False); core.line = lines
        sk = Skin(skin.base, *skin.layers, *leaf_layers, shade=skin.shade); sk.ao = getattr(skin, 'ao', 1.)
        lv = Part(name + '_tips', np.vstack(self.V), np.vstack(self.F), skin=sk, bone=bone, n=unit(np.vstack(self.N)), prim=np.concatenate(self.P_).astype(int),
                  uv=np.vstack(self.UV), line=np.concatenate(self.L), keep=True)
        lv._flat = np.vstack(self.flat)
        print('mane', name, 'core', len(core.f), 'tips', len(lv.f), 'leaves', len(self.info))
        return [core, lv]


def zig(xs, amp, n, phase=0.):
    """一排毛尖的锯齿：-1..1 的三角波（一边长一边短，像顺着风的毛）"""
    q = np.mod(xs * n + phase, 1); return amp * np.where(q < .7, q / .7, (1 - q) / .3)


def snout_soft(part, y0, z0, z1, x1=.135):
    """嘴筒两边从正面看是一圈轮廓，照描就像脸上扣了一个球：嘴筒上（y 比 y0 靠前）只有下巴底下留线，z0 以下全描、z1 以上几乎不描"""
    V = np.asarray(part.v, float); on = smoothstep(-y0 - .03, -y0 + .01, -V[:, 1]) * (1 - smoothstep(x1, x1 + .03, np.abs(V[:, 0]))) * smoothstep(z0, z1, V[:, 2])
    part.line = np.asarray(part.line, float) * np.ones(len(V)) * (1 - .95 * on)
    return part
