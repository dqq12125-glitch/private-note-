# 枫叶蛙：蹲着撑起身子的小绿蛙，鼓眼睛、大笑嘴、奶白的下巴和肚皮，背上橙红圆斑，头顶一片红叶
from kit import *
import math
from mons._swim44 import clips, ss

GREEN, DEEP, CREAM, SHADE = '#8db548', '#66913f', '#eef3d4', '#d3d0a8'
RED, INK, STEM = '#e24a27', '#46200f', '#718a35'
YC = -.06                                                                   # 绕着身子贴色块时的中轴


def wrap(col, half, keep=None, alpha=1.):
    """绕着身子贴的色块：half 是身上的点（右半边、从下往上），按 (绕过去的弧长, 高) 摊平了再画，左右对称，侧面也不拉花"""
    from kit.paint import _sd_poly2d
    flat = lambda P: np.stack([np.arctan2(np.abs(P[:, 0]), -(P[:, 1] - YC)) * .36, P[:, 2]], 1)
    Q = smooth_poly([tuple(q) for q in flat(np.asarray(half, float))], sym=True)

    def f(ctx, c0):
        q = flat(ctx.pos).astype(F32)
        t = (aa_mask(_sd_poly2d(q[:, 0], q[:, 1], Q), .003) * (keep(ctx.pos) if keep else 1.) * alpha)[:, None]
        return c0 * (1 - t) + rgb(col) * t
    return f


X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


def _drop(cw, bones):
    for b in bones:
        cw._data.pop(b, None)


def frog_moves(m):
    """蛙：走 / 跑时空中后腿往后蹬开、前腿往前伸，落地收回（一蹦一蹦）；swim 蛙泳"""
    legs = ('leg.fl', 'leg.fr', 'leg.bl', 'leg.br')

    def fix(cw):
        if cw.name not in ('walk', 'run'):
            return
        _drop(cw, legs)
        k = 1.0 if cw.name == 'walk' else 1.35
        for f in range(1, cw.span + 2):
            u = (f - 1) / cw.span
            # 标准 hop：0.30 前接地压扁，0.30..0.86 腾空
            air = math.sin(math.pi * min(max((u - .30) / .56, 0.), 1.))
            s = min(max((u - .30) / .56, 0.), 1.)
            for side in ('l', 'r'):
                cw.set(f, 'leg.b' + side, rot=[(X, math.radians(k * 30 * air * (1 - .9 * s)))],
                       loc=(0, k * .045 * air, k * .010 * air))
                cw.set(f, 'leg.f' + side, rot=[(X, math.radians(-k * 22 * air))], loc=(0, -k * .02 * air, k * .012 * air))

    def swim(p, u):
        t = 2 * math.pi * u
        kick = ss(math.sin(t) * .5 + .5)
        p.lean(20, (0, 0, .40))
        p('body', (X, 2.5 * math.sin(t)))
        p('head', (X, -19 - 2 * math.sin(t)))
        for k, sg in (('l', 1), ('r', -1)):
            p('leg.b' + k, (X, 14 + 48 * kick), (Y, -sg * (24 - 16 * kick)))
            p('leg.f' + k, (X, 22 + 26 * math.sin(t + 2.1)), (Y, -sg * (20 + 10 * math.cos(t + 2.1))))
        p('ear.L', (X, -10 - 7 * math.sin(t - .9)), (Y, 6 * math.sin(t)))

    return clips(m, {'swim': (36, True, 8, swim, lambda u: .05 + .016 * math.sin(2 * math.pi * u))}, fix=fix)


def split_legs(m, body, c):
    """四条腿从身子上拆成单独的零件（点、法线、权重都原样带走，接缝看不出来）：腿和肚皮朝同一边，
    连在一块展开贴图时会叠在一起，身上就会闪出几块别处的颜色"""
    ids = {c.prim_id(n): k for n, k in (('leg.fl', 1), ('leg.fr', 2), ('thigh.bl', 3), ('heel.bl', 3), ('thigh.br', 4), ('heel.br', 4))}
    tri = [t for q in body.f for t in ([q] if len(q) == 3 else [[q[0], q[1], q[2]], [q[0], q[2], q[3]]])]
    tri = np.asarray(tri, int)
    kind = np.array([ids.get(int(i), 0) for i in c.prim_at(body.v[tri].mean(1).astype(F32))])
    at = m.parts.index(body)
    out = []
    for k, name in enumerate(('body', 'arm_a', 'arm_b', 'hind_a', 'hind_b')):
        t = tri[kind == k]
        keep, inv = np.unique(t, return_inverse=True)
        p = Part(name, body.v[keep], inv.reshape(-1, 3), skin=body.skin, bone=body.bone, n=body.n[keep],
                 w={b: np.asarray(a)[keep] for b, a in body.w.items()}, uv=None if body.uv is None else body.uv[keep],
                 prim=None if body.prim is None else body.prim[keep], dense=body.dense)
        p._clay = c
        out.append(p)
    m.parts[at:at + 1] = out


def clearance(cw):
    # 先校正单脚，再给骨骼插值和坐标量化留出余量。按每秒 120 次采样的最低点确定。
    from kit.motion import _plant
    if cw.name == 'swim':
        return
    if cw.name != 'faint':
        _plant(cw)
    margin = {'attack': .002, 'happy': .0022, 'faint': .0015}
    dz = margin.get(cw.name, .0004)
    if dz:
        up = np.asarray(cw.info.local_vec('root', (0, 0, dz)))
        for f in range(1, cw.span + 2):
            rec = cw._slot('root', f)
            rec['l'] = tuple(np.asarray(rec['l']) + up)


def build():
    m = Mon('maplefrog', gait='hop', energy=1.0, plant=False, habit='look', ear_soft=.7)
    quad_rig(m, hip=(0, .25, .33), chest=(0, -.06, .46), neck=(0, -.15, .60), top=(0, -.20, .96),
             legs=(.278, -.10, .280, .39))
    c = Clay(k=.065)
    # 身子：从头顶到屁股是一条不断开的斜背，没有脖子
    c.ell((0, .265, .425), (.350, .350, .298), rot=(16, 0, 0), bone='body', name='rump')
    c.ell((0, .075, .630), (.318, .270, .175), rot=(12, 0, 0), bone='spine2', name='nape')
    c.ell((0, -.090, .455), (.326, .290, .262), bone='spine2', name='chest')
    c.ell((0, -.205, .712), (.345, .262, .200), bone='head', name='head')
    c.ell((0, -.245, .652), (.424, .284, .172), bone='head', k=.05, name='cheeks')
    # 两个鼓起来的眼包
    c.ell((.205, -.280, .822), (.133, .138, .136), bone='head', k=.035, both=True, name='bulge.L')
    # 前腿：粗粗的，直直撑着
    c.tube([(.235, -.065, .44), (.292, -.108, .26), (.286, -.152, .085)], r=[.134, .118, .098], bone='leg.fl', name='leg.fl',
           both=True, k=.03, crease=.22)
    # 后腿：鼓鼓的大腿收在屁股边上，和前腿之间空出一段肚皮
    c.ell((.288, .385, .300), (.134, .178, .186), rot=(-16, 0, 0), bone='leg.bl', name='thigh.bl', both=True, k=.03, crease=.32)
    c.tube([(.315, .440, .23), (.330, .440, .11), (.330, .390, .064)], r=[.104, .086, .068], bone='leg.bl', name='heel.bl',
           both=True, k=.028)
    front = [c.prim_id(n) for n in ('head', 'cheeks', 'chest')]
    limbs = [c.prims[c.prim_id(n)] for n in ('leg.fl', 'leg.fr', 'thigh.bl', 'thigh.br', 'heel.bl', 'heel.br')]

    def off(pad):
        """离开胳膊腿多远才上色（只看离腿的距离：拿身子的距离去减，在贴着的地方会抖成锯齿）"""
        def f(P):
            P = P.astype(F32)
            b = np.min([np.nan_to_num(p.eval_fn(P), nan=-1.) for p in limbs], 0)
            return smoothstep(pad, pad + .010, b)
        return f

    def under(ctx, c0):
        """肚皮底下的暗奶白，前后腿中间看得见"""
        x, y, z = ctx.pos.T
        d = np.sqrt((x / .375) ** 2 + ((y - .08) / .36) ** 2 + ((z - .13) / .275) ** 2) - 1
        t = (aa_mask((d * .28).astype(F32), .003) * off(.012)(ctx.pos))[:, None]
        return c0 * (1 - t) + rgb(SHADE) * t
    # 红斑：头顶、脸侧、背上、腿上，左右两边和背后都有
    # 照原画的位置：脑门上一颗大的搭在眉头上、两颗小的，腮帮各一颗，右背一大两小；左背、背脊、后脑勺再散几颗
    yaw, pit = math.radians(36), math.radians(5)                              # 原画是从它右前方看过来的
    eye_ = np.array([-math.sin(yaw) * math.cos(pit), -math.cos(yaw) * math.cos(pit), math.sin(pit)])
    right = np.array([math.cos(yaw), -math.sin(yaw), 0.]); upv = np.cross(eye_, right)

    def seen(x, z, r):
        """原画上量到的斑点（横、高，占身高的比例）→ 从那个方向看过去打在身上的位置"""
        T = np.arange(1.2, -1.2, -.005)
        P = right * (x - .47) * 1.2 + upv * (z * 1.2 - .03) + T[:, None] * eye_
        d = c.eval(P.astype(F32))
        return (*P[int(np.argmax(d < 0))], r)
    def front_at(x, z):
        T = np.arange(-1., .4, .004)
        P = np.stack([np.full(len(T), x), T, np.full(len(T), z)], 1)
        return tuple(P[int(np.argmax(c.eval(P.astype(F32)) < 0))])
    # 奶白的边：肚皮底 → 胳膊根里侧 → 往外鼓到腮帮侧面 → 收回嘴角（原画上量的点）→ 沿着嘴缝到正中
    side_ = [seen(x, z, 0)[:3] for x, z in [(.462, .285), (.458, .325), (.446, .368), (.424, .408), (.402, .440), (.388, .470), (.388, .500), (.404, .538), (.440, .568), (.476, .582)]]
    MASK = [front_at(0, .215), front_at(.10, .222)] + side_ + [front_at(x, z) for x, z in [(.238, .660), (.16, .624), (.065, .606), (0, .602)]]
    HEM = [front_at(0, .205), front_at(.10, .215), front_at(.200, .310), front_at(.10, .272), front_at(0, .258)]
    CHIN = [front_at(x, z) for x, z in [(0, .500), (.11, .504), (.225, .540), (.12, .466), (0, .452)]]
    spotted = [seen(*q) for q in [(.622, .738, .052), (.597, .690, .019), (.680, .684, .024), (.366, .600, .038), (.142, .510, .030),
                                  (.212, .508, .031), (.308, .225, .037), (.355, .178, .021)]]
    spotted += [(-x, y, z, r) for x, y, z, r in spotted[3:4] + spotted[6:]]   # 另一边的腮帮、前腿
    rays = [((0, .06, .50), (.21, .17, .20), .046), ((0, .20, .42), (.30, .0, .15), .031), ((0, .20, .42), (.20, .26, .17), .027),
            ((0, .20, .42), (-.045, .28, .24), .050), ((0, .20, .42), (.10, .34, .07), .028), ((0, -.10, .72), (-.22, .20, .40), .026),
            ((.288, .385, .30), (1, .35, .15), .034)]
    centers, dirs, radii = zip(*rays)
    hits, _, valid = c.surface(np.array(centers), np.array(dirs))
    if not np.all(valid):
        raise ValueError('斑点没有落到皮肤上')
    dots = spotted + [(*p, r) for p, r in zip(hits, radii)]
    # 右背的大斑：贴着身子的一颗长圆，顺着背往下斜（几颗圆叠起来，从侧面看会成一团）
    OC = np.array(seen(.224, .590, 0)[:3]); ON = unit(c.grad(OC[None].astype(F32))[0])
    OU = np.array([0, .90, -.42]); OU = unit(OU - ON * (OU @ ON)); OV = np.cross(ON, OU)

    def long_spot(ctx, c0):
        q = ctx.pos - OC
        d = np.sqrt((q @ OU / .074) ** 2 + (q @ OV / .047) ** 2) - 1
        t = (aa_mask((d * .045).astype(F32), .003) * (np.abs(q @ ON) < .09))[:, None]
        return c0 * (1 - t) + rgb(RED) * t
    shade = gradient(DEEP, axis=(0, 0, -1), lo=-.27, hi=-.06, alpha=.75)          # 越往下越深；脚掌用的是同一道，脚踝上没有色阶
    skin = Skin(GREEN, shade,
                under,
                wrap(CREAM, MASK, off(.011)),
                wrap(SHADE, HEM, off(.011)),
                wrap(SHADE, CHIN),                                                # 下巴底下一弯影子
                spots(RED, dots, both=False), long_spot,
                *[strokes('#5c8a38', [[(s * .290, -.185, .840), (s * .362, -.118, .735), (s * .372, -.108, .640), (s * .320, -.210, .535)]], w=.009, alpha=.8,
                          dir=(s, .25, 0), depth=.10, both=False) for s in (-1, 1)])      # 头和背的交界：从眼包后面弯到肩膀
    body = m.add(c.build('body', skin, tris=2250, face=False))

    # 下巴和肚皮底下的法线别太朝下（会照出发蓝的影子；影子已经画好了）
    up_ = body.v[:, 2] > .42
    k = np.where(up_, 1 - smoothstep(-.02, .12, body.v[:, 1]), 1 - smoothstep(.25, .45, body.v[:, 1]))
    k = (k * (1 - smoothstep(.66, .72, body.v[:, 2])))[:, None]
    n = body.n.copy(); n[:, 2] = np.maximum(n[:, 2], np.where(body.v[:, 2] > .42, -.02, -.14))
    body.n = unit(body.n * (1 - k) + unit(n) * k)

    # 脚掌：三个分得开的圆脚趾，趾缝是真的凹下去的；颜色跟着腿走，趾肚上亮一点
    for bone, x, y, yaw in [('leg.fl', .290, -.210, .14), ('leg.bl', .332, .340, .26)]:
        foot = Clay(k=.016)
        foot.ell((x, y + .022, .060), (.090, .086, .058), bone=bone)
        pads = []
        for i in (-1, 0, 1):
            a = yaw + i * .74
            end = (x + .118 * np.sin(a), y - .118 * np.cos(a), .046)
            foot.tube([(x, y, .05), end], r=[.040, .034], bone=bone, k=.004)
            foot.ell(end, (.046, .054, .046), rot=(0, 0, math.degrees(a)), bone=bone, k=.002)
            pads.append((end[0] + .010 * np.sin(a), end[1] - .010 * np.cos(a), .062, .034))
        ft = foot.build('foot.' + bone[-2:], Skin(GREEN, shade, spots(GREEN, pads, both=False, soft=.008)),
                         tris=300, face=False, sym=False, voxel=.0065)
        ft.uv = None
        m.add(melt(ft, body, .05), both=True)                                # 脚背接着腿的弧度，脚踝上没有一道亮边

    # 脸
    face(m, body, style='bead', at=(0, -.42, .812), gap=.196, size=(.148, .164), iris='#6b4a26', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=GREEN)
    sclera_eyes(m, '#5c3a1c', pupil='#35170a', rim=INK, sclera='#f6f5e2', frac=.74, inward=.15, up=-.07, fill=(.79, .81), lift=.0004)
    m.add(face_draw(body, (0, -.51, .652), [
        ('line', [(-.272, .045), (-.238, .010), (-.16, -.026), (-.065, -.044), (0, -.048), (.065, -.044), (.16, -.026),
                  (.238, .010), (.272, .045)], .0112, INK),
        ('line', [(-.290, .036), (-.268, .052), (-.248, .050)], .0085, INK),
        ('line', [(.290, .036), (.268, .052), (.248, .050)], .0085, INK),
        ('line', [(-.046, .040), (-.032, .033), (-.027, .022)], .0075, INK),
        ('line', [(.046, .040), (.032, .033), (.027, .022)], .0075, INK)], offset=.0042, n=12))

    # 鼓眼和嘴角曲率大，贴片最外圈透明边沿着法线收回到皮肤，斜后方看不到内侧。
    for part in m.parts:
        if part.name in ('eye.L', 'eye.R', 'mouth'):
            uv = part.img_uv * 2 - 1
            if part.name == 'mouth':
                rim = np.abs(uv[:, 0]) > .99
            else:
                rim = np.linalg.norm(uv, axis=1) > .99
            part.v[rim] -= .0046 * part.n[rim]

    # 头顶的红叶：一根绿叶柄往上弯，叶子往一边飘
    m.bone('ear.L', 'head', (0, -.215, .90), (-.07, -.15, 1.15))
    from kit.parts import _tube_mesh, _wrap_part
    stem = _tube_mesh([(0, -.215, .895), (.020, -.226, .965), (.028, -.226, 1.030), (.006, -.206, 1.072)],
                      [.022, .018, .015, .010], segs=7, samples=7, round_cap=0)
    m.add(_wrap_part('stem', *stem, Skin(STEM), bone='ear.L'))
    # 叶子照原画量的轮廓（占身高的比例；根 (.575, .835) → 尖 (.340, .985)）
    U = 1.2; A, B = np.array([-.843, .538]), np.array([.538, .843])
    on = lambda pts: [(float((np.array(q[:2]) - (.575, .835)) @ B) * U, float((np.array(q[:2]) - (.575, .835)) @ A) * U) + tuple(q[2:]) for q in pts]
    lf = Puff(on([(.580, .832, 1), (.592, .880), (.577, .930), (.532, .970), (.462, .990), (.395, .990), (.340, .986, 1), (.384, .945),
                  (.410, .885), (.455, .850), (.515, .837)]),
              at=(.028, -.224, 1.030), dir=(-.682, .496, .538), face=(-.60, -.80, .12), thick=.040, rim=.011, cup=.10, bend=-10, size=1.)
    RIB = [(.572, .842), (.558, .885), (.520, .925), (.465, .955), (.405, .975)]
    sk = Skin('#dc3f2c', lf.fill('#b5392a', on([(.60, .82), (.60, .86), (.54, .865), (.47, .875), (.43, .905), (.40, .94), (.37, .95), (.40, .85), (.50, .82)]), soft=.004, alpha=.8),
              lf.fill('#ea8a35', on([(.405, .980), (.455, .968), (.505, .945), (.545, .915), (.553, .955), (.515, .982), (.455, .995)]), soft=.006),
              lf.fill('#d9822e', on([(.500, .925), (.545, .890), (.535, .862), (.495, .868), (.470, .895)]), soft=.010, alpha=.85),
              lf.edge('#ff8f66', .010, alpha=.8),
              lf.line(INK, on(RIB), .0072), lf.line(STEM, on(RIB[:3]), .0085),
              lf.line(INK, on([(.548, .895), (.557, .925), (.548, .955)]), .0045), lf.line(INK, on([(.505, .935), (.507, .955), (.490, .972)]), .0045),
              lf.line(INK, on([(.525, .885), (.490, .893), (.455, .890)]), .0048), lf.line(INK, on([(.480, .945), (.450, .940), (.420, .943)]), .0045))
    # 叶尖的曲率变化很快，把相邻面的方向也计入叶缘圆角的法线。
    leaf = lf.part('leaf', sk, bone='ear.L', tris=260)
    tri = np.asarray(leaf.f, int)
    p0, p1, p2 = leaf.v[tri].transpose(1, 0, 2)
    normals = unit(np.cross(p1 - p0, p2 - p0))
    for j in range(3):
        np.add.at(leaf.n, tri[:, j], normals*.32)
    leaf.n = unit(leaf.n)
    m.add(flat_decal(leaf, lf, res=112))
    for part in m.parts:
        if part.name == 'stem':
            strip_decal(part)
        if part.name.startswith('foot'):
            part.dense = .65
    split_legs(m, body, c)
    # 落地前后的脚尖逐帧对齐，保留原有的腾空和前冲。
    def support(cw):
        if cw.name in ('attack', 'happy'):
            cw._exact_bones.update(cw.info.legs)
            cw._exact_bones.add('root')
            up = np.array(cw.info.local_vec('root', (0., 0., .0038 if cw.name == 'attack' else .0026)))
            for f in range(1, cw.span + 2):
                slot = cw._slot('root', f)
                slot['l'] = tuple(np.array(slot['l']) + up)
    clip_tweak(m, support)
    return clip_tweak(frog_moves(m), clearance)
