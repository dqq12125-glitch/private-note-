# 柔道熊猫。头占四成多，领巾上面留一截白下巴；手臂从肩膀斜斜垂下来，四根手指收在胯边。
from kit import *
from kit.face import VectorCanvas
from mons.piratekit import bandana, scaled, seat, trim
from mons._swim44 import P, X, Y, Z, _settle

WHITE, BLACK, INK = '#f5f6f8', '#3b3e48', '#111c2b'


def judo(cw):
    for f in range(1,cw.span+2):
        u=(f-1)/cw.span
        p=P(cw,f)
        if cw.name=='idle':
            p('head',(X,5+3*np.sin(2*np.pi*u)))
        n=cw.name
        if n in ('attack','happy','cast'):
            # 先提臂护胸，再送右拳，左拳留在身前
            guard=np.interp(u,[0,.26,.51,.69,1],[0,1,.73,.7,0])
            drive=np.interp(u,[0,.32,.52,.62,1],[0,0,1,.9,0])
            h=np.sin(np.pi*u)**2
            for b,s in [('L',1),('R',-1)]:
                if n=='attack':
                    p('arm.'+b,(X,-54*guard-(49 if s<0 else 5)*drive),(Y,9*s*guard),
                      loc=(0,-.045*drive if s<0 else 0,.01*guard))
                else:
                    p('arm.'+b,(Y,-s*(77 if n=='happy' else 31)*h),(X,-41*h))
            if n=='attack':
                p('body',(Z,22*drive-8*guard),(X,12*drive))
                p('head',(Z,-17*drive),(X,-6*drive))
        if n in ('walk','run'):
            for b,s in [('L',1),('R',-1)]:
                p('arm.'+b,(X,s*(29 if n=='walk' else 46)*np.cos(2*np.pi*u)-6))
    _settle(cw,range(1,cw.span+2),lambda u:(.005 if cw.name=='walk' else .002)+(.18*max(0,1-((u-.53)/.31)**2) if cw.name=='happy' else 0))
    cw._exact_bones.add('root')


def panda_eye(side=1, size=192):
    """白眼圈里一颗近黑的大眼珠，下沿一弯细细的灰，左上大亮点、右下小亮点"""
    cv = VectorCanvas(size, size, aa=4)
    base = cv.sd_ellipse(0, 0, .89, .90)
    cv.fill(base, '#fdfdfe')
    cv.push_clip(base)
    cv.fill(cv.sd_ellipse(0, .98, 1.0, .30), '#c4c6d4', alpha=.8, soft=.04)
    # 眼珠偏向鼻子一点，外侧露一弯眼白
    ix = -side*.12
    cv.fill(cv.sd_ellipse(ix, -.03, .585, .70), INK)
    cv.fill(cv.sd_ellipse(ix, -.06, .515, .61), '#56616f')
    cv.fill(cv.sd_ellipse(ix, .12, .54, .58), '#1d2733', soft=.02)
    cv.fill(cv.sd_ellipse(ix-.17, .25, .215, .225), '#ffffff')
    cv.fill(cv.sd_ellipse(ix+.25, -.30, .095, .11), '#f4f6fa')
    cv.pop_clip()
    cv.stroke(base, INK, width=.10)
    return cv.render()


def smile():
    """方圆的黑鼻头，人中一直连到唇线；咧嘴露一排白牙，牙上只有一道细缝"""
    lip = [(-.086, .017), (-.072, -.002), (-.048, -.011), (-.022, -.008), (0, .003), (.022, -.008), (.048, -.011), (.072, -.002), (.086, .017)]
    jaw = [(.078, -.004), (.064, -.036), (.036, -.057), (0, -.063), (-.036, -.057), (-.064, -.036), (-.078, -.004)]
    inn = [(.066, -.015), (.055, -.034), (.031, -.049), (0, -.054), (-.031, -.049), (-.055, -.034), (-.066, -.015)]
    s = [('fill', lip[1:-1]+jaw, INK),
         ('fill', [(-.048, -.017), (-.022, -.014), (0, -.004), (.022, -.014), (.048, -.017)]+inn, '#ffffff'),
         ('line', [(-.046, -.031), (-.030, -.036), (-.016, -.034)], .0030, INK), ('line', [(.020, -.035), (.034, -.033), (.048, -.027)], .0030, INK),
         ('line', lip, .0088, INK), ('line', [(.080, .008), (.090, .019), (.099, .018)], .0065, INK),
         ('line', [(-.080, .008), (-.088, .017)], .0065, INK),
         ('line', [(0, .026), (0, .002)], .0066, INK, 0),
         ('fill', [(-.046, .052), (-.031, .061), (.031, .061), (.046, .052), (.034, .031), (0, .020), (-.034, .031)], INK),
         ('fill', [(-.040, .051), (-.028, .056), (.028, .056), (.040, .051), (.030, .034), (0, .025), (-.030, .034)], '#2b2f3a'),
         ('oval', (-.003, .051, .023, .0040), '#8b93a4')]
    return s


# 臀线：离中线越远越高，前后一样，连着绕胯一圈；胸线：从领巾贴着手臂内侧落到腋下
HIP = [(0, .152), (.03, .154), (.068, .166), (.107, .186), (.15, .216), (.187, .247), (.213, .268), (.25, .278)]
RIB = [(.39, .192), (.44, .180), (.48, .166), (.53, .156), (.60, .150)]


def markings(ctx, col):
    x, y, z = ctx.pos.T
    x = np.abs(x)
    n = np.abs(ctx.nrm[:, 0])*np.sign(ctx.nrm[:, 0]*ctx.pos[:, 0]+1e-9), ctx.nrm[:, 2]
    def true(f, gx, gz):
        """斜着看过去的面上线也一样粗：按皮肤的朝向换算成沿皮肤走的距离"""
        k = gx*n[0]+gz*n[1]
        return f/np.sqrt(np.maximum(gx*gx+gz*gz-k*k, .02))
    # 眼周黑斑：外下斜的蛋形
    v, u = z-.768, x-.107
    d = ((u+.36*v)/.072)**2+((v-.18*u)/.084)**2-1
    eye = np.where(y < -.04, .040*d, 1)
    foot = z-.074-.006*np.cos(x*30)
    hx, hz = np.array(HIP).T
    zl = np.interp(x, hx, hz)
    sl = (np.interp(x+.004, hx, hz)-np.interp(x-.004, hx, hz))/.008
    hip = true(np.abs(z-zl), -sl, 1)-.0078
    rz, rx = np.array(RIB).T
    rib = np.where((z > .395) & (z < .60), true(np.abs(x-np.interp(z, rz, rx)), 1, 0)-.0085*smoothstep(.39, .44, z), 1)
    col = mix(col, INK, aa_mask(np.minimum(hip, rib), .002)[:, None])
    col = mix(col, INK, aa_mask(foot-.0065, .002)[:, None])
    col = mix(col, BLACK, aa_mask(np.minimum(eye, foot), .002)[:, None])
    tip = np.where(y < -.17, np.hypot(x/.030, (z-.722)/.016)-1, 1)*.02          # 鼻头底下的皮也是黑的
    return mix(col, '#2b2f3a', aa_mask(tip, .002)[:, None])


def build():
    m = Mon('judopanda', gait='biped', habit='look', energy=.92, heaviness=1.12,
            attack_style='swipe', plant=True, arms_wide=True, ear_soft=.37)
    m.bone('body', None, (0, .020, .195), (0, .030, .575))
    m.bone('head', 'body', (0, .030, .575), (0, .010, .93))
    m.bone('leg.L', None, (.112, .035, .215), (.124, .030, .012), both=True)
    m.bone('arm.L', 'body', (.165, .050, .535), (.285, .035, .215), both=True)
    c = Clay(k=.042)
    c.bean([(.140, 0, 0), (.165, .118, .111, .025), (.205, .184, .168, .022), (.26, .212, .191, .022), (.33, .218, .195, .022),
            (.42, .207, .181, .025), (.50, .190, .157, .034), (.56, .174, .139, .046), (.63, 0, 0)], name='torso', bone='body')
    c.ell((0, .016, .796), (.217, .190, .184), bone='head', name='head')
    c.ell((0, .008, .706), (.231, .187, .122), bone='head', name='cheeks', k=.05)
    c.ell((0, -.138, .697), (.088, .086, .060), bone='head', name='snout', k=.030)
    c.ell((0, -.206, .716), (.036, .024, .024), bone='head', name='nose', k=.028)
    pr = (.094, .108, .049)
    pc = leg(c, (.121, .036, .205), (.136, .052, 0), r=(.096, .083), paw=pr, bone='leg.L', crease=.30, paw_k=.018)
    toes = paw_toes(pc, pr)
    body = m.add(c.build('body', Skin(WHITE, markings, strokes(INK, toes, w=.0065)), tris=1750, face=False, voxel=.0105))
    face(m, body, style='bead', at=(0, -.20, .766), size=(.095, .097), gap=.103, pupil=INK, rim=INK,
         mouth=None, cheek=None, iris='#40536a', skin_col=BLACK)
    eyes_paint(m, painter=panda_eye)
    m.add(trim(lit(face_draw(body, (0, -.260, .682), smile(), offset=.0046, px=1500), .8)))
    seat(m, body, ('eye.L', 'eye.R', 'mouth'))
    # 耳朵是薄薄的圆片，朝外转三十几度
    ear = Puff([(-.052, -.056), (.030, -.060), (.071, -.026), (.081, .022), (.066, .066), (.026, .092), (-.022, .092), (-.062, .064), (-.076, .016), (-.074, -.030)],
               at=(.182, .046, .914), dir=(.10, .04, 1), face=(.58, -.80, .06), thick=.076, rim=.012, cup=.012)
    m.bone('ear.L', 'head', (.162, .046, .872), ear.at(.02, .075), both=True)
    ring = lambda q: [(.006+q*np.cos(a), .016+q*1.02*np.sin(a)) for a in np.linspace(0, 2*np.pi, 11)[:-1]]
    m.add(ear.part('ear.L', Skin(BLACK, ear.edge('#565b67', .010), ear.fill(INK, ring(.047), sides='front'), ear.fill('#262a35', ring(.040), sides='front')),
                   bone='ear.L', tris=200, voxel=.0066), both=True)
    bandana(m, body, (0, .046), .598, .036, .036, (.138, .202), line=INK, colors=('#3f424d', '#1c212d', '#646977'), fat=.018, knot=.98, drop=.018, segs=24,
            tails=dict(len=.150, wide=.046, spread=.46, out=.070))
    # 手臂：肩膀圆圆地从身侧下来，越往下越粗；手心朝身子，四指并着
    skin = [spots(BLACK, [(.246, .018, .548, .027), (.206, -.004, .512, .017), (.258, .008, .492, .018), (.348, .022, .388, .023), (.306, -.028, .376, .023),
                          (.344, -.012, .340, .024), (.250, .104, .545, .024), (.268, .110, .503, .016), (.332, .102, .392, .020), (.342, .096, .345, .018)],
                  both=False, stretch=(1, 1, 1.22))]
    def glove(ctx, col):
        x, y, z = ctx.pos.T
        # 肘线：外高里低，中间一道小弯，前后闭合
        u = np.clip((x-.215)/.11, 0, 1)
        zl = .407+.066*smoothstep(.22, .80, u)
        d = np.maximum(np.abs(z-zl)*(1-.45*np.exp(-((u-.5)/.22)**2))-.0050, 0)-.0012
        cuff = z-.304-.016*np.cos((x-.300)*24)
        col = mix(col, INK, aa_mask(d, .0018)[:, None])
        col = mix(col, INK, aa_mask(cuff-.0065, .002)[:, None])
        return mix(col, BLACK, aa_mask(cuff, .002)[:, None])
    fx = [(.268, -.004), (.304, -.018), (.339, -.008), (.357, .030)]
    def hand(q):
        for x, y in fx:
            q.ell((x, y+.012, .200), (.0225, .029, .039), bone='arm.L', k=.007)
        q.ell((.312, .034, .250), (.061, .070, .055), bone='arm.L', k=.014)
        q.tube([(.260, .006, .285), (.239, -.016, .236)], r=[.024, .021], bone='arm.L', k=.010)
    cut = lambda A, B: [((A[0]+B[0])/2, (A[1]+B[1])/2-.018, h) for h in (.236, .212, .184)]
    gaps = [cut(fx[i], fx[i+1]) for i in range(3)]
    gaps.append([(.256, -.018, .278), (.258, -.024, .250), (.256, -.014, .222)])
    arm = limb(body, [(.140, .062, .560), (.216, .064, .492), (.270, .056, .410), (.303, .046, .335), (.312, .038, .270)],
               r=[.054, .064, .069, .073, .063], bone='arm.L', skin=Skin(WHITE, *skin, glove, strokes('#10151f', gaps, w=.0052, depth=.03, both=False)),
               tris=480, more=hand, voxel=.0078, reach=.024, until=.35)
    v, n = np.asarray(arm.v, float), np.asarray(arm.n, float).copy()
    for f in arm.f:                                                  # 埋在肩膀里的那几片，借来的法线朝反了就用自己的
        k = np.cross(v[f[1]]-v[f[0]], v[f[2]]-v[f[0]])
        if k @ n[list(f)].mean(0) <= 0:
            n[list(f)] = unit(k[None])[0]
    arm.n = n
    m.add(arm, both=True)
    return clip_tweak(tex_dense(m, {'ear*': .85, 'arm*': 1.0, 'scarf': .8, 'knot': .8}), judo)
