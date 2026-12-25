# 锡罐宝：圆头盔、浅色面罩、两根顶着蓝球的天线；蓝球肩、一节细上臂接一只大泪滴形前臂，胯上斜着一道蓝边，圆膝盖、直筒靴配圆靴头。
from kit import *
from kit.face import VectorCanvas
from mons._mon70b_golem import Smooth, Solid, Tube, dark, flatten, flipx, group, lathe, line
from mons.rollbug import ease_turn, landing, lift, straighten

SILVER, SHADE, SHINE, INK = '#b6c4d3', '#8a9cad', '#eef5fa', '#2b3654'
LIGHT, ICE, BLUE, BLUE_D, BLUE_L = '#d8ebf3', '#a3c6d9', '#35aeec', '#2380bb', '#a9e3fb'
MASK = [(0, .765), (.037, .765, 1), (.066, .787), (.101, .792), (.143, .760), (.156, .700),
        (.148, .652, 1), (.158, .606), (.142, .562), (.098, .533), (0, .518)]


def tin(n, k0=0.):
    """铁皮三段平色：朝左上的一窄条反光、背光的一侧压暗；背后和正面一样亮"""
    n = np.array(n, float); n[:, 1] = -abs(n[:, 1])
    k = n@unit(np.array([-.42, -.50, .62]))+k0
    t = mix(rgb(SILVER)[None], SHADE, smoothstep(-.02, -.10, k)[:, None])
    return mix(t, SHINE, (smoothstep(.945, .965, k)*.85)[:, None])


def grad(s, P):
    e = 1.5e-3
    return unit(np.stack([np.asarray(s.sdf(P+e*k), float)-np.asarray(s.sdf(P-e*k), float) for k in np.eye(3)], 1))


def steel(s, P, col):
    return tin(grad(s, P))


def ball_blue(s, P, col):
    """蓝球：下面一弯深色，左上一块亮斑"""
    n = grad(s, P); sg = -1 if n is None else 1
    t = mix(rgb(BLUE)[None], BLUE_D, smoothstep(-.18, -.26, n@unit(np.array([-.35, -.45, .70])))[:, None])
    m = n.copy(); m[:, 1] = -abs(m[:, 1])
    return mix(t, BLUE_L, (smoothstep(.30, .26, np.linalg.norm(m-unit(np.array([.05, -.72, .62])), axis=1))*.9)[:, None])


def knee_back(P, t):
    """膝盖窝里露出来的一片蓝，两头尖"""
    e = np.maximum(abs(P[:, 2]-.146)-.0125*np.clip(1-((abs(P[:, 0])-.116)/.056)**2, 0, 1), .030-P[:, 1])
    return mix(mix(t, INK, aa_mask(e-.0048, .0014)[:, None]), BLUE, aa_mask(e, .0014)[:, None])


class Blob(Solid):
    """橡皮泥转成一块实心（肚子这种上下粗细不一样的）"""

    def __init__(self, rings, paint):
        c = Clay(k=.02); c.bean(rings, bone='body')
        self.clay, self._paint = c, paint
        a = np.array([r[:3] for r in rings], float); y = max(abs(r[3]) if len(r) > 3 else 0 for r in rings)
        self.bbox = (np.array([-a[:, 1].max()-.02, -a[:, 2].max()-y-.02, a[0, 0]-.02]), np.array([a[:, 1].max()+.02, a[:, 2].max()+y+.02, a[-1, 0]+.02])); self.c = (self.bbox[0]+self.bbox[1])/2

    def sdf(self, P):
        P = np.asarray(P, np.float32)
        return np.asarray(self.clay.eval(P.reshape(-1, 3))).reshape(P.shape[:-1])

    def paint(self, P, col):
        return self._paint(self, P, col)


def lens(side, size):
    cv = VectorCanvas(size, size, aa=4)
    cv.fill(cv.sd_ellipse(0, 0, .77, .86), INK)
    cv.fill(cv.sd_ellipse(-.24, .40, .150, .120), '#93b4cb', alpha=.55)
    return cv.render()


def helmet(m):
    c = Clay(k=.041)
    c.ell((0, .010, .704), (.197, .192, .191), bone='head')
    c.ell((0, -.045, .612), (.184, .164, .102), bone='head')

    def stripe(ctx, col):
        x, y, z = ctx.pos.T; ax = abs(x)
        n = ctx.nrm
        col = mix(rgb(SILVER)[None], SHADE, smoothstep(-.36, -.44, n@unit(np.array([0, -.42, .91])))[:, None])
        col = mix(col, SHINE, (aa_mask(np.hypot((ax-.118)/.030, (z-.838)/.017)-1, .12)*(y < .02)*.8)[:, None])
        d = np.where(z > .60, abs(ax-.062-.055*(z-.72)), 9)
        col = mix(col, SHINE, (aa_mask(abs(ax-.052-.055*(z-.72))-.0030, .002)*(z > .60)*.55)[:, None])
        col = mix(col, INK, aa_mask(d-.0040, .002)[:, None])
        # 天线根部、耳盘边上各一圈描线
        e = np.hypot(y-.030, z-.655)
        return mix(col, INK, (aa_mask(abs(e-.0535)-.0040, .002)*(ax > .12))[:, None])

    def chin(ctx, col):
        # 面罩下巴一弯浅蓝影
        x, y, z = ctx.pos.T
        sh = z-.548-1.3*x*x
        return mix(col, ICE, (aa_mask(sh, .003)*aa_mask(np.maximum(abs(x)-.150, .522-z), .003)*(y < -.10)*np.where(np.abs(col-rgb(LIGHT)).sum(1) < .06, 1, 0))[:, None])
    head = m.add(c.build('head', Skin(SILVER, stripe, patch(LIGHT, c=(0, -.097, 0), shape='front', poly=smooth_poly(MASK, sym=True), depth=.015,
                 edge_col=INK, edge_w=.006), chin, shade=.4), tris=880, face=False))
    flatten(head)
    face(m, head, style='bead', at=(0, -.215, .704), size=(.051, .071), gap=.080, iris=INK, pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=LIGHT)
    eyes_paint(m, painter=lens)
    m.add(face_draw(head, (0, -.226, .612), [('line', [(-.050, .012), (-.034, -.008), (0, -.016), (.034, -.008), (.050, .012)], .0095, INK)], n=7))
    # 鼻子：一颗小蓝豆，鼓出来一点
    p, _ = c.surface((0, .0, .657), (0, -1, 0)); p = np.asarray(p, float).reshape(3)
    n = Clay(k=.004); o = p+(0, -.002, 0); n.ell(o, (.0290, .0175, .0185), bone='head')

    def bean(ctx, col):
        q = ctx.pos-o; d = np.asarray(head._clay.eval(ctx.pos.astype(np.float32)), float)
        col = mix(col, BLUE_L, (aa_mask(np.hypot(q[:, 0]/.016, (q[:, 2]-.0075)/.0045)-1, .2)*.9)[:, None])
        return mix(col, INK, aa_mask(d-.0055, .0012)[:, None])
    q = n.build('nose', Skin(BLUE, bean, shade=.2), tris=90, voxel=.0045, face=False); q.bone, q.w = 'head', None
    flatten(q); q.dense = 1.8; q.line = 0; m.add(q)

    for s, nm in ((1, 'L'), (-1, 'R')):
        # 耳朵：外圈一道深蓝边，里面一只亮蓝圆盘
        a = np.array([.178*s, .030, .655]); ax = np.array([s, 0, 0.])

        def disc(ctx, col, a=a):
            r = np.hypot(ctx.pos[:, 1]-a[1], ctx.pos[:, 2]-a[2])
            t = mix(rgb(BLUE)[None], '#2c93cf', aa_mask(.0365-r, .002)[:, None])
            t = mix(t, BLUE_D, (smoothstep(-.1, -.5, ctx.nrm[:, 2])*.8)[:, None])
            t = mix(t, BLUE_L, (aa_mask(np.hypot((ctx.pos[:, 1]-a[1]+.012)/.013, (ctx.pos[:, 2]-a[2]-.013)/.010)-1, .15)*.8)[:, None])
            return mix(t, INK, aa_mask(abs(r-.0365)-.0028, .0014)[:, None])
        m.add(lathe('ear.'+nm, [a, a+ax*.020, a+ax*.034, a+ax*.032, a+ax*.040], [.049, .049, .0420, .0350, .0290], ax, disc, 'head', n=12, dense=1.2))
        # 天线
        b = 'ear.'+nm; p0, p1 = np.array([.098*s, .026, .842]), np.array([.160*s, .050, .962])
        m.bone(b, 'head', p0, p1)
        d = unit(p1-p0)

        def rod(ctx, col, p0=p0, d=d):
            t = tin(ctx.nrm); h = (ctx.pos-p0)@d
            return mix(t, INK, aa_mask(abs(h-.022)-.004, .002)[:, None])
        m.add(lathe('aerial.'+nm, [p0+d*.012, p0+d*.056, p1-d*.018], [.0215, .0165, .0110], d, rod, b, n=7, dense=.8))
        rr = .0350; th = np.radians([14, 48, 82, 116, 150, 172])
        sph = Smooth(p1, (rr, rr, rr), p=2.0)
        m.add(lathe('bulb.'+nm, [p1-d*rr*np.cos(t) for t in th], [rr*np.sin(t) for t in th], d, lambda ctx, col, sph=sph: ball_blue(sph, np.asarray(ctx.pos, float), col), b, n=9, dense=.9))
    return head


def torso_paint(s, P, col):
    x, y, z = P.T; ax = abs(x)
    t = tin(grad(s, P))
    t = mix(t, SHADE, smoothstep(.490, .500, z-.02*np.cos(9*x))[:, None])                       # 头盔投下来的影子
    h = z-.352-.030*np.cos(np.clip(18.5*x, -np.pi, np.pi))-.010                                 # 背后那道拱线
    # 前面的肚皮圆片：离圆边多远按贴着面量，描线才一样粗
    g = np.hypot(x/.138, (z-.300)/.124); q = np.stack([x/.138**2, 0*x, (z-.300)/.124**2], 1); L = np.linalg.norm(q, axis=1)+1e-6
    e = (g-1)*g/L; q = q/L[:, None]; n = grad(s, P)
    e = np.maximum(e/np.sqrt(np.maximum(1-np.sum(q*n, 1)**2, .06)), y+.012)
    ice = mix(rgb(LIGHT)[None], ICE, smoothstep(.002, -.002, z-.232-1.6*x*x)[:, None])
    t = mix(t, ice, aa_mask(e, .003)[:, None])
    fr = y < .014
    seam = np.where(fr, abs(e), np.minimum(abs(h), abs(z-.292-.4*x*x)))
    seam = np.where(fr & (z > .400) & (e > 0), np.minimum(seam, ax), seam)                       # 胸口竖缝
    seam = np.where(fr & (e > 0) & (ax > .09), np.minimum(seam, abs(z-.333-.25*(.16-ax))), seam)  # 从圆片两边伸到身侧
    return mix(t, INK, aa_mask(seam-.0042, .0018)[:, None])


BELLY = [(.176, 0, 0, .006), (.204, .078, .092, .006), (.240, .120, .128, .006), (.290, .150, .152, .007), (.345, .161, .158, .010), (.400, .152, .148, .012),
         (.460, .130, .126, .013), (.520, .106, .096, .012), (.560, 0, 0, .012)]


def build():
    m = Mon('tinbot', gait='biped', energy=.82, attack_style='swipe', ear_soft=.37)
    m.bone('body', None, (0, 0, .213), (0, 0, .516))
    m.bone('head', 'body', (0, -.004, .516), (0, -.010, .865))
    head = helmet(m)
    belly = Blob(BELLY, torso_paint)
    p = group(m, 'body', [belly], bone='body', tris=560, near=[], ink=INK, voxel=.0100, dense=1.25)

    # ---- 腿 ----
    def thigh_paint(s, P, col):
        t = tin(grad(s, P)); d = np.asarray(belly.sdf(P), float); on = (P[:, 2] > .15)
        t = mix(t, BLUE, (aa_mask(d-.0215, .0014)*on)[:, None])                                     # 胯上顺着肚子斜下去的蓝边
        t = mix(t, BLUE_L, (aa_mask(abs(d-.0165)-.0018, .0014)*on*.6)[:, None])
        t = knee_back(P, t)
        return mix(t, INK, ((aa_mask(abs(d-.0235)-.0034, .0014)+aa_mask(d-.0050, .0014)).clip(0, 1)*on)[:, None])

    def boot_paint(s, P, col):
        t = knee_back(P, tin(grad(s, P))); r = np.hypot(P[:, 1]-.012, P[:, 2]-.060)
        t = mix(t, INK, aa_mask(r-.0215, .0014)[:, None])
        t = mix(t, BLUE, aa_mask(r-.0160, .0014)[:, None])
        return mix(t, INK, aa_mask(abs(P[:, 2]-.0085)-.0026, .0014)[:, None])
    thigh = Smooth((.110, .010, .206), (.064, .067, .080), (0, -9, 0), p=2.3, paint=thigh_paint)
    shaft = Smooth((.121, .010, .076), (.067, .070, .076), (0, -3, 0), p=2.3, bar=True, taper=.05, rnd=.018, paint=boot_paint)
    toe = Smooth((.127, -.036, .018), (.077, .078, .060), p=2.3, paint=steel, shell=lambda P: -np.asarray(P, float)[..., 2])
    knee = Smooth((.126, -.056, .150), (.037, .030, .039), (12, 0, 0), p=2.05, paint=steel)
    # ---- 胳膊 ----
    ball = Smooth((.160, .016, .474), (.057, .057, .057), p=2.0, paint=ball_blue)
    A, B = np.array([.186, .018, .444]), np.array([.232, .016, .366]); u = unit(B-A)

    def upper_paint(s, P, col):
        h = (np.abs(P*(1, 0, 0))+P*(0, 1, 1)-A)@u
        t = mix(tin(grad(s, P)), BLUE, aa_mask(.040-h, .0014)[:, None])
        return mix(t, INK, aa_mask(abs(h-.040)-.0034, .0014)[:, None])

    def digit(s, P, col):
        z = P[:, 2]
        t = tin(grad(s, P), -.06)
        return mix(t, INK, aa_mask(abs(z-s.joint)-.0026, .0013)[:, None])

    def sleeve(s, P, col):
        n = grad(s, P); t = tin(n); sg = np.sign(s.c[0])
        # 前臂外侧一长条亮光
        k = n@unit(np.array([sg*.72, -.60, .30]))
        return mix(t, SHINE, (smoothstep(.962, .976, k)*(P[:, 2] > .265)*(P[:, 2] < .372)*.75)[:, None])
    for s, nm in ((1, 'L'), (-1, 'R')):
        f = np.array([s, 1, 1]); side = lambda q: q if s > 0 else mirror(q)
        leg, arm = 'leg.'+nm, 'arm.'+nm
        m.bone(leg, None, (s*.098, .008, .250), (s*.128, -.015, 0))
        m.bone(arm, 'body', f*(.160, .016, .480), f*(.274, -.004, .190))
        group(m, leg, [side(q) for q in (thigh, shaft, toe, knee)], bone=leg, tris=350, ink=INK, voxel=.0078, seam_w=.0088, dense=1.05)
        up = Tube(f*np.array([A, (A+B)/2, B]), [.036, .036, .037], upper_paint)
        fore = Tube(f*np.array([(.236, .014, .380), (.249, .008, .342), (.266, .000, .292), (.277, -.004, .240)]), [.041, .057, .0645, .050], sleeve)
        F = []
        for i, (x, y) in enumerate([(.252, -.030), (.284, -.034), (.312, -.018)]):
            q = Tube(f*np.array([(x, y, .226), (x+.003, y-.006, .196), (x, y-.004, .172)]), [.0180, .0185, .0150], digit); q.joint = .196; F.append(q)
        q = Tube(f*np.array([(.236, -.044, .254), (.231, -.056, .228), (.231, -.058, .206)]), [.0170, .0185, .0150], digit); q.joint = .228; F.append(q)
        group(m, arm, [side(ball), up, fore]+F, bone=arm, tris=530, near=[], ink=INK, voxel=.0070, seam_w=.0084, dense=1.05)
    for p in m.parts:                                                                    # 贴片透明的地方按脑袋自己的画法补底色
        if p.img is not None and p.skin is None:
            p.skin, p._clay = head.skin, head._clay
    clip_tweak(m, motion)
    clip_tweak(m, lift('happy', .0019, .40, .90))
    return clip_tweak(tex_dense(straighten(m), {'head': 1.45}), landing(.0040, .0039, attack=.0011))


def mirror(s):
    """光面块翻到另一边"""
    q = flipx(s); q.sdf = lambda P: s.sdf(np.asarray(P, float)*(-1, 1, 1))
    q.paint = lambda P, col: s._paint(q, P, col)
    return q


def motion(cw):
    """两条胳膊自己摆：手经过腿边的时候往外让一点，抬手不碰到耳盘"""
    from mathutils import Quaternion
    if cw.name == 'faint':
        for s, b in ((1, 'arm.L'), (-1, 'arm.R')):
            for f, rec in cw._data.get(b, {}).items():
                k = np.clip((f-1)/cw.span/.35, 0, 1)
                rec['q'] = tuple(Quaternion(rec['q']) @ cw.info.compose_rot(b, [((0, 1, 0), -s*.32*k)]))
        return
    if cw.name == 'happy':
        ease_turn(cw, 'head', .55)                                                   # 歪头歪少一点，脸不压到蓝球肩上
    sn = lambda u: np.sin(np.pi*u)
    for f in range(1, cw.span+2):
        u = (f-1)/cw.span; t = 2*np.pi*u
        for s, b in ((1, 'arm.L'), (-1, 'arm.R')):
            v = np.sin(t)*s
            if cw.name == 'idle': x, o = .045*np.sin(t), .015+.02*np.sin(t+.6)
            elif cw.name == 'walk': x, o = .42*v, .10+.04*abs(v)
            elif cw.name == 'run': x, o = .68*v-.10, .16+.04*abs(v)
            elif cw.name == 'attack':
                if s < 0:
                    x = np.interp(u, [0, .26, .46, .62, 1], [0, .70, -1.62, -1.40, 0]); o = np.interp(u, [0, .26, .46, .62, 1], [.0, .40, .06, .12, .0])
                else:
                    x = np.interp(u, [0, .26, .46, .62, 1], [0, -.45, .55, .45, 0]); o = np.interp(u, [0, .3, .7, 1], [0, .22, .26, 0])
            elif cw.name == 'cast': x, o = -1.25*sn(u)**.8, .62*sn(u)**.8
            elif cw.name == 'happy': x, o = -.50*sn(u)**.7, 1.32*sn(u)**.7+.12*np.sin(3*t)*sn(u)
            else: x, o = .35*sn(u), .42*sn(u)
            cw.set(f, b, rot=[((1, 0, 0), x), ((0, 1, 0), -s*o)], scale=1)
