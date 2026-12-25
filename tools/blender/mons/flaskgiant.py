# 烧瓶巨人：弯腰驼背的大块头，头盔压得低、眉甲斜着压住蓝眼睛；一身紫色厚甲片，肩、臂、背上长出一簇簇薄荷绿水晶，手指是水晶爪。
from kit import *
from kit.base import Ctx
from kit.rock import hull
from mons._mon70b_golem import Smooth, Solid, Stone, Tube, dark, flatten, flipx, group, line, rot_mat
from mons._mon70c_golem import Fuse
from mons._mon35 import own_eyes
from mons._ride43 import tidy
from mons.rollbug import ease_turn, landing, straighten

INK, GREEN = '#3b1548', '#1f7f69'
MID, HI, LO, SHINE = '#b254b1', '#c569c4', '#83409a', '#de9add'
PAL = dict(mid=MID, hi=HI, lo=LO, shine=SHINE, edge=0, edge_w=.0034, crack=INK)
MINT, MINT_HI, MINT_LO, MINT_TOP = '#74efb4', '#a6fad0', '#4fcfa2', '#d4ffe7'
ICE, MAUVE, WHITE, BLUE = '#f1e2fa', '#cfaade', '#9fe2f5', '#4391b0'
SUN = unit(np.array([-.42, -.45, .79]))


def S(at, size, rot=(0, 0, 0), seed=1, **k):
    return Stone(at, size, rot, seed, pal=PAL, **dict(dict(jit=.035, chip=(.97, 1.), cracks=0, p=3.2, rnd=.018), **k))


def flat(col):
    return lambda s, P, c: np.repeat(rgb(col)[None].astype(float), len(P), 0)


def tone(n, k0=0.):
    """紫甲的三段平色；背后和正面一样亮"""
    n = np.array(n, float); n[:, 1] = -abs(n[:, 1])
    k = n@unit(np.array([-.10, -.46, .88]))+k0
    return mix(mix(rgb(MID)[None], HI, smoothstep(.55, .64, k)[:, None]), LO, smoothstep(.06, -.06, k)[:, None])


def shell_tone(s, P, col):
    q = s.loc(P); a = np.sign(q)*np.abs(q/s.r)**(s.p-1)/s.r
    if s.bar:
        a[:, 2] = 0
    return tone(unit(a)@s.R.T)


def pale(s, P, col):
    q = s.loc(P)/s.r
    return mix(rgb(ICE)[None], MAUVE, smoothstep(-.38, -.50, q[:, 2]+.25*q[:, 0]**2)[:, None])


def claw_tone(s, P, col):
    z = (P[:, 2]-s.bbox[0][2])/(s.bbox[1][2]-s.bbox[0][2])
    return mix(mix(rgb(MINT)[None], MINT_LO, smoothstep(.42, .30, z)[:, None]), MINT_TOP, (smoothstep(.70, .85, z)*.5)[:, None])


# ---------- 水晶：六棱柱收尖，硬边；每一面一个平色，棱上一道深绿细线（画在贴图上，点不拆开，描边就不会裂口） ----------
def crystals(m, name, items, bone='body', w=None, glow=.14, sides=6):
    V, F, own, planes = [], [], [], []
    for i, (a, tip, r, *more) in enumerate(items):
        a, tip = np.array(a, float), np.array(tip, float); d = tip-a
        L = float(np.linalg.norm(d))
        if more and more[0] < 0:                                                         # 两头都收尖的短晶，趴在甲片上
            q = unit(d); e = unit(np.cross(q, (0, 0, 1.)) if abs(q[2]) < .9 else np.cross(q, (0, 1., 0))); g = np.cross(q, e); an = np.arange(6)*np.pi/3+.3
            ring = np.cos(an)[:, None]*e*r[0]+np.sin(an)[:, None]*g*r[1]
            pts = np.concatenate([(a+tip)/2+ring+k*q*L/2*(1+more[0]) for k in (1, -1)]+[a[None], tip[None]])
        else:
            pts = prism_pts(a, d, L, r, sides=sides, tip=more[0] if more else .30, taper=.03, roll=17*i+8, seed=i+3, jit=.05, bury=0.)
        P, f = hull(pts); P, f = np.array(P), np.array(f)
        c = P.mean(0); n = unit(np.cross(P[f[:, 1]]-P[f[:, 0]], P[f[:, 2]]-P[f[:, 0]])); h = np.sum(n*P[f[:, 0]], 1)
        keep = [k for k in range(len(f)) if n[k]@unit(d) > -.7]                           # 埋在里面的底不要
        F += (f[keep]+sum(len(v) for v in V)).tolist(); V.append(P); own += [i]*len(P)
        u = []
        for nn, hh in zip(n, h):
            if not any(nn@q > .9999 for q, _ in u): u.append((nn, hh))
        planes.append((np.array([q for q, _ in u]), np.array([q for _, q in u]), c, float(np.linalg.norm(d))))
    V = np.concatenate(V)

    def paint(ctx, col):
        P = np.asarray(ctx.pos, float); D = np.stack([(P@n.T-h).max(1) for n, h, _, _ in planes], 1); who = abs(D).argmin(1)
        out = np.array(col, float)
        for i, (n, h, c, L) in enumerate(planes):
            on = np.where(who == i)[0]
            if not len(on): continue
            a = P[on]@n.T-h; k = np.arange(len(on)); j = a.argmax(1); top = a[k, j].copy(); a[k, j] = -9; j2 = a.argmax(1)
            s = np.sqrt(np.maximum(1-np.sum(n[j]*n[j2], 1)**2, .05)); gap = (top-a[k, j2])/s
            nn = n.copy(); nn[:, 1] = -abs(nn[:, 1]); lit = nn@SUN+.06*np.sin(np.arange(len(n))*2.4+i)
            tones = np.stack([rgb(MINT_TOP if v > .72 else MINT_HI if v > .48 else MINT if v > .14 else MINT_LO) for v in lit])
            t = tones[j].astype(float)
            if L > .30:                                                                   # 大块水晶棱边才再加一道亮线
                t = mix(t, '#e9fff4', (line(abs(gap-.0092), .0016, .0022)*(lit[j] > .30)*.8)[:, None])
            out[on] = mix(t, GREEN, (line(gap, .0030, .0030)*.95)[:, None])
        return out
    p = Part(name, V, F, Skin(MINT, paint, shade=0.), bone=None if w else bone, glow=glow)
    n = np.zeros_like(V)
    for t in np.array(p.f):
        n[t[:3]] += np.cross(V[t[1]]-V[t[0]], V[t[2]]-V[t[0]])
    p.n = unit(n)
    if w: p.w = {b: np.full(len(V), v, np.float32) for b, v in w.items()}
    flatten(p); p.dense = .68 if name[:2] in ('sp', 'sh') else .50; m.add(p)
    return p


def hip_block():
    return Smooth((0, .012, .262), (.134, .104, .046), p=3.0, paint=shell_tone)


def body(m):
    pec = S((.090, -.052, .478), (.098, .098, .076), (8, 4, 8), 1, p=3.0, rnd=.022)
    back = S((.106, .080, .552), (.122, .106, .124), (0, 4, -5), 2, p=2.9, rnd=.026)
    rib = S((.128, .016, .392), (.050, .092, .054), (0, 12, 0), 3)
    hump = Smooth((0, .064, .655), (.186, .114, .104), p=2.5, paint=shell_tone)
    belly = Smooth((0, -.052, .352), (.112, .088, .080), p=2.6, paint=pale)
    loin = Smooth((0, .070, .358), (.130, .086, .076), p=2.8, paint=shell_tone)
    hips = hip_block()
    buckle = S((0, -.080, .230), (.052, .046, .042), (0, 0, 0), 8, p=3.6)
    sh = shoulder()
    solids = [pec, pec.mirror(), back, back.mirror(), rib, rib.mirror(), hump, belly, loin, hips, buckle]

    def panel(ctx, col):
        P = np.asarray(ctx.pos, float); x, y, z = P.T; ax = abs(x); col = np.asarray(col, float)
        bk = (y > .07)
        # 背后：两道腰箍、骨盆甲上沿、肩胛骨下面的折线
        q = np.minimum(abs(z-.392+.3*x*x), abs(z-.340+.3*x*x))
        q = np.where(ax < .085, q, 9)
        q = np.minimum(q, np.where((z > .335) & (z < .395), abs(ax-.085), 9))
        fold = np.where(ax < .150, abs(z-.500-.55*np.maximum(ax-.055, 0)), 9)
        q = np.minimum(q, fold)
        col = mix(col, INK, (line(q, .0034, .0014)*bk)[:, None])
        # 胸甲里面一道浅的内线
        r = np.maximum(abs(ax-.092)/.066, abs(z-.486)/.044)-1
        return mix(col, SHINE, (line(abs(r), .035, .02)*(z > .486)*(y < -.10)*.55)[:, None])
    group(m, 'torso', solids, bone='body', tris=640, near=[sh, flipx(sh)], ink=INK, core=[dark((0, 0, .48), (.12, .08, .14), INK), dark((0, .0, .30), (.09, .07, .06), '#5d2d6c')],
          voxel=.0088, extra=(panel,), seam_w=.0090, dense=1.05)
    crystals(m, 'spine', [((0, .052, .560), (0, .275, .998), (.100, .084), .28), ((0, .140, .560), (0, .350, .655), (.076, .066), .36)])
    for s, n in ((1, 'L'), (-1, 'R')):
        f = np.array([s, 1, 1])
        crystals(m, 'shard.'+n, [(f*(.110, .080, .620), f*(.194, .100, .912), (.081, .070), .32), (f*(.092, .060, .515), f*(.264, .345, .825), (.084, .072), .30),
                                 (f*(.130, .140, .480), f*(.236, .300, .500), (.050, .046), .40), (f*(.128, .030, .640), f*(.168, .010, .795), (.048, .042), .42)])


def shoulder():
    return S((.250, .034, .584), (.098, .110, .100), (0, 14, 0), 21, p=2.9, rnd=.022, edges=9)


def arms(m):
    sh = shoulder()
    upper = S((.268, .032, .488), (.060, .066, .074), (0, -8, 0), 31)
    elbow = S((.284, .092, .448), (.036, .034, .042), (0, -6, 0), 32)
    fore = S((.296, .012, .372), (.081, .092, .110), (3, -9, 0), 33, p=3.5)
    guard = S((.325, -.012, .382), (.067, .092, .101), (3, -9, 0), 34, p=3.4, rnd=.016)
    fist = S((.308, -.014, .232), (.074, .072, .050), (0, -4, 0), 35, p=3.2)
    ink_core = dark((.252, .036, .556), (.052, .060, .064), INK)

    def step(ctx, col):
        # 护臂下沿一级一级的折线
        P = np.asarray(ctx.pos, float); x = abs(P[:, 0]); y, z = P[:, 1], P[:, 2]
        e = .296+.024*np.clip((x-.294)/.016, 0, 1)-.09*(x-.29)
        q = np.where((x > .205), abs(z-e), 9)
        g = np.where((z > .262) & (z < e), abs(np.arctan2(y+.012, x-.306)+1.25)*.07, 9)
        return mix(np.asarray(col, float), INK, line(np.minimum(q, g), .0032, .0014)[:, None])
    for s, n in ((1, 'L'), (-1, 'R')):
        f = np.array([s, 1, 1]); b = 'arm.'+n
        m.bone(b, 'body', f*(.240, .036, .598), f*(.296, .000, .200))
        side = lambda q: q if s > 0 else q.mirror()
        w = {b: .5, 'body': .5}
        ctr, cut = f*sh.c, unit(f*np.array([.10, -.60, -.70]))

        def facet(ctx, col, ctr=ctr, cut=cut, f=f):
            # 肩甲前下方那块切面：深一档，描线围起来，再分一道棱
            P = np.asarray(ctx.pos, float)-ctr; d = P@cut-.052; e = P@unit(f*np.array([.80, -.10, -.35]))-.020
            col = mix(np.asarray(col, float), LO, (smoothstep(-.001, .001, d)*np.where(e < 0, 1, .35))[:, None])
            q = np.minimum(abs(d), np.where(d > 0, abs(e), 9))
            return mix(col, INK, line(q, .0030, .0014)[:, None])
        group(m, 'shoulder.'+n, [side(sh)], bone=b, tris=140, ink=INK, w=w, voxel=.0088, extra=(facet,))
        claws = []
        for i, (x, y) in enumerate([(.264, -.060), (.312, -.080), (.360, -.060)]):
            c = np.array([x, y, .202])
            claws.append(Tube(f*np.array([c, c+(.010*(i-1), -.022, -.038), c+(.012*(i-1), -.024, -.076), c+(.006*(i-1), -.012, -.100)]), [.0215, .0245, .0160, .0060], claw_tone))
        c = np.array([.242, -.062, .244])
        claws.append(Tube(f*np.array([c, c+(-.012, -.026, -.028), c+(-.012, -.032, -.064), c+(-.004, -.022, -.090)]), [.0205, .0235, .0155, .0060], claw_tone))
        core = ink_core if s > 0 else dark((-.252, .036, .556), (.052, .060, .064), INK)
        group(m, b, [side(q) for q in (upper, elbow, fore, guard, fist)]+claws, bone=b, tris=430, near=[side(sh)], ink=INK, core=[core], voxel=.0072, extra=(step,), seam_w=.0085)
        crystals(m, 'quartz.'+n, [(f*(.266, -.060, .602), f*(.300, -.020, .712), (.044, .037), -.55)], w=w)
        crystals(m, 'gem.'+n, [(f*(.354, -.096, .374), f*(.366, -.060, .512), (.039, .031), -.55)], bone=b)


def leg_parts():
    return [S((.114, .010, .226), (.068, .080, .084), (0, -16, 0), 41, p=2.4, rnd=.024),
            S((.136, -.064, .176), (.041, .030, .042), (0, -4, 0), 42, rnd=.010, p=4.2),
            S((.142, .008, .106), (.069, .073, .070), (0, -4, 0), 43, p=2.7, rnd=.022),
            S((.150, .000, .038), (.083, .090, .038), (0, 0, 4), 44, p=3.0, flat=True)]


def legs(m):
    parts = leg_parts()
    toes = [S((.103+.047*i, -.086-.010*(i == 1), .029), (.0280, .048, .029), (0, 0, -7+9*i), 45+i, rnd=.012, flat=True) for i in range(3)]

    def bolt(ctx, col):
        P = np.asarray(ctx.pos, float); r = np.hypot(P[:, 1]-.022, P[:, 2]-.072); on = abs(P[:, 0]) > .165
        col = mix(np.asarray(col, float), MID, (smoothstep(.025, .023, r)*on)[:, None])
        return mix(col, INK, (line(abs(r-.0245), .0028, .0014)*on)[:, None])
    hip = hip_block()

    def groin(ctx, col):
        # 大腿根挨着胯甲的那一道描线（只画线，腿迈开也不会露出一块黑）
        d = np.asarray(hip.sdf(np.asarray(ctx.pos, float)), float)
        return mix(np.asarray(col, float), INK, line(abs(d-.002), .0042, .0018)[:, None])
    for s, n in ((1, 'L'), (-1, 'R')):
        side = lambda q: q if s > 0 else q.mirror()
        b = 'leg.'+n
        m.bone(b, None, (s*.108, .008, .262), (s*.148, -.012, 0))
        group(m, b, [side(q) for q in parts+toes], bone=b, tris=335, ink=INK, core=[dark((s*.130, .008, .165), (.046, .050, .04), INK)], voxel=.0078, extra=(bolt, groin), seam_w=.0085)


def helmet(m):
    skull = Smooth((0, -.122, .704), (.132, .140, .126), p=2.35, paint=shell_tone)
    side = S((.104, -.120, .598), (.030, .078, .090), (0, 3, -6), 62, p=3.4, rnd=.014)
    snout = Fuse(Smooth((0, -.186, .586), (.096, .084, .092), p=2.7, paint=pale), Smooth((0, -.258, .630), (.034, .022, .026), p=2.2, paint=flat(ICE)), .030)
    brow = S((.070, -.236, .698), (.064, .034, .026), (-12, -24, 18), 64, p=4.4, rnd=.008)
    mid = S((0, -.256, .672), (.024, .022, .022), (-10, 0, 0), 65, p=4.2, rnd=.007)
    ear = Smooth((.136, -.080, .656), (.047, .047, .018), (0, 90, 0), p=2.2, bar=True, rnd=.010, paint=shell_tone)

    def panel(ctx, col):
        P = np.asarray(ctx.pos, float); x, y, z = P.T; ax = abs(x); col = np.asarray(col, float)
        top = np.asarray(skull.sdf(P), float) < .006
        # 头盔上两道纵线、一道往后绕的横线
        q = np.minimum(abs(ax-.062-.10*(z-.76)), np.where(ax > .066, abs(z-.735-.55*(y+.10)), 9))
        col = mix(col, INK, (line(q, .0032, .0014)*top*((z > .72) | (y > -.10)))[:, None])
        col = mix(col, SHINE, (line(abs(ax-.052-.10*(z-.76)), .0026, .0016)*top*(z > .78)*(y < .0)*.7)[:, None])
        # 耳盘里面一圈
        r = np.hypot(y+.080, z-.656); on = ax > .138
        col = mix(col, LO, (smoothstep(.028, .026, r)*on)[:, None])
        col = mix(col, INK, (line(abs(r-.0275), .0024, .0013)*on)[:, None])
        # 眉甲底下的眼窝影子
        s = np.maximum(abs(z-.664+.10*(ax-.06))-.030, abs(ax-.062)-.044)
        return mix(col, '#c9a4da', (smoothstep(.006, -.006, s)*(y < -.17)*(np.asarray(snout.sdf(P), float) < .004)*.7)[:, None])
    head = group(m, 'head', [skull, side, side.mirror(), snout, brow, brow.mirror(), mid, ear, mirror_smooth(ear)], bone='head', tris=680, ink=INK,
                 core=[dark((0, -.12, .62), (.09, .08, .08), INK)], voxel=.0072, dense=1.7, extra=(panel,), seam_w=.0085)

    c = Clay(k=.004); c.sdf(snout.sdf, snout.bbox, bone='head'); c.sdf(skull.sdf, skull.bbox, bone='head', k=.004)
    f = c.build('eyebase', Skin(ICE), tris=700, face=False, voxel=.008); f.bone, f.w = 'head', None
    at = (0, -.27, .650)
    face(m, f, style='bead', at=at, size=(.056, .046), gap=.060, iris=ICE, pupil=ICE, rim=ICE, mouth=None, cheek=None, brow=None, nose=None, skin_col=ICE)

    def eye(cv, s):
        """窄窄的怒眼：深紫眼窝，上沿被眉甲斜着切掉"""
        sock = np.maximum(cv.sd_ellipse(0, -.003, .0310, .0235), cv.y-(.0065+.46*cv.x))
        cv.fill(sock, '#54276a')
        ball = np.maximum(cv.sd_ellipse(-.001, -.0035, .0240, .0175), cv.y-(.0030+.46*cv.x))
        cv.fill(ball, WHITE)
        cv.push_clip(ball)
        cv.fill(cv.sd_ellipse(-.002, -.0060, .0100, .0130), BLUE)
        cv.fill(cv.sd_ellipse(-.006, .0010, .0032, .0032), '#e9fbff')
        cv.pop_clip()
        cv.stroke(ball, INK, width=.0026)
        cv.stroke(sock, INK, width=.0036)
    own_eyes(m, f, at, .060, (.072, .060), eye, offset=.0050, glow=.25, dense=2.8, tex=144)
    top = [(-.066, .010), (-.040, .002), (0, .003), (.050, .014), (.070, .025)]
    bot = [top[-1], (.054, -.010), (.018, -.022), (-.036, -.018), top[0]]
    m.add(face_draw(f, (0, -.33, .556), [('fill', dense_poly(top+bot[1:-1], .005), '#fffcff'),
        ('fill', dense_poly([(-.052, -.004), (-.036, -.018), (.018, -.022), (.054, -.010), (.030, -.013), (-.02, -.012)], .004), '#d9cfe4'),
        ('line', top, .0058, INK), ('line', bot, .0050, INK), ('line', [(-.036, -.008), (.010, -.010), (.058, .002)], .0022, '#a98db9'),
        ('line', [(.040, .002), (.044, -.010)], .0028, INK), ('line', [(.074, .016), (.082, .010)], .0036, '#9d7bb0')], n=8, offset=.0045))
    for p in m.parts:                                                                    # 贴片透明的地方按脑袋自己的画法补底色
        if p.img is not None and p.skin is None:
            p.skin, p._clay = head.skin, head._clay
    jewel = prism_pts((0, -.226, .756), (0, -1, .42), .040, (.043, .058), sides=6, tip=.55, table=.50, roll=0, jit=0)
    gem_part(m, jewel)


def gem_part(m, pts):
    """额头那颗宝石：六边台面，外面一圈斜面"""
    P, f = hull(pts); P, f = np.array(P), np.array(f)
    n = unit(np.cross(P[f[:, 1]]-P[f[:, 0]], P[f[:, 2]]-P[f[:, 0]])); h = np.sum(n*P[f[:, 0]], 1); keep = n[:, 1] < .5

    def paint(ctx, col):
        Q = np.asarray(ctx.pos, float); a = Q@n.T-h; k = np.arange(len(Q)); j = a.argmax(1); top = a[k, j].copy()
        a[:, :] = np.where((n@n.T)[j] > .9999, -9, a); j2 = a.argmax(1)
        gap = (top-a[k, j2])/np.sqrt(np.maximum(1-np.sum(n[j]*n[j2], 1)**2, .05)); lit = n@SUN
        t = np.stack([rgb('#e2fff0' if v > .80 else MINT_HI if v > .52 else MINT if v > .20 else MINT_LO) for v in lit])[j].astype(float)
        return mix(t, GREEN, (line(gap, .0018, .0012)*.95)[:, None])
    p = Part('jewel', P, f[keep].tolist(), Skin(MINT, paint, shade=0.), bone='head', glow=.24, dense=1.8)
    v = np.zeros_like(P)
    for t, q in zip(f, n): v[t] += q
    p.n = unit(v); flatten(p); m.add(p)


def mirror_smooth(s):
    """光面块翻到另一边"""
    q = flipx(s); q.r, q.p, q.bar, q.R = s.r, s.p, s.bar, s.R
    q.loc = lambda P: s.loc(np.asarray(P, float)*(-1, 1, 1))
    q.paint = lambda P, col: s.paint(np.asarray(P, float)*(-1, 1, 1), col)
    return q


def motion(cw):
    """两条胳膊自己摆：手和爪子经过大腿的时候往外让；抬手抬到肩膀高就停，肩上的水晶不会扎进身子"""
    if cw.name == 'faint':
        # 倒下去的时候两条胳膊摊开一点，护臂不压进身子
        from mathutils import Quaternion
        for s, b in ((1, 'arm.L'), (-1, 'arm.R')):
            for f, rec in cw._data.get(b, {}).items():
                k = np.clip((f-1)/cw.span/.35, 0, 1)
                rec['q'] = tuple(Quaternion(rec['q']) @ cw.info.compose_rot(b, [((0, 1, 0), -s*.30*k), ((1, 0, 0), .10*k)]))
        return
    if cw.name in ('cast', 'happy', 'attack'):                                             # 头大，仰得太多后脑勺会碰到背上的水晶、低头太多下巴会陷进胸甲
        ease_turn(cw, 'head', dict(cast=.25, happy=.40, attack=.70)[cw.name])
    sn = lambda u: np.sin(np.pi*u)
    for f in range(1, cw.span+2):
        u = (f-1)/cw.span; t = 2*np.pi*u
        for s, b in ((1, 'arm.L'), (-1, 'arm.R')):
            v = np.sin(t)*s
            if cw.name == 'idle': x, o = .030*np.sin(t), .020+.018*np.sin(t+.6)
            elif cw.name == 'walk': x, o = .20*v-.02, .15-.03*np.cos(2*t)
            elif cw.name == 'run': x, o = .34*v-.12, .20-.03*np.cos(2*t)
            elif cw.name == 'attack':
                if s < 0:
                    x = np.interp(u, [0, .26, .46, .62, 1], [0, .55, -1.42, -1.20, 0]); o = np.interp(u, [0, .26, .46, .62, 1], [.0, .42, .10, .16, .0])
                else:
                    x = np.interp(u, [0, .26, .46, .62, 1], [0, -.35, .42, .36, 0]); o = np.interp(u, [0, .3, .7, 1], [0, .24, .28, 0])
            elif cw.name == 'cast': x, o = -.95*sn(u)**.8, .42*sn(u)**.8
            elif cw.name == 'happy': x, o = -1.05*sn(u)**.7-.10*np.sin(2*t)*sn(u), .46*sn(u)**.7
            else: x, o = .30*sn(u), .30*sn(u)
            cw.set(f, b, rot=[((1, 0, 0), x), ((0, 1, 0), -s*o)], scale=1)
    tidy(cw, tol=(.0018, .0075, .005))


# ---------- 照原画再压低一点：腿短一截、身子和胳膊跟着往下坐、脑袋放大往下往前压；背上水晶的尖还留在原来的高度 ----------
DROP, KNEE = .030, .262
NECK, HEAD_K, HEAD_D = np.array([0, -.070, .560]), 1.035, np.array([0, -.014, -.012])


class Moved(Skin):
    """零件搬了地方，上色还按没搬以前的位置找颜色"""
    def __init__(self, old, back):
        self.__dict__.update(old.__dict__); self._old, self._back = old, back

    def eval(self, ctx):
        return self._old.eval(Ctx(self._back(np.asarray(ctx.pos, float)), ctx.nrm, ctx.uv, ctx.ao, ctx.prim))


def sit(m):
    z0, z1 = np.array([-.5, 0, KNEE, 1.5]), np.array([-.5, 0, KNEE-DROP, 1.5-DROP])
    g0, g1 = np.array([-.5, 0, KNEE, .60, 1., 1.5]), np.array([-.5, 0, KNEE-DROP, .60-DROP, 1., 1.5])

    def squash(a, b, k=1., d=np.zeros(3)):
        def f(P):
            P = np.array(P, float); P = NECK+(P-NECK)*k+d if k != 1 else P
            P[..., 2] = np.interp(P[..., 2], a, b)
            return P

        def back(P):
            P = np.array(P, float); P[..., 2] = np.interp(P[..., 2], b, a)
            return NECK+(P-NECK-d)/k if k != 1 else P
        return f, back
    low, top, big = squash(z0, z1), squash(g0, g1), squash(z0, z1, HEAD_K, HEAD_D)
    for p in m.parts:
        f, back = big if p.bone == 'head' else top if p.name.startswith(('spine', 'shard')) else low
        p.v = f(p.v)
        if p.skin is not None:
            p.skin = Moved(p.skin, back)
    for n, (par, a, b) in list(m.bones.items()):
        f = big[0] if n == 'head' else low[0]
        m.bones[n] = (par, tuple(map(float, f(a) if n != 'head' else low[0](a))), tuple(map(float, f(b))))


def build():
    m = Mon('flaskgiant', gait='stomp', heaviness=1.46, energy=.79, attack_style='swipe', habit='look')
    m.bone('body', None, (0, .017, .240), (0, .010, .590))
    m.bone('head', 'body', (0, -.070, .560), (0, -.135, .800))
    body(m); helmet(m); arms(m); legs(m); sit(m)
    clip_tweak(m, motion)
    return clip_tweak(straighten(m), landing(.0039, .0049, attack=.0011, fall=.002))
