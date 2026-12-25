# 海盗猫。头连耳占全高一半多，眼罩包到鬓角，嘴鼻往前探出一小截。
# 船长沿用这里的头、眼、领巾和尾巴；熊猫只借领巾。
from kit import *
from kit.face import VectorCanvas
from kit.paint import _sd_poly2d
from mons._swim44 import X, Y, Z, P, clips, _settle

FUR, PALE, INK = '#4d606c', '#cdd7dd', '#401d1a'
RED, DARK, LIGHT = '#c83e38', '#8f2a2c', '#ee5d4c'
D2 = np.pi/180


# ---------- 领巾：贴着脖子一圈一圈量出来的布带，不会悬空 ----------

def neck_ring(clay, c, th, z, lo, hi):
    """从脖子中线往外走，第一次走出身子的地方就是脖子的皮；lo、hi 管住半径，免得跑到下巴外面去"""
    d = np.stack([np.sin(th), -np.cos(th), np.zeros_like(th)], 1)
    o = np.stack([np.full_like(z, c[0]), np.full_like(z, c[1]), z], 1)
    t = np.linspace(.03, .32, 88)
    f = np.stack([clay.eval((o+d*q).astype(np.float32)) for q in t], 1)
    out = f > 0
    r = np.where(out.any(1), t[out.argmax(1)], .32)
    return np.clip(r, lo, hi), d, o


def bandana(m, body, c, z, tilt, half, lim, colors=(RED, DARK, LIGHT), fat=.017, segs=22, knot=1., tails=None, drop=0., line=INK, round_to=4.):
    """c 脖子中心 (x, y)，z 正面和背面的平均高，tilt 背面比正面高多少的一半，half 半宽；drop 背后往下兜的尖角"""
    red, dark, light = colors
    clay = body._clay
    a = np.arange(segs)*2*np.pi/segs
    T = np.array([-1.0, -.86, -.4, .15, .62, .92, 1.0])           # 下沿到上沿
    lift = np.array([-.012, .55*fat, fat, .9*fat, 1.05*fat, .6*fat, -.012])
    mid = z-tilt*np.cos(a)+.007*np.sin(3*a)
    low = drop*np.maximum(0, -np.cos(a))**6
    rows = []
    base = []
    for t, l in zip(T, lift):
        zz = mid+half*t-low*(1-t)/2
        r, d, o = neck_ring(clay, c, a, zz, *lim)
        r = (np.roll(r, 1)+2*r+np.roll(r, -1))/4
        base.append((r, zz))
    rm = np.array([b[0] for b in base])
    lip = rm.copy()
    rm = .5*rm+.5*rm.mean(0)
    rm[0], rm[-1] = np.minimum(rm[0], lip[0]), np.minimum(rm[-1], lip[-1])     # 上下两条边一定埋进皮里
    for k, l in enumerate(lift):
        rows.append(np.stack([c[0]+(rm[k]+l)*np.sin(a), c[1]-(rm[k]+l)*np.cos(a), base[k][1]], 1))
    V = np.concatenate(rows)
    n, R = segs, len(T)
    F = [[k*n+j, k*n+(j+1) % n, ((k+1) % R)*n+(j+1) % n, ((k+1) % R)*n+j] for k in range(R) for j in range(n)]
    uv = np.stack([np.repeat((T+1)/2, n), np.tile(a/(2*np.pi), R)], 1)
    def fold(ctx, col):
        x, y, h = ctx.pos.T
        g = np.arctan2(x-c[0], c[1]-y)
        t = (h-(z-tilt*np.cos(g)+.007*np.sin(3*g)))/half          # -1 下沿、1 上沿
        far = np.abs(g)/np.pi
        one = np.abs(t-.30+.55*far)-.09*np.clip(1.25-far*1.5, 0, 1)
        two = np.abs(t+.42+.22*far-.5*far**2)-.07*np.clip(far*2.2-.1, 0, 1)*np.clip(1.6-far*1.5, 0, 1)
        col = mix(col, light, (.6*aa_mask(np.abs(t-.62+.3*far)-.10, .06))[:, None])
        col = mix(col, dark, aa_mask(np.minimum(one, two), .035)[:, None])
        return mix(col, dark, (.75*aa_mask(t+.80, .08))[:, None])
    def crease(ctx, col):
        # 领巾下沿在身上压出的一道深线，零碎的描边都落在这道线里
        x, y, h = ctx.pos.T
        g = np.arctan2(x-c[0], c[1]-y)
        at = z-tilt*np.cos(g)+.007*np.sin(3*g)-half-drop*np.maximum(0, -np.cos(g))**6
        near = (h < at+half) & (np.abs(g) < round_to) & (np.hypot(x-c[0], y-c[1]) < lim[1]+.02)
        return mix(col, line, aa_mask(np.where(near, at-.0065-h, 1), .002)[:, None])
    if line is not None:
        body.skin.layers.append(crease)
    ring = Part('scarf', V, F, skin=Skin(red, fold), uv=uv)
    wear(ring, body)
    m.add(ring)
    # 前面的结和两片巾角：结贴着领巾，巾角贴着胸口垂下来
    r0, _, _ = neck_ring(clay, c, np.zeros(1), np.array([z-tilt]), *lim)
    y0 = c[1]-float(r0[0])-fat
    k = knot
    zk = z-tilt-.006*k
    ball = Clay(k=.012*k)
    # 结是一团方方圆圆的布：上面宽一点、正中凹一道豁口，往下收；正面一长一短两道竖褶，只在最外沿压一圈暗缝
    ball.ell((0, y0-.004, zk+.004*k), (.036*k, .030*k, .036*k), bone='body')
    ball.ell((.021*k, y0-.006, zk+.012*k), (.024*k, .026*k, .028*k), both=True, bone='body')
    ball.ell((.016*k, y0-.004, zk-.018*k), (.022*k, .026*k, .024*k), both=True, bone='body')
    def knit(ctx, col):
        x, v, h = ctx.pos.T
        x = x/k
        h = (h-zk)/k
        side = np.abs(x)-.0375+.10*(h-.012)
        rim = np.maximum(side, np.maximum(-.0375-h, h-.0385))
        w1 = np.maximum(np.abs(x-.002-.10*(.030-h))-.0024*np.clip((h+.012)/.03, 0, 1), -.012-h)       # 从豁口往下的长褶
        w2 = np.maximum(np.abs(x+.015-.08*h)-.0017, np.maximum(h-.012, -.016-h))
        w3 = np.maximum(np.abs(x-.019+.08*h)-.0017, np.maximum(h-.006, -.020-h))
        col = mix(col, light, (.6*aa_mask(np.hypot((x+.019)*1.5, h-.017)-.011, .005))[:, None])
        return mix(col, dark, aa_mask(np.minimum(np.minimum(w1, np.minimum(w2, w3)), -rim*0+np.where(rim > -.0018, -.001, .02)), .0016)[:, None])
    kn = m.add(ball.build('knot', Skin(red, knit), tris=96, voxel=.0075, face=False))
    wear(kn, body)
    shape = tails or dict(len=.165, wide=.050, spread=.54, out=.055)
    L, W, sp = shape['len'], shape['wide'], shape['spread']
    root = np.array([.017*k, y0+.012, zk-.020*k])
    tip = root+np.array([L*np.sin(sp), 0, -L*np.cos(sp)])
    hit, nn = on_surface(body, tip+(0, .05, 0), (0, -1, 0))
    if hit is not None:
        tip[1] = min(float(hit[1])-shape.get('out', .02), root[1]+.03)
    flap = Puff([(-.011, 0), (.012, 0), (W*.95, L*.42), (W*.86, L*.70), (W*.10, L, 1), (-W*.72, L*.66), (-W*.62, L*.36)],
                at=tuple(root), dir=tuple(tip-root), face=(.22, -1, .05), thick=.034, rim=.008, bend=shape.get('bend', -12))
    p = flap.part('tie.L', Skin(red, flap.fill(light, [(W*.30, L*.30), (W*.74, L*.46), (W*.62, L*.70), (W*.2, L*.86), (W*.42, L*.55)], alpha=.62, sides='front'),
                  flap.edge(dark, .0045), flap.line(dark, [(.001, L*.06), (-W*.10, L*.32), (-W*.02, L*.60)], .0042, sides='front')),
                  bone='body', tris=104)
    m.add(p, both=True)
    for q in m.parts[-2:]:
        wear(q, body, rigid=True)
    return y0, zk


def wear(part, body, rigid=False):
    """布料的权重照底下最近的皮肤抄；rigid=True 整块用一个平均的权重（巾角、结）"""
    V, B = np.asarray(part.v, float), np.asarray(body.v, float)
    W = body.w
    out = {b: np.zeros(len(V)) for b in ('body', 'head')}
    for i, v in enumerate(V):
        d = np.sum((B-v)**2, 1)
        near = np.argpartition(d, 5)[:5]
        g = 1/(d[near]+1e-5)
        for b in out:
            if b in W:
                out[b][i] = (np.asarray(W[b])[near]*g).sum()/g.sum()
    s = out['body']+out['head']+1e-9
    h = out['head']/s
    if rigid or part.name == 'knot':
        h[:] = min(.12, h.mean())
    part.bone = None
    part.w = {'head': h, 'body': 1-h}


# ---------- 头 ----------

# 眼罩的边：横着是绕头的角度（正脸 0，耳朵下面 90），竖着是离头中心多高（头宽的比例）
MASK_KIT = [(-12, .052), (0, .043), (10, .055), (21, .088), (33, .106), (47, .104), (62, .094), (76, .084), (87, .080), (95, .079), (97, .074), (95, .058),
            (89, .030), (79, -.018), (67, -.057), (54, -.077), (41, -.083), (29, -.076), (18, -.060), (9, -.040), (0, -.030), (-12, -.046)]
SPAN = .245


def cat_head(c, y, z, s, adult):
    """头：圆脑壳 + 宽下颌 + 往前探的窄口鼻 + 两腮三根尖毛。返回眼罩和白下巴的上色层"""
    up = .024 if adult else 0.
    at = lambda x, v, h: (s*x, y+s*v, z+s*h)
    sc = lambda *r: tuple(q*s for q in r)
    c.ell(at(0, 0, .002), sc(.262, .231, .223), bone='head', name='head')
    c.ell(at(0, -.030, -.088), sc(.251, .205, .127), bone='head', name='chin', k=.05*s)
    c.ell(at(0, -.196, -.086+up*.6), sc(.128, .094, .076), bone='head', name='muzzle', k=.055*s)
    c.ell(at(0, -.268, -.073+up), sc(.040, .028, .026), bone='head', name='nose', k=.03*s)


    # 眼罩画成展开图上的一块；成猫后面多一条绕过后脑的带子
    pts = [(a*D2*SPAN, h+up) + tuple(q) for a, h, *q in MASK_KIT]
    poly = smooth_poly(pts)

    def mask(ctx, col):
        x, v, h = ((ctx.pos-np.array([0, y, z]))/s).T
        ang = np.arctan2(np.abs(x)/.255, -v/.229)
        u = ang*SPAN
        d = _sd_poly2d(u.astype(np.float32), h.astype(np.float32), poly)
        if adult:
            cen = np.interp(ang/D2, [80, 105, 140, 180], [.082, .078, .055, .042])
            strap = np.maximum(np.abs(h-cen)-.027, .34-u)
            d = np.minimum(d, strap)
        # 白下巴：侧面收成一个圆圆的边，下面一直包到喉咙
        dv, dh = np.maximum(v+.165, 0)/.092, np.abs(h+.112-up*.6)/.112
        w = ((dv**2.3+dh**2.3)**(1/2.3)-1)*.10
        w = np.maximum(w, h-.02-up)
        k = ctx.prim
        for f, q in [(w-.0052/s, INK), (w, PALE), (d-.0062/s, INK), (d, RED)]:
            col = mix(col, q, aa_mask(f*s, .0022)[:, None])
        # 眼罩上缘一道亮边、下缘一道暗影，像布叠起来
        inn = aa_mask(d*s+.004, .003)
        edge = _sd_poly2d(u.astype(np.float32), (h-.012).astype(np.float32), poly)
        return mix(col, DARK, (.42*inn*(1-aa_mask(edge*s+.001, .004))*(h < up+.02))[:, None])
    return mask


def cat_eye(side=1, adult=False, size=192):
    """竖椭圆的大眼：眼白在外侧露出来，深棕的瞳孔直着一条，下面半圈浅棕，左上一个大亮点"""
    cv = VectorCanvas(size, size, aa=4)
    s = 1. if side >= 0 else -1.
    r = .87
    base = cv.sd_ellipse(0, 0, r*.985, r)
    if adult:
        # 眼皮外面三分之二差不多是平的，靠鼻子那三分之一才压下来
        lid = [(s*1.15, .27), (s*.75, .37), (s*.3, .40), (-s*.1, .34), (-s*.42, .16), (-s*.78, -.10), (-s*1.1, -.33)]
        poly = lid+[(-s*1.2, -1.3), (s*1.2, -1.3)]
        base = np.maximum(base, cv.sd_polygon(poly))
    cv.fill(base, '#fffefc')
    cv.push_clip(base)
    # 眼白上面一条淡影
    cv.fill(cv.sd_ellipse(0, .95 if not adult else .62, 1.1, .30), '#c9c6cf', alpha=.75, soft=.03)
    ix, iy = -s*.13, -.02
    cv.fill(cv.sd_ellipse(ix, iy, .56, .80), '#351815')
    cv.fill(cv.sd_ellipse(ix, iy-.34, .455, .41), '#8c5a48', soft=.02)
    cv.fill(cv.sd_ellipse(ix, iy-.52, .33, .20), '#b98a76', soft=.04)
    cv.fill(cv.sd_ellipse(ix, iy-.02, .30, .46), '#351815', soft=.02)
    cv.fill(cv.sd_ellipse(ix-.17, iy+(.36 if not adult else .07), .205, .215 if not adult else .20), '#ffffff')
    cv.pop_clip()
    cv.stroke(base, INK, width=.115)
    if adult:
        cv.stroke_curve([(s*.90, .31), (s*.6, .39), (s*.25, .40), (-s*.1, .34), (-s*.42, .16), (-s*.74, -.07)], INK, w0=.19, w1=.15, taper=.2, samples=30)
    return cv.render()


def grin(ink, nose, size=1, fang=False):
    """小猫咧嘴笑：一弯干净的白牙，下面只有一道细缝；船长是闭着嘴露一颗尖牙"""
    lip = [(-.098, .010), (-.083, -.006), (-.058, -.017), (-.030, -.015), (0, .000), (.030, -.015), (.058, -.017), (.083, -.006), (.098, .010)]
    if fang:
        lip = [(-.090, .008), (-.074, -.006), (-.050, -.014), (-.024, -.010), (0, .006), (.026, -.010), (.052, -.013), (.078, .001), (.094, .020)]
    s = []
    if fang:
        s += [('fill', [(.040, -.011), (.051, -.032), (.061, -.050), (.070, -.030), (.077, -.004)], ink),
              ('fill', [(.049, -.012), (.055, -.028), (.061, -.039), (.066, -.026), (.069, -.008)], '#fffdf6')]
    else:
        jaw = [(.094, .002), (.084, -.040), (.052, -.078), (0, -.092), (-.052, -.078), (-.084, -.040), (-.094, .002)]
        inn = [(.081, -.012), (.073, -.040), (.045, -.068), (0, -.080), (-.045, -.068), (-.073, -.040), (-.081, -.012)]
        s += [('fill', lip[1:-1]+jaw, ink),
              ('fill', [(-.058, -.024), (-.030, -.022), (0, -.008), (.030, -.022), (.058, -.024)]+inn, '#ffffff'),
              ('line', [(-.066, -.040), (-.048, -.046), (-.036, -.040), (-.020, -.045)], .0040, ink), ('line', [(.026, -.046), (.044, -.044), (.062, -.034)], .0036, ink)]
    s += [('line', lip, .0085, ink), ('line', [(.090, .004), (.100, .012), (.108, .010)], .006, ink),
          ('line', [(0, .032), (0, .000)], .0065, ink, 0)]
    if not fang:
        s.append(('line', [(-.090, .004), (-.100, .012), (-.108, .010)], .006, ink))
    s += [('fill', [(-.036, .054), (-.020, .062), (.020, .062), (.036, .054), (.020, .034), (0, .025), (-.020, .034)], ink),
          ('fill', [(-.028, .052), (-.016, .056), (.016, .056), (.028, .052), (.015, .038), (0, .032), (-.015, .038)], nose),
          ('oval', (-.008, .052, .012, .0032), '#ffd9cd' if nose != '#363944' else '#707787')]
    return scaled(s, size)


def scaled(s, size):
    return [(k, tuple(v*size for v in p) if k == 'oval' else [(x*size, h*size) for x, h in p],
             *([rest[0]*size, *rest[1:]] if k == 'line' else rest)) for k, p, *rest in s]


def trim(p):
    """贴片上什么都没画的格子整格去掉：不会盖到旁边的眼角，也省面"""
    H, W = p.img.shape[:2]
    a = p.img[..., 3] > 8
    keep = []
    for f in p.f:
        u, v = np.asarray(p.img_uv)[list(f)].T
        x0, x1 = int(np.floor(u.min()*W)), int(np.ceil(u.max()*W))
        y0, y1 = int(np.floor((1-v.max())*H)), int(np.ceil((1-v.min())*H))
        if a[max(0, y0-1):y1+1, max(0, x0-1):x1+1].any():
            keep.append(f)
    use = sorted({i for f in keep for i in f})
    if p.w:
        p.w = {b: np.asarray(q)[use] for b, q in p.w.items()}
    at = {o: n for n, o in enumerate(use)}
    p.f = [[at[i] for i in f] for f in keep]
    for k in ('v', 'n', 'img_uv', 'uv', 'prim', 'glow'):
        q = getattr(p, k, None)
        if q is not None and np.ndim(q) > 0 and len(q) == len(p.v if k != 'v' else q):
            setattr(p, '_'+k, np.asarray(q)[use])
    for k in ('n', 'img_uv', 'uv', 'prim', 'glow', 'v'):
        if hasattr(p, '_'+k):
            setattr(p, k, getattr(p, '_'+k))
            delattr(p, '_'+k)
    return p


def cat_lips(m, body, at, ink, nose, size=1, fang=False, offset=.0034):
    """口鼻一张贴片，白牙不受光才白得过下巴"""
    m.add(trim(lit(face_draw(body, at, grin(ink, nose, size, fang), offset=offset, px=1500), .68)))


def seat(m, body, names, depth=.0035, reach=.012):
    """五官贴片底下的皮肤往里收一点点，头怎么动都不会从嘴里戳出来；贴片的透明外沿压进皮里"""
    B = np.asarray(body.v, float)
    for p in m.parts:
        if p.name not in names or p.img is None:
            continue
        if p.name != 'mouth':
            trim(p)
        v, n = np.asarray(p.v, float), np.asarray(p.n, float)
        H, W = p.img.shape[:2]
        count = {}
        for f in p.f:
            for a, b in zip(f, list(f[1:])+[f[0]]):
                count[min(a, b), max(a, b)] = count.get((min(a, b), max(a, b)), 0)+1
        rim = sorted({i for e, c in count.items() if c == 1 for i in e})
        uv = np.asarray(p.img_uv, float)[rim]
        px = p.img[np.clip(((1-uv[:, 1])*H).astype(int), 0, H-1), np.clip((uv[:, 0]*W).astype(int), 0, W-1), 3]
        q = v.copy()
        q[rim] -= n[rim]*np.where(px < 20, .0036 if p.name == 'mouth' else .0085, 0)[:, None]
        p.v = q
        d2 = ((B[:, None, :]-v[None])**2).sum(2)
        near = d2.argmin(1)
        d = np.sqrt(d2[np.arange(len(B)), near])
        t = 1-smoothstep(reach*.6, reach*1.6, d)
        body.v = B = B-np.asarray(body.n, float)*(depth*t)[:, None]


def cat_tuft(m, body, y, z, s, adult):                               # body.skin.mask = 脸上那层颜色，腮毛接着画
    """两腮的尖毛：手排的一排三个尖。根有两指宽，前后都贴着脸长出来，侧面看不到折缝"""
    clay = body._clay
    up = .030 if adult else 0.
    # 外缘（横、高、往后），尖和凹口一个隔一个
    edge = [(.238, .075, .012), (.260, .026, .034), (.290, -.018, .056), (.342, -.066, .104), (.292, -.080, .056), (.318, -.114, .092),
            (.268, -.120, .046), (.282, -.150, .072), (.236, -.168, .030), (.182, -.192, -.010), (.118, -.208, -.040)]
    if adult:                                                        # 成猫的腮毛从眼罩带子底下才开始，不压住带子
        edge[:2] = [(.236, .018, .012), (.262, .000, .034)]
    fat = [.02, .050, .072, .074, .068, .066, .058, .056, .048, .042, .03]   # 根往前铺多宽；往后只铺一半，尖要盖过后面的根
    rows = []
    for (x, h, v), f in zip(edge, fat):
        h += up
        tip = np.array([x, v, h])
        def skin_at(dv, dh=0.):
            q = np.array([[s*.10, y+s*(v*.3+dv), z+s*(h*.92+dh)]])
            d = unit(np.array([[1., (v*.3+dv)*1.2, h*.35]]))
            pos, _ = on_surface(clay, tuple(q[0]), tuple(d[0]))
            return np.asarray(pos, float)
        f0, b0 = skin_at(-f), skin_at(f*.5)
        e = np.array([s*tip[0], y+s*tip[1], z+s*tip[2]])
        if e[0] < max(f0[0], b0[0])+.002*s:                             # 两头收进脸里
            e = (f0+b0)/2-np.array([.004*s, 0, 0])
        inn = np.array([-.008*s, 0, 0])
        mid = lambda r, t: r*(1-t)+e*t
        rows.append([f0+inn, mid(f0, .42)+(0, -.004*s, 0), e, mid(b0, .42)+(0, .004*s, 0), b0+inn])
    R, C = len(rows), 5
    V = np.array(rows).reshape(-1, 3)
    F = []
    for i in range(R-1):
        for j in range(C-1):
            q = [i*C+j, i*C+j+1, (i+1)*C+j+1, (i+1)*C+j]
            F += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
    F = [t for t in F if np.linalg.norm(np.cross(V[t[1]]-V[t[0]], V[t[2]]-V[t[0]])) > 1e-7]
    n = np.zeros_like(V)
    for t in F:
        k = np.cross(V[t[1]]-V[t[0]], V[t[2]]-V[t[0]])
        for i in t:
            n[i] += k
    if np.sum(n[:, 0]) < 0:
        F = [t[::-1] for t in F]
        n = -n
    n = unit(n)
    g = clay.grad(V.astype(np.float32))
    t = np.tile([0., .55, 1., .55, 0.], R)[:, None]
    face_n = n
    n = unit(g*(1-t)+n*t)
    for f in F:                                                      # 借来的脸皮法线和面朝向对不上的，改用面自己的
        k = np.cross(V[f[1]]-V[f[0]], V[f[2]]-V[f[0]])
        if k @ n[list(f)].mean(0) <= .1*np.linalg.norm(k):
            n[list(f)] = unit(face_n[list(f)]*.5+unit(k[None]))
    def hem(ctx, col):
        # 只在朝前那一面、贴着尖毛的边勾线：uv 的 u = 0.5 就是边，侧面看是一折一折的毛尖
        u, w = ctx.uv.T
        row = np.array([.0, .0, .02, .05, .050, .05, .050, .05, .03, .0, .0])
        half = np.interp(w*(R-1), np.arange(R), row)
        return mix(col, INK, aa_mask(np.where((u < .508) & (half > .001), .5-half-u, 1), .010)[:, None])
    p = Part('tuft.L', V, F, skin=Skin(FUR, body.skin.mask, hem), bone='head', n=n, uv=np.stack([np.tile(np.linspace(0, 1, C), R), np.repeat(np.linspace(0, 1, R), C)], 1))
    m.add(p, both=True)


def cat_ear(m, y, z, s, adult):
    """薄薄的尖耳朵，粉色那面朝外前方斜 35 度；尖是真尖"""
    out = [(-.128, -.070), (.010, -.085), (.062, -.036), (.094, .018), (.108, .075), (.106, .130), (.091, .176), (.074, .204, 1), (.030, .186), (-.020, .150),
           (-.080, .098), (-.125, .040)]
    ear = Puff(out, at=(.201*s, y+(.052 if not adult else .046)*s, z+.137*s), dir=(.02, .07, 1), face=(.58, -.80, .10),
               thick=.072*s, rim=.0085*s+.0012, cup=.018*s, size=s)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(.05*s, .16*s), both=True)
    pink = [(-.066, .040), (-.030, .098), (.018, .138), (.066, .172, 1), (.079, .120), (.079, .066), (.062, .022, 1), (.022, .034)]
    q = lambda P: [(a*s, b*s)+tuple(r) for a, b, *r in P]
    big = [(-.077, .040), (-.036, .104), (.014, .147), (.071, .188, 1), (.088, .122), (.088, .062), (.066, .006, 1), (.022, .021)]
    p = ear.part('ear.L', Skin(FUR, ear.fill(INK, q(big), sides='front'), ear.fill('#ee8b82', q(pink), sides='front'),
                 ear.fill('#d06c66', q([(.034, .150), (.066, .172, 1), (.079, .120), (.079, .066), (.062, .022, 1), (.050, .066), (.052, .118)]), sides='front', alpha=.8)),
                 bone='ear.L', tris=230 if not adult else 136, voxel=.0062)
    # 减面会把尖削平：把最靠近尖的那几个点收到尖上
    lx, ly, lz = ear.local(p.v)
    tx, ty = .074*s, .207*s
    d = np.hypot(lx-tx, ly-ty)
    g = 1-smoothstep(.0, .022*s, d)
    goal = np.array(ear.at(tx+.001, ty+.003*s))
    p.v = np.asarray(p.v, float)*(1-.5*g[:, None])+goal*(.5*g[:, None])
    k = int(np.argmin(d))
    p.v[k] = goal
    m.add(p, both=True)


def cat_face(m, body, y, z, s, adult):
    up = .024 if adult else 0.
    cat_ear(m, y, z, s, adult)
    cat_tuft(m, body, y, z, s, adult)
    # 宽高差不超过 3%，贴片才摆得正，两眼不歪
    gap = .122*s
    face(m, body, style='bead', at=(0, y-.20*s, z+((.008 if not adult else .018)+up)*s), gap=gap, size=((.126 if not adult else .133)*s, (.1235 if not adult else .1365)*s),
         pupil=INK, iris='#8c5a48', rim=INK, skin_col=RED, mouth=None, cheek=None)
    eyes_paint(m, painter=cat_eye, adult=adult)
    cat_lips(m, body, (0, y-.27*s, z+(-.104+up)*s), INK, '#e08a83', s, adult)


def tail(m, body, pts, r, tris, adult):
    cut = len(pts)//2
    m.bone('tail1', 'body', pts[0], pts[cut])
    m.bone('tail2', 'tail1', pts[cut], pts[-1])
    m.add(limb(body, pts, r=r, bones=['tail1', 'tail2'], skin=Skin(FUR), tris=tris, name='tail', voxel=.009, reach=.016 if adult else .045))


def cat_moves(m, adult):
    SW, TW = (66, 10) if adult else (56, 14)                         # 待机时尾巴左右各摆多少度

    def swim(p, u):
        t = 2*np.pi*u
        beat = np.sin(t)
        p.lean((63 if adult else 7)+3*beat, (0, 0, .39), (0, 0, .25+.031*np.cos(t*2)))
        p('head', (X, (-49 if adult else -8)-4*beat), (Z, 6*beat))
        p('tail1', (X, -82 if adult else -38), (Z, 32*beat))
        p('tail2', (Z, 24*np.sin(t-1.2)), (X, -16))
        for k, j in [('L', 1), ('R', -1)]:
            if adult:
                p('arm.'+k, (Y, -j*(39+27*np.cos(t))), (X, -54+56*beat*j))
                p('leg.'+k, (X, 14-22*beat*j))
            else:
                p('leg.f'+k.lower(), (X, -20+40*j*beat), (Y, -12*j))
                p('leg.b'+k.lower(), (X, 20-24*j*beat))

    def pose(cw):
        n = cw.name
        for f in range(1, cw.span+2):
            p = P(cw, f)
            u = (f-1)/cw.span
            t = 2*np.pi*u
            if n == 'faint':
                p('tail1', (Z, -64*smoothstep(.04, .55, u)), (X, -8))
                p('tail2', (X, -29*smoothstep(.04, .55, u)))
                continue
            sw = SW*(1 if n == 'idle' else .6)
            p('tail1', (Z, -sw*np.cos(t) if adult else sw*np.cos(t-.6)), (X, 6*np.sin(t)))
            p('tail2', (Y, (-TW if adult else TW)*np.cos(t-1.4)))
            if n == 'idle':
                # 循环开头脸正对前面，走到四分之一才转头看人
                p('head', (Z, (-40 if not adult else 7)*np.sin(t)), (X, 2+2*np.sin(2*t)))
            if n == 'cast':
                p('head', (X, -17*np.sin(np.pi*u)**2))               # 仰头不超过十几度，脸还看得见
            if not adult and n == 'attack':
                reach = np.sin(np.pi*u)**4
                for b in ('fl', 'fr'):
                    p('leg.'+b, (X, -46*reach))
                p('head', (X, 7*reach))
            if adult and n in ('attack', 'happy', 'cast'):
                k = np.sin(np.pi*u)**2
                for b, j in [('L', 1), ('R', -1)]:
                    p('arm.'+b, (Y, -j*(62 if n == 'happy' else 26)*k),
                      (X, (-76 if n != 'attack' or j == 1 else 21)*k))

        def floor(u):
            if n == 'attack' and not adult:
                return .004
            if n in ('walk', 'run'):
                return .0055
            if n == 'faint' and .08 < u < .86:
                return .0055
            return .002+(.165*max(0, 1-((u-.53)/.31)**2) if n == 'happy' else 0)
        _settle(cw, range(1, cw.span+2), floor)
        cw._exact_bones.add('root')
    return clips(m, {'swim': (24, True, 8, swim, None)}, fix=pose)


def build():
    m = Mon('piratekit', gait='quad', ear_soft=.55, habit='look', energy=.85, plant=True, attack_style='lunge')
    yf, yb = -.168, .176                                            # 前腿、后腿
    m.bone('body', None, (0, .17, .300), (0, -.150, .40))
    m.bone('head', 'body', (0, -.150, .40), (0, -.160, .86))
    c = Clay(k=.038)
    c.tube([(0, .140, .306), (0, 0, .302), (0, -.135, .306)], r=[.143, .139, .150], bone='body', name='torso')
    c.ell((0, -.160, .352), (.152, .118, .150), bone='body', name='chest')
    c.ell((.100, .148, .252), (.088, .110, .130), bone='leg.bl', both=True, name='hip.L')
    toes = []
    for side, y in [('fl', yf), ('bl', yb)]:
        b = 'leg.'+side
        x = .090 if side == 'fl' else .116
        m.bone(b, None, (x, y, .27), (x, y, 0), both=True)
        pr = (.066, .077, .046)
        pc = leg(c, (x, y, .265), (x+.004, y+(.016 if side == 'bl' else -.002), 0), r=(.071, .052), knee=(x+.003, y+(.030 if side == 'bl' else 0), .135), paw=pr, bone=b)
        toes += paw_toes(pc, pr)
    head = (-.190, .666, 1.0)
    mask = cat_head(c, *head, False)
    def belly(ctx, col):
        # 胸口一片白从领巾底下收到两腿中间，再沿肚皮往后，两边露出一条
        x, v, h = ctx.pos.T
        x = np.abs(x)
        chest = np.maximum(x-np.interp(h, [.14, .19, .27, .36, .45], [.030, .046, .076, .092, .10]), v-np.interp(h, [.21, .30], [-.06, -.18]))
        qx, qv = np.maximum(x-.085, 0), np.maximum(np.abs(v+.006)-.026, 0)      # 肚皮底下是圆角的一块
        under = np.maximum(h-.214, np.hypot(qx, qv)-.060)
        k = np.clip(.5+.5*(under-chest)/.03, 0, 1)
        d = under*(1-k)+chest*k-.03*k*(1-k)
        d = np.maximum(d, np.maximum(h-.44, .146-h))
        return mix(mix(col, INK, aa_mask(d-.0055, .002)[:, None]), PALE, aa_mask(d, .002)[:, None])
    skin = Skin(FUR, belly, mask, strokes(INK, toes, w=.0062))
    skin.mask = mask
    body = m.add(c.build('body', skin, tris=2000, face=False, voxel=.0105))
    cat_face(m, body, *head, False)
    seat(m, body, ('eye.L', 'eye.R', 'mouth'))
    bandana(m, body, (0, -.150), .436, .030, .037, (.142, .176), round_to=1.9)
    tail(m, body, [(0, .215, .345), (0, .300, .366), (0, .368, .440), (0, .384, .550), (0, .378, .655), (0, .412, .752), (0, .498, .810)],
         [.052, .050, .051, .053, .054, .055, .057], 290, False)
    return cat_moves(tex_dense(m, {'tuft*': 1.6, 'tail': .45, 'scarf': .8, 'knot': .8, 'ear*': 1.15}), False)
