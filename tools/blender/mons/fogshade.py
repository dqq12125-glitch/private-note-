# 迷雾影：雾灵一族的圆耳和浅口鼻，紫色眼罩、弯角和露齿笑
import math

from kit import *
from mons.songlet import moves, lean, X, Y, Z

GREY, PALE, INK, PLUM = '#87999f', '#d5dbe1', '#413956', '#8763b6'
MASK = [(0, .7), (.081, .668), (.164, .663), (.206, .724), (.201, .8, 1),
        (.15, .788), (.087, .794), (.027, .759), (0, .752)]


def grin(m, body):
    face(m, body, style='bead', at=(0, -.362, .728), size=(.102, .116), gap=.106,
         iris=PLUM, pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=PLUM)
    sclera_eyes(m, '#a28bc7', pupil=INK, rim=INK, frac=.65, inward=.23, fill=(.8, .83))
    top = [(-.104, 0), (-.068, -.016), (0, -.022), (.068, -.016), (.104, .004)]
    bottom = [(.104, .004), (.077, -.041), (.036, -.067), (-.023, -.072),
              (-.074, -.05), (-.104, 0)]
    m.add(face_draw(body, (0, -.416, .626), [
        ('fill', top+bottom[1:-1], '#fffefa'), ('line', top, .008, INK), ('line', bottom, .008, INK),
        ('line', [(-.063, -.017), (-.056, -.06)], .005, INK),
        ('line', [(.053, -.018), (.049, -.061)], .005, INK),
        ('line', [(.092, .009), (.105, .008), (.115, -.004)], .007, INK),
        ('line', [(0, -.021), (-.002, .027)], .005, INK),
        ('oval', (0, .034, .036, .02), INK), ('oval', (0, .036, .029, .013), '#80669e'),
        ('oval', (-.004, .041, .019, .004), '#b69bd1')], n=7))


def mist(m, name, spheres, trail, bone, tris, pair=True):
    c = Clay(k=.011)
    for x, y, z, r in spheres:
        c.ell((x, y, z), (r, r, r), bone=bone)
    if trail:
        c.tube(trail, bone=bone)
    x, y, z, r = spheres[0]
    # 云纹顺着主云团两侧的法线绕回去
    sk = Skin('#b39cc8', gradient('#e0e2ec', axis=(0, 0, 1), lo=z-r, hi=z+r))
    for d in [(.68, -1, 0), (.55, 1, .12)]:
        p, n = c.surface((x, y, z), d)
        u = np.cross((0, 0, 1), n)
        u /= np.linalg.norm(u)
        v = np.cross(n, u)
        curl = []
        for t in np.linspace(0, 1, 10):
            a = -1.4 + t*5.6
            curl.append(p + r*(.79-.58*t)*(np.cos(a)*u + np.sin(a)*v))
        sk.layers.append(strokes('#67567f', [curl], dir=n, w=.0054, depth=r*.62, both=False))
    m.add(c.build(name, sk, tris=tris, voxel=.008, sym=False, face=False), both=pair)


def fly(turn, u):
    # 没有翅膀，像一团雾往前飘：身子前倾、一起一伏，尾巴一节节甩成波浪，领云错开半拍鼓缩
    t = 2 * math.pi * u
    pitch = .40 + .07 * math.sin(t - .9)
    lean(turn, pitch, .20 + .060 * math.sin(t))
    turn('head', (X, -pitch * .80 - .05 * math.sin(t - .7)), (Y, .07 * math.sin(t - .4)))
    turn('tail1', (X, -.34 + .30 * math.sin(t - 1.4)), (Z, .20 * math.sin(t - .9)))
    turn('tail2', (X, -.10 + .42 * math.sin(t - 2.6)), (Z, .28 * math.sin(t - 2.0)))
    for side, s in (('L', 1), ('R', -1)):
        # 两只手张开一点，慢慢划雾
        turn('arm.' + side, (X, -.20 + .34 * math.sin(t - 1.1)), (Y, -s * (.46 + .20 * math.cos(t - 1.1))))
        turn('ear.' + side, (X, -.20 + .14 * math.sin(t - 1.8)))
        w = math.sin(t - 2.0 - (.9 if s < 0 else 0))
        k = 1.07 + .10 * math.sin(t - .6 - (.9 if s < 0 else 0))
        turn('prop.puff' + side, (X, .10 * w), loc=(s * .012 * w, .022, .030 * w), scale=(k, k, k))


def build():
    m = Mon('fogshade', gait='float', hover=.115, tail_wag=.71, habit='look', ear_soft=.8, energy=.9)
    m.bone('body', None, (0, 0, .105), (0, -.065, .504))
    m.bone('head', 'body', (0, -.065, .504), (0, -.127, .896))
    m.bone('ear.L', 'head', (.183, -.089, .822), (.263, -.088, .935), both=True)
    m.bone('arm.L', 'body', (.215, -.105, .456), (.274, -.277, .237), both=True)
    m.bone('tail1', 'body', (0, .121, .16), (.165, .305, .163))
    m.bone('tail2', 'tail1', (.165, .305, .163), (.326, .375, .313))
    # 肩上两团领云各给一根骨头，飘的时候能自己起伏（老动作里跟着身子，和原来一样）
    m.bone('prop.puffL', 'body', (.257, -.02, .565), (.257, -.02, .665))
    m.bone('prop.puffR', 'body', (-.257, -.02, .565), (-.257, -.02, .665))
    c = Clay(k=.05)
    c.ell((0, -.126, .71), (.253, .235, .218), bone='head', name='head')
    c.ell((0, -.177, .639), (.259, .218, .151), bone='head', name='jowl')
    c.ell((0, -.295, .607), (.167, .124, .101), bone='head', name='muzzle')
    c.ell((.219, -.102, .854), (.106, .063, .109), bone='ear.L', k=.021, both=True, name='ear.L')
    c.bean([(.041, 0, 0, .083), (.215, .293, .268, .049), (.319, .303, .283),
            (.474, .255, .217, -.032), (.628, 0, 0, -.07)], bone='body', name='body')
    c.tube([(0, .117, .181, .144), (.143, .232, .142, .108), (.245, .332, .158, .087),
            (.27, .344, .268, .048), (.33, .37, .311, .024)], bones=['tail1', 'tail2'], k=.086, name='tail')
    heads = [c.prim_id(n) for n in ('head', 'jowl', 'muzzle')]
    sk = Skin(GREY, gradient('#b4b3c8', axis=(0, 0, -1), lo=-.187, hi=-.051),
              patch(PALE, c=(0, -.232, .281), r=(.205, .171, .173), prim=c.prim_id('body')),
              patch(PALE, shape='front', c=(0, -.19, .604), r=(.163, .099), prim=heads),
              patch(PLUM, shape='front', c=(0, -.163, 0), poly=smooth_poly(MASK, sym=True),
                    edge_col='#5a427f', edge_w=.008, prim=heads),
              spots(PALE, [(.229, -.159, .849, .067)], ring=INK, ring_w=.007, stretch=(1, .69, 1.08)))
    body = m.add(c.build('body', sk, tris=1760, voxel=.009, face=False))
    grin(m, body)
    bent_horn(m, [(.101, -.268, .855), (.127, -.263, .89), (.137, -.25, .95), (.106, -.244, 1.007)],
              [.038, .049, .029, .005], Skin('#74549f', tip('#ab83d3', start=.28, soft=.67),
              band_layer('#523d75', (0, .14, 1), [(.863, .871), (.911, .918)])), segs=8, samples=8)
    pads = [(.275, -.35, .262, .029), (.236, -.33, .222, .014),
            (.269, -.336, .204, .016), (.306, -.33, .22, .014)]
    arm = limb(body, [(.219, -.103, .451), (.29, -.165, .347), (.275, -.268, .247)],
               r=[.083, .095, .086], bone='arm.L', tris=267,
               skin=Skin(GREY, spots('#755398', pads, stretch=(1, 1.5, 1.04), ring=INK, ring_w=.004)))
    m.add(arm, both=True)
    mist(m, 'collar.L', [(.272, -.052, .557, .081), (.281, .032, .593, .094),
         (.233, -.125, .526, .061), (.197, -.189, .507, .051), (.217, .111, .572, .074)],
         [(.19, -.189, .506, .045), (.155, -.234, .481, .03), (.132, -.251, .445, .006)], 'prop.puffL', 328)
    mist(m, 'cuff.L', [(.36, -.182, .359, .065), (.363, -.097, .375, .065)],
         [(.354, -.134, .371, .043), (.408, -.122, .391, .026), (.455, -.133, .461, .005)], 'arm.L', 159)
    mist(m, 'haze', [(.362, .377, .319, .072), (.405, .386, .38, .065), (.29, .375, .364, .061)],
         [(.397, .388, .381, .046), (.37, .38, .467, .025), (.424, .387, .531, .007)], 'tail2', 302, False)
    mist(m, 'hem', [(.197, .183, .072, .078), (.268, .195, .114, .062),
                    (.115, .171, .065, .062)], None, 'tail1', 157, False)
    return moves(m, {'fly': (36, True, fly)}, new=('prop.puffL', 'prop.puffR'), step=2)