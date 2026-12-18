# 看门犬：摇摇狗长大了——金黄色的壮狗，胸口又深又厚，眼睛外上方两块棕色斑（斑里一点浅色眉点）、
# 歪着嘴坏笑露一排白牙、皱着眉，脖子上系一条带条纹的橙色领巾，背上棕色斑、尾巴卷成一大团毛
# （和摇摇狗一家：额头一道奶油色、耷拉耳朵、毛尾巴、背上斑）
from kit import *

BODY, CREAM, EAR, SPOT, INK = '#fec557', '#fee9c3', '#d08a3c', '#7a5344', '#552918'
NOSE, IRIS, SCARF, SCARF2, TAN = '#4a2418', '#5a2c18', '#e0743c', '#a9532c', '#f2c47c'
TAIL_IN, TEETH = '#f0ae45', '#fff5e4'

# 正面的奶油色（一半）：嘴筒一圈 → 往上一道到额头，把两块眼斑分开
BLAZE = [(0, .56), (.11, .565), (.18, .595), (.215, .645), (.205, .70), (.15, .725), (.085, .73), (.058, .77), (.05, .84),
         (.055, .93), (0, .96)]
CHEST = [(0, .14), (.08, .16), (.14, .26), (.16, .38), (.15, .50), (0, .58)]
EAR_OUT = [(0, 0), (.065, .01), (.092, .07), (.097, .17), (.075, .255), (.02, .30), (-.04, .285), (-.078, .21), (-.078, .10),
           (-.055, .03)]


def eye_patch(cx, cz, rx, rz, tilt, n=10):
    """眼睛外上方斜着的一块（正面投过去的椭圆，上面往耳朵那边歪）"""
    a = math.radians(tilt)
    return [(cx + rx * math.cos(t) * math.cos(a) - rz * math.sin(t) * math.sin(a),
             cz + rx * math.cos(t) * math.sin(a) + rz * math.sin(t) * math.cos(a)) for t in np.linspace(0, 2 * math.pi, n, endpoint=False)]


def build():
    m = Mon('watchdog', gait='quad', energy=.8, heaviness=.7, tail_wag=1.3, ear_soft=.9, habit='tail_wag')
    # 尾巴两节就够（文件小一点）
    tail = [(0, .28, .55), (-.03, .40, .70), (-.08, .36, .85)]
    quad_rig(m, hip=(0, .22, .44), chest=(0, -.13, .47), neck=(0, -.20, .59), top=(0, -.26, .99),
             legs=(.15, -.15, .21, .36), tail=tail)

    c = Clay(k=.05)
    # 身子：比摇摇狗粗两成多，胸口又深又厚
    c.tube([(0, .27, .45), (0, .11, .44), (0, -.03, .45), (0, -.14, .47)], r=[.205, .215, .22, .23], ry=[.20, .21, .21, .215],
           bones=['body', 'spine2'], name='torso')
    c.ell((0, -.16, .44), (.225, .19, .25), bone='spine2', name='chest')
    c.ell((.12, .21, .40), (.125, .165, .175), bone='leg.bl', both=True, k=.05, name='hip.L')
    c.tube([(0, -.17, .54), (0, -.22, .62)], r=[.165, .16], bone='neck', name='neck')
    # 大脑袋 + 宽嘴筒
    c.ell((0, -.27, .78), (.275, .245, .23), bone='head', name='head')
    c.ell((0, -.465, .69), (.155, .13, .105), bone='head', k=.05, name='muzzle')
    c.ell((.125, -.39, .685), (.125, .11, .095), bone='head', both=True, k=.05, name='cheek.L')
    # 粗腿大爪子
    PR = (.11, .12, .07)
    pf = leg(c, (.15, -.15, .38), (.15, -.16, 0), r=(.125, .10), paw=PR, bone='leg.fl', name='leg.fl')
    pb = leg(c, (.15, .21, .36), (.15, .22, 0), r=(.13, .10), paw=PR, bone='leg.bl', name='leg.bl')
    # 胸口垂下来的奶油色毛：粗粗的几绺挨在一起
    fl = []
    for i, (x, z, l) in enumerate([(0, .35, .07), (.07, .36, .065), (.13, .39, .06)]):
        nm = f'fluff{i}.L' if x > 0 else 'fluff0'
        lock(c, [(x, -.31, z + .08), (x * 1.06, -.36, z + .01), (x * 1.1, -.35, z - l)], .07, bone='spine2', both=x > 0,
             name=nm, k=.06, tip=.022)
        fl += [nm] + ([nm[:-1] + 'R'] if x > 0 else [])

    # 耷拉耳朵：贴着脑袋往下垂，厚的
    e = flop_ear(m, c, EAR_OUT, at=(.215, -.245, .945), dir=(.40, .06, -1), face=(1, -.25, .1), thick=.09, rim=.028,
                 cup=.05, bend=-32, size=1.22, pad=.052)

    nose, _ = c.surface((0, -.46, .725), (0, -1, .25))
    fp = [c.prim_id(n) for n in ('head', 'muzzle', 'cheek.L', 'cheek.R')]
    paws = [c.prim_id(n) for n in ('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')]
    toe = paw_toes(pf, PR, n=3) + paw_toes(pb, PR, n=3)
    patch_L = eye_patch(.212, .835, .072, .094, -30)
    skin = Skin(BODY,
                # 棕色眼斑：在眼睛的外上方，往耳朵那边斜，里面半只眼睛露在浅色毛上；斑里一点浅色眉点
                patch(SPOT, shape='front', c=(0, 0, 0), poly=smooth_poly(patch_L), back_cut=.1, prim=fp),
                patch(SPOT, shape='front', c=(0, 0, 0), poly=smooth_poly([(-x, z) for x, z in patch_L]), back_cut=.1, prim=fp),
                patch(TAN, shape='front', c=(.19, 0, .875), r=(.026, .021), back_cut=.1, prim=fp),
                patch(TAN, shape='front', c=(-.19, 0, .875), r=(.026, .021), back_cut=.1, prim=fp),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(BLAZE, sym=True), back_cut=.1, prim=fp),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(CHEST, sym=True), back_cut=.25, depth=.02,
                      prim=[c.prim_id('chest'), c.prim_id('neck'), c.prim_id('torso')]),
                prim_color([c.prim_id(n) for n in fl], CREAM),
                spots(SPOT, pts=[(.15, .14, .60, .07), (.18, .28, .52, .05), (.07, .04, .655, .045), (-.13, .20, .60, .065),
                                 (-.19, .04, .54, .04)], both=False),
                strokes(INK, toe, w=.006, prim=paws))
    body = m.add(c.build('body', skin, tris=1720, face=False))
    n = Clay(k=.02)                                                # 鼻头：大的深棕色
    n.ell((0, nose[1] + .012, nose[2]), (.066, .042, .046), bone='head')
    m.add(n.build('nose', Skin(NOSE, patch('#9a6a58', shape='front', c=(-.016, 0, nose[2] + .02), r=(.018, .013, .006),
                                           depth=.03)), tris=90, voxel=.006, face=False))

    # 领巾：一圈绕脖子（前面低）+ 前面一个大结 + 垂下两片宽的（斜着剪的头），都带深色条纹
    sc = Clay(k=.02)
    ring = [(.195 * math.sin(a), -.195 - .185 * math.cos(a), .58 - .06 * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 17)]
    sc.tube(ring, r=.05, ry=.04, bone='neck', name='ring')
    sc.ell((.015, -.41, .515), (.085, .065, .07), bone='neck', name='knot')
    m.add(sc.build('scarf', Skin(SCARF, stripes(SCARF2, by='u', count=6, width=.3, soft=.01, prim=[sc.prim_id('ring')]),
                                 patch(SCARF2, shape='front', c=(.015, 0, .515), r=(.012, .055), depth=None, back_cut=.2,
                                       prim=[sc.prim_id('knot')]),
                                 gradient(SCARF2, axis=(0, 0, -1), lo=-.58, hi=-.50, prim=[sc.prim_id('ring')])),
                   tris=250, face=False))
    for nm, dx, ln, tw, cut in (('flap.L', .05, .20, .32, .035), ('flap.R', -.03, .165, -.28, -.03)):
        f = Puff([(-.042, 0), (.042, 0), (.047, ln * .6), (.048, ln + cut, 1), (-.045, ln - cut, 1), (-.044, ln * .6)],
                 at=(dx, -.425, .475), dir=(tw, -.35, -1), face=(0, -1, -.3), thick=.034, rim=.01)
        m.add(f.part(nm, Skin(SCARF, *[f.line(SCARF2, [(-.05, y), (.05, y + .012)], .008) for y in (.06, .13)],
                              f.line(SCARF2, [(.012, .02), (.02, ln * .85)], .0035)), bone='neck', tris=75))

    # 尾巴：一大团往上卷的毛（黏土），外面奶油色、根上金黄
    brush_tail(m, body, [(0, .25, .52), (-.02, .35, .63), (-.04, .40, .73), (-.07, .37, .83), (-.10, .29, .87)],
               r=[.055, .06, .065, .06, .04],
               blobs=[(0, .33, .61, .068), (-.03, .41, .70, (.085, .08, .085)), (-.06, .39, .80, (.088, .085, .075)),
                      (-.09, .31, .865, (.075, .075, .062)), (-.05, .35, .74, .07)],
               bones=['tail1', 'tail2'], tris=380, k=.022,
               more=lambda c: [lock(c, p, r, bone='tail2', k=.025, tip=.02) for p, r in (
                   ([(-.10, .30, .86), (-.115, .235, .86), (-.125, .195, .825)], .05),
                   ([(-.09, .33, .80), (-.105, .285, .77), (-.115, .255, .735)], .045))],
               skin=Skin(CREAM, root(TAIL_IN, end=.3, soft=.1, by='axis', axis=(0, 0, 1), lo=.52, hi=.90)))

    # 脸：皱眉，歪着嘴坏笑（近的那边 +X 嘴角更宽更高），一排暖白的牙（不受光，不会被照成灰蓝）
    face(m, body, style='fierce', at=(0, -.30, .80), size=(.11, .10), gap=.135, iris=IRIS, pupil=INK, rim=INK,
         mouth=None, cheek=None, nose=None, brow='angry', brow_col=INK, skin_col=BODY)
    up = [(-.115, .030), (-.065, .006), (0, -.002), (.075, .012), (.155, .062)]          # 上唇（牙的上边）
    lo = [(.155, .062), (.11, -.015), (.03, -.058), (-.05, -.05), (-.115, .030)]       # 下巴那条弧（牙的下边）
    mouth = face_draw(body, (0, -.57, .65), [
        ('fill', up + lo[1:-1], TEETH),
        ('line', up, .0075, INK, .2),
        ('line', lo, .0085, INK, .2),
        ('line', [(-.035, .002), (-.038, -.050)], .0034, INK), ('line', [(.035, .004), (.040, -.052)], .0034, INK),
        ('line', [(-.08, .012), (-.085, -.032)], .0034, INK), ('line', [(.095, .022), (.10, -.03)], .0034, INK),
        ('line', [(0, -.002), (0, -.058)], .0034, INK),
        ('line', [(.165, .072), (.15, .085), (.13, .088)], .0055, INK),                # 近的嘴角往上一勾
        ('line', [(0, .055), (0, .012)], .006, INK)], n=8, dense=2.0)
    m.add(lit(mouth, .55))

    # 耳朵：深一点的金棕色，越往下越深
    m.add(e.part('ear', Skin(EAR, e.along('#a8632c', .55, 1.0)), bone='ear.L', tris=165), both=True)
    return m
