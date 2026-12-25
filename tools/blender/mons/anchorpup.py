# 锚锚犬：胖乎乎的蓝色小奶狗——浅色脸和胸口、头顶一撮翘毛、耷下来的大耳朵上黄点点、
# 额头和屁股上的黄斑、往上卷一圈带黄边的尾巴（长大是锚链犬）
from kit import *
from mons._mon46 import on, swim, calm

BLUE, DEEP, PALE, YELL, INK = '#379ee1', '#2577b9', '#d8f3fd', '#fdcb46', '#0c3456'
# 脸上的浅色：两眼各一瓣、下面连成一个圆嘴筒，两眼中间留一道蓝往下到鼻梁
MASK = [(0, .50), (.10, .51), (.17, .55), (.212, .615), (.208, .70), (.193, .775), (.15, .815), (.095, .81),
        (.055, .76), (.035, .70), (0, .682)]
MASK = [(x * 1.04, .47 + (z - .462) * 1.04) + tuple(r) for x, z, *r in MASK]
# 尾巴的卷面斜着朝外，正对原画那个角度：横 s、高 z 都是原画里按身高量的
H, U = 1.058, np.array([.7071, -.7071, 0])


def _q(s, z, d=.20):
    u = s * H - .54
    return ((u + d) * .7071, (d - u) * .7071, z * H)


TAIL = [(0, .27, .395), _q(.104, .440), _q(.052, .535), _q(.082, .642), _q(.160, .682), _q(.236, .642), _q(.226, .568)]
RAD = [.064, .069, .067, .060, .052, .040, .007]


def disc(x, y, a, b, n=10):
    """耳朵上的圆点"""
    t = np.arange(n) * 2 * np.pi / n
    return [(x + a * np.cos(q), y + b * np.sin(q)) for q in t]


def build():
    m = Mon('anchorpup', gait='quad', plant=True, energy=1.08, tail_wag=.75, ear_soft=.8, habit='tail_wag')
    quad_rig(m, hip=(0, .23, .33), chest=(0, -.12, .35), neck=(0, -.18, .48), top=(0, -.23, .95),
             legs=(.138, -.14, .255, .27), tail=[TAIL[0], TAIL[2], TAIL[4]])
    c = Clay(k=.05)
    c.tube([(0, .24, .345), (0, .05, .325), (0, -.13, .35)], r=[.186, .182, .190], ry=[.172, .168, .182],
           bones=['body', 'spine2'], name='torso')
    c.ell((0, -.180, .385), (.178, .162, .185), bone='spine2', name='chest')
    c.tube([(0, -.165, .45), (0, -.195, .57)], r=[.155, .162], bone='neck', name='neck')
    c.ell((0, -.220, .737), (.272, .250, .240), bone='head', name='head')
    c.ell((0, -.31, .640), (.243, .176, .146), bone='head', k=.05, name='cheeks')
    c.ell((0, -.418, .645), (.112, .087, .082), bone='head', k=.045, name='muzzle')
    PR = (.071, .086, .049)
    pf = leg(c, (.130, -.155, .30), (.144, -.180, 0), r=(.084, .061), paw=PR, bone='leg.fl', name='leg.fl')
    pb = leg(c, (.128, .260, .29), (.144, .305, 0), r=(.104, .060), paw=PR, bone='leg.bl', name='leg.bl',
             knee=(.142, .312, .155))
    # 耳朵：从头顶两角往上拱一下再折下来的方片（照原画描的轮廓：里角、拱起的折边、外上角、方方的下摆）
    EAR = [(.036, .0), (.012, -.044), (-.030, -.060), (-.085, -.040), (-.138, -.012), (-.182, .016), (-.196, .066),
           (-.184, .135), (-.162, .205), (-.126, .238), (-.074, .226), (-.034, .155), (-.004, .075), (.026, .036)]
    e = flop_ear(m, c, EAR, at=(.200, -.255, .960), dir=(.07, .03, -1), face=(.30, -1, .0), thick=.058, rim=.022,
                 cup=-.10, bend=-10, size=1.24, pad=0, tip=.18)
    c.cone((.128, -.225, .905), (.185, -.238, .965), .050, .026, bone='head', both=True, k=.03, name='earroot')
    # 头顶一撮毛：一大一小两绺，都往左前方歪（融在头里，没有接缝）
    lock(c, [(-.045, -.240, .940), (-.030, -.258, .995), (.0, -.268, 1.030), (.026, -.272, 1.050)], .068, bone='head',
         k=.02, name='tuft0', tip=.013)
    lock(c, [(.018, -.255, .945), (.046, -.272, .988), (.072, -.280, .994), (.096, -.284, .988)], .054, bone='head',
         k=.014, name='tuft1', tip=.012)
    parts = lambda *n: [c.prim_id(x) for x in n]
    fp = parts('head', 'cheeks', 'muzzle')
    paws = parts('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')
    # 眼瓣上面两颗圆眉毛、屁股两边各四颗黄斑（点落在皮上；后脑勺不放，免得像眼睛）
    head_dots = [on(c, p, d) + (r,) for p, d, r in (
        ((0, -.23, .742), (.108, -.150, .140), .033), ((0, -.23, .742), (-.108, -.150, .140), .033))]
    rump = []
    for y, z, dx, dz, r in ((.15, .35, .55, .83, .040), (.245, .35, .55, .83, .030), (.18, .33, .93, .40, .027),
                            (.265, .33, .75, .42, .022)):
        for s in (1, -1):
            rump.append(on(c, (0, y, z), (s * dx, .12, dz)) + (r,))
    toes = paw_toes(pf, PR) + paw_toes(pb, PR)
    nose, _ = c.surface((0, -.41, .676), (0, -1, .15))
    skin = Skin(BLUE,
                patch(PALE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), back_cut=.14, prim=fp),
                patch(PALE, shape='ell', c=(0, -.365, .615), r=(.345, .175, .150), prim=fp),                    # 圆圆的腮帮子
                patch(INK, shape='front', c=(0, 0, nose[2] - .004), r=(.047, .034), back_cut=.3, prim=fp),      # 鼻子底下垫一圈墨线
                patch(PALE, shape='ell', c=(0, -.335, .332), r=(.138, .172, .225), prim=parts('chest', 'neck', 'torso')),
                patch(PALE, shape='ell', c=(0, .0, .17), r=(.115, .24, .085), prim=parts('torso', 'chest')),
                spots(YELL, head_dots, both=False, prim=parts('head', 'cheeks')),
                spots(YELL, rump, both=False, prim=parts('torso', 'leg.bl', 'leg.br'), stretch=(1.15, .85, 1.1)),
                *[patch('#62c2f3', shape='ell', c=(sx * q[0], q[1] - PR[1] * .62, .062), r=(.052, .046, .030), prim=paws)
                  for q in (pf, pb) for sx in (1, -1)],
                strokes(INK, toes, w=.0062, prim=paws))
    body = m.add(c.build('body', skin, tris=2060, face=False))
    face(m, body, style='bead', at=(0, -.45, .738), size=(.094, .121), gap=.116, iris='#56a7b8', pupil='#11304a',
         rim=INK, mouth=None, cheek=None, nose=None, brow=None, skin_col=PALE)
    n = Clay(k=.02)
    n.ell((0, nose[1] + .010, nose[2]), (.043, .033, .028), bone='head')
    m.add(n.build('nose', Skin('#1d5272', patch('#8fc8dc', shape='front', c=(-.014, 0, nose[2] + .014),
                                                r=(.015, .007), depth=.05)), tris=110, voxel=.006, face=False)).line = 0
    m.add(face_draw(body, (0, -.51, .599), [
        ('line', [(0, .042), (0, .012)], .0065, INK),
        ('line', [(-.082, .025), (-.062, -.002), (-.03, -.008), (0, .012), (.03, -.008), (.062, -.002),
                  (.082, .025)], .0088, INK)]))
    m.add(e.part('ear', Skin(BLUE, e.edge(DEEP, .026),
                             *[e.fill(YELL, disc(*q)) for q in ((-.150, .062, .030, .032), (-.080, .018, .021, .019),
                                                               (-.076, .084, .017, .018), (-.132, .130, .014, .014))]),
                 bone='ear.L', tris=232), both=True)
    # 尾巴：卷一圈，外面一道黄、尾尖收黄
    path = Path(TAIL)
    dn, lf, up, rt = np.array([0, 0, -1.]), -U, np.array([0, 0, 1.]), U
    outer = [(0, dn), (.15, dn), (.30, dn + lf), (.43, lf), (.55, lf + up), (.66, up), (.78, up + rt), (.90, rt), (1, rt)]

    def tufts(tc):
        """卷的外侧下半截翘出来的两撮黄毛"""
        for i, (f, ln) in enumerate(((.18, .100), (.38, .095))):
            q, t = path.at(f), path.tan(f)
            r = float(path.rad(f))
            o = unit(np.cross(np.cross(U, [0, 0, 1.]), t))
            if i == 0: t = unit(lf + up * .25)
            lock(tc, [tuple(q + o * r * .3 - t * .02), tuple(q + o * (r + .002) + t * .02), tuple(q + o * (r + .016) + t * ln)],
                 .050, bone='tail1', k=.012, name=f't{i}', tip=.004)
    tl = m.add(limb(body, TAIL, r=RAD, bones=['tail1', 'tail2'], tris=380, name='tail', voxel=.008, more=tufts,
               skin=Skin(BLUE, tube_belly(YELL, path, outer, width=58, reach=4.), prim_color([1, 2], YELL))))
    tl.line = np.where(tl.prim > 0, .6, 1.)
    tex_dense(m, {'ear*': .7, 'tail': .6, 'nose': .6})
    return swim(calm(m, {'cast': {'head': .45, 'neck': .6}}))
