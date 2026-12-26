# 墨水罐：圆鼓鼓直立的墨灰色小鬼怪（带毒）——头和身子是一个大蛋形、两只圆耳朵、浅灰的脸和大肚皮、
# 惊讶的小圆嘴、额头脸颊和背侧一串紫色毒斑、两只小鳍手、卷成涡的长尾巴、两只小短脚
from kit import *
from mons._mon46 import calm, damp, lift_tail, follow_tri, round_ear

BODY, DARK, LIGHT, INK = '#46565f', '#35434b', '#9fafb8', '#1b252f'
PUR, PUR2 = '#8a68c8', '#6b4fa3'
# 脸罩：两眼各一瓣、下面连成鼓鼓的腮帮，眼瓣和腮之间收一下（原画那个小弯）
MASK = [(0, .472), (.13, .482), (.245, .528), (.290, .60), (.262, .650), (.232, .675), (.236, .73), (.198, .782),
        (.130, .796), (.072, .757), (.038, .70), (0, .680)]
CHIN = [(0, .438), (.09, .446), (.150, .476), (.13, .50), (0, .49)]      # 下巴投在肚皮上的一弯影子
BELLY = [(0, .068), (.15, .088), (.245, .18), (.262, .31), (.205, .42), (.11, .468), (0, .478)]
TAIL = [(-.02, .23, .17), (-.15, .34, .155), (-.275, .37, .145), (-.39, .365, .20), (-.406, .36, .30), (-.348, .355, .40),
        (-.28, .35, .50), (-.273, .35, .60), (-.358, .355, .65), (-.465, .365, .60), (-.47, .37, .52), (-.406, .37, .505),
        (-.39, .37, .55)]
RAD = [.095, .088, .080, .070, .063, .061, .060, .057, .053, .047, .040, .033, .022]


def ink_eye(side=1, size=128):
    """眼睛照原画：粗墨圈、外下侧露一弯眼白，大黑眼珠往鼻子那边靠、底下一弯灰光，左上大白点、右下小白点"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=4)
    s = 1. if side >= 0 else -1.
    eye = cv.sd_ellipse(0., 0., .80, .87)
    cv.fill(eye, '#ffffff')
    cv.push_clip(eye)
    ix, iy, rx, ry = -.11 * s, .06, .64, .70
    ir = cv.sd_ellipse(ix, iy, rx, ry)
    cv.fill(ir, '#2d3c46')
    cv.push_clip(ir)
    cv.fill(cv.sd_ellipse(ix, iy - .46, .46, .30), '#6f8490', soft=.03)
    cv.fill(cv.sd_ellipse(ix, iy - .10, .34, .42), '#2d3c46', soft=.02)
    cv.pop_clip()
    cv.stroke(ir, '#1d2730', width=.05)
    cv.fill(cv.sd_ellipse(ix - .24, iy + .30, .21, .22), '#ffffff')
    cv.fill(cv.sd_ellipse(ix + .28, iy - .34, .085, .085), '#d6dfe4')
    cv.pop_clip()
    cv.stroke(eye, INK, width=.13)
    return cv.render()


def flat_ear(m, at, dir, face, r, fur, fold, line, rim, tris=250):
    """大圆耳朵：和 round_ear 一样的画法，只是兜得很浅，远的那只转过去还是一个圆片"""
    q = lambda pts: [(x * r, y * r) for x, y in pts]
    arc = [(.62, 1.22), (.36, 1.52), (-.06, 1.60), (-.44, 1.40), (-.60, 1.02), (-.52, .66), (-.30, .34)]
    e = Puff(q([(-.40, -.17), (-.88, .42), (-1.02, .98), (-.74, 1.62), (0, 1.92), (.74, 1.62), (1.02, .98), (.88, .42),
                (.40, -.17)]), at=at, dir=dir, face=face, thick=r * .60, rim=r * .17, cup=.10)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, r * 1.7), both=True)
    m.add(e.part('ear.L', Skin(fur, e.edge(rim, r * .09),
                               e.fill(fold, q(arc + [(-.22, .64), (-.24, .98), (-.02, 1.26), (.30, 1.34)]), sides='front'),
                               e.line(line, q(arc), r * .075, sides='front')), bone='ear.L', tris=tris), both=True)


def build():
    m = Mon('inkpot', gait='hop', energy=.95, tail_wag=.45, ear_soft=.6, habit='look')
    m.bone('body', None, (0, 0, .10), (0, -.01, .46))
    m.bone('head', 'body', (0, -.01, .46), (0, -.03, .90))
    m.bone('arm.L', 'body', (.262, -.12, .47), (.300, -.225, .30), both=True)
    m.bone('leg.L', None, (.145, -.04, .11), (.15, -.07, 0), both=True)
    for i, (a, b) in enumerate(((0, 3), (3, 7), (7, 10))):
        m.bone(f'tail{i+1}', 'body' if i == 0 else f'tail{i}', TAIL[a], TAIL[b])
    c = Clay(k=.05)
    c.bean([(.045, 0, 0), (.080, .225, .190), (.19, .330, .272), (.32, .356, .288), (.45, .330, .266),
            (.56, .310, .255), (.68, .268, .222), (.78, .18, .16), (.828, 0, 0)],
           bones=['body', 'head'], name='torso')
    c.ell((0, -.012, .688), (.287, .236, .218), bone='head', k=.06, name='skull')      # 又宽又平的头顶
    c.ell((0, -.085, .588), (.312, .200, .140), bone='head', k=.045, name='cheeks')    # 腮帮比身子还鼓出去一点
    c.ell((.150, -.050, .058), (.066, .092, .058), bone='leg.L', both=True, k=.024, crease=.3, name='foot.L')
    body_ids = [c.prim_id('torso'), c.prim_id('cheeks'), c.prim_id('skull')]
    # 毒斑：从蛋形里往外打到皮上
    def dot(z, d, r):
        p, _ = c.surface((0, 0, z), d)
        return tuple(float(v) for v in p) + (r,)
    dots = [dot(.70, (.03, -.78, .66), .036), dot(.70, (-.42, -.70, .62), .025), dot(.70, (.44, -.70, .58), .022),
            dot(.70, (-.14, -.92, .42), .018), dot(.70, (.23, -.90, .40), .018),
            dot(.70, (.0, .35, .94), .032), dot(.70, (-.30, .60, .70), .026), dot(.70, (.22, .75, .55), .020)]
    for s in (1, -1):
        dots += [dot(.525, (s * .99, -.02, 0), .030), dot(.468, (s * .98, -.12, 0), .019), dot(.410, (s * .98, .16, 0), .036),
                 dot(.34, (s * .99, -.02, 0), .023), dot(.262, (s * .99, -.05, 0), .029), dot(.47, (s * .62, .78, 0), .024),
                 dot(.33, (s * .60, .80, 0), .032)]
    dots += [dot(.55, (.0, 1, .0), .030), dot(.40, (.14, 1, .0), .023), dot(.31, (-.10, 1, -.05), .034)]
    skin = Skin(BODY,
                gradient(DARK, axis=(0, 0, -1), lo=-.22, hi=-.12),
                patch(LIGHT, shape='front', c=(0, 0, 0), poly=smooth_poly(BELLY, sym=True), back_cut=.08,
                      prim=body_ids),
                patch('#8488a0', shape='front', c=(0, 0, 0), poly=smooth_poly(CHIN, sym=True), back_cut=.1, prim=body_ids),
                patch(LIGHT, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), back_cut=.1, prim=body_ids),
                spots(PUR, dots, both=False),
                spots(PUR, [dot(.60, (s * .70, -.71, 0), .031) for s in (1, -1)] +
                      [dot(.545, (s * .62, -.78, 0), .018) for s in (1, -1)], both=False, stretch=(1.35, 1.35, .85)))
    body = m.add(c.build('body', skin, tris=2000, face=False))
    face(m, body, style='bead', at=(0, -.30, .66), size=(.100, .120), gap=.143, iris='#6f8490', pupil='#222c35',
         rim=INK, mouth=None, cheek=None, nose=None, brow=None, skin_col=LIGHT)
    eyes_paint(m, ink_eye)
    # 嘴在头和身子的交界上：权重按脚下那个三角形抄，动起来和皮一起弯
    follow_tri(m.add(face_draw(body, (0, -.33, .555), [
        ('oval', (0, .008, .034, .041), INK), ('oval', (0, .007, .0245, .0315), '#6d2730'),
        ('oval', (0, -.007, .020, .015), '#e0788a'),
        ('oval', (0, .085, .026, .016), '#26333d'), ('oval', (-.007, .09, .008, .004), '#8296a3')],
        n=12, offset=.0013)), body)
    flat_ear(m, (.172, -.02, .775), (.48, .02, .88), (-.27, -1, .06), .141, BODY, '#333949', INK, '#66798a', tris=250)
    m.add(limb(body, [(.255, -.125, .480), (.300, -.185, .420), (.306, -.222, .345), (.284, -.236, .288)],
               r=[.050, .062, .060, .046], ry=[.040, .044, .042, .038], bone='arm.L', tris=230,
               skin=Skin(BODY, gradient(DARK, axis=(0, 0, -1), lo=-.40, hi=-.30))), both=True)
    path = Path(TAIL)
    m.add(limb(body, TAIL, r=RAD, bones=['tail1', 'tail2', 'tail3'], tris=820, name='tail', voxel=.008,
               skin=Skin(BODY,
                         spots(PUR2, [tuple(np.array(path.at(f)[:3]) + np.array((0, s * .06, 0))) + (r,)
                                      for f, s, r in ((.10, 1, .034), (.19, -1, .030), (.30, 1, .024))], both=False))))
    tex_dense(m, {'ear*': .75, 'tail': .68, 'arm*': .6, 'limb*': .6})
    lift_tail(m, {'attack': 20})

    def hit_tail(cw):
        if cw.name == 'hit':
            for f in range(1, cw.span + 2):
                u = (f - 1) / cw.span
                k = max(0., min(1., u * 8, (.62 - u) * 3.6))
                add_turn(cw, 'tail1', f, (1, 0, 0), 43 * k)
                add_turn(cw, 'tail2', f, (1, 0, 0), -36 * k)
                add_turn(cw, 'tail1', f, (0, 0, 1), -22 * k)
    clip_tweak(m, hit_tail)
    # 走和跑：压扁拉长减半（原来一高一矮差一成多，像果冻）
    def firm(cw):
        if cw.name in ('walk', 'run'):
            for b, rows in cw._data.items():
                if b[:4] in ('lid.', 'prop'):
                    continue
                for f, rec in rows.items():
                    if 's' in rec and rec['s'] is not None:
                        rec['s'] = tuple(1 + (float(v) - 1) * .5 for v in rec['s'])
    clip_tweak(m, firm)

    # 手甩到身子两侧的时候往外张一点，不陷进圆肚子里
    def open_arms(cw):
        amp = {'walk': 7, 'run': 9, 'attack': 12, 'happy': 6, 'idle': 2.5}.get(cw.name)
        if not amp:
            return
        loop = cw.name in ('walk', 'run', 'idle')
        for f in range(1, cw.span + 2):
            u = (f - 1) / cw.span
            k = 1. if loop else max(0., min(1., u * 8, (1 - u) * 5))
            for b, side in (('arm.L', 1), ('arm.R', -1)):
                add_turn(cw, b, f, (0, 1, 0), -side * amp * k)
    clip_tweak(m, open_arms)
    # 举手只举到腮边：不挡眼睛，胳膊根也不拧
    return calm(m, {'cast': {'head': .45, 'arm.L': .72, 'arm.R': .72}, 'faint': {'head': .6},
                    'happy': {'arm.L': .8, 'arm.R': .8}})
