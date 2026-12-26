# 丝丝虫：圆脑袋、白面罩、两根软触角；肚皮前面贴着四只小胳膊，背上两道月牙，屁股后面只露一小截圆尖
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mon62 import *

SILK, SHADE, WHITE, NUT, LINE, INK = '#edebed', '#d3c3b9', '#fcfdff', '#a98173', '#6b3a2b', '#50291c'
HY = -.120                                           # 脑袋中心的 y


def poses(cw):
    n = cw.span
    if cw.name != 'faint':
        # 给两帧间的脚掌旋转留出余量
        v = cw.info.local_vec('root', (0, 0, .004 if cw.name in ('walk', 'run', 'attack') else .002))
        for f in range(1, n+2):
            r = cw._slot('root', f); r['l'] = tuple(np.asarray(r['l'])+v)
    for f in range(1, n+2):
        u = (f-1)/n
        if cw.name in ('walk', 'run'):
            # 挪动时尾节往肚子下面收，然后舒展开
            add_turn(cw, 'tail1', f, (1, 0, 0), 12*np.cos(u*2*np.pi))
        if cw.name == 'idle':
            add_turn(cw, 'head', f, (0, 0, 1), 24*np.sin(2*np.pi*u))
        a = np.sin(np.pi*u)**2
        for b, s in [('arm.L', 1), ('arm.R', -1)]:
            if cw.name in ('happy', 'cast'):
                cw.set(f, b, rot=[((1, 0, 0), -.62*a), ((0, 0, 1), s*.55*a)])
            if cw.name == 'attack':
                add_turn(cw, b, f, (1, 0, 0), -30*a)
    if cw.name != 'faint':
        keep_up(cw, watch=('tail1',), floor=.012)
    beat(cw, {'idle': 6, 'cast': 3})


def build():
    m = Mon('silkling', gait='quad', energy=.76, habit='ear_flick', ear_soft=1.05, attack_style='lunge', plant=True, tail_wag=.58)
    m.bone('body', None, (0, .139, .247), (0, -.103, .408))
    m.bone('head', 'body', (0, -.103, .408), (0, -.159, .829))
    m.bone('arm.L', 'body', (.165, -.12, .385), (.125, -.215, .265), both=True)
    m.bone('tail1', 'body', (0, .20, .235), (0, .375, .30))
    c = Clay(k=.032)
    # 肚子到腰一段圆，背从头后面 0.49 高斜着下来，尾巴只露一小截圆尖
    c.ell((0, .030, .290), (.244, .268, .206), bone='body', name='belly')
    c.ell((0, -.045, .375), (.205, .190, .150), bone='body', name='chest')
    c.tube([(0, .17, .255), (0, .265, .248), (0, .335, .272), (0, .372, .305)], r=[.150, .104, .056, .020], bones=['body', 'tail1'], name='tail', k=.03)
    c.ell((0, HY, .624), (.238, .214, .214), bone='head', name='head')
    c.ell((0, -.142, .540), (.250, .212, .126), bone='head', name='chin', k=.04)
    c.ell((0, -.312, .543), (.118, .084, .068), bone='head', name='muzzle', k=.030)
    H = [c.prim_id(n) for n in ('head', 'chin', 'muzzle')]
    S = lambda p, d, far=2.5: c.surface(p, d, reach=far)[0]
    # 背上两道月牙：中间宽、两头收尖，跨过脊线
    moons = []
    for y0, z0, slip, reach, w in [(.135, .300, .135, 92, .030), (.238, .275, .125, 86, .029)]:
        th = np.radians(np.linspace(-reach, reach, 11))
        moons.append(([S((0, y0-slip*(t/th[-1])**2, z0), (np.sin(t), 0, np.cos(t))) for t in th], [0, w*.5, w*.8, w*.95, w, w, w, w*.95, w*.8, w*.5, 0]))
    # 头顶一道从脑袋上往前收成尖；两边脸后面各一道，尖朝前、越往后越宽
    top = [S((0, HY, .60), (0, y, z)) for y, z in [(.22, 1), (.05, 1), (-.12, 1), (-.34, 1), (-.62, 1), (-1.02, .72)]]
    wedge = [S((0, HY, z), (np.sin(np.radians(a)), -np.cos(np.radians(a)), 0)) for a, z in [(78, .556), (86, .565), (95, .575), (105, .587), (114, .598), (119, .604)]]      # 停在脸侧面：再往后绕，从背后看就像多了两只眼睛
    # 两对小胳膊贴在白肚皮两边：竖着一颗小圆豆是上臂，斜着一颗是前臂，末端一小截圆头的栗色爪
    F = lambda x, z, out: (lambda q: q[0]+q[1]*out)(c.surface((x*.25, .03, z), (x*.75, -.36+abs(x)*.9, 0)))
    hands = []
    for P in ([(.170, .392), (.176, .300), (.180, .338), (.128, .282), (.142, .292), (.112, .256)],
              [(.196, .300), (.200, .208), (.198, .246), (.136, .188), (.152, .198), (.118, .164)]):
        hands.append(([F(x, z, w) for (x, z), w in zip(P, [.016, .026, .038, .043, .045, .045])], c.surface((0, .03, P[2][1]), (P[2][0], -.28, 0))[1]))
    core = [c.prim_id(n) for n in ('belly', 'chest', 'tail')]
    skin = Skin(SILK, gradient(SHADE, axis=(0, 0, -1), lo=-.20, hi=-.09, alpha=.75),
                claws(NUT, moons, both=False, soft=.0035, prim=core),
                patch(WHITE, c=(0, -.235, .285), r=(.160, .19, .145), prim=core),
                claws(NUT, [(top, [0, .028, .046, .046, .032, 0])], both=False, soft=.0035, prim=H),
                claws(NUT, [(wedge, [0, .011, .023, .036, .044, .036])], soft=.0035, prim=H),
                touch_line(LINE, [(hands[1][0][0], hands[1][0][1], .034), (hands[1][0][2], hands[1][0][3], .032)]),
                around(WHITE, [(47, .628, 38, .112, 2.2), (0, .522, 96, .084, 2.8)], cy=HY, prim=H),
                claws(LINE, [([S((0, .292, .250), (np.sin(t), .10, np.cos(t))) for t in np.radians(np.linspace(-52, 52, 9))], [0, .004, .005, .0055, .005, .004, 0])], both=False, soft=.002, prim=core))
    body = m.add(c.build('body', skin, tris=1900, face=False, voxel=.009))
    face(m, body, style='bead', at=(0, -.343, .612), gap=.138, size=(.079, .106), iris='#663527', pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=WHITE,
         blink=False, hit=False)
    lids(m, body, (0, -.343, .612), (.079, .106), .138, skin_col=WHITE, line_col=INK)
    tuck(m)
    m.add(face_draw(body, (0, -.40, .537), [
        ('line', [(-.061, .004), (-.034, -.014), (.002, -.021), (.035, -.014), (.061, .008)], .011, INK),
        ('line', [(-.071, -.005), (-.061, .004), (-.05, .010)], .01, INK)], offset=.0042))
    # 弯梗顶端横向鼓起，触角根部埋进头顶
    m.bone('ear.L', 'head', (.084, -.170, .790), (.155, -.225, .955), both=True)
    pts = [(.080, -.170, .770), (.090, -.178, .845), (.118, -.195, .916), (.160, -.222, .954), (.220, -.252, .957), (.272, -.272, .934)]
    m.add(_wrap_part('feel.L', *_tube_mesh(pts, [.019, .021, .026, .037, .046, .030], segs=8, samples=12, round_cap=.8), Skin(NUT), bone='ear.L'), both=True)
    for j, (b, (q, n)) in enumerate(zip(('arm.L', 'body'), hands)):
        up = Skin(SILK, touch_line(LINE, [(q[2], q[3], .032)], both=False))
        m.add(bean(f'upper{j}.L', q[0], q[1], .034, up, b, segs=10, rows=5, nrm=n, flat=.9, fat=.25), both=True)
        m.add(bean(f'fore{j}.L', q[2], q[3], .032, Skin(SILK), b, segs=10, rows=6, nrm=n, flat=.9, fat=.35), both=True)
        m.add(bean(f'claw{j}.L', q[4], q[5], .024, Skin(NUT), b, segs=8, rows=5, nrm=n, flat=.95, fat=.2, tip=.75), both=True)
    # 四条腿是圆圆的长豆子，中间一道线，下半截深一点；同一边的两条挨得近
    for name, x, y, lean in [('leg.fl', .186, .000, .006), ('leg.bl', .220, .160, .026)]:
        m.bone(name, None, (x-.02, y, .165), (x, y+lean, 0), both=True)
        m.add(bean('foot.'+name[-2:], (x-.018, y, .205), (x, y+lean, .004), .045,
                   Skin(SILK, gradient('#d9c4b8', axis=(0, 0, -1), lo=-.100, hi=-.088), band_layer(LINE, (0, 0, 1), [(.092, .100)])), name, segs=9, rows=8, nrm=(0, -1, 0), fat=.25), both=True)
    clip_tweak(m, poses)
    return tex_dense(m, {'upper*': .7, 'fore*': .7, 'claw*': .5, 'foot*': .78, 'feel*': .61})
