# 烧杯团：大脑袋和圆肚子是两团，中间掐出一圈脖子；一只大圆眼、浅色口鼻连着浅肚皮，身侧一串大小不等的绿泡，屁股后面一条卷尾巴。
from kit import *
from kit.face import VectorCanvas
from kit.paint import _sd_poly2d
from mons.rollbug import ease_turn, landing, straighten
from mons._mon70b_uv import flatten

PLUM, INK, DARK, LITE = '#bd57b4', '#3d1646', '#943f94', '#dc93dc'
MINT, MINT2, ICE, MAUVE = '#7cf3b8', '#5fcb9c', '#f6e4fd', '#d2aee0'
WHITE, BLUE = '#a7e4f3', '#488eac'
# 浅色块：上半是口鼻，掐一下腰，下半是肚皮（半边，按 x 对称）
BIB = [(0, .694), (.085, .703), (.165, .699), (.214, .664), (.226, .610), (.206, .560), (.170, .515), (.163, .480),
       (.182, .425), (.212, .340), (.224, .265), (.205, .185), (.150, .128), (0, .098)]
# 身侧的绿泡：侧面看过去的 (y, z)，半宽、半高
DOTS = [(.045, .652, .023, .031), (.110, .713, .015, .019), (.145, .548, .011, .014), (.205, .468, .023, .033),
        (.150, .392, .013, .020), (.225, .345, .010, .014), (.165, .272, .022, .033)]
BACK = [(-.062, .400, .011, .016), (-.112, .300, .020, .028), (.100, .840, .020, .028)]
TAIL_AT, TAIL_TURN = np.array([-.030, .225, .272]), np.radians(37)
GROW, RISE = 1.72, 1.24
# 卷尾的中线（离根多远, 多高），一圈半收在里头
CURL = [(0, 0), (.070, -.020), (.140, -.012), (.198, .030), (.222, .090), (.205, .146), (.156, .168), (.112, .148), (.104, .104), (.132, .080)]


def glass():
    cv = VectorCanvas(128, 128, aa=4)
    mask = cv.sd_ellipse(0, 0, .872, .872)
    cv.fill(mask, WHITE)
    cv.push_clip(mask)
    cv.fill(cv.sd_ellipse(0, .60, .80, .34), '#8fd3ea', alpha=.55)
    cv.fill(cv.sd_ellipse(.045, .075, .565, .585), BLUE)
    cv.fill(cv.sd_ellipse(.235, .300, .200, .215), '#e6fcff')
    cv.pop_clip()
    cv.stroke(mask, INK, width=.072)
    return cv.render()


def curl_pts():
    d = np.array([-np.sin(TAIL_TURN), np.cos(TAIL_TURN), 0])
    return [TAIL_AT+d*a*GROW+(0, 0, b*RISE) for a, b in CURL], d


def ell2(u, v, c, r):
    """平面上一个椭圆的里外：负数在里面（单位和尺寸一样）"""
    return (np.hypot((u-c[0])/r[0], (v-c[1])/r[1])-1)*min(r)


def trunk_skin(eye_z=.752):
    def tone(ctx, col):
        x, y, z = ctx.pos.T; n = ctx.nrm
        ax = abs(x)
        # 紫：底下和背后一道深色弯影，头顶一道亮边
        col = mix(col, DARK, aa_mask(z-.168-.11*np.clip(ax/.29, 0, 1)**2-.07*np.clip((y+.02)/.28, 0, 1), .004)[:, None]*.92)
        col = mix(col, LITE, (smoothstep(.905, .945, z)*smoothstep(.10, -.02, y)*.55)[:, None])
        for py, pz, w, h in DOTS:
            col = mix(col, MINT, (aa_mask(ell2(y, z, (py, pz), (w, h)), .0025)*(ax > .10))[:, None])
        for px, pz, w, h in BACK:
            col = mix(col, MINT, (aa_mask(ell2(x, z, (px, pz), (w, h)), .0025)*(y > .10))[:, None])
        # 额头：右边两个泡，左边一片亮光
        f = (y < .02)
        q = np.radians(20)
        u, v = (x+.108)*np.cos(q)+(z-.888)*np.sin(q), -(x+.108)*np.sin(q)+(z-.888)*np.cos(q)
        col = mix(col, MINT, (aa_mask(ell2(u, v, (0, 0), (.036, .025)), .0025)*f)[:, None])
        col = mix(col, MINT, (aa_mask(ell2(x, z, (-.030, .922), (.019, .013)), .0025)*f)[:, None])
        u, v = (x-.110)*np.cos(q)-(z-.893)*np.sin(q), (x-.110)*np.sin(q)+(z-.893)*np.cos(q)
        shine = np.minimum(ell2(u, v, (0, 0), (.046, .021)), ell2(x, z, (.172, .850), (.012, .011)))
        col = mix(col, LITE, (aa_mask(shine, .0025)*f*.85)[:, None])
        # 口鼻和肚皮的浅色，只在前半边
        sd = np.where((n[:, 1] < .12) & (y < .06), _sd_poly2d(ax.astype(np.float32), z.astype(np.float32), dense_half), .1)
        ice = np.repeat(rgb(ICE)[None], len(x), 0)
        ice = mix(ice, MAUVE, aa_mask(z-.163-.050*np.clip(ax/.22, 0, 1)**2, .004)[:, None])          # 肚底的弯影
        top, bot = .508+.30*x*x, .452+2.2*x*x
        ice = mix(ice, MAUVE, aa_mask(np.maximum(bot-z, z-top), .003)[:, None])                       # 下巴底下的月牙影
        col = np.where(aa_mask(sd, .003)[:, None] > 0, mix(col, ice, aa_mask(sd, .003)[:, None]), col)
        return col
    dense_half = smooth_poly(BIB, sym=True).astype(np.float32)
    return Skin(PLUM, tone, shade=.45)


def leg_skin(ctx, col):
    x, y, z = ctx.pos.T; ax = abs(x)
    edge = .118+.10*(ax-.10)-.012*np.sin((ax-.05)*42)
    col = np.where((z > edge)[:, None], rgb(DARK), rgb(MINT2))
    e = aa_mask(z-edge, .003)
    col = mix(np.repeat(rgb(DARK)[None], len(x), 0), MINT2, e[:, None])
    lit = ell2(ax, z, (.152, .045), (.062, .056))
    return mix(col, MINT, (aa_mask(lit, .004)*(y < .02))[:, None])


def build():
    m = Mon('beakerblob', gait='biped', energy=.82, tail_wag=.45, habit='look',
            arms_wide=True, attack_style='lunge', ear_soft=.48)
    m.bone('body', None, (0, 0, .122), (0, 0, .50))
    m.bone('head', 'body', (0, .02, .50), (0, -.012, .92))
    m.bone('ear.L', 'head', (.160, -.010, .835), (.225, -.020, .975), both=True)
    m.bone('leg.L', None, (.137, .008, .175), (.135, -.013, 0), both=True)
    T, td = curl_pts()
    m.bone('tail1', 'body', T[0], T[3])
    m.bone('tail2', 'tail1', T[3], T[6])

    c = Clay(k=.022)
    c.bean([(.086, 0, 0, .004), (0.118, 0.176, 0.168, 0.004), (0.168, 0.251, 0.230, 0.002), (0.235, 0.287, 0.272, 0.004), (0.310, 0.301, 0.300, 0.006),
            (0.385, 0.295, 0.298, 0.010), (0.455, 0.271, 0.278, 0.014), (0.515, 0.239, 0.256, 0.012), (0.565, 0.191, 0.208, 0.010), (.610, 0, 0, .010)], bone='body', name='belly')
    c.bean([(.470, 0, 0, -.004), (0.508, 0.201, 0.238, 0.006), (0.555, 0.269, 0.280, -0.028), (0.615, 0.299, 0.292, -0.046), (0.675, 0.299, 0.288, -0.050),
            (0.740, 0.281, 0.276, -0.048), (0.805, 0.263, 0.254, -0.046), (0.862, 0.233, 0.218, -0.044), (0.912, 0.179, 0.160, -0.036), (0.950, 0.099, 0.084, -0.034), (.964, 0, 0, -.034)],
           bone='head', name='skull')
    p = c.build('trunk', trunk_skin(), tris=1500, face=False, voxel=.011)
    # 权重按高度过渡：脖子那一圈慢慢换手，点头时后颈不会撕开
    h = smoothstep(.440, .575, p.v[:, 2])
    p.w = {'body': 1-h, 'head': h}
    body = m.add(p); flatten(p)
    # 下巴底下那道窝：点法线摊平一点，抬头时光影不会顺着三角尖出一排白牙
    k = smoothstep(.115, .050, abs(p.v[:, 2]-.512))
    q = p.n.copy(); q[:, 2] *= .10; p.n[:] = unit(p.n*(1-k)[:, None]+unit(q)*k[:, None])

    face(m, body, style='single', at=(0, -.24, .752), size=(.190, .190), mouth=None, cheek=None, iris=BLUE, rim=INK, skin_col=PLUM)
    eye = next(p for p in m.parts if p.name == 'eye')
    eye.img = glass()
    # 眼睛鼓成一颗大玻璃球：眼珠和眼皮一起往外拱
    ctr, nn = eye.v.mean(0), unit(eye.n.mean(0))
    for p in m.parts:
        if p.name.startswith(('eye', 'lid', 'face_')):
            e = p.v-ctr; e = e-(e@nn)[:, None]*nn
            p.v += nn*(.022*np.clip(1-(e**2).sum(1)/.0100, 0, 1)-.002*(p.name == 'eye'))[:, None]
    mouth = [(-.055, .017), (-.046, .032), (-.024, .033), (0, .027), (.024, .033), (.046, .032), (.055, .015), (.044, -.013), (.021, -.033), (-.002, -.039), (-.026, -.032), (-.046, -.011)]
    m.add(face_draw(body, (0, -.3, .590), [
        ('fill', dense_poly(mouth, .005), '#752a48'),
        ('fill', dense_poly([(-.044, -.008), (-.022, .000), (.004, -.005), (.026, -.024), (.018, -.032), (-.003, -.036), (-.026, -.029)], .005), '#f19394'),
        ('line', mouth+mouth[:2], .0072, INK)], n=9, offset=.00145))

    # 腿：短粗，脚尖往前拱一点
    g = Clay(k=.032)
    g.tube([(.140, .006, .215), (.138, .004, .110), (.137, .004, .086)], r=[.092, .088, .080], bone='leg.L', name='shin')
    g.ell((.140, -.014, .050), (.094, .104, .050), bone='leg.L', name='foot')
    g.ell((.140, -.012, .026), (.090, .100, .026), bone='leg.L', name='sole')                     # 脚底要平，不能像船底
    p = g.build('leg.L', Skin(MINT2, leg_skin, shade=.4), tris=330, voxel=.009, face=False, sym=False)
    p.bone, p.w = 'leg.L', None
    flatten(p); m.add(p, both=True)

    # 耳朵：圆圆的杯口，斜着朝前外
    q = np.radians(33); d = np.array([np.sin(q), -np.cos(q), 0]); r = np.array([np.cos(q), np.sin(q), 0]); o = np.array([.236, -.018, .884])
    ear = Clay(k=.012)
    ear.ell(o, (.097, .064, .096), rot=(0, 0, 33), bone='ear.L')
    dish = Clay(k=.01); dish.ell(o+d*.070, (.049, .024, .053), rot=(0, 0, 33), bone='ear.L')
    ear.sub(dish, k=.014)

    def cup(ctx, col):
        P = ctx.pos-o; u, v, w = P@r, P[:, 2], P@d
        rr = np.hypot(u, v)
        col = mix(col, LITE, (aa_mask(np.maximum(abs(rr-.084)-.007, -(v*.8-u*.35)), .004)*(rr > .058)*(w > -.012)*.8)[:, None])
        col = mix(col, DARK, (aa_mask(np.maximum(-(rr-.060), (v*.9+u*.3)+.030), .005)*.85)[:, None])
        inner = np.hypot(u/.96, v)
        col = mix(col, '#7a3590', (aa_mask(inner-.050, .0025)*(w > .004))[:, None])
        return mix(col, INK, (aa_mask(abs(inner-.050)-.0042, .0018)*(w > .004))[:, None])
    p = ear.build('ear.L', Skin(PLUM, cup, shade=.4), tris=250, voxel=.007, sym=False, face=False)
    m.add(rigid(flatten(p) or p, 'ear.L'), both=True)

    # 两只短手：左手垂在身侧，右手往前搭在肚皮边（原画那样）
    for s, pts in (('L', [(.220, -.050, .500), (.278, -.078, .426), (.325, -.104, .322)]), ('R', [(-.226, .010, .496), (-.284, -.098, .428), (-.276, -.236, .340)])):
        b = 'arm.'+s; pts = np.array(pts)
        m.bone(b, 'body', pts[0], pts[-1])
        ax = unit(pts[-1]-pts[1])

        def sleeve(ctx, col, pts=pts, ax=ax):
            e = np.cross(ax, (0, 1, 0)); f = np.cross(ax, e)
            P = ctx.pos-pts[1]; t, a = P@ax, np.arctan2(P@e, P@f)
            edge = .022+.012*abs(np.sin(a*2.5))
            c2 = mix(np.repeat(rgb(MINT)[None], len(t), 0), MINT2, smoothstep(-.012, -.034, ctx.pos[:, 2]-pts[-1][2])[:, None])
            col = mix(col, DARK, smoothstep(.1, -.6, ctx.nrm[:, 2])[:, None]*.5)
            return mix(col, c2, aa_mask(edge-t, .003)[:, None])
        m.add(limb(body, pts, r=[.052, .060, .057], bone=b, skin=Skin(PLUM, sleeve, shade=.45), tris=250))

    # 卷尾巴
    t = Clay(k=.006)
    t.tube(T, r=[.092, .090, .082, .070, .060, .051, .043, .036, .030, .022], bones=['tail1', 'tail2'], name='tail')
    ctr = TAIL_AT+td*.150+np.array([0, 0, .090])

    def swirl(ctx, col):
        P = ctx.pos-TAIL_AT; u, v = P@td/GROW, P[:, 2]/RISE
        col = mix(col, DARK, (aa_mask(np.maximum((v+.035+.55*np.clip(u-.15, 0, 1)), -.2), .005)*.9)[:, None])
        line = np.array(CURL_LINE)
        d = np.min([seg(u, v, a, b) for a, b in zip(line[:-1], line[1:])], axis=0)
        out = np.hypot(u-.150, v-.095)
        col = mix(col, LITE, (aa_mask(np.maximum(abs(out-.106)-.007, .02-v+.1), .004)*.7)[:, None])
        for pu, pv, a, b in ((.095, .012, .022, .014),):
            col = mix(col, MINT, aa_mask(ell2(u, v, (pu, pv), (a, b)), .0025)[:, None])
        return mix(col, INK, aa_mask(d-.0050, .0018)[:, None])
    p = t.build('tail', Skin(PLUM, swirl, shade=.45), tris=760, voxel=.008, face=False, sym=False)
    melt(p, body, .05, .45); flatten(p)
    m.add(p)
    clip_tweak(m, spread)
    clip_tweak(m, lambda cw: ease_turn(cw, 'head', .30) if cw.name == 'attack' else None)                 # 扑的时候嘴不埋进肚子
    clip_tweak(m, landing(.0026, .0021, fall=.0004))
    return tex_dense(straighten(m), {'trunk': 1.35, 'tail': .9, 'leg*': .8, 'arm*': .9, 'ear*': .9})


def spread(cw):
    """胳膊往后甩的时候顺势张开一点，手不埋进圆肚子"""
    from mathutils import Quaternion
    amt = {'walk': (.10, .20), 'run': (.20, .46), 'attack': (.24, .44), 'hit': (.14, .20), 'faint': (.10, .26), 'cast': (.12, 0), 'happy': (.08, .10)}.get(cw.name)
    if amt is None: return
    for b, s, k in (('arm.L', 1, amt[0]), ('arm.R', -1, amt[1])):
        for f, rec in cw._data.get(b, {}).items():
            u = (f-1)/cw.span
            w = np.sin(np.pi*u)**.6 if cw.name not in ('walk', 'run') else .5+.5*np.sin(2*np.pi*u+(-.5 if s < 0 else np.pi-.5))
            if cw.name == 'faint': w = min(u/.3, 1)
            rec['q'] = tuple(Quaternion(rec['q']) @ cw.info.compose_rot(b, [((0, 1, 0), -s*k*w)]))


def seg(u, v, a, b):
    a, b = np.asarray(a, float), np.asarray(b, float); e = b-a
    t = np.clip(((u-a[0])*e[0]+(v-a[1])*e[1])/(e@e), 0, 1)
    return np.hypot(u-a[0]-t*e[0], v-a[1]-t*e[1])


# 卷尾里面那道螺旋描线（和 CURL 同一套坐标）
CURL_LINE = [(.030, .062), (.075, .060), (.118, .052), (.152, .062), (.166, .090), (.158, .115), (.140, .120), (.128, .110)]
