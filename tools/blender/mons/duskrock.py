# 暮岩兽：石幼崽长大一点。深灰、结实的猛兽，紫眼罩、一对弯角、灰胸脯，从后颈到尾巴尖一颗颗大小不一的石刺；翅膀只在飞的时候张开
from kit import *
from mons._mon69c import nose_on
from mons._mon69b import weld1, cone, spike, paint_eyes, wings2, flyer2, sharp_face, tuck

HIDE, SHADE, GRAY, GRAY2, HORN, HDARK, INK = '#50515a', '#383942', '#929193', '#727175', '#85685a', '#4f3b32', '#16131a'
PURPLE = '#6d3cf2'
TAIL = [(0, .225, .412, .106), (-.004, .390, .366, .096), (-.010, .545, .388, .088), (-.016, .665, .475, .070), (-.019, .690, .595, .046),
        (-.017, .635, .712, .008)]
UNDER = [(0, (0, 0, -1)), (.45, (0, .25, -1)), (.72, (0, 1, -.35)), (1, (0, 1, .3))]
# 后颈到屁股的石刺（y, 往上找皮的起点高, 高, 半宽, 往后歪）：后颈一颗、肩上两颗最大，往后越来越小
SPIKES = [(-.198, .60, .094, .044, .72), (-.088, .45, .108, .050, .42), (.040, .42, .138, .062, .40), (.166, .42, .088, .046, .38), (.268, .41, .068, .038, .38)]


def build():
    m = Mon('duskrock', gait='quad', habit='look', energy=.95, heaviness=1.1, tail_wag=.6, ear_soft=.4,
            attack_style='lunge', plant=True)
    quad_rig(m, hip=(0, .22, .41), chest=(0, -.19, .45), neck=(0, -.265, .59), top=(0, -.33, .92),
             legs=(.155, -.205, .280, .36))
    t = Path(TAIL)
    bones = t.chain(m, 'tail', .10, 1., 3, parent='body')
    c = Clay(k=.038)
    # 四面图侧面：背高 .585、肚皮 .245，肩膀比屁股高一截
    c.tube([(0, .195, .392), (0, .0, .405), (0, -.205, .425)], r=[.160, .152, .178], ry=[.146, .170, .178],
           bones=['body', 'spine2'], name='trunk')
    c.ell((0, -.235, .415), (.168, .155, .180), bone='spine2', name='chest')
    c.tube([(0, -.200, .48), (0, -.262, .59), (0, -.300, .70)], r=[.178, .152, .150], ry=[.186, .156, .118],
           bones=['spine2', 'neck', 'head'], up=(0, 1, 0), name='neck')
    c.ell((0, -.348, .760), (.180, .158, .146), bone='head', name='head', k=.028)
    c.box((0, -.428, .776), (.136, .080, .078), round=.066, bone='head', name='brow', k=.034)      # 戴眼罩的这一面平一点
    c.ell((0, -.390, .672), (.187, .152, .086), bone='head', name='jowl', k=.050)                   # 宽宽的下巴
    c.ell((0, -.478, .668), (.130, .112, .076), bone='head', name='snout', k=.045)
    PR = (.088, .094, .054)
    c.ell((.132, -.205, .355), (.092, .110, .138), bone='leg.fl', k=.028, both=True, name='arm.L')
    c.ell((.138, .222, .328), (.100, .128, .138), bone='leg.bl', k=.028, both=True, name='hip.L')
    pf = leg(c, (.150, -.205, .34), (.176, -.222, 0), r=(.090, .072), paw=PR, bone='leg.fl')
    pb = leg(c, (.146, .240, .34), (.166, .336, 0), knee=(.157, .302, .195), r=(.094, .063), paw=PR, bone='leg.bl')
    paws = [c.prim_id(n) for n in ('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')]
    front = [c.prim_id(k) for k in ('neck', 'chest', 'trunk')]
    heads = [c.prim_id(k) for k in ('head', 'brow', 'jowl', 'snout', 'neck')]
    # 眼罩（正面看的 x, z）：鼻梁上窄窄一条，两边各一瓣圆的，圆圆地收在耳朵前面
    MASK = [(0, .764), (.042, .748), (.074, .729), (.098, .724), (.116, .734), (.124, .780), (.116, .822), (.100, .834), (.072, .831),
            (.037, .803), (0, .792)]
    LOBE, FAT = ((.100, -.442, .780), (.084, .084, .064)), lambda q, w: [(x * (1 + w / .1), .779 + (z - .779) * (1 + w / .06)) for x, z in q]
    lobes = lambda col, w: [patch(col, c=(s * LOBE[0][0], *LOBE[0][1:]), r=tuple(v + w for v in LOBE[1]), prim=heads) for s in (1, -1)]
    band_ = lambda col, w: patch(col, shape='front', c=(0, 0, 0), prim=heads, depth=.34, back_cut=.05, poly=smooth_poly(FAT(MASK, w), sym=True))
    skin = Skin(HIDE,
                gradient(SHADE, axis=(0, 0, -1), lo=-.24, hi=-.04, alpha=.4),
                patch(GRAY, shape='front', c=(0, 0, 0), prim=front, depth=-.12, back_cut=.05,
                      poly=smooth_poly([(0, .235), (.088, .262), (.130, .345), (.134, .430), (.114, .530), (.108, .640), (0, .66)], sym=True)),
                patch(GRAY2, shape='front', c=(0, 0, 0), prim=front, depth=-.12, back_cut=.05,
                      poly=smooth_poly([(0, .230), (.088, .256), (.128, .334, 1), (.074, .306), (0, .294)], sym=True)),
                patch(GRAY2, shape='front', c=(0, 0, 0), prim=front, depth=-.12, back_cut=.05,
                      poly=smooth_poly([(0, .535), (.066, .545), (.118, .575, 1), (.112, .680, 1), (0, .690)], sym=True)),
                patch(GRAY2, c=(0, .06, .235), r=(.172, .32, .090), prim=front),
                patch(GRAY, c=(0, -.485, .655), r=(.250, .185, .088), prim=heads, edge_col=GRAY2, edge_w=.004),
                # 眼罩先垫一层大一圈的墨色，再盖紫的：两瓣绕到侧面也是圆的，边一样细
                band_(INK, .007), *lobes(INK, .007), band_(PURPLE, 0), *lobes(PURPLE, 0),
                strokes(INK, paw_toes(pf, PR, n=2) + paw_toes(pb, PR, n=2), w=.0062, prim=paws))
    body = m.add(c.build('body', skin, tris=1900, face=False, voxel=.008))
    face(m, body, style='bead', at=(0, -.51, .774), size=(.082, .070), gap=.088, iris='#ffffff', pupil=INK, rim=INK,
         mouth=None, cheek=None, nose=None, brow=None, skin_col=PURPLE)
    paint_eyes(m, rim=INK, pupil='#17141a', shine='#3a3740', p=(.06, .02), pr=(.47, .74), hi=(-.16, .16, .15), cut=.46, slope=.46, top=.17, line=.11,
               rx=.84)
    for p in m.parts:
        if p.name in ('eye.L', 'eye.R'): tuck(p, .0035)                 # 从背后看不到眼睛贴片的边
    nose_on(m, body, (0, -.52, .712), .098, .052, '#5a5450', '#89817c', INK)
    # 嘴：一道干净的线，两颗一样大的小三角牙正好挂在嘴线上
    tooth = lambda s: [('fill', spike([(s * .081, -.009), (s * .046, -.013), (s * .063, -.046)]), INK),
                       ('fill', spike([(s * .0755, -.0115), (s * .0515, -.0140), (s * .063, -.0375)]), '#ffffff')]
    m.add(tuck(face_draw(body, (0, -.58, .662), tooth(1) + tooth(-1) + [
        ('line', [(-.106, .014), (-.098, .011), (-.086, -.003), (-.060, -.013), (-.030, -.010), (0, .003), (.030, -.010), (.060, -.013),
                  (.086, -.003), (.098, .011), (.106, .014)], .0086, INK)], offset=.0056), .0062))
    # 一对角：根宽，往外鼓一下再往后上收尖
    m.add(cone('horn.L', [(.082, -.332, .838), (.118, -.326, .888), (.140, -.304, .930), (.129, -.268, .985)], [.044, .037, .024, .003], HORN, 'head',
               bands=(HDARK, .87, .97), segs=8, samples=7), both=True)
    ear = Puff([(-.060, -.045), (-.060, .020), (-.046, .068), (-.018, .116), (.004, .124), (.026, .086), (.050, .030), (.052, -.045)],
               at=(.140, -.268, .786), dir=(.68, .16, .72), face=(.80, -.60, -.05), thick=.044, rim=.014, cup=.10, size=1.16)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(0, .11), both=True)
    m.add(ear.part('ear.L', Skin(HIDE, ear.fill(SHADE, [(-.036, .000), (-.036, .046), (-.012, .086), (.012, .078), (.034, .030), (.028, .000)],
                                               sides='front')), bone='ear.L', tris=130), both=True)
    tail = m.add(limb(body, [p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=bones, name='tail',
                      skin=Skin(HIDE, tube_belly(GRAY2, t, UNDER, width=70, edge=SHADE, edge_w=.006)),
                      tris=290, reach=.05, until=.28, voxel=.007))

    def stone(nm, a, d, h, r, host):
        """一颗石刺：直立的叶子形，左右扁一点，尖上略往后；整颗跟着根部那块皮走"""
        s = cone(nm, [a - d * .035, a + d * h * .42, a + d * h + (0, .010, 0)], [r, r * .74, .003], HORN, 'spine2',
                 bands=(HDARK, a[2] - .02, a[2] + h * .5), segs=7, samples=4)
        v = np.asarray(s.v, float); v[:, 0] = a[0] + (v[:, 0] - a[0]) * .78; s.v = v.astype(np.asarray(s.v).dtype)
        m.add(weld1(s, host, a))
    for k, (y, z, h, r, lean) in enumerate(SPIKES):
        d = np.array([0, lean, 1.0]); d /= np.linalg.norm(d)
        p, _ = surface_at(body, (0, y, z), (0, .9, 1) if k == 0 else (0, 0, 1))
        stone(f'spike{k}', np.asarray(p, float), d, h, r, body)
    for k, (f, r, h) in enumerate(((.32, .042, .082), (.49, .040, .077), (.655, .035, .068), (.81, .028, .056))):
        a, nn = t.surf(f, (0, -.35, 1) if k == 0 else (0, -.8, 1) if k == 1 else (0, -1, .55), .80)
        stone(f'spike{k + 5}', np.asarray(a, float), unit(np.asarray(nn, float) + .25 * np.asarray(t.tan(f), float)), h, r, tail)
    tex_dense(m, {'spike*': .45, 'ear*': .6, 'horn*': .6})
    wings2(m, body, (.052, -.205, .455), '#8d7466', '#3b3033', span=.30)
    sharp_face(m, body, lambda q: (q[:, 2] > .60) & (q[:, 1] < -.27))
    return flyer2(m, up=(.05, 0, .06))
