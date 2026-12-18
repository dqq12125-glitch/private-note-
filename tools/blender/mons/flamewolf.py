# 炎狼王：火苗狗一家的最后一阶——深红色的大狼，脑袋外面一大团立体的桃色鬃毛（一圈一圈往后飘），
# 头上一对往外再往里勾的尖角，背上黄色虎斑、腿上两道黄弧，背上一排火、尾巴尖上一大团火（和火苗狗同一种火）
from kit import *

BODY, DARK, MANE, MANE2, HORN, INK = '#b62736', '#7d1a29', '#e8845a', '#c9634a', '#471c12', '#3a120c'
STRIPE, FACE, NOSE, IRIS, FIRE, CORE, FANG = '#fecb3d', '#fdb37f', '#5e2a22', '#b07a2a', '#fd651d', '#fec43d', '#fff4e2'

# 脸的外轮廓（一半，正面投过去）：一圈墨线把脸和鬃毛分开
FACE_OUT = [(0, .535), (.10, .545), (.17, .578), (.212, .63), (.222, .70), (.20, .77), (.15, .825), (.08, .858), (0, .868)]
# 额头的红色：盖住头顶，两眼中间往下尖到鼻梁，眼睛周围留桃色
RED_TOP = [(0, .695, 1), (.028, .74), (.065, .79), (.12, .805), (.18, .795), (.235, .77), (.26, .83), (.20, .93), (0, .96)]


def build():
    m = Mon('flamewolf', gait='quad', energy=.85, heaviness=.7, tail_wag=.7, ear_soft=.25, habit='tail_wag')
    tail = [(0, .30, .50), (-.01, .46, .56), (-.05, .535, .76)]                        # 两节就够（文件小一点）
    quad_rig(m, hip=(0, .22, .44), chest=(0, -.16, .46), neck=(0, -.23, .57), top=(0, -.34, .92),
             legs=(.13, -.17, .21, .36), tail=tail)

    c = Clay(k=.05)
    # 身子：又长又壮，胸口厚，背平
    c.tube([(0, .29, .43), (0, .12, .42), (0, -.04, .43), (0, -.16, .45)], r=[.17, .175, .18, .19], ry=[.16, .17, .17, .175],
           bones=['body', 'spine2'], name='torso')
    c.ell((.11, .21, .38), (.105, .16, .16), bone='leg.bl', both=True, k=.05, name='hip.L')
    # 鬃毛的大团：前后有厚度（从侧面看是一大团，不是一张盘子），下面一团包住胸口
    c.ell((0, -.13, .63), (.30, .25, .28), bone='neck', name='mane')
    c.ell((0, -.24, .44), (.24, .18, .20), bone='spine2', name='mane2')
    # 头：在鬃毛前面，嘴巴往前鼓，侧面看得出嘴筒
    c.ell((0, -.36, .70), (.235, .205, .20), bone='head', name='head')
    c.ell((.10, -.475, .625), (.11, .095, .08), bone='head', both=True, k=.04, name='cheek.L')
    c.ell((0, -.53, .645), (.10, .085, .07), bone='head', k=.03, name='muzzle')
    # 腿：粗，大爪子
    PR = (.095, .11, .066)
    pf = leg(c, (.13, -.17, .36), (.13, -.19, 0), r=(.105, .075), paw=PR, bone='leg.fl', name='leg.fl')
    pb = leg(c, (.13, .21, .36), (.13, .22, 0), r=(.11, .075), paw=PR, bone='leg.bl', name='leg.bl')
    # 鬃毛一绺一绺：三圈，前一圈围着脸、后两圈越来越往后，尖都往外、往后飘；单双号两种颜色
    mn, mn2 = ['mane', 'mane2'], []
    rings = [((0, -.30, .665), (.262, .242), 'head', (10, 170, 7), .075, .082, .05),
             ((0, -.17, .63), (.30, .28), 'neck', (22, 160, 6), .085, .088, .09),
             ((0, -.04, .60), (.255, .24), 'spine2', (32, 136, 4), .08, .08, .11)]
    for ri, (cc, (rx, rz), bn, (a0, a1, n), L, r, back) in enumerate(rings):
        for i, a in enumerate(np.linspace(a0, a1, n)):
            a += 7 * (ri % 2)
            o = np.array([math.sin(math.radians(a)), 0, math.cos(math.radians(a))])
            b = np.asarray(cc) + o * np.array([rx, 0, rz])
            d = unit(o + np.array([0, back / L * .9, -.25]))
            tp = b + d * L
            nm = f'mn{ri}{i}.L'
            lock(c, [tuple(b - o * .045), tuple(b + d * L * .5 + o * .012), tuple(tp)], r, bone=bn, both=True, name=nm, k=.04,
                 tip=.026)
            mn.extend([nm, nm[:-1] + 'R'])
    # 头顶的鬃毛盖到额头上（在两只角中间），几绺往前翘
    for nm, pts, r in (('tuft', [(0, -.27, .86), (0, -.32, .935), (.01, -.39, .94)], .062),
                       ('tuft2.L', [(.045, -.26, .855), (.055, -.30, .915), (.075, -.36, .915)], .048)):
        lock(c, pts, r, bone='head', name=nm, both=nm != 'tuft', k=.03, tip=.016)
        mn.extend([nm] + (['tuft2.R'] if nm != 'tuft' else []))
    # 胸口垂下来的毛尖
    for i, (x, z, l) in enumerate([(0, .31, .08), (.08, .325, .075), (.15, .36, .065)]):
        nm = f'chf{i}.L' if x > 0 else 'chf0'
        lock(c, [(x, -.37, z + .07), (x * 1.06, -.41, z + .01), (x * 1.1, -.40, z - l * .8)], .066, bone='spine2', both=x > 0,
             name=nm, k=.045, tip=.024)
        mn2.extend([nm] + ([nm[:-1] + 'R'] if x > 0 else []))

    # 耳朵：三角，在角的外面
    e = Puff([(0, 0), (.07, .015), (.09, .06), (.055, .16), (.010, .23, 1), (-.025, .15), (-.05, .06), (-.055, .02)],
             at=(.195, -.30, .80), dir=(.45, .05, 1), face=(.35, -1, .05), thick=.05, rim=.014, cup=.03, size=.85)
    m.bone('ear.L', 'head', e.at(0, .02), e.at(.010, .22), both=True)
    c.cone(e.at(.004, -.01, -.03), e.at(.010, .20, -.01), .05, .007, bone='ear.L', both=True, k=.02, name='earback.L')

    fp = [c.prim_id(n) for n in ('head', 'cheek.L', 'cheek.R', 'muzzle')]
    paws = [c.prim_id(n) for n in ('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')]
    toe = paw_toes(pf, PR, n=3) + paw_toes(pb, PR, n=3)
    # 黄色虎斑：身子侧面斜着三道；每条腿外面两道长长的弧（绕到前面）
    back = [band(c, y, .32, .60, lean=-.05, n=5, w=.026) for y in (.0, .12, .24)]
    legs = []
    for y, z in ((-.19, .245), (-.19, .125), (.22, .255), (.22, .135)):
        P = on_skin(c, [(.26, y + .085, z + .035), (.28, y + .02, z + .015), (.24, y - .06, z - .002), (.15, y - .11, z - .012),
                        (.08, y - .10, z - .015)])
        legs.append([p + (w,) for p, w in zip(P, (.012, .022, .024, .02, .01))])
    skin = Skin(BODY,
                patch(FACE, shape='front', c=(0, 0, 0), poly=smooth_poly(FACE_OUT, sym=True), back_cut=.05, prim=fp,
                      edge_col=INK, edge_w=.0075),
                patch(BODY, shape='front', c=(0, 0, 0), poly=smooth_poly(RED_TOP, sym=True), back_cut=.05, prim=fp),
                gradient(FACE, axis=(0, 0, -1), lo=-.65, hi=-.625, prim=fp),            # 下巴底下也是桃色
                patch(FACE, shape='ell', c=(0, -.08, .25), r=(.15, .22, .09), prim=[c.prim_id('torso')]),   # 肚皮
                tiger_stripes(STRIPE, back, width=.028),
                tiger_stripes(STRIPE, legs, width=.024),
                prim_color([c.prim_id(n) for n in mn], MANE),
                prim_color([c.prim_id(n) for n in mn2], MANE),
                gradient(MANE2, axis=(0, 1, 0), lo=-.16, hi=.04, prim=[c.prim_id(n) for n in mn + mn2]),
                gradient(DARK, axis=(0, 0, -1), lo=-.30, hi=-.18, prim=[c.prim_id('torso')]),
                strokes(INK, toe, w=.0055, prim=paws))
    body = m.add(c.build('body', skin, tris=1460, face=False))

    # 一对弯角：从头顶往上、往外，再往里勾，尖细，尖上颜色浅
    bent_horn(m, [(.082, -.335, .855), (.122, -.335, .92), (.152, -.34, .975), (.152, -.35, 1.02), (.128, -.365, 1.05)],
              [.048, .04, .028, .014, .003], Skin(HORN, tip('#9a6a50', start=.68, soft=.12)), segs=8, samples=10)

    # 尾巴：粗，往后再往上，尖上一大团火（和火苗狗的一样）
    m.add(limb(body, [(0, .27, .48), (0, .40, .52), (-.02, .48, .60), (-.04, .53, .72), (-.05, .535, .80)],
               r=[.085, .072, .062, .054, .046], bones=['tail1', 'tail2'], skin=Skin(BODY), tris=130, name='tail',
               reach=.05, until=.3))
    fire(m, (-.05, .535, .74), dir=(0, .05, 1), face=(.5, -.85, 0), size=.36, kind='tall', bone='tail2', outer=FIRE,
         core=CORE, tris=220, cross=.75)
    # 背上一排火：在鬃毛后面，侧面看是一整排舌头，前后看是一团
    fire(m, (0, .10, .575), dir=(0, .1, 1), face=(1, 0, 0), size=.30, kind='row', bone='body', outer=FIRE, core=CORE,
         thick=.10, name='backfire', flip=True, tris=200, cross=.55)

    # 脸：眼睛往下压、坏笑；嘴角一颗暖白的尖牙
    face(m, body, style='fierce', at=(0, -.36, .725), size=(.122, .108), gap=.112, iris=IRIS, pupil=INK, rim=INK,
         mouth=None, cheek=None, nose=None, brow='angry', brow_col=INK, skin_col=FACE)
    m.add(face_draw(body, (0, -.58, .655), [
        ('fill', [(-.045, .022), (-.03, .03), (.03, .03), (.045, .022), (.02, -.006), (0, -.014), (-.02, -.006)], NOSE),
        ('line', [(-.045, .022), (-.03, .03), (.03, .03), (.045, .022), (.02, -.006), (0, -.014), (-.02, -.006),
                  (-.045, .022)], .004, INK),
        ('line', [(0, -.012), (0, -.026)], .005, INK),
        ('line', [(-.075, -.010), (-.045, -.040), (-.018, -.036), (0, -.026)], .008, INK),
        ('line', [(.085, -.004), (.052, -.040), (.020, -.037), (0, -.026)], .008, INK)]))
    m.add(lit(face_draw(body, (0, -.58, .655), [('fill', [(.038, -.04), (.074, -.034), (.058, -.092)], FANG),
                                                 ('line', [(.038, -.04), (.058, -.092), (.074, -.034)], .0045, INK)],
                        name='fang', n=4, offset=.0048), .55))

    # 耳朵正面桃色
    m.add(e.part('ear', Skin(BODY, e.fill(MANE, [(-.012, .04), (.05, .045), (.065, .08), (.035, .16), (.01, .20, 1), (-.02, .15),
                                                 (-.035, .07)], sides='front')),
                 bone='ear.L', tris=84), both=True)
    return m
