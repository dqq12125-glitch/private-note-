# 山巅花：四条短腿的苔石小兽，像一只慢吞吞的石头龟。前身抬着，白心脸连白肚皮，胸口四角冰星，背着六角甲壳；
# 两只大石头胳膊垂在身侧，头顶一朵合着瓣的大冰花和灰叶子，头、胳膊、甲壳上嵌着冰晶
from kit import *
from kit.paint import _sd_poly2d
from mons._mon34 import thin_decals, limit
from mons._mon66 import clean_uv, seat_face, rigid_face, steer, no_dig, still, on_side, again, thorns, snap_w
from mons._ride43 import tidy, drop_slivers
from mons.springdeer import feet

MOSS, DEEP, PALE = '#8fb39a', '#6b907e', '#b3cdb5'
WHITE, SHADE, INK = '#f3f9fb', '#bcd4e0', '#1f3c42'
PETAL, PETAL2, VEIN = '#d9f6fe', '#aee0f0', '#7fbbd0'
GREY, GREYD = '#98a3a2', '#66787a'
ICE = dict(col='#86e3ee', hi='#d8fbfd', lo='#4eaccb')
# 白脸连白肚皮：照正面图量的半边（离中线多远, 多高）
FACE = [(0, .108), (.115, .124), (.182, .200), (.202, .293), (.188, .385), (.160, .455), (.186, .505), (.226, .600),
        (.226, .682), (.196, .742), (.142, .770), (.088, .748), (.052, .700), (.036, .660), (0, .650)]


def move(m):
    def fix(cw):
        limit(cw, 'head', total=8)
        limit(cw, 'body', yaw=9)
        if cw.name == 'hit':
            limit(cw, 'body', pitch=(-7, 7), yaw=9)
        for k, s in (('L', 1), ('R', -1)):
            b = 'arm.' + k
            if cw.name in ('walk', 'run'):
                a = 15 if cw.name == 'walk' else 24
                for f in range(1, cw.span + 2):
                    t = 2 * math.pi * (f - 1) / cw.span
                    cw.set(f, b, rot=[((1, 0, 0), math.radians(-s * a * math.sin(t))),
                                      ((0, 1, 0), math.radians(-s * (4 + 3 * math.cos(2 * t))))])
            elif cw.name == 'attack':
                # 先抡起一只石拳，再往前砸；另一只往后让
                hit = (-58, -s * 4, -s * 10) if s > 0 else (24, -s * 8, 0)
                steer(cw, b, [(0, (0, 0, 0)), (.30, (34 if s > 0 else -14, -s * 14, 0)), (.52, hit), (.64, hit),
                              (1, (0, 0, 0))])
            elif cw.name == 'cast':
                steer(cw, b, [(0, (0, 0, 0)), (.34, (14, s * 4, 0)), (.55, (-40, -s * 30, 0)), (.74, (-32, -s * 24, 0)),
                              (1, (0, 0, 0))])
            elif cw.name == 'happy':
                steer(cw, b, [(0, (0, 0, 0)), (.16, (12, s * 2, 0)), (.38, (-34, -s * 34, 0)), (.55, (-20, -s * 18, 0)),
                              (.70, (-28, -s * 28, 0)), (1, (0, 0, 0))])
            else:
                limit(cw, b, total=24)
        still(cw, 'prop.flower')
        if cw.name in ('idle', 'walk', 'cast', 'happy'):
            for f in range(1, cw.span + 2):
                t = 2 * math.pi * (f - 1) / cw.span
                n = 1 if cw.name == 'idle' else 2
                cw.set(f, 'prop.flower', rot=[((0, 1, 0), math.radians(5 * math.sin(n * t + .4) - 5 * math.sin(.4))),
                                              ((1, 0, 0), math.radians(3.5 * math.sin(n * t + 2.) - 3.5 * math.sin(2.)))])
        if cw.name in ('hit', 'cast', 'idle'):
            no_dig(cw)
        tidy(cw, tol=(.0032, .0064, .009))
        feet(cw)
    return clip_tweak(m, fix)


def plates(center, seeds, line, light):
    # 甲壳上的六角缝：按从壳心看过去的方向，离哪颗种子最近分片；两片交界画深缝，缝下面一道亮边
    S = unit(np.asarray(seeds, float))
    C = np.asarray(center, float)

    def layer(ctx, cur, mask):
        d = unit((ctx.pos - C) / np.array((.292, .225, .300)))
        a = np.sort(np.arccos(np.clip(d @ S.T, -1, 1)), axis=1)
        gap = a[:, 1] - a[:, 0]
        cur = mix(cur, light, (smoothstep(.21, .17, gap) * smoothstep(.08, .11, gap) * mask)[:, None])
        return mix(cur, line, (smoothstep(.090, .060, gap) * mask)[:, None])
    return layer


def build():
    m = Mon('peakbloom', gait='quad', energy=.85, heaviness=1.15, habit='look', attack_style='swipe', stride_scale=.8,
            tail_wag=.6)
    m.bone('body', None, (0, .26, .33), (0, -.05, .35))
    m.bone('head', 'body', (0, -.05, .50), (0, -.06, .88))
    for a, y in (('leg.fl', -.045), ('leg.bl', .275)):
        m.bone(a, None, (.165, y, .25), (.182, y - .015, 0), both=True)
    m.bone('arm.L', 'body', (.235, .02, .53), (.345, -.02, .20), both=True)
    m.bone('tail1', 'body', (0, .42, .24), (0, .575, .165))
    m.bone('prop.flower', 'head', (0, -.03, .88), (0, -.03, 1.1))

    c = Clay(k=.045)
    # 上半身：头又大又深，脖子收一圈，肚子圆圆地挂到离地一成高
    c.bean([(.100, 0, 0, -.045), (.150, .150, .130, -.050), (.255, .236, .200, -.052), (.36, .226, .192, -.055),
            (.455, .200, .170, -.050), (.545, .246, .235, -.066), (.64, .270, .258, -.058), (.73, .254, .246, -.050),
            (.81, .208, .204, -.040), (.862, .140, .138, -.035), (.892, 0, 0, -.03)], bones=['body', 'head'], name='torso')
    c.ell((0, .155, .255), (.225, .235, .130), bone='body', name='hips')
    c.ell((0, .270, .440), (.292, .225, .300), bone='body', name='shell', crease=.55, k=.02)
    toes = []
    for j, y, q in (('fl', -.045, 1.), ('bl', .275, .96)):
        b = 'leg.' + j
        c.tube([(.158, y, .235), (.178, y - .005, .075)], r=[.106 * q, .098 * q], bone=b, both=True, name='shin.' + j,
               k=.03, crease=.35)
        c.ell((.183, y - .022, .052), (.106 * q, .112 * q, .054), bone=b, both=True, name='foot.' + j, k=.025)
        toes.append((b, y - .022, q))
    torso, shell = c.prim_id('torso'), c.prim_id('shell')
    poly = smooth_poly([(x * 1.04, z) for x, z in FACE], sym=True)
    seeds = [(0, 1, .06), (0, .60, .80), (.74, .62, .30), (-.74, .62, .30), (.68, .62, -.46), (-.68, .62, -.46),
             (0, .56, -.83), (1, .05, .02), (-1, .05, .02), (.62, .05, .78), (-.62, .05, .78), (.6, .05, -.8),
             (-.6, .05, -.8), (0, 0, 1)]
    lay = plates((0, .270, .440), seeds, DEEP, PALE)

    def shells(ctx, cur):
        return lay(ctx, cur, (ctx.prim == shell) * 1.)

    def under(ctx, cur):
        # 肚皮的白一直铺到后腿之间
        x, y, z = ctx.pos.T
        k = smoothstep(.004, -.004, z - (.165 - 1.6 * x * x)) * (y > -.12) * (y < .30) * np.isin(ctx.prim, [torso, c.prim_id('hips')])
        return mix(cur, SHADE, k[:, None])

    def heart(ctx, cur):
        x, y, z = ctx.pos.T
        d = _sd_poly2d(x.astype(np.float32), z.astype(np.float32), poly)
        front = smoothstep(-.015, -.055, y) * (ctx.prim == torso)
        # 下巴底下一弯灰影、肚皮下沿一弯灰影
        chin = np.abs(z - .447 - .75 * x * x) - .016 * np.clip(1 - (x / .135) ** 2, 0, 1)
        col = mix(np.repeat(rgb(WHITE)[None, :], len(x), 0), SHADE,
                  np.maximum(smoothstep(.190, .172, z - .55 * x * x), smoothstep(.003, -.003, chin) * (np.abs(x) < .135))[:, None])
        cur = mix(cur, col, (smoothstep(.0035, -.0035, d) * front)[:, None])
        q = np.clip(-ctx.nrm[:, 1], .30, 1)                                          # 斜着的地方照样一样细
        return mix(cur, '#5f8475', (smoothstep(.0088, .0054, np.abs(d) / q) * front * (z > .118))[:, None])
    # 头侧晶体底下的石缝
    side = (1, -.25, 0)
    cr = [[(.075, .765), (.092, .735), (.080, .705)], [(.092, .735), (.135, .724)], [(.080, .705), (.050, .690)]]
    skin = Skin(MOSS, shells, under, heart, on_side(DEEP, cr, side, w=.0045, prim=torso))
    body = m.add(c.build('body', skin, tris=1770, voxel=.0105, face=False))
    snap_w(rigid_face(body, 'head', .455, .525, others=('body',), y=(.10, .22)))

    # 脚爪、手爪：一颗颗厚厚的、前头带尖的石爪
    CLAW, NAIL = '#84a792', '#bfd3c0'
    for b, y, q in toes:
        items = [((.183 + dx, y + dy, .037), (ax, -1, -.30), .066, .041, .84)
                 for dx, dy, ax in ((-.062, -.070, -.50), (.006, -.094, .02), (.072, -.064, .60))]
        m.add(thorns('claw' + b[4:], items, CLAW, NAIL, b), both=True)

    # 粗石头胳膊：从侧面看是厚厚一大块；石缝从斜侧面画
    k = Clay(k=.03)
    k.tube([(.225, .02, .555), (.300, .030, .455), (.338, .010, .345), (.345, -.012, .250)], r=[.066, .080, .070, .062],
           ry=[.078, .108, .094, .074], bone='arm.L', name='arm')
    k.ell((.292, .040, .452), (.086, .114, .090), bone='arm.L', name='knob0', k=.016)
    k.ell((.348, .010, .330), (.070, .094, .078), bone='arm.L', name='knob1', k=.014)
    k.ell((.346, -.018, .236), (.064, .080, .050), bone='arm.L', name='fist', k=.02)
    cracks = [[(.150, .560), (.118, .515), (.140, .462), (.100, .405), (.112, .362)], [(.140, .462), (.182, .445)],
              [(.205, .400), (.186, .372), (.196, .345)], [(.112, .300), (.140, .275), (.132, .245)]]
    arm = k.build('arm.L', Skin(MOSS, on_side(DEEP, cracks, (1, -.55, 0), w=.0062, both=False),
                                gradient(DEEP, axis=(0, 0, -1), lo=-.26, hi=-.19, alpha=.6)), tris=276, voxel=.0085,
                  face=False, sym=False)
    m.add(arm, both=True)
    hand = [((x, y, .216), d, .066, .036, .9) for x, y, d in
            ((.318, -.070, (-.30, -.50, -1)), (.354, -.026, (.12, -.22, -1)), (.352, .032, (.12, .16, -1)))]
    m.add(thorns('nail.L', hand, CLAW, NAIL, 'arm.L'), both=True)
    m.add(limb(body, [(0, .415, .235), (0, .495, .185), (0, .580, .165)], r=[.088, .050, .010], bones=['tail1'],
               skin=Skin(MOSS), tris=90, name='tail'))
    # 腮帮子上一块凿出来的石头
    m.add(flat_part('jaw.L', [rock_pts((.226, -.075, .540), (.060, .084, .076), (0, 0, -20), n=16, box=3.6, seed=5, jit=.04)],
                    '#8caf98', hi='#b9d2bb', lo='#64897a', bone='head', both=True))

    # 胸口四角冰星
    z = .312
    y = float(np.asarray(c.surface((0, 0, z), (0, -1, 0))[0])[1])

    def diamond(tip, side):
        tip, side = np.array(tip), np.array(side)
        o = np.array((0, y, z))
        return [o + tip, o - tip, o + side, o - side, o + (0, -.034, 0), o + (0, .02, 0)]
    m.add(flat_part('star', [diamond((0, -.004, .094), (.040, 0, 0)), diamond((.090, .016, 0), (0, 0, .040))],
                    '#7fdbea', hi='#c9f6fa', lo='#4aa6c6', bone='body'))

    # 冰晶：头两边各一颗，甲壳上面两颗大的、下面两颗小的，胳膊上各两颗
    def gem(at, d, h, r, seed, tip=.36, bury=.035):
        return prism_pts(at, d, h, r, sides=6, tip=tip, bury=bury, seed=seed, jit=.08)
    for nm, bone, items in (
            ('gem_head', 'head', [gem((s * .185, .035, .795), (s * .8, .1, .60), .082, .042, 1 + (s < 0), bury=.020) for s in (1, -1)]),
            ('gem_shell', 'body', [gem((s * .195, .400, .590), (s * .62, .55, .56), .130, .066, 4 + (s < 0)) for s in (1, -1)] +
             [gem((s * .205, .425, .345), (s * .72, .70, .05), .088, .050, 6 + (s < 0)) for s in (1, -1)])):
        m.add(flat_part(nm, items, bone=bone, **ICE))
    for side_, s in (('L', 1), ('R', -1)):
        m.add(flat_part('gem_arm.' + side_, [gem((s * .352, .050, .490), (s * .85, -.05, .48), .092, .050, 9, bury=.022),
                                             gem((s * .400, .030, .335), (s * .97, -.1, .15), .070, .041, 10)],
                        bone='arm.' + side_, **ICE))

    # 头顶冰花：外圈四瓣（前后左右）兜着合起来，里圈四瓣从缝里露出尖
    base = np.array((0, -.030, .885))
    bud = [(-.036, -.01), (-.086, .040), (-.108, .105), (-.082, .182), (0, .252, 1), (.082, .182), (.108, .105),
           (.086, .040), (.036, -.01)]

    made = {}

    def petal(name, kind, ang, r0, start, bend, size, col, tris, cup=-.50):
        a, q = math.radians(ang), math.radians(start)
        rd = np.array((math.sin(a), -math.cos(a), 0))
        d = rd * math.sin(q) + np.array((0, 0, math.cos(q)))
        f = rd * math.cos(q) - np.array((0, 0, math.sin(q)))
        p = Puff(bud, at=tuple(base + rd * r0), dir=tuple(d), face=tuple(f), thick=.046, rim=.012, cup=cup, bend=bend, size=size)
        line = [(.018, .03), (.024, .075), (.016, .12)]
        skin = Skin(col, p.along('#bfe6f2', .42, .02), p.edge('#74b9d2', .0085), p.line(VEIN, line, .003, sides='front'))
        if kind in made:
            m.add(again(made[kind][0], made[kind][1], p, name, skin))
        else:
            made[kind] = (m.add(p.part(name, skin, bone='prop.flower', tris=tris)), p)
    for i, a in enumerate((0, 90, 180, -90)):
        petal('petal%d' % i, 'out', a, .076, 60, -100, 1.22, PETAL, 140)
    for i, a in enumerate((45, 135, 225, 315)):
        petal('petal%d' % (i + 4), 'in', a, .046, 30, -48, 1.16, PETAL2, 76, cup=-.35)

    # 灰叶子：前后各一片大的搭在头上（跟着头），左右两片往上翘（跟着花）
    big = [(0, .010), (-.034, -.006), (-.066, .030), (-.058, .088), (0, .172, 1), (.058, .088), (.066, .030), (.034, -.006)]
    for nm, at, tip, sz in (('leaf0', (-.006, -.122, .935), (-.045, -.312, .785), 1.36), ('leaf3', (0, .075, .930), (0, .250, .785), 1.30)):
        d = np.array(tip) - np.array(at)
        s = 1 if at[1] < 0 else -1
        p = Puff(big, at=at, dir=tuple(d + np.array((0, -s * .045, .075))), face=(0, -s * .72, .69), thick=.032, rim=.010, bend=-46,
                 cup=-.30, size=sz)
        m.add(p.part(nm, Skin(GREY, p.edge('#b2bcbb', .008), p.line(GREYD, [(0, .012), (.003, .08), (0, .17)], .0062)),
                     bone='head', tris=112))
    for i, (tip, w) in enumerate([((.246, -.06, .985), .118), ((-.246, -.04, .985), .118)]):
        s = 1 if i == 0 else -1
        a = base + np.array((s * .062, -.015, .022))
        d = np.array(tip) - a
        m.add(leaf_part(tuple(a), tuple(d + np.array((0, 0, -.05))), (-s * .32, -.72, .62), length=float(np.linalg.norm(d)) * 1.04, width=w, col=GREY,
                        vein=GREYD, veins=0, thick=.028, bend=-26, bone='prop.flower', name='leaf%d' % (i + 1), tris=84,
                        vein_w=.0045))

    face(m, body, style='bead', at=(0, -.30, .656), size=(.066, .102), gap=.128, iris='#4d7f88', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=WHITE)
    m.add(face_draw(body, (0, -.30, .566), [
        ('fill', [(-.052, .014), (-.02, .008), (.02, .008), (.052, .014), (.036, -.018), (0, -.032), (-.036, -.018)],
         '#8a4a45'),
        ('fill', [(-.028, -.012), (0, -.004), (.028, -.012), (0, -.028)], '#e79a92'),
        ('line', [(-.055, .016), (-.02, .008), (.02, .008), (.055, .016)], .0075, INK),
        ('line', [(.052, .014), (.036, -.019), (0, -.033), (-.036, -.019), (-.052, .014)], .007, INK)]))
    thin_decals(m)
    seat_face(m, body)
    clean_uv(body)
    tex_dense(m, {'petal*': .7, 'leaf*': .5, 'tail': .5, 'arm*': .9})
    return move(m)
