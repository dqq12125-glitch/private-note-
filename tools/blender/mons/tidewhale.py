# 珊瑚鲸：浅青的长须鲸，头顶一堆海螺和一根螺旋独角，背上一排尖晶石，肚皮是带竖褶的浅色大喉囊；
# 身子往后收成长尾，在身下绕一个圈，末端散成一束飘带。浮在水里，没有腿
# 位置都是照原画量的：把原画的像素按镜头还原到身上（左眼、嘴缝、晶石、鳍的轮廓、每一条飘带）
import math

from kit import *
from kit.face import VectorCanvas, project_patch
from mons._blade71 import bend, blade, curve, line_d, loft, mesh_n, patch, plane, tape, whorl, xy_of
from mons._swim44 import P as P_, _settle, clips, ss

BLUE, DEEP, STRIPE, BELLY, SHADE, PLEAT = '#8fd6d3', '#66b3b1', '#effefb', '#e6fbf6', '#a9d8d0', '#5d9794'
INK, TEAL, CREAM, PALE, MINT = '#4a302b', '#93d6cd', '#fdf0d2', '#e6f6f2', '#a5dcc4'
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
TAILS = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6']

# 从鼻尖到尾梢的一整条身子：x, y, z, 半宽, 上半高, 下半高
SPINE = [(0, -.426, .694, .052, .040, .040), (0, -.414, .694, .100, .072, .074), (0, -.386, .692, .146, .104, .100),
         (0, -.336, .684, .180, .128, .132), (0, -.264, .666, .204, .146, .169), (0, -.170, .644, .210, .150, .190),
         (0, -.040, .614, .202, .148, .177), (0, .100, .582, .182, .136, .150), (0, .222, .552, .154, .119, .124),
         (0, .324, .516, .126, .103, .103), (-.006, .396, .466, .105, .091, .092), (-.030, .436, .398, .091, .082, .084),
         (-.066, .455, .330, .080, .076, .076), (-.183, .460, .255, .070, .066, .066), (-.277, .410, .260, .062, .059, .059),
         (-.342, .330, .282, .056, .054, .054), (-.440, .235, .337, .050, .049, .049), (-.515, .130, .422, .046, .045, .045),
         (-.541, .035, .469, .044, .043, .043), (-.551, -.055, .442, .043, .042, .042), (-.529, -.115, .342, .043, .042, .042),
         (-.484, -.130, .237, .041, .040, .040), (-.409, -.115, .167, .037, .036, .036), (-.280, -.080, .146, .029, .029, .029),
         (-.148, -.030, .160, .0225, .0225, .0225), (-.056, .020, .152, .009, .009, .009)]
_C = catmull(np.array(SPINE, float), 420)
_S = np.r_[0, np.cumsum(np.linalg.norm(np.diff(_C[:, :3], axis=0), axis=1))]
LEN = float(_S[-1])


def at_s(s):
    return np.array([np.interp(s, _S, _C[:, i]) for i in range(6)])


_KY = int(np.argmax(np.diff(_C[:, 1]) < 0)) or len(_C)


def s_of_y(y):
    """头和身子那一段（y 一路变大）上，y 处的弧长"""
    return float(np.interp(y, _C[:_KY, 1], _S[:_KY]))


def near_s(P):
    D = ((np.asarray(P, float)[:, None, :] - _C[None, :, :3]) ** 2).sum(2)
    return _S[np.argmin(D, axis=1)]


# —— 骨头：头、身子、六节尾巴（弯得厉害的地方分得密，伸直的时候才不会一节节掐进去）——
S_HEAD = s_of_y(-.14)
NT = 6
_T = unit(np.gradient(_C[:, :3], axis=0)); _i0 = int(np.argmin(np.abs(_S - s_of_y(.255))))
_A = np.r_[0, np.cumsum(np.arccos(np.clip((_T[_i0 + 1:] * _T[_i0:-1]).sum(1), -1, 1)) + 1.6 * np.diff(_S[_i0:]))]
S_T = np.array([np.interp(_A[-1] * i / NT, _A, _S[_i0:]) for i in range(NT + 1)])


def weights(s):
    s = np.asarray(s, float)
    g = np.interp(s, S_T, np.arange(NT + 1.))
    steps = [np.ones_like(s), smoothstep(S_HEAD - .09, S_HEAD + .09, s), smoothstep(S_T[0] - .08, S_T[0] + .10, s)]
    for i in range(1, NT):                                             # 相邻三节匀着分
        u = np.clip(g - i, -1, 1)
        steps.append(np.minimum(steps[-1], np.where(u < 0, (1 + u) ** 2 / 2, 1 - (1 - u) ** 2 / 2)))
    steps.append(np.zeros_like(s))
    names = ['head', 'body'] + TAILS
    return {n: (steps[i] - steps[i + 1]).astype(np.float32) for i, n in enumerate(names)}


def skin_w(part, s=None):
    """零件跟着它底下那一处的皮走；s 给一个数就整块跟着那一处（硬东西不变形）"""
    s = near_s(part.v) if s is None else np.full(len(part.v), s)
    part.w = {k: v for k, v in weights(s).items() if v.max() > .002}
    part.bone = None
    return part


def aa(d, s=.0022):
    return aa_mask(np.asarray(d, np.float32), s)


def C_(c, m, cur):
    return mix(cur, c, np.clip(m, 0, 1)[:, None])


# 嘴缝的高度：正前面最高，往两边、往后一路低下去，到眼睛下面的嘴角；再往后是浅肚皮的上沿
MOUTH = np.array([(-.50, .744), (-.424, .742), (-.402, .737), (-.376, .722), (-.354, .702), (-.328, .674), (-.305, .657), (-.283, .650), (-.268, .646),
                  (-.246, .620), (-.224, .586), (-.190, .564), (-.10, .546), (-.01, .533), (.084, .524), (.207, .495), (.30, .455), (.36, .415), (.42, .36)])
CORNER = -.262


def lip(y):
    return np.interp(y, MOUTH[:, 0], MOUTH[:, 1])


def lip_d(P):
    """离嘴缝多远（正 = 上面）"""
    z = lip(P[:, 1]); k = (lip(P[:, 1] + .01) - lip(P[:, 1] - .01)) / .02
    return (P[:, 2] - z) / np.sqrt(1 + k * k)


# 背上、两侧的白色波浪纹：(弧长, 从背脊绕下来几成) 一串点 + 半宽，左右对称
WAVES = [
    ([(.020, 0), (.022, .07), (.034, .12), (.062, .12), (.100, .07)], .0098), ([(.041, .216), (.073, .138), (.156, .016)], .0077),
    ([(.062, .269), (.098, .205), (.151, .168)], .0077), ([(.111, .324), (.149, .279), (.216, .250), (.330, .110)], .0095),
    ([(.227, .357), (.273, .318), (.345, .200)], .0122), ([(.165, .474), (.214, .476), (.275, .432), (.329, .426), (.362, .458), (.369, .501)], .0107),
    ([(.405, .200), (.425, .327), (.437, .408), (.419, .490), (.402, .556), (.413, .608)], .0154),
    ([(.540, .180), (.536, .289), (.522, .398), (.510, .492), (.493, .578), (.545, .523), (.584, .420), (.612, .270)], .0122),
    ([(.735, .100), (.725, .230), (.668, .408), (.624, .534), (.625, .593)], .0128), ([(.800, .130), (.729, .429), (.643, .546)], .0107),
    ([(.800, .300), (.785, .484), (.719, .600)], .0122),
    ([(.905, .06), (.915, .35), (.880, .62)], .0116), ([(1.02, .10), (1.03, .40), (1.00, .68)], .0110), ([(1.155, .06), (1.165, .42), (1.135, .72)], .0110),
    ([(1.268, .30), (1.277, .485), (1.302, .881), (1.322, .742), (1.333, .476)], .0104), ([(1.397, .212), (1.387, .721), (1.367, .893), (1.345, .975)], .0122),
    ([(1.455, .250), (1.462, .693), (1.441, .913)], .0107), ([(1.520, .424), (1.526, .697), (1.514, .839)], .0077),
    ([(1.790, .300), (1.805, .620), (1.790, .820)], .0077), ([(1.885, .250), (1.904, .560), (1.890, .754)], .0093)]


def body_paint(ctx, col):
    P = ctx.pos.astype(np.float64)
    s = near_s(P) if ctx.uv is None else ctx.uv[:, 0] * LEN           # 眼睛贴片取底色时没有 uv：按位置算
    if ctx.uv is None:
        Q = np.stack([np.interp(s, _S, _C[:, i]) for i in range(3)], 1); d = P - Q
        v = np.arccos(np.clip(d[:, 2] / (np.linalg.norm(d, axis=1) + 1e-9), -1, 1)) / math.pi
    else:
        v = ctx.uv[:, 1] * 2
    r = np.interp(s, _S, _C[:, 3])
    front = P[:, 1] < .43
    head = (s < s_of_y(.40))
    # 朝下的地方颜色深一点点（自己画，偏绿，不用工具自带的偏紫的那种）
    col = C_(DEEP, smoothstep(.42, .80, v) * .42, col)
    q = np.stack([s, v * math.pi * r], 1)
    for pts, w in WAVES:
        pts = np.asarray(pts, float)
        k = (s > pts[:, 0].min() - .05) & (s < pts[:, 0].max() + .05)
        if k.any():
            C = np.stack([pts[:, 0], pts[:, 1] * math.pi * np.interp(pts[:, 0], _S, _C[:, 3])], 1)
            d, t = line_d(q[k], C)
            m = np.zeros(len(s)); m[k] = aa(d - w * np.sin(math.pi * np.clip(t * .9 + .05, 0, 1)) ** .7, .0026)
            col = C_(STRIPE, m, col)
    # 眼睛上面一道浅浅的弧
    ew = np.abs(np.hypot((P[:, 1] + .268) * .92, P[:, 2] - .728) - .052) - .0055 * smoothstep(.020, .045, P[:, 2] - .728)
    col = C_('#bfe9e5', aa(ew, .004) * (P[:, 2] > .745) * (np.abs(P[:, 0]) > .1) * .85, col)
    # 浅色的喉囊和肚皮
    d = lip_d(P)
    low = aa(d, .0026) * head
    bc = np.repeat(rgb(BELLY)[None, :], len(s), 0)
    zs = np.interp(P[:, 1], [-.43, -.36, -.26, -.10, .10, .3], [.624, .606, .570, .510, .50, .50])
    bc = C_(SHADE, aa(P[:, 2] - zs - .012 * np.cos(P[:, 0] * 14), .005), bc)
    # 竖褶：绕着肚皮上方一根看不见的轴，一片片扇开切下去的线（正面一道道往下，侧面顺着身子往后收）
    zc = np.interp(P[:, 1], _C[:_KY, 1], _C[:_KY, 2]); w = np.interp(P[:, 1], _C[:_KY, 1], _C[:_KY, 3])
    h = zc + np.interp(P[:, 1], [-.42, -.20], [.40, .24]) - P[:, 2]
    a = np.degrees(np.arctan2(np.abs(P[:, 0]) * .205 / np.maximum(w, .165), h)); rr = np.hypot(P[:, 0], h)
    for a0 in (.0, 11., 20.5, 29.5, 38.):
        bc = C_(PLEAT, aa(np.abs(a - a0) * math.pi / 180 * rr - .0028, .0018) * (1 - smoothstep(.22, .34, P[:, 1])) * smoothstep(.006, .022, np.abs(d)) * .9, bc)
    col = mix(col, bc, low[:, None])
    # 嘴缝：一条不断的深线，到嘴角往下弯一下再收掉
    e = smoothstep(CORNER - .012, CORNER + .012, P[:, 1])
    col = C_(INK, aa(np.abs(d) - .0038, .0018) * (1 - e), col)
    curl, t = line_d(P[:, 1:], [(-.292, .651), (-.274, .6495), (-.258, .656)])           # 嘴角往上翘一点点
    col = C_(INK, aa(curl - .0042 * (1 - .6 * t), .0018) * (np.abs(P[:, 0]) > .12), col)
    col = C_('#4f8f8e', aa(np.abs(d) - .0034, .0018) * e * head, col)
    for pts in ([(-.215, .610), (-.195, .632), (-.165, .637)], [(-.112, .605), (-.080, .592), (-.062, .560)]):      # 鳍根上下两道褶
        f, t = line_d(P[:, 1:], pts)
        col = C_('#4f8f8e', aa(f - .0030 * np.sin(math.pi * np.clip(t, 0, 1)) ** .5, .0018) * (np.abs(P[:, 0]) > .12) * head, col)
    return dew(ctx, col)


def dew(ctx, col, amt=1.):
    """游戏里的灯把朝下的面照成蓝紫色：先往薄荷绿那边调一点，照出来才是原画那种青绿的影子"""
    if ctx.nrm is None:
        return col
    k = smoothstep(.10, -.30, ctx.nrm[:, 2].astype(np.float64))[:, None]
    return col * (1 + k * amt * np.array((.032, .018, -.056)))


def make_body():
    """头和身子一圈 20 个点，尾巴一圈 10 个，中间一圈缝起来；身子、尾巴各摊成一整张贴图，头上放大"""
    K = 20
    sb = s_of_y(.36)
    st = np.r_[0, .010, .030, .062, .105, .155, .21, np.linspace(.27, sb, 10)]
    def ring(s, k):
        p = at_s(s)
        T, N, B = frames(np.array([at_s(max(s - .012, 0))[:3], p[:3], at_s(min(s + .012, LEN))[:3]]), up=(0, 0, 1))
        a = np.arange(k) * 2 * math.pi / k
        c, sn = np.cos(a), np.sin(a)
        g = lambda t: np.sign(t) * np.abs(t) ** (2 / 2.15)
        h = np.where(c > 0, p[4], p[5])
        return p[:3] + B[1] * (p[3] * g(sn))[:, None] + N[1] * (h * g(c))[:, None]
    # 尾巴：一圈圈的朝向顺着上一圈（不打转）
    tail = np.linspace(sb, LEN, 25)
    P = np.array([at_s(s) for s in tail])
    T, N, B = frames(P[:, :3], up=(0, 0, 1))
    a = np.arange(10) * 2 * math.pi / 10
    RT = np.array([P[i, :3] + B[i] * (P[i, 3] * np.sin(a))[:, None] + N[i] * (P[i, 4] * np.cos(a))[:, None] for i in range(len(tail))])
    R0 = np.array([ring(s, K) for s in st[:-1]])
    vr = lambda k: (.5 - np.abs(np.arange(k) / k - .5))                # 0 背脊 … .5 肚皮正中
    sgn = np.sign(np.sum((R0[-1, 5] - R0[-1, 15]) * (RT[0, 2] - RT[0, 8])))
    if sgn < 0:
        RT = RT[:, (-np.arange(10)) % 10]
    # 身子：最后一圈换成 10 个点（和尾巴第一圈一模一样）
    g = np.interp(np.arange(0, 1200) * .001, [0, .30, .42, 1.2], [1.75, 1.75, 1.0, 1.0]); gx = np.r_[0, np.cumsum(g) * .001]
    fx = lambda s: np.interp(s, np.arange(1201) * .001, gx)
    per = 1.12
    V, U, L, F = [], [], [], []
    seam = K // 2
    for i, s in enumerate(st[:-1]):
        for j in range(K + 1):
            q = (seam + j) % K
            V.append(R0[i, q]); U.append((s / LEN, vr(K)[q] if q != seam else .5)); L.append((fx(s), j / K * per))
    n0 = len(st) - 1
    # 沿着身子表面实际走了多长（鼻尖那几圈朝前，光看弧长 s 会把贴图挤扁）
    run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R0, axis=0), axis=2).mean(1))]
    gain = np.interp([(a + b) / 2 for a, b in zip(st[:-2], st[1:-1])], [0, .30, .42, 1.2], [1.6, 1.6, 1.0, 1.0])
    Lr = np.r_[0, np.cumsum(np.diff(run) * gain)]
    ic = 3                                                              # 前三圈是正对着人的嘴尖：单独一片，摊成圆盘
    for i in range(n0):
        for j in range(K + 1):
            L[i * (K + 1) + j] = (Lr[i], j / K * per)
    for i in range(ic, n0 - 1):
        for j in range(K):
            k = i * (K + 1) + j
            F.append([k, k + 1, k + K + 2, k + K + 1])
    b = len(V)
    for j in range(11):
        q = (5 + j) % 10
        V.append(RT[0, q]); U.append((sb / LEN, vr(10)[q] if q != 5 else .5)); L.append((Lr[-1] + .055, j / 10 * per))
    k = (n0 - 1) * (K + 1)
    for j in range(10):
        F += [[k + 2 * j, k + 2 * j + 1, b + j], [k + 2 * j + 1, k + 2 * j + 2, b + j + 1], [k + 2 * j + 1, b + j + 1, b + j]]
    nb = len(V)
    # 嘴尖
    tip = at_s(0)[:3] + np.array((0, -.006, .0))
    V0, U0, L0 = [tip], [(0, .25)], [(0., 0.)]
    r0 = np.linalg.norm(R0[0] - tip, axis=1)
    lq = np.concatenate([r0[None], r0 + np.cumsum(np.linalg.norm(np.diff(R0[:ic + 1], axis=0), axis=2), 0)])
    for i in range(ic + 1):
        for j in range(K):
            o = R0[i, j] - tip; o = np.array((o[0], o[2])); o = o / np.linalg.norm(o)
            V0.append(R0[i, j]); U0.append((st[i] / LEN, vr(K)[j])); L0.append(tuple(o * lq[i, j]))
    Fc = [[0, 1 + (j + 1) % K, 1 + j] for j in range(K)]
    Fc += [[1 + i * K + j, 1 + i * K + (j + 1) % K, 1 + (i + 1) * K + (j + 1) % K, 1 + (i + 1) * K + j] for i in range(ic) for j in range(K)]
    V2, U2, L2 = [], [], []
    for i in range(len(tail)):
        for j in range(11):
            q = (5 + j) % 10
            V2.append(RT[i, q]); U2.append((tail[i] / LEN, vr(10)[q] if q != 5 else .5)); L2.append((tail[i], j / 10 * .36))
    F2 = [[i * 11 + j, i * 11 + j + 1, i * 11 + j + 12, i * 11 + j + 11] for i in range(len(tail) - 1) for j in range(10)]
    c = len(V2); V2.append(at_s(LEN)[:3] + T[-1] * .012); U2.append((1, .25)); L2.append((LEN + .012, .18))
    F2 += [[c, (len(tail) - 1) * 11 + j, (len(tail) - 1) * 11 + j + 1] for j in range(10)]
    # 身子只留用到的点
    use = sorted({i for f in F for i in f}); re = {a: i for i, a in enumerate(use)}
    V, U, L = [V[i] for i in use], [U[i] for i in use], [L[i] for i in use]; F = [[re[i] for i in f] for f in F]; nb = len(V)
    out = lambda f, W: np.dot(W[f[0]] - (0, .1, .62), np.cross(np.subtract(W[f[1]], W[f[0]]), np.subtract(W[f[2]], W[f[0]])))
    if sum(out(f, V0) for f in Fc) * sum(out(f, V) for f in F[:200]) < 0:
        Fc = [f[::-1] for f in Fc]
    n2 = nb + len(V2)
    A = np.array(V + V2 + V0); FA = F + [[i + nb for i in f] for f in F2] + [[i + n2 for i in f] for f in Fc]
    vol = sum(np.dot(A[f[0]], np.cross(A[f[k]], A[f[k + 1]])) for f in FA for k in range(1, len(f) - 1))
    if vol < 0:
        F, F2, Fc = [[f[::-1] for f in g] for g in (F, F2, Fc)]
        FA = F + [[i + nb for i in f] for f in F2] + [[i + n2 for i in f] for f in Fc]
    n = mesh_n(A, FA)
    n[:, 2] = np.maximum(n[:, 2], -.30); n = unit(n)                    # 朝下的面别压得太暗（原画肚皮是很浅的）
    skin = Skin(BLUE, body_paint, shade=0)
    body = Part('body', np.array(V), F, skin=skin, bone='body', uv=np.array(U), dense=1.85)
    tl = Part('tail', np.array(V2), F2, skin=skin, bone='body', uv=np.array(U2), dense=.85)
    sn = Part('snout', np.array(V0), Fc, skin=skin, bone='body', uv=np.array(U0), dense=2.0)
    body.n, tl.n, sn.n = n[:nb], n[nb:n2], n[n2:]
    body._flat, tl._flat, sn._flat = np.array(L), np.array(L2), np.array(L0)
    for p in (body, tl, sn):
        p.w = {k: v for k, v in weights(p.uv[:, 0] * LEN).items() if v.max() > .002}
    return body, tl, sn


def surf(s, phi, out=0.):
    """身子上的一点：弧长 s、从背脊绕下来的角度 phi（度，正 = 左侧 +X）"""
    p = at_s(s)
    T, N, B = frames(np.array([at_s(max(s - .01, 0))[:3], p[:3], at_s(min(s + .01, LEN))[:3]]), up=(0, 0, 1))
    a = math.radians(phi)
    h = p[4] if math.cos(a) > 0 else p[5]
    b = B[1] * (1 if B[1][0] > 0 else -1)
    d = b * (p[3] * math.sin(a)) + N[1] * (h * math.cos(a))
    return p[:3] + d + unit(d) * out


def hard(m, part, y):
    """头上、背上的硬东西：整块跟着它底下那一处"""
    m.add(skin_w(part, s_of_y(float(np.clip(y, -.44, .4)))))


def shells(m):
    """头顶那堆海螺：中间一座大尖螺往后靠一点，脚边一左一右两只厚厚的盘螺挨着它，两侧米色小尖螺往外歪，缝里塞扇贝"""
    def paint(cols, line, stripe=None):
        n = len(cols)

        def f(ctx, col):
            T = ctx.uv[:, 0] * (len(cols) + .0)
            for i, c in enumerate(cols):
                col = C_(c, smoothstep(i - .5 - .25, i - .5 + .25, T - .5) if i else np.ones(len(T)), col)
            fr = T % 1
            col = mix(col, col * np.array((.80, .84, .83)), (smoothstep(.62, .95, fr) * .75)[:, None])
            col = C_('#ffffff', aa(np.abs(fr - .36) - .06, .05) * .35, col)
            return C_(line, aa(np.minimum(fr, 1 - fr) - .045, .02), col)
        return f
    round_ = ((0., .82), (.26, 1.02), (.72, 1.0))
    hard(m, whorl('spire0', (-.018, -.230, .742), (.008, -.222, 1.068), .118,
                  Skin(TEAL, paint([TEAL, TEAL, TEAL, '#b0ded2', CREAM, CREAM], '#4d625f'), shade=.2), tiers=5, K=10, q=.78, body=.93, p=.64, rows=round_, dense=1.35), -.20)
    for k, sx, foot, tip in ((1, 1, (.010, -.232, .728), (.188, -.170, .942)), (2, -1, (-.010, -.300, .752), (-.214, -.282, .962))):
        hard(m, whorl(f'spire{k}', foot, tip, .088,
                      Skin(CREAM, paint([CREAM, CREAM, '#fbecca', '#f3dfb6', '#f3dfb6'], '#7d6a55'), shade=.2), tiers=4, K=9, q=.74, body=.93, p=.76, rows=round_, turn=sx, dense=1.35), -.20)
    snail(m, 'snail0', (-.006, -.322, .880), (.20, -.95, .20), .080, TEAL, CREAM, turn=1, mouth=20)
    snail(m, 'snail1', (.118, -.288, .836), (.56, -.80, .12), .070, CREAM, TEAL, turn=-1, mouth=160)
    snail(m, 'snail2', (-.084, -.350, .824), (-.45, -.88, .15), .050, CREAM, TEAL, turn=1, mouth=200)
    for k, at, d, face_, size in ((0, (.140, -.252, .780), (.42, .58, .48), (.80, -.56, .22), .82), (1, (-.140, -.254, .778), (-.50, .50, .50), (-.76, -.60, .22), .82),
                                  (2, (.056, -.200, .864), (.62, .12, .80), (.52, -.76, .28), 1.0), (3, (-.056, -.202, .862), (-.62, .15, .80), (-.45, -.80, .30), 1.0)):
        fan(m, f'fan{k}', at, d, face_, size)


def snail(m, name, at, n, R, base, band, turn=1, mouth=0.):
    """盘螺：正面一圈圈螺线，外圈一条条放射的花带；背后厚厚一大块，挨着尖螺的脚。
    外圈绕一圈慢慢变大，在 mouth 那个角度（度）收回来：看得出是绕出来的"""
    M = plane(at, (0, 0, 1), n)
    K = 16
    th = np.arange(K) * 2 * math.pi / K
    g = ((turn * (th - math.radians(mouth))) / (2 * math.pi)) % 1       # 从壳口往里数，走了几成圈
    grow = 1.12 - .22 * g
    rows = [(.44, .40), (.37, .74), (.10, 1.0), (-.45, 1.02), (-1.0, .72)]
    Q = np.array([[(r * R * gr * math.cos(t), r * R * gr * math.sin(t), z * R) for t, gr in zip(th, (1 + (grow - 1) * min(1, r)))] for z, r in rows])
    rr = np.array([[.40], [.74], [1.0], [1.25], [1.6]]) * np.ones((1, K))
    uv = np.stack([rr / 2, np.repeat((th / (2 * math.pi))[None], 5, 0)], 2)
    ref = np.array([.40, .74, 1.05, 1.5, 2.0])
    f = np.array([[(ref[i] * R * math.cos(t), ref[i] * R * math.sin(t)) for t in np.r_[th, 2 * math.pi]] for i in range(5)])

    def paint(ctx, col):
        r_ = ctx.uv[:, 0] * 2; t_ = ctx.uv[:, 1] * 2 * math.pi
        g_ = (turn * (t_ - math.radians(mouth)) / (2 * math.pi)) % 1
        k = np.log(np.maximum(r_, .02) / .085) / math.log(13) * 2.6 + g_   # 对数螺线：越往外一圈越宽，从中心一直转到外圈
        d = np.abs(k - np.round(k)) * r_ * R * math.log(13) / 2.6 / .92
        u = ((t_ * 9 / (2 * math.pi)) - turn * r_ * 1.0) % 1             # 花带：一条条往外弯，越往里越细
        fr = k - np.floor(k)
        col = C_(band, aa((np.abs(u - .5) - .22) * r_ * R * .70, .003) * smoothstep(.20, .34, r_), col)
        col = mix(col, col * np.array((.80, .86, .85)), (smoothstep(.92, 1.25, r_) * .8)[:, None])
        col = mix(col, col * np.array((.84, .89, .88)), (smoothstep(.55, .95, 1 - fr) * .55 * (r_ < 1.05))[:, None])
        col = C_('#4a4340', aa(d - .0026 * np.clip(r_ * 2.2, .55, 1), .0015) * (r_ < 1.06), col)
        return col
    p = loft(name, M(Q.reshape(-1, 3)).reshape(Q.shape), Skin(base, paint, shade=.2), ends=(M(np.array([[0, 0, .50 * R]]))[0], M(np.array([[0, 0, -1.15 * R]]))[0]),
             uv=uv, flat=f, dense=1.6)
    # 正面摊成一个圆盘（中心那一点放回圆心），花纹才不会歪
    k = len(p.v) - 2
    p._flat[k] = (0, 0); p._flat[k + 1] = (0, 0)
    p.uv[k] = (0, .5); p.uv[k + 1] = (1, .5)
    back = [f_ for f_ in p.f if k + 1 in f_]                             # 背后收口的那几块盖在盘子底下，本来就看不见
    hard(m, disc_uv(p, back, k + 1), at[1])


def disc_uv(p, back, c):
    """盘螺：中心点每块三角各用各的（uv 绕圈的数跟着那块走），背后收口的点放到外面去"""
    V, U, N, L = list(p.v), list(p.uv), list(p.n), list(p._flat)
    F = []
    for f in p.f:
        f = list(f)
        for a, e in enumerate(f):
            if e >= c - 1:
                o = [i for i in f if i != e]
                V.append(p.v[e]); N.append(p.n[e])
                U.append((p.uv[e][0], .5 * (U[o[0]][1] + U[o[1]][1])))
                q = .5 * (np.array(L[o[0]]) + np.array(L[o[1]]))
                L.append(tuple(q * 1.35) if e == c else (0., 0.))
                f[a] = len(V) - 1
        F.append(f)
    r = Part(p.name, np.array(V), F, skin=p.skin, uv=np.array(U), dense=p.dense)
    r.n = np.array(N); r._flat = np.array(L)
    return r


def fan(m, name, at, d, face_, size):
    """扇贝：根在缝里，边上五个圆波浪，一条条棱"""
    M0 = plane(at, d, face_)
    a = np.linspace(-60, 60, 6)                                        # 五瓣，每瓣边上两个点
    rim = [(q, .092) for q in a] + [(q + o, .108) for q in a[:-1] for o in (7.5, 16.5)]
    pts = [(-.013, -.012), *[(r * math.sin(math.radians(t)), r * math.cos(math.radians(t))) for t, r in sorted(rim)], (.013, -.012)]
    pts = np.array(pts) * size
    M = lambda Q: M0(np.c_[Q[:, :2], Q[:, 2] + .16 * np.abs(Q[:, 1]) + 1.6 * Q[:, 0] ** 2])
    p = patch(name, pts[::-1], M, None, thick=.025 * size, mid=(0, .052 * size), dense=1.2)

    def paint(ctx, col):
        q = xy_of(ctx.uv, p.ref)
        t = np.degrees(np.arctan2(q[:, 0], q[:, 1] + .010)); r = np.hypot(q[:, 0], q[:, 1]) / size
        for x in a[1:-1]:
            col = C_('#5b9a96', aa(np.abs(t - x) * math.pi / 180 * r - .0030, .0018) * smoothstep(.016, .030, r), col)
        return C_('#eefbf7', smoothstep(.086, .106, r) * .45, col)
    p.skin = Skin('#b9e4dc', paint, shade=.2)
    hard(m, p, at[1])


def horn(m):
    """螺旋独角：三股拧成一根，点跟着股走，棱和缝都是顺的"""
    a = np.array((0, -.378, .758)); b = np.array((0, -.592, 1.028))
    L = float(np.linalg.norm(b - a)); d = (b - a) / L
    M = plane(a, d, (0, -1, -.3))
    n, K, turns = 25, 6, 2.5
    R, uv = [], []
    for i in range(n):
        t = i / n
        r = .027 * (1 - t) ** .80 + .0050
        o = [(r * (1.12 if j % 2 == 0 else .76), 2 * math.pi * (j / K + t * turns)) for j in range(K)]
        R.append([(q * math.cos(w), L * t, q * math.sin(w)) for q, w in o]); uv.append([(t, j / K) for j in range(K)])
    R = np.array(R)

    def paint(ctx, col):
        u = (ctx.uv[:, 1] * 3) % 1; u = np.minimum(u, 1 - u)              # 0 = 棱，.5 = 缝
        col = C_('#a5ddd4', smoothstep(.20, .34, u), col)
        col = C_('#7ccac4', smoothstep(.52, .12, ctx.uv[:, 0]) * .80, col)      # 越往根越青（原画就是），根和头顶分得开
        return C_('#4f8f8e', smoothstep(.40, .47, u), col)
    p = loft('horn', M(R.reshape(-1, 3)).reshape(R.shape), Skin('#e6faf4', paint, shade=.2), ends=(None, tuple(b)), uv=np.array(uv), dense=1.3)
    hard(m, p, -.36)


def crystals(m):
    """背上那一堆尖晶石：按原画的位置，中间一块最高，往后越来越小。每一面一种深浅（白、浅薄荷、深青），面和面之间一条细深线"""
    side = (('#8fd9cb', '#4fa89d'), ('#c9f3e8', '#93dccc'), ('#7ccabd', '#57b0a5'), ('#b4eadd', '#7fcfc0'), ('#f6fffc', '#a9e8da'))
    top = ('#a5e6d8', '#e4faf3', '#93dccd', '#d2f5eb', '#ffffff')
    S = 32
    img = np.full((S * 2, S * 5, 4), 255, np.uint8)
    y, x = np.mgrid[0:S, 0:S]; x = (x + .5) / S; y = (y + .5) / S          # y：行，0 = 上
    for i in range(5):
        c = rgb(side[i][0])[None, None] * (1 - smoothstep(.25, .8, y))[..., None] + rgb(side[i][1])[None, None] * smoothstep(.25, .8, y)[..., None]
        if i in (0, 2):                                                     # 斜斜一道反光
            c = c + (1 - c) * (smoothstep(.10, .06, np.abs(x * .5 + y - .62)) * .8)[..., None]
        e = np.minimum(np.minimum(x, 1 - x), y)
        img[S:, S * i:S * i + S, :3] = np.round(255 * (c + (rgb('#3f6f6b') - c) * smoothstep(.085, .035, e)[..., None]))
        h = (1 - y) * .5                                                    # 尖顶那块三角：上面收成一点
        e = np.minimum((np.minimum(x - h * 0 - (1 - y) / 2, 1 - (1 - y) / 2 - x)), (1 - y) * .8)
        c = np.repeat(np.repeat(rgb(top[i])[None, None], S, 0), S, 1)
        img[:S, S * i:S * i + S, :3] = np.round(255 * (c + (rgb('#3f6f6b') - c) * smoothstep(.075, .025, e)[..., None]))
    V, N, UV, F, Ws = [], [], [], [], []
    #       y    偏角  高    粗    往后倒 往外歪
    for y_, phi, h, r, back, out in ((.010, -12, .056, .018, .20, -.3), (.055, 6, .108, .027, .25, .05), (.090, 38, .066, .021, .15, .55), (.128, 8, .140, .036, .38, .1),
                                     (.175, 44, .054, .019, .35, .6), (.165, -34, .072, .022, .40, -.5), (.218, 20, .090, .027, .50, .3), (.245, -16, .054, .018, .60, -.2),
                                     (.270, 40, .030, .012, .5, .5), (.300, 10, .052, .017, .70, .1), (.345, 16, .036, .014, .85, .2)):
        s = s_of_y(y_)
        base = surf(s, phi, -.014)
        nrm = unit(surf(s, phi, .05) - base)
        d = unit(nrm + np.array((out * .25, back * .75, .35)))
        M = plane(base, d, (.55, -.83, .1))
        ang = [math.radians(90 - 6 + 72 * k) for k in range(5)]             # 一条棱正对着原画那个方向：左边白、右边深
        q = lambda z, rr, k: M(np.array([[rr * math.cos(ang[k % 5]), z, rr * math.sin(ang[k % 5])]]))[0]
        H = h + .014
        tip = M(np.array([[r * .18, H, 0]]))[0]
        n0 = len(V)
        for k in range(5):
            a0, a1, b0, b1 = q(0, r * .78, k), q(0, r * .78, k + 1), q(H * (.70 + .05 * (k % 2)), r, k), q(H * (.70 + .05 * ((k + 1) % 5 % 2)), r, k + 1)
            for P4, uv in (((a0, a1, b1, b0), ((0, 0), (1, 0), (1, .5), (0, .5))), ((b0, b1, tip), ((0, .5), (1, .5), (.5, 1)))):
                P4 = np.array(P4); n = unit(np.cross(P4[1] - P4[0], P4[2] - P4[0])); o = list(range(len(P4)))
                if n @ (P4.mean(0) - (base + d * ((P4.mean(0) - base) @ d))) < 0:
                    n = -n; o = o[::-1]
                i0 = len(V)
                V += list(P4); N += [unit(v - (base + d * ((v - base) @ d) * (.96 if len(P4) == 4 else .90)) + (d * r * 3 if v is P4[-1] and len(P4) == 3 else 0)) for v in P4]; UV += [((k + .03 + .94 * u) / 5, .015 + .97 * v if len(P4) == 4 else .505 + .97 * (v - .5)) for u, v in uv]
                F.append([i0 + j for j in o])
        Ws += [s] * (len(V) - n0)
    p = Part('gems', np.array(V), F, skin=None, bone='body', uv=np.array(UV), dense=1.05)
    p.n = np.array(N)
    p.img, p.img_uv = img, np.array(UV)
    p.w = {k: v for k, v in weights(np.array(Ws)).items() if v.max() > .002}
    p.bone = None
    m.add(p)


# 近处那只胸鳍的轮廓（鳍面上的坐标：y 从肩到尖，横着往后是 +），照原画的像素量出来的
FIN_ROOT, FIN_TIP = np.array((.165, -.150, .572)), np.array((.520, .056, .412))
FIN_FACE = (.30, -.62, .72)
FIN_TRAIL = [(-.040, -.03), (-.036, .03), (-.024, .075), (.000, .134), (.011, .200), (.009, .273), (.006, .330), (.007, .390), (.000, .446)]
FIN_LEAD = [(.012, -.03), (.044, .035), (.080, .080), (.116, .130), (.137, .190), (.138, .253), (.119, .318), (.083, .377), (.040, .421), (.000, .446)]
FIN_LINES = [([(.010, .070), (.024, .155), (.020, .235)], .0080), ([(.052, .095), (.062, .200), (.050, .290), (.024, .370)], .0100), ([(.082, .140), (.092, .245), (.070, .335), (.026, .418)], .0085)]


def flippers(m):
    """一对长胸鳍：平平的尖刀片，外面三道白纹；尖上带着一片薄水花，旁边一颗水珠"""
    lean = {}
    for k, sx, tip, face in (('L', 1, FIN_TIP, FIN_FACE), ('R', -1, np.array((.395, .040, .262)), (-.52, -.80, .22))):
        L = float(np.linalg.norm(tip - FIN_ROOT))
        P0 = plane(FIN_ROOT, tip - FIN_ROOT, face)
        up = lambda Q: Q[:, 2] + .40 * np.maximum(Q[:, 1] - .30, 0) ** 2 * 3 - .10 * Q[:, 1] * (1 - Q[:, 1] / .45) - 1.1 * Q[:, 0] ** 2 - 3.2 * np.maximum(.075 - Q[:, 1], 0) ** 2    # 根上慢慢沉进身子里，看不到切口
        mir = (lambda V: np.asarray(V) * np.array((sx, 1, 1)))
        M = lambda Q, P0=P0, mir=mir: mir(P0(np.c_[Q[:, :2], up(Q)]))
        pt = lambda x, y, z=0.: M(np.array([[x, y, z]], float))[0]
        mid, end = pt(0, .21), pt(0, .44)
        m.bone('fin.' + k, 'body', pt(0, 0), mid)
        m.bone('fin.tip' + k, 'fin.' + k, mid, end)
        p = blade('fin.' + k, FIN_TRAIL, FIN_LEAD, M, None, thick=.034, rim=.17, ts=np.r_[np.linspace(0, .84, 11), .92, .975, 1], dense=1.15)

        def paint(ctx, col, ref=p.ref):
            q = xy_of(ctx.uv, ref)
            col = C_('#72bfbb', smoothstep(.085, .125, q[:, 0] + .10 * np.abs(q[:, 1] - .22)) * .55, col)
            col = C_('#79c0be', smoothstep(.085, .0, q[:, 1]) * .75, col)          # 肩上那一截和身子侧面一个颜色，接得上
            for pts, w in FIN_LINES:
                d, t = line_d(q, pts)
                col = C_(STRIPE, aa(d - w * np.sin(math.pi * np.clip(t * .92 + .04, 0, 1)) ** .6, .0022), col)
            return dew(ctx, col, 1.6)
        p.skin = Skin(BLUE, paint, shade=0)
        s = smoothstep(.14, .29, xy_of(p.uv, p.ref)[:, 1])
        p.w = {'fin.' + k: (1 - s).astype(np.float32), 'fin.tip' + k: s.astype(np.float32)}
        m.add(p)
        # 水花：贴着尖的前沿往外甩出去的一片薄水
        o = np.array([(.084, .355), (.086, .385), (.070, .418), (.064, .452), (.044, .464), (.030, .478), (.006, .498), (-.012, .494), (-.014, .470), (-.002, .440), (.036, .405)])
        w = patch('splash.' + k, o, lambda Q, M=M: M(Q + np.array((0, 0, -.008))), None, thick=.009, bone='fin.tip' + k)
        w.skin = Skin('#bcdde2', lambda ctx, col, ref=w.ref: C_('#ffffff', aa(np.hypot(xy_of(ctx.uv, ref)[:, 0] - .012, xy_of(ctx.uv, ref)[:, 1] - .474) - .008), C_('#94c3cd', smoothstep(.026, .060, xy_of(ctx.uv, ref)[:, 0]) * .8, col)), shade=.15)
        m.add(w)
        c = pt(-.034, .525)
        a = np.arange(5) * 2 * math.pi / 5
        R = np.array([[c + P0.y * (sx, 1, 1) * .5 * z * .024 + (P0.x * math.cos(t) + P0.z * math.sin(t)) * (sx, 1, 1) * .0095 for t in a] for z in (-.35, .35)])
        m.add(loft('drop.' + k, R, Skin('#cbe7eb', shade=.2), ends=(c - P0.y * (sx, 1, 1) * .015, c + P0.y * (sx, 1, 1) * .013), bone='fin.tip' + k, loose=True))


# 飘带：原画里每一条的中线（像素 + 估计的前后 y）还原成身上的位置
RIBBONS = [
    ([(-0.556, -0.075, 0.405), (-0.580, -0.130, 0.376), (-0.597, -0.190, 0.290), (-0.592, -0.240, 0.191), (-0.526, -0.270, 0.111), (-0.407, -0.280, 0.066)], 0.013, [MINT, TEAL, PALE]),
    ([(-0.529, -0.110, 0.355), (-0.539, -0.155, 0.308), (-0.446, -0.200, 0.225), (-0.319, -0.225, 0.153), (-0.200, -0.235, 0.113), (-0.120, -0.240, 0.067)], 0.013, [PALE, '#c4e6e2', PALE]),
    ([(-0.428, -0.115, 0.173), (-0.314, -0.150, 0.140), (-0.183, -0.175, 0.141), (-0.070, -0.180, 0.135), (0.027, -0.180, 0.112)], 0.012, [PALE, '#c9e8e4']),
    ([(-0.172, -0.055, 0.158), (-0.072, -0.090, 0.116), (0.015, -0.120, 0.058), (0.135, -0.130, 0.049), (0.228, -0.110, 0.095), (0.294, -0.080, 0.120), (0.364, -0.060, 0.086)], 0.016, [MINT, TEAL, MINT]),
    ([(-0.131, -0.045, 0.162), (-0.085, 0.000, 0.109), (-0.042, 0.030, 0.052), (-0.002, 0.050, 0.036), (0.036, 0.060, 0.065)], 0.012, [PALE, '#c4e6e2', PALE]),
    ([(-0.234, -0.070, 0.153), (-0.241, 0.000, 0.186), (-0.189, 0.050, 0.208), (-0.123, 0.080, 0.198), (-0.064, 0.090, 0.173)], 0.012, [TEAL, DEEP]),
    ([(-0.045, 0.035, 0.146), (0.013, 0.090, 0.149), (0.048, 0.160, 0.190), (0.102, 0.220, 0.214), (0.165, 0.260, 0.195), (0.226, 0.285, 0.181), (0.254, 0.300, 0.217)], 0.013, [PALE, MINT, TEAL, DEEP]),
    ([(-0.058, 0.030, 0.148), (0.043, 0.060, 0.136), (0.132, 0.090, 0.175), (0.201, 0.120, 0.207), (0.271, 0.140, 0.210), (0.335, 0.150, 0.189)], 0.015, [MINT, PALE, MINT]),
    ([(-0.040, 0.030, 0.146), (0.109, 0.045, 0.129), (0.238, 0.080, 0.173), (0.328, 0.120, 0.161), (0.384, 0.160, 0.176), (0.425, 0.200, 0.233), (0.509, 0.240, 0.260)], 0.017, [PALE, '#c9e8e4', PALE, '#b4d3d6']),
    ([(-0.052, 0.030, 0.145), (0.169, 0.000, 0.143), (0.312, 0.000, 0.154), (0.416, 0.010, 0.128), (0.486, 0.030, 0.130), (0.546, 0.060, 0.180), (0.597, 0.090, 0.219)], 0.016, [TEAL, MINT, PALE, MINT]),
    ([(-0.067, 0.030, 0.142), (0.182, -0.030, 0.142), (0.357, -0.050, 0.135), (0.439, -0.050, 0.118), (0.501, -0.040, 0.146), (0.540, -0.020, 0.187)], 0.012, [PALE, '#b9dedb', PALE]),
]
for _i, _d in ((6, (0, .004, .004)), (7, (.002, 0, .002)), (8, (0, -.003, 0)), (9, (-.002, 0, -.003)), (10, (0, .002, -.005))):
    RIBBONS[_i][0].insert(0, tuple(np.array((-.112, -.010, .1565)) + _d))   # 尾梢那一束从尾巴里面就开始，顺着收细的尾梢露出来，接口不会剩一截切口
# 尾巴底下的小鳍和两条短带子：中线、半宽、颜色
PELVIC = [
    ([(-0.205, 0.440, 0.207), (-0.223, 0.400, 0.174), (-0.244, 0.360, 0.127)], 0.020, BLUE),
    ([(-0.248, 0.430, 0.213), (-0.334, 0.380, 0.181), (-0.427, 0.320, 0.155)], 0.009, TEAL),
    ([(-0.231, 0.420, 0.215), (-0.295, 0.370, 0.166), (-0.318, 0.330, 0.113)], 0.009, DEEP),
]


def ribbon(m, name, pts, wid, cols, s0, n=17):
    """一条飘带：扁扁的绸带，深浅一段一段换，梢上剪个小缺口；权重从接着尾巴的地方往尾梢走"""
    C, t = bend(pts, n)
    T = unit(np.gradient(C, axis=0))
    f = np.array((.50, -.72, .48))
    W = unit(np.cross(T, f)); N = np.cross(W, T)
    for i in range(1, n):                                              # 不许忽然翻面
        if W[i] @ W[i - 1] < 0:
            W[i], N[i] = -W[i], -N[i]
    w = wid * 1.16 * np.interp(t, [0, .08, .30, .75, .92, 1], [.52, .62, .76, .84, .92, 1.04])
    R = np.stack([C - W * w[:, None], C + W * w[:, None], C - N * .0042], 1)
    R[-1, 0] += T[-1] * .024                                           # 梢上斜着剪一刀
    R[-1, 1] -= T[-1] * .006
    def paint(ctx, col):
        u = ctx.uv[:, 0]
        for i, c in enumerate(cols[1:]):
            b = (i + 1) / len(cols)
            col = C_(c, smoothstep(b - .16, b + .16, u), col)
        return col
    p = loft(name, R, Skin(cols[0], paint, shade=0), ends=(None, tuple(R[-1, 2] - T[-1] * .001)), uv=np.stack([np.repeat(t[:, None], 3, 1), np.tile([0, 1 / 3, 2 / 3], (n, 1))], 2))
    # 法线自己给：正面平平地朝外，两条边再往旁边撇一点（描边才包得住）
    k = np.argmin(((p.v[:, None] - R.reshape(1, -1, 3)) ** 2).sum(2), 1); i, j = k // 3, k % 3
    p.n = np.where((j == 2)[:, None], -N[i], unit(W[i] * np.where(j == 0, -1., 1.)[:, None] + .5 * N[i] + .4 * T[i] * (i == n - 1)[:, None]))
    s = s0 + (max(LEN - s0, .02)) * p.uv[:, 0]
    p.w = {k: v for k, v in weights(s).items() if v.max() > .002}
    p.bone = None
    m.add(tape(p))


def ribbons(m):
    for i, (pts, wid, cols) in enumerate(RIBBONS):
        ribbon(m, f'ribbon{i}', pts, wid, cols, float(near_s(np.array(pts[:1], float))[0]), n=(17, 16, 14, 19, 14, 15, 19, 17, 21, 19, 17)[i])


def tail_fins(m):
    """尾巴底下：一片带白纹的小圆鳍，两条短短的青色小带子"""
    s = s_of_y(.40) + .16
    c = at_s(s)[:3]
    for i, (pts, wid, cols) in enumerate(PELVIC):
        p = np.array(pts, float)
        d = p[-1] - p[0]; L = float(np.linalg.norm(d))
        M0 = plane(p[0], d, (.50, -.72, .48))
        mid = M0.inv(p[1][None])[0, 0]
        M = lambda Q, M0=M0, L=L, mid=mid: M0(np.c_[Q[:, 0] + 4 * mid * (Q[:, 1] / L) * (1 - Q[:, 1] / L), Q[:, 1:]])
        left = [(-wid * .55, -.01), (-wid, L * .45), (-wid * (.95 if i == 0 else .55), L * .8), (0, L)]
        right = [(wid * .55, -.01), (wid, L * .45), (wid * (.95 if i == 0 else .55), L * .8), (0, L)]
        b = blade(f'pelvic{i}', left, right, M, None, thick=.014, n=7, rim=.25)

        def paint(ctx, col, ref=b.ref, L=L, i=i):
            q = xy_of(ctx.uv, ref)
            if i == 0:
                for y in (.30, .52, .74):
                    col = C_(STRIPE, aa(np.abs(q[:, 1] - L * y + q[:, 0] * .5) - .0050, .002), col)
            return C_(DEEP, smoothstep(L * .5, 0, q[:, 1]) * .5, col)
        b.skin = Skin(cols, paint, shade=.2)
        m.add(skin_w(b, s))


def eye_img(side=1, size=128):
    """琥珀色的眼睛：深色外圈、上眼线厚一点、两点高光"""
    cv = VectorCanvas(size, size, aa=4)
    s = 1.0 if side >= 0 else -1.0
    eye = cv.sd_curved_poly([(s * x, y) for x, y in ((-.84, -.12), (-.52, .48), (.05, .68), (.58, .48), (.86, .06), (.56, -.46), (.00, -.66), (-.56, -.50))])
    cv.fill(eye, '#6b4a34')
    cv.push_clip(eye)
    cv.fill(cv.sd_ellipse(s * .74, -.06, .10, .22), '#d9cfc2', soft=.04)          # 眼角露一点点眼白
    cv.fill(cv.sd_ellipse(-s * .06, .02, .74, .74), '#a4682f')
    cv.fill(cv.sd_ellipse(-s * .06, -.02, .68, .68), '#dc9a4c')
    cv.fill(cv.sd_ellipse(-s * .06, -.36, .60, .40), '#ffe7a6', soft=.22)
    cv.fill(cv.sd_ellipse(-s * .06, .00, .29, .38), '#5f3c25', soft=.05)
    cv.fill(cv.sd_ellipse(-.24, .26, .20, .20), '#ffffff')
    cv.fill(cv.sd_ellipse(.26, -.22, .10, .10), '#ffffff')
    cv.pop_clip()
    cv.stroke(eye, INK, width=.095)
    cv.stroke_curve([(s * x, y) for x, y in ((-.90, -.08), (-.50, .58), (.05, .76), (.58, .57), (.92, .12))], INK, w0=.09, w1=.09, taper=.3, samples=24)
    return cv.render()


def lid_img(kind, side=1, size=128):
    """眼皮：和周围皮一样的青色一片，上面画闭眼 / 挤眼 / 转晕"""
    cv = VectorCanvas(size, size, aa=4)
    s = 1.0 if side >= 0 else -1.0
    cv.fill(cv.sd_ellipse(0, 0, 1.6, 1.6), BLUE)
    if kind == 'blink':
        cv.stroke_curve([(-.66, .06), (-.30, -.26), (.08, -.34), (.44, -.22), (.68, .08)], INK, w0=.10, w1=.10, taper=.3, samples=24)
    elif kind == 'hit':
        cv.stroke_curve([(-s * .62, .50), (-s * .05, .24), (s * .50, .00)], INK, w0=.16, w1=.16, taper=.15, samples=8)
        cv.stroke_curve([(s * .50, .00), (-s * .05, -.24), (-s * .62, -.48)], INK, w0=.16, w1=.16, taper=.15, samples=8)
    else:
        pts = [(math.cos(t) * .10 * t / 1.7, math.sin(t) * .10 * t / 1.7) for t in np.linspace(.5, 11.6, 60)]
        pts = [(x * 1.22, y * 1.22) for x, y in pts]
        cv.stroke_curve(pts, INK, w0=.11, w1=.11, taper=.15, samples=2)
    return cv.render()


def face_(m, body):
    s = s_of_y(-.300)
    at = surf(s, 78)
    d = unit(surf(s, 78, .06) - at + np.array((0, -.020, -.004)))
    W, H_ = .073, .066
    eye = project_patch(body, at, size=(W, H_), direction=d, nx=5, ny=5, offset=.0045, img=eye_img(1), name='eye.L', bone='head', disc=True)
    ax = np.array((at[0], at[1] - .034, 0)); c_, s_ = math.cos(math.radians(11)), math.sin(math.radians(11))

    def turn_(q):                                                    # 绕前眼角那根竖线往前转 11 度：正面也看得见两只眼睛
        o = q.v - ax; v0 = np.asarray(q.v, float)
        e = v0 - v0.mean(0); e -= np.outer(e @ d, d); e = np.linalg.norm(e, axis=1)
        k = smoothstep(.70, .97, e / e.max())[:, None]                # 最外一圈还贴在脸上：从背后看不到翘起来的边
        q.v = (ax + np.stack([o[:, 0] * c_ + o[:, 1] * s_, -o[:, 0] * s_ + o[:, 1] * c_, o[:, 2]], 1)) * (1 - k) + (v0 - d * .0065) * k
        if q.n is not None:
            n = q.n; q.n = np.stack([n[:, 0] * c_ + n[:, 1] * s_, -n[:, 0] * s_ + n[:, 1] * c_, n[:, 2]], 1)
        return q
    turn_(eye)
    other = eye.mirrored(name='eye.R'); other.img = eye_img(-1)
    m.add([eye, other])
    T = np.array((0, at[1], at[2])); Hd = T + (0, .045, 0)
    for bone, kind, stem, off in (('lid.L', 'blink', 'lid', .0085), ('prop.hit', 'hit', 'face_hit', .0095), ('prop.faint', 'faint', 'face_faint', .0100)):
        a = project_patch(body, at, size=(W * 1.10, H_ * 1.12), direction=d, nx=4, ny=4, offset=off + .0015, img=lid_img(kind, 1), name=stem + '.L', bone=bone, disc=True)
        turn_(a)
        b = a.mirrored(name=stem + '.R'); b.img = lid_img(kind, -1)
        if bone == 'lid.L':
            b.bone = 'lid.R'
            m.bone('lid.L', 'head', Hd, T); m.bone('lid.R', 'head', Hd, T)
        else:
            b.bone = bone
            m.bone(bone, 'head', Hd, T)
        for p in (a, b):
            p.v = Hd + .5 * (p.v - T)
        m.add([a, b])




def moves(m, J):
    """游：身子放平、长尾朝后伸开，上下打水，胸鳍划水；晕倒：趴到地上，尾巴和飘带一起摊平"""
    from mathutils import Quaternion, Vector
    rest = [Vector(unit(J[i + 1] - J[i])) for i in range(NT)]
    chain = lambda D, q0: [q0] + [q0 := D[i - 1].rotation_difference(D[i]) @ q0 for i in range(1, NT)]
    R0 = chain(rest, Quaternion())

    def lay(p, aim, wave, q=1., twist=0.):
        """六节尾巴各朝 aim 那边伸（q = 伸开了几成），wave = 每节另外上下摆几度，twist = 到尾梢一共拧几度。
        一节接一节顺着转过去，中间不打拧"""
        D = [Vector(a).normalized() for a in aim]
        A = chain(D, rest[0].rotation_difference(D[0]))
        prev = Quaternion()
        for i, b in enumerate(TAILS):
            W_ = Quaternion(D[i], math.radians(twist) * (i + 1) / NT) @ A[i] @ R0[i].inverted()
            W_ = Quaternion((1, 0, 0), math.radians(wave[i]) * q) @ Quaternion().slerp(W_, q)
            ax, an = (prev.inverted() @ W_).to_axis_angle()
            p.rad(b, (tuple(ax), an))
            prev = W_

    def flat_twist(aim, up, flat):
        """尾梢那一节要拧几度，飘带原来的 flat 方向才朝上（摊平在地上）"""
        D = [Vector(a).normalized() for a in aim]
        W_ = chain(D, rest[0].rotation_difference(D[0]))[-1] @ R0[-1].inverted()
        v = W_ @ Vector(flat); d = D[-1]
        v = (v - d * v.dot(d)).normalized(); u = (Vector(up) - d * Vector(up).dot(d)).normalized()
        return math.degrees(math.atan2(v.cross(u).dot(d), v.dot(u)))

    SW = [(0, .88, -.46), (0, .96, -.28), (0, 1, -.08), (0, 1, .03), (0, 1, .04), (0, 1, .02)]
    TW = flat_twist(SW, (0, 0, 1), (0, -.64, .77))

    def swim(p, u):
        t = 2 * math.pi * u
        lay(p, SW, [a * math.sin(t - i * .9) for i, a in enumerate((6, 10, 13, 15, 17, 19))], 1., TW)
        p('body', (X, 5 + 3 * math.sin(t + .8)))
        p('head', (X, -4 - 2.5 * math.sin(t + 1.4)))
        for k, sg in (('L', 1), ('R', -1)):
            p('fin.' + k, (Y, -sg * (8 + 20 * math.sin(t))), (Z, sg * (-6 + 10 * math.cos(t))))
            p('fin.tip' + k, (Y, -sg * 12 * math.sin(t - 1.0)))

    ROLL = 24.

    def faint(cw):
        """先晃一晃，往下沉、歪着趴到地上，弹一小下；长尾在身后弯弯地贴着地，飘带也摊平"""
        for b in list(cw._data):
            if not b.startswith(('lid', 'prop')):
                cw._data.pop(b)
        N = cw.span + 1
        back = Quaternion((0, 1, 0), -math.radians(ROLL))                # 身子歪了多少，尾巴就往回转多少，才平贴着地
        aim = [tuple(back @ Vector(v)) for v in ((-.05, .98, -.16), (-.26, .96, -.05), (-.50, .86, .0), (-.72, .69, .0), (-.88, .46, .0), (-.98, .18, .0))]
        tw = flat_twist(aim, back @ Vector((0, 0, 1)), (0, -.64, .77))
        for f in range(1, N + 1):
            p = P_(cw, f)
            q = min(max((f - 6) / 15., 0), 1) ** 1.9                       # 沉下去：先慢后快
            b = math.sin(math.pi * min(max((f - 21) / 7., 0), 1))
            sway = math.sin(math.pi * min((f - 1) / 9., 1)) * (1 - q)
            p('root', (Y, ROLL * q - 7 * sway - 2.5 * b), (X, 3 * sway), loc=(0, 0, 0))
            p('body', (X, -2 * q))
            p('head', (X, 5 * q - 5 * sway + 2 * b), (Z, -5 * q))
            lay(p, aim, [0] * NT, q, tw)
            for k, sg in (('L', 1), ('R', -1)):
                u = (24 if sg > 0 else 12) * q + 8 * sway + 5 * b          # 下面那只摊在地上，上面那只搭下来
                p('fin.' + k, (Y, -sg * u), (Z, sg * 16 * q))
                p('fin.tip' + k, (Y, -sg * ((4 if sg > 0 else 8) * q + 3 * b)))
        _settle(cw, list(range(1, N + 1)), lambda u: .035 * (1 - min(max((u * cw.span - 5) / 15., 0), 1)) + .002 + .03 * math.sin(math.pi * min(max((u * cw.span - 20) / 7., 0), 1)))

    def lift(cw, low):
        """整条动作最低点低于 low 的话整只抬高（一直抬着不变，不会一颤一颤）"""
        mz = measure(cw)
        if mz >= low:
            return
        up = low - mz
        loop = cw.name in ('idle', 'walk', 'run')
        for f in range(1, cw.span + 2):
            rec = cw._slot('root', f)
            v = cw.info._inv3['root'] @ Vector((0, 0, up if loop else up * math.sin(math.pi * min(max((f - 1) / cw.span, 0), 1)) ** .5))
            rec['l'] = tuple(a + b for a, b in zip(rec['l'], v))

    def fix(cw):
        # 尾巴本来是绕圈的：标准动作里绕竖轴的大摆会让圈互相穿，改成小幅的上下、左右轻摆
        T = {'idle': (2, 4), 'walk': (2, 6), 'run': (3, 8), 'attack': (1, 7), 'cast': (2, 6), 'hit': (2, 5), 'happy': (3, 8)}
        if cw.name in T:
            n, amp = T[cw.name]
            loop = cw.name in ('idle', 'walk', 'run')
            for i, b in enumerate(TAILS):
                cw._data.pop(b, None)
                step = {'idle': 9, 'walk': 4, 'run': 3}.get(cw.name, 4)
                for f in sorted(set(range(1, cw.span + 2, step)) | {cw.span + 1}):
                    u = (f - 1) / cw.span
                    env = 1. if loop else math.sin(math.pi * u)
                    ph = 2 * math.pi * n * u - i * .75
                    cw.set(f, b, rot=[(Z, math.radians(amp * .58 * env * math.sin(ph))), (X, math.radians(amp * .5 * env * math.cos(ph)))])
            for b in ('fin.R', 'fin.tipR'):                              # 右边那只鳍底下就是尾巴：划得小一点，不碰到
                for rec in cw._data.get(b, {}).values():
                    rec['q'] = tuple(Quaternion().slerp(Quaternion(rec['q']), .45))
            lift(cw, .012)
        if cw.name == 'faint':
            faint(cw)
    return clips(m, {'swim': (36, True, 12, swim, lambda u: .10 + .02 * math.sin(2 * math.pi * u))}, fix=fix)


def measure(cw):
    """这条动作从头到尾最低到多少（按做好的网格一帧一帧量）"""
    import bpy
    from kit import anim as A
    info = cw.info
    if info.mesh_obj is None:
        return 0.
    ad = info.arm.animation_data; prev = ad.use_nla if ad else True
    if ad:
        ad.action = None; ad.use_nla = False
    dg = bpy.context.evaluated_depsgraph_get(); low = 9.
    for f in range(1, cw.span + 2, 2):
        for pb in info.arm.pose.bones:
            pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0); pb.scale = (1, 1, 1)
        A._apply_frame_pose_live(info, cw, f)
        low = min(low, A._eval_mesh_min_z(info, dg))
    if ad:
        ad.use_nla = prev
    return low


def build():
    m = Mon('tidewhale', gait='swim', hover=.035, energy=.75, tail_wag=.35, habit='look', attack_style='lunge')
    m.bone('body', None, (0, .09, .575), (0, -.14, .614))
    m.bone('head', 'body', (0, -.14, .614), (0, -.44, .655))
    J = [at_s(s)[:3] for s in S_T]
    for i, b in enumerate(TAILS):
        m.bone(b, TAILS[i - 1] if i else 'body', J[i], J[i + 1])
    body, tl, sn = make_body()
    m.add([body, tl, sn])
    face_(m, body)
    shells(m)
    horn(m)
    crystals(m)
    flippers(m)
    ribbons(m)
    tail_fins(m)
    return moves(m, J)
