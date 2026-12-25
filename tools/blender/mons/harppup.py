# 竖琴仔：浅冰蓝的小海豹崽，四条细长的小腿、收起来的腰、圆耳朵、带浅圈的蓝眼睛、额头上一片分开的蓝斑、背上一串蓝斑，
# 屁股后面左右对称翘着两片像竖琴的鱼尾鳍。长大是竖琴海豹（这一阶不能骑，会游）
from kit import *
from mons._mon46 import swim
from mons._mon65b import disc, eye_art, swap_eyes
from kit.motion import add_turn, clip_tweak

FUR, WHITE, SHADE, LINE = '#cdebf9', '#ffffff', '#9cc9dc', '#275066'
BLUE, PALE, DEEP, FIN, FINDARK = '#62c4ef', '#8fd3ee', '#4f9dc0', '#a9e0ea', '#80c2d6'
MASK = [(0, .545), (.13, .562), (.232, .645), (.258, .72), (.236, .78), (.232, .86), (.20, .925), (.146, .952),
        (.092, .93), (.058, .862), (.05, .795), (.032, .757), (0, .742, 1)]
# 胸前的白毛：从下巴一直到两条前腿中间，下沿一排毛尖
BIB = [(0, .66), (.15, .655), (.168, .56), (.160, .47), (.148, .395), (.128, .338, 1), (.106, .372), (.084, .305, 1),
       (.060, .345), (.034, .270, 1), (.012, .315), (0, .300)]


def seal_ear(m, at, dir, face, r):
    o = [(-.45 * r, -.2 * r), (-.95 * r, .4 * r), (-1.02 * r, 1.0 * r), (-.76 * r, 1.70 * r), (0, 2.02 * r),
         (.76 * r, 1.70 * r), (1.02 * r, 1.0 * r), (.95 * r, .4 * r), (.45 * r, -.2 * r)]
    e = Puff(o, at=at, dir=dir, face=face, thick=r * .62, rim=r * .20, cup=.28)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, r * 1.7), both=True)
    q = lambda pts: [(x * r, y * r) for x, y in pts]
    m.add(disc(e, 'ear.L', Skin(FUR,
                               e.fill(DEEP, q([(-.56, .60), (-.66, 1.08), (-.42, 1.48), (0, 1.62), (.44, 1.46),
                                               (.66, 1.05), (.52, .55), (0, .38)]), sides='front'),
                               e.fill(BLUE, q([(-.30, .48), (-.26, .92), (-.02, 1.22), (.36, 1.22), (.60, .92),
                                               (.46, .52), (.1, .36)]), sides='front'),
                               e.line(LINE, q([(-.55, .55), (-.68, 1.08), (-.42, 1.5), (0, 1.65), (.45, 1.48),
                                               (.68, 1.02), (.55, .55)]), r * .05, sides='front')),
                 bone='ear.L', n=20, inner=(.88, .5)), both=True)


def dots(prim):
    """额头的斑：从正前方照着各自的位置投上去，一颗一颗分开，不会往两边拉花"""
    T = [(0, 1.040, .033, .027, 0, BLUE), (.066, 1.062, .0145, .011, 20, BLUE), (.104, 1.026, .020, .0145, -10, BLUE),
         (.058, .986, .0135, .0125, 0, PALE), (0, .962, .0125, .0175, 0, BLUE), (.103, .934, .032, .021, 28, BLUE)]
    lay = []
    for x, z, a, b, rot, col in T:
        for s in ((1, -1) if x else (1,)):
            t = np.linspace(0, 2 * np.pi, 13)[:-1]
            r = np.radians(-rot * s)
            u, v = a * np.cos(t), b * np.sin(t)
            P = [(s * x + i * np.cos(r) - j * np.sin(r), z + i * np.sin(r) + j * np.cos(r)) for i, j in zip(u, v)]
            lay.append(patch(col, shape='front', c=(0, 0, 0), poly=smooth_poly(P), back_cut=0., depth=.30, prim=prim))
    return lay


def build():
    m = Mon('harppup', gait='quad', energy=1.08, tail_wag=.9, ear_soft=.45, habit='tail_wag', plant=True)
    quad_rig(m, hip=(0, .28, .40), chest=(0, -.12, .42), neck=(0, -.17, .55), top=(0, -.25, 1.06),
             legs=(.13, -.14, .355, .34))
    m.bone('tail1', 'body', (0, .39, .48), (0, .55, .59))

    c = Clay(k=.042)
    c.ell((0, .290, .400), (.200, .230, .210), bone='body', name='rump')
    c.tube([(0, .26, .41), (0, .06, .395), (0, -.11, .42)], r=[.206, .198, .212], bone='body', name='waist')
    c.ell((0, -.12, .43), (.208, .196, .214), bone='spine2', name='chest')
    c.tube([(0, -.13, .46), (0, -.21, .64)], r=[.190, .184], bone='neck', name='neck')
    c.ell((0, -.245, .836), (.284, .246, .272), bone='head', name='head')
    c.ell((0, -.325, .712), (.280, .178, .152), bone='head', k=.05, name='cheeks')
    c.ell((0, -.478, .697), (.112, .098, .080), bone='head', k=.045, name='muzzle')             # 往前鼓出一截短嘴
    c.ell((0, -.455, .728), (.074, .100, .060), bone='head', k=.05, name='bridge')
    c.ell((.180, -.182, .962), (.078, .060, .070), bone='head', both=True, k=.07, name='earbase.L')   # 耳根鼓起来，背后和脑袋是一体的
    PR = (.080, .100, .052)
    pf = leg(c, (.122, -.14, .35), (.132, -.165, 0), r=(.088, .066), paw=PR, bone='leg.fl', name='leg.fl', crease=.3)
    # 后腿：大腿上面宽，往下收细，后面顶出一个跗关节，再到爪子
    c.ell((.116, .322, .340), (.108, .146, .150), bone='leg.bl', both=True, k=.03, crease=.25, name='thigh.L')
    c.tube([(.124, .32, .30), (.138, .388, .215), (.143, .406, .145), (.143, .381, .045)], r=[.102, .080, .066, .064],
           bone='leg.bl', both=True, k=.03, name='leg.bl')
    pb = (.143, .373 - PR[1] * .32, PR[2] * .95)
    c.ell(pb, PR, bone='leg.bl', both=True, k=.025, name='paw.bl')
    parts = lambda *n: [c.prim_id(x) for x in n]
    fp = parts('head', 'cheeks', 'muzzle', 'bridge')
    paws = parts('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')

    def spot(origin, d, r):
        p, _ = c.surface(origin, d)
        return (*p, r * 1.12)
    back = []
    for x, y, r in [(.055, .235, .033), (.05, .10, .032), (.115, .155, .026), (.125, .055, .022),
                    (.135, .25, .022), (.15, .19, .02), (.155, .095, .02)]:
        for s in (1, -1):
            d = (s * x * 1.25, 0, np.sqrt(max(.19 ** 2 - x * x, .004)))
            back.append(spot((0, y + .08, .42), d, r))
    legs = parts('leg.fl', 'leg.fr', 'leg.bl', 'leg.br')
    skin = Skin(FUR,
                gradient(SHADE, axis=(0, 0, -1), lo=-.22, hi=-.03, alpha=.65, prim=legs + paws),
                patch(WHITE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), back_cut=.12, prim=fp),
                patch(WHITE, shape='front', c=(0, 0, 0), poly=smooth_poly(BIB, sym=True), back_cut=.08, depth=-.09,
                      prim=parts('chest', 'neck', 'waist', 'cheeks')),
                *dots(parts('head')),
                spots(BLUE, back, both=False, stretch=(1, 1.3, 1)),
                strokes(LINE, paw_toes(pf, PR) + paw_toes(pb, PR), w=.0065, prim=paws))
    body = m.add(c.build('body', skin, tris=2200, face=False))

    face(m, body, style='shiny', at=(0, -.47, .828), size=(.132, .150), gap=.134, iris='#6db6cc', pupil='#24566b',
         rim=LINE, sclera='#d3dbe4', mouth=None, cheek=None, nose=None, brow=None, skin_col=WHITE)
    swap_eyes(m, eye_art(.56, .68, LINE, '#dfe3ec', '#2c5d73', '#7dbccd', line=.07, ring=.82))
    n = Clay(k=.02)
    n.ell((0, -.566, .732), (.056, .024, .029), bone='head')
    m.add(n.build('nose', Skin(DEEP, patch(BLUE, shape='front', c=(-.006, 0, .738), r=(.036, .017), depth=.06),
                               contour_lines(LINE, lambda p: p[:, 2], [.710], w=.006)), tris=90, voxel=.004,
                  face=False, line=0.))
    m.add(face_draw(body, (0, -.58, .662), [
        ('line', [(-.112, .028), (-.090, .000), (-.050, -.016), (-.014, -.004), (0, .014), (.014, -.004), (.050, -.016),
                  (.090, .000), (.112, .028)], .0098, LINE),
        ('line', [(0, .014), (0, .046)], .0078, LINE)]))
    seal_ear(m, (.204, -.180, .918), (.66, .02, .75), (.72, -.69, .06), .128)

    # 尾鳍：照四面图的侧面，竖着的鱼尾——一片往上翘，一片往后、略往下伸，像一把小竖琴；每片两面各有三道弧线
    lobe = [(-.028, -.03), (-.076, .055), (-.090, .130), (-.070, .205), (-.028, .268), (.022, .316), (.072, .350, 1),
            (.078, .265), (.084, .175), (.070, .08), (.032, -.03)]
    for name, d, fc, size, flip in (('fin.up', (.10, .16, .98), (.92, .39, -.06), 1.12, 1), ('fin.back', (-.06, .97, -.16), (.80, .20, .56), .92, -1)):
        o = [(flip * p[0], *p[1:]) for p in lobe]
        fin = Puff(o, at=(0, .500, .550), dir=d, face=fc, thick=.048, rim=.013, size=size)
        ln = lambda pts, w: fin.line(LINE, [(flip * x, y) for x, y in pts], w)
        # Puff 的左右哪边朝上看 dir 和 face 定，先照画的样子摆
        m.add(disc(fin, name, Skin(FIN, fin.along(FUR, .16, .0), fin.edge(FINDARK, .018),
                                   ln([(-.012, .04), (-.035, .09), (-.03, .17), (-.006, .225)], .0060),
                                   ln([(.012, .04), (.022, .11), (.026, .19), (.040, .255)], .0060),
                                   ln([(-.026, .045), (-.052, .085), (-.05, .14)], .0048)),
                   'tail1', n=24, inner=(.86, .45), keep=[(flip * .072 * size, .350 * size)]))
    # 尾根：身子的毛色收成一个小尖，两片鳍从它两边长出来
    k = Clay(k=.02)
    k.tube([(0, .39, .475), (0, .49, .535), (0, .525, .565)], r=[.086, .042, .018], bone='tail1')
    m.add(k.build('stub', Skin(FUR), tris=120, voxel=.007, face=False))
    tex_dense(m, {'ear*': .75, 'fin*': .75, 'nose': .6, 'stub': .5})
    swim(m, tails=('tail1',))

    def look_at_me(cw):                                        # 待着的时候头朝看它的人偏一点，远处那只眼也看得见
        deg = {'idle': -12., 'happy': -8.}.get(cw.name)
        if deg:
            for f in range(1, int(cw.span) + 2):
                add_turn(cw, 'head', f, (0, 0, 1), deg)
    clip_tweak(m, look_at_me)
    return m
