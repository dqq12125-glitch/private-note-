# 仙人掌仔 / 仙人掌王 / 峡谷蚁 / 蚁城堡 / 雷鼓兽 共用的几样东西
#   story_eye     照原画画的眼睛：眼珠很大，贴着内侧和上沿，白的只在外侧和下面露一弯
#   shell_leaf    两面都有的薄片（花瓣、叶片、毛绺）：一张网格做正面、一张做背面，边缘共用，不会裂开
#   petal_img / leaf_img / tuft_img   薄片上的小图：深色边、中脉、根部的暗处
#   blade_part    把 shell_leaf 包成零件
#   claw          弯弯的小尖爪
from kit import *
from kit.face import VectorCanvas
from kit.base import catmull, frames, F32


def story_eye(side=1, iris='#7a5230', hi='#a97c4a', pupil='#33201a', rim='#33201a', inner=.16, up=.10,
              r=(.60, .70), eye=(.80, .87), cut=None, slope=.3, lid=.15, rim_w=.085, light=(-.24, .34), size=128, aa=4,
              big=(.20, .24), white='#ffffff'):
    cv = VectorCanvas(size, size, aa=aa)
    s = 1. if side >= 0 else -1.
    base = cv.sd_ellipse(0, 0, *eye)
    sh = base if cut is None else cv.sub(base, -cv.sd_halfplane(0, cut, -s*slope, 1.), k=.03)
    cv.fill(sh, white)
    cv.push_clip(sh)
    cv.fill(cv.sub(base, cv.sd_ellipse(0, -.14, eye[0]*1.02, eye[1]), k=.01), '#cfd0cf', alpha=.75)
    ix, iy = -s*inner, up
    ball = cv.sd_ellipse(ix, iy, *r)
    cv.fill(ball, pupil)
    cv.push_clip(ball)
    cv.fill(cv.sd_ellipse(ix, iy-r[1]*.10, r[0]*.90, r[1]*.86), iris)
    cv.fill(cv.sd_ellipse(ix, iy-r[1]*.58, r[0]*.66, r[1]*.32), hi, soft=.05)
    cv.fill(cv.sd_ellipse(ix, iy+r[1]*.16, r[0]*.62, r[1]*.60), pupil, soft=.03)
    cv.pop_clip()
    cv.stroke(ball, pupil, width=.05)
    sx = -1. if light[0] < 0 else 1.
    cv.fill(cv.sd_ellipse(ix+light[0]*r[0]*1.5, iy+light[1]*r[1]*1.4, *big), '#ffffff')
    cv.fill(cv.sd_ellipse(ix-sx*r[0]*.42, iy-r[1]*.36, big[0]*.40, big[1]*.36), '#ffffff', alpha=.9)
    cv.pop_clip()
    cv.stroke(sh, rim, width=rim_w)
    if cut is not None:
        y = lambda x: cut+s*slope*x
        cv.stroke_curve([(-.92, y(-.92)), (0, y(0)), (.92, y(.92))], rim, w0=lid, w1=lid, taper=.2, samples=16)
    else:
        cv.stroke_curve([(np.cos(a)*eye[0], np.sin(a)*eye[1]) for a in np.linspace(.35, np.pi-.35, 9)], rim,
                        w0=rim_w*1.7, taper=.5, samples=24)
    return cv.render()


def shell_leaf(path, nrm, width, thick, cup=0., crease=0., nv=4, prof=None):
    """薄片：path 中线（根 → 尖），nrm 每个中线点的正面朝向（一个或一串），width 半宽，thick 半厚；
    cup 两边往正面翘多少（对半宽的比例），crease 中间压下去一道。返回 V, F, UV（u 顺长度，v 横着 0..1）"""
    C = np.asarray(path, float)
    n = len(C)
    W = np.asarray(width, float); H = np.broadcast_to(np.asarray(thick, float), (n,))
    T = np.gradient(C, axis=0); T = T/np.linalg.norm(T, axis=1)[:, None]
    N = np.broadcast_to(np.asarray(nrm, float), (n, 3))
    N = N-T*np.sum(N*T, 1)[:, None]; N = N/np.linalg.norm(N, axis=1)[:, None]
    B = np.cross(T, N)
    t = np.linspace(-1, 1, nv+1)
    q = np.sqrt(np.maximum(0, 1-np.abs(t)**2.6))
    V, UV, top, bot = [], [], {}, {}
    def put(i, j, s):
        o = C[i]+B[i]*t[j]*W[i]+N[i]*(cup*W[i]*t[j]**2-crease*W[i]*np.exp(-(t[j]/.3)**2)+s*q[j]*H[i])
        V.append(o); UV.append((i/(n-1), .5+.5*t[j]))
        return len(V)-1
    for i in range(n):
        tip = W[i] < 1e-5
        for j in range(nv+1):
            if tip:
                k = top.get((i, 0)) if j else put(i, nv//2, 0)
                top[i, j] = bot[i, j] = k
            elif j in (0, nv):
                top[i, j] = bot[i, j] = put(i, j, 0)
            else:
                top[i, j] = put(i, j, 1); bot[i, j] = put(i, j, -1)
    F = []
    def quad(a, b, c, d):
        f = [x for k, x in enumerate((a, b, c, d)) if x not in (a, b, c, d)[:k]]
        for z in range(1, len(f)-1):
            F.append((f[0], f[z], f[z+1]))
    for i in range(n-1):
        for j in range(nv):
            quad(top[i, j], top[i, j+1], top[i+1, j+1], top[i+1, j])
            quad(bot[i, j], bot[i+1, j], bot[i+1, j+1], bot[i, j+1])
    # 根部封口
    for j in range(nv):
        quad(top[0, j+1], top[0, j], bot[0, j], bot[0, j+1])
        quad(top[n-1, j], top[n-1, j+1], bot[n-1, j+1], bot[n-1, j])       # 尖上没收拢的也封住
    V = np.array(V); F = np.array(F)
    # 朝向统一：体积为负就整片翻过来
    a, b, c = V[F].transpose(1, 0, 2)
    if np.sum(np.cross(a, b)*c) < 0:
        F = F[:, ::-1]
    return V, F, np.array(UV)


def smooth_n(V, F):
    n = np.zeros_like(V)
    a, b, c = V[F].transpose(1, 0, 2)
    f = np.cross(b-a, c-a)
    for k in range(3):
        np.add.at(n, F[:, k], f)
    return n/np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]


def fix_n(V, F, N):
    """借来的法线要是和某片三角形的朝向相反，就往那片的真法线上掰一点，直到没有一片是反的"""
    N = N.copy()
    a, b, c = V[F].transpose(1, 0, 2)
    f = np.cross(b-a, c-a); f /= np.maximum(np.linalg.norm(f, axis=1), 1e-12)[:, None]
    for _ in range(60):
        bad = (N[F].sum(1)*f).sum(1) < .06
        if not bad.any():
            break
        for k in range(3):
            np.add.at(N, F[bad, k], f[bad]*.12)
        N = unit(N)
    return N


def blade_part(name, path, nrm, width, thick, img, bone, w=None, line=1., dense=1., mass=None, **kw):
    """mass = (函数(V) → 整团毛的法线, 占几成)：一绺绺毛照着整团毛的法线受光，看起来是一大团，不是一片片花瓣"""
    V, F, UV = shell_leaf(path, nrm, width, thick, **kw)
    N = smooth_n(V, F)
    if mass:
        N = fix_n(V, F, unit(N*(1-mass[1])+mass[0](V)*mass[1]))
    p = Part(name, V, F, skin=None, bone=bone, w=w(V) if callable(w) else w, n=N, uv=UV.astype(F32),
             img=img, line=line, dense=dense)
    p.img_uv = np.stack([UV[:, 1], UV[:, 0]], 1)
    return p


def petal_img(base, dark, light, ink, size=64, crease=(.16, .62), edge=.10, tip_ink=.05, aa=4, veins=(), mid=.10):
    """花瓣 / 叶片小图：横向是 v，纵向是 u（根在下）。两边和尖一圈墨线、往里一圈暗色、左上一抹亮、中间一道折痕"""
    cv = VectorCanvas(size, size, aa=aa)
    x, u = cv.x, (cv.y+1)/2
    cv.fill(x*0-1, base)
    ax = np.abs(x)
    cv.fill(.66-ax+.10*u, dark, soft=.05)
    cv.fill(u-.24-.12*np.cos(x*2.2), dark, soft=.07)
    if light:
        cv.fill(cv.sd_ellipse(-.42, .30, .12, .34, rot=-14), light, alpha=.85, soft=.06)
    for u0, x1, u1 in veins:
        for sg in (-1, 1):
            cv.stroke_curve([(0, u0*2-1), (sg*x1*.6, (u0+u1)*.98-1), (sg*x1, u1*2-1)], ink, w0=mid*.8, taper=.8, samples=16)
    if crease[1] > crease[0]:
        cv.stroke_curve([(0, crease[0]*2-1), (.05, crease[0]+crease[1]-1), (0, crease[1]*2-1)], ink, w0=mid, taper=.8, samples=20)
    if edge:
        cv.fill(1-edge-ax, ink, soft=.02)
        cv.fill(1-tip_ink-u, ink, soft=.015)
    return cv.render()


def claw(a, b, r, bend=(0, 0, 0), segs=6, samples=4, tip=.12):
    """弯弯的小尖爪 / 小刺：从 a 到 b，根部半径 r"""
    from kit.parts import _tube_mesh
    a, b = np.asarray(a, float), np.asarray(b, float)
    m = (a+b)/2+np.asarray(bend, float)
    return _tube_mesh([a, m, b], [r, r*.72, r*tip], segs=segs, samples=samples, round_cap=0)


def wrap_patch(col, prim, y0, pts, k=.21, soft=.003, edge=None, edge_w=.005, z=(None, None)):
    """绕着竖轴一圈的色块：pts = [(离正前方多少度, 高), …] 只写一边，正面和侧面是同一条边，不会到侧面断成锯齿"""
    from kit.paint import _sd_poly2d, aa_mask
    Q = np.array([(np.radians(a)*k, h) for a, h in smooth_poly(pts+[(-a, h) for a, h in reversed(pts) if a > 1e-6])], float)

    def layer(ctx, cur):
        P = ctx.pos.astype(F32)
        t = (np.arctan2(P[:, 0], -(P[:, 1]-y0))*k).astype(F32)
        sd = _sd_poly2d(t, P[:, 2], Q)
        ok = np.isin(ctx.prim, np.atleast_1d(prim)).astype(F32)
        if edge is not None:
            cur = mix(cur, edge, (aa_mask(sd-edge_w, soft)*ok)[:, None])
        return mix(cur, col, (aa_mask(sd, soft)*ok)[:, None])
    return layer


def warm(col, lit, hot, nz=-.44, soft=.27, zones=()):
    """浅色的地方朝下，游戏的冷光会照得发灰：垫一层更暖的 hot，看起来就是原画的米色暗面。
    zones = [函数(P) → 有向距离]：照得到光、但原画也画成暗面的地方（脖子前面那一圈），用 lit"""
    from kit.paint import aa_mask
    c0 = rgb(col)

    def layer(ctx, cur):
        near = np.clip(1-np.abs(cur-c0).sum(1)/.12, 0, 1)
        h = np.clip((nz+soft-ctx.nrm[:, 2])/(2*soft), 0, 1)
        h = h*h*(3-2*h)
        t = np.zeros(len(h))
        for z in zones:
            t = np.maximum(t, aa_mask(z(ctx.pos), .004))
        out = mix(cur, lit, (t*near)[:, None])
        return mix(out, hot, (h*near)[:, None])
    return layer


def cyl(cx, cy, R, sy=1., tilt=0.):
    """贴着竖圆筒的坐标：u = 横着的弧长（0 是正前方，正的往怪兽左边），v = 高；返回 (点, 朝外的法线)"""
    def f(u, v):
        r = R(v) if callable(R) else R
        a = u/r
        p = np.array([cx+r*np.sin(a), cy-sy*r*np.cos(a)+tilt*v, v])
        return p, unit((np.sin(a)*sy, -np.cos(a), 0.))
    return f


def flat(at, n, up=(0, 0, 1), bow=0.):
    """贴着一块平面的坐标：n 朝外，up 是 v 的方向；bow 两边往后弯多少"""
    n = unit(np.asarray(n, float))
    y = np.asarray(up, float); y = unit(y-n*(y@n))
    x = np.cross(y, n)
    at = np.asarray(at, float)
    return lambda u, v: (at+x*u+y*v-n*bow*u*u, unit(n+x*2*bow*u))


def plate_img(poly, base, ink, w=.006, light=None, dark=None, more=None, size=72, pad=.004):
    """甲片的小图：照剪影填底色，边上一圈墨线，左上一道亮边、右下一道暗边；more(cv, 坐标换算) 再往上画"""
    P = np.asarray(poly, float)
    lo, hi = P.min(0)-pad, P.max(0)+pad
    span = hi-lo
    k = 2/span.max()
    cv = VectorCanvas(int(np.clip(size*span[0]/span.max(), 24, size)), int(np.clip(size*span[1]/span.max(), 24, size)), aa=4)
    # 画布的短边不到 ±1：自己按像素重算坐标
    X = lo[0]+(cv.x+1)/2*span[0]; Y = lo[1]+(cv.y+1)/2*span[1]
    from kit.paint import _sd_poly2d
    sd = _sd_poly2d(X.ravel().astype(F32), Y.ravel().astype(F32), P).reshape(X.shape)
    cv.px = F32(span.max()/max(cv.sw, cv.sh))
    cv.fill(sd*0-1, base)
    c = P.mean(0)
    if dark:
        cv.fill(np.maximum(-(sd+w*2.8), (Y-c[1])-(X-c[0])*.6), dark, soft=w*.7)
    if light:
        cv.fill(np.maximum(-(sd+w*2.2), (X-c[0])*.8-(Y-c[1])+span[1]*.12), light, soft=w*.6)
    if more:
        more(cv, X, Y, sd)
    cv.fill(-(sd+w), ink, soft=w*.3)
    return cv.render(), lo, span


def slab(name, poly, base, h, img, bone, inset=.74, dome=.12, sink=.012, dense=1., line=1., w=None, back=.62, cap=False):
    """一块厚甲片：poly = 剪影（逆时针的 (u, v)），base(u, v) → (点, 法线)，h 多厚。侧壁 + 倒角 + 微微鼓起的面。
    法线是自己给的（圆滑，描边不会在棱上裂开），棱靠贴图上那圈墨线"""
    im, lo, span = img
    P = np.asarray(poly, float); n = len(P); c = P.mean(0)
    Q = c+(P-c)*inset
    out = unit(P-c)
    rows = [(P, -sink, c+(P-c)*back, 1., .25), (P, h*.55, P, .85, .75), (Q, h, Q, .22, 1.)]
    V, T, N = [], [], []
    for pts, d, uv, ko, kn in rows:
        for q, t, o in zip(pts, uv, out):
            p, nn = base(*q)
            e = 1e-3
            side = (base(*(q+o*e))[0]-p)/e
            V.append(p+nn*d); T.append((t-lo)/span); N.append(unit(side)*ko+nn*kn)
    p, nn = base(*c)
    V.append(p+nn*(h*(1+dome))); T.append((c-lo)/span); N.append(nn)
    F = []
    for r in range(2):
        for j in range(n):
            a, b = r*n+j, r*n+(j+1) % n
            F.append([a, b, b+n]); F.append([a, b+n, a+n])
    if cap:                                                          # 从背后看得到里面的，补一块底（自己的点，法线朝里）
        for q, t in zip(rows[0][0], c+(P-c)*.82):
            p, nn = base(*q)
            V.append(p-nn*sink); T.append((t-lo)/span); N.append(-nn)
        F += [[3*n+1, 3*n+1+j+1, 3*n+1+j] for j in range(1, n-1)]
    F += [[2*n+j, 2*n+(j+1) % n, 3*n] for j in range(n)]
    V = np.array(V)
    a, b, q = V[F[-1]]
    if np.cross(b-a, q-a)@nn < 0:                                    # 面朝外：看中间那块的朝向对不对
        F = [f[::-1] for f in F]
    return Part(name, V, F, skin=None, bone=bone, w=w, n=unit(np.array(N)), uv=np.array(T, F32), img=im,
                img_uv=np.clip(np.array(T, float), 0, 1), dense=dense, line=line)


def spikes(name, items, bone, cols, segs=5, dense=1., split=.42, line=1., side=None):
    """一把尖刺合成一个零件：items = [(根, 方向×长度, 半径[, 骨头]), …]。根部一圈 + 尖，每面平的；
    cols = (根部的颜色, 尖上的颜色, 交界的墨线或 None)"""
    V, F, T, W, N = [], [], [], {}, []
    total = len(items)*(segs+1)
    for it in items:
        o, d, r = np.asarray(it[0], float), np.asarray(it[1], float), it[2]
        b = it[3] if len(it) > 3 else bone
        L = np.linalg.norm(d); n = d/L
        x = unit(np.cross(n, (0, 0, 1.) if abs(n[2]) < .9 else (1., 0, 0))); y = np.cross(n, x)
        k = len(V)
        for j in range(segs):
            a = 2*np.pi*(j+.25)/segs
            V.append(o-n*min(L*.34, .022)+(x*np.cos(a)+y*np.sin(a))*r*1.22); T.append((0., j/segs))
            N.append(unit((x*np.cos(a)+y*np.sin(a))*L+n*r))
        V.append(o+d); T.append((1., .5)); N.append(n)
        for j in range(segs):
            F.append([k+j, k+(j+1) % segs, k+segs])
        # 底是敞着的：埋在身子里，看不见，也就不会有一片朝里的底面
        W.setdefault(b, np.zeros(total))[k:k+segs+1] = 1
    img = np.zeros((48, 8, 4), np.uint8); img[..., 3] = 255
    u = 1-(np.arange(48)+.5)/48
    c0, c1 = rgb(cols[0]), rgb(cols[1])
    t = np.clip((u-split)/.03, 0, 1)[:, None]
    c = c0*(1-t)+c1*t
    if len(cols) > 2 and cols[2]:
        k = np.clip(1.4-np.abs(u-split)/.022, 0, 1)[:, None]
        c = c*(1-k)+rgb(cols[2])*k
    img[..., :3] = np.round(c*255)[:, None, :]
    if side:                                                              # 一侧亮、一侧暗
        s0, s1 = rgb(side[0]), rgb(side[1])
        img[:, :3, :3] = np.round(s0*255); img[:, 3:5, :3] = np.round((s0+s1)/2*255); img[:, 5:, :3] = np.round(s1*255)
    T = np.array(T, float)
    p = Part(name, np.array(V), F, skin=None, bone=bone, w=W if len(W) > 1 else None, uv=T.astype(F32), img=img,
             n=np.array(N), img_uv=np.stack([.2+.6*T[:, 1], T[:, 0]*.97+.015], 1), dense=dense, line=line)
    if len(W) == 1:
        p.bone = next(iter(W))
    return p


def lift(m, names, d, side=None):
    """眼睛、嘴的贴片整片往外抬一点，不让鼓起来的鼻梁、嘴唇从里面戳出来"""
    for p in m.parts:
        if p.name.split('.')[0] in names and p.img is not None:
            n = unit(np.asarray(p.n, float))
            if side is None:
                p.v = p.v+n*d
            else:                                          # 转到脸侧面的地方只抬 side 那么多，从斜后方才看不到贴片的反面
                t = np.clip((-n[:, 1]-.72)/.18, 0, 1)
                p.v = p.v+n*(side+(d-side)*t)[:, None]


def share(parts, name=None, sharp=None):
    """几片用同一张小图的零件合成一块（贴图只画一份）"""
    q = pair_parts(parts, name)
    if all(p.n is None for p in parts):
        q.n = None                                            # 没带法线的（甲片、刺）让导出时按棱角算
    q.sharp = parts[0].sharp if sharp is None else sharp
    return q




def wedges(col, items, soft=.003, prim=None, alpha=1.):
    """尖尖的条纹：items = [[(x, y, z, 半宽), …], …]，沿折线量三维距离，半宽跟着变，最后收成尖。左右都要就自己写两份"""
    from kit.paint import aa_mask
    lines = []
    for it in items:
        q = catmull(np.asarray(it, float), max(6*len(it), 10))
        lines.append((q[:, :3], np.maximum(q[:, 3], 0)))

    def layer(ctx, cur):
        P = ctx.pos.astype(np.float64)
        t = np.zeros(len(P))
        for q, w in lines:
            a, d = q[:-1], q[1:]-q[:-1]
            L = np.maximum((d**2).sum(1), 1e-12)
            for k in range(len(a)):
                s = np.clip(((P-a[k])@d[k])/L[k], 0, 1)
                e = np.linalg.norm(P-a[k]-d[k]*s[:, None], axis=1)-(w[k]+(w[k+1]-w[k])*s)
                t = np.maximum(t, aa_mask(e, soft))
        if prim is not None:
            t = t*np.isin(ctx.prim, np.atleast_1d(prim))
        return mix(cur, col, (t*alpha)[:, None])
    return layer


def on_ell(C, R, pts):
    """椭球皮上的点：pts = [(离正前方多少度, 高, 半宽), …] → [(x, y, z, 半宽), …]，给 wedges 用"""
    out = []
    for a, z, w in pts:
        k = np.sqrt(max(1-((z-C[2])/R[2])**2, .0004)); a = np.radians(a)
        out.append((C[0]+R[0]*k*np.sin(a), C[1]-R[1]*k*np.cos(a), z, w))
    return out


def gasket(items, col, ink, w=.016, line=.004):
    """关节外面那一圈深色的垫圈：画在被插进去的那块皮上。items = [(圆心, 三个半径), …]（插进来的那只手 / 腿的椭球），
    或者 [(起点, 终点, 半径), …]（一截圆管）；w=0 就只画一条墨线"""
    from kit.paint import aa_mask

    def layer(ctx, cur):
        P = ctx.pos.astype(np.float64)
        for it in items:
            if len(it) == 3:
                a, b = np.asarray(it[0], float), np.asarray(it[1], float)
                s = np.clip((P-a)@(b-a)/((b-a)@(b-a)), 0, 1)
                d = np.linalg.norm(P-a-(b-a)*s[:, None], axis=1)-it[2]
            else:
                r = np.asarray(it[1], float)
                q = (P-np.asarray(it[0], float))/r
                n = np.linalg.norm(q, axis=1)
                g = np.linalg.norm(q/r, axis=1)/np.maximum(n, 1e-6)      # 椭球隐函数的一阶距离
                d = (n-1)/np.maximum(g, 1e-6)
            back = cur                                                    # 圈里面还是原来的皮色：手脚抬开时不露出一大块深色
            cur = mix(cur, ink, aa_mask(d-w-line, .003)[:, None])
            if w: cur = mix(cur, col, aa_mask(d-w, .003)[:, None])
            cur = mix(cur, back, aa_mask(d+.012, .003)[:, None])
        return cur
    return layer


def plates_tube(name, axis, rings, segs, skin, bone, flat_under=1., w=None):
    """一节套一节的背甲：axis = 中线 [(y, z), …]，rings = [(沿中线 0..1, 半宽, 半厚), …]，截面是椭圆，朝背的一边是 +N。
    截面从正上方开始绕一圈；朝肚子的一边可以压扁"""
    Q = catmull(np.array([(0, y, z) for y, z in axis], float), 80)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]); s /= s[-1]
    T = np.gradient(Q, axis=0); T = unit(T)
    V, F, U = [], [], []
    at = lambda A, t: np.array([np.interp(t, s, A[:, k]) for k in range(3)])
    prev = None
    for i, (t, a, b) in enumerate(rings):
        c, d = at(Q, t), unit(at(T, t))
        n = np.array((0, -d[2], d[1]))
        if n[2] < 0 and abs(n[2]) > abs(n[1]): n = -n
        if n[1] < -.2: n = -n
        tip = a < 1e-6
        row = []
        for j in range(1 if tip else segs):
            g = 2*np.pi*(j+.5)/segs
            h = np.cos(g)*b*(1 if np.cos(g) > 0 else flat_under)
            V.append(c if tip else c+np.array((1., 0, 0))*np.sin(g)*a+n*h); U.append((t, j/segs)); row.append(len(V)-1)
        row = row*segs if tip else row
        if prev is None:
            V.append(c); U.append((t, .5)); k = len(V)-1
            F += [[k, row[(j+1) % segs], row[j]] for j in range(segs)]
        else:
            for j in range(segs):
                q = (j+1) % segs
                F.append([prev[j], prev[q], row[q], row[j]] if row[j] != row[q] else [prev[j], prev[q], row[j]])
        prev = row
    if len(set(prev)) > 1:
        V.append(at(Q, rings[-1][0])); U.append((1., .5)); k = len(V)-1
        F += [[k, prev[j], prev[(j+1) % segs]] for j in range(segs)]
    V = np.array(V)
    tri = [f[:3] for f in F]+[[f[0], f[2], f[3]] for f in F if len(f) == 4]
    a, b, c = V[np.array(tri)].transpose(1, 0, 2)
    if np.sum(np.cross(a, b)*c) < 0:
        F = [f[::-1] for f in F]
    p = Part(name, V, F, skin=skin, bone=bone, w=w, uv=np.array(U, F32))

    def param(P):
        """皮上一点落在中线的哪一段"""
        d = np.hypot(P[:, None, 1]-Q[None, :, 1], P[:, None, 2]-Q[None, :, 2])
        return s[np.argmin(d, 1)]
    return p, param


def ringed(name, path, r, bone, col, ink, rings=(), ends=None, segs=8, samples=8, n=96, dense=1.6):
    """一根管子，颜色只顺着长度变：底色 + 几道清清楚楚的细环（kit 的 strip_decal 只在顶点上取色，细环会糊掉）"""
    from kit.parts import _tube_mesh, _wrap_part
    p = _wrap_part(name, *_tube_mesh(path, r, segs=segs, samples=samples, round_cap=0), None, bone=bone)
    u = (np.arange(n)+.5)/n
    c = np.repeat(rgb(col)[None], n, 0)
    if ends is not None:                                                  # 往尖上慢慢变的颜色
        t = np.clip((u-.35)/.65, 0, 1)[:, None]
        c = c*(1-t)+rgb(ends)*t
    for a, b in rings:
        t = np.clip(((b-a)/2-np.abs(u-(a+b)/2))*n+.5, 0, 1)[:, None]
        c = c*(1-t)+rgb(ink)*t
    img = np.zeros((6, n, 4), np.uint8); img[..., 3] = 255
    img[..., :3] = np.round(c*255)[None]
    p.img = img
    uv = np.asarray(p.uv, float)
    p.img_uv = np.stack([np.clip(uv[:, 0], 0, 1)*(n-1)/n+.5/n, .25+.5*np.abs(2*(uv[:, 1] % 1.)-1)], 1)
    p.dense = dense
    return p
