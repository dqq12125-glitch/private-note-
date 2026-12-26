# 石头花园：一块块青苔石板，每块都嵌在灰石框里，板和板之间是深色的缝；肩、背、前臂长叶子，头顶一朵开着的大花，两只小蜂绕着飞
from kit import *
from kit.base import unit
from mons._mon35 import eye_art
from mons._mon38 import trim_decals
from mons._mon70b_golem import Smooth, Stone, dark, flipx, group
from mons._oldc import face_on, line_sd, panel, poly_sd

MOSS, HI, LO = '#7aa24e', '#93ba5f', '#567d3a'
GREY, GHI, GLO = '#a39ea5', '#bdb9bd', '#7c7681'
PALE, PALE2, INK = '#e3efd6', '#cfe3c0', '#22371d'
LEAF, LEAF2, VEIN = '#7fae4b', '#a3cb66', '#426a2c'
STONE = dict(mid=GREY, hi=GHI, lo=GLO, shine='#d2cfd2', edge=.5, crack=INK, crack_a=.5)
MASK = [(0, .688), (.034, .688), (.056, .716), (.100, .718), (.120, .694), (.122, .640), (.112, .575), (.086, .536), (.040, .526), (0, .524)]
MOUTH = [(-.132, .642), (-.108, .618), (-.074, .625), (-.052, .604), (0, .597), (.052, .604), (.074, .625), (.108, .618), (.132, .642)]


def moss(frame=.0135, spots=(), regs=(), **k):
    return panel(MOSS, HI, LO, INK, frame=(frame, GREY) if frame else None, spots=spots, spot=GREY, regs=regs, **k)


def grey(spots=(), regs=(), **k):
    return panel(GREY, GHI, GLO, INK, spots=spots, spot=MOSS, regs=regs, **k)


def two(at, r, rot=(0, 0, 0), **k):
    """左右各一块；paint 给两份的话，两边的斑可以不一样"""
    pt = k.pop('paint'); pl, pr = pt if isinstance(pt, tuple) else (pt, pt)
    return [Smooth(at, r, rot, paint=pl, **k), Smooth((-at[0], at[1], at[2]), r, (rot[0], -rot[1], -rot[2]), paint=pr, **k)]


def leaf(m, name, at, aim, width, bone, fold=.32, droop=0., up=(.18, -1, .38), petal=False):
    """一片厚叶子：正反两面都鼓一点，中间一条叶脉；petal：花瓣，头上宽、圆，往下弯"""
    at, d = np.asarray(at, float), np.asarray(aim, float); l = np.linalg.norm(d); y = unit(d)
    x = unit(np.cross(y, up)); z = np.cross(x, y)
    st = [(.16, .52), (.46, .94), (.76, 1.), (.95, .66)] if petal else [(.18, .62), (.44, 1.), (.76, .60)]
    v, f = [at], []
    bow = lambda h: z*(.10*l*np.sin(h*np.pi)) - np.array([0, 0, 1.])*droop*l*h*h
    for j, (h, w) in enumerate(st):
        p = at + d*h + bow(h)
        for i, (u, a) in enumerate([(1, 0), (0, -1), (-1, 0), (0, 1)]):
            v.append(p + width*w*(u*x + fold*a*z)); k = 1 + j*4 + i; b = 1 + j*4 + (i + 1) % 4
            f.append([0, b, k] if not j else [k - 4, b - 4, b, k])
            if j == len(st) - 1: f.append([k, b, 1 + 4*len(st)])
    v.append(at + d + bow(1.))
    side = np.array([.45, 0, .9])

    def tone(ctx, cur):
        p = np.asarray(ctx.pos, float) - at; u = p @ x; s = np.clip((p @ y)/l, 0, 1)
        cur = cur + (rgb(LEAF2) - cur)*(.62*aa_mask(-u*np.sign(x @ side + 1e-6), .002))[:, None]      # 向光的半边亮一阶
        cur = cur + (rgb(LO) - cur)*aa_mask(s - (.18 if petal else .10), .02)[:, None]*.7
        vein = np.abs(u) - .0026*(1 - .5*s)
        cur = cur + (rgb(VEIN) - cur)*(aa_mask(vein, .0013)*(s < (.60 if petal else .86)))[:, None]; e = np.interp(s, [0] + [q[0] for q in st] + [1], [.2] + [q[1] for q in st] + [.1])*width; return cur + (rgb(LO) - cur)*(smoothstep(-.012, -.003, np.abs(u) - e)*(.75 if petal else .25))[:, None]
    q = Part(name, v, f, skin=Skin(LEAF, tone, shade=0), bone=bone, dense=.45)
    pl = Puff([(-width, -.01, 1), (width, -.01, 1), (width, l, 1), (-width, l, 1)], at=at, dir=y, face=z)
    m.add(flat_decal(q, pl, res=56))


def bee(m, i, s, x, y, h):
    b = 'prop.bee'                                        # 两只共用一根骨头，绕着身子一高一低地飞
    stripe = lambda ctx, cur: cur + (rgb('#3a2d1e') - cur)*aa_mask(np.minimum(np.abs((ctx.pos[:, 0] - x)*s + .013) - .0046, np.abs((ctx.pos[:, 0] - x)*s - .0015) - .0040), .0012)[:, None]
    c = Clay(k=.003)
    c.ell((x, y, h), (.0255, .0165, .0175), bone=b, name='b'); c.ell((x + .0195*s, y, h + .002), (.0135, .0145, .0140), bone=b, name='h')
    c.cone((x - .020*s, y, h - .002), (x - .036*s, y, h - .006), .007, .0015, bone=b)
    p = c.build(f'bee{i}', Skin('#ffc94a', stripe, spots('#2b2018', [(x + .026*s, y - .014, h + .004, .0036)], both=False)), tris=64, voxel=.0042, face=False)
    p.bone, p.w, p.loose = b, None, True; m.add(p)
    for j, (dx, dz, t) in enumerate([(-.012, .026, 24), (.004, .029, -8)]):
        a = np.deg2rad(t*s); u = np.array([np.cos(a), 0, np.sin(a)]); w = np.array([-np.sin(a), 0, np.cos(a)]); o = np.array([x + dx*s, y + (.004 if j else -.004), h + dz])
        V = [o + u*.0115*np.cos(q) + w*.019*np.sin(q) for q in np.linspace(0, 2*np.pi, 8, endpoint=False)] + [o + (0, -.004, 0), o + (0, .004, 0)]
        F = [f for k in range(8) for f in ([8, k, (k + 1) % 8], [9, (k + 1) % 8, k])]
        wing = Part(f'bee{i}w{j}', V, F, skin=Skin('#e6f1df'), bone=b); wing.loose = True; wing.line = .6
        wing.uv = np.stack([.5 + .4*(np.array(V)[:, 2] - o[2])/.02, .3 + .2*(np.array(V)[:, 0] - o[0])/.02], 1); m.add(strip_decal(wing, bins=4))


def build():
    m = Mon('stonegarden', gait='biped', energy=.91, heaviness=1.48, plant=True, punch=True,
            arms_wide=True, attack_style='swipe', ear_soft=.45, faint_props='shrink')
    m.bone('body', None, (0, 0, .265), (0, 0, .576))
    m.bone('head', 'body', (0, -.120, .520), (0, -.173, .758))
    m.bone('leg.L', None, (.140, 0, .240), (.168, -.02, 0), both=True)
    m.bone('arm.L', 'body', (.262, .005, .590), (.372, -.060, .181), both=True)
    m.bone('ear.L', 'body', (0, .050, .730), (.0, .040, .925))
    # ---- 身子：胸前两块、肚子、腰侧、裤腰、领口两块、背上四块 ----
    sp = lambda *a: [((x, -1 if y is None else y, z), r) for x, z, r, *yy in a for y in [yy[0] if yy else None]]
    chest = two((.124, -.150, .474), (.122, .082, .094), (0, 9, 14), p=3.3, rnd=.02,
                paint=(moss(.017, sp((.30, .05, .026), (.45, .55, .013), (-.42, -.35, .013))), moss(.017, sp((-.05, -.10, .022), (.40, .30, .012), (-.45, -.45, .011)))))
    belly = Smooth((0, -.130, .355), (.108, .074, .070), p=3., paint=grey(sp((-.46, .05, .016), (0, .42, .010), (.50, -.10, .017), (.18, -.40, .008))))
    rib = two((.146, -.040, .382), (.076, .110, .078), (0, 12, 0), p=3., paint=moss(.013, [((.9, -.5, .1), .014)], axis='x'))
    belt = Smooth((0, -.004, .268), (.180, .146, .058), p=3.2, paint=moss(0, regs=[(lambda q, P: .034 - q[:, 2], HI)], up=(.4, -.3)))
    crotch = Smooth((0, -.088, .222), (.094, .066, .044), (-10, 0, 0), p=3., paint=moss(0, up=(.9, -.2), regs=[
        (lambda q, P: poly_sd(q[:, 0], q[:, 2], [(-.050, .008), (-.036, .034), (.036, .034), (.050, .008)]), LEAF2)]))
    collar = two((.150, -.012, .624), (.108, .134, .118), (0, 26, 0), p=2.9,
                 paint=(moss(0, [((.1, -.9, .75), .016), ((.35, .5, .9), .018), ((-.1, .2, 1), .012)], regs=[(lambda q, P: q[:, 0] + .062, GREY)]),
                        moss(0, [((.3, -.6, .9), .013), ((-.3, .4, 1), .017)], regs=[(lambda q, P: .062 - q[:, 0], GREY)])))
    back = two((.106, .100, .585), (.112, .082, .108), (0, 0, -10), p=3.3,
               paint=(moss(.015, [((-.3, 1, .35), .022), ((.35, 1, -.2), .013), ((.1, 1, -.55), .010)]), moss(.015, [((.25, 1, -.35), .020), ((-.35, 1, .5), .012)])))
    low = two((.098, .090, .420), (.104, .076, .072), (0, 0, -8), p=3.3,
              paint=(moss(.014, [((.3, 1, .1), .014)]), moss(.014, [((-.25, 1, .25), .016), ((.4, 1, -.3), .010)])))
    core = [dark((0, -.02, .50), (.17, .12, .17), INK), dark((0, .0, .34), (.15, .11, .10), INK), dark((0, -.10, .56), (.115, .10, .07), INK)]
    knob = Stone((.104, -.036, .738), (.044, .040, .030), (0, 14, 20), 5, pal=STONE, cracks=0)
    sh = Smooth((.290, -.014, .588), (.108, .116, .120), p=2.35, paint=moss(0, [((-.12, -1, .28), .022), ((.42, -1, -.18), .017), ((-.30, -1, -.42), .020), ((.05, -1, -.10), .008), ((.2, -1, -.62), .010),
                                                                               ((.3, 1, .3), .020), ((-.2, 1, -.2), .013)],
                                                                         regs=[(lambda q, P: q[:, 0] + .066, GREY)]))
    body = group(m, 'body', chest + [belly] + rib + [belt, crotch] + collar + back + low + [knob], bone='body', tris=880, shade=0, near=[sh, flipx(sh)], ink=INK, core=core, seam_w=.0075, voxel=.0090)
    # ---- 胳膊 ----
    upper = Smooth((.318, -.008, .462), (.060, .064, .075), (0, -8, 0), p=2.7, paint=grey())
    group(m, 'arm.L', [sh, upper], bone='arm.L', tris=170, shade=0, near=collar[:1] + rib[:1], ink=INK, both=True, voxel=.0090, seam_w=.0075, core=[dark((.262, .0, .560), (.06, .06, .07), INK)])
    guard = Smooth((.374, -.036, .345), (.078, .090, .108), (0, -14, 0), p=2.9, paint=moss(0, [((.3, -1, -.62), .014), ((1, .1, .2), .016), ((.4, 1, .2), .020), ((-.1, 1, -.35), .012)],
                   regs=[(lambda q, P: q[:, 0] + .048 - .018*np.cos(q[:, 2]*40), GREY), (lambda q, P: q[:, 2] + .080, GREY)]))
    brace = Smooth((.322, -.018, .350), (.070, .080, .098), (0, -8, 0), p=3., paint=grey())
    fist = Smooth((.352, -.044, .208), (.092, .090, .076), (0, -4, 0), p=2.7, paint=moss(0, [((-.05, -1, .15), .024), ((.55, -1, .1), .012), ((.15, -1, -.45), .011), ((.2, 1, .2), .020)],
                  regs=[(lambda q, P: .052 - q[:, 2], GREY)]))
    fing = [Smooth((.290 + .044*i, -.086 + .004*abs(i - 1), .118 + .003*i), (.0255, .046, .043), (8, 0, 0), p=2.6, paint=grey(up=(.35, -.5))) for i in range(4)]
    thumb = Smooth((.268, -.104, .180), (.030, .038, .052), (0, 14, 0), p=2.6, paint=grey(up=(.35, -.5)))
    gem = Stone((.408, -.126, .312), (.031, .020, .036), (0, -14, 20), 11, pal=STONE, cracks=0, edges=8)
    group(m, 'fist.L', [guard, brace, fist] + fing + [thumb, gem], bone='arm.L', tris=380, shade=0, near=[upper], ink=INK, both=True, voxel=.0088, seam_w=.0072, core=[dark((.36, -.03, .275), (.07, .07, .05), INK)])
    # ---- 腿：大腿、护膝、小腿、脚尖四截分开 ----
    thigh = Smooth((.146, -.004, .205), (.074, .088, .068), (0, -12, 0), p=2.6, paint=moss(0, [((.3, -1, .2), .008), ((-.2, 1, 0), .014)], regs=[(lambda q, P: -(q[:, 0] - .040), GREY)]))
    knee = Smooth((.178, -.088, .162), (.046, .034, .047), (0, 0, 8), p=3.2, paint=grey(regs=[(lambda q, P: .034 - q[:, 0], GLO)]))
    shin = Smooth((.166, .004, .080), (.078, .082, .078), p=4., paint=moss(0, [((.75, -1, .1), .014), ((.95, -.4, -.35), .011), ((-.2, 1, .1), .018), ((.5, 1, -.4), .011)], regs=[(lambda q, P: .054 - q[:, 2], GREY)], up=(.35, -.6)))
    ring = Smooth((.166, -.052, .044), (.072, .062, .050), p=2.6, paint=grey())
    toe = Smooth((.166, -.082, .034), (.062, .054, .036), p=2.5, paint=moss(0, up=(.25, -.5)))
    group(m, 'leg.L', [thigh, knee, shin, ring, toe], bone='leg.L', tris=300, shade=0, near=[belt, crotch], ink=INK, both=True, voxel=.0088, seam_w=.0072)
    # ---- 头：上面一顶青苔盔，前面一张浅色的脸，两边是灰石颊板，下巴平平的 ----
    MX = [(-x, z) for x, z in MASK[::-1]] + MASK; DZ = -.030                    # 头整个往领口里坐低一点

    def visor(s, P, cur):
        t = moss(0, [((-.05, -1, .84), .022), ((.42, -1, .80), .010), ((.24, -1, .62), .009), ((-.55, -.9, .55), .007), ((.5, .9, .4), .024), ((-.3, 1, .1), .016), ((-.7, .6, .6), .012)], up=(.6, -.9))(s, P, cur)
        x, y, z = (P - (0, 0, DZ)).T; f = y < -.215
        side = np.maximum(z - .655 + .25*np.maximum(y + .20, 0), y + .070)     # 颊板：耳朵下面到下巴
        m1 = aa_mask(side, .0014)[:, None]; g = np.where((z < .575)[:, None], rgb(GLO), rgb(GREY)); t = t*(1 - m1) + g*m1
        t = t + (rgb(INK) - t)*aa_mask(np.abs(side) - .0030, .0014)[:, None]
        d = np.where(f, poly_sd(x, z, MX), .5); m1 = aa_mask(d, .0014)[:, None]
        jaw = np.interp(x, [p[0] for p in MOUTH], [p[1] for p in MOUTH])
        c = np.where((z < jaw)[:, None], rgb(PALE2), rgb(PALE)); c = np.where((z < .548)[:, None], c*.90, c)
        t = t*(1 - m1) + c*m1
        t = t + (rgb(INK) - t)*aa_mask(np.where(f, np.abs(d) - .0036, .5), .0014)[:, None]
        return t + (rgb(INK) - t)*aa_mask(np.where(f, line_sd(x, z, MOUTH, .0036), .5), .0014)[:, None]
    skull = Smooth((0, -.206, .662 + DZ), (.139, .142, .128), p=2.45, paint=visor)
    jawb = Smooth((0, -.220, .584 + DZ), (.123, .126, .066), p=2.9, paint=visor)
    skull.seam = jawb.seam = .02
    group(m, 'head', [skull, jawb], bone='head', tris=340, shade=0, ink=INK, voxel=.0085, dense=1.4, k=.03, extra=[lambda ctx, cur: visor(skull, np.asarray(ctx.pos, float), cur)])
    eye = lambda cv, s: eye_art(cv, s, .0215, .0285, sclera='#26361f', ink=INK, iris='#1d2b19', ir=(.020, .027), pupil='#141f12', pr=(.016, .022), low='#7f9b68', rim=.003,
                                hl=((-.30, .42, .42, .36), (.32, -.45, .15, .13)))
    face_on(m, [skull, jawb], eye, PALE, INK, z=.669 + DZ, gap=.074, size=(.050, .067))
    # ---- 叶子 ----
    for s in (-1, 1):
        arm = 'arm.L' if s > 0 else 'arm.R'; S = lambda p: (p[0]*s, p[1], p[2])
        for i, (d, w) in enumerate([((.066, .010, .098), .034), ((.004, -.030, .098), .026), ((.080, -.030, .016), .029), ((.056, -.050, -.030), .024)]):
            leaf(m, f'sprig{s}_{i}', S((.335, -.048, .650)), S(d), w, arm)
        for i, (d, w) in enumerate([((.050, -.010, .140), .034), ((.100, .000, .062), .032), ((-.030, -.030, .092), .024)]):
            leaf(m, f'wrist{s}_{i}', S((.402, -.106, .318)), S(d), w, arm)
    # 头后面左边一丛、右肩后面一丛（原画两边不一样）
    for i, (at, d, w) in enumerate([((-.050, -.060, .745), (-.040, .010, .165), .040), ((-.065, -.060, .740), (-.140, .010, .085), .036), ((-.080, -.050, .725), (-.120, .010, .010), .026), ((-.020, -.040, .750), (.030, .020, .105), .026),
                                    ((.170, .060, .720), (.008, .030, .128), .032), ((.190, .060, .720), (.106, .030, .106), .040), ((.195, .060, .715), (.118, .040, .012), .028),
                                    ((-.150, .085, .690), (-.070, .060, .120), .040), ((-.165, .085, .680), (-.120, .060, .030), .032), ((.060, .120, .700), (.020, .085, .100), .036)]):
        leaf(m, f'top{i}', at, d, w, 'body')
    # 右肩后面一小团苔藓
    B = lambda at, r: Smooth(at, (r, r, r*.9), p=2., paint=panel(LO, MOSS, '#44662e', INK, up=(.25, -.5)))
    group(m, 'bush', [B((.128, .050, .712), .034), (B((.160, .030, .738), .036)), B((.198, .050, .728), .038), B((.166, .085, .735), .036), B((.232, .066, .706), .028), B((.060, .070, .722), .026)],
          bone='body', tris=110, shade=0, ink=INK, voxel=.0085, seam_w=.0055)
    # ---- 花：长茎、六片又宽又圆的花瓣，花面朝前上方 ----
    st = Clay(k=.01); st.tube([(.010, .100, .690), (.022, .092, .780), (.020, .078, .905)], r=[.020, .0135, .0125], samples=8, bone='ear.L', name='stem')
    p = st.build('stem', Skin(LO, spots(MOSS, [(.004, .045, .80, .008)])), tris=54, voxel=.0075, face=False); p.bone, p.w = 'ear.L', None; m.add(p)
    for s, d in ((-1, (-.112, -.030, .040)), (1, (.108, -.030, .030))):
        leaf(m, f'bud{s}', (.020, .088, .778), d, .028, 'ear.L')
    c0 = np.array([.020, .070, .925]); n = unit(np.array([0, -.62, .78])); ex = np.array([1., 0, 0]); ey = np.cross(n, ex)
    for i in range(6):
        a = np.pi*(i + .5)/3; d = ex*np.sin(a) + ey*np.cos(a)
        leaf(m, f'petal{i}', c0 + d*.018 + n*(.002*(i % 2)), d*.132 + n*(.006 + .010*(i % 2)), .060, 'ear.L', fold=.16, droop=.20, up=tuple(-n), petal=True)
    e = Clay(k=.004); e.ell(tuple(c0 + n*.012), (.044, .036, .026), bone='ear.L', rot=(38, 0, 0), name='heart')
    p = e.build('heart', Skin('#dfe8d8', lambda ctx, cur: cur + (rgb(GREY) - cur)*aa_mask((np.asarray(ctx.pos, float) - c0) @ n - .020, .003)[:, None]), tris=70, voxel=.007, face=False)
    p.bone, p.w = 'ear.L', None; m.add(p)
    m.bone('prop.bee', 'body', (.095, -.085, .680), (.095, -.085, .723))
    bee(m, 0, 1, -.265, -.085, .845); bee(m, 1, -1, .455, -.085, .515)
    trim_decals(m)

    def glance(cw):
        # 原画的脸比身子更朝着看画的人：待机开头往那边看一眼
        if cw.name != 'idle': return
        for f in range(1, cw.span + 2):
            k = float(smoothstep(4, 13, f)*(1 - smoothstep(34, 46, f)))
            if k > 0: add_turn(cw, 'head', f, (0, 0, 1), 8*k)
    return clip_tweak(m, glance)
