# 奶牛犊：雪白的小牛犊，细腿黑蹄子，头顶一只小角，两只平伸的软耳朵，奶黄色的大嘴筒，
# 胸口一块奶黄椭圆、肚皮底下浅棕，背上和两肋几块黑花，长长的细尾巴先垂下去再翘起来、尖上一团黑毛
from kit import *
from kit.parts import _sweep_rings, _tube_mesh, _wrap_part
from kit.paint import aa_mask
import math

COAT, SHADE, PATCH, CREAM, TAN = '#fbfbf9', '#dcd5d1', '#333133', '#feeccd', '#e6c9aa'
HORN, HORN_D, INK, INNER, EDGE = '#f4efe6', '#cfc4b6', '#2e2a2b', '#f3eee9', '#c3a283'
TAIL = [(0, .335, .395), (0, .465, .300), (0, .605, .245), (0, .725, .270), (0, .785, .365), (0, .757, .472),
        (0, .700, .556)]
# 原画的角度：身子大约往右转 45 度。RIGHT 是画面往右，TO_CAM 是朝镜头
YAW = math.radians(45)
RIGHT, TO_CAM = np.array((math.cos(YAW), -math.sin(YAW), 0)), np.array((-math.sin(YAW), -math.cos(YAW), 0))


def from_art(c, x, z):
    """原画上 (x, z) 这一点落在身上哪里（靠近镜头的那一面）"""
    p, _ = c.surface(RIGHT * (x - .04) + np.array((0, 0, z + .012)), TO_CAM)
    return np.asarray(p, float)


def splat(cols, polys, prim, soft=.004):
    """黑花：polys = [(中心点, 朝哪边看, [(横, 竖)…])…]，照画好的轮廓贴在那一面上，背面不漏"""
    from kit.paint import _sd_poly2d

    def layer(ctx, cur):
        P, N = ctx.pos, ctx.nrm
        for o, d, poly in polys:
            d = unit(np.asarray(d, float)); r = unit(np.cross((0, 0, 1.), d)); u = np.cross(d, r)
            q = P - np.asarray(o, float)
            near = (np.abs(q @ d) < .12) & (N @ d > .12)
            sd = _sd_poly2d((q @ r).astype(np.float32), (q @ u).astype(np.float32), smooth_poly(poly))
            t = aa_mask(np.where(near, sd, 1.), soft) * np.isin(ctx.prim, prim)
            cur = cur * (1 - t[:, None]) + rgb(cols) * t[:, None]
        return cur
    return layer


def oval(rx, rz, tilt=0., n=10):
    a, t = np.arange(n) * 2 * np.pi / n, math.radians(tilt)
    return [(rx * math.cos(b) * math.cos(t) - rz * math.sin(b) * math.sin(t),
             rx * math.cos(b) * math.sin(t) + rz * math.sin(b) * math.cos(t)) for b in a]


def build():
    m = Mon('milkcalf', gait='quad', energy=.96, idle_sec=2.25, heaviness=.75, plant=True, ear_soft=1.0, tail_wag=.92,
            habit='tail_wag', attack_style='lunge')
    quad_rig(m, hip=(0, .20, .36), chest=(0, -.11, .38), neck=(0, -.17, .49), top=(0, -.26, .90),
             legs=(.135, -.13, .22, .29), tail=[TAIL[0], TAIL[2], TAIL[4], TAIL[6]])
    c = Clay(k=.045)
    # 身子厚、胸深：背在 .57，肚皮垂到 .14，不是细腿小狗
    c.tube([(0, .205, .345), (0, .05, .332), (0, -.095, .345)], r=[.208, .220, .210], ry=[.216, .218, .218],
           bones=['body', 'spine2'], name='torso')
    c.ell((0, -.130, .345), (.206, .178, .228), bone='spine2', name='chest')
    c.tube([(0, -.135, .43), (0, -.215, .60)], r=[.158, .146], bone='neck', name='neck')
    c.ell((0, -.265, .718), (.220, .203, .200), bone='head', name='head')
    c.ell((0, -.385, .598), (.166, .124, .108), bone='head', k=.03, name='muzzle')
    paw = (.061, .070, .035)
    leg(c, (.118, -.12, .33), (.140, -.150, 0), r=(.090, .060), paw=paw, bone='leg.fl')
    leg(c, (.112, .215, .32), (.142, .280, 0), r=(.108, .058), paw=paw, bone='leg.bl', knee=(.140, .284, .15))
    parts = lambda *n: [c.prim_id(x) for x in n]
    body_p = parts('torso', 'chest', 'neck')
    legs_p = parts('leg.fl', 'leg.fr', 'leg.bl', 'leg.br')
    hooves = parts('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')

    # 黑花。镜头这边（-X）照原画：背上一大块带三个下摆，底下前后两个圆斑；另一边和屁股上另外排，左右不一样
    N = tuple(TO_CAM + (0, 0, .35))
    big = [(-.108, -.052), (-.110, .020), (-.060, .070), (.025, .100), (.112, .118), (.122, .070), (.086, .032),
           (.074, -.030), (.034, -.050), (-.006, -.018), (-.048, -.062)]
    marks = [(from_art(c, -.115, .492), N, big),
             (from_art(c, -.165, .388), TO_CAM, oval(.027, .023, 25)),
             (from_art(c, -.022, .410), TO_CAM, oval(.034, .049, -32))]
    side = lambda y, z, up: (np.asarray(c.surface((0, y, z), (1, 0, up))[0], float), (1, 0, up))
    marks += [(*side(.045, .47, .7), [(-.070, -.046), (-.088, .012), (-.050, .056), (.020, .060), (.078, .046),
                                      (.092, -.004), (.052, -.024), (.020, -.058), (-.026, -.030)]),
              (*side(.185, .425, .25), oval(.036, .030, 20)), (*side(-.075, .40, .1), oval(.030, .040, 25)),
              (np.asarray(c.surface((-.05, .2, .40), (-.25, 1, .15))[0], float), (-.25, 1, .15), oval(.030, .023, 15))]
    toes = [[(s * x, y - .004, .046), (s * x, y - .010, .022), (s * x, y - .006, .004)]
            for x, y in ((.140, -.236), (.142, .194)) for s in (1, -1)]
    skin = Skin(COAT,
                gradient(SHADE, axis=(0, 0, -1), lo=-.25, hi=-.14, alpha=.62, prim=legs_p),
                splat(PATCH, marks, body_p + legs_p),
                patch(SHADE, c=(0, -.33, .500), r=(.200, .20, .075), prim=body_p, alpha=.9),
                patch(EDGE, c=(0, .035, .130), r=(.215, .30, .128), prim=body_p),
                patch(TAN, c=(0, .035, .126), r=(.207, .29, .122), prim=body_p),
                patch(EDGE, shape='front', c=(0, 0, .292), r=(.140, .152), prim=body_p, back_cut=.1, depth=.5),
                patch(TAN, shape='front', c=(0, 0, .292), r=(.131, .143), prim=body_p, back_cut=.1, depth=.5),
                patch(CREAM, shape='front', c=(0, 0, .312), r=(.129, .123), prim=body_p, back_cut=.1, depth=.5),
                patch(EDGE, c=(0, -.405, .594), r=(.222, .142, .124), prim=parts('muzzle', 'head')),
                patch(CREAM, c=(0, -.405, .594), r=(.213, .134, .115), prim=parts('muzzle', 'head')),
                prim_color(hooves, PATCH),
                gradient(PATCH, axis=(0, 0, -1), lo=-.066, hi=-.054, prim=legs_p),
                strokes('#8a8486', toes, w=.0055, both=False, prim=hooves, depth=.09))
    body = m.add(c.build('body', skin, tris=2120, face=False, voxel=.014))

    face(m, body, style='bead', at=(0, -.43, .728), size=(.052, .072), gap=.110, iris='#6e4438', pupil='#2a1a16',
         rim=INK, mouth=None, cheek=None, nose=None, brow=None, skin_col=COAT)
    m.add(face_draw(body, (0, -.50, .594), [
        ('line', [(-.080, .043), (-.068, .040), (-.056, .031)], .016, '#513833'),
        ('line', [(.080, .043), (.068, .040), (.056, .031)], .016, '#513833'),
        ('line', [(-.078, -.014), (-.045, -.036), (0, -.044), (.045, -.036), (.078, -.014)], .010, INK)], n=8,
        offset=.0035))
    # 头顶正中一只小圆锥角：底是圆的，埋进头里；尖是钝的
    hb = float(c.surface((0, -.265, .876), (0, -1, 0))[0][1])
    horn = [(0, hb + .032, .842), (0, hb + .029, .854), (0, hb + .026, .876), (0, hb + .027, .904), (0, hb + .031, .938),
            (0, hb + .037, .968), (0, hb + .043, .990)]
    bent_horn(m, horn, [.020, .038, .049, .047, .036, .023, .012],
              Skin(HORN, gradient(HORN_D, axis=(.35, 0, -1), lo=-.915, hi=-.86, alpha=.6)),
              name='horn', both=False, segs=10, samples=11)
    ear = Puff([(-.034, -.035), (-.062, .045), (-.060, .12), (-.018, .188), (.030, .176), (.062, .10), (.055, .02),
                (.036, -.035)], at=(.180, -.250, .775), dir=(1, .02, -.25), face=(.06, -1, .20), thick=.062, rim=.020,
               cup=.19, bend=-14, size=1.17)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(0, .16), both=True)
    m.add(ear.part('ear.L', Skin(COAT, ear.fill(INNER, [(-.022, .02), (-.04, .085), (-.012, .145), (.022, .13),
                                                        (.035, .07), (.022, .02)], sides='front')),
                   bone='ear.L', tris=170), both=True)
    # 尾巴：一根顺的细管子，一圈一圈排匀，三节骨头的权重沿着长度慢慢过渡，弯的时候不起疙瘩
    V, F, UV = _tube_mesh(TAIL, np.linspace(.027, .018, len(TAIL)), segs=8, samples=20, round_cap=.4)
    m.add(_wrap_part('tail', V, F, UV, Skin(COAT, gradient(SHADE, axis=(0, 0, -1), lo=-.31, hi=-.25, alpha=.7)),
                     bones=['tail1', 'tail2', 'tail3'],
                     u_override=np.interp(UV[:, 0], [0, .12, .84, 1], [0, .06, 1, 1])))
    # 尾穗：一团火苗，宽面沿着尾巴的弧线展开；主尖往外弯，里侧另有一个小尖
    path = [(.540, .708, .014, .016), (.566, .702, .022, .042), (.606, .702, .030, .062), (.650, .712, .029, .062),
            (.690, .734, .022, .048), (.722, .764, .014, .028), (.748, .798, .005, .005)]
    ring = lambda q: [[(w * np.cos(a), y + d * np.sin(a), z + .30 * d * np.sin(a) * k) for a in np.arange(12) * np.pi / 6]
                      for k, (z, y, w, d) in zip(np.linspace(0, 1, len(q)), q)]
    hair = Skin('#37353a', gradient('#5d5a60', axis=(0, 0, 1), lo=.66, hi=.76, alpha=.7))
    m.add(_wrap_part('tuft', *_sweep_rings(ring(path)), hair, bone='tail3'))
    side_tip = [(.625, .678, .028, .034), (.665, .672, .023, .027), (.697, .678, .014, .016), (.722, .690, .004, .005)]
    m.add(_wrap_part('tuft.s', *_sweep_rings([r[::2] for r in ring(side_tip)]), hair, bone='tail3'))
    tex_dense(m, {'ear*': .65, 'tail': .5, 'tuft*': .45, 'horn*': .6})

    def trot(cw):
        if cw.name in ('walk', 'run', 'happy', 'attack'):
            cw._exact_bones.update(list(cw.info.legs) + ['root'])
        if cw.name in ('idle', 'walk', 'run'):
            for i in range(cw.span+1):
                t = 2*np.pi*i/cw.span + .55
                for j in range(3):
                    a = t - j*.7
                    cw.set(i+1, 'tail'+str(j+1), rot=[((0,0,1), .38*np.sin(a)),
                                                     ((1,0,0), .088*np.sin(2*a))])
    return clip_tweak(m, trot)
