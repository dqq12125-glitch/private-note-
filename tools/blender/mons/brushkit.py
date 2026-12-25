# 画笔仔：大脑袋的小白猫，桃红的耳朵和斑点，大眼睛、吐着小舌头；身后一把蘸了颜料的大毛笔尾巴（扎一圈米色绳、顶上一撮红缨）
from kit import *

WHITE, SHADE, PINK, DEEP, INNER = '#fbf8f6', '#d8cdd2', '#e8285c', '#b3143f', '#f68b83'
INK, IRIS, BAND = '#66161f', '#9a5426', '#e6bd86'
# 尾巴中线（从屁股往上）和每处的粗细：根细、马上立起来，中间鼓成一只竖着的蛋，尖上收进绳圈
TAIL = [(0, .385, .36), (0, .55, .375), (.018, .690, .47), (.036, .735, .605), (.056, .748, .745), (.074, .750, .845), (.084, .752, .885)]
TR = [.070, .160, .226, .240, .206, .112, .046]
KNOT = (.089, .754, .930)


def paint_line(ctx, col):
    """笔肚上半截蘸了颜料：分界是一圈长长短短的尖齿（绕尾巴一圈，没有接缝）"""
    x, y, z = ctx.pos.T
    a = np.arctan2(x - .045, y - .740)
    tooth = lambda n, ph: 1 - np.abs(((a * n / (2 * np.pi) + ph) % 1.0) * 2 - 1)     # 尖齿 0..1
    edge = .752 - .130 * tooth(9, .13) ** 1.7 - .035 * tooth(5, .5) ** 2 - .13 * np.exp(-(((a - .84 + np.pi) % (2 * np.pi) - np.pi) / .42) ** 2)
    t = aa_mask(edge - z, .004)[:, None]
    col = col * (1 - t) + rgb(PINK) * t
    low = .440 + .075 * tooth(7, .30) ** 1.6 + .030 * tooth(4, .1)              # 根上一圈浅灰的毛影，也是尖齿
    g = aa_mask(z - low, .006)[:, None] * .60 * (1 - t)
    col = col * (1 - g) + rgb(SHADE) * g
    d = aa_mask(edge + .135 - z, .004)[:, None]                 # 顶上更深一层
    return col * (1 - d * .55) + rgb(DEEP) * d * .55


def clearance(cw):
    # 先校正单脚，再给骨骼插值和坐标量化留出余量。按每秒 120 次采样的最低点确定。
    from kit.motion import _plant
    if cw.name != 'faint':
        _plant(cw)
    margin = {'walk': .0026, 'run': .0018, 'attack': .0026, 'happy': .0018, 'faint': 0.}
    dz = margin.get(cw.name, .0004)
    if dz:
        up = np.asarray(cw.info.local_vec('root', (0, 0, dz)))
        for f in range(1, cw.span + 2):
            rec = cw._slot('root', f)
            rec['l'] = tuple(np.asarray(rec['l']) + up)


def build():
    m = Mon('brushkit', gait='quad', plant=False, ear_soft=.55, tail_wag=.92, habit='tail_wag', energy=1., idle_sec=2.4)
    quad_rig(m, hip=(0, .285, .36), chest=(0, -.12, .38), top=(0, -.32, .91),
             legs=(.112, -.140, .290, .28), tail=[TAIL[0], TAIL[3], KNOT])
    c = Clay(k=.048)
    c.tube([(0, .330, .350), (0, .19, .357), (0, .04, .354), (0, -.12, .36)], r=[.150, .163, .160, .166],
           ry=[.150, .156, .154, .160], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.165, .355), (.172, .165, .187), bone='spine2', name='chest')
    c.ell((.096, .285, .300), (.094, .128, .132), bone='leg.bl', both=True, k=.045, name='hip.L')
    c.tube([(0, -.17, .43), (0, -.26, .52)], r=[.128, .13], bone='spine2', name='neck')
    # 脑袋：额头收窄、两腮最宽，嘴鼻往前拱出来（侧面有鼻梁）
    c.ell((0, -.320, .672), (.256, .230, .218), bone='head', name='head')
    c.ell((.120, -.405, .603), (.146, .132, .126), bone='head', both=True, k=.045, name='cheek.L')
    c.ell((0, -.531, .587), (.112, .078, .084), bone='head', k=.032, name='muzzle')
    PR = (.079, .093, .054)
    pf = leg(c, (.112, -.150, .29), (.118, -.182, 0), r=(.085, .061), paw=PR, bone='leg.fl', name='leg.fl')
    pb = leg(c, (.114, .300, .30), (.120, .334, 0), r=(.088, .061), paw=PR, bone='leg.bl', name='leg.bl')
    # 腮帮子两边各两个扁毛尖、头顶一排三个往一边倒的毛尖：都是剪影厚片，融进脸里
    def flat(pts, at, d, f, thick, k, both=False):
        q = Puff(pts, at=at, dir=d, face=f, thick=thick, rim=.010)
        c.sdf(q.sdf, q.bbox(), bone='head', k=k, both=both)

    lock(c, [(.185, -.350, .640), (.262, -.325, .634), (.334, -.236, .656)], .078, bone='head', both=True, tip=.007, k=.045)
    lock(c, [(.180, -.350, .575), (.248, -.328, .562), (.312, -.250, .558)], .072, bone='head', both=True, tip=.007, k=.045)
    flat([(.135, -.02), (.100, .026), (.040, .040), (-.030, .084, 1), (-.020, .040, 1), (-.095, .066, 1), (-.076, .028, 1), (-.148, .036, 1),
          (-.125, -.01), (0, -.05)], (.010, -.345, .866), (0, -.12, 1), (0, -1, 0), .080, .018)

    # 耳朵
    # 根从头顶斜着落到脸侧，外缘竖直、尖在外侧，正面朝外转
    e = Puff([(-.088, .020), (-.03, -.045), (.05, -.095), (.112, -.105), (.134, 0), (.126, .12), (.092, .238, 1), (.022, .172), (-.045, .10)],
             at=(.168, -.335, .776), dir=(.13, .03, 1), face=(.45, -1, .05), thick=.045, rim=.010, cup=.10, size=.93)
    m.bone('ear.L', 'head', e.at(.01, .0), e.at(.08, .22), both=True)
    paws = [c.prim_id(n) for n in ('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')]
    # 斑点：腰背、大腿、前腿、后背都有（照原画左边多、右边少几颗，绕到背脊上）
    # 同批求交，避免每颗小斑点都单独遍历毛绺和四肢的距离场。
    def freckles(rays):
        centers, dirs, radii = zip(*rays)
        pos, _, hit = c.surface(np.array(centers), np.array(dirs))
        if not np.all(hit):
            raise ValueError('斑点没有落到皮肤上')
        return [(*q, r) for q, r in zip(pos, radii)]

    dots = freckles([((0, .07, .36), (.36, 0, 1), .062), ((0, .165, .36), (.92, 0, .74), .058), ((0, -.075, .36), (1, 0, .52), .034),
                    ((0, .02, .36), (1, 0, .30), .028), ((0, .15, .36), (1, 0, .10), .022), ((0, .29, .36), (1, 0, .34), .025),
                    ((0, .265, .36), (1, 0, -.08), .020),
                    ((0, .20, .36), (-.30, 0, 1), .044), ((0, .09, .36), (-.85, 0, .72), .050), ((0, .19, .36), (-1, 0, .28), .030),
                    ((0, -.01, .36), (-1, 0, .30), .024), ((0, .28, .36), (-1, 0, .10), .022), ((0, .29, .36), (.45, .25, 1), .026)])
    dots += freckles([((s*x, -.14, z), (0, -1, 0), r) for s in (-1, 1) for x, z, r in
                       [(.135, .245, .033), (.172, .175, .022), (.105, .155, .016), (.135, .31, .014)]])
    face_dots = freckles([((s*x, -.25, z), (0, -1, 0), r) for s in (-1, 1) for x, z, r in
                          [(.085, .819, .026), (.212, .612, .025), (.204, .564, .018), (.158, .583, .012)]])
    toe = paw_toes(pf, PR, n=3) + paw_toes(pb, PR, n=3)
    skin = Skin(WHITE,
                gradient(SHADE, axis=(0, 0, -1), lo=-.30, hi=-.06, alpha=.75),
                patch(SHADE, shape='ell', c=(0, -.33, .455), r=(.17, .17, .058), prim=[c.prim_id(n) for n in ('neck', 'chest', 'torso')]),
                spots(PINK, dots, both=False),
                spots(PINK, face_dots, both=False, stretch=(1.25, 1, .82)),
                strokes(INK, toe, w=.0058, prim=paws))
    body = m.add(c.build('body', skin, tris=2030, face=False))

    # 胸毛：一片三个尖的毛围兜，贴着胸口往下垂，侧面看尖往前翘
    bib = Puff([(.112, -.03), (.128, .050), (.104, .120, 1), (.064, .098, 1), (.012, .178, 1), (-.052, .100, 1), (-.100, .126, 1), (-.128, .050), (-.112, -.03)],
               at=(0, -.284, .440), dir=(0, -.13, -1), face=(0, -1, -.05), thick=.054, rim=.009, cup=-.075, bend=4)
    bp = flat_decal(bib.part('bib', Skin(WHITE, bib.along(SHADE, .28, .0, alpha=.9)), bone='spine2', tris=120), bib, res=40)
    bp.line = smoothstep(.10, .40, bp.uv[:, 0])
    m.add(melt(bp, body, reach=.030, until=.55))

    # 耳朵：外面桃红，里面浅粉，根上一撮白毛
    sk = Skin(PINK, e.edge(DEEP, .014),
              e.fill(INNER, [(-.030, .03), (.04, -.04), (.098, -.03), (.108, .06), (.102, .13), (.084, .198, 1), (.030, .14), (-.012, .09)], sides='front'),
              e.fill(WHITE, [(-.10, -.12), (.14, -.12), (.100, .000), (.080, .005), (.066, .075, 1), (.040, .030), (.016, .098, 1), (-.006, .055),
                             (-.040, .078, 1), (-.060, .035), (-.10, .02)], sides='front'))
    m.add(e.part('ear.L', sk, bone='ear.L', tris=170), both=True)

    # 尾巴：一整支笔毛（白根红尖），周围翘出几撮，绳圈上面一撮红缨
    brush = Skin(WHITE, gradient(SHADE, axis=(0, 0, -1), lo=-.55, hi=-.40), paint_line)

    # 尾根埋在臀部，整支笔用自己的曲面法线，防止借用臀部法线后根部翻黑。
    tail = Clay(k=.03)
    tail.tube(TAIL, r=TR, bones=['tail1', 'tail2'], name='limb')
    m.add(tail.build('tail', brush, tris=700, voxel=.012, face=False, sym=False))

    # 贴着笔肚往上翘的扁毛尖，一片片单独做，尖才利：(根高, 尖高, 绕着看往哪边, 宽, 尖伸出多少, 红的吗)
    zz = [p[2] for p in TAIL]
    cen = lambda z: np.array([np.interp(z, zz, [p[j] for p in TAIL]) for j in range(3)])

    def rad(z, a):
        # 从笔芯往外量到笔肚表面有多远（管子是斜着扫的，不等于 TR）
        s = np.linspace(.04, .45, 165)
        f = tail.eval(cen(z) + np.array([np.sin(a), np.cos(a), 0.]) * s[:, None])
        return float(s[np.where(f < 0)[0][-1]])

    for j, (z0, z1, a, w, stick) in enumerate([
            (.510, .790, 48, .170, .062), (.400, .590, 42, .140, .050), (.352, .465, 62, .120, .046),
            (.530, .700, 232, .130, .048), (.690, .860, 252, .140, .060)]):
        a = np.radians(a)
        d = np.array([np.sin(a), np.cos(a), 0.])                # 0 度 = 正后，90 度 = +X
        p0 = cen(z0) + d * (rad(z0, a) - .030)
        p1 = cen(z1) + d * (rad(z1, a) + stick)
        ln = float(np.linalg.norm(p1 - p0))
        q = Puff([(-w * .30, -.03), (0, -.055), (w * .30, -.03), (w * .50, ln * .34), (w * .20, ln * .74), (-w * .08, ln, 1), (-w * .38, ln * .48)],
                 at=tuple(p0), dir=tuple(unit(p1 - p0)), face=tuple(d), thick=.046, rim=.008, bend=8, cup=-.10)
        # 颜色和笔肚同一套（按位置算），根上的法线借笔肚的：只有尖和边看得出是一绺
        lk = flat_decal(q.part(f'lock{j}', brush, bone='tail1' if z0 < .5 else 'tail2', tris=52), q, res=36)
        lk.line = smoothstep(.12, .45, lk.uv[:, 0])             # 根上不描边，免得勾出一圈补丁
        m.add(melt(lk, tail, reach=.035, until=.75))
    band = lathe_part('band', Skin(BAND),
                      [(-.026, 0), (-.026, .056), (-.010, .068), (.012, .067), (.026, .054), (.026, 0)], segs=11, bone='tail2')
    ax = unit(np.array([.16, .04, .98]))
    z_ = np.array((0, 0, 1.))
    v = np.cross(z_, ax)
    s_, co = np.linalg.norm(v), float(z_ @ ax)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    R = np.eye(3) + K + K @ K * ((1 - co) / s_ ** 2)
    band.v = band.v @ R.T + np.array(KNOT)
    if band.n is not None:
        band.n = band.n @ R.T
    m.add(strip_decal(band))
    # 红缨：照原画描的火苗剪影，尖往左弯、两边各一条小舌头
    fl = Puff([(-.040, -.010), (-.070, .022), (-.092, .062), (-.086, .108), (-.036, .182, 1), (-.022, .136, 1), (.002, .178), (-.014, .262, 1),
               (.046, .214), (.084, .138), (.092, .084), (.112, .104, 1), (.110, .040), (.078, -.002), (.035, -.018)],
              at=tuple(np.array(KNOT) + ax * .016), dir=tuple(ax), face=(.62, -1, 0), thick=.098, rim=.012, puff_w=.062, size=1.06)
    m.add(flat_decal(fl.part('tassel', Skin(PINK, fl.along(DEEP, .02, .20, alpha=.0), fl.fill(DEEP, [(.040, -.03), (.12, -.03), (.13, .12), (.092, .112), (.080, .15), (.055, .10), (.05, .04)], alpha=.75),
                                       fl.line('#f77f97', [(-.066, .040), (-.070, .085), (-.054, .125)], .009), fl.line('#f77f97', [(.004, .190), (.010, .222), (.002, .244)], .006)),
                             bone='tail2', tris=230), fl, res=64))

    # 脸：棕色大眼睛、桃红小鼻头、翘起的嘴角吐一点舌头
    face(m, body, style='bead', at=(0, -.51, .697), size=(.130, .145), gap=.130, iris=IRIS, pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=WHITE)
    sclera_eyes(m, IRIS, pupil='#4a1d12', rim=INK, sclera='#fdfbf8', frac=.82, inward=.13, fill=(.8, .81), lift=.0009)
    m.add(face_draw(body, (0, -.58, .565), [
        ('fill', [(-0.0348, 0.0348), (0.0000, 0.0418), (0.0348, 0.0348), (0.0070, 0.0070), (-0.0070, 0.0070)], PINK),
        ('oval', (-.009, .033, .011, .004), '#ff978e'),
        ('line', [(-0.0348, 0.0348), (0.0000, 0.0418), (0.0348, 0.0348), (0.0058, 0.0058), (-0.0058, 0.0058), (-0.0348, 0.0348)], .0046, INK),
        ('line', [(0.0000, 0.0070), (0.0000, -0.0162)], .0072, INK),
        ('fill', [(0.0464, -0.0371), (0.0974, -0.0278), (0.0882, -0.0742), (0.0696, -0.0858), (0.0534, -0.0696)], '#f04a6c'),
        ('line', [(0.0487, -0.0441), (0.0545, -0.0719), (0.0708, -0.0882), (0.0893, -0.0742), (0.0974, -0.0348)], .0072, INK),
        ('line', [(-0.0766, -0.0139), (-0.0580, -0.0383), (-0.0278, -0.0383), (0.0000, -0.0174), (0.0302, -0.0406), (0.0696, -0.0383), (0.1021, -0.0232), (0.1206, -0.0046)],
         .0102, INK)], offset=.0046, n=9))
    # 落地前后的脚尖逐帧对齐，保留原有的腾空和前冲。
    def support(cw):
        if cw.name in ('idle', 'walk', 'run'):
            # 两节尾骨依次侧摆，抵消笔尖在初始姿势中向左偏的角度。
            for f in range(1, cw.span + 2):
                a = 2*np.pi*(f-1)/cw.span
                add_turn(cw, 'tail1', f, (0, 1, 0), -3 + 9*np.cos(a))
                add_turn(cw, 'tail2', f, (0, 1, 0), -3 + 8*np.cos(a-.6))
        if cw.name in ('walk', 'run', 'attack', 'happy'):
            cw._exact_bones.update(cw.info.legs)
            cw._exact_bones.add('root')
            up = np.array(cw.info.local_vec('root', (0., 0., .0021)))
            for f in range(1, cw.span + 2):
                slot = cw._slot('root', f)
                slot['l'] = tuple(np.array(slot['l']) + up)
    clip_tweak(m, support)
    clip_tweak(m, clearance)
    return tex_dense(m, {'band': .5, 'tassel': .5, 'tail': .8})
