# 山峰小龙：蓝紫色的小龙宝宝，梨形的头、细脖子、灰色独角，浅蓝的眼圈和胸腹，额头几滴水珠斑，张嘴笑；尾巴往后翘上去
from kit import *
from mons._mon69b import cone, ringed, paint_eyes, wings2, flyer2, sharp_face, tuck

BODY, DEEP, PALE, SHADE, INK, DOT, GREY = '#6a69bd', '#504f9f', '#cfe5fb', '#9cc0de', '#1b1a46', '#7fe3f6', '#a9adc0'
TAIL = [(0, .140, .246, .098), (-.004, .305, .214, .088), (-.010, .465, .212, .077), (-.016, .580, .272, .062), (-.019, .622, .376, .043),
        (-.016, .594, .492, .009)]
UNDER = [(0, (0, 0, -1)), (.45, (0, .3, -1)), (.72, (0, 1, -.35)), (1, (0, 1, .3))]


def build():
    m = Mon('peakling', gait='quad', habit='look', energy=1.08, tail_wag=.7, attack_style='lunge', plant=True)
    quad_rig(m, hip=(0, .150, .270), chest=(0, -.170, .300), neck=(0, -.245, .440), top=(0, -.300, .870),
             legs=(.105, -.200, .160, .235))
    t = Path(TAIL)
    bones = t.chain(m, 'tail', .08, 1., 3, parent='body')
    c = Clay(k=.034)
    # 四面图侧面：背高 .43、一路斜到尾巴；肚皮 .135
    c.tube([(0, .165, .238), (0, .020, .276), (0, -.150, .288)], r=[.136, .142, .146], ry=[.100, .140, .143],
           bones=['body', 'spine2'], name='trunk')
    c.ell((0, -.212, .300), (.132, .150, .152), bone='spine2', name='chest')
    c.tube([(0, -.200, .345), (0, -.246, .450), (0, -.268, .560)], r=[.128, .097, .104], ry=[.118, .086, .108],
           bones=['spine2', 'neck', 'head'], up=(0, 1, 0), name='neck')
    c.ell((0, -.282, .706), (.186, .172, .156), bone='head', name='head', k=.030)
    c.ell((.108, -.300, .616), (.103, .132, .088), bone='head', name='cheek.L', k=.050, both=True)        # 两腮：头是梨形的，最宽在这儿
    c.box((0, -.382, .698), (.146, .078, .080), round=.066, bone='head', name='brow', k=.034)
    c.ell((0, -.432, .622), (.106, .112, .064), bone='head', name='snout', k=.026)                          # 圆圆的上嘴
    c.ell((0, -.400, .545), (.128, .108, .055), bone='head', name='jaw', k=.026)                            # 真的下巴，在嘴下面托着
    PR = (.069, .084, .047)
    c.ell((.092, -.190, .238), (.060, .078, .092), bone='leg.fl', k=.024, both=True, name='arm.L')
    c.ell((.118, .128, .208), (.076, .100, .100), bone='leg.bl', k=.026, both=True, name='hip.L')
    pf = leg(c, (.100, -.202, .24), (.128, -.222, 0), r=(.067, .058), paw=PR, bone='leg.fl')
    pb = leg(c, (.122, .140, .22), (.152, .160, 0), knee=(.146, .162, .120), r=(.074, .058), paw=PR, bone='leg.bl')
    paws = [c.prim_id(n) for n in ('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')]
    front = [c.prim_id(k) for k in ('neck', 'chest', 'trunk')]
    heads = [c.prim_id(k) for k in ('head', 'snout', 'brow', 'cheek.L', 'cheek.R', 'neck')]
    jaw = [c.prim_id(k) for k in ('jaw', 'cheek.L', 'cheek.R', 'neck', 'head', 'snout')]
    faces = [c.prim_id(k) for k in ('head', 'brow', 'cheek.L', 'cheek.R')]
    # 眼圈：一颗椭球切出来的圆边，绕到侧面也不断
    ring = lambda s: patch(PALE, c=(s * .108, -.410, .698), r=(.068, .130, .079), prim=faces + [c.prim_id('snout')])
    # 嘴角往两边拉开的笑线（正面看的 x, z），正好压在上嘴唇和浅色下巴的交界上
    SMILE = [(.070, .5800), (.092, .5885), (.114, .6000), (.130, .6130), (.137, .6270)]
    smile = [tuple(np.asarray(c.surface((x, -.25, z), (0, -1, 0))[0], float)) for x, z in SMILE]

    skin = Skin(BODY,
                gradient(DEEP, axis=(0, 0, -1), lo=-.20, hi=-.05, alpha=.8),
                # 胸腹：下巴底下一条，往下变宽，圆圆的底，接着肚皮
                patch(PALE, shape='front', c=(0, 0, 0), prim=front, depth=-.14, back_cut=.03,
                      poly=smooth_poly([(0, .135), (.070, .152), (.102, .215), (.106, .290), (.090, .375), (.078, .450), (.090, .540), (0, .56)], sym=True)),
                patch(SHADE, shape='front', c=(0, 0, 0), prim=front, depth=-.14, back_cut=.03,
                      poly=smooth_poly([(0, .130), (.070, .147), (.103, .220, 1), (.060, .198), (0, .190)], sym=True)),
                patch(SHADE, shape='front', c=(0, 0, 0), prim=front, depth=-.14, back_cut=.03,
                      poly=smooth_poly([(0, .422), (.045, .430), (.084, .458, 1), (.100, .560, 1), (0, .575)], sym=True)),       # 下巴投下来的影子
                patch(SHADE, c=(0, .02, .150), r=(.150, .26, .062), prim=front),                                                  # 肚皮，侧面看得到一条
                # 下巴和两腮的浅蓝：从嘴角底下一直包到腮帮子后面
                patch(PALE, c=(0, -.400, .546), r=(.262, .182, .068), prim=jaw, edge_col=SHADE, edge_w=.005),
                # 上嘴唇以上是蓝紫的，下边正好压在嘴线上
                patch(BODY, shape='front', c=(0, 0, 0), prim=jaw, depth=-.20, back_cut=.03,
                      poly=smooth_poly([(0, .562), (.040, .568), (.070, .580), (.092, .5885), (.114, .600), (.132, .614), (.160, .624), (.160, .668),
                                        (.094, .690), (0, .690)], sym=True)),
                ring(1), ring(-1),
                strokes(INK, [smile], w=.0052, dir=(.5, -.86, 0), depth=.03, prim=jaw, both=False),
                strokes(INK, [[(-x, y, z) for x, y, z in smile]], w=.0052, dir=(-.5, -.86, 0), depth=.03, prim=jaw, both=False),
                strokes(INK, paw_toes(pf, PR, n=2) + paw_toes(pb, PR, n=2), w=.0054, prim=paws))
    body = m.add(c.build('body', skin, tris=2060, face=False, voxel=.0075))
    face(m, body, style='bead', at=(0, -.46, .690), size=(.098, .112), gap=.105, iris='#ffffff', pupil=INK, rim=INK,
         mouth=None, cheek=None, nose=None, brow=None, skin_col=PALE)
    paint_eyes(m, rim=INK, pupil='#29265c', shine='#4a4790', shade='#dbe6f5', p=(.10, .06), pr=(.57, .74), hi=(-.10, .30, .21), line=.10, top=.15)
    # 额头：正中一颗大水滴，两边各一颗斜着，底下一小点；两粒小灰点
    drop = lambda x, z, w, h, a=0.: ('fill', [(x + math.cos(a) * u * w - math.sin(a) * v * h, z + math.sin(a) * u * w + math.cos(a) * v * h)
                                              for u, v in ((0, 1.), (.70, .72), (1., .20), (.62, -.42), (.10, -1.), (-.10, -1.), (-.62, -.42), (-1., .20),
                                                           (-.70, .72))], DOT)
    m.add(face_draw(body, (0, -.52, .733), [drop(0, .006, .0145, .030), drop(-.036, .014, .0095, .019, .62), drop(.036, .014, .0095, .019, -.62),
                                            ('oval', (0, -.045, .0070, .0090), DOT), ('oval', (-.023, -.020, .0064, .0064), GREY),
                                            ('oval', (.023, -.020, .0064, .0064), GREY)], name='marks', dense=2.0))
    # 两腮：两滴斜着的水珠、两粒灰点
    for s in (1, -1):
        m.add(face_draw(body, (s * .190, -.350, .622), [drop(-s * .000, .012, .0095, .0170, s * -.9), drop(-s * .004, -.012, .0080, .0150, s * -1.45),
                                                        ('oval', (s * .016, .038, .0062, .0062), GREY), ('oval', (-s * .026, .000, .0058, .0058), GREY)],
                        name='cheek.' + 'RL'[s > 0], direction=(s * .80, -.60, 0), dense=2.0))
    # 嘴：上嘴唇底下张开的小嘴，亮粉舌头占下半边；嘴角各一道细弯线
    m.add(tuck(face_draw(body, (0, -.56, .562), [
        ('fill', [(-.080, .023), (-.042, .011), (0, .008), (.042, .011), (.080, .023), (.066, -.014), (.032, -.036), (0, -.040), (-.032, -.036), (-.066, -.014)],
         INK),
        ('fill', [(-.070, .0155), (-.040, .005), (0, .002), (.040, .005), (.070, .0155), (.057, -.012), (.028, -.030), (0, -.033), (-.028, -.030), (-.057, -.012)],
         '#7d2c40'),
        ('fill', [(-.052, -.010), (-.024, -.002), (0, -.007), (.024, -.002), (.052, -.010), (.027, -.028), (0, -.032), (-.027, -.028)], '#f07f80')],
        offset=.0045), .0040))
    m.add(face_draw(body, (0, -.56, .636), [('oval', (-.042, 0, .0100, .0068), INK), ('oval', (.042, 0, .0100, .0068), INK),
                                            ('line', [(-.030, .030), (0, .035), (.030, .030)], .0060, INK)], name='nostril', dense=2.0))
    # 灰独角：左半边亮一点，三道细细的深环
    m.add(ringed(cone('horn', [(0, -.372, .806), (0, -.402, .900), (0, -.440, 1.0)], [.053, .036, .003], '#b4bac4', 'head', segs=10, samples=8),
                 '#adb3be', '#dde1e8', INK, at=(.34, .57, .78)))
    m.add(limb(body, [p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=bones, name='tail',
               skin=Skin(BODY, tube_belly(SHADE, t, UNDER, width=66, edge=INK, edge_w=.004)),
               tris=300, reach=.05, until=.28, voxel=.006))
    tex_dense(m, {'horn': 1.5})
    wings2(m, body, (.042, -.160, .330), '#8f90dc', '#40408c', span=.26)
    sharp_face(m, body, lambda q: (q[:, 2] > .47) & (q[:, 1] < -.225))
    return flyer2(m, up=(.04, 0, .05), head=6)
