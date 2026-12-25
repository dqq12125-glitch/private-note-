# 玉月兔。照四面图：梨形身子、细脚踝、平脚板；两臂从脖子边斜着垂到身侧；头顶一圈闭合的小金冠，尾巴在正中。
from kit import *
from kit.paint import _sd_poly2d
from kit.parts import _wrap_part
from mons._re61 import *
from mons._rab61 import *

FUR, FUR_D, WHITE = '#dcbbf2', '#bf8dd2', '#fcf3ff'


def crown(m, at, rx, ry, seg=40):
    """一圈真的闭合的小冠：正前最高，两侧、后面各有一个尖，往外张一点；里面深一号的金色"""
    peaks = [(0, .122, 38), (76, .094, 34), (-76, .094, 34), (180, .090, 52)]
    A = np.unique(np.concatenate([np.linspace(-180, 180, seg + 1)[:-1], [p[0] for p in peaks[:3]], [-180.]]))
    n = len(A); rad = np.radians(A)
    top = np.full(n, .050)
    for a, h, w in peaks:
        d = np.abs((A - a + 180) % 360 - 180)
        top = np.maximum(top, h - (h - .050) * d / w)
    V, F = [], []
    ring = lambda k, z, grow: np.stack([np.sin(rad) * (rx * k + grow), -np.cos(rad) * (ry * k + grow), z], 1) + np.asarray(at)
    flare = 1 + (top - .02) * 1.5
    rows = [ring(1, np.full(n, -.022), 0), ring(1.03, np.full(n, .020), 0), ring(1, top, 0) * 1.0, ring(1, top - .004, -.012), ring(1, np.full(n, -.010), -.012)]
    for j, g in ((2, 0), (3, -.012)):                                              # 上沿往外张
        rows[j][:, 0] = np.sin(rad) * (rx * flare + g) + at[0]; rows[j][:, 1] = -np.cos(rad) * (ry * flare + g) + at[1]
    V = np.vstack(rows)
    for r in range(len(rows) - 1):
        for i in range(n):
            k = (i + 1) % n
            F += [[r * n + i, r * n + k, (r + 1) * n + k], [r * n + i, (r + 1) * n + k, (r + 1) * n + i]]
    a, b, c_ = V[F[0]]
    if np.cross(b - a, c_ - a) @ (V[0] - np.asarray(at)) < 0: F = [f[::-1] for f in F]
    x0, y0, z0 = at

    def paint(ctx, col):
        P = ctx.pos.astype(float); x, y, z = (P - np.asarray(at)).T
        inside = (ctx.nrm[:, 0] * x / rx ** 2 + ctx.nrm[:, 1] * y / ry ** 2) < 0
        lit = mix('#ffd65c', '#f4b73c', smoothstep(.03, -.02, z)[:, None])
        q = mix(lit, '#ffeaa0', (smoothstep(.0, .012, x + .050) * smoothstep(.0, -.012, x + .030) * .7 * (y < 0))[:, None])
        d = (np.abs(x) / .0175 + np.abs(z - .046) / .027 - 1) * .0145
        g = np.where(y < 0, d, .1)
        q = mix(q, '#9a6223', aa_mask(g - .0042, .0016)[:, None])
        q = mix(q, np.where((x < 0)[:, None], rgb('#fff0ad'), rgb('#e9a93a')), aa_mask(g, .0016)[:, None])
        return np.where(inside[:, None], rgb(GOLD_D), q)
    UV = np.stack([np.tile(A / 360 + .5, len(rows)), np.repeat(np.linspace(0, 1, len(rows)), n)], 1)
    p = _wrap_part('crown', V, F, UV, Skin('#ffd65c', paint, shade=.4), bone='head')
    return m.add(p)


def cloud_tail(m, at, r, light, shade, tris):
    """一团云朵尾巴：大芯子外面匀匀地鼓一圈小包，从哪边看都是圆的、边上浅浅地起伏（r = 连小包在内的半径）"""
    c = Clay(k=.012)
    p = np.asarray(at, float)
    c.ell(p, (r * .80, r * .74, r * .80), bone='tail1', name='core')
    D = [(np.cos(t), -.10, np.sin(t)) for t in np.radians([90, 38, -14, -64, -116, -166, 142])]
    D += [(np.cos(t) * .72, .70, np.sin(t) * .72) for t in np.radians([66, -20, -98, 160])] + [(.05, 1, .12)]
    for i, d in enumerate(D):
        w = r * (.36 if i < 7 else .34)
        c.ell(p + unit(np.asarray(d, float)) * (r - w) * np.array([1, .94, 1]), (w, w, w), bone='tail1', k=.010)
    return m.add(c.build('tail', Skin(light, gradient(shade, axis=(0, 0, -1), lo=-p[2] - r * .1, hi=-p[2] + r * 1.05)), sym=False, face=False, voxel=.0058, tris=tris))


def build():
    m = Mon('jaderabbit', gait='hop', energy=.92, habit='ear_flick', ear_soft=.55, plant=True, arms_wide=True, attack_style='swipe', tail_wag=.30)
    m.bone('body', None, (0, .040, .165), (0, -.004, .470))
    m.bone('head', 'body', (0, -.004, .470), (0, -.010, .730))
    m.bone('leg.L', None, (.095, .045, .190), (.112, .030, .005), both=True)
    m.bone('arm.L', 'body', (.088, -.012, .412), (.190, -.098, .270), both=True)
    m.bone('tail1', 'body', (0, .160, .245), (0, .290, .265))
    c = Clay(k=.032)
    c.bean([(.080, 0, 0, .040), (.128, .126, .134, .045), (.200, .166, .165, .040), (.285, .157, .160, .024), (.365, .132, .137, .004), (.435, .112, .114, -.006),
            (.500, 0, 0, -.006)], bone='body', name='torso')
    c.ell((0, -.002, .612), (.168, .175, .112), bone='head', name='skull')
    c.ell((0, -.018, .543), (.197, .182, .095), bone='head', name='cheek', k=.045)
    c.ell((0, -.156, .538), (.066, .055, .045), bone='head', k=.030, name='muzzle')
    EYE, YAW = (.114, -.148, .600), 43
    eye_mound(c, EYE, YAW, r=(.052, .056), deep=.026, k=.028)
    c.ell((.106, .050, .165), (.084, .126, .108), bone='leg.L', k=.040, crease=.08, both=True, name='hip.L')
    c.tube([(.106, .055, .130), (.108, .050, .050)], r=[.066, .050], bone='leg.L', both=True, k=.034, name='leg.L')
    pr, pc = (.076, .118, .038), (.128, -.010, .037)
    c.ell(pc, pr, rot=(0, 0, 8), bone='leg.L', k=.020, both=True, name='paw.L')
    paws = [c.prim_id('paw.' + s) for s in 'LR']
    hips = [c.prim_id(k) for k in ('hip.L', 'hip.R', 'torso')]
    head = ['skull', 'cheek', 'muzzle', 'brow.L', 'brow.R']
    torso = c.prim_id('torso')
    white = wrap_mask(c, head, -.016, .168, [(-.02, .562), (.004, .564), (.022, .580), (.046, .628), (.076, .660), (.116, .672), (.156, .658), (.182, .622), (.190, .584),
                                             (.226, .568), (.262, .536), (.258, .496), (.20, .466), (.09, .448), (-.02, .446)], WHITE)
    BELLY = smooth_poly([(0, .140), (.062, .156), (.108, .198), (.123, .250), (.115, .310), (.100, .365), (.088, .410), (.076, .470), (0, .49)], sym=True)
    STAR = smooth_poly([(0, .264, 1), (.0135, .321, 1), (.054, .335, 1), (.0135, .349, 1), (0, .407, 1)], sym=True)

    def front(ctx, col):                                                           # 白肚皮从下巴一直到腿根，胸前一颗四角星
        x, y, z = ctx.pos.T; on = (ctx.prim == torso) & (y < .02)
        k = aa_mask(np.where(on, _sd_poly2d(x.astype(np.float32), z.astype(np.float32), BELLY), .1), .003)
        t = mix(WHITE, '#dcc6e6', (smoothstep(.428, .438, z + .25 * x * x) * .8)[:, None])
        col = col * (1 - k[:, None]) + t * k[:, None]
        return mix(col, '#f6b52f', aa_mask(np.where(on, _sd_poly2d(x.astype(np.float32), z.astype(np.float32), STAR), .1), .0018)[:, None])

    def bands(ctx, col):                                                           # 大腿外侧后缘两道短楔：宽头在后，尖朝前
        x, y, z = ctx.pos.T; k = np.zeros(len(x))
        for y0, y1, z0, up, w in [(.050, .160, .172, .048, .0165), (.063, .150, .122, .036, .0145)]:
            u = np.clip((y - y0) / (y1 - y0), 0, 1.25)
            d = np.maximum.reduce([np.abs(z - z0 - up * u ** 1.3) - w * np.minimum(u, 1) ** .8, y0 - y, y - y1 - .02, .105 - np.abs(x)])
            k = np.maximum(k, aa_mask(np.where(np.isin(ctx.prim, hips), d, .1), .002))
        return mix(col, GOLD, k[:, None])
    toes = [[(x, y - .02, z) for x, y, z in l] for l in paw_toes(pc, pr, n=2, spread=.60)]
    toes = [[(x + .018, y, z) for x, y, z in l] for l in toes]
    skin = Skin(FUR, gradient(FUR_D, axis=(0, 0, -1), lo=-.30, hi=-.02, alpha=.36), white, front, bands, strokes(INK, toes, w=.0065, prim=paws))
    body = m.add(c.build('body', skin, tris=2080, face=False, voxel=.0080))
    pale_glow(body, k=.36, lo=.40, hi=.72)
    side_eyes(m, c, EYE, YAW, (.0220, .0335), bead, WHITE, INK, fill=.80, res=8, lid=1.5, dense=3.2, lift=.0026, glow=.55, lid_w=.13)
    snout_lines(m, c, -.208, .522, k=.86, stem=.006)
    arm = limb(body, [(.092, -.008, .418), (.143, -.046, .358), (.184, -.088, .300), (.201, -.107, .266)], r=[.047, .050, .047, .042],
               skin=Skin(FUR, gradient(FUR_D, axis=(0, 0, -1), lo=-.36, hi=-.22, alpha=.3),
                         strokes(INK, [[(.201 + d, -.158, .270), (.204 + d, -.154, .249), (.203 + d, -.134, .234)] for d in (-.014, .014)], w=.0055, both=False)),
               bone='arm.L', tris=230)
    pale_glow(arm, k=.36, lo=.40, hi=.72)
    m.add(arm, both=True)
    for s, k in ((1, 'L'), (-1, 'R')):                                             # 开口朝外四十来度；待机时轮流往外转一转
        e, p = up_ear('ear.' + k, (s * .096, .045, .690), (s * .27, .24, 1), (s * .80, -1, .10), .322, .068, FUR, thick=.056, side=s, n=23, pink='#ee9fb2', pink_d='#df8ea4',
                      marks=[(-s, .72, .56, .085), (-s, .58, .56, .085)], back=[(s, .74, .78, .095), (s, .59, .74, .095), (-s, .74, .50, .07), (-s, .59, .50, .07)])
        m.bone('ear.' + k, 'head', e.at(0, 0), e.at(0, .29)); m.add(p)
    crown(m, (0, -.040, .718), .067, .050)
    cloud_tail(m, (0, .246, .256), .118, '#fdf4ff', '#cba4da', tris=470)

    def life(cw):
        if cw.name == 'faint':
            return
        ax = {s: unit((s * .27, .24, 1)) for s in (1, -1)}
        for f in range(1, cw.span + 2):
            u = (f - 1) / cw.span; s = np.sin(2 * np.pi * u)
            if cw.name == 'idle':                                                  # 看两边；看哪边，另一只耳朵就往后转去听
                add_turn(cw, 'head', f, (0, 0, 1), -10 * np.sign(s) * abs(s) ** 1.6)
                add_turn(cw, 'ear.R', f, ax[-1], -78 * smoothstep(.25, .85, -s)); add_turn(cw, 'ear.L', f, ax[1], 78 * smoothstep(.25, .85, s))
                add_turn(cw, 'tail1', f, (0, 0, 1), 30 * s)
            else:
                add_turn(cw, 'tail1', f, (0, 0, 1), 11 * np.sin((2 if cw.loop else 4) * np.pi * u))
            if cw.name == 'attack':                                                # 不出招的那只手往外让开，不扎进肚子
                add_turn(cw, 'arm.R', f, (0, 1, 0), 17 * np.sin(np.pi * u) ** 2)
    clip_tweak(m, life)
    return tex_dense(m, {'body': 1.15, 'tail': .55, 'arm*': .8, 'crown': 1.5})
