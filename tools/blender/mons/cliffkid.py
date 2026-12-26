# 崖羊仔：灰褐色的小羊羔——额头正中一只带横纹的小尖角、两边平伸的叶子耳朵、浅色的脸、
# 胸口一片奶白的毛、背上和额头的深色小斑、奶白边的小卷尾、深色小蹄子
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mon46 import on, calm

FUR, DARK, PALE, HOOF, INK = '#a68275', '#815e58', '#f1e7e0', '#543c35', '#36231c'
SPOT, HORN = '#765650', '#6d4c44'
# 脸上的浅色：两瓣眼圈连着嘴筒，中间一道褐色鼻梁往下收到鼻头
MASK = [(0, .445), (.095, .458), (.165, .51), (.188, .58), (.176, .645), (.152, .70), (.108, .715),
        (.068, .675), (.045, .62), (.03, .575), (0, .565)]
# 胸口的白毛：上宽下窄，两边和下沿是尖尖的毛
BRIDGE = [(0, .560), (.032, .572), (.046, .62), (.068, .675), (.108, .715, 1), (.06, .77), (0, .78)]      # 两眼中间那道褐色鼻梁
BIB = [(0, .52), (.10, .50), (.108, .40), (.102, .325), (.108, .262, 1), (.080, .288), (.072, .215, 1), (.045, .245),
       (.030, .180, 1), (0, .21)]
U = np.array([.7071, -.7071, 0])                          # 原画的横向（身子转 45 度时画面往右）：卷尾平摊在这个面上


def _q(s, z, d=.20):
    """原画里的点（横 s、高 z，都按身高算）→ 身上的点；d 是离画面多深"""
    s, z = .128 + (s - .14) * 1.08, .524 + (z - .53) * 1.08      # 整圈放大一点、往外往下挪一点
    u = s - .407
    return ((u + d) * .7071, (d - u) * .7071, z)


# 一圈卷紧的尾巴：从屁股往下绕到左边、上边、右边，尖收在圈心里
TAIL = [(0, .235, .375), _q(.125, .443), _q(.066, .497), _q(.076, .572), _q(.128, .612), _q(.184, .597), _q(.199, .553),
        _q(.176, .528), _q(.150, .546)]
RAD = [.052, .056, .062, .058, .049, .040, .030, .020, .008]


def ram_eye(side=1, size=128):
    """眼睛照原画：粗墨圈、外下侧露一弯眼白，褐色大眼珠、中间深瞳孔、底下一弯浅光，左上大白点、右下小白点"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=4)
    s = 1. if side >= 0 else -1.
    eye = cv.sd_ellipse(0., 0., .80, .87)
    cv.fill(eye, '#ffffff')
    cv.push_clip(eye)
    ix, iy, rx, ry = -.08 * s, .05, .62, .70
    ir = cv.sd_ellipse(ix, iy, rx, ry)
    cv.fill(ir, '#6b5046')
    cv.push_clip(ir)
    cv.fill(cv.sd_ellipse(ix, iy - .48, .44, .24), '#a3857a', soft=.03)
    cv.fill(cv.sd_ellipse(ix, iy + .02, .36, .44), '#2a1813', soft=.02)
    cv.pop_clip()
    cv.stroke(ir, '#2a1813', width=.07)
    cv.fill(cv.sd_ellipse(ix - .22, iy + .28, .20, .21), '#ffffff')
    cv.fill(cv.sd_ellipse(ix + .27, iy - .32, .08, .08), '#eadfd9')
    cv.pop_clip()
    cv.stroke(eye, INK, width=.13)
    return cv.render()


def hoof_cap(top=.056, col=HOOF, line=INK):
    """小蹄子：只有最底下一截是深色，前面中间往上拱一点，上沿压一道墨线"""
    def layer(ctx, cur):
        P = ctx.pos
        front = np.clip(-(P[:, 1] - np.where(P[:, 1] < .05, -.15, .255)) / .06, -1, 1)
        d = P[:, 2] - (top + .010 * front)
        a = aa_mask(d, .002)[:, None]
        e = (aa_mask(np.abs(d) - .004, .002))[:, None]
        out = cur * (1 - a) + rgb(col) * a
        return out * (1 - e) + rgb(line) * e
    return layer


def build():
    m = Mon('cliffkid', gait='quad', energy=1.1, tail_wag=.7, ear_soft=.75, habit='ear_flick', plant=True)
    quad_rig(m, hip=(0, .20, .33), chest=(0, -.11, .345), neck=(0, -.17, .46), top=(0, -.22, .82),
             legs=(.112, -.125, .23, .28), tail=[TAIL[0], TAIL[2], TAIL[4]])
    c = Clay(k=.045)
    c.tube([(0, .218, .34), (0, .04, .335), (0, -.11, .35)], r=[.154, .154, .160], ry=[.144, .140, .152],
           bones=['body', 'spine2'], name='torso')
    c.ell((0, -.145, .372), (.142, .142, .162), bone='spine2', name='chest')
    c.tube([(0, -.135, .42), (0, -.20, .535)], r=[.114, .108], bone='neck', name='neck')
    c.ell((0, -.222, .650), (.205, .194, .190), bone='head', name='head')
    c.ell((0, -.31, .555), (.148, .15, .11), bone='head', k=.05, name='muzzle')
    PR = (.047, .058, .033)
    pf = leg(c, (.11, -.12, .30), (.118, -.158, 0), r=(.072, .044), paw=PR, bone='leg.fl', name='leg.fl')
    pb = leg(c, (.11, .225, .30), (.12, .265, 0), r=(.084, .044), paw=PR, bone='leg.bl', name='leg.bl',
             knee=(.118, .272, .15))
    # 白胸毛的下沿：几撮尖尖的毛压在腿根上（中间不起棱、不描边）
    for i, (x, z, ln) in enumerate(((0, .232, .044), (.038, .250, .038), (-.038, .250, .038))):
        p = on(c, (0, -.13, z), (x * 5, -1, 0))
        lock(c, [(p[0], p[1] + .040, p[2] + .03), (p[0] * 1.04, p[1] + .004, p[2] - .01),
                 (p[0] * 1.10, p[1] + .006, p[2] - ln)], .032, bone='spine2', k=.02, name=f'ruff{i}')
    parts = lambda *n: [c.prim_id(x) for x in n]
    fp = parts('head', 'muzzle')
    hooves = parts('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')
    brow = [on(c, (0, -.22, .645), d) + (r,) for d, r in (
        ((.030, -.175, .085), .011), ((-.030, -.175, .085), .011), ((.082, -.150, .108), .017),
        ((-.082, -.150, .108), .017),
        ((.122, -.118, .118), .013), ((-.122, -.118, .118), .013), ((.0, -.180, .055), .010),
        ((.0, .65, .76), .024), ((.3, .75, .55), .018), ((-.3, .75, .55), .018))]
    back = []
    for y, dx, dz, r in ((-.02, .45, .9, .030), (.07, .12, 1, .024), (.11, .65, .76, .034), (.19, .3, .95, .028),
                         (.21, .85, .52, .026), (.04, .84, .55, .022), (.27, .55, .75, .022)):
        for s in (1, -1):
            back.append(on(c, (0, min(y, .18), .335), (s * dx, (y - min(y, .18)) * 6, dz)) + (r,))
    toes = [[(s * pc[0], pc[1] - PR[1] * 1.0, .056), (s * pc[0], pc[1] - PR[1] * 1.08, .03), (s * pc[0], pc[1] - PR[1], .0)]
            for pc in (pf, pb) for s in (1, -1)]
    skin = Skin(FUR,
                patch(PALE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), back_cut=.12, prim=fp),
                patch(PALE, shape='ell', c=(0, -.335, .553), r=(.272, .146, .137), prim=fp),       # 腮帮子：圆圆的一瓣，一直包到下巴
                patch(FUR, shape='front', c=(0, 0, 0), poly=smooth_poly(BRIDGE, sym=True), back_cut=.12, prim=fp),
                patch(PALE, shape='front', c=(0, 0, 0), poly=smooth_poly(BIB, sym=True), back_cut=.45,
                      prim=parts('chest', 'neck', 'torso', 'ruff0', 'ruff1', 'ruff2')),
                prim_color(parts('ruff0', 'ruff1', 'ruff2'), PALE),
                patch(PALE, shape='ell', c=(0, .02, .20), r=(.085, .22, .06), prim=parts('torso', 'chest')),
                spots(SPOT, brow, both=False, prim=fp), spots(SPOT, back, both=False, prim=parts('torso', 'chest')),
                gradient(DARK, axis=(0, 0, -1), lo=-.20, hi=-.10,
                         prim=parts('leg.fl', 'leg.fr', 'leg.bl', 'leg.br')),
                hoof_cap(), strokes(INK, toes, w=.009, prim=hooves, both=False))
    body = m.add(c.build('body', skin, tris=2000, face=False))
    body.line = np.where(np.isin(body.prim, parts('ruff0', 'ruff1', 'ruff2')), 0., 1.)
    face(m, body, style='bead', at=(0, -.41, .638), size=(.080, .099), gap=.099, iris='#8c695c', pupil='#2c1a16',
         rim=INK, mouth=None, cheek=None, nose=None, brow=None, skin_col=PALE)
    eyes_paint(m, ram_eye)
    nz = .578
    m.add(face_draw(body, (0, -.47, .535), [
        ('fill', [(-.037, .052), (-.016, .064), (.016, .064), (.037, .052), (.012, .028), (-.012, .028)], '#5c3d36'),
        ('oval', (-.01, .055, .011, .004), '#c4a197'),
        ('line', [(0, .03), (0, .0)], .0062, INK),
        ('line', [(-.066, .016), (-.048, -.006), (-.022, -.012), (0, 0), (.022, -.012), (.048, -.006),
                  (.066, .016)], .0082, INK)]))
    # 角：从额头正中直直往上，只有靠根和中间两道浅浅的横纹
    horn = [(0, -.283, .770), (0, -.298, .86), (0, -.306, .940), (0, -.300, 1.012)]
    mesh = _tube_mesh(horn, [.053, .043, .026, .003], segs=9, samples=14, round_cap=0)
    m.add(_wrap_part('horn', *mesh, Skin(HORN, stripes('#523932', count=2, width=.10, u0=.10, u1=.72)),
                     bone='head'))
    # 耳根细、中间宽、尖头往下垂：根上收成一个小柄，贴着脑袋的地方不是一刀切平的
    ear = Puff([(-.019, -.03), (.016, -.03), (.024, .006), (.044, .050), (.046, .100), (.027, .155), (-.004, .198, 1),
                (-.030, .155), (-.045, .095), (-.041, .045), (-.025, .006)],
               at=(.166, -.212, .714), dir=(1, -.06, -.27), face=(.10, -1, .30), thick=.034, rim=.010, cup=.4, size=1.08)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(0, .18), both=True)
    m.add(ear.part('ear.L', Skin(FUR, ear.edge(DARK, .012),
                                 ear.fill('#6e4a45', [(-.004, .030), (.014, .056), (.020, .095), (.010, .145), (-.003, .176),
                                                      (-.024, .13), (-.033, .085), (-.024, .052)], sides='front')), bone='ear.L', tris=190),
          both=True)
    path = Path([(*p, r) for p, r in zip(TAIL, RAD)])      # 带上粗细：尾尖那一小段的白色才不会沾到底下的尾根
    dn, lf, up, rt = np.array([0, 0, -1.]), -U, np.array([0, 0, 1.]), U
    outer = [(0, dn), (.12, dn), (.25, dn + lf), (.36, lf), (.47, lf + up), (.56, up), (.66, up + rt), (.76, rt),
             (.88, dn + rt), (1, dn)]

    def tufts(tc):
        """外圈几撮尖毛，顺着尾巴往前撅"""
        for i, (f, ln) in enumerate(((.17, .046), (.29, .050), (.40, .048), (.53, .050), (.67, .040))):
            p, q = np.array(path.at(f)), np.array(path.at(f + .03))
            t = unit(q[:3] - p[:3])
            o = unit(np.cross(t, np.cross(U, [0, 0, 1.])) * -1)
            if i == 0: t = -t * .2 + lf                      # 最底下那撮往后撅
            b, r = p[:3], float(path.rad(f))
            lock(tc, [tuple(b + o * r * .35 - t * .01), tuple(b + o * (r + .002) + t * .018), tuple(b + o * (r + .012) + t * ln)],
                 .034, bone='tail1' if f < .35 else 'tail2', k=.012, name=f't{i}', tip=.004)
    tl = m.add(limb(body, TAIL, r=RAD, bones=['tail1', 'tail2'], tris=620, name='tail', voxel=.007, more=tufts,
               skin=Skin(FUR, tube_belly(PALE, path, outer, width=58, reach=2.), prim_color([1, 2, 3, 4, 5], PALE))))
    tl.line = np.where(tl.prim > 0, .5, 1.)
    tex_dense(m, {'ear*': .75, 'tail': .7, 'horn': .7})
    return calm(m, {'cast': {'head': .45, 'neck': .6}})
