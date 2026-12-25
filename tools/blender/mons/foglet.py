# 小雾仔：圆顶的小幽灵，头顶一大团卷云，浅蓝的心形脸和肚皮，身后一条粗尾巴从身子里流出来，尖尖翘在一朵小云前面
from kit import *
from kit.anim import _ClipWriter
from kit.paint import _sd_poly2d as sd2
from mons._mon_oldb import *

GREY, SHADE, PALE, LINE, RING = '#b0bcc7', '#8b9ab0', '#d8eaf7', '#4a5a74', '#7089ad'
CURL = '#5f7394'
PURPLE, PURPLE_D = '#8567c4', '#4f3c7e'
X0, C26, S26 = .5425, .899, .438
# 脸和肚皮：照原画转 26 度那一面描的边（近的半边；远的半边自动翻过去）
FACE = [(.98, .590, 1), (.662, .630, 1), (.630, .644), (.606, .654), (.565, .672), (.520, .680), (.478, .664), (.444, .625), (.422, .575), (.420, .530), (.434, .480),
        (.454, .430), (.470, .380), (.474, .330), (.468, .275), (.470, .220), (.490, .178), (.530, .147), (.580, .133), (.630, .131), (.98, .135, 1)]
# 下摆一圈的高低：正前方 0 度，往 -X 那边转；肚子底下最深，脸那边高一截，到尾巴那边分两级抬上去
HEM = [(-17, .036), (5, .074), (42, .000), (88, .096), (116, .044), (150, .104), (184, .095), (212, .040), (245, .090), (280, .022), (312, .082), (343, .036)]
# 身侧两道紫纹（横坐标 = 从正侧面往前转几度 × 半径）：前头圆、往背后收尖
MARKS = [[(-48, .618, 1), (-30, .596), (-12, .562), (4, .522), (14, .492), (18, .474), (13, .462), (2, .474), (-12, .500), (-30, .548)],
         [(-40, .512, 1), (-26, .482), (-10, .454), (3, .438), (12, .424), (14, .411), (8, .402), (-4, .405), (-20, .432)]]


def view(P):
    """从原画那个角度（转 26 度）看过来，这一点落在画上哪里"""
    return (X0 + .98 * (P[:, 0] * C26 - P[:, 1] * S26)).astype(np.float32), (P[:, 2] * .98 + .01).astype(np.float32)


def near(P):
    """同上，但左右翻成一样（脸用）"""
    return (X0 + .98 * (-np.sqrt(P[:, 0] ** 2 + .0001) * C26 - P[:, 1] * S26)).astype(np.float32), (P[:, 2] * .98 + .01).astype(np.float32)


def hem_z(P):
    a = np.degrees(np.arctan2(-P[..., 0], -P[..., 1])); A = np.array([h[0] for h in HEM] + [HEM[0][0] + 360.]); Z = np.array([h[1] for h in HEM] + [HEM[0][1]])
    a = np.where(a < A[0], a + 360, a); i = np.clip(np.searchsorted(A, a, side='right') - 1, 0, len(HEM) - 1); t = (a - A[i]) / (A[i + 1] - A[i])
    return Z[i] + (Z[i + 1] - Z[i]) * (.5 - .5 * np.cos(np.pi * t))


def hem_cut(P):
    P = np.asarray(P, float); r = np.hypot(P[..., 0], P[..., 1]); k = smoothstep(.03, .175, r)
    return ((.155 * (1 - k) + hem_z(P) * k - P[..., 2]) * .62).astype(np.float32)


def flight(cw):
    # 低空飘：身子往前倾，手和尾巴拖在后面一摆一摆
    if cw.name != 'happy':
        return
    a = _ClipWriter(cw.info, 'fly', 30, loop=True)
    lean = math.radians(20)
    for f in range(1, 32):
        t = (f - 1) * 2 * np.pi / 30
        def turn(b, x=0, y=0, z=0):
            a.set(f, b, rot=[((1, 0, 0), np.radians(x)), ((0, 1, 0), np.radians(y)), ((0, 0, 1), np.radians(z))])
        a.set(f, 'root', loc=(0, .5 * math.sin(lean), .14 + .5 * (1 - math.cos(lean)) + .035 * np.sin(t)))
        turn('root', 20 + 2 * np.cos(t))
        turn('head', -2 * np.cos(t - .5))
        turn('tail1', -12 + 7 * np.sin(t - .8), 0, 10 * np.sin(t))
        turn('tail2', 9 * np.sin(t - 1.6), 0, 13 * np.sin(t - 1.2))
        for s, k in [(1, 'L'), (-1, 'R')]:
            turn('arm.' + k, 34 + 7 * np.sin(t - .6), -s * (16 + 8 * np.sin(t)), 0)
    a.commit()


def tidy(cw):
    """头和身子是一整块：点头的一部分交给身子，脸才不会折；手先往外张开再抬；倒下时压在脸上那只手往后放"""
    from mathutils import Quaternion
    one = Quaternion((1, 0, 0, 0))
    keep = .45 if cw.name == 'faint' else .62
    for rec in cw._data.get('head', {}).values():
        rec['q'] = tuple(one.slerp(Quaternion(rec['q']), keep))
    if cw.name in ('cast', 'happy', 'attack', 'hit'):
        for f, rec in cw._data.get('arm.L', {}).items():
            out = 14 * min(1, Quaternion(rec['q']).angle / .5)
            for s, k in ((1, 'L'), (-1, 'R')):
                add_turn(cw, 'arm.' + k, f, (0, 1, 0), -s * out)
    if cw.name == 'hit':                            # 挨打往后仰，尾巴上那朵云别压进地里
        for b in ('tail1', 'tail2'):
            for rec in cw._data.get(b, {}).values(): rec['q'] = tuple(one.slerp(Quaternion(rec['q']), .3))
        for f in range(1, cw.span + 2): add_turn(cw, 'tail1', f, (1, 0, 0), 16 * math.sin(math.pi * (f - 1) / cw.span))
    if cw.name == 'faint':
        for f in range(1, cw.span + 2):
            k = float(smoothstep(8, 22, np.array(float(f))))
            add_turn(cw, 'arm.R', f, (1, 0, 0), 34 * k)
            add_turn(cw, 'arm.R', f, (0, 1, 0), 10 * k)
            add_turn(cw, 'tail1', f, (1, 0, 0), 10 * k)


def head_skin(body, lo, hi):
    """脸那一段的皮全部跟着头走（眼睛、嘴是跟头的贴片，皮不跟就会被身子埋掉）"""
    t = smoothstep(lo, hi, body.v[:, 2]).astype(F32) * (body.w['body'] + body.w['head'] > .5)
    for b, w in body.w.items():
        body.w[b] = w * (1 - t)
    body.w['head'] = body.w['head'] + t


def build():
    m = Mon('foglet', gait='float', hover=.14, tail_wag=1.0, energy=1.05, habit='look', ear_soft=.8, arms_wide=True)
    m.bone('body', None, (0, 0, .08), (0, 0, .30))
    m.bone('head', 'body', (0, 0, .30), (0, 0, .86))
    m.bone('arm.L', 'body', (.208, -.130, .378), (.184, -.246, .250), both=True)
    m.bone('tail1', 'body', (-.07, .13, .21), (-.240, .402, .19))
    m.bone('tail2', 'tail1', (-.240, .402, .19), (-.264, .486, .372))

    c = Clay(k=.04)
    c.bean([(-.10, 0, 0), (0, .170, .172, -.006), (.10, .188, .194, -.010), (.20, .222, .228, -.012), (.30, .249, .255, -.012), (.42, .257, .262, -.012), (.52, .255, .260, -.012),
            (.62, .237, .242, -.012), (.70, .218, .218, -.010), (.78, .180, .174, -.004), (.85, 0, 0)], bones=['body', 'head'], name='body')
    T = [(-.045, .05, .265), (-.140, .178, .176), (-.203, .310, .172), (-.248, .418, .194), (-.270, .484, .270), (-.264, .486, .372)]
    c.tube(T, r=[.185, .148, .094, .062, .040, .010], bones=['tail1', 'tail2'], k=.075, name='tail')
    c.sdf(hem_cut, ((-.52, -.52, -.2), (.52, .62, .3)), op='int', k=.022, name='hem')      # 下摆一圈高高低低，中间空着，是布不是脚
    body_id, tail_id = c.prim_id('body'), c.prim_id('tail')
    poly = smooth_poly(FACE); marks = [smooth_poly([(d * .0045, z, *k) for d, z, *k in q]) for q in MARKS]

    def face_in(P): return sd2(*near(P), poly)

    def paint(ctx, col):
        P = ctx.pos; f = face_in(P); on = (ctx.prim == body_id) * (P[:, 1] < .05)
        c1 = mix(col, RING, (aa_mask(f - .0065, .0022) * on)[:, None])
        return mix(c1, PALE, (aa_mask(f, .0022) * on)[:, None])

    def dusk(ctx, col):                             # 下摆和尾巴底下一圈深一点的灰，上沿跟着波浪走；云朵底下一道影子
        P = ctx.pos; low = P[:, 2] - (hem_z(P) + .040); tl = ctx.prim == tail_id
        u = np.where(tl, ctx.nrm[:, 2] * .10 + .035, low)
        a = np.where(tl | (P[:, 2] < .30), aa_mask(u, .004), 0.)
        b = 1 - smoothstep(.018, .026, balls_d(P, CAP).min(1))
        return mix(col, SHADE, np.maximum(a, b * (P[:, 2] > .5))[:, None])

    def stripes(ctx, col):
        P = ctx.pos; q = (np.degrees(np.arctan2(-P[:, 1], np.abs(P[:, 0]))) * .0045).astype(np.float32); z = P[:, 2].astype(np.float32); on = ctx.prim == body_id
        for g in marks:
            d = sd2(q, z, g); col = mix(col, PURPLE_D, (aa_mask(d - .0052, .0018) * on)[:, None]); col = mix(col, PURPLE, (aa_mask(d, .0018) * on)[:, None])
        return col
    skin = Skin(GREY, dusk, paint, stripes); skin.shade = .7
    body = m.add(c.build('body', skin, tris=2000, face=False, sym=False))
    head_skin(body, .24, .415)
    lit(body, lambda P, N_: .60 * (1 - smoothstep(-.015, .01, face_in(P))) * (P[:, 1] < .05) * (body.prim == body_id) + .35 * smoothstep(.2, -.5, N_[:, 2]) * (P[:, 2] < .32))

    m.add(limb(body, [(.196, -.110, .390), (.206, -.176, .338), (.188, -.232, .278), (.166, -.256, .236)], r=[.034, .040, .035, .012],
               bone='arm.L', skin=Skin(GREY, gradient(SHADE, GREY, axis=(0, 0, -1), lo=-.275, hi=-.225)), tris=190, reach=.020, until=.28), both=True)

    face(m, body, style='bead', at=(0, -.25, .575), size=(.070, .100), gap=.10, iris='#8fb4d2', pupil='#43526e',
         rim=LINE, mouth=None, cheek=None, skin_col=PALE)
    m.add(face_draw(body, (0, -.27, .494), [('oval', (0, 0, .023, .029), LINE), ('oval', (0, -.006, .014, .015), '#8d9ac0')], offset=.0018, n=10))

    def wisp(c2):                                   # 后脑勺边上甩出去的一小绺
        c2.tube([(-.16, .05, .755), (-.225, .085, .706), (-.270, .115, .712), (-.293, .135, .762)], r=[.062, .044, .030, .006], bone='head', k=.02)
        c2.ell((-.225, .075, .752), (.036, .036, .034), bone='head', k=.004)
    facing = lambda P, n: (n[:, 0] * -S26 - n[:, 1] * C26) > .12
    curl = [([(.540, .716), (.537, .755), (.550, .790), (.573, .803), (.594, .790), (.590, .771)], .0072)]
    back = lambda P: (P[:, 0].astype(np.float32), P[:, 2].astype(np.float32))
    curl2 = [([(.056, .738), (.062, .772), (.042, .806), (.012, .810), (-.006, .788), (.004, .768)], .0066)]
    def base(c2):                                   # 一圈刘海里头的底：把一颗颗圆球连成一整团
        wisp(c2); c2.ell((-.012, -.012, .832), (.222, .214, .088), bone='head', k=.022)
    zz = lambda v: (v - .01) / .98
    m.add(fog('hair', CAP, 'head', 2100, extra=base, k=.016, eye=(-.10, -.18, 1), core=(-.01, 0, .790),
              layers=(ink(view, facing, curl, CURL), ink(back, lambda P, n: (n[:, 1] > .25) & (P[:, 1] > .05), curl2, CURL)),
              folds=[(4, 5, .705, .775, .0062), (5, 6, .715, .770, .0056), (4, 7, .715, .800, .0062), (7, 8, .730, .780, .0052), (6, 13, .725, .775, .005), (8, 9, .735, .785, .005), (9, 10, .735, .785, .005),
                     (10, 11, .730, .780, .005), (11, 12, .730, .780, .005), (0, 1, .965, .895, .0060), (0, 3, .945, .885, .0060), (1, 2, .925, .870, .0050), (1, 14, .95, .90, .004)],
              rim=lambda P: (P[:, 0] < -.19) * smoothstep(.03, .06, P[:, 1]) * smoothstep(.79, .765, P[:, 2]), hide=lambda P: smoothstep(.02, -.02, np.hypot(P[:, 0], P[:, 1]) - .19) * (P[:, 2] < .76)))
    o = np.array([-.246, .545]); R, B = np.array([C26, -S26]), np.array([S26, C26])
    PUFF = [(*(o + R * a + B * b), (z - .048) / .98, r) for a, b, z, r in [(-.064, 0, .432, .086), (.044, .004, .442, .067), (-.068, .004, .336, .068), (.058, .006, .352, .053), (-.012, .062, .400, .090), (.02, .05, .47, .055)]]
    m.add(fog('puff', PUFF, 'tail2', 800, k=.012, eye=(-.10, -.18, 1), core=(o[0], o[1], .347), folds=[(0, 1, .482, .417, .0058), (0, 2, .307, .354, .0045), (1, 3, .392, .347, .0045)]))
    for q in m.parts:                               # 眼睛和嘴的底片跟脸一样亮，看不出方块
        if q.name.startswith(('eye', 'mouth')): lit(q, lambda P, N_: np.full(len(P), .60))
    tex_dense(m, {'hair': .85, 'puff': .8})
    clip_tweak(m, tidy)
    return clip_tweak(m, flight)


# 头顶那一大团：上面三大朵，前面一排刘海（正中偏右那瓣最大，带一个卷），后面一圈
CAP = [(.022, -.030, .900, .094), (-.108, .020, .886, .069), (-.176, .070, .822, .067), (.122, -.076, .842, .069), (-.040, -.212, .774, .072), (-.148, -.178, .782, .057),
       (-.202, -.090, .776, .052), (.105, -.192, .790, .056), (.156, -.095, .798, .050), (.185, .035, .805, .062), (.130, .140, .800, .072), (.0, .190, .792, .078), (-.125, .165, .790, .070),
       (-.215, .0, .780, .055), (.03, .085, .880, .088), (0, -.02, .835, .135),
       (-.075, -.130, .852, .076), (.062, -.140, .850, .074), (-.150, -.045, .846, .068), (-.03, .115, .860, .084), (.110, .055, .858, .078)]
