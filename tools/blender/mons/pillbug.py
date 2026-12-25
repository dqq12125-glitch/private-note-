# 滚球虫：七块真的一片压一片的甲，每片侧面还有一块圆头的侧甲往下垂；前面一圈像领子一样抱住圆脑袋，短腿从甲底下伸出来
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from kit.motion import add_turn

STEEL, SLATE, INK, MILK = '#7b8f9a', '#5a707d', '#1e3039', '#dcdfde'
SIDE, RIM, SICKLE, SHADE = '#465966', '#93a5ae', '#38444c', '#c0c4c5'
MASK = [(0, .292), (.127, .312), (.212, .375), (.216, .455), (.196, .487, 1), (.182, .560), (.138, .592), (.092, .578), (.058, .508), (0, .492)]

# ---- 甲：每一道拱门的尺寸（从前往后 0..N，单位米）；中间圆滑插值 ----
#      脊线 y   脊线 z  半宽    侧面 y   横缝 z  下摆 z
ARCH = np.array([
    (-.355, .742, .292, -.380, .505, .395),
    (-.225, .893, .444, -.195, .575, .335),
    (-.065, .970, .468, -.035, .530, .295),
    (.105, .984, .466, .115, .490, .258),
    (.285, .938, .440, .270, .445, .205),
    (.455, .842, .368, .415, .395, .150),
    (.590, .690, .230, .535, .350, .125),
    (.672, .500, .055, .620, .310, .125)])
N = len(ARCH) - 1                                                  # 几片甲
MID, STEP = np.array((0, .09, .46)), .019


def arch(s, up, q):
    """甲面上一点：s = 第几道拱（0..N 的小数）；up = 从脊线往下多少度（0..90，到横缝为止）；q = 横缝往下到下摆（0..1）"""
    yt, zt, w, ys, zs, zh = [np.interp(s, FINE_S, FINE[:, k]) for k in range(6)]
    a = np.radians(up)
    x = w * np.sin(a) ** .94
    z = zs + (zt - zs) * np.cos(a) ** .90
    y = yt + (ys - yt) * np.sin(a) ** 2
    f = s - np.floor(min(s, N - .001))
    hem = zh + .052 * (2 * f - 1) ** 2                               # 每片的下摆都是自己的一个圆头
    if q > 0:
        x, z = w * (1 - .04 * q * q), zs + (hem - zs) * q
    return np.array((x, y, z))


FINE_S = np.linspace(0, N, 141)
FINE = catmull(ARCH, 141)


def shell():
    """七片甲做成一整张带台阶的壳：每片从前往后慢慢抬高，压在后一片上面；横缝上面那块也压着下面的侧甲"""
    rows = []                                                          # 每一行：(s, 抬高多少, 画画用的 s)
    for i in range(N):
        for f in (0, .30, .72, 1.):
            rows.append((i + f - (1e-4 if f == 1. else 0), STEP * f ** .8 if i < N - 1 else STEP * .4 * f, i + .012 + .976 * f))
    cols = [(u, 0, 0) for u in (0, 16, 32, 48, 64, 78, 90)] + [(90, .07, 1), (90, .40, 1), (90, .78, 1), (90, 1., 1), (90, 1., 2), (90, 1., 3)]
    half = []
    for s, lift, sp in rows:
        line = []
        for up, q, kind in cols:
            P = arch(s, up, q)
            d = unit(P - MID)
            P = P + d * ((lift if kind < 2 else STEP * .4) + (.012 * (up / 90) ** 3 if kind == 0 else 0))
            if kind >= 2:                                              # 下摆往里翻进肚子，底下看不到空壳
                P = P + (np.array((0, P[1] * .72, .36)) - P) * (.16 if kind == 2 else .55)
            line.append((P, sp, up / 90 * .6 + q * .4 if kind < 2 else 1.02 + .01 * kind))
        half.append(line)
    # 最前面一圈往里翻，领口有厚度
    lip = half[0]
    half.insert(0, [(P, 0., t) for P, sp, t in lip])                   # 折边的地方点不共用，法线才不会翻过去
    half.insert(0, [(P + (np.array((0, -.17, .50)) - P) * .30, 0., t) for P, sp, t in lip])
    V, UV, F = [], [], []
    n = len(cols)
    W = 2 * n - 1
    for line in half:
        for j in range(n - 1, 0, -1):
            P, sp, t = line[j]; V.append(P * (-1, 1, 1)); UV.append((sp, t))
        for j in range(n):
            P, sp, t = line[j]; V.append(P); UV.append((sp, t))
    for i in range(len(half) - 1):
        if i == 1: continue
        for j in range(W - 1):
            a = i * W + j
            F += [[a, a + 1, a + W + 1], [a, a + W + 1, a + W]]
    r = (len(half) - 1) * W                                            # 最后一圈左右缝起来
    for j in range(n - 1):
        a, b, c, d = r + n - 1 - j, r + n - 1 - j - 1, r + n - 1 + j + 1, r + n - 1 + j
        F += [[a, d, c], [a, c, b]] if j else [[a, c, b]]
    V, F = np.array(V, float), np.array(F, int)
    t = V[F]; nn = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
    if (nn * (t.mean(1) - MID)).sum() < 0:
        F = F[:, ::-1]
    return V, F, np.array(UV, float)


def enamel(ctx, cur):
    sp, t = ctx.uv[:, 0], np.abs(ctx.uv[:, 1])
    i = np.clip(np.floor(sp), 0, N - 1); f = sp - i
    L = np.interp(i, range(7), (.185, .165, .165, .165, .160, .155, .17))     # 每片多长：缝和亮边都用米来量
    a = lambda d, w=.0022: np.clip(.5 - d / (2 * w), 0, 1)
    low = a((.612 - t) * .5)                                            # 横缝以下的侧甲
    cur = mix(cur, SIDE, low[:, None])
    cur = mix(cur, '#6b818d', ((1 - low) * smoothstep(.55, .0, t) * .55)[:, None])
    cur = mix(cur, '#5b6e7a', (a((np.hypot((f - .42) / .30, (t - .80) / .12) - 1) * .05, .010) * low * .75)[:, None])
    cur = mix(cur, INK, (smoothstep(.30, .03, f) * .42 * (sp > 1))[:, None])                 # 前一片压下来的影子
    # 每片一道深色的细月牙，从背上弯到侧面收尖
    long = np.where(i == 0, .55, 1.)
    kk = np.clip((t - np.where(i == 0, .24, .05)) / (.44 * long), 0, 1)
    wid = .034 * np.sin(np.pi * np.clip(kk, 0, 1)) ** .7
    cur = mix(cur, SICKLE, (a(np.abs((f - .50 + .12 * (kk - .4)) * L) - wid * np.where(i == 0, .7, 1.)) * (wid > .001) * (i < N - 1))[:, None])
    cur = mix(cur, RIM, (a(np.abs((1 - f) * L - .019) - .0095) * (i < N - 1) * (t < 1.03) * np.where(low > .5, .55, 1.))[:, None])
    cur = mix(cur, RIM, (a(np.abs(t - .628) * .5 - .006) * a(.10 - f, .05) * .8)[:, None])   # 横缝下面一条亮边
    cur = mix(cur, INK, a(np.abs(t - .606) * .5 - .0045)[:, None])
    cur = mix(cur, INK, (np.maximum(a((1 - f) * L - .0085) * (i < N - 1), a(f * L - .006) * (sp > .9)))[:, None])
    cur = mix(cur, INK, a((.985 - t) * .5)[:, None])                    # 下摆一道深边
    cur = mix(cur, '#2b3d47', (sp < .008).astype(np.float32)[:, None])   # 领口往里翻的那一圈是暗的
    return cur.astype(np.float32)


# 腿：胯、小腿、脚尖三节，节和节之间稍微收一点（收太细会像一串珠子）
SEG = [0, .17, .36, .44, .58, .76, .82, .90, 1.]
RAD = [.024, .037, .035, .0275, .036, .033, .0225, .023, .004]


def limb3(name, bone, pts, k=1.):
    C = catmull(np.asarray(pts, float), 60)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; d /= d[-1]
    q = np.stack([np.interp(SEG, d, C[:, i]) for i in range(3)], 1)
    V, F, UV = _tube_mesh(q, [r * k for r in RAD], segs=8, samples=9, round_cap=.4)

    def paint(ctx, cur):
        u = ctx.uv[:, 0]
        g = np.minimum(np.abs(u - .43), np.abs(u - .81))
        cur = mix(cur, '#94a6af', (smoothstep(.035, .075, g) * smoothstep(.20, .10, g) * (ctx.nrm[:, 1] < 0) * .5)[:, None])
        return mix(cur, INK, smoothstep(.026, .014, g)[:, None]).astype(np.float32)
    return _wrap_part(name, V, F, UV, Skin(STEEL, gradient(SLATE, axis=(0, 0, -1), lo=-.24, hi=-.02, alpha=.45), paint), bone=bone)


def flank(ctx, cur):
    """肚子：胸口和肚底浅灰，两侧露出来的一条是钢灰，竖着几道体节线"""
    x, y, z = ctx.pos.T
    a = lambda d, w=.002: np.clip(.5 - d / (2 * w), 0, 1)
    pale = np.maximum(a(z - .130 - .015 * np.sin(y * 21), .002), a(y + .300 - .45 * np.maximum(0, .26 - z) + .8 * np.maximum(0, np.abs(x) - .19), .003))
    out = mix(cur, MILK, pale[:, None])
    out = mix(out, SHADE, (a(z - .090 + .04 * smoothstep(-.20, -.36, y), .006) * .7)[:, None])
    for y0 in (-.205, -.055, .105, .255, .395):
        out = mix(out, INK, a(np.abs(y - y0 - .05 * (z - .2)) - .0042)[:, None])
    return out.astype(np.float32)


def manners(cw):
    """胳膊、脑袋的小毛病一次改掉：手往外让，不贴脸、不挡眼睛；脑袋往后仰少一点，触角不扎进领口；挨打时肚子不沉到地里"""
    from mathutils import Quaternion
    keep = {'attack': (.45, 24, 16), 'cast': (.35, 20, 14), 'happy': (.40, 22, 14), 'faint': (.30, 26, 10), 'hit': (.45, 20, 12)}.get(cw.name)
    if keep is None:
        return
    amt, out, down = keep
    n = cw.span
    for f in range(1, n + 2):
        u = (f - 1) / n
        e = float(np.interp(u, [0, .18, .85, 1.], [0, 1, 1, 1 if cw.name == 'faint' else 0]))
        for k, s in (('L', 1), ('R', -1)):
            rec = cw._slot('arm.' + k, f)
            rec['q'] = tuple(Quaternion().slerp(Quaternion(rec['q']), amt))
            add_turn(cw, 'arm.' + k, f, (0, 0, 1), s * out * e); add_turn(cw, 'arm.' + k, f, (1, 0, 0), down * e)
        if cw.name in ('cast', 'happy'):
            rec = cw._slot('head', f)
            rec['q'] = tuple(Quaternion().slerp(Quaternion(rec['q']), .55))
    if cw.name == 'hit':
        import bpy
        from kit import anim as A
        info = cw.info; ob = info.mesh_obj; g = {v.index: v.name for v in ob.vertex_groups}
        idx = np.array([v.index for v in ob.data.vertices if v.groups and g[max(v.groups, key=lambda q: q.weight).group] == 'body'])
        dg = bpy.context.evaluated_depsgraph_get(); M = np.array(ob.matrix_world, float)
        for f in range(1, n + 2):
            A._apply_frame_pose_live(info, cw, f); dg.update(); ev = ob.evaluated_get(dg); me = ev.to_mesh()
            co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); ev.to_mesh_clear()
            low = float((co.reshape(-1, 3)[idx] @ M[:3, :3].T + M[:3, 3])[:, 2].min())
            if low < .004:
                rec = cw._slot('body', f); d = info.local_vec('body', (0, 0, .006 - low))
                rec['l'] = tuple(a + b for a, b in zip(rec['l'], d))


def build():
    m = Mon('pillbug', gait='crawl', attack_style='lunge', habit='ear_flick', plant=True, energy=.79, ear_soft=1.17)
    m.bone('body', None, (0, .192, .22), (0, -.260, .420))
    m.bone('head', 'body', (0, -.260, .420), (0, -.350, .660))
    c = Clay(k=.036)
    c.ell((0, -.335, .508), (.236, .216, .206), bone='head', name='head')
    c.ell((0, -.372, .425), (.236, .176, .124), bone='head', name='chin')
    head = m.add(c.build('head', Skin(STEEL, patch(MILK, shape='front', c=(0, -.31, 0), poly=smooth_poly(MASK, sym=True), depth=None),
                 gradient(SHADE, axis=(0, .25, -1), lo=-.42, hi=-.385, alpha=.75),
                 spots('#a9bac2', [(0, -.462, .668, .046)], stretch=(1, 1, .56), both=False)), tris=560, face=False))
    face(m, head, style='bead', at=(0, -.535, .512), size=(.062, .100), gap=.120,
         iris='#718690', pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=MILK)
    m.add(face_draw(head, (0, -.560, .413), [('oval', (0, 0, .021, .023), INK), ('oval', (0, 0, .0125, .0145), SLATE)]))
    c = Clay()
    c.ell((0, .030, .325), (.358, .490, .284), bone='body')
    c.ell((0, -.262, .250), (.236, .200, .172), bone='body', k=.06)
    m.add(c.build('belly', Skin(STEEL, flank), tris=350, face=False, voxel=.013))
    V, F, UV = shell()
    m.add(Part('shell', V, F, skin=Skin(SLATE, enamel), bone='body', uv=UV, keep=True))
    # 小手收在颊下；三对脚从甲底下往外撇、再垂下来
    for b, pts, k in (('arm.L', [(.225, -.235, .335), (.262, -.320, .262), (.236, -.400, .205), (.165, -.455, .150)], 1.02),
                      ('leg.fl', [(.250, -.165, .270), (.318, -.190, .205), (.328, -.225, .110), (.292, -.275, .004)], 1.18),
                      ('leg.ml', [(.262, -.005, .260), (.342, .000, .200), (.362, .010, .105), (.336, .000, .004)], 1.18),
                      ('leg.bl', [(.235, .200, .250), (.322, .225, .190), (.346, .258, .100), (.322, .268, .004)], 1.12)):
        m.bone(b, 'body' if b[0] == 'a' else None, pts[0], pts[-1], both=True)
        m.add(limb3(b, b, pts, k), both=True)
    horn = [(.098, -.455, .640), (.132, -.484, .705), (.186, -.492, .752), (.250, -.480, .776), (.278, -.472, .782), (.310, -.462, .788), (.346, -.448, .792)]
    m.bone('ear.L', 'head', horn[0], horn[-1], both=True)
    m.add(_wrap_part('antenna.L', *_tube_mesh(horn, [.011, .010, .0095, .010, .021, .027, .014], samples=10, segs=6, round_cap=.4),
                     Skin(SLATE, tip('#9fb1ba', start=.74, soft=.05)), bone='ear.L'), both=True)
    clip_tweak(m, manners)
    tex_dense(m, {'belly': 1.1, 'shell': 1.1, 'leg*': .7, 'arm*': .8, 'antenna*': .6})
    return m
