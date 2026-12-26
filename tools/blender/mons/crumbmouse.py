# 碎屑鼠：圆脑袋大圆耳的小灰褐老鼠——圆滚滚的身子、宽宽的脸、奶白的脸和胸肚、惊讶的小圆嘴、胡须、
# 高高翘起的尾巴、尾尖一段黄（套两道深色圈）。长大是野餐鼠
# 原画里身子转了四十多度、头却扭过来看人：身子和头分开量，待机里也扭头看一眼
from kit import *
from mons._mon46 import whisker, calm

FUR, DARK, CREAM, INK = '#c2a797', '#9d7a66', '#fbf0e4', '#472318'
EARIN, NOSE, YELL = '#d3b5a5', '#d18f78', '#fcc368'
MASK = [(0, .425), (.10, .437), (.19, .470), (.245, .520), (.262, .566), (.238, .612, 1), (.236, .665), (.218, .728),
        (.172, .770), (.114, .755), (.075, .700), (.046, .645), (0, .622)]
TAIL = [(0, .325, .235), (-.060, .455, .228), (-.138, .535, .300), (-.172, .560, .415), (-.158, .533, .540), (-.132, .508, .660),
        (-.122, .502, .765), (-.152, .530, .840), (-.225, .592, .872)]
RAD = [.070, .063, .057, .052, .047, .045, .043, .032, .013]


def mouse_ear(m, center, face, r, tris=270):
    """圆耳朵：厚圆片；正面沿边一圈亮，靠里一道弯弯的深色折痕（照原画量的，坐标都从耳朵圆心算）"""
    d = np.array([.77, 0, .64]); base = np.asarray(center, float) - d*r
    o = [(-.035, -.012)] + [(r*math.sin(a), r - r*math.cos(a)) for a in np.linspace(.42, 2*math.pi - .42, 13)][::-1] + [(.035, -.012)]
    e = Puff(o, at=base, dir=d, face=face, thick=r*.50, rim=r*.13, cup=.45)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, r*1.7), both=True)
    k_ = r/.124; q = lambda pts: [(k_*(-x)*.64 - k_*y*.77, k_*(-x)*.77 + k_*y*.64 + r) + tuple(k) for x, y, *k in pts]      # 原画里左边那只耳朵上的点 → 剪影里
    fold = [(-.036, .058), (.004, .074), (.046, .052), (.068, .004), (.064, -.036)]
    m.add(e.part('ear.L', Skin(FUR, e.edge('#e3cdbd', r*.13, alpha=.9),
                               e.fill('#a98672', q([(-.036, .058, 1), (.004, .074), (.046, .052), (.068, .004), (.064, -.036, 1), (.046, -.020), (.040, .016), (.010, .046)]), sides='front'),
                               e.line(INK, q(fold), .0058, sides='front'),
                               e.line(INK, q([(.064, -.036), (.048, -.058), (.044, -.082)]), .0050, sides='front')),
                 bone='ear.L', tris=tris), both=True)


def dark_eye(side, size):
    """原画那种眼睛：一整颗深色竖椭圆，一点大高光，没有别的颜色"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=4)
    cv.fill(cv.sd_ellipse(0, 0, .80, .92), '#43201a')
    cv.fill(cv.sd_ellipse(-side*.20, .26, .30, .29), '#ffffff')
    return cv.render()


def glance(cw):
    """待机：开头扭过头来看一眼（原画就是这个样子）"""
    if cw.name != 'idle': return
    for f in range(1, cw.span + 2):
        k = float(smoothstep(4, 13, f)*(1 - smoothstep(34, 46, f)))
        if k > 0: add_turn(cw, 'neck', f, (0, 0, 1), -10*k); add_turn(cw, 'head', f, (0, 0, 1), -23*k); add_turn(cw, 'head', f, (0, 1, 0), -6*k)


def build():
    m = Mon('crumbmouse', gait='quad', energy=1.15, tail_wag=.55, ear_soft=.55, habit='ear_flick', plant=True)
    quad_rig(m, hip=(0, .24, .28), chest=(0, -.06, .29), neck=(0, -.12, .43), top=(0, -.15, .90),
             legs=(.148, -.130, .235, .20), tail=[TAIL[0], TAIL[2], TAIL[5], TAIL[8]])
    c = Clay(k=.046)
    c.ell((0, .185, .270), (.220, .200, .160), bone='body', name='rump')
    c.ell((0, .050, .298), (.220, .225, .172), bones=['body'], name='back')
    c.ell((0, -.105, .292), (.226, .222, .176), bone='spine2', name='chest')
    c.tube([(0, -.09, .36), (0, -.14, .50)], r=[.165, .16], bone='neck', name='neck')
    c.ell((0, -.150, .674), (.304, .252, .246), bone='head', name='head')
    c.ell((0, -.215, .565), (.306, .215, .157), bone='head', k=.05, name='cheeks')
    c.ell((0, -.400, .585), (.085, .072, .066), bone='head', k=.045, name='muzzle')
    PR = (.069, .073, .048)
    pf = leg(c, (.136, -.122, .24), (.152, -.135, 0), r=(.096, .064), paw=PR, bone='leg.fl', name='leg.fl')
    pb = leg(c, (.136, .205, .24), (.146, .238, 0), r=(.104, .066), paw=PR, bone='leg.bl', name='leg.bl')
    parts = lambda *n: [c.prim_id(x) for x in n]
    fp = parts('head', 'cheeks', 'muzzle')
    paws = parts('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')
    skin = Skin(FUR,
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), back_cut=.13, prim=fp),
                patch(CREAM, shape='ell', c=(0, -.24, .30), r=(.150, .160, .200), prim=parts('chest', 'neck', 'back')),
                patch(CREAM, shape='ell', c=(0, .08, .115), r=(.13, .33, .070), prim=parts('chest', 'rump', 'back')),
                gradient(DARK, axis=(0, 0, -1), lo=-.20, hi=-.04, alpha=.38,
                         prim=parts('leg.fl', 'leg.fr', 'leg.bl', 'leg.br') + paws),
                patch('#e6d5c8', shape='front', c=(.090, 0, .855), r=(.030, .015), rot=(0, -20, 0), back_cut=.1, prim=fp),
                patch('#e6d5c8', shape='front', c=(.142, 0, .832), r=(.013, .010), back_cut=.1, prim=fp),
                strokes(INK, paw_toes(pf, PR) + paw_toes(pb, PR), w=.0055, prim=paws))
    body = m.add(c.build('body', skin, tris=2200, face=False))
    face(m, body, style='bead', at=(0, -.40, .655), size=(.084, .118), gap=.137, iris='#43201a', pupil='#43201a',
         rim=INK, mouth=None, cheek=None, nose=None, brow=None, skin_col=CREAM)
    eyes_paint(m, painter=dark_eye)
    nose, _ = c.surface((0, -.38, .612), (0, -1, .2))
    n = Clay(k=.02)
    n.ell((0, nose[1] + .010, nose[2]), (.036, .025, .022), bone='head')
    m.add(n.build('nose', Skin(NOSE, patch('#f2c0ac', shape='front', c=(-.01, 0, nose[2] + .010), r=(.013, .006),
                                           depth=.05)), tris=80, voxel=.005, face=False, line=1.))
    m.add(face_draw(body, (0, -.47, .535), [
        ('oval', (0, .0, .030, .034), INK), ('oval', (0, 0, .021, .025), '#a8503f'),
        ('oval', (0, -.007, .0185, .015), '#f4917f')]))
    for i, (z, z1, z2) in enumerate(((.578, .590, .582), (.545, .530, .500))):
        whisker(m, f'wsk{i}.L', [(.204, -.372, z), (.280, -.340, z1), (.350, -.290, z2)], .0050, INK)
    mouse_ear(m, (.298, -.095, .852), (.24, -1, .04), .139)
    m.add(limb(body, TAIL, r=RAD, bones=['tail1', 'tail2', 'tail3'], tris=500, name='tail', voxel=.0085,
               skin=Skin(FUR, tip(YELL, start=.625, soft=.004, by='axis', axis=(0, 0, 1), lo=0, hi=1.0),
                         contour_lines(INK, lambda p: p[:, 2], [.625, .688], w=.009))))
    tex_dense(m, {'ear*': .8, 'tail': .7, 'nose': .6})
    calm(m, {'cast': {'head': .45, 'neck': .6}})
    return clip_tweak(m, glance)
