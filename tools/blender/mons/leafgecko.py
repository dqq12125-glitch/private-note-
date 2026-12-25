# 叶壁虎。侧面照四面图：尖吻在眼睛前面两成身高，眼睛长在头两侧，尾巴是一片立着的薄叶子，底下托着浅色的尾梗。
from kit import *
from kit.face import VectorCanvas
from mons._re61 import *

GREEN, MINT, SHADE, DARK, INK = '#7fc676', '#dcfaeb', '#b4ddd8', '#226443', '#14402f'


def eye(side, size):
    """圆眼睛，鼻子那边下角收成一个钝角；上半圈虹膜是深橄榄色，底下一弯浅黄绿，黑眼珠占六成宽"""
    cv = VectorCanvas(size, size, aa=4)
    X = lambda q: [(side * x * .87, y * .87) for x, y in q]                       # x 负的是鼻子那边
    rim = cv.sd_curved_poly(X([(0, 1), (-.62, .80), (-.96, .22), (-.95, -.40), (-.74, -.78), (-.30, -.96), (.32, -.94), (.84, -.55), (1, .02), (.72, .72)]))
    cv.fill(rim, '#9dac3e')
    cv.push_clip(rim)
    cv.fill(cv.sd_ellipse(0, .62, .95, .60), '#66751d', soft=.16)
    cv.fill(cv.sub(cv.sd_ellipse(side * .02, -.04, .84, .86), cv.sd_ellipse(side * -.10, .22, .86, .84)), '#cddb70', soft=.05)
    pu = cv.sd_ellipse(side * -.10, .03, .50, .60)
    cv.fill(pu, '#123b2a')
    cv.push_clip(pu)
    cv.fill(cv.sd_ellipse(side * -.10, -.36, .40, .26), '#1f5238', soft=.14)
    cv.pop_clip()
    cv.fill(cv.sd_ellipse(-.20, .32, .185, .20), '#ffffff')
    cv.fill(cv.sd_ellipse(.36, -.34, .095, .10), '#ffffff')
    cv.pop_clip()
    cv.stroke(rim, INK, width=.10)
    cv.push_clip(cv.sd_halfplane(0, .10, 0, -1))
    cv.stroke(rim, INK, width=.155)
    cv.pop_clip()
    return cv.render()


def foot(m, k, ankle, turn, spread, r=.108):
    """三根细趾，趾尖是圆垫"""
    b = 'leg.' + k
    c = Clay(k=.012)
    ax = np.asarray(ankle, float)
    c.ell(ax + (0, 0, -.004), (.037, .040, .029), bone=b)
    for i in (-1, 0, 1):
        a = np.radians(turn + i * spread)
        v = np.array([np.sin(a), -np.cos(a), 0])
        p = np.array([ax[0], ax[1], .021]) + v * r * (1.05 if i == 0 else 1)
        c.tube([ax + v * .018 - (0, 0, .006), p], r=[.0205, .0125], bone=b, k=.009)
        c.ell(p, (.0245, .0245, .020), bone=b, k=.005)
    m.add(c.build('paw.' + k, Skin(GREEN, gradient('#5fae66', axis=(0, 0, -1), lo=-.045, hi=-.004, alpha=.5)), face=False, sym=False,
                  voxel=.0055, tris=190), both=True)


def build():
    m = Mon('leafgecko', gait='quad', energy=.86, plant=True, habit='tail_wag', ear_soft=.69, tail_wag=.5)
    quad_rig(m, hip=(0, .13, .25), chest=(0, -.14, .27), neck=(0, -.195, .44), top=(0, -.24, .72), legs=(.125, -.14, .14, .24))
    c = Clay(k=.03)
    EYE, YAW = (.145, -.343, .613), 38
    # 身子：背从脖子往后缓缓落下，肚皮离地一成二
    c.tube([(0, .195, .240), (0, .13, .245), (0, .03, .260), (0, -.07, .268), (0, -.155, .268)], r=[.052, .098, .134, .134, .118],
           ry=[.070, .118, .130, .130, .112], bones=['body', 'spine2'], name='trunk', samples=24)
    c.tube([(0, -.140, .270), (0, -.185, .350), (0, -.200, .425), (0, -.195, .50)], r=[.118, .110, .104, .10], ry=[.112, .102, .098, .10],
           up=(0, -1, 0), bone='neck', name='neck', samples=20)
    # 头：后脑圆，往前收成尖吻；下巴另垫一圈宽的
    H = [(-.112, .640, .484, .122), (-.158, .690, .434, .182), (-.212, .706, .405, .204), (-.275, .690, .402, .168), (-.340, .660, .408, .130),
         (-.392, .640, .418, .128), (-.430, .622, .430, .121), (-.456, .606, .446, .104)]
    c.tube([(0, y, (a + b) / 2) for y, a, b, w in H], r=[(a - b) / 2 for y, a, b, w in H], ry=[w for *_, w in H], bone='head', name='skull', samples=26)
    J = [(-.136, .476, .056, .135), (-.190, .478, .080, .208), (-.265, .474, .076, .217), (-.340, .472, .066, .206), (-.396, .478, .064, .190),
         (-.436, .487, .057, .160)]
    c.tube([(0, y, z) for y, z, h, w in J], r=[h for _, _, h, _ in J], ry=[w for *_, w in J], bone='head', name='jaw', k=.026, samples=22)
    eye_mound(c, EYE, YAW)                                                       # 眼睛整个贴在鼓包上，正面看才是竖直的
    c.ell((.110, -.215, .664), (.076, .090, .070), bone='head', both=True, k=.022, name='lobe.L')
    # 腿：前腿直着往外撇，后腿膝盖张开
    c.tube([(.100, -.130, .270), (.146, -.120, .175), (.142, -.160, .040)], r=[.064, .053, .035], bone='leg.fl', both=True, k=.018, crease=.25, name='leg.fl')
    c.tube([(.085, .110, .245), (.182, .078, .172), (.204, .158, .092), (.206, .158, .036)], r=[.084, .067, .043, .036], bone='leg.bl', both=True, k=.018, crease=.3, name='leg.bl')
    foot(m, 'fl', (.142, -.162, .036), 18, 50)
    foot(m, 'bl', (.206, .148, .036), 38, 52)
    trunk = [c.prim_id(n) for n in ('trunk', 'neck')]
    lip = RoundLine(-.27, [(0, .490), (9, .499), (18, .508), (28, .505), (42, .496), (58, .502), (74, .511), (88, .522), (98, .534), (106, .547)])

    mint = underside_mint(c, lip, MINT, SHADE, ['skull', 'jaw'], ['trunk', 'neck'], 106, .482,
                          lambda a, y, z: np.maximum(a - .102 + .13 * np.clip(z - .26, 0, 1), y + .165 + .30 * np.clip(.26 - z, 0, 1)),
                          lambda a, y, z: np.maximum(z - .186 + 1.4 * (y - .01) ** 2, a - .125), .370)
    dots = []
    for y, s, w, h in [(-.075, .078, .018, .014), (-.012, .080, .038, .023), (.078, .080, .034, .020), (-.022, .122, .019, .013),
                       (.044, .122, .020, .013), (.122, .104, .017, .011)]:        # s = 从背脊往下走多远
        g = s / .13
        p, _ = c.surface((0, y, .262), (np.sin(g), 0, np.cos(g)))[:2]
        dots.append((np.asarray(p, float), w, h))

    def spotted(ctx, col):
        P = ctx.pos.astype(float).copy(); P[:, 0] = np.abs(P[:, 0])
        d = np.full(len(P), 9.)
        for p, w, h in dots:
            q = P - p
            d = np.minimum(d, (np.sqrt((q[:, 1] / w) ** 2 + (np.hypot(q[:, 0], q[:, 2]) / h) ** 2) - 1) * h)
        return ink_on(col, DARK, aa_mask(np.where(np.isin(ctx.prim, trunk), d, 9), .002), ctx)
    skin = Skin(GREEN, gradient('#4b9c67', axis=(0, 0, -1), lo=-.36, hi=-.04, alpha=.33), mint, spotted)
    body = m.add(c.build('body', skin, tris=2060, face=False, voxel=.008))
    pale_glow(body)
    side_spine(body, trunk)
    side_eyes(m, c, EYE, YAW, (.068, .069), eye, GREEN, INK)
    m.add(ribbon('mouth', c, lip.points(c, -94, 94, 27, tail=[(100, .539)]), .0105, INK, n=52, taper=(.07, .07)))
    m.add(face_draw(c, (0, -.50, .553), [('oval', (s * .036, .008, .0085, .0060), INK) for s in (1, -1)], n=4, name='nostrils'))
    # 眼包和额头之间的折痕
    for s in (1, -1):
        m.add(ribbon('fold.' + ('L' if s > 0 else 'R'), c, [(s * .049, -.240, .720), (s * .047, -.270, .710), (s * .058, -.306, .684)], .0085, INK, n=7,
                     taper=(.0, .8)))
    # 头顶的叶子
    stem = [(0, -.215, .690), (-.003, -.206, .745), (-.020, -.182, .790)]
    m.bone('ear.L', 'head', stem[0], (-.136, -.010, .915))
    m.add(strip_decal(limb(body, stem, r=[.015, .0125, .010], skin=Skin(DARK), bone='ear.L', tris=60, name='stem', voxel=.006)))
    m.add(leafy('leaf', stem[-1], (-.74, 1, .56), (-1, -.68, .04), .375, .095, .040, 'ear.L', DARK, 22)[1])
    # 尾巴：短尾梗 + 立在正中的薄叶子
    m.bone('tail1', 'body', (0, .165, .250), (0, .345, .275))
    m.bone('tail2', 'tail1', (0, .345, .275), (0, .575, .525))
    keel = [(0, .130, .245, .080), (0, .210, .238, .064), (0, .300, .228, .046), (0, .400, .256, .031), (0, .500, .330, .018), (0, .590, .450, .006)]
    K = catmull(np.array(keel), 60)

    def under(ctx, col):                                                           # 整条下沿到尖都是浅色
        P = ctx.pos
        d = P[:, 2] - np.interp(P[:, 1], K[:, 1], K[:, 2]) - .004 + .010 * smoothstep(.40, .56, P[:, 1])
        k = aa_mask(d, .003)
        return col * (1 - k[:, None]) + mix(MINT, SHADE, (smoothstep(-.70, -.90, ctx.nrm[:, 2]) * .7)[:, None]) * k[:, None]
    from kit.parts import _tube_mesh, _wrap_part
    from mons._mon65b import disc
    path = Path(keel)
    m.add(_wrap_part('tail', *_tube_mesh([p[:3] for p in keel], [p[3] for p in keel], segs=10, samples=13, round_cap=0),
                     Skin(GREEN, under), bone='tail1'))
    fan = Puff([(-.020, -.05), (.050, .03), (.128, .155), (.142, .29), (.088, .42), (.012, .530, 1), (-.078, .39), (-.106, .24), (-.070, .08)],
               at=(0, .190, .270), dir=(0, .845, .535), face=(1, 0, 0), thick=.046, rim=.006)
    rib = [(0, .02), (.012, .18), (.004, .33), (.006, .505)]
    veins = [fan.line('#2f6f41', [(.010, a), (s * .045, a + .040), (s * .090, a + .058)], .0036, alpha=.85) for a, s in [(.10, 1), (.20, 1), (.15, -1), (.26, -1)]]
    m.add(disc(fan, 'fan', Skin('#79c066', fan.along('#93d06a', .1, 1), fan.line(DARK, rib, .0056), *veins, fan.edge('#bfeb84', .010, alpha=.7), under),
               'tail2', n=24, keep=[(.012, .530)]))
    for p in m.parts[-2:]:
        u = np.clip((p.v[:, 1] - .165) / .41, 0, 1); f = smoothstep(.28, .62, u); g = smoothstep(-.14, .10, (p.v[:, 1] - .165) / .41)
        p.w = {'body': 1 - g, 'tail1': g * (1 - f), 'tail2': g * f}; p.bone = None

    def life(cw):
        if cw.name == 'faint':
            return
        no_leg_scale(cw)
        for f in range(1, cw.span + 2):
            u = (f - 1) / cw.span; s = np.sin(2 * np.pi * u)
            if cw.name == 'idle':                                                  # 尾巴左右一样远；看左、看右各一次
                add_turn(cw, 'tail1', f, (0, 0, 1), -22 * s); add_turn(cw, 'tail1', f, (1, 0, 0), -9 * s * s); add_turn(cw, 'tail2', f, (0, 0, 1), -15 * np.sin(2 * np.pi * u - .4))
                add_turn(cw, 'head', f, (0, 0, 1), 31 * np.sign(s) * abs(s) ** 1.6)
            elif cw.name in ('walk', 'run'):
                add_turn(cw, 'tail1', f, (0, 0, 1), 13 * s); add_turn(cw, 'tail2', f, (0, 0, 1), 9 * np.sin(2 * np.pi * u - .8))
            if cw.name in ('cast', 'attack', 'happy'):
                add_turn(cw, 'tail1', f, (0, 0, 1), 16 * np.sin(2 * np.pi * u)); 
    clip_tweak(m, life)
    return tex_dense(m, {'body': 1.2, 'paw*': .42, 'stem': .5, 'tail': .7, 'fan': .85, 'leaf': .85})
