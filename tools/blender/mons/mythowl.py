# 神话鸮：深紫圆身猫头鹰，淡紫心形脸和肚皮，眼周一副橙色花纹面具（黑卷纹、小星星、额头三滴），
# 尖耳羽带粉紫耳窝，翅膀一层层羽片、下缘橙绿两道彩纹，紫色扇尾，淡紫脚爪
from kit import *
from kit.face import project_patch

PURPLE, DARK, DEEP, LAV, LAV_D = '#5a40a8', '#42308a', '#261a52', '#d3bdf4', '#a98ad0'
ORANGE, TEAL, INK, PINK, FOOT = '#ffac58', '#4fb6b4', '#221545', '#b98ccf', '#a98ac6'
AIM, NORMAL = (.30, .80, -.66), (1, -.20, .20)
FACE = [(0, .482), (.095, .488), (.178, .535), (.234, .622), (.242, .712), (.214, .790), (.152, .836),
        (.080, .838), (.028, .810), (0, .780, 1)]
EYE = (.120, .700)          # 左眼中心（横、高）；下面的花纹都从这儿量起，横着按贴着脸走的长度，往外为正
MASK = [(-.125, .022), (-.108, .050), (-.086, .087), (-.055, .108), (-.030, .108), (-.027, .092), (-.044, .078),
        (-.064, .058), (-.040, .066), (-.012, .108), (-.004, .122), (.018, .127), (.038, .114), (.042, .094), (.059, .103),
        (.081, .108), (.104, .097), (.121, .071), (.119, .040), (.112, .018), (.129, .012), (.138, -.005), (.131, -.022),
        (.116, -.030), (.118, -.050), (.114, -.074), (.096, -.094), (.066, -.100), (.040, -.100), (.036, -.117),
        (.019, -.129), (-.002, -.127), (-.013, -.112), (-.012, -.094), (-.024, -.086), (-.040, -.086), (-.050, -.100),
        (-.069, -.080), (-.079, -.056), (-.125, -.060)]


def tile_paint(side):
    """半张脸的面具画成一整块贴片（橙色花边、墨线、星星、眼睛都在上面，边清楚）；side 1 是它自己的左边"""
    from kit.face import _phys_canvas
    w, h = TILE[2], TILE[3]
    cv, ar, k = _phys_canvas(w, h, width_px=300)
    q = lambda x, z: (side * (x - TILE[0]) * k, (z - TILE[1]) * k)
    Q = lambda pts: [q(x, z) for x, z in pts]
    ov = lambda x, z, rx, rz: cv.sd_ellipse(*q(x, z), rx * k, rz * k)
    line = lambda pts, wid, taper=.6, col=INK: cv.stroke_curve(Q(pts), col, w0=wid * k, taper=taper, samples=40)
    cv.fill(cv.sd_curved_poly(Q(MASK), samples_per_seg=6), ORANGE)
    # 钩子里面透出一点淡紫，卷才看得出来
    line([(-.050, .040), (-.030, .062), (-.004, .074)], .011, .8, LAV)
    line([(-.006, -.106), (.010, -.099), (.023, -.106), (.014, -.115)], .010, .5, LAV)
    # 眼睛：杏仁形的淡橙眼底、大黑眼珠、下面一弯紫、两点白光
    lens = cv.sd_curved_poly(Q([(-.066, -.050), (-.056, .004), (-.028, .044), (.008, .054), (.042, .039), (.066, .004),
                                (.052, -.036), (.020, -.058), (-.022, -.062)]), samples_per_seg=8)
    cv.fill(lens, '#ffd3a0')
    cv.push_clip(lens)
    cv.fill(ov(.002, -.004, .043, .050), '#20163a')
    cv.fill(ov(.002, -.036, .024, .014), '#6a5a92')
    cv.fill(ov(.066, .020, .030, .060), '#f0b27c', alpha=.6)
    cv.pop_clip()
    for x, z, r in ((-.016, .018, .0150), (.022, -.022, .0070)):          # 高光两只眼都在同一边
        cv.fill(ov(side * x, z, r, r * 1.1), '#ffffff')
    # 眼线：上面一道从内眼角绕过去，往外挑一个尖；下面一道细的
    line([(-.068, -.052), (-.060, -.004), (-.042, .034), (-.010, .057), (.022, .059), (.052, .044), (.070, .024)], .0135, .35)
    cv.fill(cv.sd_curved_poly(Q([(.112, .042), (.086, .034), (.054, .048), (.050, .034), (.066, .000), (.078, .012), (.092, .026)]),
                              samples_per_seg=6), INK)
    line([(.068, .004), (.054, -.036), (.021, -.060), (-.020, -.065), (-.068, -.052)], .0095, .4)
    # 上面一个月牙钩、外上角一个逗号、外下角一个蜗牛卷带一撇
    line([(-.004, .112), (.012, .115), (.023, .102), (.016, .086), (-.002, .083)], .0115, .85)
    line([(.100, .078), (.108, .060), (.095, .042)], .0120, .9)
    line([(.004, -.082), (.036, -.078), (.056, -.062), (.076, -.046), (.095, -.054), (.098, -.074), (.082, -.084),
          (.069, -.073), (.077, -.063)], .0085, .55)
    for x, z, r, n in ((.072, .084, .0165, 5), (.117, -.006, .0115, 5), (.097, -.020, .0095, 4), (-.090, .044, .0115, 5)):
        cv.fill(cv.sd_star(*q(x, z), r * k, r * k * (.46 if n == 5 else .34), n=n, rot=90), INK)
    for x, z in ((-.074, .070), (.052, -.088)):
        cv.fill(ov(x, z, .0045, .0045), INK)
    return cv.render()


# 贴片：中心（离眼睛的横、高）、宽、高
TILE = (.0085, -.001, .266, .268)


def holdout(cw):
    """右翅多往外张几度，扇尾就不会穿过去；放招蓄力、倒下时两翅少往里收一点"""
    n = cw.span
    for f in range(1, n + 2):
        out, back = 8., 0.
        if cw.name == 'run':
            out = 15.
            add_turn(cw, 'tail1', f, (0, 0, 1), -5)
        elif cw.name == 'happy':
            out = 8 + 22 * math.sin(math.pi * (f - 1) / n)
        elif cw.name == 'cast':
            s = (f - 1) / 9 if f <= 10 else max(0., 1 - (f - 10) / 3)
            out = 8 + 27 * s * s * (3 - 2 * s)
            add_turn(cw, 'wing.L', f, (0, 1, 0), -(out - 8))
            add_turn(cw, 'wing.R', f, (0, 0, 1), 18 * s)
            add_turn(cw, 'tail1', f, (0, 0, 1), -10 * s)
        elif cw.name == 'faint':
            out, back = 8., 64 * min(1., (f - 1) / 12)            # 上面那只翅膀搭在身侧，不许埋进身子里
        add_turn(cw, 'wing.R', f, (0, 1, 0), out)
        if back:
            add_turn(cw, 'wing.R', f, (0, 0, 1), back)
            add_turn(cw, 'tail1', f, (0, 0, 1), -.21 * back)


def flight(cw):
    from kit.anim import _ClipWriter
    if cw.name == 'attack':
        for i in range(1, cw.span + 2):
            beat = np.sin(np.pi * (i - 1) / cw.span) ** 4
            for side, k in [('L', 1), ('R', -1)]:
                add_turn(cw, 'wing.' + side, i, (0, 0, 1), -88 * k * beat)
        return
    if cw.name != 'happy':
        return
    for clip in ('fly', 'glide'):
        pose = _ClipWriter(cw.info, clip, 26 if clip == 'fly' else 32, loop=True)
        airborne(pose)
        pose.commit()


def airborne(fly):
    # 身子放平，翅膀从收拢的姿势转成横着张开：按翅膀在绑定姿势里的长轴和羽面算出这一下转动
    from mathutils import Matrix, Vector
    flap = fly.name == 'fly'
    x, y, z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
    for side, k in [('L', 1), ('R', -1)]:
        d = Vector((k * AIM[0], *AIM[1:])).normalized()
        n = Vector((k * NORMAL[0], *NORMAL[1:]))
        cross = n.cross(d).normalized()
        axis, angle = Matrix((k * d, -k * cross, -d.cross(cross))).to_quaternion().to_axis_angle()
        for i in range(fly.span + 1):
            p = 2 * np.pi * i / fly.span
            up = np.sin(p) if flap else .06 + .015 * np.sin(p)
            f = i + 1
            pitch = np.radians(52 + (3 if flap else 1.2) * np.sin(p - .55))
            fly.set(f, 'root', loc=(0, .24, .26 - (.04 if flap else .018) * np.cos(p)))
            fly.set(f, 'body', rot=[(x, pitch)])
            fly.set(f, 'head', rot=[(x, -pitch * .93)])
            fly.set(f, 'tail1', rot=[(x, -.45 + (.12 if flap else .035) * np.sin(p - .9))])
            fly.set(f, 'leg.' + side, rot=[(x, .95)])
            fly.set(f, 'wing.' + side, rot=[(axis, angle), (z, k * (.02 + .10 * np.cos(p) if flap else .04)),
                                           (y, -k * (.06 + .66 * up)), (x, -pitch * .25)])
            fly.set(f, 'wing.tip' + side, rot=[(y, -k * (.40 * np.sin(p - .95) if flap else .07))])


def build():
    m = Mon('mythowl', gait='bird', habit='look', energy=.85, attack_style='lunge',
            tail_wag=.5)
    m.bone('body', None, (0, 0, .17), (0, -.03, .50))
    m.bone('head', 'body', (0, -.03, .50), (0, -.05, .90))
    m.bone('leg.L', None, (.135, -.01, .20), (.14, -.035, 0), both=True)
    m.bone('tail1', 'body', (0, .20, .25), (-.14, .36, .16))

    c = Clay(k=.052)
    c.bean([(.095, 0, 0), (.13, .17, .165), (.215, .262, .252), (.33, .288, .272), (.45, .268, .245, -.01),
            (.56, .235, .215, -.02), (.68, 0, 0, -.03)], bones=['body', 'head'], name='torso')
    c.ell((0, -.040, .700), (.272, .236, .232), bone='head', k=.045, name='head')
    c.ell((.14, -.01, .165), (.078, .09, .085), bone='leg.L', k=.02, both=True, name='thigh.L')
    # 耳羽：长在头上的尖角，根厚尖薄；外侧两撮圆头的短毛
    c.tube([(.160, -.030, .830), (.196, -.034, .925), (.222, -.034, .995), (.240, -.032, 1.040)], r=[.066, .046, .026, .010],
           ry=[.092, .072, .040, .012], up=(0, -1, 0), bone='head', k=.035, both=True, name='ear.L')
    c.tube([(.210, -.020, .855), (.268, -.018, .905), (.292, -.016, .948)], r=[.036, .026, .012], ry=[.044, .030, .013],
           up=(0, -1, 0), bone='head', k=.014, both=True, name='tuft.L')
    c.tube([(.215, -.020, .815), (.272, -.016, .838), (.302, -.014, .864)], r=[.034, .024, .012], ry=[.038, .026, .012],
           up=(0, -1, 0), bone='head', k=.014, both=True, name='tuft2.L')
    torso, head = c.prim_id('torso'), c.prim_id('head')
    fp = [torso, head]
    ears = [c.prim_id(n + sd) for n in ('ear.', 'tuft.', 'tuft2.') for sd in 'LR']
    belly_c, belly_r = np.array((0, -.255, .297)), np.array((.205, .19, .188))

    def belly_shade(ctx, col):                     # 肚皮下半截慢慢暗下去，没有第二道边
        d = np.linalg.norm((ctx.pos - belly_c) / belly_r, axis=1) - 1
        t = aa_mask(d * .19, .003) * (1 - smoothstep(.115, .245, ctx.pos[:, 2] + .35 * ctx.pos[:, 0] ** 2)) * (ctx.prim == torso)
        return mix(col, LAV_D, (t * .9)[:, None])
    pink = [(.158, .872), (.166, .935), (.196, .988), (.222, .940), (.222, .892), (.196, .884), (.180, .864)]
    under = [(.262 * math.sin((math.asin(EYE[0] / .262) * .262 + .88 * x) / .262), EYE[1] + .86 * z) for x, z in MASK]
    skin = Skin(PURPLE,
                gradient(DARK, axis=(0, 0, -1), lo=-.34, hi=-.14),
                prim_color([c.prim_id('thigh.L'), c.prim_id('thigh.R')], DARK),
                patch(LAV, shape='front', c=(0, 0, 0), poly=smooth_poly(FACE, sym=True), depth=.02, prim=fp,
                      edge_col=DARK, edge_w=.007),
                patch(LAV, c=tuple(belly_c), r=tuple(belly_r), prim=torso), belly_shade,
                *[patch(PINK, shape='front', c=(0, 0, 0), poly=smooth_poly([(sd * x, z) for x, z in pink]), depth=.05,
                        back_cut=.25, prim=ears, edge_col=DARK, edge_w=.012) for sd in (1, -1)],
                # 眼睛一圈的橙底（闭眼、挨打时眼皮从这里取色；露在外面的花边都在贴片上）
                *[patch(ORANGE, shape='front', c=(0, 0, 0), poly=smooth_poly([(sd * x, z) for x, z in under]), depth=.02, prim=fp) for sd in (1, -1)])
    # 额头三滴橙色：中间一滴大，两边各一滴小的往外歪
    for sd, dr in ((1, [(0, .800, 1), (.010, .822), (.014, .846), (0, .868), (-.014, .846), (-.010, .822)]),
                   (1, [(.024, .806, 1), (.040, .816), (.051, .834), (.045, .846), (.032, .834)]),
                   (-1, [(.024, .806, 1), (.040, .816), (.051, .834), (.045, .846), (.032, .834)])):
        skin.layers.append(patch(ORANGE, shape='front', c=(0, 0, 0), poly=smooth_poly([(sd * q[0],) + tuple(q[1:]) for q in dr]), depth=.02,
                                 prim=fp, soft=.002))
    # 背上三排鳞状羽毛
    rows = []
    for z0, xs in ((.60, (-.09, 0, .09)), (.50, (-.14, -.047, .047, .14)), (.40, (-.095, 0, .095))):
        for x0 in xs:
            rows.append([(x0 - .036, .26, z0 + .018), (x0, .27, z0 - .022), (x0 + .036, .26, z0 + .018)])
    skin.layers.append(strokes(DEEP, rows, w=.007, dir=(0, 1, 0), depth=.14, both=False, prim=fp, alpha=.85))
    body = m.add(c.build('body', skin, tris=1400, face=False))

    face(m, body, style='bead', at=(0, -.285, EYE[1]), size=(.112, .116), gap=EYE[0], iris='#7a5aa8', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=ORANGE)
    m.parts[:] = [q for q in m.parts if q.name not in ('eye.L', 'eye.R')]
    R = .262
    for sd, nm in ((1, 'eye.L'), (-1, 'eye.R')):
        a = math.asin(EYE[0] / R) + TILE[0] / R
        t = m.add(project_patch(body, (sd * R * math.sin(a), -.27, EYE[1] + TILE[1]), size=TILE[2:], nx=10, ny=10, offset=.0020,
                                img=tile_paint(sd), name=nm, bone='head', glow=.10, dense=1.85))
        t.v = t.v - t.n * (.0010 * smoothstep(.62, .80, t.img_uv[:, 0] if sd > 0 else 1 - t.img_uv[:, 0]))[:, None]      # 靠耳朵那边贴紧一点
        # 贴片上什么都没画的边角剪掉（侧后面看不到翘起来的角）
        al = t.img[..., 3] > 0
        hh, ww = al.shape
        box = lambda q: (t.img_uv[q].min(0), t.img_uv[q].max(0))
        t.f = [q for q in t.f if al[int((1 - box(q)[1][1]) * hh):int(math.ceil((1 - box(q)[0][1]) * hh)),
                                    int(box(q)[0][0] * ww):int(math.ceil(box(q)[1][0] * ww))].any()]
    # 喙：短、宽、往下勾一个尖；下喙短一截收在里面，两片之间一道嘴缝
    b = Clay(k=.006)
    b.tube([(0, -.248, .668), (0, -.298, .662), (0, -.334, .634), (0, -.344, .592)], r=[.040, .040, .028, .008],
           ry=[.058, .052, .031, .008], bone='head', name='upper')
    b.tube([(0, -.258, .630), (0, -.292, .614), (0, -.318, .604)], r=[.028, .023, .011], ry=[.047, .033, .012], bone='head',
           k=.003, crease=.6, name='lower')
    bk = b.build('beak', Skin('#40395a', prim_color((b.prim_id('lower'),), '#231b38'),
                              spots('#a49fc0', pts=[(-.022, -.318, .676, .010)], both=False, stretch=(.9, 1.3, 1.2)),
                              spots('#1a1330', pts=[(.022, -.292, .690, .005)])), tris=170, voxel=.0045, face=False)
    bk.bone, bk.w = 'head', None
    bk = m.add(one_island(bk))
    # 描边细一点，根上和嘴缝里不描
    bk.line = .55 * (1 - np.exp(-((bk.v[:, 2] - .634) / .016) ** 2) * (bk.v[:, 1] > -.325)) * smoothstep(-.262, -.285, bk.v[:, 1])

    # 翅膀：上面一层深紫覆羽（扇贝边），中间淡紫长羽，下缘橙、青两道彩纹
    out = [(-.075, -.055), (.040, -.062), (.112, .000), (.140, .110), (.132, .220), (.112, .292)]
    out += [(.092, .360), (.066, .388, 1), (.036, .362, 1), (.016, .430), (-.012, .452, 1), (-.040, .405, 1),
            (-.070, .438), (-.096, .442, 1), (-.108, .372, 1), (-.150, .362, 1), (-.146, .280), (-.155, .140), (-.128, .020)]
    w = Puff(out, at=(.262, -.095, .488), dir=AIM, face=NORMAL, thick=.088, rim=.015, bend=-9, size=1.10)
    cov = [(-.170, -.075), (.170, -.075), (.170, .100)] + scallop((.170, .100), (-.170, .122), 5, .046) + [(-.170, .122)]
    mid = [(-.175, .090), (.175, .090), (.175, .232)] + scallop((.175, .232), (-.175, .270), 5, .046) + [(-.175, .270)]
    wsk = Skin(LAV, w.fill(LAV_D, mid), w.fill(LAV, [(p[0], p[1] - .045) + p[2:] for p in mid]),
               w.line(ORANGE, [(-.165, .278), (-.070, .326), (.020, .338), (.130, .262)], .013, taper=False),
               w.line(TEAL, [(-.165, .299), (-.070, .347), (.020, .359), (.130, .283)], .019, taper=False),
               w.line(ORANGE, [(-.165, .325), (-.074, .373), (.022, .385), (.130, .308)], .016, taper=False),
               w.line(DARK, [(-.052, .275), (-.064, .345), (-.092, .415)], .007),
               w.line(DARK, [(.022, .295), (.008, .355), (-.008, .425)], .007),
               w.fill(PURPLE, cov),
               w.line(DEEP, [q[:2] for q in cov[2:]], .008, taper=False),
               w.line(LAV, [(.096, .074), (.064, .100), (.030, .090)], .008),
               w.line(LAV, [(-.012, .084), (-.052, .102), (-.090, .078)], .008),
               w.edge(PURPLE, .0055))
    bird_wing(m, w, wsk, tris=300, wrist=.45)

    # 扇尾：五根短短的圆头羽，尖端淡紫，往右后方收着，不碰右翅
    m.add(feather_fan((-.015, .200, .250), n=5, spread=54, length=.44, width=.058, aim=(-.84, .72, -.46),
                      face=(-.30, .40, 1), stagger=.012, shrink=.16, thick=.050, rim=.012, name='tail', tris=96,
                      outline=lambda L: [(.012, 0), (.036, L * .20), (.054, L * .55), (.055, L * .80), (.034, L * .955), (0, L)],
                      skin=lambda i, f, L: Skin(PURPLE, f.along(DARK, .40, .10), f.along(LAV_D, .70, .77), f.along(LAV, .90, .97),
                                                f.edge(DARK, .005), f.line(DEEP, [(0, .02), (0, .50 * L)], .005))))
    m.add(bird_foot((.14, -.035, 0), size=.125, r=.021, leg_r=.027, knee=(.14, -.012, .165), toes=3, spread=34,
                    yaw=10, back=True, claw=DEEP, claw_col=DEEP, col=FOOT, bone='leg.L', tris=168,
                    island=True, name='foot.L'), both=True)
    tex_dense(m, {'foot*': .4, 'tail*': .45, 'wing*': .60, 'body': .72, 'beak*': .5})
    clip_tweak(m, holdout)
    return clip_tweak(m, flight)
