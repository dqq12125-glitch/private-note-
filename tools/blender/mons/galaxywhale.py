# 银河鲸：靛蓝大头、淡紫白的脸和肚皮、额头一颗紫晶、背上一簇水晶、胸口粉星，头外面套一道扁扁的淡紫光环（里圈白，正前方断开，两头圆圆地贴在脸颊上）；
# 四只鳍撑着身子，长长的身子往后拖，尾鳍一片朝上一片朝下。头顶中间一小块是平的，给人坐；光环比座位低很多
import math
from kit import *
from kit.parts import _wrap_part
from mons.crowlet import extra, deg, X, Y, Z
from mons.festivalwing import use_slim, neck_split, lift_root

BLUE, NAVY, INK, SHINE = '#3e4890', '#2b3173', '#1a1c49', '#7c8ac8'
PALE, SHADE, ROSE, RING = '#d6daec', '#a6aacb', '#d3a2e5', '#d6a0e8'
GEM, GEMHI, GEMLO = '#9550cf', '#dba6ff', '#552b96'
# 原画是从左前方 30° 看的：s 往右、z 往上（都按身高算），d 是离镜头的远近
YAW = math.radians(-30)
RT = np.array((math.cos(YAW), -math.sin(YAW), 0.)); DP = np.array((math.sin(YAW), math.cos(YAW), 0.)); CAM = -DP


def _q(s, z, d=0.):
    p = RT * (s - .5) + DP * d
    return (float(p[0]), float(p[1]), float(z))


# 脸上的白：下巴一整块 + 两只眼睛各自一块圆圆的白，中间的蓝尖一直下到鼻子
MASK = [(0, .44), (.13, .445), (.225, .49), (.268, .56), (.276, .62), (.250, .672), (.250, .75), (.226, .805), (.18, .842),
        (.140, .836), (.108, .795), (.094, .745), (.084, .688), (.042, .696), (0, .700)]
CHEEK = ((.42, .47, .52, .57, .62, .67, .72, .80, .90), (-.205, -.145, -.092, -.058, -.045, -.052, -.074, -.100, -.12))      # 侧面看，脸上浅色的边：下巴往前收，腮帮最靠后


def flippers(m):
    # 前鳍：薄薄一片，根宽、往下往后收成圆圆的尖；外面深蓝，里面淡色
    f = Puff([(.100, -.05), (.118, .04), (.104, .12), (.066, .195), (.010, .252), (-.046, .280), (-.072, .262), (-.076, .205),
              (-.082, .14), (-.100, .07), (-.108, -.05)], at=(.165, .040, .280), dir=(.44, .22, -1), face=(.95, -.06, .45), size=1.06,
             thick=.052, rim=.014, bend=-8)
    mid, tip = f.at(0, .13), f.at(-.03, .26)
    m.bone('wing.L', 'body', f.at(0, 0), mid, both=True)
    m.bone('wing.tipL', 'wing.L', mid, tip)
    m.bone('wing.tipR', 'wing.R', mirror(mid), mirror(tip))
    part = f.part('wing.L', Skin(BLUE, f.fill(PALE, [(.070, -.05), (.084, .04), (.072, .12), (.040, .185), (-.010, .234), (-.048, .246),
                                                     (-.058, .19), (-.062, .12), (-.078, .05), (-.086, -.05)], sides='back'),
                                 f.edge(NAVY, .010), f.line(SHINE, [(.076, .02), (.068, .11), (.036, .180), (-.008, .225)], .008, sides='front')),
                  bone='wing.L', tris=190)
    _, y, _ = f.local(part.v)
    s = smoothstep(.08, .18, y)
    part.w = {'wing.L': (1 - s).astype(np.float32), 'wing.tipL': s.astype(np.float32)}
    add_lr(m, part)
    # 后鳍：身子往一边弯，所以两边各放各的
    for k, at, dr, fc in (('L', (.225, .500, .245), (.58, .42, -.86), (.62, -.55, .45)),
                          ('R', (.000, .400, .215), (-.52, .10, -.72), (-.80, -.10, .55))):
        sx = 1 if k == 'L' else -1
        pts = [(.058, -.05), (.066, .03), (.052, .10), (.012, .165), (-.030, .190), (-.056, .176), (-.062, .12), (-.060, .05), (-.055, -.05)]
        h = Puff([(sx * a, b) for a, b in pts][::sx], at=at, dir=dr, face=fc, thick=.046, rim=.012, size=1.30 if sx > 0 else 1.27)
        m.bone('fin.' + k, 'body', h.at(0, 0), h.at(-.02 * sx, .18))
        m.add(h.part('fin.' + k, Skin(BLUE, h.fill(PALE, [(sx * a * .62 - sx * .004, b * .9) for a, b in pts][::sx], sides='back'), h.edge(NAVY, .009),
                                      h.line(SHINE, [(sx * .036, .03), (sx * .028, .09), (0, .145)], .008, sides='front')),
                     bone='fin.' + k, tris=130))


TAIL = [_q(.63, .325, .16), _q(.76, .325, .25), _q(.89, .325, .335), _q(.995, .355, .40), _q(1.095, .400, .44)]


def fluke(m):
    """尾鳍照原画的轮廓描：竖着的一片，一瓣朝右上、一瓣朝右下；整片朝后转，从侧面、背后看都在身子后面"""
    a = math.radians(-52)
    dv = np.array((math.cos(a), -math.sin(a), 0.)); fc = -np.array((math.sin(a), math.cos(a), 0.))
    k = float(dv @ RT); o = np.array(TAIL[-1])
    up = [(-.050, .030), (-.012, .056), (.020, .098), (.047, .155), (.082, .202), (.125, .236), (.165, .243), (.172, .220),
          (.152, .182), (.137, .130), (.122, .080), (.096, .044), (.062, .020)]
    dn = [(.092, .008), (.126, -.026), (.150, -.070), (.176, -.104), (.196, -.124), (.186, -.147), (.142, -.146), (.092, -.124),
          (.042, -.085), (.002, -.055), (-.050, -.030)]
    G = 1.13                                                      # 整片按原画再放大一点
    pts = [(x / k * 1.06 * G, z * 1.03 * G) for x, z in up + dn]
    f = Puff(pts[::-1], at=tuple(o), dir=(0, 0, 1), face=tuple(fc), thick=.062, rim=.013)
    L = lambda q, w, c: f.line(c, [(x / k * G, z * G) for x, z in q], w)
    m.add(f.part('fluke', Skin(BLUE, f.edge(NAVY, .012),
                               L([(.070, .080), (.095, .125), (.135, .165)], .006, NAVY), L([(.090, .060), (.115, .085), (.138, .110)], .006, NAVY),
                               L([(.085, -.030), (.115, -.062), (.145, -.080)], .006, NAVY), L([(.070, -.055), (.100, -.090), (.135, -.108)], .006, NAVY),
                               L([(.045, .110), (.085, .175), (.140, .220)], .008, SHINE), L([(.030, -.066), (.085, -.108), (.145, -.130)], .007, SHINE)),
                 bone='tail2', tris=300))


def ring(m, body):
    """淡紫光环：一条扁扁的带子（外圈淡紫、里圈白），后面高、前面低，从后脑勺绕到嘴两边；
    半径从脸颊到外圈是一条顺滑的弧，两头圆圆地贴在脸颊上。骨头放在脸颊那一头：动作里往上翘的时候，两头还贴着脸"""
    m.bone('prop.ring', 'head', (0, -.24, .62), (0, -.24, .72))
    TILT, A0 = .235, math.radians(33)
    cx, cy, z0 = 0., .02, .686
    high = lambda y: z0 + y * TILT
    q, n = on_surface(body, (0, cy, .630), (math.sin(A0), -math.cos(A0), 0))
    r0 = float(np.hypot(q[0], q[1] - cy)) - .026                  # 起头埋进皮里，斜着从脸颊上的粉色里长出来，看不到切口
    R = .492
    # 先密密地走一遍，再按长度均匀取点（带子才没有疙瘩）
    A = np.linspace(A0, 2 * math.pi - A0, 721)
    off = np.minimum(A, 2 * math.pi - A) - A0
    u = np.clip(off / math.radians(40), 0, 1)
    rr = r0 + (R - r0) * np.sin(u * math.pi / 2)
    P = np.stack([cx + rr * np.sin(A), cy - rr * np.cos(A) * .98, np.zeros(len(A))], 1)
    P[:, 2] = high(P[:, 1]) + .055 * P[:, 0]                      # 原画里光环还往一边歪一点
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    T = L[-1]
    d0 = np.array([0, .004, .012, .024, .045, .075, .11])
    g = np.r_[d0, np.linspace(.15, T - .15, 34), (T - d0)[::-1]]
    C = np.stack([np.interp(g, L, P[:, i]) for i in range(3)], 1)

    def frames(i):
        t = unit(C[min(i + 1, len(C) - 1)] - C[max(i - 1, 0)])
        d = min(g[i], T - g[i])
        flat = float(smoothstep(.03, .34, d))                             # 宽的方向：脸上是竖的（贴着脸），离开脸慢慢放平
        rad = np.array((C[i][0] - cx, C[i][1] - cy, 0.)); rad = unit(rad)
        w = unit(np.array((0, 0, 1.)) * (1 - flat) + (rad + (0, 0, rad[1] * TILT + .30)) * flat)
        w = unit(w - t * (w @ t)); n = np.cross(t, w)
        return t, w, n, d, flat

    def sweep(name, sec, col, ids, fade):
        V, F, UV, K = [], [], [], len(sec(0, 1.))
        for j, i in enumerate(ids):
            t, w, n, d, flat = frames(i)
            for k, (a, b) in enumerate(sec(d, flat)):
                V.append(C[i] + w * a + n * b); UV.append((j / (len(ids) - 1), k / K))
            if j:
                for k in range(K):
                    a0, b0 = (j - 1) * K + k, (j - 1) * K + (k + 1) % K
                    F.append([a0, b0, b0 + K, a0 + K])
        F += [list(range(K))[::-1], [(len(ids) - 1) * K + k for k in range(K)]]
        q = _wrap_part(name, np.array(V), F, UV, Skin(col), bone='prop.ring')
        q = m.add(strip_decal(q))
        e = np.minimum(np.linalg.norm(np.asarray(q.v, float) - C[0], axis=1), np.linalg.norm(np.asarray(q.v, float) - C[-1], axis=1))
        q.line = (.5 * smoothstep(.07, .17, e)).astype(np.float32)          # 贴着脸的那一头不描边，和脸上的粉色连成一条

    def outer(d, flat):
        r = .024
        cap = math.sqrt(max(0., 1 - (1 - min(1., d / r)) ** 2)) * .94 + .06       # 端头是半圆
        hw, ht = (r + .008 * flat) * cap, .0105 * (.5 + .5 * cap)
        return [(hw, 0), (hw * .62, ht), (-hw * .62, ht), (-hw, 0), (-hw * .62, -ht), (hw * .62, -ht)]

    def inner(d, flat):
        hw = .024 * float(smoothstep(.20, .42, d)) + .002
        c = -(.032 + hw - .010)
        return [(c + hw, .0045), (c - hw, .0030), (c - hw, -.0030), (c + hw, -.0045)]

    ids = list(range(len(g)))
    sweep('ring', outer, RING, ids, 0)
    sweep('ringin', inner, '#f4eefe', [i for i in ids if min(g[i], T - g[i]) > .18], 0)


def crystal(at, n, up, w, h, deep=.020, high=.020):
    """贴在额头上的长条六角宝石：上下两头尖，中间一块小台面，四周斜棱；一半埋在额头里"""
    n = unit(np.array(n, float)); u = unit(np.array(up, float) - n * (np.array(up, float) @ n)); x = np.cross(u, n)
    out = np.array([(0, .5), (.5, .23), (.5, -.23), (0, -.5), (-.5, -.23), (-.5, .23)])
    P = [np.array(at) + x * a * w * k + u * b * h * k2 + n * z
         for k, k2, z in ((1., 1., -deep), (1., 1., .004), (.52, .60, high)) for a, b in out]
    return np.array(P)


def gems(m, body):
    # 额头那颗：竖长的紫晶，平贴在额头上（比头顶低，不碍着坐）
    q, n = on_surface(body, (0, 0, .842), (0, -1, 0))
    m.add(flat_part('forehead', [crystal(q, n, (0, 0, 1), .100, .162, high=.024)], GEM, hi=GEMHI, lo=GEMLO, bone='head', sharp=20))
    # 背上的一簇：一颗大的，旁边五颗小的，都在头和尾巴中间，从前面斜着看全露出来。(s, d) 是原画里的位置，tip 是尖
    spec = [((.895, .32), (.945, .620, .30), .052), ((.825, .270), (.822, .600, .25), .029), ((.950, .345), (.992, .515, .32), .033),
            ((.830, .190), (.825, .545, .14), .027), ((.930, .235), (.935, .435, .175), .026), ((.880, .415), (.900, .540, .46), .034)]
    P = []
    for i, ((s, d), tp, rr) in enumerate(spec):
        x, y, _ = _q(s, 0, d)
        q, _ = on_surface(body, (x, y, .30), (0, 0, 1))
        q = np.array(q, float); v = np.array(_q(*tp)) - q
        P.append(prism_pts(q, v, float(np.linalg.norm(v)), rr, sides=5, tip=.40, bury=.035, seed=i + 2, jit=.08))
    m.add(flat_part('gems', P, '#b7a2e0', hi='#efe4ff', lo='#7660b4', bone='tail1', sharp=20))


def eye_img(side=1, size=128, **kw):
    """深色外框、里面一圈细白边，中间大黑眼珠，下半截透出灰蓝，两点高光"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=4)
    full = cv.sd_ellipse(0., 0., .90, .90)
    cv.fill(full, INK)
    cv.fill(cv.sd_ellipse(0., 0., .80, .82), '#ffffff')
    ball = cv.sd_ellipse(0., .02, .67, .72)
    cv.fill(ball, INK)
    cv.push_clip(ball)
    cv.fill(cv.sd_ellipse(0., -.36, .56, .40), '#5a66a8', soft=.05)
    cv.fill(cv.sd_ellipse(0., -.52, .42, .22), '#98a4dc', alpha=.85, soft=.06)
    cv.fill(cv.sd_ellipse(0., .10, .36, .40), INK)
    cv.pop_clip()
    cv.fill(cv.sd_ellipse(-.20, .34, .22, .24), '#ffffff')
    cv.fill(cv.sd_ellipse(.28, -.24, .11, .11), '#ffffff')
    return cv.render()


def under(prims):
    """肚皮底下那条淡色：顺着身子的中线，朝下的那一面，越往尾巴越窄"""
    P = Path([(0, .10, .325)] + TAIL)

    def f(ctx, col):
        t, cc, _, d = P.near(ctx.pos)
        down = (np.asarray(cc)[:, 2] - np.asarray(ctx.pos)[:, 2]) / np.maximum(np.asarray(d), 1e-4)
        lim = .80 + .16 * smoothstep(.45, .95, np.asarray(t))
        k = smoothstep(-.012, .012, down - lim) * (np.asarray(t) < .95)
        if ctx.prim is not None:
            k = k * np.isin(np.asarray(ctx.prim), prims)
        return mix(col, SHADE, k.astype(np.float32)[:, None])
    return f


def round_edge(layer, zs, ys):
    """正面投影的浅色块，侧面的边不要一刀直切：高度 zs 处最多画到前后 ys，连成一条弯弯的边"""
    def f(ctx, cur):
        out = layer(ctx, cur)
        k = 1 - smoothstep(-.005, .005, ctx.pos[:, 1] - np.interp(ctx.pos[:, 2], zs, ys).astype(np.float32))
        return mix(cur, out, np.asarray(k, np.float32)[:, None])
    return f


def build():
    m = Mon('galaxywhale', gait='swim', hover=.05, habit='look', energy=.74, heaviness=1.15, tail_wag=.45,
            wing_speed=.6, attack_style='lunge')
    m.bone('body', None, (0, .06, .16), (0, .01, .45))
    m.bone('head', 'body', (0, .01, .45), (0, .01, .93))
    m.bone('tail1', 'body', TAIL[0], TAIL[2])
    m.bone('tail2', 'tail1', TAIL[2], TAIL[4])
    c = Clay(k=.06)
    c.ell((0, .070, .325), (.188, .212, .205), bone='body', name='torso')
    c.ell((0, .030, .706), (.284, .284, .300), bone='head', name='head', k=.045)
    c.ell((0, -.070, .592), (.258, .200, .138), bone='head', name='chin', k=.04)
    c.tube([(0, .10, .325)] + TAIL, r=[.195, .195, .185, .140, .082, .036], bones=['body', 'body', 'tail1', 'tail2'], name='tail')
    # 头顶削平一小块：座位，肩膀还是圆的
    c.sdf(lambda P: (P[..., 2] - .986).astype(np.float32), ((-.5, -.55, 0), (.5, .7, 1.1)), op='int', k=.022, name='seat')
    front = [c.prim_id(n) for n in ('torso', 'tail')]
    hid = [c.prim_id(n) for n in ('head', 'chin')]
    belly = [c.prim_id('tail'), c.prim_id('torso')]
    skin = Skin(BLUE, gradient(NAVY, axis=(0, 0, -1), lo=-.55, hi=-.12, alpha=.7),
                # 肚皮：胸口一整块，底下一路淡到尾巴根
                under(belly),
                patch(PALE, shape='front', c=(0, 0, 0), prim=front, depth=-.02, edge_col=SHADE, edge_w=.012,
                      poly=smooth_poly([(0, .10), (.10, .115), (.148, .19), (.158, .30), (.146, .40), (.12, .50), (0, .52)], sym=True)),
                patch(SHADE, shape='front', c=(0, 0, 0), prim=front, depth=-.02,
                      poly=smooth_poly([(0, .405), (.07, .410), (.138, .435), (.120, .50), (0, .52)], sym=True)),
                round_edge(patch(PALE, shape='front', c=(0, 0, 0), prim=hid, depth=-.04, poly=smooth_poly(MASK, sym=True)), *CHEEK),
                round_edge(patch(SHADE, shape='front', c=(0, 0, 0), prim=hid, depth=-.04, alpha=.75,
                      poly=smooth_poly([(0, .40), (.14, .41), (.228, .475), (.262, .550), (.20, .505), (.10, .482), (0, .476)], sym=True)), *CHEEK),
                *[strokes(RING, [[(j * x, -.24, .639 + j * .009) for x in (.140, .160, .185, .205)]], w=.022, depth=.14, taper=False, prim=hid, both=False)
                  for j in (-1, 1)],
                star(ROSE, (0, -.14, .300), size=.104, prim=[c.prim_id('torso')], depth=.14),
                strokes(SHINE, [[(.10, -.16, .925), (.19, -.10, .905), (.25, -.03, .862)]], w=.014, depth=.14),
                shade=.10)
    body = m.add(c.build('body', skin, tris=1900, face=False))
    # 背上的十字星和小点：照原画的位置找到皮上那一点再画
    cross, dots = [], []
    for mir in (0, 1):
        def hitp(s, z):
            p, d = np.array(_q(s, z, .28)), CAM
            if mir:                                                        # 另一边也撒几颗
                mid = np.array(_q(s, z, .28)); d = np.array((-.75, .66, 0.))
                p = mid
            r = on_surface(body, tuple(p), tuple(d))[0]
            return None if r is None else np.array(r, float)
        for s, z, h in ((.740, .453, .014), (.818, .396, .019), (.932, .404, .011)):
            q = hitp(s, z)
            if q is not None:
                e = RT if not mir else np.array((-.66, -.75, 0.))
                cross += [[tuple(q - e * h), tuple(q), tuple(q + e * h)], [tuple(q - np.array((0, 0, 1.)) * h * 1.25), tuple(q), tuple(q + np.array((0, 0, 1.)) * h * 1.25)]]
        for s, z, rr in ((.733, .495, .006), (.785, .436, .006), (.892, .374, .007), (.958, .418, .005)):
            q = hitp(s, z)
            if q is not None:
                dots.append((*map(float, q), rr))
    body.skin.layers += [strokes(ROSE, cross, w=.0072, dir=tuple(CAM), depth=.05, both=False), spots(ROSE, dots, both=False)]
    face(m, body, style='bead', at=(0, -.30, .722), size=(.108, .134), gap=.155, tilt=-4, iris='#8d98d4',
         pupil=INK, rim=INK, skin_col=PALE, mouth=None, cheek=None)
    m.add(face_draw(body, (0, -.33, .577), [
        ('fill', [(-.066, .020), (-.036, .026), (0, .014), (.036, .026), (.066, .020), (.052, -.020), (.027, -.040),
                  (0, -.046), (-.027, -.040), (-.052, -.020)], '#7a3044'),
        ('fill', [(-.044, -.022), (-.018, -.006), (.018, -.004), (.044, -.016), (.024, -.038), (0, -.044), (-.024, -.038)], '#ee8f90'),
        ('line', [(-.108, .052), (-.098, .056), (-.090, .036), (-.066, .021), (-.036, .026), (0, .013), (.036, .026), (.066, .021), (.090, .036), (.098, .056), (.108, .052)],
         .0085, INK),
        ('line', [(-.066, .018), (-.044, -.028), (0, -.048), (.044, -.028), (.066, .018)], .0075, INK)],
        n=9, offset=.0035))
    neck_split(body, .42, .50)
    eyes_paint(m, painter=eye_img)
    flippers(m)
    fluke(m)
    gems(m, body)
    ring(m, body)
    tex_dense(m, {'body': 1.05, 'ring*': .2, 'gems': .5, 'fluke': .75, 'wing*': .7, 'fin*': .6})
    moves(m)
    return m


def moves(m):
    """游、飞、滑翔时身子往前趴、头反着抬回来（座位保持平）：头在最前、身子横着、尾巴在后面拖成一条线；蹲下：鳍往两边摊、肚皮着地"""
    def fix(cw):
        if cw.name in ('attack', 'cast', 'happy', 'hit', 'faint'):
            for f in range(1, cw.span + 2):
                cw.set(f, 'body', scale=1.)
        for f in range(1, cw.span + 2):
            # 光环贴着脸颊，不单独晃；只有放招仰头那一下，后面那段往上让一让，别碰到尾鳍
            up = 14 * math.sin(math.pi * (f - 1) / cw.span) if cw.name == 'cast' else 0
            cw.set(f, 'prop.ring', rot=[deg(X, up)] if up else [], loc=(0, 0, 0))
            if cw.name == 'cast':
                cw.set(f, 'tail1', rot=[deg(X, -up)])
        if cw.name in ('walk', 'run', 'hit', 'idle', 'cast'):
            lift_root(cw, ('wing.tipL', 'wing.tipR', 'fin.L', 'fin.R'), .012)

    def move(kind):
        lean = {'swim': 10, 'fly': 17, 'glide': 15}[kind]
        # 身子本来就是长长的往后拖，只往前趴一点；尾鳍绕着尾巴转平，像真鲸鱼那样上下拍
        t1, t2 = {'swim': (-7, -4), 'fly': (-12, -8), 'glide': (-11, -8)}[kind]
        ax = tuple(unit(np.array(TAIL[4]) - np.array(TAIL[2])))
        amp = {'swim': 1., 'fly': 1.3, 'glide': .3}[kind]

        def fn(turn, u):
            t = 2 * math.pi * u
            turn('root', loc=(0, 0, {'swim': .095, 'fly': .26, 'glide': .26}[kind]
                              + (.014 if kind == 'glide' else .030) * math.cos(t)))
            w = (1.5 if kind == 'glide' else 3.5) * math.sin(t)
            turn('body', deg(X, lean + w))
            turn('head', deg(X, -lean - w), loc=(0, -.02, .03))
            turn('prop.ring', deg(X, {'swim': 5, 'fly': 8, 'glide': 6}[kind]))
            turn('tail1', deg(X, t1 + 8 * amp * math.sin(t - .7)))
            turn('tail2', deg(ax, 62), deg(X, t2 + 13 * amp * math.sin(t - 1.6)))
            for s, k in ((1, 'L'), (-1, 'R')):
                if kind == 'swim':
                    turn('wing.' + k, deg(Y, -s * (26 + 20 * math.sin(t))), deg(X, 22 * math.cos(t)))
                    turn('wing.tip' + k, deg(Y, -s * 16 * math.sin(t - .9)))
                    turn('fin.' + k, deg(X, 24 + 16 * math.sin(t - 1.4)), deg(Y, -s * 12))
                else:
                    a = 34 * math.sin(t) if kind == 'fly' else 3 * math.sin(t)
                    turn('wing.' + k, deg(Y, -s * (60 + a)), deg(X, 14), scale=1.25)
                    turn('wing.tip' + k, deg(Y, -s * (20 * math.sin(t - .9) if kind == 'fly' else 3 * math.sin(t - .9))))
                    turn('fin.' + k, deg(X, 14), deg(Y, -s * (34 + a * .35)))
        return fn

    def kneel(turn, u):
        q = min(1., u / .92)
        q = q * q * (3 - 2 * q)
        turn('root', loc=(0, 0, -.108 * q))
        turn('prop.ring', deg(X, 3 * q))
        turn('tail1', deg(X, -2 * q))
        for s, k in ((1, 'L'), (-1, 'R')):
            turn('wing.' + k, deg(Y, -s * 58 * q), deg(X, -18 * q))
            turn('wing.tip' + k, deg(Y, -s * 16 * q))
            turn('fin.' + k, deg(Y, -s * 62 * q), deg(X, 10 * q))

    use_slim(m, {'idle': 4, 'walk': 3, 'run': 2, 'swim': 4, 'fly': 3, 'glide': 6, 'kneel': 3, 'attack': 3,
                 'cast': 3, 'happy': 3, 'hit': 3, 'faint': 3})
    return extra(m, {'swim': (36, True, move('swim')), 'fly': (30, True, move('fly')),
                     'glide': (48, True, move('glide')), 'kneel': (24, False, kneel)}, fix=fix)
