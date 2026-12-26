# 月光画师：淡紫色的长腿大猫——大尖耳、奶白脸、红眉毛、小尖牙、红白条纹的长围巾、胸口一颗红星、
# 背脊和后腿上几道红笔触、又大又蓬的尾巴（白尾梢带红色的火苗齿）。背又长又平，孩子能骑（座位在 body 上）
from kit import *
from mons._mon34 import limit, thin_decals, unfold
from mons._re37 import fore_leg, glance, hind_leg, quad_kneel, toe_bones, trim
from mons._sea37 import cover_lids, lens_eye

FUR, SHADE, WHITE, RED, RED2, INK = '#c7afe2', '#b097d2', '#f5effd', '#e92a5b', '#b6224d', '#45184e'
IRIS, NOSE, INNER = '#a2602a', '#ec4a70', '#f5936e'
HZ = .71
FACE = [(0, .545), (.10, .56), (.17, .60), (.235, .645), (.228, .682), (.190, .728), (.135, .778), (.080, .765),
        (.045, .715), (.018, .69), (.006, .775), (0, .78)]                                            # 白脸（一半）
BIB = [(0, .235), (.04, .28), (.07, .265, 1), (.088, .34), (.128, .33, 1), (.115, .40), (.145, .43, 1), (.10, .50), (.06, .60), (0, .62)]
STAR = [(.0, .478, 1), (.026, .426, 1), (.082, .420, 1), (.041, .381, 1), (.053, .324, 1), (0, .353, 1),
        (-.053, .324, 1), (-.041, .381, 1), (-.082, .420, 1), (-.026, .426, 1)]


def plume(ctx, col):
    """尾巴：下半截淡紫，上半截奶白，交界是一圈红色的尖齿；顶上弯过去的尖又是一块红，也是尖齿"""
    x, y, z = ctx.pos.T
    a = np.arctan2(x, y - .43)
    saw = lambda n, ph: np.abs((a * n / (2 * np.pi) + ph) % 1 - .5) * 2
    lo = .705 + .105 * saw(7, .1) ** 1.5
    hi = np.interp(y, [.30, .40, .47, .54, .62], [1.00, .955, .915, .840, .72]) - .085 * saw(8, .45) ** 1.5
    col = mix(col, RED, smoothstep(-.004, .004, z - lo + .046)[:, None])
    col = mix(col, WHITE, smoothstep(-.004, .004, z - lo)[:, None])
    on = smoothstep(.70, .74, z)
    return mix(col, RED, (smoothstep(-.004, .004, z - hi) * on)[:, None])


def candy(ctx, col):
    """围巾的红白条：绕脖子一圈分十四段"""
    x, y, z = ctx.pos.T
    a = np.arctan2(x, -(y + .155)) * 9 / (2 * np.pi) + (z - .56) * 3.2
    k = np.abs((a + .25) % 1 - .5) * 2
    col = mix(col, WHITE, smoothstep(.56, .62, k)[:, None])
    d = np.abs(z - .557 + .022 * np.cos(np.arctan2(x, -(y + .155))))             # 上下两圈中间压着的那道褶子
    return col * (1 - np.array((.22, .34, .20)) * smoothstep(.0085, .0025, d)[:, None])


def taper_ear(e, part, h, top):
    """耳朵从侧面看也往尖上收薄：根那里最厚，到尖只剩 top 倍（不然侧面看是一条木板）"""
    x, y, z = e.local(part.v)
    z = z * (1 - (1 - top) * smoothstep(.0, h, y))
    part.v = e.o + np.stack([x, y, z + e.cup * x * x], 1) @ e.M.T
    part.n = None
    return part


def build():
    m = Mon('moonpainter', tex_size=496, gait='quad', plant=True, energy=1.0, heaviness=.4, tail_wag=.85, ear_soft=.55, habit='tail_wag')
    tail = [(0, .235, .470), (0, .44, .505), (0, .465, .680), (0, .435, .850)]
    quad_rig(m, hip=(0, .18, .43), chest=(0, -.11, .44), neck=(0, -.165, .555), top=(0, -.21, .88),
             legs=(.104, -.135, .200, .36), tail=tail)
    toe_bones(m, (.140, -.154), (.139, .272))

    c = Clay(k=.042)
    c.tube([(0, .205, .435), (0, .09, .438), (0, -.04, .430), (0, -.11, .432)], r=[.120, .118, .126, .136],
           ry=[.106, .098, .106, .122], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.142, .415), (.142, .114, .148), bone='spine2', name='chest')
    c.tube([(0, -.13, .49), (0, -.18, .62)], r=[.105, .095], bone='neck', name='neck')
    c.ell((0, -.208, HZ + .028), (.192, .150, .152), bone='head', name='head')
    c.ell((.092, -.248, HZ - .045), (.108, .088, .076), bone='head', both=True, k=.042, name='cheek.L')
    c.ell((0, -.334, HZ - .052), (.098, .084, .056), bone='head', k=.045, name='muzzle')      # 够宽，嘴角才不会翻到侧面去
    # 腮帮子两撮毛：两个干净的尖，往外、稍微往下扫
    lock(c, [(.140, -.236, .712), (.205, -.200, .706), (.256, -.150, .712)], .054, bone='head', both=True, k=.022, name='tuft1', tip=.005)
    lock(c, [(.128, -.236, .668), (.184, -.200, .652), (.232, -.152, .658)], .048, bone='head', both=True, k=.022, name='tuft2', tip=.005)
    # 腿：前腿上粗下细；后腿有大腿、膝盖、往后拐的飞节和细脚腕；脚掌扁扁的，和脚腕分得开
    PR = (.056, .070, .037)
    pf = fore_leg(c, (.100, -.130, .38), (.120, -.128, .27), (.136, -.142, .145), (.140, -.154), (.076, .064, .046, .038), PR)
    pb = hind_leg(c, (.080, .180, .395), (.074, .124, .148), [(.098, .168, .32), (.118, .206, .25), (.133, .268, .190), (.138, .276, .12)],
                  (.084, .068, .045, .037, .036), (.139, .272), PR, hip_rot=(-12, 0, 0))
    paws = [c.prim_id(n) for n in ('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')]
    toe = paw_toes(pf, PR, n=2) + paw_toes(pb, PR, n=2)

    hip_line = on_skin(c, [(.012, .285, .530), (.070, .305, .490), (.118, .305, .410), (.140, .300, .330), (.146, .305, .260), (.140, .322, .195)], steps=8)
    hip_w = (.026, .040, .047, .043, .029, .002)
    arm_line = on_skin(c, [(.142, -.075, .355), (.158, -.082, .300), (.168, -.088, .245), (.166, -.094, .180)], steps=8)
    arm_w = (.004, .026, .028, .002)
    jag = [on_skin(c, [(.166, -.088, z0), (.184, -.112, z0 + .006), (.188, -.140, z0 + .022)], steps=8) for z0 in (.300, .246)]

    def marks(ctx, col):
        """背脊一条红带从围巾底下一直画到尾巴根；肩膀后面往下伸一个尖齿"""
        x, y, z = ctx.pos.T
        u = .118 * np.arctan2(np.abs(x), np.maximum(z - .430, 1e-4))                 # 从背脊正中往下绕了多远
        w = np.interp(y, [-.16, -.08, .0, .10, .20, .30], [.062, .062, .060, .057, .054, .048]) + .004 * np.sin(y * 75)
        w = np.maximum(w, .178 - np.abs(y - .072 - (.178 - u) * .20) * 3.3)            # 尖齿
        on = (z > .42) & (z < .60) & (y > -.17) & (y < .33)
        return mix(col, RED, (smoothstep(.0035, -.0035, u - w) * on)[:, None])

    skin = Skin(FUR,
                gradient(SHADE, axis=(0, 0, -1), lo=-.24, hi=-.10),
                marks,
                # 从尾巴根顺着后腿的后沿往下的一长笔；前腿后沿一笔，胳膊肘那里毛毛糙糙几个尖
                tiger_stripes(RED, [[p + (w,) for p, w in zip(hip_line, hip_w)]], taper=False, samples=26),
                tiger_stripes(RED, [[p + (w,) for p, w in zip(arm_line, arm_w)]], taper=False, samples=20),
                tiger_stripes(RED, [[p + (w,) for p, w in zip(q, (.021, .013, .001))] for q in jag], taper=False, samples=10),
                patch(WHITE, shape='front', c=(0, 0, 0), poly=smooth_poly(FACE, sym=True), back_cut=.1, depth=.02),
                patch(WHITE, shape='front', c=(0, 0, 0), poly=smooth_poly(BIB, sym=True), back_cut=.17, depth=.02),
                patch(RED, shape='front', c=(0, 0, 0), poly=[p[:2] for p in STAR], back_cut=.2, depth=.02),
                patch(WHITE, shape='ell', c=(0, .040, .325), r=(.085, .13, .035)),
                prim_color(paws, '#d2bfeb'),
                strokes(INK, toe, w=.0048, prim=paws))
    body = m.add(c.build('body', skin, tris=1850, face=False))

    # 大尾巴：一大团火苗形的毛，S 形弯着往上越来越宽，尖往后卷成一个宽宽的弯钩；
    # 外沿一溜毛尖根都很宽、顺着毛的方向贴着长，和尾巴是一整块
    def tufts(t):
        for i, (pts, r, b) in enumerate((
                ([(0, .400, .490), (.008, .470, .450), (.012, .540, .432)], .064, 'tail1'),       # 外侧一溜，从下往上
                ([(0, .490, .535), (-.006, .585, .508), (-.010, .668, .522)], .076, 'tail2'),
                ([(0, .515, .600), (.006, .602, .600), (.010, .668, .640)], .076, 'tail2'),
                ([(0, .385, .735), (.004, .325, .785), (.006, .298, .850)], .070, 'tail2'),       # 里侧两撮
                ([(0, .385, .830), (-.004, .345, .876), (-.004, .335, .930)], .056, 'tail3'),
                ([(.050, .455, .590), (.092, .470, .645), (.112, .470, .705)], .064, 'tail2'),    # 两侧各一撮，从背后看也是一团毛
                ([(-.050, .455, .570), (-.092, .470, .625), (-.112, .470, .685)], .064, 'tail2'))):
            lock(t, pts, r, bone=b, k=.028, name=f'tuft{i}', tip=.004)

    m.add(limb(body, [(0, .21, .455), (0, .320, .482), (0, .415, .505), (0, .486, .560), (0, .496, .650), (0, .452, .740), (0, .430, .822),
                      (0, .474, .898), (0, .570, .938), (0, .682, .934), (0, .782, .892)],
               r=[.044, .052, .072, .092, .112, .128, .124, .098, .070, .042, .004], bones=['tail1', 'tail2', 'tail3'], more=tufts,
               skin=Skin(FUR, plume), tris=520, name='tail', reach=.04, until=.2, voxel=.009))

    # 耳朵：根宽、有厚度，外沿一条顺顺的弧；往外转、往后仰一点
    e = Puff([(-.082, -.035), (.078, -.035), (.074, .055), (.052, .130), (.020, .208, 1), (-.030, .142), (-.068, .062)],
             at=(.118, -.180, .808), dir=(.22, .10, 1), face=(.32, -.94, .10), thick=.088, rim=.012, puff_w=.056, cup=.03)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(.012, .18), both=True)
    m.add(taper_ear(e, e.part('ear', Skin(RED, e.edge(RED2, .010, alpha=.7),
                             e.fill(INNER, [(-.046, .030), (.050, .030), (.046, .085), (.016, .172, 1), (-.030, .105)], sides='front'),
                             e.fill(FUR, [(-.080, -.03), (.02, -.03), (.004, .022), (-.012, .062, 1), (-.026, .040), (-.040, .088, 1), (-.052, .048),
                                          (-.074, .066, 1)], sides='front'),
                             e.fill(FUR, [(-.10, -.05), (.10, -.05), (.080, .018), (.045, .012), (.010, .030, 1), (-.030, .012), (-.078, .022)], sides='back')),
                 bone='ear.L', tris=170), .20, .20), both=True)

    face(m, body, style='bead', at=(0, -.37, .738), size=(.102, .086), gap=.102, tilt=4, iris=IRIS, pupil=INK, rim=INK,
         mouth=None, cheek=None, nose=None, skin_col=WHITE)
    eyes_paint(m, lens_eye, ball='#85481f', low='#cf8440', pupil='#3a1420', rim=INK, edge='#fffaf6', wide=.56, inward=.06, line=.20, cut=.80,
               slope=.0, dot=(.22, .16), lash=.19)
    for s in (-1, 1):
        m.add(face_draw(body, (s * .064, -.34, .818), [('fill', [(s * a, b) for a, b in ((-.025, -.003), (-.010, .010), (.010, .014), (.027, .008),
                                                                                         (.022, -.008), (-.004, -.012))], RED)], name=f'brow{s}',
                        tilt=s * 26, direction=(0, -.92, .35)))                       # 又短又粗，外头高、里头低
    m.add(face_draw(body, (0, -.45, .658), [
        ('fill', [(-.028, .030), (0, .036), (.028, .030), (.010, .012), (0, .008), (-.010, .012)], NOSE),
        ('line', [(-.028, .030), (0, .036), (.028, .030), (.010, .012), (0, .008), (-.010, .012), (-.028, .030)], .0034, INK),
        ('line', [(0, .008), (0, -.008)], .0045, INK),
        ('line', [(-.062, .006), (-.044, -.014), (-.020, -.016), (0, -.008), (.020, -.018), (.048, -.012), (.066, .016)], .0068, INK),
        ('fill', [(.022, -.017), (.040, -.015), (.031, -.036)], RED),
        ('line', [(.022, -.017), (.031, -.036), (.040, -.015)], .0030, INK)]))

    # 长围巾：脖子上绕两圈 + 左肩往后垂下的一截
    sc = Clay(k=.004)
    for i, (cy, cz, rx, ry, rr) in enumerate(((-.160, .588, .100, .100, .040), (-.154, .530, .118, .120, .043))):
        sc.tube([(rx * math.sin(a), cy - ry * math.cos(a), cz - .022 * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 15)],
                r=rr, bone='neck', name=f'ring{i}')
    m.add(sc.build('scarf', Skin(RED, candy), tris=360, face=False, voxel=.007))
    # 脖子边上打结垂下来的两截：一截搭在肩膀外面，一截往后甩在它后头；头上剪得齐齐的，一样厚，三道干干净净的色条；都停在座位前面
    for i, (at, d, fc, L, w, bd) in enumerate((((.136, -.206, .545), (.26, .16, -.95), (.90, -.40, .20), .172, .044, 0.),
                                                 ((.128, -.108, .552), (.14, .84, -.52), (.88, -.10, .40), .150, .041, 0.))):
        f = Puff([(-w * .80, -.015, 1), (w * .80, -.015, 1), (w * .96, L * .5), (w, L, 1), (-w, L, 1), (-w * .96, L * .5)],
                 at=at, dir=d, face=fc, thick=.026, rim=.010, puff_w=.012, bend=bd)
        m.add(f.part(f'flap{i}', Skin(RED, f.fill(WHITE, [(-.09, L * .40, 1), (.09, L * .40, 1), (.09, L * .70, 1), (-.09, L * .70, 1)])),
                     bone='neck', tris=96, voxel=.0065))
    tex_dense(m, {'scarf': .85, 'flap*': .7, 'ear': .85, 'brow*': .7, 'tail': .9})
    thin_decals(m, names=('lid', 'face_'))
    cover_lids(m, grow=1.13)                                # 连睫毛尖一起盖住
    unfold(m)

    def fix(cw):
        glance(cw, side=1, deg=30)
        if cw.name == 'run':
            for k in 'LR':
                limit(cw, 'ear.' + k, total=8)
            for b in ('neck', 'head'):
                limit(cw, b, pitch=(-3, 28))
            for b in ('tail1', 'tail2', 'tail3'):
                limit(cw, b, pitch=(-10, 20))
        trim(cw)
    return quad_kneel(m, zt=.36, drop=.252, sole=.037, fix=fix)
