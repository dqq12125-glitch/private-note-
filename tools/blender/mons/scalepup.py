# 鳞鳞龙：四条腿的小龙崽，像小水獭，大脑袋、短粗脖子，圆耳朵，大眼睛，浅色圆鼓鼓的嘴，胸口浅色，尾巴往后翘，腿外侧金色弯纹
from kit import *

BODY, BELLY, DARK, INK, LIGHT = '#636ac4', '#c4c8e2', '#474b98', '#1c1a49', '#9698e8'
GOLD, SHADE, IRIS, MOUTH, TONGUE = '#f5c04a', '#9699bc', '#2d3172', '#7c2f45', '#ef8f97'

# 脖子和胸口前面的浅色（一半，从下往上）
CHEST = [(0, .2), (.08, .22), (.12, .3), (.13, .42), (.12, .54), (.1, .64), (0, .68)]
TAIL = [(0, .22, .38), (0, .36, .41), (0, .48, .47), (0, .58, .57), (0, .63, .68)]
HP, S = np.array([0, -.29, .76]), 1.58                      # 头整体放大（原画里头和嘴都大）
DZ = -.08                                                    # 头整体往下挪，脖子短一些
hs = lambda *v: tuple(HP + (np.asarray(v, float) - HP) * S + (0, 0, DZ))


def thigh_arc(c, cx, cy, z, span=90., amp=.016, w=.02, n=9, tilt=0.):
    """腿外侧一道金色弯纹：只绕外面 span 度，中间粗两头尖，带一点波浪（+X 那条腿，另一边镜像）"""
    pts = []
    for i in range(n):
        t = i / (n - 1)
        a = math.radians(-span / 2 + span * t)
        pts.append((cx + .2 * math.cos(a), cy + .2 * math.sin(a), z + amp * math.sin(t * math.pi * 2) + tilt * (t - .5),
                    max(.002, w * math.sin(math.pi * t) ** .8)))
    return surf_line(c, (cx, cy, z), pts)


def build():
    m = Mon('scalepup', gait='quad', energy=1.05, ear_soft=.8, tail_wag=1.1, habit='tail_wag')
    quad_rig(m, hip=(0, .17, .36), chest=(0, -.15, .4), neck=(0, -.26, .57), top=(0, -.3, .94),
             legs=(.1, -.17, .16, .3), tail=[(0, .22, .38), (0, .42, .43), (0, .56, .55), (0, .63, .68)])   # 尾巴三节骨（省文件）

    c = Clay(k=.05)
    # 身子：一根横管子，胸口鼓一点；脖子粗粗的往上抬
    c.tube([(0, .22, .35), (0, .06, .34), (0, -.08, .36), (0, -.17, .39)], r=[.15, .165, .17, .168], ry=[.152, .168, .172, .17],
           bones=['body', 'spine2'], name='torso')
    c.ell((0, -.01, .28), (.14, .2, .1), bones=['body', 'spine2'], k=.07, name='belly')               # 肚子往下坠一点
    c.ell((0, -.18, .39), (.16, .15, .17), bone='spine2', name='chest')
    c.ell((.1, .16, .3), (.09, .125, .125), bone='leg.bl', both=True, k=.05, name='hip.L')
    c.tube([(0, -.2, .45), (0, -.24, .53), (0, -.26, .58)], r=[.16, .155, .15], bone='neck', k=.06, name='neck')   # 短粗脖子
    # 头：圆脑壳 + 往前伸的浅色嘴巴
    c.ell(hs(0, -.29, .8), np.multiply((.176, .155, .142), S), bone='head', name='head')          # 圆一点、宽一点的脑袋
    c.ell(hs(0, -.425, .715), np.multiply((.096, .084, .062), S), rot=(-18, 0, 0), bone='head', k=.05, name='snout')   # 圆鼓鼓往前、往上翘一点的嘴
    c.ell(hs(0, -.385, .672), np.multiply((.076, .072, .034), S), bone='head', k=.04, name='chin')
    # 腿和爪子
    PR = (.08, .095, .055)
    pf = leg(c, (.1, -.17, .3), (.1, -.19, 0), r=(.088, .072), paw=PR, bone='leg.fl', name='leg.fl')
    pb = leg(c, (.11, .16, .28), (.11, .17, 0), r=(.092, .074), paw=PR, bone='leg.bl', name='leg.bl')

    head = [c.prim_id(n) for n in ('head', 'snout', 'chin')]
    front = [c.prim_id(n) for n in ('neck', 'chest', 'torso', 'belly')]
    paws = [c.prim_id(n) for n in ('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')]
    legs = [c.prim_id(n) for n in ('leg.fl', 'leg.fr', 'leg.bl', 'leg.br', 'hip.L', 'hip.R')]
    gold = [thigh_arc(c, .1, -.18, .19, tilt=-.012), thigh_arc(c, .11, .16, .26, span=95, w=.022, tilt=.015),
            thigh_arc(c, .11, .17, .12, span=75, w=.016)]
    skin = Skin(BODY,
                patch(SHADE, shape='ell', c=(0, 0, .17), r=(.16, .3, .1), prim=front),                  # 肚子底下灰一点
                patch(BELLY, shape='front', c=(0, 0, 0), poly=smooth_poly(CHEST, sym=True), back_cut=.25, depth=None, prim=front),
                prim_color([c.prim_id('snout'), c.prim_id('chin')], BELLY),
                patch(LIGHT, shape='front', dir=(0, 0, 1), up=(0, -1, 0), c=(0, 0, 0), alpha=.45,      # 背上一道亮的
                      poly=smooth_poly([(0, -.2), (.04, -.15), (.05, .1), (.03, .25), (0, .3)], sym=True), prim=front),
                tiger_stripes(GOLD, gold, prim=legs),
                strokes(INK, paw_toes(pf, PR, n=3) + paw_toes(pb, PR, n=3), w=.005, prim=paws),
                shade=.55)
    body = m.add(c.build('body', skin, tris=2800, face=False))

    # 尾巴：往后往上翘，底下浅一点
    m.add(limb(body, [(0, .2, .38)] + TAIL[1:] + [(0, .64, .72)], r=[.105, .082, .062, .045, .032, .022],
               bones=['tail1', 'tail2', 'tail3'],
               skin=Skin(BODY, tube_belly(SHADE, Path(TAIL), [(0, (0, 0, -1)), (.5, (0, .6, -1)), (1, (0, .45, -1))], width=[(0, 40), (.2, 70), (1, 80)])),
               tris=240, name='tail', reach=.05, until=.3))

    # 耳朵：圆的，里面深一点
    e = Puff([(-.055, 0), (-.075, .05), (-.068, .1), (-.035, .135), (0, .143), (.035, .135), (.068, .1), (.075, .05), (.055, 0)],
             at=hs(.1, -.245, .9), dir=(.4, .15, 1), face=(.35, -1, .1), thick=.075, rim=.022, cup=.03, size=.88 * S)   # 厚一点的圆耳朵
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .14), both=True)
    m.add(e.part('ear', Skin(BODY, e.fill(DARK, [(-.04, .02), (-.05, .07), (-.03, .11), (0, .118), (.03, .11), (.05, .07), (.04, .02)])),
                 bone='ear.L', tris=180), both=True)

    # 脸：白眼珠的大眼睛，张嘴笑露舌头
    face(m, body, style='cute', at=hs(0, -.36, .84), size=(.086 * S, .10 * S), gap=.088 * S, iris=IRIS, pupil=INK, rim=INK,
         mouth='laugh', mouth_size=(.29, .13), mouth_dz=-.25, mouth_kw={'teeth': None}, cheek=None, skin_col=BODY)   # 不露牙条
    eyes_paint(m, iris=IRIS, pupil=INK, rim=INK, iris_r=.7, look=(-.06, -.04))          # 眼珠占眼睛七成
    m.add(face_draw(body, hs(0, -.4, .9), [                                                     # 眉毛
        ('line', [(-.105, .0), (-.08, .016), (-.055, .012)], .012, INK),
        ('line', [(.105, .0), (.08, .016), (.055, .012)], .012, INK)]))
    m.add(face_draw(body, hs(0, -.47, .765), [('oval', (-.03, 0, .012, .0085), INK), ('oval', (.03, 0, .012, .0085), INK)],
                    name='nose', direction=(0, -.55, .85)))                               # 鼻孔在嘴巴顶上
    return m
