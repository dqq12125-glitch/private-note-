# 人物重新上颜色：模型、骨头、蒙皮、动作一概不动，只换贴图（2026-12-20，老板：「修」——侧面的脸颊、头发、肩膀糊成一片）
# 用法：ECHO_ART=<art/people 在哪> D:/Claude/tools/hy3d/Scripts/python tools/people3d/retex.py [名字 …] [--out=rig] [--dbg]
#   读 art/people/rig_1217/<名字>.glb + .json（12-17 的母版）、raw/<名字>.glb（gen3d.py 上过底色的）、cut/<名字>{,_s,_b}.png（三面原画）；写 rig/<名字>.glb
# 毛病出在哪：侧面的原画和模型的侧面对不准（差十几个像素），头发的颜色印到脸颊上、脸的颜色印到头发上，看不到的地方再从印错的地方往外长。
# 做法：Hunyuan 自己上的底色五官画得差，但它是照着模型的形状上的，头发 / 脸 / 衣服在哪儿分界是准的。所以
#   · 底色只当「分界图」：每一处该是什么颜色 = 底色差不多、离得近的地方，正面和背面的原画是什么颜色（want）
#   · 正面、背面的原画对得准，直接用；侧面的原画只有和 want 合得上才用，合不上（印错地方了）就用 want
#   · 脸单独展成一整块、正对着，贴图格子分得多：脸上没有接缝，也清楚
import os, sys, json, struct, time
import numpy as np, cv2, xatlas
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rig
from rig import A, N, X0, sst, front, at, lab, raster, normals, OV
DBG, OUT, S = '--dbg' in sys.argv, rig.opt.get('out', 'rig'), int(rig.opt.get('tex', 1024))
unlab = lambda c: cv2.cvtColor(np.asarray(c, np.float32).reshape(-1, 1, 3), cv2.COLOR_LAB2RGB).reshape(-1, 3) * 255
FACE = json.load(open(rig.R + '/tools/people3d/face.json', encoding='utf-8'))   # 每个人的原画正面：[眼睛, 嘴, 下巴尖] 的高度（0 脚底，1 头顶），照着图一个个量的。五官、下巴在哪都按这个算
BEARD = {'gale', 'hiker', 'leader', 'orion', 'tourA', 'dad', 'farmG', 'rumble', 'treedoc', 'miner'}   # 有胡子、胡茬的：下半张脸照原画，不清理
LW = np.array([.55, 1.25, 1.25], np.float32)   # 比颜色：明暗看得轻一点，色相看得重一点
dist = lambda a, b: np.linalg.norm((a - b) * LW, axis=-1)

def art(path, M, rows=False):
    """和 rig.art 一样，多一条：上下最多挪 1.2%、拉长最多 1.5%。模型就是照着这张画生成的，头顶和脚底本来就对得上；放开了找「两个轮廓重合最多」会把戴大帽子的人整个往上挪，帽檐印到帽子上、眼睛印到帽檐上（老船长）"""
    C, Sf, K, a0, a1 = rig.art(path, M, rows); p, bx = rig.FIT['p'], rig.FIT['bx']; my = np.where(M.any(1))[0]; top, bot = my.min(), my.max() + 1; e = max(abs(p[1] * bx[2] + p[3] - top), abs(p[1] * bx[3] + p[3] - bot))
    if rows or e < .012 * N: return C, Sf, K, a0, a1
    k = (bot - top) / (p[1] * (bx[3] - bx[2])); Y = (np.arange(N, dtype=np.float32) - top) / k + p[1] * bx[2] + p[3]; X, Yy = np.tile(np.arange(N, dtype=np.float32), (N, 1)), np.tile(Y.astype(np.float32)[:, None], (1, N)); print('    上下对回来 %.0f 像素' % e)
    p[1] *= k; p[3] = top - p[1] * bx[2]; f = lambda z: cv2.remap(z.astype(np.float32), X, Yy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); return f(C), f(Sf), f(K), a0, a1

def read(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); bi = b[28 + n:]
    def acc(k):
        a = g['accessors'][k]; w = g['bufferViews'][a['bufferView']]; t = {5126: '<f4', 5121: 'u1', 5123: '<u2'}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
        return np.frombuffer(bi, t, a['count'] * c, w.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
    q = g['meshes'][0]['primitives'][0]; at_ = q['attributes']; v = acc(at_['POSITION']).astype(np.float64); W = np.zeros((len(v), 15)); jn, wt = acc(at_['JOINTS_0']).astype(int), acc(at_['WEIGHTS_0']) / 255.
    for c in range(4): np.add.at(W, (np.arange(len(v)), jn[:, c]), wt[:, c])
    return v, acc(at_['NORMAL']).astype(np.float64), acc(at_['TEXCOORD_0']).astype(np.float64), acc(q['indices']).reshape(-1, 3).astype(int), W

def half_w(J, M, i):
    """脸的半宽：原画正面，嘴上面一点那几行脸皮有多宽（那里没有耳朵）。大人脸长而窄，小孩脸圆，五官那一块的宽度按这个定，不然会把鬓角也印到太阳穴上"""
    C, Sf, K, _, _ = art(A + 'cut/' + i + '.png', M); L = cv2.cvtColor(np.asarray(Sf, np.float32) / 255, cv2.COLOR_RGB2LAB); ey, mo, ch = J['face']; ed = ey - ch; R = lambda y: int((1 - y) * N); cxi = (J['cx'] - X0) * N
    b = L[R(ey - .22 * ed):R(mo + .16 * ed), int(cxi - .3 * ed * N):int(cxi + .3 * ed * N)].reshape(-1, 3); sk = np.median(b, 0); m = (np.hypot(L[..., 1] - sk[1], L[..., 2] - sk[2]) < 13) & (np.abs(L[..., 0] - sk[0]) < 24) & M
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, int(.25 * ed * N) | 1), np.uint8)) > 0; w = []
    for y in range(R(mo + .28 * ed), R(mo + .06 * ed)):
        r = [(a_, b_) for a_, b_ in rig.runs(m[y]) if a_ - .006 <= J['cx'] <= b_ + .006]
        if r: w.append(min(J['cx'] - r[0][0], r[0][1] - J['cx']))
    f = float(np.percentile(w, 60)) / ed if len(w) > 4 else .7; return float(np.clip(f * 1.06, .50, .84))
# ---------- 脸上的起伏 ----------
def calm(v, J, D, i):
    """生成的模型在眼睛、眉毛、刘海下面有一道道坎，正面看不出来，转过去眼睛就断成两截：把五官那一块的前后深浅抹匀（鼻子、嘴留着），别的地方不动"""
    ny, cx = J['head'][1], J['cx']; hh = 1 - ny; d0 = np.where(D > -8, D, np.nan); y0, y1 = int((1 - ny - .75 * hh) * N), int((1 - ny + .03) * N); d = d0[y0:y1]; fz = np.nanmedian(D[int((1 - ny - .06) * N):int((1 - ny - .02) * N), int((cx - .02 - X0) * N):int((cx + .02 - X0) * N)]); ok = np.nan_to_num(d, nan=-9) > fz - .34 * hh; sg = .075 * hh * N
    b = cv2.GaussianBlur(np.where(ok, d, 0).astype(np.float32), (0, 0), sg) / np.maximum(cv2.GaussianBlur(ok.astype(np.float32), (0, 0), sg), 1e-3); X, Y = (v[:, 0] - X0) * N, (1 - v[:, 1]) * N - y0; z = cv2.remap(b, X.astype(np.float32)[None], Y.astype(np.float32)[None], cv2.INTER_LINEAR)[0]; dz = cv2.remap(np.where(ok, d, -9).astype(np.float32), X.astype(np.float32)[None], Y.astype(np.float32)[None], cv2.INTER_NEAREST)[0]
    dx, yy = np.abs(v[:, 0] - cx) / hh, (v[:, 1] - ny) / hh; ey, mo, ch = J['face']; ed = ey - ch; dx, yy = dx * hh / ed, (v[:, 1] - ey) / ed; w = sst(1.15, .75, np.hypot(dx / .88, (yy - .05) / .42)) * (v[:, 2] > dz - .02) * (v[:, 2] > fz - .30 * hh) * sst(.034, .022, v[:, 2] - z); w = w * (1 - sst(.28, .16, dx) * sst(.02, -.16, yy)); o = v.copy(); oy = (OV.get(i, {}).get('visor') or OV.get(i, {}).get('cap') or [0, 0, 0, 9])[3]; w = w * sst(oy - .006, oy - .020, v[:, 1]); o[:, 2] += (z - v[:, 2]) * w; return o, w
# ---------- 展贴图：脸正面一整块 ----------
def unwrap(v, gn, f, J, Df):
    ny = J['head'][1]; hh = 1 - ny; c = v[f].mean(1); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); fn /= np.maximum(np.linalg.norm(fn, axis=1), 1e-12)[:, None]
    q = np.concatenate([v[f], c[:, None]], 1); ix = np.clip(((q[..., 0] - X0) * N).astype(int), 0, N - 1); iy = np.clip(((1 - q[..., 1]) * N).astype(int), 0, N - 1); vis = (q[..., 2] > ndi.grey_erosion(Df, 3)[iy, ix] - .012).all(1)
    fa = vis & (fn[:, 2] > .28) & (c[:, 1] > ny - .012) & (c[:, 1] < ny + hh * .80) & (np.abs(c[:, 0] - J['cx']) < hh * .52)
    # 只留连成一片的最大那块，再把里面的小洞填上
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
    _, u = np.unique(np.round(v, 6), axis=0, return_inverse=True); g = u.ravel()[f]; n = g.max() + 1
    def big(m):
        if not m.any(): return m
        e = g[m]; G = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 2]])), shape=(n, n)); _, l = cc(G, directed=False); k = l[e[:, 0]]; o = np.zeros(len(m), bool); o[np.flatnonzero(m)[k == np.bincount(k).argmax()]] = True; return o
    fa = big(fa); ctr = np.array(J['head']) + [0, .05, 0]
    w = sst(ny - .01, ny + .04, v[:, 1])[:, None]; qv = v + (v - ctr) * w * .55   # 头的其他地方也放大一点
    vf = np.unique(f[fa]); mp = np.full(len(v), -1); mp[vf] = len(v) + np.arange(len(vf)); K = 2.6; flat = np.stack([(v[vf, 0] - J['cx']) * K + 3, (v[vf, 1] - ny) * K, np.zeros(len(vf))], 1)   # 脸那一块压平、放大、挪开：xatlas 看到的就是一张平的纸
    f2 = f.copy(); f2[fa] = mp[f[fa]]; qq = np.concatenate([qv, flat]); src = np.concatenate([np.arange(len(v)), vf])
    at_ = xatlas.Atlas(); at_.add_mesh(qq.astype(np.float32), f2.astype(np.uint32)); co = xatlas.ChartOptions(); co.max_cost = 4.; co.normal_deviation_weight = 1.2; po = xatlas.PackOptions(); po.resolution = S; po.padding = 4; po.bilinear = True; at_.generate(co, po); vm, fi, uv = at_[0]
    return src[vm.astype(int)], fi.astype(int), np.asarray(uv, np.float64), int(fa.sum())

def bake(i, v, gn, f, uv, P, PN, PC, M, Df, J):
    T, B = raster(uv, f, S); on = T >= 0; t = f[T[on]]; b = B[on][..., None]; p = (v[t] * b).sum(1); n = (gn[t] * b).sum(1); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
    ny, cx = J['head'][1], J['cx']; hh = 1 - ny; hz = sst(ny - .01, ny + .02, p[:, 1]); o = OV.get(i, {})
    _, k = cKDTree(np.concatenate([P, PN * .02], 1)).query(np.concatenate([p, n * .02], 1), k=6, workers=-1); gd = lab(PC[k].astype(np.float32).mean(1))   # 底色
    fz = float(np.median(Df[int((1 - ny - .06) * N):int((1 - ny - .02) * N), int((cx - .02 - X0) * N):int((cx + .02 - X0) * N)]))
    VW = {'f': (lambda q: q, ''), 'b': (lambda q: q * [-1, 1, -1], '_b'), 'l': (lambda q: np.stack([q[:, 2], q[:, 1], q[:, 0]], 1), '_s'), 'r': (lambda q: np.stack([q[:, 2], q[:, 1], -q[:, 0]], 1), '_s')}
    V = {}
    for vw, (T_, suf) in VW.items():
        path = A + 'cut/' + i + suf + '.png'
        if not os.path.exists(path): continue
        Q, qn, pp, pn = T_(P), T_(PN), T_(p), T_(n); M_, D = front(Q); C, Sf, K, a0, a1 = art(path, M_, vw in 'lr')
        if vw == 'f' and 'visor' in o:   # 戴鸭舌帽、大盖帽的：画里帽檐翘得比模型高。脸不动，从眼睛往上按「眼睛 → 帽檐下边 → 头顶」一段段对齐。visor = [r, g, b, 模型帽檐下边, 画里眼睛, 画里帽檐下边（正中）]
            y0, ea, ba = o['visor'][3:6]; p_, b_ = rig.FIT['p'], rig.FIT['bx']; ra = lambda y: p_[1] * (b_[2] + (1 - y) * (b_[3] - b_[2])) + p_[3]; rm = lambda y: (1 - y) * N; em = min(ea, y0 - .015); kn = [(0, 0), (rm(1), ra(1)), (rm(y0 + .006), ra(ba)), (rm(em + .008), ra(ea + .008)), (rm(em - .008), ra(ea - .008)), (rm(ny), ra(ny)), (rm(ny) + 30, rm(ny) + 30), (N, N)]
            Yd = np.interp(np.arange(N), [k[0] for k in kn], [k[1] for k in kn]).astype(np.float32); Xd = np.tile(np.arange(N, dtype=np.float32), (N, 1)); C, Sf, K = [cv2.remap(z.astype(np.float32), Xd, np.tile(np.maximum(Yd, ra(1) + 4).astype(np.float32)[:, None], (1, N)), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) for z in (C, Sf, K)]
        px = np.stack([(pp[:, 0] - X0) * N - .5, (1 - pp[:, 1]) * N - .5], 1).astype(np.float32)
        dz = D[np.clip(px[:, 1].round().astype(int), 0, N - 1), np.clip(px[:, 0].round().astype(int), 0, N - 1)]
        far = cv2.dilate(np.where(D > -8, D, -9.).astype(np.float32), np.ones((7, 7), np.uint8)) - D > .035; edge = cv2.GaussianBlur(far.astype(np.float32), (0, 0), 1.2)
        seen = sst(.030, .012, dz - pp[:, 2]) * (1 - np.clip(at(edge, px)[:, 0] * 1.6, 0, 1) * (1 - hz if vw == 'f' else 1)) * sst(.3, .8, at(K, px)[:, 0])
        V[vw] = dict(c=at(C, px), s=lab(at(Sf, px)), w=seen, nz=pn[:, 2], C=C, Sf=Sf, K=K, px=px, M=M_, vis=dz - pp[:, 2] < .012, seen0=seen / np.maximum(sst(.3, .8, at(K, px)[:, 0]), 1e-6))
        print('   ', vw, '轮廓重合 %.3f → %.3f' % (a0, a1))
    # ---------- want：每一处该是什么颜色 ----------
    sp, sc = .050, 6.5
    feat = np.concatenate([p / sp, gd * LW / sc, n * .5], 1).astype(np.float32); rng = np.random.default_rng(3)
    def mode(nb, w):   # 一堆颜色里最扎堆的那个（不是平均：头发和脸皮的平均是哪个都不像的泥色）
        d = np.exp(-(((nb[:, :, None] - nb[:, None]) * LW) ** 2).sum(-1) / (2 * 8 ** 2)); return nb[np.arange(len(nb)), ((d * w[:, None]).sum(2) * w).argmax(1)]
    def whole(seeds):   # 整个人身上：这种底色对应什么颜色
        wf = np.concatenate([p / .30, gd * LW / 6.5], 1).astype(np.float32); F = np.concatenate([wf[m] for m, _ in seeds]); Cc = np.concatenate([c[m] for m, c in seeds]); s = rng.permutation(len(F))[:30000]; F, Cc = F[s], Cc[s]; q = rng.permutation(len(p))[:20000]
        _, k = cKDTree(F).query(wf[q], k=80, workers=-1); e = np.concatenate([mode(Cc[k[j:j + 2000]], np.ones((len(k[j:j + 2000]), 80))) for j in range(0, len(q), 2000)]); _, k = cKDTree(wf[q]).query(wf, workers=-1); return e[k]
    def want(seeds, G=None):   # seeds：[(哪些格子, 颜色)]；G：整个人身上这种底色一般对应原画的什么颜色（附近的原画互相打架时听它的）
        F = np.concatenate([feat[m] for m, _ in seeds]); Cc = np.concatenate([c[m] for m, c in seeds]); s = rng.permutation(len(F))[:60000]; F, Cc = F[s], Cc[s]; q = rng.permutation(len(p))[:140000]
        d, k = cKDTree(F).query(feat[q], k=32, workers=-1); nb = Cc[k]; gw = np.exp(-dist(nb, G[q][:, None]) ** 2 / (2 * 16 ** 2)) + 1e-3 if G is not None else np.ones(nb.shape[:2]); med = np.concatenate([mode(nb[j:j + 4000], gw[j:j + 4000]) for j in range(0, len(nb), 4000)]); w = np.exp(-(d / np.maximum(d[:, :1], .6)) ** 2 / 3) * np.exp(-dist(nb, med[:, None]) ** 2 / (2 * 9 ** 2)) + 1e-5
        e = (nb * w[..., None]).sum(1) / w.sum(1)[:, None]
        d2, k2 = cKDTree(feat[q]).query(feat, k=6, workers=-1); w2 = np.exp(-d2 ** 2 * 2) + 1e-5; return (e[k2] * w2[..., None]).sum(1) / w2.sum(1)[:, None], (d[:, 0][k2] * w2).sum(1) / w2.sum(1)
    tr = lambda vw, nz: (V[vw]['w'] > .85) & (V[vw]['nz'] > nz)
    sd = [(tr(vw, .60), V[vw]['s']) for vw in 'fb' if vw in V]; G = whole(sd); sd = [(m & (dist(c, G) < 28), c) for m, c in sd]; E, far = want(sd, G)   # 和整个人身上的规律差太远的种子不要（正面原画里垂在脸颊前面的头发，模型上那里是腮帮子）
    side = [vw for vw in 'lr' if vw in V]; chn = lambda L: L[..., 0] * .8 + L[..., 1] * .7 + L[..., 2] * .7
    for vw in side:   # 侧面的原画再对一次：和「该是什么颜色」的侧面图比，用光流挪（最多 45 像素），耳朵对耳朵、背包对背包
        d = V[vw]; ix, iy = np.clip(d['px'].round().astype(int), 0, N - 1).T; m = d['vis'] & (d['nz'] > .15); r_ = np.zeros((N, N, 3), np.float32); cnt = np.zeros((N, N), np.float32); np.add.at(r_, (iy[m], ix[m]), E[m]); np.add.at(cnt, (iy[m], ix[m]), 1); r_ /= np.maximum(cnt, 1)[..., None]; g = ndi.distance_transform_edt(cnt == 0, return_distances=False, return_indices=True); r_ = r_[g[0], g[1]]
        a_ = cv2.cvtColor(np.asarray(d['Sf'], np.float32) / 255, cv2.COLOR_RGB2LAB); g1, g2 = [np.clip(np.where(d['M'], chn(x), 60) * 1.6 + 60, 0, 255).astype(np.uint8) for x in (r_, a_)]; g1, g2 = [cv2.GaussianBlur(x, (0, 0), 4) for x in (g1, g2)]
        fl = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); fl.setFinestScale(2); fl.setVariationalRefinementAlpha(40.); F = fl.calc(g1, g2, None); mg = np.linalg.norm(F, axis=2, keepdims=True); F = F * np.minimum(1, 45 / np.maximum(mg, 1e-6)) * d['M'][..., None]; kw = cv2.GaussianBlur(d['M'].astype(np.float32), (0, 0), 22) + 1e-3; F = np.dstack([cv2.GaussianBlur(F[..., c], (0, 0), 22) / kw for c in (0, 1)])
        q = d['px'] + at(F, d['px']).astype(np.float32); s2 = lab(at(d['Sf'], q)); tst = (d['seen0'] > .8) & (d['nz'] > .5) & (far < 2.6); a0, a1 = [(dist(x[tst], E[tst]) < 12).mean() for x in (d['s'], s2)]; print('   ', vw, '颜色合得上 %.2f → %.2f' % (a0, a1))
        if a1 > a0: d['c'], d['s'], d['w'] = at(d['C'], q), s2, d['seen0'] * sst(.3, .8, at(d['K'], q)[:, 0])
    if side: E, far = want(sd + [(tr(vw, .65) & ((dist(V[vw]['s'], E) < 13) | (far > 2.6)), V[vw]['s']) for vw in side], G)
    if 'pack' in o:   # 背包：模型的包比画里的宽，包边上会印到外套的颜色。pack = [包的颜色, 外套的颜色, z 比它小的是包, 上沿, 下沿, 帽兜垂到哪]
        c1, c2, zb, yt, yb, yh = o['pack']; c1, c2 = lab(np.float32([c1]))[0], lab(np.float32([c2]))[0]; mp = (p[:, 2] < zb) & (p[:, 1] < yt) & (p[:, 1] > yb) & ((p[:, 1] < yh) | (np.abs(p[:, 0] - cx) > .085)); E[mp & ((np.abs(E[:, 1] - c2[1]) + np.abs(E[:, 2] - c2[2]) < np.abs(E[:, 1] - c1[1]) + np.abs(E[:, 2] - c1[2])) | (E[:, 0] > c1[0] + 10) | (np.abs(E[:, 2] - c1[2]) > 22))] = c1
        for d in V.values(): t2 = mp & ((np.abs(d['s'][:, 1] - c2[1]) + np.abs(d['s'][:, 2] - c2[2]) < np.abs(d['s'][:, 1] - c1[1]) + np.abs(d['s'][:, 2] - c1[2])) | (d['s'][:, 0] > c1[0] + 12)); d['w'] = np.where(t2, 0, d['w'])
    # 清理：① 附近哪一面的原画里都没有的颜色不算数（底色自己画出来的脏斑），换成旁边站得住的；② 小碎点跟着周围走
    Np = np.concatenate([p, n * .012], 1); near = np.full(len(p), 99.)
    for d in V.values():
        m = (d['seen0'] > .3) & (d['nz'] > .12)
        for ox in (-14, -7, 0, 7, 14):
            for oy in (-14, -7, 0, 7, 14): near[m] = np.minimum(near[m], dist(lab(at(d['Sf'], d['px'][m] + np.float32([ox, oy]))), E[m]))
    good = near < 13; q = rng.permutation(len(p))[:170000]; tq = cKDTree(Np[q]); gq = q[good[q]]; tg = cKDTree(Np[gq]); bad = np.flatnonzero(~good)
    if len(bad) and len(gq) > 500: _, k = tg.query(Np[bad], k=24, workers=-1); nb = E[gq][k]; E[bad] = np.concatenate([mode(nb[j:j + 4000], np.ones(nb[j:j + 4000].shape[:2])) for j in range(0, len(nb), 4000)])
    print('    没有出处的颜色 %.1f%%' % (100 * len(bad) / len(p)))
    Eq = E[q]; dq, kq = tq.query(Np[q], k=40, workers=-1); wq = np.exp(-(dq / .0075) ** 2)
    for _ in range(3): Eq = np.concatenate([mode(Eq[kq[j:j + 4000]], wq[j:j + 4000]) for j in range(0, len(q), 4000)])
    d_, k_ = tq.query(Np, k=4, workers=-1); w_ = np.exp(-(d_ / .003) ** 2) + 1e-5; E = (Eq[k_] * w_[..., None]).sum(1) / w_.sum(1)[:, None]
    # 脸皮是什么颜色
    ey, mo, ch = J['face']; ed = ey - ch; cb = tr('f', .6) & (np.abs(p[:, 0] - cx) < .5 * ed) & (p[:, 1] > mo + .18 * ed) & (p[:, 1] < ey - .22 * ed); sk = np.median(V['f']['s'][cb], 0); skin = (dist(E, sk) < 12) & (p[:, 1] > ny - .05)
    ey, mo, ch = J['face']; ed = ey - ch
    el = lambda y, rx, ry: sst(1.10, .90, np.hypot((p[:, 0] - cx) / (rx * ed), (p[:, 1] - y) / (ry * ed))); core = np.maximum.reduce([el(ey + .06 * ed, J['fr'], .50), el((ey + mo) / 2, .34, .48), el(mo, .58, .17), el(ey + .50 * ed, J['fr'] * .88, .55) * (n[:, 2] > .25)]) * (n[:, 2] > .02)   # 五官那一块：不管模型上眼窝、鼻子怎么起伏，整块照正面原画印
    jaw = (i not in BEARD) * skin * sst(ch - .14 * ed, ch - .06 * ed, p[:, 1]) * sst(ey - .12 * ed, ey - .34 * ed, p[:, 1]) * sst(fz - .62 * hh, fz - .45 * hh, p[:, 2]); E = E + (sk - E) * (.7 * jaw * sst(3, 7, dist(E, sk)))[:, None]; tl = sst(ch + .10 * ed, ch + .24 * ed, p[:, 1])   # 下巴尖：原画的下巴比模型高一点，脖子的影子会印上来，卡得更严
    # ---------- 合起来 ----------
    hp = gd[:, 0]; q = cKDTree(p); s = rng.permutation(len(p))[:160000]; ts = cKDTree(feat[s]); _, kk = ts.query(feat, k=20, workers=-1); det = np.clip(hp - hp[s][kk].mean(1), -9, 7) * .7   # 底色里的小明暗（耳朵、衣褶）
    base = unlab(np.stack([E[:, 0] + det, E[:, 1], E[:, 2]], 1))
    ws, cols = [], []
    for vw, d in V.items():
        nz = d['nz']; ag = sst(21, 11, dist(d['s'], E))
        if vw == 'f': lo, hi = .34 - .10 * hz, .54 - .12 * hz; o0 = np.maximum(ag, sst(.44 + .06 * hz, .60 + .06 * hz, nz)); ds = dist(d['s'], E); ok = o0 * (1 - jaw) + jaw * np.clip((7 + 5 * tl - ds) / 5, 0, 1); ok = np.where(p[:, 2] > fz + .022, ag, np.maximum(ok, core)); ok = np.where((p[:, 2] > fz + .022) & (np.abs(p[:, 0] - cx) < .03) & (p[:, 1] < ey), np.maximum(ok, core), ok)   # 比脸还往前探的（不是鼻子）是帽檐
        elif vw == 'b': lo, hi = .36, .56; ok = np.maximum(ag, sst(.55, .72, nz))
        else: lo, hi = .42, .62; ok = np.maximum(ag, sst(2.2, 3.2, far) * (1 - hz)) * np.where(skin & (p[:, 2] > fz - .30 * hh * 2), 0, 1)   # 脸上只信正面那张
        kz = np.clip((nz - lo) / (hi - lo), 0, 1); kz = kz * kz * (3 - 2 * kz); kz = np.maximum(kz, core) if vw == 'f' else kz; nz = np.maximum(nz, core * .95) if vw == 'f' else nz; ok = ok * (1 - hz) if vw in 'lr' and o.get('sidehead') is False else ok; ws.append(d['w'] * ok * kz * np.clip(nz, 0, 1) ** 6 * {'f': 1 + 60 * hz, 'b': 1 + 4 * hz}.get(vw, 1.))
        # 快转到侧面的地方不要描线（下巴、脸颊的边线会拖成一道黑）：用去掉线的
        ln = sst(lo + .04, hi + .16, nz); ln = (ln * (1 - jaw) + jaw * core if vw == 'f' else ln)[:, None]; cols.append(unlab(d['s']) * (1 - ln) + d['c'] * ln)
    ws = np.stack(ws, 1); tot = ws.sum(1); cov = sst(.004, .03, tot)[:, None]; c = sum(cols[k] * (ws[:, k:k + 1] / np.maximum(tot, 1e-9)[:, None]) for k in range(len(cols))); out = base * (1 - cov) + c * cov
    if 'cap' in o:   # 帽檐：原画里帽檐和模型的对不上，印上去的是头发。探到脸前面的那一片直接涂帽子的颜色（底下暗一点）
        m = (sst(fz + .020, fz + .030, p[:, 2]) * sst(*o['cap'][3:5], p[:, 1]))[:, None]; out = out * (1 - m) + np.array(o['cap'][:3], np.float32) * (1 - .38 * sst(0, -.5, n[:, 1]))[:, None] * m
    if DBG:
        for nme, x in (('guide', unlab(gd)), ('want', base), ('cov', np.repeat(cov * 255, 3, 1))): yield_(i, nme, x, on)
    im = np.zeros((S, S, 3), np.float32); im[on] = out; g = ndi.distance_transform_edt(~on, return_distances=False, return_indices=True); im = im[g[0], g[1]]; return np.clip(im, 0, 255).astype(np.uint8)
LAYER = {}
def yield_(i, nme, x, on): im = np.zeros((S, S, 3), np.float32); im[on] = x; g = ndi.distance_transform_edt(~on, return_distances=False, return_indices=True); LAYER[nme] = np.clip(im[g[0], g[1]], 0, 255).astype(np.uint8)

def run(i):
    t0 = time.time(); m, rv, tex, _, _ = rig.load(i); assert tex is not None, '没有底色：先跑 gen3d.py --noshape'
    P, PN, PC = rig.sample(m, rv, tex); P[:, 0] -= np.percentile(P[P[:, 1] < .12][:, 0], [1, 99]).mean(); M, D = front(P); J = json.load(open(A + 'rig_1217/' + i + '.json')); J['face'] = FACE[i]; J['fr'] = OV.get(i, {}).get('fr') or half_w(J, M, i)
    v, n0, _, f, W = read(A + 'rig_1217/' + i + '.glb'); gn = normals(v, f); vm, f, uv, nf = unwrap(v, gn, f, J, D); v, n0, gn, W = v[vm], n0[vm], gn[vm], W[vm]
    v2, cw = calm(v, J, D, i); print('    脸上抹平了 %d 个点，最多挪 %.3f' % ((cw > .05).sum(), np.abs(v2 - v).max()))
    im = bake(i, v, gn, f, uv, P, PN, PC, M, D, J); os.makedirs(A + OUT, exist_ok=True); rig.glb(A + OUT + '/' + i + '.glb', v2, n0, uv, f, W, J, im); json.dump(J, open(A + OUT + '/' + i + '.json', 'w'))
    for k, x in list(LAYER.items()): rig.glb(A + OUT + '/' + i + '~' + k + '.glb', v, n0, uv, f, W, J, x)
    print(i, len(f), '面', len(v), '点', '脸', nf, '面 脸半宽 %.2f' % J['fr'], '%.0f 秒' % (time.time() - t0), flush=True)

if __name__ == '__main__':
    for i in [a for a in sys.argv[1:] if not a.startswith('--')]:
        try: run(i)
        except Exception as e:
            import traceback; print('FAIL', i, e); traceback.print_exc()
