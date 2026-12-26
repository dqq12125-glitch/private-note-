# 醒狮：橘红身子、黄条纹的大狮子，脸外一大圈一卷压一卷的珊瑚红鬃毛，额上戴整片的金冠，头顶后面浮着一个白亮的光环，背脊一排小火苗，S 形长尾巴顶着一团火
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mon35 import eye_art, own_eyes
from mons._mon34 import thin_decals
from mons._mon38 import slashes, trim_decals
from kit.motion import clip_tweak
from mons._mon40 import field, head_first, look_around
from mons._mon70b_golem import lathe, line
from mons._mon70b_plate import plate
from mons._mon70b_uv import flatten, straight
from mons._rw1_locks import Weave, comb, locks_on

V3 = lambda *a: np.asarray(a[0] if len(a) == 1 else a, float)
FUR, DEEP, LIT = '#e2481c', '#b5321a', '#f4672e'
CREAM, CREAM2, LINE = '#fdc98d', '#f0a163', '#54190f'
FACE, FACE2 = '#ef7850', '#d2552f'
GOLD, GOLDHI, GOLDLO = '#fbcb3a', '#ffe98c', '#e39a22'
YEL = '#ffd55a'
TAIL, TAILHI = '#e4644a', '#f79a7c'

TPTS = [(0, .195, .375), (.014, .300, .290), (.048, .425, .292), (.072, .492, .395), (.072, .435, .505), (.066, .398, .592)]


def fold(e, f):
    """左右共用贴图：不管哪一边的点，都翻到 +x 那一边再问颜色"""
    class C: pass

    def g(ctx, cur):
        c = C(); c.__dict__.update({k: getattr(ctx, k, None) for k in ('nrm', 'prim', 'uv')})
        P = np.array(ctx.pos, float); sgn = np.sign(P[:, 0]) * np.sign(e.o[0]); P[:, 0] *= np.where(sgn < 0, -1, 1); c.pos = P
        return f(c, cur)
    return g


# ---- 鬃毛：一绺一绺扫出来的火焰卷，大卷叠小卷，外缘甩出尖 ----
HOT = dict(pale='#ffb996', light='#fb9674', mid='#ee6c4e', deep='#c23a2a', line='#5e1c10')     # 珊瑚红的卷
RED = ('#e8523a', '#fa8c6c', '#bd3427')
BLAZE = dict(pale='#fb8d6c', light='#f06a4a', mid='#de472f', deep='#ae2c20', line='#54150c')   # 深红的卷
PINK = ('#f68f72', '#ffc4a8', '#e0654b')


def MV(p):
    """鬃毛的坐标照泡泡狮量的，挪到醒狮这张矮一点、窄一点的脸上"""
    return (p[0] * .95, p[1] + .048, p[2] - .048)


def mane(m):
    k = Weave()
    core = (V3(*MV((0, -.175, .705))), V3(.200, .145, .220))
    k.solid.append(lambda P: (np.linalg.norm((P - core[0]) / core[1], axis=1) - 1) * .15)
    k.solid.append(lambda P: (np.linalg.norm((P - V3(*MV((0, -.305, .680)))) / V3(.140, .145, .140), axis=1) - 1) * .14)
    sp, hot, blaze = {}, {}, {}

    def curl(tone, nm, root, c, n, R, w, **kw):
        kw['per'] = kw.get('per', 9); kw['k'] = kw.get('k', 4); kw['sides'] = 7 if nm[0] in 'fs' else 6; kw.setdefault('turns', 1.0)
        cc = k.curl(nm, MV(root), MV(c), n, R, w=w, **kw)
        tone[k.names[nm]] = {'c': cc, 'sd': len(k.names) * .37, **(PA if tone is hot else PB)}

    def flick(tone, nm, pts, w, n, side, **kw):
        kw['rings'] = kw.get('rings', 7); kw['sides'] = kw.get('sides', 6); paint = kw.pop('paint', PF)
        k.flick(nm, [MV(p) for p in pts], w, n, side, **kw)
        tone[k.names[nm]] = {'sd': len(k.names) * .37, **paint}
    PA = dict(b=.56, L=.40, n=3., ridge=.62); PB = dict(b=.66, L=.46, n=3., ridge=.66, ring='mid', r=.16); PF = dict(b=.60, L=.42, n=3., ridge=.55, r=.14)
    # 额头两边往后掠的火舌（正中让给金冠）
    flick(hot, 'p1', [(-.030, -.300, .870), (-.066, -.262, .945), (-.090, -.185, .990), (-.120, -.080, .965)], [.046, .066, .060, .006], (-.10, -.55, .84), (-.9, 0, .3), rings=7, sides=6)
    flick(blaze, 'p2', [(-.070, -.300, .840), (-.140, -.262, .895), (-.190, -.180, .915), (-.230, -.085, .885)], [.040, .058, .052, .005], (-.45, -.55, .70), (-.7, 0, .6), rings=7)
    flick(blaze, 'p3', [(.035, -.300, .875), (.085, -.245, .950), (.095, -.170, .985), (.082, -.075, 1.000)], [.046, .062, .048, .005], (.10, -.55, .84), (.9, 0, .3), rings=7)
    # 脸两边一圈大卷（两边一样）
    curl(hot, 'f1', (.060, -0.247, .860), (.192, -0.210, .876), (.55, -.68, .48), .056, (.030, .058, .032, .014), s=1, both=True, sides=6, per=10)
    curl(blaze, 'f2', (.150, -0.232, .762), (.268, -0.184, .728), (.72, -.68, .12), .058, (.036, .062, .033, .015), s=-1, both=True, sides=6, per=10)
    curl(hot, 'f3', (.135, -0.224, .690), (.250, -0.224, .590), (.66, -.74, .0), .060, (.038, .064, .034, .015), s=-1, both=True, sides=6, per=10)
    curl(blaze, 'f4', (.078, -0.262, .600), (.150, -0.294, .472), (.42, -.90, .05), .052, (.028, .054, .033, .019), s=-1, ap=130, both=True, sides=6, per=10)
    # 大卷中间夹小卷
    curl(blaze, 'm1', (.150, -0.227, .830), (.262, -0.194, .806), (.80, -.55, .25), .030, (.020, .032, .020, .010), s=-1, both=True, k=3, per=7)
    curl(hot, 'm2', (.175, -0.212, .660), (.288, -0.174, .650), (.88, -.45, .0), .032, (.020, .034, .021, .010), s=1, both=True, k=3, per=7)
    # 侧后面一圈
    curl(blaze, 's1', (.100, -.195, .905), (.214, -.090, .826), (.80, .32, .50), .060, (.042, .070, .033, .015), s=1, both=True)
    curl(hot, 's2', (.180, -.205, .755), (.260, -.095, .660), (.92, .34, .0), .060, (.042, .070, .033, .015), s=1, both=True)
    curl(blaze, 's3', (.165, -.205, .625), (.212, -.120, .515), (.86, .34, -.15), .052, (.040, .064, .030, .013), s=1, both=True)
    # 后脑勺：几大绺从头顶往下梳，末尾打卷，最下面几绺是尖的
    curl(hot, 'b1', (.030, -.155, .940), (-.106, -.010, .780), (-.36, .86, .30), .062, (.060, .094, .038, .016), s=1)
    curl(blaze, 'b2', (.010, -.100, .925), (.122, .000, .714), (.40, .91, .12), .062, (.060, .096, .038, .016), s=-1)
    curl(hot, 'b3', (.000, -.035, .805), (-.124, -.004, .600), (-.42, .90, .0), .058, (.060, .094, .036, .015), s=1)
    flick(blaze, 'b4', [(.03, -.04, .70), (.026, .014, .60), (.050, .030, .51), (.026, .050, .420)], [.076, .086, .060, .005], (0, 1, .05), (1, 0, 0))
    flick(hot, 'b5', [(.12, -.06, .60), (.155, -.030, .53), (.165, -.012, .470), (.200, .012, .425)], [.058, .062, .042, .005], (.5, .85, 0), (1, 0, 0), both=True)
    flick(hot, 'c0', [(.012, -.260, .900), (.010, -.200, .962), (.004, -.110, .950), (-.006, -.020, .880)], [.050, .066, .062, .010], (0, .35, .94), (1, 0, 0))
    # 外缘往后上方甩出去的火尖
    flick(hot, 'w1', [(.070, -.170, .910), (.150, -.090, .945), (.215, -.040, .940), (.270, .000, .985)], [.050, .050, .028, .003], (.3, .4, .9), (.5, .6, -.2), both=True)
    flick(blaze, 'w2', [(.150, -.090, .770), (.235, -.030, .762), (.305, .010, .790), (.330, .020, .870)], [.040, .044, .028, .003], (.55, .82, .1), (0, 0, 1), both=True)
    flick(hot, 'w3', [(.160, -.110, .600), (.235, -.060, .565), (.300, -.030, .575), (.335, -.020, .630)], [.036, .040, .026, .003], (.6, .75, -.1), (0, 0, 1), both=True)
    # 胸前那把火胡子
    flick(blaze, 'bib', [(0, -.368, .565), (0, -.400, .482), (.008, -.386, .405), (.036, -.356, .318)], [.070, .074, .046, .003], (0, -1, .15), (1, 0, 0), thick=.55, sides=6,
          paint=dict(b=.50, L=.46, n=3., ridge=9., lo=-.90, hair=[(.0, .85, .45, .14, 'deep'), (.1, .9, -.45, .14, 'deep'), (.25, .95, .0, .10, 'pale')]))
    flick(hot, 'bibs', [(.046, -.330, .600), (.086, -.352, .510), (.092, -.346, .430), (.070, -.335, .362)], [.028, .048, .032, .003], (.35, -1, .1), (1, 0, 0), both=True)
    flick(blaze, 'bibt', [(.040, -.345, .520), (.038, -.372, .450), (.052, -.366, .392)], [.030, .030, .003], (.15, -1, .1), (1, 0, 0), both=True)
    # 里面一团底子，补缝
    A, B = 11, 8
    th = np.linspace(-np.pi, np.pi, A); ph = np.linspace(-1.35, np.pi / 2, B)
    V = np.array([[np.sin(t) * np.cos(q), -np.cos(t) * np.cos(q), np.sin(q)] for q in ph for t in th])
    F = np.array([q for i in range(B - 1) for j in range(A - 1) for q in ((i * A + j, i * A + j + 1, i * A + A + j + 1), (i * A + j, i * A + A + j + 1, i * A + A + j))])
    k.names['core'] = len(k.names)
    k._put(core[0] + V * core[1] * .97, unit(V / core[1]), np.full((len(V), 2), .5),
           np.stack([np.tile(th, B) * .15 * np.cos(np.repeat(ph, A)), np.repeat(ph, A) * .2], 1), F, k.names['core'], {'head': np.ones(len(V))})
    k.ink.append(np.ones(len(V)))
    sk = Skin(BLAZE['deep'], locks_on(k.names['core'], core[0], BLAZE), comb(HOT, hot), comb(BLAZE, blaze), k.contact('#8e2216', '#b03020', soft=(k.names['bibs'],)), shade=.30)
    p = k.part('mane', sk, margin=.022, ink_at=dict(bib=(.004, .022), bibs=(.006, .024)))
    m.add(p)


# ---- 火 ----
def fire(m, name, bulbs, tongues, z0, z1, bone, tris, center, k=.018):
    """一团火（一个整的零件，没有缝）：底下黄、中间橘、尖上红，交界是一道道往上窜的火舌"""
    c = Clay(k=k)
    for i, (p, r) in enumerate(bulbs):
        c.ell(p, r, bone=bone, name='b%d' % i)
    for i, (pts, r) in enumerate(tongues):
        c.tube(pts, r=r, bone=bone, name='t%d' % i)

    def tone(ctx, cur):
        P = np.asarray(ctx.pos, float); q = P - V3(*center); h = (P[:, 2] - z0) / (z1 - z0)
        a = np.arctan2(q[:, 0], -q[:, 1]) if len(bulbs) == 1 else q[:, 1] * 62
        s1 = np.abs(((a * 3 / math.pi + .3) % 1) - .5) * 2; s2 = np.abs(((a * 2.5 / math.pi + .1) % 1) - .5) * 2
        t = mix(rgb('#e8471a')[None], '#fb8a1f', smoothstep(.02, -.02, h - .40 - .30 * s2)[:, None])
        t = mix(t, '#ffd44a', smoothstep(.02, -.02, h - .14 - .36 * s1 ** 1.3)[:, None])
        return mix(t, '#fff0a0', smoothstep(.02, -.02, h - .02 - .20 * s1 ** 2)[:, None])
    p = c.build(name, Skin('#e8471a', tone, shade=0.), tris=tris, voxel=.0068, face=False)
    p.bone, p.w, p.glow, p.line = bone, None, .35, .8
    flatten(p); m.add(p)


# ---- 金冠 ----
def crown(m):
    """一整片弯着的金冠贴在额头上：中间一个高尖，肩上两个小尖，两头各一个尖"""
    top = [(-84, .775), (-70, .840), (-54, .782), (-46, .790), (-36, .882), (-25, .816), (-17, .796), (-9, .876), (0, .972)]
    top = top + [(-a, z) for a, z in top[:-1][::-1]]
    A = np.radians([a for a, _ in top]); C = V3(0, -.268, 0); N = len(A)
    zb = .692 + .040 * (np.abs(A) / math.radians(84)) ** 1.3; zt = np.array([z for _, z in top])

    def at(a, z, d):
        lean = 1 - .30 * max(z - .735, 0) * math.cos(a) ** 2 / .118 * .5 + .22 * max(z - .76, 0) * math.sin(a) ** 2 / .1 * .5
        return C + V3(math.sin(a) * (.136 + d) * lean, -math.cos(a) * (.112 + d - .30 * max(z - .73, 0)) * lean, z)
    V, F, Nn = [], [], []
    for a, b, t in zip(A, zb, zt):
        n = unit(V3(math.sin(a), -math.cos(a), .10))
        zm = b + (t - b) * .45
        V += [at(a, b, .004), at(a, zm, .006), at(a, t, -.004), at(a, zm, -.012), at(a, b, -.016)]
        Nn += [unit(n - V3(0, 0, .5)), n, unit(n + V3(0, 0, .6)), -n, unit(-n - V3(0, 0, .5))]
    for i in range(N - 1):
        for q in range(5):
            r = (q + 1) % 5; a, b, c, d = i * 5 + q, (i + 1) * 5 + q, (i + 1) * 5 + r, i * 5 + r
            F += [[a, b, c], [a, c, d]]
    F += [[0, 1, 2], [0, 2, 3], [0, 3, 4]]; e = (N - 1) * 5; F += [[e, e + 2, e + 1], [e, e + 3, e + 2], [e, e + 4, e + 3]]
    tips = np.radians([-72, -36, 0, 36, 72])

    def tone(ctx, cur):
        P = np.asarray(ctx.pos, float); a = np.arctan2(P[:, 0], -(P[:, 1] - C[1])); z = P[:, 2]
        b = .692 + .040 * (np.abs(a) / math.radians(84)) ** 1.3; tp = np.interp(a, A, zt)
        t = np.repeat(rgb(GOLD)[None], len(P), 0)
        k = tips[np.abs(a[:, None] - tips).argmin(1)]
        t = mix(t, GOLDLO, (smoothstep(.012, .028, a - k) * smoothstep(.034, .044, z - b))[:, None] * .75)          # 每个尖右半边暗
        t = mix(t, GOLDHI, (smoothstep(-.020, -.034, a - k) * smoothstep(-.13, -.11, a - k) * smoothstep(.040, .050, z - b) * smoothstep(-.004, -.014, z - tp))[:, None])
        t = mix(t, GOLDLO, (smoothstep(.010, .006, z - b))[:, None])
        t = mix(t, GOLDHI, (line(np.abs(z - b - .0235), .0052, .0016) * .8)[:, None])
        return mix(t, '#b8701a', (line(np.abs(z - b - .0345), .0021, .0014) * .85)[:, None])
    p = Part('crown', np.array(V), F, Skin(GOLD, tone, shade=.10), n=np.array(Nn), bone='head', line=.8, dense=1.1)
    flatten(p); p.glow = .10; m.add(p)


def halo(m):
    """光环：斜着浮在头顶，前面高后面低；外圈金边，里面一大圈白亮的光；头顶的毛从中间冒出来一点，平着看过去白光后面不露空"""
    t = math.radians(20); ax = V3(0, math.sin(t), math.cos(t)); c = V3(0, -.150, .982)
    x = V3(1, 0, 0); y = np.cross(ax, x); k = 24; prof = [(.100, -.005), (.262, -.007), (.268, .0), (.262, .007), (.100, .005)]
    V, N, F = [], [], []
    for i in range(k):
        a = 2 * math.pi * i / k; d = x * math.cos(a) + y * math.sin(a)
        for j, (r, z) in enumerate(prof):
            V.append(c + d * r + ax * z); N.append(unit([-d * .3 - ax, d * .5 - ax, d, d * .5 + ax, -d * .3 + ax][j]))
    for i in range(k):
        for j in range(5):
            a, b, e, f = i * 5 + j, ((i + 1) % k) * 5 + j, ((i + 1) % k) * 5 + (j + 1) % 5, i * 5 + (j + 1) % 5
            F += [[a, b, e], [a, e, f]] if j != 4 else [[a, b, e], [a, e, f]]

    def tone(ctx, cur):
        q = np.asarray(ctx.pos, float) - c; r = np.linalg.norm(q - (q @ ax)[:, None] * ax, axis=1)
        tt = mix(rgb('#fffdf4')[None], '#ffe68c', smoothstep(.232, .236, r)[:, None])
        tt = mix(tt, '#f3b13c', (line(np.abs(r - .2335), .0022, .0014) * .9)[:, None])
        tt = mix(tt, '#ffcf4e', smoothstep(.253, .257, r)[:, None])
        return tt
    p = Part('halo', np.array(V), F, Skin('#fffdf4', tone, shade=0.), n=np.array(N), bone='head', line=.5, dense=.7)
    flatten(p); p.glow = .95; m.add(p)


EY = (0, -.410, .636)


def eye(cv, s):
    """原画：横着的杏仁眼，两边都露眼白，不大的绿眼珠，上眼皮一道粗线往鼻子那头压下去"""
    eye_art(cv, s, .0345, .0275, sclera='#fffdf4', ink='#43170f', iris='#5f8f3c', ir=(.0185, .0230), pupil='#1d2a12', pr=(.0088, .0135), look=(-.0035, -.0005),
            hl=((-.32, .40, .34, .28),), rim=.0032, lid=(.0180, .20), lid_w=.0068, lid_run=(-1.08, 1.16))


def face_on(m, head):
    face(m, head, style='bead', at=EY, size=(.086, .066), gap=.064, iris=LINE, pupil=LINE, rim=LINE, mouth=None, cheek=None, brow=None, nose=None, skin_col=FACE)
    own_eyes(m, head, EY, .064, (.084, .066), offset=.0022, draw=eye)
    m.add(face_draw(head, (0, -.452, .566), [
        ('fill', [(-.030, .032), (-.022, .043), (0, .041), (.022, .043), (.030, .032), (.016, .018), (0, .013), (-.016, .018)], '#6d3526'),
        ('oval', (-.010, .036, .010, .0035), '#a5664e'),
        ('line', [(0, .015), (0, -.004)], .0038, LINE),
        ('line', [(-.040, -.010), (-.020, -.014), (0, -.005), (.026, -.013), (.050, -.004), (.064, .012)], .0050, LINE, .35),
        ('fill', [(.022, -.012), (.030, -.034), (.040, -.009)], '#fff8e8'), ('line', [(.022, -.012), (.030, -.034), (.040, -.009)], .0026, LINE)], n=9, offset=.0020))


def build():
    m = Mon('flamelion', gait='quad', plant=True, energy=.95, ear_soft=.3, habit='look', attack_style='lunge')
    quad_rig(m, hip=(0, .185, .375), chest=(0, -.130, .385), top=(0, -.245, .80), legs=(.122, -.175, .232, .30), tail=[TPTS[0], TPTS[2], TPTS[4]])
    c = Clay(k=.034)
    c.tube([(0, .180, .366), (0, .040, .350), (0, -.110, .355)], r=[.112, .112, .128], ry=[.108, .114, .132], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.170, .350), (.132, .132, .142), bone='spine2', name='chest')
    c.tube([(0, -.140, .420), (0, -.190, .510), (0, -.215, .590)], r=[.105, .080, .075], bones=['spine2', 'head'], name='neck')
    PF, PB = (.066, .080, .044), (.064, .078, .042)
    c.ell((.106, -.155, .340), (.060, .072, .100), bone='leg.fl', both=True, k=.024, name='shoulder.fl')
    c.tube([(.112, -.160, .300), (.124, -.175, .200), (.125, -.180, .120), (.127, -.190, .050)], r=[.074, .062, .057, .056], bone='leg.fl', both=True, k=.014, name='leg.fl')
    pf = (.129, -.213, .037); c.ell(pf, PF, bone='leg.fl', both=True, k=.012, name='paw.fl')
    c.ell((.092, .185, .345), (.062, .088, .104), bone='leg.bl', both=True, k=.026, name='thigh.bl')
    c.tube([(.105, .190, .300), (.120, .245, .205), (.122, .274, .135), (.124, .252, .050)], r=[.084, .066, .055, .056], bone='leg.bl', both=True, k=.014, name='leg.bl')
    pb = (.127, .234, .035); c.ell(pb, PB, bone='leg.bl', both=True, k=.012, name='paw.bl')
    legs = [c.prim_id(n + s) for n in ('leg', 'paw') for s in ('.fl', '.fr', '.bl', '.br')]
    trunk = [c.prim_id(n) for n in ('torso', 'chest', 'neck')]
    WED = (.35, 1., .90, .62, .30, .04)
    marks = [  # 宽楔子：背上到胁边四道，屁股两道，每条腿外侧三道
        ([(.006, -.030, .50), (.050, -.026, .475), (.094, -.036, .425), (.112, -.060, .345)], .031, WED),
        ([(.006, .052, .50), (.050, .055, .470), (.096, .046, .420), (.108, .020, .335)], .031, WED),
        ([(.006, .130, .50), (.050, .134, .470), (.098, .128, .420), (.112, .098, .335)], .030, WED),
        ([(.020, .215, .48), (.070, .222, .445), (.116, .206, .400), (.144, .164, .325)], .027, WED),
        ([(.150, .262, .335), (.155, .222, .305), (.150, .168, .262)], .022),
        ([(.150, .300, .255), (.146, .262, .225), (.130, .218, .192)], .020),
        ([(.150, .310, .165), (.142, .275, .140), (.122, .238, .120)], .017),
        ([(.160, -.100, .335), (.165, -.140, .300), (.150, -.195, .255)], .024),
        ([(.165, -.110, .235), (.160, -.150, .208), (.138, -.205, .176)], .021),
        ([(.160, -.115, .150), (.155, -.155, .130), (.130, -.210, .108)], .018)]

    def shade(ctx, cur):
        """原画的明暗：背脊往下、腿的外侧亮，肚子边上和腿里侧暗"""
        P = np.asarray(ctx.pos, float); n = np.asarray(ctx.nrm, float)
        t = mix(np.asarray(cur, float), LIT, (smoothstep(.45, .62, n @ unit(V3(0, -.45, .9))) * smoothstep(.30, .36, P[:, 2]) * .55)[:, None])
        return mix(t, DEEP, (smoothstep(-.30, -.48, n[:, 2]) * .7)[:, None])
    skin = Skin(FUR, shade,
                field(DEEP, lambda x, y, z, n: np.maximum(.062 - np.abs(x) + .3 * np.maximum(0, z - .25), z - .30), prim=legs, alpha=.8, soft=.010),
                field(CREAM2, lambda x, y, z, n: np.maximum(z - .275 - .010 * np.cos(y * 30), np.abs(x) - .092), prim=trunk),
                field(CREAM, lambda x, y, z, n: np.maximum(z - .259 - .010 * np.cos(y * 30), np.abs(x) - .076), prim=trunk),
                field(CREAM2, lambda x, y, z, n: np.maximum((np.hypot(x / .104, (z - .335) / .150) - 1) * .09, y + .14), prim=trunk),
                field(CREAM, lambda x, y, z, n: np.maximum((np.hypot(x / .086, (z - .350) / .132) - 1) * .07, y + .16), prim=trunk),
                slashes(c, YEL, marks),
                strokes(LINE, paw_toes(pf, PF) + paw_toes(pb, PB), w=.0056), shade=.12)
    body = c.build('body', skin, tris=600, voxel=.008, face=False)
    flatten(body); m.add(body)

    # 脸：眉头窄、两腮宽，鼻梁直着下来接一个短宽的嘴筒
    h = Clay(k=.028)
    # 眼睛那一片要平、朝前：鼻梁一鼓，转过二十来度那边的眼睛就被挡掉了
    h.ell((0, -.296, .655), (.120, .104, .104), bone='head', name='skull')
    h.ell((.056, -.342, .652), (.066, .058, .052), bone='head', both=True, k=.026, name='browmass')
    h.ell((.064, -.335, .578), (.064, .070, .060), bone='head', both=True, name='cheek')
    h.tube([(0, -.345, .676), (0, -.382, .636), (0, -.408, .604)], r=[.046, .036, .034], bone='head', k=.022, name='bridge')
    h.ell((0, -.400, .572), (.074, .055, .041), bone='head', k=.022, name='muzzle')
    h.ell((0, -.389, .534), (.052, .052, .028), bone='head', k=.022, name='jaw')
    fr = dict(shape='front', c=(0, -.385, 0), depth=.2, back_cut=-1)
    low = [(0, .490), (.066, .498), (.112, .535), (.122, .574), (.098, .600), (.060, .604), (.036, .614), (.020, .640, 1), (0, .626)]
    head = m.add(h.build('head', Skin(FACE,
                 patch('#f79a72', poly=smooth_poly([(0, .640), (.024, .655), (.020, .700), (0, .735)], sym=True), **fr),
                 patch(CREAM2, poly=smooth_poly([(x * 1.05, z + (.007 if z > .56 else 0)) + tuple(r) for x, z, *r in low], sym=True), **fr),
                 patch(CREAM, poly=smooth_poly(low, sym=True), **fr),
                 patch(CREAM2, poly=smooth_poly([(0, .490), (.060, .498), (.080, .520), (.040, .528), (0, .524)], sym=True), **fr),
                 strokes(CREAM, [[(.030, -.400, .683), (.058, -.390, .694), (.086, -.365, .688)]], w=.0125, depth=.06),
                 strokes(FACE2, [[(.098, -.355, .640), (.114, -.325, .610), (.116, -.315, .570)]], w=.007, depth=.05),
                 shade=.12), tris=480, voxel=.0068, face=False)); head_first(m, head)
    flatten(head)
    face_on(m, head)
    # 腮边的毛尖、耳朵
    e = Puff([(-.030, -.050), (-.034, .030), (.004, .046), (.056, .062, 1), (.036, .026), (.066, .014, 1), (.036, -.010), (.058, -.036, 1), (.016, -.052)],
             at=(.104, -.312, .580), dir=(.10, .12, 1), face=(.45, -1, -.02), thick=.034, rim=.010)
    plate(m, e, 'fur', Skin(FACE, fold(e, e.fill(PINK[1], [(-.030, -.040), (-.030, .020), (.004, .034), (.036, .046, 1), (.018, .018), (.042, .008, 1), (.016, -.014), (.034, -.030, 1), (.006, -.044)])), shade=.06), 'head', tol=.0026, inner=.05, both=True, line_=.7)
    e = Puff([(-.038, -.046), (-.045, .012), (-.030, .050), (.004, .078), (.024, .046), (.038, .010), (.034, -.046)],
             at=(.146, -.318, .728), dir=(.80, .02, .60), face=(.34, -1, .1), thick=.040, rim=.010, cup=.20)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .05), both=True)
    m.add(e.part('ear.L', Skin(FACE, e.fill(RED[2], [(-.024, -.012), (-.029, .014), (-.017, .039), (.003, .058), (.015, .033), (.024, .005), (.015, -.014)], sides='front')), bone='ear.L', tris=56), both=True)
    FACE_PARTS = [p for p in m.parts if p is not body]
    mane(m)
    n1 = len(m.parts); crown(m)
    C0 = V3(0, -.260, .600)                                            # 原画里脸占得大：脸、金冠、耳朵一起大一圈
    for p in FACE_PARTS + m.parts[n1:]:
        p.v = C0 + (np.asarray(p.v, float) - C0) * (1.09 * np.array([1.07, 1., 1.]))
    halo(m)
    # 背脊上的火苗：中间高、两头低，一整条
    ys = [(.020, .528, .022), (.072, .566, .026), (.130, .606, .031), (.190, .570, .027), (.240, .520, .021)]
    fire(m, 'backfire', [((0, .125, .456), (.026, .125, .028)), ((0, .125, .455), (.02, .1, .02))],
         [([(0, y - .014, .455), (0, y - .010, .455 + (z - .455) * .5), (0, y + .012, z - .012), (0, y + .024, z)], [r * 1.15, r, r * .42, .001]) for y, z, r in ys],
         .458, .590, 'body', 180, (0, .100, .47), k=.010)
    # 尾巴、尾巴尖上的火
    V, F, UV = _tube_mesh(TPTS, [.046, .039, .035, .034, .032, .022], segs=8, samples=15, round_cap=.4)
    m.add(_wrap_part('tail', V, F, UV, Skin(TAIL, strokes(TAILHI, [[(.035, .30, .345), (.065, .395, .365), (.088, .425, .445), (.090, .400, .520)]], w=.011, depth=.05, both=False),
                                            strokes(RED[2], [[(.012, .30, .275), (.045, .435, .305), (.068, .492, .440), (.070, .450, .540)]], w=.013, depth=.05, both=False), shade=.2), bones=['tail1', 'tail2']))
    fx, fy = .066, .408
    fire(m, 'tailfire', [((fx, fy, .635), (.072, .080, .080))],
         [([(fx, fy + .010, .660), (fx, fy + .022, .740), (fx, fy - .012, .815), (fx, fy + .010, .872)], [.060, .050, .024, .001]),
          ([(fx, fy + .050, .650), (fx, fy + .084, .715), (fx, fy + .078, .762), (fx, fy + .096, .800)], [.036, .028, .014, .001]),
          ([(fx, fy - .046, .640), (fx, fy - .082, .690), (fx, fy - .078, .728), (fx, fy - .098, .766)], [.036, .026, .013, .001]),
          ([(fx + .046, fy, .645), (fx + .076, fy + .006, .700), (fx + .070, fy + .004, .742), (fx + .086, fy + .010, .782)], [.032, .024, .013, .001]),
          ([(fx - .046, fy, .645), (fx - .074, fy - .006, .690), (fx - .070, fy, .730), (fx - .084, fy + .004, .756)], [.032, .024, .013, .001])],
         .560, .850, 'tail2', 280, (fx, fy, .63), k=.014)
    q = m.parts[-1]; c0 = V3(fx, fy, .588); q.v = c0 + (np.asarray(q.v, float) - c0) * 1.28
    # 爪尖
    for s in (1, -1):
        for nm, p, b in (('f', pf, 'fl'), ('b', pb, 'bl')):
            V, N, F = [], [], []
            for dx in (-.030, 0, .030):
                a, t = V3(s * (p[0] + dx), p[1] - .050, .026), V3(s * (p[0] + dx * 1.15), p[1] - .088, .006); d = unit(t - a); u = unit(np.cross(d, (1, 0, 0))); w = np.cross(d, u); k = len(V)
                for q in range(5):
                    e = u * math.cos(q * 1.2566) + w * math.sin(q * 1.2566); V.append(a + e * .0135); N.append(unit(e + d * .2))
                V.append(t); N.append(d); F += [[k + q, k + (q + 1) % 5, k + 5] for q in range(5)]
            q = Part('claw_%s%d' % (nm, s > 0), np.array(V), F, Skin(GOLD, lambda ctx, cur: mix(mix(cur, GOLDHI, smoothstep(.2, .7, ctx.nrm[:, 2])[:, None]), GOLDLO, smoothstep(-.1, -.5, ctx.nrm[:, 2])[:, None]), shade=.1), bone='leg.' + (b if s > 0 else b[0] + 'r'), n=np.array(N), line=.6)
            q._flat = np.asarray(V)[:, [0, 1]]; m.add(q)
    # 收尾：贴图密度、贴片减面剪边（鬃毛的薄片背面和正面共用边上的点，不要再拆）
    tex_dense(m, {'body': .90, 'head': 1.6, 'mane': .6, 'ear*': .7, 'tail': .6, 'claw*': .3}); thin_decals(m, ('lid',)); trim_decals(m, ('eye',))
    straight(m)
    return clip_tweak(m, lambda cw: stride(cw, .30))


def stride(cw, hip):
    """走、跑：脚掌按高度平移、收腿，不拖脚；尾巴绕正中两边一样多地摆；待机时慢慢看一眼旁边"""
    if cw.name in ('walk', 'run'):
        run = cw.name == 'run'
        for f in range(1, cw.span + 2):
            t = 2 * np.pi * (f - 1) / cw.span
            for side, phase in enumerate((0, .11, .48, .59) if run else (.25, .75, 0, .5)):
                b = 'leg.' + ('fl', 'fr', 'bl', 'br')[side]; u = ((f - 1) / cw.span + phase) % 1; duty = .48 if run else .63
                q = np.clip((u - duty) / (1 - duty), 0, 1); lift = (.072 if run else .051) * np.sin(q * np.pi) ** 2
                reach = (.095 if run else .074) * (2 * min(u / duty, 1) - 1 - 2 * q * q * (3 - 2 * q))
                cw.set(f, b, loc=(0, reach * .84, lift * .32 + .0021), rot=[((1, 0, 0), .16 * reach / hip)], scale=(1, 1 - lift * .68 / hip, 1))
                cw._exact_bones.add(b)
            cw.set(f, 'body', loc=(.007 * np.sin(t), 0, .013 * np.sin(t if run else 2 * t)),
                   rot=[((1, 0, 0), (.075 if run else .030) * np.sin(t)), ((0, 1, 0), .034 * np.sin(t))], scale=1)
            cw.set(f, 'spine2', rot=[((1, 0, 0), -.05 * np.sin(t - .35)), ((0, 0, 1), .03 * np.cos(t))])
    if cw.name in ('attack', 'happy'):
        for b in cw.info.legs:
            cw._exact_bones.add(b)
    if cw.name in ('idle', 'walk', 'run', 'happy'):
        for f in range(1, cw.span + 2):
            t = 2 * np.pi * (f - 1) / cw.span
            cw.set(f, 'tail1', rot=[((0, 0, 1), .20 * np.sin(t - .96)), ((1, 0, 0), .06 * np.sin(t * 2 - .57))])
    look_around(cw, -20, 3)
