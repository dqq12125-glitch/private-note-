# 石幼崽：棕灰色、结实的小兽崽。灰嘴套和灰胸脯，额头一只棕角，尾巴往后翘、顶着三颗尖石；翅膀只在飞的时候张开
from kit import *
from mons._mon69b import weld, cone, spike, paint_eyes, wings2, flyer2, sharp_face
from mons._mon69c import nose_on

HIDE, SHADE, GRAY, GRAY2, HORN, HDARK, INK = '#70625c', '#5b4a42', '#b9b9b9', '#8f8f91', '#9a7a62', '#5f483a', '#2f1d15'
# 尾巴中线（x, y, z, 粗）：从屁股平着往后，再往上翘；几乎在正中
TAIL = [(0, .195, .415, .100), (-.004, .360, .370, .090), (-.010, .505, .382, .080), (-.016, .620, .452, .063), (-.019, .664, .545, .040),
        (-.017, .656, .640, .009)]
UNDER = [(0, (0, 0, -1)), (.45, (0, .25, -1)), (.72, (0, 1, -.45)), (1, (0, 1, 0))]


def build():
    m = Mon('stonecub', gait='quad', habit='look', energy=1.0, tail_wag=.7, ear_soft=.5, attack_style='lunge', plant=True)
    quad_rig(m, hip=(0, .19, .40), chest=(0, -.18, .43), neck=(0, -.235, .56), top=(0, -.30, .90),
             legs=(.150, -.180, .250, .34))
    t = Path(TAIL)
    bones = t.chain(m, 'tail', .10, 1., 3, parent='body')
    c = Clay(k=.040)
    # 身子：四面图侧面上背 .57、肚皮 .235；胸口到屁股只有 .62 长
    c.tube([(0, .170, .382), (0, -.01, .388), (0, -.200, .400)], r=[.158, .152, .172], ry=[.146, .170, .168],
           bones=['body', 'spine2'], name='trunk')
    c.ell((0, -.215, .400), (.160, .150, .172), bone='spine2', name='chest')
    # 脖子又粗又深，后脑勺一路斜到肩膀
    c.tube([(0, -.195, .46), (0, -.232, .56), (0, -.262, .65)], r=[.172, .158, .165], ry=[.176, .164, .150],
           bones=['spine2', 'neck', 'head'], up=(0, 1, 0), name='neck')
    c.ell((0, -.305, .722), (.213, .184, .166), bone='head', name='head', k=.030)
    c.box((0, -.392, .724), (.152, .086, .084), round=.072, bone='head', name='brow', k=.036)       # 眼睛这一面平一点：斜着看两只眼睛都看得全
    c.ell((0, -.375, .618), (.212, .172, .098), bone='head', name='muzzle', k=.060)       # 宽宽的嘴套连着两腮
    c.ell((0, -.484, .628), (.108, .084, .072), bone='head', name='snout', k=.045)
    PR = (.096, .096, .056)
    c.ell((.128, -.185, .335), (.088, .108, .130), bone='leg.fl', k=.030, both=True, name='arm.L')
    c.ell((.136, .195, .312), (.098, .122, .132), bone='leg.bl', k=.030, both=True, name='hip.L')
    pf = leg(c, (.146, -.185, .32), (.172, -.190, 0), r=(.090, .077), paw=PR, bone='leg.fl')
    pb = leg(c, (.142, .210, .32), (.160, .302, 0), knee=(.153, .270, .190), r=(.092, .064), paw=PR, bone='leg.bl')
    paws = [c.prim_id(n) for n in ('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')]
    front = [c.prim_id(k) for k in ('neck', 'chest', 'trunk')]
    heads = [c.prim_id(k) for k in ('head', 'muzzle', 'snout', 'brow', 'neck')]
    legs = [c.prim_id(n + s) for n in ('arm.', 'hip.') for s in 'LR'] + [c.prim_id(n) for n in ('leg.fl', 'leg.fr', 'leg.bl', 'leg.br')]
    skin = Skin(HIDE,
                gradient(SHADE, axis=(0, 0, -1), lo=-.22, hi=-.04, alpha=.3),
                # 胸脯：下巴往下一大块灰的，越往下越宽，圆圆的底
                patch(GRAY, shape='front', c=(0, 0, 0), prim=front, depth=-.12, back_cut=.05,
                      poly=smooth_poly([(0, .228), (.082, .252), (.126, .330), (.130, .410), (.112, .500), (.104, .580), (0, .60)], sym=True)),
                patch(GRAY2, shape='front', c=(0, 0, 0), prim=front, depth=-.12, back_cut=.05,
                      poly=smooth_poly([(0, .222), (.082, .246), (.122, .318, 1), (.070, .286), (0, .274)], sym=True)),
                patch(GRAY2, shape='front', c=(0, 0, 0), prim=front, depth=-.12, back_cut=.05,
                      poly=smooth_poly([(0, .468), (.068, .478), (.117, .508, 1), (.115, .620, 1), (0, .640)], sym=True)),       # 下巴投下来的影子
                patch(GRAY2, c=(0, .06, .225), r=(.170, .30, .088), prim=front),       # 肚子底下，侧面看得到一条
                # 嘴套和下腮是灰的，一直包到腮帮子后面；下沿一道深灰
                patch(GRAY, c=(0, -.440, .586), r=(.275, .180, .096), prim=heads, edge_col=GRAY2, edge_w=.004),

                strokes(INK, paw_toes(pf, PR, n=2) + paw_toes(pb, PR, n=2), w=.0056, prim=paws),
                strokes(INK, [[(-.058, -.490, .690), (-.034, -.520, .696), (-.010, -.530, .691)]], w=.0032, depth=.08, both=False, prim=heads),    # 鼻梁上一道浅褶
                spots('#a68f83', [(-.085, -.360, .880, .030)], both=False, stretch=(1.6, 1, .5)))
    body = m.add(c.build('body', skin, tris=2050, face=False, voxel=.008))
    face(m, body, style='bead', at=(0, -.48, .718), size=(.094, .102), gap=.104, iris='#ffffff', pupil=INK, rim=INK,
         mouth=None, cheek=None, nose=None, brow=None, skin_col=HIDE)
    paint_eyes(m, rim=INK, pupil='#2a1a14', shine='#40291f', p=(.09, .02), pr=(.52, .80), hi=(-.04, .30, .18))
    nose_on(m, body, (0, -.50, .650), .088, .054, '#70574a', '#a88c7c', INK)
    # 嘴：一道干净的波浪笑，左边一颗小三角牙正好挂在嘴线上
    m.add(face_draw(body, (0, -.55, .600), [
        ('fill', spike([(-.082, -.007), (-.044, -.015), (-.062, -.049)]), INK),
        ('fill', spike([(-.0755, -.0105), (-.0505, -.0150), (-.062, -.0395)]), '#ffffff'),
        ('line', [(-.108, .010), (-.098, .012), (-.086, .000), (-.058, -.014), (-.028, -.013), (0, -.002), (.026, -.012), (.054, -.013),
                  (.080, .000), (.092, .014)], .0082, INK)], offset=.0055))
    # 角：额头正中一只，根宽尖细，朝上微微往前
    m.add(cone('horn', [(0, -.390, .800), (0, -.440, .885), (0, -.478, .982)], [.054, .037, .003], HORN, 'head',
               bands=(HDARK, .80, .93), segs=9, samples=7))
    ear = Puff([(-.064, -.045), (-.064, .025), (-.046, .078), (-.018, .112), (.010, .112), (.038, .072), (.058, .020), (.054, -.045)],
               at=(.152, -.245, .796), dir=(.60, .20, .78), face=(.78, -.62, -.05), thick=.046, rim=.015, cup=.10, size=1.30)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(0, .11), both=True)
    m.add(ear.part('ear.L', Skin(HIDE, ear.fill('#54433b', [(-.036, .000), (-.036, .046), (-.012, .084), (.012, .078), (.034, .030), (.028, .000)],
                                               sides='front')), bone='ear.L', tris=150), both=True)
    tail = m.add(limb(body, [p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=bones, name='tail',
                      skin=Skin(HIDE, tube_belly(GRAY2, t, UNDER, width=70, edge=SHADE, edge_w=.006)),
                      tris=300, reach=.05, until=.28, voxel=.007))
    for i, (f, r, h) in enumerate(((.31, .052, .116), (.55, .046, .100), (.76, .036, .082))):
        a, nn = t.surf(f, (0, -.55, 1) if i < 2 else (0, -1, .55), .75)
        d = np.asarray(nn) * h + .012 * np.asarray(t.tan(f))
        a = np.asarray(a)
        m.add(weld(cone(f'spike{i}', [a - d * .30, a + d * .45, a + d * 1.0], [r, r * .66, .003], HORN, bones[0],
                        segs=7, samples=4), tail))
    tex_dense(m, {'spike*': .5, 'ear*': .7, 'horn': .7})
    wings2(m, body, (.050, -.185, .430), '#a68a78', '#54423a')
    sharp_face(m, body, lambda q: (q[:, 2] > .55) & (q[:, 1] < -.26))
    return flyer2(m, up=(.05, 0, .06))
