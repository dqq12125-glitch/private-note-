# 书虫虫：盘在地上的小肉虫，脖子从左前方竖起来，盘圈往右边更大，尾巴在左前方卷起一个小圈；
# 圆圆的大脑袋，奶白的口鼻往前鼓，奶白肚皮，背上一道道两头尖的深棕花纹，头顶两根往外弯、带小球的触角
from kit import *

TAN, CREAM, SHADE, STRIPE, INK = '#c9b574', '#eef5dc', '#cdc6a4', '#5f4134', '#3c2a23'
DARK = '#a8895b'

# 脖子中线（点 = 位置 + 粗细）：脑袋里 → 往左下 → 底端落在地上，盘圈的头埋在它后面
NECK = [(0, -.10, .70, .095), (0, -.07, .60, .105), (-.03, -.055, .48, .12), (-.075, -.085, .34, .135), (-.10, -.15, .22, .145),
        (-.075, -.23, .15, .148)]
# 盘圈中线：从脖子底下往右绕一大圈 → 左边往前 → 尾巴在左前方往上卷起来，尖搭在盘圈上（和脖子分开做，接的地方是圆的）
COIL = [(-.09, -.19, .15, .12), (-.0, -.27, .16, .155), (.11, -.29, .162, .162), (.23, -.255, .168, .168), (.345, -.14, .172, .172),
        (.38, .03, .172, .172), (.32, .19, .17, .17), (.16, .29, .166, .166), (-.04, .30, .158, .158), (-.21, .225, .15, .15),
        (-.31, .08, .142, .14), (-.335, -.07, .138, .128), (-.33, -.18, .152, .116), (-.325, -.2, .24, .1), (-.322, -.135, .295, .086),
        (-.326, -.05, .285, .074), (-.33, -.005, .255, .06)]
HC = (0, -.115, .735)                                         # 脑袋中心

# 脸上的奶白（一半，从下往上，从正面投过去）：盖住嘴，上沿碰到下眼皮
FACE = [(0, .56), (.12, .57), (.185, .61), (.20, .655), (.17, .69), (.13, .705), (.085, .708), (.04, .713), (0, .716)]


def build():
    m = Mon('bookworm', gait='slither', ear_soft=1.3, tail_wag=.6, energy=.8)
    p, q = Path(NECK, n=80), Path(COIL, n=200)
    fz = lambda pt: float(p.near(np.array([pt], F32))[0][0])
    fq = lambda pt: float(q.near(np.array([pt], F32))[0][0])
    f_curl = fq((-.33, -.18, .152))

    m.bone('body', None, (-.07, -.2, .14), (-.07, -.1, .34))
    m.bone('spine2', 'body', (-.07, -.1, .34), (-.03, -.06, .49))
    m.bone('neck', 'spine2', (-.03, -.06, .49), (0, -.07, .61))
    m.bone('head', 'neck', (0, -.08, .62), (0, -.12, .87))
    tails, t_at = q.pegs(m, 'tail', .1, 1., 4, parent='body', h=.1)

    c = Clay(k=.05)
    p.tube(c, bones=p.split([(0, 'head'), (fz((0, -.07, .60)), 'neck'), (fz((-.03, -.055, .48)), 'spine2'),
                             (fz((-.075, -.085, .34)), 'body')], 40), n=24, name='neck')
    q.tube(c, bones=q.split([(0, 'body')] + list(zip(t_at, tails)), 80), n=60, name='coil', k=.06)
    c.ell(HC, (.198, .165, .138), bone='head', name='skull')                    # 圆脑袋，头顶是圆的
    c.ell((0, -.205, .652), (.16, .112, .084), bone='head', k=.045, name='muzzle')   # 奶白口鼻往前鼓，下面有下巴台阶
    c.ell((-.33, -.115, .215), (.07, .06, .06), bone=tails[-1], k=.03, name='curl')   # 卷起来的尾巴中间填平，别夹出肚脐
    head = [c.prim_id('skull'), c.prim_id('muzzle')]
    neck, coil = c.prim_id('neck'), c.prim_id('coil')

    # 肚皮朝哪：脖子朝前，盘着的朝下，卷起来的尾巴朝卷的里面
    n_dir = [(0, (0, -1, -.5)), (fz((0, -.07, .55)), (0, -1, .05)), (fz((-.1, -.15, .22)), (0, -1, -.4)), (1, (0, -1, -.7))]
    q_dir = [(0, (0, -.7, -1)), (.07, (0, -.2, -1)), (.14, (0, 0, -1)), (f_curl, (0, 0, -1)),
             (fq((-.325, -.2, .24)), (0, 1, 0)), (fq((-.322, -.135, .295)), (0, 0, -1)), (1, (0, 0, -1))]
    neck_st = [fz(pt) for pt in ((0, -.06, .585), (-.02, -.055, .50), (-.05, -.065, .415), (-.08, -.10, .325), (-.1, -.15, .245))]
    coil_st = list(np.linspace(.07, f_curl - .02, 11))
    curl_st = list(np.linspace(f_curl + .03, .985, 4))
    skin = Skin(TAN,
                tube_belly(CREAM, p, n_dir, width=[(0, 74), (.8, 78), (1, 80)], soft=.004, prim=neck),     # 奶白肚皮从下巴到地上
                tube_belly(DARK, q, q_dir, width=96, soft=.035, alpha=.6, prim=coil),                       # 盘圈下半边深一点
                tube_belly(CREAM, q, q_dir, width=[(0, 60), (.08, 34), (1, 30)], soft=.006, prim=coil),       # 盘圈底下一道浅色
                prim_color(c.prim_id('muzzle'), CREAM),
                patch(CREAM, shape='front', c=(0, -.06, 0), poly=smooth_poly(FACE, sym=True), depth=None, back_cut=.1, prim=head),
                patch(SHADE, shape='front', c=(0, -.06, 0), depth=None, back_cut=.2, prim=[neck], alpha=.8,        # 下巴底下的影子
                      poly=smooth_poly([(0, .53), (.07, .535), (.11, .56, 1), (.05, .575), (0, .58)], sym=True)),
                tube_crescents(STRIPE, p, [(f, -100, 100, 1.1) for f in neck_st], n_dir, w=.042, power=.9, var=.3, seed=3,
                               bend=.012, prim=neck),
                tube_crescents(STRIPE, q, coil_st, q_dir, w=.042, span=(-118, 55), power=.8, var=.3, seed=5, bend=.014,
                               slant=.006, prim=coil),
                tube_crescents(STRIPE, q, curl_st, q_dir, w=.034, span=(-110, 110), power=.8, var=.25, seed=7, bend=.01,
                               prim=coil),
                tiger_stripes(STRIPE, [surf_line(c, HC, [(-.018, -.05, .88, .005), (-.02, -.11, .885, .021), (-.022, -.19, .84, .02),
                                                         (-.02, -.255, .79, .012), (-.017, -.275, .765, .002)])],
                              taper=False, both=False, prim=head),                         # 头顶到两眼中间一道楔形
                tiger_stripes(STRIPE, [surf_line(c, HC, [(.12, -.075, .86, .005), (.14, -.11, .85, .017), (.165, -.17, .81, .015),
                                                         (.178, -.215, .77, .002)])], taper=False, both=True, prim=head),  # 两边太阳穴
                tiger_stripes(STRIPE, [surf_line(c, HC, [(-.15, .0, .8, .003), (-.07, .03, .83, .014), (.02, .035, .835, .016),
                                                         (.1, .02, .82, .012), (.16, -.02, .79, .003)]),
                                       surf_line(c, HC, [(-.17, -.0, .72, .003), (-.08, .04, .74, .015), (.03, .045, .742, .016),
                                                         (.12, .03, .73, .01), (.18, -.01, .71, .003)])],
                              taper=False, both=False, prim=head),                         # 后脑勺两道横纹，接着脖子上的纹
                shade=.9)
    body = m.add(c.build('body', skin, tris=3400, face=False))

    # 触角：先往上再往外弯（约 25°），顶上的小球朝外
    ant = limb(body, [(.05, -.105, .84), (.065, -.105, .92), (.095, -.1, .975), (.135, -.092, 1.005), (.16, -.088, 1.012)],
               r=[.022, .017, .015, .029, .031], bone='ear.L', skin=Skin(TAN, tip(DARK, start=.72, soft=.06)), tris=240)
    m.bone('ear.L', 'head', (.05, -.105, .84), (.16, -.088, 1.012), both=True)
    m.add(ant, both=True)

    # 脸
    face(m, body, style='bead', at=(0, -.27, .742), size=(.052, .07), gap=.088, iris='#3a2621', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=TAN)
    m.add(face_draw(body, (0, -.32, .655), [
        ('line', [(-.075, .016), (-.04, -.004), (0, -.011), (.04, -.004), (.075, .016)], .0105, INK),
        ('line', [(-.083, .008), (-.071, .023)], .009, INK), ('line', [(.083, .008), (.071, .023)], .009, INK)]))
    coil_anim(m, pegs=tails, side=1, drop=(88., 8., 0.), weights=(.35, .4, .25), ripple=.02)
    return m
