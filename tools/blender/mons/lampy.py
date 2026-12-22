# 小台灯，橘色梨形身体，圆耳、心形脸和头顶两簇火
from kit import *

PEEL, HONEY, CREAM = '#ff9627', '#dc6c28', '#fff0d2'
INK, FOOT, COAL = '#592615', '#90543f', '#763b28'
HEART = [(0, .382), (.097, .403), (.174, .459), (.201, .538),
         (.178, .618), (.105, .658), (.044, .65), (0, .611, 1)]


def flame(m):
    # 火焰外沿和焰心两面都画，最上端一小粒火星随火尖晃动
    f = Puff([(-.004, 0), (-.055, .022), (-.068, .072), (-.051, .116),
              (-.008, .153), (.004, .198, 1), (.044, .151), (.032, .083, 1),
              (.058, .123, 1), (.068, .063), (.05, .021)],
             at=(0, 0, .782), dir=(0, 0, 1), face=(.52, -1, 0), thick=.106, rim=.017)
    m.bone('prop.flame', 'head', (0, 0, .762), (0, 0, .961))
    for name, p, core, tris in [
        ('flame', f, [(0, .014), (-.032, .033), (-.03, .071), (.007, .123, 1),
                      (.013, .077), (.04, .051), (.03, .025)], 474),
        ('spark', Puff([(0, 0, 1), (-.014, .029), (.009, .066, 1), (.009, .032)],
                       at=(-.036, -.004, .932), dir=(0, 0, 1), thick=.027, rim=.006),
         [(0, .009), (-.006, .028), (.004, .046, 1), (.005, .024)], 124)
    ]:
        part = m.add(p.part(name, Skin('#ff982a', p.edge('#ed6b1c', .007),
                                      p.fill('#ffe65d', core), shade=0), bone='prop.flame', tris=tris))
        part.loose = True
        part.glow = .82
        part.line = .53


def build():
    m = Mon('lampy', gait='biped', plant=True, energy=.93, habit='look', ear_soft=.64,
            arms_wide=True, tail_wag=.87, faint_props='shrink')
    m.bone('body', None, (0, 0, .12), (0, 0, .435))
    m.bone('head', 'body', (0, 0, .435), (0, 0, .749))
    m.bone('leg.L', None, (.12, -.01, .161), (.122, -.036, 0), both=True)
    m.bone('arm.L', 'body', (.222, -.085, .386), (.181, -.204, .28), both=True)
    m.bone('tail1', 'body', (0, .19, .167), (.158, .326, .231))
    c = Clay(k=.031)
    c.bean([(.078, 0, 0), (.284, .27, .251), (.314, .27, .25), (.465, .237, .22),
            (.532, .24, .228), (.556, .237, .225), (.772, 0, 0)],
           bones=['body']*3 + ['head']*4, name='torso', w_blur=.012)
    c.ell((.122, 0, .114), (.067, .073, .11), bone='leg.L', both=True, name='leg.L', crease=.35)
    c.ell((.122, -.037, .04), (.065, .084, .041), bone='leg.L', k=.02, both=True, name='paw.L')
    feet = [c.prim_id(n + s) for n in ('leg.', 'paw.') for s in 'LR']
    skin = Skin(PEEL, gradient(HONEY, axis=(0, 0, -1), lo=-.21, hi=-.149),
                patch(CREAM, shape='front', c=(0, 0, 0), depth=.01, poly=smooth_poly(HEART, sym=True)),
                spots(FOOT, [(0, 0, .764, .086)]), spots(COAL, [(0, 0, .77, .053)]),
                prim_color(feet, FOOT),
                strokes(INK, [[(x, -.121, .049), (x-.002, -.116, .025), (x, -.108, .009)]
                              for x in (.103, .141)], w=.006, prim=feet))
    body = m.add(c.build('body', skin, tris=2210, face=False))
    m.add(limb(body, [(.211, -.074, .382), (.226, -.154, .32), (.181, -.204, .28)],
               r=[.047, .061, .057], skin=Skin(PEEL, gradient(HONEY, axis=(0, 0, -1), lo=-.29, hi=-.261)),
               bone='arm.L', tris=237), both=True)
    m.add(limb(body, [(0, .18, .17), (.08, .274, .18), (.158, .326, .231)],
               r=[.063, .066, .044], skin=Skin(HONEY), bone='tail1', name='tail', tris=234))
    e = Puff([(0, -.019), (.052, .005), (.063, .065), (.038, .103),
              (0, .115), (-.049, .096), (-.061, .045), (-.043, .001)],
             at=(.161, -.026, .657), dir=(.74, 0, 1), face=(.43, -1, 0), thick=.081, rim=.015, cup=.16, size=1.1)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .1), both=True)
    m.add(e.part('ear.L', Skin(PEEL, e.fill(HONEY, [(-.035, .021), (.022, .02), (.04, .056),
              (.021, .08), (-.018, .083), (-.037, .057)], sides='front'),
              e.line(COAL, [(-.034, .041), (-.028, .07), (-.005, .085), (.017, .078)], .006,
                     sides='front')), bone='ear.L', tris=231), both=True)
    face(m, body, style='bead', at=(0, -.216, .55), size=(.074, .086), gap=.104,
         iris=FOOT, pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=CREAM)
    m.add(face_draw(body, (0, -.22, .499), [
        ('line', [(-.039, .003), (-.024, -.009), (0, -.014), (.024, -.009), (.039, .003)], .0115, INK)]))
    flame(m)
    # 前扑时抬下巴，放招时略收下巴，让视线留在对手身上
    def aim(cw):
        if cw.name in ('attack', 'cast'):
            for f in range(1, cw.span + 2):
                phase = np.pi * (f - 1) / cw.span
                angle = -18 if cw.name == 'attack' else 14
                add_turn(cw, 'head', f, (1, 0, 0), angle * np.sin(phase) ** 6)

    return clip_tweak(m, aim)
