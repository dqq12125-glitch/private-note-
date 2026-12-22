# 月亮兔：月白鼻梁接双颊，奶油耳心，金色斑点绕过腰背
from kit import *

FUR, WHITE, INK, GOLD = '#e6d6f6', '#fffdfd', '#52355e', '#ffbc46'
MASK = [(0, .358), (.106, .369), (.172, .433), (.179, .493), (.099, .492),
        (.043, .513), (.038, .582), (.025, .606), (0, .613)]


def build():
    m = Mon('moonrabbit', gait='quad', habit='ear_flick', ear_soft=.82, energy=1.05, tail_wag=.5)
    quad_rig(m, hip=(0, .191, .287), chest=(0, -.165, .309), neck=(0, -.241, .396),
             top=(0, -.267, .69), legs=(.129, -.17, .198, .238),
             tail=[(0, .332, .307), (-.09, .516, .398)])
    c = Clay(k=.042)
    c.tube([(0, .178, .286), (0, -.131, .298)], r=[.172, .161], bones=['body', 'spine2'], name='back')
    c.ell((0, -.152, .309), (.175, .175, .172), bone='spine2', name='chest')
    c.ell((0, -.262, .539), (.198, .181, .17), bone='head', name='head')
    c.ell((0, -.316, .474), (.216, .162, .124), bone='head', name='cheeks')
    c.ell((.127, .193, .246), (.099, .126, .14), bone='leg.bl', k=.026, both=True, name='hip.L')
    pr = (.06, .082, .043)
    pf = leg(c, (.126, -.175, .26), (.128, -.2, 0), r=(.067, .039), paw=pr, bone='leg.fl')
    pb = leg(c, (.14, .19, .191), (.136, .21, 0), knee=(.143, .249, .113),
             r=(.072, .04), paw=pr, bone='leg.bl')
    feet = [c.prim_id('paw.' + n) for n in ('fl', 'fr', 'bl', 'br')]
    # 金斑沿体表布置，尾根和外侧都能看见
    freckles = []
    for x, y, r in [(.048, .05, .024), (.104, .077, .016), (.134, .128, .01),
                    (.083, .183, .022), (.147, .209, .014), (.129, .252, .01)]:
        pt, _ = c.surface((x, y, 0), (0, 0, 1))
        freckles.append((*pt, r))
    for x, z, r in [(.143, .137, .013), (.153, .096, .01), (.111, .109, .008)]:
        pt, _ = c.surface((x, 0, z), (0, -1, 0))
        freckles.append((*pt, r))
    skin = Skin(FUR, gradient('#bd98ca', axis=(0, 0, -1), lo=-.27, hi=-.04, alpha=.51),
                patch(WHITE, c=(0, -.294, .295), r=(.131, .194, .145), prim=c.prim_id('chest')),
                star(GOLD, (0, -.329, .282), size=.057, prim=c.prim_id('chest')),
                patch(WHITE, shape='front', c=(0, -.22, 0), poly=smooth_poly(MASK, sym=True),
                      prim=[c.prim_id('head'), c.prim_id('cheeks')]),
                spots('#e3ab54', freckles), prim_color(feet, '#ffecd9'),
                strokes('#8c678a', paw_toes(pf, pr) + paw_toes(pb, pr), w=.005, prim=feet))
    body = m.add(c.build('body', skin, tris=2190, face=False))
    face(m, body, style='bead', at=(0, -.444, .537), gap=.102, size=(.072, .085),
         iris='#95779e', pupil='#462951', rim=INK, cheek=None, mouth=None, skin_col=FUR)
    m.add(face_draw(body, (0, -.478, .459), [
        ('line', [(-.053, 0), (-.04, -.012), (-.017, -.013), (0, -.003),
                  (.017, -.013), (.04, -.012), (.053, 0)], .007, INK),
        ('line', [(0, -.004), (0, .022)], .005, '#a889ad'),
        ('fill', [(-.023, .036), (0, .031), (.023, .036), (0, .018)], '#efb4ac'),
        ('line', [(-.023, .036), (0, .022), (.023, .036)], .006, INK)]))
    e = Puff([(0, -.044), (.062, .031), (.101, .17), (.083, .29), (.042, .373), (0, .396)],
             sym=True, at=(.095, -.247, .644), dir=(.51, .14, 1), face=(.29, -1, .1),
             thick=.104, rim=.017, bend=-9, cup=.23)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .353), both=True)
    core = [(0, .006), (.049, .087), (.072, .181), (.049, .291), (0, .341)]
    m.add(e.part('ear.L', Skin(FUR, e.fill('#926894', core, sym=True, sides='front'),
                 e.fill('#e5b89f', [(x*.87, .012 + y*.951) for x, y in core], sym=True, sides='front'),
                 e.fill('#ffebd6', [(-.008, .014), (.032, .094), (.058, .174), (.038, .278),
                        (.002, .311), (-.032, .266), (-.041, .162)], sides='front'),
                 e.edge('#fff2fc', .013, alpha=.7)), bone='ear.L', tris=485), both=True)

    t = Clay(k=.009)
    t.ell((-.089, .447, .352), (.127, .133, .116), bone='tail1')
    for j in range(9):
        a = j * 2 * np.pi / 9
        t.ell((-.092 + .129*np.cos(a), .465 + .077*np.cos(a), .355 + .118*np.sin(a)),
              (.077, .08, .078), bone='tail1')
    for x, y, z in [(-.208, .418, .395), (-.19, .496, .31), (-.053, .589, .399), (.058, .516, .322)]:
        t.ell((x, y, z), (.077, .078, .079), bone='tail1')
    m.add(t.build('tail', Skin('#faf3ff', gradient('#bd9ac9', axis=(0, 0, -1), lo=-.49, hi=-.228),
                fold_ao(.38, col='#ab8db9', lo=.25, hi=.9)), tris=787, voxel=.009, face=False, sym=False))
    return m