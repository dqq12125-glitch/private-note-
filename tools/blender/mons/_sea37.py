# 第 37 批两条大海蛇（海藻漂流客、神话海蛇）共用的小工具（下划线开头，all.js 不会把它当怪兽）
# 1. walk：从颈根出发，一段一段「走多远、拐多少度」，排出盘圈的中线（拐弯半径自己说了算，不会拐出死褶）；
# 2. OneTube：脖子和盘圈是同一根管子，按弧长分给脖子的骨头和盘圈的骨头，拉直以后颈根没有接缝；
# 3. stalk_leaf：带细柄的厚叶子（柄和叶子是同一个剪影），可以带缺口；
# 6. cover_lids：眼皮片盖严
# 5. wrap_mask：绕着脑袋投的脸色块（从正面直着投，到侧面会拉出锯齿）
# 4. lens_eye：大黑眼珠 + 外侧一块白 + 上眼皮一道粗线
import math
import numpy as np
from kit import *
from mons._swim44 import Coil

__all__ = ['walk', 'lay', 'OneTube', 'stalk_leaf', 'lens_eye', 'wrap_mask', 'cover_lids']


def walk(start, heading, legs, step=.045):
    """start = (x, y)；heading 0 = 正后方（+Y），正的往左（-X）拐；legs = [(走多远, 一共拐多少度), …] → [(x, y, 走了多远), …]"""
    x, y, s, h = float(start[0]), float(start[1]), 0., float(heading)
    out = [(x, y, 0.)]
    for L, turn in legs:
        n = max(2, int(round(L / step)))
        for i in range(n):
            a = math.radians(h + turn * (i + .5) / n)
            x -= math.sin(a) * L / n
            y += math.cos(a) * L / n
            s += L / n
            out.append((x, y, s))
        h += turn
    return out


def lay(xy, zr):
    """给 walk 的点配上高度和粗细：zr = [(走到哪, 高, 粗), …]"""
    k = np.array(sorted(zr), float)
    return [(x, y, float(np.interp(s, k[:, 0], k[:, 1])), float(np.interp(s, k[:, 0], k[:, 2]))) for x, y, s in xy]


class OneTube:
    """一根从头到尾尖的管子：root = 颈根在中线上的位置（0..1），前面归脖子的骨头，后面归 Coil 的骨头"""

    def __init__(self, m, pts, root_s, n=10, belly=None, samples=640, c=1.2):
        self.p = Path(pts, n=samples)
        self.f0 = root_s / self.p.L
        self.coil = Coil(m, self.p, n=n, f0=self.f0, belly=belly, c=c)

    def f(self, metres):
        """从颈根往后走多少米 → 弧长比例"""
        return self.f0 + metres / self.p.L

    def spots(self, f0, f1, n=80):
        return [tuple(self.p.at(f)) for f in np.linspace(f0, f1, n)]

    def weigh(self, body, joints=((.10, 'neck'), (.24, 'spine2'), (.40, 'body')), h=.065):
        """脖子：几节骨头在关节前后 h 米里匀着过渡（低头的时候不起折）；过颈根以后全交给盘圈的骨头，前后本来就都是 body，接得上。
        头上那几块（眼睛、嘴贴着的地方）还是整块跟着 head"""
        V = np.asarray(body.v, float)
        fs = np.linspace(0, 1, 900)
        C = self.p.at(fs)
        f = np.array([fs[np.argmin(((C - v) ** 2).sum(1))] for v in V])
        s = f * self.p.L
        old = {k: np.asarray(v, float) for k, v in body.w.items()}
        keep = smoothstep(.45, .95, old.get('head', np.zeros(len(V))))
        step = [np.ones(len(V))] + [smoothstep(j - h, j + h, s) for j, _ in joints] + [np.zeros(len(V))]
        for i, k in enumerate(['head'] + [b for _, b in joints]):
            old[k] = old.get(k, np.zeros(len(V))) * keep + (step[i] - step[i + 1]) * (1 - keep)
        body.w = {k: v.astype(np.float32) for k, v in old.items()}
        k = .10 / self.p.L
        self.coil.weigh(body, mask=smoothstep(self.f0 - k, self.f0 - k * .3, f))
        # 脖子背后和身子的夹角里，挨着的两个点一个算脖子、一个算身子，身子放平时会错开成一道缝：颈根一带顺着网格把权重抹匀
        near = smoothstep(.34, .22, np.linalg.norm(V - np.array((0., .02, .27)), axis=1))
        E = np.array([(a, b) for q in body.f for a, b in zip(q, list(q[1:]) + [q[0]])])
        E = np.unique(np.sort(E, axis=1), axis=0)
        deg = np.maximum(np.bincount(E.ravel(), minlength=len(V)), 1)
        names = list(body.w)
        W = np.stack([np.asarray(body.w[b], float) for b in names], 1)
        for _ in range(14):
            A = np.zeros_like(W)
            np.add.at(A, E[:, 0], W[E[:, 1]]); np.add.at(A, E[:, 1], W[E[:, 0]])
            W += (A / deg[:, None] - W) * (near * .6)[:, None]
        W /= np.maximum(W.sum(1, keepdims=True), 1e-6)
        body.w = {b: W[:, i].astype(np.float32) for i, b in enumerate(names) if W[:, i].max() > .002}
        return body


def stalk_leaf(m, name, at, axis, face, length, width, bone, stalk=.03, sw=.009, col='#4c9f46', dark='#2f7436', edge='#74c05a',
               vein='#24592b', tris=70, veins=0, bend=-9., cup=.05, thick=.028, lean=.10, notch=False, vein_w=.0055, tint=1, voxel=None):
    """厚叶子：下面一根细柄，叶肚子靠下，尖往一边偏一点。notch = 叶子两边各豁一个口（尾巴尖那片）"""
    L, w, s = float(length), float(width) / 2, float(stalk)
    q = lambda x, y, *k: (x * w + lean * L * max(y, 0) ** 2 * .5, s + y * L, *k)
    if notch:
        body = [q(.50, .05), q(.92, .20), q(1.10, .37), q(1.24, .52, 1), q(.86, .47), q(.84, .62), q(.62, .80), q(.0, 1., 1),
                q(-.55, .84), q(-.80, .68), q(-.80, .60), q(-1.12, .66, 1), q(-1.02, .46), q(-.86, .24), q(-.46, .07)]
    else:
        body = [q(.42, .035), q(.86, .20), q(.96, .40), q(.74, .65), q(.36, .86), q(0, 1., 1),
                q(-.42, .84), q(-.84, .60), q(-1.0, .36), q(-.80, .17), q(-.38, .035)]
    out = [(-sw, -.012, 1), (sw, -.012, 1), (sw, s * .75)] + body + [(-sw, s * .75)]
    f = Puff(out, at=tuple(at), dir=tuple(axis), face=tuple(face), thick=thick, rim=min(.0085, thick * .32), puff_w=w * .55, bend=bend, cup=cup)
    mid = [q(0, y)[:2] for y in (.0, .3, .6, .92)]
    lays = [f.half_tint(dark, [(0, -.02), (0, s)] + mid[1:], sign=tint, alpha=.75), f.edge(edge, .0075, alpha=.85),
            f.line(vein, [(0, -.01), (0, s * .6)] + mid, vein_w, taper=False)]
    for i in range(veins):
        y0 = .20 + .42 * i / max(veins - 1, 1)
        for sg in (1, -1):
            lays.append(f.line(vein, [q(0, y0)[:2], q(sg * .36, y0 + .11)[:2], q(sg * .66, y0 + .20)[:2]], vein_w * .7))
    part = f.part(name, Skin(col, *lays), bone=bone, tris=tris, relax=1, **({'voxel': voxel} if voxel else {}))
    m.add(part)
    return part


def wrap_mask(col, half, cy, R=.19, prim=None, soft=.0025, edge=None, edge_w=.005):
    """脸上的色块：half = [(绕着脑袋走了多远, 高), …]（一半，另一半自动翻）；正前方 0，正侧面 R·π/2。cy = 脑袋中轴在哪；edge = 外面一圈细线"""
    from kit.paint import _sd_poly2d, aa_mask
    poly = smooth_poly(half, sym=True)

    def layer(ctx, cur):
        x, y, z = ctx.pos.T
        u = (R * np.arctan2(x, -(y - cy))).astype(np.float32)
        sd = _sd_poly2d(u, z.astype(np.float32), poly)
        on = np.ones(len(sd), np.float32) if prim is None else np.isin(ctx.prim, prim).astype(np.float32)
        if edge is not None:
            cur = mix(cur, edge, (aa_mask(sd - edge_w, soft) * on)[:, None])
        return mix(cur, col, (aa_mask(sd, soft) * on)[:, None])
    return layer


def cover_lids(m, grow=1.05, out=.0040, up=.0015, eye=.0018, tuck=.0026):
    """眨眼、挤眼、晕眼的片子抽稀以后边上会塌到眼睛底下，露出一弯眼眶：整片放大一点、往外抬 up，边上一圈再抬 out。
    片子平时缩成一半藏在脑袋里，所以抬的量也只抬一半。
    eye = 眼睛本身再往外抬多少（身子减面以后有棱，会把眼睛的外圈吃掉一截）；tuck = 眼睛贴片最外一圈再按下去多少，
    贴住脸（不然从斜后方隔着鼻梁能看见贴片的背面）；tuck=0 就不动格子。
    要在 thin_decals 之后叫，眼睛的格子由这里来抽稀：只留最外一圈、画着眼眶的那一圈和正中一条"""
    for p in m.parts:
        if p.name in ('eye.L', 'eye.R'):
            N = unit(np.asarray(p.n, float))
            p.v = p.v + N * eye
            k = int(round(math.sqrt(len(p.v))))
            if not tuck or k != 9 or len(p.v) != 81:
                continue
            g = np.arange(81).reshape(9, 9)
            rim = np.unique(np.r_[g[0], g[-1], g[:, 0], g[:, -1]])
            p.v[rim] -= N[rim] * (tuck + eye)
            pick = [0, 1, 4, 7, 8]
            ids = g[np.ix_(pick, pick)].ravel()
            for q in ('v', 'n', 'img_uv', 'uv', 'prim'):
                if getattr(p, q, None) is not None:
                    setattr(p, q, np.asarray(getattr(p, q))[ids])
            if p.glow is not None and np.ndim(p.glow) > 0:
                p.glow = np.asarray(p.glow)[ids]
            if p.w:
                p.w = {b: np.asarray(w)[ids] for b, w in p.w.items()}
            p.f = [[j * 5 + i, j * 5 + i + 1, (j + 1) * 5 + i + 1, (j + 1) * 5 + i] for j in range(4) for i in range(4)]
            continue
        if not p.name.startswith(('lid', 'face_hit', 'face_faint')):
            continue
        k = int(round(math.sqrt(len(p.v))))
        if k * k != len(p.v):
            continue
        g = np.arange(k * k).reshape(k, k)
        rim = np.unique(np.r_[g[0], g[-1], g[:, 0], g[:, -1]])
        c = p.v.mean(0)
        p.v = c + (p.v - c) * grow
        N = unit(np.asarray(p.n, float))
        p.v += N * up * .5
        p.v[rim] += N[rim] * out * .5


def lens_eye(side=1, size=128, ball='#3a1a14', low='#7a4030', rim='#2a0f0c', edge='#ffffff', wide=.70, inward=.20, line=.15, slope=0.,
             cut=.66, dot=(.24, .20), pupil=None, lash=0., aa=4):
    """大黑眼珠往内眼角靠，外侧露一块白；底下一弯暖色；上眼皮一道圆圆的粗线。cut / slope = 上眼皮多高、外高内低多少"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa)
    s = 1. if side >= 0 else -1.
    r = .84
    base = cv.sd_ellipse(0., 0., r * .96, r)
    lid = cv.sd_halfplane(0., cut, -s * slope, 1.)
    eye = cv.sub(base, -lid, k=.12)
    cv.fill(eye, edge)
    cv.push_clip(eye)
    cx, rx, ry = -s * inward * r, r * wide, r * .90
    ball_sd = cv.sd_ellipse(cx, -.01, rx, ry)
    cv.fill(ball_sd, ball)
    cv.push_clip(ball_sd)
    cv.fill(cv.sd_ellipse(cx, -.62 * r, rx * .66, ry * .34), low)
    if pupil is not None:
        cv.fill(cv.sd_ellipse(cx, .04 * r, rx * .56, ry * .56), pupil)
        cv.stroke(ball_sd, pupil, width=.05)
    cv.pop_clip()
    cv.fill(cv.sd_ellipse(cx - .24 * r, .26 * r, dot[0] * r, dot[0] * r * 1.15), '#ffffff')
    cv.fill(cv.sd_ellipse(cx + .30 * r, -.16 * r, dot[1] * r * .5, dot[1] * r * .55), '#ffffff', alpha=.9)
    cv.pop_clip()
    cv.stroke(eye, rim, width=.075)
    y = lambda x: cut + s * slope * x
    top = lambda x: min(y(x), r * math.sqrt(max(1 - (x / (r * .96)) ** 2, 0)) - .01)       # 上眼皮的粗线顺着眼睛的圆边走
    cv.stroke_curve([(x, top(x)) for x in (-.70, -.42, 0., .42, .70)], rim, w0=line, w1=line, taper=.45, samples=20)
    if lash:                                                                 # 外眼角翘起来的一根睫毛，和上眼皮的线连着
        cv.stroke_curve([(s * .46, top(.46)), (s * .70, top(.46) + .02), (s * .85, .67)], rim, w0=lash, w1=lash * .25, samples=16)
    return cv.render()
