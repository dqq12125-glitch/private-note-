# 日日芽：玻璃沙漏身子、里面金沙在漏，上半个球是脸；两片带齿轮和指针的大叶子当翅膀（每边两节），下面两撮细根当脚
import math

from kit import *
from kit.anim import _ClipWriter
from kit.motion import add_turn
from kit.face import VectorCanvas
from kit.parts import _tube_mesh, _wrap_part
from mons._blade71 import blade, clean, curve, line_d, loft, mesh_n, sweep, xy_of

GLASS, PALE, DEEP, TEAL = '#9ed1a3', '#c6e9c4', '#559c74', '#23705f'
GLASLO, GLASLOD, AQUA, SHINE = '#9ccfb9', '#61ab8e', '#aee9da', '#f1fff8'
SAND, SANDHI, SANDTOP, SANDLO, SANDLN = '#dfb65e', '#f3d181', '#fbe6a6', '#bb9049', '#7a591f'
LEAF, LEAFLO, LEAFHI, LEAFDK, VEIN = '#93c353', '#72a94a', '#c5e27a', '#4f8f3e', '#4b8a3a'
GEAR, GEARLO, HAND, HANDLO = '#bfe078', '#98c862', '#c6e47c', '#83b84e'
INK, ROOT, ROOTHI = '#173f47', '#b8976b', '#e6cc92'
# 沙漏的轮廓（高, 半径）：照原画一行一行量的
PROF = [(.236, 0), (.240, .196), (.262, .2200), (.300, .2300), (.340, .2338), (.366, .2298), (.400, .2205), (.433, .2033), (.466, .1762),
        (.499, .1391), (.526, .1013), (.546, .0748), (.566, .0590), (.579, .0590), (.595, .0695), (.613, .0934), (.633, .1258),
        (.659, .1616), (.686, .1887), (.713, .2086), (.739, .2219), (.772, .2311), (.806, .2330), (.839, .2310), (.868, .2270),
        (.920, .2060), (.965, .1690), (1.001, .1180), (1.021, .064), (1.028, 0)]


def rad_at(z):
    a = np.array(PROF[1:-1]); return np.interp(z, a[:, 0], a[:, 1])


def neck(V, an):
    """脖子底下那一段：前后稍微收扁，正前、正后各凹进去一窄条，里面那一线沙就离中轴很近，
    斜着看也是直着落下来的（四周的轮廓不变；法线照没凹的算，看不出有凹）。an：前 0、+x 90°"""
    V = np.array(V, float); z = V[:, 2]
    q = np.interp(z, [.345, .366, .384, .402, .420, .440, .466, .499, .526, .546, .566, .585], [1, .985, .955, .92, .88, .845, .82, .82, .85, .91, .97, 1])
    on = smoothstep(.350, .412, z) * (1 - smoothstep(.560, .575, z))
    rd = np.interp(z, [.380, .400, .420, .440, .466, .499, .526, .546, .566], [.200, .166, .122, .083, .060, .056, .056, .057, .058])
    c = np.cos(an)
    g = 1 - smoothstep(.25, .42, np.abs(np.sin(an)))                            # 只收正中那一瓣：两边还是圆的，从侧面看肚子不缺一块
    V[:, 1] *= 1 - (1 - q) * g
    N = V.copy()
    k = on * np.exp(-(V[:, 0] / np.interp(z, [.400, .440, .480, .520], [.070, .062, .050, .034])) ** 2) * (np.abs(c) > .5)
    V[:, 1] = V[:, 1] * (1 - k) - np.sign(c) * np.minimum(rd, np.abs(V[:, 1])) * k
    return V, N


def glass_paint(ctx, col):
    P = ctx.pos.astype(float); x, y, z = P[:, 0], P[:, 1], P[:, 2]
    r = np.maximum(rad_at(z), .02)
    if ctx.uv is None:                                                         # 眼皮从脸上取底色时没有走向，按位置算
        an = np.arctan2(x, -y)
    else:
        an = (ctx.uv[:, 1].astype(float) * 2 * math.pi + 1.5 * math.pi) % (2 * math.pi) - math.pi
    az = np.degrees(an)                                                        # 前 0°、+x 90°、后 180°
    C = lambda c, m, cur: mix(cur, c, np.clip(m, 0, 1)[:, None])
    aa = lambda d, s=.0020: aa_mask(np.asarray(d).astype(np.float32), s)
    wrap = lambda a: (a + 180) % 360 - 180
    two = (az, wrap(az + 180))                                                 # 前后各画一份
    fb = np.abs(np.cos(an)) > np.abs(np.sin(an))                                # 朝前后的那两瓣 / 朝左右的那两瓣
    lat = np.where(fb, np.abs(x), np.abs(y))                                   # 前后左右各看过去都是一道

    # 玻璃本身：上半球脸那一块亮、两侧深；下半球偏蓝偏浅
    side = np.abs(np.sin(an))
    lo = 1 - smoothstep(.555, .600, z)
    col = C(PALE, smoothstep(.70, .80, z) * (1 - smoothstep(.03, .19, np.hypot(x, z - .83))) * (y < 0) * .75, col)
    col = C(DEEP, smoothstep(.66, .97, side) * smoothstep(.70, .76, z) * (1 - smoothstep(.93, 1., z)) * .62, col)
    col = C(GLASLO, lo, col)
    col = C('#d6f1e4', lo * smoothstep(.40, .46, z) * (1 - smoothstep(.47, .53, z)) * (1 - smoothstep(.25, .75, side)) * .55, col)
    col = C(GLASLOD, lo * smoothstep(.70, .97, side) * .70, col)
    col = C(GLASLOD, smoothstep(.515, .556, z) * (1 - smoothstep(.60, .66, z)) * .80, col)
    # 厚玻璃：里面那条深线
    for a in two:
        for a0, z0, z1 in ((58, .385, .545),):
            d, t = line_d(np.stack([np.radians(a) * .2, z], 1), [(math.radians(a0 * k) * .2, zz) for k, zz in ((1., z0), (1.02, .43), (1., .48), (.92, .515), (.78, z1))])
            col = C(TEAL, aa(d - .0030 * np.sin(np.pi * np.clip(t * .8 + .12, 0, 1))) * .50, col)
    col = C(TEAL, aa(np.abs(z - .2585) - .0028), col)
    # 额头正中：两片小嫩叶中间一个浅浅的尖
    d, t = line_d(np.stack([np.abs(x), z], 1), [(0, .913), (.010, .930), (.026, .945), (.052, .953)])
    col = C('#c9ecc4', (y < 0) * aa(.953 - z) * aa(np.abs(x) - .05) * .55 * (1 - smoothstep(.955, 1.0, z)), col)
    col = C('#66ab78', aa(d - .0032 * (1 - .7 * t)) * (y < 0), col)

    # —— 上面那半球的沙：左边高、右边低，一道软软的沙坡 ——
    d0 = np.abs(wrap(az + 92))
    top = .705 + .051 * (1 - smoothstep(32, 74, d0)) + .004 * np.sin(np.radians(az) * 2 + 1.)
    u90 = np.abs((az + 45) % 90 - 45); half = np.interp(z, [.0, .574, .582, .592, .603, .613, .622, .632], [10.6, 10.8, 13, 18, 25, 32.5, 40, 52])   # 漏斗口：四面各一个，往上越张越开
    fun = np.radians(u90 - half) * np.maximum(r, .06)
    up = aa(z - top) * aa(fun) * (z > .575)
    ridge = top - .016 - .026 * np.sin(np.pi * np.clip((d0 - 8) / 112, 0, 1)) ** 2   # 坡面和立面的交线：坡的地方宽、两头窄
    sandc = np.repeat(rgb(SAND)[None, :].astype(float), len(z), 0)
    sandc = C(SANDLO, smoothstep(.0, .012, ridge - z) * smoothstep(.625, .665, z) * .85, sandc)
    sandc = C(SANDTOP, aa(ridge - z) * .85, sandc)
    sandc = C(SANDHI, aa(np.abs(z - top + .009) - .006) * .8, sandc)
    sandc = C(SANDLN, aa(np.abs(z - ridge) - .0024 * np.sin(np.pi * np.clip((d0 - 20) / 90, 0, 1))) * .9, sandc)
    sandc = C(SANDLN, aa(np.abs(z - top) - .0040), sandc)
    col = mix(col, sandc, up[:, None])
    col = C(SANDLN, aa(np.abs(fun) - .0026) * (z < .632) * (z > .575) * .9, col)

    # —— 下面的沙堆：前后左右都有一个尖，正好在那一线沙底下 ——
    xl = x * np.where(y < 0, 1, -1)                                             # 左边那面坡长一点（原画就是），斜着看才不会被收成一条竖边
    ty = np.exp(-np.abs(x / np.where(xl < 0, .112, .078)) ** np.where(xl < 0, 1.5, 1.8)) * smoothstep(.02, .40, np.abs(np.cos(an)) - np.abs(np.sin(an))); tx = np.exp(-(y / .070) ** 2) * ~fb
    peak = .366 + .014 * np.cos(np.radians(az + 70) * 2) + np.maximum(.084 * ty, .040 * tx)
    low = aa(z - peak) * aa(.2630 - z) * (z < .50)
    th = (az + 65) % 180                                                       # 前后各一道沙浪：从左边的浪尖滑到右边的浪谷，再慢慢上去
    w01 = np.where(th < 78, .5 + .5 * np.cos(np.pi * th / 78), .5 - .5 * np.cos(np.pi * (th - 78) / 102))
    wave = .311 + .078 * w01
    pile = np.repeat(rgb(SAND)[None, :].astype(float), len(z), 0)
    sun = np.sin(2 * an) * .5 + .30 * (z - .40) / .06 * 0
    pile = C(SANDLO, 1 - smoothstep(-.03, .05, sun + .02), pile)                # 沙尖：左边背光、右边亮
    pile = C(SANDHI, smoothstep(-.03, .05, sun) * smoothstep(.31, .37, z) * .9, pile)
    front = aa(z - wave)
    fr = np.repeat(rgb(SAND)[None, :].astype(float), len(z), 0)
    fr = C(SANDLO, smoothstep(.022, .060, wave - z) * smoothstep(.45, .95, w01) * .75, fr)
    fr = C(SANDLO, (1 - smoothstep(.268, .300, z)) * .45, fr)
    fr = C(SANDHI, smoothstep(.055, .012, wave - z) * smoothstep(.10, .5, w01), fr)
    pile = mix(pile, fr, front[:, None])
    band = np.sin(np.pi * np.clip(th / 88, 0, 1)) * (th < 88) + (th > 150) * smoothstep(150, 180, th)
    pile = C(SANDTOP, aa(np.abs(z - wave + .0085) - .0062 * np.clip(band * 1.3, 0, 1)) * .95, pile)
    thick = .0034 * np.clip(np.where(th < 88, np.minimum(1, (88 - th) / 34), smoothstep(150, 180, th)), 0, 1)
    pile = C(SANDLN, aa(np.abs(z - wave) - thick) * (thick > .0002), pile)
    pile = C(SANDLN, aa(np.abs(z - peak) - .0036), pile)
    pile = C(SANDLN, aa(np.abs(z - .2650) - .0026) * .8, pile)
    col = mix(col, pile, low[:, None])
    # 漏下来的一细线：前后各一道落到底；左右那道落到半路就散成沙粒（斜着看不会多出一道）
    hs = np.where(fb, .0112, .0110 * smoothstep(.462, .575, z) ** .7)
    st = aa(lat - hs) * (z < .580) * (z > peak - .006) * (z > .40) * np.where(fb, 1., smoothstep(.452, .490, z))
    line = aa(np.abs(lat - hs) - .0028) * (z < .580) * (z > peak) * (z > .40) * np.where(fb, .85, .70 * smoothstep(.500, .545, z))
    col = C('#eccb79', st, col); col = C(SANDTOP, aa(np.abs(lat - .003) - .0026) * st, col); col = C(SANDLN, line, col)
    for gy, gz, gr in ((.004, .487, .0026), (-.005, .476, .0022), (.002, .465, .0028), (-.003, .453, .0024), (.006, .447, .0020), (-.012, .497, .0020), (.012, .510, .0022)):
        col = C('#f0dc96', aa(np.hypot(y - gy, z - gz) - gr) * ~fb, col)

    # 沙子里的细闪点：小圆点，一格一个、位置和大小都随机
    N = 132; g = 2 * math.pi * .2 / N
    u, v = (an + math.pi) / (2 * math.pi) * N, z / g
    iu, iv = np.floor(u) % N, np.floor(v)
    rnd = lambda k: np.modf(np.abs(np.sin(iu * 12.9898 + iv * 78.233 + k * 37.719) * 43758.5453))[0]
    d = np.hypot((u - np.floor(u) - (.3 + .4 * rnd(1))) * g * r / .2, (v - iv - (.3 + .4 * rnd(2))) * g) - (.0014 + .0014 * rnd(3))
    lit = np.clip(up * (z < ridge + .004) + low, 0, 1)
    col = C('#fff2c2', aa(d, .0012) * (rnd(4) > .80) * lit * .75, col)
    # 细流两边溅起来的几粒
    for gx, gz, gr in ((-.021, .535, .0024), (-.024, .512, .0034), (-.019, .497, .0022), (-.026, .474, .0024), (.022, .520, .0026), (.027, .505, .0020), (.024, .482, .0026), (.031, .468, .0032)):
        for s in (1, -1):
            col = C('#f0dc96', aa(np.hypot(x * s - gx, z - gz) - gr) * (y * s < 0) * (np.abs(y) > .03), col)

    # —— 嘴：浅浅一弯笑，两头点一下嘴角；下面一小道影 ——
    fc = (y < 0) & (z > .735) & (z < .83)
    xs = np.clip(x - .004, -.050, .050)
    mz = .764 + np.where(xs < 0, 4.6, 5.8) * xs * xs
    wd = .0048 * (1 - .42 * (np.abs(xs) / .050) ** 2)
    col = C(INK, aa(np.hypot(x - .004 - xs, z - mz) - wd) * fc, col)
    col = C(INK, aa(np.hypot(x + .048, z - (mz + .005)) - .0042) * fc, col)
    col = C('#7fb98d', aa(np.hypot(x - .006 - np.clip(x - .006, -.018, .018), z - (.7485 + 4 * (x - .006) ** 2)) - .0030) * fc, col)

    # —— 玻璃反光（前后各一份）——
    for a in two:
        Q = np.stack([np.radians(a) * .2, z], 1); A = lambda d: math.radians(d) * .2

        def streak(c, cur, pts, w, alpha, soft=.0016):
            d, t = line_d(Q, [(A(p), q) for p, q in pts])
            return C(c, aa(d - w * np.sin(np.pi * np.clip(t * .84 + .10, 0, 1)) ** .7, soft) * alpha, cur)
        col = streak(AQUA, col, [(-62, .885), (-72, .84), (-74, .79), (-66, .735), (-52, .685)], .0165, .80)
        col = streak(SHINE, col, [(-61, .872), (-68, .835), (-69, .80)], .0070, .90)
        col = streak(AQUA, col, [(-30, .545), (-50, .492), (-61, .430), (-64, .350), (-60, .272)], .0230, .62)
        col = streak(SHINE, col, [(-42, .515), (-54, .468), (-61, .418), (-62.5, .372)], .0115, .88)
        col = streak(AQUA, col, [(31, .418), (35, .355), (28, .282)], .0190, .42)
        d = np.hypot((x * np.sign(-y + 1e-9) - .086 + .55 * (z - .470)) / .0165, (z - .470) / .036) - 1          # 右边一个斜斜的椭圆
        col = C('#e4f8ee', aa(d * .017) * (np.abs(a) < 80) * .95, col)
    d = np.hypot((x - .030) / .024, (z - .992 + .5 * (x - .03)) / .0115) - 1
    col = C(SHINE, aa(d * .0115) * (y < 0) * .9, col)
    return col


def eye_img(side=1, size=128, aa=4, **kw):
    """杏仁眼：外眼角尖在半腰、内眼角尖在下面，上眼线粗；橄榄绿虹膜上深下亮，瞳孔和上面那片暗的连着，两点高光"""
    cv = VectorCanvas(size, size, aa=aa)
    s = 1.0 if side >= 0 else -1.0
    P = lambda q: [(s * x * .88, y * .88) for x, y in q]                       # 离边留一点：闭眼的那片要盖得住两个眼角
    eye = cv.sd_curved_poly(P([(.87, .12), (.64, .46), (.28, .70), (-.10, .71), (-.44, .53), (-.68, .14), (-.80, -.28), (-.84, -.62), (-.44, -.70), (.02, -.71), (.44, -.52), (.72, -.18)]))
    cv.fill(eye, '#fbfaea')
    cv.push_clip(eye)
    ix, iy = -s * .13, -.03
    cv.fill(cv.sd_ellipse(ix, iy, .515, .60), '#3d4412')
    cv.fill(cv.sd_ellipse(ix, iy, .465, .55), '#8c9430')
    cv.fill(cv.sd_ellipse(ix, iy - .33, .33, .20), '#c3cb5a', soft=.10)
    cv.fill(cv.sd_ellipse(ix, iy + .40, .47, .34), '#4d5318', soft=.10)
    cv.fill(cv.sd_ellipse(ix + .02, iy + .10, .27, .37), '#262d0a')
    cv.fill(cv.sd_ellipse(ix - .19, .22, .150, .165), '#ffffff')
    cv.fill(cv.sd_ellipse(ix + .25, -.29, .070, .070), '#ffffff')
    cv.pop_clip()
    cv.stroke(eye, INK, width=.07)
    lid = P([(.90, .10), (.64, .48), (.28, .73), (-.10, .74), (-.46, .55), (-.70, .15), (-.82, -.28)])
    cv.stroke_curve(lid, INK, w0=.13, w1=.13, taper=.45, samples=40)
    cv.stroke_curve(lid[1:5], INK, w0=.20, w1=.20, taper=.5, samples=30)
    return cv.render()


def twig(name, pts, r, col, bone, segs=6, samples=7):
    V, F, UV = _tube_mesh(pts, r, segs=segs, samples=samples, round_cap=.7)[:3]
    p = _wrap_part(name, V, F, UV, Skin(ROOT, gradient(col, axis=(0, 0, -1), lo=-.115, hi=-.015)), bone=bone)
    p.line = .55                                                               # 细根细线，不然一团黑
    return p


def roots(m):
    m.bone('leg.L', None, (.088, -.012, .185), (.080, -.024, .03), both=True)
    for k, s in (('L', 1), ('R', -1)):
        T = lambda q: [(s * x, y, z) for x, y, z in q]
        b = 'leg.' + k
        m.add(twig('stem.' + k, T([(.090, -.006, .205), (.090, -.010, .150), (.086, -.016, .100), (.080, -.022, .060)]), [.0130, .0110, .0082, .0098], ROOTHI, b, segs=5, samples=6))
        for i, (pts, r) in enumerate((
                ([(.078, -.022, .070), (.056, -.046, .036), (.047, -.064, .007)], [.0070, .0058, .0042]),
                ([(.080, -.024, .068), (.080, -.062, .036), (.075, -.090, .007)], [.0072, .0060, .0042]),
                ([(.083, -.022, .070), (.108, -.044, .038), (.121, -.056, .007)], [.0070, .0058, .0042]),
                ([(.080, -.016, .066), (.092, .020, .032), (.100, .040, .007)], [.0068, .0054, .0038]),
                ([(.088, -.014, .112), (.112, -.018, .098), (.128, -.022, .084), (.134, -.024, .066)], [.0058, .0047, .0040, .0031]),
                ([(.084, -.016, .104), (.060, -.020, .088), (.044, -.024, .064)], [.0054, .0043, .0031]))):
            m.add(twig(f'toe{i}.{k}', T(pts), r, ROOTHI, b, segs=4, samples=4))


# 叶子自己的平面：y 顺着叶脉、从根到尖慢慢往后往外弯，x+ 是下缘。轮廓、齿轮、指针都是从原画近的那片叶子上一个点一个点量过来的
class Lean:
    """叶子平面再往后（和往外）斜过去一段：越到尖斜得越多。正面看几乎不变，侧面看从眉头一直扫到后脑勺上头"""
    def __init__(self, M, d):
        self.M, self.d = M, np.array(d, float)
        self.x, self.y, self.z, self.at, self.L = M.x, M.y, M.z, M.at, M.L

    def __call__(self, Q):
        Q = np.asarray(Q, float); t = np.clip(Q[:, 1] / self.L, 0, 1.1)
        return self.M(Q) + (t ** 1.1)[:, None] * self.d


WING = Lean(sweep(at=(.106, -.160, .940), axis=(.69, .45, .556), face=(.50, -.86, -.02), L=.47, deg=26, cup=.8), (.020, .100, -.004))
UP = [(-.008, -.030), (-.013, .004), (-.031, .030), (-.059, .061), (-.081, .105), (-.095, .165), (-.090, .227), (-.071, .283), (-.044, .343), (-.022, .402), (-.004, .458)]
LOW = [(.006, -.030), (.012, -.006), (.028, .016), (.053, .040), (.093, .078), (.127, .125), (.143, .177), (.143, .237), (.127, .301), (.094, .359), (.050, .410), (-.004, .458)]
HUB, GR, GH = (.013, .163), .092, .055                                          # 齿轮：中心、外圈、里圈
SHAFT = [(.001, -.004), (.006, .080), (.013, .163), (.010, .270), (.009, .352)]
YW = lambda y: smoothstep(.13, .29, y)


def leaf_paint(M, ref, back='#7fb54c'):
    up, lw = curve(UP, 60), curve(LOW, 60)

    def f(ctx, col):
        q = xy_of(ctx.uv, ref); X, Y = q[:, 0], q[:, 1]
        on = (ctx.nrm @ M.z.astype(np.float32)) > 0                           # 朝正面的那一面
        C = lambda c, m, cur: mix(cur, c, np.clip(m, 0, 1)[:, None])
        aa = lambda d, s=.0016: aa_mask(np.asarray(d).astype(np.float32), s)
        L = lambda pts: line_d(q, pts)
        du, dl = L(up[::4])[0], L(lw[::4])[0]
        mid = np.interp(Y, [p[1] for p in SHAFT], [p[0] for p in SHAFT])
        # 正面：上半片亮、下半片深，上沿一道亮边、下沿一道暗边
        c = C(LEAFLO, smoothstep(-.004, .050, X - mid), np.repeat(rgb(LEAF)[None, :], len(X), 0).astype(np.float32))
        c = C(LEAFDK, aa(dl - .015) * smoothstep(.03, .10, Y) * .75, c)
        c = C(LEAFHI, aa(du - .0125) * (du < dl) * smoothstep(.01, .06, Y), c)
        for pts, w in (([(.010, .420), (.013, .385), (.010, .345)], .0026), ([(-.032, .326), (-.022, .305), (-.010, .276)], .0026), ([(-.070, .246), (-.062, .226), (-.040, .200)], .0024),
                       ([(.066, .366), (.056, .335), (.030, .300)], .0026), ([(.116, .316), (.108, .270), (.076, .226)], .0026), ([(.122, .196), (.112, .165), (.080, .128)], .0024),
                       ([(-.076, .130), (-.060, .110), (-.036, .100)], .0022)):
            d, t = L(pts); c = C(VEIN, aa(d - w * np.sin(np.pi * np.clip(t * .8 + .15, 0, 1))) * .9, c)
        # 齿轮和指针底下的描边、影子（齿轮和指针自己是凸起来的）
        g = np.hypot(X - HUB[0], Y - HUB[1]); a = np.arctan2(Y - HUB[1], X - HUB[0])
        k = np.abs(((a * 12 / (2 * math.pi)) % 1.) - .5)
        gd = g - np.where(k > .235, GR + .005, GR * .84 + .005)
        c = C(VEIN, aa(gd), c)
        inn = aa(g - GH + .002); c = C('#7db44c', inn, c); c = C('#6aa243', inn * smoothstep(-.02, .03, X - mid), c)
        c = C(VEIN, inn * aa(np.abs((X - HUB[0]) * .55 + (Y - HUB[1]) * .83) - .0020), c)
        d, t = L([(x, y) for x, y in SHAFT]); w = np.interp(Y, [-.03, .02, .142, .163, .184, .262, .276, .286, .352], [.021, .017, .0145, .0225, .0145, .0135, .023, .027, .009])
        c = C(LEAFDK, aa(np.hypot(X - .010 - mid, 0 * X) - w) * (Y < .345) * (X > mid) * .7, c)
        c = C('#2c5e3c', aa(np.abs(X - mid) - w) * (Y < .350), c)
        # 背面：只有叶脉
        b = C('#6ba044', smoothstep(-.02, .06, X - mid), np.repeat(rgb(back)[None, :], len(X), 0).astype(np.float32))
        b = C(LEAFDK, aa(dl - .011) * .6, b); b = C('#a9d066', aa(du - .009) * (du < dl) * .8, b)
        for y0, sx, dx, dy in ((.05, 1, .075, .055), (.13, 1, .118, .070), (.22, 1, .110, .070), (.31, 1, .066, .050), (.06, -1, .060, .055), (.15, -1, .082, .070), (.24, -1, .066, .065), (.33, -1, .036, .045)):
            m0 = float(np.interp(y0, [p[1] for p in SHAFT], [p[0] for p in SHAFT])); d, t = L([(m0, y0), (m0 + sx * dx * .55, y0 + dy * .42), (m0 + sx * dx, y0 + dy)])
            b = C(VEIN, aa(d - .0030 * (1 - .75 * t)) * .85, b)
        b = C(VEIN, aa(np.abs(X - mid) - np.interp(Y, [0, .44], [.0062, .0018])) * (Y < .44), b)
        return np.where(on[:, None], c, b).astype(np.float32)
    return f


def lift_on(part, M, xy, thick=.008):
    """叶子的面片是平的、叶面的算法是弯的：量一量这几个点上真正的叶面比算出来的高多少（没压着叶子的算 0）"""
    V = np.asarray(part.v, float); T = np.array([[f[0], f[k], f[k + 1]] for f in part.f for k in range(1, len(f) - 1)])
    A, E1, E2 = V[T[:, 0]], V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]
    q0 = np.c_[xy, np.zeros(len(xy))]
    n = unit(np.cross(M(q0 + (1e-3, 0, 0)) - M(q0), M(q0 + (0, 1e-3, 0)) - M(q0))); O = M(q0); out = np.zeros(len(xy))
    for i in range(len(xy)):
        h = np.cross(n[i], E2); a = np.einsum('ij,ij->i', E1, h); front = a < -1e-12
        s = O[i] - A; u = np.einsum('ij,ij->i', s, h) / np.where(front, a, 1); w = np.cross(s, E1)
        v = w @ n[i] / np.where(front, a, 1); t = np.einsum('ij,ij->i', E2, w) / np.where(front, a, 1)
        ok = front & (u > -1e-4) & (v > -1e-4) & (u + v < 1 + 1e-4) & (np.abs(t) < .05)
        if ok.any():
            out[i] = t[ok].max() - thick
    return out


def wings(m):
    """大叶子翅膀：根在额头两侧，往上往外、再往后扫过头顶；齿轮和指针是正面凸起来的零件，背面只有叶脉"""
    M = WING
    at = lambda x, y, z=0.: M(np.array([[x, y, z]]))[0]
    m.bone('wing.L', 'head', at(0, -.01), at(.010, .21), both=True)
    m.bone('wing.tipL', 'wing.L', at(.010, .21), at(-.002, .45))
    m.bone('wing.tipR', 'wing.R', mirror(at(.010, .21)), mirror(at(-.002, .45)))
    ts = np.r_[0, np.linspace(.07, .93, 15), .972, 1.]
    leaf = blade('wing.L', UP, LOW, M, Skin(LEAF), thick=.016, rim=.10, ts=ts, bone='wing.L', dense=2.0)
    leaf.skin = Skin(LEAF, leaf_paint(M, leaf.ref))
    s = YW(xy_of(np.asarray(leaf.uv), leaf.ref)[:, 1])
    leaf.w = {'wing.L': (1 - s).astype(np.float32), 'wing.tipL': s.astype(np.float32)}
    add_lr(m, leaf)

    # 齿轮：12 个齿的薄片，外圈立起来一点、里圈贴着叶面
    T, V, F = 12, [], []
    out = [((i + d) / T, k) for i in range(T) for d, k in ((-.22, 1.), (.22, 1.), (.29, .84), (.71, .84))]
    pol = lambda a, r, z: (HUB[0] + r * math.cos(2 * math.pi * a), HUB[1] + r * math.sin(2 * math.pi * a), z)
    n = len(out)
    V += [pol(a, GR * k, .0128) for a, k in out] + [pol(a, GR * k + .0025, -.0015) for a, k in out] + [pol(a, GH, .0092) for a, k in out[::2]]
    for i in range(n):
        j = (i + 1) % n; p, q = 2 * n + i // 2, 2 * n + (j // 2)
        F += [[i, n + j, j], [i, n + i, n + j]]
        F += [[p, j, i]] + ([[p, q, j]] if p != q else [])
    Q = np.array(V); dz = lift_on(leaf, M, Q[:, :2]); Q[:, 2] += dz; W = M(Q); F = clean(W, F)
    F = [f if np.dot(np.cross(W[f[1]] - W[f[0]], W[f[2]] - W[f[0]]), M.z) > 0 or max(f) >= n and min(f) < n and all(i < 2 * n for i in f) else f[::-1] for f in F]
    g = Part('gear.L', W, F, skin=Skin(GEAR, lambda ctx, col: mix(col, rgb(GEARLO), smoothstep(-.03, .07, (ctx.uv[:, 0] - .5) - (ctx.uv[:, 1] - .5) * .4)[:, None] * .9)), bone='wing.L',
             uv=np.stack([Q[:, 0] - HUB[0] + .5, Q[:, 1] - HUB[1] + .5], 1), dense=.6)
    up = lambda q: unit(np.cross(M(q + (1e-3, 0, 0)) - M(q), M(q + (0, 1e-3, 0)) - M(q)))
    N, rad = up(Q), unit(W - W[:n].mean(0)); low = (np.arange(len(Q)) >= n) & (np.arange(len(Q)) < 2 * n)
    g.n = unit(N + rad * np.where(low, .9, .12)[:, None]); g.line = 0.                                           # 齿轮薄，描边会从背后漏出黑渣：边上的深色画在叶子上
    s = YW(Q[:, 1]); g.w = {'wing.L': (1 - s).astype(np.float32), 'wing.tipL': s.astype(np.float32)}
    add_lr(m, g)

    # 眉头 → 叶柄 → 轴 → 箭头：从头到尾一根，中间一道棱，上半边亮、下半边暗
    ys = np.array([-.004, .045, .100, .142, .152, .163, .174, .184, .225, .262, .272, .281, .305, .330])
    hw = np.array([.0118, .0108, .0098, .0092, .0150, .0172, .0150, .0088, .0080, .0076, .0150, .0205, .0150, .0085])
    hz = np.interp(ys, [0, .06, .10, .2, .26, .33], [.0150, .0175, .0195, .0195, .0150, .0125])
    cx = curve(SHAFT, 200); X = np.interp(ys, cx[:, 1], cx[:, 0])
    dz = lift_on(leaf, M, np.stack([X, ys], 1)) * smoothstep(.04, .10, ys); hz = hz + dz
    R = []
    for (p, up, w, h) in (((.0410, -.2370, .8735), (-.72, .10, .70), .0095, .009), ((.0560, -.2235, .8925), (-.74, -.05, .68), .0130, .013), ((.0785, -.1965, .9155), (-.70, -.20, .68), .0135, .013)):
        p, up = np.array(p), unit(np.array(up)); out_ = unit(np.array([p[0], p[1], .06])); up = unit(up - out_ * (up @ out_))
        R.append([p + up * w, p + out_ * h, p - up * w, p - out_ * .010])
    for y, x, w, h in zip(ys, X, hw, hz):
        R.append(M(np.array([[x - w, y, h - .0065], [x, y, h], [x + w, y, h - .0065], [x, y, h - .013]])))
    R = np.array(R)
    S = len(R); uv = np.stack(np.meshgrid(np.linspace(0, 1, S), np.array([0, .25, .5, .75, 1.]), indexing='ij'), 2)[:, :4]
    lit = lambda ctx, col: mix(col, rgb(HANDLO), (1 - aa_mask(((ctx.uv[:, 1] - .25) * .1).astype(np.float32), .002))[:, None])
    h = loft('hand.L', R, Skin(HAND, lit), ends=(np.array((.0365, -.2400, .8655)), at(.010, .354, .0085)), uv=uv, seam=3, bone='wing.L', sharp=30, dense=.8)
    h.n = None
    y = np.r_[np.repeat(np.r_[-.12, -.09, -.05, ys], 5), -.13, .354]
    a = smoothstep(-.075, -.004, y); b = YW(y)
    h.w = {'head': (1 - a).astype(np.float32), 'wing.L': (a * (1 - b)).astype(np.float32), 'wing.tipL': (a * b).astype(np.float32)}
    h.line = (np.asarray(outline(h).line) * (1 - smoothstep(-.05, -.005, y))).astype(np.float32)
    add_lr(m, h)


def crest(m):
    """额头顶上两撮小嫩叶：贴着头顶往后长，尖上翘起来"""
    M = sweep(at=(.0435, -.2015, .929), axis=(.05, .80, .585), face=(.06, -.59, .81), L=.20, deg=30)
    up = [(-.006, -.012), (-.021, .035), (-.022, .085), (-.010, .135), (.006, .185)]
    lw = [(.008, -.012), (.026, .030), (.029, .075), (.020, .125), (.006, .185)]
    p = blade('crest.L', up, lw, M, Skin(LEAF), thick=.020, rim=.18, n=7, cap=True, bone='head', dense=1.4)
    ref = p.ref

    def f(ctx, col):
        q = xy_of(ctx.uv, ref); d, t = line_d(q, [(.001, 0), (.002, .07), (.005, .15)])
        col = mix(col, rgb(LEAFLO), smoothstep(-.002, .010, q[:, 0])[:, None])
        col = mix(col, rgb(LEAFHI), aa_mask((line_d(q, up)[0] - .0065).astype(np.float32), .002)[:, None])
        return mix(col, rgb(VEIN), aa_mask((d - .0024 * (1 - .6 * t)).astype(np.float32), .0016)[:, None])
    p.skin = Skin(LEAF, f)
    add_lr(m, outline(p))


def ring(m):
    """玻璃盖的箍：绕着头的后面一圈深绿，到前面从两只眼睛上头拱过去，收进叶柄里"""
    a = np.radians([-23, -31, -40, -50, -62, -76, -92, -108, -126, -144, -162, -180]); a = np.r_[a, -a[::-1][1:]]
    d = np.degrees(np.abs(a))
    z = np.interp(d, [23, 31, 40, 50, 62, 76, 92, 180], [.914, .922, .925, .920, .906, .890, .879, .876])
    k = np.interp(d, [23, 31, 50, 76, 100], [.16, .36, .62, .92, 1.])
    R = []
    for t, zz, q in zip(a, z, k):
        o = np.array([math.sin(t), -math.cos(t), 0]); row = []
        for dr, dz in ((-.012, -.027), (.013, -.025), (.0185, -.004), (.0185, .004), (.013, .024), (-.012, .028)):
            row.append(o * (rad_at(zz + dz * q) + dr * (.55 + .45 * q)) + (0, 0, zz + dz * q))
        R.append(row)
    R = np.array(R)

    def f(ctx, col):
        v = ctx.uv[:, 1]
        col = mix(col, rgb('#6db488'), aa_mask(((np.abs(v - .69) - .075) * .1).astype(np.float32), .0016)[:, None])
        return mix(col, rgb('#235b50'), aa_mask(((np.abs(v - .56) - .035) * .1).astype(np.float32), .0016)[:, None])
    p = outline(loft('ring', R, Skin('#4a8f70', f), ends=(R[0].mean(0), R[-1].mean(0)), seam=0, bone='head')); v = np.asarray(p.v)
    p.line = (p.line * smoothstep(30, 48, np.degrees(np.abs(np.arctan2(v[:, 0], -v[:, 1]))))).astype(np.float32)    # 收进叶柄的那一头不描
    m.add(p)


def moves(m):
    """飞 / 滑翔：两片叶子张开扇，根须往后拖；蹦着走时叶子跟着扇两下"""
    X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)

    def air(turn, u, flap):
        t = 2 * math.pi * u
        turn('root', loc=(0, 0, .20 + (.028 * math.cos(t) if flap else .014 * math.sin(t))))
        turn('body', (X, .16 + (.02 * math.sin(t - .5) if flap else 0)))
        turn('head', (X, -.12 - (.035 * math.sin(t - .9) if flap else .015 * math.sin(t))))
        lift = -.22 + .52 * math.sin(t) if flap else -.34 + .05 * math.sin(t)
        bend = .34 * math.sin(t - 1.0) if flap else -.06 + .05 * math.sin(t - .8)
        for s, k in ((1, 'L'), (-1, 'R')):
            turn('wing.' + k, (Z, s * (.10 + (.10 * math.cos(t) if flap else 0))), (Y, -s * lift))
            turn('wing.tip' + k, (Y, -s * bend))
            turn('leg.' + k, (X, .42 + .10 * math.sin(t - 1.1 + (0 if k == 'L' else .5))))

    def spread(cw):
        """叶子往下扇、往后收的时候会陷进头里：往下多少就往外、往前让开多少；往上抬有个限度，别碰到额头的嫩叶"""
        from mathutils import Quaternion, Vector
        for k, s in (('L', 1), ('R', -1)):
            for b, top in (('wing.' + k, True), ('wing.tip' + k, False)):
                back = cw.info._inv3[b].inverted()
                for f, rec in cw._data.get(b, {}).items():
                    ax, an = Quaternion(rec['q']).to_axis_angle()
                    an = (an + math.pi) % (2 * math.pi) - math.pi
                    r = back @ (Vector(ax) * math.degrees(an)); x, y, z = r.x, r.y * s, r.z * s
                    y = min(-18 + (y + 18) * .35 if y < -18 else y, 36)
                    if cw.name == 'faint':                              # 侧躺：挨着地的那片顺着头往上收，另一片也收下来
                        p = float(smoothstep(9, 22, f)); down = k == 'L'
                        x, y, z = 0., p * ((-36 if down else -30) if top else (-8 if down else 10)), p * (-4 if down else -8) * top
                    elif top:
                        z = (min(z, 0) + max(z, 0) * .12) - min(.95 * max(y, 0) * smoothstep(0, 12, y), 31)
                    else:
                        z = min(z, 0) + max(z, 0) * .2; y = y if y < 0 else y * .6
                    x = max(min(x, 16), -8)
                    rec['q'] = (1., 0., 0., 0.)
                    for a, v in ((X, x), (Y, y * s), (Z, z * s)):
                        add_turn(cw, b, f, a, float(v))

    def floor(cw):
        """脚尖别踩进地里：一帧一帧量最低点，低了就把整只抬上来（前后几帧匀开，不会一颤）"""
        fr = sorted(cw._data.get('root', {}))
        if cw.info.mesh_obj is None or not fr:
            return
        up = np.array([max(0., .0015 - z) for z in lows(cw, fr)])
        if up.max() <= 0:
            return
        n = len(fr); loop = cw.name in ('idle', 'walk', 'run')
        at = lambda a, i: a[i % (n - 1)] if loop and n > 1 else a[min(max(i, 0), n - 1)]
        w = np.array([max(at(up, i + d) for d in (-2, -1, 0, 1, 2)) for i in range(n)])
        w = np.array([sum(at(w, i + d) for d in (-1, 0, 1)) / 3 for i in range(n)]); w = np.maximum(w, up)
        for i, f in enumerate(fr):
            rec = cw._slot('root', f); v = cw.info.local_vec('root', (0, 0, float(w[i])))
            rec['l'] = tuple(float(a + b) for a, b in zip(rec['l'], v))

    def hook(cw):
        spread(cw)
        if cw.name in ('attack', 'walk', 'run', 'happy', 'cast', 'hit', 'faint'):
            floor(cw)
        if cw.name != 'happy':
            return
        for name, span, step, flap in (('fly', 30, 2, True), ('glide', 60, 6, False)):
            a = _ClipWriter(cw.info, name, span, loop=True)
            for f in range(1, span + 2, step):
                def turn(bone, *rots, loc=None, f=f):
                    a.set(f, bone, rot=[(ax, float(v)) for ax, v in rots] if rots else None, loc=loc)
                    a._exact_bones.add(bone)
                air(turn, (f - 1) / span, flap)
            a.commit()
    return clip_tweak(m, hook)


def lows(cw, frames):
    """这几帧里整只最低到多少（按做好的网格量）"""
    import bpy
    from kit import anim as A
    info = cw.info; ad = info.arm.animation_data; prev = ad.use_nla if ad else True
    if ad:
        ad.action = None; ad.use_nla = False
    dg = bpy.context.evaluated_depsgraph_get(); out = []
    for f in frames:
        A._apply_frame_pose_live(info, cw, f); out.append(A._eval_mesh_min_z(info, dg))
    if ad:
        ad.use_nla = prev
    return out


def charts(p, cut=102.857, waist=.575):
    """玻璃身子自己摊平：上下两个半球、每个剪成前后两片，剪口都在斜后方和脖子上，脸和沙子正中没有接缝"""
    V, F = np.asarray(p.v, float), [list(f) for f in p.f]
    an = np.degrees((np.asarray(p.uv)[:, 1] * 2 * math.pi + 1.5 * math.pi) % (2 * math.pi) - math.pi)   # 前 0、+x 90
    z = V[:, 2]; r = np.hypot(V[:, 0], V[:, 1])
    a = np.array(PROF); s = np.r_[0, np.cumsum(np.hypot(*np.diff(a, axis=0).T))]
    arc = np.interp(z, a[:, 0], s); arc = np.where((r < 1e-6) & (z < .5), 0, arc)
    wrap = lambda d: (d + 180) % 360 - 180
    new, idx, G, U = {}, [], [], []
    for f in F:
        c = V[f].mean(0); back = abs(math.degrees(math.atan2(c[0], -c[1]))) > cut; up = c[2] > waist
        g = []
        for i in f:
            k = (i, back, up)
            if k not in new:
                new[k] = len(idx); idx.append(i)
                d = 0. if r[i] < 1e-6 else wrap(an[i] - 180) if back else an[i]
                U.append((math.radians(d) * r[i] + 3 * back, arc[i] + 5 * up))
            g.append(new[k])
        G.append(g)
    p.v, p.uv, p.f = V[idx], np.asarray(p.uv)[idx], G
    p.n = None if p.n is None else np.asarray(p.n)[idx]
    p._flat = np.array(U)
    return p


def outline(part, k=1.):
    """描边只留露在头外面的那些点：埋进玻璃里的不描，不然头上会浮出一道细线"""
    v = np.asarray(part.v); r = np.hypot(v[:, 0], v[:, 1]) - rad_at(v[:, 2])
    part.line = (k * smoothstep(.001, .010, np.where(v[:, 2] > 1.0, .02, r))).astype(np.float32)
    return part


def build():
    m = Mon('timesprout', gait='hop', energy=.85, ear_soft=.5, habit='look', attack_style='lunge')
    m.bone('body', None, (0, 0, .225), (0, 0, .575))
    m.bone('head', 'body', (0, 0, .575), (0, 0, 1.008))

    body = lathe_part('body', Skin(GLASS, glass_paint, shade=.12), PROF, segs=28, n_rows=28, bone='body')
    charts(body)
    body.v, smooth = neck(body.v, body.uv[:, 1] * 2 * math.pi + math.pi / 2)
    z = body.v[:, 2]
    s = smoothstep(.535, .625, z)
    body.w = {'body': (1 - s).astype(np.float32), 'head': s.astype(np.float32)}
    body.dense = 1.5
    # 法线：朝下的那一圈别压得太暗（上半球底下是金沙，要亮）
    n = mesh_n(smooth, body.f)
    n[:, 2] = np.where((z > .59) & (z < .80), np.maximum(n[:, 2], -.15), n[:, 2])
    body.n = unit(n)
    m.add(body)

    # 底座：两层。上面一圈浅绿的窄沿，下面一圈直边的深绿
    def plate(ctx, col):
        zz = ctx.pos[:, 2]; q = np.hypot(ctx.pos[:, 0], ctx.pos[:, 1])
        aa = lambda d: aa_mask(np.asarray(d).astype(np.float32), .0016)[:, None]
        col = mix(col, rgb('#5f9c69'), smoothstep(.05, .20, -ctx.pos[:, 1] * .9 - np.abs(ctx.pos[:, 0]) * .2)[:, None] * .8)
        col = mix(col, rgb('#93cd74'), aa(.2415 - zz))
        return mix(col, rgb('#1f5449'), aa(np.abs(zz - .2405) - .0026))
    base = lathe_part('base', Skin('#4b8a69', plate), [(.180, 0), (.181, .196), (.187, .226), (.194, .2355), (.236, .2370), (.2425, .2330), (.2445, .2300), (.2520, .2270), (.2545, .2160), (.250, 0)],
                      segs=24, bone='body')
    base.n = mesh_n(base.v, base.f)                                            # 自己的法线：转角是一圈小斜面，描边不会裂开
    m.add(base)
    roots(m)
    ring(m)

    face(m, body, style='bead', at=(0, -.232, .842), size=(.129, .108), gap=.0965, iris='#8f9d2c', pupil='#1c2608', rim=INK,
         mouth=None, cheek=None, skin_col=GLASS, lid_col=GLASS)
    eyes_paint(m, painter=eye_img)
    wings(m)
    crest(m)
    return moves(m)
