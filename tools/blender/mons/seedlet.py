# 小种子：头顶一大一小两片芽，尾梢也长一对，粉色掌尖和三趾根足
from kit import *

WHEAT, MILK, INK, ROSE = '#d2b66f', '#f0f4dc', '#694022', '#f591a0'
MASK = [(0, .127), (.131, .16), (.171, .272), (.133, .448), (.114, .495, 1),
        (.187, .547), (.219, .608), (.207, .672), (.149, .7), (.071, .704), (0, .696)]


def front(color, outline, prim=None):
    return patch(color, shape='front', c=(0, 0, 0), depth=.017,
                 poly=smooth_poly(outline, sym=True), prim=prim)


def frame(m, hip, shoulder, wrist, tail, neck, top):
    m.bone('body', None, (0, 0, .154), (0, 0, neck))
    m.bone('head', 'body', (0, 0, neck), (0, -.03, top))
    m.bone('arm.L', 'body', shoulder, wrist, both=True)
    m.bone('leg.L', None, hip, (hip[0], -.034, 0), both=True)
    m.bone('tail1', 'body', tail[0], tail[2])
    m.bone('tail2', 'tail1', tail[2], tail[-1])


def roots(c, x, size):
    # 脚趾摊开，根部融进脚掌
    c.ell((x, -.036, .048), (.078*size, .088*size, .045), bone='leg.L', both=True, k=.019, name='foot.L')
    for i in (-1, 0, 1):
        c.ell((x + i*.059*size, (-.121 + abs(i)*.027)*size, .031),
              (.03*size, .076*size, .032), rot=(0, 0, i*38), bone='leg.L',
              both=True, k=.014, name=f'toe{i}.L')


def buds(m, name, pos, bone, size, colors, tris):
    # 两条叶脉从同一根茎上分岔，两面都画
    f = Puff([(-.022, -.018), (.016, -.018), (.019, .068), (.070, .117), (.072, .249, 1),
              (-.003, .206), (-.033, .143, 1), (-.136, .215), (-.25, .214), (-.355, .167, 1),
              (-.286, .114), (-.212, .052), (-.134, .045), (-.045, .053)],
             at=pos, dir=(-.026, .19, 1), face=(-.225, -1, .12), thick=.077*size,
             rim=.014*size, cup=-.116, bend=12, size=size)
    base, edge, inner = colors
    def rib(pts):
        return f.line('#81502a', [(x*size, y*size) for x, y in pts], .009*size)
    skin = Skin(base, f.along(inner, .26, .88), f.edge(edge, .016*size),
                rib([(0, 0), (-.022, .081), (-.108, .136), (-.241, .164)]),
                rib([(-.01, .066), (.006, .125), (.045, .201)]))
    m.add(f.part(name, skin, bone=bone, tris=tris))


def build():
    m = Mon('seedlet', gait='biped', ear_soft=1.18, tail_wag=.9, energy=1.08,
            habit='look', plant=True, attack_style='lunge')
    tail = [(0, .131, .238), (-.064, .254, .218), (-.143, .338, .254), (-.205, .401, .357)]
    arm = [(.147, -.044, .465), (.208, -.092, .399), (.235, -.151, .308)]
    frame(m, (.153, 0, .24), arm[0], arm[-1], tail, .5, .878)
    c = Clay(k=.045)
    c.bean([(.117, 0, 0), (.314, .204, .197), (.348, .201, .19),
            (.479, .171, .151), (.634, .184, .16, -.016), (.718, 0, 0, -.02)],
           bones=['body', 'head'], name='torso')
    c.ell((0, -.029, .674), (.244, .217, .222), bone='head', name='head')
    c.ell((0, -.106, .593), (.24, .197, .144), bone='head', name='snout', k=.058)
    c.tube([(.143, 0, .237), (.163, -.006, .161), (.16, -.021, .061)],
           r=[.079, .087, .064], bone='leg.L', k=.031, both=True, name='leg.L')
    roots(c, .16, .95)
    skin = Skin(WHEAT, gradient('#c28670', axis=(0, 0, -1), lo=-.176, hi=-.042),
                front(MILK, MASK, [c.prim_id(n) for n in ('torso', 'head', 'snout')]),
                spots('#f7d68e', [(0, -.148, .856, .041)], stretch=(1, .85, .5)))
    body = m.add(c.build('body', skin, tris=2460, voxel=.009, face=False))
    m.add(limb(body, arm, r=[.054, .061, .047], skin=Skin(WHEAT, patch(ROSE, c=(.254, -.162, .285), r=(.06, .058, .057))),
               tris=214, reach=.035), both=True)
    m.add(limb(body, tail, r=[.089, .072, .048, .023], bones=['tail1', 'tail2'], name='tail',
               skin=Skin(WHEAT, gradient('#ead48e', by='u', lo=.12, hi=.82)), tris=292))
    face(m, body, style='bead', at=(0, -.24, .713), gap=.114, size=(.087, .114),
         iris='#ba985d', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=WHEAT)
    m.add(face_draw(body, (0, -.31, .62), [
        ('fill', [(-.079, .021), (0, .008), (.079, .021), (.043, -.035), (0, -.047), (-.043, -.035)], '#67302a'),
        ('oval', (0, -.024, .047, .015), '#f895a0'),
        ('line', [(-.08, .02), (-.043, .01), (0, .007), (.043, .01), (.08, .02)], .011, '#55281a'),
        ('line', [(-.09, .015), (-.074, .029)], .01, INK),
        ('line', [(.09, .015), (.074, .029)], .01, INK)], offset=.0022))
    m.bone('ear.L', 'head', (0, -.089, .86), (-.166, -.087, 1.035))
    buds(m, 'sprout', (0, -.089, .862), 'ear.L', 1.06, (WHEAT, '#f7d496', '#e2a873'), 485)
    buds(m, 'bud', tail[-1], 'tail2', .546, ('#a7bb56', WHEAT, '#d1b56a'), 254)
    return m
