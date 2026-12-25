# 竖琴海豹：浅冰蓝的小海豹身子配四条粗腿，圆耳朵、大眼睛、六根长胡须，头顶背上身侧一串蓝斑点，
# 屁股后面翘起一条大鱼尾（两片尾鳍像竖琴）。能骑着跑、能骑着游
from kit import *
from mons._mon36 import *

BODY, PALE, SHADE, SPOT, LINE = '#c6ecf4', '#f6fcff', '#9fd0e4', '#62c3ec', '#275465'
FIN, FIN_D, WHISK, NOSE, IRIS = '#a6deea', '#559cb7', '#5cb0d6', '#5299b6', '#3d93b4'
TAIL = [(0, .345, .395), (0, .535, .420), (0, .662, .540), (0, .672, .715)]
C38, S38 = .788, .616                                         # 原画大约是从左前方 38 度看的


def seen(c, px, pz):
    """原画上量的位置（横竖都是占身高的百分之几）→ 身子表面上的那一点（近的那一侧）"""
    u = (px - 57) * .0104 + .004
    return c.surface((0, u / S38, pz * .0104), (S38, -C38, 0))[0]


def build():
    m = Mon('harpseal', gait='quad', energy=.9, heaviness=.9, ear_soft=.6, tail_wag=.9, habit='tail_wag',
            attack_style='lunge', plant=True, tex_size=512)
    quad_rig(m, hip=(0, .335, .38), chest=(0, -.10, .40), neck=(0, -.20, .56), top=(0, -.27, .97),
             legs=(.150, -.160, .372, .32), tail=[TAIL[0], TAIL[1], (0, .672, .60), (0, .672, .98)])
    m.bone('ear.L', 'head', (.172, -.25, .855), (.226, -.25, .955), both=True)

    # ---- 身子：长长的一条，胸口、脖子、脸颊连成一根粗柱子，没有脖子那道腰；背往后慢慢低下去 ----
    c = Clay(k=.055)
    c.tube([(0, .330, .355), (0, .11, .372), (0, -.09, .378)], r=[.188, .202, .216], ry=[.178, .192, .198],
           bones=['body', 'spine2'], name='torso')
    c.ell((0, -.170, .385), (.224, .184, .205), bone='spine2', name='chest')
    c.tube([(0, -.180, .44), (0, -.225, .57), (0, -.265, .70)], r=[.206, .197, .184], ry=[.172, .160, .150], bone='neck', name='neck', k=.08)
    c.tube(TAIL, r=[.158, .138, .104, .062], bones=['tail1', 'tail1', 'tail2'], name='tail', k=.06)
    PR = (.086, .100, .056)
    pf = leg(c, (.150, -.160, .32), (.176, -.212, 0), r=(.112, .080), paw=PR, bone='leg.fl', name='leg.fl')
    pb = leg(c, (.145, .372, .30), (.176, .372, 0), r=(.114, .074), paw=PR, bone='leg.bl', name='leg.bl', knee=(.177, .398, .145))
    flat_paws(m, c, (-.212, .372), .176)
    paws = [c.prim_id(n) for n in ('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')]
    # 斑点照原画一颗一颗量的：肩上一大一小，背上顺着脊梁往后排，一直跟到尾巴根
    spot = []
    for px, pz, r in ((60.5, 37.5, .040), (59, 30.5, .023), (63.5, 54, .032), (65.5, 47, .029), (73.5, 50.5, .042), (73, 42.5, .019),
                      (81, 44.8, .026), (83, 51, .029), (88, 43.5, .018), (57, 66, .022), (57.5, 60.5, .020)):
        p = seen(c, px, pz)
        if p is None:
            print('WARN 斑点没落在身上', px, pz); continue
        for s in (1, -1):
            spot.append((s * p[0], p[1], p[2], r * (1 if s > 0 else .92)))
    for x, y, r in ((.030, -.045, .036), (-.045, .045, .030), (.040, .125, .034), (-.050, .205, .032), (.030, .290, .030), (-.020, .365, .024)):
        spot.append((*c.surface((x, y, .38), (x * .3, 0, 1))[0], r))                              # 脊梁上
    for (x, y, z), d, r in (((0, .51, .425), (1, -.2, .35), .028), ((0, .580, .485), (1, -.3, .1), .025), ((0, .625, .555), (1, -.5, 0), .020),
                            ((0, .645, .62), (1, -.7, 0), .015), ((0, .650, .665), (1, .6, 0), .013), ((0, .54, .445), (1, .8, -.1), .024)):
        q = c.surface((x, y, z), d)[0]
        for s in (1, -1):
            spot.append((s * q[0], q[1], q[2], r))
    for y, z, r in ((.56, .43, .026), (.635, .52, .022), (.65, .62, .017)):
        spot.append((*c.surface((0, y, z), (0, 1, -.25))[0], r))                                   # 尾巴背面
    skin = Skin(BODY,
                gradient(SHADE, axis=(0, 0, -1), lo=-.30, hi=-.12, alpha=.55),
                patch('#c6d3de', shape='ell', c=(0, .06, .185), r=(.13, .30, .055), prim=[c.prim_id(n) for n in ('chest', 'torso')], soft=.012),
                patch(PALE, shape='ell', c=(0, -.33, .47), r=(.178, .17, .31),
                      prim=[c.prim_id(n) for n in ('chest', 'neck', 'torso')], soft=.016),
                spots(SPOT, spot, stretch=(1, 1.3, .9), both=False),
                patch(PALE, shape='ell', c=(.176, -0.277, .025), r=(.085, .115, .070), prim=paws, soft=.022),
                patch(PALE, shape='ell', c=(-.176, -0.277, .025), r=(.085, .115, .070), prim=paws, soft=.022),
                patch(PALE, shape='ell', c=(.176, 0.312, .025), r=(.085, .115, .070), prim=paws, soft=.022),
                patch(PALE, shape='ell', c=(-.176, 0.312, .025), r=(.085, .115, .070), prim=paws, soft=.022),
                strokes(LINE, paw_toes(pf, PR, n=3, h=.42, spread=.74) + paw_toes(pb, PR, n=3, h=.42, spread=.74), w=.0052, prim=paws), shade=.42)
    body = m.add(c.build('body', skin, tris=1660, face=False))

    # ---- 头：没有脖子，下巴底下直接就是胸口 ----
    h = Clay(k=.05)
    h.ell((0, -.280, .770), (.206, .178, .178), bone='head', name='head')
    h.ell((.085, -.335, .715), (.112, .112, .092), bone='head', both=True, k=.06, name='cheek.L')
    h.ell((.050, -.448, .712), (.070, .056, .048), bone='head', both=True, k=.022, name='muz.L')
    h.ell((0, -.412, .664), (.076, .056, .038), bone='head', k=.026, name='chin')
    dots = [(.060, -.40, .880, .025), (-.060, -.40, .880, .023), (-.012, -.395, .935, .038), (.078, -.375, .932, .024),
            (-.088, -.375, .925, .017), (.03, -.27, .965, .030), (-.06, -.24, .960, .026), (.10, -.24, .935, .024),
            (-.12, -.20, .905, .024), (0, -.14, .92, .040), (.09, -.12, .86, .030), (-.10, -.12, .84, .036), (0, -.09, .79, .028),
            (.19, -.17, .765, .030), (-.19, -.17, .765, .028), (.06, -.09, .71, .022)]
    hs = Skin(BODY, patch(PALE, shape='front', c=(0, 0, 0), back_cut=.25, depth=-.325, soft=.014,
                          poly=smooth_poly([(0, .52), (.12, .54), (.166, .62), (.158, .730), (.100, .782), (.045, .764), (0, .774)], sym=True)),
              spots(SPOT, [(*h.surface((0, -.25, .76), (x, y + .25, z - .76))[0], r) for x, y, z, r in dots],
                    stretch=(1.2, 1, .85), both=False), shade=.45)
    head = m.add(h.build('head', hs, tris=760, face=False))
    m.parts.insert(0, m.parts.pop())                      # 头排第一：脸上贴片的透明处抄第一个零件的皮色
    face(m, head, style='bead', at=(0, -.46, .806), size=(.079, .077), gap=.094, iris=IRIS, pupil='#163846', rim=LINE,
         mouth=None, cheek=None, nose=None, brow=None, skin_col=BODY)
    eyes_paint(m, art_eye, iris='#58b4d3', top='#2f7690', low='#7cd0e6', pupil='#1d4a5c', rim=LINE, sclera='#fbffff', ir=(.74, .88), pr=(.36, .44),
               look=(-.05, .05), lid=.19, edge=.07)
    nz = .744
    ny = float(h.surface((0, -.4, nz), (0, -1, .15))[0][1])
    nose = blob('nose', (0, ny - .006, nz + .002), (.055, .026, .027),
                Skin(NOSE, patch('#a9dbe9', shape='front', c=(-.012, 0, nz + .01), r=(.016, .007), depth=.05),
                     gradient(LINE, axis=(0, 0, -1), lo=-nz + .008, hi=-nz + .022, alpha=.6)), bone='head', nu=8, nv=6, e=.85)
    m.add(nose)
    m.add(face_draw(head, (0, -.6, .685), [
        ('line', [(0, .050), (0, .006)], .006, LINE),
        ('line', [(-.070, .014), (-.048, -.008), (-.022, -.008), (0, .006), (.022, -.008), (.048, -.008), (.070, .014)],
         .007, LINE),
        ('line', [(-.028, -.040), (0, -.048), (.028, -.040)], .005, '#6f9aac')]))
    # 胡须：每边三根，一条顺顺的弧往外往下弯，尖往后收；细、浅蓝、描边很淡
    for i, (a, mid, end) in enumerate((((.064, -.474, .732), (.215, -.492, .738), (.385, -.478, .640)),
                                       ((.062, -.474, .718), (.195, -.500, .676), (.335, -.490, .530)),
                                       ((.056, -.474, .704), (.150, -.500, .622), (.250, -.488, .455)))):
        w = tube(f'whisk{i}.L', [a, mid, end], [.0068, .0058, .0018], Skin(WHISK, shade=0), bone='head', segs=3, samples=9, cap=0.)
        w.line = .3
        m.add(w, both=True)
    # 圆耳朵
    e = Clay(k=.012)
    e.ell((.204, -.250, .902), (.068, .046, .068), bone='ear.L', name='ear')
    m.add(e.build('ear.L', Skin(BODY, patch(SPOT, shape='front', c=(.204, 0, .900), r=(.042, .042), back_cut=.2, depth=.05),
                                strokes(LINE, [[(.226, -.31, .935), (.181, -.31, .910), (.181, -.31, .875)]], w=.0055,
                                        depth=.05, both=False)), tris=130, voxel=.008, face=False, sym=False), both=True)

    # ---- 尾鳍：一整片宽宽的鲸尾，两叶往两边张开、尖往外翻，中间一个浅浅的 V；两叶往前兜三十来度，侧面看也有宽度；尾巴尖压在它前面 ----
    HALF = [(.040, -.045), (.082, .002), (.154, .050), (.220, .128), (.252, .220), (.270, .318), (.258, .334), (.200, .276), (.130, .222),
            (.060, .180), (0, .118, 1)]
    K = 1.12
    f = Puff(HALF, sym=True, at=(0, .686, .690), dir=(0, .02, 1), face=(0, -1, .02), thick=.050, rim=.016, cup=.125, bend=-6, size=K)
    ln = lambda *q: [f.line('#33748c', [(s * x * K, y * K) for x, y in q], .0048) for s in (1, -1)]
    m.add(f.part('fluke', Skin(FIN, f.edge('#83c9dc', .020),
                               *ln((.012, .02), (.038, .090), (.052, .162)), *ln((.026, .01), (.082, .098), (.122, .195)),
                               *ln((.040, -.005), (.120, .098), (.190, .240)), shade=.3), bone='tail3', tris=460, voxel=.0065))

    finish(m, {'body': .92, 'head': 1.0, 'fluke': .7, 'whisk*': .3, 'ear*': .6, 'nose': .6}, skip=('head',))

    def fix(cw):
        lean_tracks(cw)
        for b in ('tail1', 'tail2', 'tail3'):
            limit(cw, b, pitch=(-12, 4), yaw=18)
    return ride36(m, fix=fix, swim=swim)


def swim(P, u):
    """游：身子微微头朝下，前爪一左一右划，后腿往后拖着轻轻打水，大尾巴放平往后、一节跟着一节上下拍"""
    t = 2 * math.pi * u
    hip, th = np.array((0, .335, .38)), 8 + 2.5 * math.sin(2 * t)
    go = lambda p: tuple(pitched(p, hip, th) - np.array(p))
    P('root', loc=(0, 0, .05 + .014 * math.sin(2 * t + .6)))
    P('body', R(X, th))
    P('head', R(X, -7 - 2.5 * math.sin(2 * t - .5)))
    for s, k in ((1, 'l'), (-1, 'r')):
        P('leg.f' + k, R(X, 6 + 36 * math.sin(t + (0 if s > 0 else math.pi))), R(Y, -s * 6), loc=go((.150, -.160, .32)))
        P('leg.b' + k, R(X, 56 + 11 * math.sin(2 * t + (0 if s > 0 else math.pi))), R(Y, -s * 5), loc=go((.150, .372, .32)))
    P('tail1', R(X, -10 + 12 * math.sin(t)))
    P('tail2', R(X, -40 + 18 * math.sin(t - .75)))
    P('tail3', R(X, -28 + 16 * math.sin(t - 1.5)))
