# 峡谷卫士：和水洼螈一家（同样两叶的珊瑚鳃、波浪嘴、直边白肚兜），长大了：头顶背上长晶簇，肩上晶钉，浑身珊瑚爪痕，尾巴往上翻成 U 形
from kit import *
from kit.anim import _ClipWriter
from mons._mon62 import *

BLUE, SHADE, BELLY, INK, DEEP = '#36a3df', '#1f6fae', '#d3f2fa', '#122b4a', '#1c5c8e'
CORAL, EDGE = '#ff8a72', '#b4483c'
GEM = ('#2c62a6', '#5f9ad4', '#1b437b')
RED = ('#ff8871', '#ffb9a5', '#d9563f')
# 尾巴：根在屁股里 → 贴着往后拖 → 往上翻 → 尖往前勾；从后面看往右边（-X）甩出去，不挡背上的晶簇
TAIL = [(0, .20, .352), (-.014, .345, .318), (-.052, .468, .346), (-.100, .528, .448), (-.135, .508, .575), (-.152, .440, .680), (-.123, .378, .750)]
TAIL_R = [.154, .122, .104, .082, .059, .039, .018]


def gills(m, at, k=1.):
    # 上叶高高翘起，下叶短；中间一根肋，半侧着长，正面侧面都看得见珊瑚色的膜
    S = lambda pts: [(x*k, z*k, *r) for x, z, *r in pts]
    fin = Puff(S([(-.055, -.055), (.040, -.075), (.128, -.080, 1), (.120, -.012), (.180, .040, 1), (.138, .088), (.142, .140),
                  (.176, .206, 1), (.105, .176), (.040, .118), (-.022, .062), (-.062, .020)]),
               at=at, face=(.70, -.71, .04), dir=(0, 0, 1), thick=.052, rim=.010, cup=.09)
    m.bone('ear.L', 'head', fin.at(0, 0), fin.at(.12*k, .08*k), both=True)
    up = S([(.030, .040), (.060, .105), (.108, .150), (.158, .190, 1), (.122, .118), (.158, .048, 1), (.090, .044)])
    low = S([(.034, -.012), (.085, .022), (.158, .032, 1), (.108, -.018), (.112, -.068, 1), (.066, -.052)])
    m.add(fin.part('gill.L', Skin(BLUE, fin.fill(CORAL, up), fin.fill(CORAL, low),
                                  fin.line(DEEP, [(x, z) for x, z, *_ in up[:4]], .006), fin.line(DEEP, [(x, z) for x, z, *_ in up[4:]]+[up[0][:2]], .0045),
                                  fin.line(DEEP, [(x, z) for x, z, *_ in low[:3]], .0055), fin.line(DEEP, [(.06, .034), (.16, .038)], .005)),
                  bone='ear.L', tris=184), both=True)


def paddle(m):
    # 尾梢上竖着的大叶子，珊瑚条纹斜着绕；稍微转一点，从背后也看得到叶面
    P = [(-.076, -.128), (-.104, -.050), (-.104, .040), (-.082, .118), (-.045, .176), (.004, .220), (.026, .230, 1), (.050, .196), (.084, .130), (.108, .050), (.110, -.045), (.086, -.115), (.036, -.152), (-.030, -.154)]
    b = Puff(P, at=(-.137, .400, .716), face=(.96, .27, 0), dir=(0, -.26, 1), thick=.038, rim=.011)
    # 尖上一整块珊瑚色，下面三道弯条纹，中间都隔着一道蓝
    lob = [(-.14, .075), (-.060, .052), (.0, .046), (.060, .058), (.14, .098), (.14, .24), (-.14, .24)]
    sk = Skin(BLUE, b.fill(CORAL, lob), b.line(EDGE, lob[:5], .0042, taper=False))
    for dz, c in [(-.052, .0125), (-.103, .0125), (-.150, .011)]:
        a = np.array([(-.14, .073+dz), (-.060, .050+dz), (.0, .044+dz), (.060, .056+dz), (.14, .096+dz)])
        sk.layers.append(b.line(CORAL, a, c, taper=False))
        for s in (-1, 1):
            sk.layers.append(b.line(EDGE, a+np.array([0, s*c]), .0036, taper=False))
    m.add(b.part('fan', sk, bone='tail2', tris=180))


def tail_under(col, prim):
    # 尾巴外弯那一面是浅色：在下面时朝下，翻上去以后朝后朝外，一直到尾尖
    def layer(ctx, cur):
        x, y, z = ctx.pos.T
        a = np.clip((z-.27)/.26, 0, 1)*np.pi/2
        d = np.stack([-.55*np.sin(a), .84*np.sin(a), -np.cos(a)], 1)
        m = smoothstep(.50, .56, np.sum(ctx.nrm*d, 1))*smoothstep(.12, .20, y)
        k = np.where(ctx.prim == prim, m, 0)[:, None]
        return cur*(1-k)+rgb(col)*k
    return layer


def motions(cw):
    if cw.name == 'swim':
        return
    if cw.name == 'idle':
        for f in range(1, cw.span+2):
            a = 2*np.pi*(f-1)/cw.span
            add_turn(cw, 'head', f, (0, 0, 1), 34*np.sin(a))
            add_turn(cw, 'tail1', f, (0, 0, 1), 12*np.sin(3*a))
    if cw.name in ('cast', 'happy', 'hit'):
        damp(cw, {'body': .45 if cw.name == 'hit' else .8, 'spine2': .5, 'neck': .45, 'head': .55})   # 仰得太多前腿会被拉长
    if cw.name == 'run':
        damp(cw, {'tail1': .6, 'tail2': .6})                # 尾巴翻得高，甩大了会碰到背上的晶簇
    if cw.name != 'faint':
        v = cw.info.local_vec('root', (0, 0, .003))
        for f in range(1, cw.span+2):
            r = cw._slot('root', f); r['l'] = tuple(np.asarray(r['l'])+v)
        keep_up(cw, floor=.015)
    beat(cw, {'idle': 8, 'cast': 3, 'faint': 3})
    if cw.name == 'happy':
        # 游：身子压低，四条腿斜着划，尾巴根到梢依次摆
        a = _ClipWriter(cw.info, 'swim', 28, loop=True)
        for f in range(1, 30, 4):
            u = 2*np.pi*(f-1)/28
            a.set(f, 'root', loc=(0, 0, .095+.02*np.cos(2*u)))
            a.set(f, 'body', rot=[((0, 0, 1), .085*np.sin(u))])
            a.set(f, 'head', rot=[((0, 0, 1), -.11*np.sin(u-.5)), ((1, 0, 0), -.10)])
            for i, b in enumerate(cw.info.tails):
                a.set(f, b, rot=[((0, 0, 1), (.27+.05*i)*np.sin(u-.8*(i+1)))])
            for b, s in [('l', 1), ('r', -1)]:
                for j, v in [('f', 1), ('b', -1)]:
                    a.set(f, 'leg.'+j+b, rot=[((1, 0, 0), .42+s*v*.42*np.cos(u)), ((0, 1, 0), -s*(.22+v*.10*np.sin(u)))])
        a._exact_bones.update(a._data)
        a.commit()


def build():
    m = Mon('canyonguard', gait='quad', energy=.72, heaviness=1.15, ear_soft=.4, tail_wag=.5, habit='ear_flick', plant=True, attack_style='lunge')
    FY, BY = -.205, .205
    quad_rig(m, hip=(0, .16, .36), chest=(0, -.18, .46), neck=(0, -.29, .60), top=(0, -.38, .90), legs=(.190, FY, BY, .30),
             tail=[TAIL[0], TAIL[3], TAIL[6]])
    c = Clay(k=.04)
    # 肩高 0.70、腰 0.52，背线一路往下斜；肚皮离地 0.21
    c.tube([(0, .17, .368), (0, .06, .388), (0, -.07, .418), (0, -.19, .452)], r=[.155, .172, .195, .212], ry=[.158, .178, .204, .222], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.225, .430), (.190, .205, .215), bone='spine2', name='chest')
    c.tube([(0, -.20, .50), (0, -.265, .60), (0, -.335, .70)], r=[.190, .160, .150], bone='neck', name='neck')
    c.tube(TAIL, r=TAIL_R, bones=['tail1', 'tail2'], k=.045, name='tail')
    # 头：扁一点的颅顶 + 宽而方的吻；额头斜着往后收
    c.ell((0, -.390, .775), (.176, .160, .124), bone='head', name='head')
    c.ell((0, -.505, .722), (.150, .128, .080), bone='head', name='snout', k=.075)
    c.ell((0, -.562, .728), (.118, .090, .070), bone='head', name='nose', k=.04)
    c.ell((0, -.425, .682), (.170, .165, .068), bone='head', name='jaw', k=.035)
    c.ell((.150, -.424, .724), (.034, .042, .040), bone='head', k=.016, both=True, name='cheek.L')
    c.ell((.128, .170, .305), (.090, .108, .145), bone='leg.bl', both=True, k=.05, name='hip.L')
    c.ell((.165, FY, .440), (.078, .100, .125), bone='leg.fl', both=True, k=.05, name='shoulder.L')
    lines = []
    for j, x, y, tx, tz, tr, r2 in [('fl', .212, FY, .178, .40, .096, .081), ('bl', .185, BY, .150, .27, .092, .077)]:
        b = 'leg.'+j
        c.tube([(tx, y, tz), (x-.006, y+.014, .195), (x, y, .07)], r=[tr, r2, r2*.96], bone=b, both=True, k=.03, name=b)
        c.ell((x+.004, y-.030, .044), (.098, .110, .044), bone=b, both=True, k=.024)
        for d in [-1, 0, 1]:
            c.ell((x+.004+d*.061, y-.106+.016*abs(d), .031), (.033, .052, .030), rot=(0, 0, 20*d), bone=b, k=.010, both=True)
        lines += paw_toes((x+.004, y-.045, .038), (.104, .112, .034), spread=.68)

    S = lambda p, d, far=2.5: c.surface(p, d, reach=far)[0]
    side = lambda pts: [S((0, y, z), (1, 0, 0)) for y, z in pts]
    marks = []
    # 身上的爪痕从背中线翻下来，两边连成一条
    for y0, z0, lean, reach, w in [(-.085, .45, .010, 88, .030), (.020, .43, .022, 100, .034), (.125, .40, .020, 82, .026), (.205, .38, .020, 70, .020)]:
        th = np.radians(np.linspace(0, reach, 7))
        marks.append(([S((0, y0+lean*3*(t/th[-1])**2, z0), (np.sin(t), 0, np.cos(t))) for t in th], [w, w*1.05, w*.95, w*.75, w*.45, 0]))
    marks.append((side([(-.185, .685), (-.200, .63), (-.235, .575), (-.262, .555)]), [.020, .019, .010, 0]))
    # 前腿三道、大腿三道：从外后侧往前收尖
    leg = lambda x, y, z, a0, a1, rise, w: ([S((x, y, z+rise*(1-t)), (np.sin(a), -np.cos(a), 0)) for a, t in zip(np.radians(np.linspace(a0, a1, 6)), np.linspace(0, 1, 6))], [w*.4, w, w*.9, w*.6, 0])
    for z, w in [(.372, .017), (.225, .015), (.152, .014)]:
        marks.append(leg(.200, FY, z, 128, 28, .012, w))
    for z, w in [(.355, .016), (.288, .016), (.225, .013)]:
        marks.append(leg(.150, BY, z, 118, 36, .045, w))
    # 尾巴四道，跨过脊线，两头都收尖
    tail_marks = []
    for (x0, y0, z0), out, w in [((-.012, .330, .322), (0, 0, 1), .021), ((-.036, .425, .334), (.05, -.30, .95), .021), ((-.076, .502, .394), (.25, -.75, .60), .021), ((-.112, .524, .488), (.35, -.95, 0), .019)]:
        o = unit(np.array(out, float)); t = unit(np.array([.35*(x0 < -.05), 0, 0])+np.array([1, 0, 0])-o*o[0])
        q = [S((x0, y0, z0), o*np.cos(a)+t*np.sin(a), .16) for a in np.radians(np.linspace(-92, 92, 9))]
        tail_marks.append((q, [0, w*.5, w*.85, w, w, w, w*.85, w*.5, 0]))
    # 头顶三道 + 侧面一道
    top = lambda pts: [S((x, y, .74), (0, 0, 1)) for x, y in pts]
    crown = [(top([(0, -.36), (0, -.42), (0, -.48), (0, -.525), (0, -.555)]), [.030, .027, .020, .010, 0]),
             (top([(.092, -.36), (.090, -.42), (.080, -.475), (.066, -.515)]), [.018, .017, .011, 0]),
             (top([(.140, -.39), (.146, -.44), (.140, -.49)]), [.012, .011, 0])]

    p, n = c.surface((0, -.424, .722), (1, 0, 0))
    core = [c.prim_id(n) for n in ('torso', 'chest', 'neck')]
    head = [c.prim_id(n) for n in ('head', 'snout', 'nose', 'jaw', 'neck')]
    skin = Skin(BLUE, gradient(SHADE, axis=(0, 0, -1), lo=-.34, hi=-.04, alpha=.40),
                bib(BELLY, .135, prim=core),
                tail_under(BELLY, c.prim_id('tail')),
                claws(CORAL, marks, ring=EDGE, ring_w=.010, soft=.0033), claws(CORAL, tail_marks, ring=EDGE, ring_w=.010, soft=.0033, both=False), claws(CORAL, crown, ring=EDGE, ring_w=.009, prim=head),
                patch(BELLY, shape='front', c=(0, -.40, 0), depth=.05, prim=head,
                      poly=smooth_poly([(0, .52), (.120, .53), (.168, .60), (.187, .655), (.186, .706), (.160, .700), (.128, .701), (.078, .712), (0, .722)], sym=True)),
                ovals(BELLY, [(p, n, .036, .036, 0)]),
                strokes(INK, lines, w=.007))
    body = m.add(c.build('body', skin, tris=1780, voxel=.0085, face=(0, -.52, .77, .22)))
    face(m, body, at=(0, -.53, .790), style='bead', size=(.080, .076), gap=.106, tilt=-8, pupil=INK, rim=INK, iris=DEEP, faint=False, cheek=None, mouth=None,
         skin_col=BLUE, blink=False, hit=False)
    lids(m, body, (0, -.53, .790), (.080, .076), .106, tilt=-8, skin_col=BLUE, line_col=INK)
    eyes_paint(m, iris='#5b8fc0', pupil=INK, rim=INK, iris_r=.56, look=(-.14, -.06), cut=.27, slope=.50, line=.32)
    for p in m.parts:                                     # 眼睛贴片再往外抬一点，嘴巴贴片的透明角就不会压住眼角
        if p.name in ('eye.L', 'eye.R'):
            p.v = p.v+unit(np.asarray(p.n, float))*.0024
    # 眉毛压在眼睛上，嘴两头往下弯，一边一颗獠牙
    m.add(face_draw(body, (0, -.64, .712), [
        ('fill', [(-.092, -.002), (-.080, -.034), (-.064, -.003)], '#ffffff'), ('line', [(-.092, -.002), (-.080, -.034), (-.064, -.003)], .006, INK),
        ('fill', [(.092, -.002), (.080, -.034), (.064, -.003)], '#ffffff'), ('line', [(.092, -.002), (.080, -.034), (.064, -.003)], .006, INK),
        ('line', [(-.152, -.030), (-.128, -.012), (-.078, .001), (0, .012), (.078, .001), (.128, -.012), (.152, -.030)], .012, INK)], offset=.0044, n=7))
    # 鼻孔和鼻梁单独一小片，不然贴片会盖住眼睛
    m.add(face_draw(body, (0, -.64, .757), [
        ('line', [(-.036, .003), (-.022, -.005)], .010, INK), ('line', [(.036, .003), (.022, -.005)], .010, INK),
        ('line', [(-.030, .026), (0, .031), (.030, .026)], .006, INK)], name='nose', offset=.0044, n=4))
    # 每边三根须
    for i, q in enumerate([[(.116, -.508, .738), (.175, -.480, .720), (.232, -.440, .668), (.272, -.405, .640)],
                           [(.120, -.492, .728), (.172, -.455, .700), (.205, -.405, .640), (.232, -.370, .605)],
                           [(.110, -.512, .727), (.150, -.500, .690), (.176, -.470, .635), (.205, -.445, .600)]]):
        whisker(m, f'whisker{i}.L', q, .0105, '#a5d7ee', n=4)
    gills(m, (.150, -.300, .795))
    # 晶簇
    H = lambda x, y: tuple(S((x, y, .74), (0, 0, 1)))
    shards(m, 'crest', [(H(0, -.440), (0, .32, 1), .108, .038), (H(0, -.355), (0, .75, 1), .105, .031), (H(0, -.285), (0, .95, .8), .070, .025)], GEM, 'head', up=.66)
    shards(m, 'crest.L', [(H(.088, -.455), (.30, .22, 1), .070, .026)], GEM, 'head', both=True, up=.66)
    B = lambda x, y: tuple(S((x, y, .40), (0, 0, 1)))
    back = [(B(0, -.015), (0, .36, 1), .255, .062), (B(0, -.165), (0, .02, 1), .075, .027), (B(0, .105), (0, .45, 1), .080, .030), (B(0, .165), (0, .55, 1), .052, .022)]
    shards(m, 'spire', back, GEM, 'spine2')
    shards(m, 'spire.L', [(B(.085, .000), (.55, .15, 1), .070, .026), (B(.080, .120), (.60, .45, 1), .075, .026)], GEM, 'spine2', both=True)
    shards(m, 'ruby.L', [(B(.060, -.105), (.30, .02, 1), .155, .040), (B(.104, -.085), (.60, -.1, 1), .078, .028), (B(.070, .068), (.44, .50, 1), .165, .041)], RED, 'spine2', both=True)
    E = lambda x, y, z, d: tuple(S((x, y, z), d))
    shards(m, 'stud.L', [(E(.12, -.195, .505, (1, 0, 0)), (1, -.1, .55), .066, .032), (E(.12, -.145, .455, (1, 0, 0)), (1, .15, .3), .060, .029), (E(.12, -.225, .430, (1, 0, 0)), (1, -.2, .05), .046, .023)],
           GEM, 'leg.fl', both=True, tip=.62)
    shards(m, 'thorn.L', [(E(.21, FY, .205, (.75, .66, 0)), (.55, .60, .85), .105, .027), (E(.21, FY, .118, (.75, .66, 0)), (.60, .62, .55), .085, .023)], RED, 'leg.fl', both=True, sides=4, tip=.72)
    T = lambda x, y, z, d: tuple(S((x, y, z), d, .16))
    shards(m, 'keel', [(T(0, .195, .38, (0, 0, 1)), (0, .55, 1), .056, .030)], RED, 'body', sides=4, tip=.75)
    shards(m, 'keel1', [(T(-.008, .300, .325, (0, 0, 1)), (0, .30, 1), .062, .028), (T(-.028, .405, .330, (0, -.15, 1)), (.05, -.05, 1), .058, .026),
                        (T(-.095, .515, .435, (.3, -1, .45)), (.25, -.75, .8), .050, .024)], RED, 'tail1', sides=4, tip=.75)
    paddle(m)
    clip_tweak(m, motions)
    return tex_dense(m, {'gill*': .72, 'fan': .7})
