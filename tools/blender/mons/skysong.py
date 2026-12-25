# 天歌：珊瑚粉和奶白的长飘带龙，天响的一家。小小扁扁的脸笑眯眯，两支细白角和腮刺，额头上一个金色高音谱号，
# 身后一整片风筝似的领膜，胸腹一节一节的浅杏色甲片。
import math
from kit import *
from kit.parts import _tube_mesh, _wrap_part
import mons._mon32_dragon as old
import mons._oldb_dragon as ob
from mons._oldb_dragon import *
from mons._oldb_sky import crest, streamers

PEACH, DEEP, WHITE, APRICOT, INK = '#fdbda1', '#e28a75', '#fbf6f2', '#fdd6ac', '#5a342c'
GOLD, GLIGHT, GSHADE = '#f3d285', '#fdeebb', '#c9974a'
PAL = dict(main=PEACH, belly=APRICOT, edge=WHITE, eline='#b4705c', seam='#b4705c', white=WHITE, bone='#fbf7f4', wline='#8a5a4e',
           web='#fdb496', web2='#ffcfab', inner='#ece4e4', frill='#fdb397', frill2='#fccdac', rib=PEACH, rib2='#fcd2b4',
           frr=[(.590, .848, .030), (.640, .858, .070), (.725, .812, .110), (.800, .838, .150), (.870, .905, .190), (.955, .925, .220)])


def head(m):
    """额头宽、压得扁扁的，嘴短短的往前往下探，下巴线往腮刺那边抬上去"""
    c = Clay(k=.022)
    c.ell((0, -.186, .820), (.077, .080, .058), bone='head', name='skull')
    c.ell((0, -.232, .780), (.060, .054, .040), bone='head', name='muzzle', k=.026)
    return m.add(c.build('head', Skin(PEACH, shade=.08), tris=430, face=True, voxel=.0055))


def plates(w, fn):
    """脖子和肚子的甲片：浅杏色，每一片上沿淡、下沿深一点点；下巴底下是阴影"""
    def col(s, x, half):
        k = np.clip(.55 * (1 - smoothstep(.05, .16, s)) + .22 * smoothstep(.55, 1., np.abs(x) / np.maximum(half, 1e-4)), 0, 1)
        return rgb(APRICOT) * (1 - k[:, None]) + rgb('#f3b892') * k[:, None]
    return col


def honey_eye(side=1, size=128):
    """原画那双蜂蜜一样的眼睛：上半截深褐、往下化成浅金，正中一颗淡淡的竖瞳孔，左上一大一小两点高光"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=4)
    s = 1. if side >= 0 else -1.
    eye = cv.sd_ellipse(0., 0., .80, .87)
    cv.fill(eye, '#f6dd94')
    cv.push_clip(eye)
    cv.fill_gradient(eye, '#8a5530', '#f8e3a0', p0=(0., .62), p1=(0., -.62))
    cv.fill(cv.sd_ellipse(-s * .05, .04, .27, .40), '#7a4528', alpha=.85, soft=.04)
    cv.fill(cv.sd_ellipse(0., -.60, .46, .17), '#fff3c4', alpha=.8, soft=.07)
    cv.fill(cv.sd_ellipse(-.24, .34, .27, .25), '#ffffff')
    cv.fill(cv.sd_ellipse(.32, -.22, .11, .10), '#ffffff', alpha=.92)
    cv.pop_clip()
    cv.stroke(eye, INK, width=.09)
    cv.stroke_curve([(-.74, .40), (-.40, .78), (0., .90), (.40, .78), (.74, .40)], INK, w0=.15, w1=.15, taper=.3, samples=24)
    return cv.render()


def horns(m):
    main = _tube_mesh([(.046, -.186, .856), (.072, -.180, .895), (.104, -.170, .925), (.142, -.158, .946)],
                      [.0215, .0185, .0115, .0015], segs=6, samples=5, round_cap=0)
    m.add(strip_decal(_wrap_part('horn.L', *main, Skin(WHITE, gradient('#e6d3cc', axis=(0, 0, -1), lo=-.90, hi=-.86)),
                                 bone='head')), both=True)
    for k, (a, b, c_, r) in enumerate((((.058, -.176, .810), (.094, -.176, .814), (.124, -.174, .840), .0185),
                                       ((.056, -.182, .784), (.086, -.182, .778), (.108, -.180, .786), .0155))):
        mesh = _tube_mesh([a, b, c_], [r, r * .68, .0015], segs=5, samples=4, round_cap=0)
        m.add(strip_decal(_wrap_part('cheek%d.L' % k, *mesh, Skin(WHITE), bone='head')), both=True)


def gold(name, pts, r, segs, samples):
    """金管子：正面亮、侧面和背面深一圈"""
    p = _wrap_part(name, *_tube_mesh(pts, r, segs=segs, samples=samples, round_cap=.7), Skin(GOLD), bone='head')
    C = catmull(np.asarray(pts, float), 200)
    d = ((p.v[:, None, :] - C[None]) ** 2).sum(2)
    i = d.argmin(1)
    n = unit(p.v - C[i])
    front = np.clip(.5 - .5 * n[:, 1] + .16 * n[:, 2], 0, 1)      # 朝镜头、朝上的亮
    img = np.zeros((4, 32, 4), np.uint8)
    for k in range(32):
        x = (k + .5) / 32
        a, b = float(smoothstep(.34, .62, x)), float(smoothstep(.80, .95, x))
        img[:, k, :3] = np.round(((rgb(GSHADE) * (1 - a) + rgb(GOLD) * a) * (1 - b) + rgb(GLIGHT) * b) * 255)
    img[..., 3] = 255
    p.line = .7
    p.img, p.img_uv = img, np.stack([.03 + .94 * front, .1 + .8 * i / 199.], 1)
    return p


def clef(m):
    """额头上的高音谱号：一根金管子照着写出来的样子弯一遍（竖杠在前、圈在后，交叉的地方错开），起笔一颗圆点"""
    pix = [(-17, -78), (-4, -90), (14, -82), (13, -58), (5, -20), (-2, 30), (-7, 62), (2, 90), (18, 98), (24, 78),
           (12, 50), (-14, 22), (-30, -8), (-24, -40), (-2, -52), (22, -42), (31, -18), (20, 2), (0, 6), (-13, -8),
           (-8, -27), (6, -30)]
    s = .00117
    base = np.array((0, -.234, .9405))
    pts = []
    for i, (u, v) in enumerate(pix):
        back = -.0058 if i < 7 else (.0058 if i > 9 else -.0058 + .0116 * (i - 6) / 4)
        pts.append((u * s * 1.22, base[1] + v * s * .20 + back, base[2] + v * s))    # 顺着额头往后仰，起笔那个圈贴在额头正前面
    m.add(gold('clef', pts, [.0078] * len(pts), 6, 52))
    d = np.array(pts[0])
    m.add(gold('clefdot', [d + (0, .003, .003), d + (.003, -.002, -.003), d + (.006, 0, -.009)], [.0088, .0132, .0088], 7, 4))


class Kite(old.Plane):
    """风筝领膜的面：横着往前兜，越往上越往前弯，顶角才探到谱号后面"""
    bow, knee = .80, .12

    def lean(self, y):
        return self.bow * np.maximum(np.asarray(y, float) - self.knee, 0.) ** 2

    def at(self, x, y, z=0.):
        return super().at(x, y, np.asarray(z, float) + self.lean(y))

    def local(self, P):
        x, y, z = super().local(P)
        return x, y, z - self.lean(y)


KITE = Kite((0, .012, .550), (0, -.16, 1), (0, -1, .1), cup=.90)
CORNER, TOP = (.236, .285), (0, .466)


def kite(m, pal):
    """脖子后面一整片风筝：四个角，角对角两根细白撑条，上面两格里各嵌一块浅杏色"""
    C0, B0, CR, CL = (0, .270), (0, -.012), CORNER, (-CORNER[0], CORNER[1])
    low = [(.178, .180), (.086, .075)]
    neg = lambda ps: [(-x, y) for x, y in ps]
    ribs = [([C0, CR], .0072), ([C0, CL], .0072), ([C0, TOP], .0060)]
    rim = [([CL, TOP], .0088), ([TOP, CR], .0088), ([CR] + low, .0062), ([CL] + neg(low), .0062)]
    inset = lambda a, b, c, k: [tuple(np.asarray(q) * k + (np.asarray(a) + b + c) / 3 * (1 - k)) for q in (a, b, c)]
    layers = [fill2(KITE, pal['frill2'], inset(C0, c, TOP, .80)) for c in (CR, CL)]
    for pts, r in ribs:
        layers.append(line2(KITE, pal['wline'], [np.asarray(p, float) for p in pts], r + .0045, r + .0042, alpha=.8))
    part, _ = membrane('frill', KITE, [[C0, p_] for p_ in [B0, low[1], low[0], CR, TOP, CL, neg(low)[0], neg(low)[1], B0]],
                       Skin(pal['frill'], *layers, shade=.05), bone='neck', ns=3, nt=3, thick=.007)
    part.line = 0
    m.add(by_neck(part))
    for k, (pts, r) in enumerate(rim + ribs):
        P_ = np.array(pts, float)
        n = max(4, int(np.linalg.norm(np.diff(P_, axis=0), axis=1).sum() / .055))
        Q = catmull(P_, n) if len(P_) > 2 else np.linspace(P_[0], P_[-1], n)
        m.add(by_neck(cord('cord%d' % k, KITE.at(Q[:, 0], Q[:, 1], np.zeros(n)), [r * .92] + [r] * (n - 2) + [r * .92], pal['bone'],
                           bone='neck', samples=n)))
    for k, ((x, y), r) in enumerate(((CR, .0105), (CL, .0105), (TOP, .0090))):
        c, d = KITE.at(x, y), KITE.M[:, 0] * .007
        m.add(by_neck(cord('fknot%d' % k, [c - d, c, c + d], [r * .8, r, r * .8], pal['bone'], bone='neck', segs=6, samples=3, cap=1.)))


# 翅膀照原画描（根比天响低一点、收得短一点）：肘、腕、五个指尖、前沿、指骨中间
_w = lambda *ps: [on_wing(*q) for q in ps]
WINGS = (*_w((.622, .662), (.688, .768)), _w((.957, .836), (.902, .742), (.842, .672), (.732, .622), (.628, .596)),
         _w((.770, .792), (.865, .803)), _w((.795, .760), (.765, .728), (.702, .690), (.640, .630)))
# 翅膀绕翅根放大一点（原画近处那只比领膜旁露出来的大得多）
def _big(q, k=1.16):
    o = np.asarray(ob.ROOT, float)
    return tuple(o + (np.asarray(q, float) - o) * k)


WINGS = (_big(WINGS[0]), _big(WINGS[1]), [_big(q) for q in WINGS[2]], [_big(q) for q in WINGS[3]], [_big(q) for q in WINGS[4]])


def silk(m, coil):
    """飘带改细、梢头收尖（原画是细长的绸子，不是等宽的纸条）；肚子前面补两条白带"""
    for name, pts, wid in (('rib_w1', [(.355, .470, -.275), (.430, .385, -.335), (.530, .345, -.345), (.645, .360, -.320), (.770, .420, -.265), (.860, .455, -.210)], .030),
                           ('rib_w2', [(.335, .430, -.270), (.405, .325, -.320), (.505, .285, -.335), (.615, .280, -.310), (.720, .250, -.260)], .026)):
        m.add(ob.ribbon(name, [D(*q) for q in pts], wid, WHITE, '#f6e3da', bone='body', n=12, twist=.5, cut=.75, face=(.2, -1, .25)))
    for p_ in m.parts:
        if not p_.name.startswith('rib'):
            continue
        V = np.array(p_.v, float)
        n = len(V) // 4 - 1                                  # 一站四个点，最后四个是梢头
        if n < 6:
            continue
        C = V[:(n + 1) * 4].reshape(n + 1, 4, 3).mean(1)
        u = np.linspace(0, 1, n + 1)
        k = .84 * (1 - .84 * np.clip((u - .52) / .48, 0, 1) ** 1.3)
        V[:(n + 1) * 4] = (C[:, None, :] + (V[:(n + 1) * 4].reshape(n + 1, 4, 3) - C[:, None, :]) * k[:, None, None]).reshape(-1, 3)
        p_.v = V



def build():
    m = Mon('skysong', gait='slither', energy=.72, tail_wag=.4, ear_soft=.6, habit='look', idle_sec=3.2,
            attack_style='lunge', tex_size=1024)
    skeleton(m)
    body, p, q, coil = body_part(m, PAL, plates)
    skull = head(m)
    face(m, skull, style='bead', at=(0, -.36, .806), size=(.0495, .0500), gap=.0415, tilt=0, iris='#e0a84a',
         pupil='#8a5530', rim=INK, mouth=None, cheek=None, skin_col=PEACH)
    eyes_paint(m, honey_eye)
    m.add(face_draw(skull, (0, -.36, .764), [
        ('line', [(-.027, .001), (-.013, -.009), (.003, -.010), (.017, -.005), (.028, .004)], .0052, INK),
        ('oval', (-.016, .012, .0034, .0042), INK), ('oval', (.016, .012, .0034, .0042), INK)], n=9))
    horns(m)
    clef(m)
    kite(m, PAL)
    wings(m, PAL, bones=.72, shape=WINGS)
    crest(m, PAL, coil, q)
    streamers(m, dict(PAL, corner=tuple(KITE.at(*CORNER))), coil)
    silk(m, coil)
    tex_dense(m, {'crest*': .4, 'wing*': .62, 'frill': 1.0, 'horn*': .5, 'cheek*': .35, 'body': .92, 'bib': 1.9, 'head': 1.2})
    return moves(m, coil)
