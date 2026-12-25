# 符文石：灰蓝色的蛋形小石头，奶白的脸和肚皮，额头一颗青色水晶、肚子一颗四角星，身上两侧刻着符文，背上几道石缝
import math
import numpy as np
from kit import *
from mons._mon69b import weld, tuck
from mons._mon69c import shade_under

STONE, DEEP, DARK, CREAM, SHADE, INK = '#92a5ac', '#6d8692', '#586b74', '#e1eef5', '#a1cede', '#163843'
CYAN, CYAN_HI, CYAN_LO = '#63dbe5', '#b7f6f8', '#2fa9c6'
# 脸和肚皮是一整块（右半边，从下往上）：肚子 → 脖子处收 → 两腮 → 眼睛上方两个拱
MASK = [(0, .040), (.130, .050), (.196, .155), (.238, .255), (.234, .370), (.205, .445), (.186, .490, 1), (.240, .532), (.264, .595), (.242, .650),
        (.226, .672, 1), (.224, .725), (.190, .776), (.138, .790), (.088, .768), (.062, .718), (.050, .684), (0, .678)]
CHIN = [(0, .452), (.092, .462), (.176, .486), (.200, .516, 1), (.150, .512), (.085, .500), (0, .496)]
# 符文笔画（横 u、竖 v，都在 -1..1）：自己编的记号
G = {'a': [[(-.7, .9), (.6, .9), (-.6, -.9), (.7, -.9)]],
     'b': [[(-.8, .8), (-.8, -.8), (.8, -.8), (.8, .8)], [(0, .5), (0, -.8)]],
     'c': [[(.7, .9), (-.5, .9), (-.5, -.9)], [(-.5, .1), (.3, .1)]],
     'd': [[(-.7, .9), (-.7, -.9)], [(.7, .9), (.7, -.9)], [(-.7, .3), (.7, -.3)]],
     'e': [[(-.6, .9), (-.6, -.8), (.6, .8), (.6, -.9)]],
     'f': [[(-.8, -.9), (0, .9), (.8, -.9)], [(-.4, -.1), (.4, -.1)]],
     'g': [[(-.6, .9), (-.6, -.9)], [(.7, .9), (-.6, 0), (.7, -.9)]],
     'h': [[(-.6, .8), (.6, .8), (.6, -.8), (-.6, -.8)], [(-.4, 0), (.6, 0)]],
     'i': [[(.4, .9), (.4, -.6), (-.1, -.9), (-.6, -.5)]],
     'j': [[(-.8, -.9), (-.8, .9), (0, 0), (.8, .9), (.8, -.9)]],
     'k': [[(-.6, -.9), (-.6, .9), (.6, .6), (.5, .1), (-.6, 0)]]}
# (记号, 前后 y, 高 z, 半大小, 歪几度)：从侧面看，三个排在后脑勺，八个顺着背上的鼓包一行行往后上走
RUNES_L = [('a', -.010, .902, .037, -34), ('b', .066, .828, .036, -32), ('c', .124, .742, .035, 18), ('d', .172, .492, .036, 20), ('e', .234, .534, .034, 18),
           ('f', .300, .580, .031, 16), ('g', .196, .378, .038, 20), ('h', .272, .426, .033, 18), ('i', .340, .468, .032, 16),
           ('j', .222, .262, .037, 20), ('k', .304, .312, .034, 18)]
RUNES_R = [('e', .015, .905, .035, 34), ('h', .092, .832, .033, 32), ('g', .146, .744, .034, -12), ('f', .172, .492, .036, -20), ('i', .234, .534, .032, -18),
           ('j', .300, .580, .031, -16), ('k', .196, .378, .037, -20), ('a', .272, .426, .033, -18), ('c', .340, .468, .032, -16),
           ('d', .222, .262, .036, -20), ('b', .304, .312, .033, -18)]


def rune_layers(c, table, side):
    """把记号一个个贴到石头表面上：深色刻痕 + 下缘一道亮边"""
    out = []
    for key, y, z, s, tilt in table:
        p, n = c.surface((0, y - (.016 if z < .6 else .020), z), (side, 0, 0))
        p, n = np.asarray(p, float), unit(np.asarray(n, float))
        T = unit(np.cross((0, 0, 1), n)); U = np.cross(n, T)
        ca, sa = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
        T, U = T * ca + U * sa, U * ca - T * sa
        lines = []
        for seg in G[key]:
            pts = []
            for (u0, v0), (u1, v1) in zip(seg[:-1], seg[1:]):
                for t in (0, .5):
                    pts.append(p + T * s * .78 * (u0 + (u1 - u0) * t) + U * s * (v0 + (v1 - v0) * t))
            pts.append(p + T * s * .78 * seg[-1][0] + U * s * seg[-1][1])
            lines.append(pts)
        kw = dict(dir=tuple(n), depth=.06, both=False, taper=False)
        out.append(strokes('#c3d5db', [[tuple(q - U * .0085 + T * .004) for q in l] for l in lines], w=.0060, **kw))
        out.append(strokes('#405761', [[tuple(q) for q in l] for l in lines], w=.0086, **kw))
    return out


def calm_arms(cw):
    """小短手别甩太开：倒下时不盖到脸上，走和打的时候收一点"""
    from mathutils import Quaternion
    k = dict(faint=.12, walk=.6, run=.6, attack=.55, hit=.6).get(cw.name)
    if k is None:
        return
    stiff = dict(faint=.12, attack=.5, hit=.5, cast=.3, happy=.55).get(cw.name)      # 石头身子：脸别折到肚皮上、后脑勺别折到鼓包上
    if stiff is not None:
        for rec in cw._data.get('head', {}).values():
            q = Quaternion().slerp(Quaternion(rec['q']), stiff)
            rec['q'] = (float(q.w), float(q.x), float(q.y), float(q.z))
    if cw.name == 'cast':
        for rec in cw._data.get('body', {}).values():
            q = Quaternion().slerp(Quaternion(rec['q']), .5)
            rec['q'] = (float(q.w), float(q.x), float(q.y), float(q.z))
    for b in ('arm.L', 'arm.R'):
        for rec in cw._data.get(b, {}).values():
            q = Quaternion().slerp(Quaternion(rec['q']), k)
            rec['q'] = (float(q.w), float(q.x), float(q.y), float(q.z))


def build():
    m = Mon('runelet', gait='biped', habit='look', energy=.9, heaviness=1.15, attack_style='lunge', plant=True, idle_sec=3.2)
    m.bone('body', None, (0, 0, .13), (0, 0, .50))
    m.bone('head', 'body', (0, 0, .50), (0, 0, .97))
    m.bone('arm.L', 'body', (.270, -.06, .465), (.378, -.09, .27), both=True)
    m.bone('leg.L', None, (.155, .015, .15), (.162, .005, 0), both=True)

    c = Clay(k=.040)
    # 身子：背上鼓一个圆包，最鼓在 .35～.45 高；头是单独一颗圆球压在上面，后脑勺和鼓包之间有一道凹
    c.bean([(.070, 0, 0, .024), (.098, .180, .176, .040), (.150, .264, .258, .066), (.205, .306, .322, .087), (.290, .331, .364, .099),
            (.380, .334, .378, .107), (.450, .320, .368, .110), (.520, .284, .342, .098), (.590, .248, .290, .094), (.640, .198, .220, .098),
            (.690, 0, 0, .100)], bones=['body'], name='torso')
    c.ell((0, -.020, .736), (.300, .308, .262), bone='head', k=.026, name='skull')
    c.box((0, -.214, .800), (.150, .084, .104), round=.078, bone='head', k=.060, name='forehead')      # 额头立起来，宝石正正地嵌在上面
    c.ell((0, -.140, .632), (.320, .216, .144), bone='head', k=.050, name='brow')                       # 鼓出来的脸和两腮
    c.ell((.160, .020, .078), (.085, .110, .088), bone='leg.L', both=True, k=.026, crease=.2, name='foot.L')
    torso = [c.prim_id(n) for n in ('torso', 'skull', 'forehead', 'brow')]
    feet = [c.prim_id('foot.L'), c.prim_id('foot.R')]
    crack = dict(w=.0052, depth=.12, dir=(0, 1, 0), both=False)
    skin = Skin(STONE,
                gradient(DEEP, axis=(0, 0, -1), lo=-.30, hi=-.12),
                prim_color(feet, DEEP),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=-.05, prim=torso,
                      edge_col=SHADE, edge_w=.005),
                patch(SHADE, shape='front', c=(0, 0, 0), poly=smooth_poly(CHIN, sym=True), depth=-.10, prim=torso),
                patch(SHADE, shape='front', c=(0, 0, 0), depth=-.05, prim=torso,
                      poly=smooth_poly([(0, .040), (.130, .050), (.196, .150), (.236, .245, 1), (.140, .160), (0, .134)], sym=True)),
                *rune_layers(c, RUNES_L, 1), *rune_layers(c, RUNES_R, -1),
                # 头和鼓包交界的那道折线（两侧各一道）、头顶边上一道短裂缝
                *[strokes('#3d5561', [[(s * .18, .300, .686), (s * .24, .245, .640), (s * .28, .150, .578)]], w=.0075, depth=.10, dir=(s, .4, 0),
                          both=False) for s in (1, -1)],
                strokes('#3d5561', [[(.150, -.020, .965), (.178, -.055, .925), (.176, -.085, .885), (.192, -.105, .855)]], w=.0062, depth=.10,
                        dir=(.55, -.35, .75), both=False),
                # 背上的石缝
                strokes('#4a606b', [[(.255, .17, .768), (.18, .20, .800), (.08, .22, .870)], [(.18, .20, .800), (.14, .24, .750)]], **crack),
                strokes('#4a606b', [[(-.24, .28, .590), (-.15, .33, .500), (-.10, .36, .395)], [(-.15, .33, .500), (-.17, .33, .440)]], **crack),
                strokes('#4a606b', [[(.25, .20, .155), (.155, .28, .200), (.04, .33, .295)], [(.155, .28, .200), (.12, .25, .140)]], **crack),
                patch('#7d929b', c=(0, .355, .535), r=(.110, .08, .020), prim=torso))
    body = m.add(c.build('body', skin, tris=2500, face=False, voxel=.0085))
    z = body.v[:, 2]
    f = np.asarray(smoothstep(.36, .70, z), float)                  # 头和身子之间慢慢过渡，后仰时后脑勺不折成一条缝
    face_ = np.asarray(smoothstep(-.10, -.22, body.v[:, 1]), float)
    f = f * (1 - face_) + np.asarray(smoothstep(.42, .535, z), float) * face_      # 正面的脸以上整块跟头走，眼睛、嘴才不会被皮盖住
    rest = sum(np.asarray(a, float) for b, a in body.w.items() if b != 'head')
    body.w = {b: (f if b == 'head' else np.where(rest > 1e-6, np.asarray(a, float) / np.maximum(rest, 1e-6), float(b == 'body')) * (1 - f))
              for b, a in body.w.items()}

    face(m, body, style='bead', at=(0, -.37, .676), size=(.068, .100), gap=.134, iris='#3f7f8f', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=CREAM)
    # 张成圆圈的小嘴
    m.add(tuck(face_draw(body, (0, -.40, .590), [('oval', (0, 0, .0330, .0390), '#4a1a1e'), ('oval', (0, 0, .0265, .0325), '#a8433f'),
                                            ('oval', (.0045, -.0140, .0190, .0165), '#f0968c')], offset=.0034), .0028))
    # 肚子上的四角星：胖胖的腰，深蓝边，左上亮、右下暗
    Q1 = [(0, .101), (.0080, .093), (.0185, .057), (.0300, .036), (.0360, .0300), (.057, .0190), (.089, .0085), (.096, 0)]
    Q2 = [(0, .085), (.0050, .078), (.0130, .050), (.0235, .0300), (.0300, .0235), (.050, .0130), (.075, .0052), (.081, 0)]
    star = lambda q: q + [(x, -z) for x, z in q[-2::-1]] + [(-x, -z) for x, z in q[1:]] + [(-x, z) for x, z in q[-2:0:-1]]
    m.add(weld(face_draw(body, (0, -.36, .315), [
        ('fill', star(Q1), INK), ('fill', star(Q2), CYAN),
        ('fill', [(-.0010, .075), (-.0115, .045), (-.0205, .0275), (-.0275, .0205), (-.046, .0110), (-.070, .0010), (-.030, .0000), (-.004, .004), (0, .030)], CYAN_HI),
        ('fill', [(.0010, -.075), (.0115, -.045), (.0205, -.0275), (.0275, -.0205), (.046, -.0110), (.070, -.0010), (.030, .0000), (.004, -.004), (0, -.030)],
         '#48c4d8')], name='star', bone='body', dense=2.2), body))
    # 两只短短的扁鳍手，垂在身侧正中
    m.add(limb(body, [(.258, -.055, .485), (.316, -.064, .410), (.362, -.076, .330), (.378, -.084, .292)], r=[.054, .068, .066, .045],
               ry=[.046, .042, .036, .028], up=(0, 1, 0), bone='arm.L',
               skin=Skin(STONE, gradient(DEEP, axis=(0, 0, -1), lo=-.36, hi=-.26)), tris=260, voxel=.007), both=True)
    # 额头的水晶：圆角的菱形宝石，左上几面亮、右下几面深蓝，外面一圈深蓝粗边
    p, n = surface_at(body, (0, -.5, .828), (0, -1, 0))
    kite = lambda k: [(0, .091 * k), (.030 * k, .072 * k), (.064 * k, .030 * k), (.070 * k, .004 * k), (.055 * k, -.030 * k), (.022 * k, -.074 * k),
                      (0, -.086 * k), (-.022 * k, -.074 * k), (-.055 * k, -.030 * k), (-.070 * k, .004 * k), (-.064 * k, .030 * k), (-.030 * k, .072 * k)]
    m.add(tuck(face_draw(body, (0, -.5, .828), [('fill', kite(1.02), INK)], name='gemring', offset=.0036, dense=1.4), .0040))
    K = .87; g = lambda q: [(x * K, z * K) for x, z in q]           # 宝石占身高一成五，上下都露出灰石头
    e = Puff(kite(K), at=tuple(np.asarray(p, float) - np.asarray((0, -1, .20)) * -.006), dir=(0, .20, 1), face=(0, -1, .20), thick=.056, rim=.017)
    q = e.part('gem', Skin(CYAN, e.fill(CYAN_HI, g([(-.066, .010), (-.030, .070), (-.002, .088), (-.004, .046), (-.034, .012)]), sides='front'),
                           e.fill('#8ceaf0', g([(0, .046), (.002, .086), (.032, .068), (.064, .026), (.036, .010)]), sides='front'),
                           e.fill('#3fb2d8', g([(-.066, .000), (-.034, .008), (-.008, -.042), (-.002, -.084), (-.026, -.070), (-.054, -.030)]), sides='front'),
                           e.fill('#2a8cc4', g([(.066, .000), (.034, .008), (.004, -.042), (.002, -.084), (.026, -.070), (.054, -.030)]), sides='front'),
                           shade=.3), bone='head', tris=180, voxel=.004)
    q.dense = 1.8
    m.add(q)
    shade_under(body, .115, .19, .22)
    return clip_tweak(m, calm_arms)
