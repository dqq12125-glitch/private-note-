# 希望火：黄色的圆身子小火兽，奶油色心形脸和肚皮，胸口一颗八角红晶，头顶浮着一团火，背上插满红水晶
import math

import numpy as np

from kit import *
from mons._loft67 import follow
from mons._swim44 import clips, X

BODY, SHADE, CREAM, MARK = '#ffc041', '#e59a26', '#fff1cd', '#ff8b3d'
INK = '#4a1d14'
GEM, GEM_HI, GEM_LO = '#fb7845', '#ffb088', '#dd5632'
FIRE, FIRE_D, YEL, YEL_L = '#ff6f1f', '#ee4b16', '#ffb42e', '#ffe778'
# 脸和肚皮连成一整块（正面看的右半边）
FRONT = [(0, .150), (.11, .162), (.192, .212), (.232, .31), (.212, .44), (.158, .532), (.195, .578), (.250, .64),
         (.262, .715), (.236, .793), (.175, .84), (.105, .825), (.062, .775), (.042, .715), (0, .695, 1)]


def shard(at, dir, h, r, n=6, twist=0.):
    """一根红水晶的角点：根埋进身子，直直的六棱柱，最上面三成半收成尖"""
    at = np.asarray(at, float)
    d = unit(dir)
    u = unit(np.cross(d, (1, 0, 0) if abs(d[0]) < .9 else (0, 1, 0)))
    v = np.cross(d, u)
    P = []
    for i in range(n):
        a = 2 * math.pi * i / n + twist
        o = u * math.cos(a) + v * math.sin(a)
        P.append(at - d * (.008 if i % 3 == 1 else .045) + o * r * .90)          # 左右两个角刚好埋住一点，别的角埋深
        P.append(at + d * h * .65 + o * r)
    P.append(at + d * h)
    return np.array(P)


# 头顶那团火的剪影（照原画描的，底边正中是原点）：一根往左歪的高火舌，左右各一条矮的，中间是深深的凹口
FLAME = [(0, 0), (.055, .007), (.089, .046), (.101, .103), (.085, .158, 1), (.070, .132), (.061, .130), (.067, .179), (.048, .228),
         (-.006, .280, 1), (.004, .213), (-.014, .172), (-.040, .138), (-.050, .152), (-.057, .202, 1), (-.080, .151), (-.100, .103), (-.092, .052), (-.055, .007)]
INNER = [(0, .004), (.024, .008), (.051, .034), (.060, .090, 1), (.038, .096), (.036, .126), (.017, .178, 1), (.008, .136), (-.016, .102), (-.034, .078),
         (-.054, .102, 1), (-.062, .080), (-.058, .046), (-.034, .012)]


def flame(m, at, bone):
    """一整片鼓鼓的火（橙），肚子里再鼓出一片黄火，前后都露在外面。整团往原画那边偏 26 度，侧面看也还是一条歪火舌"""
    fc = (math.sin(math.radians(26)), -math.cos(math.radians(26)), 0)
    f = Puff(FLAME, at=at, dir=(0, 0, 1), face=fc, thick=.092, rim=.011, puff_w=.075)
    m.add(f.part('flame.o', Skin(FIRE, f.edge(FIRE_D, .007)), bone=bone, tris=300, voxel=.0062, line=0., glow=1., loose=True))
    g = Puff(INNER, at=at, dir=(0, 0, 1), face=fc, thick=.128, rim=.034, puff_w=.030)
    m.add(g.part('flame.y', Skin(YEL, g.fill(YEL_L, [(0, 0), (.036, .016), (.040, .050), (.022, .072), (.008, .112), (-.008, .070),
                                                    (-.032, .056), (-.030, .018)])), bone=bone, tris=200, voxel=.0062, line=0., glow=1., loose=True))


def eye_img(side=1, size=128):
    """大黑眼：整只深褐，外侧露一弯眼白，左上一颗大高光，右下一颗灰的小高光"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=4); s = 1. if side > 0 else -1.
    cv.fill(cv.sd_ellipse(0, 0, .86, .92), INK)
    white = cv.sd_ellipse(0, -.01, .775, .845); cv.fill(white, '#ffffff'); cv.push_clip(white)
    x = -s * .165
    cv.fill(cv.sd_ellipse(x, .03, .72, .86), '#3a1413')
    cv.fill(cv.sd_ellipse(x, -.52, .40, .26), '#5f2620', soft=.12)
    cv.fill(cv.sd_ellipse(x - .19, .33, .215, .245), '#ffffff')
    cv.fill(cv.sd_ellipse(x + .30, -.36, .115, .130), '#b9a6a3')
    cv.pop_clip()
    return cv.render()


def build():
    m = Mon('hopeflame', gait='biped', energy=1.05, habit='look', attack_style='lunge', arms_wide=True, plant=True,
            tail_wag=1.0)
    m.bone('body', None, (0, 0, .14), (0, 0, .55))
    m.bone('head', 'body', (0, 0, .55), (0, -.02, 1.0))
    m.bone('leg.L', None, (.17, .0, .19), (.185, -.02, 0), both=True)
    m.bone('arm.L', 'body', (.285, -.03, .49), (.330, -.165, .25), both=True)
    m.bone('tail1', 'body', (0, .24, .22), (.17, .56, .235))
    m.bone('prop.flame', 'head', (0, -.04, 1.04), (0, -.04, 1.18))

    c = Clay(k=.05)
    c.bean([(.066, 0, 0, .01), (.095, .175, .160, .010), (.155, .300, .270, .012), (.25, .360, .336, .024), (.38, .344, .324, .030),
            (.52, .290, .284, .008), (.66, .280, .250, 0), (.78, 0, 0, 0)], bones=['body', 'head'], name='torso')
    c.ell((0, -.028, .727), (.332, .294, .276), bone='head', k=.060, name='head')
    c.ell((.192, -.096, .662), (.147, .167, .122), bone='head', k=.075, both=True, name='cheek.L')
    c.ell((0, -.268, .650), (.140, .098, .104), bone='head', k=.070, name='muzzle')
    c.ell((0, -.236, .572), (.158, .100, .096), bones=['body', 'head'], k=.075, name='chin')     # 嘴下面垫一点，下巴才没有一块脏影子
    c.box((.180, -.006, .095), (.096, .114, .095), round=.062, bone='leg.L', k=.045, both=True, name='leg.L')
    c.tube([(0, .19, .245), (.030, .35, .200), (.105, .492, .176), (.205, .590, .268)], r=[.155, .130, .100, .021], bone='tail1', k=.07, name='tail')

    def on(*d, at=(0, 0, .72)):
        return tuple(float(v) for v in c.surface(at, d)[0])
    front = [c.prim_id(n) for n in ('torso', 'head', 'muzzle', 'chin', 'cheek.L', 'cheek.R')]
    skin = Skin(BODY,
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(FRONT, sym=True), prim=front, depth=.02),
                patch('#ff9a5a', shape='front', c=(.222, 0, .665), r=(.042, .026), depth=.02, prim=front),
                patch('#ff9a5a', shape='front', c=(-.222, 0, .665), r=(.042, .026), depth=.02, prim=front),
                strokes('#e6c48e', [[(-.095, -.25, .546), (-.05, -.265, .524), (0, -.27, .518), (.05, -.265, .524),
                                     (.095, -.25, .546)]], w=.0105, depth=.09, both=False),
                spots(SHADE, pts=[on(.95, .1, -.5) + (.022,), on(.9, .35, -.7) + (.014,), on(-.95, .2, -.55) + (.018,)],
                      both=False),
                gradient(SHADE, axis=(0, 0, -1), lo=-.30, hi=.0, alpha=.55))
    body = m.add(c.build('body', skin, tris=2350, face=False))
    # 红晶底下那一圈肚皮只跟身子那根骨头（往外慢慢接回原来的权重）：仰头、伸懒腰时肚皮拉不过来，盖不住红晶
    f = smoothstep(.135, .235, np.hypot(body.v[:, 0], body.v[:, 2] - .325)); f = np.where(body.v[:, 1] < 0, f, 1.)
    w = {b: np.asarray(q, np.float32) * f for b, q in body.w.items() if b != 'body'}
    body.w = {**w, 'body': np.clip(1. - sum(w.values()), 0, 1).astype(np.float32)}

    for s, k in ((1, 'L'), (-1, 'R')):
        S = lambda p: (p[0] * s, p[1], p[2])
        m.add(limb(body, [S((.250, -.03, .520)), S((.312, -.085, .440)), S((.340, -.135, .345)), S((.334, -.165, .270)), S((.318, -.176, .228))],
                   r=[.058, .078, .074, .050, .014], bone='arm.' + k, skin=Skin(BODY), tris=230, name='arm.' + k))

    face(m, body, style='bead', at=(0, -.3, .728), size=(.104, .118), gap=.140,
         iris='#5d2419', pupil='#3a140d', rim=INK, mouth=None, cheek=None, skin_col=CREAM)
    eyes_paint(m, eye_img)
    m.add(follow(face_draw(body, (0, -.3, .645), [
        ('line', [(-.082, .014), (-.05, -.012), (0, -.023), (.05, -.012), (.082, .014)], .0095, INK),
        ('line', [(-.098, .006), (-.073, .02)], .0062, INK),
        ('line', [(.073, .02), (.098, .006)], .0062, INK)], offset=.0026), body))
    m.add(follow(face_draw(body, (0, -.3, .702), [('oval', (.026, 0, .0085, .0062), INK), ('oval', (-.026, 0, .0085, .0062), INK)],
                    name='nose', offset=.0016), body))

    def drop(col, x, z, rx, rz, rot=0):
        return ('fill', [(x + (px * math.cos(rot) - pz * math.sin(rot)), z - .87 + (px * math.sin(rot) + pz * math.cos(rot)))
                         for px, pz in ((0, -rz), (rx * .55, -rz * .45), (rx, rz * .30), (rx * .75, rz * .80), (0, rz),
                                        (-rx * .75, rz * .80), (-rx, rz * .30), (-rx * .55, -rz * .45))], col)
    # 分几张小贴片，别压到眼睛
    m.add(follow(face_draw(body, (0, -.3, .87), [
        drop(CREAM, 0, .928, .0205, .050)] + [d for q in (1, -1) for d in (
            drop(CREAM, q * .050, .908, .0165, .040, -q * .62), drop(CREAM, q * .070, .868, .0125, .032, -q * 1.12),
            drop(MARK, q * .092, .940, .0150, .034, -q * .72))], name='marks', n=11, offset=.0018), body))
    m.add(follow(face_draw(body, (0, -.3, .87), [
        ('fill', [(0, .806 - .87), (.007, .818 - .87), (.0135, .832 - .87), (.007, .846 - .87), (0, .858 - .87),
                  (-.007, .846 - .87), (-.0135, .832 - .87), (-.007, .818 - .87)], CREAM),
        ('oval', (0, .784 - .87, .0055, .0095), CREAM)] + [('oval', (q * .040, .846 - .87, .0075, .0075), CREAM) for q in (1, -1)],
        name='gemmark', n=5, offset=.0017), body))
    for q in (1, -1):
        m.add(follow(face_draw(body, (q * .150, -.3, .846), [('fill', [(x, z) for x, z in (
            np.array([(-.034, .004), (-.014, .019), (.012, .017), (.034, -.004), (.012, -.019), (-.014, -.014)])
            @ np.array([[math.cos(.45), -q * math.sin(.45)], [q * math.sin(.45), math.cos(.45)]])).tolist()], MARK)], name='brow', n=3, offset=.0022), body))

    # 胸口的八角红晶：八个互相挨着的胖尖 + 中间一块八边的平面，全部并成一个零件、只跟身子那根骨头，后面垫到皮里
    def surf(x, z, up=0.):
        p = c.surface((x, 0, z), (0, -1, 0))[0]
        return np.array((x, float(p[1]) - up, z))
    Z0, pol = .325, lambda R, a, up: surf(R * math.cos(a), Z0 + R * math.sin(a), up)
    w = math.pi / 8
    core = [pol(.064, w + i * math.pi / 4, .026) for i in range(8)]
    top = [pol(.047, w + i * math.pi / 4, .044) for i in range(8)]
    solids = [np.array([p + (0, .075, 0) for p in core] + core + top)]
    for i in range(8):
        a = math.pi / 2 + i * math.pi / 4
        R = (.120, .110, .106, .110)[i % 4]
        fr = [pol(R, a, .008), pol(.087, a - w, .006), pol(.087, a + w, .006), pol(.062, a, .034)]
        solids.append(np.array(fr + [p + (0, .050, 0) for p in fr[:3]] + [pol(.02, a, -.05)]))
    for p in flat_part('star', solids, '#fb7443', hi='#ffb48c', lo='#d84f2c', bone='body', up=.62, down=.36, light=(-.45, -.62, .64), size=.07, line=.45):
        m.add(p)

    # 背上的红水晶：正中一排从头顶顺着脊梁下来，肩膀那两根最大、往后上方翘；两边各两颗小的。
    # 每颗按根部那块皮肤的权重走（整颗一个权重，不会弯）：低头、扑出去时和身子不分开
    B, W = np.asarray(body.v, float), {b: np.asarray(w, float) for b, w in body.w.items()}

    def gem(i, x, z, lean, h, r, both=False):
        p = np.asarray((c.surface((x, 0, z), (0, 1, 0)) if z < .93 else c.surface((0, 0, .72), (0, z - .93, 1)))[0], float)
        k = int(((B - p) ** 2).sum(1).argmin()); w = {b: float(q[k]) for b, q in W.items() if q[k] > .02}
        for q in flat_part(f'gem{i}' + ('.L' if both else ''), [shard(p, lean, h, r, twist=math.pi / 6)],
                           GEM if i % 2 else '#fd8752', hi=GEM_HI, lo=GEM_LO, bone='body', both=both, up=.45,
                           down=-.02, size=.05, line=.85):
            sw = {swap(b) if q.name.endswith('.R') else b: v for b, v in w.items()}
            q.w = {b: np.full(len(q.v), v, np.float32) for b, v in sw.items()}; q.bone = None
            m.add(q)
    gem(0, 0, 1.15, (0, .30, 1), .066, .034)
    gem(1, 0, .915, (0, .60, 1), .155, .054)
    gem(2, .012, .815, (.28, 1.05, .74), .350, .092)
    gem(3, .016, .680, (.36, 1, .46), .375, .088)
    gem(4, .018, .550, (.40, 1, .26), .355, .072)
    gem(5, .014, .440, (.38, 1, .20), .280, .056)
    gem(6, .006, .345, (.26, 1, .18), .165, .040)
    gem(7, .175, .665, (.75, .80, .24), .130, .048, both=True)
    gem(8, .190, .535, (.90, .66, .14), .125, .042, both=True)

    # 头顶浮着的一团火（不挨着头）
    flame(m, (0, -.07, 1.040), 'prop.flame')

    # 挨打、蓄力时身子往后仰，尾巴尖会扎进地里：这一段把尾巴往上翘起来，扑出去时再往下甩一下
    def fix(cw):
        g = {'hit': lambda u: 30 * min(1., math.sin(math.pi * u) * 2.2),
             'attack': lambda u: 20 * math.exp(-((u - .29) / .15) ** 2) - 14 * math.exp(-((u - .58) / .13) ** 2)}.get(cw.name)
        if g is None:
            return
        cw._data.pop('tail1', None)
        for i in range(1, cw.span + 2):
            cw.set(i, 'tail1', rot=[(X, math.radians(g((i - 1) / cw.span)))])
    return clips(m, {}, fix=fix)
