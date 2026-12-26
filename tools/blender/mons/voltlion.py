# 插头狮：金毛的大狮子，脸外面一大圈靛蓝的鬃毛一绺压一绺，胸前收成一个尖；鬃毛后面立着紫色光环，额头两只小弯角，尾巴是电线，绕一圈再翘起一个插头
# 能骑着跑：背平平的一段，座位在 body / spine2 交界的背脊上（0, .10, .500）
from kit import *
from kit.parts import _sweep_rings, _tube_mesh, _wrap_part
from mons._mane38 import Mane
from mons._mon35 import eye_art, own_eyes
from mons._mon38 import LENS, gait, slashes
from mons._mon40 import crop_ell, field, head_first, look_around, wrap_up

GOLD, LIGHT, SHADE, MILK, MILK2, LINE = '#fac640', '#ffd866', '#d99c3a', '#fff2cd', '#e6d1a0', '#6a4015'
MANE, MANE2, DARK, INK = '#666fb4', '#7d86c8', '#4c5296', '#2c2c58'
PURPLE, HORN = '#6b57a6', '#8a67b4'
ROOT, EV = np.array([0, .262, .392]), np.array([-.65, .76, 0.])
# 电线在一个斜斜的竖面里画：(往外走多远, 高度, 离开这个面多远)。先往下兜，绕一圈，再往上翘
WIRE = [ROOT - (0, .05, -.01)] + [ROOT * (1, 1, 0) + EV * s + np.array([.76, .65, 0]) * o + (0, 0, z) for s, z, o in [
    (.040, .358, 0), (.108, .336, .004), (.172, .356, .010), (.200, .420, .014), (.174, .488, .010), (.116, .508, .000), (.066, .474, -.012),
    (.066, .412, -.024), (.120, .380, -.032), (.188, .398, -.032), (.236, .462, -.024), (.240, .535, -.012), (.210, .592, -.004)]]


def plug(m):
    V, F, UV = _tube_mesh(WIRE, .0190, segs=6, samples=25, round_cap=0)
    m.add(strip_decal(_wrap_part('wire', V, F, UV, Skin(MANE, field(DARK, lambda x, y, z, n: .01 * (n[:, 2] > -.25) - .005, alpha=.75)), bones=['tail1', 'tail2']), bins=14))
    p = np.array(WIRE[-1]); d = unit(np.array([.16, -.24, .90])); side = unit(np.cross(d, EV)); up = np.cross(side, d); rings = []
    n = 10
    for h, r in [(-.030, .020), (-.020, .029), (.010, .034), (.022, .037), (.034, .054), (.052, .060), (.086, .058), (.104, .050), (.108, .034)]:
        rings.append([p + h * d + r * (np.cos(t) * side + np.sin(t) * up) for t in np.arange(n) * 2 * np.pi / n])

    def tone(ctx, cur):
        h = (ctx.pos.astype(float) - p) @ d; a = (ctx.pos.astype(float) - p) @ up
        for q in (-.012, -.001, .010): cur = mix(cur, INK, (aa_mask(np.abs(h - q) - .0022, .0015))[:, None] * .9)
        cur = mix(cur, INK, aa_mask(np.abs(h - .0265) - .0020, .0015)[:, None] * .7)
        return mix(cur, MANE2, aa_mask(np.maximum(np.abs(h - .066) - .020, np.abs(a - .034) - .007), .003)[:, None] * .9)
    m.add(_wrap_part('socket', *_sweep_rings(rings), Skin(MANE, tone), bone='tail2'))
    for i in (-1, 1):
        a = p + i * .024 * up + d * .098
        m.add(strip_decal(_wrap_part('pin' + str(i), *_tube_mesh([a, a + d * .052, a + d * .068], [.0115, .0115, .0070], segs=6, samples=3, round_cap=0),
                                     Skin('#c9cdd4', gradient('#8f929c', axis=(0, 0, -1), lo=-(p + d * .13)[2], hi=-(p + d * .10)[2])), bone='tail2'), bins=6))


def mane_core():
    """鬃毛的底子，几颗球；脸上挨着它的地方要画线，所以先于脸做好"""
    F = Mane(k=.055); F0 = F.leaf
    F.leaf = lambda *a, n=5, **k: F0(*a, n=n, **k)
    F.ball((0, -.170, .640), (.212, .150, .215), name='core')
    F.ball((0, -.225, .785), (.165, .150, .112), name='crown')
    F.ball((.105, -.175, .560), (.148, .140, .150), name='jowl', both=True)
    F.ball((0, -.285, .470), (.168, .125, .135), name='bib')
    return F


def mane(m, F):
    lo = dict(shade=.30, low=(0, 0, -1)); hi = dict(shade=.30, tone=1)
    # 第一层：贴着脸往外长的一圈，盖住脸的边（颜色亮一点）
    F.leaf([(0, -.375, .480), (0, -.402, .400), (0, -.365, .325)], .074, .034, hug=.35, n=6, **hi)
    F.leaf([(.070, -.365, .495), (.114, -.372, .420), (.122, -.325, .348)], .060, .032, both=True, hug=.35, **hi)
    F.leaf([(.118, -.330, .560), (.180, -.310, .500), (.212, -.250, .424)], .060, .034, both=True, hug=.35, **hi)
    F.leaf([(.135, -.310, .650), (.210, -.280, .610), (.255, -.215, .550)], .058, .034, both=True, hug=.35, **hi)
    # 胸口：外一层收成正中一个尖
    F.leaf([(0, -.345, .440), (0, -.366, .350), (0, -.310, .262)], .096, .034, hug=.35, n=6, shade=0)
    F.leaf([(.090, -.320, .450), (.108, -.322, .372), (.086, -.270, .298)], .066, .034, both=True, hug=.35, **lo)
    F.leaf([(.150, -.255, .500), (.186, -.240, .425), (.172, -.185, .358)], .068, .036, both=True, hug=.35, **lo)
    # 两侧往外往后翘的大尖（正面轮廓上的那几个）
    F.leaf([(.150, -.190, .620), (.235, -.170, .565), (.274, -.115, .490)], .070, .040, both=True, hug=.32, n=6, **lo)
    F.leaf([(.140, -.180, .730), (.218, -.165, .705), (.272, -.110, .664)], .066, .040, both=True, hug=.32, n=6, **lo)
    F.leaf([(.105, -.215, .800), (.165, -.195, .806), (.208, -.135, .806)], .058, .038, both=True, hug=.32, **lo)
    # 头顶：三绺往后上方翘的尖，中间那绺最高
    F.leaf([(-.030, -.330, .825), (-.088, -.300, .888), (-.128, -.235, .918)], .056, .038, hug=.22, n=6, shade=.28, low=(-1, 0, -.6))
    F.leaf([(.012, -.335, .840), (.006, -.300, .908), (.040, -.225, .944)], .058, .040, hug=.22, n=6, shade=.28, low=(-1, 0, -.4))
    F.leaf([(.050, -.320, .830), (.104, -.275, .882), (.150, -.205, .896)], .056, .038, hug=.22, n=6, shade=.28, low=(1, 0, -1))
    F.leaf([(.055, -.230, .850), (.120, -.180, .872), (.166, -.110, .866)], .062, .036, both=True, hug=.28, **lo)
    F.leaf([(0, -.19, .865), (.012, -.100, .866), (.020, -.030, .835)], .076, .036, hug=.35, **lo)
    # 额头：两角之间压着一绺尖，两边往耳朵那边撇
    F.leaf([(0, -.345, .815), (0, -.425, .790), (0, -.455, .712)], .066, .026, hug=.20, shade=.0, tone=1)
    F.leaf([(.045, -.335, .815), (.105, -.378, .778), (.150, -.372, .700)], .050, .026, both=True, hug=.20, tone=1, shade=.28)
    # 后面：四排压着肩膀往下的尖，上一排盖住下一排的根。左右故意错开、有高有低：对称了远看像背后又长一张脸
    F.leaf([(-.020, -.070, .845), (-.034, -.012, .785), (-.030, .012, .706)], .072, .036, hug=.45, **lo)
    F.leaf([(.100, -.085, .800), (.128, -.030, .735), (.122, .000, .655)], .070, .036, hug=.45, **lo)
    F.leaf([(-.110, -.090, .765), (-.146, -.040, .690), (-.150, -.008, .612)], .070, .036, hug=.45, **lo)
    F.leaf([(.020, -.050, .720), (.034, .002, .650), (.026, .020, .570)], .074, .036, hug=.45, **lo)
    F.leaf([(.160, -.095, .680), (.200, -.045, .615), (.206, -.018, .535)], .068, .036, hug=.45, **lo)
    F.leaf([(-.062, -.045, .650), (-.078, .002, .585), (-.082, .016, .505)], .072, .034, hug=.45, **lo)
    F.leaf([(-.165, -.095, .640), (-.200, -.045, .570), (-.200, -.022, .490)], .066, .036, hug=.45, **lo)
    F.leaf([(.090, -.050, .600), (.108, .000, .540), (.104, .010, .470)], .068, .034, hug=.45, **lo)
    F.leaf([(.150, -.080, .550), (.178, -.050, .480), (.168, -.035, .412)], .064, .034, both=True, hug=.45, **lo)

    def tones(ctx, cur):
        return mix(cur, DARK, (smoothstep(.62, .40, ctx.pos[:, 2].astype(float)) * .60)[:, None])
    for q in F.parts('mane', Skin(MANE, tones, shade=.35), 400, [F.tones([MANE, MANE2], DARK)]): m.add(q)
    # 光环：鬃毛后面立着，上边朝前歪
    rings = []; tl = math.radians(17)
    for a in np.arange(28) * 2 * np.pi / 28:
        n = np.array([np.sin(a), -np.cos(a) * np.sin(tl), np.cos(a) * np.cos(tl)]); f = np.array([0, np.cos(tl), np.sin(tl)])
        rings.append([np.array([0, -.040, .762]) + n * (.252 - .014 * np.cos(a) ** 2 + .0135 * np.cos(t)) + f * .011 * np.sin(t) for t in np.arange(4) * np.pi / 2 + np.pi / 4])
    m.add(strip_decal(_wrap_part('halo', *_sweep_rings(rings, closed_u=True), Skin('#a884d2', shade=.2), bone='head', glow=.30, line=.8), bins=7))


def build():
    m = Mon('voltlion', gait='quad', plant=True, energy=.88, ear_soft=.4, habit='look', attack_style='lunge')
    quad_rig(m, hip=(0, .200, .355), chest=(0, -.170, .375), top=(0, -.275, .84), legs=(.124, -.180, .235, .30), tail=[WIRE[1], WIRE[6], WIRE[-1]])
    c = Clay(k=.040)
    c.tube([(0, .185, .356), (0, .04, .354), (0, -.13, .358)], r=[.148, .142, .152], ry=[.148, .146, .150], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.175, .370), (.156, .140, .160), bone='spine2', name='chest')
    c.tube([(0, -.130, .415), (0, -.170, .520), (0, -.190, .620)], r=[.140, .112, .105], bones=['spine2', 'head'], name='neck')
    PF, PB = (.068, .088, .047), (.062, .082, .044)
    c.ell((.124, -.155, .335), (.074, .092, .130), bone='leg.fl', both=True, k=.030, name='shoulder.fl')
    c.tube([(.130, -.160, .290), (.126, -.168, .200), (.122, -.175, .120), (.124, -.185, .055)], r=[.073, .060, .052, .051], bone='leg.fl', both=True, k=.020, name='leg.fl')
    pf = (.130, -.206, .046); c.ell(pf, PF, bone='leg.fl', both=True, k=.012, name='paw.fl')
    c.ell((.108, .195, .315), (.082, .108, .130), bone='leg.bl', both=True, k=.030, name='thigh.bl')
    c.tube([(.118, .210, .260), (.124, .250, .200), (.120, .268, .145), (.120, .262, .060)], r=[.078, .058, .046, .046], bone='leg.bl', both=True, k=.020, name='leg.bl')
    pb = (.126, .240, .043); c.ell(pb, PB, bone='leg.bl', both=True, k=.012, name='paw.bl')
    legs = [c.prim_id(n + s) for n in ('leg', 'paw') for s in ('.fl', '.fr', '.bl', '.br')] + [c.prim_id(n) for n in ('thigh.bl', 'thigh.br', 'shoulder.fl', 'shoulder.fr')]
    trunk = [c.prim_id(n) for n in ('torso', 'chest', 'neck')]
    WED = (1., 1., .95, .80, .50, .05)
    marks = [  # 背上两道、屁股侧面两道、前腿外侧两道细楔子
        ([(0, .040, .50), (.08, .040, .485), (.138, .034, .43), (.150, .020, .372)], .019, WED),
        ([(0, .125, .50), (.08, .125, .485), (.138, .122, .43), (.150, .112, .385)], .018, WED),
        ([(.095, .285, .425), (.140, .262, .390), (.178, .205, .325)], .019, LENS),
        ([(.120, .300, .325), (.160, .272, .300), (.186, .215, .268)], .015, LENS),
        ([(.178, -.105, .212), (.188, -.165, .192), (.160, -.222, .182), (.112, -.235, .178)], .0145, LENS),
        ([(.166, -.110, .150), (.176, -.170, .137), (.150, -.225, .131), (.112, -.235, .130)], .0105, LENS)]
    feet = [c.prim_id('paw' + s) for s in ('.fl', '.fr', '.bl', '.br')]
    skin = Skin(GOLD, gradient(LIGHT, axis=(0, 0, 1), lo=.30, hi=.52, alpha=.5, prim=trunk),
                field(SHADE, lambda x, y, z, n: np.maximum(np.abs(x) - .086 - .10 * (z - .10), z - .27), prim=legs, alpha=.7, soft=.022),
                field(MILK2, lambda x, y, z, n: np.maximum(z - .270 - .010 * np.cos(y * 34), np.abs(x) - .128), prim=trunk),
                field(MILK2, lambda x, y, z, n: np.maximum((np.hypot(x / .118, (z - .300) / .115) - 1) * .1, y + .10), prim=trunk),          # 胸口
                field(MILK2, lambda x, y, z, n: np.maximum((np.hypot(x / .066, (z - .250) / .080) - 1) * .06, .17 - y), prim=trunk),        # 屁股底下
                slashes(c, PURPLE, marks),
                field(SHADE, lambda x, y, z, n: z - .020, prim=feet, alpha=.7, soft=.008),
                strokes(LINE, paw_toes(pf, PF) + paw_toes(pb, PB), w=.0062), shade=.20)
    body = m.add(c.build('body', skin, tris=1180, voxel=.009, face=False))

    # 脸：窄额头、长嘴筒，从鬃毛里伸出来
    F = mane_core(); h = Clay(k=.032)
    h.ell((0, -.315, .640), (.134, .135, .130), bone='head', name='skull')
    h.ell((0, -.345, .570), (.122, .118, .095), bone='head', name='cheek')
    h.ell((0, -.420, .560), (.080, .080, .062), bone='head', k=.030, name='muzzle')
    h.ell((0, -.472, .592), (.036, .030, .020), bone='head', k=.018, name='nose')
    h.ell((0, -.395, .508), (.070, .068, .040), bone='head', k=.034, name='jaw')
    head = m.add(h.build('head', Skin(GOLD, gradient(SHADE, axis=(0, 0, -1), lo=-.60, hi=-.52, alpha=.7),
                 patch(MILK, shape='front', c=(0, -.40, 0), poly=smooth_poly([(0, .44), (.060, .462), (.086, .510), (.086, .560), (.066, .598), (.036, .612), (0, .612)], sym=True), depth=.3, back_cut=-1),
                 crop_ell(MILK, (.064, -.34, .652), (.040, .056)), crop_ell(MILK, (.060, -.34, .605), (.028, .040)),
                 field(SHADE, lambda x, y, z, n: np.maximum(np.abs(z - .652 + 18 * x * x) - .0026, np.abs(x) - .022), soft=.002, alpha=.8),
                 lambda ctx, cur: mix(cur, INK, aa_mask(np.asarray(F.base.eval(ctx.pos), float) - .0070, .0022)[:, None])), tris=580, voxel=.008, face=False)); head_first(m, head)
    mane(m, F)
    face(m, head, style='bead', at=(0, -.46, .650), size=(.034, .046), gap=.064, iris=LINE, pupil=LINE, rim=LINE, mouth=None, cheek=None, brow=None, nose=None, skin_col=MILK)
    own_eyes(m, head, (0, -.46, .650), .064, (.036, .050), offset=.0042, draw=lambda cv, sd: eye_art(
        cv, sd, .0140, .0205, sclera='#5e3716', ink='#4c2a10', ir=(.014, .0205), pupil=None, low=None, rim=.003,
        hl=((-.10, .40, .40, .32),), under=(), lines=()) or cv.fill(np.maximum(cv.sd_ellipse(0, 0, .0118, .0182), cv.sd_ellipse(0, -.014, .0105, .0098)), '#a87a3c'))
    m.add(face_draw(head, (0, -.50, .555), [
        ('fill', [(-.042, .048), (-.032, .056), (0, .051), (.032, .056), (.042, .048), (.022, .024), (0, .017), (-.022, .024)], INK),
        ('fill', [(-.036, .047), (-.027, .051), (0, .046), (.027, .051), (.036, .047), (.019, .028), (0, .022), (-.019, .028)], '#5a4f92'),
        ('oval', (-.014, .044, .011, .0035), '#8b83bd'),
        ('line', [(0, .020), (0, -.006)], .0058, INK),
        ('fill', [(-.058, -.014), (-.045, -.050), (-.028, -.014)], '#b08fdc'), ('line', [(-.058, -.014), (-.045, -.050), (-.028, -.014)], .0044, INK),
        ('line', [(-.074, -.004), (-.062, -.016), (-.034, -.016), (0, -.005), (.034, -.016), (.060, -.014), (.076, .004)], .0070, INK, .3)], n=9, offset=.0042))

    # 圆耳朵：半埋在鬃毛里，在角的外后面
    e = Puff([(-.030, -.030), (-.042, .010), (-.034, .044), (-.004, .060), (.028, .048), (.040, .014), (.032, -.030)],
             at=(.138, -.330, .700), dir=(.62, .05, 1), face=(.45, -1, .1), thick=.046, rim=.012, cup=.24)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .05), both=True)
    m.add(e.part('ear.L', Skin(GOLD, e.fill(SHADE, [(-.022, -.010), (-.028, .014), (-.020, .036), (0, .046), (.020, .036), (.028, .012), (.022, -.012)], sides='front'),
                               e.fill(MILK2, [(-.014, -.012), (-.018, .012), (-.010, .030), (.004, .038), (.018, .030), (.024, .010), (.018, -.012)], sides='front')), bone='ear.L', tris=110), both=True)
    # 小弯角：细月牙，尖往里勾
    m.add(strip_decal(_wrap_part('horn.L', *_tube_mesh([(.074, -.385, .700), (.093, -.412, .738), (.099, -.415, .776), (.080, -.404, .818)], [.024, .0235, .0165, .002], segs=7, samples=7, round_cap=0),
                      Skin(HORN, tip('#b79ad8', start=.35, soft=.4)), bone='head'), bins=8), both=True)
    plug(m)
    wrap_up(m, {'body': 1., 'head': 1.6, 'mane': .8, 'mane_tips': .8, 'ear*': .7, 'halo': .4, 'wire': .5, 'socket': .8, 'pin*': .3, 'horn*': .6})

    def extra(cw):
        look_around(cw, -24, 3)
    return clip_tweak(gait(m, .30, .10, wag=.14, tails=('tail1',)), extra)
