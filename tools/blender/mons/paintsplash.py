# 泼彩怪：颜料滴长大了——直着站的紫色小龙样子，头上两只金黄的大盘角，系一条天蓝领巾，
# 身后一条卷成圈的长尾巴（底下是淡紫肚皮色），脸、肚皮和黄点跟颜料滴是一家
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons.paintdrop import PUR, PUR_D, WHITE, SHADE, YEL, NAVY, EYE_HI, EYE_LO, paint_spots, splash_motion, math
from kit.parts import _sweep_rings
from mons._mon46 import follow_tri

GOLD, GOLD_D, GOLD_HI = '#fccb4a', '#c98a2a', '#ffe593'
CYAN, CYAN_D, CYAN_HI = '#3bbfe0', '#1f8fb8', '#7ad8ee'
MASK = [(0, .475), (.11, .485), (.192, .528), (.226, .590), (.206, .638), (.163, .662, 1), (.166, .706), (.143, .748), (.096, .764),
        (.054, .738), (.048, .668, 1), (0, .682)]
BELLY = [(0, .088), (.095, .108), (.172, .175), (.188, .27), (.176, .35), (.135, .43), (.10, .50), (0, .52)]
BELLY_W = [(0, .150), (.09, .165), (.158, .22), (.174, .29), (.162, .36), (.124, .43), (.09, .50), (0, .52)]
# 角：盘面中心、朝外的方向（往后撇一点）、朝外前方的法向
HORN_C = np.array((.222, -.085, .835))
HORN_E = np.array((math.cos(math.radians(24)), math.sin(math.radians(24)), 0.))
HORN_N = np.array((math.sin(math.radians(24)), -math.cos(math.radians(24)), 0.))
HORN_A = np.array([-46, -18, 6, 27, 48, 70, 92, 114, 137, 161, 187, 215, 246, 281, 322, 370, 430, 500], float)


def horn_ring(a):
    """盘到第 a 度：这一圈管子的中心、往外的方向、粗细（越盘越细，里圈挨着外圈）"""
    th = np.radians(166 - np.asarray(a, float))
    R = .190 * np.exp(-.203 * np.radians(a))
    rad = np.cos(th)[..., None] * HORN_E + np.sin(th)[..., None] * np.array((0, 0, 1.))
    r = R * (.37 + .13 * smoothstep(250, 400, np.asarray(a, float)))       # 最里面一圈粗到盘心，中间不留洞
    return HORN_C + rad * (R - r)[..., None] + HORN_N * (.010 + .040 * smoothstep(120, 480, np.asarray(a, float)) - .085 * smoothstep(40, -60, np.asarray(a, float)))[..., None], rad, r


def horn_paint(ctx, cur):
    """角上的纹：一道道横纹绕着管子一整圈，盘圈之间的沟深一点，外圈朝前有一道亮光"""
    a = HORN_A[0] + ctx.uv[:, 0] * (HORN_A[-1] - HORN_A[0])
    c, rad, r = horn_ring(a)
    q = ctx.pos - c
    n = (q * HORN_N).sum(1)
    psi = np.abs(np.arctan2(n, (q * rad).sum(1)))
    def lay(col, t):
        cur[:] = cur * (1 - t[:, None]) + rgb(col) * t[:, None]
    lay('#e9ad38', smoothstep(300, 420, a) * .8)
    lay(GOLD_D, smoothstep(1.75, 2.55, psi) * .85)
    lay('#9c6420', smoothstep(2.60, 2.85, psi) * .9)
    lay(GOLD_HI, aa_mask(np.hypot((a - 40) / 24, (psi - .72) / .34) - 1, .12) * .9)
    lay(GOLD_HI, aa_mask(np.hypot((a - 84) / 9, (psi - .72) / .26) - 1, .16) * .8)
    for k in (14, 60, 106, 152, 204, 262):
        lay('#b97b25', aa_mask(np.abs(np.radians(a - k - 10 * np.cos(psi))) * r * 2.1 - .0050, .0026))
    return cur


def horn(m):
    # 金盘角：从额头两边长出来，往上往外盘一圈半，盘心在外侧偏低，角根和盘圈之间有一个缺口
    c, rad, r = horn_ring(HORN_A)
    K = 8
    t = np.arange(K) * 2 * np.pi / K
    rings = [[ci + ri * (np.cos(x) * di + 1.12 * np.sin(x) * HORN_N) for x in t] for ci, di, ri in zip(c, rad, r)]
    u = (HORN_A - HORN_A[0]) / (HORN_A[-1] - HORN_A[0])
    m.add(_wrap_part('horn.L', *_sweep_rings(rings, u_vals=u), Skin(GOLD, horn_paint), bone='head'), both=True)
    # 盘心：一颗扁圆的小盖子把最里圈堵实，面上画一道卷纹
    up = np.array((0, 0, 1.))
    ang = np.arange(9) * 2 * np.pi / 9
    dome = [[HORN_C + HORN_N * h + q * (np.cos(x) * HORN_E + np.sin(x) * up) for x in ang]
            for h, q in ((.030, .038), (.052, .037), (.066, .020))]

    def curl(ctx, cur):
        q = ctx.pos - HORN_C
        x, z = q @ HORN_E, q[:, 2]
        d, th = np.hypot(x, z), np.degrees(np.arctan2(z, x))
        k = np.full(len(d), 9.)
        for turn in (0, 360):
            t = (150 - th) % 360 + turn                      # 顺着角的卷向往里走一圈半
            k = np.minimum(k, np.where(t < 520, np.abs(d - (.0385 - .0315 * t / 520)), 9.))
        t = aa_mask(k - .0030, .0022)[:, None]
        return cur * (1 - t) + rgb('#a86c20') * t
    m.add(_wrap_part('hornc.L', *_sweep_rings(dome), Skin('#f6bf42', curl), bone='head'), both=True)


BIB_X, BIB_TIP = .158, .366


def bib_low(x, z0):
    """领巾下沿：胸前是一个尖朝下的三角，两边收成窄窄一圈"""
    return np.minimum(z0, BIB_TIP + np.abs(np.asarray(x) + .006) / BIB_X * (.448 - BIB_TIP))


def scarf(m, body, c):
    # 一整块布：上沿压在下巴底下，胸前垂成三角，两边和后颈收窄；里外两沿都埋进皮里，看不到缝
    az = np.radians([0, 13, 27, 42, 58, 76, 98, 122, 150, 180, 210, 238, 262, 284, 302, 318, 333, 347])
    d = np.stack([np.sin(az), -np.cos(az), np.zeros_like(az)], 1)
    back = np.sin(az / 2) ** 2
    top = .474 + .030 * back
    def on(z, off):
        q, _, _ = c.surface(np.column_stack([np.zeros_like(az), np.full_like(az, -.03), z]), d)
        return np.asarray(q, float) + d * np.reshape(off, (-1, 1))
    low = .448 + .020 * back
    for _ in range(4):
        front = np.cos(az) > .2
        low = np.where(front, bib_low(on(low, 0)[:, 0], .448 + .020 * back), low)
    w = top - low
    fold = .0035 * np.cos(az * 5)
    cols = [on(top - .004, np.full_like(az, -.016)), on(top, np.full_like(az, .012)), on(top - w * .34, .017 + fold),
            on(top - w * .70, .015 - fold * .6), on(low, np.full_like(az, .009)), on(low + .004, np.full_like(az, -.014))]
    rings = np.stack(cols, 1)

    def shade(ctx, cur):
        x, y, z = ctx.pos.T
        t = aa_mask(z - bib_low(x, 9.) - .019, .002) * (y < -.05)
        for s in (1, -1):
            for (x0, z0), (x1, z1) in (((.140, .462), (.088, .437)), ((.110, .468), (.050, .455))):
                e = np.array((x1 - x0, z1 - z0))
                q = np.stack([s * x - x0, z - z0], 1)
                k = np.clip(q @ e / (e @ e), 0, 1)
                dd = np.linalg.norm(q - k[:, None] * e, axis=1)
                t = np.maximum(t, aa_mask(dd - .0046 * (1 - .7 * k), .0018) * (y < -.05))
        t = np.maximum(t, .55 * smoothstep(.462, .452, z) * (y > -.02))
        return cur * (1 - t[:, None]) + rgb('#1b86b0') * t[:, None]
    ring = _wrap_part('scarf', *_sweep_rings(rings, closed_u=True), Skin(CYAN, shade), bone='head')
    ring.line = .3                                                # 贴身的布描边细一点，线不会离开布边飘在皮上
    m.add(follow_tri(ring, body))
    # 结在左边肩头，两片小布角往外飘
    p, n_ = c.surface((0, -.03, .482), (.96, -.27, 0))
    p = np.asarray(p, float)
    kn = Clay(k=.012)
    kn.ell(tuple(p + (.018, -.008, 0)), (.040, .036, .034), bone='head', name='knot')
    m.add(follow_tri(kn.build('knot', Skin(CYAN, gradient(CYAN_D, axis=(0, 0, -1), lo=-.474, hi=-.462)), tris=62,
                              voxel=.006, face=False), body))
    for nm, d, ln, wd in (('flap.up', (1, .42, .50), .125, .042), ('flap.dn', (1, .38, -.20), .118, .040)):
        f = Puff([(-.012, 0), (-wd, ln * .55), (-wd * .5, ln * .82), (0, ln, 1), (wd * .75, ln * .66), (wd * .62, ln * .4),
                  (.012, 0)], at=tuple(p + (.028, -.012, 0)), dir=d, face=(.15, -1, 0), thick=.022, rim=.006)
        part = f.part(nm, Skin(CYAN if nm == 'flap.dn' else '#2ca6cb', f.line(CYAN_D, [(0, .01), (0, ln * .62)], .006)), bone='body', tris=64)
        part = follow_tri(part, body)
        # 布角整片跟结走（按结所在处的权重），免得尖端抄到手臂、头上去
        k0 = int(((part.v - (p + (.028, -.012, 0))) ** 2).sum(1).argmin())
        part.w = {b: np.full(len(part.v), float(a[k0]), np.float32) for b, a in part.w.items()}
        m.add(part)


def build():
    m = Mon('paintsplash', gait='biped', energy=.95, heaviness=1.0, plant=True, tail_wag=.55, habit='look',
            attack_style='lunge')
    m.bone('body', None, (0, .0, .18), (0, -.02, .46))
    m.bone('head', 'body', (0, -.02, .47), (0, -.07, .90))
    m.bone('arm.L', 'body', (.165, -.02, .42), (.259, -.12, .275), both=True)
    m.bone('leg.L', None, (.122, .014, .22), (.152, -.03, 0), both=True)

    # 尾巴：从屁股低低地、粗粗地往外后方伸出去，向上盘成一圈半
    C = np.array((.322, .336, .490))
    U = np.array((.8, .6, 0.))
    tail = [(0, .060, .215), (.080, .180, .172), (.185, .268, .168), (.290, .328, .186), (.366, .372, .248)]
    rad = [.112, .108, .094, .080, .066]
    for th in np.linspace(-46, 436, 20):
        R = np.interp(th, [-46, 0, 90, 180, 270, 360, 436], [.146, .127, .104, .088, .066, .043, .024])
        a = math.radians(th)
        tail.append(tuple(C + U*R*math.cos(a) + (0, 0, R*math.sin(a))))
        rad.append(np.interp(th, [-46, 0, 90, 180, 270, 360, 436], [.050, .038, .029, .0245, .0205, .0165, .013]))
    m.bone('tail1', 'body', tail[0], tail[2])
    m.bone('tail2', 'tail1', tail[2], tail[6])

    c = Clay(k=.04)
    c.bean([(.082, 0, 0), (.108, .132, .118, .004), (.165, .216, .190, .004), (.24, .254, .220), (.32, .246, .214),
            (.41, .194, .176), (.47, .160, .152, -.01), (.53, .138, .134, -.02), (.62, 0, 0, -.03)], bones=['body', 'body', 'head'], name='torso')
    c.ell((0, -.056, .706), (.247, .219, .198), bone='head', name='head')
    c.ell((0, -.150, .606), (.236, .160, .122), bone='head', k=.05, name='muzzle')
    c.tube([(.122, .014, .24), (.155, .004, .13), (.152, -.012, .065)], r=[.104, .089, .073], bone='leg.L', both=True,
           name='leg.L')
    c.ell((.156, -.038, .044), (.076, .106, .044), bone='leg.L', both=True, k=.03, name='foot.L')
    for i, t in enumerate((-1, 0, 1)):
        c.ell((.156 + t * .043, -.127 + abs(t) * .016, .028), (.025, .034, .028), bone='leg.L', both=True, k=.012,
              name=f'toe{i}.L')
    head_p = [c.prim_id('head'), c.prim_id('muzzle')]
    torso = c.prim_id('torso')

    dots, legs = [], []
    top = ((.0, -.155, .032), (-.07, -.17, .019), (.062, -.185, .018),
                                                  (-.02, -.20, .015), (.05, -.09, .015), (-.035, .03, .030),
                                                  (.055, .09, .022))
    for ang, z, r in ((54, .757, .015), (69, .732, .025), (66, .682, .015), (82, .655, .012), (100, .69, .019)):
        dots.append((ang, -.04, z, r))
        dots.append((-ang-6, -.04, z-.008, r*.9))
    # 后脑勺：大小、高低都错开，不许凑成两只眼睛
    for ang, z, r in ((118, .72, .018), (142, .785, .024), (165, .655, .034), (205, .745, .020), (224, .615, .026),
                      (246, .70, .016), (184, .575, .013)):
        dots.append((ang, -.04, z, r))
    for ang, z, r in ((95, .40, .024), (110, .32, .018), (146, .43, .021), (207, .365, .036), (236, .43, .018),
                      (218, .235, .022), (252, .29, .024), (120, .25, .014), (172, .345, .027)):
        dots.append((ang, 0, z, r))
    # 腿上的点从腿的中轴往外打，落在外侧前面，圆圆的不被拉长
    for a, z, r in ((36, .207, .011), (60, .172, .023), (30, .138, .015), (64, .114, .012)):
        for s in (1, -1):
            aa = math.radians(a + (0 if s > 0 else 9))
            q, _ = c.surface((s * .155, 0, z), (s * math.sin(aa), -math.cos(aa), 0))
            legs.append((*np.asarray(q, float), r * (1 if s > 0 else .92)))
    toes = [[(s * x, -.18, .05), (s * x, -.162, .008)] for x in (.134, .178) for s in (1, -1)]
    skin = Skin(PUR,
                patch(SHADE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), prim=head_p, back_cut=.0),
                patch(WHITE, shape='front', c=(0, 0, .016), poly=smooth_poly([(x * .962, z) for x, z, *s in MASK], sym=True),
                      prim=head_p, back_cut=.02),
                patch(SHADE, shape='front', c=(0, 0, 0), poly=smooth_poly(BELLY, sym=True), prim=torso, back_cut=.0),
                patch(WHITE, shape='front', c=(0, 0, 0), poly=smooth_poly(BELLY_W, sym=True),
                      prim=torso, back_cut=.02),
                spots(YEL, paint_spots(c, top, dots) + legs, both=False, stretch=(1, 1, 1.2)),
                strokes(NAVY, toes, w=.0065, both=False, depth=.07))
    body = m.add(c.build('body', skin, tris=1670, voxel=.014, face=False))

    def fingers(cc):
        # 三根圆手指头，长短错开一点
        for t, drop in ((-1, .004), (0, .012), (1, 0)):
            x = .258 + t * .027
            cc.tube([(x, -.112 - (1 - abs(t)) * .006, .300), (x + t * .007, -.139 - (1 - abs(t)) * .008, .266 - drop)],
                    r=[.020, .0185], bone='arm.L', k=.004)
    arm_dots = [(.246, -.055, .425, .018), (.283, -.075, .372, .017), (.222, -.085, .388, .012), (.268, -.05, .335, .010)]
    m.add(limb(body, [(.165, -.014, .425), (.232, -.028, .388), (.262, -.062, .338), (.259, -.106, .310)],
               r=[.060, .052, .043, .037], bone='arm.L', skin=Skin(PUR, spots(YEL, arm_dots, both=False),
               gradient(PUR_D, axis=(0, 0, -1), lo=-.285, hi=-.25),
               strokes('#5c2b72', [[(x, -.150, .298), (x + dx, -.165, .280), (x + dx * 1.6, -.160, .264)]
                              for x, dx in ((.2445, -.003), (.2715, .003))], w=.0050, both=False, depth=.06)), tris=216, k=.012, more=fingers, voxel=.006), both=True)

    # 按整段弧长和切线定义外缘，花纹沿卷心转过去，内外两面连续。
    path = Path(np.column_stack([tail, rad]), n=200)
    side = np.cross(U, (0, 0, 1))
    def outside(u):
        return unit(np.cross(path.tan(u), side))
    tdots = []
    for f, a, r in ((.185, .42, .028), (.235, .10, .014), (.285, .36, .022), (.345, .26, .012),
                    (.44, .42, .014), (.54, .28, .011), (.68, .40, .010)):
        for sign in (-1, 1):
            q = path.at(f) + unit(sign*side - a*outside(f))*path.rad(f)
            tdots.append((*q, r))

    def tail_belly(ctx, cur):
        u = ctx.uv[:, 0]
        cs = (unit(ctx.pos-path.at(u))*outside(u)).sum(axis=1)
        for col, th in ((SHADE, .46), (WHITE, .64)):
            t = smoothstep(th-.06, th+.06, cs)[:, None]
            cur = cur*(1-t)+rgb(col)*t
        return cur
    # 圈按「走了多远 + 转了多少度」匀着放：直的地方不浪费，弯的地方不起棱
    ds = np.linalg.norm(np.diff(path.C, axis=0), axis=1)
    turn = np.arccos(np.clip((path.T[1:] * path.T[:-1]).sum(1), -1, 1))
    g = np.concatenate([[0], np.cumsum(ds * 13 + turn / math.radians(23))])
    f = np.interp(np.linspace(0, g[-1], 34), g, path.f)
    V, F, uv = _tube_mesh(path.at(f), path.rad(f), segs=8, samples=34, up=side, round_cap=.67)
    m.add(_wrap_part('tail', V, F, uv, Skin(PUR, tail_belly, spots(YEL, tdots, both=False)),
                     bones=['tail1', 'tail2'], u_override=smoothstep(.105, .29, uv[:, 0])))

    face(m, body, style='bead', at=(0, -.25, .682), size=(.074, .098), gap=.111, iris=EYE_LO, pupil=EYE_HI, rim=NAVY,
         mouth=None, cheek=None, skin_col=WHITE)
    m.add(face_draw(body, (0, -.28, .575), [
        ('oval', (-.030, .036, .011, .007), NAVY), ('oval', (.030, .036, .011, .007), NAVY),
        ('line', [(-.092, .004), (-.06, -.021), (0, -.037), (.06, -.021), (.092, .004)], .0105, NAVY, .15),
        ('line', [(.076, .0095), (.088, .0125), (.098, .0065), (.103, -.003)], .0082, NAVY, .1)], n=9))
    for q in m.parts:                                             # 眼睛再浮起一点点，下沿就不会被皮咬出白口子
        if q.name.startswith('eye.'):
            q.v[:, 1] -= .0018
    horn(m)
    scarf(m, body, c)
    tex_dense(m, {'horn*': .68, 'arm*': .62, 'scarf': .95, 'knot': .4, 'flap*': .4, 'tail': .78})
    def flick(cw):
        # 尾根绕静止时的方向前后摆，尾梢晚半拍回弹。
        if cw.name in ('idle', 'walk', 'run'):
            for i in range(cw.span + 1):
                t = 2*np.pi*i/cw.span
                for k, ph, amp in [('tail1', 0, .16), ('tail2', .7, .08)]:
                    cw.set(i+1, k, rot=[((0, 0, 1), amp*np.sin(t-ph)),
                                       ((1, 0, 0), .052*np.sin(2*t-ph))])
        if cw.name == 'hit':
            # 往后仰的时候尾巴要跟着抬起来，不然尾根下沿扎进地里
            up = np.cross((.8, .6, 0), (0, 0, 1))
            for i in range(cw.span + 1):
                u = i / cw.span
                cw.set(i+1, 'tail1', rot=[(tuple(up), np.interp(u, [0, .10, .30, .62, 1], [0, .30, .30, .05, 0]))])
    clip_tweak(m, flick)
    return clip_tweak(m, splash_motion)
