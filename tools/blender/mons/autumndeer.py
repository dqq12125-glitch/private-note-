# 秋月鹿：橘色的小鹿兔——一对长兔耳、一对带卷的鹿角、角上挂着枫叶和一弯紫月亮、奶油色的嘴脸和胸口、
# 绕两圈的针织围巾带流苏、圆圆的小尾巴。背是光的，孩子能骑
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mon34 import R, X, Z, limit, quad_ride, ss, thin_decals, unfold

FUR, DARK, CREAM, PINK, INK = '#e9913c', '#c4702a', '#fde6bd', '#f2a08c', '#4a2314'
HORN, HORN2, SCARF, SCARF2 = '#8a5530', '#a9713f', '#d9772f', '#a9501f'
LEAF, LEAF2, LEAF_IN, MOON = '#f08a24', '#d8482a', '#ffc04a', '#a45fd0'
MUZ = [(0, .528), (.07, .532), (.118, .558), (.128, .60), (.095, .635), (.045, .645), (0, .63)]
BIB = [(0, .17), (.07, .19), (.105, .27), (.11, .37), (.08, .47), (0, .50)]
# 五个尖的枫叶（根在原点，往上长）
MAPLE = [(-.006, -.02), (.006, -.02), (.008, .012), (.045, .006, 1), (.038, .03), (.075, .048, 1), (.048, .058),
         (.062, .092, 1), (.025, .078), (0, .125, 1), (-.025, .078), (-.062, .092, 1), (-.048, .058), (-.075, .048, 1),
         (-.038, .03), (-.045, .006, 1), (-.008, .012)]


def knit(rings, n=24):
    """针织纹：每一圈毛线上一个个横着的 V；两圈挨着的地方一道深缝，看得出围了两圈"""
    def layer(ctx, col):
        x, y, z = ctx.pos.T
        D, H, A = [], [], []
        for cy, cz, rx, ry, rr in rings:
            a = np.arctan2(x / rx, -(y - cy) / ry)
            c = np.stack([rx * np.sin(a), cy - ry * np.cos(a), cz - .018 * np.cos(a)], 1)
            D.append(np.linalg.norm(ctx.pos - c, axis=1) - rr); H.append((z - c[:, 2]) / rr); A.append(a)
        i = (D[1] < D[0]).astype(int)
        h, a = np.where(i, H[1], H[0]), np.where(i, A[1], A[0])
        f = (a * n / (2 * np.pi) + .62 * np.abs(h) + .5 * i) % 1.
        v = smoothstep(.20, .13, np.abs(f - .5)) * smoothstep(.98, .80, np.abs(h)) * smoothstep(.05, .14, np.abs(h))
        col = mix(col, SCARF2, (v * .85)[:, None])
        return mix(col, '#7d3512', smoothstep(.0095, .0035, np.abs(D[0] - D[1]))[:, None])
    return layer


def antlers(m):
    def rod(name, pts, r, both=True):
        mesh = _tube_mesh(pts, r, segs=5, samples=max(7, len(pts) * 2 + 1), round_cap=.5)
        m.add(strip_decal(_wrap_part(name, *mesh, Skin(HORN, gradient(HORN2, axis=(0, 0, 1), lo=.92, hi=1.12)),
                                     bone='head'), bins=10), both=both)
    # 主干往外再往上往后弯，尖往里勾；里面分出一根打卷的小叉，卷往前探（侧面看才不和耳朵叠成一片）
    rod('antler.L', [(.062, -.235, .735), (.105, -.23, .83), (.19, -.20, .885), (.255, -.155, .955), (.268, -.10, 1.055),
                     (.232, -.06, 1.14), (.178, -.055, 1.165)], [.034, .03, .027, .024, .02, .015, .007])
    rod('curl.L', [(.12, -.228, .842), (.118, -.275, .94), (.14, -.30, 1.015), (.188, -.302, 1.035),
                   (.214, -.297, 1.0), (.195, -.293, .968), (.168, -.292, .982)],
        [.022, .019, .017, .015, .013, .012, .009])
    rod('tine.L', [(.245, -.17, .935), (.305, -.205, .955), (.34, -.245, 1.005)], [.019, .014, .006])


def leaf(m, name, at, dir, col, size=1.0, face=None):
    # 叶子朝外拧一点，从侧面也看得见叶形
    face = face or (.62 if at[0] > 0 else -.62, -.78, 0)
    f = Puff(MAPLE, at=at, dir=dir, face=face, thick=.024, rim=.007, size=size)
    m.add(f.part(name, Skin(col, f.fill(LEAF_IN, [(-.02, .03), (.02, .03), (0, .08)], alpha=.55),
                            *[f.line('#8f3b16', [(0, -.015), p], .004) for p in ((0, .10), (.05, .075), (-.05, .075))]),
                 bone='head', tris=56))


def build():
    m = Mon('autumndeer', tex_size=576, gait='quad', energy=.95, heaviness=.35, tail_wag=1.0, ear_soft=.8, habit='tail_wag')
    quad_rig(m, hip=(0, .19, .375), chest=(0, -.10, .40), neck=(0, -.17, .52), top=(0, -.22, .80),
             legs=(.098, -.12, .20, .32), tail=[(0, .27, .42), (0, .34, .47), (0, .39, .52)])
    c = Clay(k=.045)
    # 身子秀气，背是一条平的
    c.tube([(0, .22, .375), (0, .09, .37), (0, -.03, .375), (0, -.10, .39)], r=[.135, .138, .14, .14],
           ry=[.118, .118, .12, .128], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.13, .38), (.14, .12, .15), bone='spine2', name='chest')
    c.ell((.085, .19, .34), (.075, .11, .12), bone='leg.bl', both=True, k=.045, name='hip.L')
    c.tube([(0, -.13, .46), (0, -.19, .57)], r=[.092, .088], bone='neck', name='neck')
    c.ell((0, -.22, .66), (.165, .15, .14), bone='head', name='head')
    c.ell((0, -.315, .595), (.105, .085, .065), bone='head', k=.045, name='muzzle')
    c.ell((.075, -.27, .60), (.085, .085, .065), bone='head', both=True, k=.045, name='cheek.L')
    PR = (.058, .072, .046)
    pf = leg(c, (.098, -.12, .33), (.098, -.14, 0), r=(.07, .046), paw=PR, bone='leg.fl', name='leg.fl')
    pb = leg(c, (.098, .20, .32), (.10, .215, 0), r=(.072, .045), paw=PR, bone='leg.bl', name='leg.bl',
             knee=(.10, .235, .17))
    # 头顶两绺
    lock(c, [(0, -.23, .775), (.01, -.265, .84), (.055, -.30, .835)], .05, bone='head', k=.025, name='tuft', tip=.012)
    fp = [c.prim_id(n) for n in ('head', 'muzzle', 'cheek.L', 'cheek.R')]
    paws = [c.prim_id(n) for n in ('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')]
    toe = paw_toes(pf, PR, n=2) + paw_toes(pb, PR, n=2)
    skin = Skin(FUR,
                gradient(DARK, axis=(0, 0, -1), lo=-.10, hi=-.02),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MUZ, sym=True), back_cut=.05, prim=fp),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(BIB, sym=True), back_cut=.2, depth=.02,
                      prim=[c.prim_id(n) for n in ('chest', 'neck', 'torso')]),
                patch(CREAM, shape='ell', c=(0, .02, .245), r=(.085, .22, .06), prim=[c.prim_id('torso')]),
                strokes(INK, toe, w=.0045, prim=paws))
    body = m.add(c.build('body', skin, tris=1850, face=False))

    # 圆绒球尾巴：几个小球挤成一团，边上一鼓一鼓的；下半截颜色浅一点
    t = Clay(k=.008)
    t.ell((0, .335, .475), (.055, .05, .055), bone='tail1', name='core')
    for x, y, z, r in ((0, .352, .537, .042), (.046, .347, .512, .040), (.054, .350, .462, .041), (.026, .352, .418, .040),
                       (0, .392, .492, .044), (.028, .385, .452, .036)):
        t.ell((x, y, z), (r, r, r), bone='tail1', name=f'puff{x}{z}', both=x > 0)
    m.add(t.build('tail', Skin(FUR, gradient('#f7b466', axis=(0, 0, -1), lo=-.485, hi=-.425)), tris=240, voxel=.008, face=False))

    # 长兔耳：角的内侧、略靠后，正面粉的
    e = Puff([(-.036, -.03), (.036, -.03), (.062, .06), (.082, .18), (.078, .30), (.045, .385), (.005, .405),
              (-.038, .37), (-.062, .27), (-.062, .14), (-.05, .05)],
             at=(.072, -.185, .755), dir=(.24, .20, 1), face=(.18, -1, .2), thick=.05, rim=.016, cup=.09, size=1.02)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(.01, .36), both=True)
    m.add(e.part('ear', Skin(FUR, e.edge(DARK, .01),
                             e.fill(PINK, [(-.028, .045), (.02, .04), (.048, .16), (.046, .28), (.012, .355), (-.028, .30),
                                           (-.038, .17)], sides='front')), bone='ear.L', tris=130), both=True)

    face(m, body, style='bead', at=(0, -.33, .665), size=(.058, .072), gap=.083, iris='#7a3d20', pupil='#2a120a',
         rim='#2a120a', mouth=None, cheek=None, nose=None, skin_col=FUR)
    m.add(face_draw(body, (0, -.42, .59), [
        ('fill', [(-.024, .026), (0, .032), (.024, .026), (.008, .008), (0, .004), (-.008, .008)], '#c96a58'),
        ('line', [(0, .006), (0, -.012)], .0045, INK),
        ('line', [(-.042, .002), (-.024, -.018), (-.008, -.02), (0, -.012), (.008, -.02), (.024, -.018), (.042, .002)],
         .0055, INK)]))

    antlers(m)
    leaf(m, 'leaf1', (.262, -.19, .895), (.75, 0, .45), LEAF, 1.05)
    leaf(m, 'leaf2', (.10, -.262, .835), (.35, -.1, .75), LEAF_IN, .9)
    leaf(m, 'leaf3', (.205, -.13, 1.12), (.25, 0, 1), LEAF2, .9)
    leaf(m, 'leaf4', (-.285, -.165, .97), (-.85, 0, .35), LEAF, 1.0)
    leaf(m, 'leaf5', (-.115, -.25, .865), (.1, -.05, 1), LEAF, .9)
    leaf(m, 'leaf6', (.30, -.20, .99), (.55, 0, -.75), LEAF2, .95)
    # 紫月亮：从右角上吊下来
    cord = _tube_mesh([(-.335, -.215, .99), (-.345, -.215, .915), (-.345, -.215, .85)], [.0024, .0024, .0024], segs=4,
                      samples=4, round_cap=0)
    m.add(strip_decal(_wrap_part('cord', *cord, Skin(INK), bone='head'), bins=4))
    pts = []
    for a in np.linspace(math.radians(70), math.radians(345), 12):            # 外圈
        pts.append((.062 * math.cos(a), .062 + .062 * math.sin(a)))
    for a in np.linspace(math.radians(315), math.radians(100), 8):            # 里圈（偏右上的小圆）
        pts.append((.020 + .046 * math.cos(a), .078 + .046 * math.sin(a)))
    mo = Puff(pts, at=(-.345, -.215, .735), dir=(0, 0, 1), face=(-.6, -.8, 0), thick=.038, rim=.012)
    m.add(mo.part('moon', Skin(MOON, mo.edge('#73389f', .01)), bone='head', tris=110))

    # 针织围巾：绕两圈 + 胸前垂下一截带流苏
    sc = Clay(k=.003)
    coils = ((-.17, .538, .100, .107, .033), (-.162, .474, .116, .12, .037))
    for i, (cy, cz, rx, ry, rr) in enumerate(coils):
        sc.tube([(rx * math.sin(a), cy - ry * math.cos(a), cz - .018 * math.cos(a)) for a in
                 np.linspace(0, 2 * math.pi, 15)], r=rr, bone='neck', name=f'ring{i}')
    m.add(sc.build('scarf', Skin(SCARF, knit(coils)),
                   tris=340, face=False, voxel=.007))
    # 垂下的一截贴着胸口往下收，不翘在外面；窄一点、靠中间，蹲下时从两条前腿中间过
    f = Puff([(-.040, 0), (.040, 0), (.041, .10), (.043, .195, 1), (.029, .172, 1), (.015, .206, 1), (0, .172, 1),
              (-.015, .206, 1), (-.029, .172, 1), (-.043, .195, 1), (-.041, .10)],
             at=(-.022, -.284, .472), dir=(0, .19, -1), face=(0, -1, -.19), thick=.03, rim=.008, bend=-6)
    m.add(f.part('flap', Skin(SCARF, *[f.line(SCARF2, [(x, .005), (x, .14)], .0055, taper=False) for x in (-.02, .006, .030)],
                              f.line('#f2a24e', [(-.045, .142), (.045, .142)], .011, taper=False)), bone='neck', tris=110))
    tex_dense(m, {'antler*': .6, 'curl*': .6, 'tine*': .5, 'leaf*': .6, 'cord': .3, 'moon': .7, 'scarf': .8, 'flap': .7})

    thin_decals(m)
    unfold(m)

    def extra(P, name, u):
        # 蹲下时两条前腿往外撇一点，给围巾让出中间
        if name == 'kneel':
            q = ss(u / .92)
            for k, s in (('l', 1), ('r', -1)):
                P('leg.f' + k, R(X, -80 * q), R(Z, s * 8 * q))

    def fix(cw):
        # 跑起来耳朵少往后倒，别扫到骑手的脸
        if cw.name == 'run':
            for k in 'LR':
                limit(cw, 'ear.' + k, total=8)
            for b in ('neck', 'head'):                       # 头也别往后仰到骑手身上
                limit(cw, b, pitch=(-2.5, 30))
    return quad_ride(m, zt=.32, low=.19, swim=False, front=80, hind=.55, extra=extra, fix=fix)
