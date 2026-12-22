# 夹夹蟹：按原画做圆耳、短爪、长尾和蓝金相间的盘绕螺壳
from kit import *
from kit.parts import _tube_mesh, _wrap_part

RED, DEEP, INK, PALE, PINK = '#e85950', '#be3a43', '#582221', '#ffe9d1', '#ffceba'
BLUE, GOLD, EDGE = '#619bb8', '#d5ad7f', '#28526d'
MASK = [(0, .116), (.092, .142), (.144, .234), (.153, .348), (.114, .479),
        (.18, .523), (.211, .585), (.194, .636), (.128, .658), (0, .65)]
TAIL = [(0, .144, .267), (.056, .329, .212), (.134, .48, .255), (.18, .576, .35)]


def shell(ctx, col):
    # 用侧面的极角和纬度一起定螺线，穿过两半壳的交界仍是同一条纹
    x, y, z = ctx.pos.T
    a = np.arctan2(z-.639, y-.274)
    b = np.arctan2(np.hypot((z-.639)/.36, (y-.274)/.347), abs(x)/.31)
    phase = a+8.85*b+.37
    rings = np.sin(phase*.5)**2
    sectors = np.cos(4*a+1.45*np.cos(b*2))
    def layer(c, d, soft):
        t = aa_mask(d, soft)[:, None]
        col[:] = col*(1-t)+rgb(c)*t
    layer(GOLD, np.maximum(sectors, .29-b), .045)
    layer('#366381', np.maximum(abs(sectors)-.085, .24-b), .03)
    layer('#41738e', rings-.1, .095)
    layer(EDGE, rings-.023, .014)
    layer(EDGE, np.maximum(abs(b-.32)-.021, .36-np.cos(phase)), .013)
    layer('#94cadd', np.maximum(abs(rings-.42)-.07, .17-sectors), .045)
    return col


def nails(m, at, axis, bone):
    for i in (-1, 0, 1):
        origin = np.array(at)+(.034*i, .009*abs(i), .006*abs(i))
        geo = _tube_mesh([origin, origin+np.multiply(axis, .56), origin+axis],
                         [.018, .016, .004], segs=6, samples=4, round_cap=0)
        m.add(strip_decal(_wrap_part(f'nail{i}.'+bone, *geo, Skin(PINK), bone=bone), bins=8), both=True)


def build():
    m = Mon('pinchy', gait='biped', heaviness=1.15, energy=.86, attack_style='lunge',
            arms_wide=True, ear_soft=.85, tail_wag=.58, plant=True)
    m.bone('body', None, (0, .015, .142), (0, -.044, .495))
    m.bone('head', 'body', (0, -.044, .495), (0, -.111, .848))
    m.bone('arm.L', 'body', (.182, -.098, .481), (.2, -.308, .311), both=True)
    m.bone('leg.L', None, (.169, 0, .255), (.183, -.03, 0), both=True)
    m.bone('tail1', 'body', TAIL[0], TAIL[2])
    c = Clay(k=.046)
    c.ell((0, .001, .347), (.254, .26, .257), bone='body', name='belly')
    c.ell((0, -.065, .471), (.218, .205, .193), bone='body', name='chest')
    c.ell((0, -.112, .657), (.224, .209, .193), bone='head', name='head')
    c.ell((0, -.219, .585), (.222, .145, .116), bone='head', name='muzzle')
    c.ell((.184, .011, .193), (.105, .148, .153), bone='leg.L', k=.032, both=True, name='haunch.L')
    c.ell((.186, -.049, .056), (.084, .13, .057), bone='leg.L', k=.029, both=True, name='foot.L')
    spots3 = []
    for x, z, r in [(.022,.792,.011), (.053,.806,.015), (.097,.782,.01),
                    (.079,.758,.009), (.04,.747,.008), (.102,.743,.013)]:
        q, _ = c.surface((x, 0, z), (0, -1, 0))
        spots3.append((*q, r))
    for y,z,r in [(-.08,.509,.013), (-.019,.477,.017), (-.052,.451,.009), (.02,.391,.015),
                  (.046,.334,.009), (.073,.294,.016), (.125,.27,.012)]:
        q, _ = c.surface((0, y, z), (1, 0, 0))
        spots3.append((*q, r))
    body = m.add(c.build('body', Skin(RED, gradient(DEEP, axis=(0, 0, -1), lo=-.47, hi=-.06),
                patch(PALE, shape='front', c=(0, 0, 0), depth=.035, poly=smooth_poly(MASK, sym=True),
                      prim=[c.prim_id(n) for n in ('belly','chest','head','muzzle')]),
                spots(PINK, spots3)), tris=1460, face=False))
    face(m, body, style='bead', at=(0, -.32, .685), gap=.108, size=(.084, .103),
         iris='#a95743', pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=RED)
    eyes_paint(m, iris='#813e30', pupil=INK, rim=INK, iris_r=.72, look=(-.08,-.095))
    m.add(face_draw(body, (0, -.37, .61), [
        ('line', [(-.072, .002), (-.052, -.016), (-.022, -.018), (0, -.006),
                  (.029, -.018), (.054, -.012), (.074, .006)], .009, INK),
        ('line', [(0, -.006), (0, .032)], .008, INK),
        ('line', [(.064, .011), (.075, .008), (.083, .002)], .007, INK),
        ('fill', [(-.032, .044), (0, .046), (.032, .044), (0, .015)], INK),
        ('fill', [(-.025, .041), (0, .042), (.025, .041), (0, .022)], '#ca7e6e'),
        ('oval', (-.009, .038, .009, .003), PINK)]))
    ear = Puff([(-.046, -.019), (-.074, .052), (-.054, .108), (0, .13), (.063, .097),
                (.075, .039), (.052, -.009)], at=(.15, -.112, .768), dir=(.62, .01, 1),
               face=(.42, -1, 0), thick=.068, rim=.015, cup=.16)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(0, .095), both=True)
    m.add(ear.part('ear.L', Skin(RED, ear.fill('#f3ac9b', [(-.044, .019), (-.035, .083),
          (0, .106), (.045, .08), (.044, .026), (.004, .009)], sides='front'),
          ear.line('#b4473d', [(-.034, .019), (-.04, .066), (-.019, .098), (.003, .102)],
                   .007, sides='front')),
          bone='ear.L', tris=145), both=True)
    sk = Skin(RED, spots(PINK, [(.265, -.243, .427, .016), (.266, -.265, .41, .009),
                            (.235, -.293, .387, .015), (.263, -.32, .333, .015),
                            (.201, -.334, .38, .013), (.215, -.366, .343, .009),
                            (.252, -.288, .366, .013), (.2, -.285, .411, .011)], both=False))
    m.add(limb(body, [(.18, -.118, .477), (.226, -.23, .398), (.195, -.304, .325)],
               [.057, .065, .07], skin=sk, tris=220), both=True)
    nails(m, (.192, -.341, .293), (-.009, -.035, -.044), 'arm.L')
    nails(m, (.184, -.16, .037), (0, -.055, -.029), 'leg.L')
    m.add(limb(body, TAIL, [.068, .091, .068, .021], bone='tail1', name='tail', tris=215,
               skin=Skin(RED, patch(PINK, c=(.085,.45,.029), r=(.2,.345,.176)),
                         spots(PINK, [(.193,.435,.25,.015),(.197,.485,.272,.013),(.184,.499,.245,.012)], both=False))))
    s = Clay()
    s.ell((0, .274, .639), (.31, .347, .36), bone='body')
    m.add(s.build('shell', Skin(BLUE, shell, spots('#afe2e9', [(.11,.125,.93,.018),
                        (.173,.18,.923,.011)])), tris=948, face=False))
    return tex_dense(m, {'shell':1.28, 'ear*':.74, 'tail':.75})
