# 摇篮灵：月牙冠、层叠卷羊毛、小粉蹄和一根打卷的星尾
from kit import *
from kit.anim import _ClipWriter
from kit.parts import _tube_mesh, _wrap_part

PINK, LILAC, INK, FACE = '#ffc6df', '#c096cf', '#542c54', '#ffccdd'
GOLD, HONEY, ICE = '#ffdc88', '#bf774d', '#e4f7ff'
RIBBON = [(0, .335, .432), (-.206, .519, .324), (-.29, .521, .19), (-.36, .418, .143),
          (-.39, .278, .167), (-.37, .188, .099), (-.405, .249, .031),
          (-.422, .325, .065), (-.418, .276, .118), (-.444, .191, .057)]


def wings(m):
    w = Puff([(-.041, -.024), (-.063, .059), (-.066, .159), (-.053, .231), (-.009, .324, 1),
              (.017, .25), (.017, .166, 1), (.05, .235), (.065, .172), (.052, .099, 1),
              (.086, .136), (.089, .092), (.064, .036), (.019, -.018)],
             at=(.276, -.014, .651), dir=(.57, .56, .91), face=(.43, -1, .27),
             thick=.046, rim=.008, cup=.16, bend=-8, size=1.13)
    sk = Skin(ICE, w.edge('#997a9a', .006),
              w.line('#a1accf', [(.016, .216), (.008, .157), (-.028, .095), (-.025, .035)], .009),
              w.line('#a1accf', [(.058, .136), (.036, .098), (-.014, .056)], .008),
              w.line(GOLD, [(-.025, .004), (-.05, .096), (-.044, .18), (-.01, .282)], .009))
    bird_wing(m, w, sk, wrist=.44, soft=.21, tris=222)


def flight(cw):
    # 标准动作写完时另建一条循环。腕骨滞后于肩，拍到下方再兜起翼尖
    if cw.name in ('idle', 'walk', 'run'):
        for f in range(1, cw.span+2):
            add_turn(cw, 'head', f, (0, 0, 1), -15)
    if cw.name != 'happy':
        return
    air = _ClipWriter(cw.info, 'fly', 24, loop=True)
    for f in range(1, 26):
        t = (f-1)*np.pi/12
        air.set(f, 'root', loc=(0, 0, .22+.042*np.sin(t)))
        air.set(f, 'body', rot=[((1, 0, 0), .065*np.cos(t))])
        air.set(f, 'head', rot=[((1, 0, 0), -.07-.088*np.cos(t-.4))])
        air.set(f, 'tail1', rot=[((1, 0, 0), .32+.11*np.cos(t-.8))])
        for side, s in [('L', 1), ('R', -1)]:
            air.set(f, 'wing.'+side, rot=[((0, 0, 1), -.61*s), ((0, 1, 0), s*(.75+.61*np.sin(t)))])
            air.set(f, 'wing.tip'+side, rot=[((0, 1, 0), s*(.22+.39*np.sin(t-.87)))])
    air.commit()


def build():
    m = Mon('lullaby', gait='float', hover=.135, energy=.72, tail_wag=.28, ear_soft=.72, habit='ear_flick')
    m.bone('body', None, (0, .191, .304), (0, -.166, .506))
    m.bone('head', 'body', (0, -.166, .506), (0, -.379, .844))
    m.bone('tail1', 'body', RIBBON[0], RIBBON[3])
    c = Clay(k=.019)
    c.ell((0, .023, .463), (.319, .394, .296), bone='body', name='center')
    curls = []
    # 各圈错位，羊毛的螺线沿各团子的法向画。背中央保留一块连续的绒面
    for row, (n, z, rx, ry, r) in enumerate([(9, .29, .227, .293, .124),
                                            (12, .462, .288, .372, .135),
                                            (10, .599, .24, .32, .127)]):
        for j in range(n):
            a = 2*np.pi*(j+.5*(row%2))/n
            u, v = np.sin(a), -np.cos(a)
            p = np.array([rx*u, ry*v+.01, z+.021*np.cos(5*a)])
            if row == 2 and v < -.63:
                continue
            normal = unit(np.array([u, v, (row-1)*.51]))
            c.ell(p, (r, r, r), bone='body')
            curls.append((p+normal*r, normal, r*(.477+.105*np.cos(j)), j*57))
    c.ell((0, -.32, .663), (.19, .142, .173), bone='head')
    c.ell((0, -.396, .651), (.146, .141, .157), bone='head', name='face')
    c.ell((0, -.48, .56), (.088, .083, .075), bone='head', name='nose')
    for j, (x, y, z, r) in enumerate([(0, -.454, .774, .085), (.111, -.423, .765, .078),
                                       (.156, -.345, .72, .085), (.149, -.407, .561, .09),
                                       (.116, -.293, .813, .092), (0, -.271, .824, .089)]):
        c.ell((x, y, z), (r, r, r), k=.024, bone='head', both=x>0)
        for s in ([1, -1] if x else [1]):
            normal = unit(np.array([s*x*3.2, -1, .19]))
            curls.append((np.array([s*x, y, z])+normal*r, normal, r*.63, 123+j*79))
    sk = Skin(PINK, gradient(LILAC, axis=(0, 0, -1), lo=-.64, hi=-.183),
              fold_ao(.79, col='#8755a0', lo=.22, hi=.86),
              curl_marks('#845083', curls, w=.006, turns=1.17, face_min=.14),
              prim_color([c.prim_id('face'), c.prim_id('nose')], FACE))
    body = m.add(c.build('wool', sk, tris=2090, voxel=.011, face=False))
    face(m, body, style='bead', at=(0, -.509, .648), gap=.075, size=(.082, .061),
         pupil=INK, iris=HONEY, rim=INK, mouth=None, cheek=None, skin_col=FACE)
    eyes_paint(m, pupil=INK, iris='#d69351', rim=INK, cut=.244, slope=-.035, line=.23, look=(0, .11), iris_r=.84)
    m.add(face_draw(body, (0, -.561, .548), [
        ('line', [(-.05, -.007), (-.025, -.019), (0, -.008), (.024, -.019), (.046, -.006)], .006, INK),
        ('line', [(0, -.007), (0, .011)], .007, INK),
        ('fill', [(-.027, .026), (0, .022), (.027, .026), (0, .004)], '#983f67')]))
    ear = Puff([(-.03, -.02), (-.021, .087), (0, .122, 1), (.037, .073), (.03, -.02)],
               at=(.164, -.422, .677), dir=(1, .02, -.167), thick=.054, rim=.009, cup=.2)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(0, .11), both=True)
    m.add(ear.part('ear.L', Skin(FACE, ear.line('#ba6188', [(0, .01), (.008, .052), (0, .093)], .019,
               sides='front')), bone='ear.L', tris=81), both=True)
    for j, y in enumerate([-.216, .214]):
        bone = 'body'
        m.add(limb(body, [(.158, y, .239), (.16, y, .154), (.164, y-.029, .105)],
                   [.068, .048, .036], bone=bone, skin=Skin(PINK, band_layer('#dd8393', (0, 0, 1),
                   [(.068, .133)])), tris=68, name=f'hoof{j}.L'), both=True)
    moon = Puff([(.056, .115, 1), (-.034, .11), (-.097, .036), (-.09, -.052), (-.014, -.095),
                 (.073, -.071), (.114, .014, 1), (.06, -.031), (.001, -.014), (-.023, .051)],
                at=(0, -.412, .891), thick=.069, rim=.011)
    m.add(moon.part('moon', Skin(GOLD, moon.edge(HONEY, .009), moon.along('#fff3c5', .45, 1)),
                    bone='head', tris=153))
    m.add(_wrap_part('silk', *_tube_mesh(RIBBON, [.041, .043, .041, .034, .027, .019, .016, .015, .013, .011],
                     segs=6, samples=30), Skin(PINK, gradient(LILAC, axis=(1, 0, 0), lo=-.322, hi=-.29)), bone='tail1'))
    star = Puff(star_poly(.052, .029, 5, rot=91), at=RIBBON[-1], face=(-.7, -1, 0), thick=.037, rim=.006)
    m.add(star.part('star', Skin(GOLD, star.edge(HONEY, .007)), bone='tail1', tris=91))
    wings(m)
    tex_dense(m, {'moon': .72, 'silk': .58, 'hoof*': .65})
    return clip_tweak(m, flight)
