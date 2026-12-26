# 路灯怪：一根又细又直的路灯，灯笼头四面都是黄玻璃，脸只画在正面那块上；戴一顶卷边小礼帽，
# 细胳膊套着两道箍的粗袖筒、圆手指手套，两条弯弯的短腿；电线从底座背后出来，绕两个圈，线头是带两根铁针的插头
from kit import *
from kit.face import VectorCanvas
from kit.motion import _plant, _punch
from kit.parts import _sweep_rings, _merge_raw, _tube_mesh, _wrap_part, _rounded_rect_2d
from mons._re61 import side_eyes, no_leg_scale
import math
import numpy as np

STEEL, LIT, DEEP, SEAM = '#667c8b', '#b4c6ce', '#465969', '#2b3540'
PIN, PIN_L = '#b9c2cc', '#eef3f7'
GLASS, GLASS_L, GLASS_D = '#fddc62', '#fff7b4', '#f9bd38'
INK, MOUTH, TONGUE = '#2e1410', '#4a1712', '#f08f88'
HIP, SHO = .062, .437
LEG = [(.034, 0, .176), (.076, 0, .149), (.107, -.003, .104), (.119, -.006, .035)]
DY = .94                                                         # 灯笼前后比左右略薄一点（斜着看才不会比原画宽）


# ---------- 形状 ----------

def square(z, hx, r, n=2, hy=None):
    """一圈圆角方框（hx 半宽，r 圆角）"""
    hy = hx * DY if hy is None else hy
    P = _rounded_rect_2d(hx, hy, r=min(r, hy * .98), segs=n)
    return np.column_stack([P, np.full(len(P), z)])


def loft(rows, n=2):
    return _sweep_rings([square(*q, n=n) for q in rows], u_vals=np.linspace(0, 1, len(rows)))


def turned(prof, a=(0, 0, 0), d=(0, 0, 1), segs=14, sx=1., sy=1.):
    """沿 a→d 方向车出来的一件：prof = [(走多远, 半径)…]，两头自动封口"""
    d = unit(np.asarray(d, float)); u = np.array([0, 1., 0]) if abs(d[2]) > .9 else np.array([0, 0, 1.])
    x = unit(np.cross(u, d)); y = np.cross(d, x)
    t = np.arange(segs) * 2 * math.pi / segs
    R = [np.asarray(a, float) + d * h + r * (np.outer(np.cos(t), x) * sx + np.outer(np.sin(t), y) * sy) for h, r in prof]
    return _sweep_rings(R, u_vals=np.linspace(0, 1, len(prof)))


def broad(p, pw=1.0):
    """按面积加权的法线：大平面是平的，倒角才亮，而且每个点只有一个法线——描边在棱角上不断开"""
    v = np.asarray(p.v, float); n = np.zeros_like(v)
    for q in p.f:
        for i in range(1, len(q) - 1):
            a, b, c = q[0], q[i], q[i + 1]
            x = np.cross(v[b] - v[a], v[c] - v[a]); x = x * np.linalg.norm(x) ** (pw - 1 if pw != 1 else 0)
            for j in (a, b, c): n[j] += x
    p.n, p.sharp = unit(n), None
    return p


# ---------- 颜色 ----------

def steel(hi=.50, lo=.50):
    """铁皮：朝左上的一面亮、背光的一面深，中间是平的石板灰"""
    L = unit(np.array([-.45, -.62, .64]))

    def f(ctx, col):
        k = ctx.nrm @ L
        col = mix(col, LIT, (smoothstep(.66, .86, k) * hi)[:, None])
        return mix(col, DEEP, (smoothstep(.02, -.42, k) * lo)[:, None])
    return f


def ring_line(zs, w=.0022, col=SEAM, alpha=.75):
    """绕一圈的细缝"""
    def f(ctx, cur):
        d = np.min([np.abs(ctx.pos[:, 2] - z) for z in zs], 0)
        return mix(cur, col, (smoothstep(w * 1.6, w * .6, d) * alpha)[:, None])
    return f


def cross_line(a, d, ts, w=.0026, alpha=.85):
    """横着绕一圈的细缝，量的是沿 a→d 走了多远（袖筒的两道箍、插头）"""
    def f(ctx, cur):
        t = (ctx.pos - a) @ d; r = np.linalg.norm(ctx.pos - a - t[:, None] * d, axis=1)
        k = np.min([np.abs(t - q) for q in ts], 0)
        return mix(cur, SEAM, (smoothstep(w * 1.5, w * .6, k) * (r < .075) * alpha)[:, None])
    return f


def far(P, line):
    """到一条折线有多远"""
    L = np.asarray(line, float); out = np.full(len(P), 9.)
    for a, b in zip(L[:-1], L[1:]):
        t = np.clip((P - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
        out = np.minimum(out, np.linalg.norm(P - a - t[:, None] * (b - a), axis=1))
    return out


def joint_line(line, r, w=.0024, alpha=.85, both=True):
    """另一根管子从这里插进来：接口外面描一圈深线"""
    def f(ctx, cur):
        P = ctx.pos.copy()
        if both: P[:, 0] = np.abs(P[:, 0])
        k = np.abs(far(P, line) - r)
        return mix(cur, SEAM, (smoothstep(w * 1.5, w * .6, k) * alpha)[:, None])
    return f


def finger_lines(lines, w=.0020):
    """手指之间的缝：离最近两根手指一样远的地方"""
    def f(ctx, cur):
        D = np.sort(np.array([far(ctx.pos, q) for q in lines]), 0)
        k = smoothstep(w * 1.6, w * .6, (D[1] - D[0]) * .5) * smoothstep(.034, .028, D[0])
        return mix(cur, SEAM, (k * .9)[:, None])
    return f


def gloss(pts, alpha=.9):
    """一小块一小块的白亮点：pts = [(x, y, z, 半宽, 半高)…]"""
    def f(ctx, cur):
        for x, y, z, a, b in pts:
            q = np.sqrt(((ctx.pos[:, 0] - x) / a) ** 2 + ((ctx.pos[:, 1] - y) / .05) ** 4 + ((ctx.pos[:, 2] - z) / b) ** 2)
            cur = mix(cur, '#dbe7ec', (smoothstep(1.2, .75, q) * alpha)[:, None])
        return cur
    return f


def streak(deg, half, z0, z1, col=LIT, alpha=.85):
    """圆柱子上一道竖着的反光（deg：从正前方往 +X 转多少度）"""
    def f(ctx, cur):
        x, y, z = ctx.pos.T
        a = np.degrees(np.arctan2(x, -y))
        m = smoothstep(half * 1.35, half * .65, np.abs(a - deg)) * smoothstep(z0, z0 + .02, z) * smoothstep(z1, z1 - .02, z)
        return mix(cur, col, (m * alpha)[:, None])
    return f


def glow_pane(ctx, col):
    """玻璃：中间浅黄，越到边上越橙，四面都一样"""
    x, y, z = ctx.pos.T
    s = np.where(np.abs(ctx.nrm[:, 1]) > np.abs(ctx.nrm[:, 0]), x, y / DY)
    w = .092 + (z - .575) * .155
    d = np.sqrt((s / w) ** 2 + ((z - .665) / .118) ** 2)
    col = mix(rgb(GLASS_L)[None], rgb(GLASS)[None], smoothstep(.30, .72, d)[:, None])
    col = mix(col, GLASS_D, (smoothstep(.72, 1.18, d) * .9)[:, None])
    e = np.minimum.reduce([z - .5715, .7795 - z, w + .001 + (z - .575) * .002 - np.abs(s) - .0105])      # 玻璃嵌进框里的那一圈深线
    return mix(col, '#5b3a20', (smoothstep(.0028, .0012, e) * .9)[:, None])


def eye_img(side, size):
    cv = VectorCanvas(size, size, aa=4)
    cv.fill(cv.sd_ellipse(0, 0, .80, .86), INK)
    cv.fill(cv.sd_ellipse(.12, .36, .29, .27), '#ffffff')
    return cv.render()


def mouth_img(size=128):
    cv = VectorCanvas(size, size, aa=4)
    s = cv.sd_curved_poly([(-.86, .60), (-.45, .52), (0, .42), (.45, .54), (.86, .66), (.78, .08), (.42, -.52), (-.06, -.74), (-.52, -.46), (-.82, .06)])
    cv.fill(s, INK); cv.push_clip(s + .10); cv.fill(s + .10, MOUTH)
    cv.fill(cv.sd_ellipse(.10, -.50, .54, .44, rot=8), TONGUE); cv.pop_clip()
    return cv.render()


# ---------- 动 ----------

def spread(cw, f, goal):
    """举起来的胳膊改成往两边张开：手停在灯笼外面，不扎进玻璃"""
    from mathutils import Quaternion, Vector
    for k, sd in (('arm.L', 1), ('arm.R', -1)):
        b = cw.info.bone_map[k]; Rl = b.matrix_local.to_3x3(); d0 = (b.tail_local - b.head_local).normalized()
        rec = cw._slot(k, f)
        d = Rl @ (Quaternion(rec['q']) @ (Rl.inverted() @ d0))
        t = min(1., max(0., (math.degrees(d0.angle(d)) - 12) / 50.))
        if t <= 0: continue
        w = (d * (1 - t) + Vector((sd * goal[0], goal[1], goal[2])).normalized() * t).normalized()
        q = d0.rotation_difference(w)
        rec['q'] = tuple(Quaternion(Rl.inverted() @ q.axis, q.angle))


def moved(cw, f, bone):
    """这一帧里 root 下面的一根骨头把原来的点带到哪儿去了（世界里的 4×4）"""
    from mathutils import Matrix, Quaternion, Vector
    M, prev = Matrix.Identity(4), None
    for b in ('root', bone):
        rest = cw.info.bone_map[b].matrix_local; r = cw._slot(b, f)
        M = M @ (prev.inverted() @ rest if prev else rest) @ Matrix.LocRotScale(Vector(r['l']), Quaternion(r['q']), Vector(r['s'])); prev = rest
    return M @ prev.inverted()


def ride_hips(cw, f):
    """走、跑：身子跟着两条腿的胯走（高低取两边的中间），腿根一直插在底座里"""
    from mathutils import Vector
    B = moved(cw, f, 'body')
    d = [moved(cw, f, k) @ Vector((s * HIP, 0, .145)) - B @ Vector((s * HIP, 0, .145)) for k, s in (('leg.L', 1), ('leg.R', -1))]
    rec = cw._slot('body', f); v = cw.info.local_vec('body', ((d[0].x + d[1].x) * .35, (d[0].y + d[1].y) * .5, (d[0].z + d[1].z) * .5))
    rec['l'] = tuple(np.add(rec['l'], v))


def settle(cw, f, low):
    """倒下：除了电线，整只最低的一点正好挨着地（从第 low 帧起；之前只管不穿地）"""
    import bpy
    from kit import anim as A
    info, obj = cw.info, cw.info.mesh_obj
    cord = [g.index for g in obj.vertex_groups if g.name.startswith('tail')]
    if not hasattr(info, '_solid61'):
        info._solid61 = np.array([v.index for v in obj.data.vertices if sum(g.weight for g in v.groups if g.group in cord) < .3])
    A._apply_frame_pose_live(info, cw, f)
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    ev = obj.evaluated_get(dg); me = ev.to_mesh()
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); ev.to_mesh_clear()
    M = np.array(obj.matrix_world, float)
    lo = float((co.reshape(-1, 3)[info._solid61] @ M[2, :3]).min() + M[2, 3])
    if lo < .001 or f >= low:
        rec = cw._slot('root', f); rec['l'] = tuple(np.add(rec['l'], info.local_vec('root', (0, 0, .001 - lo))))


ROOT, SAG, RUN = (0., .070, .140), .105, .124                     # 电线出口；从出口到地上要降多少、走多远


def lay_cord(cw, f, y1, y2, y3):
    """电线一直躺在地上：先扣掉身子的转动，身子高了低了只弯第一节；三节再绕竖轴各转 y1、y2、y3 度"""
    from mathutils import Vector
    M = moved(cw, f, 'body')
    dz = (M @ Vector(ROOT)).z - ROOT[2]
    A = np.radians(np.linspace(-28, 62, 91)); A = A[np.argmin(np.abs((RUN * np.sin(A) - SAG * np.cos(A)) * M.to_scale().z + SAG + dz - (0 if cw.loop else .008)))]
    h = Vector((-.095, .080, 0)).normalized(); r = h.cross(Vector((0, 0, 1)))
    ax, ang = M.to_quaternion().inverted().to_axis_angle()
    Y = [math.radians(v) for v in (y1, y2, y3)]
    cw.set(f, 'tail1', rot=[(r, A), ((0, 0, 1), Y[0]), (ax, ang)])
    cw.set(f, 'tail2', rot=[((0, 0, 1), Y[1]), (r, -A)])
    cw.set(f, 'tail3', rot=[((0, 0, 1), Y[2])])


# ---------- 建 ----------

def build():
    m = Mon('lamppost', gait='biped', energy=.95, tail_wag=0., habit='look', plant=True, attack_style='swipe')
    m.bone('body', None, (0, 0, .11), (0, 0, .49))
    m.bone('head', 'body', (0, 0, .50), (0, 0, .98))
    m.bone('arm.L', 'body', (.050, 0, SHO), (.186, -.018, .235), both=True)
    m.bone('leg.L', None, (HIP, 0, .145), (.112, -.010, .02), both=True)
    m.bone('tail1', 'body', (0, .070, .140), (-.095, .150, .035))
    m.bone('tail2', 'tail1', (-.095, .150, .035), (-.315, .198, .026))
    m.bone('tail3', 'tail2', (-.315, .198, .026), (-.480, .145, .085))
    metal = Skin(STEEL, steel(), shade=.45)
    put = lambda name, items, skin, bone, both=False, **k: m.add(broad(_wrap_part(name, *_merge_raw(items), skin, bone=bone, **k)), both=both)

    # 灯笼：四块玻璃是一只上大下小的方盒，四根细柱压在角上，上下两块倒了边的方板
    HB, HT, Z0, Z1 = .102, .134, .562, .789
    put('glass', [loft([(Z0, HB - .010, .004), (Z1, HT - .010, .004)], n=1)], Skin(GLASS, glow_pane, shade=0.), 'head', glow=.78, dense=1.2, line=0.)
    posts = []
    for sx in (1, -1):
        for sy in (1, -1):
            rows = []
            for z, h in ((Z0 - .01, HB), (Z1 + .01, HT)):
                c = np.array([sx * (h - .011), sy * (h * DY - .011), z])
                q = np.array([(-1, -1), (1, -1), (1, 1), (-1, 1)]) * .0115
                rows.append(np.column_stack([q + c[:2], np.full(4, z)]))
            posts.append(_sweep_rings(rows))
    put('posts', posts, Skin(STEEL, steel(.8, .4), shade=0.), 'head')
    slab = lambda z0, z1, h, b=.010, r=.014: loft([(z0, h - b, r - .004), (z0 + b, h, r), (z1 - b, h, r), (z1, h - b, r - .004)])
    put('slab', [slab(.782, .824, .158, .009), slab(.530, .569, .117, .009)], metal, 'head')
    # 圆顶：下面跟着方板是方的，往上收成圆的，托住帽子
    dome = [(.822, .140, .030), (.838, .139, .036), (.854, .129, .046), (.868, .112, .058), (.879, .090, .070), (.886, .066, .062)]
    put('dome', [loft(dome, n=3)], Skin(STEEL, steel(.40, .45), ring_line([.8285], .0024), gloss([(-.062, -.090, .862, .016, .007)]), shade=.45), 'head')
    # 礼帽：帽筒上口略宽，帽檐两边往上卷，前后往下弯
    crown = turned([(.880, .058), (.925, .060), (.975, .067), (.993, .070), (1.0, .064)], segs=16, sy=.96)
    brim = turned([(.893, .060), (.886, .088), (.888, .101), (.897, .108), (.906, .103), (.905, .088), (.908, .060)], segs=20, sy=.86)
    V = brim[0]; V[:, 2] += 2.6 * V[:, 0] ** 2 - 1.2 * V[:, 1] ** 2 - .004
    put('hat', [crown, brim], Skin(STEEL, steel(), ring_line([.923], .0028, alpha=.9), gloss([(-.034, -.055, .958, .0065, .020)]), shade=.45), 'head')

    # 灯柱：领圈、直直的细柱、两层的底座
    put('collar', [turned([(.482, .056), (.490, .068), (.512, .077), (.535, .079)], segs=16)], metal, 'head')
    put('pole', [turned([(.185, .0535), (.300, .0535), (.420, .0535), (.500, .0535)], segs=16)],
        Skin(STEEL, steel(.35, .55), streak(-24, 5, .215, .455, alpha=.9), streak(-34, 1.6, .235, .43, alpha=.6), ring_line([.2005, .4800], .0024),
                                                                  joint_line([(.056, 0, SHO), (.058, 0, SHO)], .0385), shade=.45), 'body', dense=1.1)
    put('base', [turned([(.106, .066), (.114, .078), (.176, .082), (.186, .084), (.196, .080), (.198, .052)], segs=18)],
        Skin(STEEL, steel(), ring_line([.179], .0024), streak(-30, 6, .115, .172, alpha=.7), joint_line(LEG, .0285), shade=.45), 'body')

    # 胳膊：贴着柱子的圆球关节、细细的上臂、两道箍的粗袖筒，最后是圆手指的手套
    a, w = np.array([.130, -.006, .396]), np.array([.180, -.016, .272]); d = unit(w - a); L = np.linalg.norm(w - a)
    ball = turned([(-.030, .018), (-.017, .032), (.0, .037), (.017, .032), (.030, .018)], (.056, 0, SHO), (1, 0, 0), segs=12)
    up = _tube_mesh([(.055, 0, SHO), (.100, -.002, .424), (.140, -.008, .368)], .0215, segs=9, samples=6, round_cap=0)
    cuff = turned([(0, .026), (.002, .040), (.011, .0455), (.021, .041), (.025, .0375), (L - .036, .0445), (L - .032, .051), (L - .017, .0575), (L - .001, .053), (L + .004, .032)], a, d, segs=14)
    put('arm.L', [ball, up, cuff], Skin(STEEL, steel(.45, .5), cross_line(a, d, [.0235, L - .0345]), shade=.45), 'arm.L', both=True)
    h = Clay(k=.012)
    h.ell((.189, -.018, .234), (.040, .037, .043), rot=(0, -12, 0), bone='arm.L', name='palm')
    lines = []
    for i, (x, y, z1) in enumerate([(.173, -.034, .174), (.199, -.020, .166), (.222, -.002, .177)]):
        lines.append([(x + (.193 - x) * .35, y + .004, .232), (x + .001, y - .004, .205), (x, y - .001, z1 + .013)])
        h.tube(lines[-1], r=[.0185, .0182, .0160], bone='arm.L', k=.004, crease=.5, name=f'f{i}')
    h.tube([(.162, -.032, .244), (.139, -.044, .222), (.136, -.045, .200)], r=[.0190, .0185, .0155], bone='arm.L', k=.007, crease=.4, name='thumb')
    hand = h.build('hand.L', Skin(STEEL, steel(.45, .45), fold_ao(.8, col=SEAM), finger_lines(lines), shade=.5), tris=350, voxel=.0045, face=False, sym=False)
    hand.bone, hand.w, hand._clay = 'arm.L', None, None
    m.add(hand, both=True)

    # 腿：从底座两边弯出来的短管，脚是平底的半圆壳
    leg = _tube_mesh(LEG, [.0225, .0265, .0265, .0260], segs=10, samples=7, round_cap=0)
    foot = turned([(0, .052), (.004, .062), (.020, .0605), (.038, .050), (.052, .032), (.060, .012)], (.124, -.030, 0), (0, 0, 1), segs=14, sx=1., sy=1.02)
    put('leg.L', [leg, foot], metal, 'leg.L', both=True)

    # 电线：底座背后 → 往旁边绕两个立着的圈 → 插头。圈一边绕一边往后挪，自己不碰自己
    pts = [(.0, .062, .146), (.0, .098, .132), (-.020, .126, .076), (-.064, .138, .028), (-.120, .143, .018)]
    for i in range(2):
        cx, y0 = -.186 - .070 * i, .146 + .032 * i
        for j, t in enumerate(np.radians([-90, -150, -210, -270, -330, -390])):
            pts.append((cx + .034 * math.cos(t), y0 + .0052 * j, .052 + .034 * math.sin(t)))
    pts += [(-.290, .206, .018), (-.330, .194, .026), (-.366, .178, .052), (-.384, .168, .064)]
    path = catmull(np.array(pts), 260)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]); s /= s[-1]
    C = np.stack([np.interp(np.linspace(0, 1, 42), s, path[:, i]) for i in range(3)], 1)
    V, F, UV = _tube_mesh(C, .0125, segs=6, samples=42, round_cap=0)
    cord = _wrap_part('cord', V, F, UV, Skin(STEEL, steel(.5, .5), shade=.4))
    g = UV[:, 0]                                                  # 按沿线走了多远分给三根骨头（圈来回绕，不能按 x 分）
    w2 = smoothstep(.16, .28, g); w3 = smoothstep(.85, .93, g)
    cord.bone, cord.w = None, {'tail1': 1 - w2, 'tail2': w2 * (1 - w3), 'tail3': w3}
    m.add(cord)
    p0, q = np.array([-.376, .171, .0585]), unit(np.array([-1, -.30, .07]))
    plug = turned([(0, .018), (.003, .024), (.018, .024), (.021, .038), (.036, .050), (.066, .050), (.069, .058), (.082, .058), (.085, .050)], p0, q, segs=12)
    side = unit(np.cross(q, (0, 0, 1.)))
    pins = [turned([(.078, .0092), (.126, .0092), (.133, .0060)], p0 + side * o, q, segs=7) for o in (-.021, .021)]
    put('plug', [plug], Skin(STEEL, steel(), cross_line(p0, q, [.0195, .0675], alpha=.8), shade=.4), 'tail3')
    put('pins', pins, Skin(PIN, metal_sheen(PIN_L, dark=.3), shade=0.), 'tail3')

    # 脸：只在正面那块玻璃上
    tilt = math.degrees(math.atan2((HT - HB) * DY, Z1 - Z0))
    yf = lambda z: -(np.interp(z, (Z0, Z1), (HB - .010, HT - .010)) * DY)
    pane = Clay(k=.005)
    t = math.radians(tilt); nn = np.array([0, -math.cos(t), -math.sin(t)])
    pane.box(tuple(np.array([0, yf(.675), .675]) - nn * .06), (.13, .06, .12), round=.004, rot=(tilt, 0, 0), bone='head', name='pane')
    pane.skin = Skin(GLASS, glow_pane, shade=0.)
    side_eyes(m, pane, (.0465, yf(.700), .700), 0, (.0205, .0325), eye_img, GLASS_L, INK, pitch=-tilt, fill=.80, res=1, lid=1.35, lift=.0022, lid_w=.12, lid_lift=.0050, dense=2.4)
    m.parts = [p for p in m.parts if not p.name.startswith('eye.')]                # 睁着的眼睛、嘴：玻璃是平的，各用一个方片就够
    up_ = np.array([0, -math.sin(t), math.cos(t)]); uv = np.array([(0, 0), (1, 0), (1, 1), (0, 1)], float)
    for name, x, z, hw, hh, img in (('eye.L', .0475, .701, .0255, .0385, eye_img(1, 128)), ('eye.R', -.0475, .701, .0255, .0385, eye_img(-1, 128)), ('mouth', 0, .637, .0395, .0290, mouth_img())):
        P = np.array([x, yf(z), z]) + nn * .0022 + np.outer((uv[:, 0] - .5) * 2 * hw, (1, 0, 0)) + np.outer((uv[:, 1] - .5) * 2 * hh, up_)
        m.add(Part(name, P, [[0, 1, 2, 3]], None, bone='head', n=np.tile(nn, (4, 1)), img=img, img_uv=uv, line=0., dense=2.4, keep=True))
    for p in m.parts:
        if p.name.startswith('face_faint'):
            p.v = p.v - nn * .0008                                                # 玻璃是平的，挨打和晕倒两张脸收起来会叠在同一处：错开一点
        if p.name.startswith(('eye.', 'lid.', 'face_', 'mouth')):
            p.glow = .78
            if p.name.startswith(('eye.', 'mouth')):
                p.skin, p._clay = pane.skin, None

    def life(cw):
        no_leg_scale(cw)
        n = cw.span
        if cw.name == 'attack':
            _punch(cw)                                                             # 先把出拳做好，电线才知道身子在哪儿
        if cw.name in ('walk', 'run'):
            _plant(cw)
        for f in range(1, n + 2):
            u = (f - 1) / n
            if cw.name in ('walk', 'run'):                                         # 甩手时往外让，袖筒不蹭腿
                add_turn(cw, 'arm.L', f, (0, 1, 0), -11); add_turn(cw, 'arm.R', f, (0, 1, 0), 11)
                ride_hips(cw, f)
            elif cw.name in ('cast', 'happy'):
                spread(cw, f, (.90, -.42, .06))
            sw = lambda a, b: a * math.sin(2 * math.pi * u * (1 if cw.loop else 2) - b)
            if cw.name == 'faint':
                k = 26 * math.exp(-5 * max(0, u - .62)) * math.sin(16 * max(0, u - .62))
                sw = lambda a, b: a / 9 * k
                d_ = smoothstep(.25, .62, u)
                add_turn(cw, 'arm.L', f, (0, 0, 1), -72 * d_); add_turn(cw, 'arm.L', f, (1, 0, 0), -26 * d_); add_turn(cw, 'arm.R', f, (0, 1, 0), 30 * d_); add_turn(cw, 'arm.R', f, (1, 0, 0), 22 * d_)                      # 压在底下的那只手挪到身前，灯笼才能真的躺到地上
                add_turn(cw, 'root', f, (0, 1, 0), 5 * d_); add_turn(cw, 'head', f, (0, 1, 0), 9 * d_)
                settle(cw, f, 23)
            lay_cord(cw, f, sw(9, 0) - 2, sw(6, .8) + 3, sw(11, 1.6) + 10)
    clip_tweak(m, life)
    return tex_dense(m, {'cord': .5, 'hand': .7, 'collar': .7, 'posts': .8, 'plug': .7, 'pins': .5, 'leg': .8})
