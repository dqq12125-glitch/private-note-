# 花瓣仔：六片桃红花瓣拱着黄花心，尾巴长成一片有分脉的阔叶
from kit import *
from mons.seedlet import MILK, front, frame, roots

GREEN, DEEP, INK, PINK = '#99b956', '#688843', '#354c24', '#f6608a'
MASK = [(0, .118), (.117, .152), (.17, .252), (.161, .362), (.11, .512, 1),
        (.184, .553), (.212, .618), (.202, .685), (.16, .701), (.077, .672), (0, .652)]
TAIL = [(0, .142, .235), (-.113, .278, .221), (-.231, .377, .277),
        (-.265, .4, .357), (-.282, .414, .413)]


def foliage(m, at, direction, bone, name, size, base, shade, ink, tris, serrated=False):
    outline = [(0, -.024), (.071, .031), (.108, .112), (.09, .208),
               (.018, .291), (-.093, .339, 1), (-.075, .254), (-.108, .138), (-.094, .055)]
    if serrated:
        outline = [(0, -.025), (.089, .08), (.10, .163, 1), (.065, .133, 1),
                   (.061, .212), (-.024, .274), (-.082, .345, 1), (-.119, .242),
                   (-.104, .15, 1), (-.054, .133, 1), (-.102, .12, 1), (-.063, .04)]
    f = Puff(outline, at=at, dir=direction, face=(-.51, -1, .18), size=size, thick=.068*size,
             bend=-16, cup=-.16, rim=.012*size)
    def vein(pts, w):
        return f.line(ink, [(x*size, y*size) for x, y in pts], w*size)
    sk = Skin(shade, f.along(base, .05, .74), f.edge('#c3d873', .008*size, alpha=.66),
              vein([(0, 0), (.012, .11), (.005, .2), (-.054, .295)], .0075),
              vein([(.009, .075), (-.022, .103), (-.07, .127)], .0048),
              vein([(.009, .11), (.043, .143), (.063, .182)], .0048),
              vein([(.006, .174), (-.017, .206), (-.058, .233)], .0045),
              vein([(.004, .202), (.012, .236), (.006, .257)], .004))
    m.add(f.part(name, sk, bone=bone, tris=tris))


def flower(m):
    center = np.array([0., -.093, .99])
    axis = unit([0, -.525, 1])
    m.bone('ear.L', 'head', center - axis*.042, center + axis*.064)
    for i in range(6):
        a = i * np.pi/3 - .07
        d = np.array([np.sin(a), -.885*np.cos(a), -.465*np.cos(a)])
        f = Puff([(0, -.012), (.038, .012), (.075, .085), (.078, .146), (.045, .187), (0, .203)],
                 sym=True, at=center+d*.042, dir=d+axis*.28, face=axis, thick=.068, size=1.09,
                 bend=-49, cup=.105, rim=.014)
        sk = Skin(PINK, f.edge('#bd385e', .017), f.along('#ff9c9c', .16, .68, alpha=.4),
                  f.line('#9b2f57', [(0, .008), (.008, .072), (.024, .125)], .0085))
        m.add(f.part(f'petal{i}', sk, bone='ear.L', tris=123))
    heart = Clay()
    heart.ell(center+axis*.026, (.075, .073, .046), rot=(21, 0, 0), bone='ear.L')
    m.add(heart.build('heart', Skin('#ffdb61', gradient('#e78943', axis=-axis, lo=-.94, hi=-.89)),
                      tris=108, voxel=.007, face=False))


def build():
    m = Mon('petalpal', gait='biped', plant=True, habit='look', ear_soft=.73, tail_wag=.72,
            attack_style='swipe', arms_wide=True)
    arm = [(.156, -.045, .534), (.238, -.098, .446), (.275, -.149, .343)]
    frame(m, (.155, 0, .244), arm[0], arm[-1], TAIL, .533, .94)
    c = Clay(k=.047)
    c.bean([(.103, 0, 0), (.283, .234, .216), (.33, .229, .207),
            (.529, .187, .168), (.668, .191, .177, -.027), (.756, 0, 0)],
           bones=['body', 'head'], name='torso')
    c.ell((0, -.04, .744), (.244, .219, .23), bone='head', name='head')
    c.ell((0, -.121, .633), (.236, .194, .144), bone='head', k=.054, name='snout')
    c.tube([(.15, .005, .229), (.164, -.005, .174), (.166, -.019, .068)],
           r=[.087, .09, .069], bone='leg.L', both=True, k=.028, name='leg.L')
    roots(c, .166, 1.11)
    skin = Skin(GREEN, gradient(DEEP, axis=(0, 0, -1), lo=-.57, hi=-.08),
                front(MILK, MASK, [c.prim_id(n) for n in ('torso', 'head', 'snout')]),
                spots('#94b351', [(.203, -.074, .194, .067)], stretch=(1, .8, 1.18)),
                gradient('#ab8052', axis=(0, 0, -1), lo=-.09, hi=-.071))
    body = m.add(c.build('body', skin, tris=1850, voxel=.008, face=False))
    m.add(limb(body, arm, r=[.059, .068, .062], skin=Skin(GREEN, gradient(DEEP, by='u', lo=.34, hi=.93)),
               tris=188), both=True)
    for i, (x, z) in enumerate([(.23, .341), (.259, .297), (.298, .298), (.325, .319)]):
        y = -.193 if i < 3 else -.163
        claw = lathe_part(f'claw{i}.L', Skin(PINK, root('#a42656', end=.21, soft=.09)),
                          [(z-.039, 0), (z-.022, .019), (z+.012, .023), (z+.034, .015), (z+.039, 0)],
                          c=(x, y), segs=6, bone='arm.L')
        claw.v[:, 0] -= (claw.v[:, 2]-z)*.22
        m.add(claw, both=True)
    radii = [.117, .1, .072, .043, .028]
    path = Path([(*p, r) for p, r in zip(TAIL, radii)], n=48)
    sk = Skin(DEEP, tube_belly('#d4deac', path, [(0, (0, 0, -1)), (1, (-1, .6, -.1))], width=62))
    m.add(limb(body, TAIL, r=radii, bones=['tail1', 'tail2'], name='tail', skin=sk, tris=252))
    foliage(m, TAIL[-1], (-.026, .04, 1), 'tail2', 'leaf', 1.08, '#adca5f', '#749342', INK, 325)
    face(m, body, style='bead', at=(0, -.254, .739), gap=.117, size=(.112, .126),
         iris=DEEP, pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=GREEN)
    eyes_paint(m, iris='#637e35', pupil=INK, rim=INK, iris_r=.8, look=(-.064, -.087))
    m.add(face_draw(body, (0, -.317, .644), [
        ('line', [(-.126, .025), (-.089, -.005), (0, -.023), (.089, -.005), (.126, .025)], .013, INK),
        ('line', [(-.143, .018), (-.13, .03), (-.117, .028)], .014, INK),
        ('line', [(.143, .018), (.13, .03), (.117, .028)], .014, INK),
        ('line', [(-.038, .041), (-.024, .032)], .01, INK),
        ('line', [(.038, .041), (.024, .032)], .01, INK)], offset=.0022))
    flower(m)
    return tex_dense(m, {'claw*': .63, 'petal*': .81})
