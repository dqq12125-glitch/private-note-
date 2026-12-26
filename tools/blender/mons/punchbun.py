# 拳包子：软软的圆包子羊。两只从侧面看是一整圈的粉纹卷角，奶白的心形脸连着白肚皮，珊瑚色手尖，
# 底下六只短短的小肉脚，背后正中一团云尾巴
from kit import *
from mons._mon46 import calm
from mons._mon65 import rigid_face, ring_horn, horn_part, u_bands, u_lines, rim_crescent, ground, lean
from mons._mon65b import eye_art, swap_eyes

CREAM, WHITE, TAN, CORAL, ROSE = '#fde7bb', '#fffdfa', '#e8c59a', '#f7806c', '#dd675c'
INK, LILAC = '#5a3a28', '#dedcf0'
# 脸和肚皮是一整块白：额头两瓣、腮下收一下、肚子再鼓出来，下沿一条顺的弯
MASK = [(0, .085), (.075, .092), (.15, .145), (.232, .18), (.286, .265), (.292, .35), (.255, .45), (.198, .54), (.23, .60),
        (.276, .665), (.286, .745), (.262, .828), (.20, .888), (.11, .893), (0, .835, 1)]
UNDER = [(0, .07), (.075, .08), (.15, .135), (.24, .17), (.30, .255), (.245, .222), (.135, .19), (0, .165)]

TURN, HC = 53, (.360, .066, .787)
HORN, HORN_R = ring_horn(HC, TURN, [(88, .102, .0, .084), (0, .102, .0, .083), (-90, .102, .006, .079),
                                    (-180, .092, .042, .067), (-270, .060, .092, .055), (-360, .038, .140, .044),
                                    (-430, .034, .185, .035), (-500, .044, .238, .016)],
                         [(.15, -.03, .845, .07), (.24, -.015, .89, .085)])


def build():
    m = Mon('punchbun', gait='hop', energy=1.0, habit='look', ear_soft=.6, tail_wag=.8, attack_style='lunge')
    m.bone('body', None, (0, 0, .14), (0, 0, .56))
    m.bone('head', 'body', (0, 0, .56), (0, 0, .98))
    m.bone('arm.L', 'body', (.275, -.13, .50), (.36, -.29, .33), both=True)
    m.bone('tail1', 'body', (.09, .24, .30), (.17, .52, .34))

    c = Clay(k=.04)
    c.bean([(.055, 0, 0), (.08, .25, .215), (.13, .345, .305), (.20, .400, .345), (.29, .421, .362), (.39, .408, .353), (.50, .364, .323),
            (.585, .336, .304), (.68, .341, .300), (.74, .340, .294), (.765, .337, .290), (.995, 0, 0)],
           bones=['body', 'head'], name='torso')
    c.ell((0, -.045, .735), (.312, .275, .205), bone='head', k=.06, name='head')
    # 小肉脚：前面一对大、两侧一对、后面一对小，往下收细，中间留空
    feet = [('f', (.145, -.17, .12), (.156, -.218, .060), .080, .073), ('s', (.285, -.03, .12), (.312, -.045, .060), .080, .070),
            ('b', (.20, .19, .115), (.225, .222, .056), .076, .064)]
    for n, a, b, r0, r1 in feet:
        c.tube([a, b], r=[r0, r1], bone='body', both=True, k=.022, crease=.3, name=f'toe{n}.L')
    c.tube([(0, .20, .10), (0, .235, .048)], r=[.058, .05], bone='body', k=.022, crease=.3, name='toem')
    tips = [(b[0] * s, b[1] - r1 * .75, .045, .034) for n, a, b, r0, r1 in feet[:2] for s in (1, -1)]
    skin = Skin(CREAM,
                gradient(TAN, axis=(0, 0, -1), lo=-.27, hi=-.07, alpha=.6),
                spots('#fff0cc', tips, both=False),
                patch(WHITE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.03, back_cut=.1),
                patch(LILAC, shape='front', c=(0, 0, 0), poly=smooth_poly(UNDER, sym=True), depth=.03, back_cut=.1,
                      soft=.012, alpha=.55))
    body = rigid_face(m.add(c.build('body', skin, tris=1770, face=False)), .49, .55)

    # 短手垂在身侧靠前，指尖一截珊瑚色，上面两道指缝
    arm = [(.265, -.12, .53), (.345, -.205, .455), (.372, -.258, .385), (.346, -.295, .32)]
    sk = Skin(CREAM, gradient(CORAL, axis=(0, 0, -1), lo=-.425, hi=-.405),
              strokes(INK, [[(.332, -.375, .365), (.322, -.375, .32), (.326, -.365, .288)],
                            [(.374, -.365, .378), (.368, -.365, .333), (.366, -.355, .302)]], w=.0064, depth=.14, both=False))
    m.add(limb(body, arm, r=[.05, .062, .069, .047], bone='arm.L', skin=sk, tris=210, name='arm.L'), both=True)

    face(m, body, style='shiny', at=(0, -.34, .752), size=(.178, .172), gap=.150, iris='#d88a4c', pupil='#57290f',
         rim=INK, sclera='#fffaf2', mouth=None, cheek=None, nose=None, skin_col=WHITE)
    swap_eyes(m, eye_art(.66, .68, INK, '#ffffff', '#613619', '#dd9a5c'))
    m.add(face_draw(body, (0, -.36, .712), [
        ('line', [(-.030, .010), (-.008, -.007), (.014, -.004), (.031, .010)], .008, INK)], name='nose'))
    m.add(face_draw(body, (0, -.36, .632), [
        ('fill', [(-0.088, 0.026), (-0.049, 0.024), (-0.027, 0.033), (0.000, 0.017), (0.027, 0.033), (0.054, 0.024), (0.090, 0.028),
                  (0.068, -0.042), (0.027, -0.073), (-0.022, -0.074), (-0.065, -0.045)], INK),
        ('fill', [(-0.073, 0.012), (-0.027, 0.017), (0.000, 0.001), (0.027, 0.017), (0.073, 0.013), (0.056, -0.037),
                  (0.022, -0.061), (-0.018, -0.061), (-0.054, -0.039)], '#a95a40'),
        ('fill', [(-0.049, -0.040), (-0.015, -0.021), (0.027, -0.019), (0.054, -0.035), (0.022, -0.061), (-0.018, -0.061)],
         '#f2a487')]))

    m.add(horn_part('horn.L', HORN, HORN_R, Skin(CREAM, top_light(.3, col='#fff5dc'),
                                                 rim_crescent(CORAL, HC, TURN, .186, -100, 118, .085, u_max=.66),
                                                 u_bands(CORAL, [(.05, .215)]), u_lines(INK, (.215,))),
                    segs=9, samples=33), both=True)

    # 云朵尾巴：一团，五个圆瓣。往左边（+x）让 .15：原画那个角度尾巴从身子旁边露出来，放正中就全被挡住；正面看仍然藏在身后
    t = Clay(k=.014)
    for x, y, z, r in [(.025, .47, .33, .125), (.03, .50, .428, .086), (.118, .50, .37, .082), (-.075, .50, .37, .076),
                       (.09, .505, .255, .084), (-.04, .505, .25, .080), (.015, .37, .31, .085)]:
        t.ell((x + (.15 if y > .4 else .10), y, z), (r, r, r * .95), bone='tail1', name='puff')
    m.add(t.build('tail', Skin(CREAM, gradient(TAN, axis=(0, 0, -1), lo=-.33, hi=-.17, alpha=.85),
                               top_light(.4, col='#fff6de')), tris=460, face=False, voxel=.008))
    # 手抬得低一点、往外一点，别碰到角；身子一歪脚圈不扎地
    calm(m, {k: {'arm.L': .5, 'arm.R': .5} for k in ('happy', 'attack', 'cast', 'hit', 'faint')})
    calm(m, {'faint': {'head': .3}})                                 # 倒下时头别折过去：一折下巴的皮会把半张嘴吞掉
    ground(m)
    return tex_dense(m, {'horn*': .8, 'tail': .7, 'arm*': .9})
