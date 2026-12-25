# 浪涛王：盘在地上的蓝色海蛇王。脖子从前面竖起来，身子在地上绕一圈，里面那一段往上爬、在右后方压过外圈，接着变成往上翘的尾巴，
# 末端是一把大尾鳍；头戴金冠，腮边两扇鳍，脖子前面浅色肚皮镶金边，脖子后面和盘圈脊上一根根细长的金水晶
from kit import *
from mons._swim44 import *
import math
import numpy as np

BLUE, BELLY, DEEP, GOLD, INK = '#1f73bc', '#d9effc', '#18548f', '#fed458', '#122c49'
FINL, TEAL, NAVY = '#93c5e2', '#58bad2', '#1d3f6b'

# 脖子中线：从头里往下，中段往后弯，底端落在地上（上细下粗）
NECK = [(0, -.04, .72, .098), (0, .02, .61, .10), (0, .04, .49, .112), (-.01, -.02, .36, .126), (-.02, -.12, .24, .138),
        (-.02, -.19, .16, .14)]
# 盘圈 + 尾巴：从脖子底下往右绕地上一圈（z .14 左右），回到左前方以后从脖子后面往上爬，在右后方压过外圈，变成尾巴往上翘（S 形，往外斜）
COIL = [(-.03, -.15, .15, .13), (.1, -.22, .15, .155), (.25, -.13, .155, .163), (.31, .05, .16, .168), (.2, .21, .165, .17),
        (.0, .26, .165, .17), (-.2, .2, .165, .165), (-.3, .04, .17, .16), (-.27, -.06, .2, .152), (-.14, -.04, .25, .145),
        (.0, .02, .29, .138), (.12, .08, .32, .13), (.22, .12, .36, .12), (.31, .14, .43, .105), (.37, .15, .55, .09),
        (.36, .16, .66, .074), (.31, .16, .75, .056)]
HP, S = np.array([0, -.06, .70]), 1.1                       # 头整体放大一点（原画里头和冠都大）
hs = lambda *v: tuple(HP + (np.asarray(v, float) - HP) * S)
# 真正拿来蒙皮的是一整条：脖子下半截 → 前面贴地拐弯 → 盘圈 → 尾巴，中间没有接头
# （往里爬的那个弯藏在脖子后面，比 COIL 拐得圆一点，拉直时才顺）
LONG = NECK[:4] + [(-.02, -.1, .262, .135), (-.014, -.146, .216, .139), (.006, -.184, .184, .143), (.038, -.21, .164, .148),
                    (.081, -.22, .153, .153), (.133, -.209, .15, .157)] + COIL[2:6] + [
    (-.2, .2, .165, .165), (-.31, .07, .168, .16), (-.292, -.066, .188, .153), (-.18, -.115, .23, .147),
    (-.055, -.055, .275, .139)] + COIL[11:]


def eased(pts, sigma=.04, n=60):
    """中线再揉一揉：拐弯摊匀，不在一个点上猛拐"""
    g = Path(pts, n=640)
    s = np.linspace(0, 1, 1200)
    X = np.column_stack([g.at(s), g.rad(s)])
    k = int(4 * sigma / (s[1] * g.L))
    q = np.exp(-.5 * (np.arange(-k, k + 1) * s[1] * g.L / sigma) ** 2)
    E = np.vstack([2 * X[0] - X[k:0:-1], X, 2 * X[-1] - X[-2:-k - 2:-1]])
    X = np.stack([np.convolve(E[:, j], q / q.sum(), 'valid') for j in range(4)], 1)
    return [tuple(v) for v in X[np.linspace(0, 1199, n).round().astype(int)]]


LONG = eased(LONG)


class Serpent(Coil):
    """一根中线、一张皮：每个点知道自己在第几段、朝哪边（不用按最近点去猜），拉直以后不会认错、不会翻出黑洞。
    拉长时一节节摆成：脖子底下先拐到身子朝后，然后往后伸；thin = {第几节: 从这节起缩成几成}，越往后越细"""

    def __init__(self, m, path, n, f0, c, dirs, down=None, turn=.34, thin=None):
        super().__init__(m, path, n=n, f0=f0, c=c)
        self.dirs, self.turn = dirs, turn
        B = interp_keys(down or dirs, self.mid)               # 拉直时转到正下方的方向
        self.B0 = unit(B - self.T0 * (B * self.T0).sum(1, keepdims=True))
        self.k = np.array([(thin or {}).get(i, 1.) for i in range(n)])
        self.size = np.cumprod(self.k)
        t = np.atleast_2d(path.tan(f0))[0]
        self.pit00 = math.atan2(t[2], t[1])                  # 脖子根往下往前的坡（过了竖直，小于 -90 度）

    def frame(self, f):
        """中线上：中心、切线、肚皮朝向、侧面"""
        C, T = self.p.at(f), self.p.tan(f)
        B = interp_keys(self.dirs, f)
        B = unit(B - T * (B * T).sum(1, keepdims=True))
        return C, T, B, np.cross(T, B)

    def skin(self, name, skin, f_a, rows, weights, calm, grow=(.055, .9), side=16, cuts=4):
        """沿中线一圈圈铺皮，一圈 side 段（中间那个点正对肚皮，接缝在背上）。f_a = 从哪起：这头插在脖子里，
        grow[0] 米里从 grow[1] 倍长到足寸；尾尖收圆。uv = (弧长, 绕一圈)，上色按它画；
        贴图也按它摊平成 cuts 条（盘着的时候里侧叠在一起，按形状摊会叠出花斑）"""
        path, L = self.p, self.p.L
        g = np.linspace(f_a, 1, 1200)
        T = path.tan(g)
        bend = np.concatenate([[0], np.cumsum(np.arccos(np.clip((T[1:] * T[:-1]).sum(1), -1, 1)))])
        A = bend * .11 + (g - f_a) * L                       # 弯的地方圈密一点
        f = np.interp(np.linspace(0, A[-1], rows), A, g)
        r = path.rad(f) * (grow[1] + (1 - grow[1]) * smoothstep(0, grow[0], (f - f_a) * L))
        out = np.zeros(rows)                                  # 超出末端多远
        re = float(r[-1])
        f = np.concatenate([f, [1, 1, 1]]); r = np.concatenate([r, [re * .86, re * .5, re * .02]])
        out = np.concatenate([out, [re * .45, re * .8, re * .97]])
        f, r, out = np.append(f[0], f), np.append(r[0] * .02, r), np.append(0, out)      # 起头也封上
        C, T, B, N = self.frame(f)
        C = C + T * out[:, None]
        R, W = len(r), side + 1
        a = np.linspace(-np.pi, np.pi, W)
        # 圈的起点一路不打转（跟着肚皮转的话，脖子根那里一圈拧到下一圈，拧出黑褶）；肚皮在哪另外按角度记
        M = [B[0]]
        for t in T[1:]:
            M.append(unit(M[-1] - t * (M[-1] @ t)))
        M = np.array(M)
        ring = np.cos(a)[None, :, None] * M[:, None] + np.sin(a)[None, :, None] * np.cross(T, M)[:, None]
        around = np.arctan2((ring * N[:, None]).sum(2), (ring * B[:, None]).sum(2)) / (2 * np.pi) % 1.
        slope = np.gradient(r, np.maximum.accumulate(f * L + out + np.arange(R) * 1e-6))
        n = unit(ring - T[:, None] * np.clip(slope, -3, .3)[:, None, None])
        # 盘得太紧的地方，里侧会翻过转弯的圆心、自己叠起来（缝里冒黑丝）：
        # calm(弧长) = 露在外面的那几处（1）往中线收到刚好不翻；藏在里面的（0）不动，拉直以后更圆。叠着的地方都不描边
        K = np.gradient(path.tan(g), g * L, axis=0)
        K = np.stack([np.interp(f, g, K[:, k]) for k in range(3)], 1)
        fold = (ring * K[:, None]).sum(2) * r[:, None]        # >1 = 翻过了圆心
        line = 1 - smoothstep(.65, .95, fold)
        tame = 1 - calm(f)[:, None] * (1 - 1 / np.maximum(1, fold / .88))
        V = C[:, None] + ring * (r[:, None] * tame)[:, :, None]
        s = f * L + out
        at = np.linspace(0, R - 1, cuts + 1).round().astype(int)
        vs, ns, uvs, flat, lines, F, ff = [], [], [], [], [], [], []
        for c, (x, y) in enumerate(zip(at[:-1], at[1:])):
            k = np.arange(x, y + 1)
            b = sum(len(v) for v in vs)
            vs.append(V[k].reshape(-1, 3)); ns.append(n[k].reshape(-1, 3)); lines.append(line[k].ravel()); ff.append(np.repeat(f[k], W))
            uvs.append(np.stack([np.repeat(f[k], W), around[k].ravel()], 1))
            flat.append(np.stack([np.repeat(s[k], W), np.tile(a, len(k)) * float(path.rad(f[k]).mean()) + c * 3.], 1))
            idx = b + np.arange(len(k) * W).reshape(len(k), W)
            F += [[idx[i, j], idx[i, j + 1], idx[i + 1, j + 1], idx[i + 1, j]] for i in range(len(k) - 1) for j in range(side)]
        V, n = np.vstack(vs), np.vstack(ns)
        q = F[len(F) // 3]
        if np.cross(V[q[1]] - V[q[0]], V[q[2]] - V[q[0]]) @ n[q[0]] < 0:
            F = [x[::-1] for x in F]
        ff = np.concatenate(ff)
        part = Part(name, V, F, skin=skin, n=n, uv=np.vstack(uvs), line=np.concatenate(lines))
        part._flat = np.vstack(flat)
        part.w = {k: v.astype(F32) for k, v in weights(ff).items() if v.max() > .002}
        return part

    def pose(self, p, yaw, z, q=1.):
        from mathutils import Matrix, Quaternion
        prev, h, k = Quaternion(), float(self.P[0][2]), 1.
        for i, nm in enumerate(self.names):
            s = float(self.s[i])
            k *= 1 + (self.k[i] - 1) * q
            L = float(self.len[i]) * k
            if s < self.turn:
                pit = self.pit00 * (1 - ss(s / self.turn))
            else:
                dz = max(-.6 * L, min(.6 * L, float(z(s + self.len[i] / 2, self.rad[i] * k)) - h))
                pit = math.asin(dz / L)
            h += L * math.sin(pit)
            y = float(yaw(s))
            t = np.array((math.sin(y) * math.cos(pit), math.cos(y) * math.cos(pit), math.sin(pit)))
            b = np.array((math.sin(y) * math.sin(pit), math.cos(y) * math.sin(pit), -math.cos(pit)))
            F0 = np.stack([self.T0[i], self.B0[i], np.cross(self.T0[i], self.B0[i])], 1)
            F1 = np.stack([t, b, np.cross(t, b)], 1)
            W = Matrix((F1 @ F0.T).tolist()).to_quaternion()
            loc = prev.inverted() @ W
            if loc.w < 0:
                loc.negate()
            ax, an = loc.to_axis_angle()
            p.rad(nm, (tuple(ax), an * q), scale=1 + (self.k[i] - 1) * q)
            prev = W


def uv_belly(col, half, edge=None, edge_w=.012, soft=.003, alpha=1., rad=None, f0=0.):
    """肚皮条：按皮自己的走向画（uv.u = 弧长，uv.v = 绕一圈，0 是正肚皮），half = [(弧长, 往两边各多少度), …]"""
    def layer(ctx, cur):
        f, v = ctx.uv[:, 0], ctx.uv[:, 1]
        ang = 2 * np.pi * np.minimum(v, 1 - v)
        sd = (ang - np.radians(interp_keys(half, f)[:, 0])) * rad(f)
        out = cur
        if edge is not None:
            out = mix(out, edge, (aa_mask((sd - edge_w).astype(F32), soft) * alpha)[:, None])
        return mix(out, col, (aa_mask(sd.astype(F32), soft) * alpha)[:, None]).astype(F32)
    return layer


def build():
    m = Mon('waveking', gait='slither', energy=.75, heaviness=1.2, ear_soft=.7, tail_wag=.9)
    p, q, g = Path(NECK, n=80), Path(COIL, n=220), Path(LONG, n=320)
    fz = lambda pt: float(p.near(np.array([pt], F32))[0][0])
    fq = lambda pt: float(q.near(np.array([pt], F32))[0][0])
    fg = lambda pt: float(g.near(np.array([pt], F32))[0][0])

    m.bone('body', None, (0, -.12, .1), (-.02, -.16, .26))
    m.bone('spine2', 'body', (-.02, -.16, .26), (-.005, .03, .45))
    m.bone('neck', 'spine2', (-.005, .03, .45), (0, .02, .62))
    m.bone('head', 'neck', hs(0, -.03, .64), hs(0, -.10, .86))

    # 整条身子的肚皮：在哪、朝哪边、往两边各多少度。盘着时只看得见外侧那道金边，它的高低照旧；朝向就是正下方，
    # 第四个是拉直时转到正下方的那个方向（没写就用肚皮的）：盘圈上的水晶站着时往外歪，取肚皮和水晶中间，两边都不显歪
    BELLY_ = [((0, .02, .61), (0, -1, -.1), 70), ((0, .04, .55), (0, -1, .1), 70), ((-.01, -.02, .36), (.1, -1, -.15), 71),
              ((-.02, -.12, .24), (0, -1, .1), 71), ((.0, -.19, .166), (-.6, -1, -.6), 62), ((.1, -.22, .15), (.25, -.45, -1), 66),
              ((.25, -.13, .155), (.05, -.04, -1), 75, (-.17, .12, -1)), ((.31, .05, .16), (0, 0, -1), 76, (-.24, 0, -1)),
              ((.2, .21, .165), (0, 0, -1), 76, (-.17, -.17, -1)), ((.0, .26, .165), (0, 0, -1), 76, (0, -.24, -1)),
              ((-.2, .2, .165), (0, 0, -1), 76, (.17, -.17, -1)), ((-.31, .07, .168), (0, 0, -1), 75, (.24, 0, -1)),
              ((-.292, -.066, .188), (0, 0, -1), 66, (.2, .12, -1)), ((-.12, -.09, .25), (0, 0, -1), 50, (-.08, .14, -1)), ((.12, .08, .32), (-.25, -.15, -1), 36),
              ((.31, .14, .42), (-.6, -.4, -.6), 34), ((.37, .15, .55), (-1, -.5, 0), 38), ((.31, .16, .75), (-1, -.4, .2), 40)]
    fk = [fg(b[0]) for b in BELLY_]
    dirs, half, down = [[(f, b[k] if k < len(b) else b[1]) for f, b in zip(fk, BELLY_)] for k in (1, 2, 3)]
    coil = Serpent(m, g, n=11, f0=fg((-.012, -.06, .305)), c=1.4, dirs=dirs, down=down, thin={5: .9, 7: .87})

    # 整只的样子（只拿来算夹缝的影子和认哪块是头）；真正的皮分两块：头和脖子上半截、一整条身子
    def clay(whole):
        c = Clay(k=.05)
        end = 1. if whole else fz((0, .037, .455))
        marks = [(0, 'head'), (fz((0, .02, .61)), 'neck'), (fz((0, .04, .49)), 'spine2'), (fz((-.01, -.02, .36)), 'body')]
        p.tube(c, 0., end, bones=p.split([(f / end, b) for f, b in marks if f < end], 40), n=20, name='neck')
        if whole:
            f_t = fq((.12, .08, .32))
            q.tube(c, 0., f_t + .02, bone='body', n=50, name='coil', k=.06)
            q.tube(c, f_t - .04, 1., bone='body', n=24, name='coil2', k=.06)
            c.ell((.04, .06, .2), (.13, .12, .09), bone='body', k=.04, name='fill')
        # 头：圆脑壳 + 往前伸的窄一点的吻 + 浅色下巴 + 眉骨
        c.ell(hs(0, -.08, .755), np.multiply((.138, .15, .108), S), bone='head', name='skull')
        c.ell(hs(0, -.245, .69), np.multiply((.068, .135, .06), S), bone='head', k=.05, name='snout')
        c.ell(hs(0, -.205, .645), np.multiply((.08, .11, .038), S), bone='head', k=.04, name='chin')
        c.ell(hs(.07, -.165, .812), np.multiply((.054, .05, .026), S), bone='head', k=.03, name='brow.L', both=True)
        return c
    full, c = clay(True), clay(False)
    full._eval_grid(.011)
    head = [full.prim_id(n) for n in ('skull', 'snout', 'chin', 'brow.L', 'brow.R')]

    n_dir = [(0, (0, -1, -.4)), (fz((0, .04, .55)), (0, -1, .1)), (fz((-.02, -.12, .24)), (0, -1, -.4)), (1, (0, -1, -.6))]
    skin = Skin(BLUE,
                tube_belly(BELLY, p, n_dir, width=[(0, 70), (.8, 74), (1, 70)], edge=GOLD, edge_w=.016, prim=full.prim_id('neck')),
                prim_color(full.prim_id('chin'), BELLY),
                patch(BELLY, shape='front', c=(0, 0, 0), depth=.15, prim=head,               # 嘴下面、下巴浅色
                      poly=smooth_poly([(x * S, HP[2] + (z - HP[2]) * S) + tuple(r) for x, z, *r in
                                        [(0, .615), (.07, .62), (.1, .655), (.112, .69, 1), (.07, .676), (0, .668)]], sym=True)),
                patch(BELLY, shape='ell', c=hs(.088, -.19, .715), r=np.multiply((.034, .07, .026), S), rot=(38, 0, -12),
                      prim=head),                                                            # 嘴角斜着往上到眼睛底下的浅色腮
                patch(BELLY, shape='ell', c=hs(-.088, -.19, .715), r=np.multiply((.034, .07, .026), S), rot=(38, 0, 12),
                      prim=head),
                shade=.35)
    body = m.add(c.build('body', skin, tris=1180, face=False))

    # 权重只看弧长：头 → 脖子 → 脊背 → 身子 → 一节节，两块皮用同一张表，接头处动起来也不会错开
    marks, soft = [fg(a) for a in ((0, .02, .61), (0, .04, .49), (-.01, -.02, .36))], .05 / g.L
    def weights(f):
        a, b, d = [smoothstep(k - soft, k + soft, np.asarray(f, float)) for k in marks]
        w = coil.blend(f, root_soft=.012)
        return {'head': 1 - a, 'neck': a - b, 'spine2': b - d, 'body': w['body'] * d, **{k: w[k] * d for k in coil.names}}
    V = np.asarray(body.v, float)
    top = g.f <= fg((-.02, -.12, .24))
    f = g.f[top][np.linalg.norm(V[:, None] - g.C[top][None], axis=2).argmin(1)]
    t = smoothstep(fg((0, .025, .585)), fg((0, .038, .52)), f) * (V[:, 2] < .6)
    new = weights(f)
    body.w = {k: np.asarray(body.w.get(k, 0 * t), float) * (1 - t) + np.asarray(new.get(k, 0 * t), float) * t for k in set(body.w) | set(new)}
    body.w = {k: v.astype(F32) for k, v in body.w.items() if v.max() > .002}

    tight = fg((.12, .08, .32)), fg((.36, .16, .66))          # 尾巴根往上折的那一段
    long_ = m.add(coil.skin('long', Skin(BLUE,
                            uv_belly(DEEP, [(a, 0 if a < fg((0, -.19, .166)) else b + 54) for a, b in half], soft=.03, alpha=.7, rad=g.rad),
                            uv_belly(BELLY, half, edge=GOLD, edge_w=.016, soft=.004, rad=g.rad), shade=.35),
                            f_a=fg((0, .037, .455)) - .06 / g.L, rows=52, weights=weights,
                            calm=lambda f: ((f < fg((.25, -.13, .155))) | ((f > tight[0]) & (f < tight[1]))) * .55 + .45))
    for part in (body, long_):
        part._clay = full
    # 脖子根和盘圈接头的那道缝：站着时揉圆（贴到整只融好的表面上、借它的法线），不描黑线
    V, fu = np.asarray(long_.v, float), long_.uv[:, 0]
    a, b = np.array((-.0, -.34, .22)), np.array((.24, -.2, .33))
    k = np.clip((V - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
    d, n = full.eval(V), full.grad(V)
    t = (1 - smoothstep(.05, .1, np.linalg.norm(V - a - k[:, None] * (b - a), axis=1))) * (fu < fg((.31, .05, .16)))
    long_.line = long_.line * (1 - t)
    t = t * (1 - smoothstep(.03, .06, np.abs(d))) * smoothstep(.1, .5, (n * long_.n).sum(1))
    V = V - n * (d * t)[:, None]
    long_.n = unit(long_.n * (1 - t)[:, None] + n * t[:, None])
    long_.v = V
    tex_dense(m, {'long': .8, 'crystal*': .6, 'gem*': .6, 'tailfin': .7})

    # 腮边的鳍：三个尖，浅蓝的膜，深蓝的骨
    e = Puff([(-.035, 0), (-.09, .07), (-.125, .16, 1), (-.055, .13), (-.005, .205, 1), (.04, .13), (.115, .16, 1),
              (.085, .07), (.035, 0)],
             at=hs(.112, -.05, .75), dir=(.6, .5, .55), face=(.5, -.8, .2), thick=.03, rim=.01, cup=.04, size=1.3 * S)
    ray = lambda *q: e.line(BLUE, q, .009)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .2), both=True)
    m.add(e.part('cheekfin', Skin(FINL, e.edge(BLUE, .02, soft=.006), ray((0, .01), (-.05, .09), (-.095, .16)),
                                  ray((0, .01), (-.003, .1), (-.005, .195)), ray((0, .01), (.05, .09), (.09, .165))),
                 bone='ear.L', tris=300), both=True)

    # 尾鳍：一把大扇子，两片往上分开
    fin = Puff([(0, -.01), (-.05, .03), (-.10, .10), (-.13, .19, 1), (-.06, .15), (-.01, .095, 1), (.04, .15), (.115, .21, 1),
                (.10, .10), (.05, .03)],
               at=(.31, .16, .72), dir=(-.12, .1, 1), face=(1, -.62, 0), thick=.045, rim=.013, size=1.55)
    m.add(fin.part('tailfin', Skin(TEAL, fin.along(BLUE, .25, .02), fin.edge(BLUE, .022, soft=.006),
                                   fin.line(FINL, [(-.04, .07), (-.1, .17)], .016), fin.line(FINL, [(.04, .07), (.09, .18)], .016)),
                   bone='body', tris=260))
    m.parts[-1].w, m.parts[-1].bone = None, coil.names[-1]

    # 金冠：五个尖，正前面那个最高
    m.add(crown_spikes(hs(0, -.075, .835), dir=(0, .12, 1), r=.096 * S, band=.032 * S, spike=.125 * S, n=5, low=.35, flare=1.2,
                       th=.018))

    # 金水晶：细长的柱子，脖子后面一颗（下面两颗让出来给人坐），盘圈脊上几根（正面少放）
    gs = []
    for pt, sz in (((0, .04, .62), .1),):
        pos, n = ridge(p, fz(pt), (.75, .8, .2), sink=.1, clay=c)     # 脖子后面偏右（从原画那个角度看得见）
        gs.append(point_gem(pos, n + (0, 0, .35), sz, r=.5 / 1.8, top=.72, sides=5, name='crystal', bone='neck', roll=pt[2] * 300, bury=.22))
    # 靠着脖子根的两颗挂在一根小骨头上：身子拉长、有人要坐的时候缩进皮里
    near = g.at((fg((.2, -.18, .15)) + fg((.3, .02, .16))) / 2)
    b = coil.names[int(np.searchsorted(coil.J, fg(near)) - 1)]
    m.bone('prop.gem', b, near, near + (0, 0, .08))
    for pt, up, out, sz, seat in (((.22, .12, .36), (0, 0, 1), (.3, .2, 0), .13, 0), ((.3, .02, .16), (0, 0, 1), (.5, 0, 0), .12, 1),
                                  ((.2, -.18, .15), (0, 0, 1), (.3, -.4, 0), .1, 1), ((-.1, .24, .165), (0, 0, 1), (0, .5, 0), .11, 0),
                                  ((-.27, -.06, .2), (0, 0, 1), (-.6, -.1, 0), .12, 0), ((-.25, .13, .165), (0, 0, 1), (-.4, .3, 0), .1, 0)):
        f = fg(pt)
        pos, d = ridge(g, f, up, out, sink=.05)
        gs.append(point_gem(pos, d, sz, r=.5 / 1.8, top=.72, sides=5, name='crystal', bone='prop.gem', roll=pt[0] * 700, bury=.22))
        if not seat:
            w = coil.blend(np.full(len(gs[-1].v), f))
            gs[-1].w, gs[-1].bone = {k: v for k, v in w.items() if v.max() > .002}, None
    for i, a in enumerate(gs):
        a.name = f'gem{i}'
        m.add(a)

    # 脸：白眼白、深蓝眼珠、斜的杏仁眼（下半圈的亮色压暗，别把深色眼珠洗白）
    face(m, body, style='fierce', at=hs(0, -.21, .762), size=(.07 * S, .06 * S), gap=.075 * S, iris=NAVY, pupil=INK,
         rim=INK, glow_col='#2f6aa8', mouth=None, nose=None, cheek=None, brow=None, skin_col=BLUE)
    sc = lambda pts: [(x * S, z * S) for x, z in pts]
    m.add(face_draw(body, hs(0, -.36, .655), [
        ('line', sc([(-.08, .03), (-.056, .006), (0, -.002), (.056, .006), (.08, .03)]), .008, INK),
        ('fill', sc([(.033, .004), (.05, .006), (.041, -.022)]), '#ffffff'),
        ('line', sc([(.033, .004), (.041, -.022), (.05, .006)]), .0045, INK),
        ('oval', (-.02 * S, .058 * S, .0065, .0048), INK), ('oval', (.02 * S, .058 * S, .0065, .0048), INK)]))
    coil_anim(m, pegs=(), side=1, drop=(62., 32., 0.), weights=(.35, .4, .25),
              clips=('idle', 'walk', 'attack', 'cast', 'hit', 'happy'))
    return dragon_moves(m, coil, dict(lean=26, H=.27, wave=40, seat=.5, tip=.26, base=.13, uncoil=True, drop=('prop.gem',),
                                      extra=lambda p, k: p('prop.gem', scale=1 - .97 * k),
                                      still={'idle': [(-3, 13, 1, 0)], 'walk': [(-3, 13, 1, 0)]}))
