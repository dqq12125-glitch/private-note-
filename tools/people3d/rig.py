# 生成的人物模型 → 游戏里能跑的模型：减面、重新展贴图、把原画直接投到正面（脸就是画出来的那张脸）、自动找关节、自动算蒙皮
# 用法：D:/Claude/tools/hy3d/Scripts/python tools/people3d/rig.py [名字 …] [--faces=8000] [--tex=1024] [--check]   （不写名字 = raw 里有的全做）
#   输入 art/people/raw/<名字>.glb（gen3d.py 出的）、art/people/cut/<名字>.png（原画）、cut/<名字>_b.png（有的话：背面的原画）
#   输出 art/people/rig/<名字>.glb（没压缩的母版；publish.js 压好放进 assets/people3d）、art/people/rig/<名字>.json（关节）、art/people/_j/<名字>.jpg（关节画在轮廓上，检查用）
# 坐标：脚底 y = 0，头顶 y = 1（连帽子），面朝 +z，x 正的一边是画面右边（= 人自己的左手边）
# 关节位置从轮廓上量（人都是同一个张开手臂的站姿）；量不准的在 joints.json 里写死：{ "<名字>": { "crotch": .46, "arm": [.12,.80,.27,.45], "neck": 下巴的高度（头发长、留胡子、有围巾的会量高）, "visor": [r, g, b, 模型帽檐下边的高度, 画里眼睛的高度, 画里帽檐下边正中的高度] … } }
import os, sys, json, struct, io, time
import numpy as np, cv2, trimesh, xatlas, pymeshlab
from PIL import Image
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); A = os.environ.get('ECHO_ART', R + '/art/people').rstrip('/') + '/'   # 原画和中间文件不进仓库；在别的工作目录里跑时用 ECHO_ART 指过去
opt = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--') and '=' in a)
FACES, TEX = int(opt.get('faces', 8000)), int(opt.get('tex', 1024))
OV = json.load(open(R + '/tools/people3d/joints.json', encoding='utf-8')) if os.path.exists(R + '/tools/people3d/joints.json') else {}
for d in ('rig', '_j'): os.makedirs(A + d, exist_ok=True)
BONES = ['hips', 'chest', 'head', 'uarmL', 'farmL', 'handL', 'uarmR', 'farmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']
PAR = [-1, 0, 1, 1, 3, 4, 1, 6, 7, 0, 9, 10, 0, 12, 13]
sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def load(i):
    pl = '--plain' in sys.argv or not os.path.exists(A + 'raw/' + i + '.glb')   # 没有生成的贴图也行：颜色全从原画来
    m = trimesh.load(A + 'raw/' + i + ('_shape.glb' if pl else '.glb'), force='mesh', process=False); v = np.asarray(m.vertices, np.float64)
    tex = None if pl else np.asarray(m.visual.material.baseColorTexture.convert('RGB')); lo, hi = v.min(0), v.max(0); s = 1 / (hi[1] - lo[1])
    v = (v - [0, lo[1], 0]) * s; return m, v, tex, s, lo

def sample(m, v, tex, n=2400000):
    f = np.asarray(m.faces); a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; cr = np.cross(b - a, c - a); ar = np.linalg.norm(cr, axis=1); nr = cr / np.maximum(ar, 1e-12)[:, None]
    rng = np.random.default_rng(1); k = rng.choice(len(f), n, p=ar / ar.sum()); r1, r2 = np.sqrt(rng.random(n)), rng.random(n); w = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)
    P = a[k] * w[:, :1] + b[k] * w[:, 1:2] + c[k] * w[:, 2:]
    if tex is None: return P.astype(np.float32), nr[k].astype(np.float32), None
    uv = np.asarray(m.visual.uv); t = (uv[f[k]] * w[:, :, None]).sum(1)
    H, W = tex.shape[:2]; col = tex[np.clip(((1 - t[:, 1]) * H).astype(int), 0, H - 1), np.clip((t[:, 0] * W).astype(int), 0, W - 1)]
    return P.astype(np.float32), nr[k].astype(np.float32), col

# ---------- 正面（背面）的轮廓和深度 ----------
N = 1000; X0 = -.5
def front(P, sg=1):
    ix = np.clip(((P[:, 0] - X0) * N).astype(int), 0, N - 1); iy = np.clip(((1 - P[:, 1]) * N).astype(int), 0, N - 1); d = np.full((N, N), -9., np.float32); np.maximum.at(d, (iy, ix), P[:, 2] * sg)
    m = ndi.binary_closing(d > -8, iterations=2); e = ndi.grey_dilation(d, size=3); d = np.where(d > -8, d, e); return m, d

def runs(row, gap=3, mn=5):
    x = np.flatnonzero(row)
    if not len(x): return []
    c = np.split(x, np.flatnonzero(np.diff(x) > gap) + 1); return [(q[0] / N + X0, (q[-1] + 1) / N + X0) for q in c if len(q) >= mn]

def joints(i, P, M, D):
    o = OV.get(i, {}); Y = lambda y: int(np.clip((1 - y) * N, 0, N - 1)); hd = np.concatenate([np.flatnonzero(M[Y(y)]) for y in np.arange(.88, .97, .004)]) / N + X0
    ft = [r for y in np.arange(.03, .10, .005) for r in runs(M[Y(y)])]; cx = float(np.median(hd)) * .4 + .6 * float((min(r[0] for r in ft) + max(r[1] for r in ft)) / 2)
    J = {'cx': cx}
    def zmid(x, y, r=.012):
        q = P[(abs(P[:, 0] - x) < r) & (abs(P[:, 1] - y) < r)]
        if len(q) < 20: return None
        h = np.sort(q[:, 2]); return float((h[int(len(h) * .04)] + h[int(len(h) * .96)]) / 2)
    zf = lambda x, y: float(np.median([v for v in D[max(0, Y(y) - 6):Y(y) + 7, int((x - X0) * N) - 12:int((x - X0) * N) + 13].ravel() if v > -8] or [0]))
    # 裆：从脚往上，中间一直有缝（左右各一条腿）到哪一行
    yc, legs = 0, []
    for y in np.arange(.10, .62, .002):
        r = [q for q in runs(M[Y(y)]) if abs((q[0] + q[1]) / 2 - cx) < .16]
        if len(r) >= 2 and r[0][1] <= cx + .02 and r[-1][0] >= cx - .02: yc = y; legs.append((y, (r[0][0] + r[0][1]) / 2, (r[-1][0] + r[-1][1]) / 2, (r[0][1] - r[0][0]) / 2, (r[-1][1] - r[-1][0]) / 2))
        elif y - yc > .03 and yc: break
    hem = yc; J['hem'] = float(o.get('hem', hem)); J['skirt'] = bool(o.get('skirt', hem < .40)); cr = float(o.get('crotch', .465 if hem < .40 else min(hem, .50)))
    L = np.array(legs) if len(legs) > 8 else None
    def legx(s, y, d): return d if L is None else float(np.interp(y, L[:, 0], L[:, 2 if s > 0 else 1]))
    hy = min(cr + .045, .535)
    # 脖子：正中间那一条最窄的一行（长头发的量不准，夹在合理的范围里；肩膀关节在它下面一点）
    nk = []
    for y in np.arange(.755, .885, .002):
        q = [a for a in runs(M[Y(y)]) if a[0] <= cx <= a[1]]
        if q: nk.append((q[0][1] - q[0][0], y))
    ny = float(o.get('neck', min(nk)[1] if nk else .83)); sy0 = float(o.get('sh', ny - .050))
    # 手臂：最外面那一条和身子之间有缝的那些行，中线拟合成一条直线
    for s, T in ((1, 'L'), (-1, 'R')):
        pts, tip = [], None
        for y in np.arange(.20, sy0 - .06, .003):
            r = runs(M[Y(y)])
            if len(r) >= 2:
                q = r[-1] if s > 0 else r[0]; c = (q[0] + q[1]) / 2; n = r[-2] if s > 0 else r[1]; g = (q[0] - n[1]) if s > 0 else (n[0] - q[1])
                if s * (c - cx) > .10 and g > .004 and q[1] - q[0] < .17: pts.append((y, c, q[1] - q[0]))
        for y in np.arange(.22, .62, .003):
            r = runs(M[Y(y)])
            if r: e = r[-1][1] if s > 0 else r[0][0]; tip = (e, y) if tip is None or s * (e - tip[0]) > 0 else tip
        if 'arm' in o: sx, sy, tx, ty = o['arm']; sh, tp = np.array([cx + s * sx, sy]), np.array([cx + s * tx, ty])
        elif len(pts) > 14:
            q = np.array(pts); m = np.ones(len(q), bool); low = q[0, 0]
            for _ in range(4): k, b = np.polyfit(q[m, 0], q[m, 1], 1); e = np.abs(q[:, 1] - k * q[:, 0] - b); m = e < max(.008, np.median(e[m]) * 2.2)
            sy = sy0; sx = k * sy + b; sx = cx + s * float(np.clip(s * (sx - cx), .070, .125)); sh = np.array([sx, sy]); tp = np.array([k * (low + .004) + b, low + .004])
            # 手指尖比「有缝的最低一行」更准的是最外面那个点附近：两个取远的
            if np.hypot(*(np.array(tip) - sh)) > np.hypot(*(tp - sh)): tp = (np.array(tip) + tp) / 2
        else: print('  !', i, '手臂没量到', T, len(pts)); sh = np.array([cx + s * .10, sy0]); tp = np.array(tip) if tip else np.array([cx + s * .26, .45])
        d = tp - sh; e = sh + d * .42; w = sh + d * .77; zs = zmid(*(sh + d * .08)); ze = zmid(*e); zw = zmid(*w); zt = zmid(*(sh + d * .93)); zs = 0 if zs is None else zs; ze = zs if ze is None else ze; zw = ze if zw is None else zw; zt = zw if zt is None else zt
        zs = zs * .35 + ze * .65 if abs(zs - ze) > .05 else zs
        J['uarm' + T] = [*map(float, sh), zs]; J['farm' + T] = [*map(float, e), ze]; J['hand' + T] = [*map(float, w), zw]; J['tip' + T] = [*map(float, tp), zt]
        dx = .055 * s + cx; hx = legx(s, min(cr - .02, hem), dx); hx = cx + s * float(np.clip(s * (hx - cx), .040, .075)); ay = .062; ax = legx(s, .12, dx); ky = (hy + ay) / 2 + .006; kx = (hx + legx(s, ky, dx)) / 2 if L is None or ky > hem else legx(s, ky, dx)
        zk, za = zmid(kx, ky, .02), zmid(ax, .13, .016); zh = zmid(hx, min(hy, .5), .02); za = 0 if za is None else za
        if J['skirt'] and ky > hem or zk is None: zk = za + .004
        J['thigh' + T] = [hx, hy, 0]; J['shin' + T] = [kx, ky, zk]; J['foot' + T] = [ax, ay, za]; J['toe' + T] = [ax, .02, za + .10]
    sy = (J['uarmL'][1] + J['uarmR'][1]) / 2
    za = (J['footL'][2] + J['footR'][2]) / 2; zc = zf(cx, (hy + sy) / 2) - .065; zhp = zf(cx, hy) - .062; zh = zhp * .6 + za * .4
    for T in 'LR': J['thigh' + T][2] = zh; J['shin' + T][2] = float(np.clip(J['shin' + T][2], min(zh, za) - .012, max(zh, za) + .02))
    J['hips'] = [cx, hy + .01, zh]; J['chest'] = [cx, hy + .01 + (sy - hy) * .34, zh * .5 + zc * .5]; J['head'] = [cx, ny, zc * .6 + zh * .4]; J['neckb'] = [cx, sy + .016, zc * .6 + zh * .4]; J['top'] = [cx, .99, J['head'][2]]; J['sy'] = sy; J['crotch'] = cr
    if 'z' in o: J['head'][2] += o['z']
    return J

def draw(i, M, P, J):
    im = np.full((N, 1500, 3), 235, np.uint8); im[:, :N][M] = (150, 160, 175); sd = np.zeros((N, 500), bool); sd[np.clip(((1 - P[:, 1]) * N).astype(int), 0, N - 1), np.clip(((P[:, 2] + .25) * N).astype(int), 0, 499)] = 1; im[:, N:][sd] = (165, 175, 160)
    E = [('hips', 'chest'), ('chest', 'neckb'), ('neckb', 'head'), ('head', 'top')] + [(a + T, b + T) for T in 'LR' for a, b in (('uarm', 'farm'), ('farm', 'hand'), ('hand', 'tip'), ('thigh', 'shin'), ('shin', 'foot'), ('foot', 'toe'))]
    p = lambda n, k: (int((J[n][0] - X0) * N), int((1 - J[n][1]) * N)) if k == 0 else (N + int((J[n][2] + .25) * N), int((1 - J[n][1]) * N))
    for a, b in E:
        for k in (0, 1): cv2.line(im, p(a, k), p(b, k), (30, 60, 220) if a[-1] != 'R' else (220, 90, 30), 4); cv2.circle(im, p(a, k), 8, (0, 0, 0), -1)
    cv2.line(im, (0, int((1 - J['hem']) * N)), (N, int((1 - J['hem']) * N)), (80, 170, 80), 2); cv2.putText(im, i + (' skirt' if J['skirt'] else ''), (20, 60), 0, 1.6, (0, 0, 0), 3); cv2.imwrite(A + '_j/' + i + '.jpg', cv2.resize(im, None, fx=.4, fy=.4, interpolation=cv2.INTER_AREA))

# ---------- 减面 + 展贴图 ----------
def lowpoly(v, f, J, n):
    ms = pymeshlab.MeshSet(); q = np.where(v[:, 1] > J['head'][1] - .01, 1., .35); ms.add_mesh(pymeshlab.Mesh(v, f, v_scalar_array=q)); ms.meshing_merge_close_vertices(); ms.meshing_repair_non_manifold_edges()
    ms.meshing_decimation_quadric_edge_collapse(targetfacenum=n, preserveboundary=True, preservenormal=True, optimalplacement=True, planarquadric=True, qualityweight=True, qualitythr=.4); ms.meshing_remove_unreferenced_vertices()
    c = ms.current_mesh(); return np.asarray(c.vertex_matrix()), np.asarray(c.face_matrix())

def unwrap(v, f, J):
    # 头那一块先放大再展：脸上每厘米分到的贴图多一些
    c = np.array(J['head']) + [0, .05, 0]; w = sst(J['head'][1] - .01, J['head'][1] + .04, v[:, 1])[:, None]; q = v + (v - c) * w * .7
    at = xatlas.Atlas(); at.add_mesh(q.astype(np.float32), f.astype(np.uint32)); co = xatlas.ChartOptions(); co.max_cost = 4.; co.normal_deviation_weight = 1.2; po = xatlas.PackOptions(); po.resolution = TEX; po.padding = 3; po.bilinear = True; at.generate(co, po); vm, fi, uv = at[0]
    return vm.astype(int), fi.astype(int), uv

def raster(uv, f, S):
    T = np.full((S, S), -1, np.int32); B = np.zeros((S, S, 3), np.float32); p = uv * S - .5
    for k, t in enumerate(f):
        a, b, c = p[t]; x0, y0 = np.maximum(np.floor(np.minimum(np.minimum(a, b), c)).astype(int), 0); x1, y1 = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c)).astype(int), S - 1); d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9 or x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); w1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d; w2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d; w0 = 1 - w1 - w2; m = (w0 > -.02) & (w1 > -.02) & (w2 > -.02)
        T[Y[m], X[m]] = k; B[Y[m], X[m]] = np.stack([w0[m], w1[m], w2[m]], 1)
    return T, B

# ---------- 原画投上去 ----------
FIT = {}
def art(path, M, rows=False):
    """原画对到轮廓上（先按外框，再小范围挪一挪、缩一缩让两个轮廓重合得最多），返回 (N, N) 的颜色、去掉描线的颜色、能用的范围"""
    im = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32); al = im[..., 3] / 255; ys, xs = np.where(al > .5); bx = (xs.min(), xs.max() + 1, ys.min(), ys.max() + 1); my, mx = np.where(M); tx = (mx.min(), mx.max() + 1, my.min(), my.max() + 1)
    def warp(sx, sy, ox, oy, src, fl): return cv2.warpAffine(src, np.array([[sx, 0, ox], [0, sy, oy]], np.float32), (N, N), flags=fl)
    sy = (tx[3] - tx[2]) / (bx[3] - bx[2]); p = [(tx[1] - tx[0]) / (bx[1] - bx[0]), sy, 0, 0]; p[2] = tx[0] - bx[0] * p[0]; p[3] = tx[2] - bx[2] * sy; cxy = ((bx[0] + bx[1]) / 2, (bx[2] + bx[3]) / 2)
    def iou(q): a = warp(*q, (al > .5).astype(np.uint8), cv2.INTER_NEAREST) > 0; return (a & M).sum() / (a | M).sum()
    best = iou(p); first = best
    for st in (8, 4, 2, 1):
        go = True
        while go:
            go = False
            for dx, dy, ds, dt in ((st, 0, 0, 0), (-st, 0, 0, 0), (0, st, 0, 0), (0, -st, 0, 0), (0, 0, st, 0), (0, 0, -st, 0), (0, 0, 0, st), (0, 0, 0, -st)):
                kx, ky = 1 + ds / 500, 1 + dt / 1000; q = [p[0] * kx, p[1] * ky, p[2] + dx + cxy[0] * p[0] * (1 - kx), p[3] + dy + cxy[1] * p[1] * (1 - ky)]; s = iou(q)
                if s > best + 1e-5: best, p, go = s, q, True
    FIT['p'], FIT['bx'] = p, bx
    er = ndi.binary_erosion(al > .9, iterations=3); idx = ndi.distance_transform_edt(~er, return_distances=False, return_indices=True); rgb = im[..., :3][idx[0], idx[1]]   # 最外面那圈描线不要，用里面的颜色往外铺
    soft = cv2.morphologyEx(rgb.astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))); soft = cv2.medianBlur(soft, 7).astype(np.float32)
    C = warp(*p, rgb, cv2.INTER_CUBIC); S = warp(*p, soft, cv2.INTER_LINEAR); K = warp(*p, er.astype(np.float32), cv2.INTER_LINEAR)
    if rows:
        G = warp(*p, (al > .5).astype(np.uint8), cv2.INTER_NEAREST) > 0; ok = M.any(1) & G.any(1); y = np.flatnonzero(ok); e = lambda Z: np.stack([Z[y].argmax(1), N - 1 - Z[y][:, ::-1].argmax(1)], 1).astype(np.float64); m_, g_ = e(M), e(G); d = ndi.gaussian_filter1d(ndi.median_filter(g_ - m_, (9, 1)), 5, axis=0); d = np.clip(d, -45, 45); X = np.tile(np.arange(N, dtype=np.float32), (N, 1)); Yy = np.tile(np.arange(N, dtype=np.float32)[:, None], (1, N))
        for j, yy in enumerate(y): l, r_ = m_[j]; t = np.clip((X[yy] - l) / max(r_ - l, 1), 0, 1); X[yy] += (d[j, 0] * (1 - t) + d[j, 1] * t).astype(np.float32)
        rm = lambda Z: cv2.remap(Z.astype(np.float32), X, Yy, cv2.INTER_LINEAR); C, S, K = rm(C), rm(S), rm(K); G2 = rm(G.astype(np.float32)) > .5; best = (G2 & M).sum() / (G2 | M).sum()
    return np.clip(C, 0, 255), np.clip(S, 0, 255), K, first, best

def flow(art_, ref, M):
    """生成的贴图和原画差几个像素的地方（眼睛、衣领）：用光流对一下，最多挪 9 个像素"""
    g = lambda a: cv2.createCLAHE(2., (8, 8)).apply(cv2.cvtColor(np.where(M[..., None], a, 200).astype(np.uint8), cv2.COLOR_RGB2GRAY)); d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); f = d.calc(g(ref), g(art_), None); m = np.linalg.norm(f, axis=2); bad = (m > 9) | ~M; w = (~bad).astype(np.float32)
    k = cv2.GaussianBlur(w, (0, 0), 7) + 1e-3; return np.dstack([cv2.GaussianBlur(f[..., c] * w, (0, 0), 7) / k for c in (0, 1)]) * np.clip(k * 2, 0, 1)[..., None]

def at(im, q):   # 在 (x, y) 处取图（remap 一条边最多 32767，折成一块）
    n = len(q); w = 1024; h = -(-n // w); z = np.zeros((h * w, 2), np.float32); z[:n] = q; z = z.reshape(h, w, 2); r = cv2.remap(im.astype(np.float32), z[..., 0], z[..., 1], cv2.INTER_LINEAR); return r.reshape(h * w, -1)[:n]

lab = lambda c: cv2.cvtColor((np.asarray(c, np.float32) / 255).reshape(-1, 1, 3), cv2.COLOR_RGB2LAB).reshape(-1, 3)
def bake(i, v, nrm, f, uv, P, PN, PC, M, Df, J):
    S = TEX; T, B = raster(uv, f, S); on = T >= 0; t = f[T[on]]; b = B[on][..., None]; p = (v[t] * b).sum(1); n = (nrm[t] * b).sum(1); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
    tr = cKDTree(P); _, k = tr.query(p, k=4, workers=-1); hy = np.full((len(p), 3), 128, np.float32) if PC is None else PC[k].astype(np.float32).mean(1)
    # 四个方向的原画：正面、背面、左右侧面（侧面只有一张，脸朝画面右边，左右两边共用）。每个方向先把人转成「正对镜头」的坐标：x 画面右、y 上、z 朝镜头
    VW = {'f': (lambda q: q, ''), 'b': (lambda q: q * [-1, 1, -1], '_b'), 'l': (lambda q: np.stack([q[:, 2], q[:, 1], q[:, 0]], 1), '_s'), 'r': (lambda q: np.stack([q[:, 2], q[:, 1], -q[:, 0]], 1), '_s')}
    ny = J['head'][1]; fz = float(np.median(Df[int((1 - ny - .06) * N):int((1 - ny - .02) * N), int((J['cx'] - .02 - X0) * N):int((J['cx'] + .02 - X0) * N)])); face = sst(ny + (1 - ny) * .72, ny + (1 - ny) * .55, p[:, 1]) * sst(ny - .02, ny + .01, p[:, 1])   # fz 脸最前面在哪
    def brim(*Z):   # 戴鸭舌帽、大盖帽的：画里帽檐翘得比模型高，照原样印会把眼睛印到帽檐上。脸不动，从眼睛往上按「眼睛 → 帽檐下边 → 头顶」三个高度一段段对齐。visor = [r, g, b, 模型帽檐下边, 画里眼睛, 画里帽檐下边（正中）]
        y0, ea, ba = OV[i]['visor'][3:6]; p_, b_ = FIT['p'], FIT['bx']; ra = lambda y: p_[1] * (b_[2] + (1 - y) * (b_[3] - b_[2])) + p_[3]; rm = lambda y: (1 - y) * N; em = min(ea, y0 - .015); kn = [(0, 0), (rm(1), ra(1)), (rm(y0 + .006), ra(ba)), (rm(em + .008), ra(ea + .008)), (rm(em - .008), ra(ea - .008)), (rm(ny), ra(ny)), (rm(ny) + 30, rm(ny) + 30), (N, N)]
        Yd = np.interp(np.arange(N), [k[0] for k in kn], [k[1] for k in kn]).astype(np.float32); Xd = np.tile(np.arange(N, dtype=np.float32), (N, 1)); return [cv2.remap(z.astype(np.float32), Xd, np.tile(np.maximum(Yd, ra(1) + 4).astype(np.float32)[:, None], (1, N)), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) for z in Z]
    def view(v):
        T_, suf = VW[v]; path = A + 'cut/' + i + suf + '.png'
        if not os.path.exists(path): return None
        Q, qn, pp, pn = T_(P), T_(PN), T_(p), T_(n); M, D = front(Q); C, Sf, K, a0, a1 = art(path, M, v in 'lr'); C, Sf, K = brim(C, Sf, K) if v == 'f' and 'visor' in OV.get(i, {}) else (C, Sf, K); px = np.stack([(pp[:, 0] - X0) * N - .5, (1 - pp[:, 1]) * N - .5], 1).astype(np.float32)
        if PC is None: F = np.zeros((N, N, 2), np.float32)
        else:
            ix = np.clip(((Q[:, 0] - X0) * N).astype(int), 0, N - 1); iy = np.clip(((1 - Q[:, 1]) * N).astype(int), 0, N - 1); vis = (qn[:, 2] > .1) & (Q[:, 2] > D[iy, ix] - .012); ref = np.zeros((N, N, 3), np.float32); cnt = np.zeros((N, N), np.float32); np.add.at(ref, (iy[vis], ix[vis]), PC[vis]); np.add.at(cnt, (iy[vis], ix[vis]), 1); ref /= np.maximum(cnt, 1)[..., None]; g = ndi.distance_transform_edt(cnt == 0, return_distances=False, return_indices=True); ref = ref[g[0], g[1]]
            F = flow(C, ref, M) * (sst((1 - ny + .05) * N, (1 - ny + .01) * N, np.arange(N))[:, None, None] if v == 'f' else 0)   # 只有脸要对得这么细（下巴、头发的边）；身上照原画
        if v == 'f':   # 正面的原画里，每一行脸皮从哪到哪（头发中间露出来的那一段）：在这个宽度里面的是脸，侧面那张的头发不许印上去
            y0, y1 = int((1 - ny - (1 - ny) * .62) * N), int((1 - ny + .004) * N); cxi = (J['cx'] - X0) * N; L_ = cv2.cvtColor(np.asarray(Sf, np.float32) / 255, cv2.COLOR_RGB2LAB)
            b_ = L_[int((1 - ny - (1 - ny) * .34) * N):int((1 - ny - (1 - ny) * .10) * N), int(cxi - .035 * N):int(cxi + .035 * N)].reshape(-1, 3); sk = np.median(b_, 0); m_ = (np.hypot(L_[..., 1] - sk[1], L_[..., 2] - sk[2]) < 11) & (np.abs(L_[..., 0] - sk[0]) < 26) & M
            m_ = cv2.morphologyEx(m_.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((int(.016 * N) | 1, int(.05 * N) | 1), np.uint8)) > 0
            for y in range(y0, y1):
                r_ = [((a - X0) * N, (b - X0) * N) for a, b in runs(m_[y]) if a - .004 <= J['cx'] <= b + .004]
                if r_: jaw[y] = r_[0][0], r_[0][1]
            ok = np.flatnonzero(jaw[:, 1] > 0)
            if len(ok) > 8: jaw[y0:y1] = np.stack([ndi.median_filter(np.interp(np.arange(y0, y1), ok, jaw[ok, c]), 15) for c in (0, 1)], 1)
        q = px + at(F, px).astype(np.float32); c, s, kk = at(C, q), at(Sf, q), at(K, q)[:, 0]; dz = D[np.clip(px[:, 1].round().astype(int), 0, N - 1), np.clip(px[:, 0].round().astype(int), 0, N - 1)]
        far = cv2.dilate(np.where(D > -8, D, -9.).astype(np.float32), np.ones((9, 9), np.uint8)) - D > .035; edge = cv2.GaussianBlur(far.astype(np.float32), (0, 0), 1.2); seen = sst(.030, .012, dz - pp[:, 2]) * (1 - np.clip(at(edge, px)[:, 0] * 1.6, 0, 1) * (1 - face if v == 'f' else 1)); seen = seen * (1 - face * sst(fz - .085, fz - .060, p[:, 2])) if v in 'lr' else seen   # 侧面那张的五官不用：脸一律看正面的   # 前后两样东西交界的地方（手臂挡着身子）：后面那样靠边几个像素不用原画
        print('   ', {'f': '正面', 'b': '背面', 'l': '侧面', 'r': '另一侧'}[v], '轮廓重合 %.3f → %.3f' % (a0, a1), '挪 %.1f 像素' % np.abs(F[M]).mean()); return c, s, seen * sst(.3, .8, kk), pn[:, 2]
    jaw = np.zeros((N, 2)); hl = lab(hy); fc = sst(ny - .01, ny + .02, p[:, 1]) * sst(ny + (1 - ny) * .62, ny + (1 - ny) * .5, p[:, 1]) * sst(.10, .07, np.abs(p[:, 0] - J['cx'])); V = {v: view(v) for v in VW}; V = {v: x for v, x in V.items() if x}; side = 'l' in V
    if side and jaw.any():
        iy = np.clip(((1 - p[:, 1]) * N).astype(int), 0, N - 1); xi = (p[:, 0] - X0) * N; t_ = .007 * N; m_ = (jaw[iy, 1] > 0) * sst(-t_, 0, xi - jaw[iy, 0]) * sst(-t_, 0, jaw[iy, 1] - xi) * sst(fz - .20, fz - .15, p[:, 2])
        for v in 'lr': c, s, w, nz = V[v]; V[v] = c, s, w * (1 - m_), nz
    if side and not OV.get(i, {}).get('beard'):   # 脸颊、下巴的侧面：原画里是头发垂下来挡着的地方，模型上可能露着腮帮子——印上头发就像长了胡子。从脸上沿着表面长过去（遇到凹进去的缝就停：那边是头发），长到的地方只许是脸皮的颜色
        hh = 1 - ny; sel = np.flatnonzero((P[:, 1] > ny + .03 * hh) & (P[:, 1] < ny + .50 * hh) & (P[:, 2] > fz - .30 * hh * 2.2)); sel = sel[np.random.default_rng(5).permutation(len(sel))[:60000]]; A_, An = P[sel], PN[sel]; kt = cKDTree(A_); nd, ne = kt.query(A_, k=13, workers=-1); dv = A_[ne[:, 1:]] - A_[:, None]; dd = np.maximum(nd[:, 1:], 1e-6)
        cav = np.maximum((dv * An[:, None]).sum(2), -(dv * An[ne[:, 1:]]).sum(2)) / dd; okk = (cav < .30) & ((An[ne[:, 1:]] * An[:, None]).sum(2) > .78) & (nd[:, 1:] < .012); m = len(sel); G = coo_matrix(((nd[:, 1:] * okk).ravel(), (np.repeat(np.arange(m), 12), ne[:, 1:].ravel())), shape=(m, m)).tocsr(); G.eliminate_zeros()
        c_, s_, w_, nz_ = V['f']; la = lab(s_); cb = (w_ > .8) & (nz_ > .75) & (np.abs(p[:, 0] - J['cx']) < .035) & (p[:, 1] > ny + .12 * hh) & (p[:, 1] < ny + .36 * hh); sk = np.median(la[cb], 0) if cb.sum() > 20 else None; chin = (w_ > .8) & (np.abs(p[:, 0] - J['cx']) < .015) & (p[:, 1] > ny + .04 * hh) & (p[:, 1] < ny + .12 * hh) & (p[:, 2] > fz - .05)
        if sk is not None:
            like = lambda q: (np.hypot(q[:, 1] - sk[1], q[:, 2] - sk[2]) < 12) & (q[:, 0] > sk[0] - 24); bd = chin.sum() > 10 and like(la[chin]).mean() < .4; d1, n1 = kt.query(p, k=1, workers=-1)
            good = like(la) & (w_ > .8) & (nz_ > .35) & (np.abs(p[:, 0] - J['cx']) < .30 * hh) & (d1 < .006); sd = np.unique(n1[good]); go = dijkstra(G, directed=False, indices=sd, min_only=True, limit=.26 * hh) if len(sd) else np.full(m, np.inf)
            iy = np.clip(((1 - p[:, 1]) * N).astype(int), 0, N - 1); xi = (p[:, 0] - X0) * N; ex = np.maximum(jaw[iy, 0] - xi, xi - jaw[iy, 1])   # 比原画里露出来的脸宽出去多少
            onf = np.isfinite(go[n1]) & (d1 < .012) & (p[:, 1] > ny + .03 * hh) & (p[:, 1] < ny + .36 * hh) & (p[:, 2] > fz - .40 * hh)
            print('    腮帮子', '有胡子，不管' if bd else '%d 个点，改 %s' % (onf.sum(), {v: int((onf & ~like(lab(V[v][1]))).sum()) for v in V}))
            if not bd:
                for v in V: c, s, w, nz = V[v]; V[v] = c, s, w * np.where(onf & ~like(lab(s)) & (np.abs(p[:, 0] - J['cx']) > .17 * hh) & (nz_ < .66) & (ex < .015 * N), 0, 1), nz
    # 每个方向管正对着它的那些面，越正越算它的；脸上的正面原画用到侧一点的地方
    ws, col, soft = [], [], []
    for v, (c, s, w, nz) in V.items():
        lo, hi = (.42, .62) if not side else (.34, .56); hz = sst(ny - .01, ny + .02, p[:, 1]); dl = (-.16 * np.maximum(hz, fc) if v == 'f' else -.10 * hz if v == 'b' else .30 * hz); k = np.clip((nz - lo - dl) / (hi - lo), 0, 1); k = k * k * (3 - 2 * k); ws.append(w * k * np.clip(nz, 0, 1) ** 6 * {'f': 1 + 60 * hz, 'b': 1 + 8 * hz}.get(v, 1.)); k = k[:, None] if v != 'f' else (k * (1 - hz * (1 - sst(.50, .72, nz))))[:, None]; col.append(s + (c - s) * k); soft.append(s)
    ws = np.stack(ws, 1); tot = ws.sum(1); cov = sst(.004, .03, tot); wn = ws / np.maximum(tot, 1e-9)[:, None]; top = ws.argmax(1); c = sum(col[k] * wn[:, k:k + 1] for k in range(len(col))); s = np.stack(soft, 1)[np.arange(len(p)), top]
    o = OV.get(i, {})
    if 'cap' in o:   # 帽檐：原画里帽檐和模型的对不上，印上去的是头发。探到脸前面的那一片直接涂帽子的颜色（底下暗一点）
        m = sst(fz + .020, fz + .030, p[:, 2]) * sst(*o['cap'][3:5], p[:, 1]); cc = np.array(o['cap'][:3], np.float32) * (1 - .38 * sst(0, -.5, n[:, 1]))[:, None]; c = c * (1 - m[:, None]) + cc * m[:, None]; s = s * (1 - m[:, None]) + cc * m[:, None]; cov = np.maximum(cov, m)
    if 'visor' in o:   # 鸭舌帽、大盖帽的帽檐（visor，见 joints.json）。比同一列里帽檐上面那一截帽子（crown）更靠前的就是帽檐（两头弯下去一点），不许印上额头、头发
        y0 = o['visor'][3]; dx = np.abs(p[:, 0] - J['cx']); r_ = Df[int((1 - y0 - .050) * N):int((1 - y0 - .040) * N)]; r_ = np.where(r_ > -8, r_, -1.).max(0); r_ = ndi.gaussian_filter1d(r_, 2)
        zf = np.interp((p[:, 0] - X0) * N, np.arange(N), r_); yb = y0 - 3.5 * dx ** 2; m = sst(zf + .002, zf + .009, p[:, 2]) * sst(yb - .003, yb + .001, p[:, 1]) * sst(y0 + .042, y0 + .034, p[:, 1]) * (dx < .09); cc = np.array(o['visor'][:3], np.float32) * (1 - .40 * sst(0, -.5, n[:, 1]))[:, None]; m2 = sst(yb - .001, yb + .003, p[:, 1]) * sst(y0 + .070, y0 + .060, p[:, 1]) * sst(zf - .060, zf - .045, p[:, 2]) * (dx < .085); dl_ = np.linalg.norm((lab(c) - lab(cc)) * [.35, 1, 1], axis=1); m = np.maximum(m, m2 * sst(11, 19, dl_))   # 画里帽檐翘得比模型高，额头、眉毛、刘海会印到帽子正面上：不像帽子颜色的一律盖掉
        c = c * (1 - m[:, None]) + cc * m[:, None]; s = s * (1 - m[:, None]) + cc * m[:, None]; cov = np.maximum(cov, m)
    # 哪个方向都看不到的地方（腋下、包和背之间……）：从看得到的地方往外「长」过去——沿着表面走，生成的贴图颜色一变就当成分界（走过去很贵），所以包长出来的是包的颜色、袖子的是袖子的
    rng = np.random.default_rng(3); q = rng.permutation(len(p))[:120000]; Q = p[q] + n[q] * .006; kt = cKDTree(Q); nd, near = kt.query(Q, k=13, workers=-1); hs = hl[q]
    for _ in range(3): hs = hs[near].mean(1)
    seed = cov[q] > .9; m = len(q); de = np.linalg.norm((hs[near[:, 1:]] - hs[:, None]) * [.6, 1.2, 1.2], axis=2); co = nd[:, 1:] * (1 + (de / 3.) ** 2) + 1e-6
    G = coo_matrix((co.ravel(), (np.repeat(np.arange(m), 12), near[:, 1:].ravel())), shape=(m, m)).tocsr(); _, _, so = dijkstra(G, directed=False, indices=np.flatnonzero(seed), min_only=True, return_predecessors=True); so = np.where(so >= 0, so, np.flatnonzero(seed)[0]); fl = lab(s[q][so]); nn = near[:, 1:]
    for _ in range(24): ww = np.exp(-(((fl[nn] - fl[:, None]) ** 2).sum(2)) / (2 * 9. ** 2)) + 1e-4; fl = np.where(seed[:, None], fl, (fl[nn] * ww[..., None]).sum(1) / ww.sum(1)[:, None])   # 拉出来的一条条抹平：只和颜色差不多的邻居平均
    fq = cv2.cvtColor(fl.reshape(-1, 1, 3).astype(np.float32), cv2.COLOR_LAB2RGB).reshape(-1, 3) * 255; fill = fq[kt.query(p + n * .006, k=3, workers=-1)[1]].mean(1); out = fill * (1 - cov[:, None]) + c * cov[:, None]
    im = np.zeros((S, S, 3), np.float32); im[on] = out; g = ndi.distance_transform_edt(~on, return_distances=False, return_indices=True); im = im[g[0], g[1]]; return np.clip(im, 0, 255).astype(np.uint8)

# ---------- 蒙皮：在身体里面走（体素里的最短路），手臂和身子挨得近也不会串 ----------
def weights(v, f, P, J):
    H = .0075; lo = P.min(0) - 3 * H; g = np.zeros(np.ceil((P.max(0) + 3 * H - lo) / H).astype(int) + 1, bool); q = ((P - lo) / H).astype(int); g[q[:, 0], q[:, 1], q[:, 2]] = 1; g = ndi.binary_fill_holes(g)
    for ax in (1,):   # 裙子、外套底下是开口的：一层一层再填一次
        for y in range(g.shape[1]): g[:, y] = ndi.binary_fill_holes(g[:, y])
    J = {k: np.array(x) for k, x in J.items() if isinstance(x, list)}; cx = J['hips'][0]; ln = lambda a, b, n=40: a + (b - a) * np.linspace(0, 1, n)[:, None]; sL, sR = J['uarmL'], J['uarmR']; ch = [ln(J['chest'], J['neckb'])]
    for s in (sL, sR):
        e = J['neckb'] + (s - J['neckb']) * [.62, .62, .62]; ch += [ln(J['neckb'], e), ln(np.array([e[0], s[1] - .03, e[2]]), np.array([cx + (s[0] - cx) * .55, J['chest'][1], J['chest'][2]]))]
    hL, hR = J['thighL'], J['thighR']; src = {'hips': np.concatenate([ln(J['hips'], J['chest'] * .75 + J['hips'] * .25), ln(hL, hR), ln(hL + [0, .05, 0], hR + [0, .05, 0])]), 'chest': np.concatenate(ch), 'head': ln(J['head'] + [0, .012, 0], J['top'])}
    for T in 'LR':
        src['uarm' + T] = ln(J['uarm' + T], J['farm' + T]); src['farm' + T] = ln(J['farm' + T], J['hand' + T]); src['hand' + T] = ln(J['hand' + T], J['tip' + T]); src['thigh' + T] = ln(J['thigh' + T], J['shin' + T]); src['shin' + T] = ln(J['shin' + T], J['foot' + T]); src['foot' + T] = ln(J['foot' + T], J['toe' + T])
    for s in src.values(): k = ((s - lo) / H).astype(int); g[k[:, 0], k[:, 1], k[:, 2]] = 1
    idx = -np.ones(g.shape, np.int32); C = np.argwhere(g); idx[g] = np.arange(len(C)); rows, cols, dist = [], [], []
    for d in [(a, b, c) for a in (-1, 0, 1) for b in (-1, 0, 1) for c in (-1, 0, 1) if (a, b, c) > (0, 0, 0)]:
        t = C + d; ok = ((t >= 0) & (t < g.shape)).all(1); j = np.full(len(C), -1); j[ok] = idx[t[ok, 0], t[ok, 1], t[ok, 2]]; m = j >= 0; rows.append(np.flatnonzero(m)); cols.append(j[m]); dist.append(np.full(m.sum(), np.linalg.norm(d) * H))
    G = coo_matrix((np.concatenate(dist), (np.concatenate(rows), np.concatenate(cols))), shape=(len(C),) * 2).tocsr(); vt = cKDTree(C); dv, vi = vt.query((v - lo) / H - .5, k=4); D = np.zeros((len(v), len(BONES)), np.float32)
    for b, n in enumerate(BONES):
        k = ((src[n] - lo) / H).astype(int); d = dijkstra(G, directed=False, indices=np.unique(idx[k[:, 0], k[:, 1], k[:, 2]]), min_only=True); d[~np.isfinite(d)] = 9; D[:, b] = (d[vi] / (dv + .3)).sum(1) / (1 / (dv + .3)).sum(1)
    # 头发、帽子跟着头；下巴以下的长发慢慢交给胸
    hd = BONES.index('head'); up = sst(J['head'][1] - .004, J['head'][1] + .030, v[:, 1]); D[:, hd] -= up * .25
    tau = np.full(len(BONES), .018); W = np.exp(-(D - D.min(1, keepdims=True)) / tau); W /= W.sum(1, keepdims=True); return W

def skirt(v, W, J, Jv):
    """裙子、长袍：下摆以上的布不整片跟着一条腿走，左右平滑地分，还留一份给胯"""
    if not J['skirt']: return W
    B = {n: k for k, n in enumerate(BONES)}; y = v[:, 1]; hem = J['hem']; top = J['thighL'][1]; x = v[:, 0] - J['cx']; arm = W[:, [B[n] for n in BONES if 'arm' in n or 'hand' in n]].sum(1); m = sst(hem - .012, hem + .012, y) * sst(top + .05, top - .03, y) * (1 - np.clip(arm * 2, 0, 1)); lr = sst(-.07, .07, x); dn = np.clip((top - y) / max(.05, top - hem), 0, 1); leg = .30 + .45 * dn; kn = J['shinL'][1]; sh = sst(kn + .05, kn - .12, y) * .55; N_ = np.zeros_like(W); N_[:, B['hips']] = 1 - leg
    for s, q in (('L', lr), ('R', 1 - lr)): N_[:, B['thigh' + s]] = leg * q * (1 - sh); N_[:, B['shin' + s]] = leg * q * sh
    return W * (1 - m[:, None]) + N_ * m[:, None]

def smooth(v, f, W, it=5):
    u, inv = np.unique(np.round(v, 6), axis=0, return_inverse=True); inv = inv.ravel(); e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = inv[e]; n = len(u); A_ = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr(); A_.data[:] = 1; dg = np.maximum(np.asarray(A_.sum(1)).ravel(), 1); Q = np.zeros((n, W.shape[1])); np.add.at(Q, inv, W); Q /= np.bincount(inv, minlength=n)[:, None]
    for _ in range(it): Q = Q * .5 + (A_ @ Q) / dg[:, None] * .5
    return Q[inv]

def normals(v, f):
    u, inv = np.unique(np.round(v, 6), axis=0, return_inverse=True); inv = inv.ravel(); t = inv[f]; n = np.cross(u[t[:, 1]] - u[t[:, 0]], u[t[:, 2]] - u[t[:, 0]]); q = np.zeros_like(u)
    for k in range(3): np.add.at(q, t[:, k], n)
    q /= np.maximum(np.linalg.norm(q, axis=1), 1e-12)[:, None]; return q[inv]

# ---------- 写 GLB ----------
def glb(path, v, n, uv, f, W, J, im):
    k = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, k, 1); w[w < .02] = 0; w /= w.sum(1, keepdims=True); w = np.round(w * 255).astype(int); w[:, 0] += 255 - w.sum(1); k[w == 0] = 0
    pos = {b: np.array(J[b]) for b in BONES}; buf = b''; views, acc = [], []
    def put(a, ct, ty, tgt=None, mm=False):
        nonlocal buf; b = a.tobytes(); buf += b'\0' * (-len(buf) % 4); vw = {'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(b)}; vw.update({'target': tgt} if tgt else {}); views.append(vw); buf += b; c = {'bufferView': len(views) - 1, 'componentType': ct, 'count': len(a), 'type': ty}; c.update({'min': a.min(0).tolist(), 'max': a.max(0).tolist()} if mm else {}); acc.append(c); return len(acc) - 1
    at = {'POSITION': put(v.astype('<f4'), 5126, 'VEC3', 34962, True), 'NORMAL': put(n.astype('<f4'), 5126, 'VEC3', 34962), 'TEXCOORD_0': put(uv.astype('<f4'), 5126, 'VEC2', 34962), 'JOINTS_0': put(k.astype('u1'), 5121, 'VEC4', 34962), 'WEIGHTS_0': put(w.astype('u1'), 5121, 'VEC4', 34962)}; acc[at['WEIGHTS_0']]['normalized'] = True
    ix = put(f.astype('<u2').ravel(), 5123, 'SCALAR', 34963); ib = np.tile(np.eye(4, dtype='<f4'), (len(BONES), 1, 1))
    for b, nme in enumerate(BONES): ib[b, 3, :3] = -pos[nme]
    ib = put(ib.reshape(-1, 16), 5126, 'MAT4'); bi = io.BytesIO(); Image.fromarray(im).save(bi, 'PNG'); png = bi.getvalue(); buf += b'\0' * (-len(buf) % 4); views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(png)}); buf += png
    nodes = [{'name': b, 'translation': (pos[b] - (pos[BONES[PAR[q]]] if PAR[q] >= 0 else 0)).tolist()} for q, b in enumerate(BONES)]
    for q, p in enumerate(PAR):
        if p >= 0: nodes[p].setdefault('children', []).append(q)
    nodes += [{'name': 'body', 'mesh': 0, 'skin': 0}]
    g = {'asset': {'version': '2.0', 'generator': 'echo-island people3d'}, 'scene': 0, 'scenes': [{'nodes': [0, len(nodes) - 1]}], 'nodes': nodes, 'skins': [{'joints': list(range(len(BONES))), 'inverseBindMatrices': ib, 'skeleton': 0}], 'meshes': [{'primitives': [{'attributes': at, 'indices': ix, 'material': 0}]}], 'materials': [{'name': 'body', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 1}}], 'textures': [{'source': 0, 'sampler': 0}], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}], 'images': [{'bufferView': len(views) - 1, 'mimeType': 'image/png'}], 'bufferViews': views, 'accessors': acc, 'buffers': [{'byteLength': len(buf)}]}
    js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); buf += b'\0' * (-len(buf) % 4); open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + buf)

def run(i):
    t0 = time.time(); m, v, tex, s, lo = load(i); P, PN, PC = sample(m, v, tex); c = (np.percentile(P[P[:, 1] < .12][:, 0], [1, 99]).mean()); P[:, 0] -= c; v = v - [c, 0, 0]; M, D = front(P); J = joints(i, P, M, D); draw(i, M, P, J)
    if '--check' in sys.argv: print(i, 'hem %.3f' % J['hem'], 'skirt' if J['skirt'] else '', 'sh %.3f' % J['sy'], 'neck %.3f' % J['head'][1]); return
    sh = trimesh.load(A + 'raw/' + i + '_shape.glb', force='mesh', process=True); a = np.asarray(sh.vertices, np.float64); l2 = a.min(0); a = (a - [0, l2[1], 0]) / (a[:, 1].max() - l2[1]); a[:, 0] -= c
    lv, lf = lowpoly(a, np.asarray(sh.faces), J, int(OV.get(i, {}).get('faces', FACES))); vm, f, uv = unwrap(lv, lf, J); v = lv[vm]; n = normals(v, f)
    W = weights(lv, lf, P, J); W = skirt(lv, W, J, None); W = smooth(lv, lf, W); W = W[vm]; im = bake(i, v, n, f, uv, P, PN, PC, M, D, J)
    vz = OV.get(i, {}).get('visor')
    if vz:   # 贴图印好以后把帽檐收短、抬高一点：游戏的镜头在斜上方，帽檐太长就把眼睛挡没了
        y0 = vz[3]; r_ = D[int((1 - y0 - .050) * N):int((1 - y0 - .040) * N)]; r_ = ndi.gaussian_filter1d(np.where(r_ > -8, r_, -1.).max(0), 2); zf = np.interp((v[:, 0] - X0) * N, np.arange(N), r_); dx = np.abs(v[:, 0] - J['cx']); out = np.clip(v[:, 2] - zf, 0, .07) * (zf > -.06) * (v[:, 1] > y0 - 3.5 * dx ** 2 - .004) * (v[:, 1] < y0 + .046) * (dx < .09); v = v + np.stack([np.zeros(len(v)), out * .20, -out * .45], 1)
    # 脸上的明暗要干净：脸那一块的法线换成鼓鼓的一整块（不跟着鼻子、嘴的小起伏走），卡通明暗才不会在脸上切出碎块
    hc = np.array(J['head']) + [0, (1 - J['head'][1]) * .42, 0]; d = v - hc; d /= np.maximum(np.linalg.norm(d, axis=1), 1e-9)[:, None]; fc = np.array([0, .35, 1.]); fc /= np.linalg.norm(fc); k = (sst(J['head'][1] - .005, J['head'][1] + .03, v[:, 1]) * sst(.15, .6, n[:, 2]) * sst(hc[1] + .10, hc[1] + .04, v[:, 1]))[:, None]; n2 = n * (1 - k) + (d * .45 + fc * .55) * k; n2 /= np.maximum(np.linalg.norm(n2, axis=1), 1e-9)[:, None]
    glb(A + 'rig/' + i + '.glb', v, n2, uv, f, W, J, im); json.dump(J, open(A + 'rig/' + i + '.json', 'w')); print(i, len(f), '面', len(v), '点', '%.0f 秒' % (time.time() - t0), flush=True)

if __name__ == '__main__':
    ids = [a for a in sys.argv[1:] if not a.startswith('--')] or sorted(f[:-4] for f in os.listdir(A + 'raw') if f.endswith('.glb') and not f.endswith('_shape.glb'))
    for i in ids:
        try: run(i)
        except Exception as e:
            import traceback; print('FAIL', i, e); traceback.print_exc()
