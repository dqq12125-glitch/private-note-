# 幸运叶：梨形的小叶子娃娃，奶白心形脸连着肚皮，头顶一片大叶、两鬓各两片小叶、尾巴尖一片叶，两对小手
from kit import *

GREEN, DEEP, CREAM, SHADE = '#7fbb6e', '#5f9557', '#f2f6e0', '#cbc7a6'
LEAF, VEIN, EDGE, INK, YELLOW = '#84c070', '#3b6f3f', '#aedb88', '#1d3320', '#ffd766'

# 正面的奶白色（一半，从下往上）：肚皮 → 下巴处收一下 → 腮帮 → 眼睛上面的圆弧 → 两眼中间绿色往下尖
MASK = [(0, .125), (.10, .145), (.178, .21), (.192, .30), (.176, .40), (.164, .50), (.176, .57), (.212, .625), (.240, .70),
        (.236, .78), (.205, .845), (.14, .876), (.085, .868), (.042, .846), (0, .795, 1)]
TILT = np.array([.42, -.9, .05])                                             # 头顶、尾巴两片大叶子朝哪边（原画斜着看过来的方向）


def leaf(p, rib, sides, dark=()):
    """叶面：和身子一样的鲜绿，浅色边 + 主脉 + 左右几根侧脉；dark = 背光那半边的深色月牙"""
    return Skin(LEAF, p.along(DEEP, 0, .22, alpha=.4), *[p.fill(DEEP, d, soft=.004, alpha=.75) for d in dark], p.edge(EDGE, .010, alpha=.9),
                p.line(VEIN, rib, .0080), *[p.line(VEIN, s, .0055) for s in sides])


def green(*more):
    """身子和尾巴共用的绿：越往下、越往后越深（按位置算，接的地方颜色是连着的）"""
    return Skin(GREEN, gradient(DEEP, axis=(0, 0, -1), lo=-.34, hi=-.06), gradient(DEEP, axis=(0, 1, 0), lo=.14, hi=.38, alpha=.45), *more)


def clearance(cw):
    # 先校正单脚，再给骨骼插值和坐标量化留出余量。按每秒 120 次采样的最低点确定。
    from kit.motion import _plant
    if cw.name != 'faint':
        _plant(cw)
    margin = {'idle': 0., 'walk': .0015, 'run': .0019, 'attack': .002, 'happy': .001, 'faint': .0012}
    dz = margin.get(cw.name, .0004)
    if dz:
        up = np.asarray(cw.info.local_vec('root', (0, 0, dz)))
        for f in range(1, cw.span + 2):
            rec = cw._slot('root', f)
            rec['l'] = tuple(np.asarray(rec['l']) + up)


def build():
    m = Mon('luckleaf', gait='biped', plant=False, arms_wide=True, attack_style='lunge', ear_soft=.8, tail_wag=.86, habit='look', energy=.95)
    m.bone('body', None, (0, .02, .12), (0, -.02, .55))
    m.bone('head', 'body', (0, -.02, .55), (0, -.08, .95))
    m.bone('arm.L', 'body', (.190, -.115, .480), (.185, -.320, .350), both=True)
    m.bone('arm.ml', 'body', (.225, -.10, .270), (.208, -.275, .190), both=True)
    m.bone('leg.L', None, (.143, .012, .174), (.150, .005, 0), both=True)
    m.bone('tail1', 'body', (0, .24, .195), (.12, .45, .215))
    m.bone('tail2', 'tail1', (.12, .45, .215), (.30, .56, .56))

    c = Clay(k=.05)
    c.bean([(.088, 0, 0, .02), (.17, .272, .255, .022), (.28, .306, .290, .022), (.38, .296, .280, .012), (.48, .268, .254, -.016), (.57, .243, .232, -.056),
            (.70, .256, .243, -.094), (.80, .244, .232, -.098), (.885, .190, .182, -.092), (.965, 0, 0, -.085)], bones=['body', 'head'], name='torso')
    c.ell((0, -.128, .668), (.262, .240, .122), bone='head', k=.045, name='muzzle')
    c.tube([(.140, .014, .150), (.146, .008, .100), (.150, .004, .060)], r=[.086, .080, .056], bone='leg.L', k=.032, crease=.3, both=True, name='leg.L')
    front = [c.prim_id('torso'), c.prim_id('muzzle')]
    # 身侧的黄点：左右各三颗，从大到小；后背只在一边斜斜地撒三颗（对称了会像一张脸）
    patches = [((1, -.02, 0), .515, .030), ((1, -.06, 0), .425, .020), ((1, .22, 0), .392, .016)]
    pts, _, _ = c.surface(np.array([(0, 0, z) for d, z, r in patches]), np.array([d for d, z, r in patches]))
    dots = [(*p, r) for p, (_, _, r) in zip(pts, patches)]
    bp = [((-.42, 1, 0), .60, .024), ((-.62, 1, 0), .53, .017), ((-.34, 1, 0), .515, .014)]
    q, _, _ = c.surface(np.array([(0, 0, z) for d, z, r in bp]), np.array([d for d, z, r in bp]))
    back = [(*p, r) for p, (_, _, r) in zip(q, bp)]
    skin = green(
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.02, prim=front),
                patch(SHADE, shape='front', c=(0, 0, 0), depth=.02, prim=front,          # 下巴底下的影子
                      poly=smooth_poly([(0, .556), (.06, .560), (.115, .582), (.150, .562, 1), (.08, .524), (0, .516)], sym=True)),
                patch(SHADE, shape='front', c=(0, 0, 0), depth=.02, prim=front, back_cut=.45,   # 肚皮下沿的影子（底面不画，跳起来不露一块灰）
                      poly=smooth_poly([(0, .125), (.115, .150, 1), (.08, .178), (0, .192)], sym=True)),
                spots(YELLOW, dots, stretch=(1, 1, 1.35)),
                spots('#b5dd87', pts=[(-.050, -.235, .912, .036)], stretch=(1.3, 1, .7), both=False),
                spots(YELLOW, back, stretch=(1, 1, 1.35), both=False))
    body = m.add(c.build('body', skin, tris=1860, face=False))

    # 腮帮底下、脖子那圈的法线别朝下（朝下会照出一片发蓝的影子；影子已经画在下巴底下了）
    k = (smoothstep(.40, .54, body.v[:, 2]) * (1 - smoothstep(.74, .82, body.v[:, 2])))[:, None]
    n = body.n.copy(); n[:, 2] = np.maximum(n[:, 2], .02)
    body.n = unit(body.n * (1 - k) + unit(n) * k)

    low = (1 - smoothstep(.20, .30, body.v[:, 2]))[:, None]                 # 屁股底下的法线取大一点的范围，不闪三角形的亮斑
    body.n = unit(body.n * (1 - low) + unit(c.grad(body.v, eps=.05)) * low)

    # 颈部以下保留梨形躯干的柔软过渡，脸和额头跟五官一起转。
    blend = smoothstep(.46, .600, body.v[:, 2])
    for bone, weight in body.w.items():
        body.w[bone] = weight*(1-blend) + (blend if bone == 'head' else 0)

    # 两对小手：叶片一样的小鳍，肩上宽、外沿直、收成一个钝尖，贴着肚皮往前往下
    def root(p, bone):                                                       # 手根那一截跟着身子，往外才跟着胳膊：抬手时根部是弯过去的，不会露出一块翻白的茬
        k = smoothstep(.04, .36, p.uv[:, 0])
        p.w, p.bone = {bone: k, 'body': 1 - k}, None
        return p
    hand = green(gradient(DEEP, by='u', lo=.45, hi=1.0, alpha=.55))
    m.add(root(limb(body, [(.155, -.080, .505), (.208, -.178, .458), (.212, -.262, .402), (.185, -.328, .345)], r=[.052, .062, .050, .026], ry=[.070, .078, .062, .034],
               bone='arm.L', skin=hand, tris=180, name='arm.L', until=.36), 'arm.L'), both=True)
    m.add(root(limb(body, [(.185, -.060, .290), (.236, -.152, .258), (.236, -.226, .222), (.208, -.282, .185)], r=[.045, .052, .042, .023], ry=[.056, .062, .050, .028],
               bone='arm.ml', skin=hand, tris=150, name='arm.ml', until=.36), 'arm.ml'), both=True)

    # 尾巴：从屁股正后方伸出来往上翘，尖上一片竖着的叶子（两面都画叶脉）
    m.add(limb(body, [(0, .22, .195), (.040, .35, .195), (.12, .45, .215), (.215, .512, .275)], r=[.090, .056, .040, .026],
               bones=['tail1', 'tail2'], skin=green(), tris=180, name='tail', reach=.07, until=.5))
    S = 1.357                                                                # 从原画上量的轮廓（占身高的比例）
    lf = Puff([(0, 0, 1)] + [(a*S, b*S) for a, b in [(.036, .010), (.080, .046), (.103, .115), (.090, .185), (.052, .240)]] + [(0, .278*S, 1)]
              + [(a*S, b*S) for a, b in [(-.024, .222), (-.054, .167), (-.070, .108), (-.058, .052), (-.030, .018)]],
              at=(.205, .505, .262), dir=(.43, .25, .87), face=(.60, -.80, 0), thick=.045, rim=.012, cup=.05, size=1.)
    m.add(lf.part('leaf_tail', leaf(lf, [(.004, .01), (.012, .10), (.014, .20), (.008, .30)],
                                   [[(.008, .06), (.055, .095), (.105, .125)], [(.014, .13), (.055, .165), (.085, .205)], [(.013, .20), (.035, .235), (.047, .265)],
                                    [(.010, .08), (-.025, .125), (-.055, .160)], [(.014, .155), (-.010, .20), (-.026, .245)]],
                                   dark=[[(.01, -.02), (.09, .03), (.16, .12), (.145, .25), (.05, .36, 1), (.098, .24), (.108, .15), (.07, .07)]]),
                  bone='tail2', tris=290))

    # 脸
    face(m, body, style='bead', at=(0, -.360, .742), size=(.070, .110), gap=.120, tilt=4, iris='#5d8f55', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=CREAM)
    m.add(face_draw(body, (0, -.375, .661), [
        ('line', [(-.068, .014), (-.040, -.008), (0, -.018), (.040, -.010), (.064, .010)], .0105, INK),
        ('line', [(.052, .022), (.066, .012), (.076, -.002)], .0085, INK)], offset=.0045, n=8))

    # 头顶的大叶子：短叶柄往上，叶片往一边倒
    top = Puff([(-.020, -.03, 1), (.018, -.03, 1), (.026, .035), (.050, .058), (.112, .068), (.200, .078), (.285, .125), (.348, .205), (.376, .300),
                (.372, .392, 1), (.335, .372), (.235, .355), (.125, .340), (.035, .295), (-.018, .220), (-.030, .140), (-.012, .085), (-.004, .055)],
               at=(0, -.085, .952), dir=(0, 0, 1), face=TILT, thick=.045, rim=.012, cup=.05, size=1.)
    m.bone('ear.L', 'head', (0, -.085, .945), top.at(.12, .20))
    m.add(top.part('leaf_top', leaf(top, [(.000, .0), (.012, .075), (.055, .150), (.135, .215), (.230, .270), (.325, .335)],
                                   [[(.062, .158), (.078, .210), (.080, .275)], [(.150, .225), (.185, .265), (.205, .320)],
                                    [(.075, .165), (.140, .178), (.230, .165)], [(.190, .248), (.240, .258), (.295, .252)]],
                                   dark=[[(.03, .03), (.13, .05), (.29, .10), (.40, .24), (.40, .41, 1), (.335, .270), (.25, .165), (.13, .115), (.04, .085)]]),
                   bone='ear.L', tris=380))
    # 两鬓各两片小叶（一片朝上、一片朝外），根都长在头侧上方，离眼睛远
    small = [(0, -.02, 1), (.05, .02), (.072, .08), (.05, .145), (.005, .20, 1), (-.045, .14), (-.062, .07), (-.04, .015)]
    m.bone('ear.ml', 'head', (.185, -.075, .87), (.28, .03, .95), both=True)
    for name, at, d, fc, size in (('sprig_a.L', (.150, -.105, .905), (.60, .52, 1), (.72, -.85, .10), 1.04), ('sprig_b.L', (.200, -.085, .855), (1, .55, .24), (.50, -.85, .55), 1.0)):
        s = Puff(small, at=at, dir=d, face=fc, thick=.028, rim=.009, bend=-8, cup=.02, size=size)
        m.add(s.part(name, leaf(s, [(0, 0), (.004, .08), (.004, .165)],
                                [[(.002, .055), (.03, .09), (.038, .12)], [(.002, .07), (-.025, .105), (-.028, .13)]]),
                     bone='ear.ml', tris=120), both=True)
    for part in m.parts:
        if part.name in ('leaf_tail', 'leaf_top'):
            flat_decal(part, top if part.name == 'leaf_top' else lf, res=144)
    # 受击时先翘起叶柄，避免叶尖跟着腰身往下扎。脚掌的位移逐帧保留。
    def landing(cw):
        if cw.name == 'hit':
            for f in range(1, cw.span + 2):
                k = np.interp(f, [1, 4, 10, cw.span+1], [0, 1, .38, 0])
                cw.set(f, 'tail1', rot=[((1, 0, 0), .32*k)])
        if cw.name in ('happy', 'cast'):                                     # 下面那对小手少抬一点，不翻到背后去
            from mathutils import Quaternion
            for b in ('arm.ml', 'arm.mr'):
                for rec in cw._data.get(b, {}).values():
                    q = Quaternion().slerp(Quaternion(rec['q']), .6)
                    rec['q'] = (q.w, q.x, q.y, q.z)
        if cw.name in ('walk', 'run', 'happy', 'attack', 'hit', 'idle'):
            cw._exact_bones.update(cw.info.legs)
            cw._exact_bones.add('root')
            up = np.array(cw.info.local_vec('root', (0., 0., .0011)))
            for f in range(1, cw.span + 2):
                slot = cw._slot('root', f)
                slot['l'] = tuple(np.array(slot['l']) + up)
    clip_tweak(m, landing)
    clip_tweak(m, clearance)
    return m
