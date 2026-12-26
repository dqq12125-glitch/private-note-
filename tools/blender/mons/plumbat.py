# 紫李蝠：圆滚滚的紫色小蝙蝠，浅紫的脸连着大肚皮，额头一个美人尖，一对里面是青绿色的大尖耳，
# 翅膀垂在身子两边（翼尖朝下，带青绿色的小叶斑和拇指爪），咧嘴笑露一颗小尖牙
from kit import *
from kit.bird import add_lr
from mons._fly31 import *

PLUM, DEEP, DARK, INK = '#a23fb6', '#7d2a96', '#62217a', '#4c1736'
LIGHT, SHADE, GREEN, GREEND = '#eabdef', '#c98bd8', '#97c256', '#6f9a44'
MASK = [(0, .055), (.12, .075), (.195, .16), (.222, .29), (.196, .40), (.155, .475), (.138, .505, 1),
        (.195, .545), (.232, .615), (.222, .695), (.175, .752), (.115, .762), (.056, .728), (0, .672, 1)]


def build():
    m = Mon('plumbat', gait='biped', energy=1.05, ear_soft=.55, habit='ear_flick', attack_style='wing', wing_speed=1.1, plant=True, tex_size=448)
    m.bone('body', None, (0, 0, .12), (0, 0, .48))
    m.bone('head', 'body', (0, 0, .48), (0, 0, .88))
    m.bone('leg.L', None, (.12, -.02, .14), (.12, -.07, 0), both=True)
    m.bone('ear.L', 'head', (.165, .0, .81), (.27, .0, 1.02), both=True)
    m.bone('tail1', 'body', (0, .2, .17), (0, .31, .13))

    c = Clay(k=.048)
    c.bean([(.035, 0, 0), (.08, .195, .18, 0), (.19, .272, .240, -.008), (.32, .268, .238, -.008), (.43, .230, .208, -.005),
            (.50, .20, .185, -.004), (.58, 0, 0)], bones=['body', 'head'], name='torso')
    c.ell((0, -.004, .66), (.292, .232, .222), bone='head', k=.05, name='head')
    skin = Skin(PLUM,
                gradient(DEEP, axis=(0, 0, -1), lo=-.34, hi=-.08, alpha=.5),
                patch(LIGHT, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.02, back_cut=None),
                patch(SHADE, shape='front', c=(0, 0, 0), depth=.02, back_cut=None, alpha=.9,
                      poly=smooth_poly([(0, .055), (.12, .075), (.19, .15), (.10, .128), (0, .122)], sym=True)),
                strokes(SHADE, [[(-.1, -.215, .488), (-.052, -.228, .462), (0, -.233, .455), (.052, -.228, .462), (.1, -.215, .488)]],
                        w=.013, depth=.07, both=False),
                patch('#bd6fcd', shape='front', c=(-.088, 0, .832), r=(.036, .017), depth=.02),          # 额头一块柔光
                # 背上：从头顶顺下来一道深色，两肩各一片青绿小叶，和翅膀上的叶斑呼应
                strokes(DEEP, [[(-.085, .235, .47), (-.04, .238, .435), (0, .24, .405), (.04, .238, .435), (.085, .235, .47)],
                               [(-.06, .245, .375), (0, .248, .325), (.06, .245, .375)],
                               [(-.035, .24, .29), (0, .242, .255), (.035, .24, .29)]], w=.017, depth=.09, both=False),
                spots(GREEN, [(.105, .218, .355, .03), (.162, .185, .30, .022)], stretch=(.75, 1, 1.5)),
                shade=.18)
    body = m.add(c.build('body', skin, tris=1900, face=False))

    # 脚：单独一块，三个圆脚趾
    ft = Clay(k=.02)
    ft.ell((.12, -.075, .050), (.078, .118, .054), bone='leg.L', name='foot')
    for dx in (-.048, 0, .048):
        ft.ell((.12 + dx, -.180 + abs(dx) * .35, .034), (.031, .040, .034), bone='leg.L', k=.010, name='toe')
    foot = ft.build('foot.L', Skin(PLUM, gradient(DEEP, axis=(0, 0, -1), lo=-.04, hi=-.005, alpha=.5),
                                   strokes(INK, [[(.0965, -.206, .060), (.0965, -.206, .016)], [(.1435, -.206, .060), (.1435, -.206, .016)]],
                                           w=.0055, depth=.05, both=False), shade=.1), tris=230, face=False, sym=False)
    foot.bone, foot.w = 'leg.L', None
    pair(m, foot, dense=.8)

    face(m, body, style='bead', at=(0, -.232, .632), size=(.098, .128), gap=.122, iris='#8c3f6e', pupil='#43102c', rim=INK,
         mouth=None, cheek=None, skin_col=LIGHT, lid_col=LIGHT)
    m.add(face_draw(body, (0, -.25, .548), [
        ('fill', [(-.028, .032), (0, .037), (.028, .032), (.009, .011), (-.009, .011)], '#5d1c45'),
        ('line', [(-.07, -.004), (-.04, -.027), (0, -.033), (.04, -.023), (.072, .006)], .0078, INK),
        ('fill', [(.022, -.031), (.048, -.022), (.034, -.062)], '#ffffff'),
        ('line', [(.022, -.031), (.034, -.062), (.048, -.022)], .0036, INK, .0)]))

    # 大尖耳：里面青绿色，一直绿到耳尖
    ear = Puff([(-.105, -.02), (-.103, .06), (-.072, .15), (-.016, .232), (.016, .255, 1), (.055, .19), (.092, .095),
                (.100, -.02)], at=(.168, .0, .805), dir=(.37, 0, 1), face=(.14, -1, .05), thick=.072, rim=.016, cup=.03, bend=-7)
    e = plate(ear, 'ear.L', Skin(PLUM, ear.fill(GREEN, [(-.052, .02), (-.066, .075), (-.044, .145), (-.004, .205), (.013, .234, 1),
                                                       (.040, .185), (.055, .13, 1), (.050, .10), (.062, .075, 1), (.055, .02), (.0, .004)],
                                                sides='front'),
                                 ear.fill(GREEND, [(.013, .234, 1), (.040, .185), (.055, .13, 1), (.050, .10), (.062, .075, 1), (.055, .02),
                                                   (.030, .012), (.028, .10), (.022, .17)], sides='front', alpha=.55),
                                 ear.line(DEEP, [(.004, .02), (.006, .11), (.010, .20)], .02, sides='back', alpha=.7), shade=.12),
              bone='ear.L', tol=.0011, gap=.055, grid=.09, same=False)
    pair(m, e)

    # 翅膀：收着的时候裹在身侧，拇指爪在肩膀前面，翼尖朝下，后缘贴着腰往后；分两节
    out = [(-.03, -.022), (.05, -.016), (.115, .006), (.158, .030), (.174, .062), (.168, .125), (.138, .215), (.088, .31), (.020, .40),
           (-.052, .478, 1), (-.056, .420), (-.080, .366), (-.116, .334), (-.152, .322, 1), (-.146, .24), (-.122, .15), (-.092, .07), (-.062, .012)]
    tip, knee, wrist = (-.045, .465), (.10, .21), (.150, .05)
    w = Puff(out, at=(.246, -.066, .500), dir=(.26, .015, -1), face=(.88, -.47, .2), thick=.044, rim=.013, cup=-.032)
    assert w.at(.1, .1)[1] < w.at(-.1, .1)[1]                           # 剪影的 x 正方向朝前
    VEIN = '#c169d4'
    layers = [w.fill('#8a309f', [(.15, .06), (.11, .24), (-.045, .46, 1), (.012, .31), (.075, .16)], alpha=.8),
              w.edge(DARK, .016),
              w.line(DARK, [wrist, (.146, .14), (.10, .25), (.03, .355), (-.048, .47)], .020, taper=False),
              w.line(DARK, [wrist, (.085, .16), (-.02, .27), (-.150, .320)], .0075, taper=False),
              w.line(DARK, [wrist, (.112, .17), (.045, .29), (-.055, .415)], .0065, taper=False),
              w.line(DARK, [wrist, (.06, .085), (-.03, .115), (-.095, .10)], .0075),
              w.line(VEIN, [(.150, .10), (.128, .19), (.078, .285)], .0055),
              w.line(GREEN, [(.012, .150), (-.030, .163), (-.072, .163)], .013),
              w.line(GREEN, [(.050, .215), (.010, .252), (-.036, .280)], .014),
              w.line(GREEN, [(.032, .335), (.006, .362), (-.018, .380)], .009)]
    part = plate(w, 'wing.L', Skin('#9a3aae', *layers, shade=.12), bone='wing.L', tol=.0011, gap=.06, grid=.075)
    x, y, _ = w.local(part.v)
    f = smoothstep(.13, .29, y).astype(np.float32)
    part.w = {'wing.L': 1 - f, 'wing.tipL': f}
    m.bone('wing.L', 'body', w.at(0, 0), w.at(.03, .20), both=True)
    m.bone('wing.tipL', 'wing.L', w.at(.03, .20), w.at(*tip))
    m.bone('wing.tipR', 'wing.R', mirror(w.at(.03, .20)), mirror(w.at(*tip)))
    pair(m, part)
    # 拇指爪：肩膀前面往上翘的一只小钩，尖是青绿色
    k0, k1, k2, k3 = (np.asarray(w.at(*q)) for q in ((.140, .075, .012), (.156, .030, .026), (.178, .000, .034), (.212, -.018, .030)))
    hook = tube('claw.L', [k0, k1, k2, k3], [.030, .029, .021, .004],
                Skin(PLUM, lambda ctx, cur: mix(cur, GREEN, smoothstep(.44, .50, ctx.uv[:, 0])[:, None])), 'wing.L', segs=7, samples=7, cap=.4)
    pair(m, hook, dense=.8)

    m.add(limb(body, [(0, .19, .18), (0, .27, .13), (0, .32, .15)], r=[.05, .032, .012], bone='tail1', skin=Skin(PLUM, shade=.3),
               tris=90, name='tail'))

    W = Wing(w.at(0, 0), w.at(*tip), np.asarray(w.at(-.1, .2)) - w.at(.1, .2))
    kw = dict(m=m, centre=(0, 0, .46), pitch=38, hover=.24, scale=1.42, legs=25, tail=-20, back=4,
              wing_loc=(-.02, .05, -.01))
    return clips(m, {'fly': (18, True, air(W, amp=42, tip=30, base=10, **kw)),
                     'glide': (36, True, air(W, flap=False, **kw))},
                 fix=lambda cw: wings_up(cw, up=48, tip=20, fwd=10))
