# 丝茧球：坐着打盹的一团毛，背上扣着一个蜗牛壳一样的丝卷；毛茬长在头顶后面、肩膀、下腰和屁股上
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mon62 import *

SILK, SHADE, WHITE, HONEY, PAD, INK = '#edebed', '#d8c9c0', '#fcfdff', '#dbb39a', '#bb907d', '#572c1c'
# 丝卷（都在 y-z 平面里量）：外圈的圆心和半径、里面那个小圆饼的圆心和半径
C0, R0, C1, R1 = np.array([.285, .643]), .345, np.array([.345, .652]), .124
HALF = .188                                           # 丝卷半宽


def coil_ink(ctx, cur):
    # 里外圈之间一道深线；外圈上几道弧线，从里圈往外甩；小圆饼两面各一个小弯钩
    x, y, z = ctx.pos.T
    q = np.stack([y, z], 1)-C1
    r = np.hypot(q[:, 0], q[:, 1]); th = np.degrees(np.arctan2(q[:, 1], q[:, 0]))
    sd = np.where(np.abs(x) > .07, np.abs(r-R1-.002)-.0058, 9)      # 两圈之间凹进去的里面不涂
    for a in (120, 76, 24, -32, -74):
        t = np.clip((r-R1)/.2, 0, 1.2)
        d = (th-a-14*np.sin(t*np.pi/2)+180) % 360-180
        sd = np.minimum(sd, np.where(r > R1, np.abs(np.radians(d))*r-.0046, 9))
    hook = catmull(np.array([(.385, .533), (.345, .550), (.326, .592), (.332, .640), (.362, .664), (.390, .646)]), 26)
    for a, b in zip(hook[:-1], hook[1:]):
        e = b-a; p = np.stack([y, z], 1)-a
        t = np.clip(p @ e/(e @ e), 0, 1)
        sd = np.minimum(sd, np.hypot(*(p-t[:, None]*e).T)-.0056)
    m = aa_mask(sd.astype(F32), .0025)[:, None]
    return cur*(1-m)+rgb(INK)*m


def coil(m):
    # 外圈一段弯管：从屁股后面往下、往后、往上绕到头顶后面；里面嵌一个圆圆的小饼，整个是实心的，没有破口
    P, deep = [], []
    for a in np.radians(np.linspace(-118, 176, 15)):
        u = np.array([np.cos(a), np.sin(a)]); o, i = C0+R0*u, C1+(R1-.012)*u
        P.append((0, *((o+i)/2))); deep.append(np.linalg.norm(o-i)/2)
    wide = np.interp(np.arange(15), [0, 3, 6, 10, 14], [.140, .172, HALF, .164, .160])
    mesh = _tube_mesh(P, wide, deep, up=(1, 0, 0), segs=16, samples=28, round_cap=.8, sq=2.0)
    tone = gradient(SHADE, axis=(0, 0, -1), lo=-.56, hi=-.30, alpha=.75)
    m.add(_wrap_part('coil', *mesh, Skin(SILK, tone, coil_ink), bone='body'))
    m.add(bean('curl', (-.200, *C1), (.200, *C1), R1+.004, Skin(SILK, coil_ink), 'body', segs=18, rows=9, fat=.62))


def rock(cw):
    n = cw.span
    damp(cw, {'arm.L': .3, 'arm.R': .3})
    for f in range(1, n+2):
        u = (f-1)/n; a = 2*np.pi*u
        if cw.name in ('walk', 'run', 'idle'):
            add_turn(cw, 'head', f, (1, 0, 0), 4*np.sin(a))
            if cw.name == 'idle':
                add_turn(cw, 'head', f, (0, 0, 1), 24*np.sin(a))
            else:
                # 睡着时挪动靠身体左右轻晃，脚尖一直朝前
                r = cw._slot('root', f); r['l'] = tuple(.53*v for v in r['l'])
                add_turn(cw, 'body', f, (0, 1, 0), 6*np.sin(a))
        if cw.name in ('walk', 'run'):
            # 胳膊贴在毛外面：身子一扁就陷进去，所以少甩一点、往外抬一点
            for b in ('arm.L', 'arm.R'):
                add_turn(cw, b, f, (1, 0, 0), -9*np.sin(np.pi*u)**2)
        if cw.name in ('cast', 'happy', 'attack'):
            for b, s in [('arm.L', 1), ('arm.R', -1)]:
                k = np.sin(np.pi*u)**2
                cw.set(f, b, rot=[((1, 0, 0), -.62*k), ((0, 1, 0), -s*.42*k)])
    if cw.name != 'faint':
        ground(cw, .003, stick=cw.name == 'idle')
    beat(cw, {'idle': 5, 'cast': 2, 'walk': 1, 'run': 1, 'happy': 1})


def fur(m, c, body):
    # 毛茬：一撮一片小叶子，一排压一排贴着皮往下往后长。转到哪边，那边的轮廓上都有一溜尖；正对着看只剩一点细边，不花
    from kit.base import Part
    spots = [(z, a, .050, .052, .017) for z, a in [(.852, 128), (.818, 113), (.790, 90)]]      # 头顶后面
    spots += [(z, a, .060, .060, .017) for z, a in [(.446, 74), (.424, 86)]]   # 脸颊底下、肩膀
    for z, A in [(.375, (80, 114, 128, 143)), (.305, (68, 86, 105, 124, 143, 163)), (.235, (76, 95, 114, 133, 152, 172)), (.165, (84, 104, 124, 144, 163)), (.105, (112, 134, 156))]:
        spots += [(z, a, .074, .072, .019) for a in A]
    pal = np.zeros((8, 16, 4), np.uint8); pal[..., 3] = 255
    for i, q in enumerate((SILK, SHADE)):
        pal[:, 8*i:8*i+8, :3] = np.round(rgb(q)*255)
    for s, nm in [(1, 'fur.L'), (-1, 'fur.R')]:
        V, N, F, I, Q, W = [], [], [], [], [], []
        for z, a, L, w, up in spots:
            r = np.radians(a)
            p, n = c.surface((0, -.05, z), (np.sin(r), -np.cos(r), 0))
            t = np.array([.18*np.sin(r), .22-.30*np.cos(r), -1.]); t = unit(t-n*(t @ n)); b = np.cross(n, t)
            k = len(V)
            pts = [p-t*L*.30+b*w*.42-n*.012, p-t*L*.30-b*w*.42-n*.012, p+t*L*.28+b*w*.46-n*.009, p+t*L*.28-b*w*.46-n*.009,
                   p+t*L*.18+n*(up*.45+.004), p+t*L*.80+n*up, p+t*L*.30-n*.018]
            nor = [n, n, n*.8+b*.5, n*.8-b*.5, n, n*.7+t*.7, t*.2-n]
            V += [q*np.array([s, 1, 1]) for q in pts]; N += [unit(q)*np.array([s, 1, 1]) for q in nor]
            T = [(0, 2, 4), (2, 5, 4), (5, 3, 4), (3, 1, 4), (1, 0, 4), (5, 2, 6), (3, 5, 6)]
            C = np.array(pts)
            for q in T:
                e = np.cross(C[q[1]]-C[q[0]], C[q[2]]-C[q[0]]); out = C[list(q)].mean(0)-C.mean(0)
                o = q if (e @ out > 0) == (s > 0) else q[::-1]
                F.append([k+j for j in o])
            dark = int(z < min(.118+1.15*max(0, p[1]-.07)+.75*max(0, abs(p[0])-.20), .42)+.03)
            W += [0, 0, .10, .10, .55, .55, .10]                # 描边只在尖上粗：轮廓上有线，正对着看不会满身小勾
            I += [int(np.sum((body.v-p*np.array([s, 1, 1]))**2, 1).argmin())]*len(pts)
            Q += [[(.25, .75)[dark]+.12*dx, .5+.3*dy] for dx, dy in [(-1, -1), (1, -1), (-1, .2), (1, .2), (0, 0), (0, 1), (0, .4)]]
        w_ = {b: np.asarray(x)[I].copy() for b, x in body.w.items()} if body.w else None
        m.add(Part(nm, np.array(V), F, skin=Skin(SILK), bone=body.bone, w=w_, n=np.array(N), uv=np.zeros((len(V), 2)), img=pal, img_uv=np.array(Q), line=np.array(W), keep=True))


def build():
    m = Mon('silkball', gait='hop', energy=.56, heaviness=1.33, attack_style='lunge')
    m.bone('body', None, (0, .02, .143), (0, -.09, .504))
    m.bone('head', 'body', (0, -.09, .504), (0, -.14, .872))
    m.bone('arm.L', 'body', (.275, -.200, .350), (.170, -.335, .225), both=True)
    c = Clay(k=.055)
    c.ell((0, -.040, .312), (.386, .374, .268), bone='body', name='belly')
    c.ell((0, -.036, .186), (.360, .344, .146), bone='body', name='seat')
    c.ell((0, -.060, .512), (.342, .325, .282), bones=['body', 'head'], name='back')
    c.ell((0, -.112, .634), (.310, .294, .246), bone='head', name='head')
    c.ell((0, -.195, .545), (.312, .205, .126), bone='head', name='chin', k=.035)
    c.ell((0, -.325, .556), (.140, .108, .088), bone='head', name='muzzle', k=.07)
    S = lambda p, d: c.surface(p, d)[0]
    HD = [c.prim_id(n) for n in ('head', 'chin', 'back', 'muzzle')]
    # 头顶三道：前面收尖，往后越过头顶也慢慢收尖；背上两道从丝卷底下出来，往前下方收尖
    mid = [S((0, -.13, .60), (0, y, z)) for y, z in [(.40, 1), (.12, 1), (-.20, 1), (-.52, 1), (-.95, 1), (-1.30, .62)]]
    crown = [S((x, y, .60), (0, 0, 1)) for x, y in [(.094, -.372), (.114, -.270), (.138, -.165), (.158, -.070), (.168, .015)]]
    side = lambda pts: [S((0, y, z), (1, 0, 0)) for y, z in pts]
    yl = S((0, -.2, .553), (0, -1, 0))[1]+.012
    lip = ((-.056, yl, .553), (.056, yl, .553), .047)

    def under(ctx, cur):
        # 底下和屁股一圈颜色深一点，交界是毛茬
        x, y, z = ctx.pos.T
        e = .118+1.15*np.maximum(0, y-.07)+.75*np.maximum(0, np.abs(x)-.20)
        a = np.arctan2(x, -(y+.04))
        k = aa_mask((z-np.minimum(e, .42)-.026*zigzag(np.abs(a)*52/(2*np.pi))).astype(F32), .004)[:, None]
        return cur*(1-k)+rgb(SHADE)*k
    skin = Skin(SILK, under,
                claws(HONEY, [(side([(.055, .762), (.062, .665), (.034, .565), (-.022, .487)]), [.026, .036, .028, 0]),
                              (side([(.180, .625), (.176, .530), (.128, .440), (.046, .372)]), [.026, .038, .030, 0]),
                              (crown, [0, .026, .032, .022, 0])], soft=.0035),
                claws(HONEY, [(mid, [0, .034, .046, .044, .027, 0])], both=False, soft=.0035),
                around(WHITE, [(35, .628, 33, .122, 2.2), (0, .540, 82, .124, 2.6)], cy=-.13, prim=HD),
                around(WHITE, [(0, .240, 44, .125, 2.3)], cy=-.045, prim=[c.prim_id(n) for n in ('belly', 'back', 'seat')], teeth=(.013, 56)),
                touch_line(INK, [lip], w=.010, both=False))
    body = m.add(c.build('body', skin, tris=1960, face=False, voxel=.009))
    fur(m, c, body)
    # 眼皮一直合着，眼角向下；眼睛落在朝外的坡上，侧面也看得见
    for s in (1, -1):                                 # 两边各画一张：翻过去的那张底色会偏灰，脸上就多出一个方块
        m.add(face_draw(body, (s*.153, -.38, .612), [
            ('fill', [(s*x, z) for x, z in [(-.052, .026), (-.012, .010), (.054, .005), (.034, -.020), (-.018, -.026), (-.050, -.008)]], INK)],
            name='eye.'+'LR'[s < 0], n=5, direction=(s*.55, -1, 0), offset=.0036))
    tuck(m)
    ring = lambda ctx, cur: (lambda r: cur*(1-aa_mask((np.abs(r-.0155)-.0045).astype(F32), .0018)[:, None])+rgb(INK)*aa_mask((np.abs(r-.0155)-.0045).astype(F32), .0018)[:, None])(
        np.where(ctx.pos[:, 1] < yl-.01, np.hypot(ctx.pos[:, 0], ctx.pos[:, 2]-.553), 9))
    lp = bean('lip', *lip, Skin(HONEY, ring), 'head', segs=14, rows=9, nrm=(0, -1, 0))
    if body.w:                                        # 嘴和底下那块皮一样的权重，仰头时不会从描好的圈里滑出来
        j = int(np.sum((body.v-np.array([0, yl-.012, .553]))**2, 1).argmin())
        lp.w = {b: np.full(len(lp.v), float(np.asarray(w)[j])) for b, w in body.w.items()}
        print('DBG 嘴的权重', {b: round(float(np.asarray(w)[j]), 2) for b, w in body.w.items()})
    m.add(lp)
    # 两只脚：圆圆的脚掌朝前，上沿两道趾缝，脚心深一点
    foot = Clay(k=.02)
    foot.ell((.200, -.262, .076), (.079, .092, .073), rot=(-14, 0, 8), bone='body')
    foot.ell((.212, -.190, .080), (.066, .080, .066), bone='body')
    toes = [[foot.surface((.200, -.262, .074), (s, -np.cos(e), np.sin(e)))[0] for e in np.radians([32, 50, 70])] for s in (-.30, .34)]
    m.add(foot.build('foot.L', Skin(HONEY, patch(PAD, c=(.192, -.345, .058), r=(.048, .05, .047)), claws(INK, [(t, [.0035, .005, .006]) for t in toes], both=False)),
                     tris=210, face=False, voxel=.006), both=True)
    # 短胳膊从毛里伸出来搭在肚皮上，头上一截焦糖色
    F = lambda x, y, z, out: (lambda q: tuple(q[0]+q[1]*out))(c.surface((0, -.05, z), (x, y, 0)))
    a, b = F(.29, -.17, .345, -.016), F(.17, -.30, .232, .024)
    n = c.surface((0, -.05, .28), (.24, -.25, 0))[1]
    m.add(bean('arm.L', a, b, .060, Skin(SILK, tip(HONEY, start=.50, soft=.03)), 'arm.L', segs=12, rows=9, nrm=n, flat=.85, fat=.35), both=True)
    coil(m)
    clip_tweak(m, rock)
    return tex_dense(m, {'lip': 1.5, 'foot*': .8, 'arm*': .8})
