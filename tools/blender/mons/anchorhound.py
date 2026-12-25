# 锚链犬：蓝色的瘦高猎犬——耷拉的大耳朵、浅色的脸和胸口、头顶三道黄纹、背上三道、前腿外侧各两道月牙、蓝领巾上一只黄锚、
# 细尾巴往后再高高翘起，外侧一道黄毛边。身子的尺寸全是从四面图（art/mon4/_ref）和原画上量的：
# 头占三成三，背在六成高，胸深、腰收，腿细长、爪子小。背是平的，孩子骑在肩后（和海狼船长一家）
from kit import *
from mons._mon34 import face_dense, lean_tracks, lift_lids, limit, navy_eye, quad_ride, side_marks, thin_decals, unfold, wrap_patch
from mons._hound34 import Clay, barrel, crescent, face_line, fang, glance, half_yellow, knot, lip_path, oval, ribbon, scarf, shank, sheet_part, soft_kneel, tuck_nose, under, widen_lids

BLUE, DEEP, PALE, YELL, INK = '#38a4ea', '#2a86cf', '#dcf4ff', '#ffc93c', '#0f2d50'
CLOTH, CLOTH2 = '#62b2ea', '#3f86c4'
# 身子：前后 y、背、肚、半宽
TRUNK = [(.225, .515, .375, .105), (.17, .562, .335, .132), (.08, .580, .318, .128), (-.01, .586, .298, .134), (-.10, .594, .275, .150),
         (-.19, .610, .270, .160), (-.27, .600, .292, .152), (-.335, .555, .365, .115)]
FORE = [(.110, -.205, .46, .086, .074), (.127, -.205, .34, .077, .067), (.137, -.208, .24, .064, .057), (.141, -.212, .15, .055, .053),
        (.144, -.216, .07, .053, .053)]
HIND = [(.100, .165, .44, .100, .074), (.118, .176, .33, .100, .072), (.131, .206, .262, .076, .062), (.138, .254, .212, .053, .054),
        (.142, .266, .165, .050, .052), (.144, .267, .07, .051, .052)]
# 尾巴：侧面剪影（前后 y, 高 z），先前边再后边；后边三撮毛尖
TURN = math.radians(33)          # 尾巴往他自己的右边歪一点（原画、背面图都是这样）
TAIL_LINE = [(-(y - .20) * 1.18 * math.sin(TURN), .20 + (y - .20) * 1.18 * math.cos(TURN), z)
             for y, z in ((.20, .505), (.29, .515), (.360, .580), (.384, .680), (.364, .775), (.322, .840))]


# 耳朵（横着：正 = 往前，竖着：从耳根往下）：上头窄、三分之二处最宽，前边微微一个 S，后下角一个尖 + 一道豁口
EAR = [(-.026, .000), (.012, -.008), (.038, .018), (.044, .070), (.046, .125), (.060, .185), (.066, .240), (.052, .292), (.022, .328), (-.014, .336),
       (-.048, .318), (-.070, .290), (-.078, .262, 1), (-.098, .280, 1), (-.112, .240), (-.110, .195), (-.096, .145), (-.077, .095), (-.056, .040)]


EAR_FRONT = [(.030, .022), (.035, .070), (.037, .125), (.046, .170)]


def head_stripes(c):
    """头顶三道黄纹：从额头越过头顶到后脑勺，两头尖"""
    out = []
    for x, a0, a1, w in ((0, 33, 152, .0260), (.060, 40, 140, .0220), (-.060, 40, 140, .0220)):
        P = []
        for t in np.linspace(0, 1, 9):
            a = math.radians(a0 + (a1 - a0) * t)
            p, _ = c.surface((x * (.80 + .35 * t), -.325, .83), (x * .5, -math.cos(a), math.sin(a)))
            P.append(tuple(float(v) for v in p) + (float(w * np.interp(t, [0, .18, .42, .7, 1], [.06, .62, 1, .8, .06])),))
        out.append(P)
    return out


def build():
    m = Mon('anchorhound', tex_size=480, gait='quad', energy=.86, heaviness=.65, tail_wag=1.1, ear_soft=.75, habit='tail_wag')
    quad_rig(m, hip=(0, .19, .45), chest=(0, -.20, .46), neck=(0, -.265, .665), top=(0, -.32, 1.0),
             legs=(.135, -.21, .245, .40), tail=[TAIL_LINE[0], TAIL_LINE[2], TAIL_LINE[4]])
    c = Clay(k=.03)
    barrel(c, TRUNK, ['body', 'body', 'spine2'])
    shank(c, FORE, 'leg.fl', 'leg.fl')
    shank(c, HIND, 'leg.bl', 'leg.bl', k=.035)
    PF, PB = (.067, .080, .050), (.065, .077, .048)
    pf, pb = (.146, -.236, .049), (.146, .243, .047)
    c.ell(pf, PF, bone='leg.fl', both=True, k=.022, name='paw.fl')
    c.ell(pb, PB, bone='leg.bl', both=True, k=.022, name='paw.bl')
    c.tube([(0, -.238, .55), (0, -.262, .63), (0, -.284, .71)], r=[.137, .131, .125], ry=[.158, .152, .138], up=(0, 1, 0), bone='neck',
           k=.035, name='neck')
    # 头：圆脑门、往前伸的嘴筒、两腮
    c.ell((0, -.322, .835), (.146, .158, .156), bone='head', name='head')
    c.ell((.066, -.375, .755), (.080, .098, .074), bone='head', both=True, k=.04, name='cheek.L')
    c.tube([(0, -.42, .757), (0, -.49, .745), (0, -.545, .745)], r=[.089, .079, .062], ry=[.104, .086, .068], bone='head', k=.035,
           name='muzzle')
    c.ell((0, -.466, .692), (.074, .086, .044), bone='head', k=.03, name='jaw')
    # 大耳朵：从头顶两侧垂到下巴，前边贴着脸、后边往外张
    e = flop_ear(m, c, EAR, at=(.114, -.268, .958), dir=(.62, .05, -.80), face=(.80, -.45, .40), thick=.054, rim=.013, cup=.008, bend=-37,
                 size=1.08, pad=.018, tip=.24)
    ids = lambda *n: [c.prim_id(q) for q in n]
    fp = ids('head', 'muzzle', 'jaw', 'cheek.L', 'cheek.R')
    paws = ids('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')
    toe = paw_toes(pf, PF, n=2) + paw_toes(pb, PB, n=2)
    # 背上三道：没有头和腿的身子上打点，条纹越过脊梁，到肚皮一半收尖
    cs = Clay(k=.03); barrel(cs, TRUNK, ['body'], bone='body')
    shank(cs, HIND, 'body', 'l', k=.035)
    back = side_marks(cs, [(-.085, 1., 86), (.018, 1.05, 92), (.118, 1., 92)], .44, a0=0., lean=.004, bow=.030, w=.0280)
    rings = [crescent(c, .138, -.210, .048, z, -22, 150, w) for z, w in ((.212, .0150), (.140, .0140))]
    # 脸：绕着头走的一圈（弧长, 高度）
    MASK = smooth_poly([(0, .842), (.030, .838), (.058, .812), (.088, .788), (.135, .786), (.185, .797), (.232, .785), (.254, .752), (.250, .705),
                        (.236, .655), (.226, .52), (0, .50)], sym=True)
    CHEST = [(0, .262), (.045, .270), (.085, .312), (.108, .372), (.118, .392, 1), (.120, .43), (.132, .455, 1), (.128, .52), (.10, .60), (0, .64)]
    skin = Skin(BLUE,
                gradient(DEEP, axis=(0, 0, -1), lo=-.40, hi=-.27, prim=ids('torso')),
                under(PALE, [(-.22, .30), (-.10, .325), (0, .345), (.09, .362), (.135, .355)], hw=.115, prim=ids('torso')),
                patch(PALE, shape='front', c=(0, -.12, 0), poly=smooth_poly(CHEST, sym=True), back_cut=.12, depth=0., prim=ids('torso', 'neck')),
                wrap_patch(PALE, MASK, axis=(0, -.32), R=.16, prim=fp + ids('neck')),
                *[patch(PALE, shape='front', c=(0, 0, 0), poly=oval(s * .057, .890, .021, .0135, -s * -38), back_cut=.1, depth=.6, prim=fp)
                  for s in (1, -1)],
                patch(PALE, shape='front', c=(0, .10, 0), dir=(0, 1, 0), poly=smooth_poly([(0, .436), (.034, .431), (.062, .412), (.079, .382), (.082, .348), (.074, .312), (.058, .278), (.030, .255), (0, .250)], sym=True),
                      back_cut=.10, depth=0., prim=ids('torso', 'leg.bl', 'leg.br')),
                tiger_stripes(YELL, head_stripes(c), width=.03, both=False, taper=False),
                tiger_stripes(YELL, back, width=.026, taper=False),
                tiger_stripes(YELL, rings, width=.024, taper=False),
                strokes(INK, toe, w=.0048, prim=paws))
    body = m.add(c.build('body', skin, tris=2300, face=False))
    face_line(body, fp, .55, nose=(0, -.560, .785), r=.090, thin=(-.46, .79, .20))
    n = Clay(k=.02)
    n.ell((0, -.576, .781), (.036, .028, .025), bone='head'); n.ell((0, -.578, .766), (.020, .024, .022), bone='head')
    m.add(tuck_nose(n.build('nose', Skin('#1b4d76', patch('#5f9cc0', shape='front', c=(0, 0, .789), r=(.020, .012, .0065), depth=.9)),
                            tris=90, voxel=.005, face=False), -.584, -.572, .55))
    face(m, body, style='bead', at=(0, -.32, .842), size=(.070, .092), gap=.084, tilt=0, iris='#4d86a6', pupil=INK, rim=INK,
         mouth=None, cheek=None, nose=None, brow=None, skin_col=BLUE)
    eyes_paint(m, navy_eye, slope=.55, cut=.50, line=.22, edge='#123354')
    # 嘴：绕着嘴筒的一条细带子，嘴角往上翘；人中一小竖；他右边一颗小黄牙
    lip = lip_path(c, -.44, [(-60, .748), (-55, .737), (-46, .723), (-32, .713), (-15, .714), (0, .724), (15, .714), (32, .713), (46, .723), (55, .737), (60, .748)])
    m.add(ribbon('mouth', c, lip, .0058, INK, n=26, tuck=.004))
    m.add(ribbon('mouth2', c, lip_path(c, -.44, [(0, .755), (0, .738), (0, .721)]), .0046, INK, n=3, taper=.8))
    m.add(fang('fang', c, -.44, -27, .712, .032, .0120, out=.004)).line = .55
    m.add(e.part('ear', Skin(BLUE, e.along(DEEP, .55, 1.0), e.line(DEEP, EAR_FRONT, .011, sides='front')), bone='ear.L', tris=240), both=True)
    # 领巾：脖子上一圈卷边（前低后高），前面垂一个尖，两边绕到脖子后面打结
    cb = Clay(k=.03); barrel(cb, TRUNK, ['body'], bone='body')
    cb.tube([(0, -.238, .55), (0, -.262, .63), (0, -.284, .71)], r=[.137, .131, .125], ry=[.158, .152, .138], up=(0, 1, 0), bone='neck', k=.035)
    scarf(m, body, cb, top=.578, low=.690, tip=.402, spread=78, band=.060, power=1.2, axis=((.36, -.16), (.50, -.20), (.60, -.24), (.70, -.27)), col=CLOTH,
          shade=CLOTH2, ink=INK, anchor=.80, anchor_at=.56,
          folds=((22, 165, .034, .026, .0055), (40, 120, .085, .042, .0050), (62, 172, .050, .046, .0035)),
          drop=('leg.fl', 'leg.fr'))
    knot(m, (0, -.112, .682), CLOTH, CLOTH2, (((.52, .56, .64), .122, .027, (-.2, 1, -.5)), ((-.66, .75, .02), .118, .027, (.6, .7, .5))))
    # 尾巴：照原画描的一弯月牙（横着 = 离尾根多远，竖着 = 高），尖上收成一个点；外沿三撮扁扁的毛尖。
    # 他右边那面黄蓝各一半，左边那面只有外沿一条锯齿黄边：从正后面看是一半蓝一半黄
    TF = (math.cos(TURN), math.sin(TURN), 0); ZB = .505
    out = [(-.010, .545), (.050, .548), (.104, .572), (.146, .618), (.170, .675), (.174, .728), (.164, .784), (.140, .846, 1), (.182, .816), (.210, .780),
           (.232, .728), (.240, .676), (.234, .618), (.212, .560), (.172, .514), (.120, .482), (.060, .466), (-.010, .462)]
    t = Puff([(p[0], p[1] - ZB) + tuple(p[2:]) for p in out], at=(0, .20, ZB), dir=(0, 0, 1), face=TF, thick=.056, rim=.007, puff_w=.040)
    flat = lambda a, z, w=0.: np.array([-a * math.sin(TURN), .20 + a * math.cos(TURN), z]) + np.array(TF) * w
    tufts = []
    for (a0, z0), (a1, z1), w, off in (((.212, .596), (.270, .684), .025, .006), ((.170, .528), (.254, .560), .026, -.004), ((.110, .488), (.190, .470), .023, .005)):
        p0, p1 = flat(a0, z0), flat(a1, z1, off); ln = float(np.linalg.norm(p1 - p0))
        tufts.append(Puff([(-w * .8, -.010), (w * .8, -.010), (w, ln * .25), (w * .52, ln * .64), (0, ln, 1), (-w * .42, ln * .62), (-w, ln * .22)], at=tuple(p0),
                          dir=tuple(p1 - p0), face=TF, thick=.020, rim=.006))
    yel = [(-.02, .488), (.082, .498), (.128, .514), (.150, .538), (.160, .566, 1), (.186, .586), (.208, .640), (.213, .694), (.196, .748), (.160, .812),
           (.146, .832), (.20, .86), (.32, .74), (.32, .50), (.20, .42), (-.02, .42)]
    teeth = [(q - ZB, d) for q, d in ((.462, .020), (.500, .012), (.530, .026), (.560, .010), (.600, .024), (.635, .008), (.680, .022), (.715, .008), (.755, .016),
                                      (.800, .008), (.846, .004))]
    tl = m.add(sheet_part('tail', [t] + tufts, Skin(BLUE, half_yellow(t, YELL, [(a, z - ZB) + tuple(r) for a, z, *r in yel], teeth)), TAIL_LINE, ['tail1', 'tail2'],
                     tris=400, voxel=.0050))
    # 三撮毛尖的描边收细：从正后面看，尖头正对着镜头，粗描边会圈成一个小黑环
    ends = np.array([flat(.270, .684, .006), flat(.254, .560, -.004), flat(.190, .470, .005)])
    dd = np.linalg.norm(np.asarray(tl.v, float)[:, None] - ends[None], axis=2).min(1)
    tl.line = .30 + .70 * np.clip((dd - .012) / .045, 0, 1)
    tex_dense(m, {'body': .84, 'ear*': .55, 'nose': .6, 'scarf': .5, 'tail': .8, 'bib': 1.15, 'knot*': .4})
    face_dense(m)
    lift_lids(m, 1.2, .003)
    widen_lids(m)
    for p in m.parts:                                # 眼睛贴紧一点：离脸太高，从侧后面看得见贴片的背面
        if p.name.startswith('eye'):
            p.v = np.asarray(p.v, float) - np.asarray(p.n, float) * .0015
    thin_decals(m, names=('lid', 'face_'))
    unfold(m)

    def fix(cw):
        lean_tracks(cw)
        if cw.name == 'idle':
            glance(cw, -28)
        if cw.name == 'cast':                                 # 仰头蓄力：别把脖子拉成一根白管子
            limit(cw, 'neck', pitch=(-5, 30)); limit(cw, 'head', pitch=(-20, 30))
        # 尾巴不往前甩到骑手背上：往前最多 3 度
        up = -9 if cw.name == 'run' else 0
        for b in ('tail1', 'tail2'):
            limit(cw, b, pitch=(-24, up), yaw=26)
        if cw.name == 'run':                                  # 跑起来后脑勺别仰到骑手怀里
            for b in ('head', 'spine2'):
                limit(cw, b, pitch=(-3, 30))
    return quad_ride(m, zt=.40, low=.24, swim_up=6, swim_z=.0, fix=fix, extra=soft_kneel(.24, .40))
