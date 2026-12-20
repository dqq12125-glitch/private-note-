# 回声岛 · 人物的零件：头、手、头发、衣服、裤子、鞋、帽子、配件（软胶玩具的样子：圆鼓鼓、厚厚的一层、颜色一块一块的）
#
# 每个函数都按体型（kit/human.py 的 Body，b.L 关节点、b.h 一个头多高、b.ring(t) 躯干截面）来量尺寸，
# 所以同一件衣服换个体型照样合身；做好的零件直接 P.add(…) 进 Person（说清跟哪几根骨头走、属于贴图哪一格）。
# 以后换装：一件衣服 = 一个函数，单独调用、单独导出（见 tools/blender/PEOPLE.md「换装」）。
#
# 关节怎么动：肩膀、胯是「玩具的球关节」——袖子、裤腿是单独的零件，顶上一个圆头正好在关节点上，转起来圆头还是那个圆头；
#   胳膊肘、膝盖、腰、脖子是一块零件里慢慢过渡的权重（human.py 的 weights）。
#
# 写法（各函数的参数见下面；颜色都是 '#rrggbb'）
#   hd = head(P, b, skin, face)                        头 + 脖子 + 耳朵；face 是 kit/pface.py 的 FaceSpec。返回 Head（.clay 给头发、帽子贴合用）
#   hands(P, b, skin)                                  连指手套那样的手（有大拇指，没有手指）
#   hair(P, b, hd, col, style='spiky'|'ponytail'|'bun'|'side'|'tufts', …)
#   shirt / jacket / coat / sweater / cardigan / labcoat / turtleneck 都走 top(P, b, kind, col, …)；袖子 sleeves(P, b, col, …)
#   trousers(P, b, col, …) / shorts(…) / skirt(P, b, col, length=…) / tights(…)
#   boots(P, b, col, …) / flats(…) / sneakers(…)
#   cap(P, b, hd, col, …) / captain_cap(…) / headband(…) / beanie(…) / sun_hat(…)
#   backpack / satchel / neckerchief / shawl / glasses / beard / belt / apron / pouch
#   上色小工具：zone(沿一根线的一段) / zband(按高度) / rect(正面或背面一块方的) / seam(画一条缝) / buttons(一串扣子)
import math
import numpy as np
from .base import F32, Part, Skin, mix, rgb, smoothstep, unit, mirror, catmull
from .clay import Clay
from .paint import aa_mask, strokes
from .pexport import split_part
from .pface import face_layer

__all__ = ['ribs', 'cuff_ribs', 'body_skin', 'beanie', 'sun_hat', 'apron', 'Head', 'head', 'hands', 'hair', 'top', 'sleeves', 'trousers', 'skirt', 'boots', 'cap', 'captain_cap',
           'headband', 'backpack', 'satchel', 'neckerchief', 'shawl', 'glasses', 'beard', 'belt', 'pouch',
           'zone', 'zband', 'rect', 'seam', 'buttons', 'cull_inside', 'rot_frame', 'dk', 'lt', 'gloss']


# ---------- 小工具 ----------

def dk(c, k=.25):
    return '#%02x%02x%02x' % tuple(int(x) for x in np.round(np.clip(rgb(c) * (1 - k), 0, 1) * 255))


def lt(c, k=.25):
    a = rgb(c)
    return '#%02x%02x%02x' % tuple(int(x) for x in np.round(np.clip(a + (1 - a) * k, 0, 1) * 255))


def rot_frame(z, x_hint=(1, 0, 0)):
    """局部 +Z 对着 z、+X 尽量靠 x_hint 的 3×3（列是局部轴），给 Clay.ell(rot=…) 用"""
    z = unit(np.asarray(z, float))
    x = np.asarray(x_hint, float)
    x = unit(x - z * (x @ z))
    y = np.cross(z, x)
    return np.column_stack([x, y, z])


def _layer(fn, col, soft=.0015):
    c = rgb(col)

    def layer(ctx, cur):
        sd = fn(ctx.pos.astype(F32), ctx.nrm.astype(F32))
        m = aa_mask(sd, soft)
        return cur * (1 - m[:, None]) + c[None, :] * m[:, None]
    return layer


def zone(col, a, b, lo, hi, both=True, soft=.0032):
    """沿 a→b 这根线（a 处 t = 0、b 处 t = 1）t 在 lo..hi 之间的那一圈上色（袖口、裤脚、靴筒的边）。both = 另一边也画"""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a; L2 = float(d @ d); L = math.sqrt(L2)

    def fn(P, N):
        out = np.full(len(P), 1.0, F32)
        for s in ((1, -1) if both else (1,)):
            q = P.copy(); q[:, 0] *= s
            t = ((q - a) @ d) / L2
            sd = np.maximum(lo - t, t - hi) * L
            side = (q[:, 0] * np.sign(a[0] if abs(a[0]) > 1e-6 else 1)) > -1e-3 if both else np.ones(len(P), bool)
            out = np.minimum(out, np.where(side, sd, 1.0))
        return out
    return _layer(fn, col, soft)


def zband(col, z0, z1, soft=.0032, front=None):
    """按高度 z0..z1 的一圈上色；front = 只画正面（-Y 那半，> 0）或背面（< 0）"""
    def fn(P, N):
        sd = np.maximum(z0 - P[:, 2], P[:, 2] - z1)
        if front is not None:
            sd = np.maximum(sd, P[:, 1] * (1 if front > 0 else -1) - 0.0)
        return sd
    return _layer(fn, col, soft)


def ribs(col, z0, z1, n=96, amt=.55, cy=0.0):
    """罗纹（毛衣下摆、领口）：z0..z1 这一圈画一道道竖条（n 条一圈）"""
    def layer(ctx, cur):
        P_ = ctx.pos
        band = smoothstep(z0 - .002, z0 + .002, P_[:, 2]) * (1 - smoothstep(z1 - .002, z1 + .002, P_[:, 2]))
        a = np.arctan2(P_[:, 0], P_[:, 1] - cy)
        m = band * smoothstep(-.25, .25, np.sin(a * n / 2)) * amt
        return cur * (1 - m[:, None]) + rgb(col)[None, :] * m[:, None]
    return layer


def cuff_ribs(b, col, w=.10, n=40, amt=.55):
    """袖口罗纹：手腕往上 w（按头高）那一截画一道道顺着胳膊的竖条"""
    h = b.h
    sites = []
    for s_ in ('L', 'R'):
        Wr, E = b.L['wrist' + s_], b.L['elbow' + s_]
        ax = unit(Wr - E)
        u = unit(np.cross(ax, np.array([0, 1.0, 0])))
        v = np.cross(ax, u)
        sites.append((Wr, ax, u, v))

    def layer(ctx, cur):
        out = cur
        for Wr, ax, u, v in sites:
            d = ctx.pos - Wr
            t = d @ ax
            band = smoothstep(-w * h - .004, -w * h + .004, t) * (1 - smoothstep(.0, .01, t))
            a = np.arctan2(d @ v, d @ u)
            m = band * smoothstep(-.25, .25, np.sin(a * n / 2)) * amt
            out = out * (1 - m[:, None]) + rgb(col)[None, :] * m[:, None]
        return out
    return layer


def rect(col, x0, x1, z0, z1, back=False, both=False, round=.006, edge=None, soft=.0028):
    """正面（或背面）一块圆角方的颜色（口袋、补丁、衣襟）。both = 左右各一块（x0, x1 写 +X 那边）"""
    cx, cz, hx, hz = (x0 + x1) / 2, (z0 + z1) / 2, abs(x1 - x0) / 2, abs(z1 - z0) / 2
    face = 1 if back else -1

    def sd_of(P):
        out = np.full(len(P), 1.0, F32)
        for s in ((1, -1) if both else (1,)):
            qx = np.abs(P[:, 0] * s - cx) - (hx - round)
            qz = np.abs(P[:, 2] - cz) - (hz - round)
            d = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qz, 0) ** 2) + np.minimum(np.maximum(qx, qz), 0) - round
            out = np.minimum(out, d)
        return out

    def layer(ctx, cur):
        P, N = ctx.pos.astype(F32), ctx.nrm.astype(F32)
        vis = smoothstep(.05, .25, N[:, 1] * face)
        sd = sd_of(P)
        m = aa_mask(sd, soft) * vis
        out = cur * (1 - m[:, None]) + rgb(col)[None, :] * m[:, None]
        if edge:
            e = aa_mask(np.abs(sd) - .0012, soft * .7) * vis
            out = out * (1 - e[:, None]) + rgb(edge)[None, :] * e[:, None]
        return out
    return layer


def seam(col, pts, w=.0022, both=False, dir=(0, -1, 0), depth=.05):
    """画一条缝（点不用正好在表面上）"""
    return strokes(col, [pts], w=w, dir=dir, depth=depth, both=both, taper=False)


def buttons(col, pts, r=.006, rim=None, dir=(0, -1, 0)):
    """一串扣子：pts 是 (x, y, z)（y 不用正好在表面上）；从 dir 那边看过去画成小圆，只画在朝 dir 那一面
    （原来前后方向的差也算进距离里，点写在身前很远处时一颗都画不上——2026-12-19 修）"""
    P0 = np.asarray(pts, float)
    D = unit(np.asarray(dir, float))
    K = np.eye(3) - np.outer(D, D)

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        d = np.full(len(P), 1.0, F32)
        for p in P0:
            d = np.minimum(d, np.linalg.norm((P - p) @ K, axis=1) - r)
        vis = smoothstep(.15, .45, ctx.nrm @ D)
        m = aa_mask(d, .0016) * vis
        out = cur * (1 - m[:, None]) + rgb(col)[None, :] * m[:, None]
        if rim:
            e = aa_mask(np.abs(d) - r * .18, .0012) * vis
            out = out * (1 - e[:, None]) + rgb(rim)[None, :] * e[:, None]
        return out
    return layer


def gloss(amt=.16, thresh=.55):
    """顶上一道柔和的亮（软胶的光泽；头发、靴子、帽檐用）"""
    def layer(ctx, cur):
        n = ctx.nrm
        k = smoothstep(thresh, thresh + .3, n[:, 2] * .8 - n[:, 1] * .45) * amt
        return cur + (1 - cur) * k[:, None]
    return layer


def cull_inside(part, clays, margin=.003, zmin=None):
    """删掉整个三角形都埋在别的零件里的那些（被衣服盖住的皮、被外套盖住的衬衫）。
    margin < 0：贴着外面那层表面（差 |margin| 以内）的也删；zmin：只删这个高度以上的"""
    if part is None: return None
    clays = [c for c in (clays if isinstance(clays, (list, tuple)) else [clays]) if c is not None]
    if not clays: return part
    v = np.asarray(part.v, F32)
    d = np.min([c.eval(v) for c in clays], axis=0)
    inside = d < -margin
    if zmin is not None: inside &= v[:, 2] > zmin
    a, _ = split_part(part, lambda V, T: ~np.all(inside[T], axis=1), name_a=part.name)
    return a


def tuck(P, names, clays, margin=.003, zmin=None):
    """被别的零件整个盖住的三角形删掉（衬衫在夹克里面、裤腿塞进靴子里）：names 是零件名，clays 是盖在外面的黏土"""
    names = [names] if isinstance(names, str) else list(names)
    clays = [c for x in clays for c in (x if isinstance(x, (list, tuple)) else [x]) if c is not None]   # 有的零件函数返回好几块黏土
    for i, p in enumerate(P.parts):
        if p.name in names:
            q = cull_inside(p, clays, margin, zmin)
            q.wmode, q.slot = p.wmode, p.slot
            P.parts[i] = q


__all__.append('tuck')


def _build(c, name, skin, tris, voxel, dense=1.0, line=1.0, face=False, sym=True):
    if not hasattr(skin, 'ao'): skin.ao = .45      # 夹缝压暗只要四成半：原来一块块灰斑（2026-12-19 审查）
    p = c.build(name, skin, tris=tris, voxel=voxel, face=face, sym=sym, dense=dense, line=line)
    p._clay = c
    return p


# ---------- 头 ----------

class Head:
    def __init__(self, clay, part, F):
        self.clay, self.part, self.F = clay, part, F


def head(P, b, skin, F, ears=True, cheeks=1.0, chin=1.0, neck_r=1.0, tris=1100, extra=None):
    """头 + 脖子 + 耳朵。脸画在 F（pface.FaceSpec）上，印在头的正面；正面单独一块高密度贴图"""
    h = b.h
    L = b.L
    zc = b.z['chin']
    y0 = b.head_c[1]
    W = b.p['hw'] * h
    c = Clay(k=.10 * h)
    c.ell((0, y0 + .05 * h, zc + .56 * h), (W * .5, .47 * h, .44 * h), name='cranium')
    c.ell((0, y0 - .08 * h, zc + .30 * h), (W * .40, .33 * h, .30 * h * chin), name='face')
    c.ell((W * .20, y0 - .14 * h, zc + .28 * h), (W * .21 * cheeks, .18 * h, .17 * h), both=True, k=.08 * h, name='cheek.L')
    if ears:
        # 耳朵往外立一点、和脑袋的接缝收紧（原来扁扁一片贴在头上、没有轮廓）
        c.ell((W * .50, y0 + .05 * h, zc + .37 * h), (.07 * h, .085 * h, .12 * h), rot=(0, 0, -12), both=True, k=.022 * h, name='ear.L')
    nr = .15 * h * neck_r * (W / (.88 * h)) ** .5
    c.tube([(0, y0 + .04 * h, zc + .16 * h), (0, L['neckBase'][1] + .01 * h, b.z['nb'] - .18 * h)], r=[nr, nr * 1.05], k=.06 * h, name='neck')
    if extra: extra(c)
    ink = dk(skin, .5)
    lay = [face_layer(F)]
    if ears:
        lay.insert(0, strokes(dk(skin, .22), [[(W * .55, y0 + .03 * h, zc + .42 * h), (W * .56, y0 + .01 * h, zc + .36 * h),
                                                  (W * .55, y0 + .03 * h, zc + .31 * h)]], w=.006 * h * 4, dir=(1, 0, 0), both=True))
        # 耳朵外沿一圈深一点的线（侧面看得出耳朵的轮廓）
        rim = [(W * .55, y0 + .05 * h + math.sin(a) * .075 * h, zc + .37 * h + math.cos(a) * .105 * h) for a in np.radians(np.linspace(-150, 150, 9))]
        lay.insert(0, strokes(dk(skin, .42), [rim], w=.005 * h * 3, dir=(1, 0, 0), both=True))
    sk = Skin(skin, *lay, shade=.75)
    part = _build(c, 'head', sk, tris, voxel=.0055, face=(0, y0 - .3 * h, F.eye_z, .3 * h), dense=1.0)
    # 脸的正面单独一块（贴图密度高，五官才清楚）
    cy = y0 - .12 * h

    def front(V, T):
        cen = V[T].mean(1)
        n = np.asarray(part.n)[T].mean(1)
        return (cen[:, 1] < cy) & (n[:, 1] < -.30) & (cen[:, 2] > zc - .02 * h) & (cen[:, 2] < F.eye_z + .30 * h) & (np.abs(cen[:, 0]) < W * .46)
    fp, rest = split_part(part, front, name_a='face', name_b='head')
    fp.dense = 3.2 if P.tex >= 1024 else 3.6
    fp.slot, rest.slot = 'face', 'skin'
    hd = Head(c, rest, F)
    hd.face = fp
    hd.skin = sk
    P._head = hd
    return hd


def head_add(P, hd, covers=()):
    """头的零件放进人物：被头发、帽子、领子盖住的皮先删掉"""
    clays = [x for x in covers if x is not None]
    rest = cull_inside(hd.part, clays, .004)
    P.add(hd.face, 'neck', 'face')
    P.add(rest, 'neck', 'skin')


__all__.append('head_add')


# ---------- 手 ----------

def hands(P, b, skin, size=1.0, glove=None, tris=260):
    """连指手套那样的手：一个圆圆扁扁的手掌 + 往前的大拇指（手心朝身子、拇指朝前）"""
    h = b.h
    L = b.L
    W, T = L['wristL'], L['handTip' + 'L']
    d = unit(T - W)
    lh = b.p['hand'] * h * size * 1.28              # 2026-12-19：手大三成（原来小小一团看不出是手）
    R = rot_frame(d, (1, 0, 0))
    c = Clay(k=.05 * h)
    pc = W + d * lh * .46
    c.ell(pc, (lh * .30, lh * .40, lh * .52), rot=R, both=True, name='palm.L')
    th = W + d * lh * .30 + np.array([-lh * .06, -lh * .34, 0])
    c.ell(th, (lh * .15, lh * .15, lh * .30), rot=rot_frame(unit(d + np.array([0, -1.3, 0])), (1, 0, 0)), both=True, k=.016 * h, name='thumb.L')
    c.tube([W - d * lh * .10, W + d * lh * .12], r=lh * .22, both=True, name='wrist.L')
    col = glove or skin
    sk = Skin(col, shade=.8)
    p = _build(c, 'hands', sk, tris, voxel=.0045, dense=1.1, sym=True)
    P.add(p, 'hand', 'skin')
    return c


# ---------- 头发 ----------

def hair(P, b, hd, col, style='spiky', hi=None, bangs=None, line=1.0, tris=1100, under=None, extra=None, part_side=0, length=1.0,
         spikes=None, back=1.0, sides=1.0, hat=None, brow=0.0, top=1.0, bang_y=1.0):
    """头发：贴着脑袋的一层壳 + 一绺一绺的大块（尖、刘海、马尾、发髻）。
    style：spiky 刺刺的短发 / ponytail 马尾 / bun 盘起来的发髻 / side 往一边梳的短发 / tufts 光头两边一点（戴帽子的老人）
    hat：戴帽子的话传帽子的黏土进来——头顶被帽子盖住的那些不做（省三角形），刺只长在帽檐下面。
    brow：发际线往上挪多少（按头高；老人、大人露出额头）；top：头顶那几撮翘多高（0 = 不要）；bang_y：刘海往前伸多少（1 = 默认，小一点更贴额头）
    返回头发的黏土（给 head_add 删被盖住的皮）"""
    h = b.h
    zc = b.z['chin']
    y0 = b.head_c[1]
    W = b.p['hw'] * h
    F = hd.F
    c = Clay(k=.06 * h)
    hl = F.eye_z + (.22 + brow) * h                              # 刘海下沿 / 发际线（眉毛上面一点）
    cz = zc + .56 * h
    if True:
        # 壳：比脑袋大一圈，脸那块挖掉（swept 贴得更紧：头发量六成；tufts 是帽子下面后脑勺一整片白发）
        th_ = .022 if style == 'swept' else .03 if style == 'tufts' else .05
        c.ell((0, y0 + .07 * h, cz + .015 * h), (W * .5 + th_ * h, (.47 + th_ * .6) * h * back, .44 * h + th_ * .6 * h), name='shell')
        c.ell((0, y0 - .40 * h, zc + .10 * h), (W * .62, .38 * h, (hl - zc) - .05 * h), op='sub', k=.06 * h, name='facecut')
        c.box((0, y0 + .05 * h, zc - .05 * h), (W * .8, .7 * h, .20 * h), op='sub', k=.05 * h, name='necut')
    # 壳的表面上某个方位、某个高度的点（ang：0 = 正后方、90 = 左边、180 = 正前方；out = 再往外多少）
    Sc = np.array([0, y0 + .07 * h, cz + .015 * h])
    Sr = np.array([W * .5 + .05 * h, .50 * h * back, .47 * h])

    def on_shell(ang, z, out=0.0):
        a = math.radians(ang)
        f = math.sqrt(max(0.05, 1 - ((z - Sc[2]) / Sr[2]) ** 2))
        d = np.array([math.sin(a), math.cos(a), 0.0])
        return Sc + np.array([d[0] * Sr[0] * f, d[1] * Sr[1] * f, z - Sc[2]]) + d * out, d

    if style in ('spiky', 'side'):
        # 一绺一绺贴着脑袋往下长，下沿是一个个圆圆的尖（软胶玩具的头发：大块、光滑、尖是钝的），尖往外翘一点
        locks = spikes if spikes is not None else [
            # (方位, 发根高度（按头高，从下巴算）, 尖的高度, 粗细, 往外翘)
            (55, .78, .44, .12, .05), (80, .74, .40, .12, .06), (105, .70, .42, .11, .05), (128, .68, .50, .10, .04),
            (30, .80, .40, .13, .06), (6, .80, .36, .13, .06)]
        for ang, zr, zt, r, fl in locks:
            if ang >= 100: zt = max(zt, .50)     # 靠前的鬓角停在颧骨上面，不横着割过脸颊（2026-12-19 审查）
            if hat is not None:
                zr = min(zr, .60)              # 戴帽子：发根藏在帽圈下面，不从帽子上冒出来
            for sd in ((1, -1) if 0 < ang < 180 else (1,)):
                A0, d0 = on_shell(ang * sd, zc + zr * h, (-.07 if hat is not None else -.03) * h)
                A1, d1 = on_shell(ang * sd, zc + (zr + zt) / 2 * h, .015 * h)
                A2, _ = on_shell(ang * sd + sd * 6, zc + zt * h, (.045 + fl) * h)
                c.tube([A0, A1, A2], r=[r * h, r * h * .72, .02 * h], k=.05 * h)
        if hat is None and top > 0:
            # 头顶几撮往后上方翘（前面两撮朝后，免得像两只耳朵）
            for ang, up in ((0, .30), (35, .22), (-35, .22), (150, .18), (-150, .18)):
                A0, d0 = on_shell(ang, cz + .30 * h, -.05 * h)
                tipv = A0 + unit(d0 * (.8 if abs(ang) < 90 else .25) + np.array([0, .55, 1.0])) * .22 * h * length * top
                c.tube([A0, (A0 + tipv) / 2 + d0 * .03 * h, tipv], r=[.13 * h, .09 * h, .02 * h], k=.05 * h)
        if bangs is None:
            bangs = [(-.36, .20, -.10), (-.12, .24, -.02), (.14, .22, .06), (.38, .18, .10)]
    if style == 'swept':
        # 往后梳的刺头：发际线高、额头上几大撮往后上方翘（4–6 撮），两边短短贴着
        for ang, zr, ln, r, up_ in (spikes or [(180, .86, .30, .12, .35), (155, .86, .24, .11, .18), (-155, .86, .24, .11, .18),
                                               (128, .82, .16, .09, .05), (-128, .82, .16, .09, .05), (0, .90, .18, .12, .35)]):
            A0, d0 = on_shell(ang, zc + zr * h, -.04 * h)
            back_ = np.array([0, 1.0, 0]) if abs(ang) > 90 else d0
            tipv = A0 + unit(back_ * .9 + np.array([0, 0, up_]) + d0 * .25) * ln * h
            c.tube([A0, (A0 + tipv) / 2 + d0 * .035 * h + np.array([0, 0, .03 * h]), tipv], r=[r * h, r * h * .75, .02 * h], k=.04 * h)
        for ang in (80, -80, 50, -50):
            A0, d0 = on_shell(ang, zc + .70 * h, -.03 * h)
            A2, _ = on_shell(ang, zc + .52 * h, .03 * h)
            c.tube([A0, A2], r=[.09 * h, .02 * h], k=.04 * h)
    if bangs:
        for x, ln, sw in bangs:
            bx = x * W
            # 越靠两边越往后（贴着圆脑袋），不往前飘
            fy = lambda xx: math.sqrt(max(.35, 1 - (xx / (W * .70)) ** 2))
            # 戴帽子：发根压低、细一点，藏在帽檐里，不从帽子两边鼓出来
            hz = .12 if hat is not None else .24
            root = np.array([bx * (.55 if hat is not None else .7), y0 - .22 * h, hl + hz * h])
            tipv = np.array([bx + sw * W, y0 - .47 * h * bang_y * fy(bx + sw * W), hl - ln * h + .12 * h])
            mx = root[0] * .4 + tipv[0] * .6
            mid = np.array([mx, y0 - .46 * h * bang_y * fy(mx), (root[2] + tipv[2]) / 2 + .03 * h])
            c.tube([root, mid, tipv], r=[(.10 if hat is not None else .13) * h, .09 * h, .022 * h], k=.05 * h)
    if style == 'ponytail':
        # 马尾：后脑勺高处扎起来，往后下方垂，末端尖一点、微微往外翘
        r0 = np.array([0, y0 + .48 * h, zc + .72 * h])
        pts = [r0 + [0, -.04 * h, 0], r0 + [0, .16 * h, -.06 * h], r0 + [0, .24 * h, -.30 * h * length], r0 + [0, .22 * h, -.58 * h * length],
               r0 + [0, .30 * h, -.78 * h * length]]
        c.tube(pts, r=[.13 * h, .20 * h, .19 * h, .14 * h, .04 * h], k=.05 * h, name='pony')
        for x, ln in ((-.30, .30), (.30, .30)):
            c.tube([np.array([x * W * 1.25, y0 - .20 * h, hl + .10 * h]), np.array([x * W * 1.45, y0 - .22 * h, hl - .12 * h]),
                    np.array([x * W * 1.40, y0 - .24 * h, hl - ln * h])], r=[.09 * h, .07 * h, .02 * h], k=.04 * h)
    if style == 'bun':
        bc = np.array([0, y0 + .30 * h, zc + 1.02 * h]) if (extra is None or not isinstance(extra, dict)) else np.asarray(extra['bun'], float)
        out_ = unit(bc - np.array([0, y0, zc + .56 * h]))
        # 发髻是鼓鼓的一团（往外顶出来，原来贴着后脑勺像一片圆饼）
        c.ell(bc + out_ * .06 * h, (.24 * h, .24 * h, .23 * h), k=.03 * h, name='bun')
        bc = bc + out_ * .08 * h
        for k in range(3):
            a = k * 2.1
            ax = unit(out_ + np.array([math.sin(a) * .5, 0, math.cos(a) * .5]))
            c.torus(bc + out_ * .03 * h, .16 * h, .045 * h, axis=tuple(ax), k=.012 * h)
    if style == 'tufts':
        # 帽子下面后脑勺、两鬓一整片白发（上面的壳），下沿一撮一撮圆圆的（原来只有两边两团，像耳罩、后脑勺是光的）
        for a in (-120, -84, -44, 0, 44, 84, 120):
            A, d_ = on_shell(a, zc + .30 * h + .05 * h * (abs(a) / 120) ** 2, -.03 * h)
            c.ell(A, (.075 * h, .075 * h, .07 * h), k=.04 * h)
    if hat is not None:
        c.sub(hat, k=.01 * h)
    lay = [gloss(.10)]
    hi = hi or lt(col, .30)
    # 一道柔和的亮带（绕着头顶的一圈）
    hc = np.array([0, y0 + .05 * h, cz])

    def band(ctx, cur):
        d = ctx.pos - hc
        r = np.linalg.norm(d, axis=1) + 1e-9
        el = np.degrees(np.arcsin(np.clip(d[:, 2] / r, -1, 1)))
        m = smoothstep(42, 47, el) * (1 - smoothstep(58, 63, el)) * smoothstep(-.2, .3, -ctx.nrm[:, 1] * .6 + ctx.nrm[:, 2] * .8)
        return cur * (1 - m[:, None] * .75) + rgb(hi)[None, :] * (m[:, None] * .75)
    lay.append(band)
    sk = Skin(col, *lay, shade=.7)
    p = _build(c, 'hair', sk, tris, voxel=.0055, dense=1.0, line=line, sym=part_side == 0)
    P.add(p, 'head', 'hair')
    return c


# ---------- 上衣 ----------

def _torso(c, b, t0, t1, ex, exd=None, flare=0.0, n=9, name='torso', k=None, lean=0.0, cap=.55, front=0.0):
    ts = np.linspace(t0, t1, n)
    rings = []
    for t in ts:
        z, rx, ry, cy = b.ring(t, ex, exd)
        if t < .2 and flare:
            f = (.2 - t) / .2
            rx += flare * f * b.h; ry += flare * f * b.h * .8
        cy += lean * b.h * (t - .5) + front * b.h
        rings.append((0.0, cy, z, rx, ry))
    c.bean(rings, cap=cap, k=k, name=name)
    return rings


def top(P, b, col, kind='shirt', ex=None, t0=None, t1=1.0, open=None, collar=None, hood=False, hood_col=None, lining=None,
        flare=0.0, layers=(), tris=900, name=None, line=1.0, below=None, vent=False, shoulder=1.0, cut=None):
    """一件上衣的身子（袖子另外用 sleeves）。
    kind：shirt / tee（贴身那层）/ jacket（夹克，到胯）/ hoodie（带帽子）/ sweater（毛衣）/ cardigan / labcoat（到膝盖）/ coat（长外套，到小腿）/ vest
    open：前面敞开的宽度（0 = 扣着；给一个数 = 上面窄下面宽的开口，按头高算）
    collar：None / 'round' / 'turtle'（高领）/ 'stand'（立领）/ 'lapel'（翻领）/ 'shirt'（衬衫领）
    lining：敞开的地方露出来的里子颜色（长外套的红里子）
    below：下面那层的黏土（敞开时开口要挖到它下面去）
    返回黏土"""
    h = b.h
    long_ = {'labcoat': -.95, 'coat': -1.45, 'dress': -.9}.get(kind)
    ex = ex if ex is not None else {'shirt': .03, 'tee': .03, 'jacket': .065, 'hoodie': .07, 'sweater': .07, 'cardigan': .07,
                                    'labcoat': .085, 'coat': .095, 'vest': .06, 'dress': .05}.get(kind, .05) * h
    t0 = t0 if t0 is not None else {'shirt': .10, 'tee': .12, 'jacket': .10, 'hoodie': .08, 'sweater': .10, 'cardigan': .06,
                                     'vest': .14}.get(kind, .05)
    c = Clay(k=.08 * h)
    if long_ is None:
        _torso(c, b, t0, t1, ex, flare=flare, name='torso')
    else:
        # 长外套：身子 + 一条往下张开的下摆（到膝盖 / 小腿）
        _torso(c, b, .30, t1, ex, name='torso')
        zt = b.z['crotch'] + .30 * (b.z['nb'] - b.z['crotch'])
        zb = max(b.L['kneeL'][2] + long_ * .45 * h, .06)
        rx0, ry0 = b.ring(.30, ex)[1:3]
        hipx = b.ring(.14, ex)[1] + .02 * h
        ry0 = max(ry0, b.ring(.14, ex)[2] + .01 * h)
        rings = [(0, b.ring(.30, ex)[3], zt + .05 * h, rx0, ry0), (0, .01 * h, b.z['hip'], hipx + .01 * h, ry0 * 1.05)]
        nz = 4
        for i in range(1, nz + 1):
            f = i / nz
            z = b.z['hip'] + (zb - b.z['hip']) * f
            rings.append((0, .02 * h * f, z, hipx + (.10 + flare) * h * f, ry0 * 1.05 + (.06 + flare * .7) * h * f))
        c.bean(rings, cap=.25, name='skirt')
    if collar == 'turtle':
        z1 = b.z['nb']
        ny = b.L['neckBase'][1]
        c.bean([(0, ny + .01 * h, z1 - .10 * h, .25 * h, .23 * h), (0, ny + .012 * h, z1 + .04 * h, .215 * h, .20 * h),
                (0, ny + .015 * h, z1 + .13 * h, .20 * h, .19 * h)], cap=.12, k=.05 * h, name='collar')
    elif collar == 'stand':
        z1 = b.z['nb']
        ny = b.L['neckBase'][1]
        c.bean([(0, ny + .02 * h, z1 - .10 * h, .28 * h, .26 * h), (0, ny + .04 * h, z1 + .15 * h, .25 * h, .24 * h)], cap=.10, k=.04 * h, name='collar')
    if hood:
        # 帽子：后颈一圈厚厚的卷
        z1 = b.z['nb']
        arc = [(math.sin(a) * .30 * h, b.L['neckBase'][1] + math.cos(a) * .24 * h + .04 * h, z1 + .02 * h - math.cos(a) * .04 * h)
               for a in np.radians(np.linspace(-80, 80, 7))]
        c.tube(arc, r=.13 * h, k=.05 * h, name='hood')
        # 背上搭着的帽兜：厚厚一片（2026-12-19：原来薄得看不出来）
        c.ell((0, b.L['neckBase'][1] + .36 * h, z1 - .14 * h), (.34 * h, .15 * h, .30 * h), k=.06 * h, name='hoodback')
    if open:
        # 前面的开口：上窄下宽的楔子，挖到下面那层的下面
        zt, zb_ = b.z['nb'] + .2 * h, (b.z['crotch'] - 2 * h if long_ else b.z['crotch'])
        wt, wb = open[0] * h if isinstance(open, (tuple, list)) else .04 * h, (open[1] if isinstance(open, (tuple, list)) else open) * h

        def wedge(Pp, zt=zt, zb_=zb_, wt=wt, wb=wb):
            f = np.clip((zt - Pp[..., 2]) / (zt - zb_), 0, 1)
            w = wt + (wb - wt) * f ** .8
            front_d = Pp[..., 1] + .02 * h       # 只挖正面那半（y < 0）
            return np.maximum(np.abs(Pp[..., 0]) - w, front_d)
        c.sdf(wedge, ((-.5, -.6, -.1), (.5, -.0, 1.1)), op='sub', k=.012 * h, name='open')
    if vent:
        def vent_fn(Pp, zv=b.z['crotch'] - .1 * h):
            return np.maximum(np.maximum(np.abs(Pp[..., 0]) - .012 * h, Pp[..., 2] - zv), -Pp[..., 1] + .05 * h)
        c.sdf(vent_fn, ((-.2, 0, -.1), (.2, .6, .9)), op='sub', k=.006 * h, name='vent')
    # 大立领、翻领放在挖开口后面（不然开口把它们也挖掉了）
    if collar == 'flare':
        # 大立领：脖子后面一圈空心的领子，越往上越往外翻开（前面不封口），两头顺着开口往下变成平平的驳头；里面一面是里子颜色（见下面 flare_in）
        z1 = b.z['nb']
        ny = b.L['neckBase'][1]
        za, zb2, R0, R1, th = z1 - .08 * h, z1 + .24 * h, .24 * h, .36 * h, .022 * h

        def flare_fn(Pp, ny=ny, za=za, zb2=zb2, R0=R0, R1=R1, th=th):
            x, y, z = Pp[..., 0], Pp[..., 1] - ny - .02 * h, Pp[..., 2]
            rho = np.sqrt(x * x + (y / .92) ** 2) + 1e-9
            f = np.clip((z - za) / (zb2 - za), 0, 1)
            Rz = R0 + (R1 - R0) * f ** 1.6
            d = np.maximum(np.abs(rho - Rz) - th, np.maximum(za - z, z - zb2))
            ang = np.abs(np.arctan2(x, y))                       # 0 = 正后方
            return np.maximum(d, (ang - math.radians(128)) * rho)
        c.sdf(flare_fn, ((-.5, ny - .5, za - .05), (.5, ny + .5, zb2 + .05)), k=.02 * h, name='flare.L')
        zc_ = b.z['chest'] - .05 * h
        _, rxc, ryc, cyc = b.ring(.70, ex)
        wt_ = (open[0] if isinstance(open, (tuple, list)) else .08) * h if open else .08 * h
        for s_ in (1, -1):
            a = math.radians(128)
            top_ = (s_ * math.sin(a) * (R0 + .02 * h), ny + .02 * h + math.cos(a) * (R0 + .02 * h) * .92, z1 + .02 * h)
            pts = [top_, (s_ * (wt_ + .12 * h), cyc - ryc - .005 * h, (z1 + zc_) / 2), (s_ * (wt_ + .03 * h), cyc - ryc - .01 * h, zc_)]
            c.tube(pts, r=[.08 * h, .10 * h, .025 * h], ry=[.024 * h] * 3, up=(0, -1, 0), k=.02 * h, name='flare.R' if s_ > 0 else 'flare.RR')
    elif collar == 'lapel':
        # 翻领：开口两边各一片平平的三角，从领口贴着胸口翻到胸下
        z1 = b.z['nb']
        ny = b.L['neckBase'][1]
        zc_ = b.z['chest'] - .25 * h
        _, rxc, ryc, cyc = b.ring(.62, ex)
        wt_ = (open[0] if isinstance(open, (tuple, list)) else .06) * h if open else .06 * h
        for s_ in (1, -1):
            pts = [(s_ * .18 * h, ny - .10 * h, z1 + .02 * h), (s_ * (wt_ + .13 * h), cyc - ryc - .005 * h, (z1 + zc_) / 2), (s_ * (wt_ + .05 * h), cyc - ryc - .01 * h, zc_)]
            c.tube(pts, r=[.07 * h, .085 * h, .02 * h], ry=[.022 * h] * 3, up=(0, -1, 0), k=.02 * h, name='lapel.L' if s_ > 0 else 'lapel.R')
    if cut is not None:
        cut(c)
    lay = list(layers)
    if lining and open:
        # 敞开处的里子：挖出来的那几面（衣服里面）上色
        lay.insert(0, _inner(c, lining))
    if collar == 'lapel':
        lid = [c.prim_id('lapel.L'), c.prim_id('lapel.R')]
        lcol = dk(col, .09)

        def lapel_col(ctx, cur, lid=lid, lcol=lcol):
            if ctx.prim is None: return cur
            m = np.isin(ctx.prim, lid).astype(F32)
            return cur * (1 - m[:, None]) + rgb(lcol)[None, :] * m[:, None]
        lay.insert(0, lapel_col)
    if collar == 'flare' and lining:
        # 立领朝里（朝脖子）的那面、驳头朝前那面的外沿：里子颜色
        fid = [c.prim_id('flare.L'), c.prim_id('flare.R'), c.prim_id('flare.RR')]
        nx_, ny_ = b.L['neckBase'][0], b.L['neckBase'][1]

        def flare_in(ctx, cur, fid=fid, ny_=ny_):
            if ctx.prim is None: return cur
            on = np.isin(ctx.prim, fid)
            P_, N_ = ctx.pos, ctx.nrm
            to_axis = np.stack([-P_[:, 0], ny_ - P_[:, 1], np.zeros(len(P_))], 1)
            inward = np.sum(N_ * to_axis, 1) > 0                       # 立领朝脖子那面
            low = P_[:, 2] < b.z['nb'] - .04 * h
            facing = (P_[:, 0] * N_[:, 0] < 0) & (N_[:, 1] < .2)       # 驳头朝开口那条边
            m = (on & np.where(low, facing, inward)).astype(F32)
            return cur * (1 - m[:, None]) + rgb(lining)[None, :] * m[:, None]
        lay.insert(0, flare_in)
    sk = Skin(col, *lay, shade=.85)
    p = _build(c, name or kind, sk, tris, voxel=.007 if long_ else .0062, dense=1.0, line=line)
    P.add(p, 'coat' if long_ is not None else 'torso', 'top')
    return c


def _inner(c, col):
    """挖出来的面（开口的切面）上色：离切口那块形状很近的地方"""
    cut = next(p for p in c.prims if p.name == 'open')

    def layer(ctx, cur):
        d = cut.eval_fn(ctx.pos.astype(F32))
        m = aa_mask(np.abs(d) - .004, .0012)
        return cur * (1 - m[:, None]) + rgb(col)[None, :] * m[:, None]
    return layer


def sleeves(P, b, col, ex=None, end=1.0, cuff=None, cuff_w=.10, flare=0.0, tris=520, roll=0.0, name='sleeves', layers=(), line=1.0,
            short=False):
    """两只袖子：一根圆管从肩关节（圆头正好在关节上）到手腕。end：到手腕的几成（短袖 0.45）；cuff：袖口颜色"""
    h = b.h
    L = b.L
    ex = ex if ex is not None else .05 * h
    ar = b.r_arm
    S, E, Wr = L['shoulderL'], L['elbowL'], L['wristL']
    c = Clay(k=.05 * h)
    if end <= .5:
        Ee = S + (E - S) * min(1, end / .5)
        c.tube([S, Ee], r=[ar + ex + .02 * h, ar + ex * .9 + flare * h], both=True, name='sleeve.L')
        tip = Ee
    else:
        f = (end - .5) / .5
        We = E + (Wr - E) * f
        c.tube([S, (S + E) / 2, E, We + unit(Wr - E) * .02 * h], r=[ar + ex + .02 * h, ar + ex, ar * .92 + ex, ar * .80 + ex + flare * h],
               both=True, name='sleeve.L')
        tip = We
    lay = list(layers)
    if cuff:
        a, bb = (S, tip)
        lay.append(zone(cuff, a, bb, 1 - cuff_w / max(np.linalg.norm(bb - a) / h, .1), 1.2))
    sk = Skin(col, *lay, shade=.85)
    p = _build(c, name, sk, tris, voxel=.0055, dense=1.0, line=line)
    P.add(p, 'arm', 'top')
    return c


# ---------- 裤子、裙子 ----------

def trousers(P, b, col, ex=None, end=1.0, cuff=None, cuff_w=.10, flare=0.0, tris=900, layers=(), legs_col=None, pelvis=True,
             name='trousers', t1=.46, line=1.0):
    """裤子：屁股一块（跟胯）+ 两条裤腿（顶上圆头在胯关节上）。end：到脚踝的几成（短裤 0.55）；legs_col：裤腿下面露出来的腿（袜子、打底裤）"""
    h = b.h
    L = b.L
    ex = ex if ex is not None else .035 * h
    lr = b.r_leg
    H, K, A = L['hipL'], L['kneeL'], L['ankleL']
    cs = []
    if pelvis:
        c = Clay(k=.08 * h)
        _torso(c, b, -.10, t1, ex + .01 * h, name='pelvis', n=6, cap=.6)
        sk = Skin(col, *layers, shade=.85)
        p = _build(c, name + '_top', sk, 520, voxel=.006, dense=1.0, line=line)
        P.add(p, 'hips', 'bottom')
        cs.append(c)
    c = Clay(k=.02 * h)
    rH = lr + ex + .01 * h
    if end <= .5:
        Ke = H + (K - H) * (end / .5)
        c.tube([H, Ke], r=[rH, lr * .9 + ex + flare * h], both=True, name='leg.L')
        tip = Ke
    else:
        f = (end - .5) / .5
        Ae = K + (A - K) * f
        c.tube([H, (H + K) / 2, K, Ae], r=[rH, lr * .95 + ex, lr * .82 + ex, lr * .74 + ex + flare * h], both=True, name='leg.L')
        tip = Ae
    lay = list(layers)
    if cuff:
        lay.append(zone(cuff, H, tip, 1 - cuff_w / max(np.linalg.norm(tip - H) / h, .1), 1.2))
    sk = Skin(col, *lay, shade=.85)
    p = _build(c, name, sk, tris, voxel=.0055, dense=1.0, line=line)
    P.add(p, 'pants', 'bottom')
    cs.append(c)
    if legs_col and end < 1:
        c2 = Clay(k=.05 * h)
        c2.tube([K + (H - K) * .2, K, A + np.array([0, 0, .06 * h])], r=[lr * .86, lr * .76, lr * .62], both=True, name='calf.L')
        p2 = _build(c2, 'tights', Skin(legs_col, gloss(.08), shade=.85), 360, voxel=.005, dense=.9, line=line)
        P.add(cull_inside(p2, [c]), 'pants', 'bottom')
        cs.append(c2)
    return cs


def skirt(P, b, col, length=1.0, flare=.20, t1=.48, tris=900, layers=(), name='skirt', line=1.0):
    """裙子：腰到 length（1 = 到脚踝上面一点、0.5 = 到膝盖）往下张开的一整块（跟胯，两边慢慢分给两条腿）"""
    h = b.h
    zt = b.z['crotch'] + t1 * (b.z['nb'] - b.z['crotch'])
    zk = b.L['kneeL'][2]
    za = b.L['ankleL'][2] + .12 * h
    zb = zk + (za - zk) * max(0, (length - .5) / .5) if length >= .5 else b.z['crotch'] - (b.z['crotch'] - zk) * length / .5
    c = Clay(k=.08 * h)
    rings = []
    for f in np.linspace(0, 1, 7):
        z = zt + (zb - zt) * f
        t = b.t_of(z)
        if z > b.z['crotch']:
            _, rx, ry, cy = b.ring(max(t, 0), .04 * h)
        else:
            _, rx, ry, cy = b.ring(0, .04 * h)
        g = smoothstep(.10, 1.0, f)
        rings.append((0, cy, z, rx + flare * h * g, ry + flare * h * g * .85))
    c.bean(rings, cap=.30, name='skirt')
    sk = Skin(col, *layers, shade=.85)
    p = _build(c, name, sk, tris, voxel=.0065, dense=1.0, line=line)
    P.add(p, 'skirt', 'bottom')
    return c


# ---------- 鞋 ----------

def boots(P, b, col, sole=None, shaft=.32, toe=None, laces=None, cuff=None, tris=520, kind='boot', size=1.0, name='boots', line=1.0):
    """鞋：脚掌圆头 + 平底，boot 带靴筒（shaft = 靴筒多高，按头高算），flat = 平底鞋（矮帮）"""
    h = b.h
    A = b.L['ankleL']
    fl = b.p['foot'] * h * size
    c = Clay(k=.05 * h)
    fw = b.r_leg * .95 * size
    top_z = A[2] + (shaft * h if kind == 'boot' else .02 * h)
    c.tube([A + [0, .01 * h, top_z - A[2]], A + [0, .0, .0]], r=[b.r_leg * .80 + .055 * h, fw * .95], both=True, name='shaft.L')
    if kind == 'boot':   # 靴口翻出来一圈
        c.tube([A + [0, .01 * h, top_z - A[2] - .02 * h], A + [0, .01 * h, top_z - A[2] + .01 * h]], r=b.r_leg * .80 + .07 * h, both=True, k=.02 * h, name='rim.L')
    fc = np.array([A[0], A[1] - fl * .22, fl * .19])
    c.ell(fc, (fw * 1.02, fl * .52, fl * .24), both=True, name='foot.L')
    c.ell(fc + [0, -fl * .30, -fl * .01], (fw * .98, fl * .26, fl * .20), both=True, k=.03 * h, name='toe.L')
    c.box((0, 0, -.5), (1, 1, .5), op='sub', k=.004)                  # 平底：z = 0 以下切掉
    sole = sole or dk(col, .45)
    lay = [zband(sole, -1, .028 * h * 1.4), gloss(.10, .4)]
    if toe:
        lay.insert(1, _layer(lambda Pp, Nn: np.where(Pp[:, 1] < A[1] - fl * .40, -1.0, 1.0) * 1.0 + 0 * Pp[:, 0], toe))
    if laces:
        # 鞋带：靴筒正面从脚背到靴口交叉几道
        xs, yf = A[0], A[1] - (b.r_leg * .80 + .055 * h) * .92
        pts = []
        n = 3 if kind == 'boot' else 1
        for k in range(n):
            z = A[2] + .02 * h + (top_z - A[2] - .06 * h) * k / max(n - 1, 1)
            pts.append([(xs - .035 * h, yf, z), (xs + .035 * h, yf, z + .04 * h)])
            pts.append([(xs + .035 * h, yf, z), (xs - .035 * h, yf, z + .04 * h)])
        lay.append(strokes(laces, pts, w=.006 * h, dir=(0, -1, 0), depth=.04 * h, both=True, taper=False))
    if cuff:
        lay.append(zband(cuff, top_z - .05 * h, top_z + .1))
    sk = Skin(col, *lay, shade=.8)
    p = _build(c, name, sk, tris, voxel=.005, dense=1.0, line=line)
    P.add(p, 'foot', 'shoes')
    return c


# ---------- 帽子 ----------

def cap(P, b, hd, col, brim=None, logo=None, logo_col='#ffffff', tris=560, size=1.0, brim_len=1.0, tilt=0.0, name='cap', puff=1.0):
    """报童帽 / 鸭舌帽：比头发大一圈的鼓鼓的圆顶（顶上一颗扣子、几道缝线）+ 往前的帽檐。
    logo='wave' 帽子正面印两道浪的标。返回黏土（头发会把被盖住的部分去掉）"""
    h = b.h
    zc = b.z['chin']
    y0 = b.head_c[1]
    W = b.p['hw'] * h
    c = Clay(k=.05 * h)
    zb = zc + .62 * h                                            # 帽口（发际线那一圈）
    cc = np.array([0, y0 - .01 * h, zc + .74 * h])
    R = np.array([(W * .5 + .10 * h) * size * puff, .57 * h * size * puff, .40 * h * size])
    c.ell(cc, R, name='crown')
    c.box((0, y0, zb - .5), (1, 1, .5), op='sub', k=.012 * h)
    c.ell(cc + [0, 0, R[2] - .015 * h], (.05 * h, .05 * h, .035 * h), k=.015 * h, name='button')
    brim_c = np.array([0, cc[1] - R[1] * .92, zb + .045 * h])
    c.ell(brim_c, (W * .44 * size, .25 * h * brim_len, .045 * h), rot=(10 + tilt, 0, 0), k=.03 * h, name='brim')
    lay = [gloss(.10)]
    brim_id = c.prim_id('brim')
    if brim:
        lay.append(lambda ctx, cur: np.where((ctx.prim == brim_id)[:, None], rgb(brim)[None, :], cur) if ctx.prim is not None else cur)
    # 缝线：从扣子往四周 6 道
    sd = dk(col, .28)
    seams = []
    for k in range(6):
        a = math.radians(30 + 60 * k)
        pts = []
        for e in np.linspace(.15, 1.0, 7):
            pts.append(tuple(cc + np.array([math.sin(a) * R[0] * e, math.cos(a) * R[1] * e, R[2] * math.sqrt(max(0, 1 - e * e)) + .004 * h])))
        seams.append(pts)
    crown_id = c.prim_id('crown')
    lay.append(strokes(sd, seams, w=.0065 * h, dir=(0, 0, 1), depth=.5, taper=False, prim=crown_id))
    bandc = rgb(dk(col, .14))

    def band(ctx, cur):
        if ctx.prim is None: return cur
        m = (ctx.prim == crown_id) & (ctx.pos[:, 2] < zb + .055 * h)
        out = cur.copy(); out[m] = bandc
        return out
    lay.append(band)
    if logo == 'wave':   # 两道浪（原画帽子上是一笔浪花；不用两个尖的山——看着像一个字母）
        fz = cc[2] + .09 * h
        fy = cc[1] - R[1] * .80
        wv = lambda z0, x0, x1: [(x, fy, z0 + .016 * h * math.sin((x - x0) / (x1 - x0) * 2 * math.pi * 1.25)) for x in np.linspace(x0, x1, 9)]
        lay.append(strokes(logo_col, [wv(fz + .024 * h, -.085 * h, .075 * h), wv(fz - .022 * h, -.065 * h, .095 * h)], w=.0095 * h, dir=(0, -1, 0), taper=False, both=False))
    elif logo:
        from .paint import emblem
        lay.append(emblem('star', logo_col, (0, cc[1] - R[1] * .85, cc[2] + .10 * h), size=.07 * h * 2, dir=(0, -1, 0)))
    sk = Skin(col, *lay, shade=.8)
    p = _build(c, name, sk, tris, voxel=.0055, dense=1.0)
    P.add(p, 'head', 'hat')
    return c


def captain_cap(P, b, hd, col='#ffffff', band='#1c2a44', visor='#1b1f2a', trim='#e0b84a', tris=600, size=1.0):
    """船长帽：白色平顶（比帽圈宽一圈）+ 深色帽圈 + 黑亮帽檐 + 金边和徽"""
    h = b.h
    zc = b.z['chin']
    y0 = b.head_c[1]
    W = b.p['hw'] * h
    c = Clay(k=.03 * h)
    zb = zc + .75 * h
    c.bean([(0, y0 + .04 * h, zb - .04 * h, W * .5 + .07 * h, .55 * h * size), (0, y0 + .04 * h, zb + .16 * h, W * .5 + .075 * h, .56 * h * size)],
           cap=.08, k=.02 * h, name='band')
    c.ell((0, y0 - .02 * h, zb + .27 * h), (W * .5 + .16 * h * size, .64 * h * size, .16 * h), k=.05 * h, name='top')
    # 帽檐：黑亮、往前伸出来看得见（2026-12-19：原来藏在帽圈下面，正面看不出有帽檐）
    c.ell((0, y0 - .50 * h, zb + .0 * h), (W * .46, .25 * h, .035 * h), rot=(-22, 0, 0), k=.012 * h, name='visor')
    ids = {n: c.prim_id(n) for n in ('band', 'top', 'visor')}

    def paint_parts(ctx, cur):
        out = cur.copy()
        if ctx.prim is None: return out
        out[ctx.prim == ids['band']] = rgb(band)
        out[ctx.prim == ids['visor']] = rgb(visor)
        return out
    from .paint import emblem
    lay = [paint_parts, zband(trim, zb + .155 * h, zb + .175 * h, front=1),
           emblem('star', trim, (0, y0 - .52 * h, zb + .08 * h), size=.07 * h * 2, dir=(0, -1, 0)), gloss(.14)]
    sk = Skin(col, *lay, shade=.8)
    p = _build(c, 'captaincap', sk, tris, voxel=.0055, dense=1.0)
    P.add(p, 'head', 'hat')
    return c


def headband(P, b, hd, col, bow=True, tris=480, w=.07, tilt=22, bow_at=35, bow_size=1.0):
    """发带：贴着头发从一只耳朵上面绕过头顶到另一只（往前倾 tilt 度）+ 头顶一侧一个蝴蝶结"""
    h = b.h
    zc = b.z['chin']
    y0 = b.head_c[1]
    W = b.p['hw'] * h
    c = Clay(k=.02 * h)
    Sc = np.array([0, y0 + .07 * h, zc + .59 * h])
    Sr = np.array([W * .5 + .075 * h, .52 * h, .49 * h])
    t = math.radians(tilt)

    def at(a):
        a = math.radians(a)
        return Sc + np.array([math.sin(a) * Sr[0], -math.cos(a) * math.sin(t) * Sr[1], math.cos(a) * math.cos(t) * Sr[2]])
    pts = [at(a) for a in np.linspace(-98, 98, 11)]
    c.tube(pts, r=w * h * .5, ry=w * h * .30, up=(0, -math.sin(t), math.cos(t)), k=.02 * h, name='band')
    if bow:
        bc = at(bow_at) + unit(at(bow_at) - Sc) * .05 * h
        n = unit(bc - Sc)
        side = unit(np.cross(n, np.array([0, 1.0, 0])))
        q = bow_size
        bc = bc + unit(bc - Sc) * .03 * h * (q - 1)
        for s_ in (1, -1):
            # 两个胖胖的圈 + 两条短尾巴
            c.ell(bc + side * s_ * .13 * h * q, (.13 * h * q, .07 * h * q, .10 * h * q), rot=rot_frame(side, n), k=.02 * h)
            c.tube([bc, bc + side * s_ * .07 * h * q + np.array([0, .02 * h, 0]) - n * .13 * h * q], r=[.045 * h * q, .03 * h * q], k=.01 * h)
        c.ell(bc, (.06 * h * q, .06 * h * q, .06 * h * q), k=.01 * h)
    sk = Skin(col, gloss(.12), shade=.8)
    p = _build(c, 'ribbon', sk, tris, voxel=.005, dense=1.0, sym=not bow)
    P.add(p, 'head', 'hat')
    return c


# ---------- 配件 ----------

def backpack(P, b, col, flap=None, strap=None, pocket=None, size=1.0, tris=620, buckle='#e8c25a'):
    """双肩包：背上一个圆角方块 + 盖子 + 前面一个小口袋 + 两根背带（压在外套上面，从肩膀绕到胸前、往腋下去；跟胸）。
    盖子、口袋、扣带都是画的颜色（盖子、口袋另有一点点厚度）"""
    h = b.h
    zc = b.z['nb'] - .55 * h
    y_back = b.ring(.70, .07 * h)[2] + b.ring(.70)[3]
    c = Clay(k=.04 * h)
    bw, bd, bh = .34 * h * size, .16 * h * size, .40 * h * size
    pc = np.array([0, y_back + bd * .9, zc])
    c.box(pc, (bw, bd, bh), round=.10 * h, name='bag')
    c.box(pc + [0, bd * .35, bh * .55], (bw * 1.02, bd * .75, bh * .45), round=.08 * h, k=.01 * h, name='flap')
    c.box(pc + [0, bd * .95, -bh * .35], (bw * .62, bd * .35, bh * .32), round=.06 * h, k=.015 * h, name='pocket')
    # 背带：包顶 → 肩膀上面 → 胸前 → 腋下（ex 比外套大，压在外套上；2026-12-19：粗一点、再往外一点，帽兜上面也看得见）
    ex = .16 * h
    for s_ in (1, -1):
        zA, rxA, ryA, cyA = b.ring(.90, ex)
        z1, rx1, ry1, cy1 = b.ring(1.0, ex)
        zC, rxC, ryC, cyC = b.ring(.84, ex)
        zD, rxD, ryD, cyD = b.ring(.64, ex)
        zE, rxE, ryE, cyE = b.ring(.50, ex)
        pts = [(s_ * .19 * h, pc[1] - bd * .7, zc + bh * .62), (s_ * .21 * h, cyA + ryA * .85, zA),
               (s_ * .22 * h, cy1 + ry1 * .1, z1 + .045 * h), (s_ * .23 * h, cyC - ryC * .92, zC),
               (s_ * rxD * .60, cyD - ryD * .97, zD), (s_ * rxE * .86, cyE - ryE * .62, zE)]
        c.tube(pts, r=.06 * h, ry=.028 * h, up=(0, 0, 1), k=.01 * h, name='strap.L' if s_ > 0 else 'strap.R')
    d = dk(col, .32)
    fz0 = zc + bh * .10
    lay = [rect(flap or dk(col, .08), -bw * 1.1, bw * 1.1, fz0, zc + bh * 1.2, back=True, round=.03 * h, edge=d),
           rect(pocket or lt(col, .10), -bw * .62, bw * .62, zc - bh * .68, zc - bh * .04, back=True, round=.04 * h, edge=d),
           rect(strap or dk(col, .30), bw * .30, bw * .44, fz0 - .05 * h, fz0 + bh * .55, back=True, both=True, round=.01 * h),
           rect(buckle, bw * .28, bw * .46, fz0 - .045 * h, fz0 + .02 * h, back=True, both=True, round=.008 * h, edge=dk(buckle, .4))]
    sk = Skin(col, *lay, shade=.85)
    p = _build(c, 'backpack', sk, tris, voxel=.0055, dense=1.0)
    P.add(p, 'chest', 'extra')
    return c


def satchel(P, b, col, flap=None, strap=None, side=1, size=1.0, tris=360):
    """挎包 / 腰包：胯边上一个小方包 + 斜挎带（跟胯）"""
    h = b.h
    z = b.z['crotch'] + .10 * (b.z['nb'] - b.z['crotch'])
    x = side * (b.ring(.14, .05 * h)[1] + .06 * h)
    c = Clay(k=.03 * h)
    bw, bd, bh = .10 * h * size, .20 * h * size, .17 * h * size
    pc = np.array([x, -.02 * h, z])
    c.box(pc, (bw, bd, bh), round=.06 * h, name='bag')
    c.box(pc + [side * bw * .35, 0, bh * .45], (bw * .75, bd * 1.04, bh * .55), round=.05 * h, k=.01 * h, name='flap')
    fid = c.prim_id('flap')
    lay = []
    if flap:
        lay.append(lambda ctx, cur: np.where((ctx.prim == fid)[:, None], rgb(flap)[None, :], cur) if ctx.prim is not None else cur)
    sk = Skin(col, *lay, shade=.85)
    p = _build(c, 'satchel', sk, tris, voxel=.005, dense=1.0, sym=False)
    P.add(p, 'hips', 'extra')
    return c


def neckerchief(P, b, col, knot=True, tris=420, dark=None, size=1.0):
    """领巾：脖子一圈卷 + 前面一个结 + 结下面垂着一块大三角（大约胸宽的三分之一；跟胸）。
    2026-12-19：原来只有结和两条细尾巴，远看是橙色一个点"""
    h = b.h
    z1 = b.z['nb']
    ny = b.L['neckBase'][1]
    c = Clay(k=.03 * h)
    arc = [(math.sin(a) * .22 * h, ny - math.cos(a) * .20 * h, z1 + .02 * h - math.cos(a) * .02 * h) for a in np.radians(np.linspace(-150, 150, 11))]
    c.tube(arc, r=.065 * h, k=.02 * h, name='roll')
    kc = np.array([0, ny - .25 * h, z1 - .02 * h])
    c.ell(kc, (.08 * h, .055 * h, .065 * h), k=.015 * h, name='knot')
    # 三角：上边宽 = 胸宽的三分之一左右，尖朝下
    _, rxc, ryc, cyc = b.ring(.80, .08 * h)
    wt = rxc * .62 * size
    zt, zb = z1 - .04 * h, z1 - .48 * h * size
    yb = lambda z: b.ring(b.t_of(z), .085 * h)[3] - b.ring(b.t_of(z), .085 * h)[2]

    def tri(Pp, wt=wt, zt=zt, zb=zb):
        f = np.clip((zt - Pp[..., 2]) / (zt - zb), 0, 1)
        half = wt * (1 - f)
        d2 = np.maximum(np.abs(Pp[..., 0]) - half, np.maximum(Pp[..., 2] - zt, zb - Pp[..., 2]))
        yc = np.interp(Pp[..., 2], [zb, zt], [yb(zb), yb(zt)])
        return np.maximum(d2, np.abs(Pp[..., 1] - yc) - .018 * h)
    c.sdf(tri, ((-wt - .05, ny - .6 * h, zb - .05), (wt + .05, ny, zt + .05)), k=.012 * h, name='tri')
    lay = [gloss(.08)]
    if dark:
        lay.append(seam(dark, [(-.22 * h, ny - .19 * h, z1 + .02 * h), (0, ny - .26 * h, z1 + .01 * h), (.22 * h, ny - .19 * h, z1 + .02 * h)], w=.006 * h))
    sk = Skin(col, *lay, shade=.85)
    p = _build(c, 'kerchief', sk, tris, voxel=.0045, dense=1.0)
    P.add(p, 'chest', 'extra')
    return c


def shawl(P, b, col, fringe=None, tris=760, length=1.0, knot=True):
    """披肩：一整片厚厚的三角，搭在两个肩膀和背上（背后尖朝下），前面两头在胸口中间交成 V 字、打一个小结；
    穗子是画上去的一圈短短的深色竖条（不做成一根根的，远看会像胡子）。
    2026-12-19：原来是两条白绒绒的垂条，远看像胡子"""
    h = b.h
    z1 = b.z['nb']
    c = Clay(k=.04 * h)
    # 肩上的一圈：比上衣大一圈的壳，从脖子根到胸口上面
    rings = []
    for f in np.linspace(0, 1, 5):
        t = 1.02 - .22 * f
        z, rx, ry, cy = b.ring(t, .11 * h)
        rings.append((0, cy, z + .02 * h, rx + .04 * h * f, ry + .015 * h))
    c.bean(rings, cap=.35, name='shawl')
    # 背后的三角：尖朝下到腰
    zt_b, zb_b = b.ring(.84)[0], b.ring(.50 - .1 * (length - 1))[0]

    def back_tri(Pp):
        f = np.clip((zt_b - Pp[..., 2]) / (zt_b - zb_b), 0, 1)
        half = (b.ring(.84, .1 * h)[1] + .02 * h) * (1 - f) + .02 * h
        d2 = np.maximum(np.abs(Pp[..., 0]) - half, np.maximum(Pp[..., 2] - zt_b - .02 * h, zb_b - Pp[..., 2]))
        yy = np.interp(Pp[..., 2], [zb_b, zt_b], [b.ring(.50, .1 * h)[2] + b.ring(.50)[3], b.ring(.84, .1 * h)[2] + b.ring(.84)[3]])
        return np.maximum(d2, np.abs(Pp[..., 1] - yy) - .03 * h)
    c.sdf(back_tri, ((-.6, -.1, zb_b - .05), (.6, .6, zt_b + .1)), k=.03 * h, name='back')
    # 前面挖开 V 字（脖子往下越来越宽，到胸口两头交在一起）
    zk = b.ring(.64)[0]
    c.sdf(lambda Pp: np.maximum(np.maximum(np.abs(Pp[..., 0]) - (.07 * h + np.clip(z1 - Pp[..., 2], 0, None) * .40) * np.clip((Pp[..., 2] - zk) / (z1 - zk), 0, 1) ** .5, Pp[..., 1] + .02 * h), zk - Pp[..., 2]),
          ((-.6, -.9, .2), (.6, .1, 1.2)), op='sub', k=.02 * h, name='vcut')
    # 前面两头：从肩膀斜着下来，在胸口中间交成 V
    zb_ = zk
    for s_ in (1, -1):
        pts = []
        for t, xf in ((.95, .62), (.82, .42), (.70, .16), (.64, .0)):
            z, rx, ry, cy = b.ring(t, .12 * h)
            pts.append((s_ * rx * xf, cy - ry, z))
        c.tube(pts, r=[.12 * h, .11 * h, .09 * h, .05 * h], ry=[.04 * h, .04 * h, .035 * h, .03 * h], up=(0, -1, 0), k=.03 * h)
    if knot:
        z, rx, ry, cy = b.ring(.62, .12 * h)
        c.ell((0, cy - ry - .01 * h, z), (.07 * h, .045 * h, .06 * h), k=.015 * h, name='knot')
    lay = []
    if fringe:
        # 穗子：下沿一圈短短的深色竖条（画的）
        def fr(ctx, cur):
            P_ = ctx.pos
            front = P_[:, 1] < b.ring(.70)[3]
            # 前面：两条斜边的下沿；背后：三角的两条边
            zf = np.where(front, zk + .02 * h, zb_b)
            f_b = np.clip((zt_b - P_[:, 2]) / (zt_b - zb_b), 0, 1)
            half_b = (b.ring(.84, .1 * h)[1] + .02 * h) * (1 - f_b) + .02 * h
            edge_b = (~front) & (np.abs(P_[:, 0]) > half_b - .045 * h) & (P_[:, 2] < zt_b - .02 * h)
            edge_f = front & (P_[:, 2] < zf + .07 * h) & (P_[:, 2] > zf - .02 * h)
            edge_s = (P_[:, 2] < rings[-1][2] + .0 * h) & (P_[:, 2] > rings[-1][2] - .06 * h) & (np.abs(P_[:, 0]) > rings[-1][3] * .7)
            ang = np.arctan2(P_[:, 0], P_[:, 1]) * 40 + P_[:, 2] * 0
            stripe = .5 + .5 * np.sign(np.sin(P_[:, 0] * 260 + P_[:, 1] * 260))
            m = ((edge_b | edge_f | edge_s) * stripe).astype(F32)
            return cur * (1 - m[:, None]) + rgb(fringe)[None, :] * m[:, None]
        lay.append(fr)
    sk = Skin(col, *lay, gloss(.06), shade=.85)
    p = _build(c, 'shawl', sk, tris, voxel=.0055, dense=1.0)
    P.add(p, 'chest', 'extra')
    return c


def glasses(P, b, hd, col='#5a3d2b', round_=True, tris=360, size=1.0):
    """眼镜：两个圆圈框 + 鼻梁 + 两根镜腿（跟头；描边细一点）"""
    h = b.h
    F = hd.F
    c = Clay(k=.008 * h)
    r = .13 * h * size
    zc = F.eye_z
    for s in (1, -1):
        x = s * F.ex
        pos, nrm = hd.clay.surface((x, b.head_c[1], zc), (0, -1, 0))
        ctr = pos + np.array([0, -.035 * h, 0])
        c.torus(ctr, r, .018 * h, axis=(0, -1, 0), k=.006 * h)
        side = np.array([s * (F.ex + r), ctr[1] + .01 * h, zc + .02 * h])
        ear = np.array([s * (b.p['hw'] * h * .50 + .01 * h), b.head_c[1] + .05 * h, zc - .0 * h])
        c.tube([side, (side + ear) / 2 + [s * .02 * h, 0, .01 * h], ear], r=.014 * h, k=.004 * h)
    pos0, _ = hd.clay.surface((0, b.head_c[1], zc + .02 * h), (0, -1, 0))
    c.tube([(-F.ex + r * .95, pos0[1] - .04 * h, zc + .02 * h), (0, pos0[1] - .045 * h, zc + .05 * h), (F.ex - r * .95, pos0[1] - .04 * h, zc + .02 * h)],
           r=.013 * h, k=.004 * h)
    sk = Skin(col, gloss(.2), shade=.6)
    p = _build(c, 'glasses', sk, tris, voxel=.0028, dense=1.0, line=.35)
    P.add(p, 'head', 'extra')
    return c


def beard(P, b, hd, col, kind='full', mustache=True, tris=700, size=1.0, hi=None, goatee=False):
    """胡子（跟头）。顺着下颌一圈（从鬓角到下巴），腮帮子露出皮肤；嘴露出来；
    full：下巴下面一团，下沿 3–4 个圆圆的小团（白胡子老爷爷）；short：贴着下颌一窄条（+ goatee 下巴一小撮）。
    八字胡是左右两瓣。2026-12-19：原来是整块盖住下半张脸，远看像口罩"""
    h = b.h
    zc = b.z['chin']
    y0 = b.head_c[1]
    W = b.p['hw'] * h
    c = Clay(k=.03 * h)
    srf = hd.clay.surface

    def on(a, z, out):
        """下巴那一圈：a = 0 正前方，±90 两边；z 高度；out 往外多少"""
        r = math.radians(a)
        d = np.array([math.sin(r), -math.cos(r), 0.0])
        pos, nrm = srf((0, y0 - .05 * h, z), d)
        if pos is None:
            pos, nrm = np.array([d[0] * W * .45, y0 + d[1] * .40 * h, z]), d
        return np.asarray(pos, float) + np.asarray(nrm, float) * out
    full = kind == 'full'
    # 下颌一圈：两边（鬓角）高、正前（下巴）低
    rr = (.06 if full else .038) * h
    pts, rs = [], []
    for a in np.linspace(-78, 78, 13):       # 到耳朵前面为止（再往后射线会打到耳朵上，胡子就成了一根带子）
        u = abs(a) / 78
        z = zc + ((.07 + .25 * u ** 1.4) if full else (.05 + .19 * u ** 1.4)) * h
        pts.append(on(a, z, rr * .15))
        rs.append(rr * (1.0 + (.65 if full else .45) * (1 - u)) * (.75 + .25 * (1 - u ** 4)))
    c.tube(pts, r=rs, k=.025 * h, name='beard')
    if full:
        # 下巴下面一大团，下沿四个圆圆的小团（扇贝边）
        cy_ = on(0, zc + .05 * h, 0)[1]
        c.ell((0, cy_ + .09 * h, zc + .03 * h), (W * .40 * size, .15 * h, .15 * h), k=.045 * h)
        for x, dz in ((-.17, .02), (0, 0), (.17, .02)):          # 下沿三团（都在大团的轮廓里面，不往两边支出去）
            c.ell((x * W * size, cy_ + .07 * h, zc - .09 * h * size + dz * h), (.085 * h, .08 * h, .075 * h), k=.03 * h)
    if goatee:
        cy_ = on(0, zc + .08 * h, 0)[1]
        c.ell((0, cy_ + .01 * h, zc + .05 * h), (.075 * h, .045 * h, .095 * h), k=.02 * h)
    mz = zc + .245 * h
    if mustache:
        yF = on(0, mz, 0)[1]
        mr = (.045 if full else .03) * h
        for s_ in (1, -1):
            c.tube([(s_ * .015 * h, yF - .015 * h, mz + .01 * h), (s_ * .09 * h, yF - .005 * h, mz), (s_ * .17 * h, yF + .04 * h, mz - .045 * h)],
                   r=[mr * .8, mr, mr * .35], k=.015 * h)
    lay = [gloss(.10)]
    if full:
        # 扇贝边之间几道深一点的缝 + 胡子里几道细纹
        ink = dk(col, .22)
        cy_ = on(0, zc, 0)[1]
        lay.append(strokes(ink, [[(x * W, cy_ - .02 * h, zc - .02 * h), (x * W, cy_ - .01 * h, zc - .14 * h)] for x in (-.18, 0, .18)],
                           w=.007 * h, dir=(0, -1, 0), both=False))
    sk = Skin(col, *lay, shade=.75)
    p = _build(c, 'beard', sk, tris, voxel=.0045, dense=1.0)
    P.add(p, 'head', 'hair')
    return c


def belt(P, b, col, t=.20, buckle='#e8c25a', w=.06, ex=None, tris=300, double=False):
    """腰带：一圈（跟胯）+ 正面一个扣子（画的）"""
    h = b.h
    ex = ex if ex is not None else .06 * h
    c = Clay(k=.01 * h)
    for k, tt in enumerate((t, t - .09) if double else (t,)):
        z, rx, ry, cy = b.ring(tt, ex)
        c.bean([(0, cy, z - w * h * .5, rx + .005 * h, ry + .005 * h), (0, cy, z + w * h * .5, rx + .005 * h, ry + .005 * h)], cap=.04, k=.005 * h)
    z, rx, ry, cy = b.ring(t, ex)
    lay = [rect(buckle, -.05 * h, .05 * h, z - w * h * .45, z + w * h * .45, round=.01 * h, edge=dk(buckle, .4))]
    sk = Skin(col, gloss(.12), *lay, shade=.8)
    p = _build(c, 'belt', sk, tris, voxel=.0045, dense=1.0)
    P.add(p, 'hips', 'extra')
    return c


def pouch(P, b, col, side=1, flap=None, tris=220, t=.20):
    """腰带上的小包（跟胯）"""
    h = b.h
    z, rx, ry, cy = b.ring(t, .07 * h)
    c = Clay(k=.02 * h)
    pc = np.array([side * rx * .88, cy - ry * .40, z - .05 * h])
    c.box(pc, (.07 * h, .05 * h, .08 * h), round=.03 * h, name='pouch')
    c.box(pc + [0, -.01 * h, .05 * h], (.075 * h, .055 * h, .04 * h), round=.02 * h, k=.005 * h, name='flap')
    fid = c.prim_id('flap')
    lay = [] if not flap else [lambda ctx, cur: np.where((ctx.prim == fid)[:, None], rgb(flap)[None, :], cur)]
    sk = Skin(col, *lay, shade=.85)
    p = _build(c, 'pouch', sk, tris, voxel=.004, dense=1.0, sym=False)
    P.add(p, 'hips', 'extra')
    return c


# ---------- 换装补的几件（2026-12-19 审查：短袖、短裤、泳衣做不出来；没有毛线帽、遮阳帽、围裙） ----------

def body_skin(P, b, skin, arms=True, legs=True, tris=640, line=1.0):
    """光着的胳膊和腿（短袖、短裤、泳衣下面露出来的皮）：皮肤色的圆管，胳膊肩 → 手腕、腿胯 → 脚踝，越往下越细。
    被衣服盖住的那截用 tuck(P, ['skin_arms', 'skin_legs'], [衣服的黏土]) 删掉。返回 (胳膊黏土, 腿黏土)"""
    h = b.h
    L = b.L
    ca = cl = None
    if arms:
        ca = Clay(k=.05 * h)
        ar = b.r_arm
        S, E, Wr = L['shoulderL'], L['elbowL'], L['wristL']
        ca.tube([S, (S + E) / 2, E, Wr], r=[ar * 1.02, ar * .96, ar * .86, ar * .70], both=True, name='arm.L')
        p = _build(ca, 'skin_arms', Skin(skin, shade=.8), tris // 2, voxel=.0055, dense=1.0, line=line)
        P.add(p, 'arm', 'skin')
    if legs:
        cl = Clay(k=.05 * h)
        lr = b.r_leg
        H, K, A = L['hipL'], L['kneeL'], L['ankleL']
        cl.tube([H, (H + K) / 2, K, (K + A) / 2, A], r=[lr * 1.05, lr * .96, lr * .80, lr * .74, lr * .58], both=True, name='leg.L')
        p = _build(cl, 'skin_legs', Skin(skin, shade=.8), tris // 2, voxel=.0055, dense=1.0, line=line)
        P.add(p, 'pants', 'skin')
    return ca, cl


def beanie(P, b, hd, col, rib=None, pom=True, tris=520, size=1.0):
    """毛线帽：贴着头顶的一顶软帽 + 下沿一圈翻边（画罗纹）+ 顶上一个毛球（跟头）"""
    h = b.h
    zc = b.z['chin']
    y0 = b.head_c[1]
    W = b.p['hw'] * h
    c = Clay(k=.04 * h)
    zb = zc + .66 * h
    c.ell((0, y0 + .06 * h, zb + .12 * h), ((W * .5 + .07 * h) * size, .54 * h * size, .40 * h * size), name='crown')
    c.box((0, y0, zb - .30 * h), (W, .8 * h, .30 * h), op='sub', k=.02 * h)
    c.bean([(0, y0 + .05 * h, zb - .02 * h, W * .5 + .085 * h, .555 * h), (0, y0 + .05 * h, zb + .09 * h, W * .5 + .09 * h, .56 * h)], cap=.1, k=.02 * h, name='cuff')
    if pom:
        c.ell((0, y0 + .10 * h, zb + .52 * h * size), (.13 * h, .13 * h, .12 * h), k=.03 * h, name='pom')
    cid = c.prim_id('cuff')
    rc = rib or dk(col, .18)

    def cuff_ribs_(ctx, cur):
        if ctx.prim is None: return cur
        m = (ctx.prim == cid) * smoothstep(-.25, .25, np.sin(np.arctan2(ctx.pos[:, 0], ctx.pos[:, 1] - y0) * 40)) * .6
        return cur * (1 - m[:, None]) + rgb(rc)[None, :] * m[:, None]
    sk = Skin(col, cuff_ribs_, gloss(.06), shade=.8)
    p = _build(c, 'beanie', sk, tris, voxel=.0055, dense=1.0)
    P.add(p, 'head', 'hat')
    return c


def sun_hat(P, b, hd, col, band=None, tris=560, size=1.0, brim=1.0):
    """遮阳帽：圆顶 + 一圈宽宽的软帽檐（前面微微往下）+ 帽带（跟头）"""
    h = b.h
    zc = b.z['chin']
    y0 = b.head_c[1]
    W = b.p['hw'] * h
    c = Clay(k=.03 * h)
    zb = zc + .74 * h
    c.ell((0, y0 + .04 * h, zb + .12 * h), (W * .5 + .06 * h, .52 * h, .30 * h), name='crown')
    c.box((0, y0, zb - .30 * h), (W, .8 * h, .30 * h), op='sub', k=.02 * h)
    c.ell((0, y0 + .02 * h, zb + .01 * h), ((W * .5 + .34 * h * brim) * size, (.80 * h * brim) * size, .025 * h), rot=(-6, 0, 0), k=.03 * h, name='brim')
    lay = [gloss(.05)]
    if band:
        lay.insert(0, zband(band, zb + .02 * h, zb + .09 * h))
    sk = Skin(col, *lay, shade=.8)
    p = _build(c, 'sunhat', sk, tris, voxel=.0055, dense=1.0)
    P.add(p, 'head', 'hat')
    return c


def apron(P, b, col, length=.9, bib=True, strap=None, pocket=None, tris=420):
    """围裙：前面一片（腰到膝盖上下）+ 胸前一块（bib）+ 腰上一圈带子、脖子上一根带子（跟胯；穿在上衣、裤子外面）"""
    h = b.h
    c = Clay(k=.02 * h)
    zw = b.z['waist']
    zb = zw - length * (zw - b.L['kneeL'][2])
    ex = .10 * h
    rings = []
    for z in np.linspace(zw + .02 * h, zb, 5):
        t = b.t_of(z)
        _, rx, ry, cy = b.ring(max(t, 0), ex)
        rings.append((z, rx, ry, cy))

    def front_panel(Pp, rings=rings):
        z = Pp[..., 2]
        zs = [r[0] for r in rings][::-1]
        rx = np.interp(z, zs, [r[1] for r in rings][::-1]) * .78
        yc = np.interp(z, zs, [r[3] - r[2] for r in rings][::-1])
        d = np.maximum(np.abs(Pp[..., 0]) - rx, np.maximum(z - rings[0][0], rings[-1][0] - z))
        return np.maximum(d, np.abs(Pp[..., 1] - yc) - .012 * h)
    c.sdf(front_panel, ((-.6, -.9, zb - .05), (.6, .2, zw + .05)), name='panel')
    if bib:
        zc_ = b.z['chest']
        _, rx, ry, cy = b.ring(b.t_of(zc_), ex)
        c.box((0, cy - ry, zc_ - .02 * h), (rx * .55, .012 * h, .30 * h), round=.01 * h, k=.02 * h, name='bib')
    # 腰带一圈
    _, rx, ry, cy = b.ring(b.t_of(zw), ex * .6)
    c.bean([(0, cy, zw - .03 * h, rx, ry), (0, cy, zw + .04 * h, rx, ry)], cap=.1, k=.01 * h, name='tie')
    lay = []
    if pocket:
        lay.append(rect(pocket, -.16 * h, .16 * h, zw - .40 * h, zw - .16 * h, round=.02 * h, edge=dk(pocket, .3)))
    sk = Skin(col, *lay, shade=.85)
    p = _build(c, 'apron', sk, tris, voxel=.0055, dense=1.0)
    P.add(p, 'skirt', 'extra')
    return c
