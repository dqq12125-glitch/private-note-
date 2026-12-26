# 丛林蛙。大头方脸，眼睛贴着脸的转角，侧面也看得见整只；背上一块六角甲，甲边底下露一圈白肚皮。
from kit import *
from kit.face import VectorCanvas
from kit.paint import _sd_poly2d
from mons.piratekit import seat, trim
from mons._swim44 import X, Y, Z, P, _settle

GREEN, DARK, PALE = '#4faa62', '#17332a', '#c9e5cd'
VIOLET, LIME, SHADE = '#ce5de3', '#8ed58c', '#357a4b'
HC = np.array([0, -.195])                                            # 头中轴（横、前后）
SC, SR = np.array([0, .125, .415]), np.array([.326, .358, .366])     # 背甲椭球
FLAT = .42                                                           # 背甲前半边压扁，藏在后脑勺底下


def pose(cw):
    n=cw.name
    for f in range(1,cw.span+2):
        u=(f-1)/cw.span
        p=P(cw,f)
        if n=='idle':
            p('head',(Z,-9*np.cos(2*np.pi*u)),(X,1+3*np.sin(2*np.pi*u)))
        if n in ('attack','happy','cast'):
            a=np.sin(np.pi*u)**3
            for s,b in [(1,'l'),(-1,'r')]:
                p('leg.f'+b,(X,(-49 if n=='attack' else -27)*a),(Y,-s*22*a))
                p('leg.b'+b,(X,33*a),(Y,-s*12*a))
            p('head',(X,(-10 if n=='attack' else -16)*a))
    def floor(u):
        jump={'attack':.086,'happy':.196,'run':.042}.get(n,0)
        if n=='faint' and .15<u<.85:
            return .004
        if n=='walk':
            return .006
        return .002+jump*(np.sin(2*np.pi*u)**2 if n=='run' else max(0,1-((u-.51)/.31)**2))
    _settle(cw,range(1,cw.span+2),floor)
    cw._exact_bones.add('root')


def frog_eye(side=1, size=208):
    """竖椭圆的墨绿大眼：下半圈一弯湖蓝，再下面一条浅青；左上大亮点、右下小亮点"""
    cv = VectorCanvas(size, size, aa=4)
    base = cv.sd_ellipse(0, 0, .82, .90)
    cv.fill(base, '#1b4853')
    cv.push_clip(base)
    cv.fill(cv.sd_ellipse(0, -.52, .80, .56), '#3a8f93', soft=.02)
    cv.fill(cv.sd_ellipse(0, -.80, .66, .36), '#74c8bd', soft=.03)
    cv.fill(cv.sd_ellipse(0, .06, .40, .52), '#163b46', soft=.02)
    cv.fill(cv.sd_ellipse(-.24, .42, .215, .255), '#ffffff')
    cv.fill(cv.sd_ellipse(.42, -.30, .115, .125), '#b9f3e6')
    cv.pop_clip()
    cv.stroke(base, '#10252a', width=.12)
    return cv.render()


# 脸上的浅色面罩：横着是绕头的角度（正脸 0，正侧面 90），竖着是高度
MASK = [(-10, .700), (0, .698), (9, .700), (13, .718), (17, .752), (21, .788), (28, .812), (38, .822), (49, .816), (59, .792), (66, .750), (69, .700),
        (69, .655), (74, .620), (86, .604), (100, .592), (110, .566), (115.5, .536), (114, .505), (106, .470), (100, .30), (-10, .30)]
JAW = [(88, .435), (68, .462), (56, .492), (51, .530), (53, .566), (62, .588), (80, .604), (94, .599), (108, .571), (115.5, .536), (114, .505), (106, .470)]
D2 = np.pi/180


def face_layer(prims):
    def layer(ctx, col):
        on = np.isin(ctx.prim, prims)
        return np.where(on[:, None], face_paint(ctx, col), col)
    return layer


def face_paint(ctx, col):
    x, y, z = ctx.pos.T
    ax = np.abs(x)
    ang = np.arctan2(ax/.30, -(y-HC[1])/.265)
    u = (ang*.285).astype(np.float32)
    flat = lambda q: smooth_poly([(a*D2*.285, h)+tuple(r) for a, h, *r in q])
    d = _sd_poly2d(u, z.astype(np.float32), flat(MASK))
    d = np.where(y > .06, 1, d)
    col = mix(col, DARK, aa_mask(d-.0040, .002)[:, None])
    col = mix(col, PALE, aa_mask(d+.0040, .002)[:, None])
    # 两腮各一块浅甲片
    j = np.where(y > .06, 1, _sd_poly2d(u, z.astype(np.float32), flat(JAW)))
    col = mix(col, DARK, aa_mask(np.abs(j)-.0040, .002)[:, None])
    col = mix(col, '#e6f5e8', aa_mask(j+.0050, .002)[:, None])
    # 额头中间的紫楔子：眉心一个圆头的尖，越往后越宽，翻过头顶才收
    up = np.degrees(np.arctan2(z-.69, -(y+.19)))
    half = np.interp(up, [22, 24, 27, 32, 45, 65, 90, 106], [.002, .011, .018, .024, .035, .048, .060, .064])
    w = np.maximum(np.maximum((ax-half)*.96, (up-106)*D2*.23), np.where(z > .72, (22-up)*D2*.24, 1))
    col = mix(col, DARK, aa_mask(w-.0070, .002)[:, None])
    return mix(col, VIOLET, aa_mask(w, .002)[:, None])


def on_shell(p, side='back'):
    """把背面图（横、高）或侧面图（前后、高）上的一个点放到甲壳表面"""
    q = (np.asarray(p, float)-(SC[[0, 2]] if side == 'back' else SC[[1, 2]]))/(SR[[0, 2]] if side == 'back' else SR[[1, 2]])
    if side == 'side' and q[0] < 0:
        q = q/(FLAT, 1)
    k = np.sqrt(max(0, 1-(q**2).sum()))
    return np.array([q[0], k, q[1]] if side == 'back' else [k, q[0], q[1]])


def lay(c):
    """单位球上的点 → 甲壳上的点"""
    c = np.atleast_2d(np.asarray(c, float))
    return SC+c*SR*np.stack([np.ones(len(c)), np.where(c[:, 1] < 0, FLAT, 1), np.ones(len(c))], 1)


def shell_lines():
    """六角甲的缝：正中一块六角，上面一块，两肋各两块，底下一排直缝"""
    b = lambda x, z: on_shell((x, z))
    s = lambda y, z: on_shell((y, z), 'side')
    P1, P2, P3 = b(.100, .620), b(.158, .515), b(.105, .405)
    T1, T2 = b(.158, .690), b(.112, .745)
    S1, A, B = b(.252, .495), s(.105, .565), s(.225, .530)
    segs = [(P1, P2), (P2, P3), (P1, T1), (T1, T2), (P2, S1), (S1, s(.32, .600)), (s(.32, .600), T1), (S1, B), (B, A), (A, s(.035, .665)), (A, s(.03, .455)),
            (B, s(.245, .430)), (s(.245, .430), s(.250, .300)), (P3, b(.150, .285)), (b(.252, .495), b(.292, .420)), (b(.292, .420), b(.285, .300)),
            (P1, b(0, .624)), (P3, b(0, .404)), (T2, b(0, .752))]
    out = []
    for p, q in segs:
        t = np.linspace(0, 1, 9)[:, None]
        c = p*(1-t)+q*t
        c /= np.linalg.norm(c, axis=1)[:, None]
        out.append([tuple(v) for v in lay(c)])
    return out


def shell(m):
    """甲壳：从背脊到甲边一圈圈往下排，甲边收得干干净净，往里翻一道厚边"""
    n = 30
    a = np.arange(n)*2*np.pi/n
    V = []
    front = np.where(np.cos(a) < 0, FLAT, 1.0)
    for lat in (66, 44, 25, 8, -8, -21.5):
        c, h = np.cos(lat*D2), np.sin(lat*D2)
        V.append(np.stack([SC[0]+SR[0]*c*np.sin(a), SC[1]+SR[1]*c*np.cos(a)*front, SC[2]+SR[2]*h+0*a], 1))
    rim = V[-1]
    for f, dz in ((.955, -.014), (.86, -.004)):
        V.append((rim-SC)*(f, f, 1)+SC+(0, 0, dz))
    R = len(V)
    V = np.concatenate(V+[[SC+(0, 0, SR[2])]])
    F = [[i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j] for i in range(R-1) for j in range(n)]
    F += [[(j+1) % n, j, R*n] for j in range(n)]
    flecks = [(*lay(on_shell(q, w))[0], r) for q, w, r in
              [((.104, .545), 'back', .034), ((.074, .468), 'back', .015), ((.292, .672), 'side', .044), ((.172, .650), 'side', .031),
               ((.268, .592), 'side', .017), ((.142, .742), 'side', .034)]]
    lines = shell_lines()
    under = [[tuple(np.array(v)+(0, 0, -.011)) for v in c] for c in lines]
    def rimline(ctx, col):
        return mix(col, DARK, aa_mask(ctx.pos[:, 2]-.2925, .002)[:, None])
    p = Part('shell', V, F, bone='body', skin=Skin(GREEN, strokes(LIME, under, w=.0085, depth=.0085, taper=False, alpha=.85),
             strokes(DARK, lines, w=.0058, depth=.0058, taper=False), rimline,
             spots(VIOLET, flecks, stretch=(1, 1, 1.22), ring=DARK, ring_w=.0068)))
    return m.add(p)


def limbs(m, k, thigh, tr, shin, sr, foot, toes, marks, knee, tris):
    """一条腿分三截：圆大腿盖在小腿外面，真的差出一级；膝头一块圆甲；三个脚趾各是各的"""
    b = 'leg.'+k
    m.bone(b, None, (thigh[0], thigh[1], .345), (foot[0], foot[1], .025), both=True)
    c = Clay(k=.012)
    c.ell(thigh, tr, bone=b, name='thigh')
    c.tube(shin, r=sr, bone=b, k=.004, name='shin')
    c.ell((foot[0], foot[1]+.005, .062), (sr[-1]*1.04, sr[-1]*1.12, .060), bone=b, k=.016, name='heel')
    if knee:
        c.ell(knee[0], knee[1], bone=b, k=.004, name='knee')
    for x, y, r in toes:
        c.ell((x, y, r*.92), (r, r*1.28, r*.94), k=.003, bone=b, name='toe')
    th, to = np.asarray(thigh, float), np.asarray(tr, float)
    ax3 = np.array(shin, float)[::-1]                              # 小腿的轴，从下往上
    # 大腿底和小腿相交的那一圈有多高，绕着小腿一度一度先算好，缝就是一道干净的弧线
    phi = np.linspace(-np.pi, np.pi, 73)
    zs = np.full(73, th[2]-.6*to[2])
    for _ in range(12):
        R_ = np.interp(zs, ax3[:, 2], np.array(sr)[::-1])
        px, py = np.interp(zs, ax3[:, 2], ax3[:, 0])+R_*np.sin(phi), np.interp(zs, ax3[:, 2], ax3[:, 1])+R_*np.cos(phi)
        q2 = ((px-th[0])/to[0])**2+((py-th[1])/to[1])**2
        zs = .5*zs+.5*(th[2]-to[2]*np.sqrt(np.clip(1-q2, .17, 1)))
    def seams(ctx, col):
        x, y, z = ctx.pos.T
        a_ = np.arctan2(x-np.interp(z, ax3[:, 2], ax3[:, 0]), y-np.interp(z, ax3[:, 2], ax3[:, 1]))
        d = z-np.interp(a_, phi, zs)
        col = mix(col, SHADE, (.75*aa_mask(np.where(d < 0, -d-.032, 1), .008))[:, None])       # 大腿底下压一道影子
        line = np.abs(d+.0015)-.0052
        if knee:
            kc, kr = map(np.asarray, knee)
            e = (np.linalg.norm((ctx.pos-kc)/kr, axis=1)-1)*kr.min()
            col = mix(col, '#5cb96b', aa_mask(e-.004, .003)[:, None])
            line = np.minimum(np.where(e < .003, 1, line), np.abs(e-.0072)-.0052)
        ankle = np.abs(z-.114-.012*np.cos((x-foot[0])*22)-.10*(y-foot[1]))-.0040
        for tx, ty, r in toes:                                      # 每个脚趾一圈深缝
            e = (np.linalg.norm((ctx.pos-(tx, ty, r*.92))/(r, r*1.28, r*.94), axis=1)-1)*r
            line = np.where(e < .0025, 1, np.minimum(line, np.abs(e-.0062)-.0045))
            ankle = np.where(e < .010, 1, ankle)
        col = mix(col, DARK, aa_mask(np.minimum(line, ankle), .002)[:, None])
        return col
    big = [q[:4] for q in marks if q[3] > .024]
    small = [q[:4] for q in marks if q[3] <= .024]
    m.add(c.build(b, Skin(GREEN, seams, spots(VIOLET, big, both=False, stretch=(1, 1.02, 1.36), ring=DARK, ring_w=.0068),
                          spots(VIOLET, small, both=False, stretch=(1, 1, 1.25), ring=DARK, ring_w=.0068)),
                  tris=tris, voxel=.0078, face=False, sym=False), both=True)


def build():
    m = Mon('junglefrog', gait='quad', energy=.79, plant=True, heaviness=1.2,
            habit='look', attack_style='lunge', ear_soft=.43)
    m.bone('body', None, (0, .19, .354), (0, -.120, .47))
    m.bone('head', 'body', (0, -.120, .50), (0, -.220, .85))
    c = Clay(k=.030)
    c.ell((0, .085, .366), (.286, .330, .228), bone='body', name='belly')
    c.ell((0, -.030, .500), (.225, .190, .170), bone='body', name='neck')
    c.ell((0, -.190, .690), (.284, .262, .216), bone='head', name='head')
    c.ell((0, -.204, .583), (.316, .272, .176), bone='head', name='jaw', k=.05)
    c.ell((.166, -.290, .660), (.136, .166, .160), bone='head', both=True, name='cheek', k=.05)
    heads = [c.prim_id(q) for q in ('head', 'jaw', 'cheek')]
    heads += [heads[-1]+1]
    def breast(ctx, col):
        # 白肚皮：胸口两腿中间一大片，往后一直连到尾巴；下巴底下也是白的，抬头不会露绿
        x, y, z = ctx.pos.T
        ax = np.abs(x)
        d = np.where(y > -.02, z-.300, np.maximum(ax-.222, z-.56))
        col = mix(col, DARK, aa_mask(d-.0070, .002)[:, None])
        col = mix(col, PALE, aa_mask(d, .002)[:, None])
        zl = np.interp(ax, [0, .045, .060, .085, .125, .17, .22], [.286, .286, .280, .258, .262, .286, .290])
        k = np.where(y < -.04, np.maximum(np.abs(z-zl)-.0040, ax-.235), 1)
        return mix(col, DARK, aa_mask(k, .002)[:, None])
    def snap(x, y, z, r, o=(0, -.195, .66)):
        """斑点贴到皮肤上：从头的中心往外找到皮"""
        q = np.array(o)*(1, 1, 0)+(0, 0, o[2] if z > .75 else z)
        hit, _ = on_surface(c, tuple(q), tuple(unit(np.array([[x, y, z]])-q)[0]))
        return (*np.asarray(hit, float), r)
    side = [snap(.292, -.245, .662, .034)]
    low = [snap(.232, -.368, .588, .025)]
    top = [snap(.100, -.330, .866, .022), snap(.046, -.436, .768, .018), snap(.215, -.010, .672, .044)]
    body = m.add(c.build('body', Skin(GREEN, breast, face_layer(heads),
                 spots(VIOLET, side, stretch=(1, 1.35, 1.0), ring=DARK, ring_w=.0068), spots(VIOLET, low, stretch=(1.35, 1.5, .78), ring=DARK, ring_w=.0068),
                 spots(VIOLET, top, stretch=(1, 1.05, 1.22), ring=DARK, ring_w=.0068)), tris=1240, face=False, voxel=.0115))
    face(m, body, style='bead', at=(0, -.46, .693), size=(.135, .139), gap=.187, iris='#45b5af',
         pupil='#143e49', rim='#10252a', cheek=None, mouth=None, skin_col=PALE)
    eyes_paint(m, painter=frog_eye)
    m.add(trim(face_draw(body, (0, -.50, .600), [
        ('line', [(-.044, .044), (-.036, .036), (-.031, .028)], .0095, DARK), ('line', [(.044, .044), (.036, .036), (.031, .028)], .0095, DARK),
        ('oval', (0, -.034, .029, .028), DARK), ('oval', (0, -.034, .021, .020), '#458a5c')], offset=.0036, px=1500)))
    seat(m, body, ('eye.L', 'eye.R', 'mouth'))
    ring = lambda q, n=14, cx=0, cy=0: [(cx+q*np.cos(a), cy+q*np.sin(a)) for a in np.linspace(0, 2*np.pi, n+1)[:-1]]
    ear = Puff(ring(.119), at=(.244, -.074, .876), dir=(0, .02, 1), face=(.50, -.86, .04), thick=.122, rim=.020, cup=.020)
    m.bone('ear.L', 'head', (.195, -.070, .780), ear.at(0, .09), both=True)
    m.add(ear.part('ear.L', Skin(GREEN, ear.edge(LIME, .013, alpha=.7) if 0 else ear.fill(DARK, ring(.079, 14, .006, -.014), sides='front'),
                   ear.fill('#2a6542', ring(.071, 14, .006, -.014), sides='front'),
                   ear.fill('#3f8a55', [(-.058, -.040), (-.040, .014), (.004, .030), (.050, .012), (.066, -.040), (.040, -.070), (.004, -.082), (-.034, -.072)], sides='front')),
                   bone='ear.L', tris=176), both=True)
    shell(m)
    limbs(m, 'fl', (.262, -.035, .362), (.106, .114, .122), [(.258, -.040, .290), (.258, -.068, .200), (.258, -.086, .090)], [.092, .100, .099], (.258, -.088),
          [(.180, -.172, .042), (.254, -.198, .047), (.328, -.170, .042)],
          [(.306, -.115, .408, .034), (.262, -.158, .362, .018), (.336, -.092, .335, .019), (.330, -.100, .152, .034), (.306, -.150, .218, .018), (.262, -.180, .164, .018)],
          None, 430)
    limbs(m, 'bl', (.318, .305, .342), (.118, .136, .136), [(.322, .322, .250), (.330, .336, .160), (.330, .340, .090)], [.090, .099, .098], (.330, .336),
          [(.258, .250, .041), (.330, .228, .045), (.402, .252, .041)],
          [(.426, .350, .378, .040), (.424, .277, .348, .020), (.422, .315, .290, .021), (.420, .366, .160, .034)],
          ((.342, .205, .234), (.060, .052, .060)), 470)
    return clip_tweak(tex_dense(m, {'ear*': 1.0, 'shell': 1.15}), pose)
