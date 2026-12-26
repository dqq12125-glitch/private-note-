# 跳跳蛙：承接小蝌蚪的耳廓、眼圈和翘尾，前腿撑起白下巴，脚趾末端有吸盘
from kit import *
from mons._swim44 import *

BLUE, ICE, GOLD, INK = '#45579c', '#c8cdec', '#ffdb57', '#1c284f'
MASK = [(0, .184), (.136, .232), (.178, .362), (.184, .479), (.259, .584),
        (.266, .68), (.226, .737), (.151, .753), (.071, .744), (0, .726)]


def moves(m):
    # swim：整只往前趴平（站着时背是斜的），前腿从胸口底下往后划，后腿一起往后蹬（蛙泳），前腿小幅划，尾巴左右摆；kneel：肚子沉下去、四条腿弯下来
    def swim(p, u):
        t = 2 * math.pi * u
        kick = ss(math.sin(t) * .5 + .5)
        p.lean(16, (0, 0, .35))
        p('body', (X, 2 * math.sin(t)))
        p('head', (X, -17 - 2 * math.sin(t)))
        for k, sg in (('l', 1), ('r', -1)):
            p('leg.b' + k, (X, 18 + 46 * kick), (Y, -sg * (30 - 18 * kick)))
            p('leg.f' + k, (X, 34 + 22 * math.sin(t + 2.2)), (Y, -sg * (18 + 8 * math.cos(t + 2.2))))
        for i, b in enumerate(('tail1', 'tail2')):
            p(b, (Z, (28 if i == 0 else 0) + (12 + 10 * i) * math.sin(t - 1.2 * i)), (X, -6 if i == 0 else 0))
        for k in 'LR':
            p('ear.' + k, (X, -8 - 5 * math.sin(t - .9)))

    def kneel(p, u):
        q = ss(u / .9)
        p('body', (X, 2 * q), loc=(0, 0, -.17 * q))
        for k, sg in (('l', 1), ('r', -1)):
            for leg in ('leg.f', 'leg.b'):
                p(leg + k, (Y, -sg * 20 * q), loc=(0, 0, -.17 * q), scale=(1 + .12 * q, 1 - .42 * q, 1 + .12 * q))
        p('head', (X, -3 * q))
        p('tail1', (X, -10 * q))

    def ride(cw):
        # 有人骑着跑：背上那块不许大起大落、不许左右翻
        if cw.name not in ('walk', 'run'):
            return
        from mathutils import Quaternion
        for b in ('body', 'spine2'):
            for rec in cw._data.get(b, {}).values():
                q = Quaternion().slerp(Quaternion(rec['q']), .35)
                rec['q'] = (q.w, q.x, q.y, q.z)
                rec['s'] = tuple(1 + (s - 1) * .3 for s in rec['s'])
    return clips(m, {'swim': (36, True, 8, swim, lambda u: .06 + .016 * math.sin(2 * math.pi * u)),
                     'kneel': (24, False, 6, kneel, 0.)}, fix=ride)


def build():
    m = Mon('hopfrog', gait='quad', energy=1.14, habit='look', ear_soft=.53, tail_wag=.74)
    quad_rig(m, hip=(0, .201, .381), chest=(0, -.164, .482), neck=(0, -.243, .573),
             top=(0, -.274, .91), legs=(.243, -.206, .237, .357),
             tail=[(0, .396, .356), (.124, .6, .405), (.251, .772, .625)])
    c = Clay(k=.072)
    c.ell((0, .099, .418), (.277, .38, .248), bone='body', name='rump')
    c.ell((0, -.128, .496), (.271, .297, .283), bone='spine2', name='chest')
    c.ell((0, -.288, .691), (.288, .271, .241), bone='head', name='head')
    c.ell((0, -.347, .609), (.294, .237, .153), bone='head', name='cheeks')
    c.tube([(.205, -.159, .425), (.266, -.199, .264), (.223, -.255, .078)],
           r=[.091, .086, .062], bone='leg.fl', name='leg.fl', both=True, k=.037)
    c.ell((.248, .216, .279), (.117, .163, .154), bone='leg.bl', name='leg.bl', both=True, k=.038)
    c.tube([(.253, .249, .236), (.279, .329, .137), (.29, .289, .061)],
           r=[.084, .059, .046], bone='leg.bl', name='heel.bl', both=True, k=.031)
    # 斑点沿背脊一路散到两边膝弯
    back = spot_groups(c, [((.45, .56, .86), 7, 20, (.015, .039)),
                       ((-.65, .38, 1), 5, 19, (.015, .036)), ((.05, 1, .36), 4, 19, (.013, .029))],
                       center=(0, .098, .401), seed=18, gap=.012)
    sk = Skin(BLUE, patch(ICE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True),
                          prim=[c.prim_id(n) for n in ('head', 'cheeks', 'chest', 'rump')], depth=.012),
              patch(ICE, c=(0, .032, .103), r=(.19, .38, .226)),
              spots(GOLD, back, both=False), spots(GOLD, [(0, -.449, .887, .035), (.061, -.461, .867, .019),
                    (.034, -.483, .842, .015), (.255, -.397, .718, .026), (.273, -.258, .387, .025),
                    (.29, -.265, .337, .012), (.348, .164, .339, .029), (.355, .211, .291, .014),
                    (.35, .258, .269, .013)], stretch=(1, 1.35, 1.15)))
    body = m.add(c.build('body', sk, tris=1970, face=False))
    face(m, body, style='bead', at=(0, -.536, .775), gap=.132, size=(.126, .14),
         iris='#6773a1', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=BLUE)
    sclera_eyes(m, '#566491', pupil=INK, rim=INK, frac=.68, inward=.13, lift=.00085, fill=(.73, .73))
    m.add(face_draw(body, (0, -.573, .645), [
        ('fill', [(-.152, .019), (-.084, -.003), (0, .01), (.084, -.003), (.152, .019),
                  (.088, -.037), (0, -.052), (-.088, -.037)], INK),
        ('fill', [(-.131, .002), (-.077, -.012), (0, .001), (.077, -.012), (.131, .002),
                  (.072, -.032), (0, -.044), (-.072, -.032)], '#fffefe'),
        ('line', [(-.17, .019), (-.151, .032), (-.129, .03)], .009, INK),
        ('line', [(.17, .019), (.151, .032), (.129, .03)], .009, INK),
        ('line', [(-.155, .033), (-.13, .008), (-.08, 0), (0, .012), (.08, 0), (.13, .008), (.155, .033)], .009, INK),
        ('line', [(0, .012), (0, .068)], .005, INK),
        ('fill', [(-.04, .079), (0, .079), (.04, .079), (0, .044)], INK),
        ('fill', [(-.034, .076), (0, .075), (.034, .076), (0, .051)], '#919ac3')], offset=.00335, n=11))
    e = Puff([(0, -.035), (.083, .014), (.095, .102), (.037, .17),
              (-.037, .164), (-.085, .098), (-.078, .009)], at=(.207, -.216, .816),
             dir=(.49, 0, 1), face=(.43, -1, 0), thick=.104, rim=.019, cup=.14)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .138), both=True)
    m.add(e.part('ear.L', Skin(BLUE, e.fill('#929bc8', [(0, .013), (.068, .063), (.039, .134),
                      (-.011, .136), (-.054, .083), (-.043, .034)], sides='front'),
                 e.line(INK, [(-.039, .029), (-.056, .087), (-.014, .14), (.045, .131)], .008, sides='front')),
                 bone='ear.L', tris=196), both=True)
    for bone, x, y, yaw in [('leg.fl', .223, -.258, .21), ('leg.bl', .291, .287, 1.34)]:
        foot = Clay(k=.018)
        foot.ell((x, y, .048), (.062, .062, .046), bone=bone)
        for i in (-1, 0, 1):
            angle = yaw + i * .807
            r = .138 - abs(i) * .02
            end = (x + r * np.sin(angle), y - r * np.cos(angle), .028)
            foot.tube([(x, y, .045), end], r=[.039, .021], bone=bone)
            foot.ell(end, (.036, .036, .028), bone=bone, k=.011)
        m.add(foot.build('foot.' + bone[-2:], Skin(BLUE), tris=260, face=False, sym=False, voxel=.006), both=True)

    f = Puff([(-.055, -.054), (.107, -.11), (.264, -.087), (.355, -.018), (.4, .123), (.456, .218),
              (.383, .245), (.312, .219), (.223, .135), (.146, .104), (.01, .113)],
             at=(0, .391, .365), dir=(0, 0, 1), face=(.79, -.613, 0), thick=.119, rim=.02)
    core = [(-.03, .064), (.153, .066), (.257, .103), (.391, .202),
            (.318, .056), (.232, -.024), (.127, -.037), (-.015, -.031)]
    sk = Skin('#939bce', f.edge('#bec7ed', .015),
              *[f.line('#495591', pts, .006) for pts in [[(.182, .046), (.224, .158)], [(.302, .116), (.342, .26)],
                [(.29, .046), (.431, .12)], [(.189, .012), (.357, -.041)], [(.104, .014), (.181, -.129)]]],
              f.line(INK, core, .008, taper=False), f.fill(BLUE, core))
    m.add(f.part('tail', sk, bones=['tail1', 'tail2'], tris=370))
    return moves(m)
