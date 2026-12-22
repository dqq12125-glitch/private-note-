# 滚球虫，圆顶甲从额头包过尾端，侧边随腹节收成波形
from kit import *
from kit.parts import _tube_mesh, _wrap_part

STEEL, SLATE, INK, MILK = '#788f9b', '#566c79', '#1e3039', '#ced9df'
MASK = [(0, .294), (.127, .326), (.206, .398), (.193, .476),
        (.168, .493, 1), (.152, .573), (.108, .592), (.072, .564), (.048, .496), (0, .483)]


def plates(y, z):
    # 脊线和侧片共用一个扇心，每片有窄阴影和一道弧形反光
    a = np.arctan2(y-.028, z+.074+.18*y)
    d = np.minimum.reduce([abs(a-u) for u in (-.303, -.096, .12, .327, .534, .743, .923)])
    return d * np.hypot(y-.028, z+.074+.18*y)


def shell(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    gap = plates(y, z)
    radius = np.sqrt((x/.414)**2 + ((y-.018)/.554)**2 + ((z-.516)/.481)**2)
    dome = (radius-1)*.46 + .011*np.exp(-(gap/.021)**2)
    edge = .397 - .402*y - z + .032*np.exp(-(gap/.035)**2)
    return np.maximum(np.maximum(dome, edge), -.327-y-.51*(z-.53))


def enamel(ctx, cur):
    x, y, z = ctx.pos.T
    d = plates(y, z)
    side = z-.647+.44*y+.057*(x/.421)**2-.027*np.cos(24*y)
    seam = np.minimum(d, abs(side))
    cur = mix(cur, '#415763', smoothstep(.01, -.021, side)[:, None])
    cur = mix(cur, '#96acb5', (.39*smoothstep(.01, .002, abs(seam-.024)))[:, None])
    cur = mix(cur, INK, smoothstep(.013, .004, seam)[:, None])
    gloss = np.hypot((d-.092)/.019, (abs(x)-.263)/.091)
    cur = mix(cur, '#334550', smoothstep(1.23, .88, gloss)[:, None])
    return mix(cur, INK, smoothstep(.029, .008, z-.397+.402*y)[:, None])


def build():
    m = Mon('pillbug', gait='crawl', attack_style='lunge', habit='ear_flick', plant=True, energy=.79, ear_soft=1.17)
    m.bone('body', None, (0, .192, .22), (0, -.282, .438))
    m.bone('head', 'body', (0, -.282, .438), (0, -.375, .647))
    c = Clay(k=.036)
    c.ell((0, -.366, .496), (.242, .215, .221), bone='head', name='head')
    c.ell((0, -.415, .421), (.23, .17, .111), bone='head', name='chin')
    head = m.add(c.build('head', Skin(STEEL, patch(MILK, shape='front', c=(0, -.34, 0),
                 poly=smooth_poly(MASK, sym=True), depth=None),
                 spots('#a8bbc3', [(0, -.485, .662, .042)], stretch=(1, 1, .56), both=False)),
                 tris=746, face=False))
    face(m, head, style='bead', at=(0, -.544, .512), size=(.056, .094), gap=.117,
         iris='#718690', pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=MILK)
    m.add(face_draw(head, (0, -.583, .418), [
        ('oval', (0, 0, .02, .022), INK), ('oval', (0, 0, .012, .014), SLATE)]))
    c = Clay()
    c.ell((0, .011, .362), (.358, .468, .273), bone='body')
    m.add(c.build('belly', Skin(STEEL, gradient(MILK, axis=(0, 0, -1), lo=-.336, hi=-.304),
                  band_layer('#394e5d', (0, 1, -.41), [(-.327, -.317), (-.158, -.148), (.01, .02), (.18, .19)])),
                  tris=412, face=False, voxel=.014))
    c = Clay()
    c.sdf(shell, ((-.45, -.551, .12), (.45, .595, 1.024)), bone='body')
    m.add(c.build('shell', Skin(SLATE, enamel), tris=1290, face=False, voxel=.012))
    # 小手收在颊下，步足由肩、膝和渐尖的脚趾组成
    for i, y in enumerate([-.299, -.166, .066, .27]):
        b = ('arm.L', 'leg.fl', 'leg.ml', 'leg.bl')[i]
        x = (.158, .224, .267, .205)[i]
        if i == 0:
            pts = [(x, y, .359), (.203, -.378, .31), (.196, -.438, .246),
                   (.155, -.499, .215), (.094, -.537, .178)]
        else:
            pts = [(x, y, .274), (x+.05, y, .215), (x+.071, y-.012, .146),
                   (x+.053, y-.042, .066), (x+.023, y-.067, .006)]
        m.bone(b, 'body' if not i else None, pts[0], pts[-1], both=True)
        seam = band_layer(INK, (.44, .51, .67), [(.017, .032), (-.06, -.049)]) if not i else band_layer(
            INK, (0, -.21, 1), [(.071-.205*y, .082-.205*y), (.147-.205*y, .16-.205*y)])
        skin = Skin(STEEL, seam, gradient(SLATE, axis=(0, 0, -1), lo=-.15, hi=0, alpha=.48))
        m.add(_wrap_part(b, *_tube_mesh(pts, [.031, .045, .036, .035, .009], segs=7, samples=9,
                         round_cap=0), skin, bone=b), both=True)
    horn = [(.079, -.511, .621), (.113, -.563, .717), (.181, -.592, .789),
            (.22, -.589, .805), (.241, -.58, .812)]
    m.bone('ear.L', 'head', horn[0], horn[-1], both=True)
    m.add(_wrap_part('antenna.L', *_tube_mesh(horn, [.009, .008, .011, .024, .016], samples=10, segs=7),
                     Skin(SLATE, tip('#94aab4', start=.73, soft=.089)), bone='ear.L'), both=True)
    return m
