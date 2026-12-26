# 第 61 批（叶壁虎、藤蜥蜴、月跳兔、玉月兔、路灯怪）返工自用的小工具（下划线开头，all.js 不会把它当怪兽）：
#   eye_mound(黏土, at, yaw)                   眼睛底下的小鼓包，正对着眼睛的朝向，眼睛贴上去不歪
#   side_eyes(m, 皮, at, yaw, half, paint)     长在脸两边的眼睛：每只朝自己那边转 yaw 度，正面、侧面都看得见；眨眼、挨打、晕倒的眼皮跟着转
#   ribbon(名, 皮, 点列, 粗, 色)               贴着皮肤的一条细线（嘴、折痕）：是真的面，不占贴图，近看不糊
#   RoundLine(轴, [(角度, 高)…])               绕着脸走的一条高低线（0 度正前，90 度侧面），嘴线和白下巴共用同一条
#   smin / ink_on / underside_mint             几块颜色圆滑地并成一块；压得住顶光的深色花纹；壁虎一家的浅色肚皮
#   pale_glow / side_spine                     浅色朝下的一面不翻蓝；背上的深花纹不被边缘光刷灰
#   leafy                                      叶子（薄边、叶脉）
#   no_leg_scale(cw)                           去掉走、跑时腿的伸缩，文件小两千字节
#   level_swing(cw, 骨头们, 度数)              尾巴在水平面里左右一样大地摆，先扣掉身子的俯仰
import math
import numpy as np
from kit import *
from kit.base import Part
from kit.paint import _sd_poly2d


# ---------- 脸 ----------

def eye_mound(c, at, yaw, r=(.112, .118), deep=.060, pitch=0., k=.022, name='brow.L'):
    """眼睛底下的一小块鼓包：正对着眼睛的朝向，表面缓缓地鼓，眼睛贴上去不歪（at = 左眼中心，鼓包顶点就在那里）"""
    a, b = math.radians(yaw), math.radians(pitch)
    d = np.array([math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b)])
    c.ell(tuple(np.asarray(at, float) - d * deep), (r[0], deep, r[1]), rot=(-pitch, 0, yaw), bone='head', both=True, k=k, name=name)


def side_eyes(m, surface, at, yaw, half, paint, skin_col, ink, pitch=0., fill=.87, res=8, tex=128, lid=1.06, glow=.72,
              lift=.0034, lid_w=.10, lid_lift=.0085, dense=2.6):
    """at = 左眼（+X）中心附近；half = 眼睛露出来的半宽、半高（米）；paint(side, size) 画一只睁着的眼睛，眼廓占贴片的 fill"""
    from kit.face import VectorCanvas, _build_popout_patch, _safe_tuck_len, _tuck_into_bone
    at = np.asarray(at, float)
    a, b = math.radians(yaw), math.radians(pitch)
    flip = lambda p, s: np.array([p[0] * s, p[1], p[2]])
    d = np.array([math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b)])
    sz = (2 * half[0] / fill, 2 * half[1] / fill)
    g = np.linspace(-1, 1, res + 1); gu, gv = [q.ravel() for q in np.meshgrid(g, g)]
    for s, k in ((1, 'L'), (-1, 'R')):                                    # 平着照过去，横是横、竖是竖
        ds = flip(d, s); tu = unit(np.cross((0, 0, 1.), ds)); tv = np.cross(ds, tu)
        O = flip(at, s) + np.outer(gu * sz[0] / 2, tu) + np.outer(gv * sz[1] / 2, tv)
        P, N, hit = surface.surface(O, np.tile(ds, (len(O), 1)))
        P, N = np.asarray(P, float), np.asarray(N, float)
        img = paint(s, tex)
        F = [[j * (res + 1) + i, j * (res + 1) + i + 1, (j + 1) * (res + 1) + i + 1, (j + 1) * (res + 1) + i] for j in range(res) for i in range(res)]
        rim = smoothstep(.86, 1., np.maximum(np.abs(gu), np.abs(gv))) * np.maximum(smoothstep(-.30, -.12, N[:, 1]), .8 * smoothstep(.0, .25, gv))     # 转到后面去的那一圈边埋进皮里，从背后看不见反面
        if fill < .85:                                                    # 留白够宽的小眼睛：整圈边都埋进皮里
            rim = np.maximum(rim, smoothstep(.84, 1., np.maximum(np.abs(gu), np.abs(gv))) * .8)
        e = Part('eye.' + k, P + N * (lift - (lift + .004) * rim)[:, None], F, None, bone='head', n=N, img=img, img_uv=np.stack([(gu + 1) / 2, (gv + 1) / 2], 1), glow=glow, line=0.,
                 dense=dense, keep=True)
        e._clay = surface
        m.add(e)

    def closed(kind, s):
        def fn(bg, avg, _light):
            cv = VectorCanvas(tex, tex, aa=4)
            arr = np.asarray(bg, np.float32)
            yi = np.clip(np.linspace(0, arr.shape[0] - 1, cv.sh).astype(int), 0, arr.shape[0] - 1)
            xi = np.clip(np.linspace(0, arr.shape[1] - 1, cv.sw).astype(int), 0, arr.shape[1] - 1)
            cv.rgb_pm[:] = arr[yi[:, None], xi[None, :]]; cv.a[:] = np.float32(1.)
            if kind == 'lid':
                P = [(-.70, .02), (-.36, -.26), (0, -.35), (.36, -.26), (.70, .02)]
                cv.stroke_curve(P, ink, w0=lid_w * 1.5, taper=.35)
            elif kind == 'hit':
                cv.stroke_curve([(s * .58, .50), (s * .04, .17), (-s * .56, 0), (s * .04, -.17), (s * .58, -.50)], ink, w0=lid_w * 1.6, taper=.3)
            else:
                ts = np.linspace(0, 3.4 * math.pi, 56); rs = .05 + .58 * ts / ts[-1]
                cv.stroke_curve([(r * math.cos(t), r * math.sin(t)) for t, r in zip(ts, rs)], ink, w0=lid_w * 1.1, smooth=False, samples=60)
            return cv.render()
        return fn

    def make(kind, s, name, bone):
        return _build_popout_patch(surface, flip(at, s), (sz[0] * lid, sz[1] * lid), flip(d, s), 0., lid_lift, 0., closed(kind, s),
                                   name=name, bone_name=bone, skin_col=skin_col, tex_size=tex)
    for s, k in ((1, 'L'), (-1, 'R')):
        p, P0, N0 = make('lid', s, 'lid.' + k, 'lid.' + k)
        Ln = _safe_tuck_len(surface, [p], P0, N0, min_len=.036)
        H = P0 - N0 * Ln
        m.bone('lid.' + k, 'head', H, P0); _tuck_into_bone([p], H, P0); p.dense = 1.9; m.add(p)
    for kind, nm, bone in (('hit', 'face_hit', 'prop.hit'), ('faint', 'face_faint', 'prop.faint')):
        got = [make(kind, s, f'{nm}.{k}', bone) for s, k in ((1, 'L'), (-1, 'R'))]
        ps = [g[0] for g in got]
        T = np.mean([g[1] for g in got], 0); Nn = unit(np.mean([g[2] for g in got], 0))
        Ln = _safe_tuck_len(surface, ps, T, Nn, min_len=.040)
        H = T - Nn * Ln
        m.bone(bone, 'head', H, T); _tuck_into_bone(ps, H, T)
        for p in ps:
            p.dense = 1.9; m.add(p)


def ribbon(name, surface, pts, w, col, bone='head', lift=.0030, n=20, taper=(.25, .25), steps=5, glow=0.):
    """pts 是皮肤附近的点列，先圆滑、再拉到表面上；w = 最粗处的宽；taper = 两头从多长开始收尖（0 不收）"""
    C = catmull(np.asarray(pts, float), n)
    P, N = surface.project(C, steps=steps)
    T = unit(np.gradient(P, axis=0)); S = unit(np.cross(T, N))
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); u = L / L[-1]
    ww = np.full(n, w / 2)
    if taper[0]: ww = ww * np.clip(u / taper[0], .12, 1) ** .6
    if taper[1]: ww = ww * np.clip((1 - u) / taper[1], .12, 1) ** .6
    rows = []
    for s in (1, -1):
        q, qn = surface.project(P + S * (ww * s)[:, None], steps=3)
        rows.append((q, qn))
    dz = rows[1][0][:, 2].mean() - rows[0][0][:, 2].mean()
    hi = -1 if abs(dz) < w * .35 else int(dz > 0)                                    # 上沿贴紧一点：从后上方看不见线的反面
    rows = [(q + qn * (lift * (.45 if j == hi else 1.)), qn) for j, (q, qn) in enumerate(rows)]
    V = np.vstack([rows[0][0], rows[1][0]]).astype(float); NN = np.vstack([rows[0][1], rows[1][1]]).astype(float)
    F = [[i, i + 1, n + i + 1, n + i] for i in range(n - 1)]
    a = V[F[n // 2]]; c = np.cross(a[1] - a[0], a[2] - a[0])
    if c @ NN[n // 2] < 0:
        F = [f[::-1] for f in F]
    img = np.zeros((4, 8, 4), np.uint8); img[..., :3] = np.round(rgb(col) * 255); img[..., 3] = 255
    uv = np.vstack([np.stack([.1 + .8 * u, np.full(n, .35)], 1), np.stack([.1 + .8 * u, np.full(n, .65)], 1)])
    p = Part(name, V, F, None, bone=bone, n=NN, img=img, img_uv=uv, line=0., glow=glow, dense=.6)
    p.skin = Skin(col, shade=0.)
    return p


class RoundLine:
    """绕着竖轴 (x=0, y=yc) 的一条高低线：keys = [(离正前方多少度, 高)…]，左右对称"""
    def __init__(self, yc, keys):
        self.yc = yc
        C = catmull(np.asarray(keys, float), 60)
        o = np.argsort(C[:, 0]); self.a, self.z = C[o, 0], C[o, 1]
        self.keys = keys

    def angle(self, P):
        return np.degrees(np.arctan2(np.abs(P[:, 0]), self.yc - P[:, 1]))

    def height(self, P):
        return np.interp(self.angle(P), self.a, self.z)

    def points(self, surface, a0, a1, n=14, tail=()):
        """从 a0 度走到 a1 度（负的在 -X 那边）；tail 在两头各补几个点 [(度, 高)…]"""
        A = np.linspace(a0, a1, n)
        q = [(a, float(np.interp(abs(a), self.a, self.z))) for a in A]
        q = [(-x, z) for x, z in reversed(tail)] + q + list(tail)
        D = np.array([[math.sin(math.radians(a)), -math.cos(math.radians(a)), 0] for a, _ in q])
        O = np.array([[0, self.yc, z] for _, z in q])
        P, _, _ = surface.surface(O, D)
        return P


def smin(ds, k=.02):
    """几块颜色并成一块，交界处圆滑（负的在里面）"""
    d = ds[0]
    for e in ds[1:]:
        h = np.clip(.5 + .5 * (e - d) / k, 0, 1)
        d = e + (d - e) * h - k * h * (1 - h)
    return d


def ink_on(col, dark, m, ctx, up=.16):
    """深色花纹：朝天的面会被默认的顶光漂成灰的，先压深一点抵掉"""
    t = smoothstep(.35, .88, ctx.nrm[:, 2])[:, None] * up
    return col * (1 - m[:, None]) + np.clip(rgb(dark) - t, 0, 1) * m[:, None]


def underside_mint(c, lip, light, shade, head, trunk, jaw_end, jaw_z, chest, belly, neck_z):
    """壁虎一家的浅色：下巴（嘴线以下，绕到 jaw_end 度圆圆地收住）→ 喉咙、胸口 → 肚皮，三块接成一片。
    chest(a, y, z)、belly(a, y, z) 是距离（负的在里面）；neck_z = 头投在脖子上的影子到多高"""
    head, trunk = [c.prim_id(n) for n in head], [c.prim_id(n) for n in trunk]

    def f(ctx, col):
        x, y, z = ctx.pos.T; a = np.abs(x)
        ih, it = np.isin(ctx.prim, head), np.isin(ctx.prim, trunk)
        ang = lip.angle(ctx.pos)
        back = np.hypot(np.maximum(ang - jaw_end, 0) * .0034, np.maximum(z - jaw_z, 0)) - .040
        d = np.where(ih, np.where(ang > jaw_end + 13, .1, np.maximum(z - lip.height(ctx.pos), back)),
                     np.where(it, smin([chest(a, y, z), belly(a, y, z)], .02), .1))
        k = aa_mask(d, .003)
        low = smoothstep(-.62, -.74, ctx.nrm[:, 2]) * .55
        neck = it * smoothstep(neck_z - .004, neck_z + .004, z + .04 * (a / .1) ** 2) * .6
        t = mix(light, shade, np.maximum(low, neck)[:, None])
        return col * (1 - k[:, None]) + t * k[:, None]
    return f


def pale_glow(part, k=.42, lo=.72, hi=.82, n0=.35, n1=-.25):
    """浅色（肚皮、下巴、白毛）朝下的一面在战斗灯光里会翻成蓝色：照皮肤的颜色逐点给一点自发光，拉回原画的颜色"""
    from kit.base import Ctx
    F = np.float32
    c = part.skin.eval(Ctx(part.v.astype(F), part.n.astype(F), uv=None if part.uv is None else np.asarray(part.uv, F), ao=np.ones(len(part.v), F), prim=part.prim))
    lum = c @ np.array([.30, .50, .20])
    part.glow = k * smoothstep(lo, hi, lum) * smoothstep(n0, n1, part.n[:, 2])
    return part


def side_spine(part, ids, k=.75, x0=.004, x1=.045):
    """背脊上的法线往两边倒一点：从侧面看，背上的深色花纹不会被边缘光刷成灰的"""
    v, n = np.asarray(part.v, float), np.asarray(part.n, float).copy()
    w = np.isin(part.prim, ids) * smoothstep(.45, .85, n[:, 2]) * smoothstep(x0, x1, np.abs(v[:, 0])) * k
    n[:, 0] += np.sign(v[:, 0]) * w
    part.n = unit(n)
    return part


# ---------- 叶子、尾巴 ----------

def leafy(name, base, axis, face, length, width, thick, bone, ink, n=20, base_col='#69ad56', light='#a6d65f', dark='#4a9552',
          veins=0, bend=-9, cup=.13, rim=None):
    """一片叶子：两面都有叶脉，边薄；width 是半宽"""
    xy = lambda q: [(x * width, y * length, *k) for x, y, *k in q]
    lf = Puff(xy([(0, -.06), (.50, .055), (.96, .31), (.88, .60), (.47, .855), (.10, 1, 1), (-.45, .79), (-.92, .503), (-.86, .211), (-.32, .033)]),
              at=base, dir=axis, face=face, thick=thick, rim=rim or min(.010, thick * .3), cup=cup, bend=bend)
    mid = xy([(0, -.025), (-.10, .232), (.03, .531), (.10, .937)])
    paint = [lf.along(light, .13, 1), lf.half_tint(dark, mid, sign=-1, alpha=.42), lf.edge('#bfeb84', width * .085, alpha=.7),
             lf.line(ink, mid, max(.003, width * .06))]
    if veins:
        for s, y in [(-1, .30), (1, .46), (-1, .57)][:veins]:
            paint.append(lf.line('#2f6f41', xy([(-.063 if y < .4 else .052, y), (.36 * s, y + .077), (.70 * s, y + .115)]), .0038, alpha=.8))
    from mons._mon65b import disc                                      # 照剪影排点，边是顺的（体素做的边一扎一扎）
    tip = lf.poly[np.argmax(lf.poly[:, 1])]
    p = disc(lf, name, Skin(base_col, *paint), bone, n=n, keep=[tuple(tip)])
    p.bone, p.w = bone, None
    return lf, p


def no_leg_scale(cw, pre='leg.'):
    """走、跑时腿的伸缩很小，看不出来，却要多写八条通道：去掉，文件小两千字节"""
    for b, d in cw._data.items():
        if b.startswith(pre):
            for r in d.values():
                r['s'] = (1., 1., 1.)


def level_swing(cw, bones, yaw, lag=.9, keep=0.):
    """尾巴在地平面里摆：第一根骨头先扣掉身子的转动（keep = 留几成），再绕竖轴转；后面几根慢半拍。
    yaw(u) → 每根骨头的弧度 [..]"""
    from mathutils import Quaternion
    for f in range(1, cw.span + 2):
        u = (f - 1) / cw.span
        inv = cw.info._inv3['body'].to_quaternion()
        body = inv.inverted() @ Quaternion(cw._slot('body', f)['q']) @ inv
        ax, ang = body.inverted().to_axis_angle()
        A = yaw(u)
        cw.set(f, bones[0], rot=[((0, 0, 1), A[0]), (ax, ang * (1 - keep))])
        for b, a in zip(bones[1:], A[1:]):
            cw.set(f, b, rot=[((0, 0, 1), a)])
