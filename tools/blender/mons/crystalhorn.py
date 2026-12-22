# 冰晶角和同族共用的四足骨架、白口鼻、晶簇和甩尾
from kit import *

ICE = dict(coat='#82d4f8', shade='#579bd1', pale='#e1f9ff', inner='#529fd3', ink='#244f79',
           dot='#fffefd', toe='#fffefd', iris='#4487ba', gem=('#b8e4fa', '#ffffff', '#699bc6'))
TAIL = [(0, .248, .273), (.073, .399, .28), (.156, .514, .345),
        (.205, .567, .438), (.229, .575, .551)]
CHEST = [(0, .078), (.116, .106), (.144, .215), (.154, .352), (.12, .476), (.133, .589), (0, .6)]


def jewel(m, name, shapes, colors, bone, pair=False):
    # 三段明暗分清柱面与尖顶，根部埋进皮肤
    col, hi, lo = colors
    stones = [prism_pts(at, axis, h, r, sides=5 if h>.19 else 4, tip=.4, taper=.025,
                        roll=i*27, jit=.04, seed=i+2) for i, (at, axis, h, r) in enumerate(shapes)]
    m.add(flat_part(name, stones, col, hi=hi, lo=lo, amt=(.95, .85), up=.49, down=-.15,
                    glow=.21, bone=bone, sharp=12), both=pair)


def spines(m, colors):
    stones = []
    for j, (x, y, z) in enumerate(TAIL[2:]):
        for s in (-1, 1):
            stones.append(((x + .019*s, y, z), (s, .1, .64), .067-j*.009, .029-j*.004))
    jewel(m, 'barbs', stones, colors, 'tail2')


def smile(m, body, p):
    ink = p['ink']
    face(m, body, style='bead', at=(0, -.408, .72), gap=.089, size=(.082, .11),
         iris=p['iris'], pupil=ink, rim=ink, mouth=None, cheek=None, skin_col=p['coat'])
    eyes_paint(m, iris=p['iris'], pupil=ink, rim=ink, iris_r=.66, look=(-.075, -.12))
    top = [(-.101, .012), (-.06, -.008), (0, -.016), (.06, -.008), (.101, .012)]
    low = [(.101, .012), (.068, -.031), (0, -.054), (-.068, -.031), (-.101, .012)]
    marks = [('fill', top + low[1:-1], '#fffefe'), ('line', top, .009, ink),
             ('line', low, .009, ink), ('line', [(-.067, -.02), (0, -.028), (.067, -.02)], .004, '#b8c5cf')]
    for s in (-1, 1):
        marks += [('line', [(s*.014, .035), (s*.018, .042), (s*.026, .046)], .009, ink),
                  ('line', [(s*.09, .021), (s*.101, .018), (s*.109, .007)], .008, ink)]
    m.add(face_draw(body, (0, -.505, .649), marks, n=7))


def markings(c, p, leaves):
    pts = []
    for a, z, r in [(43, .861, .015), (28, .876, .012), (48, .842, .007),
                    (67, .742, .011), (75, .71, .012), (83, .68, .008),
                    (124, .784, .015), (137, .755, .009), (152, .772, .012)]:
        t = np.radians(a)
        pos, _ = c.surface((0, -.236, z), (np.sin(t), -np.cos(t), 0))
        pts.append((*pos, r))
    for y, z, r in [(.004, .503, .021), (.045, .467, .009), (.014, .437, .017),
                    (.109, .393, .014), (.166, .362, .017), (.224, .4, .011),
                    (.317, .342, .012), (.334, .366, .018), (.36, .324, .009),
                    (-.192, .192, .015), (-.162, .155, .008), (-.203, .123, .01),
                    (.242, .176, .013), (.226, .13, .008)]:
        if leaves and (z < .23 or .393 < z < .48):
            continue
        pos, _ = c.surface((0, y, z), (1, 0, 0))
        pts.append((*pos, r))
    if not leaves:
        pos, _ = c.surface((.065, 0, .792), (0, -1, 0))
        pts.append((*pos, .016))
    return spots(p['dot'], pts)


def chin(p):
    # 口鼻两侧用同一条椭圆曲线向后收口，避开头颈和脸颊交界处的分块
    def paint(ctx, col):
        x, y, z = ctx.pos.T
        u = abs(x)
        height = .687+.015*np.exp(-(u/.044)**2)
        d = np.maximum(z-height, .114*(np.hypot(x/.19, (z-.6)/.119)-1))
        d = np.maximum(d, y+.303+2.8*(z-.597)**2)
        t = aa_mask(d, .003)[:, None]
        return col*(1-t)+rgb(p['pale'])*t
    return paint


def build_family(mid, p, horn, cluster, foliage=None):
    m = Mon(mid, gait='quad', habit='tail_wag', attack_style='lunge', tail_wag=.84,
            energy=.86, heaviness=1.08, ear_soft=.7)
    quad_rig(m, hip=(0, .181, .31), chest=(0, -.159, .399), neck=(0, -.214, .558),
             top=(0, -.242, .88), legs=(.154, -.166, .187, .269),
             tail=[TAIL[0], TAIL[2], TAIL[-1]])
    c = Clay(k=.05)
    c.ell((0, .088, .298), (.235, .311, .219), bone='body', name='rump')
    c.ell((0, -.131, .337), (.226, .221, .254), bone='spine2', name='chest')
    c.tube([(0, -.15, .363), (0, -.197, .498), (0, -.226, .632)],
           r=[.204, .164, .166], bone='neck', name='neck')
    c.ell((0, -.237, .694), (.211, .219, .206), bone='head', name='head')
    c.ell((0, -.372, .619), (.192, .127, .116), bone='head', k=.037, name='muzzle')
    for suffix, y, x in [('fl', -.166, .158), ('bl', .195, .154)]:
        bone = 'leg.' + suffix
        # 厚腿略收脚，三个小趾沿脚掌前沿排开
        c.ell((x, y, .212), (.091, .109, .152), bone=bone, name='haunch.'+suffix, both=True, k=.028)
        c.tube([(x, y, .2), (x, y, .073)], r=[.087, .071], bone=bone, both=True, name=bone)
        c.ell((x, y-.012, .049), (.07, .084, .05), bone=bone, both=True, name='paw.'+suffix, k=.017)

    skin = Skin(p['coat'], gradient(p['shade'], axis=(0, 0, -1), lo=-.54, hi=-.07, alpha=.33),
                patch(p['pale'], shape='front', c=(0, 0, 0), poly=smooth_poly(CHEST, sym=True),
                      prim=[c.prim_id(n) for n in ('rump', 'chest', 'neck')], depth=.03),
                chin(p),
                markings(c, p, foliage is not None))
    if foliage:
        skin.layers.append(foliage[0])
    body = m.add(c.build('body', skin, tris=1740 if foliage else 1880, face=False))
    if foliage:
        foliage[1](m)
    else:
        spines(m, p['gem'])
    for suffix, y, x in [('fl', -.166, .158), ('bl', .195, .154)]:
        for j in (-1, 0, 1):
            toe = lathe_part(f'toe{j}.'+suffix, Skin(p['toe']),
                             [(.001, 0), (.004, .019), (.024, .017), (.042, 0)],
                             segs=6, c=(x+j*.036, y-.093+.01*abs(j)), sy=1.28, bone='leg.'+suffix)
            m.add(strip_decal(toe, bins=6), both=True)
    smile(m, body, p)
    e = Puff([(-.034, -.024), (-.054, .026), (-.039, .083), (0, .126),
              (.036, .099), (.054, .044), (.036, -.01)], at=(.14, -.252, .823),
             dir=(.55, -.035, 1), face=(.42, -1, 0), thick=.064, rim=.012, cup=.17)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .105), both=True)
    m.add(e.part('ear.L', Skin(p['coat'], e.fill(p['inner'], [(-.026, .006), (-.033, .043),
                    (-.006, .099), (.018, .092), (.03, .043), (.013, .006)], sides='front')),
                 bone='ear.L', tris=144), both=True)
    horn(m, p)
    jewel(m, 'cluster.L', cluster, p['gem'], 'body', True)
    tail = Path([(*pt, r) for pt, r in zip(TAIL, [.098, .089, .069, .044, .016])])
    sk = Skin(p['coat'], tube_belly(p['pale'], tail, [(0, (0, 0, -1)), (.5, (.2, .48, -1)),
              (1, (.25, 1, -.15))], width=51), spots(p['dot'], [(.193, .458, .327, .016),
              (.208, .495, .371, .01), (.24, .54, .422, .012)], both=False))
    m.add(limb(body, TAIL, r=[.098, .089, .069, .044, .016], bones=['tail1', 'tail2'],
               skin=sk, name='tail', reach=.042, until=.24, tris=267))
    return tex_dense(m, {'ear*': .85, 'tail': .78})


def forehead(m, colors, reach):
    # 角根收进额骨，角身在额头曲面上展开，斜切的肩部向尖端收拢
    pts = []
    for y, z, r, roll in [(-.326, .799, .038, 0), (-.364, .852, .058, 0),
                           (-.416, .964, .039, .24)]:
        for a in np.arange(5)*2*np.pi/5+roll-.62:
            pts.append((r*np.cos(a), y+.895*r*np.sin(a), z+.446*r*np.sin(a)))
    pts.append((0, -reach, 1.048))
    col, hi, lo = colors
    m.add(flat_part('horn', [np.asarray(pts)], col, hi=hi, lo=lo, amt=(.89, .73),
                    up=.53, down=-.12, sharp=9, glow=.21, bone='head'))


def spear(m, p):
    forehead(m, p['gem'], .46)


CLUSTER = [((.127, .086, .459), (.42, .67, 1), .253, .056),
           ((.085, .054, .468), (.04, .08, 1), .15, .037),
           ((.161, .149, .433), (.59, 1, .76), .157, .039),
           ((.178, .082, .441), (.87, .3, .87), .102, .033),
           ((.183, .132, .417), (.9, .66, .19), .087, .025)]


def build():
    return build_family('crystalhorn', ICE, spear, CLUSTER)
