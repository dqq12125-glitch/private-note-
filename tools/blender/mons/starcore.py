# 星核：深蓝星空底的胖五角星，五只角上套着铜箍、顶着白水晶簇（头顶是一颗水晶星），中间一圈水晶围着奶白发光的小脸，身侧一把上弦钥匙
from kit import *
from mons._mon33 import *
from mons._mon33 import _slerp

NAVY, DEEP, LIT = '#3a4590', '#262e6b', '#5767b4'
GOLD, GOLDHI, GOLDLO = '#c69242', '#eec976', '#835428'
INK, STAR = '#3a2a33', '#ffd97a'
EYE_DOWN = 1           # 眼睛贴图里往下是正的
CRY, CRYHI, CRYLO = '#e6e8f4', '#ffffff', '#a9a8cc'
AMB, AMBHI, AMBLO = '#f6dfae', '#fffdf0', '#d09a4a'
TINT = [('#efe4ee', '#ffffff', '#d3a9c6'), ('#e2f1ee', '#ffffff', '#98c9c4'), ('#e6e3f6', '#ffffff', '#a99fd6')]   # 白水晶带一点粉 / 薄荷 / 淡紫

C = np.array((0, 0, .505))


def d_of(deg):
    a = math.radians(deg)
    return np.array((math.cos(a), 0, math.sin(a)))


# 每只角：朝哪边、骨头、（里外两道铜箍离中心多远、多粗）。尺寸照原画量：上面那只往右歪 8 度，角越往外越细
ARMS = [('top', 82, 'body', (.300, .134), (.384, .102)), ('r', 16.5, 'arm.L', (.318, .117), (.400, .094)),
        ('br', -54, 'leg.L', (.340, .112), (.428, .083))]        # +X 这边写一份，另一边照翻
BOW = .024             # 铜箍前面往脸这边弯多少（原画里每道箍都是弧形的）
FR = np.array((0, -1., 0))


def band(m, name, deg, d, w, rad, bone, teeth, both):
    """套在角上的一道铜箍：一整圈（里面空的，省面），前面往脸这边弯；正面一块梯形的搭扣带两颗铆钉，teeth 给外侧那道加齿"""
    u = d_of(deg)
    v = np.cross(u, FR)
    at = C + u * d
    n = 10
    dirs = [v * math.cos(a) + FR * math.sin(a) for a in np.arange(n) * 2 * math.pi / n + math.pi / n]
    V, F = [], []
    for r, h in ((rad - .052, w / 2 - .002), (rad + .011, w / 2 - .003), (rad + .011, -w / 2 + .003), (rad - .030, -w / 2 - .002)):
        V += [at + o * r + u * (h - BOW * (o @ FR)) for o in dirs]
    for k in range(3):
        for i in range(n):
            j = (i + 1) % n
            F.append([k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i])
    V = np.array(V)
    if np.dot(np.cross(V[F[n][1]] - V[F[n][0]], V[F[n][2]] - V[F[n][0]]), V[F[n][0]] - at) < 0:
        F = [f[::-1] for f in F]
    kw = dict(hi=GOLDHI, lo=GOLDLO, bone=bone, sharp=30)
    for q in flat_mesh(name, V, F, GOLD, both=both, line=.6, **kw):
        m.add(q)

    def arc(a, da0, da1, r0, r1, h0, h1, k=3):               # 靠角尖那头宽 da0，靠脸那头宽 da1（梯形的缺口边）
        P_ = []
        for h, da in ((h0, da0), (h1, da1)):
            for b in np.linspace(a - da, a + da, k):
                o = v * math.cos(b) + FR * math.sin(b)
                P_ += [at + o * r + u * (h - BOW * (o @ FR)) for r in (r0, r1)]
        return np.array(P_)
    k_ = .118 / rad
    solids = [arc(math.pi / 2, .46 * k_, .30 * k_, rad - .01, rad + .017, w * .46, -w * .92)]
    for s in (-1, 1) if teeth else ():                          # 外侧那道：搭扣两边再各一个往脸这边的方齿
        solids.append(arc(math.pi / 2 + s * .86 * k_, .15 * k_, .13 * k_, rad - .012, rad + .013, w * .3, -w * .80, 2))
    for q in flat_part('clasp_' + name, solids, GOLD, both=both, line=.6, **kw):
        m.add(q)
    lights = []
    for s in (-1, 1):                                         # 铆钉
        a = math.pi / 2 + s * .22 * k_
        o = v * math.cos(a) + FR * math.sin(a)
        p = at + o * (rad + .013) - u * (BOW * (o @ FR) + w * .25)
        lights.append(np.array([p + o * .007] + [p - o * .003 + (u * math.cos(t) + v * math.sin(t)) * .0085 for t in np.arange(5) * 2 * math.pi / 5]))
    for q in flat_part('rivet_' + name, lights, '#fff0b4', hi='#fffbe2', lo='#7a4e26', light=(-.3, -.2, .9), up=.5, down=.2, bone=bone, both=both, line=0.):
        m.add(q)


def crystal(at, d, h, r, roll=0, sides=4):
    return prism_pts(at, d, h, r, sides=sides, roll=roll, tip=.38, taper=.0, bury=.02, jit=.05)


def tinted(m, name, shapes, bone, both=False, glow=.3):
    """一簇白水晶分给三种淡淡的颜色：一颗偏粉、一颗偏薄荷、一颗偏紫"""
    for k in range(3):
        if shapes[k::3]:
            c, hi, lo = TINT[k]
            for q in flat_part(f'{name[:-2] if both else name}{"abc"[k]}{".L" if both else ""}', shapes[k::3], c, hi=hi, lo=lo, light=(-.45, -.45, .72), up=.42, down=.02,
                               bone=bone, sharp=15, glow=glow, both=both):
                m.add(q)


def cluster(m, name, deg, end, bone, both, wide):
    """角尖上一把水晶：中间一颗最长，旁边的贴着它散开（wide = 散得多开：手上的张开，脚上的收拢）"""
    u = d_of(deg)
    v = np.cross(u, FR)
    base = C + u * end
    shapes = [crystal(base, u, .165, .031, 20, 5),
              crystal(base + v * .032, u + v * .36 * wide, .148, .025, 45), crystal(base - v * .032, u - v * .36 * wide, .140, .025, 10),
              crystal(base + v * .054, u + v * .80 * wide - FR * .1, .098, .021, 30), crystal(base - v * .052, u - v * .80 * wide - FR * .1, .104, .022, 60),
              crystal(base + FR * .046, u + FR * .50, .106, .026, 15), crystal(base - FR * .046, u - FR * .50, .106, .026, 75)]
    tinted(m, name, shapes, bone, both)


def top_star(m):
    """头顶一颗完整的五角水晶星，歪着 12 度，立在铜箍上面；旁边和后面几颗小水晶，不挡星星"""
    u = d_of(82)
    at = C + u * .507
    rays = [[], []]
    for i in range(5):
        a = math.pi / 2 - math.radians(12) + 2 * math.pi * i / 5
        d = np.array((math.cos(a), 0, math.sin(a)))
        s = np.cross(d, FR)
        dl, dr = d * math.cos(.628) + s * math.sin(.628), d * math.cos(.628) - s * math.sin(.628)
        for g, e in ((0, dl), (1, dr)):                       # 每个角左右两半各一个面，颜色不一样，星星的棱就看得清
            rays[g].append(np.array([at + d * .098, at + e * .050, at + FR * .036, at - FR * .036, at]))
    for g, (c, hi, lo) in enumerate((('#eceaf8', '#ffffff', '#b4acdc'), ('#e3f0f0', '#ffffff', '#c9a8cc'))):
        m.add(flat_part('topstar' + 'ab'[g], rays[g], c, hi=hi, lo=lo, light=(-.5, -.45, .72), up=.42, down=.08, bone='body', sharp=8, glow=.35))
    v = np.cross(u, FR)
    e = C + u * .396
    # (往右 v, 往前 FR, 往右倒, 往前倒, 长, 粗)
    side = [crystal(e + v * x + FR * y, u + v * a + FR * b, h, r, 33 * i)
            for i, (x, y, a, b, h, r) in enumerate([(-.020, .060, 0, .25, .062, .022), (.060, .020, .55, .1, .112, .024), (-.062, .012, -.42, .1, .110, .024),
                                                    (.074, -.010, 1.05, 0, .078, .018), (.022, -.050, .15, -.30, .110, .027), (-.036, -.050, -.30, -.25, .085, .024)])]
    tinted(m, 'topsides', side, 'body')


def gem(deg, r0, r1, w, y0, dep, half=0):
    """贴在身子正面的一颗长水晶：里头那端钝、三分之一处最宽、外头收成尖；正面一条平棱，左右各一个斜面，明暗分得清"""
    u = d_of(deg)
    v = np.cross(u, FR)
    rs = r0 + (r1 - r0) * .42
    q = lambda r, x, y: C + u * r + v * x + FR * y
    pts = []
    for s in (half,) if half else (-1, 1):                    # half = ±1：只要左半颗 / 右半颗（两半两种颜色）
        if half:
            pts += [q(r0, 0, y0 - .03), q(rs, 0, y0 - .03), q(r0 + .012, 0, y0 + dep * .8), q(rs, 0, y0 + dep)]
            pts += [q(r0, s * w * .62, y0 - .03), q(r0, s * w * .62, y0), q(rs, s * w, y0 - .03), q(rs, s * w, y0)]
            continue
        pts += [q(r0, s * w * .62, y0 - .03), q(r0, s * w * .62, y0), q(rs, s * w, y0 - .03), q(rs, s * w, y0),
                q(r0 + .012, s * w * .22, y0 + dep * .8), q(rs, s * w * .26, y0 + dep)]
    return np.array(pts + [q(r1, 0, y0 - .012)])


def halo_ring(m):
    """脸外面一圈水晶（照原画排）：上、左上、右上、左下、右下五颗大的，中间夹着小的，正下方一颗中等的；全是奶白透亮的，
    大的芯子里透一点金。棱边那圈细金线是垫在底下、大一丝的一片，不用黑描边。全都长在身子上，不会滑进身子里"""
    big = [(90, .236, .054), (20, .222, .050), (160, .222, .050), (-51, .220, .050), (231, .220, .050)]
    small = [(57, .196, .036), (123, .196, .036), (-5, .186, .031), (185, .186, .031), (-27, .198, .036), (207, .198, .036), (-90, .212, .042)]
    edge = []
    for L, y in ((big, .196), (small, .190)):
        for a, r, w in L:
            u, r1, w1 = d_of(a), r + .009, w + .0058
            v, rs = np.cross(u, FR), .096 + (r1 - .096) * .42
            edge.append(np.array([C + u * rr + v * x + FR * (y + dy) for rr, x, dy in
                                  ((.09, -w1 * .66, .002), (rs, -w1, .002), (r1, 0, -.010), (rs, w1, .002), (.09, w1 * .66, .002), (rs, 0, -.05))]))
    m.add(flat_part('ring_e', edge, '#b9874a', hi='#c99a5c', lo='#a5743c', bone='body', line=0., glow=.25))
    kw = dict(light=(-.80, -.42, .42), up=.62, down=-.2, bone='body', sharp=8, line=0.)
    m.add(flat_part('ring_a', [gem(a, .098, r, w, .196, .036, 1) for a, r, w in big], '#fff8ea', hi='#ffffff', lo='#f3dfbd', amt=(.9, .75), glow=.45, **kw))
    m.add(flat_part('ring_c', [gem(a, .098, r, w, .196, .036, -1) for a, r, w in big], '#fae3b4', hi='#fff1d0', lo='#efcd90', amt=(.8, .7), glow=.45, **kw))
    for k, (c, lo) in enumerate((('#fbf6fb', '#dcc6dc'), ('#f4faf8', '#c3dcd8'))):      # 白水晶：一颗偏粉一颗偏薄荷，都很淡
        m.add(flat_part('ring_b' + 'ab'[k], [gem(a, .098, r, w, .190, .027) for a, r, w in small[k::2]], c, hi='#ffffff', lo=lo, amt=(.9, .8), glow=.45, **kw))


# 星空（只写 +x 半边，左右对称；角度、离中心多远、大小）：花和铜箍之间空着的地方
STARS = [(63, .262, .032), (76, .286, .024), (46, .268, .030), (54, .315, .020), (32, .272, .026), (6, .262, .030), (-6, .300, .024),
         (-20, .262, .032), (-33, .285, .022), (-39, .248, .024), (-66, .262, .028), (-80, .240, .030), (-76, .285, .020)]
DOTS = [(70, .305), (57, .242), (40, .300), (88, .268), (38, .236), (14, .285), (-1, .236), (-13, .285), (-27, .235), (-46, .275), (-72, .225), (-86, .280),
        (24, .255), (50, .285)]
BSTARS = [(70, .240, .032), (48, .270, .026), (20, .225, .024), (2, .265, .032), (-28, .230, .030), (-50, .270, .026), (-72, .225, .032), (-88, .262, .022)]
BDOTS = [(82, .285), (58, .210), (34, .250), (12, .300), (-14, .235), (-40, .290), (-62, .200), (-80, .285)]


def sparkle():
    """四角小星星和细点：四个尖又细又长，中间一小点最亮。先在身上找到那一点，再贴着那里的面画，所以落在斜面上也不会拉长"""
    col, core = rgb('#ffd67c'), rgb('#fff6d8')

    def layer(ctx, cur):
        Q = ctx.pos * (1, 1, 1)
        Q[:, 0] = np.abs(Q[:, 0])
        n = ctx.nrm * np.where(ctx.pos[:, :1] < 0, (-1, 1, 1), (1, 1, 1))
        m_ = np.zeros(len(Q), np.float32)
        k_ = np.zeros(len(Q), np.float32)
        for lst, dl, fs in ((STARS, DOTS, -1), (BSTARS, BDOTS, 1)):
            side = np.where(n[:, 1] * fs > .25)[0]
            if not len(side):
                continue
            for it in list(lst) + [d + (0,) for d in dl]:
                a, r, size = math.radians(it[0]), it[1], it[2]
                x, z = r * math.cos(a), C[2] + r * math.sin(a)
                d = np.hypot(Q[side, 0] - x, Q[side, 2] - z)
                i = side[int(d.argmin())]
                if d.min() > .012:
                    continue
                e1 = unit(np.cross((0, 0, 1.), n[i]))
                e2 = np.cross(n[i], e1)
                D = Q[side] - Q[i]
                dx, dz = np.abs(D @ e1), np.abs(D @ e2)
                near = np.abs(D @ n[i]) < .03
                if size:
                    s = (np.maximum(dx, 1e-5) ** .56 + np.maximum(dz, 1e-5) ** .56) ** (1 / .56) - size
                    m_[side] = np.maximum(m_[side], aa_mask(s.astype(np.float32), .0012) * near)
                    k_[side] = np.maximum(k_[side], aa_mask((np.hypot(dx, dz) - size * .13).astype(np.float32), .002) * near)
                else:
                    m_[side] = np.maximum(m_[side], aa_mask((np.hypot(dx, dz) - .0052).astype(np.float32), .0015) * near)
        cur = cur * (1 - m_[:, None]) + col[None, :] * m_[:, None]
        return cur * (1 - k_[:, None]) + core[None, :] * k_[:, None]
    return layer


def up_light(ctx, cur):
    """朝上的边沿淡一点的蓝（原画里每只角上沿都有一道亮边）"""
    k = (smoothstep(.35, .95, ctx.nrm[:, 2]) * .75)[:, None]
    return cur * (1 - k) + rgb('#6f86d6') * k


def glow_ring(ctx, cur):
    """水晶花四周的身子被照亮：一圈奶黄的光，往外慢慢淡掉"""
    r = np.hypot(ctx.pos[:, 0], ctx.pos[:, 2] - C[2])
    k = (np.clip((.254 - r) / .070, 0, 1) ** 1.5 * smoothstep(.110, .185, r) * .80 * (ctx.nrm[:, 1] < -.2))[:, None]    # 花底下那一块还是蓝的，斜着看不会露出一大片奶黄
    warm = 1 - (1 - cur) * (1 - rgb('#ffd98a') * k)            # 像光打上去那样加亮，蓝和黄混了不发灰
    return warm * (1 - k * .55) + rgb('#ffefc4') * k * .55


def back_medal(cur_col=GOLD):
    """背面正中一个铜色的八角星盘（和正面的水晶圈对着，背面不画脸）"""
    def layer(ctx, cur):
        P_ = ctx.pos
        x, z = P_[:, 0], P_[:, 2] - C[2]
        r = np.hypot(x, z)
        a = np.arctan2(z, x)
        back = (P_[:, 1] > 0).astype(np.float32)
        ring = aa_mask((np.abs(r - .112) - .012).astype(np.float32), .002) * back
        rr = .032 + .06 * np.abs(np.cos(a * 4)) ** 6 + .02 * np.abs(np.cos(a * 2)) ** 30
        core = aa_mask((r - rr).astype(np.float32), .002) * back
        out = cur * (1 - ring[:, None]) + rgb(cur_col) * ring[:, None]
        out = out * (1 - core[:, None]) + rgb(STAR) * core[:, None]
        dot = aa_mask((r - .022).astype(np.float32), .002) * back
        return out * (1 - dot[:, None]) + rgb(GOLDLO) * dot[:, None]
    return layer


def key(m):
    at = np.array((.236, .0, .418))
    u = unit((1, 0, -.42))
    v = np.cross(u, FR)
    m.bone('prop.key', 'body', at, at + u * .12)
    m.add(rod('keystem', [at, at + u * .078], [.013, .011], Skin(GOLD, shade=.5), 'prop.key', segs=5, samples=2, round_cap=0))
    for s in (-1, 1):
        o = at + u * .088 + v * s * .0235
        ring = [o + (u * math.cos(t) + v * math.sin(t)) * .0185 for t in np.linspace(0, 2 * math.pi, 8)]
        m.add(rod('keyloop' + ('a' if s > 0 else 'b'), ring, .0090, Skin(GOLD, shade=.5), 'prop.key', segs=5, round_cap=0))


def build():
    m = Mon('starcore', gait='float', hover=.1, habit='look', energy=.8, heaviness=1.15, arms_wide=True, tex_size=512)
    m.bone('body', None, (0, 0, .27), tuple(C))
    m.bone('head', 'body', tuple(C), (0, 0, .65))
    for nm, deg, *_ in ARMS[1:]:
        u = d_of(deg)
        m.bone('arm.L' if nm == 'r' else 'leg.L', 'body', C + u * .15, C + u * .42, both=True)

    z = C[2]
    d = Clay(k=0)
    d.ell((0, -.182, z), (.116, .040, .116), bone='body', name='disc')
    mouth = [d.surface((x, -.18, z + h), (0, -1, 0))[0] for x, h in ((-.033, -.034), (-.017, -.047), (0, -.0505), (.017, -.047), (.033, -.034))]
    disc = m.add(d.build('disc', Skin('#fdf0d2', patch('#fffef6', c=(0, -.21, z + .04), r=(.075, .06, .070), soft=.04),
                                      patch('#f9e0ae', c=(0, -.20, z - .10), r=(.12, .1, .05), soft=.04),
                                      strokes(INK, [mouth], w=.0046), glow=.55, shade=.1),
                         tris=150, face=False, voxel=.008))
    c = Clay(k=.04)
    c.ell(tuple(C), (.248, .180, .248), bone='body', name='core')
    for nm, deg, bone, (d1, r1), (d2, r2) in ARMS:
        u = d_of(deg)
        pts = [C + u * .03, C + u * .20, C + u * d1, C + u * (d2 - .55 * r2)]     # 圆头只比外侧铜箍高一点点，剩下的全让水晶盖住
        tube = [(.192, .172), (.146, r1 + .014), (r1 - .014, r1 - .012), (r2 - .010, r2 - .009)]
        if bone == 'body':
            pts = [C + (0, 0, np.linalg.norm(q - C)) for q in pts]     # 先照正中间做（贴图左右共用一份），做完再歪过去
            c.tube(pts, r=tube, up=(0, -1, 0), bone='body', name=nm)
        else:
            c.tube(pts, r=tube, up=(0, -1, 0), bones=['body', 'body', bone, bone], both=True, name=nm + '.L')
    skin = Skin(NAVY,
                gradient(DEEP, axis=(0, 0, -1), lo=-.42, hi=-.18),
                up_light,
                patch(LIT, shape='front', c=(0, -.1, C[2]), r=(.26, .2, .26), depth=.14, soft=.05, alpha=.8),
                glow_ring, sparkle(), back_medal(), shade=.3)
    body = m.add(even(c, 'body', skin, tris=1180, face=False, voxel=.01))
    V = np.asarray(body.v, float)                             # 头顶那只角绕中心往右歪 8 度
    w = smoothstep(.10, .27, V[:, 2] - C[2]) * (np.abs(V[:, 0]) < .21)
    a = -math.radians(8) * w
    px, pz = V[:, 0] - C[0], V[:, 2] - C[2]
    V = np.c_[C[0] + px * np.cos(a) - pz * np.sin(a), V[:, 1], C[2] + px * np.sin(a) + pz * np.cos(a)]
    if body.n is not None:
        N = np.asarray(body.n, float)
        body.n = np.c_[N[:, 0] * np.cos(a) - N[:, 2] * np.sin(a), N[:, 1], N[:, 0] * np.sin(a) + N[:, 2] * np.cos(a)].astype(np.asarray(body.n).dtype)
    body.v = V.astype(np.asarray(body.v).dtype)

    halo_ring(m)
    face(m, disc, style='bead', at=(0, -.24, z + .014), size=(.052, .068), gap=.060, iris='#7fb0c4', pupil='#243b50', rim=INK,
         mouth=None, cheek=None, skin_col='#fdf2d8', bone='body')
    for q in m.parts:                                         # 笑眼：下面被圆圆的腮帮推上去一截（切掉的地方露出脸）
        if q.name in ('eye.L', 'eye.R') and q.img is not None:
            h, w = q.img.shape[:2]
            yy, xx = np.mgrid[0:h, 0:w]
            x_, y_ = (xx + .5) / w * 2 - 1, (yy + .5) / h * 2 - 1
            y_ = y_ if EYE_DOWN > 0 else -y_
            keep = np.clip((.42 + .34 * x_ ** 2 - y_) / .03, 0, 1)
            img = q.img.astype(float).copy()
            img[..., 3] = img[..., 3] * keep
            q.img = img.astype(q.img.dtype)
    sink_rim([q for q in m.parts if q.img is not None and q.img.shape[:2] != (8, 24)], .002)

    for nm, deg, bone, (d1, r1), (d2, r2) in ARMS:
        both = bone != 'body'
        tag = nm + ('.L' if both else '')
        band(m, 'band1' + tag, deg, d1, .038, r1, bone, 0, both)
        band(m, 'band2' + tag, deg, d2, .034, r2, bone, 1, both)
        if nm != 'top':
            cluster(m, 'cry' + tag, deg, d2 + .012, bone, both, 1.0 if nm == 'r' else .62)
    top_star(m)
    key(m)
    tex_dense(m, {'body': .9, 'disc': 1.4, 'key*': .35})
    return moves(m)


def moves(m):
    def air(lean, spin, flex, beats):
        def fn(p, u):
            t = 2 * math.pi * u
            p.lean(lean + 4 * math.sin(t), tuple(C))
            p('body', (Y, spin * math.sin(t)), (Z, 8 * math.sin(t + 1.2)))
            for k, s in (('L', 1), ('R', -1)):
                p('arm.' + k, (Y, -s * flex * math.sin(beats * t)), (Z, s * 6 * math.sin(t - 1)))
                p('leg.' + k, (Y, s * flex * .6 * math.sin(beats * t - 1.2)), (X, 14 + 6 * math.sin(t - 1.5)))
            p('prop.key', (unit((1, 0, -.42)), 360 * u))
        return fn

    def fix(cw):
        # 脸长在身子上：头那根骨头不单独动，点头改成整个身子轻轻歪一点（原来转 29 度的只借 3 成，最多约 8 度）
        hd = cw._data.pop('head', None)
        if hd:
            for f, r in hd.items():
                b_ = cw._slot('body', f)
                q = _slerp(np.array((1., 0, 0, 0)), np.array(r['q'], float), .28)
                w, x, y, z = b_['q']
                W, X_, Y_, Z_ = q
                b_['q'] = (w * W - x * X_ - y * Y_ - z * Z_, w * X_ + x * W + y * Z_ - z * Y_, w * Y_ - x * Z_ + y * W + z * X_,
                           w * Z_ + x * Y_ - y * X_ + z * W)
        k = {'attack': .55, 'faint': .6, 'cast': .8}.get(cw.name)     # 上弦钥匙这边的手少往下甩一点，不扫到钥匙
        if k:
            for r in cw._data.get('arm.L', {}).values():
                r['q'] = tuple(float(x) for x in _slerp(np.array((1., 0, 0, 0)), np.array(r['q'], float), k))
        if cw.name in ('idle', 'walk', 'run'):
            turns = {'idle': 1, 'walk': 1, 'run': 2}[cw.name]
            ax = tuple(unit((1, 0, -.42)))
            for f in range(1, cw.span + 2):
                P(cw, f)('prop.key', (ax, 360 * turns * (f - 1) / cw.span))

    return clips(m, {
        'fly': (36, True, 12, air(16, 12, 14, 1), lambda u: .14 + .035 * math.sin(2 * math.pi * u)),
        'glide': (60, True, 8, air(9, 7, 5, 1), lambda u: .14 + .02 * math.sin(2 * math.pi * u)),
    }, fix=fix)
