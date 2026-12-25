# 夜雾灵：雾团团长大了——同样的圆顶身子和头顶卷云，颜色转成灰蓝，戴紫色火纹面具、白眼睛、露齿坏笑，
# 胸前斜搭两条云围巾，手腕套云环，尾巴卷上去顶着一团云和一缕雾尖
from kit import *
from kit.anim import _ClipWriter

GREY, SHADE, PALE, LINE = '#8d9ca8', '#6b7a8b', '#d8dfe7', '#3a2955'
CLOUD, CLOUD_B, CURL = '#e3e9f2', '#a8adc6', '#66628c'
PURPLE, DEEP = '#6650ad', '#40307c'
BELLY = [(0, .075), (.11, .09), (.19, .15), (.228, .27), (.222, .37), (.196, .43), (.205, .49), (.206, .545), (.17, .575), (0, .585)]
# 面具（右半边，横着按贴着脸走的长度量）：鼻梁上面两个往外卷的角，外上角一个往里勾的卷，外下角一个往里勾的卷
MASK = [(0, .606), (.017, .632), (.012, .662), (.024, .688), (.053, .694), (.080, .682), (.083, .664), (.068, .666),
        (.053, .656), (.055, .638), (.070, .634), (.092, .652), (.120, .670), (.162, .678), (.196, .672), (.204, .684),
        (.188, .701), (.216, .704), (.240, .686), (.246, .658), (.232, .640), (.216, .630), (.219, .604), (.212, .580),
        (.198, .564), (.212, .552), (.216, .524), (.200, .500), (.172, .491), (.152, .503), (.166, .511), (.170, .526),
        (.156, .536), (.122, .533), (.082, .527), (.042, .533), (.015, .550), (0, .560)]


def fierce_eye(side=1, size=128, aa=4):
    """面具上的眼窝：深紫斜眼窝、压得很低的硬眼皮、中间一道竖着的白眼珠（没有眼仁）。side 是哪一边，内眼角在鼻子那边"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa)
    s = 1. if side >= 0 else -1.
    q = lambda pts: [(s * x, y) for x, y in pts]
    pit = cv.sd_curved_poly(q([(-.86, -.10), (-.40, .16), (.20, .50), (.84, .86), (.86, .30), (.66, -.34), (.22, -.76),
                               (-.28, -.76), (-.64, -.46)]))
    cv.fill(pit, DEEP)
    cv.stroke(pit, LINE, width=.10)
    cv.push_clip(cv.sd_halfplane(s * -.12, .24, -s * .52, 1.0))
    slit = cv.sd_ellipse(s * -.12, -.06, .30, .60)
    cv.fill(slit, '#ffffff')
    cv.pop_clip()
    cv.stroke_curve(q([(-.96, -.20), (-.70, -.06), (-.12, .27), (.40, .58), (.92, .90)]), LINE, w0=.15, w1=.15, taper=.3)
    return cv.render()


def tidy(cw):
    """头和身子是一整块：点头的一部分交给身子；手先往外张，最多抬到四十几度，手掌始终在云围巾下面"""
    from mathutils import Quaternion, Vector
    info = cw.info
    one = Quaternion((1, 0, 0, 0))
    for rec in cw._data.get('head', {}).values():
        rec['q'] = tuple(one.slerp(Quaternion(rec['q']), .45))
    for an, s in (('arm.L', 1), ('arm.R', -1)):
        b = info.bone_map[an]
        R = b.matrix_local.to_3x3()
        d0 = (b.tail_local - b.head_local).normalized()
        for f, rec in cw._data.get(an, {}).items():
            d = R @ (Quaternion(rec['q']) @ (R.inverted() @ d0))
            k = float(smoothstep(.05, .9, np.array(d0.angle(d))))
            out = max(s * d.x, .42 + .34 * k)
            t = Vector((s * out, max(d.y, -.62 - .1 * (1 - k)), min(d.z, -.42 - .1 * (1 - k)))).normalized()
            if cw.name == 'faint':
                t = Vector((s * (.42 if s > 0 else .30), .25 * k - .56 * (1 - k), -.73)).normalized()
            w = d0.rotation_difference(t)
            q = Quaternion(R.inverted() @ w.axis, w.angle)
            rec['q'] = (q.w, q.x, q.y, q.z)


def head_skin(body, lo, hi):
    """脸那一段的皮全部跟着头走（眼睛、嘴是跟头的贴片，皮不跟就会被身子埋掉）"""
    t = smoothstep(lo, hi, body.v[:, 2]).astype(F32) * (body.w['body'] + body.w['head'] > .5)
    for b, w in body.w.items():
        body.w[b] = w * (1 - t)
    body.w['head'] = body.w['head'] + t


def flight(cw):
    # 低空飘：往前探身，两手往后张，尾巴像烟一样拖着摆
    if cw.name != 'happy':
        return
    a = _ClipWriter(cw.info, 'fly', 32, loop=True)
    lean = math.radians(18)
    for f in range(1, 34):
        t = (f - 1) * 2 * np.pi / 32
        def turn(b, x=0, y=0, z=0):
            a.set(f, b, rot=[((1, 0, 0), np.radians(x)), ((0, 1, 0), np.radians(y)), ((0, 0, 1), np.radians(z))])
        a.set(f, 'root', loc=(0, .5 * math.sin(lean), .12 + .5 * (1 - math.cos(lean)) + .033 * np.sin(t)))
        turn('root', 18 + 2 * np.cos(t))
        turn('head', -12 - 2 * np.cos(t - .5))
        turn('tail1', -10 + 6 * np.sin(t - .8), 0, 9 * np.sin(t))
        turn('tail2', 8 * np.sin(t - 1.6), 0, 12 * np.sin(t - 1.2))
        for s, k in [(1, 'L'), (-1, 'R')]:
            turn('arm.' + k, 26 + 7 * np.sin(t - .6), -s * (20 + 8 * np.sin(t)), 0)
    a.commit()


def cloud(name, puffs, curls, bone, tris, k=.010, extra=None, folds=()):
    """一团卷云：几颗圆球融在一起，每颗下半圈压一道影子；curls = [(哪一颗, 朝哪边, 半径占这颗的几成, 1 或 -1 往哪边卷)]，
    卷都画在那一颗的正中；folds 是两朵之间的短折线"""
    c = Clay(k=k)
    for x, y, z, r in puffs:
        c.ell((x, y, z), (r, r * .94, r * .92), bone=bone)
    if extra:
        extra(c)
    sk = Skin(CLOUD, underside(.85, CLOUD_B, thresh=-.42, soft=.16, z_fade=0), fold_ao(.55, CLOUD_B, lo=.25, hi=.8))
    for i, d, frac, hand in curls:
        x, y, z, r = puffs[i]
        n = unit(np.array(d, float))
        at = np.array((x, y, z)) + n * r * .93
        u = hand * unit(np.cross(n, (0, 0, 1)))
        v = np.cross(np.cross(n, (0, 0, 1)), n)
        t = np.linspace(0, 1, 20)[:, None]
        g = 3.75 - t * 6.6
        pts = at + r * frac * (1 - .74 * t) * (np.cos(g) * u + np.sin(g) * v)
        sk.layers.append(strokes(CURL, [pts], dir=tuple(n), w=.0075, depth=r * .75, both=False))
    if folds:
        sk.layers.append(strokes(CURL, folds, w=.0056, depth=.07, both=False))
    return c.build(name, sk, tris=tris, voxel=.0075, sym=False, face=False)


def build():
    m = Mon('nightfog', gait='float', hover=.12, tail_wag=.8, energy=.92, habit='look', ear_soft=.6)
    m.bone('body', None, (0, 0, .08), (0, 0, .24))
    m.bone('head', 'body', (0, 0, .24), (0, 0, .86))
    m.bone('arm.L', 'head', (.27, -.05, .40), (.36, -.18, .23), both=True)
    m.bone('tail1', 'body', (0, .18, .19), (.18, .36, .18))
    m.bone('tail2', 'tail1', (.18, .36, .18), (.43, .39, .42))

    c = Clay(k=.045)
    c.bean([(0, 0, 0), (.03, .19, .17), (.11, .285, .255), (.25, .322, .285), (.40, .303, .272),
            (.55, .272, .244), (.68, .232, .21), (.765, .172, .158), (.84, 0, 0)], bones=['body', 'head'], name='body')
    c.sdf(above_wave(z0=.055, amp=.024, n=5, phase=sym_phase(5, 'lobe'), hub=.16), ((-.45, -.45, -.1), (.45, .45, .2)),
          op='int', k=.035, name='hem')
    c.tube([(0, .15, .21), (.08, .32, .165), (.235, .39, .19), (.345, .40, .28), (.365, .40, .37)],
           r=[.14, .098, .068, .048, .034], bones=['tail1', 'tail2'], k=.075, name='tail')
    torso = c.prim_id('body')
    skin = Skin(GREY,
                gradient(SHADE, GREY, axis=(0, 0, -1), lo=-.34, hi=-.14),
                gradient('#adb3c7', axis=(0, 0, -1), lo=-.13, hi=-.085),
                patch(PALE, shape='front', c=(0, 0, 0), poly=smooth_poly(BELLY, sym=True), depth=.02, prim=torso,
                      edge_col=LINE, edge_w=.0075),
                patch(PURPLE, shape='front', c=(0, 0, 0), poly=smooth_poly([(.25 * math.sin(x / .25), z) for x, z in MASK], sym=True),
                      depth=.02, prim=torso, edge_col=LINE, edge_w=.0125, soft=.002))
    # 身子两侧靠下的紫纹（绕到后背）
    for z0, z1, w in ((.36, .215, .036), (.245, .145, .026)):
        st = [(.215, .215, z0 - .035), (.295, .11, z0), (.315, .0, (z0 + z1) / 2), (.28, -.11, z1)]
        skin.layers.append(tiger_stripes(LINE, [st], width=w + .012))
        skin.layers.append(tiger_stripes(PURPLE, [st], width=w))
    body = m.add(c.build('body', skin, tris=1250, face=False))
    head_skin(body, .17, .335)

    # 手：连指手套一样的圆手，里侧一个小拇指
    def thumb(c2):
        c2.tube([(.350, -.165, .245), (.312, -.198, .222)], r=[.034, .024], bone='arm.L', k=.014)
    m.add(limb(body, [(.265, -.04, .40), (.345, -.10, .33), (.360, -.180, .222)], r=[.068, .062, .056],
               bone='arm.L', skin=Skin(GREY, gradient(SHADE, GREY, axis=(0, 0, -1), lo=-.27, hi=-.17)), tris=160,
               more=thumb), both=True)

    face(m, body, style='bead', at=(0, -.27, .597), size=(.124, .104), gap=.110, iris='#ffffff', pupil=LINE,
         rim=LINE, mouth=None, cheek=None, skin_col=PURPLE)
    eyes_paint(m, fierce_eye)
    # 嘴比眼睛那一排窄一点，嘴角留在浅色脸里
    S = lambda q: [(x * .86, z * .92 + .002) for x, z in q]
    top = S([(-.140, .030), (-.085, .006), (-.03, -.004), (.035, -.004), (.095, .010), (.142, .036)])
    bot = S([(.142, .036), (.116, -.026), (.060, -.066), (0, -.076), (-.065, -.062), (-.116, -.024), (-.140, .030)])
    m.add(lit(face_draw(body, (0, -.33, .472), [
        ('fill', top + bot[1:-1], '#fdfcff'), ('line', top, .0095, LINE), ('line', bot, .0095, LINE),
        ('line', S([(-.112, -.012), (-.095, -.017), (-.074, -.017)]), .0046, LINE),
        ('line', S([(.112, -.008), (.095, -.014), (.072, -.015)]), .0046, LINE),
        ('line', S([(-.030, -.102), (.0, -.110), (.032, -.102)]), .0085, '#a3abc6'),
        ('line', S([(.122, .046), (.146, .040), (.156, .018)]), .0075, LINE),
        ('line', S([(-.120, .040), (-.144, .034), (-.154, .012)]), .0075, LINE)], n=10, offset=.0028), .25))

    # 头顶的卷云：正中一瓣大刘海带卷，两边小瓣，左边（它自己的左手边）甩出一绺
    def lock_(c2):
        c2.tube([(.19, .0, .800), (.275, -.005, .735), (.345, -.01, .728), (.378, -.01, .778)],
                r=[.062, .050, .034, .017], bone='head')
    m.add(cloud('hair', [(-.005, -.045, .898, .128), (.155, -.045, .858, .112), (-.155, -.05, .848, .100),
                          (.008, -.160, .800, .092), (.128, -.140, .806, .070), (-.110, -.142, .800, .068), (.215, -.060, .812, .072),
                          (-.205, -.040, .800, .072), (.0, .085, .890, .108), (.140, .100, .820, .092), (-.140, .100, .820, .090),
                          (0, .160, .805, .102)],
                [(3, (.02, -1, .16), .62, 1), (11, (0, 1, .2), .56, 1)], 'head', 860, extra=lock_, k=.007,
                folds=[[(.082, -.215, .762), (.088, -.215, .800), (.078, -.205, .830)],
                       [(-.080, -.215, .758), (-.076, -.215, .792), (-.088, -.205, .822)]]))
    # 两条云围巾：从肩后绕到胸前往下斜（左边那条长一点）；身子那一段的皮跟头走，围巾也跟头，不会裂开
    m.add(cloud('scarf.L', [(.316, .062, .508, .090), (.348, -.044, .474, .098), (.322, -.146, .405, .070),
                             (.262, -.200, .430, .068), (.155, -.286, .350, .062), (.096, -.300, .322, .038),
                             (.225, .175, .49, .070), (.212, -.252, .380, .058)],
                [(1, (1, -.75, .15), .58, 1), (4, (.30, -1, .1), .62, 1)], 'head', 440, k=.007))
    m.add(cloud('scarf.R', [(-.316, .062, .520, .084), (-.340, -.042, .474, .090), (-.300, -.138, .412, .066),
                             (-.232, -.226, .358, .062), (-.176, -.264, .322, .040), (-.222, .175, .50, .066), (-.262, -.185, .425, .046)],
                [(3, (-.45, -1, .1), .60, -1)], 'head', 350, k=.007))
    m.add(cloud('back', [(-.13, .238, .50, .070), (0, .264, .475, .085), (.13, .238, .49, .070)],
                [(1, (0, 1, .1), .56, 1)], 'head', 110))
    # 手腕的云环：绕着手腕五朵，朝前那朵带卷
    for s, k in ((1, 'L'), (-1, 'R')):
        o = np.array((.353, -.130, .290))
        ax = unit(np.array((.10, -.60, -.79)))
        e1 = unit(np.cross(ax, (1, 0, 0))); e2 = np.cross(ax, e1)
        if e1 @ np.array((0, -1, 0)) < 0:
            e1 = -e1
        ps = []
        for i in range(5):
            g = 2 * math.pi * i / 5
            q = o + .055 * (math.cos(g) * e1 + math.sin(g) * e2)
            ps.append((q[0] * s, q[1], q[2], .053 if i == 0 else .048))
        n = np.array((e1[0] * s, e1[1], e1[2])) + np.array((.25 * s, -.3, 0))
        m.add(cloud('cuff.' + k, ps, [(0, tuple(n), .62, s)], 'arm.' + k, 220, k=.008))
    # 尾巴上的云团和雾尖
    def wisp(c2):
        c2.tube([(.395, .40, .42), (.43, .40, .49), (.40, .40, .545), (.43, .40, .59)], r=[.06, .045, .028, .013], bone='tail2')
    m.add(cloud('puff', [(.375, .40, .385, .092), (.452, .395, .355, .070), (.300, .40, .37, .058), (.385, .40, .45, .068),
                          (.43, .39, .295, .054), (.375, .47, .38, .062)],
                [(1, (.75, -1, .1), .60, 1)], 'tail2', 330, extra=wisp))
    tex_dense(m, {'body': 1.45, 'hair': .8, 'back': .7, 'arm*': .7, 'puff': .8})
    clip_tweak(m, tidy)
    return clip_tweak(m, flight)
