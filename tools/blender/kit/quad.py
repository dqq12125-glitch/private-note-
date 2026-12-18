# 回声岛 · 四脚兽、毛、火（狗、猫、狼、狮子一类；试点一做的）
#
#   quad_rig(m, hip=, chest=, top=, legs=(x, 前腿 y, 后腿 y, 腿根高), neck=, tail=[点…])     四脚兽的骨头
#   leg(c, top, foot, r=(上, 下), paw=(宽, 长, 高), bone=, name=)      一条腿 + 圆爪子（融在身子的黏土里）
#   paw_toes(爪中心, 爪半径, n=2)                                      爪子正面的脚趾缝（给 strokes 用的线）
#   lock(c, pts, r, bone=)                                            一绺尖尖的毛（越往尖越细的管子）
#   fur_ring(c, center, axis, radius, …, name=)                       一圈毛簇（颈毛、鬃毛、胸毛；给了 name 每绺单独起名）
#   fire(m, at, dir, face, size, kind=, bone=, cross=)                照原画的火苗（外橙内黄、不受光；默认十字两片，转到哪边都是一团火）
#   brush_tail(m, body, pts, r, blobs, bones=, skin=)                 一大团毛尾巴（黏土管子 + 一串鼓包，有厚度）
#   bent_horn(m, pts, r, skin)                                        弯角（实心渐细管，尖是真尖的）
#   flop_ear(m, c, outline, at, dir, face, …)                         耷拉耳朵（厚片 + 后面垫一块黏土，侧面看有厚度）
#   lit(part, g)                                                      画的贴花（白牙、尖牙）不受光，白的不会被照成灰蓝
#   on_skin(c, pts)                                                   把一串点拉到黏土表面上（画条纹、贴毛用）
#   band(c, y, z0, z1, side=1, lean=0, n=6)                           身上一道竖着绕过去的条纹线（给 tiger_stripes）
import math
import numpy as np
from .base import Skin, catmull, mirror, mix, unit
from .clay import Clay
from .paint import _sd_poly2d, aa_mask
from .puff import Puff, smooth_poly

__all__ = ['quad_rig', 'leg', 'paw_toes', 'lock', 'fur_ring', 'fire', 'FLAMES', 'brush_tail', 'flop_ear',
           'bent_horn', 'lit', 'on_skin', 'band']


def quad_rig(m, hip, chest, top, legs, neck=None, tail=None, ears=None):
    """四脚兽骨架：body（屁股→腰）、spine2（腰→胸）、neck（胸→头根，可不要）、head（→头顶）、
    四条腿 leg.fl / leg.bl（写 +X 那边，另一边自动有）、尾巴一串 tail1…；legs=(x, 前腿 y, 后腿 y, 腿根高)"""
    hip, chest, top = map(lambda p: np.asarray(p, float), (hip, chest, top))
    mid = (hip + chest) / 2
    m.bone('body', None, hip, mid)
    m.bone('spine2', 'body', mid, chest)
    if neck is not None:
        m.bone('neck', 'spine2', chest, neck)
        m.bone('head', 'neck', neck, top)
    else:
        m.bone('head', 'spine2', chest, top)
    x, yf, yb, zt = legs
    m.bone('leg.fl', None, (x, yf, zt), (x, yf - .01, 0), both=True)
    m.bone('leg.bl', None, (x, yb, zt), (x, yb + .01, 0), both=True)
    if tail:
        for i in range(len(tail) - 1):
            m.bone(f'tail{i + 1}', 'body' if i == 0 else f'tail{i}', tail[i], tail[i + 1])
    if ears:
        m.bone('ear.L', 'head', ears[0], ears[1], both=True)
    return m


def leg(c, top, foot, r=(.065, .052), paw=(.062, .078, .048), bone='leg.fl', name=None, k=.03, crease=.15,
        paw_k=.025, both=True, knee=None):
    """一条腿：从身子里伸出来的圆管（可给 knee 弯一下）+ 一只圆爪子；形状名 leg.fl / paw.fl 给上色用"""
    name = name or bone
    top, foot = np.asarray(top, float), np.asarray(foot, float)
    pts = [top] + ([np.asarray(knee, float)] if knee is not None else []) + [foot + (0, 0, paw[2] * .9)]
    rr = [r[0]] + ([(r[0] + r[1]) / 2] if knee is not None else []) + [r[1]]
    c.tube(pts, r=rr, bone=bone, k=k, crease=crease, both=both, name=name)
    pc = (foot[0], foot[1] - paw[1] * .32, paw[2] * .95)
    c.ell(pc, paw, bone=bone, k=paw_k, both=both, name='paw' + name[name.rfind('.'):])   # leg.fl → paw.fl
    return pc


def paw_toes(pc, pr, n=2, spread=.55, h=.6, dirn=(0, -1, 0)):
    """爪子正面的脚趾缝：pc/pr 是爪子椭球的中心和半径，n 道缝；返回 strokes() 要的线"""
    out = []
    for i in range(n):
        t = (i + .5) / n * 2 - 1                    # -1..1 之间均匀
        x = pc[0] + t * pr[0] * spread
        y = pc[1] - pr[1] * .93 * math.sqrt(max(0, 1 - (t * spread) ** 2))
        out.append([(x, y - .01, pc[2] + pr[2] * h), (x, y - .016, pc[2] + pr[2] * .05), (x, y - .01, pc[2] - pr[2] * .55)])
    return out


def lock(c, pts, r, bone='body', bones=None, k=.02, name=None, tip=.006, both=False):
    """一绺毛：沿着 pts 走的管子，从根部 r 收到尖 tip（根埋进身子里，融成一块）"""
    pts = [tuple(map(float, p)) for p in pts]
    n = len(pts)
    rr = [max(tip, r * (1 - i / (n - 1)) ** .8) for i in range(n)]
    c.tube(pts, r=rr, bone=bone, bones=bones, k=k, both=both, name=name)
    return c


def fur_ring(c, center, axis=(0, -1, 0), radius=.2, count=9, length=.09, r=.045, arc=(0, 360), droop=.35,
             bone='head', k=.022, jitter=.18, seed=3, up=(0, 0, 1), both=False, name=None):
    """一圈毛簇：绕 axis 在半径 radius 的圈上放 count 绺毛，尖往外、往下垂 droop；arc 是从正上方量的角度范围（度）。
    name 给了就每绺编号 name0、name1…（好单独上色）"""
    rng = np.random.default_rng(seed)
    a = unit(axis); u0 = unit(np.asarray(up, float) - a * (a @ np.asarray(up, float))); v0 = np.cross(a, u0)
    c0 = np.asarray(center, float)
    names = []
    for i in range(count):
        t = (i + .5) / count
        ang = math.radians(arc[0] + (arc[1] - arc[0]) * t + rng.uniform(-1, 1) * jitter * (arc[1] - arc[0]) / count)
        out = u0 * math.cos(ang) + v0 * math.sin(ang)
        L = length * (1 + rng.uniform(-1, 1) * jitter)
        base = c0 + out * radius * .82
        tipd = unit(out - np.array([0, 0, 1.]) * droop + a * .15)
        midp = base + out * L * .55 + a * L * .08
        tp = base + tipd * L * 1.05
        nm = f'{name}{i}' if name else None
        lock(c, [base - out * r * .5, midp, tp], r, bone=bone, k=k, both=both, name=nm)
        names.append(nm)
    return names


def on_skin(c, pts, steps=4):
    """把一串点拉到黏土表面上（沿距离场的梯度）"""
    P, _ = c.project(np.asarray(pts, float), steps=steps)
    return [tuple(map(float, p)) for p in P]


def band(c, y, z0, z1, side=1, lean=0., n=6, x0=.0, w=None):
    """身上一道竖着绕过去的条纹（从背上 z1 绕到侧面 z0）：先在身子外面摆一圈点，再拉到表面上。
    y：前后位置，lean：上面往后歪多少；side=1 画在 +X 那边（tiger_stripes 默认左右对称）"""
    pts = []
    for i in range(n):
        t = i / (n - 1)
        z = z1 + (z0 - z1) * t
        yy = y + lean * (1 - t)
        pts.append((side * (x0 + .5 * t), yy, z))
    P = on_skin(c, pts, steps=8)
    if w is not None:
        P = [p + (w,) for p in P]
    return P


def lit(part, g=.6):
    """画上去的贴花（白牙、尖牙、嘴）不受光：只在画了东西的地方（看透明度）发一点光，白的不会被照成灰蓝"""
    from .face import _vertex_alpha_glow
    part.glow = _vertex_alpha_glow(part.img, part.img_uv, g)
    return part


def brush_tail(m, body, pts, r, blobs, bones, skin, name='tail', tris=420, k=.035, voxel=.008, reach=.05, until=.2,
               more=None):
    """一大团毛尾巴：沿 pts 的黏土管子 + 一串鼓包 blobs=[(x, y, z, r) 或 (x, y, z, (rx, ry, rz))]，
    每个鼓包跟着离它最近的那根尾巴骨头；从哪边看都是圆鼓鼓的一团，不是一块板；more(c) 再加东西（尖上的毛尖）"""
    from .limb import limb
    ends = {b: (np.asarray(m.bones[b][1]), np.asarray(m.bones[b][2])) for b in bones}

    def near(p):
        def dist(b):
            a, e = ends[b]; d = e - a
            t = np.clip((p - a) @ d / max(d @ d, 1e-9), 0, 1)
            return np.linalg.norm(p - (a + d * t))
        return min(bones, key=dist)

    def add_blobs(c):
        for i, bl in enumerate(blobs):
            p = np.asarray(bl[:3], float)
            c.ell(tuple(p), bl[3], bone=near(p), name=f'{name}b{i}')
        if more: more(c)
    p = limb(body, pts, r=r, bones=bones, skin=skin, tris=tris, name=name, more=add_blobs, k=k, voxel=voxel, reach=reach,
             until=until)
    m.add(p)
    return p


def flop_ear(m, c, outline, at, dir, face, thick=.085, rim=.026, cup=.05, bend=-15., size=1.2, pad=.05, bone='ear.L',
             tip=.25):
    """耷拉耳朵（写 +X 那只）：从头顶两边垂下来、贴着脑袋的厚片；耳根后面（朝脑袋那边）在身子黏土里垫一块，
    侧面看是厚厚的一片，根部长在头上。返回 Puff，零件和颜色自己加：m.add(e.part('ear', 皮, bone='ear.L'), both=True)"""
    e = Puff(outline, at=at, dir=dir, face=face, thick=thick, rim=rim, cup=cup, bend=bend, size=size)
    m.bone(bone, 'head', e.at(0, 0), e.at(0, tip), both=True)
    if pad:
        c.cone(e.at(0, -.01, -thick * .45), e.at(0, tip * .55, -thick * .4), pad, pad * .45, bone=bone, both=True,
               k=.02, name='earpad' + bone[3:])
    return e


FLAMES = {
    # 小火苗：圆肚子、三个舌头（火苗狗尾巴那种）
    'small': ([(-.04, 0), (-.24, .08), (-.34, .28), (-.33, .50), (-.28, .72, 1), (-.17, .54), (-.10, .70), (-.03, 1.0, 1),
               (.08, .72), (.12, .58), (.24, .76, 1), (.32, .48), (.28, .16), (.10, .01)],
              [(0, .04), (-.17, .12), (-.21, .30), (-.17, .46, 1), (-.10, .37), (-.02, .62, 1), (.07, .40), (.12, .36),
               (.17, .48, 1), (.21, .26), (.15, .09)]),
    # 大火苗：肚子更圆，舌头往一边卷（炎山猫、炎狼王的尾巴）
    'tall': ([(-.03, 0), (-.22, .07), (-.33, .22), (-.35, .40), (-.30, .55), (-.33, .70, 1), (-.20, .62), (-.14, .72),
              (-.13, .86), (-.20, 1.0, 1), (-.02, .88), (.06, .74), (.10, .80), (.13, .90, 1), (.20, .74), (.24, .62),
              (.32, .66, 1), (.34, .48), (.30, .28), (.20, .09), (.07, .01)],
             [(-.01, .05), (-.16, .14), (-.20, .30), (-.18, .44, 1), (-.10, .38), (-.07, .55), (-.10, .66, 1),
              (.01, .56), (.06, .46), (.10, .52, 1), (.15, .38), (.16, .22), (.10, .09)]),
    # 一排火（背上）：宽宽的底，五个舌头，后面的高
    'row': ([(-.50, 0), (-.50, .10), (-.44, .26, 1), (-.38, .20), (-.30, .40), (-.28, .52, 1), (-.20, .36), (-.12, .48),
             (-.06, .72, 1), (.02, .52), (.10, .58), (.18, .84, 1), (.24, .60), (.32, .62), (.42, 1.0, 1), (.48, .62),
             (.52, .30), (.50, 0)],
            [(-.40, .02), (-.36, .12), (-.30, .24, 1), (-.24, .18), (-.16, .30, 1), (-.10, .22), (-.04, .44, 1),
             (.02, .28), (.10, .34), (.17, .56, 1), (.22, .34), (.30, .38), (.39, .70, 1), (.43, .38), (.44, .02)]),
    # 小火星：一个尖
    'wisp': ([(0, 0, 1), (-.24, .22), (-.22, .50), (.05, 1.0, 1), (.20, .55), (.20, .22)],
             [(0, .10), (-.09, .28), (.02, .62, 1), (.09, .30)]),
}


def fire(m, at, dir=(0, 0, 1), face=(0, -1, 0), size=.3, kind='small', bone='body', thick=None,
         outer='#fe6622', core='#fecf43', flip=False, tris=None, glow=.85, loose=False, name='flame', both=False, rim=None,
         bend=0., cup=0., width=1., cross=.78, cross_turn=90., dense=.6):
    """照原画的一团火：kind 在 FLAMES 里挑；size 是高；flip=True 左右翻（舌头往另一边卷）。
    默认十字两片：第二片转 cross_turn 度、大小乘 cross、舌头往另一边，转到哪个角度都是一团火、都看得到黄芯；
    两片各是一块厚片（插在一起，不融），面数省、贴图干净；cross=0 只要一片；tris 是两片加起来的；
    dense 是贴图密度（平涂的火用不着身子那么细）；返回 (第一片零件, Puff)"""
    out, cr = FLAMES[kind]
    th = thick if thick is not None else size * .42
    d = unit(dir); f0 = unit(np.asarray(face, float) - d * (d @ np.asarray(face, float)))
    a = math.radians(cross_turn)
    f1 = unit(f0 * math.cos(a) + np.cross(d, f0) * math.sin(a))
    specs = [(1., f0, flip)] + ([(cross, f1, not flip)] if cross else [])
    total = tris or int((260 + 300 * size / .3) * (1.6 if cross else 1))
    first = None
    for j, (sc, fc, fl) in enumerate(specs):
        s = (-1 if fl else 1)
        fx = lambda P, s=s, sc=sc: [((p[0] * s * width) * size * sc, p[1] * size * sc) + tuple(p[2:]) for p in (P if s > 0 else P[::-1])]
        p = Puff(fx(out), at=at, dir=dir, face=fc, thick=th * (1 if j == 0 else .8), rim=rim or min(.03, th * .22), bend=bend,
                 cup=cup, puff_w=size * sc * .28)
        share = 1 / (1 + cross * cross) if j == 0 else cross * cross / (1 + cross * cross)
        part = p.part(name if j == 0 else f'{name}x', Skin(outer, p.fill(core, fx(cr)), shade=0), bone=bone,
                      tris=max(24, int(total * share)))
        part.glow = glow
        part.dense = dense                            # 火是平涂的两种颜色，贴图上少占点地方
        part.loose = loose or j > 0                   # 第二片插在第一片里，单独看是「飘着的」
        m.add(part, both=both)
        if first is None:
            first = (part, p)
    return first


def bent_horn(m, pts, r, skin, bone='head', segs=9, samples=14, name='horn.L', both=True):
    """弯角：沿 pts（根 → 尖）扫一根渐细的实心管，尖可以细到 r≈0.003（不走黏土体素，尖是真尖的）"""
    from .parts import _tube_mesh, _wrap_part
    V, F, UV = _tube_mesh(np.asarray(pts, float), np.asarray(r, float), segs=segs, samples=samples, round_cap=.5)
    part = _wrap_part(name, V, F, UV, skin, bone=bone)
    m.add(part, both=both)
    return part
