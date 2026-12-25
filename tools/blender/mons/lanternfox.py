# 灯笼狐：深红的长腿小狐狸——金色眼罩、奶油色下半张脸和胸口、小尖牙、橘红三角巾（脖子后面两个飘角）、
# 往上翘的大毛尾巴，尖上奶黄、顶着一团火。背又平又光，孩子能骑（座位在 body 上）
from kit import *
from mons._mon34 import limit, thin_decals, unfold
from mons._re37 import fore_leg, glance, hind_leg, quad_kneel, toe_bones, trim
from mons._sea37 import cover_lids, lens_eye, wrap_mask

RED, DARK, CREAM, TAN = '#bc2d33', '#851d24', '#feedc6', '#deb288'
SCARF, SCARF2, GOLD, GOLD2 = '#d85539', '#a5372c', '#ebb233', '#b9741f'
INK, NOSE, IRIS, INNER = '#4a1216', '#5a2020', '#7a2a1c', '#e89089'
HZ = .725
# 正面色块（一半，从下往上）
MASK_C = [(0, .57), (.09, .59), (.16, .625), (.225, .668), (.20, .70), (.11, .708), (.045, .728), (0, .734)]          # 奶油色下脸
BIB = [(0, .285), (.035, .32), (.062, .30, 1), (.072, .37), (.11, .36, 1), (.095, .43), (.12, .47, 1), (.085, .53), (.05, .60), (0, .61)]
# 眼罩：窄窄一条，外眼角往上挑成尖
DOMINO = [(0, .752), (.045, .789), (.100, .803), (.165, .806), (.262, .826, 1), (.212, .776), (.165, .728), (.114, .701), (.066, .704),
          (.028, .728), (0, .722)]                             # 横坐标是绕脑袋走的弧长
FLAME = (.008, .556, .795)                                   # 灯火的火肚子正中


def flame_tip(ctx, col):
    """尾巴尖：一条长长的奶油色尖从火前面卷上去，和红毛的交界是一圈尖齿；齿外面一层橘色"""
    x, y, z = ctx.pos.T
    a = np.arctan2(x, y - .54)
    saw = np.abs((a * 5 / (2 * np.pi) + .25) % 1 - .5) * 2                    # 0..1 锯齿，绕一圈五个尖
    edge = .578 + .095 * saw ** 1.25
    col = mix(col, '#dd5a2b', smoothstep(-.050, -.010, z - edge)[:, None])
    col = mix(col, '#ffc766', smoothstep(-.004, .004, z - edge)[:, None])
    return mix(col, '#ffe9a6', smoothstep(.02, .085, z - edge)[:, None])


TONGUES = ((92, .040, .125, .050), (215, .046, .072, .046), (330, .048, .092, .044))      # 旁边三条舌头：朝哪边、离中心、比火肚子高多少、多粗


def lantern_flame(m):
    """原画的灯火：一整滴圆圆的火，正中一条大舌头往上收成尖、微微打弯，旁边三条短的，全是圆滑的；
    颜色从里往外、从下往上：浅黄、黄、橘、橘红。顶上飘着一颗小火星"""
    o = np.array(FLAME)
    c = Clay(k=.026)
    c.ell(tuple(o + (0, 0, -.004)), (.086, .086, .084), bone='tail3', name='core')
    c.tube([tuple(o + p) for p in ((0, 0, .02), (.002, .004, .082), (-.004, -.012, .140), (.002, -.004, .200))], r=[.074, .052, .029, .003],
           bone='tail3', name='tongue')
    for i, (deg, off, h, r) in enumerate(TONGUES):
        a = math.radians(deg)
        out = np.array((math.cos(a), math.sin(a), 0.))
        c.tube([tuple(o + out * off * .8), tuple(o + out * off * 1.35 + (0, 0, h * .50)), tuple(o + out * off * 1.50 + (0, 0, h))],
               r=[r, r * .62, .003], bone='tail3', k=.016, name=f'tongue{i}')

    def heat(ctx, col):
        q = ctx.pos - o
        a = np.arctan2(q[:, 1], q[:, 0]); rr = np.hypot(q[:, 0], q[:, 1])
        g = .21 * np.exp(-(rr / .080) ** 2)                                       # 每条舌头底下黄芯都往上窜一截，绕一圈都看得见
        for deg, off, h, r in TONGUES:
            da = (a - math.radians(deg) + np.pi) % (2 * np.pi) - np.pi
            g = np.maximum(g, h * np.exp(-(da / .50) ** 2))
        z = q[:, 2]
        col = mix(col, '#ff9428', smoothstep(.012, -.012, z - .016 - .76 * g)[:, None])
        col = mix(col, '#ffc233', smoothstep(.007, -.007, z - .006 - .57 * g)[:, None])
        return mix(col, '#ffe04e', smoothstep(.007, -.007, z + .016 - .42 * g)[:, None])
    part = c.build('flame', Skin('#f8702b', heat, shade=0), tris=420, voxel=.0075, face=False, sym=False)
    part.bone, part.w = 'tail3', None
    part.glow, part.line = .85, .8
    m.add(part)
    f = Puff([(0, -.030), (-.019, 0), (-.008, .030), (.004, .048, 1), (.019, .008), (.015, -.018)],
             at=(.004, o[1] + .076, o[2] + .148), dir=(0, .1, 1), face=(-.82, -.57, 0), thick=.030, rim=.008)
    part = f.part('spark', Skin('#ff7a2c', f.fill('#ffc03a', [(0, -.016), (-.009, .004), (.002, .02), (.009, 0)]), shade=0),
                  bone='tail3', tris=40)
    part.glow, part.loose = .85, True
    m.add(part)


def taper_ear(e, part, h, top):
    """耳朵从侧面看也往尖上收薄：根那里最厚，到尖只剩 top 倍（不然侧面看是一条木板）"""
    x, y, z = e.local(part.v)
    z = z * (1 - (1 - top) * smoothstep(.0, h, y))
    part.v = e.o + np.stack([x, y, z + e.cup * x * x], 1) @ e.M.T
    part.n = None
    return part


def build():
    m = Mon('lanternfox', tex_size=512, gait='quad', plant=True, energy=1.0, heaviness=.35, tail_wag=.9, ear_soft=.55, habit='tail_wag')
    tail = [(0, .235, .465), (0, .44, .455), (0, .575, .545), (0, .562, .690)]
    quad_rig(m, hip=(0, .18, .445), chest=(0, -.11, .45), neck=(0, -.165, .57), top=(0, -.215, .89),
             legs=(.098, -.135, .195, .37), tail=tail)
    toe_bones(m, (.122, -.158), (.124, .270))

    c = Clay(k=.04)
    # 身子：瘦长，背是平的；肚子往后腿那边收上去
    c.tube([(0, .205, .450), (0, .09, .455), (0, -.04, .446), (0, -.11, .443)], r=[.112, .108, .118, .128],
           ry=[.104, .094, .104, .118], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.134, .424), (.126, .112, .150), bone='spine2', name='chest')
    c.tube([(0, -.13, .50), (0, -.185, .64)], r=[.095, .085], bone='neck', name='neck')
    c.ell((0, -.205, HZ + .030), (.172, .142, .140), bone='head', name='head')
    c.ell((.07, -.250, HZ - .050), (.092, .082, .070), bone='head', both=True, k=.04, name='cheek.L')
    c.ell((0, -.318, HZ - .050), (.096, .086, .054), bone='head', k=.045, name='muzzle')      # 够宽，嘴角才不会翻到侧面去
    # 腮帮子两撮尖毛
    lock(c, [(.120, -.240, .705), (.176, -.205, .690), (.214, -.156, .690)], .050, bone='head', both=True, k=.022, name='tuft1', tip=.005)
    lock(c, [(.105, -.238, .668), (.150, -.205, .642), (.186, -.160, .632)], .044, bone='head', both=True, k=.022, name='tuft2', tip=.005)
    # 腿：前腿上粗下细；后腿有大腿、膝盖、往后拐的飞节和细脚腕；脚掌扁扁的，和脚腕分得开
    PR = (.052, .066, .034)
    pf = fore_leg(c, (.092, -.130, .39), (.106, -.128, .27), (.118, -.146, .145), (.122, -.158), (.072, .061, .043, .035), PR)
    pb = hind_leg(c, (.076, .180, .405), (.070, .124, .145), [(.092, .172, .33), (.108, .208, .255), (.119, .268, .185), (.122, .274, .12)],
                  (.080, .064, .042, .035, .034), (.124, .270), PR, hip_rot=(-12, 0, 0))
    fp = [c.prim_id(n) for n in ('head', 'muzzle', 'cheek.L', 'cheek.R', 'tuft10', 'tuft20') if n in ('head', 'muzzle', 'cheek.L', 'cheek.R')]
    paws = [c.prim_id(n) for n in ('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')]
    toe = paw_toes(pf, PR, n=2) + paw_toes(pb, PR, n=2)

    def warm(ctx, col):
        """奶油色的地方朝下的面偏茶色（原画下巴底下、胸口底下都是暖的），不然背光会发灰"""
        nz, z = ctx.nrm[:, 2], ctx.pos[:, 2]
        cream = smoothstep(.70, .85, col[:, 1])
        k = np.maximum(smoothstep(.05, -.65, nz) * .9, smoothstep(.40, .30, z) * .55)
        return mix(mix(col, TAN, (cream * k)[:, None]), '#ffd59c', (cream * k * (z > .50))[:, None])
    skin = Skin(RED,
                gradient('#9c242a', axis=(0, 0, -1), lo=-.24, hi=-.06),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK_C, sym=True), back_cut=-.22, depth=.0),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(BIB, sym=True), back_cut=.17, depth=.02),
                patch(TAN, shape='ell', c=(0, .040, .335), r=(.074, .150, .036)),
                warm,
                wrap_mask(GOLD, DOMINO, cy=-.205, R=.18, prim=fp, edge='#8a4a17', edge_w=.0068),
                strokes(INK, toe, w=.0045, prim=paws))
    body = m.add(c.build('body', skin, tris=2150, face=False))

    # 大尾巴：根上细，往后沉下去再弯上来，肚子鼓鼓的；尖拉得长长的收成一点，从火前面卷上去；弯肚子外侧一绺宽宽的毛顺着弯贴着
    m.add(limb(body, [(0, .20, .465), (0, .310, .462), (0, .400, .446), (0, .490, .468), (0, .560, .530), (0, .584, .612), (-.018, .562, .688),
                      (-.056, .520, .748), (-.078, .478, .800), (-.082, .452, .842)],
               r=[.042, .042, .058, .076, .082, .072, .053, .036, .020, .003], bones=['tail1', 'tail2', 'tail3'],
               more=lambda t: (lock(t, [(0, .520, .452), (0, .606, .444), (0, .676, .482)], .068, bone='tail2', k=.03, name='tuft', tip=.004),
                               lock(t, [(0, .525, .625), (-.004, .486, .676), (-.008, .452, .722)], .042, bone='tail2', k=.02, name='tuftin', tip=.004)),
               skin=Skin(RED, gradient(DARK, axis=(0, .35, -1), lo=-.32, hi=-.22), flame_tip), tris=440, name='tail',
               reach=.04, until=.25, voxel=.008))
    lantern_flame(m)

    # 大尖耳朵：正面粉、里面一撮奶油毛
    # 耳朵：根宽、有厚度，往外转、往后仰一点
    e = Puff([(-.070, -.035), (.068, -.035), (.062, .05), (.040, .110), (.016, .172, 1), (-.024, .120), (-.056, .056)],
             at=(.104, -.188, .812), dir=(.20, .13, 1), face=(.32, -.94, .10), thick=.086, rim=.012, puff_w=.054, cup=.03)
    m.bone('ear.L', 'head', e.at(0, .0), e.at(.01, .17), both=True)
    m.add(taper_ear(e, e.part('ear', Skin(RED, e.edge(DARK, .012),
                             e.fill(INNER, [(-.044, .010), (-.004, .034), (.040, .012), (.036, .08), (.012, .150, 1), (-.028, .10)], sides='front'),
                             e.fill('#c25c60', [(-.044, .010), (-.014, .030), (-.012, .080), (.008, .140, 1), (-.028, .10)], sides='front')),
                 bone='ear.L', tris=140), .165, .22), both=True)

    face(m, body, style='bead', at=(0, -.37, .752), size=(.092, .070), gap=.087, tilt=11, iris=IRIS, pupil=INK, rim=INK,
         mouth=None, cheek=None, nose=None, skin_col=GOLD)
    eyes_paint(m, lens_eye, ball='#4a1210', low='#a8452c', rim=INK, edge='#fffaf0', wide=.48, inward=.02, line=.15, cut=.56, slope=.10,
               dot=(.19, .16))
    for s in (-1, 1):
        m.add(face_draw(body, (s * .054, -.35, .826), [('oval', (0, 0, .023, .0115), CREAM)], name=f'brow{s}',
                        tilt=s * 34, direction=(0, -.9, .35)))                    # 外头高、里头低：有主意的样子
    m.add(face_draw(body, (0, -.45, .665), [
        ('fill', [(-.030, .030), (-.016, .041), (.016, .041), (.030, .030), (.018, .015), (0, .009), (-.018, .015)], NOSE),
        ('line', [(0, .011), (0, -.004)], .0045, INK),
        ('line', [(-.060, .006), (-.040, -.012), (-.018, -.012), (0, -.004), (.020, -.016), (.046, -.008), (.064, .022)], .0068, INK),
        ('fill', [(-.042, -.012), (-.020, -.014), (-.031, -.040)], '#fffdf6'),
        ('line', [(-.042, -.012), (-.031, -.040), (-.020, -.014)], .003, INK)]))

    # 三角巾：脖子上一圈 + 胸前一个尖 + 脖子后面两个飘角
    sc = Clay(k=.004)
    cy, cz, rx, ry, rr = -.158, .572, .100, .100, .043
    sc.tube([(rx * math.sin(a), cy - ry * math.cos(a), cz - .026 * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 15)],
            r=rr, bone='neck', name='ring')
    f = Puff([(-.108, -.01), (.108, -.01), (.082, .045), (.036, .108), (0, .142, 1), (-.036, .108), (-.082, .045)],
             at=(0, -.277, .575), dir=(0, .09, -1), face=(0, -1, -.16), thick=.034, rim=.013, cup=-.20)
    sc.sdf(f.sdf, f.bbox(), bone='neck', k=.022, name='bib')              # 前面的尖和脖子上那一圈揉成一整块，近看是平顺的
    m.add(sc.build('scarf', Skin(SCARF, gradient(SCARF2, axis=(0, 0, -1), lo=-.475, hi=-.40),
                                 f.line(SCARF2, [(-.098, .012), (-.02, .044), (.055, .040)], .0055, sides='front'),
                                 f.line(SCARF2, [(-.066, .058), (0, .080), (.046, .066)], .0050, sides='front')),
                   tris=400, face=False, voxel=.007))
    # 脖子后面两片飘角：软软的两个尖，上面一片往后翘，下面一片顺着背搭下去；都停在座位前面
    for i, (d, at, L, fc, bd) in enumerate((((-.30, .92, .50), (-.048, -.088, .608), .76, (-.75, -.45, .55), 14.),
                                              ((-.42, .95, .02), (-.066, -.088, .584), .70, (-.60, -.25, .85), 26.))):
        t = Puff([(-.022, -.03), (.022, -.03), (.044, .045), (.050, .095), (.032, .150), (0, .206, 1), (-.036, .145), (-.050, .090), (-.036, .035)],
                 at=at, dir=d, face=fc, thick=.026, rim=.009, size=L, bend=-bd)
        m.add(t.part(f'knot{i}', Skin(SCARF, t.edge(SCARF2, .007), t.line(SCARF2, [(.002, .02), (.006, .08), (.004, .150)], .0045)),
                     bone='neck', tris=100))
    tex_dense(m, {'scarf': .8, 'knot*': .7, 'ear': .85, 'flame*': .9, 'tail': .9})
    thin_decals(m, names=('lid', 'face_'))
    cover_lids(m)
    unfold(m)

    def fix(cw):
        glance(cw, side=-1, deg=30)
        if cw.name == 'run':
            for k in 'LR':
                limit(cw, 'ear.' + k, total=8)
            for b in ('neck', 'head'):
                limit(cw, b, pitch=(-3, 28))
            for b in ('tail1', 'tail2', 'tail3'):
                limit(cw, b, pitch=(-10, 22))
        trim(cw)
    return quad_kneel(m, zt=.37, drop=.268, sole=.032, fix=fix)
