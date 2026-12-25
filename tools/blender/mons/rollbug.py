# 滚轮虫：背上一颗比身子还大的灰蓝圆球壳，壳沿两侧垂到腿根、脖子和尾端向上拱；小圆脑袋、象牙白眼底，金色腹带绕过肚底。
from kit import *
from kit.face import VectorCanvas
from mons.trainbeetle import tube
from mons.trophytiger import clearance

IRON, SHADE, ICE, MILK = '#8a9fab', '#6f808c', '#def1f7', '#fff9e6'
INK, GOLD = '#48251a', '#ffa916'
SHELL_C, SHELL_R = np.array([0, .094, .566]), np.array([.442, .446, .436])      # 圆壳的球心、三个半径
SEG = 44


def eye(side, size):
    cv = VectorCanvas(size, size, aa=4)
    mask = cv.sd_ellipse(0, .01, .77, .825)
    mask = cv.sub(mask, -cv.sd_halfplane(0, -.58, .22*side, -1), k=.06)
    cv.fill(mask, MILK)
    cv.push_clip(mask)
    cv.fill(cv.sd_ellipse(side*.064, -.08, .571, .71), INK)
    cv.fill(cv.sd_ellipse(side*.06, -.373, .408, .316), '#89694a')
    cv.fill(cv.sd_ellipse(side*.06, .016, .36, .44), '#3b1e15')
    cv.fill(cv.sd_ellipse(-.154, .276, .181, .196), MILK)
    cv.fill(cv.sd_ellipse(.31, -.117, .072, .075), '#ffeac1')
    cv.pop_clip()
    cv.stroke(mask, INK, width=.106)
    return cv.render()


def head_part(m, y, z, k, tris, chin=0.):
    """两阶共用的圆脑袋：灰蓝头盔、浅色下脸、额头一块橘色尖斑；chin 把下脸往上收"""
    def at(a, b, c):
        return (k*a, y+k*b, z+k*c)
    c = Clay(k=.037*k)
    c.ell(at(0, 0, 0), np.array([.22, .197, .19])*k, bone='head')
    c.ell(at(0, -.059, -.069+chin), np.array([.212, .177, .126])*k, bone='head')

    def helmet(ctx, col):
        u, v, h = ((ctx.pos-(0, y, z))/k).T
        col = mix(col, SHADE, (smoothstep(.10, .17, v)*smoothstep(.10, -.02, h)*.55)[:, None])
        edge = h+.004+.48*abs(u)**1.57+np.maximum(v+.128, 0)*.85
        col = mix(col, ICE, aa_mask(edge, .003)[:, None])
        col = mix(col, '#b4c4c6', (aa_mask(np.maximum(edge, h+.128-.10*abs(u)), .006)*.75)[:, None])      # 下巴底下的影子
        d = np.maximum(np.maximum(.059-h, v+.014), abs(u)-.018-.46*(h-.063))
        d = np.minimum(d, np.hypot(u, h-.073)-.018)
        col = mix(col, GOLD, aa_mask(d, .002)[:, None])
        return mix(col, '#ffe68c', aa_mask(np.maximum(d, abs(h-.161)-.008), .003)[:, None])
    return m.add(c.build('head', Skin(IRON, helmet), tris=tris, face=False)), at


def expression(m):
    k = .985
    head, at = head_part(m, -.372, .449, k, 940, .012)
    face(m, head, style='bead', at=at(0, -.20, .020), size=(.105*k, .131*k), gap=.113*k, tilt=15,
         iris=INK, pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=IRON)
    eyes_paint(m, painter=eye)
    shapes = [('line', [(-.072, .012), (-.041, -.01), (0, -.014), (.041, -.003), (.07, .021)], .010, INK),
              ('line', [(.057, .026), (.071, .024), (.082, .013)], .006, INK)]
    m.add(face_draw(head, at(0, -.234, -.074), shapes, n=9, offset=.0025))
    # 触角：下半截往上，后三分之一往外、往前弯，尖上一片小扁桨
    p = [(.080, -.428, .585), (.092, -.452, .662), (.118, -.486, .715), (.150, -.522, .749), (.184, -.556, .774), (.203, -.572, .785)]
    m.bone('ear.L', 'head', p[0], p[-1], both=True)
    tube(m, 'feel.L', p, [.0100, .0082, .0078, .0150, .0160, .005], 'ear.L', Skin(IRON, metal_sheen(hi=ICE, lo=SHADE)), segs=7, n=11)
    return head


def landing(walk,run,attack=0,fall=0):
    # 脚沿圆弧落下时，帧间最低点略低于关键帧。按各自动作的采样结果留余量。
    def ground(cw):
        clearance(cw)
        pad={'walk':walk,'run':run,'attack':attack,'faint':fall,'idle':.00023,'cast':.00012}.get(cw.name,0)
        if not pad:
            return
        for f in range(1,cw.span+2):
            u=(f-1)/cw.span
            h=pad
            if cw.name=='idle':
                h*=1+.57*np.sin(4*np.pi*u)
            if cw.name=='attack':
                h*=min(1,u*5,(1-u)*5)
            if cw.name=='faint':
                h*=max(0,1-abs(u-.61)*6)
            r=cw._slot('root',f)
            r['l']=tuple(np.array(r['l'])+cw.info.local_vec('root',(0,0,h)))
        cw._exact_bones.add('root')
    return ground


def straighten(m):
    """有几个小三角的点法线和面朝向拧着：掰回来，背光时不会闪黑块"""
    for p in m.parts:
        if p.n is None or p.img is not None: continue
        for _ in range(12):
            for t in p.f:
                q = p.v[list(t[:3])]; c = unit(np.cross(q[1]-q[0], q[2]-q[0]))
                if p.n[list(t)].mean(0)@c < .01:
                    p.n[list(t)] = unit(p.n[list(t)]+c*.12)
    return m


def lift(name, h, a, b):
    """这个动作在 a..b 这一段把整只抬高一点点，脚底不陷进地里"""
    def f(cw):
        if cw.name != name: return
        for k in range(1, cw.span+2):
            u = (k-1)/cw.span; w = np.clip(min(u-a, b-u)/.08, 0, 1)
            r = cw._slot('root', k); r['l'] = tuple(np.array(r['l'])+cw.info.local_vec('root', (0, 0, h*w)))
        cw._exact_bones.add('root')
    return f


def stiff(cw, lim=.035):
    """钢球不是橡皮：身子的压扁、拉长只留一点点"""
    for rec in cw._data.get(cw.info.body, {}).values():
        rec['s'] = tuple(float(np.clip(1+(v-1)*.32, 1-lim, 1+lim)) for v in rec['s'])


def ease_turn(cw, bone, k):
    """这根骨头的转动只留 k 成"""
    from mathutils import Quaternion
    for rec in cw._data.get(bone, {}).values():
        rec['q'] = tuple(Quaternion((1, 0, 0, 0)).slerp(Quaternion(rec['q']), k))


def chin_up(cw):
    """仰头的时候触角别插进背后的壳里"""
    if cw.name in ('cast', 'happy'):
        ease_turn(cw, 'head', .45 if cw.name == 'cast' else .62)


def rim_z(a):
    """壳沿的高度（a：绕竖轴的角度，-90° 是正前）：两侧最低，尾端拱起一点，脖子那儿拱得高"""
    s = np.sin(a)
    return .256 + .058*np.clip(s, 0, 1)**5 + .150*np.clip(-s, 0, 1)**3.2


def shell(m, head):
    a = np.arange(SEG)*2*np.pi/SEG
    e = rim_z(a)
    lo = np.arccos(np.clip((e-SHELL_C[2])/SHELL_R[2], -1, 1))                      # 这一条经线从顶到壳沿的角度
    def ring(t, k=1.):
        return np.stack([SHELL_C[0]+SHELL_R[0]*k*np.sin(t)*np.cos(a), SHELL_C[1]+SHELL_R[1]*k*np.sin(t)*np.sin(a),
                         SHELL_C[2]+SHELL_R[2]*k*np.cos(t)], 1)
    rows = [ring(lo*u) for u in np.linspace(0, 1, 13)[1:]]
    last = rows[-1]
    into = np.stack([-np.cos(a), -np.sin(a), 0*a], 1)
    rows += [last+into*.014+(0, 0, -.007), last+into*.040+(0, 0, .012)]           # 壳沿翻进去一圈，看得出厚度
    V = [SHELL_C+(0, 0, SHELL_R[2])]+list(np.concatenate(rows))+[SHELL_C+(0, 0, -.12)]
    F = [[0, 1+j, 1+(j+1) % SEG] for j in range(SEG)]
    for i in range(len(rows)-1):
        for j in range(SEG):
            j1 = (j+1) % SEG
            F.append([1+i*SEG+j, 1+(i+1)*SEG+j, 1+(i+1)*SEG+j1, 1+i*SEG+j1])
    b = 1+(len(rows)-1)*SEG
    F += [[len(V)-1, b+(j+1) % SEG, b+j] for j in range(SEG)]
    V = np.array(V)
    N = unit((V-SHELL_C)/SHELL_R)
    N[-1-2*SEG:-1-SEG] = unit(into+(0, 0, -1.4)); N[-1-SEG:] = (0, 0, -1)

    def spot(col, ctx, az, el, ru, rv, turn, amt=.72):
        """球面上一块斜着的椭圆反光：az 从正前往左侧转多少度，el 仰角"""
        az, el, turn = np.radians((az, el, turn))
        n = np.array([np.sin(az)*np.cos(el), -np.cos(az)*np.cos(el), np.sin(el)])
        t = np.array([np.cos(az), np.sin(az), 0]); w = np.cross(t, n)
        q = unit((ctx.pos-SHELL_C)/SHELL_R)
        x, y = q@t, -(q@w)
        x, y = x*np.cos(turn)+y*np.sin(turn), y*np.cos(turn)-x*np.sin(turn)
        d = np.maximum(np.hypot(x/ru, y/rv)-1, -(q@n))
        return mix(col, '#dcebf0', (aa_mask(d, .05)*amt)[:, None])

    def gloss(ctx, col):
        q = unit((ctx.pos-SHELL_C)/SHELL_R)
        up = q@unit(np.array([.18, -.45, .87]))
        col = mix(col, '#a9bcc4', (smoothstep(.25, 1., up)*.75)[:, None])
        # 下面一弯影子：后下方宽，前面窄，跟着球面走
        d = q[:, 2]-.34*q[:, 1]-.20*q[:, 0]**2+.35
        col = mix(col, SHADE, (aa_mask(d, .035)*.80)[:, None])
        g = head._clay.eval(ctx.pos.astype(np.float32))
        col = mix(col, SHADE, (smoothstep(.060, .046, g-.03*q[:, 0]*0)*(ctx.pos[:, 2] > .44)*.80)[:, None])      # 脑袋落在壳上的影子
        for s in [(57, 38, .25, .155, -32), (-20, 50, .105, .055, 20), (90, 23, .040, .066, 12),
                  (-140, 38, .23, .15, 30), (-112, 23, .040, .066, -12)]:
            col = spot(col, ctx, *s)
        a = np.arctan2(ctx.pos[:, 1]-SHELL_C[1], ctx.pos[:, 0]-SHELL_C[0])
        rim = ctx.pos[:, 2]-rim_z(a)
        col = mix(col, INK, aa_mask(rim-.0075, .002)[:, None])
        col = mix(col, INK, smoothstep(.0125, .0085, g)[:, None])
        return mix(col, '#56666f', smoothstep(-.002, -.007, g)[:, None])           # 低头时露出来的里层：深灰，不留一大块黑褐
    p = Part('shell', V, F, Skin(IRON, gloss, shade=.5), bone='body', n=N, uv=np.zeros((len(V), 2)))
    m.add(p)


def build():
    m = Mon('rollbug', gait='quad', energy=.8, habit='look', ear_soft=.48, attack_style='lunge')
    m.bone('body', None, (0, .175, .27), (0, -.24, .326))
    m.bone('head', 'body', (0, -.239, .352), (0, -.36, .59))
    head = expression(m)
    c = Clay(k=.035)
    c.ell((0, .022, .290), (.290, .378, .196), bone='body')
    c.ell((0, -.170, .318), (.250, .222, .206), bone='body')
    for j, y, x in [('fl', -.190, .190), ('bl', .222, .206)]:
        b = 'leg.'+j
        m.bone(b, None, (x, y, .261), (x, y-.016, 0), both=True)
        c.tube([(x, y, .262), (x+.012, y, .165), (x+.002, y-.004, .058)],
               r=[.082, .077, .054], bone=b, both=True, name=b, crease=.32)
        c.ell((x, y-.034, .036), (.058, .082, .037), bone=b, both=True, name='foot.'+j, k=.018)

    def belly(ctx, col):
        x, y, z = ctx.pos.T
        body = ctx.prim < 2
        # 肚底浅灰蓝，前胸一大块白，白下面一弯金色，再加一条绕过身子的金色带子
        col = mix(col, '#a4bcc8', aa_mask(np.where(body, z-.166-.10*np.maximum(-y, 0), 1), .004)[:, None])
        col = mix(col, ICE, aa_mask(np.where(body, np.maximum(.176-z, y+.236+2*x*x), 1), .004)[:, None])
        col = mix(col, GOLD, aa_mask(np.where(body, np.maximum.reduce([z-.178, y+.215+1.2*x*x, abs(x)-.20]), 1), .003)[:, None])
        col = mix(col, GOLD, aa_mask(np.where(body, abs(y-.050-.40*(z-.2))-.030, 1), .003)[:, None])
        # 尾端露出来的那一块浅一点
        col = mix(col, '#a0b5bf', (aa_mask(np.where(body, np.hypot(x/.16, (z-.245)/.052)-1, 1)+(y < .2)*9, .06)*.8)[:, None])
        # 壳沿压下来的影子
        a = np.arctan2(y-SHELL_C[1], x)
        col = mix(col, SHADE, (np.where(body, smoothstep(.030, .012, rim_z(a)-z), 0)*.62)[:, None])
        # 腿根两边的描线：腿和肚子正好一样近的地方，往上越来越细
        p = ctx.pos.astype(np.float32)
        db = np.minimum(*[c.prims[i].eval_fn(p) for i in (0, 1)])
        for i in range(2, 10):
            if c.prims[i].name.startswith('leg'):
                dl = c.prims[i].eval_fn(p)
                w = .0050*smoothstep(.325, .225, z)
                t = np.where((np.maximum(db, dl) < .03) & (w > .0008), abs(db-dl)-w, 1)
                col = mix(col, INK, aa_mask(t, .0016)[:, None])
        return col
    m.add(c.build('belly', Skin(IRON, belly), tris=1490, face=False))
    shell(m, head)
    clip_tweak(m, stiff)
    clip_tweak(m, chin_up)
    clip_tweak(m, landing(.0034, .005, .0011))
    return tex_dense(m, {'head': 1.32, 'shell': .88})
