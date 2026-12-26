# 莓果甲虫：又大又低的圆壳压着六条短腿，头占身子一半高；额头一只往上弯的绿角，粉下巴小尖牙，两肩各一片大叶子
from kit import *
from mons._ride43 import ride_clips
from mons._fly43 import R, X, Y, Z, ss
from mons._mon34 import thin_decals, wrap_patch
from mons._mon35 import card, eye_art, leaf, own_eyes
from mons._mon35b import swing

RED, RED_D, PINK, BELLY, BELLY_D = '#c22c46', '#8f1d37', '#ffcdb9', '#f6b9a2', '#e39a80'
SEAM, BUMP = '#6f152b', '#e4667c'
GREEN, GREEN_D, LEAF, LEAF_D, INK = '#35653d', '#2a5a35', '#4f8d50', '#3b7343', '#3a0f18'
HORN = [(0, -.420, .640), (0, -.545, .705), (0, -.605, .81), (0, -.600, .92), (0, -.540, 1.03)]
# 三对腿：根、膝、脚腕（写 +X 那边）；又短又收在壳底下
LEGS = {'f': [(.285, -.195, .300), (.420, -.256, .256), (.404, -.322, .054)],
        'm': [(.340, .055, .300), (.488, .052, .254), (.466, .070, .054)],
        'b': [(.300, .280, .300), (.450, .350, .258), (.430, .398, .054)]}
LEAF_PTS = [(0, .07), (.07, .13), (.115, .30), (.17, .41), (.235, .40), (.268, .27, 1), (.315, .46), (.39, .535), (.455, .49),
            (.488, .33, 1), (.54, .48), (.615, .51), (.675, .42), (.70, .27, 1), (.755, .37), (.825, .33), (.885, .20), (.945, .085)]


def build():
    m = Mon('berrybeetle', gait='crawl', energy=.8, heaviness=1.25, ear_soft=.5, attack_style='lunge', plant=True, stride_scale=.5)
    m.bone('body', None, (0, .16, .30), (0, -.06, .44))
    m.bone('head', 'body', (0, -.16, .46), (0, -.38, .60))
    for k, P in LEGS.items():
        m.bone(f'leg.{k}l', None, P[0], (P[2][0], P[2][1], 0), both=True)

    # 大圆壳：下沿往上切平
    SC = (0, .155, .525)
    s = Clay(k=.02)
    s.ell(SC, (.480, .500, .378), bone='body', name='shell')
    s.sdf(lambda P: (.335 - .030 * np.clip((P[..., 1] + .05) / .4, 0, 1)) - P[..., 2],
          ((-.55, -.45, .05), (.55, .75, 1.0)), op='int', k=.045, name='cut')
    # 头：红脑门 + 粉下脸，占身子一半高
    h = Clay(k=.05)
    h.ell((0, -.268, .532), (.356, .262, .268), bone='head', name='skull')
    h.ell((0, -.328, .418), (.352, .250, .170), bone='head', name='chin')
    bump = []
    for sx in (1, -1):                                       # 眼睛上面鼓一个小包
        q, n = h.surface((sx * .180, 0, .668), (0, -1, 0))
        h.ell(tuple(np.asarray(q) - np.asarray(n) * .006), (.050, .024, .033), bone='head', k=.03, name=f'bump{sx}')
        bump.append(patch(BUMP, shape='front', c=(0, 0, 0), depth=None, back_cut=.1, poly=smooth_poly(
            [(sx * (.180 + .042 * math.cos(a)), .676 + .023 * math.sin(a) - .009 * math.cos(a)) for a in np.linspace(0, 6.283, 9)[:-1]])))

    # 肚子：粉的，一节一节绕过去；贴着壳的地方一道深线
    c = Clay(k=.035)
    c.ell((0, .07, .296), (.378, .440, .214), bone='body', name='belly')

    def rings(ctx, cur):
        y = ctx.pos[:, 1]
        v = y - (ctx.pos[:, 2] - .20) * .62 * smoothstep(.14, -.12, y)     # 胸前斜着兜住下巴，往后慢慢变成竖的一圈
        t = np.zeros(len(v))
        for v0 in (-.265, -.165, -.055, .06, .18, .31):
            t = np.maximum(t, aa_mask(np.abs(v - v0) - .0058, .002))
        return cur + (rgb('#8b4148') - cur) * t[:, None]

    def meet(clay, w, col):                                  # 挨着另一块的地方描一道干净的深线
        def f(ctx, cur):
            t = aa_mask(np.asarray(clay.eval(ctx.pos), float) - w, .002)
            return cur + (rgb(col) - cur) * t[:, None]
        return f
    body = c.build('body', Skin(BELLY, gradient(BELLY_D, axis=(0, 0, -1), lo=-.25, hi=-.12), rings, meet(s, .012, SEAM)),
                   tris=360, face=False)

    # 壳上的绿点：一个歪歪的大椭圆、一个中的、一个被壳边切掉一半的……左右不一样，背后不成对
    BIG = [(-.078, .012), (-.050, .078), (.012, .088), (.066, .052), (.076, -.022), (.052, -.082), (.0, -.088), (-.048, -.052)]
    OVAL = [(-.062, .0), (-.036, .036), (.018, .040), (.060, .014), (.052, -.026), (.004, -.040), (-.044, -.030)]

    def dot(sx, x, y, z, poly, k=1., turn=0.):
        p, n = s.surface(SC, (sx * x, y - SC[1], z - SC[2]))
        a = math.radians(turn)
        Q = [(sx * k * (u * math.cos(a) - v * math.sin(a)), k * (u * math.sin(a) + v * math.cos(a))) for u, v in poly]
        return patch(GREEN, shape='front', c=tuple(p), dir=tuple(n), poly=smooth_poly(Q), depth=.10, back_cut=.2)
    dots = [dot(1, .455, -.020, .545, BIG, 1.08), dot(1, .440, .190, .590, OVAL, .72, 80), dot(1, .400, .405, .545, BIG, .92, 25),
            dot(1, .205, -.115, .81, OVAL, 1.10, -8), dot(1, .16, .42, .80, OVAL, 1.05, 20), dot(1, .22, .60, .60, OVAL, .85, 60),
            dot(1, .20, .63, .43, BIG, .74, -15),
            dot(-1, .455, .000, .530, BIG, 1.0, 20), dot(-1, .440, .215, .610, OVAL, .74, 70), dot(-1, .36, .47, .50, BIG, .92, -20),
            dot(-1, .23, -.105, .80, OVAL, 1.05, 15), dot(-1, .13, .30, .865, OVAL, .85, 0), dot(-1, .19, .57, .69, BIG, .70, 35),
            dot(-1, .10, .66, .47, OVAL, .75, 80), dot(-1, .42, -.10, .39, OVAL, .8)]

    def seam(ctx, cur):                                      # 正中的壳缝：从头后面一直开到屁股
        t = aa_mask(np.abs(ctx.pos[:, 0]) - .0085, .002)
        return cur + (rgb(SEAM) - cur) * t[:, None]
    m.add(s.build('shell', Skin(RED, gradient(RED_D, axis=(0, 0, -1), lo=-.47, hi=-.36), *dots, seam, meet(h, .013, SEAM)),
                  tris=740, face=False))

    # 粉下脸贴着头绕过去：嘴角后面收成一个圆圆的头，下巴底下一直粉到肚子
    pink = smooth_poly([(0, .428), (.050, .452), (.12, .456), (.20, .458), (.268, .486), (.345, .492), (.412, .460), (.432, .40),
                        (.410, .345), (.380, .300), (.44, .268), (.66, .255), (1.02, .25, 1), (1.02, 0, 1), (0, 0)], sym=True)
    hk = Skin(RED, gradient(RED_D, axis=(0, 1, 0), lo=.03, hi=.16),
              wrap_patch(PINK, pink, (0, -.265), .325),
              gradient('#f7b79f', axis=(0, 0, -1), lo=-.33, hi=-.26),
              *bump, meet(s, .013, SEAM))
    head = m.add(h.build('head', hk, tris=640, face=False))
    m.parts.remove(head); m.parts.insert(0, head)
    m.add(body)                              # 头要排在肚子前面：脸上贴花透明处借第一块的皮色
    face(m, head, style='bead', at=(0, -.52, .550), size=(.176, .164), gap=.188, iris='#3a0f18', pupil='#260810',
         rim=INK, mouth=None, cheek=None, brow=None, nose=None, skin_col=RED)
    # 圆圆的白眼睛、几乎全黑的大眼珠；压下来的眼皮线两头都伸出去，外高里低
    own_eyes(m, head, (0, -.52, .550), .188, (.224, .198), up=.012, offset=.0050, draw=lambda cv, sd: eye_art(
        cv, sd, .073, .074, ink=INK, iris='#4a1420', ir=(.048, .054), pupil='#260810', pr=(.041, .046), look=(-.010, -.004),
        hl=((.34, .42, .32, .28),), rim=.0095, lid=(.031, .36), lines=[([(-.095, -.005), (-.036, .021), (.036, .045), (.088, .066)], .0155)]))
    m.add(face_draw(head, (0, -.54, .440), [
        ('fill', [(.118, .012), (.146, -.042), (.171, .015)], '#fff8ee'),
        ('line', [(.119, .010), (.146, -.042), (.170, .012)], .0066, INK),
        ('line', [(-.252, .046), (-.232, .026), (-.185, .015), (-.112, .015), (-.058, .010), (0, -.020)], .0115, INK, .2),
        ('line', [(0, -.020), (.058, .010), (.112, .015), (.185, .015), (.232, .026), (.252, .046)], .0115, INK, .2)],
        n=11, offset=.0035))

    # 绿角：根粗、往上往后弯，前面一道亮线
    from kit.parts import _tube_mesh, _wrap_part
    mesh = _tube_mesh(HORN, [.102, .090, .068, .042, .009], segs=11, samples=13, round_cap=.75)

    def shine(ctx, cur):
        x, y, z = ctx.pos.T
        t = (aa_mask(np.abs(x - .030) - .009 * np.clip(np.sin((z - .72) / .24 * math.pi), 0, 1) ** .5, .003)
             * (ctx.nrm[:, 1] < -.2) * (z > .72) * (z < .96))[:, None]
        return cur * (1 - t) + rgb('#86bf6a') * t
    m.add(_wrap_part('horn', *mesh, Skin('#3a7042', gradient(GREEN_D, axis=(0, 0, -1), lo=-.78, hi=-.65), shine),
                     bone='head'))

    # 两肩各一片圆裂片的大叶子：根在壳缝边上，顺着壳往外往后披下去，叶面朝前外；正中间空出来坐人
    LN, WD = .61, .39
    pts = [(0, 0)] + leaf(LEAF_PTS[1:], LN, WD) + [(0, LN, 1)] + [(-p[0],) + p[1:] for p in leaf(LEAF_PTS[1:], LN, WD)[::-1]]
    for sx, nm in ((1, 'L'), (-1, 'R')):
        base, n = s.surface(SC, (sx * .275, -.300, .250))
        base = np.asarray(base, float) + unit(np.asarray(n, float)) * .022
        lf = Puff(pts, at=tuple(base), dir=(sx * .52, .72, .38), face=(sx * .52, -.45, .73), thick=.044, rim=.009, bend=-68)
        veins = [lf.line(GREEN_D, [(0, LN * .02), (sx * .006, LN * .5), (0, LN * .92)], .0085)]
        for y0, y1, w1 in ((.14, .24, .36), (.33, .45, .44), (.53, .64, .42), (.71, .81, .25)):
            for sg in (1, -1):
                veins.append(lf.line(GREEN_D, [(0, LN * y0), (sg * WD * w1 * .5, LN * (y0 * .45 + y1 * .55)),
                                               (sg * WD * w1 * .92, LN * y1)], .0062))
        sk_ = Skin(LEAF, lf.half_tint(LEAF_D, [(0, 0), (0, LN)], sign=sx, alpha=.85), lf.edge(GREEN_D, .008), *veins)
        card(m, lf, f'leaf.{nm}', sk_, 'body', inner=.060, tol=.0030)

    # 腿：短短两节，膝盖和脚腕掐细、各一道深线；小腿后面两根小刺，脚是分开的两个圆爪
    for k, P in LEGS.items():
        a, kn, ft = (np.asarray(v, float) for v in P)
        d = unit(np.array([ft[0] - a[0], ft[1] - a[1], 0]))
        d = unit(d + np.array([0, -.35 if k == 'f' else 0., 0]))
        side = np.array([-d[1], d[0], 0]); back = -d if k == 'f' else np.array([.35, .94, 0])
        lc = Clay(k=.006)
        u = kn - a; v = ft - kn
        g_ = 1. if k == 'f' else .86                          # 前腿粗一点，中间和后面的细
        lc.tube([a, a + u * .35, a + u * .72, kn - u * .02], r=[.040, .054 * g_, .053 * g_, .033], bone=f'leg.{k}l', name='thigh')
        lc.tube([kn + v * .03, kn + v * .30, kn + v * .68, ft], r=[.033, .057 * g_, .053 * g_, .034], bone=f'leg.{k}l', name='shin')
        for t_, l_ in ((.42, .040), (.70, .034)):
            o = kn + v * t_
            lc.cone(tuple(o + back * .022), tuple(o + back * (.036 + l_) + (0, 0, -.022)), .017, .006, round=.004,
                    bone=f'leg.{k}l', k=.008)
        for s_ in (-1, 1):
            w_ = unit(d + side * s_ * .62)
            o = ft + w_ * .012 + (0, 0, -.012)
            lc.tube([o, o + w_ * .040 + (0, 0, -.006), o + w_ * .078 + (0, 0, -.025)], r=[.032, .031, .012],
                    bone=f'leg.{k}l', k=.004, name=f'claw{s_}')

        def joint(ctx, cur, kn=kn, ft=ft, u=unit(u), v=unit(v)):
            P_ = ctx.pos.astype(float)
            e = np.abs((P_ - kn) @ unit(u + v)) - .0065
            e = np.where(np.linalg.norm(P_ - kn, axis=1) < .07, e, 1.)
            g = np.abs((P_ - ft) @ v - .004) - .0055
            g = np.where(np.linalg.norm(P_ - ft, axis=1) < .05, g, 1.)
            t = aa_mask(np.minimum(e, g), .002)
            return cur + (rgb(SEAM) - cur) * t[:, None]
        lg = lc.build(f'leg.{k}l', skin=Skin('#b8263f', gradient(RED_D, axis=(0, 0, -1), lo=-.10, hi=-.02), joint), tris=190,
                      voxel=.0065, face=False, sym=False)
        lg.bone, lg.w = f'leg.{k}l', None
        m.add(lg, both=True)
    tex_dense(m, {'leg*': .6, 'horn': .75})
    thin_decals(m, ('lid', 'face_'))

    def kneel(P, u):                       # 六条腿往外撑开，整个身子沉下去让人上来
        q = ss(u / .92)
        for k, pts in LEGS.items():
            a, ft = np.asarray(pts[0], float), np.asarray(pts[2], float)
            out, up = math.hypot(*(ft[:2] - a[:2])), a[2] - ft[2] + .03
            L = math.hypot(out, up)
            d = .084 * q
            turn = math.degrees(math.acos((up - d) / L) - math.acos(up / L))
            ax = unit(np.cross((0, 0, -1), (ft[0] - a[0], ft[1] - a[1], 0)))
            for s_, side in ((1, 'l'), (-1, 'r')):
                axis = (float(ax[0]), float(ax[1] * s_), 0.) if s_ > 0 else (float(ax[0]), float(-ax[1]), 0.)
                P(f'leg.{k}{side}', R(axis, turn), loc=(0, 0, -d))
        P('body', loc=(0, 0, -.084 * q))
        P('head', R(X, -5 * q))

    def calm(cw):                          # 走和跑：腿前后只摆一点点，前后两条腿不打架
        if cw.name in ('walk', 'run'):
            swing(cw, [f'leg.{k}{s_}' for k in 'fmb' for s_ in 'lr'], .5)
    return ride_clips(m, {'kneel': (24, False, [1, 5, 9, 13, 17, 20, 23, 25], kneel)}, fix=calm)
