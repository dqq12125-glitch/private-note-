# 雪海豹：直着身子的海豹宝宝，圆耳朵、白脸白肚皮、长胳膊、短腿，身后翘起一片分叉的尾鳍
import math

from kit import *
from mons._swim44 import clips

BODY, SHADE, WHITE, SPOT = '#a2d6ed', '#76acca', '#eef9ff', '#1887bb'
INK, TEAL, PINK, LINE = '#1b3546', '#3f86a8', '#f08890', '#2f6683'
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
# 脸上两瓣白 + 嘴周，正面看的右半边
FACE = [(0, .565), (.10, .578), (.19, .625), (.228, .70), (.198, .755), (.185, .815), (.13, .852),
        (.07, .838), (.032, .785), (0, .755, 1)]


def build():
    m = Mon('snowseal', gait='biped', energy=1.05, habit='look', attack_style='swipe', arms_wide=True,
            plant=True, tail_wag=.9, ear_soft=.5)
    m.bone('body', None, (0, 0, .17), (0, -.01, .54))
    m.bone('head', 'body', (0, -.01, .54), (0, -.03, .99))
    m.bone('leg.L', None, (.125, -.01, .21), (.14, -.03, 0), both=True)
    m.bone('arm.L', 'body', (.155, -.01, .49), (.335, -.055, .19), both=True)
    m.bone('tail1', 'body', (0, .10, .29), (.145, .33, .315))
    m.bone('tail2', 'tail1', (.145, .33, .315), (.31, .448, .515))
    m.bone('tail3', 'tail2', (.31, .448, .515), (.40, .53, .74))

    c = Clay(k=.042)
    c.bean([(.135, 0, 0, .0), (.150, .112, .100, .0), (.190, .184, .168, .0), (.235, .218, .199, -.006), (.29, .237, .217, -.012), (.40, .222, .197, -.006),
            (.50, .188, .166, 0), (.60, .19, .168, -.01), (.68, 0, 0, -.01)], bones=['body', 'head'], name='torso')
    # 后腰垫一块：背线顺着滑到尾巴上，不是直角接上去
    c.ell((0, .125, .400), (.118, .112, .125), bone='body', k=.07, name='rump')
    c.ell((0, -.008, .770), (.292, .232, .234), bone='head', k=.034, name='head')
    c.ell((0, -.09, .684), (.256, .178, .136), bone='head', k=.04, name='cheek')
    # 口鼻往前拱出来一块，侧面看鼻子在最前头
    c.ell((0, -.236, .682), (.108, .072, .066), bone='head', k=.034, name='muzzle')
    c.tube([(.122, -.005, .24), (.15, -.015, .12), (.156, -.02, .065)], r=[.102, .08, .068], bone='leg.L', both=True,
           k=.024, name='leg.L')
    c.ell((.158, -.056, .05), (.08, .11, .05), bone='leg.L', k=.022, both=True, name='foot.L')

    def on(*d, at=(0, -.01, .765)):
        return tuple(float(v) for v in c.surface(at, d)[0])
    def onf(x, z):
        return tuple(float(v) for v in c.surface((x, -.01, z), (0, -1, 0))[0])
    head = [c.prim_id(n) for n in ('head', 'cheek', 'muzzle')]
    toes = []
    for s in (1, -1):
        for d in (-.022, .022):
            toes.append([(s * .158 + d * 1.2, -.165, .014), (s * .158 + d * 1.2, -.156, .068)])
    skin = Skin(BODY,
                patch(WHITE, shape='front', c=(0, 0, 0), poly=smooth_poly(FACE, sym=True), prim=head, depth=.02),
                patch(WHITE, shape='front', c=(0, 0, .332), r=(.155, .163), prim=c.prim_id('torso'), depth=.02),
                strokes(INK, toes, w=.0055, depth=.04, both=False),
                # 额头四点：上面一大，左右下三小，彼此分开；后背照四面图是干净的
                spots(SPOT, pts=[onf(-.012, .945) + (.030,), onf(-.082, .893) + (.0165,), onf(.066, .902) + (.0185,),
                                 onf(-.014, .862) + (.0165,)], both=False),
                # 背脊一道浅影，屁股两瓣分开
                strokes(SHADE, [[(.015, .19, .19), (0, .2, .25), (-.015, .19, .19)]], dir=(0, 1, 0), w=.007,
                        depth=.14, both=False))
    body = m.add(c.build('body', skin, tris=1700, face=False))

    def paw(cl):
        for dx, dy, z, r in [(-.042, -.04, .162, .036), (.014, -.05, .142, .039), (.062, -.026, .158, .034)]:
            cl.tube([(.318 + dx * .5, -.05 + dy * .5, .222), (.324 + dx, -.055 + dy, z)], r=[.046, r * .82],
                    bone='arm.L', k=.012)
    # 上臂一大两小，前臂三个，都在朝外朝前的一面
    AS = [(.272, -.082, .462, .032), (.244, -.104, .408, .018), (.302, -.074, .404, .018),
          (.392, -.080, .315, .025), (.345, -.125, .292, .022), (.392, -.090, .246, .025)]
    arm_skin = Skin(BODY, spots(SPOT, pts=AS, both=False))
    arm_r = m.add(limb(body, [(.15, 0, .50), (.222, -.015, .43), (.286, -.032, .33), (.318, -.05, .23)],
                       r=[.084, .096, .100, .086], bone='arm.L', skin=arm_skin, more=paw, tris=420, k=.022,
                       voxel=.008))
    mir = Skin(BODY, spots(SPOT, pts=[(-x, y, z, r) for x, y, z, r in AS], both=False))
    left = arm_r.mirrored(name='arm.R', bone='arm.R')
    left.skin = mir
    m.add(left)

    # 尾巴：从后腰宽宽地长出来，先往后走，再往左上翘，末端两片宽尾叶
    tc = Clay(k=.03)
    tc.tube([(0, .05, .365), (.050, .180, .328), (.150, .32, .308), (.25, .405, .405), (.31, .45, .525)],
            r=[.158, .134, .103, .075, .050], bones=['tail1', 'tail2'], name='tail')

    def ton(x, y, z, r):
        p = np.asarray(tc.project(np.array([[x, y, z]], float), steps=8))
        p = p.reshape(-1, 3)[0]
        return (float(p[0]), float(p[1]), float(p[2]), r)
    tsk = Skin(BODY, spots(SPOT, pts=[ton(.19, .23, .43, .032), ton(.285, .30, .42, .021), ton(.29, .35, .49, .021),
                                      ton(-.01, .34, .44, .030), ton(.09, .42, .43, .020), ton(-.05, .29, .40, .018)],
                           both=False))
    m.add(tc.build('tail', tsk, tris=330, face=False, sym=False))
    # 尾叶的面绕竖轴转 45°，正面、侧面、背面都看得见两瓣；每瓣三道深色筋
    lobe = [(-.034, -.03), (.034, -.03), (.088, .05), (.110, .135), (.090, .215), (.040, .272), (.004, .280),
            (-.024, .225), (-.040, .13), (-.044, .045)]
    for nm, d, flip in (('fluke.a', (.74, .62, .30), -1), ('fluke.b', (-.06, -.06, 1), 1)):
        pts = [(flip * p[0],) + tuple(p[1:]) for p in lobe]
        if flip < 0:
            pts = pts[::-1]
        f = Puff(pts, at=(.312, .452, .525), dir=d, face=(.65, -.76, .06), thick=.066, rim=.015, size=1.08, cup=.25)
        m.add(f.part(nm, Skin(BODY, f.edge('#c6e8f7', .016),
                              f.line(LINE, [(0, .055), (-flip * .010, .14), (flip * .004, .225)], .0055),
                              f.line(LINE, [(flip * .018, .055), (flip * .036, .14), (flip * .040, .222)], .0055),
                              f.line(LINE, [(flip * .036, .055), (flip * .074, .12), (flip * .078, .185)], .0052)),
                     bone='tail3', tris=170))

    face(m, body, style='bead', at=(0, -.3, .757), size=(.084, .10), gap=.115,
         iris='#6fb0cf', pupil='#1d4258', rim=INK, mouth=None, cheek=None, skin_col=WHITE)
    m.add(face_draw(body, (0, -.3, .665), [
        ('fill', [(-.052, -.008), (-.02, -.006), (0, .010), (.02, -.006), (.052, -.008), (.04, -.047), (.0, -.068),
                  (-.04, -.047)], INK),
        ('oval', (0, -.046, .03, .016), PINK),
        ('line', [(-.092, .014), (-.066, -.01), (-.03, -.009), (0, .012), (.03, -.009), (.066, -.01), (.092, .014)],
         .0078, INK),
        ('line', [(0, .012), (0, .034)], .0065, INK)], n=8))
    # 鼻头是立体的一小粒，侧面看在最前头
    nc = Clay(k=.012)
    ny = float(c.surface((0, -.1, .714), (0, -1, 0))[0][1])
    nc.ell((0, ny - .001, .716), (.036, .017, .0205), bone='head', name='nose')
    nc.ell((0, ny - .002, .703), (.022, .016, .018), bone='head', name='tipn')
    ns = m.add(one_island(nc.build('nose', Skin('#1f5573', patch('#7fbdd8', shape='front', c=(-.006, 0, .7255), r=(.0165, .0062), depth=None)),
                                   tris=70, voxel=.006, face=False), ang=60))
    ns.bone, ns.w = 'head', None
    # 胡须：贴着脸走一段再翘到脸外面
    for k, (z0, z1) in enumerate([(.675, .692), (.642, .628)]):
        w = m.add(bent_horn(Mon('tmp'), [(.150, -.238, z0), (.228, -.205, (z0 + z1) / 2 + .004), (.308, -.160, z1)],
                        [.0042, .0034, .001], Skin(INK), bone='head', segs=5, samples=7, name=f'whisk{k}.L',
                        both=False), both=True)
        for p in m.parts:
            if p.name.startswith('whisk'):
                p.line = 0.                     # 胡须不描边，才像原画那样细

    ear = Puff([(-.066, -.04), (.066, -.04), (.083, .035), (.062, .092), (0, .116), (-.062, .092), (-.083, .035)],
               at=(.212, .0, .918), dir=(.58, 0, .81), face=(.42, -1, 0), thick=.074, rim=.018, cup=-.6)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(0, .11), both=True)
    m.add(ear.part('ear.L', Skin(BODY, ear.fill(TEAL, [(-.045, -.01), (.045, -.01), (.05, .045), (.028, .075),
                                                       (-.02, .077), (-.05, .045)], sides='front'),
                                 ear.fill('#6fb8d4', [(-.028, -.01), (.03, -.01), (.028, .03), (.005, .052),
                                                      (-.026, .035)], sides='front')),
                   bone='ear.L', tris=170), both=True)
    tex_dense(m, {'fluke*': .7, 'whisk*': .5})

    # 游泳：身子放平，胳膊划水，尾巴上下拍
    def swim(p, u):
        t = 2 * math.pi * u
        pitch = 68 + 3 * math.sin(t)
        p.lean(pitch, (0, 0, .42), move=(0, 0, .10 + .02 * math.sin(t - .6)))
        p('head', (X, -pitch * .82 + 3 * math.sin(t - .8)))
        for s, k in ((1, 'L'), (-1, 'R')):
            ph = t + (0 if s > 0 else math.pi)
            p('arm.' + k, (X, -38 - 52 * math.sin(ph)), (Y, -s * (20 + 24 * math.cos(ph))))
            p('leg.' + k, (X, 22 + 18 * math.sin(t * 2 + s * 1.5)))
        # 身子放平以后尾巴拖在后面：先把站着时翘起、歪向一边的弯拉直，再上下拍
        p('tail1', (X, -85 + 14 * math.sin(t * 2 - .6)), (Z, 20))
        p('tail2', (X, -30 + 20 * math.sin(t * 2 - 1.6)))
        p('tail3', (X, -10 + 24 * math.sin(t * 2 - 2.6)))
    return clips(m, {'swim': (36, True, 12, swim, None)})
