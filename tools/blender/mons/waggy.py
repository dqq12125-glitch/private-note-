# 摇摇狗：大脑袋的小狗，耷拉耳朵，奶油色的嘴、额头一道和胸口的毛，背上几块棕色斑，尾巴卷成一大团毛
from kit import *

BODY, CREAM, EAR, SPOT, INK = '#feb87b', '#feedcb', '#e5855a', '#8a5d4e', '#552a19'
SHADE, NOSE, IRIS, TAIL_IN = '#f0a066', '#4a2418', '#5a2c18', '#f7a86c'

# 正面的奶油色（一半）：嘴巴一圈 → 往上一道细细的到额头
BLAZE = [(0, .53), (.10, .535), (.17, .565), (.205, .62), (.20, .67), (.15, .705), (.085, .715), (.05, .76), (.04, .84),
         (.045, .90), (0, .93)]
CHEST = [(0, .18), (.07, .20), (.12, .28), (.14, .38), (.13, .50), (0, .56)]
EAR_OUT = [(0, 0), (.06, .01), (.085, .07), (.09, .16), (.07, .24), (.02, .285), (-.035, .27), (-.07, .20), (-.07, .10),
           (-.05, .03)]


def build():
    m = Mon('waggy', gait='quad', energy=1.0, heaviness=.35, tail_wag=1.6, ear_soft=1.0, habit='tail_wag')
    tail = [(0, .23, .44), (-.025, .33, .55), (-.075, .35, .65), (-.11, .30, .72)]
    quad_rig(m, hip=(0, .19, .37), chest=(0, -.12, .40), neck=(0, -.19, .52), top=(0, -.25, .94),
             legs=(.115, -.13, .18, .30), tail=tail)

    c = Clay(k=.05)
    # 身子：圆滚滚的一根，胸口鼓
    c.tube([(0, .23, .37), (0, .09, .36), (0, -.03, .37), (0, -.13, .39)], r=[.155, .165, .17, .175], ry=[.15, .16, .16, .165],
           bones=['body', 'spine2'], name='torso')
    c.ell((0, -.13, .38), (.17, .145, .19), bone='spine2', name='chest')
    c.ell((.09, .18, .33), (.10, .13, .14), bone='leg.bl', both=True, k=.05, name='hip.L')
    c.tube([(0, -.15, .46), (0, -.20, .54)], r=[.135, .14], bone='neck', name='neck')
    # 大脑袋 + 往前的嘴筒
    c.ell((0, -.25, .72), (.262, .235, .225), bone='head', name='head')
    c.ell((0, -.43, .635), (.138, .12, .095), bone='head', k=.05, name='muzzle')
    c.ell((.11, -.37, .63), (.11, .10, .085), bone='head', both=True, k=.05, name='cheek.L')
    # 腿和爪子：脚踝细一点，爪子圆圆的比脚踝宽一半
    PR = (.09, .10, .06)
    pf = leg(c, (.115, -.13, .32), (.115, -.14, 0), r=(.095, .06), paw=PR, bone='leg.fl', name='leg.fl')
    pb = leg(c, (.115, .18, .30), (.115, .19, 0), r=(.10, .06), paw=PR, bone='leg.bl', name='leg.bl')
    # 胸口一圈奶油色的毛：五绺粗粗的挨在一起，往下垂；头顶一撮（融得圆一点，不留折痕）
    fl = []
    for i, (x, z, l) in enumerate([(0, .33, .085), (.055, .34, .08), (.105, .37, .075)]):
        nm = f'fluff{i}.L' if x > 0 else 'fluff0'
        lock(c, [(x, -.24, z + .07), (x * 1.08, -.285, z + .005), (x * 1.12, -.275, z - l)], .058, bone='spine2', both=x > 0,
             name=nm, k=.05, tip=.016)
        fl += [nm] + ([nm[:-1] + 'R'] if x > 0 else [])
    lock(c, [(0, -.25, .92), (.02, -.29, .965), (.05, -.34, .97)], .05, bone='head', name='tuft', k=.04, tip=.014)
    lock(c, [(.05, -.24, .915), (.08, -.28, .945), (.105, -.31, .945)], .04, bone='head', name='tuft2', k=.04, tip=.012)

    # 耷拉耳朵：耳根在头顶两边，贴着脑袋往下垂（不往外张），厚厚的，后面垫一块黏土
    e = flop_ear(m, c, EAR_OUT, at=(.20, -.225, .905), dir=(.40, .06, -1), face=(1, -.25, .1), thick=.085, rim=.026,
                 cup=.05, bend=-32, size=1.15, pad=.048)

    # 鼻子：大大的深棕色，放在嘴筒最前面
    nose, _ = c.surface((0, -.43, .67), (0, -1, .25))
    fp = [c.prim_id(n) for n in ('head', 'muzzle', 'cheek.L', 'cheek.R')]
    paws = [c.prim_id(n) for n in ('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')]
    toe = paw_toes(pf, PR, n=3) + paw_toes(pb, PR, n=3)
    skin = Skin(BODY,
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(BLAZE, sym=True), back_cut=.1, prim=fp),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(CHEST, sym=True), back_cut=.25, depth=.02,
                      prim=[c.prim_id('chest'), c.prim_id('neck'), c.prim_id('torso')]),
                prim_color([c.prim_id(n) for n in fl], CREAM),
                prim_color(paws, CREAM),
                # 背上的斑：屁股上一大块深色的「鞍」，旁边几块小的
                spots(SPOT, pts=[(.07, .17, .52, .09), (.16, .05, .45, .048), (.05, .03, .545, .042), (-.11, .21, .50, .065),
                                 (-.16, .01, .44, .035), (.11, -.29, .89, .045), (.165, .17, .38, .042),
                                 (.135, -.05, .50, .03), (-.10, .08, .53, .04)], both=False),
                strokes(INK, toe, w=.005, prim=paws))
    body = m.add(c.build('body', skin, tris=2200, face=False))
    n = Clay(k=.02)                                                # 鼻头：一颗大的，侧面也看得到
    n.ell((0, nose[1] + .012, nose[2]), (.058, .036, .040), bone='head')
    m.add(n.build('nose', Skin(NOSE, patch('#9a6a58', shape='front', c=(-.015, 0, nose[2] + .018), r=(.016, .012, .006),
                                           depth=.03)), tris=110, voxel=.006, face=False))

    # 尾巴：往上往前卷的一大团毛（黏土管子 + 一串鼓包），从哪边看都是圆鼓鼓的；根上橘色，越往尖越奶油色
    brush_tail(m, body, [(0, .21, .43)] + tail[1:] + [(-.12, .22, .75)], r=[.045, .05, .055, .05, .03],
               blobs=[(.0, .30, .52, .055), (-.04, .38, .60, (.07, .065, .075)), (-.08, .37, .68, (.078, .072, .07)),
                      (-.115, .30, .735, (.07, .07, .058)), (-.04, .325, .64, .06), (-.095, .335, .715, .055)],
               bones=['tail1', 'tail2', 'tail3'], tris=440, k=.022,
               more=lambda c: [lock(c, p, r, bone='tail3', k=.025, tip=.018) for p, r in (
                   ([(-.12, .27, .74), (-.13, .215, .755), (-.14, .175, .73)], .046),
                   ([(-.105, .30, .70), (-.115, .255, .675), (-.125, .225, .64)], .04))],
               skin=Skin(CREAM, root(TAIL_IN, end=.32, soft=.1, by='axis', axis=(0, 0, 1), lo=.43, hi=.80)))

    # 脸：两只亮眼睛；嘴是一道宽宽的笑（嘴角往上翘、腮边一道小折），鼻子下面一竖
    face(m, body, style='bead', at=(0, -.30, .745), size=(.09, .106), gap=.125, iris=IRIS, pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=BODY)
    m.add(face_draw(body, (0, -.55, .605), [
        ('line', [(0, .03), (0, -.012)], .0065, INK),
        ('line', [(-.104, .034), (-.086, .002), (-.052, -.030), (-.018, -.032), (0, -.012)], .0088, INK),
        ('line', [(.104, .034), (.086, .002), (.052, -.030), (.018, -.032), (0, -.012)], .0088, INK),
        ('line', [(-.112, .042), (-.098, .022)], .0065, INK), ('line', [(.112, .042), (.098, .022)], .0065, INK)]))

    # 耳朵：外面浅一点，越往下越深
    m.add(e.part('ear', Skin(SHADE, e.along(EAR, .25, .9)), bone='ear.L', tris=200), both=True)
    return m
