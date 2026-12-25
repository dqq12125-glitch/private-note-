# 四叶冠：幸运叶长大了。头顶一圈四叶草冠，肩上披着一层尖叶斗篷，胸口一颗黄星星，身后一大片锯齿叶尾巴，褐色三趾脚
from kit import *

GREEN, DEEP, DARK, CREAM, SHADE = '#74b062', '#548f52', '#3f7445', '#f1f5de', '#c6c3a4'
LEAF, VEIN, EDGE, INK, YELLOW = '#79b365', '#356a3a', '#addb86', '#1d3320', '#ffd45e'
FOOT, FOOT_D = '#a48a5c', '#6d5838'

# 脸上的奶白色（一半，从下往上）：下巴 → 腮帮 → 眼睛外圈 → 眉头往下尖，中间一道绿色直到鼻子
MASK = [(0, .572), (.095, .585), (.165, .628), (.205, .690), (.175, .722), (.200, .765), (.192, .818), (.150, .848),
        (.095, .835), (.050, .795), (.022, .736, 1), (0, .745)]
BELLY = [(0, .150), (.11, .172), (.172, .25), (.185, .40), (.165, .52), (.11, .575), (0, .590)]


def dots(p, pts):
    """叶面上的小黄点：pts = [(x, y, r)]"""
    a = np.linspace(0, 2 * np.pi, 9)[:-1]
    return [p.fill(YELLOW, [(x + r * np.cos(t), y + r * 1.3 * np.sin(t)) for t in a]) for x, y, r in pts]


def blade(m, name, at, d, face, length, width, bone='body', tris=120, both=False, spots_=(), col=LEAF, bend=-14, cup=.05,
          thick=.04):
    """一片尖叶：根在 at，往 d 长，主脉一条、侧脉两对"""
    w, L = width / 2, length
    p = Puff([(0, -.02, 1), (w * .72, L * .12), (w, L * .36), (w * .74, L * .66), (0, L, 1), (-w * .74, L * .66),
              (-w, L * .36), (-w * .72, L * .12)], at=at, dir=d, face=face, thick=thick, rim=.01, bend=bend, cup=cup)
    sk = Skin(col, p.edge(EDGE, .010, alpha=.8), p.line(VEIN, [(0, 0), (.004, L * .45), (0, L * .84)], .0075),
              p.line(VEIN, [(.002, L * .22), (w * .45, L * .40), (w * .62, L * .54)], .0048),
              p.line(VEIN, [(0, L * .36), (-w * .45, L * .53), (-w * .58, L * .66)], .0048), *dots(p, spots_))
    part = flat_decal(p.part(name, sk, bone=bone, tris=int(tris * .66)), p, res=72)          # 整片一张图（碎岛太多装箱要跑很久）
    m.add(part, both=both)
    return part


def clover(m, name, at, face, R, col=LEAF, turn=45, kind=1):
    """一朵四叶草：四瓣宽宽的心形挨着长，每瓣中间鼓、边上薄（两面一样，从侧面看是一片薄叶）；turn=45 就是斜着的 X。
    kind：2 = 正面看得最多的（瓣边 10 个点）、1 = 两侧和后面的（8 个点）、0 = 垫在后面的深色那排（4 个点）"""
    arc = {2: [(-45, .20), (-38, .60), (-33, .84), (-22, .99), (-9, .99), (0, .90), (9, .99), (22, .99), (33, .84), (38, .60)],
           1: [(-45, .22), (-37, .64), (-29, .92), (-13, 1.0), (0, .90), (13, 1.0), (29, .92), (37, .64)],
           0: [(-45, .74), (-26, .98), (0, .94), (26, .98)]}[kind]
    n = unit(np.asarray(face, float))
    up = unit(np.array([0, 0, 1.]) - n * n[2])
    xy = lambda deg, rr: (R * rr * np.cos(np.radians(deg)), R * rr * np.sin(np.radians(deg)))
    pts = [xy(90 * j + turn + off, rr) + (1,) for j in range(4) for off, rr in arc]
    p = Puff(pts, at=at, dir=up, face=n, thick=R * .2, rim=.009)
    k, count = len(arc), len(pts)
    verts, normals = [p.at(0, 0, R * .03), p.at(0, 0, -R * .10)], [n, -n]
    for j in range(4):                                                       # 每瓣中间鼓起来的那一点（正、背）
        x, y = xy(90 * j + turn, .60)
        verts += [p.at(x, y, R * .13)]; normals += [n]
    first = len(verts)
    for j, (x, y, _) in enumerate(pts):
        dx, dy = np.subtract(pts[(j + 1) % count][:2], pts[j - 1][:2])       # 沿着边走的方向，往外转 90 度就是边的法线
        verts.append(p.at(x, y, 0)); normals.append(unit(unit(p.M[:, 0] * dy - p.M[:, 1] * dx) + n * .12))
    if kind == 0:
        m.add(flat_decal(Part(name, verts[:1] + verts[first:] + verts[1:2] + verts[first:],
                              [[0, 1 + i, 1 + (i + 1) % count] for i in range(count)] + [[count + 1, count + 2 + (i + 1) % count, count + 2 + i] for i in range(count)],
                              skin=Skin(col, p.fill(VEIN, [xy(t, .5)[:2] for t in range(0, 360, 45)], soft=.02, alpha=.5), p.edge('#569257', .007, alpha=.7)),
                              bone='ear.L', n=[n] * (count + 1) + [unit(up * .7 - n * .7)] * (count + 1)), p, res=48))      # 冠里那面的法线往上翻一点：斜着看不会被边光照成一条灰板
        return
    faces = []
    for j in range(4):
        a0 = first + j * k; b0 = first + (j * k + k) % count
        faces += [[0, a0, 2 + j], [0, 2 + j, b0]]
        for i in range(k):
            a, b = a0 + i, first + (j * k + i + 1) % count
            faces += [[2 + j, a, b], [1, b, a]]
    sk = Skin(col, p.fill(DEEP if kind else VEIN, [xy(t, .34)[:2] for t in range(0, 360, 45)], soft=.012, alpha=.45),
              p.edge(EDGE if kind else '#64a25d', .011 if kind else .008, alpha=.9 if kind else .6),
              *[p.line(DARK, [(0, 0), xy(90 * j + turn + 45, .40)], .006, taper=False) for j in range(4)],
              *([p.line(VEIN, [xy(90 * j + turn, .04), xy(90 * j + turn, .60)], .0062) for j in range(4)] if kind else []))
    m.add(flat_decal(Part(name, verts, faces, skin=sk, bone='ear.L', n=normals), p, res=84 if kind else 48))


def calm_eye(side=1, iris='#4f8a4c', pupil=INK, size=128, aa=4):
    """沉稳的杏眼：上沿差不多是平的，靠鼻子那个角斜着收下去，外眼角带一点点睫毛；瞳孔下面一弯绿，靠鼻子那边一颗竖着的高光"""
    from kit.face import VectorCanvas, _brighten
    cv = VectorCanvas(size, size, aa=aa)
    s, r = (1. if side >= 0 else -1.), .87
    eye = cv.sd_ellipse(0., 0., r, r)
    eye = cv.sub(eye, -cv.sd_halfplane(0., .70, -s * .07, 1.), k=.05)        # 上眼皮：几乎平的一刀
    eye = cv.sub(eye, -cv.sd_halfplane(-s * .50, .42, -s * .66, .75), k=.10)  # 靠鼻子的上角：斜着收
    cv.fill(eye, rgb(pupil))
    cv.push_clip(eye)
    cv.fill(cv.sd_ellipse(s * .06, -.50, .56, .30), rgb(iris))
    cv.fill(cv.sd_ellipse(s * .06, -.58, .34, .14), _brighten(rgb(iris), .30), alpha=.75, soft=.05)
    cv.fill(cv.sd_ellipse(-s * .24, .20, .19, .28), '#ffffff')
    cv.fill(cv.sd_ellipse(s * .34, -.06, .09, .08), '#ffffff', alpha=.9)
    cv.pop_clip()
    cv.stroke_curve([(-s * .05, .64), (s * .45, .66), (s * .96, .50)], pupil, w0=.08, w1=.17, taper=.35, samples=16)
    return cv.render()


def clearance(cw):
    # 先校正单脚，再给骨骼插值和坐标量化留出余量。按每秒 120 次采样的最低点确定。
    from kit.motion import _plant
    if cw.name != 'faint':
        _plant(cw)
    margin = {'walk': .0015, 'run': .0031, 'attack': .002, 'happy': .0011, 'faint': .0014}
    dz = margin.get(cw.name, .0004)
    if dz:
        up = np.asarray(cw.info.local_vec('root', (0, 0, dz)))
        for f in range(1, cw.span + 2):
            rec = cw._slot('root', f)
            rec['l'] = tuple(np.asarray(rec['l']) + up)


def build():
    m = Mon('clovercrown', gait='biped', plant=False, habit='look', ear_soft=.35, tail_wag=.55, heaviness=1.1,
            attack_style='swipe', arms_wide=True)
    HY = -.055                                                               # 头往前探多少
    m.bone('body', None, (0, .01, .16), (0, 0, .56))
    m.bone('head', 'body', (0, -.03, .58), (0, HY, .88))
    m.bone('ear.L', 'head', (0, HY, .872), (0, HY - .06, 1.0))
    arm_a = [(.180, -.045, .515), (.258, -.130, .455), (.236, -.226, .408), (.155, -.275, .380)]
    arm_b = [(.205, -.015, .365), (.288, -.098, .325), (.258, -.196, .292), (.172, -.255, .275)]
    m.bone('arm.L', 'body', arm_a[0], arm_a[3], both=True)
    m.bone('arm.ml', 'body', arm_b[0], arm_b[3], both=True)
    m.bone('leg.L', None, (.168, .045, .22), (.180, .060, 0), both=True)
    m.bone('tail1', 'body', (0, .18, .20), (.20, .455, .20))
    m.bone('tail2', 'tail1', (.20, .455, .20), (.49, .66, .71))

    c = Clay(k=.045)
    c.bean([(.108, 0, 0, .01), (.24, .266, .242, .012), (.36, .266, .240, .006), (.48, .226, .212, -.006), (.58, .180, .170, -.030),
            (.68, .17, .17, -.045), (.78, 0, 0, HY)], bones=['body', 'head'], name='torso')
    c.ell((0, HY, .745), (.246, .214, .132), bone='head', name='head')
    c.ell((0, HY - .075, .688), (.246, .177, .101), bone='head', k=.045, name='cheeks')
    c.ell((0, HY - .180, .715), (.085, .06, .055), bone='head', k=.035, name='muzzle')
    c.ell((.170, .022, .205), (.126, .136, .130), bone='leg.L', k=.03, crease=.25, both=True, name='leg.L')
    front = [c.prim_id(n) for n in ('torso', 'head', 'cheeks', 'muzzle')]
    rays = [((1, -.22, 0), .245, .020), ((1, -.30, 0), .190, .017), ((1, .25, 0), .27, .014)]
    pts, _, _ = c.surface(np.array([(.15, 0, z) for d, z, r in rays]), np.array([d for d, z, r in rays]))
    ys = [(*p, r) for p, (_, _, r) in zip(pts, rays)]
    gold = [(0, HY - .185, .826, .019), (.050, HY - .178, .815, .013), (-.050, HY - .178, .815, .013)]      # 额头三点金斑
    skin = Skin(GREEN, gradient(DEEP, axis=(0, 0, -1), lo=-.36, hi=-.10),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.02, prim=front),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(BELLY, sym=True), depth=.02, prim=front),
                patch(SHADE, shape='front', c=(0, 0, 0), depth=.02, prim=front,
                      poly=smooth_poly([(0, .575), (.07, .582), (.13, .605), (.155, .585, 1), (.08, .540), (0, .532)], sym=True)),
                patch(SHADE, shape='front', c=(0, 0, 0), depth=.02, prim=front, back_cut=.45,
                      poly=smooth_poly([(0, .15), (.11, .172, 1), (.075, .21), (0, .225)], sym=True)),
                star(YELLOW, at=(0, -.23, .478), size=.092, prim=front),
                spots(YELLOW, gold, stretch=(.8, 2, 1.35), both=False),
                spots(YELLOW, ys, stretch=(1, 1, 1.4)))
    body = m.add(c.build('body', skin, tris=1040, face=False))
    # 腮帮底下的法线别朝下（朝下会照出一片发蓝的影子；影子已经画在脖子上了）
    low = (1 - smoothstep(.22, .32, body.v[:, 2]))[:, None]
    n = body.n.copy(); n[:, 2] = np.maximum(n[:, 2], -.30)
    body.n = unit(body.n * (1 - low) + unit(n) * low)
    k = (smoothstep(.50, .60, body.v[:, 2]) * (1 - smoothstep(.72, .78, body.v[:, 2])))[:, None]
    n = body.n.copy(); n[:, 2] = np.maximum(n[:, 2], .02)
    body.n = unit(body.n * (1 - k) + unit(n) * k)

    # 两对叶子手：肩上厚、往肚子上收，尖上两个小叶尖；整只跟一根骨头（手抬得高，根部掺身子的权重会拧成一根黑刺）
    for bone, pts, r in (('arm.L', arm_a, [.052, .074, .062, .038]), ('arm.ml', arm_b, [.050, .076, .062, .037])):
        tip_ = np.array(pts[3])

        def tips(cc, tip_=tip_, bone=bone):
            cc.cone(tuple(tip_ + (-.008, 0, .010)), tuple(tip_ + (-.066, -.014, .004)), .026, .005, bone=bone, k=.010)
            cc.cone(tuple(tip_ + (0, 0, -.012)), tuple(tip_ + (-.046, -.014, -.046)), .026, .005, bone=bone, k=.010)
        p = limb(body, pts, r=r, bone=bone, name=bone, tris=132, more=tips, voxel=.008, until=.36,
                 skin=Skin(GREEN, gradient(DEEP, by='u', lo=.5, hi=.96, alpha=.44)))
        m.add(p, both=True)

    # 褐色三趾脚
    m.add(bird_foot((.180, .052, 0), size=.155, r=.031, leg=.07, leg_r=.040, knee=(.174, .055, .14), toes=3, spread=44,
                    back=False, yaw=10, skin=Skin(FOOT, gradient(FOOT_D, axis=(0, -1, 0), lo=.06, hi=.12, alpha=.48)), bone='leg.L', tris=122, island=True, name='foot.L'), both=True)

    # 肩上两片大叶搭在上手的肩膀上（外半片跟着手走，抬手不会戳穿），上面一片小叶往外翘
    pt = blade(m, 'mantle.L', (.112, -.128, .622), (.95, -.20, -.28), (.25, -.72, .66), .285, .150, tris=140, both=False,
               spots_=[(.012, .14, .013), (-.022, .19, .009)], col=GREEN, thick=.030)
    k = smoothstep(.08, .62, pt.uv[:, 0]) * .88
    pt.w, pt.bone = {'arm.L': k, 'body': 1 - k}, None
    m.add(pt.mirrored())
    blade(m, 'collar.L', (.155, .010, .645), (1, .24, .32), (.10, -.80, .60), .215, .110, tris=84, both=True,
          spots_=[(0, .11, .011)], col=GREEN, thick=.026)
    # 背上一层叶子斗篷：正中和两边几片盖住背，再往左右各甩开两片长的，从正面也看得见
    blade(m, 'cape_c', (0, .155, .60), (0, .55, -1), (0, 1, .35), .34, .21, tris=126, spots_=[(.045, .17, .012), (-.05, .12, .009)], col=GREEN, cup=-.1, thick=.032)
    blade(m, 'cape_a.L', (.12, .115, .590), (.34, .43, -1), (.55, 1, .25), .36, .19, tris=120, both=True,
          spots_=[(.02, .20, .011)], cup=-.14, thick=.032)
    blade(m, 'cape_b.L', (.170, .085, .590), (1, .0, -.78), (.35, 1, .42), .440, .225, tris=126, both=True,
          spots_=[(-.01, .20, .012)], col=LEAF, cup=-.10, thick=.032)
    blade(m, 'cape_e.L', (.155, .120, .455), (1, .0, -.84), (.40, 1, .45), .385, .195, tris=100, both=True, col=DEEP, cup=-.10, thick=.032)
    blade(m, 'cape_d.L', (.07, .18, .46), (.20, .30, -1), (.2, 1, .3), .28, .16, tris=88, both=True, col=DEEP, cup=-.1, thick=.032)

    # 尾巴：从斗篷底下伸出来往上翘，尖上一大片锯齿叶
    m.add(limb(body, [(0, .16, .195), (.095, .32, .160), (.240, .48, .180), (.380, .604, .282)], r=[.110, .084, .060, .032],
               bones=['tail1', 'tail2'], skin=Skin(GREEN, gradient(DEEP, axis=(0, 0, -1), lo=-.36, hi=-.10)), tris=112, name='tail', reach=.06, until=.40))
    # 高高的一片裂叶（轮廓照原画量的，占身高的比例；根 (.735, .26) → 尖 (.885, .655)）：左上、右中、右下各一个豁口
    U = 1.188; A, B = np.array([.3555, .9347]), np.array([.9347, -.3555])
    on = lambda pts: [(float((np.array(q[:2]) - (.735, .26)) @ B) * U, float((np.array(q[:2]) - (.735, .26)) @ A) * U) + tuple(q[2:]) for q in pts]
    lf = Puff(on([(.728, .240, 1), (.775, .246), (.812, .264), (.846, .300, 1), (.798, .304, 1), (.862, .352), (.898, .425), (.906, .506, 1), (.852, .474, 1),
                  (.868, .540), (.866, .600), (.886, .655, 1), (.826, .645), (.768, .610), (.728, .560), (.709, .512, 1), (.686, .560, 1),
                  (.660, .520), (.652, .460), (.664, .395), (.692, .325), (.716, .270)]),
              at=(.388, .612, .270), dir=(.322, .149, .935), face=(.56, -.83, 0), thick=.045, rim=.012, cup=.09, size=1.07)
    sk = Skin(LEAF, lf.along(DEEP, 0, .18, alpha=.5),
              lf.fill(DEEP, on([(.742, .23), (.80, .25), (.86, .30), (.80, .325), (.87, .37), (.915, .43), (.915, .50, 1), (.874, .43), (.82, .355), (.755, .305)]), soft=.004, alpha=.6),
              lf.edge(EDGE, .012, alpha=.85),
              lf.line(VEIN, on([(.733, .25), (.745, .34), (.762, .44), (.795, .53), (.840, .61)]), .0090),
              lf.line(VEIN, on([(.748, .345), (.790, .385), (.850, .410)]), .006), lf.line(VEIN, on([(.758, .42), (.805, .455), (.850, .455)]), .0045),
              lf.line(VEIN, on([(.742, .325), (.712, .385), (.682, .420)]), .006), lf.line(VEIN, on([(.755, .42), (.735, .470), (.736, .520)]), .006),
              lf.line(VEIN, on([(.735, .27), (.775, .285), (.820, .290)]), .005),
              *dots(lf, on([(.747, .550)]) and [q + (r,) for q, r in zip(on([(.747, .550), (.828, .545), (.845, .445), (.782, .280)]), (.013, .015, .017, .015))]))
    m.add(flat_decal(lf.part('leaf_tail', sk, bone='tail2', tris=236), lf, res=128))

    # 冠：一圈往外敞开的绿箍（高脚杯那样），上沿在每朵四叶草底下升成一个尖、两朵之间兜成弧；中间是空的，看得到里面的暗绿
    band = lathe_part('band', None, [(.80, 0), (.846, .186), (.878, .214), (.902, .245), (.886, .206), (.882, 0)], segs=28, bone='ear.L')
    x, y, z = band.v.T
    rr = np.hypot(x, y); th = np.arctan2(x, -y) * 7
    pk = (1 - np.abs((th + np.pi) % (2 * np.pi) - np.pi) / np.pi) ** 1.9
    top = (rr > .219) * 1.
    z += top * pk * .066
    x *= 1 + top * pk * .10; y *= 1 + top * pk * .10
    y[:] = .87 * y + HY

    def band_paint(ctx, col):
        P = ctx.pos; q = np.stack([P[:, 0], (P[:, 1] - HY) / .87], 1)
        out = np.sum(q * ctx.nrm[:, :2], 1) / np.maximum(np.linalg.norm(q, axis=1), 1e-6)
        col = col * 1.; k = smoothstep(-.02, .14, P[:, 1] - HY)[:, None] * .75                     # 额头那边和脸一样绿，两侧往后深下去
        col = col * (1 - k) + rgb(DEEP) * k
        t = np.arctan2(q[:, 0], -q[:, 1]) * 7
        lip = .902 + (1 - np.abs((t + np.pi) % (2 * np.pi) - np.pi) / np.pi) ** 1.9 * .066         # 上沿的一道浅边
        k = (1 - smoothstep(.007, .012, lip - P[:, 2]))[:, None] * .9
        col = col * (1 - k) + rgb(EDGE) * k
        k = (1 - smoothstep(-.10, .12, out))[:, None]                        # 冠里面
        k = np.maximum(k, ((1 - smoothstep(.200, .222, np.linalg.norm(q, axis=1))) * (P[:, 2] > .876))[:, None])      # 冠底
        return col * (1 - k) + rgb(DARK) * k
    band.skin = Skin(GREEN, band_paint)
    band.n = None
    m.add(band)
    for j in range(7):
        a = j * 2 * np.pi / 7
        u, v = np.sin(a), -np.cos(a)
        size = [.134, .131, .125, .120, .120, .125, .131][j]
        h = [1.048, 1.012, .998, 1.004, 1.004, .998, 1.012][j]
        O_ = 1 if j not in (2, 5) else .945                                   # 两侧那两朵往里收一点，贴着后面那排，不悬空
        clover(m, 'clover_c' + str(j), (.310 * u * O_, .270 * v * O_ + HY, h), (u, v, -.25), size, col=GREEN if j in (0, 1, 6) else LEAF,
               turn=45 + [0, -9, 6, -5, 5, -6, 9][j], kind=2 if j in (0, 1, 6) else 1)
        a += np.pi / 7                                                       # 两朵中间垫一朵深色的
        u, v = np.sin(a), -np.cos(a)
        clover(m, 'clover_d' + str(j), (.240 * u, .210 * v + HY, 1.006), (u, v, -.25), .116, col=DARK, turn=45, kind=0)

    # 脸：眯着一点的杏眼、褐色小鼻头、波浪嘴
    face(m, body, style='bead', at=(0, HY - .22, .766), size=(.106, .088), gap=.104, iris='#4f8a4c', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=CREAM)
    eyes_paint(m, painter=calm_eye)
    m.add(face_draw(body, (0, HY - .26, .712), [
        ('line', [(0, .004), (0, -.012)], .006, INK),
        ('line', [(-.080, .004), (-.058, -.020), (-.030, -.022), (0, -.010), (.030, -.026), (.056, -.018), (.074, .006)], .0095, INK),
        ('line', [(.064, .014), (.082, .000)], .0075, INK)]))
    m.add(face_draw(body, (0, HY - .26, .712), [('fill', [(-.030, .028), (0, .034), (.030, .028), (0, .002)], FOOT_D)], name='nose', offset=.0060))      # 鼻头单独一张，抬高一点，不让脸上的尖点顶穿
    for part in m.parts:                                  # 贴图整块的叶子占得多，身子和眼睛要多给一点清晰度
        if part.name == 'body':
            part.dense = 1.8
        elif part.name.startswith('eye'):
            part.dense = 2.8
        elif part.name in ('mouth', 'nose'):
            part.dense = 2.4
        elif part.name.startswith('arm'):
            strip_decal(part)
    # 受击时先翘起叶柄，避免叶尖跟着腰身往下扎。脚掌的位移逐帧保留。
    def landing(cw):
        if cw.name == 'hit':
            for f in range(1, cw.span + 2):
                k = np.interp(f, [1, 4, 10, cw.span+1], [0, 1, .38, 0])
                cw.set(f, 'tail1', rot=[((1, 0, 0), .32*k)])
        if cw.name in ('happy', 'cast'):                                     # 手少抬一点，肩上的叶子不会被顶穿
            from mathutils import Quaternion
            for b, k in (('arm.L', .62), ('arm.R', .62), ('arm.ml', .8), ('arm.mr', .8)):
                for rec in cw._data.get(b, {}).values():
                    q = Quaternion().slerp(Quaternion(rec['q']), k)
                    rec['q'] = (q.w, q.x, q.y, q.z)
        if cw.name in ('walk', 'run', 'happy', 'attack', 'hit'):
            cw._exact_bones.update(cw.info.legs)
            cw._exact_bones.add('root')
            up = np.array(cw.info.local_vec('root', (0., 0., .003 if cw.name in ('attack','happy') else .001)))
            for f in range(1, cw.span + 2):
                slot = cw._slot('root', f)
                slot['l'] = tuple(np.array(slot['l']) + up)
    clip_tweak(m, landing)
    clip_tweak(m, clearance)
    return tex_dense(m, {'foot*': .6})
