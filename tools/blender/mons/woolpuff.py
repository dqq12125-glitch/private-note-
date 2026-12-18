# 羊毛球：圆滚滚一团卷毛的小羊。白白的脸是光滑的椭圆，头顶一撮卷毛，两边一对棕色的大卷角，
# 耳朵往下耷拉在角底下，四条短短的腿几乎藏在毛里，屁股后面高高一团卷卷的毛尾巴；身上是一圈大的扇贝边，有几个小卷
from kit import *
import numpy as np

WOOL, WOOL_D, WOOL_S, FACE = '#faf7f1', '#dac9c6', '#c4aeab', '#fdfcfa'
HORN, HORN_D, HORN_L, CURL = '#7a564c', '#593835', '#a07a6c', '#987368'
LEG, HOOF, INK, IRIS = '#dac9c6', '#b49997', '#451c1b', '#a8683c'

CORE_C, CORE_R = (0, .08, .30), (.32, .36, .26)                   # 身子：矮一点、扁一点，毛一直垂到脚上


def horn_pts(side=1):
    """一只卷角：从头顶往后翻、往下、再往前卷进去；卷得慢、粗细收得慢（侧面看是个圆圈，正面看框住头顶两角）"""
    C = np.array([.30 * side, -.115, .825])
    ps = np.radians(28)                                             # 卷的那一面往前转一点，正面、原画的角度都看得到卷
    h = np.array([side * np.sin(ps), np.cos(ps), 0]); nrm = np.array([side * np.cos(ps), -np.sin(ps), 0])
    out = []
    for t in np.linspace(0, 1, 30):
        a = np.radians(-25 + 420 * t)
        R = .118 - .068 * t ** .9
        p = C + R * np.sin(a) * h + np.array([0, 0, R * np.cos(a)]) + (-.07 + .075 * t) * nrm
        out.append(tuple(p) + (.055 - .027 * t,))
    return out


def build():
    m = Mon('woolpuff', gait='quad', ear_soft=1.2, tail_wag=1.0)
    m.bone('body', None, (0, .30, .30), (0, -.12, .36))
    m.bone('head', 'body', (0, -.12, .40), (0, -.26, .98))
    m.bone('tail1', 'body', (0, .40, .40), (-.05, .52, .46))
    m.bone('leg.fl', None, (.14, -.08, .12), (.14, -.09, 0), both=True)
    m.bone('leg.bl', None, (.14, .22, .12), (.14, .23, 0), both=True)
    m.bone('ear.L', 'head', (.20, -.27, .64), (.265, -.265, .555), both=True)

    c = Clay(k=.03)
    # 身子：一大团，外面撒一圈少而大的团子（干净的扇贝边，不是爆米花）；正下方腿那里不撒
    c.ell(CORE_C, CORE_R, bone='body', name='core')
    body_lumps = lumps_on(c, (0, .08, .31), CORE_R, n=30, size=.108, sink=.64, jitter=.08, vary=.12,
                          keep=lambda p, n: n[2] > -.78 and not (n[1] < -.55 and n[2] > -.2),
                          bone='body', k=.045, seed=4, name='wb')
    # 脑袋：一团卷毛，前面露出一张光滑的白脸（脸往前凸一点）
    c.ell((0, -.30, .60), (.215, .15, .20), bone='head', k=.04, name='face')
    c.ell((0, -.17, .655), (.235, .185, .215), bone='head', k=.04, name='headcore')
    head_lumps = lumps_on(c, (0, -.17, .665), (.235, .185, .215), n=34, size=.066,
                          keep=lambda p, n: n[1] > -.5 or n[2] > .55, bone='head', k=.02, seed=5, jitter=.2, name='wh')
    # 四条小短腿：.07 长、粗粗的，差不多藏在毛下面
    for nm, (x, y) in (('leg.fl', (.14, -.09)), ('leg.bl', (.14, .22))):
        c.tube([(x, y, .13), (x, y - .004, .045)], r=[.07, .068], bone=nm, k=.02, both=True, name=nm)
        c.ell((x, y - .008, .03), (.07, .074, .032), bone=nm, k=.012, both=True, name='hoof.' + nm[4:])
    # 尾巴：屁股后面高高的一团卷毛，偏到一边
    tail_lumps = lumps_on(c, (-.05, .47, .45), (.085, .07, .08), n=9, size=.055, sink=.5, jitter=.1, bone='tail1', k=.02, seed=7, name='wt')
    legs = [c.prim_id(n) for n in ('leg.fl', 'leg.fr', 'leg.bl', 'leg.br')]
    hooves = [c.prim_id(n) for n in ('hoof.fl', 'hoof.fr', 'hoof.bl', 'hoof.br')]
    face_p = c.prim_id('face')
    curls = [(p + n * s * .55, n, s * (.42 if s > .09 else .5), (j * 67) % 360) for j, (p, n, s) in enumerate(body_lumps + head_lumps + tail_lumps)
             if n[2] > -.35 and j % 2 == 0]
    skin = Skin(WOOL,
                gradient(WOOL_D, axis=(0, 0, -1), lo=-.24, hi=-.1, alpha=.8),
                prim_color(face_p, FACE),
                prim_color(legs, LEG), prim_color(hooves, HOOF),
                fold_ao(.4, col=WOOL_S, lo=.3, hi=.92),
                curl_marks(CURL, curls, w=.0055, turns=.75, alpha=.8),
                top_light(.3, col='#ffffff', thresh=.6, soft=.2))
    body = m.add(c.build('body', skin, tris=2700, face=(0, -1, .1), voxel=.0075))

    # 卷角
    for side, nm in ((1, 'hornL'), (-1, 'hornR')):
        h = Clay(k=.02)
        h.tube(horn_pts(side), bone='head', name='horn')
        hs = Skin(HORN, stripes(HORN_D, by='u', count=10, width=.28, u0=.05, u1=.95, alpha=.5),
                  top_light(.5, col=HORN_L, thresh=.45, soft=.25), fold_ao(.4, col=HORN_D))
        m.add(h.build(nm, hs, tris=330, voxel=.0055, face=False, sym=False))

    # 耳朵：短、往下耷拉 50° 左右，塞在角底下，里面粉一点
    m.add(limb(body, [(.20, -.27, .645), (.24, -.272, .60), (.262, -.268, .555)], r=[.03, .042, .03], ry=[.017, .021, .015], bone='ear.L',
               skin=Skin(WOOL, gradient('#e8cfcb', axis=(0, -1, 0), lo=.2, hi=.25, alpha=.8)), tris=130), both=True)

    # 脸：大棕眼睛、小鼻子、「w」嘴
    face(m, body, style='bead', at=(0, -.45, .63), size=(.098, .112), gap=.15, iris=IRIS, pupil='#2a1210', rim=INK,
         mouth=None, cheek=None, skin_col=FACE)
    m.add(face_draw(body, (0, -.46, .54), [('oval', (0, .012, .016, .009), '#6b3b34'),
                                              ('line', [(0, .006), (0, -.01)], .006, INK),
                                              ('line', [(-.04, .002), (-.022, -.014), (0, -.01), (.022, -.014), (.04, .002)], .0075, INK)]))
    return m
