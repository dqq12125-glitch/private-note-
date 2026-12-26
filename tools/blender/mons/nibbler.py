# 啃啃鼠：鼓起的双颊，露出门牙的笑脸，胸前晶簇和系着齿轮的大卷尾
from kit import *
from mons._mon_oldb import *
from kit.paint import _sd_poly2d as sd2

FUR, CREAM, INK, STRIPE, EDGE = '#bfa293', '#f0e4da', '#3a2320', '#86675b', '#6b4c42'
PINK, NOSE = '#b8867a', '#8f675c'
SEED = ('#d9b98a', '#b98a5a', '#8a6242')
GEM = ('#fff6e2', '#f2dab2', '#cda677')
FROST = ('#fbf7f0', '#e6ddd6', '#c3b4ab')
# 眼睛周围两块拱起来的浅色（腮帮子另算），额头上一道 V 形的浅纹
ARCH = [(0, .545), (.030, .575), (.052, .640), (.085, .667), (.128, .648), (.156, .606), (.164, .565), (.20, .50), (0, .44)]
BLAZE = [(0, .604, 1), (.044, .646), (.066, .655, 1), (.058, .684, 1), (.102, .722), (.062, .757),
         (.041, .715), (.022, .70, 1), (0, .668, 1)]
# 大尾巴：从屁股后面往后、往外伸一点，直着往上，翻过去，最后卷成一团（竖直面：往后偏向 +X）
U = np.array([.5, .866, 0.]); SIDE = np.array([.866, -.5, 0.])
def pl(u, z): return tuple(np.array([.190, .350, 0]) + U * u + np.array([0, 0, z]))
TAIL = [(.02, .22, .27), (.130, .35, .283), pl(.092, .38), pl(.052, .52), pl(.0, .655), pl(-.040, .745), pl(.010, .832), pl(.145, .862),
        pl(.285, .826), pl(.342, .735), pl(.326, .672), pl(.295, .655)]
RADII = [.080, .125, .164, .166, .160, .160, .144, .118, .114, .112, .112, .100]
ST = Spine(TAIL, RADII, SIDE)


def bands(ctx, col):
    """五道深色条纹顺着尾巴走一整圈，边上一道更深的细线；到卷心收没"""
    u, a, r = ST.locate(ctx.pos)
    fade = smoothstep(.10, .22, u) * (1 - smoothstep(.80, .93, u))
    k = np.abs(((a / (2 * np.pi) * 5 + .33) % 1) - .5)                   # 0 = 条纹正中
    half = .235 * fade
    d = (k - half) * 2 * np.pi / 5 * np.interp(u, ST.u, ST.r)
    c = mix(col, STRIPE, (aa_mask(d, .003) * (fade > .02))[:, None])
    return mix(c, EDGE, (aa_mask(np.abs(d) - .0032, .0022) * (fade > .15) * .8)[:, None])


def curl(ctx, col):
    """卷心里那道螺旋线：两面都画，一笔到底"""
    q = np.asarray(ctx.pos, float) - np.array([.190, .350, 0]); u = q @ U; z = q[:, 2]; s = np.abs(q @ SIDE)
    pts = catmull(np.array([(.196, .575), (.182, .630), (.188, .690), (.220, .734), (.266, .748), (.310, .724), (.318, .682), (.296, .655), (.266, .662)]), 60)
    d = np.min(np.hypot(u[:, None] - pts[None, :, 0], z[:, None] - pts[None, :, 1]), 1)
    t = np.argmin(np.hypot(u[:, None] - pts[None, :, 0], z[:, None] - pts[None, :, 1]), 1) / 59
    on = ST.locate(ctx.pos)[0] > .60                      # 只画在卷起来的那一截，别印到尾巴杆上
    return mix(col, EDGE, (aa_mask(d - .0100 * (1 - .5 * t), .0022) * (s > .035) * on)[:, None])


def plumes(m, body):
    def fur(c):                                           # 尾巴右下一溜参差的毛尖，卷子外沿两撮
        for a, b, r in [((.120, .30), (.190, .212), .066), ((.165, .33), (.285, .310), .058),
                        ((.392, .665), (.440, .700), .036), ((.335, .590), (.372, .548), .034), ((-.150, .80), (-.180, .770), .034)]:
            c.cone(pl(*a), pl(*b), r, .004, round=.004, bone='tail1' if a[0] < .3 else 'tail2', k=.022)
        for a, b, r in [((.265, .385, .305), (.366, .320, .188), .086), ((.295, .390, .350), (.436, .338, .272), .082), ((.310, .395, .415), (.438, .350, .368), .066)]:   # 朝外那一侧也有三绺（原画右下角看得见的那几撮）
            c.cone(a, b, r, .004, round=.004, bone='tail1', k=.022)
    tail = m.add(limb(body, TAIL, r=RADII, bones=['tail1', 'tail2', 'tail3'], skin=Skin(FUR, bands, curl),
                      tris=1060, voxel=.010, name='tail', reach=.042, until=.12, more=fur, k=.012))
    # 整条尾巴两面错开嵌着细长的碎晶
    P = [(.30, 1.25, .062, 20), (.36, 2.35, .052, -15), (.45, .85, .058, 25), (.47, 1.75, .066, -8), (.56, 1.15, .064, 14), (.62, 2.1, .050, -28),
         (.66, .35, .060, 10), (.70, 1.5, .060, -20), (.80, .75, .052, 24),
         (.33, -1.3, .058, 14), (.44, -2.0, .054, -18), (.54, -1.0, .062, 22), (.64, -1.7, .056, -10), (.76, -.9, .054, 18)]
    for i, (u, ang, L, roll) in enumerate(P):
        p, n, t = ST.at(u, ang); p, n = surface_at(tail, p - n * .05, n); e = np.cross(n, t); w = math.radians(roll + 30)
        m.add(shard(f'fleck{i}', p, n, t * math.cos(w) + e * math.sin(w), L * 1.2, L * .60, L * .34, 'tail1' if u < .4 else 'tail2' if u < .72 else 'tail3', cols=GEM, sink=-.12, line=.6))
    p, n = surface_at(tail, TAIL[1], (-.12, -.99, .50))
    m.add(gear((.212, .246, .352), (-.16, -1, .16), size=.156, teeth=9, col='#c29a5c', side='#8d653b', dark='#5d3d26', spin=9, sink=.42, bone='tail1', name='wheel'))


def build():
    m = Mon('nibbler', gait='quad', tail_wag=.39, habit='ear_flick', energy=.9, plant=True)
    quad_rig(m, hip=(0, .175, .254), chest=(0, -.135, .268), neck=(0, -.204, .383),
             top=(0, -.243, .724), legs=(.124, -.155, .250, .232),
             tail=[TAIL[0], TAIL[3], TAIL[6], TAIL[9]])
    c = Clay(k=.046)
    c.ell((0, .095, .238), (.240, .295, .172), bone='body', name='rump')
    c.ell((0, -.128, .247), (.208, .206, .176), bone='spine2', name='chest')
    c.ell((.144, .226, .176), (.092, .118, .116), bone='leg.bl', both=True, name='hip.L')
    c.ell((0, -.228, .569), (.188, .192, .159), bone='head', name='head')
    c.ell((.152, -.312, .468), (.134, .138, .118), rot=(0, 12, 0), bone='head', both=True, k=.016, name='cheek.L')
    c.ell((0, -.366, .500), (.104, .100, .084), bone='head', k=.022, name='muzzle')
    pr = (.048, .062, .036)
    pf = leg(c, (.121, -.150, .24), (.124, -.172, 0), r=(.074, .043), paw=pr, bone='leg.fl')
    pb = leg(c, (.150, .250, .195), (.158, .290, 0), r=(.077, .043), paw=pr, bone='leg.bl')
    feet = [c.prim_id('paw.' + n) for n in ('fl', 'fr', 'bl', 'br')]
    head, cheeks = c.prim_id('head'), [c.prim_id(n) for n in ('cheek.L', 'cheek.R', 'muzzle')]
    chest = c.prim_id('chest')
    arch = smooth_poly(ARCH, sym=True)

    def pale(ctx, col):                                   # 眼圈 + 整个腮帮子：绕到腮后面，用一圈毛尖收口
        x, y, z = ctx.pos[:, 0], ctx.pos[:, 1], ctx.pos[:, 2]
        a = np.arctan2(z - .474, np.maximum(np.abs(x) - .02, .001)); saw = np.abs(((a * 3.9) % 1) - .5) * 2
        back = aa_mask(y - (-.250 + .034 * saw), .003)
        ck = np.isin(ctx.prim, cheeks)
        eye = aa_mask(sd2(x, z, arch), .003) * (y < -.27)
        return mix(col, CREAM, np.maximum(back * ck, eye * ((ctx.prim == head) | ck))[:, None])

    def jowl(ctx, col):                                   # 腮帮子下半截压一层淡影，上沿起伏
        x, y, z = ctx.pos[:, 0], ctx.pos[:, 1], ctx.pos[:, 2]
        e = .405 + .012 * np.abs(np.sin((np.abs(x) - .02) * 19)) - .05 * np.clip(np.abs(x) - .15, 0, 1)
        return mix(col, '#c8b0a8', (aa_mask(z - e, .003) * np.isin(ctx.prim, cheeks) * (z > .3))[:, None])

    def bib(ctx, col):                                    # 胸前的白毛：边上一撮一撮
        x, y, z = ctx.pos[:, 0], ctx.pos[:, 1], ctx.pos[:, 2]
        a = np.arctan2(z - .245, x); saw = np.abs(((a * 1.9) % 1) - .5) * 2
        r = np.hypot(x / .150, (z - .245) / .150)
        k = aa_mask((r - (.94 + .13 * saw)) * .15, .003) * (y < -.12) * np.isin(ctx.prim, [chest, *cheeks])
        c1 = mix(col, '#d3bfb6', k[:, None])
        k2 = aa_mask(np.maximum((r - (.94 + .13 * saw)) * .15, .150 + .9 * x * x - z), .003) * (y < -.12) * np.isin(ctx.prim, [chest, *cheeks])
        return mix(c1, CREAM, k2[:, None])
    skin = Skin(FUR, gradient('#a3857a', axis=(0, 0, -1), lo=-.20, hi=-.02, alpha=.55), bib, pale, jowl,
                patch('#f3e2c6', shape='front', c=(0, 0, 0), poly=smooth_poly(BLAZE, sym=True), prim=head, edge_col='#8a6a5f', edge_w=.006),
                strokes(INK, paw_toes(pf, pr) + paw_toes(pb, pr), w=.005, prim=feet))
    skin.shade = .8
    body = m.add(c.build('body', skin, tris=1720, face=False))
    lit(body, lambda P, N: .55 * np.isin(body.prim, cheeks) * (P[:, 1] < -.24) + .35 * (body.prim == chest) * (P[:, 1] < -.2) * (np.abs(P[:, 0]) < .15))
    face(m, body, style='bead', at=(0, -.40, .592), size=(.047, .064), gap=.090,
         iris='#90674e', pupil='#2b1917', rim=INK, cheek=None, mouth=None, skin_col=CREAM)
    m.add(face_draw(body, (0, -.47, .497), [
        ('fill', [(-.052, .003), (0, .012), (.052, .003), (.030, -.043), (0, -.060), (-.030, -.043)], INK),
        ('fill', [(-.044, .000), (0, .006), (.044, .000), (.026, -.038), (0, -.053), (-.026, -.038)], '#8e4a44'),
        ('oval', (0, -.038, .023, .014), '#e58d80'),
        ('oval', (0, -.003, .019, .016), '#fffbee'),
        ('line', [(-.073, .029), (-.067, .006), (-.033, -.002), (0, .016),
                  (.033, -.002), (.067, .006), (.073, .029)], .0085, INK),
        ('line', [(0, .014), (0, .042)], .007, INK),
        ('oval', (0, .070, .034, .012), '#e2c9ac'),
        ('oval', (0, .050, .028, .017), INK), ('oval', (0, .052, .023, .012), NOSE),
        ('oval', (-.005, .057, .011, .003), '#c99c8e')]))
    tuft = Puff([(-.017, -.029), (-.072, .011), (-.038, .018, 1), (-.046, .047),
                 (.008, .032), (.043, -.016)], at=(0, -.262, .705), dir=(0, -.45, 1),
                thick=.044, rim=.008)
    m.add(tuft.part('tuft', Skin(FUR), bone='head', tris=84))
    e = Puff([(0, -.024), (.042, .009), (.044, .068), (.021, .111), (-.009, .115),
              (-.042, .066), (-.04, .014)], at=(.136, -.205, .640), dir=(.22, .04, 1),
             face=(.65, -1, .05), thick=.056, rim=.012, cup=.23)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .108), both=True)
    m.add(e.part('ear.L', Skin(FUR, e.fill(PINK, [(-.031, .01), (.026, .015), (.036, .062),
                  (.011, .106), (-.016, .083)], sides='front')), bone='ear.L', tris=135), both=True)

    # 腮上粘的瓜子：五颗小的几乎贴平，外沿两颗长的支出去
    for i, (x, z, L, roll) in enumerate([(.205, .535, .036, 60), (.232, .482, .026, 20), (.152, .468, .024, 75), (.170, .404, .022, 40), (.214, .425, .046, 78)]):
        d = np.array([x * 1.6, -.62, (z - .47) * 2.2]); p, n = surface_at(body, (x * .55, -.30, z), d); w = math.radians(roll)
        ex = unit(np.cross((0, 0, 1.), n)); ez = np.cross(n, ex)
        m.add(shard(f'seed{i}.L', p, n, ex * math.cos(w) + ez * math.sin(w), L * 1.15, L * .72, L * .30, 'head', cols=SEED, sink=-.15, line=.45), both=True)
    for i, (x, z, d, L) in enumerate([(.262, .512, (1, -.30, .10), .062), (.262, .424, (.9, -.25, -.42), .046)]):
        p, n = surface_at(body, (.15, -.315, z), d)
        m.add(point_gem(p, unit(d), size=L * .95, r=.36, sides=5, top=.42, bury=.45, roll=20 * i, col=SEED[1], hi='#e2c393', lo=SEED[2], bone='head', name=f'spike{i}.L'), both=True)

    # 胸前一朵晶花：五长五短十片，中间一块大的
    ctr, cn = surface_at(body, (0, -.15, .246), (0, -1, .06)); up = np.array([0, 0, 1.])
    for i, ang in enumerate(np.linspace(0, 2 * np.pi, 10, endpoint=False)):
        big = i % 2 == 0; ray = np.array([np.sin(ang), 0, np.cos(ang)]); L = .078 if big else .058; r0 = .068 if big else .064
        p = ctr + ray * r0; q, qn = surface_at(body, (p[0] * .6, -.15, .246 + (p[2] - .246) * .6), (p[0] * 1.2, -1, (p[2] - .246) * 1.6 + .06))
        m.add(shard(f'ray{i}', p + np.array([0, q[1] - ctr[1], 0]) * .75 + cn * .010, cn + ray * .12, ray, L, .042 if big else .027, .013, 'spine2', cols=GEM if big else FROST, sink=0., line=.6))
    m.add(plate('heart', [(-.013, .040), (.020, .040), (.040, .016), (.040, -.014), (.004, -.048), (-.030, -.030), (-.038, .006)], ctr + cn * .012, cn, up, .018, 'spine2',
                cols=('#fff8e6', '#f5e0b4', '#d2a873'), dense=1.6, sink=0.))
    plumes(m, body)
    tex_dense(m, {'ear*': .8, 'tuft': .55, 'tail': .95, 'body': 1.05})

    def moves(cw):
        if cw.name != 'faint': return
        k = lambda f: smoothstep(6, 23, f)                # 倒下时尾巴甩到身子后面，和身子一起平躺在地上

        def turn():
            for f in range(1, cw.span + 2): add_turn(cw, 'tail1', f, (0, 0, 1), 40 * k(f)); add_turn(cw, 'tail3', f, (0, 0, 1), 8 * k(f))
        keep_low(cw, turn)
    clip_tweak(m, moves)
    thin(m, keep=[('idle', 'tail1')])
    return m
