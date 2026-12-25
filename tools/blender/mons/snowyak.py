# 雪牦牛：一身长毛的大块头。头顶一团往一边扫的厚刘海压到两眼中间，两只弯角从刘海两边伸出来往上翘，胸前三层毛，尾巴卷成一个大卷
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mon34 import thin_decals
from mons._mane38 import Mane, snout_soft
from mons._mon38 import LENS, gait, slashes, mend, trim_decals, unfold

FUR, FUR2, SHADE, LINE, SNOW = '#c8e3f3', '#9ac5dc', '#8ab8d0', '#4f7f98', '#f8fbff'
INK, HORN, RUSSET = '#2b1815', '#5a3a33', '#6b4840'
BLUNT = (.80, 1., 1., .95, .78, .48, 0.)           # 牦牛的毛绺胖，尖是圆钝的


def build():
    m = Mon('snowyak', gait='quad', energy=.81, heaviness=1.33, plant=True, habit='ear_flick', ear_soft=.69, attack_style='lunge')
    quad_rig(m, hip=(0, .225, .37), chest=(0, -.17, .40), top=(0, -.32, .94), legs=(.160, -.185, .235, .31),
             tail=[(0, .270, .460), (0, .370, .440), (.02, .470, .600)])
    c = Clay(k=.045)
    c.tube([(0, .185, .395), (0, .03, .392), (0, -.16, .400)], r=[.185, .180, .180], ry=[.215, .205, .215], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.225, .38), (.19, .150, .165), bone='spine2', name='chest')
    toes = []
    PR = (.072, .088, .048)
    for j, ys, yk, yf, xt in (('fl', -.170, -.200, -.236, .148), ('bl', .195, .255, .264, .138)):
        b = 'leg.' + j
        c.ell((xt, ys, .335), (.115, .124, .155), bone=b, both=True, k=.030, name='thigh.' + j)
        c.tube([(xt + .012, ys, .280), (.166, yk, .195), (.162, yf, .110)], r=[.106, .093, .082], bone=b, both=True, k=.022, name='leg.' + j)
        pc = (.160, yf - .018, .046); c.ell(pc, PR, bone=b, k=.008, both=True, name='hoof.' + j)
        # 蹄子上面一圈圆钝的毛边
        for i, a in enumerate((-150, -90, -38, 12, 62, 118, 170)):
            t = math.radians(a); o = np.array([math.cos(t), math.sin(t), 0])
            p = np.array([.162, yf, .130]); q = np.array([.160, yf - .010, .068 - .010 * (i % 2)])
            c.tube([tuple(p + o * .050), tuple((p + q) / 2 + o * .070), tuple(q + o * (.075, .086, 0))], r=[.020, .024, .010], bone=b, both=True, k=.026, name=f'cuff{i}.' + j)
        toes.append([(.160, pc[1] - PR[1] - .004, .004), (.161, pc[1] - PR[1] - .004, .040), (.160, pc[1] - PR[1] + .012, .070)])
    for i, (p, q, r) in enumerate((((.205, -.085, .285), (.228, -.045, .235), .040), ((.200, -.095, .225), (.222, -.060, .178), .036))):
        c.cone(p, q, r, .008, bone='leg.fl', both=True, k=.012, name=f'elbow{i}.fl')
    for i, (p, q, r) in enumerate((((.200, .285, .260), (.222, .322, .205), .040), ((.195, .275, .195), (.215, .312, .148), .036))):
        c.cone(p, q, r, .008, bone='leg.bl', both=True, k=.012, name=f'knee{i}.bl')
    legs = [c.prim_id(n + s) for n in ('thigh', 'leg', *[f'cuff{i}' for i in range(7)]) for s in ('.fl', '.fr', '.bl', '.br')]
    legs += [c.prim_id(n + s) for n in ('elbow0', 'elbow1') for s in ('.fl', '.fr')] + [c.prim_id(n + s) for n in ('knee0', 'knee1') for s in ('.bl', '.br')]   # 毛边和肘尖也算腿，不然会涂成白肚皮的颜色
    hoof = [c.prim_id('hoof.' + s) for s in ('fl', 'fr', 'bl', 'br')]
    marks = [([(0, .055, .575), (.10, .055, .56), (.18, .062, .49), (.205, .075, .415)], .023), ([(0, .150, .575), (.10, .152, .55), (.17, .165, .485), (.19, .172, .455)], .021),
             ([(0, .230, .565), (.09, .238, .535), (.15, .255, .47), (.18, .262, .43)], .023), ([(.12, .325, .40), (.19, .290, .355), (.232, .225, .335)], .021),
             # 前腿上一道宽叶子：从肩膀往下、往前走
             ([(.21, -.105, .405), (.25, -.160, .325), (.255, -.225, .255), (.225, -.275, .200)], .026, (.25, .80, 1., .92, .62, .05))]

    def coat(ctx, cur):
        x, y, z = ctx.pos.T; x = abs(x); leg = np.isin(ctx.prim, legs)
        d = np.maximum(z - .250 - .022 * abs(np.mod(y * 13, 1) - .5) * 2 + .35 * np.maximum(abs(y + .02) - .16, 0), np.where(leg, .02, -1))
        cur = cur + (rgb('#dfe8f0') - cur) * aa_mask(d, .003)[:, None]
        # 腿里侧和膝盖下面几块清楚的影子，边是毛尖
        d = np.where(leg, x - .122 + .3 * np.maximum(z - .25, 0), 1)
        return cur + (rgb(SHADE) - cur) * aa_mask(d, .003)[:, None] * .75
    def hooves(ctx, cur):
        # 白蹄子，上沿是一圈圆钝的毛边（直接按高低画，边才干净）
        x, y, z = ctx.pos.T; dy = y - np.where(y < 0, -.246, .254); th = np.arctan2(dy, abs(x) - .160)
        d = z - (.058 + .020 * np.abs(np.sin(th * 2.5)))
        cur = cur + (rgb(SNOW) - cur) * aa_mask(d, .003)[:, None]
        return cur + (rgb(LINE) - cur) * aa_mask(abs(d) - .0022, .0025)[:, None]
    skin = Skin(FUR, coat, slashes(c, RUSSET, marks), hooves, strokes(INK, toes, w=.007, prim=hoof, depth=.05))
    m.add(c.build('body', skin, tris=1010, voxel=.0105, face=False))

    # 脖子到胸前一大团长毛：边上十几个圆钝的毛尖，一个压一个往下排（位置照四面图量的）；白毛的下沿是一排弯弯的毛边，底下深一号
    F = Mane(k=.060)
    F.ball((0, -.200, .610), (.284, .198, .276), name='core')
    F.ball((0, -.212, .800), (.212, .184, .146), name='nape')
    F.ball((0, -.330, .425), (.246, .196, .204), name='bib')
    lo = dict(tone=1, shade=0., prof=BLUNT, n=6)
    F.leaf([(0, -.44, .37), (0, -.440, .262), (0, -.375, .163)], .092, .040, hug=.35, **lo)
    F.leaf([(.09, -.42, .39), (.118, -.392, .292), (.126, -.322, .218)], .076, .040, both=True, hug=.35, **lo)
    F.leaf([(.17, -.35, .43), (.208, -.300, .350), (.216, -.230, .280)], .074, .040, both=True, hug=.35, **lo)
    F.leaf([(.21, -.25, .50), (.262, -.205, .420), (.274, -.135, .352)], .070, .040, both=True, hug=.35, **lo)
    sd = dict(both=True, hug=.34, shade=.30, line=.7, prof=BLUNT, n=6)
    F.leaf([(.19, -.22, .60), (.288, -.180, .510), (.322, -.105, .435)], .074, .044, **sd)
    F.leaf([(.18, -.21, .70), (.294, -.175, .620), (.352, -.110, .555)], .074, .044, **sd)
    F.leaf([(.15, -.19, .79), (.250, -.145, .725), (.300, -.075, .665)], .070, .042, **sd)
    F.leaf([(.10, -.18, .88), (.196, -.125, .845), (.250, -.050, .790)], .068, .042, **sd)
    # 后面一路往下披
    F.leaf([(.03, -.20, .93), (.050, -.110, .905), (.060, -.035, .872)], .080, .040, hug=.45, shade=.32, prof=BLUNT, n=6)
    F.leaf([(-.07, -.13, .87), (-.090, -.040, .815), (-.095, .005, .760)], .080, .040, hug=.45, shade=.32, prof=BLUNT, n=6)
    F.leaf([(.09, -.09, .79), (.115, -.015, .715), (.120, .025, .655)], .080, .040, hug=.45, shade=.32, prof=BLUNT, n=6)
    F.leaf([(-.03, -.06, .70), (-.040, .000, .625), (-.040, .030, .560)], .084, .038, hug=.45, **lo)
    F.leaf([(.17, -.09, .64), (.212, -.040, .560), (.218, -.005, .480)], .074, .040, hug=.45, both=True, **lo)
    F.leaf([(.09, -.05, .64), (.102, .000, .580), (.104, .022, .520)], .070, .036, hug=.45, **lo)

    def tones(ctx, cur):
        x, y, z = ctx.pos.T.astype(float); a = np.degrees(np.arctan2(np.abs(x), -(y + .22)))
        base = np.interp(a, [0, 25, 50, 75, 100, 130, 180], [.300, .345, .440, .520, .585, .650, .680])
        sc = .058 * (1 - np.abs(np.sin(np.pi * a / 25.)) ** .8)                                               # 毛边：两边弯弯地下来，收成一个个朝下的尖
        e = z - base + sc - .046
        cur = cur + (rgb(FUR2) - cur) * aa_mask(e, .004)[:, None]
        ch = (.400 + .55 * np.abs(x) - z) + .024 * np.abs(np.cos(np.pi * x / .075)) + np.maximum(y + .36, 0) * 3   # 下巴底下的影子
        cur = cur + (rgb(FUR2) - cur) * aa_mask(ch, .004)[:, None] * .7
        ln = np.where(a < 118, np.abs(e) - .0028, 1.)
        # 上面再一排：只描一道弯弯的线
        a2 = a + 12.5; e2 = z - np.interp(a, [0, 40, 80, 110], [.405, .480, .600, .690]) + .046 * (1 - np.abs(np.sin(np.pi * a2 / 25.)) ** .8) - .040
        ln = np.minimum(ln, np.where((a > 14) & (a < 104), np.abs(e2) - .0024, 1.))
        return cur + (rgb(LINE) - cur) * aa_mask(ln, .003)[:, None] * .85
    for q in F.parts('mane', Skin(FUR, tones, shade=.40), 500, [F.tones([FUR, FUR2], SHADE)]): m.add(q)

    h = Clay(k=.036)
    h.ell((0, -.395, .672), (.182, .165, .150), bone='head', name='head')
    h.ell((0, -.450, .592), (.160, .138, .092), bone='head', name='muzzle')
    head = m.add(h.build('head', Skin(SNOW, gradient('#d3dfea', axis=(0, 0, -1), lo=-.555, hi=-.515)), tris=380, face=False))
    snout_soft(head, -.50, .515, .550)
    m.parts.remove(head); m.parts.insert(0, head)
    face(m, head, style='bead', at=(0, -.55, .664), gap=.100, size=(.050, .072), iris='#8a7672', pupil=INK, rim=INK, skin_col=SNOW, mouth=None, cheek=None, brow=None, nose=None)
    m.add(face_draw(head, (0, -.58, .575), [
        ('fill', [(-.036, .046), (-.026, .056), (0, .058), (.026, .056), (.036, .046), (.022, .030), (0, .026), (-.022, .030)], INK),
        ('fill', [(-.030, .045), (-.022, .051), (0, .053), (.022, .051), (.030, .045), (.018, .034), (0, .031), (-.018, .034)], HORN),
        ('oval', (-.006, .047, .012, .003), '#a9867c'),
        ('oval', (0, -.018, .026, .024), INK), ('oval', (0, -.018, .020, .018), '#a85f5a'), ('oval', (.001, -.024, .013, .010), '#f0a7a2')], n=6))

    # 刘海：一大团蓬蓬的厚毛，下沿一排圆钝的毛尖盖到两眼中间，头顶三绺往一边翻
    B = Mane(k=.05)
    B.ball((0, -.378, .866), (.194, .184, .124), name='puff')
    B.ball((0, -.250, .868), (.166, .150, .100), name='back')
    bd = dict(hug=.40, shade=0., tone=2, prof=BLUNT, n=6)
    B.leaf([(.0, -.52, .88), (.004, -.572, .795), (.0, -.572, .700)], .084, .032, **bd)
    B.leaf([(.09, -.49, .88), (.094, -.548, .800), (.092, -.545, .722)], .074, .032, **bd)
    B.leaf([(-.09, -.49, .88), (-.094, -.548, .800), (-.092, -.545, .726)], .074, .032, **bd)
    B.leaf([(.145, -.42, .87), (.166, -.478, .800), (.168, -.470, .738)], .068, .032, **bd)
    B.leaf([(-.145, -.42, .87), (-.166, -.478, .800), (-.168, -.470, .742)], .068, .032, **bd)
    tp = dict(shade=.30, low=(1, 0, -.8), prof=BLUNT, hug=.28)
    B.leaf([(.10, -.42, .930), (.010, -.410, 1.000), (-.105, -.370, 1.012)], .084, .044, **tp)
    B.leaf([(-.02, -.40, .940), (-.120, -.390, .962), (-.208, -.340, .930)], .074, .044, **tp)
    B.leaf([(.165, -.34, .880), (.150, -.330, .950), (.072, -.290, .992)], .070, .044, **tp)
    B.leaf([(.02, -.28, .950), (.010, -.180, .955), (-.035, -.090, .935)], .080, .042, hug=.4, shade=.30, prof=BLUNT)

    def fringe(ctx, cur):
        # 刘海下沿深一号，白的压在上面收成几个尖
        x, y, z = ctx.pos.T.astype(float)
        e = z - .775 - .10 * np.maximum(np.abs(x) - .08, 0) + .034 * np.abs(np.cos(np.pi * x / .066)) + np.maximum(y + .36, 0) * -2.
        return cur + (rgb(FUR2) - cur) * aa_mask(e, .004)[:, None]
    for q in B.parts('bang', Skin(FUR, fringe, shade=.40), 260, [B.tones([FUR, FUR2, None], SHADE)]): m.add(q)

    V, Q, UV = _tube_mesh([(.120, -.355, .790), (.200, -.318, .772), (.284, -.268, .800), (.320, -.238, .868), (.282, -.238, .956)], [.052, .054, .044, .028, .004],
                          segs=8, samples=8, round_cap=0)
    m.add(_wrap_part('horn.L', V, Q, UV, Skin(HORN, top_light(.45, col='#9a7164'), tip('#3a2622', start=.80, soft=.2)), bone='head'), both=True)
    e = Puff([(-.028, -.035), (-.048, .022), (-.048, .092), (-.012, .176, 1), (.036, .118), (.044, .038), (.026, -.035)],
             at=(.186, -.330, .716), dir=(.86, .48, -.12), face=(.46, -.80, .28), thick=.050, rim=.014, cup=.22)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .10), both=True)
    m.add(e.part('ear.L', Skin(FUR, e.fill(SHADE, [(-.020, .004), (-.029, .052), (-.023, .104), (-.008, .144), (.015, .094), (.013, .010)], sides='front'),
                               e.line(LINE, [(.013, .004), (.016, .080), (-.006, .144)], .003, sides='front')), bone='ear.L', tris=104), both=True)

    # 尾巴：毛茸茸的一大团，外圈的毛尖都顺着同一个方向转，两侧各一道卷进去的螺旋
    ctr = np.array([.0, .406, .566])
    T = Mane(k=.05)
    T.ball((0, .285, .480), (.080, .090, .075), bone='tail1', name='root')
    T.ball(tuple(ctr), (.170, .190, .194), bone='tail2', name='puff')
    # 毛尖只长在外圈一条线上（从侧面看是一圈，从后面看是一个叠一个），两侧留给螺旋
    for a, x, r1 in ((-84, .030, 1.15), (-46, -.030, 1.21), (-8, .030, 1.19), (30, -.028, 1.21), (68, .026, 1.19), (106, -.020, 1.17)):
        P = [ctr + np.array([x * q, .190 * r * math.cos(math.radians(a + d)), .194 * r * math.sin(math.radians(a + d))]) for d, r, q in ((-50, .93, .4), (-24, 1.05, .8), (4, r1, 1.))]
        T.leaf([tuple(p) for p in P], .084, .044, hug=.34, prof=BLUNT, shade=.22, low=(-1 if x > 0 else 1, 0, 0), tone=1 if a < -40 else 0, line=.75, cup=.40, n=6)

    def curl(ctx, cur):
        # 底下深一号；两侧一道螺旋线，从卷心转一圈出来，线的里面有一弯影子
        x, y, z = ctx.pos.T.astype(float); q = np.hypot(y - ctr[1], z - ctr[2]); a = np.degrees(np.arctan2(z - ctr[2], y - ctr[1])) % 360
        w = z - .470 + .034 * np.abs(np.cos(np.pi * (y * 11 + x * 5)))
        cur = cur + (rgb(FUR2) - cur) * aa_mask(w, .004)[:, None]
        t = np.radians(a - 100) % (2 * np.pi); side = np.abs(x) > .06; best = np.full(len(q), 1.); sh = np.full(len(q), 1.)
        for n in (0, 1):
            tt = t + 2 * np.pi * n; rr = .010 + .0165 * tt; ok = side & (tt < 7.6)
            best = np.minimum(best, np.where(ok, np.abs(q - rr) - .0060 * np.clip((7.8 - tt) / 2, .3, 1), 1.)); sh = np.minimum(sh, np.where(ok, np.maximum(rr - q - .030, q - rr), 1.))
        cur = cur + (rgb(FUR2) - cur) * aa_mask(sh, .004)[:, None] * .8
        return cur + (rgb(LINE) - cur) * aa_mask(best, .003)[:, None]
    for q in T.parts('tail', Skin(FUR, curl, shade=.40), 300, [T.tones([FUR, FUR2], SHADE)], bone='tail2'): m.add(q)
    tex_dense(m, {'mane': .85, 'mane_tips': .65, 'bang': .8, 'bang_tips': .65, 'tail': .8, 'tail_tips': .6, 'horn*': .6, 'body': .8})
    thin_decals(m, ('lid',))
    trim_decals(m)
    unfold(m)                                             # 贴图少剪几刀：每条缝上的点要存两份
    mend(m)
    return gait(m, .31, .11, wag=.08)
