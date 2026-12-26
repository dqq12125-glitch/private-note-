# 天空龙：站着的墨绿色大龙，肚子和喉咙浅绿，头上一对金角和一顶小金冠（前面一颗绿色宝石），
# 背后一对往后张成 V 字的蝙蝠翅膀（腕上金爪），脖子和尾巴背上一排青色尖刺，身上细细的金色弯纹，长尾巴往后甩、尾尖往上翘
from kit import *
from kit.bird import add_lr
from mons._fly43 import *
from mons._ride43 import ride_clips, key_at, steps, drop_slivers

SKIN, BELLY, BELLYS, INK, MEMB, MEMBL = '#345559', '#a5dbc8', '#79aea1', '#1b3438', '#4c7475', '#5f8d8b'
GOLD, GOLDD, SPIKE, GEM, EYE, DEEP = '#fdc95b', '#b9822f', '#5fa7a3', '#22a37c', '#f4c534', '#24403f'

# 尾巴中线：从屁股往后，再往右甩、尾尖往上翘
TAIL = [(0, .1, .24, .15), (.05, .25, .17, .12), (.17, .36, .14, .095), (.3, .41, .155, .072), (.41, .38, .23, .054),
        (.47, .32, .33, .04), (.49, .26, .43, .028)]
# 脖子背后的中线（只用来插刺）
NECK = [(0, .03, .56, .12), (0, -.01, .65, .085), (0, -.04, .73, .08), (0, -.05, .82, .1)]
# 肚皮和喉咙的浅色（一半，从下往上）
BEL = [(0, .1), (.1, .12), (.155, .19), (.165, .3), (.16, .42), (.13, .52), (.075, .6), (.06, .68), (.055, .735), (0, .75)]


# 前肢：肩、肘、腕、手尖
ARM = [(.15, -.05, .52), (.215, -.1, .445), (.185, -.19, .4), (.18, -.235, .35)]
WROOT = (.1, .1, .58)
ELBOW = (-.035, .22)        # 翅膀外节从这里起（翅膀片自己的坐标，实际长度）


def _on(c, r, n):
    """管子中心 c、半径 r，往 n 那边的表面点"""
    return tuple(np.asarray(c, float) + unit(n) * r)


def build():
    m = Mon('skydragon', gait='biped', energy=.9, heaviness=1.25, ear_soft=.4, tail_wag=.8, attack_style='wing', habit='look')
    t, nk = Path(TAIL), Path(NECK)
    m.bone('body', None, (0, .02, .18), (0, 0, .44))
    m.bone('spine2', 'body', (0, 0, .44), (0, -.03, .62))
    m.bone('head', 'spine2', (0, -.05, .7), (0, -.1, .97))          # 不另设脖子骨（省文件），脖子下半跟胸口、上半跟头
    m.bone('leg.L', None, (.13, .02, .28), (.14, -.03, 0), both=True)
    m.bone('wing.L', 'spine2', (.1, .1, .58), (.2, .16, .88), both=True)
    # 手臂每边一节（肩 → 腕）；翅膀外节从“肘”往外（新骨头只为补动作，静止姿势和原来一模一样）
    m.bone('arm.L', 'spine2', ARM[0], ARM[2], both=True)
    tails = t.chain(m, 'tail', .08, 1., 2, parent='body')            # 尾巴两节骨（省文件）

    c = Clay(k=.05)
    # 身子：桶形胸口 + 肚子，上面收出一截脖子
    c.ell((0, .03, .32), (.18, .17, .2), bone='body', name='torso')
    c.ell((0, -.05, .29), (.16, .14, .17), bone='body', k=.06, name='belly')
    c.ell((0, -.02, .5), (.185, .15, .135), bone='spine2', name='chest')
    c.tube([(0, -.01, .57), (0, -.045, .67), (0, -.075, .76)], r=[.1, .078, .072], bones=['spine2', 'head'], name='neck')
    # 头：圆脑壳 + 窄长一点的嘴 + 下巴 + 眉骨
    c.ell((0, -.08, .84), (.115, .115, .098), bone='head', name='skull')
    c.ell((0, -.215, .805), (.066, .14, .058), bone='head', k=.05, name='snout')
    c.ell((0, -.185, .757), (.062, .115, .033), bone='head', k=.035, name='jaw')
    c.ell((.052, -.168, .877), (.05, .042, .024), rot=(0, -18, 0), bone='head', k=.025, name='brow.L', both=True)
    # 腿：粗大腿 + 小腿 + 脚板
    c.ell((.13, .02, .22), (.1, .12, .13), bone='leg.L', k=.05, both=True, name='thigh.L')
    c.tube([(.14, .0, .15), (.145, -.03, .05)], r=[.075, .065], bone='leg.L', k=.04, both=True, name='shin.L')
    c.ell((.145, -.08, .035), (.08, .11, .038), bone='leg.L', k=.03, both=True, name='foot.L')

    # 背刺 + 脚爪：单独一块（青色，棱硬一点）
    sp = Clay(k=.01)
    fan_spikes(sp, nk, [.2, .45, .7, .9], [.075, .085, .08, .065], up=(0, 1, .15), lean=-.3, thick=.045,
               bones=['spine2', 'spine2', 'head', 'head'], name='nspike')
    tf = [.14, .25, .36, .47, .58, .69, .8, .9]
    fan_spikes(sp, t, tf, [.075, .085, .085, .08, .075, .07, .062, .052],
               up=[(0, (0, 0, 1)), (.5, (0, .3, 1)), (.78, (.6, .3, .6)), (1, (1, -.3, .2))], lean=.4, thick=.05, sink=.3,
               bones=[tails[0] if f < .55 else tails[1] for f in tf], name='tspike')
    for i in (-1, 0, 1):                                            # 每只脚三个尖尖的青色爪
        a = np.array([.145 + i * .04, -.165 + abs(i) * .022, .032])
        sp.cone(tuple(a), tuple(a + (i * .014, -.045, -.022)), .02, .0, round=.004, bone='leg.L', both=True, name=f'toe{i + 1}')

    head = [c.prim_id(n) for n in ('skull', 'snout', 'jaw', 'brow.L', 'brow.R')]
    front = [c.prim_id(n) for n in ('torso', 'belly', 'chest', 'neck', 'jaw')]
    side = [c.prim_id(n) for n in ('torso', 'chest', 'neck', 'thigh.L', 'thigh.R')]
    # 金色弯纹：两头尖、中间粗一点，从背后绕到身侧往前下斜（身侧四道、脖子两道、大腿三道）
    marks = []
    for z0, a in ((.5, .9), (.4, 1.), (.3, .85)):
        cz = (0, .02, z0)
        marks.append(surf_line(c, cz, [(.08, .17, z0 + .04, .002), (.15, .11, z0 + .02, .008 * a), (.19, .04, z0 - .01, .009 * a),
                                       (.2, -.02, z0 - .045, .002)]))
    for z0 in (.63,):
        marks.append(surf_line(c, (0, -.03, z0), [(.04, .07, z0 + .02, .002), (.08, .03, z0, .008), (.095, -.02, z0 - .03, .002)]))
    for z0 in (.27, .18):
        marks.append(surf_line(c, (.12, .03, z0), [(.17, .1, z0 + .03, .002), (.22, .04, z0 + .01, .009), (.23, -.03, z0 - .02, .007),
                                                   (.21, -.08, z0 - .04, .002)]))
    skin = Skin(SKIN,
                patch(BELLY, shape='front', c=(0, 0, 0), poly=smooth_poly(BEL, sym=True), back_cut=.15, prim=front),
                patch(BELLYS, shape='ell', c=(0, -.08, .1), r=(.2, .2, .1), alpha=.8, prim=front),         # 肚子底下暗一点
                patch(BELLY, shape='ell', c=(0, -.22, .752), r=(.075, .17, .036), prim=head),               # 浅色下巴
                patch(BELLY, shape='ell', c=(.07, -.17, .785), r=(.03, .065, .03), rot=(25, 0, -15), prim=head),
                patch(BELLY, shape='ell', c=(-.07, -.17, .785), r=(.03, .065, .03), rot=(25, 0, 15), prim=head),  # 嘴角往上到眼睛底下
                tiger_stripes(GOLD, marks, prim=side),
                shade=.15)                                                                 # 烤进去的明暗少一点（贴图更省）
    body = m.add(c.build('body', skin, tris=1500, face=False))
    # 尾巴单独一块（身子就左右对称，两只眼睛做得一样大）：背上金色横纹、底下浅一点
    tc = Clay(k=.05)
    t.tube(tc, bones=t.split([(0, 'body'), (.1, tails[0]), (.55, tails[1])], 40), n=24, name='tail', k=.05)
    ts = Skin(SKIN,
              tube_belly(BELLYS, t, [(0, (0, 0, -1)), (.6, (0, 0, -1)), (1, (-1, 0, 0))], width=55, f0=.12),
              tube_bands(GOLD, t, [.2, .31, .42, .53, .64, .75], [(0, (0, 0, 1)), (.5, (0, .3, 1)), (.78, (.6, .3, .6)), (1, (1, -.3, .2))],
                         w=.013, reach=75, power=1.6, slant=.015),
              shade=.25)
    m.add(melt(tc.build('tail', ts, tris=300, face=False, sym=False), body, .05, .25))
    spp = sp.build('spikes', Skin(SPIKE), tris=150, face=False, sym=False)
    drop_slivers(spp)                                               # 尾尖那根刺上有一片零面积的小碎面，并掉（看不见，但检查会算它法线反了）
    m.add(spp)

    # 金角：单独一块（不往脑壳上渗金色），根粗、先往外再往上往后弯，上面两道深一点的环
    hc = Clay(k=.012)
    hps = []
    for sd in (1, -1):
        hp = Path([(sd * .062, -.035, .885, .044), (sd * .108, -.025, .94, .034), (sd * .135, -.0, .995, .024),
                   (sd * .14, .04, 1.045, .015), (sd * .125, .08, 1.075, .006)])
        hp.tube(hc, bone='head', n=14, name=f'horn{"L" if sd > 0 else "R"}')
        hps.append(hp)
    hs = Skin(GOLD, *[tube_bands(GOLDD, hp, [.42, .6], [(0, (0, 0, 1)), (1, (0, 1, 0))], w=.011, reach=180, power=1.)
                      for hp in hps], shade=.3)
    m.add(hc.build('horns', hs, tris=120, face=False, sym=False))

    # 小手：弯着胳膊放在肚子前面，手上三个青色小爪（不另设手骨，跟着胸口动，省文件）
    arm = list(ARM[:3])

    def hand(cl):
        cl.ell((.18, -.205, .395), (.045, .04, .04), bone='spine2', name='hand')
        for i in (-1, 0, 1):
            a = np.array([.18 + i * .021, -.235, .38])
            cl.cone(tuple(a), tuple(a + (i * .01, -.022, -.045)), .015, .002, round=.003, bone='spine2', name=f'hc{i + 1}')
    am = [_on(((arm[0][0] + arm[1][0]) * .5, (arm[0][1] + arm[1][1]) * .5, (arm[0][2] + arm[1][2]) * .5 + dz), .056, (1, .25, .25))
          for dz in (-.02, .02)]
    astr = [[_on(arm[1], .052, (1, .6, .5)) + (.002,), am[0] + (.009,), _on(arm[0], .058, (1, -.2, -.6)) + (.002,)],
            [_on(arm[1], .052, (1, -.3, .8)) + (.002,), am[1] + (.009,), _on(arm[0], .058, (1, -.5, .3)) + (.002,)]]
    fa = limb(body, arm, r=[.062, .056, .048], bone='spine2', tris=110, more=hand, name='forearm.L',
              skin=Skin(SKIN, prim_color([2, 3, 4], SPIKE), tiger_stripes(GOLD, astr, both=False, prim=[0])))
    arm_weights(fa)
    add_lr(m, fa)

    # 翅膀：从背上往上往外张开、往后掠成 V，膜往前兜一点；腕上一只金爪，三根粗一点的指骨，下沿一弯一弯
    wrist, t1, t2, t3, join = (.02, .35), (.33, .03), (.26, -.055), (.135, -.087), (.05, -.1)
    out = [(-.035, -.02), (-.045, .1), (-.025, .24), (wrist[0], wrist[1], 1), (.1, .3), (.2, .2), (t1[0], t1[1], 1)]
    out += scallop(t1, t2, 1, .03) + [(t2[0], t2[1], 1)] + scallop(t2, t3, 1, .03) + [(t3[0], t3[1], 1)] + scallop(t3, join, 1, .022)
    out += [(join[0], join[1], 1), (-.01, -.07)]
    w = Puff(out, at=(.1, .12, .62), dir=unit((.68, .36, .7)), face=(.54, -.84, .12), thick=.03, rim=.009, size=1.42, cup=.05, bend=-8)
    ws = Skin(MEMB, w.fill(MEMBL, [(.05, .05), (.1, .22), (.2, .16), (.25, .0), (.15, -.04)], alpha=.5),
              *[w.line(DEEP, [wrist, ((wrist[0] + q[0]) * .5 + .01, (wrist[1] + q[1]) * .5), q], .012) for q in (t1, t2, t3)],
              w.line(DEEP, [(-.04, -.02), (-.045, .1), (-.025, .24), wrist, (.1, .3), (.2, .2), t1], .016, taper=False),
              w.edge(INK, .007, alpha=.75))
    wp = w.part('wing.L', ws, bone='wing.L', tris=180)
    m.bone('wing.L', 'spine2', WROOT, (.2, .16, .88), both=True)     # 骨头照原来的摆，原有动作才一点不变
    m.bone('wing.tipL', 'wing.L', w.at(*ELBOW), w.at(0, .46))
    m.bone('wing.tipR', 'wing.R', mirx(w.at(*ELBOW)), mirx(w.at(0, .46)))
    wing_weights(w, wp)
    add_lr(m, wp)
    a = Clay(k=.01)
    a.tube([w.at(-.03, -.02), w.at(-.04, .12), w.at(-.02, .26), w.at(*wrist)], r=[.036, .032, .027, .024], bone='wing.L', name='arm')
    a.cone(w.at(wrist[0], wrist[1] - .01), w.at(wrist[0] - .03, wrist[1] + .1), .027, .0, round=.004, bone='wing.L', name='claw')
    wb = a.build('wingbone.L', Skin(SKIN, prim_color(a.prim_id('claw'), GOLD)), tris=80, voxel=.006, face=False, sym=False)
    wing_weights(w, wb)
    add_lr(m, wb)

    # 小金冠 + 前面一颗绿色宝石
    m.add(crown_spikes((0, -.05, .915), dir=(0, .1, 1), r=.052, band=.022, spike=.05, n=5, low=.5, flare=1.15, th=.012))
    m.add(point_gem((0, -.1, .935), (0, -1, .35), .035, col=GEM, hi='#7fe3bf', lo='#0f6b52', sides=6, top=.4, bone='head', name='crowngem'))

    # 脸：黄眼睛、凶眉毛、嘴线、一颗尖牙、鼻孔
    face(m, body, style='fierce', at=(0, -.205, .848), size=(.07, .056), gap=.064, iris=EYE, pupil=INK, rim=INK,
         mouth=None, nose=None, cheek=None, brow=None, skin_col=SKIN)
    m.add(face_draw(body, (0, -.345, .772), [
        ('line', [(-.072, .03), (-.048, .007), (0, -.002), (.048, .007), (.072, .03)], .007, INK),
        ('fill', [(.026, .004), (.042, .005), (.034, -.022)], '#ffffff'),
        ('line', [(.026, .004), (.034, -.022), (.042, .005)], .004, INK),
        ('oval', (-.02, .05, .009, .006), INK), ('oval', (.02, .05, .009, .006), INK)]))
    moves(m, Wing(np.array(WROOT), w.at(0, .46), np.asarray(w.at(.3, 0)) - w.at(0, 0)))
    return m


def arm_weights(p):
    """前肢：贴着肩膀那一圈跟胸口，往外全跟手臂骨"""
    a, b, c = (np.asarray(q, float) for q in ARM[:3])
    V = np.asarray(p.v, float)

    def seg(u, v):
        d = v - u
        L = np.linalg.norm(d)
        k = np.clip((V - u) @ d / (L * L), 0, 1)
        return np.linalg.norm(V - (u + k[:, None] * d), axis=1), k * L, L
    d1, s1, L1 = seg(a, b)
    d2, s2, _ = seg(b, c)
    body = 1 - smoothstep(.0, .075, np.where(d1 < d2, s1, L1 + s2))
    p.w = {'spine2': body.astype(np.float32), 'arm.L': (1 - body).astype(np.float32)}


def wing_weights(w, p):
    """翅膀分两节：肘以外（臂梢、腕爪、最外两根指骨）跟外节"""
    x, y, _ = w.local(p.v)
    f = smoothstep(-.05, .06, (np.asarray(x) - ELBOW[0]) * .7 + (np.asarray(y) - ELBOW[1]) * .7)
    p.w = {'wing.L': (1 - f).astype(np.float32), 'wing.tipL': f.astype(np.float32)}


def moves(m, W):
    """飞、滑翔、四脚跑、游、蹲下让人上背、收翅、背着人站"""
    HIP = np.array([0, .02, .28])          # 身子绕两条腿的胯往前放平，腿不脱节
    B = np.array([0, .02, .18])            # 身子骨头的根
    TAU, T0 = 2 * math.pi, .3          # T0 起步错开一点：正弦过零点前后几帧不落在一条直线上，各骨头的关键帧才一样多、共用一份时间

    def lean(P, deg, extra=(0, 0, 0)):
        P('body', R(X, deg), loc=pitched(B, HIP, deg) - B + extra)

    def open_wings(P, pitch, up, bend, back=-13, fold=-58):
        for s, k in ((1, 'L'), (-1, 'R')):
            P('wing.' + k, W.aim(s, (1, .06, 0), (-.06, 1, 0)), sweep(s, back), raise_(s, up), R(X, -pitch))
            P('wing.tip' + k, W.fold(s, fold), W.bend(s, bend))

    def side_wings(P, pitch, d, c, fold=0, sway=0, out=0):
        for s, k in ((1, 'L'), (-1, 'R')):
            P('wing.' + k, W.aim(s, d, c), raise_(s, sway), sweep(s, -out), R(X, -pitch))
            P('wing.tip' + k, W.fold(s, fold))

    FD, FC = (.34, .94, .02), (.72, -.24, -.65)          # 收翅：臂骨顺着身侧朝后，翼膜像斗篷往外下方垂

    WP = TH = 64     # 身子放平的角度，飞、滑翔、游、背人都用它：不动的姿势几个动作共用一份数据，省体积
    HEAD = -TH * .85

    # 点头、甩尾巴：飞、滑翔、背着人站用同一套，数据只存一份
    def nod(P, t):
        P('head', R(X, HEAD + 2.5 * math.sin(t - .5)))

    def sway(P, t):
        P('tail1', R(X, -TH * .86), R(Z, 8 * math.sin(t - 1)))

    def air(flap):
        def fn(P, u):
            t = TAU * u + T0
            th = TH
            P('root', loc=(0, .15, .26 + (.030 if flap else .012) * math.cos(t - T0)))
            lean(P, th)
            nod(P, t)
            if flap:
                P('tail1', R(X, -th * .82 + 7 * math.sin(t - 1)))
            else:
                sway(P, t)
            open_wings(P, th, (10 + 34 * math.sin(t)) if flap else 11,
                       20 * math.sin(t - .9) if flap else 8 + 7 * math.sin(t - .9))
            for s, k in ((1, 'L'), (-1, 'R')):
                P('leg.' + k, R(X, 58))
        return fn

    def run(P, u):
        t = TAU * u
        th = 76 + 5 * math.sin(t + .6)
        P('root', loc=(0, .15, .045 + .045 * math.sin(t * .5) ** 2))
        lean(P, th)
        P('head', R(X, -th * .84))
        P('tail1', R(X, -52 + 5 * math.sin(t - 1)))
        side_wings(P, WP, FD, FC, fold=-48)
        for s, k in ((1, 'L'), (-1, 'R')):
            a = t + (0 if s > 0 else .7)
            phi = 30 * math.sin(a + 2.5)                       # 前肢往前伸的角度
            # 手臂短：整条往地面挪一点（肩上的顶点跟着身子，等于把胳膊拉长），手掌才够得着地
            down = .05 * np.array((0, -math.sin(math.radians(76)), -math.cos(math.radians(76))))   # 固定值，省关键帧
            P('arm.' + k, R(X, 47 - th - phi), R(Y, -s * 4), loc=down)
            P('leg.' + k, R(X, 30 * math.sin(a) + 6))

    def swim(P, u):
        t = TAU * u + T0
        th = TH
        P('root', loc=(0, .16, .10 + .012 * math.sin(2 * t)))
        lean(P, th)
        P('head', R(X, HEAD))
        P('tail1', R(X, -th * .92), R(Z, 16 * math.sin(t)))
        side_wings(P, WP, FD, FC, fold=-48)
        for s, k in ((1, 'L'), (-1, 'R')):
            a = t + (0 if s > 0 else math.pi)
            P('arm.' + k, R(X, 47 - th - 16 - 34 * math.sin(a)), R(Y, -s * 10))
            P('leg.' + k, R(X, 56 + 16 * math.sin(a + math.pi)), R(Y, -s * 6))

    def carry(P, u):
        t = TAU * u + T0
        lean(P, TH, (0, .07, 0))
        nod(P, t)
        sway(P, t)
        side_wings(P, WP, FD, FC, fold=-48)

    def kneel(P, u):
        q = ss(u / .9)
        sq = 1 - .42 * q
        drop = .27 * (1 - sq)
        th = 30 * q
        lean(P, th, (0, .03 * q, -drop))
        # 头不抵消身子的前倾：跟着低下去，像行礼（也省一条通道）
        for s, k in ((1, 'L'), (-1, 'R')):
            P('leg.' + k, loc=(s * .012 * q, -.02 * q, -drop), scale=(1 + .1 * q, sq, 1 + .1 * q))
            P('wing.' + k, *blend(W.aim(s, FD, FC), q), raise_(s, -17 * q), R(X, -th * q))
            # 外节不张开（张开会插进甩在身侧的尾巴里），少两条通道，翅膀也收得窄些

    def tuck(P, u):
        # 收好的翅膀：腕爪高高地在肩膀后上方，指骨收拢朝后下垂，两片竖着贴在背两侧（半宽 0.2，比张着窄一半）
        side_wings(P, 0, (.16, .62, .77), (.10, .74, -.62), fold=18)

    def fix(cw):
        still(cw, ('wing.tipL', 'wing.tipR'))
        if cw.name != 'run':               # 手臂是新骨头：原有动作里跟着胸口，和原来一模一样
            still(cw, ('arm.L', 'arm.R'))
        if cw.name == 'run':               # 原来是两脚跑，换成四脚着地跑（长度不变）
            for b in list(cw._data):
                if not (b.startswith('lid.') or b.startswith('prop.')):
                    cw._data.pop(b)
            for f in range(1, cw.span + 2):
                run(Pose(cw, f), (f - 1) / cw.span)
            key_at(cw, steps(cw.span, 8))

    # 关键帧：循环的都匀着十段（同一串时间几条动作共用），蹲下按快慢取八帧
    K = steps(30, 10)
    return ride_clips(m, {'fly': (30, True, K, air(True)), 'glide': (30, True, K, air(False)), 'swim': (30, True, K, swim),
                          'carry': (30, True, K, carry), 'kneel': (24, False, [1, 5, 9, 13, 17, 20, 23, 25], kneel),
                          'tuck': (30, True, [1, 31], tuck)}, fix=fix)


def blend(rot, q):
    """转动只做 q 那么多"""
    return (rot[0], rot[1] * q),
