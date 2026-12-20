# 换装用的两样东西（2026-12-20）：衣服 = 没有头的身子，头 = 主角可以选的那几张脸。游戏里任何一张脸配任何一套衣服（people3d.js 的 dress、wardrobe.js）
# D:/Claude/tools/hy3d/Scripts/python tools/people3d/fit.py [衣服的名字 …] [--heads]     不写 = 全部
# 读 art/people/rig/<fitXxx>.glb + .json、cut/<fitXxx>.png；写 art/people/fit/<xxx>.glb（身子）、fit/<xxx>.png、fit/h_<脸>.png（1024 见方，和 cut 里的一样摆法）、fit/fit.json；后面 publish.js 一起压
import sys, os, json, io, struct
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); argv = sys.argv[1:]
import rig, retex
A = rig.A; OUT = A + 'fit/'; os.makedirs(OUT, exist_ok=True); HB = rig.BONES.index('head'); HEADS = ['boy', 'student', 'tr0', 'tr2', 'girl', 'studentF', 'tr5', 'tr3']   # 和 setup.js 的 AV 一样
FITS = sorted(f[:-4] for f in os.listdir(A + 'rig') if f.startswith('fit') and f.endswith('.glb'))
key = lambda i: i[3:].lower()
def tex(p):
    b = open(p, 'rb').read(); n, = struct.unpack_from('<I', b, 12); J = json.loads(b[20:20 + n]); B = b[28 + n:]; V = J['bufferViews'][J['images'][0]['bufferView']]; return np.asarray(Image.open(io.BytesIO(B[V.get('byteOffset', 0):][:V['byteLength']])).convert('RGB'))
def front(v, f, W, n=2500000):
    """正面看过去，每个像素上是不是头（1024 见方，和 cut 的摆法一样；没有模型的地方取最近的）"""
    T = v[f]; ar = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1); r = np.random.default_rng(3); k = r.choice(len(f), n, p=ar / ar.sum()); a, b = np.sqrt(r.random(n)), r.random(n); w = np.stack([1 - a, a * (1 - b), a * b], 1); P = (T[k] * w[..., None]).sum(1); H = (W[:, HB][f][k] * w).sum(1)
    x = (512 + 1024 * .92 * P[:, 0]).astype(int).clip(0, 1023); y = (1024 * (.96 - .92 * P[:, 1])).astype(int).clip(0, 1023); o = np.argsort(P[:, 2]); Z = np.full((1024, 1024), -1., np.float32); Z[y[o], x[o]] = H[o]
    g = ndi.distance_transform_edt(Z < 0, return_distances=False, return_indices=True); return ndi.median_filter(Z[g[0], g[1]], 5)
def layer(i, keep):   # 原画里只留头 / 只留身子，边上软一点
    im = np.asarray(Image.open(A + 'cut/' + i + '.png').convert('RGBA')).astype(np.float32).copy(); im[..., 3] *= np.clip(ndi.gaussian_filter(keep.astype(np.float32), 1.2) * 1.6 - .3, 0, 1); return Image.fromarray(im.astype(np.uint8), 'RGBA')
jp = OUT + 'fit.json'; IX = json.load(open(jp)) if os.path.exists(jp) else {'fits': {}, 'heads': {}}
def note(i, J): return [round(float(x), 4) for x in (J['cx'], J['head'][0], J['head'][1], J['top'][1] if J.get('top') else .99)]   # 中线、脖子（横、高）、头顶
ids = [a for a in argv if not a.startswith('--')]
for i in ids or FITS:
    v, n, uv, f, W = retex.read(A + 'rig/' + i + '.glb'); J = json.load(open(A + 'rig/' + i + '.json')); h = W[:, HB][f].mean(1); fb = f[h < .80]; u = np.unique(fb); m = np.full(len(v), -1); m[u] = np.arange(len(u))
    rig.glb(OUT + key(i) + '.glb', v[u], n[u], uv[u], m[fb], W[u], J, tex(A + 'rig/' + i + '.glb')); layer(i, front(v, f, W) < .80).save(OUT + key(i) + '.png'); IX['fits'][key(i)] = note(i, J); print(i, len(f), '→', len(fb), '面')
if not ids or '--heads' in argv:
    for i in HEADS: v, n, uv, f, W = retex.read(A + 'rig/' + i + '.glb'); J = json.load(open(A + 'rig/' + i + '.json')); layer(i, front(v, f, W) > .30).save(OUT + 'h_' + i + '.png'); IX['heads'][i] = note(i, J); print('头', i)
json.dump(IX, open(jp, 'w'), indent=1)
