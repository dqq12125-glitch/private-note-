# 街巷猫。大圆头、短身子、细踝，弧形高尾和蓝灰三角耳；侧面照四面图收短，花纹是一头粗一头尖的楔子。
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mon34 import thin_decals, unfold, limit
from mons._mon35 import eye_art, own_eyes
from mons._ride43 import sink_rim, tidy
from mons.springdeer import feet
from mons.teabud import short_steps, poly_sd

FUR, WHITE, INK, GOLD = '#91a5b1', '#eaf4f9', '#304250', '#ffc353'
TAIL = [(0, .285, .372), (0, .392, .410), (0, .482, .510), (0, .502, .648), (0, .538, .776), (0, .618, .850), (0, .712, .860)]


def build():
    m = Mon('citycat', gait='quad', stride_scale=.76, energy=.97, habit='tail_wag', tail_wag=1.16, ear_soft=.56, attack_style='lunge')
    quad_rig(m, hip=(0, .166, .326), chest=(0, -.183, .347), neck=(0, -.249, .494),
             top=(0, -.307, .891), legs=(.120, -.195, .190, .295), tail=TAIL[::2])
    c = Clay(k=.045)
    c.tube([(0, .180, .329), (0, .080, .322), (0, -.010, .318), (0, -.174, .34)], r=[.186, .180, .172, .181], ry=[.174, .180, .180, .180],
           bones=['body', 'spine2'], name='back')
    c.ell((0, -.202, .356), (.180, .165, .180), bone='spine2', name='chest')
    c.tube([(0, -.206, .39), (0, -.26, .527)], r=[.151, .142], bone='neck', name='neck')
    c.ell((0, -.300, .663), (.255, .214, .219), bone='head', name='head')
    c.ell((0, -.346, .590), (.258, .180, .138), bone='head', k=.047, name='chin')
    c.ell((0, -.512, .585), (.090, .064, .060), bone='head', name='muzzle', k=.044)
    # 耳朵根部先鼓一点，耳片插进来不留硬缝
    c.ell((.150, -.282, .806), (.080, .052, .050), bone='head', both=True, name='earbase', k=.040)
    toes = []
    paw = (.064, .078, .046)
    c.ell((.110, -.191, .280), (.088, .112, .132), both=True, bone='leg.fl', name='hip.fl', k=.026, crease=.39)
    p = leg(c, (.12, -.191, .275), (.123, -.199, 0), r=(.077, .060), paw=paw, bone='leg.fl', knee=(.121, -.182, .122))
    toes += paw_toes(p, paw, h=.87)
    pr = (.061, .064, .046)
    c.ell((.110, .186, .280), (.090, .108, .134), both=True, bone='leg.bl', name='hip.bl', k=.026, crease=.39)
    c.tube([(.114, .186, .272), (.122, .194, .190), (.122, .224, .128), (.122, .208, .046)], r=[.080, .074, .057, .056], bone='leg.bl', k=.028, crease=.15, both=True, name='leg.bl')
    p = (.122, .190, .044)
    c.ell(p, pr, bone='leg.bl', k=.022, both=True, name='paw.bl')
    toes += paw_toes(p, pr, h=.87)
    c.box((0, 0, -.10), (.6, .6, .10), round=0, op='sub', k=.003, bone='body', name='floor')               # 脚底是平的
    head = [c.prim_id(q) for q in ('head', 'chin', 'muzzle')]
    trunk = [c.prim_id(q) for q in ('neck', 'chest', 'back')]
    fr = [c.prim_id(q) for q in ('leg.fl', 'leg.fr', 'hip.fl', 'hip.fr')]; bk = [c.prim_id(q) for q in ('leg.bl', 'leg.br', 'hip.bl', 'hip.br')]
    R = .255
    # 脸上的白：横坐标是绕着头转过去的弧长；眉心三个尖，眼睛下面往脸侧收
    mask = smooth_poly([(-.06, .36), (.14, .39), (.29, .435), (.352, .485), (.340, .535), (.285, .572), (.205, .592), (.130, .600), (.078, .632), (.066, .672),
                        (.052, .716, 1), (.038, .700, 1), (.020, .738), (0, .762), (-.06, .762)], sym=False)

    def tabby(ctx, col):
        x, y, z = ctx.pos.T; ax = np.abs(x)
        arc = np.arctan2(ax, -(y + .300)) * R
        col = mix(col, WHITE, (smoothstep(.003, -.003, poly_sd(arc, z, mask)) * np.isin(ctx.prim, head))[:, None])
        def stroke(v, w, keep):
            nonlocal col
            col = mix(col, GOLD, (aa_mask((np.abs(v) - w).astype(np.float32), .002) * keep)[:, None])
        for i in (-1, 0, 1):                                      # 背上三条跨过脊线，额头三条
            h = z - (.317 if i == 0 else .351)
            stroke(y - .098 - .088 * i - .18 * (.493 - z), .028 * np.sqrt(np.clip(h / .139, 0, 1)), (h > 0) & (y > -.05))
            h = z - (.777 if i == 0 else .801)
            stroke(x - i * .066 - .16 * i * (.881 - z), .022 * np.sqrt(np.clip(h / .094, 0, 1)), (h > 0) & (y < -.258))
        wedge = lambda t: np.clip(t, 0, 1) ** .75 * np.sqrt(np.clip(1 - (np.clip(t - .82, 0, 1) / .18) ** 2, 0, 1))       # t=0 是尖，t=1 是圆钝的粗头
        for h, tip0 in ((.590, -.408), (.660, -.424)):              # 脸颊后面两块短楔子，尖朝前
            t = (y - tip0) / .118
            stroke(z - h - .10 * (y + .33) * (1 if h > .6 else -1), .0195 * wedge(t), (ax > .15) & (t > 0) & (t < 1) & np.isin(ctx.prim, head))
        F, B = np.isin(ctx.prim, fr), np.isin(ctx.prim, bk)
        ang = np.degrees(np.arctan2(ax - .121, -(y + .190)))         # 前腿：从前面粗，往外侧收尖
        for h in (.112, .188):
            t = (112 - ang) / 135
            stroke(z - h - .012 * np.sin(np.radians(ang)), .0150 * wedge(t), F & (t > 0) & (t < 1))
        ang = np.degrees(np.arctan2(ax - .118, y - np.interp(z, (.14, .24), (.214, .190))))        # 后腿：贴着后沿，尖朝前下
        for h in (.150, .236):
            t = (120 - ang) / 92
            stroke(z - h - .030 * (t - .5), .0185 * wedge(t), B & (t > 0) & (t < 1))
        return col
    sk = Skin(FUR, gradient('#677c91', axis=(0, 0, -1), lo=-.41, hi=-.045, alpha=.36),
              patch(WHITE, shape='front', poly=smooth_poly([(0, .155), (.070, .172), (.112, .225), (.128, .300), (.122, .385), (.098, .455), (.060, .52), (0, .54)], sym=True), c=(0, -.215, 0), depth=.02, prim=trunk + fr),
              patch(WHITE, c=(0, -.030, .146), r=(.190, .290, .128), prim=trunk), tabby,
              strokes(INK, toes, w=.0065, prim=[c.prim_id('paw.' + j) for j in ('fl', 'fr', 'bl', 'br')]))
    body = m.add(c.build('body', sk, tris=2560, face=False, voxel=.009))
    tail = limb(body, TAIL, r=[.054, .050, .052, .055, .057, .058, .052], bones=['tail1', 'tail2', 'tail3'],
                skin=Skin(FUR), name='tail', tris=500, reach=.018, until=.14)
    tail.n = unit(tail.n + .82 * tail._clay.grad(tail.v))          # 尾根露在外面的部分顺着腰背的法线
    m.add(tail)
    face(m, body, at=(0, -.500, .655), style='bead', size=(.117, .112), gap=.126, iris='#728996', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=FUR)

    def eye(cv, s):
        # 高高的瞳仁顶着上眼皮，只有两边露白；上眼皮一道粗线，下沿细
        eye_art(cv, s, .0590, .0555, sclera='#ffffff', ink=INK, iris='#5d7282', ir=(.0435, .0585), pupil='#2c3b47', pr=(.0220, .0320), look=(-s * .0055, .0010), low='#93a8b5',
                hl=((-.40, .44, .36, .27),), rim=.0048,
                lines=[([(-.058, .012), (-.040, .0435), (.000, .0575), (.040, .0445), (.0600, .010)], .0150, .5)])
    own_eyes(m, body, (0, -.500, .655), .126, (.140, .134), eye, n=6, offset=.0045, tex=176, dense=2.8, glow=.25, tilt=-9)
    # 嘴：两段一样大的弧拼成一个 W，嘴角往上收
    arc_ = [(.000, -.004), (.010, -.017), (.030, -.0235), (.052, -.019), (.066, -.005)]
    m.add(face_draw(body, (0, -.565, .570), [
        ('line', arc_, .0088, INK, .3), ('line', [(-x, z) for x, z in arc_], .0088, INK, .3),
        ('fill', [(-.027, .040), (0, .041), (.027, .040), (.028, .032), (.012, .017), (0, .012), (-.012, .017), (-.028, .032)], INK),
        ('oval', (-.003, .033, .015, .0045), '#7b909d')], n=9))
    for j, h in enumerate([.590, .566, .543]):
        p, _ = surface_at(body, (.150, 0, h), (0, -1, 0))
        dz = .030 - j * .040
        pts = [p + (0, .007, 0), p + (.045, -.012, .008 + dz * .18), p + (.105, -.004, .008 + dz * .55), (.330, p[1] + .045, h + dz * 1.05)]
        m.add(strip_decal(_wrap_part(f'whisker{j}.L', *_tube_mesh(pts, [.0036, .0033, .0025, .001], segs=4, samples=6, round_cap=0), Skin(INK), bone='head', line=.09), bins=6), both=True)
    # 耳朵：宽底、尖顶的三角，薄一些，脸朝正前方偏外一点，侧面看也是三角
    ear = Puff([(-.070, -.034), (.056, -.074), (.082, -.034), (.070, .082), (.018, .204), (.001, .213), (-.015, .198), (-.058, .128), (-.098, .038)], at=(.167, -.284, .787), dir=(.29, .05, .957),
               face=(.32, -1, .06), thick=.078, rim=.016, cup=.20)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(.012, .18), both=True)
    inside = [(-.060, .052), (-.034, .118), (-.006, .180), (.008, .180), (.048, .080), (.062, .010), (.004, .026)]
    e1 = ear.part('ear.L', Skin(FUR, ear.fill('#657888', inside, sides='front'),
                                 ear.line(INK, [(-.064, .046), (-.038, .116), (-.008, .184), (.010, .184), (.052, .080), (.066, .006)], .0070, sides='front')),
                   bone='ear.L', tris=300)
    # 根部厚、尖上薄：侧面看也是一个三角
    d = unit(np.array([.29, .05, .957])); q = unit(np.array([.32, -1, .06])); q = unit(q - d * (q @ d))
    rel = e1.v - np.array([.167, -.284, .787]); t = np.clip((rel @ d) / .20, 0, 1); h = rel @ q
    e1.v = e1.v + (h * (1.75 * (1 - t) + .55 * t - 1))[:, None] * q
    # 根部的法线借头的，描边收细：耳朵从头里长出来，不留一道硬边
    g = c.grad(e1.v); b = smoothstep(.34, .06, t) * smoothstep(.10, .75, np.sum(e1.n * g, 1)); e1.n = unit(e1.n * (1 - b)[:, None] + g * b[:, None])
    e1.line = .40 + .60 * smoothstep(.10, .34, t)
    m.add(e1, both=True)
    thin_decals(m, names=("lid", "face_"))
    sink_rim([p for p in m.parts if p.name.startswith(('eye.', 'mouth'))], .0030)
    unfold(m)

    def prowl(cw):
        short_steps(cw)
        for k in ('tail1', 'tail2', 'tail3'):
            limit(cw, k, pitch=(-15, 13), yaw=27)
        if cw.name == 'idle':
            for f in range(1, cw.span + 2):
                t = 2 * np.pi * (f - 1) / cw.span
                cw.set(f, 'head', rot=[((0, 0, 1), -.42 * np.sin(t / 2) ** 4), ((1, 0, 0), .040 * np.sin(t / 2) ** 4)])
                cw.set(f, 'neck', rot=[((0, 0, 1), -.13 * np.sin(t / 2) ** 4)])
                for k, w in enumerate([.35, .18, .12]):
                    cw.set(f, 'tail' + str(k + 1), rot=[((0, 0, 1), -w * np.cos(t - k * .36)), ((1, 0, 0), .07 * np.sin(2 * t - k * .4))])
        tidy(cw)
        feet(cw)
    return clip_tweak(m, prowl)
