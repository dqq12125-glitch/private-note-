# 风筝翼：蓝身子奶白胸，额头正中起一大片橙色火焰冠羽往后掠，系一条打结的蓝领巾；翅膀上橙色锯齿纹和橙羽尖，
# 身后拖一把扁扁的长尾羽，挨着地往后伸、尖往上翘，尖是橙的
from kit import *
from mons.cloudchick import (Blade, FlatPart, bill, loft, two_flat, scales, feather_row, hem, seam, flight, press, smooth_normals,
                             tube_mesh)

BLUE, DEEP, LIGHT, CREAM, ORANGE = '#68b4ea', '#3a7fbb', '#a9d8f8', '#f1f8ff', '#ff7450'
FLAME, FLAME_D, GOLD, INK = '#ff9b2e', '#cf5f1a', '#ffae35', '#4a271c'
SCARF, SCARF_D = '#4a98d3', '#2f6ca6'
H = .0105                                                        # 原画里 1% 身高 = 多少
MASK = [(0, .200), (.078, .222), (.128, .310), (.142, .420), (.124, .520), (.112, .585, 1), (.140, .625),
        (.170, .690), (.172, .752), (.150, .782), (.102, .792), (.050, .752), (0, .728, 1)]


def calm_eye(side=1, size=128, iris='#6b3220', pupil='#38170d', rim=INK, **_):
    """沉着的眼睛：上眼皮一道又粗又弯的墨线，外眼角往上一挑；眼白露在两角，大眼珠贴着上眼皮"""
    cv = VectorCanvas(size, size, aa=4)
    s = 1. if side >= 0 else -1.
    P = lambda q: [(s * x, y * 1.42) for x, y in q]
    top = [(-.82, -.04), (-.44, .20), (.02, .30), (.42, .29), (.80, .20)]
    eye = cv.sd_curved_poly(P(top + [(.64, -.20), (.26, -.50), (-.20, -.54), (-.60, -.36)]))
    cv.fill(eye, '#ffffff')
    cv.push_clip(eye)
    ix, iy = s * -.06, -.12
    cv.fill(cv.sd_ellipse(ix, iy, .47, .68), pupil)
    cv.fill(cv.sd_ellipse(ix, iy - .34, .33, .28), iris, soft=.05)
    cv.fill(cv.sd_ellipse(ix - .15, iy + .24, .155, .185), '#ffffff')
    cv.fill(cv.sd_ellipse(ix + .20, iy - .26, .050, .060), '#ffffff', alpha=.8)
    cv.pop_clip()
    cv.stroke(eye, rim, width=.055)
    lash = P([(-.90, -.10), (-.44, .23), (.02, .34), (.42, .34), (.74, .30), (.97, .44)])
    cv.stroke_curve(lash, rim, w0=.24, w1=.24, taper=.22, samples=40)
    return cv.render()


def skin_weights(p, body, k=4):
    """零件的权重照抄身子上最近几个点的：脖子怎么动它就怎么动，仰头时不会被脖子吞进去"""
    d = np.linalg.norm(p.v[:, None] - body.v[None], axis=2)
    i = np.argsort(d, 1)[:, :k]; q = 1 / (np.take_along_axis(d, i, 1) + 1e-3) ** 2; q /= q.sum(1, keepdims=True)
    tot = sum(np.asarray(a, float) for a in body.w.values())
    w = {b: (np.asarray(a, float)[i] / tot[i] * q).sum(1) for b, a in body.w.items()}
    p.w = {b: a for b, a in w.items() if a.max() > .02}
    p.bone = None


def scarf(m, body):
    """领巾：一卷软布斜斜地绕着脖子，前低后高，布卷上三道斜褶；前面一个结、两片垂下来的布角"""
    N, ZC, TILT = 22, .612, .045
    PROF = [(-.022, .040), (.006, .047), (.022, .032), (.030, .012), (.030, -.010), (.021, -.032), (.004, -.046), (-.022, -.040)]
    rows = []
    for i in range(N + 1):
        a = 2 * np.pi * i / N
        out = np.array((np.sin(a), -np.cos(a), 0.))
        z = ZC - TILT * np.cos(a)
        ring = []
        for j, (du, dz) in enumerate(PROF):
            q, _ = surface_at(body, (0, -.040, z + dz * .6), out)
            r = min((q - (0, -.040, 0)) @ out, .138)
            fold = .0055 * np.sin(3 * a + dz * 90) * (0 < j < 7)          # 斜着绕过去的褶子
            ring.append(np.array((0, -.040, z + dz * (1 + .16 * np.cos(a - np.pi)))) + out * (r + du + fold))
        rows.append(ring)
    lines = []
    for k in range(3):                                                    # 褶子的谷底描深一点
        for sg in (0, 1):
            t = np.linspace(-.030, .034, 6)
            aa = (2 * np.pi * (k + .75) - t * 90) / 3
            lines.append([(np.sin(u) * .17, -.040 - np.cos(u) * .17, ZC - TILT * np.cos(u) + d) for u, d in zip(aa, t)])
    lay = [strokes(SCARF_D, [q], w=.0065, both=False, depth=.07, dir=tuple(unit(np.array(q[3]) - (0, -.040, q[3][2])))) for q in lines[::2]]
    V, F, fl, key, row = tube_mesh(rows)
    k = len(rows[0]); n = (N + 1) * (k + 1)
    F = F[(F < n).all(1)]; V, fl, key = V[:n], fl[:n], key[:n].copy()
    key[row[:n] == N] -= N * k                                       # 头尾接成一整圈：法线连着算，正前方不留缝
    ring = FlatPart('scarf', V, F, skin=Skin(SCARF, *lay, gradient(SCARF_D, axis=(0, -.25, -1), lo=-.56, hi=-.48, alpha=.6)), bone='body', n=smooth_normals(V, F, key))
    ring._flat = fl
    skin_weights(ring, body)
    m.add(ring)
    # 结和布角跟着领巾正前方那一点走，低头仰头、飞起来都不和领巾分家
    kz = ZC - TILT - .004; fy = float(ring.v[np.abs(ring.v[:, 0]) < .03][:, 1].min()) - .006
    i = np.argsort(np.linalg.norm(ring.v - (0, fy, kz), axis=1))[:6]
    hold = {b: float(a[i].mean()) for b, a in ring.w.items()}

    def tie(p):
        p.w = {b: np.full(len(p.v), a) for b, a in hold.items()}; p.bone = None
        m.add(p)
    # 结：一颗横着的小圆疙瘩
    kn = []
    for u in np.linspace(-1, 1, 7):
        r = np.sqrt(max(1 - (u * .96) ** 2, 0)) * .034
        kn.append([(u * .034 - .002, fy + r * .85 * np.cos(t), kz + r * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 8, endpoint=False)])
    kp = loft('knot', kn, Skin(mix(rgb(SCARF), rgb(LIGHT), .22), strokes(SCARF_D, [[(-.006, fy - .03, kz + .026), (.001, fy - .03, kz), (-.008, fy - .03, kz - .024)]],
                                                                         w=.004, both=False, depth=.08)))
    tie(kp)
    for name, x, dx, L in [('tabA', -.018, -.40, .132), ('tabB', .014, .56, .140)]:
        t = Blade([(-.010, -.02), (.010, -.02), (.034, L * .42), (.030, L * .74), (.002, L, 1), (-.028, L * .74), (-.033, L * .42)],
                  at=(x, fy + .004, kz - .012), dir=(dx, -.05, -1), face=(dx * .2, -1, .02), thick=.030, rim=.008, bend=-8, grid=.05)
        tie(t.part(name, Skin(SCARF, t.half_tint(SCARF_D, [(0, 0), (0, L)], alpha=.35), t.line(SCARF_D, [(0, -.01), (.004, L * .72)], .006), t.edge(SCARF_D, .004)), bone='body'))


# 冠羽每一股的中线（额头 / 头顶 → 尖）、半宽、半厚：都从额头往后掠，到末端往上一挑。名字末尾是 L 的左右各一股
LOCKS = {
    'top': ([(0, -.244, .790), (0, -.222, .850), (0, -.120, .910), (0, .000, .932), (0, .076, .958), (0, .118, 1.002), (0, .138, 1.066)], [.004, .030, .064, .064, .054, .036, .003], [.008, .026, .044, .038, .032, .022, .003]),
    'frL': ([(.022, -.180, .866), (.048, -.120, .910), (.062, -.070, .942), (.068, -.040, .976), (.068, -.026, 1.024)], [.022, .042, .041, .029, .003], [.018, .030, .028, .020, .003]),
    'upL': ([(.040, -.176, .868), (.080, -.105, .900), (.106, -.015, .912), (.116, .050, .934), (.119, .088, .972), (.116, .110, 1.036)], [.018, .046, .054, .047, .033, .003], [.014, .036, .037, .032, .022, .003]),
    'sdL': ([(.088, -.118, .868), (.122, -.045, .866), (.143, .025, .856), (.154, .078, .866), (.159, .118, .892), (.158, .144, .950)], [.014, .038, .045, .041, .029, .003], [.012, .029, .032, .028, .020, .003]),
    'lwL': ([(.116, -.020, .822), (.137, .036, .806), (.145, .078, .797), (.148, .112, .798), (.148, .144, .812), (.147, .172, .852)], [.014, .034, .040, .036, .026, .003], [.012, .027, .029, .025, .018, .003]),
    'btL': ([(.106, .028, .780), (.114, .066, .756), (.112, .100, .744), (.109, .130, .752), (.106, .156, .784)], [.014, .030, .032, .024, .003], [.012, .025, .024, .018, .003]),
    'bk': ([(0, .000, .890), (0, .072, .856), (0, .112, .850), (0, .138, .870), (0, .152, .922)], [.060, .070, .060, .040, .003], [.036, .036, .029, .021, .003]),
    'bdL': ([(.040, .030, .800), (.052, .080, .776), (.053, .110, .770), (.052, .130, .782), (.050, .143, .822)], [.038, .046, .041, .029, .003], [.026, .028, .023, .017, .003])}


def crown(m):
    """火焰冠：从额头正中起一大股往后掠，两边一股压一股，尖往上挑、尖是橙红的；整个是一块黏土，后脑勺也盖满"""
    c = Clay(k=.012)
    c.ell((0, -.004, .812), (.146, .108, .098), bone='ear.L', k=.02, name='cap')
    c.ell((0, -.062, .866), (.106, .092, .050), rot=(14, 0, 0), bone='ear.L', k=.03, name='cap2')
    tips = []
    for name, (pts, r, ry) in LOCKS.items():
        up = tuple(unit(np.array(pts[2]) - (0, -.075, .70)))
        two = name.endswith('L') and name != 'frL'
        c.tube(pts, r=r, ry=ry, up=up, bone='ear.L', both=two, k=.045 if name in ('top', 'frL', 'upL') else .016, crease=.10, name=name)
        for sd in ((1, -1) if two else (1,)):
            L = np.linalg.norm(np.array(pts[-1]) - np.array(pts[-3]))
            tips.append((np.array(pts[-1]) * (sd, 1, 1), L))
    lk = [q for q in c.prims if q.name not in ('cap', 'cap2')] if hasattr(c.prims[0], 'name') else c.prims[2:]

    def parting(ctx, cur):
        """两绺之间的分界线：离两绺差不多近的地方涂深，越往后越清楚"""
        P = np.asarray(ctx.pos, F32)
        d = np.sort(np.stack([q.eval_fn(P) for q in lk]), 0)
        k = (1 - smoothstep(.0035, .0075, d[1] - d[0])) * smoothstep(-.19, -.11, P[:, 1]) * (1 - smoothstep(.004, .010, d[0]))
        return mix(cur, FLAME_D, k[:, None] * .85)

    def hot(ctx, cur):
        """每股的尖橙红"""
        P = np.asarray(ctx.pos, F32); k = np.zeros(len(P))
        for T, L in tips: k = np.maximum(k, 1 - smoothstep(L * .55, L * .85, np.linalg.norm(P - T, axis=1)))
        return mix(cur, ORANGE, k[:, None])
    p = c.build('crest', Skin(FLAME, gradient('#ffb851', axis=(0, 0, 1), lo=.90, hi=.99, alpha=.6),
                              gradient(FLAME_D, axis=(0, .35, -1), lo=-.84, hi=-.74, alpha=.42), hot, parting),
                tris=880, voxel=.0065, face=False)
    p.bone, p.w = 'ear.L', None
    # 减面以后尖是钝的：最末一小截往中线上收
    v = np.array(p.v, float)
    for name, (pts, _, _) in LOCKS.items():
        for sd in ((1, -1) if name.endswith('L') and name != 'frL' else (1,)):
            T, B = np.array(pts[-1]) * (sd, 1, 1), np.array(pts[-2]) * (sd, 1, 1); D = unit(T - B)
            q = v - T; h = q @ D; lat = q - h[:, None] * D
            v -= lat * (np.clip((h + .030) / .024, 0, 1) * ((h > -.030) & (h < .02) & (np.linalg.norm(lat, axis=1) < .030)) * .78)[:, None]
    p.v = v
    m.add(one_island(p, ang=70.))


def off_floor(bone, group, axis, clips, lo=.006):
    """尾巴在这几个动作里要碰到地就整根往上抬一点（一帧一帧量网格）"""
    def fn(cw):
        if cw.name not in clips: return
        import bpy
        from kit import anim as A
        info = cw.info; ob = info.mesh_obj; g = {v.index: v.name for v in ob.vertex_groups}
        idx = np.array([v.index for v in ob.data.vertices if v.groups and g[max(v.groups, key=lambda q: q.weight).group] in group])
        dg = bpy.context.evaluated_depsgraph_get(); M = np.array(ob.matrix_world, float)
        for f in range(1, cw.span + 2):
            for _ in range(4):
                A._apply_frame_pose_live(info, cw, f); dg.update(); ev = ob.evaluated_get(dg); me = ev.to_mesh()
                co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); ev.to_mesh_clear()
                V = co.reshape(-1, 3)[idx] @ M[:3, :3].T + M[:3, 3]; i = int(V[:, 2].argmin()); gap = lo - V[i, 2]
                if gap <= .001: break
                h = np.array((info.arm.matrix_world @ info.arm.pose.bones[bone].head)); r = max(np.hypot(*(V[i] - h)[:2]), .12)
                add_turn(cw, bone, f, axis, np.degrees(np.arcsin(min(gap / r, .4))))
    return fn


def build():
    m = Mon('kitewing', gait='bird', energy=1.04, habit='look', attack_style='lunge',
            level_feet=('walk', 'run', 'attack'), plant=True, ear_soft=.15, tail_wag=.55, tex_size=512)
    # 长尾那条线：从屁股往后下方伸，中段快挨着地，尾尖再往上翘
    AIM, FACE_T = (-.56, .83, -1.0), (-.95, -.10, 1)
    A = unit(AIM); Fc = unit(np.array(FACE_T) - A * (A @ np.array(FACE_T))); S = np.cross(A, Fc)
    ROOT, BEND = np.array((0, .125, .272)), 82

    def feather(deg, L, dz, wd=1.):
        a = np.radians(deg); d = A * np.cos(a) + S * np.sin(a)
        return Blade([(-.024, -.06), (-.030, .04), (-.044 * wd, L * .24), (-.058 * wd, L * .60), (-.052 * wd, L * .86), (-.008, L), (.040 * wd, L * .93),
                      (.058 * wd, L * .70), (.046 * wd, L * .30), (.030, .04), (.024, -.06)],
                     at=ROOT + Fc * dz + S * np.sin(a) * .06, dir=d, face=Fc, thick=.032, rim=.008,
                     bend=BEND, thin=(1, .5), ink=(1, .75), grid=.115)
    mid = feather(-2, .99, .014)
    J = [mid.at(0, t) for t in (.02, .36, .80)]
    m.bone('body', None, (0, .03, .22), (0, -.04, .55))
    m.bone('head', 'body', (0, -.045, .595), (0, -.080, .875))
    m.bone('leg.L', None, (.130, .03, .27), (.138, .03, 0), both=True)
    m.bone('toe.L', 'leg.L', (.138, .03, 0), (.138, -.10, 0), both=True)
    m.bone('tail1', 'body', J[0], J[1])
    m.bone('tail2', 'tail1', J[1], J[2])
    m.bone('ear.L', 'head', (0, -.14, .86), (0, .04, .99))

    c = Clay(k=.036)
    c.bean([(.172, 0, 0, .040), (.225, .104, .128, .042), (.315, .154, .176, .020), (.420, .190, .198, -.010),
            (.505, .172, .172, -.024), (.580, .124, .130, -.038), (.70, 0, 0, -.05)],
           bones=['body', 'head'], name='torso')
    c.ell((0, -.072, .722), (.162, .160, .156), bone='head', k=.036, name='head')
    c.ell((0, -.108, .664), (.142, .130, .094), bone='head', k=.032, name='chin')
    c.ell((.124, .018, .290), (.072, .098, .118), bone='leg.L', both=True, k=.022, crease=.3, name='thigh.L')
    c.ell((.146, -.034, .528), (.054, .078, .076), bone='body', both=True, k=.040, name='shoulder.L')
    front = [c.prim_id(n) for n in ('torso', 'head', 'chin')]
    thighs = [c.prim_id('thigh.L'), c.prim_id('thigh.R')]
    halo = [(.046, .738), (.060, .792), (.104, .822), (.152, .814), (.176, .772), (.170, .730)]
    skin = Skin(BLUE,
                gradient(DEEP, axis=(0, 0, -1), lo=-.34, hi=-.20, alpha=.75),
                *[patch(LIGHT, shape='front', c=(0, 0, 0), prim=front, depth=.02, back_cut=.25,
                        poly=smooth_poly([(x * sd, z) for x, z in halo], sym=False)) for sd in (1, -1)],
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), prim=front, depth=.02,
                      back_cut=.25),
                patch('#c9dcec', shape='front', c=(0, 0, 0), prim=front, depth=.02, back_cut=.25,
                      poly=smooth_poly([(0, .190), (.080, .218), (.128, .300, 1), (.074, .268), (0, .254)], sym=True)),
                strokes('#a9c4de', [[(-.058, -.25, .432), (-.040, -.26, .388), (-.014, -.26, .412), (.008, -.26, .382),
                                     (.030, -.26, .418)]], w=.007, prim=front, depth=.12, both=False),
                scales(DEEP, [(.485, 4, .060, .20), (.432, 5, .060, .22), (.378, 4, .060, .22)], w=.0065, prim=front, alpha=.75),
                prim_color(thighs, BLUE),
                gradient(DEEP, axis=(0, 0, -1), lo=-.250, hi=-.180, alpha=.7),
                seam(c, ('thigh.L', 'thigh.R'), ('torso',), DEEP, w=.005, zmax=.37, xmax=.14))
    body = m.add(c.build('body', skin, tris=960, face=False))
    face(m, body, style='bead', at=(0, -.226, .764), size=(.103, .098), gap=.086,
         pupil=INK, iris='#7a3b22', rim=INK, mouth=None, cheek=None, skin_col=BLUE, tilt=-9)
    eyes_paint(m, painter=calm_eye)
    for p in m.parts:
        if p.name in ('eye.L', 'eye.R'):
            press(p, body)
    m.add(bill((0, -.198, .722), dir=(0, -1, -.26), length=.092, w=.052, h=.050, hook=.62, low=.70, low_h=1.0, gape=.20,
               col=GOLD, low_col='#c96a22', ink=INK, slit=.07))
    scarf(m, body)
    crown(m)

    # 翅膀：在原画里量好的点（1% 身高一格，x 朝前下、y 朝翅尖）
    G = lambda pts: [(q[0] * H, q[1] * H, *q[2:]) for q in pts]
    wp, wn = surface_at(body, (0, -.030, .515), (1, -.02, 0))
    wp = np.array((min(wp[0], .186), wp[1], wp[2]))
    w = Blade(G([(-6.6, -3.4), (-1, -5.4), (5, -4.2), (9.6, .8), (11.8, 7), (12.0, 13), (10.9, 18.6), (9.9, 22, 1), (10.0, 25.5), (8.0, 31), (5.2, 34.4, 1),
                 (4.4, 37.6), (1.0, 42.6), (-3.4, 47.5, 1), (-5.4, 42.5), (-5.7, 39.2, 1), (-7.0, 36.6), (-7.9, 31), (-7.8, 27.6, 1), (-8.8, 24), (-9.0, 16), (-8.8, 6)]),
              at=wp + (.006, -.004, -.004), dir=(.30, .64, -.70), face=(.92, -.42, .12), thick=.078, rim=.012, bend=-9, cup=-.012,
              thin=(1, .40), ink=(1, .55), grid=.064, puff_w=.048)
    lay = []
    FEA = lambda t, hw, n: [(t[0] - hw, t[1] - n, 1), (t[0] - hw * .96, t[1] - n * .34), (t[0] - hw * .50, t[1] - .7), (t[0], t[1]), (t[0] + hw * .55, t[1] - .9), (t[0] + hw, t[1] - n * .38), (t[0] + hw, t[1] - n, 1)]
    # 长飞羽：边和尖是橙的，中间留蓝；一根一根用墨线分开
    lay += [w.fill(ORANGE, G([(8.2, 18, 1), (16, 18, 1), (16, 52, 1), (-16, 52, 1), (-16, 29, 1), (-7.2, 30.5), (-5.0, 35.5), (-2.6, 37.5), (.6, 35.0), (3.6, 30.5), (6.4, 25.5)])),
            w.line(BLUE, G([(-2.4, 28), (-2.8, 40)]), 1.05 * H, taper=True)]
    lay += [w.line(INK, G(q), .0036, taper=False) for q in ([(-5.2, 22), (-5.4, 32), (-4.6, 41), (-3.6, 46)], [(-.8, 24), (-1.2, 33), (-2.6, 42.5)], [(3.6, 23), (2.8, 31), (0, 38.5), (-2.2, 43.5)],
                                                            [(7.4, 20), (6.2, 27.5), (3.4, 34), (1.0, 38.5)])]
    # 中间一排圆头羽毛：蓝底、橙尖、墨线边
    for t in ((10.6, 18.4), (-6.8, 21.6), (6.9, 22.0), (-2.6, 25.0), (2.4, 24.4)):
        fe = FEA(t, 2.75, 12.5)
        lay += [w.fill(BLUE, G(fe)), w.fill(ORANGE, G(FEA(t, 2.75, 7.0)[1:-1] + [(t[0] + 2.75, t[1] - 5.2, 1), (t[0] + .4, t[1] - 7.4), (t[0] - 2.75, t[1] - 4.6, 1)])),
                w.line(INK, G([q[:2] for q in fe[1:-1]]), .0036, taper=False)]
    zig = [(-7.0, 8.4), (-4.6, 12.0), (-2.8, 8.6), (-.2, 12.4), (1.8, 8.8), (4.6, 12.0), (6.6, 8.2), (9.0, 10.0)]
    lay += [w.fill(BLUE, G([(-12, -8, 1), (14, -8, 1), (14, 11.5, 1), (5, 13.4), (-4, 13.2), (-12, 12, 1)]))]
    lay += [w.line(ORANGE, G([zig[i], zig[i + 1]]), .0125, taper=False) for i in range(len(zig) - 1)]
    lay += [w.fill(LIGHT, G([(-8, -1), (-3, -3.4), (3, -2.6), (-2, -1.4), (-6.6, 1.6)]), alpha=.8), w.edge(DEEP, .0045)]
    bird_wing(m, w, Skin(BLUE, *lay), wrist=.46, soft=.16)

    # 长尾：两根短的深色羽毛垫在下面，五根宽羽毛叠在上面；蓝羽、橙尖、尖下一道橙色人字纹
    for i, (deg, L, dz, wd) in enumerate([(-27, .34, -.045, .95), (-18, .50, -.034, 1), (-10, .70, -.022, 1), (9.5, .66, -.010, 1), (5, .84, .002, 1), (-2, .99, .014, 1)]):
        f = feather(deg, L, dz, wd)
        if i < 2: sk = Skin(DEEP, f.line('#2b5f94', [(0, .02), (0, L * .8)], .005), f.edge('#2b5f94', .005))
        else:
            sk = Skin(BLUE, f.along(DEEP, .42, .06, alpha=.85), f.half_tint(DEEP, [(0, 0), (0, L)], alpha=.30),
                      f.fill(ORANGE, [(-.2, L * .80, 1), (0, L * .74, 1), (.2, L * .80, 1), (.2, L * 1.3, 1), (-.2, L * 1.3, 1)]),
                      f.fill(ORANGE, [(-.2, L * .67, 1), (0, L * .61, 1), (.2, L * .67, 1), (.2, L * .735, 1), (0, L * .675, 1), (-.2, L * .735, 1)]),
                      f.line(INK, [(0, .02), (0, L * .70)], .0032), f.edge('#2f5f8e', .0045))
        m.add(f.part(f'tail{i}', sk, bones=['tail1', 'tail2']))

    m.add(hem((.130, .024), r=(.043, .050), z=(.232, .166), flare=1.18, notch=.022, n=6, col=mix(rgb(BLUE), rgb(DEEP), .35), low=DEEP), both=True)
    m.add(two_flat(bird_foot((.138, .030, 0), size=.108, r=.0205, leg_r=.0225, knee=(.131, .032, .235), toes=3, spread=38,
                             yaw=12, back=True, col=GOLD, claw='#a5562a', claw_len=.32, bone='leg.L', toe_bone='toe.L',
                             tris=200, name='foot.L')), both=True)
    tex_dense(m, {'foot*': .5, 'tab*': .7, 'scarf': .8, 'crest': .8, 'tail*': .75, 'wing*': 1.25})
    clip_tweak(m, flight(w, pitch=48, hover=.32, scale=1.45, zc=.45, tail_elev=-27, amp=30,
                         tails=('tail1', 'tail2'), sec=26, tail_rest=(AIM, FACE_T)))
    clip_tweak(m, lambda cw: cw.name in ('attack', 'cast', 'faint', 'run', 'walk') and cw._data.pop('ear.L', None))      # 冠羽本来就几乎不动，这几个动作里省掉
    return clip_tweak(m, off_floor('tail1', ('tail1', 'tail2'), tuple(unit((A[1], -A[0], 0))), ('idle', 'walk', 'run', 'attack', 'cast', 'hit', 'happy')))
