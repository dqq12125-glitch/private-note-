# 铁轨蛇：钢灰色的一整条，脖子立起来，身子在右边绕一个中间有洞的圈，尾巴从左后翘起来戴一个铁套；背上一道道橙色短叶纹
import zlib
from kit import *
from kit.anim import _ClipWriter
from kit.coil import _band_frame
from kit.face import VectorCanvas
from kit.base import smoothstep
from kit.parts import _tube_mesh, _wrap_part
from mons._mon38 import trim_decals, unfold

STEEL, SILVER, LILAC, DARK, HEAT = '#788b9b', '#d6dfe8', '#aeb0cc', '#2f4250', '#ff935f'
LINE = [(0, -.110, .720, .114), (0, -.060, .610, .117), (0, -.090, .500, .110), (0, -.146, .400, .117), (0, -.194, .300, .124), (.010, -.215, .210, .132),
        (.075, -.212, .148, .134), (.206, -.164, .130, .128), (.298, -.030, .130, .127), (.286, .122, .142, .128), (.172, .236, .158, .128), (.015, .262, .162, .125),
        (-.132, .236, .138, .112), (-.288, .130, .104, .092), (-.420, .000, .108, .075), (-.478, -.014, .186, .054), (-.464, .036, .290, .040), (-.420, .084, .390, .031),
        (-.398, .110, .468, .027)]


class Soft(Path):
    """画花纹用的中线：急弯里侧离好几段一样近，直接取最近点会跳；这里按远近平均一下，花纹的边才顺"""
    def near(self, P):
        P = np.asarray(P, float); key = (P.shape, zlib.crc32(np.ascontiguousarray(P).tobytes()))
        if getattr(self, '_sk', None) == key: return self._sv
        out = []
        for i in range(0, len(P), 20000):
            q = P[i:i + 20000]
            D = (q * q).sum(1)[:, None] - 2 * q @ self.C.T + (self.C * self.C).sum(1)[None]
            m = D.min(1); w = np.exp(-(D - m[:, None]) / .0016)
            j = D.argmin(1); w *= np.exp(-((self.f[None] - self.f[j][:, None]) / .10) ** 2)          # 只和自己前后那一段平均，不和对面的圈混
            w /= w.sum(1, keepdims=True)
            out.append((w @ self.f, w @ self.C, unit(w @ self.T), np.sqrt(np.maximum(m, 0))))
        self._sk = key; self._sv = tuple(np.concatenate(k).astype(F32) for k in zip(*out))
        return self._sv


def leaves(col, p, dirs, items, grow=0., soft=.0026):
    """背上的短叶纹：items = [(走到哪 f, 起角, 止角, 半宽, 弯多少, 粗细变化)]，角度从正背上量，盘圈里侧为正"""
    def f(ctx, cur):
        t, a, side, d = _band_frame(ctx, p, dirs)
        phi = np.where(side >= 0, 1., -1.) * (np.pi - a); s = t * p.L; r = p.rad(t); best = np.ones(len(t))
        for f0, a0, a1, w, bend, prof in items:
            u = np.clip((phi - a0) / (a1 - a0), 0, 1); mid = (a0 + a1) / 2
            c = f0 * p.L + bend * (((phi - mid) / (abs(a1 - a0) / 2)) ** 2 - .4)
            hw = np.interp(u, np.linspace(0, 1, len(prof)), prof) * w
            far = np.maximum(np.maximum(-(phi - a0) * np.sign(a1 - a0), (phi - a1) * np.sign(a1 - a0)), 0) * r
            best = np.minimum(best, np.maximum(np.abs(s - c) - hw, far - .001))
        m = aa_mask(best - grow, soft) * (d < r * 1.6)
        return cur + (rgb(col) - cur) * m[:, None]
    return f


LEAF = (.0, .55, .88, 1., .88, .55, .0)
FIN = (.55, .92, 1., .90, .70, .42, .0)


def weights(part, p, keys, head):
    """按中线走到哪分骨头，一根过渡到下一根是斜坡，不是台阶：脖子弯的时候整段一起弯"""
    f, _, _, _ = Soft.near(p, part.v)
    names = [k[1] for k in keys]; at = np.array([k[0] for k in keys]); W = {n: np.zeros(len(f)) for n in names}
    for i, n in enumerate(names):
        y = np.zeros(len(at)); y[i] = 1
        W[n] = np.maximum(W[n], np.interp(f, at, y))
    # 头骨和下巴那两颗球上的点整个跟头走，离开球面一点点慢慢交给脖子，下巴才不会被扯长
    h = np.zeros(len(f))
    for c, r in head:
        d = (np.asarray(part.v, float) - np.asarray(c, float)) / np.asarray(r, float)
        h = np.maximum(h, 1 - smoothstep(1.06, 1.42, np.linalg.norm(d, axis=1)))
    for n in W: W[n] = W[n] * (1 - h) + (h if n == 'head' else 0)
    part.w = W; part.bone = None
    return part


def glide_coil(cw):
    # 盘圈的主支撑点不动，尾端沿水平方向传递波动；前扑的弯分给脖子三节，谁也不多弯
    if cw.name in ('walk', 'run', 'idle', 'cast', 'attack', 'hit', 'happy'):
        for f in range(1, cw.span + 2):
            t = (f - 1) * 2 * np.pi / cw.span
            for i in range(1, 5):
                phase = t - .97 * i
                amp = {'run': .046, 'walk': .032, 'idle': .012}.get(cw.name, .017)
                cw.set(f, 'tail' + str(i), rot=[((0, 0, 1), amp * 4 * np.sin(phase))], loc=(amp * np.sin(phase) * .8, amp * .5 * np.cos(phase), 0), scale=1)
            if cw.name != 'happy':
                cw.set(f, 'root', loc=(0, 0, 0), rot=[], scale=1)
            if cw.name == 'attack':
                back = .16 * np.exp(-((t - 1.25) / .45) ** 2)                                        # 先往后缩一下
                k = np.sin(max(0, min(np.pi, (t - 1.92) * 1.24))) - back
                cw.set(f, 'spine2', rot=[((1, 0, 0), .34 * k)], loc=(0, -.020 * k, 0))
                cw.set(f, 'neck', rot=[((1, 0, 0), .40 * k)])
                cw.set(f, 'head', rot=[((1, 0, 0), -.52 * k)])
    if cw.name == 'happy':
        a = _ClipWriter(cw.info, 'kneel', 24, loop=False)
        for f in range(1, 26):
            s = .5 - .5 * np.cos(np.pi * min(1, (f - 1) / 22))
            a.set(f, 'body', scale=(1 + .07 * s, 1 - .247 * s, 1 + .06 * s), loc=(0, 0, -.038 * s))
            a.set(f, 'spine2', rot=[((1, 0, 0), .22 * s)])
            a.set(f, 'neck', rot=[((1, 0, 0), .10 * s)])
            a.set(f, 'head', rot=[((1, 0, 0), -.145 * s)])
        a.commit(tol_loc=.00015, tol_scl=.0004)


def build():
    m = Mon('railsnake', gait='slither', energy=.88, tail_wag=.42, attack_style='lunge')
    p = Soft(LINE, n=150)
    fz = lambda q: float(p.f[np.argmin(((p.C - np.asarray(q, float)) ** 2).sum(1))])
    neck, bend = fz((0, -.09, .50)), fz((.07, -.208, .148))
    side, back, left, up = fz((.298, -.03, .13)), fz((.015, .262, .162)), fz((-.288, .130, .104)), fz((-.478, -.014, .186))
    DOWN = [(0, (0, -1, -.1)), (fz((0, -.19, .30)), (0, -1, -.10)), (bend, (.10, -.80, -.62)), ((bend + side) / 2, (.25, -.35, -1)), (side, (.18, 0, -1)), (back, (0, .10, -1)),
            (left, (-.10, .10, -1)), ((left + up) / 2, (-.55, -.15, -1)), (up, (-1, -.35, -.25)), (1, (-1, -.35, .10))]
    m.bone('body', None, (0, 0, .158), (0, 0, .29))
    m.bone('spine2', 'body', (0, -.212, .205), (0, -.165, .365))
    m.bone('neck', 'spine2', (0, -.165, .365), (0, -.070, .560))
    m.bone('head', 'neck', (0, -.070, .560), (0, -.120, .860))
    tails, starts = p.pegs(m, 'tail', back + .03, 1., 4, h=.049)

    # 头、脖子、身子是一整块黏土：头后面一条弧线顺下来，脖子上没有箍
    c = Clay(k=.030)
    p.tube(c, n=46, samples=60, name='coil')
    c.ell((0, -.138, .716), (.174, .204, .175), bone='head', k=.040, name='head')
    c.ell((0, -.226, .640), (.190, .152, .086), bone='head', k=.010, name='chin')
    hb = [c.prim_id('head'), c.prim_id('chin')]
    # 嘴套（银色那片）：绕着头一圈量，横是角度、竖是高度。上沿在眼睛底下凹一下，后端是圆的
    top = [(0, .702), (15, .696), (32, .675), (50, .683), (68, .704), (86, .702), (101, .686), (112, .655)]
    low = [(110, .622), (98, .588), (84, .556), (60, .500), (0, .480)]
    K = .19 * np.pi / 180
    half = [(a * K, z) for a, z in top + low]
    poly = catmull(np.array(half), 60); poly = np.vstack([poly, (poly * (-1, 1))[::-1]])

    def around(P):
        x, y, z = P.T; return np.stack([np.arctan2(x, -(y + .165)) * .19, z], 1)

    def polysd(q):
        d = np.full(len(q), 1e9); ins = np.zeros(len(q), bool)
        for a, b in zip(poly, np.roll(poly, -1, 0)):
            e = b - a; t = np.clip(((q - a) @ e) / max(e @ e, 1e-12), 0, 1); w = q - a - t[:, None] * e; d = np.minimum(d, (w * w).sum(1))
            c1 = (a[1] > q[:, 1]) != (b[1] > q[:, 1])
            with np.errstate(divide='ignore', invalid='ignore'):
                ins ^= c1 & (q[:, 0] < (b[0] - a[0]) * (q[:, 1] - a[1]) / (b[1] - a[1] if abs(b[1] - a[1]) > 1e-12 else 1e-12) + a[0])
        return np.where(ins, -1, 1) * np.sqrt(d)

    def hide(ctx, cur):
        # 肚皮：脖子正前面一条，到了圈上转到底下；边上一条深线，横着一道道甲缝，越靠下越紫
        P = ctx.pos.astype(float); t, a, sd_, d = _band_frame(ctx, p, DOWN); r = p.rad(t)
        hd = np.isin(ctx.prim, hb)
        half_w = np.interp(t, [0, neck, bend, side, back, left, up, up + .06], [.74, .76, .92, .82, .80, .86, .60, .0])
        e = (a - half_w) * r; e = np.where(half_w < .05, 1, e); e = np.where(hd, 1, e)
        lil = np.clip((.130 - P[:, 2]) / .11, 0, 1) * .85; lil = np.maximum(lil, np.clip((P[:, 2] - .485) / .05, 0, 1) * (P[:, 2] < .62))
        base = rgb(SILVER) + (rgb(LILAC) - rgb(SILVER)) * (lil ** .8)[:, None]
        cur = cur + (rgb(DARK) - cur) * aa_mask(e - .006, .003)[:, None]
        cur = cur + (base - cur) * aa_mask(e, .003)[:, None]
        for u in np.arange(fz((0, -.10, .475)), up, .125 / p.L):
            k = np.maximum(np.abs((t - u) * p.L - .10 * (a * r) ** 2 / .05) - np.interp(t, [neck, bend, side], [.0034, .0019, .0026]), e)
            cur = cur + (rgb(DARK) - cur) * aa_mask(k, .0028)[:, None]
        # 盘圈中间那个洞：往里、往下越来越暗，远看才是一个洞
        q = np.hypot((P[:, 0] - .125) / .155, (P[:, 1] - .035) / .150); k = np.clip((1.05 - q) / .22, 0, 1) * np.clip((.250 - P[:, 2]) / .07, 0, 1) * (P[:, 2] < .26)
        cur = cur + (rgb('#33454f') - cur) * (k * .85)[:, None]
        # 嘴套
        s = polysd(around(P)); s = np.where(hd | (P[:, 2] > .575), s, 1.)
        s = np.where(P[:, 1] > -.02, 1., s)
        cur = cur + (rgb(DARK) - cur) * aa_mask(s - .0060, .003)[:, None]
        shade = rgb(SILVER) + (rgb(LILAC) - rgb(SILVER)) * np.clip((.592 - P[:, 2]) / .03, 0, 1)[:, None] * .7
        return cur + (shade - cur) * aa_mask(s, .003)[:, None]
    # 橙纹：脖子后面四道弯月；圈上从里侧往外甩的叶子；尾巴上几道小的
    marks = [(fz((0, y, z)), -1.02, 1.02, w, .058, LEAF) for y, z, w in ((-.066, .572, .0150), (-.092, .485, .0215), (-.146, .395, .0235), (-.200, .295, .0235))]
    n = 8
    for i, u in enumerate(np.linspace(bend + .030, left - .015, n)):
        marks.append((u, .62, -1.30, .0245, -.020, FIN))
    marks += [(u, 1.00, -1.00, w, -.006, FIN) for u, w in ((left + .055, .0170), (up - .015, .0145), (up + .055, .0110), (up + .115, .0085))]
    coil = c.build('head', Skin(STEEL, top_light(.30, col='#a9b9c4'), hide, leaves(DARK, p, DOWN, marks, grow=.0046), leaves(HEAT, p, DOWN, marks)), tris=3250, face=False, voxel=.0118)
    v = coil.v
    v[:, 2] = np.where((v[:, 1] > .12) & (abs(v[:, 0]) < .19), np.minimum(v[:, 2], .274), v[:, 2])        # 坐人的地方削平
    keys = [(fz((0, -.062, .61)), 'head'), (fz((0, -.105, .47)), 'neck'), (fz((0, -.192, .30)), 'spine2'), (fz((.12, -.20, .142)), 'body'), (back - .01, 'body')]
    ends = list(starts[1:]) + [1.]
    keys += [((a + b) / 2, t) for a, b, t in zip(starts, ends, tails)]
    weights(coil, p, keys, [((0, -.138, .716), (.174, .204, .175)), ((0, -.226, .640), (.190, .152, .086))])
    head = m.add(coil)
    face(m, head, style='bead', at=(0, -.330, .722), size=(.044, .076), gap=.100, pupil=DARK, iris='#8b9dab', rim=DARK, mouth=None, cheek=None, brow=None, nose=None, skin_col=STEEL)
    m.add(face_draw(head, (0, -.372, .636), [
        ('oval', (0, -.018, .0255, .0305), DARK), ('oval', (0, -.019, .0195, .0240), '#a04747'), ('oval', (.004, -.028, .0140, .0135), '#ee9190'),
        ('line', [(-.034, .036), (-.026, .029)], .0055, DARK), ('line', [(.034, .036), (.026, .029)], .0055, DARK)], n=7))

    # 额头的钢锥：一条接缝，左边一道亮、右边一道暗
    def steel(ctx, cur):
        x = ctx.pos[:, 0] / .045
        cur = cur + (rgb('#f4f8ff') - cur) * (np.exp(-((x + .42) / .22) ** 2) * .8)[:, None]
        cur = cur + (rgb('#8391a3') - cur) * (np.clip((x - .15) / .35, 0, 1) * .42)[:, None]
        return cur
    mesh = _tube_mesh([(0, -.222, .795), (0, -.262, .868), (0, -.300, .935), (0, -.334, .988)], [.053, .043, .034, .025], segs=14, samples=8, round_cap=.42)
    m.add(_wrap_part('horn', *mesh, Skin('#c9d3de', steel, stripes(DARK, count=1, width=.055, u0=.36, u1=.62)), bone='head'))
    # 尾巴尖的铁套：一圈领子 + 一个弯过去的尖
    tip_ = 'tail4'
    mesh = _tube_mesh([(-.403, .105, .440), (-.397, .111, .470), (-.406, .123, .500), (-.434, .144, .531), (-.474, .169, .553)], [.034, .035, .028, .019, .004], segs=10, samples=9, round_cap=.2)
    m.add(_wrap_part('cap', *mesh, Skin('#aebac8', top_light(.5, col='#f2f6fc'), stripes(DARK, count=1, width=.05, u0=.20, u1=.34)), bone=tip_))
    coil_anim(m, pegs=tails, side=1, drop=(86., 24., 6.), weights=(.34, .42, .24), ripple=.012)
    trim_decals(m, ('eye', 'mouth'), sink=.0012)
    unfold(m)                                             # 自己展开：默认的展开在脖子后面叠了一小片，会印出一块脏花
    return clip_tweak(tex_dense(m, {'horn': .8, 'cap': .7}), glide_coil)
