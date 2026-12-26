# 冬雪鹿：浅蓝的小鹿，长耳朵里是粉的，两只毛球耳罩用一根细带子连着，头上一对冰枝角，脖子围着一圈雪白的长毛，胸口一朵六瓣雪花
# 能骑着跑：毛领后面一小段平背，座位在 body / spine2 交界的背脊上（0, .055, .392）
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mane38 import Mane
from mons._mon35 import eye_art, own_eyes
from mons._mon38 import gait, soft_nrm
from mons._mon40 import crop_ell, field, head_first, look_around, wrap_up

INK, FUR, LIGHT, SHADE, DEEP = '#1b3557', '#b7e4fa', '#e9f8ff', '#86c4e4', '#63acd6'
SNOW, SNOW2, PINK, MUFF = '#f7fcff', '#bfdcee', '#f3a9a0', '#6fcbec'


def antlers(m):
    """冰枝：五棱的管子，每一面自己一个颜色，棱上一道白边"""
    L = unit(np.array([-.45, -.55, .70]))

    def ice(ctx, cur):
        t = ctx.nrm.astype(float) @ L; u = ctx.uv[:, 0].astype(float)
        cur = mix(cur, '#5fb4dc', aa_mask(t + .18, .03)[:, None]); cur = mix(cur, '#d9f4fd', aa_mask(.34 - t, .03)[:, None]); cur = mix(cur, '#ffffff', aa_mask(.80 - t, .03)[:, None] * .9)
        return mix(cur, '#ffffff', smoothstep(.80, 1., u)[:, None] * .5)
    B = [[(.076, -.158, .655, .0205), (.092, -.150, .735, .0195), (.132, -.112, .825, .0180), (.164, -.088, .905, .0145), (.128, -.100, .994, .002)],
         [(.098, -.144, .748, .0150), (.150, -.150, .778, .0120), (.200, -.140, .806, .002)],
         [(.086, -.152, .712, .0135), (.066, -.176, .750, .0110), (.056, -.180, .794, .002)],
         [(.140, -.106, .838, .0135), (.112, -.122, .862, .0110), (.102, -.128, .900, .002)]]
    for i, P in enumerate(B):
        q = np.array(P); V, F, UV = _tube_mesh(q[:, :3], q[:, 3], segs=5, samples=len(P) + (1 if i == 0 else 0), round_cap=0, up=(0, -1, .2))
        p = _wrap_part(f'ice{i}.L', V, F, UV, Skin('#93d3ef', ice, shade=.2), bone='head'); p.line = 1 - .75 * smoothstep(.45, 1., UV[:, 0].astype(float))   # 越到尖描边越细
        m.add(strip_decal(p, bins=5), both=True)


def muffs(m):
    c = Clay(k=.007); C = np.array([.146, -.096, .592]); c.ell(C, (.040, .054, .054), bone='head')
    n = 22; g = math.pi * (3 - 5 ** .5)
    for i in range(n):
        z = 1 - 2 * (i + .5) / n; r = math.sqrt(1 - z * z); d = np.array([r * math.cos(g * i), r * math.sin(g * i), z])
        if d[0] > -.45: c.ell(C + d * (.038, .050, .050), (.0185,) * 3, bone='head')
    p = c.build('muff.L', Skin(MUFF, gradient('#3b9ccb', axis=(0, 0, -1), lo=-.605, hi=-.545, alpha=.9), gradient('#8fdcf5', axis=(0, 0, 1), lo=.600, hi=.650, alpha=.8),
                field('#a9e8fa', lambda x, y, z, n: np.minimum(np.minimum(np.abs(np.hypot(y + .110, z - .612) - .010), np.abs(np.hypot(y + .078, z - .598) - .009)), np.abs(np.hypot(y + .100, z - .580) - .008)) - .0022 + .02 * (n[:, 0] * np.sign(x) < .3), soft=.0015, alpha=.8),
                shade=.3), tris=250, voxel=.0055, face=False)
    m.add(p, both=True)
    m.add(_wrap_part('band', *_tube_mesh([(.150, -.094, .630), (.118, -.098, .682), (.062, -.102, .708), (0, -.104, .715), (-.062, -.102, .708), (-.118, -.098, .682), (-.150, -.094, .630)],
          .0105, segs=6, samples=13, round_cap=0), Skin('#4aa6d2', gradient('#8fd6f0', axis=(0, 0, 1), lo=.700, hi=.722)), bone='head'))


def ruff(m):
    F = Mane(k=.040); F0 = F.leaf
    F.leaf = lambda *a, n=5, **k: F0(*a, n=n, **k)
    F.ball((0, -.128, .412), (.120, .112, .070), name='collar')
    F.ball((0, -.172, .330), (.106, .082, .108), name='bib')
    lo = dict(shade=.30, low=(0, 0, -1))
    C = np.array([0, -.118, 0.])

    def at(a, r, z, e=.92):
        t = math.radians(a); return C + (r * math.sin(t), -r * math.cos(t) * e, z)
    for a, z in [(24, .232), (52, .268), (82, .300), (112, .328)]:                    # 下一排：压着胸口和肩膀，越往前越低
        F.leaf([at(a, .100, z + .115), at(a + 2, .132, z + .060), at(a + 5, .150, z)], .052, .026, line=.6, both=True, hug=.35, **lo)
    F.leaf([at(0, .115, .300), at(0, .145, .245), at(0, .118, .190)], .052, .024, hug=.35, shade=.0)
    for a, z in [(66, .384), (96, .398), (126, .406), (156, .410)]:                   # 上一排：绕到脖子后面
        F.leaf([at(a, .086, z + .080), at(a + 2, .126, z + .046), at(a + 4, .154 - .012 * (a > 110), z)], .054, .026, line=.6, both=True, hug=.35, **lo)
    F.leaf([at(180, .080, .490), at(180, .112, .456), at(180, .138, .414)], .056, .026, line=.6, hug=.35, **lo)

    def tones(ctx, cur):
        x, y, z = ctx.pos.T.astype(float)
        cur = mix(cur, SNOW2, (smoothstep(.405, .440, z) * .8)[:, None])
        return mix(cur, SNOW2, (smoothstep(.055, .105, np.abs(x)) * smoothstep(.34, .26, z) * .8)[:, None])
    core, tips = F.parts('ruff', Skin(SNOW, tones, shade=.25), 330, [F.tones([SNOW], SNOW2)], voxel=.010, bone='spine2')
    m.add(core); m.add(tips)
    # 雪花：六根分开的枝，每根两对短杈
    L = []
    for i in range(6):
        t = i * np.pi / 3; d = np.array([np.sin(t), np.cos(t)]); s = np.array([d[1], -d[0]])
        L.append([(0, 0), tuple(d * .058)])
        for r0, w in ((.025, .017), (.041, .0145)): L.append([tuple(d * (r0 + w * .75) + s * w), tuple(d * r0), tuple(d * (r0 + w * .75) - s * w)])
    q = m.add(face_draw(core, (0, -.26, .328), [('line', q, .0095, '#3f9fcf') for q in L] + [('line', q, .0048, '#a4e3f7') for q in L], name='flake', bone='spine2', n=7, offset=.0045))
    im = np.asarray(q.img, float); k = 255. if im.max() > 1.5 else 1.; a = im[..., 3:4] / k                                # 空白的地方就是毛领的白，不去抄别处的颜色
    q.img = np.concatenate([im[..., :3] * a + np.asarray(rgb(SNOW), float) * k * (1 - a), np.full(a.shape, k)], -1).astype(np.asarray(q.img).dtype)


def build():
    m = Mon('winterdeer', gait='quad', energy=.85, plant=True, ear_soft=.48, habit='ear_flick', tail_wag=1.18, attack_style='lunge')
    quad_rig(m, hip=(0, .085, .275), chest=(0, -.120, .290), top=(0, -.175, .70), legs=(.064, -.118, .120, .24), tail=[(0, .165, .325), (0, .235, .335)])
    c = Clay(k=.034)
    c.tube([(0, .085, .282), (0, .01, .286), (0, -.10, .292)], r=[.116, .108, .112], ry=[.106, .098, .110], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.130, .298), (.112, .100, .122), bone='spine2', name='chest')
    c.tube([(0, -.105, .345), (0, -.125, .430), (0, -.140, .520)], r=[.095, .084, .090], bones=['spine2', 'head'], name='neck')
    PF, PB = (.046, .058, .033), (.046, .058, .032)
    c.tube([(.060, -.105, .270), (.063, -.115, .190), (.064, -.120, .110), (.065, -.124, .038)], r=[.060, .046, .038, .036], bone='leg.fl', both=True, k=.020, name='leg.fl')
    pf = (.066, -.142, .032); c.ell(pf, PF, bone='leg.fl', both=True, k=.010, name='paw.fl')
    lock(c, [(.066, -.085, .190), (.072, -.050, .172), (.074, -.034, .156)], .022, bone='leg.fl', both=True, tip=.003, k=.010, name='elbow.fl')
    c.ell((.092, .098, .232), (.074, .096, .110), bone='leg.bl', both=True, k=.030, name='thigh.bl')
    c.tube([(.104, .100, .190), (.108, .140, .148), (.107, .138, .098), (.107, .130, .040)], r=[.062, .043, .036, .036], bone='leg.bl', both=True, k=.016, name='leg.bl')
    pb = (.110, .112, .031); c.ell(pb, PB, bone='leg.bl', both=True, k=.010, name='paw.bl')
    lock(c, [(.110, .150, .178), (.114, .182, .166), (.116, .194, .148)], .022, bone='leg.bl', both=True, tip=.003, k=.010, name='hock.bl')
    S4 = ('.fl', '.fr', '.bl', '.br'); ids = lambda *n: [i for i in (c.prim_id(k + s) for k in n for s in S4) if i is not None and i >= 0]
    feet = ids('paw'); trunk = [c.prim_id(n) for n in ('torso', 'chest', 'neck')]
    jag = lambda u, a=.010: a * np.abs(np.mod(u, 1) - .5) * 2
    skin = Skin(FUR,
                field(LIGHT, lambda x, y, z, n: np.maximum(np.maximum(.366 - .02 * np.abs(y - .05) - z + jag(np.abs(x) * 26 + y * 8, .022), np.abs(x) - .085), -y - .06), soft=.004, prim=trunk),      # 背上一层雪
                field(SHADE, lambda x, y, z, n: np.maximum(z - .205 - jag(y * 30, .014), np.abs(x) - .10), soft=.005, prim=trunk, alpha=.8),                                                  # 肚皮
                field(SHADE, lambda x, y, z, n: np.maximum(np.abs(x) - .048 - .06 * (z - .1), z - .19), soft=.016, prim=ids('leg.fl'[:3]), alpha=.75),
                field(SNOW, lambda x, y, z, n: z - .050 - .006 * np.cos(x * 90), prim=feet + ids('leg'), soft=.006),
                strokes(INK, paw_toes(pf, PF) + paw_toes(pb, PB), w=.0050), shade=.20)
    body = m.add(c.build('body', skin, tris=1150, voxel=.0075, face=False))

    h = Clay(k=.030)
    h.ell((0, -.172, .585), (.142, .132, .118), bone='head', name='skull')
    h.ell((0, -.172, .512), (.140, .140, .080), bone='head', name='cheek')
    h.ell((0, -.262, .505), (.078, .062, .054), bone='head', k=.034, name='muzzle')
    lock(h, [(-.030, -.215, .690), (.004, -.225, .708), (.034, -.222, .722)], .026, bone='head', tip=.004, k=.012, name='curl')
    head = m.add(h.build('head', Skin(FUR, gradient(LIGHT, axis=(0, 0, 1), lo=.655, hi=.705, alpha=.9),
                 field(SNOW, lambda x, y, z, n: (np.sqrt((x / .076) ** 2 + ((y + .305) / .085) ** 2 + ((z - .492) / .054) ** 2) - 1) * .05),
                 field(SHADE, lambda x, y, z, n: np.maximum(z - .452, -.2 - n[:, 2] * 0), alpha=.55, soft=.008), shade=.25), tris=620, voxel=.0075, face=False)); head_first(m, head)
    # 腮边的毛尖：左右各三个，贴着脸往外往下翘
    G = Mane(k=.030); G.ball((0, -.172, .585), (.142, .132, .118)); G.ball((0, -.172, .512), (.140, .140, .080))
    for p in ([(.100, -.215, .560), (.140, -.196, .528), (.168, -.172, .498)], [(.100, -.215, .515), (.136, -.196, .482), (.156, -.176, .452)], [(.072, -.235, .490), (.104, -.215, .455), (.116, -.196, .430)]):
        G.leaf(p, .034, .022, both=True, hug=.35, n=5, line=.45, shade=.26, low=(0, 0, -1))
    _, tips = G.parts('cheeks', Skin(FUR, shade=.25), 120, [G.tones([FUR], SHADE)]); m.add(tips)
    ruff(m)

    # 长耳朵：正面朝前外，耳尖一小撮白毛
    e = Puff([(-.028, -.030), (-.046, .060), (-.050, .150), (-.040, .222), (-.018, .272), (-.004, .262, 1), (.010, .286, 1), (.018, .258, 1), (.034, .232), (.050, .150), (.046, .060), (.028, -.030)],
             at=(.084, -.062, .672), dir=(.14, .30, 1), face=(.80, -1, .25), thick=.040, rim=.012, cup=.22)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .25), both=True)
    m.add(e.part('ear.L', Skin(FUR, e.along(SNOW, .72, .92),
                               e.fill('#d9857f', [(-.024, .010), (-.034, .080), (-.032, .160), (-.014, .222), (.004, .240), (.022, .210), (.036, .150), (.034, .070), (.022, .010)], sides='front'),
                               e.fill(PINK, [(-.014, .030), (-.024, .085), (-.022, .158), (-.006, .214), (.008, .230), (.022, .200), (.034, .148), (.032, .070), (.020, .030)], sides='front'), shade=.2), bone='ear.L', tris=170), both=True)
    muffs(m); antlers(m)

    face(m, head, style='bead', at=(0, -.29, .566), size=(.036, .050), gap=.070, iris=INK, pupil=INK, rim=INK, mouth=None, cheek=None, brow=None, nose=None, skin_col=FUR)
    own_eyes(m, head, (0, -.29, .566), .070, (.040, .056), offset=.0042, draw=lambda cv, sd: eye_art(
        cv, sd, .0165, .0240, sclera='#1f3a5e', ink=INK, ir=(.0165, .024), pupil=None, low=None, rim=.0035,
        hl=((-.22, .42, .42, .30), (.30, -.42, .16, .12)), under=(), lines=()) or cv.fill(np.maximum(cv.sd_ellipse(0, 0, .0140, .0215), -cv.sd_ellipse(0, .010, .0200, .0215)), '#4d7da6'))
    m.add(face_draw(head, (0, -.33, .505), [
        ('fill', [(-.020, .027), (-.012, .032), (0, .030), (.012, .032), (.020, .027), (.010, .014), (0, .010), (-.010, .014)], INK),
        ('fill', [(-.0155, .026), (-.009, .0285), (0, .027), (.009, .0285), (.0155, .026), (.008, .0165), (0, .0135), (-.008, .0165)], '#f0968c'),
        ('line', [(0, .012), (0, -.004)], .0050, INK),
        ('line', [(-.036, .003), (-.031, -.008), (-.017, -.012), (0, -.004), (.017, -.012), (.031, -.008), (.036, .003)], .0062, INK, .35)], n=8, offset=.0042))

    # 毛球尾巴
    t = Clay(k=.012); t.ell((0, .208, .326), (.050, .048, .050), bone='tail1')
    for i in range(12):
        z = 1 - 2 * (i + .5) / 12; q = math.sqrt(1 - z * z); g = i * math.pi * (3 - 5 ** .5); d = np.array([q * math.cos(g), q * math.sin(g), z])
        if d[1] > -.6: t.ell(np.array([0, .210, .328]) + d * (.040, .038, .042), (.029,) * 3, bone='tail1')
    lock(t, [(0, .212, .362), (-.006, .218, .390), (.004, .226, .408)], .024, bone='tail1', tip=.003, k=.010, name='tuft')
    m.add(t.build('tail', Skin(SNOW, gradient(SNOW2, axis=(0, 0, -1), lo=-.322, hi=-.280, alpha=.9), shade=.2), tris=230, voxel=.0065, face=False))
    wrap_up(m, {'body': 1., 'head': 1.4, 'ruff': .8, 'ruff_tips': .8, 'cheeks_tips': .8, 'ear*': .7, 'muff*': .7, 'band': .4, 'ice*': .7, 'tail*': .6})

    def extra(cw):
        look_around(cw, -20, 3)
    return clip_tweak(gait(m, .24, .085, wag=.22, tails=('tail1',), stride=.8), extra)
