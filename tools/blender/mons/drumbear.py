# 战鼓熊：抬起嘴角露齿，两臂外缘各有四道橙纹，摊开的掌心有四块肉垫
from kit import *

FUR, MILK, INK, PAD = '#aa7a69', '#ded1cc', '#60341c', '#ff884f'
MASK = [(0, .169), (.122, .191), (.199, .282), (.187, .447), (.105, .604),
        (.154, .685), (.144, .762), (.079, .791, 1), (.043, .813), (0, .828)]


def arm_bands(ctx, col):
    # 按上臂到手腕的弧线定位外缘。横纹越接近手臂内侧越细，前后两端都收尖
    x, y, z = ctx.pos.T
    x = abs(x)
    u = np.clip((.59 - z) / .27, 0, 1)
    a = np.arctan2(y+.023+.12*u*u, x-.19-.142*u)
    d = np.full(len(x), 1.)
    for i, height in enumerate((.587, .524, .455, .393)):
        w = np.maximum(0., 1 - (a/1.49)**2)
        h = height - (.024-i*.013) * a*a
        d = np.minimum(d, np.maximum(abs(z-h) - .018*w, .04*(abs(a)-1.49)))
    t = aa_mask(d, .003)[:, None]
    return col*(1-t) + rgb(PAD)*t


def scarf(m):
    wool = Clay(k=.016)
    wool.tube([(.181*np.sin(a), -.047-.191*np.cos(a), .634-.067*np.cos(a))
               for a in np.linspace(0, 2*np.pi, 21)], r=.057, samples=28, bone='body')
    wool.ell((0, -.282, .562), (.055, .047, .049), bone='body', name='knot')
    def weave(ctx, col):
        x, y, z = ctx.pos.T
        a = np.arctan2(x, -.047-y)
        h = z-.634+.067*np.cos(a)
        t = aa_mask(np.cos(6*a)+.35, .09)[:, None]
        dye = col*(1-t)+rgb(PAD)*t
        k = aa_mask(abs(h+.009*np.cos(a*5))-.006, .002)[:, None]
        return dye*(1-.59*k)+rgb(INK)*.59*k
    m.add(wool.build('scarf', Skin('#925d48', weave, prim_color(wool.prim_id('knot'), PAD),
                     strokes('#883c20', [[(-.013, -.324, .571), (-.004, -.323, .591), (.016, -.31, .61)]],
                             w=.006, both=False, depth=.056)),
                     tris=459, face=False))
    flap = Puff([(-.033, -.02), (.033, -.02), (.044, .16), (.036, .171), (-.032, .187), (-.043, .174)],
                at=(.026, -.266, .548), dir=(.301, -.073, -1), face=(.18, -1, 0),
                thick=.044, rim=.009, bend=3)
    m.add(flap.part('flap.L', Skin('#a16e56',
          flap.fill(PAD, [(-.06, .073, 1), (.06, .056, 1), (.06, .106, 1), (-.06, .123, 1)]),
          flap.line(INK, [(0, 0), (.009, .037), (.011, .097)], .004)),
          bone='body', tris=135), both=True)


def build():
    m = Mon('drumbear', gait='biped', energy=.93, heaviness=1.36, ear_soft=.48,
            plant=True, arms_wide=True, attack_style='swipe')
    m.bone('body', None, (0, 0, .14), (0, -.041, .64))
    m.bone('head', 'body', (0, -.041, .64), (0, -.084, .967))
    m.bone('leg.L', None, (.16, 0, .213), (.176, -.015, 0), both=True)
    m.bone('arm.L', 'body', (.192, -.018, .596), (.337, -.155, .304), both=True)
    c = Clay(k=.045)
    c.bean([(.126, 0, 0), (.341, .26, .232), (.411, .254, .228), (.567, .238, .195),
            (.725, 0, 0, -.044)], bone='body', name='body')
    c.ell((0, -.076, .791), (.198, .2, .176), bone='head', name='head')
    c.ell((0, -.124, .742), (.191, .145, .124), bone='head', name='chin')
    c.ell((0, -.233, .732), (.114, .071, .079), bone='head', name='snout')
    c.tube([(.146, 0, .228), (.169, -.002, .143), (.174, -.009, .073)],
           r=[.125, .116, .087], samples=9, bone='leg.L', both=True, name='leg.L', k=.029)
    pr = (.106, .131, .062)
    pc = (.178, -.036, .057)
    c.ell(pc, pr, bone='leg.L', k=.021, both=True, name='paw.L')
    skin = Skin(FUR, patch(MILK, shape='front', c=(0, 0, 0), depth=.02,
                           poly=smooth_poly(MASK, sym=True)),
                strokes(INK, paw_toes(pc, pr, h=.77, spread=.64), w=.006))
    body = m.add(c.build('body', skin, tris=1688, face=False))
    face(m, body, style='bead', at=(0, -.27, .817), size=(.084, .085), gap=.073,
         iris='#965a31', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=FUR)
    eyes_paint(m, iris='#704328', pupil='#542d14', rim=INK, iris_r=.74, look=(-.11, -.082),
               cut=.406, slope=.42, line=.174)
    up = [(-.065, .008), (-.018, -.005), (.046, .001), (.093, .026)]
    low = [(.093, .026), (.074, -.026), (.016, -.046), (-.036, -.039), (-.065, .008)]
    m.add(lit(face_draw(body, (0, -.301, .716), [
        ('fill', up+low[1:-1], '#fffdf3'), ('line', up, .008, INK),
        ('line', low, .0085, INK), ('line', [(0, .03), (.003, -.002)], .005, INK),
        ('line', [(.082, .028), (.093, .029), (.101, .021)], .007, INK),
        ('line', [(.04, -.018), (.059, -.012), (.069, -.014), (.089, .001)], .004, INK),
        ('line', [(-.053, -.015), (-.042, -.022), (-.022, -.025)], .004, INK)], n=10, offset=.0036), .62))
    nose = Clay(k=.014)
    nose.ell((0, -.303, .767), (.039, .025, .021), bone='head')
    nose.ell((0, -.303, .756), (.025, .021, .019), bone='head')
    m.add(nose.build('nose', Skin('#784934', patch('#d3a78c', shape='front', c=(-.006, -.322, .775),
                     r=(.019, .004), depth=.05)), tris=108, voxel=.004, face=False))
    m.parts[-1].line = 0
    ear = Puff([(-.059, -.014), (-.075, .043), (-.055, .097), (-.003, .12),
                (.052, .098), (.075, .046), (.06, -.013), (0, -.031)],
               at=(.137, -.065, .894), dir=(.52, .04, 1), face=(.27, -1, .048),
               thick=.093, rim=.017, cup=.13, size=.83)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(0, .107), both=True)
    inside = [(0, -.004), (.038, .03), (.029, .068), (0, .08), (-.034, .062), (-.038, .02)]
    m.add(ear.part('ear.L', Skin(FUR, ear.fill(INK, inside, sides='front'),
          ear.fill(PAD, [(x*.79, y*.78+.006) for x, y in inside], sides='front')),
          bone='ear.L', tris=148), both=True)


    def fingers(hand):
        for i, (x, y, z, r) in enumerate([(.26, -.204, .31, .041), (.297, -.182, .266, .046),
                                         (.345, -.166, .259, .047), (.39, -.142, .273, .043)]):
            hand.ell((x, y, z), (r, r, r), k=.012, bone='arm.L', name=f'toe{i}')
    # 左掌内扣，右掌向前摊开，指垫与掌垫各有一圈深边
    seams = strokes(INK, [[(.284, -.222, .27), (.289, -.222, .29), (.301, -.222, .302)],
                          [(.322, -.214, .235), (.322, -.214, .267), (.331, -.214, .282)],
                          [(.373, -.195, .239), (.381, -.195, .26), (.38, -.195, .281)]],
                    w=.005, depth=.061, both=False)
    arm = limb(body, [(.179, -.018, .576), (.263, -.044, .504), (.333, -.084, .412),
                      (.342, -.143, .326)], r=[.108, .108, .108, .102], skin=Skin(FUR, arm_bands, seams),
               more=fingers, voxel=.009, tris=548)
    palm = arm.mirrored()
    pads = [patch(PAD, shape='front', c=(-x, -.212, z), r=(r, r*1.13),
                  edge_col=INK, edge_w=.008, back_cut=.12, depth=.068, soft=.0015)
            for x, z, r in [(.336, .334, .033), (.299, .266, .014),
                            (.344, .254, .014), (.387, .273, .014)]]
    palm.skin = Skin(FUR, arm_bands, *pads)
    m.add(arm)
    m.add(palm)
    scarf(m)

    # 先屈肩蓄势，左拳借转腰前送，右掌收在肋边
    def strike(cw):
        if cw.name != 'attack':
            return
        for f in range(1, cw.span + 2):
            t = (f - 1) / cw.span
            wind = np.sin(np.pi * min(1, t/.51)) ** 2
            beat = np.sin(np.pi * np.clip((t-.31)/.56, 0, 1)) ** 2
            cw.set(f, 'arm.L', rot=[((1, 0, 0), np.radians(31*wind-73*beat)),
                                    ((0, 0, 1), np.radians(12*wind-14*beat))])
            cw.set(f, 'arm.R', rot=[((1, 0, 0), np.radians(-18*wind+25*beat))])
    return clip_tweak(m, strike)
