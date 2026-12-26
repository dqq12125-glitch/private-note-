# 月跳兔、玉月兔（同一家）共用的小工具（下划线开头，不当怪兽）：
#   bead(side, size)             黑豆眼：竖椭圆，左上一颗大高光
#   wrap_mask                    绕着脸一圈的白脸罩：横坐标是弧长，眼睛转到脸侧，白圈也跟着转过去
#   snout_lines                  小鼻头、两道弯的嘴：真的面，近看不糊
#   up_ear                       立着的耳朵：薄边、浅窝，粉色只在朝前那面；金纹正反面各画各的
#   curl_tail                    毛尾巴：一颗芯子外面绕几绺往外翻的卷毛
from kit import *
from kit.face import VectorCanvas
from kit.paint import _sd_poly2d
from mons._re61 import *

INK, GOLD, GOLD_D = '#492447', '#ffc550', '#d9a03c'


def bead(side, size):
    cv = VectorCanvas(size, size, aa=4)
    e = cv.sd_ellipse(0, 0, .80, .87)
    cv.fill(e, INK)
    cv.push_clip(e)
    cv.fill(cv.sd_ellipse(side * .10, -.46, .52, .36), '#6b3a68', soft=.22)
    cv.pop_clip()
    cv.fill(cv.sd_ellipse(-.24, .36, .25, .27), '#ffffff')
    return cv.render()


def arc(P, yc, R):
    return np.arctan2(np.abs(P[:, 0]), yc - P[:, 1]) * R


def wrap_mask(c, prims, yc, R, poly, col):
    ids = [c.prim_id(n) for n in prims]
    poly = smooth_poly(poly)

    def f(ctx, cur):
        s = arc(ctx.pos, yc, R)
        d = _sd_poly2d(s.astype(np.float32), ctx.pos[:, 2].astype(np.float32), poly)
        return mix(cur, col, aa_mask(np.where(np.isin(ctx.prim, ids), d, .1), .003)[:, None])
    return f


def snout_lines(m, c, y, z, k=1., stem=0.):
    """z = 嘴中间那一点的高；鼻头在它上面"""
    zn = z + .040 * k + stem
    m.add(face_draw(c, (0, y, zn), [('fill', [(-.021 * k, .007 * k), (0, .010 * k), (.021 * k, .007 * k), (.008 * k, -.008 * k), (0, -.011 * k), (-.008 * k, -.008 * k)], '#f0a0b0'),
                                    ('line', [(-.027 * k, .010 * k), (-.012 * k, -.007 * k), (0, -.013 * k), (.012 * k, -.007 * k), (.027 * k, .010 * k)], .0075 * k, INK)],
                    n=6, offset=.0035, name='nose'))
    for s, n in ((1, 'L'), (-1, 'R')):
        q = np.array([(-.001, 0), (.012, -.010), (.030, -.013), (.047, -.006), (.057, .010)]) * k
        P, _, _ = c.surface(np.array([(s * x, y + .05, z + h) for x, h in q]), np.array([(s * x * 2.2, -1, 0) for x, h in q]))
        m.add(ribbon('mouth.' + n, c, P, .0085 * k, INK, n=9, taper=(0, .22)))
    if stem:
        P, _, _ = c.surface(np.array([(0, y + .05, z + h) for h in (stem + .030 * k, stem * .5 + .01, -.001)]), np.tile((0, -1., 0), (3, 1)))
        m.add(ribbon('stem', c, P, .0065 * k, INK, n=8, taper=(0, 0), lift=.0048))


def up_ear(name, at, dir, face, L, w, fur, marks=(), back=(), thick=.06, n=22, pink='#eb95a2', pink_d='#dd8592', cup=.30, side=1):
    """marks / back = [(哪一边 ±1, 离根多高 0..1, 伸进来多宽, 多高)…]：正面、背面的金纹，宽头在耳朵边上、尖头朝里"""
    xy = lambda q: [(x * w, y * L, *k) for x, y, *k in q]
    e = Puff(xy([(0, -.13), (.60, -.03), (.80, .16), (1, .45), (.93, .72), (.60, .93), (0, 1), (-.60, .93), (-.93, .72), (-1, .45), (-.80, .16), (-.60, -.03)]),
             at=at, dir=dir, face=face, thick=thick, rim=.012, cup=cup, bend=-5)
    inner = [(0, .045, 1), (.42, .15), (.62, .42), (.55, .68), (.27, .86), (-.10, .85), (-.52, .66), (-.62, .40), (-.40, .15)]
    lay = [e.fill('#7d4a72', xy([(x * 1.07 - .05 * side, y * 1.01 + .004, *k) for x, y, *k in inner]), sides='front'),
           e.fill(pink, xy(inner), sides='front'),
           e.fill(pink_d, xy([(0, .06, 1), (.40, .16), (.60, .42), (.53, .66), (.34, .80), (.30, .60), (.24, .36)]), sides='front')]
    for sd, q in (('front', marks), ('back', back)):
        for s, h, dx, dh in q:
            lay.append(e.fill(GOLD, xy([(s * 1.25, h - dh / 2), (s * (1 - dx), h + dh * .25, 1), (s * 1.25, h + dh / 2)]), sides=sd))
    from mons._mon65b import disc
    p = disc(e, name, Skin(fur, *lay), name, n=n)
    p.bone, p.w = name, None
    return e, p


def curl_tail(m, at, r, light, shade, bone='tail1', tris=560, seed=0, curl=1.):
    """芯子 + 八绺：每绺从芯子里钻出来往外翻，尖朝顺时针（curl=0 就是圆圆的云朵边）；朝外的那面再叠几绺"""
    c = Clay(k=(.012 + .006 * (1 - curl)) * r / .09)
    p = np.asarray(at, float)
    c.ell(p, (r * .80, r * .74, r * .80), bone=bone, name='core')
    for i, (a, L, w) in enumerate([(90, 1.05, .46), (38, 1., .42), (-12, 1.04, .40), (-58, 1., .40), (-105, 1.04, .38), (-150, .98, .40), (165, 1.02, .42), (128, 1., .40)]):
        t = np.radians(a + seed)
        o, s = np.array([np.cos(t), .10, np.sin(t)]), np.array([np.sin(t), .12, -np.cos(t)])
        c.tube([p + o * r * .34, p + o * r * .76 + s * r * .06, p + o * r * (L - .14 * (1 - curl)) + s * r * .36 * curl], r=[r * w, r * w * .84, r * (.10 * curl + w * .92 * (1 - curl))], bone=bone, k=.007 + .007 * (1 - curl))
    for a, d in ((70, .30), (-70, .36), (190, .32)):
        t = np.radians(a)
        o, s = np.array([np.cos(t) * d, .72, np.sin(t) * d]), np.array([np.sin(t), .1, -np.cos(t)])
        c.tube([p + o * r * .55, p + o * r * .95, p + o * r * (1.18 - .20 * (1 - curl)) + s * r * .30 * curl], r=[r * .44, r * .36, r * (.10 * curl + .38 * (1 - curl))], bone=bone, k=.007 + .007 * (1 - curl))
    skin = Skin(light, gradient(shade, axis=(0, 0, -1), lo=-p[2] - r * .1, hi=-p[2] + r * 1.05))
    q = c.build('tail', skin, sym=False, face=False, voxel=.0058, tris=tris)
    return m.add(q)
