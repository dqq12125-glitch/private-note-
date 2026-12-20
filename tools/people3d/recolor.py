# 换颜色多做几个人：同一个模型、同一张脸，衣服换一个颜色（给「照描述找人」的几关，和同一张图上撞脸的路人）
#   python tools/people3d/recolor.py [新名字 …]        不写 = 全部
# 读 art/people/rig/<原来的>.glb + .json、cut/<原来的>.png，写 rig/<新的>.glb + .json、cut/<新的>.png；后面照常 publish.js
# 一条规矩 = (色相从, 到, 最低饱和度, 最低明度, 换成的色相, 饱和度乘, 明度乘)；色相 0–360，从 > 到 就是跨过 0
import sys, os, json, struct, io
import numpy as np
from PIL import Image
A = os.environ.get('ECHO_ART') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art', 'people')
NEW = {
  'momC':     ('momR',     [(340, 12, .5, .25, 212, .95, 1.0)]),
  'uncle':    ('dadB',     [(195, 235, .3, .15, 138, .95, 1.0)]),
  'grannyT':  ('granny',   [(225, 330, .12, .12, 140, 1.1, .95)]),
  'tourB':    ('spy',      [(345, 12, .55, .3, 212, 1.0, 1.0), (60, 150, .1, .35, 50, 2.7, 1.12), (240, 340, .1, .1, 22, 1.3, .9)]),
  'kid2':     ('kid',      [(33, 62, .42, .6, 150, .62, .86)]),
  'kidF2':    ('kidF',     [(338, 12, .22, .55, 45, 1.25, 1.0), (200, 299, .12, .12, 150, .9, .85)]),
  'student2': ('student',  [(200, 250, .25, .08, 352, 1.0, 1.15)]),
  'studentF2':('studentF', [(200, 250, .25, .08, 160, .9, 1.1)]),
  'swimmer2': ('swimmer',  [(185, 240, .3, .15, 8, .95, 1.08)]),
  'swimmerF2':('swimmerF', [(335, 11, .3, .55, 178, .85, .9)]),
  'skier2':   ('skier',    [(345, 12, .5, .25, 215, .95, 1.0)]),
  'skierF2':  ('skierF',   [(165, 200, .25, .25, 285, .75, .95)]),
  'scientistF2': ('scientistF', [(80, 185, .08, .4, 285, 1.3, 1.0)]),
  'rangerF2': ('rangerF',  [(48, 130, .1, .08, 214, 1.25, 1.05)]),
}

def turn(im, rules):
    a = np.asarray(im.convert('RGBA')).astype(np.float32) / 255; rgb = a[..., :3]; mx = rgb.max(-1); mn = rgb.min(-1); d = mx - mn + 1e-9
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60; s = np.where(mx > 0, (mx - mn) / (mx + 1e-9), 0); v = mx
    out = rgb.copy(); left = np.ones(h.shape, bool)
    for h0, h1, smin, vmin, to, sk, vk in rules:
        inn = (h >= h0) & (h <= h1) if h0 <= h1 else (h >= h0) | (h <= h1)
        w = inn * np.clip((s - smin * .7) / (smin * .3 + 1e-6), 0, 1) * np.clip((v - vmin * .6) / (vmin * .4 + 1e-6), 0, 1) * left; left &= ~(w > .5)
        mid = (h0 + ((h1 - h0) % 360) / 2) % 360; dh = ((h - mid + 180) % 360) - 180; nh = (to + dh * .5) % 360; ns = np.clip(s * sk, 0, 1); nv = np.clip(v * vk, 0, 1)
        k = nh / 60; c = nv * ns; x = c * (1 - np.abs(k % 2 - 1)); m = nv - c; z = np.zeros_like(c); i = k.astype(int) % 6
        col = np.stack([np.choose(i, [c, x, z, z, x, c]), np.choose(i, [x, c, c, x, z, z]), np.choose(i, [z, z, x, c, c, x])], -1) + m[..., None]
        out = out * (1 - w[..., None]) + col * w[..., None]
    a[..., :3] = out; return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA')

def glb(src, dst, rules):
    b = open(src, 'rb').read(); n, = struct.unpack_from('<I', b, 12); J = json.loads(b[20:20 + n]); o = 20 + n; m, = struct.unpack_from('<I', b, o); B = b[o + 8:o + 8 + m]
    iv = J['images'][0]['bufferView']; V = J['bufferViews']; im = Image.open(io.BytesIO(B[V[iv].get('byteOffset', 0):][:V[iv]['byteLength']])); mode = im.mode
    q = io.BytesIO(); turn(im, rules).convert(mode).save(q, 'PNG'); parts = [q.getvalue() if i == iv else B[x.get('byteOffset', 0):][:x['byteLength']] for i, x in enumerate(V)]
    N = b''
    for x, p in zip(V, parts): N += b'\0' * (-len(N) % 4); x['byteOffset'] = len(N); x['byteLength'] = len(p); N += p
    N += b'\0' * (-len(N) % 4); J['buffers'][0]['byteLength'] = len(N); j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(N)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(N), 0x004E4942) + N)

for id in (sys.argv[1:] or NEW):
    src, rules = NEW[id]
    if not os.path.exists(f'{A}/rig/{src}.glb'): print('还没有', src); continue
    glb(f'{A}/rig/{src}.glb', f'{A}/rig/{id}.glb', rules); turn(Image.open(f'{A}/cut/{src}.png'), rules).save(f'{A}/cut/{id}.png')
    open(f'{A}/rig/{id}.json', 'w', encoding='utf-8').write(open(f'{A}/rig/{src}.json', encoding='utf-8').read()); print(id, '←', src)
