# 夜小猫，灰蓝毛皮上的金色斑点从脊背散到后腰
from kit import *
from kit.face import VectorCanvas
from kit.parts import _tube_mesh, _wrap_part

FUR, SLATE, INK, GOLD = '#41505a', '#8497a2', '#161e25', '#ffd356'
MASK = [(0, .495), (.109, .509), (.181, .557), (.195, .631), (.171, .723),
        (.119, .766), (.065, .762), (0, .735)]
TAIL = [(0, .231, .425), (.086, .364, .465), (.177, .442, .576),
        (.186, .494, .741), (.22, .538, .824), (.286, .594, .893)]


def cat_eye(side, size):
    # 内眼角靠下，瞳孔向鼻梁偏，保留两点高光
    v = VectorCanvas(size, size, aa=4)
    shape = v.sd_curved_poly([(side*x, y) for x, y in [
        (-.727, -.441), (-.733, .22), (-.42, .69), (.03, .813),
        (.57, .627), (.84, .07), (.567, -.528), (.01, -.77)]])
    v.fill_gradient(shape, '#dc9532', GOLD, p0=(0, .83), p1=(0, .04))
    v.push_clip(shape)
    x = -.2 * side
    v.fill(v.sd_ellipse(x, .13, .312, .711, rot=-8*side), INK)
    v.fill(v.sd_ellipse(x-.13, .39, .17, .21), '#ffffff')
    v.fill(v.sd_circle(x+.17, -.19, .063), '#fff3c9')
    v.pop_clip()
    v.stroke(shape, INK, width=.113)
    return v.render()


def build():
    m = Mon('nightkit', gait='quad', ear_soft=.8, tail_wag=.76, habit='look', energy=1.0)
    quad_rig(m, hip=(0, .192, .386), chest=(0, -.173, .408), neck=(0, -.243, .521),
             top=(0, -.281, .874), legs=(.115, -.182, .204, .32), tail=[TAIL[i] for i in (0, 2, 3, 5)])
    c = Clay(k=.039)
    c.tube([(0, .215, .38), (0, .091, .382), (0, -.061, .386), (0, -.175, .401)],
           r=[.155, .157, .162, .155], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.178, .396), (.162, .163, .19), bone='spine2', name='bib')
    c.ell((.099, .201, .319), (.081, .106, .13), bone='leg.bl', both=True, name='hip.L')
    c.tube([(0, -.184, .445), (0, -.251, .562)], r=[.133, .127], bone='neck', name='neck')
    c.ell((0, -.279, .692), (.228, .191, .199), bone='head', name='head')
    c.ell((0, -.329, .622), (.227, .166, .131), bone='head', name='cheeks')
    pr = (.068, .087, .05)
    pf = leg(c, (.113, -.173, .33), (.112, -.196, 0), r=(.074, .05), paw=pr, bone='leg.fl')
    pb = leg(c, (.107, .186, .314), (.113, .234, 0), r=(.073, .049),
             knee=(.117, .246, .162), paw=pr, bone='leg.bl')
    feet = [c.prim_id('paw.'+s) for s in ('fl', 'fr', 'bl', 'br')]
    dots = surf_line(c, (0, .13, .38), [
        (.032, .045, .54, .02), (.086, .067, .513, .012), (.027, .117, .54, .014),
        (.088, .139, .51, .019), (.126, .108, .475, .01), (.134, .175, .469, .014),
        (.054, .208, .527, .016), (.112, .234, .496, .014), (.145, .23, .443, .011),
        (.092, .295, .472, .012), (.04, .29, .508, .01)])
    skin = Skin(FUR, patch(SLATE, shape='front', c=(0, -.24, 0), poly=smooth_poly(MASK, sym=True),
                           prim=[c.prim_id('head'), c.prim_id('cheeks')]),
                patch(SLATE, c=(0, -.061, .222), r=(.157, .388, .202),
                      prim=[c.prim_id('bib'), c.prim_id('torso')]),
                spots(GOLD, dots, soft=.0015),
                strokes(INK, paw_toes(pf, pr) + paw_toes(pb, pr), w=.007, prim=feet))
    body = m.add(c.build('body', skin, tris=2390, face=False))
    m.add(limb(body, TAIL, r=[.058, .046, .041, .045, .046, .043],
               bones=['tail1', 'tail2', 'tail3'], skin=Skin(FUR), name='tail', tris=492))
    e = Puff([(-.075, -.019), (.063, -.016), (.077, .066), (.054, .166),
              (.027, .222, 1), (-.029, .154), (-.068, .086)],
             at=(.146, -.303, .785), dir=(.207, .1, 1), face=(.32, -1, .04),
             thick=.11, rim=.014, cup=.22)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(.018, .194), both=True)
    inner = [(-.044, .046), (.046, .017), (.052, .096), (.021, .19, 1), (-.022, .112)]
    m.add(e.part('ear.L', Skin(FUR, e.fill(SLATE, inner, sides='front'),
                 e.line(INK, [pt[:2] for pt in inner[2:] + inner[:1]], .006, sides='front')), bone='ear.L', tris=316), both=True)
    face(m, body, style='bead', at=(0, -.47, .694), size=(.115, .115), gap=.1,
         iris=GOLD, pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=SLATE)
    eyes_paint(m, painter=cat_eye)
    m.add(face_draw(body, (0, -.505, .606), [
        ('fill', [(.038, -.03), (.068, -.027), (.054, -.061)], INK),
        ('fill', [(.044, -.032), (.062, -.029), (.054, -.052)], '#ffffff'),
        ('line', [(-.07, -.012), (-.055, -.028), (-.028, -.03), (0, -.018),
                  (.034, -.031), (.058, -.027), (.073, -.011)], .009, INK),
        ('fill', [(-.03, .032), (0, .03), (.03, .032), (0, .004)], INK),
        ('fill', [(-.02, .027), (0, .024), (.02, .027), (0, .011)], '#34424c')]))
    for j, dz in enumerate((-.012, .012)):
        pts = [(.112, -.463, .606+dz), (.183, -.456, .607+dz*1.65), (.253, -.423, .592+dz*2.78)]
        m.add(strip_decal(_wrap_part(f'whisker{j}.L', *_tube_mesh(pts, [.0044, .005, .0012], segs=5, samples=5),
                                     Skin(GOLD), bone='head', line=.08), bins=8), both=True)
    def focus(cw):
        # 站定时顺着声音探头，耳朵朝上，奔扑时脖子先向前伸
        if cw.name == 'idle':
            for f in range(1, cw.span + 2):
                u = (f - 1) / cw.span
                if .46 < u < .74:
                    k = np.sin(np.pi * (u - .46) / .28) ** 2
                    add_turn(cw, 'neck', f, (0, 0, 1), 11*k)
                    add_turn(cw, 'head', f, (0, 1, 0), 10*k)
                    add_turn(cw, 'head', f, (1, 0, 0), 5*k)
        if cw.name == 'attack':
            for f in range(1, cw.span + 2):
                k = np.sin(np.pi * (f - 1) / cw.span) ** 4
                add_turn(cw, 'neck', f, (1, 0, 0), 14*k)
                add_turn(cw, 'head', f, (1, 0, 0), -8*k)

    return clip_tweak(m, focus)
