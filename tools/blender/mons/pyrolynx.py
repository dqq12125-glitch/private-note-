# 炎山猫：火花猫长大了——更结实的大猫，大脑袋，奶油色的一大圈腮毛和下巴胡子，浅色的短虎斑，
# 耳尖、背上、尾巴尖、四只脚踝都冒火（和火花猫一家：大头、奶油色下半张脸、尾巴尖的火）
from kit import *

BODY, STRIPE, CREAM, INK = '#f2681e', '#fcc98c', '#feeba8', '#762609'
PAW, NOSE, IRIS, FIRE, CORE, FANG = '#fcc98c', '#8a4433', '#d98a24', '#ff7a24', '#ffc23a', '#fff4e2'

# 正面的奶油色（一半，从下往上）：下巴 → 腮 → 鼻梁两边，两眼中间是橘色
MASK = [(0, .45), (.09, .46), (.17, .50), (.225, .555), (.24, .615), (.205, .655), (.14, .665), (.085, .645),
        (.05, .615), (.022, .585, 1), (0, .578)]
CHEST = [(0, .16), (.06, .18), (.10, .27), (.115, .36), (.11, .44), (0, .48)]


def build():
    m = Mon('pyrolynx', gait='quad', energy=.9, heaviness=.55, tail_wag=.9, ear_soft=.3, habit='tail_wag')
    # 尾巴：长长的 S 形，先往后往下，再往上翘
    tail = [(0, .29, .47), (-.01, .50, .415), (-.075, .65, .64)]                       # 两节就够（文件小一点）
    quad_rig(m, hip=(0, .22, .44), chest=(0, -.17, .46), neck=(0, -.25, .55), top=(0, -.31, .87),
             legs=(.12, -.17, .20, .36), tail=tail)

    c = Clay(k=.05)
    # 身子：结实，胸口厚，背平
    c.tube([(0, .28, .43), (0, .12, .42), (0, -.04, .43), (0, -.17, .45)], r=[.165, .17, .175, .18], ry=[.155, .165, .165, .17],
           bones=['body', 'spine2'], name='torso')
    c.ell((0, -.18, .42), (.175, .155, .20), bone='spine2', name='chest')
    c.ell((.10, .21, .38), (.10, .15, .15), bone='leg.bl', both=True, k=.05, name='hip.L')
    c.tube([(0, -.20, .50), (0, -.26, .58)], r=[.14, .14], bone='neck', name='neck')
    # 头：和火花猫一样大的一家人脑袋，腮帮子鼓，嘴巴往前一点
    c.ell((0, -.31, .645), (.275, .23, .22), bone='head', name='head')
    c.ell((.115, -.415, .575), (.13, .11, .092), bone='head', both=True, k=.04, name='cheek.L')
    c.ell((0, -.505, .575), (.085, .066, .06), bone='head', k=.03, name='muzzle')
    # 腿：粗，爪子大
    PR = (.088, .10, .062)
    pf = leg(c, (.12, -.17, .38), (.12, -.18, 0), r=(.095, .07), paw=PR, bone='leg.fl', name='leg.fl')
    pb = leg(c, (.12, .20, .36), (.12, .21, 0), r=(.10, .07), paw=PR, bone='leg.bl', name='leg.bl')
    # 大腮毛：从耳根一直到下巴底下，每边七绺粗毛往外、往下飘；下巴一撮奶油色的胡子
    C = np.array([0, -.40, .615])
    ruffs = []
    for i, (a, L, r) in enumerate([(56, .075, .058), (75, .10, .066), (94, .115, .07), (113, .115, .07), (132, .105, .066),
                                   (151, .09, .06), (168, .075, .055)]):
        o = np.array([math.sin(math.radians(a)), 0, math.cos(math.radians(a))])
        b = C + o * np.array([.255, 0, .205]) + np.array([0, .05 + .03 * math.cos(math.radians(a)), 0])
        d = unit(o + np.array([0, .35, -.45]))
        tp = b + d * L
        mid = b + d * L * .5 + o * .012
        nm = f'ruff{i}.L'
        lock(c, [tuple(b - o * .035), tuple(mid), tuple(tp)], r, bone='head', both=True, name=nm, k=.035, tip=.02)
        ruffs += [nm, nm[:-1] + 'R']
    for i, x in enumerate((0, .055)):
        nm = f'beard{i}.L' if x else 'beard0'
        lock(c, [(x, -.47, .52), (x * 1.15, -.495, .46), (x * 1.3, -.49, .405)], .06 if x == 0 else .05, bone='head',
             both=x > 0, name=nm, k=.035, tip=.02)
        ruffs += [nm] + ([nm[:-1] + 'R'] if x else [])

    # 耳朵：高高的三角，里面奶油色长毛
    e = Puff([(0, 0), (.07, .015), (.095, .06), (.06, .17), (.010, .26, 1), (-.025, .17), (-.05, .07), (-.055, .02)],
             at=(.155, -.285, .775), dir=(.25, .04, 1), face=(.3, -1, .05), thick=.05, rim=.014, cup=.035, size=1.05)
    m.bone('ear.L', 'head', e.at(0, .02), e.at(.010, .25), both=True)
    c.cone(e.at(.004, -.01, -.03), e.at(.010, .22, -.01), .058, .007, bone='ear.L', both=True, k=.02, name='earback.L')

    fp = [c.prim_id(n) for n in ('head', 'cheek.L', 'cheek.R', 'muzzle')]
    paws = [c.prim_id(n) for n in ('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')]
    toe = paw_toes(pf, PR, n=3) + paw_toes(pb, PR, n=3)
    # 虎斑：从背中线往下的短笔画，长短交替、上粗下尖；腿上横两道，额头三道
    back = [band(c, y, z0, .63, lean=-.03, n=4, x0=.035, w=.021) for y, z0 in
            ((-.10, .46), (-.04, .52), (.02, .43), (.08, .51), (.14, .42), (.20, .50), (.255, .45))]
    legs = [on_skin(c, [(.23, y + .03, z + .012), (.22, y - .03, z), (.17, y - .085, z - .012)]) for y in (-.17, .20)
            for z in (.25, .16)]
    brow = [on_skin(c, [(x, -.44, .72), (x * 1.1, -.40, .79), (x * 1.2, -.34, .83)]) for x in (0, .065)]
    skin = Skin(BODY,
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), back_cut=.03, prim=fp),
                patch(STRIPE, shape='front', c=(0, 0, 0), poly=smooth_poly(CHEST, sym=True), back_cut=.3, depth=.0,
                      prim=[c.prim_id('chest'), c.prim_id('neck'), c.prim_id('torso')]),
                tiger_stripes(STRIPE, back, width=.021),
                tiger_stripes(STRIPE, legs, width=.017),
                tiger_stripes(STRIPE, brow, width=.015),
                prim_color([c.prim_id(n) for n in ruffs], CREAM),
                prim_color(paws, PAW),
                strokes(INK, toe, w=.005, prim=paws))
    body = m.add(c.build('body', skin, tris=1300, face=False))

    # 尾巴：长长的 S 形，浅色圈，尖上一大团火
    m.add(limb(body, [(0, .26, .47), (0, .42, .415), (-.03, .56, .45), (-.07, .65, .58), (-.075, .645, .70)],
               r=[.075, .062, .055, .05, .045], bones=['tail1', 'tail2'], skin=Skin(BODY, stripes(STRIPE, count=4, width=.3, u0=.25, u1=.85)),
               tris=150, name='tail', reach=.05, until=.25))
    fire(m, (-.075, .645, .66), dir=(0, .1, 1), face=(.5, -.85, 0), size=.40, kind='tall', bone='tail2', outer=FIRE, core=CORE,
         tris=200, cross=.75)
    # 背上的一团火：两团十字插的，侧面看是一排舌头，前后看也是火
    for nm, y, z, sz, kd, fl in (('backfire0', -.05, .575, .34, 'tall', False), ('backfire1', .10, .565, .24, 'small', True)):
        fire(m, (0, y, z), dir=(0, .15, 1), face=(1, 0, 0), size=sz, kind=kd, bone='body' if y > 0 else 'spine2',
             outer=FIRE, core=CORE, thick=sz * .36, name=nm, flip=fl, tris=int(20 + 420 * sz), cross=.7)
    # 耳尖的小火苗
    fire(m, e.at(.010, .25), dir=(.2, 0, 1), face=(.3, -1, 0), size=.13, kind='small', bone='ear.L', outer=FIRE, core=CORE,
         both=True, name='earfire', tris=64, cross=.75)
    # 四只脚踝外后面的小火苗（小，一片朝外的就够）
    for nm, y in (('leg.fl', -.12), ('leg.bl', .27)):
        fire(m, (.165, y, .065), dir=(.3, .5, 1), face=(1, -.35, 0), size=.105, kind='small', bone=nm, outer=FIRE, core=CORE,
             both=True, name='paw' + nm[3:] + 'fire', tris=36, cross=0, thick=.04)

    # 脸：圆眼睛上眼皮压下来一点（不是眯着），眉毛往下压；嘴角一颗暖白的大尖牙
    face(m, body, style='fierce', eye='bead', at=(0, -.31, .675), size=(.10, .118), gap=.122, iris=IRIS, pupil=INK,
         rim=INK, mouth=None, cheek=None, nose=None, brow='angry', brow_col=INK, skin_col=CREAM)
    m.add(face_draw(body, (0, -.55, .578), [
        ('fill', [(-.026, .016), (.026, .016), (0, -.011)], NOSE),
        ('line', [(-.026, .016), (.026, .016), (0, -.011), (-.026, .016)], .0042, INK),
        ('line', [(0, -.011), (0, -.024)], .0052, INK),
        ('line', [(-.062, -.014), (-.04, -.036), (-.017, -.033), (0, -.024)], .008, INK),
        ('line', [(.07, -.008), (.045, -.036), (.018, -.034), (0, -.024)], .008, INK),
        ('line', [(-.11, .0), (-.17, .008), (-.225, .02)], .0045, INK), ('line', [(-.11, -.02), (-.17, -.024), (-.225, -.024)], .0045, INK),
        ('line', [(.11, .0), (.17, .008), (.225, .02)], .0045, INK), ('line', [(.11, -.02), (.17, -.024), (.225, -.024)], .0045, INK)]))
    # 尖牙单独一小块，浮在嘴上面一点，暖白、不受光
    m.add(lit(face_draw(body, (0, -.55, .578), [('fill', [(.036, -.036), (.07, -.029), (.056, -.086)], FANG),
                                                 ('line', [(.036, -.036), (.056, -.086), (.07, -.029)], .0045, INK)],
                        name='fang', n=4, offset=.0048), .55))

    # 耳朵正面奶油色长毛，外圈橘色
    m.add(e.part('ear', Skin(BODY, e.fill(CREAM, [(-.012, .04), (.055, .045), (.07, .08), (.04, .17), (.01, .23, 1), (-.02, .16),
                                                  (-.035, .07)], sides='front')),
                 bone='ear.L', tris=110), both=True)
    return m
