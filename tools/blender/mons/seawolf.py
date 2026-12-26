# 海狼船长：锚链犬长大了——高高瘦瘦、神气的蓝色海狮狼：宽宽的浅色狮子脸、压得低低的眉、宽鼻梁、黄眼角、嘴边两颗小黄牙；
# 一大团软软的鬃毛（头顶往后梳、脸边往下垂、后颈三层往后飘、胸前垂到腿间），里面夹几丝黄；黄膜的鱼鳍耳朵，
# 蓝领巾黄锚，背上三道、屁股两道、腿上月牙形的黄纹，一条细尾巴往上翘，尖上一片大大的黄尾鳍。
# 身子的尺寸从四面图（art/mon4/_ref）和原画上量：背在五成五高、肚子收到三成、腿细长。鬃毛只到肩膀，后面的背平平的好骑
from kit import *
from mons._mon34 import face_dense, lean_tracks, lift_lids, limit, quad_ride, side_marks, thin_decals
from mons._hound34 import (Clay, barrel, crescent, cull_hidden, drop_specks, face_line, fang, fur_tone, glance, line_near, lion_eye2, clear_of, clear_popup, lip_path, lock, lock_line, ribbon, same_sides, scarf, shank,
                           sharp_tips, soft_kneel, split_under, tip_points, tuck_nose, under, unfold_best, unit)
from kit.paint import smoothstep

BLUE, DEEP, PALE, YELL, INK = '#2f8ad2', '#2069ad', '#d9f3fe', '#ffc93c', '#0c2748'
MANE, MANE2, DARK, SEAM = '#3a9de2', '#2f8dd5', '#2272b8', '#123f73'
LIGHT = '#4aa6e6'
CLOTH, CLOTH2 = '#7dbfe6', '#4685bd'
TRUNK = [(.232, .500, .365, .112), (.17, .553, .322, .138), (.08, .574, .300, .130), (-.01, .580, .276, .134), (-.10, .578, .256, .146),
         (-.19, .565, .250, .156), (-.27, .555, .280, .148), (-.33, .520, .345, .112)]
FORE = [(.110, -.195, .44, .090, .078), (.123, -.195, .33, .084, .072), (.131, -.196, .24, .076, .064), (.136, -.205, .15, .063, .059),
        (.138, -.211, .07, .060, .059)]
HIND = [(.102, .182, .42, .104, .082), (.120, .198, .325, .102, .078), (.129, .236, .258, .075, .067), (.134, .284, .208, .053, .058),
        (.136, .298, .162, .050, .056), (.137, .301, .07, .053, .056)]
TAIL = [(0, .215, .460), (0, .287, .474), (-.016, .338, .520), (-.036, .361, .587), (-.050, .365, .652), (-.058, .366, .690)]
# 脸的边（正面看，左右一样）：额头一个尖往下，两腮和下巴有毛尖
FACE = [(0, .792, 1), (0.027, .812), (0.045, .824), (0.050, .806, 1), (0.079, .828, 1), (0.097, .800), (0.110, .772, 1), (0.106, .752), (0.131, .706, 1),
        (0.113, .700), (0.121, .664, 1), (0.103, .662), (0.101, .632, 1), (0.072, .624), (0.050, .600), (0.041, .578, 1), (0.031, .588), (0.018, .562, 1), (0, .572)]


def rump_marks(c, items):
    """屁股、后腿上的条纹：(前后 y, 起处高, 止处高, 从背后 a0 度绕到外侧 a1 度, 半宽)"""
    out = []
    for y, z0, z1, a0, a1, w in items:
        P = []
        for t in np.linspace(0, 1, 9):
            a = math.radians(a0 + (a1 - a0) * t)
            p, _ = c.surface((.105, y, z0 + (z1 - z0) * t), (math.sin(a), math.cos(a), 0))
            P.append(tuple(float(v) for v in p) + (float(w * np.interp(t, [0, .3, .6, 1], [.55, 1, .8, .05])),))
        out.append(P)
    return out


# ---- 鬃毛 ----  一绺 = (名字, 根…尖 4 个点, 半宽, 半厚, 朝外的方向, 骨头, 颜色)；都写他自己的左边（+X），正中的不翻。
# 三层分成三个零件，每层自己有轮廓线（和四面图一样）：脸边这一圈（和脸一块）、后面披下来的一大团、头顶往后梳的
RUFF = [      # 脸边一圈：从腮边往下，下边是一个 V，正中最低
    ('r0', [(0, -.430, .615), (0, -.454, .560), (0, -.452, .510), (0, -.428, .458)], .050, .034, (0, -1, .15), 'neck', 0),
    ('r1', [(.046, -.420, .640), (.076, -.442, .580), (.086, -.428, .530), (.090, -.386, .474)], .050, .036, (.25, -1, .1), 'neck', 0),
    ('r2', [(.098, -.385, .690), (.142, -.396, .625), (.156, -.370, .580), (.164, -.308, .530)], .050, .036, (.75, -1, .1), 'neck', 0),
    ('r3', [(.122, -.345, .755), (.180, -.330, .700), (.198, -.300, .655), (.212, -.240, .602)], .050, .036, (1, -.6, .1), 'neck', 0),
    ('r4', [(.130, -.318, .800), (.182, -.306, .752), (.206, -.268, .712), (.230, -.200, .660)], .046, .034, (1, -.3, .1), 'neck', 0)]
BACK = [      # 后面一大团：上层从头顶一路披下来，下层从它底下露出来；毛尖高低错开，往外撩
    ('t1', [(-.010, -.300, .925), (-.022, -.205, .938), (-.026, -.155, .932), (-.030, -.086, .918)], .062, .030, (0, .1, 1), 'neck', 0),
    ('t2', [(.012, -.225, .950), (.024, -.143, .905), (.022, -.080, .855), (.018, -.008, .816)], .070, .032, (0, .8, 1), 'neck', 0),
    ('u0', [(-.012, -.158, .900), (-.028, -.084, .820), (-.030, -.046, .760), (-.026, .014, .700)], .070, .032, (0, 1, .5), 'neck', 0),
    ('u2.L', [(.070, -.190, .930), (.124, -.122, .850), (.136, -.082, .780), (.150, -.030, .722)], .068, .034, (.5, 1, .6), 'neck', 0),
    ('u2.R', [(-.070, -.190, .930), (-.124, -.122, .845), (-.140, -.080, .770), (-.158, -.032, .700)], .068, .034, (-.5, 1, .6), 'neck', 0),
    ('u1.L', [(.100, -.225, .895), (.158, -.190, .810), (.204, -.182, .728), (.278, -.136, .656)], .066, .034, (1, .35, .4), 'neck', 0),
    ('u1.R', [(-.100, -.225, .895), (-.158, -.190, .815), (-.204, -.182, .738), (-.274, -.134, .674)], .066, .034, (-1, .35, .4), 'neck', 0),
    ('l0', [(.010, -.108, .800), (.022, -.062, .715), (.024, -.042, .660), (.030, .012, .604)], .070, .030, (0, 1, .1), 'neck', 2),
    ('l2.L', [(.100, -.138, .800), (.142, -.094, .700), (.146, -.068, .640), (.166, -.016, .586)], .066, .032, (.7, 1, .1), 'neck', 2),
    ('l2.R', [(-.100, -.138, .800), (-.142, -.094, .690), (-.144, -.070, .625), (-.158, -.020, .570)], .066, .032, (-.7, 1, .1), 'neck', 2),
    ('l1.L', [(.140, -.200, .780), (.190, -.186, .690), (.206, -.166, .620), (.258, -.126, .550)], .068, .032, (1, .4, 0), 'neck', 2),
    ('l1.R', [(-.140, -.200, .780), (-.190, -.186, .695), (-.206, -.166, .630), (-.256, -.124, .564)], .068, .032, (-1, .4, 0), 'neck', 2)]
CHEST = [
    ('d0', [(0, -.334, .400), (0, -.366, .320), (.004, -.362, .270), (.008, -.340, .214)], .072, .032, (0, -1, 0), 'spine2', 1),
    ('d1', [(.078, -.330, .420), (.110, -.343, .345), (.118, -.327, .290), (.124, -.294, .235)], .062, .032, (.35, -1, 0), 'spine2', 0),
    ('d2', [(.128, -.290, .480), (.170, -.284, .405), (.180, -.262, .350), (.192, -.226, .292)], .060, .032, (1, -.7, 0), 'spine2', 1),
    ('d3', [(.140, -.210, .530), (.182, -.196, .460), (.192, -.172, .410), (.206, -.134, .350)], .058, .030, (1, 0, 0), 'spine2', 0)]
CROWN = [     # 头顶：从额头往上、往后梳成一个大背头，毛尖都朝后，只从头顶露出一点点；发根一绺高一绺低，额头上是锯齿不是一道直边
    ('c0', [(-.006, -.412, .800), (-.018, -.450, .866), (-.004, -.412, .942), (.030, -.330, 1.002)], .052, .035, (0, -1, .6), 'head', 0),
    ('c1', [(.040, -.406, .818), (.064, -.422, .872), (.076, -.344, .955), (.070, -.200, 1.012)], .046, .034, (.6, -1, .8), 'head', 0),
    ('c2', [(-.044, -.404, .816), (-.072, -.430, .864), (-.084, -.398, .932), (-.060, -.306, .996)], .042, .031, (-.6, -1, .7), 'head', 0),
    ('c3', [(-.074, -.364, .838), (-.100, -.360, .880), (-.100, -.282, .944), (-.066, -.150, .996)], .044, .033, (-1, -.4, .8), 'head', 0),
    ('c4', [(.084, -.352, .838), (.100, -.338, .872), (.108, -.260, .920), (.112, -.144, .950)], .040, .032, (1, -.4, .8), 'head', 1)]
TUFT = [('t0', [(.116, -.140, .352), (.132, -.114, .295), (.140, -.096, .262), (.148, -.072, .228)], .036, .024, (1, .4, 0), 'leg.fl', 1)]
TONE = ('#3798df', '#318ed7', '#2a7fc7', '#338fd6')


def put_locks(c, table, k=.024, both=True):
    for n, pts, w, th, up, bone, _ in table:
        mid = abs(pts[1][0]) < .001 or n[-2:] in ('.L', '.R')
        lock(c, pts, w, th, bone, n if mid or not both else n + '.L', up, k=k, both=both and not mid)


def lock_names(table, both=True):
    out = {}
    for n, pts, *_, t in table:
        if abs(pts[1][0]) < .001 or not both or n[-2:] in ('.L', '.R'):
            out[n] = TONE[t]
        else:
            out[n + '.L'] = out[n + '.R'] = TONE[t]
    return out


def streak(c, table, name, a0, a1, off, w, side=1, bow=.006):
    n, pts, _, th, up, *_ = next(q for q in table if q[0] == name)
    f = lambda p: (p[0] * side,) + tuple(p[1:])
    return lock_line(c, [f(p) for p in pts], f(up), th, a0, a1, off * side, w, bow=bow * side)


def snout_line(part, ids):
    """嘴筒两边从正面看是一道轮廓，照描就成了从眼角一直挂到嘴角的两条黑泪痕：鼻梁两侧几乎不描，嘴角往下留细细一条"""
    V = np.asarray(part.v, float); on = np.isin(np.asarray(part.prim), list(ids)) & (np.abs(V[:, 0]) < .112) & (V[:, 1] < -.36)
    z = np.clip((V[:, 2] - .628) / .030, 0, 1); z = z * z * (3 - 2 * z)
    part.line = np.where(on, np.asarray(part.line) * (1 - .92 * z), part.line)


def build():
    m = Mon('seawolf', tex_size=408, gait='quad', energy=.82, heaviness=.85, tail_wag=.7, ear_soft=.3, habit='tail_wag')
    quad_rig(m, hip=(0, .19, .43), chest=(0, -.20, .44), neck=(0, -.25, .60), top=(0, -.33, .98),
             legs=(.130, -.205, .25, .38), tail=[TAIL[0], TAIL[2], TAIL[4]])
    c = Clay(k=.03)
    barrel(c, TRUNK, ['body', 'body', 'spine2'])
    shank(c, FORE, 'leg.fl', 'leg.fl')
    shank(c, HIND, 'leg.bl', 'leg.bl', k=.035)
    PF, PB = (.070, .084, .051), (.068, .081, .049)
    pf, pb = (.140, -.238, .050), (.138, .282, .048)
    c.ell(pf, PF, bone='leg.fl', both=True, k=.022, name='paw.fl')
    c.ell(pb, PB, bone='leg.bl', both=True, k=.022, name='paw.bl')
    c.tube([(0, -.24, .52), (0, -.27, .62), (0, -.31, .70)], r=[.12, .11, .10], ry=[.12, .11, .10], up=(0, 1, 0), bone='neck', k=.03, name='neck')
    # ---- 头：脸和脸边那圈鬃毛捏在一块上（左右一样）----
    h = Clay(k=.03)
    h.ell((0, -.300, .655), (.164, .150, .165), bone='neck', bones=['head', 'neck'], name='m.ruff')
    h.ell((0, -.300, .830), (.132, .130, .095), bone='head', name='m.cap')
    # 狮子脸：头骨、眉骨、又宽又直的鼻梁、方方的嘴筒、下巴、颧骨
    h.ell((0, -.350, .735), (.142, .116, .122), bone='head', name='head')
    h.ell((.090, -.392, .690), (.062, .080, .068), bone='head', both=True, k=.04, name='cheek.L')
    h.ell((.050, -.440, .784), (.054, .028, .019), rot=(0, -12, 0), bone='head', both=True, k=.024, name='brow.L')
    h.tube([(0, -.418, .790), (0, -.478, .745), (0, -.538, .700)], r=[.034, .034, .030], ry=[.046, .036, .042], up=(0, -1, 1), bone='head', k=.055,
           name='bridge')
    h.ell((0, -.495, .662), (.080, .070, .046), bone='head', k=.028, name='muzzle')
    h.ell((.036, -.518, .654), (.046, .038, .033), bone='head', both=True, k=.016, name='lip.L')
    h.tube([(0, -.480, .620), (0, -.494, .592), (0, -.492, .566)], r=[.044, .034, .010], ry=[.056, .042, .014], up=(0, -1, 0), bone='head', k=.022, name='chin')
    put_locks(h, RUFF, k=.030)
    # ---- 后面披下来的一大团（左右毛尖高低不一样，自己一块）----
    b = Clay(k=.03)
    b.ell((0, -.205, .760), (.176, .152, .178), bone='neck', name='m.nape')
    b.ell((0, -.180, .655), (.176, .135, .100), bone='neck', name='m.low')
    put_locks(b, BACK, k=.034, both=False)
    put_locks(c, CHEST); put_locks(c, TUFT)
    ids = lambda *n: [c.prim_id(q) for q in n]
    hid = lambda *n: [h.prim_id(q) for q in n]
    bid = lambda *n: [b.prim_id(q) for q in n]
    fp = hid('head', 'cheek.L', 'cheek.R', 'muzzle', 'lip.L', 'lip.R', 'bridge', 'brow.L', 'brow.R', 'chin')
    paws = ids('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')
    toe = paw_toes(pf, PF, n=2) + paw_toes(pb, PB, n=2)
    legs = Clay(k=.03); barrel(legs, TRUNK, ['body'], bone='body'); shank(legs, HIND, 'body', 'l', k=.035)
    back = side_marks(legs, [(-.040, 1., 92), (.050, 1.05, 96), (.138, 1., 94)], .42, a0=0., lean=.010, bow=.026, w=.0280)
    back += rump_marks(legs, [(.18, .455, .365, 14, 100, .0185), (.18, .345, .300, 18, 96, .0170), (.225, .245, .205, 8, 100, .0145)])
    cl = Clay(k=.03); shank(cl, FORE, 'body', 'f'); shank(cl, HIND, 'body', 'b')
    rings = [crescent(cl, x, y, r, z, a, b, w) for x, y, r, z, a, b, w in
             ((.133, -.203, .058, .222, -22, 150, .0155), (.137, -.210, .053, .150, -22, 150, .0145), (.135, .297, .053, .150, 0, 160, .0135))]
    skin = Skin(BLUE,
                gradient(DEEP, axis=(0, 0, -1), lo=-.38, hi=-.25, prim=ids('torso')),
                under('#a9d9ef', [(-.22, .285), (-.10, .305), (0, .322), (.09, .340), (.14, .335)], hw=.098, prim=ids('torso')),
                patch('#a9d9ef', shape='front', c=(0, .10, 0), dir=(0, 1, 0), poly=smooth_poly([(0, .392), (.030, .387), (.054, .368), (.070, .338), (.078, .300), (.080, .262), (0, .240)], sym=True),
                      back_cut=.10, depth=0., prim=ids('torso', 'leg.bl', 'leg.br')),
                tiger_stripes(YELL, back, width=.026, taper=False),
                tiger_stripes(YELL, rings, width=.024, taper=False),
                prim_color(ids('neck'), MANE2),
                fur_tone(c, dict(lock_names(CHEST), **lock_names(TUFT)), SEAM, DARK, deep=.5),
                strokes(INK, toe, w=.0048, prim=paws))
    marks = [streak(h, RUFF, *q, side=s) for s in (1, -1) for q in
             (('r1', .10, .74, .010, .0085), ('r2', .06, .66, .012, .0095), ('r3', .10, .72, .004, .0095))]
    hskin = Skin(TONE[0],
                 prim_color(hid('m.ruff', 'm.cap'), MANE2),
                 fur_tone(h, lock_names(RUFF), SEAM, DARK, deep=.35, cut=.62),
                 patch(PALE, shape='front', c=(0, 0, 0), poly=smooth_poly(FACE, sym=True), back_cut=-.6, depth=-.300, prim=fp, edge_col=SEAM, edge_w=.0035),
                 strokes('#a5d3ea', [[(s * .040, -.50, .742), (s * .037, -.54, .712)] for s in (1, -1)], w=.0045, prim=fp),
                 tiger_stripes(YELL, marks, both=False, taper=False))
    head = m.add(h.build('headpart', hskin, tris=1100, face=(0., -.45, .72, .13)))        # 头先放进去：眼睛、嘴的透明边按它的颜色烤
    same_sides(head, h)
    face_line(head, fp, .30, nose=(0, -.556, .684), r=.062, lips=hid('lip.L', 'lip.R', 'muzzle'))
    snout_line(head, fp)
    body = m.add(c.build('body', skin, tris=1256, face=False))
    # 后面一大团：上层亮、下层暗（影子从上层毛尖底下压出来），缝只在毛尖附近
    low = {n: .95 for n in ('l0', 'l1.L', 'l1.R', 'l2.L', 'l2.R')}
    mane = m.add(b.build('mane', Skin(TONE[2], prim_color(bid('m.nape', 't1'), TONE[0]), fur_tone(b, {k: v for k, v in lock_names(BACK, both=False).items() if k != 't1'}, SEAM, '#1c5fa3', deep=low, root=.62, cut=.58)), tris=660, face=False, sym=False))
    q = Clay(k=.03)
    q.ell((0, -.300, .884), (.098, .146, .102), bone='head', name='cap')
    put_locks(q, CROWN, both=False)
    cm = [streak(q, CROWN, *z) for z in (('c0', .12, .66, .004, .0100), ('c1', .16, .60, -.004, .0090), ('c2', .16, .62, .000, .0075), ('c3', .16, .60, .004, .0085))]
    crown = m.add(q.build('crown', Skin(MANE2, fur_tone(q, lock_names(CROWN, both=False), SEAM, DARK, root=.26, deep=.45, cut=.44), tiger_stripes(YELL, cm, both=False, taper=False)),
                  tris=450, face=False, sym=False, voxel=.0095))
    # 胸口靠腿那绺的毛尖不描边：蹲下时腿盖上来，描边壳会从腿里戳出来一个黑三角
    body.line = np.where(np.isin(np.asarray(body.prim), ids('d2.L', 'd2.R')), smoothstep(.335, .375, np.asarray(body.v, float)[:, 2]), 1.)
    line_near(crown, [h], .004, .022); line_near(crown, [b], .002, .012); line_near(mane, [q], .002, .014)

    n = Clay(k=.012)
    n.ell((0, -.566, .694), (.040, .018, .0125), bone='head'); n.ell((0, -.566, .681), (.020, .016, .0140), bone='head')
    m.add(tuck_nose(n.build('nose', Skin('#1c5684', patch('#5f9cc0', shape='front', c=(0, 0, .699), r=(.023, .011, .0040), depth=.9)), tris=64, voxel=.005,
                            face=False), -.570, -.560, .45))
    face(m, head, style='bead', at=(0, -.355, .744), size=(.073, .048), gap=.0645, tilt=0, iris='#4d86a6', pupil=INK, rim=INK,
         mouth=None, cheek=None, nose=None, brow=None, skin_col=PALE)
    eyes_paint(m, lion_eye2, rim=INK, corner=YELL)
    # 嘴：绕着嘴筒的一条细带子；人中；左右各一颗小黄牙
    lip = lip_path(h, -.47, [(-84, .643), (-76, .650), (-60, .640), (-36, .629), (-15, .634), (0, .645), (15, .634), (36, .629), (60, .640), (76, .650), (84, .643)])
    m.add(ribbon('mouth', h, lip, .0056, INK, n=18, tuck=.0095))
    m.add(ribbon('mouth2', h, lip_path(h, -.47, [(0, .664), (0, .655), (0, .644)]), .0045, INK, n=3, taper=.8))
    for k, sd in (('.L', 1), ('.R', -1)):
        FG = m.add(fang('fang' + k, h, -.47, sd * 25, .634, .028, .0088, out=.001)); FG.line = .5
        FG.v = np.asarray(FG.v, float); FG.v[:6, 1] += .009              # 牙根往嘴唇里收，不然从头顶往下看会看到牙的背面

    # 鱼鳍耳朵：前上边一条蓝的耳骨，后面黄膜三个尖（位置、朝向从正面图和侧面图上一起量的）
    e = Puff([(-.026, -.030), (-.036, .040), (-.032, .120), (-.018, .195), (.002, .268, 1), (.024, .212), (.058, .176), (.108, .164, 1), (.104, .124), (.114, .088),
              (.148, .056, 1), (.112, .026), (.074, .000), (.030, -.034)],
             at=(.131, -.322, .832), dir=(.520, .670, .530), face=(.79, -.61, -.02), thick=.034, rim=.011, cup=.015, size=1.0)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .22), both=True)
    m.add(e.part('ear', Skin(YELL, e.along('#e09a22', .10, -.02), *[e.line('#a86a14', q, .0048) for q in ([(.010, .040), (.060, .110), (.102, .156)], [(.030, .010), (.085, .034), (.138, .054)])],
                             e.fill(BLUE, [(-.09, -.07), (.010, -.07), (-.004, .03), (-.012, .11), (-.002, .19), (.010, .29), (-.06, .25), (-.10, .10)])),
                 bone='ear.L', tris=104), both=True)

    cb = Clay(k=.05)
    cb.ell((0, -.250, .600), (.176, .175, .19), bone='neck')
    cb.ell((0, -.290, .430), (.176, .145, .16), bone='spine2')
    scarf(m, body, cb, top=.500, low=.630, tip=.316, spread=80, band=.075, axis=((.26, -.20), (.46, -.24), (.62, -.25)), col=CLOTH, shade=CLOTH2, ink=INK,
          anchor=.98, anchor_at=.53, lift=.022, roll=.006, cols=20, rows=4, folds=((14, 100, .075, .030, .0060), (34, 110, .120, .060, .0055)),
          drop=('leg.fl', 'leg.fr', 'head'))

    # 尾巴：细细的往上翘，一排黄月牙；根上两对小鳍；尖上一片大尾鳍，斜着张开（正面、侧面、原画那个角度都看得出是两叶）
    path = Path(TAIL)
    m.add(limb(body, TAIL, r=[.070, .056, .044, .036, .026, .008], bones=['tail1', 'tail2'], tris=150, name='tail',
               skin=Skin(BLUE, tube_bands(YELL, path, [.32, .45, .57, .69], [(0, (.6, -.8, .2)), (1, (.6, -.8, 0))], w=.011, reach=84))))
    T = 52.5         # 尾鳍两叶：绕中线各折 20 度，合起来像翻开的书，从哪边看都不会变成一根棍子；往前伸的那叶侧着放，别伸到骑手背上
    LOBE = [(-.012, -.030), (.030, -.012), (.084, .034), (.136, .086), (.170, .150), (.184, .212), (.178, .262), (.166, .316, 1), (.146, .268), (.112, .234), (.064, .206),
            (.024, .176), (-.012, .140, 1)]
    lobes = []
    for sd in (1, -1):
        a = math.radians(T - sd * 20)
        out = [(x * 1.07, z) + tuple(r) for x, z, *r in LOBE] if sd > 0 else [(-x * .93, z) + tuple(r) for x, z, *r in LOBE[::-1]]
        lobes.append(Puff(out, at=(-.052, .368, .667), dir=(-.12, .0, 1), face=(-math.sin(a), -math.cos(a), 0), thick=.030, rim=.010))
    veins = [f.line('#c98019', [(sd * x, z) for x, z in v], .0046) for f, sd in zip(lobes, (1, -1))
             for v in ([(.016, .02), (.046, .09), (.060, .170)], [(.036, .02), (.102, .100), (.130, .205)])]
    for f, sd, k in zip(lobes, (1, -1), ('L', 'R')):
        p = m.add(f.part('fluke.' + k, Skin(YELL, f.along('#e39a24', .14, -.03), *veins[(0 if sd > 0 else 2):][:2]), bone='tail2', tris=100))
        # 两叶在中线上叠着：那条边不描，不然中间一道黑杠
        x = (np.asarray(p.v, float) - np.asarray(f.at(0, 0), float)) @ (unit(np.asarray(f.at(1, 0), float) - np.asarray(f.at(0, 0), float))) * sd
        p.line = np.clip((x - .008) / .020, 0, 1)
    fin = Puff([(-.012, -.02), (.012, -.02), (.030, .030), (.030, .070), (.004, .118, 1), (-.026, .070), (-.028, .030)],
               at=(.022, .331, .524), dir=(.86, .20, .52), face=(-.2, -1, .1), thick=.026, rim=.008)
    m.add(fin.part('fin.L', Skin(YELL, fin.line('#c98019', [(0, 0), (.002, .095)], .0042)), bone='tail1', tris=44), both=True)
    tex_dense(m, {'body': .74, 'headpart': 1.10, 'mane': .62, 'crown': .85, 'ear*': .75, 'tail': .6, 'fluke*': .62, 'bib': 1.0, 'fin*': .4, 'nose': .6})
    face_dense(m)
    ups = lambda k, *tb: {k.prim_id(n + e): tuple(np.array(up) * ((-1, 1, 1) if e == '.R' else (1, 1, 1))) for t in tb for n, _, _, _, up, *_ in t
                          for e in ('', '.L', '.R') if any(p.name == n + e for p in k.prims)}
    split_under(m, head, h, ups(h, RUFF), DARK)
    split_under(m, mane, b, ups(b, BACK), DARK)
    split_under(m, crown, q, ups(q, CROWN), DARK)
    lift_lids(m, 1.2, .003)
    thin_decals(m)
    eyes = [p for p in m.parts if p.img is not None and p.name.startswith('eye')]
    for p in eyes:
        clear_of(p, head, .0024)
        p.v = np.asarray(p.v, float) - np.asarray(p.n, float) * .0014          # 离脸太高，从侧后面看得见贴片的背面
    for p in m.parts:                                      # 闭眼、挨打、晕倒：弹出来以后盖得住眼睛，也不被鼻梁顶破
        if p.img is not None and p.name.startswith(('lid', 'face_')):
            print(f"  {p.name} 往前挪 {clear_popup(m, p, [head] + eyes, .0030, .028, k=(1.11, 1.12)):.4f}")
    cull_hidden(m, tips=tip_points((RUFF, True), (CHEST, True), (TUFT, True), (BACK, False), (CROWN, False)),
                spare=lambda name, q: (q[:, 2] < .47) & name.startswith('body'))          # 前腿根、胸口的毛底下：蹲下、迈腿时会露出来
    sharp_tips(m, 'headpart', h, RUFF); sharp_tips(m, 'body', c, CHEST + TUFT)
    sharp_tips(m, 'mane', b, BACK, both=False); sharp_tips(m, 'crown', q, CROWN, both=False)
    drop_specks(m, ('headpart', 'body', 'mane', 'crown'))
    unfold_best(m)

    def fix(cw):
        lean_tracks(cw)
        if cw.name == 'idle':
            glance(cw, -27, bone='neck')
        # 尾巴（上面有大尾鳍）不往前甩：骑手在前面坐着
        up = -7 if cw.name == 'run' else 0
        for b in ('tail1', 'tail2'):
            limit(cw, b, pitch=(-20, up), yaw=22)
        if cw.name in ('run', 'walk', 'swim'):
            limit(cw, 'neck', pitch=(-4, 30)); limit(cw, 'head', pitch=(-5, 30)); limit(cw, 'spine2', pitch=(-5, 30))
        # 头往后仰的时候鬃毛别压到骑手
        if cw.name in ('cast', 'happy', 'hit', 'attack'):
            limit(cw, 'neck', pitch=(-4, 30)); limit(cw, 'head', pitch=(-7, 30)); limit(cw, 'spine2', pitch=(-3, 30))
    return quad_ride(m, zt=.38, low=.22, swim_up=5, swim_z=.0, fix=fix, extra=soft_kneel(.22, .38, body_low=.205, tilt=1.))
