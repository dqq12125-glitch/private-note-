# 毒牙蛇，扬起的尾巴和拱背构成连续的波形
from kit import *
from kit.parts import _tube_mesh, _wrap_part

PURPLE, PALE, LIME, INK = '#7048b0', '#d9bef0', '#cee457', '#391951'
BODY = [(0, -.128, .68, .141), (0, -.098, .555, .139), (-.051, -.102, .412, .144),
        (-.103, -.148, .249, .15), (-.074, -.18, .168, .151), (.026, -.18, .154, .147),
        (.133, -.135, .193, .139), (.22, -.065, .314, .131), (.302, .025, .363, .12),
        (.387, .117, .303, .112), (.461, .178, .176, .103), (.554, .21, .117, .093),
        (.645, .24, .158, .081), (.679, .263, .27, .071), (.643, .273, .397, .058),
        (.562, .28, .509, .043), (.548, .302, .62, .032), (.604, .327, .737, .013)]
MASK = [(0, .556), (.143, .597), (.19, .68), (.167, .739), (.099, .737), (.048, .714), (0, .738)]


def spike(m, p, axis, tangent, h, bone, name, both=False):
    # 刺尖顺着背脊倒向尾端
    a, t = np.asarray(axis), np.asarray(tangent)
    pts = [p - a*h*.23, p + a*h*.38 + t*h*.13, p + a*h*.94 + t*h*.56]
    skin = Skin('#9264b2', gradient('#ecd0f1', axis=a, lo=p@a, hi=p@a+h, alpha=.65))
    m.add(strip_decal(_wrap_part(name, *_tube_mesh(pts, [.44*h, .31*h, .044*h], segs=6, samples=4,
                     round_cap=0), skin, bone=bone), bins=12), both=both)


def build():
    m = Mon('fangsnake', gait='slither', energy=1.03, ear_soft=.48, tail_wag=.58)
    p = Path(BODY, n=144)
    m.bone('body', None, (-.074, -.18, .168), (-.103, -.148, .249))
    m.bone('spine2', 'body', (-.103, -.148, .249), (-.051, -.102, .412))
    m.bone('neck', 'spine2', (-.051, -.102, .412), (0, -.098, .555))
    m.bone('head', 'neck', (0, -.098, .555), (0, -.128, .89))
    tails, starts = p.pegs(m, 'tail', .305, 1, 5, h=.063)
    c = Clay(k=.03)
    p.tube(c, bones=p.split([(0, 'head'), (.05, 'neck'), (.119, 'spine2'), (.205, 'body')]
                           + list(zip(starts, tails)), 96), n=54, samples=61, name='body')
    # 末段反翘，腹面朝向外弯一侧
    dirs = [(0, (-.28, -1, 0)), (.164, (-.43, -1, -.14)), (.237, (-.3, -.88, -.42)), (.304, (0, -.29, -1)),
            (.355, (0, .15, -1)), (.683, (0, 0, -1)), (.81, (1, .25, 0)), (1, (1, .25, -.15))]
    marks = [(f, min(1, p.rad(f)/.11)) for f in (.066, .128, .193, .27, .364, .437, .509,
             .581, .679, .75, .816, .874, .929, .97)]
    skin = Skin(PURPLE, tube_belly(PALE, p, dirs, width=[(0, 44), (.194, 42), (.358, 60), (.72, 64), (.96, 22), (1, 0)]),
                tube_bands(LIME, p, marks, dirs, w=.029, reach=122, power=1.58, bend=.005))
    body = c.build('body', skin, tris=1830, face=False, voxel=.011)
    c = Clay(k=.043)
    c.ell((0, -.128, .76), (.206, .186, .176), bone='head', name='head')
    c.ell((0, -.203, .686), (.199, .148, .103), bone='head', name='chin')
    blaze = []
    for x in (0, .073):
        blaze.append(surf_line(c, (0, -.125, .76), [(x, .038, .825, .002), (x, -.045, .912, .018),
                      (x, -.157, .938, .024), (x, -.225, .904, .017), (x, -.28, .843 + x*.27, .002)]))
    head = m.add(c.build('head', Skin(PURPLE, patch(PALE, shape='front', c=(0, -.117, 0),
                      poly=smooth_poly(MASK, sym=True), depth=None), tiger_stripes(LIME, blaze, taper=False, both=True),
                      strokes(PALE, [[(.061, -.283, .818), (.073, -.281, .827), (.085, -.28, .833)]],
                              w=.011, depth=.073)),
                      tris=910, face=False))
    m.add(body)
    for j, f in enumerate([.074, .134, .188, .356, .408, .462, .517, .57, .627, .702, .758, .818]):
        up = -interp_keys(dirs, f)[0]
        if j < 3:
            up[0] += .6
        pt, a = p.surf(f, up)
        b = ['neck', 'spine2', 'spine2'][j] if j < 3 else tails[np.searchsorted(starts, f)-1]
        spike(m, pt, a, p.tan(f), min(.073, .65*p.rad(f)), b, f'ridge{j}')
    face(m, head, style='bead', at=(0, -.31, .779), size=(.092, .092), gap=.097, tilt=22,
         iris='#71438a', pupil=INK, rim=INK, skin_col=PURPLE, cheek=None, mouth=None)
    eyes_paint(m, iris='#704785', pupil=INK, rim=INK, cut=.263, slope=.307, iris_r=.61, look=(-.09, -.14))
    m.add(face_draw(head, (0, -.35, .688), [
        ('line', [(-.107, .012), (-.077, -.013), (-.037, -.015), (0, -.004),
                  (.042, -.02), (.085, -.008), (.112, .023)], .009, INK),
        ('line', [(.101, .023), (.12, .019)], .008, INK),
        ('line', [(-.036, .038), (-.023, .027)], .009, INK),
        ('line', [(.036, .038), (.023, .027)], .009, INK)]))
    tooth = [(.063, -.339, .674), (.064, -.343, .656), (.069, -.341, .64)]
    m.add(strip_decal(_wrap_part('fang', *_tube_mesh(tooth, [.015, .01, .002], segs=7, samples=4),
                     Skin('#fff9ef'), bone='head')))
    spike(m, np.array([.097, -.207, .89]), (.28, .04, 1), (0, 1, 0), .103, 'head', 'horn.L', True)
    ear = Puff([(-.065, -.04), (-.081, .04), (-.062, .11), (0, .144), (.061, .119),
                (.082, .056), (.059, -.022), (0, -.042)], at=(.171, -.092, .822),
               dir=(.43, .04, 1), face=(.34, -1, .03), thick=.094, rim=.016, cup=.25)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(0, .12), both=True)
    m.add(ear.part('ear.L', Skin(PURPLE, ear.edge('#563286', .013),
                   ear.fill(PALE, [(-.041, .016), (-.04, .081), (0, .101), (.038, .073),
                                   (.043, .025), (0, .006)], sides='front')), bone='ear.L', tris=170), both=True)
    return coil_anim(m, pegs=tails, side=-1, drop=(99., 14., 0.), weights=(.36, .4, .24), ripple=.023, twist=.36)
