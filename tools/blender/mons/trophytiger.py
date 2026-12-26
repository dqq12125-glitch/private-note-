# 奖杯虎王：金毛的大老虎，奶白的大脸颊往外炸开四个尖，额头一个「王」字，头上一顶五个尖的小金冠，长尾巴翘起来弯成 S
# 能骑着跑：背又长又平，座位在 body / spine2 交界的背脊上（0, .09, .553）
from kit import *
from mons._mon35 import eye_art, own_eyes
from mons._mon35b import tail_tube
from mons._mon38 import LENS, gait, slashes
from mons._mon40 import crop_ell, field, head_first, look_around, wrap_up
from kit.parts import _sweep_rings, _wrap_part

INK, GOLD, LIGHT, SHADE, MILK, MILK2, BAND = '#2b1712', '#fbcb4e', '#ffe078', '#dc9f3a', '#fff6de', '#dccba9', '#8f9fa6'
TAIL = [(0, .235, .492), (.014, .335, .480), (.050, .414, .522), (.078, .438, .602), (.066, .396, .694),
        (.030, .344, .772), (.012, .338, .846), (.026, .382, .904), (.060, .436, .926)]


def clearance(cw):
    # 脚尖画圆弧时，两个关键帧之间还会低一点，先逐足贴地，再给插值留余量。（滚滚虫、雪爪兽、列车甲虫也在用）
    if cw.name not in ('attack','happy','walk','run','hit'):
        return
    from kit.motion import _plant
    _plant(cw)
    h={'attack':.0031,'happy':.0023,'walk':.0008}.get(cw.name,.00035)
    for f in range(1,cw.span+2):
        a=min(f-1,cw.span+1-f,1) if cw.name not in ('walk','run') else 1
        rec=cw._slot('root',f)
        rec['l']=tuple(np.array(rec['l'])+cw.info.local_vec('root',(0,0,h*a)))
    cw._exact_bones.add('root')


def crown(m):
    # 五个直边的尖、尖上一颗圆珠；正中那个最高。里外两层墙，底下一道箍
    cy, n = -.312, 30
    a = np.arange(n) * 2 * np.pi / n
    k = np.abs((a / (2 * np.pi / 5) + .5) % 1 - .5) * 2                       # 0 = 尖，1 = 谷
    up = np.where(k < .74, (1 - k / .74), 0.) ** 1.05
    top = .905 + up * (.052 + .016 * (np.cos(a) > .9))
    rings = []
    for r, z in [(.058, .852), (.0675, .856), (.0700, .866), (.0665, .874), (.0705, .886), (None, 0), (.060, .876)]:
        if r is None:
            f = .0725 + .016 * up; rings.append(np.stack([f * np.sin(a), cy - f * np.cos(a), top], 1))
            f = f - .010; rings.append(np.stack([f * np.sin(a), cy - f * np.cos(a), top - .004], 1)); continue
        rings.append(np.stack([r * np.sin(a), cy - r * np.cos(a), z + 0 * a], 1))
    V, F, UV = _sweep_rings(rings, closed_u=True)

    def gold(ctx, cur):
        x, y, z = ctx.pos.T; r = np.hypot(x, y - cy); inner = (r < .0665 + .11 * (z - .886)) & (z > .879)
        cur = mix(cur, '#ffe27e', aa_mask(np.maximum(np.abs(x + .026) - .010 - .05 * (z - .87), .880 - z), .002)[:, None])
        cur = mix(cur, '#f0a733', aa_mask(np.maximum(.030 + .10 * (z - .87) - x, .880 - z), .003)[:, None] * .8)
        cur = mix(cur, '#7a4316', aa_mask(np.abs(z - .8755) - .0022, .0012)[:, None])
        return mix(cur, '#b06c1d', inner[:, None] * 1.)
    m.add(_wrap_part('cup', V, F, UV, Skin('#ffcb45', gold, shade=.2), bone='head'))
    for i in range(5):
        t = i * 2 * np.pi / 5; r = .0885; z = .962 + .016 * (i == 0)
        m.add(strip_decal(lathe_part(f'pearl{i}', Skin('#ffd857', gradient('#f0a733', axis=(0, 0, -1), lo=-z, hi=-z + .012)),
              [(z - .012, 0), (z - .006, .0125), (z + .005, .0130), (z + .013, 0)], c=(r * np.sin(t), cy - r * np.cos(t)), segs=6, bone='head'), bins=6))


def build():
    m = Mon('trophytiger', gait='quad', energy=.92, plant=True, habit='ear_flick', ear_soft=.44, attack_style='lunge')
    quad_rig(m, hip=(0, .205, .40), chest=(0, -.16, .43), top=(0, -.30, .87), legs=(.124, -.165, .235, .33), tail=[TAIL[0], TAIL[3], TAIL[-1]])
    c = Clay(k=.042)
    c.tube([(0, .200, .398), (0, .04, .396), (0, -.13, .404)], r=[.150, .146, .160], ry=[.156, .152, .160], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.185, .410), (.158, .150, .162), bone='spine2', name='chest')
    c.tube([(0, -.125, .470), (0, -.185, .600), (0, -.225, .725)], r=[.160, .138, .125], bones=['spine2', 'spine2', 'head'], name='neck')
    PF, PB = (.080, .092, .051), (.077, .088, .049)
    c.ell((.122, -.150, .365), (.080, .098, .150), bone='leg.fl', both=True, k=.032, name='shoulder.fl')
    c.tube([(.130, -.155, .320), (.127, -.160, .220), (.123, -.170, .130), (.125, -.182, .060)], r=[.082, .071, .061, .059], bone='leg.fl', both=True, k=.022, name='leg.fl')
    pf = (.130, -.200, .049); c.ell(pf, PF, bone='leg.fl', both=True, k=.014, name='paw.fl')
    c.ell((.110, .205, .345), (.086, .118, .142), bone='leg.bl', both=True, k=.032, name='thigh.bl')
    c.tube([(.122, .222, .285), (.130, .268, .220), (.127, .292, .158), (.127, .288, .065)], r=[.086, .068, .056, .056], bone='leg.bl', both=True, k=.022, name='leg.bl')
    pb = (.133, .262, .047); c.ell(pb, PB, bone='leg.bl', both=True, k=.014, name='paw.bl')
    legs = [c.prim_id(n + s) for n in ('leg', 'paw') for s in ('.fl', '.fr', '.bl', '.br')] + [c.prim_id(n) for n in ('thigh.bl', 'thigh.br', 'shoulder.fl', 'shoulder.fr')]
    trunk = [c.prim_id(n) for n in ('torso', 'chest', 'neck')]
    WED = (1., 1., .93, .78, .52, .05)
    marks = [  # 背上四道楔子，从背脊往下收成尖（位置照侧面图量的）
        ([(0, -.070, .60), (.09, -.080, .57), (.155, -.110, .51), (.175, -.155, .445)], .030, WED),
        ([(0, .015, .56), (.09, .013, .54), (.148, .005, .47), (.150, -.010, .405)], .022, WED),
        ([(0, .105, .56), (.09, .104, .54), (.150, .098, .47), (.155, .085, .395)], .027, WED),
        ([(0, .195, .55), (.08, .194, .53), (.140, .190, .48), (.152, .186, .420)], .021, WED),
        # 屁股侧面两道，离尾巴根远远的
        ([(.105, .312, .430), (.155, .283, .385), (.190, .230, .335), (.196, .165, .305)], .022, LENS),
        ([(.120, .312, .325), (.165, .290, .290), (.186, .235, .250)], .017, LENS),
        ([(.150, .340, .188), (.175, .315, .175), (.180, .270, .160)], .012, LENS),
        # 肩上单独一道
        ([(.182, -.180, .505), (.172, -.262, .445), (.100, -.330, .382)], .019, (.05, .55, .95, 1., .75, .40, .03)),
        # 前腿三道爪痕：从外沿起，往里越来越细，走到一半就收尖
        ([(.200, -.090, .390), (.212, -.155, .345), (.188, -.222, .310), (.122, -.245, .288)], .021, LENS),
        ([(.190, -.095, .248), (.198, -.160, .228), (.168, -.220, .212), (.108, -.232, .203)], .017, LENS),
        ([(.176, -.105, .168), (.184, -.165, .152), (.158, -.222, .146), (.116, -.232, .143)], .011, LENS)]
    nape = [([(0, -.175, .705), (.055, -.165, .690), (.120, -.200, .640)], .015, WED), ([(0, -.135, .655), (.06, -.130, .640), (.140, -.170, .580)], .015, WED)]
    bib = smooth_poly([(0, .240), (.075, .262), (.114, .335), (.120, .420), (.108, .500), (.10, .70), (0, .72)], sym=True)
    skin = Skin(GOLD,
                gradient(LIGHT, axis=(0, 0, 1), lo=.36, hi=.60, alpha=.45, prim=trunk),
                field(SHADE, lambda x, y, z, n: np.maximum(np.abs(x) - .088 - .10 * (z - .10), z - .29), prim=legs, alpha=.7, soft=.022),      # 腿里侧深一号
                patch(MILK, shape='front', poly=bib, c=(0, -.1, 0), prim=trunk, back_cut=.10, depth=.4),
                field(MILK, lambda x, y, z, n: np.maximum(z - .292 - .012 * np.cos(y * 38 + .5), np.abs(x) - .140), prim=trunk),               # 肚皮
                field(MILK, lambda x, y, z, n: np.maximum((np.hypot(x / .070, (z - .285) / .092) - 1) * .06, .18 - y), prim=trunk),            # 尾巴底下
                field(MILK2, lambda x, y, z, n: np.maximum(np.maximum(z - .258, np.abs(x) - .10), -.02 * (n[:, 2] < -.2)), prim=trunk, alpha=.7),
                slashes(c, BAND, marks), slashes(c, BAND, nape),
                field(MILK, lambda x, y, z, n: z - .083 - .010 * np.cos(x * 70), prim=[c.prim_id('paw' + s) for s in ('.fl', '.fr', '.bl', '.br')] + [c.prim_id('leg' + s) for s in ('.fl', '.fr', '.bl', '.br')]),
                strokes(INK, paw_toes(pf, PF) + paw_toes(pb, PB), w=.0062), shade=.20)
    body = m.add(c.build('body', skin, tris=1500, voxel=.009, face=False))

    # 头：圆脑门、短嘴筒，脸颊两边四个往外往后炸的尖
    h = Clay(k=.034)
    h.ell((0, -.300, .725), (.178, .165, .140), bone='head', name='skull')
    h.ell((0, -.318, .628), (.180, .148, .106), bone='head', name='cheek')
    h.ell((0, -.445, .612), (.098, .090, .070), bone='head', k=.032, name='muzzle')
    h.ell((0, -.496, .648), (.046, .038, .030), bone='head', k=.030, name='nose')
    h.ell((0, -.410, .545), (.102, .088, .056), bone='head', k=.040, name='jaw')
    RUFF = [((.130, -.300, .745), (.192, -.262, .722), (.250, -.180, .690), .052), ((.135, -.300, .670), (.188, -.255, .635), (.236, -.185, .588), .050),
            ((.120, -.305, .600), (.160, -.265, .562), (.186, -.215, .518), .046), ((.090, -.330, .555), (.112, -.305, .522), (.126, -.270, .492), .036)]
    for i, (p, q, t, r) in enumerate(RUFF):
        lock(h, [p, q, t], r, bone='head', name=f'ruff{i}.L', both=True, tip=.003, k=.018)
    face_p = [h.prim_id(n) for n in ('skull', 'cheek', 'muzzle', 'nose', 'jaw')]; ruff_p = [h.prim_id(f'ruff{i}.{s}') for i in range(4) for s in 'LR']
    # 奶白：下半张脸连着两边的炸毛，内沿是一条从眼睛外侧绕到嘴角上面的弧
    milk = smooth_poly([(0, .40), (.30, .42), (.30, .765, 1), (.196, .768), (.172, .730), (.160, .670), (.130, .622), (.095, .612), (.062, .634), (.030, .668), (0, .670)], sym=True)
    face_marks = [
        ([(0, -.42, .850), (.045, -.41, .846), (.092, -.39, .832)], .0135, (1., 1., .92, .75, .5, .05)),              # 王字上面一横
        ([(0, -.45, .803), (.035, -.45, .800), (.068, -.44, .796)], .0125, (1., .9, .7, .5, .3, .05)),                 # 下面一横
        ([(0, -.41, .858), (0, -.45, .810), (0, -.47, .762)], .0170, (.8, .85, 1., .85, .5, .05)),                      # 一竖，往鼻梁收尖
        ([(.040, -.465, .745), (.066, -.452, .766), (.105, -.425, .777)], .0125, (.25, .8, 1., 1., .9, .55)),              # 眉毛
        ([(.158, -.42, .722), (.160, -.42, .684), (.143, -.43, .660), (.106, -.44, .655)], .0135, LENS),                # 脸颊里面一弯
        ([(.184, -.38, .738), (.196, -.38, .690), (.176, -.40, .632), (.120, -.43, .604)], .0170, LENS)]                # 外面一弯，绕到侧面
    back = [([(0, -.20, z0), (.055, -.18, z0 - .006), (.128, -.19, z0 - .046)], .0145, WED) for z0 in (.835, .775)] + \
           [([(.150, -.22, .800), (.172, -.24, .765), (.178, -.27, .720)], .013, LENS)]
    hk = Skin(GOLD, gradient(LIGHT, axis=(0, 0, 1), lo=.68, hi=.84, alpha=.5),
              patch(MILK, shape='front', poly=milk, c=(0, -.30, 0), depth=.6, back_cut=-1),
              crop_ell(MILK, (.090, -.33, .716), (.052, .056), prim=face_p),
              field(MILK2, lambda x, y, z, n: np.maximum(z - .532 - .55 * np.maximum(np.abs(x) - .06, 0), -.2 - n[:, 2] * -1 - 1), alpha=.0),
              field(MILK2, lambda x, y, z, n: np.where(n[:, 2] < -.55, -.01, .01), prim=ruff_p + [h.prim_id('jaw')], alpha=.7),
              slashes(h, BAND, face_marks), slashes(h, BAND, back))
    head = m.add(h.build('head', hk, tris=1180, voxel=.008, face=False)); head_first(m, head)
    face(m, head, style='bead', at=(0, -.49, .708), size=(.050, .068), gap=.080, iris=INK, pupil=INK, rim=INK, mouth=None, cheek=None, brow=None, nose=None, skin_col=MILK)
    own_eyes(m, head, (0, -.49, .706), .080, (.052, .076), offset=.0060, draw=lambda cv, sd: eye_art(
        cv, sd, .0185, .0290, sclera='#3a2621', ink=INK, ir=(.0185, .029), pupil=None, low=None, rim=.0045,
        hl=((-.12, .42, .42, .32),), under=(), lines=()) or cv.fill(np.maximum(cv.sd_ellipse(0, 0, .0160, .0262), cv.sd_ellipse(0, -.020, .0145, .0135)), '#75635b'))
    m.add(face_draw(head, (0, -.55, .600), [
        ('fill', [(-.052, .066), (-.040, .078), (0, .073), (.040, .078), (.052, .066), (.030, .040), (0, .031), (-.030, .040)], INK),
        ('fill', [(-.045, .065), (-.034, .072), (0, .067), (.034, .072), (.045, .065), (.026, .044), (0, .036), (-.026, .044)], '#6d4640'),
        ('oval', (-.016, .064, .015, .0045), '#a98379'),
        ('line', [(0, .034), (0, .002)], .0066, INK),
        ('fill', [(.046, -.018), (.060, -.054), (.074, -.014)], '#ffc93f'), ('line', [(.046, -.017), (.060, -.054), (.074, -.012)], .0052, INK),
        ('line', [(-.100, .022), (-.093, .004), (-.062, -.016), (-.026, -.013), (0, .003), (.026, -.013), (.062, -.016), (.093, .004), (.100, .022)], .0082, INK, .3)], n=10, offset=.0036))

    # 圆耳朵：朝前外，根上厚
    e = Puff([(-.050, -.040), (-.058, .020), (-.048, .072), (-.022, .108), (.012, .116), (.044, .090), (.060, .040), (.056, -.040)],
             at=(.140, -.232, .800), dir=(.36, .02, 1), face=(.62, -1, .05), thick=.066, rim=.020, cup=.26)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .09), both=True)
    m.add(e.part('ear.L', Skin(GOLD, e.fill(MILK2, [(-.034, -.020), (-.036, .024), (-.028, .062), (-.008, .086), (.016, .088), (.034, .066), (.040, .028), (.036, -.020)], sides='front'),
                               e.fill(MILK, [(-.022, -.020), (-.024, .024), (-.016, .060), (.004, .080), (.020, .080), (.034, .060), (.038, .026), (.034, -.020)], sides='front'),
                               e.fill(GOLD, [(-.060, -.040), (-.046, .036), (-.022, .044, 1), (-.028, .028), (-.010, .024, 1), (-.020, .010), (-.004, -.002, 1), (-.012, -.040)], sides='front')),
                 bone='ear.L', tris=150), both=True)
    crown(m)
    tail_tube(m, body, TAIL, [.043, .040, .038, .037, .037, .038, .041, .045, .045], ['tail1', 'tail2'],
              Skin(GOLD, gradient(SHADE, axis=(0, 1, 0), lo=.34, hi=.44, alpha=.5), stripes(BAND, count=6, width=.46, u0=.10, u1=.84), tip(BAND, start=.865, soft=.006)), segs=9, samples=26, cap=.9)
    wrap_up(m, {'body': 1., 'head': 1.45, 'tail': .7, 'ear*': .7, 'cup': .7, 'pearl*': .4})

    def extra(cw):
        look_around(cw, 34, 3)
    return clip_tweak(gait(m, .33, .11, wag=.12), extra)
