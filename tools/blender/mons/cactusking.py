# 仙人掌王：量四面图（正面总宽 0.81、侧面 0.70、壳宽 0.45、胫宽 0.13、前臂宽 0.11）；冠叶顶 1.0、头箍 0.78、下巴 0.53、裆 0.22
# 身子是一块块有边的甲片拼的：肩甲、上臂、六边臂甲、掌、膝甲、胫甲、脚背、胸甲
from kit import *
from kit.paint import _sd_poly2d
from kit.parts import _tube_mesh, _wrap_part
from mons.cactuskid import steps, freckles, GREEN, DARK, PINK, INK
from mons.canyonant import oval, rod
from mons._mon55 import story_eye, blade_part, petal_img, plate_img, slab, spikes, share, cyl, flat, wrap_patch, warm, lift

CREAM, BEIGE, HOT = '#eff0d2', '#d3c993', '#fbe39c'
MID, ROSE = '#86b045', '#c2395f'
LINE = '#33331a'


def both(*parts, name=None):
    """左右各一份，共用一张图"""
    out = []
    for p in parts:
        out += [p, p.mirrored()]
    return share(out, name)


def limb_paint(z0=None, *cuts):
    """手脚上的墨线（关节那一圈）和朝下暗一层"""
    lay = [gradient(MID, axis=(0, 0, -1), lo=-.62, hi=-.05, alpha=.55)]
    for z in cuts:
        lay.append(band_layer(LINE, (0, 0, 1), [(z-.0035, z+.0035)]))
    return lay


# ---------- 叶冠和头箍 ----------
def coronet(m):
    o = np.array((0, -.088, .772))
    lit = petal_img('#a3c750', '#7da640', '#bcd86c', '#3f5f26', size=72, crease=(.05, .93), edge=.11, tip_ink=.04, mid=.055,
                    veins=((.22, .62, .44), (.42, .58, .64), (.60, .42, .78)))
    dim = petal_img('#678f41', '#527536', None, '#33502a', size=40, crease=(.1, .9), edge=.13, tip_ink=.05, mid=.07)
    def leaf(name, deg, h, half, out, r0, img, nv, T, W, cup, look=1.):
        a = np.radians(deg)
        n = np.array((np.sin(a), -np.cos(a), 0))
        f = np.array((np.sin(a*look), -np.cos(a*look), 0))        # 叶面转向前（后）一点，正面看得到整片
        lean = np.tan(np.radians(out))
        path = [o+n*(r0+h*t*lean-.018*np.sin(np.pi*t))+(0, 0, -.022+(h+.022)*t) for t in T]
        return blade_part(name, path, f+(0, 0, -.12*lean), np.array(W)*half, [.007]*(len(T)-1)+[0], img, 'head', cup=cup, crease=.10, nv=nv)
    T, W = (0, .24, .50, .76, 1), (.66, .94, 1., .62, 0)
    m.add(leaf('leaf0', 0, .230, .080, -2, .112, lit, 4, T, W, -.18))
    m.add(share([leaf('leaf1', d, h, .084, 27, .104, lit, 4, T, W, -.22, k) for d, h, k in
                 [(64, .172, .72), (-64, .172, .72), (180, .165, 1), (124, .150, 1.12), (-124, .150, 1.12)]]))
    T, W = (0, .3, .62, 1), (.75, 1., .74, 0)
    m.add(share([leaf('leaf2', d, h, .070, 12, .062, dim, 2, T, W, -.15) for d, h in [(36, .200), (-36, .200), (150, .190), (-150, .190)]]))
    # 头箍：一圈窄带，上沿两侧各翘起一个小尖
    A = np.radians([0, 20, 33, 46, 70, 100, 130, 157])
    H = [.010, .004, .028, .004, 0, 0, 0, 0]
    ang = np.concatenate([A, [np.pi], -A[:0:-1]]); top = np.concatenate([H, [0], H[:0:-1]])
    rows = [(.749, .136, 0), (.752, .155, 0), (.772, .158, 0), (.795, .151, 1), (.793, .132, 1), (.758, .126, 0)]
    V, U, F = [], [], []
    n = len(ang)
    for k, (z, r, q) in enumerate(rows):
        for a, t in zip(ang, top):
            drop = -.010*np.exp(-(a/.35)**2)                  # 正中往下兜一点
            V.append((r*np.sin(a), -.088-r*.96*np.cos(a), z+q*t+drop)); U.append((k/(len(rows)-1), a/6.3+.5))
    for k in range(len(rows)-1):
        for j in range(n):
            q = (j+1) % n
            F.append([k*n+j, k*n+q, (k+1)*n+q, (k+1)*n+j])
    p = Part('band', np.array(V), F, bone='head', uv=np.array(U, F32),
             skin=Skin(PINK, ring_layer(ROSE, [(0, .29), (.86, 1)]), ring_layer('#f98aab', [(.42, .55)])))
    m.add(strip_decal(p, bins=24))
    # 当中一颗扁菱形：左半亮、右半暗
    c = np.array((0, -.243, .782))
    pts = np.array([(0, 0, .062), (.034, .010, .006), (0, 0, -.060), (-.034, .010, .006), (0, -.027, .012), (0, -.020, -.016),
                    (0, 0, .062), (.034, .010, .006), (0, 0, -.060), (-.034, .010, .006)])       # 末尾四个是背面自己的点
    F = [[0, 3, 4], [3, 5, 4], [3, 2, 5], [0, 4, 1], [4, 5, 1], [5, 2, 1], [6, 7, 8], [6, 8, 9]]
    UV = np.array([(.5, 1), (1, .5), (.5, 0), (0, .5), (.5, .62), (.5, .38), (.5, 1), (1, .5), (.5, 0), (0, .5)])
    im = np.zeros((32, 32, 4), np.uint8); im[..., 3] = 255
    im[:, :16, :3] = np.round(rgb('#fb7f9f')*255); im[:, 16:, :3] = np.round(rgb('#cc3f68')*255)
    im[:, 15:17, :3] = np.round(rgb('#8f2446')*255)
    m.add(Part('gem', c+pts, F, bone='head', uv=UV.astype(F32), img=im, img_uv=UV,
               n=unit(np.array([(0, -.5, 1), (1, -.6, .1), (0, -.5, -1), (-1, -.6, .1), (0, -1, .2), (0, -1, -.2)]+[(0, .35, 1), (1, .35, .1), (0, .35, -1), (-1, .35, .1)]))))


# ---------- 头 ----------
def head_part(m):
    c = Clay(k=.03)
    c.box((0, -.085, .690), (.149, .138, .105), round=.085, bone='head', name='skull')
    c.ell((0, -.156, .646), (.122, .106, .052), bone='head', name='snout', k=.026)
    c.ell((0, -.005, .600), (.140, .115, .130), bone='head', name='neck', k=.04)
    # 奶白的大下唇：一条 U 形的厚边，从脸颊绕到下巴
    lip = [(.136, -.084, .674), (.137, -.134, .620), (.096, -.194, .572), (0, -.222, .553)]
    lip = lip+[(-x, y, z) for x, y, z in lip[-2::-1]]
    c.tube(lip, r=[.014, .022, .033, .038, .033, .022, .014], ry=[.016, .032, .044, .050, .044, .032, .016], bone='head',
           name='lip', k=.020)
    c.ell((0, -.130, .548), (.122, .096, .046), bone='head', name='chin', k=.04)
    U = [(0, .40), (40, .40), (70, .50), (88, .585), (92, .650), (80, .698), (66, .694), (55, .662), (42, .634), (24, .616), (0, .612)]
    sk = Skin(GREEN, gradient(MID, axis=(0, 0, -1), lo=-.68, hi=-.50, alpha=.6),
              wrap_patch(CREAM, [c.prim_id(k) for k in ('skull', 'snout', 'neck', 'lip', 'chin')], -.09, U, edge=LINE, edge_w=.005),
              warm(CREAM, BEIGE, HOT),
              *freckles([(.146, -.085, .728, .014), (.150, -.060, .700, .009), (-.146, -.085, .728, .013), (-.148, -.055, .700, .009)]),
              strokes(LINE, [[(.018, -.262, .664), (.026, -.262, .671), (.033, -.258, .667)]], w=.0048, depth=.05))
    def under_chin(ctx, col):                              # 下巴压在胸甲上的那一圈墨线：两块都是奶白的，不描就糊成一片
        P = ctx.pos
        d = np.hypot(P[:, 0], (P[:, 1]+.004)/SY)-(girth(.505)+.053)
        low = np.clip(-ctx.nrm[:, 2]*6, 0, 1)
        t = aa_mask(np.maximum(np.abs(d+.005)-.007, P[:, 2]-.565), .002)*low     # 只描一道线：整片涂黑的话，仰头时喉咙是个黑洞
        q = aa_mask(np.maximum(d+.012, P[:, 2]-.565), .003)*low                  # 线里面是喉咙，米色的暗面
        return mix(mix(col, '#cdbf8c', q[:, None]), INK, t[:, None])
    sk = Skin(sk.base, *sk.layers, under_chin)
    head = m.add(c.build('head', sk, tris=760, voxel=.0065, face=False))
    face(m, head, style='bead', at=(0, -.225, .720), gap=.074, size=(.073, .073), iris=DARK,
         pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=GREEN)
    eyes_paint(m, story_eye, iris='#7b5532', hi='#a07a49', pupil='#2f1d16', rim=INK, cut=.24, slope=.72, lid=.24, r=(.46, .52),
               inner=.10, up=-.12, eye=(.86, .86), big=(.15, .16), light=(-.20, .14))
    # 咧着的一排牙，两边各露一颗下獠牙
    up = [(-.118, .050), (-.088, .022), (-.045, .009), (0, .006), (.045, .009), (.088, .022), (.118, .050)]
    lo = [(.092, -.007), (.048, -.022), (0, -.026), (-.048, -.022), (-.092, -.007)]
    ti = [(-.104, .026), (-.084, .012), (-.044, .001), (0, -.002), (.044, .001), (.084, .012), (.104, .026)]
    tl = [(.084, -.003), (.045, -.016), (0, -.020), (-.045, -.016), (-.084, -.003)]
    shapes = [('fill', up+lo, INK), ('fill', ti+tl, '#fffefa')]
    for s in (-1, 1):
        shapes += [('line', [(.034*s, -.007), (.046*s, -.012), (.054*s, -.005)], .0030, '#a09a90'),
                   ('fill', [(.062*s, -.015), (.0735*s, .026), (.091*s, -.006)], INK),
                   ('fill', [(.067*s, -.013), (.074*s, .018), (.086*s, -.006)], '#fffefa'),
                   ('line', [(.108*s, .034), (.115*s, .043), (.121*s, .042)], .008, INK)]
    m.add(face_draw(head, (0, -.280, .633), shapes, px=1700))
    lift(m, ('mouth',), .0014, 0.)                           # 嘴的贴片比眼睛低一层，不会切掉下眼线
    lift(m, ('eye',), .0028, -.0002)
    return head


# ---------- 躯干和胸甲 ----------
SY = .84
def girth(z):
    return float(np.interp(z, [.20, .235, .30, .36, .43, .50, .56, .60], [.06, .128, .155, .160, .182, .203, .178, .10]))


def torso(m):
    def paint(ctx, col):
        x, y, z = ctx.pos.T
        ax = np.abs(x)
        front = aa_mask(y-.02, .01)
        def lay(c, d):
            t = (aa_mask(d, .003)*front)[:, None]
            col[:] = col*(1-t)+rgb(c)*t
        for w, c in ((.005, LINE), (0, PINK)):
            lay(c, np.maximum(np.maximum(np.abs(z-.405+.10*(ax-.12))-.017, .088-ax), ax-.150)-w)
            q = np.stack([ax-.142, z-.345], 1)                      # 胯上那道斜的
            u = q @ unit((-.60, -.80)); v = q @ unit((-.80, .60))
            lay(c, np.maximum(np.abs(v)-.014*np.clip(1.15-u/.14, .2, 1), np.maximum(-u, u-.135))-w)
        return col
    m.add(lathe_part('body', Skin(MID, paint), [(z, girth(z) if 0 < i < 7 else 0) for i, z in
                     enumerate([.198, .225, .29, .36, .43, .50, .555, .605])], c=(0, -.004), sy=SY, segs=16))
    on = cyl(0, -.004, girth, SY)
    # 两块胸甲、一块腹甲、一块下腹甲
    dk, lt = '#d6cf9f', '#f8f8e2'
    pec = [(.003, .432), (.054, .408), (.122, .418), (.184, .462), (.193, .524), (.152, .570), (.064, .572), (.003, .545)]
    im = plate_img(pec, CREAM, INK, w=.0055, light=lt, dark=dk, size=80)
    a = slab('pec.L', pec, on, .030, im, 'body', inset=.76, dome=.22)
    m.add(both(a))
    bel = [(-.058, .322), (0, .292), (.058, .322), (.088, .372), (.080, .418), (.040, .424), (0, .444), (-.040, .424), (-.080, .418), (-.088, .372)]
    m.add(slab('belly', bel, on, .020, plate_img(bel, CREAM, INK, w=.0055, light=lt, dark=dk), 'body', inset=.76, dome=.25))
    low = [(-.052, .238), (0, .212), (.052, .238), (.078, .285), (.082, .345), (0, .345), (-.082, .345), (-.078, .285)]
    m.add(slab('belly2', low, on, .010, plate_img(low, '#e6e3bb', INK, w=.0055, dark=dk), 'body', inset=.78, dome=.2))


# ---------- 背壳 ----------
SC = np.array((0, .104, .502)); SA, SB = .228, .262                     # 圆心、半宽、半高
SCUTE = np.array([(0, .655), (0, .545), (0, .425), (.112, .610), (.122, .487), (.098, .360), (0, .312), (.070, .705), (.185, .555), (.182, .425)])
SCUTE = np.vstack([SCUTE, SCUTE[np.abs(SCUTE[:, 0]) > 0]*(-1, 1)])


def shell(m):
    seg = 18
    rows = [(.99, -.010), (1.07, .004), (1.06, .030), (.955, .042), (.90, .068), (.74, .134), (.46, .184), (0, .204)]
    V, F, T = [(0, SC[1]-.010, SC[2])], [], [(.5, .5)]
    ring = []
    def put(r, d, a):
        x, z = SA*r*np.sin(a), SB*r*np.cos(a)
        V.append((x, SC[1]+d-.13*z, SC[2]+z)); T.append((.5+x/(SA*2.2), .5+z/(SB*2.2)))
        return len(V)-1
    for r, d in rows:
        ring.append([put(0, d, 0)]*seg if r == 0 else [put(r, d, 2*np.pi*(j+.5)/seg) for j in range(seg)])
    for j in range(seg):
        q = (j+1) % seg
        F.append([0, ring[0][j], ring[0][q]])
        for A, B in zip(ring[:-1], ring[1:]):
            F.append([A[j], B[j], B[q], A[q]] if B[j] != B[q] else [A[j], B[j], A[q]])
    V = np.array(V)
    a, b, c = V[F[0][:3]]
    if np.cross(b-a, c-a)[1] > 0:                                     # 正面那片朝前（-Y）
        F = [f[::-1] for f in F]
    # 壳上的六边形：每个像素到两块甲片中线的距离
    cv_n = 176
    X, Z = np.meshgrid(((np.arange(cv_n)+.5)/cv_n-.5)*SA*2.2, SC[2]+(.5-(np.arange(cv_n)+.5)/cv_n)*SB*2.2)
    P = np.stack([X.ravel(), Z.ravel()], 1)
    D = np.linalg.norm(P[:, None]-SCUTE[None], axis=2); o = np.argsort(D, 1)[:, :2]
    d1, d2 = np.take_along_axis(D, o, 1).T
    gap = (d2**2-d1**2)/(2*np.linalg.norm(SCUTE[o[:, 0]]-SCUTE[o[:, 1]], axis=1))
    rr = np.hypot(P[:, 0]/SA, (P[:, 1]-SC[2])/SB); th = np.arctan2(P[:, 0]/SA, (P[:, 1]-SC[2])/SB)
    col = np.repeat(rgb('#86ad49')[None], len(P), 0)
    lay = lambda c, d, s=.002: col.__setitem__(slice(None), mix(col, c, np.clip(.5-d/(2*s), 0, 1)[:, None]))
    q = P-SCUTE[o[:, 0]]
    lay('#a4c862', np.maximum(.017-gap, (q[:, 0]-q[:, 1])+.012), .004)                # 每片左上亮、右下暗
    lay('#6d953d', np.maximum(.013-gap, (q[:, 1]-q[:, 0])+.022), .004)
    lay(LINE, gap-.0042)
    lay('#98bf55', (.955-rr)*.23)                                                     # 外沿一圈
    lay(LINE, np.abs(rr-.95)*.23-.0050)
    lay(LINE, np.maximum((.95-rr)*.23, np.abs(np.sin(th*9))*.23/9*rr-.0032))
    img = np.zeros((cv_n, cv_n, 4), np.uint8); img[..., 3] = 255
    img[..., :3] = np.round(np.clip(col, 0, 1)*255).reshape(cv_n, cv_n, 3)
    p = Part('shell', V, F, bone='body', uv=np.array(T, F32), img=img, img_uv=np.array(T, float), dense=2.1)
    m.add(p)
    items = []
    for x, z, L in [(0, .725, .088), (0, .632, .090), (0, .540, .088), (0, .405, .080), (.132, .690, .104), (.178, .592, .100), (.184, .472, .090), (.144, .355, .074)]:
        for s in ((1, -1) if x else (1,)):
            q, _ = surface_at(p, (x*s, SC[1], z), (0, 1, 0))
            d = unit((x*s*2.4, .40, (z-.50)*1.0+.12))
            items.append((q, d*L, .033))
    m.add(spikes('spur', items, 'body', ('#6f963f', PINK, None), split=.36))


# ---------- 手脚 ----------
def arms(m):
    A = 'arm.L'
    # 肩甲：圆顶、下沿外翻一圈
    x, y = .238, -.026
    def curl(ctx, col):
        px, py, pz = ctx.pos.T
        a = np.arctan2(px-x, -(py-y))
        h = pz+.30*(px-x)-(.548+.016*np.cos(2*a-.5))
        t = aa_mask(h, .003)[:, None]; k = aa_mask(np.abs(h)-.0042, .002)[:, None]
        out = col*(1-t)+rgb('#7ba33f')*t
        return out*(1-k)+rgb(LINE)*k
    pa = lathe_part('pauldron.L', Skin(GREEN, curl, *freckles([(x+.030, y-.080, .616, .017), (x+.012, y-.086, .577, .014), (x-.034, y-.080, .604, .012)])),
                    [(.486, 0), (.494, .060), (.520, .088), (.560, .095), (.606, .085), (.644, .052), (.664, 0)], c=(x, y), sy=1.06, segs=10, bone=A)
    pa.v[:, 2] -= .30*(pa.v[:, 0]-x)*np.clip((pa.v[:, 2]-.45)/.1, 0, 1)                 # 往外斜着塌下去
    m.add(pa, both=True)
    m.add(rod('upper.L', [(.240, -.020, .55), (.268, -.018, .475), (.294, -.030, .405)], [.054, .056, .053],
              Skin('#8fb94a', ring_layer(LINE, [(.88, .94)])), A, 8, 3), both=True)
    # 前臂的筒、手腕
    fore = lathe_part('fore.L', Skin(GREEN, *limb_paint(None, .300)), [(.248, 0), (.252, .050), (.300, .067), (.372, .069), (.425, .056), (.440, 0)],
                      c=(.302, -.070), sy=1.05, segs=9, bone=A)
    fore.v[:, 1] += .26*(fore.v[:, 2]-.35)
    m.add(fore, both=True)
    # 六边臂甲：上尖下斜，扣在前臂外侧
    brace = [(-.030, -.100), (.026, -.118), (.058, -.070), (.060, .050), (.034, .098), (-.010, .118), (-.052, .072), (-.058, -.050)]
    def dots(cv, X, Y, sd):
        for u, v, r in [(-.010, .040, .0135), (.012, -.012, .0125), (-.004, -.062, .0095)]:
            e = (np.hypot((X-u), (Y-v)*.82)-r)
            cv.fill(e-.004, '#7b3a35'); cv.fill(e, PINK)
    im = plate_img(brace, GREEN, INK, w=.0045, light='#bcd76f', dark='#7ba33f', more=dots, size=96)
    on = flat((.342, -.104, .360), (.68, -.73, .08), up=(0, .26, 1), bow=2.6)
    m.add(both(slab('brace.L', brace, on, .025, im, A, inset=.74, dome=.15, sink=.020, cap=True)))
    # 掌、三根两节的手指、拇指
    palm = lathe_part('palm.L', Skin(GREEN, *limb_paint(None)), [(.172, 0), (.178, .040), (.215, .055), (.255, .040), (.268, 0)],
                      c=(.296, -.098), sy=1.0, segs=9, bone=A)
    m.add(palm, both=True)
    finger = lambda n, pts, r: rod(n, pts, [r*.92, r, r*.98, r*.70], Skin('#abcf57', ring_layer(LINE, [(.47, .53)]), root(MID, end=.22)), A, 6, 4)
    for j, (yy, zz) in enumerate([(-.139, .001), (-.104, -.006), (-.070, 0)]):
        m.add(finger(f'finger{j}.L', [(.318, yy, .196+zz), (.326, yy-.004, .160+zz), (.300, yy-.007, .136+zz), (.270, yy-.007, .146+zz)], .0205), both=True)
    m.add(finger('thumb.L', [(.276, -.128, .232), (.260, -.158, .212), (.258, -.170, .180), (.266, -.166, .158)], .021), both=True)
    items = []
    for part, at, d, L in [(pa, (x, y, .615), (.72, -.10, .55), .062), (pa, (x, y, .565), (1, .25, .22), .056), (pa, (x, y, .612), (.40, .72, .45), .056)]:
        q, _ = surface_at(part, at, unit(d))
        items.append((q, unit(d)*L, .027))
    for u, v, L in [(.040, .058, .052), (.044, -.040, .046)]:
        q, nn = on(u, v)
        d = unit(nn+(.6, .35, .1))
        items.append((q+nn*.022, d*L, .023))
    m.add(both(spikes('cuff.L', items, A, (PINK, '#f4749a', None))))


def legs(m):
    A = 'leg.L'
    m.add(rod('thigh.L', [(.084, .010, .304), (.134, -.014, .250), (.166, -.022, .185)], [.092, .092, .074],
              Skin(GREEN, gradient(MID, axis=(0, 0, -1), lo=-.34, hi=-.16, alpha=.7)), A, 9, 4), both=True)
    X, Y = .177, -.004
    shin = lathe_part(A, Skin(GREEN, *limb_paint(None, .058)), [(.030, 0), (.036, .076), (.060, .085), (.120, .074), (.172, .078), (.200, 0)],
                      c=(X, Y), sy=1.10, segs=10, bone=A)
    m.add(shin, both=True)
    foot = lathe_part('foot.L', Skin('#97c04e'), [(0, 0), (.004, .082), (.036, .085), (.070, 0)], c=(X, Y-.022), sy=1.30, segs=10, bone=A)
    m.add(foot, both=True)
    for j in (-1, 0, 1):
        x = X+.054*j
        m.add(rod(f'toe{j}.L', [(x, -.070+.010*abs(j), .036), (x+j*.008, -.118+.014*abs(j), .030), (x+j*.014, -.160+.024*abs(j), .012)],
                  [.031, .033, .007], Skin('#abcf57', root(DARK, end=.16)), A, 6, 3), both=True)
    knee = [(-.032, -.052), (.032, -.052), (.054, -.012), (.046, .034), (.018, .052), (-.018, .052), (-.046, .034), (-.054, -.012)]
    im = plate_img(knee, '#abcf57', INK, w=.0055, light='#c3dc78', dark='#83ab43', size=56)
    m.add(both(slab('knee.L', knee, flat((X-.006, -.097, .176), (.10, -1, .10), bow=5.), .026, im, A, inset=.66, dome=.15, cap=True)))



# ---------- 尾巴 ----------
TAIL = [(0, .062, .268), (.066, .214, .182), (.202, .336, .146), (.356, .408, .178), (.474, .432, .296)]


def tail(m):
    m.bone('tail1', 'body', TAIL[0], TAIL[2])
    Q = catmull(np.array(TAIL), 60)
    def under(ctx, col):
        P = ctx.pos
        i = np.argmin(np.linalg.norm(P[:, None]-Q[None], axis=2), 1)
        d = P[:, 2]-Q[i, 2]+.014
        t = aa_mask(d, .003)[:, None]; k = aa_mask(np.abs(d)-.0035, .002)[:, None]
        return (col*(1-t)+rgb('#e9e2b4')*t)*(1-k)+rgb(LINE)*k
    p = m.add(_wrap_part('tail', *_tube_mesh(TAIL, [.080, .098, .096, .070, .003], segs=9, samples=10, round_cap=0),
                         Skin(GREEN, under, warm('#e9e2b4', '#e9e2b4', '#ffe9a0', nz=-.3), ring_layer(LINE, [(.26, .272), (.44, .452), (.62, .632), (.80, .812)])), bone='tail1'))
    items = []
    for t, L in [(17, .058), (28, .062), (39, .056), (49, .044)]:
        q, _ = surface_at(p, Q[t], (0, 0, 1))
        items.append((q, np.array((.10, .16, 1.))*L, .025-.0001*t))
    m.add(spikes('thorn', items, 'tail1', ('#6f963f', PINK, None), split=.42))


def build():
    m = Mon('cactusking', gait='biped', arms_wide=True, attack_style='swipe',
            heaviness=1.38, energy=.86, tail_wag=.56, habit='look')
    m.bone('body', None, (0, 0, .216), (0, -.035, .574))
    m.bone('head', 'body', (0, -.060, .560), (0, -.10, .78))
    m.bone('arm.L', 'body', (.205, -.024, .575), (.296, -.105, .205), both=True)
    m.bone('leg.L', None, (.110, 0, .275), (.166, -.009, 0), both=True)
    head_part(m)                                            # 头排第一：眼睛和嘴的透明边是照第一块皮的颜色垫的
    torso(m)
    coronet(m)
    shell(m)
    arms(m)
    legs(m)
    tail(m)

    def balance(cw):
        from kit.motion import _punch
        if cw.name == 'attack':
            _punch(cw)
        if cw.name in ('hit', 'attack', 'happy'):
            for f in range(1, cw.span+2):
                t = (f-1)/cw.span
                if cw.name == 'hit':
                    lift = np.interp(t, [0, .08, .2, .6, 1], [0, 14, 21, 10, 0])
                else:
                    lift = 6*np.sin(np.pi*t)
                cw.set(f, 'tail1', rot=[((1, 0, 0), np.radians(lift)), ((0, 0, 1), .104*np.sin(2*np.pi*t))])
    return clip_tweak(clip_tweak(m, balance), steps)
