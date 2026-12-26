# 莲花猫：云上趴着的紫豹，头顶一圈圈开的莲花、额心紫水晶；三条长尾翘在身后，一条绕着云边垂下来
from kit import *
from kit.anim import _ClipWriter
from kit.base import catmull
from kit.face import VectorCanvas
from kit.parts import _tube_mesh, _wrap_part
from mons._mon30 import sheet, split_dense

FUR, DARK, MILK, INK = '#b9a0e0', '#7a5cac', '#d8eeff', '#372653'
PINK, TEAL, TEAL_D = '#f2a6e6', '#7fd6d6', '#3f8ea4'
STRIPE, LILAC, CREASE = '#e3a2e4', '#c9b1ea', '#8f76c8'

# 云：一圈大圆瓣 + 上面几个矮包（x, y, z, 半径）
_t = np.linspace(0, 2*np.pi, 721)
_s = np.concatenate([[0], np.cumsum(np.hypot(.275*np.diff(np.sin(_t)), .425*np.diff(np.cos(_t))))])
_a = np.interp((np.arange(10)+.28)/10*_s[-1], _s, _t)              # 沿椭圆边等距，瓣和瓣之间的沟才一样深
LOBES = [(.275*np.sin(a), .425*np.cos(a), .142+.014*np.cos(i*2.2), .142+.020*np.sin(i*2.7+.8)) for i, a in enumerate(_a)]
BUMPS = [(-.205, -.06, .205, .108), (.215, .02, .205, .104), (.02, .40, .205, .112)]
CORE = (0, 0, .178)


def cloud_paint(ctx, cur):
    """白顶、淡紫边，瓣和瓣挤在一起的沟里是紫的"""
    P = ctx.pos
    d = np.stack([(np.linalg.norm((P-np.array(b[:3]))/np.array((1, 1, .80)), axis=1)-b[3]) for b in LOBES+BUMPS], 1)
    d.sort(axis=1)
    gap = d[:, 1]-d[:, 0]
    side = smoothstep(.86, .25, ctx.nrm[:, 2])
    low = smoothstep(.17, .02, P[:, 2])
    cur = mix(cur, LILAC, side[:, None])
    cur = mix(cur, '#a98ddb', (low*.7)[:, None])
    rim = (1-smoothstep(.0, .042, gap))*smoothstep(.97, .60, ctx.nrm[:, 2])
    cur = mix(cur, CREASE, (rim*.85)[:, None])
    glow = smoothstep(.10, .0, np.hypot(P[:, 0]+.20, (P[:, 1]+.26)*.7))*smoothstep(.2, .7, ctx.nrm[:, 2])
    return mix(cur, '#ffffff', (glow*.8)[:, None]).astype(np.float32)


def riding(cw):
    if cw.name in ('idle', 'walk', 'run'):
        for f in range(1, cw.span+2):
            add_turn(cw, 'head', f, (0, 0, 1), -16)
    if cw.name in ('walk', 'run'):
        # 往前飘：身子只低头几度，整朵云抬高一点，前沿不擦地
        fast = cw.name == 'run'
        for f in range(1, cw.span+2):
            t = 2*np.pi*(f-1)/cw.span
            cw.set(f, 'root', loc=(0, 0, (.158 if fast else .125)+(.022 if fast else .016)*np.sin(t)))
            cw.set(f, 'body', rot=[((1, 0, 0), np.radians((6. if fast else 3.)+1.6*np.sin(t-.7))),
                                   ((0, 1, 0), np.radians(1.6*np.sin(t)*(1 if cw.loop else 0)))])
    if cw.name != 'happy':
        return
    air = _ClipWriter(cw.info, 'fly', 33, loop=True)
    for f in range(1, 35):
        t = 2*np.pi*(f-1)/33
        air.set(f, 'root', loc=(0, 0, .175+.039*np.sin(t)))
        air.set(f, 'body', rot=[((1, 0, 0), .052*np.cos(t))])
        air.set(f, 'head', rot=[((1, 0, 0), -.08*np.cos(t-.4))])
        for j in range(3):
            air.set(f, 'tail'+str(j+1), rot=[((0, 0, 1), .164*np.sin(t-.7*j)),
                                              ((1, 0, 0), .10*np.cos(t-.7*j))])
    air.commit()
    # 滑翔：云不动，身子微微起伏，三条尾巴拖在后面慢慢摆
    soar = _ClipWriter(cw.info, 'glide', 48, loop=True)
    for f in range(1, 50):
        t = 2*np.pi*(f-1)/48
        soar.set(f, 'root', loc=(0, 0, .175+.014*np.sin(t)))
        soar.set(f, 'head', rot=[((1, 0, 0), -.03+.02*np.sin(t-.8))])
        for j in range(3):
            soar.set(f, 'tail'+str(j+1), rot=[((1, 0, 0), -.20+.04*np.sin(t-.9*j)), ((0, 0, 1), .07*np.sin(t-.9*j))])
    soar.commit()
    # 让人上背：从飘着的高度落到地上，云被压扁、猫跟着沉下去，低一下头；约 0.8 秒，停在最低处
    down = _ClipWriter(cw.info, 'kneel', 24, loop=False)
    for f in range(1, 26):
        q = min(1., (f-1)/22.)
        q = q*q*(3-2*q)
        down.set(f, 'root', loc=(0, 0, .09*(1-q)))
        down.set(f, 'body', loc=(0, 0, -.062*q))
        down.set(f, 'prop.cloud', loc=(0, 0, .062*q), scale=(1+.05*q, 1-.235*q, 1+.05*q))
        down.set(f, 'head', rot=[((1, 0, 0), .16*q)])
    down.commit()


def two_tone(ctx, cur):
    """尾巴的粉色带子顺着长度走，慢慢拧半圈；根上暗一点"""
    u, v = ctx.uv.T
    a = np.cos(2*np.pi*(v-.10-.38*u))
    k = aa_mask((.12-a)*.03, .0022)*smoothstep(.10, .26, u)
    e = aa_mask((abs(a-.12)-.10)*.03, .0022)*smoothstep(.10, .26, u)
    cur = mix(cur, '#9a80cd', ((1-smoothstep(.0, .32, u))*.45)[:, None])
    cur = mix(cur, STRIPE, k[:, None])
    return mix(cur, '#9d7fce', (e*.55)[:, None]).astype(np.float32)


def tail(m, name, pts, r, bone, samples=20, tuft=None):
    """一条圆尾巴：先把折线放匀再扫，弯的地方不起棱；tuft 给方向就在末端分三绺毛"""
    P = catmull(np.asarray(pts, float), 60)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])/1.
    for _ in range(14):
        P[1:-1] = (P[:-2]+2*P[1:-1]+P[2:])/4
    g = np.linspace(0, s[-1], 14)
    C = np.array([np.interp(g, s, P[:, i]) for i in range(3)]).T
    R = np.interp(np.linspace(0, 1, 14), np.linspace(0, 1, len(r)), r)
    m.add(_wrap_part(name, *_tube_mesh(C, R, segs=7, samples=samples, round_cap=0), Skin(FUR, two_tone), bone=bone, line=.76))
    if tuft is None:
        return
    # 笔头一样的毛尖：三绺都从尾巴末端整个粗细长出来，朝同一边弯，长短错开
    end, d = C[-1], unit(C[-1]-C[-3])
    for i, (side, L, bend) in enumerate(tuft):
        side, bend = np.asarray(side, float), np.asarray(bend, float)
        q = [end-d*.075+side*.1, end-d*.010+side*.65, end+d*L*.52+side*1.05+bend*.34, end+d*L+side*1.1+bend]
        m.add(_wrap_part(f'{name}t{i}', *_tube_mesh(q, [.022, .031, .022, .001], segs=4, samples=5, round_cap=0),
                         Skin(FUR, tip(STRIPE, start=.42 if i != 1 else .62, soft=.16)),
                         bone=bone, line=.7))


def streamers(m, cloud):
    # 尾巴分在三个不同的平面，中间留出透空
    paths = [
        [(-.02, .311, .414), (-.150, .474, .455), (-.220, .535, .550), (-.222, .500, .680),
         (-.180, .420, .770), (-.190, .440, .860), (-.255, .530, .880), (-.300, .600, .825), (-.310, .625, .755)],
        [(0, .32, .42), (-.012, .500, .520), (.030, .525, .670), (.070, .430, .800),
         (.070, .385, .910), (.035, .450, .985), (.005, .545, .985)],
        [(.032, .298, .425), (.155, .432, .515), (.222, .500, .590), (.255, .470, .665),
         (.290, .400, .700), (.318, .350, .765), (.300, .350, .835)]]
    for j, pts in enumerate(paths):
        bone = 'tail'+str(j+1)
        m.bone(bone, 'body', pts[0], pts[1])
        r = [.036, .039, .041, .041, .038, .031, .020, .004] if j != 1 else [.036, .040, .042, .042, .038, .030, .018]
        tail(m, 'plume'+str(j), pts, r, bone, tuft=None if j != 1 else
             [((0, .0, .017), .085, (0, .015, -.030)), ((.004, 0, .0), .130, (0, .0, -.065)), ((0, -.004, -.017), .080, (0, -.01, -.052))])
    # 最下方的长尾：贴着云面绕到前面，再从云沿垂下来，末端分三绺
    rows = [(-.045, .285, .410), (-.170, .372, .362)]
    for x, y in ((-.275, .335), (-.335, .215), (-.345, .080), (-.335, -.050), (-.310, -.165)):
        p = None
        while p is None:                                            # 打空了（两瓣之间）就往里挪一点
            p, _ = cloud.surface((x, y, .12), (0, 0, 1)); x, y = x*.97, y*.97
        rows.append((float(p[0]), float(p[1]), float(p[2])+.026))
    for h, out in ((.215, .034), (.160, .034)):
        p, n = cloud.surface((-.13, -.14, h), (-.60, -.80, 0))
        rows.append(tuple(np.asarray(p, float)+np.array((-.60, -.80, 0))*out))
    tail(m, 'drape', rows, [.036, .042, .045, .046, .046, .047, .046, .038, .022], 'body', samples=22,
         tuft=[((-.012, .008, .003), .085, (.010, .0, .014)), ((0, 0, .0), .128, (.040, -.016, .020)), ((.013, -.010, .003), .092, (.066, -.022, .036))])


def lotus(m):
    """莲花座：里圈五片几乎竖着，中圈七片外斜 40 度，外圈八片外斜 70 度，每片都背着花心，里外一样的颜色"""
    O = np.array((0, -.322, .866))
    lean = np.array((0, -.10, 1.)); lean /= np.linalg.norm(lean)
    e1 = np.array((1., 0, 0)); e2 = np.cross(lean, e1)
    half = [(0, -.012), (.022, .012), (.038, .048), (.030, .088), (0, 1., 1)]

    def paint(ctx, cur):
        u, v = ctx.uv[:, 0], ctx.uv[:, 1]-.2
        x, y = u, v/.128
        cur = mix(TEAL_D, TEAL, smoothstep(-.08, .34, y)[:, None])
        cur = mix(cur, PINK, (smoothstep(.44, .86, y+.6*abs(x)/.04*.12))[:, None])
        cur = mix(cur, '#fbe2fb', (aa_mask(np.hypot((x+.013)/.0045, (y-.60)/.16)*.004-.004, .0012)*.75)[:, None])     # 一道亮边
        w = np.interp(y, [-.1, .1, .37, .69, 1.], [.012, .022, .038, .030, .0])
        edge = aa_mask((w-abs(x))-.0042, .0014)
        return mix(cur, TEAL_D, (edge*.85)[:, None]).astype(np.float32)

    k = 0
    for n, tilt, L, size, r0, dz, curl, ph in ((5, 9, .134, 1., .012, .004, 10, 0.), (7, 40, .130, 1.02, .026, .0, -8, .5), (8, 71, .118, 1., .034, -.008, -26, .5)):
        for i in range(n):
            a = 2*np.pi*(i+ph)/n
            rad = np.sin(a)*e1+np.cos(a)*(-e2 if e2[1] > 0 else e2)
            side = np.cross(lean, rad)
            def at(u, v, h, rad=rad, side=side):
                P = O+rad*r0+lean*dz
                t0 = np.radians(tilt); q = v/L
                # 顺着长度积分出一条弯脊
                steps = np.linspace(0, v, 7); mid = (steps[1:]+steps[:-1])/2
                ang = t0+np.radians(curl)*mid/L
                P = P+rad*np.sum(np.sin(ang))*(v/6)+lean*np.sum(np.cos(ang))*(v/6)
                b = t0+np.radians(curl)*q
                out = rad*np.cos(b)-lean*np.sin(b)
                return P+side*u*size*1.22+out*(h-7.*u*u)
            poly = smooth_poly([(x, L if y == 1. else y*L/.128, *c) for x, y, *c in half], sym=True, step=1)
            p = sheet('petal%d' % k, poly, at, Skin(TEAL, paint, shade=.5), 'head', inner=[(0, .040), (0, .085)],
                      thick=.018, line=.45, uv=lambda u, v, L=L: (u, v*.128/L+.2))
            m.add(p); k += 1


def jewel(m, body):
    """额心的紫水晶：六边长菱形，中间一块平面、一圈斜面，每个面一种紫"""
    p, n = surface_at(body, (0, 0, .778), (0, -1, 0))
    p, n = np.asarray(p, float), unit(np.asarray(n, float)*(1, 1, .6))
    up = unit(np.array((0, 0, 1.))-n*n[2]); sx = np.cross(up, n)
    ring = np.array([(0, .058), (.031, .024), (.031, -.024), (0, -.058), (-.031, -.024), (-.031, .024)])
    P = lambda q, h: p+sx*q[0]+up*q[1]+n*h
    cols = ['#b77cff', '#7a34d2', '#5c22ad', '#6a2ac0', '#a765f6', '#d9a8ff', '#c48cff']
    V, F, U, N = [], [], [], []
    def face_(pts, i):
        b = len(V)
        g = unit(np.cross(pts[1]-pts[0], pts[2]-pts[0])); g = g if g@n > 0 else -g
        order = list(range(len(pts)))
        if np.cross(pts[1]-pts[0], pts[2]-pts[0])@n < 0: order = order[::-1]
        for k in order: V.append(pts[k]); U.append(((i+.5)/8, .5)); N.append(g)
        F.extend([[b, b+k, b+k+1] for k in range(1, len(pts)-1)])
    for i in range(6):
        a, b = ring[i], ring[(i+1) % 6]
        face_([P(a, -.006), P(b, -.006), P(b*.52, .020), P(a*.52, .020)], i)
    face_([P(q*.52, .020) for q in ring], 6)
    def paint(ctx, cur):
        i = np.clip((ctx.uv[:, 0]*8).astype(int), 0, 6)
        cur = np.array([rgb(c) for c in cols])[i]
        d = ctx.pos-p
        x, y = d@sx, d@up
        k = aa_mask(np.hypot((x+.007)/1., (y-.014)/1.9)-.0062, .0014)
        return mix(cur, '#fff6ff', k[:, None]).astype(np.float32)
    q = Part('gem', np.array(V), F, Skin('#8a3fe0', paint, shade=0., glow=.35), bone='head', n=np.array(N), uv=np.array(U), line=.5)
    q.loose = True
    m.add(q)


def cat_eye(side, size):
    """半垂着眼皮的琥珀杏仁眼：内眼角低、外眼角高，上沿一条粗墨睫毛往外甩出去，眼下一弯浅蓝"""
    cv = VectorCanvas(size, size, aa=9)
    f = lambda P: smooth_poly([(p[0]*side, *p[1:]) for p in P])
    rim = [(-.95, -.66, 1), (-.80, .02), (-.50, .50), (-.05, .72), (.42, .66), (.98, .74, 1), (.80, .26), (.68, -.18), (.44, -.58),
           (.04, -.80), (-.44, -.80)]
    eye = [(-.76, -.56, 1), (-.64, -.06), (-.40, .30), (-.02, .46), (.36, .41), (.60, .22, 1), (.57, -.10), (.38, -.42), (.04, -.63), (-.38, -.66)]
    low = [(-.86, -.80), (-.40, -.95), (.10, -.94), (.54, -.72), (.80, -.26), (.74, .0), (.40, -.30), (-.2, -.5)]
    cv.fill(cv.sd_polygon(f(low)), MILK)
    cv.fill(cv.sd_polygon(f(rim)), INK)
    e = cv.sd_polygon(f(eye))
    cv.fill_gradient(e, '#ffd774', '#a9583c', p0=(0, -.62), p1=(0, .34))
    cv.push_clip(e)
    cv.fill(cv.sd_ellipse(.0, .04, .29, .42), '#3a2250')
    cv.fill(cv.sd_ellipse(.0, .44, .62, .20), '#5d3450', alpha=.55, soft=.08)
    cv.fill(cv.sd_ellipse(-.20, .14, .135, .165), '#ffffff')
    cv.fill(cv.sd_ellipse(.24, -.32, .065, .08), '#fff4d8')
    cv.pop_clip()
    return cv.render()


def build():
    m = Mon('mindra', gait='float', hover=.09, tail_wag=.23, energy=.74, habit='ear_flick', tex_size=640)
    m.bone('body', None, (0, .18, .23), (0, -.202, .416))
    m.bone('head', 'body', (0, -.25, .555), (0, -.334, .873))
    m.bone('prop.cloud', 'body', (0, 0, -.004), (0, 0, .20))
    cloud = Clay(k=.014)
    cloud.ell(CORE, (.285, .455, .104), bone='prop.cloud', name='core')
    for i, (x, y, z, r) in enumerate(LOBES+BUMPS):
        cloud.ell((x, y, z), (r, r, r*.80), bone='prop.cloud', name=f'lobe{i}')
    c = Clay(k=.029)
    c.tube([(0, .238, .431), (0, .08, .435), (0, -.145, .437)],
           r=[.139, .132, .144], bone='body', name='torso')
    c.ell((0, -.198, .505), (.160, .165, .19), bone='body', name='bib')
    # 头：额头宽、颊上三绺尖毛、口鼻分成左右两瓣，下巴单独一块
    c.ell((0, -.300, .730), (.168, .149, .150), bone='head', name='head')
    c.ell((.072, -.338, .672), (.098, .092, .072), bone='head', both=True, k=.03, name='jowl.L')
    c.ell((0, -.420, .672), (.040, .060, .058), bone='head', name='bridge', k=.03)
    c.ell((.036, -.446, .622), (.044, .054, .037), bone='head', both=True, k=.010, name='lip.L')
    c.ell((0, -.420, .590), (.052, .052, .031), bone='head', name='chin', k=.018)
    for i, (z, L, dz) in enumerate([(.716, .196, -.022), (.676, .214, -.036), (.634, .192, -.040)]):
        lock(c, [(.100, -.318, z), (.150, -.322, z+dz*.4), (L, -.326, z+dz)],
             .034, tip=.003, both=True, bone='head', name=f'cheek{i}.L')
    # 后腿：圆圆的大腿往外鼓，后脚往前伸、前端露出脚掌
    c.ell((.112, .205, .400), (.092, .126, .117), both=True, bone='body', name='leg.L', k=.022, crease=.12)
    c.ell((.150, .105, .318), (.060, .140, .046), both=True, bone='body', name='hind.L', k=.016)
    c.ell((.160, -.018, .318), (.056, .058, .043), both=True, bone='body', name='foot.L', k=.018)
    c.tube([(.114, -.155, .456), (.147, -.203, .335), (.116, -.291, .326), (.075, -.425, .306)],
           r=[.062, .058, .043, .041], bone='body', both=True, name='wrist.L')
    c.ell((.077, -.439, .309), (.058, .075, .049), bone='body', both=True, name='paw.L')
    chest = [c.prim_id(n) for n in ('bib', 'torso', 'chin')]
    zig = [(0, .318, 1), (.020, .372), (.040, .340, 1), (.056, .398), (.080, .372, 1), (.088, .436), (.112, .424, 1), (.104, .500),
           (.092, .585), (0, .610)]
    fur = [[(.036, -.362, .505), (.030, -.366, .462), (.016, -.364, .425)], [(.070, -.345, .470), (.062, -.350, .430)]]
    skin = Skin(FUR, gradient('#8971bd', axis=(0, 0, -1), lo=-.548, hi=-.233, alpha=.65),
                patch(MILK, shape='front', c=(0, 0, 0), poly=smooth_poly(zig, sym=True), prim=chest, depth=-.20),
                patch('#aac9ec', c=(0, -.36, .585), r=(.115, .09, .045), prim=[c.prim_id('bib')], alpha=.75),
                strokes('#a9c6e8', fur, w=.0050, depth=.06),
                patch(MILK, shape='front', c=(0, 0, 0), depth=-.36, prim=[c.prim_id(n) for n in ('chin', 'lip.L', 'lip.R', 'bridge', 'head', 'jowl.L', 'jowl.R')],
                      poly=smooth_poly([(0, .640), (.022, .655), (.050, .654), (.080, .632), (.084, .603), (.062, .580), (.050, .556), (0, .540)], sym=True)),
                # 肚子底下一条浅色、大腿前沿一道圆弧、后脚的趾缝
                patch('#cfe0f8', c=(0, .02, .305), r=(.22, .13, .048), prim=[c.prim_id('torso')], alpha=.9),
                strokes('#4d3478', [[(.20, .205-.096*np.cos(t), .400+.098*np.sin(t)) for t in (1.80, 1.35, .90, .45, .0, -.40)]],
                        w=.0046, dir=(-1, 0, 0), depth=.07, soft=.003),
                strokes(INK, [[(x, -.066, .340), (x+.003, -.078, .318), (x+.003, -.068, .292)] for x in (.140, .176)], w=.0044),
                strokes(INK, [[(x, -.504, .34), (x-.005, -.515, .315), (x-.004, -.501, .28)]
                             for x in (.064, .101)], w=.005))
    body = m.add(c.build('body', skin, tris=1262, voxel=.0085, face=(0, -.45, .66, .17), face_w=1.0))
    # 口鼻这一圈白的轮廓线收细（原画里口鼻和脸之间没有粗黑边）
    v = np.asarray(body.v)
    body.line = 1-.62*smoothstep(-.385, -.425, v[:, 1])*smoothstep(.555, .585, v[:, 2])*smoothstep(.70, .67, v[:, 2])
    face(m, body, style='bead', at=(0, -.45, .722), size=(.094, .080), gap=.075, mouth=None,
         cheek=None, skin_col=FUR, pupil=INK, iris='#d58674', rim=INK)
    eyes_paint(m, painter=cat_eye)
    m.add(face_draw(body, (0, -.492, .634), [
        ('fill', [(-.033, .032), (0, .029), (.033, .032), (.026, .014), (0, -.004), (-.026, .014)], INK),
        ('fill', [(-.027, .028), (0, .025), (.027, .028), (.020, .014), (0, .003), (-.020, .014)], '#a566ab'),
        ('oval', (0, .023, .018, .0045), '#d39ad2'),
        ('line', [(0, .0), (0, -.020)], .0062, INK),
        ('line', [(-.068, -.008), (-.045, -.030), (0, -.020), (.045, -.030), (.068, -.008)], .0070, INK),
        ('line', [(-.020, -.048), (0, -.053), (.020, -.048)], .0040, '#8fb0d6')], offset=.0082))
    ear = Puff([(-.046, -.015), (-.056, .058), (.016, .159, 1), (.064, .085), (.042, -.019)],
               at=(.126, -.277, .776), dir=(.453, 0, 1), face=(.25, -1, 0), thick=.069, rim=.012, cup=.22)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(.01, .144), both=True)
    m.add(ear.part('ear.L', Skin(FUR, ear.fill('#9a6fb0', [(-.036, .041), (.015, .13, 1), (.04, .049), (.01, .015)],
               sides='front'), ear.edge('#8f76bd', .008)), bone='ear.L', tris=70), both=True)
    jewel(m, body)
    m.add(cloud.build('cloud', Skin('#fffaff', cloud_paint, shade=.5), tris=730, face=False, line=.42))
    streamers(m, cloud)
    lotus(m)
    # 莲花底下的小花托：侧面、背面看花瓣有根
    seat = Clay(k=.012)
    seat.ell((0, -.322, .860), (.052, .050, .022), bone='head', name='cup')
    m.add(seat.build('cup', Skin(TEAL_D), tris=36, voxel=.008, face=False))
    tex_dense(m, {'cloud': .55, 'plume*': .62, 'drape*': .7, 'petal*': 1.1, 'ear*': .6, 'gem': 1.2, 'cup': .4})
    split_dense(m, 'body', lambda C, N: (C[:, 1] < -.25) & (N[:, 1] < .1), hi=1.25, lo=.78)
    return clip_tweak(m, riding)
