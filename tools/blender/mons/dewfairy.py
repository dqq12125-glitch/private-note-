# 露仙子：圆滚滚的青色小熊样子，浅色脸和肚皮、额头紫珠、肚子上的紫星，背上两对虹彩翅膀，左胁一簇水晶
import math
from kit import *
from mons.crowlet import aim, extra, deg, mir, X, Y, Z

BLUE, DEEP, PALE, INK = '#52c9df', '#36a3c6', '#e4fbfd', '#17566a'
LIME, PURPLE, LIL = '#b9f27c', '#c58fdc', '#eccbfa'
MASK = [(0, .135), (.17, .155), (.275, .25), (.295, .40), (.250, .505), (.262, .60), (.268, .72), (.222, .81),
        (.135, .842), (.065, .815), (0, .755, 1)]


def belly_shade(ctx, col):
    """肚皮最下面一弯淡淡的影子（只盖在浅色肚皮上）"""
    x, z = ctx.pos[:, 0], ctx.pos[:, 2]
    pale = 1 - smoothstep(.03, .12, np.linalg.norm(col - rgb(PALE)[None], axis=1))
    m = (1 - smoothstep(-.004, .004, z - (.205 + .55 * x * x))) * pale
    return mix(col, '#bfe3ec', m[:, None]).astype(np.float32)


def fair(p, thr=.965):
    """有几个点正好落在轮廓圈的折线上，法线会歪一点、被单独照亮成小白点：这些点改用网格自己的法线"""
    v = np.asarray(p.v, float)
    T = np.asarray(p.f, int).reshape(-1, 3)
    g = np.cross(v[T[:, 1]] - v[T[:, 0]], v[T[:, 2]] - v[T[:, 0]])
    acc = np.zeros_like(v)
    for k in range(3):
        np.add.at(acc, T[:, k], g)
    acc = unit(acc)
    bad = (acc * p.n).sum(1) < thr
    p.n = np.where(bad[:, None], acc, p.n)
    return p


def build():
    m = Mon('dewfairy', gait='float', hover=.07, energy=.9, habit='look', ear_soft=.5, attack_style='lunge')
    m.bone('body', None, (0, 0, .15), (0, 0, .50))
    m.bone('head', 'body', (0, 0, .50), (0, -.02, .97))
    m.bone('arm.L', 'body', (.360, -.075, .51), (.445, -.15, .29), both=True)
    m.bone('leg.L', None, (.17, -.04, .18), (.18, -.07, .0), both=True)
    c = Clay(k=.07)
    c.bean([(.075, 0, 0), (.155, .30, .275), (.33, .420, .380), (.52, .385, .350), (.70, .338, .308), (.83, .280, .256),
            (.915, .195, .18), (.976, 0, 0)], bones=['body', 'head'], name='torso')
    c.ell((.248, .0, .875), (.094, .068, .094), bone='head', both=True, k=.022, crease=.2, name='ear.L')
    c.ell((.18, -.085, .09), (.098, .125, .085), bone='leg.L', both=True, k=.045, name='foot.L')
    c.ell((0, .375, .23), (.078, .072, .068), bone='body', k=.02, crease=.3, name='tail')
    front = [c.prim_id('torso')]
    ears = [c.prim_id('ear.L'), c.prim_id('ear.R')]
    skin = Skin(BLUE, gradient(DEEP, axis=(0, 0, -1), lo=-.33, hi=-.08),
                patch(PALE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), prim=front, depth=-.02), belly_shade,
                spots(DEEP, [(.251, -.065, .882, .048)], stretch=(1, 2.2, 1), prim=ears),
                spots(PALE, [(.0, .34, .55, .045), (-.10, .345, .45, .028), (.10, .345, .45, .028),
                             (0, .375, .36, .02)], both=False),
                spots(LIME, [(.18, -.215, .045, .054)], stretch=(1.5, 1.6, .8)),
                strokes('#8ccfe0', [[(-.185, -.33, .505), (-.095, -.35, .474), (0, -.355, .464), (.095, -.35, .474),
                                     (.185, -.33, .505)]], w=.012, depth=.1, both=False),
                star(PURPLE, (0, -.37, .315), size=.118, edge_col=PURPLE, edge_w=.006, depth=.12),
                spots('#a8ecf6', [(-.16, -.17, .90, .024)], stretch=(1.6, 1.2, .7), both=False))
    body = m.add(c.build('body', skin, tris=2000, face=False))
    fair(body)
    # 脸整块都归 head：脖子那道弯线下面才开始往身子过渡，头怎么点，眼睛嘴巴都跟着脸皮走
    z = body.v[:, 2]
    both = body.w['body'] + body.w['head']
    h = smoothstep(.43, .555, z)
    body.w['head'], body.w['body'] = (both * h).astype(np.float32), (both * (1 - h)).astype(np.float32)
    face(m, body, style='bead', at=(0, -.30, .675), size=(.090, .116), gap=.150, iris='#2f7f98', pupil='#12414f',
         rim=INK, mouth=None, cheek=None, skin_col=PALE)
    m.add(face_draw(body, (0, -.33, .600), [
        ('oval', (0, .024, .034, .020), '#3f9fb8'),
        ('line', [(-.076, -.004), (-.053, -.029), (-.021, -.029), (0, -.006), (.021, -.029), (.053, -.029), (.076, -.004)],
         .0098, INK)], n=8))
    p, n = surface_at(body, (0, 0, .80), (0, -1, .12), lift=.012)
    m.add(sphere_gem(p))
    m.add(limb(body, [(.330, -.065, .51), (.415, -.125, .415), (.434, -.165, .305)], r=[.058, .070, .058], bone='arm.L',
               skin=Skin(BLUE, spots(LIME, [(.44, -.195, .262, .062)], both=True)), tris=130), both=True)
    # 左胁后面的水晶簇（在手臂后面、翅膀前面，扇翅膀时谁也碰不到谁）：紫的一大一小、青的一根，下面再两颗小紫的；根都落在身子表面上
    for i, (y, z, d, h, r, col, hi, lo) in enumerate([
            (.080, .585, (.82, .06, .58), .225, .076, PURPLE, LIL, '#8a57ae'),
            (.108, .465, (.90, .07, .36), .195, .076, '#55d4e8', '#c9fbff', '#2b92b5'),
            (.062, .350, (.96, .02, .10), .135, .054, PURPLE, LIL, '#8a57ae'),
            (.052, .248, (.92, .02, -.25), .110, .040, PURPLE, LIL, '#8a57ae'),
            (.040, .672, (.88, -.10, .36), .110, .034, PURPLE, LIL, '#8a57ae')]):
        at, _ = surface_at(body, (.05, y, z), (1, 0, 0), lift=-.012)
        m.add(flat_part(f'gem{i}', [prism_pts(tuple(at), d, h, r, sides=6, tip=.34, bury=.045 if h > .13 else .008, seed=i + 2)], col, hi=hi, lo=lo,
                        bone='head' if z > .555 else 'body', sharp=18))
    wings(m)
    tex_dense(m, {'wing*': .8, 'fin*': .7, 'arm*': .7, 'gem*': .6})
    open_hover(m)
    return m


def sphere_gem(p):
    c = Clay(k=0)
    c.ell(tuple(p), (.052, .038, .058), bone='head', name='pearl')
    return c.build('pearl', Skin(PURPLE, spots('#f6e2ff', [(p[0] - .018, p[1] - .035, p[2] + .022, .016)], both=False),
                                 gradient('#8f55ad', axis=(0, 0, -1), lo=-p[2] - .01, hi=-p[2] + .05)), tris=110,
                   face=False)


def wing_mesh(w, half, rows=13, inset=.22):
    """薄翅膀直接按剪影铺网格（不走体素）：一排排从根到尖，边是顺的、薄的，中间稍厚；返回点、面、法线"""
    P = w.poly
    y0, y1 = P[:, 1].min() + 1e-4, P[:, 1].max() - 1e-4
    ys = y0 + (y1 - y0) * (1 - np.cos(np.linspace(.02, 1, rows) * np.pi)) / 2
    ys[-1] = y1 - .0006
    V, N = [], []
    Q = np.vstack([P, P[:1]])
    for y in ys:
        xs = []
        for (ax, ay), (bx, by) in zip(Q[:-1], Q[1:]):
            if (ay <= y) != (by <= y):
                xs.append(ax + (bx - ax) * (y - ay) / (by - ay))
        l, r = min(xs), max(xs)
        d = (r - l) * inset
        t = min(half, (r - l) * .3)
        # 一排六个点：左边、前左、前右、右边、后右、后左
        for x, z, n in ((l, 0, (-1, 0, 0)), (l + d, t, (-.25, 0, 1)), (r - d, t, (.25, 0, 1)), (r, 0, (1, 0, 0)),
                        (r - d, -t, (.25, 0, -1)), (l + d, -t, (-.25, 0, -1))):
            end = -.8 if y == ys[0] else .8 if y == ys[-1] else 0.                      # 根和尖两头封口的那几个小面，法线朝外
            V.append(w.at(x, y, z)); N.append(w.M @ (np.array(n, float) + (0, end, 0)))
    F = []
    for i in range(rows - 1):
        a, b = i * 6, (i + 1) * 6
        for k in range(6):
            j = (k + 1) % 6
            F.append([a + k, b + k, b + j, a + j])
    F += [[0, 1, 5], [1, 2, 4], [1, 4, 5], [2, 3, 4]]
    e = (rows - 1) * 6
    F += [[e, e + 5, e + 1], [e + 1, e + 4, e + 2], [e + 1, e + 5, e + 4], [e + 2, e + 4, e + 3]]
    V = np.array(V)
    # 面一律朝外：和这一面的平均法线反了就翻过来
    N = unit(np.array(N))
    out = []
    for f in F:
        q = V[f]
        g = np.cross(q[1] - q[0], q[2] - q[0])
        out.append(f if g @ N[f].mean(0) >= 0 else f[::-1])
    return V, out, N


def wing_part(m, name, outline, at, tip_dir, bones, split, rows):
    w = Puff(outline, at=at, dir=tip_dir, face=(0, -1, 0), thick=.018, rim=.007, cup=.028)
    L = w.len
    veins = [w.line('#8fbccb', [(.004, .02), (x * .45, L * .42), (x, L * y)], .005)
             for x, y in ((-.045, .80), (.02, .90), (.085, .76), (.105, .50))]
    layers = [w.along('#cdbbf4', .0, .40), w.along('#bdf2ee', .32, .66), w.along('#e2ffc0', .66, .98)]
    V, F, N = wing_mesh(w, .009, rows)
    part = Part(name, V, F, Skin('#c6eef6', *layers, *veins, w.edge('#86b6cc', .010), shade=.45), bone=bones[0], n=N, line=.55)
    if len(bones) > 1:
        _, y, _ = w.local(part.v)
        f = smoothstep(split - .16, split + .16, np.asarray(y) / L)
        part.w = {bones[0]: (1 - f).astype(np.float32), bones[1]: f.astype(np.float32)}
    add_lr(m, part)
    return w


def wings(m):
    # x 正 = 翅膀下缘；根窄、上缘直、尖往上挑，下缘圆圆地鼓出去
    at, d = np.array((.175, .255, .59)), np.array((.80, .06, .60))
    up = [(-.012, -.02), (-.044, .12), (-.076, .28), (-.092, .44), (-.082, .58), (-.036, .695, 1), (.055, .635), (.128, .535),
          (.168, .40), (.156, .25), (.086, .08), (.016, -.02)]
    u = unit(d)
    L = .69
    m.bone('wing.L', 'body', at, at + u * L * .5, both=True)
    m.bone('wing.tipL', 'wing.L', at + u * L * .5, at + u * L)
    m.bone('wing.tipR', 'wing.R', mirror(at + u * L * .5), mirror(at + u * L))
    wing_part(m, 'wing.L', up, tuple(at), tuple(d), ['wing.L', 'wing.tipL'], .5, 14)
    low = [(-.012, -.015), (-.055, .09), (-.085, .22), (-.074, .335), (-.012, .405), (.058, .365), (.096, .25), (.080, .12),
           (.018, -.015)]
    a2, d2 = np.array((.20, .27, .44)), np.array((.90, .05, -.26))
    m.bone('fin.L', 'body', a2, a2 + unit(d2) * .40, both=True)
    wing_part(m, 'fin.L', low, tuple(a2), tuple(d2), ['fin.L'], 0, 10)


def damp(cw, bone, k):
    """把一根骨头的转动收小到几成"""
    from mathutils import Quaternion
    for rec in cw._data.get(bone, {}).values():
        q = Quaternion().slerp(Quaternion(rec['q']), k)
        rec['q'] = (float(q.w), float(q.x), float(q.y), float(q.z))


def open_hover(m):
    back = lambda v, fwd, bk: v * (bk if v > 0 else fwd)      # 小翅膀往前（碰得到水晶那边）只许一点点

    def fix(cw):
        if cw.name in ('walk', 'run', 'cast', 'happy', 'attack', 'idle'):
            damp(cw, 'head', .65)
        if cw.name == 'attack':                       # 胳膊往后收的时候别碰到小水晶
            damp(cw, 'arm.L', .6); damp(cw, 'arm.R', .6)
        fw = 1 if cw.name == 'happy' else 11
        for f in range(1, cw.span + 2):
            u = (f - 1) / cw.span
            beats = max(1, round(cw.span / 15))
            a = math.sin(2 * math.pi * beats * u) if cw.name != 'faint' else 0
            lag = math.sin(2 * math.pi * beats * u - .9) if cw.name != 'faint' else 0
            for s, k in ((1, 'L'), (-1, 'R')):
                if cw.name == 'faint':
                    q = min(1, max(0, (u - .2) / .5))
                    cw.set(f, 'wing.' + k, rot=[deg(Z, s * 62 * q)])
                    cw.set(f, 'wing.tip' + k, rot=[deg(Z, s * 10 * q)])
                    cw.set(f, 'fin.' + k, rot=[deg(Z, s * 60 * q)])
                else:
                    cw.set(f, 'wing.' + k, rot=[deg(Z, s * (5 + back(a, fw, 16)))])
                    cw.set(f, 'wing.tip' + k, rot=[deg(Z, s * 9 * lag)])
                    cw.set(f, 'fin.' + k, rot=[deg(Z, s * back(lag, 5, 16))])

    def clip(flap):
        def fn(turn, u):
            t = 2 * math.pi * u
            turn('root', loc=(0, 0, .17 + (.028 if flap else .02) * math.sin(t if not flap else t - 1.2)))
            turn('body', deg(X, 9 + 2 * math.sin(t)))
            for s, k in ((1, 'L'), (-1, 'R')):
                beat = math.sin(2 * t) if flap else .15 * math.sin(t)
                lag = math.sin(2 * t - .9) if flap else .15 * math.sin(t - .9)
                turn('wing.' + k, deg(Z, s * (6 + back(beat, 26, 40))), deg(Y, -s * (8 * beat if flap else 14)), scale=1.08)
                turn('wing.tip' + k, deg(Z, s * 20 * lag))
                turn('fin.' + k, deg(Z, s * back(lag, 6, 40)), deg(Y, -s * 5 * lag))
                turn('arm.' + k, deg(X, 7 + 4 * math.sin(t)), deg(Y, -s * 20))
                turn('leg.' + k, deg(X, 30 + 8 * math.sin(t + s)))
        return fn
    return extra(m, {'fly': (24, True, clip(True)), 'glide': (36, True, clip(False))}, fix=fix)
