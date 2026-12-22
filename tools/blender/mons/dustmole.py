# 尘土鼹：头脸像圆栗子，浅色面颊连到鼻尖，四脚蘸了珊瑚色
from kit import *
from kit.parts import _tube_mesh, _wrap_part

FUR, BIB, INK, CORAL = '#aa8479', '#dfd2cb', '#522b22', '#fa856c'
MASK = [(0, .479), (.164, .511), (.241, .568), (.262, .628), (.225, .663),
        (.204, .67), (.196, .767), (.132, .816), (.077, .774), (.037, .692), (0, .694)]


def build():
    m = Mon('dustmole', gait='quad', energy=.91, habit='ear_flick', ear_soft=.85, tail_wag=1.2)
    quad_rig(m, hip=(0, .2, .372), chest=(0, -.174, .386), neck=(0, -.18, .504),
             top=(0, -.207, .96), legs=(.14, -.177, .207, .317),
             tail=[(0, .305, .398), (.177, .505, .351)])
    c = Clay(k=.043)
    c.tube([(0, .215, .374), (0, .014, .356), (0, -.177, .383)],
           r=[.198, .185, .181], bones=['body', 'spine2'], name='body')
    c.ell((0, -.173, .404), (.189, .191, .21), bone='spine2', name='bib')
    c.ell((.118, .226, .313), (.099, .139, .167), bone='leg.bl', both=True, name='hip.L')
    c.ell((0, -.205, .708), (.282, .248, .249), bone='head', name='head')
    c.ell((0, -.273, .61), (.28, .212, .153), bone='head', name='chin')
    pr = (.073, .087, .05)
    pf = leg(c, (.136, -.171, .363), (.141, -.193, 0), r=(.087, .062), paw=pr, bone='leg.fl')
    pb = leg(c, (.124, .197, .313), (.132, .242, 0), r=(.085, .06), paw=pr,
             knee=(.138, .257, .144), bone='leg.bl')
    skin = Skin(FUR, gradient('#916958', axis=(0, 0, -1), lo=-.4, hi=-.04, alpha=.55),
                patch(BIB, c=(0, .011, .172), r=(.153, .302, .125),
                      prim=c.prim_id('body')),
                patch(BIB, shape='front', c=(0, -.293, .393), r=(.115, .151),
                      depth=.039, back_cut=-.45),
                patch(BIB, shape='front', c=(0, -.18, 0), poly=smooth_poly(MASK, sym=True),
                      prim=[c.prim_id('head'), c.prim_id('chin')]),
                spots(CORAL, [(x, y-.06, .041, .084) for x, y, z in (pf, pb)], stretch=(1, 1.1, .82)),
                strokes(INK, paw_toes(pf, pr)+paw_toes(pb, pr), w=.007))
    body = m.add(c.build('body', skin, tris=2830, face=False))
    m.add(limb(body, [(0, .326, .398), (.083, .434, .374), (.177, .505, .351)],
               r=[.059, .046, .03], bone='tail1', skin=Skin(FUR), name='tail', tris=226))
    e = Puff([(-.071, .002), (-.071, .081), (-.038, .128), (.015, .135),
              (.065, .098), (.078, .032), (.042, -.014)], at=(.19, -.205, .832),
             dir=(.407, .05, 1), face=(.51, -1, .1), thick=.091, rim=.016, cup=.2)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .125), both=True)
    m.add(e.part('ear.L', Skin(FUR, e.fill(CORAL, [(-.048, .004), (-.043, .077), (.0, .103),
                  (.043, .075), (.048, .022), (.015, .001)], sides='front'),
                  e.line('#854235', [(-.044, .04), (-.034, .086), (.0, .103), (.034, .09)], .006,
                         sides='front')), bone='ear.L', tris=306), both=True)
    face(m, body, style='bead', at=(0, -.462, .705), size=(.066, .097), gap=.119,
         iris='#95746b', pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=BIB, light=(.25, .3))
    m.add(face_draw(body, (0, -.494, .637), [
        ('line', [(-.065, -.01), (-.055, -.027), (-.027, -.031), (0, -.017),
                  (.026, -.031), (.056, -.028), (.067, -.01)], .01, INK),
        ('fill', [(-.031, .036), (0, .044), (.031, .036), (0, .008)], INK),
        ('fill', [(-.02, .034), (0, .037), (.02, .034), (0, .017)], CORAL)]))
    for j, dz in enumerate((-.013, .013)):
        pts = [(.142, -.441, .627+dz), (.215, -.442, .621+dz*1.7), (.301, -.43, .606+dz*2.9)]
        m.add(strip_decal(_wrap_part(f'whisker{j}.L', *_tube_mesh(pts, [.005, .006, .0015], segs=5, samples=6, round_cap=0),
                                     Skin(INK), bone='head', line=.12), bins=8), both=True)
    return m
