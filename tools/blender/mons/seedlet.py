# 小种子：头顶一大一小两片芽，尾梢也长一对，粉色掌尖和三趾根足
import math
from kit import *

WHEAT, MILK, INK, ROSE = '#d2b66f', '#f0f4dc', '#694022', '#f591a0'
MASK = [(0, .127), (.126, .16), (.160, .262), (.124, .430), (.110, .472, 1),
        (.184, .522), (.219, .583), (.208, .642), (.152, .672), (.074, .676), (0, .668)]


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
    c.ell((x, -.036, .048), (.074*size, .086*size, .045), bone='leg.L', both=True, k=.019, name='foot.L')
    for i in (-1, 0, 1):
        c.ell((x + i*.057*size, (-.121 + abs(i)*.027)*size, .031),
              (.029*size, .074*size, .031), rot=(0, 0, i*36), bone='leg.L',
              both=True, k=.014, name=f'toe{i}.L')


# 照原画描的两片叶：茎、小叶、分岔、大叶（单位 = 整只的高，茎根在原点）
SPRIG = [(-.022, -.02), (.020, -.02), (.017, .068), (.038, .092), (.062, .152), (.058, .243, 1), (.012, .222),
         (-.022, .185), (-.031, .142, 1), (-.055, .175), (-.100, .204), (-.170, .217), (-.248, .203), (-.313, .166, 1),
         (-.262, .118), (-.205, .066), (-.130, .044), (-.060, .056), (-.024, .044)]


def buds(m, name, pos, bone, size, colors, tris, aim, face_, thick, bend=14, cup=-.03):
    # 两条叶脉从同一根茎上分岔，两面都画；大叶下半边泛绿
    f = Puff(SPRIG, at=pos, dir=aim, face=face_, thick=thick, rim=.0095 if size > .8 else .0075, cup=cup, bend=bend, size=size)
    base, edge, inner, green, amount = colors
    def rib(pts, w=.0085):
        return f.line('#6d4224', [(x*size, y*size) for x, y in pts], w*max(size, .75))
    low = [(-.290, .148, 1), (-.220, .142), (-.150, .122), (-.085, .096), (-.035, .070, 1), (-.055, .02), (-.150, .01), (-.300, .07)]
    skin = Skin(base, f.along(inner, .30, .92), f.fill(green, [(p[0]*size, p[1]*size) + tuple(p[2:]) for p in low], soft=.020*size, alpha=amount),
                f.edge(edge, .013*size),
                rib([(-.002, .010), (-.012, .070), (-.052, .122), (-.120, .160), (-.205, .172)]),
                rib([(-.004, .050), (.000, .110), (.026, .178)], .0075))
    m.add(f.part(name, skin, bone=bone, tris=tris))


def arms_out(cw):
    """放招、高兴时手往两边斜着张开：头比肩膀宽，照直举会戳进腮帮子"""
    if cw.name not in ('cast', 'happy'): return
    from mathutils import Quaternion, Vector
    info = cw.info
    for an in info.arms:
        b = info.bone_map[an]; Rl = b.matrix_local.to_3x3(); sd = info.side(an)
        d0 = (b.tail_local - b.head_local).normalized()
        goal = Vector((sd*.93, -.34, .04)).normalized()
        for rec in cw._data.get(an, {}).values():
            d = Rl @ (Quaternion(rec['q']) @ (Rl.inverted() @ d0)); ang = math.degrees(d0.angle(d))
            if d.z <= d0.z + .02: continue
            k = min(1., ang/38.); t = (d0*(1 - k) + goal*k).normalized(); qw = d0.rotation_difference(t)
            q = Quaternion(Rl.inverted() @ qw.axis, qw.angle); rec['q'] = (q.w, q.x, q.y, q.z)


def build():
    m = Mon('seedlet', gait='biped', ear_soft=1.18, tail_wag=.9, energy=1.08,
            habit='look', plant=True, attack_style='lunge')
    tail = [(-.004, .112, .176), (-.090, .218, .138), (-.190, .280, .160), (-.254, .302, .262)]
    arm = [(.138, -.028, .460), (.202, -.052, .386), (.234, -.080, .308)]
    frame(m, (.126, 0, .24), arm[0], arm[-1], tail, .49, .878)
    c = Clay(k=.045)
    c.bean([(.117, 0, 0), (.314, .187, .186), (.348, .185, .180),
            (.470, .160, .145), (.634, .184, .16, -.016), (.718, 0, 0, -.02)],
           bones=['body', 'head'], name='torso')
    c.ell((0, -.044, .664), (.240, .212, .222), bone='head', name='head')
    c.ell((0, -.124, .588), (.236, .197, .140), bone='head', name='snout', k=.058)
    c.tube([(.128, 0, .237), (.134, -.002, .161), (.128, -.008, .061)],
           r=[.079, .084, .061], bone='leg.L', k=.031, both=True, name='leg.L')
    roots(c, .128, .97)
    skin = Skin(WHEAT, gradient('#b98c58', axis=(0, 1, 0), lo=.06, hi=.26, alpha=.55), gradient('#c28670', axis=(0, 0, -1), lo=-.176, hi=-.042),
                front(MILK, MASK, [c.prim_id(n) for n in ('torso', 'head', 'snout')]),
                spots('#f7d68e', [(0, -.148, .846, .041)], stretch=(1, .85, .5)))
    body = m.add(c.build('body', skin, tris=2420, voxel=.009, face=False))

    def fingers(q):
        # 小手三个短短的尖
        for a, l in ((-1, .034), (0, .042), (1, .034)):
            q.cone((.234 + a*.013, -.082 - a*.008, .302), (.238 + a*.028, -.090 - a*.018, .306 - l), .024, .012, round=.010, bone='arm.L', k=.008)
    m.add(limb(body, arm, r=[.044, .047, .035], more=fingers, voxel=.0085,
               skin=Skin(WHEAT, patch(ROSE, c=(.240, -.090, .274), r=(.080, .075, .054), rot=(12, 0, 0))),
               tris=300, reach=.035), both=True)
    m.add(limb(body, tail, r=[.066, .057, .036, .015], bones=['tail1', 'tail2'], name='tail',
               skin=Skin(WHEAT, gradient('#ead48e', by='u', lo=.12, hi=.82)), tris=280))
    face(m, body, style='bead', at=(0, -.24, .682), gap=.122, size=(.076, .104),
         iris='#ba985d', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=WHEAT)
    m.add(face_draw(body, (0, -.31, .592), [
        ('fill', [(-.070, .020), (0, .006), (.070, .020), (.040, -.036), (0, -.050), (-.040, -.036)], '#7a3134'),
        ('oval', (0, -.025, .042, .0155), '#f895a0'),
        ('line', [(-.071, .019), (-.040, .009), (0, .005), (.040, .009), (.071, .019)], .010, '#55281a'),
        ('line', [(-.082, .013), (-.066, .030)], .009, INK),
        ('line', [(.082, .013), (.066, .030)], .009, INK)], offset=.0022))
    root = (-.012, -.070, .868)
    m.bone('ear.L', 'head', root, (-.150, -.075, 1.035))
    buds(m, 'sprout', root, 'ear.L', 1.0, (WHEAT, '#f7d496', '#e2a27c', '#a9b05a', .9), 460, (.065, .10, 1), (-.42, -1, .06), .046)
    buds(m, 'bud', tail[-1], 'tail2', .52, ('#b6b562', WHEAT, '#c0bf66', '#8fb84e', 1.), 230, (.02, .02, 1), (-.55, -1, .1), .034)
    clip_tweak(m, arms_out)
    return m
