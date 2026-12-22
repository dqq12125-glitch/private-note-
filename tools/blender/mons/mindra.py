# 莲花猫：三条长尾在云后散开，交叠的前爪趴在云缘
from kit import *
from kit.anim import _ClipWriter
from kit.parts import _tube_mesh, _wrap_part

FUR, DARK, MILK, INK = '#bba2e1', '#7a5cac', '#d8eeff', '#372653'
PINK, TEAL = '#eea7e5', '#6fc5cb'


def riding(cw):
    if cw.name in ('idle', 'walk', 'run'):
        for f in range(1, cw.span+2):
            add_turn(cw, 'head', f, (0, 0, 1), -16)
    if cw.name != 'happy':
        return
    air = _ClipWriter(cw.info, 'fly', 33, loop=True)
    for f in range(1, 35):
        t = 2*np.pi*(f-1)/33
        air.set(f, 'root', loc=(0, 0, .175+.039*np.sin(t)))
        air.set(f, 'body', rot=[((1, 0, 0), .052*np.cos(t))])
        air.set(f, 'head', rot=[((1, 0, 0), -.08*np.cos(t-.4))])
        for j in range(3):
            air.set(f, 'tail'+str(j+1), rot=[((0, 0, 1), .164*np.sin(t-.7*j)),
                                              ((1, 0, 0), .10*np.cos(t-.7*j))])
    air.commit()


def streamers(m):
    # 尾巴分在三个不同的平面，顶端留出透空；颜色沿周向连续
    paths = [
        [(-.02, .311, .414), (-.158, .484, .47), (-.213, .53, .557), (-.216, .492, .69),
         (-.169, .407, .774), (-.194, .445, .855), (-.239, .553, .857), (-.269, .613, .79)],
        [(0, .32, .42), (-.019, .519, .552), (.032, .51, .695), (.067, .394, .815),
         (.062, .395, .924), (.041, .48, .964), (.019, .566, .93)],
        [(.032, .298, .425), (.159, .437, .525), (.211, .484, .594), (.219, .432, .649),
         (.224, .31, .649), (.272, .267, .711), (.235, .281, .808)]]
    for j, pts in enumerate(paths):
        bone = 'tail'+str(j+1)
        m.bone(bone, 'body', pts[0], pts[1])
        r = [.034]+[.032+.005*np.sin(i) for i in range(len(pts)-3)]+[.026, .002]
        sk = Skin(FUR, tip(PINK if not j else '#dfccff', start=.31, soft=.32),
                  gradient(DARK, axis=(0, 0, -1), lo=-.71, hi=-.44, alpha=.6))
        m.add(_wrap_part('plume'+str(j), *_tube_mesh(pts, r, segs=7, samples=17),
                         sk, bone=bone, line=.76))


def lotus(m):
    # 上层直立，下层向外翻开。内外两面都留有靛色花边
    petal = [(0, -.019), (.041, .022), (.035, .077), (0, .128, 1), (-.038, .071), (-.044, .022)]
    for j, (x, y, z, tilt, length) in enumerate([
            (0, -.306, .865, 0, 1.1), (.031, -.29, .859, 37, 1.04),
            (.035, -.333, .859, 63, .94), (.016, -.382, .852, 41, .78),
            (.016, -.375, .847, 92, .68)]):
        a = np.radians(tilt)
        p = Puff(petal, at=(x, y, z), dir=(np.sin(a), -.09, np.cos(a)), face=(.11, -1, .18),
                 size=length*1.09, thick=.04, rim=.008, cup=.09)
        sk = Skin(TEAL, p.along(PINK, .32, .82), p.edge('#564575', .007),
                  p.line('#fff2fc', [(-.023, .068), (-.019, .083), (0, .112)], .006))
        m.add(p.part(f'petal{j}.L', sk, bone='head', tris=66), both=x>0)


def build():
    m = Mon('mindra', gait='float', hover=.09, tail_wag=.23, energy=.74, habit='ear_flick')
    m.bone('body', None, (0, .18, .23), (0, -.202, .416))
    m.bone('head', 'body', (0, -.25, .555), (0, -.334, .873))
    cloud = Clay(k=.045)
    cloud.ell((0, 0, .179), (.329, .572, .133), bone='body')
    for i in range(10):
        a = i*np.pi/5
        cloud.ell((.216*np.sin(a), .398*np.cos(a), .154+.019*np.cos(3*a)),
                  (.17, .197, .119+.014*np.cos(a*4)), bone='body')
    c = Clay(k=.029)
    c.tube([(0, .238, .431), (0, .08, .435), (0, -.145, .437)],
           r=[.139, .132, .144], bone='body', name='torso')
    c.ell((0, -.198, .505), (.163, .167, .19), bone='body', name='bib')
    c.ell((0, -.305, .723), (.173, .149, .157), bone='head', name='head')
    c.ell((0, -.39, .639), (.081, .088, .065), bone='head', name='chin')
    c.ell((.028, -.441, .642), (.043, .052, .034), bone='head', both=True, k=.009, name='lip.L')
    for i in range(2):
        lock(c, [(.102, -.326, .676+i*.038), (.14, -.326, .664+i*.038), (.186, -.33, .647+i*.038)],
             .041, tip=.004, both=True, bone='head', name=f'cheek{i}.L')
    c.ell((.102, .211, .399), (.092, .129, .119), both=True, bone='body', name='leg.L')
    c.ell((.158, .109, .326), (.063, .136, .051), both=True, bone='body', name='hind.L')
    c.tube([(.114, -.155, .456), (.147, -.203, .335), (.116, -.291, .326), (.075, -.425, .306)],
           r=[.062, .058, .043, .041], bone='body', both=True, name='wrist.L')
    c.ell((.077, -.439, .309), (.058, .075, .049), bone='body', both=True, name='paw.L')
    skin = Skin(FUR, gradient('#8971bd', axis=(0, 0, -1), lo=-.548, hi=-.233, alpha=.65),
                patch(MILK, c=(0, -.355, .518), r=(.117, .102, .16)),
                prim_color([c.prim_id(n) for n in ('chin', 'lip.L', 'lip.R')], MILK),
                strokes(INK, [[(x, -.504, .34), (x-.005, -.515, .315), (x-.004, -.501, .28)]
                             for x in (.064, .101)], w=.005))
    body = m.add(c.build('body', skin, tris=1630, voxel=.009, face=False))
    face(m, body, style='bead', at=(0, -.45, .725), size=(.079, .071), gap=.068, mouth=None,
         cheek=None, skin_col=FUR, pupil=INK, iris='#d58674', rim=INK)
    eyes_paint(m, iris='#b7788b', pupil=INK, rim=INK, cut=.512, slope=.27, iris_r=.807, line=.187)
    m.add(face_draw(body, (0, -.492, .634), [
        ('fill', [(-.029, .028), (0, .025), (.029, .028), (0, .001)], INK),
        ('oval', (0, .021, .021, .009), '#9564af'),
        ('line', [(0, .014), (0, -.01)], .006, INK),
        ('line', [(-.062, .003), (-.04, -.017), (0, -.008), (.04, -.017), (.062, .003)], .007, INK)]))
    ear = Puff([(-.046, -.015), (-.056, .058), (.016, .159, 1), (.064, .085), (.042, -.019)],
               at=(.126, -.277, .776), dir=(.453, 0, 1), face=(.25, -1, 0), thick=.069, rim=.012, cup=.22)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(.01, .144), both=True)
    m.add(ear.part('ear.L', Skin(FUR, ear.fill(DARK, [(-.036, .041), (.015, .13, 1), (.04, .049), (.01, .015)],
               sides='front'), ear.edge('#59477b', .008)), bone='ear.L', tris=121), both=True)
    p, n = surface_at(body, (0, 0, .786), (0, -1, 0))
    m.add(gem_plate(p, n, [(0, -.049), (.028, 0), (0, .05), (-.028, 0)], col='#b762ff',
                    dark='#6526b3', light='#fffaff', bone='head', height=.023))
    m.add(cloud.build('cloud', Skin('#fff7ff', gradient('#c9b1ea', axis=(0, 0, -1), lo=-.24, hi=-.045),
                                   fold_ao(.33, col='#a18dd5')), tris=498, face=False))
    # 最下方的长尾贴着云缘回绕，双色尾尖向下
    loop = [(-.045, .285, .407), (-.202, .373, .346), (-.32, .36, .263),
            (-.374, .236, .226), (-.382, .082, .242), (-.384, -.056, .288),
            (-.391, -.141, .265), (-.394, -.158, .164), (-.387, -.118, .118)]
    m.add(_wrap_part('drape', *_tube_mesh(loop, [.04, .041, .041, .043, .042, .048, .044, .025, .002],
                     segs=7, samples=19), Skin(FUR, tip('#e5a7e8', start=.43, soft=.18)), bone='body'))
    streamers(m)
    lotus(m)
    tex_dense(m, {'cloud': .55, 'plume*': .68, 'petal*': .82})
    return clip_tweak(m, riding)
