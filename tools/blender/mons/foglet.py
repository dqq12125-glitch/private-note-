# 雾团团：圆顶的小幽灵，头顶一大团卷云，浅蓝的心形脸和肚皮，两道紫纹，身后一条细尾巴卷着一朵小云
from kit import *
from kit.anim import _ClipWriter

GREY, SHADE, PALE, LINE = '#adbac9', '#8b9ab0', '#d8eaf7', '#4a5a74'
CLOUD, CLOUD_B, CURL = '#eaf5fd', '#a8c3dc', '#5f7394'
PURPLE, PURPLE_D = '#8766c4', '#5c4490'
# 脸和肚皮连成一整块浅色（正面看的右半边）：顶上两个圆拱、中间一个小尖
FACE = [(0, .13), (.085, .145), (.15, .215), (.183, .34), (.188, .50), (.176, .605), (.135, .668),
        (.078, .685), (.028, .662), (0, .645)]


def flight(cw):
    # 低空飘：身子往前倾，手和尾巴拖在后面一摆一摆
    if cw.name != 'happy':
        return
    a = _ClipWriter(cw.info, 'fly', 30, loop=True)
    lean = math.radians(20)
    for f in range(1, 32):
        t = (f - 1) * 2 * np.pi / 30
        def turn(b, x=0, y=0, z=0):
            a.set(f, b, rot=[((1, 0, 0), np.radians(x)), ((0, 1, 0), np.radians(y)), ((0, 0, 1), np.radians(z))])
        a.set(f, 'root', loc=(0, .5 * math.sin(lean), .14 + .5 * (1 - math.cos(lean)) + .035 * np.sin(t)))
        turn('root', 20 + 2 * np.cos(t))
        turn('head', -2 * np.cos(t - .5))
        turn('tail1', -12 + 7 * np.sin(t - .8), 0, 10 * np.sin(t))
        turn('tail2', 9 * np.sin(t - 1.6), 0, 13 * np.sin(t - 1.2))
        for s, k in [(1, 'L'), (-1, 'R')]:
            turn('arm.' + k, 34 + 7 * np.sin(t - .6), -s * (16 + 8 * np.sin(t)), 0)
    a.commit()


def tidy(cw):
    """头和身子是一整块：点头的一部分交给身子，脸才不会折；手先往外张开再抬；倒下时压在脸上那只手往后放"""
    from mathutils import Quaternion
    one = Quaternion((1, 0, 0, 0))
    keep = .45 if cw.name == 'faint' else .62
    for rec in cw._data.get('head', {}).values():
        rec['q'] = tuple(one.slerp(Quaternion(rec['q']), keep))
    if cw.name in ('cast', 'happy', 'attack', 'hit'):
        for f, rec in cw._data.get('arm.L', {}).items():
            out = 14 * min(1, Quaternion(rec['q']).angle / .5)
            for s, k in ((1, 'L'), (-1, 'R')):
                add_turn(cw, 'arm.' + k, f, (0, 1, 0), -s * out)
    if cw.name == 'faint':
        for f in range(1, cw.span + 2):
            k = float(smoothstep(8, 22, np.array(float(f))))
            add_turn(cw, 'arm.R', f, (1, 0, 0), 34 * k)
            add_turn(cw, 'arm.R', f, (0, 1, 0), 10 * k)
            add_turn(cw, 'tail1', f, (1, 0, 0), 10 * k)


def head_skin(body, lo, hi):
    """脸那一段的皮全部跟着头走（眼睛、嘴是跟头的贴片，皮不跟就会被身子埋掉）"""
    t = smoothstep(lo, hi, body.v[:, 2]).astype(F32) * (body.w['body'] + body.w['head'] > .5)
    for b, w in body.w.items():
        body.w[b] = w * (1 - t)
    body.w['head'] = body.w['head'] + t


def cloud(name, puffs, curls, bone, tris, extra=None, k=.012, folds=()):
    """一团卷云：几颗圆球融在一起，每颗下半圈压一道浅蓝影子；curls 在某一颗的正中画一个蜗牛卷
    curls = [(哪一颗, 朝哪边, 半径占这颗的几成, 1 或 -1 往哪边卷)]；folds 是两朵之间的短折线"""
    c = Clay(k=k)
    for x, y, z, r in puffs:
        c.ell((x, y, z), (r, r * .94, r * .92), bone=bone)
    if extra:
        extra(c)
    sk = Skin(CLOUD, underside(.9, CLOUD_B, thresh=-.42, soft=.16, z_fade=0), fold_ao(.55, CLOUD_B, lo=.25, hi=.8))
    for i, d, frac, hand in curls:
        x, y, z, r = puffs[i]
        n = unit(np.array(d, float))
        at = np.array((x, y, z)) + n * r * .93
        u = hand * unit(np.cross(n, (0, 0, 1)))
        v = np.cross(np.cross(n, (0, 0, 1)), n)
        t = np.linspace(0, 1, 20)[:, None]
        g = 3.75 - t * 6.6
        pts = at + r * frac * (1 - .74 * t) * (np.cos(g) * u + np.sin(g) * v)
        sk.layers.append(strokes(CURL, [pts], dir=tuple(n), w=.0078, depth=r * .75, both=False))
    if folds:
        sk.layers.append(strokes(CURL, folds, w=.0058, depth=.07, both=False))
    return c.build(name, sk, tris=tris, voxel=.007, sym=False, face=False)


def build():
    m = Mon('foglet', gait='float', hover=.14, tail_wag=1.0, energy=1.05, habit='look', ear_soft=.8, arms_wide=True)
    m.bone('body', None, (0, 0, .08), (0, 0, .30))
    m.bone('head', 'body', (0, 0, .30), (0, 0, .86))
    m.bone('arm.L', 'body', (.23, -.06, .39), (.215, -.21, .25), both=True)
    m.bone('tail1', 'body', (0, .15, .21), (-.11, .32, .17))
    m.bone('tail2', 'tail1', (-.11, .32, .17), (-.28, .36, .42))

    c = Clay(k=.04)
    c.bean([(0, 0, 0), (.035, .19, .175), (.12, .255, .232), (.30, .268, .245), (.48, .256, .232),
            (.63, .23, .21), (.74, .183, .168), (.825, 0, 0)], bones=['body', 'head'], name='body')
    # 下摆切成五个圆圆的波浪
    c.sdf(above_wave(z0=.078, amp=.038, n=5, phase=sym_phase(5, 'lobe'), hub=.17), ((-.4, -.4, -.1), (.4, .4, .2)),
          op='int', k=.045, name='hem')
    c.tube([(0, .12, .23), (-.07, .28, .165), (-.18, .36, .20), (-.26, .37, .31), (-.28, .355, .40)],
           r=[.125, .085, .056, .038, .026], bones=['tail1', 'tail2'], k=.07, name='tail')
    skin = Skin(GREY,
                gradient(SHADE, GREY, axis=(0, 0, -1), lo=-.27, hi=-.09),
                patch(LINE, shape='front', c=(0, 0, 0), poly=smooth_poly(
                    [(x * 1.045, z + (.008 if z > .4 else -.008)) for x, z in FACE], sym=True), depth=.02,
                    prim=c.prim_id('body'), alpha=.7),
                patch(PALE, shape='front', c=(0, 0, 0), poly=smooth_poly(FACE, sym=True), depth=.02, prim=c.prim_id('body')))
    # 两道紫纹：在手的上面，前头圆、往后背收尖
    for z0, z1, w in ((.632, .535, .026), (.522, .470, .020)):
        s = [(.165, .20, z0 + .010, .003), (.235, .11, z0 * .6 + z1 * .4, w * .82), (.262, .0, z0 * .15 + z1 * .85, w),
             (.250, -.090, z1 - .006, w * .72), (.236, -.118, z1 - .012, w * .5)]
        skin.layers.append(tiger_stripes(PURPLE_D, [[(*p[:3], p[3] + .0055) for p in s]], taper=False))
        skin.layers.append(tiger_stripes(PURPLE, [s], taper=False))
    body = m.add(c.build('body', skin, tris=1950, face=False))
    head_skin(body, .22, .415)

    m.add(limb(body, [(.225, -.05, .39), (.262, -.135, .298), (.205, -.224, .252)], r=[.046, .054, .041],
               bone='arm.L', skin=Skin(GREY, gradient(SHADE, GREY, axis=(0, 0, -1), lo=-.31, hi=-.23)), tris=190), both=True)

    face(m, body, style='bead', at=(0, -.25, .575), size=(.070, .100), gap=.10, iris='#8fb4d2', pupil='#43526e',
         rim=LINE, mouth=None, cheek=None, skin_col=PALE)
    m.add(face_draw(body, (0, -.27, .478), [('oval', (0, 0, .024, .029), LINE), ('oval', (0, -.006, .014, .015), '#8d9ac0')], offset=.0018, n=10))

    # 头顶的卷云：上面三大朵，前面一排四瓣刘海（正中偏右那瓣最大，带一个卷），右边垂下一小绺
    def lock_(c2):
        c2.tube([(-.17, -.0, .79), (-.255, -.01, .735), (-.315, -.01, .742), (-.325, -.01, .79)],
                r=[.055, .042, .027, .016], bone='head')
    m.add(cloud('hair', [(-.01, -.050, .880, .126), (.135, -.065, .842, .106), (-.150, -.050, .828, .094),
                          (-.034, -.152, .770, .096), (.092, -.152, .779, .062), (.176, -.098, .786, .062), (-.155, -.110, .776, .068),
                          (.205, -.01, .790, .064), (.13, .095, .802, .082), (0, .150, .800, .100), (-.13, .095, .805, .082),
                          (.0, .070, .872, .105)],
                [(3, (-.10, -1, .16), .62, -1), (9, (0, 1, .25), .56, 1)], 'head', 1000, extra=lock_, k=.007,
                folds=[[(-.140, -.195, .728), (-.134, -.205, .760), (-.150, -.200, .792)],
                       [(.050, -.225, .728), (.058, -.222, .770), (.046, -.215, .802)],
                       [(.142, -.190, .740), (.146, -.185, .776), (.136, -.180, .802)]]))
    q = np.array([-.215, -.13, .012])
    puffs = [(-.07, .49, .44, .095), (-.07, .58, .43, .072), (-.15, .50, .40, .066), (.015, .505, .405, .066),
             (-.085, .52, .515, .068), (-.03, .47, .495, .058), (-.12, .45, .47, .056), (-.07, .56, .365, .055)]
    m.add(cloud('puff', [(*(np.array(p[:3]) + q), p[3]) for p in puffs], [], 'tail2', 480))
    clip_tweak(m, tidy)
    return clip_tweak(m, flight)
