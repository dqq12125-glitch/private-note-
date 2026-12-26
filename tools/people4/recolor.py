# 回声岛 · 换色的人：同一位岛民的母版（art/people4/<原来的>.glb）按零件换颜色，做出另一位
#   python -X utf8 tools/people4/recolor.py [新名字 …] [--publish] [--draw 目录]
#     不写名字 = 表里原来那位的母版已经有了的全部；--publish 做完接着跑 publish.js --force、出验收图（card.js）
#     --draw 目录：不碰母版，拿原画试这张表（原来那位的原画 → 换色 → 和新人自己的原画比），母版还没做好的先这样验颜色
# 原画（art/people/cut/<新名字>.png）和原来那位逐像素同一张线稿，只有布的颜色不一样，所以换贴图就能对上原画。
# 和老的 tools/people3d/recolor.py 不同：老的按色相整张图地换，嘴唇、脸红、指尖、头发会跟着变；这里
#   · 母版的 .json 记着每个零件有几个三角形，索引又是照这个顺序写的 → 贴图上每个像素知道自己是哪个零件
#   · 只换表里点名的零件；脸、眼睛、嘴、皮肤、手、眉毛（LOCK）谁写了都不换（要换眼珠、眉毛写 EYES），头发（HAIR）点了名才换；零件里别的颜色（白边、金扣子、露出来的皮肤）按色相挡掉
#   · 颜色写两档：亮面、暗面，都从两张原画的同一块地方量的（十六进制）；线条保持原来的深浅，只让色相跟着布走
#   · 描边颜色（COLOR_0 的 R B A，kit/pexport.py 的 _ink）照新颜色重算
# 不换形状：发型、眼镜、包这些和原来那位不一样的，换色给不了，要另外建
import colorsys, io, json, os, re, struct, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_dilation, distance_transform_edt, find_objects, gaussian_filter, label
from scipy.spatial import ConvexHull

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.normpath(os.path.join(HERE, '..', '..')); OUT = os.path.join(ROOT, 'art', 'people4')
# 母版先找本仓库的 art/people4，再找隔壁工作树（母版不进仓库，谁建的在谁那里）
FROM = [p for p in (os.environ.get('ECHO_BASE4'), OUT, os.path.join(ROOT, '..', 'mon', 'art', 'people4'), 'C:/Claude/wt/mon/art/people4') if p]
CUT = os.environ.get('ECHO_CUT', 'C:/Claude/echo-island/art/people/cut')

LOCK = re.compile(r'^(face|ear(_r)?$|jaw|brow|nape|neck$|neckfill|hand|finger|thumb|shin|knee|arm(_r)?$|stock|glasses|temple)')
HAIR = re.compile(r'^(hair|bun|bang|fringe|lock|earlock|tress|pony(?!band)|tail(?!or)|braid|ahoge|sprig|swoop|flick|wisp|beard|mous)')     # 头发：点了名才换
ACC = re.compile(r'^(bag|pack|strap|shoulder|webbing|clip|zip|boot|shoe|sole|sandal|sock|lace|knot|bow[ab]|bowt|belt|buckle|glove|goggle|watch|under)')     # 写 '*' 的规矩不碰这些：要换就点名
JACKET = r'^(jacket|lapel|collar|flap|sleeve|cuff|cbutton)'
# 名字: (原来那位, [(零件名的正则, 原画亮面, 原画暗面, 新亮面, 新暗面[, 另外的]), …])；正则写 '*' = 照颜色自己认：
#   没锁住、不是包和鞋（ACC）的零件，一大半是这个颜色的才算，一个零件只归一条规矩。母版做好了先看打印出来的零件名对不对，再看验收图；认错了就改成点名
#   另外的：light='#…' 比亮面还浅的地方用这个颜色（开衫贴图上画着披肩的流苏，流苏要跟披肩）
#           free=1     这几个零件名字像皮肤（LOCK）、其实是头发：探子后脖子上那两绺叫 nape
#           even=.85   前后两面深浅差太多的拉平几成（奶奶的侧面、背面原画把裙子画成了深色；换色的人只有正面图，转过去还得是同一条裙子）
VAR = {
  'kid2':      ('kid',      [(r'^(shirt|sleeve|neckband)', '#f1cd72', '#d2a356', '#8ccfab', '#72b58e')]),
  'kidF2':     ('kidF',     [(r'^(sweater|neckband|hemband|sleeve|cuff)', '#f1b4b4', '#d08a8e', '#f1e0a5', '#d0bc79'), (r'^(skirt|pelvis)', '#9676a1', '#7e5f88', '#688982', '#54746d'),
                (r'^tie[ab]', '#9a7076', '#7e5a60', '#9a8c66', '#7e6b55')]),
  'student2':  ('student',  [(JACKET, '#3e526f', '#313e55', '#804754', '#623740'), (r'^(pelvis|leg)', '#363c4b', '#292d3b', '#563e42', '#432e32')]),
  'studentF2': ('studentF', [(JACKET + r'|^(skirt|waist)', '#3e506d', '#2e3a51', '#4a7865', '#37594d'), (r'^tights', '#383d4e', '#2c3142', '#40564e', '#324841')]),
  'grannyT':   ('granny',   [(r'^(cardigan|neckband|hemband|cb\d|sleeve|cuff)', '#c2a8c3', '#a085a2', '#9eb9ac', '#7c9a8b', dict(light='#d5cad8')),
                (r'^skirt', '#75779e', '#626083', '#6c966b', '#587c5a', dict(even=.95))]),      # 披肩两张原画是同一条；画上褶子发绿是老换色漏过去的，不跟
  # 原画上的 momC 是长直发、蓝连衣裙、棕腰带：那是 momR，不是穿围裙、烫短发的 mom（谜题里她自己说「我的裙子是蓝色的，不是红色的」）
  'momC':      ('momR',     [('*', '#be5349', '#9f413a', '#4f7bbe', '#3f659f')]),
  'uncle':     ('dadB',     [('*', '#597592', '#435873', '#5c926a', '#467353')]),
  # tourB 的脸、圆眼镜、乱头发是 spy（探子）的，不是大胡子 tourA 的
  'tourB':     ('spy',      [('*', '#b7c29e', '#959c7e', '#d9af6d', '#af8854'), (r'^cap', '#c86256', '#a34a42', '#5683c7', '#4369a3'), (r'^(hair|bang|tuft|nape)', '#846b79', '#523c45', '#766c5a', '#474039', dict(free=1)), (r'^(hair|bang|tuft)', '#c86256', '#a34a42', '#524b40', '#3f3930')]),   # 最后一条：头发贴图上沿沾着一条帽子的红，改成头发的颜色（改成蓝的，帽子底下会有一圈发紫的边）。帽檐底下刘海上几个小蓝方块是底版的网格穿出来的，spy 也有，换色改不掉。帽子要点名：写 '*' 会把棕背包也认成红布（背包两张原画是同一个）
  'swimmer2':  ('swimmer',  [('*', '#69b7dc', '#4d8bb0', '#ee7b78', '#be5e59'), ('*', '#36587e', '#274264', '#88473e', '#6c372e'), (r'^(boot|shoe|sandal|sole|strap|heel_strap|anchor)', '#3c4456', '#2c2c37', '#5b4643', '#392d2c')]),
  'swimmerF2': ('swimmerF', [(r'^(suit|stand_collar|sleeve|wrist)', '#f28c84', '#d36e6a', '#86d5da', '#6dbabe')]),      # 点名：橙头发、脚趾和珊瑚红色相一样，写 '*' 会跟着变青；缝线、皮筋两张原画是同一个颜色
  'skier2':    ('skier',    [('*', '#c4544a', '#9b3d38', '#507ac4', '#3d619b')]),
  'skierF2':   ('skierF',   [('*', '#6fbcbc', '#59989e', '#a47cb4', '#8b6596'), (r'^(strap|tab)(_r)?$', '#354051', '#242c3e', '#634b67', '#483650')]),      # 袖口的魔术贴：母版上是藏青，照母版自己的颜色认
  'scientistF2': ('scientistF', [('*', '#cde2d2', '#a4baad', '#dcc6e2', '#b69dba')]),
  'rangerF2':  ('rangerF',  [(r'^(hat|brim|crown)', '#8c845a', '#706948', '#528292', '#446870'), ('*', '#94966e', '#6d6f4f', '#688b9e', '#4b6675'), ('*', '#53543f', '#3d3e2d', '#3c4f59', '#2a3941')]),
}
# 眼珠换色：名字: [('iris', 原画上原来的, 原画上新的[, 颜色浓几成]), ('hair', 原来的, 新的)]。脸还是锁着的，只动眼珠那两个圆里原来颜色的像素（'hair' = 画在脸上的眉毛、鬓角，跟着头发换）：
#   转色相，浓淡、明暗按两张原画的比例走；白的高光、黑的瞳仁、眼白、睫毛本来就没有这个色相，动不到，外面那圈深边跟着变成深的新颜色（见 iris()）
EYES = {
  'kidF2':     [('iris', '#765e82', '#526d66', .72)],
  'tourB':     [('iris', '#836b7a', '#766c5a'), ('hair', '#695460', '#5e5646')],      # 眉毛：原画换色时漏了，还带着点紫；头发都不紫了，眉毛跟头发
  'skierF2':   [('iris', '#5d7d8a', '#716a92', .9)],      # 原画是蓝、紫的点子混在一起（老换色漏的），取中间
  'rangerF2':  [('iris', '#606a5a', '#58606e')],
}

# —— 颜色：OKLab ——
_A = np.array([[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]])
_B = np.array([[.2104542553, .7936177850, -.0040720468], [1.9779984951, -2.4285922050, .4505937099], [.0259040371, .7827717662, -.8086757660]])
assert abs(_A.sum(1) - 1).max() < 1e-6 and abs(_B.sum(1) - [1, 0, 0]).max() < 1e-6      # 灰的必须还是灰的（抄错过一个数，白袜子变成了橄榄绿）
def lab(rgb):
    rgb = np.asarray(rgb, float); l = np.where(rgb <= .04045, rgb / 12.92, ((rgb + .055) / 1.055) ** 2.4); return np.cbrt(l @ _A.T) @ _B.T
def rgb(L):
    l = np.clip((np.asarray(L, float) @ np.linalg.inv(_B).T) ** 3 @ np.linalg.inv(_A).T, 0, 1); return np.where(l <= .0031308, l * 12.92, 1.055 * l ** (1 / 2.4) - .055)
hx = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)]) / 255
tohex = lambda c: '#%02x%02x%02x' % tuple(int(v) for v in np.round(np.clip(c, 0, 1) * 255))
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
hue = lambda P: np.degrees(np.arctan2(P[..., 2], P[..., 1])); chroma = lambda P: np.hypot(P[..., 1], P[..., 2]); turn = lambda a, b: (a - b + 180) % 360 - 180

def family(P, F):
    """这些像素有多像「这块布」：色相对得上；太灰太浅的（白边、反光）不算，深的（褶子、线）算"""
    C, r = chroma(P), P[..., 0] / F[0]; cf = max(chroma(F), .012); near = 1 - step(30, 52, np.abs(turn(hue(P), hue(F))))
    grey = step(.12, .38, C / cf)                                                                       # 灰到看不出色相
    return np.clip(near * grey + (1 - grey) * (1 - step(1.0, 1.18, r)), 0, 1) * (1 - step(1.35, 1.6, r) * (1 - grey * near))

def tones(P, w, F):
    """贴图上这块布的亮面：最常见的那个深浅。母版的颜色和原画差一点，按贴图自己的亮面对；
    只在原画那个深浅的附近找：压在上衣底下的裙腰、包后面的背，贴图上是一大块落影，不能当成亮面"""
    m = (w > .6) & (np.abs(P[:, 0] / F[0] - 1) < .18)
    if m.sum() < 40: return None
    Q = P[m]; h, e = np.histogram(Q[:, 0], 60, (0, 1)); h = np.convolve(h * (np.arange(60) + 6), [1, 2, 3, 2, 1], 'same'); c = (e[h.argmax()] + e[h.argmax() + 1]) / 2
    return np.median(Q[np.abs(Q[:, 0] - c) < .035], 0)

def paint(P, w, B, rule, q=1.0):
    """P 贴图像素（OKLab），B 这块布在贴图上的亮面，q 这个方向上的亮面是 B 的几成 → 新颜色"""
    f1, f2, t1, t2 = (lab(hx(c)) for c in rule[1:5]); r = P[:, 0] / (B[0] * q); rs = min(.93, f2[0] / f1[0]); X = [0, rs * .55, rs, 1]; lt = (rule[5] if len(rule) > 5 else {}).get('light')
    T = np.stack([np.interp(r, X + ([1.03, 1.10, 1.3] if lt else [1.3]), [0, t2[k] * (.55 if not k else .72), t2[k], t1[k]] + ([t1[k], lab(hx(lt))[k], lab(hx(lt))[k] * (1.06 if not k else .7)] if lt else [(min(.97, t1[0] * 1.24) if not k else t1[k] * .7)])) for k in range(3)], -1)
    ln = 1 - step(rs * .5, rs * .8, r); T[:, 0] = T[:, 0] * (1 - ln) + np.minimum(T[:, 0], P[:, 0] * 1.04) * ln      # 线：不比原来浅
    k = np.clip(chroma(P) / (max(chroma(B), .012) * np.clip(r, .45, 1)), 0, 1.2); k = k * (1 - ln) + np.maximum(k, .55) * ln; k = k ** .7; k = np.where(np.asarray(q) < .97, np.maximum(k, .94 * w), k)   # 本来就灰一点的地方，换完也灰一点；拉平的那几面颜色也补足
    a = np.radians(np.clip(turn(hue(P), hue(B)), -18, 18) * .35 * (chroma(P) > .02)); x, y = T[:, 1] * k, T[:, 2] * k
    N = np.stack([T[:, 0], x * np.cos(a) - y * np.sin(a), x * np.sin(a) + y * np.cos(a)], -1); w = w[:, None]; return P * (1 - w) + N * w

def ink(q):
    """描边颜色：和 kit/pexport.py 的 _ink 一样，从零件的贴图取中间色压深"""
    q = q[q.mean(-1) >= np.median(q.mean(-1)) * .85]; h, s, v = colorsys.rgb_to_hsv(*(float(x) for x in np.median(q, 0)))
    if s < .14: h, s = .055, .30 + s
    else: s = min(1, .50 + s * .42); h = .045 + (h - .045) * .35 if h < .20 else h
    return np.asarray(colorsys.hsv_to_rgb(h, s, .13 + .17 * v * v))

def level(F, P3, UV, use, cut, tex, B, H):
    """绕着身子一圈，每个方向上这块布的亮面有多亮（和 B 比）→ 贴图上每个像素一个数"""
    t = np.concatenate([F[cut[i]:cut[i + 1]] for i in use]); c = P3[t].mean(1); u = UV[t].mean(1); P = lab(tex[np.clip((u[:, 1] * H).astype(int), 0, H - 1), np.clip((u[:, 0] * H).astype(int), 0, H - 1)]); az = np.arctan2(c[:, 0] - np.median(P3[t][..., 0]), c[:, 2] - np.median(P3[t][..., 2]))
    n = 36; b = ((az / (2 * np.pi) + .5) * n).astype(int) % n; ok = family(P, B) > .5; v = np.array([np.percentile(P[(b == i) & ok, 0], 75) / B[0] if ((b == i) & ok).sum() > 5 else 1 for i in range(n)]); v = sum(np.roll(v, k) * a for k, a in ((-2, .1), (-1, .2), (0, .4), (1, .2), (2, .1))).clip(.4, 1)
    pos = (az / (2 * np.pi) + .5) * n - .5; q = np.interp(pos, np.arange(-1, n + 1), np.concatenate([v[-1:], v, v[:1]])); im = Image.new('F', (H, H), 0); g = ImageDraw.Draw(im)
    for tri, k in zip(UV[t] * H - .5, q): g.polygon([tuple(p) for p in tri], fill=float(k), outline=float(k))
    im = np.asarray(im); m = (im > 0).astype(float); s = max(1, H / 340); return np.where(m > 0, gaussian_filter(im, s) / np.maximum(gaussian_filter(m, s), 1e-6), 1.0), v.min()

def iris(tex, F, P3, UV, rules, H):
    """换眼珠。脸的三角形画回贴图 → 每个像素在脸上哪儿（左右、高低）；原来那个颜色的像素连成一块一块的，左右对称、一样高、又圆的一对是眼珠。
    圆的里面补满（瞳仁、高光）、往外放一圈（深边），只在这里面转色相。返回 (新贴图, 动过的地方)"""
    xyz = np.zeros((H, H, 3)); on = np.zeros((H, H), bool); q = UV[F] * H - .5                       # 一个三角形一个三角形地填位置
    for t, p in zip(q, P3[F]):
        x0, y0 = np.maximum(np.floor(t.min(0)).astype(int), 0); x1, y1 = np.minimum(np.ceil(t.max(0)).astype(int) + 1, H); d = (t[1, 1] - t[2, 1]) * (t[0, 0] - t[2, 0]) + (t[2, 0] - t[1, 0]) * (t[0, 1] - t[2, 1])
        if x1 <= x0 or y1 <= y0 or abs(d) < 1e-9: continue
        yy, xx = np.mgrid[y0:y1, x0:x1]; a = ((t[1, 1] - t[2, 1]) * (xx - t[2, 0]) + (t[2, 0] - t[1, 0]) * (yy - t[2, 1])) / d; b = ((t[2, 1] - t[0, 1]) * (xx - t[2, 0]) + (t[0, 0] - t[2, 0]) * (yy - t[2, 1])) / d
        k = (a > -.01) & (b > -.01) & (a + b < 1.01); xyz[y0:y1, x0:x1][k] = (a[..., None] * p[0] + b[..., None] * p[1] + (1 - a - b)[..., None] * p[2])[k]; on[y0:y1, x0:x1] |= k
    L = lab(tex); front = on & (xyz[..., 2] > np.percentile(P3[np.unique(F), 2], 40)); wide = np.ptp(P3[np.unique(F), 0]); done = np.zeros((H, H)); new = L.copy()
    for r in rules:
        f, t = lab(hx(r[1])), lab(hx(r[2])); kc = chroma(t) / chroma(f) * (r[3] / (chroma(t) / chroma(f)) if len(r) > 3 else 1); C = chroma(L); near = 1 - step(34, 62, np.abs(turn(hue(L), hue(f)))); hit = (near > .5) & (C > .018)
        if r[0] == 'hair': m = on & (done == 0) & (L[..., 0] < .62); n = ''
        else:
            B, _ = label(front & hit); best = None; cs = []
            for i, sl in enumerate(find_objects(B), 1):
                k = B[sl] == i; a = k.sum()
                if a < (H / 2048) ** 2 * 250: continue
                p = xyz[sl][k]; w, h = np.ptp(p[:, 0]), np.ptp(p[:, 1]); cs.append((i, a, p[:, 0].mean(), (p[:, 1].min() + p[:, 1].max()) / 2, w / max(h, 1e-6)))
            for i, a in enumerate(cs):
                for b in cs[i + 1:]:
                    if all(.5 < c[4] < 1.7 for c in (a, b)) and a[2] * b[2] < 0 and abs(a[2] + b[2]) < wide * .06 and abs(a[3] - b[3]) < wide * .05 and abs(a[2]) > wide * .08 and max(a[1], b[1]) < 2.2 * min(a[1], b[1]) and (best is None or a[1] + b[1] > best[0]): best = (a[1] + b[1], a, b)
            if best is None: raise SystemExit(f'没找到眼珠：{r}')
            m = np.zeros((H, H), bool); n = f'：左右 {best[1][1]}、{best[2][1]} 个像素'
            for c in best[1:]: ys, xs = np.where(B == c[0]); im = Image.new('L', (H, H), 0); ImageDraw.Draw(im).polygon([(float(xs[v]), float(ys[v])) for v in ConvexHull(np.stack([xs, ys], 1)).vertices], fill=1); m |= binary_dilation(np.asarray(im) > 0, iterations=max(2, H // 300))
        w = gaussian_filter(m.astype(float), H / 1400) * near * on; M = np.median(L[m & hit], 0); g = np.radians(turn(hue(t), hue(M))); q = L[w > 0]; ww = w[w > 0][:, None]
        Q = np.stack([np.clip(q[:, 0] + (t[0] - f[0]) * np.clip(q[:, 0] / f[0], 0, 1), 0, 1), (q[:, 1] * np.cos(g) - q[:, 2] * np.sin(g)) * kc, (q[:, 1] * np.sin(g) + q[:, 2] * np.cos(g)) * kc], 1); new[w > 0] = q * (1 - ww) + Q * ww; done = np.maximum(done, w)
        print(f'   {dict(iris="眼珠", hair="眉毛鬓角")[r[0]]} {r[1]}（贴图上 {tohex(rgb(M))}）→ {tohex(rgb(np.median(new[m & hit], 0)))}{n}')
    out = tex.copy(); k = done > 0; out[k] = rgb(new[k]); return out, k

def read(path):
    b = open(path, 'rb').read(); n, = struct.unpack_from('<I', b, 12); J = json.loads(b[20:20 + n]); o = 20 + n; m, = struct.unpack_from('<I', b, o); return J, [b[o + 8:o + 8 + m][v.get('byteOffset', 0):][:v['byteLength']] for v in J['bufferViews']]
def write(path, J, V):
    N = bytearray()
    for v, p in zip(J['bufferViews'], V): N += b'\0' * (-len(N) % 4); v['byteOffset'] = len(N); v['byteLength'] = len(p); N += p
    N += b'\0' * (-len(N) % 4); J['buffers'][0]['byteLength'] = len(N); j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(N)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(N), 0x004E4942) + bytes(N))
def arr(J, V, i):
    a = J['accessors'][i]; t = {5126: '<f4', 5123: '<u2', 5121: 'u1', 5125: '<u4'}[a['componentType']]; return np.frombuffer(V[a['bufferView']], t).reshape(a['count'], -1).copy()

def make(id):
    base, rules = VAR[id]; d = next((p for p in FROM if os.path.exists(f'{p}/{base}.glb') and os.path.exists(f'{p}/{base}.json')), None)
    if not d: print(f'等 {base}：{id} 还不能做（art/people4 里没有 {base}.glb）'); return False
    S = json.load(open(f'{d}/{base}.json', encoding='utf-8')); J, V = read(f'{d}/{base}.glb'); pr = J['meshes'][0]['primitives'][0]; at = pr['attributes']
    F = arr(J, V, pr['indices']).reshape(-1, 3); UV = arr(J, V, at['TEXCOORD_0']); col = arr(J, V, at['COLOR_0']); iv = J['images'][0]['bufferView']; im = Image.open(io.BytesIO(V[iv])).convert('RGB'); H = im.height
    parts = S['parts']; cut = np.cumsum([0] + [p['tris'] for p in parts]); names = [p['name'] for p in parts]
    if cut[-1] != len(F): raise SystemExit(f'{base}：.json 记的三角形（{cut[-1]}）和母版（{len(F)}）对不上，零件认不出来，不做')
    # 1. 贴图上每个像素是哪个零件；空隙里的归最近的那个（缩小贴图时边上才不串色）
    lb = Image.new('I', (H, H), 0); g = ImageDraw.Draw(lb); xy = UV * H - .5
    for i in range(len(parts)):
        for t in xy[F[cut[i]:cut[i + 1]]]: g.polygon([tuple(p) for p in t], fill=i + 1, outline=i + 1)
    lb = np.asarray(lb).copy(); y, x = distance_transform_edt(lb == 0, return_distances=False, return_indices=True); inside = lb > 0; lb = lb[y, x] - 1
    tex = np.asarray(im).astype(float) / 255; new = tex.copy(); touched = {}; print(f'{id} ← {base}（{d}）')
    # 2. 一条规矩一块布；一个零件里两条规矩都看上的像素归更像的那条
    opt = lambda r: r[5] if len(r) > 5 else {}; hold = [bool(LOCK.search(n)) and not any(opt(r).get('free') and r[0] != '*' and re.search(r[0], n) for r in rules) for n in names]      # 锁住的
    pick = [[i for i, n in enumerate(names) if r[0] != '*' and not hold[i] and re.search(r[0], n)] for r in rules]; star = [j for j, r in enumerate(rules) if r[0] == '*']
    for i, n in enumerate(names if star else []):
        if LOCK.search(n) or HAIR.search(n) or ACC.search(n) or any(i in k for k in pick): continue
        q = lab(tex[(lb == i) & inside]); sc = {}
        for j in star:
            f = lab(hx(rules[j][1])); r = q[:, 0] / f[0]; ok = (np.abs(turn(hue(q), hue(f))) < 32) & (chroma(q) > .45 * chroma(f)) & (r > .6) & (r < 1.3)
            if len(q) and ok.mean() > .4: sc[j] = abs(np.median(q[ok, 0]) - f[0]) + np.linalg.norm(np.median(q[ok], 0)[1:] - f[1:])
        if sc: pick[min(sc, key=sc.get)].append(i)
    use = sorted(set(sum(pick, []))); m = np.isin(lb, use); P = lab(tex[m]); L_ = lb[m]; I_ = inside[m]
    W = np.stack([family(P, lab(hx(r[1]))) * np.isin(L_, k) for r, k in zip(rules, pick)]); near = np.stack([np.linalg.norm((P - lab(hx(r[1]))) * [.35, 1, 1], axis=1) for r in rules]); W = np.where(np.arange(len(rules))[:, None] == np.where(W > .02, near, 9).argmin(0), W, 0); N = P.copy()
    for r, k, w in zip(rules, pick, W):
        B = tones(P[I_], w[I_], lab(hx(r[1])))
        if B is None: print(f'   没找到 {r[1]} 这块布（{r[0]}）'); continue
        w = np.where(np.isin(L_, k), family(P, B), 0) * (w > 0); s = w > 0; ev = (r[5] if len(r) > 5 else {}).get('even', 0); hit = []
        if ev: Q, lo = level(F, arr(J, V, at['POSITION']), UV, k, cut, tex, B, H); Q = Q[m] ** ev; print(f'   拉平前最暗的一面是亮面的 {lo:.2f}')
        N[s] = paint(P[s], w[s], B, r, Q[s] if ev else 1.0)
        for i in k:
            q = (L_ == i) & I_; f = float((w[q] > .5).mean()) if q.any() else 0
            if f > .12: hit.append(names[i]); touched[i] = 1
        print(f'   {r[1]}（贴图上 {tohex(rgb(B))}）→ {r[3]}：{" ".join(n for n in hit if not n.endswith("_r"))}')
    new[m] = rgb(N); gap = ~inside & np.isin(lb, list(touched)); new[gap] = new[y[gap], x[gap]]      # 空隙里的从最近的布上重新抄，缩小贴图时边上不露原来的颜色
    eye = np.zeros((H, H), bool)
    if id in EYES: i = names.index('face'); new, eye = iris(new, F[cut[i]:cut[i + 1]], arr(J, V, at['POSITION']), UV, EYES[id], H)
    png = np.round(new * 255).astype(np.uint8); k = np.isin(lb, np.where(hold)[0]) & ~eye; assert (png[k] == np.asarray(im)[k]).all(), '锁住的零件变色了'
    # 3. 描边颜色
    for i in touched:
        t = F[cut[i]:cut[i + 1]]; c = UV[t].mean(1); p = lambda T: T[np.clip((c[:, 1] * H).astype(int), 0, H - 1), np.clip((c[:, 0] * H).astype(int), 0, H - 1)]; a, b = ink(p(tex)), ink(p(new)); vs = np.unique(t); old = col[vs][:, [0, 2, 3]] / 255
        if np.abs(np.median(old, 0) - a).max() < .02: col[np.ix_(vs, [0, 2, 3])] = np.clip(np.round(b * 255), 1, 254).astype(np.uint8)
        else: q = lab(old); q[:, 1:] = lab(b)[1:] * (chroma(q) / max(chroma(lab(a)), .01))[:, None].clip(0, 1.5); col[np.ix_(vs, [0, 2, 3])] = np.clip(np.round(rgb(q) * 255), 1, 254).astype(np.uint8)   # 配方里自己定了线色的：深浅照旧，色相跟布
    # 4. 写回去：形状、骨头、权重一个字节不动
    o = io.BytesIO(); Image.fromarray(png).save(o, 'PNG', compress_level=7); V[iv] = o.getvalue(); V[J['accessors'][at['COLOR_0']]['bufferView']] = col.astype('u1').tobytes(); os.makedirs(OUT, exist_ok=True)
    write(f'{OUT}/{id}.glb', J, V); open(f'{OUT}/{id}_tex.png', 'wb').write(V[iv]); S.update(id=id, base=base, bytes=os.path.getsize(f'{OUT}/{id}.glb')); json.dump(S, open(f'{OUT}/{id}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1); return True

def draw(id, out):
    """拿原画试这张表：整张原画当一个零件（脸以上不换），右边放新人自己的原画"""
    base, rules = VAR[id]; g = lambda n: np.asarray((lambda i: Image.alpha_composite(Image.new('RGBA', i.size, (245, 245, 245, 255)), i))(Image.open(f'{CUT}/{n}.png').convert('RGBA')).convert('RGB')).astype(float) / 255
    a, b = g(base), g(id); P = lab(a.reshape(-1, 3)); W = np.stack([family(P, lab(hx(r[1]))) for r in rules]); near = np.stack([np.linalg.norm((P - lab(hx(r[1]))) * [.35, 1, 1], axis=1) for r in rules]); N = P.copy(); ch = np.abs(a - b).max(-1).reshape(-1) > .05
    for j, r in enumerate(rules): w = W[j] * (np.where(W > .02, near, 9).argmin(0) == j) * ch; B = tones(P, w, lab(hx(r[1]))); N = paint(P, w, B, r) if B is not None else N; P = N if B is not None else P
    c = rgb(N).reshape(a.shape); e = np.linalg.norm(lab(c) - lab(b), axis=-1).reshape(-1)[ch]; os.makedirs(out, exist_ok=True); Image.fromarray(np.round(np.concatenate([a, c, b], 1) * 255).astype(np.uint8)).save(f'{out}/draw_{id}.png'); print(f'{id} ← {base}：换色后和原画差（OKLab）中位 {np.median(e):.3f}，九成以内 {np.percentile(e, 90):.3f}')

if __name__ == '__main__':
    A = sys.argv[1:]; d = A.pop(A.index('--draw') + 1) if '--draw' in A else None; ids = [a for a in A if not a.startswith('--')] or list(VAR); bad = [i for i in ids if i not in VAR]
    if bad: raise SystemExit('表里没有：' + ' '.join(bad))
    if d: [draw(i, d) for i in ids]; sys.exit()
    ok = [i for i in ids if make(i)]
    sys.stdout.flush()
    if '--publish' in A and ok: sys.exit(subprocess.call(['node', os.path.join(HERE, 'publish.js'), *ok, '--force']) or subprocess.call(['node', os.path.join(HERE, 'card.js'), *ok, '--dir', 'assets']))
