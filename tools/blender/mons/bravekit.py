# 勇气小狮：大脑袋的小奶猫，金橙色，奶油色的下半张脸和胸口，额头一撮红、背上两道红纹，尾巴尖一截红
from kit import *
from mons._mon35 import barrel, eye_art, own_eyes
from mons._mon35b import lean, tail_tube
from mons._mon68 import belly_down, blob, curve_tip, warm_under
from mons._mon68b import cat_ear, shut_eyes

GOLD, GOLD_D, CREAM, RED, INK = '#f29e30', '#d97f2b', '#feeec6', '#ad2f29', '#48180f'
PINK, PINK_D, NOSE = '#e8877a', '#c9645c', '#cf5a50'
# 尾巴：从屁股顶上出去，先往后往右，再往上弯成一个大钩；侧面看是往后弯的 S
TAIL = [(0, .235, .388), (-.150, .335, .322), (-.290, .405, .350), (-.366, .410, .450), (-.376, .385, .560), (-.336, .390, .650),
        (-.255, .430, .708)]
HC = (0, -.235, .640)


def build():
    m = Mon('bravekit', gait='quad', energy=1.05, plant=True, ear_soft=.6, tail_wag=1.1, habit='tail_wag')
    quad_rig(m, hip=(0, .17, .32), chest=(0, -.13, .37), neck=(0, -.19, .47), top=(0, -.24, .87),
             legs=(.120, -.175, .245, .26), tail=[TAIL[0], TAIL[2], TAIL[4], TAIL[6]])
    c = Clay(k=.042)
    c.tube([(0, .205, .296), (0, .04, .310), (0, -.13, .342)], r=[.150, .160, .168], ry=[.140, .158, .176],
           bones=['body', 'spine2'], name='torso')
    c.ell((0, -.178, .312), (.170, .146, .188), bone='spine2', name='chest')
    c.ell((.104, .205, .262), (.100, .116, .126), bone='leg.bl', both=True, k=.04, name='hip.L')
    c.tube([(0, -.150, .395), (0, -.205, .50)], r=[.158, .156], bone='neck', name='neck')
    paw = (.068, .086, .049)
    pf = leg(c, (.100, -.180, .27), (.122, -.170, 0), r=(.080, .056), paw=paw, bone='leg.fl')
    pb = leg(c, (.104, .215, .25), (.132, .262, 0), r=(.092, .056), paw=paw, bone='leg.bl', knee=(.134, .280, .135))
    parts = lambda *n: [c.prim_id(x) for x in n]
    trunk = parts('torso', 'chest', 'neck')
    bib = smooth_poly([(0, .160), (.070, .185), (.112, .250), (.124, .33), (.128, .42), (.130, .50), (0, .52)], sym=True)
    band = lambda y0, L: [(y0 + .002, -L), (y0 - .036, -L * .50), (y0 - .050, 0), (y0 - .036, L * .50), (y0 + .002, L),
                          (y0 + .040, L * .48), (y0 + .050, 0), (y0 + .040, -L * .48)]
    skin = Skin(GOLD,
                gradient(GOLD_D, axis=(0, 0, -1), lo=-.07, hi=-.0),
                patch(CREAM, shape='front', c=(0, -.20, 0), poly=bib, prim=trunk, depth=.11, back_cut=.25),
                belly_down(CREAM, trunk, .25, nz=-.62),
                barrel(RED, [band(.030, .215), band(.168, .200)], .31, .160, prim=parts('torso', 'hip.L', 'hip.R')),
                strokes(INK, paw_toes(pf, paw) + paw_toes(pb, paw), w=.0055),
                warm_under(CREAM, '#f6d596', hi=.15))
    body = m.add(c.build('body', skin, tris=1740, face=False))

    # 大脑袋：扁圆，腮帮子往两边鼓
    h = Clay(k=.04)
    h.ell(HC, (.258, .235, .232), bone='head', name='skull')
    h.ell((.160, -.215, .748), (.074, .088, .072), bone='head', both=True, k=.05, name='temple.L')   # 头顶两角撑宽，耳朵稳稳坐在上面
    h.ell((.132, -.285, .568), (.146, .140, .108), bone='head', both=True, k=.05, name='cheek.L')
    h.ell((0, -.315, .556), (.190, .142, .108), bone='head', name='jaw')
    h.ell((0, -.430, .576), (.112, .080, .070), bone='head', k=.035, name='muzzle')
    h.ell((0, -.492, .6085), (.030, .016, .0165), bone='head', k=.006, name='nose')             # 小鼻头真的鼓出来，侧面也看得见
    mask = smooth_poly([(0, .400), (.140, .420), (.245, .480), (.300, .555), (.286, .600), (.245, .624), (.190, .624), (.114, .608),
                        (.055, .620), (0, .632)], sym=True)
    hk = Skin(GOLD,
              patch(CREAM, shape='front', c=(0, 0, 0), poly=mask, depth=.60, back_cut=.05),
              blob(CREAM, [(.250, -.312, .512, .113), (-.250, -.312, .512, .113)]),          # 腮帮子侧面也收成一道弧，不是一刀直线
              patch(RED, shape='front', c=HC, dir=(0, -.62, .78), depth=.40, back_cut=.2,
                    poly=smooth_poly([(-.078, .125, 1), (0, .146), (.078, .125, 1), (.046, .035), (.006, -.076, 1), (-.038, .030)])),
              prim_color([h.prim_id('nose')], NOSE),
              warm_under(CREAM, '#f6d596', hi=.15))
    head = m.add(h.build('head', hk, tris=1200, face=False))
    m.parts.remove(head); m.parts.insert(0, head)          # 贴花底下的颜色按第一块皮取

    EY, GAP = (0, -.44, .668), .114
    face(m, head, style='bead', at=EY, size=(.095, .115), gap=GAP, iris='#8a4420', pupil=INK, rim=INK,
         mouth=None, cheek=None, brow=None, nose=None, skin_col=GOLD)
    # 深褐色的眼珠上下几乎顶满，只有两侧露一点眼白
    own_eyes(m, head, EY, GAP, (.122, .146), draw=lambda cv, sd: eye_art(
        cv, sd, .046, .058, ink=INK, iris='#6b2a14', ir=(.0350, .0550), pupil='#2a0d08', pr=(.027, .043), look=(-.004, .000),
        low='#8a4122', rim=.0078, hl=((-.32, .40, .33, .27), (.40, -.40, .15, .12))))
    shut_eyes(m, head, EY, GAP, (.064, .078), ink=INK, skin_col=GOLD)
    m.add(face_draw(head, (0, -.50, .552), [
        ('fill', [(-.037, .070), (-.017, .081), (.017, .081), (.037, .070), (.020, .050), (0, .043), (-.020, .050)], NOSE),
        ('line', [(-.037, .070), (-.017, .082), (.017, .082), (.037, .070), (.020, .049), (0, .043), (-.020, .049), (-.037, .070)], .0052, INK),
        ('line', [(0, .044), (0, .020)], .0060, INK),
        ('fill', [(-.070, .012), (-.036, .010), (0, .020), (.036, .010), (.070, .012), (.050, -.034), (.022, -.056), (-.022, -.056),
                  (-.050, -.034)], '#8e2a26'),
        ('oval', (0, -.036, .037, .017), PINK),
        ('line', [(-.070, .012), (-.050, -.034), (-.022, -.057), (.022, -.057), (.050, -.034), (.070, .012)], .0066, INK, .2),
        ('line', [(-.104, .032), (-.086, .012), (-.044, .006), (0, .020), (.044, .006), (.086, .012), (.104, .032)], .0080, INK, .3)],
        n=9, offset=.0035))

    # 耳朵：长在头两侧偏后，正面往外转，侧面看也是一只宽宽的三角
    cat_ear(m, 'ear.L', (.140, -.205, .740), (.20, .03, .98), (.56, -.82, .05), .212, .100, .098, cup=.022, foot=(.0, .35),
            prof=((0, .84), (.25, .96), (.44, .98), (.60, .86), (.80, .52), (.93, .25), (1., .11)),
            skin_col=GOLD, pink=PINK, pink_d=PINK_D, inner=(.28, .86, .60), lean=.022)
    tail_tube(m, body, TAIL, [.056, .052, .052, .054, .056, .055, .046], ['tail1', 'tail2', 'tail3'],
              Skin(GOLD, curve_tip(RED, TAIL, .70, amp=.045, n=3)), segs=10, samples=22, dense=.7, cap=.95)
    clip_tweak(m, lean)                                        # 省动作通道，发布大小压在限内
    tex_dense(m, {'head': 1.15, 'body': .95})
    return m
