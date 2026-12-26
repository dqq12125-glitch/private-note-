# 天响：靛蓝和白的长飘带龙。白色的短喙面罩、琥珀色的大眼睛、两支叶子一样的白角、尖角领膜，脖子正面一圈圈声波纹。
import math
from kit import *
from kit.parts import _pillow_blade, _wrap_part
import mons._oldb_dragon as ob
from mons._oldb_dragon import *
from mons._oldb_sky import crest, streamers

BLUE, BDARK, WHITE, SHADE, INK = '#47559c', '#34407f', '#f2f1f5', '#c9c6da', '#3a2230'
PAL = dict(main=BLUE, belly='#e6e5ef', edge='#f4f3f7', eline='#8f8fb4', seam='#343f7c', white=WHITE, bone='#f6f5f8', wline='#5a4a60',
           web='#eeedf2', web2='#d6d3e2', frill=BLUE, frill2='#3b478b', rib=BLUE, rib2='#e7e6ef',
           corner=(.252, -.090, .875))


def head(m):
    c = Clay(k=.025)
    c.ell((0, -.172, .824), (.073, .094, .086), bone='head', name='skull')
    c.ell((0, -.214, .784), (.064, .058, .050), bone='head', name='cheek')
    # 面罩上沿：鼻梁插到两眼中间，绕到眼睛下面，再往上挑到腮角
    mask = smooth_poly([(0, .700), (.050, .710), (.084, .734), (.126, .750, 1), (.126, .842, 1), (.090, .838), (.066, .820),
                        (.045, .800), (.026, .804), (.013, .820), (0, .834, 1)], sym=True)
    crack = [[(s * .008, -.262, .854), (s * .014, -.240, .880), (s * .022, -.205, .902), (s * .026, -.160, .909)] for s in (1, -1)]
    # 嘴缝：从喙尖后面一直拉到腮角
    lip = [[(s * x, y, z) for x, y, z in ((.034, -.272, .752), (.052, -.255, .755), (.070, -.215, .768), (.084, -.170, .778))] for s in (1, -1)]
    sk = Skin(BLUE, patch(WHITE, shape='front', c=(0, -.16, 0), poly=mask, depth=.035, back_cut=-.20, edge_col='#4a4570', edge_w=.0032),
              strokes('#232a5a', crack, w=.0046, depth=.03), strokes('#75658a', lip, w=.0021, depth=.03), shade=.08)
    part = m.add(c.build('head', sk, tris=430, face=True, voxel=.0065))
    # 面罩两边的尖角：有棱的小四棱锥，往外、往后戳出去
    V = [(.056, -.232, .808), (.064, -.140, .830), (.058, -.145, .752), (.049, -.232, .752), (.104, -.122, .800)]
    F = [[0, 4, 1], [1, 4, 2], [2, 4, 3], [3, 4, 0], [0, 1, 2, 3]]

    def under(ctx, cur):
        k = smoothstep(.0, .3, -ctx.nrm[:, 2])
        return cur * (1 - k[:, None]) + rgb(SHADE) * k[:, None]
    m.add(Part('jaw.L', V, F, skin=Skin(WHITE, under, shade=0), bone='head', sharp=20), both=True)
    return part


def rings(w, fn):
    """脖子正面：蓝底上一圈圈白声波，圆心在胸口；到胸口底下收成一个圆兜，再往后才是浅色的肚皮"""
    s0 = float(w.s[np.argmin(((w.C - np.array((0, -.058, .620))) ** 2).sum(1))])
    end = fn * w.L - .050

    def col(s, x, half):
        r = np.hypot(x * .84, s - s0)
        white = np.minimum(np.abs((r / .0185 + .02) % 1.0 - .5) * .0185, 9.)        # 离最近一道白圈的中线多远
        # 往下巴那头一路铺到头底下，越远的圈越细（原画也是），下面那头到兜边为止
        thin = .0018 * smoothstep(.070, .140, r)
        k = (1 - smoothstep(.0036, .0056, white + thin)) * (1 - np.where(s < s0, smoothstep(.140, .146, r), smoothstep(.150, .156, r)))
        k = np.maximum(k, 1 - smoothstep(.0085, .0110, r))
        out = rgb(BLUE) * (1 - k[:, None]) + rgb('#f1f0f8') * k[:, None]
        bib = end + .030 * np.sqrt(np.clip(1 - (x / np.maximum(half, 1e-4)) ** 2, 0, 1))
        for lo, c_, a in ((-.0100, PAL['eline'], 1.), (-.0082, PAL['edge'], 1.), (.0062, PAL['eline'], .8), (.0080, PAL['belly'], 1.)):
            q = smoothstep(-.0012, .0012, s - bib - lo) * a
            out = out * (1 - q[:, None]) + rgb(c_) * q[:, None]
        return out
    return col


def beak(m):
    """有棱有角的短喙：上面一条平鼻梁，两边是斜面，尖往下勾一点"""
    sec = [(-.190, .018, .832, .067, .800, .049, .742), (-.256, .0165, .815, .053, .788, .036, .744),
           (-.296, .0135, .798, .032, .775, .019, .740), (-.320, .0065, .775, .0105, .756, .007, .732)]
    V, F = [], []
    for y, a, zt, b, zm, d, zb in sec:
        V += [(-a, y, zt), (a, y, zt), (b, y + .010, zm), (d, y + .012, zb), (-d, y + .012, zb), (-b, y + .010, zm)]
    for i in range(len(sec) - 1):
        for j in range(6):
            k = (j + 1) % 6
            F.append([i * 6 + j, (i + 1) * 6 + j, (i + 1) * 6 + k, i * 6 + k])
    n = len(V)
    V.append((0, -.316, .720))
    e = (len(sec) - 1) * 6
    F += [[e + j, n, e + (j + 1) % 6] for j in range(6)] + [[5, 4, 3, 2, 1, 0]]
    V = np.array(V, float)
    c, vol = V.mean(0), 0.
    for q in F:
        for t in range(1, len(q) - 1):
            vol += np.dot(V[q[0]] - c, np.cross(V[q[t]] - c, V[q[t + 1]] - c))
    if vol < 0:
        F = [q[::-1] for q in F]

    def paint(ctx, cur):
        x, y, z = np.abs(ctx.pos[:, 0]), ctx.pos[:, 1], ctx.pos[:, 2]
        side = ctx.nrm[:, 2] < .45                                 # 鼻梁两边的斜面暗一档
        out = cur.copy()
        out[side] = rgb('#dddbe7')
        # 嘴缝一道、鼻孔一点
        lip = np.abs(z - (.752 + .10 * np.clip(-y - .300, 0, 1))) < .0022
        out[lip & (y > -.312)] = rgb('#6a5a72')
        out[z < .7515] = out[z < .7515] * .93
        nos = np.hypot((y + .297) / 1.5, z - .792) < .0052
        out[nos & (x > .012)] = rgb('#6a5a72')
        return out
    p = Part('bill', V, F, skin=Skin(WHITE, paint, shade=0), bone='head', sharp=24)
    p.line = np.where(V[:, 1] < -.312, .35, .9)                    # 喙尖太小，描边细一点，不然线会飘在外面
    m.add(p)


def plumes(m):
    """两支角：叶子一样的长片，外半边白、里半边一块干净的灰"""
    spine = catmull(np.array([(.030, -.236, .856), (.047, -.203, .902), (.083, -.154, .954), (.118, -.115, 1.006), (.136, -.095, 1.060)]), 15)
    u = np.linspace(0, 1, 15)
    prof = lambda ks: np.interp(u, [0, .15, .35, .55, .75, .9, 1], ks)
    # 往镜头那边斜着的一片：外沿、里沿各自的宽
    V, F, UV = _pillow_blade(spine, prof([.004, .014, .023, .029, .024, .010, .001]), prof([.004, .015, .026, .034, .028, .010, .001]),
                             prof([.024, .030, .030, .026, .020, .012, .002]), fold=0., segs_v=6, up=(.42, -1., .25), edge_pow=.8)
    T, N, X_ = frames(spine, up=(.42, -1., .25))
    if X_[6][0] < 0:
        X_ = -X_                                                   # 指向外边（+x）

    def paint(ctx, cur):
        d = ((ctx.pos[:, None, :] - spine[None]) ** 2).sum(2)
        i = d.argmin(1)
        lat = ((ctx.pos - spine[i]) * X_[i]).sum(1)
        uu = u[i] + ((ctx.pos - spine[i]) * T[i]).sum(1) / .27
        wi = np.interp(uu, u, prof([.004, .015, .026, .034, .028, .010, .001]))
        edge = -.10 * wi + .004 * np.sin(uu * 6.)
        k = (1 - smoothstep(-.0012, .0012, lat - edge)) * smoothstep(-.0012, .0012, lat + wi * .80) * smoothstep(.16, .20, uu)
        ln = (1 - smoothstep(.0010, .0024, np.abs(lat - edge))) * smoothstep(.10, .16, uu) * (1 - smoothstep(.90, .95, uu))
        out = cur * (1 - k[:, None]) + rgb(SHADE) * k[:, None]
        return out * (1 - .75 * ln[:, None]) + rgb('#77718f') * .75 * ln[:, None]
    m.add(_wrap_part('plume.L', V, F, UV, Skin(WHITE, paint, shade=.05), bone='head'), both=True)


def amber_eye(side=1, size=128, aa=4):
    """琥珀色的眼睛：上眼皮往鼻梁那边斜着压下来一点（原画是沉静的眼神，不是瞪圆的），瞳孔大而深，左上一颗高光，底下亮一弯"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa); s = 1. if side >= 0 else -1.; CUT, SLOPE = .56, .22
    eye = cv.sub(cv.sd_ellipse(0, 0, .84, .88), -cv.sd_halfplane(0., CUT, -s * SLOPE, 1.), k=.05)
    cv.fill(eye, '#e3a43c'); cv.push_clip(eye)
    cv.fill(cv.sd_ellipse(0, -.42, .74, .52), '#f8d06a')
    cv.fill(cv.sd_ellipse(-s * .06, .02, .43, .56), INK)
    cv.fill(cv.sd_ellipse(-s * .06 - .22, .24, .19, .21), '#ffffff')
    cv.fill(cv.sd_ellipse(-s * .06 + .20, -.26, .085, .095), '#f8d06a')
    cv.pop_clip(); cv.stroke(eye, INK, width=.09)
    cv.stroke_curve([(x, CUT + s * SLOPE * x) for x in (-.86, 0, .86)], INK, w0=.19, w1=.19, taper=.18, samples=20)
    return cv.render()


def build():
    m = Mon('skyecho', gait='slither', energy=.72, tail_wag=.4, ear_soft=.6, habit='look', idle_sec=3.2,
            attack_style='lunge', tex_size=1024)
    skeleton(m)
    body, p, q, coil = body_part(m, PAL, rings)
    skull = head(m)
    eye = dict(at=(0, -.33, .838), size=(.0480, .0490), gap=.0455, tilt=1)
    face(m, skull, style='bead', iris='#f0bc48', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=WHITE, **eye)
    eyes_paint(m, amber_eye)
    beak(m)
    plumes(m)
    C0, B0, CR, CL = (0, .08), (0, -.02), (.252, .330), (-.252, .330)
    top = [CL, (-.130, .318), (0, .314), (.130, .318), CR]
    frill(m, PAL, (0, .012, .550), (0, -.19, 1), [[C0, p_] for p_ in (B0, CR, (.130, .318), (0, .314), (-.130, .318), CL, B0)],
          rim=[(top, .0125), ([CR, (.125, .140), (.025, -.010)], .0085), ([CL, (-.125, .140), (-.025, -.010)], .0085)], ribs=[],
          fills=[[(.02, .09), (.190, .298), (.105, .292), (.0, .18)], [(-.02, .09), (-.190, .298), (-.105, .292), (.0, .18)]],
          scallop=0., knots=[(.254, .332, .0140), (-.254, .332, .0140)])
    wings(m, PAL)
    crest(m, PAL, coil, q)
    streamers(m, PAL, coil)
    tex_dense(m, {'crest*': .4, 'wing*': .62, 'frill': .6, 'plume*': .9, 'bill': 2.6, 'body': .92, 'bib': 3.0, 'head': 2.0, 'jaw*': .8})
    return moves(m, coil)
