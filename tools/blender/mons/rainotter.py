# 雨水獭：两脚站着的小水獭。身子细、头圆、黄色雨纹、浅蓝脸和长肚皮、鲸尾，头顶一朵下雨的小云
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._swim44 import X, Y, Z, ss, clips
from kit.paint import _sd_poly2d
from mons._mon34 import thin_decals, limit
from mons._mon66 import clean_uv, seat_face, rigid_face, snap_w, tail_skin, wag, steer, no_dig
from mons.springdeer import feet
from mons._ride43 import tidy

BLUE, DEEP, ICE = '#208ad6', '#1a6cb2', '#d6f0fc'
YELLOW, INK, NOSE = '#ffe466', '#38190f', '#2c4462'
CLOUD, SHADE, EAR = '#cfe5f6', '#a2c2dd', '#97785f'


def water(m):
    def flat(p, t=0, q=1.):
        # 弯度分给身子、尾巴两节，屁股那里是一条顺的弧
        p.lean(72 * q, (0, 0, .36))
        p('head', (X, (-66 + 2 * math.sin(t)) * q), loc=(0, .030 * q, .035 * q))
        p('tail1', (X, -40 * q), (Y, q * 11 * math.sin(t)))
        p('tail2', (X, -35 * q), (Y, q * 20 * math.sin(t - 1.1)))
        for k, s in (('L', 1), ('R', -1)):
            w = s * math.sin(2 * t)
            p('leg.' + k, (X, q * (16 + 20 * w)))
            p('arm.' + k, (X, q * (22 + 24 * w)), (Y, -s * q * (30 + 14 * math.cos(2 * t))))

    def swim(p, u):
        flat(p, 2 * math.pi * u)

    def fix(cw):
        if cw.name in ('attack', 'happy', 'cast', 'run'):
            for k in 'LR':
                limit(cw, 'arm.' + k, total=48)
        if cw.name == 'idle':
            wag(cw, a=8, b=12)
        if cw.name in ('cast', 'happy'):
            # 仰头别仰过去，不然小云就压在头顶上了
            limit(cw, 'head', pitch=(-13, 16))
            limit(cw, 'body', pitch=(-9, 24))
        # 小云自己慢慢左右飘、上下浮
        if cw.name in ('idle', 'walk', 'run', 'cast', 'happy'):
            for f in range(1, cw.span + 2):
                t = 2 * math.pi * (f - 1) / cw.span
                rec = cw._slot('prop.cloud', f)
                up = .030 * math.sin(t / 2) ** 2 if cw.name in ('cast', 'happy') else .012 * math.sin(2 * t)
                d = cw.info.local_vec('prop.cloud', (.018 * math.sin(t), 0, up))
                rec['l'] = tuple(np.add(rec['l'], d))
        if cw.name != 'faint':
            limit(cw, 'prop.cloud', total=3)                                         # 小云底下是平的，别歪着
        # 倒下时小云缩没：顺手收进脑袋里，免得剩一个黑点飘着
        if cw.name == 'faint':
            for f in range(1, cw.span + 2):
                q = ss((f - 1) / cw.span * 2.2)
                rec = cw._slot('prop.cloud', f)
                rec['l'] = tuple(np.add(rec['l'], cw.info.local_vec('prop.cloud', (0, .03 * q, -.31 * q))))
        if cw.name == 'hit':
            # 往后仰的时候尾巴往上让，别扎进地里
            limit(cw, 'body', pitch=(-10, 10), yaw=12)
            steer(cw, 'tail1', [(0, (0, 0, 0)), (.28, (14, 0, 6)), (.6, (6, 0, -5)), (1, (0, 0, 0))])
            steer(cw, 'tail2', [(0, (0, 0, 0)), (.32, (12, 0, 9)), (.65, (4, 0, -7)), (1, (0, 0, 0))])
        if cw.name in ('hit', 'attack', 'happy'):
            no_dig(cw)
        tidy(cw, tol=(.002, .004, .006))
        feet(cw)
    return clips(m, {'swim': (36, True, 12, swim, lambda u: .016 + .010 * math.sin(2 * math.pi * u))}, fix=fix)


def build():
    m = Mon('rainotter', gait='biped', energy=1.0, habit='look', tail_wag=.9, ear_soft=.4, attack_style='swipe',
            arms_wide=True, faint_props='shrink')
    m.bone('body', None, (0, 0, .18), (0, 0, .62))
    m.bone('head', 'body', (0, -.02, .66), (0, -.04, .97))
    m.bone('leg.L', None, (.108, 0, .21), (.12, -.04, .0), both=True)
    m.bone('arm.L', 'body', (.125, -.025, .565), (.16, -.185, .36), both=True)
    m.bone('tail1', 'body', (0, .10, .185), (0, .38, .092))
    m.bone('tail2', 'tail1', (0, .38, .092), (0, .70, .27))
    m.bone('prop.cloud', 'head', (0, -.03, 1.10), (0, -.03, 1.22))

    c = Clay(k=.042)
    c.bean([(.098, 0, 0), (.155, .150, .130), (.27, .196, .168, -.004), (.39, .186, .160, -.008),
            (.51, .164, .142), (.62, .153, .130), (.70, .163, .132, -.008), (.78, 0, 0, -.01)], bone='body', name='trunk')
    c.ell((0, -.022, .838), (.214, .184, .166), bone='head', name='head')
    c.ell((0, -.048, .775), (.214, .172, .104), bone='head', name='cheek', k=.055)
    c.ell((.048, -.172, .764), (.070, .060, .048), bone='head', name='muzzle.L', both=True, k=.022)
    c.ell((.190, -.012, .950), (.066, .038, .066), bone='head', name='ear.L', both=True, k=.014, crease=.2)
    c.ell((.128, .012, .188), (.108, .118, .128), bone='leg.L', both=True, name='hip.L', crease=.35)
    pr = (.078, .110, .046)
    foot = leg(c, (.128, -.005, .16), (.152, -.028, 0), r=(.082, .058), paw=pr, bone='leg.L', crease=.2)

    # 尾巴和身子捏成一块，屁股到尾巴没有接缝
    tail = [(0, .05, .205), (0, .17, .150), (0, .30, .105), (0, .43, .092), (0, .56, .130), (0, .655, .215)]
    c.tube(tail, r=[.098, .090, .085, .074, .055, .042], bone='tail1', name='tail', k=.05)

    head = [c.prim_id(k) for k in ('head', 'cheek', 'muzzle.L', 'muzzle.R')]
    trunk = c.prim_id('trunk')
    hips = [c.prim_id(k) for k in ('hip.L', 'hip.R', 'leg.L', 'leg.R')]

    def face_light(ctx, cur):
        # 下半张脸：鼻梁两边各一道弧，往腮帮子后面收成圆的
        x, y, z = ctx.pos.T
        a = np.degrees(np.arctan2(np.abs(x) / .214, -(y + .035) / .178))              # 绕着头转了多少度
        up = np.interp(a, [0, 13, 26, 42, 58, 70, 79, 84], [.802, .818, .825, .816, .805, .789, .768, .742])
        dn = np.interp(a, [0, 38, 48, 60, 72, 80, 84], [.62, .635, .662, .684, .703, .722, .742])
        k = smoothstep(.004, -.004, z - up) * smoothstep(-.004, .004, z - dn) * (a < 83.5) * np.isin(ctx.prim, head + [trunk])
        return mix(cur, ICE, k[:, None])

    # 长肚皮：喉咙窄、往下越来越宽，底下收成圆的（半边）
    bib = smooth_poly([(0, .120), (.080, .134), (.136, .182), (.161, .258), (.158, .335), (.137, .430), (.114, .520),
                       (.106, .610), (.116, .720), (0, .760)], sym=True)

    def belly(ctx, cur):
        x, y, z = ctx.pos.T
        d = _sd_poly2d(x.astype(np.float32), z.astype(np.float32), bib)
        k = smoothstep(.0045, -.0045, d) * smoothstep(-.02, -.05, y) * smoothstep(.05, .2, -ctx.nrm[:, 1]) * ~np.isin(ctx.prim, head)
        low = smoothstep(.010, -.010, z - (.168 + .9 * x * x))
        return mix(cur, mix(np.repeat(rgb(ICE)[None, :], len(x), 0), '#a9d0e6', low[:, None]), k[:, None])

    def stripes3(ctx, cur):
        # 头顶三道往下收尖的黄纹，翻过头顶到后脑勺
        x, y, z = ctx.pos.T
        out = np.zeros(len(x))
        for x0, tipz, w, lean in ((-.082, .925, .022, .25), (.004, .895, .030, .12), (.084, .915, .018, -.1)):
            tz = np.where(y < -.02, tipz, tipz - .02)
            h = np.clip((z - tz) / .10, 0, 1.15)
            d = np.abs(x - x0 - lean * (z - .96)) - w * h
            out = np.maximum(out, smoothstep(.004, -.004, d) * (z > tz))
        out = out * np.isin(ctx.prim, head)
        return mix(cur, YELLOW, out[:, None])

    tail_id = c.prim_id('tail')

    def arcs(ctx, cur):
        # 脖子侧面一道、大腿两道：后面粗、往前往下收成尖
        x, y, z = ctx.pos.T
        ax = np.abs(x)
        out = np.zeros(len(x))
        on = np.isin(ctx.prim, hips)
        for yf, yb, zf, zb, w, sel in ((.000, .125, .618, .668, .019, (ax > .08) & (ctx.prim == trunk)),
                                       (-.118, .040, .178, .262, .024, on & (ax > .10)),
                                       (-.108, .030, .122, .170, .018, on & (ax > .10))):
            q = (y - yf) / (yb - yf)
            wide = w * np.sqrt(np.clip(q, 0, 1)) * np.clip((1 - q) / .22, 0, 1) ** .5
            mid = zf + (zb - zf) * q - .020 * np.sin(np.pi * np.clip(q, 0, 1))
            out = np.maximum(out, smoothstep(.0035, -.0035, np.abs(z - mid) - wide) * (q > 0) * (q < 1) * sel)
        return mix(cur, YELLOW, out[:, None])

    def tail_marks(ctx, cur):
        # 尾巴背上两道黄、底下一道浅蓝
        x, y, z = ctx.pos.T
        on = ctx.prim == tail_id
        yy = y + .25 * np.abs(x)
        k = np.maximum(smoothstep(.004, -.004, np.abs(yy - .33) - .022), smoothstep(.004, -.004, np.abs(yy - .44) - .017))
        k = k * smoothstep(.0, .02, z - np.interp(y, [.2, .43, .57], [.11, .075, .11]))
        cur = mix(cur, YELLOW, (k * on)[:, None])
        line = np.interp(y, [.09, .26, .43, .57, .66], [.11, .08, .055, .066, .05])
        return mix(cur, '#93c9ee', (smoothstep(.006, -.006, z - line) * on)[:, None])
    skin = Skin(BLUE, arcs, tail_marks, belly, face_light, stripes3,
                patch(EAR, shape='front', c=(.194, 0, .951), r=(.034, .034, .034), prim=c.prim_id('ear.L'), back_cut=.0,
                      depth=.015),
                patch(EAR, shape='front', c=(-.194, 0, .951), r=(.034, .034, .034), prim=c.prim_id('ear.R'), back_cut=.0,
                      depth=.015),
                strokes(INK, paw_toes(foot, pr, h=.8), w=.0055, prim=[c.prim_id('paw.L'), c.prim_id('paw.R')]))
    body = m.add(c.build('body', skin, tris=2300, voxel=.0085, face=False))
    tail_skin(body, 'tail1', 'tail2', (.03, .20), (.30, .48), skip=[c.prim_id(k + q) for k in ('hip.', 'leg.', 'paw.') for q in 'LR'])
    snap_w(rigid_face(body, 'head', .575, .725, others=('body',)))

    # 手：贴着肚子垂在胸前，两道黄纹
    S, E, H = np.array((.130, -.015, .575)), np.array((.204, -.075, .455)), np.array((.166, -.188, .372))
    ax = unit(H - S)
    out_ = unit(np.array((.80, .35, 0)) - ax * (np.array((.80, .35, 0)) @ ax))        # 胳膊外侧
    fore = np.cross(out_, ax)                                                        # 外侧往前转的方向
    fore = fore * np.sign(-fore[1])

    def cuffs(ctx, cur):
        # 胳膊外侧两道弯纹：外边粗、绕到前面收成尖，里侧没有
        q = ctx.pos - S
        t = q @ ax
        mid = np.array([np.interp(t, [0, (E - S) @ ax, (H - S) @ ax], [0, (E - S) @ e, 0]) for e in (out_, fore)])
        a = np.degrees(np.arctan2(q @ fore - mid[1], q @ out_ - mid[0]))
        s = np.clip((a + 72) / 178, 0, 1)                                            # 0 = 后外侧，1 = 前面的尖
        out = np.zeros(len(t))
        for t0, w in ((.106, .0195), (.166, .0175)):
            wide = w * np.sqrt(1 - s) * np.clip(s / .18, 0, 1) ** .5
            c0 = t0 - .020 * np.sin(np.pi * s) + .012 * s
            out = np.maximum(out, smoothstep(.0032, -.0032, np.abs(t - c0) - wide) * (s > 0) * (s < 1))
        return mix(cur, YELLOW, out[:, None])
    arm = limb(body, [tuple(S), tuple(E), tuple(H)], r=[.052, .056, .043], bone='arm.L', tris=280, name='arm.L',
               skin=Skin(BLUE, cuffs,
                         strokes(INK, [[(.151, -.232, .375), (.149, -.236, .345)], [(.181, -.228, .375),
                                       (.183, -.232, .345)]], w=.0048)))
    m.add(arm, both=True)

    # 鲸尾：两叶从正后面和原画那个角度都看得见
    fin = Puff([(-.028, -.050), (-.084, -.012), (-.145, .026), (-.210, .096, 1), (-.135, .134), (-.062, .136),
                (0, .084, 1), (.044, .136), (.098, .178), (.152, .240, 1), (.168, .122), (.108, .012), (.030, -.050)],
               at=(0, .640, .198), dir=(0, .55, .84), face=(-.35, -.78, .51), thick=.052, rim=.013, cup=.26, size=1.08)
    m.add(fin.part('fluke', Skin(BLUE, fin.edge('#5ab4ec', .012)), bone='tail2', tris=270, voxel=.008))

    face(m, body, style='bead', at=(0, -.19, .840), size=(.060, .090), gap=.098, iris='#5c2c1c', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=BLUE)
    m.add(face_draw(body, (0, -.23, .77), [
        ('oval', (0, .028, .043, .027), INK), ('oval', (0, .031, .033, .018), NOSE),
        ('oval', (-.008, .040, .017, .005), '#9fc0e0'),
        ('line', [(0, .004), (0, -.014)], .0055, INK),
        ('line', [(-.082, .002), (-.058, -.022), (-.03, -.027), (0, -.012), (.03, -.027), (.058, -.022), (.082, .002)],
         .0085, INK)]))
    # 胡须：每边两根
    for j, pts in enumerate(([(.105, -.212, .792), (.165, -.205, .800), (.232, -.17, .794)],
                             [(.105, -.212, .764), (.160, -.208, .752), (.215, -.182, .724)])):
        m.add(strip_decal(_wrap_part('whisker%d.L' % j, *_tube_mesh(pts, [.0036, .0034, .0012], segs=5, samples=5,
                                     round_cap=0), Skin(INK), bone='head', line=.2), bins=6), both=True)

    # 小云 + 三滴雨
    # 五团圆圆的云：中间一大团，两边各两团越来越低，底下是平的
    k = Clay(k=.003)
    for i, (x, y, z, r, d) in enumerate([(.004, -.03, 1.192, .070, .084), (-.080, -.022, 1.164, .050, .068), (.084, -.038, 1.161, .048, .064),
                                         (-.138, -.034, 1.134, .037, .050), (.139, -.026, 1.133, .035, .048)]):
        k.ell((x, y, z), (r, d, r), bone='prop.cloud', name='puff%d' % i, crease=.7)
    k.ell((0, -.03, 1.124), (.125, .060, .024), bone='prop.cloud', name='base', k=.006)
    cloud = k.build('cloud', Skin(CLOUD, gradient(SHADE, axis=(0, 0, -1), lo=-1.150, hi=-1.114), shade=.35), tris=410,
                    voxel=.0075, face=False, sym=False)
    cloud.loose, cloud.line = True, .5
    m.add(cloud)
    for i, (x, z) in enumerate([(-.082, 1.066), (.014, 1.050), (.088, 1.070)]):
        drop = _wrap_part('drop%d' % i, *_tube_mesh([(x + .009, -.03, z + .030), (x, -.03, z), (x - .005, -.03, z - .013)],
                          [.002, .0118, .0105], segs=6, samples=5, round_cap=1.), Skin('#9ecbe8', shade=.3),
                          bone='prop.cloud', line=.45)
        drop.loose = True
        m.add(drop)
    thin_decals(m)
    seat_face(m, body)
    clean_uv(body)
    tex_dense(m, {'fluke': .6, 'cloud': .55, 'drop*': .5})
    return water(m)
